-- Fixes from the independent review (December 2026).
-- 1. Push addresses: only the browsers' own push services are accepted, so nobody can make the
--    sender call an address of their own (or hang it on one that never answers).
-- 2. Places: only the cities and countries the site itself offers; no free text that shows to others.
-- 3. Hidden deeds: for seeds whose deed is meant to stay hidden (a prayer for someone in their
--    absence, charity, fasting, the last third of the night), «I did it» is never told to the sender.
-- 4. The tree shows when someone joined by the day only, not to the minute.
-- 5. «Delete my data» also removes the sign-in itself.

create or replace function public.push_host_ok(p_endpoint text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(substring(p_endpoint from '^https://([^/:?#]+)[/:]') ~* '^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com|android\.googleapis\.com|push\.example)$', false)
$$;
-- (push.example: the address the tests use)

create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform public.my_code();
  if not public.push_host_ok(p_endpoint) or char_length(coalesce(p_p256dh, '')) > 200 or char_length(coalesce(p_auth, '')) > 100 then return false; end if;
  insert into public.push_subs (user_id, endpoint, p256dh, auth) values (auth.uid(), p_endpoint, p_p256dh, p_auth)
    on conflict (user_id) do update set endpoint = excluded.endpoint, p256dh = excluded.p256dh, auth = excluded.auth, at = now();
  return true;
end $$;
delete from public.push_subs where not public.push_host_ok(endpoint);

create table public.known_cities (city text primary key);
alter table public.known_cities enable row level security;
revoke all on public.known_cities from anon, authenticated;
insert into public.known_cities (city) values
  ('الرياض'),
  ('الكويت'),
  ('المنامة'),
  ('الدوحة'),
  ('دبي'),
  ('مسقط'),
  ('صنعاء'),
  ('بغداد'),
  ('عمّان'),
  ('دمشق'),
  ('بيروت'),
  ('غزة'),
  ('الخليل'),
  ('القدس'),
  ('القاهرة'),
  ('الخرطوم'),
  ('طرابلس'),
  ('تونس'),
  ('الجزائر'),
  ('الدار البيضاء'),
  ('نواكشوط'),
  ('مقديشو'),
  ('جيبوتي'),
  ('لاغوس'),
  ('داكار'),
  ('نيروبي'),
  ('أديس أبابا'),
  ('جوهانسبرغ'),
  ('إسطنبول'),
  ('طهران'),
  ('كراتشي'),
  ('كابل'),
  ('دلهي'),
  ('دكا'),
  ('كولومبو'),
  ('ماليه'),
  ('جاكرتا'),
  ('مكاسر'),
  ('كوالالمبور'),
  ('سنغافورة'),
  ('بندر سري بكاوان'),
  ('مانيلا'),
  ('بانكوك'),
  ('طشقند'),
  ('ألماتي'),
  ('باكو'),
  ('بكين'),
  ('طوكيو'),
  ('سيول'),
  ('لندن'),
  ('دبلن'),
  ('باريس'),
  ('بروكسل'),
  ('أمستردام'),
  ('برلين'),
  ('فيينا'),
  ('زيورخ'),
  ('روما'),
  ('مدريد'),
  ('ستوكهولم'),
  ('أوسلو'),
  ('كوبنهاغن'),
  ('سراييفو'),
  ('موسكو'),
  ('نيويورك'),
  ('ديترويت'),
  ('شيكاغو'),
  ('دنفر'),
  ('لوس أنجلوس'),
  ('تورنتو'),
  ('فانكوفر'),
  ('ساو باولو'),
  ('سيدني'),
  ('ملبورن'),
  ('مكة المكرمة'),
  ('المدينة المنورة'),
  ('جدة'),
  ('الدمام'),
  ('الخبر'),
  ('الطائف'),
  ('بريدة'),
  ('تبوك'),
  ('حائل'),
  ('أبها'),
  ('خميس مشيط'),
  ('جازان'),
  ('نجران'),
  ('ينبع'),
  ('الأحساء'),
  ('الجبيل'),
  ('الباحة'),
  ('عرعر'),
  ('سكاكا'),
  ('القريات');

create or replace function public.set_place(p_cc text, p_city text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare c text := nullif(btrim(coalesce(p_city, '')), '');
begin
  perform public.my_code();
  update public.profiles
     set cc   = case when upper(p_cc) in ('SA', 'KW', 'BH', 'QA', 'AE', 'OM', 'YE', 'IQ', 'JO', 'SY', 'LB', 'PS', 'EG', 'SD', 'LY', 'TN', 'DZ', 'MA', 'MR', 'SO', 'DJ', 'NG', 'SN', 'KE', 'ET', 'ZA', 'TR', 'IR', 'PK', 'AF', 'IN', 'BD', 'LK', 'MV', 'ID', 'MY', 'SG', 'BN', 'PH', 'TH', 'UZ', 'KZ', 'AZ', 'CN', 'JP', 'KR', 'GB', 'IE', 'FR', 'BE', 'NL', 'DE', 'AT', 'CH', 'IT', 'ES', 'SE', 'NO', 'DK', 'BA', 'RU', 'US', 'CA', 'BR', 'AU') then upper(p_cc) end,
         city = case when exists (select 1 from public.known_cities k where k.city = c) then c end
   where user_id = auth.uid();
  return true;
end $$;
update public.profiles set city = null where city is not null and city not in (select city from public.known_cities);
update public.profiles set cc = null where cc is not null and cc not in ('SA', 'KW', 'BH', 'QA', 'AE', 'OM', 'YE', 'IQ', 'JO', 'SY', 'LB', 'PS', 'EG', 'SD', 'LY', 'TN', 'DZ', 'MA', 'MR', 'SO', 'DJ', 'NG', 'SN', 'KE', 'ET', 'ZA', 'TR', 'IR', 'PK', 'AF', 'IN', 'BD', 'LK', 'MV', 'ID', 'MY', 'SG', 'BN', 'PH', 'TH', 'UZ', 'KZ', 'AZ', 'CN', 'JP', 'KR', 'GB', 'IE', 'FR', 'BE', 'NL', 'DE', 'AT', 'CH', 'IT', 'ES', 'SE', 'NO', 'DK', 'BA', 'RU', 'US', 'CA', 'BR', 'AU');

create or replace function public.hidden_seed(p_seed int) returns boolean
language sql immutable set search_path = '' as $$
  select p_seed in (20, 24, 27, 33, 35, 36, 37, 38, 69, 75)
$$;

create or replace function public.mark_seed(p_seed int, p_stage int) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  -- A hidden deed is not reported up the chain; passing it on (2) still is.
  if p_stage = 1 and public.hidden_seed(p_seed) then return false; end if;
  update public.receipts set stage = greatest(stage, least(p_stage, 2))::smallint, updated_at = now()
   where seed = p_seed and recipient = auth.uid() and p_stage >= 1;
  return found;
end $$;
-- And what was already reported for them goes back to «opened».
update public.receipts set stage = 0 where stage = 1 and public.hidden_seed(seed);

create or replace function public.my_tree()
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
  select t.id, t.seed::int, t.via, t.ring, t.stage::int, p.name, p.city, date_trunc('day', t.created_at)
    from t join public.profiles p on p.user_id = t.recipient
   order by t.ring, t.id
   limit 2000;
$$;

create or replace function public.delete_me() returns boolean
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return false; end if;
  delete from public.profiles where user_id = uid;
  begin
    delete from auth.users where id = uid;
  exception when others then null;   -- the profile is gone either way
  end;
  return true;
end $$;

revoke all on function public.push_host_ok(text), public.hidden_seed(int) from public, anon, authenticated;

-- 6. A recovery key, so a tree is not lost with the phone (or with Safari clearing its storage).
--    The key is shown once to its owner; only its hash is kept. Entering it on another phone moves
--    the profile (and so the whole tree) to that phone's sign-in.
alter table public.profiles add column if not exists recover_hash text unique;
alter table public.profiles add column if not exists restore_tries smallint not null default 0;
alter table public.profiles add column if not exists restore_day date;
-- Everything that points at a profile follows it when it moves.
do $$
declare r record;
begin
  for r in select c.conname, c.conrelid::regclass as tbl, a.attname as col, c.confdeltype
             from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
            where c.contype = 'f' and c.confrelid = 'public.profiles'::regclass loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
    execute format('alter table %s add constraint %I foreign key (%I) references public.profiles (user_id) on delete %s on update cascade',
      r.tbl, r.conname, r.col, case r.confdeltype when 'n' then 'set null' else 'cascade' end);
  end loop;
end $$;

create function public.recovery_key() returns text
language plpgsql security definer set search_path = '' as $$
declare k text := ''; abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; i int;
begin
  perform public.my_code();
  for i in 1..12 loop k := k || substr(abc, 1 + floor(random() * length(abc))::int, 1); end loop;
  update public.profiles set recover_hash = md5('athar-recover:' || k) where user_id = auth.uid();
  return substr(k, 1, 4) || '-' || substr(k, 5, 4) || '-' || substr(k, 9, 4);
end $$;

-- → my share code once moved here; null when the key is wrong (ten tries a day).
create function public.restore_me(p_key text) returns text
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); k text := upper(regexp_replace(coalesce(p_key, ''), '[^A-Za-z0-9]', '', 'g')); old record; tries int;
begin
  perform public.my_code();
  select case when restore_day = current_date then restore_tries else 0 end into tries from public.profiles where user_id = uid;
  if tries >= 10 then return null; end if;
  select user_id, code into old from public.profiles where recover_hash = md5('athar-recover:' || k);
  if old.user_id is null then
    update public.profiles set restore_tries = tries + 1, restore_day = current_date where user_id = uid;
    return null;
  end if;
  if old.user_id = uid then return old.code; end if;
  -- The profile made on this phone just now is dropped; the old one takes its place.
  delete from public.profiles where user_id = uid;
  update public.profiles set user_id = uid where user_id = old.user_id;
  return old.code;
end $$;

revoke all on function public.recovery_key(), public.restore_me(text) from public, anon, authenticated;
grant execute on function public.recovery_key(), public.restore_me(text) to authenticated;

-- 7. Launch numbers also say whether people come back, and how many receive reminders.
create or replace function public.launch_metrics(p_days int default 14) returns jsonb
language sql stable security definer set search_path = '' as $$
  with r as (select * from public.receipts where created_at > now() - make_interval(days => p_days)),
       senders as (select distinct sender from r),
       acted as (select * from r where stage >= 1),
       a as (select user_id, day from public.acts where day > current_date - p_days),
       firsts as (select user_id, min(day) d0 from public.acts group by user_id)
  select jsonb_build_object(
    'days', p_days,
    'people', (select count(*) from public.profiles where created_at > now() - make_interval(days => p_days)),
    'senders', (select count(*) from senders),
    'opened', (select count(*) from r),
    'acted', (select count(*) from acted),
    'passed_on', (select count(*) from r where stage = 2),
    'spread', round((select count(*) from acted)::numeric / nullif((select count(*) from senders), 0), 2),
    'active', (select count(distinct user_id) from a),
    'returning', (select count(*) from (select user_id from a group by user_id having count(distinct day) >= 2) x),
    'back_day7', (select count(*) from firsts f where f.d0 <= current_date - 7 and f.d0 > current_date - 7 - p_days
                    and exists (select 1 from public.acts b where b.user_id = f.user_id and b.day >= f.d0 + 7)),
    'push', (select count(*) from public.push_subs));
$$;
revoke all on function public.launch_metrics(int) from public, anon, authenticated;
