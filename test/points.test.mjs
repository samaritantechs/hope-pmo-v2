/* POINTS (handbook Part 258): the rules, with no database.

   api/_lib/points.js is the earned-points record, the levels and the bonus ladder as PURE rules; the facts are read in
   portal-core.js and the screen in public/mod/points.js (their tests are test/points-report.test.mjs and
   tools/browser-checks/portal-points.mjs). Here: what a point is and when a source is "not measured", the weights read
   tolerantly, a ladder checked before it is saved, a level held back by an activity condition, a blacklist, and the
   pilot's distribution and suggested ladder. */
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const P = await import('../api/_lib/points.js');
const { perfOfTeamRows, starsFromPctOfTarget } = await import('../api/_lib/stars.js');
const { leaderKey } = await import('../api/_lib/leader-scope.js');

const FIVE = [
  { level: 'BRONZE', min: 100, bonus: 5000 },
  { level: 'SILVER', min: 200, bonus: 8000 },
  { level: 'GOLD', min: 300, bonus: 12000, needSource: 'calls', needMin: 50 },
  { level: 'TITANIUM', min: 400, bonus: 20000 },
  { level: 'PREMIUM', min: 500, word: 'Premium' },
];

/* ---------------- one definition of a person's name ---------------- */

test('POINTSNAMEKEY is leaderKey: one key for a name on every screen, so a person is one row', () => {
  for (const s of ['  asha  kimaro ', 'ASHA KIMARO', "o'neil  brown", null, undefined, '', 'A\tB']) {
    assert.equal(P.pointsNameKey(s), leaderKey(s), JSON.stringify(s));
  }
  assert.equal(P.pointsRoleKey(' gmo '), 'GMO');
});

/* ---------------- the weights ---------------- */

test('WEIGHTS: the starting values when nothing is set, and whatever a damaged row holds reads as nothing set', () => {
  const d = { calls: 1, performance: 1, perfCap: 150, checklist: 4, checklistLate: 2, followup: 10, followupPaid: 0 };
  assert.deepEqual(P.POINTS_WEIGHT_DEFAULTS, d);
  for (const junk of [undefined, null, '', '   ', 'not json', '[1,2]', '"x"', '12']) assert.deepEqual(P.pointsWeightsOf(junk), d, JSON.stringify(junk));
  assert.equal(P.pointsSource('', 'object'), 'none');
  assert.equal(P.pointsSource('{}', 'object'), 'saved');
  assert.equal(P.pointsSource('not json', 'object'), 'invalid');
  assert.equal(P.pointsSource('[1]', 'object'), 'invalid', 'a list is not a weights object');
  assert.equal(P.pointsSource('[1]', 'list'), 'saved');
  assert.equal(P.pointsSource('{}', 'list'), 'invalid');
});

test('WEIGHTS: a valid number is kept, an invalid one falls back to its own starting value (never to zero), a zero is a real weight', () => {
  const w = P.pointsWeightsOf(JSON.stringify({ calls: 2.5, performance: '0.5', perfCap: 5, checklist: 0, checklistLate: -3, followup: 'many' }));
  assert.deepEqual(w, { calls: 2.5, performance: 0.5, perfCap: 150, checklist: 0, checklistLate: 2, followup: 10, followupPaid: 0 }, 'perfCap 5 is under its floor of 50, so it stays 150');
  assert.equal(P.pointsWeightsOf('{"calls": ""}').calls, 1, 'a blank is not a typed zero');
});

test('WEIGHTSCHECK: all seven, each inside its limits; the reason is bilingual; the text written reads back to the same weights', () => {
  const good = { calls: 1, performance: 1, perfCap: 150, checklist: 4, checklistLate: 2, followup: 10, followupPaid: 0 };
  assert.deepEqual(P.pointsWeightsCheck(good), { weights: good });
  assert.deepEqual(P.pointsWeightsCheck({ calls: '2', performance: '1.5', perfCap: '200', checklist: '0', checklistLate: '0', followup: '1,000', followupPaid: '25' }).weights,
    { calls: 2, performance: 1.5, perfCap: 200, checklist: 0, checklistLate: 0, followup: 1000, followupPaid: 25 });
  for (const bad of [null, 'x', [], { ...good, calls: '' }, { ...good, calls: null }, { ...good, calls: -1 }, { ...good, calls: 1001 }, { ...good, perfCap: 49 }, { ...good, perfCap: 1001 },
    { ...good, followup: 'lots' }, { ...good, followupPaid: 1001 }, { ...good, performance: 101 }, (() => { const x = { ...good }; delete x.checklist; return x; })()]) {
    const r = P.pointsWeightsCheck(bad);
    assert.ok(r.why && !r.weights, JSON.stringify(bad));
    assert.match(r.why, / \/ /, 'both languages');
  }
  assert.deepEqual(P.pointsWeightsOf(P.pointsWeightsText(good)), good);
  assert.deepEqual(Object.keys(JSON.parse(P.pointsWeightsText({ ...good, junk: 1 }))).sort(), Object.keys(good).sort(), 'only the seven are written');
});

/* ---------------- the points a person earned ---------------- */

test('EARN: each source from its own figure, the parts add up to the total, performance is capped per metric', () => {
  const e = P.pointsEarn({ calls: 120, perf: { sales: 110, collection: 160, recovery: null }, onTime: 20, late: 5, followup: 3 }, P.POINTS_WEIGHT_DEFAULTS);
  assert.deepEqual(e, { calls: 120, performance: 260, checklist: 90, followup: 30, total: 500, measured: 4 });
  assert.equal(e.calls + e.performance + e.checklist + e.followup, e.total, 'what is shown adds up to the total, rounding included');
  // the cap is the weights', not a constant of the rule
  assert.equal(P.pointsEarn({ perf: { sales: 400, collection: null, recovery: null } }, { ...P.POINTS_WEIGHT_DEFAULTS, perfCap: 200 }).performance, 200);
  assert.equal(P.pointsEarn({ perf: { sales: 400 } }, P.POINTS_WEIGHT_DEFAULTS).performance, 150);
});

test('EARN: a source that was NOT MEASURED is null and gives nothing -- never a nought; nothing measured at all is a null total', () => {
  assert.deepEqual(P.pointsEarn({}, P.POINTS_WEIGHT_DEFAULTS), { calls: null, performance: null, checklist: null, followup: null, total: null, measured: 0 });
  assert.deepEqual(P.pointsEarn(null, null), { calls: null, performance: null, checklist: null, followup: null, total: null, measured: 0 }, 'no facts, no weights: still the starting values, still nothing measured');
  const none = { calls: null, perf: { sales: null, collection: null, recovery: null }, onTime: null, late: null, followup: null };
  assert.equal(P.pointsEarn(none, P.POINTS_WEIGHT_DEFAULTS).total, null);
  assert.equal(P.pointsEarn(none, P.POINTS_WEIGHT_DEFAULTS).performance, null, 'a leader whose three metrics have no record has no performance points, not nought');
  // a real zero IS a figure: the person was measured and earned nothing from it
  const z = P.pointsEarn({ calls: 0 }, P.POINTS_WEIGHT_DEFAULTS);
  assert.deepEqual(z, { calls: 0, performance: null, checklist: null, followup: null, total: 0, measured: 1 });
  assert.equal(P.pointsEarn({ onTime: 0, late: null }, P.POINTS_WEIGHT_DEFAULTS).checklist, 0, 'the checklist was read and nobody ticked anything: 0, not a dash');
  assert.equal(P.pointsEarn({ onTime: null, late: 3 }, P.POINTS_WEIGHT_DEFAULTS).checklist, 6);
});

test('EARN: a figure that is not a number is not a measurement; a negative one counts as nothing; weights are the settings', () => {
  assert.equal(P.pointsEarn({ calls: 'many' }, P.POINTS_WEIGHT_DEFAULTS).calls, null);
  assert.equal(P.pointsEarn({ calls: -5 }, P.POINTS_WEIGHT_DEFAULTS).calls, 0);
  assert.equal(P.pointsEarn({ calls: 10 }, { ...P.POINTS_WEIGHT_DEFAULTS, calls: 2.5 }).calls, 25);
  assert.equal(P.pointsEarn({ calls: 3 }, { ...P.POINTS_WEIGHT_DEFAULTS, calls: 0.5 }).calls, 2, 'rounded to a whole point: 1.5 rounds up');
  assert.equal(P.pointsEarn({ perf: { sales: 100, collection: 100, recovery: 100 } }, { ...P.POINTS_WEIGHT_DEFAULTS, performance: 0.5 }).performance, 150);
  assert.equal(P.pointsEarn({ followup: 2 }, { ...P.POINTS_WEIGHT_DEFAULTS, followup: 0 }).followup, 0, 'a weight of zero turns a source off but it was still measured');
});

/* ---------------- the ladders ---------------- */

test('LADDERCHECK: five levels in the canonical order, points strictly rising, a bonus for each but PREMIUM, which carries a word', () => {
  const r = P.pointsLadderCheck(FIVE);
  assert.ok(!r.why, r.why);
  assert.deepEqual(r.levels.map(l => l.level), P.POINTS_LEVELS);
  assert.deepEqual(r.levels[2], { level: 'GOLD', min: 300, bonus: 12000, word: null, need: { source: 'calls', min: 50 } });
  assert.deepEqual(r.levels[4], { level: 'PREMIUM', min: 500, bonus: null, word: 'Premium', need: null }, 'premium is a word and has no amount');
  // out of order input is put in order; a premium with no word reads PREMIUM
  const shuffled = P.pointsLadderCheck([{ level: 'silver', min: '200', bonus: '8000' }, { level: 'premium', min: 900 }, { level: ' bronze ', min: 100, bonus: 0 }]);
  assert.deepEqual(shuffled.levels.map(l => [l.level, l.min, l.bonus, l.word]), [['BRONZE', 100, 0, null], ['SILVER', 200, 8000, null], ['PREMIUM', 900, null, 'PREMIUM']]);
  // a subset is a ladder
  assert.ok(!P.pointsLadderCheck([{ level: 'BRONZE', min: 0, bonus: 1000 }]).why);
});

test('LADDERCHECK: every way a ladder can be wrong is refused with the words, and nothing partial is returned', () => {
  const bad = [
    [], null, 'x', {}, [null], ['BRONZE'],
    [{ level: 'COPPER', min: 1, bonus: 1 }],
    [{ level: 'BRONZE', min: 1, bonus: 1 }, { level: 'BRONZE', min: 2, bonus: 2 }],
    [{ level: 'BRONZE', min: '', bonus: 1 }], [{ level: 'BRONZE', min: -1, bonus: 1 }], [{ level: 'BRONZE', min: 1000001, bonus: 1 }],
    [{ level: 'BRONZE', min: 10 }], [{ level: 'BRONZE', min: 10, bonus: '' }], [{ level: 'BRONZE', min: 10, bonus: -1 }], [{ level: 'BRONZE', min: 10, bonus: 10000001 }],
    [{ level: 'BRONZE', min: 10, bonus: 1 }, { level: 'SILVER', min: 10, bonus: 2 }],
    [{ level: 'BRONZE', min: 10, bonus: 1 }, { level: 'SILVER', min: 5, bonus: 2 }],
    [{ level: 'PREMIUM', min: 10, word: 'A WORD THAT IS FAR TOO LONG' }],
    [{ level: 'BRONZE', min: 10, bonus: 1, needSource: 'calls' }],
    [{ level: 'BRONZE', min: 10, bonus: 1, needMin: 5 }],
    [{ level: 'BRONZE', min: 10, bonus: 1, needSource: 'dancing', needMin: 5 }],
    [{ level: 'BRONZE', min: 10, bonus: 1, needSource: 'calls', needMin: 0 }],
    P.POINTS_LEVELS.concat(['BRONZE']).map((l, i) => ({ level: l, min: i + 1, bonus: 1 })),
  ];
  for (const b of bad) {
    const r = P.pointsLadderCheck(b);
    assert.ok(r.why && !r.levels, JSON.stringify(b));
    assert.match(r.why, / \/ /, 'both languages');
  }
});

test('LADDERS OF: read tolerantly -- a ladder that does not validate is dropped whole, a good one beside it still stands; a damaged row is no ladder', () => {
  const text = JSON.stringify({ '*': FIVE.slice(0, 2), ' gmo ': [{ level: 'BRONZE', min: 50, bonus: 3000 }], MANAGER: [{ level: 'BRONZE', min: 10, bonus: 1 }, { level: 'SILVER', min: 10, bonus: 2 }], OPM: 'soon' });
  const l = P.pointsLaddersOf(text);
  assert.deepEqual(Object.keys(l).sort(), ['*', 'GMO']);
  assert.equal(l['*'].length, 2);
  for (const junk of [undefined, null, '', 'not json', '[]', '"x"', '7']) assert.deepEqual(P.pointsLaddersOf(junk), {}, JSON.stringify(junk));
});

test('LADDERS: the text written reads back the same ladders; the general ladder is first; PREMIUM is a word in it', () => {
  const g = P.pointsLadderCheck(FIVE).levels, gmo = P.pointsLadderCheck([{ level: 'BRONZE', min: 50, bonus: 3000 }]).levels;
  const text = P.pointsLaddersText({ MANAGER: gmo, '*': g, GMO: gmo });
  assert.deepEqual(Object.keys(JSON.parse(text)), ['*', 'GMO', 'MANAGER']);
  assert.deepEqual(P.pointsLaddersOf(text), { '*': g, GMO: gmo, MANAGER: gmo });
  assert.deepEqual(JSON.parse(text)['*'][4], { level: 'PREMIUM', min: 500, word: 'Premium' }, 'no amount is written for premium');
  assert.deepEqual(JSON.parse(text)['*'][2], { level: 'GOLD', min: 300, bonus: 12000, need: { source: 'calls', min: 50 } });
});

test('LADDERFOR: the role\'s own ladder, else the general one, else none -- and none means nothing is paid', () => {
  const g = P.pointsLadderCheck(FIVE).levels, mine = P.pointsLadderCheck([{ level: 'BRONZE', min: 50, bonus: 3000 }]).levels;
  assert.equal(P.pointsLadderFor({ '*': g, GMO: mine }, ' gmo ').source, 'GMO');
  assert.equal(P.pointsLadderFor({ '*': g, GMO: mine }, 'MANAGER').source, '*');
  assert.equal(P.pointsLadderFor({ GMO: mine }, 'MANAGER'), null);
  assert.equal(P.pointsLadderFor({}, 'GMO'), null);
  assert.equal(P.pointsLadderFor({ '*': g }, '').source, '*', 'a blank role is the general ladder');
  assert.equal(P.pointsLadderFor({ '*': g }, null).source, '*');
});

/* ---------------- a level from points ---------------- */

const LEVELS = P.pointsLadderCheck(FIVE).levels;
test('LEVELOF: the highest level whose points are reached; exactly at the points counts; below the first is no level, with the way to the first', () => {
  const calls = { calls: 60 };
  assert.equal(P.pointsLevelOf(100, calls, LEVELS).level, 'BRONZE', 'exactly at the points counts');
  assert.equal(P.pointsLevelOf(199, calls, LEVELS).level, 'BRONZE');
  assert.equal(P.pointsLevelOf(350, calls, LEVELS).level, 'GOLD');
  const top = P.pointsLevelOf(5000, calls, LEVELS);
  assert.deepEqual([top.level, top.bonus, top.word, top.next], ['PREMIUM', null, 'Premium', null], 'premium: a word, no amount, nothing above');
  const below = P.pointsLevelOf(40, calls, LEVELS);
  assert.deepEqual([below.level, below.bonus, below.next], [null, null, { level: 'BRONZE', min: 100, gap: 60, need: null }]);
  assert.deepEqual(P.pointsLevelOf(0, calls, LEVELS).next.gap, 100, 'zero points is a person who was measured');
  const mid = P.pointsLevelOf(250, calls, LEVELS);
  assert.deepEqual([mid.level, mid.bonus, mid.next], ['SILVER', 8000, { level: 'GOLD', min: 300, gap: 50, need: { source: 'calls', min: 50 } }]);
});

test('LEVELOF: ACTIVITY LOCKING -- a level whose points are reached is held back while its condition is unmet, and the report says which and what it needs', () => {
  const short = P.pointsLevelOf(350, { calls: 40, performance: 200 }, LEVELS);
  assert.equal(short.level, 'SILVER', 'gold needs 50 points from calls and there are 40');
  assert.deepEqual(short.locked, [{ level: 'GOLD', need: { source: 'calls', min: 50 } }]);
  assert.deepEqual(short.next, { level: 'GOLD', min: 300, gap: 0, need: { source: 'calls', min: 50 } }, 'the points are there: the gap is nought and the condition is what is missing');
  assert.equal(P.pointsLevelOf(350, { calls: 50 }, LEVELS).level, 'GOLD', 'exactly at the condition unlocks it');
  // a source that was not measured cannot meet a condition
  assert.equal(P.pointsLevelOf(350, { calls: null }, LEVELS).level, 'SILVER');
  assert.equal(P.pointsLevelOf(350, null, LEVELS).level, 'SILVER');
  // a condition holds back ITS OWN level only: a higher level with no condition is held whatever the lower one asked for
  const jump = P.pointsLevelOf(450, { calls: 0 }, LEVELS);
  assert.equal(jump.level, 'TITANIUM');
  assert.deepEqual(jump.locked, [], 'gold sits below the level held, so nothing above is locked');
  // a locked level ABOVE the one held is named, with its condition, even when the person is far below the top
  const above = P.pointsLevelOf(520, { calls: 0 }, P.pointsLadderCheck([{ level: 'BRONZE', min: 100, bonus: 1 }, { level: 'SILVER', min: 200, bonus: 2, needSource: 'followup', needMin: 30 }, { level: 'GOLD', min: 300, bonus: 3, needSource: 'checklist', needMin: 10 }]).levels);
  assert.equal(above.level, 'BRONZE');
  assert.deepEqual(above.locked, [{ level: 'SILVER', need: { source: 'followup', min: 30 } }, { level: 'GOLD', need: { source: 'checklist', min: 10 } }], 'in ladder order, lowest first');
  // nothing reached, only locked levels: no level
  const only = P.pointsLevelOf(300, { calls: 1 }, P.pointsLadderCheck([{ level: 'GOLD', min: 300, bonus: 1, needSource: 'calls', needMin: 50 }]).levels);
  assert.deepEqual([only.level, only.locked.length], [null, 1]);
});

test('LEVELOF: not measured, or no ladder, is no level and no way forward -- never a level of nought', () => {
  assert.deepEqual(P.pointsLevelOf(null, {}, LEVELS), { level: null, bonus: null, word: null, locked: [], next: null });
  assert.deepEqual(P.pointsLevelOf(500, {}, null), { level: null, bonus: null, word: null, locked: [], next: null });
  assert.deepEqual(P.pointsLevelOf(500, {}, []), { level: null, bonus: null, word: null, locked: [], next: null });
});

/* ---------------- the blacklist ---------------- */

test('BLACKLIST: names kept as typed, one row for a name however it is spaced or cased, a damaged row is an empty list', () => {
  const stored = JSON.stringify([{ name: ' Asha  Kimaro ', note: 'left the program' }, 'ASHA KIMARO', 'bakari mussa', { name: '' }, null, 7, { name: 'C'.repeat(200) }]);
  const l = P.pointsBlacklistOf(stored);
  assert.deepEqual(l.map(e => e.name.slice(0, 12)), ['Asha Kimaro', 'bakari mussa', 'C'.repeat(12)]);
  assert.equal(l[0].note, 'left the program');
  assert.equal(l[2].name.length, P.POINTS_NAME_MAX, 'cut to the limit, not refused: a row edited by hand still reads');
  for (const junk of [undefined, null, '', 'not json', '{}', '"x"']) assert.deepEqual(P.pointsBlacklistOf(junk), [], JSON.stringify(junk));
});

test('BLACKLISTCHECK: lines or objects, each name needed, limits kept, the text written reads back the same', () => {
  const r = P.pointsBlacklistCheck('ASHA KIMARO | left\n\n  bakari  mussa  \nasha kimaro');
  assert.deepEqual(r.list, [{ name: 'ASHA KIMARO', note: 'left' }, { name: 'bakari mussa', note: '' }]);
  assert.deepEqual(P.pointsBlacklistCheck([]).list, [], 'an empty list clears it');
  assert.deepEqual(P.pointsBlacklistCheck('').list, []);
  for (const bad of [null, 7, { a: 1 }, [7], ['A NAME', { name: 'X', note: 5 }, 7], ' | note only', 'x'.repeat(81), 'a | ' + 'n'.repeat(121), Array.from({ length: 201 }, (_, i) => 'PERSON ' + i)]) {
    const c = P.pointsBlacklistCheck(bad);
    assert.ok(c.why && !c.list, JSON.stringify(bad).slice(0, 40));
    assert.match(c.why, / \/ /);
  }
  const text = P.pointsBlacklistText(r.list);
  assert.deepEqual(P.pointsBlacklistOf(text), r.list.slice().sort((a, b) => (P.pointsNameKey(a.name) < P.pointsNameKey(b.name) ? -1 : 1)));
  assert.deepEqual(JSON.parse(text)[1], { name: 'bakari mussa' }, 'an empty note is not written');
});

/* ---------------- one person, several roles ---------------- */

test('PRIMARYROLE: the most senior role a person holds; a role not in the order goes last; nothing is blank', () => {
  assert.equal(P.pointsPrimaryRole(['MANAGER', 'GMO']), 'GMO');
  assert.equal(P.pointsPrimaryRole(['field officer', ' manager ']), 'MANAGER');
  assert.equal(P.pointsPrimaryRole(['SCRIBE', 'FIELD OFFICER']), 'FIELD OFFICER');
  assert.equal(P.pointsPrimaryRole(['SCRIBE', 'CLERK']), 'SCRIBE', 'two unknown roles: the first met');
  assert.equal(P.pointsPrimaryRole([]), '');
  assert.equal(P.pointsPrimaryRole(null), '');
});

/* ---------------- the pilot ---------------- */

test('PERCENTILE: nearest-rank; one value; none', () => {
  const v = Array.from({ length: 100 }, (_, i) => i + 1);
  assert.deepEqual([50, 70, 85, 95, 99, 100, 1].map(p => P.pointsPercentile(v, p)), [50, 70, 85, 95, 99, 100, 1]);
  assert.equal(P.pointsPercentile([7], 99), 7);
  assert.equal(P.pointsPercentile([], 50), null);
  assert.equal(P.pointsPercentile([5, 'x', null, 3, NaN], 50), 3, 'only numbers count; the list is sorted first');
});

test('DISTRIBUTION: for each role and for everybody; a person with nothing measured is not counted', () => {
  const d = P.pointsDistribution([{ role: 'GMO', total: 100 }, { role: 'gmo', total: 300 }, { role: 'MANAGER', total: 50 }, { role: 'MANAGER', total: null }, { role: '', total: 20 }, null]);
  assert.deepEqual(d.GMO, { count: 2, min: 100, median: 100, average: 200, max: 300 });
  assert.deepEqual(d.MANAGER, { count: 1, min: 50, median: 50, average: 50, max: 50 });
  assert.deepEqual(d['(none)'], { count: 1, min: 20, median: 20, average: 20, max: 20 });
  assert.deepEqual(d.ALL, { count: 4, min: 20, median: 50, average: 117.5, max: 300 });
  assert.deepEqual(P.pointsDistribution([]), {});
});

test('SUGGESTLADDER: where the five levels could begin, from the spread; whole numbers, strictly rising; nothing from fewer than five people', () => {
  const v = Array.from({ length: 100 }, (_, i) => i + 1);
  assert.deepEqual(P.pointsSuggestLadder(v), [{ level: 'BRONZE', min: 50 }, { level: 'SILVER', min: 70 }, { level: 'GOLD', min: 85 }, { level: 'TITANIUM', min: 95 }, { level: 'PREMIUM', min: 99 }]);
  assert.deepEqual(P.pointsSuggestLadder([5, 5, 5, 5, 5, 5]).map(l => l.min), [5, 6, 7, 8, 9], 'a flat week still gives a ladder that rises');
  assert.equal(P.pointsSuggestLadder([10, 20, 30, 40]), null);
  assert.equal(P.pointsSuggestLadder([0, 0, 0, 0, 0, 0, 5, 5, 5]), null, 'people who earned nothing do not make a distribution');
  assert.equal(P.pointsSuggestLadder(null), null);
  const ok = P.pointsLadderCheck(P.pointsSuggestLadder(v).map(l => ({ ...l, bonus: 1 })));
  assert.ok(!ok.why, 'the suggestion is a ladder the card would accept once a bonus is typed');
});

test('COST: what a ladder would have paid this week -- amounts of those with a level, premium counted by head not amount, blacklisted left out, locked counted', () => {
  const rows = [
    { total: 120, bySource: { calls: 100 }, role: 'GMO' },                 // bronze 5000
    { total: 250, bySource: { calls: 100 }, role: 'GMO' },                 // silver 8000
    { total: 350, bySource: { calls: 10 }, role: 'GMO' },                  // gold locked -> silver 8000, one locked
    { total: 900, bySource: { calls: 100 }, role: 'GMO' },                 // premium
    { total: 900, bySource: { calls: 100 }, role: 'GMO', blacklisted: true },
    { total: null, bySource: {}, role: 'GMO' },
    { total: 50, bySource: {}, role: 'GMO' },                              // below bronze
    { total: 500, bySource: {}, role: 'NOLADDER' },
  ];
  const c = P.pointsCostOf(rows, r => (r.role === 'NOLADDER' ? null : LEVELS));
  assert.deepEqual(c, { amount: 5000 + 8000 + 8000, people: 4, premium: 1, locked: 1, byLevel: { BRONZE: 1, SILVER: 2, PREMIUM: 1 } });
  assert.deepEqual(P.pointsCostOf([], () => LEVELS), { amount: 0, people: 0, premium: 0, locked: 0, byLevel: {} });
});

/* ---------------- the leader's week: one definition for the stars and the points ---------------- */

test('PERFOFTEAMROWS: the ratio of the sums over the leader\'s teams, a metric with no basis is null, pct the plain average of the measured ones', () => {
  const rows = [
    { metric: 'sales', name: 'A', value: 50, basis: 100 }, { metric: 'sales', name: 'B', value: 150, basis: 100 },
    { metric: 'collection', name: 'A', value: 90, basis: 100 }, { metric: 'collection', name: 'B', value: 10, basis: 0 },
    { metric: 'recovery', name: 'C', value: 99, basis: 100 }, { metric: 'other', name: 'A', value: 1, basis: 1 },
  ];
  // teams A and B (compared trimmed and in any case): sales 200 of 200, collection 100 of 100 (B's value counts, its empty basis adds nothing), no recovery team
  assert.deepEqual(perfOfTeamRows(rows, ['a', ' B ']), { pct: 100, sales: 100, collection: 100, recovery: null });
  const all = perfOfTeamRows(rows, null);
  assert.deepEqual([all.sales, all.collection, all.recovery], [100, 100, 99]);
  assert.equal(all.pct, (100 + 100 + 99) / 3);
  assert.deepEqual(perfOfTeamRows(rows, []), { pct: null, sales: null, collection: null, recovery: null }, 'a leader with no teams has no week');
  assert.deepEqual(perfOfTeamRows([], ['A']), { pct: null, sales: null, collection: null, recovery: null });
  assert.deepEqual(perfOfTeamRows(null, null), { pct: null, sales: null, collection: null, recovery: null });
  // the stars read it: the same percentage, banded the same way
  assert.equal(starsFromPctOfTarget(perfOfTeamRows(rows, ['A', 'B']).pct), 4);
});

/* ---------------- the weights of each role (handbook Part 354) ---------------- */

test('ROLE WEIGHTS: what each role works on, its starting values from the general weights, and what was saved over them', () => {
  const all = ['sales', 'collection', 'recovery'];
  for (const r of ['GMO', 'OPM', 'MANAGER', 'BIKE OFFICER', 'LEGAL', 'FIELD OFFICER']) assert.deepEqual(P.pointsRoleMeasures(r), all, r);
  assert.deepEqual(P.pointsRoleMeasures('CREDIT ANALYST'), ['sales']);
  assert.deepEqual(P.pointsRoleMeasures('RECOVERY OFFICER'), ['recovery']);
  assert.deepEqual(P.pointsRoleMeasures('EXPECTED OFFICER'), ['early']);
  assert.deepEqual(P.pointsRoleMeasures('PMO COLLECTION'), ['collection']);
  assert.deepEqual(P.pointsRoleStart(P.POINTS_WEIGHT_DEFAULTS, 'PMO COLLECTION'), { calls: 1, sales: 0, collection: 1, recovery: 0, early: 0, perfCap: 150, checklist: 4, checklistLate: 2, followup: 10, followupPaid: 0 });
  assert.equal(P.pointsRoleStart({ performance: 3 }, 'CREDIT ANALYST').sales, 3, 'the general performance weight is what a role starts with');
  const saved = P.pointsRoleWeightsOf(JSON.stringify({ 'credit analyst': { sales: 2, calls: 'x' }, '': { sales: 9 }, GMO: 5 }));
  assert.deepEqual(saved, { 'CREDIT ANALYST': { sales: 2 } }, 'only real numbers of the known keys, a role that is one');
  assert.deepEqual(P.pointsRoleWeightsOf('{not json'), {});
  assert.equal(P.pointsRoleWeights(null, saved, 'Credit Analyst').sales, 2);
  assert.equal(P.pointsRoleWeights(null, saved, 'CREDIT ANALYST').calls, 1, 'what was not saved keeps its starting value');
});

test('ROLE WEIGHTS: a person holding two roles is paid for the work of both: the first role\'s calls and tasks, each measure at the higher weight', () => {
  const two = P.pointsWeightsFor(null, { 'RECOVERY OFFICER': { calls: 5 } }, ['EXPECTED OFFICER', 'RECOVERY OFFICER']);
  assert.deepEqual([two.recovery, two.early, two.sales, two.collection], [1, 1, 0, 0]);
  assert.equal(two.calls, 5, 'the calls of the first of the two, in the order of the ladders');
});

test('ROLE WEIGHTS: the card saves all ten, each inside its limits, and the text written reads back', () => {
  const good = P.pointsRoleStart(null, 'GMO');
  assert.deepEqual(P.pointsRoleWeightsCheck(good), { weights: good });
  assert.match(P.pointsRoleWeightsCheck({ ...good, early: 101 }).why, /Early collection must be a number from 0 to 100\./);
  assert.match(P.pointsRoleWeightsCheck({ ...good, sales: '' }).why, /^Sales lazima iwe nambari/);
  assert.ok(P.pointsRoleWeightsCheck(null).why);
  assert.deepEqual(JSON.parse(P.pointsRoleWeightsText({ GMO: good })), { GMO: good });
});

test('ROLE WEIGHTS: the points of a week count only the measures with a weight: the PMO units their own, a credit analyst sales, and a measure not measured is no nought', () => {
  const facts = { calls: 10, perf: { sales: 80, collection: 90, recovery: 70, early: 95 } };
  const perf = role => P.pointsEarn(facts, P.pointsRoleStart(null, role)).performance;
  assert.deepEqual([perf('EXPECTED OFFICER'), perf('PMO COLLECTION'), perf('RECOVERY OFFICER'), perf('CREDIT ANALYST'), perf('GMO')], [95, 90, 70, 80, 240]);
  assert.equal(P.pointsEarn({ perf: { sales: 80 } }, P.pointsRoleStart(null, 'EXPECTED OFFICER')).performance, null, 'the early sheet was not measured: no figure, not a nought');
  assert.equal(P.pointsEarn(facts, P.POINTS_WEIGHT_DEFAULTS).performance, 240, 'the general weights count no early collection');
});
