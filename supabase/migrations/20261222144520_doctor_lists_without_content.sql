-- Doctors can no longer read summary content straight from Supabase.
--
-- Before: the RLS policy "summaries: doctor reads shared of assigned patients" let an assigned
-- doctor select EVERY column of a shared summary (original_text, inputs, draft_content, localized,
-- confirmed_content) with the publishable key. That skipped the audit log (plan D5) and broke the
-- contract in docs/api.md that doctors never get draft_content or localized.
--
-- After:
--   * Doctors have no select policy on public.summaries at all.
--   * Doctor lists (queue, patient list, one patient's history) call public.doctor_summary_list(),
--     which returns metadata plus the chief complaint label only. No patient words, no evidence,
--     no drafts, no translations.
--   * Full content is only available through FastAPI GET /doctor/summaries/{id}, which writes a
--     summary.view audit entry.
--   * Live updates keep using public.summary_events (summary id + status only).
--
-- The chief complaint label (e.g. "Chest pain") is a deliberate triage exception so the queue can
-- be sorted by eye. It is the patient-confirmed value only, never the evidence quote.

drop policy if exists "summaries: doctor reads shared of assigned patients" on public.summaries;

create or replace function public.doctor_summary_list(
  p_patient_id uuid default null,
  p_limit integer default 200
)
returns table (
  id               uuid,
  patient_id       uuid,
  status           text,
  patient_language text,
  structured_by    text,
  translation_by   text,
  urgent           boolean,
  max_pain         smallint,
  flagged          boolean,
  confirmed_at     timestamptz,
  shared_at        timestamptz,
  reviewed_at      timestamptz,
  created_at       timestamptz,
  input_modes      text[],
  chief_complaint  text
)
language sql stable security definer set search_path = ''
as $$
  select
    s.id, s.patient_id, s.status, s.patient_language, s.structured_by, s.translation_by,
    s.urgent, s.max_pain, s.flagged, s.confirmed_at, s.shared_at, s.reviewed_at, s.created_at,
    coalesce(array(select jsonb_array_elements_text(s.inputs -> 'input_modes')), '{}'),
    s.confirmed_content -> 'chief_complaint' ->> 'value'
  from public.summaries s
  where s.status in ('shared', 'reviewed')
    -- Approved, active doctor assigned to this patient (same check the old policy used).
    and private.is_assigned_doctor(s.patient_id)
    and (p_patient_id is null or s.patient_id = p_patient_id)
  -- 'shared' sorts after 'reviewed', so descending keeps new ones inside the limit.
  order by s.status desc, s.flagged desc, s.shared_at desc nulls last
  limit least(greatest(coalesce(p_limit, 200), 1), 500);
$$;

revoke all on function public.doctor_summary_list(uuid, integer) from public, anon;
grant execute on function public.doctor_summary_list(uuid, integer) to authenticated;
