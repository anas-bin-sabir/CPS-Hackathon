-- TACIT initial schema
--
-- Access model:
--   * Browsers READ through supabase-js with the publishable key. RLS decides what each user sees.
--   * Browsers never WRITE. All inserts, updates and deletes go through FastAPI, which uses the
--     secret key (bypasses RLS) and checks ownership and role in code.
--   * Roles live in public.profiles, never in user_metadata (user-editable).

create schema if not exists private;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  display_name   text not null default 'Guest' check (char_length(display_name) between 1 and 40),
  role           text not null default 'patient' check (role in ('patient', 'doctor', 'admin')),
  -- Doctors cannot see patient data until an admin approves them.
  requested_role text check (requested_role in ('doctor')),
  approved       boolean not null default false,
  suspended      boolean not null default false,
  -- Onboarding: preferred_mode, language, text_size, high_contrast, read_aloud
  preferences    jsonb not null default '{}'::jsonb,
  -- Free text such as "uses pictograms, prefers yes/no questions"
  communication_needs text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table public.care_assignments (
  doctor_id  uuid not null references public.profiles (id) on delete cascade,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (doctor_id, patient_id)
);
create index care_assignments_patient_idx on public.care_assignments (patient_id);

create table public.summaries (
  id                uuid primary key default gen_random_uuid(),
  patient_id        uuid not null references public.profiles (id) on delete cascade,
  status            text not null default 'draft' check (status in ('draft', 'shared')),
  patient_language  text not null default 'en',
  input_modes       text[] not null default '{}',
  original_text     text check (char_length(original_text) <= 4000),
  translated_text   text check (char_length(translated_text) <= 8000),
  -- Exact pictograms tapped: [{ "id": "pictogram:chest", "category": "body", "arasaac_id": 1234 }]
  pictograms        jsonb not null default '[]'::jsonb,
  -- Structured summary (see docs/api.md). Has no diagnosis field.
  structured        jsonb,
  -- Patient-language rendering of each field, for confirmation
  localized         jsonb,
  -- 'medgemma-space' | 'medgemma-ollama' | 'gemini-fallback' | 'demo-sample' | 'pictograms-only'
  structured_by     text,
  translation_by    text check (translation_by in ('ai', 'none', 'demo-sample')),
  -- { "<field key>": "correct" | "wrong" }
  item_confirmations jsonb not null default '{}'::jsonb,
  urgent            boolean not null default false,
  max_pain          smallint check (max_pain between 0 and 10),
  flagged           boolean generated always as (urgent or coalesce(max_pain, 0) >= 7) stored,
  confirmed_at      timestamptz,
  shared_at         timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index summaries_patient_idx on public.summaries (patient_id, created_at desc);
create index summaries_queue_idx on public.summaries (status, flagged desc, shared_at desc);

-- Library managed by admins. ARASAAC pictograms (CC BY-NC-SA, credit required).
create table public.pictograms (
  id          text primary key,            -- e.g. 'pictogram:chest'
  category    text not null check (category in ('body', 'pain', 'symptom', 'duration')),
  arasaac_id  integer,
  labels      jsonb not null default '{}'::jsonb,  -- { "en": "Chest", "ur": "سینہ" }
  value       text,                        -- e.g. '7' for pain, '2 days' for duration
  sort_order  integer not null default 0,
  active      boolean not null default true,
  updated_at  timestamptz not null default now()
);

-- Who viewed which summary. Metadata only, never summary content.
create table public.audit_log (
  id         bigint generated always as identity primary key,
  actor_id   uuid references public.profiles (id) on delete set null,
  action     text not null,               -- 'summary.view', 'user.role', 'doctor.approve', ...
  summary_id uuid references public.summaries (id) on delete set null,
  target_id  uuid,
  created_at timestamptz not null default now()
);
create index audit_log_created_idx on public.audit_log (created_at desc);

-- ---------------------------------------------------------------------------
-- Helper functions (private schema, not exposed through the Data API)
-- ---------------------------------------------------------------------------

create or replace function private.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin' and not suspended
  );
$$;

create or replace function private.is_assigned_doctor(p_patient uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.care_assignments a
    join public.profiles d on d.id = a.doctor_id
    where a.doctor_id = (select auth.uid())
      and a.patient_id = p_patient
      and d.role = 'doctor' and d.approved and not d.suspended
  );
$$;

revoke all on schema private from public;
grant usage on schema private to authenticated;
revoke all on all functions in schema private from public;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.is_assigned_doctor(uuid) to authenticated;

-- Create a profile for every new auth user. Everyone starts as an unapproved patient.
create or replace function private.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- Grants: read-only for browsers. No insert/update/delete at all.
-- ---------------------------------------------------------------------------

revoke all on public.profiles, public.care_assignments, public.summaries,
              public.pictograms, public.audit_log from anon, authenticated;

grant select on public.profiles, public.care_assignments, public.summaries,
               public.pictograms, public.audit_log to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles         enable row level security;
alter table public.care_assignments enable row level security;
alter table public.summaries        enable row level security;
alter table public.pictograms       enable row level security;
alter table public.audit_log        enable row level security;

-- profiles: yourself, your assigned patients (doctor), your assigned doctors (patient), everyone (admin)
create policy "profiles: read own" on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "profiles: doctor reads assigned patients" on public.profiles for select to authenticated
  using ((select private.is_assigned_doctor(id)));

create policy "profiles: patient reads assigned doctors" on public.profiles for select to authenticated
  using (
    role = 'doctor' and approved and not suspended
    and exists (
      select 1 from public.care_assignments a
      where a.patient_id = (select auth.uid()) and a.doctor_id = profiles.id
    )
  );

create policy "profiles: admin reads all" on public.profiles for select to authenticated
  using ((select private.is_admin()));

-- care_assignments
create policy "assignments: read own" on public.care_assignments for select to authenticated
  using ((select auth.uid()) in (doctor_id, patient_id) or (select private.is_admin()));

-- summaries: the patient sees their own; an approved assigned doctor sees shared ones.
-- Admins get no policy here, so they cannot read summary content.
create policy "summaries: patient reads own" on public.summaries for select to authenticated
  using ((select auth.uid()) = patient_id);

create policy "summaries: doctor reads shared of assigned patients" on public.summaries for select to authenticated
  using (status = 'shared' and (select private.is_assigned_doctor(patient_id)));

-- pictograms: any signed-in user reads the active library; admins also see retired ones
create policy "pictograms: read active" on public.pictograms for select to authenticated
  using (active or (select private.is_admin()));

-- audit_log: admins only
create policy "audit: admin reads" on public.audit_log for select to authenticated
  using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- Realtime: doctor queue and patient status updates. Realtime respects RLS.
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.summaries;
