-- RUN-ME-121: a staff ID belongs to one person, so it may sit on the sign-ins of ONE name only.
-- RUN-ME-120 found two staff IDs that each sat on two sign-ins of different names: a second sign-in under another name carried the staff ID of a manager.
-- For every staff ID found on sign-ins of two or more names this reads the name HR holds for it.
-- A sign-in name fits when it shares a whole word of three letters or more with the name in the registry.
-- When the HR record is Active and exactly ONE name fits, the staff ID stays on that name and is taken off the other sign-ins.
-- Else nothing is changed and the row says LOOK. A lost phone sign-in and a sign-in with no name are not counted.
-- It never writes a staff ID anywhere and it prints NO access code: a sign-in is named by its name and its role.
-- Every sign-in it clears is kept in public.staff_id_dedupe_log, the undo is at the foot, and a second run changes nothing.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW SQL editor tab and press Run. One row for each sign-in of each staff ID found on two names.
create table if not exists public.staff_id_dedupe_log (at timestamptz default now(), code_name text, code_role text, staff_id text, kept_on text);
alter table public.staff_id_dedupe_log enable row level security;
with ac as (select a.ctid as rid, a.name as code_name, a.role as code_role, regexp_replace(upper(btrim(a.name)), '\s+', ' ', 'g') as nkey, upper(btrim(a.staff_id)) as sid from access_codes a where nullif(btrim(coalesce(a.staff_id, '')), '') is not null and nullif(btrim(coalesce(a.name, '')), '') is not null and upper(btrim(coalesce(a.role, ''))) <> 'SIMU IMEPOTEA'),
dbl as (select ac.sid from ac group by ac.sid having count(distinct ac.nkey) > 1),
hr as (select upper(btrim(s.id)) as sid, min(s.name) as hr_name, regexp_replace(upper(btrim(min(s.name))), '\s+', ' ', 'g') as hkey, bool_and(upper(btrim(coalesce(s.status, ''))) <> 'INACTIVE') as live from staff_registry s group by upper(btrim(s.id))),
d1 as (select ac.*, h.hr_name, coalesce(h.live, false) as live, h.sid is not null as found, exists (select 1 from regexp_split_to_table(ac.nkey, '[^A-Z]+') as sw(w) join regexp_split_to_table(coalesce(h.hkey, ''), '[^A-Z]+') as hw(w) on hw.w = sw.w where length(sw.w) >= 3) as fits from ac join dbl on dbl.sid = ac.sid left join hr h on h.sid = ac.sid),
d2 as (select d1.*, (select count(distinct x.nkey) from d1 x where x.sid = d1.sid and x.fits) as nfit from d1),
d as (select d2.*, d2.found and d2.live and d2.nfit = 1 as decided, (select string_agg(distinct x.code_name, ' / ') from d2 x where x.sid = d2.sid and x.fits) as kept_names from d2),
upd as (update access_codes a set staff_id = null from d where a.ctid = d.rid and d.decided and not d.fits returning 1),
lg as (insert into public.staff_id_dedupe_log (code_name, code_role, staff_id, kept_on) select d.code_name, d.code_role, d.sid, d.kept_names from d where d.decided and not d.fits returning 1)
select r.staff_id, r.name_in_registry, r.sign_in, r.what_happens from (select d.sid as staff_id, coalesce(d.hr_name, 'not in the registry') as name_in_registry, d.code_name || ' / ' || upper(btrim(coalesce(d.code_role, ''))) as sign_in, case when not d.found then 'LOOK: nothing changed, the staff ID is not in the registry' when not d.live then 'LOOK: nothing changed, the record is Inactive' when d.nfit = 0 then 'LOOK: nothing changed, no sign-in name shares a word with the registry name' when d.nfit > 1 then 'LOOK: nothing changed, more than one name shares a word with the registry name' when d.fits then 'KEPT: its name shares a word with the registry name' else 'CLEARED: its name shares no word with the registry name' end as what_happens from d union all select '-', '-', '-', 'NO STAFF ID IS ON SIGN-INS OF TWO DIFFERENT NAMES: nothing to do' where not exists (select 1 from dbl)) r order by r.staff_id collate "C", r.sign_in collate "C";
-- UNDO, alone, in a new tab, this one line:
-- update access_codes a set staff_id = l.staff_id from public.staff_id_dedupe_log l where a.name = l.code_name and a.role = l.code_role and a.staff_id is null;
-- END OF RUN-ME-121
