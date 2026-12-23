# TACIT: Product Requirements Document

AI-powered accessible patient communication.

## 1. Problem

Patients with speech difficulties, communication disabilities, or limited English often can't describe their symptoms in the form a doctor needs. Doctors then work from incomplete or misunderstood information, and the patient has no way to check what the doctor understood.

One example is **dysarthria**, a motor speech disorder caused by damage to the brain or nerves. It weakens, paralyzes, or disrupts coordination in the muscles used for speaking, while language comprehension stays intact. The patient knows what they want to say, but their speech can be slow, slurred, or hard for others and for standard speech recognition to understand.

## 2. Solution

The patient speaks, types, or taps pictograms, in their own language. A patient with dysarthria doesn't have to rely on speech: they can type or tap pictograms when talking is tiring or unclear, and they can edit any transcript before it is used. TACIT turns that into a structured clinical summary. Each item in the summary links back to the patient's own words or pictograms. The patient sees the summary in their language, with pictograms, and approves it before the doctor receives it.

**What TACIT doesn't do:** it has no chat window. It gives no diagnosis or medical advice, and the AI never talks to the patient. It only translates and structures what the patient said.

**Pitch:** "The patient says it their way. The doctor reads it their way. The patient confirms they match."

## 3. Goals

- Let a patient describe symptoms without relying on fluent speech or a shared language.
- Produce a structured, clinician-readable summary from mixed inputs.
- Keep the patient in control: nothing is shared until the patient confirms it.
- Give doctors a prioritized queue of shared summaries, with the original inputs available to check the AI's work.
- Let the patient check, in their own language, exactly what the doctor will read.

### Non-goals (for the hackathon MVP)

- Diagnosis, treatment recommendations, or any medical advice.
- A chat window, or any AI that talks to the patient.
- Integration with hospital EHR systems.
- Native mobile apps (the web app is mobile-first instead).

## 4. Roles

| Role | Type | Description | Needs |
|---|---|---|---|
| Patient | Primary | Person with a speech difficulty, disability, or language barrier who communicates symptoms through speech, text, or pictograms. The main user, and the role whose screens need the most accessibility work. | Simple, accessible way to express symptoms and verify the result in their own language |
| Doctor / Healthcare Professional | Primary | Clinician who reviews patient-confirmed summaries and conducts clinical consultations | Prioritized, structured symptom information that links back to what the patient said |
| Administrator | System | Manages users, access permissions, configuration, and system monitoring | Control over accounts, roles, doctor approval, the pictogram library, and an audit trail |

### Permissions

| Capability | Patient | Doctor | Administrator |
|---|---|---|---|
| Create, edit, and confirm own symptom input | Yes | No | No |
| Share own summary with a doctor | Yes | No | No |
| View own history | Yes | No | No |
| View shared summaries and original inputs of assigned patients | No | Yes | No |
| Create, suspend, and delete users; assign roles | No | No | Yes |
| Approve doctor accounts | No | No | Yes |
| Edit the pictogram library | No | No | Yes |
| View the audit log | No | No | Yes |

Administrators manage access but do not read patient health content. The audit log records who viewed which summary and when, without showing the summary itself.

A doctor account cannot view any patient data until an administrator approves it.

## 5. Screens

### 5.1 Patient

All patient screens apply the settings chosen at onboarding: language, text size, high contrast, and read-aloud.

**Onboarding (`/onboarding`)**
- Display name or pseudonym only. No real name, date of birth, or health ID is asked for.
- Preferred way to communicate: speech, text, or pictograms.
- Language.
- Text size.
- High contrast on or off.
- Whether summaries are read aloud.
- Settings can be changed later.

**Communicate (`/communicate`)**
- A large "Speak" record button. Microphone access is requested only when the patient taps "Speak", with a line explaining why it is needed. Where the browser supports it, interim text shows while recording; the final transcript comes from Whisper after recording stops.
- A text box as an alternative.
- Each option works on its own. The patient never has to use both.
- The patient sees their own words as text and can edit them before they are sent for summarizing.
- Text in another language is translated to English, and the original is kept next to it.

**Pictograms (`/pictograms`)**
- Body map: tap where it hurts. Multiple areas can be selected.
- Pain scale from 0 to 10, shown with faces.
- Symptom icons such as fever, nausea, and dizziness.
- Duration: how long it has been happening.
- Pictograms come from the ARASAAC library, managed by administrators. Taps fill summary fields directly, with no AI.

**Symptoms (`/symptoms`)**
- The summary shown as simple cards in the patient's language (symptom, location, onset, duration, severity, and related factors). Each card shows the words or pictogram it came from.
- The patient can edit or remove any card.
- Where something is missing, the summary lists it as a question ("Your doctor may ask: …") instead of guessing. These are shown to the patient, not asked by the AI. The patient can go back and add more in their own words.

**Confirmation (`/confirmation`)**
- Final review of all cards in the patient's language, each with its pictogram.
- The patient marks each item correct or wrong. Items marked wrong are removed before sharing.
- Read aloud automatically if the patient chose that at onboarding.
- Option to mark the summary as urgent.
- An explicit "Share with my doctor" button. Nothing is shared before this is pressed.

**History (`/history`)** (new)
- Past summaries, newest first. Drafts can be resumed.

### 5.2 Doctor

**Dashboard (`/dashboard`)**
- Queue of newly shared summaries.
- A summary is flagged if the patient marked it urgent or rated pain as high. "High" is 7 or above on the 0 to 10 scale by default.
- Flagged summaries are sorted to the top.

**Patients (`/patients`)**
- Searchable list of the doctor's patients.

**Patient detail (`/patients/[id]`)** (new)
- The structured summary in English. Each item shows the patient's original words or pictograms, which parts were translated by AI, which model structured it, and when the patient confirmed it.
- The original inputs, so the doctor can check the AI's work:
  - transcript (audio is transcribed and then discarded, never stored)
  - typed text
  - the exact pictograms tapped
- The patient's communication needs, for example "uses pictograms, prefers yes/no questions".
- What changed since the patient's previous summary (pain level, new symptoms, symptoms no longer mentioned), compared in code with no AI.
- If the summary answers the doctor's earlier questions, those questions.
- **Respond** (see F14):
  - Choose a next step from a fixed list (urgent care now, come in today, book an appointment, discuss at the next visit, no action needed). The patient sees it as a fixed, pre-translated phrase in their language. No AI.
  - Send up to 3 follow-up questions. MedGemma can draft them, shaped to the patient's communication needs (yes/no questions if the patient prefers them); the doctor edits them. Gemini translates them into the patient's language and back into English, so the doctor can check the meaning before sending. A rough check warns when the back-translation drifts. The patient answers by speech, text or pictograms; the answer is a new summary, confirmed by the patient like any other, linked to the first one.
  - A private note, visible only to that doctor (not the patient, other doctors or admins).
  - Sending marks the summary reviewed. "Mark as reviewed" alone is still available.

### 5.3 Administrator

Admin screens live in an `(admin)` route group (new).

**Users and roles (`/admin/users`)**
- Create, suspend, and delete users.
- Assign roles and doctor-patient access.

**Doctor approval (`/admin/approvals`)**
- Pending doctor accounts, with approve or reject actions.

**Pictogram library (`/admin/pictograms`)**
- Add, edit, and retire pictograms: body areas, symptom icons, pain faces, and duration options.
- Edit labels in each supported language.

**Audit log (`/admin/audit`)**
- Who viewed which summary, and when.
- Filter by user, patient, and date.

## 6. User flows

**Patient**
1. Log in and complete onboarding.
2. Describe symptoms on Communicate (speech or text) or Pictograms, or both.
3. Review the symptom cards in their own language, edit or remove cards, and read what the doctor may ask.
4. On Confirmation, mark each item correct or wrong, optionally mark it urgent, and press "Share with my doctor".
5. Later, see past summaries on History.

**Doctor**
1. Log in and open the dashboard queue. Flagged summaries appear first.
2. Open a patient detail page.
3. Check the summary against the original inputs, and read the patient's communication needs.
4. Choose a next step, send follow-up questions if something is missing, and keep a private note if useful.
5. Conduct the consultation, adapting to those needs. Answers to follow-up questions arrive in the queue as new summaries.

**Administrator**
1. Log in to the admin area.
2. Approve or reject pending doctor accounts.
3. Manage users, roles, and doctor-patient access.
4. Maintain the pictogram library.
5. Review the audit log.

## 7. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| F1 | Login with role-based access (patient, doctor, administrator) | Must |
| F2 | Patient onboarding: communication mode, language, text size, high contrast, read-aloud | Must |
| F3 | Speech input with a large record button and an editable transcript | Must |
| F4 | Text input, usable without speech | Must |
| F5 | Pictogram input: body map, 0 to 10 pain scale with faces, symptom icons, duration | Must |
| F6 | Structured summary in which every item links to the patient's words or pictograms; items without evidence are dropped | Must |
| F7 | Patient can edit or remove any summary card | Must |
| F8 | Missing details listed as questions instead of guesses | Should |
| F9 | Confirmation in the patient's language: per-item correct/wrong, read-aloud, urgent option, explicit "Share with my doctor" | Must |
| F10 | Patient history of past summaries | Should |
| F11 | Doctor dashboard queue with urgent and high-pain flags | Must |
| F12 | Searchable patient list | Must |
| F13 | Patient detail with summary, original inputs (transcript, typed text, pictograms), provenance labels, and communication needs | Must |
| F14 | Doctor reply to the patient: next step, follow-up questions, private note | Built (section 13) |
| F15 | Admin user and role management, including doctor-patient access | Must |
| F16 | Admin approval of doctor accounts | Must |
| F17 | Admin pictogram library editing | Should |
| F18 | Audit log of who viewed which summary | Must |
| F19 | Multi-language input and output | Should |

## 8. Non-functional requirements

- **Accessibility:** WCAG 2.2 AA as a minimum, stricter on patient screens. Large touch targets, keyboard and screen-reader support, reduced-motion support, user-adjustable text size, and a high-contrast mode. Every patient screen must be usable through at least one of speech, text, or pictograms alone.
- **Demo status:** this is a hackathon demo. Every page shows a "Demo only, don't enter real medical information" notice.
- **Privacy:** share only confirmed summaries, restrict doctor access to assigned patients, and encrypt in transit. Collect no real name, date of birth, or health ID; users have a display name or pseudonym. Audio is processed for transcription and then discarded, never stored. No analytics, session-replay, or tracking tools.
- **Permissions:** the microphone is requested only when the patient taps "Speak", with a one-line explanation. No other browser permissions are requested.
- **Secrets:** the Supabase secret key and the Groq, Gemini, and Hugging Face tokens live only in the backend environment (`backend/.env`, Render settings), never behind `NEXT_PUBLIC_`. All AI calls run in the FastAPI backend.
- **Data access:** browsers only read, under RLS. All writes go through FastAPI, which checks role and ownership. A key that is ever committed must be revoked immediately, because a later commit does not remove it from git history.
- **Auditability:** every view of a summary by a doctor is written to the audit log.
- **Performance:** summary generation gives feedback within a few seconds, with visible loading states.
- **Reliability:** structuring falls back from MedGemma (Space, then laptop) to Gemini, labeled "Structured by Gemini (fallback)". Pictogram selections always work without AI.
- **Live demo resilience:** every AI route has a short timeout and a cached sample response. On timeout, rate limit, or error, the cached sample is returned (labeled as a sample) so the flow completes during the demo.
- **Usage limits:** AI routes are rate-limited per visitor and input length is capped. A spending cap is set in the AI provider's console.
- **Mobile first:** built for phone screens first, with tap targets of at least 48 by 48 px and no hover-only interactions. Tested on Android Chrome and iPhone Safari.
- **Speech:** the app records with `MediaRecorder` (webm on Chrome, mp4 on Safari) and transcribes with Whisper on the server. The typed-input path completes the whole flow on its own, because speech recognition is unreliable in a noisy hall.
- **Safety:** the summary schema has no diagnosis field. AI output is labeled as patient-reported and AI-assisted, with the model that produced it.

## 9. Routes

| Route group | Routes | Purpose |
|---|---|---|
| `(auth)` | `/login`, `/onboarding` | Authentication and patient setup |
| `(patient)` | `/communicate`, `/pictograms`, `/symptoms`, `/confirmation`, `/history` | Input, summary, confirmation, and history |
| `(doctor)` | `/dashboard`, `/patients`, `/patients/[id]` | Queue, patient list, and patient detail |
| `(admin)` | `/admin/users`, `/admin/approvals`, `/admin/pictograms`, `/admin/audit` | User management, doctor approval, pictogram library, audit log |
| root | `/` | Landing page |

Route groups in parentheses do not add a URL segment. Admin pages therefore live at `src/app/(admin)/admin/...` so their URLs keep the `/admin` prefix. Without it, the admin pictogram page would collide with the patient's `/pictograms`.

## 10. Design

Visual theme is taken from the supplied reference image (colors only):

- Soft pale blue-lavender backgrounds with a subtle gradient.
- White, heavily rounded cards with soft shadows.
- A saturated royal blue (`#1565F0` range) for primary surfaces and actions.
- Pill-shaped buttons and circular icon buttons.
- Large, bold-and-light mixed-weight headings in near-black navy.
- Muted slate-blue for secondary text.

The high-contrast mode replaces the muted and translucent colors with solid, high-contrast equivalents.

See `tech_stack.md` for the token implementation.

## 11. Success metrics

- A patient completes input, review, and confirmation in under 3 minutes.
- Doctors rate summaries as clear and usable in testing.
- Patients report that the confirmed summary matches what they meant.

## 12. Risks

| Risk | Mitigation |
|---|---|
| AI misinterprets input | Editable cards, mandatory confirmation, and original inputs visible to the doctor |
| AI invents a symptom | Every field needs evidence from the patient's words or taps; fields without it are dropped in code |
| Patient can't read the English summary | Fields translated back to the patient's language, with pictograms and read-aloud |
| Sensitive data exposure | Demo notice, no real identifiers, no stored audio, assigned-doctor access only, approved doctor accounts, audit log, server-side secrets |
| Leaked API key | Keys only in the backend environment, no `NEXT_PUBLIC_` prefix, backend-only AI calls, immediate revocation if committed |
| Speech recognition errors | Editable transcript, alternative input modes |
| Urgent cases missed | Urgent and high-pain flags at the top of the doctor queue |
| AI API fails during the live demo | Short timeouts and cached sample responses on every AI route |
| Audience or misuse runs up AI costs | Per-visitor rate limits, input length caps, provider spending cap |
| Microphone or speech recognition fails on a phone or in a noisy hall | Typed-input path that works on its own |
| MedGemma host is down or out of quota | Ollama laptop backup, then Gemini (labeled), then the cached demo summary |

## 13. Open decisions

- **Doctor reply (F14):** decided and built. The AI still never talks to the patient on its own: next steps are fixed phrases with no AI; follow-up questions are the doctor's words (MedGemma only drafts them for the doctor), translated by Gemini and sent only after the doctor has compared the back-translation. The patient sees "Translated automatically" on them. MedGemma never suggests a diagnosis, condition, test or treatment; questions that name a condition the patient didn't mention, or give advice, are dropped in code.
- **Hackathon domain:** announced at T. This framing fits if the domain touches health, accessibility, or inclusion.
