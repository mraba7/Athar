-- Server-only settings for the push sender: vapid_public, vapid_private, vapid_subject and
-- cron_secret (values set in the SQL editor, never committed). Only the service role reads them.
create table public.app_secrets (
  name  text primary key,
  value text not null
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;

-- Scheduling and outgoing HTTP (on Supabase; absent from the in-memory test database).
do $$ begin
  if exists (select from pg_available_extensions where name = 'pg_cron') then create extension if not exists pg_cron; end if;
  if exists (select from pg_available_extensions where name = 'pg_net') then create extension if not exists pg_net; end if;
end $$;

-- Every five minutes: send what is due (project address set for the live project).
-- select cron.schedule('athar-push', '*/5 * * * *', $$
--   select net.http_post(url := 'https://<project>.supabase.co/functions/v1/push',
--     headers := jsonb_build_object('content-type', 'application/json',
--       'x-cron-secret', (select value from public.app_secrets where name = 'cron_secret')),
--     body := '{}'::jsonb);
-- $$);
