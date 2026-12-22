from app.services.transcribe import segments_from


def seg(text, logprob=-0.2, no_speech=0.0, compression=1.0):
    return {"text": text, "avg_logprob": logprob, "no_speech_prob": no_speech, "compression_ratio": compression}


def test_confident_segment_is_not_unsure():
    out = segments_from({"segments": [seg("my chest hurts")]})
    assert [(s.text, s.unsure) for s in out] == [("my chest hurts", False)]


def test_low_confidence_segment_is_flagged_unsure():
    assert segments_from({"segments": [seg("my chest hurts", logprob=-0.9)]})[0].unsure


def test_hallucination_over_silence_is_dropped():
    out = segments_from({"segments": [seg("Thank you for watching", logprob=-1.4, no_speech=0.95)]})
    assert out == []


def test_empty_segments_are_skipped():
    assert segments_from({"segments": [seg("  ")]}) == []
