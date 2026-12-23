"""What keeps the demo working when the AI providers are busy, and the data a guest starts with."""

import time
from types import SimpleNamespace

import pytest

from app.models.summary import StructuredSummary, build_overview, clean_overview, field_keys
from app.services import demo_cases, structure, translate
from app.services.red_flags import red_flags
from app.services.structure import structure_summary
from conftest import as_user


# ---------------------------------------------------------------------------------------------
# Gemini: another model when one is out of quota
# ---------------------------------------------------------------------------------------------


class _QuotaError(Exception):
    code = 429


class _FakeModels:
    def __init__(self, fail: set[str]):
        self.fail, self.calls = fail, []

    async def generate_content(self, *, model, contents, config):
        self.calls.append(model)
        if model in self.fail:
            raise _QuotaError("429 RESOURCE_EXHAUSTED")
        return SimpleNamespace(text=f'["from {model}"]')


@pytest.fixture()
def gemini(monkeypatch):
    def make(fail: set[str]):
        models = _FakeModels(fail)
        client = SimpleNamespace(aio=SimpleNamespace(models=models))
        monkeypatch.setattr(translate, "get_gemini_client", lambda _key: client)
        settings = translate.get_settings()
        monkeypatch.setattr(settings, "gemini_model", "main")
        monkeypatch.setattr(settings, "gemini_fallback_models", "backup")
        monkeypatch.setattr(settings, "gemini_api_key", "test")
        translate._cooling.clear()
        return models

    yield make
    translate._cooling.clear()


async def test_quota_error_moves_to_the_next_model_and_cools_the_first(gemini):
    models = gemini({"main"})
    text, model = await translate.gemini_generate("x", None)
    assert (text, model) == ('["from backup"]', "backup")
    # The exhausted model is skipped on the next call instead of failing again first.
    await translate.gemini_generate("x", None)
    assert models.calls == ["main", "backup", "backup"]


async def test_translation_survives_main_model_quota(gemini):
    gemini({"main"})
    texts, by = await translate.translate_texts(["hello"], "en", "ur")
    assert (texts, by) == (["from backup"], "ai")


# ---------------------------------------------------------------------------------------------
# MedGemma Space: skipped for a while after a quota error
# ---------------------------------------------------------------------------------------------


async def test_space_is_skipped_while_its_quota_cools_down(monkeypatch):
    monkeypatch.setattr(structure, "_space_cooling_until", time.monotonic() + 60)
    start = time.monotonic()
    with pytest.raises(structure.SpaceQuotaExceeded):
        await structure._call_space("prompt")
    assert time.monotonic() - start < 0.1  # no network call


# ---------------------------------------------------------------------------------------------
# Summaries the doctor can scan
# ---------------------------------------------------------------------------------------------


async def test_pictograms_only_gets_a_chief_complaint_from_the_taps():
    taps = [{"id": "pictogram:stomach", "category": "body"}, {"id": "pictogram:pain-7", "category": "pain"}]
    data, _ = await structure_summary(original_text=None, translated_text=None, pictograms=taps, patient_language="en")
    assert data["chief_complaint"] == {"value": "Stomach pain", "evidence": "pictogram:stomach", "source": "pictogram"}


async def test_symptom_taps_become_the_chief_complaint():
    taps = [{"id": "pictogram:dizziness", "category": "symptom"}, {"id": "pictogram:tired", "category": "symptom"}]
    data, _ = await structure_summary(original_text=None, translated_text=None, pictograms=taps, patient_language="en")
    assert data["chief_complaint"]["value"] == "Dizziness"
    assert [f["value"] for f in data["associated_symptoms"]] == ["Tired"]


def test_overview_does_not_repeat_the_place():
    s = StructuredSummary.model_validate(
        {
            "chief_complaint": {"value": "Chest pain", "evidence": "chest pain", "source": "text"},
            "location": {"value": "Chest", "evidence": "pictogram:chest", "source": "pictogram"},
        }
    )
    assert "(chest)" not in (build_overview(s) or "")


def test_plain_wording_in_a_model_overview_is_kept():
    text = (
        "The patient reports knee pain that started yesterday. The severity of the pain, any associated "
        "symptoms, and factors that aggravate or relieve the pain are currently unknown."
    )
    assert clean_overview(text, ["My knee hurts since yesterday.", "knee pain", "yesterday"]) == text


def test_an_overview_that_adds_a_symptom_is_still_dropped():
    text = "The patient reports knee pain with fever, vomiting, dizziness and swelling since yesterday."
    assert clean_overview(text, ["My knee hurts since yesterday.", "knee pain", "yesterday"]) is None


# ---------------------------------------------------------------------------------------------
# Demo data
# ---------------------------------------------------------------------------------------------


@pytest.mark.parametrize("case", demo_cases.CASES + demo_cases.GUEST_HISTORY, ids=lambda c: c.get("id", "guest"))
def test_demo_cases_are_valid_summaries(case):
    content = case["content"]
    s = StructuredSummary.model_validate(content)
    assert field_keys(s), "a case with no items would look broken"
    assert s.overview
    taps = {t["id"] for t in case.get("taps", [])}
    for key in field_keys(s):
        name, _, idx = key.partition(".")
        f = getattr(s, name)[int(idx)] if idx else getattr(s, name)
        if f.evidence.startswith("pictogram:"):
            assert f.evidence in taps, f"{key} cites a pictogram the patient didn't tap"


def test_demo_queue_has_the_cases_a_judge_should_see():
    flagged = [c for c in demo_cases.CASES if c.get("urgent") or (c.get("max_pain") or 0) >= 7]
    assert len(flagged) >= 3
    ids = {f.id for c in demo_cases.CASES for f in red_flags(c["content"], c.get("max_pain"))}
    assert {"chest_pain_breathless", "face_weakness_speech"} <= ids
    assert any(c.get("answers") for c in demo_cases.CASES)
    assert any(c.get("response", {}).get("questions") for c in demo_cases.CASES)
    assert len({demo_cases.PATIENTS[i]["language"] for i in range(len(demo_cases.PATIENTS))}) >= 4


def test_demo_rows_meet_the_database_rules():
    now = demo_cases.datetime.now(demo_cases.timezone.utc)
    for case in demo_cases.CASES:
        row = demo_cases._summary_row(case, "p", "en", now, case["by"])
        assert row["draft_content"] == row["confirmed_content"]  # summaries_shared_is_confirmed
        assert (row["status"] == "reviewed") == (row["reviewed_at"] is not None)
        assert row["shared_at"] and row["confirmed_at"]
        assert row["reviewed_at"] is None or row["reviewed_at"] <= demo_cases._iso(now)


PATIENT, GUEST, DOCTOR = (
    "11111111-1111-1111-1111-111111111111",
    "22222222-2222-2222-2222-222222222222",
    "d0000000-0000-0000-0000-000000000000",
)


def _seed_profiles(db):
    db.tables["profiles"] = [
        {"id": PATIENT, "role": "patient", "suspended": False, "approved": False, "is_guest": False},
        {"id": GUEST, "role": "patient", "suspended": False, "approved": False, "is_guest": True},
        {"id": DOCTOR, "role": "doctor", "suspended": False, "approved": True, "is_demo_doctor": True},
    ]
    db.tables["summaries"] = []
    db.tables["doctor_responses"] = []


def test_guest_gets_a_sample_history_once(client, db):
    _seed_profiles(db)
    r = client.post("/demo/patient-history", headers=as_user(GUEST))
    assert r.json() == {"added": len(demo_cases.GUEST_HISTORY)}
    rows = db.tables["summaries"]
    assert all(r["structured_by"] == "demo-sample" and r["patient_id"] == GUEST for r in rows)
    assert len(db.tables["doctor_responses"]) == 1
    assert client.post("/demo/patient-history", headers=as_user(GUEST)).json() == {"added": 0}


def test_real_patients_and_doctors_get_no_sample_history(client, db):
    _seed_profiles(db)
    assert client.post("/demo/patient-history", headers=as_user(PATIENT)).status_code == 404
    assert client.post("/demo/patient-history", headers=as_user(DOCTOR)).status_code == 403
    assert db.tables["summaries"] == []


# ---------------------------------------------------------------------------------------------
# GPT-OSS on Groq: the last AI fallback, and the circuit breaker
# ---------------------------------------------------------------------------------------------


@pytest.fixture()
def groq_up(monkeypatch):
    import app.services.groq_llm as groq_llm

    settings = translate.get_settings()
    monkeypatch.setattr(settings, "groq_api_key", "test")
    monkeypatch.setattr(settings, "groq_llm_model", "gpt-oss")
    calls: list[str] = []

    async def chat(prompt, *, schema=None, system=None):
        calls.append(prompt)
        if schema and "texts" in schema.get("properties", {}):
            return '{"texts": ["ترجمہ"]}'
        return (
            '{"chief_complaint": {"value": "Knee pain", "evidence": "my knee hurts", "source": "text"},'
            ' "missing_information": [], "overview": "The patient reports knee pain."}'
        )

    monkeypatch.setattr(groq_llm, "groq_chat", chat)
    monkeypatch.setattr(structure, "groq_chat", chat)
    structure._provider_down_until.clear()
    yield calls
    structure._provider_down_until.clear()


async def test_translation_uses_groq_when_every_gemini_model_fails(gemini, groq_up):
    gemini({"main", "backup"})
    assert await translate.translate_texts(["hello"], "en", "ur") == (["ترجمہ"], "ai")


async def test_structuring_uses_groq_when_gemini_fails(gemini, groq_up):
    gemini({"main", "backup"})
    data, by = await structure_summary(original_text="my knee hurts", translated_text=None, pictograms=[], patient_language="en")
    assert by == "groq-fallback"
    assert data["chief_complaint"]["value"] == "Knee pain"


def test_a_provider_that_just_failed_is_tried_last(monkeypatch):
    providers = [("a", None, True, 1.0), ("b", None, True, 1.0), ("off", None, False, 1.0), ("c", None, True, 1.0)]
    monkeypatch.setattr(structure, "_provider_down_until", {"a": time.monotonic() + 60})
    assert [p[0] for p in structure.ordered_providers(providers)] == ["b", "c", "a"]
