-- RUN-ME-095 (second form): WRITE-OFF, PART 2. What the confirmed write-offs owe on each day's CURRENT deck, so the portal can leave it out of a team's totals. ONE paste, a NEW tab. Safe to run again: it replaces the first form of this file in place. Run RUN-ME-094 first.
-- "Already written off customer's arreas shouldn't count to total arreas of a team like a team has 100m total def of 40 customers and 3 have 2m, so total arrea of the team should count 98m" -- the owner, 29 Nov 2026.
-- IT ANSWERS ONE QUESTION, read-only: for each day with a current defaulters deck, per team, how much the CONFIRMED write-off customers owe on that deck and how many they are (their rows in the team's winning upload of that day: the date's own weekday, the newest upload of each team, the rule recovery_standing and the 089 stamp use), and which is the newest current deck, so a screen can tell "nothing left out of the newest deck" from "nothing read".
-- THE PORTAL takes that amount off BOTH the initial and the current total of the team, the same amount on the same day, so recovery (initial less current) does not move and the team's arrears read 98m. It writes nothing and changes no deck.
-- WHAT THIS SECOND FORM CHANGES (a second reader of the first form found it): it asks the deck for each confirmed customer and day by (ref, day) instead of reading the customer's whole history, and finds each team's winning upload with one pass over the day instead of one probe for every team, so what it costs grows with the days asked for and the customers written off, not with how long the book is; it has a time limit of its own (5 seconds); it adds up every row of a confirmed customer in the winning upload, as the team's own total does; and it says the newest deck's date.
-- IT COSTS /api/upload and /api/call nothing in the file itself. The portal asks for it once a minute for each server and never makes a call wait for it. UNTIL IT IS RUN a confirmed write-off is saved but leaves no total, and the Write-off tab says so and names this file.
-- UNDO, alone: drop function if exists public.writeoff_cells(date, date);
create or replace function public.writeoff_cells(p_from date, p_to date)
returns jsonb
language sql
stable
set search_path = public, pg_catalog
set jit = off
set enable_seqscan = off
set statement_timeout = '5s'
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
select k.d, c.ref, s.team, coalesce(s.arrears, 0) as arrears, s.upload_batch
from dts k cross join conf c
cross join lateral (
select s2.team, s2.arrears, s2.upload_batch from public.defaulter_snapshots s2
where s2.ref = c.ref and s2.snapshot_date = k.d and s2.snapshot_type = 'current' and s2.weekday = to_char(k.d, 'DY') offset 0
) s
),
pb as materialized (
select k.d, p.team, p.batch, p.mc
from (select distinct x.d from cand x) k
cross join lateral (
select s.team, s.upload_batch as batch, max(s.created_at) as mc
from public.defaulter_snapshots s
where s.snapshot_type = 'current' and s.snapshot_date = k.d and s.weekday = to_char(k.d, 'DY')
group by s.team, s.upload_batch
) p
),
win as materialized (
select distinct on (p.d, p.team) p.d, p.team, p.batch from pb p order by p.d, p.team, p.mc desc nulls last, p.batch desc nulls last
)
select jsonb_build_object('v', 2, 'cases', (select count(*) from conf), 'latest', (select max(x.d) from dts x),
'cells', coalesce((select jsonb_agg(jsonb_build_object('team', g.team, 'date', g.d, 'arrears', g.a, 'n', g.n) order by g.d, g.team)
from (select c.d, coalesce(c.team, '') as team, sum(c.arrears) as a, count(*)::int as n
from cand c join win w on w.d = c.d and w.team is not distinct from c.team and w.batch is not distinct from c.upload_batch
group by c.d, c.team) g), '[]'::jsonb));
$$;
revoke execute on function public.writeoff_cells(date, date) from public, anon, authenticated;
grant execute on function public.writeoff_cells(date, date) to service_role;
notify pgrst, 'reload schema';
select (select count(*) from public.writeoff_cases where confirmed_at is not null) as confirmed_now,
to_regprocedure('public.writeoff_cells(date, date)') is not null as function_there,
jsonb_array_length(public.writeoff_cells(current_date - 7, current_date)->'cells') as cells_this_week;
-- END OF RUN-ME-095
