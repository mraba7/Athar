-- 1. Names shown in other people's trees: letters, digits, spaces and . _ - only, 2–24 long,
--    and no offensive word (Arabic and English). Checked here, so no client can skip it.
-- 2. «لقيت خطأ؟ بلّغنا»: a short report on a seed, kept for the site owner (at most 10 a day).
-- 3. «احذف كل بياناتي»: removes my profile and, through its cascades, everything tied to it.

create table public.bad_words (word text primary key);
alter table public.bad_words enable row level security;
revoke all on public.bad_words from anon, authenticated;
-- Arabic words are compared whole (after removing diacritics and unifying alef, yaa and taa
-- marbuta), so names like زبير or كسبان are not caught; English words are matched inside words.
insert into public.bad_words (word) values
  ('كس'), ('كسك'), ('زب'), ('زبي'), ('طيز'), ('نيك'), ('منيوك'), ('منيوكه'), ('شرموط'), ('شرموطه'),
  ('قحبه'), ('قحاب'), ('عرص'), ('معرص'), ('خول'), ('لوطي'), ('زاني'), ('زانيه'), ('عاهره'), ('ديوث'),
  ('fuck'), ('shit'), ('bitch'), ('dick'), ('pussy'), ('porn'), ('whore'), ('slut'), ('cunt'), ('bastard'),
  ('http'), ('www'), ('.com');

create function public.name_ok(p_name text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  n text := lower(coalesce(p_name, ''));
  a text;
  w text;
begin
  if char_length(n) < 2 or char_length(n) > 24 then return false; end if;
  if n !~ '^[a-z0-9À-ɏ؀-ۿݐ-ݿ ._-]+$' then return false; end if;
  -- the Arabic form compared: no diacritics or tatweel, one alef, one yaa, haa for taa marbuta
  a := translate(regexp_replace(n, '[ً-ٰٟـ]', '', 'g'), 'أإآىة', 'اايه');
  foreach w in array regexp_split_to_array(a, '[ ._-]+') loop
    if exists (select 1 from public.bad_words b where b.word = w) then return false; end if;
  end loop;
  if exists (select 1 from public.bad_words b where b.word ~ '^[a-z.]{3,}$' and position(b.word in n) > 0) then return false; end if;
  return true;
end $$;

-- set_name keeps its signature: it now refuses a name that is not allowed (raises 'name_refused').
create or replace function public.set_name(p_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  n   text := nullif(left(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 24), '');
begin
  perform public.my_code();
  if n is not null and not public.name_ok(n) then raise exception 'name_refused' using errcode = 'P0001'; end if;
  update public.profiles set name = n where user_id = uid;
  return n;
end $$;

create table public.reports (
  id         bigint generated always as identity primary key,
  user_id    uuid references public.profiles (user_id) on delete set null,
  seed       smallint not null check (seed between 1 and 999),
  body       text not null check (char_length(body) between 3 and 500),
  lang       text not null default 'ar',
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;

create function public.report(p_seed int, p_body text, p_lang text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare b text := btrim(coalesce(p_body, ''));
begin
  perform public.my_code();
  if p_seed not between 1 and 999 or char_length(b) not between 3 and 500 then return false; end if;
  if (select count(*) from public.reports where user_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then return false; end if;
  insert into public.reports (user_id, seed, body, lang) values (auth.uid(), p_seed, b, case when p_lang = 'en' then 'en' else 'ar' end);
  return true;
end $$;

-- Everything about me goes: profile, links, acts, reminders, push addresses, saved seeds.
create function public.delete_me() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.profiles where user_id = auth.uid();
  return true;
end $$;

revoke all on function public.name_ok(text), public.report(int, text, text), public.delete_me() from public, anon, authenticated;
grant execute on function public.report(int, text, text), public.delete_me() to authenticated;
