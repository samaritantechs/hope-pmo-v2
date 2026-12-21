-- RUN-ME-124: the calls of each finished week are kept by themselves, every night. It adds two small functions and one nightly job, and changes no row of any screen.
-- The owner, 12 and 21 Dec 2026: pilot earned points for a week to find what bonus to set for each point.
-- WHY: the call log is deleted after about two weeks, and the calls are a big part of the points of an officer. The Points report can keep a week with one press, and this keeps it without a press.
-- WHAT IT DOES: every night at 02:30 East Africa time it asks the call board, the one function the dashboard already uses, for the last finished week, and writes one row for each officer into points_call_weeks.
-- The same week is written again on each of the seven nights after it ends, so calls that a phone sent late are in the end. After that week is no longer the last finished one it is never written again.
-- The call board already gives one line for each trimmed name. The keep adds up by the trimmed name once more, so that one name can never meet itself in the insert, which the database refuses.
-- The line the board names unknown, for calls from a handset that has no officer name, is nobody and is left out.
-- It writes only what the board answers: a week with no answer, or a board that cannot say which calls are portfolio calls, writes nothing and removes nothing.
-- WHAT IT COSTS: one run of the board function a night, about four seconds on the live book in the quietest hours. Nothing on the upload and nothing on the call app.
-- NEEDS FIRST: RUN-ME-078 and RUN-ME-092, which make the call board, and RUN-ME-123, which makes the table. If one is missing the editor stops with a message and nothing is changed.
-- ALSO NEEDS pg_cron, which this book already has for the recorder. If you want to keep a week by hand, run in a new tab: select public.points_keep_calls with the Monday of the week between brackets, as a date.
-- Safe to run again: the job is replaced, never doubled.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It prints one row that names the nightly job.
create or replace function public.points_keep_calls(p_week date) returns integer language sql volatile set search_path = public, pg_catalog begin atomic with b as (select public.call_board_rollup(p_week, p_week + 6, p_week + 6, null::text[]) as j), r as (select btrim(e->>'name') as n, max(nullif(btrim(coalesce(e->>'team', '')), '')) as t, sum(coalesce((e->>'pfCalls')::integer, 0))::integer as c, sum(coalesce((e->>'pfDials')::integer, 0))::integer as d, round(sum(coalesce((e->>'duration')::numeric, 0)))::integer as s from b cross join lateral jsonb_array_elements(case when jsonb_typeof(b.j->'w') = 'array' then b.j->'w' else '[]'::jsonb end) as e where (b.j->>'pf') = 'true' and lower(btrim(coalesce(e->>'name', ''))) not in ('', '(unknown)') group by btrim(e->>'name')), ins as (insert into public.points_call_weeks (week_start, name, team, pf_calls, pf_dials, talk_secs) select p_week, n, t, c, d, s from r on conflict (week_start, name) do update set team = excluded.team, pf_calls = excluded.pf_calls, pf_dials = excluded.pf_dials, talk_secs = excluded.talk_secs, kept_at = now() returning 1) select count(*)::integer from ins; end;
create or replace function public.points_keep_last_week() returns integer language sql volatile set search_path = public, pg_catalog return (select public.points_keep_calls((date_trunc('week', now() at time zone 'Africa/Dar_es_Salaam'))::date - 7));
revoke execute on function public.points_keep_calls(date) from public, anon, authenticated;
grant execute on function public.points_keep_calls(date) to service_role;
revoke execute on function public.points_keep_last_week() from public, anon, authenticated;
grant execute on function public.points_keep_last_week() to service_role;
select cron.schedule('points-keep-calls', '30 23 * * *', 'select public.points_keep_last_week()');
select jobname, schedule, command from cron.job where jobname = 'points-keep-calls';
-- UNDO, alone, in a new tab: drop function if exists public.points_keep_last_week; drop function if exists public.points_keep_calls; then take the job named points-keep-calls off in the dashboard under Database and Cron jobs, or by the one line the chat gives for it.
-- END OF RUN-ME-124
