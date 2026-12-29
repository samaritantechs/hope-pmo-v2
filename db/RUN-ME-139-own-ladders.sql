-- RUN-ME-139: five roles each get a points ladder of their own, with the figures pasted on 29 Dec 2026.
-- The roles are CREDIT ANALYST, RECOVERY OFFICER, EXPECTED OFFICER, BIKE OFFICER and PMO COLLECTION.
-- Nothing else changes: other ladders, point weights and accommodation stay as they are.
-- It runs only when last week is already locked, so finished weeks keep their figures.
-- The answer says DONE or NOT DONE, then what every role can earn in a week as the settings now stand.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run.
create table if not exists public.settings_before_139 as select key, value from public.settings where key = 'POINTS_LADDERS';
alter table public.settings_before_139 enable row level security;
create temp table if not exists nl139 (role text, ord int, lvl text, minp int, bonus int);
delete from nl139;
insert into nl139 values ('CREDIT ANALYST', 1, 'BRONZE', 325, 12500), ('CREDIT ANALYST', 2, 'SILVER', 400, 25000), ('CREDIT ANALYST', 3, 'GOLD', 500, 37500), ('CREDIT ANALYST', 4, 'TITANIUM', 600, 50000), ('CREDIT ANALYST', 5, 'PREMIUM', 700, null);
insert into nl139 values ('RECOVERY OFFICER', 1, 'BRONZE', 325, 6250), ('RECOVERY OFFICER', 2, 'SILVER', 400, 12500), ('RECOVERY OFFICER', 3, 'GOLD', 500, 18750), ('RECOVERY OFFICER', 4, 'TITANIUM', 600, 25000), ('RECOVERY OFFICER', 5, 'PREMIUM', 700, null);
insert into nl139 values ('EXPECTED OFFICER', 1, 'BRONZE', 300, 12500), ('EXPECTED OFFICER', 2, 'SILVER', 400, 25000), ('EXPECTED OFFICER', 3, 'GOLD', 450, 37500), ('EXPECTED OFFICER', 4, 'TITANIUM', 500, 50000), ('EXPECTED OFFICER', 5, 'PREMIUM', 550, null);
insert into nl139 values ('BIKE OFFICER', 1, 'BRONZE', 325, 12500), ('BIKE OFFICER', 2, 'SILVER', 400, 25000), ('BIKE OFFICER', 3, 'GOLD', 500, 37500), ('BIKE OFFICER', 4, 'TITANIUM', 600, 50000), ('BIKE OFFICER', 5, 'PREMIUM', 700, null);
insert into nl139 values ('PMO COLLECTION', 1, 'BRONZE', 280, 12500), ('PMO COLLECTION', 2, 'SILVER', 330, 25000), ('PMO COLLECTION', 3, 'GOLD', 380, 37500), ('PMO COLLECTION', 4, 'TITANIUM', 420, 50000), ('PMO COLLECTION', 5, 'PREMIUM', 500, null);
update public.settings s set value = (coalesce(nullif(btrim(s.value), '')::jsonb, '{}'::jsonb) || (select jsonb_object_agg(x.role, x.ladder) from (select n.role, jsonb_agg(jsonb_strip_nulls(jsonb_build_object('level', n.lvl, 'min', n.minp, 'bonus', n.bonus, 'word', case when n.lvl = 'PREMIUM' then coalesce(o.e->>'word', 'PREMIUM') end, 'need', o.e->'need')) order by n.ord) as ladder from nl139 n left join lateral (select t.e from jsonb_array_elements(coalesce(nullif(btrim(s.value), '')::jsonb->n.role, nullif(btrim(s.value), '')::jsonb->'*', '[]'::jsonb)) as t(e) where t.e->>'level' = n.lvl limit 1) o on true group by n.role) x))::text where s.key = 'POINTS_LADDERS' and exists (select 1 from public.bonus_weeks b where b.kind = 'points' and b.week_start = date_trunc('week', now() at time zone 'Africa/Nairobi')::date - 7);
create temp table if not exists rl139 (ord int, role text);
delete from rl139;
insert into rl139 values (1, 'GMO'), (2, 'OPM'), (3, 'MANAGER'), (4, 'CREDIT ANALYST'), (5, 'RECOVERY OFFICER'), (6, 'EXPECTED OFFICER'), (7, 'BIKE OFFICER'), (8, 'PMO COLLECTION'), (9, 'LEGAL'), (10, 'FIELD OFFICER');
create temp table if not exists ans139 (ord int, role text, from_points numeric, from_accommodation numeric, most_in_a_week numeric);
delete from ans139;
insert into ans139 (ord, role) select 0, case when exists (select 1 from public.bonus_weeks b where b.kind = 'points' and b.week_start = date_trunc('week', now() at time zone 'Africa/Nairobi')::date - 7) then 'DONE' else 'NOT DONE: open Weekly bonus once, then run this again' end;
insert into ans139 select r.ord, r.role, p.top, a.amt, p.top + a.amt from rl139 r, lateral (select coalesce((select max((t.e->>'bonus')::numeric) from public.settings s, jsonb_array_elements(coalesce(nullif(btrim(s.value), '')::jsonb->r.role, nullif(btrim(s.value), '')::jsonb->'*', '[]'::jsonb)) as t(e) where s.key = 'POINTS_LADDERS' and t.e->>'level' <> 'PREMIUM'), 0) as top) p, lateral (select coalesce((select (nullif(btrim(s.value), '')::jsonb->r.role->>'amount')::numeric from public.settings s where s.key = 'ACCOMMODATION_BENCHMARKS'), 0) as amt) a;
select role, from_points, from_accommodation, most_in_a_week from ans139 order by ord;
-- UNDO, alone, in a new tab: update public.settings s set value = b.value from public.settings_before_139 b where s.key = b.key;
-- END OF RUN-ME-139
