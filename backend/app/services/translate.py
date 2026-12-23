"""Translation with Gemini. Falls back to cached demo text, then to the untranslated input."""

import asyncio
import json
import logging
import time
from functools import lru_cache

from google import genai
from google.genai import types

from app.config import get_settings
from app.services.demo import demo_translate_one

log = logging.getLogger(__name__)

TRANSLATE_SYSTEM_INSTRUCTION = (
    "You are a medical interpreter's translation tool. You receive a JSON object with "
    "source_language, target_language (ISO codes) and texts, a list of strings a patient wrote or said, "
    "or short fields from a summary of what they said. Translate each string faithfully from the source "
    "language into the target language. Do not add, remove, summarize, interpret or explain anything. "
    "Do not give medical advice or a diagnosis. Keep numbers such as 7/10 unchanged. "
    "Return only a JSON array of strings: the translations, in the same order and with the same length "
    "as the input list."
)

_ARRAY_SCHEMA = {"type": "array", "items": {"type": "string"}}


@lru_cache
def get_gemini_client(api_key: str) -> genai.Client:
    # No SDK retries: on a 429 it would wait out the quota's retry delay (often 20 s or more) and
    # use up our timeout. gemini_generate() moves to another model instead.
    return genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(retry_options=types.HttpRetryOptions(attempts=1)),
    )


# Models that just answered "quota exhausted" (429), with when to try them again. The free tier's
# limit is per model, so the next model in the list usually still has room.
QUOTA_COOLDOWN_SECONDS = 60.0
_cooling: dict[str, float] = {}


def _gemini_models() -> list[str]:
    s = get_settings()
    names = [s.gemini_model, *(m.strip() for m in s.gemini_fallback_models.split(","))]
    return [m for m in dict.fromkeys(names) if m]


def _is_quota_error(e: Exception) -> bool:
    return getattr(e, "code", None) == 429 or "RESOURCE_EXHAUSTED" in str(e)[:300]


async def gemini_generate(contents: str, config: types.GenerateContentConfig) -> tuple[str, str]:
    """Call Gemini, moving to the next model in GEMINI_FALLBACK_MODELS when one fails. Returns
    (text, model). Raises the last error when every model fails."""
    s = get_settings()
    client = get_gemini_client(s.gemini_api_key)
    now = time.monotonic()
    models = _gemini_models()
    ready = [m for m in models if _cooling.get(m, 0) <= now] or models  # all cooling: try anyway
    last: Exception | None = None
    for model in ready:
        try:
            resp = await client.aio.models.generate_content(model=model, contents=contents, config=config)
            _cooling.pop(model, None)
            return resp.text or "", model
        except Exception as e:  # noqa: BLE001 - try the next model
            last = e
            if _is_quota_error(e):
                _cooling[model] = time.monotonic() + QUOTA_COOLDOWN_SECONDS
            log.warning("gemini model=%s status=error type=%s quota=%s", model, type(e).__name__, _is_quota_error(e))
    assert last is not None
    raise last


def _base(lang: str) -> str:
    return lang.split("-")[0].lower()


def _fallback(texts: list[str], target_language: str) -> tuple[list[str], str]:
    demo = [demo_translate_one(t, target_language) for t in texts]
    if texts and all(d is not None for d in demo):
        return [d for d in demo if d is not None], "demo-sample"
    return list(texts), "none"


async def translate_texts(
    texts: list[str], source_language: str, target_language: str
) -> tuple[list[str], str]:
    """Return (texts, translation_by) with translation_by in "ai" | "none" | "demo-sample"."""
    if not texts or _base(source_language) == _base(target_language):
        return list(texts), "none"

    s = get_settings()
    if not s.gemini_api_key:
        log.info("translate provider=gemini status=skipped reason=no-key")
        return await _groq_or_fallback(texts, source_language, target_language)

    start = time.monotonic()
    try:
        payload = json.dumps(
            {"source_language": source_language, "target_language": target_language, "texts": texts},
            ensure_ascii=False,
        )
        text, _ = await asyncio.wait_for(
            gemini_generate(
                payload,
                types.GenerateContentConfig(
                    system_instruction=TRANSLATE_SYSTEM_INSTRUCTION,
                    temperature=0,
                    response_mime_type="application/json",
                    response_json_schema=_ARRAY_SCHEMA,
                ),
            ),
            s.ai_timeout_seconds,
        )
        out = json.loads(text or "")
        if (
            not isinstance(out, list)
            or len(out) != len(texts)
            or not all(isinstance(t, str) for t in out)
        ):
            raise ValueError("translation has wrong shape or length")
        log.info("translate provider=gemini status=ok ms=%d", (time.monotonic() - start) * 1000)
        return [t.strip() for t in out], "ai"
    except Exception as e:  # noqa: BLE001 - any failure falls back
        log.warning(
            "translate provider=gemini status=error type=%s ms=%d",
            type(e).__name__,
            (time.monotonic() - start) * 1000,
        )
        return await _groq_or_fallback(texts, source_language, target_language)


_GROQ_SCHEMA = {
    "type": "object",
    "properties": {"texts": {"type": "array", "items": {"type": "string"}}},
    "required": ["texts"],
    "additionalProperties": False,
}


async def _groq_or_fallback(texts: list[str], source_language: str, target_language: str) -> tuple[list[str], str]:
    """Gemini failed: translate with the Groq model, then fall back to cached demo text or the input."""
    from app.services.groq_llm import groq_chat, groq_llm_enabled  # avoid an import cycle

    if groq_llm_enabled():
        start = time.monotonic()
        try:
            payload = json.dumps(
                {"source_language": source_language, "target_language": target_language, "texts": texts},
                ensure_ascii=False,
            )
            raw = await asyncio.wait_for(
                groq_chat(
                    payload,
                    schema=_GROQ_SCHEMA,
                    system=TRANSLATE_SYSTEM_INSTRUCTION.replace(
                        "Return only a JSON array of strings", 'Return only a JSON object {"texts": [...]} whose list holds'
                    ),
                ),
                get_settings().ai_timeout_seconds,
            )
            out = json.loads(raw).get("texts")
            if isinstance(out, list) and len(out) == len(texts) and all(isinstance(t, str) for t in out):
                log.info("translate provider=groq status=ok ms=%d", (time.monotonic() - start) * 1000)
                return [t.strip() for t in out], "ai"
            raise ValueError("translation has wrong shape or length")
        except Exception as e:  # noqa: BLE001
            log.warning("translate provider=groq status=error type=%s", type(e).__name__)
    return _fallback(texts, target_language)
