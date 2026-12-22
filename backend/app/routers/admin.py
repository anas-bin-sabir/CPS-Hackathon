"""Admin writes. Admins never read or receive summary content from these routes.

Every write records an audit entry. audit_log.target_id is a uuid column, so pictogram upserts
(text ids) are logged without a target id.
"""

import asyncio
import logging
import re
from datetime import datetime, timezone
from typing import Any, Literal
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, HTTPException, Path, Query, Request, Response, status
from postgrest.exceptions import APIError
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.auth import CurrentUser, check_role, invalidate_profile, load_profile, require_admin, verified_user_id
from app.config import get_settings
from app.db import audit, get_db
from app.rate_limit import _limit
from app.services.pictograms import search_arasaac, suggest_labels

router = APIRouter()
log = logging.getLogger(__name__)

LANG_RE = r"^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$"
PICTOGRAM_ID_RE = r"^pictogram:[a-z0-9-]+$"
BAN_FOREVER = "876000h"  # ~100 years; Supabase Auth has no "permanent" value


class RoleBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: Literal["patient", "doctor", "admin"]


class SuspendBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    suspended: bool


class ApproveBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    approved: bool


class AssignmentBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    doctor_id: UUID
    patient_id: UUID


class PictogramBody(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: Literal["body", "pain", "symptom", "duration"]
    arasaac_id: int | None = Field(default=None, ge=0)
    labels: dict[str, str] = Field(default_factory=dict, max_length=20)
    value: str | None = Field(default=None, max_length=40)
    sort_order: int = 0
    active: bool = True

    @field_validator("labels")
    @classmethod
    def _labels(cls, v: dict[str, str]) -> dict[str, str]:
        out: dict[str, str] = {}
        for lang, text in v.items():
            if not re.fullmatch(LANG_RE, lang):
                raise ValueError(f"Invalid language code: {lang}")
            text = text.strip()
            if not 1 <= len(text) <= 60:
                raise ValueError(f"Label for {lang} must be 1 to 60 characters")
            out[lang] = text
        return out


class PictogramCreate(PictogramBody):
    id: str = Field(pattern=PICTOGRAM_ID_RE, max_length=64)


class PictogramPatch(BaseModel):
    """Partial update. Only the keys sent are changed, so a quick retire/restore sends just `active`."""

    model_config = ConfigDict(extra="forbid")

    category: Literal["body", "pain", "symptom", "duration"] | None = None
    arasaac_id: int | None = Field(default=None, ge=0)
    labels: dict[str, str] | None = Field(default=None, max_length=20)
    value: str | None = Field(default=None, max_length=40)
    sort_order: int | None = None
    active: bool | None = None

    @field_validator("labels")
    @classmethod
    def _labels(cls, v: dict[str, str] | None) -> dict[str, str] | None:
        if v is None:
            return v
        out = PictogramBody._labels(v)
        if "en" not in out:
            raise ValueError("An English label is required")
        return out


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


async def _get_profile(user_id: str) -> dict[str, Any]:
    db = await get_db()
    res = await db.table("profiles").select("id, role, requested_role, approved, suspended").eq("id", user_id).maybe_single().execute()
    row = res.data if res else None
    if not row:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    return row


async def _update_profile(user_id: str, values: dict[str, Any]) -> dict[str, Any]:
    db = await get_db()
    res = await db.table("profiles").update({**values, "updated_at": _now()}).eq("id", user_id).execute()
    invalidate_profile(user_id)
    if not res.data:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    return res.data[0]


# ---------------------------------------------------------------------------
# Users
# ---------------------------------------------------------------------------


@router.post("/users/{user_id}/role")
async def set_role(user_id: UUID, body: RoleBody, admin: CurrentUser = Depends(require_admin)) -> dict:
    uid = str(user_id)
    if uid == admin.id and body.role != "admin":
        raise HTTPException(status.HTTP_409_CONFLICT, "You can't remove your own admin role")
    await _get_profile(uid)

    values: dict[str, Any] = {"role": body.role}
    if body.role == "doctor":
        # An admin assigning the doctor role is an approval; otherwise the account is locked out.
        values.update(approved=True, requested_role=None)
    row = await _update_profile(uid, values)
    await audit(admin.id, "user.role", target_id=uid)
    return row


@router.post("/users/{user_id}/suspend")
async def suspend(user_id: UUID, body: SuspendBody, admin: CurrentUser = Depends(require_admin)) -> dict:
    uid = str(user_id)
    if uid == admin.id:
        raise HTTPException(status.HTTP_409_CONFLICT, "You can't suspend yourself")
    row = await _update_profile(uid, {"suspended": body.suspended})

    # The API already rejects suspended profiles on every request. Banning in Supabase Auth also
    # stops token refresh. (auth.admin.sign_out needs the user's own JWT, which we don't have.)
    db = await get_db()
    try:
        await db.auth.admin.update_user_by_id(uid, {"ban_duration": BAN_FOREVER if body.suspended else "none"})
    except Exception as e:  # profile flag is the source of truth; don't fail the request
        log.warning("Auth ban update failed for %s: %s", uid, type(e).__name__)

    await audit(admin.id, "user.suspend", target_id=uid)
    return row


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
async def delete_user(user_id: UUID, admin: CurrentUser = Depends(require_admin)) -> Response:
    uid = str(user_id)
    if uid == admin.id:
        raise HTTPException(status.HTTP_409_CONFLICT, "You can't delete yourself")
    await _get_profile(uid)

    db = await get_db()
    await db.auth.admin.delete_user(uid)  # profile, summaries and assignments cascade
    invalidate_profile(uid)
    await audit(admin.id, "user.delete", target_id=uid)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/doctors/{user_id}/approve")
async def approve_doctor(user_id: UUID, body: ApproveBody, admin: CurrentUser = Depends(require_admin)) -> dict:
    uid = str(user_id)
    if uid == admin.id:
        raise HTTPException(status.HTTP_409_CONFLICT, "You can't change your own role")
    profile = await _get_profile(uid)
    if profile.get("requested_role") != "doctor" and profile["role"] != "doctor":
        raise HTTPException(status.HTTP_409_CONFLICT, "This user hasn't requested doctor access")

    if body.approved:
        values = {"role": "doctor", "approved": True, "requested_role": None}
    else:
        values = {"approved": False, "requested_role": None}
    row = await _update_profile(uid, values)
    await audit(admin.id, "doctor.approve", target_id=uid)
    return row


# ---------------------------------------------------------------------------
# Care assignments
# ---------------------------------------------------------------------------


@router.post("/assignments", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
async def add_assignment(body: AssignmentBody, admin: CurrentUser = Depends(require_admin)) -> Response:
    did, pid = str(body.doctor_id), str(body.patient_id)
    doctor = await _get_profile(did)
    patient = await _get_profile(pid)
    if doctor["role"] != "doctor":
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "doctor_id is not a doctor")
    if patient["role"] != "patient":
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "patient_id is not a patient")

    db = await get_db()
    await (
        db.table("care_assignments")
        .upsert({"doctor_id": did, "patient_id": pid}, on_conflict="doctor_id,patient_id", ignore_duplicates=True)
        .execute()
    )
    await audit(admin.id, "assignment.add", target_id=pid)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/assignments", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
async def remove_assignment(body: AssignmentBody, admin: CurrentUser = Depends(require_admin)) -> Response:
    did, pid = str(body.doctor_id), str(body.patient_id)
    db = await get_db()
    res = await db.table("care_assignments").delete().eq("doctor_id", did).eq("patient_id", pid).execute()
    if not res.data:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Assignment not found")
    await audit(admin.id, "assignment.remove", target_id=pid)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------
# Pictogram library
# ---------------------------------------------------------------------------


@router.post("/pictograms", status_code=status.HTTP_201_CREATED)
async def create_pictogram(body: PictogramCreate, admin: CurrentUser = Depends(require_admin)) -> dict:
    """Add a new pictogram. Unlike PUT, this never overwrites an existing id."""
    if "en" not in body.labels:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "An English label is required")
    db = await get_db()
    try:
        res = await db.table("pictograms").insert({**body.model_dump(), "updated_at": _now()}).execute()
    except APIError as e:
        if e.code == "23505":  # unique_violation
            raise HTTPException(status.HTTP_409_CONFLICT, "A pictogram with this id already exists") from None
        raise
    await audit(admin.id, "pictogram.create")
    return res.data[0]


@router.patch("/pictograms/{pictogram_id}")
async def update_pictogram(
    body: PictogramPatch,
    pictogram_id: str = Path(pattern=PICTOGRAM_ID_RE, max_length=64),
    admin: CurrentUser = Depends(require_admin),
) -> dict:
    sent = body.model_dump(exclude_unset=True)
    if not sent:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Nothing to update")
    for key in ("category", "labels", "sort_order", "active"):
        if key in sent and sent[key] is None:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, f"{key} cannot be null")

    db = await get_db()
    res = await db.table("pictograms").update({**sent, "updated_at": _now()}).eq("id", pictogram_id).execute()
    if not res.data:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Pictogram not found")

    if set(sent) == {"active"}:
        action = "pictogram.restore" if sent["active"] else "pictogram.retire"
    else:
        action = "pictogram.update"
    await audit(admin.id, action)
    return res.data[0]


@router.put("/pictograms/{pictogram_id}")
async def upsert_pictogram(
    body: PictogramBody,
    pictogram_id: str = Path(pattern=PICTOGRAM_ID_RE, max_length=64),
    admin: CurrentUser = Depends(require_admin),
) -> dict:
    db = await get_db()
    res = await (
        db.table("pictograms")
        .upsert({"id": pictogram_id, **body.model_dump(), "updated_at": _now()}, on_conflict="id")
        .execute()
    )
    await audit(admin.id, "pictogram.upsert")
    return res.data[0]


# ---------------------------------------------------------------------------
# Quick add: ARASAAC search and suggested labels
# ---------------------------------------------------------------------------


class SuggestLabelsBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    english: str = Field(min_length=1, max_length=60)
    languages: list[str] = Field(default_factory=list, max_length=20)
    arasaac_id: int | None = Field(default=None, ge=0)

    @field_validator("english")
    @classmethod
    def _english(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("English label is required")
        return v

    @field_validator("languages")
    @classmethod
    def _languages(cls, v: list[str]) -> list[str]:
        for code in v:
            if not re.fullmatch(LANG_RE, code):
                raise ValueError(f"Invalid language code: {code}")
        return v


async def admin_ai_limit(request: Request, admin: CurrentUser = Depends(require_admin)) -> CurrentUser:
    """Label suggestions call Gemini, so they share the per-user AI budget."""
    s = get_settings()
    return _limit(request, admin, "", s.rate_limit_per_minute, s.rate_limit_per_day)


@router.get("/pictograms/arasaac")
async def arasaac_search(
    q: str = Query(min_length=2, max_length=60),
    _admin: CurrentUser = Depends(require_admin),
) -> dict:
    """Search ARASAAC's public library by an English word. Proxied so results are cached."""
    try:
        results = await search_arasaac(q.strip())
    except httpx.HTTPError as e:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "ARASAAC is unreachable, try again") from e
    return {"results": results}


@router.post("/pictograms/suggest-labels")
async def pictogram_suggest_labels(body: SuggestLabelsBody, _admin: CurrentUser = Depends(admin_ai_limit)) -> dict:
    """Suggested labels in each language for the admin to review. Nothing is saved here."""
    labels, sources = await suggest_labels(body.english, body.languages, body.arasaac_id)
    return {"labels": labels, "sources": sources}


# ---------------------------------------------------------------------------
# Overview stats
# ---------------------------------------------------------------------------


@router.get("/stats")
async def stats(
    days: int = Query(30, ge=1, le=365),
    user_id: str = Depends(verified_user_id),
) -> dict:
    """Numbers for the admin dashboard: counts and per-day series only.

    Computed by public.admin_overview() in the database, which reads metadata columns only, so no
    summary content, user id or row id reaches this route. The caller's profile and the numbers are
    read at the same time (saves one round trip to Supabase); the numbers are only returned after
    the admin check passes.
    """
    db = await get_db()
    profile, numbers = await asyncio.gather(
        load_profile(user_id),
        db.rpc("admin_overview", {"p_days": days}).execute(),
        return_exceptions=True,
    )
    if isinstance(profile, BaseException):
        raise profile
    check_role(user_id, profile, "admin")
    if isinstance(numbers, BaseException):
        log.error("admin_overview failed type=%s", type(numbers).__name__)
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Dashboard numbers are unavailable")
    return numbers.data or {}
