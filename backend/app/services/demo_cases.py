"""Ready-made data for the guest demo, so nobody who taps "Try as doctor" or "Try as patient" lands
on an empty screen.

* The shared demo doctor gets a realistic caseload: fictional patients in several languages, with
  urgent and high-pain cases, red flags, a patient answering earlier follow-up questions, and a few
  summaries already reviewed. Times are relative to now, so the queue always looks like a working
  clinic. The caseload is rebuilt at most every REFRESH_MINUTES: one judge marking everything
  reviewed doesn't empty the queue for the next judge, but it isn't reset under someone mid-demo.
* A new guest patient gets a short history: one summary the doctor has reviewed and answered with
  a next step and follow-up questions, and one still waiting. Both are labeled as samples
  (structured_by "demo-sample"), so the guest can tell them from their own.

Everything here is fictional. Demo case accounts use the reserved `.test` domain, so no email can
reach a real inbox, and carry app_metadata.tacit_demo_case so they can be found and removed.
"""

import asyncio
import logging
import secrets
import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

from app.db import get_db
from app.models.summary import StructuredSummary, build_overview, field_keys

log = logging.getLogger(__name__)

CASE_FLAG = "tacit_demo_case"
EMAIL_DOMAIN = "tacit-demo.test"
REFRESH_MINUTES = 30
_CHECK_EVERY_SECONDS = 60

_lock = asyncio.Lock()
_last_check = 0.0
_case_ids: dict[str, str] = {}  # email -> user id, per process


def _f(value: str, evidence: str, source: str = "speech") -> dict[str, str]:
    return {"value": value, "evidence": evidence, "source": source}


def _tap(pid: str, category: str) -> dict[str, str]:
    return {"id": f"pictogram:{pid}", "category": category}


def _content(**fields: Any) -> dict[str, Any]:
    """A complete, valid summary with a plain overview built from the fields."""
    base: dict[str, Any] = {
        "chief_complaint": None, "location": None, "onset": None, "duration": None, "severity": None,
        "associated_symptoms": [], "aggravating_factors": [], "relieving_factors": [], "missing_information": [],
    }
    base.update(fields)
    s = StructuredSummary.model_validate(base)
    s.overview = build_overview(s)
    return s.model_dump()


def _confirmations(content: dict[str, Any]) -> dict[str, str]:
    return {k: "correct" for k in field_keys(StructuredSummary.model_validate(content))}


# ---------------------------------------------------------------------------------------------
# The demo doctor's patients (all fictional)
# ---------------------------------------------------------------------------------------------

PATIENTS: list[dict[str, Any]] = [
    {"key": "ali", "name": "Ali R.", "language": "ur", "mode": "speech", "needs": "Prefers yes/no questions"},
    {"key": "zainab", "name": "Zainab K.", "language": "ur", "mode": "pictograms", "needs": "Uses pictograms; Needs more time"},
    {"key": "kamran", "name": "Kamran S.", "language": "pa", "mode": "speech", "needs": "Needs more time; Please write things down"},
    {"key": "rabia", "name": "Rabia T.", "language": "ur", "mode": "speech", "needs": "Prefers yes/no questions"},
    {"key": "mariam", "name": "Mariam I.", "language": "en", "mode": "text", "needs": None},
    {"key": "junaid", "name": "Junaid Z.", "language": "ar", "mode": "text", "needs": None},
    {"key": "shahid", "name": "Shahid M.", "language": "ur", "mode": "pictograms", "needs": "Uses pictograms; Prefers yes/no questions"},
    {"key": "saima", "name": "Saima Y.", "language": "ur", "mode": "text", "needs": "Needs more time; Note: Brings her son to help"},
    {"key": "omer", "name": "Omer F.", "language": "en", "mode": "speech", "needs": None},
]

# Each case: who, when it was shared (minutes ago), what they said, what they confirmed. Optional:
# reviewed_after (minutes after sharing), a doctor response, a private note, and `answers`, which
# makes the case a reply to the doctor's questions on the patient's previous case.
CASES: list[dict[str, Any]] = [
    {
        "id": "ali-chest", "patient": "ali", "shared_min": 4, "urgent": True, "max_pain": 8,
        "by": "medgemma-space", "modes": ["speech", "pictogram"],
        "original": "کل رات سے سینے میں درد ہے، سانس لینے میں مشکل ہو رہی ہے اور پسینہ آ رہا ہے",
        "translated": "I have had chest pain since last night, I am short of breath and I am sweating",
        "taps": [_tap("chest", "body"), _tap("pain-8", "pain")],
        "content": _content(
            chief_complaint=_f("Chest pain", "chest pain"),
            location=_f("Chest", "pictogram:chest", "pictogram"),
            onset=_f("Last night", "since last night"),
            severity=_f("8/10", "pictogram:pain-8", "pictogram"),
            associated_symptoms=[_f("Short of breath", "short of breath"), _f("Sweating", "I am sweating")],
            missing_information=["Does the pain spread to the arm, jaw or back?"],
        ),
    },
    {
        "id": "rabia-throat", "patient": "rabia", "shared_min": 11, "max_pain": 8,
        "by": "medgemma-space", "modes": ["speech", "pictogram"],
        "original": "گلے میں بہت درد ہے، دو دن سے کچھ نگلنا مشکل ہے",
        "translated": "My throat is very painful, for two days it has been hard to swallow anything",
        "taps": [_tap("throat", "body"), _tap("pain-8", "pain"), _tap("2-3-days", "duration")],
        "content": _content(
            chief_complaint=_f("Sore throat", "My throat is very painful"),
            location=_f("Throat", "pictogram:throat", "pictogram"),
            duration=_f("2-3 days", "pictogram:2-3-days", "pictogram"),
            severity=_f("8/10", "pictogram:pain-8", "pictogram"),
            aggravating_factors=[_f("Swallowing", "hard to swallow")],
            missing_information=["Have you had a fever?"],
        ),
    },
    {
        "id": "kamran-weak", "patient": "kamran", "shared_min": 23, "urgent": True, "max_pain": None,
        "by": "medgemma-space", "modes": ["speech"],
        "original": "ਅੱਜ ਸਵੇਰੇ ਅਚਾਨਕ ਮੇਰੀ ਸੱਜੀ ਬਾਂਹ ਕਮਜ਼ੋਰ ਹੋ ਗਈ ਅਤੇ ਮੈਨੂੰ ਬੋਲਣ ਵਿੱਚ ਮੁਸ਼ਕਲ ਹੋ ਰਹੀ ਹੈ",
        "translated": "This morning my right arm suddenly became weak and I have trouble speaking",
        "taps": [],
        "content": _content(
            chief_complaint=_f("Weakness on the right side", "my right arm suddenly became weak"),
            location=_f("Right arm", "right arm"),
            onset=_f("Suddenly, this morning", "This morning my right arm suddenly"),
            associated_symptoms=[_f("Trouble speaking", "I have trouble speaking")],
            missing_information=["Is the face drooping on one side?", "Exactly what time did it start?"],
        ),
    },
    {
        "id": "zainab-stomach", "patient": "zainab", "shared_min": 38, "max_pain": 7,
        "by": "pictograms-only", "modes": ["pictogram"],
        "original": None, "translated": None,
        "taps": [_tap("stomach", "body"), _tap("pain-7", "pain"), _tap("vomiting", "symptom"), _tap("1-day", "duration")],
        "content": _content(
            chief_complaint=_f("Stomach pain", "pictogram:stomach", "pictogram"),
            location=_f("Stomach", "pictogram:stomach", "pictogram"),
            duration=_f("1 day", "pictogram:1-day", "pictogram"),
            severity=_f("7/10", "pictogram:pain-7", "pictogram"),
            associated_symptoms=[_f("Vomiting", "pictogram:vomiting", "pictogram")],
            missing_information=["When did it start?", "Can you keep water down?"],
        ),
    },
    {
        "id": "mariam-headache-before", "patient": "mariam", "shared_min": 2 * 24 * 60 + 90, "max_pain": 4,
        "by": "medgemma-space", "modes": ["text", "pictogram"], "reviewed_after": 40,
        "original": "I keep getting headaches in the afternoon",
        "translated": None,
        "taps": [_tap("head", "body"), _tap("pain-4", "pain")],
        "content": _content(
            chief_complaint=_f("Headaches", "headaches"),
            location=_f("Head", "pictogram:head", "pictogram"),
            onset=_f("In the afternoon", "in the afternoon"),
            severity=_f("4/10", "pictogram:pain-4", "pictogram"),
            missing_information=["How long has this been happening?"],
        ),
        "response": {
            "next_step": None,
            "questions": [
                "Does bright light make the headache worse?",
                "Do you feel sick when you have the headache?",
                "How many days a week do you get it?",
            ],
        },
    },
    {
        "id": "mariam-headache-now", "patient": "mariam", "shared_min": 52, "max_pain": 6, "answers": "mariam-headache-before",
        "by": "medgemma-space", "modes": ["text", "pictogram"],
        "original": "Yes, bright light makes it worse and I feel sick. I get it almost every day now, for about a week.",
        "translated": None,
        "taps": [_tap("head", "body"), _tap("pain-6", "pain"), _tap("nausea", "symptom")],
        "content": _content(
            chief_complaint=_f("Headaches", "I get it almost every day"),
            location=_f("Head", "pictogram:head", "pictogram"),
            duration=_f("About a week", "for about a week"),
            severity=_f("6/10", "pictogram:pain-6", "pictogram"),
            associated_symptoms=[_f("Nausea", "I feel sick")],
            aggravating_factors=[_f("Bright light", "bright light makes it worse")],
        ),
    },
    {
        "id": "junaid-cough", "patient": "junaid", "shared_min": 80, "max_pain": 3,
        "by": "gemini-fallback", "modes": ["text"],
        "original": "عندي سعال منذ أسبوع وحرارة في الليل، والسعال أسوأ عندما أستلقي",
        "translated": "I have had a cough for a week and a fever at night, and the cough is worse when I lie down",
        "taps": [],
        "content": _content(
            chief_complaint=_f("Cough", "I have had a cough"),
            duration=_f("1 week", "for a week"),
            associated_symptoms=[_f("Fever at night", "a fever at night")],
            aggravating_factors=[_f("Lying down", "worse when I lie down")],
            missing_information=["Are you bringing up any phlegm?", "How high was the temperature?"],
        ),
    },
    {
        "id": "shahid-dizzy", "patient": "shahid", "shared_min": 125, "max_pain": 3,
        "by": "pictograms-only", "modes": ["pictogram"],
        "original": None, "translated": None,
        "taps": [_tap("head", "body"), _tap("dizziness", "symptom"), _tap("tired", "symptom"), _tap("today", "duration"), _tap("pain-3", "pain")],
        "content": _content(
            chief_complaint=_f("Dizziness", "pictogram:dizziness", "pictogram"),
            location=_f("Head", "pictogram:head", "pictogram"),
            duration=_f("Today", "pictogram:today", "pictogram"),
            severity=_f("3/10", "pictogram:pain-3", "pictogram"),
            associated_symptoms=[_f("Tired", "pictogram:tired", "pictogram")],
            missing_information=["Does it happen when you stand up?"],
        ),
    },
    {
        "id": "saima-knee", "patient": "saima", "shared_min": 190, "max_pain": 6, "reviewed_after": 35,
        "by": "medgemma-space", "modes": ["text", "pictogram"],
        "original": "دائیں گھٹنے میں سوجن اور درد ہے، چلنے سے بڑھتا ہے، برف لگانے سے تھوڑا آرام ملتا ہے",
        "translated": "My right knee is swollen and painful, it gets worse when I walk, ice helps a little",
        "taps": [_tap("right-knee", "body"), _tap("pain-6", "pain"), _tap("1-week", "duration")],
        "content": _content(
            chief_complaint=_f("Knee pain and swelling", "swollen and painful"),
            location=_f("Right knee", "pictogram:right-knee", "pictogram"),
            duration=_f("1 week", "pictogram:1-week", "pictogram"),
            severity=_f("6/10", "pictogram:pain-6", "pictogram"),
            aggravating_factors=[_f("Walking", "worse when I walk")],
            relieving_factors=[_f("Ice", "ice helps a little")],
        ),
        "response": {"next_step": "book_appointment", "questions": []},
        "note": "Son translates at visits. Check for a fall at the next appointment.",
    },
    {
        "id": "omer-rash", "patient": "omer", "shared_min": 26 * 60, "max_pain": 2, "reviewed_after": 95,
        "by": "medgemma-space", "modes": ["speech"],
        "original": "I've had an itchy rash on my arms for two days, it started after I used a new soap",
        "translated": None,
        "taps": [],
        "content": _content(
            chief_complaint=_f("Itchy rash", "an itchy rash"),
            location=_f("Arms", "on my arms"),
            duration=_f("2 days", "for two days"),
            onset=_f("After using a new soap", "after I used a new soap"),
        ),
        "response": {"next_step": "discuss_at_visit", "questions": ["Is the rash spreading to other places?"]},
    },
]

# Urdu wording of the doctor's questions above, as the doctor approved them. English patients
# read the English.
QUESTION_TEXT = {
    "Is the rash spreading to other places?": {"ur": "کیا دانے جسم کی دوسری جگہوں پر پھیل رہے ہیں؟"},
}


# ---------------------------------------------------------------------------------------------
# A new guest patient's history (English; labeled as samples)
# ---------------------------------------------------------------------------------------------

GUEST_HISTORY: list[dict[str, Any]] = [
    {
        "shared_min": 2 * 24 * 60 + 30, "reviewed_after": 55, "max_pain": 5, "modes": ["text", "pictogram"],
        "original": "I have had a headache and felt very tired for three days",
        "taps": [_tap("head", "body"), _tap("pain-5", "pain"), _tap("2-3-days", "duration")],
        "content": _content(
            chief_complaint=_f("Headache", "a headache", "text"),
            location=_f("Head", "pictogram:head", "pictogram"),
            duration=_f("2-3 days", "pictogram:2-3-days", "pictogram"),
            severity=_f("5/10", "pictogram:pain-5", "pictogram"),
            associated_symptoms=[_f("Tiredness", "felt very tired", "text")],
        ),
        "response": {
            "next_step": "book_appointment",
            "questions": ["Are you drinking enough water?", "Do you sleep well at night?"],
        },
    },
    {
        "shared_min": 5 * 60, "max_pain": 4, "modes": ["text", "pictogram"],
        "original": "My lower back hurts when I bend down, it is better when I lie flat",
        "taps": [_tap("back", "body"), _tap("pain-4", "pain")],
        "content": _content(
            chief_complaint=_f("Lower back pain", "My lower back hurts", "text"),
            location=_f("Back", "pictogram:back", "pictogram"),
            severity=_f("4/10", "pictogram:pain-4", "pictogram"),
            aggravating_factors=[_f("Bending down", "when I bend down", "text")],
            relieving_factors=[_f("Lying flat", "better when I lie flat", "text")],
        ),
    },
]


# ---------------------------------------------------------------------------------------------
# Building rows
# ---------------------------------------------------------------------------------------------


def _iso(d: datetime) -> str:
    return d.isoformat()


def _summary_row(case: dict[str, Any], patient_id: str, language: str, now: datetime, structured_by: str) -> dict[str, Any]:
    shared = now - timedelta(minutes=case["shared_min"])
    created = shared - timedelta(minutes=6)
    confirmed = shared - timedelta(minutes=1)
    reviewed = None
    if case.get("reviewed_after") is not None:
        reviewed = min(shared + timedelta(minutes=case["reviewed_after"]), now - timedelta(minutes=1))
    content = case["content"]
    translated = case.get("translated")
    return {
        "patient_id": patient_id,
        "status": "reviewed" if reviewed else "shared",
        "patient_language": language,
        "inputs": {
            "original_text": case.get("original"),
            "translated_text": translated if translated else case.get("original"),
            "input_modes": case["modes"],
            "pictograms": case.get("taps") or [],
        },
        "draft_content": content,
        "confirmed_content": content,
        "localized": None,
        "structured_by": structured_by,
        "translation_by": "ai" if translated else "none",
        "item_confirmations": _confirmations(content),
        "urgent": bool(case.get("urgent")),
        "max_pain": case.get("max_pain"),
        "created_at": _iso(created),
        "confirmed_at": _iso(confirmed),
        "shared_at": _iso(shared),
        "reviewed_at": _iso(reviewed) if reviewed else None,
        "follow_up_of": None,
    }


def _response_row(case: dict[str, Any], summary: dict[str, Any], doctor_id: str | None, language: str) -> dict[str, Any]:
    r = case["response"]
    questions = [
        {
            "en": q,
            "text": QUESTION_TEXT.get(q, {}).get(language, q),
            "translation_by": "ai" if language in QUESTION_TEXT.get(q, {}) else "none",
        }
        for q in r["questions"]
    ]
    sent = summary["reviewed_at"] or summary["shared_at"]
    return {
        "summary_id": summary["id"],
        "patient_id": summary["patient_id"],
        "doctor_id": doctor_id,
        "next_step": r["next_step"],
        "questions": questions,
        "language": language,
        "sent_at": sent,
        "updated_at": sent,
    }


# ---------------------------------------------------------------------------------------------
# Demo doctor caseload
# ---------------------------------------------------------------------------------------------


def _email(key: str) -> str:
    return f"case-{key}@{EMAIL_DOMAIN}"


async def _case_patient_ids(db) -> dict[str, str]:
    """Patient key -> user id, creating any missing demo case account."""
    wanted = {_email(p["key"]): p for p in PATIENTS}
    if all(e in _case_ids for e in wanted):
        return {p["key"]: _case_ids[_email(p["key"])] for p in PATIENTS}

    page = 1
    while True:
        users = await db.auth.admin.list_users(page=page, per_page=1000)
        for u in users or []:
            if (u.email or "").lower() in wanted:
                _case_ids[u.email.lower()] = u.id
        if not users or len(users) < 1000:
            break
        page += 1

    created_now: set[str] = set()
    for email, p in wanted.items():
        if email in _case_ids:
            continue
        created_now.add(email)
        created = await db.auth.admin.create_user(
            {
                "email": email,
                "password": secrets.token_urlsafe(24),  # never shared; nobody signs in as a case
                "email_confirm": True,
                "app_metadata": {CASE_FLAG: True},
            }
        )
        _case_ids[email] = created.user.id

    for p in PATIENTS:
        if _email(p["key"]) not in created_now:
            continue
        uid = _case_ids[_email(p["key"])]
        await (
            db.table("profiles")
            .update(
                {
                    "display_name": p["name"],
                    "role": "patient",
                    "communication_needs": p["needs"],
                    "preferences": {"language": p["language"], "preferred_mode": p["mode"]},
                }
            )
            .eq("id", uid)
            .execute()
        )
    return {p["key"]: _case_ids[_email(p["key"])] for p in PATIENTS}


async def _state(db, patient_ids: list[str]) -> str:
    """'missing' (not every case is there), 'stale' (older than REFRESH_MINUTES) or 'fresh'."""
    res = await (
        db.table("summaries")
        .select("id, created_at")
        .in_("patient_id", patient_ids)
        .in_("status", ["shared", "reviewed"])
        .execute()
    )
    rows = res.data or []
    if len(rows) < len(CASES):
        return "missing"
    newest = max(datetime.fromisoformat(r["created_at"]) for r in rows)
    return "stale" if datetime.now(timezone.utc) - newest > timedelta(minutes=REFRESH_MINUTES) else "fresh"


async def _rebuild(db, doctor_id: str, ids: dict[str, str]) -> None:
    patient_ids = list(ids.values())
    now = datetime.now(timezone.utc)
    lang = {p["key"]: p["language"] for p in PATIENTS}
    rows: dict[str, dict[str, Any]] = {}
    for case in CASES:
        row = _summary_row(case, ids[case["patient"]], lang[case["patient"]], now, case["by"])
        row["id"] = str(uuid.uuid4())  # known up front, so a follow-up can point at its parent
        row["reviewed_by"] = doctor_id if row["reviewed_at"] else None
        rows[case["id"]] = row
    for case in CASES:
        if case.get("answers"):
            rows[case["id"]]["follow_up_of"] = rows[case["answers"]]["id"]
    # Parents before follow-ups (the foreign key is checked per row).
    ordered = sorted(rows.values(), key=lambda r: r["follow_up_of"] is not None)
    responses = [
        _response_row(c, rows[c["id"]], doctor_id, lang[c["patient"]]) for c in CASES if c.get("response")
    ]
    notes = [
        {"summary_id": rows[c["id"]]["id"], "doctor_id": doctor_id, "note": c["note"], "updated_at": rows[c["id"]]["reviewed_at"]}
        for c in CASES
        if c.get("note")
    ]

    # Responses, notes and events cascade with the summaries.
    await db.table("summaries").delete().in_("patient_id", patient_ids).execute()
    await (
        db.table("care_assignments")
        .upsert([{"doctor_id": doctor_id, "patient_id": pid} for pid in patient_ids], ignore_duplicates=True)
        .execute()
    )
    await db.table("summaries").insert(ordered).execute()
    if responses:
        await db.table("doctor_responses").insert(responses).execute()
    if notes:
        await db.table("doctor_notes").insert(notes).execute()
    log.info("demo caseload rebuilt summaries=%d", len(rows))


async def ensure_demo_caseload(doctor_id: str) -> None:
    """Give the demo doctor a full, fresh-looking queue. A missing caseload is built before the
    judge signs in; a stale one is rebuilt in the background so sign-in stays fast. Never raises:
    a failure here must not stop anyone signing in."""
    global _last_check
    if time.monotonic() - _last_check < _CHECK_EVERY_SECONDS:
        return
    async with _lock:
        if time.monotonic() - _last_check < _CHECK_EVERY_SECONDS:
            return
        try:
            db = await get_db()
            ids = await _case_patient_ids(db)
            state = await _state(db, list(ids.values()))
            if state == "missing":
                await _rebuild(db, doctor_id, ids)
            elif state == "stale":
                task = asyncio.get_running_loop().create_task(_rebuild_quietly(db, doctor_id, ids))
                _background.add(task)
                task.add_done_callback(_background.discard)
            _last_check = time.monotonic()
        except Exception as e:  # noqa: BLE001
            log.warning("demo caseload failed type=%s detail=%s", type(e).__name__, str(e)[:200])


_background: set[asyncio.Task] = set()


async def _rebuild_quietly(db, doctor_id: str, ids: dict[str, str]) -> None:
    try:
        await _rebuild(db, doctor_id, ids)
    except Exception as e:  # noqa: BLE001
        log.warning("demo caseload refresh failed type=%s detail=%s", type(e).__name__, str(e)[:200])


# ---------------------------------------------------------------------------------------------
# Guest patient history
# ---------------------------------------------------------------------------------------------


async def seed_guest_history(patient_id: str, doctor_id: str | None) -> int:
    """Add the sample history to a guest patient who has none yet. Returns rows added."""
    db = await get_db()
    existing = await db.table("summaries").select("id").eq("patient_id", patient_id).limit(1).execute()
    if existing.data:
        return 0
    now = datetime.now(timezone.utc)
    added = 0
    for case in GUEST_HISTORY:
        row = _summary_row(case, patient_id, "en", now, "demo-sample")
        row["id"] = str(uuid.uuid4())
        if case.get("reviewed_after") is not None:
            row["reviewed_by"] = doctor_id
        # The patient's own view reads `localized`; in English that is the field values.
        s = StructuredSummary.model_validate(case["content"])
        row["localized"] = {k: _value(s, k) for k in field_keys(s)} | ({"overview": s.overview} if s.overview else {})
        await db.table("summaries").insert(row).execute()
        added += 1
        if case.get("response"):
            await db.table("doctor_responses").insert(_response_row(case, row, doctor_id, "en")).execute()
    return added


def _value(s: StructuredSummary, key: str) -> str:
    if "." in key:
        name, idx = key.split(".", 1)
        return getattr(s, name)[int(idx)].value
    return getattr(s, key).value
