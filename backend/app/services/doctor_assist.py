"""Help for the doctor after reading a summary. The doctor always decides; nothing here reaches
the patient without the doctor approving it.

* suggest_questions: MedGemma (Space, then Ollama), then Gemini, drafts up to 3 short follow-up
  questions shaped to the patient's communication needs. Questions only: anything that names a
  condition the patient didn't mention, or gives advice, is dropped in code. If every model fails,
  the summary's own "missing information" questions and fixed templates are used, so the button
  always returns something.
* translate_questions: the doctor's English questions in the patient's language, plus a
  back-translation into English so the doctor can check the meaning before sending.
* changes_since: what changed since the patient's previous shared summary. Plain code, no AI, so
  it can't invent anything.
"""

import logging
import re
from typing import Any

from app.config import get_settings
from app.models.summary import DIAGNOSIS_TERMS, LIST_FIELDS, SINGLE_FIELDS
from app.services.groq_llm import groq_llm_enabled
from app.services.structure import _call_gemini, _call_groq, _call_ollama, _call_space, _try, ordered_providers
from app.services.translate import translate_texts

log = logging.getLogger(__name__)

MAX_QUESTIONS = 3
MAX_QUESTION_CHARS = 160

QUESTIONS_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {"questions": {"type": "array", "items": {"type": "string"}, "maxItems": MAX_QUESTIONS}},
    "required": ["questions"],
}

# Phrases that turn a question into advice or a treatment plan.
_ADVICE = re.compile(
    r"\b(you should|you must|i recommend|we recommend|try taking|take (some|a|an)\b|stop taking|increase|decrease the dose)\b",
    re.I,
)


def _summary_lines(content: dict[str, Any]) -> list[str]:
    lines = []
    for k in SINGLE_FIELDS:
        f = content.get(k)
        if isinstance(f, dict) and f.get("value"):
            lines.append(f"{k.replace('_', ' ')}: {f['value']}")
    for k in LIST_FIELDS:
        vals = [f.get("value") for f in content.get(k) or [] if isinstance(f, dict) and f.get("value")]
        if vals:
            lines.append(f"{k.replace('_', ' ')}: {', '.join(vals)}")
    return lines


def _prompt(content: dict[str, Any], needs: str | None, yes_no: bool) -> str:
    summary = "\n".join(f"- {l}" for l in _summary_lines(content)) or "- (only pictograms, no details)"
    missing = "\n".join(f"- {q}" for q in content.get("missing_information") or []) or "- none listed"
    style = (
        "Every question must be answerable with yes or no."
        if yes_no
        else "Prefer questions the patient can answer with a few words, a number, or yes/no."
    )
    return f"""You help a doctor write follow-up questions for a patient who has trouble speaking or
shares no common language with the doctor. The patient confirmed this summary:
{summary}

Information already flagged as missing:
{missing}

The patient's communication needs: {needs or "none given"}

Write at most {MAX_QUESTIONS} follow-up questions the doctor could send.
Rules:
- Ask only about what is missing or unclear in the summary. One idea per question.
- Plain, simple English, at most 15 words each, so they translate well. {style}
- Never name a possible diagnosis, condition or cause. Never suggest tests, medicine or treatment.
  Never give advice. Questions only.
Return ONLY JSON: {{"questions": ["...", "..."]}}"""


def _content_text(content: dict[str, Any]) -> str:
    return " ".join(_summary_lines(content)).lower()


def _clean(questions: Any, content: dict[str, Any]) -> list[str]:
    if not isinstance(questions, list):
        return []
    known = _content_text(content)
    out: list[str] = []
    for q in questions:
        if not isinstance(q, str):
            continue
        q = " ".join(q.split()).strip(" -•*\"'")
        if not q or len(q) > MAX_QUESTION_CHARS or _ADVICE.search(q):
            continue
        low = q.lower()
        # A condition name is allowed only if the patient already used it.
        if any(term in low and term not in known for term in DIAGNOSIS_TERMS):
            continue
        if not q.endswith("?"):
            q = q.rstrip(".!") + "?"
        if low not in (x.lower() for x in out):
            out.append(q)
        if len(out) == MAX_QUESTIONS:
            break
    return out


def _fallback_questions(content: dict[str, Any], yes_no: bool) -> list[str]:
    """No model available: the summary's own missing-information questions, then fixed templates
    for the empty fields."""
    templates = {
        "onset": ("Did this start today?", "When did this start?"),
        "duration": ("Has this lasted more than one day?", "How long has this lasted?"),
        "severity": ("Is the pain worse than 5 out of 10?", "How bad is it, from 0 to 10?"),
        "location": ("Is it in one place only?", "Where exactly do you feel it?"),
    }
    picks = list(content.get("missing_information") or [])
    for key, (yn, open_q) in templates.items():
        if not content.get(key):
            picks.append(yn if yes_no else open_q)
    picks.append("Is it getting worse?")
    return _clean(picks, content)


async def suggest_questions(content: dict[str, Any], needs: str | None) -> tuple[list[str], str]:
    """Return (questions, suggested_by). suggested_by: medgemma-space | medgemma-ollama |
    gemini-fallback | groq-fallback | rules."""
    s = get_settings()
    yes_no = bool(needs and "yes/no" in needs.lower())
    prompt = _prompt(content, needs, yes_no)

    async def ollama(p: str) -> Any:
        return await _call_ollama(p, QUESTIONS_SCHEMA)

    async def gemini(p: str) -> Any:
        return await _call_gemini(p, QUESTIONS_SCHEMA)

    async def groq(p: str) -> Any:
        return await _call_groq(p, QUESTIONS_SCHEMA)

    providers = [
        ("medgemma-space", _call_space, bool(s.medgemma_space_url), s.medgemma_timeout_seconds),
        ("medgemma-ollama", ollama, bool(s.ollama_url), s.ollama_timeout_seconds),
        ("gemini-fallback", gemini, bool(s.gemini_api_key), s.ai_timeout_seconds),
        ("groq-fallback", groq, groq_llm_enabled(), s.ai_timeout_seconds),
    ]
    for name, call, timeout in ordered_providers(providers):
        parsed = await _try(name, call, prompt, timeout)
        questions = _clean((parsed or {}).get("questions"), content)
        if questions:
            return questions, name
    return _fallback_questions(content, yes_no), "rules"


def _words(text: str) -> set[str]:
    stop = {"the", "a", "an", "you", "your", "did", "do", "does", "is", "are", "any", "it", "this", "of", "to", "in", "now"}
    return {w[:5] for w in re.findall(r"[a-z]+", text.lower()) if w not in stop}


def meaning_kept(en: str, back: str) -> bool:
    """Rough check that the back-translation still says what the doctor wrote: most content words
    survive the round trip. False means the doctor should look closely before sending."""
    a, b = _words(en), _words(back)
    if not a:
        return True
    return len(a & b) / len(a) >= 0.6


async def translate_questions(questions: list[str], target_language: str) -> list[dict[str, Any]]:
    """[{en, text, back, translation_by, meaning_kept}] for each question. `back` is the
    patient-language text translated back to English, for the doctor to compare."""
    if target_language.split("-")[0].lower() == "en":
        return [{"en": q, "text": q, "back": q, "translation_by": "none", "meaning_kept": True} for q in questions]
    texts, by = await translate_texts(questions, "en", target_language)
    if by == "none":
        back = list(questions)
    else:
        back, _ = await translate_texts(texts, target_language, "en")
    return [
        {"en": q, "text": t, "back": b, "translation_by": by, "meaning_kept": by == "none" or meaning_kept(q, b)}
        for q, t, b in zip(questions, texts, back)
    ]


def _values(content: dict[str, Any] | None, key: str) -> list[str]:
    if not content:
        return []
    v = content.get(key)
    if isinstance(v, dict):
        return [v.get("value", "")] if v.get("value") else []
    return [f.get("value", "") for f in v or [] if isinstance(f, dict) and f.get("value")]


def changes_since(current: dict[str, Any], previous: dict[str, Any] | None) -> dict[str, Any] | None:
    """Compare two shared summaries of the same patient. None when there is no earlier one."""
    if not previous:
        return None
    cur, prev = current.get("confirmed_content") or {}, previous.get("confirmed_content") or {}
    now_sym = {v.lower(): v for v in _values(cur, "associated_symptoms") + _values(cur, "chief_complaint")}
    old_sym = {v.lower(): v for v in _values(prev, "associated_symptoms") + _values(prev, "chief_complaint")}
    return {
        "previous_id": previous["id"],
        "previous_shared_at": previous.get("shared_at"),
        "previous_chief_complaint": (_values(prev, "chief_complaint") or [None])[0],
        "pain_before": previous.get("max_pain"),
        "pain_now": current.get("max_pain"),
        "new_symptoms": [v for k, v in now_sym.items() if k not in old_sym],
        "no_longer_mentioned": [v for k, v in old_sym.items() if k not in now_sym],
    }
