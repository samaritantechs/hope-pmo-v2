/* THE HOPE CALLS SLIDE'S TWO PORTFOLIO FIGURES (db/RUN-ME-092; handbook Part 172).

     "Calls count should count of portfolio calls with 5sec+ ONLY! (and distinctive per no of customers, calling 1x5 = 1 call). Now from then we sort busiest
      and least active by calls. Portfolio talk must be of customers 3 (customer no, guarantor no or "ana namba nyingine") ONLY! Dials should be total of
      portfolio dials ONLY!" -- the owner, 29 Nov 2026

   What the app does with them (the rank, the slide, the blank cells where the database is not RUN-ME-092 yet) is held by test/present-calls-talk-order.test.mjs and
   test/call-board-rollup.test.mjs through the real dispatch. What the SQL does is held to the production definition on a real PostgreSQL by
   tools/db-checks/call-board-portfolio.mjs (random books, a worked example by hand, the cost, 24 deliberate breaks). This file pins the rest, together: the file the
   owner pastes, its relation to RUN-ME-088's function, the one definition in JavaScript, the names the app, the stand-ins and the kept check share, and the cost promise
   (nothing on /api/upload or /api/call). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const NAME = 'db/RUN-ME-092-calls-are-portfolio-numbers-spoken-to.sql';
const F092 = read(NAME), F088 = read('db/RUN-ME-088-reached-is-a-conversation.sql');
const sqlCode = text => text.split('\n').filter(l => !/^\s*--/.test(l)).join('\n');
const jsCode = text => text.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
/* boot()'s own officer-stars line (api/_lib/call-core.js): the officer's own customers talked to, off the rows boot already holds, against the average
   of the officers calling today (handbook Part 216). Named once here because two tests of this file reason about it. */
const BOOT_LINE = "{ ...officerStarsOf(callPortfolioFigures(roll).pfCalls, reachAsked ? await reachAsked : null), starsBasis: 'avg' }";
const fnOf = f => { const i = f.indexOf('create or replace function call_board_rollup('), j = f.indexOf('$$;', i); assert.ok(i >= 0 && j > i, 'the board function is in the file'); return f.slice(i, j + 3); };

test('RUN-ME-092 is a block the owner can paste: small, flush-left, plain text, with its END line', () => {
  assert.ok(F092.length < 10000, 'under what one paste is trusted with: ' + F092.length);
  assert.ok(!F092.split('\n').some(l => /^\s/.test(l)), 'no line starts with a blank (an editor that indents what it pastes piles blanks up)');
  assert.ok(!/[^\x09\x0A\x20-\x7E]/.test(F092), 'plain text only: no character an editor or a chat could change');
  assert.match(F092.trimEnd().split('\n').pop(), /^-- END OF RUN-ME-092$/);
  assert.ok(!/CHECK_NUMBERS|TODO|XXX/.test(F092), 'no placeholder is left in what the owner pastes');
  assert.ok(F092.split('\n').every(l => l.length <= 170), 'no line a paste could wrap');
});

test('RUN-ME-092 replaces the board IN PLACE: RUN-ME-088\'s function with exactly four counts, two keys and one mark added, so every figure it gave is unchanged', () => {
  let want = fnOf(F088);
  const step = (from, to) => { assert.equal(want.split(from).length - 1, 1, 'RUN-ME-088 holds: ' + from.slice(0, 70)); want = want.replace(from, () => to); };
  step("sum(reached)::bigint as connected\nfrom dg", "sum(reached)::bigint as connected,\ncoalesce(sum(reached) filter (where portfolio), 0)::bigint as pf_calls\nfrom dg");
  step("sum(reached)::bigint\nfrom dg\nwhere call_date = p_day", "sum(reached)::bigint,\ncoalesce(sum(reached) filter (where portfolio), 0)::bigint\nfrom dg\nwhere call_date = p_day");
  step("(count(distinct coalesce(nullif(ref, ''), phone)) filter (where portfolio))::bigint as customers\nfrom base", "(count(distinct coalesce(nullif(ref, ''), phone)) filter (where portfolio))::bigint as customers,\n(count(*) filter (where portfolio))::bigint as pf_dials\nfrom base");
  step("(count(distinct coalesce(nullif(ref, ''), phone)) filter (where portfolio))::bigint\nfrom base\nwhere call_date = p_day", "(count(distinct coalesce(nullif(ref, ''), phone)) filter (where portfolio))::bigint,\n(count(*) filter (where portfolio))::bigint\nfrom base\nwhere call_date = p_day");
  step("'customers', m.customers) as j", "'customers', m.customers,\n'pfDials', m.pf_dials, 'pfCalls', d.pf_calls) as j");
  step("'min', (select min from m));", "'min', (select min from m), 'pf', true);");
  assert.equal(fnOf(F092), want, 'the function of RUN-ME-092 is the function of RUN-ME-088 and those six additions, to the letter');
  // the same name, the same four arguments, the same return type: a replace, not a second function
  assert.match(fnOf(F092), /^create or replace function call_board_rollup\(p_from date, p_to date, p_day date, p_teams text\[\] default null\)\nreturns jsonb\n/);
  assert.ok(!/drop function/i.test(sqlCode(F092)), 'nothing is dropped: the file only replaces');
  // the three things it must not touch: the minimum's reading, the report's function and the setting
  assert.ok(!/call_report_rollup|create or replace function call_min_secs/.test(sqlCode(F092)), 'RUN-ME-088\'s other two functions are not touched');
  // the grants are the file's own, as RUN-ME-088 gives them (a replace keeps a function's grants, so the file says them again)
  assert.match(sqlCode(F092), /revoke execute on function call_board_rollup\(date, date, date, text\[\]\) from public, anon, authenticated;\ngrant execute on function call_board_rollup\(date, date, date, text\[\]\) to service_role;/);
});

test('RUN-ME-092 reads call_logs and changes nothing; it says what it needs, what it does, what it costs, the undo and its answer', () => {
  assert.ok(!/\b(insert|update|delete|truncate|alter|drop|create table|create index)\b/i.test(sqlCode(F092).replace(/create or replace function[\s\S]*?\$\$;/, '')), 'outside the function body the file does nothing but revoke, grant and read');
  assert.match(F092, /"Calls count should count of portfolio calls with 5sec\+ ONLY! \(and distinctive per no of customers, calling 1x5 = 1 call\)/, 'the owner\'s words');
  assert.match(F092, /Dials should be total of portfolio dials ONLY!" -- the owner, 29 Nov 2026\./);
  assert.match(F092, /NEEDS RUN-ME-088 run first \(it made call_min_secs\(\)\)\. Without it this stops with an error and changes nothing\./);
  assert.match(F092, /Safe to run again\./);
  assert.match(F092, /UNTIL IT IS RUN the slide shows blanks for Calls, Dials and Reached %, ranks by portfolio talk as before, and names this file: never the old figures\./);
  assert.match(F092, /WHAT IT COSTS: nothing on \/api\/upload or \/api\/call; the same one read of call_logs the board already makes/);
  assert.match(F092, /UNDO, alone: run db\/RUN-ME-088 again \(it puts the function back as it was\)\./);
  assert.match(sqlCode(F092), /select 1 as k, 'the board answers the portfolio figures \(pf\)' as what, coalesce\(\(select j->>'pf' from b\), 'MISSING'\) as answer/);
  assert.equal((sqlCode(F092).match(/union all select \d,/g) || []).length, 4, 'the answer is five lines');
});

const CORE = read('api/_lib/call-core.js'), PORTAL = read('api/_lib/portal-core.js'), PRESENT = read('public/mod/present.js');
const CORE_CODE = jsCode(CORE), PORTAL_CODE = jsCode(PORTAL);
const SYNC_STARS = CORE_CODE.slice(CORE_CODE.indexOf('function starsAtSync_('), CORE_CODE.indexOf('async function sync('));

test('the two figures are made in ONE place in JavaScript, riding beside the figures callTotals has always made, and the portal counts nothing itself', () => {
  assert.equal((CORE_CODE.match(/export function callPortfolioFigures\(roll\)/g) || []).length, 1, 'one definition');
  assert.equal((CORE_CODE.match(/callPortfolioFigures\(/g) || []).length, 5, 'its definition and its four uses: since 24 Dec 2026 (Part 319) the officer\'s stars the sync sends back, the board\'s rows, since 1 Dec 2026 (Part 186) the report the phone\'s Ripoti reads, and since 12 Dec 2026 (Part 213) an officer\'s own stars in boot()');
  const board = CORE_CODE.slice(CORE_CODE.indexOf('export function boardRowsFromLogs('), CORE_CODE.indexOf('const RULE_NOTE'));
  assert.equal((board.match(/callPortfolioFigures\(/g) || []).length, 1, 'used once in the board\'s rows (the one map over the officers)');
  assert.match(board, /\.\.\.callTotals\(roll\.get\(b\.name\) \|\| \[\]\), \.\.\.callPortfolioFigures\(roll\.get\(b\.name\) \|\| \[\]\)/, 'beside the old figures, which are untouched');
  // the report (the phone's Ripoti, "no of calls should be no of dinstict customers someone talked too", Part 186) asks the SAME function one rollup row at a time, so that the
  // report's own rules (the officer's current team, the scope) place a row while the counting stays this one definition
  const rep = CORE_CODE.slice(CORE_CODE.indexOf('async function reportCore('), CORE_CODE.indexOf('async function report(db, [dev'));
  assert.ok(rep.length > 3000, 'the report core is found');
  assert.equal((rep.match(/callPortfolioFigures\(/g) || []).length, 1, 'used once in the report\'s walk');
  assert.match(rep, /const pfig = callPortfolioFigures\(\[g\]\);/, 'one rollup row at a time');
  // what it counts: a 'g' row of a portfolio number is a dial; a 'd' row of a portfolio number carries the numbers reached; nothing else
  const fn = CORE_CODE.slice(CORE_CODE.indexOf('export function callPortfolioFigures(roll)'), CORE_CODE.indexOf('export function boardRowsFromLogs('));
  assert.match(fn, /if \(!r\.portfolio\) continue;\n {4}if \(r\.kind === 'g'\) t\.pfDials \+= num\(r\.calls\);\n {4}else if \(r\.kind === 'd'\) t\.pfCalls \+= num\(r\.uniq\);/);
  assert.ok(!/callPortfolioFigures/.test(PORTAL_CODE), 'portal-core.js only carries and ranks the figures: it never calls the maker (the rows road asks boardRowsFromLogs, which does)');
  assert.ok(!/outcomeOf|callRollupRows|NO ANSWER|NO_ANSWER/.test(PORTAL_CODE), 'and counts nothing of a call');
});

test('the names the app, the stand-ins and the kept checks share: the file, the mark, the two figures, the percentage and the note', () => {
  assert.ok(fs.existsSync(new URL('../' + NAME, import.meta.url)), 'the file named in the app exists');
  assert.match(PORTAL_CODE, new RegExp("const CALL_PF_FILE = '" + NAME.replace(/[.]/g, '\\.') + "';"), 'the app names the very file');
  assert.match(PORTAL_CODE, /const callBoardPf_ = src => !!src && \(src\.nobody === true \|\| \(src\.pf === true && \[\]\.concat\(src\.w \|\| \[\], src\.t \|\| \[\]\)\.every\(r => !!r && Number\.isFinite\(r\.pfCalls\) && Number\.isFinite\(r\.pfDials\)\)\)\);/,
    'the figures are known only when the function says pf: true AND every row carries both as numbers (a half answer is not trusted)');
  assert.match(PORTAL_CODE, /return \{ w: boardRowsFromLogs\(mine, mon, sun, min\), t: boardRowsFromLogs\(mine, today, today, min\), min, pf: true \};/, 'the old read makes them too');
  assert.match(PORTAL_CODE, /min: v\.data\.min, pf: v\.data\.pf, staleS:/, 'a kept answer keeps the mark it was made with');
  assert.match(PORTAL_CODE, /pfCalls: pfKnown \? f\.pfCalls : null, pfDials: pfKnown \? f\.pfDials : null/, 'null, never the old figures, where they are not known');
  assert.match(PORTAL_CODE, /pfPct: pfKnown \? pctOf\(t\.pfCalls, t\.portfolio\) : null/, 'Reached % of the slide: the portfolio numbers spoken to out of the portfolio numbers rung');
  assert.match(PORTAL_CODE, /\.\.\.\(pfKnown \? \{\} : \{ callsPfNote: CALL_PF_NOTE \}\),/, 'the answer names the file only while the figures are unknown');
  assert.match(PORTAL, /const CALL_PF_NOTE = 'Calls na Dials za portfolio zinasubiri ' \+ CALL_PF_FILE/, 'the note is in both languages and carries the file name');
  const mock = read('test/snapshot-totals-rpc.mjs');
  for (const w of ['export const CALL_BOARD_RPC', 'export const CALL_BOARD_088_RPC', 'export const CALL_BOARD_OLD_RPC', 'const withoutPf_ = rows => rows.map(({ pfCalls, pfDials, ...r }) => r);']) assert.ok(mock.includes(w), 'the stand-ins: ' + w);
  assert.ok(PRESENT.includes("col('pfCalls','Calls','num'), col('pfDials','Dials','num')"), 'the slide\'s Calls and Dials read the two figures');
  assert.ok(PRESENT.includes("col('pfPct','Reached %','pct')"), 'and its Reached % the portfolio one');
  const app = fs.readFileSync(new URL('../public/app.html', import.meta.url)).toString('latin1');
  assert.ok(app.includes("pfPct: ['pfCalls', 'portfolio']"), 'the total row\'s percentage is worked out from the totals of its two parts');
});

test('NOTHING IS ADDED TO /api/upload, AND NO READ TO /api/call FOR THE FIGURES: the sync and the lists never ask for them; the leader\'s Ripoti reads them off the rows its report already has; an officer\'s own stars (boot, handbook Parts 213 and 216) read the officer\'s own figure off the SAME rows boot already fetches for the phone\'s own day, and what it is measured by (the average of the officers calling today) is asked for in ONE place, by an officer\'s boot alone', () => {
  for (const f of ['api/upload.js', 'api/call.js']) {
    const t = read(f);
    assert.ok(!/call_board_rollup|boardRowsFromLogs|callPortfolioFigures|pfCalls|pfDials|callBoardPf_|RUN-ME-092|officersReachAsk|officers_reach_today|RUN-ME-103/.test(t), f + ' knows none of it');
  }
  // inside call-core.js (which /api/call loads) the uses are the board's, since 1 Dec 2026 the report's (a leader opening Ripoti), and since 12 Dec 2026 boot()'s own officer-stars line: the sync and the lists never ask for them
  const sync = jsCode(CORE.slice(CORE.indexOf('async function sync('), CORE.indexOf('/* ---------- comments / follow-up ---------- */')));
  assert.ok(sync.length > 1000 && !/callPortfolioFigures|pfCalls|pfDials|officersReachAsk|officerStarsOf/.test(sync), 'the sync (the write of every phone) does not, and it never asks for the officers\' average');
  const rest = CORE_CODE.replace(CORE_CODE.slice(CORE_CODE.indexOf('export function callPortfolioFigures('), CORE_CODE.indexOf('const RULE_NOTE')), '')
    .replace(CORE_CODE.slice(CORE_CODE.indexOf('async function reportCore('), CORE_CODE.indexOf('async function report(db, [dev')), '')
    .replace(BOOT_LINE, '').replace(SYNC_STARS, '');
  assert.ok(CORE_CODE.includes(BOOT_LINE), 'boot\'s own officer-stars line is the one this test knows');
  assert.ok(rest.length > 50000 && !/callPortfolioFigures/.test(rest), 'nothing in call-core.js outside the definition, the board\'s rows, the report, boot\'s own stars line and the sync\'s own stars asks for them');
  // the owner, 24 Dec 2026 (Part 319): an officer's stars follow the sync, with no load added to it. The one function that does it works on the rows the sync already built
  assert.ok(SYNC_STARS.length > 300 && !/await|db\.|fetchAll|rpc\(|officersReachAsk/.test(SYNC_STARS), 'it waits for nothing, asks the database nothing, and never asks for the average');
  const held = read('api/_lib/stars.js'), peek = held.slice(held.indexOf('export function officersReachHeld('), held.indexOf('export function _clearOfficersReach'));
  assert.ok(peek.length > 200 && !/await|rpc|reachRead_/.test(peek), 'and the average it is handed is only the one already held');
  // and the report makes no read for them: its walk is arithmetic over the rollup rows (test/call.test.mjs counts the asks through the real door)
  const rep = CORE_CODE.slice(CORE_CODE.indexOf('const pfig = callPortfolioFigures([g]);'), CORE_CODE.indexOf('const pfig = callPortfolioFigures([g]);') + 420);
  assert.ok(!/await|db\.|fetchAll|rpc/.test(rep), 'the lines that add the two figures up wait for nothing and ask the database nothing');
  // boot's own line: the officer's OWN figure is arithmetic over `roll`, already in memory for `today` -- the line itself asks the database nothing
  assert.ok(!/db\.|fetchAll|rpc/.test(BOOT_LINE), 'boot\'s own officer-stars line asks the database nothing: it waits only for the yardstick that was asked for above it');
  // WHAT IT IS MEASURED BY is the one thing asked for (handbook Part 216): through stars.js's process-wide memo, in ONE place, for an officer alone
  assert.equal((CORE_CODE.match(/officersReachAsk\(/g) || []).length, 1, 'the officers\' average is asked for in exactly one place of call-core.js');
  assert.ok(CORE_CODE.includes('const reachAsked = (!cu.is_leader && !isLostRole(cu.role)) ? officersReachAsk(db, nowMs, today, minSecs) : null;'), 'by an OFFICER\'s boot: never for a leader, never for a lost phone');
  const bootBody = CORE_CODE.slice(CORE_CODE.indexOf('async function boot('));
  assert.ok(bootBody.indexOf('officersReachAsk(') > 0 && bootBody.indexOf('officersReachAsk(') < bootBody.indexOf('...starsOut,'), 'and that place is boot(), before its answer is put together');
  for (const fn of ['async function list(', 'async function find(', 'async function register(']) {
    const at = CORE_CODE.indexOf(fn), next = CORE_CODE.slice(at + 20).search(/\n(?:export )?(?:async )?function /), end = next < 0 ? CORE_CODE.length : at + 20 + next;
    assert.ok(at > 0 && end - at > 200, fn + ' is in the call core');
    assert.ok(!/officersReachAsk|officerStarsOf/.test(CORE_CODE.slice(at, end)), fn + ' never asks for it');
  }
});

test('the kept check holds the file to the production definition and breaks it on purpose; the two older checks strip what they do not hold', () => {
  const check = read('tools/db-checks/call-board-portfolio.mjs');
  assert.match(check, /db\/RUN-ME-092-calls-are-portfolio-numbers-spoken-to\.sql/);
  assert.match(check, /const \{ boardRowsFromLogs, callMinSecsOf \} = await import\('\.\.\/\.\.\/api\/_lib\/call-core\.js'\);/, 'the yardstick is the production definition, imported, never written again');
  assert.match(check, /const \{ teamMatchList \} = await import\('\.\.\/\.\.\/api\/_lib\/snapshots\.js'\);/, 'and the team list is the production one');
  assert.match(check, /psqlTo\(F042, DB\); psqlTo\(F078, DB\); psqlTo\(F088, DB\);/, 'the live order: the three earlier files, then this one');
  assert.match(check, /alter default privileges in schema public grant all on functions to anon, authenticated, service_role/, 'with Supabase\'s default grants, so the revoke is what is tested');
  assert.match(check, /calling 1x5 = 1 call/, 'the owner\'s example, worked by hand');
  assert.match(check, /Buffers: shared/, 'the pages are counted, not only the milliseconds');
  assert.match(check, /'random'/, 'in the worst layout a table can have, as well as the one calls really have');
  const m = check.match(/const BREAKS = \[([\s\S]*?)\n\];/);
  assert.ok(m, 'the list of deliberate breaks is found');
  assert.ok((m[1].match(/^  \[/gm) || []).length >= 24, 'deliberate breaks of the file: ' + (m[1].match(/^  \[/gm) || []).length);
  assert.match(read('tools/db-checks/call-board-rollup.mjs'), /const strip = list => list\.map\(\(\{ pfCalls, pfDials, \.\.\.r \}\) => r\);/, 'RUN-ME-078\'s check strips the figures its file does not make');
  assert.match(read('tools/db-checks/reached-rule.mjs'), /const strip = list => list\.map\(\(\{ pfCalls, pfDials, \.\.\.r \}\) => r\);/, 'and so does RUN-ME-088\'s');
});

test('the handbook, CHAT.md and the ledger record RUN-ME-092, what is read from the owner\'s words, and what is not claimed', () => {
  const h = read('docs/HANDOFF.md'), c = read('CHAT.md'), l = read('docs/LEDGER.md');
  assert.match(h, /## Part 172 /);
  for (const w of ['RUN-ME-092', 'pfCalls', 'pfDials', 'Reached %', 'presFit_', 'Not done, said plainly']) assert.ok(h.slice(h.indexOf('## Part 172 ')).includes(w), 'Part 172 says: ' + w);
  assert.match(c, /#840 — the HOPE Calls slide/);
  assert.match(c, /RUN-ME-092/);
  assert.match(l, /\| A033 \|[^\n]*\| DONE[^\n]*#840/, 'the ledger row moved on 30 Nov: the owner ran both files (092 answered pf true), so it is done; the staff-numbers question stays in the row');
  assert.match(l, /\| A025 \|[^\n]*SUPERSEDED by A033/);
});
