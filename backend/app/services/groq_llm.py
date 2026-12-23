"""A second, independent text model: gpt-oss on Groq.

Used after MedGemma and Gemini, for structuring, translation and drafting doctor questions. It
runs on a different provider with its own quota, so a Gemini outage or an exhausted free tier
doesn't stop the demo. The same code checks (evidence, no diagnosis, no advice) apply to its
output as to every other model's.
"""

from typing import Any

import groq

from app.config import get_settings

_client: groq.AsyncGroq | None = None


def _get_client() -> groq.AsyncGroq:
    global _client
    if _client is None:
        # No retries: the caller has its own timeout and moves on to the next fallback.
        _client = groq.AsyncGroq(api_key=get_settings().groq_api_key, max_retries=0)
    return _client


def groq_llm_enabled() -> bool:
    s = get_settings()
    return bool(s.groq_api_key and s.groq_llm_model)


async def groq_chat(prompt: str, *, schema: dict[str, Any] | None = None, system: str | None = None) -> str:
    """Return the model's text. With `schema`, the reply is JSON that follows it."""
    s = get_settings()
    messages: list[dict[str, str]] = []
    # Groq's JSON mode refuses a request whose messages never mention JSON.
    system = (system + "\n" if system else "") + "Reply with JSON only."
    messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})
    response_format: dict[str, Any] = (
        {"type": "json_schema", "json_schema": {"name": "result", "schema": schema}}
        if schema
        else {"type": "json_object"}
    )
    resp = await _get_client().chat.completions.create(
        model=s.groq_llm_model,
        messages=messages,  # type: ignore[arg-type]
        temperature=0,
        response_format=response_format,  # type: ignore[arg-type]
        timeout=s.ai_timeout_seconds,
    )
    return resp.choices[0].message.content or ""
