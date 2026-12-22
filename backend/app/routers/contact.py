"""Landing page contact form. No sign-in needed, so it is rate-limited per IP and has a honeypot."""

import logging
import time
from collections import defaultdict, deque
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

from app.db import get_db
from app.rate_limit import _client_ip

router = APIRouter()
log = logging.getLogger(__name__)

WINDOW_SECONDS = 600
PER_WINDOW = 5
_hits: dict[str, deque[float]] = defaultdict(deque)

EMAIL_PATTERN = r"^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$"


class ContactRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Annotated[str, StringConstraints(strip_whitespace=True, max_length=80)] | None = None
    email: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200, pattern=EMAIL_PATTERN)]
    topic: Literal["general", "demo", "feedback", "accessibility"] = "general"
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=2000)]
    # Honeypot: hidden from people, filled in by bots. A filled value is accepted and dropped.
    website: str | None = Field(default=None, max_length=200)

    @field_validator("name")
    @classmethod
    def _blank_name(cls, v: str | None) -> str | None:
        return v or None


def _limit(request: Request) -> None:
    now = time.time()
    q = _hits[_client_ip(request)]
    while q and now - q[0] > WINDOW_SECONDS:
        q.popleft()
    if len(q) >= PER_WINDOW:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many messages. Please try again later.")
    q.append(now)


@router.post("", status_code=status.HTTP_201_CREATED)
async def send_message(body: ContactRequest, request: Request) -> dict[str, bool]:
    _limit(request)
    if body.website:
        return {"ok": True}  # bot; pretend it worked

    db = await get_db()
    await (
        db.table("contact_messages")
        .insert({"name": body.name, "email": body.email, "topic": body.topic, "message": body.message})
        .execute()
    )
    # Never log the message or the email address.
    log.info("contact message saved topic=%s", body.topic)
    return {"ok": True}
