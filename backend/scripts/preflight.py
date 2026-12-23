"""Pre-pitch check: run it 10-15 minutes before presenting.

    cd backend && uv run python -m scripts.preflight                 # the deployed API
    cd backend && uv run python -m scripts.preflight --api http://localhost:8000

It uses the app the way a judge would and checks each AI provider on its own:

  1. wakes the API (Render's free plan sleeps) and checks it reaches Supabase;
  2. refreshes the demo doctor's queue, signs in as the demo doctor and counts the queue;
  3. signs in as a fresh guest patient, sends a sentence and waits for the AI summary;
  4. calls Gemini (each model), GPT-OSS on Groq, Groq Whisper and the MedGemma Space directly.

The guest account it creates is deleted at the end, with everything it wrote. Needs backend/.env
(the same keys as the deployed API). Exit code 0 means every must-have check passed.
"""

import argparse
import asyncio
import io
import time
import wave

import httpx

from app.config import get_settings

DEFAULT_API = "https://tacit-api-r9op.onrender.com"
SENTENCE = "I have had a bad headache for two days and I feel sick when I look at bright light."

results: list[tuple[str, str, str]] = []  # (status, check, detail)


def report(status: str, check: str, detail: str = "") -> None:
    results.append((status, check, detail))
    mark = {"PASS": "\033[32mPASS\033[0m", "WARN": "\033[33mWARN\033[0m", "FAIL": "\033[31mFAIL\033[0m"}[status]
    print(f"  {mark}  {check}{'  ' + detail if detail else ''}", flush=True)


async def timed(coro):
    start = time.monotonic()
    out = await coro
    return out, time.monotonic() - start


async def check_api(c: httpx.AsyncClient, api: str) -> bool:
    print("\nAPI")
    try:
        r, secs = await timed(c.get(f"{api}/health", timeout=120))
        r.raise_for_status()
        report("PASS" if secs < 5 else "WARN", "API awake", f"{secs:.1f}s" + ("  (was asleep: keep-warm not running?)" if secs >= 5 else ""))
    except Exception as e:  # noqa: BLE001
        report("FAIL", "API awake", f"{type(e).__name__}: {e}")
        return False
    r = await c.get(f"{api}/health/supabase", timeout=30)
    report("PASS" if r.status_code == 200 and r.json().get("supabase") == "ok" else "FAIL", "API reaches Supabase", r.text[:120])
    return True


async def check_doctor(c: httpx.AsyncClient, api: str) -> None:
    print("\nDemo doctor")
    s = get_settings()
    r = await c.post(f"{api}/demo/warm", timeout=60)
    report("PASS" if r.status_code == 200 else "WARN", "Demo queue refreshed", f"HTTP {r.status_code}")
    r, secs = await timed(c.post(f"{api}/demo/doctor-session", timeout=60))
    if r.status_code != 200:
        report("FAIL", "Try as doctor", f"HTTP {r.status_code} {r.text[:120]}")
        return
    v = await c.post(
        f"{s.supabase_url}/auth/v1/verify",
        headers={"apikey": s.supabase_publishable_key},
        json={"type": r.json()["type"], "token_hash": r.json()["token_hash"]},
    )
    token = v.json().get("access_token") if v.status_code == 200 else None
    if not token:
        report("FAIL", "Try as doctor", f"sign-in HTTP {v.status_code}")
        return
    report("PASS" if secs < 8 else "WARN", "Try as doctor", f"{secs:.1f}s")
    q = await c.post(
        f"{s.supabase_url}/rest/v1/rpc/doctor_summary_list",
        headers={"apikey": s.supabase_publishable_key, "Authorization": f"Bearer {token}"},
        json={},
    )
    rows = q.json() if q.status_code == 200 else []
    new = sum(1 for x in rows if x.get("status") == "shared")
    flagged = sum(1 for x in rows if x.get("flagged") and x.get("status") == "shared")
    report("PASS" if new >= 6 and flagged >= 3 else "FAIL", "Doctor queue has data", f"{len(rows)} summaries, {new} new, {flagged} need attention")


async def check_patient(c: httpx.AsyncClient, api: str) -> None:
    print("\nGuest patient")
    s = get_settings()
    r = await c.post(f"{s.supabase_url}/auth/v1/signup", headers={"apikey": s.supabase_publishable_key}, json={})
    if r.status_code != 200:
        report("FAIL", "Try as patient", f"anonymous sign-in HTTP {r.status_code} (is it enabled in Supabase?)")
        return
    token, user_id = r.json()["access_token"], r.json()["user"]["id"]
    auth = {"Authorization": f"Bearer {token}"}
    try:
        report("PASS", "Try as patient")
        r = await c.post(
            f"{api}/summaries",
            headers=auth,
            json={"patient_language": "en", "original_text": SENTENCE, "translated_text": SENTENCE, "input_modes": ["text"], "pictograms": []},
        )
        if r.status_code not in (200, 201):
            report("FAIL", "Create summary", f"HTTP {r.status_code} {r.text[:120]}")
            return
        sid = r.json()["id"]
        start = time.monotonic()
        r = await c.post(f"{api}/summaries/{sid}/structure", headers=auth, timeout=30)
        if r.status_code not in (200, 202):
            report("FAIL", "AI summary", f"HTTP {r.status_code} {r.text[:120]}")
            return
        row = {}
        while time.monotonic() - start < 90:
            q = await c.get(
                f"{s.supabase_url}/rest/v1/summaries",
                params={"id": f"eq.{sid}", "select": "status,structured_by,draft_content"},
                headers={"apikey": s.supabase_publishable_key, **auth},
            )
            row = (q.json() or [{}])[0]
            if row.get("status") in ("awaiting_confirmation", "failed"):
                break
            await asyncio.sleep(1.5)
        secs = time.monotonic() - start
        by = row.get("structured_by")
        complaint = ((row.get("draft_content") or {}).get("chief_complaint") or {}).get("value")
        if row.get("status") != "awaiting_confirmation" or not complaint:
            report("FAIL", "AI summary", f"status={row.get('status')} by={by} after {secs:.0f}s")
        elif by in ("demo-sample", "pictograms-only"):
            report("FAIL", "AI summary", f"no AI answered (by={by})")
        else:
            report("PASS" if secs < 20 else "WARN", "AI summary", f"'{complaint}' by {by} in {secs:.1f}s")
    finally:
        try:
            from app.db import get_db

            db = await get_db()
            await db.auth.admin.delete_user(user_id)  # profile and summaries cascade
        except Exception as e:  # noqa: BLE001
            print(f"  (could not delete the test guest {user_id}: {type(e).__name__})")


def _silence_wav() -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(16000)
        w.writeframes(b"\x00\x00" * 16000)
    return buf.getvalue()


async def check_providers() -> None:
    print("\nAI providers (called directly)")
    from google.genai import types

    from app.services import structure, translate
    from app.services.groq_llm import groq_chat, groq_llm_enabled

    s = get_settings()
    client = translate.get_gemini_client(s.gemini_api_key) if s.gemini_api_key else None
    gemini_ok = 0
    for model in translate._gemini_models() if client else []:
        try:
            r, secs = await timed(
                asyncio.wait_for(
                    client.aio.models.generate_content(
                        model=model,
                        contents='Return ["ok"]',
                        config=types.GenerateContentConfig(
                            temperature=0, response_mime_type="application/json", response_json_schema={"type": "array", "items": {"type": "string"}}
                        ),
                    ),
                    20,
                )
            )
            gemini_ok += 1
            report("PASS", f"Gemini {model}", f"{secs:.1f}s")
        except Exception as e:  # noqa: BLE001
            quota = translate._is_quota_error(e)
            report("WARN", f"Gemini {model}", "out of quota right now" if quota else f"{type(e).__name__}: {str(e)[:100]}")
    if groq_llm_enabled():
        try:
            out, secs = await timed(asyncio.wait_for(groq_chat('Return {"ok": true}'), 20))
            report("PASS", f"GPT-OSS on Groq ({s.groq_llm_model})", f"{secs:.1f}s")
        except Exception as e:  # noqa: BLE001
            report("WARN" if gemini_ok else "FAIL", "GPT-OSS on Groq", f"{type(e).__name__}: {str(e)[:100]}")
    if s.groq_api_key:
        import groq

        try:
            async with groq.AsyncGroq(api_key=s.groq_api_key, max_retries=0) as g:
                _, secs = await timed(
                    g.audio.transcriptions.create(model=s.groq_whisper_model, file=("a.wav", _silence_wav()), timeout=20)
                )
            report("PASS", "Groq Whisper (speech)", f"{secs:.1f}s")
        except Exception as e:  # noqa: BLE001
            report("WARN", "Groq Whisper (speech)", f"{type(e).__name__}: browser speech recognition is the fallback")
    if s.medgemma_space_url:
        try:
            _, secs = await timed(asyncio.wait_for(structure._call_space('Return {"ok": true}'), 60))
            report("PASS", "MedGemma Space", f"{secs:.1f}s")
        except structure.SpaceQuotaExceeded:
            report("WARN", "MedGemma Space", "GPU quota used up today: Gemini / GPT-OSS structure instead (labeled)")
        except Exception as e:  # noqa: BLE001
            report("WARN", "MedGemma Space", f"{type(e).__name__}: Gemini / GPT-OSS structure instead (labeled)")


async def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--api", default=DEFAULT_API)
    api = ap.parse_args().api.rstrip("/")
    print(f"TACIT preflight against {api}")
    async with httpx.AsyncClient(timeout=60) as c:
        if await check_api(c, api):
            await check_doctor(c, api)
            await check_patient(c, api)
    await check_providers()
    fails = [r for r in results if r[0] == "FAIL"]
    warns = [r for r in results if r[0] == "WARN"]
    print(f"\n{len(results) - len(fails) - len(warns)} passed, {len(warns)} warnings, {len(fails)} failed")
    print("READY FOR THE PITCH" if not fails else "NOT READY: fix the FAIL lines above")
    return 1 if fails else 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
