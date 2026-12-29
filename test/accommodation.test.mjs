/* WEEKLY ACCOMMODATION (handbook Part 218). The owner, 12 Dec 2026, the tasking:

     "Managers request weekly accommodation but that must be on performance conditions benchmark so when a role marked for weekly
      accommodation user, they'll always see their progress and can automatically go to weekly accommodation report if they meet
      set targets unless they don't -- so finance manager will be granted accommodation tab and only get weekly list there that is
      automated like from gmos and managers who achieved the last week benchmark set for accommodation -- they pay that every
      Monday using last week report."

   TWO SCREENS, ONE RULE (accomMet, api/_lib/accommodation.js, never worked out twice): the leader's own Malazi / Accommodation tab
   (accommodationMine) and Finance's Ripoti ya malazi / Accommodation report (accommodationReport) both judge the SAME week --
   last FULL week, the Monday that is not this week's -- against the SAME per-role benchmark, read off the SAME performance_records
   rows through stars.js's perfOfTeamRows, the week worked out again when its record is from before it ended (handbook Part 309,
   the Points report's own rule). Held here:
     - the pure rule (accomBenchRolesOf, accomBenchForRole, accomBenchCheck, accomMet, accomRoleKey): tolerant of a row edited by
       hand, a role with no benchmark is simply not enrolled, a metric with no stored record reads null (never a false pass);
     - accomWeekOf: the one week both screens read, the Monday before this week's;
     - THE WHOLE WEEK: a record saved in the middle of it is worked out again from the book (nothing written); one saved after it
       stands; a week that cannot be worked out is left blank and said; the team lines are read once for the whole report;
     - accommodationMine: a leader's own role against their own teams, through the real door;
     - accommodationReport: every enrolled leader company-wide, cached, merged with accommodation_payouts when that table exists
       and gracefully degraded (payoutsReady: false, a note) when db/RUN-ME-104 has not been run yet;
     - accommodationMarkPaid: Finance's one write (mark paid / take it back), refused the same way when the table is missing;
     - accommodationBenchGet/Save/Clear: the admin's own card, the exact freshness/unreadable-row guard advAmountsSave already
       uses for a per-role setting, so two servers cannot write one another's save away;
     - THE REGRESSION this file exists to pin: accommodationReport and accommodationMine must read the SAME week for the SAME
       leader. The report used to re-derive "now" from the already-subtracted week string and hand it back into leaderStarsDetail,
       which subtracts a week AGAIN -- so Finance's list quietly read two weeks ago while the leader's own tab read one. Fixed by
       threading the real nowMs through unchanged; this test seeds performance_records on ONE week only and would fail on either
       screen reading the wrong one. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';
import fs from 'node:fs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const A = await import('../api/_lib/accommodation.js');
const { portalApi, PORTAL_FUNCTIONS, accomWeekOf } = await import('../api/_lib/portal-core.js');
const { AUDITED } = await import('../api/_lib/audit.js');

const NOW = Date.parse('2026-12-16T09:00:00Z');           // a Wednesday; this week began Monday 14 Dec, so the LAST FULL week is 7-13 Dec
const LAST_WEEK = '2026-12-07';
const PM = (metric, name, value, basis, week = LAST_WEEK) => ({ period: 'week', period_start: week, metric, scope: 'team', name, value, basis, pct: null });

const book = (overrides = {}) => ({
  settings: [], accommodation_payouts: [],
  teams: [
    { team: 'KONGOWE', zone: 'DAR EAST', team_code: 'KON 1', gmo: 'GRACE GMO', manager: 'MUSA MANAGER', opm: null, recovery: null, credit: null, expected: null, bike: null },
    { team: 'MBEZI', zone: 'DAR EAST', team_code: 'MBZ 1', gmo: 'GRACE GMO', manager: 'MUSA MANAGER', opm: null, recovery: null, credit: null, expected: null, bike: null },
    { team: 'TEGETA', zone: 'DAR EAST', team_code: 'TEG 1', gmo: null, manager: 'PILI PMO', opm: null, recovery: null, credit: null, expected: null, bike: null },
  ],
  access_codes: [], staff_registry: [], call_agents: [],
  performance_records: [], advance_requests: [], leave_requests: [], audit_log: [],
  ...overrides,
});
const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'accomrep'], allTabs: true };
const FINANCE = { code: 'FIN', name: 'THE FINANCE MANAGER', role: 'MANAGEMENT', teams: null, tabs: ['accomrep'] };
const GMO = { code: 'GD', name: 'GRACE GMO', role: 'GMO', teams: ['KONGOWE', 'MBEZI'], tabs: ['accom'] };
const MANAGER = { code: 'MM', name: 'MUSA MANAGER', role: 'MANAGER', teams: ['KONGOWE', 'MBEZI'], tabs: ['accom'] };
const OFFICER = { code: 'FO', name: 'AN OFFICER', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['accom'] };
const OUTSIDER = { code: 'OUT', name: 'NOBODY HERE', role: 'MANAGER', teams: ['NOWHERE'], tabs: ['accom'] };
const VIEW = { code: 'VW', name: 'THE VIEWER', role: 'MANAGEMENT', teams: null, tabs: ['accomrep', 'settings'], readOnly: true };
const BYSTANDER = { code: 'BY', name: 'A BYSTANDER', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: [] };

/* ---------------- the pure rule ---------------- */

test('ACCOM_ROLE_KEY: trimmed and upper-cased, blank reads blank', () => {
  assert.equal(A.accomRoleKey(' gmo '), 'GMO');
  assert.equal(A.accomRoleKey(null), '');
  assert.equal(A.accomRoleKey(undefined), '');
});

test('ACCOMBENCHROLESOF: a role\'s full benchmark, read tolerantly; a HALF benchmark is no benchmark at all', () => {
  const full = JSON.stringify({ GMO: { sales: 100, collection: 95, recovery: 110, amount: 50000 }, MANAGER: { sales: 90, collection: 90, recovery: 100, amount: 40000 } });
  assert.deepEqual(A.accomBenchRolesOf(full), {
    GMO: { sales: 100, collection: 95, recovery: 110, amount: 50000 },
    MANAGER: { sales: 90, collection: 90, recovery: 100, amount: 40000 },
  });
  // a role compared trimmed and upper-cased, named twice: the second wins (the same convention adv-amounts.js uses for a role's own list)
  assert.deepEqual(Object.keys(A.accomBenchRolesOf(JSON.stringify({ ' gmo ': { sales: 1, collection: 1, recovery: 1, amount: 1 }, GMO: { sales: 2, collection: 2, recovery: 2, amount: 2 } }))), ['GMO']);
  // one field missing drops the WHOLE entry -- a half-set benchmark is treated as none, never as "zero target"
  assert.deepEqual(A.accomBenchRolesOf(JSON.stringify({ GMO: { sales: 100, collection: 95, recovery: 110 } })), {});
  assert.deepEqual(A.accomBenchRolesOf(JSON.stringify({ GMO: { sales: 100, collection: 95, recovery: 110, amount: -1 } })), {}, 'a field out of range drops the entry too');
  for (const junk of [null, undefined, '', '   ', 'not json', '[1,2]', '"text"', '{"GMO":"soon"}', '{"GMO":[1,2,3]}']) {
    assert.deepEqual(A.accomBenchRolesOf(junk), {}, JSON.stringify(junk) + ' reads as no role enrolled');
  }
});

test('ACCOMBENCHFORROLE: the role\'s own benchmark, or null -- NEVER a fallback to a general one, since accommodation is opt-in per role', () => {
  const stored = JSON.stringify({ GMO: { sales: 100, collection: 95, recovery: 110, amount: 50000 } });
  assert.deepEqual(A.accomBenchForRole(stored, 'GMO'), { sales: 100, collection: 95, recovery: 110, amount: 50000 });
  assert.deepEqual(A.accomBenchForRole(stored, ' gmo '), { sales: 100, collection: 95, recovery: 110, amount: 50000 }, 'trimmed and upper-cased');
  assert.equal(A.accomBenchForRole(stored, 'MANAGER'), null, 'a role with none is null, not the GMO\'s list');
  assert.equal(A.accomBenchForRole(stored, ''), null);
  assert.equal(A.accomBenchForRole(stored, null), null);
  assert.equal(A.accomBenchForRole('broken json', 'GMO'), null, 'a setting that cannot be read gives nobody a benchmark');
});

test('ACCOMBENCHSOURCE: none / saved / invalid -- for the admin\'s card to say whether a hand-edited row is still readable', () => {
  assert.equal(A.accomBenchSource(undefined), 'none');
  assert.equal(A.accomBenchSource(''), 'none');
  assert.equal(A.accomBenchSource('{}'), 'saved');
  assert.equal(A.accomBenchSource(JSON.stringify({ GMO: { sales: 100, collection: 95, recovery: 110, amount: 50000 } })), 'saved');
  assert.equal(A.accomBenchSource('not json at all'), 'invalid');
  assert.equal(A.accomBenchSource('[1,2,3]'), 'invalid', 'valid JSON, but not an object of roles');
});

test('ACCOMBENCHCHECK: validates one role\'s benchmark before it is saved; a bilingual reason when it does not pass', () => {
  assert.deepEqual(A.accomBenchCheck({ sales: 100, collection: 95, recovery: 110, amount: 50000 }), { bench: { sales: 100, collection: 95, recovery: 110, amount: 50000 } });
  assert.deepEqual(A.accomBenchCheck({ sales: '100', collection: '95', recovery: '110', amount: '50,000' }), { bench: { sales: 100, collection: 95, recovery: 110, amount: 50000 } }, 'numeric strings and comma thousands read');
  assert.ok(A.accomBenchCheck({ sales: 100, collection: 95, recovery: 110 }).why, 'amount missing');
  assert.ok(A.accomBenchCheck({ sales: -1, collection: 95, recovery: 110, amount: 50000 }).why, 'sales below the floor');
  assert.ok(A.accomBenchCheck({ sales: 501, collection: 95, recovery: 110, amount: 50000 }).why, 'sales over the ceiling');
  assert.ok(A.accomBenchCheck({ sales: 100, collection: 95, recovery: 110, amount: 10000001 }).why, 'amount over the ceiling');
  assert.ok(A.accomBenchCheck(null).why);
  assert.ok(A.accomBenchCheck('not an object').why);
  for (const r of ['why', A.accomBenchCheck({ sales: 100, collection: 95, recovery: 110, amount: 50000 }).why]) assert.ok(typeof r === 'string' || r === undefined);
});

test('ACCOMMET: all three met is met=true; ONE explicit miss is met=false whatever the others read; nothing short of a miss is met=null, never a false pass', () => {
  const bench = { sales: 100, collection: 95, recovery: 110, amount: 50000 };
  assert.deepEqual(A.accomMet({ sales: 100, collection: 95, recovery: 110 }, bench).met, true, 'exactly at target counts');
  assert.deepEqual(A.accomMet({ sales: 120, collection: 100, recovery: 115 }, bench).met, true);
  assert.deepEqual(A.accomMet({ sales: 99, collection: 100, recovery: 115 }, bench).met, false, 'one real miss fails it outright');
  // a metric the register has no stored record for yet is UNKNOWN, not a miss -- met stays null (not measured) rather than reading as a pass or a fail
  assert.equal(A.accomMet({ sales: null, collection: 100, recovery: 115 }, bench).met, null, 'nothing has failed yet, but sales is not known either');
  assert.equal(A.accomMet({ sales: null, collection: null, recovery: null }, bench).met, null);
  // a real miss still wins even beside an unmeasured metric
  assert.equal(A.accomMet({ sales: 50, collection: null, recovery: 115 }, bench).met, false);
  const judged = A.accomMet({ sales: 120, collection: 50, recovery: null }, bench);
  assert.deepEqual(judged.per, { sales: true, collection: false, recovery: null }, 'the per-metric breakdown for the card');
});

/* ---------------- accomWeekOf: the one week both screens read ---------------- */

test('ACCOMWEEKOF: the Monday that is not this week\'s -- the same arithmetic leaderStarsDetail does internally from the real "now"', () => {
  assert.equal(accomWeekOf(NOW), LAST_WEEK);
  // a Monday itself: still last week's Monday, never itself
  assert.equal(accomWeekOf(Date.parse('2026-12-14T06:00:00Z')), LAST_WEEK);
});

/* ---------------- accommodationMine: a leader's own tab ---------------- */

test('ACCOMMODATIONMINE: a role with no leader-column mapping at all is simply not enrolled, no benchmark needed to say so', async () => {
  const db = fakeDb(book());
  assert.deepEqual(await portalApi(db, OFFICER, 'accommodationMine', {}, NOW), { enrolled: false });
});

test('ACCOMMODATIONMINE: the role maps to a column, but the admin has set no benchmark for it -- not enrolled, the role is still named', async () => {
  const db = fakeDb(book());
  assert.deepEqual(await portalApi(db, GMO, 'accommodationMine', {}, NOW), { enrolled: false, role: 'GMO' });
});

test('ACCOMMODATIONMINE: enrolled, with the leader\'s own week against the benchmark -- the exact performance_records read leaderStarsDetail already makes', async () => {
  const bench = JSON.stringify({ GMO: { sales: 100, collection: 95, recovery: 110, amount: 50000 } });
  const pr = [PM('sales', 'KONGOWE', 100, 100), PM('collection', 'KONGOWE', 95, 100), PM('recovery', 'KONGOWE', 120, 100),
    PM('sales', 'MBEZI', 100, 100), PM('collection', 'MBEZI', 95, 100), PM('recovery', 'MBEZI', 100, 100)];
  const db = fakeDb(book({ settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: bench }], performance_records: pr }));
  const r = await portalApi(db, GMO, 'accommodationMine', {}, NOW);
  assert.equal(r.enrolled, true);
  assert.equal(r.role, 'GMO');
  assert.equal(r.week, LAST_WEEK);
  assert.deepEqual(r.bench, { sales: 100, collection: 95, recovery: 110, amount: 50000 });
  assert.equal(r.sales, 100);
  assert.equal(r.collection, 95);
  // recovery: (120+100)/(100+100) = 110, to within the usual floating-point slack (220/200 is not exactly 1.1 in binary)
  assert.ok(Math.abs(r.recovery - 110) < 1e-9, 'recovery is ' + r.recovery);
  assert.equal(r.met, true);
  assert.deepEqual(r.per, { sales: true, collection: true, recovery: true });
  assert.deepEqual(r.teams, ['KONGOWE', 'MBEZI']);
});

test('ACCOMMODATIONMINE: a week the register has nothing stored for yet reads not-measured, never a false pass or a thrown error', async () => {
  const bench = JSON.stringify({ MANAGER: { sales: 100, collection: 95, recovery: 110, amount: 40000 } });
  const db = fakeDb(book({ settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: bench }], performance_records: [] }));
  const r = await portalApi(db, MANAGER, 'accommodationMine', {}, NOW);
  assert.equal(r.enrolled, true);
  assert.equal(r.sales, null); assert.equal(r.collection, null); assert.equal(r.recovery, null);
  assert.equal(r.met, null);
});

test('ACCOMMODATIONMINE: a leader whose teams have no row on the sheet at all still answers cleanly', async () => {
  const bench = JSON.stringify({ MANAGER: { sales: 100, collection: 95, recovery: 110, amount: 40000 } });
  const db = fakeDb(book({ settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: bench }] }));
  const r = await portalApi(db, OUTSIDER, 'accommodationMine', {}, NOW);
  assert.equal(r.enrolled, true);
  assert.equal(r.met, null);
});

/* ---------------- accommodationReport: Finance's automated list ---------------- */

test('ACCOMMODATIONREPORT: nobody enrolled is an empty list, not an error, and costs no team read at all', async () => {
  const db = fakeDb(book());
  const n = {}; const from = db.from.bind(db); db.from = t => { n[t] = (n[t] || 0) + 1; return from(t); };
  const r = await portalApi(db, FINANCE, 'accommodationReport', {}, NOW);
  assert.deepEqual(r.rows, []);
  assert.equal(r.week, LAST_WEEK);
  assert.ok(!n.teams, 'no benchmark at all: the teams table is never asked for');
});

test('ACCOMMODATIONREPORT: every enrolled leader, company-wide, one row a person -- grouped exactly as leaderReportsCompute_ groups the same teams', async () => {
  const bench = JSON.stringify({ GMO: { sales: 100, collection: 95, recovery: 110, amount: 50000 }, MANAGER: { sales: 90, collection: 90, recovery: 100, amount: 40000 } });
  const pr = [
    PM('sales', 'KONGOWE', 100, 100), PM('collection', 'KONGOWE', 95, 100), PM('recovery', 'KONGOWE', 110, 100),
    PM('sales', 'MBEZI', 100, 100), PM('collection', 'MBEZI', 95, 100), PM('recovery', 'MBEZI', 110, 100),
    PM('sales', 'TEGETA', 50, 100), PM('collection', 'TEGETA', 95, 100), PM('recovery', 'TEGETA', 110, 100),
  ];
  const db = fakeDb(book({ settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: bench }], performance_records: pr }));
  const r = await portalApi(db, FINANCE, 'accommodationReport', {}, NOW);
  assert.equal(r.rows.length, 3, 'GRACE GMO once (her whole load, not once per team), MUSA MANAGER once, PILI PMO once');
  const byName = Object.fromEntries(r.rows.map(x => [x.name, x]));
  assert.equal(byName['GRACE GMO'].role, 'GMO');
  assert.equal(byName['GRACE GMO'].teams, 'KONGOWE, MBEZI');
  assert.equal(byName['GRACE GMO'].met, true);
  assert.equal(byName['GRACE GMO'].amount, 50000);
  assert.equal(byName['MUSA MANAGER'].teams, 'KONGOWE, MBEZI');
  assert.equal(byName['MUSA MANAGER'].met, true, 'sales (100+100)/200=100 >= 90, met');
  assert.equal(byName['PILI PMO'].teams, 'TEGETA');
  assert.equal(byName['PILI PMO'].met, false, 'sales 50/100 = 50% < 90, a real miss');
});

test('THE REGRESSION THIS FILE EXISTS TO PIN: accommodationReport and accommodationMine read the SAME week for the SAME leader -- performance_records is seeded on ONE week only, so either screen reading the wrong one fails here', async () => {
  const bench = JSON.stringify({ GMO: { sales: 100, collection: 95, recovery: 110, amount: 50000 } });
  const pr = [PM('sales', 'KONGOWE', 70, 100), PM('collection', 'KONGOWE', 70, 100), PM('recovery', 'KONGOWE', 70, 100),
    PM('sales', 'MBEZI', 70, 100), PM('collection', 'MBEZI', 70, 100), PM('recovery', 'MBEZI', 70, 100)];
  const db1 = fakeDb(book({ settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: bench }], performance_records: pr }));
  const mine = await portalApi(db1, GMO, 'accommodationMine', {}, NOW);
  const db2 = fakeDb(book({ settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: bench }], performance_records: pr }));
  const report = await portalApi(db2, FINANCE, 'accommodationReport', {}, NOW);
  const row = report.rows.find(r => r.name === 'GRACE GMO');
  assert.ok(row, 'the report must find her at all -- it would not if it read a week with no performance_records rows');
  assert.equal(mine.sales, row.sales, 'the leader\'s own tab and Finance\'s report agree on sales to the point');
  assert.equal(mine.collection, row.collection);
  assert.equal(mine.recovery, row.recovery);
  assert.equal(mine.met, row.met);
  assert.equal(mine.week, LAST_WEEK);
});

test('ACCOMMODATIONREPORT: without db/RUN-ME-104, the rows still answer in full -- only "paid" degrades, with a note naming the file', async () => {
  const bench = JSON.stringify({ GMO: { sales: 100, collection: 95, recovery: 110, amount: 50000 } });
  const pr = [PM('sales', 'KONGOWE', 100, 100), PM('collection', 'KONGOWE', 95, 100), PM('recovery', 'KONGOWE', 110, 100),
    PM('sales', 'MBEZI', 100, 100), PM('collection', 'MBEZI', 95, 100), PM('recovery', 'MBEZI', 110, 100)];
  const db = fakeDb(book({ settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: bench }], performance_records: pr }), { missingTables: ['accommodation_payouts'] });
  const r = await portalApi(db, FINANCE, 'accommodationReport', {}, NOW);
  assert.equal(r.payoutsReady, false);
  assert.ok(r.note && r.note.includes('RUN-ME-104'), 'the note names the exact file to run');
  assert.equal(r.rows.length, 1);
  assert.equal(r.rows[0].met, true, 'the benchmark figures are unaffected by the missing table');
  assert.equal(r.rows[0].paid, false);
});

test('ACCOMMODATIONREPORT: once a payout is marked paid, the row says so, who and when', async () => {
  const bench = JSON.stringify({ GMO: { sales: 100, collection: 95, recovery: 110, amount: 50000 } });
  const pr = [PM('sales', 'KONGOWE', 100, 100), PM('collection', 'KONGOWE', 95, 100), PM('recovery', 'KONGOWE', 110, 100),
    PM('sales', 'MBEZI', 100, 100), PM('collection', 'MBEZI', 95, 100), PM('recovery', 'MBEZI', 110, 100)];
  const db = fakeDb(book({ settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: bench }], performance_records: pr,
    accommodation_payouts: [{ id: 'p1', period_start: LAST_WEEK, role: 'GMO', name: 'GRACE GMO', paid_at: '2026-12-15T06:00:00Z', paid_by: 'THE FINANCE MANAGER' }] }));
  const r = await portalApi(db, FINANCE, 'accommodationReport', {}, NOW);
  assert.equal(r.payoutsReady, true);
  assert.equal(r.note, null);
  assert.equal(r.rows[0].paid, true);
  assert.equal(r.rows[0].paidBy, 'THE FINANCE MANAGER');
  assert.equal(r.rows[0].paidAt, '2026-12-15T06:00:00Z');
});

test('ACCOMMODATIONREPORT: refused to a role with neither the report tab nor Settings, gated at the one door', async () => {
  const db = fakeDb(book());
  await assert.rejects(portalApi(db, OFFICER, 'accommodationReport', {}, NOW), /not open to your role|Ukurasa huu/);
});

/* ---------------- the whole week (handbook Part 309) ---------------- */

const SOLD = (team, amt, day = '2026-12-12') => ({ team, principal_amt: amt, loan_amt: amt, approved_date: day, stage: 'disbursed' });
const SAVED = at => ['KONGOWE', 'MBEZI'].map(t => ({ ...PM('sales', t, 10, 100), recorded_at: at }));
const GMO_BENCH = { key: 'ACCOMMODATION_BENCHMARKS', value: JSON.stringify({ GMO: { sales: 90, collection: 90, recovery: 90, amount: 50000 } }) };
const WEEKLY_TARGET = { key: 'SALES_TARGET_WEEKLY', value: '100' };
const weekBook = (at, extra = {}) => book({ settings: [GMO_BENCH, WEEKLY_TARGET], performance_records: SAVED(at), loans: [SOLD('KONGOWE', 100), SOLD('MBEZI', 90)], ...extra });

test('LAST WEEK IS THE WHOLE WEEK: a record saved on its Wednesday is worked out again from the book for both screens, and nothing is written', async () => {
  const db = fakeDb(weekBook('2026-12-09T10:00:00.000Z'));
  const mine = await portalApi(db, GMO, 'accommodationMine', {}, NOW);
  assert.equal(mine.sales, 95, 'Saturday\'s sales count: 190 of the two teams\' 200; the Wednesday record said 20');
  assert.equal(mine.per.sales, true);
  assert.equal(mine.met, null, 'no collection or recovery in this book: not measured, never a false miss');
  assert.equal(mine.weekNote, null);
  const report = await portalApi(db, FINANCE, 'accommodationReport', {}, NOW);
  assert.equal(report.rows.find(r => r.name === 'GRACE GMO').sales, 95, 'Finance\'s list judges the same week');
  assert.equal(report.weekNote, null);
  assert.deepEqual(db._dump('performance_records').map(r => [r.value, r.recorded_at]), [[10, '2026-12-09T10:00:00.000Z'], [10, '2026-12-09T10:00:00.000Z']], 'reading writes nothing');
});

test('A RECORD SAVED AFTER THE WEEK ENDED STANDS: it is not worked out again and the book is not read for it', async () => {
  const db = fakeDb(weekBook('2026-12-14T07:00:00.000Z'));
  const n = {}; const from = db.from.bind(db); db.from = t => { n[t] = (n[t] || 0) + 1; return from(t); };
  const report = await portalApi(db, FINANCE, 'accommodationReport', {}, NOW);
  const row = report.rows.find(r => r.name === 'GRACE GMO');
  assert.equal(row.sales, 10);
  assert.equal(row.met, false);
  assert.ok(!n.loans, 'no re-working: the sales book is not read');
});

test('A WEEK THAT CANNOT BE WORKED OUT IS LEFT BLANK AND SAID, never judged on part of it', async () => {
  const db = fakeDb(weekBook('2026-12-09T10:00:00.000Z'), { missingTables: ['loans'] });
  const mine = await portalApi(db, GMO, 'accommodationMine', {}, NOW);
  assert.deepEqual([mine.sales, mine.collection, mine.recovery, mine.met], [null, null, null, null]);
  assert.match(mine.weekNote, /wiki nzima/);
  const report = await portalApi(db, FINANCE, 'accommodationReport', {}, NOW);
  assert.match(report.weekNote, /in full/);
  assert.deepEqual(report.rows.map(r => [r.name, r.sales, r.met]), [['GRACE GMO', null, null]]);
});

test('THE CARD AND THE LIST CANNOT DISAGREE: each leader is judged on their own teams, so another team\'s half-saved week changes nothing for them', async () => {
  const bench = JSON.stringify({ GMO: { sales: 90, collection: 90, recovery: 90, amount: 50000 }, MANAGER: { sales: 90, collection: 90, recovery: 90, amount: 40000 } });
  const performance_records = [...SAVED('2026-12-14T07:00:00.000Z'), { ...PM('sales', 'TEGETA', 10, 100), recorded_at: '2026-12-09T10:00:00.000Z' }];
  const loans = [SOLD('KONGOWE', 100), SOLD('MBEZI', 90), SOLD('TEGETA', 80)];
  const db = fakeDb(book({ settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: bench }, WEEKLY_TARGET], performance_records, loans }));
  const report = await portalApi(db, FINANCE, 'accommodationReport', {}, NOW);
  const by = Object.fromEntries(report.rows.map(r => [r.name, r.sales]));
  assert.deepEqual(by, { 'GRACE GMO': 10, 'MUSA MANAGER': 10, 'PILI PMO': 80 }, 'only the team whose week was half saved is worked out again');
  assert.equal((await portalApi(db, GMO, 'accommodationMine', {}, NOW)).sales, by['GRACE GMO']);
});

test('SEVERAL LEADERS WAITING ON THE SAME HALF-SAVED WEEK SHARE ONE WORKING OUT', async () => {
  const bench = JSON.stringify({ GMO: { sales: 90, collection: 90, recovery: 90, amount: 50000 }, MANAGER: { sales: 90, collection: 90, recovery: 90, amount: 40000 } });
  const reads = async (user, fn) => {
    const db = fakeDb(book({ settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: bench }, WEEKLY_TARGET], performance_records: SAVED('2026-12-09T10:00:00.000Z'), loans: [SOLD('KONGOWE', 100)] }));
    const n = {}; const from = db.from.bind(db); db.from = t => { n[t] = (n[t] || 0) + 1; return from(t); };
    const r = await portalApi(db, user, fn, {}, NOW);
    return { r, loans: n.loans };
  };
  const one = await reads(GMO, 'accommodationMine'), many = await reads(FINANCE, 'accommodationReport');
  assert.equal(many.r.rows.length, 3);
  assert.ok(one.loans > 0, 'the week was worked out');
  assert.equal(many.loans, one.loans, 'the sales book is read as often for three leaders as for one');
});

/* ---------------- accommodationMarkPaid ---------------- */

test('ACCOMMODATIONMARKPAID: marks a week paid, who and when; taking it back removes the row entirely', async () => {
  const db = fakeDb(book());
  const marked = await portalApi(db, FINANCE, 'accommodationMarkPaid', { periodStart: LAST_WEEK, role: 'gmo', name: 'GRACE GMO' }, NOW);
  assert.deepEqual(marked, { week: LAST_WEEK, role: 'GMO', name: 'GRACE GMO', paid: true });
  const row = db._dump('accommodation_payouts').find(r => r.role === 'GMO' && r.name === 'GRACE GMO');
  assert.ok(row);
  assert.equal(row.paid_by, FINANCE.name);
  const taken = await portalApi(db, FINANCE, 'accommodationMarkPaid', { periodStart: LAST_WEEK, role: 'gmo', name: 'GRACE GMO', paid: false }, NOW);
  assert.deepEqual(taken, { week: LAST_WEEK, role: 'GMO', name: 'GRACE GMO', paid: false });
  assert.equal(db._dump('accommodation_payouts').find(r => r.role === 'GMO' && r.name === 'GRACE GMO'), undefined);
});

test('ACCOMMODATIONMARKPAID: a second mark for the same week, role and name REPLACES the first (one payout a week, never a growing table)', async () => {
  const db = fakeDb(book());
  await portalApi(db, FINANCE, 'accommodationMarkPaid', { periodStart: LAST_WEEK, role: 'GMO', name: 'GRACE GMO' }, NOW);
  await portalApi(db, FINANCE, 'accommodationMarkPaid', { periodStart: LAST_WEEK, role: 'GMO', name: 'GRACE GMO' }, NOW);
  assert.equal(db._dump('accommodation_payouts').filter(r => r.role === 'GMO' && r.name === 'GRACE GMO').length, 1);
});

test('ACCOMMODATIONMARKPAID: a bad week, or no role/name, refuses and writes nothing', async () => {
  const db = fakeDb(book());
  await assert.rejects(portalApi(db, FINANCE, 'accommodationMarkPaid', { periodStart: 'not-a-date', role: 'GMO', name: 'X' }, NOW), /si sahihi|valid week/);
  await assert.rejects(portalApi(db, FINANCE, 'accommodationMarkPaid', { periodStart: LAST_WEEK, role: '', name: 'X' }, NOW), /vinahitajika|required/);
  await assert.rejects(portalApi(db, FINANCE, 'accommodationMarkPaid', { periodStart: LAST_WEEK, role: 'GMO', name: '' }, NOW), /vinahitajika|required/);
  assert.deepEqual(db._dump('accommodation_payouts'), []);
});

test('ACCOMMODATIONMARKPAID: refuses, by name, when db/RUN-ME-104 has not been run -- never a raw database error', async () => {
  const db = fakeDb(book(), { missingTables: ['accommodation_payouts'] });
  await assert.rejects(portalApi(db, FINANCE, 'accommodationMarkPaid', { periodStart: LAST_WEEK, role: 'GMO', name: 'GRACE GMO' }, NOW), /RUN-ME-104/);
});

test('ACCOMMODATIONMARKPAID: a view-only code is refused at the one door, before the table is ever touched', async () => {
  const db = fakeDb(book());
  await assert.rejects(portalApi(db, VIEW, 'accommodationMarkPaid', { periodStart: LAST_WEEK, role: 'GMO', name: 'GRACE GMO' }, NOW), /view-only|kuangalia tu/);
  assert.deepEqual(db._dump('accommodation_payouts'), []);
});

test('ACCOMMODATIONMARKPAID: refused to a role with neither the report tab nor Settings', async () => {
  const db = fakeDb(book());
  await assert.rejects(portalApi(db, OFFICER, 'accommodationMarkPaid', { periodStart: LAST_WEEK, role: 'GMO', name: 'GRACE GMO' }, NOW), /not open to your role|Ukurasa huu/);
});

/* ---------------- every week has its own list (handbook Part 322) ---------------- */

const OLDER = '2026-11-30';
const AT = at => r => ({ ...r, recorded_at: at });
const HELD = (team, role, name, from, to) => ({ team, role, name, from_date: from, to_date: to, source: 'test' });
const GMO_ONLY = { key: 'ACCOMMODATION_BENCHMARKS', value: JSON.stringify({ GMO: { sales: 90, collection: 90, recovery: 90, amount: 50000 } }) };
const lineOf = (week, v) => ['KONGOWE', 'MBEZI'].flatMap(t => [PM('sales', t, v, 100, week), PM('collection', t, v, 100, week), PM('recovery', t, v, 100, week)]);

test('EVERY WEEK HAS ITS OWN LIST: the week asked for is read by its own figures (any day names its week), the last full week when none is asked, and a week that has not begun is empty', async () => {
  const records = lineOf(LAST_WEEK, 100).map(AT('2026-12-14T07:00:00.000Z')).concat(lineOf(OLDER, 10).map(AT('2026-12-07T07:00:00.000Z')));
  const db = fakeDb(book({ settings: [GMO_ONLY], performance_records: records }));
  const last = await portalApi(db, FINANCE, 'accommodationReport', {}, NOW);
  assert.deepEqual([last.weekOf, last.weekEnd, last.current, last.future, last.rows[0].sales, last.rows[0].met], [LAST_WEEK, '2026-12-13', false, false, 100, true]);
  const old = await portalApi(db, FINANCE, 'accommodationReport', { weekOf: '2026-12-02' }, NOW);
  assert.deepEqual([old.weekOf, old.current, old.future, old.rows[0].sales, old.rows[0].met, old.weekNote], [OLDER, false, false, 10, false, null]);
  assert.equal((await portalApi(db, FINANCE, 'accommodationReport', {}, NOW)).rows[0].met, true, 'one week\'s answer is never handed out for another');
  const now = await portalApi(db, FINANCE, 'accommodationReport', { weekOf: '2026-12-14' }, NOW);
  assert.deepEqual([now.weekOf, now.current, now.future], ['2026-12-14', true, false]);
  const ahead = await portalApi(db, FINANCE, 'accommodationReport', { weekOf: '2026-12-28' }, NOW);
  assert.deepEqual([ahead.future, ahead.rows.length], [true, 0]);
  assert.match(ahead.futureNote, /has not begun/);
});

test('AN OLDER WEEK IS JUDGED ON WHAT WAS SAVED: the sales book is not read for it, and a week saved before it ended is said', async () => {
  const db = fakeDb(book({ settings: [GMO_ONLY], performance_records: lineOf(OLDER, 10).map(AT('2026-12-02T10:00:00.000Z')) }));
  const n = {}; const from = db.from.bind(db); db.from = t => { n[t] = (n[t] || 0) + 1; return from(t); };
  const r = await portalApi(db, FINANCE, 'accommodationReport', { weekOf: OLDER }, NOW);
  assert.equal(r.rows[0].sales, 10, 'the figure that was saved');
  assert.match(r.weekNote, /older week/i);
  assert.ok(!n.loans, 'an older week is never worked out again');
});

test('A FINISHED WEEK IS ITS HOLDERS\' THEN: a leader who took a team over later is not paid for it, the one who had it is, and each leader\'s own tab says the same', async () => {
  const bench = { key: 'ACCOMMODATION_BENCHMARKS', value: JSON.stringify({ MANAGER: { sales: 90, collection: 90, recovery: 90, amount: 40000 } }) };
  const records = [PM('sales', 'KONGOWE', 100, 100), PM('collection', 'KONGOWE', 100, 100), PM('recovery', 'KONGOWE', 100, 100),
    PM('sales', 'MBEZI', 50, 100), PM('collection', 'MBEZI', 100, 100), PM('recovery', 'MBEZI', 100, 100)].map(AT('2026-12-14T07:00:00.000Z'));
  const team_holders = [HELD('KONGOWE', 'manager', 'OLD MANAGER', '2026-01-01', '2026-12-13'), HELD('KONGOWE', 'manager', 'MUSA MANAGER', '2026-12-14', '9999-12-31')];
  const db = () => fakeDb(book({ settings: [bench], performance_records: records, team_holders }));
  const report = await portalApi(db(), FINANCE, 'accommodationReport', {}, NOW);
  const by = Object.fromEntries(report.rows.map(r => [r.name, r]));
  assert.deepEqual([by['OLD MANAGER'].teams, by['OLD MANAGER'].sales, by['OLD MANAGER'].met], ['KONGOWE', 100, true]);
  assert.deepEqual([by['MUSA MANAGER'].teams, by['MUSA MANAGER'].sales, by['MUSA MANAGER'].met], ['MBEZI', 50, false], 'KONGOWE was not his that week');
  const mine = await portalApi(db(), MANAGER, 'accommodationMine', {}, NOW);
  assert.deepEqual([mine.sales, mine.met], [50, false], 'his own tab judges the same teams');
  const running = await portalApi(db(), FINANCE, 'accommodationReport', { weekOf: '2026-12-14' }, NOW);
  assert.ok(running.rows.some(r => r.name === 'MUSA MANAGER' && /KONGOWE/.test(r.teams)), 'the running week is today\'s holders');
});

test('A WEEK THAT IS NOT OVER CANNOT BE MARKED PAID (and a mark can still be taken back)', async () => {
  const db = fakeDb(book({ accommodation_payouts: [{ period_start: '2026-12-14', role: 'GMO', name: 'GRACE GMO', paid_at: '2026-12-15T06:00:00Z', paid_by: 'X' }] }));
  for (const periodStart of ['2026-12-14', '2026-12-21']) await assert.rejects(portalApi(db, FINANCE, 'accommodationMarkPaid', { periodStart, role: 'GMO', name: 'PILI PMO' }, NOW), /not over|bado haijaisha/);
  assert.equal(db._dump('accommodation_payouts').length, 1, 'nothing written');
  assert.equal((await portalApi(db, FINANCE, 'accommodationMarkPaid', { periodStart: '2026-12-14', role: 'GMO', name: 'GRACE GMO', paid: false }, NOW)).paid, false);
  assert.deepEqual(db._dump('accommodation_payouts'), []);
});

/* ---------------- the admin's benchmark card ---------------- */

test('ACCOMMODATIONBENCHGET: every role named, each with its benchmark or null, and whether the row itself can be read', async () => {
  const db = fakeDb(book());
  const r0 = await portalApi(db, ADMIN, 'accommodationBenchGet', {}, NOW);
  assert.equal(r0.source, 'none');
  assert.ok(r0.roles.includes('GMO') && r0.roles.includes('MANAGER') && r0.roles.includes('BIKE OFFICER'));
  assert.equal(r0.bench.GMO, null);

  const bench = JSON.stringify({ GMO: { sales: 100, collection: 95, recovery: 110, amount: 50000 } });
  const db2 = fakeDb(book({ settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: bench }] }));
  const r1 = await portalApi(db2, ADMIN, 'accommodationBenchGet', {}, NOW);
  assert.equal(r1.source, 'saved');
  assert.deepEqual(r1.bench.GMO, { sales: 100, collection: 95, recovery: 110, amount: 50000 });
  assert.equal(r1.bench.MANAGER, null);

  // Finance (accomrep, no Settings) may also read it, to show what is currently enrolled
  assert.equal((await portalApi(db2, FINANCE, 'accommodationBenchGet', {}, NOW)).source, 'saved');
});

test('ACCOMMODATIONBENCHSAVE: saves one role\'s benchmark, touches no other role, and is admin-only -- refused to Finance and a view-only code alike', async () => {
  const db = fakeDb(book());
  const saved = await portalApi(db, ADMIN, 'accommodationBenchSave', { role: 'GMO', bench: { sales: 100, collection: 95, recovery: 110, amount: 50000 } }, NOW);
  assert.deepEqual(saved, { role: 'GMO', bench: { sales: 100, collection: 95, recovery: 110, amount: 50000 }, saved: true, startedAfresh: undefined });
  const row1 = db._dump('settings').find(r => r.key === 'ACCOMMODATION_BENCHMARKS');
  assert.deepEqual(JSON.parse(row1.value), { GMO: { sales: 100, collection: 95, recovery: 110, amount: 50000 } });

  await portalApi(db, ADMIN, 'accommodationBenchSave', { role: 'MANAGER', bench: { sales: 90, collection: 90, recovery: 100, amount: 40000 } }, NOW);
  const row2 = db._dump('settings').find(r => r.key === 'ACCOMMODATION_BENCHMARKS');
  assert.deepEqual(JSON.parse(row2.value).GMO, { sales: 100, collection: 95, recovery: 110, amount: 50000 }, 'the GMO row is untouched by the MANAGER save');

  await assert.rejects(portalApi(fakeDb(book()), FINANCE, 'accommodationBenchSave', { role: 'GMO', bench: { sales: 1, collection: 1, recovery: 1, amount: 1 } }, NOW), /Settings|admin/i);
  await assert.rejects(portalApi(fakeDb(book()), VIEW, 'accommodationBenchSave', { role: 'GMO', bench: { sales: 1, collection: 1, recovery: 1, amount: 1 } }, NOW), /view-only|kuangalia tu/);
});

test('ACCOMMODATIONBENCHSAVE: an invalid bench, or an unknown role, is refused and nothing is written', async () => {
  const db = fakeDb(book());
  await assert.rejects(portalApi(db, ADMIN, 'accommodationBenchSave', { role: 'GMO', bench: { sales: -1, collection: 1, recovery: 1, amount: 1 } }, NOW));
  await assert.rejects(portalApi(db, ADMIN, 'accommodationBenchSave', { role: 'NOT A REAL ROLE', bench: { sales: 1, collection: 1, recovery: 1, amount: 1 } }, NOW), /Chagua wadhifa|Pick a role/);
  assert.equal(db._dump('settings').find(r => r.key === 'ACCOMMODATION_BENCHMARKS'), undefined);
});

test('ACCOMMODATIONBENCHSAVE: a row that cannot be read is said, and not silently started afresh, unless the admin agreed', async () => {
  const db = fakeDb(book({ settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: 'not json at all' }] }));
  await assert.rejects(portalApi(db, ADMIN, 'accommodationBenchSave', { role: 'GMO', bench: { sales: 1, collection: 1, recovery: 1, amount: 1 } }, NOW), /haisomeki|cannot be read/);
  assert.equal(db._dump('settings').find(r => r.key === 'ACCOMMODATION_BENCHMARKS').value, 'not json at all', 'nothing overwritten');
  const saved = await portalApi(db, ADMIN, 'accommodationBenchSave', { role: 'GMO', bench: { sales: 1, collection: 1, recovery: 1, amount: 1 }, overwriteUnreadable: true }, NOW);
  assert.equal(saved.startedAfresh, true);
  assert.deepEqual(JSON.parse(db._dump('settings').find(r => r.key === 'ACCOMMODATION_BENCHMARKS').value), { GMO: { sales: 1, collection: 1, recovery: 1, amount: 1 } });
});

test('ACCOMMODATIONBENCHCLEAR: takes one role off the program; the others, and an unknown role, are untouched', async () => {
  const bench = JSON.stringify({ GMO: { sales: 100, collection: 95, recovery: 110, amount: 50000 }, MANAGER: { sales: 90, collection: 90, recovery: 100, amount: 40000 } });
  const db = fakeDb(book({ settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: bench }] }));
  const cleared = await portalApi(db, ADMIN, 'accommodationBenchClear', { role: 'GMO' }, NOW);
  assert.deepEqual(cleared, { role: 'GMO', bench: null, saved: true });
  const left = JSON.parse(db._dump('settings').find(r => r.key === 'ACCOMMODATION_BENCHMARKS').value);
  assert.equal(left.GMO, undefined);
  assert.deepEqual(left.MANAGER, { sales: 90, collection: 90, recovery: 100, amount: 40000 });
  await assert.rejects(portalApi(fakeDb(book()), FINANCE, 'accommodationBenchClear', { role: 'GMO' }, NOW), /Settings|admin/i);
});

/* ---------------- the door, the audit, the registry ---------------- */

test('THE DOOR: all six functions are registered, and the three that write are audited -- a view-only code can try every one of them and change nothing', () => {
  for (const fn of ['accommodationMine', 'accommodationReport', 'accommodationMarkPaid', 'accommodationBenchGet', 'accommodationBenchSave', 'accommodationBenchClear']) {
    assert.ok(PORTAL_FUNCTIONS.includes(fn), fn + ' is registered');
  }
  for (const fn of ['accommodationMarkPaid', 'accommodationBenchSave', 'accommodationBenchClear']) {
    assert.ok(AUDITED.has(fn), fn + ' writes and must be in AUDITED');
  }
  for (const fn of ['accommodationMine', 'accommodationReport', 'accommodationBenchGet']) {
    assert.ok(!AUDITED.has(fn), fn + ' is a read and must not be in AUDITED');
  }
});

test('AN UNKNOWN NAME IS REFUSED, NEVER DISPATCHED, THE SAME DOOR EVERY FUNCTION PASSES THROUGH', async () => {
  const db = fakeDb(book());
  await assert.rejects(portalApi(db, ADMIN, 'accommodationDoesNotExist', {}, NOW), /Unknown portal function/);
});

/* ---------------- early collection (handbook Part 355) ---------------- */
/* "add early col col before collection please - i need it there and setup its minimum too" -- the owner, 29 Dec 2026 */
const MONDAY = i => '2026-12-' + String(7 + i).padStart(2, '0');       // the week 7-11 Dec, Monday to Friday
const ES = (team, ref, status, amount, day = 0) => ({ snapshot_type: 'initial', snapshot_date: MONDAY(day), team, ref, payment_expected: amount, arrears: status === 'PAID' ? 0 : amount, todays_status: status,
  upload_batch: 'e' + day, created_at: MONDAY(day) + 'T04:00:00Z' });
const allMet = (team) => [PM('sales', team, 120, 100), PM('collection', team, 96, 100), PM('recovery', team, 115, 100)];
const BENCH_EARLY = early => JSON.stringify({ GMO: { sales: 100, collection: 95, recovery: 110, amount: 50000, ...(early == null ? {} : { early }) } });

test('EARLY COL is an optional minimum: a blank or unreadable one is not judged and costs the benchmark nothing', () => {
  const read = v => A.accomBenchRolesOf(JSON.stringify({ GMO: { sales: 100, collection: 95, recovery: 110, amount: 50000, ...v } })).GMO;
  assert.equal(read({ early: 90 }).early, 90);
  for (const v of [{}, { early: '' }, { early: null }, { early: 'x' }, { early: 9999 }]) assert.deepEqual(read(v), { sales: 100, collection: 95, recovery: 110, amount: 50000 }, JSON.stringify(v));
  assert.equal(A.accomBenchRolesOf(A.accomBenchRolesText({ GMO: read({ early: 90 }) })).GMO.early, 90, 'saved and read back');
  assert.ok(!A.accomBenchRolesText({ GMO: read({}) }).includes('early'), 'no early in the row where none is set');
  assert.deepEqual(A.accomBenchCheck({ sales: 1, collection: 2, recovery: 3, amount: 4, early: '' }).bench, { sales: 1, collection: 2, recovery: 3, amount: 4 });
  assert.equal(A.accomBenchCheck({ sales: 1, collection: 2, recovery: 3, amount: 4, early: '80' }).bench.early, 80);
  assert.match(A.accomBenchCheck({ sales: 1, collection: 2, recovery: 3, amount: 4, early: 'abc' }).why, /Early Collection must be a number from 0 to 500/);
});

test('ACCOMMET judges early only where a minimum is set, and a missing figure is never a pass', () => {
  const perf = { sales: 120, collection: 96, recovery: 115 };
  const no = { sales: 100, collection: 95, recovery: 110, amount: 1 }, with_ = { ...no, early: 90 };
  assert.deepEqual(A.accomMet({ ...perf, early: 10 }, no), { met: true, per: { sales: true, collection: true, recovery: true } }, 'no minimum: early plays no part');
  assert.equal(A.accomMet({ ...perf, early: 89.9 }, with_).met, false);
  assert.equal(A.accomMet({ ...perf, early: 90 }, with_).met, true);
  assert.equal(A.accomMet({ ...perf, early: null }, with_).met, null, 'not measured: not a pass');
  assert.equal(A.accomMet(perf, with_).per.early, null);
});

test('THE LIST AND THE CARD carry Early Col from the week\'s initial sheets, the ratio of the sums, and a minimum can hold a week back', async () => {
  const sheets = [ES('KONGOWE', 'E1', 'PAID', 900), ES('KONGOWE', 'E2', 'UNPAID', 100), ES('MBEZI', 'E3', 'PAID', 300, 1), ES('MBEZI', 'E4', 'UNPAID', 300, 1)];      // 1200 of 1600 = 75%
  const mk = early => fakeDb(book({ settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: BENCH_EARLY(early) }], performance_records: [...allMet('KONGOWE'), ...allMet('MBEZI')], repayment_snapshots: sheets }));
  for (const [early, met] of [[null, true], [70, true], [80, false]]) {
    const report = await portalApi(mk(early), FINANCE, 'accommodationReport', {}, NOW);
    const row = report.rows.find(r => r.name === 'GRACE GMO');
    assert.equal(row.early, 75, 'minimum ' + early);
    assert.equal(row.met, met, 'minimum ' + early);
    assert.equal(row.per.early, early == null ? undefined : met);
    const mine = await portalApi(mk(early), GMO, 'accommodationMine', {}, NOW);
    assert.equal(mine.early, row.early, 'the leader\'s own card and Finance\'s list agree');
    assert.equal(mine.met, row.met);
    assert.equal(mine.bench.early, early == null ? undefined : early);
  }
});

test('A TEAM WITH NO EARLY SHEET reads not measured where a minimum is set, and one that is not asked of costs nothing', async () => {
  const db = fakeDb(book({ settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: BENCH_EARLY(50) }], performance_records: [...allMet('KONGOWE'), ...allMet('MBEZI')] }));
  const report = await portalApi(db, FINANCE, 'accommodationReport', {}, NOW);
  const row = report.rows.find(r => r.name === 'GRACE GMO');
  assert.equal(row.early, null);
  assert.equal(row.met, null, 'never a pass on a figure nobody measured');
});

test('THE ADMIN SAVES THE EARLY MINIMUM from the card, and takes it away again with a blank box', async () => {
  const db = fakeDb(book());
  const save = bench => portalApi(db, ADMIN, 'accommodationBenchSave', { role: 'GMO', bench }, NOW);
  assert.equal((await save({ sales: 100, collection: 95, recovery: 110, amount: 50000, early: '85' })).bench.early, 85);
  assert.equal((await portalApi(db, ADMIN, 'accommodationBenchGet', {}, NOW)).bench.GMO.early, 85);
  assert.equal((await save({ sales: 100, collection: 95, recovery: 110, amount: 50000, early: '' })).bench.early, undefined);
  assert.equal((await portalApi(db, ADMIN, 'accommodationBenchGet', {}, NOW)).bench.GMO.early, undefined);
});

/* "at grand total should show average performances of sales, col and rec" -- the owner, 29 Dec 2026: the page's own total row, run as itself */
test('THE TOTAL ROW averages the percentages over the rows that were measured, and says so with ~', () => {
  const APP = fs.readFileSync(new URL('../public/app.html', import.meta.url), 'utf8');
  const from = APP.indexOf('var PCT_FROM = {'), to = APP.indexOf('/** Every board is its own card with its OWN Excel and JPG buttons');
  const allNull = (APP.match(/function allNull_\([^)]*\)\{[\s\S]*?\n\}/) || [])[0];
  const autoTotals = new Function('function targetOf_(){ return null; }\n' + allNull + '\n' + APP.slice(from, to) + '\nreturn autoTotals;')();
  const MOD = fs.readFileSync(new URL('../public/mod/accom.js', import.meta.url), 'utf8');
  const lift = name => (MOD.match(new RegExp('\\nfunction ' + name + '\\([^)]*\\)\\{[\\s\\S]*?\\n\\}|\\nfunction ' + name + '\\([^\\n]*\\}')) || [])[0];
  const { accomPct_, accomAvg_ } = new Function(lift('accomPct_') + lift('accomAvg_') + '\nreturn { accomPct_: accomPct_, accomAvg_: accomAvg_ };')();
  const pc = k => ({ key: k, label: k, kind: 'num', total: accomAvg_, get: r => accomPct_(r[k]) });
  const rows = [{ name: 'a', sales: 100, early: 80, amount: 10 }, { name: 'b', sales: 50, early: null, amount: 5 }, { name: 'c', sales: null, early: null, amount: 1 }];
  const t = autoTotals(rows, [{ key: 'name', label: 'n', kind: 'text' }, pc('sales'), pc('early'), pc('recovery'), { key: 'amount', label: 'a', kind: 'money' }]);
  assert.equal(t.sales, '~75.0', 'the two measured: (100 + 50) / 2');
  assert.equal(t.early, '~80.0', 'the one measured, never averaged with a nought');
  assert.equal(t.recovery, undefined, 'nobody measured: the cell stays blank');
  assert.equal(t.amount, 16, 'money is still added');
  assert.equal(pc('sales').get(t), '~75.0', 'and the column draws its own total as it arrives');
});

/* ---------------- more roles: PMO Collection and Legal (handbook Part 366; the owner, 29 Dec 2026: "I need more roles at Accommodation benchmark") ---------------- */
test('PMO COLLECTION AND LEGAL are on the benchmark card, listed once they have a benchmark, and see their own week: the officer the access codes name on the team', async () => {
  const b = { sales: 80, collection: 80, recovery: 80, amount: 30000 };
  const db = fakeDb(book({
    settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: JSON.stringify({ 'PMO COLLECTION': b, LEGAL: { ...b, amount: 20000 } }) }],
    access_codes: [{ code: 'PC', name: 'PETER COLLECTOR', role: 'PMO COLLECTION', teams: ['KONGOWE'] }, { code: 'LW', name: 'LAILA LAWYER', role: 'LEGAL', teams: ['MBEZI'] }],
    performance_records: ['KONGOWE', 'MBEZI'].flatMap(t => [PM('sales', t, 90, 100), PM('collection', t, 90, 100), PM('recovery', t, 90, 100)]),
  }));
  const card = await portalApi(db, ADMIN, 'accommodationBenchGet', {}, NOW);
  assert.deepEqual(card.roles.slice(-3), ['PMO COLLECTION', 'LEGAL', 'FIELD OFFICER']);
  const r = await portalApi(db, FINANCE, 'accommodationReport', {}, NOW);
  assert.deepEqual(r.rows.map(x => [x.role, x.name, x.teams, x.met, x.amount]).sort(),
    [['LEGAL', 'LAILA LAWYER', 'MBEZI', true, 20000], ['PMO COLLECTION', 'PETER COLLECTOR', 'KONGOWE', true, 30000]]);
  const mine = user => portalApi(db, { tabs: ['accom'], ...user }, 'accommodationMine', {}, NOW);
  const peter = await mine({ code: 'PC', name: 'PETER COLLECTOR', role: 'PMO COLLECTION', teams: ['KONGOWE'] });
  const laila = await mine({ code: 'LW', name: 'LAILA LAWYER', role: 'LEGAL', teams: ['MBEZI'] });
  assert.deepEqual([peter.enrolled, peter.role, peter.met], [true, 'PMO COLLECTION', true]);
  assert.deepEqual([laila.enrolled, laila.role, laila.met], [true, 'LEGAL', true]);
});

test('A PAST WEEK IS ITS PMO COLLECTION OFFICER\'S THEN, and no PMO Collection officer is held back by the onboarding letter, which that list never asks of them', async () => {
  const held = (name, from, to) => ({ team: 'KONGOWE', role: 'collection', name, from_date: from, to_date: to, source: 'app' });
  const later = Date.parse('2026-12-30T09:00:00Z'), week = '2026-12-21';          // a new holder since 14 Dec would be "blocked" by now, if the letter were asked
  const db = fakeDb(book({
    settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: JSON.stringify({ 'PMO COLLECTION': { sales: 80, collection: 80, recovery: 80, amount: 30000 } }) }],
    access_codes: [{ code: 'NW', name: 'NURU NEWCOMER', role: 'PMO COLLECTION', teams: ['KONGOWE'] }],
    team_holders: [held('COLETHA PMO', '2026-12-14', '2026-12-27'), held('NURU NEWCOMER', '2026-12-28', '9999-12-31')],
    leader_onboarding: [],
    performance_records: [PM('sales', 'KONGOWE', 90, 100, week), PM('collection', 'KONGOWE', 90, 100, week), PM('recovery', 'KONGOWE', 90, 100, week)],
  }));
  const r = await portalApi(db, FINANCE, 'accommodationReport', {}, later);
  assert.equal(r.weekOf, week);
  assert.deepEqual(r.rows.map(x => [x.name, x.met, x.onboarding.state]), [['COLETHA PMO', true, 'exempt']]);
});

/* ---------------- the roles that are no column of Teams & Staff (handbook Part 367; the owner, 29 Dec 2026: "as i see the roles at stars bonus benchmarks ni need them at accomodation too") ---------------- */
test('FIELD OFFICERS AND THE OTHER ROLES WITH NO COLUMN OF TEAMS & STAFF are on the benchmark card and judged person by person on the team their phone is registered to', async () => {
  const b = { sales: 80, collection: 80, recovery: 80, amount: 10000 };
  const phone = (name, team, over = {}) => ({ user_id: 'U' + name + team + (over.staff_id || ''), name, team, role: 'FIELD OFFICER', is_leader: false, leader_teams: null, active: true, staff_id: null,
    registered_at: '2026-11-02T06:00:00.000Z', last_sync: '2026-12-09T06:00:00.000Z', ...over });
  const db = fakeDb(book({
    settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: JSON.stringify({ 'FIELD OFFICER': b }) }],
    call_users: [
      phone('ASHA OFFICER', 'KONGOWE'),
      phone('ASHA OFFICER', 'MBEZI', { user_id: 'Uold', last_sync: '2026-11-20T06:00:00.000Z' }),     // her old phone: the freshest one says her team
      phone('BEN OFFICER', 'MBEZI', { role: 'OFFICER' }),
      phone('JUMA OFFICER', 'KONGOWE', { staff_id: 'A1' }),
      phone('JUMA OFFICER', 'MBEZI', { staff_id: 'B2' }),
      phone('OFF OFFICER', 'KONGOWE', { active: false }),
      phone('GONE OFFICER', 'KONGOWE', { last_sync: '2026-12-01T06:00:00.000Z' }),                   // nothing sent since that week began
      phone('NEW OFFICER', 'KONGOWE', { registered_at: '2026-12-15T06:00:00.000Z', last_sync: '2026-12-15T07:00:00.000Z' }),
      phone('HOMELESS OFFICER', null),
      phone('GRACE GMO', 'KONGOWE'),                                                               // Teams & Staff names her: judged there
      phone('(unknown)', 'KONGOWE'),
      phone('DATA PERSON', 'KONGOWE', { role: 'PMO-DATA' }),
      phone('OPS PERSON', 'KONGOWE', { role: 'OPERATIONS MANAGER' }),                               // a column of the sheet by another name: not a role of its own
    ],
    performance_records: [PM('sales', 'KONGOWE', 90, 100), PM('collection', 'KONGOWE', 90, 100), PM('recovery', 'KONGOWE', 90, 100),
      PM('sales', 'MBEZI', 50, 100), PM('collection', 'MBEZI', 50, 100), PM('recovery', 'MBEZI', 50, 100)],
  }));
  const card = await portalApi(db, ADMIN, 'accommodationBenchGet', {}, NOW);
  assert.deepEqual(card.roles.slice(-2), ['FIELD OFFICER', 'PMO-DATA']);
  assert.deepEqual(card.phoneRoles, ['FIELD OFFICER', 'PMO-DATA']);
  const r = await portalApi(db, FINANCE, 'accommodationReport', {}, NOW);
  assert.equal(r.accomOpen, true);
  assert.deepEqual(r.rows.map(x => [x.role, x.name, x.teams, x.met, x.amount]), [
    ['FIELD OFFICER', 'ASHA OFFICER', 'KONGOWE', true, 10000],
    ['FIELD OFFICER', 'BEN OFFICER', 'MBEZI', false, 10000],
    ['FIELD OFFICER', 'JUMA OFFICER (KONGOWE)', 'KONGOWE', true, 10000],
    ['FIELD OFFICER', 'JUMA OFFICER (MBEZI)', 'MBEZI', false, 10000],
  ]);
  assert.ok(r.rows.every(x => x.onboarding.state === 'exempt'), 'no appointment letter is asked of them');
  // the officer's own tab, signed in with the team code and their staff ID, reads the same verdict
  const officer = { code: 'KON 1', name: 'KONGOWE · F.O', role: 'FIELD OFFICER', teams: ['KONGOWE'], teamCode: true, person: { id: 'S1', name: 'ASHA OFFICER' }, tabs: ['accom'] };
  const mine = await portalApi(db, officer, 'accommodationMine', {}, NOW);
  assert.deepEqual([mine.enrolled, mine.role, mine.met, mine.teams, mine.sales], [true, 'FIELD OFFICER', true, ['KONGOWE'], 90]);
  // a role with no benchmark is not enrolled; a role the card does not offer is refused
  assert.equal((await portalApi(db, { ...officer, role: 'PMO-DATA' }, 'accommodationMine', {}, NOW)).enrolled, false);
  await assert.rejects(portalApi(db, ADMIN, 'accommodationBenchSave', { role: 'OPERATIONS MANAGER', bench: b }, NOW), /Pick a role from the list/);
  await portalApi(db, ADMIN, 'accommodationBenchSave', { role: 'PMO-DATA', bench: b }, NOW);
  const two = await portalApi(db, FINANCE, 'accommodationReport', {}, NOW);
  assert.deepEqual(two.rows.filter(x => x.role === 'PMO-DATA').map(x => [x.name, x.met]), [['DATA PERSON', true]]);
  // marked paid, it reads paid: the mark is kept by week, role and name like everybody's
  await portalApi(db, FINANCE, 'accommodationMarkPaid', { periodStart: r.weekOf, role: 'FIELD OFFICER', name: 'ASHA OFFICER' }, NOW);
  const paid = await portalApi(db, FINANCE, 'accommodationReport', {}, NOW);
  assert.deepEqual(paid.rows.filter(x => x.paid).map(x => x.name), ['ASHA OFFICER']);
});

test('A LOCKED WEEK OF A PHONE ROLE shows each person their own row, and a person who was not on it is told so, never shown a team mate\'s', async () => {
  const b = { sales: 80, collection: 80, recovery: 80, amount: 10000 };
  const phone = (name, over = {}) => ({ user_id: 'U' + name, name, team: 'KONGOWE', role: 'FIELD OFFICER', is_leader: false, leader_teams: null, active: true, staff_id: null,
    registered_at: '2026-11-02T06:00:00.000Z', last_sync: '2026-12-14T06:00:00.000Z', ...over });
  const { lockDueWeeks } = await import('../api/_lib/portal-core.js');
  const db = fakeDb(book({
    settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: JSON.stringify({ 'FIELD OFFICER': b }) }, { key: 'ACCOM_LOCK_FROM', value: LAST_WEEK }],
    call_users: [phone('ASHA OFFICER'), phone('LATE OFFICER', { registered_at: '2026-12-15T06:00:00.000Z' })], bonus_weeks: [],
    performance_records: [PM('sales', 'KONGOWE', 90, 100), PM('collection', 'KONGOWE', 90, 100), PM('recovery', 'KONGOWE', 90, 100)],
  }));
  assert.ok((await lockDueWeeks(db, NOW)).locked.includes(LAST_WEEK + ' accom'));
  const mine = name => portalApi(db, { code: 'KON 1', name: 'KONGOWE · F.O', role: 'FIELD OFFICER', teams: ['KONGOWE'], teamCode: true, person: { id: 'S', name }, tabs: ['accom'] }, 'accommodationMine', {}, NOW);
  const asha = await mine('ASHA OFFICER');
  assert.deepEqual([asha.locked, asha.met, asha.lockedOut === true], [true, true, false]);
  const late = await mine('LATE OFFICER');
  assert.deepEqual([late.locked, late.met, late.lockedOut], [true, null, true]);
});
