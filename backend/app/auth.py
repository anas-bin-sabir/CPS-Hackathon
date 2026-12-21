"""Verify the caller's Supabase access token and load their profile.

FastAPI uses the Supabase secret key, which bypasses RLS. These dependencies are therefore the
only thing standing between a request and the data, so every route must use one of them.
"""

from dataclasses import dataclass
from typing import Any

import httpx
import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import get_settings
from app.db import get_db

_bearer = HTTPBearer(auto_error=False)
_jwks_client: jwt.PyJWKClient | None = None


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


def _jwks() -> jwt.PyJWKClient:
    global _jwks_client
    if _jwks_client is None:
        url = f"{get_settings().supabase_url}/auth/v1/.well-known/jwks.json"
        # Supabase caches JWKS for 10 minutes at the edge; don't cache longer than that.
        _jwks_client = jwt.PyJWKClient(url, cache_keys=True, lifespan=600)
    return _jwks_client


async def _verify_via_auth_server(token: str) -> str:
    """Fallback for projects still on a shared-secret (HS256) signing key."""
    s = get_settings()
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.get(
            f"{s.supabase_url}/auth/v1/user",
            headers={"apikey": s.supabase_publishable_key, "Authorization": f"Bearer {token}"},
        )
    if r.status_code != 200:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired token")
    return r.json()["id"]


async def _verify_token(token: str) -> str:
    s = get_settings()
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Malformed token")

    if header.get("alg") == "HS256":
        return await _verify_via_auth_server(token)

    try:
        key = _jwks().get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            key.key,
            algorithms=["ES256", "RS256", "EdDSA"],
            audience="authenticated",
            issuer=f"{s.supabase_url}/auth/v1",
        )
    except jwt.PyJWTError:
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
