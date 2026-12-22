"""Seed made-up demo data: Pakistani-named patients and doctors, care assignments, summaries in
every status, audit entries and contact messages, spread over the last 30 days.

Everything here is fictional. Emails use the reserved `.test` domain, so nothing can ever be sent
to a real inbox. Every seeded auth user carries `app_metadata.tacit_seed = true`, which is how
`--clean` finds and removes them (profiles, summaries and assignments cascade).

Usage, from backend/:
    uv run python -m scripts.seed_demo_data                   # add the data
    uv run python -m scripts.seed_demo_data --clean           # remove it
    SEED_PASSWORD=... uv run python -m scripts.seed_demo_data # choose the sign-in password

Without SEED_PASSWORD a random password is generated and printed once. Seeded accounts are real
accounts in your Supabase project, so don't reuse a password from anywhere else, and run --clean
before a public demo if you don't want them there.
"""

import argparse
import asyncio
import os
import random
import secrets
import sys
from datetime import datetime, timedelta, timezone
from typing import Any

import httpx

from app.config import get_settings
from app.db import get_db

EMAIL_DOMAIN = "tacit-demo.test"
SEED_FLAG = "tacit_seed"
rng = random.Random(2026)  # fixed seed: the same data every run
NOW = datetime.now(timezone.utc)


def ago(days: float, hours: float = 0) -> datetime:
    return NOW - timedelta(days=days, hours=hours)


def iso(d: datetime) -> str:
    return d.isoformat()


# ---------------------------------------------------------------------------
# People (all fictional)
# ---------------------------------------------------------------------------

DOCTORS = [
    # (display name, email local part, status)
    ("Dr. Ayesha Siddiqui", "ayesha.siddiqui", "approved"),
    ("Dr. Imran Qureshi", "imran.qureshi", "approved"),
    ("Dr. Fatima Malik", "fatima.malik", "approved"),
    ("Dr. Usman Chaudhry", "usman.chaudhry", "approved"),
    ("Dr. Sana Javed", "sana.javed", "approved"),
    ("Dr. Hamza Butt", "hamza.butt", "suspended"),
    ("Dr. Mehwish Raza", "mehwish.raza", "pending"),  # asked for doctor access, waiting for an admin
    ("Dr. Faisal Shah", "faisal.shah", "pending"),
]

PATIENTS = [
    # (display name, email local part, language, preferred mode, text size, high contrast, read aloud, needs)
    ("Ali R.", "ali.raza", "ur", "speech", "normal", False, True, "Prefers yes/no questions"),
    ("Zainab K.", "zainab.khan", "ur", "pictograms", "large", False, True, "Uses pictograms; Needs more time"),
    ("Bilal A.", "bilal.ahmed", "en", "text", "normal", False, False, None),
    ("Hira N.", "hira.noor", "ur", "speech", "normal", False, False, "Please write things down"),
    ("Kamran S.", "kamran.sheikh", "pa", "speech", "large", True, True, "Needs more time"),
    ("Nida F.", "nida.farooq", "ur", "text", "normal", False, False, None),
    ("Shahid M.", "shahid.mehmood", "ur", "pictograms", "xlarge", True, True, "Uses pictograms; Prefers yes/no questions"),
    ("Mariam I.", "mariam.iqbal", "en", "speech", "normal", False, False, None),
    ("Tariq J.", "tariq.jamil", "pa", "pictograms", "large", False, True, "Uses pictograms"),
    ("Sadia H.", "sadia.hussain", "ur", "speech", "normal", False, False, "Note: Hard of hearing in left ear"),
    ("Asad W.", "asad.waheed", "en", "text", "normal", False, False, None),
    ("Rabia T.", "rabia.tariq", "ur", "speech", "large", False, True, "Prefers yes/no questions"),
    ("Junaid Z.", "junaid.zafar", "ar", "text", "normal", False, False, None),
    ("Amna B.", "amna.baig", "ur", "pictograms", "normal", False, False, "Uses pictograms"),
    ("Omer F.", "omer.farooqi", "en", "speech", "normal", False, False, None),
    ("Saima Y.", "saima.yousaf", "ur", "text", "xlarge", True, False, "Needs more time; Note: Brings her son to help"),
    ("Waqas L.", "waqas.latif", "pa", "speech", "normal", False, True, None),
    ("Iqra M.", "iqra.mirza", "ur", "speech", "normal", False, False, None),
]

CONTACT_MESSAGES = [
    ("Ahmed Nawaz", "ahmed.nawaz", "demo", "Could we try TACIT at our community clinic in Lahore next month?"),
    ("Sara Hameed", "sara.hameed", "feedback", "The pictogram screen is very easy for my grandmother to use."),
    (None, "anon.visitor", "accessibility", "Please add a larger text option on the landing page too."),
    ("Usman Ghani", "usman.ghani", "general", "Is there a Sindhi version planned? Many of our patients speak it."),
]


# ---------------------------------------------------------------------------
# Symptom scenarios. Field evidence is copied from the English text, like a real structured run.
# ---------------------------------------------------------------------------


def f(value: str, evidence: str, source: str = "speech") -> dict[str, str]:
    return {"value": value, "evidence": evidence, "source": source}


SCENARIOS: list[dict[str, Any]] = [
    {
        "ur": "میرے سینے میں کل سے درد ہے، گہری سانس لینے سے بڑھ جاتا ہے",
        "en": "I have pain in my chest since yesterday, it gets worse when I breathe deeply",
        "content": {
            "chief_complaint": f("Chest pain", "pain in my chest"),
            "onset": f("Yesterday", "since yesterday"),
            "aggravating_factors": [f("Deep breathing", "worse when I breathe deeply")],
            "missing_information": ["Does the pain spread to the arm, jaw or back?"],
        },
        "localized": {"chief_complaint": "سینے میں درد", "onset": "کل سے", "aggravating_factors.0": "گہری سانس لینا"},
        "taps": ["pictogram:chest", "pictogram:pain-7"],
        "pain": 7,
    },
    {
        "ur": "تین دن سے بخار ہے اور سر میں بہت درد ہے",
        "en": "I have had a fever for three days and a bad headache",
        "content": {
            "chief_complaint": f("Fever", "fever"),
            "duration": f("3 days", "for three days"),
            "associated_symptoms": [f("Headache", "a bad headache")],
            "missing_information": ["How high was the temperature?"],
        },
        "localized": {"chief_complaint": "بخار", "duration": "3 دن", "associated_symptoms.0": "سر درد"},
        "taps": ["pictogram:fever", "pictogram:headache", "pictogram:2-3-days", "pictogram:pain-5"],
        "pain": 5,
    },
    {
        "ur": "پیٹ میں درد ہے، کھانے کے بعد الٹی آتی ہے",
        "en": "I have stomach pain, I vomit after eating",
        "content": {
            "chief_complaint": f("Stomach pain", "stomach pain"),
            "associated_symptoms": [f("Vomiting", "I vomit")],
            "aggravating_factors": [f("Eating", "after eating")],
            "missing_information": ["When did it start?"],
        },
        "localized": {"chief_complaint": "پیٹ میں درد", "associated_symptoms.0": "الٹی", "aggravating_factors.0": "کھانا"},
        "taps": ["pictogram:stomach", "pictogram:vomiting", "pictogram:pain-6"],
        "pain": 6,
    },
    {
        "ur": "ایک ہفتے سے کھانسی ہے اور سیڑھیاں چڑھتے ہوئے سانس پھول جاتی ہے",
        "en": "I have had a cough for a week and I get breathless climbing stairs",
        "content": {
            "chief_complaint": f("Cough", "a cough"),
            "duration": f("1 week", "for a week"),
            "associated_symptoms": [f("Breathlessness", "breathless")],
            "aggravating_factors": [f("Climbing stairs", "climbing stairs")],
        },
        "localized": {"chief_complaint": "کھانسی", "duration": "1 ہفتہ", "associated_symptoms.0": "سانس پھولنا", "aggravating_factors.0": "سیڑھیاں چڑھنا"},
        "taps": ["pictogram:cough", "pictogram:breathless", "pictogram:1-week"],
        "pain": 2,
    },
    {
        "ur": "کمر میں درد ہے جو صبح زیادہ ہوتا ہے، آرام کرنے سے بہتر ہو جاتا ہے",
        "en": "I have back pain that is worse in the morning, it gets better with rest",
        "content": {
            "chief_complaint": f("Back pain", "back pain"),
            "aggravating_factors": [f("Mornings", "worse in the morning")],
            "relieving_factors": [f("Rest", "better with rest")],
            "missing_information": ["How long has this been happening?"],
        },
        "localized": {"chief_complaint": "کمر درد", "aggravating_factors.0": "صبح", "relieving_factors.0": "آرام"},
        "taps": ["pictogram:back", "pictogram:pain-4"],
        "pain": 4,
    },
    {
        "ur": "آج صبح سے چکر آ رہے ہیں اور متلی ہو رہی ہے",
        "en": "I have been dizzy since this morning and I feel nauseous",
        "content": {
            "chief_complaint": f("Dizziness", "dizzy"),
            "onset": f("This morning", "since this morning"),
            "associated_symptoms": [f("Nausea", "nauseous")],
        },
        "localized": {"chief_complaint": "چکر", "onset": "آج صبح سے", "associated_symptoms.0": "متلی"},
        "taps": ["pictogram:dizziness", "pictogram:nausea", "pictogram:today"],
        "pain": 1,
    },
    {
        "ur": "دائیں گھٹنے میں سوجن اور درد ہے، چلنے سے بڑھتا ہے",
        "en": "My right knee is swollen and painful, it gets worse when I walk",
        "content": {
            "chief_complaint": f("Knee pain and swelling", "swollen and painful"),
            "location": f("Right knee", "right knee"),
            "aggravating_factors": [f("Walking", "worse when I walk")],
        },
        "localized": {"chief_complaint": "گھٹنے میں درد اور سوجن", "location": "دایاں گھٹنا", "aggravating_factors.0": "چلنا"},
        "taps": ["pictogram:right-knee", "pictogram:pain-6"],
        "pain": 6,
    },
    {
        "ur": "جسم پر خارش والے دانے نکل آئے ہیں، دو دن سے",
        "en": "I have an itchy rash on my body for two days",
        "content": {
            "chief_complaint": f("Itchy rash", "itchy rash"),
            "duration": f("2 days", "for two days"),
        },
        "localized": {"chief_complaint": "خارش والے دانے", "duration": "2 دن"},
        "taps": ["pictogram:rash", "pictogram:2-3-days"],
        "pain": 2,
    },
    {
        "ur": "بہت تھکاوٹ رہتی ہے اور ایک ہفتے سے زیادہ سے اسہال ہے",
        "en": "I feel very tired and I have had diarrhea for more than a week",
        "content": {
            "chief_complaint": f("Diarrhea", "diarrhea"),
            "duration": f("More than a week", "for more than a week"),
            "associated_symptoms": [f("Tiredness", "very tired")],
            "missing_information": ["Is there blood in the stool?"],
        },
        "localized": {"chief_complaint": "اسہال", "duration": "ایک ہفتے سے زیادہ", "associated_symptoms.0": "تھکاوٹ"},
        "taps": ["pictogram:diarrhea", "pictogram:tired", "pictogram:more-than-week"],
        "pain": 3,
    },
    {
        "ur": "گلے میں شدید درد ہے، نگلنے میں مشکل ہوتی ہے",
        "en": "I have a very sore throat, it is hard to swallow",
        "content": {
            "chief_complaint": f("Sore throat", "sore throat"),
            "aggravating_factors": [f("Swallowing", "hard to swallow")],
        },
        "localized": {"chief_complaint": "گلے میں درد", "aggravating_factors.0": "نگلنا"},
        "taps": ["pictogram:throat", "pictogram:pain-8"],
        "pain": 8,
    },
]

# Patient wording in languages other than Urdu. English patients type the English text directly.
OTHER_LANGUAGE_TEXT = {
    "pa": "ਮੈਨੂੰ ਕੁਝ ਦਿਨਾਂ ਤੋਂ ਠੀਕ ਨਹੀਂ ਲੱਗ ਰਿਹਾ",
    "ar": "أشعر بتوعك منذ بضعة أيام",
}

PICTOGRAM_CATEGORY = {
    "pain": "pain",
    "fever": "symptom", "headache": "symptom", "vomiting": "symptom", "cough": "symptom",
    "breathless": "symptom", "dizziness": "symptom", "nausea": "symptom", "rash": "symptom",
    "diarrhea": "symptom", "tired": "symptom",
    "today": "duration", "1-day": "duration", "2-3-days": "duration", "1-week": "duration",
    "more-than-week": "duration",
}


def tap(pid: str) -> dict[str, str]:
    name = pid.removeprefix("pictogram:")
    cat = "pain" if name.startswith("pain-") else PICTOGRAM_CATEGORY.get(name, "body")
    return {"id": pid, "category": cat}


def severity_field(pain: int) -> dict[str, str]:
    return f(f"{pain}/10", f"Pain {pain}/10", "pictogram")


def build_summary(patient: dict[str, Any], status: str, created: datetime, *, urgent: bool = False) -> dict[str, Any]:
    sc = rng.choice(SCENARIOS)
    lang = patient["language"]
    mode_roll = rng.random()
    if patient["mode"] == "pictograms" or mode_roll < 0.2:
        modes = ["pictogram"] if mode_roll < 0.1 else ["pictogram", "speech"]
    elif patient["mode"] == "text":
        modes = ["text", "pictogram"] if mode_roll < 0.6 else ["text"]
    else:
        modes = ["speech", "pictogram"] if mode_roll < 0.6 else ["speech"]

    uses_words = any(m in modes for m in ("speech", "text"))
    original = (sc["en"] if lang == "en" else sc["ur"] if lang == "ur" else OTHER_LANGUAGE_TEXT[lang]) if uses_words else None
    translated = sc["en"] if uses_words and lang != "en" else None
    taps = [tap(p) for p in sc["taps"]] if "pictogram" in modes else []

    content = {k: v for k, v in sc["content"].items()}
    if taps:
        content["severity"] = severity_field(sc["pain"])
    structured_by = (
        "pictograms-only" if not uses_words else rng.choice(["medgemma-space", "medgemma-space", "gemini-fallback", "medgemma-ollama"])
    )
    max_pain = sc["pain"] if taps else None
    localized = None
    if lang == "ur":
        localized = dict(sc["localized"])
        if taps:
            localized["severity"] = f"{sc['pain']}/10"

    row: dict[str, Any] = {
        "patient_id": patient["id"],
        "status": status,
        "patient_language": lang,
        "inputs": {"original_text": original, "translated_text": translated, "input_modes": modes, "pictograms": taps},
        "max_pain": max_pain,
        "urgent": urgent,
        "created_at": iso(created),
        "translation_by": ("ai" if translated else "none"),
    }
    if status == "draft":
        return row
    if status == "failed":
        return {**row, "failure_reason": "timeout"}
    row.update(draft_content=content, localized=localized, structured_by=structured_by)
    if status == "awaiting_confirmation":
        return row

    confirmed_at = created + timedelta(minutes=rng.randint(2, 9))
    keys = [k for k in ("chief_complaint", "location", "onset", "duration", "severity") if content.get(k)]
    for k in ("associated_symptoms", "aggravating_factors", "relieving_factors"):
        keys += [f"{k}.{i}" for i in range(len(content.get(k, [])))]
    row.update(
        confirmed_content=content,
        confirmed_at=iso(confirmed_at),
        item_confirmations={k: "correct" for k in keys},
    )
    if status == "confirmed":
        return row
    shared_at = confirmed_at + timedelta(minutes=1)
    row["shared_at"] = iso(shared_at)
    if status == "shared":
        return row
    reviewed_at = shared_at + timedelta(minutes=rng.randint(8, 240))
    if reviewed_at > NOW:
        reviewed_at = NOW - timedelta(minutes=1)
    row["reviewed_at"] = iso(reviewed_at)
    return row


# ---------------------------------------------------------------------------
# Supabase helpers
# ---------------------------------------------------------------------------


async def seeded_users(db) -> list[Any]:
    out, page = [], 1
    while True:
        users = await db.auth.admin.list_users(page=page, per_page=200)
        if not users:
            return out
        out += [u for u in users if (u.app_metadata or {}).get(SEED_FLAG)]
        if len(users) < 200:
            return out
        page += 1


async def clean(db) -> None:
    users = await seeded_users(db)
    ids = [u.id for u in users]
    if ids:
        await db.table("audit_log").delete().in_("actor_id", ids).execute()
        await db.table("audit_log").delete().in_("target_id", ids).execute()
    for u in users:
        await db.auth.admin.delete_user(u.id)  # profile, summaries, assignments cascade
    await db.table("contact_messages").delete().like("email", f"%@{EMAIL_DOMAIN}").execute()
    print(f"Removed {len(users)} seeded accounts and their data.")


async def create_account(db, email: str, password: str) -> str:
    res = await db.auth.admin.create_user(
        {"email": email, "password": password, "email_confirm": True, "app_metadata": {SEED_FLAG: True}}
    )
    return res.user.id


async def seed(db, password: str) -> None:
    if await seeded_users(db):
        sys.exit("Seed data already exists. Run with --clean first, then seed again.")

    admin = await db.table("profiles").select("id").eq("role", "admin").limit(1).execute()
    admin_id = admin.data[0]["id"] if admin.data else None
    audit_rows: list[dict[str, Any]] = []

    # Doctors
    doctors: list[dict[str, Any]] = []
    for i, (name, local, state) in enumerate(DOCTORS):
        uid = await create_account(db, f"{local}@{EMAIL_DOMAIN}", password)
        joined = ago(rng.uniform(18, 29))
        values: dict[str, Any] = {"display_name": name, "created_at": iso(joined)}
        if state == "pending":
            values.update(role="patient", requested_role="doctor", approved=False)
        else:
            values.update(role="doctor", approved=True, requested_role=None, suspended=state == "suspended")
            if admin_id:
                audit_rows.append({"actor_id": admin_id, "action": "doctor.approve", "target_id": uid, "created_at": iso(joined + timedelta(hours=3))})
            if state == "suspended" and admin_id:
                audit_rows.append({"actor_id": admin_id, "action": "user.suspend", "target_id": uid, "created_at": iso(ago(4))})
        await db.table("profiles").update(values).eq("id", uid).execute()
        if state == "suspended":
            await db.auth.admin.update_user_by_id(uid, {"ban_duration": "876000h"})
        doctors.append({"id": uid, "name": name, "state": state})
    active_doctors = [d for d in doctors if d["state"] == "approved"]

    # Patients, each assigned to one or two approved doctors
    patients: list[dict[str, Any]] = []
    for name, local, lang, mode, size, contrast, read_aloud, needs in PATIENTS:
        uid = await create_account(db, f"{local}@{EMAIL_DOMAIN}", password)
        joined = ago(rng.uniform(0.5, 28))
        await db.table("profiles").update(
            {
                "display_name": name,
                "created_at": iso(joined),
                "preferences": {"preferred_mode": mode, "language": lang, "text_size": size, "high_contrast": contrast, "read_aloud": read_aloud},
                "communication_needs": needs,
            }
        ).eq("id", uid).execute()
        mine = rng.sample(active_doctors, k=rng.choice([1, 1, 2]))
        rows = [{"doctor_id": d["id"], "patient_id": uid, "created_at": iso(joined + timedelta(hours=1))} for d in mine]
        await db.table("care_assignments").insert(rows).execute()
        if admin_id:
            audit_rows += [{"actor_id": admin_id, "action": "assignment.add", "target_id": uid, "created_at": r["created_at"]} for r in rows]
        patients.append({"id": uid, "name": name, "language": lang, "mode": mode, "joined": joined, "doctors": mine})

    # Two patients without a doctor yet, so "patients without a doctor" isn't zero.
    for name, local, lang in [("Danish Q.", "danish.qadir", "ur"), ("Areeba S.", "areeba.saleem", "en")]:
        uid = await create_account(db, f"{local}@{EMAIL_DOMAIN}", password)
        await db.table("profiles").update(
            {"display_name": name, "created_at": iso(ago(rng.uniform(0.2, 2))), "preferences": {"language": lang}}
        ).eq("id", uid).execute()

    # Summaries: mostly reviewed, some waiting in the queue (a few urgent), some still with the patient.
    summaries: list[dict[str, Any]] = []
    for p in patients:
        age_days = (NOW - p["joined"]).total_seconds() / 86400
        for _ in range(rng.randint(2, 5)):
            created = NOW - timedelta(days=rng.uniform(0.05, max(0.1, age_days - 0.05)))
            fresh = (NOW - created) < timedelta(days=2)
            roll = rng.random()
            if fresh and roll < 0.45:
                status = "shared"
            elif roll < 0.07:
                status = "draft"
            elif roll < 0.12:
                status = "failed"
            elif roll < 0.2:
                status = "awaiting_confirmation"
            elif roll < 0.24:
                status = "confirmed"
            elif roll < 0.32:
                status = "shared"
            else:
                status = "reviewed"
            row = build_summary(p, status, created, urgent=status in ("shared", "reviewed") and rng.random() < 0.15)
            if status == "reviewed":
                row["reviewed_by"] = p["doctors"][0]["id"]
            summaries.append({**row, "_doctors": p["doctors"]})

    # PostgREST bulk inserts use one column list for every row, so give each row the same keys.
    defaults = {
        "draft_content": None, "confirmed_content": None, "confirmed_at": None, "localized": None,
        "structured_by": None, "item_confirmations": {}, "shared_at": None, "reviewed_at": None,
        "reviewed_by": None, "failure_reason": None,
    }
    for i in range(0, len(summaries), 50):
        batch = summaries[i : i + 50]
        rows = [{**defaults, **{k: v for k, v in s.items() if k != "_doctors"}} for s in batch]
        res = await db.table("summaries").insert(rows).execute()
        for s, saved in zip(batch, res.data):
            if s["status"] == "reviewed":
                doc = s["_doctors"][0]
                audit_rows.append({"actor_id": doc["id"], "action": "summary.view", "summary_id": saved["id"], "target_id": s["patient_id"], "created_at": s["reviewed_at"]})
                audit_rows.append({"actor_id": doc["id"], "action": "summary.review", "summary_id": saved["id"], "target_id": s["patient_id"], "created_at": s["reviewed_at"]})

    # A few guest sessions (anonymous users) so the guest numbers aren't zero. Anonymous users can
    # only be created through the public sign-up endpoint, so call it directly (not through `db`,
    # whose secret-key session must stay untouched).
    cfg = get_settings()
    guests = 0
    async with httpx.AsyncClient(timeout=15) as http:
        for _ in range(4):
            r = await http.post(
                f"{cfg.supabase_url}/auth/v1/signup",
                json={},
                headers={"apikey": cfg.supabase_publishable_key, "Content-Type": "application/json"},
            )
            if r.status_code != 200:
                print(f"Guest sign-up skipped (status {r.status_code}). Is anonymous sign-in enabled?")
                break
            uid = r.json()["user"]["id"]
            await db.auth.admin.update_user_by_id(uid, {"app_metadata": {SEED_FLAG: True}})
            await db.table("profiles").update({"created_at": iso(ago(rng.uniform(0, 10)))}).eq("id", uid).execute()
            guests += 1

    if audit_rows:
        for i in range(0, len(audit_rows), 200):
            await db.table("audit_log").insert(audit_rows[i : i + 200]).execute()

    for name, local, topic, message in CONTACT_MESSAGES:
        await db.table("contact_messages").insert(
            {"name": name, "email": f"{local}@{EMAIL_DOMAIN}", "topic": topic, "message": message, "created_at": iso(ago(rng.uniform(0, 20)))}
        ).execute()

    by_status: dict[str, int] = {}
    for s in summaries:
        by_status[s["status"]] = by_status.get(s["status"], 0) + 1
    print(f"Doctors: {len(active_doctors)} approved, 1 suspended, 2 waiting for approval")
    print(f"Patients: {len(patients) + 2} (2 without a doctor), guests: {guests}")
    print(f"Summaries: {len(summaries)} {by_status}")
    print(f"Audit entries: {len(audit_rows)}, contact messages: {len(CONTACT_MESSAGES)}")
    if not admin_id:
        print("No admin account found, so approvals and assignments have no audit entries.")


async def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--clean", action="store_true", help="remove all seeded data")
    args = ap.parse_args()
    db = await get_db()
    if args.clean:
        await clean(db)
        return
    password = os.environ.get("SEED_PASSWORD") or secrets.token_urlsafe(12)
    await seed(db, password)
    print(f"\nSign in as any seeded user with email <name>@{EMAIL_DOMAIN}, for example")
    print(f"  doctor:  {DOCTORS[0][1]}@{EMAIL_DOMAIN}")
    print(f"  patient: {PATIENTS[0][1]}@{EMAIL_DOMAIN}")
    if not os.environ.get("SEED_PASSWORD"):
        print(f"  password (shown once): {password}")


if __name__ == "__main__":
    asyncio.run(main())
