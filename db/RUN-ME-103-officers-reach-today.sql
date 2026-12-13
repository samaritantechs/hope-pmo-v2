-- RUN-ME-103: THE AVERAGE AN OFFICER IS MEASURED AGAINST. DB only: it adds one small read-only function and changes no row.
-- The owner, 13 Dec 2026: Wastani wa simu za maafisa performance should be against reached 5sec+ average of available ones of all portifolio not 300.
-- WHAT IT ANSWERS, for one day: how many officers rang at least one portfolio number, and how many customers they talked to in all.
-- An officer is a handset that is neither a leader handset nor a lost phone. A customer talked to is a portfolio number spoken to for longer than p_min seconds,
-- counted once a day for each officer, however often it was rung and whichever list it was filed under. It is the count an officer handset makes of its own day
-- at start-up, made in the database for all of them: tools/db-checks/officers-reach.mjs holds the two equal.
-- WHAT IT COSTS: one pass over the day of call rows through the date index, two numbers back, three seconds at most. The app asks at most once in five minutes
-- for each server process, never once for each phone, and only when an officer opens the app.
-- UNTIL IT IS RUN no officer sees stars in the header of HOPE Calls, and nothing else changes. Safe to run again.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It answers one row of three numbers.
-- IF THE EDITOR SAYS syntax error at or near return: nothing was changed. The database is older than PostgreSQL 14: say so in the chat and the other form is handed over.
create or replace function public.officers_reach_today(p_day date, p_min integer) returns jsonb language sql stable set statement_timeout = '3s' return (select jsonb_build_object('v', 1, 'officers', count(*), 'reached', coalesce(sum(o.reached), 0)) from (select c.user_id, count(distinct coalesce(c.phone, '')) filter (where coalesce(c.outcome, '') not in ('MISSED', 'REJECTED', 'BLOCKED') and coalesce(c.duration, 0) > p_min) as reached from public.call_logs c join public.call_users u on u.user_id = c.user_id where c.call_date = p_day and c.portfolio and u.is_leader is not true and upper(btrim(coalesce(u.role, ''))) <> 'SIMU IMEPOTEA' group by c.user_id) as o);
revoke execute on function public.officers_reach_today(date, integer) from public, anon, authenticated;
grant execute on function public.officers_reach_today(date, integer) to service_role;
select (r.j->>'officers')::int as officers_calling_today, (r.j->>'reached')::int as customers_talked_to_today, case when (r.j->>'officers')::int > 0 then round((r.j->>'reached')::numeric / (r.j->>'officers')::numeric, 1) end as average_for_an_officer from (select public.officers_reach_today((now() at time zone 'Africa/Dar_es_Salaam')::date, 5) as j) as r;
-- UNDO, alone, in a new tab: drop function if exists public.officers_reach_today;
-- END OF RUN-ME-103
