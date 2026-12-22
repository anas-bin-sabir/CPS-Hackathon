-- Summary lifecycle, draft/confirmed snapshots, and the shared demo doctor.
--
-- One table that still guarantees what separate tables would:
--   * status follows draft -> processing -> awaiting_confirmation -> confirmed -> shared -> reviewed
--     (plus failed). A trigger refuses any other change;
--   * `inputs` keeps the patient's own words and pictogram taps (for the doctor to check the AI);
--   * `draft_content` is what the patient is working on; `confirmed_content` is the snapshot they
--     approved. Editing after confirming clears the snapshot and resets the status;
--   * doctors can only see rows that are shared or reviewed, and for those rows the draft is
--     forced to equal the confirmed snapshot, so a doctor can only ever read confirmed content.

-- ---------------------------------------------------------------------------
-- summaries: columns
-- ---------------------------------------------------------------------------

alter table public.summaries
  add column inputs jsonb not null default '{}'::jsonb,
  add column confirmed_content jsonb,
  add column failure_reason text check (char_length(failure_reason) <= 200),
  add column reviewed_at timestamptz,
  add column reviewed_by uuid references public.profiles (id) on delete set null;

alter table public.summaries rename column structured to draft_content;

-- Move the separate input columns into `inputs`.
update public.summaries set inputs = jsonb_build_object(
  'original_text', original_text,
  'translated_text', translated_text,
  'input_modes', to_jsonb(input_modes),
  'pictograms', pictograms
);

alter table public.summaries
  drop column original_text,
  drop column translated_text,
  drop column input_modes,
  drop column pictograms;

alter table public.summaries
  add constraint summaries_inputs_size check (pg_column_size(inputs) <= 32768);

-- Rows shared under the old schema were confirmed by the patient: snapshot them.
update public.summaries
  set confirmed_content = draft_content,
      confirmed_at = coalesce(confirmed_at, shared_at, now())
  where status = 'shared';
update public.summaries set confirmed_at = null where status <> 'shared';

alter table public.summaries drop constraint summaries_status_check;
update public.summaries set status = 'awaiting_confirmation' where status = 'draft' and draft_content is not null;
alter table public.summaries add constraint summaries_status_check check (status in (
  'draft', 'processing', 'failed', 'awaiting_confirmation', 'confirmed', 'shared', 'reviewed'
));

-- A confirmed snapshot exists exactly when the status says the patient confirmed.
alter table public.summaries add constraint summaries_confirmed_snapshot check (
  case
    when status in ('confirmed', 'shared', 'reviewed')
      then confirmed_content is not null and confirmed_at is not null
    else confirmed_content is null and confirmed_at is null
  end
);

-- Once shared, the draft must equal what the patient confirmed, so nothing unconfirmed can leak.
alter table public.summaries add constraint summaries_shared_is_confirmed check (
  status not in ('shared', 'reviewed') or draft_content = confirmed_content
);

alter table public.summaries add constraint summaries_shared_at check (
  (status in ('shared', 'reviewed')) = (shared_at is not null)
);

alter table public.summaries add constraint summaries_reviewed check (
  (status = 'reviewed') = (reviewed_at is not null)
);

drop index if exists public.summaries_queue_idx;
create index summaries_queue_idx on public.summaries (flagged desc, shared_at desc)
  where status in ('shared', 'reviewed');

-- ---------------------------------------------------------------------------
-- summaries: lifecycle trigger (the single place status rules live in the database)
-- ---------------------------------------------------------------------------

create or replace function private.summaries_lifecycle()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();

  -- Shared or reviewed content is frozen.
  if old.status in ('shared', 'reviewed')
     and (new.draft_content is distinct from old.draft_content
          or new.confirmed_content is distinct from old.confirmed_content
          or new.inputs is distinct from old.inputs
          or new.localized is distinct from old.localized) then
    raise exception 'summary is already shared and can no longer change'
      using errcode = 'check_violation';
  end if;

  -- Editing after confirming clears the snapshot and sends the patient back to confirm.
  if old.status = 'confirmed' and new.status = 'confirmed'
     and new.draft_content is distinct from old.draft_content then
    new.confirmed_content := null;
    new.confirmed_at := null;
    new.status := 'awaiting_confirmation';
  end if;

  if new.status is distinct from old.status and not (
       (old.status = 'draft'                 and new.status = 'processing')
    or (old.status = 'failed'                and new.status = 'processing')
    or (old.status = 'processing'            and new.status in ('awaiting_confirmation', 'failed'))
    or (old.status = 'awaiting_confirmation' and new.status in ('processing', 'draft', 'confirmed'))
    or (old.status = 'confirmed'             and new.status in ('awaiting_confirmation', 'shared'))
    or (old.status = 'shared'                and new.status = 'reviewed')
  ) then
    raise exception 'invalid status change % -> %', old.status, new.status
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger summaries_lifecycle
  before update on public.summaries
  for each row execute function private.summaries_lifecycle();

-- New rows always start as drafts.
alter table public.summaries alter column status set default 'draft';

-- ---------------------------------------------------------------------------
-- Doctors see shared and reviewed summaries of their assigned patients only.
-- ---------------------------------------------------------------------------

drop policy "summaries: doctor reads shared of assigned patients" on public.summaries;
create policy "summaries: doctor reads shared of assigned patients" on public.summaries for select to authenticated
  using (status in ('shared', 'reviewed') and (select private.is_assigned_doctor(patient_id)));

-- ---------------------------------------------------------------------------
-- Shared demo doctor. "Try as doctor" signs every judge into this one account (the backend
-- creates it on first use), and every new guest patient is assigned to it, so all judges see one
-- queue. Patients use pseudonyms, so a shared queue is fine for the demo.
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column is_guest boolean not null default false,
  add column is_demo_doctor boolean not null default false;

create unique index profiles_one_demo_doctor on public.profiles (is_demo_doctor) where is_demo_doctor;

create or replace function private.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  demo_doctor uuid;
begin
  insert into public.profiles (id, is_guest) values (new.id, coalesce(new.is_anonymous, false));

  if coalesce(new.is_anonymous, false) then
    select id into demo_doctor from public.profiles where is_demo_doctor limit 1;
    if demo_doctor is not null then
      insert into public.care_assignments (doctor_id, patient_id)
      values (demo_doctor, new.id)
      on conflict do nothing;
    end if;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Realtime through a metadata-only table.
--
-- Realtime sends whole rows and RLS filters rows, not columns, so publishing `summaries` would
-- push patient-only columns (draft_content, localized) to a doctor's browser. Instead the browser
-- listens to `summary_events`, which only says "this summary changed to this status", then refetches
-- through the normal column-limited queries.
-- ---------------------------------------------------------------------------

alter publication supabase_realtime drop table public.summaries;

create table public.summary_events (
  summary_id uuid primary key references public.summaries (id) on delete cascade,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  status     text not null,
  updated_at timestamptz not null default now()
);
create index summary_events_patient_idx on public.summary_events (patient_id);

alter table public.summary_events enable row level security;
revoke all on public.summary_events from anon, authenticated;
grant select on public.summary_events to authenticated;

create policy "events: patient reads own" on public.summary_events for select to authenticated
  using ((select auth.uid()) = patient_id);
create policy "events: doctor reads shared of assigned patients" on public.summary_events for select to authenticated
  using (status in ('shared', 'reviewed') and (select private.is_assigned_doctor(patient_id)));

create or replace function private.summaries_emit_event()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.summary_events (summary_id, patient_id, status, updated_at)
  values (new.id, new.patient_id, new.status, now())
  on conflict (summary_id) do update
    set status = excluded.status, updated_at = excluded.updated_at;
  return null;
end;
$$;
revoke all on function private.summaries_emit_event() from public;

create trigger summaries_emit_event
  after insert or update on public.summaries
  for each row execute function private.summaries_emit_event();

insert into public.summary_events (summary_id, patient_id, status, updated_at)
  select id, patient_id, status, updated_at from public.summaries
  on conflict (summary_id) do nothing;

alter publication supabase_realtime add table public.summary_events;
