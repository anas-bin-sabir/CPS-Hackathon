"""Personal vocabulary: learn a patient's words from their transcript corrections.

When the patient fixes what Whisper heard, we keep the short (heard -> said) pairs. Their most-used
corrected words then go to Whisper as a hint on the next recording, so recognition improves with use.

Only the patient's own speech is stored, and only the changed phrases, never the whole transcript.
"""

import logging
import re
import unicodedata
from datetime import datetime, timezone
from difflib import SequenceMatcher

from app.db import get_db

log = logging.getLogger(__name__)

MAX_SPAN_WORDS = 5
MAX_SPAN_CHARS = 80
MAX_PAIRS_PER_CORRECTION = 8
# Below this overall similarity the patient rewrote the text rather than fixing it; learn nothing.
MIN_SIMILARITY = 0.35
# Whisper's prompt is limited to about 224 tokens; stay well under it.
MAX_HINT_CHARS = 500
MAX_HINT_TERMS = 30
# Marks a word the patient added that Whisper missed completely.
MISSED = "∅"

_PUNCT = re.compile(r"[^\w\s'-]", re.UNICODE)


def _words(text: str) -> list[str]:
    text = unicodedata.normalize("NFC", text or "")
    return [w for w in _PUNCT.sub(" ", text).split() if w]


def _key(word: str) -> str:
    return word.casefold()


def extract_corrections(heard: str, said: str) -> list[tuple[str, str]]:
    """Return the short phrases the patient changed, as (heard, said) pairs.

    "my chest hurt since yesterday" -> "my chest hurts since yesterday" gives [("hurt", "hurts")].
    Additions give (MISSED, word). Deletions teach nothing and are skipped.
    """
    a, b = _words(heard), _words(said)
    if not a or not b:
        return []
    matcher = SequenceMatcher(a=[_key(w) for w in a], b=[_key(w) for w in b], autojunk=False)
    if matcher.ratio() < MIN_SIMILARITY:
        return []

    pairs: list[tuple[str, str]] = []
    for op, i1, i2, j1, j2 in matcher.get_opcodes():
        if op not in ("replace", "insert"):
            continue
        new = b[j1:j2]
        old = a[i1:i2]
        if not new or len(new) > MAX_SPAN_WORDS or len(old) > MAX_SPAN_WORDS:
            continue
        said_span = " ".join(new)
        heard_span = " ".join(old) if old else MISSED
        if len(said_span) > MAX_SPAN_CHARS or len(heard_span) > MAX_SPAN_CHARS:
            continue
        if heard_span.casefold() == said_span.casefold():
            continue
        pairs.append((heard_span, said_span))
        if len(pairs) >= MAX_PAIRS_PER_CORRECTION:
            break
    return pairs


def build_hint(terms: list[str]) -> str | None:
    """Turn the patient's learned words into a short Whisper prompt."""
    seen: set[str] = set()
    picked: list[str] = []
    length = 0
    for t in terms:
        k = t.casefold()
        if k in seen:
            continue
        if length + len(t) + 2 > MAX_HINT_CHARS:
            break
        seen.add(k)
        picked.append(t)
        length += len(t) + 2
        if len(picked) >= MAX_HINT_TERMS:
            break
    # Whisper treats the prompt as preceding text, so a plain list of the speaker's words works best.
    return ", ".join(picked) if picked else None


async def vocabulary_hint(patient_id: str, language: str | None) -> str | None:
    """The patient's most-used corrected words, ready to pass to Whisper as `prompt`."""
    try:
        db = await get_db()
        q = db.table("vocabulary").select("said, uses").eq("patient_id", patient_id)
        if language:
            q = q.eq("language", language)
        res = await q.order("uses", desc=True).limit(MAX_HINT_TERMS * 2).execute()
        return build_hint([r["said"] for r in (res.data or [])])
    except Exception as e:  # noqa: BLE001 - a missing hint must never block transcription
        log.warning("vocabulary hint failed type=%s", type(e).__name__)
        return None


async def learn_corrections(patient_id: str, language: str, pairs: list[tuple[str, str]]) -> int:
    """Store or count up each (heard -> said) pair. Returns how many pairs were saved."""
    if not pairs:
        return 0
    db = await get_db()
    saved = 0
    for heard, said in pairs:
        existing = await (
            db.table("vocabulary")
            .select("id, uses")
            .eq("patient_id", patient_id)
            .eq("language", language)
            .eq("heard", heard)
            .eq("said", said)
            .maybe_single()
            .execute()
        )
        if existing and existing.data:
            await (
                db.table("vocabulary")
                .update({"uses": existing.data["uses"] + 1, "updated_at": datetime.now(timezone.utc).isoformat()})
                .eq("id", existing.data["id"])
                .execute()
            )
        else:
            await (
                db.table("vocabulary")
                .insert({"patient_id": patient_id, "language": language, "heard": heard, "said": said})
                .execute()
            )
        saved += 1
    return saved
