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
     5. A READING IS TRUSTED ONLY WHEN A SECOND ONE AGREES WITH IT (Part 190, addendum 1): a deck being uploaded in slices is never shown half written while
        a settled reading is held; the same computation handed back does not confirm itself; the pause after a reading that settled nothing doubles
        (5, 10, 20, 30 minutes); and the strip's own refresh is never what a dashboard's request is made to wait for.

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
const { noteAnswersChanged, ANSWER_TTL_MS, answerSlot } = await import('../api/_lib/answer-cache.js');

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

/** A database that counts every journey to it, can be made slow, can be made to fail, and can be made to stop answering (`hold(n)`: after n more journeys
    every journey waits; `stop()` lets NEW journeys through again while the held ones stay held, as a computation left behind by a paused host stays;
    `release()` lets the held ones finish, so that no test leaves anything hanging). `noRpc`: a book without the totals functions, whose month never reads
    as whole. */
function spy(tables, opts) {
  const db0 = fakeDb(tables || book(), { rpc: opts && opts.noRpc ? {} : { ...SNAPSHOT_TOTALS_RPC, ...UPLOAD_STATUS_RPC } });
  const st = { trips: 0, delayMs: 0, fail: false, gate: null, holdFrom: 0 };
  st.hold = (after = 0) => { let open; const gate = new Promise(r => { open = r; }); st.gate = gate; st.holdFrom = st.trips + after; return { stop() { if (st.gate === gate) st.gate = null; }, release() { if (st.gate === gate) st.gate = null; open(); } }; };
  const wrap = q => new Proxy(q, { get(o, p) {
    if (p === 'then') return (res, rej) => o.then(r => {
      st.trips++;
      const out = st.fail ? { data: null, error: { message: 'connection refused (the test made the database fail)' } } : r;
      const go = () => { if (!st.delayMs) return res(out); setTimeout(() => res(out), st.delayMs); };      // a real timer: an answer on its way keeps the process alive, as a real request does
      if (st.gate && st.trips > st.holdFrom) st.gate.then(go); else go();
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
/** The same, with its reading SETTLED: a second reading, five minutes after the first, has agreed with it (a phone coming back at the pace it was told).
    A settled reading is used as it is for half an hour from T5. */
const T5 = NOW + 5 * MIN;
async function settled(tables) { const s = await whole(tables); await strip(s, ADMIN); await strip(s, ADMIN, T5); await settle(s); s.st.trips = 0; return s; }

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
  const s = await settled();
  const all = await strip(s, ADMIN, T5 + 1000), own = await strip(s, LEAD, T5 + 1000);
  assert.equal(all.text, STRIP_TEXT); assert.equal(own.text, STRIP_TEXT);
  assert.match(STRIP_TEXT, /mwezi huu \/ this month/);
  assert.equal(all.big, STRIP_BIG_ALL); assert.match(STRIP_BIG_ALL, /kampuni nzima \/ This month so far, the whole company/);
  assert.equal(own.big, STRIP_BIG_OWN); assert.match(STRIP_BIG_OWN, /timu zako \/ This month so far, your teams/);
  assert.equal(all.month, '2026-07'); assert.equal(all.asOf, TODAY);
  assert.equal(all.again, 1800, 'the app is told to ask again in half an hour');
  assert.equal(own.again, 1800);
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

  // the first reading waits to be confirmed: inside five minutes nothing is read (a second reading could not confirm it yet, then the pause holds)
  s.st.trips = 0;
  for (let i = 0; i < 10; i++) assert.equal((await strip(s, people[i], NOW + i * 30000)).again, 300, 'and each phone is told to come back in five minutes');
  assert.equal(s.st.trips, 0, 'ten asks in the first five minutes read nothing');
  // the ask at five minutes makes the ONE reading that confirms the first
  const conf = await strip(s, people[10], NOW + 5 * MIN);
  await settle(s);
  assert.ok(s.st.trips > 10 && s.st.trips <= dashboardTrips + 2, 'one more company dashboard, and only one (' + s.st.trips + ' trips against ' + dashboardTrips + ')');
  assert.equal(conf.again, 1800, 'the two readings agree: the phone is told half an hour');
  // and from then on the half hour: a settled reading that is young is used as it is
  s.st.trips = 0;
  for (let i = 11; i < 70; i++) assert.equal((await strip(s, people[i % 50], NOW + i * 30000)).again, 1800);     // five and a half to thirty-four and a half minutes
  assert.equal(s.st.trips, 0, 'a settled reading that is young is used as it is: fifty-nine asks read nothing');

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
  const s = await settled();
  const first = await strip(s, ADMIN, T5 + 1000);
  assert.equal(first.col, 80);
  await s.raw.from('repayment_snapshots').insert([E('613', 'TEMEKE', 1700, 'PAID')]);
  s.st.trips = 0; s.st.delayMs = 8;                                            // the database is slow now
  const later = T5 + 31 * MIN;
  const [a, b, c] = await Promise.all([strip(s, ADMIN, later), strip(s, LEAD, later), strip(s, TEAMCODE, later)]);
  const seen = s.st.trips;
  assert.equal(a.col, 80, 'the old reading answered');
  assert.equal(b.ready, true); assert.equal(c.ready, true);
  await settle(s);
  assert.ok(s.st.trips > seen, 'the answers came while the new reading was still being made (' + seen + ' of ' + s.st.trips + ' trips answered by then)');
  const total = s.st.trips;
  s.st.delayMs = 0;
  /* The new reading does not agree with the settled one (the book moved). Until a second reading agrees with IT, the settled one goes on being handed out:
     a consistent figure some minutes behind, and the phone is told to come back in five minutes, not in half an hour. */
  const next = await strip(s, ADMIN, later + 1000);
  assert.equal(s.st.trips, total, 'nothing more is read for it');
  assert.equal(next.col, 80, 'the settled reading still answers'); assert.equal(next.again, 300);
  const then = await strip(s, ADMIN, later + 5 * MIN);                          // the second reading of the book as it is now
  assert.notEqual(then.col, 80, 'two readings agree: the strip carries the book as it is now');
  assert.equal(then.again, 1800);
  const d = await portalApi(s.db, ADMIN, 'dashboardFull', {}, later + 5 * MIN);
  assert.deepEqual(four(then), jumlaOf(d.teamPerf), 'and it is the dashboard\'s own JUMLA');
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
  const second = await strip(s, ADMIN, NOW + 5 * MIN + 1000);
  assert.ok(s.st.trips > afterFirst, 'after five minutes it tries once more');
  assert.equal(second.again, 600, 'and after the second failure the phone is told ten minutes: the pause doubles');
  // the database comes back: nothing is started inside the ten minutes, and the try after them brings the line
  s.st.fail = false;
  const afterSecond = s.st.trips;
  assert.equal((await strip(s, ADMIN, NOW + 11 * MIN)).why, 'late');
  assert.equal(s.st.trips, afterSecond, 'six minutes into the ten-minute pause nothing is started');
  const back = await strip(s, ADMIN, NOW + 15 * MIN + 2000);
  assert.equal(back.ready, true); assert.equal(back.col, 80);
  assert.equal(back.again, 300, 'the first whole reading after the failures is confirmed five minutes on, not thirty');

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
  await strip(s, ADMIN, tenTo - 5 * MIN);                                       // a quarter to: the first reading
  const settledAt = await strip(s, ADMIN, tenTo);                               // ten to: a second agrees with it, so it is settled and good for half an hour
  assert.equal(settledAt.asOf, TODAY); assert.equal(settledAt.again, 1800);
  await settle(s); s.st.trips = 0;
  assert.equal((await strip(s, ADMIN, tenTo + 2 * MIN)).asOf, TODAY);
  assert.equal(s.st.trips, 0, 'two minutes later, still Friday: the reading is used');
  const tenPast = Date.parse('2026-07-24T21:10:00Z');                           // ten past midnight: Saturday
  const a = await strip(s, ADMIN, tenPast);
  assert.equal(a.asOf, '2026-07-25');
  assert.ok(s.st.trips > 0, 'Friday\'s settled reading, twenty minutes old, was not used on Saturday: a new one was made');
  assert.equal(a.again, 300, 'and Saturday\'s first reading is not settled by Friday\'s: it waits for a second of its own');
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

/* ---- A READING IS TRUSTED ONLY WHEN A SECOND ONE AGREES WITH IT (handbook Part 190, addendum 1) ---- */

/** The evening of the test's Friday: the morning file is in, the evening (current) defaulters file is not. Returns the book without it, and the file's rows. */
const EVE = Date.parse('2026-07-24T16:55:00Z');                                 // 19:55 East Africa time
function eveningBook() {
  const b = book();
  const evening = b.defaulter_snapshots.filter(r => r.snapshot_type === 'current').map(r => ({ ...r, upload_batch: 'bevening', created_at: '2026-07-24T17:31:00Z' }));
  b.defaulter_snapshots = b.defaulter_snapshots.filter(r => r.snapshot_type !== 'current');
  return { b, evening, slice1: evening.filter(r => r.team === 'KONGOWE'), rest: evening.filter(r => r.team !== 'KONGOWE') };
}
/** That server at 20:00 with its reading settled (two readings five minutes apart): recovery is not measured yet, there being no later file. */
async function eveningSettled() {
  const e = eveningBook();
  const s = spy(e.b); await portalApi(s.db, ADMIN, 'monthReport', {}, EVE);
  assert.equal((await strip(s, TEAMCODE, EVE)).again, 300, 'the first reading is not settled: come back in five minutes');
  const ok = await strip(s, TEAMCODE, EVE + 5 * MIN);
  assert.equal(ok.rec, null); assert.equal(ok.again, 1800, 'the second agrees: settled');
  await settle(s);
  return { s, ...e };
}
/** What a reading of the HALF-WRITTEN day says (the first slice in, the rest not), worked out on a server of its own: MBAGALA's code and the company. */
async function halfWritten() {
  const e = eveningBook();
  e.b.defaulter_snapshots.push(...e.slice1);
  const o = spy(e.b); await portalApi(o.db, ADMIN, 'monthReport', {}, EVE);
  return { team: (await strip(o, TEAMCODE, EVE + 36 * MIN)).rec, all: (await strip(o, ADMIN, EVE + 36 * MIN)).rec };
}

test('A DECK BEING UPLOADED IS NEVER SHOWN HALF WRITTEN while a settled reading is held: the phone keeps the settled figures until two readings of the new book agree', async () => {
  const half = await halfWritten();
  assert.deepEqual(half, { team: 45, all: 43 }, 'the yardstick: a reading made mid-upload says Rec 45% for MBAGALA and 43% for the company');
  const { s, slice1, rest } = await eveningSettled();
  // 20:31: the evening file is going up. Its first slice (KONGOWE) is written; MBAGALA's and TEMEKE's rows are in slices still to come.
  await s.raw.from('defaulter_snapshots').insert(slice1);
  const mid = EVE + 36 * MIN;
  const a1 = await strip(s, TEAMCODE, mid);
  assert.equal(a1.rec, null, 'the settled reading, thirty-one minutes old, answers at once'); assert.equal(a1.again, 1800);
  await settle(s);                                                              // ONE new reading was made behind it: of the half-written day
  await s.raw.from('defaulter_snapshots').insert(rest);                         // the upload finishes a moment later
  // two minutes on, the half-written reading is in memory and nobody is handed it
  const a2 = await strip(s, TEAMCODE, mid + 2 * MIN), c2 = await strip(s, ADMIN, mid + 2 * MIN);
  assert.equal(a2.rec, null, 'MBAGALA\'s code is still handed the settled reading'); assert.equal(c2.rec, null, 'and so is the admin');
  assert.equal(a2.again, 300, 'and is told to come back in five minutes, not in half an hour');
  // five minutes on, a second reading (the whole file) does not agree with the half one: neither is trusted yet
  const a3 = await strip(s, TEAMCODE, mid + 5 * MIN);
  assert.equal(a3.rec, null); assert.equal(a3.again, 600, 'the pause doubles: ten minutes');
  // fifteen minutes on, a third reading agrees with the second: settled, and it is the dashboard's own figure
  const a4 = await strip(s, TEAMCODE, mid + 15 * MIN), c4 = await strip(s, ADMIN, mid + 15 * MIN);
  const d = await portalApi(s.db, TEAMCODE, 'dashboardFull', {}, mid + 15 * MIN);
  assert.deepEqual(four(a4), jumlaOf(d.teamPerf)); assert.equal(a4.rec, 40); assert.equal(c4.rec, 30);
  assert.equal(a4.again, 1800);
  for (const x of [a1, a2, a3, a4]) assert.notEqual(x.rec, half.team, 'at no ask was MBAGALA\'s code handed the half-written figure');
  for (const x of [c2, c4]) assert.notEqual(x.rec, half.all);
});

test('THE SAME THROUGH A DASHBOARD: a whole-book viewer\'s dashboard, or a scoped person\'s company line, read mid-upload never puts the half-written day on the phones', async () => {
  const half = await halfWritten();
  for (const via of ['dashboardFull', 'orodhaJudge']) {
    const { s, slice1, rest } = await eveningSettled();
    await s.raw.from('defaulter_snapshots').insert(slice1);
    const mid = EVE + 20 * MIN;                                                 // the settled reading is fifteen minutes old: no reading of the strip's own is due
    if (via === 'dashboardFull') await portalApi(s.db, ADMIN, 'dashboardFull', {}, mid);
    else assert.equal((await portalApi(s.db, LEAD, 'orodhaJudge', { rows: [{ team: 'KONGOWE', mColPct: 41.7 }] }, mid)).ok, true);
    await s.raw.from('defaulter_snapshots').insert(rest);
    s.st.trips = 0;
    const a = await strip(s, TEAMCODE, mid + MIN);
    assert.equal(a.rec, null, via + ': the settled reading is still what a phone is handed'); assert.notEqual(a.rec, half.team);
    assert.equal(a.again, 300);
    assert.ok(s.st.trips <= 1, via + ': and nothing was read for it');
    const b = await strip(s, TEAMCODE, mid + 4 * MIN);                           // a reading of the strip's own: the whole file, which does not agree with the half one
    assert.equal(b.rec, null); assert.equal(b.again, 300);
    const c = await strip(s, TEAMCODE, mid + 9 * MIN);                           // and one that agrees with it
    assert.equal(c.rec, 40, via + ': the settled figure is the whole file\'s'); assert.equal(c.again, 1800);
  }
});

test('A SERVER THAT HOLDS NOTHING SETTLED hands the first reading, there being nothing better, and tells the phone five minutes; the second reading settles it', async () => {
  const s = await whole();
  const a = await strip(s, LEAD);
  assert.equal(a.ready, true); assert.deepEqual(four(a), { sales: 13, early: 50, col: 50, rec: 18 }); assert.equal(a.again, 300);
  s.st.trips = 0;
  const b = await strip(s, LEAD, NOW + 5 * MIN);
  assert.ok(s.st.trips > 10, 'the ask at five minutes made the second reading (' + s.st.trips + ' trips)');
  assert.deepEqual(four(b), four(a)); assert.equal(b.again, 1800);
  // a first reading made mid-upload on such a server IS handed out (the limit of the rule, said in the handbook), for one five-minute pace at most
  const half = await halfWritten();
  const e = eveningBook(); e.b.defaulter_snapshots.push(...e.slice1);
  const c = spy(e.b); await portalApi(c.db, ADMIN, 'monthReport', {}, EVE);
  const first = await strip(c, TEAMCODE, EVE + 36 * MIN);
  assert.equal(first.rec, half.team); assert.equal(first.again, 300, 'the phone is back in five minutes');
  await c.raw.from('defaulter_snapshots').insert(e.rest);
  const second = await strip(c, TEAMCODE, EVE + 41 * MIN);
  assert.equal(second.rec, 40, 'and is then handed the whole file\'s figure'); assert.equal(second.again, 600);
  assert.equal((await strip(c, TEAMCODE, EVE + 51 * MIN)).again, 1800);
});

test('A SECOND READING MUST BE A SECOND READING: one computation handed back from the cache does not confirm itself, and neither does a new one too soon after the first', async () => {
  assert.ok(ANSWER_TTL_MS < 3 * MIN, 'the answer cache keeps a computation for less than the three minutes a confirmation waits');
  const s = await whole();
  await portalApi(s.db, ADMIN, 'dashboardFull', {}, NOW);                       // the admin opens the dashboard: the first reading
  const one = s.st.trips;
  for (const at of [NOW + 10000, NOW + 59000]) await portalApi(s.db, ADMIN, 'dashboardFull', {}, at);    // and looks twice more inside the minute
  assert.equal(s.st.trips, one, 'both were the first computation handed back');
  assert.equal((await strip(s, ADMIN, NOW + 60000)).again, 300, 'three sightings of ONE computation settle nothing');
  await portalApi(s.db, ADMIN, 'dashboardFull', {}, NOW + 2 * MIN);             // a NEW computation of the same figures, two minutes after they were first seen
  assert.ok(s.st.trips > one, 'that one was a new computation');
  assert.equal((await strip(s, ADMIN, NOW + 2 * MIN + 1000)).again, 300, 'two minutes is too soon: an upload\'s slices are a minute or more apart');
  await portalApi(s.db, ADMIN, 'dashboardFull', {}, NOW + 4 * MIN);             // and one four minutes after
  s.st.trips = 0;
  const a = await strip(s, ADMIN, NOW + 4 * MIN + 1000);
  assert.equal(a.again, 1800, 'settled'); assert.equal(s.st.trips, 0, 'by the admin\'s own dashboards: the strip read nothing');
});

test('THE PAUSE DOUBLES: after a reading that settled nothing the next is not started for 5, then 10, 20 and 30 minutes, and the phone is told the same pace', async () => {
  for (const [what, make, why] of [
    ['a database that fails', async () => { const s = await whole(); s.st.fail = true; return s; }, 'late'],
    ['a month that never reads as whole', async () => spy(book(), { noRpc: true }), 'filling'],
  ]) {
    const s = await make();
    const seq = [];
    let t = NOW, last = s.st.trips;
    for (let i = 0; i < 6; i++) {                                               // the phone comes back exactly when it is told
      const a = await strip(s, ADMIN, t);
      await settle(s);
      assert.equal(a.why, why, what);
      seq.push([Math.round((t - NOW) / MIN), s.st.trips > last, a.again]); last = s.st.trips;
      t += a.again * 1000;
    }
    assert.deepEqual(seq, [[0, true, 300], [5, true, 600], [15, true, 1200], [35, true, 1800], [65, true, 1800], [95, true, 1800]],
      what + ': minutes from the first ask, whether a reading was started, and the seconds the phone is told');
    // and nothing is started inside a pause: twenty-nine minutes after the last try
    const before = s.st.trips;
    const mid = await strip(s, ADMIN, NOW + 124 * MIN);
    assert.equal(s.st.trips, before, what + ': an ask inside the pause starts nothing');
    assert.equal(mid.again, 300, 'and is told when the pause ends (never sooner than five minutes)');
  }
});

test('A DASHBOARD IS NEVER MADE TO WAIT FOR THE STRIP: its reading is made outside the dashboards\' cache, takes only what a dashboard holds or is computing, and hands its finished answer over', async () => {
  const one = await whole(); await portalApi(one.db, ADMIN, 'dashboardFull', {}, NOW);
  const dashboardTrips = one.st.trips;
  // a finished reading of the strip's is the dashboards' answer for the next minute
  const s = await whole();
  await strip(s, TEAMCODE); await settle(s);
  s.st.trips = 0;
  const d = await portalApi(s.db, ADMIN, 'dashboardFull', {}, NOW + 1000);
  assert.equal(s.st.trips, 0, 'the admin\'s dashboard a second later reads nothing');
  assert.equal(d.monthReady, true);
  // a dashboard that a request is computing is joined, not doubled
  const j = await whole(); j.st.delayMs = 3;
  const dashboard = portalApi(j.db, ADMIN, 'dashboardFull', {}, NOW);
  await sleep(10);                                                              // the admin's request is at work
  const [dj, aj] = await Promise.all([dashboard, strip(j, TEAMCODE, NOW)]);
  await settle(j);
  assert.equal(dj.monthReady, true); assert.equal(aj.ready, true);
  assert.ok(j.st.trips <= dashboardTrips + 2, 'a dashboard at work and a phone asking are one computation (' + j.st.trips + ' trips against ' + dashboardTrips + ')');
  /* The other way round is the price of the rule: a dashboard that arrives while the strip's own reading is being made works its own out (it is never made to
     wait for a computation that may have been left behind), so for those seconds two are at work. */
  const k = await whole(); k.st.delayMs = 3;
  const phone = strip(k, TEAMCODE, NOW);
  await sleep(10);
  const dk = await portalApi(k.db, ADMIN, 'dashboardFull', {}, NOW);
  await phone; await settle(k);
  assert.equal(dk.monthReady, true);
  assert.ok(k.st.trips > dashboardTrips + 2, 'the dashboard did not join the strip\'s reading (' + k.st.trips + ' trips against one dashboard\'s ' + dashboardTrips + ')');
  assert.ok(k.st.trips <= 2 * dashboardTrips + 2, 'and it is two computations at most');

  const save = process.env.STRIP_BUDGET_MS;
  process.env.STRIP_BUDGET_MS = '30';
  const h = await whole(), g = await whole(), x = await whole();
  /* The strip's reading is left behind half made: its first reads were answered, the rest never are (a host that paused the process behind the response; a
     database that hangs). Fourteen journeys in, so that the small reads every computation shares while they are in flight (the settings, the teams, the built
     days, the register) are done: what is tried here is the ANSWER cache, which is what handed a dead computation to every dashboard for the rest of the day. */
  const hung = h.st.hold(14), hung2 = g.st.hold(14), hung3 = x.st.hold(14);
  const alive = setInterval(() => {}, 25);                                      // the server's budget timer is unref'd: with every journey held, this keeps the test's clock running
  try {
    assert.equal((await strip(h, ADMIN)).why, 'late');
    assert.equal(answerSlot(h.db, 'dashboardFull|' + MON + '|', { teams: null }, NOW + 1000).inHand(1e12), undefined,
      'nothing is in flight under the dashboards\' own name: the strip\'s reading is not theirs to wait for');
    hung.stop();                                                                // the database answers again; the reading that was left behind does not
    const got = await Promise.race([portalApi(h.db, ADMIN, 'dashboardFull', {}, NOW + 2000), sleep(1500).then(() => 'never')]);
    assert.notEqual(got, 'never', 'the admin\'s dashboard is worked out afresh: it is not made to wait for the reading the strip left behind');
    assert.equal(got.monthReady, true);
    // and the strip's own next reading, after the pause, is a NEW computation, not the dead one joined again
    assert.equal((await strip(g, ADMIN)).why, 'late');
    hung2.stop();
    assert.equal((await strip(g, ADMIN, NOW + 2 * MIN)).why, 'late', 'inside the five-minute pause nothing is started');
    const next = await strip(g, ADMIN, NOW + 5 * MIN + 1000);
    assert.equal(next.ready, true, 'after the pause a new reading is made and answers'); assert.equal(next.col, 80);
    // a DASHBOARD's own computation that has been in flight for two minutes is not one to join either (it has run past any request's life)
    const dead = portalApi(x.db, ADMIN, 'dashboardFull', {}, NOW);
    dead.catch(() => {});
    await sleep(40);
    hung3.stop();
    const fresh = await strip(x, ADMIN, NOW + 2 * MIN);
    assert.equal(fresh.ready, true, 'the strip made a reading of its own'); assert.equal(fresh.col, 80);
  } finally {
    clearInterval(alive);
    hung.release(); hung2.release(); hung3.release(); await settle(h); await settle(g); await settle(x);
    if (save == null) delete process.env.STRIP_BUDGET_MS; else process.env.STRIP_BUDGET_MS = save;
  }

  // a reading finished AFTER this server took a write is not handed to the dashboards (the write dropped the answers; a figure from before it must not come back)
  const w = await whole(); w.st.delayMs = 5;
  const asking = strip(w, TEAMCODE, NOW);
  await sleep(20);
  noteAnswersChanged(w.db);
  await asking; await settle(w);
  w.st.delayMs = 0; w.st.trips = 0;
  await portalApi(w.db, ADMIN, 'dashboardFull', {}, NOW + 1000);
  assert.ok(w.st.trips > 10, 'the dashboard after the write is worked out afresh (' + w.st.trips + ' trips)');
});

test('AN OVERTAKEN REQUEST: a reading stamped a few seconds ahead of the asker\'s clock is still used, and an older request\'s reading never replaces a newer one', async () => {
  const s = await whole();
  await portalApi(s.db, ADMIN, 'dashboardFull', {}, NOW + 5000);                // a dashboard whose request began five seconds after the phone's
  s.st.trips = 0;
  const a = await strip(s, ADMIN, NOW + 4000);
  assert.equal(a.ready, true); assert.equal(a.col, 80);
  assert.equal(s.st.trips, 0, 'the reading from a second ahead is used: the phone\'s request made no dashboard of its own');
  // a reading from ten seconds BEFORE the kept one (a request that began earlier and finished later) is dropped
  const t = await whole();
  const newer = await portalApi(t.db, ADMIN, 'dashboardFull', {}, NOW + 70000);
  await t.raw.from('repayment_snapshots').insert([E('613', 'TEMEKE', 1700, 'PAID')]);
  noteAnswersChanged(t.db);
  const older = await portalApi(t.db, ADMIN, 'dashboardFull', {}, NOW + 60000);
  assert.notDeepEqual(jumlaOf(older.teamPerf), jumlaOf(newer.teamPerf), 'the two requests read different books');
  t.st.trips = 0;
  const b = await strip(t, ADMIN, NOW + 71000);
  assert.deepEqual(four(b), jumlaOf(newer.teamPerf), 'the strip holds the reading of the request that began later');
  assert.equal(t.st.trips, 0);
});

test('A BOOK THAT KEEPS MOVING: the settled reading is handed out for at most fifty minutes; past that the newest reading is shown, settled or not', async () => {
  const s = await settled();                                                    // settled at five past: used as it is until thirty-five past
  let n = 0;
  const move = () => s.raw.from('repayment_snapshots').insert([E('70' + (++n), 'TEMEKE', 2000, 'UNPAID')]);    // every reading from now on finds the book changed
  const t = T5 + 31 * MIN;
  await move();
  const a = await strip(s, ADMIN, t);                                           // the settled one stands in; a new reading is made behind it
  assert.equal(a.col, 80); assert.equal(a.again, 1800);
  await settle(s); await move();
  const b = await strip(s, ADMIN, t + 5 * MIN);                                 // the second reading does not agree with the first
  assert.equal(b.col, 80, 'thirty-six minutes after its confirmation the settled reading is still handed out'); assert.equal(b.again, 600);
  await move();
  const c = await strip(s, ADMIN, t + 15 * MIN);                                // nor the third with the second
  assert.equal(c.col, 80, 'and at forty-six minutes'); assert.equal(c.again, 1200);
  await move();
  const d = await strip(s, ADMIN, t + 35 * MIN);                                // sixty-six minutes: it is not handed out any more
  const dash = await portalApi(s.db, { ...WALL, teams: ['KONGOWE', 'MBAGALA', 'TEMEKE', 'ILALA'] }, 'dashboardFull', {}, t + 35 * MIN);
  assert.notEqual(d.col, 80, 'the newest reading is shown, though nothing has agreed with it yet');
  assert.deepEqual(four(d), jumlaOf(dash.teamPerf), 'and it is the book as it is now');
  assert.equal(d.again, 1800, 'at the ordinary pace: a book that keeps moving is not read more often than a still one');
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
