from app.services.demo import DEMO_STRUCTURED
from app.services.red_flags import red_flags


def f(value, evidence):
    return {"value": value, "evidence": evidence, "source": "text"}


def content(**kw):
    base = {k: None for k in ("chief_complaint", "location", "onset", "duration", "severity")}
    base |= {"associated_symptoms": [], "aggravating_factors": [], "relieving_factors": []}
    return base | kw


def ids(c, pain=None):
    return {x.id for x in red_flags(c, pain)}


def test_nothing_to_flag_for_mild_complaint():
    assert ids(content(chief_complaint=f("Sore knee", "my knee is sore")), 3) == set()


def test_empty_summary_has_no_flags():
    assert red_flags(None) == [] and red_flags(content()) == []


def test_chest_pain_with_breathing_trouble():
    c = content(chief_complaint=f("Chest pain", "pain in my chest"), associated_symptoms=[f("Short of breath", "short of breath")])
    assert "chest_pain_breathless" in ids(c)
    assert "breathing_difficulty" not in ids(c)  # not reported twice


def test_chest_pain_that_spreads():
    c = content(chief_complaint=f("Chest pain", "my chest hurts and it spreads to my left arm"))
    assert "chest_pain_spreading" in ids(c)


def test_demo_sentence_alone_is_not_urgent():
    # "Chest pain, worse on deep breathing" is not breathlessness. The patient's pain tap decides.
    assert ids(DEMO_STRUCTURED, 7) == set()


def test_chest_pictogram_with_severe_pain():
    c = content(location=f("Chest", "pictogram:chest"), severity=f("8/10", "pictogram:pain-8"))
    assert ids(c, 8) == {"severe_pain"}


def test_breathless_pictogram():
    c = content(associated_symptoms=[f("Breathless", "pictogram:breathless")])
    assert "breathing_difficulty" in ids(c)


def test_face_weakness_speech():
    assert "face_weakness_speech" in ids(content(chief_complaint=f("Face drooping", "my face is drooping")))
    assert "face_weakness_speech" in ids(content(chief_complaint=f("Weak arm", "my left side is weak and numb")))


def test_self_harm_is_listed_first():
    c = content(chief_complaint=f("Low mood", "I want to die"), associated_symptoms=[f("Breathless", "pictogram:breathless")])
    assert red_flags(c)[0].id == "self_harm"


def test_severe_pain_threshold():
    c = content(severity=f("8/10", "pictogram:pain-8"))
    assert "severe_pain" in ids(c, 8) and "severe_pain" not in ids(c, 7)


def test_no_rule_names_a_disease():
    from app.models.summary import DIAGNOSIS_TERMS
    import inspect, app.services.red_flags as m
    src = inspect.getsource(m).split("def red_flags")[1].lower()
    reasons = [line for line in src.splitlines() if "add(" in line]
    for line in reasons:
        for term in DIAGNOSIS_TERMS:
            assert term not in line, line
