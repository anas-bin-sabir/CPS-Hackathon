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


def _check(key: str, now: float, per_minute: int, per_day: int) -> None:
    q = _hits[key]
    while q and now - q[0] > 86_400:
        q.popleft()
    last_minute = sum(1 for t in q if now - t < 60)
    if last_minute >= per_minute or len(q) >= per_day:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many requests, try again shortly")


def _limit(request: Request, user: CurrentUser, scope: str, per_minute: int, per_day: int) -> CurrentUser:
    now = time.time()
    m = max(1, get_settings().ip_rate_limit_multiplier)
    limits = [
        (f"{scope}user:{user.id}", per_minute, per_day),
        # Shared networks (venue Wi-Fi) put many people behind one IP, so the IP budget is larger.
        (f"{scope}ip:{_client_ip(request)}", per_minute * m, per_day * m),
    ]
    for k, pm, pd in limits:
        _check(k, now, pm, pd)
    for k, _, _ in limits:
        _hits[k].append(now)
    return user


async def ai_rate_limit(request: Request, user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
    """Transcribe, translate and corrections share one budget."""
    s = get_settings()
    return _limit(request, user, "", s.rate_limit_per_minute, s.rate_limit_per_day)


async def structure_rate_limit(request: Request, user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
    """POST /summaries/{id}/structure runs MedGemma or Gemini, the most expensive call, so it has
    its own, smaller budget. Separate from ai_rate_limit so speaking a few times doesn't block it."""
    s = get_settings()
    return _limit(request, user, "structure:", s.structure_rate_limit_per_minute, s.structure_rate_limit_per_day)
