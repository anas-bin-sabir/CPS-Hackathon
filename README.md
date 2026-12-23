<div align="center">

# TACIT

### AI-powered accessible patient communication

Patients describe how they feel by **speaking, typing or tapping pictograms**.<br>
TACIT turns that into a clear symptom summary they confirm before their doctor sees it.

**[Open the live demo →](https://medtacit.vercel.app)**

<img src="docs/assets/qr-live-demo.png" alt="QR code linking to https://medtacit.vercel.app" width="160" height="160">

<sub>Scan to open on your phone · No sign-up needed · <b>Demo only: don't enter real medical information</b></sub>

</div>

---

## Contents

- [Screenshots](#screenshots)
- [The problem](#the-problem)
- [The solution](#the-solution)
- [Who it helps](#who-it-helps)
- [Features](#features)
- [Try it](#try-it)
- [Setup instructions](#setup-instructions)
- [Disclosure: AI tools, boilerplate and libraries](#disclosure-ai-tools-boilerplate-and-libraries)
- [How it works](#how-it-works)
- [Known limits](#known-limits)

---

## Screenshots

<p align="center">
  <img src="docs/assets/screenshots/admin-dashboard.png" alt="Admin dashboard with usage counts, a summary activity chart and people by role" width="100%">
  <br>
  <sub><b>Admin dashboard.</b> Usage counts and trends only; admins never see what patients wrote.</sub>
</p>

<table align="center">
  <tr>
    <td align="center" width="33%">
      <img src="docs/assets/screenshots/patient-speak.png" alt="Patient screen with a large Speak button and a Type it option" width="240">
    </td>
    <td align="center" width="33%">
      <img src="docs/assets/screenshots/patient-pictograms.png" alt="Pictogram screen with symptom tiles such as fever, nausea, vomiting and dizziness" width="240">
    </td>
    <td align="center" width="33%">
      <img src="docs/assets/screenshots/patient-history.png" alt="Patient history listing summaries and their status" width="240">
    </td>
  </tr>
  <tr>
    <td align="center"><sub><b>Speak or type.</b> The microphone is used only after a tap.</sub></td>
    <td align="center"><sub><b>Tap pictograms.</b> Body areas, pain level and symptoms.</sub></td>
    <td align="center"><sub><b>History.</b> Each summary's status, newest first.</sub></td>
  </tr>
</table>

---

## The problem

Patients with communication disabilities, speech difficulties, or language barriers often struggle to accurately communicate their symptoms, medical concerns, and healthcare needs to medical professionals. This communication gap can lead to misunderstandings, incomplete symptom reporting, and barriers to accessible healthcare.

One example is **dysarthria**, a motor speech disorder caused by damage to the brain or nerves. It weakens, paralyzes, or disrupts coordination in the muscles used for speaking, while language comprehension stays intact. A person with dysarthria knows exactly what they want to say, but their speech can be slow, slurred, or hard for others, and for standard speech recognition, to understand.

## The solution

**TACIT** is an AI-powered accessible patient communication platform that enables patients to express their medical concerns through speech, text, and visual pictograms. For people with dysarthria, speech is only one option: when talking is tiring or unclear, they can type or tap pictograms instead, and they can correct any transcript before it is used. Using multimodal AI, TACIT transforms these inputs into clear, structured symptom summaries that patients can review and confirm before sharing with healthcare professionals.

By bridging communication gaps between patients and doctors, TACIT aims to make healthcare interactions more inclusive, understandable, and patient-centered.

|                 | What they can do                                                                                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🧑‍🦽 **Patients** | Speak, type or tap pictograms in 12 languages, including Urdu, Punjabi and Arabic. Check every item of the AI summary, fix or remove anything wrong, then share it. |
| 🩺 **Doctors**  | See a queue of shared summaries from their assigned patients, with urgent and high-pain cases first, and read the patient's own words next to the summary. Then choose a next step, send follow-up questions (drafted by MedGemma, translated with a back-translation to check), and keep a private note. |
| 🛡️ **Admins**   | Approve doctor accounts, assign patients to doctors, manage the pictogram library and see usage statistics. They can't read summary content.                        |

TACIT is an **augmentative and alternative communication (AAC)** tool. It helps patients with speech, language or communication barriers share their symptoms and medical needs clearly with doctors and care teams.

---

## Who it helps

| Group                                                                                           | How TACIT helps today                                                                                                                                                                                                                                                                               |
| ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Aphasia and motor speech disorders** (dysarthria or apraxia after stroke or brain injury)     | Speech is optional. Patients can type, tap pictograms, or mix both. Whisper marks words it is unsure of so the patient can fix them, and TACIT learns each patient's corrections for next time. The "Needs more time" and "Prefers yes/no questions" notes tell the doctor how to communicate back. |
| **Patients on ventilators or with tracheostomies** who can't speak aloud                        | The typing and pictogram paths complete the whole flow without the microphone. Large tap targets (48 px or more) and a body map make one-finger input possible.                                                                                                                                     |
| **Deaf, hard-of-hearing and cognitively challenged patients** who benefit from visual structure | ARASAAC pictograms, a body map, a 0–10 pain scale with faces, large text, high contrast and dark mode. Every result is shown as short cards, not paragraphs.                                                                                                                                        |
| **Limited English proficiency**                                                                 | Patient screens in **12 languages**: English, Spanish, Urdu, Arabic, French, Hindi, Bengali, Chinese, Punjabi, Portuguese, Polish and Somali, with right-to-left layout for Urdu and Arabic. Patients write or speak in their own language; the doctor reads English next to the original words.    |

---

## Features

✅ available now · 🟡 partly built · 🗺️ planned

### Guided symptom interviews

|     | Feature                                                                                                                                                                                                                                   |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ✅  | **Pain:** where (tappable body map), how bad (0–10 pain faces) and since when (today, 1 day, 2–3 days, 1 week, longer).                                                                                                                   |
| ✅  | **Structured summary:** main problem, location, onset, duration, severity, other symptoms, and what makes it worse or better, each with the patient's own words as evidence. Missing details are listed as questions.                     |
| ✅  | **Warning signs:** fixed rules flag chest pain with breathlessness, stroke signs, heavy bleeding, self-harm and other red flags, and suggest marking the summary urgent. They never diagnose.                                             |
| 🟡  | **Symptom pictograms:** fever, nausea, vomiting, dizziness, cough, headache, short of breath, tiredness, rash and diarrhoea. Admins can add more in a few clicks.                                                                         |
| 🗺️  | **Step-by-step interviews by topic:** breathing, swallowing, sleep, medication (taken, missed, side effects), wounds and dressings, and bowel and bladder needs. Each is a short series of picture questions that feeds the same summary. |

### Mood and mental health checks

|     | Feature                                                                                                                                                                                                               |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🟡  | **Self-harm safety check:** if a patient mentions wanting to hurt themselves, TACIT shows emergency guidance and offers to mark the summary urgent.                                                                   |
| 🗺️  | **Visual mood scale:** faces from very sad to very happy, plus feelings such as worried, scared, angry and lonely as pictograms.                                                                                      |
| 🗺️  | **Simplified screener:** a few short picture-based questions on mood and worry, adapted for people who struggle with standard forms. Answers go to the doctor as the patient's responses, with no score or diagnosis. |

### Support boards and whiteboard

|     | Feature                                                                                                                 |
| --- | ----------------------------------------------------------------------------------------------------------------------- |
| 🗺️  | **Yes / No / Don't know board:** large buttons so the doctor can ask questions and the patient can answer with one tap. |
| 🗺️  | **Needs board:** water, toilet, pain relief, too hot or cold, change position, call the nurse, family.                  |
| 🗺️  | **Topic boards:** ready-made sets for common situations (after surgery, in the ICU, at the pharmacy).                   |
| 🗺️  | **Whiteboard:** draw, type in large letters, or point to a spot on the body, then add it to the summary.                |
| 🗺️  | **Custom icons:** patients or carers add their own pictures and words (a family member's name, a usual medicine).       |

### Verification and summaries

|     | Feature                                                                                                                                                |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ✅  | **Confirm before sharing:** the patient marks each card correct or wrong, edits anything, and nothing reaches a doctor until they confirm.             |
| ✅  | **Audio playback:** every summary and question can be read aloud in the patient's language, automatically if they choose.                              |
| ✅  | **Evidence on every line:** each item shows where it came from (spoken, typed or a pictogram) and the patient's exact words.                           |
| ✅  | **Unsure words highlighted:** parts of the transcript the speech model was unsure of are marked for the patient to check.                              |
| ✅  | **Doctor review:** a queue with urgent and high-pain summaries first, live updates, and "Mark as reviewed" so the patient sees their summary was read. |
| 🗺️  | **Two-way replies:** the doctor answers with pictograms and simple sentences, read aloud to the patient in their language.                             |
| 🗺️  | **Hand-off sheet:** a printable or QR summary for a nurse or another clinic.                                                                           |

### Customization

|     | Feature                                                                                                                                                     |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ✅  | **Language, input mode, text size, high contrast, dark mode and auto read-aloud**, saved per patient.                                                       |
| ✅  | **Communication needs** the doctor sees: prefers yes/no questions, uses pictograms, needs more time, please write things down, plus a short free-text note. |
| 🗺️  | **Icon count and layout:** show 4, 6 or 9 pictograms per screen, and hide groups a patient doesn't need.                                                    |
| 🗺️  | **Voice settings:** choose the voice and speaking speed for read-aloud.                                                                                     |
| 🗺️  | **Body map options:** front and back views and a choice of body figures.                                                                                    |



> [!IMPORTANT]
> TACIT is a communication aid, not a diagnostic tool. It never suggests a diagnosis or treatment, and planned mood checks will report the patient's answers, not a score.

---

## Try it

**Live demo:** [https://medtacit.vercel.app](https://medtacit.vercel.app)

### Guest login

No email or password is needed. Tap **Try as guest** on the landing page (or open [/try](https://medtacit.vercel.app/try)) and choose a side:

| Role        | How to sign in                                                                                                                                                                                                                      |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Patient** | Tap **Try as patient**. You get a fresh guest patient account with a short sample history: one summary the doctor answered with a next step and follow-up questions (tap **Answer**), and one waiting. Samples are labeled.        |
| **Doctor**  | Tap **Try as doctor**. Every guest shares one demo doctor, whose queue already holds a working clinic: urgent and high-pain cases with red flags, patients writing in Urdu, Punjabi and Arabic, a reply to earlier questions, and reviewed cases. Summaries shared by guest patients join it live. |

The demo doctor's sample patients are fictional and are refreshed every 30 minutes, so one visitor marking everything reviewed doesn't empty the queue for the next.

> [!TIP]
> To see both sides, open the app as a patient on your phone and as the doctor on a laptop. Share a summary as the patient and it appears in the doctor's queue.

You can also create your own account under **Create an account** with any made-up email address. No confirmation email is sent. Doctor accounts created this way need an admin's approval first.

> [!NOTE]
> The API runs on Render's free plan, so the first request after a quiet period can take up to a minute while it wakes up.

---

## Setup instructions

### Requirements

- Node.js 22 and pnpm 12 (frontend)
- Python 3.12+ and [uv](https://docs.astral.sh/uv/) (backend)
- A free [Supabase](https://supabase.com) project, and free API keys for [Groq](https://console.groq.com) and [Gemini](https://aistudio.google.com)

### Running locally

**1. Supabase**

Create a free Supabase project. Apply `supabase/migrations/*` and `supabase/seed.sql` (`supabase link` then `supabase db push`, or paste them into the SQL editor). Then, in the Supabase dashboard:

- Under Authentication → Sign In / Providers, enable anonymous sign-ins.
- Under Email, turn off **Confirm email**, so sign-up sends no email. Accounts created while it was on stay unconfirmed; confirm them once in the SQL editor:
  `update auth.users set email_confirmed_at = now() where email_confirmed_at is null and email is not null;`

<details>
<summary><b>Password reset setup</b></summary>

- Under Authentication → URL Configuration, add `http://localhost:3000/reset-password` (and your deployed `/reset-password` URL) to Redirect URLs.
- Reset links work only once, and email apps that scan links can use them up before the user clicks. To prevent that, under Authentication → Emails → Reset Password, change the link to `<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery">Reset password</a>`. The reset page then uses the token only when the user submits a new password.
- Supabase's built-in mailer sends only a few emails per hour. For a public demo, configure custom SMTP under Authentication → Emails → SMTP Settings, then raise the email limit under Authentication → Rate Limits.

</details>

<details>
<summary><b>Google sign-in setup</b></summary>

- In Google Cloud Console, create an OAuth client (Web application) with the authorized redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`.
- Under Authentication → Sign In / Providers → Google, paste the client ID and secret (Supabase dashboard only, never in this repo).
- Add `http://localhost:3000/login` and the deployed `/login` URL to Redirect URLs.

</details>

**2. Backend**

```bash
cd backend
cp .env.example .env        # fill it in; never commit .env
uv sync
uv run uvicorn app.main:app --reload
```

Set `DEMO_MODE=true` to enable **Try as doctor**. More details are in [`backend/README.md`](backend/README.md). For MedGemma, set up the Space in [`medgemma-space/README.md`](medgemma-space/README.md); without it, structuring falls back to Gemini.

**3. Frontend**

```bash
cd frontend
cp .env.example .env.local  # Supabase URL, publishable key, API URL
pnpm install
pnpm dev                    # http://localhost:3000
```

**4. Make yourself an admin** (once, in the Supabase SQL editor):

```sql
update public.profiles set role = 'admin' where id = '<your user id>';
```

**5. Optional: demo data.** Load made-up patients, doctors and summaries so the dashboards have data. See "Demo data" in [`backend/README.md`](backend/README.md).

> [!IMPORTANT]
> Keys go only in `backend/.env`, `frontend/.env.local` and the hosting providers' settings, never in the repo. Only the Supabase URL, the publishable key and the API URL use the `NEXT_PUBLIC_` prefix. Set a spending cap in the Groq and Gemini consoles, since the public link can be misused.

### Deploying

| Part     | Host   | Settings                                                                                                                   |
| -------- | ------ | -------------------------------------------------------------------------------------------------------------------------- |
| Frontend | Vercel | Root directory `frontend`, plus the three `NEXT_PUBLIC_` variables from `frontend/.env.example`                            |
| Backend  | Render | The Blueprint in `backend/render.yaml`. Enter the secrets in the Render dashboard and add the Vercel URL to `CORS_ORIGINS` |

After deploying, `GET /health/supabase` on the API should return `"supabase": "ok"`.

**Before a live demo:** `.github/workflows/keep-warm.yml` calls the API every 10 minutes, so Render's free plan never puts it to sleep and the demo doctor's queue stays fresh. 10–15 minutes before presenting, run the end-to-end check against the deployed API:

```bash
cd backend && uv run python -m scripts.preflight   # ends with READY FOR THE PITCH, or lists what failed
```

### Tests

```bash
cd backend && uv run pytest                 # offline, no API calls, no spend
cd backend && uv run python -m eval.run     # live: 12 cases through the real AI providers, opt in
cd frontend && pnpm exec tsc --noEmit && pnpm lint && pnpm build
```

The tests check the claims we make: a summary field with no real quote from the patient is dropped, a disease the patient did not name is dropped, the demo finishes with a labeled sample when every AI provider is down, noise is not turned into words, audio is never written to disk, browsers have no write grants, and no secret uses the `NEXT_PUBLIC_` prefix. GitHub Actions runs the offline tests and the frontend checks on every push (`.github/workflows/ci.yml`).

---

## Disclosure: AI tools, boilerplate and libraries

### AI tools used to build the project

- **Kiro** with **Claude** (Anthropic): coding assistant used to write code, tests and documentation.

### AI models used inside the app

All calls go through the FastAPI backend; no AI key reaches the browser.

| Model                 | Provider                                                           | Used for                                                                     |
| --------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Whisper large-v3      | [Groq](https://groq.com)                                           | Speech to text                                                               |
| Gemini 3.5 Flash-Lite | Google                                                             | Translation between the patient's language and English (including the doctor's follow-up questions, with a back-translation); fallback structuring and question drafting |
| MedGemma 2 E4B        | Google (open weights, self-hosted on a Hugging Face ZeroGPU Space) | Structuring patient input into a clinical summary; drafting follow-up questions for the doctor to edit |
| GPT-OSS 120B          | [Groq](https://groq.com)                                           | Last AI fallback for structuring, translation and question drafting, on a separate provider and quota (labeled "GPT-OSS (fallback)") |

### Boilerplate

- [create-next-app](https://nextjs.org/docs/app/api-reference/cli/create-next-app): project scaffold.
- [shadcn/ui](https://ui.shadcn.com): UI component boilerplate (`frontend/src/components/ui`).

Components copied from component sites (adapted to the TACIT theme):

<!-- COPIED-COMPONENTS -->

- None.

### Major libraries

<table>
  <tr>
    <th align="left">Frontend (<code>frontend/package.json</code>)</th>
    <th align="left">Backend (<code>backend/pyproject.toml</code>)</th>
  </tr>
  <tr valign="top">
    <td>

- [Next.js 16](https://nextjs.org) and [React 19](https://react.dev): app framework
- [Tailwind CSS 4](https://tailwindcss.com): styling
- [Base UI](https://base-ui.com): accessible primitives under the shadcn/ui components
- [supabase-js](https://supabase.com/docs/reference/javascript): sign-in and RLS-limited reads
- [TanStack Query](https://tanstack.com/query): data fetching and caching
- [Zustand](https://zustand.docs.pmnd.rs): in-progress input state
- [React Hook Form](https://react-hook-form.com) and [Zod](https://zod.dev): forms and validation
- [Recharts](https://recharts.org): admin dashboard charts
- [Motion](https://motion.dev): page transitions
- [Lucide](https://lucide.dev): icons
- [Sonner](https://sonner.emilkowal.ski): toast notifications

</td>
    <td>

- [FastAPI](https://fastapi.tiangolo.com) and [Uvicorn](https://www.uvicorn.org): API server
- [supabase-py](https://supabase.com/docs/reference/python): database access with the secret key
- [PyJWT](https://pyjwt.readthedocs.io): Supabase access token verification
- [groq](https://pypi.org/project/groq/) and [google-genai](https://pypi.org/project/google-genai/): AI provider clients
- [httpx](https://www.python-httpx.org): HTTP calls
- [Pydantic Settings](https://docs.pydantic.dev/latest/concepts/pydantic_settings/): configuration
- [pytest](https://pytest.org): tests

</td>
  </tr>
</table>

**Services:** [Supabase](https://supabase.com) (Postgres, Auth, Realtime), [Vercel](https://vercel.com) (frontend), [Render](https://render.com) (backend), [Hugging Face Spaces](https://huggingface.co/spaces) (MedGemma).

### Pictograms

Pictograms are from [ARASAAC](https://arasaac.org), licensed under CC BY-NC-SA. Pictographic symbols are the property of the Government of Aragón, created by Sergio Palao for ARASAAC.

---

## How it works

### Architecture

```
Next.js (Vercel) ──reads + live updates──▶ Supabase (Postgres + Auth + Realtime)
        │                                           ▲   RLS limits what each user can read
        └──writes + AI calls (Bearer token)──▶ FastAPI (Render) ──secret key──┘
                                                    ├─▶ Groq Whisper
                                                    ├─▶ Gemini (translation)
                                                    └─▶ MedGemma Space
```

Browsers read through Supabase under RLS and never write directly. All writes and AI calls go through FastAPI, which verifies the Supabase token and checks role and ownership. Details: [`docs/api.md`](docs/api.md), [`docs/tech_stack.md`](docs/tech_stack.md), [`docs/PRD.md`](docs/PRD.md).

<details>
<summary><b>Folder structure</b></summary>

```
├── frontend/                 Next.js app
│   └── src/
│       ├── app/
│       │   ├── (auth)/       login, register, forgot-password, reset-password
│       │   ├── (patient)/    communicate, pictograms, symptoms, confirmation, history, settings
│       │   ├── (doctor)/     dashboard, patients, patients/[id], account
│       │   ├── (admin)/admin/ dashboard, users, approvals, pictograms, audit, account
│       │   ├── layout.tsx
│       │   └── page.tsx      landing page
│       ├── components/       ui, auth, landing, patient, doctor, admin, shared
│       ├── hooks/
│       ├── i18n/             patient screens in 12 languages
│       ├── lib/              supabase.ts (reads), api.ts (FastAPI client)
│       ├── store/
│       └── types/
├── backend/                  FastAPI app
│   ├── app/
│   │   ├── routers/          ai, me, summaries, doctor, admin, demo, contact
│   │   ├── services/         transcribe, translate, structure, red flags, vocabulary, demo
│   │   ├── models/           summary schema
│   │   ├── auth.py           Supabase token verification, role checks
│   │   └── main.py
│   ├── scripts/              seed_demo_data.py (made-up demo data)
│   ├── eval/                 live evaluation cases
│   └── tests/
├── medgemma-space/           Hugging Face ZeroGPU Space running MedGemma 2 (see its README)
├── supabase/
│   ├── migrations/           schema, grants, RLS
│   └── seed.sql              pictogram library
└── docs/                     PRD, tech stack, API contract, screenshots, QR code
```

</details>

---

## Known limits

- The "no diagnosis" and "no invented symptoms" checks are code checks on the model's output (`backend/app/models/summary.py`). They catch quotes that are not in the patient's words and disease names the patient did not say. They cannot catch a wrong reading of words the patient did say, so every card is shown to the patient to confirm before anything reaches a doctor.
- Speech recognition has not been measured on dysarthric speech. Whisper's own low-confidence scores mark doubtful parts of the transcript, and the patient corrects them. We make no accuracy claim.
- AI providers are tried in order: MedGemma, then Gemini (each model in `GEMINI_FALLBACK_MODELS`, since free-tier limits are per model), then GPT-OSS on Groq. A provider that just failed is tried last for a minute, and MedGemma is skipped for 10 minutes once its daily GPU quota runs out. Every fallback is labeled. For a busy public demo, enable billing on the Gemini key.
- When a provider is down, the app returns a cached sample for the scripted demo sentence and labels it "Sample response". Other input then gets a pictogram-only summary.
- Guest accounts are for the demo and share one clinic.
