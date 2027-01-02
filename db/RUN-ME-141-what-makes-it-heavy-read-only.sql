-- RUN-ME-141: WHAT MAKES THE SYSTEM HEAVY. 2 Jan 2027, handbook Part 372. READ ONLY: it changes nothing.
-- Paste it all in a NEW tab and press Run, then send back the whole table.
-- The owner, 2 Jan 2027: the app is heavy i dont knpw wether its postgress or anything else please checkup throuout.
-- It prints, from the database itself: the statements it has spent the most time on, the biggest tables and their dead rows,
-- how often the tables are read from memory, the connections open now, this weeks calls, and since when it has been counting.
with s as (select row_number() over (order by total_exec_time desc) as k, calls, total_exec_time as t, mean_exec_time as m, max_exec_time as x, rows as r, left(replace(replace(query, chr(10), ' '), chr(13), ' '), 140) as q from pg_stat_statements where query not ilike '%pg_stat%' order by total_exec_time desc limit 12),
z as (select row_number() over (order by pg_total_relation_size(relid) desc) as k, relname::text as name, pg_total_relation_size(relid) as b, n_live_tup as live, n_dead_tup as dead, coalesce(last_autovacuum, last_vacuum) as vac from pg_stat_user_tables order by 3 desc limit 10),
h as (select round(100.0 * sum(heap_blks_hit) / nullif(sum(heap_blks_hit) + sum(heap_blks_read), 0), 1) as pct from pg_statio_user_tables),
c as (select row_number() over (order by count(*) desc) as k, coalesce(state, 'none') as st, count(*) as n from pg_stat_activity where backend_type = 'client backend' group by 2),
w as (select count(*) as n, count(distinct user_id) as u, count(distinct call_date) as d from call_logs where call_date >= date_trunc('week', current_date)::date)
select '1 most time spent' as part, k, q as what, 'runs ' || calls || ' / total s ' || round(t / 1000) || ' / avg ms ' || round(m::numeric, 1) || ' / worst s ' || round((x / 1000)::numeric, 1) || ' / rows ' || r as figures from s
union all
select '2 biggest tables', k, name, pg_size_pretty(b) || ' / rows ' || live || ' / dead ' || dead || ' / vacuumed ' || coalesce(to_char(vac, 'DD Mon HH24:MI'), 'never') from z
union all
select '3 read from memory', 1, 'tables, percent', pct::text from h
union all
select '4 connections now', k, st, n::text from c
union all
select '5 calls this week', 1, 'calls / phones / days', n || ' / ' || u || ' / ' || d from w
union all
select '6 counting since', 1, 'pg_stat_statements', to_char(stats_reset, 'DD Mon YYYY HH24:MI') from pg_stat_statements_info
order by 1, 2;
-- END OF RUN-ME-141
