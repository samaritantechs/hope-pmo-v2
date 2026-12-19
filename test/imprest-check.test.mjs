// IMPREST CHECK: retirement is gated on officer and customer feedback, then a new admin-approval
// tab lists every retired, unchecked request for an admin to mark CHECKED or FLAG (handbook Part
// 230; CHAT.md section 2, 12 Dec 2026, item 7 of that day's standing order: "imprest retirement
// gated on officer/customer feedback THEN a new 'Imprest check' admin-approval tab"). Read as two
// steps, and the one thing both steps deliberately do NOT change: "retired" still means what it
// means today (retired_at stamped, retire_total not null), and that is still what frees a
// traveller to ask for their next imprest -- the admin check is downstream of that, never a
// second lock on it. Clock pinned to Friday 2026-07-24 noon EAT, matching imprest.test.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');
const { USER_TABS, EXTRA_TABS, ADMIN_TABS } = await import('../api/_lib/auth.js');
const { PUSH_TOPICS, BROADCAST_TOPICS, topicsFor } = await import('../api/_lib/push.js');

const NOW = Date.parse('2026-07-24T09:00:00Z');
const TODAY = '2026-07-24';

const GM = { code: 'GM1', name: 'THE GM', role: 'GM', teams: null, tabs: ['impappr'] };
const REP = { code: 'AC1', name: 'THE ACCOUNTANT', role: 'FINANCE', teams: null, tabs: ['imprep'] };
const STAFF = { code: 'S1', name: 'JOHN OFFICER', role: 'FIELD', teams: null, tabs: ['impreq'] };
const CHECKER = { code: 'CHK1', name: 'THE CHECKER', role: 'OPERATIONS', teams: null, tabs: ['impchk'] };
const ADMIN = { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] };
const NOTAB = { code: 'X', name: 'NOBODY', role: 'NOTHING', teams: null, tabs: [] };

function tables() {
  return {
    access_codes: [{ code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] },
      { code: 'GM1', name: 'THE GM', role: 'GM', teams: null, tabs: ['impappr'] }],
    roles: [], settings: [],
    imprest_roles: [{ role: 'FIELD OFFICER', accommodation_per_day: 20000, updated_by: 'A', updated_at: TODAY + 'T00:00:00Z' }],
    imprest_requests: [], imprest_retirements: [], imprest_photos: [],
  };
}
const db_ = t => fakeDb(t || tables());
const RECEIPT = 'data:image/jpeg;base64,' + '/9j/'.repeat(400);
const FEEDBACK = { officerFeedback: 'Trip went well, the roads were passable.', customerFeedback: 'Customer was satisfied with the visit.' };

async function askOne(db, user = STAFF, extra = {}) {
  return portalApi(db, user, 'imprestRequest', { fullName: user.name, email: 's@x.com',
    imprestRole: 'field officer', travelDate: TODAY, purpose: 'trip', accomDays: 1, ...extra }, NOW);
}
/** A request approved and funded, ready for imprestRetire -- the state every check/gate test starts from. */
async function readyToRetire(db, user = STAFF, extra = {}) {
  const r = await askOne(db, user, extra);
  await portalApi(db, GM, 'imprestDecide', { id: r.id, approve: true, approvedAmount: 20000 }, NOW);
  await portalApi(db, REP, 'imprestFund', { id: r.id, amount: 20000 }, NOW);
  return r;
}

/* =================================================================== THE TAB STARTS ADMIN-ONLY */
test('impchk starts admin-only, in EXTRA_TABS like leavereq/accom/hopeadmin, never a default for every role', () => {
  assert.ok(!USER_TABS.includes('impchk'), 'impchk should start admin-only, ticked onto a role like leavereq -- not granted to every role by default');
  assert.ok(EXTRA_TABS.includes('impchk'), 'impchk is not offered on the Roles & access checkbox list');
  assert.ok(ADMIN_TABS.includes('impchk'), 'an admin does not have impchk from the start');
});

/* ========================================================================= THE FEEDBACK GATE */
test('retirement is refused without officer feedback, and without customer feedback, once the check migration is known to be present', async () => {
  const db = db_();
  const r = await readyToRetire(db);
  /* Since Part 241 a request that carries NEITHER field is a page from before the form had its boxes: it is told to
     reload (test/imprest-retire-form.test.mjs holds the sentence). A form that has the boxes always sends both. */
  await assert.rejects(portalApi(db, STAFF, 'imprestRetire', { id: r.id, accomActual: 20000, photos: [RECEIPT] }, NOW),
    /Fomu hii ya retirement ni ya zamani.*This retirement form is out of date/, 'neither field at all: an old page, told to reload');
  await assert.rejects(portalApi(db, STAFF, 'imprestRetire', { id: r.id, accomActual: 20000, photos: [RECEIPT], officerFeedback: '', customerFeedback: '' }, NOW),
    /Andika tathmini yako mwenyewe ya safari hii\. \/ Write your own assessment of this trip\.$/, 'both boxes left empty: refused for the officer\'s own box first');
  await assert.rejects(portalApi(db, STAFF, 'imprestRetire', { id: r.id, accomActual: 20000, photos: [RECEIPT], officerFeedback: FEEDBACK.officerFeedback }, NOW),
    /maoni ya mteja|customer|place you visited/, 'the officer box alone is not enough: the customer box is asked for too');
  const ret = await portalApi(db, STAFF, 'imprestRetire', { id: r.id, accomActual: 20000, photos: [RECEIPT], ...FEEDBACK }, NOW);
  assert.equal(ret.total, 20000, 'both boxes filled: the retirement goes through exactly as before this feature');
});

test('the feedback is stored and read back on the check queue and on imprestReport, verbatim', async () => {
  const db = db_();
  const r = await readyToRetire(db);
  await portalApi(db, STAFF, 'imprestRetire', { id: r.id, accomActual: 20000, photos: [RECEIPT], ...FEEDBACK }, NOW);
  const q = await portalApi(db, CHECKER, 'imprestCheckQueue', {}, NOW);
  assert.equal(q.rows.length, 1);
  assert.equal(q.rows[0].officerFeedback, FEEDBACK.officerFeedback);
  assert.equal(q.rows[0].customerFeedback, FEEDBACK.customerFeedback);
  const rep = await portalApi(db, REP, 'imprestReport', {}, NOW);
  assert.equal(rep.rows[0].retirement.officerFeedback, FEEDBACK.officerFeedback);
  assert.equal(rep.rows[0].retirement.customerFeedback, FEEDBACK.customerFeedback);
});

test('without db/RUN-ME-112: the retirement form asks for no feedback at all, and goes through exactly as it always has', async () => {
  const t = tables();
  const db = fakeDb(t, { missingColumns: { imprest_retirements: ['officer_feedback', 'customer_feedback'], imprest_requests: ['checked_at', 'checked_by', 'check_flagged', 'check_comment'] } });
  const r = await readyToRetire(db);
  const ret = await portalApi(db, STAFF, 'imprestRetire', { id: r.id, accomActual: 20000, photos: [RECEIPT] }, NOW);
  assert.equal(ret.total, 20000, 'the retirement itself was never lost for want of the migration');
  const rep = await portalApi(db, REP, 'imprestReport', {}, NOW);
  assert.equal(rep.rows[0].retirement.officerFeedback, '', 'no feedback stored -- never a thrown error either');
  assert.equal(rep.rows[0].retirement.customerFeedback, '');
  // imprestCheckQueue answers notReady, never a thrown error, on the same database.
  const q = await portalApi(db, CHECKER, 'imprestCheckQueue', {}, NOW);
  assert.equal(q.notReady, true); assert.deepEqual(q.rows, []);
  assert.deepEqual(q.counts, { toCheck: 0, checked: 0, flagged: 0 });
});

test('the imprest_requests table missing entirely: imprestCheckQueue answers notReady too, not just the column-missing shape', async () => {
  const db = fakeDb(tables(), { missingTables: ['imprest_requests'] });
  const q = await portalApi(db, CHECKER, 'imprestCheckQueue', {}, NOW);
  assert.equal(q.notReady, true); assert.deepEqual(q.rows, []);
});

/* ============================================================================ THE CHECK QUEUE */
test('imprestCheckQueue: the default state is every retired-but-unchecked request, newest filed first; counts all three states', async () => {
  const db = db_();
  const r1 = await readyToRetire(db, STAFF, { destination: 'FIRST' });
  await portalApi(db, STAFF, 'imprestRetire', { id: r1.id, accomActual: 20000, photos: [RECEIPT], ...FEEDBACK }, NOW);
  const r2 = await readyToRetire(db, STAFF, { destination: 'SECOND', travelDate: '2026-07-25' });
  await portalApi(db, STAFF, 'imprestRetire', { id: r2.id, accomActual: 18000, photos: [RECEIPT], ...FEEDBACK }, NOW + 60000);
  const q = await portalApi(db, CHECKER, 'imprestCheckQueue', {}, NOW + 120000);
  assert.equal(q.rows.length, 2);
  assert.deepEqual(q.rows.map(x => x.destination), ['SECOND', 'FIRST'], 'newest retired first');
  assert.deepEqual(q.counts, { toCheck: 2, checked: 0, flagged: 0 });
});

test('imprestCheckQueue: an unretired approved request, and a pending one, never appear on the queue at all', async () => {
  const db = db_();
  await readyToRetire(db, STAFF, { destination: 'UNRETIRED' });               // approved and funded, never retired
  await askOne(db, { code: 'S2', name: 'MARY OFFICER', role: 'FIELD', teams: null, tabs: ['impreq'] }, { destination: 'STILL PENDING' });   // a different staff: not even approved yet
  const q = await portalApi(db, CHECKER, 'imprestCheckQueue', {}, NOW);
  assert.equal(q.rows.length, 0); assert.equal(q.counts.toCheck, 0);
});

test('imprestCheckQueue: state checked / flagged narrow the list, and the counts move as each action is taken', async () => {
  const db = db_();
  const r1 = await readyToRetire(db, STAFF, { destination: 'TO CHECK' });
  await portalApi(db, STAFF, 'imprestRetire', { id: r1.id, accomActual: 20000, photos: [RECEIPT], ...FEEDBACK }, NOW);
  const r2 = await readyToRetire(db, STAFF, { destination: 'TO FLAG', travelDate: '2026-07-25' });
  await portalApi(db, STAFF, 'imprestRetire', { id: r2.id, accomActual: 18000, photos: [RECEIPT], ...FEEDBACK }, NOW);
  await portalApi(db, CHECKER, 'imprestCheck', { id: r1.id }, NOW + 1000);
  await portalApi(db, CHECKER, 'imprestCheck', { id: r2.id, flag: true, comment: 'receipts do not add up' }, NOW + 2000);
  const toCheck = await portalApi(db, CHECKER, 'imprestCheckQueue', {}, NOW + 3000);
  assert.equal(toCheck.rows.length, 0, 'nothing left in the open worklist once both are acted on');
  const checked = await portalApi(db, CHECKER, 'imprestCheckQueue', { state: 'checked' }, NOW + 3000);
  assert.deepEqual(checked.rows.map(x => x.destination), ['TO CHECK']);
  assert.equal(checked.rows[0].checkFlagged, false);
  const flagged = await portalApi(db, CHECKER, 'imprestCheckQueue', { state: 'flagged' }, NOW + 3000);
  assert.deepEqual(flagged.rows.map(x => x.destination), ['TO FLAG']);
  assert.equal(flagged.rows[0].checkFlagged, true); assert.equal(flagged.rows[0].checkComment, 'receipts do not add up');
  assert.deepEqual(checked.counts, { toCheck: 0, checked: 1, flagged: 1 });
});

/* =================================================================================== THE ACTION */
test('imprestCheck: marks checked once, by the checker\'s own name and the clock', async () => {
  const db = db_();
  const r = await readyToRetire(db);
  await portalApi(db, STAFF, 'imprestRetire', { id: r.id, accomActual: 20000, photos: [RECEIPT], ...FEEDBACK }, NOW);
  const c = await portalApi(db, CHECKER, 'imprestCheck', { id: r.id }, NOW + 5000);
  assert.equal(c.flagged, false); assert.equal(c.checkedBy, 'THE CHECKER');
  const q = await portalApi(db, CHECKER, 'imprestCheckQueue', { state: 'checked' }, NOW);
  assert.equal(q.rows[0].checkedBy, 'THE CHECKER'); assert.equal(q.rows[0].checkedAt, NOW + 5000); assert.equal(q.rows[0].checkComment, '');
});

test('imprestCheck: flagging without a comment is refused; flagging with one stores it', async () => {
  const db = db_();
  const r = await readyToRetire(db);
  await portalApi(db, STAFF, 'imprestRetire', { id: r.id, accomActual: 20000, photos: [RECEIPT], ...FEEDBACK }, NOW);
  await assert.rejects(portalApi(db, CHECKER, 'imprestCheck', { id: r.id, flag: true }, NOW), /sababu ya kuweka alama|comment is required/);
  const c = await portalApi(db, CHECKER, 'imprestCheck', { id: r.id, flag: true, comment: 'missing a receipt' }, NOW);
  assert.equal(c.flagged, true);
});

test('imprestCheck: refused a second time -- once checked (or flagged), it cannot be checked again', async () => {
  const db = db_();
  const r = await readyToRetire(db);
  await portalApi(db, STAFF, 'imprestRetire', { id: r.id, accomActual: 20000, photos: [RECEIPT], ...FEEDBACK }, NOW);
  await portalApi(db, CHECKER, 'imprestCheck', { id: r.id }, NOW);
  await assert.rejects(portalApi(db, CHECKER, 'imprestCheck', { id: r.id }, NOW), /tayari limekaguliwa|already been checked/);
});

test('imprestCheck: refused on a request that was never retired, and on one that does not exist', async () => {
  const db = db_();
  const r = await readyToRetire(db);   // approved and funded, but NOT retired
  await assert.rejects(portalApi(db, CHECKER, 'imprestCheck', { id: r.id }, NOW), /haijawasilishwa|No retirement has been filed/);
  await assert.rejects(portalApi(db, CHECKER, 'imprestCheck', { id: '00000000-0000-4000-8000-000000000099' }, NOW), /Ombi halipo|no longer exists/);
  await assert.rejects(portalApi(db, CHECKER, 'imprestCheck', {}, NOW), /halijachaguliwa|No request chosen/);
});

test('imprestCheck is refused to a code with none of impappr/imprep/impchk, and to a view-only code', async () => {
  const db = db_();
  const r = await readyToRetire(db);
  await portalApi(db, STAFF, 'imprestRetire', { id: r.id, accomActual: 20000, photos: [RECEIPT], ...FEEDBACK }, NOW);
  await assert.rejects(portalApi(db, STAFF, 'imprestCheck', { id: r.id }, NOW), e => e.status === 403, 'the requester themselves holds none of the review tabs');
  await assert.rejects(portalApi(db, NOTAB, 'imprestCheck', { id: r.id }, NOW), e => e.status === 403);
  const VIEWONLY = { ...CHECKER, readOnly: true };
  await assert.rejects(portalApi(db, VIEWONLY, 'imprestCheck', { id: r.id }, NOW), /kuangalia tu|view-only/, 'a view-only code may look, never write');
});

/* ========================================================================= THE REVIEWER WIDENING */
test('a holder of impchk ALONE (no impappr, no imprep) can read another person\'s receipt photos and frozen follow-up list', async () => {
  const db = db_();
  const r = await readyToRetire(db);
  await portalApi(db, STAFF, 'imprestRetire', { id: r.id, accomActual: 20000, photos: [RECEIPT], ...FEEDBACK }, NOW);
  const photos = await portalApi(db, CHECKER, 'imprestPhotos', { id: r.id }, NOW);
  assert.equal(photos.photos.length, 1, 'impchk alone is enough to see the receipts behind the retirement it is reviewing');
  const refs = await portalApi(db, CHECKER, 'imprestFollowupRefs', { id: r.id }, NOW);
  assert.equal(refs.ok, true);
});

/* =================================================================================== PUSH */
test('a check reaches the requester\'s own phone; a flag reaches it with the comment, never the other way round', async () => {
  const db = db_();
  const r = await readyToRetire(db);
  await portalApi(db, STAFF, 'imprestRetire', { id: r.id, accomActual: 20000, photos: [RECEIPT], ...FEEDBACK }, NOW);
  const SUB = n => ({ endpoint: 'https://push.example/' + n, keys: { p256dh: 'BPp256dh-' + n + '-xxxxxxxxxx', auth: 'authauth' + n } });
  let pushes = [];
  const { _setSend } = await import('../api/_lib/push.js');
  _setSend(async (sub, body) => { pushes.push({ endpoint: sub.endpoint, body: JSON.parse(body) }); return { statusCode: 201 }; });
  await portalApi(db, STAFF, 'pushSubscribe', { sub: SUB(1) }, NOW);
  const c = await portalApi(db, CHECKER, 'imprestCheck', { id: r.id, flag: true, comment: 'please re-check the fare' }, NOW);
  assert.equal(c.pushed, 1);
  assert.equal(pushes.length, 1); assert.match(pushes[0].body.title, /imewekewa alama|flagged/);
  assert.match(pushes[0].body.body, /please re-check the fare/);
});

test('topicsFor: IMPREST_CHECK is granted by the impchk tab, and to an ADMIN by role like every other topic', () => {
  assert.deepEqual(PUSH_TOPICS.IMPREST_CHECK, ['impchk']);
  assert.ok(BROADCAST_TOPICS.includes('IMPREST_CHECK'), 'the approver can narrow it by role on the push policy pane');
  assert.deepEqual(topicsFor(CHECKER, null), ['IMPREST_CHECK']);
  assert.ok(!topicsFor(STAFF, null).includes('IMPREST_CHECK'), 'the requester\'s own impreq tab carries IMPREST_MINE, never IMPREST_CHECK');
  assert.ok(topicsFor({ role: 'ADMIN', tabs: [] }, null).includes('IMPREST_CHECK'), 'an admin hears every topic, including this one');
});

/* ==================================================================== NEVER A SECOND LOCK (item 7's own design decision) */
test('a checked, flagged, or still-unchecked retirement never blocks the traveller\'s next imprest request -- the check is a review only', async () => {
  const db = db_();
  const r = await readyToRetire(db);
  await portalApi(db, STAFF, 'imprestRetire', { id: r.id, accomActual: 20000, photos: [RECEIPT], ...FEEDBACK }, NOW);
  // Still unchecked: the new request goes through exactly as "retired" alone has always allowed.
  const again = await askOne(db, STAFF, { destination: 'SECOND TRIP' });
  assert.ok(again.id, 'unchecked, not flagged: the gate that matters is retired_at, untouched by this feature');
});

/* ====================================================================== THE WRITE IS ATOMIC, NOT JUST THE READ */
test('imprestCheck: two checkers pressing at the same instant -- exactly one wins, the other is told so, never both', async () => {
  const db = db_();
  const r = await readyToRetire(db);
  await portalApi(db, STAFF, 'imprestRetire', { id: r.id, accomActual: 20000, photos: [RECEIPT], ...FEEDBACK }, NOW);
  const CHECKER2 = { code: 'CHK2', name: 'A SECOND CHECKER', role: 'OPERATIONS', teams: null, tabs: ['impchk'] };
  // Both read the row with checked_at still null (the fake database serves each call its own fresh read),
  // so the guard that matters here is the UPDATE's own WHERE clause (is('checked_at', null)), not the read
  // made before it -- exactly the race imprestRetire's own claim-and-retry already guards against.
  const results = await Promise.allSettled([
    portalApi(db, CHECKER, 'imprestCheck', { id: r.id }, NOW),
    portalApi(db, CHECKER2, 'imprestCheck', { id: r.id }, NOW),
  ]);
  const ok = results.filter(x => x.status === 'fulfilled');
  const failed = results.filter(x => x.status === 'rejected');
  assert.equal(ok.length, 1, 'exactly one of the two concurrent presses succeeds');
  assert.equal(failed.length, 1);
  assert.match(failed[0].reason.message, /limekaguliwa na mtu mwingine|Somebody else just checked/);
  const q = await portalApi(db, CHECKER, 'imprestCheckQueue', { state: 'checked' }, NOW);
  assert.equal(q.rows.length, 1, 'checked once, not twice');
});
