-- سلسلة الأثر — the one number of the trial launch: on average, how many people acted on a
-- seed because someone sent it to them. Above 1, the site spreads by itself.
-- For the owner only (SQL editor or service role); no visitor can call it.
create function public.launch_metrics(p_days int default 14) returns jsonb
language sql stable security definer set search_path = '' as $$
  with r as (select * from public.receipts where created_at > now() - make_interval(days => p_days)),
       senders as (select distinct sender from r),
       acted as (select * from r where stage >= 1)
  select jsonb_build_object(
    'days', p_days,
    'people', (select count(*) from public.profiles where created_at > now() - make_interval(days => p_days)),
    'senders', (select count(*) from senders),
    'opened', (select count(*) from r),
    'acted', (select count(*) from acted),
    'passed_on', (select count(*) from r where stage = 2),
    'spread', round((select count(*) from acted)::numeric / nullif((select count(*) from senders), 0), 2));
$$;
revoke all on function public.launch_metrics(int) from public, anon, authenticated;
