from app.services.vocabulary import MISSED, extract_corrections


def test_changed_word_is_learned():
    assert extract_corrections("my chest hurt since yesterday", "my chest hurts since yesterday") == [("hurt", "hurts")]


def test_missed_word_is_learned():
    assert (MISSED, "dizzy") in extract_corrections("I feel very", "I feel very dizzy")


def test_rewrite_teaches_nothing():
    assert extract_corrections("my chest hurts", "completely different sentence here") == []
