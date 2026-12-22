"""The demo must finish when every AI provider is down, and say it used a sample."""

from app.services.demo import DEMO_TRANSCRIPT, DEMO_TRANSLATION
from app.services.structure import structure_summary
from app.services.transcribe import transcribe_audio


async def test_structuring_falls_back_to_labeled_sample_for_demo_sentence():
    data, by = await structure_summary(
        original_text=DEMO_TRANSCRIPT, translated_text=DEMO_TRANSLATION, pictograms=[], patient_language="ur"
    )
    assert by == "demo-sample"
    assert data["chief_complaint"]["value"] == "Chest pain"


async def test_other_text_is_never_answered_with_the_sample():
    data, by = await structure_summary(
        original_text="my knee hurts", translated_text=None, pictograms=[], patient_language="en"
    )
    assert by == "pictograms-only"
    assert data["chief_complaint"] is None


async def test_pictograms_only_needs_no_model():
    taps = [{"id": "pictogram:chest", "category": "body"}, {"id": "pictogram:pain-7", "category": "pain"}]
    data, by = await structure_summary(original_text=None, translated_text=None, pictograms=taps, patient_language="en")
    assert by == "pictograms-only"
    assert data["severity"]["value"] == "7/10"
    assert data["location"]["value"] == "Chest"


async def test_transcription_without_key_returns_labeled_sample():
    t = await transcribe_audio(b"x", "a.webm", "audio/webm", "ur")
    assert t.source == "demo-sample"
