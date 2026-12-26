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

/* ------------------------------------------------------------------------------------------------------------------------------------------------
   WHO EACH NAME IS: THE TEAM COLUMN AND THE ZONE - GMO COLUMN (handbook Part 327).

     "At hope admin - add 2 columns - 1. team column which shows team or role if leader and 2. zone + GMO name in the same column, the headers stay on single
      english language so that columns are not wide, so the role column has been modified" ... "at hope admin am talking of Top 50 Maafisa wa Shambani / Top 50
      Field Officers"                                                                                                              -- the owner, 26 Dec 2026

   A made-up company: two zones, DAR SOUTH (one GMO; one of its teams has an EMPTY zone cell and takes its GMO's) and LAKE (two GMOs), a team with nobody and
   nothing, a team whose GMO is named on teams of two zones (so it has no zone to give), a manager, a GMO, an OPM over both zones and a head-office code. */
const TM = (team, o = {}) => ({ team, zone: '', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, legal: null, collection: null, ...o });
const WHO_TEAMS = () => [
  TM('KONGOWE', { zone: 'DAR SOUTH', gmo: 'GRACE GMO', manager: 'MUSA MANAGER', opm: 'OMAR OPM' }),
  TM('MBAGALA', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' }),                    // no ZONE cell of its own: its GMO's other team carries DAR SOUTH
  TM('GEITA', { zone: 'LAKE', gmo: 'PAUL GMO', opm: 'OMAR OPM' }),
  TM('KATORO', { zone: 'LAKE', gmo: 'PETER GMO' }),                                // a second GMO in the same zone
  TM('LINDI', { gmo: '-' }),                                                       // nobody and nothing
  TM('NORTH ONE', { zone: 'NORTH', gmo: 'WIDE GMO' }), TM('COAST ONE', { zone: 'COAST', gmo: 'WIDE GMO' }),
  TM('BETWEEN', { gmo: 'WIDE GMO' }),                                              // its GMO is named on teams of two zones: no one zone to give
];
const WHO_CODES = () => [
  { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [] },
  { code: 'G1', name: 'GRACE GMO', role: 'GMO', teams: ['KONGOWE', 'MBAGALA'], tabs: [] },
  { code: 'M1', name: 'MUSA MANAGER', role: 'MANAGER', teams: ['KONGOWE', 'MBAGALA'], tabs: [] },
  { code: 'O1', name: 'OMAR OPM', role: 'OPM', teams: [], tabs: [] },
  { code: 'H1', name: 'HELEN HQ', role: 'PMO DATA', teams: [], tabs: [] },
  { code: 'C1', name: 'CODE ONLY', role: 'CREDIT', teams: ['GEITA'], tabs: [] },
];
const U = (name, team, role, o = {}) => ({ user_id: 'U-' + name.replace(/\W/g, ''), name, team, role, is_leader: false, active: true, registered_at: '2026-06-01T08:00:00Z', last_sync: '2026-07-23T08:00:00Z', ...o });
let seq = 0;
/** `n` different portfolio numbers spoken to this week by `officer`, filed under `team`. */
const reach = (officer, team, n) => Array.from({ length: n }, () => { seq++; return L('w' + seq, officer, team, '0755' + String(100000 + seq), TODAY, { duration: 30, portfolio: true, ref: 'W' + seq }); });
function who(over = {}) {
  const users = [
    U('ANNA OFFICER', 'KONGOWE', 'Field Officer'), U('BEN OFFICER', 'MBAGALA', 'Field Officer'), U('CAT OFFICER', 'GEITA', 'Field Officer'),
    U('DAN OFFICER', 'KATORO', 'Field Officer'), U('EVA OFFICER', 'LINDI', 'Field Officer'), U('FAY OFFICER', 'BETWEEN', 'Field Officer'),
    U('GUS OFFICER', 'NOWHERE', 'Field Officer'),
    U('MUSA MANAGER', 'KONGOWE', 'TEAM LEADER', { is_leader: true }),                // registered under an older role: the access code says MANAGER now
    U('GRACE GMO', 'KONGOWE', 'GMO', { is_leader: true }), U('OMAR OPM', null, 'OPM', { is_leader: true }), U('HELEN HQ', null, 'PMO DATA', { is_leader: true }),
    U('LEFT LEADER', 'GEITA', 'RECOVERY', { is_leader: true }),                      // a leader whose access code is gone and whom no team names
  ];
  const logs = [].concat(
    reach('ANNA OFFICER', 'KONGOWE', 12), reach('BEN OFFICER', 'MBAGALA', 11), reach('CAT OFFICER', 'GEITA', 10), reach('DAN OFFICER', 'KATORO', 9),
    reach('EVA OFFICER', 'LINDI', 8), reach('FAY OFFICER', 'BETWEEN', 7), reach('GUS OFFICER', 'NOWHERE', 6), reach('MUSA MANAGER', 'KONGOWE', 5),
    reach('GRACE GMO', 'KONGOWE', 4), reach('OMAR OPM', null, 3), reach('HELEN HQ', null, 2), reach('LEFT LEADER', 'GEITA', 1),
    reach('CODE ONLY', 'GEITA', 1), reach('NOBODY KNOWN', 'KATORO', 1));
  return { call_logs: logs, call_users: users, teams: WHO_TEAMS(), access_codes: WHO_CODES(), ...over };
}
const cells = d => Object.fromEntries(d.rows.map(r => [r.name, [r.teamOrRole, r.zoneGmo]]));

test('AN OFFICER shows the TEAM, and the zone with the GMO of THAT team: a team with an empty ZONE cell is in its GMO\'s zone, and two GMOs of one zone are never both printed', async () => {
  const d = await run(fakeDb(who(), { rpc: CALL_BOARD_RPC }));
  assert.equal(d.ok, true);
  assert.equal(d.placeNote, undefined, 'nothing to say when Teams & Staff was read');
  const c = cells(d);
  assert.deepEqual(c['ANNA OFFICER'], ['KONGOWE', 'DAR SOUTH - GRACE GMO']);
  assert.deepEqual(c['BEN OFFICER'], ['MBAGALA', 'DAR SOUTH - GRACE GMO'], 'the zone is the GMO\'s: nobody typed one on the team');
  assert.deepEqual(c['CAT OFFICER'], ['GEITA', 'LAKE - PAUL GMO']);
  assert.deepEqual(c['DAN OFFICER'], ['KATORO', 'LAKE - PETER GMO'], 'the officer\'s own GMO, not every GMO of the zone');
});

test('A LEADER shows the ROLE where an officer shows the team: the role of the access code that carries the name (not the older one the phone registered with), and the zone of the teams that name them', async () => {
  const c = cells(await run(fakeDb(who(), { rpc: CALL_BOARD_RPC })));
  assert.deepEqual(c['MUSA MANAGER'], ['MANAGER', 'DAR SOUTH - GRACE GMO'], 'registered as TEAM LEADER; the access code reads MANAGER now');
  assert.deepEqual(c['GRACE GMO'], ['GMO', 'DAR SOUTH - GRACE GMO'], 'a GMO\'s own row carries the zone\'s own words, as the lists a zone is picked from do');
  assert.deepEqual(c['OMAR OPM'], ['OPM', 'DAR SOUTH, LAKE - GRACE GMO / PAUL GMO'], 'over two zones: both, and the GMO of each of the teams that name them');
  assert.deepEqual(c['HELEN HQ'], ['PMO DATA', 'HQ'], 'a code over every team that no team names is the head office');
});

test('NOTHING IS GUESSED: what is not known is an empty cell (the page draws a dash), and a GMO over two zones gives no zone', async () => {
  const c = cells(await run(fakeDb(who(), { rpc: CALL_BOARD_RPC })));
  assert.deepEqual(c['EVA OFFICER'], ['LINDI', ''], 'a team with no zone and a dash for its GMO');
  assert.deepEqual(c['GUS OFFICER'], ['NOWHERE', ''], 'a team Teams & Staff does not hold');
  assert.deepEqual(c['FAY OFFICER'], ['BETWEEN', '\u2014 - WIDE GMO'], 'the GMO is known; the zone is not, because that GMO is named on teams of two zones');
  assert.deepEqual(c['LEFT LEADER'], ['RECOVERY', 'LAKE - PAUL GMO'], 'a leader no code carries and no team names: the role the phone registered with, and the zone of the team it is registered on');
  assert.deepEqual(c['CODE ONLY'], ['CREDIT', 'LAKE - PAUL GMO'], 'no registration, but an access code carries the name: a leader, by that code\'s role and teams');
  assert.deepEqual(c['NOBODY KNOWN'], ['KATORO', 'LAKE - PETER GMO'], 'no registration and no code: the team the week\'s calls were filed under');
});

test('A NAME WITH TWO REGISTRATIONS speaks through ONE of them, whatever order the database returns them in: not switched off first, then the later sync', async () => {
  const make = (rows) => { const w = who(); w.call_users = w.call_users.filter(u => u.name !== 'ANNA OFFICER').concat(rows); return w; };
  // promoted: the old officer registration was never switched off, the newer phone signs in as a leader
  const old = U('ANNA OFFICER', 'KONGOWE', 'Field Officer', { user_id: 'U-old', last_sync: '2026-07-01T08:00:00Z' });
  const now = U('ANNA OFFICER', 'KONGOWE', 'RECOVERY', { user_id: 'U-new', is_leader: true, last_sync: '2026-07-23T08:00:00Z' });
  for (const rows of [[old, now], [now, old]]) {
    const r = (await run(fakeDb(make(rows), { rpc: CALL_BOARD_RPC }))).rows.find(x => x.name === 'ANNA OFFICER');
    assert.deepEqual([r.role, r.teamOrRole], ['RECOVERY', 'RECOVERY'], 'the phone that synced last speaks: a leader now');
  }
  // the newer phone was switched off: the one still on speaks, however old
  const off = { ...now, active: false };
  for (const rows of [[old, off], [off, old]]) {
    const r = (await run(fakeDb(make(rows), { rpc: CALL_BOARD_RPC }))).rows.find(x => x.name === 'ANNA OFFICER');
    assert.deepEqual([r.role, r.teamOrRole, r.zoneGmo], ['Field Officer', 'KONGOWE', 'DAR SOUTH - GRACE GMO']);
  }
});

test('THE TEAM IS THE ONE THE WEEK\'S CALLS WERE FILED UNDER: an officer moved since then is shown where they rang from that week', async () => {
  const w = who();
  w.call_users = w.call_users.map(u => (u.name === 'CAT OFFICER' ? { ...u, team: 'KONGOWE' } : u));       // registered on KONGOWE today; this week's calls were GEITA's
  assert.deepEqual(cells(await run(fakeDb(w, { rpc: CALL_BOARD_RPC })))['CAT OFFICER'], ['GEITA', 'LAKE - PAUL GMO']);
});

test('TEAMS & STAFF CANNOT BE READ: the rank is given all the same, the team is the board\'s own, the zone cell is empty and the answer SAYS so', async () => {
  const good = await run(fakeDb(who(), { rpc: CALL_BOARD_RPC }));
  const d = await run(fakeDb(who(), { rpc: CALL_BOARD_RPC, missingTables: ['teams'] }));
  assert.equal(d.ok, true);
  assert.deepEqual(d.rows.map(r => [r.name, r.reach, r.dials, r.talk]), good.rows.map(r => [r.name, r.reach, r.dials, r.talk]), 'the same list, in the same order');
  assert.match(d.placeNote, /Teams & Staff/);
  assert.ok(d.rows.every(r => r.zoneGmo === ''), 'no zone is made up');
  assert.equal(d.rows.find(r => r.name === 'ANNA OFFICER').teamOrRole, 'KONGOWE');
});

test('WHAT IT READS: cold, the function once, the registered phones once, Teams & Staff once and the access codes once, and nothing else; asked again inside the minute, nothing', async () => {
  const db = fakeDb(who(), { rpc: CALL_BOARD_RPC });
  const seen = [];
  const from = db.from.bind(db), rpc = db.rpc.bind(db);
  db.from = name => { seen.push(name); return from(name); };
  db.rpc = (name, args) => { seen.push('rpc:' + name); return rpc(name, args); };
  await run(db, ADMIN);
  assert.deepEqual(seen.slice().sort(), ['access_codes', 'call_users', 'rpc:call_board_rollup', 'teams']);
  seen.length = 0;
  await run(db, ADMIN, {}, NOW + 5000);
  assert.deepEqual(seen, []);
});

test('THE ROWS CARRY EXACTLY WHAT THE PAGE DRAWS, and never a phone, a staff ID or a code', async () => {
  const d = await run(fakeDb(who(), { rpc: CALL_BOARD_RPC }));
  for (const r of d.rows) assert.deepEqual(Object.keys(r), ['name', 'role', 'teamOrRole', 'zoneGmo', 'reach', 'dials', 'talk']);
  const text = JSON.stringify(d);
  for (const c of WHO_CODES()) assert.ok(!new RegExp('"' + c.code + '"').test(text), 'an access code is in the answer: ' + c.code);
});

/* ------------------------------------------------------------------------------------------------------------------------------------------------
   THE ROLE SORTER (handbook Part 330).

     "Role sorter infront of the phrase (Top 50 Maafisa wa Shambani / Top 50 Field Officers) please"                              -- the owner, 26 Dec 2026

   A role asked for is answered with THE FIFTY OF THAT ROLE, ranked among that role: the cut is the server's, so the role of every ranked name is worked out
   before it. The made-up company above, and a bigger one where every manager is below fifty officers. */
const ROLE_KEYS = ['ok', 'pf', 'rows', 'weekOf', 'weekEnd', 'thisWeek', 'total', 'cut', 'all', 'roles', 'role'];
test('THE ROLES OF THE WEEK: every role among the names that reached somebody, with how many, A to Z; an officer is a FIELD OFFICER whatever word the phone registered with; everybody is the list as it always was', async () => {
  const d = await run(fakeDb(who(), { rpc: CALL_BOARD_RPC }));
  assert.deepEqual(Object.keys(d), ROLE_KEYS, 'the answer\'s own fields, and nothing else');
  assert.deepEqual(d.roles, [
    { key: 'CREDIT', label: 'CREDIT', n: 1 },                 // no registration: the access code that carries the name
    { key: 'FIELD OFFICER', label: 'FIELD OFFICER', n: 8 },   // seven phones on a team's code (registered as "Field Officer") and one name nothing knows
    { key: 'GMO', label: 'GMO', n: 1 },
    { key: 'MANAGER', label: 'MANAGER', n: 1 },               // registered as TEAM LEADER; the access code reads MANAGER
    { key: 'OPM', label: 'OPM', n: 1 },
    { key: 'PMO DATA', label: 'PMO DATA', n: 1 },
    { key: 'RECOVERY', label: 'RECOVERY', n: 1 },             // a leader no code carries: the role the phone registered with
  ]);
  assert.equal(d.role, '', 'no role asked for: everybody');
  assert.equal(d.all, 14); assert.equal(d.total, 14); assert.equal(d.cut, false);
  assert.equal(d.roles.reduce((s, r) => s + r.n, 0), d.all, 'every name is under exactly one role');
  assert.equal(d.rows.length, 14);
});

/** Fifty-five officers who each reached four to seven customers, and three managers who reached three, two and one: no manager is in everybody's fifty. */
function big() {
  const w = who();
  const users = [], logs = [];
  for (let i = 0; i < 55; i++) { const name = 'OFFICER ' + String(i).padStart(2, '0'); users.push(U(name, 'KONGOWE', 'Field Officer')); logs.push(...reach(name, 'KONGOWE', 4 + (i % 4))); }
  [['MGR THREE', 3, 'Manager'], ['MGR TWO', 2, ' MANAGER '], ['MGR ONE', 1, 'manager']].forEach(([name, n, spelt], i) => {
    users.push(U(name, 'GEITA', 'TEAM LEADER', { is_leader: true })); logs.push(...reach(name, 'GEITA', n));
    w.access_codes.push({ code: 'MG' + i, name, role: spelt, teams: ['GEITA'], tabs: [] });           // one role, spelt three ways
  });
  return { ...w, call_users: users, call_logs: logs };
}
test('A ROLE ASKED FOR IS THE FIFTY OF THAT ROLE, RANKED AMONG THAT ROLE: three managers who are below fifty officers are on nobody\'s fifty, and are the whole of the managers\' list, in their own order', async () => {
  const db = fakeDb(big(), { rpc: CALL_BOARD_RPC });
  const all = await run(db);
  assert.equal(all.rows.length, 50); assert.equal(all.total, 58); assert.equal(all.all, 58); assert.equal(all.cut, true);
  assert.ok(all.rows.every(r => /^OFFICER /.test(r.name)), 'everybody\'s fifty holds no manager');
  assert.deepEqual(all.roles, [{ key: 'FIELD OFFICER', label: 'FIELD OFFICER', n: 55 }, { key: 'MANAGER', label: 'MANAGER', n: 3 }], 'one role however its codes spell it');
  const mgr = await run(db, ADMIN, { role: 'MANAGER' });
  assert.deepEqual(Object.keys(mgr), ROLE_KEYS);
  assert.deepEqual(mgr.rows.map(r => [r.name, r.reach, r.teamOrRole]), [['MGR THREE', 3, 'Manager'], ['MGR TWO', 2, 'MANAGER'], ['MGR ONE', 1, 'manager']], 'ranked among the managers; the Team cell is the role as each code spells it');
  assert.equal(mgr.role, 'MANAGER'); assert.equal(mgr.total, 3); assert.equal(mgr.cut, false); assert.equal(mgr.all, 58, 'everybody is still counted for the first choice of the list');
  assert.deepEqual(mgr.roles, all.roles, 'the roles of the week are the same whichever is asked for');
  const fo = await run(db, ADMIN, { role: 'FIELD OFFICER' });
  assert.equal(fo.rows.length, 50); assert.equal(fo.total, 55); assert.equal(fo.cut, true);
  assert.deepEqual(fo.rows, all.rows, 'the officers\' fifty is everybody\'s fifty here, row for row');
  for (const r of mgr.rows.concat(fo.rows)) assert.deepEqual(Object.keys(r), ['name', 'role', 'teamOrRole', 'zoneGmo', 'reach', 'dials', 'talk'], 'a role\'s rows carry what everybody\'s rows carry');
});

test('A ROLE IS COMPARED BLANKS ASIDE AND IN ANY CASE, as Roles & access compares it: however it is asked for', async () => {
  const db = fakeDb(big(), { rpc: CALL_BOARD_RPC });
  const want = (await run(db, ADMIN, { role: 'MANAGER' })).rows.map(r => r.name);
  for (const asked of ['manager', '  Manager ', 'MANAGER', 'mAnAgEr']) {
    const d = await run(db, ADMIN, { role: asked });
    assert.deepEqual(d.rows.map(r => r.name), want, JSON.stringify(asked)); assert.equal(d.role, 'MANAGER');
  }
  for (const asked of ['field  officer', 'Field Officer']) assert.equal((await run(db, ADMIN, { role: asked })).total, 55, JSON.stringify(asked));
  for (const none of ['', '   ', null, undefined]) assert.equal((await run(db, ADMIN, { role: none })).total, 58, 'no role is everybody: ' + JSON.stringify(none));
});

test('A ROLE NOBODY OF THE WEEK CARRIES is an empty list and not an error: the roles of the week are still listed and the answer says which role it is for', async () => {
  const d = await run(fakeDb(big(), { rpc: CALL_BOARD_RPC }), ADMIN, { role: 'legal' });
  assert.equal(d.ok, true);
  assert.deepEqual(d.rows, []); assert.equal(d.total, 0); assert.equal(d.cut, false); assert.equal(d.role, 'LEGAL'); assert.equal(d.all, 58);
  assert.deepEqual(d.roles.map(r => r.key), ['FIELD OFFICER', 'MANAGER']);
  const long = await run(fakeDb(big(), { rpc: CALL_BOARD_RPC }), ADMIN, { role: 'x'.repeat(500) });
  assert.equal(long.role.length, 80, 'what is echoed back is kept short'); assert.deepEqual(long.rows, []);
});

test('A LEADER WHOSE ROLE NOBODY KNOWS stands under a key of its own, last in the list, and can be asked for; the key can be no role\'s (a role\'s key is in capitals)', async () => {
  const w = who();
  w.call_users.push(U('MYSTERY LEADER', 'GEITA', null, { is_leader: true }));
  w.call_logs.push(...reach('MYSTERY LEADER', 'GEITA', 2));
  w.call_users.push(U('ODD ONE', 'GEITA', 'unknown', { is_leader: true }));              // a role somebody really typed as the word "unknown"
  w.call_logs.push(...reach('ODD ONE', 'GEITA', 1));
  const db = fakeDb(w, { rpc: CALL_BOARD_RPC });
  const d = await run(db);
  assert.deepEqual(d.roles[d.roles.length - 1], { key: 'unknown', label: '(cheo hakijulikani / role not known)', n: 1 }, 'last, after Z');
  assert.ok(d.roles.some(r => r.key === 'UNKNOWN' && r.n === 1), 'a role typed as the word is a role like any other, in capitals');
  const one = await run(db, ADMIN, { role: 'unknown' });
  assert.deepEqual(one.rows.map(r => [r.name, r.teamOrRole]), [['MYSTERY LEADER', 'GEITA']], 'the Team cell of such a leader is the team, as before');
  assert.equal(one.role, 'unknown');
  assert.deepEqual((await run(db, ADMIN, { role: 'UNKNOWN' })).rows.map(r => r.name), ['ODD ONE']);
});

test('ANOTHER ROLE OF THE SAME WEEK READS NOTHING inside the minute: the week is kept whole and each role is cut from it', async () => {
  const db = fakeDb(big(), { rpc: CALL_BOARD_RPC });
  const seen = [];
  const from = db.from.bind(db), rpc = db.rpc.bind(db);
  db.from = name => { seen.push(name); return from(name); };
  db.rpc = (name, args) => { seen.push('rpc:' + name); return rpc(name, args); };
  await run(db, ADMIN, { role: 'MANAGER' });
  assert.deepEqual(seen.slice().sort(), ['access_codes', 'call_users', 'rpc:call_board_rollup', 'teams'], 'cold, a role costs what everybody costs: the same four reads');
  seen.length = 0;
  await run(db, ADMIN, {}, NOW + 1000); await run(db, ADMIN, { role: 'FIELD OFFICER' }, NOW + 2000); await run(db, ADMIN, { role: 'LEGAL' }, NOW + 3000); await run(db, ADMIN, { role: 'MANAGER' }, NOW + 4000);
  assert.deepEqual(seen, []);
});

test('WHAT IS KEPT IS NEVER CHANGED BY AN ANSWER: a role\'s answer, then everybody\'s, then the role\'s again are each what they were', async () => {
  const db = fakeDb(big(), { rpc: CALL_BOARD_RPC });
  const a = JSON.stringify(await run(db, ADMIN, { role: 'MANAGER' }));
  const b = JSON.stringify(await run(db, ADMIN, {}, NOW + 1000));
  assert.equal(JSON.stringify(await run(db, ADMIN, { role: 'MANAGER' }, NOW + 2000)), a);
  assert.equal(JSON.stringify(await run(db, ADMIN, {}, NOW + 3000)), b);
});

test('TEAMS & STAFF CANNOT BE READ: the roles are the ones the phones registered with, and the answer SAYS so', async () => {
  const d = await run(fakeDb(who(), { rpc: CALL_BOARD_RPC, missingTables: ['teams'] }));
  assert.match(d.placeNote, /roles are the ones the phones registered with/);
  assert.match(d.placeNote, /vyeo ni vile simu zilivyojisajili navyo/);
  const keys = d.roles.map(r => r.key);
  assert.ok(keys.includes('TEAM LEADER') && !keys.includes('MANAGER'), 'the manager\'s phone registered as TEAM LEADER, and no access code was read to say otherwise: ' + keys.join(', '));
  assert.equal(d.roles.reduce((s, r) => s + r.n, 0), d.all);
});

test('THE SORTER IS THE SAME FOR EVERYBODY WHO HOLDS THE TAB, tells nothing but a role and a count, and a role\'s answer carries no code either', async () => {
  const admin = await run(fakeDb(big(), { rpc: CALL_BOARD_RPC }), ADMIN, { role: 'MANAGER' });
  const gmo = await run(fakeDb(big(), { rpc: CALL_BOARD_RPC }), NOT_ADMIN, { role: 'MANAGER' });
  assert.deepEqual(gmo, admin, 'company-wide, like the list itself');
  for (const r of admin.roles) assert.deepEqual(Object.keys(r), ['key', 'label', 'n']);
  const text = JSON.stringify(admin);
  for (const c of big().access_codes) assert.ok(!new RegExp('"' + c.code + '"').test(text), 'an access code is in the answer: ' + c.code);
  await assert.rejects(run(fakeDb(big(), { rpc: CALL_BOARD_RPC }), NO_TAB, { role: 'MANAGER' }), 'no tab, no answer: a role does not open the door');
});

test('A WEEK THAT CANNOT BE HAD is answered as before, whatever role was asked for: withheld with its note, and nothing about roles', async () => {
  const d = await run(fakeDb(big(), { rpc: CALL_BOARD_088_RPC }), ADMIN, { role: 'MANAGER' });
  assert.equal(d.ok, false); assert.equal(d.pf, false); assert.match(d.note, /RUN-ME-092/); assert.equal(d.roles, undefined);
  const future = await run(fakeDb(big(), { rpc: CALL_BOARD_RPC }), ADMIN, { weekOf: '2026-08-10', role: 'MANAGER' });
  assert.equal(future.ok, false); assert.match(future.note, /has not come/);
});
