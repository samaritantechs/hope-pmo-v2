-- RUN-ME-092: THE HOPE CALLS SLIDE COUNTS PORTFOLIO NUMBERS SPOKEN TO. 29 Nov 2026 (handbook Part 172). ONE paste, in a NEW tab. Safe to run again.
-- "Calls count should count of portfolio calls with 5sec+ ONLY! (and distinctive per no of customers, calling 1x5 = 1 call) ... Portfolio talk must be of
-- customers 3 (customer no, guarantor no or ana namba nyingine) ONLY! Dials should be total of portfolio dials ONLY!" -- the owner, 29 Nov 2026.
-- NEEDS RUN-ME-088 run first (it made call_min_secs()). Without it this stops with an error and changes nothing.
-- WHAT THIS DOES: it replaces call_board_rollup IN PLACE (same name, arguments and columns; every figure it gave is unchanged) and adds two figures for each
-- officer, for the week and for today: pfCalls = the portfolio NUMBERS SPOKEN TO (a number counts once a day however often it was rung, and only when one of
-- its dials lasted longer than call_min_secs() and was not missed, rejected or blocked), pfDials = every dial to a portfolio number, answered or not. The answer
-- now also says "pf": true. "Portfolio" is what the phone stamped when it synced: a customer's number, a guarantor's, or one recorded under Ana namba nyingine.
-- UNTIL IT IS RUN the slide shows blanks for Calls, Dials and Reached %, ranks by portfolio talk as before, and names this file: never the old figures.
-- WHAT IT COSTS: nothing on /api/upload or /api/call; the same one read of call_logs the board already makes (the same pages), two more counts inside it.
-- No row is changed.
-- UNDO, alone: run db/RUN-ME-088 again (it puts the function back as it was).
-- THE ANSWER it prints: that the board says pf, and today's portfolio numbers spoken to and portfolio dials against the numbers rung and dials of every kind.
create or replace function call_board_rollup(p_from date, p_to date, p_day date, p_teams text[] default null)
returns jsonb
language sql
stable
set search_path = public, pg_catalog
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
meta as (
select 'w'::text as scope, officer, count(*)::bigint as dials, min(id) as first_id,
coalesce((array_agg(raw_team order by id) filter (where coalesce(raw_team, '') <> ''))[1], '') as team,
(count(distinct coalesce(nullif(ref, ''), phone)) filter (where portfolio))::bigint as customers,
(count(*) filter (where portfolio))::bigint as pf_dials
from base
group by officer
union all
select 't'::text, officer, count(*)::bigint, min(id),
coalesce((array_agg(raw_team order by id) filter (where coalesce(raw_team, '') <> ''))[1], ''),
(count(distinct coalesce(nullif(ref, ''), phone)) filter (where portfolio))::bigint,
(count(*) filter (where portfolio))::bigint
from base
where call_date = p_day
group by officer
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
with b as materialized (select call_board_rollup(current_date, current_date, current_date, null) as j),
t as (select e from b, jsonb_array_elements(b.j->'t') e)
select x.what, x.answer from (
select 1 as k, 'the board answers the portfolio figures (pf)' as what, coalesce((select j->>'pf' from b), 'MISSING') as answer
union all select 2, 'today: portfolio numbers spoken to (the slide''s Calls)', coalesce((select sum((e->>'pfCalls')::bigint) from t), 0)::text
union all select 3, 'today: dials on portfolio numbers (the slide''s Dials)', coalesce((select sum((e->>'pfDials')::bigint) from t), 0)::text
union all select 4, 'today: dials of every kind (what Dials counted)', coalesce((select sum((e->>'dials')::bigint) from t), 0)::text
union all select 5, 'today: numbers rung of every kind (what Calls counted)', coalesce((select sum((e->>'calls')::bigint) from t), 0)::text
) x order by x.k;
-- END OF RUN-ME-092
