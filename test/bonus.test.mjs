/* THE WEEKLY BONUS, THE SERVER (handbook Part 322). The owner, 24 Dec 2026:
     "First of all each week must have its own report" ... "only field roles are okay on amounts - decline half the point earning of office roles of PMO 3 units - so set a table which is amounts earning by role"
     ... "those pmo points setup decline half the amounts per points"
     ... "at both views there is still the export weekly bonus report (that combines both and provides of earners only - this has fewer data just the people roles places sales, col, rec, - their bonus amount,
      points (with a coulmn or two if from calls and from evrything else) - their bonus amounts then total bonus earned)"
   What is held: bonusReport is the two reports' own rows side by side, one row a person, earners only, and nothing about who earns is worked out a second time; the amounts-by-role table is the two rules that pay;
   the PMO office roles (Early Collection, PMO Collection, Recovery) get half the money of the general ladder and no field role does. Every name below is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi, PORTAL_FUNCTIONS } = await import('../api/_lib/portal-core.js');
const P = await import('../api/_lib/points.js');

const NOW = Date.parse('2026-12-16T09:00:00Z');       // a Wednesday: the last full week is 7-13 Dec
const WEEK = '2026-12-07';
const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings'], allTabs: true };
const FINANCE = { code: 'FIN', name: 'THE FINANCE MANAGER', role: 'MANAGEMENT', teams: null, tabs: ['accomrep'] };
const POINTS_ONLY = { code: 'PT', name: 'THE POINTS CLERK', role: 'MANAGEMENT', teams: null, tabs: ['pointsrep'] };
const NOBODY = { code: 'NO', name: 'A BYSTANDER', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: [] };

const T = (team, o = {}) => ({ team, zone: 'DAR EAST', team_code: team.slice(0, 3) + ' 1', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, ...o });
const PM = (metric, name, value, basis = 100, week = WEEK) => ({ period: 'week', period_start: week, metric, scope: 'team', name, value, basis, pct: null, recorded_at: '2026-12-14T07:00:00.000Z' });
const ER = (status, amount, n) => ({ snapshot_type: 'initial', snapshot_date: WEEK, team: 'KONGOWE', ref: 'E' + n, payment_expected: amount, arrears: status === 'PAID' ? 0 : amount, todays_status: status, upload_batch: 'e1', created_at: WEEK + 'T04:00:00Z' });
const BR = (name, team, o = {}) => ({ name, team, dials: 10, calls: 5, duration: 600, otherDuration: 0, portfolio: 8, nonPortfolio: 2, connected: 5, customers: 5, pfDials: 9, pfCalls: 5, ...o });
const BENCH = { GMO: { sales: 90, collection: 90, recovery: 90, amount: 50000 }, MANAGER: { sales: 90, collection: 90, recovery: 90, amount: 40000 } };
const GENERAL = [
  { level: 'BRONZE', min: 50, bonus: 5000 }, { level: 'SILVER', min: 100, bonus: 9000 }, { level: 'GOLD', min: 200, bonus: 12000 },
  { level: 'TITANIUM', min: 250, bonus: 20000 }, { level: 'PREMIUM', min: 500, word: 'Legend' },
];
const good = team => [PM('sales', team, 90), PM('collection', team, 90), PM('recovery', team, 90)];
const book = (over = {}) => ({
  settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: JSON.stringify(BENCH) }],
  accommodation_payouts: [], points_payouts: [], points_call_weeks: [],
  teams: [T('KONGOWE', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER', expected: 'HAWA EXPECTED' }), T('MBEZI', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' }), T('TEGETA', { manager: 'PILI MANAGER' })],
  access_codes: [], staff_registry: [], audit_log: [], checklist_entries: [], followup_photos: [],
  // the early-collection sheet of the week: KONGOWE collected 90% of it (an early collection officer's points come from this and nothing else: handbook Part 354)
  repayment_snapshots: [ER('PAID', 900, 1), ER('UNPAID', 100, 2)],
  performance_records: [...good('KONGOWE'), ...good('MBEZI'), PM('sales', 'TEGETA', 200)],
  call_users: [{ name: 'ASHA OFFICER', role: 'FIELD OFFICER' }, { name: 'BAKARI OFFICER', role: 'FIELD OFFICER' }],
  ...over,
});
const BOARD = [BR('GRACE GMO', 'KONGOWE', { pfCalls: 12 }), BR('ASHA OFFICER', 'KONGOWE', { pfCalls: 60, pfDials: 70, duration: 1200 }), BR('BAKARI OFFICER', 'MBEZI', { pfCalls: 0, pfDials: 6, duration: 30 })];
const mkdb = (over) => fakeDb(book(over), { rpc: { call_board_rollup: () => ({ w: BOARD, t: [], min: 5, pf: true }) } });
const saveLadder = (db, levels = GENERAL, role = '*') => portalApi(db, ADMIN, 'pointsConfigSave', { what: 'ladder', role, levels }, NOW);
const byName = r => Object.fromEntries(r.rows.map(x => [x.name, x]));

/* ---------------- the PMO office roles ---------------- */

test('THE PMO OFFICE ROLES are Early Collection, PMO Collection and Recovery; no field role is, and a role that is neither keeps the whole amount', () => {
  for (const r of ['EXPECTED OFFICER', 'EARLY COLLECTION', 'PMO EARLY', 'PMO COLLECTION', 'pmo collector', 'RECOVERY OFFICER', 'COLLECTION']) assert.equal(P.pointsPmoOffice(r), true, r);
  for (const r of ['GMO', 'OPM', 'MANAGER', 'CREDIT ANALYST', 'BIKE OFFICER', 'LEGAL', 'LEGAL RECOVERY OFFICER', 'FIELD OFFICER', 'FIELD COLLECTOR', 'PMO', '', null]) assert.equal(P.pointsPmoOffice(r), false, String(r));
});

test('HALF THE MONEY, THE SAME POINTS: the general ladder is halved for an office role that has none of its own, a role\'s own ladder is paid as typed, and nothing else moves', () => {
  const ladders = { '*': GENERAL, 'RECOVERY OFFICER': [{ level: 'BRONZE', min: 50, bonus: 7001 }] };
  const half = P.pointsLadderFor(ladders, 'expected officer');
  assert.equal(half.source, P.POINTS_HALF);
  assert.deepEqual(half.levels.map(l => [l.level, l.min, l.bonus, l.word]), [['BRONZE', 50, 2500, undefined], ['SILVER', 100, 4500, undefined], ['GOLD', 200, 6000, undefined], ['TITANIUM', 250, 10000, undefined], ['PREMIUM', 500, undefined, 'Legend']]);
  assert.deepEqual(P.pointsLadderFor(ladders, 'RECOVERY OFFICER'), { levels: ladders['RECOVERY OFFICER'], source: 'RECOVERY OFFICER' }, 'its own ladder, as typed');
  assert.deepEqual(P.pointsLadderFor(ladders, 'BIKE OFFICER'), { levels: GENERAL, source: '*' });
  assert.equal(GENERAL[0].bonus, 5000, 'the general ladder itself is not changed by reading it');
});

/* ---------------- what each role can earn ---------------- */

test('THE AMOUNTS-BY-ROLE TABLE is the two rules that pay: the role\'s accommodation, and the money at each level, half for the PMO office roles', async () => {
  const db = mkdb();
  await saveLadder(db);
  await saveLadder(db, [{ level: 'BRONZE', min: 40, bonus: 3000 }], 'FIELD OFFICER');
  const r = await portalApi(db, FINANCE, 'bonusReport', {}, NOW);
  const t = Object.fromEntries(r.amounts.map(a => [a.role, a]));
  assert.deepEqual(t.GMO.accommodation, BENCH.GMO);
  assert.deepEqual(t.MANAGER.accommodation, BENCH.MANAGER);
  assert.equal(t['EXPECTED OFFICER'].accommodation, null, 'a role with no benchmark has no accommodation');
  assert.deepEqual([t.GMO.half, t['EXPECTED OFFICER'].half, t['PMO COLLECTION'].half, t['RECOVERY OFFICER'].half, t['CREDIT ANALYST'].half, t.LEGAL.half], [false, true, true, true, false, false]);
  assert.deepEqual(t.GMO.levels.map(l => l.bonus), [5000, 9000, 12000, 20000, null]);
  assert.deepEqual(t['EXPECTED OFFICER'].levels.map(l => l.bonus), [2500, 4500, 6000, 10000, null]);
  assert.deepEqual([t['FIELD OFFICER'].half, t['FIELD OFFICER'].own, t['FIELD OFFICER'].levels.map(l => [l.min, l.bonus])], [false, true, [[40, 3000]]], 'a role with its own ladder reads its own');
  assert.deepEqual([t.GMO.own, t['EXPECTED OFFICER'].own], [false, false], 'the general ladder, whole or halved, is nobody\'s own');
  for (const role of P.POINTS_ROLE_ORDER) assert.ok(t[role], role + ' is in the table');
});

/* ---------------- the earners ---------------- */

test('THE EARNERS, ONE ROW A PERSON: the two reports\' own rows added together, largest first, and only those who earned money or the word', async () => {
  const db = mkdb();
  await saveLadder(db);
  const r = await portalApi(db, FINANCE, 'bonusReport', {}, NOW);
  assert.deepEqual([r.weekOf, r.weekEnd, r.current, r.future], [WEEK, '2026-12-13', false, false]);
  assert.deepEqual(r.rows.map(x => x.name), ['GRACE GMO', 'MUSA MANAGER', 'PILI MANAGER', 'ASHA OFFICER', 'HAWA EXPECTED'], 'BAKARI earned nothing and is not listed');
  const n = byName(r);
  const g = n['GRACE GMO'];
  assert.deepEqual([g.role, g.place, g.sales, g.collection, g.recovery, g.accomAmount, g.pointsCalls, g.pointsOther, g.pointsAmount, g.word, g.total, g.paidState],
    ['GMO', 'KONGOWE, MBEZI', 90, 90, 90, 50000, 12, 270, 20000, null, 70000, 'no']);
  assert.deepEqual([n['MUSA MANAGER'].accomAmount, n['MUSA MANAGER'].pointsAmount, n['MUSA MANAGER'].total], [40000, 20000, 60000]);
  assert.deepEqual([n['HAWA EXPECTED'].accomAmount, n['HAWA EXPECTED'].pointsAmount, n['HAWA EXPECTED'].total], [0, 2500, 2500], 'an early collection officer: 90% of the early sheet and nothing else (BRONZE, half the money of an office role); no accommodation without a benchmark');
  assert.deepEqual([n['PILI MANAGER'].accomAmount, n['PILI MANAGER'].pointsAmount], [0, 9000], 'sales only: not the accommodation, a SILVER by points');
  assert.deepEqual([n['ASHA OFFICER'].pointsCalls, n['ASHA OFFICER'].pointsOther, n['ASHA OFFICER'].pointsAmount, n['ASHA OFFICER'].sales], [60, null, 5000, null], 'calls only');
  assert.deepEqual(r.kpis, { earners: 5, accommodation: 90000, points: 56500, total: 146500, paid: 0, unpaid: 146500 });
  assert.equal(r.payoutsReady, true);
  assert.ok(r.amounts.length >= P.POINTS_ROLE_ORDER.length);
});

test('PAID IS PAID, IN PARTS AND IN WHOLE: an accommodation marked paid reads part, both read paid, and what was recorded when points were paid is what is shown', async () => {
  // accommodation locks only from the Monday the owner names (handbook Part 367): here it has been named, so "Lock again" has something to lock
  const db = mkdb({ settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: JSON.stringify(BENCH) }, { key: 'ACCOM_LOCK_FROM', value: '2026-11-30' }] });
  await saveLadder(db);
  await portalApi(db, FINANCE, 'accommodationMarkPaid', { periodStart: WEEK, role: 'GMO', name: 'GRACE GMO' }, NOW);
  let r = await portalApi(db, FINANCE, 'bonusReport', {}, NOW);
  assert.equal(byName(r)['GRACE GMO'].paidState, 'part');
  assert.deepEqual([r.kpis.paid, r.kpis.unpaid], [0, 96500]);
  await portalApi(db, FINANCE, 'pointsMarkPaid', { weekOf: WEEK, role: 'GMO', name: 'GRACE GMO' }, NOW);
  r = await portalApi(db, FINANCE, 'bonusReport', {}, NOW);
  assert.equal(byName(r)['GRACE GMO'].paidState, 'paid');
  assert.deepEqual([r.kpis.paid, r.kpis.unpaid], [1, 76500]);
  await saveLadder(db, GENERAL.map(l => ({ ...l, bonus: l.bonus == null ? undefined : l.bonus * 3 })));
  r = await portalApi(db, FINANCE, 'bonusReport', {}, NOW);
  assert.equal(byName(r)['GRACE GMO'].pointsAmount, 20000, 'the figure recorded when paid, not what the ladder says now');
  assert.equal(byName(r)['MUSA MANAGER'].pointsAmount, 60000, 'the points are open (handbook Part 365): an unpaid one follows the levels of today at once');
  assert.equal(byName(r)['ASHA OFFICER'].pointsAmount, 15000);
  // "Lock again" locks the accommodation only, and what was paid still reads as it was paid
  await portalApi(db, ADMIN, 'bonusLockAgain', { weekOf: WEEK }, NOW);
  r = await portalApi(db, FINANCE, 'bonusReport', {}, NOW);
  assert.equal(byName(r)['GRACE GMO'].pointsAmount, 20000);
  assert.equal(byName(r)['MUSA MANAGER'].pointsAmount, 60000);
});

test('EVERY WEEK HAS ITS OWN LIST: another week is its own rows, and a week that has not begun is empty', async () => {
  const db = mkdb({ performance_records: [...good('KONGOWE'), ...good('MBEZI')].concat([PM('sales', 'TEGETA', 50, 100, '2026-11-30')]) });
  await saveLadder(db);
  const older = await portalApi(db, FINANCE, 'bonusReport', { weekOf: '2026-12-01' }, NOW);
  assert.equal(older.weekOf, '2026-11-30');
  assert.ok(!older.rows.some(x => x.name === 'GRACE GMO'), 'nothing of the last week is carried into an older one');
  const ahead = await portalApi(db, FINANCE, 'bonusReport', { weekOf: '2026-12-28' }, NOW);
  assert.deepEqual([ahead.future, ahead.rows.length, ahead.kpis.total], [true, 0, 0]);
});

test('EITHER TICK OPENS IT, NOBODY ELSE DOES, and the three are one of the portal\'s functions', async () => {
  assert.ok(PORTAL_FUNCTIONS.includes('bonusReport'));
  const db = mkdb();
  await portalApi(db, FINANCE, 'bonusReport', {}, NOW);
  await portalApi(db, POINTS_ONLY, 'bonusReport', {}, NOW);
  await assert.rejects(portalApi(db, NOBODY, 'bonusReport', {}, NOW), /not open to your role|Ukurasa huu/);
  // each of the two reports and their marks is open to either tick too (the settings saves stay the admin's)
  for (const [user, fn, args] of [[FINANCE, 'pointsReport', {}], [POINTS_ONLY, 'accommodationReport', {}], [POINTS_ONLY, 'accommodationBenchGet', {}]]) await portalApi(db, user, fn, args, NOW);
  await assert.rejects(portalApi(db, POINTS_ONLY, 'accommodationBenchSave', { role: 'GMO', sales: 1, collection: 1, recovery: 1, amount: 1 }, NOW), /not open to your role|Ukurasa huu/);
});
