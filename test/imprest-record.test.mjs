// THE IMPREST RECORD (handbook Part 264; CHAT.md section 2, 12 Dec 2026, item 16 of that day's order):
//
//   "(16) imprest performance tied to points: weekly ticks, self-assessment checkboxes, customer-performance factoring, admin's approval-time
//    recommendation, an average shown to the requester as a note that funding may be reduced."
//
// What was built, read as (each one line to change, and the owner's to correct): a trip is scored from the parts it HAS (the five optional
// self-assessment boxes on the retirement form, and the admin's check); a person's record is the plain average of their latest five scored
// trips; the requester is shown it as a note that funding may be reduced; the approver is shown it beside the request, with a "consider approving
// less" line only when the owner has typed a line in Settings (IMPREST_RECORD_LOW_PCT). It APPROVES, REDUCES AND REFUSES NOTHING. Not built, and
// said so in the handbook: whether the customers then paid, the weekly ticks, the feed into the Points report.
//
// What this file holds: 1. the pure rules; 2. the boxes are offered only where a retirement form can open and the table is there;
// 3. a retirement is kept WITH the boxes and is NEVER refused, delayed or failed for them; 4. the record: own, a reviewer's view of a requester's,
// the refusals, the window, the order, the five-trip limit, the owner's line; 5. it reads only what it needs and writes nothing; 6. the pages draw
// it (the two builders are RUN, on stand-ins); 7. nothing on /api/upload or /api/call, and nothing that decides reads the record.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');
const rules = await import('../api/_lib/imprest-record.js');
const { AUDITED } = await import('../api/_lib/audit.js');
const { PAGE_KEY } = await import('../api/_lib/supabase.js');

const read = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const NOW = Date.parse('2026-07-24T09:00:00Z');
const TODAY = '2026-07-24';

const GM = { code: 'GM1', name: 'THE GM', role: 'GM', teams: null, tabs: ['impappr'] };
const REP = { code: 'AC1', name: 'THE ACCOUNTANT', role: 'FINANCE', teams: null, tabs: ['imprep'] };
const STAFF = { code: 'S1', name: 'JOHN OFFICER', role: 'FIELD', teams: null, tabs: ['impreq'] };
const STAFF2 = { code: 'S2', name: 'MARY OFFICER', role: 'FIELD', teams: null, tabs: ['impreq'] };
const CHECKER = { code: 'CHK1', name: 'THE CHECKER', role: 'OPERATIONS', teams: null, tabs: ['impchk'] };
const NOTAB = { code: 'X', name: 'NOBODY', role: 'NOTHING', teams: null, tabs: [] };
const RECEIPT = 'data:image/jpeg;base64,' + '/9j/'.repeat(400);
const FEEDBACK = { officerFeedback: 'Trip went well, the roads were passable.', customerFeedback: 'Customer was satisfied with the visit.' };
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

const tables = (settings = []) => ({
  access_codes: [{ code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] },
    { code: 'GM1', name: 'THE GM', role: 'GM', teams: null, tabs: ['impappr'] }],
  roles: [], settings,
  imprest_roles: [{ role: 'FIELD OFFICER', accommodation_per_day: 20000, updated_by: 'A', updated_at: TODAY + 'T00:00:00Z' }],
  imprest_requests: [], imprest_retirements: [], imprest_photos: [],
});

/** One trip, the real way: asked, approved, funded and (unless `retire: false`) retired with the boxes the form sent, then checked or flagged. */
async function trip(db, o) {
  const who = o.who || STAFF;
  const r = await portalApi(db, who, 'imprestRequest', { fullName: who.name, email: 's@x.com', imprestRole: 'field officer',
    travelDate: o.date, destination: o.dest || 'DODOMA', purpose: 'trip', accomDays: 1 }, NOW);
  await portalApi(db, GM, 'imprestDecide', { id: r.id, approve: true, approvedAmount: 20000 }, NOW);
  await portalApi(db, REP, 'imprestFund', { id: r.id, amount: 20000 }, NOW);
  let ret = null;
  if (o.retire !== false) {
    ret = await portalApi(db, who, 'imprestRetire', { id: r.id, accomActual: 20000, photos: [RECEIPT], ...FEEDBACK,
      ...(o.ticks !== undefined ? { selfTicks: o.ticks } : {}) }, NOW);
    if (o.check === 'ok') await portalApi(db, CHECKER, 'imprestCheck', { id: r.id }, NOW);
    if (o.check === 'flag') await portalApi(db, CHECKER, 'imprestCheck', { id: r.id, flag: true, comment: 'receipts do not add up' }, NOW);
  }
  return { id: r.id, ret };
}
/** Every question asked of the database from here on, in order, as 'table:op'. */
function ops(db) {
  const seen = [];
  const from = db.from.bind(db);
  db.from = name => {
    const q = from(name);
    for (const op of ['select', 'insert', 'update', 'delete', 'upsert']) {
      const f = q[op];
      if (typeof f === 'function') q[op] = (...a) => { seen.push(name + ':' + op); return f.apply(q, a); };
    }
    return q;
  };
  return seen;
}
const refusal = async p => { try { await p; return null; } catch (e) { return String((e && e.message) || e); } };

/** The book the record tests share: three scored trips, one with nothing to score, one older than the window. */
async function book(settings) {
  const db = fakeDb(tables(settings));
  const A = await trip(db, { date: '2026-07-01', dest: 'ARUSHA', ticks: '11111', check: 'ok' });     // own 100, check 100 -> 100
  const B = await trip(db, { date: '2026-07-10', dest: 'MWANZA', ticks: '10000', check: 'flag' });   // own 20, flagged 0 -> 10
  const C = await trip(db, { date: '2026-07-20', dest: 'TANGA', ticks: '11000' });                   // own 40, not yet checked -> 40
  const D = await trip(db, { date: '2026-07-22', dest: 'MBEYA' });                                   // no box, not checked: nothing to score
  const OLD = await trip(db, { date: '2025-01-01', dest: 'KIGOMA', ticks: '11111', check: 'ok' });   // before the window
  return { db, A, B, C, D, OLD };
}

/* ================================================================== 1. THE PURE RULES */
test('the five boxes, and how a set of them is stored: one character each, in order; no box ticked is not an answer', () => {
  assert.equal(rules.SELF_TICKS.length, 5);
  assert.equal(new Set(rules.SELF_TICKS.map(t => t.id)).size, 5, 'each box has its own id');
  for (const t of rules.SELF_TICKS) assert.ok(t.sw.trim() && t.en.trim() && /^[a-z]+$/.test(t.id), 'both languages and a plain id: ' + t.id);
  assert.equal(rules.RECORD_TRIPS, 5);
  assert.equal(rules.ticksOf('10110'), '10110');
  assert.equal(rules.ticksOf('11111'), '11111');
  for (const none of ['00000', '', '1011', '101101', 'abcde', '1011a', null, undefined, 12345, {}, true, []]) assert.equal(rules.ticksOf(none), null, 'not an answer: ' + JSON.stringify(none));
  assert.equal(rules.ticksOf(['purpose', 'amount']), '10100', 'the ids that are ticked, in the form\'s order, whatever order they were sent');
  assert.equal(rules.ticksOf(['results', 'purpose']), '10001');
  assert.equal(rules.ticksOf(['nonsense']), null, 'ids nobody knows tick nothing');
  assert.equal(rules.ticksOf(['purpose', 'nonsense']), '10000', 'an unknown id beside a known one is ignored, not a refusal');
});

test('a trip is scored from the parts it has: own boxes, and the admin check; a part that was not measured is left out, never counted as nought', () => {
  assert.equal(rules.ownPct('11111'), 100);
  assert.equal(rules.ownPct('10110'), 60);
  assert.equal(rules.ownPct('10000'), 20);
  for (const none of [null, undefined, '', 'x', '1011', 12345]) assert.equal(rules.ownPct(none), null);
  assert.equal(rules.checkPct({ checkedAt: 123, checkFlagged: false }), 100);
  assert.equal(rules.checkPct({ checkedAt: 123, checkFlagged: true }), 0, 'flagged is the check\'s answer and it is nought');
  assert.equal(rules.checkPct({ checkedAt: null, checkFlagged: false }), null, 'not yet looked at: not a nought');
  assert.equal(rules.checkPct(null), null);
  assert.equal(rules.scoreOf([100, 0]), 50);
  assert.equal(rules.scoreOf([null, 80]), 80, 'the part that was not measured is left out');
  assert.equal(rules.scoreOf([null, null]), null);
  assert.equal(rules.scoreOf([]), null);
  assert.equal(rules.scoreOf(undefined), null);
  assert.equal(rules.scoreOf([33, 34]), 34, 'rounded to a whole percent');
  assert.equal(rules.scoreOf([NaN, 50, 'x']), 50, 'only numbers count');
});

test('the record is the plain average of the latest five SCORED trips, newest travel first; a trip with nothing to score is not in it', () => {
  const t = (id, travelDate, checked, flagged) => ({ id, travelDate, destination: 'D' + id, checkedAt: checked ? 1 : null, checkFlagged: !!flagged });
  const trips = [t('a', '2026-01-01', true), t('b', '2026-02-01', true), t('c', '2026-03-01', true, true), t('d', '2026-04-01', true), t('e', '2026-05-01', true),
    t('f', '2026-06-01', true), t('g', '2026-07-01', false)];            // g: not checked, no boxes: nothing to score
  const ticks = { g: '1111' + '0', a: '00000' };                          // a's boxes are no answer (all empty); g's give it a score of 80
  const rec = rules.recordOf(trips, ticks, 5);
  assert.equal(rec.n, 5);
  assert.deepEqual(rec.trips.map(x => x.id), ['g', 'f', 'e', 'd', 'c'], 'newest first, and only five');
  assert.deepEqual(rec.trips.map(x => x.score), [80, 100, 100, 100, 0]);
  assert.equal(rec.avg, 76, '(80 + 100 + 100 + 100 + 0) / 5');
  assert.equal(rules.recordOf(trips, {}, 5).trips.some(x => x.id === 'g'), false, 'with no boxes and no check g has no score and is not counted');
  assert.deepEqual(rules.recordOf([], {}, 5), { n: 0, avg: null, trips: [] });
  assert.deepEqual(rules.recordOf(null, null), { n: 0, avg: null, trips: [] });
  const same = rules.recordOf([t('x1', '2026-07-01', true), t('x2', '2026-07-01', true)], {}, 5);
  assert.deepEqual(same.trips.map(x => x.id), ['x2', 'x1'], 'two trips on one day: the id settles the order, never the order the rows came in');
  assert.equal(rules.recordOf(trips, ticks).n, 5, 'the default limit is RECORD_TRIPS');
});

test('the owner\'s line: a whole percent from 1 to 100, or nothing; the verdict is only ever given when there is both an average and a line', () => {
  assert.equal(rules.lowOf('60'), 60); assert.equal(rules.lowOf(' 60 '), 60); assert.equal(rules.lowOf('60.4'), 60); assert.equal(rules.lowOf('1'), 1); assert.equal(rules.lowOf('100'), 100);
  assert.equal(rules.lowOf(75), 75);
  for (const none of ['', '   ', null, undefined, 'abc', '0', '101', '-5', '60%', '6 0', '1e2', '1000']) assert.equal(rules.lowOf(none), null, 'no line: ' + JSON.stringify(none));
  assert.equal(rules.verdictOf(59, 60), 'below');
  assert.equal(rules.verdictOf(60, 60), 'ok', 'on the line is not below it');
  assert.equal(rules.verdictOf(100, 60), 'ok');
  assert.equal(rules.verdictOf(null, 60), null, 'no average: no verdict');
  assert.equal(rules.verdictOf(50, null), null, 'no line: no verdict, only the facts');
  assert.equal(rules.verdictOf(undefined, undefined), null);
});

/* ================================================================== 2. THE BOXES ARE OFFERED WHERE A FORM CAN OPEN */
test('imprestMine offers the boxes only to a person who has a retirement to file, and only where the table that keeps them is there', async () => {
  const db = fakeDb(tables());
  const seen = ops(db);
  const none = await portalApi(db, STAFF, 'imprestMine', {}, NOW);
  assert.equal(none.selfTicks, false);
  assert.deepEqual(none.selfTickList, []);
  assert.deepEqual(seen.filter(s => s.startsWith('imprest_self_ticks')), [], 'nothing to retire: the table of the boxes is not even asked about');

  await trip(db, { date: '2026-07-20', retire: false });
  const owed = await portalApi(db, STAFF, 'imprestMine', {}, NOW);
  assert.equal(owed.selfTicks, true);
  assert.deepEqual(owed.selfTickList, rules.SELF_TICKS, 'the words are the server\'s: the page has no second copy');
  const asks = seen.filter(s => s === 'imprest_self_ticks:select').length;
  await portalApi(db, STAFF, 'imprestMine', {}, NOW);
  assert.equal(seen.filter(s => s === 'imprest_self_ticks:select').length, asks, 'once the table is known to be there the page open asks no more about it');

  const bare = fakeDb(tables(), { missingTables: ['imprest_self_ticks'] });
  await trip(bare, { date: '2026-07-20', retire: false });
  const bseen = ops(bare);
  const m1 = await portalApi(bare, STAFF, 'imprestMine', {}, NOW);
  assert.equal(m1.selfTicks, false);
  assert.deepEqual(m1.selfTickList, []);
  assert.equal(m1.rows.length, 1, 'the page is whole without the table');
  assert.equal(m1.unretired.length, 1);
  await portalApi(bare, STAFF, 'imprestMine', {}, NOW);
  assert.equal(bseen.filter(s => s === 'imprest_self_ticks:select').length, 1, 'a table that is not there is asked about once a minute, not on every page open');
});

/* ================================================================== 3. A RETIREMENT IS KEPT WITH THE BOXES, AND NEVER REFUSED FOR THEM */
test('a retirement that carries ticked boxes keeps them; one that carries none touches the table not at all', async () => {
  const db = fakeDb(tables());
  const seen = ops(db);
  const t = await trip(db, { date: '2026-07-20', ticks: '10110' });
  assert.equal(t.ret.selfTicks, 'kept');
  assert.equal(t.ret.total, 20000);
  assert.deepEqual(db._dump('imprest_self_ticks').map(r => [r.imprest_id, r.ticks, r.filed_by]), [[t.id, '10110', 'S1']]);
  assert.equal(seen.filter(s => s === 'imprest_self_ticks:insert').length, 1, 'one write for the boxes');

  const db2 = fakeDb(tables());
  const seen2 = ops(db2);
  const t2 = await trip(db2, { date: '2026-07-20' });
  assert.equal(t2.ret.selfTicks, null, 'nothing was sent: nothing is said');
  assert.equal(t2.ret.total, 20000);
  assert.deepEqual(seen2.filter(s => s.startsWith('imprest_self_ticks')), [], 'a retirement with no boxes pays NOTHING for them: not a read, not a write');
});

test('the boxes may come as the ids that are ticked; anything that is not an answer is not kept and is never a refusal', async () => {
  const db = fakeDb(tables());
  const t = await trip(db, { date: '2026-07-20', ticks: ['purpose', 'results'] });
  assert.equal(t.ret.selfTicks, 'kept');
  assert.equal(db._dump('imprest_self_ticks')[0].ticks, '10001');
  for (const [i, junk] of ['hello', '00000', '111', 12345, {}, [], ['nonsense']].entries()) {
    const d = fakeDb(tables());
    const r = await trip(d, { date: '2026-07-' + String(10 + i), ticks: junk });
    assert.equal(r.ret.total, 20000, 'the retirement is filed: ' + JSON.stringify(junk));
    assert.equal(r.ret.selfTicks, null, 'and says nothing of boxes it did not keep: ' + JSON.stringify(junk));
    assert.equal(d._dump('imprest_self_ticks').length, 0);
  }
});

test('a book without the table, or a write that fails, still files the retirement; it says only that the boxes were not kept', async () => {
  const bare = fakeDb(tables(), { missingTables: ['imprest_self_ticks'] });
  const t = await trip(bare, { date: '2026-07-20', ticks: '11111' });
  assert.equal(t.ret.total, 20000, 'filed');
  assert.equal(t.ret.selfTicks, 'not kept');
  const mine = await portalApi(bare, STAFF, 'imprestMine', {}, NOW);
  assert.equal(mine.unretired.length, 0, 'and the trip counts as retired everywhere');

  for (const how of ['an error answer', 'a thrown error']) {
    const db = fakeDb(tables());
    const from = db.from.bind(db);
    db.from = name => {
      const q = from(name);
      if (name === 'imprest_self_ticks') {
        q.insert = () => (how === 'an error answer'
          ? { then: res => res({ data: null, error: { message: 'something else failed' } }) }
          : { then: (res, rej) => rej(new Error('connection lost')) });
      }
      return q;
    };
    const r = await trip(db, { date: '2026-07-20', ticks: '11111' });
    assert.equal(r.ret.total, 20000, 'filed on ' + how);
    assert.equal(r.ret.selfTicks, 'not kept', 'and says so on ' + how);
  }
});

/* ================================================================== 4. THE RECORD */
test('a person\'s own record: the average of their scored trips, newest first, with the old and the unscored left out; the owner\'s line is not theirs to see', async () => {
  const { db, A, B, C, D, OLD } = await book([{ key: 'IMPREST_RECORD_LOW_PCT', value: '60' }]);
  const own = await portalApi(db, STAFF, 'imprestRecord', {}, NOW);
  assert.equal(own.ok, true);
  assert.equal(own.who, 'own');
  assert.equal(own.n, 3);
  assert.equal(own.avg, 50, '(40 + 10 + 100) / 3');
  assert.deepEqual(own.trips.map(t => [t.id, t.travelDate, t.destination, t.own, t.check, t.score]), [
    [C.id, '2026-07-20', 'TANGA', 40, null, 40],
    [B.id, '2026-07-10', 'MWANZA', 20, 0, 10],
    [A.id, '2026-07-01', 'ARUSHA', 100, 100, 100]]);
  const ids = own.trips.map(t => t.id);
  assert.ok(!ids.includes(D.id), 'a trip with no box and no check has nothing to score');
  assert.ok(!ids.includes(OLD.id), 'a trip older than the window is not in the record');
  assert.equal(own.low, null, 'the requester is not told the owner\'s line');
  assert.equal(own.verdict, null, 'and is given no verdict: the note they see says only that funding may be reduced');
  assert.equal(own.ticksOn, true);
});

test('somebody else\'s trips are never in a person\'s record, and a person with none has an empty one', async () => {
  const { db, A } = await book();
  const other = await portalApi(db, STAFF2, 'imprestRecord', {}, NOW);
  assert.equal(other.n, 0); assert.equal(other.avg, null); assert.deepEqual(other.trips, []);
  const t2 = await trip(db, { who: STAFF2, date: '2026-07-21', dest: 'IRINGA', ticks: '11111' });
  const again = await portalApi(db, STAFF2, 'imprestRecord', {}, NOW);
  assert.deepEqual(again.trips.map(t => t.id), [t2.id], 'only their own');
  assert.equal(again.avg, 100);
  const first = await portalApi(db, STAFF, 'imprestRecord', {}, NOW);
  assert.ok(!first.trips.some(t => t.id === t2.id) && first.trips.some(t => t.id === A.id));
});

test('only the latest five scored trips make the record', async () => {
  const db = fakeDb(tables());
  const days = ['2026-06-01', '2026-06-05', '2026-06-10', '2026-06-15', '2026-06-20', '2026-06-25', '2026-07-01'];
  const ticks = ['11111', '11111', '11111', '11111', '11111', '10000', '10000'];      // the two newest score 20; the five before them 100
  for (const [i, d] of days.entries()) await trip(db, { date: d, ticks: ticks[i] });
  const rec = await portalApi(db, STAFF, 'imprestRecord', {}, NOW);
  assert.equal(rec.n, 5);
  assert.deepEqual(rec.trips.map(t => t.travelDate), ['2026-07-01', '2026-06-25', '2026-06-20', '2026-06-15', '2026-06-10']);
  assert.equal(rec.avg, 68, '(20 + 20 + 100 + 100 + 100) / 5: the two oldest trips are history');
});

test('whoever reviews sees the requester\'s record beside the request, by the request\'s id; the requester themself may too; nobody else', async () => {
  const { db, C } = await book([{ key: 'IMPREST_RECORD_LOW_PCT', value: '60' }]);
  for (const reviewer of [GM, REP, CHECKER]) {
    const r = await portalApi(db, reviewer, 'imprestRecord', { id: C.id }, NOW);
    assert.equal(r.who, 'requester', reviewer.name);
    assert.equal(r.name, 'JOHN OFFICER');
    assert.equal(r.n, 3); assert.equal(r.avg, 50);
    assert.equal(r.low, 60, 'the owner\'s line reaches a reviewer');
    assert.equal(r.verdict, 'below', '50 is under 60');
  }
  const mine = await portalApi(db, STAFF, 'imprestRecord', { id: C.id }, NOW);
  assert.equal(mine.who, 'own', 'the requester asking after their own request is given their own record');
  assert.equal(mine.low, null);
  const gone = 'Ombi halipo. / That request no longer exists.';
  assert.equal(await refusal(portalApi(db, STAFF2, 'imprestRecord', { id: C.id }, NOW)), gone, 'another requester may not read it');
  assert.equal(await refusal(portalApi(db, STAFF2, 'imprestRecord', { id: UNKNOWN_ID }, NOW)), gone, 'and cannot tell that from a request that does not exist: the same words');
  assert.equal(await refusal(portalApi(db, GM, 'imprestRecord', { id: UNKNOWN_ID }, NOW)), gone);
  assert.match(await refusal(portalApi(db, GM, 'imprestRecord', { id: 'not-a-request' }, NOW)), /Ombi halijachaguliwa/);
  assert.match(await refusal(portalApi(db, NOTAB, 'imprestRecord', {}, NOW)), /haujafunguliwa|not open to your role/, 'a role with none of the four imprest tabs is stopped at the door');
  assert.match(await refusal(portalApi(db, NOTAB, 'imprestRecord', { id: C.id }, NOW)), /haujafunguliwa|not open to your role/);
});

test('the owner\'s line: below it the verdict is "below", on or over it "ok"; blank or anything else, only the facts', async () => {
  const cases = [['60', 'flag', 'below', 60], ['60', 'ok', 'ok', 60], ['100', 'ok', 'ok', 100], ['', 'ok', null, null], ['abc', 'ok', null, null], ['101', 'flag', null, null], [null, 'flag', null, null]];
  for (const [line, check, verdict, low] of cases) {
    const db = fakeDb(tables(line === null ? [] : [{ key: 'IMPREST_RECORD_LOW_PCT', value: line }]));
    const t = await trip(db, { date: '2026-07-20', check });
    const r = await portalApi(db, GM, 'imprestRecord', { id: t.id }, NOW);
    assert.equal(r.verdict, verdict, 'line ' + JSON.stringify(line) + ', trip ' + check);
    assert.equal(r.low, low, 'line ' + JSON.stringify(line));
    assert.equal(r.avg, check === 'ok' ? 100 : 0);
  }
});

test('a book without the boxes\' table: the record is the admin\'s check alone and says so; a book without the requests\' table answers "not ready", never an error', async () => {
  const bare = fakeDb(tables(), { missingTables: ['imprest_self_ticks'] });
  const t = await trip(bare, { date: '2026-07-20', ticks: '11111', check: 'ok' });
  const r = await portalApi(bare, GM, 'imprestRecord', { id: t.id }, NOW);
  assert.equal(r.n, 1); assert.equal(r.avg, 100);
  assert.equal(r.ticksOn, false, 'the page says the boxes are not kept here yet');
  assert.equal(r.trips[0].own, null);
  const own = await portalApi(bare, STAFF, 'imprestRecord', {}, NOW);
  assert.equal(own.avg, 100);

  const none = fakeDb(tables(), { missingTables: ['imprest_requests'] });
  const a = await portalApi(none, STAFF, 'imprestRecord', {}, NOW);
  assert.equal(a.ok, true); assert.equal(a.notReady, true); assert.equal(a.n, 0); assert.equal(a.avg, null);
  const b = await portalApi(none, GM, 'imprestRecord', { id: UNKNOWN_ID }, NOW);
  assert.equal(b.notReady, true);
});

/* ================================================================== 5. IT READS WHAT IT NEEDS AND WRITES NOTHING */
test('the record writes nothing, and a warm one asks the database for as little as can be told apart: two reads for a person, four for a reviewer', async () => {
  const { db, C } = await book([{ key: 'IMPREST_RECORD_LOW_PCT', value: '60' }]);
  await portalApi(db, STAFF, 'imprestRecord', {}, NOW);                  // the first ask of a process may probe the boxes' table: not counted
  const seen = ops(db);
  await portalApi(db, STAFF, 'imprestRecord', {}, NOW);
  assert.deepEqual(seen, ['imprest_requests:select', 'imprest_self_ticks:select'], 'a person\'s own record: their rows, and the boxes of those trips');
  seen.length = 0;
  await portalApi(db, GM, 'imprestRecord', { id: C.id }, NOW);
  assert.deepEqual(seen, ['imprest_requests:select', 'imprest_requests:select', 'imprest_self_ticks:select', 'settings:select'],
    'a reviewer\'s: the request, the person\'s rows, their boxes, the owner\'s line');
  assert.ok(!seen.some(s => /:(insert|update|delete|upsert)$/.test(s)), 'a read');
  assert.ok(!AUDITED.has('imprestRecord'), 'it is a read: it is not on the list of writes, so a view-only code may open it');
  const viewOnly = { code: 'V', name: 'WATCHER', role: 'AUDIT', teams: null, tabs: ['impappr'], readOnly: true };
  assert.equal((await portalApi(db, viewOnly, 'imprestRecord', { id: C.id }, NOW)).who, 'requester');
});

test('its table is paged by its own key, not an id it has not got', () => {
  assert.equal(PAGE_KEY.imprest_self_ticks, 'imprest_id');
});

/* ================================================================== 6. THE PAGES DRAW IT */
const MOD = read('../public/mod/imprest.js');
const HELPERS = (() => {
  const a = MOD.indexOf('var IMPREST_SELF_TICKS = [];'), b = MOD.indexOf('var IMPREST_NEED_OFFICER_FEEDBACK');
  assert.ok(a > 0 && b > a, 'the record\'s builders were not found in public/mod/imprest.js');
  return MOD.slice(a, b);
})();
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const sandbox = () => { const ctx = { esc, $: () => null, String, Number }; vm.createContext(ctx); vm.runInContext(HELPERS, ctx); return ctx; };
const trips = [
  { id: 'a', travelDate: '2026-07-20', destination: '<b>TANGA</b>', own: 40, check: null, score: 40 },
  { id: 'b', travelDate: '2026-07-10', destination: 'MWANZA', own: 20, check: 0, score: 10 }];
const rec = o => ({ ok: true, who: 'requester', name: 'X', n: 2, avg: 25, trips, low: null, verdict: null, ticksOn: true, ...o });
const clean = h => { assert.doesNotMatch(h, /NaN|undefined|\[object/, 'nothing of the plumbing shows'); return h; };

test('the requester\'s note: their average, and that funding may be reduced when it is low; nothing when they have no scored trip', () => {
  const { imprestRecordNote_: note } = sandbox();
  for (const none of [null, undefined, { ok: false }, { ok: true, n: 0, avg: null }, { ok: true, n: 2, avg: null }]) assert.equal(note(none), '', JSON.stringify(none));
  const h = clean(note({ ok: true, n: 3, avg: 62 }));
  assert.match(h, /Rekodi yako ya imprest \/ Your imprest record: 62%/);
  assert.match(h, /Ufadhili wa ombi lako lijalo unaweza kupunguzwa ikiwa wastani huu ni mdogo\./);
  assert.match(h, /Funding for your next request may be reduced if this average is low\./);
  assert.match(h, /safari zako 3 za mwisho zilizopimwa/); assert.match(h, /your last 3 scored trips/);
  assert.doesNotMatch(h, /below|consider approving/i, 'it is a note to the requester, not the approver\'s advice');
});

test('the approver\'s card: the trips, and the advice only when the owner typed a line', () => {
  const { imprestRecordCard_: card } = sandbox();
  assert.equal(card(null), ''); assert.equal(card({ ok: false }), ''); assert.equal(card({ ok: true, notReady: true }), '');
  const plain = clean(card(rec()));
  assert.match(plain, /The requester's imprest record/); assert.match(plain, /<b>25%<\/b>/);
  assert.match(plain, /2026-07-20/); assert.match(plain, /kujitathmini \/ own 40%/); assert.match(plain, /ukaguzi \/ check —/); assert.match(plain, /ukaguzi \/ check 0%/);
  assert.match(plain, /&#60;b&#62;TANGA&#60;\/b&#62;/, 'a destination is text, never markup');
  assert.doesNotMatch(plain, /<b>TANGA/);
  assert.doesNotMatch(plain, /consider approving less|no reason to approve less/, 'no line typed: the facts and no advice');
  const below = clean(card(rec({ avg: 25, low: 60, verdict: 'below' })));
  assert.match(below, /class="note bad"/);
  assert.match(below, /The average \(25%\) is under the 60% line set in Settings/); assert.match(below, /consider approving less than was asked/);
  assert.match(below, /This is advice only; the decision is yours\./); assert.match(below, /uko chini ya mstari wa 60%/);
  const ok = clean(card(rec({ avg: 70, low: 60, verdict: 'ok' })));
  assert.match(ok, /on or over the 60% line: the record gives no reason to approve less/);
  assert.doesNotMatch(ok, /consider approving less/);
  const empty = clean(card({ ok: true, who: 'requester', n: 0, avg: null, trips: [], low: 60, verdict: null, ticksOn: true }));
  assert.match(empty, /No scored trip yet/);
  assert.match(clean(card(rec({ who: 'own' }))), /Your own imprest record/);
  assert.match(clean(card(rec({ ticksOn: false }))), /not kept in this system yet/, 'a book without the boxes says that the record is the check alone');
  assert.doesNotMatch(plain, /not kept in this system yet/);
});

test('the quick self-assessment block: five checkboxes, in the order the server sends them, read back as one character each', () => {
  const ctx = sandbox();
  assert.equal(ctx.imprestSelfTicksHtml_([]), ''); assert.equal(ctx.imprestSelfTicksHtml_(null), '');
  const h = ctx.imprestSelfTicksHtml_(rules.SELF_TICKS);
  assert.equal((h.match(/type="checkbox"/g) || []).length, 5);
  for (const t of rules.SELF_TICKS) assert.ok(h.includes(t.sw) && h.includes(t.en));
  assert.match(h, /Tathmini ya haraka \(si lazima\) \/ Quick self-assessment \(optional\)/);
  assert.equal(ctx.imprestSelfTicksRead_([]), '');
  const els = { '#irTk0': { checked: true }, '#irTk1': { checked: false }, '#irTk2': { checked: true }, '#irTk3': { checked: true }, '#irTk4': { checked: false } };
  ctx.$ = sel => els[sel] || null;
  assert.equal(ctx.imprestSelfTicksRead_(rules.SELF_TICKS), '10110');
  for (const k of Object.keys(els)) els[k].checked = false;
  assert.equal(ctx.imprestSelfTicksRead_(rules.SELF_TICKS), '', 'none ticked sends nothing');
});

test('the request page asks for the record in the same wave as the page and only as a note; the approval drawer asks for the requester\'s by the request\'s id and drops an answer that is no longer its own', () => {
  const view = MOD.slice(MOD.indexOf('VIEWS.impreq = function(){'), MOD.indexOf('VIEWS.impappr'));
  assert.match(view, /Promise\.all\(\[srv\('imprestMine', \{\}\), srv\('imprestRecord', \{\}\)\.catch\(function\(\)\{ return null; \}\)\]\)/, 'one wave, and a failure of the record leaves the page whole');
  assert.ok(view.indexOf('imprestRecordNote_(rec)') > 0 && view.indexOf('imprestRecordNote_(rec)') < view.indexOf('Ombi jipya / New imprest request'), 'the note stands above the request form');
  assert.match(view, /IMPREST_SELF_TICKS = d\.selfTicks \? \(d\.selfTickList \|\| \[\]\) : \[\];/, 'the boxes are the server\'s word');
  const drawer = MOD.slice(MOD.indexOf('function imprestDecideDrawer_(r){'), MOD.indexOf('/* ---------- RIPOTI YA IMPREST'));
  assert.match(drawer, /<div id="imdRec" data-id="'\+esc\(r\.id\)\+'"><\/div>/);
  assert.match(drawer, /srv\('imprestRecord', \{ id: r\.id \}\)/);
  assert.match(drawer, /box\.getAttribute\('data-id'\) === String\(r\.id\)/, 'an answer for another request\'s drawer is dropped');
  assert.ok(drawer.indexOf("srv('imprestRecord'") < drawer.indexOf('var send = function(approve)'), 'asked once the drawer is up, and the decision does not wait for it');
  assert.doesNotMatch(drawer, /imdAmt[^\n]*record|recordOf|verdictOf/, 'the amount box is never filled or limited from the record: the decision is the approver\'s');
  const app = read('../public/app.html');
  assert.match(app, /imprestMine:1, imprestRecord:1,/, 'the record is a read: it does not throw away the screens the page remembers');
  const admin = read('../public/mod/admin.js');
  assert.match(admin, /key:'IMPREST_RECORD_LOW_PCT', label:'Mstari wa chini wa wastani \(%\) \/ Lowest average line \(%\)', type:'number', dflt:''/);
  assert.match(read('../api/_lib/imprest.js'), /const LOW_KEY = 'IMPREST_RECORD_LOW_PCT';/, 'the page and the server name the same Settings row');
});

/* ================================================================== 7. IT NEVER DECIDES, AND NEVER TOUCHES THE TWO THINGS THAT NEVER GO DOWN */
test('nothing that decides or pays reads the record: it is a note and a recommendation and nothing more', () => {
  const SERVER = read('../api/_lib/imprest.js');
  const slice = name => { const a = SERVER.indexOf('export async function ' + name + '('); assert.ok(a > 0, name); return SERVER.slice(a, SERVER.indexOf('\n}\n', a)); };
  for (const fn of ['imprestRequest', 'imprestDecide', 'imprestFund', 'imprestConfirm', 'imprestRelease', 'imprestCheck', 'imprestQueue']) {
    assert.doesNotMatch(slice(fn), /recordOf|verdictOf|lowOf|readLow_|imprestRecord/, fn + ' does not read the record');
  }
  const retire = slice('imprestRetire');
  assert.doesNotMatch(retire, /recordOf|verdictOf|lowOf|readLow_/, 'the retirement keeps the boxes and reads no record');
  assert.match(retire, /if \(ticks\) \{[\s\S]*?not kept[\s\S]*?\}/, 'the boxes are kept after the retirement is whole, and a failure of them is only said');
  const pure = read('../api/_lib/imprest-record.js');
  assert.doesNotMatch(pure, /^\s*import\s/m, 'the rules import nothing');
  assert.doesNotMatch(pure, /\bfetch\(|\.from\(|supabase/i, 'and read nothing');
});

test('nothing on /api/upload or /api/call: neither door names the record, the boxes or their table, and the record\'s server code imports neither door', () => {
  for (const f of ['../api/upload.js', '../api/call.js']) assert.doesNotMatch(read(f), /imprest_self_ticks|imprestRecord|imprest-record|selfTicks/, f);
  for (const f of ['../api/_lib/imprest.js', '../api/_lib/imprest-record.js']) assert.doesNotMatch(read(f), /from '\.\.?\/(upload|call|call-core)\.js'/, f);
  const core = read('../api/_lib/portal-core.js');
  assert.match(core, /imprestRecord: \['impreq', 'impappr', 'imprep', 'impchk'\]/, 'gated like the photos: the requester\'s own pane, or any reviewer\'s');
});
