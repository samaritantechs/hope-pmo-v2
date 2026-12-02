-- RUN-ME-098: A LEGAL OFFICER'S OWN CALLS, FOR HER OWN SCREENS. 2 Dec 2026 (handbook Part 195). ONE paste, a NEW tab. Safe to run again. Needs RUN-ME-089 (run).
-- "THREE / 95,000 / 25,000 / Sounds the thing" -- the owner, 2 Dec 2026, answering why a legal officer's own screens showed more recovery by phone
-- than the report that has all of them shows for her. The report credits a customer's day to the lawyer who made the call, whichever team the
-- customer is on; her own screens asked only for the customers of HER teams (legal_phone_week), so they showed what EVERY legal phone recovered
-- from her teams' customers. This function asks the report's way: for the name given, the stamped rows of every customer-day on which that
-- officer spoke to the customer (any team), with EVERY caller's row of that customer-day (the portal names the one who spoke longest, as it does
-- everywhere) and the day a demand notice was first served for the customer (null when none), so that "noticed" is judged as the report judges it.
-- IT KEEPS NOTHING, changes no table, and asks the same stamp clock legal_phone_week asks. UNTIL IT IS RUN a legal officer's screens read as
-- they did and say so. IT COSTS /api/upload and /api/call nothing.
-- UNDO, alone: drop function if exists public.legal_phone_week_by_caller(date, date, text[]);
do $$
begin
if to_regclass('public.legal_phone_recovery') is null or to_regprocedure('public.legal_phone_tick(interval, integer)') is null then
raise exception 'Run db/RUN-ME-089 first: the table that keeps legal recovery by phone is not there.';
end if;
end $$;
create or replace function public.legal_phone_week_by_caller(p_from date, p_to date, p_names text[])
returns jsonb
language plpgsql
as $$
declare t jsonb;
begin
begin t := public.legal_phone_tick(interval '25 minutes', 1); exception when others then t := jsonb_build_object('error', sqlerrm); end;
return jsonb_build_object('v', 1, 'tick', t, 'first', (select min(day) from public.legal_phone_recovery),
'days', (select coalesce(jsonb_agg(jsonb_build_object('day', y.day, 'at', y.stamped_at) order by y.day), '[]'::jsonb) from public.legal_phone_days y where y.day between p_from and p_to),
'rows', (
with who as (select distinct upper(btrim(n)) as k from unnest(coalesce(p_names, array[]::text[])) n where btrim(n) <> ''),
mine as (select distinct m.day, m.ref from public.legal_phone_recovery m where m.day between p_from and p_to and upper(btrim(coalesce(m.officer, ''))) in (select k from who)),
picked as (select r.* from public.legal_phone_recovery r join mine x on x.day = r.day and x.ref = r.ref),
first_n as (select upper(btrim(n.ref)) as k, min(n.notice_date) as d from public.demand_notices n where upper(btrim(n.ref)) in (select upper(btrim(p.ref)) from picked p) group by 1)
select coalesce(jsonb_agg(to_jsonb(p) || jsonb_build_object('first_notice', f.d) order by p.day, p.ref, p.user_id), '[]'::jsonb)
from picked p left join first_n f on f.k = upper(btrim(p.ref))));
end $$;
do $$
begin
execute 'revoke execute on function public.legal_phone_week_by_caller(date, date, text[]) from public, anon, authenticated';
execute 'grant execute on function public.legal_phone_week_by_caller(date, date, text[]) to service_role';
end $$;
select x.what, x.answer from (
select 1 as k, 'the function that reads a legal officer''s own calls' as what, to_regprocedure('public.legal_phone_week_by_caller(date, date, text[])')::text as answer
union all select 2, 'customer-days of legal calls kept so far', (select count(*)::text from (select distinct day, ref from public.legal_phone_recovery) d)
union all select 3, 'legal officers who have a stamped call', (select count(distinct upper(btrim(officer)))::text from public.legal_phone_recovery)
) x order by x.k;
-- END OF RUN-ME-098
