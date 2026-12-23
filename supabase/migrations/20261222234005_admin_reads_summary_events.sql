-- Live admin dashboard: let active admins receive public.summary_events through Realtime.
--
-- summary_events holds metadata only (summary id, patient id, status, time); it never contains
-- what the patient wrote, the draft, the confirmed content or translations. The dashboard uses an
-- event only as a signal to refetch GET /admin/stats, which returns counts. Admins still have no
-- access to public.summaries itself.

create policy "events: admin reads all" on public.summary_events for select to authenticated
  using ((select private.is_admin()));
