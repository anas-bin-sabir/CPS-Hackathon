-- Messages from the landing page contact form.
--
-- Written only by the backend (POST /contact, rate-limited). Browsers can't insert or read them;
-- admins read them in the Supabase dashboard or through RLS. Minimal data: an optional name, an
-- email to reply to, a topic and the message. The form asks people not to include health details.

create table public.contact_messages (
  id         bigint generated always as identity primary key,
  name       text check (char_length(name) <= 80),
  email      text not null check (char_length(email) between 3 and 200 and email like '%_@_%'),
  topic      text not null check (topic in ('general', 'demo', 'feedback', 'accessibility')),
  message    text not null check (char_length(message) between 10 and 2000),
  created_at timestamptz not null default now()
);
create index contact_messages_created_idx on public.contact_messages (created_at desc);

alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from anon, authenticated;
grant select on public.contact_messages to authenticated;

create policy "contact: admin reads" on public.contact_messages for select to authenticated
  using ((select private.is_admin()));
