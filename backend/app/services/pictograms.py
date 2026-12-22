"""Helpers for adding pictograms quickly: ARASAAC search and suggested labels in every language.

Admin-only (see routers/admin.py). Nothing here touches patient data.

Labels come from one Gemini call for all languages. Languages Gemini doesn't return (no key,
timeout, rate limit) fall back to ARASAAC's own keyword for that pictogram where ARASAAC has the
language, else stay empty for the admin to type. Suggestions are never saved without the admin
reviewing them in the form.
"""

import asyncio
import json
import logging
import time
from typing import Any
from urllib.parse import quote

import httpx
from google.genai import errors as genai_errors
from google.genai import types

from app.config import get_settings
from app.services.translate import get_gemini_client

log = logging.getLogger(__name__)

ARASAAC_API = "https://api.arasaac.org/v1"
# Interface languages ARASAAC has keywords for (checked against the API). Others: Gemini or manual.
ARASAAC_LOCALES = {"en", "es", "fr", "ar", "zh", "pl", "pt"}
_SEARCH_TTL = 3600.0
_search_cache: dict[tuple[str, str], tuple[float, list[dict[str, Any]]]] = {}

LABEL_SYSTEM_INSTRUCTION = (
    "You write short labels for pictograms in a patient communication app. Patients tap a picture "
    "to tell a doctor where it hurts or what they feel. You receive JSON with an English label and "
    "a list of ISO language codes, with notes naming the language and script to use. For each language, give the plain, everyday word or short phrase "
    "a patient would recognise for the same meaning (1 to 4 words, no punctuation at the end, no "
    "explanations, no medical jargon unless it is the everyday word). Keep numbers like 7/10 as "
    "they are. Use the language's normal script. Return only a JSON object mapping each code to its label."
)


# The script each interface language uses in TACIT (fonts are loaded per script).
LANGUAGE_HINTS = {
    "ur": "Urdu, Arabic script (Nastaliq)",
    "ar": "Modern Standard Arabic",
    "es": "Spanish",
    "fr": "French",
    "hi": "Hindi, Devanagari script, for example सिर (head)",
    "bn": "Bengali, Bengali script",
    "zh": "Chinese, Simplified characters",
    "pa": "Punjabi written in Gurmukhi script, for example ਸਿਰ (head), ਗਲਾ (throat). Never use Shahmukhi/Arabic letters",
    "pt": "Portuguese",
    "pl": "Polish",
    "so": "Somali, Latin script",
}


# Unicode block each script-specific language must use. A label in the wrong script (for example
# Punjabi in Shahmukhi when TACIT shows Gurmukhi) is dropped so the admin fills it in.
_SCRIPT_RANGES = {
    "pa": (0x0A00, 0x0A7F),
    "hi": (0x0900, 0x097F),
    "bn": (0x0980, 0x09FF),
    "ur": (0x0600, 0x06FF),
    "ar": (0x0600, 0x06FF),
}


def _right_script(code: str, text: str) -> bool:
    rng = _SCRIPT_RANGES.get(code.split("-")[0])
    if not rng:
        return True
    letters = [ch for ch in text if ch.isalpha()]
    return bool(letters) and all(rng[0] <= ord(ch) <= rng[1] for ch in letters)


def guess_category(categories: list[str]) -> str:
    """Map ARASAAC's categories to TACIT's groups. Admins can change it before saving."""
    joined = " ".join(c.lower() for c in categories)
    if any(w in joined for w in ("anatomy", "body", "organ")):
        return "body"
    if any(w in joined for w in ("time", "calendar", "duration")):
        return "duration"
    return "symptom"


async def search_arasaac(query: str, lang: str = "en", limit: int = 24) -> list[dict[str, Any]]:
    """ARASAAC pictograms matching a word. Cached for an hour; [] when nothing matches."""
    key = (lang, query.strip().lower())
    hit = _search_cache.get(key)
    now = time.monotonic()
    if hit and hit[0] > now:
        return hit[1]

    url = f"{ARASAAC_API}/pictograms/{lang}/search/{quote(key[1], safe='')}"
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            r = await client.get(url)
    except httpx.HTTPError as e:
        log.warning("arasaac search failed type=%s", type(e).__name__)
        raise
    if r.status_code == 404:  # ARASAAC answers 404 for "no results"
        results: list[dict[str, Any]] = []
    else:
        r.raise_for_status()
        results = []
        for p in r.json()[:limit]:
            if not isinstance(p, dict) or "_id" not in p:
                continue
            keywords = [k.get("keyword") for k in p.get("keywords", []) if isinstance(k, dict) and k.get("keyword")]
            categories = [c for c in p.get("categories", []) if isinstance(c, str)]
            results.append(
                {
                    "arasaac_id": int(p["_id"]),
                    "keywords": keywords[:4],
                    "categories": categories[:4],
                    "suggested_category": guess_category(categories),
                }
            )
    if len(_search_cache) > 500:
        _search_cache.clear()
    _search_cache[key] = (now + _SEARCH_TTL, results)
    return results


async def _arasaac_keyword(arasaac_id: int, lang: str) -> str | None:
    try:
        async with httpx.AsyncClient(timeout=6) as client:
            r = await client.get(f"{ARASAAC_API}/pictograms/{lang}/{arasaac_id}")
        if r.status_code != 200:
            return None
        kws = [k.get("keyword") for k in r.json().get("keywords", []) if isinstance(k, dict)]
        word = next((k for k in kws if isinstance(k, str) and k.strip()), None)
        return word.strip()[:60] if word else None
    except (httpx.HTTPError, ValueError):
        return None


async def _gemini_labels(english: str, languages: list[str]) -> dict[str, str]:
    s = get_settings()
    if not s.gemini_api_key or not languages:
        return {}
    schema = {
        "type": "object",
        "properties": {code: {"type": "string"} for code in languages},
        "required": languages,
    }
    client = get_gemini_client(s.gemini_api_key)
    request = dict(
        model=s.gemini_model,
        contents=json.dumps(
            {
                "english": english,
                "languages": languages,
                "language_notes": {c: LANGUAGE_HINTS[c] for c in languages if c in LANGUAGE_HINTS},
            },
            ensure_ascii=False,
        ),
        config=types.GenerateContentConfig(
            system_instruction=LABEL_SYSTEM_INSTRUCTION,
            temperature=0,
            response_mime_type="application/json",
            response_json_schema=schema,
        ),
    )
    out: Any = {}
    # Flash-Lite answers in 1 to 2 s but sometimes returns 503 "high demand"; one quick retry
    # usually gets through. Timeouts are not retried, so the admin never waits more than one timeout.
    for attempt in range(2):
        try:
            resp = await asyncio.wait_for(client.aio.models.generate_content(**request), s.ai_timeout_seconds)
            out = json.loads(resp.text or "{}")
            break
        except genai_errors.ServerError:
            log.warning("pictogram labels provider=gemini status=busy attempt=%d", attempt + 1)
            if attempt == 1:
                return {}
            await asyncio.sleep(0.8)
        except Exception as e:  # noqa: BLE001 - any other failure falls back to ARASAAC or manual entry
            log.warning("pictogram labels provider=gemini status=error type=%s", type(e).__name__)
            return {}
    if not isinstance(out, dict):
        return {}
    return {
        code: text.strip()[:60]
        for code, text in out.items()
        if code in languages and isinstance(text, str) and text.strip() and _right_script(code, text)
    }


async def suggest_labels(
    english: str, languages: list[str], arasaac_id: int | None
) -> tuple[dict[str, str], dict[str, str]]:
    """Return (labels, sources). sources[lang] is "ai", "arasaac" or "none"."""
    targets = [code for code in dict.fromkeys(languages) if code != "en"]
    labels: dict[str, str] = {"en": english}
    sources: dict[str, str] = {"en": "admin"}

    ai = await _gemini_labels(english, targets)
    labels.update(ai)
    sources.update({code: "ai" for code in ai})

    missing = [code for code in targets if code not in labels]
    if arasaac_id is not None and missing:
        fallback = [code for code in missing if code.split("-")[0] in ARASAAC_LOCALES]
        words = await asyncio.gather(*(_arasaac_keyword(arasaac_id, code.split("-")[0]) for code in fallback))
        for code, word in zip(fallback, words):
            if word:
                labels[code] = word
                sources[code] = "arasaac"

    for code in targets:
        sources.setdefault(code, "none")
    return labels, sources
