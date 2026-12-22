# TACIT

#### AI-powered accessible patient communication

> **Demo only.** Don't enter real medical information.

## Project description

### Problem

Patients with communication disabilities, speech difficulties, or language barriers often struggle to accurately communicate their symptoms, medical concerns, and healthcare needs to medical professionals. This communication gap can lead to misunderstandings, incomplete symptom reporting, and barriers to accessible healthcare.

One example is **dysarthria**, a motor speech disorder caused by damage to the brain or nerves. It weakens, paralyzes, or disrupts coordination in the muscles used for speaking, while language comprehension stays intact. A person with dysarthria knows exactly what they want to say, but their speech can be slow, slurred, or hard for others, and for standard speech recognition, to understand.

### Solution

**TACIT** is an AI-powered accessible patient communication platform that enables patients to express their medical concerns through speech, text, and visual pictograms. For people with dysarthria, speech is only one option: when talking is tiring or unclear, they can type or tap pictograms instead, and they can correct any transcript before it is used. Using multimodal AI, TACIT transforms these inputs into clear, structured symptom summaries that patients can review and confirm before sharing with healthcare professionals.

By bridging communication gaps between patients and doctors, TACIT aims to make healthcare interactions more inclusive, understandable, and patient-centered.

### What it does

- **Patients** describe how they feel by speaking, typing or tapping pictograms, in 12 languages (including Urdu, Punjabi and Arabic). They check every item of the AI summary, fix or remove anything wrong, and only then share it.
- **Doctors** see a queue of shared summaries from their assigned patients, with urgent and high-pain cases first, and can open the patient's own words next to the summary.
- **Admins** approve doctor accounts, assign patients to doctors, manage the pictogram library, and see usage statistics. Admins can't read summary content.

## Live demo

**[https://medtacit.vercel.app](https://medtacit.vercel.app)**

<img src="docs/assets/qr-live-demo.png" alt="QR code linking to https://medtacit.vercel.app" width="200" height="200">

Scan the QR code to open the app on your phone. The API runs on Render's free plan, so the first request after a quiet period can take up to a minute while it wakes up.

### Guest login

No email or password is needed to try the app. On the [sign-in page](https://medtacit.vercel.app/login):

| Role | How to sign in |
|---|---|
| Patient | Tap **Try as patient**. You get a fresh guest patient account. |
| Doctor | Tap **Try as doctor**. Every guest shares one demo doctor account, which sees the summaries shared by guest patients. |

To try both sides, open the app as a patient on your phone and as the doctor on a laptop. Share a summary as the patient and it appears in the doctor's queue.

You can also create your own account under **Create an account** with any made-up email address. No confirmation email is sent. Doctor accounts created this way need an admin's approval first.

## Setup instructions

### Requirements

- Node.js 22 and pnpm 12 (frontend)
- Python 3.12+ and [uv](https://docs.astral.sh/uv/) (backend)
- A free [Supabase](https://supabase.com) project, and free API keys for [Groq](https://console.groq.com) and [Gemini](https://aistudio.google.com)

### Running locally

1. Create a free Supabase project. Apply `supabase/migrations/*` and `supabase/seed.sql` (`supabase link` then `supabase db push`, or paste them into the SQL editor). Under Authentication → Sign In / Providers, enable anonymous sign-ins, and under Email turn off **Confirm email** (so sign-up sends no email). Accounts created while it was on stay unconfirmed; confirm them once in the SQL editor: `update auth.users set email_confirmed_at = now() where email_confirmed_at is null and email is not null;`
   - **Password reset:** under Authentication → URL Configuration, add `http://localhost:3000/reset-password` (and your deployed `/reset-password` URL) to Redirect URLs. Reset links work only once, and email apps that scan links can use them up before the user clicks. To prevent that, under Authentication → Emails → Reset Password, change the link to `<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery">Reset password</a>`. The reset page then uses the token only when the user submits a new password. Supabase's built-in mailer sends only a few emails per hour; configure custom SMTP under Authentication → Emails → SMTP Settings for a public demo, then raise the email limit under Authentication → Rate Limits.
   - **Google sign-in:** create an OAuth client in Google Cloud Console (Web application) with the authorized redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`. Under Authentication → Sign In / Providers → Google, paste the client ID and secret there (Supabase dashboard only, never in this repo). Add `http://localhost:3000/login` and the deployed `/login` URL to Redirect URLs.
2. Backend: copy `backend/.env.example` to `backend/.env` and fill it in, then see [`backend/README.md`](backend/README.md). Set `DEMO_MODE=true` to enable **Try as doctor**. For MedGemma, set up the Space in [`medgemma-space/README.md`](medgemma-space/README.md); without it, structuring falls back to Gemini.
3. Frontend: copy `frontend/.env.example` to `frontend/.env.local`, then `cd frontend && pnpm install && pnpm dev`. The app runs at http://localhost:3000.
4. Make yourself an admin once, in the Supabase SQL editor: `update public.profiles set role = 'admin' where id = '<your user id>';`
5. Optional: load made-up demo patients, doctors and summaries so the dashboards have data. See "Demo data" in [`backend/README.md`](backend/README.md).

Keys go only in `backend/.env`, `frontend/.env.local` and the hosting providers' settings, never in the repo. Only the Supabase URL, the publishable key and the API URL use the `NEXT_PUBLIC_` prefix. Set a spending cap in the Groq and Gemini consoles, since the public link can be misused.

### Deploying

- **Frontend:** Vercel, with the root directory set to `frontend` and the three `NEXT_PUBLIC_` variables from `frontend/.env.example`.
- **Backend:** Render, using the Blueprint in `backend/render.yaml`. Enter the secrets in the Render dashboard and add the Vercel URL to `CORS_ORIGINS`.

### Tests

```bash
cd backend && uv run pytest     # offline, no API calls, no spend
cd backend && uv run python -m eval.run   # live: 12 cases through the real AI providers, opt in
cd frontend && pnpm exec tsc --noEmit && pnpm lint && pnpm build
```

The tests check the claims we make: a summary field with no real quote from the patient is dropped, a disease the patient did not name is dropped, the demo finishes with a labeled sample when every AI provider is down, noise is not turned into words, audio is never written to disk, browsers have no write grants, and no secret uses the `NEXT_PUBLIC_` prefix. GitHub Actions runs the offline tests and the frontend checks on every push (`.github/workflows/ci.yml`).

## Disclosure: AI tools, boilerplate and libraries

### AI tools used to build the project

- **Kiro** with **Claude** (Anthropic): coding assistant used to write code, tests and documentation.

### AI models used inside the app

All calls go through the FastAPI backend; no AI key reaches the browser.

- **Whisper large-v3** via [Groq](https://groq.com): speech to text.
- **Gemini 3.5 Flash-Lite** (Google): translation between the patient's language and English, and fallback structuring.
- **MedGemma 2 E4B** (Google, open weights, self-hosted on a Hugging Face ZeroGPU Space): structuring patient input into a clinical summary.

### Boilerplate

- [create-next-app](https://nextjs.org/docs/app/api-reference/cli/create-next-app): project scaffold.
- [shadcn/ui](https://ui.shadcn.com): UI component boilerplate (`frontend/src/components/ui`).

Components copied from component sites (adapted to the TACIT theme):

<!-- COPIED-COMPONENTS -->
- None.

### Major libraries

Frontend (`frontend/package.json`):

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

Backend (`backend/pyproject.toml`):

- [FastAPI](https://fastapi.tiangolo.com) and [Uvicorn](https://www.uvicorn.org): API server
- [supabase-py](https://supabase.com/docs/reference/python): database access with the secret key
- [PyJWT](https://pyjwt.readthedocs.io): Supabase access token verification
- [groq](https://pypi.org/project/groq/) and [google-genai](https://pypi.org/project/google-genai/): AI provider clients
- [httpx](https://www.python-httpx.org), [Pydantic Settings](https://docs.pydantic.dev/latest/concepts/pydantic_settings/): HTTP calls and configuration
- [pytest](https://pytest.org): tests

Services: [Supabase](https://supabase.com) (Postgres, Auth, Realtime), [Vercel](https://vercel.com) (frontend), [Render](https://render.com) (backend), [Hugging Face Spaces](https://huggingface.co/spaces) (MedGemma).

### Pictograms

Pictograms are from [ARASAAC](https://arasaac.org), licensed under CC BY-NC-SA. Pictographic symbols are the property of the Government of Aragón, created by Sergio Palao for ARASAAC.

## Architecture

```
Next.js (Vercel) ──reads + live updates──▶ Supabase (Postgres + Auth + Realtime)
        │                                           ▲   RLS limits what each user can read
        └──writes + AI calls (Bearer token)──▶ FastAPI (Render) ──secret key──┘
                                                    ├─▶ Groq Whisper
                                                    ├─▶ Gemini (translation)
                                                    └─▶ MedGemma Space
```

Browsers read through Supabase under RLS and never write directly. All writes and AI calls go through FastAPI, which verifies the Supabase token and checks role and ownership. Details: [`docs/api.md`](docs/api.md), [`docs/tech_stack.md`](docs/tech_stack.md), [`docs/PRD.md`](docs/PRD.md).

## Folder structure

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
└── docs/                     PRD, tech stack, API contract, QR code
```

## Known limits

- The "no diagnosis" and "no invented symptoms" checks are code checks on the model's output (`backend/app/models/summary.py`). They catch quotes that are not in the patient's words and disease names the patient did not say. They cannot catch a wrong reading of words the patient did say, so every card is shown to the patient to confirm before anything reaches a doctor.
- Speech recognition has not been measured on dysarthric speech. Whisper's own low-confidence scores mark doubtful parts of the transcript, and the patient corrects them. We make no accuracy claim.
- When a provider is down, the app returns a cached sample for the scripted demo sentence and labels it "Sample response". Other input then gets a pictogram-only summary.
- Guest accounts are for the demo and share one clinic.
