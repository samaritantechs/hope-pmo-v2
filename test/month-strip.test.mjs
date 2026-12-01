/* THE MONTH'S STRIP ON THE PHONE'S NOTIFICATION BAR (handbook Part 190).

     "Kill the "hope live thing" better take a monthly strip of performance sales, early col, col and rec at notification bar inapakia data" -- the owner, 1 Dec 2026

   The installed app's quiet line in the notification bar carries the month so far of the signed-in person's own teams. The server answers it with `monthStrip`,
   and these tests hold what that answer promises:

     1. ONE DEFINITION: the four figures are the JUMLA of the person's own Orodha, month side, to the whole per cent, for an admin, a leader of several teams and a
        team's own code. The test works the JUMLA out AGAIN from the dashboard's own rows (the ratio of the teams' amounts added up), so the two cannot drift.
     2. WHO: the people who may read the dashboard's answer, their own teams only; a lost phone's code is told nothing; the answer holds no amount, no team's
        name, no customer.
     3. WHAT IT COSTS: one company computation for the whole process however many phones ask; a phone's own request reads nothing; a struggling database is asked
        for less, never more; nobody waits for a refresh when a whole reading stands in.
     4. WHAT IT NEVER SAYS: a month that is still filling, yesterday's reading, a nought for a figure nobody measured.

   The book is made up: three teams with different sizes, so that a percentage averaged over teams and one worked out from the amounts differ. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fakeDb } from './fake-db.mjs';
import { SNAPSHOT_TOTALS_RPC, UPLOAD_STATUS_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi, PORTAL_FUNCTIONS, stripLine, STRIP_TEXT, STRIP_BIG_ALL, STRIP_BIG_OWN, noteSettingsWritten } = await import('../api/_lib/portal-core.js');
const { wholePct } = await import('../api/_lib/recovery.js');

const NOW = Date.parse('2026-07-24T09:00:00Z');            // Friday noon, East Africa time
const TODAY = '2026-07-24', YEST = '2026-07-23', MON = '2026-07-20';
const MIN = 60000;
const DOT = '\u00B7', DASH = '\u2014';

const E = (ref, team, exp, status, date = TODAY, type = 'today') => ({ ref, full_name: 'C' + ref, contact: '07120000' + ref, team, payment_expected: exp, arrears: 0,
  todays_status: status, due_summary: '2/6', nc: 0, snapshot_type: type, snapshot_date: date, upload_batch: 'b' + type + date, created_at: date + 'T04:00:00Z' });
const D = (ref, team, arrears, type, date = TODAY, wd = 'FRI') => ({ ref, full_name: 'C' + ref, contact: '07140000' + ref, team, arrears, status: 'Defaulter',
  ds: '3-6', dc: 3, days_elapsed: 45, disb_date: '2026-07-21', initial_inst: 100000, other_inst: 40000, balance: 500000,
  snapshot_type: type, weekday: wd, snapshot_date: date, upload_batch: 'b' + type + date, created_at: date + 'T04:00:00Z' });

function book() {
  return {
    teams: [{ team: 'KONGOWE', manager: 'BOSS K' }, { team: 'MBAGALA', manager: 'BOSS M' }, { team: 'TEMEKE', manager: 'BOSS T' }, { team: 'ILALA', manager: 'BOSS I' }],
    access_codes: [{ code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] }],
    roles: [{ role: 'ADMIN', tabs: ['upload', 'settings'] }],
    settings: [{ key: 'SALES_TARGET_WEEKLY', value: '1000' }],             // a month's target is four weeks of it: 4,000 a team
    loans: [
      { id: 'm1', team: 'KONGOWE', stage: 'approved', principal_amt: 100, approved_date: TODAY },
      { id: 'm2', team: 'MBAGALA', stage: 'approved', principal_amt: 3000, approved_date: MON },
      { id: 'm3', team: 'TEMEKE', stage: 'approved', principal_amt: 900, approved_date: YEST },
    ],
    repayment_snapshots: [
      // KONGOWE: a small book, half collected; MBAGALA: a large one, mostly collected; TEMEKE: no early sheet this month.
      E('111', 'KONGOWE', 1000, 'UNPAID'), E('222', 'KONGOWE', 1000, 'PAID'), E('111', 'KONGOWE', 400, 'UNPAID', YEST),
      E('333', 'KONGOWE', 1000, 'PAID', TODAY, 'initial'), E('444', 'KONGOWE', 1000, 'UNPAID', TODAY, 'initial'),
      E('511', 'MBAGALA', 8000, 'PAID'), E('512', 'MBAGALA', 2000, 'UNPAID'), E('513', 'MBAGALA', 5000, 'PAID', YEST),
      E('521', 'MBAGALA', 6000, 'PAID', TODAY, 'initial'), E('522', 'MBAGALA', 1000, 'UNPAID', TODAY, 'initial'), E('523', 'MBAGALA', 1000, 'PAID', TODAY, 'initial'),
      E('611', 'TEMEKE', 300, 'UNPAID'), E('612', 'TEMEKE', 700, 'PAID', YEST),
    ],
    defaulter_snapshots: [
      D('111', 'KONGOWE', 500, 'initial'), D('555', 'KONGOWE', 700, 'initial'), D('111', 'KONGOWE', 300, 'current'), D('555', 'KONGOWE', 600, 'current'),
      D('999', 'MBAGALA', 900, 'initial'), D('999', 'MBAGALA', 100, 'current'),
      D('777', 'TEMEKE', 400, 'initial'), D('777', 'TEMEKE', 400, 'current'),
    ],
    followup_status: [], followup_comments: [], call_agents: [], received_payments: [], complaints: [], restructures: [], demand_notices: [],
    abnormal_payments: [], call_users: [], call_logs: [],
  };
}

const ADMIN = { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] };
const LEAD = { code: 'L', name: 'LEAD L', role: 'GMO', teams: ['KONGOWE', 'TEMEKE'], tabs: ['dashboard'] };
const TEAMCODE = { code: 'T', name: 'MBAGALA', role: 'FIELD OFFICER', teams: ['MBAGALA'], tabs: ['dashboard'] };
const WALL = { code: 'W', name: 'THE WALL TV', role: 'TV', teams: null, tabs: ['present'] };
const CLERK = { code: 'H', name: 'HR CLERK', role: 'HR', teams: null, tabs: ['advstaff', 'advrep'] };
const QUIET = { code: 'I', name: 'ILALA', role: 'FIELD OFFICER', teams: ['ILALA'], tabs: ['dashboard'] };            // a team with a target and nothing else this month
const NOBOOK = { code: 'N', name: 'NOWHERE', role: 'FIELD OFFICER', teams: ['NOWHERE'], tabs: ['dashboard'] };       // a team no book and no registry names

/** A database that counts every journey to it, can be made slow, and can be made to fail. */
function spy(tables) {
  const db0 = fakeDb(tables || book(), { rpc: { ...SNAPSHOT_TOTALS_RPC, ...UPLOAD_STATUS_RPC } });
  const st = { trips: 0, delayMs: 0, fail: false };
  const wrap = q => new Proxy(q, { get(o, p) {
    if (p === 'then') return (res, rej) => o.then(r => {
      st.trips++;
      const out = st.fail ? { data: null, error: { message: 'connection refused (the test made the database fail)' } } : r;
      if (!st.delayMs) return res(out);
      setTimeout(() => res(out), st.delayMs);        // a real timer: an answer on its way keeps the process alive, as a real request does
      return undefined;
    }, rej);
    const v = o[p];
    return typeof v === 'function' ? (...a) => { const out = v.apply(o, a); return out === o ? wrap(o) : out; } : v;
  } });
  return { db: { from: n => wrap(db0.from(n)), rpc: (n, a) => wrap(db0.rpc(n, a)), _dump: n => db0._dump(n) }, st, raw: db0 };
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
/** Wait until the database has been quiet for a moment: whatever was running behind an answer has finished. */
async function settle(s) { let last = -1; while (last !== s.st.trips) { last = s.st.trips; await sleep(s.st.delayMs ? s.st.delayMs * 6 + 40 : 25); } }
const strip = (s, user, at) => portalApi(s.db, user, 'monthStrip', {}, at == null ? NOW : at);
/** A book whose month ledger is whole: the month report fills it (a cold month fills across loads; see the Orodha's own test in portal.test.mjs). */
async function whole(tables) { const s = spy(tables); await portalApi(s.db, ADMIN, 'monthReport', {}, NOW); s.st.trips = 0; return s; }

/** The JUMLA of an Orodha's month side, worked out again here from the rows the dashboard hands a person: each percentage the ratio of the teams' two amounts
    added up, to one decimal, then the whole per cent the boards print. Deliberately not the server's function. */
function jumlaOf(teamPerf) {
  const sum = k => teamPerf.reduce((n, r) => n + (Number(r[k]) || 0), 0);
  const cell = (num, den) => { const d = sum(den); return d > 0 ? wholePct(Math.round((sum(num) / d) * 1000) / 10) : null; };
  return { sales: cell('mSalesAmt', 'mSalesTarget'), early: cell('mEcol', 'mEexp'), col: cell('mCol', 'mExp'), rec: cell('mRec', 'mUncol') };
}
const four = a => ({ sales: a.sales, early: a.early, col: a.col, rec: a.rec });

test('ONE DEFINITION: the strip is the JUMLA of the person\'s own Orodha, month side, for an admin, a leader of two teams and a team\'s own code', async () => {
  const s = await whole();
  for (const [who, user, expect] of [
    ['the admin', ADMIN, { sales: 25, early: 80, col: 80, rec: 30 }],             // 4,000 of 16,000 (ILALA has a target and no sale); 8,000 of 10,000; 14,700 of 18,400; 1,100 of 3,700
    ['a leader of KONGOWE and TEMEKE', LEAD, { sales: 13, early: 50, col: 50, rec: 18 }],   // 1,000 of 8,000 (12.5 rounds up); 1,000 of 2,000; 1,700 of 3,400; 300 of 1,700
    ['the code of MBAGALA', TEAMCODE, { sales: 75, early: 88, col: 87, rec: 40 }],
  ]) {
    const a = await strip(s, user);
    const d = await portalApi(s.db, user, 'dashboardFull', {}, NOW);
    assert.equal(d.monthReady, true, who + ': the month is whole on the dashboard');
    assert.deepEqual(four(a), jumlaOf(d.teamPerf), who + ': the strip equals the JUMLA of their own dashboard\'s month columns');
    assert.deepEqual(four(a), expect, who + ': and the figures are the ones worked out by hand');
    assert.equal(a.ok, true); assert.equal(a.ready, true); assert.equal(a.why, '');
    assert.equal(a.title, stripLine(a), who + ': the first line is the four figures');
  }
  // a percentage of amounts, never an average of the teams' percentages: the three teams' collection reads 86.7, 41.7 and 70, whose average is 66
  const a = await strip(s, ADMIN);
  assert.equal(a.col, 80);
  assert.notEqual(a.col, Math.round((86.7 + 41.7 + 70) / 3));
});

test('THE WORDS: the four are named as the Orodha names them, in the owner\'s order, and the bar says whose month it is', async () => {
  assert.equal(stripLine({ sales: 84, early: 91, col: 97, rec: 118 }), 'Sales 84% ' + DOT + ' ECol 91% ' + DOT + ' Col 97% ' + DOT + ' Rec 118%');
  assert.equal(stripLine({ sales: 0, early: null, col: 100, rec: null }), 'Sales 0% ' + DOT + ' ECol ' + DASH + ' ' + DOT + ' Col 100% ' + DOT + ' Rec ' + DASH,
    'a figure nobody measured is a dash; a measured nought is a nought');
  assert.ok(stripLine({ sales: 104, early: 100, col: 100, rec: 118 }).length <= 45, 'the longest line still fits one line of a phone\'s bar');
  const s = await whole();
  const all = await strip(s, ADMIN), own = await strip(s, LEAD);
  assert.equal(all.text, STRIP_TEXT); assert.equal(own.text, STRIP_TEXT);
  assert.match(STRIP_TEXT, /mwezi huu \/ this month/);
  assert.equal(all.big, STRIP_BIG_ALL); assert.match(STRIP_BIG_ALL, /kampuni nzima \/ This month so far, the whole company/);
  assert.equal(own.big, STRIP_BIG_OWN); assert.match(STRIP_BIG_OWN, /timu zako \/ This month so far, your teams/);
  assert.equal(all.month, '2026-07'); assert.equal(all.asOf, TODAY);
  assert.equal(all.again, 1800, 'the app is told to ask again in half an hour');
});

test('WHAT THE ANSWER HOLDS: four whole percentages and the words to print; never an amount, a team\'s name, a customer or a leader', async () => {
  const s = await whole();
  for (const user of [ADMIN, LEAD, TEAMCODE]) {
    const a = await strip(s, user);
    assert.deepEqual(Object.keys(a).sort(), ['again', 'asOf', 'big', 'col', 'early', 'month', 'ok', 'ready', 'rec', 'sales', 'text', 'title', 'why']);
    for (const k of ['sales', 'early', 'col', 'rec']) assert.ok(a[k] === null || Number.isInteger(a[k]), k + ' is a whole number or nothing');
    const text = JSON.stringify(a);
    for (const word of ['KONGOWE', 'MBAGALA', 'TEMEKE', 'ILALA', 'BOSS', 'C111', '0712', '0714']) assert.ok(!text.includes(word), 'the answer does not name ' + word);
    for (const amount of ['4000', '16000', '14700', '18400', '3700', '8000']) assert.ok(!text.includes(amount), 'the answer carries no amount (' + amount + ')');
  }
});

test('WHO IS GIVEN IT: whoever may read the dashboard\'s own answer, and nobody else (the same gate as dashboardFull, tried side by side)', async () => {
  const s = await whole();
  const opens = async (user, fn) => { try { await portalApi(s.db, user, fn, {}, NOW); return true; } catch (e) { assert.equal(e.status, 403, fn + ' refuses with 403, not ' + e.status); return false; } };
  for (const [who, user, yes] of [
    ['a holder of the Dashboard', LEAD, true],
    ['a holder of the Presentation alone (the wall TV)', WALL, true],
    ['the admin', ADMIN, true],
    ['a view-only code', { code: 'V', name: 'AUDITOR', role: 'AUDITOR', teams: null, tabs: ['settings'], readOnly: true }, true],
    ['a clerk who holds neither', CLERK, false],
    ['a field officer with no tab at all', { code: 'F', name: 'KONGOWE', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: [] }, false],
  ]) {
    assert.equal(await opens(user, 'monthStrip'), yes, who + (yes ? ' is given the strip' : ' is not given the strip'));
    assert.equal(await opens(user, 'dashboardFull'), yes, who + ': and the dashboard\'s own answer says the same');
  }
  await assert.rejects(() => portalApi(s.db, CLERK, 'monthStrip', {}, NOW), /not open to your role/);
});

test('A PERSON\'S OWN TEAMS ONLY: a scoped code never reads the company\'s figures, and a code whose teams have no book is told nothing', async () => {
  const s = await whole();
  const all = await strip(s, ADMIN), lead = await strip(s, LEAD), team = await strip(s, TEAMCODE);
  assert.notDeepEqual(four(lead), four(all)); assert.notDeepEqual(four(team), four(all)); assert.notDeepEqual(four(team), four(lead));
  // a code written in another case than the book files its team under is still its own team (the door resolves the spelling)
  const odd = await strip(s, { ...TEAMCODE, teams: ['mbagala'] });
  assert.deepEqual(four(odd), four(team));
  // a team with a target and nothing sold, no sheet and no deck: a true nought for sales, dashes for what nobody measured
  const quiet = await strip(s, QUIET);
  assert.equal(quiet.title, 'Sales 0% ' + DOT + ' ECol ' + DASH + ' ' + DOT + ' Col ' + DASH + ' ' + DOT + ' Rec ' + DASH);
  assert.deepEqual(four(quiet), { sales: 0, early: null, col: null, rec: null });
  const none = await strip(s, NOBOOK);
  assert.equal(none.ok, true); assert.equal(none.title, ''); assert.equal(none.text, ''); assert.equal(none.big, '');
  assert.equal(none.why, 'no-teams'); assert.equal(none.ready, true, 'the server did answer: there is nothing to show, and the app clears what it showed');
  assert.deepEqual(four(none), { sales: null, early: null, col: null, rec: null });
});

test('A LOST PHONE IS TOLD NOTHING: its code is walled before the function is looked up, reads nothing, and is never answered 401', async () => {
  const s = await whole();
  await strip(s, ADMIN); s.st.trips = 0;
  for (const user of [{ ...LEAD, lost: true }, { ...ADMIN, lost: true }]) {
    let err = null;
    try { await strip(s, user); } catch (e) { err = e; }
    assert.ok(err, 'refused'); assert.equal(err.status, 503); assert.notEqual(err.status, 401);
    assert.ok(!/lost|imepotea|strip|month/i.test(String(err.message)), 'and the words say nothing of why: ' + err.message);
  }
  assert.equal(s.st.trips, 0, 'nothing was read for it');
});

test('WHAT IT COSTS: fifty phones asking at once on a cold server are ONE company dashboard, and every ask after it reads nothing', async () => {
  const one = await whole();
  await portalApi(one.db, ADMIN, 'dashboardFull', {}, NOW);
  const dashboardTrips = one.st.trips;
  assert.ok(dashboardTrips > 10, 'the yardstick is a real dashboard: ' + dashboardTrips + ' trips');

  const s = await whole();
  const people = Array.from({ length: 50 }, (_, i) => [ADMIN, LEAD, TEAMCODE, WALL][i % 4]);
  const answers = await Promise.all(people.map(u => strip(s, u)));
  assert.ok(answers.every(a => a.ready && a.title), 'all fifty were answered with figures');
  assert.ok(s.st.trips <= dashboardTrips + 2, 'fifty asks cost ' + s.st.trips + ' trips; one dashboard costs ' + dashboardTrips + ' (the door reads the teams once for the scoped codes)');
  assert.deepEqual(four(answers[1]), four(await strip(s, LEAD)));

  s.st.trips = 0;
  for (let i = 0; i < 40; i++) await strip(s, people[i], NOW + i * 30000);      // twenty minutes of asks
  assert.equal(s.st.trips, 0, 'a reading that is young is used as it is: no ask reads the database');

  // whoever asks first, the reading made is the COMPANY's: a team's code asking first on a cold server leaves the admin, asking next, with nothing to read
  const c = await whole();
  assert.deepEqual(four(await strip(c, TEAMCODE)), { sales: 75, early: 88, col: 87, rec: 40 });
  c.st.trips = 0;
  assert.deepEqual(four(await strip(c, ADMIN, NOW + 1000)), { sales: 25, early: 80, col: 80, rec: 30 }, 'the admin reads the company\'s figures off the reading the team\'s code started');
  assert.deepEqual(four(await strip(c, LEAD, NOW + 2000)), { sales: 13, early: 50, col: 50, rec: 18 });
  assert.ok(c.st.trips <= 1, 'and neither of them read the database for it (' + c.st.trips + ' trips: the door reads the teams once for a scoped code)');
});

test('FOR FREE: a whole-book viewer\'s dashboard of THIS week refreshes the strip\'s reading; a past week\'s never does', async () => {
  const s = await whole();
  await portalApi(s.db, ADMIN, 'dashboardFull', {}, NOW);                     // the admin opens the dashboard
  s.st.trips = 0;
  const a = await strip(s, LEAD, NOW + 1000);
  assert.equal(s.st.trips, 0, 'the strip found the admin\'s reading: it read nothing');
  assert.deepEqual(four(a), { sales: 13, early: 50, col: 50, rec: 18 });

  // the book moves (an upload: TEMEKE collects), and the admin's next dashboard, a minute on, carries it to the strip
  await s.raw.from('repayment_snapshots').insert([E('613', 'TEMEKE', 1700, 'PAID')]);
  await portalApi(s.db, ADMIN, 'dashboardFull', {}, NOW + 61000);
  s.st.trips = 0;
  const b = await strip(s, LEAD, NOW + 62000);
  assert.equal(s.st.trips, 0);
  const d = await portalApi(s.db, LEAD, 'dashboardFull', {}, NOW + 62000);
  assert.deepEqual(four(b), jumlaOf(d.teamPerf), 'the strip follows the book through the admin\'s dashboard');
  assert.notEqual(b.col, a.col, 'and it did move: ' + a.col + ' to ' + b.col);

  // the company line of a scoped person's Orodha (orodhaJudge) is the same company answer: it keeps the strip's rows too, for THIS week only
  const j = await whole();
  const judged = await portalApi(j.db, LEAD, 'orodhaJudge', { rows: [{ team: 'KONGOWE', mColPct: 41.7 }] }, NOW);
  assert.equal(judged.ok, true);
  j.st.trips = 0;
  assert.deepEqual(four(await strip(j, TEAMCODE, NOW + 1000)), { sales: 75, early: 88, col: 87, rec: 40 });
  assert.equal(j.st.trips, 0, 'the strip found the company line\'s reading: it read nothing');
  const k = await whole();
  await portalApi(k.db, LEAD, 'orodhaJudge', { weekOf: '2026-07-13', rows: [{ team: 'KONGOWE', mColPct: 41.7 }] }, NOW);
  k.st.trips = 0;
  assert.equal((await strip(k, TEAMCODE, NOW + 1000)).ready, true);
  assert.ok(k.st.trips > 0, 'the company line of LAST week is not this month so far: the strip made its own reading');

  // a dashboard of LAST week, or a scoped person's own, is not the company's month so far: neither is kept
  const t = await whole();
  await portalApi(t.db, ADMIN, 'dashboardFull', { weekOf: '2026-07-13' }, NOW);
  await portalApi(t.db, LEAD, 'dashboardFull', {}, NOW);
  await portalApi(t.db, ADMIN, 'dashboardFull', { teams: ['KONGOWE'] }, NOW);
  t.st.trips = 0;
  const c = await strip(t, TEAMCODE, NOW + 1000);
  assert.ok(t.st.trips > 0, 'the strip had to make its own reading');
  assert.deepEqual(four(c), { sales: 75, early: 88, col: 87, rec: 40 });
});

test('NOBODY WAITS FOR A REFRESH: past half an hour the old reading answers at once while ONE new one is made behind it', async () => {
  const s = await whole();
  const first = await strip(s, ADMIN);
  assert.equal(first.col, 80);
  await s.raw.from('repayment_snapshots').insert([E('613', 'TEMEKE', 1700, 'PAID')]);
  s.st.trips = 0; s.st.delayMs = 8;                                            // the database is slow now
  const later = NOW + 31 * MIN;
  const [a, b, c] = await Promise.all([strip(s, ADMIN, later), strip(s, LEAD, later), strip(s, TEAMCODE, later)]);
  const seen = s.st.trips;
  assert.equal(a.col, 80, 'the old reading answered');
  assert.equal(b.ready, true); assert.equal(c.ready, true);
  await settle(s);
  assert.ok(s.st.trips > seen, 'the answers came while the new reading was still being made (' + seen + ' of ' + s.st.trips + ' trips answered by then)');
  const total = s.st.trips;
  s.st.delayMs = 0;
  const next = await strip(s, ADMIN, later + 1000);
  assert.equal(s.st.trips, total, 'the new reading is used: nothing more is read');
  assert.notEqual(next.col, 80, 'and it carries the book as it is now');
  // three people past the half hour started ONE refresh between them
  const one = await whole(); await portalApi(one.db, ADMIN, 'dashboardFull', {}, NOW);
  assert.ok(total <= one.st.trips + 2, 'one refresh, not three: ' + total + ' trips against one dashboard\'s ' + one.st.trips);
});

test('A MONTH THAT IS STILL FILLING IS NOT SHOWN: no line, "not yet", and it never replaces a whole reading of the same day', async () => {
  const cold = spy();                                                           // nobody has filled the month's ledger
  const a = await strip(cold, ADMIN);
  assert.equal(a.ok, true); assert.equal(a.ready, false); assert.equal(a.why, 'filling');
  assert.equal(a.title, ''); assert.equal(a.text, ''); assert.equal(a.big, '');
  assert.deepEqual(four(a), { sales: null, early: null, col: null, rec: null }, 'not even the sales figure the half month would have shown');
  assert.equal(a.again, 300, 'the app asks again in five minutes');
  const d = await portalApi(cold.db, ADMIN, 'dashboardFull', {}, NOW);
  assert.equal(d.monthReady, false, 'the dashboard itself says the month is still filling');

  // inside the pause nothing more is computed for it; after it the month has filled (across loads) and the line comes
  const before = cold.st.trips;
  const again = await strip(cold, LEAD, NOW + 2 * MIN);
  assert.equal(again.why, 'filling');
  assert.ok(cold.st.trips - before <= 1, 'no second company dashboard inside five minutes (' + (cold.st.trips - before) + ' trips: the door\'s own)');
  await portalApi(cold.db, ADMIN, 'monthReport', {}, NOW);
  const filled = await strip(cold, LEAD, NOW + 6 * MIN);
  assert.equal(filled.ready, true); assert.deepEqual(four(filled), { sales: 13, early: 50, col: 50, rec: 18 });

  // a whole reading of today is not replaced by a later half one (the month's ledger lost its stored days: it fills again across loads, and says "not yet" meanwhile)
  const s = await whole();
  const good = await strip(s, ADMIN);
  assert.equal(good.col, 80);
  await s.raw.from('settings').delete().eq('key', 'MONTH_LEDGER_2026-07');
  noteSettingsWritten(s.db);                                                    // this server's 20-second memo of the settings is dropped, as a write drops it
  const half = await portalApi(s.db, ADMIN, 'dashboardFull', {}, NOW + 2 * MIN);
  assert.equal(half.monthReady, false, 'the admin\'s own dashboard came without its month');
  const still = await strip(s, ADMIN, NOW + 3 * MIN);
  assert.equal(still.ready, true); assert.equal(still.col, 80, 'the whole reading still stands, and is still called young');
  // on a server that holds nothing whole, the same half reading gives no line
  const fresh = spy();
  assert.equal((await portalApi(fresh.db, ADMIN, 'dashboardFull', {}, NOW)).monthReady, false);
  assert.equal((await strip(fresh, ADMIN, NOW + 1000)).why, 'filling');
});

test('A STRUGGLING DATABASE IS ASKED FOR LESS: a failed reading is "not yet", and the next one is not started for five minutes', async () => {
  const s = await whole();
  s.st.fail = true;
  const a = await strip(s, ADMIN);
  assert.equal(a.ok, true); assert.equal(a.ready, false); assert.equal(a.why, 'late'); assert.equal(a.title, ''); assert.equal(a.again, 300);
  const afterFirst = s.st.trips;
  assert.ok(afterFirst > 0, 'it did try once');
  for (const at of [NOW + 1000, NOW + MIN, NOW + 4 * MIN + 59000]) {
    const b = await strip(s, ADMIN, at);
    assert.equal(b.why, 'late');
  }
  assert.equal(s.st.trips, afterFirst, 'three more asks inside five minutes started nothing');
  await strip(s, ADMIN, NOW + 5 * MIN + 1000);
  assert.ok(s.st.trips > afterFirst, 'after five minutes it tries once more');
  // the database comes back: the next try brings the line
  s.st.fail = false;
  const back = await strip(s, ADMIN, NOW + 11 * MIN);
  assert.equal(back.ready, true); assert.equal(back.col, 80);

  // and a failure never takes a whole reading away: it goes on standing in
  const t = await whole();
  assert.equal((await strip(t, ADMIN)).col, 80);
  t.st.fail = true;
  const stood = await strip(t, ADMIN, NOW + 40 * MIN);
  assert.equal(stood.ready, true); assert.equal(stood.col, 80, 'forty minutes on, with the database failing, the reading still answers');
  await settle(t);
  const stood2 = await strip(t, ADMIN, NOW + 2 * 60 * MIN + 59 * MIN);
  assert.equal(stood2.col, 80, 'and up to three hours');
  const gone = await strip(t, ADMIN, NOW + 3 * 60 * MIN + MIN);
  assert.equal(gone.why, 'late', 'past three hours it is too old to show');
  assert.equal(gone.title, '');
});

test('A SLOW DATABASE: a request waits only its budget, the reading that arrives later is used, and a refresh that has run past ninety seconds is not waited for', async () => {
  const save = process.env.STRIP_BUDGET_MS;
  try {
    const s = await whole();
    s.st.delayMs = 12;                                                          // a company dashboard now takes a few hundred milliseconds
    process.env.STRIP_BUDGET_MS = '40';
    const t0 = Date.now();
    const a = await strip(s, ADMIN);
    const waited = Date.now() - t0;
    assert.equal(a.why, 'late'); assert.equal(a.ready, false);
    assert.ok(waited < 1500, 'it gave up after its budget (' + waited + ' ms), not after the dashboard');
    const mid = s.st.trips;
    await settle(s);
    assert.ok(s.st.trips > mid, 'the reading went on being made after the answer');
    const total = s.st.trips;
    s.st.delayMs = 0;
    const b = await strip(s, LEAD, NOW + 20000);
    assert.equal(b.ready, true); assert.deepEqual(four(b), { sales: 13, early: 50, col: 50, rec: 18 });
    assert.equal(s.st.trips, total, 'the late reading was kept: the next ask reads nothing');

    // a refresh still running after ninety seconds is not waited for at all, whatever the budget
    const h = await whole();
    h.st.delayMs = 60;                                                          // very slow: the dashboard takes seconds
    process.env.STRIP_BUDGET_MS = '30';
    assert.equal((await strip(h, ADMIN)).why, 'late');
    process.env.STRIP_BUDGET_MS = '20000';
    const t1 = Date.now();
    const c = await strip(h, ADMIN, NOW + 91000);
    const waited2 = Date.now() - t1;
    assert.equal(c.why, 'late');
    assert.ok(waited2 < 1000, 'it did not wait for the stuck refresh (' + waited2 + ' ms with a 20-second budget)');
    h.st.delayMs = 0;
    await settle(h);
  } finally { if (save == null) delete process.env.STRIP_BUDGET_MS; else process.env.STRIP_BUDGET_MS = save; }
});

test('YESTERDAY IS NOT TODAY, AND A CLOCK THAT WENT BACK IS NOT TRUSTED: a reading twenty minutes old is not used across midnight (on the 1st it would be last month\'s)', async () => {
  const s = await whole();
  const tenTo = Date.parse('2026-07-24T20:50:00Z');                             // ten to midnight on Friday, East Africa time
  assert.equal((await strip(s, ADMIN, tenTo)).asOf, TODAY);
  s.st.trips = 0;
  assert.equal((await strip(s, ADMIN, tenTo + 5 * MIN)).asOf, TODAY);
  assert.equal(s.st.trips, 0, 'five minutes later, still Friday: the reading is used');
  const tenPast = Date.parse('2026-07-24T21:10:00Z');                           // ten past midnight: Saturday
  const a = await strip(s, ADMIN, tenPast);
  assert.equal(a.asOf, '2026-07-25');
  assert.ok(s.st.trips > 0, 'Friday\'s reading, twenty minutes old, was not used on Saturday: a new one was made');
  // a reading stamped ahead of the clock (the clock went back) is not used either: a new one is made, and nothing breaks
  const t = await whole();
  assert.equal((await strip(t, ADMIN, NOW + 20 * MIN)).ready, true);
  t.st.trips = 0;
  const b = await strip(t, ADMIN, NOW);
  assert.ok(t.st.trips > 0, 'the reading from "twenty minutes in the future" was not trusted');
  assert.equal(b.ready, true); assert.equal(b.col, 80);
});

test('A FIGURE NOBODY MEASURED IS A DASH, NEVER A NOUGHT, and a measured nought is a nought', async () => {
  const s = await whole();
  // TEMEKE has no early sheet this month and its deck did not move: early is not known, recovery is a measured nought
  const a = await strip(s, { ...TEAMCODE, teams: ['TEMEKE'], name: 'TEMEKE' });
  assert.equal(a.early, null); assert.equal(a.rec, 0); assert.equal(a.sales, 23); assert.equal(a.col, 70);
  assert.equal(a.title, 'Sales 23% ' + DOT + ' ECol ' + DASH + ' ' + DOT + ' Col 70% ' + DOT + ' Rec 0%');
  // a book with nothing but a deck this month: there is always a target, so sales is a measured nought; the three others were not measured
  const t = book();
  t.loans = []; t.repayment_snapshots = []; t.defaulter_snapshots = [D('111', 'KONGOWE', 500, 'initial')];
  const e = await whole(t);
  const b = await strip(e, ADMIN);
  assert.deepEqual(four(b), { sales: 0, early: null, col: null, rec: null });
  assert.equal(b.title, 'Sales 0% ' + DOT + ' ECol ' + DASH + ' ' + DOT + ' Col ' + DASH + ' ' + DOT + ' Rec ' + DASH);
});

test('NOT ON THE TWO PATHS THAT NEVER SLOW DOWN: the upload and the call app name nothing of the strip, and the function is registered once', async () => {
  const read = f => readFile(new URL('../' + f, import.meta.url), 'utf8');
  for (const f of ['api/upload.js', 'api/call.js', 'api/_lib/call-core.js', 'api/_lib/dashboard-core.js', 'api/_lib/notify.js']) {
    const src = await read(f);
    for (const name of ['monthStrip', 'companyMonthRows_', 'noteCompanyOrodha_', 'STRIP_MEMO']) assert.ok(!src.includes(name), f + ' does not name ' + name);
  }
  assert.equal(PORTAL_FUNCTIONS.filter(f => f === 'monthStrip').length, 1);
  const core = await read('api/_lib/portal-core.js');
  assert.match(core, /\n  monthStrip: \['dashboard', 'present'\],\n/, 'its gate is written beside the dashboard\'s');
  assert.match(core, /dashboardFull: \['dashboard', 'present'\]/, 'and the dashboard\'s gate is still those two tabs');
  // the two places that keep the company's rows keep THIS week's answer only
  assert.match(core, /if \(own && !asOf0\.past && !asOf0\.future\) noteCompanyOrodha_\(db, nowMs, out\);/);
  assert.match(core, /if \(ans && !wk\.past && !wk\.future\) noteCompanyOrodha_\(db, nowMs, ans\);/);
  // the strip itself reads no table: it adds up rows already in memory (the one database client call in it is the shared dashboard)
  const body = core.slice(core.indexOf('async function monthStrip('), core.indexOf('/* THE CUSTOMERS BEHIND A RECOVERY TILE.'));
  assert.ok(body.length > 400 && body.length < 2500, 'the function is where the test looks: ' + body.length + ' characters');
  assert.ok(!/db\.from\(|db\.rpc\(|fetchAll\(|settingNum\(|settingsMany\(/.test(body), 'monthStrip reads no table of its own');
});
