-- What a doctor does after reading a summary.
--
--   * doctor_responses: one per summary. A next step chosen from a fixed list (shown to the patient
--     as a fixed phrase in their language, no AI) and up to 3 follow-up questions. Each question
--     keeps the doctor's English and the patient-language text the doctor approved after seeing a
--     back-translation. The patient reads their own responses; doctors use FastAPI; admins have no
--     policy, so they can't read them (same rule as summary content).
--   * doctor_notes: a private note per doctor per summary. No browser grant at all: only the
--     note's author reads it, through FastAPI.
--   * summaries.follow_up_of: a summary written to answer a doctor's questions points at the
--     summary those questions were about.
--
-- Browsers still never write: FastAPI inserts and updates with the secret key after checking the
-- doctor is approved and assigned to the patient.

create table public.doctor_responses (
  summary_id uuid primary key references public.summaries (id) on delete cascade,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  doctor_id  uuid references public.profiles (id) on delete set null,
  next_step  text check (next_step in ('come_today', 'book_appointment', 'urgent_care', 'discuss_at_visit', 'no_action')),
  -- [{ "en": "...", "text": "<patient language>", "translation_by": "ai" | "none" | "demo-sample" }]
  questions  jsonb not null default '[]'::jsonb check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) <= 3),
  language   text not null default 'en',
  sent_at    timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint doctor_responses_not_empty check (next_step is not null or jsonb_array_length(questions) > 0),
  constraint doctor_responses_size check (pg_column_size(questions) <= 8192)
);
create index doctor_responses_patient_idx on public.doctor_responses (patient_id, sent_at desc);

alter table public.doctor_responses enable row level security;
revoke all on public.doctor_responses from anon, authenticated;
grant select on public.doctor_responses to authenticated;

create policy "responses: patient reads own" on public.doctor_responses for select to authenticated
  using ((select auth.uid()) = patient_id);

create table public.doctor_notes (
  summary_id uuid not null references public.summaries (id) on delete cascade,
  doctor_id  uuid not null references public.profiles (id) on delete cascade,
  note       text not null check (char_length(note) between 1 and 2000),
  updated_at timestamptz not null default now(),
  primary key (summary_id, doctor_id)
);

alter table public.doctor_notes enable row level security;
revoke all on public.doctor_notes from anon, authenticated;
-- No select grant and no policy: notes are read only through FastAPI, by their author.

alter table public.summaries
  add column follow_up_of uuid references public.summaries (id) on delete set null;
create index summaries_follow_up_idx on public.summaries (follow_up_of) where follow_up_of is not null;

-- The patient's history refreshes when a response arrives: touch the status-only event row so the
-- existing Realtime subscription fires (no content is published).
create or replace function private.doctor_responses_emit_event()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.summary_events set updated_at = now() where summary_id = new.summary_id;
  return null;
end;
$$;
revoke all on function private.doctor_responses_emit_event() from public;

create trigger doctor_responses_emit_event
  after insert or update on public.doctor_responses
  for each row execute function private.doctor_responses_emit_event();
