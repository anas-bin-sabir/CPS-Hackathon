"""Urgent-suggestion rules.

Plain rules over what the patient said or tapped. No AI, no diagnosis: a rule names a pattern of
symptoms ("chest pain with shortness of breath"), never a condition. The result only SUGGESTS
urgent. The patient decides whether to mark the summary urgent, and the doctor sees the same
reasons next to the patient's own words.

Each rule has a stable id. The frontend translates ids into the patient's language.
"""

import re
from dataclasses import dataclass
from typing import Any

from app.models.summary import LIST_FIELDS, SINGLE_FIELDS

SEVERE_PAIN = 8


@dataclass(frozen=True)
class RedFlag:
    id: str
    reason: str  # English, for the doctor


def _any(text: str, words: tuple[str, ...]) -> bool:
    return any(re.search(rf"\b{re.escape(w)}", text) for w in words)


CHEST = ("chest", "heart")
BREATH = (
    "breathless", "short of breath", "shortness of breath", "can't breathe", "cannot breathe",
    "cant breathe", "hard to breathe", "difficulty breathing", "trouble breathing", "gasping",
)
SPREAD = ("arm", "jaw", "neck", "shoulder")
SWEAT = ("sweat", "clammy")
FACE = ("face droop", "drooping", "face is drooping", "facial droop", "face fell", "crooked smile")
WEAK_SIDE = ("one side", "left side", "right side", "arm weak", "leg weak", "can't lift", "cannot lift")
WEAK = ("weak", "numb", "paraly", "can't move", "cannot move")
SUDDEN = ("sudden", "suddenly", "all of a sudden", "just now")
SPEECH = ("can't speak", "cannot speak", "slurred", "trouble speaking", "can't talk")
FAINT = ("faint", "passed out", "blacked out", "unconscious", "collapsed", "lost consciousness")
BLEED = ("bleeding heavily", "heavy bleeding", "won't stop bleeding", "vomiting blood", "coughing blood",
         "blood in vomit", "blood in stool", "black stool")
SEIZURE = ("seizure", "convulsion")
SELF_HARM = ("kill myself", "want to die", "end my life", "suicid", "hurt myself", "harm myself")
WORST_HEAD = ("worst headache", "worst head", "thunderclap")
ALLERGY = ("throat closing", "throat is closing", "swollen tongue", "tongue is swelling", "swelling of my face")


def _texts(content: dict[str, Any] | None) -> str:
    """Everything the patient said or tapped, lowercased: field values plus their evidence."""
    parts: list[str] = []
    for key in SINGLE_FIELDS:
        f = (content or {}).get(key)
        if isinstance(f, dict):
            parts += [str(f.get("value") or ""), str(f.get("evidence") or "")]
    for key in LIST_FIELDS:
        for f in (content or {}).get(key) or []:
            if isinstance(f, dict):
                parts += [str(f.get("value") or ""), str(f.get("evidence") or "")]
    return " ; ".join(parts).lower().replace("\u2019", "'")


def red_flags(content: dict[str, Any] | None, max_pain: int | None = None) -> list[RedFlag]:
    """Return every rule that matches this summary, most serious first."""
    text = _texts(content)
    if not text.strip() and max_pain is None:
        return []
    out: list[RedFlag] = []

    def add(rule_id: str, reason: str) -> None:
        out.append(RedFlag(rule_id, reason))

    if _any(text, SELF_HARM):
        add("self_harm", "Mentions wanting to die or to harm themselves")
    if _any(text, ALLERGY):
        add("airway_swelling", "Mentions throat closing or swelling of the tongue or face")
    chest_pain = (_any(text, CHEST) and _any(text, ("pain", "hurt", "tight", "pressure"))) or (
        "pictogram:chest" in text and (max_pain or 0) >= 5
    )
    if chest_pain:
        if _any(text, BREATH):
            add("chest_pain_breathless", "Chest pain together with difficulty breathing")
        elif _any(text, SPREAD) and re.search(r"(spread|radiat|goes? (to|down)|into)", text):
            add("chest_pain_spreading", "Chest pain that spreads to the arm, jaw, neck or shoulder")
        elif _any(text, SWEAT):
            add("chest_pain_sweating", "Chest pain with sweating")
    if _any(text, BREATH) and not any(f.id == "chest_pain_breathless" for f in out):
        add("breathing_difficulty", "Difficulty breathing")
    if _any(text, FACE) or (_any(text, WEAK) and _any(text, WEAK_SIDE)) or (_any(text, SPEECH) and _any(text, SUDDEN)):
        add("face_weakness_speech", "Face drooping, one-sided weakness or sudden speech trouble")
    if _any(text, FAINT):
        add("fainting", "Fainting or loss of consciousness")
    if _any(text, BLEED):
        add("heavy_bleeding", "Heavy bleeding or blood in vomit, cough or stool")
    if _any(text, SEIZURE):
        add("seizure", "Seizure or convulsion")
    if _any(text, WORST_HEAD) or (_any(text, ("headache",)) and _any(text, SUDDEN) and (max_pain or 0) >= SEVERE_PAIN):
        add("severe_headache", "Sudden or worst-ever headache")
    if max_pain is not None and max_pain >= SEVERE_PAIN:
        add("severe_pain", f"Pain rated {max_pain} out of 10")
    return out
