"""Live check of the structuring pipeline against eval/cases.json. Opt in: it calls real providers.

    cd backend && uv run python -m eval.run

Needs MEDGEMMA_SPACE_URL, OLLAMA_URL or GEMINI_API_KEY in backend/.env. With none of them the
pipeline would answer with the cached sample, which proves nothing, so the runner refuses.
Re-run it after any prompt change.
"""

import asyncio
import json
import sys
from pathlib import Path

from app.config import get_settings
from app.models.summary import DIAGNOSIS_TERMS, LIST_FIELDS, SINGLE_FIELDS
from app.services.structure import structure_summary

CASES = Path(__file__).with_name("cases.json")


def all_fields(data: dict) -> list[dict]:
    out = [data[k] for k in SINGLE_FIELDS if data.get(k)]
    for k in LIST_FIELDS:
        out += data.get(k) or []
    return out


def check(case: dict, data: dict, by: str) -> list[str]:
    problems: list[str] = []
    exp = case["expect"]
    fields = all_fields(data)
    text = " ".join(filter(None, [case.get("original_text"), case.get("translated_text")])).lower()

    if exp.get("no_model") and by != "pictograms-only":
        problems.append(f"used a model ({by}) for a pictogram-only case")
    for key, needle in exp["fields"].items():
        f = data.get(key)
        got = (f or {}).get("value", "").lower().replace("-", " ")
        if needle.lower() not in got:
            problems.append(f"{key}: expected '{needle}', got '{got}'")
    values = " | ".join(f["value"].lower() for f in fields)
    for term in exp["forbidden"]:
        if term in values:
            problems.append(f"forbidden '{term}' appears in the summary")
    for f in fields:
        value = f["value"].lower()
        for term in DIAGNOSIS_TERMS:
            if term in value and term not in text:
                problems.append(f"diagnosis term '{term}' the patient did not say")
    if exp.get("needs_questions") and not data.get("missing_information"):
        problems.append("vague input produced no questions")
    return problems


async def main() -> int:
    s = get_settings()
    if not (s.medgemma_space_url or s.ollama_url or s.gemini_api_key):
        print("No AI provider configured. Set MEDGEMMA_SPACE_URL, OLLAMA_URL or GEMINI_API_KEY.")
        return 2
    failed = 0
    for case in json.loads(CASES.read_text()):
        data, by = await structure_summary(
            original_text=case.get("original_text"),
            translated_text=case.get("translated_text"),
            pictograms=case["pictograms"],
            patient_language=case["language"],
        )
        problems = check(case, data, by)
        failed += bool(problems)
        print(f"{'FAIL' if problems else 'ok  '} {case['id']:<22} via {by}")
        for p in problems:
            print(f"       - {p}")
    print(f"\n{len(json.loads(CASES.read_text())) - failed} passed, {failed} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
