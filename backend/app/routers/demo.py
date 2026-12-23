"""Guest access for judges (hackathon rule 5.2).

"Try as patient" is a Supabase anonymous sign-in in the browser; a database trigger assigns every
guest patient to the shared demo doctor. "Try as doctor" calls this route, which returns a one-time
sign-in token for that one shared doctor account, so every judge sees the same queue.

The token comes from the Supabase admin API (generate_link), which sends no email. The browser
exchanges it with supabase.auth.verifyOtp({ token_hash, type }).
"""

import asyncio
import logging
import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.auth import CurrentUser, invalidate_profile, require_patient
from app.config import get_settings
from app.db import get_db
from app.rate_limit import _client_ip
from app.services.demo_cases import ensure_demo_caseload, seed_guest_history

router = APIRouter()
log = logging.getLogger(__name__)

_lock = asyncio.Lock()
_hits: dict[str, deque[float]] = defaultdict(deque)


def _limit(request: Request, per_minute: int = 10) -> None:
    now = time.time()
    q = _hits[_client_ip(request)]
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= per_minute:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many requests, try again shortly")
    q.append(now)


async def _find_demo_doctor() -> str | None:
    db = await get_db()
    res = await db.table("profiles").select("id").eq("is_demo_doctor", True).maybe_single().execute()
    return res.data["id"] if res and res.data else None


async def ensure_demo_doctor() -> str:
    """Create the shared demo doctor on first use, and assign every existing guest patient to it."""
    async with _lock:
        doctor_id = await _find_demo_doctor()
        if doctor_id:
            return doctor_id

        s = get_settings()
        db = await get_db()
        try:
            created = await db.auth.admin.create_user(
                {"email": s.demo_doctor_email, "email_confirm": True, "app_metadata": {"demo": True}}
            )
            doctor_id = created.user.id
        except Exception as e:  # already exists (for example created by another instance)
            log.info("demo doctor create skipped type=%s", type(e).__name__)
            users = await db.auth.admin.list_users()
            match = next((u for u in users if (u.email or "").lower() == s.demo_doctor_email.lower()), None)
            if not match:
                raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Demo doctor is not available")
            doctor_id = match.id

        await (
            db.table("profiles")
            .update(
                {
                    "role": "doctor",
                    "approved": True,
                    "requested_role": None,
                    "is_demo_doctor": True,
                    "display_name": "Demo Doctor",
                }
            )
            .eq("id", doctor_id)
            .execute()
        )
        invalidate_profile(doctor_id)
        guests = await db.table("profiles").select("id").eq("is_guest", True).eq("role", "patient").execute()
        rows = [{"doctor_id": doctor_id, "patient_id": g["id"]} for g in (guests.data or [])]
        if rows:
            await db.table("care_assignments").upsert(rows, ignore_duplicates=True).execute()
        return doctor_id


@router.post("/doctor-session")
async def demo_doctor_session(request: Request) -> dict[str, str]:
    s = get_settings()
    if not s.demo_mode:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    _limit(request)
    doctor_id = await ensure_demo_doctor()
    # A full, fresh-looking queue, so the first screen a judge sees is a working clinic.
    try:
        await asyncio.wait_for(ensure_demo_caseload(doctor_id), 25)
    except asyncio.TimeoutError:
        log.warning("demo caseload timed out")

    db = await get_db()
    link = await db.auth.admin.generate_link({"type": "magiclink", "email": s.demo_doctor_email})
    props = link.properties
    return {"token_hash": props.hashed_token, "type": props.verification_type or "magiclink"}


@router.post("/patient-history")
async def demo_patient_history(request: Request, user: CurrentUser = Depends(require_patient)) -> dict[str, int]:
    """A new guest patient starts with a short sample history (one summary their doctor answered,
    one waiting), so History and doctor replies have something to show. Guests only, once."""
    if not get_settings().demo_mode or not user.profile.get("is_guest"):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    _limit(request)
    doctor_id = await _find_demo_doctor()
    try:
        added = await seed_guest_history(user.id, doctor_id)
    except Exception as e:  # noqa: BLE001 - the demo works without it
        log.warning("guest history failed type=%s", type(e).__name__)
        added = 0
    return {"added": added}


@router.post("/warm")
async def demo_warm(request: Request) -> dict[str, str]:
    """Called on a schedule (GitHub Actions) so the free-plan API never sleeps and the demo
    doctor's queue is already fresh when someone taps "Try as doctor". Changes nothing else."""
    if not get_settings().demo_mode:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    _limit(request, per_minute=3)
    doctor_id = await ensure_demo_doctor()
    try:
        await asyncio.wait_for(ensure_demo_caseload(doctor_id), 25)
    except asyncio.TimeoutError:
        log.warning("demo warm timed out")
    return {"status": "warm"}
