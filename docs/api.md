# TACIT: Architecture and API contract

This is the contract between the Next.js frontend, the FastAPI backend, and Supabase. Change it here first if a route or field changes.

## How the pieces connect

```
Next.js (Vercel) ──reads + live updates──▶ Supabase (Postgres + Auth + Realtime)
        │                                           ▲   RLS limits what each user can read
        └──writes + AI calls (Bearer token)──▶ FastAPI (Render) ──secret key──┘
                                                    ├─▶ Groq Whisper
                                                    ├─▶ Gemini (translation, fallback structuring)
                                                    └─▶ MedGemma (HF Space, then Ollama laptop)
```

- **Reads go straight to Supabase.** The frontend uses supabase-js with the publishable key. RLS decides what each user sees. Realtime works the same way.
- **All writes go through FastAPI.** Browsers have no insert, update, or delete grants on any table, so a browser can't change a status or fake a confirmation.
- **FastAPI checks every request.** It verifies the Supabase access token (JWKS, falling back to `GET /auth/v1/user`), loads the caller's profile, and checks role and ownership in code. It must, because its secret key bypasses RLS.
- **Roles live in `public.profiles.role`**, never in `user_metadata`, which users can edit.

Schema and RLS: `supabase/migrations/*_init_schema.sql`.

## Environment variables

Frontend (`frontend/.env.local`):

| Name | Notes |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public by design |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key, public by design. RLS protects data. |
| `NEXT_PUBLIC_API_URL` | FastAPI base URL, e.g. `http://localhost:8000` |

Backend (`backend/.env`, Render environment settings): see `backend/.env.example`. The Supabase secret key, Groq, Gemini, and Hugging Face tokens exist only here.

## Auth

Every FastAPI route except `GET /health` requires `Authorization: Bearer <supabase access token>`. Get it with `supabase.auth.getSession()` in the frontend.

The demo uses Supabase anonymous sign-in or email and password, with a display name only. "Confirm email" is turned off, so sign-up and sign-in send no email and never hit Supabase's email limit. No real name, date of birth, or health ID.

Errors use FastAPI's shape: `{ "detail": "message" }`. Status codes: 401 bad token, 403 wrong role or not owner, 404, 409 wrong state, 413 too large, 422 validation, 429 rate limited.

## Data shapes

### Evidence field

```ts
type Source = "speech" | "text" | "pictogram" | "patient_edit";
type Field = { value: string; evidence: string; source: Source };
```

`evidence` is the patient's exact words (substring of `original_text` or `translated_text`) or a pictogram id they tapped (`pictogram:chest`). The backend drops any field whose evidence is empty or can't be found in the input. That is how "no invented symptoms" is enforced in code.

### Structured summary (`summaries.draft_content` and `confirmed_content`)

```json
{
  "chief_complaint": { "value": "Chest pain", "evidence": "pain in my chest", "source": "speech" },
  "location": { "value": "Chest", "evidence": "pictogram:chest", "source": "pictogram" },
  "onset": { "value": "Yesterday", "evidence": "since yesterday", "source": "speech" },
  "duration": null,
  "severity": { "value": "7/10", "evidence": "pictogram:pain-7", "source": "pictogram" },
  "associated_symptoms": [],
  "aggravating_factors": [{ "value": "Deep breathing", "evidence": "worse when I breathe deeply", "source": "speech" }],
  "relieving_factors": [],
  "missing_information": ["Does the pain spread to the arm, jaw or back?"],
  "overview": "The patient reports chest pain since yesterday, worse with deep breathing. Not yet known: how long it has lasted."
}
```

Single fields can be `null`. List fields are arrays of `Field`. There is no diagnosis field.

`overview` is 2 or 3 plain sentences for the doctor, written by the model in the same structuring call. Code keeps it only if it gives no advice, names no condition the patient didn't use, and at least 85% of its content words come from the patient's words, the checked fields or a short list of reporting words ("reports", "not yet known", ...). Otherwise, and whenever the patient edits or removes an item (edit or share), it is rebuilt from the remaining fields only. `localized.overview` holds the patient-language version shown on the review and confirmation screens. It is not a separately confirmed item: the patient confirms the items it is built from.

Severity must be a level (a number or a word such as "mild" or "very bad"); a misfiled symptom such as "Tired" is dropped.

Field keys used for confirmation and editing: `chief_complaint`, `location`, `onset`, `duration`, `severity`, and `associated_symptoms.0`, `aggravating_factors.1`, and so on for list items.

### Summary row (as read from Supabase `public.summaries`)

One table, with a status flow and two content snapshots:

```
draft -> processing -> awaiting_confirmation -> confirmed -> shared -> reviewed
processing -> failed -> processing (retry)
```

A database trigger refuses any other status change. `confirmed_content` exists exactly when the status is `confirmed`, `shared` or `reviewed`. Editing a `confirmed` row clears the snapshot and moves it back to `awaiting_confirmation`. Shared and reviewed rows can't change, and their `draft_content` must equal `confirmed_content`. Doctors have **no** RLS read access to `summaries`; see "Doctor lists" below.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | |
| `patient_id` | uuid | |
| `status` | see flow above | |
| `patient_language` | text | ISO code, e.g. `ur`, `en` |
| `inputs` | `{ original_text, translated_text, input_modes, pictograms: PictogramTap[] }` | The patient's own words (original and English) and exact taps |
| `draft_content` | Structured summary \| null | What the patient is reviewing. Patient only. |
| `confirmed_content` | Structured summary \| null | The snapshot the patient approved. The only content doctors get. |
| `localized` | `{ [fieldKey]: string }` \| null | Field values in the patient's language. Patient only. |
| `structured_by` | text | `medgemma-space`, `medgemma-ollama`, `gemini-fallback`, `demo-sample`, `pictograms-only` |
| `translation_by` | `'ai' \| 'none' \| 'demo-sample'` | |
| `item_confirmations` | `{ [fieldKey]: 'correct' }` | Set at share time |
| `failure_reason` | `'no_details' \| 'error' \| 'timeout'` \| null | When `status = 'failed'` |
| `urgent` | boolean | |
| `max_pain` | 0 to 10 \| null | |
| `flagged` | boolean | Generated: `urgent or max_pain >= 7` |
| `confirmed_at`, `shared_at`, `reviewed_at`, `created_at`, `updated_at` | timestamptz | |
| `reviewed_by` | uuid \| null | Doctor who marked it reviewed |

### Doctor lists (`public.doctor_summary_list`)

Doctors never read `summaries` directly, so no summary content reaches a doctor's browser without an audit entry. The queue, patient list and patient history call:

```ts
supabase.rpc("doctor_summary_list", { p_patient_id: string | null, p_limit: number /* 1-500, default 200 */ })
```

It returns `shared` and `reviewed` rows of patients assigned to the signed-in, approved, active doctor, ordered new first, then flagged, then newest. Columns: `id`, `patient_id`, `status`, `patient_language`, `structured_by`, `translation_by`, `urgent`, `max_pain`, `flagged`, `confirmed_at`, `shared_at`, `reviewed_at`, `created_at`, `input_modes` (text[]) and `chief_complaint` (the confirmed label only, e.g. "Chest pain", as a triage exception). No patient words, evidence, drafts or translations. Full content only comes from `GET /doctor/summaries/{id}`, which is audited. Live updates use `summary_events` (id and status only).

```ts
type PictogramTap = { id: string; category: "body" | "pain" | "symptom" | "duration" };
```

### Profile row (`public.profiles`)

`id`, `display_name`, `role` (`patient | doctor | admin`), `requested_role` (`doctor | null`), `approved`, `suspended`, `preferences`, `communication_needs`, `created_at`.

```ts
type Preferences = {
  preferred_mode?: "speech" | "text" | "pictograms";
  language?: string;          // ISO code
  text_size?: "normal" | "large" | "xlarge";
  high_contrast?: boolean;
  read_aloud?: boolean;
};
```

## FastAPI routes

### Demo (guest access)

**`POST /demo/doctor-session`** (no auth, 10 per minute per IP) → `{ "token_hash": string, "type": "magiclink" }`. Creates the shared demo doctor on first use (and assigns existing guest patients to it), then returns a one-time token from the Supabase admin API. No email is sent. The browser signs in with `supabase.auth.verifyOtp({ token_hash, type })`. Disabled when `DEMO_MODE=false`.

"Try as patient" is `supabase.auth.signInAnonymously()`. A database trigger assigns every new guest patient to the demo doctor, so all judges share one queue.

### Contact (landing page)

**`POST /contact`** (no auth, 5 per 10 minutes per IP) JSON: `{ "name"?: string (≤80), "email": string, "topic": "general" | "demo" | "feedback" | "accessibility", "message": string (10–2000), "website"?: string }` → 201 `{ "ok": true }`. Stored in `public.contact_messages` (backend writes only; admins can read). `website` is a honeypot: when filled, the request is accepted and dropped. The message and email are never logged. The form asks people not to include health details.

### Health

`GET /health` → `{ "status": "ok" }`. No auth. Also used to keep the Render instance warm.

### AI (stateless, rate-limited per user and IP)

**`POST /ai/transcribe`** multipart: `audio` (file, max 10 MB), optional `language`.
→ `{ "text": string, "language": string | null, "source": "groq" | "demo-sample", "segments": [{ "text": string, "unsure": boolean }], "used_vocabulary": boolean }`
Audio is never stored or logged. `segments` are parts of the transcript that Whisper itself scored as unsure (low average log-probability, likely noise, or looping text), so the patient can be asked to check those words. For patients, their learned vocabulary (below) is passed to Whisper as a hint; `used_vocabulary` says whether it was.

**`POST /ai/corrections`** JSON: `{ "language": "ur", "heard": "<what Whisper returned>", "said": "<what the patient corrected it to>" }` → `{ "learned": number }`. Patients only. Stores the short changed phrases as (heard → said) pairs in `public.vocabulary`, counting repeats, so their most-used words improve later transcriptions. Full rewrites (under 35% similar) teach nothing. Patients can read their own vocabulary from Supabase; doctors and admins can't.

**`POST /ai/translate`** JSON: `{ "texts": string[], "source_language": string, "target_language": string }` (max 50 items, 2,000 chars each).
→ `{ "texts": string[], "translation_by": "ai" | "none" | "demo-sample" }`
If translation fails, the input texts come back unchanged with `translation_by: "none"`.

### Me

**`GET /me`** → profile row.

**`PATCH /me`** JSON: `{ "display_name"?, "preferences"?, "communication_needs"? }` → profile row.

**`POST /me/request-doctor`** → profile row with `requested_role: "doctor"`. An admin must approve it.

### Summaries (patient-owned writes)

**`POST /summaries`** JSON:
```json
{
  "patient_language": "ur",
  "original_text": "...",
  "translated_text": "...",
  "input_modes": ["speech", "pictogram"],
  "pictograms": [{ "id": "pictogram:chest", "category": "body" }]
}
```
→ summary row (`status: "draft"`). Patient only.

**`POST /summaries/{id}/structure`** → **202** with the row in `status: "processing"`. The AI work runs in the background (an idle MedGemma Space can take 30–60 s to start). When it finishes, the row becomes `awaiting_confirmation` with `draft_content`, `structured_by`, `max_pain` and `localized`, or `failed` with `failure_reason`. The phone follows the change through Realtime. Allowed from `draft`, `failed` or `awaiting_confirmation` (re-run). A `processing` row older than 3 minutes counts as stuck and can be retried. Runs MedGemma Space, then Ollama, then Gemini, then the cached demo sample. Pictogram taps fill fields directly with no AI. Rate-limited separately from the `/ai/*` routes: 4 per minute and 40 per day per user and per IP (`STRUCTURE_RATE_LIMIT_PER_MINUTE`, `STRUCTURE_RATE_LIMIT_PER_DAY`), because it is the most expensive call.

**`PATCH /summaries/{id}/fields`** JSON: `{ "edits": [{ "key": "onset", "value": "3 days" }], "remove": ["aggravating_factors.0"] }` → summary row. The patient types edits in their own language: `localized[key]` keeps their words, and the English `draft_content` value is translated with Gemini (or kept as typed if translation fails). Edited fields get `source: "patient_edit"` and keep their original evidence. Resets `item_confirmations`. Owner only, `awaiting_confirmation` or `confirmed` (which goes back to `awaiting_confirmation`).

**`POST /summaries/{id}/share`** JSON: `{ "item_confirmations": { "chief_complaint": "correct", ... }, "urgent": false }` → summary row with `status: "shared"`. Every field must be marked; fields marked `wrong` are removed, the result is copied into `confirmed_content` with `confirmed_at` (`confirmed`), then shared, in one request. 422 if every item is marked wrong. Owner only, from `awaiting_confirmation`.

### Doctor

**`GET /doctor/summaries/{id}`** → summary row **without** `draft_content` and `localized` (use `confirmed_content`), plus `patient: { id, display_name, preferences, communication_needs }`. Writes a `summary.view` audit entry. Approved, assigned doctor only, `shared` or `reviewed` only.

**`POST /doctor/summaries/{id}/review`** → `shared -> reviewed`, sets `reviewed_at` and `reviewed_by`, writes a `summary.review` audit entry. Returns the row (without patient-only columns). Idempotent if already reviewed. The patient detail page uses this route, not a direct Supabase read, so every view is logged.

`GET /doctor/summaries/{id}` also returns:
- `changes`: compared with the patient's previous shared summary, in code: `{ previous_id, previous_shared_at, previous_chief_complaint, pain_before, pain_now, new_symptoms[], no_longer_mentioned[] }`, or `null`.
- `response`: the `doctor_responses` row, or `null`.
- `note`: this doctor's own private note `{ note, updated_at }`, or `null`.
- `answering`: if this summary answers earlier follow-up questions, `{ summary_id, questions[] (English), sent_at }`.

**`POST /doctor/summaries/{id}/suggest-questions`** → `{ questions: string[] (≤ 3), suggested_by: "medgemma-space" | "medgemma-ollama" | "gemini-fallback" | "rules" }`. MedGemma drafts follow-up questions from `confirmed_content` and the patient's communication needs. Questions naming a condition the patient didn't mention, or giving advice, are dropped. If every model fails, the summary's `missing_information` and fixed templates are used (`rules`). Shares the AI rate limit. Nothing is sent to the patient.

**`POST /doctor/summaries/{id}/translate-questions`** JSON `{ "questions": [string ≤ 160, ≤ 3] }` → `{ language, questions: [{ en, text, back, translation_by, meaning_kept }] }`. `text` is the patient-language version, `back` its translation back to English, `meaning_kept` a rough word-overlap check. Shares the AI rate limit.

**`PUT /doctor/summaries/{id}/response`** JSON `{ "next_step": "urgent_care" | "come_today" | "book_appointment" | "discuss_at_visit" | "no_action" | null, "questions": [{ en, text, translation_by }] (≤ 3) }` → the `doctor_responses` row. At least one of the two. Upserts (one response per summary), marks the summary `reviewed` if it was `shared`, writes a `summary.respond` audit entry.

**`PUT /doctor/summaries/{id}/note`** JSON `{ "note": string ≤ 2000 }` → `{ note }`. Private to this doctor; an empty note deletes it.

The dashboard queue and patient lists use `doctor_summary_list` and listen to `summary_events` (see "Doctor lists" above).

### Doctor responses (`public.doctor_responses`, `public.doctor_notes`)

- `doctor_responses`: `summary_id` (primary key), `patient_id`, `doctor_id`, `next_step`, `questions` (jsonb, ≤ 3 `{ en, text, translation_by }`), `language`, `sent_at`, `updated_at`. The patient reads their own under RLS ("responses: patient reads own"). Doctors go through FastAPI. Admins have no policy. A write touches `summary_events.updated_at` so the patient's history refreshes through Realtime.
- `doctor_notes`: `(summary_id, doctor_id)` primary key, `note`, `updated_at`. No browser grant at all; only the author reads it through FastAPI.
- `summaries.follow_up_of`: set when a summary answers questions about an earlier one. `POST /summaries` accepts `follow_up_of`, only for the patient's own summary with doctor questions (else 422).

### Admin

**`POST /admin/users/{id}/role`** `{ "role": "patient" | "doctor" | "admin" }`
**`POST /admin/users/{id}/suspend`** `{ "suspended": boolean }`
**`DELETE /admin/users/{id}`**
**`POST /admin/doctors/{id}/approve`** `{ "approved": boolean }` (approving also sets `role: "doctor"`)
**`POST /admin/assignments`** `{ "doctor_id", "patient_id" }`
**`DELETE /admin/assignments`** `{ "doctor_id", "patient_id" }`
**`PUT /admin/pictograms/{id}`** `{ "category", "arasaac_id", "labels", "value", "sort_order", "active" }`
**`GET /admin/pictograms/arasaac?q=sore throat`** Searches ARASAAC's public library by an English word (2–60 characters). Returns `{ results: [{ arasaac_id, keywords, categories, suggested_category }] }`. Cached for an hour.
**`POST /admin/pictograms/suggest-labels`** `{ "english", "languages": ["ur", ...], "arasaac_id" | null }` Suggested labels for the admin to review; nothing is saved. One Gemini call for all languages, checked for the right script (for example Gurmukhi for Punjabi); missing ones fall back to ARASAAC's keyword where ARASAAC has the language. Returns `{ labels, sources }` with sources `ai`, `arasaac` or `none`. Shares the per-user AI rate limit.
**`GET /admin/stats?days=30`** Dashboard numbers (`days` 1–365): user counts by role, sign-ups per day, summaries per day (created, shared, reviewed), status totals, input modes, languages, which AI step structured each summary, pain-level counts, active pictograms per category, contact messages and audit actions. Computed by `public.admin_overview()` (service role only) from metadata columns. It returns counts, never summary content or user ids.

All admin writes add an audit entry. Admins read users, assignments, pictograms, and the audit log directly from Supabase (RLS allows it). They can't read summaries.

## Demo fallback

The scripted demo sentence (Urdu): `میرے سینے میں کل سے درد ہے، گہری سانس لینے سے بڑھ جاتا ہے`. Every AI route returns a cached response for it if all models fail, labeled `demo-sample`. The frontend shows "Sample response" wherever `demo-sample` appears, and "Structured by Gemini (fallback)" for `gemini-fallback`.
