-- RUN-ME-113: READ ONLY. For nine candidate team names -- todays four failing adds, Team Muleba, and the four
-- still unanswered since 14 Dec -- the Teams and Staff exact answer: the team, its GMO, its zone, how the zone was
-- found, and the spread of zones when a GMO own teams disagree; and up to five near-miss team names that share a
-- run of the same letters, with their own zone. Changes nothing. Handbook Parts 50, 52 and 224, api/_lib/zone.js
-- teamsZoned rule, written here the same way the staff-changes template own tm/gz/tz are, db/RUN-ME-108, copied,
-- not rewritten, with one column added, the GMO name, so a team with no zone and no GMO at all is told apart from
-- one whose GMO is named but has no zoned team, and from one that is not on the sheet under this spelling at all.
-- Why: list all staff not added since 10th Dec, and why teams with zones already filed still fail to add staff,
-- the owner, 15 Dec 2026. Eight new-hire forms against TEAM MASWA, TEAM BARIADI, TEAM SHINYANGA and TEAM MASUMBWE
-- came back NOT ADDED; three more, Team Muleba, are about to be filed; and four from 14 Dec, TEAM BUNDA, TEAM
-- TEMEKE, TEAM KIHONDA B, NYAMAGANA B, never had an answer. This shows what Teams and Staff really holds under or
-- near all nine names.
begin read only;
with sp as (select '[\s\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]'::text as blank, '^([-\u2010-\u2015_.\u00B7]+|n/?a|none|nil|null|hakuna|0|no[ -].*|\(unassigned\).*)$'::text as nobody),
tm as (select t.team, regexp_replace(upper(t.team), '[^A-Z0-9]', '', 'g') as tkey, case when c.g_named then c.g end as gmo, case when c.g_named then upper(regexp_replace(c.g, sp.blank || '+', ' ', 'g')) end as gkey, case when c.z_named then upper(regexp_replace(c.z, sp.blank || '+', ' ', 'g')) end as own from public.teams t cross join sp cross join lateral (select regexp_replace(coalesce(t.gmo, ''), '^' || sp.blank || '+|' || sp.blank || '+$', '', 'g') as g, regexp_replace(coalesce(t.zone, ''), '^' || sp.blank || '+|' || sp.blank || '+$', '', 'g') as z) c0 cross join lateral (select c0.g, c0.z, c0.g <> '' and c0.g !~* sp.nobody as g_named, c0.z <> '' and c0.z !~* sp.nobody as z_named) c),
gz as (select g.gkey, case when count(*) = 1 then min(g.zone) end as zone, count(*) as zones_n, string_agg(g.zone || ' on ' || g.teams, ', ' order by g.teams desc, g.zone collate "C") as spread from (select m.gkey, m.own as zone, count(*) as teams from tm m where m.gkey is not null and m.own is not null group by m.gkey, m.own) g group by g.gkey),
tz as (select m.team, m.tkey, m.gmo, coalesce(m.own, gz.zone) as zone, case when m.own is not null then 'team' when gz.zone is not null then 'gmo' end as how, case when m.own is null and gz.zones_n > 1 then gz.spread end as spread from tm m left join gz on gz.gkey = m.gkey),
cand(typed) as (values ('TEAM MASWA'), ('TEAM BARIADI'), ('TEAM SHINYANGA'), ('TEAM MASUMBWE'), ('TEAM MULEBA'), ('TEAM BUNDA'), ('TEAM TEMEKE'), ('TEAM KIHONDA B'), ('NYAMAGANA B')),
ans as (select c.typed, regexp_replace(upper(c.typed), '[^A-Z0-9]', '', 'g') as typed_key, e.team as exact_team, e.gmo as exact_gmo, e.zone as exact_zone, e.how as exact_how, e.spread as exact_spread, (select string_agg(n.team || ' -> ' || coalesce(n.zone, '(no zone)'), ' | ' order by n.team) from (select tz.team, tz.zone from tz where tz.tkey <> regexp_replace(upper(c.typed), '[^A-Z0-9]', '', 'g') and length(regexp_replace(upper(c.typed), '[^A-Z0-9]', '', 'g')) >= 4 and length(tz.tkey) >= 4 and (tz.tkey like '%' || regexp_replace(upper(c.typed), '[^A-Z0-9]', '', 'g') || '%' or regexp_replace(upper(c.typed), '[^A-Z0-9]', '', 'g') like '%' || tz.tkey || '%' or (length(regexp_replace(upper(c.typed), '[^A-Z0-9]', '', 'g')) >= 8 and length(tz.tkey) >= 8 and right(regexp_replace(upper(c.typed), '[^A-Z0-9]', '', 'g'), 8) = right(tz.tkey, 8))) order by tz.team limit 5) n) as near_misses from cand c left join tz e on e.tkey = regexp_replace(upper(c.typed), '[^A-Z0-9]', '', 'g') order by c.typed)
select * from ans;
commit;
-- END OF RUN-ME-113
