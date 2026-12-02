/* THE SETTINGS MEMO IS HELD IN FLIGHT (handbook Part 195). `readSettings` memoises every setting for twenty seconds; the first form of the
   lawyer's own reading made a wave of asks for one setting go to the database once each, side by side, and the one-team dashboard went
   from 41 trips to 42. The read is shared while it is on its way, as the teams' and the codes' reads are. What that must NEVER do:
     - let a write that comes in WHILE the read is on its way be undone by the read's older answer (the next reader must ask again);
     - remember a read that failed;
     - make the "fresh" read of one setting (advance months, Part 135) fail or wait on the memo's read.
   The database here answers a read when it is asked, and delivers the answer when the test says so (a gate), so that a write can be made
   in between. A break run found these three untested (2 Dec 2026): each is red when the guard it names is taken out. */
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { fakeDb } = await import('./fake-db.mjs');
const { readSettings, settingFresh_, noteSettingsWritten } = await import('../api/_lib/portal-core.js');

const tick = (ms = 15) => new Promise(r => setTimeout(r, ms));
/** A database whose FIRST read of `settings` answers at once with the rows as they are NOW and delivers the answer when `gate` opens;
    every read after the first is plain. `failFirst` reads of `settings` are refused instead (a failed read makes two attempts). */
function gated(rows, { gate = Promise.resolve(), failFirst = 0 } = {}) {
  const db = fakeDb({ settings: rows });
  const from0 = db.from.bind(db);
  db.asked = 0;
  db.from = name => {
    const q = from0(name);
    if (name !== 'settings') return q;
    const n = ++db.asked;
    const exec = q.then.bind(q);
    if (n <= failFirst) q.then = (res, rej) => Promise.reject(Object.assign(new Error('the database refused'), { code: 'XX000' })).then(res, rej);
    else if (n === 1) q.then = (res, rej) => { const snap = new Promise((ok, no) => exec(ok, no)); return gate.then(() => snap).then(res, rej); };
    return q;
  };
  return db;
}

test('TWO ASKS SIDE BY SIDE ARE ONE READ, and both are given the same answer', async () => {
  const db = gated([{ key: 'K', value: 'one' }]);
  const [a, b] = await Promise.all([readSettings(db), readSettings(db)]);
  assert.equal(db.asked, 1, 'one read of the settings table for two askers');
  assert.equal(a, b, 'the same object');
  assert.equal(a.K, 'one');
  await readSettings(db);
  assert.equal(db.asked, 1, 'and the memo serves the next');
});

test('A WRITE MADE WHILE THE READ IS ON ITS WAY IS NOT UNDONE BY IT: the read\'s older answer is handed to the askers that were waiting and is NOT put back', async () => {
  let release; const gate = new Promise(r => { release = r; });
  const db = gated([{ key: 'K', value: 'old' }], { gate });
  const waiting = readSettings(db);
  await tick();                                                     // the database has answered "old" and is holding it back
  db._dump('settings')[0].value = 'new'; noteSettingsWritten(db);   // a writer changes the row (in the database's own store) and tells the memo
  release();
  assert.equal((await waiting).K, 'old', 'the asker that was waiting is given what the database said when it was asked');
  const next = await readSettings(db);
  assert.equal(next.K, 'new', 'the NEXT reader asks again and sees the write (broken: the old answer was put back and stood for twenty seconds)');
  assert.equal(db.asked, 2);
});

test('A FAILED READ IS FORGOTTEN AT ONCE: the next ask goes to the database, it does not meet the rejected one', async () => {
  const db = gated([{ key: 'K', value: 'there' }], { failFirst: 2 });
  await assert.rejects(readSettings(db), /refused/);
  const again = await readSettings(db);
  assert.equal(again.K, 'there', 'the next read is a read, not the old failure');
});

test('THE "FRESH" READ OF ONE SETTING WORKS WHILE THE MEMO\'S READ IS ON ITS WAY: it answers the row as it is, and neither throws nor waits on the memo', async () => {
  let release; const gate = new Promise(r => { release = r; });
  const db = gated([{ key: 'K', value: 'old' }], { gate });
  const memo = readSettings(db);
  await tick();
  db._dump('settings')[0].value = 'new';
  const t = setTimeout(release, 400);                               // so that a read that waits on the memo is answered late and wrong, not never
  const v = await settingFresh_(db, 'K');
  clearTimeout(t);
  assert.equal(v, 'new', 'the row as it is NOW (broken: the memo\'s older read was given back)');
  release();
  await memo;
});
