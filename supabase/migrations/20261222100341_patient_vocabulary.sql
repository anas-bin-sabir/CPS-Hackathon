-- Personal vocabulary: TACIT learns each patient's words from their own transcript corrections.
--
-- When a patient fixes what Whisper heard, the backend stores the (heard -> said) pair here. On the
-- next recording, the patient's most-used corrected words are passed to Whisper as a hint, so
-- recognition gets better the more they use it. Only the patient's own speech is ever stored, and
-- only the short corrected phrases, never the full transcript.

create table public.vocabulary (
  id          bigint generated always as identity primary key,
  patient_id  uuid not null references public.profiles (id) on delete cascade,
  language    text not null check (char_length(language) between 2 and 12),
  heard       text not null check (char_length(heard) between 1 and 80),
  said        text not null check (char_length(said) between 1 and 80),
  uses        integer not null default 1 check (uses > 0),
  updated_at  timestamptz not null default now(),
  unique (patient_id, language, heard, said)
);
create index vocabulary_patient_idx on public.vocabulary (patient_id, language, uses desc);

alter table public.vocabulary enable row level security;
revoke all on public.vocabulary from anon, authenticated;
grant select on public.vocabulary to authenticated;

-- Patients can see what TACIT has learned about them. Nobody else can, including doctors and admins.
create policy "vocabulary: patient reads own" on public.vocabulary for select to authenticated
  using ((select auth.uid()) = patient_id);
