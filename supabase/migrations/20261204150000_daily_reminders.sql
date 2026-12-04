-- Daily reminders the visitor chose (after Fajr, after Asr, after Maghrib, before sleep).
-- The phone knows its prayer times and which seed fits each time, so it sends the next few
-- days as rows { at, seed, slot }; every visit replaces the rows still to come.
-- Also: the language each person reads in, so notifications are written in it.

alter table public.profiles add column if not exists lang text not null default 'ar' check (lang in ('ar', 'en'));

create table public.daily_reminders (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  due_at  timestamptz not null,
  seed    smallint not null check (seed between 1 and 999),
  slot    text not null check (slot in ('fajr', 'asr', 'maghrib', 'sleep')),
  sent_at timestamptz,
  primary key (user_id, due_at)
);
create index daily_due on public.daily_reminders (due_at) where sent_at is null;
alter table public.daily_reminders enable row level security;
revoke all on public.daily_reminders from anon, authenticated;

-- Replace my coming daily reminders. p_items: [{ "at": iso time, "seed": n, "slot": k }], at most
-- 32 rows, each within the next nine days. An empty list turns daily reminders off.
create function public.set_daily(p_items jsonb, p_lang text) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform public.my_code();
  update public.profiles set lang = case when p_lang in ('ar', 'en') then p_lang else 'ar' end where user_id = auth.uid();
  delete from public.daily_reminders where user_id = auth.uid() and sent_at is null;
  if jsonb_typeof(p_items) <> 'array' then return 0; end if;
  insert into public.daily_reminders (user_id, due_at, seed, slot)
    select auth.uid(), (i->>'at')::timestamptz, (i->>'seed')::smallint, i->>'slot'
      from (select i from jsonb_array_elements(p_items) i limit 32) x
     where (i->>'at')::timestamptz > now() and (i->>'at')::timestamptz < now() + interval '9 days'
       and (i->>'seed')::int between 1 and 999 and i->>'slot' in ('fajr', 'asr', 'maghrib', 'sleep')
    on conflict (user_id, due_at) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- My language alone (for pledge reminders and "a new leaf grew").
create function public.set_lang(p_lang text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform public.my_code();
  update public.profiles set lang = case when p_lang in ('ar', 'en') then p_lang else 'ar' end where user_id = auth.uid();
  return true;
end $$;

-- The sender now also gets daily reminders and each person's language. The old version keeps
-- its name with _v1 so nothing that called it breaks during the switch.
alter function public.due_pushes() rename to due_pushes_v1;
create function public.due_pushes() returns table (endpoint text, p256dh text, auth text, kind text, seed int, leaves int, lang text, slot text)
language plpgsql security definer set search_path = '' as $$
declare r record; n int;
begin
  for r in update public.reminders m set sent_at = now()
            where m.sent_at is null and m.due_at <= now()
              and exists (select 1 from public.push_subs s where s.user_id = m.user_id)
        returning m.user_id, m.seed loop
    return query select s.endpoint, s.p256dh, s.auth, 'remind'::text, r.seed::int, 0, p.lang, ''::text
      from public.push_subs s join public.profiles p using (user_id) where s.user_id = r.user_id;
  end loop;
  -- A daily reminder more than two hours late is dropped, not sent at the wrong time.
  for r in update public.daily_reminders d set sent_at = now()
            where d.sent_at is null and d.due_at <= now()
        returning d.user_id, d.seed, d.slot, d.due_at loop
    if r.due_at > now() - interval '2 hours' then
      return query select s.endpoint, s.p256dh, s.auth, 'daily'::text, r.seed::int, 0, p.lang, r.slot
        from public.push_subs s join public.profiles p using (user_id) where s.user_id = r.user_id;
    end if;
  end loop;
  delete from public.daily_reminders where sent_at < now() - interval '3 days';
  for r in select p.user_id, p.leaves_seen, p.lang from public.profiles p join public.push_subs s using (user_id)
            where p.grown_at is null or p.grown_at < now() - interval '6 hours' loop
    n := public.leaves_of(r.user_id);
    if n > r.leaves_seen then
      update public.profiles set leaves_seen = n, grown_at = now() where user_id = r.user_id;
      return query select s.endpoint, s.p256dh, s.auth, 'grow'::text, 0, n - r.leaves_seen, r.lang, ''::text
        from public.push_subs s where s.user_id = r.user_id;
    end if;
  end loop;
end $$;

revoke all on function public.set_daily(jsonb, text), public.set_lang(text), public.due_pushes(), public.due_pushes_v1()
  from public, anon, authenticated;
grant execute on function public.set_daily(jsonb, text), public.set_lang(text) to authenticated;
do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant execute on function public.due_pushes() to service_role;
  end if;
end $$;
