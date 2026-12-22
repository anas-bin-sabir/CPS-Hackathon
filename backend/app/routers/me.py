"""The caller's own profile. Users can never change role, approved or suspended here."""

from datetime import datetime, timezone
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.auth import CurrentUser, get_current_user, invalidate_profile
from app.db import get_db

router = APIRouter()

LANG_PATTERN = r"^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$"


class Preferences(BaseModel):
    model_config = ConfigDict(extra="forbid")

    preferred_mode: Literal["speech", "text", "pictograms"] | None = None
    language: str | None = Field(default=None, pattern=LANG_PATTERN)
    text_size: Literal["normal", "large", "xlarge"] | None = None
    high_contrast: bool | None = None
    read_aloud: bool | None = None


class ProfilePatch(BaseModel):
    # extra="forbid" rejects role/approved/suspended/real-name fields outright.
    model_config = ConfigDict(extra="forbid")

    display_name: str | None = Field(default=None, min_length=1, max_length=40)
    preferences: Preferences | None = None
    communication_needs: str | None = Field(default=None, max_length=300)

    @field_validator("display_name")
    @classmethod
    def _strip_name(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = v.strip()
        if not 1 <= len(v) <= 40:
            raise ValueError("display_name must be 1 to 40 characters")
        return v


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


async def _update_own(user_id: str, values: dict[str, Any], *, extra_filters: dict[str, Any] | None = None) -> dict:
    db = await get_db()
    q = db.table("profiles").update(values).eq("id", user_id)
    for col, val in (extra_filters or {}).items():
        q = q.eq(col, val)
    res = await q.execute()
    invalidate_profile(user_id)
    if not res.data:
        raise HTTPException(status.HTTP_409_CONFLICT, "Profile could not be updated")
    return res.data[0]


@router.get("")
async def get_me(user: CurrentUser = Depends(get_current_user)) -> dict:
    return user.profile


@router.patch("")
async def patch_me(body: ProfilePatch, user: CurrentUser = Depends(get_current_user)) -> dict:
    sent = body.model_fields_set
    values: dict[str, Any] = {}

    if "display_name" in sent:
        if body.display_name is None:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "display_name cannot be null")
        values["display_name"] = body.display_name

    if "preferences" in sent and body.preferences is not None:
        # Merge: only keys the client sent replace the stored ones.
        merged = dict(user.profile.get("preferences") or {})
        merged.update(body.preferences.model_dump(exclude_unset=True))
        values["preferences"] = merged

    if "communication_needs" in sent:
        needs = (body.communication_needs or "").strip()
        values["communication_needs"] = needs or None

    if not values:
        return user.profile

    values["updated_at"] = _now()
    return await _update_own(user.id, values)


@router.post("/request-doctor")
async def request_doctor(user: CurrentUser = Depends(get_current_user)) -> dict:
    if user.role != "patient":
        raise HTTPException(status.HTTP_409_CONFLICT, "Only patient accounts can request doctor access")
    return await _update_own(
        user.id,
        {"requested_role": "doctor", "updated_at": _now()},
        extra_filters={"role": "patient"},
    )
