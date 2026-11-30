/* THE DEMAND-NOTICE MARK'S SET (api/_lib/notice-marks.js; handbook Part 173).

     "A ref no in defaults and has a demand notice, always have it labelled with a small cycle and a small letter d inside" -- the owner, 29 Nov 2026

   What is held here is what keeps the mark from costing the two paths that never slow down anything: ONE small read for the whole process, kept five minutes, shared by
   every request that comes while it runs, never repeated on a failure for a minute, never allowed to fail or hold up a list. Each rule has a test; each test was seen to
   fail with its rule taken out (the run of deliberate breaks is in the pull request). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakeDb, setPageCap } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const M = await import('../api/_lib/notice-marks.js');
const { STALE_OK_MS } = await import('../api/_lib/supabase.js');
const { noticeKey, noticeRefsAsk, noticeSetWithin, markInPlace, markedCopy, NOTICE_TTL_MS, NOTICE_PAUSE_MS } = M;

const T0 = Date.parse('2026-11-29T09:00:00Z');
const MIN = 60 * 1000;
const settle = ms => new Promise(r => setTimeout(r, ms));
const notices = refs => refs.map((ref, i) => ({ id: 'n' + i, ref, team: 'ALPHA', full_name: 'C ' + i, notice_date: '2026-11-01' }));

/** A fake book whose reads of one table are counted (every `from(name)` is one page of one read) and whose reads of demand_notices can be made to fail or to come late. */
function book(refs, opts = {}) {
  const db = fakeDb({ demand_notices: notices(refs) }, opts.db || {});
  const reads = { n: 0, other: 0 };
  const real = db.from.bind(db);
  db.mode = { fail: false, delay: 0 };
  db.from = name => {
    if (name !== 'demand_notices') { reads.other++; return real(name); }
    reads.n++;
    const q = real(name);
    if (db.mode.fail) q.rejectWith = db.mode.error || { code: '57014', message: 'canceling statement due to statement timeout' };
    if (db.mode.delay) { const then = q.then.bind(q); q.then = (res, rej) => new Promise(r => setTimeout(r, db.mode.delay)).then(() => then(res, rej)); }
    return q;
  };
  return { db, reads };
}
/** Capture what the module says to the server's log, then give console.warn back. */
async function warned(fn) {
  const real = console.warn, lines = [];
  console.warn = (...a) => lines.push(a.join(' '));
  try { await fn(); } finally { console.warn = real; }
  return lines;
}

test('a REF is compared trimmed and in upper case, and nothing else about it', () => {
  assert.equal(noticeKey('  4231948032 '), '4231948032');
  assert.equal(noticeKey('ab12'), 'AB12');
  assert.equal(noticeKey(null), '');
  assert.equal(noticeKey(undefined), '');
  assert.equal(noticeKey(42), '42');
  assert.notEqual(noticeKey('4231948032'), noticeKey('04231948032'), 'a leading zero is a different REF: nothing is guessed');
});

test('the set is every REF in demand_notices, blanks left out, and a warm set is served with no read at all', async () => {
  const { db, reads } = book(['111', ' 222 ', '333', '', null, '111']);
  const a = await noticeRefsAsk(db, T0);
  assert.equal(a.ok, true);
  assert.deepEqual([...a.set].sort(), ['111', '222', '333'], 'trimmed, de-duplicated, blanks out');
  assert.equal(reads.n, 1, 'one read');
  const b = await noticeRefsAsk(db, T0 + 1000);
  assert.equal(b.set, a.set, 'the very same set');
  assert.equal(reads.n, 1, 'and no second read');
  assert.equal(reads.other, 0, 'no other table was asked');
});

test('the set is FRESH for five minutes; at five the old set is served AT ONCE and the refresh is read behind it, so nobody waits for it', async () => {
  const { db, reads } = book(['111']);
  const first = await noticeRefsAsk(db, T0);
  await noticeRefsAsk(db, T0 + NOTICE_TTL_MS - 1);
  assert.equal(reads.n, 1, 'one millisecond before the five minutes: still the same set, no read');
  db.mode.delay = 150;
  db._dump('demand_notices').push({ id: 'new', ref: '999', team: 'ALPHA' });                  // a notice made meanwhile
  const t = Date.now();
  const at5 = await noticeRefsAsk(db, T0 + NOTICE_TTL_MS);
  assert.ok(Date.now() - t < 100, 'the old set came back at once, not after the slow refresh: ' + (Date.now() - t) + ' ms');
  assert.equal(at5.set, first.set, 'the old set');
  assert.equal(at5.ok, true);
  assert.equal(reads.n, 2, 'and the refresh began (one read)');
  const during = await noticeRefsAsk(db, T0 + NOTICE_TTL_MS + 1000);
  assert.equal(during.set, first.set, 'while it runs, every request is served the old set and none starts another read');
  assert.equal(reads.n, 2);
  await settle(300);
  const after = await noticeRefsAsk(db, T0 + NOTICE_TTL_MS + 2000);
  assert.ok(after.set.has('999'), 'the next request finds the refreshed set');
  assert.equal(reads.n, 2);
  assert.equal(NOTICE_TTL_MS, 5 * MIN);
});

test('a thousand requests at once are ONE read (the read in flight is shared), and a late joiner after it ends reads nothing', async () => {
  const { db, reads } = book(['111', '222']);
  db.mode.delay = 30;
  const asks = Array.from({ length: 1000 }, () => noticeRefsAsk(db, T0));
  const got = await Promise.all(asks);
  assert.equal(reads.n, 1, 'one read for a thousand requests: ' + reads.n);
  assert.ok(got.every(g => g.ok && g.set === got[0].set), 'every one of them has the same set');
  assert.equal((await noticeRefsAsk(db, T0 + 10)).set, got[0].set);
  assert.equal(reads.n, 1);
});

test('a book of more than a thousand notices is read in pages and none is lost', async () => {
  const refs = Array.from({ length: 2500 }, (_, i) => 'R' + String(i).padStart(5, '0'));
  const { db, reads } = book(refs);
  setPageCap(1000);                                   // what PostgREST hands back in one request: a thousand rows
  try {
    const a = await noticeRefsAsk(db, T0);
    assert.equal(a.set.size, 2500, 'every notice is in the set');
    assert.equal(reads.n, 3, 'a thousand, a thousand and five hundred: three pages, not one per notice');
    assert.ok(a.set.has('R02499') && a.set.has('R00000'));
  } finally { setPageCap(100000); }
});

test('a failed read answers { set: null, ok: false }, says why ONCE in the log, and the table is not asked again for a minute', async () => {
  const { db, reads } = book(['111']);
  db.mode.fail = true;
  let first;
  const log = await warned(async () => { first = await noticeRefsAsk(db, T0); });
  assert.deepEqual(first, { set: null, ok: false });
  assert.equal(log.length, 1, 'one line in the server log');
  assert.match(log[0], /^\[notices\] /);
  assert.match(log[0], /statement timeout/, 'with the database\'s own words');
  const reads1 = reads.n;
  assert.ok(reads1 >= 1);
  const again = await noticeRefsAsk(db, T0 + NOTICE_PAUSE_MS - 1);
  assert.deepEqual(again, { set: null, ok: false });
  assert.equal(reads.n, reads1, 'inside the minute nothing is asked and nothing is said');
  db.mode.fail = false;
  const later = await noticeRefsAsk(db, T0 + NOTICE_PAUSE_MS);
  assert.equal(later.ok, true, 'after the minute it is asked again, and answers');
  assert.ok(later.set.has('111'));
  assert.equal(NOTICE_PAUSE_MS, MIN);
});

test('A FAILURE VALUE THAT CANNOT BE TURNED INTO WORDS (an object with no prototype, a toString that throws, a message getter that throws) is an ordinary failure: { set: null, ok: false }, ONE read inside the minute, no promise left rejected (the 18\'s set has the same guard)', async () => {
  const weird = () => [Object.create(null), { toString: 1 }, { get message() { throw new Error('no words'); } }, { message: Object.create(null) }];
  const unhandled = [];
  const onUnhandled = e => unhandled.push(e);
  process.on('unhandledRejection', onUnhandled);
  try {
    for (const value of weird()) {
      const { db, reads } = book(['111']);
      db.mode.fail = true; db.mode.error = value;
      const label = Object.prototype.toString.call(value);
      const lines = await warned(async () => {
        assert.deepEqual(await noticeRefsAsk(db, T0), { set: null, ok: false }, label);
        assert.deepEqual(await noticeRefsAsk(db, T0 + 1000), { set: null, ok: false }, label + ' (inside the minute)');
      });
      assert.equal(lines.length, 1, label + ': said once in the log');
      const n = reads.n;
      await noticeRefsAsk(db, T0 + 2000);
      assert.equal(reads.n, n, label + ': the pause holds');
    }
    await settle(30);
    assert.deepEqual(unhandled, [], 'no promise was left rejected');
  } finally { process.off('unhandledRejection', onUnhandled); }
});

test('the last good set stands in while it is under ten minutes old, and not after', async () => {
  const { db } = book(['111', '222']);
  const good = await noticeRefsAsk(db, T0);
  db.mode.fail = true;
  await warned(async () => {
    const at6 = await noticeRefsAsk(db, T0 + 6 * MIN);          // past the five minutes, failing behind: the held set is served at once
    assert.equal(at6.ok, true);
    assert.equal(at6.set, good.set, 'the same set, however old it is');
    await settle(1700);                                          // the refresh retries (runQuery's two waits), then gives up and the minute of pause begins
    const during = await noticeRefsAsk(db, T0 + 6 * MIN + 10 * 1000);
    assert.equal(during.set, good.set, 'inside the minute of pause: the same answer, nothing read');
    const at11 = await noticeRefsAsk(db, T0 + STALE_OK_MS + 1 * MIN);   // older than ten minutes: no longer trusted
    assert.deepEqual(at11, { set: null, ok: false });
  });
  assert.equal(STALE_OK_MS, 10 * MIN);
});

test('a failure that comes at once leaves no settled promise behind: the next ask after the pause really reads', async () => {
  const { db, reads } = book(['111']);
  db.mode.fail = true;
  await warned(async () => { await noticeRefsAsk(db, T0); });
  const afterFail = reads.n;
  db.mode.fail = false;
  const a = await noticeRefsAsk(db, T0 + 2 * MIN);
  assert.equal(a.ok, true);
  assert.ok(reads.n > afterFail, 'a new read was made, not the settled failure joined');
});

test('a book with no demand_notices table has no notices: an empty set, not a failure', async () => {
  const { db } = book([], { db: { missingTables: ['demand_notices'] } });
  const log = await warned(async () => {
    const a = await noticeRefsAsk(db, T0);
    assert.equal(a.ok, true);
    assert.equal(a.set.size, 0);
  });
  assert.deepEqual(log, [], 'and nothing is said: it is not a fault');
});

test('the wait is bounded: a read slower than the budget gives { ok: false, late: true } at the budget, and goes on to fill the cache', async () => {
  const { db, reads } = book(['111']);
  db.mode.delay = 120;
  const ask = noticeRefsAsk(db, T0);
  const t = Date.now();
  const got = await noticeSetWithin(ask, db, T0, 25);
  const waited = Date.now() - t;
  assert.deepEqual(got, { set: null, ok: false, late: true });
  assert.ok(waited < 100, 'the caller waited about the budget, not the read: ' + waited + ' ms');
  const done = await ask;
  assert.equal(done.ok, true, 'the read was not cancelled');
  const next = await noticeSetWithin(noticeRefsAsk(db, T0 + 1000), db, T0 + 1000, 25);
  assert.equal(next.ok, true, 'and the next request finds it warm');
  assert.ok(next.set.has('111'));
  assert.equal(reads.n, 1, 'one read in all');
});

test('a late read with a good set held stands the held set in (under ten minutes), and says ok', async () => {
  const { db } = book(['111']);
  const good = await noticeRefsAsk(db, T0);
  db.mode.delay = 120;
  const at = T0 + 6 * MIN;
  const got = await noticeSetWithin(noticeRefsAsk(db, at), db, at, 20);
  assert.equal(got.ok, true);
  assert.equal(got.set, good.set);
  const old = T0 + 11 * MIN;
  const none = await noticeSetWithin(noticeRefsAsk(db, old), db, old, 20);
  assert.equal(none.ok, false, 'a held set older than ten minutes is not trusted');
  await new Promise(r => setTimeout(r, 200));        // let the slow reads finish before the next test
});

test('a read that answers inside the budget is waited for and the timer is not left running', async () => {
  const { db } = book(['111']);
  const got = await noticeSetWithin(noticeRefsAsk(db, T0), db, T0, 5000);
  assert.equal(got.ok, true);
  // a 5-second timer left behind would hold this very process open: the test run ending on time is the proof, and the module clears it in a finally
  const src = fs.readFileSync(new URL('../api/_lib/notice-marks.js', import.meta.url), 'utf8');
  assert.match(src, /finally \{ clearTimeout\(timer\); \}/);
});

test('markInPlace marks exactly the rows whose REF is in the set, trimmed and in any case, and counts them', () => {
  const set = new Set(['111', 'AB12']);
  const rows = [{ ref: '111' }, { ref: ' 111 ' }, { ref: 'ab12' }, { ref: '999' }, { ref: null }, {}, null, 'x'];
  const n = markInPlace(rows, set);
  assert.equal(n, 3);
  assert.deepEqual(rows.slice(0, 6).map(r => r.dn || 0), [1, 1, 1, 0, 0, 0]);
  assert.equal(markInPlace(rows, null), 0, 'no set: nothing');
  assert.equal(markInPlace(null, set), 0, 'no rows: nothing, and no throw');
});

test('markedCopy copies only what it marks, returns the same list when there is nothing to mark, and never touches what it was given', () => {
  const set = new Set(['111']);
  const a = { ref: '111', v: 1 }, b = { ref: '222', v: 2 };
  const rows = [a, b];
  const out = markedCopy(rows, set);
  assert.notEqual(out, rows);
  assert.equal(out[0].dn, 1);
  assert.equal(out[0].v, 1);
  assert.notEqual(out[0], a, 'a marked row is a copy');
  assert.equal(out[1], b, 'an unmarked row is the very object');
  assert.equal(a.dn, undefined, 'the original was not touched');
  assert.equal(markedCopy([b], set)[0], b);
  const none = [b];
  assert.equal(markedCopy(none, set), none, 'nothing to mark: the same list');
  assert.equal(markedCopy(rows, new Set()), rows, 'an empty set: the same list');
  assert.equal(markedCopy(rows, null), rows);
  assert.equal(markedCopy(undefined, set), undefined);
});

test('the module does nothing when it is loaded, reads only demand_notices and only its REF column, and /api/upload never calls it', () => {
  const src = fs.readFileSync(new URL('../api/_lib/notice-marks.js', import.meta.url), 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const imports = [...code.matchAll(/^import .* from '([^']+)'/gm)].map(m => m[1]);
  assert.deepEqual(imports, ['./supabase.js'], 'it imports nothing but the database helpers');
  assert.deepEqual([...code.matchAll(/\.from\('([a-z_]+)'\)/g)].map(m => m[1]), ['demand_notices'], 'one table');
  assert.ok(/select\('ref'\)/.test(code) && !/select\('\*'\)/.test(code), 'one column');
  // top level: only declarations (const, function, export, import) -- no call is made when the module is loaded
  const topLevel = code.split('\n').filter(l => /^\S/.test(l) && !/^(import |export |const |function |async function |\}|\)|\/\/)/.test(l));
  assert.deepEqual(topLevel.filter(l => !/^\s*$/.test(l)), [], 'nothing at the top level but declarations: ' + topLevel.join(' | '));
  const upload = fs.readFileSync(new URL('../api/upload.js', import.meta.url), 'utf8');
  assert.ok(!/notice-marks|noticeRefsAsk|noticeSetWithin|markInPlace|markedCopy/.test(upload), '/api/upload names none of it');
});
