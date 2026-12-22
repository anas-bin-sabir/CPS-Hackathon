"""In-memory per-visitor rate limit for AI routes.

Render's free plan runs one instance, so memory is enough for the demo. Limits apply to both the
user id and the client IP, so one person can't get around them with many anonymous accounts.
"""

import time
from collections import defaultdict, deque

from fastapi import Depends, HTTPException, Request, status

from app.auth import CurrentUser, get_current_user
from app.config import get_settings

_hits: dict[str, deque[float]] = defaultdict(deque)


def _client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        # The first entries are written by the client, so anyone could rotate them to dodge the
        # limit. Count back from the end, past the proxies we trust (TRUSTED_PROXY_HOPS).
        parts = [p.strip() for p in fwd.split(",") if p.strip()]
        hops = max(1, get_settings().trusted_proxy_hops)
        return parts[max(0, len(parts) - hops)]
    return request.client.host if request.client else "unknown"


def _check(key: str, now: float) -> None:
    s = get_settings()
    q = _hits[key]
    while q and now - q[0] > 86_400:
        q.popleft()
    last_minute = sum(1 for t in q if now - t < 60)
    if last_minute >= s.rate_limit_per_minute or len(q) >= s.rate_limit_per_day:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many requests, try again shortly")


async def ai_rate_limit(request: Request, user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
    now = time.time()
    keys = [f"user:{user.id}", f"ip:{_client_ip(request)}"]
    for k in keys:
        _check(k, now)
    for k in keys:
        _hits[k].append(now)
    return user
