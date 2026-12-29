/* THE POINTS REPORT (handbook Part 258). The owner, 12 and 21 Dec 2026:

     "we'll pilot earned points in the next week to determine what amount of bonus to set per points" ...
     "And points pilot must be complete since it's a week+ already"

   One Finance service (`pointsrep`) and three settings cards (the admin's), through the REAL door (portalApi):
     - THE SOURCES: calls (the call board's pfCalls, or the row kept in points_call_weeks for a week the call log has deleted),
       performance (performance_records through stars.js' own perfOfTeamRows), the checklist (ticked on time / late) and the
       follow-up pictures taken on an imprest trip. A source that cannot be read is null for everybody and says why: never zero.
     - THE RULES (api/_lib/points.js, tested on their own in points.test.mjs): the report only asks them.
     - NO DEFAULT LADDER: until the owner saves one nobody has a level or a bonus and the cost reads nought.
     - MARK PAID is worked out on the server from the same report; KEEP CALLS writes the week's call figures down once.
     - Nothing the report reads is a secret: the checklist's code and photo never leave the database.
   Every name below is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi, PORTAL_FUNCTIONS, myPoints } = await import('../api/_lib/portal-core.js');
const { AUDITED, subjectOf } = await import('../api/_lib/audit.js');
const { EXTRA_TABS } = await import('../api/_lib/auth.js');
const { recordsFor } = await import('../api/_lib/performance.js');
const { perfOfTeamRows } = await import('../api/_lib/stars.js');

const NOW = Date.parse('2026-12-16T09:00:00Z');       // a Wednesday: this week began Monday 14 Dec, so the LAST FULL week is 7-13 Dec
const WEEK = '2026-12-07', WEEK_END = '2026-12-13';
const OLD_WEEK = '2026-11-30';                        // two weeks before this one: its call log is deleted

const T = (team, o = {}) => ({ team, zone: 'DAR EAST', team_code: team.slice(0, 3) + ' 1', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, ...o });
const PM = (metric, name, value, basis, week = WEEK) => ({ period: 'week', period_start: week, metric, scope: 'team', name, value, basis, pct: null });
const BR = (name, team, o = {}) => ({ name, team, dials: 10, calls: 5, duration: 600, otherDuration: 0, portfolio: 8, nonPortfolio: 2, connected: 5, customers: 5, pfDials: 9, pfCalls: 5, ...o });
const CK = (name, role, day, item, ticked, late, o = {}) => ({ day, weekday: 'Mon', code: 'SECRET-CODE-' + name, name, role, item_id: item, activity: 'ACT', cutoff: '10:00', ticked_at: ticked ? day + 'T08:00:00.000Z' : null, late, photo: 'SECRET-PHOTO-DATA', photo_bytes: 99, photo_at: null, created_at: day + 'T07:00:00.000Z', ...o });
const FP = (by, ref, at, imprest) => ({ id: by + ref + at, ref, docket_key: null, team: 'KONGOWE', party: 'C', photo: 'PIC', taken_by: by, taken_at: at, imprest_id: imprest });
/* A visit somebody verified (handbook Part 275): only verified visits count once the table is there. */
const VC = (ref, day, o = {}) => ({ imprest_id: 'imp1', ref, verdict: 'verified', note: null, taken_by: 'ASHA OFFICER', team: 'KONGOWE', visit_day: day, checked_by: 'PILI PMO', checked_at: day + 'T12:00:00.000Z', ...o });

/* THE WEEK, BY HAND (default weights: a call 1, a percentage point 1 up to 150, a task on time 4, late 2, a follow-up customer 10):
     GRACE GMO   leads KONGOWE + MBEZI: sales (80+100)/(100+100) = 90, collection (90+70)/200 = 80, recovery 60/100 = 60 -> 230; 12 calls -> 242
     MUSA MANAGER the same two teams: 230 (no calls)
     PILI PMO    TEGETA: sales 200/100 = 200, capped at 150 -> 150 (collection and recovery not measured)
     ASHA OFFICER 40 calls + 3 tasks on time (12) + 1 late (2) + 2 follow-up customers (20) = 74
     BAKARI OFFICER rang and spoke to nobody: 0 calls (measured), nothing else -> total 0 */
const book = (o = {}) => ({
  settings: [], points_payouts: [], points_call_weeks: [],
  teams: [T('KONGOWE', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' }), T('MBEZI', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' }), T('TEGETA', { manager: 'PILI PMO' })],
  access_codes: [], staff_registry: [], audit_log: [],
  performance_records: [
    PM('sales', 'KONGOWE', 80, 100), PM('sales', 'MBEZI', 100, 100), PM('collection', 'KONGOWE', 90, 100), PM('collection', 'MBEZI', 70, 100), PM('recovery', 'KONGOWE', 60, 100),
    PM('sales', 'TEGETA', 200, 100),
    PM('sales', 'KONGOWE', 1, 1, '2026-11-30'),            // another week: never read for this one
  ],
  call_users: [{ name: 'ASHA OFFICER', role: 'FIELD OFFICER' }, { name: 'BAKARI OFFICER', role: 'FIELD OFFICER' }],
  checklist_entries: [
    CK('ASHA OFFICER', 'FIELD OFFICER', '2026-12-07', 1, true, false), CK('ASHA OFFICER', 'FIELD OFFICER', '2026-12-08', 1, true, false), CK('ASHA OFFICER', 'FIELD OFFICER', '2026-12-09', 1, true, false),
    CK('ASHA OFFICER', 'FIELD OFFICER', '2026-12-10', 1, true, true),
    CK('ASHA OFFICER', 'FIELD OFFICER', '2026-12-11', 1, false, false),     // not ticked: nothing
    CK('ASHA OFFICER', 'FIELD OFFICER', '2026-12-14', 1, true, false),      // the next week: not this one
  ],
  followup_photos: [
    FP('ASHA OFFICER', 'R1', '2026-12-08T10:00:00.000Z', 'imp1'), FP('ASHA OFFICER', 'R1', '2026-12-08T10:05:00.000Z', 'imp1'), FP('ASHA OFFICER', 'R2', '2026-12-09T10:00:00.000Z', 'imp1'),
    FP('ASHA OFFICER', 'R3', '2026-12-09T11:00:00.000Z', null),             // not on an imprest trip: nothing
    FP('ASHA OFFICER', 'R4', '2026-12-15T11:00:00.000Z', 'imp2'),           // the next week
  ],
  followup_visit_checks: [VC('R1', '2026-12-08'), VC('R2', '2026-12-09')],
  ...o,
});
const BOARD = [BR('GRACE GMO', 'KONGOWE', { pfCalls: 12 }), BR('ASHA OFFICER', 'KONGOWE', { pfCalls: 40, pfDials: 55, duration: 1200 }), BR('BAKARI OFFICER', 'MBEZI', { pfCalls: 0, pfDials: 6, duration: 30 })];
const mk = (o = {}, opts = {}) => fakeDb(book(o), { rpc: { call_board_rollup: () => ({ w: BOARD, t: [], min: 5, pf: true }) }, ...opts });

const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'pointsrep'], allTabs: true };
const FINANCE = { code: 'FIN', name: 'THE FINANCE MANAGER', role: 'MANAGEMENT', teams: null, tabs: ['pointsrep'] };
const VIEW = { code: 'VW', name: 'THE VIEWER', role: 'MANAGEMENT', teams: null, tabs: ['pointsrep', 'settings'], readOnly: true };
const BYSTANDER = { code: 'BY', name: 'A BYSTANDER', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: [] };

const report = (db, args = {}, user = ADMIN, now = NOW) => portalApi(db, user, 'pointsReport', args, now);
const nameKey = s => String(s).trim().toUpperCase().replace(/\s+/g, ' ');
const row = (r, name) => r.rows.find(x => nameKey(x.name) === nameKey(name));       // a person is found by the report's own key
const LADDER_GENERAL = [
  { level: 'BRONZE', min: 50, bonus: 5000 }, { level: 'SILVER', min: 100, bonus: 9000 }, { level: 'GOLD', min: 150, bonus: 12000, needSource: 'checklist', needMin: 20 },
  { level: 'TITANIUM', min: 200, bonus: 20000 }, { level: 'PREMIUM', min: 300, word: 'Legend' },
];
const saveLadder = (db, role, levels, user = ADMIN) => portalApi(db, user, 'pointsConfigSave', { what: 'ladder', role, levels }, NOW);
/** What the database was asked, table by table (the select lists), to prove a column is never asked for. */
function watch(db) {
  const log = { selects: {}, tables: [] };
  const from = db.from.bind(db);
  db.from = name => {
    const q = from(name);
    log.tables.push(name);
    const sel = q.select.bind(q);
    q.select = (cols, o) => { (log.selects[name] = log.selects[name] || []).push(String(cols)); return sel(cols, o); };
    return q;
  };
  return log;
}

/* ---------------- the door ---------------- */

test('THE DOOR: the five functions are registered; the report is the pointsrep tab\'s, the cards are Settings\'; every write is on the audit list', async () => {
  for (const fn of ['pointsReport', 'pointsMarkPaid', 'pointsKeepCalls', 'pointsConfigSave', 'pointsConfigClear']) assert.ok(PORTAL_FUNCTIONS.includes(fn), fn + ' is registered');
  for (const fn of ['pointsMarkPaid', 'pointsKeepCalls', 'pointsConfigSave', 'pointsConfigClear']) assert.ok(AUDITED.has(fn), fn + ' is a write and is audited (the wall a view-only code stops at)');
  assert.ok(!AUDITED.has('pointsReport'), 'the report writes nothing');
  assert.ok(EXTRA_TABS.includes('pointsrep'), 'the tab can be ticked for a role on Roles & access');
  await assert.rejects(report(mk(), {}, BYSTANDER), /not open to your role|Ukurasa huu/);
  assert.ok((await report(mk(), {}, FINANCE)).rows.length, 'a role ticked for the tab reads the report');
  assert.ok((await report(mk(), {}, ADMIN)).rows.length);
  // the cards are Settings': a Finance clerk who holds only the tab reads and marks, and cannot change the ladder
  // (the door's tab gate is the wall: the function's own requireAdmin asks exactly the same question, user.tabs holds 'settings', so taking it out changes nothing anybody can see: an equivalent mutant, kept as the second wall)
  await assert.rejects(portalApi(mk(), FINANCE, 'pointsConfigSave', { what: 'weights', weights: {} }, NOW), /not open to your role|Ukurasa huu/);
  await assert.rejects(portalApi(mk(), FINANCE, 'pointsConfigClear', { what: 'weights' }, NOW), /not open to your role|Ukurasa huu/);
  await assert.rejects(portalApi(mk(), BYSTANDER, 'pointsMarkPaid', { weekOf: WEEK, role: 'GMO', name: 'GRACE GMO' }, NOW), /not open to your role|Ukurasa huu/);
  // a view-only code reads and changes nothing
  assert.ok((await report(mk(), {}, VIEW)).rows.length);
  for (const [fn, a] of [['pointsMarkPaid', { weekOf: WEEK, role: 'GMO', name: 'GRACE GMO' }], ['pointsKeepCalls', { weekOf: WEEK }], ['pointsConfigSave', { what: 'weights', weights: {} }], ['pointsConfigClear', { what: 'weights' }]]) {
    await assert.rejects(portalApi(mk(), VIEW, fn, a, NOW), /view-only|kuangalia tu/, fn);
  }
});

/* ---------------- the report: the week, the sources, the arithmetic ---------------- */

test('THE WEEK: with none asked it is LAST FULL WEEK; any day names its Monday; the running week is live; a week not begun is answered empty without a read', async () => {
  const a = await report(mk());
  assert.equal(a.weekOf, WEEK); assert.equal(a.weekEnd, WEEK_END); assert.equal(a.lastFull, WEEK); assert.equal(a.thisWeek, '2026-12-14');
  assert.equal(a.current, false); assert.equal(a.future, false);
  assert.equal((await report(mk(), { weekOf: '2026-12-10' })).weekOf, WEEK, 'a Thursday names its Monday');
  assert.equal((await report(mk(), { weekOf: 'next tuesday' })).weekOf, WEEK, 'a value that is no date reads as the default, never throws');
  const cur = await report(mk(), { weekOf: '2026-12-14' });
  assert.equal(cur.current, true); assert.equal(cur.weekOf, '2026-12-14');
  const db = mk();
  const log = watch(db);
  const fut = await report(db, { weekOf: '2027-01-04' });
  assert.equal(fut.future, true); assert.deepEqual(fut.rows, []); assert.equal(fut.kpis, null); assert.match(fut.note, /bado haijaanza|not begun/);
  assert.deepEqual(log.tables, [], 'a week that has not begun reads nothing');
});

test('THE SOURCES: every figure of the hand-worked week, each part adding up to its total', async () => {
  const r = await report(mk());
  assert.deepEqual(r.rows.map(x => [x.name, x.total]), [['GRACE GMO', 242], ['MUSA MANAGER', 230], ['PILI PMO', 150], ['ASHA OFFICER', 74], ['BAKARI OFFICER', 0]], 'best first');
  const g = row(r, 'GRACE GMO');
  assert.equal(g.role, 'GMO'); assert.equal(g.teams, 'KONGOWE, MBEZI');
  assert.deepEqual(g.parts, { calls: 12, performance: 230, checklist: null, followup: null }, 'a leader of two teams: the ratio of the sums, the same arithmetic as the stars');
  assert.deepEqual(g.facts.perf, { sales: 90, collection: 80, recovery: 60 });
  assert.equal(g.measured, 2);
  const m = row(r, 'MUSA MANAGER');
  assert.deepEqual(m.parts, { calls: null, performance: 230, checklist: null, followup: null }); assert.equal(m.role, 'MANAGER');
  const p = row(r, 'PILI PMO');
  assert.deepEqual(p.parts, { calls: null, performance: 150, checklist: null, followup: null }, 'a metric counts up to the cap: 200% reads 150'); assert.deepEqual(p.facts.perf, { sales: 200, collection: null, recovery: null });
  const a = row(r, 'ASHA OFFICER');
  assert.deepEqual(a.parts, { calls: 40, performance: null, checklist: 14, followup: 20 }, '3 on time x 4 + 1 late x 2; two verified customers (a customer once however many pictures); the unticked and the next week and the picture off a trip are nothing');
  assert.equal(a.role, 'FIELD OFFICER'); assert.deepEqual(a.facts, { calls: 40, dials: 55, talkSecs: 1200, perf: null, onTime: 3, late: 1, followup: 2, followupPaid: 0, followupWaiting: 0 });
  const b = row(r, 'BAKARI OFFICER');
  assert.deepEqual(b.parts, { calls: 0, performance: null, checklist: null, followup: null }, 'rang and spoke to nobody: a MEASURED nought, the others not measured');
  assert.equal(b.total, 0); assert.equal(b.measured, 1);
  for (const x of r.rows) assert.equal(x.total, ['calls', 'performance', 'checklist', 'followup'].reduce((s, k) => s + (x.parts[k] || 0), 0), x.name + ': the parts add up to the total');
  assert.deepEqual(r.sources.calls, { state: 'live', keptRows: 0, tableReady: true });
  assert.equal(r.sources.performance.state, 'ok'); assert.equal(r.sources.checklist.state, 'ok'); assert.equal(r.sources.followup.state, 'ok');
  assert.equal(r.kpis.people, 5); assert.equal(r.kpis.points, 242 + 230 + 150 + 74 + 0); assert.equal(r.kpis.average, 139.2);
});

test('ONE PERSON, ONE ROW: the same name spelt another way (case, blanks) on the call board and on Teams & Staff is one person with both sources', async () => {
  const db = mk({}, { rpc: { call_board_rollup: () => ({ w: [BR('  grace   gmo ', 'KONGOWE', { pfCalls: 7 })], t: [], min: 5, pf: true }) } });
  const r = await report(db);
  assert.equal(r.rows.filter(x => /^grace/i.test(x.name)).length, 1);
  assert.deepEqual(row(r, 'GRACE GMO').parts, { calls: 7, performance: 230, checklist: null, followup: null });
});

test('A SOURCE THAT CANNOT BE READ IS NULL FOR EVERYBODY AND SAYS WHY: never "nobody earned any"', async () => {
  // the call board does not answer (the function is not there): calls are not measured for anybody, and the state says so
  const noBoard = await report(fakeDb(book()));
  assert.equal(noBoard.sources.calls.state, 'late');
  for (const x of noBoard.rows) assert.equal(x.parts.calls, null, x.name + ': calls not measured');
  assert.equal(row(noBoard, 'GRACE GMO').total, 230, 'the other sources still count');
  // the checklist table is missing: its part is null for the officer, the others are what they were
  const noList = await report(fakeDb(book(), { rpc: { call_board_rollup: () => ({ w: BOARD, t: [], min: 5, pf: true }) }, missingTables: ['checklist_entries'] }));
  assert.equal(noList.sources.checklist.state, 'missing');
  assert.deepEqual(row(noList, 'ASHA OFFICER').parts, { calls: 40, performance: null, checklist: null, followup: 20 });
  // the performance table missing: no leader has a performance part and no leader is read as having earned nothing
  const noPerf = await report(fakeDb(book(), { rpc: { call_board_rollup: () => ({ w: BOARD, t: [], min: 5, pf: true }) }, missingTables: ['performance_records'] }));
  assert.equal(noPerf.sources.performance.state, 'missing'); assert.equal(row(noPerf, 'MUSA MANAGER').total, null); assert.equal(row(noPerf, 'MUSA MANAGER').status, 'unmeasured');
  assert.equal(row(noPerf, 'GRACE GMO').total, 12, 'her calls still count');
  // the board answers without the portfolio columns (db/RUN-ME-092 not run): portfolio calls are not measured, never read as the calls of every kind
  const noPf = await report(fakeDb(book(), { rpc: { call_board_rollup: () => ({ w: BOARD.map(r => ({ ...r, pfCalls: undefined, pfDials: undefined })), t: [], min: 5 }) } }));
  assert.equal(noPf.sources.calls.state, 'nopf'); assert.equal(row(noPf, 'ASHA OFFICER').parts.calls, null);
});

test('NOTHING SECRET IS READ: the checklist\'s code and photo are never asked for and never in the answer', async () => {
  const db = mk();
  const log = watch(db);
  const r = await report(db);
  const sel = (log.selects.checklist_entries || []).join(' | ');
  assert.ok(sel, 'the checklist was read');
  assert.ok(!/\bcode\b|\bphoto\b|photo_bytes|photo_at/.test(sel), 'the select list: ' + sel);
  assert.ok(!/\bphoto\b/.test((log.selects.followup_photos || []).join(' | ')), 'the follow-up pictures are counted, never read');
  const text = JSON.stringify(r);
  assert.ok(!/SECRET-CODE|SECRET-PHOTO|PIC"/.test(text), 'nothing of the secrets is in the answer');
});

test('THE COST: one read of each source, the call board through its ONE function (never the call log), the facts kept a minute', async () => {
  const db = mk();
  const log = watch(db);
  await report(db); await report(db);
  for (const t of ['call_logs', 'defaulter_snapshots', 'followup_status', 'loans']) assert.ok(!log.tables.includes(t), t + ' is not read');
  const count = t => log.tables.filter(x => x === t).length;
  assert.equal(count('performance_records'), 1, 'the second report inside the minute is the first one\'s facts');
  assert.equal(count('checklist_entries'), 1); assert.equal(count('followup_photos'), 1); assert.equal(count('followup_visit_checks'), 2);        // when checking began (one row, by its index), and the week's checks assert.equal(count('points_call_weeks'), 1);
  assert.equal(count('received_payments'), 1, 'the verified customers\' payments, once');
  assert.equal(count('repayment_snapshots'), 1, 'the week\'s early-collection sheets (the totals function where the database has it), once');
  assert.equal(count('points_payouts'), 2, 'what was marked paid is read fresh every time');
});

test('NOTHING OF THIS IS ON THE UPLOAD OR THE CALL APP (CLAUDE.md section 1): neither /api/upload, /api/call, the call core nor the notifier names a points function, setting or table; the pure rules file is the only import', () => {
  const strip = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const rd = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const NAMES = /pointsReport|pointsMarkPaid|pointsKeepCalls|pointsConfig|POINTS_(WEIGHTS|LADDERS|BLACKLIST)|points_call_weeks|points_payouts|\/points\.js/;
  for (const f of ['api/upload.js', 'api/call.js', 'api/_lib/call-core.js', 'api/_lib/notify.js']) assert.ok(!NAMES.test(strip(rd(f))), f + ' knows nothing of the points');
  const imports = [...strip(rd('api/_lib/portal-core.js')).matchAll(/from '\.\/points\.js'/g)];
  assert.equal(imports.length, 1, 'the pure rules file is imported once, like accommodation.js and onboarding.js');
  assert.ok(!/^\s*import[^;]*\bdb\b|from\('/.test(strip(rd('api/_lib/points.js'))), 'the rules file reads no database');
});

test('CALLS: a week the call log still holds is the board\'s week, asked once, company-wide; a kept row outlives the log and wins', async () => {
  const asked = [];
  const rpc = { call_board_rollup: (s, args) => { asked.push(args); return { w: BOARD, t: [], min: 5, pf: true }; } };
  const live = await report(fakeDb(book(), { rpc }));
  assert.equal(asked.length, 1); assert.equal(asked[0].p_from, WEEK); assert.equal(asked[0].p_to, WEEK_END); assert.equal(asked[0].p_teams, null, 'company-wide, not the viewer\'s teams');
  assert.equal(live.sources.calls.state, 'live');
  // a kept row for a week the log still holds is the record: it wins over the live board
  asked.length = 0;
  const kept = await report(fakeDb(book({ points_call_weeks: [{ week_start: WEEK, name: 'asha  officer', team: 'KONGOWE', pf_calls: 3, pf_dials: 4, talk_secs: 50 }] }), { rpc }));
  assert.equal(kept.sources.calls.state, 'kept'); assert.equal(kept.sources.calls.keptRows, 1);
  assert.equal(asked.length, 0, 'a kept week asks the board nothing');
  assert.equal(row(kept, 'ASHA OFFICER').parts.calls, 3);
  assert.equal(row(kept, 'BAKARI OFFICER'), undefined, 'a person with no kept row has no calls to show (and nothing else here)');
  // a week the log no longer holds: with a kept row it is read, without one it is GONE (and the board is never asked for it)
  asked.length = 0;
  const gone = await report(fakeDb(book(), { rpc }), { weekOf: OLD_WEEK });
  assert.equal(gone.sources.calls.state, 'gone'); assert.equal(asked.length, 0);
  assert.equal(gone.callsKeptUntil, '2026-12-13');
  const old = await report(fakeDb(book({ points_call_weeks: [{ week_start: OLD_WEEK, name: 'ASHA OFFICER', team: 'KONGOWE', pf_calls: 33, pf_dials: 50, talk_secs: 900 }] }), { rpc }), { weekOf: OLD_WEEK });
  assert.equal(old.sources.calls.state, 'kept'); assert.equal(row(old, 'ASHA OFFICER').parts.calls, 33); assert.equal(asked.length, 0);
  // the table not yet made: the report still answers, and says the file
  const noTable = await report(fakeDb(book(), { rpc, missingTables: ['points_call_weeks', 'points_payouts'] }));
  assert.equal(noTable.sources.calls.tableReady, false); assert.equal(noTable.sources.calls.state, 'live'); assert.equal(noTable.payoutsReady, false); assert.match(noTable.note, /RUN-ME-123/);
});

/* ---------------- the ladder, the levels, the bonus ---------------- */

test('NO DEFAULT LADDER: until the owner saves one nobody has a level or a bonus, and the cost reads nought', async () => {
  const r = await report(mk());
  for (const x of r.rows) { assert.equal(x.level, null); assert.equal(x.amount, null); assert.equal(x.word, null); assert.equal(x.ladder, null); }
  assert.deepEqual(r.rows.map(x => x.status), ['noladder', 'noladder', 'noladder', 'noladder', 'noladder']);
  assert.equal(r.kpis.cost.amount, 0); assert.equal(r.kpis.cost.people, 0);
  assert.deepEqual(r.config.ladders, {}); assert.deepEqual(r.config.weights, r.config.defaults);
});

test('LEVELS: a role\'s own ladder, else the general one; the level, the bonus, a level held back by its activity condition, and the next one', async () => {
  // the ladder rules apart from the Monday lock (handbook Part 352, held by test/bonus-lock.test.mjs): a book where it is not installed
  const db = mk({}, { missingTables: ['bonus_weeks'] });
  await saveLadder(db, '*', LADDER_GENERAL);
  await saveLadder(db, 'GMO', [{ level: 'BRONZE', min: 100, bonus: 10000 }, { level: 'SILVER', min: 200, bonus: 20000 }, { level: 'GOLD', min: 400, bonus: 40000, needSource: 'calls', needMin: 50 }]);
  const r = await report(db);
  const g = row(r, 'GRACE GMO');
  assert.equal(g.ladder, 'GMO'); assert.equal(g.level, 'SILVER'); assert.equal(g.amount, 20000); assert.equal(g.status, 'ok');
  assert.deepEqual(g.next, { level: 'GOLD', min: 400, gap: 158, need: { source: 'calls', min: 50 } });
  const m = row(r, 'MUSA MANAGER');
  assert.equal(m.ladder, '*', 'a role with no ladder of its own is paid by the general one'); assert.equal(m.level, 'TITANIUM'); assert.equal(m.amount, 20000);
  const p = row(r, 'PILI PMO');
  assert.equal(p.level, 'SILVER'); assert.equal(p.status, 'locked', 'Gold is reached by points and held back: the officer did no checklist');
  assert.deepEqual(p.locked, [{ level: 'GOLD', need: { source: 'checklist', min: 20 } }]);
  const a = row(r, 'ASHA OFFICER');
  assert.equal(a.level, 'BRONZE'); assert.equal(a.amount, 5000); assert.deepEqual(a.next, { level: 'SILVER', min: 100, gap: 26, need: null });
  const b = row(r, 'BAKARI OFFICER');
  assert.equal(b.level, null); assert.equal(b.status, 'below'); assert.equal(b.next.level, 'BRONZE');
  assert.equal(r.kpis.cost.amount, 20000 + 20000 + 9000 + 5000, 'what the week would have cost: the sum of the amounts');
  assert.equal(r.kpis.cost.people, 4); assert.equal(r.kpis.cost.locked, 1);
});

test('PREMIUM SHOWS A WORD, NEVER AN AMOUNT, and is not counted in the cost', async () => {
  const db = mk();
  await saveLadder(db, '*', [{ level: 'BRONZE', min: 10, bonus: 1000 }, { level: 'PREMIUM', min: 220, word: 'Legend' }]);
  const r = await report(db);
  const g = row(r, 'GRACE GMO');
  assert.equal(g.level, 'PREMIUM'); assert.equal(g.word, 'Legend'); assert.equal(g.amount, null);
  assert.equal(r.kpis.cost.premium, 2, 'GRACE and MUSA'); assert.equal(r.kpis.cost.amount, 2000, 'the two who are in bronze (PILI, ASHA); the two in premium add no amount'); assert.equal(r.kpis.cost.people, 4);
  assert.equal(JSON.stringify(g).includes('"amount":220'), false);
});

test('THE BLACKLIST: a listed person shows their points and has no level and no bonus; the list reads by name, any case', async () => {
  const db = mk();
  await saveLadder(db, '*', LADDER_GENERAL);
  const saved = await portalApi(db, ADMIN, 'pointsConfigSave', { what: 'blacklist', list: 'pili   pmo | left the company\nGRACE GMO' }, NOW);
  assert.deepEqual(saved.list, [{ name: 'pili pmo', note: 'left the company' }, { name: 'GRACE GMO', note: '' }]);
  const r = await report(db);
  const p = row(r, 'PILI PMO');
  assert.equal(p.status, 'blacklisted'); assert.equal(p.blacklisted, true); assert.equal(p.blacklistNote, 'left the company'); assert.equal(p.total, 150, 'the points are still shown');
  assert.equal(p.level, null); assert.equal(p.amount, null);
  assert.equal(row(r, 'GRACE GMO').level, null);
  assert.equal(r.kpis.blacklisted, 2);
  assert.ok(row(r, 'MUSA MANAGER').level, 'the others are paid');
  assert.equal(r.kpis.cost.amount, 20000 + 5000, 'the listed are not in the cost');
});

test('THE PILOT: the spread of the week by role, and a ladder to start from only when five people earned something', async () => {
  const r = await report(mk());
  assert.deepEqual(r.distribution.GMO, { count: 1, min: 242, median: 242, average: 242, max: 242 });
  assert.equal(r.distribution.ALL.count, 5); assert.equal(r.distribution.ALL.min, 0); assert.equal(r.distribution.ALL.max, 242);
  assert.equal(r.suggest, null, 'four people earned something: no ladder is suggested from four');
  const many = BOARD.concat([1, 2, 3, 4, 5, 6, 7, 8].map(i => BR('OFFICER NO' + i, 'KONGOWE', { pfCalls: i * 10 })));
  const r2 = await report(mk({}, { rpc: { call_board_rollup: () => ({ w: many, t: [], min: 5, pf: true }) } }));
  assert.equal(r2.suggest.length, 5);
  assert.deepEqual(r2.suggest.map(x => x.level), ['BRONZE', 'SILVER', 'GOLD', 'TITANIUM', 'PREMIUM']);
  for (let i = 1; i < 5; i++) assert.ok(r2.suggest[i].min > r2.suggest[i - 1].min, 'strictly rising');
  assert.equal(r2.suggest.every(x => x.bonus === undefined), true, 'only where the levels could begin: the bonus is the owner\'s');
});

test('A PERSON NOBODY MEASURED stands LAST and is no person with points; a blacklisted person is "blacklisted", never "not measured"', async () => {
  // the older week: only KONGOWE's and MBEZI's records exist, so TEGETA's manager has no figure from any source
  const r = await report(mk(), { weekOf: OLD_WEEK });
  assert.deepEqual(r.rows.map(x => [x.name, x.total, x.status]), [['GRACE GMO', 100, 'noladder'], ['MUSA MANAGER', 100, 'noladder'], ['PILI PMO', null, 'unmeasured']], 'the person nobody measured is listed last, never first, and is not read as a nought');
  assert.equal(r.kpis.people, 2, 'two people earned points'); assert.equal(r.kpis.listed, 3, 'three are on the list');
  assert.equal(r.distribution.ALL.count, 2, 'the spread is of the people who were measured');
  // the owner's blacklist outranks a missing figure: the person is on the list, and the total is still not a nought
  const db = mk();
  await portalApi(db, ADMIN, 'pointsConfigSave', { what: 'blacklist', list: 'PILI PMO | left the company' }, NOW);
  const b = row(await report(db, { weekOf: OLD_WEEK }), 'PILI PMO');
  assert.equal(b.status, 'blacklisted'); assert.equal(b.blacklisted, true); assert.equal(b.total, null);
});

test('THE PILOT LEAVES THE BLACKLISTED OUT of the spread and of the ladder it suggests: a person who is not paid does not set what the others are paid', async () => {
  const db = mk();
  await portalApi(db, ADMIN, 'pointsConfigSave', { what: 'blacklist', list: 'MUSA MANAGER' }, NOW);
  const r = await report(db);
  assert.equal(r.distribution.ALL.count, 4, 'five on the list, one blacklisted');
  assert.deepEqual(r.distribution.MANAGER, { count: 1, min: 150, median: 150, average: 150, max: 150 }, 'MUSA\'s 230 is not in the managers\' spread: PILI alone is');
  // five people earned something: a ladder is suggested; blacklist one of them and only four did
  const rpc = { call_board_rollup: () => ({ w: BOARD.concat([BR('OFFICER NO1', 'KONGOWE', { pfCalls: 10 })]), t: [], min: 5, pf: true }) };
  const open = await report(mk({}, { rpc }));
  assert.equal(open.suggest.length, 5, 'five people with points: a ladder to start from');
  const dbB = mk({}, { rpc });
  await portalApi(dbB, ADMIN, 'pointsConfigSave', { what: 'blacklist', list: 'OFFICER NO1' }, NOW);
  assert.equal((await report(dbB)).suggest, null, 'the blacklisted officer is not one of the five: four are too few');
});

test('THE WEIGHTS: saved in Settings they change every figure; cleared they are the starting values again', async () => {
  const db = mk();
  const w = { calls: 2, performance: 0, perfCap: 100, checklist: 1, checklistLate: 0, followup: 5, followupPaid: 3 };
  const s = await portalApi(db, ADMIN, 'pointsConfigSave', { what: 'weights', weights: w }, NOW);
  assert.deepEqual(s.weights, w);
  const r = await report(db);
  assert.deepEqual(row(r, 'ASHA OFFICER').parts, { calls: 80, performance: null, checklist: 3, followup: 10 });
  assert.equal(row(r, 'GRACE GMO').parts.performance, 0, 'a weight of 0 is a legal weight: a measured nought, not "not measured"');
  assert.deepEqual(r.config.weights, w);
  await portalApi(db, ADMIN, 'pointsConfigClear', { what: 'weights' }, NOW);
  assert.deepEqual((await report(db)).config.weights, r.config.defaults);
});

/* ---------------- the cards: what is refused, what is kept ---------------- */

test('THE CARDS REFUSE WHAT IS NOT VALID, in words, and write nothing', async () => {
  const db = mk();
  await assert.rejects(portalApi(db, ADMIN, 'pointsConfigSave', { what: 'weights', weights: { calls: 'many' } }, NOW), /Simu|Calls|lazima/);
  await assert.rejects(portalApi(db, ADMIN, 'pointsConfigSave', { what: 'ladder', role: 'GMO', levels: [{ level: 'BRONZE', min: 100, bonus: 1 }, { level: 'SILVER', min: 100, bonus: 2 }] }, NOW), /lazima ianze|must begin/);
  await assert.rejects(portalApi(db, ADMIN, 'pointsConfigSave', { what: 'ladder', role: '', levels: [{ level: 'BRONZE', min: 1, bonus: 1 }] }, NOW), /Chagua wadhifa|Pick a role/);
  await assert.rejects(portalApi(db, ADMIN, 'pointsConfigSave', { what: 'blacklist', list: [{ note: 'no name' }] }, NOW), /jina|name/);
  await assert.rejects(portalApi(db, ADMIN, 'pointsConfigSave', { what: 'something else' }, NOW), /Chagua unachohifadhi|Pick what to save/);
  await assert.rejects(portalApi(db, ADMIN, 'pointsConfigClear', { what: 'something else' }, NOW), /Chagua unachoondoa|Pick what to clear/);
  assert.deepEqual(db._dump('settings'), [], 'nothing was written');
});

test('A SETTING ROW THAT CANNOT BE READ IS NOT WRITTEN OVER WITHOUT BEING TOLD; and a save reads the row FRESH, so another server\'s ladder for another role is kept', async () => {
  const bad = mk({ settings: [{ key: 'POINTS_LADDERS', value: '{not json' }] });
  await assert.rejects(saveLadder(bad, 'GMO', [{ level: 'BRONZE', min: 1, bonus: 1 }]), /haisomeki|cannot be read/);
  assert.equal(bad._dump('settings')[0].value, '{not json', 'the unreadable row is untouched');
  const ok = await portalApi(bad, ADMIN, 'pointsConfigSave', { what: 'ladder', role: 'GMO', levels: [{ level: 'BRONZE', min: 1, bonus: 1 }], overwriteUnreadable: true }, NOW);
  assert.equal(ok.startedAfresh, true);
  assert.deepEqual(JSON.parse(bad._dump('settings')[0].value), { GMO: [{ level: 'BRONZE', min: 1, bonus: 1 }] });
  // the memo is warm (the report was opened); another server writes the MANAGER ladder straight into the database; a save for GMO keeps it
  const db = mk();
  await report(db);
  db._dump('settings').push({ key: 'POINTS_LADDERS', value: JSON.stringify({ MANAGER: [{ level: 'BRONZE', min: 5, bonus: 500 }] }) });
  await saveLadder(db, 'GMO', [{ level: 'BRONZE', min: 1, bonus: 1 }]);
  const stored = JSON.parse(db._dump('settings').find(r => r.key === 'POINTS_LADDERS').value);
  assert.deepEqual(Object.keys(stored).sort(), ['GMO', 'MANAGER'], 'the other role\'s ladder is still there');
});

test('CLEARING: a ladder goes one role at a time; the blacklist empties; both are audited', async () => {
  const db = mk();
  await saveLadder(db, '*', LADDER_GENERAL);
  await saveLadder(db, 'GMO', [{ level: 'BRONZE', min: 1, bonus: 1 }]);
  await portalApi(db, ADMIN, 'pointsConfigSave', { what: 'blacklist', list: 'SOMEBODY' }, NOW);
  await portalApi(db, ADMIN, 'pointsConfigClear', { what: 'ladder', role: 'GMO' }, NOW);
  const left = JSON.parse(db._dump('settings').find(r => r.key === 'POINTS_LADDERS').value);
  assert.deepEqual(Object.keys(left), ['*']);
  await portalApi(db, ADMIN, 'pointsConfigClear', { what: 'blacklist' }, NOW);
  assert.equal(db._dump('settings').find(r => r.key === 'POINTS_BLACKLIST').value, '[]');
  const log = db._dump('audit_log').filter(r => /^points/.test(r.fn || r.action || ''));
  assert.ok(log.length >= 5, 'every card save and clear left a record: ' + log.length);
});

/* ---------------- Finance's writes ---------------- */

test('MARK PAID: what is stored is WORKED OUT on the server from the same report (a figure sent by the page is ignored), and taking it back removes it', async () => {
  const db = mk();
  await saveLadder(db, '*', LADDER_GENERAL);
  const done = await portalApi(db, FINANCE, 'pointsMarkPaid', { weekOf: WEEK, role: 'manager', name: ' musa   manager ', amount: 999999, level: 'PREMIUM', points: 1 }, NOW);
  assert.deepEqual(done, { weekOf: WEEK, role: 'MANAGER', name: 'MUSA MANAGER', paid: true, level: 'TITANIUM', points: 230, amount: 20000, word: null });
  const stored = db._dump('points_payouts');
  assert.equal(stored.length, 1);
  assert.deepEqual({ ...stored[0], paid_at: 'x' }, { week_start: WEEK, role: 'MANAGER', name: 'MUSA MANAGER', level: 'TITANIUM', points: 230, amount: 20000, word: null, paid_at: 'x', paid_by: 'THE FINANCE MANAGER' });
  const r = await report(db, {}, FINANCE);
  assert.equal(row(r, 'MUSA MANAGER').paid.level, 'TITANIUM'); assert.equal(r.kpis.paid, 1);
  // ONE PERSON, ONE MARK A WEEK: a second press writes nothing over the first (who was paid and how much stays), and taking it back removes every spelling
  db._dump('points_payouts').push({ week_start: WEEK, role: 'MANAGER', name: 'Musa Manager', level: 'GOLD', points: 1, amount: 1, word: null, paid_at: 'x', paid_by: 'x' });
  await assert.rejects(portalApi(db, FINANCE, 'pointsMarkPaid', { weekOf: WEEK, role: 'MANAGER', name: 'MUSA MANAGER' }, NOW), /Already marked paid/);
  assert.deepEqual(db._dump('points_payouts').map(r => r.amount).sort(), [1, 20000], 'nothing was written over');
  await portalApi(db, FINANCE, 'pointsMarkPaid', { weekOf: WEEK, role: 'MANAGER', name: 'MUSA MANAGER', paid: false }, NOW);
  assert.equal(db._dump('points_payouts').length, 0, 'every mark of the person for the week is gone');
  assert.equal(row(await report(db, {}, FINANCE), 'MUSA MANAGER').paid, null);
});

test('A FIELD OFFICER REGISTERED WITH A TEAM CODE (the phone writes the role OFFICER) IS JUDGED ON THE FIELD OFFICER LADDER, on the report and on their own phone', async () => {
  // the ladder rules apart from the Monday lock (handbook Part 352, held by test/bonus-lock.test.mjs): a book where it is not installed
  const db = mk({ call_users: [{ user_id: 'u1', name: 'ASHA OFFICER', role: 'OFFICER' }] }, { missingTables: ['bonus_weeks'] });
  await saveLadder(db, '*', [{ level: 'BRONZE', min: 100, bonus: 3000 }]);
  await saveLadder(db, 'FIELD OFFICER', [{ level: 'BRONZE', min: 50, bonus: 20000 }]);
  const r = await report(db);
  const asha = row(r, 'ASHA OFFICER');
  assert.equal(asha.role, 'FIELD OFFICER'); assert.equal(asha.ladder, 'FIELD OFFICER'); assert.equal(asha.level, 'BRONZE'); assert.equal(asha.amount, 20000);
  assert.ok(!r.roles.includes('OFFICER'), 'one name for the role: the report and the ladder boxes know no second officer');
  const done = await portalApi(db, FINANCE, 'pointsMarkPaid', { weekOf: WEEK, role: 'OFFICER', name: 'ASHA OFFICER' }, NOW);   // a page loaded before still sends the old word
  assert.equal(done.amount, 20000);
  // the phone's own star card, this week: the same ladder
  const mine = await myPoints(db, { name: 'ASHA OFFICER', role: 'OFFICER', userId: 'u1' }, NOW);
  assert.equal(mine.next.level, 'BRONZE'); assert.equal(mine.next.min, 50);
});

test('A MARK FOLLOWS THE PERSON: paid before a promotion is still paid after it, cannot be paid a second time, and is taken back by any role', async () => {
  // marked while a manager; Teams & Staff now names the same person OPM of the teams
  const db = mk({ teams: [T('KONGOWE', { gmo: 'GRACE GMO', opm: 'MUSA MANAGER' }), T('MBEZI', { gmo: 'GRACE GMO', opm: 'MUSA MANAGER' }), T('TEGETA', { manager: 'PILI PMO' })],
    points_payouts: [{ week_start: WEEK, role: 'MANAGER', name: 'MUSA MANAGER', level: 'TITANIUM', points: 230, amount: 20000, word: null, paid_at: 'x', paid_by: 'x' }] });
  await saveLadder(db, '*', LADDER_GENERAL);
  const r = await report(db);
  assert.equal(row(r, 'MUSA MANAGER').role, 'OPM'); assert.ok(row(r, 'MUSA MANAGER').paid, 'still paid');
  await assert.rejects(portalApi(db, FINANCE, 'pointsMarkPaid', { weekOf: WEEK, role: 'OPM', name: 'MUSA MANAGER' }, NOW), /Already marked paid/);
  await portalApi(db, FINANCE, 'pointsMarkPaid', { weekOf: WEEK, role: 'OPM', name: 'MUSA MANAGER', paid: false }, NOW);
  assert.equal(db._dump('points_payouts').length, 0, 'the mark written under the old role is the one taken back');
});

test('NOTHING IS MARKED PAID WHILE A FIGURE CANNOT BE READ: the person would be recorded short, so it is refused until the calls answer', async () => {
  const db = fakeDb(book());          // the call board's function does not answer: calls are not measured just now
  await saveLadder(db, '*', LADDER_GENERAL);
  assert.equal((await report(db)).sources.calls.state, 'late');
  await assert.rejects(portalApi(db, FINANCE, 'pointsMarkPaid', { weekOf: WEEK, role: 'GMO', name: 'GRACE GMO' }, NOW), /could not be read just now/);
  assert.equal(db._dump('points_payouts').length, 0);
});

const spelt = (users, board, teams) => mk({ teams, call_users: users }, { rpc: { call_board_rollup: () => ({ w: board, t: [], min: 5, pf: true }) } });
const zed = r => r.rows.filter(x => /^ZED/.test(x.name)).map(x => x.name).sort();

test('ONE PERSON UNDER TWO SPELLINGS (Teams & Staff writes the name out, the phone does not; a curly apostrophe): one row, one bonus, one blacklist, one paid mark, and their own phone counts both', async () => {
  const db = spelt([{ user_id: 'u9', name: 'ZED KILO', role: 'GMO' }],
    [BR('ZED KILO', 'KONGOWE', { pfCalls: 300 }), BR('ZED NG\u2019ECHO', 'MBEZI', { pfCalls: 300 })],
    [T('KONGOWE', { gmo: 'ZED ALFA KILO' }), T('MBEZI', { gmo: "ZED BRAVO NG'ECHO" })]);
  await saveLadder(db, '*', LADDER_GENERAL);
  await portalApi(db, ADMIN, 'pointsConfigSave', { what: 'blacklist', list: 'ZED KILO' }, NOW);
  const r = await report(db);
  assert.deepEqual(zed(r), ["ZED BRAVO NG'ECHO", 'ZED ALFA KILO'].sort(), 'the sheet\'s spelling names the one row');
  assert.ok(row(r, 'ZED ALFA KILO').blacklisted, 'the blacklist holds under both spellings');
  const echo = row(r, "ZED BRAVO NG'ECHO");
  assert.equal(echo.parts.calls, 300); assert.ok(echo.parts.performance > 0); assert.ok(echo.level);
  db._dump('points_payouts').push({ week_start: WEEK, role: 'GMO', name: 'ZED NG\u2019ECHO', level: echo.level, points: echo.total, amount: echo.amount, word: null, paid_at: 'x', paid_by: 'x' });
  assert.ok(row(await report(db), "ZED BRAVO NG'ECHO").paid, 'a mark under the other spelling is this person\'s');
  await assert.rejects(portalApi(db, FINANCE, 'pointsMarkPaid', { weekOf: WEEK, role: 'GMO', name: "ZED BRAVO NG'ECHO" }, NOW), /Already marked paid/);
  const mine = await myPoints(db, { name: 'ZED KILO', role: 'GMO', userId: 'u9' }, NOW);
  assert.ok(mine.leader, 'the phone finds the teams under the sheet\'s fuller spelling');
});

test('NAMES THAT COULD BE TWO PEOPLE STAY APART: a short name inside two longer ones, and a field officer whose name sits inside a leader\'s', async () => {
  const two = await report(spelt([], [BR('ZED KILO', 'KONGOWE', { pfCalls: 3 })], [T('KONGOWE', { gmo: 'ZED ALFA KILO' }), T('MBEZI', { gmo: 'ZED BRAVO KILO' })]));
  assert.deepEqual(zed(two), ['ZED ALFA KILO', 'ZED BRAVO KILO', 'ZED KILO']);
  const officer = await report(spelt([{ user_id: 'u9', name: 'ZED KILO', role: 'OFFICER' }], [BR('ZED KILO', 'KONGOWE', { pfCalls: 3 })], [T('KONGOWE', { gmo: 'ZED ALFA KILO' })]));
  assert.deepEqual(zed(officer), ['ZED ALFA KILO', 'ZED KILO']);
});

test('A TEAM THAT SOLD OR RECOVERED NOTHING IS PART OF ITS LEADER\'S WEEK: the week\'s record keeps it at nought, so one good team and one empty one read as half, not as the whole', async () => {
  const rows = recordsFor([
    { team: 'KONGOWE', sales: 100, collected: 100, expected: 100, recovered: 100, uncollected: 100 },
    { team: 'MBEZI', sales: 0, collected: 0, expected: 100, recovered: 0, uncollected: 100 },
  ], { KONGOWE: { manager: 'MUSA MANAGER' }, MBEZI: { manager: 'MUSA MANAGER' } }, '2026-12-07', 100);
  const week = rows.filter(r => r.period === 'week' && r.scope === 'team');
  assert.deepEqual(week.filter(r => r.name === 'MBEZI').map(r => [r.metric, r.value, r.basis]), [['sales', 0, 100], ['collection', 0, 100], ['recovery', 0, 100]]);
  assert.equal(perfOfTeamRows(week, ['KONGOWE', 'MBEZI']).pct, 50);
  assert.deepEqual(rows.filter(r => r.name === 'MBEZI' && r.period !== 'week'), [], 'only the week is written: the month and the year are added up from the books');
});

test('LAST WEEK IS THE WHOLE WEEK: a record written in the middle of it is worked out again from the book, nothing is written; one written after it stands', async () => {
  const loans = [{ team: 'KONGOWE', principal_amt: 300, loan_amt: 300, approved_date: '2026-12-12', stage: 'disbursed' }];
  const at = stamp => [PM('sales', 'KONGOWE', 100, 100), PM('sales', 'MBEZI', 100, 100)].map(r => ({ ...r, recorded_at: stamp }));
  const settings = [{ key: 'SALES_TARGET_WEEKLY', value: '100' }];
  const early = mk({ performance_records: at('2026-12-09T10:00:00.000Z'), loans, settings });
  await saveLadder(early, '*', LADDER_GENERAL);
  const r = await report(early);
  assert.equal(row(r, 'MUSA MANAGER').parts.performance, 150, 'the book\'s own week: 300 of one team\'s target of 100, capped; the Wednesday record said 100');
  assert.deepEqual(early._dump('performance_records').map(x => x.recorded_at), ['2026-12-09T10:00:00.000Z', '2026-12-09T10:00:00.000Z'], 'reading writes nothing');
  const after = mk({ performance_records: at('2026-12-14T07:00:00.000Z'), loans, settings });
  await saveLadder(after, '*', LADDER_GENERAL);
  assert.equal(row(await report(after), 'MUSA MANAGER').parts.performance, 100, 'written after the week was over: it stands');
});

test('A FINISHED WEEK IS ITS OWN LEADERS\': a change of leader afterwards does not move last week to the new one, so nobody is paid for it twice; the running week is today\'s', async () => {
  const held = (name, from, to) => ({ team: 'KONGOWE', role: 'gmo', name, from_date: from, to_date: to, source: 'app' });
  const db = mk({ teams: [T('KONGOWE', { gmo: 'ZED KILO' })], team_holders: [held('GRACE GMO', '2026-11-01', WEEK_END), held('ZED KILO', '2026-12-14', '9999-12-31')] });
  await saveLadder(db, '*', LADDER_GENERAL);
  const r = await report(db);
  assert.ok(row(r, 'GRACE GMO').parts.performance > 0, 'the week is the leader\'s who held the team then');
  assert.deepEqual(r.rows.filter(x => x.name === 'ZED KILO' && x.parts.performance != null), [], 'the newcomer gets none of a week they did not lead');
  const running = await portalApi(db, FINANCE, 'pointsReport', { weekOf: '2026-12-14' }, NOW);
  assert.equal(row(running, 'ZED KILO').teams, 'KONGOWE', 'the running week is today\'s leader');
});

test('MARK PAID: a PREMIUM person is recorded with the word and no amount', async () => {
  const db = mk();
  await saveLadder(db, '*', [{ level: 'BRONZE', min: 10, bonus: 1000 }, { level: 'PREMIUM', min: 220, word: 'Legend' }]);
  const done = await portalApi(db, FINANCE, 'pointsMarkPaid', { weekOf: WEEK, role: 'GMO', name: 'GRACE GMO' }, NOW);
  assert.equal(done.level, 'PREMIUM'); assert.equal(done.word, 'Legend'); assert.equal(done.amount, null);
  assert.equal(db._dump('points_payouts')[0].word, 'Legend');
});

test('MARK PAID IS REFUSED, in words, for: a week that is not a week, no role or name, a week not over, nobody of that name, no level, the blacklisted, a database without the table', async () => {
  const db = mk();
  await saveLadder(db, '*', LADDER_GENERAL);
  const mark = (a, d = db) => portalApi(d, FINANCE, 'pointsMarkPaid', { weekOf: WEEK, role: 'GMO', name: 'GRACE GMO', ...a }, NOW);
  await assert.rejects(mark({ weekOf: 'soon' }), /si sahihi|valid week/);
  await assert.rejects(mark({ weekOf: '' }), /si sahihi|valid week/);
  await assert.rejects(mark({ role: '' }), /vinahitajika|required/);
  await assert.rejects(mark({ name: ' ' }), /vinahitajika|required/);
  await assert.rejects(mark({ weekOf: '2026-12-14' }), /bado haijaisha|not over/);
  await assert.rejects(mark({ weekOf: '2027-02-01' }), /bado haijaisha|not over/);
  await assert.rejects(mark({ name: 'NOBODY HERE' }), /hayupo|not in this week/);
  await assert.rejects(mark({ role: 'MANAGER', name: 'GRACE GMO' }), /hayupo|not in this week/, 'a person is matched in their own role');
  await assert.rejects(mark({ role: 'FIELD OFFICER', name: 'BAKARI OFFICER' }), /hana kiwango|no level/);
  await portalApi(db, ADMIN, 'pointsConfigSave', { what: 'blacklist', list: 'PILI PMO' }, NOW);
  await assert.rejects(mark({ role: 'MANAGER', name: 'PILI PMO' }), /waliozuiwa|blacklist/);
  assert.equal(db._dump('points_payouts').length, 0, 'nothing was written');
  const none = fakeDb(book(), { rpc: { call_board_rollup: () => ({ w: BOARD, t: [], min: 5, pf: true }) }, missingTables: ['points_payouts'] });
  await saveLadder(none, '*', LADDER_GENERAL);
  await assert.rejects(portalApi(none, FINANCE, 'pointsMarkPaid', { weekOf: WEEK, role: 'GMO', name: 'GRACE GMO' }, NOW), /RUN-ME-123/);
});

test('MARK PAID: a week that is over can be taken back at any time, but never marked while it runs', async () => {
  const db = mk();
  db._dump('points_payouts').push({ week_start: '2026-12-14', role: 'MANAGER', name: 'MUSA MANAGER', level: 'X', points: 1, amount: 1, word: null, paid_at: 'x', paid_by: 'x' });
  const back = await portalApi(db, FINANCE, 'pointsMarkPaid', { weekOf: '2026-12-14', role: 'MANAGER', name: 'MUSA MANAGER', paid: false }, NOW);
  assert.equal(back.paid, false); assert.equal(db._dump('points_payouts').length, 0);
});

test('KEEP THE WEEK\'S CALLS: written once, one row for each officer name, replacing the same week; refused when it cannot be right', async () => {
  const db = mk();
  const done = await portalApi(db, FINANCE, 'pointsKeepCalls', { weekOf: WEEK }, NOW);
  assert.deepEqual(done, { weekOf: WEEK, kept: 3 });
  const kept = db._dump('points_call_weeks').map(r => ({ ...r, kept_at: 'x' })).sort((a, b) => (a.name < b.name ? -1 : 1));
  assert.deepEqual(kept, [
    { week_start: WEEK, name: 'ASHA OFFICER', team: 'KONGOWE', pf_calls: 40, pf_dials: 55, talk_secs: 1200, kept_at: 'x' },
    { week_start: WEEK, name: 'BAKARI OFFICER', team: 'MBEZI', pf_calls: 0, pf_dials: 6, talk_secs: 30, kept_at: 'x' },
    { week_start: WEEK, name: 'GRACE GMO', team: 'KONGOWE', pf_calls: 12, pf_dials: 9, talk_secs: 600, kept_at: 'x' },
  ]);
  await portalApi(db, FINANCE, 'pointsKeepCalls', { weekOf: WEEK }, NOW);
  assert.equal(db._dump('points_call_weeks').length, 3, 'the same week again replaces it');
  // once kept, the report reads the kept row (and the report says so)
  assert.equal((await report(db)).sources.calls.state, 'kept');
  await assert.rejects(portalApi(mk(), FINANCE, 'pointsKeepCalls', { weekOf: '2026-12-14' }, NOW), /bado haijaisha|not over/);
  await assert.rejects(portalApi(mk(), FINANCE, 'pointsKeepCalls', { weekOf: '2027-03-01' }, NOW), /bado haijaisha|not over/);
  await assert.rejects(portalApi(mk(), FINANCE, 'pointsKeepCalls', { weekOf: OLD_WEEK }, NOW), /zimeshafutwa|already deleted/);
  await assert.rejects(portalApi(mk(), FINANCE, 'pointsKeepCalls', { weekOf: 'x' }, NOW), /si sahihi|valid week/);
  await assert.rejects(portalApi(fakeDb(book()), FINANCE, 'pointsKeepCalls', { weekOf: WEEK }, NOW), /haupatikani|could not be read/);
  await assert.rejects(portalApi(fakeDb(book(), { rpc: { call_board_rollup: () => ({ w: BOARD.map(r => ({ ...r, pfCalls: undefined, pfDials: undefined })), t: [], min: 5 }) } }), FINANCE, 'pointsKeepCalls', { weekOf: WEEK }, NOW), /RUN-ME-092|portfolio/i);
  await assert.rejects(portalApi(fakeDb(book(), { rpc: { call_board_rollup: () => ({ w: [], t: [], min: 5, pf: true, nobody: false }) } }), FINANCE, 'pointsKeepCalls', { weekOf: WEEK }, NOW), /Hakuna simu|nothing to keep/);
  await assert.rejects(portalApi(fakeDb(book(), { rpc: { call_board_rollup: () => ({ w: BOARD, t: [], min: 5, pf: true }) }, missingTables: ['points_call_weeks'] }), FINANCE, 'pointsKeepCalls', { weekOf: WEEK }, NOW), /RUN-ME-123/);
});

test('KEEP THE WEEK\'S CALLS: two lines of one name are added up, a padded name is trimmed, and the line the board names unknown is nobody and is neither kept nor a row of the report', async () => {
  const odd = [
    BR('ASHA OFFICER', 'KONGOWE', { pfCalls: 30, pfDials: 40, duration: 900 }), BR(' ASHA OFFICER ', '', { pfCalls: 10, pfDials: 15, duration: 300.4 }),
    BR('(unknown)', 'KONGOWE', { pfCalls: 99, pfDials: 99, duration: 99 }), BR('(Unknown)', 'KONGOWE', { pfCalls: 1, pfDials: 1, duration: 1 }), BR('   ', 'KONGOWE', { pfCalls: 5, pfDials: 5, duration: 5 }),
  ];
  const db = fakeDb(book(), { rpc: { call_board_rollup: () => ({ w: odd, t: [], min: 5, pf: true }) } });
  const done = await portalApi(db, FINANCE, 'pointsKeepCalls', { weekOf: WEEK }, NOW);
  assert.deepEqual(done, { weekOf: WEEK, kept: 1 });
  assert.deepEqual(db._dump('points_call_weeks').map(r => ({ ...r, kept_at: 'x' })), [{ week_start: WEEK, name: 'ASHA OFFICER', team: 'KONGOWE', pf_calls: 40, pf_dials: 55, talk_secs: 1200, kept_at: 'x' }]);
  // the live report: the same person once with the two lines added up, and nobody called unknown or blank
  const live = await report(fakeDb(book(), { rpc: { call_board_rollup: () => ({ w: odd, t: [], min: 5, pf: true }) } }));
  const asha = row(live, 'ASHA OFFICER');
  assert.equal(live.rows.filter(x => nameKey(x.name) === 'ASHA OFFICER').length, 1, 'one row for one person');
  assert.equal(asha.facts.calls, 40, 'the two lines are one person with 40 calls');
  assert.equal(asha.facts.dials, 55); assert.equal(Math.round(asha.facts.talkSecs), 1200);
  assert.equal(asha.parts.calls, 40, 'a call is a point under the starting weights');
  assert.ok(!live.rows.some(x => /unknown/i.test(x.name) || !String(x.name).trim()), 'nobody called unknown or blank is a row of the report');
});

/* ---------------- the record ---------------- */

test('THE AUDIT RECORD says which week, which card and whether somebody was marked paid or taken back (and never a figure or a note)', () => {
  assert.equal(subjectOf({ weekOf: WEEK, role: 'GMO', name: 'GRACE GMO', paid: true, amount: 5000 }), 'role=GMO name=GRACE GMO weekOf=2026-12-07 paid=true');
  assert.equal(subjectOf({ weekOf: WEEK, role: 'GMO', name: 'GRACE GMO', paid: false }), 'role=GMO name=GRACE GMO weekOf=2026-12-07 paid=false');
  assert.equal(subjectOf({ what: 'ladder', role: 'GMO', levels: [{ level: 'BRONZE', bonus: 99999 }] }), 'role=GMO what=ladder', 'the ladder itself is not in the record');
  assert.equal(subjectOf({ what: 'blacklist', list: 'A NAME | a private note' }), 'what=blacklist', 'a name and a note of the blacklist are never in the record');
  assert.equal(subjectOf({ weekOf: WEEK }), 'weekOf=2026-12-07');
});

test('THE ACCOMMODATION LIST\'S RECORD GAINS THE SAME paid FLAG: marked and taken back no longer read alike', () => {
  assert.equal(subjectOf({ periodStart: WEEK, role: 'GMO', name: 'GRACE GMO', paid: true }), 'role=GMO name=GRACE GMO periodStart=2026-12-07 paid=true');
});

test('THE RUNNING WEEK IS WRITTEN DOWN AS IT STANDS BEFORE IT IS READ: what an early opening of the Weekly report left is not what the report shows, and the phone\'s own card reads the same record', async () => {
  const loans = [{ team: 'KONGOWE', principal_amt: 300, loan_amt: 300, approved_date: '2026-12-15', stage: 'disbursed' }];
  const settings = [{ key: 'SALES_TARGET_WEEKLY', value: '100' }];
  const monday = [PM('sales', 'KONGOWE', 10, 100, '2026-12-14'), PM('sales', 'MBEZI', 10, 100, '2026-12-14')].map(r => ({ ...r, recorded_at: '2026-12-14T06:00:00.000Z' }));
  const db = mk({ performance_records: monday, loans, settings });
  const cur = await report(db, { weekOf: '2026-12-14' });
  assert.equal(row(cur, 'MUSA MANAGER').parts.performance, 150, 'the book today: 300 sold against a target of 100 a team, capped; the Monday record said 10');
  const mine = await myPoints(db, { name: 'MUSA MANAGER', role: 'MANAGER', userId: 'u1' }, NOW);
  assert.equal(mine.parts.performance, 150, 'the phone reads the same record: one figure for both');
  const past = mk({ performance_records: monday, loans, settings });
  await report(past);
  assert.deepEqual(past._dump('performance_records').map(x => x.recorded_at), ['2026-12-14T06:00:00.000Z', '2026-12-14T06:00:00.000Z'], 'asking for last week writes nothing of this week');
});

test('A LEADER\'S ROW CARRIES THE STARS THE SAME WEEK GIVES (the stars\' own bands); an officer\'s row carries none', async () => {
  const a = await report(mk());
  assert.deepEqual([row(a, 'GRACE GMO').stars, row(a, 'MUSA MANAGER').stars, row(a, 'PILI PMO').stars], [3, 3, 5], '(90+80+60)/3 = 76.7 is three; TEGETA\'s sales of 200% is five');
  assert.equal(row(a, 'ASHA OFFICER').stars, null);
});

/* ---------------- the PMO Collection officer (handbook Part 324) ---------------- */

const PMO_CODE = (name, teams, o = {}) => ({ code: 'PC-' + (name.split(' ')[0] || 'BLANK'), name, role: 'PMO COLLECTION', teams, tabs: [], ...o });

test('THE PMO COLLECTION OFFICER IS A LEADER OF THE POINTS (the owner, 26 Dec 2026: "The last column of teams and staff table is PMO COLLECTION!"): the teams on their access code give them those teams\' three results, as every other leader\'s, and nobody else\'s row moves', async () => {
  const before = await report(mk());
  const r = await report(mk({ access_codes: [PMO_CODE('COLETHA PMO', ['KONGOWE', 'MBEZI'])] }));
  const c = row(r, 'COLETHA PMO');
  assert.ok(c, 'a row of her own');
  assert.equal(c.role, 'PMO COLLECTION'); assert.equal(c.teams, 'KONGOWE, MBEZI');
  assert.deepEqual(c.facts.perf, { sales: 90, collection: 80, recovery: 60 }, 'her teams\' week: the very figures their GMO and their manager are given');
  assert.deepEqual(c.parts, { calls: null, performance: 80, checklist: null, followup: null }, 'collection alone: her own work (handbook Part 354)');
  assert.equal(c.total, 80); assert.equal(c.stars, 3, 'and the stars the same week gives, unchanged');
  for (const x of before.rows) assert.deepEqual(row(r, x.name), x, x.name + ' is as it was');
  assert.equal(r.rows.length, before.rows.length + 1, 'one row more, hers');
});

test('THE PMO COLLECTION OFFICER: half the general ladder\'s money (a PMO office role) and a ladder typed for the role paid as typed; a code with no name, no team or another role names nobody; a team no code names keeps the sheet\'s own Collection cell, and a cell that only says the seat is empty names nobody', async () => {
  const db = mk({ access_codes: [PMO_CODE('COLETHA PMO', ['KONGOWE', 'MBEZI']), PMO_CODE('', ['TEGETA']), PMO_CODE('NOBODY HERE', []), { code: 'CC-1', name: 'RAJABU OTHER', role: 'CUSTOMER CARE', teams: ['TEGETA'], tabs: [] }],
    teams: [T('KONGOWE', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' }), T('MBEZI', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' }), T('TEGETA', { manager: 'PILI PMO', collection: 'DAUDI SHEET' }), T('GOBA', { collection: 'No-PMO' })] },
    { missingTables: ['bonus_weeks'] });      // the ladder rules apart from the Monday lock (handbook Part 352)
  await saveLadder(db, '*', LADDER_GENERAL);
  let r = await report(db);
  const c = row(r, 'COLETHA PMO');
  assert.equal(c.ladder, '*half'); assert.equal(c.level, 'BRONZE'); assert.equal(c.amount, 2500, 'half of the general ladder\'s 5,000: 80 points from collection');
  assert.equal(row(r, 'MUSA MANAGER').amount, 20000, 'a field role keeps the whole');
  const d = row(r, 'DAUDI SHEET');
  assert.equal(d.role, 'PMO COLLECTION'); assert.equal(d.teams, 'TEGETA'); assert.equal(d.parts.performance, null, 'the team no code names: what the sheet says; TEGETA measured sales only, which is not her work');
  for (const nobody of ['NOBODY HERE', 'RAJABU OTHER', 'No-PMO']) assert.equal(row(r, nobody), undefined, nobody);
  assert.deepEqual(r.rows.filter(x => x.role === 'PMO COLLECTION').map(x => x.name).sort(), ['COLETHA PMO', 'DAUDI SHEET']);
  await saveLadder(db, 'PMO COLLECTION', [{ level: 'BRONZE', min: 50, bonus: 7000 }]);
  r = await report(db);
  assert.equal(row(r, 'COLETHA PMO').ladder, 'PMO COLLECTION'); assert.equal(row(r, 'COLETHA PMO').amount, 7000, 'a ladder typed for the role itself is paid as typed');
});

test('THE PMO COLLECTION OFFICER WHO IS ALSO NAMED IN ANOTHER COLUMN is one row: the teams of both, the more senior role, the results counted once', async () => {
  const r = await report(mk({ access_codes: [PMO_CODE('MUSA MANAGER', ['TEGETA'])] }));
  const m = row(r, 'MUSA MANAGER');
  assert.equal(r.rows.filter(x => /^MUSA/.test(x.name)).length, 1);
  assert.equal(m.role, 'MANAGER'); assert.deepEqual(m.roles, ['MANAGER', 'PMO COLLECTION']); assert.equal(m.teams, 'KONGOWE, MBEZI, TEGETA');
  assert.deepEqual({ ...m.facts.perf, sales: Math.round(m.facts.perf.sales) }, { sales: 127, collection: 80, recovery: 60 }, 'sales (80 + 100 + 200) of 300; collection and recovery of the teams that measured them');
});

test('A FINISHED WEEK IS ITS OWN PMO COLLECTION OFFICER\'S: a team that moved to another officer\'s code afterwards does not take last week with it; the running week is today\'s', async () => {
  const held = (name, from, to) => ({ team: 'KONGOWE', role: 'collection', name, from_date: from, to_date: to, source: 'app' });
  const db = mk({ access_codes: [PMO_CODE('NURU NEWCOMER', ['KONGOWE'])], team_holders: [held('COLETHA PMO', '2026-11-01', WEEK_END), held('NURU NEWCOMER', '2026-12-14', '9999-12-31')] });
  const r = await report(db);
  assert.ok(row(r, 'COLETHA PMO').parts.performance > 0, 'the week is the officer\'s who held the team then');
  assert.equal(row(r, 'COLETHA PMO').role, 'PMO COLLECTION');
  assert.deepEqual(r.rows.filter(x => x.name === 'NURU NEWCOMER' && x.parts.performance != null), [], 'the newcomer gets none of a week that was not theirs');
  const running = await report(db, { weekOf: '2026-12-14' });
  assert.equal(row(running, 'NURU NEWCOMER').teams, 'KONGOWE', 'the running week is today\'s officer');
  assert.equal(row(running, 'COLETHA PMO'), undefined);
});

test('THE POINTS AND THE ACCOMMODATION (Part 366): PMO Collection and Legal have a benchmark box, the onboarding list asks no letter of them, and Best of is the three columns it always was', async () => {
  const db = mk({ access_codes: [PMO_CODE('COLETHA PMO', ['KONGOWE', 'MBEZI'])] });
  const bench = await portalApi(db, ADMIN, 'accommodationBenchGet', {}, NOW);
  // the card offers the points' own roles, FIELD OFFICER among them (handbook Part 367)
  assert.deepEqual(bench.roles, ['GMO', 'OPM', 'MANAGER', 'CREDIT ANALYST', 'RECOVERY OFFICER', 'EXPECTED OFFICER', 'BIKE OFFICER', 'PMO COLLECTION', 'LEGAL', 'FIELD OFFICER']);
  const list = await portalApi(db, { ...ADMIN, tabs: ['settings', 'pointsrep', 'hopeadmin'] }, 'hopeAdminList', {}, NOW);
  assert.ok(list.rows.length > 0); assert.deepEqual(list.rows.filter(x => x.col === 'collection' || /COLETHA/.test(x.name)), []);
  const src = fs.readFileSync(new URL('../api/_lib/portal-core.js', import.meta.url), 'utf8');
  assert.match(src, /const POINTS_LEADER_COLS = TEAM_ROLE_COLS\.concat\(\['collection'\]\);/);
  // the callers that are not the points or the accommodation keep the seven: the week's record Best of reads, and the onboarding list
  assert.ok(src.includes('const teamRows = pointsTeamsThen_(sheet, held, w.weekEnd, POINTS_LEADER_COLS);'), 'Weekly Accommodation');
  assert.ok(src.includes('recordPerformance(db, teams, pointsTeamsThen_(teamRows, held, weekEnd), mon, nowMs, perTarget)'), 'the kept week (Best of)');
  assert.ok(src.includes('const entries = allLeaderEntries_(teamRows);'), 'the onboarding list');
  assert.equal(src.split(', POINTS_LEADER_COLS)').length - 1, 5, 'the wider list is handed over by the points\' own reads and by the accommodation\'s (its own list, and the names it leaves to that list)');
  assert.match(src, /function allLeaderEntries_\(teamRows, cols = TEAM_ROLE_COLS\)/, 'the seven stay the default for every other caller');
  assert.match(src, /function pointsTeamsThen_\(teamRows, held, on, cols = TEAM_ROLE_COLS\)/);
});

/* ---------------- the weights of each role (handbook Part 354) ---------------- */

const ER = (status, amount, n, team = 'KONGOWE') => ({ snapshot_type: 'initial', snapshot_date: WEEK, team, ref: 'E' + n, payment_expected: amount, arrears: status === 'PAID' ? 0 : amount, todays_status: status, upload_batch: 'e1', created_at: WEEK + 'T04:00:00Z' });
const earlyBook = () => ({ teams: [T('KONGOWE', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER', expected: 'HAWA EXPECTED' }), T('MBEZI', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' }), T('TEGETA', { manager: 'PILI PMO' })],
  repayment_snapshots: [ER('PAID', 900, 1), ER('UNPAID', 100, 2)] });

test('AN EARLY COLLECTION OFFICER is scored by the early sheet of their own teams and by nothing else; a leader with no weight for it is scored as before', async () => {
  const r = await report(mk(earlyBook(), { missingTables: ['bonus_weeks'] }));
  const h = row(r, 'HAWA EXPECTED');
  assert.equal(h.role, 'EXPECTED OFFICER'); assert.deepEqual(h.counts, ['early']);
  assert.equal(h.facts.perf.early, 90, 'KONGOWE collected 900 of 1,000 of its early sheet');
  assert.equal(h.parts.performance, 90); assert.equal(h.stars, 3, 'the stars are what they were: sales, collection and recovery of their team');
  const g = row(r, 'GRACE GMO');
  assert.deepEqual(g.counts, ['sales', 'collection', 'recovery']); assert.equal(g.parts.performance, 230, 'the early sheet adds nothing to a GMO until a weight is given for it');
  assert.equal(r.sources.early.state, 'ok');
  // no sheet for the week: nothing is measured, never a nought
  const none = await report(mk({ ...earlyBook(), repayment_snapshots: [] }, { missingTables: ['bonus_weeks'] }));
  assert.equal(row(none, 'HAWA EXPECTED').parts.performance, null);
});

test('THE WEIGHTS OF A ROLE are saved, shown, scored and put back: only that role changes, and the report shows each role\'s starting values', async () => {
  const db = mk({}, { missingTables: ['bonus_weeks'] });
  let r = await report(db);
  assert.deepEqual(r.config.roleWeights, {});
  assert.deepEqual(r.config.roleStarts['CREDIT ANALYST'], { calls: 1, sales: 1, collection: 0, recovery: 0, early: 0, perfCap: 150, checklist: 4, checklistLate: 2, followup: 10, followupPaid: 0 });
  assert.equal(row(r, 'MUSA MANAGER').parts.performance, 230);
  const weights = { ...r.config.roleStarts.MANAGER, sales: 2, collection: 0, recovery: 0 };
  const saved = await portalApi(db, ADMIN, 'pointsConfigSave', { what: 'roleWeights', role: 'MANAGER', weights }, NOW);
  assert.deepEqual([saved.what, saved.role, saved.weights.sales], ['roleWeights', 'MANAGER', 2]);
  r = await report(db);
  assert.equal(row(r, 'MUSA MANAGER').parts.performance, 180, 'sales 90% of target at 2 points a percentage point');
  assert.equal(row(r, 'GRACE GMO').parts.performance, 230, 'no other role moved');
  assert.deepEqual(Object.keys(r.config.roleWeights), ['MANAGER']);
  await assert.rejects(portalApi(db, ADMIN, 'pointsConfigSave', { what: 'roleWeights', role: 'MANAGER', weights: { ...weights, sales: 101 } }, NOW), /Sales must be a number from 0 to 100/);
  await assert.rejects(portalApi(db, ADMIN, 'pointsConfigSave', { what: 'roleWeights', role: '*', weights }, NOW), /Pick a role/);
  await assert.rejects(portalApi(db, VIEW, 'pointsConfigSave', { what: 'roleWeights', role: 'MANAGER', weights }, NOW), 'a view-only code saves nothing');
  await portalApi(db, ADMIN, 'pointsConfigClear', { what: 'roleWeights', role: 'MANAGER' }, NOW);
  r = await report(db);
  assert.equal(row(r, 'MUSA MANAGER').parts.performance, 230, 'back to the starting values');
  assert.deepEqual(r.config.roleWeights, {});
});

test('A FINISHED WEEK FOLLOWS NEW WEIGHTS while the points are open, and keeps its own once the owner\'s final word locks them', async () => {
  const change = db => portalApi(db, ADMIN, 'pointsConfigSave', { what: 'roleWeights', role: 'MANAGER', weights: { calls: 1, sales: 5, collection: 0, recovery: 0, early: 0, perfCap: 150, checklist: 4, checklistLate: 2, followup: 10, followupPaid: 0 } }, NOW);
  const open = mk({ bonus_weeks: [] });
  await saveLadder(open, '*', LADDER_GENERAL);
  assert.equal(row(await report(open), 'MUSA MANAGER').parts.performance, 230);
  await change(open);
  assert.equal(row(await report(open), 'MUSA MANAGER').parts.performance, 450, 'handbook Part 365: last week is scored by the new weights');
  const final = mk({ bonus_weeks: [], settings: [{ key: 'POINTS_LOCK_FROM', value: WEEK }] });
  await saveLadder(final, '*', LADDER_GENERAL);      // a week is locked once there is money to be locked: a ladder
  await report(final);
  await change(final);
  assert.equal(row(await report(final), 'MUSA MANAGER').parts.performance, 230, 'the locked week reads as it was locked');
});

/* Handbook Part 360: the three finished weeks side by side, for choosing the levels. */
test('THE AVERAGE BY ROLE over the last three finished weeks: today\'s weights, each week its own facts, a week without its calls marked and left out of the last figure', async () => {
  const db = mk();
  const r = await portalApi(db, FINANCE, 'pointsRoleAverages', {}, NOW);
  assert.deepEqual(r.weeks.map(w => w.weekOf), ['2026-11-23', '2026-11-30', '2026-12-07']);
  assert.deepEqual(r.weeks.map(w => w.calls === 'live' || w.calls === 'kept'), [false, false, true]);
  const by = Object.fromEntries(r.rows.map(x => [x.role, x]));
  assert.equal(r.rows[0].role, 'ALL');
  assert.deepEqual(by.GMO.byWeek[2], { people: 1, average: 242 }, 'the week of 7 Dec, with its calls');
  assert.deepEqual(by.MANAGER.byWeek[2], { people: 2, average: 190 }, '230 and 150');
  assert.deepEqual(by['FIELD OFFICER'].byWeek[2], { people: 2, average: 37 }, '74 and a measured nought');
  assert.deepEqual(by.GMO.byWeek[1], { people: 1, average: 100 }, 'the older week has results but no calls');
  assert.equal(by.GMO.byWeek[0], null, 'nothing measured');
  assert.deepEqual([by.GMO.average, by.MANAGER.average, by['FIELD OFFICER'].average], [242, 190, 37], 'only the week whose calls are held');
  // a name on the blacklist is out of it; the report writes nothing; a code without the tab is refused
  await portalApi(db, ADMIN, 'pointsConfigSave', { what: 'blacklist', list: 'MUSA MANAGER' }, NOW);
  const after = Object.fromEntries((await portalApi(db, FINANCE, 'pointsRoleAverages', {}, NOW)).rows.map(x => [x.role, x]));
  assert.deepEqual(after.MANAGER.byWeek[2], { people: 1, average: 150 });
  assert.equal(AUDITED.has('pointsRoleAverages'), false);
  await assert.rejects(portalApi(db, BYSTANDER, 'pointsRoleAverages', {}, NOW));
});
