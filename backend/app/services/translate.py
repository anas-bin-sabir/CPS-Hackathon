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
    return genai.Client(api_key=api_key)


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
        return _fallback(texts, target_language)

    start = time.monotonic()
    try:
        client = get_gemini_client(s.gemini_api_key)
        payload = json.dumps(
            {"source_language": source_language, "target_language": target_language, "texts": texts},
            ensure_ascii=False,
        )
        resp = await asyncio.wait_for(
            client.aio.models.generate_content(
                model=s.gemini_model,
                contents=payload,
                config=types.GenerateContentConfig(
                    system_instruction=TRANSLATE_SYSTEM_INSTRUCTION,
                    temperature=0,
                    response_mime_type="application/json",
                    response_json_schema=_ARRAY_SCHEMA,
                ),
            ),
            s.ai_timeout_seconds,
        )
        out = json.loads(resp.text or "")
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
        return _fallback(texts, target_language)
