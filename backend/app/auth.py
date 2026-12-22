"""Verify the caller's Supabase access token and load their profile.

FastAPI uses the Supabase secret key, which bypasses RLS. These dependencies are therefore the
only thing standing between a request and the data, so every route must use one of them.
"""

import asyncio
import logging
import time
from dataclasses import dataclass
from typing import Any

import httpx
import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import get_settings
from app.db import get_db

log = logging.getLogger(__name__)
JWT_LEEWAY_SECONDS = 30
_bearer = HTTPBearer(auto_error=False)


@dataclass
class CurrentUser:
    id: str
    profile: dict[str, Any]

    @property
    def role(self) -> str:
        return self.profile["role"]

    @property
    def is_approved_doctor(self) -> bool:
        return self.role == "doctor" and bool(self.profile.get("approved"))


# Signing keys from Supabase's JWKS, by key id. Kept after a failed refresh, so a short network
# outage doesn't stop every request: the keys rarely change, and Supabase Auth is asked directly
# for any key id we don't know.
JWKS_TTL_SECONDS = 600  # Supabase caches JWKS for 10 minutes at the edge
UNKNOWN_KID_REFETCH_SECONDS = 30
_jwks_keys: dict[str, jwt.PyJWK] = {}
_jwks_fetched_at = 0.0
_jwks_attempted_at = float("-inf")
_jwks_lock = asyncio.Lock()


async def _fetch_jwks() -> None:
    global _jwks_keys, _jwks_fetched_at, _jwks_attempted_at
    _jwks_attempted_at = time.monotonic()
    url = f"{get_settings().supabase_url}/auth/v1/.well-known/jwks.json"
    for attempt in range(3):
        try:
            async with httpx.AsyncClient(timeout=5) as client:
                r = await client.get(url)
            r.raise_for_status()
            keys: dict[str, jwt.PyJWK] = {}
            for k in r.json().get("keys", []):
                try:
                    keys[k["kid"]] = jwt.PyJWK(k)
                except (jwt.PyJWTError, KeyError):
                    continue
            if keys:
                _jwks_keys, _jwks_fetched_at = keys, time.monotonic()
                return
        except (httpx.HTTPError, ValueError) as e:
            log.warning("jwks fetch failed attempt=%d type=%s", attempt + 1, type(e).__name__)
        await asyncio.sleep(0.3 * (attempt + 1))
    # Keep whatever keys we already had.


async def _signing_key(kid: str | None) -> jwt.PyJWK | None:
    def needs_fetch() -> bool:
        now = time.monotonic()
        since_attempt = now - _jwks_attempted_at
        if not _jwks_keys:
            return since_attempt > 2  # first request, or retry soon after a failed fetch
        if now - _jwks_fetched_at > JWKS_TTL_SECONDS:
            return since_attempt > 5
        # Unknown key id: maybe keys were rotated. Refetch, but not on every request.
        return kid not in _jwks_keys and since_attempt > UNKNOWN_KID_REFETCH_SECONDS

    if needs_fetch():
        if kid in _jwks_keys:
            # The key is known, only the cache is old: answer now, refresh in the background.
            if not _jwks_lock.locked():
                asyncio.get_running_loop().create_task(_refresh_locked(needs_fetch))
        else:
            async with _jwks_lock:  # parallel requests share one fetch
                if needs_fetch():
                    await _fetch_jwks()
    return _jwks_keys.get(kid) if kid else None


async def _refresh_locked(still_needed) -> None:
    async with _jwks_lock:
        if still_needed():
            await _fetch_jwks()


async def _verify_via_auth_server(token: str) -> str:
    """Ask Supabase Auth directly. Used for HS256 projects, and when the token's key id isn't in
    the JWKS (keys were rotated) or the JWKS couldn't be fetched. Retries brief network errors."""
    s = get_settings()
    r = None
    for attempt in range(3):
        try:
            async with httpx.AsyncClient(timeout=8) as client:
                r = await client.get(
                    f"{s.supabase_url}/auth/v1/user",
                    headers={"apikey": s.supabase_publishable_key, "Authorization": f"Bearer {token}"},
                )
            break
        except httpx.HTTPError as e:
            log.warning("auth server verify failed attempt=%d type=%s", attempt + 1, type(e).__name__)
            await asyncio.sleep(0.4 * (attempt + 1))
    if r is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Sign-in service unreachable, try again")
    if r.status_code == 200:
        return r.json()["id"]
    if r.status_code in (401, 403):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired token")
    # 429 or 5xx from Supabase: not the user's fault, so don't tell them their session ended.
    log.warning("auth server verify status=%s", r.status_code)
    raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Sign-in service busy, try again")


async def _verify_token(token: str) -> str:
    s = get_settings()
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Malformed token")

    if header.get("alg") == "HS256":
        return await _verify_via_auth_server(token)

    key = await _signing_key(header.get("kid"))
    if key is None:
        # Unknown key id (rotated keys) or no JWKS yet. Supabase Auth can still decide.
        log.info("no jwks key for token, asking auth server")
        return await _verify_via_auth_server(token)

    try:
        claims = jwt.decode(
            token,
            key.key,
            algorithms=["ES256", "RS256", "EdDSA"],
            audience="authenticated",
            issuer=f"{s.supabase_url}/auth/v1",
            # Small allowance for clock differences between Supabase, this server and the browser.
            leeway=JWT_LEEWAY_SECONDS,
        )
    except jwt.ExpiredSignatureError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired token")
    except jwt.PyJWTError as e:
        log.info("jwt rejected type=%s", type(e).__name__)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired token")
    return claims["sub"]


async def get_current_user(
    request: Request,
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> CurrentUser:
    if creds is None or creds.scheme.lower() != "bearer":
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Missing bearer token")
    user_id = await _verify_token(creds.credentials)

    db = await get_db()
    res = await db.table("profiles").select("*").eq("id", user_id).maybe_single().execute()
    profile = res.data if res else None
    if not profile:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "No profile for this user")
    if profile.get("suspended"):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Account suspended")

    user = CurrentUser(id=user_id, profile=profile)
    request.state.user_id = user_id  # used by the rate limiter
    return user


def require_role(*roles: str):
    async def dep(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if user.role not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Not allowed for this role")
        if user.role == "doctor" and not user.profile.get("approved"):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Doctor account awaiting approval")
        return user

    return dep


require_patient = require_role("patient")
require_doctor = require_role("doctor")
require_admin = require_role("admin")
