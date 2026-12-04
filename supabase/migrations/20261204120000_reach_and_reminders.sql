-- سلسلة الأثر — phase 3: where people are (roughly), how far each seed went, reminders and
-- "a new leaf grew" notifications. Same rule as before: no table is read or written
-- directly; every call goes through a function that acts for auth.uid() only.

-- Rough place, from the phone's time zone (never from GPS or the IP address): a country code
-- and an Arabic city name. Shown as «شخص من جدة» instead of a name nobody chose to show.
alter table public.profiles
  add column cc   text check (cc ~ '^[A-Z]{2}$'),
  add column city text check (char_length(city) <= 24),
  add column leaves_seen int not null default 0,      -- leaves already announced to this person
  add column grown_at timestamptz;                    -- last "new leaf" notification

-- Everyone who acted on (1) or sent (2) a seed, once a day each, whether or not a link brought
-- them. Feeds the seed's public reach box. One row per (seed, person, kind, day).
create table public.acts (
  seed    smallint not null check (seed between 1 and 999),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  kind    smallint not null check (kind in (1, 2)),
  day     date not null default current_date,
  at      timestamptz not null default now(),
  primary key (seed, user_id, kind, day)
);
create index acts_seed_at on public.acts (seed, at desc);

-- Web push: one phone per person (the latest one wins).
create table public.push_subs (
  user_id  uuid primary key references public.profiles (user_id) on delete cascade,
  endpoint text not null check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh   text not null check (char_length(p256dh) <= 200),
  auth     text not null check (char_length(auth) <= 100),
  at       timestamptz not null default now()
);

-- "سأعمل بها، ذكّرني": one reminder per (person, seed), sent once.
create table public.reminders (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  seed    smallint not null check (seed between 1 and 999),
  due_at  timestamptz not null,
  sent_at timestamptz,
  primary key (user_id, seed)
);
create index reminders_due on public.reminders (due_at) where sent_at is null;

alter table public.acts enable row level security;
alter table public.push_subs enable row level security;
alter table public.reminders enable row level security;
revoke all on public.acts, public.push_subs, public.reminders from anon, authenticated;

-- My rough place. Unknown values are cleared rather than refused.
create function public.set_place(p_cc text, p_city text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform public.my_code();
  update public.profiles
     set cc   = case when upper(p_cc) ~ '^[A-Z]{2}$' then upper(p_cc) end,
         city = nullif(left(btrim(coalesce(p_city, '')), 24), '')
   where user_id = auth.uid();
  return true;
end $$;

-- I acted on (1) or sent (2) seed p_seed today. Counted once a day; at most 120 a day per
-- person, so a script cannot inflate a seed's numbers.
create function public.log_act(p_seed int, p_kind int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in'; end if;
  if p_seed is null or p_seed < 1 or p_seed > 999 or p_kind not in (1, 2) then return false; end if;
  perform public.my_code();
  if (select count(*) from public.acts a where a.user_id = uid and a.day = current_date) >= 120 then return false; end if;
  insert into public.acts (seed, user_id, kind) values (p_seed, uid, p_kind) on conflict do nothing;
  return found;
end $$;

-- How far one seed went: people who acted on it, people who sent it, countries, and the
-- latest city — the city only once at least ten people acted, so nobody can be singled out.
create function public.seed_reach(p_seed int) returns jsonb
language sql stable security definer set search_path = '' as $$
  with a as (select a.user_id, a.kind, a.at, p.cc, p.city
               from public.acts a join public.profiles p using (user_id) where a.seed = p_seed),
       n as (select count(distinct user_id) filter (where kind = 1) as acted,
                    count(distinct user_id) filter (where kind = 2) as sent from a)
  select jsonb_build_object(
    'acted', n.acted, 'sent', n.sent,
    'countries', (select count(distinct cc) from a where cc is not null),
    'flags', coalesce((select jsonb_agg(cc) from (select cc from a where cc is not null group by cc order by count(*) desc limit 24) f), '[]'::jsonb),
    'last', case when n.acted >= 10 then
      (select jsonb_build_object('city', city, 'at', at) from a where kind = 1 and city is not null order by at desc limit 1) end)
  from n;
$$;

-- Everyone my seeds reached, as before, plus their rough place. A name shows only when its
-- owner chose one; the stage of someone who only opened it is left to the page to hide.
-- The first version is renamed out of the way (not dropped) and closed to everyone.
alter function public.my_tree() rename to my_tree_v1;
revoke all on function public.my_tree_v1() from public, anon, authenticated;
create function public.my_tree()
returns table (id bigint, seed int, via bigint, ring int, stage int, name text, city text, at timestamptz)
language sql stable security definer set search_path = '' as $$
  with recursive t as (
    select r.id, r.seed, null::bigint as via, 1 as ring, r.stage, r.recipient, r.created_at
      from public.receipts r where r.sender = auth.uid()
    union all
    select r.id, r.seed, t.id, t.ring + 1, r.stage, r.recipient, r.created_at
      from public.receipts r join t on r.sender = t.recipient and r.seed = t.seed
     where t.ring < 12
  )
  select t.id, t.seed::int, t.via, t.ring, t.stage::int, p.name, p.city, t.created_at
    from t join public.profiles p on p.user_id = t.recipient
   order by t.ring, t.id
   limit 2000;
$$;

-- Keep (or replace) this phone's push address; drop it when the person turns reminders off.
create function public.save_push(p_endpoint text, p_p256dh text, p_auth text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform public.my_code();
  insert into public.push_subs (user_id, endpoint, p256dh, auth) values (auth.uid(), p_endpoint, p_p256dh, p_auth)
    on conflict (user_id) do update set endpoint = excluded.endpoint, p256dh = excluded.p256dh, auth = excluded.auth, at = now();
  return true;
end $$;

create function public.drop_push() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.push_subs where user_id = auth.uid();
  return true;
end $$;

-- Remind me about seed p_seed at p_at (within the next two days); a new time replaces the old.
create function public.remind(p_seed int, p_at timestamptz) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform public.my_code();
  if p_seed < 1 or p_seed > 999 or p_at < now() - interval '5 minutes' or p_at > now() + interval '2 days' then return false; end if;
  insert into public.reminders (user_id, seed, due_at) values (auth.uid(), p_seed, p_at)
    on conflict (user_id, seed) do update set due_at = excluded.due_at, sent_at = null;
  return true;
end $$;

-- How many people acted on or passed on my seeds, however far down (for "a new leaf grew").
create function public.leaves_of(p_user uuid) returns int
language sql stable security definer set search_path = '' as $$
  with recursive t as (
    select r.seed, r.recipient, r.stage, 1 as ring from public.receipts r where r.sender = p_user
    union all
    select r.seed, r.recipient, r.stage, t.ring + 1
      from public.receipts r join t on r.sender = t.recipient and r.seed = t.seed where t.ring < 12
  )
  select count(*)::int from t where stage >= 1;
$$;

-- For the push sender only (service role): every notification due now, marked as sent.
-- Reminders that are due, and at most one "new leaf" message per person every six hours.
create function public.due_pushes() returns table (endpoint text, p256dh text, auth text, kind text, seed int, leaves int)
language plpgsql security definer set search_path = '' as $$
declare r record; n int;
begin
  for r in update public.reminders m set sent_at = now()
            where m.sent_at is null and m.due_at <= now()
              and exists (select 1 from public.push_subs s where s.user_id = m.user_id)
        returning m.user_id, m.seed loop
    return query select s.endpoint, s.p256dh, s.auth, 'remind'::text, r.seed::int, 0 from public.push_subs s where s.user_id = r.user_id;
  end loop;
  for r in select p.user_id, p.leaves_seen from public.profiles p join public.push_subs s using (user_id)
            where p.grown_at is null or p.grown_at < now() - interval '6 hours' loop
    n := public.leaves_of(r.user_id);
    if n > r.leaves_seen then
      update public.profiles set leaves_seen = n, grown_at = now() where user_id = r.user_id;
      return query select s.endpoint, s.p256dh, s.auth, 'grow'::text, 0, n - r.leaves_seen from public.push_subs s where s.user_id = r.user_id;
    end if;
  end loop;
end $$;

-- The page tells the server how many leaves it has already shown, so no push repeats them.
create function public.seen_leaves(p_n int) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set leaves_seen = greatest(leaves_seen, least(coalesce(p_n, 0), 100000)) where user_id = auth.uid();
  return true;
end $$;

revoke all on function public.set_place(text, text), public.log_act(int, int), public.seed_reach(int),
  public.my_tree(), public.save_push(text, text, text), public.drop_push(), public.remind(int, timestamptz),
  public.leaves_of(uuid), public.due_pushes(), public.seen_leaves(int) from public, anon, authenticated;
grant execute on function public.set_place(text, text), public.log_act(int, int), public.my_tree(),
  public.save_push(text, text, text), public.drop_push(), public.remind(int, timestamptz), public.seen_leaves(int)
  to authenticated;
-- How far a seed went is public: anyone may ask, signed in or not.
grant execute on function public.seed_reach(int) to anon, authenticated;
-- The push sender runs with the service role (absent in local tests).
do $$ begin
  if exists (select from pg_roles where rolname = 'service_role') then
    grant execute on function public.due_pushes(), public.leaves_of(uuid) to service_role;
  end if;
end $$;
