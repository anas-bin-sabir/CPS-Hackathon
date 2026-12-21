# TACIT: Tech Stack

Everything in this stack must be free. Versions are taken from `frontend/package.json` and `backend/pyproject.toml`.

## Architecture

```
Next.js (Vercel) ──reads + live updates──▶ Supabase (Postgres + Auth + Realtime)
        │                                           ▲   RLS limits what each user can read
        └──writes + AI calls (Bearer token)──▶ FastAPI (Render) ──secret key──┘
                                                    ├─▶ Groq Whisper
                                                    ├─▶ Gemini (translation)
                                                    └─▶ MedGemma Space
```

- **Reads go straight to Supabase.** The frontend uses supabase-js with the publishable key. RLS decides what each user sees. Realtime (doctor queue, summary status) works the same way.
- **All writes go through FastAPI.** Browsers get no insert or update grants at all, so a browser can't change a status or fake a confirmation.
- **FastAPI checks every request.** It verifies the user's Supabase access token, then checks ownership and role in code. It must, because its secret key bypasses RLS.

The full route and data contract is in `docs/api.md`. The schema and RLS policies are in `supabase/migrations/`.

## Backend (`backend/`)

| Area | Choice | Notes |
|---|---|---|
| Framework | FastAPI | Python 3.12+, managed with uv |
| Server | uvicorn | |
| Config | pydantic-settings | Reads `backend/.env` locally, Render environment settings in production |
| Auth | PyJWT with JWKS | Verifies Supabase access tokens; falls back to `GET /auth/v1/user` for HS256 projects |
| Database client | supabase-py (secret key) | Bypasses RLS, so routes check role and ownership first |
| Speech to text | groq SDK | Whisper large-v3 |
| Translation | google-genai SDK | Gemini 3.5 Flash-Lite |
| MedGemma | httpx | Gradio HTTP API on the HF Space; Ollama `/api/chat` on the laptop |
| Rate limiting | In-memory, per user and per IP | Enough for one free Render instance |
| Hosting | Render free web service | Free instances sleep when idle, so warm `/health` before the demo |

## Data (`supabase/`)

| Area | Choice |
|---|---|
| Database | Supabase Postgres (free tier) |
| Auth | Supabase Auth: anonymous guest sign-in, or email and password with "Confirm email" off (no emails sent). Display name only. |
| Realtime | Postgres changes on `summaries`, filtered by RLS |
| Tables | `profiles`, `care_assignments`, `summaries`, `pictograms`, `audit_log` |

## Frontend (`frontend/`)

| Area | Choice | Notes |
|---|---|---|
| Framework | Next.js 16.5.3 (App Router) | Route groups `(auth)`, `(patient)`, `(doctor)`, `(admin)`. This version has breaking changes, so check `node_modules/next/dist/docs/` before using APIs. |
| UI library | React 19.3.1 | |
| Language | TypeScript 5 | |
| Styling | Tailwind CSS 4.3.3 with `@tailwindcss/turbopack` | Theme tokens defined in `src/app/globals.css` via `@theme` |
| Icons | lucide-react | UI icons only. Pictograms come from ARASAAC (see below). |
| Animation | motion | Respect `prefers-reduced-motion` |
| Forms | react-hook-form + @hookform/resolvers | |
| Validation | zod 4 | Shared schemas for forms and AI output, including the summary schema |
| Server state | @tanstack/react-query 5 | API calls and caching |
| Client state | zustand 5 | Input session and summary draft |
| Linting | ESLint 10 + eslint-config-next | |
| Package manager | pnpm | |

## AI pipeline: model for each job

All models are free. Each one is called only from the FastAPI backend.

| Job | Model | Free access | Why |
|---|---|---|---|
| Speech to text | Whisper large-v3 via Groq | Free plan: 20 requests per minute, 2,000 per day, 8 hours of audio per day | Handles many languages, including Urdu. Fast, with no GPU of our own. |
| Translation (patient language to English, and the summary back) | Gemini 3.5 Flash-Lite | Free tier, about 15 requests per minute and 500 per day | Good multilingual quality. Free limits are enough for a demo. |
| Medical structuring | MedGemma 2 E4B | Open weights, self-hosted (see hosting below) | Trained on medical text and benchmarked on structured JSON extraction. |
| Pictograms | No AI. ARASAAC library | Free, CC BY-NC-SA license, credit required | Same result every time, instantly, and it can't hallucinate. |
| Reading aloud | Browser `speechSynthesis` | Free | Enough for a demo. Urdu voices aren't available on every device, so test it. |

Free-tier limits change. Re-check the Groq and Gemini limits when the hackathon starts.

### Models considered and rejected

- **MedASR (medical dictation):** trained on about 5,000 hours of English physician dictation. That's the doctor's side, not patient speech.
- **MedGemma for audio:** its model card only tests audio input on English medical dictation, at 10.6 to 17.6% word error rate against 5.4 to 10.2% for MedASR. Nothing is published for patients speaking casually in Urdu. Whisper is the safer choice for this step.
- **Emoji for pictograms:** emoji look different on every phone and aren't designed for people who communicate with pictures. ARASAAC is a standard library for that.

## Hosting MedGemma 2

The hackathon requires free hosting, and the app must stay online until results are announced. MedGemma has no hosted Google API, so we serve the weights ourselves.

| Option | Cost | Risk |
|---|---|---|
| Hugging Face ZeroGPU Space (Gradio) | Free for verified accounts over 30 days old, up to 2 Spaces | Free accounts get 5 minutes of GPU time per day. Possible queue or slow first request. Code in `medgemma-space/`. |
| Ollama on a team laptop (`ollama run medgemma2`, about 6.6 GB) behind a Cloudflare Tunnel | Free | The laptop must stay on and connected from build time until results. |
| Vertex AI Model Garden | Paid GPU, trial credits only | Probably breaks the free-tier rule. Ask the organizers before using it. |

Order of use in `POST /summaries/{id}/structure`:

1. ZeroGPU Space (primary).
2. Ollama laptop via Cloudflare Tunnel (backup).
3. Gemini (last resort). The summary is then labeled "Structured by Gemini (fallback)", so judges never see output presented as MedGemma's that MedGemma didn't produce.
4. Cached demo summary for the scripted demo sentence, if every model is down.

MedGemma is gated on Hugging Face. Accept the HAI-DEF terms of use before downloading it.

## API routes

FastAPI routes that call AI (full list in `docs/api.md`):

| Route | Calls | Notes |
|---|---|---|
| `POST /ai/transcribe` | Groq Whisper large-v3 | Receives audio, returns text, then discards the audio |
| `POST /ai/translate` | Gemini 3.5 Flash-Lite | Patient language to English |
| `POST /summaries/{id}/structure` | MedGemma 2 (with the fallback order above), then Gemini to translate fields back | Merges transcript, text, and pictogram fields into the summary schema |

Pictogram taps fill summary fields directly in the backend, with no AI involved.

## Summary schema

Validated with pydantic in the backend (`backend/app/models/summary.py`) and typed in the frontend (`frontend/src/types/index.ts`). The stored shape is in `docs/api.md`; this example shows a full summary with its inputs:

```json
{
  "patient_language": "ur",
  "input_modes": ["speech", "pictogram"],
  "original_text": "میرے سینے میں کل سے درد ہے، گہری سانس لینے سے بڑھ جاتا ہے",
  "translated_text": "I have pain in my chest since yesterday, it gets worse when I breathe deeply",
  "chief_complaint": { "value": "Chest pain", "evidence": "pain in my chest", "source": "speech" },
  "location": { "value": "Chest", "evidence": "pictogram:chest", "source": "pictogram" },
  "onset": { "value": "Yesterday", "evidence": "since yesterday", "source": "speech" },
  "severity": { "value": "7/10", "evidence": "pictogram:pain-7", "source": "pictogram" },
  "aggravating_factors": [{ "value": "Deep breathing", "evidence": "worse when I breathe deeply", "source": "speech" }],
  "missing_information": ["Does the pain spread to the arm, jaw or back?"],
  "confirmation_status": "pending",
  "translation_by": "ai"
}
```

Rules enforced in code, not only in the prompt:

- **Evidence for every field:** each field records what the patient said or tapped to produce it, and its source (`speech`, `text`, or `pictogram`).
- **Fields without evidence are dropped:** any field whose `evidence` is empty, or isn't found in the patient's words or taps, is removed during validation. This is how "no invented symptoms" is enforced.
- **Questions instead of guesses:** missing details go into `missing_information` as questions rather than being filled in.
- **No diagnosis field:** the schema has nowhere to put a diagnosis.
- **Structuring provenance:** the summary records which model produced it, so the "Structured by Gemini (fallback)" label can be shown.

## Pipeline

1. **Express:** the patient speaks, types, or taps pictograms, in any combination. Pictogram taps fill fields directly.
2. **Transcribe:** Whisper converts speech to text, and the patient sees their own words.
3. **Translate:** Gemini translates the text into English. The original is kept next to it.
4. **Structure:** MedGemma merges everything into the summary schema.
5. **Confirm:** the patient sees each field in their own language (Gemini translates it back), with its pictogram, and can have it read aloud. They mark each item correct or wrong, then approve the whole summary.
6. **Doctor view:** the English summary, with the patient's original words and pictograms for each item. Labels show which parts were translated by AI and when the patient confirmed.

## Other services (free tiers)

| Area | Choice |
|---|---|
| Frontend hosting | Vercel Hobby (free) |
| Backend hosting | Render free web service |
| Auth, data, realtime | Supabase free tier |
| Rate limiting | Per-user and per-IP limits in FastAPI. Keep total traffic under the Groq and Gemini free limits. |

## Constraints

- **Secrets:** the Supabase secret key and the Groq, Gemini, and Hugging Face tokens go only in `backend/.env` (gitignored) and Render's environment settings. The frontend holds only public values: the Supabase URL, the publishable key, and the API URL. Never put a secret behind `NEXT_PUBLIC_`.
- **No real data:** audio is deleted once transcribed. Only made-up data is used, partly because Gemini's free tier may use prompts to improve Google's products. The app shows a "Demo only, don't enter real medical information" notice.
- **No tracking:** no analytics, session-replay, or tracking packages.
- **Demo resilience:** each AI route uses a short timeout and falls back as described above, ending with a cached sample response. AI routes are rate-limited per visitor.
- **Speech on mobile:** request the microphone only on tap, over HTTPS. Record with `MediaRecorder` and send to `POST /ai/transcribe`. Safari supports different audio formats from Chrome, so test recording on iPhone Safari.
- **ARASAAC credit:** the CC BY-NC-SA license requires attribution in the app and the README.

## Boilerplate

- create-next-app (project scaffold)
- shadcn/ui (`frontend/components.json`)
- Components copied from [21st.dev](https://21st.dev) and [Aceternity UI](https://ui.aceternity.com) are listed by name in `README.md`.

## Theme tokens

Defined in `frontend/src/app/globals.css`:

| Token | Value | Use |
|---|---|---|
| `--background` | `#e6eefc` (body gradient `#eaf1fd` to `#dbe5f8`) | App background |
| `--color-surface` | `#ffffff` | Cards |
| `--color-primary` | `#1565f0` | Primary cards and highlights |
| `--color-primary-strong` | `#2f55e8` | Buttons and active nav |
| `--color-ink` | `#0b1330` | Headings and body |
| `--color-muted` | `#5d6d92` | Secondary text (darkened from the image's `#6f7fa3` to meet WCAG AA contrast) |
| `--color-line` | `#d7e1f5` | Borders and dividers |
| `--color-tint` | `#eef3fd` | Icon backgrounds and hover states |

shadcn/ui variables (`--primary`, `--border`, `--ring`, ...) are mapped to the same palette, so registry components match. High contrast (`html[data-contrast=high]`) and text size (`html[data-text-size]`) follow the patient's onboarding settings.

Typography is Geist Sans (already loaded in `layout.tsx`).

## Project structure

See `README.md` for the full folder layout.
