-- RUN-ME-142: THE CALL BOARD ANSWERS FASTER, WITH THE SAME FIGURES. 2 Jan 2027 (handbook Part 375). ONE paste, in a NEW tab. Safe to run again.
-- "then the app is heavy i dont knpw wether its postgress or anything else please checkup throuout" -- the owner.
-- WHAT THE TABLE YOU PASTED SAID: the call board (HOPE Calls slide, Ripoti, Calls tab) is the slowest thing the database does: 2.4 s on average, 8 s at
-- worst, which is the limit at which a request is cut off. WHY: it sorted every call of the week several times over to count each officer's customers.
-- WHAT THIS DOES: replaces call_board_rollup IN PLACE (same name, arguments, columns and FIGURES) with one that counts without sorting, keeps that work in
-- memory (work_mem) and does not compile the query first (jit). It works out last week with the old and the new function and prints whether they agree.
-- WHAT IT COSTS: nothing on /api/upload or /api/call; the same rows of call_logs read once. No row is changed.
-- UNDO, alone: run db/RUN-ME-092 again (it puts the function back as it was), then: drop function if exists public.call_board_rollup_142();
drop table if exists hope_board_before;
create temp table hope_board_before as
select call_board_rollup(d.mon, d.mon + 6, d.mon + 5, null) as j, d.mon from (select date_trunc('week', current_date)::date - 7 as mon) d;
create or replace function call_board_rollup(p_from date, p_to date, p_day date, p_teams text[] default null)
returns jsonb
language sql
stable
set search_path = public, pg_catalog
set jit = off
set work_mem = '16MB'
as $$
with p as (select E' \t\n\r\f\x0b\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff' as ws),
m as materialized (select call_min_secs() as min),
base as (
select c.id, c.call_date,
coalesce(nullif(btrim(c.officer, p.ws), ''), '(unknown)') as officer,
c.team as raw_team, coalesce(c.team, '') as team,
coalesce(c.phone, '') as phone, coalesce(c.ref, '') as ref,
coalesce(c.duration, 0) as duration, coalesce(c.portfolio, false) as portfolio,
upper(btrim(coalesce(c.outcome, ''), p.ws)) not in ('MISSED', 'REJECTED', 'BLOCKED') and coalesce(c.duration, 0) > m.min as connected
from public.call_logs c cross join p cross join m
where c.call_date >= p_from and c.call_date <= p_to
and (p_teams is null or c.team = any (p_teams))
),
byphone as (
select officer, call_date, team, portfolio, phone, sum(duration) as dur, bool_or(connected) as connected
from base
group by officer, call_date, team, portfolio, phone
),
dg as (
select officer, call_date, team, portfolio, count(*) as n, sum(dur) as dur, count(*) filter (where connected) as reached
from byphone
group by officer, call_date, team, portfolio
),
dsum as (
select 'w'::text as scope, officer,
sum(n)::bigint as calls,
coalesce(sum(n) filter (where portfolio), 0)::bigint as portfolio,
coalesce(sum(n) filter (where not portfolio), 0)::bigint as non_portfolio,
coalesce(sum(dur) filter (where portfolio), 0)::bigint as duration,
coalesce(sum(dur) filter (where not portfolio), 0)::bigint as other_duration,
sum(reached)::bigint as connected,
coalesce(sum(reached) filter (where portfolio), 0)::bigint as pf_calls
from dg
group by officer
union all
select 't'::text, officer,
sum(n)::bigint,
coalesce(sum(n) filter (where portfolio), 0)::bigint,
coalesce(sum(n) filter (where not portfolio), 0)::bigint,
coalesce(sum(dur) filter (where portfolio), 0)::bigint,
coalesce(sum(dur) filter (where not portfolio), 0)::bigint,
sum(reached)::bigint,
coalesce(sum(reached) filter (where portfolio), 0)::bigint
from dg
where call_date = p_day
group by officer
),
cust as (
select officer, call_date, coalesce(nullif(ref, ''), phone) as cust from base where portfolio
group by officer, call_date, coalesce(nullif(ref, ''), phone)
),
custn as (
select 'w'::text as scope, officer, count(*)::bigint as customers from (select officer, cust from cust group by officer, cust) g group by officer
union all
select 't'::text, officer, count(*)::bigint from cust where call_date = p_day group by officer
),
firsts as (
select 'w'::text as scope, officer, count(*)::bigint as dials, min(id) as first_id,
min(id) filter (where coalesce(raw_team, '') <> '') as team_id,
(count(*) filter (where portfolio))::bigint as pf_dials
from base group by officer
union all
select 't'::text, officer, count(*)::bigint, min(id),
min(id) filter (where coalesce(raw_team, '') <> ''),
(count(*) filter (where portfolio))::bigint
from base where call_date = p_day group by officer
),
meta as (
select f.scope, f.officer, f.dials, f.first_id, coalesce(t.team, '') as team, coalesce(c.customers, 0) as customers, f.pf_dials
from firsts f
left join public.call_logs t on t.id = f.team_id
left join custn c on c.scope = f.scope and c.officer = f.officer
),
rowsj as (
select m.scope, m.first_id,
jsonb_build_object('name', m.officer, 'team', m.team, 'dials', m.dials, 'calls', d.calls,
'duration', d.duration, 'otherDuration', d.other_duration, 'portfolio', d.portfolio,
'nonPortfolio', d.non_portfolio, 'connected', d.connected, 'customers', m.customers,
'pfDials', m.pf_dials, 'pfCalls', d.pf_calls) as j
from meta m join dsum d on d.scope = m.scope and d.officer = m.officer
)
select jsonb_build_object(
'w', coalesce((select jsonb_agg(j order by first_id) from rowsj where scope = 'w'), '[]'::jsonb),
't', coalesce((select jsonb_agg(j order by first_id) from rowsj where scope = 't'), '[]'::jsonb),
'min', (select min from m), 'pf', true);
$$;
revoke execute on function call_board_rollup(date, date, date, text[]) from public, anon, authenticated;
grant execute on function call_board_rollup(date, date, date, text[]) to service_role;
-- a small mark, so that the list of what has been run (db/RUN-ME-109) can tell this file was
create or replace function public.call_board_rollup_142() returns boolean language sql immutable as 'select true';
revoke execute on function public.call_board_rollup_142() from public, anon, authenticated;
with n as materialized (select b.mon, b.j as old, call_board_rollup(b.mon, b.mon + 6, b.mon + 5, null) as new from hope_board_before b)
select x.what, x.answer from (
select 1 as k, 'same figures as before, last week' as what, case when n.old = n.new then 'yes' else 'NO -- run db/RUN-ME-092 again and tell Claude' end as answer from n
union all select 2, 'officers on the board last week', jsonb_array_length(n.new->'w')::text from n
union all select 3, 'the board still answers the portfolio figures (pf)', coalesce(n.new->>'pf', 'MISSING') from n
) x order by x.k;
-- END OF RUN-ME-142
