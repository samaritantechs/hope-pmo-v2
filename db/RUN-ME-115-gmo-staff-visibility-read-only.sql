-- "GMOs say they cant see their own IDs at HR staff data yet they in their zones already" --
-- the owner, 15 Dec 2026 (handbook Part 240). Read-only. Changes nothing, prints no secret:
-- no access code's own sign-in value is here, only its own label (G1, G2 ...) and its holder's
-- plain name and role, exactly as the HR staff data screen itself already shows those to an
-- admin. Answers which of the two real causes it is, for every GMO-named access code:
-- (a) the GMO's own ROLE does not carry the advstaff tab at all, so the screen is closed to
--     them (role_has_advstaff_tab reads false), or
-- (b) the tab IS open to them, but no staff_registry row of their own exact name exists, or
--     one does and its own ZONE cell is blank -- advStaff's own zone filter
--     (api/_lib/portal-core.js, advZoneOk_) keeps only rows whose zone exactly matches one of
--     the zones the GMO's own access code resolves to from its teams; a row with no zone at
--     all can never match any zone, so it is filtered out of the GMO's own view of the list,
--     however correctly their TEAMS are zoned on Teams & Staff.
select
  ac.code as access_code,
  ac.name as gmo_name,
  ac.role as gmo_role,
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
-- END OF gmo-staff-visibility
