-- GMOs say they cant see their own IDs at HR staff data yet they in their zones already.
-- The owner, 15 Dec 2026. Handbook Parts 240 and 241. Read-only: it changes nothing.
-- It prints NO access code. A code is named by its holder name, role and teams only.
-- The first form of this file printed the code itself beside the name: that was wrong,
-- against the rule that a sign-in code never leaves the server, and is corrected here.
-- Do not paste or forward the table the first form printed.
-- OPTIONAL since the owner answered the same day: GMOs already have zones from access
-- codes, just ask them their missing pieces. It still lists, for every GMO access code,
-- what the HR registry holds for that person, which is what their missing pieces are:
-- role_has_advstaff_tab false: the HR staff data screen is closed to that role.
-- NOT IN staff_registry: no HR record carries that exact name, so there is nothing to fill.
-- ZONE cell is BLANK: the HR record exists and has no zone of its own.
select
ac.name as gmo_name,
ac.role as gmo_role,
ac.teams as gmo_teams,
(coalesce(r.tabs, '{}') @> ARRAY['advstaff']) as role_has_advstaff_tab,
sr.id as staff_registry_id,
sr.zone as staff_registry_zone,
case when sr.id is null then 'NOT IN staff_registry under this exact name'
when coalesce(trim(sr.zone), '') = '' then 'IN staff_registry, but its own ZONE cell is BLANK'
else 'IN staff_registry with a zone set' end as finding
from access_codes ac
left join roles r on r.role = ac.role
left join staff_registry sr on upper(trim(sr.name)) = upper(trim(ac.name))
where upper(ac.role) like 'GMO%'
order by ac.name;
-- Two GMO codes with the same name, role and teams are told apart by hand.
-- END OF gmo-staff-visibility
