/* THE EXTRA-FOLLOWUP MARK'S SET (api/_lib/extra-marks.js; handbook Part 179).

     "add a 18 in a cycle icon so as to notice extra followeiup customers by just card / So a costomer could have even the two cycles behind of name if both are to be there"
                                                                                                                                       -- the owner, 30 Nov 2026

   What is held here is what keeps the mark from costing the two paths that never slow down anything: ONE small database call for the whole process, kept half an hour and served AT ONCE
   while it is refreshed behind, shared by every request that comes while it runs, never repeated on a failure for a minute, never allowed to fail or hold up a list, and where the
   function is not installed (db/RUN-ME-096 not run) an EMPTY set that says so. Each rule has a test; each test was seen to fail with its rule taken out (the run of deliberate breaks
   is in the pull request). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakeDb } from './fake-db.mjs';
import { EXTRA_FOLLOWUP_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const M = await import('../api/_lib/extra-marks.js');
const { cutoffKey } = await import('../api/_lib/old-line.js');
const { todayKey } = await import('../api/_lib/time.js');
const { extraRefsAsk, extraSetWithin, markExtraInPlace, extraMarkedCopy, EXTRA_TTL_MS, EXTRA_UNSETTLED_TTL_MS, EXTRA_PAUSE_MS, EXTRA_STALE_OK_MS, EXTRA_MISSING_TTL_MS, EXTRA_FN, EXTRA_FILE } = M;

const MIN = 60 * 1000;
const T0 = Date.parse('2026-11-30T09:00:00Z');          // 12:00 East Africa time on 30 Nov: the line is 2025-05-30
const settle = ms => new Promise(r => setTimeout(r, ms));
const deckRow = (ref, chronic, day = '2026-11-30') => ({ ref, snapshot_type: 'current', snapshot_date: day, chronic_date: chronic, team: 'ALPHA' });

/** A fake book whose calls of the function are counted and can be made to fail or come late, with the arguments each was made with kept. */
function book({ deck = [], cases = null, rpc = true } = {}) {
  const tables = { defaulter_snapshots: deck };
  if (cases) tables.writeoff_cases = cases;
  const db = fakeDb(tables, rpc ? { rpc: EXTRA_FOLLOWUP_RPC } : {});
  const calls = { n: 0, args: [] };
  const real = db.rpc.bind(db);
  db.mode = { fail: false, delay: 0, error: null, data: undefined };
  db.rpc = (name, args) => {
    if (name !== EXTRA_FN) return real(name, args);
    calls.n++; calls.args.push(args);
    if (db.mode.fail) return Promise.resolve({ data: null, error: db.mode.error || { code: '57014', message: 'canceling statement due to statement timeout' } });
    if (db.mode.data !== undefined) return Promise.resolve({ data: db.mode.data, error: null });
    const p = real(name, args);
    return db.mode.delay ? new Promise(r => setTimeout(r, db.mode.delay)).then(() => p) : p;
  };
  return { db, calls };
}
/** Capture what the module says to the server's log, then give console.warn back. */
async function warned(fn) {
  const real = console.warn, lines = [];
  console.warn = (...a) => lines.push(a.join(' '));
  try { await fn(); } finally { console.warn = real; }
  return lines;
}

test('the set is the function\'s REFs, trimmed and in capitals, blanks out; the line it asks with is the day\'s own; a warm set is served with no call at all', async () => {
  const { db, calls } = book({ deck: [deckRow(' ab12 ', '2025-01-01'), deckRow('CD34', '2025-05-29'), deckRow('EF56', '2025-05-30'), deckRow('GH78', '2026-01-01'), deckRow('', '2020-01-01')], cases: [{ ref: ' zz9 ' }] });
  const a = await extraRefsAsk(db, T0);
  assert.equal(a.ok, true);
  assert.deepEqual([...a.set].sort(), ['AB12', 'CD34', 'ZZ9'], 'older than the line (2025-05-30: the day itself is not over it) or a checklist; trimmed, capitals, the blank REF is nobody');
  assert.equal(calls.n, 1);
  assert.deepEqual(calls.args[0], { p_cutoff: '2025-05-30' }, 'the line is worked out by the app (cutoffKey) and handed in: eighteen calendar months before the East Africa day');
  assert.equal(calls.args[0].p_cutoff, cutoffKey(todayKey(T0)), 'one definition of the line');
  const b = await extraRefsAsk(db, T0 + 1000);
  assert.equal(b.set, a.set, 'the very same set');
  assert.equal(calls.n, 1, 'and no second call');
});

test('the set holds only KEYS: a REF the database answers with blanks or in lower case is cleaned again here, and a blank or null entry is nobody (a mark on "" would mark every row with no REF)', async () => {
  const { db } = book({});
  db.mode.data = { day: '2026-11-30', cutoff: '2025-05-30', refs: [' ab12 ', 'cd34', '', '   ', null, 'EF56 '], cases: 0 };
  const got = await extraRefsAsk(db, T0);
  assert.equal(got.ok, true);
  assert.deepEqual([...got.set].sort(), ['AB12', 'CD34', 'EF56'], 'trimmed, in capitals, the blank and the null left out');
  assert.equal(got.set.has(''), false);
  const rows = [{ ref: 'AB12' }, { ref: '' }, {}, { ref: null }];
  assert.equal(markExtraInPlace(rows, got.set), 1, 'only the row whose REF is in the set is marked');
});

test('a SETTLED set is FRESH for half an hour; at thirty minutes the old set is served AT ONCE and the refresh is called behind it, so nobody waits for it', async () => {
  const { db, calls } = book({ deck: [deckRow('111', '2025-01-01')] });
  await extraRefsAsk(db, T0);
  // The first read of a process has no read before it to agree with, so it is not settled yet: two minutes later the second read agrees and only then is the set trusted for half an hour.
  const T1 = T0 + EXTRA_UNSETTLED_TTL_MS;
  await extraRefsAsk(db, T1);
  await settle(30);
  assert.equal(calls.n, 2, 'the confirming read was made behind the set that was served');
  const first = await extraRefsAsk(db, T1 + 1);
  assert.equal(calls.n, 2);
  await extraRefsAsk(db, T1 + EXTRA_TTL_MS - 1);
  assert.equal(calls.n, 2, 'one millisecond before the half hour: still the same set, no call');
  db.mode.delay = 150;
  db._dump('defaulter_snapshots').push(deckRow('999', '2024-01-01'));                  // a customer who is old on a deck that landed meanwhile
  const t = Date.now();
  const at30 = await extraRefsAsk(db, T1 + EXTRA_TTL_MS);
  assert.ok(Date.now() - t < 100, 'the old set came back at once, not after the slow refresh: ' + (Date.now() - t) + ' ms');
  assert.equal(at30.set, first.set, 'the old set');
  assert.equal(calls.n, 3, 'and the refresh began (one call)');
  const during = await extraRefsAsk(db, T1 + EXTRA_TTL_MS + 1000);
  assert.equal(during.set, first.set, 'while it runs, every request is served the old set and none starts another call');
  assert.equal(calls.n, 3);
  await settle(300);
  const after = await extraRefsAsk(db, T1 + EXTRA_TTL_MS + 2000);
  assert.ok(after.set.has('999'), 'the next request finds the refreshed set');
  assert.equal(calls.n, 3);
  assert.equal(EXTRA_TTL_MS, 30 * MIN);
  assert.equal(EXTRA_UNSETTLED_TTL_MS, 2 * MIN);
});

test('A SET IS SETTLED ONLY WHEN TWO READS AGREE: the first read of a process lives two minutes, the second (the same line, the same deck day, the same size) makes it last half an hour, and a read that differs starts the two minutes again', async () => {
  const { db, calls } = book({ deck: [deckRow('111', '2025-01-01')] });
  await extraRefsAsk(db, T0);
  assert.equal(calls.n, 1);
  await extraRefsAsk(db, T0 + EXTRA_UNSETTLED_TTL_MS - 1);
  assert.equal(calls.n, 1, 'one millisecond before the two minutes: the first set is still the one served, no call');
  await extraRefsAsk(db, T0 + EXTRA_UNSETTLED_TTL_MS);
  await settle(30);
  assert.equal(calls.n, 2, 'at two minutes the next request starts the confirming read (behind the set it is served)');
  // that read agreed with the first (same line, same day, same size): the set now lives half an hour
  await extraRefsAsk(db, T0 + EXTRA_UNSETTLED_TTL_MS + 20 * MIN);
  assert.equal(calls.n, 2, 'twenty minutes later: settled, so no call');
  await extraRefsAsk(db, T0 + EXTRA_UNSETTLED_TTL_MS + EXTRA_TTL_MS);
  await settle(30);
  assert.equal(calls.n, 3, 'at the half hour the refresh is called');
  // a read that finds the deck bigger than the one before it is not settled: it is read again after two minutes
  db._dump('defaulter_snapshots').push(deckRow('222', '2025-01-02'));
  const T2 = T0 + EXTRA_UNSETTLED_TTL_MS + EXTRA_TTL_MS + 1000;
  await extraRefsAsk(db, T2 + EXTRA_TTL_MS);
  await settle(30);
  assert.equal(calls.n, 4, 'the refresh that found one customer more');
  const served = await extraRefsAsk(db, T2 + EXTRA_TTL_MS + EXTRA_UNSETTLED_TTL_MS - 1);
  assert.equal(calls.n, 4, 'a set that differs from the one before it is not settled: it is served for two minutes, not thirty');
  assert.ok(served.set.has('222'));
  await extraRefsAsk(db, T2 + EXTRA_TTL_MS + EXTRA_UNSETTLED_TTL_MS);
  await settle(30);
  assert.equal(calls.n, 5, 'two minutes later it is read again');
  await extraRefsAsk(db, T2 + EXTRA_TTL_MS + EXTRA_UNSETTLED_TTL_MS + 25 * MIN);
  assert.equal(calls.n, 5, 'and that read agreed: settled, half an hour');
});

test('A NEW DECK DAY WITH THE SAME NUMBER OF CUSTOMERS IS NOT SETTLED: the size alone cannot say two reads agree (the evening\'s file arrives and happens to hold as many old customers), so the deck day is compared too', async () => {
  const { db, calls } = book({ deck: [deckRow('111', '2025-01-01', '2026-11-29')] });
  const first = await extraRefsAsk(db, T0);                                       // the newest deck is 29 Nov\'s: one customer
  assert.ok(first.set.has('111') && first.set.size === 1);
  db._dump('defaulter_snapshots').push(deckRow('222', '2025-01-02', '2026-11-30'));   // the next day\'s deck arrives: one customer again (another), the same line, another deck day
  await extraRefsAsk(db, T0 + EXTRA_UNSETTLED_TTL_MS); await settle(30);
  assert.equal(calls.n, 2, 'the second read happened');
  const now = await extraRefsAsk(db, T0 + EXTRA_UNSETTLED_TTL_MS + 1000);
  assert.ok(now.set.has('222') && !now.set.has('111') && now.set.size === 1, 'the same size, a different customer');
  await extraRefsAsk(db, T0 + 2 * EXTRA_UNSETTLED_TTL_MS + 1000); await settle(30);
  assert.equal(calls.n, 3, 'two reads of the same size and the same line but of DIFFERENT deck days do not settle the set: it is read again after two minutes, not thirty');
  await extraRefsAsk(db, T0 + 3 * EXTRA_UNSETTLED_TTL_MS + 2000);
  assert.equal(calls.n, 3, 'and the third read, of the same day as the one before it, did settle it');
});

test('A SET READ UNDER A NEW LINE IS NOT SETTLED UNTIL A SECOND READ AGREES, even when it holds the same customers: the line moved, so the two reads are not the same question', async () => {
  const { db, calls } = book({ deck: [deckRow('222', '2025-01-01')] });                // old under both days\' lines: the same set either side of midnight
  const late = Date.parse('2026-11-30T20:50:00Z');                                      // 23:50 on Nov 30 East Africa time
  await extraRefsAsk(db, late);
  await extraRefsAsk(db, late + 3 * MIN); await settle(30);                              // the second read of Nov 30\'s line agrees: settled
  assert.equal(calls.n, 2);
  await extraRefsAsk(db, late + 20 * MIN); await settle(30);                             // 00:10 on Dec 1: the line moved: the first read under it
  assert.equal(calls.n, 3, 'a new line is read');
  assert.deepEqual(calls.args[2], { p_cutoff: '2025-06-01' });
  await extraRefsAsk(db, late + 20 * MIN + EXTRA_UNSETTLED_TTL_MS - 1000);
  assert.equal(calls.n, 3, 'within two minutes of it: served, no call');
  await extraRefsAsk(db, late + 20 * MIN + EXTRA_UNSETTLED_TTL_MS + 1000); await settle(30);
  assert.equal(calls.n, 4, 'the first read under a new line lives two minutes only (the same customers, but not the same question as the read before it): the next one confirms');
  await extraRefsAsk(db, late + 20 * MIN + EXTRA_UNSETTLED_TTL_MS + 20 * MIN);
  assert.equal(calls.n, 4, 'and that read agreed with it: settled, half an hour');
});

test('A DECK BEING UPLOADED is never cached for half an hour: a part of a new day is served for two minutes, the complete day replaces it, and a deck that is still growing is read again every two minutes until two reads agree', async () => {
  const { db, calls } = book({ deck: [] });
  const old = n => Array.from({ length: n }, (_, i) => 'R' + String(i).padStart(4, '0'));
  const answer = (day, n) => { db.mode.data = { day, cutoff: '2025-05-30', refs: old(n), cases: 0 }; };
  // yesterday's deck, whole: 1000 customers, settled by two reads
  answer('2026-11-29', 1000);
  await extraRefsAsk(db, T0); await extraRefsAsk(db, T0 + 2 * MIN); await settle(30);
  assert.equal((await extraRefsAsk(db, T0 + 3 * MIN)).set.size, 1000);
  const calls0 = calls.n;
  // the day's current file begins to land: after the first slice the newest day holds 200 of 1000
  const T = T0 + 40 * MIN;
  answer('2026-11-30', 200);
  const stale = await extraRefsAsk(db, T);
  assert.equal(stale.set.size, 1000, 'at the half hour the set that was served is yesterday\'s whole one, at once (the refresh runs behind it)');
  await settle(30);
  assert.equal(calls.n, calls0 + 1);
  const part = await extraRefsAsk(db, T + 1000);
  assert.equal(part.set.size, 200, 'the refresh read the part of the deck that had landed');
  // two minutes later the deck is complete: the next request is served the part at once and reads again behind it
  answer('2026-11-30', 1000);
  const again = await extraRefsAsk(db, T + 1000 + EXTRA_UNSETTLED_TTL_MS);
  assert.equal(again.set.size, 200, 'the part was served for two minutes, not thirty: the read is made again');
  await settle(30);
  assert.equal(calls.n, calls0 + 2);
  assert.equal((await extraRefsAsk(db, T + 2000 + EXTRA_UNSETTLED_TTL_MS)).set.size, 1000, 'and the complete day replaces it');
  // that read differed from the part, so it is not settled yet either: it is read once more after two minutes, and agrees
  await extraRefsAsk(db, T + 2000 + 2 * EXTRA_UNSETTLED_TTL_MS);
  await settle(30);
  assert.equal(calls.n, calls0 + 3);
  await extraRefsAsk(db, T + 2000 + 2 * EXTRA_UNSETTLED_TTL_MS + 20 * MIN);
  assert.equal(calls.n, calls0 + 3, 'two reads of the complete day agree: half an hour, no more calls');
  // a deck that is still growing between two reads is not settled by them
  answer('2026-12-01', 300);
  const U = T + 2000 + 2 * EXTRA_UNSETTLED_TTL_MS + 40 * MIN;
  await extraRefsAsk(db, U); await settle(30);
  answer('2026-12-01', 600);
  await extraRefsAsk(db, U + EXTRA_UNSETTLED_TTL_MS); await settle(30);
  answer('2026-12-01', 900);
  await extraRefsAsk(db, U + 2 * EXTRA_UNSETTLED_TTL_MS); await settle(30);
  const n3 = calls.n;
  const grown = await extraRefsAsk(db, U + 2 * EXTRA_UNSETTLED_TTL_MS + 1000);
  assert.equal(grown.set.size, 900);
  assert.equal(calls.n, n3, 'served from memory');
  await extraRefsAsk(db, U + 3 * EXTRA_UNSETTLED_TTL_MS + 1000);
  assert.equal(calls.n, n3 + 1, 'still read every two minutes: 300, 600 and 900 never agreed');
});

test('A CLOCK THAT WENT BACKWARDS is not trusted: the held set is neither fresh nor a stand-in, so it is read again', async () => {
  const { db, calls } = book({ deck: [deckRow('111', '2025-01-01')] });
  await extraRefsAsk(db, T0 + 10 * MIN);
  assert.equal(calls.n, 1);
  const back = await extraRefsAsk(db, T0 + 10 * MIN - 1000);
  assert.equal(calls.n, 2, 'a set built "in the future" is not served as fresh and not as a stand-in');
  assert.ok(back.ok && back.set.has('111'));
});

test('A SET FROM THE FUTURE IS NOT A STAND-IN EITHER: a failing read after the clock went backwards gives the list NO marks, never a set whose age is negative (a second read: the test above saw only the read count)', async () => {
  const { db } = book({ deck: [deckRow('111', '2025-01-01')] });
  const ahead = await extraRefsAsk(db, T0 + 10 * MIN);
  assert.ok(ahead.ok && ahead.set.has('111'), 'a good set was built by a request whose clock is ten minutes ahead');
  db.mode.fail = true;
  let got;
  await warned(async () => { got = await extraRefsAsk(db, T0); });
  assert.deepEqual(got, { set: null, ok: false }, 'the read failed and the held set is from the future: it does not stand in');
});

/* "THE FUNCTION IS NOT INSTALLED" IS RECOGNISED IN EVERY FORM IT ARRIVES IN (a second read, 30 Nov: three of the four alternatives of the words were pinned by nothing, and the codes were read only
   when there was no message, so Postgres's own 42883 relayed by PostgREST, whose message carries a signature with spaces in it, counted as an ordinary failure). */
const MISSING_FORMS = [
  ['PostgREST: not in its schema cache (the words)', { code: 'PGRST202', message: 'Could not find the function public.extra_followup_refs(p_cutoff) in the schema cache' }],
  ['PostgREST wrapped by something that lost the code: the words alone', { message: 'Could not find the function public.extra_followup_refs(p_cutoff) in the schema cache' }],
  ['PostgREST: the code alone, the words another version\'s', { code: 'PGRST202', message: 'worded some other way in some other version' }],
  ['Postgres relayed by PostgREST: code 42883 and a signature with spaces in it', { code: '42883', message: 'function public.extra_followup_refs(p_cutoff => date) does not exist' }],
  ['Postgres: the code alone', { code: '42883', message: 'worded some other way' }],
  ['Postgres: the words alone, a signature with no spaces', { message: 'function extra_followup_refs(date) does not exist' }],
  ['a bare string that says it', 'function extra_followup_refs(date) does not exist'],
];
const NOT_MISSING_FORMS = [
  ['a statement timeout', { code: '57014', message: 'canceling statement due to statement timeout' }],
  ['a missing TABLE is another fault', { code: '42P01', message: 'relation "public.defaulter_snapshots" does not exist' }],
  ['a missing COLUMN is another fault', { code: '42703', message: 'column "chronic_date" does not exist' }],
  ['a refused privilege', { code: '42501', message: 'permission denied for function extra_followup_refs' }],
  ['an expired token', { code: 'PGRST301', message: 'JWT expired' }],
  ['a network failure', { message: 'fetch failed' }],
  ['a bare string with neither', 'ECONNRESET'],
];
test('A MISSING FUNCTION IS RECOGNISED IN EVERY FORM: an empty set that says so, not asked again for five minutes, and nothing said to the log', async () => {
  for (const [what, err] of MISSING_FORMS) {
    const { db, calls } = book({ deck: [deckRow('111', '2025-01-01')] });
    if (typeof err === 'string') db.rpc = () => Promise.reject(err);
    else { db.mode.fail = true; db.mode.error = err; }
    let got;
    const log = await warned(async () => { got = await extraRefsAsk(db, T0); });
    assert.equal(got.ok, true, what);
    assert.equal(got.missing, true, what + ': said as missing');
    assert.equal(got.set.size, 0, what + ': no 18 anywhere');
    assert.deepEqual(log, [], what + ': a function that is not installed is not a fault to log');
    if (typeof err !== 'string') {
      const n = calls.n;
      const again = await extraRefsAsk(db, T0 + 4 * MIN);
      assert.equal(again.missing, true, what + ': still missing four minutes later');
      assert.equal(calls.n, n, what + ': not asked again inside five minutes');
    }
  }
});
test('A FAILURE THAT IS NOT A MISSING FUNCTION IS A FAILURE: the list gets no marks, the log says why, and the function is left alone for a minute', async () => {
  for (const [what, err] of NOT_MISSING_FORMS) {
    const { db } = book({ deck: [deckRow('111', '2025-01-01')] });
    if (typeof err === 'string') db.rpc = () => Promise.reject(err);
    else { db.mode.fail = true; db.mode.error = err; }
    let got;
    const log = await warned(async () => { got = await extraRefsAsk(db, T0); });
    assert.deepEqual(got, { set: null, ok: false }, what);
    assert.equal(log.length, 1, what + ': said once');
    assert.match(log[0], /^\[extra\] /, what);
  }
});

test('a thousand requests at once are ONE call (the call in flight is shared), and a late joiner after it ends calls nothing', async () => {
  const { db, calls } = book({ deck: [deckRow('111', '2025-01-01'), deckRow('222', '2025-01-02')] });
  db.mode.delay = 30;
  const got = await Promise.all(Array.from({ length: 1000 }, () => extraRefsAsk(db, T0)));
  assert.equal(calls.n, 1, 'one call for a thousand requests: ' + calls.n);
  assert.ok(got.every(g => g.ok && g.set === got[0].set), 'every one of them has the same set');
  assert.equal((await extraRefsAsk(db, T0 + 10)).set, got[0].set);
  assert.equal(calls.n, 1);
});

test('a failed call answers { set: null, ok: false }, says why ONCE in the log, and the function is not asked again for a minute', async () => {
  const { db, calls } = book({ deck: [deckRow('111', '2025-01-01')] });
  db.mode.fail = true;
  let first;
  const log = await warned(async () => { first = await extraRefsAsk(db, T0); });
  assert.deepEqual(first, { set: null, ok: false });
  assert.equal(log.length, 1, 'one line in the server log');
  assert.match(log[0], /^\[extra\] /);
  assert.match(log[0], /statement timeout/, 'with the database\'s own words');
  const n = calls.n;
  assert.ok(n >= 1);
  const again = await extraRefsAsk(db, T0 + EXTRA_PAUSE_MS - 1);
  assert.deepEqual(again, { set: null, ok: false });
  assert.equal(calls.n, n, 'inside the minute nothing is asked and nothing is said');
  db.mode.fail = false;
  const later = await extraRefsAsk(db, T0 + EXTRA_PAUSE_MS);
  assert.equal(later.ok, true, 'after the minute it is asked again, and answers');
  assert.ok(later.set.has('111'));
  assert.equal(EXTRA_PAUSE_MS, MIN);
});

test('A FAILURE VALUE THAT CANNOT BE TURNED INTO WORDS (an object with no prototype, a toString that throws, a message getter that throws) is an ordinary failure: { set: null, ok: false }, ONE call inside the minute, no promise left rejected (the module says it never fails a list)', async () => {
  const weird = () => [Object.create(null), { toString: 1 }, { get message() { throw new Error('no words'); } }, { message: Object.create(null) }];
  const unhandled = [];
  const onUnhandled = e => unhandled.push(e);
  process.on('unhandledRejection', onUnhandled);
  try {
    for (const mode of ['returned', 'thrown']) {
      for (const value of weird()) {
        const { db, calls } = book({ deck: [deckRow('111', '2025-01-01')] });
        if (mode === 'returned') { db.mode.fail = true; db.mode.error = value; }
        else db.rpc = () => { calls.n++; return Promise.reject(value); };
        const label = mode + ' ' + Object.prototype.toString.call(value);
        const lines = await warned(async () => {
          assert.deepEqual(await extraRefsAsk(db, T0), { set: null, ok: false }, label);
          assert.deepEqual(await extraRefsAsk(db, T0 + 1000), { set: null, ok: false }, label + ' (inside the minute)');
        });
        assert.equal(calls.n, 1, label + ': the pause holds, one call');
        assert.equal(lines.length, 1, label + ': said once in the log');
      }
    }
    await settle(30);
    assert.deepEqual(unhandled, [], 'no promise was left rejected');
  } finally { process.off('unhandledRejection', onUnhandled); }
});

test('the last good set stands in while it is under three hours old, and not after', async () => {
  const { db } = book({ deck: [deckRow('111', '2025-01-01'), deckRow('222', '2025-01-02')] });
  const good = await extraRefsAsk(db, T0);
  db.mode.fail = true;
  await warned(async () => {
    const at = await extraRefsAsk(db, T0 + EXTRA_TTL_MS + 5 * MIN);
    assert.equal(at.ok, true, 'a refresh that fails does not take the old set away');
    assert.equal(at.set, good.set);
    await settle(20);
  });
  await warned(async () => {
    const stand = await extraRefsAsk(db, T0 + EXTRA_STALE_OK_MS - 1);
    assert.equal(stand.set, good.set, 'one millisecond before three hours: the old set still stands in');
    await settle(20);                                                                // the refresh that request started fails and is forgotten
    const gone = await extraRefsAsk(db, T0 + EXTRA_STALE_OK_MS + EXTRA_PAUSE_MS);
    assert.deepEqual(gone, { set: null, ok: false }, 'past three hours it is no longer trusted: an older set is not offered');
  });
  assert.equal(EXTRA_STALE_OK_MS, 3 * 60 * MIN);
});

test('WHERE THE FUNCTION IS NOT INSTALLED (db/RUN-ME-096 not run) the answer is an EMPTY set, said as missing, asked again after five minutes, and the file, once run, takes effect then', async () => {
  const { db, calls } = book({ deck: [deckRow('111', '2025-01-01')], rpc: false });
  const log = await warned(async () => {
    const a = await extraRefsAsk(db, T0);
    assert.equal(a.ok, true, 'a missing function is not a failure of the list');
    assert.equal(a.missing, true);
    assert.equal(a.set.size, 0, 'nobody is marked: a mark on only some customers would read as "the others are not in Extra followup"');
  });
  assert.equal(log.length, 0, 'and nothing is said to the log: the Write-off tab names the file');
  assert.equal(calls.n, 1);
  const warm = await extraRefsAsk(db, T0 + EXTRA_MISSING_TTL_MS - 1);
  assert.equal(warm.missing, true);
  assert.equal(calls.n, 1, 'not asked again inside the five minutes');
  // the owner runs the file: the function now exists
  const real = db.rpc;
  const installed = fakeDb({ defaulter_snapshots: [deckRow('111', '2025-01-01')] }, { rpc: EXTRA_FOLLOWUP_RPC });
  db.rpc = (name, args) => { if (name === EXTRA_FN) { calls.n++; return installed.rpc(name, args); } return real(name, args); };
  const at5 = await extraRefsAsk(db, T0 + EXTRA_MISSING_TTL_MS);
  assert.equal(at5.missing, true, 'at five minutes the empty set is served at once and the refresh is called behind it');
  await settle(30);
  const next = await extraRefsAsk(db, T0 + EXTRA_MISSING_TTL_MS + 1000);
  assert.ok(!next.missing && next.set.has('111'), 'the next request finds the set: the file takes effect within minutes, with no restart');
  assert.equal(EXTRA_MISSING_TTL_MS, 5 * MIN);
});

test('a missing TABLE, a refused call and a damaged answer are FAILURES (the set could not be had), never "the function is missing"', async () => {
  for (const [what, setup] of [
    ['a missing table', db => { db.mode.fail = true; db.mode.error = { code: 'PGRST205', message: "Could not find the table 'public.defaulter_snapshots' in the schema cache" }; }],
    ['a permission error', db => { db.mode.fail = true; db.mode.error = { code: '42501', message: 'permission denied for function extra_followup_refs' }; }],
    ['an answer with no refs', db => { db.mode.data = { day: '2026-11-30' }; }],
    ['an answer that is not an object', db => { db.mode.data = 'nope'; }],
    ['an empty answer', db => { db.mode.data = null; }],
  ]) {
    const { db } = book({ deck: [deckRow('111', '2025-01-01')] });
    setup(db);
    let got;
    await warned(async () => { got = await extraRefsAsk(db, T0); });
    assert.deepEqual(got, { set: null, ok: false }, what + ': the set could not be had');
    assert.ok(!got.missing, what + ' is not "missing"');
  }
});

test('AT MIDNIGHT THE LINE MOVES: a set built under yesterday\'s line is served at once (it is under three hours old) and the refresh is called with TODAY\'s line, even inside the half hour a set is otherwise fresh', async () => {
  const { db, calls } = book({ deck: [deckRow('111', '2025-05-31')] });                 // old by Dec 1's line (2025-06-01), not by Nov 30's (2025-05-30)
  const late = Date.parse('2026-11-30T20:50:00Z');                                       // 23:50 on Nov 30 East Africa time
  const a = await extraRefsAsk(db, late);
  assert.deepEqual(calls.args[0], { p_cutoff: '2025-05-30' });
  assert.equal(a.set.has('111'), false, 'not old under Nov 30\'s line');
  // A set is SETTLED only when a second read agrees with the first (the settled rule): make it so BEFORE the clock crosses midnight, so that by AGE the set is fresh at 00:05 and ONLY the line can say it is not
  const again = late + 3 * MIN;                                                          // 23:53: past the unsettled two minutes, so the refresh is read (and agrees: the same line, the same deck day, the same size)
  await extraRefsAsk(db, again); await settle(30);
  assert.equal(calls.n, 2, 'the second read settles it');
  const held = await extraRefsAsk(db, again + 1000);
  assert.equal(calls.n, 2, 'and it is fresh now: no call');
  const after = late + 15 * MIN;                                                         // 00:05 on Dec 1: twelve minutes after the settled read, so by AGE the set is still fresh: only the line says it is not
  const b = await extraRefsAsk(db, after);
  assert.equal(b.set, held.set, 'served at once from yesterday\'s line: the lesser lie');
  assert.equal(calls.n, 3, 'and the refresh began');
  assert.deepEqual(calls.args[2], { p_cutoff: '2025-06-01' }, 'with the new day\'s line');
  await settle(30);
  const c = await extraRefsAsk(db, after + 1000);
  assert.ok(c.set.has('111'), 'the next request finds the set under the new line');
});

test('extraSetWithin WAITS AT MOST THE BUDGET: past it the held set stands in, else the answer is late; the call goes on and fills the cache for the next', async () => {
  const { db, calls } = book({ deck: [deckRow('111', '2025-01-01')] });
  db.mode.delay = 400;
  const t = Date.now();
  const late = await extraSetWithin(extraRefsAsk(db, T0), db, T0, 60);
  assert.ok(Date.now() - t < 300, 'it did not wait for the slow call: ' + (Date.now() - t) + ' ms');
  assert.deepEqual(late, { set: null, ok: false, late: true });
  await settle(450);
  const next = await extraSetWithin(extraRefsAsk(db, T0 + 1000), db, T0 + 1000, 60);
  assert.equal(next.ok, true);
  assert.ok(next.set.has('111'), 'the call went on into the cache');
  assert.equal(calls.n, 1, 'one call in all');
  // with a held set under three hours old a late refresh is not a late answer: the held set stands in
  db.mode.delay = 400;
  const standing = await extraSetWithin(new Promise(() => {}), db, T0 + EXTRA_TTL_MS, 30);       // an ask that never answers
  assert.equal(standing.ok, true);
  assert.ok(standing.set.has('111'), 'the held set stands in for an ask that did not come back in time');
});

test('markExtraInPlace marks the rows whose REF is in the set (trimmed, capitals), touches nothing else, and says how many', () => {
  const set = new Set(['AB12', 'CD34']);
  const rows = [{ ref: ' ab12 ', n: 1 }, { ref: 'EF56', n: 2 }, { ref: 'cd34', n: 3 }, null, 7, { n: 4 }];
  assert.equal(markExtraInPlace(rows, set), 2);
  assert.equal(rows[0].x18, 1);
  assert.equal(rows[2].x18, 1);
  assert.equal(rows[1].x18, undefined);
  assert.equal(rows[5].x18, undefined, 'a row with no REF is nobody');
  assert.equal(markExtraInPlace(rows, null), 0);
  assert.equal(markExtraInPlace('nope', set), 0);
});

test('extraMarkedCopy leaves what it was given alone: a marked row is a copy, every other row is the very object it was, and a list with nothing to mark is returned as it is', () => {
  const set = new Set(['AB12']);
  const a = { ref: 'AB12', n: 1 }, b = { ref: 'CD34', n: 2 };
  const rows = [a, b];
  const out = extraMarkedCopy(rows, set);
  assert.notEqual(out, rows);
  assert.deepEqual(out[0], { ref: 'AB12', n: 1, x18: 1 });
  assert.equal(a.x18, undefined, 'the row that was passed is untouched (an answer held in a cache is served to other people)');
  assert.equal(out[1], b, 'the unmarked row is the same object');
  assert.equal(extraMarkedCopy(rows, new Set(['ZZ'])), rows, 'nothing to mark: the very list');
  assert.equal(extraMarkedCopy(rows, new Set()), rows, 'an empty set: the very list');
  assert.equal(extraMarkedCopy(rows, null), rows);
  assert.equal(extraMarkedCopy('nope', set), 'nope');
});

test('ONE DATABASE CLIENT IS ONE WORLD: two books never share a set, a pause or a missing function', async () => {
  const one = book({ deck: [deckRow('111', '2025-01-01')] });
  const two = book({ deck: [deckRow('222', '2025-01-01')] });
  const [a, b] = await Promise.all([extraRefsAsk(one.db, T0), extraRefsAsk(two.db, T0)]);
  assert.ok(a.set.has('111') && !a.set.has('222'));
  assert.ok(b.set.has('222') && !b.set.has('111'));
  assert.equal(one.calls.n, 1);
  assert.equal(two.calls.n, 1);
});

test('A CLOCK THAT IS NOT A TIME can never fail a list: the ask answers "could not be had" at once, with no call and no throw, and the wait for it never throws either (todayKey throws a RangeError on it)', async () => {
  // The ask is made SYNCHRONOUSLY at the top of a phone list (call-core.js list() and find()) and of every portal screen that carries the mark: a throw there is a failed list.
  // A real request always carries Date.now(); this is the same promise the module makes everywhere else ("nothing here is ever allowed to fail a list").
  for (const bad of [NaN, Infinity, -Infinity, 8.64e15 + 1, 'not a time', {}, '1700000000000']) {
    const { db, calls } = book({ deck: [deckRow('AB12', '2025-01-01')] });
    let ask;
    assert.doesNotThrow(() => { ask = extraRefsAsk(db, bad); }, 'the ask itself does not throw for ' + String(bad));
    assert.deepEqual(await ask, { set: null, ok: false }, 'a clock that is not a time: the set could not be had, said as such');
    assert.equal(calls.n, 0, 'and no call is made with a line nobody could work out');
    const w = await extraSetWithin(ask, db, bad, 20);
    assert.equal(w.ok, false);
    assert.equal(w.set, null);
  }
  // nothing is left behind by it: the same book answers on a real clock afterwards, and so does a clock that is merely absent (todayKey defaults to now, as it always did)
  const { db, calls } = book({ deck: [deckRow('AB12', '2025-01-01')] });
  await extraRefsAsk(db, NaN);
  const good = await extraRefsAsk(db, T0);
  assert.ok(good.ok && good.set.has('AB12'), 'a good clock after a bad one still reads the set');
  assert.equal(calls.n, 1);
  const lone = book({ deck: [deckRow('CD34', '2020-01-01')] });
  const noClock = await extraRefsAsk(lone.db, undefined);
  assert.ok(noClock.ok && noClock.set.has('CD34'), 'no clock given at all reads with the real one, exactly as before (only a value that cannot be turned into a day is refused)');
  assert.equal(lone.calls.n, 1);
});

test('THE MODULE: nothing at load, the function and its file are named in one place, and it imports nothing of the Write-off module (the call app must not load it)', () => {
  const src = fs.readFileSync(new URL('../api/_lib/extra-marks.js', import.meta.url), 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const imports = [...code.matchAll(/^import .* from '([^']+)';/gm)].map(m => m[1]).sort();
  assert.deepEqual(imports, ['./notice-marks.js', './old-line.js', './supabase.js', './time.js'], 'four small modules and nothing of the Write-off module');
  assert.equal(EXTRA_FN, 'extra_followup_refs');
  assert.equal(EXTRA_FILE, 'db/RUN-ME-096-extra-followup-refs.sql');
  assert.ok(fs.existsSync(new URL('../' + EXTRA_FILE, import.meta.url)), 'the file the screens name exists');
  assert.ok(!/^\s*(await |[a-zA-Z_$][\w$]*\(.*\);\s*$)/m.test(code.split('\n').filter(l => /^\S/.test(l) && !/^(import|export|const|function|async function|\}|\/\/)/.test(l)).join('\n')), 'no statement at the top level of the module');
});
