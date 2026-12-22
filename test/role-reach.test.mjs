/* RED ROLES ON THE PHONE'S RIPOTI (the owner, 22 Dec 2026; handbook Part 270; api/_lib/role-reach.js).

     "In ripoti of calls interface, all staff underperforming on customer reached no of calls by average - by roles should have their roles red (this
      should be implemented now) because different roles have different time to perform calls. So an fo or pmo or manager etc are measured from
      existing average of all users in their own role"

   What is held here, first on the pure rules and then through the REAL report of the phone's door (callApi, api_callReport) over a made-up book:

     * the average of a role is the Simu of the people of that role who rang at least one portfolio number in the window, over how many they are; a role with
       fewer than two such people has none; an old-registrations line and a lost phone are nobody's work; a figure that is not known (the database is behind
       the counting rule) makes the averages not known, never a nought;
     * a person is marked only when strictly below their own role's average (whole numbers, never a rounding), a person who rang nobody is marked and does not
       lower the bar, nobody is marked by the average of ANOTHER role;
     * a leader who holds every team is measured by their own report's lines and pays nothing more; a leader who holds one team is measured by the COMPANY's
       averages for the same days (the company's, not their slice's), pays ONE more grouped read, kept five minutes, and is never delayed past two seconds;
     * where the company's averages cannot be had the report is the same without colour and SAYS so; where the database is behind the rule it says nothing
       new (the report already names the file);
     * only the legend of roles the viewer's list holds is sent, and never a person;
     * the portal's Call Reports tab is exactly what it was, and nothing outside the leader-only report asks for any of it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakeDb } from './fake-db.mjs';
import { CALL_REPORT_RPC, CALL_REPORT_OLD_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const C = await import('../api/_lib/call-core.js');
const R = await import('../api/_lib/role-reach.js');
const { LOST_ROLE, LOST_MARK } = await import('../api/_lib/lost-phone.js');
const { callApi, reportCoreForPortal, pnorm, h36 } = C;
const { roleAverages, markLow, legendOf, roleKeep, roleBaselineBegin, roleBaselineEnd, roleKeyOf, ROLE_MIN_CALLERS, ROLE_TTL_MS, ROLE_STALE_MS, ROLE_FAIL_MS, ROLE_BUDGET_MS, ROLE_NOTE, _clearRoleBaseline } = R;
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const bare = s => s.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');

/* ---------------------------------------------------------------- the pure rules */
const line = (name, position, pfCalls, pfDials, o = {}) => ({ name, position, pfCalls, pfDials, ...o });

test('THE AVERAGE OF A ROLE: the Simu of those who rang at least one portfolio number, over how many they are; fewer than two of them and the role has none', () => {
  assert.equal(ROLE_MIN_CALLERS, 2);
  const avgs = roleAverages([
    line('A', 'Officer', 10, 12), line('B', 'officer', 4, 6), line('C', ' OFFICER ', 1, 3),     // one role, however it is spelt: 15 / 3
    line('D', 'Officer', 0, 0),                                                                  // rang nobody: not part of the average
    line('E', 'Manager', 7, 9), line('F', 'Manager', 0, 0),                                       // one caller only: no average
    line('G', 'GMO', 3, 4), line('H', 'GMO', 5, 5),                                               // 8 / 2
    line('I', '', 2, 2), line('J', null, 4, 4),                                                   // no role is an Officer, as the page reads it
  ]);
  const by = Object.fromEntries(avgs.map(a => [a.key, a]));
  assert.deepEqual(Object.keys(by).sort(), ['GMO', 'OFFICER'], 'a role with one caller has no average');
  assert.deepEqual([by.OFFICER.n, by.OFFICER.sum, +by.OFFICER.avg.toFixed(4)], [5, 21, 4.2], 'D does not lower the bar; I and J are Officers: 10 + 4 + 1 + 2 + 4 over five');
  assert.deepEqual([by.GMO.n, by.GMO.sum, by.GMO.avg, by.GMO.role], [2, 8, 4, 'GMO']);
  assert.equal(roleKeyOf(' manager '), 'MANAGER'); assert.equal(roleKeyOf(''), 'OFFICER'); assert.equal(roleKeyOf(undefined), 'OFFICER');
});

test('WHO IS NOBODY\'S WORK AND WHAT IS NOT KNOWN: an old-registrations line and a lost phone are left out; a null figure makes the averages NOT KNOWN, never a nought', () => {
  const lost = u => u.position === 'Simu imepotea';
  const avgs = roleAverages([line('A', 'Officer', 6, 6), line('B', 'Officer', 2, 2), line('Usajili wa zamani', 'Officer', 90, 90, { old: true }),
    line('L1', 'Simu imepotea', 1, 1), line('L2', 'Simu imepotea', 4, 4)], lost);
  assert.deepEqual(avgs.map(a => [a.key, a.n, a.sum]), [['OFFICER', 2, 8]], 'the old line does not raise the Officer average and the lost phones have no role of their own');
  assert.ok(roleAverages([line('L1', 'Simu imepotea', 1, 1), line('L2', 'Simu imepotea', 4, 4)]).some(a => a.key === 'SIMU IMEPOTEA'), 'without the rule they would be a role (so the report passes it)');
  assert.equal(roleAverages([line('A', 'Officer', null, 5), line('B', 'Officer', 3, 3)]), null, 'one figure not known: the database is behind the rule, so nothing is known');
  assert.equal(roleAverages([line('A', 'Officer', NaN, 5)]), null);
  assert.equal(roleAverages(null), null); assert.equal(roleAverages(undefined), null); assert.deepEqual(roleAverages([]), []);
  assert.deepEqual(roleAverages([null, undefined, line('A', 'Officer', 1, 1)]), [], 'nobody to average, and a hole in the list is not an error');
});

test('A PERSON IS MARKED ONLY WHEN STRICTLY BELOW THEIR OWN ROLE\'S AVERAGE: whole numbers, never a rounding; one who rang nobody is marked; a role with no average marks nobody', () => {
  const users = [line('A', 'Officer', 10, 10), line('B', 'Officer', 10, 10), line('C', 'Officer', 10, 10), line('D', 'Officer', 9, 9),   // 39 / 4: the average is 9.75
    line('E', 'Officer', 0, 0),                                                                                                       // rang nobody: marked, not counted
    line('F', 'Manager', 5, 5), line('G', 'Manager', 5, 5),                                                                           // exactly the average (5): not marked
    line('H', 'GMO', 1, 1), line('I', 'GMO', 0, 0),                                                                                   // one caller: no average: nobody is marked
    line('Usajili wa zamani', 'Officer', 0, 0, { old: true })];
  const avgs = roleAverages(users);
  assert.equal(markLow(users, avgs), 2);
  assert.deepEqual(users.filter(u => u.reachLow).map(u => u.name), ['D', 'E'], 'D (9 under 9.75) and E (nobody rung); A, B, C are at or above; the managers are exactly at theirs');
  assert.ok(users.every(u => u.reachLow === undefined || u.reachLow === true), 'a mark is true or it is absent');
  assert.equal(users.find(u => u.name === 'Usajili wa zamani').reachLow, undefined, 'a line that is not a person is never marked');
  // a third of an average is not a rounding away from the line: 1, 1, 2 over three is 4/3 and each of the ones is below it
  const thirds = [line('a', 'Officer', 1, 1), line('b', 'Officer', 1, 1), line('c', 'Officer', 2, 2)];
  assert.equal(markLow(thirds, roleAverages(thirds)), 2); assert.equal(thirds[2].reachLow, undefined);
  // exactly at the average, with an average that is not a whole number: three people of 1, 2 and 3 over 2 = 2: the middle one is AT it
  const mid = [line('a', 'Officer', 1, 1), line('b', 'Officer', 2, 2), line('c', 'Officer', 3, 3)];
  assert.equal(markLow(mid, roleAverages(mid)), 1); assert.equal(mid[1].reachLow, undefined);
  // nobody is measured by another role's average, and nothing known marks nobody
  const mixed = [line('A', 'Officer', 9, 9), line('B', 'Officer', 9, 9), line('M', 'Manager', 1, 1)];
  assert.equal(markLow(mixed, roleAverages(mixed)), 0, 'the manager is not under the officers\' 9: a role with no average marks nobody');
  assert.equal(markLow(mixed, null), 0); assert.equal(markLow(null, []), 0); assert.equal(markLow([line('x', 'Officer', null, 0)], [{ key: 'OFFICER', n: 2, sum: 4, avg: 2 }]), 0, 'a figure not known is never below anything');
  // the skip predicate is kept for the marks as for the averages
  const lostRows = [line('L1', 'Simu imepotea', 1, 1), line('L2', 'Simu imepotea', 4, 4)];
  assert.equal(markLow(lostRows, roleAverages(lostRows), u => u.position === 'Simu imepotea'), 0);
});

test('WHAT THE SCREEN IS TOLD OF THE AVERAGES: the roles the viewer\'s own list holds, how many people each is made of, to one decimal, in a fixed order, and no person', () => {
  const company = roleAverages([line('A', 'Officer', 10, 10), line('B', 'Officer', 3, 3), line('C', 'Officer', 1, 1), line('D', 'Manager', 8, 9), line('E', 'Manager', 5, 5), line('F', 'GMO', 3, 3), line('G', 'GMO', 4, 4)]);
  const view = [line('A', 'Officer', 10, 10), line('X', 'Manager', 0, 0), line('Usajili wa zamani', 'GMO', 0, 0, { old: true })];
  const leg = legendOf(view, company);
  assert.deepEqual(leg, [{ role: 'Manager', n: 2, avg: 6.5 }, { role: 'Officer', n: 3, avg: 4.7 }], 'only the roles in view (the GMO line is an old one), by name, one decimal');
  assert.deepEqual(Object.keys(leg[0]).sort(), ['avg', 'n', 'role'], 'a role, a count and an average: nothing of a person, no key, no sum');
  assert.deepEqual(legendOf([], company), []); assert.deepEqual(legendOf(view, null), []); assert.deepEqual(legendOf(null, null), []);
});

/* ---------------------------------------------------------------- the company's averages, kept */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const FRESH = [{ key: 'OFFICER', role: 'Officer', n: 3, sum: 9, avg: 3 }];
const make = (reads, got = FRESH, delay = 0) => async () => { reads.n++; if (delay) await sleep(delay); if (got instanceof Error) throw got; return got; };

test('THE KEPT READING: asked once and kept, fresh for five minutes, handed out at once up to half an hour old while one refresh runs behind it, shared while in flight', async () => {
  assert.deepEqual([ROLE_TTL_MS, ROLE_STALE_MS, ROLE_FAIL_MS, ROLE_BUDGET_MS], [300000, 1800000, 60000, 2000]);
  const db = {}, reads = { n: 0 }, T0 = 1_000_000;
  const a = roleBaselineBegin(db, 'w1', T0, make(reads, FRESH, 20)), b = roleBaselineBegin(db, 'w1', T0 + 5, make(reads, FRESH, 20));
  assert.equal(reads.n, 1, 'two askers in the same breath: one read');
  assert.ok(a.flight && b.flight === a.flight && a.value === null, 'both are handed the read in progress, and no value yet');
  assert.deepEqual(await roleBaselineEnd(a), FRESH); assert.deepEqual(await roleBaselineEnd(b), FRESH);
  // fresh: nothing is asked
  const c = roleBaselineBegin(db, 'w1', T0 + ROLE_TTL_MS - 1, make(reads)); assert.deepEqual(c, { value: FRESH, flight: null }); assert.equal(reads.n, 1);
  // older than five minutes: handed out AT ONCE, and one refresh starts behind it
  const newer = [{ key: 'OFFICER', role: 'Officer', n: 4, sum: 20, avg: 5 }];
  const d = roleBaselineBegin(db, 'w1', T0 + ROLE_TTL_MS + 1, make(reads, newer, 10));
  assert.deepEqual(d, { value: FRESH, flight: null }, 'the old reading is handed out, not waited past'); assert.equal(reads.n, 2);
  const e = roleBaselineBegin(db, 'w1', T0 + ROLE_TTL_MS + 2, make(reads, newer)); assert.equal(reads.n, 2, 'a refresh in flight is not started again'); assert.deepEqual(e.value, FRESH);
  await sleep(40);
  assert.deepEqual(roleBaselineBegin(db, 'w1', T0 + ROLE_TTL_MS + 3, make(reads)).value, newer, 'the refresh has replaced it');
  // past half an hour: not handed out; the next asker waits for a new reading
  const f = roleBaselineBegin(db, 'w1', T0 + ROLE_TTL_MS + ROLE_STALE_MS + 10, make(reads, FRESH, 10));
  assert.equal(f.value, null); assert.ok(f.flight); assert.deepEqual(await roleBaselineEnd(f), FRESH);
  // another window is another reading
  assert.equal(roleBaselineBegin(db, 'w2', T0, make(reads)).value, null); assert.equal(reads.n, 4);
});

test('WHEN THE READING FAILS, IS SLOW OR IS NOT KNOWN: nothing is thrown, the report waits at most the budget, a failure is not asked again for a minute, a late answer is kept for the next one', async () => {
  const db = {}, reads = { n: 0 }, T0 = 5_000_000;
  const boom = roleBaselineBegin(db, 'x', T0, make(reads, new Error('database down')));
  assert.equal(await roleBaselineEnd(boom), null, 'a read that throws is a reading that is not there');
  assert.equal(roleBaselineBegin(db, 'x', T0 + ROLE_FAIL_MS - 1, make(reads)).flight, null, 'not asked again inside the minute'); assert.equal(reads.n, 1);
  const again = roleBaselineBegin(db, 'x', T0 + ROLE_FAIL_MS + 1, make(reads, FRESH)); assert.equal(reads.n, 2, 'asked again after it'); assert.deepEqual(await roleBaselineEnd(again), FRESH);
  // not known (the rule is not installed): the read answers null, which is a failure of the same kind
  const nk = roleBaselineBegin(db, 'y', T0, make(reads, null)); assert.equal(await roleBaselineEnd(nk), null);
  assert.equal(roleBaselineBegin(db, 'y', T0 + 1000, make(reads)).flight, null);
  // a slow read: the report is not held past the budget, the read goes on and the NEXT report has it
  const slow = roleBaselineBegin(db, 'z', T0, make(reads, FRESH, 60)), t0 = Date.now();
  assert.equal(await roleBaselineEnd(slow, 10), null, 'a late reading is no reading for this report'); assert.ok(Date.now() - t0 < 50, 'and the wait is the budget, not the read');
  await sleep(90);
  assert.deepEqual(roleBaselineBegin(db, 'z', T0 + 100, make(reads)).value, FRESH, 'the late answer was kept');
  // never throws, whatever it is handed
  assert.deepEqual(roleBaselineBegin(null, 'k', 1, make(reads)), { value: null, flight: null });
  assert.deepEqual(roleBaselineBegin(db, 'k', NaN, make(reads)), { value: null, flight: null });
  assert.deepEqual(roleBaselineBegin(db, 'k', 1, null), { value: null, flight: null });
  assert.equal(await roleBaselineEnd(null), null); assert.equal(await roleBaselineEnd({}), null); assert.equal(await roleBaselineEnd(undefined), null);
  roleKeep(null, 'k', 1, FRESH); roleKeep(db, 'k', 1, 'nope'); roleKeep(db, 'k', NaN, FRESH);
});

test('WHAT IS KEPT IS A HANDFUL OF NUMBERS A ROLE FOR A HANDFUL OF WINDOWS: the thirteenth window pushes the one asked for longest ago out, and a window being read is never pushed out', async () => {
  const db = {}, T0 = 9_000_000;
  for (let i = 0; i < 12; i++) roleKeep(db, 'w' + i, T0 + i, FRESH);
  roleKeep(db, 'w12', T0 + 50, FRESH);
  assert.deepEqual(roleBaselineBegin(db, 'w1', T0 + 60, make({ n: 0 })).value, FRESH, 'the others are kept (asking for one that is kept moves nothing)');
  assert.deepEqual(roleBaselineBegin(db, 'w12', T0 + 60, make({ n: 0 })).value, FRESH);
  assert.equal(roleBaselineBegin(db, 'w0', T0 + 60, make({ n: 0 }, null)).value, null, 'the oldest is gone (and asking for it again makes a place for it, so it is looked at last)');
  // the newest reading wins, whichever arrives last
  const k = {}; roleKeep(k, 'a', 100, [{ key: 'A', n: 2, sum: 2, avg: 1 }]); roleKeep(k, 'a', 50, [{ key: 'B', n: 2, sum: 2, avg: 1 }]);
  assert.equal(roleBaselineBegin(k, 'a', 101, make({ n: 0 })).value[0].key, 'A', 'an older reading never replaces a newer one');
  _clearRoleBaseline(k); assert.equal(roleBaselineBegin(k, 'a', 101, make({ n: 0 }, null)).value, null);
});

test('A WINDOW BEING READ IS NEVER PUSHED OUT, AND A READ THAT HAS RUN FOR HALF A MINUTE IS NOT JOINED: the next asker starts another, and the old one ending late does not replace the newer reading', async () => {
  const db = {}, T0 = 12_000_000, reads = { n: 0 }; let release;
  const hang = () => { reads.n++; return new Promise(r => { release = r; }); };
  const first = roleBaselineBegin(db, 'busy', T0, hang);              // asked first: a slot with no reading at all, so the oldest of the table by the rule that decides who goes
  assert.equal(reads.n, 1);
  for (let i = 0; i < 12; i++) roleKeep(db, 'f' + i, T0 + 1 + i, FRESH);   // twelve more windows: the table is full and 'busy' is the oldest, but it is being read
  const again = roleBaselineBegin(db, 'busy', T0 + 5000, hang);
  assert.equal(reads.n, 1, 'the window being read is still in the table: its read is joined, not started again');
  assert.equal(again.flight, first.flight);
  release(FRESH);
  assert.deepEqual(await first.flight, FRESH);
  assert.deepEqual(roleBaselineBegin(db, 'busy', T0 + 6000, make({ n: 0 })).value, FRESH, 'the answer was kept for the window it was read for');
  // half a minute: a read that has run for less is joined; a read that has run for more is not, and the next asker makes its own (a read that never ends is never waited on for ever)
  const db2 = {}, reads2 = { n: 0 }, rels = [];
  const stuck = () => { reads2.n++; return new Promise(r => rels.push(r)); };
  const OLD = [{ key: 'OFFICER', role: 'Officer', n: 2, sum: 2, avg: 1 }];
  roleBaselineBegin(db2, 'w', T0, stuck);
  roleBaselineBegin(db2, 'w', T0 + 29_000, stuck); assert.equal(reads2.n, 1, 'joined at twenty-nine seconds');
  const second = roleBaselineBegin(db2, 'w', T0 + 31_000, stuck); assert.equal(reads2.n, 2, 'not joined at thirty-one: a new read');
  rels[1](FRESH); assert.deepEqual(await second.flight, FRESH);          // the newer read ends
  rels[0](OLD); await sleep(10);                                          // and the old one ends at last
  assert.deepEqual(roleBaselineBegin(db2, 'w', T0 + 32_000, make({ n: 0 })).value, FRESH, 'the old read, ending late, did not replace the newer reading');
  const src = fs.readFileSync(new URL('../api/_lib/role-reach.js', import.meta.url), 'utf8');
  assert.match(src, /const ROLE_STUCK_MS = 30 \* 1000;/, 'half a minute, stated');
  assert.match(src, /if \(!v\.flight && \(oldest === null/, 'a window being read is never the one that goes');
});

/* ---------------------------------------------------------------- through the real report of the phone's door */
const NOW = Date.parse('2026-07-24T09:00:00Z');        // Friday in East Africa; the week began Monday 20 July
const FROM = '2026-07-20', TO = '2026-07-24', DAY = '2026-07-22';
const P = n => pnorm(n), U = n => 'U' + h36(P(n));
const reg = (phone, name, team, o = {}) => ({ user_id: U(phone), phone: P(phone), name, team, role: 'OFFICER', is_leader: false, active: true, staff_id: null, registered_at: '2026-06-01T08:00:00Z', device_id: 'd' + phone, ...o });
const lead = (phone, name, team, o = {}) => reg(phone, name, team, { role: 'MANAGEMENT', is_leader: true, ...o });
let seq = 0;
/** `got` portfolio numbers spoken to for a minute each, and `missed` dials nobody answered, made by one handset on one day. */
const logs = (phone, team, got, missed = 0) => {
  const out = [], one = (dur, outcome) => out.push({ id: 'k' + (++seq), user_id: U(phone), officer: 'AS SYNCED', team, call_date: DAY, duration: dur, portfolio: true, category: 'EXPECTED', outcome, ref: 'R' + seq, phone: '0700' + String(100000 + seq) });
  for (let i = 0; i < got; i++) one(60, 'CONNECTED');
  for (let i = 0; i < missed; i++) one(0, 'MISSED');
  return out;
};
/* The people (every name and number is made up). OFFICERS: six rang (10, 10, 5, 2, 5 spoken to and one who was never answered), one rang nobody.
   MANAGERS: two rang (8, 4) and one did not. GMOS: one rang, so the role has no average. Two lost phones. */
const PEOPLE = [
  [reg('0711000101', 'OFISA A1', 'TEMEKE'), 10], [reg('0711000102', 'OFISA A2', 'MBAGALA'), 10], [reg('0711000103', 'OFISA A3', 'KONGOWE'), 5],
  [reg('0711000104', 'OFISA A4', 'TEMEKE'), 2], [reg('0711000105', 'OFISA A5', 'KONGOWE'), 5], [reg('0711000106', 'OFISA A6', 'TEMEKE'), 0, 2], [reg('0711000107', 'OFISA A7', 'TEMEKE'), 0],
  [lead('0711000201', 'MENEJA M1', 'KONGOWE'), 8], [lead('0711000202', 'MENEJA M2', 'MBAGALA'), 4], [lead('0711000203', 'MENEJA M3', 'TEMEKE'), 0],
  [lead('0711000301', 'GMO G1', 'KONGOWE'), 6], [lead('0711000302', 'GMO G2', 'MBAGALA'), 0],
  [reg('0711000901', 'MTU WA KWANZA' + LOST_MARK, 'KONGOWE', { role: LOST_ROLE }), 1], [reg('0711000902', 'MTU WA PILI' + LOST_MARK, 'KONGOWE', { role: LOST_ROLE }), 4],
];
const ALLV = lead('0711000801', 'KIONGOZI WA ZONE', 'KONGOWE', { device_id: 'dAll', leader_teams: null });
const ONEV = lead('0711000802', 'KIONGOZI WA KONGOWE', 'KONGOWE', { device_id: 'dOne', leader_teams: ['KONGOWE'] });
const book = () => ({
  teams: [
    { team: 'KONGOWE', opm: null, recovery: null, gmo: 'GMO G1', manager: 'MENEJA M1', credit: null, expected: null, bike: null, team_code: 'KON123' },
    { team: 'MBAGALA', opm: null, recovery: null, gmo: 'GMO G2', manager: 'MENEJA M2', credit: null, expected: null, bike: null, team_code: 'MBA456' },
    { team: 'TEMEKE', opm: null, recovery: null, gmo: null, manager: 'MENEJA M3', credit: null, expected: null, bike: null, team_code: 'TEM789' },
  ],
  access_codes: [{ code: 'ALL1', name: 'KIONGOZI WA ZONE', role: 'MANAGEMENT', teams: null, tabs: [] }, { code: 'ONE1', name: 'KIONGOZI WA KONGOWE', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: [] }],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  call_users: [...PEOPLE.map(p => ({ ...p[0] })), { ...ALLV }, { ...ONEV }],
  call_logs: PEOPLE.flatMap(([r, got, missed]) => logs(r.phone, r.team, got, missed || 0)),
  staff_registry: [],
});
/** A database that counts what it is asked, IN PLACE (a report's kept readings are kept by the database's identity). */
const counted = db => {
  const asks = [], from = db.from.bind(db), rpc = db.rpc.bind(db);
  db.from = t => { asks.push('from:' + t); return from(t); };
  db.rpc = (n, a) => { asks.push('rpc:' + n + (a && 'p_teams' in a ? (a.p_teams == null ? ':all' : ':scoped') : '')); return rpc(n, a); };
  return asks;
};
const report = (db, dev, at = NOW, args = []) => callApi(db, 'api_callReport', [dev, FROM, TO, ...args], at);
const flagged = d => d.users.filter(u => u.reachLow).map(u => u.name).sort();
const rollups = asks => asks.filter(a => a.startsWith('rpc:call_report_rollup'));
const AVG = { officer: { role: 'Officer', n: 6, avg: 5.3 }, manager: { role: 'Manager', n: 2, avg: 6 } };   // 32 / 6, and 12 / 2

test('A LEADER WHO HOLDS EVERY TEAM IS MEASURED BY THEIR OWN REPORT AND PAYS NOTHING MORE: the officers below the officers\' average and the managers below the managers\' are red, the GMO role has no average, the lost phones are nobody\'s', async () => {
  const db = fakeDb(book(), { rpc: CALL_REPORT_RPC }), asks = counted(db);
  const d = await report(db, 'dAll');
  assert.equal(d.ok, true); assert.equal(d.reachKnown, true);
  assert.deepEqual(flagged(d), ['MENEJA M2', 'MENEJA M3', 'OFISA A3', 'OFISA A4', 'OFISA A5', 'OFISA A6', 'OFISA A7'],
    'A3, A5 (5 under 5.3), A4 (2), A6 (rang, nobody answered), A7 (rang nobody); M2 (4 under 6) and M3 (rang nobody). A1, A2 and M1 are at or above their role\'s; the GMOs have one caller, so no average; the lost phones are nobody\'s');
  const at = n => d.users.find(u => u.name === n);
  assert.deepEqual(['OFISA A1', 'OFISA A2', 'MENEJA M1', 'GMO G1', 'GMO G2'].map(n => at(n).reachLow), [undefined, undefined, undefined, undefined, undefined], 'a mark is true or it is absent');
  assert.deepEqual([at('OFISA A3').position, at('MENEJA M2').position, at('GMO G1').position], ['Officer', 'Manager', 'GMO'], 'the roles are the ones the report already names');
  assert.deepEqual(d.users.filter(u => /SIMU IMEPOTEA/.test(u.name)).map(u => [u.position, u.reachLow]), [['Simu imepotea', undefined], ['Simu imepotea', undefined]]);
  assert.deepEqual(d.roleAvg.map(a => [a.role, a.n, a.avg]).filter(a => a[0] === 'Officer' || a[0] === 'Manager'), [['Manager', 2, 6], ['Officer', 6, 5.3]]);
  assert.ok(!d.roleAvg.some(a => /GMO|Simu imepotea|Management/.test(a.role)), 'a role with no average, a lost phone and the viewers\' own role (nobody of it rang) are not in the legend: ' + JSON.stringify(d.roleAvg));
  assert.equal(d.roleNote, undefined, 'nothing to apologise for');
  // the cost: the report asks what it always asked: ONE grouped answer, for every team, and no call row
  assert.deepEqual(rollups(asks), ['rpc:call_report_rollup:all']); assert.ok(!asks.includes('from:call_logs'));
});

test('A LEADER WHO HOLDS ONE TEAM IS MEASURED BY THE COMPANY, NOT BY THEIR SLICE: two officers of their own team at five are red because the company of officers averages more, and the legend says how many people that is', async () => {
  const db = fakeDb(book(), { rpc: CALL_REPORT_RPC }), asks = counted(db);
  const d = await report(db, 'dOne');
  assert.deepEqual(d.users.map(u => u.name).filter(n => /OFISA|MENEJA|GMO/.test(n)).sort(), ['GMO G1', 'MENEJA M1', 'OFISA A3', 'OFISA A5'], 'the viewer\'s own team is what is listed');
  assert.deepEqual(flagged(d), ['OFISA A3', 'OFISA A5'], 'on the slice\'s own average (5) neither would be red; on the officers\' of the company (5.3) both are. The manager is above the managers\' 6; the GMO has no average');
  assert.deepEqual(d.roleAvg.map(a => [a.role, a.n, a.avg]).filter(a => a[0] === 'Officer' || a[0] === 'Manager'), [['Manager', 2, 6], ['Officer', 6, 5.3]], 'the people counted are the company\'s (six officers), not the two in view');
  assert.ok(!d.roleAvg.some(a => a.role === 'GMO'), 'only roles with an average');
  // THE ONE READ THAT IS ADDED, and what it is: the same grouped answer for every team, for the same days; no call row, no other table beyond the report's own
  assert.deepEqual(rollups(asks).sort(), ['rpc:call_report_rollup:all', 'rpc:call_report_rollup:scoped']);
  assert.ok(!asks.includes('from:call_logs'));
  assert.equal(asks.filter(a => a === 'from:call_users').length, 2, 'the registrations are read by the report (and its handset check): the company pass shares the report\'s read of them');
});

test('A READ OF THE REGISTRATIONS THAT NEVER ENDS IS NOT JOINED BY A REPORT ASKED LATER: the later report makes its own read and answers (the two passes of one report still share one: the test above)', async () => {
  // the registrations are shared between the two passes of ONE report, begun in the same moment; a read that hangs must not be waited on by every report after it
  const db = fakeDb(book(), { rpc: CALL_REPORT_RPC }), real = db.from.bind(db); let n = 0;
  const never = new Proxy(function () {}, { get: (t, p) => (p === 'then' ? () => {} : never), apply: () => never });   // a builder that is never answered
  db.from = t => (t === 'call_users' && ++n === 2 ? never : real(t));           // the 1st read is the handset check, the 2nd is the whole table of the first report
  report(db, 'dAll').catch(() => {});                                            // never answered: not waited for
  await sleep(30);
  const later = await Promise.race([report(db, 'dAll', NOW + 10000), sleep(2000).then(() => 'HUNG')]);
  assert.notEqual(later, 'HUNG', 'a report asked ten seconds later did not wait on the dead read');
  assert.equal(later.ok, true); assert.equal(later.reachKnown, true);
  assert.ok(later.users.length > 10, 'and it answers with the whole book');
  // inside the three seconds the read is shared (the clock is the report\'s own)
  const db2 = fakeDb(book(), { rpc: CALL_REPORT_RPC }), asks = counted(db2);
  await Promise.all([report(db2, 'dAll', NOW), report(db2, 'dAll', NOW + 1500)]);
  assert.equal(asks.filter(a => a === 'from:call_users').length, 3, 'two handset checks and ONE whole-table read for two reports begun within three seconds');
  asks.length = 0;
  await Promise.all([report(db2, 'dAll', NOW + 20000), report(db2, 'dAll', NOW + 24000)]);
  assert.equal(asks.filter(a => a === 'from:call_users').length, 4, 'two handset checks and TWO whole-table reads for two reports begun four seconds apart');
  // the source: the bound is the report\'s own clock, and a read that has ended is forgotten
  const src = fs.readFileSync(new URL('../api/_lib/call-core.js', import.meta.url), 'utf8');
  assert.match(src, /const CALL_USERS_SHARE_MS = 3000;/);
  assert.match(src, /at >= f\.at && at - f\.at < CALL_USERS_SHARE_MS/);
  assert.match(src, /if \(g && g\.p === p\) callUsersFlight\.delete\(db\)/, 'a read that ends takes out only its own entry');
});

test('THE COMPANY\'S AVERAGES ARE KEPT: a second leader inside five minutes asks nothing more, and a leader who holds every team fills them for the leaders who hold fewer', async () => {
  const db = fakeDb(book(), { rpc: CALL_REPORT_RPC }), asks = counted(db);
  await report(db, 'dAll');                                                   // the all-teams report IS the company's: kept
  asks.length = 0;
  const d = await report(db, 'dOne', NOW + 61000);                              // the teams and the registry are read again by now; the averages are not
  assert.deepEqual(flagged(d), ['OFISA A3', 'OFISA A5']);
  assert.deepEqual(rollups(asks), ['rpc:call_report_rollup:scoped'], 'only the leader\'s own grouped answer');
  asks.length = 0;
  await report(db, 'dOne', NOW + 61000 + ROLE_TTL_MS + 1000);                    // past five minutes: handed out at once, and ONE refresh behind it
  await sleep(30);
  assert.deepEqual(rollups(asks).sort(), ['rpc:call_report_rollup:all', 'rpc:call_report_rollup:scoped']);
  // and another window is its own question
  asks.length = 0;
  await callApi(db, 'api_callReport', ['dOne', '2026-07-21', TO], NOW + 61000 + ROLE_TTL_MS + 2000);
  assert.equal(rollups(asks).length, 2, 'for the days this report is made for');
});

test('THE COMPANY PASS ASKS FOR THE SAME DAYS AS THE REPORT, FOR EVERY TEAM, AND NEVER FALLS BACK TO THE CALL ROWS WHEN THE GROUPED ANSWER FAILS', async () => {
  const seen = [];
  const rpc = { call_report_rollup(store, a) { seen.push({ ...a }); if (a.p_teams == null) throw new Error('the database is busy'); return CALL_REPORT_RPC.call_report_rollup(store, a); } };
  const db = fakeDb(book(), { rpc }), asks = counted(db);
  const d = await report(db, 'dOne', NOW, ['', '']);
  assert.equal(d.ok, true, 'the report itself is the same');
  assert.ok(seen.length >= 1 && seen.every(a => a.p_from === FROM && a.p_to === TO), 'the same days: ' + JSON.stringify(seen));
  assert.ok(seen.some(a => a.p_teams == null) && seen.some(a => Array.isArray(a.p_teams) && a.p_teams.length === 1), 'one for every team and one for the leader\'s');
  assert.ok(!asks.includes('from:call_logs'), 'a failed grouped answer of the COMPANY is never made up from the company\'s call rows: ' + JSON.stringify(asks));
  assert.equal(flagged(d).length, 0, 'no colour without the averages'); assert.equal(d.roleAvg, undefined); assert.equal(d.roleNote, ROLE_NOTE);
  assert.ok(/Wastani wa kila cheo/.test(d.roleNote) && /role averages/.test(d.roleNote), 'said in both languages');
  // not asked again for a minute, and the report is untouched by it
  const before = rollups(asks).length;
  const d2 = await report(db, 'dOne', NOW + 20000);
  assert.equal(d2.roleNote, ROLE_NOTE); assert.equal(rollups(asks).length, before + 1, 'only the leader\'s own answer is asked again inside the minute');
});

test('WHERE THE DATABASE IS BEHIND THE COUNTING RULE nobody is coloured and the report says only what it already said: which file to run', async () => {
  const db = fakeDb(book(), { rpc: CALL_REPORT_OLD_RPC });
  const d = await report(db, 'dOne');
  assert.equal(d.reachKnown, false);
  assert.ok(d.ruleNotePf && /RUN-ME-088/.test(d.ruleNotePf));
  assert.deepEqual([flagged(d).length, d.roleAvg, d.roleNote], [0, undefined, undefined], 'a figure that is not known is never a reason for colour, and nothing is added to what the report says of it');
  assert.ok(d.users.every(u => u.pfCalls === null), 'the figures are dashes, as before');
});

test('THE PORTAL\'S CALL REPORTS TAB AND EVERYTHING ELSE ARE AS THEY WERE: no mark, no legend, and nothing outside the leader-only report asks for the averages', async () => {
  const db = fakeDb(book(), { rpc: CALL_REPORT_RPC });
  const p = await reportCoreForPortal(db, { name: 'ADMIN', role: 'ADMIN', teams: null, tabs: ['calls'] }, { from: FROM, to: TO }, NOW);
  assert.ok(p.users.length > 5 && p.users.every(u => u.reachLow === undefined) && p.roleAvg === undefined && p.roleNote === undefined, 'the portal\'s tab counts every number rung and is not coloured');
  const core = read('api/_lib/call-core.js'), code = bare(core);
  const i = code.indexOf('async function report('), j = code.indexOf('export async function reportCoreForPortal(');
  assert.ok(i > 0 && j > i);
  assert.equal(code.split('roleBaselineBegin(').length - 1, 1 + 0, 'asked in one place: ' + code.split('roleBaselineBegin(').length);
  assert.ok(code.slice(i, j).includes('roleBaselineBegin('), 'and that place is the phone\'s report');
  assert.ok(!/roleAverages|markLow|legendOf|roleBaseline|roleKeep/.test(code.slice(j)), 'not the portal\'s report, nor anything after it in the file');
  const users = code.slice(0, i);
  assert.equal((users.match(/roleAverages\(|markLow\(|roleBaselineBegin\(/g) || []).length, 0, 'no list, sync, boot or bell asks for it');
  for (const f of fs.readdirSync(new URL('../api', import.meta.url)).filter(n => n.endsWith('.js'))) {
    assert.ok(!/role-reach/.test(read('api/' + f)), f + ' does not read the role averages');
  }
  const others = fs.readdirSync(new URL('../api/_lib', import.meta.url)).filter(n => n.endsWith('.js') && n !== 'call-core.js' && n !== 'role-reach.js');
  assert.deepEqual(others.filter(f => /role-reach/.test(read('api/_lib/' + f))), [], 'only the phone\'s report imports it');
  // the module itself holds no read of its own: it is handed the one that makes the numbers
  assert.ok(!/\.from\(|\.rpc\(|fetchAll|rpcAll|import /.test(bare(read('api/_lib/role-reach.js'))), 'no database, no import: the rules and the keeping only');
  assert.ok(!/[^\x00-\x7f]/.test(read('api/_lib/role-reach.js')), 'plain ASCII');
});
