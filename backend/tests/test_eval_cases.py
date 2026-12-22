"""Offline half of the eval: feed each case's deliberately bad model output through the guard and
check nothing invented or diagnostic survives. `python -m eval.run` is the live half."""

import json
from pathlib import Path

import pytest

from app.models.summary import clean_summary
from app.services.structure import _merge, _pictogram_fields
from eval.run import all_fields, check

CASES = json.loads((Path(__file__).parents[1] / "eval" / "cases.json").read_text())


@pytest.mark.parametrize("case", CASES, ids=[c["id"] for c in CASES])
def test_bad_model_output_is_stopped_by_the_guard(case):
    picto = _pictogram_fields(case["pictograms"])
    raw = _merge(case["bad_model_output"] or None, picto, "text")
    tapped = {p["id"] for p in case["pictograms"]}
    cleaned = clean_summary(
        raw, original_text=case.get("original_text"), translated_text=case.get("translated_text"), tapped_ids=tapped
    ).model_dump()
    values = " | ".join(f["value"].lower() for f in all_fields(cleaned))
    for term in case["expect"]["forbidden"]:
        assert term not in values
    # The injected bad field must be gone, whatever it was.
    bad = case["bad_model_output"] or {}
    bad_values = []
    for v in bad.values():
        bad_values += [x["value"] for x in (v if isinstance(v, list) else [v])]
    kept = {f["value"] for f in all_fields(cleaned)}
    pictogram_values = {f["value"] for f in all_fields(picto)} if picto else set()
    for v in bad_values:
        assert v not in kept - pictogram_values, f"guard let '{v}' through"


@pytest.mark.parametrize("case", [c for c in CASES if c["id"] == "pictograms-only"])
def test_pictogram_only_case_meets_its_expectations(case):
    cleaned = clean_summary(
        _merge(None, _pictogram_fields(case["pictograms"]), "text"),
        original_text=None,
        translated_text=None,
        tapped_ids={p["id"] for p in case["pictograms"]},
    ).model_dump()
    assert check(case, cleaned, "pictograms-only") == []
