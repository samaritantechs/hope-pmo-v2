// db/RUN-ME-096 (extra_followup_refs: who is in Extra followup, as one small database answer) and the app's use of it, pinned.
//
// "add a 18 in a cycle icon so as to notice extra followeiup customers by just card" -- the owner, 30 Nov 2026 (handbook Part 179). The circled 18 on the phone's lists is drawn from this ONE
// answer, asked once for the whole process (api/_lib/extra-marks.js), because the phone's rows carry no chronic date and a read of the deck for every list would be a heavy read on the call
// app (CLAUDE.md section 1). The file runs on the owner's book by hand; the app trusts its answer to mark customers; so what the file says, what the app asks, what the line is and what the
// check measures are held together here. The answers, the pages and the privileges are measured by tools/db-checks/extra-followup-refs.mjs on a real PostgreSQL (run by hand; it needs one);
// the app's behaviour is in test/extra-marks.test.mjs, test/extra-marks-phone.test.mjs and test/portal.test.mjs; this file is what `npm test` can hold without a database.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const F096 = read('db/RUN-ME-096-extra-followup-refs.sql');
const CHECK = read('tools/db-checks/extra-followup-refs.mjs');
const MARKS = read('api/_lib/extra-marks.js');
const WO = read('api/_lib/writeoff.js');
const MOCK = read('test/snapshot-totals-rpc.mjs');
const MODEL = read('test/extra-followup-model.mjs');
const norm = s => s.replace(/\s+/g, ' ').trim();
const sqlCode = text => text.split('\n').filter(l => !/^\s*--/.test(l)).join('\n');
const jsCode = text => text.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
const FN = norm(sqlCode(F096));
const APP = jsCode(MARKS);

test('RUN-ME-096 is a block the owner can paste: small, flush-left, plain text, with its END line', () => {
  assert.ok(F096.length < 10000, 'under 10,000 characters: ' + F096.length);
  assert.ok(!F096.split('\n').some(l => /^\s/.test(l)), 'no line starts with a blank: nothing for an editor\'s indentation to pile up on');
  assert.ok(!/[^\x09\x0A\x20-\x7E]/.test(F096), 'plain ASCII');
  assert.match(F096.split('\n').filter(Boolean).pop(), /^-- END OF THE SCRIPT:/, 'it ends with the line the owner looks for');
});

test('RUN-ME-096 answers ONE value {day, cutoff, refs, cases} of the REFs in Extra followup, refs never null, in plain character order', () => {
  assert.match(FN, /^create or replace function extra_followup_refs\(p_cutoff date\) returns jsonb language plpgsql stable set statement_timeout = '5s' as \$\$/,
    'the name, the one argument (the app asks for it by name), a single jsonb value (one row: no row cap, no paging), stable, and a time limit of its own: a slow database costs the app one failed call, never a hung list');
  assert.match(FN, /select max\(snapshot_date\) into v_day from defaulter_snapshots where snapshot_type = 'current';/, 'the newest CURRENT day: the Defaulters screens\' own book');
  assert.match(FN, /select distinct upper\(btrim\(s\.ref\)\) as ref from defaulter_snapshots s where s\.snapshot_type = 'current' and s\.snapshot_date = v_day and s\.chronic_date < p_cutoff and btrim\(s\.ref\) <> ''/,
    'that day\'s current rows, a REF trimmed and in capitals once, STRICTLY older than the line (the day itself is not over it: api/_lib/old-line.js), a blank REF is nobody');
  assert.match(FN, /jsonb_agg\(x\.ref order by x\.ref collate "C"\)/, 'in plain character order, whatever the database\'s own collation (the app compares by key and the model sorts by code point)');
  assert.match(FN, /coalesce\(\(select jsonb_agg\(e order by e collate "C"\) from \(select distinct e from jsonb_array_elements_text\(v_old \|\| v_cases\) e\) u\), '\[\]'::jsonb\)/, 'one list, once each, an empty LIST (never null) for a book with nothing');
  assert.match(FN, /if to_regclass\('public\.writeoff_cases'\) is not null then execute 'select coalesce\(jsonb_agg\(distinct upper\(btrim\(ref\)\)\), ''\[\]''::jsonb\) from public\.writeoff_cases where btrim\(ref\) <> ''''' into v_cases; end if;/,
    'a checklist customer counts whether or not they are old or on a deck, and where RUN-ME-094 was never run (no table) the cases are simply none: the function still answers, so the old customers are still marked');
  assert.match(FN, /jsonb_build_object\( 'day', v_day, 'cutoff', p_cutoff, 'refs', /, 'the answer says which day and which line it was made with');
  assert.match(FN, /'cases', jsonb_array_length\(v_cases\)\);/);
});

test('RUN-ME-096 reads and changes nothing; only service_role may call it; the undo is written and commented', () => {
  const code = sqlCode(F096);
  assert.ok(!/\b(delete|truncate|alter|insert|update|drop)\b/i.test(code), 'no statement that changes a row, a table or a function outside a comment');
  assert.match(code, /revoke execute on function extra_followup_refs\(date\) from public, anon, authenticated;/, 'the answer is customers\' REFs: not public, not anon, not authenticated (Supabase grants a new function to them by default)');
  assert.match(code, /grant execute on function extra_followup_refs\(date\) to service_role;/);
  assert.match(F096, /^-- UNDO, alone: drop function if exists extra_followup_refs\(date\);$/m, 'the undo, commented, names the function and its argument');
  assert.match(code, /select r->>'day' as latest_current_deck, jsonb_array_length\(r->'refs'\) as extra_followup_customers, \(r->>'cases'\)::int as of_them_with_a_checklist from \(select extra_followup_refs\(\(current_date - interval '18 months'\)::date\) as r\) t;/,
    'the line that says it landed answers one row: the deck\'s day, how many customers, how many of them have a checklist');
});

test('RUN-ME-096 says who is in Extra followup, how it was measured, what is not known, what it costs, and what happens until it is run', () => {
  assert.match(F096, /decided ONCE, by the Write-off module \(api\/_lib\/writeoff\.js, handbook Parts 175 and 177\)/, 'the rule is the module\'s: this file does not decide it');
  assert.match(F096, /The LINE is worked out by the app \(cutoffKey\) and handed in as p_cutoff, so the month arithmetic is not written twice/, 'one definition of the line');
  assert.match(F096, /THE PHONE'S ROWS CARRY NO CHRONIC DATE/, 'why a set and not a column on the rows');
  assert.match(F096, /Nothing is added to \/api\/upload and nothing is read for each handset\./, 'CLAUDE.md section 1: the reads added to /api/call and /api/upload are counted and written beside the change');
  assert.match(F096, /MEASURED by tools\/db-checks\/extra-followup-refs\.mjs/);
  assert.match(F096, /[Tt]he live seconds are NOT known/, 'what was not measured is said');
  assert.match(F096, /300 buffers/, 'what was measured is said, in pages: the layout uploads have');
  assert.match(F096, /6,687 buffers/, 'and in the worst layout a table can have');
  assert.match(F096, /carries its own 5-second limit/);
  assert.match(F096, /UNTIL IT IS RUN no 18 is drawn anywhere, the lists are exactly as they were, and the Write-off tab says which file to run\./, 'a code path that depends on a migration works without it, and says so on the screen that expected it');
  assert.match(F096, /(three hours|3 hours)/, 'the last good set stands in for three hours: the same number as the app\'s EXTRA_STALE_OK_MS');
  assert.ok(!/under an hour old/.test(F096), 'and not the hour an earlier draft of this header said');
});

/* The places that must agree on the function name and its one argument name: the SQL, the app's rpc call and the mock every test reads. */
test('the SQL, the app, the test mock and the check use the same function name, the same argument name and the same line', () => {
  assert.match(APP, /export const EXTRA_FN = 'extra_followup_refs';/);
  assert.match(APP, /db\.rpc\(EXTRA_FN, \{ p_cutoff: cutoff \}\)/, 'the app asks for the line by the name the SQL declares');
  assert.match(APP, /function lineOf_\(nowMs\) \{\s*try \{ return cutoffKey\(todayKey\(nowMs\)\); \} catch \(e\) \{ return null; \}\s*\}/, 'the line is the one definition (api/_lib/old-line.js), worked out from the East Africa day, and a clock that is not a time gives null, never a throw');
  assert.equal((jsCode(APP).match(/cutoffKey\(todayKey\(/g) || []).length, 1, 'and it is worked out in ONE place in the module (the ask hands the line on to the read)');
  assert.match(APP, /const cutoff = lineOf_\(nowMs\);\s*\n\s*if \(cutoff === null\) return Promise\.resolve\(\{ set: null, ok: false \}\);/, 'the ask refuses a clock that is not a time before it touches anything');
  assert.match(APP, /function readSet_\(db, nowMs, cutoff\) \{/, 'the read takes the line it was asked with');
  assert.match(MOCK, /extra_followup_refs: \(store, a = \{\}\) =>/);
  assert.match(MOCK, /a\.p_cutoff\b/);
  assert.match(MOCK, /EXTRA_FOLLOWUP_RPC/);
  assert.match(MOCK, /extraFollowupModel\(/, 'the fake database answers by the very model the real function is held to');
  assert.match(CHECK, /extraFollowupModel/, 'and so does the check on a real PostgreSQL');
  assert.match(CHECK, /db\/RUN-ME-096-extra-followup-refs\.sql/);
  assert.match(MARKS, /export const EXTRA_FILE = 'db\/RUN-ME-096-extra-followup-refs\.sql';/, 'the file the screens name');
});

test('THE LINE IS ONE DEFINITION: the Write-off module and the 18 both read old-line.js, and the module the call app loads imports nothing of the Write-off module', () => {
  const OLD = read('api/_lib/old-line.js');
  assert.ok(!/^import /m.test(jsCode(OLD)), 'old-line.js imports nothing: the call app can load it without loading the write-off graph');
  assert.match(OLD, /export const OLD_MONTHS = 18;/);
  assert.match(OLD, /export const cutoffKey = today => addMonthsKey\(today, -OLD_MONTHS\);/, 'the line is the day eighteen calendar months before: one definition');
  assert.match(OLD, /export function addMonthsKey\(/);
  assert.match(WO, /import \{ OLD_MONTHS, addMonthsKey, cutoffKey \} from '\.\/old-line\.js';/, 'the Write-off module takes the line from it');
  assert.ok(!/function cutoffKey|function addMonthsKey/.test(jsCode(WO)), 'and no longer defines it');
  assert.match(WO, /export \{ addMonthsKey, cutoffKey \}|export \{[^}]*cutoffKey[^}]*\}/, 'its exports are as they were (the tests and the dashboard import them from here)');
  assert.ok(!/from '\.\/writeoff\.js'/.test(jsCode(MARKS)), 'extra-marks.js never imports the Write-off module');
});

test('THE MODEL the real function and the fake database are both held to says what the file says', () => {
  assert.match(MODEL, /export function extraFollowupModel\(/);
  assert.match(MODEL, /c < cutoff/, 'strictly older than the line');
  assert.match(MODEL, /snapshot_type === 'current'/, 'current rows only');
  assert.match(MODEL, /a < b \? -1 : a > b \? 1 : 0/, 'in plain character order, never localeCompare');
  assert.ok(!/localeCompare/.test(MODEL), 'no locale');
});

test('the kept check holds the file to what it says and breaks it on purpose', () => {
  assert.match(CHECK, /pg_stat_get_xact_blocks_fetched/, 'the pages are counted, not only the milliseconds (the number a cold disk is paid in)');
  assert.match(CHECK, /has_function_privilege/, 'who may call it is read from the catalogue');
  assert.match(CHECK, /statement_timeout=5s/, 'its own time limit is read from the catalogue');
  assert.match(CHECK, /hope_app/, 'a plain role stands for the public API\'s own');
  assert.match(CHECK, /psql -1|'-1'/, 'the file is run as one transaction, as the SQL editor runs it');
  assert.match(CHECK, /random/i, 'in the worst layout a table can have, as well as the one uploads really have');
  const m = CHECK.match(/const BREAKS = \[([\s\S]*?)\n\];/);
  assert.ok(m, 'the list of deliberate breaks is found');
  assert.ok((m[1].match(/^  \[/gm) || []).length >= 15, 'deliberate breaks of the file: ' + (m[1].match(/^  \[/gm) || []).length);
  assert.match(CHECK, /taking `collate "C"` out cannot change an answer here|collate "C"/, 'the one break the cluster cannot see is said, not hidden');
});

test('the handbook and CHAT.md record RUN-ME-096 with its numbers and what is not claimed', () => {
  const h = read('docs/HANDOFF.md'), c = read('CHAT.md');
  assert.match(h, /Part 179/);
  assert.match(h, /RUN-ME-096/);
  assert.match(c, /RUN-ME-096/);
  assert.match(c, /extra_followup_refs/);
});
