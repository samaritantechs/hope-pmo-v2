/* 1 TO 5 STARS -- the signed-in person's own standing, shown beside their name (api/_lib/stars.js).
 *
 *   "Please since settings is getting larger - lets create a tab called USER MANAGEMENT" ... "the 5 star rating already
 *    have their setting that needs no pilot" ... "Between the 2 columns of (name and role+ teams) and (the blinking dot)"
 *   "Sidebar footer in system interface but on center of header in calls interface"
 *   "Leaders: existing weekly average. Officers: their portfolio calls vs the 300/day target"      -- the owner, 12 Dec 2026
 *   "So the five stars are there but change color, filling and subtitle according to performance."
 *   "also kill the testing dot of hope loan before power button"                                   -- the owner, 12 Dec 2026 (the tasking)
 *   "Wastani wa simu za maafisa performance should be against reached 5sec+ average of available ones of all portifolio
 *    not 300."                                                                        -- the owner, 13 Dec 2026 (handbook Part 216)
 *
 * What is held here: the pure band mapping and its exact edges; that a leader's own last FULL week is read a second way
 * off performance_records -- the very rows the Dashboard's "Performance (week avg)" tile and Claudian-PMO's STANDING
 * already trust -- never recomputed; that a team with no record that week is left out, not counted as a zero; that it
 * costs exactly one round trip and never holds up a sign-in or a boot past its own budget; that an OFFICER is measured
 * against the average of the officers who are calling today and never against 300 (the arithmetic, and the one read of
 * that average for the whole process: kept five minutes, handed out stale while it is refreshed, paused after a failure,
 * never an error); that the two pages draw the same five levels in their own colours with their own words, hide what
 * is not known, and that the phone's card says what was measured (the pages' own code, RUN on stand-ins); that the HOPE
 * Loan switch is gone from the phone's header; and that /api/upload.js pays for none of it. The start-up's answer through
 * the real call door is test/stars-phone.test.mjs; the database function is test/officers-reach-sql.test.mjs. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';

const { starsFromPctOfTarget, leaderStarsPct, leaderStarsDetail, leaderStarsOfSignIn, officersReachAsk, officerStarsOf, _clearOfficersReach, officersReachMissing, REACH_MISSING_NOTE,
  REACH_FN, REACH_FILE, REACH_TTL_MS, REACH_STALE_MS, REACH_FAIL_MS, REACH_MISSING_MS, REACH_BUDGET_MS } = await import('../api/_lib/stars.js');
const { fakeDb } = await import('./fake-db.mjs');
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

const NOW = Date.parse('2026-11-25T09:00:00Z');          // Wednesday; the week began Monday 23 Nov, so the LAST FULL week is 16-22 Nov
const LAST_WEEK = '2026-11-16';
const PM = (metric, name, value, basis, week = LAST_WEEK) => ({ period: 'week', period_start: week, metric, scope: 'team', name, value, basis, pct: null });

/* A chainable stand-in for the failure-mode tests below: leaderStarsPct calls .eq() three times and, with a team list,
   .in() once, before the real client is ever awaited -- a bare { select: async () => (...) } (zone.js's own stand-in
   shape) would throw on the first .eq(), which this function would (correctly) read as a failure too, but that is not
   the failure being tested. */
const chainOf = terminal => { const o = { eq() { return o; }, in() { return o; }, then(res, rej) { return Promise.resolve(terminal()).then(res, rej); } }; return o; };

/* ---------------- the pure mapping, shared by a leader's weekly average and an officer's own calls today ---------------- */
test('STARS FROM A PERCENTAGE OF TARGET: the bands, their exact edges, and "not measured" never reads as "failing"', () => {
  assert.equal(starsFromPctOfTarget(null), null);
  assert.equal(starsFromPctOfTarget(undefined), null);
  assert.equal(starsFromPctOfTarget(NaN), null);
  assert.equal(starsFromPctOfTarget(Infinity), null);
  assert.equal(starsFromPctOfTarget('not a number'), null);
  assert.equal(starsFromPctOfTarget(0), 1);
  assert.equal(starsFromPctOfTarget(49.9), 1);
  assert.equal(starsFromPctOfTarget(50), 2, 'the edge belongs to the band it opens, not the one it closes');
  assert.equal(starsFromPctOfTarget(74.9), 2);
  assert.equal(starsFromPctOfTarget(75), 3);
  assert.equal(starsFromPctOfTarget(94.9), 3);
  assert.equal(starsFromPctOfTarget(95), 4);
  assert.equal(starsFromPctOfTarget(119.9), 4);
  assert.equal(starsFromPctOfTarget(120), 5);
  assert.equal(starsFromPctOfTarget(500), 5, 'far over target is still five, never a sixth star');
  assert.equal(starsFromPctOfTarget('82'), 3, 'a numeric string is read as the number it is');
});

/* ---------------- a leader's own last full week, by team ---------------- */
test('A LEADER\'S OWN WEEK: sales, collection and recovery combined into one percentage across every team they hold', async () => {
  const pr = [
    PM('sales', 'ALPHA', 80, 100), PM('collection', 'ALPHA', 90, 100), PM('recovery', 'ALPHA', 100, 100),
    PM('sales', 'BETA', 120, 100), PM('collection', 'BETA', 110, 100), PM('recovery', 'BETA', 140, 100),
  ];
  const db = fakeDb({ performance_records: pr });
  // sales: (80+120)/(100+100) = 100%; collection: (90+110)/200 = 100%; recovery: (100+140)/200 = 120%
  // average of the three = (100 + 100 + 120) / 3 = 106.666...
  const pct = await leaderStarsPct(db, ['ALPHA', 'BETA'], NOW);
  assert.ok(Math.abs(pct - 106.6666666) < 0.001, 'teams are summed before dividing, never averaged team by team: ' + pct);
  assert.equal(starsFromPctOfTarget(pct), 4);
});

/* ---------------- the breakdown behind the average, for the card a tap opens (handbook Part 216, addendum 2:
   "Is like in the dark show the progress in all aspects to that average in that card" -- the owner, 13 Dec 2026) ---------------- */
test('LEADERSTARSDETAIL KEEPS EACH METRIC BESIDE THE SAME BLENDED NUMBER leaderStarsPct ALWAYS ANSWERED', async () => {
  const pr = [
    PM('sales', 'ALPHA', 80, 100), PM('collection', 'ALPHA', 90, 100), PM('recovery', 'ALPHA', 100, 100),
    PM('sales', 'BETA', 120, 100), PM('collection', 'BETA', 110, 100), PM('recovery', 'BETA', 140, 100),
  ];
  const detail = await leaderStarsDetail(fakeDb({ performance_records: pr }), ['ALPHA', 'BETA'], NOW);
  assert.ok(Math.abs(detail.pct - 106.6666666) < 0.001, 'the same average, to the shilling');
  assert.equal(detail.sales, 100, 'sales: (80+120)/(100+100)');
  assert.equal(detail.collection, 100, 'collection: (90+110)/200');
  assert.equal(detail.recovery, 120, 'recovery: (100+140)/200');
});

test('A METRIC THAT NEVER LANDED READS NULL ON THE BREAKDOWN TOO, without pulling the average down', async () => {
  const pr = [PM('sales', 'ALPHA', 90, 100), PM('collection', 'ALPHA', 0, 0), PM('other', 'ALPHA', 999, 1)];
  const detail = await leaderStarsDetail(fakeDb({ performance_records: pr }), ['ALPHA'], NOW);
  assert.equal(detail.pct, 90, 'collection (basis 0) and the unknown metric are both left out of the average');
  assert.equal(detail.sales, 90);
  assert.equal(detail.collection, null, 'no real basis -- not a zero');
  assert.equal(detail.recovery, null, 'never stored at all');
});

test('LEADERSTARSDETAIL\'S FAILURE MODES ARE THE SAME AS LEADERSTARSPCT\'S: an empty team list with no read, a week with nothing stored, a failed or slow database -- always all four fields null, never thrown', async () => {
  let asked = false;
  const noRead = { from() { asked = true; return {}; } };
  assert.deepEqual(await leaderStarsDetail(noRead, [], NOW), { pct: null, sales: null, collection: null, recovery: null });
  assert.ok(!asked, 'an empty team list never reaches the database');
  assert.deepEqual(await leaderStarsDetail(fakeDb({ performance_records: [] }), ['ALPHA'], NOW), { pct: null, sales: null, collection: null, recovery: null });
  const errors = fakeDb({ performance_records: [] });
  errors.from = () => ({ select() { return this; }, eq() { return this; }, in() { return this; }, then(res) { return Promise.resolve(res({ data: null, error: new Error('boom') })); } });
  assert.deepEqual(await leaderStarsDetail(errors, ['ALPHA'], NOW), { pct: null, sales: null, collection: null, recovery: null });
  const never = { from: () => chainOf(() => new Promise(() => {})) };
  assert.deepEqual(await leaderStarsDetail(never, ['ALPHA'], NOW, 25), { pct: null, sales: null, collection: null, recovery: null }, 'the budget, not the never-answering read, decides');
});

test('LEADERSTARSDETAIL COSTS THE SAME ONE ROUND TRIP AS LEADERSTARSPCT -- never both, never a second read for the card', async () => {
  const pr = [PM('sales', 'ALPHA', 90, 100), PM('collection', 'ALPHA', 90, 100), PM('recovery', 'ALPHA', 90, 100)];
  const db0 = fakeDb({ performance_records: pr });
  let trips = 0;
  const wrap = q => new Proxy(q, { get(o, p) {
    if (p === 'then') return (res, rej) => o.then(r => { trips++; return res(r); }, rej);
    const v = o[p];
    return typeof v === 'function' ? (...a) => { const out = v.apply(o, a); return out === o ? wrap(o) : out; } : v;
  } });
  const db = { from(n) { return wrap(db0.from(n)); } };
  const detail = await leaderStarsDetail(db, ['ALPHA'], NOW);
  assert.equal(detail.pct, 90);
  assert.equal(trips, 1, 'one round trip, not two');
});

test('A TEAM WITH NO RECORD THAT WEEK IS LEFT OUT, NEVER COUNTED AS A ZERO (readStanding\'s own rule, read a second way)', async () => {
  const pr = [PM('sales', 'ALPHA', 50, 100), PM('collection', 'ALPHA', 50, 100), PM('recovery', 'ALPHA', 50, 100)];
  const db = fakeDb({ performance_records: pr });
  // GAMMA has no record at all this week: if it counted as a zero the average would be far lower than 50
  const pct = await leaderStarsPct(db, ['ALPHA', 'GAMMA'], NOW);
  assert.equal(pct, 50, 'GAMMA contributes nothing, not a zero');
});

test('A METRIC THAT NEVER LANDED (basis of 0, or simply absent) IS LEFT OUT TOO, and an unknown metric name is ignored', async () => {
  const pr = [PM('sales', 'ALPHA', 90, 100), PM('collection', 'ALPHA', 0, 0), PM('other', 'ALPHA', 999, 1)];
  const pct = await leaderStarsPct(fakeDb({ performance_records: pr }), ['ALPHA'], NOW);
  assert.equal(pct, 90, 'only sales had a real basis; collection (basis 0) and the unknown metric "other" are both skipped');
});

test('TEAMS NULL READS EVERY STORED TEAM OF THAT WEEK: an all-teams leader gets the whole company\'s average, not nothing', async () => {
  const pr = [
    PM('sales', 'ALPHA', 100, 100), PM('collection', 'ALPHA', 100, 100), PM('recovery', 'ALPHA', 100, 100),
    PM('sales', 'BETA', 50, 100), PM('collection', 'BETA', 50, 100), PM('recovery', 'BETA', 50, 100),
  ];
  const pct = await leaderStarsPct(fakeDb({ performance_records: pr }), null, NOW);
  assert.equal(pct, 75, 'both teams counted: sales (150/200)=75%, collection 75%, recovery 75%');
});

test('TEAMS AS AN EMPTY ARRAY IS "NOTHING TO MEASURE", answered without a read: null, never the whole company\'s average', async () => {
  let asked = false;
  const db = { from() { asked = true; return {}; } };
  assert.equal(await leaderStarsPct(db, [], NOW), null);
  assert.ok(!asked, 'an empty team list never reaches the database -- it is not the same thing as "every team" (null)');
});

test('EXACT-CASE MATCHING: a team handed in any case or with blanks around it still finds its stored, capitalised row', async () => {
  const pr = [PM('sales', 'TUNDURU', 90, 100), PM('collection', 'TUNDURU', 90, 100), PM('recovery', 'TUNDURU', 90, 100)];
  const pct = await leaderStarsPct(fakeDb({ performance_records: pr }), ['  tunduru  '], NOW);
  assert.equal(pct, 90);
});

test('A WEEK WITH NOTHING STORED AT ALL IS "NOT MEASURED YET", not a zero', async () => {
  assert.equal(await leaderStarsPct(fakeDb({ performance_records: [] }), ['ALPHA'], NOW), null);
});

test('THE READ COSTS EXACTLY ONE ROUND TRIP, of performance_records alone', async () => {
  const pr = [PM('sales', 'ALPHA', 90, 100), PM('collection', 'ALPHA', 90, 100), PM('recovery', 'ALPHA', 90, 100)];
  const db0 = fakeDb({ performance_records: pr });
  let trips = 0; const tables = [];
  // the counter test/speed.test.mjs uses: a request is counted where it is answered, however it was chained
  const wrap = q => new Proxy(q, { get(o, p) {
    if (p === 'then') return (res, rej) => o.then(r => { trips++; return res(r); }, rej);
    const v = o[p];
    return typeof v === 'function' ? (...a) => { const out = v.apply(o, a); return out === o ? wrap(o) : out; } : v;
  } });
  const db = { from(n) { tables.push(n); return wrap(db0.from(n)); } };
  const pct = await leaderStarsPct(db, ['ALPHA'], NOW);
  assert.equal(pct, 90);
  assert.equal(trips, 1, 'one round trip');
  assert.deepEqual(tables, ['performance_records'], 'and nothing but performance_records');
});

test('A FAILED OR UNREACHABLE DATABASE IS "NOT MEASURED YET", never a thrown error reaching the sign-in or the boot', async () => {
  const errors = { from() { return { select() { return chainOf(() => ({ data: null, error: { message: 'timeout' } })); } }; } };
  assert.equal(await leaderStarsPct(errors, ['ALPHA'], NOW), null);
  const rejects = { from() { return { select() { return chainOf(() => Promise.reject(new Error('socket hang up'))); } }; } };
  assert.equal(await leaderStarsPct(rejects, ['ALPHA'], NOW), null);
  const throwsSync = { from() { throw new Error('the database is not answering'); } };
  assert.equal(await leaderStarsPct(throwsSync, ['ALPHA'], NOW), null);
  const throwsInChain = { from() { return { select() { throw new Error('bad query'); } }; } };
  assert.equal(await leaderStarsPct(throwsInChain, ['ALPHA'], NOW), null);
  const noColumn = fakeDb({ performance_records: [] }, { missingColumns: { performance_records: ['value', 'basis'] } });
  assert.equal(await leaderStarsPct(noColumn, ['ALPHA'], NOW), null, 'the migration has not been run -- no stars, not a crash');
});

test('A SLOW OR DEAD READ DOES NOT HOLD UP THE SIGN-IN OR THE BOOT PAST THE BUDGET', async () => {
  const pr = [PM('sales', 'ALPHA', 90, 100), PM('collection', 'ALPHA', 90, 100), PM('recovery', 'ALPHA', 90, 100)];
  const after = ms => ({ from() { return { select() { return chainOf(() => new Promise(r => setTimeout(() => r({ data: pr, error: null }), ms))); } }; } });
  let t0 = Date.now();
  assert.equal(await leaderStarsPct(after(400), ['ALPHA'], NOW, 25), null, 'the read was still out when the budget ended');
  assert.ok(Date.now() - t0 < 300, 'the caller was not kept for the read: ' + (Date.now() - t0) + ' ms');
  const never = { from() { return { select() { return chainOf(() => new Promise(() => {})); } }; } };
  t0 = Date.now();
  assert.equal(await leaderStarsPct(never, ['ALPHA'], NOW, 25), null, 'a read that never answers');
  assert.ok(Date.now() - t0 < 300);
  assert.equal(await leaderStarsPct(after(5), ['ALPHA'], NOW, 500), 90, 'inside the budget it is read');
});

/* ---------------- the sign-in's own wrapper ---------------- */
test('LEADERSTARSOFSIGNIN WRAPS THE PERCENTAGE INTO STARS AND A ROUNDED FIGURE, for the user\'s own teams', async () => {
  const pr = [PM('sales', 'ALPHA', 90, 100), PM('collection', 'ALPHA', 90, 100), PM('recovery', 'ALPHA', 95, 100)];
  const db = fakeDb({ performance_records: pr });
  const out = await leaderStarsOfSignIn(db, { teams: ['ALPHA'] }, NOW);
  assert.equal(out.starsPct, 91.7, 'rounded to one decimal: (90+90+95)/3 = 91.666...');
  assert.equal(out.stars, 3, '91.7% is below the 95% that opens the fourth band');
});

test('LEADERSTARSOFSIGNIN READS EVERY TEAM FOR teams: null (an all-teams leader), and null for nothing to measure', async () => {
  const pr = [PM('sales', 'ALPHA', 150, 100), PM('collection', 'ALPHA', 150, 100), PM('recovery', 'ALPHA', 150, 100)];
  const out = await leaderStarsOfSignIn(fakeDb({ performance_records: pr }), { teams: null }, NOW);
  assert.deepEqual(out, { stars: 5, starsPct: 150 });
  const none = await leaderStarsOfSignIn(fakeDb({ performance_records: [] }), { teams: ['ALPHA'] }, NOW);
  assert.deepEqual(none, { stars: null, starsPct: null });
});

/* ---------------- where it is read, and where it is deliberately never read ---------------- */
test('/api/me reads stars only at the sign-in itself, beside the zone, and never for the admin', () => {
  const me = read('api/me.js');
  assert.ok(me.includes("import { leaderStarsOfSignIn } from './_lib/stars.js';"));
  const decl = "const starsAsked = (String(req.query.zone || '') === '1' && !admin)\n    ? leaderStarsOfSignIn(supabase, user) : null;";
  assert.ok(me.includes(decl), 'started beside the zone read, after admin is known, and skipped outright for the admin');
  assert.ok(/\.\.\.\(starsAsked \? await starsAsked : \{\}\)/.test(me), 'collected into the reply exactly like the zone');
  const at = me.indexOf(decl), firstOther = me.indexOf('withoutIdleApprovalTab(supabase, user, user.tabs)');
  assert.ok(at >= 0 && firstOther >= 0 && at < firstOther,
    'started before the other reads that are collected later, so the sign-in is not a round trip slower for stars alone');
});

test('/api/upload.js NEVER loads stars.js: nothing is added to the upload path for a widget nobody uploading needs', () => {
  assert.ok(!/stars\.js|leaderStarsPct|leaderStarsOfSignIn/.test(read('api/upload.js')));
});

test('THE HOPE LOAN VISIBILITY SWITCH\'S MERGE-BACK KEEPS stars/starsPct, the same way it keeps the zone', () => {
  const app = read('public/app.html');
  assert.ok(/x\.body\.zoneUnset = S\.me\.zoneUnset; x\.body\.stars = S\.me\.stars; x\.body\.starsPct = S\.me\.starsPct; \}/.test(app),
    'replacing S.me without re-asking for ?zone=1 must not silently drop the stars the sign-in already paid for');
});

/* =====================================================================================================================================================
   THE OFFICERS' YARDSTICK (handbook Part 216): "Wastani wa simu za maafisa performance should be against reached 5sec+ average of available ones of
   all portifolio not 300." -- the owner, 13 Dec 2026.
   ===================================================================================================================================================== */
const DAY = '2026-12-13', MIN = 5, T0 = Date.parse('2026-12-13T06:00:00Z');
const good = (officers, reached) => ({ data: { v: 1, officers, reached }, error: null });
const tick = () => new Promise(r => setImmediate(r));
/** A database that answers the yardstick's function from a script, one step a call (the last step repeats): a value, or a function that returns a
    promise (so that a test can hold an answer back and let it go). Every call is written down. */
function reachDb(...script) {
  const calls = [];
  const db = { rpc(name, args) { calls.push({ name, args }); const step = script[Math.min(calls.length - 1, script.length - 1)]; return typeof step === 'function' ? step() : Promise.resolve(step); } };
  return { db, calls };
}
/** An answer a test holds back: `.let(v)` lets it go. */
function held() { let go; const p = new Promise(r => { go = r; }); return { step: () => p, let: v => go(v) }; }

test('AN OFFICER IS MEASURED AGAINST THE AVERAGE OF THE OFFICERS CALLING TODAY, never against 300: the percentage, the stars and the three numbers a person is told', () => {
  assert.deepEqual(officerStarsOf(26, { officers: 12, reached: 300 }), { stars: 4, starsPct: 104, starsOwn: 26, starsAvg: 25, starsN: 12 }, '26 against an average of 25');
  assert.deepEqual(officerStarsOf(3, { officers: 3, reached: 6 }), { stars: 5, starsPct: 150, starsOwn: 3, starsAvg: 2, starsN: 3 });
  assert.deepEqual(officerStarsOf(1, { officers: 3, reached: 6 }), { stars: 2, starsPct: 50, starsOwn: 1, starsAvg: 2, starsN: 3 }, 'half the average opens the second band');
  assert.deepEqual(officerStarsOf(0, { officers: 3, reached: 6 }), { stars: 1, starsPct: 0, starsOwn: 0, starsAvg: 2, starsN: 3 }, 'nobody talked to while the others talked: the lowest band, a real reading');
  assert.deepEqual(officerStarsOf(7, { officers: 1, reached: 7 }), { stars: 4, starsPct: 100, starsOwn: 7, starsAvg: 7, starsN: 1 }, 'the only officer calling is exactly the average');
  assert.deepEqual(officerStarsOf(7, { officers: 3, reached: 7 }), { stars: 5, starsPct: 300, starsOwn: 7, starsAvg: 2.3, starsN: 3 }, 'the average is told to one decimal, the percentage whole');
  // an officer who would have had five stars against 300 a day only at 360 customers has them here by being well above the others
  assert.equal(officerStarsOf(40, { officers: 200, reached: 5000 }).stars, 5, '40 against an average of 25: 160%');
  // NOT KNOWN is not a verdict: no yardstick, nobody calling, nobody reached yet, or an own figure that is not a count
  const none = { stars: null, starsPct: null, starsOwn: null, starsAvg: null, starsN: null };
  for (const reach of [null, undefined, {}, { officers: 0, reached: 0 }, { officers: 5, reached: 0 }, { officers: 0, reached: 9 }, { officers: -1, reached: 5 }, { officers: 'x', reached: 5 }])
    assert.deepEqual(officerStarsOf(4, reach), none, 'no stars from ' + JSON.stringify(reach));
  for (const own of [NaN, -1, 'x', undefined, Infinity]) assert.deepEqual(officerStarsOf(own, { officers: 3, reached: 6 }), none, 'no stars for an own figure of ' + String(own));
});

test('THE MODULE HOLDS NO 300: the calls-a-day target is each team\'s and no officer\'s, and nothing of it is left in the stars', async () => {
  const mod = await import('../api/_lib/stars.js');
  assert.ok(!('TARGET_CALLS_DAILY_DEFAULT' in mod), 'the default of 300 is not exported any more');
  const code = read('api/_lib/stars.js').replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
  assert.ok(!/TARGET_CALLS_DAILY|\b300\b(?! ms)/.test(code.replace(/REACH_BUDGET_MS = 300;/, '')), 'no target and no 300 in the code (the 300 that is left is the milliseconds a start-up waits)');
  assert.equal(REACH_BUDGET_MS, 300);
  assert.equal(REACH_FN, 'officers_reach_today');
  assert.ok(fs.existsSync(new URL('../' + REACH_FILE, import.meta.url)), 'the file the code names exists: ' + REACH_FILE);
  assert.deepEqual([REACH_TTL_MS, REACH_STALE_MS, REACH_FAIL_MS, REACH_MISSING_MS], [5 * 60000, 30 * 60000, 60000, 5 * 60000], 'fresh five minutes, handed out up to thirty, a failure one, a missing function five');
});

test('THE YARDSTICK IS READ ONCE FOR THE WHOLE PROCESS AND KEPT FIVE MINUTES: every start-up in flight shares one call, and a fresh reading asks nothing', async () => {
  const { db, calls } = reachDb(good(12, 300));
  const twenty = await Promise.all(Array.from({ length: 20 }, () => officersReachAsk(db, T0, DAY, MIN)));
  assert.equal(calls.length, 1, 'twenty start-ups at once are ONE call');
  assert.deepEqual(calls[0], { name: 'officers_reach_today', args: { p_day: DAY, p_min: 5 } }, 'the day the caller is working in and the minimum it counts by');
  for (const r of twenty) assert.deepEqual(r, { officers: 12, reached: 300 });
  for (const later of [1000, 60000, 4 * 60000 + 59000]) assert.deepEqual(await officersReachAsk(db, T0 + later, DAY, MIN), { officers: 12, reached: 300 });
  assert.equal(calls.length, 1, 'and for five minutes nothing more is asked');
  // another database is another memory
  const other = reachDb(good(2, 4));
  assert.deepEqual(await officersReachAsk(other.db, T0, DAY, MIN), { officers: 2, reached: 4 });
  assert.equal(calls.length, 1);
  _clearOfficersReach(db);
  await officersReachAsk(db, T0, DAY, MIN);
  assert.equal(calls.length, 2, 'forgotten on purpose (the tests\' own door): asked again');
});

test('PAST FIVE MINUTES THE NUMBER HELD IS HANDED OUT AT ONCE AND REFRESHED BEHIND IT; past half an hour it is not handed out', async () => {
  const slow = held();
  const { db, calls } = reachDb(good(12, 300), slow.step, good(20, 600));
  assert.deepEqual(await officersReachAsk(db, T0, DAY, MIN), { officers: 12, reached: 300 });
  const t = Date.now();
  assert.deepEqual(await officersReachAsk(db, T0 + 6 * 60000, DAY, MIN), { officers: 12, reached: 300 }, 'the older number, at once');
  assert.ok(Date.now() - t < 100, 'nobody waited for the refresh');
  assert.equal(calls.length, 2, 'one refresh started behind it');
  assert.deepEqual(await officersReachAsk(db, T0 + 6 * 60000 + 1000, DAY, MIN), { officers: 12, reached: 300 });
  assert.equal(calls.length, 2, 'and while it is in flight no second one starts');
  slow.let(good(14, 420)); await tick(); await tick();
  assert.deepEqual(await officersReachAsk(db, T0 + 7 * 60000, DAY, MIN), { officers: 14, reached: 420 }, 'the refreshed number, once it is in');
  assert.equal(calls.length, 2);
  // older than half an hour: not handed out; the asker waits its budget for a new one
  const never = held();
  const old = reachDb(good(12, 300), never.step);
  await officersReachAsk(old.db, T0, DAY, MIN);
  assert.equal(await officersReachAsk(old.db, T0 + 31 * 60000, DAY, MIN, 15), null, 'thirty-one minutes old is not a reading of today\'s calling any more');
  assert.equal(old.calls.length, 2);
  never.let(good(1, 1));
});

test('A COLD PROCESS WAITS ITS BUDGET FOR A FIRST READING AND NO LONGER; the read goes on, and the next start-up has it without a second call', async () => {
  const slow = held();
  const { db, calls } = reachDb(slow.step);
  const t = Date.now();
  assert.equal(await officersReachAsk(db, T0, DAY, MIN, 25), null, 'no stars for this one start-up');
  const waited = Date.now() - t;
  assert.ok(waited >= 20 && waited < 400, 'it waited its budget (' + waited + ' ms), not the database');
  assert.equal(await officersReachAsk(db, T0 + 500, DAY, MIN, 5), null, 'the next one joins the same read');
  assert.equal(calls.length, 1, 'still one call');
  slow.let(good(8, 40)); await tick(); await tick();
  assert.deepEqual(await officersReachAsk(db, T0 + 1000, DAY, MIN, 5), { officers: 8, reached: 40 });
  assert.equal(calls.length, 1);
});

test('A FAILURE IS NOT ASKED AGAIN FOR A MINUTE AND A FUNCTION THAT IS NOT INSTALLED FOR FIVE; neither is ever an error: the answer is "not known"', async () => {
  const timeout = { data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } };
  const a = reachDb(timeout, good(3, 6));
  assert.equal(await officersReachAsk(a.db, T0, DAY, MIN), null);
  assert.equal(await officersReachAsk(a.db, T0 + 59000, DAY, MIN), null);
  assert.equal(a.calls.length, 1, 'not asked again inside the minute');
  assert.deepEqual(await officersReachAsk(a.db, T0 + 61000, DAY, MIN), { officers: 3, reached: 6 });
  assert.equal(a.calls.length, 2);
  // not installed: PostgREST's own words, its code alone, and Postgres's code alone
  for (const error of [{ code: 'PGRST202', message: 'Could not find the function public.officers_reach_today(p_day, p_min) in the schema cache' }, { code: 'PGRST202' }, { code: '42883', message: 'x' },
    { message: 'function public.officers_reach_today(date, integer) does not exist' }]) {
    const m = reachDb({ data: null, error }, good(3, 6));
    assert.equal(await officersReachAsk(m.db, T0, DAY, MIN), null);
    assert.equal(await officersReachAsk(m.db, T0 + 4 * 60000 + 59000, DAY, MIN), null);
    assert.equal(m.calls.length, 1, 'not asked again for five minutes: ' + JSON.stringify(error));
    assert.deepEqual(await officersReachAsk(m.db, T0 + 5 * 60000 + 1000, DAY, MIN), { officers: 3, reached: 6 }, 'and the day the file is run the next start-up after the pause has it');
  }
  // a call that throws, a promise that rejects, and every answer that is not two whole numbers: "not known", a one-minute pause, never a throw
  const bad = [() => { throw new Error('socket hang up'); }, () => Promise.reject(new Error('fetch failed')), { data: null, error: null }, { data: { officers: '3', reached: 6 }, error: null },
    { data: { officers: 3 }, error: null }, { data: { officers: -1, reached: 2 }, error: null }, { data: { officers: 1.5, reached: 2 }, error: null }, { data: [3, 6], error: null }, { data: 'x', error: null }, undefined, null];
  for (const step of bad) {
    const m = reachDb(step, good(3, 6));
    assert.equal(await officersReachAsk(m.db, T0, DAY, MIN), null, 'not known for ' + (typeof step === 'function' ? 'a call that fails' : JSON.stringify(step)));
    assert.equal(await officersReachAsk(m.db, T0 + 30000, DAY, MIN), null);
    assert.equal(m.calls.length, 1);
    assert.deepEqual(await officersReachAsk(m.db, T0 + 61000, DAY, MIN), { officers: 3, reached: 6 });
  }
  // nothing to ask with: no database, no call door, no day, no clock -- null, and nothing is called
  const n = reachDb(good(3, 6));
  for (const args of [[null, T0, DAY, MIN], [{}, T0, DAY, MIN], [n.db, T0, '', MIN], [n.db, NaN, DAY, MIN]]) assert.equal(await officersReachAsk(...args), null);
  assert.equal(n.calls.length, 0);
});

test('WHAT THE PROCESS KNOWS WITHOUT ASKING: "the average is not installed" is true only after today\'s last answer said so, costs no call, and is never a throw', async () => {
  const missing = { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.officers_reach_today(p_day, p_min) in the schema cache' } };
  const timeout = { data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } };
  const m = reachDb(missing, missing, good(3, 6));
  assert.equal(officersReachMissing(m.db, DAY), false, 'nothing has been asked yet: nothing is known, and nothing is said');
  assert.equal(m.calls.length, 0, 'and asking what is known asks the database nothing');
  assert.equal(await officersReachAsk(m.db, T0, DAY, MIN), null);
  assert.equal(officersReachMissing(m.db, DAY), true, 'an officer\'s start-up found the function missing');
  assert.equal(officersReachMissing(m.db, '2026-12-14'), false, 'that is known of TODAY: nothing is said of a day nobody has asked about');
  assert.equal(officersReachMissing(m.db, DAY), true);
  assert.equal(m.calls.length, 1, 'three looks at what is known, no call');
  assert.equal(await officersReachAsk(m.db, T0 + 5 * 60000 + 1000, DAY, MIN), null);
  assert.equal(officersReachMissing(m.db, DAY), true, 'still missing at the next ask');
  assert.deepEqual(await officersReachAsk(m.db, T0 + 11 * 60000, DAY, MIN), { officers: 3, reached: 6 });
  assert.equal(officersReachMissing(m.db, DAY), false, 'the file was run: the first good answer takes it back');
  // a failure is not "not installed", and neither is an answer that is not two whole numbers
  const f = reachDb(timeout);
  await officersReachAsk(f.db, T0, DAY, MIN);
  assert.equal(officersReachMissing(f.db, DAY), false, 'a timeout is not a file to run');
  const g = reachDb({ data: 'x', error: null });
  await officersReachAsk(g.db, T0, DAY, MIN);
  assert.equal(officersReachMissing(g.db, DAY), false);
  // missing, then a plain failure: the last answer decides
  const h = reachDb(missing, timeout);
  await officersReachAsk(h.db, T0, DAY, MIN);
  await officersReachAsk(h.db, T0 + 5 * 60000 + 1000, DAY, MIN);
  assert.equal(officersReachMissing(h.db, DAY), false, 'the function answered something other than "not there": it is there');
  // a new day forgets it: the first ask of the day starts from nothing known
  const d = reachDb(missing, good(1, 1));
  await officersReachAsk(d.db, T0, DAY, MIN);
  assert.equal(officersReachMissing(d.db, DAY), true);
  await officersReachAsk(d.db, T0 + 24 * 3600000, '2026-12-14', MIN);
  assert.equal(officersReachMissing(d.db, DAY), false);
  assert.equal(officersReachMissing(d.db, '2026-12-14'), false);
  // nothing to look at: never a throw
  for (const db of [null, undefined, {}, 0, 'x']) assert.equal(officersReachMissing(db, DAY), false);
  // the words a leader reads: both languages, the file named twice, and no bracket-free promise of a figure
  assert.equal(REACH_MISSING_NOTE.split(REACH_FILE).length - 1, 2, 'the file is named in both languages');
  assert.match(REACH_MISSING_NOTE, /^Nyota za maafisa hazionekani bado: .+ \/ Officers have no stars yet: .+\.$/);
  // the report reads it with no call of its own, and says it in the server's words
  const core = read('api/_lib/call-core.js');
  assert.ok(core.includes('...(officersReachMissing(db, todayKey(nowMs)) ? { starsNote: REACH_MISSING_NOTE } : {}),'), 'the report\'s answer carries the line only when the process knows');
  assert.equal(core.split('officersReachMissing(').length - 1, 1, 'read in ONE place: the report');
  const at = core.indexOf('async function reportCore('), end = core.indexOf('\nexport async function ', at);
  assert.ok(at > 0 && end > at && !core.slice(at, end).includes('officersReachAsk('), 'and the report never ASKS for the average: that is an officer\'s start-up alone');
});

test('A READING IS FOR ONE DAY AND ONE MINIMUM: midnight, or a changed setting, is a new question; and a read that never ends is not joined for ever', async () => {
  const { db, calls } = reachDb(good(12, 300), good(1, 2), good(9, 90));
  await officersReachAsk(db, T0, DAY, MIN);
  assert.deepEqual(await officersReachAsk(db, T0 + 60000, '2026-12-14', MIN), { officers: 1, reached: 2 }, 'the next day is asked for itself, a minute later');
  assert.deepEqual(calls[1].args, { p_day: '2026-12-14', p_min: 5 });
  assert.deepEqual(await officersReachAsk(db, T0 + 120000, '2026-12-14', 9), { officers: 9, reached: 90 }, 'and so is another minimum');
  assert.deepEqual(calls[2].args, { p_day: '2026-12-14', p_min: 9 });
  // a read that never ends: the next asker joins it for thirty seconds, then starts another; the old one coming back late does not overwrite the newer reading
  const stuck = held();
  const s = reachDb(stuck.step, good(4, 8));
  assert.equal(await officersReachAsk(s.db, T0, DAY, MIN, 10), null);
  assert.equal(await officersReachAsk(s.db, T0 + 10000, DAY, MIN, 10), null);
  assert.equal(s.calls.length, 1, 'ten seconds on it is still the same read');
  assert.deepEqual(await officersReachAsk(s.db, T0 + 31000, DAY, MIN, 50), { officers: 4, reached: 8 }, 'after thirty seconds another is started');
  assert.equal(s.calls.length, 2);
  stuck.let(good(99, 99)); await tick(); await tick();
  assert.deepEqual(await officersReachAsk(s.db, T0 + 32000, DAY, MIN), { officers: 4, reached: 8 }, 'the stuck read, answering at last, does not replace the newer number');
  // a read left over from yesterday's key does not write into today's memory
  const y = held();
  const z = reachDb(y.step, good(5, 10));
  assert.equal(await officersReachAsk(z.db, T0, DAY, MIN, 5), null);
  assert.deepEqual(await officersReachAsk(z.db, T0 + 1000, '2026-12-14', MIN), { officers: 5, reached: 10 });
  y.let(good(77, 77)); await tick(); await tick();
  assert.deepEqual(await officersReachAsk(z.db, T0 + 2000, '2026-12-14', MIN), { officers: 5, reached: 10 });
});

/* ---------------- where it is read, and where it is deliberately never read ---------------- */
test('api/_lib/call-core.js: the average is asked for by an OFFICER\'s start-up alone, the officer\'s own figure is NO new read, and the calls-a-day target is no longer read at start-up', () => {
  const core = read('api/_lib/call-core.js');
  const bootKeys = core.match(/const BOOT_KEYS = \[[^\]]*\];/);
  assert.ok(bootKeys && !/TARGET_CALLS_DAILY/.test(bootKeys[0]), 'the start-up\'s one settings query no longer carries the 300-a-day target: nothing at start-up is measured by it');
  assert.ok(/const minSecs = callMinSecsOf\(setting\('CALL_MIN_SECS'\)\);/.test(core) && /const roll = callRollupRows\(logs, \(\) => cu\.user_id, minSecs\);/.test(core),
    'the rolled-up rows are named once and reused -- not recomputed for the officer\'s own figure');
  assert.ok(/today: callTotals\(roll\),/.test(core), 'the existing today: field reuses the SAME roll, not a second callRollupRows call');
  assert.ok(core.includes('const reachAsked = (!cu.is_leader && !isLostRole(cu.role)) ? officersReachAsk(db, nowMs, today, minSecs) : null;'), 'asked for before the start-up\'s own reads, so that it runs beside them, and never for a leader or a lost phone');
  assert.ok(core.indexOf('const reachAsked = ') < core.indexOf("const logs = await fetchAll(() => db.from('call_logs')"), 'started before the day\'s own calls are read, awaited after');
  assert.ok(core.includes("const leaderDetail = (!lost && cu.is_leader) ? await leaderStarsDetail(db, (!lt || !lt.length) ? null : lt, nowMs) : null;"),
    'a leader costs one small, budgeted read, off the live team scope this start-up already resolved -- ONE read for the average and the breakdown both');
  assert.ok(core.includes("const starsOut = lost ? { stars: null, starsPct: null, starsBasis: null }"), 'a lost phone is told nothing, same as every other figure on its screen');
  assert.ok(core.includes("? { stars: starsFromPctOfTarget(leaderDetail.pct), starsPct: leaderDetail.pct == null ? null : Math.round(leaderDetail.pct * 10) / 10, starsBasis: 'week',"), 'a leader: last week against target');
  assert.ok(/starsSales: leaderDetail\.sales == null \? null : Math\.round\(leaderDetail\.sales \* 10\) \/ 10,\s*\n\s*starsCollection: leaderDetail\.collection == null \? null : Math\.round\(leaderDetail\.collection \* 10\) \/ 10,\s*\n\s*starsRecovery: leaderDetail\.recovery == null \? null : Math\.round\(leaderDetail\.recovery \* 10\) \/ 10 \}/.test(core),
    'and the three metrics that made the average up, for the card a tap opens (addendum 2)');
  assert.ok(core.includes("{ ...officerStarsOf(callPortfolioFigures(roll).pfCalls, reachAsked ? await reachAsked : null), starsBasis: 'avg' }"), 'an officer: their own customers talked to, off the SAME roll, against the average');
  assert.ok(core.includes('    ...starsOut,\n'), 'and the answer carries exactly that');
  assert.ok(!/leaderStarsPct/.test(core), 'the leader path uses leaderStarsDetail alone now -- never both functions, never two reads for one card');
});

/* ---------------- the two pages: the page's own code, RUN on a stand-in ---------------- */
const standIn = () => { const cls = new Set(['hide']); return { innerHTML: '', title: '', onclick: null, classList: { add: c => cls.add(c), remove: c => cls.delete(c), contains: c => cls.has(c) }, hidden: () => cls.has('hide') }; };
const LEVELS = [null, ['#F87171', '#DC2626', 'Chini sana', 'Very low'], ['#FB923C', '#C2410C', 'Chini', 'Low'], ['#FBBF24', '#B45309', 'Wastani', 'Fair'], ['#A3E635', '#4D7C0F', 'Nzuri', 'Good'], ['#4ADE80', '#067647', 'Bora', 'Excellent']];
function phoneStars() {
  const call = read('public/call.html');
  const i = call.indexOf('var STAR_LEVELS_ = [null,'), j = call.indexOf('/* Stored UTC, shown EAT');
  assert.ok(i > 0 && j > i, 'the phone\'s stars code is where it has been');
  const one = re => { const m = re.exec(call); assert.ok(m, String(re)); return m[0]; };
  const els = { '#callStars': standIn(), '#starsPop': standIn() };
  const sb = vm.createContext({ $: s => els[s] || null });
  vm.runInContext(one(/^function esc\(s\)\{.*$/m) + '\n' + one(/^function money\(n\)\{.*$/m) + '\n' + call.slice(i, j), sb, { filename: 'call.html (stars)' });
  return { els, paint: d => vm.runInContext('callStarsPaint_', sb)(d), card: d => vm.runInContext('starsCardHtml_', sb)(d), lanes: (d, now) => vm.runInContext('starsLanesHtml_', sb)(d, now), thisWeek: (a, now) => vm.runInContext('starsNowHtml_', sb)(a, now), levels: JSON.parse(vm.runInContext('JSON.stringify(STAR_LEVELS_)', sb)), text: call.slice(i, call.indexOf('function starsRow_(', i)) };
}
function portalStars() {
  const app = read('public/app.html');
  const i = app.indexOf('var STAR_LEVELS_ = [null,'), j = app.indexOf('function esc(s){', i), k = app.indexOf('function money(n){', j);
  assert.ok(i > 0 && j > i && k > j, 'the portal\'s stars code is where it has been');
  const els = { '#meStars': standIn() };
  const sb = vm.createContext({ $: s => els[s] || null });
  vm.runInContext('var $ = this.$;\n' + app.slice(i, k), sb, { filename: 'app.html (stars)' });
  return { els, paint: me => vm.runInContext('starsPaint_', sb)(me), levels: JSON.parse(vm.runInContext('JSON.stringify(STAR_LEVELS_)', sb)), text: app.slice(i, app.indexOf('function starsPaint_(', i)) };
}
const filled = (html, colour) => (html.match(new RegExp('color:' + colour.replace('#', '\\#') + '">&#9733;', 'g')) || []).length;

test('"THE FIVE STARS ARE THERE BUT CHANGE COLOR, FILLING AND SUBTITLE ACCORDING TO PERFORMANCE": five levels, five colours, five words, the SAME five on the phone and in the portal', () => {
  const p = phoneStars(), w = portalStars();
  assert.equal(p.text.replace(/\s+/g, ' ').trim(), w.text.replace(/\s+/g, ' ').trim(), 'one table of levels in two pages, word for word');
  assert.deepEqual(p.levels, w.levels);
  assert.deepEqual(p.levels.slice(1).map(l => [l.c, l.k, l.sw, l.en]), LEVELS.slice(1), 'red, orange, amber, lime, green; very low to excellent');
  assert.equal(new Set(p.levels.slice(1).map(l => l.c)).size, 5); assert.equal(new Set(p.levels.slice(1).map(l => l.sw)).size, 5);
  for (let n = 1; n <= 5; n++) {
    p.paint({ stars: n, starsPct: 80, starsBasis: 'week' });
    const el = p.els['#callStars'];
    assert.ok(!el.hidden() && filled(el.innerHTML, LEVELS[n][0]) === n && (el.innerHTML.match(/&#9733;/g) || []).length === 5, 'the phone: ' + n + ' of five filled in the level\'s colour');
    assert.ok(el.innerHTML.includes('<span class="sub" style="color:' + LEVELS[n][0] + '">' + LEVELS[n][2] + ' / ' + LEVELS[n][3] + '</span>'), 'and the level\'s one word with them, in that colour (the pair the page\'s cutter shows in the person\'s language)');
    assert.equal(typeof el.onclick, 'function', 'a tap says what they are');
    w.paint({ stars: n, starsPct: 80 });
    const side = w.els['#meStars'];
    assert.ok(!side.hidden() && filled(side.innerHTML, LEVELS[n][0]) === n && (side.innerHTML.match(/&#9733;/g) || []).length === 5, 'the portal: ' + n + ' of five');
    assert.ok(side.innerHTML.includes('color:' + LEVELS[n][0] + '">' + LEVELS[n][2] + ' / ' + LEVELS[n][3] + '</div>'), 'the word in both languages');
    assert.ok(side.innerHTML.includes('80% ya malengo, wiki iliyopita / of target, last week'), 'and what was measured');
    assert.ok(/display:inline/.test(side.innerHTML), 'each star is inline: .side .foot span is display:block and would stack them');
  }
});

test('NO FIGURE IS NO STARS: hidden outright on both pages, never five grey ones, for null, for nothing at all and for a level that is not one of the five', () => {
  const p = phoneStars(), w = portalStars();
  for (const stars of [null, undefined, 0, 6, 2.5, 'x', -1]) {
    p.paint({ stars: 4, starsBasis: 'avg' }); p.paint({ stars, starsBasis: 'avg' });
    const el = p.els['#callStars'];
    assert.ok(el.hidden() && el.innerHTML === '' && el.onclick === null, 'the phone draws nothing for ' + String(stars) + ', and a tap does nothing');
    w.paint({ stars: 4, starsPct: 100 }); w.paint({ stars, starsPct: 100 });
    assert.ok(w.els['#meStars'].hidden() && w.els['#meStars'].innerHTML === '' && w.els['#meStars'].title === '', 'the portal draws nothing for ' + String(stars));
  }
  p.paint(null); assert.ok(p.els['#callStars'].hidden(), 'and an answer that is not there at all');
  // a level with no percentage (an answer kept from before the percentage was sent): the stars and the word, no sentence about a figure nobody has
  w.paint({ stars: 3 });
  assert.ok(!w.els['#meStars'].hidden() && !/ya malengo/.test(w.els['#meStars'].innerHTML) && w.els['#meStars'].title === 'Wastani / Fair');
});

test('THE CARD A TAP OPENS SAYS WHAT THE STARS WERE MEASURED BY: an officer\'s own customers against the average of the officers calling today, a leader\'s last week against target', () => {
  const p = phoneStars();
  const officer = p.card({ stars: 4, starsPct: 104, starsBasis: 'avg', starsOwn: 26, starsAvg: 25, starsN: 12 });
  assert.ok(officer.includes('Leo umeongea na wateja <b>26</b> / Today you talked to <b>26</b> customers'), officer);
  assert.ok(officer.includes('Wastani wa maafisa 12 wanaopiga leo: <b>25</b> / The average of the 12 officers calling today: <b>25</b>'));
  assert.ok(officer.includes('Uko <b>104%</b> ya wastani / You are at <b>104%</b> of the average'));
  assert.ok(officer.includes('<i style="width:52.0%;background:#4D7C0F"></i><b style="left:50.0%"></b>') && officer.includes('>wastani / average</div>'), 'the bar: the average is its middle');
  assert.ok(officer.includes('style="color:#4D7C0F">Nzuri / Good</div>'), 'the level in both languages (the switch shows one), in the level\'s dark colour (it stands on white)');
  assert.ok(!/300/.test(officer), 'and nothing of 300');
  assert.ok(!/sp-aspect/.test(officer), 'an officer has no sales/collection/recovery breakdown -- there is nothing of theirs to break down');
  assert.ok(p.card({ stars: 5, starsPct: 900, starsBasis: 'avg', starsOwn: 90, starsAvg: 10, starsN: 4 }).includes('<i style="width:100.0%;'), 'a bar is never longer than itself');
  assert.ok(p.card({ stars: 4, starsPct: 100, starsBasis: 'avg', starsOwn: 7, starsAvg: 2.3, starsN: 3 }).includes('wanaopiga leo: <b>2.3</b>'), 'the average to one decimal');
  assert.ok(officer.includes('<div class="sp-today">Nyota za leo / Today\u2019s stars</div>'), 'an officer\'s stars are today\'s, said so above the two weeks');
  // LAST WEEK AND THIS WEEK, SIDE BY SIDE (handbook Part 368)
  const leader = p.card({ stars: 3, starsPct: 87.5, starsBasis: 'week' });
  assert.ok(leader.includes('Wiki iliyopita timu zako zilifikia <b>87.5%</b> ya malengo / Last week your teams reached <b>87.5%</b> of target'), leader);
  assert.ok(leader.indexOf('<div class="sp-wk-h">Wiki iliyopita / Last week</div>') < leader.indexOf('<div class="sp-wk-h">Wiki hii / This week</div>'), 'last week on the left, this week on the right');
  assert.ok(leader.indexOf('sp-weeks') < leader.indexOf('sp-l'), 'and both above the sentences');
  assert.ok(leader.includes('<div id="spWkLast"><div class="sp-wk-s">') && leader.includes('style="color:#B45309">Wastani / Fair</div><div class="sp-wk-p">87.5%</div>'), 'last week\'s stars, word and figure in its box');
  assert.ok(leader.includes('<div id="spWkStars"></div>') && !leader.includes('class="sp-today"'), 'this week\'s box is filled when the figures come');
  assert.ok(leader.includes('<div class="sp-bar"><b style="left:66.7%"></b></div><div class="sp-ghost"><s style="width:58.3%;background:#B45309"></s></div>') && leader.includes('>lengo / target</div>'),
    'the bar is this week, empty until its figures come; last week is the thin shadow under it; the target is marked two thirds along');
  assert.ok(!/wanaopiga leo|ya wastani/.test(leader), 'a leader is not told an officers\' average');
  assert.ok(!/sp-aspect/.test(leader), 'with no three figures sent (an older answer), no three lines either -- never half a card');
  // "Is like in the dark show the progress in all aspects to that average in that card" -- the owner, 13 Dec 2026 (addendum 2); each over last week's shadow (Part 368)
  const d = { stars: 3, starsPct: 87.5, starsBasis: 'week', starsSales: 80, starsCollection: 95.5, starsRecovery: null };
  const waiting = p.card(d);
  assert.ok(waiting.includes('class="sp-aspects"'), 'the three lines are under the one big bar');
  assert.ok(waiting.includes('<span>Mauzo / Sales</span><span><b>\u2026</b> <small>\u00b7 wiki iliyopita 80% / last week 80%</small></span>'), 'last week said beside this week, which is still coming');
  assert.equal((waiting.match(/class="sp-ghost"/g) || []).length, 3, 'a shadow under the big bar and under the two metrics last week measured');
  const now = p.lanes(d, { pct: 100, sales: 100, collection: 60.04, recovery: 70 });
  assert.ok(now.includes('<i style="width:66.7%;background:#B45309"></i><b style="left:66.7%"></b></div><div class="sp-ghost"><s style="width:58.3%;'), 'this week\'s bar over last week\'s shadow');
  assert.ok(now.includes('<span>Mauzo / Sales</span><span><b>100%</b>') && now.includes('<i style="width:66.7%;background:#B45309"></i>') && now.includes('background:#B45309'), 'sales in the level\'s own colour, not a colour of its own');
  assert.ok(now.includes('<b>60%</b> <small>\u00b7 wiki iliyopita 95.5%'), 'collection, one decimal, no trailing zero');
  assert.ok(now.includes('<span>Marejesho / Recovery</span><span><b>70%</b></span>') , 'no last week for recovery: no shadow and nothing said of it');
  assert.equal((now.match(/class="ab"/g) || []).length, 3);
  const unmeasured = p.lanes(d, { pct: null, sales: null, collection: null, recovery: null });
  assert.ok(unmeasured.includes('<span>Marejesho / Recovery</span><span><small>haijapimwa / not measured</small></span>'), 'said so, never a bar at zero');
  assert.ok(!unmeasured.includes('<i style='), 'and nothing is filled');
  assert.equal(p.lanes({ ...d, starsBasis: 'avg', starsAvg: 25 }, { pct: 100 }).match(/sp-ghost/), null, 'an officer\'s bar is today\'s alone: it has no week to beat');
  const failed = p.lanes(d, false);
  assert.ok(failed.includes('<span>Mauzo / Sales</span><span><b>\u2014</b>') && !failed.includes('<i style=') && !failed.includes('\u2026') && /class="sp-ghost"/.test(failed), 'not had: a dash over last week\'s shadow, never a lane still loading');
  assert.ok(p.thisWeek({}, false).includes('could not be read just now') && !p.thisWeek({}, false).includes('not measured'), 'a week that could not be read says so, never "not measured"');
  assert.equal(p.thisWeek({}, null), '');
  const evilAspects = p.card({ stars: 3, starsPct: 87.5, starsBasis: 'week', starsSales: '<img src=x onerror=1>', starsCollection: '<script>', starsRecovery: 70 });
  assert.ok(!/<img|<script/.test(evilAspects + p.lanes(d, { pct: '<img>', sales: '<img src=x onerror=1>', collection: '<script>', recovery: '<b>' })), 'whatever a hostile number carries is drawn as a number or not at all, never as markup');
  // an answer with stars and nothing else (kept by a handset from before the card existed): the level alone, no sentence, no bar
  const old = p.card({ stars: 2 });
  assert.ok(old.includes('>Chini / Low</div>') && !/sp-bar|sp-l"/.test(old));
  // whatever arrives in the numbers is drawn as a number, never as markup
  const evil = p.card({ stars: 4, starsPct: '<img src=x onerror=1>', starsBasis: 'avg', starsOwn: '<img src=x onerror=1>', starsAvg: '<b>9</b>', starsN: '<script>' });
  assert.ok(!/<img|<script/.test(evil), evil);
  // the tap: opens the card over the page; a tap anywhere closes it and leaves nothing behind
  p.paint({ stars: 4, starsPct: 104, starsBasis: 'avg', starsOwn: 26, starsAvg: 25, starsN: 12 });
  p.els['#callStars'].onclick();
  const pop = p.els['#starsPop'];
  assert.ok(!pop.hidden() && pop.innerHTML.includes('class="sp-card"') && typeof pop.onclick === 'function');
  pop.onclick();
  assert.ok(pop.hidden() && pop.innerHTML === '');
});

test('THE SIDEBAR FOOTER AND THE PHONE\'S HEADER: where the stars stand, and that a phone gives the name its row', () => {
  const app = read('public/app.html'), call = read('public/call.html');
  assert.ok(/<div id="meStars" class="hide"[^>]*><\/div>/.test(app), 'the portal: in the sidebar footer, hidden until painted');
  assert.ok(/function starsPaint_\(me\)\{/.test(app) && /starsPaint_\(me\);/.test(app), 'one paint function, called at the sign-in');
  assert.ok(/<span class="callStars hide" id="callStars"><\/span>/.test(call), 'the phone: after the identity block, before the sync pill');
  assert.ok(call.indexOf('<div class="who">') < call.indexOf('id="callStars"') && call.indexOf('id="callStars"') < call.indexOf('id="syncPill"'));
  assert.ok(/function callStarsPaint_\(d\)\{/.test(call) && /\n  callStarsPaint_\(d\);\n/.test(call), 'one paint function, called inside enterApp() with the whole start-up answer');
  // on a phone's width the stars stand on a line of their own, so the officer's name keeps the row (measured at 360 px: 38 px were left for the name beside them)
  assert.ok(call.includes('header.top .row1{flex-wrap:wrap;row-gap:6px}'), 'the row wraps');
  assert.ok(call.includes('.callStars{order:9;flex:0 0 100%;display:flex;justify-content:center;'), 'and the stars take a whole line of it, centred');
  assert.ok(/@media \(min-width:480px\)\{\n  \.callStars\{order:0;flex:0 0 auto\}/.test(call), 'from 480 px up they sit in the row, between the identity block and the sync pill');
  assert.ok(call.includes('<div class="starsPop hide" id="starsPop"></div>'), 'the card\'s own layer, empty and hidden until a tap');
});

test('"KILL THE TESTING DOT OF HOPE LOAN BEFORE POWER BUTTON": the phone\'s header has no HOPE Loan switch, no sandbox banner and no code behind them; the portal keeps its own', () => {
  const call = read('public/call.html');
  const code = call.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/id="wsBtn"|id="wsBar"|toggleCallWorkspace_|paintCallWorkspace_|#wsBtn|#wsBar/.test(code), 'no button, no banner, no function, no wiring');
  assert.ok(!/HOPE LOAN &mdash;|trying HOPE Loan|Msimbo wa ADMIN \/ ADMIN access code/.test(code), 'and none of their words');
  const head = code.slice(code.indexOf('<header class="top">'), code.indexOf('</header>'));
  assert.ok(/id="swapBtn"[^>]*>[^<]*<\/a>\s*<button type="button" class="logoutBtn hide" id="logoutBtn"/.test(head), 'the button before the power button is the way to the portal');
  assert.ok(code.includes("workspace:'hopepmo', wsCode:''"), 'the page works the real book, and says so in every request as before');
  assert.ok(/hopeLoanAvailable|ws-switch|wsSwitch|HOPE Loan/.test(read('public/app.html')), 'the portal\'s own switch is not this one and is untouched');
});
