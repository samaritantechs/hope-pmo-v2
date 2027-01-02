-- RUN-ME-140: ONE PERSONS TWO PHONES, ONE COUNT. 2 Jan 2027, handbook Part 371. ONE paste, in a NEW tab. Safe to run again.
-- The owner, 2 Jan 2027: yes combine them in ripoti and call reports too.
-- Ripoti and Call Reports put the phones of one person on one line and add up their dials and talk. This lets the database count a
-- customer spoken to from both of their phones ONCE a day, as the Presentation already does.
-- WHAT IT DOES: adds ONE function, call_report_rollup_people. It is call_report_rollup of RUN-ME-088 with one change: p_same, a
-- list that names, for each extra sign-in of a person, the sign-in it is counted under. call_report_rollup itself is not touched.
-- UNTIL IT IS RUN the line is still one, and such a customer counts twice. NEEDS RUN-ME-088 first, already run.
-- WHAT IT COSTS: nothing to /api/upload. Nothing new is read by any phone. It changes no row.
-- Checked by tools/db-checks/two-phones-one-count.mjs. UNDO, alone in a new tab, is the one line just before END.
-- THE ANSWER it prints: that with no second phone it counts what call_report_rollup counts, and how many people have two sign-ins.
create or replace function public.call_report_rollup_people(p_from date, p_to date, p_teams text[] default null, p_same jsonb default null)
returns table (kind text, day date, user_id text, team text, category text, outcome text, portfolio boolean, calls bigint, dur bigint, uniq bigint)
language sql
stable
set search_path = public, pg_catalog
begin atomic
with m as materialized (select call_min_secs() as min),
scoped as (select call_date, coalesce(p_same ->> (user_id::text), user_id::text) as user_id, team::text as team, coalesce(phone, '') as phone, coalesce(ref, '') as ref, coalesce(duration, 0) as duration, coalesce(portfolio, false) as portfolio, case when not coalesce(portfolio, false) then 'OTHER' when upper(btrim(coalesce(category, ''))) in ('EXPECTED', 'DEFAULTER') then upper(btrim(category)) else 'UNCATEGORIZED' end as category, case when upper(btrim(coalesce(outcome, ''))) in ('MISSED', 'REJECTED', 'BLOCKED') then upper(btrim(outcome)) when coalesce(duration, 0) > m.min then 'CONNECTED' else 'NO ANSWER' end as outcome from public.call_logs cross join m where call_date >= p_from and call_date <= p_to and (p_teams is null or upper(team) = any (select upper(t) from unnest(p_teams) t)))
select 'g'::text, call_date, user_id, team, category, outcome, portfolio, count(*)::bigint, sum(duration)::bigint, null::bigint
from scoped
group by 2, 3, 4, 5, 6, 7
union all
select 'd'::text, call_date, user_id, team, category, 'MIN:' || (select min from m), portfolio, count(distinct phone)::bigint, sum(duration)::bigint, (count(distinct phone) filter (where outcome = 'CONNECTED'))::bigint
from scoped
group by 2, 3, 4, 5, 7
union all
select 'u'::text, null, user_id, null, null, null, null, 0::bigint, 0::bigint, count(distinct coalesce(nullif(ref, ''), phone))::bigint
from scoped
where portfolio
group by user_id;
end;
revoke execute on function public.call_report_rollup_people(date, date, text[], jsonb) from public, anon, authenticated;
grant execute on function public.call_report_rollup_people(date, date, text[], jsonb) to service_role;
notify pgrst, 'reload schema';
with a as materialized (select * from call_report_rollup_people(current_date - 6, current_date, null, '{}'::jsonb)),
b as materialized (select * from call_report_rollup(current_date - 6, current_date, null))
select 'counts the same with no second phone' as what,
case when not exists (select * from a except all select * from b) and not exists (select * from b except all select * from a) then 'yes' else 'NO' end as answer
union all
select 'leaders with two or more sign-ins', count(*)::text from (select upper(btrim(name)) from call_users where is_leader and upper(btrim(coalesce(role, ''))) <> 'SIMU IMEPOTEA' and btrim(coalesce(name, '')) <> '' group by 1 having count(*) > 1) x
union all
select 'officers with two or more sign-ins', count(*)::text from (select upper(btrim(staff_id)) from call_users where not is_leader and btrim(coalesce(staff_id, '')) <> '' group by 1 having count(*) > 1) y;
-- UNDO, alone, in a new tab: drop function if exists public.call_report_rollup_people;
-- END OF RUN-ME-140
