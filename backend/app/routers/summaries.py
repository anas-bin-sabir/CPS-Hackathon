"""Patient-owned summary writes.

The Supabase client uses the secret key and bypasses RLS, so every query here filters by
patient_id = caller, and every state change filters by the expected current status inside the
UPDATE itself, so two concurrent requests can't both succeed. The database trigger
(private.summaries_lifecycle) refuses any status change not in the flow:

    draft -> processing -> awaiting_confirmation -> confirmed -> shared -> reviewed
    processing -> failed -> processing (retry)
"""

import logging
import re
from datetime import datetime, timedelta, timezone
from typing import Any, Literal
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator

from app.auth import CurrentUser, require_patient
from app.db import get_db
from app.rate_limit import structure_rate_limit
from app.models.summary import LIST_FIELDS, SINGLE_FIELDS, PictogramTap, StructuredSummary, field_keys
from app.services.red_flags import red_flags
from app.services.structure import localize_summary, max_pain_from, refresh_overview, structure_summary
from app.services.translate import translate_texts

router = APIRouter()
log = logging.getLogger(__name__)

EDITABLE = ("awaiting_confirmation", "confirmed")
STRUCTURABLE = ("draft", "failed", "awaiting_confirmation")
STALE_PROCESSING = timedelta(minutes=3)

LANG_PATTERN = r"^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$"


# ---------------------------------------------------------------------------
# Request bodies
# ---------------------------------------------------------------------------


class SummaryCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    patient_language: str = Field(pattern=LANG_PATTERN)
    original_text: str | None = Field(default=None, max_length=4000)
    translated_text: str | None = Field(default=None, max_length=8000)
    input_modes: list[Literal["speech", "text", "pictogram"]] = Field(default_factory=list, max_length=3)
    pictograms: list[PictogramTap] = Field(default_factory=list, max_length=30)
    # Answering a doctor's follow-up questions about this earlier summary.
    follow_up_of: UUID | None = None

    @field_validator("original_text", "translated_text")
    @classmethod
    def _blank_to_none(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        return v or None


class FieldEdit(BaseModel):
    key: str = Field(min_length=1, max_length=64)
    value: str = Field(min_length=1, max_length=200)

    @field_validator("value")
    @classmethod
    def _strip(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("value cannot be blank")
        return v


class FieldsPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    edits: list[FieldEdit] = Field(default_factory=list, max_length=50)
    remove: list[str] = Field(default_factory=list, max_length=50)


class ShareBody(BaseModel):
    model_config = ConfigDict(extra="forbid")

    item_confirmations: dict[str, Literal["correct", "wrong"]]
    urgent: bool = False


# ---------------------------------------------------------------------------
# Pure helpers (no I/O): field edits, removal with list index shifting, max pain
# ---------------------------------------------------------------------------


class FieldChangeError(ValueError):
    pass


def _split_key(key: str) -> tuple[str, int | None]:
    if "." in key:
        name, _, idx = key.partition(".")
        if name in LIST_FIELDS and idx.isdigit():
            return name, int(idx)
        raise FieldChangeError(f"Unknown field key: {key}")
    if key in SINGLE_FIELDS:
        return key, None
    raise FieldChangeError(f"Unknown field key: {key}")


def remove_fields(
    structured: dict[str, Any], localized: dict[str, str] | None, remove: list[str]
) -> tuple[dict[str, Any], dict[str, str]]:
    """Remove fields by key. List items are removed in descending index order, and localized
    keys are remapped from old to new indices so they keep pointing at the same item."""
    s = StructuredSummary.model_validate(structured).model_dump()
    loc = dict(localized or {})
    valid = set(field_keys(StructuredSummary.model_validate(s)))
    for k in remove:
        if k not in valid:
            raise FieldChangeError(f"Unknown field key: {k}")

    to_remove = set(remove)
    key_map: dict[str, str | None] = {}  # old key -> new key (None = removed)

    for name in SINGLE_FIELDS:
        if name in to_remove:
            s[name] = None
            key_map[name] = None

    for name in LIST_FIELDS:
        items = s[name]
        drop = sorted((i for i in range(len(items)) if f"{name}.{i}" in to_remove), reverse=True)
        for i in drop:
            del items[i]
        new_i = 0
        for old_i in range(len(items) + len(drop)):
            old_key = f"{name}.{old_i}"
            if old_key in to_remove:
                key_map[old_key] = None
            else:
                key_map[old_key] = f"{name}.{new_i}"
                new_i += 1

    new_loc: dict[str, str] = {}
    for k, v in loc.items():
        if k in key_map:
            if key_map[k] is not None:
                new_loc[key_map[k]] = v  # type: ignore[index]
        elif k.partition(".")[0] in LIST_FIELDS:
            continue  # stale list key with no matching item
        else:
            new_loc[k] = v
    cleaned = StructuredSummary.model_validate(s).model_dump()
    return cleaned, new_loc


def apply_field_changes(
    structured: dict[str, Any],
    localized: dict[str, str] | None,
    edits: list[tuple[str, str]],
    remove: list[str],
) -> tuple[dict[str, Any], dict[str, str]]:
    """Apply edits (by current key), then removals. Returns (structured, localized)."""
    current = StructuredSummary.model_validate(structured)
    valid = set(field_keys(current))

    edit_keys = [k for k, _ in edits]
    if len(set(edit_keys)) != len(edit_keys):
        raise FieldChangeError("Each field can be edited only once per request")
    if len(set(remove)) != len(remove):
        raise FieldChangeError("Each field can be removed only once per request")
    if set(edit_keys) & set(remove):
        raise FieldChangeError("A field can't be edited and removed in the same request")
    for k in edit_keys + remove:
        if k not in valid:
            raise FieldChangeError(f"Unknown field key: {k}")

    s = current.model_dump()
    loc = dict(localized or {})
    for key, value in edits:
        name, idx = _split_key(key)
        target = s[name] if idx is None else s[name][idx]
        target["value"] = value
        target["source"] = "patient_edit"  # evidence is kept unchanged
        loc[key] = value  # the patient typed it in their own language

    # Revalidate after edits, before removal shifts the indices.
    s = StructuredSummary.model_validate(s).model_dump()
    if remove:
        s, loc = remove_fields(s, loc, remove)
    return s, loc


_PAIN_RE = re.compile(r"(\d{1,2})\s*/\s*(\d{1,2})")


def parse_pain(value: str) -> int | None:
    """'7/10' -> 7. Also accepts a bare '7'. Works with non-Latin digits (e.g. ۷/۱۰)."""
    m = _PAIN_RE.search(value)
    if m and int(m.group(2)) == 10:
        n = int(m.group(1))
        return n if 0 <= n <= 10 else None
    bare = value.strip()
    if bare.isdecimal() and len(bare) <= 2 and 0 <= int(bare) <= 10:
        return int(bare)
    return None


def recompute_max_pain(structured: dict[str, Any], pictograms: list[dict], current: int | None) -> int | None:
    """Called after severity was edited or removed. A patient-stated N/10 wins; otherwise fall
    back to the highest pain pictogram they tapped (a fact we still have)."""
    sev = structured.get("severity")
    if sev:
        parsed = parse_pain(sev.get("value") or "")
        if parsed is not None:
            return parsed
    return max_pain_from(pictograms)


# ---------------------------------------------------------------------------
# DB helpers
# ---------------------------------------------------------------------------


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _inputs(row: dict[str, Any]) -> dict[str, Any]:
    return row.get("inputs") or {}


async def _get_own(summary_id: UUID | str, user_id: str) -> dict[str, Any]:
    db = await get_db()
    res = await (
        db.table("summaries").select("*").eq("id", str(summary_id)).eq("patient_id", user_id).maybe_single().execute()
    )
    row = res.data if res else None
    if not row:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Summary not found")
    return row


def _require_status(row: dict[str, Any], allowed: tuple[str, ...]) -> None:
    if row["status"] not in allowed:
        if row["status"] in ("shared", "reviewed"):
            raise HTTPException(status.HTTP_409_CONFLICT, "This summary has already been shared")
        if row["status"] == "processing":
            raise HTTPException(status.HTTP_409_CONFLICT, "This summary is still being prepared")
        raise HTTPException(status.HTTP_409_CONFLICT, f"Not possible while the summary is {row['status']}")


async def _update_own(
    summary_id: UUID | str, user_id: str, values: dict[str, Any], expected: tuple[str, ...]
) -> dict[str, Any]:
    """Conditional update: only matches if the row is the caller's and still in an expected status."""
    db = await get_db()
    res = await (
        db.table("summaries")
        .update(values)
        .eq("id", str(summary_id))
        .eq("patient_id", user_id)
        .in_("status", list(expected))
        .execute()
    )
    if not res.data:
        raise HTTPException(status.HTTP_409_CONFLICT, "The summary changed in the meantime. Please reload.")
    return res.data[0]


def _require_content(row: dict[str, Any]) -> dict[str, Any]:
    if not row.get("draft_content"):
        raise HTTPException(status.HTTP_409_CONFLICT, "Summary has not been structured yet")
    return row["draft_content"]


def _is_stale(row: dict[str, Any]) -> bool:
    try:
        updated = datetime.fromisoformat(row["updated_at"])
    except (KeyError, TypeError, ValueError):
        return True
    return datetime.now(timezone.utc) - updated > STALE_PROCESSING


# ---------------------------------------------------------------------------
# Structuring pipeline (runs in the background)
# ---------------------------------------------------------------------------


async def _build_summary(row: dict[str, Any]) -> dict[str, Any]:
    """Run the AI pipeline for one row. Returns the column values to store."""
    inputs = _inputs(row)
    pictograms: list[dict] = inputs.get("pictograms") or []
    modes: list[str] = inputs.get("input_modes") or []
    original, translated = inputs.get("original_text"), inputs.get("translated_text")

    content, structured_by = await structure_summary(
        original_text=original,
        translated_text=translated,
        pictograms=pictograms,
        patient_language=row["patient_language"],
        text_source="speech" if "speech" in modes else "text",
    )
    content = StructuredSummary.model_validate(content).model_dump()
    max_pain = max_pain_from(pictograms)
    sev = content.get("severity")
    if max_pain is None and sev:
        max_pain = parse_pain(sev.get("value") or "")

    try:
        localized, loc_by = await localize_summary(content, row["patient_language"])
    except Exception:  # never break the demo flow on a localization failure
        localized, loc_by = {}, "none"
    if not localized:
        s = StructuredSummary.model_validate(content)
        for k in field_keys(s):
            name, idx = _split_key(k)
            f = content[name] if idx is None else content[name][idx]
            localized[k] = f["value"]

    # translation_by records whether any AI translation was involved in what the patient sees.
    translated_earlier = bool(translated and original and translated.strip() != original.strip())
    if loc_by == "demo-sample":
        translation_by = "demo-sample"
    elif translated_earlier or loc_by == "ai":
        translation_by = "ai"
    else:
        translation_by = "none"

    return {
        "draft_content": content,
        "structured_by": structured_by,
        "max_pain": max_pain,
        "localized": localized,
        "translation_by": translation_by,
        "item_confirmations": {},
    }


async def run_structuring(summary_id: str, patient_id: str) -> None:
    """processing -> awaiting_confirmation, or -> failed with a short reason. The phone sees the
    change through Realtime."""
    try:
        row = await _get_own(summary_id, patient_id)
        if row["status"] != "processing":
            return
        values = await _build_summary(row)
        if not field_keys(StructuredSummary.model_validate(values["draft_content"])):
            values = {"status": "failed", "failure_reason": "no_details"}
        else:
            values["status"] = "awaiting_confirmation"
    except Exception as e:  # noqa: BLE001 - the row must never stay stuck in processing
        log.warning("structuring failed summary=%s type=%s", summary_id, type(e).__name__)
        values = {"status": "failed", "failure_reason": "error"}
    try:
        await _update_own(summary_id, patient_id, values, ("processing",))
    except Exception as e:  # noqa: BLE001
        log.warning("structuring result not saved summary=%s type=%s", summary_id, type(e).__name__)


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_summary(body: SummaryCreate, user: CurrentUser = Depends(require_patient)) -> dict:
    if not (body.original_text or body.translated_text or body.pictograms):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Add some text or tap at least one pictogram")

    modes = list(dict.fromkeys(body.input_modes))
    if not modes:
        if body.original_text or body.translated_text:
            modes.append("text")
        if body.pictograms:
            modes.append("pictogram")

    db = await get_db()
    follow_up_of = None
    if body.follow_up_of:
        # Only the patient's own summary, and only one their doctor asked questions about.
        parent = await (
            db.table("doctor_responses")
            .select("summary_id, questions")
            .eq("summary_id", str(body.follow_up_of))
            .eq("patient_id", user.id)
            .execute()
        )
        if not parent.data or not parent.data[0].get("questions"):
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "There are no doctor questions to answer here")
        follow_up_of = str(body.follow_up_of)

    res = await (
        db.table("summaries")
        .insert(
            {
                "patient_id": user.id,
                "follow_up_of": follow_up_of,
                "status": "draft",
                "patient_language": body.patient_language,
                "inputs": {
                    "original_text": body.original_text,
                    "translated_text": body.translated_text,
                    "input_modes": modes,
                    "pictograms": [p.model_dump() for p in body.pictograms],
                },
                "max_pain": max_pain_from([p.model_dump() for p in body.pictograms]),
            }
        )
        .execute()
    )
    return res.data[0]


@router.post("/{summary_id}/structure", status_code=status.HTTP_202_ACCEPTED)
async def structure(
    summary_id: UUID,
    background: BackgroundTasks,
    user: CurrentUser = Depends(require_patient),
    _limited: CurrentUser = Depends(structure_rate_limit),
) -> dict:
    """Returns at once with status 'processing'. The AI work runs in the background, because an
    idle MedGemma Space can take 30-60 s to start and phones drop long requests."""
    row = await _get_own(summary_id, user.id)
    if row["status"] == "processing" and _is_stale(row):
        # The worker died (for example a Render restart). Let the patient retry.
        row = await _update_own(summary_id, user.id, {"status": "failed", "failure_reason": "timeout"}, ("processing",))
    _require_status(row, STRUCTURABLE)

    row = await _update_own(
        summary_id, user.id, {"status": "processing", "failure_reason": None}, STRUCTURABLE
    )
    background.add_task(run_structuring, str(summary_id), user.id)
    return row


@router.patch("/{summary_id}/fields")
async def patch_fields(summary_id: UUID, body: FieldsPatch, user: CurrentUser = Depends(require_patient)) -> dict:
    row = await _get_own(summary_id, user.id)
    _require_status(row, EDITABLE)
    content = _require_content(row)
    if not body.edits and not body.remove:
        return row

    # The patient types edits in their own language. Keep that for them (localized) and
    # translate it to English for the doctor (draft_content). If translation fails, the doctor
    # sees the patient's words as typed, which is still labeled "Edited by patient".
    edits = [(e.key, e.value) for e in body.edits]
    lang = row.get("patient_language") or "en"
    english_edits = edits
    if edits and lang != "en":
        texts, _by = await translate_texts([v for _, v in edits], lang, "en")
        if len(texts) == len(edits):
            english_edits = [(k, t.strip()[:200] or v) for (k, v), t in zip(edits, texts)]

    try:
        new_content, new_localized = apply_field_changes(content, row.get("localized"), english_edits, body.remove)
    except (FieldChangeError, ValidationError) as e:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(e))

    # apply_field_changes copied the English value into localized; restore the patient's own words.
    if edits and lang != "en":
        _, new_localized = apply_field_changes(content, row.get("localized"), edits, body.remove)
    # The model's overview may describe what was just changed or removed: rebuild it from the fields.
    new_content, new_localized = await refresh_overview(new_content, new_localized, lang)

    values: dict[str, Any] = {
        "draft_content": new_content,
        "localized": new_localized,
        "item_confirmations": {},  # keys may have shifted; confirmations happen at share time
    }
    severity_touched = "severity" in body.remove or any(e.key == "severity" for e in body.edits)
    if severity_touched:
        values["max_pain"] = recompute_max_pain(new_content, _inputs(row).get("pictograms") or [], row.get("max_pain"))
    # If the row was 'confirmed', the database clears confirmed_content and moves it back to
    # awaiting_confirmation, so an edited summary can never look patient-confirmed.
    return await _update_own(summary_id, user.id, values, EDITABLE)


@router.get("/{summary_id}/red-flags")
async def suggest_urgent(summary_id: UUID, user: CurrentUser = Depends(require_patient)) -> dict:
    """Rules that suggest marking the summary urgent. It only suggests: the patient decides."""
    row = await _get_own(summary_id, user.id)
    flags = red_flags(row.get("draft_content"), row.get("max_pain"))
    return {"flags": [{"id": f.id, "reason": f.reason} for f in flags]}


@router.post("/{summary_id}/share")
async def share(summary_id: UUID, body: ShareBody, user: CurrentUser = Depends(require_patient)) -> dict:
    """awaiting_confirmation -> confirmed -> shared in one request. Items marked wrong are removed,
    the result is snapshotted into confirmed_content, then shared."""
    row = await _get_own(summary_id, user.id)
    _require_status(row, EDITABLE)
    content = _require_content(row)
    keys = field_keys(StructuredSummary.model_validate(content))

    missing = [k for k in keys if k not in body.item_confirmations]
    extra = [k for k in body.item_confirmations if k not in keys]
    if missing or extra:
        detail = []
        if missing:
            detail.append(f"Not confirmed: {', '.join(missing)}")
        if extra:
            detail.append(f"Unknown field keys: {', '.join(extra)}")
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "; ".join(detail))

    wrong = [k for k in keys if body.item_confirmations[k] == "wrong"]
    new_content, new_localized = remove_fields(content, row.get("localized"), wrong)
    remaining = field_keys(StructuredSummary.model_validate(new_content))
    if not remaining:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Every item was marked wrong. Please add more in your own words.")
    if wrong:
        new_content, new_localized = await refresh_overview(new_content, new_localized, row.get("patient_language") or "en")
    confirmations = {k: "correct" for k in remaining}

    max_pain = row.get("max_pain")
    if "severity" in wrong:
        max_pain = recompute_max_pain(new_content, _inputs(row).get("pictograms") or [], max_pain)

    if row["status"] == "awaiting_confirmation":
        await _update_own(
            summary_id,
            user.id,
            {
                "draft_content": new_content,
                "confirmed_content": new_content,
                "confirmed_at": _now(),
                "localized": new_localized,
                "item_confirmations": confirmations,
                "max_pain": max_pain,
                "urgent": body.urgent,
                "status": "confirmed",
            },
            ("awaiting_confirmation",),
        )
    # (If an earlier request stopped after confirming, the row is already 'confirmed' with the
    # same content, and this step finishes the share.)
    return await _update_own(
        summary_id, user.id, {"status": "shared", "shared_at": _now(), "urgent": body.urgent}, ("confirmed",)
    )
