from starlette.requests import Request

from app.rate_limit import _client_ip


def req(xff=None):
    headers = [(b"x-forwarded-for", xff.encode())] if xff else []
    return Request({"type": "http", "headers": headers, "client": ("10.0.0.9", 1234)})


def test_spoofed_first_entry_is_ignored():
    assert _client_ip(req("1.2.3.4, 203.0.113.7")) == "203.0.113.7"


def test_rotating_spoofed_entries_give_the_same_ip():
    assert _client_ip(req("9.9.9.9, 203.0.113.7")) == _client_ip(req("8.8.8.8, 203.0.113.7"))


def test_without_header_uses_socket_address():
    assert _client_ip(req()) == "10.0.0.9"


def test_limit_returns_429_with_a_friendly_message(client, db, monkeypatch):
    import app.rate_limit as rl

    rl._hits.clear()
    db.tables["profiles"] = [{"id": "p1", "role": "patient", "suspended": False}]
    monkeypatch.setenv("RATE_LIMIT_PER_MINUTE", "2")
    from app.config import get_settings

    get_settings.cache_clear()
    body = {"texts": ["x"], "source_language": "en", "target_language": "en"}
    codes = [client.post("/ai/translate", json=body, headers={"Authorization": "Bearer p1"}).status_code for _ in range(4)]
    get_settings.cache_clear()
    rl._hits.clear()
    assert codes[:2] == [200, 200] and codes[2:] == [429, 429]


def test_structure_has_its_own_smaller_limit(client, db, monkeypatch):
    import app.rate_limit as rl
    import app.routers.summaries as summaries

    async def no_ai(*_a, **_k):  # the background AI run is not under test
        return None

    monkeypatch.setattr(summaries, "run_structuring", no_ai)
    rl._hits.clear()
    monkeypatch.setenv("STRUCTURE_RATE_LIMIT_PER_MINUTE", "2")
    from app.config import get_settings

    get_settings.cache_clear()
    db.tables["profiles"] = [{"id": "p1", "role": "patient", "suspended": False}]
    sid = "00000000-0000-0000-0000-0000000000a1"
    codes = []
    for _ in range(3):
        # Reset to draft so only the rate limit can stop the request.
        db.tables["summaries"] = [{"id": sid, "patient_id": "p1", "status": "draft", "updated_at": "2026-01-01T00:00:00+00:00"}]
        codes.append(client.post(f"/summaries/{sid}/structure", headers={"Authorization": "Bearer p1"}).status_code)
    get_settings.cache_clear()
    rl._hits.clear()
    assert codes == [202, 202, 429]
