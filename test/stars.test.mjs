/* 1 TO 5 STARS -- the signed-in person's own standing, shown beside their name (api/_lib/stars.js).
 *
 *   "Please since settings is getting larger - lets create a tab called USER MANAGEMENT" ... "the 5 star rating already
 *    have their setting that needs no pilot" ... "Between the 2 columns of (name and role+ teams) and (the blinking dot)"
 *   "Sidebar footer in system interface but on center of header in calls interface"
 *   "Leaders: existing weekly average. Officers: their portfolio calls vs the 300/day target"      -- the owner, 12 Dec 2026
 *
 * What is held here: the pure band mapping and its exact edges; that a leader's own last FULL week is read a second way
 * off performance_records -- the very rows the Dashboard's "Performance (week avg)" tile and Claudian-PMO's STANDING
 * already trust -- never recomputed; that a team with no record that week is left out, not counted as a zero; that it
 * costs exactly one round trip and never holds up a sign-in or a boot past its own budget; and that neither
 * /api/upload.js nor the officer's own figure in call-core.js pays for a read this change did not already have. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';

const { starsFromPctOfTarget, TARGET_CALLS_DAILY_DEFAULT, leaderStarsPct, leaderStarsOfSignIn } = await import('../api/_lib/stars.js');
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

test('TARGET_CALLS_DAILY_DEFAULT is 300, the company\'s own default (Part 157) -- read here directly, never through claudian.js', () => {
  assert.equal(TARGET_CALLS_DAILY_DEFAULT, 300);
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

test('THE SIDEBAR FOOTER: a hidden #meStars widget, painted once from the sign-in, five stars filled up to me.stars, hidden outright for null', () => {
  const app = read('public/app.html');
  assert.ok(/<div id="meStars" class="hide"[^>]*><\/div>/.test(app), 'the widget sits in the sidebar footer, hidden until painted');
  assert.ok(/function starsPaint_\(me\)\{/.test(app), 'one paint function, ES5, no second copy of the logic');
  assert.ok(/if \(me\.stars == null\) \{ el\.classList\.add\('hide'\); el\.innerHTML = ''; el\.title = ''; return; \}/.test(app),
    'null is hidden outright, never five grey stars -- a count of zero reads as "failing", and there is nothing there to fail');
  assert.ok(/starsPaint_\(me\);/.test(app), 'called at the sign-in');
});

test('HOPE CALLS\' HEADER: a hidden #callStars widget, between the officer\'s identity and the action icons, painted from boot()', () => {
  const call = read('public/call.html');
  assert.ok(/<span class="callStars hide" id="callStars"><\/span>/.test(call), 'between .who and the sync pill -- neither the identity nor an action icon');
  assert.ok(/function callStarsPaint_\(n\)\{/.test(call), 'one paint function, ES5, no second copy of the band logic (that lives only in stars.js, server-side)');
  assert.ok(/if \(n == null\) \{ el\.classList\.add\('hide'\); el\.innerHTML = ''; return; \}/.test(call),
    'null or undefined (a lost phone, or a warm cache written before this existed) is hidden outright, never drawn empty');
  assert.ok(/callStarsPaint_\(d\.stars\);/.test(call), 'painted inside enterApp(), from the same boot answer as the name and team');
});

test('THE HOPE LOAN VISIBILITY SWITCH\'S MERGE-BACK KEEPS stars/starsPct, the same way it keeps the zone', () => {
  const app = read('public/app.html');
  assert.ok(/x\.body\.zoneUnset = S\.me\.zoneUnset; x\.body\.stars = S\.me\.stars; x\.body\.starsPct = S\.me\.starsPct; \}/.test(app),
    'replacing S.me without re-asking for ?zone=1 must not silently drop the stars the sign-in already paid for');
});

test('api/_lib/call-core.js: TARGET_CALLS_DAILY rides the one settings query boot already makes, and the officer\'s figure is NO new read', () => {
  const core = read('api/_lib/call-core.js');
  const bootKeys = core.match(/const BOOT_KEYS = \[[^\]]*\];/);
  assert.ok(bootKeys && /'TARGET_CALLS_DAILY'/.test(bootKeys[0]), 'TARGET_CALLS_DAILY is one more key on the existing settingsMany(db, BOOT_KEYS) read');
  assert.ok(/const roll = callRollupRows\(logs, \(\) => cu\.user_id, callMinSecsOf\(setting\('CALL_MIN_SECS'\)\)\);/.test(core),
    'the rolled-up rows are named once and reused -- not recomputed for the officer\'s own figure');
  assert.ok(/today: callTotals\(roll\),/.test(core), 'the existing today: field reuses the SAME roll, not a second callRollupRows call');
  assert.ok(/callPortfolioFigures\(roll\)\.pfCalls \/ callsTargetDaily/.test(core),
    'an officer\'s stars are their own portfolio calls today, off the SAME roll, against the target -- pure arithmetic, no new read');
  assert.ok(/const leaderStarsLive = \(!lost && cu\.is_leader\) \? starsFromPctOfTarget\(await leaderStarsPct\(db, \(!lt \|\| !lt\.length\) \? null : lt, nowMs\)\) : null;/.test(core),
    'a leader costs one more small, budgeted read, off the live team scope this boot already resolved; an ordinary officer costs none');
  assert.ok(/stars: lost \? null : \(cu\.is_leader \? leaderStarsLive : starsFromPctOfTarget\(\(callPortfolioFigures\(roll\)\.pfCalls \/ callsTargetDaily\) \* 100\)\),/.test(core),
    'a lost phone is told nothing, same as every other figure on its screen');
});
