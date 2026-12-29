/* THE PERSON'S OWN POINTS UNDER THE STARS (handbook Part 287). The owner, 22 Dec 2026:

     "At opening the star reating details - points update should show there too"

   The phone asks for them with a tap (api_callMyPoints): THIS week so far, for the person the handset is registered to, by the SAME facts and
   rules as the Points report (held equal here: a second sum would drift). Every name and number below is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');
const { callApi, boardRowsFromLogs } = await import('../api/_lib/call-core.js');

const NOW = Date.parse('2026-12-16T09:00:00Z');       // a Wednesday: this week began Monday 14 Dec
const WEEK = '2026-12-14';
const LAST = '2026-12-09';

const T = (team, o = {}) => ({ team, zone: 'DAR EAST', team_code: team.slice(0, 3) + ' 1', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, ...o });
const PM = (metric, name, value, basis) => ({ period: 'week', period_start: WEEK, metric, scope: 'team', name, value, basis, pct: null });
const U = (user_id, name, role, dev, team = 'KONGOWE') => ({ user_id, name, role, team, device_id: dev, phone: '2557000000' + user_id.slice(1), active: true });
let seq = 0;
const L = (user_id, officer, day, phone, duration, o = {}) => ({ id: 'C' + (++seq), user_id, officer, team: 'KONGOWE', phone, direction: 'OUT', call_date: day, call_time: '10:00:00', duration, portfolio: true, match_type: 'CUSTOMER', ref: 'R' + phone, customer: 'MTEJA', synced_at: day + 'T10:00:00.000Z', outcome: 'CONNECTED', category: 'DEFAULTER', ...o });
const CK = (name, day, item, late = false) => ({ day, weekday: 'Mon', code: 'X', name, role: 'FIELD OFFICER', item_id: item, activity: 'ACT', cutoff: '10:00', ticked_at: day + 'T08:00:00.000Z', late, photo: null, photo_bytes: 0, photo_at: null, created_at: day + 'T07:00:00.000Z' });
const LADDER = JSON.stringify({ '*': [{ level: 'BRONZE', min: 20, bonus: 5000 }, { level: 'SILVER', min: 100, bonus: 9000 }, { level: 'GOLD', min: 150, bonus: 12000, need: { source: 'checklist', min: 20 } }] });

/* THE WEEK, BY HAND (default weights: a call 1, a percentage point 1, a task on time 4, late 2, a follow-up customer 10):
     ASHA OFFICER  2 handsets: calls 3 (a number once a day; a short, a missed and an other-number call are nothing), tasks 2 on time + 1 late = 10,
                   1 verified follow-up customer = 10 -> 23: BRONZE, SILVER at 100
     GRACE GMO     leads KONGOWE: sales 80, collection 90 = 170, 1 call -> 171
     NEEMA OFFICER rang only a number that is no customer's -> calls 0 (measured), total 0
     HOSEA OFFICER nothing at all -> nothing measured */
const book = (extra = {}) => ({
  settings: [{ key: 'POINTS_LADDERS', value: LADDER }],
  teams: [T('KONGOWE', { gmo: 'GRACE GMO' }), T('MBEZI')],
  access_codes: [], staff_registry: [], audit_log: [], points_payouts: [], points_call_weeks: [],
  performance_records: [PM('sales', 'KONGOWE', 80, 100), PM('collection', 'KONGOWE', 90, 100), PM('sales', 'MBEZI', 10, 100),
    { period: 'week', period_start: '2026-12-07', metric: 'sales', scope: 'team', name: 'KONGOWE', value: 999, basis: 100, pct: null }],
  call_users: [U('U1', 'ASHA OFFICER', 'FIELD OFFICER', 'DEV-A'), U('U2', 'Asha Officer', 'FIELD OFFICER', 'DEV-A2'), U('U3', 'PILI OFFICER', 'FIELD OFFICER', 'DEV-B'),
    U('U4', 'GRACE GMO', 'GMO', 'DEV-G'), U('U5', 'HOSEA OFFICER', 'FIELD OFFICER', 'DEV-H'), U('U6', 'NEEMA OFFICER', 'FIELD OFFICER', 'DEV-N'), U('U7', 'OMARI OFFICER', 'SIMU IMEPOTEA', 'DEV-L')],
  call_logs: [
    L('U1', 'ASHA OFFICER', '2026-12-14', '255711000001', 30), L('U1', 'ASHA OFFICER', '2026-12-14', '255711000001', 40),            // one number, one day: one call
    L('U1', 'ASHA OFFICER', '2026-12-14', '255711000002', 4),                                                                        // too short
    L('U1', 'ASHA OFFICER', '2026-12-14', '255711000003', 50, { portfolio: false, match_type: null, ref: null, category: null }),    // no customer's number
    L('U1', 'ASHA OFFICER', '2026-12-15', '255711000001', 20),                                                                       // another day: one more
    L('U1', 'ASHA OFFICER', '2026-12-15', '255711000004', 10, { outcome: 'MISSED' }),
    L('U1', 'ASHA OFFICER', LAST, '255711000005', 60),                                                                               // last week
    L('U2', 'Asha Officer', '2026-12-16', '255711000006', 60),                                                                       // her second handset
    L('U3', 'PILI OFFICER', '2026-12-16', '255711000007', 100),
    L('U4', 'GRACE GMO', '2026-12-16', '255711000008', 30),
    L('U6', 'NEEMA OFFICER', '2026-12-16', '255711000009', 30, { portfolio: false, match_type: null, ref: null, category: null }),
  ],
  checklist_entries: [CK('ASHA OFFICER', '2026-12-14', 1), CK('ASHA OFFICER', '2026-12-15', 1), CK('ASHA OFFICER', '2026-12-16', 1, true), CK('PILI OFFICER', '2026-12-14', 1), CK('ASHA OFFICER', LAST, 1)],
  followup_photos: [{ id: 'p1', ref: 'R1', docket_key: null, team: 'KONGOWE', party: 'C', photo: 'PIC', taken_by: 'ASHA OFFICER', taken_at: '2026-12-15T10:00:00.000Z', imprest_id: 'imp1' }],
  followup_visit_checks: [{ imprest_id: 'imp1', ref: 'R1', verdict: 'verified', note: null, taken_by: 'ASHA OFFICER', team: 'KONGOWE', visit_day: '2026-12-15', checked_by: 'PMO', checked_at: '2026-12-15T12:00:00.000Z' }],
  ...extra,
});
/* The database's call board, worked out by the page's own function over the same rows (tools/db-checks/call-board-portfolio.mjs holds the SQL to it). */
const BOARD = (store, a) => {
  const logs = (store.call_logs ? store.call_logs.rows : []).filter(r => r.call_date >= a.p_from && r.call_date <= a.p_to);
  return { w: boardRowsFromLogs(logs, a.p_from, a.p_to, 5), t: boardRowsFromLogs(logs, a.p_day, a.p_day, 5), min: 5, pf: true };
};
const mk = (extra, opts = {}) => fakeDb(book(extra), { rpc: { call_board_rollup: BOARD }, ...opts });
const ask = (db, dev, now = NOW) => callApi(db, 'api_callMyPoints', [dev], now);
const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'pointsrep'], allTabs: true };
const reportRow = async (db, name) => (await portalApi(db, ADMIN, 'pointsReport', { weekOf: WEEK }, NOW)).rows.find(r => r.name.toUpperCase().replace(/\s+/g, ' ') === name);

test('AN OFFICER SEES THEIR OWN WEEK, AND IT IS THE REPORT\'S ROW: both handsets, a number once a day, short and missed and other numbers nothing', async () => {
  const db = mk();
  const mine = await ask(db, 'DEV-A');
  assert.equal(mine.ok, true);
  assert.equal(mine.weekOf, WEEK);
  assert.deepEqual(mine.parts, { calls: 3, performance: null, checklist: 10, followup: 10 });
  assert.equal(mine.total, 23);
  assert.equal(mine.level, 'BRONZE');
  assert.deepEqual(mine.next, { level: 'SILVER', min: 100, gap: 77, need: null });
  assert.equal(mine.leader, false);
  const r = await reportRow(mk(), 'ASHA OFFICER');
  assert.deepEqual(mine.parts, r.parts, 'the same four figures as the Points report');
  assert.deepEqual([mine.total, mine.level], [r.total, r.level]);
  assert.ok(!/bonus|amount|5000|9000|TZS/i.test(JSON.stringify(mine)), 'no money travels to the phone');
});

test('A LEADER\'S PERFORMANCE COMES FROM THE TEAMS THE SHEET NAMES THEM ON, and only those', async () => {
  const g = await ask(mk(), 'DEV-G');
  assert.equal(g.leader, true);
  assert.deepEqual(g.parts, { calls: 1, performance: 170, checklist: null, followup: null });
  assert.equal(g.total, 171);
  const r = await reportRow(mk(), 'GRACE GMO');
  assert.deepEqual(g.parts, r.parts);
});

/* THE PMO COLLECTION OFFICER (handbook Part 324; the owner, 26 Dec 2026: "The last column of teams and staff table is PMO COLLECTION!"). Their teams are on their access code, which the registry of teams
   lays over the sheet's Collection column, so their card finds them as it finds every other leader: the ONE read of the week's record, for their own teams, on their own tap. */
const PMO_BOOK = () => ({ access_codes: [{ code: 'PC-ONE', name: 'COLETHA PMO', role: 'PMO COLLECTION', teams: ['KONGOWE', 'MBEZI'], tabs: [] }],
  call_users: book().call_users.concat([U('U8', 'COLETHA PMO', 'PMO COLLECTION', 'DEV-C')]),
  call_logs: book().call_logs.concat([L('U8', 'COLETHA PMO', '2026-12-16', '255711000010', 30)]) });      // one customer talked to, as the GMO of this book has
const tablesAsked = async (db, dev) => {
  const seen = [];
  const from = db.from.bind(db);
  db.from = name => { const q = from(name); const inQ = q.in.bind(q); seen.push({ name, ins: [] }); const at = seen[seen.length - 1]; q.in = (k, v) => { at.ins.push([k, v]); return inQ(k, v); }; return q; };
  const out = await ask(db, dev);
  return { out, seen };
};

test('A PMO COLLECTION OFFICER\'S CARD: the teams on their access code give the performance line, the figures are the report\'s row, and the card reads what a GMO\'s card reads and no more', async () => {
  const { out: c, seen } = await tablesAsked(mk(PMO_BOOK()), 'DEV-C');
  assert.equal(c.ok, true); assert.equal(c.leader, true, 'the card shows them the performance line');
  assert.deepEqual(c.parts, { calls: 1, performance: 90, checklist: null, followup: null }, 'collection 90 of 100 of her two teams and no other: PMO Collection is paid by its own work, sales are not hers (handbook Part 354)');
  const perf = seen.filter(s => s.name === 'performance_records');
  assert.equal(perf.length, 1, 'ONE read of the week\'s record');
  assert.deepEqual(perf[0].ins.filter(([k]) => k === 'name').map(([, v]) => [...new Set(v.map(x => String(x).trim().toUpperCase()))].sort()), [['KONGOWE', 'MBEZI']], 'narrowed to her own teams at the database');
  const r = await reportRow(mk(PMO_BOOK()), 'COLETHA PMO');
  assert.equal(r.role, 'PMO COLLECTION'); assert.deepEqual(c.parts, r.parts, 'the same four figures as the Points report');
  const gmo = await tablesAsked(mk(PMO_BOOK()), 'DEV-G');
  const names = x => x.seen.map(s => s.name).sort();
  assert.deepEqual(names({ seen }), names(gmo), 'table for table, the reads of every other leader\'s card');
  assert.ok(!/bonus|amount|TZS/i.test(JSON.stringify(c)), 'no money travels to the phone');
});

test('A PMO COLLECTION OFFICER WHOSE CODE NAMES NO TEAM is no leader: no performance line and no read of the week\'s record; an officer\'s card is as it was', async () => {
  const b = PMO_BOOK(); b.access_codes[0].teams = [];
  const { out: c, seen } = await tablesAsked(mk(b), 'DEV-C');
  assert.equal(c.leader, false); assert.equal(c.parts.performance, null);
  assert.equal(seen.filter(s => s.name === 'performance_records').length, 0);
  const a = await tablesAsked(mk(PMO_BOOK()), 'DEV-A');
  assert.equal(a.out.leader, false); assert.equal(a.seen.filter(s => s.name === 'performance_records').length, 0, 'an officer\'s card reads no team\'s week');
  assert.deepEqual(a.out.parts, { calls: 3, performance: null, checklist: 10, followup: 10 });
});

test('CALLS TO NO CUSTOMER ARE A NOUGHT, NOTHING AT ALL IS NOT MEASURED, and the first level is still shown', async () => {
  const n = await ask(mk(), 'DEV-N');
  assert.deepEqual([n.parts.calls, n.total], [0, 0]);
  const h = await ask(mk(), 'DEV-H');
  assert.deepEqual([h.parts.calls, h.total, h.level], [null, null, null]);
  assert.deepEqual(h.next, { level: 'BRONZE', min: 20, gap: 20, need: null });
});

test('A NAME ON THE BLACKLIST is shown its points and no level, and is told nothing about the list', async () => {
  const b = await ask(mk({ settings: [{ key: 'POINTS_LADDERS', value: LADDER }, { key: 'POINTS_BLACKLIST', value: '["ASHA OFFICER"]' }] }), 'DEV-A');
  assert.deepEqual([b.total, b.level, b.next, b.locked], [23, null, null, []]);
  assert.ok(!/black|zuiw/i.test(JSON.stringify(b)));
});

test('NO LADDER SAVED: points, no level and nothing next', async () => {
  const a = await ask(mk({ settings: [] }), 'DEV-A');
  assert.deepEqual([a.total, a.level, a.next], [23, null, null]);
});

test('WHAT IS READ IS THE PERSON\'S OWN, at the database, and nothing again for a minute', async () => {
  const db = mk();
  const seen = [];
  const from = db.from.bind(db);
  db.from = name => { const q = from(name); const inQ = q.in.bind(q), il = q.ilike.bind(q);
    seen.push({ name, ins: [], likes: [] }); const at = seen[seen.length - 1];
    q.in = (k, v) => { at.ins.push([k, v]); return inQ(k, v); };
    q.ilike = (k, v) => { at.likes.push([k, v]); return il(k, v); };
    return q; };
  await ask(db, 'DEV-A');
  const logs = seen.filter(s => s.name === 'call_logs');
  assert.ok(logs.length >= 1 && logs.every(s => s.ins.some(([k, v]) => k === 'user_id' && v.slice().sort().join() === 'U1,U2')), 'the call log is read by their own handsets only');
  assert.ok(seen.filter(s => s.name === 'checklist_entries').every(s => s.likes.some(([k, v]) => k === 'name' && v === 'ASHA OFFICER')), 'the checklist by their name');
  assert.ok(!seen.some(s => s.name === 'points_call_weeks' || s.name === 'points_payouts'), 'nothing that is only the report\'s');
  const n = seen.length;
  await ask(db, 'DEV-A', NOW + 30000);
  assert.equal(seen.slice(n).filter(s => s.name !== 'call_users').length, 0, 'the second look within a minute reads only who is asking');
  await ask(db, 'DEV-A', NOW + 61000);
  assert.ok(seen.slice(n).some(s => s.name === 'call_logs'), 'after a minute they are worked out again');
});

test('THE DOOR: an unregistered handset is told to sign in, a lost phone is told nothing', async () => {
  assert.deepEqual(await ask(mk(), 'DEV-X'), { ok: false, error: 'DEVICE_NOT_REGISTERED' });
  await assert.rejects(ask(mk(), 'DEV-L'), e => e.status === 503);
});

test('A CALL LOG THAT CANNOT BE READ says so and claims no calls', async () => {
  const db = mk({}, { missingColumns: { call_logs: ['portfolio'] } });
  const a = await ask(db, 'DEV-A');
  assert.equal(a.states.calls, 'late');
  assert.equal(a.parts.calls, null);
  assert.deepEqual([a.parts.checklist, a.parts.followup], [10, 10], 'the rest is still counted');
});

/* LAST WEEK BESIDE THIS WEEK (handbook Part 368). The owner, 29 Dec 2026: "two left and right widgets of last and current week starrs and level ... we may have them shadowed like below
   embossing that shows last week achievement". Last week is the Monday job's own record of the finished week's points; this week is the figures already read for the card. */
const LASTMON = '2026-12-07';
const facts = (o = {}) => ({ calls: null, dials: null, talkSecs: null, perf: null, onTime: null, late: null, followup: null, followupPaid: null, followupWaiting: null, ...o });
const RECORD = rows => [{ week_start: LASTMON, kind: 'points', locked_at: '2026-12-14T01:05:00.000Z', locked_by: 'AUTO', data: { rows, sources: {} } }];
const ROWS = [
  { key: 'ASHA OFFICER', name: 'ASHA OFFICER', role: 'FIELD OFFICER', roles: ['FIELD OFFICER'], officer: true, teams: '', place: 'KONGOWE', facts: facts({ calls: 30, dials: 40, talkSecs: 100, onTime: 5, late: 0, followup: 1 }) },
  { key: 'GRACE GMO', name: 'GRACE GMO', role: 'GMO', roles: ['GMO'], officer: false, teams: 'KONGOWE', place: null, facts: facts({ calls: 2, dials: 2, talkSecs: 60, perf: { sales: 90, collection: 95, recovery: null } }) },
];

test('LAST WEEK BESIDE THIS WEEK: an officer\'s and a leader\'s level of last week come off the record, by today\'s weights and levels; no money travels', async () => {
  const a = await ask(mk({ bonus_weeks: RECORD(ROWS) }), 'DEV-A');
  assert.deepEqual(a.last, { weekOf: LASTMON, total: 60, level: 'BRONZE', open: true });      // 30 calls + 5 tasks on time at 4 + 1 follow-up at 10
  assert.equal(a.perf, null, 'an officer has no team results of their own');
  assert.equal(a.perfAt, null);
  const g = await ask(mk({ bonus_weeks: RECORD(ROWS) }), 'DEV-G');
  assert.deepEqual(g.last, { weekOf: LASTMON, total: 187, level: 'SILVER', open: true });      // 2 calls + 90 + 95; GOLD also needs the checklist
  assert.deepEqual(g.perf, { sales: 80, collection: 90, recovery: null, pct: 85, stars: 3 }, 'this week so far, the average of what is measured');
  assert.equal(g.perfAt, null, 'a row with no stamp says no time');
  assert.ok(!/bonus|amount|TZS|5000|9000/i.test(JSON.stringify([a, g])), 'no money travels to the phone');
});

test('LAST WEEK IS NEVER MADE UP: no record, a person not in it or no table is said so, and the card still answers', async () => {
  assert.equal((await ask(mk(), 'DEV-A')).last, null, 'no record of that week');
  assert.equal((await ask(mk({ bonus_weeks: RECORD(ROWS) }), 'DEV-H')).last, null, 'nothing of this person in it');
  const quiet = console.error; console.error = () => {};
  try {
    const x = await ask(mk({}, { missingTables: ['bonus_weeks'] }), 'DEV-A');
    assert.deepEqual([x.ok, x.total, x.last], [true, 23, null]);
  } finally { console.error = quiet; }
  const off = await ask(mk({ bonus_weeks: RECORD(ROWS), settings: [{ key: 'POINTS_LADDERS', value: LADDER }, { key: 'POINTS_BLACKLIST', value: '["ASHA OFFICER"]' }] }), 'DEV-A');
  assert.deepEqual([off.last.total, off.last.level, off.last.open], [60, null, false], 'a name held back is shown no level for last week either, and is not told why');
});

test('A WEEK IN WHICH NOTHING IS BOOKED YET IS NOT MEASURED, never 0% of the sales target; the newest stamp of the rows is what is said', async () => {
  const none = await ask(mk({ performance_records: [{ ...PM('sales', 'KONGOWE', 0, 100), recorded_at: '2026-12-14T01:05:00.000Z' }] }), 'DEV-G');
  assert.deepEqual(none.perf, { sales: null, collection: null, recovery: null, pct: null, stars: null });
  assert.equal(none.perfAt, '2026-12-14T01:05:00.000Z');
  const sold = await ask(mk({ performance_records: [{ ...PM('sales', 'KONGOWE', 0, 100), recorded_at: '2026-12-14T01:05:00.000Z' }, { ...PM('collection', 'KONGOWE', 40, 100), recorded_at: '2026-12-15T06:00:00.000Z' }] }), 'DEV-G');
  assert.deepEqual([sold.perf.sales, sold.perf.collection, sold.perf.pct], [0, 40, 20], 'once anything is booked, nothing sold counts as nothing sold');
  assert.equal(sold.perfAt, '2026-12-15T06:00:00.000Z');
});

test('THIS WEEK THAT COULD NOT BE READ is said so (false), never "not measured", and the card still answers', async () => {
  const db = mk();
  const from = db.from.bind(db);
  const broken = () => { const p = new Proxy({}, { get: (_, k) => (k === 'then' ? (res, rej) => Promise.resolve({ data: null, error: { message: 'connection reset' } }).then(res, rej) : () => p) }); return p; };
  db.from = name => (name === 'performance_records' ? broken() : from(name));
  const quiet = console.error; console.error = () => {};
  try {
    const g = await ask(db, 'DEV-G');
    assert.deepEqual([g.ok, g.perf], [true, false]);
  } finally { console.error = quiet; }
});

test('THE RECORD OF LAST WEEK IS ONE ROW, read once a minute for every phone', async () => {
  const db = mk({ bonus_weeks: RECORD(ROWS) });
  const seen = [];
  const from = db.from.bind(db);
  db.from = name => { seen.push(name); return from(name); };
  await ask(db, 'DEV-A'); await ask(db, 'DEV-G'); await ask(db, 'DEV-B');
  assert.equal(seen.filter(n => n === 'bonus_weeks').length, 1);
});

/* ---------------- an officer's weekly stars, and a leader's week kept fresh (handbook Part 369) ---------------- */
const USERS = over => book().call_users.map(u => ({ ...u, ...(over[u.user_id] || {}) }));
const ARGS = () => ({ call_users: USERS({ U4: { is_leader: true } }),
  call_logs: book().call_logs.concat([L('U7', 'OMARI OFFICER', '2026-12-16', '255711000013', 60),
    L('U3', 'PILI OFFICER', LAST, '255711000010', 60), L('U3', 'PILI OFFICER', LAST, '255711000011', 60), L('U3', 'PILI OFFICER', LAST, '255711000012', 60)]) });
const REC2 = [
  { ...ROWS[0], facts: facts({ calls: 1, dials: 1 }) },
  { key: 'PILI OFFICER', name: 'PILI OFFICER', role: 'FIELD OFFICER', roles: ['FIELD OFFICER'], officer: true, teams: '', place: 'KONGOWE', facts: facts({ calls: 3, dials: 3 }) },
];

test('AN OFFICER\'S STARS FOR THE WEEK: the customers talked to against the average of the officers who called in it, this week live and last week', async () => {
  const db = mk({ ...ARGS(), bonus_weeks: RECORD(REC2) });
  // this week: ASHA 3 (both handsets, a number once a day), PILI 1; the GMO is a leader, the lost phone no officer, NEEMA rang no customer: average 2
  const a = await ask(db, 'DEV-A');
  assert.deepEqual(a.reach.now, { stars: 5, pct: 150, own: 3, avg: 2, n: 2 });
  // last week: ASHA 1 and PILI 3 in the call log, average 2
  assert.deepEqual(a.reach.last, { stars: 2, pct: 50, own: 1, avg: 2, n: 2 });
  const b = await ask(db, 'DEV-B');
  assert.deepEqual([b.reach.now.stars, b.reach.now.pct, b.reach.last.stars, b.reach.last.pct], [2, 50, 5, 150]);
  // nothing in the record for this person: last week is not said, this week counts nought
  const h = await ask(db, 'DEV-H');
  assert.deepEqual([h.reach.now.stars, h.reach.now.own, h.reach.last], [1, 0, null]);
  // a leader's phone has no officer's stars
  assert.equal((await ask(db, 'DEV-G')).reach, null);
});

test('THE AVERAGE THAT CANNOT BE READ is said so (false), and a week nobody has talked in is not measured; the card answers either way', async () => {
  const quiet = console.error, warn = console.warn; console.error = () => {}; console.warn = () => {};
  try {
    const db = mk({ ...ARGS(), bonus_weeks: RECORD(REC2) }, { rpc: { call_board_rollup: () => ({ data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } }) } });
    const a = await ask(db, 'DEV-A');
    assert.deepEqual([a.ok, a.reach.now, a.reach.last], [true, false, false]);
    const nobody = mk({ call_logs: [] });
    const n = await ask(nobody, 'DEV-A');
    assert.deepEqual([n.reach.now, n.reach.last], [null, null]);
  } finally { console.error = quiet; console.warn = warn; }
});

test('THE AVERAGE IS ONE READING FOR EVERY PHONE, made again after ten minutes, never for each officer', async () => {
  const db = mk(ARGS());
  let asked = 0;
  const rpc = db.rpc.bind(db);
  db.rpc = (name, a) => { if (name === 'call_board_rollup') asked++; return rpc(name, a); };
  await ask(db, 'DEV-A'); await ask(db, 'DEV-B'); await ask(db, 'DEV-H');
  assert.equal(asked, 2, 'this week and last week, once each, for three officers');
  await ask(db, 'DEV-A', NOW + 11 * 60000);
  assert.equal(asked, 3, 'after ten minutes this week is read again; last week is kept an hour');
});

test('A LEADER\'S THIS WEEK comes off the record the portal keeps fresh: a tap works out nothing of the company\'s, and after the ten-minute ask the card says the new figure and time', async () => {
  const { keepRunningWeek } = await import('../api/_lib/portal-core.js');
  const users = { call_users: USERS({ U4: { is_leader: true } }),
    loans: [{ team: 'KONGOWE', stage: 'disbursed', principal_amt: 12500000, loan_amt: 12500000, approved_date: '2026-12-15', disb_date: '2026-12-15', approved_by: 'GRACE GMO', created_by: 'GRACE GMO' }] };
  const old = { ...PM('sales', 'KONGOWE', 5000000, 25000000), recorded_at: '2026-12-16T04:05:00.000Z' };
  const db = mk({ ...users, performance_records: [old] });
  const seen = [], from = db.from.bind(db);
  db.from = name => { seen.push(name); return from(name); };
  const g = await ask(db, 'DEV-G');
  assert.deepEqual([g.perf.sales, g.perfAt], [20, old.recorded_at], 'what was written, and when');
  assert.equal(seen.filter(n => n === 'loans' || n === 'repayment_snapshots').length, 0, 'the tap itself works out nothing of the books');
  await keepRunningWeek(db, NOW);
  const later = await ask(db, 'DEV-G', NOW + 61000);
  assert.deepEqual([later.perf.sales, later.perfAt], [50, new Date(NOW).toISOString()], 'half of the week\'s 25,000,000 sales target, as the books stand now');
});

/* ---------------- the page: the phone's own code, RUN on a stand-in ---------------- */
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
function phone() {
  const call = read('public/call.html');
  const i = call.indexOf("/* THE PERSON'S POINTS UNDER THE STARS"), j = call.indexOf('/* Team names are typed by hand', i);
  assert.ok(i > 0 && j > i, 'the points code is where it has been');
  const one = re => { const m = re.exec(call); assert.ok(m, String(re)); return m[0]; };
  const box = { innerHTML: '' }, level = { innerHTML: '' };
  const els = { '#spPts': box, '#spLvl': level, '#spLvlLast': { innerHTML: '' }, '#spPtsLast': { innerHTML: '' }, '#spPtsNow': { innerHTML: '' } };
  const asked = [], waiting = [];
  const clock = { t: 1000000 };
  const sb = vm.createContext({ $: s => els[s] || null, DEV: 'DEV-A', Date: { now: () => clock.t },
    srv: (fn, dev) => { asked.push([fn, dev]); return new Promise((res, rej) => waiting.push({ res, rej })); } });
  vm.runInContext(one(/^function esc\(s\)\{.*$/m) + '\n' + one(/^function money\(n\)\{.*$/m) + '\n' + call.slice(i, j), sb, { filename: 'call.html (points)' });
  const run = s => vm.runInContext(s, sb);
  const tick = () => new Promise(r => setImmediate(r));
  return { box, level, els, asked, waiting, clock, run, tick, html: p => run('pointsHtml_')(p, '#4D7C0F'), name: p => run('ptLevelHtml_')(p), show: () => run('pointsShow_')('#4D7C0F'), forget: () => run('pointsForget_')() };
}
const ANSWER = { ok: true, weekOf: WEEK, total: 23, parts: { calls: 3, performance: null, checklist: 10, followup: 10 }, level: 'BRONZE', locked: [], next: { level: 'SILVER', min: 100, gap: 77, need: null }, leader: false, states: { calls: 'live' } };

/* the card's two weeks as an officer's phone draws them: the stars code and the points code together, run on a stand-in */
function officerPhone(reach) {
  const call = read('public/call.html');
  const i = call.indexOf('var STAR_LEVELS_ = [null,'), k = call.indexOf("/* THE PERSON'S POINTS UNDER THE STARS"), j = call.indexOf('/* Team names are typed by hand', k);
  assert.ok(i > 0 && k > i && j > k);
  const one = re => { const m = re.exec(call); assert.ok(m, String(re)); return m[0]; };
  const els = {};
  for (const id of ['#spPts', '#spLvl', '#spLvlLast', '#spPtsLast', '#spPtsNow', '#spWkLast', '#spWkStars', '#spWeek', '#spLanes', '#spNow']) els[id] = { innerHTML: '' };
  const waiting = [];
  const sb = vm.createContext({ $: s => els[s] || null, DEV: 'DEV-A', Date, srv: () => new Promise((res, rej) => waiting.push({ res, rej })) });
  vm.runInContext(one(/^function esc\(s\)\{.*$/m) + '\n' + one(/^function money\(n\)\{.*$/m) + '\n' + call.slice(i, k) + '\n' + call.slice(k, j), sb, { filename: 'call.html (officer)' });
  const d = { starsBasis: 'avg', stars: 4, starsPct: 100, starsOwn: 6, starsAvg: 6, starsN: 3 };
  const tick = () => new Promise(r => setImmediate(r));
  return { els, d, waiting, tick, show: () => vm.runInContext('pointsShow_', sb)('#4D7C0F', d), card: () => vm.runInContext('starsCardHtml_', sb)(d), answer: () => ({ ...ANSWER, reach }) };
}
const WEEKS = { now: { stars: 5, pct: 150, own: 3, avg: 2, n: 2 }, last: { stars: 2, pct: 50, own: 1, avg: 2, n: 2 } };

test('AN OFFICER\'S CARD: stars in both weeks with the two numbers, this week\'s lane over last week\'s shadow, and the sentence that says what they are', async () => {
  const p = officerPhone(WEEKS);
  const open = p.card();
  assert.ok(open.includes('A week\u2019s stars: your customers against the officers\u2019 average') && open.includes('id="spWeek"'));
  p.show();
  assert.equal(p.els['#spWkStars'].innerHTML, '', 'nothing while it loads');
  p.waiting[0].res(p.answer()); await p.tick();
  assert.ok(p.els['#spWkStars'].innerHTML.includes('Wateja <b>3</b>, wastani <b>2</b> / Customers <b>3</b>, average <b>2</b>'), p.els['#spWkStars'].innerHTML);
  assert.ok(p.els['#spWkStars'].innerHTML.includes('Bora / Excellent') && p.els['#spWkStars'].innerHTML.includes('150%'));
  assert.ok(p.els['#spWkLast'].innerHTML.includes('Chini / Low') && p.els['#spWkLast'].innerHTML.includes('Wateja <b>1</b>, wastani <b>2</b>'));
  assert.ok(p.els['#spWeek'].innerHTML.includes('<span>Wiki hii / This week</span>') && p.els['#spWeek'].innerHTML.includes('wiki iliyopita 50% / last week 50%'));
  assert.ok(p.els['#spWeek'].innerHTML.includes('width:75.0%') && p.els['#spWeek'].innerHTML.includes('width:25.0%'), 'the average is the middle of the lane: 150% is three quarters, 50% a quarter');
  assert.ok(p.els['#spWeek'].innerHTML.includes('The thin shadow is last week: beat it'));
});

test('AN OFFICER\'S CARD: a week that could not be read is a dash, one with nothing to measure says so, and a record that holds nothing of last week says nothing twice', async () => {
  const bad = officerPhone({ now: false, last: false });
  bad.show(); bad.waiting[0].res(bad.answer()); await bad.tick();
  assert.equal(bad.els['#spWkStars'].innerHTML, '<div class="sp-wk-n">\u2014</div>');
  assert.equal(bad.els['#spWkLast'].innerHTML, '<div class="sp-wk-n">\u2014</div>');
  assert.equal(bad.els['#spWeek'].innerHTML, '', 'no lane for a figure that was not had');
  const none = officerPhone({ now: null, last: null });
  none.show(); none.waiting[0].res(none.answer()); await none.tick();
  assert.equal(none.els['#spWkStars'].innerHTML, '<div class="sp-wk-n">haijapimwa / not measured</div>');
  assert.equal(none.els['#spWkLast'].innerHTML, '');
  const failed = officerPhone(WEEKS);
  failed.show(); failed.waiting[0].rej('no'); await failed.tick();
  assert.equal(failed.els['#spWkStars'].innerHTML, '<div class="sp-wk-n">\u2014</div>');
});

test('THE CARD: asked once on the tap, drawn when it comes, kept a minute, and forgotten at sign-out', async () => {
  const p = phone();
  p.show();
  assert.deepEqual(p.asked, [['api_callMyPoints', 'DEV-A']]);
  assert.ok(p.box.innerHTML.includes('Inapakia... / Loading...'));
  p.waiting[0].res(ANSWER); await p.tick();
  assert.ok(p.box.innerHTML.includes('<b>23</b> <em>BRONZE</em>'), p.box.innerHTML);
  assert.equal(p.level.innerHTML, '<span>Ngazi ya pointi / Points level</span> <b>BRONZE</b>', 'and the level is named under the star word');
  assert.ok(p.box.innerHTML.includes('<span>Simu / Calls</span><b>3</b>') && p.box.innerHTML.includes('<span>Kazi / Tasks</span><b>10</b>'));
  assert.ok(!p.box.innerHTML.includes('Utendaji'), 'an officer is shown no performance line');
  assert.ok(p.box.innerHTML.includes('Inayofuata: <b>SILVER</b> ukifika 100 (bado 77) / Next: <b>SILVER</b> at 100 (77 to go)'));
  assert.ok(p.box.innerHTML.includes('width:23.0%;background:#4D7C0F'), 'a bar towards the next level');
  assert.ok(p.box.innerHTML.includes('This week so far; it ends on Sunday.'));
  p.clock.t += 30000; p.show();
  assert.equal(p.asked.length, 1, 'within a minute the same figures are drawn, nothing asked');
  assert.ok(p.box.innerHTML.includes('<b>23</b>'));
  p.clock.t += 31000; p.show();
  assert.equal(p.asked.length, 2, 'after a minute it asks again');
  p.forget();
  p.show();
  assert.equal(p.asked.length, 3, 'a sign-out forgets them');
});

test('THE CARD: an answer that comes after it was opened again, or one that fails, is handled', async () => {
  const p = phone();
  p.show(); p.show();
  p.waiting[1].res(ANSWER); await p.tick();
  const shown = p.box.innerHTML;
  p.waiting[0].rej('Mfumo haujajibu. / The server did not answer.'); await p.tick();
  assert.equal(p.box.innerHTML, shown, 'the older request cannot draw over the newer one');
  const q = phone();
  q.show(); q.waiting[0].rej('x'); await q.tick();
  assert.ok(q.box.innerHTML.includes('Your points could not be loaded. Close this, then tap the stars again.'));
  q.show(); q.waiting[1].res({ ok: false, error: 'DEVICE_NOT_REGISTERED' }); await q.tick();
  assert.ok(q.box.innerHTML.includes('could not be loaded') && !q.box.innerHTML.includes('DEVICE'));
});

test('THE CARD: a leader sees performance, a locked level says what it needs, nothing measured and a late call log say so', () => {
  const p = phone();
  const leader = p.html({ ...ANSWER, leader: true, parts: { calls: 1, performance: 170, checklist: null, followup: null }, total: 171, level: 'SILVER',
    locked: [{ level: 'GOLD', need: { source: 'checklist', min: 20 } }], next: { level: 'GOLD', min: 150, gap: 0, need: { source: 'checklist', min: 20 } } });
  assert.ok(leader.includes('<span>Utendaji / Performance</span><b>170</b>') && leader.includes('<span>Kazi / Tasks</span><b>\u2014</b>'));
  assert.ok(leader.includes('GOLD inahitaji pia Kazi 20+ / GOLD also needs Tasks 20+'), leader);   // a condition is written in the language of its half (handbook Part 345)
  assert.ok(!leader.includes('Next: GOLD'), 'a level whose points are reached is not called next: the line above says what it needs');
  const none = p.html({ ...ANSWER, total: null, level: null, parts: { calls: null }, next: { level: 'BRONZE', min: 20, gap: 20, need: null }, states: { calls: 'late' } });
  assert.ok(none.includes('Nothing measured yet this week') && none.includes('Calls could not be counted just now') && !none.includes('sp-pbar'));
  assert.ok(!/<img|<script/.test(p.html({ ...ANSWER, level: '<img src=x onerror=1>', next: { level: '<script>', min: 5, gap: 1, need: { source: '<img>', min: 1 } } })));
});

test('THE LEVEL THE PERSON IS AT is said under the star word, also before the first one', async () => {
  const p = phone();
  const FIRST = { level: 'BRONZE', min: 20, gap: 7, need: null };
  const NOT_YET = '<span>Ngazi ya pointi / Points level</span> <b>Bado huna ngazi / No level yet</b>';
  assert.equal(p.name({ ...ANSWER, level: null, total: 13, next: FIRST }), NOT_YET, 'below the first level');
  assert.equal(p.name({ ...ANSWER, level: null, total: null, parts: {}, next: { ...FIRST, gap: 20 } }), NOT_YET, 'nothing measured yet');
  assert.equal(p.name({ ...ANSWER, level: null, total: 90, locked: [{ level: 'BRONZE', need: { source: 'checklist', min: 20 } }], next: { level: 'BRONZE', min: 20, gap: 0, need: { source: 'checklist', min: 20 } } }), NOT_YET, 'reached in points but held back by its condition');
  assert.equal(p.name({ ...ANSWER, level: 'PREMIUM', next: null }), '<span>Ngazi ya pointi / Points level</span> <b>PREMIUM</b>', 'the top has no next and is still named');
  assert.equal(p.name({ ...ANSWER, level: null, next: null }), '', 'no ladder, or a name that is held back: nothing is said, and the two look the same');
  assert.equal(p.name(null), ''); assert.equal(p.name({ err: 1 }), '');
  assert.ok(!/<img|<script/.test(p.name({ ...ANSWER, level: '<img src=x onerror=1>' }) + p.name({ ...ANSWER, level: null, next: { level: '<script>', min: 5, gap: 1, need: null } })));
  p.show();
  assert.equal(p.level.innerHTML, '', 'while loading, nothing');
  p.waiting[0].res({ ...ANSWER, level: null, next: FIRST }); await p.tick();
  assert.equal(p.level.innerHTML, NOT_YET);
  const card = read('public/call.html');
  assert.ok(card.includes("+ starsWeekBox_('Wiki hii / This week', '', 'spWkStars', 'spLvl', 'spPtsNow')"), 'the card holds the place for it at the top, in this week\'s box');
  assert.ok(card.indexOf("starsWeekBox_('Wiki hii / This week'") < card.indexOf("+ '<div class=\"sp-pts\" id=\"spPts\">"), 'above the points');
});

test('TWO WEEKS, SIDE BY SIDE: last week\'s level and points beside this week\'s, and nothing claimed for a week with no record', async () => {
  const p = phone();
  p.show();
  p.waiting[0].res({ ...ANSWER, last: { weekOf: LASTMON, total: 40, level: 'BRONZE', open: true } }); await p.tick();
  assert.equal(p.els['#spLvlLast'].innerHTML, '<span>Ngazi ya pointi / Points level</span> <b>BRONZE</b>');
  assert.equal(p.els['#spPtsLast'].innerHTML, 'Pointi 40 / 40 points');
  assert.equal(p.els['#spPtsNow'].innerHTML, 'Pointi 23 / 23 points');
  assert.ok(p.box.innerHTML.includes('<div class="sp-pbar two"><i style="width:23.0%;background:#4D7C0F"></i></div><div class="sp-ghost"><s style="width:40.0%;background:#4D7C0F"></s></div>'), 'last week\'s total is the shadow under this week\'s bar');
  const last = p.run('ptLastHtml_');
  assert.ok(last({ ...ANSWER, last: null }).includes('<b>Haijaandikwa / Not recorded</b>'));
  assert.ok(last({ ...ANSWER, last: { total: 5, level: null, open: true } }).includes('<b>Bila ngazi / No level</b>'), 'a finished week is not said "yet"');
  assert.ok(last({ ...ANSWER, last: { total: 5, level: null, open: false } }).includes('<b>\u2014</b>'));
  assert.equal(last(null), ''); assert.equal(last({ err: 1 }), '');
  assert.ok(!/<img|<script/.test(last({ ...ANSWER, last: { total: 1, level: '<img src=x onerror=1>', open: true } })));
  assert.ok(!p.html({ ...ANSWER, last: null }).includes('sp-ghost'), 'no record, no shadow');
});

test('ONLY A TAP ASKS: the page asks for points nowhere but in the card the stars open', () => {
  const call = read('public/call.html').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.equal(call.split("'api_callMyPoints'").length - 1, 1, 'one request, in one place');
  assert.equal(call.split('pointsShow_(').length - 1, 2, 'its definition and the call from the star card');
  const open = call.slice(call.indexOf('function starsCardOpen_(d){'), call.indexOf('function eatDt_('));
  assert.ok(open.includes("if (typeof pointsShow_ === 'function') pointsShow_(STAR_LEVELS_[d.stars].k, d);"));
  assert.ok(/try \{ pointsForget_\(\);/.test(call), 'and a sign-out forgets them');
});
