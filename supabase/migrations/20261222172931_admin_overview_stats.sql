-- Admin dashboard numbers, computed in the database so no summary content ever leaves it.
--
-- public.admin_overview(p_days) returns one jsonb object of counts and per-day series. It reads
-- only metadata columns: status, timestamps, language, structured_by, urgent, max_pain and the
-- list of input modes. It never selects patient words, drafts, confirmed content, evidence or
-- translations, and it returns no row ids or user ids.
--
-- Only the backend (service_role) may call it. FastAPI GET /admin/stats checks the caller is an
-- admin first, the same as every other admin route.

create or replace function public.admin_overview(p_days integer default 30)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with
  params as (
    select least(greatest(coalesce(p_days, 30), 1), 365) as days
  ),
  bounds as (
    select days, (current_date - (days - 1))::date as first_day from params
  ),
  day_series as (
    select generate_series(b.first_day, current_date, interval '1 day')::date as day from bounds b
  ),
  people as (
    select p.role, p.approved, p.suspended, p.requested_role, p.created_at,
           coalesce(u.is_anonymous, false) as is_guest
    from public.profiles p
    left join auth.users u on u.id = p.id
  ),
  recent as (
    select s.status, s.created_at, s.shared_at, s.reviewed_at, s.patient_language, s.structured_by,
           s.urgent, s.max_pain, s.flagged,
           coalesce(array(select jsonb_array_elements_text(s.inputs -> 'input_modes')), '{}') as modes
    from public.summaries s, bounds b
    where s.created_at >= b.first_day
  )
  select jsonb_build_object(
    'days', (select days from params),
    'generated_at', now(),

    'users', jsonb_build_object(
      'total', (select count(*) from people),
      'patients', (select count(*) from people where role = 'patient'),
      'guests', (select count(*) from people where role = 'patient' and is_guest),
      'doctors', (select count(*) from people where role = 'doctor'),
      'doctors_unapproved', (select count(*) from people where role = 'doctor' and not approved),
      'admins', (select count(*) from people where role = 'admin'),
      'suspended', (select count(*) from people where suspended),
      'doctor_requests', (select count(*) from people where role = 'patient' and requested_role = 'doctor'),
      'new_in_period', (select count(*) from people, bounds b where created_at >= b.first_day),
      'patients_without_doctor', (
        select count(*) from public.profiles p
        where p.role = 'patient'
          and not exists (select 1 from public.care_assignments a where a.patient_id = p.id)
      )
    ),

    'signups_by_day', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'day', d.day,
        'registered', (select count(*) from people where created_at::date = d.day and not is_guest),
        'guests', (select count(*) from people where created_at::date = d.day and is_guest)
      ) order by d.day), '[]'::jsonb)
      from day_series d
    ),

    'summaries', jsonb_build_object(
      'total', (select count(*) from public.summaries),
      'in_period', (select count(*) from recent),
      'by_status', (
        select coalesce(jsonb_object_agg(status, n), '{}'::jsonb)
        from (select status, count(*) as n from public.summaries group by status) t
      ),
      'waiting_review', (select count(*) from public.summaries where status = 'shared'),
      'flagged_waiting', (select count(*) from public.summaries where status = 'shared' and flagged),
      'urgent_in_period', (select count(*) from recent where urgent),
      'median_review_minutes', (
        select round((percentile_cont(0.5) within group (
          order by extract(epoch from (reviewed_at - shared_at)) / 60.0))::numeric, 1)
        from public.summaries
        where reviewed_at is not null and shared_at is not null
      )
    ),

    'summaries_by_day', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'day', d.day,
        'created', (select count(*) from recent where created_at::date = d.day),
        'shared', (select count(*) from recent where shared_at::date = d.day),
        'reviewed', (select count(*) from recent where reviewed_at::date = d.day)
      ) order by d.day), '[]'::jsonb)
      from day_series d
    ),

    'input_modes', (
      select jsonb_build_object(
        'speech', count(*) filter (where 'speech' = any(modes)),
        'text', count(*) filter (where 'text' = any(modes)),
        'pictogram', count(*) filter (where 'pictogram' = any(modes))
      )
      from recent
    ),

    'languages', (
      select coalesce(jsonb_agg(jsonb_build_object('language', patient_language, 'count', n) order by n desc), '[]'::jsonb)
      from (select patient_language, count(*) as n from recent group by patient_language) t
    ),

    'structured_by', (
      select coalesce(jsonb_object_agg(coalesce(structured_by, 'not_structured'), n), '{}'::jsonb)
      from (select structured_by, count(*) as n from recent group by structured_by) t
    ),

    'pain_levels', (
      select coalesce(jsonb_agg(jsonb_build_object('level', lvl, 'count',
        (select count(*) from recent where max_pain = lvl)) order by lvl), '[]'::jsonb)
      from generate_series(0, 10) as lvl
    ),

    'pictograms', (
      select coalesce(jsonb_object_agg(category, n), '{}'::jsonb)
      from (select category, count(*) as n from public.pictograms where active group by category) t
    ),

    'contact_messages_in_period', (
      select count(*) from public.contact_messages c, bounds b where c.created_at >= b.first_day
    ),

    'audit_actions', (
      select coalesce(jsonb_agg(jsonb_build_object('action', action, 'count', n) order by n desc), '[]'::jsonb)
      from (
        select a.action, count(*) as n
        from public.audit_log a, bounds b
        where a.created_at >= b.first_day
        group by a.action
      ) t
    )
  );
$$;

revoke all on function public.admin_overview(integer) from public, anon, authenticated;
grant execute on function public.admin_overview(integer) to service_role;
