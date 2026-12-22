# TACIT

#### AI-powered Accessible Patient Communication

### Problem

Patients with communication disabilities, speech difficulties, or language barriers often struggle to accurately communicate their symptoms, medical concerns, and healthcare needs to medical professionals. This communication gap can lead to misunderstandings, incomplete symptom reporting, and barriers to accessible healthcare.

One example is **dysarthria**, a motor speech disorder caused by damage to the brain or nerves. It weakens, paralyzes, or disrupts coordination in the muscles used for speaking, while language comprehension stays intact. A person with dysarthria knows exactly what they want to say, but their speech can be slow, slurred, or hard for others, and for standard speech recognition, to understand.

### Solution

**TACIT** is an AI-powered accessible patient communication platform that enables patients to express their medical concerns through speech, text, and visual pictograms. For people with dysarthria, speech is only one option: when talking is tiring or unclear, they can type or tap pictograms instead, and they can correct any transcript before it is used. Using multimodal AI, TACIT transforms these inputs into clear, structured symptom summaries that patients can review and confirm before sharing with healthcare professionals.

By bridging communication gaps between patients and doctors, TACIT aims to make healthcare interactions more inclusive, understandable, and patient-centered.

> **Demo only.** Don't enter real medical information.

### AI tools used

- **Kiro** with **Claude** (Anthropic): used as a coding assistant to write documentation and code.

Models used inside the app (all free):

- **Whisper large-v3** via Groq: speech to text.
- **Gemini 3.5 Flash-Lite** (Google): translation between the patient's language and English, and fallback structuring.
- **MedGemma 2 E4B** (Google, open weights, self-hosted): structuring patient input into a clinical summary.

### Pictograms

Pictograms are from [ARASAAC](https://arasaac.org), licensed under CC BY-NC-SA. Pictographic symbols are the property of the Government of Aragón, created by Sergio Palao for ARASAAC.

### Boilerplate

- [create-next-app](https://nextjs.org/docs/app/api-reference/cli/create-next-app): project scaffold.
- [shadcn/ui](https://ui.shadcn.com): UI component boilerplate.

Components copied from component sites (adapted to the TACIT theme):

<!-- COPIED-COMPONENTS -->
- None yet.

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

### Folder Structure

```
├── frontend/                 Next.js app
│   └── src/
│       ├── app/
│       │   ├── (auth)/       login, register, onboarding
│       │   ├── (patient)/    communicate, pictograms, symptoms, confirmation, history
│       │   ├── (doctor)/     dashboard, patients, patients/[id]
│       │   ├── (admin)/admin/ users, approvals, pictograms, audit
│       │   ├── layout.tsx
│       │   └── page.tsx
│       ├── components/       ui, patient, doctor, admin, shared
│       ├── hooks/
│       ├── lib/              supabase.ts (reads), api.ts (FastAPI client)
│       ├── store/
│       └── types/
├── backend/                  FastAPI app
│   └── app/
│       ├── routers/          ai, me, summaries, doctor, admin
│       ├── services/         transcribe, translate, structure, demo
│       ├── models/           summary schema
│       ├── auth.py           Supabase token verification, role checks
│       └── main.py
├── medgemma-space/           Hugging Face ZeroGPU Space running MedGemma 2 (see its README)
├── supabase/
│   ├── migrations/           schema, grants, RLS
│   └── seed.sql              pictogram library
└── docs/                     PRD, tech stack, API contract
```

### Running locally

1. Create a free Supabase project. Apply `supabase/migrations/*` and `supabase/seed.sql` (`supabase link` then `supabase db push`, or paste them into the SQL editor). Under Authentication → Sign In / Providers, enable anonymous sign-ins, and under Email turn off **Confirm email** (so sign-up sends no email). Accounts created while it was on stay unconfirmed; confirm them once in the SQL editor: `update auth.users set email_confirmed_at = now() where email_confirmed_at is null and email is not null;`
2. Backend: copy `backend/.env.example` to `backend/.env` and fill it in, then see [`backend/README.md`](backend/README.md). For MedGemma, set up the Space in [`medgemma-space/README.md`](medgemma-space/README.md); without it, structuring falls back to Gemini.
3. Frontend: copy `frontend/.env.example` to `frontend/.env.local`, then `cd frontend && pnpm install && pnpm dev`.
4. Make yourself an admin once, in the Supabase SQL editor: `update public.profiles set role = 'admin' where id = '<your user id>';`
