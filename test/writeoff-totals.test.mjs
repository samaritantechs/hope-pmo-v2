/* WRITTEN-OFF CUSTOMERS LEFT OUT OF A TEAM'S ARREARS (handbook Part 176) --

     "Already written off customer's arreas shouldn't count to total arreas of a team like a team has 100m total def of 40 customers and 3 have 2m, so total arrea of the team
      should count 98m. and when that 2m Is paid, so as to acknowledge sfaff effort ..."                                                  -- the owner, 29 Nov 2026

   db/RUN-ME-095 (writeoff_cells) says what the confirmed write-off customers owe on each day's current deck, per team; api/_lib/adjustments.js reads it with the Iliyonasia register and
   takes it off the team's totals in the two folds the register already goes through (withAdjDef_ and standingWithAdj), THE SAME AMOUNT OFF BOTH BOOKS, so recovery does not move.
   The SQL is held to the rule (test/writeoff-model.mjs) by tools/db-checks/writeoff-cells.mjs on a PostgreSQL; this file holds what is built on it: the folds, the read's manners
   (scope, memory, time limit, a function that is missing or fails), the dashboard that uses it, and the places that must never read it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const { fakeDb } = await import('./fake-db.mjs');
const { SNAPSHOT_TOTALS_RPC, WRITEOFF_CELLS_RPC, UPLOAD_STATUS_RPC, EXPDF_RECOVERY_RPC } = await import('./snapshot-totals-rpc.mjs');
const A = await import('../api/_lib/adjustments.js');
const { standingWithAdj } = await import('../api/_lib/snapshot-totals.js');
const { buildDashboard } = await import('../api/_lib/dashboard-core.js');
const { portalApi } = await import('../api/_lib/portal-core.js');

const DAY = '2026-11-27', NOW = Date.parse(DAY + 'T09:00:00Z');             // Friday, noon in East Africa
const ALL = { code: 'a', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: [] };
const ONLY_X = { code: 'x', name: 'X', role: 'GMO', teams: ['OTHERTEAM'], tabs: [] };

/** The owner's team: 40 customers, 100,000,000 on the evening's deck; three of them (W1, W2, W3) are the 2,000,000. In the morning the three owed 400,000 more (they paid it
    during the day) and one of the others (X0) owed 100,000 more. */
function theTeam({ confirm = ['W1', 'W2', 'W3'], proposed = [] } = {}) {
  const rows = [];
  const mk = (ref, type, arrears, extra = {}) => rows.push({ ref, team: 'KONGOWE', arrears, snapshot_type: type, weekday: 'FRI', snapshot_date: DAY,
    upload_batch: 'b-' + type, created_at: DAY + (type === 'initial' ? 'T05:00:00Z' : 'T17:00:00Z'), ...extra });
  const evening = { W1: 1000000, W2: 600000, W3: 400000, X36: 800000 };
  const morning = { W1: 1200000, W2: 700000, W3: 500000, X36: 800000, X0: 2800000 };
  for (let i = 0; i < 36; i++) { evening['X' + i] = 2700000; morning['X' + i] = morning['X' + i] || 2700000; }
  for (const [ref, v] of Object.entries(evening)) mk(ref, 'current', v);
  for (const [ref, v] of Object.entries(morning)) mk(ref, 'initial', v);
  return {
    teams: [{ team: 'KONGOWE', zone: 'DAR CENTER' }], defaulter_snapshots: rows, repayment_snapshots: [], loans: [], received_payments: [], pmo_adjustments: [],
    writeoff_cases: [...confirm.map(ref => ({ ref, team: 'KONGOWE', reasons: [1], confirmed_at: DAY + 'T08:00:00Z' })), ...proposed.map(ref => ({ ref, team: 'KONGOWE', reasons: [1], confirmed_at: null }))],
  };
}
const RPCS = { ...SNAPSHOT_TOTALS_RPC, ...WRITEOFF_CELLS_RPC };
/** A fake database that counts how often each function was asked for. */
function counting(tables, rpc = RPCS, { noRegister = false } = {}) {
  const db = fakeDb(tables, { rpc, ...(noRegister ? { missingTables: ['pmo_adjustments'] } : {}) }), calls = [];
  const orig = db.rpc.bind(db), asked = [];
  db.rpc = (name, args) => { calls.push(name); asked.push([name, args]); return orig(name, args); };
  db._calls = calls;
  db._asked = asked;
  return db;
}
const sum = (rows, k) => rows.reduce((s, r) => s + Number(r[k] || 0), 0);
const deckRows = (db, type) => db._dump('defaulter_snapshots').filter(r => r.snapshot_type === type && r.snapshot_date === DAY);
const teamRow = (rows, type) => ({ team: 'KONGOWE', snapshot_date: DAY, snapshot_type: type, weekday: 'FRI', customers: rows.length, arrears_amt: sum(rows, 'arrears') });

/* ------------------------------------------------------------------------------ the folds */
test("THE OWNER'S EXAMPLE: 40 customers owing 100,000,000, three of them written off owing 2,000,000: the team reads 98,000,000 over 37", async () => {
  const db = counting(theTeam());
  const cur = teamRow(deckRows(db, 'current'), 'current'), ini = teamRow(deckRows(db, 'initial'), 'initial');
  assert.equal(cur.arrears_amt, 100000000); assert.equal(cur.customers, 40);
  const adj = await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY });
  assert.ok(adj, 'the cells are there although the register is empty');
  const [c] = A.withAdjDef_([cur], adj, 'defaulter-current', DAY);
  assert.equal(c.arrears_amt, 98000000); assert.equal(c.customers, 37);
  assert.equal(c.wo_amt, 2000000); assert.equal(c.wo_n, 3);
  assert.equal(cur.arrears_amt, 100000000, 'the input row is not changed: the deck is never touched');
});

test('RECOVERY DOES NOT MOVE: the same amount comes off the initial total as off the current one, so what the written-off paid in the day still counts for the staff', async () => {
  const db = counting(theTeam());
  const cur = teamRow(deckRows(db, 'current'), 'current'), ini = teamRow(deckRows(db, 'initial'), 'initial');
  const before = ini.arrears_amt - cur.arrears_amt;
  assert.equal(before, 500000, '400,000 paid by the three written-off customers and 100,000 by one other');
  const adj = await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY });
  const [i2] = A.withAdjDef_([ini], adj, 'defaulter-initial', DAY), [c2] = A.withAdjDef_([cur], adj, 'defaulter-current', DAY);
  assert.equal(i2.arrears_amt, 100500000 - 2000000);
  assert.equal(c2.arrears_amt, 98000000);
  assert.equal(i2.arrears_amt - c2.arrears_amt, before, 'recovery is exactly what it was: the written-off customers\' payment of 400,000 is still recovery');
  assert.equal(i2.customers, 37); assert.equal(c2.customers, 37);
});

test('THE ONE RECOVERY RULE (the standing) takes the same amount off initial and current, by the deck it is current on', async () => {
  const db = counting(theTeam());
  const adj = await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY });
  const standing = new Map([['KONGOWE', { team: 'KONGOWE', initial: 100500000, current: 100000000, recovered: 500000, initialCustomers: 40, currentCustomers: 40, cleared: 0, initialDates: [DAY], currentDeck: DAY }],
    ['MBAGALA', { team: 'MBAGALA', initial: 7, current: 5, recovered: 2, initialCustomers: 3, currentCustomers: 2, cleared: 1, initialDates: [DAY], currentDeck: DAY }],
    ['KOGA', { team: 'KOGA', initial: 9, current: 6, recovered: 3, initialCustomers: 3, currentCustomers: 3, cleared: 0, initialDates: [DAY], currentDeck: '2026-11-20' }]]);
  const out = standingWithAdj(standing, adj);
  const k = out.get('KONGOWE');
  assert.equal(k.initial, 98500000); assert.equal(k.current, 98000000); assert.equal(k.recovered, 500000);
  assert.equal(k.initialCustomers, 37); assert.equal(k.currentCustomers, 37);
  assert.equal(k.writtenOff, 2000000); assert.equal(k.writtenOffN, 3);
  assert.deepEqual(out.get('MBAGALA'), standing.get('MBAGALA'), 'a team with nobody confirmed is exactly as it was');
  assert.deepEqual(out.get('KOGA'), standing.get('KOGA'), 'a team whose current deck is another day than the cell\'s is exactly as it was');
  assert.equal(standing.get('KONGOWE').initial, 100500000, 'the input is not changed');
});

test('A TEAM THE DECK DOES NOT CARRY THAT DAY has nothing to take it from: no row is made', async () => {
  const db = counting(theTeam());
  const adj = await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY });
  assert.deepEqual(A.withAdjDef_([{ team: 'OTHER', snapshot_date: DAY, customers: 5, arrears_amt: 50 }], adj, 'defaulter-current', DAY), [{ team: 'OTHER', snapshot_date: DAY, customers: 5, arrears_amt: 50 }]);
  assert.deepEqual(A.withAdjDef_([], adj, 'defaulter-current', DAY), []);
  assert.deepEqual(A.withAdjDef_([teamRow(deckRows(db, 'current'), 'current')], adj, 'defaulter-current', '2026-11-26').map(r => r.arrears_amt), [100000000], 'a day with no cell is untouched');
});

test('THE REGISTER AND THE WRITE-OFFS ADD UP, each its own: a typed correction and a confirmed write-off on the same team-day', async () => {
  const tables = theTeam(); tables.pmo_adjustments = [{ team: 'KONGOWE', target: 'defaulter-current', amount: -500000, adj_date: DAY, ref: null }];
  const db = counting(tables);
  const adj = await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY });
  const [c] = A.withAdjDef_([teamRow(deckRows(db, 'current'), 'current')], adj, 'defaulter-current', DAY);
  assert.equal(c.arrears_amt, 100000000 - 500000 - 2000000);
  assert.equal(c.adjusted_amt, -500000, 'the register\'s own figure is what it was');
  assert.equal(c.wo_amt, 2000000, 'and the write-off\'s is its own');
});

test('A TEAM IS FOUND AS THE REST OF THE SYSTEM FINDS IT, trimmed and in any case: a deck total or a standing that spells it another way still has its write-off taken off', async () => {
  const db = counting(theTeam());
  const adj = await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY });
  assert.equal(adj.woOf(' kongowe ', DAY).amount, 2000000);
  assert.equal(adj.woOf('Kongowe', DAY + 'T00:00:00').n, 3, 'the day may carry a time');
  const [c] = A.withAdjDef_([{ team: 'Kongowe ', snapshot_date: DAY, customers: 40, arrears_amt: 100000000 }], adj, 'defaulter-current', DAY);
  assert.equal(c.arrears_amt, 98000000); assert.equal(c.customers, 37);
  const standing = new Map([['kongowe', { team: 'kongowe', initial: 100500000, current: 100000000, recovered: 500000, initialCustomers: 40, currentCustomers: 40, cleared: 0, initialDates: [DAY], currentDeck: DAY }]]);
  const k = standingWithAdj(standing, adj).get('kongowe');
  assert.equal(k.current, 98000000); assert.equal(k.initial, 98500000); assert.equal(k.writtenOffN, 3);
});

test('THE MEMORY IS A MINUTE: inside it one read, after it the database is asked again (an upload or a confirmation by another server is seen inside the minute)', async () => {
  const db = counting(theTeam());
  const ask = nowMs => A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, nowMs });
  await ask(NOW); await ask(NOW + 30 * 1000); await ask(NOW + 59 * 1000);
  assert.equal(db._calls.filter(n => n === 'writeoff_cells').length, 1);
  await ask(NOW + 61 * 1000);
  assert.equal(db._calls.filter(n => n === 'writeoff_cells').length, 2, 'a minute later it is read again');
});

/* ------------------------------------------------------------------------------ the read's manners */
test('SCOPE: a reader of other teams is given no cell of this team (and no register either: null, as a book without the file)', async () => {
  const db = counting(theTeam(), RPCS, { noRegister: true });
  assert.equal(await A.adjReceived_(db, ONLY_X, { from: '2026-11-23', to: DAY }), null);
  const mine = await A.adjReceived_(db, { ...ONLY_X, teams: ['kongowe'] }, { from: '2026-11-23', to: DAY });
  assert.deepEqual(mine.woCells.map(c => [c.team, c.amount, c.n]), [['KONGOWE', 2000000, 3]], 'the team is compared as the rest of the system compares it: trimmed, any case');
});

test('NOTHING CONFIRMED: no cell, and a book with no register is exactly as before (null)', async () => {
  const db = counting(theTeam({ confirm: [], proposed: ['W1', 'W2', 'W3'] }), RPCS, { noRegister: true });
  assert.equal(await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY }), null, 'proposals are not write-offs');
  const dbReg = counting({ ...theTeam({ confirm: [] }), pmo_adjustments: [{ team: 'KONGOWE', target: 'defaulter-current', amount: -5, adj_date: DAY }] });
  const adj = await A.adjReceived_(dbReg, ALL, { from: '2026-11-23', to: DAY });
  assert.deepEqual(adj.woCells, []);
  assert.equal(adj.woOf('KONGOWE', DAY), null);
  assert.deepEqual(adj.woOn(DAY), []);
});

test('A CALLER THAT MUST NOT READ IT (leftOut: false) never asks the database for it; the others ask once a minute', async () => {
  const db = counting(theTeam());
  await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, leftOut: false });
  assert.equal(db._calls.filter(n => n === 'writeoff_cells').length, 0);
  await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY });
  await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY });
  await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY });
  assert.equal(db._calls.filter(n => n === 'writeoff_cells').length, 1, 'three callers in the same minute are one read');
  await A.adjReceived_(db, ALL, { from: '2026-11-24', to: DAY });
  assert.equal(db._calls.filter(n => n === 'writeoff_cells').length, 2, 'a different window is its own read');
});

test('AN ADMIN\'S OWN CONFIRMATION IS SEEN AT ONCE: noteWriteoffChanged drops the memory', async () => {
  const tables = theTeam({ confirm: ['W1'] });
  const db = counting(tables);
  assert.equal((await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY })).woOf('KONGOWE', DAY).amount, 1000000);
  tables.writeoff_cases.push({ ref: 'W2', team: 'KONGOWE', reasons: [1], confirmed_at: DAY + 'T09:00:00Z' });
  db._dump('writeoff_cases').push({ ref: 'W2', team: 'KONGOWE', reasons: [1], confirmed_at: DAY + 'T09:00:00Z' });
  assert.equal((await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY })).woOf('KONGOWE', DAY).amount, 1000000, 'inside the minute it is the remembered answer');
  A.noteWriteoffChanged(db);
  assert.equal((await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY })).woOf('KONGOWE', DAY).amount, 1600000, 'after a write it is asked again');
});

test('A BOOK WITHOUT RUN-ME-095 (the function is not there): the figures are the decks\', nothing throws, and it is not asked again for five minutes', async () => {
  const db = counting(theTeam(), { ...SNAPSHOT_TOTALS_RPC }, { noRegister: true });
  assert.equal(await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, nowMs: NOW }), null);
  await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, nowMs: NOW + 1000 });
  await A.adjReceived_(db, ALL, { from: '2026-11-24', to: DAY, nowMs: NOW + 2000 });
  assert.equal(db._calls.filter(n => n === 'writeoff_cells').length, 1, 'one failed ask, then silence');
  await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, nowMs: NOW + 6 * 60 * 1000 });
  assert.equal(db._calls.filter(n => n === 'writeoff_cells').length, 2, 'asked again after five minutes');
});

test('A FUNCTION THAT FAILS (a timeout, a permission): the figures are the decks\', it is not asked again for two minutes (a function that always times out is not run every half minute on every server), and then it is', async () => {
  let n = 0;
  const db = counting(theTeam(), { ...SNAPSHOT_TOTALS_RPC, writeoff_cells: () => { n++; throw Object.assign(new Error('canceling statement due to statement timeout'), { code: '57014' }); } }, { noRegister: true });
  assert.equal(await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, nowMs: NOW }), null);
  assert.equal(await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, nowMs: NOW + 10 * 1000 }), null);
  assert.equal(n, 1, 'inside the pause it is not asked again');
  await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, nowMs: NOW + 100 * 1000 });
  assert.equal(n, 1, 'a minute and forty seconds on, still inside it');
  await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, nowMs: NOW + 130 * 1000 });
  assert.equal(n, 2, 'a failure is a different thing from a missing file: asked again after two minutes');
});

test('A WINDOW OF MORE THAN TWO MONTHS IS NOT ASKED FOR (a year-long report is not a question for this)', async () => {
  const db = counting(theTeam(), RPCS, { noRegister: true });
  assert.equal(await A.adjReceived_(db, ALL, { from: '2026-01-01', to: DAY }), null);
  assert.equal(db._calls.filter(n => n === 'writeoff_cells').length, 0);
  assert.equal(await A.adjReceived_(db, ALL, { from: DAY, to: '2026-11-01' }), null, 'a window the wrong way round is nothing');
  assert.equal(await A.adjReceived_(db, ALL, { from: 'x', to: DAY }), null);
});

test('ON A TIME LIMIT (the call path): a slow answer never holds the register back, and the figures are the decks\' for that call', async () => {
  const tables = theTeam(); tables.pmo_adjustments = [{ team: 'KONGOWE', target: 'defaulter-current', amount: -500000, adj_date: DAY, ref: null }];
  const slow = counting(tables, { ...SNAPSHOT_TOTALS_RPC, writeoff_cells: async (store, a) => { await new Promise(r => setTimeout(r, 300)); return WRITEOFF_CELLS_RPC.writeoff_cells(store, a); } });
  const t0 = Date.now();
  const adj = await A.adjReceived_(slow, ALL, { from: '2026-11-23', to: DAY, budgetMs: 40 });
  assert.ok(Date.now() - t0 < 250, 'it answered inside its own limit');
  assert.ok(adj, 'the register answered');
  assert.deepEqual(adj.woCells, [], 'the write-offs did not come in time: nothing is left out for this call');
  assert.equal(adj.of('defaulter-current', 'KONGOWE'), -500000, 'and the register\'s own correction is there');
  await new Promise(r => setTimeout(r, 350));
  const again = await A.adjReceived_(slow, ALL, { from: '2026-11-23', to: DAY, budgetMs: 40 });
  assert.equal(again.woOf('KONGOWE', DAY).amount, 2000000, 'the read ran on and filled its memory: the next call has it');
});

test('A MISSING FILE IS REMEMBERED FIVE MINUTES, A FAILURE TWO: a minute and a half after "function not found" it is still not asked again', async () => {
  const db = counting(theTeam(), { ...SNAPSHOT_TOTALS_RPC }, { noRegister: true });
  await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, nowMs: NOW });
  await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, nowMs: NOW + 90 * 1000 });
  await A.adjReceived_(db, ALL, { from: '2026-11-24', to: DAY, nowMs: NOW + 2 * 60 * 1000 });
  assert.equal(db._calls.filter(n => n === 'writeoff_cells').length, 1, 'the file is not there: asking again every half minute would log an error each time');
});

test('A DAMAGED ANSWER IS READ AS WHAT IS IN IT: a cell with no day is dropped, an answer that is not a list of cells is no cells, and nothing throws', async () => {
  const answer = cells => counting(theTeam(), { ...SNAPSHOT_TOTALS_RPC, writeoff_cells: () => ({ v: 1, cases: 3, cells }) });
  const adj = await A.adjReceived_(answer([{ team: 'KONGOWE', date: '', arrears: 5, n: 1 }, { team: 'KONGOWE', arrears: 6, n: 1 }, { team: 'KONGOWE', date: DAY, arrears: 7, n: 2 }]), ALL, { from: '2026-11-23', to: DAY });
  assert.deepEqual(adj.woCells.map(c => [c.team, c.date, c.amount, c.n]), [['KONGOWE', DAY, 7, 2]], 'only the cell that names a day');
  for (const bad of ['x', null, 7, {}]) assert.deepEqual((await A.adjReceived_(answer(bad), ALL, { from: '2026-11-23', to: DAY })).woCells, [], 'cells: ' + JSON.stringify(bad));
  const raw = await A.adjReceived_(answer([{ team: null, date: DAY, arrears: '1,5', n: -4 }]), ALL, { from: '2026-11-23', to: DAY });
  assert.deepEqual(raw.woCells.map(c => [c.team, c.n]), [['', 0]], 'a team that is not named is the team with no name; a count below nothing is nothing');
});

test('THE DAYS ASKED FOR ARE ONE RULE (writeoffWindow_): the week named and, for the current week, the week before today as well; never past today, and a finished week is its own days', () => {
  const w = (mon, d) => A.writeoffWindow_(mon, Date.parse(d + 'T09:00:00Z'));
  assert.deepEqual(w('2026-11-23', '2026-11-27'), { from: '2026-11-20', to: '2026-11-27' }, 'Friday of the current week: today and the week before it');
  assert.deepEqual(w('2026-11-30', '2026-11-30'), { from: '2026-11-23', to: '2026-11-30' }, 'Monday noon: last Monday is inside, the deck the dashboard draws until this Monday\'s evening file');
  assert.deepEqual(w('2026-11-23', '2026-11-29'), { from: '2026-11-22', to: '2026-11-29' }, 'Sunday: the whole week is inside');
  assert.deepEqual(w('2026-11-16', '2026-11-27'), { from: '2026-11-16', to: '2026-11-22' }, 'a finished week: its own Monday to its own Sunday');
  assert.deepEqual(w('2026-12-07', '2026-11-27'), { from: '2026-11-20', to: '2026-11-27' }, 'a week that has not begun reads as today');
  assert.equal(w('', '2026-11-27'), null); assert.equal(w('x', '2026-11-27'), null);
});

test('adjReceived_ ASKS THE DATABASE FOR THE WINDOW THE WEEK NAMES (woWeek), with or without a time limit, and never past today', async () => {
  const db = counting(theTeam());
  await A.adjReceived_(db, ALL, { from: '2026-11-16', to: DAY, woWeek: '2026-11-23', nowMs: NOW });
  await A.adjReceived_(db, ALL, { from: '2026-11-16', to: DAY, woWeek: '2026-11-16', budgetMs: 500, nowMs: NOW });
  await A.adjReceived_(db, ALL, { from: '2026-11-09', to: DAY, nowMs: NOW });
  assert.deepEqual(db._asked.filter(a => a[0] === 'writeoff_cells').map(a => [a[1].p_from, a[1].p_to]),
    [['2026-11-20', DAY], ['2026-11-16', '2026-11-22'], ['2026-11-09', DAY]], 'the current week by the rule, a finished week by the rule, and the register\'s own window when no week is named');
  const later = counting(theTeam());
  await A.adjReceived_(later, ALL, { from: '2026-11-23', to: '2026-12-06', nowMs: NOW });
  assert.deepEqual(later._asked.filter(a => a[0] === 'writeoff_cells').map(a => [a[1].p_from, a[1].p_to]), [['2026-11-23', DAY]], 'a week that runs on to its Sunday is asked for to today: no deck is dated in the future');
  const adj = await A.adjReceived_(later, ALL, { from: '2026-12-01', to: '2026-12-06', nowMs: NOW });
  assert.equal(later._calls.filter(n => n === 'writeoff_cells').length, 1, 'a window that begins after today is not asked for at all');
  assert.deepEqual(adj.woCells, [], 'and holds nothing');
});

test('A TEAM IS FOUND AS THE REST OF THE SYSTEM FINDS IT ON BOTH SIDES: a deck that spells a team another way gives a cell that a standing of the same team still finds', async () => {
  const tables = theTeam();
  for (const r of tables.defaulter_snapshots) r.team = ' Kongowe';
  const db = counting(tables);
  const adj = await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY });
  assert.deepEqual(adj.woCells.map(c => [c.team, c.amount, c.n]), [[' Kongowe', 2000000, 3]], 'the cell keeps the deck\'s own spelling');
  assert.equal(adj.woOf('KONGOWE', DAY).amount, 2000000, 'and the team asked for in capitals finds it');
  const [c] = A.withAdjDef_([{ team: 'KONGOWE', snapshot_date: DAY, customers: 40, arrears_amt: 100000000 }], adj, 'defaulter-current', DAY);
  assert.equal(c.arrears_amt, 98000000);
});

test('SCREENS THAT NEVER DRAW THE ARREARS STOCK DO NOT ASK FOR THE CELLS (the commission board, the month report, the Expected sheets), AND THE ONES THAT DO ASK FOR THEM: one read for the dashboard, one for the others, and leader reports two (its own monthly window too)', async () => {
  const day = '2026-11-27';
  const E = (ref, over = {}) => ({ ref, full_name: 'C' + ref, contact: '0712000000', team: 'KONGOWE', payment_expected: 1000, arrears: 0, todays_status: 'PAID', due_summary: '2/6', nc: 0,
    snapshot_type: 'today', snapshot_date: day, weekday: 'FRI', upload_batch: 'be-' + (over.snapshot_type || 't'), created_at: day + 'T04:00:00Z', ...over });
  const book = () => {
    const t = theTeam();
    t.repayment_snapshots = [E('E1'), E('E2', { todays_status: 'UNPAID' }), E('E3', { snapshot_type: 'initial' })];
    t.pmo_adjustments = [{ team: 'KONGOWE', target: 'expected-current', amount: 500, adj_date: day, ref: null }];
    return counting({ settings: [], access_codes: [], roles: [], audit_log: [], demand_notices: [], call_users: [], call_logs: [], followup_status: [], adjustments: [], writeoff_files: [], ...t },
      { ...RPCS, ...UPLOAD_STATUS_RPC, ...EXPDF_RECOVERY_RPC });
  };
  const ASK = { code: 'a', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'writeoff'] };
  const reads = async (fn, args) => { const db = book(); const out = await portalApi(db, ASK, fn, args, NOW); return { out, n: db._calls.filter(n => n === 'writeoff_cells').length }; };
  for (const [fn, args] of [['commission', {}], ['monthReport', {}], ['expected', { type: 'today', date: day }], ['expectedDay', { weekday: 'FRI', type: 'today' }]]) {
    const r = await reads(fn, args);
    assert.equal(r.n, 0, fn + ' draws no arrears stock and does not ask for the cells');
    if (fn === 'expected' || fn === 'expectedDay') assert.equal(r.out.totals.collected, 1500, fn + ': the register\'s own 500 is still in the collection (the register is read; only the cells are not)');
  }
  for (const [fn, args] of [['weekly', {}], ['dashboardFull', {}], ['officerBoards', {}]]) {
    const r = await reads(fn, args);
    assert.equal(r.n, 1, fn + ' draws the arrears stock and asks for the cells, once');
  }
  /* leaderReports now draws TWO arrears stocks, not one (handbook Part 236): today's own, exactly as
     before, and the month's -- a different window, so the two cannot share one read. */
  const lr = await reads('leaderReports', {});
  assert.equal(lr.n, 2, 'leaderReports draws today\'s arrears stock and the month\'s, two windows, two reads');
});

/* ------------------------------------------------------------------------------ the dashboard, whole */
test('THE DASHBOARD READS 98,000,000 AND 37, SAYS WHAT WAS LEFT OUT, AND ITS RECOVERY IS THE SAME AS WITHOUT THE WRITE-OFFS', async () => {
  const withWo = await buildDashboard(counting(theTeam()), ALL, NOW);
  const without = await buildDashboard(counting(theTeam({ confirm: [] })), ALL, NOW);
  assert.equal(without.totals.defaulterLatest.arrears, 100000000); assert.equal(without.totals.defaulterLatest.customers, 40);
  assert.equal(withWo.totals.defaulterLatest.arrears, 98000000);
  assert.equal(withWo.totals.defaulterLatest.customers, 37);
  assert.deepEqual(withWo.totals.defaulterLatest.writtenOff, { arrears: 2000000, customers: 3 }, 'and it says so where the figure is');
  assert.equal(withWo.totals.defaulterLatest.writtenOff && without.totals.defaulterLatest.writtenOff, undefined);
  assert.equal(withWo.totals.recovery.recovered, without.totals.recovery.recovered, 'recovery is the same');
  assert.equal(withWo.totals.recovery.recovered, 500000, 'and it still holds the 400,000 the written-off customers paid');
  assert.equal(withWo.totals.defaulterArrears, 98000000);
  const t = withWo.teams.find(x => x.team === 'KONGOWE');
  assert.equal(t.defaulterArrears, 98000000); assert.equal(t.defaulterCustomers, 37); assert.equal(t.recovered, 500000);
  assert.equal(t.defaulterWrittenOff, 2000000); assert.equal(t.defaulterWrittenOffN, 3);
  assert.equal(without.teams.find(x => x.team === 'KONGOWE').defaulterWrittenOff, undefined, 'a team with nothing left out has no such field');
});

test('A BOOK WITH NOTHING CONFIRMED, OR WITHOUT THE FILE, ANSWERS EXACTLY WHAT IT ANSWERED BEFORE', async () => {
  const a = await buildDashboard(counting(theTeam({ confirm: [] })), ALL, NOW);
  const b = await buildDashboard(counting(theTeam({ confirm: [] }), { ...SNAPSHOT_TOTALS_RPC }), ALL, NOW);
  const c = await buildDashboard(counting(theTeam(), { ...SNAPSHOT_TOTALS_RPC }), ALL, NOW);
  assert.deepEqual(a, b); assert.deepEqual(a, c);
  assert.equal(JSON.stringify(a).includes('writtenOff'), false);
});

test('THE PHONE\'S STRIP READS WHAT THE PORTAL DOES, FOR THE TEAMS THE PERSON HOLDS ONLY', async () => {
  const mine = await buildDashboard(counting(theTeam()), { ...ALL, teams: ['KONGOWE'] }, NOW);
  assert.equal(mine.totals.defaulterLatest.arrears, 98000000);
  const other = await buildDashboard(counting(theTeam()), ONLY_X, NOW);
  assert.equal(other.totals.defaulterLatest, null, 'a reader of other teams has none of it');
});

/* ------------------------------------------------------------------------------ where it must never be read */
test('NOTHING ON /api/upload OR /api/call: the call app\'s own readers say leftOut: false, the annual deck says so, and the upload and the call endpoint never name the function', () => {
  assert.ok(!/writeoff_cells|woRead_|writeoffWindow_|writeoffForWeek_|noteWriteoffChanged/.test(src('api/upload.js')), 'api/upload.js');
  assert.ok(!/writeoff_cells|woRead_|writeoffWindow_|writeoffForWeek_|noteWriteoffChanged/.test(src('api/call.js')), 'api/call.js');
  assert.ok(!/writeoff_cells/.test(src('api/_lib/call-core.js')), 'the call core does not name the function');
  for (const f of ['api/_lib/call-core.js', 'api/_lib/annual.js']) {
    const calls = src(f).split('adjReceived_(db, user,').slice(1).map(s => s.slice(0, 220));
    assert.ok(calls.length >= 1);
    for (const c of calls) assert.match(c, /leftOut: false/, f + ' reads the register without the write-offs: ' + c.slice(0, 90));
  }
  const dash = src('api/_lib/dashboard-core.js');
  assert.match(dash, /woWeek: weekMon, nowMs/, 'the shared dashboard (the portal\'s and the phone\'s strip) asks for the week it draws by the one window rule');
  const pc = src('api/_lib/portal-core.js');
  assert.match(pc, /to: sun, woWeek: mon, nowMs: realMs \}/, 'the portal\'s dashboard: the same rule, and the REAL clock (a finished week has its Saturday and Sunday)');
  assert.match(pc, /to: addDaysKey\(mon, 6\), woWeek: mon, nowMs \}/, 'the weekly report asks by the rule');
  assert.match(pc, /from: mon, to: sun, woWeek: mon, nowMs \}/, 'the officer boards ask by the rule');
  assert.match(pc, /writeoffForWeek_\(db, user, \{ weekMon: weekMondayKey\(nowMs\), nowMs \}\)/, 'the leader reports\' team progress asks by the rule');
  assert.match(pc, /adjReceived_\(db, user, \{ from, to: today, leftOut: false \}\)/, 'the leader segments use initial minus current only: they read no cells');
});

/* ======================================================================================================================================================================
   THE SECOND READER'S FINDINGS ON THE FIRST BUILD (handbook Part 176, addendum 1). Four readers read #844 after it merged; every finding below was reproduced by hand on the merged
   code before it was believed, and each test here was seen RED on that code.
   ====================================================================================================================================================================== */
const failTimeout = () => Object.assign(new Error('canceling statement due to statement timeout'), { code: '57014' });

test('A FAILURE ON ONE WINDOW DOES NOT SWITCH THE OTHERS OFF, AND NEVER THROWS A GOOD READING AWAY: the last good reading stands in while the function is paused (finding A3)', async () => {
  let failAll = false, failOne = false;
  const db = counting(theTeam(), { ...SNAPSHOT_TOTALS_RPC, writeoff_cells: (store, a) => {
    if (failAll || (failOne && a.p_from === '2026-11-20')) throw failTimeout();
    return WRITEOFF_CELLS_RPC.writeoff_cells(store, a); } });
  const win = { from: '2026-11-23', to: DAY };
  const a1 = await A.adjReceived_(db, ALL, { ...win, nowMs: NOW });
  assert.equal(a1.woOf('KONGOWE', DAY).amount, 2000000); assert.equal(a1.woState, 'ok');
  failOne = true;
  await A.adjReceived_(db, ALL, { from: '2026-11-20', to: DAY, nowMs: NOW + 10 * 1000 });                      // ANOTHER window fails
  const a2 = await A.adjReceived_(db, ALL, { ...win, nowMs: NOW + 20 * 1000 });
  assert.equal(a2.woOf('KONGOWE', DAY).amount, 2000000, 'the first window\'s reading is fresh: the failure of another window does not switch it off (it did, for half a minute)');
  const a3 = await A.adjReceived_(db, ALL, { ...win, nowMs: NOW + 70 * 1000 });
  assert.equal(a3.woOf('KONGOWE', DAY).amount, 2000000, 'old (a minute and ten seconds) but good, and the function is paused: it stands in');
  assert.equal(a3.woState, 'stale');
  const asked = () => db._calls.filter(x => x === 'writeoff_cells').length, before = asked();
  await A.adjReceived_(db, ALL, { ...win, nowMs: NOW + 100 * 1000 });
  assert.equal(asked(), before, 'nothing asks the database inside the pause');
  failAll = true; failOne = false;
  const late = await A.adjReceived_(db, ALL, { ...win, nowMs: NOW + 11 * 60 * 1000 });                           // the pause is over, the function still fails, and the last good reading is eleven minutes old
  assert.deepEqual(late.woCells, [], 'a reading older than ten minutes no longer stands in');
  assert.ok(['failed', 'none'].includes(late.woState) || late.woState === 'failed', 'and it says it could not be read: ' + late.woState);
});

test('A REFRESH THAT FAILS KEEPS THE GOOD READING FOR THE CALLS AFTER IT TOO, not only for the call that met the failure (finding A3)', async () => {
  /* The call that ASKS and fails is answered from what it held; what matters for everybody after it is that the failed refresh did not delete the reading: a second call inside the
     pause finds nothing to stand in if it did. (The first form of this test had no second call, so a refresh that threw the good cells away was not seen.) */
  let fail = false;
  const db = counting(theTeam(), { ...SNAPSHOT_TOTALS_RPC, writeoff_cells: (store, a) => { if (fail) throw failTimeout(); return WRITEOFF_CELLS_RPC.writeoff_cells(store, a); } });
  const win = { from: '2026-11-23', to: DAY };
  const a1 = await A.adjReceived_(db, ALL, { ...win, nowMs: NOW });
  assert.equal(a1.woOf('KONGOWE', DAY).amount, 2000000); assert.equal(a1.woState, 'ok');
  fail = true;
  const a2 = await A.adjReceived_(db, ALL, { ...win, nowMs: NOW + 65 * 1000 });                      // past the minute: a refresh is asked for, and it fails
  assert.equal(a2.woOf('KONGOWE', DAY).amount, 2000000, 'the call that met the failure is answered from the good reading'); assert.equal(a2.woState, 'stale');
  const before = db._calls.filter(x => x === 'writeoff_cells').length;
  const a3 = await A.adjReceived_(db, ALL, { ...win, nowMs: NOW + 80 * 1000 });                      // inside the two minutes of the pause
  assert.equal(a3.woOf('KONGOWE', DAY).amount, 2000000, 'and so is the one after it: the failed refresh did not throw the good reading away'); assert.equal(a3.woState, 'stale');
  assert.equal(db._calls.filter(x => x === 'writeoff_cells').length, before, 'without asking the database again');
});

test('ON THE CALL PATH A SLOW FUNCTION IS PAID FOR ONCE, NOT BY EVERY CALL: a first reading waits only what is left of the budget counted from its START, and a reading already held is taken at once (finding A4)', async () => {
  // a function that answers far too late (a promise that NEVER settles would take node's own test runner down with it, and every test after it)
  const hang = counting(theTeam(), { ...SNAPSHOT_TOTALS_RPC, writeoff_cells: () => new Promise(r => setTimeout(() => r({ v: 2, cases: 0, latest: null, cells: [] }), 900)) });
  const t0 = Date.now();
  const first = await A.adjReceived_(hang, ALL, { from: '2026-11-23', to: DAY, budgetMs: 80, nowMs: NOW });
  const took = Date.now() - t0;
  assert.ok(took >= 60 && took < 400, 'the first call waits its budget and no more: ' + took + ' ms');
  assert.equal(first.woState, 'late'); assert.deepEqual(first.woCells, []);
  const t1 = Date.now();
  const second = await A.adjReceived_(hang, ALL, { from: '2026-11-23', to: DAY, budgetMs: 80, nowMs: NOW + 200 });
  assert.ok(Date.now() - t1 < 40, 'the second call does not wait again: the reading has been running longer than the budget (it waited the whole budget again, every time)');
  assert.equal(second.woState, 'late');
  assert.equal(hang._calls.filter(n => n === 'writeoff_cells').length, 1, 'and nothing starts another reading while one is running');
  // a reading that is HELD is taken at once even when it has expired, and is refreshed behind the call
  let slow = false;
  const db = counting(theTeam(), { ...SNAPSHOT_TOTALS_RPC, writeoff_cells: async (store, a) => { if (slow) await new Promise(r => setTimeout(r, 250)); return WRITEOFF_CELLS_RPC.writeoff_cells(store, a); } });
  await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, budgetMs: 80, nowMs: NOW });
  slow = true;
  const t2 = Date.now();
  const held = await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, budgetMs: 80, nowMs: NOW + 2 * 60 * 1000 });
  assert.ok(Date.now() - t2 < 60, 'taken at once');
  assert.equal(held.woState, 'stale'); assert.equal(held.woOf('KONGOWE', DAY).amount, 2000000);
  await new Promise(r => setTimeout(r, 330));
  const fresh = await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, budgetMs: 80, nowMs: NOW + 2 * 60 * 1000 + 400 });
  assert.equal(fresh.woState, 'ok', 'the refresh finished behind that call');
  assert.equal(db._calls.filter(n => n === 'writeoff_cells').length, 2, 'one first reading and one refresh: two, not one for every call');
});

test('A READER WITH NO BUDGET (a report, the tab) WAITS FOR THE ANSWER, and a reading stuck for ninety seconds is not joined: the next caller starts another', async () => {
  let n = 0;
  const db = counting(theTeam(), { ...SNAPSHOT_TOTALS_RPC, writeoff_cells: async (store, a) => { n++; if (n === 1) return new Promise(r => setTimeout(() => r({ v: 2, cases: 0, latest: null, cells: [] }), 700)); return WRITEOFF_CELLS_RPC.writeoff_cells(store, a); } });
  const hung = A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, nowMs: NOW });                              // a report asks and waits on a function that answers far too late
  await new Promise(r => setTimeout(r, 20));
  const later = await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, nowMs: NOW + 91 * 1000 });          // ninety-one seconds on: the stuck reading is left alone
  assert.equal(later.woOf('KONGOWE', DAY).amount, 2000000, 'a new reading was started and answered');
  assert.equal(n, 2); await hung;
});

test('AN UPLOAD DROPS THE MEMORY OF THE CELLS (noteAnswersChanged is the one hook): a deck of a new day has a cell the memory cannot know (finding A7)', async () => {
  const { noteAnswersChanged } = await import('../api/_lib/answer-cache.js');
  const db = counting(theTeam());
  await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, nowMs: NOW });
  await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, nowMs: NOW + 1000 });
  const asked = () => db._calls.filter(x => x === 'writeoff_cells').length;
  assert.equal(asked(), 1, 'a minute\'s memory');
  noteAnswersChanged(db);
  await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, nowMs: NOW + 2000 });
  assert.equal(asked(), 2, 'a write that drops the answers drops the cells too: the next reading asks the database');
});

test('A DROP HOOK THAT THROWS NEVER STOPS THE OTHERS, NOR THE WRITE THAT CALLED IT (the hook is memory only: it may never fail an upload)', async () => {
  const { noteAnswersChanged, onAnswersChanged } = await import('../api/_lib/answer-cache.js');
  const seen = [];
  onAnswersChanged(() => { throw new Error('a hook that fails'); });
  onAnswersChanged(db => seen.push(db));
  const db = counting(theTeam());
  await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, nowMs: NOW });
  assert.doesNotThrow(() => noteAnswersChanged(db), 'the write that dropped the answers goes on');
  assert.ok(seen.includes(db), 'and the hook after the one that threw still ran');
  await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, nowMs: NOW + 1000 });
  assert.equal(db._calls.filter(x => x === 'writeoff_cells').length, 2, 'and the cells\' own hook ran too, whatever order they were registered in');
});

test('TWO SPELLINGS OF ONE TEAM ARE ONE TEAM: their cells ADD, and are found by either spelling (finding F7)', async () => {
  const db = counting(theTeam(), { ...SNAPSHOT_TOTALS_RPC, writeoff_cells: () => ({ v: 2, cases: 2, latest: DAY, cells: [{ team: 'KONGOWE', date: DAY, arrears: 1000, n: 1 }, { team: 'KONGOWE ', date: DAY, arrears: 2000, n: 2 }] }) });
  const adj = await A.adjReceived_(db, ALL, { from: '2026-11-23', to: DAY, nowMs: NOW });
  assert.deepEqual(adj.woCells.map(c => [c.amount, c.n]), [[3000, 3]], 'one cell, both added (the second used to replace the first)');
  assert.equal(adj.woOf(' kongowe', DAY).amount, 3000);
});

test('THE MEMORY IS BOUNDED: the week bar can ask for as many weeks as a person presses, and only the newest windows are kept', async () => {
  const db = counting(theTeam());
  const addDay = (d, k) => new Date(Date.parse(d + 'T12:00:00Z') + k * 86400000).toISOString().slice(0, 10);
  for (let i = 0; i < 30; i++) await A.adjReceived_(db, ALL, { from: addDay('2026-10-01', i), to: DAY, nowMs: NOW + i * 1000 });
  const asked = () => db._calls.filter(x => x === 'writeoff_cells').length, n = asked();
  assert.equal(n, 30);
  await A.adjReceived_(db, ALL, { from: addDay('2026-10-01', 29), to: DAY, nowMs: NOW + 31 * 1000 });
  assert.equal(asked(), n, 'the newest window is kept');
  await A.adjReceived_(db, ALL, { from: addDay('2026-10-01', 0), to: DAY, nowMs: NOW + 32 * 1000 });
  assert.equal(asked(), n + 1, 'the oldest was let go (at most twenty-four windows are held)');
});

test('adjReceived_ SAYS HOW THE CELLS WERE READ (woState) AND WHICH DECK IS THE NEWEST (woLatest), so a screen can say what it did not do', async () => {
  const ok = await A.adjReceived_(counting(theTeam()), ALL, { from: '2026-11-23', to: DAY, nowMs: NOW });
  assert.equal(ok.woState, 'ok'); assert.equal(ok.woLatest, DAY);
  const none = await A.adjReceived_(counting(theTeam(), { ...SNAPSHOT_TOTALS_RPC }), ALL, { from: '2026-11-23', to: DAY, nowMs: NOW });
  assert.equal(none.woState, 'missing', 'the function is not installed');
  const failing = await A.adjReceived_(counting(theTeam(), { ...SNAPSHOT_TOTALS_RPC, writeoff_cells: () => { throw failTimeout(); } }), ALL, { from: '2026-11-23', to: DAY, nowMs: NOW });
  assert.equal(failing.woState, 'failed', 'it is there and did not answer: not the same as missing');
});

/* ------------------------------------------------------------------------------ the weekly report and the leader reports (finding A2) */
function weekBook({ confirm = true } = {}) {
  const rows = [];
  const mk = (ref, type, arrears, date, wd) => rows.push({ ref, team: 'KONGOWE', arrears, snapshot_type: type, weekday: wd, snapshot_date: date, upload_batch: date + type, created_at: date + (type === 'initial' ? 'T05:00:00Z' : 'T17:00:00Z') });
  const evening = { W1: 1000000, W2: 600000, W3: 400000 }, morning = { W1: 1200000, W2: 700000, W3: 500000 };
  for (let i = 0; i < 37; i++) { evening['X' + i] = 2700000; morning['X' + i] = 2700000; }
  for (const [date, wd] of [['2026-11-23', 'MON'], [DAY, 'FRI']]) {
    for (const [r, v] of Object.entries(evening)) mk(r, 'current', v, date, wd);
    for (const [r, v] of Object.entries(morning)) mk(r, 'initial', v, date, wd);
  }
  return { teams: [{ team: 'KONGOWE', zone: 'DAR CENTER' }], defaulter_snapshots: rows, repayment_snapshots: [], loans: [], received_payments: [], pmo_adjustments: [], settings: [], access_codes: [],
    roles: [], audit_log: [], demand_notices: [], call_users: [], call_logs: [], followup_status: [], adjustments: [], writeoff_files: [],
    writeoff_cases: confirm ? ['W1', 'W2', 'W3'].map(ref => ({ ref, team: 'KONGOWE', reasons: [1], confirmed_at: DAY + 'T08:00:00Z' })) : [] };
}
const withClock = async (nowMs, f) => { const real = Date.now; Date.now = () => nowMs; try { return await f(); } finally { Date.now = real; } };
const RPC4 = { ...SNAPSHOT_TOTALS_RPC, ...WRITEOFF_CELLS_RPC, ...UPLOAD_STATUS_RPC, ...EXPDF_RECOVERY_RPC };
const screen = async (fn, confirm, args = {}) => { const db = counting(weekBook({ confirm }), RPC4); const out = await withClock(NOW, () => portalApi(db, ALL, fn, args, NOW)); return { out, db }; };

test('THE WEEKLY REPORT LEAVES THE CONFIRMED WRITE-OFFS OUT OF THE TEAM\'S DEBT, BY THE SAME AMOUNT AT BOTH ENDS: the change between Monday and now is what it was (finding A2)', async () => {
  const without = (await screen('weekly', false)).out, withWo = (await screen('weekly', true)).out;
  const t0 = without.teams.find(t => t.team === 'KONGOWE'), t1 = withWo.teams.find(t => t.team === 'KONGOWE');
  assert.equal(t0.curDebt - t1.curDebt, 2000000, 'the current debt is 98m where it was 100m (the owner\'s example)');
  assert.equal(t0.mondayDebt - t1.mondayDebt, 2000000, 'and the Monday figure comes down by the same amount');
  assert.equal(t1.debtDelta, t0.debtDelta, 'so the change between the two (Ongezeko la deni) is what it was: a written-off customer\'s payment still reads as the debt falling');
  assert.equal(t1.recovered, t0.recovered, 'recovery does not move'); assert.equal(t1.recPct, t0.recPct);
  assert.equal(t1.writtenOff, 2000000); assert.equal(t1.writtenOffN, 3);
  assert.equal(withWo.teamTotals.writtenOff, 2000000); assert.equal(withWo.teamTotals.curDebt, withWo.teams.reduce((s, t) => s + t.curDebt, 0));
  assert.equal(without.teamTotals.writtenOff, 0, 'with nobody confirmed it says nought');
});

test('THE LEADER REPORTS LEAVE THEM OUT OF THE TEAM\'S ARREARS AND CUSTOMERS, on a pair of decks recovery is what it was, and the leaders\' sections and totals follow (finding A2)', async () => {
  const without = (await screen('leaderReports', false)).out, withWo = (await screen('leaderReports', true)).out;
  const r0 = without.rows.find(r => r.team === 'KONGOWE'), r1 = withWo.rows.find(r => r.team === 'KONGOWE');
  assert.equal(r0.curArrears - r1.curArrears, 2000000); assert.equal(r0.initArrears - r1.initArrears, 2000000, 'the same amount off the initial and the current');
  assert.equal(r0.curCust - r1.curCust, 3); assert.equal(r0.initCust - r1.initCust, 3);
  assert.equal(r1.recovered, r0.recovered, 'recovery is initial less current: it does not move'); assert.equal(r1.cleared, r0.cleared);
  assert.equal(withWo.totals.curArrears, r1.curArrears); assert.equal(withWo.totals.writtenOff, 2000000); assert.equal(withWo.totals.writtenOffN, 3);
  for (const sec of withWo.sections) assert.equal(sec.totals.curArrears, r1.curArrears, 'every leader section adds up the same teams: ' + sec.role);
  assert.equal(without.totals.writtenOff, 0);
});

test('THE WEEKLY REPORT, THE OFFICER BOARDS AND THE DASHBOARD ASK THE DATABASE FOR THE CELLS ONCE (teamProgress), not for the segments\' own window too, and share that one read', async () => {
  const asked = fn => screen(fn, true).then(r => r.db._asked.filter(a => a[0] === 'writeoff_cells').map(a => [a[1].p_from, a[1].p_to]));
  assert.deepEqual(await asked('weekly'), [['2026-11-20', DAY]], 'one read, by the one window rule (the leader segments read no cells: they use initial minus current only)');
  assert.deepEqual(await asked('officerBoards'), [['2026-11-20', DAY]]);
  assert.deepEqual(await asked('dashboardFull'), [['2026-11-20', DAY]], 'and so does the portal\'s dashboard: all three share one memory');
});

test('THE LEADER REPORTS ASK FOR THE CELLS TWICE (handbook Part 236): today\'s own week (teamProgress) and, by its own window, the calendar month (teamProgressMonth_)', async () => {
  const asked = fn => screen(fn, true).then(r => r.db._asked.filter(a => a[0] === 'writeoff_cells').map(a => [a[1].p_from, a[1].p_to]));
  assert.deepEqual(await asked('leaderReports'), [['2026-11-20', DAY], ['2026-11-01', DAY]],
    'the week\'s own window first (today\'s performance, unchanged), then the month\'s (the 1st of the month to today): two different spans, so one memory cannot answer both');
});
