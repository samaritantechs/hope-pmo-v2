-- RUN-ME-096  WHO IS AN EXTRA FOLLOWUP CUSTOMER, AS ONE SMALL ANSWER (30 Nov 2026). DB only: nothing is changed, nothing is deployed with it.
-- "add a 18 in a cycle icon so as to notice extra followeiup customers by just card" -- the owner, 30 Nov 2026 (handbook Part 179). The phone and the portal draw a small circled 18 beside the name of every customer who is in Extra followup.
-- WHO THAT IS is decided ONCE, by the Write-off module (api/_lib/writeoff.js, handbook Parts 175 and 177): a customer on the latest current defaulters deck whose chronic date is OLDER than the line (the same day eighteen calendar months ago: the day itself is not over it), or a customer who already has a checklist (a row of writeoff_cases). The LINE is worked out by the app (cutoffKey) and handed in as p_cutoff, so the month arithmetic is not written twice; this file only answers who is past it.
-- THE PHONE'S ROWS CARRY NO CHRONIC DATE (the register has none), and a read of the deck for every list would be a heavy read on the call app. So the app asks this function ONCE for the whole process, keeps the answer (api/_lib/extra-marks.js: stale-while-revalidate, a short wait, a list that cannot have it goes out unmarked and says so) and marks each list from memory. Nothing is added to /api/upload and nothing is read for each handset.
-- THE ANSWER is ONE value: {"day": the latest current deck's date, "cutoff": p_cutoff, "refs": [every REF, trimmed and in capitals, once, in plain character order], "cases": how many checklist customers there are (some may also be old)}. No paging and no row cap apply to one value. A book with no current deck answers {"day": null, "refs": []}; a NULL p_cutoff answers no customer who is old (a checklist customer still counts).
-- WHAT IT READS: the newest current day's rows of defaulter_snapshots through the existing date indexes (idx_def_snap_date_type), and writeoff_cases when that table is there (RUN-ME-094: without it the cases are simply none). It changes no row and adds no index. A customer dropped from a corrected same-day re-upload is still in the set (the set is by DATE, not by batch): no list holds such a customer, so nothing is ever marked wrongly by it.
-- MEASURED by tools/db-checks/extra-followup-refs.mjs on a test book of 800,000 deck rows (forty days of 20,400 rows, the newest day's current deck about 10,000, on a PostgreSQL made from the real schema): with a day's rows written in a block, the layout uploads have, one call touches 300 buffers; with every row in a random place, the worst layout a table can have, 6,687 buffers, never more than the table once (10,880 pages). The live seconds are NOT known. The function carries its own 5-second limit: a call that needs longer is cancelled by the database and the app keeps the last good set.
-- UNTIL IT IS RUN no 18 is drawn anywhere, the lists are exactly as they were, and the Write-off tab says which file to run. If the function ever fails, the last good set (under three hours old) stands in; with none, the list goes out unmarked and says so.
-- HOW TO RUN: paste all of it into a NEW SQL editor tab and press Run. The last line before the END line answers one row.
create or replace function extra_followup_refs(p_cutoff date)
returns jsonb
language plpgsql
stable
set statement_timeout = '5s'
as $$
declare
v_day date;
v_old jsonb;
v_cases jsonb := '[]'::jsonb;
begin
select max(snapshot_date) into v_day from defaulter_snapshots where snapshot_type = 'current';
select coalesce(jsonb_agg(x.ref order by x.ref collate "C"), '[]'::jsonb) into v_old
from (
select distinct upper(btrim(s.ref)) as ref
from defaulter_snapshots s
where s.snapshot_type = 'current'
and s.snapshot_date = v_day
and s.chronic_date < p_cutoff
and btrim(s.ref) <> ''
) x;
if to_regclass('public.writeoff_cases') is not null then
execute 'select coalesce(jsonb_agg(distinct upper(btrim(ref))), ''[]''::jsonb) from public.writeoff_cases where btrim(ref) <> ''''' into v_cases;
end if;
return jsonb_build_object(
'day', v_day,
'cutoff', p_cutoff,
'refs', coalesce((select jsonb_agg(e order by e collate "C") from (select distinct e from jsonb_array_elements_text(v_old || v_cases) e) u), '[]'::jsonb),
'cases', jsonb_array_length(v_cases));
end;
$$;
revoke execute on function extra_followup_refs(date) from public, anon, authenticated;
grant execute on function extra_followup_refs(date) to service_role;
-- DID IT LAND? One row: the latest current deck's date and how many customers are in Extra followup by the line eighteen months before today (the database's own date: UTC).
select r->>'day' as latest_current_deck, jsonb_array_length(r->'refs') as extra_followup_customers, (r->>'cases')::int as of_them_with_a_checklist from (select extra_followup_refs((current_date - interval '18 months')::date) as r) t;
-- UNDO, alone: drop function if exists extra_followup_refs(date);
-- END OF THE SCRIPT: if the editor shows this line, the whole text arrived.
