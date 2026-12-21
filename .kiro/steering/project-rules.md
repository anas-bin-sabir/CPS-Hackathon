# TACIT project rules

These rules apply to all work on this project. They override anything in `docs/PRD.md` or `docs/tech_stack.md` that conflicts with them.

## 4.4 No secrets in the repo or its history

- Put API keys only in `.env.local` (ignored by `.env*` in `frontend/.gitignore`) and in the hosting provider's environment settings.
- Never use the `NEXT_PUBLIC_` prefix for AI keys or any other secret. That prefix exposes the value in the browser bundle.
- Make all AI calls (`/ai/transcribe`, `/ai/translate`, `/summaries/{id}/structure`) from the FastAPI backend. Never call an AI API from the browser. The Groq, Gemini, Hugging Face and Supabase secret keys exist only in the backend environment.

## Data access

- Browsers read from Supabase with the publishable key; RLS decides what each user sees. Browsers have no insert, update or delete grants.
- All writes go through FastAPI. Every FastAPI route verifies the Supabase access token and checks role and ownership in code, because the secret key bypasses RLS.
- Roles live in `public.profiles.role`, never in `user_metadata`.
- Every RLS-enabled table needs policies that match the access model in `docs/api.md`. Admins can't read summary content.
- Never hardcode a key, write one into docs or examples, or log one. Use `.env.example` with empty placeholder values if documentation is needed.
- If a key is ever committed, tell the user to revoke it immediately. Deleting it in a later commit does not remove it from git history.

## 5.4 No trackers, no extra personal data, no unexplained permissions

- Ask for microphone access only when the user taps "Speak", never on page load. Show a one-line explanation of why next to the button.
- Do not add analytics, session-replay, or tracking tools or scripts.
- Do not ask for a real name, date of birth, or health ID. Use a display name or pseudonym only.
- Show a "Demo only, don't enter real medical information" notice in the app.
- Process audio for transcription and then discard it. Never store audio recordings, in a database, object storage, or logs.

## 3.5 and 3.3 Disclose AI tools and boilerplate

- `README.md` must list the AI assistants used to build the project (Kiro / Claude, plus any others added later).
- `README.md` must name the boilerplate used: create-next-app and shadcn/ui, plus any components copied from 21st.dev, Aceternity UI or similar sites (component name and URL).
- When a new AI tool or boilerplate/template is introduced, update the README disclosure in the same change.

## Protecting the live demo

Judges and the audience open the app on their own phones. The live demo and the technical implementation carry most of the score, so the demo flow must not break.

- **AI fallback:** keep a cached sample response for every AI call (transcribe, translate, structure). Use a short server-side timeout. If the call times out, hits a rate limit, or errors, return the cached sample so the flow still completes. Label it as a sample in the UI.
- **Usage limits:** rate-limit AI routes per visitor (for example by IP, or an anonymous session cookie) and cap input length. Remind the user to set a spending cap in the AI provider's console, since the public link can be misused.
- **Mobile first:** design for phone widths first. Tap targets at least 48 by 48 px, no hover-only interactions. Test on Android Chrome and iPhone Safari.
- **Safari microphone:** Safari handles microphone access and speech recognition differently. Request the mic only from a direct tap, serve over HTTPS, feature-detect `SpeechRecognition` / `webkitSpeechRecognition`, and fall back to recording with `MediaRecorder` and transcribing on the server. If neither works, send the user to the text box with a clear message.
- **Typing fallback:** speech recognition is unreliable in a noisy hall. The typed-input path must complete the whole flow on its own, with no dependence on the microphone.
