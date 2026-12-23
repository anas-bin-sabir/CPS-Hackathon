import os

# Settings need these to load. They are fake and never leave the test process.
os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")
os.environ.setdefault("SUPABASE_SECRET_KEY", "test-secret")
os.environ["GROQ_API_KEY"] = ""
os.environ["GEMINI_API_KEY"] = ""
os.environ["MEDGEMMA_SPACE_URL"] = ""
os.environ["OLLAMA_URL"] = ""


# ---------------------------------------------------------------------------------------------
# In-memory stand-in for the Supabase client, so route tests check role and ownership rules
# without a network or a database.
# ---------------------------------------------------------------------------------------------
from dataclasses import dataclass  # noqa: E402
from typing import Any  # noqa: E402

import pytest  # noqa: E402


@dataclass
class _Result:
    data: Any


class _Query:
    def __init__(self, db: "FakeDB", table: str):
        self.db, self.table = db, table
        self.op, self.values = "select", None
        self.filters: list = []
        self.single = False
        self.cols = None

    def select(self, cols="*", *_a, **_k):
        self.cols = None if cols.strip() == "*" else [c.strip() for c in cols.split(",")]
        return self

    def insert(self, values):
        self.op, self.values = "insert", values
        return self

    def update(self, values):
        self.op, self.values = "update", values
        return self

    def delete(self):
        self.op = "delete"
        return self

    def eq(self, col, val):
        self.filters.append(lambda r: r.get(col) == val)
        return self

    def in_(self, col, vals):
        self.filters.append(lambda r: r.get(col) in vals)
        return self

    def order(self, *_a, **_k):
        return self

    def limit(self, *_a, **_k):
        return self

    def maybe_single(self):
        self.single = True
        return self

    async def execute(self):
        rows = self.db.tables.setdefault(self.table, [])
        hit = [r for r in rows if all(f(r) for f in self.filters)]
        if self.op == "insert":
            row = dict(self.values)
            rows.append(row)
            return _Result([row])
        if self.op == "update":
            for r in hit:
                r.update(self.values)
            return _Result([dict(r) for r in hit])
        if self.op == "delete":
            for r in hit:
                rows.remove(r)
            return _Result([dict(r) for r in hit])
        pick = (lambda r: {c: r.get(c) for c in self.cols} if self.cols else dict(r))
        if self.single:
            return _Result(pick(hit[0]) if hit else None)
        return _Result([pick(r) for r in hit])


class FakeDB:
    def __init__(self):
        self.tables: dict[str, list[dict]] = {}

    def table(self, name: str) -> _Query:
        return _Query(self, name)


@pytest.fixture()
def db(monkeypatch):
    import app.db as db_module

    fake = FakeDB()
    monkeypatch.setattr(db_module, "_client", fake)

    async def verify(token: str) -> str:  # the bearer token IS the user id in tests
        if token == "bad":
            from fastapi import HTTPException

            raise HTTPException(401, "Invalid or expired token")
        return token

    import app.auth as auth

    monkeypatch.setattr(auth, "_verify_token", verify)
    # Profiles are cached per process for a few seconds; each test seeds its own.
    auth._profile_cache.clear()
    return fake


@pytest.fixture()
def client(db):
    from fastapi.testclient import TestClient

    from app.main import app

    return TestClient(app)


def as_user(user_id: str) -> dict:
    return {"Authorization": f"Bearer {user_id}"}
