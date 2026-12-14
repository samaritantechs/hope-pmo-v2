-- RUN-ME-111: READ ONLY. Every ACTIVE Field Officer whose staff_registry.zone is blank right now, with the
-- team parsed off their own role word, whether that team or its GMO can resolve a zone at all by the
-- rule a teams zone is its GMOs, the teamsZoned function in api/_lib/zone.js, and what each row needs.
-- Changes nothing. Handbook Part 50 and 52. sp/tm/gz/tz written here the same way RUN-ME-108 and the
-- big staff-changes template write them. Why: the owner asked, 14 Dec 2026, for a WhatsApp bullet
-- list of field officers missing a zone, to post in the GMO group. Since the same days login fix, a
-- Field Officer whose team resolves a zone heals on their own next sign-in with no reply needed --
-- this report says so per row, so only the genuinely stuck ones need asking.
begin read only;
with sp as (select '[\s\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]'::text as blank, '^([-\u2010-\u2015_.\u00B7]+|n/?a|none|nil|null|hakuna|0|no[ -].*|\(unassigned\).*)$'::text as nobody),
tm as (select t.team, regexp_replace(upper(t.team), '[^A-Z0-9]', '', 'g') as tkey, case when c.g_named then c.g end as gmo, case when c.g_named then upper(regexp_replace(c.g, sp.blank || '+', ' ', 'g')) end as gkey, case when c.z_named then upper(regexp_replace(c.z, sp.blank || '+', ' ', 'g')) end as own from public.teams t cross join sp cross join lateral (select regexp_replace(coalesce(t.gmo, ''), '^' || sp.blank || '+|' || sp.blank || '+$', '', 'g') as g, regexp_replace(coalesce(t.zone, ''), '^' || sp.blank || '+|' || sp.blank || '+$', '', 'g') as z) c0 cross join lateral (select c0.g, c0.z, c0.g <> '' and c0.g !~* sp.nobody as g_named, c0.z <> '' and c0.z !~* sp.nobody as z_named) c),
gz as (select g.gkey, case when count(*) = 1 then min(g.zone) end as zone, count(*) as zones_n, string_agg(g.zone || ' on ' || g.teams, ', ' order by g.teams desc, g.zone collate "C") as spread from (select m.gkey, m.own as zone, count(*) as teams from tm m where m.gkey is not null and m.own is not null group by m.gkey, m.own) g group by g.gkey),
tz as (select m.team, m.tkey, m.gmo, coalesce(m.own, gz.zone) as zone, case when m.own is not null then 'team' when gz.zone is not null then 'gmo' end as how, case when m.own is null and gz.zones_n > 1 then gz.spread end as spread from tm m left join gz on gz.gkey = m.gkey),
fo as (select s.id as staff_id, s.name, case when position(' - ' in s.role) > 0 then trim(substring(s.role from position(' - ' in s.role) + 3)) end as team_on_role, s.zone as registry_zone from public.staff_registry s where upper(trim(split_part(s.role, ' - ', 1))) = 'FIELD OFFICER' and upper(coalesce(s.status, '')) = 'ACTIVE'),
missing as (select f.*, regexp_replace(upper(coalesce(f.team_on_role, '')), '[^A-Z0-9]', '', 'g') as team_key from fo f cross join sp where coalesce(f.registry_zone, '') = '' or f.registry_zone ~* sp.nobody),
ans as (select m.name, coalesce(m.team_on_role, '(no team on file)') as team, tz.zone as team_would_resolve_to, case when m.team_on_role is null then 'NO TEAM ON FILE: cannot resolve a zone at all, ask the GMO which team not only which zone' when tz.zone is not null then 'will self-heal to ' || tz.zone || ' at their own next sign-in: no reply needed' else 'STUCK: that team has no zone of its own and the GMOs other teams give none either, ask the GMO group' end as what_it_needs, (tz.zone is null) as still_stuck from missing m left join tz on tz.tkey = m.team_key)
select * from ans order by still_stuck desc, team, name;
commit;
-- END OF RUN-ME-111
