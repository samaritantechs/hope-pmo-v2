-- RUN-ME-095: WRITE-OFF, PART 2. What the confirmed write-offs owe on each day's CURRENT deck, so the portal can leave it out of a team's totals. ONE paste, a NEW tab. Safe to run again. Run RUN-ME-094 first.
-- "Already written off customer's arreas shouldn't count to total arreas of a team like a team has 100m total def of 40 customers and 3 have 2m, so total arrea of the team should count 98m" -- the owner, 29 Nov 2026.
-- IT ANSWERS ONE QUESTION, read-only: for each day with a current defaulters deck, per team, how much the CONFIRMED write-off customers owe on that deck and how many they are (their newest row in the team's winning upload of that day, the rule recovery_standing and the 089 stamp use: the date's own weekday, the newest upload of each team).
-- THE PORTAL takes that amount off BOTH the initial and the current total of the team, the same amount on the same day, so recovery (initial less current) does not move and the team's arrears read 98m. It writes nothing and changes no deck.
-- IT COSTS /api/upload and /api/call nothing in the file itself. The portal asks for it once a minute for each server, behind the same time limit as the Iliyonasia register. UNTIL IT IS RUN a confirmed write-off is saved but leaves no total, and the Write-off tab says so and names this file.
-- UNDO, alone: drop function if exists public.writeoff_cells(date, date);
create or replace function public.writeoff_cells(p_from date, p_to date)
returns jsonb
language sql
stable
set search_path = public, pg_catalog
set jit = off
set enable_seqscan = off
as $$
with conf as materialized (
select w.ref from public.writeoff_cases w where w.confirmed_at is not null
),
dts as materialized (
select x.d from (
select g::date as d from generate_series(greatest(p_from, p_to - 62), p_to, interval '1 day') g
where exists (select 1 from conf) and (select s.snapshot_date from public.defaulter_snapshots s where s.snapshot_type = 'current' and s.snapshot_date = g::date limit 1) is not null
union
select case when exists (select 1 from conf) then (select s.snapshot_date from public.defaulter_snapshots s where s.snapshot_type = 'current' and s.snapshot_date <= p_to order by s.snapshot_date desc limit 1) end
) x where x.d is not null
),
cand as materialized (
select k.d, s.ref, s.team, s.weekday, coalesce(s.arrears, 0) as arrears, s.upload_batch, s.created_at
from dts k cross join conf c
join public.defaulter_snapshots s on s.ref = c.ref and s.snapshot_date = k.d and s.snapshot_type = 'current' and s.weekday = to_char(k.d, 'DY')
),
win as materialized (
select k.d, k.team, k.weekday,
case when k.team is null then
(select y.upload_batch from public.defaulter_snapshots y where y.snapshot_type = 'current' and y.weekday = k.weekday and y.snapshot_date = k.d and y.team is null order by y.created_at desc nulls last, y.upload_batch desc nulls last limit 1)
else
(select y.upload_batch from public.defaulter_snapshots y where y.snapshot_type = 'current' and y.weekday = k.weekday and y.snapshot_date = k.d and y.team = k.team order by y.created_at desc nulls last, y.upload_batch desc nulls last limit 1)
end as batch
from (select distinct c.d, c.team, c.weekday from cand c) k
),
one as materialized (
select distinct on (c.d, c.ref) c.d, c.ref, c.team, c.arrears
from cand c join win w on w.d = c.d and w.weekday = c.weekday and w.team is not distinct from c.team
where c.upload_batch is not distinct from w.batch
order by c.d, c.ref, c.created_at desc nulls last
)
select jsonb_build_object('v', 1, 'cases', (select count(*) from conf),
'cells', coalesce((select jsonb_agg(jsonb_build_object('team', g.team, 'date', g.d, 'arrears', g.a, 'n', g.n) order by g.d, g.team)
from (select o.d, coalesce(o.team, '') as team, sum(o.arrears) as a, count(*)::int as n from one o group by o.d, o.team) g), '[]'::jsonb));
$$;
revoke execute on function public.writeoff_cells(date, date) from public, anon, authenticated;
grant execute on function public.writeoff_cells(date, date) to service_role;
notify pgrst, 'reload schema';
select (select count(*) from public.writeoff_cases where confirmed_at is not null) as confirmed_now,
to_regprocedure('public.writeoff_cells(date, date)') is not null as function_there,
jsonb_array_length(public.writeoff_cells(current_date - 7, current_date)->'cells') as cells_this_week;
-- END OF RUN-ME-095
