// THE SAME QUESTION, ASKED ONCE -- including while it is still being answered.
//
//   "Seva haijibu ndani ya sekunde 45" -- and then again, and again, as people pressed the tab.
//
// Only a finished answer used to be remembered, so every retry of a slow dashboard started a
// second full computation beside the first. The pending computation is now shared.
import test from 'node:test';
import assert from 'node:assert/strict';
// The cache imports the snapshot helpers, which build the Supabase client at load -- the same
// stand-in environment every other test file sets before importing.
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { cachedAnswer, ANSWER_TTL_MS, answerSlot, noteAnswersChanged } = await import('../api/_lib/answer-cache.js');

const NOW = Date.parse('2026-09-02T06:00:00Z');
const ADMIN = { teams: null };

test('two people asking while the first answer is still computing share one computation', async () => {
  const db = {};
  let runs = 0, release;
  const gate = new Promise(r => { release = r; });
  const compute = async () => { runs += 1; await gate; return { n: runs }; };
  const a = cachedAnswer(db, 'dash', ADMIN, NOW, compute);
  const b = cachedAnswer(db, 'dash', ADMIN, NOW + 1000, compute);
  release();
  const [ra, rb] = await Promise.all([a, b]);
  assert.equal(runs, 1, 'one computation, however many pressed the tab');
  assert.deepEqual(ra, rb);
  // And the finished answer is remembered for the minute, as before.
  const c = await cachedAnswer(db, 'dash', ADMIN, NOW + 5000, compute);
  assert.equal(runs, 1);
  assert.deepEqual(c, ra);
  const d = await cachedAnswer(db, 'dash', ADMIN, NOW + ANSWER_TTL_MS + 1, compute);
  assert.equal(runs, 2, 'past the minute it is asked afresh');
  assert.deepEqual(d, { n: 2 });
});

test('a computation that fails is forgotten at once, so the next press asks afresh', async () => {
  const db = {};
  let runs = 0;
  const failing = async () => { runs += 1; throw new Error('database away'); };
  await assert.rejects(() => cachedAnswer(db, 'dash', ADMIN, NOW, failing), /database away/);
  const ok = await cachedAnswer(db, 'dash', ADMIN, NOW + 10, async () => { runs += 1; return 'fine'; });
  assert.equal(ok, 'fine');
  assert.equal(runs, 2);
});

test('different scopes never share a computation', async () => {
  const db = {};
  let runs = 0;
  const compute = async () => { runs += 1; return runs; };
  await Promise.all([
    cachedAnswer(db, 'dash', { teams: ['KONGOWE'] }, NOW, compute),
    cachedAnswer(db, 'dash', { teams: ['MBAGALA'] }, NOW, compute),
  ]);
  assert.equal(runs, 2);
});

/* WHAT IS ALREADY IN HAND, AND A FINISHED ANSWER HANDED OVER (answerSlot; handbook Part 190, addendum 1).
   The phone strip's reading can be made behind its response, where a host may pause it. It must never be what a dashboard's request is made to wait for: so it
   takes only what the dashboards' cache already holds, starts nothing under their name, and hands a FINISHED answer over. */
test('answerSlot: only what is already in hand is taken, nothing is started, and a finished answer is kept for the minute, never over something newer', async () => {
  const MIN = 60000;
  const db = {};
  // nothing held: nothing in hand, and asking starts nothing
  assert.equal(answerSlot(db, 'dash', ADMIN, NOW).inHand(90000), undefined);
  // a finished answer is in hand for under a minute, for the same scope and name only
  await cachedAnswer(db, 'dash', ADMIN, NOW, async () => 'first');
  assert.equal(answerSlot(db, 'dash', ADMIN, NOW + 59000).inHand(90000), 'first');
  assert.equal(answerSlot(db, 'dash', ADMIN, NOW + ANSWER_TTL_MS).inHand(90000), undefined, 'a minute old: not in hand any more');
  assert.equal(answerSlot(db, 'dash', { teams: ['KONGOWE'] }, NOW + 1000).inHand(90000), undefined, 'another scope\'s answer is not this one\'s');
  assert.equal(answerSlot(db, 'other', ADMIN, NOW + 1000).inHand(90000), undefined);
  assert.equal(answerSlot(db, 'dash', ADMIN, NOW - 1000).inHand(90000), undefined, 'an answer from ahead of the asker\'s clock is not taken');

  // a computation a request is making is in hand while it is young, and not when it has run too long to be trusted to finish
  const db2 = {};
  let release;
  const gate = new Promise(r => { release = r; });
  const running = cachedAnswer(db2, 'dash', ADMIN, NOW, async () => { await gate; return 'slow'; });
  const young = answerSlot(db2, 'dash', ADMIN, NOW + 30000).inHand(90000);
  assert.ok(young && typeof young.then === 'function', 'the computation in flight is handed over');
  assert.equal(answerSlot(db2, 'dash', ADMIN, NOW + 2 * MIN).inHand(90000), undefined, 'two minutes on it is not joined');
  // a finished answer is never put over a computation in flight
  answerSlot(db2, 'dash', ADMIN, NOW + 1000).share('mine');
  release();
  assert.equal(await running, 'slow'); assert.equal(await young, 'slow');
  assert.equal(await cachedAnswer(db2, 'dash', ADMIN, NOW + 2000, async () => 'never run'), 'slow', 'the computation\'s own answer is what is kept');

  // share: kept for the minute, exactly as a computation's own answer is
  const db3 = {};
  let runs = 0;
  answerSlot(db3, 'dash', ADMIN, NOW).share('handed over');
  assert.equal(await cachedAnswer(db3, 'dash', ADMIN, NOW + 30000, async () => { runs += 1; return 'computed'; }), 'handed over');
  assert.equal(runs, 0, 'the dashboard a moment later works nothing out');
  assert.equal(await cachedAnswer(db3, 'dash', ADMIN, NOW + ANSWER_TTL_MS + 1, async () => { runs += 1; return 'computed'; }), 'computed', 'and a minute on it does');
  // never over a newer answer; undefined is not an answer
  answerSlot(db3, 'dash', ADMIN, NOW + ANSWER_TTL_MS - 5000).share('older');
  assert.equal(await cachedAnswer(db3, 'dash', ADMIN, NOW + ANSWER_TTL_MS + 2000, async () => 'x'), 'computed', 'an older answer does not replace a newer one');
  answerSlot(db3, 'dash', ADMIN, NOW + ANSWER_TTL_MS + 3000).share(undefined);
  assert.equal(await cachedAnswer(db3, 'dash', ADMIN, NOW + ANSWER_TTL_MS + 4000, async () => { runs += 1; return 'again'; }), 'computed',
    'undefined is not an answer: handing it over does not wipe the answer that is kept');
  assert.equal(runs, 1);

  // an answer finished AFTER a write dropped the answers goes where nobody reads it (the slot was made before the write)
  const db4 = {};
  const slot = answerSlot(db4, 'dash', ADMIN, NOW);
  noteAnswersChanged(db4);
  slot.share('from before the write');
  let ran = 0;
  assert.equal(await cachedAnswer(db4, 'dash', ADMIN, NOW + 1000, async () => { ran += 1; return 'after the write'; }), 'after the write');
  assert.equal(ran, 1, 'the figure from before the write did not come back');
});

