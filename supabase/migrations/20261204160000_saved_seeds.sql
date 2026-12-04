-- Saved seeds (the heart), kept with the anonymous account too, so clearing the browser or
-- changing phones with the same account does not lose them. The phone sends its whole list.

create table public.saved_seeds (
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  seeds   smallint[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id)
);
alter table public.saved_seeds enable row level security;
revoke all on public.saved_seeds from anon, authenticated;

-- Replace my saved list (at most 200 seeds, each 1–999, no repeats, order kept).
create function public.set_saved(p_seeds int[]) returns int
language plpgsql security definer set search_path = '' as $$
declare clean smallint[];
begin
  perform public.my_code();
  select coalesce(array_agg(s order by o), '{}') into clean from (
    select s::smallint as s, min(o) as o from unnest(coalesce(p_seeds, '{}')) with ordinality u(s, o)
     where s between 1 and 999 group by s order by min(o) limit 200) x;
  insert into public.saved_seeds (user_id, seeds) values (auth.uid(), clean)
    on conflict (user_id) do update set seeds = excluded.seeds, updated_at = now();
  return coalesce(array_length(clean, 1), 0);
end $$;

-- My saved list as the server keeps it.
create function public.my_saved() returns int[]
language plpgsql security definer set search_path = '' as $$
begin
  perform public.my_code();
  return coalesce((select seeds::int[] from public.saved_seeds where user_id = auth.uid()), '{}');
end $$;

revoke all on function public.set_saved(int[]), public.my_saved() from public, anon, authenticated;
grant execute on function public.set_saved(int[]), public.my_saved() to authenticated;
