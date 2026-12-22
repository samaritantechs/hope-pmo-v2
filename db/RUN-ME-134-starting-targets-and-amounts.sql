-- RUN-ME-134: starting targets and amounts, so that no box is left empty. The owner asked for them on 22 Dec 2026 and will edit them.
-- The figures are a first proposal, not a rule. It writes only empty boxes: a figure already typed is kept exactly as it is.
-- In the four amount boxes of the commission screen a 0 counts as empty, because that screen saves an untouched box as 0.
-- Points levels and accommodation show in their reports, the weekly leader bonuses and the per customer amounts show on the commission screen.
-- Nothing is paid by itself. Safe to run again.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It answers one row for each setting with what it now holds.
insert into public.settings (key, value) values
('TARGET_EARLY_COL_PCT', '90'),
('TARGET_COL_PCT', '100'),
('TARGET_REC_PCT', '120'),
('POINTS_WEIGHTS', '{"calls":1,"performance":1,"perfCap":150,"checklist":4,"checklistLate":2,"followup":10,"followupPaid":10}'),
('POINTS_LADDERS', '{"*":[{"level":"BRONZE","min":250,"bonus":12500},{"level":"SILVER","min":325,"bonus":25000},{"level":"GOLD","min":400,"bonus":37500},{"level":"TITANIUM","min":500,"bonus":50000},{"level":"PREMIUM","min":600,"word":"PREMIUM"}],"OPM":[{"level":"BRONZE","min":250,"bonus":25000},{"level":"SILVER","min":325,"bonus":50000},{"level":"GOLD","min":400,"bonus":75000},{"level":"TITANIUM","min":500,"bonus":100000},{"level":"PREMIUM","min":600,"word":"PREMIUM"}],"FIELD OFFICER":[{"level":"BRONZE","min":150,"bonus":12500},{"level":"SILVER","min":225,"bonus":25000},{"level":"GOLD","min":300,"bonus":37500},{"level":"TITANIUM","min":375,"bonus":50000},{"level":"PREMIUM","min":450,"word":"PREMIUM"}]}'),
('WATCH_BARS', 'MANAGER=180; GMO=180; OPM=180; FIELD OFFICER=120'),
('ACCOMMODATION_BENCHMARKS', '{"MANAGER":{"sales":80,"collection":95,"recovery":100,"amount":50000},"GMO":{"sales":80,"collection":95,"recovery":100,"amount":50000}}'),
('PMO_WEEKLY_BONUS', '50000'),
('EARLY_WEEKLY_BONUS', '50000'),
('CMS_PAID_TZS', '100'),
('CMS_OVER_TZS', '150'),
('IMPREST_RECORD_LOW_PCT', '70'),
('RECOVERY_TARGET_MONTHLY', (select (count(*) * 700000 * 22)::text from public.teams))
on conflict (key) do update set value = excluded.value where coalesce(btrim(public.settings.value), '') in ('', '{}')
or (btrim(public.settings.value) = '0' and public.settings.key in ('PMO_WEEKLY_BONUS', 'EARLY_WEEKLY_BONUS', 'CMS_PAID_TZS', 'CMS_OVER_TZS'));
select key, value from public.settings where key in ('TARGET_EARLY_COL_PCT', 'TARGET_COL_PCT', 'TARGET_REC_PCT', 'POINTS_WEIGHTS', 'POINTS_LADDERS', 'WATCH_BARS', 'ACCOMMODATION_BENCHMARKS', 'PMO_WEEKLY_BONUS', 'EARLY_WEEKLY_BONUS', 'CMS_PAID_TZS', 'CMS_OVER_TZS', 'IMPREST_RECORD_LOW_PCT', 'RECOVERY_TARGET_MONTHLY') order by key;
-- END OF RUN-ME-134
