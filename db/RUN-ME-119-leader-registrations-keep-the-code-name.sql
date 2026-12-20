-- RUN-ME-119: the HOPE Calls registration of a leader carries the name on the access code of that leader again.
-- From 15 to 20 Dec 2026 a leader who signed in with a staff ID had the registry spelling of the name written on the phone registration.
-- The phone finds a leader by that name, so such a leader lost the way across to the portal, the own Exp.Def list and the live teams.
-- This writes the name on the access code back on each such registration. The code is found by the staff ID the registration carries.
-- A registration is changed only when exactly ONE named access code carries its staff ID. An officer and a lost phone are never touched.
-- It also puts that name on the call logs those phones synced under the registry spelling since 15 Dec 2026, so that the call boards count each leader under one name.
-- A call log is changed only when it belongs to such a registration and carries exactly the registry name of that staff ID. An officer keeps the registry name.
-- Safe to run again: a second run changes nothing, and the next sign-in of each leader writes the same name. It prints four counts, no name.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW SQL editor tab and press Run.
with ac as (select a.name as code_name, upper(btrim(a.staff_id)) as sid from access_codes a where nullif(btrim(coalesce(a.staff_id, '')), '') is not null and nullif(btrim(coalesce(a.name, '')), '') is not null and upper(btrim(coalesce(a.role, ''))) <> 'SIMU IMEPOTEA'),
one as (select ac.sid, min(ac.code_name) as code_name from ac group by ac.sid having count(*) = 1),
lead as (select u.user_id, upper(btrim(u.staff_id)) as sid from call_users u where u.is_leader and nullif(btrim(coalesce(u.staff_id, '')), '') is not null and upper(btrim(coalesce(u.role, ''))) <> 'SIMU IMEPOTEA'),
upd as (update call_users u set name = one.code_name from lead join one on one.sid = lead.sid where u.user_id = lead.user_id and upper(btrim(coalesce(u.name, ''))) <> upper(btrim(one.code_name)) returning u.user_id),
hr as (select upper(btrim(s.id)) as sid, upper(btrim(s.name)) as hr_key from staff_registry s where nullif(btrim(coalesce(s.name, '')), '') is not null),
logs as (update call_logs l set officer = one.code_name from lead join one on one.sid = lead.sid join hr on hr.sid = lead.sid where l.user_id = lead.user_id and l.call_date >= date '2026-12-15' and upper(btrim(coalesce(l.officer, ''))) = hr.hr_key and hr.hr_key <> upper(btrim(one.code_name)) returning 1)
select (select count(*) from lead) as leader_registrations_with_a_staff_id, (select count(*) from upd) as names_put_back, (select count(*) from lead left join one on one.sid = lead.sid where one.sid is null) as left_no_single_code_carries_the_staff_id, (select count(*) from logs) as call_logs_put_under_the_code_name;
-- END OF RUN-ME-119
