-- Adhkar reminders: morning, evening, before sleep and after the prayers, at the time each person
-- chooses (or by their prayer times). They live beside the daily seed reminders, in the same
-- table: the phone works out the next few days and sends them as rows { at, slot }, no seed.

alter table public.daily_reminders alter column seed drop not null;
alter table public.daily_reminders drop constraint daily_reminders_slot_check;
alter table public.daily_reminders add constraint daily_reminders_slot_check
  check (slot in ('fajr', 'asr', 'maghrib', 'sleep', 'morning', 'evening', 'bed', 'prayer'));
-- A seed reminder and an adhkar reminder may fall on the same minute.
alter table public.daily_reminders drop constraint daily_reminders_pkey;
alter table public.daily_reminders add primary key (user_id, due_at, slot);

-- Seed reminders: as before, but they leave the adhkar rows alone.
create or replace function public.set_daily(p_items jsonb, p_lang text) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform public.my_code();
  update public.profiles set lang = case when p_lang in ('ar', 'en') then p_lang else 'ar' end where user_id = auth.uid();
  delete from public.daily_reminders where user_id = auth.uid() and sent_at is null and slot in ('fajr', 'asr', 'maghrib', 'sleep');
  if jsonb_typeof(p_items) <> 'array' then return 0; end if;
  insert into public.daily_reminders (user_id, due_at, seed, slot)
    select auth.uid(), (i->>'at')::timestamptz, (i->>'seed')::smallint, i->>'slot'
      from (select i from jsonb_array_elements(p_items) i limit 32) x
     where (i->>'at')::timestamptz > now() and (i->>'at')::timestamptz < now() + interval '9 days'
       and (i->>'seed')::int between 1 and 999 and i->>'slot' in ('fajr', 'asr', 'maghrib', 'sleep')
    on conflict (user_id, due_at, slot) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- Replace my coming adhkar reminders. p_items: [{ "at": iso time, "slot": morning|evening|bed|prayer }],
-- at most 48 rows within the next nine days. An empty list turns them off.
create function public.set_adhkar(p_items jsonb, p_lang text) returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform public.my_code();
  update public.profiles set lang = case when p_lang in ('ar', 'en') then p_lang else 'ar' end where user_id = auth.uid();
  delete from public.daily_reminders where user_id = auth.uid() and sent_at is null and slot in ('morning', 'evening', 'bed', 'prayer');
  if jsonb_typeof(p_items) <> 'array' then return 0; end if;
  insert into public.daily_reminders (user_id, due_at, seed, slot)
    select auth.uid(), (i->>'at')::timestamptz, null, i->>'slot'
      from (select i from jsonb_array_elements(p_items) i limit 48) x
     where (i->>'at')::timestamptz > now() and (i->>'at')::timestamptz < now() + interval '9 days'
       and i->>'slot' in ('morning', 'evening', 'bed', 'prayer')
    on conflict (user_id, due_at, slot) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- Same as before, but an adhkar row goes out as kind 'adhkar'.
create or replace function public.due_pushes() returns table (endpoint text, p256dh text, auth text, kind text, seed int, leaves int, lang text, slot text)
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
      return query select s.endpoint, s.p256dh, s.auth,
          (case when r.slot in ('morning', 'evening', 'bed', 'prayer') then 'adhkar' else 'daily' end)::text,
          coalesce(r.seed, 0)::int, 0, p.lang, r.slot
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

revoke all on function public.set_adhkar(jsonb, text) from public, anon, authenticated;
grant execute on function public.set_adhkar(jsonb, text) to authenticated;
