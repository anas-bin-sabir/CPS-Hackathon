"""Merge transcript, typed text and pictogram taps into the structured summary.

Order: MedGemma HF Space -> MedGemma on Ollama -> Gemini -> cached demo sample -> pictograms only.
Pictogram taps fill fields directly with no AI and override model output for the same field.
Everything goes through `clean_summary`, which drops any field without real evidence.
Only provider name, status and timing are logged, never patient text.
"""

import asyncio
import json
import logging
import re
import time
from string import Template
from typing import Any

import httpx
from google.genai import types

from app.config import get_settings
from app.models.summary import (
    LIST_FIELDS,
    SINGLE_FIELDS,
    StructuredSummary,
    build_overview,
    clean_summary,
    field_keys,
    strip_instructions,
)
from app.services.demo import DEMO_STRUCTURED, DEMO_TRANSLATION, is_demo_text
from app.services.groq_llm import groq_chat, groq_llm_enabled
from app.services.translate import gemini_generate, translate_texts

log = logging.getLogger(__name__)

# ---------------------------------------------------------------------------------------------
# Schema and prompt
# ---------------------------------------------------------------------------------------------

_FIELD_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "value": {"type": "string"},
        "evidence": {"type": "string"},
        "source": {"type": "string", "enum": ["speech", "text", "pictogram"]},
    },
    "required": ["value", "evidence", "source"],
}
_NULLABLE_FIELD = {"anyOf": [_FIELD_SCHEMA, {"type": "null"}]}
_FIELD_LIST = {"type": "array", "items": _FIELD_SCHEMA}

SUMMARY_JSON_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        **{k: _NULLABLE_FIELD for k in SINGLE_FIELDS},
        **{k: _FIELD_LIST for k in LIST_FIELDS},
        "missing_information": {"type": "array", "items": {"type": "string"}},
        "overview": {"type": "string"},
    },
    "required": [*SINGLE_FIELDS, *LIST_FIELDS, "missing_information", "overview"],
}

STRUCTURE_PROMPT = Template(
    """You turn what a patient said into a structured summary for their doctor.

Patient's words in English:
\"\"\"$english_text\"\"\"

Patient's original words (language: $patient_language):
\"\"\"$original_text\"\"\"

Pictograms the patient tapped (already recorded, you may cite these ids as evidence): $pictograms
(pictogram:pain-N means pain N out of 10; body pictograms name a place; duration pictograms say how long.)

Return ONLY a JSON object with exactly these keys and nothing else:
{
  "chief_complaint": Field or null,
  "location": Field or null,
  "onset": Field or null,
  "duration": Field or null,
  "severity": Field or null,
  "associated_symptoms": [Field, ...],
  "aggravating_factors": [Field, ...],
  "relieving_factors": [Field, ...],
  "missing_information": [string, ...],
  "overview": string
}
where Field is {"value": short English label, "evidence": quote, "source": "$input_mode"}.

Rules:
- "evidence" must be an exact quote copied from the patient's words above (English or original),
  or a tapped pictogram id. Use source "pictogram" only when the evidence is a pictogram id.
- Never invent or infer symptoms, causes, timings or severities the patient did not state.
- No diagnosis, no possible conditions, no advice, no treatment.
- If something a doctor would need is missing or unclear, add a short question to
  "missing_information" instead of guessing. Use null or [] for fields the patient did not mention.
- "overview": 2 or 3 plain sentences for the doctor describing what the patient reported, in the
  patient's own terms ("The patient reports ..."), and what is still unknown (for example when it
  started or how severe it is). Use only what the patient said or tapped. Do not add symptoms,
  causes or interpretations. No diagnosis, no condition names, no advice.
- Output JSON only, no markdown, no commentary."""
)


def _build_prompt(
    english_text: str, original_text: str, patient_language: str, input_mode: str, tapped: list[str]
) -> str:
    return STRUCTURE_PROMPT.substitute(
        english_text=english_text,
        original_text=original_text,
        patient_language=patient_language,
        input_mode=input_mode,
        pictograms=", ".join(tapped) if tapped else "none",
    )


# ---------------------------------------------------------------------------------------------
# Pictograms (no AI)
# ---------------------------------------------------------------------------------------------

_PAIN_RE = re.compile(r"^pictogram:pain-(\d{1,2})$")


def _tap(p: Any) -> tuple[str, str]:
    if isinstance(p, dict):
        return str(p.get("id", "")), str(p.get("category", ""))
    return str(getattr(p, "id", "")), str(getattr(p, "category", ""))


def _label(pid: str, category: str) -> str:
    slug = pid.removeprefix("pictogram:")
    if category and slug.startswith(f"{category}-"):
        slug = slug[len(category) + 1 :]
    words = slug.replace("-", " ").strip()
    return words[:1].upper() + words[1:] if words else ""


def max_pain_from(pictograms: list[dict]) -> int | None:
    """Highest pain level tapped (pictogram:pain-N, 0 to 10), or None."""
    levels = []
    for p in pictograms:
        pid, _ = _tap(p)
        m = _PAIN_RE.match(pid)
        if m and 0 <= int(m.group(1)) <= 10:
            levels.append(int(m.group(1)))
    return max(levels) if levels else None


def _pictogram_fields(pictograms: list[dict]) -> dict[str, Any]:
    body, symptoms, durations, pains = [], [], [], []
    for p in pictograms:
        pid, cat = _tap(p)
        if not pid:
            continue
        {"body": body, "symptom": symptoms, "duration": durations, "pain": pains}.get(cat, []).append(pid)

    out: dict[str, Any] = {}
    if body:
        labels = list(dict.fromkeys(_label(b, "body") for b in body))
        out["location"] = {"value": ", ".join(labels), "evidence": body[0], "source": "pictogram"}
    level = max_pain_from([{"id": x, "category": "pain"} for x in pains])
    if level is not None:
        out["severity"] = {"value": f"{level}/10", "evidence": f"pictogram:pain-{level}", "source": "pictogram"}
    if durations:
        out["duration"] = {"value": _label(durations[0], "duration"), "evidence": durations[0], "source": "pictogram"}
    if symptoms:
        out["associated_symptoms"] = [
            {"value": _label(sid, "symptom"), "evidence": sid, "source": "pictogram"}
            for sid in dict.fromkeys(symptoms)
        ]
    return out


def _merge(model: dict[str, Any] | None, picto: dict[str, Any], text_source: str) -> dict[str, Any]:
    raw: dict[str, Any] = {k: None for k in SINGLE_FIELDS} | {k: [] for k in LIST_FIELDS}
    raw["missing_information"] = []

    def fix(f: Any) -> dict[str, Any] | None:
        if not isinstance(f, dict):
            return None
        ev = str(f.get("evidence") or "").strip()
        src = "pictogram" if ev.startswith("pictogram:") else text_source
        return {"value": str(f.get("value") or "").strip(), "evidence": ev, "source": src}

    if model:
        for k in SINGLE_FIELDS:
            raw[k] = fix(model.get(k))
        for k in LIST_FIELDS:
            items = model.get(k) if isinstance(model.get(k), list) else []
            raw[k] = [x for x in (fix(i) for i in items) if x]
        mi = model.get("missing_information")
        raw["missing_information"] = [q for q in mi if isinstance(q, str)] if isinstance(mi, list) else []
        if isinstance(model.get("overview"), str):
            raw["overview"] = model["overview"]

    for k in SINGLE_FIELDS:
        if k in picto:
            raw[k] = picto[k]
    seen = {(f.get("value") or "").lower() for f in raw["associated_symptoms"]}
    for f in picto.get("associated_symptoms", []):
        if f["value"].lower() not in seen:
            raw["associated_symptoms"].append(f)
            seen.add(f["value"].lower())

    # Pictograms only (or the model found no main problem): name one from the taps, so the doctor's
    # queue shows "Stomach pain" instead of "No chief complaint recorded". Built from the taps
    # alone, with the tap as evidence; nothing is inferred.
    if not raw.get("chief_complaint"):
        loc, sev = picto.get("location"), picto.get("severity")
        if loc and sev and "," not in loc["value"]:
            raw["chief_complaint"] = {"value": f"{loc['value']} pain", "evidence": loc["evidence"], "source": "pictogram"}
        elif raw["associated_symptoms"] and raw["associated_symptoms"][0].get("source") == "pictogram":
            raw["chief_complaint"] = raw["associated_symptoms"].pop(0)
    return raw


# ---------------------------------------------------------------------------------------------
# Model output parsing
# ---------------------------------------------------------------------------------------------

_FENCE_RE = re.compile(r"```(?:json)?\s*(.*?)```", re.DOTALL | re.IGNORECASE)


def parse_model_json(text: Any) -> dict[str, Any] | None:
    """Return the first JSON object in the model text, or None."""
    if isinstance(text, dict):
        return text
    if not isinstance(text, str):
        return None
    m = _FENCE_RE.search(text)
    candidate = m.group(1) if m else text
    for src in (candidate, text):
        start = src.find("{")
        while start != -1:
            try:
                obj, _ = json.JSONDecoder().raw_decode(src[start:])
                if isinstance(obj, dict):
                    return obj
            except json.JSONDecodeError:
                pass
            start = src.find("{", start + 1)
    return None


# ---------------------------------------------------------------------------------------------
# Providers. Each returns raw model text, or raises.
# ---------------------------------------------------------------------------------------------


# When the Space says its ZeroGPU quota is used up, every call fails the same way until the quota
# resets (hours later), and each failed call still costs a round trip. Skip it for a while instead.
SPACE_QUOTA_COOLDOWN_SECONDS = 600.0
_space_cooling_until = 0.0


class SpaceQuotaExceeded(RuntimeError):
    pass


async def _call_space(prompt: str) -> Any:
    """Gradio HTTP API: POST .../call/{api}, then stream GET .../call/{api}/{event_id} (SSE)."""
    global _space_cooling_until
    if time.monotonic() < _space_cooling_until:
        raise SpaceQuotaExceeded("space quota cooling down")
    s = get_settings()
    base = s.medgemma_space_url.rstrip("/")
    api = s.medgemma_space_api_name.strip("/")
    headers = {"Authorization": f"Bearer {s.hf_token}"} if s.hf_token else {}
    async with httpx.AsyncClient(timeout=httpx.Timeout(s.medgemma_timeout_seconds), headers=headers) as c:
        # Gradio 5+ serves the API under /gradio_api; older versions use /call directly.
        for prefix in ("/gradio_api/call", "/call"):
            r = await c.post(f"{base}{prefix}/{api}", json={"data": [prompt]})
            if r.status_code == 404:
                continue
            r.raise_for_status()
            event_id = r.json()["event_id"]
            event = None
            async with c.stream("GET", f"{base}{prefix}/{api}/{event_id}") as stream:
                stream.raise_for_status()
                async for line in stream.aiter_lines():
                    if line.startswith("event:"):
                        event = line[6:].strip()
                    elif line.startswith("data:"):
                        if event == "complete":
                            data = json.loads(line[5:].strip())
                            return data[0] if isinstance(data, list) and data else data
                        if event == "error":
                            if "quota" in line.lower():
                                _space_cooling_until = time.monotonic() + SPACE_QUOTA_COOLDOWN_SECONDS
                                raise SpaceQuotaExceeded("space GPU quota exceeded")
                            raise RuntimeError("space returned an error event")
            raise RuntimeError("space stream ended without a result")
        raise RuntimeError("space endpoint not found")


async def _call_ollama(prompt: str, schema: dict[str, Any] | None = None) -> Any:
    s = get_settings()
    headers = {"Authorization": f"Bearer {s.ollama_auth_token}"} if s.ollama_auth_token else {}
    body = {
        "model": s.ollama_model,
        "messages": [{"role": "user", "content": prompt}],
        "format": schema or SUMMARY_JSON_SCHEMA,
        "stream": False,
        "options": {"temperature": 0},
    }
    async with httpx.AsyncClient(timeout=httpx.Timeout(s.ollama_timeout_seconds), headers=headers) as c:
        r = await c.post(f"{s.ollama_url.rstrip('/')}/api/chat", json=body)
        r.raise_for_status()
        return r.json()["message"]["content"]


async def _call_gemini(prompt: str, schema: dict[str, Any] | None = None) -> Any:
    text, _ = await gemini_generate(
        prompt,
        types.GenerateContentConfig(
            temperature=0,
            response_mime_type="application/json",
            response_json_schema=schema or SUMMARY_JSON_SCHEMA,
        ),
    )
    return text


async def _call_groq(prompt: str, schema: dict[str, Any] | None = None) -> Any:
    return await groq_chat(prompt, schema=schema or SUMMARY_JSON_SCHEMA)


# Circuit breaker. A provider that just failed to answer (down, timed out, out of quota) goes to the
# back of the line for a minute, so one dead host can't add its timeout to every request. It is
# still tried last, so nothing is lost if every other provider fails too.
PROVIDER_COOLDOWN_SECONDS = 60.0
_provider_down_until: dict[str, float] = {}


def ordered_providers(providers: list[tuple[str, Any, bool, float]]) -> list[tuple[str, Any, float]]:
    """Enabled providers, healthy ones first, each group in the given order."""
    now = time.monotonic()
    enabled = [(n, c, t) for n, c, on, t in providers if on]
    healthy = [p for p in enabled if _provider_down_until.get(p[0], 0) <= now]
    return healthy + [p for p in enabled if p not in healthy]


async def _try(name: str, call: Any, prompt: str, timeout: float) -> dict[str, Any] | None:
    start = time.monotonic()
    try:
        raw = await asyncio.wait_for(call(prompt), timeout)
    except Exception as e:  # noqa: BLE001 - any failure moves on to the next provider
        _provider_down_until[name] = time.monotonic() + PROVIDER_COOLDOWN_SECONDS
        log.warning(
            "structure provider=%s status=error type=%s ms=%d",
            name,
            type(e).__name__,
            (time.monotonic() - start) * 1000,
        )
        return None
    _provider_down_until.pop(name, None)  # it answered: the host is up, whatever the content
    parsed = parse_model_json(raw)
    if parsed is None:
        log.warning("structure provider=%s status=unparseable ms=%d", name, (time.monotonic() - start) * 1000)
        return None
    log.info("structure provider=%s status=ok ms=%d", name, (time.monotonic() - start) * 1000)
    return parsed


# ---------------------------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------------------------


async def structure_summary(
    *,
    original_text: str | None,
    translated_text: str | None,
    pictograms: list[dict],
    patient_language: str,
    text_source: str = "speech",
) -> tuple[dict, str]:
    """Return (structured summary dict, structured_by)."""
    s = get_settings()
    text_source = text_source if text_source in ("speech", "text") else "text"
    tapped = [pid for pid, _ in (_tap(p) for p in pictograms) if pid]
    tapped_ids = set(tapped)
    picto = _pictogram_fields(pictograms)

    def finish(model: dict[str, Any] | None, by: str, translated: str | None = translated_text) -> tuple[dict, str]:
        raw = _merge(model, picto, text_source)
        cleaned = clean_summary(raw, original_text=original_text, translated_text=translated, tapped_ids=tapped_ids)
        return cleaned.model_dump(), by

    original = strip_instructions(original_text)
    translated = strip_instructions(translated_text)
    if not original and not translated:
        return finish(None, "pictograms-only")

    english = translated or original
    prompt = _build_prompt(english, original or english, patient_language, text_source, tapped)

    providers: list[tuple[str, Any, bool, float]] = [
        ("medgemma-space", _call_space, bool(s.medgemma_space_url), s.medgemma_timeout_seconds),
        ("medgemma-ollama", _call_ollama, bool(s.ollama_url), s.ollama_timeout_seconds),
        ("gemini-fallback", _call_gemini, bool(s.gemini_api_key), s.ai_timeout_seconds),
        ("groq-fallback", _call_groq, groq_llm_enabled(), s.ai_timeout_seconds),
    ]
    for name, call, timeout in ordered_providers(providers):
        model = await _try(name, call, prompt, timeout)
        if model is not None:
            return finish(model, name)

    if is_demo_text(original) or is_demo_text(translated):
        # The demo evidence quotes the English sentence, so check it against the cached translation
        # when the caller didn't pass one.
        return finish(DEMO_STRUCTURED, "demo-sample", translated_text or DEMO_TRANSLATION)

    return finish(None, "pictograms-only")


def _field_value(s: StructuredSummary, key: str) -> str:
    if "." in key:
        name, idx = key.split(".", 1)
        return getattr(s, name)[int(idx)].value
    return getattr(s, key).value


async def localize_summary(structured: dict, target_language: str) -> tuple[dict[str, str], str]:
    """Translate each field value into the patient's language. Returns ({fieldKey: value}, translation_by)."""
    summary = StructuredSummary.model_validate(structured)
    keys = field_keys(summary)
    values = [_field_value(summary, k) for k in keys]
    english = target_language.split("-")[0].lower() == "en"
    if english:
        out = dict(zip(keys, values))
        if summary.overview:
            out["overview"] = summary.overview
        return out, "none"
    out, by = {}, "none"
    if keys:
        translated, by = await translate_texts(values, "en", target_language)
        out = dict(zip(keys, translated))
    # Translated separately: the cached demo translations cover the fields but not free text, and
    # one unknown string would otherwise make the whole batch fall back to English.
    if summary.overview:
        texts, ov_by = await translate_texts([summary.overview], "en", target_language)
        if ov_by != "none" and texts:
            out["overview"] = texts[0]
    return out, by


async def refresh_overview(content: dict, localized: dict[str, str] | None, language: str) -> tuple[dict, dict[str, str]]:
    """After the patient edits or removes items, the model's overview may describe things that are
    gone. Rebuild it from the remaining fields and translate it for the patient."""
    summary = StructuredSummary.model_validate(content)
    summary.overview = build_overview(summary)
    loc = {k: v for k, v in (localized or {}).items() if k != "overview"}
    if summary.overview:
        if language.split("-")[0].lower() == "en":
            loc["overview"] = summary.overview
        else:
            texts, by = await translate_texts([summary.overview], "en", language)
            if by != "none" and texts:
                loc["overview"] = texts[0]
    return summary.model_dump(), loc
