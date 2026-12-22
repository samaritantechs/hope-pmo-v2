-- =====================================================================================
-- RUN-ME-101: FOUR COUNTS ABOUT ACCESS CODES -- READ-ONLY.
-- Changes nothing. Pasted in a NEW tab of the SQL editor. Prints four numbers: no name, no code.
--
-- Always use SQL for anything you cannot directly reach: the owner, 2 Dec 2026.
-- See docs/HANDOFF.md Part 207: a view-only code changes nothing, and a code never leaves the server.
--
-- LINE 2  ACCESS CODES WITH NO NAME. The Access codes form and the upload both refuse a code
--         with no name, so this should be 0. If it is not: on the collection board of the
--         dashboard, the month report, the leader reports and the staff export, such a code is
--         shown BY ITS CODE where a name should stand. The cure is to give it a name in Settings.
-- LINE 3  VIEW-ONLY CODES. Until 9 Dec 2026 each of them could finalize or reopen the advance
--         month, change Iliyonasia entries, file and decide leave, and reset the tabs of roles,
--         and could read the codes of other people in the Audit log.
-- LINE 4  CODES THAT CAN OPEN THE AUDIT LOG WITHOUT BEING AN ADMIN, meaning the Audit tab, on the
--         code or through its role, and no Settings tab. Until 9 Dec 2026 the answer of the log
--         carried the code of everybody who had made a change.
-- The tabs of a code are its own and those of its role together, the role matched whatever its
-- capitals, which is the rule of the sign-in itself: resolveTabs and pickRoleTabs in
-- api/_lib/auth.js. Where two rows of Roles and access differ only in their capitals, the tabs of
-- both are taken: the widest reading.
-- =====================================================================================

begin read only;

with c as (select upper(btrim(coalesce(role, ''))) as role_key, coalesce(tabs, '{}'::text[]) as own_tabs, btrim(coalesce(name, '')) as nm from public.access_codes),
t as (select c.role_key, c.nm, c.own_tabs || coalesce((select array_agg(x) from public.roles r, unnest(coalesce(r.tabs, '{}'::text[])) as x where upper(btrim(r.role)) = c.role_key), '{}'::text[]) as all_tabs from c)
select 1 as line, 'access codes in the book' as what, count(*)::text as answer from t
union all
select 2, 'access codes with NO name', (count(*) filter (where nm = ''))::text from t
union all
select 3, 'view-only codes (role AUDITOR, READONLY, READ ONLY or READ-ONLY)', (count(*) filter (where role_key in ('AUDITOR', 'READONLY', 'READ ONLY', 'READ-ONLY')))::text from t
union all
select 4, 'codes that can open the Audit log and are neither an admin nor view-only (the Audit tab, without Settings)',
(count(*) filter (where role_key not in ('ADMIN', 'SIMU IMEPOTEA', 'AUDITOR', 'READONLY', 'READ ONLY', 'READ-ONLY') and 'audit' = any(all_tabs) and not ('settings' = any(all_tabs))))::text from t
order by line;

commit;
-- END OF RUN-ME-101
