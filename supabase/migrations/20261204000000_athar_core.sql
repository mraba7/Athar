-- سلسلة الأثر — core tables and the five functions the site calls.
--
-- Every visitor who sends or receives a seed is an anonymous Supabase user. Nobody reads or
-- writes the tables directly: row level security is on with no policies, and all access goes
-- through the functions below, which act only on behalf of auth.uid().

create table public.profiles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  code       text not null unique,          -- goes in the links this person shares (?c=code)
  name       text,                          -- optional; shown to the people linked with them
  created_at timestamptz not null default now()
);

-- One row per (seed, person): who they received it from, and how far they took it.
-- stage: 0 opened (برعم) · 1 acted on it (ورقة) · 2 passed it on (ثمرة)
create table public.receipts (
  id         bigint generated always as identity primary key,
  seed       smallint not null check (seed between 1 and 999),
  sender     uuid not null references public.profiles (user_id) on delete cascade,
  recipient  uuid not null references public.profiles (user_id) on delete cascade,
  stage      smallint not null default 0 check (stage between 0 and 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (seed, recipient),
  check (sender <> recipient)
);
create index receipts_sender_seed on public.receipts (sender, seed);

alter table public.profiles enable row level security;
alter table public.receipts enable row level security;
revoke all on public.profiles, public.receipts from anon, authenticated;

-- My share code, created on first use. Six characters from an alphabet without look-alikes.
create function public.my_code() returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  c   text;
begin
  if uid is null then raise exception 'not signed in'; end if;
  loop
    select p.code into c from public.profiles p where p.user_id = uid;
    if c is not null then return c; end if;
    select string_agg(substr('abcdefghjkmnpqrstuvwxyz23456789', 1 + floor(random() * 31)::int, 1), '')
      into c from generate_series(1, 6);
    begin
      insert into public.profiles (user_id, code) values (uid, c);
      return c;
    exception when unique_violation then null;   -- code taken, or my profile was just created: go round
    end;
  end loop;
end $$;

-- Set or clear my display name: spaces collapsed, at most 24 characters.
create function public.set_name(p_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  n   text := nullif(left(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 24), '');
begin
  perform public.my_code();
  update public.profiles set name = n where user_id = uid;
  return n;
end $$;

-- I opened seed p_seed from a link carrying p_code. Links me under that sender unless the
-- code is unknown or mine, I already have this seed from someone, or it would loop the chain.
-- Returns { linked, from }: `from` is the name of whoever I have this seed from.
create function public.open_seed(p_code text, p_seed int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid    uuid := auth.uid();
  s      uuid;
  held   uuid;
  cur    uuid;
  nxt    uuid;
  nobody constant jsonb := jsonb_build_object('linked', false, 'from', null);
begin
  if uid is null then raise exception 'not signed in'; end if;
  if p_seed is null or p_seed < 1 or p_seed > 999 then return nobody; end if;
  perform public.my_code();

  select r.sender into held from public.receipts r where r.seed = p_seed and r.recipient = uid;
  if held is null then
    select p.user_id into s from public.profiles p where p.code = lower(btrim(p_code));
    if s is null or s = uid then return nobody; end if;
    -- Walk up from the sender; if I am already above them in this seed's chain, refuse.
    cur := s;
    for i in 1 .. 64 loop
      select r.sender into nxt from public.receipts r where r.seed = p_seed and r.recipient = cur;
      exit when nxt is null;
      if nxt = uid then return nobody; end if;
      cur := nxt;
    end loop;
    insert into public.receipts (seed, sender, recipient) values (p_seed, s, uid)
      on conflict (seed, recipient) do nothing;
    select r.sender into held from public.receipts r where r.seed = p_seed and r.recipient = uid;
  end if;
  return jsonb_build_object('linked', true, 'from', (select p.name from public.profiles p where p.user_id = held));
end $$;

-- I acted on (1) or passed on (2) a seed someone sent me. The stage never goes back.
create function public.mark_seed(p_seed int, p_stage int) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  update public.receipts set stage = greatest(stage, least(p_stage, 2))::smallint, updated_at = now()
   where seed = p_seed and recipient = auth.uid() and p_stage >= 1;
  return found;
end $$;

-- Everyone my seeds reached, however far down: ring 1 received from me, ring 2 from them…
-- `via` is the id of the row one ring up (null in ring 1).
create function public.my_tree()
returns table (id bigint, seed int, via bigint, ring int, stage int, name text, at timestamptz)
language sql stable security definer set search_path = '' as $$
  with recursive t as (
    select r.id, r.seed, null::bigint as via, 1 as ring, r.stage, r.recipient, r.created_at
      from public.receipts r where r.sender = auth.uid()
    union all
    select r.id, r.seed, t.id, t.ring + 1, r.stage, r.recipient, r.created_at
      from public.receipts r join t on r.sender = t.recipient and r.seed = t.seed
     where t.ring < 12
  )
  select t.id, t.seed::int, t.via, t.ring, t.stage::int, p.name, t.created_at
    from t join public.profiles p on p.user_id = t.recipient
   order by t.ring, t.id
   limit 2000;
$$;

revoke all on function public.my_code(), public.set_name(text), public.open_seed(text, int),
  public.mark_seed(int, int), public.my_tree() from public, anon;
grant execute on function public.my_code(), public.set_name(text), public.open_seed(text, int),
  public.mark_seed(int, int), public.my_tree() to authenticated;
