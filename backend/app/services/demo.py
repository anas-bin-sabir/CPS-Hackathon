"""Cached responses for the scripted demo sentence.

Every AI route falls back to these when all providers fail, so the live demo always completes.
Responses built from this data are labeled `demo-sample` and the UI shows "Sample response".
"""

import unicodedata
from typing import Any

DEMO_TRANSCRIPT = "میرے سینے میں کل سے درد ہے، گہری سانس لینے سے بڑھ جاتا ہے"
DEMO_LANGUAGE = "ur"
DEMO_TRANSLATION = "I have pain in my chest since yesterday, it gets worse when I breathe deeply"

DEMO_STRUCTURED: dict[str, Any] = {
    "chief_complaint": {"value": "Chest pain", "evidence": "pain in my chest", "source": "speech"},
    "location": None,
    "onset": {"value": "Yesterday", "evidence": "since yesterday", "source": "speech"},
    "duration": None,
    "severity": None,
    "associated_symptoms": [],
    "aggravating_factors": [
        {"value": "Deep breathing", "evidence": "worse when I breathe deeply", "source": "speech"}
    ],
    "relieving_factors": [],
    "missing_information": ["Does the pain spread to the arm, jaw or back?"],
    "overview": (
        "The patient reports chest pain since yesterday that gets worse when breathing deeply. "
        "Not yet known: how severe it is."
    ),
}

# Field values of the demo summary in Urdu, keyed by field key. `location` and `severity` come from
# the demo's pictogram taps (pictogram:chest, pictogram:pain-7).
DEMO_LOCALIZED_UR: dict[str, str] = {
    "chief_complaint": "سینے میں درد",
    "location": "سینہ",
    "onset": "کل سے",
    "severity": "7/10",
    "aggravating_factors.0": "گہری سانس لینا",
}

# English field value -> Urdu, used by the translation fallback for the demo summary.
DEMO_VALUES_EN_UR: dict[str, str] = {
    "Chest pain": DEMO_LOCALIZED_UR["chief_complaint"],
    "Chest": DEMO_LOCALIZED_UR["location"],
    "Yesterday": DEMO_LOCALIZED_UR["onset"],
    "7/10": DEMO_LOCALIZED_UR["severity"],
    "Deep breathing": DEMO_LOCALIZED_UR["aggravating_factors.0"],
    "Does the pain spread to the arm, jaw or back?": "کیا درد بازو، جبڑے یا کمر تک جاتا ہے؟",
}


def normalize(text: str | None) -> str:
    """Lowercase, drop punctuation (including Urdu ، and ۔), collapse whitespace."""
    if not text:
        return ""
    t = unicodedata.normalize("NFC", text).lower()
    t = "".join(" " if unicodedata.category(c).startswith("P") else c for c in t)
    return " ".join(t.split())


_DEMO_NORMS = {normalize(DEMO_TRANSCRIPT), normalize(DEMO_TRANSLATION)}


def is_demo_text(text: str | None) -> bool:
    """True if `text` is the scripted demo sentence, in Urdu or English."""
    return bool(text) and normalize(text) in _DEMO_NORMS


def demo_translate_one(text: str, target_language: str) -> str | None:
    """Cached translation of one demo string into `target_language`, or None if not a demo string."""
    target = target_language.split("-")[0].lower()
    n = normalize(text)
    if n == normalize(DEMO_TRANSCRIPT) and target == "en":
        return DEMO_TRANSLATION
    if n == normalize(DEMO_TRANSLATION) and target == "ur":
        return DEMO_TRANSCRIPT
    if target == "ur":
        for en, ur in DEMO_VALUES_EN_UR.items():
            if normalize(en) == n:
                return ur
    if target == "en":
        for en, ur in DEMO_VALUES_EN_UR.items():
            if normalize(ur) == n:
                return en
    return None
