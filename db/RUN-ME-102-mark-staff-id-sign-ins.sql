-- RUN-ME-102: mark the HOPE Calls registrations that ALREADY signed in with a staff ID. Handbook Part 215.
-- The owner, 13 Dec 2026: those who login already by ID - those are the right ones to appear.
-- Ripoti lists an officer only when their registration carries the staff ID its sign-in proved.
-- A sign-in made before the staff ID column existed could not write it down. This file writes it for them.
-- WHO IS MARKED: an officer registration with no staff ID yet, whose name is exactly the name HR holds
-- AND whose number is a number HR holds for that same staff member. That is what a sign-in by staff ID
-- leaves behind: it writes the HR name, and it is refused unless the number is one HR holds.
-- NEVER MARKED: a leader, a lost phone, a registration that already carries a staff ID, a name or a
-- number that differs, and a registration that fits two HR records at once. That one is counted and left.
-- When one of two HR records is Active and the other Inactive, the Active one is taken: an Inactive
-- record cannot sign in. Safe to run again: a second run marks nothing and says so.
-- It adds the staff ID column when it is missing, waiting two seconds at most for the table.
-- It prints four numbers and no name. Paste ALL of it, down to the END line, in a NEW tab.
-- TO TAKE EVERY MARK OFF AGAIN, never needed, the next sign-in writes each one back:
-- update public.call_users set staff_id = null where is_leader is not true;
set local lock_timeout = '2s';
alter table public.call_users add column if not exists staff_id text;
with hr as (select s.id, upper(btrim(s.name)) as nm, upper(btrim(coalesce(s.status, ''))) <> 'INACTIVE' as act, right(regexp_replace(regexp_replace(regexp_replace(coalesce(h.ph, ''), '[^0-9]', '', 'g'), '^255', ''), '^0+', ''), 9) as ph from public.staff_registry s cross join lateral (values (s.phone), (s.phone2)) as h(ph) where btrim(coalesce(s.id, '')) <> '' and btrim(coalesce(s.name, '')) <> ''),
fit as (select u.user_id, count(distinct hr.id) filter (where hr.act) as n_act, min(hr.id) filter (where hr.act) as id_act, count(distinct hr.id) filter (where not hr.act) as n_off, min(hr.id) filter (where not hr.act) as id_off from public.call_users u join hr on hr.ph <> '' and hr.ph = right(regexp_replace(regexp_replace(regexp_replace(coalesce(u.phone, ''), '[^0-9]', '', 'g'), '^255', ''), '^0+', ''), 9) and hr.nm = upper(btrim(u.name)) where btrim(coalesce(u.staff_id, '')) = '' and u.is_leader is not true and upper(btrim(coalesce(u.role, ''))) <> 'SIMU IMEPOTEA' group by u.user_id),
pick as (select user_id, case when n_act = 1 then id_act when n_act = 0 and n_off = 1 then id_off end as id from fit),
done as (update public.call_users u set staff_id = p.id from pick p where p.id is not null and u.user_id = p.user_id and btrim(coalesce(u.staff_id, '')) = '' returning 1)
select (select count(*) from done) as marked_now, (select count(*) from public.call_users where btrim(coalesce(staff_id, '')) <> '') as already_marked_before, (select count(*) from pick where id is null) as fits_two_hr_records_left, (select count(*) from public.call_users where btrim(coalesce(staff_id, '')) = '' and is_leader is not true and upper(btrim(coalesce(role, ''))) <> 'SIMU IMEPOTEA') - (select count(*) from done) as officers_still_without;
-- END OF RUN-ME-102
