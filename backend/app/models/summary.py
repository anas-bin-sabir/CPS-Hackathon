"""Structured summary schema. It has no diagnosis field, so a model has nowhere to put one.

`clean_summary` enforces "no invented symptoms" in code: any field whose evidence is empty, or
can't be found in what the patient actually said or tapped, is dropped.
"""

from typing import Any, Literal

from pydantic import BaseModel, Field as PField

Source = Literal["speech", "text", "pictogram", "patient_edit"]
SINGLE_FIELDS = ("chief_complaint", "location", "onset", "duration", "severity")
LIST_FIELDS = ("associated_symptoms", "aggravating_factors", "relieving_factors")


class Field(BaseModel):
    value: str = PField(min_length=1, max_length=200)
    evidence: str = PField(min_length=1, max_length=500)
    source: Source


class StructuredSummary(BaseModel):
    chief_complaint: Field | None = None
    location: Field | None = None
    onset: Field | None = None
    duration: Field | None = None
    severity: Field | None = None
    associated_symptoms: list[Field] = []
    aggravating_factors: list[Field] = []
    relieving_factors: list[Field] = []
    missing_information: list[str] = []


class PictogramTap(BaseModel):
    id: str = PField(pattern=r"^pictogram:[a-z0-9-]+$", max_length=64)
    category: Literal["body", "pain", "symptom", "duration"]


def _norm(s: str) -> str:
    return " ".join(s.lower().split())


def _evidence_ok(f: dict[str, Any], texts: list[str], tapped: set[str]) -> bool:
    ev = (f.get("evidence") or "").strip()
    if not ev or not (f.get("value") or "").strip():
        return False
    if f.get("source") == "patient_edit":
        return True  # the patient changed it themselves; original evidence is kept
    if ev.startswith("pictogram:"):
        return ev in tapped
    needle = _norm(ev)
    return any(needle in _norm(t) for t in texts if t)


def clean_summary(
    raw: dict[str, Any],
    *,
    original_text: str | None,
    translated_text: str | None,
    tapped_ids: set[str],
) -> StructuredSummary:
    """Validate model output and drop any field without real evidence."""
    texts = [original_text or "", translated_text or ""]
    out: dict[str, Any] = {}

    for key in SINGLE_FIELDS:
        f = raw.get(key)
        if isinstance(f, dict) and _evidence_ok(f, texts, tapped_ids):
            try:
                out[key] = Field.model_validate(f)
            except ValueError:
                pass

    for key in LIST_FIELDS:
        items = []
        for f in raw.get(key) or []:
            if isinstance(f, dict) and _evidence_ok(f, texts, tapped_ids):
                try:
                    items.append(Field.model_validate(f))
                except ValueError:
                    pass
        out[key] = items

    out["missing_information"] = [
        q.strip()[:300] for q in (raw.get("missing_information") or []) if isinstance(q, str) and q.strip()
    ][:10]
    return StructuredSummary(**out)


def field_keys(s: StructuredSummary) -> list[str]:
    """Keys used for confirmation and editing: 'onset', 'aggravating_factors.0', ..."""
    keys = [k for k in SINGLE_FIELDS if getattr(s, k) is not None]
    for k in LIST_FIELDS:
        keys += [f"{k}.{i}" for i in range(len(getattr(s, k)))]
    return keys
