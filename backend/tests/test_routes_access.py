"""Role and ownership checks on the real routes. The Supabase secret key bypasses RLS, so these
checks in code are the only thing between a request and the data."""

from conftest import as_user

PATIENT_A, PATIENT_B = "11111111-1111-1111-1111-111111111111", "22222222-2222-2222-2222-222222222222"
DOCTOR, OTHER_DOCTOR, PENDING_DOCTOR, ADMIN = (
    "d0000000-0000-0000-0000-000000000000",
    "d1000000-0000-0000-0000-000000000000",
    "d2000000-0000-0000-0000-000000000000",
    "a0000000-0000-0000-0000-000000000000",
)
SUMMARY = "33333333-3333-3333-3333-333333333333"

CONTENT = {
    "chief_complaint": {"value": "Chest pain", "evidence": "pain in my chest", "source": "text"},
    "location": None, "onset": None, "duration": None, "severity": None,
    "associated_symptoms": [], "aggravating_factors": [], "relieving_factors": [], "missing_information": [],
}


def seed(db, status="awaiting_confirmation", **extra):
    db.tables["profiles"] = [
        {"id": PATIENT_A, "role": "patient", "suspended": False, "approved": False},
        {"id": PATIENT_B, "role": "patient", "suspended": False, "approved": False},
        {"id": DOCTOR, "role": "doctor", "suspended": False, "approved": True},
        {"id": OTHER_DOCTOR, "role": "doctor", "suspended": False, "approved": True},
        {"id": PENDING_DOCTOR, "role": "doctor", "suspended": False, "approved": False},
        {"id": ADMIN, "role": "admin", "suspended": False, "approved": False},
    ]
    db.tables["care_assignments"] = [{"doctor_id": DOCTOR, "patient_id": PATIENT_A}]
    db.tables["summaries"] = [
        {
            "id": SUMMARY, "patient_id": PATIENT_A, "status": status, "draft_content": CONTENT,
            "confirmed_content": CONTENT if status in ("shared", "reviewed", "confirmed") else None,
            "localized": {}, "max_pain": None, "urgent": False, "inputs": {}, "patient_language": "en",
            **extra,
        }
    ]
    db.tables["audit_log"] = []


def test_no_token_is_401(client, db):
    seed(db)
    assert client.get(f"/summaries/{SUMMARY}/red-flags").status_code == 401


def test_bad_token_is_401(client, db):
    seed(db)
    assert client.get(f"/summaries/{SUMMARY}/red-flags", headers=as_user("bad")).status_code == 401


def test_suspended_user_is_403(client, db):
    seed(db)
    db.tables["profiles"][0]["suspended"] = True
    assert client.get(f"/summaries/{SUMMARY}/red-flags", headers=as_user(PATIENT_A)).status_code == 403


def test_patient_reads_own_but_not_anothers(client, db):
    seed(db)
    assert client.get(f"/summaries/{SUMMARY}/red-flags", headers=as_user(PATIENT_A)).status_code == 200
    assert client.get(f"/summaries/{SUMMARY}/red-flags", headers=as_user(PATIENT_B)).status_code == 404


def test_other_patient_cannot_share_or_edit(client, db):
    seed(db)
    share = client.post(
        f"/summaries/{SUMMARY}/share", headers=as_user(PATIENT_B), json={"item_confirmations": {"chief_complaint": "correct"}}
    )
    edit = client.patch(f"/summaries/{SUMMARY}/fields", headers=as_user(PATIENT_B), json={"remove": ["chief_complaint"]})
    assert share.status_code == 404 and edit.status_code == 404
    assert db.tables["summaries"][0]["status"] == "awaiting_confirmation"


def test_doctor_and_admin_cannot_use_patient_routes(client, db):
    seed(db)
    for uid in (DOCTOR, ADMIN):
        r = client.post(f"/summaries/{SUMMARY}/share", headers=as_user(uid), json={"item_confirmations": {}})
        assert r.status_code == 403


def test_share_needs_every_item_confirmed(client, db):
    seed(db)
    r = client.post(f"/summaries/{SUMMARY}/share", headers=as_user(PATIENT_A), json={"item_confirmations": {}})
    assert r.status_code == 422 and db.tables["summaries"][0]["status"] == "awaiting_confirmation"


def test_share_with_unknown_key_is_rejected(client, db):
    seed(db)
    r = client.post(
        f"/summaries/{SUMMARY}/share",
        headers=as_user(PATIENT_A),
        json={"item_confirmations": {"chief_complaint": "correct", "diagnosis": "correct"}},
    )
    assert r.status_code == 422


def test_marking_everything_wrong_cannot_share(client, db):
    seed(db)
    r = client.post(
        f"/summaries/{SUMMARY}/share", headers=as_user(PATIENT_A), json={"item_confirmations": {"chief_complaint": "wrong"}}
    )
    assert r.status_code == 422 and db.tables["summaries"][0]["status"] == "awaiting_confirmation"


def test_share_moves_to_shared_with_confirmed_snapshot(client, db):
    seed(db)
    r = client.post(
        f"/summaries/{SUMMARY}/share",
        headers=as_user(PATIENT_A),
        json={"item_confirmations": {"chief_complaint": "correct"}, "urgent": True},
    )
    assert r.status_code == 200
    row = db.tables["summaries"][0]
    assert row["status"] == "shared" and row["urgent"] is True and row["confirmed_content"]


def test_shared_summary_is_locked(client, db):
    seed(db, status="shared")
    r = client.patch(f"/summaries/{SUMMARY}/fields", headers=as_user(PATIENT_A), json={"remove": ["chief_complaint"]})
    assert r.status_code == 409


def test_assigned_doctor_reads_shared_summary_and_it_is_audited(client, db):
    seed(db, status="shared")
    r = client.get(f"/doctor/summaries/{SUMMARY}", headers=as_user(DOCTOR))
    assert r.status_code == 200
    body = r.json()
    assert "draft_content" not in body and "localized" not in body
    assert [a["action"] for a in db.tables["audit_log"]] == ["summary.view"]


def test_unassigned_doctor_gets_404_not_403(client, db):
    seed(db, status="shared")
    assert client.get(f"/doctor/summaries/{SUMMARY}", headers=as_user(OTHER_DOCTOR)).status_code == 404


def test_doctor_never_sees_an_unshared_summary(client, db):
    for status in ("draft", "processing", "awaiting_confirmation", "confirmed"):
        seed(db, status=status)
        assert client.get(f"/doctor/summaries/{SUMMARY}", headers=as_user(DOCTOR)).status_code == 404, status
    assert db.tables["audit_log"] == []


def test_unapproved_doctor_is_403(client, db):
    seed(db, status="shared")
    assert client.get(f"/doctor/summaries/{SUMMARY}", headers=as_user(PENDING_DOCTOR)).status_code == 403


def test_patient_and_admin_cannot_use_doctor_routes(client, db):
    seed(db, status="shared")
    for uid in (PATIENT_A, ADMIN):
        assert client.get(f"/doctor/summaries/{SUMMARY}", headers=as_user(uid)).status_code == 403


def test_doctor_review_marks_reviewed_and_audits(client, db):
    seed(db, status="shared")
    assert client.post(f"/doctor/summaries/{SUMMARY}/review", headers=as_user(DOCTOR)).status_code == 200
    assert db.tables["summaries"][0]["status"] == "reviewed"
    assert any(a["action"] == "summary.review" for a in db.tables["audit_log"])


def test_admin_routes_reject_everyone_but_admins(client, db):
    seed(db)
    for uid in (PATIENT_A, DOCTOR, PENDING_DOCTOR):
        r = client.post(f"/admin/users/{PATIENT_B}/role", headers=as_user(uid), json={"role": "admin"})
        assert r.status_code == 403, uid
        assert client.delete(f"/admin/users/{PATIENT_B}", headers=as_user(uid)).status_code == 403
    assert db.tables["profiles"][1]["role"] == "patient"


def test_admin_cannot_demote_suspend_or_delete_themselves(client, db):
    seed(db)
    h = as_user(ADMIN)
    assert client.post(f"/admin/users/{ADMIN}/role", headers=h, json={"role": "patient"}).status_code == 409
    assert client.post(f"/admin/users/{ADMIN}/suspend", headers=h, json={"suspended": True}).status_code == 409
    assert client.delete(f"/admin/users/{ADMIN}", headers=h).status_code == 409


def test_admin_has_no_route_to_summary_content(client, db):
    seed(db, status="shared")
    assert client.get(f"/doctor/summaries/{SUMMARY}", headers=as_user(ADMIN)).status_code == 403
    paths = set(client.app.openapi()["paths"])
    assert not any(p.startswith("/admin") and "summar" in p for p in paths)


def test_ai_routes_need_a_login(client, db):
    seed(db)
    assert client.post("/ai/translate", json={"texts": ["x"], "source_language": "en", "target_language": "ur"}).status_code == 401
    assert client.post("/ai/transcribe", files={"audio": ("a.webm", b"x", "audio/webm")}).status_code == 401
