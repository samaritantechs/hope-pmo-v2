// The top-50 field-officer weekly leaderboard (hopeAdminLeaderboard, portal-core.js), item 20 of the owner's 12 Dec 2026
// tasking: "top-50 field-officer weekly leaderboard, reach across customer/guarantor/'ana namba nyingine', switchable
// week, feeds future-leader identification." Through the real portal dispatch, on a fake database that either HAS
// db/RUN-ME-078 and db/RUN-ME-092 or has not been given them yet -- the same pf-aware fall-back callBoardFromDb_ and the
// Presentation's HOPE Calls slide already follow (handbook Part 172), reused here rather than a second rule.

import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';
import { CALL_BOARD_RPC, CALL_BOARD_088_RPC, CALL_BOARD_OLD_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');
const { AUDITED } = await import('../api/_lib/audit.js');

const NOW = Date.parse('2026-07-24T09:00:00Z');                    // Friday noon EAT: the week is 2026-07-20 .. 2026-07-26
const MON = '2026-07-20', TODAY = '2026-07-24';
const ADMIN = { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['hopeadmin'], allTabs: true };
const NOT_ADMIN = { code: 'G', name: 'JUMA G', role: 'GMO', teams: ['KONGOWE'], tabs: ['hopeadmin'] };
const NO_TAB = { code: 'N', name: 'NOBODY', role: 'GMO', teams: ['KONGOWE'], tabs: [] };

const L = (id, officer, team, phone, date, extra = {}) =>
  ({ id, officer, team, phone, call_date: date, duration: 0, portfolio: false, outcome: 'CONNECTED', ref: null, category: null, ...extra });

// Four officers reaching distinct, strictly-ordered counts of portfolio numbers this week (one spoken-to number a day,
// however often it was rung -- the same figure every other screen's "portfolio calls" already is).
function calls() {
  return [
    // TOP: three distinct portfolio numbers reached (R1 Mon, R2 Wed, R3 today)
    L('a01', 'TOP T', 'KONGOWE', '0712000001', MON, { duration: 30, portfolio: true, ref: 'R1' }),
    L('a02', 'TOP T', 'KONGOWE', '0712000002', '2026-07-22', { duration: 30, portfolio: true, ref: 'R2' }),
    L('a03', 'TOP T', 'KONGOWE', '0712000003', TODAY, { duration: 30, portfolio: true, ref: 'R3' }),
    // MID: two distinct portfolio numbers, plus a redial of the same number (still one) and a non-portfolio call
    L('a04', 'MID M', 'MBAGALA', '0788000001', MON, { duration: 20, portfolio: true, ref: 'R4' }),
    L('a05', 'MID M', 'MBAGALA', '0788000001', MON, { duration: 5, portfolio: true, ref: 'R4', outcome: 'MISSED' }),  // a redial that did not connect: still the same one number
    L('a06', 'MID M', 'MBAGALA', '0788000002', TODAY, { duration: 15, portfolio: true, ref: 'R5' }),
    L('a07', 'MID M', 'MBAGALA', '0788000003', TODAY, { duration: 400, portfolio: false }),           // not a portfolio call: never counted here
    // LOW: one portfolio number, a long talk (to prove the leaderboard does not rank by talk time alone)
    L('a08', 'LOW L', 'KONGOWE', '0799000001', TODAY, { duration: 999, portfolio: true, ref: 'R6' }),
    // NONE: dials the portfolio but never connects: zero reach, so excluded from the ranked list entirely
    L('a09', 'NONE N', 'MBAGALA', '0799000002', TODAY, { duration: 2, portfolio: true, ref: 'R7', outcome: 'MISSED' }),
    // OUTSIDE: last week's call, outside the window asked for
    L('a10', 'OUTSIDE O', 'KONGOWE', '0799000003', '2026-07-17', { duration: 30, portfolio: true, ref: 'R8' }),
  ];
}
const tables = () => ({
  call_logs: calls(),
  call_users: [
    { user_id: 'U1', name: 'TOP T', team: 'KONGOWE', role: 'Field Officer' },
    { user_id: 'U2', name: 'MID M', team: 'MBAGALA', role: 'Field Officer' },
    { user_id: 'U3', name: 'LOW L', team: 'KONGOWE', role: 'Field Officer' },
  ],
});
const run = (db, user = ADMIN, args = {}, nowMs = NOW) => portalApi(db, user, 'hopeAdminLeaderboard', args, nowMs);

test('the top-50 is ranked by reach (the week\'s distinct portfolio numbers spoken to), not by talk time or dials: a redial of one number still counts once', async () => {
  const d = await run(fakeDb(tables(), { rpc: CALL_BOARD_RPC }));
  assert.equal(d.ok, true);
  assert.equal(d.pf, true);
  assert.deepEqual(d.rows.map(r => r.name), ['TOP T', 'MID M', 'LOW L'], 'ranked by reach, descending; NONE N (zero reach) and OUTSIDE O (last week) are off the list entirely');
  assert.deepEqual(d.rows.map(r => r.reach), [3, 2, 1]);
  assert.equal(d.rows[1].dials, 3, 'MID M dialled three times (R4 twice, R5 once) though only two numbers were reached');
  assert.equal(d.rows[2].talk, 999, 'LOW L\'s long talk time is carried on the row, but did not move the rank above MID M\'s two numbers');
});

test('the role on each row comes from call_users, cross-referenced by name', async () => {
  const d = await run(fakeDb(tables(), { rpc: CALL_BOARD_RPC }));
  assert.deepEqual(Object.fromEntries(d.rows.map(r => [r.name, r.role])), { 'TOP T': 'Field Officer', 'MID M': 'Field Officer', 'LOW L': 'Field Officer' });
});

test('a name call_users does not carry (an officer whose own registration is missing or was removed) still ranks, with no role', async () => {
  const t = tables(); t.call_users = t.call_users.filter(u => u.name !== 'LOW L');
  const d = await run(fakeDb(t, { rpc: CALL_BOARD_RPC }));
  const low = d.rows.find(r => r.name === 'LOW L');
  assert.ok(low, 'still on the board: the leaderboard reads who actually called, not who is registered');
  assert.equal(low.role, null);
});

test('at most 50 rows, and the answer says when the real list was longer', async () => {
  const t = tables();
  for (let i = 0; i < 60; i++) t.call_logs.push(L('z' + i, 'OFFICER ' + i, 'KONGOWE', '07' + (9000000 + i), TODAY, { duration: 10, portfolio: true, ref: 'Z' + i }));
  const d = await run(fakeDb(t, { rpc: CALL_BOARD_RPC }));
  assert.equal(d.rows.length, 50);
  assert.equal(d.cut, true);
  assert.ok(d.total > 50, 'total says how many really reached somebody this week');
});

test('ties in reach are broken by portfolio talk time, then by name, never left to whatever order the database happened to return', async () => {
  const t = { call_logs: [
    L('t1', 'ZETA Z', 'KONGOWE', '0700000001', TODAY, { duration: 50, portfolio: true, ref: 'Q1' }),
    L('t2', 'ALPHA A', 'KONGOWE', '0700000002', TODAY, { duration: 90, portfolio: true, ref: 'Q2' }),
    L('t3', 'BETA B', 'KONGOWE', '0700000003', TODAY, { duration: 50, portfolio: true, ref: 'Q3' }),
  ], call_users: [] };
  const d = await run(fakeDb(t, { rpc: CALL_BOARD_RPC }));
  assert.deepEqual(d.rows.map(r => r.name), ['ALPHA A', 'BETA B', 'ZETA Z'], 'ALPHA A talked longest (90s); ZETA Z and BETA B tie on both reach (1) and talk time (50s each), so the name sort (ascending) puts BETA B ahead of ZETA Z');
});

test('company-wide, whatever teams the viewer holds: a GMO of one team still sees the whole company\'s board', async () => {
  const admin = await run(fakeDb(tables(), { rpc: CALL_BOARD_RPC }), ADMIN);
  const gmo = await run(fakeDb(tables(), { rpc: CALL_BOARD_RPC }), NOT_ADMIN);
  assert.deepEqual(gmo.rows, admin.rows, 'company-wide: this list never scopes to the viewer\'s own teams, the way the officer boards do');
});

test('the function is asked with p_teams: null, never the viewer\'s own team list', async () => {
  const db = fakeDb(tables(), { rpc: CALL_BOARD_RPC });
  const realRpc = db.rpc.bind(db);
  let seen = null;
  db.rpc = (name, args) => { if (name === 'call_board_rollup') seen = args; return realRpc(name, args); };
  await run(db, NOT_ADMIN);
  assert.equal(seen.p_teams, null);
});

test('db/RUN-ME-092 not run (pf figures missing): the leaderboard is withheld, by name, never ranked by raw dials or every number rung', async () => {
  const d = await run(fakeDb(tables(), { rpc: CALL_BOARD_088_RPC }));
  assert.equal(d.ok, false);
  assert.equal(d.pf, false);
  assert.equal(d.rows.length, 0);
  assert.match(d.note, /RUN-ME-092/);
});

test('even further behind (db/RUN-ME-078 itself not run): the same withholding, not a crash', async () => {
  const d = await run(fakeDb(tables(), { rpc: CALL_BOARD_OLD_RPC }));
  assert.equal(d.ok, false);
  assert.equal(d.rows.length, 0);
});

test('the function missing, refused, or answering a shape it does not make: withheld with a plain note, never thrown', async () => {
  for (const rpc of [{}, { call_board_rollup: () => ({ data: null, error: { code: 'PGRST202' } }) }, { call_board_rollup: () => { throw new Error('boom'); } }, { call_board_rollup: () => ({ w: 'not an array' }) }]) {
    const d = await run(fakeDb(tables(), { rpc }));
    assert.equal(d.ok, false);
    assert.equal(d.rows.length, 0);
    assert.ok(d.note, 'a note, never silence');
  }
});

test('a week that has not come yet is refused outright, with no call to the database at all', async () => {
  const db = fakeDb(tables(), { rpc: CALL_BOARD_RPC });
  const realRpc = db.rpc.bind(db);
  let asked = false;
  db.rpc = (name, args) => { if (name === 'call_board_rollup') asked = true; return realRpc(name, args); };
  const d = await run(db, ADMIN, { weekOf: '2026-08-10' });                     // a Monday after NOW's week
  assert.equal(d.ok, false);
  assert.equal(asked, false, 'nothing is read for a week that has not happened: there is nothing yet to rank');
  assert.match(d.note, /haijafika|has not come/);
});

test('a past week is read as that week, scoped by its own Monday-to-Sunday range', async () => {
  const t = tables();
  t.call_logs.push(L('p1', 'PAST P', 'KONGOWE', '0711100001', '2026-07-13', { duration: 30, portfolio: true, ref: 'P1' }));   // the Monday of the week before
  const thisWeek = await run(fakeDb(t, { rpc: CALL_BOARD_RPC }), ADMIN, {});
  assert.ok(!thisWeek.rows.some(r => r.name === 'PAST P'), 'not in this week\'s own board');
  const lastWeek = await run(fakeDb(t, { rpc: CALL_BOARD_RPC }), ADMIN, { weekOf: '2026-07-13' });
  assert.equal(lastWeek.ok, true);
  assert.ok(lastWeek.rows.some(r => r.name === 'PAST P'), 'found on the week it was asked for');
  assert.equal(lastWeek.weekOf, '2026-07-13');
});

test('a viewer with no hopeadmin tab is refused at the one door, before anything is read', async () => {
  await assert.rejects(run(fakeDb(tables(), { rpc: CALL_BOARD_RPC }), NO_TAB));
});

test('it is a read: not on the view-only wall, and a view-only code may use it', async () => {
  assert.ok(!AUDITED.has('hopeAdminLeaderboard'));
});

test('two requests for the same week share one answer (cachedAnswer): the function is asked once', async () => {
  const db = fakeDb(tables(), { rpc: CALL_BOARD_RPC });
  const realRpc = db.rpc.bind(db);
  let asks = 0;
  db.rpc = (name, args) => { if (name === 'call_board_rollup') asks++; return realRpc(name, args); };
  await run(db, ADMIN); await run(db, ADMIN);
  assert.equal(asks, 1);
});
