"""Doctor reads of a single summary, and what the doctor does next: mark it reviewed, choose a
next step, send follow-up questions, keep a private note.

Doctors only ever get `confirmed_content`, the snapshot the patient approved. Every successful view
is written to the audit log, which is why the detail page reads through here and not Supabase.
"""

from datetime import datetime, timezone
from typing import Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.auth import CurrentUser, require_doctor
from app.db import audit, get_db
from app.rate_limit import _limit
from app.config import get_settings
from app.services.doctor_assist import MAX_QUESTION_CHARS, changes_since, suggest_questions, translate_questions
from app.services.red_flags import red_flags

router = APIRouter()

VISIBLE = ["shared", "reviewed"]
# Columns a doctor may receive. draft_content and localized stay with the patient.
DOCTOR_COLUMNS = (
    "id, patient_id, status, patient_language, inputs, confirmed_content, structured_by, translation_by, "
    "item_confirmations, urgent, max_pain, flagged, confirmed_at, shared_at, reviewed_at, reviewed_by, created_at, "
    "follow_up_of"
)

NextStep = Literal["come_today", "book_appointment", "urgent_care", "discuss_at_visit", "no_action"]


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


async def doctor_ai_limit(request: Request, user: CurrentUser = Depends(require_doctor)) -> CurrentUser:
    """Doctor AI help (suggest, translate) shares the per-visitor AI budget."""
    s = get_settings()
    return _limit(request, user, "", s.rate_limit_per_minute, s.rate_limit_per_day)


async def _get_visible(summary_id: UUID, doctor_id: str) -> dict[str, Any]:
    db = await get_db()
    res = await (
        db.table("summaries")
        .select(DOCTOR_COLUMNS)
        .eq("id", str(summary_id))
        .in_("status", VISIBLE)
        .maybe_single()
        .execute()
    )
    summary = res.data if res else None
    if not summary:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Summary not found")

    # Same 404 whether the summary is missing or the doctor isn't assigned, so ids can't be probed.
    res = await (
        db.table("care_assignments")
        .select("doctor_id")
        .eq("doctor_id", doctor_id)
        .eq("patient_id", summary["patient_id"])
        .maybe_single()
        .execute()
    )
    if not (res and res.data):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Summary not found")
    if not summary.get("confirmed_content"):
        # The database guarantees this can't happen; never show unconfirmed content as confirmed.
        raise HTTPException(status.HTTP_409_CONFLICT, "This summary has no patient-confirmed content")
    return summary


@router.get("/summaries/{summary_id}")
async def get_summary(summary_id: UUID, user: CurrentUser = Depends(require_doctor)) -> dict:
    summary = await _get_visible(summary_id, user.id)
    patient_id = summary["patient_id"]

    db = await get_db()
    res = await (
        db.table("profiles")
        .select("id, display_name, preferences, communication_needs")
        .eq("id", patient_id)
        .maybe_single()
        .execute()
    )
    patient = res.data if res else None
    if not patient:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Summary not found")

    await audit(user.id, "summary.view", summary_id=str(summary_id), target_id=patient_id)
    # Rules over what the patient confirmed. They point the doctor at it; they are not a diagnosis.
    flags = red_flags(summary.get("confirmed_content"), summary.get("max_pain"))

    # The patient's previous shared summary, for "changes since last report" (computed, no AI).
    prev = None
    if summary.get("shared_at"):
        res = await (
            db.table("summaries")
            .select("id, confirmed_content, max_pain, shared_at")
            .eq("patient_id", patient_id)
            .in_("status", VISIBLE)
            .lt("shared_at", summary["shared_at"])
            .order("shared_at", desc=True)
            .limit(1)
            .execute()
        )
        prev = res.data[0] if res.data else None

    response = await _response(str(summary_id))
    res = await (
        db.table("doctor_notes").select("note, updated_at").eq("summary_id", str(summary_id)).eq("doctor_id", user.id).execute()
    )
    note = res.data[0] if res.data else None

    # If this summary answers earlier follow-up questions, show the doctor which ones.
    answering = None
    if summary.get("follow_up_of"):
        parent = await _response(summary["follow_up_of"])
        if parent:
            answering = {
                "summary_id": summary["follow_up_of"],
                "questions": [q.get("en", "") for q in parent.get("questions") or []],
                "sent_at": parent.get("sent_at"),
            }

    return {
        **summary,
        "patient": patient,
        "red_flags": [{"id": f.id, "reason": f.reason} for f in flags],
        "changes": changes_since(summary, prev),
        "response": response,
        "note": note,
        "answering": answering,
    }


async def _response(summary_id: str) -> dict[str, Any] | None:
    db = await get_db()
    res = await db.table("doctor_responses").select("*").eq("summary_id", summary_id).execute()
    return res.data[0] if res.data else None


async def _mark_reviewed_if_shared(summary_id: UUID, doctor_id: str) -> None:
    db = await get_db()
    await (
        db.table("summaries")
        .update({"status": "reviewed", "reviewed_at": _now(), "reviewed_by": doctor_id})
        .eq("id", str(summary_id))
        .eq("status", "shared")
        .execute()
    )


@router.post("/summaries/{summary_id}/review")
async def mark_reviewed(summary_id: UUID, user: CurrentUser = Depends(require_doctor)) -> dict:
    """shared -> reviewed. Moves it out of the doctor's new queue and tells the patient it was read."""
    summary = await _get_visible(summary_id, user.id)
    if summary["status"] == "reviewed":
        return summary

    db = await get_db()
    res = await (
        db.table("summaries")
        .update(
            {"status": "reviewed", "reviewed_at": datetime.now(timezone.utc).isoformat(), "reviewed_by": user.id}
        )
        .eq("id", str(summary_id))
        .eq("status", "shared")
        .execute()
    )
    if not res.data:
        raise HTTPException(status.HTTP_409_CONFLICT, "The summary changed in the meantime. Please reload.")
    await audit(user.id, "summary.review", summary_id=str(summary_id), target_id=summary["patient_id"])
    row = res.data[0]
    return {k: v for k, v in row.items() if k not in ("draft_content", "localized")}


# ---------------------------------------------------------------------------
# After reading: AI help (doctor-facing only), the response to the patient, a private note
# ---------------------------------------------------------------------------


class QuestionsBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    questions: list[str] = Field(min_length=1, max_length=3)

    @field_validator("questions")
    @classmethod
    def _trim(cls, v: list[str]) -> list[str]:
        out = [" ".join(q.split()) for q in v]
        if any(not q or len(q) > MAX_QUESTION_CHARS for q in out):
            raise ValueError(f"each question must be 1 to {MAX_QUESTION_CHARS} characters")
        return out


class ResponseQuestion(BaseModel):
    model_config = ConfigDict(extra="forbid")
    en: str = Field(min_length=1, max_length=MAX_QUESTION_CHARS)
    # The patient-language text the doctor approved (from /translate-questions, possibly edited).
    text: str = Field(min_length=1, max_length=400)
    translation_by: Literal["ai", "none", "demo-sample"] = "none"


class ResponseBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    next_step: NextStep | None = None
    questions: list[ResponseQuestion] = Field(default_factory=list, max_length=3)


class NoteBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    note: str = Field(max_length=2000)


@router.post("/summaries/{summary_id}/suggest-questions")
async def suggest(summary_id: UUID, user: CurrentUser = Depends(doctor_ai_limit)) -> dict:
    """MedGemma drafts follow-up questions for the doctor to edit. Never sent automatically."""
    summary = await _get_visible(summary_id, user.id)
    db = await get_db()
    res = await db.table("profiles").select("communication_needs").eq("id", summary["patient_id"]).maybe_single().execute()
    needs = (res.data or {}).get("communication_needs") if res else None
    questions, by = await suggest_questions(summary["confirmed_content"], needs)
    return {"questions": questions, "suggested_by": by}


@router.post("/summaries/{summary_id}/translate-questions")
async def translate(summary_id: UUID, body: QuestionsBody, user: CurrentUser = Depends(doctor_ai_limit)) -> dict:
    """The doctor's questions in the patient's language, with a back-translation to check."""
    summary = await _get_visible(summary_id, user.id)
    language = summary.get("patient_language") or "en"
    return {"language": language, "questions": await translate_questions(body.questions, language)}


@router.put("/summaries/{summary_id}/response")
async def send_response(summary_id: UUID, body: ResponseBody, user: CurrentUser = Depends(require_doctor)) -> dict:
    """Send (or update) the next step and follow-up questions. Also marks the summary reviewed."""
    if body.next_step is None and not body.questions:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Choose a next step or add a question")
    summary = await _get_visible(summary_id, user.id)
    db = await get_db()
    row = {
        "summary_id": str(summary_id),
        "patient_id": summary["patient_id"],
        "doctor_id": user.id,
        "next_step": body.next_step,
        "questions": [q.model_dump() for q in body.questions],
        "language": summary.get("patient_language") or "en",
        "sent_at": _now(),
        "updated_at": _now(),
    }
    res = await db.table("doctor_responses").upsert(row, on_conflict="summary_id").execute()
    await _mark_reviewed_if_shared(summary_id, user.id)
    await audit(user.id, "summary.respond", summary_id=str(summary_id), target_id=summary["patient_id"])
    return res.data[0]


@router.put("/summaries/{summary_id}/note")
async def save_note(summary_id: UUID, body: NoteBody, user: CurrentUser = Depends(require_doctor)) -> dict:
    """Private note, visible only to this doctor. An empty note deletes it."""
    await _get_visible(summary_id, user.id)
    db = await get_db()
    note = body.note.strip()
    if not note:
        await db.table("doctor_notes").delete().eq("summary_id", str(summary_id)).eq("doctor_id", user.id).execute()
        return {"note": None}
    res = await (
        db.table("doctor_notes")
        .upsert(
            {"summary_id": str(summary_id), "doctor_id": user.id, "note": note, "updated_at": _now()},
            on_conflict="summary_id,doctor_id",
        )
        .execute()
    )
    return {"note": res.data[0]}
