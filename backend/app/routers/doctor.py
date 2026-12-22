"""Doctor reads of a single summary, and marking it reviewed.

Doctors only ever get `confirmed_content`, the snapshot the patient approved. Every successful view
is written to the audit log, which is why the detail page reads through here and not Supabase.
"""

from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import CurrentUser, require_doctor
from app.db import audit, get_db
from app.services.red_flags import red_flags

router = APIRouter()

VISIBLE = ["shared", "reviewed"]
# Columns a doctor may receive. draft_content and localized stay with the patient.
DOCTOR_COLUMNS = (
    "id, patient_id, status, patient_language, inputs, confirmed_content, structured_by, translation_by, "
    "item_confirmations, urgent, max_pain, flagged, confirmed_at, shared_at, reviewed_at, reviewed_by, created_at"
)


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
    return {**summary, "patient": patient, "red_flags": [{"id": f.id, "reason": f.reason} for f in flags]}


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
