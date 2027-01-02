// THE PICTURES OF A FOLLOW-UP IMPREST (handbook Part 243).
//
//   "Photos capturing in customer cards shouldn't be there unless the card has been opened from /
//    during imprest filling" -- the owner, 19 Dec 2026.
//   "So on assigned customers one must followup and submit pictures and comments where the pictures
//    of customer and guarantor will be taken by opening system camera" -- the owner, 12 Dec 2026.
//
// Part 221 put two camera buttons on every customer sheet of HOPE Calls. They are gone from there
// (test/call.test.mjs holds the phone's side). A picture of a customer or of their guarantor is
// taken on a customer card that was opened from a follow-up imprest's own list, by the person
// whose imprest it is, while the trip is open, for a customer that list names. What this file
// holds, through the real portal door:
//   1. who may take a picture, and when (one definition, asked by the list and by the save);
//   2. what is stored (under the imprest, the customer's REF and the LIST's team, by NAME), and
//      what the list, the per-customer list and the single picture answer;
//   3. every refusal writes nothing;
//   4. who may read: the requester's own, a reviewer's any, a stranger's none; a picture id of
//      another imprest opens nothing;
//   5. a view-only code changes nothing;
//   6. a book without db/RUN-ME-117 (the column) or without the pictures table at all: nothing
//      throws, the answers say that pictures are not switched on and name the file;
//   7. the cost, counted; and that neither /api/upload nor /api/call knows any of it;
//   8. the pages: the phone's sheet has no camera; the imprest screen's own code RUN on stand-ins
//      (the list's rows, the card opener, the picture box in each of its states).
// The walk in a real browser, with a real (fake-device) camera, is
// tools/browser-checks/portal-imprest-followup-photos.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');
const read = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');

const TODAY = '2026-12-10';   // a Thursday
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const WD = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const wdOf = d => WD[new Date(d + 'T12:00:00Z').getUTCDay()];
const DISB = addDays(TODAY, -70);   // ten weeks earlier: every customer's cycle day is today
const NOW = Date.parse(TODAY + 'T12:00:00Z');

/* The customers: a REF whose docket can be read (its digits less the track), so that the picture's docket key can be checked. */
const REFS = { C1: '1300456781', C2: '1300456791', C3: '1300456801', D1: '1300457001' };
function row(ref, team, days, type) {
  return { ref, full_name: 'CUSTOMER ' + ref, contact: '0712000000', guarantor_name: 'GUARANTOR ' + ref, guarantor_contact: '0713000000',
    team, arrears: 10000, balance: 10000, ds: '3-12', dc: 1, days_elapsed: days,
    status: 'Partial Defaulter', disb_date: DISB, expire_date: addDays(DISB, 91), chronic_date: addDays(DISB, 105),
    other_inst: 5000, snapshot_type: type, weekday: wdOf(TODAY), snapshot_date: TODAY,
    upload_batch: type[0] + TODAY + '#1', created_at: TODAY + (type === 'initial' ? 'T03:30:00Z' : 'T09:00:00Z') };
}
function tables() {
  const deck = [];
  for (const [ref, team, days] of [[REFS.C1, 'TEAM A', 1], [REFS.C2, 'TEAM A', 3], [REFS.C3, 'TEAM A', 5], [REFS.D1, 'TEAM B', 5]]) {
    deck.push(row(ref, team, days, 'initial'), row(ref, team, days, 'current'));
  }
  return {
    teams: [{ team: 'TEAM A', zone: 'ZONE X', gmo: 'LEADER ONE', manager: 'LEADER TWO', bike: 'BIKE ONE' },
      { team: 'TEAM B', zone: 'ZONE X', gmo: 'LEADER ONE', manager: 'LEADER THREE', bike: 'BIKE TWO' }],
    settings: [], access_codes: [], roles: [],
    imprest_roles: [{ role: 'FIELD OFFICER', accommodation_per_day: 20000, updated_by: 'A', updated_at: TODAY + 'T00:00:00Z' }],
    imprest_requests: [], imprest_retirements: [], imprest_photos: [], imprest_followup_refs: [], followup_photos: [],
    defaulter_snapshots: deck, repayment_snapshots: [], followup_status: [], followup_comments: [], call_logs: [], call_users: [],
  };
}

/* The sign-in codes are marker words: none of them may ever appear in an answer or in a stored picture's row. */
const STAFF = { code: 'CODE-S1-SECRET', name: 'JOHN OFFICER', role: 'FIELD OFFICER', teams: null, tabs: ['impreq'] };
const OTHER = { code: 'CODE-S2-SECRET', name: 'MARY OFFICER', role: 'FIELD OFFICER', teams: null, tabs: ['impreq'] };
const GM = { code: 'CODE-GM-SECRET', name: 'THE GM', role: 'GM', teams: null, tabs: ['impappr'] };
const REP = { code: 'CODE-AC-SECRET', name: 'THE ACCOUNTANT', role: 'FINANCE', teams: null, tabs: ['imprep'] };
const CHECKER = { code: 'CODE-CK-SECRET', name: 'THE CHECKER', role: 'HOPE ADMIN', teams: null, tabs: ['impchk'] };
const AUDITOR = { code: 'CODE-AU-SECRET', name: 'THE AUDITOR', role: 'AUDITOR', teams: null, tabs: ['impreq', 'impappr', 'imprep'], readOnly: true };
const NOTAB = { code: 'CODE-NT-SECRET', name: 'NOBODY', role: 'NOTHING', teams: null, tabs: [] };

const JPEG = 'data:image/jpeg;base64,' + '/9j/'.repeat(400);          // 1,200 bytes
const JPEG2 = 'data:image/jpeg;base64,' + '/9j/'.repeat(500);         // 1,500 bytes
const PNG = 'data:image/png;base64,' + 'iVBO'.repeat(450);            // 1,350 bytes
const TOO_BIG = 'data:image/jpeg;base64,' + '/9j/'.repeat(120000);    // 360,000 bytes, over the 350 KB ceiling
const TOO_SMALL = 'data:image/jpeg;base64,' + '/9j/'.repeat(100);     // 300 bytes
const RECEIPT = JPEG;

const ask = (db, user, extra) => portalApi(db, user, 'imprestRequest', Object.assign({
  fullName: user.name, email: 'someone@x.com', imprestRole: 'field officer', travelDate: TODAY,
  purpose: 'a follow-up trip', accomDays: 1, purposeKind: 'FOLLOWUP', scopeKind: 'TEAM', scopeValue: 'TEAM A',
}, extra || {}), NOW);
/** A follow-up imprest of TEAM A's three customers, approved (its trip is open). */
async function openTrip(db, user) {
  const r = await ask(db, user || STAFF);
  assert.equal(r.followup.count, 3, 'the imprest was filed with its three customers');
  await portalApi(db, GM, 'imprestDecide', { id: r.id, approve: true, approvedAmount: 20000 }, NOW);
  return r.id;
}
const refs = (db, user, id) => portalApi(db, user, 'imprestFollowupRefs', { id }, NOW);
const add = (db, user, id, ref, party, photo, extra) => portalApi(db, user, 'imprestFollowupPhotoAdd', Object.assign({ id, ref, party, photo: photo || JPEG }, extra || {}), NOW);
const refusal = async p => { try { await p; return null; } catch (e) { return String((e && e.message) || e); } };
/** Every table asked of, in order. */
function counting(db) {
  const names = [];
  const from = db.from.bind(db);
  db.from = n => { names.push(n); return from(n); };
  return names;
}

/* ============================================================ 1. WHO MAY TAKE A PICTURE, AND WHEN */
test('the list says who may take a picture now: the requester, on an approved imprest that is not retired -- and nobody else, at no other time', async () => {
  const db = fakeDb(tables());
  const r = await ask(db, STAFF);
  assert.equal((await refs(db, STAFF, r.id)).canShoot, false, 'pending: the trip has not been approved');
  await portalApi(db, GM, 'imprestDecide', { id: r.id, approve: true, approvedAmount: 20000 }, NOW);
  const mine = await refs(db, STAFF, r.id);
  assert.equal(mine.canShoot, true, 'approved and not retired: the requester may');
  assert.equal(mine.photosReady, true);
  assert.equal(mine.rows.length, 3);
  for (const who of [GM, REP, CHECKER]) assert.equal((await refs(db, who, r.id)).canShoot, false, who.name + ' reads the list and takes no picture');
  assert.match(await refusal(refs(db, OTHER, r.id)), /Ombi halipo|no longer exists/, 'another requester is told what a missing request is told');
  // Funded, then retired: the trip is closed and so are its pictures.
  await portalApi(db, REP, 'imprestFund', { id: r.id, amount: 20000 }, NOW);
  assert.equal((await refs(db, STAFF, r.id)).canShoot, true, 'funded changes nothing: the trip is still open');
  await portalApi(db, STAFF, 'imprestRetire', { id: r.id, accomActual: 20000, photos: [RECEIPT],
    officerFeedback: 'Visited the three customers.', customerFeedback: 'Two promised to pay.' }, NOW);
  assert.equal((await refs(db, STAFF, r.id)).canShoot, false, 'retired: closed');
  assert.match(await refusal(add(db, STAFF, r.id, REFS.C1, 'C')), /imeshafanyiwa retirement|already retired/, 'and the save says the same');
  // A request that was rejected is not open either.
  const r2 = await ask(db, OTHER);
  await portalApi(db, GM, 'imprestDecide', { id: r2.id, approve: false, comment: 'Not this week.' }, NOW);
  assert.equal((await refs(db, OTHER, r2.id)).canShoot, false, 'rejected: never open');
  assert.match(await refusal(add(db, OTHER, r2.id, REFS.C1, 'C')), /baada ya imprest kuidhinishwa|once the imprest is approved/);
});

/* ================================================================================= 2. WHAT IS STORED */
test('a picture is one new row under the imprest, the REF and the LIST\'s team, by NAME; the list counts it; the customer\'s own list and the single picture answer it', async () => {
  const db = fakeDb(tables());
  const id = await openTrip(db);
  assert.deepEqual(await add(db, STAFF, id, REFS.C1, 'C', JPEG, { cameraLabel: 'back camera', team: 'TEAM B' }), { ok: true, stored: true, party: 'C' });
  await portalApi(db, STAFF, 'imprestFollowupPhotoAdd', { id, ref: REFS.C1, party: 'G', photo: PNG }, NOW + 60000);
  await portalApi(db, STAFF, 'imprestFollowupPhotoAdd', { id, ref: REFS.C1, party: 'C', photo: JPEG2 }, NOW + 120000);
  await portalApi(db, STAFF, 'imprestFollowupPhotoAdd', { id, ref: REFS.C2, party: 'X', photo: JPEG }, NOW + 180000);
  const stored = db._dump('followup_photos');
  assert.equal(stored.length, 4, 'four presses, four rows: nothing is replaced');
  const first = stored[0];
  assert.equal(first.imprest_id, id, 'under the imprest');
  assert.equal(first.ref, REFS.C1);
  assert.equal(first.team, 'TEAM A', 'the team is the LIST\'s, never the one the page sent');
  assert.equal(first.party, 'C');
  assert.equal(first.photo, JPEG, 'the picture exactly as sent');
  assert.equal(first.photo_bytes, 1200);
  assert.equal(first.camera_label, 'back camera');
  assert.equal(first.taken_by, 'JOHN OFFICER', 'by name');
  assert.equal(first.taken_at, new Date(NOW).toISOString());
  assert.equal(first.docket_key, '130045678', 'and under the customer\'s docket, as a note and a pin are');
  assert.equal(stored[3].party, 'C', 'a party that is neither C nor G is the customer');
  assert.ok(!JSON.stringify(stored).includes('SECRET'), 'no sign-in code is ever stored with a picture');

  const list = await refs(db, STAFF, id);
  const byRef = Object.fromEntries(list.rows.map(x => [x.ref, x]));
  assert.deepEqual([byRef[REFS.C1].pc, byRef[REFS.C1].pg], [2, 1], 'two of the customer, one of the guarantor');
  assert.deepEqual([byRef[REFS.C2].pc, byRef[REFS.C2].pg], [1, 0]);
  assert.deepEqual([byRef[REFS.C3].pc, byRef[REFS.C3].pg], [0, 0], 'a customer with none says none');
  assert.ok(!JSON.stringify(list).includes('base64'), 'the list never carries a picture');

  const one = await portalApi(db, STAFF, 'imprestFollowupPhotos', { id, ref: REFS.C1 }, NOW);
  assert.equal(one.photosReady, true); assert.equal(one.canShoot, true);
  assert.deepEqual(one.items.map(p => [p.party, p.bytes, p.by]), [['C', 1500, 'JOHN OFFICER'], ['G', 1350, 'JOHN OFFICER'], ['C', 1200, 'JOHN OFFICER']], 'newest first');
  assert.ok(one.items.every(p => p.ref === REFS.C1), 'only that customer\'s');
  assert.deepEqual(Object.keys(one.items[0]).sort(), ['at', 'by', 'bytes', 'id', 'party', 'ref'], 'who, when, how big -- never the picture');
  const all = await portalApi(db, STAFF, 'imprestFollowupPhotos', { id }, NOW);
  assert.equal(all.items.length, 4, 'with no REF: the whole imprest\'s');

  const pic = await portalApi(db, STAFF, 'imprestFollowupPhoto', { id, photoId: one.items[1].id }, NOW);
  assert.equal(pic.photo, PNG, 'the picture itself, exactly as it was sent');
  assert.equal(pic.party, 'G'); assert.equal(pic.by, 'JOHN OFFICER'); assert.equal(pic.ref, REFS.C1);
  for (const answer of [list, one, all, pic]) assert.ok(!JSON.stringify(answer).includes('SECRET'), 'no answer carries a sign-in code');
});

/* ======================================================================== 3. EVERY REFUSAL WRITES NOTHING */
test('refused, with nothing written: not a picture, too large, too small, no REF, no request, a customer not on this imprest\'s list', async () => {
  const db = fakeDb(tables());
  const id = await openTrip(db);
  for (const bad of ['not a photo', 'data:image/gif;base64,AAAA', 'data:image/jpeg;base64,', 'data:image/jpeg;base64,@@@@', 'data:text/html;base64,' + '/9j/'.repeat(400), '/9j/'.repeat(400)]) {
    assert.match(await refusal(add(db, STAFF, id, REFS.C1, 'C', bad)), /Picha si halali|not a valid picture/, 'refused: ' + bad.slice(0, 30));
  }
  assert.match(await refusal(portalApi(db, STAFF, 'imprestFollowupPhotoAdd', { id, ref: REFS.C1, party: 'C', photo: '' }, NOW)), /Picha si halali|not a valid picture/, 'no picture at all');
  assert.match(await refusal(add(db, STAFF, id, REFS.C1, 'C', TOO_BIG)), /kubwa mno|too large/);
  assert.match(await refusal(add(db, STAFF, id, REFS.C1, 'C', TOO_SMALL)), /ndogo mno|too small/);
  assert.match(await refusal(add(db, STAFF, id, '', 'C')), /Mteja hajachaguliwa|No customer chosen/);
  assert.match(await refusal(add(db, STAFF, 'not-a-uuid', REFS.C1, 'C')), /Ombi halijachaguliwa|No request chosen/);
  assert.match(await refusal(add(db, STAFF, '11111111-2222-3333-4444-555555555555', REFS.C1, 'C')), /Ombi halipo|no longer exists/, 'a request that does not exist');
  // D1 is a real defaulter of TEAM B: it is on no list of this imprest (TEAM A's), so no picture of it is this imprest's.
  assert.match(await refusal(add(db, STAFF, id, REFS.D1, 'C')), /hayupo kwenye orodha ya imprest hii|not on this imprest's list/);
  assert.match(await refusal(add(db, STAFF, id, REFS.C1 + ' ', 'C')) || 'accepted', /accepted/, 'a REF with a blank at its end is the same REF');
  assert.equal(db._dump('followup_photos').length, 1, 'only the one accepted press was stored');
});

test('refused, with nothing written: somebody else\'s imprest, and a reviewer -- only the person whose imprest it is takes its pictures', async () => {
  const db = fakeDb(tables());
  const id = await openTrip(db);
  assert.match(await refusal(add(db, OTHER, id, REFS.C1, 'C')), /Ombi halipo|no longer exists/, 'another requester learns nothing of whose it is');
  // A person who holds BOTH the request pane and a review pane, looking at somebody else's imprest: a reviewer, not its requester.
  const BOTH = { code: 'CODE-B-SECRET', name: 'A REVIEWER WHO ALSO TRAVELS', role: 'GM', teams: null, tabs: ['impreq', 'impappr'] };
  assert.match(await refusal(add(db, BOTH, id, REFS.C1, 'C')), /aliyeomba imprest hii tu|Only the person whose imprest this is/);
  // The review panes alone do not open the save at all (the door's own gate: impreq).
  for (const who of [GM, REP, CHECKER, NOTAB]) assert.ok(await refusal(add(db, who, id, REFS.C1, 'C')), who.name + ' is refused');
  // THE DOOR'S OWN GATE (FN_TAB: the request pane alone). The imprest's own requester, signed in with the same code after the request pane was
  // taken from them, or holding review panes only, is refused AT THE DOOR: the function is never asked whose imprest it is.
  for (const tabs of [['impappr'], ['imprep', 'impchk'], []]) {
    const said = await refusal(add(db, { ...STAFF, tabs }, id, REFS.C1, 'C'));
    assert.match(String(said), /not open to your role yet[\s\S]*\(imprestFollowupPhotoAdd\)/, 'the requester without the request pane [' + tabs.join(',') + '] is refused by the door: ' + said);
  }
  assert.equal(db._dump('followup_photos').length, 0);
});

/* ================================================================================ 4. WHO MAY READ */
test('reading: the requester their own, a reviewer any, a stranger none; a picture is opened by its id AND its imprest, so an id from elsewhere opens nothing', async () => {
  const db = fakeDb(tables());
  const id = await openTrip(db);
  await add(db, STAFF, id, REFS.C1, 'C');
  const id2 = await openTrip(db, OTHER);
  await add(db, OTHER, id2, REFS.C2, 'G', PNG);
  const mine = await portalApi(db, STAFF, 'imprestFollowupPhotos', { id, ref: REFS.C1 }, NOW);
  const theirs = await portalApi(db, OTHER, 'imprestFollowupPhotos', { id: id2 }, NOW);
  assert.equal(mine.items.length, 1); assert.equal(theirs.items.length, 1);
  for (const who of [GM, REP, CHECKER]) {
    const got = await portalApi(db, who, 'imprestFollowupPhotos', { id, ref: REFS.C1 }, NOW);
    assert.equal(got.items.length, 1, who.name + ' reads any imprest\'s pictures');
    assert.equal(got.canShoot, false, 'and takes none');
    assert.equal((await portalApi(db, who, 'imprestFollowupPhoto', { id, photoId: mine.items[0].id }, NOW)).photo, JPEG);
  }
  assert.match(await refusal(portalApi(db, OTHER, 'imprestFollowupPhotos', { id }, NOW)), /Ombi halipo|no longer exists/, 'a requester reads nobody else\'s');
  assert.match(await refusal(portalApi(db, OTHER, 'imprestFollowupPhoto', { id, photoId: mine.items[0].id }, NOW)), /Ombi halipo|no longer exists/);
  assert.ok(await refusal(portalApi(db, NOTAB, 'imprestFollowupPhotos', { id }, NOW)), 'a person with no imprest pane is refused at the door');
  // An id learnt from one imprest opens nothing under another: STAFF asks for OTHER's picture under their OWN imprest.
  assert.match(await refusal(portalApi(db, STAFF, 'imprestFollowupPhoto', { id, photoId: theirs.items[0].id }, NOW)), /Picha haipo|no longer exists/);
  assert.match(await refusal(portalApi(db, STAFF, 'imprestFollowupPhoto', { id, photoId: 'not-a-uuid' }, NOW)), /Picha haijachaguliwa|No picture chosen/);
  // A picture taken before Part 243 (no imprest) is no imprest's: it is on no list and opens under none.
  db._dump('followup_photos').push({ id: '99999999-aaaa-bbbb-cccc-000000000001', ref: REFS.C1, party: 'C', photo: JPEG, photo_bytes: 1200, taken_by: 'AN OFFICER', taken_at: TODAY + 'T08:00:00Z' });
  assert.equal((await portalApi(db, STAFF, 'imprestFollowupPhotos', { id, ref: REFS.C1 }, NOW)).items.length, 1, 'not listed under the imprest');
  assert.match(await refusal(portalApi(db, STAFF, 'imprestFollowupPhoto', { id, photoId: '99999999-aaaa-bbbb-cccc-000000000001' }, NOW)), /Picha haipo|no longer exists/);
  assert.deepEqual((await refs(db, STAFF, id)).rows.find(x => x.ref === REFS.C1).pc, 1, 'and not counted on its list');
});

/* ============================================================================ 5. THE VIEW-ONLY WALL */
test('a view-only code changes nothing: the save is on the wall (AUDITED), and reading is as for anybody', async () => {
  const { AUDITED } = await import('../api/_lib/audit.js');
  assert.ok(AUDITED.has('imprestFollowupPhotoAdd'), 'the one write is named on the wall');
  assert.ok(!AUDITED.has('imprestFollowupPhotos') && !AUDITED.has('imprestFollowupPhoto'), 'the two reads are not');
  const db = fakeDb(tables());
  const id = await openTrip(db);
  assert.match(await refusal(add(db, AUDITOR, id, REFS.C1, 'C')), /kuangalia tu|view-only/);
  assert.equal(db._dump('followup_photos').length, 0);
  assert.equal((await portalApi(db, AUDITOR, 'imprestFollowupPhotos', { id }, NOW)).items.length, 0, 'a view-only reviewer still reads');
});

/* ========================================================== 6. A BOOK WITHOUT THE MIGRATION NEVER FAILS */
test('before db/RUN-ME-117 (no imprest_id column) and before any pictures table: the list opens and says so, a press stores nothing and names the file, nothing throws', async () => {
  for (const [what, opts] of [['the column is missing', { missingColumns: { followup_photos: ['imprest_id'] } }], ['the table is missing', { missingTables: ['followup_photos'] }]]) {
    const db = fakeDb(tables(), opts);
    const id = await openTrip(db);
    const list = await refs(db, STAFF, id);
    assert.equal(list.rows.length, 3, what + ': the customers are still listed');
    assert.equal(list.photosReady, false, what + ': pictures are not switched on');
    assert.equal(list.canShoot, false, what + ': so no camera button is offered');
    assert.match(list.photosNote, /db\/RUN-ME-117-imprest-followup-photos\.sql/, what + ': the file is named');
    assert.match(list.photosNote, /bado hazijawashwa/); assert.match(list.photosNote, /not switched on yet/);
    assert.deepEqual([list.rows[0].pc, list.rows[0].pg], [0, 0]);
    const press = await add(db, STAFF, id, REFS.C1, 'C');
    assert.deepEqual(press, { ok: true, stored: false, pending: 'MIGRATION', note: list.photosNote }, what + ': a press says the same sentence and stores nothing');
    const one = await portalApi(db, STAFF, 'imprestFollowupPhotos', { id, ref: REFS.C1 }, NOW);
    assert.deepEqual(one, { ok: true, items: [], photosReady: false, photosNote: list.photosNote, canShoot: false });
    assert.match(await refusal(portalApi(db, STAFF, 'imprestFollowupPhoto', { id, photoId: '99999999-aaaa-bbbb-cccc-000000000001' }, NOW)), /RUN-ME-117/);
    assert.equal(db._dump('followup_photos').length, 0);
  }
  // The file itself: one table made if it is not there, one column, one index, and it prints what it found.
  const sql = read('../db/RUN-ME-117-imprest-followup-photos.sql');
  assert.match(sql, /create table if not exists public\.followup_photos \(/);
  assert.match(sql, /alter table public\.followup_photos add column if not exists imprest_id uuid;/);
  assert.match(sql, /create index if not exists idx_fu_photos_imprest on public\.followup_photos\(imprest_id, ref\);/);
  assert.match(sql, /alter table public\.followup_photos enable row level security;/);
  assert.match(sql, /-- END OF RUN-ME-117\n$/);
  const made106 = /create table if not exists public\.followup_photos \(([^;]*)\);/.exec(read('../db/RUN-ME-106-followup-photos.sql'))[1];
  const made117 = /create table if not exists public\.followup_photos \(([^;]*)\);/.exec(sql)[1];
  assert.equal(made117, made106, 'where RUN-ME-106 was never run, this file makes the very table that file makes');
  const { typedPasteProblems } = await import('../tools/paste-checks/lint.mjs');
  assert.deepEqual(typedPasteProblems(sql), [], 'and it has the shape a paste into the SQL editor survives');
});

test('without the follow-up list table (db/RUN-ME-107) there is no card to open: the list says not ready and a press is refused with that file\'s name', async () => {
  const db = fakeDb(tables(), { missingTables: ['imprest_followup_refs'] });
  const r = await ask(db, STAFF);
  await portalApi(db, GM, 'imprestDecide', { id: r.id, approve: true, approvedAmount: 20000 }, NOW);
  assert.equal((await refs(db, STAFF, r.id)).notReady, true);
  assert.match(await refusal(add(db, STAFF, r.id, REFS.C1, 'C')), /RUN-ME-107/);
  assert.equal(db._dump('followup_photos').length, 0);
});

/* ======================================================================================= 7. THE COST */
test('COST (CLAUDE.md section 1): the list is three reads, a press two reads and one insert, a customer\'s list two, a picture two; no list reads a picture; neither sacred path knows any of it', async () => {
  const db = fakeDb(tables());
  const id = await openTrip(db);
  await add(db, STAFF, id, REFS.C1, 'C');
  let names = counting(db);
  await refs(db, STAFF, id);
  assert.deepEqual(names.sort(), ['followup_photos', 'imprest_followup_refs', 'imprest_requests'], 'the list: the request, its customers, its pictures\' two columns');
  names.length = 0;
  await add(db, STAFF, id, REFS.C2, 'G', PNG);
  assert.deepEqual(names.filter(n => n !== 'audit_log').sort(), ['followup_photos', 'imprest_followup_refs', 'imprest_requests'], 'a press: the request, the customer on its list, one insert');
  assert.equal(names.filter(n => n === 'followup_photos').length, 1, 'the pictures table is written once and read not at all');
  names.length = 0;
  await portalApi(db, STAFF, 'imprestFollowupPhotos', { id, ref: REFS.C1 }, NOW);
  assert.deepEqual(names.sort(), ['followup_photos', 'imprest_requests']);
  names.length = 0;
  const one = await portalApi(db, STAFF, 'imprestFollowupPhotos', { id }, NOW);
  await portalApi(db, STAFF, 'imprestFollowupPhoto', { id, photoId: one.items[0].id }, NOW);
  // What each read asks the pictures table for: only the single-picture read names the picture column.
  const server = read('../api/_lib/imprest.js');
  const selects = [...server.matchAll(/from\('followup_photos'\)\.select\('([^']+)'\)/g)].map(m => m[1]);
  assert.deepEqual(selects, ['ref, party', 'id, ref, party, taken_by, taken_at, photo_bytes', 'id, ref, party, photo, taken_by, taken_at, photo_bytes'], 'three reads of the pictures table, in the order list, customer, picture');
  assert.equal(selects.filter(s => /\bphoto\b/.test(s)).length, 1, 'and exactly one of them reads a picture: the one that opens it');
  // The sacred paths.
  for (const f of ['../api/upload.js', '../api/call.js', '../api/_lib/call-core.js']) {
    const code = noComments(read(f));
    assert.ok(code.length > 300 && /export/.test(code), f + ' was read');
    assert.ok(!/imprestFollowupPhoto|imprest_followup_refs|imprest_id|followup_photos/.test(code), f + ' reads and writes no picture, and knows nothing of the imprest\'s');
  }
});

/* ================================================================================== 8. THE PAGES */
const CALL = read('../public/call.html');
const APP = read('../public/app.html');
const MOD = read('../public/mod/imprest.js');
const CAM = read('../public/mod/followupphoto.js');
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test('the phone\'s customer sheet has no camera button, no picture list and no camera code; its build stamp moved', () => {
  const code = noComments(CALL);
  for (const gone of ['fpBtnC', 'fpBtnG', 'fpList', 'fpView', 'fpScript_', 'fpRefresh_', 'wireFpButtons_', 'followupphoto', 'api_callFollowupPhoto', 'Picha ya mteja', 'Picha ya mdhamini']) {
    assert.ok(!code.includes(gone), 'public/call.html still has ' + gone);
  }
  assert.ok(!/\.fpRow|\.fpBtn|\.fpItem/.test(CALL), 'nor their styles');
  // "moved" is a date at or after the change, whatever year it is: a pattern of December stamps alone went red on the first change of January
  assert.ok(((/var CALL_BUILD = '(\d{4}-\d{2}-\d{2})-[a-z]';/.exec(CALL) || [])[1] || '') >= '2026-12-20', 'CALL_BUILD was bumped, so that every handset fetches the page without the buttons');
});

test('the camera module is the camera alone: it sends nothing, names no call function, and hands the shot to whoever asked', () => {
  const code = noComments(CAM);
  assert.ok(!/\bsrv\s*\(/.test(code), 'no request of its own');
  assert.ok(!/api_call|FP\.capture|fpRefresh_|\bDEV\b|S\.boot|S\.curDocket/.test(code), 'nothing of the call page');
  assert.match(code, /FP\.shoot = function \(opts, onShot\)/);
  assert.match(code, /navigator\.mediaDevices\.getUserMedia\(\{ video: \{ facingMode: \{ ideal: 'environment' \} \}, audio: false \}\)/, 'a live camera, never a file picker');
  assert.ok(!/type\s*=\s*['"]file['"]|capture=/.test(code), 'no file input');
  assert.match(code, /history\.pushState\(\{ hopeCam: 1 \}/, 'the back button closes the camera, not the card under it');
  assert.match(APP, /e\.state\.hopeLayer === top \|\| e\.state\.hopeCam/, 'and the portal\'s own back rule leaves the card alone when the camera closes');
  assert.match(code, /FP\.MAX_BYTES = 350 \* 1024;/);
  assert.match(read('../api/_lib/imprest.js'), /const FU_PHOTO_MAX_BYTES = 350 \* 1024;/, 'the camera shrinks to the very ceiling the server refuses above');
});

test('the core page: the picture box is drawn on a customer card ONLY when the row it was opened with carries `imp`', () => {
  const open = /function openFollowup\(r\)\{[\s\S]*?\n\}\n/.exec(APP)[0];
  assert.match(open, /'<div id="ifBox"><\/div>'/, 'the card has the (empty) box');
  assert.match(open, /if \(r\.imp && window\.impFuBox_\) impFuBox_\(r\);/, 'filled only for a card opened from an imprest');
  assert.equal((noComments(APP).match(/impFuBox_/g) || []).length, 2, 'and nowhere else in the core');
  assert.ok(!/getUserMedia|followupphoto/.test(noComments(open)), 'the card itself has no camera code');
  // Nothing in the core opens a card WITH `imp`: only the imprest module does.
  assert.ok(!/\.imp\s*=|imp:\s*\{/.test(noComments(APP)), 'the core never marks a row as opened from an imprest');
  assert.match(noComments(MOD), /row\.imp = \{ id: id, canShoot: !!d\.canShoot, photosReady: d\.photosReady !== false, photosNote: d\.photosNote \|\| '' \};/);
});

/** The imprest module's follow-up list and picture box, RUN in a sandbox with stand-ins for the page. */
function pageWorld(opts = {}) {
  const a = MOD.indexOf('var IMP_FU_LISTS_ = {};');
  const b = MOD.indexOf('function imprestDetailsDrawer_(r, opts){');
  assert.ok(a > 0 && b > a, 'the follow-up list code was not found in public/mod/imprest.js');
  const w = { els: {}, sent: [], opened: [], toasts: [], loaded: [], shots: [], closed: 0, back: 0 };
  const el = id => (w.els[id] = w.els[id] || { id, innerHTML: '', textContent: '', style: {}, disabled: false, attrs: {},
    getAttribute(k) { return this.attrs[k] == null ? null : this.attrs[k]; }, onclick: null });
  /** Reading the markup written into the box: every id in it becomes a stand-in element, with its data-ref. */
  const adopt = html => { for (const m of String(html).matchAll(/<(\w+)\b([^>]*)\bid="(\w+)"([^>]*)>/g)) { const e = el(m[3]); const d = /data-ref="([^"]*)"/.exec(m[2] + m[4]); if (d) e.attrs['data-ref'] = d[1]; } };
  const box = el('ifBox');
  Object.defineProperty(box, 'innerHTML', { get() { return this._h || ''; }, set(v) { this._h = v; for (const k of Object.keys(w.els)) if (k !== 'ifBox') delete w.els[k]; adopt(v); } });
  const ctx = {
    document: { getElementById: id => w.els[id] || null,
      querySelector: sel => (sel === '#drawer .imp-fu-open' ? (opts.noListButton ? null : { disabled: false }) : null),
      // the drawer's list boxes: one, named by the request it belongs to (data-fu)
      querySelectorAll: sel => (sel === '#drawer .imp-fu-list' ? [Object.assign(el('fuListBox'), { getAttribute: k => (k === 'data-fu' ? (opts.listFor || 'REQ-1') : null) })] : []) },
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'),
    eatDt_: v => 'EAT(' + v + ')',
    srv: (fn, args) => { w.sent.push([fn, args]); return opts.srv ? opts.srv(fn, args) : Promise.resolve({}); },
    toast: (m, bad) => w.toasts.push([m, !!bad]),
    modLoad_: name => { w.loaded.push(name); return opts.noCamera ? Promise.reject(new Error('This screen did not load (followupphoto).')) : Promise.resolve(); },
    FP: { shoot: (o, cb) => { w.shots.push(o); if (opts.shot !== null) cb(opts.shot || JPEG, 'fake camera'); } },
    S: { me: { name: 'JOHN OFFICER' } },
    openFollowup: row => { w.opened.push(row); },
    bellCardRow_: (d, ref, team, name) => ({ from: 'finder', ref, team, full_name: name, contact: '0712000000' }),
    closeDrawer: () => { w.closed++; },
    console,
  };
  vm.createContext(ctx);
  vm.runInContext(MOD.slice(a, b), ctx);
  w.ctx = ctx; w.el = el;
  return w;
}
const tick = () => new Promise(r => setTimeout(r, 0));
/** What comes out of the sandbox is of another realm (its Object is not ours): compared as plain data. */
const plain = x => JSON.parse(JSON.stringify(x));

test('the list (RUN): a row says how many pictures it has and opens its card by NUMBER; no REF and no name is ever written into a handler', async () => {
  const w = pageWorld();
  const d = { rows: [{ ref: "R'1", name: 'A "QUOTED" <NAME>', team: 'TEAM A', leader: 'LEADER ONE', pc: 2, pg: 1 }, { ref: 'R2', name: 'SECOND', team: 'TEAM A', leader: '', pc: 0, pg: 0 }], canShoot: true, photosReady: true };
  const html = w.ctx.imprestFollowupListHtml_(d, 'REQ-1');
  assert.match(html, /Picha: wateja 1 kati ya 2 wana picha/); assert.match(html, /Pictures: 1 of 2 customers have one/);
  assert.match(html, /kupiga picha zake/, 'the requester is told the card is where pictures are taken');
  assert.match(html, /Mteja 2 &middot; Mdhamini 1/); assert.match(html, /Mteja 0 &middot; Mdhamini 0/);
  assert.ok(!/<table|<tr|<td/.test(html), 'one block a customer, not a table: a table of six columns does not fit a phone');
  assert.equal((html.match(/class="imp-fu-row"/g) || []).length, 2);
  assert.match(html, /flex-wrap:wrap/, 'a row wraps instead of running off the card');
  assert.match(html, /class="btn sm ghost imp-fu-card" style="flex:0 0 auto;min-height:40px"/, 'the Open card button keeps a finger\'s height');
  assert.match(html, /R&#39;1 &middot; TEAM A &middot; Kiongozi \/ Leader: LEADER ONE/, 'REF, team and leader on one line under the name');
  assert.match(html, /<div class="mut imp-fu-sub"[^>]*>R2 &middot; TEAM A<\/div>/, 'and no leader word where the list holds none');
  const handlers = [...html.matchAll(/onclick="([^"]*)"/g)].map(m => m[1]);
  assert.deepEqual(handlers, ["imprestFuCard_('REQ-1',0,this)", "imprestFuCard_('REQ-1',1,this)"], 'a button names its row by number');
  assert.ok(!html.includes('<NAME>') && html.includes('&#60;NAME&#62;'), 'a name off a file is drawn as text');
  // A reviewer: told the card is where pictures are SEEN.
  assert.match(w.ctx.imprestFollowupListHtml_(Object.assign({}, d, { canShoot: false }), 'REQ-1'), /kuona picha zake/);
  // Pictures not switched on: the server's sentence, and a dash where a count would be.
  const off = w.ctx.imprestFollowupListHtml_({ rows: d.rows, canShoot: false, photosReady: false, photosNote: 'run db/RUN-ME-117 <now>' }, 'REQ-1');
  assert.match(off, /run db\/RUN-ME-117 &#60;now&#62;/); assert.ok(!/Mteja \d/.test(off), 'no count is claimed');
  assert.match(w.ctx.imprestFollowupListHtml_({ notReady: true }, 'REQ-1'), /RUN-ME-107/);
  assert.match(w.ctx.imprestFollowupListHtml_({ rows: [] }, 'REQ-1'), /Hakuna wateja/);
});

test('the card opener (RUN): it looks the customer up as the bell does and opens the portal\'s own card WITH `imp`; a customer the finder does not return still gets a card', async () => {
  const found = { decks: [{ ref: 'R1', name: 'FOUND ONE' }], expected: [] };
  const w = pageWorld({ srv: fn => (fn === 'findCustomer' ? Promise.resolve(found) : Promise.resolve({ rows: [{ ref: 'R1', name: 'ONE', team: 'TEAM A', leader: 'L', pc: 0, pg: 0 }, { ref: 'R2', name: 'TWO', team: 'TEAM B', leader: '', pc: 0, pg: 0 }], canShoot: true, photosReady: true })) });
  const btn = { disabled: false };
  w.ctx.imprestFollowupShow_('REQ-9', btn);
  assert.deepEqual(plain(w.sent), [], 'a list is drawn into the box of ITS request: with no such box nothing is asked');
  w.ctx.imprestFollowupShow_('REQ-1', btn);
  assert.equal(btn.disabled, true, 'the button is off while the list is read');
  await tick();
  assert.equal(btn.disabled, false);
  assert.match(w.els.fuListBox.innerHTML, /class="imp-fu-row"/, 'and the list is drawn into that box');
  assert.deepEqual(plain(w.sent[0]), ['imprestFollowupRefs', { id: 'REQ-1' }]);
  w.ctx.imprestFuCard_('REQ-1', 0, {});
  await tick();
  assert.deepEqual(plain(w.sent[1]), ['findCustomer', { q: 'R1' }], 'one look-up, by the REF');
  assert.equal(w.opened.length, 1);
  assert.equal(w.opened[0].from, 'finder', 'found: the card is the finder\'s own row');
  assert.deepEqual(plain(w.opened[0].imp), { id: 'REQ-1', canShoot: true, photosReady: true, photosNote: '' }, 'and it carries the imprest');
  w.ctx.imprestFuCard_('REQ-1', 1, {});
  await tick();
  assert.deepEqual({ team: w.opened[1].team, ref: w.opened[1].ref, full_name: w.opened[1].full_name }, { team: 'TEAM B', ref: 'R2', full_name: 'TWO' }, 'not found: a card from what the list holds');
  assert.equal(w.opened[1].imp.id, 'REQ-1');
  // The finder failing is not a reason to have no card.
  const w2 = pageWorld({ listFor: 'REQ-2', srv: fn => (fn === 'findCustomer' ? Promise.reject(new Error('offline')) : Promise.resolve({ rows: [{ ref: 'R9', name: 'NINE', team: 'T', leader: '' }], canShoot: false, photosReady: true })) });
  w2.ctx.imprestFollowupShow_('REQ-2', { disabled: false });
  await tick();
  w2.ctx.imprestFuCard_('REQ-2', 0, {});
  await tick(); await tick();
  assert.equal(w2.opened.length, 1); assert.equal(w2.opened[0].imp.canShoot, false);
  w2.ctx.imprestFuCard_('REQ-2', 7, {});
  w2.ctx.imprestFuCard_('NOPE', 0, {});
  await tick();
  assert.equal(w2.opened.length, 1, 'a row that is not there opens nothing');
});

test('the picture box (RUN): two camera buttons only where the server said the person may; a reviewer reads; a press sends the shot once and says what happened', async () => {
  const items = [{ id: 'P1', ref: 'R1', party: 'G', by: 'JOHN OFFICER', at: '2026-12-10T09:00:00Z', bytes: 204800 }];
  const answers = { imprestFollowupPhotos: () => Promise.resolve({ ok: true, photosReady: true, items }), imprestFollowupPhotoAdd: () => Promise.resolve({ ok: true, stored: true, party: 'C' }) };
  const w = pageWorld({ srv: (fn, a) => answers[fn](a) });
  const card = { ref: 'R1', team: 'TEAM A', full_name: 'ONE', imp: { id: 'REQ-1', canShoot: true, photosReady: true, photosNote: '' } };
  w.ctx.impFuBox_(card);
  const html = w.els.ifBox.innerHTML;
  assert.match(html, /Picha za ufuatiliaji wa imprest \/ Imprest follow-up pictures/);
  assert.match(html, /id="ifBtnC"[^>]*>&#128247; Picha ya mteja \/ Customer photo/); assert.match(html, /id="ifBtnG"[^>]*>&#128247; Picha ya mdhamini \/ Guarantor photo/);
  assert.match(html, /min-height:44px/, 'a finger\'s height');
  assert.ok(!/id="ifWhy"/.test(html));
  await tick();
  assert.deepEqual(plain(w.sent[0]), ['imprestFollowupPhotos', { id: 'REQ-1', ref: 'R1' }], 'the box asks for this customer\'s pictures of this imprest');
  assert.match(w.els.ifList.innerHTML, /Mdhamini \/ Guarantor &middot; JOHN OFFICER &middot; EAT\(2026-12-10T09:00:00Z\) &middot; 200 KB/);
  assert.match(w.els.ifList.innerHTML, /onclick="impFuView_\('REQ-1','P1'\)"/);
  // A press: the camera module is fetched then, the shot is sent once with the imprest, the REF and the party, and the list is read again.
  assert.deepEqual(w.loaded, [], 'no camera code before a press');
  w.els.ifBtnC.onclick();
  await tick(); await tick(); await tick();
  assert.deepEqual(w.loaded, ['followupphoto']);
  assert.deepEqual(plain(w.shots), [{ who: 'JOHN OFFICER' }], 'the name burned into the picture is the signed-in person\'s');
  const adds = w.sent.filter(x => x[0] === 'imprestFollowupPhotoAdd');
  assert.deepEqual(plain(adds), [['imprestFollowupPhotoAdd', { id: 'REQ-1', ref: 'R1', party: 'C', photo: JPEG, cameraLabel: 'fake camera' }]]);
  assert.equal(w.els.ifStatus.textContent, 'Imehifadhiwa / Saved');
  assert.deepEqual(w.toasts, [['Picha imehifadhiwa / Photo saved', false]]);
  assert.equal(w.sent.filter(x => x[0] === 'imprestFollowupPhotos').length, 2, 'the list was read again after the save');
  w.els.ifBtnG.onclick();
  await tick(); await tick(); await tick();
  assert.equal(w.sent.filter(x => x[0] === 'imprestFollowupPhotoAdd')[1][1].party, 'G');

  // A reviewer (or a closed trip): no button, and the reason; the pictures are still listed.
  const w2 = pageWorld({ srv: (fn, a) => answers[fn](a) });
  w2.ctx.impFuBox_({ ref: 'R1', imp: { id: 'REQ-1', canShoot: false, photosReady: true, photosNote: '' } });
  assert.ok(!/id="ifBtnC"|id="ifBtnG"/.test(w2.els.ifBox.innerHTML), 'no camera button');
  assert.match(w2.els.ifBox.innerHTML, /id="ifWhy"[^>]*>Picha hupigwa na aliyeomba imprest hii, safari ikiwa wazi/);
  assert.match(w2.els.ifBox.innerHTML, /while the trip is open \(approved, not yet retired\)/);
  await tick();
  assert.match(w2.els.ifList.innerHTML, /Ona \/ View/);

  // Pictures not switched on: the server's sentence, no button, and nothing asked.
  const w3 = pageWorld();
  w3.ctx.impFuBox_({ ref: 'R1', imp: { id: 'REQ-1', canShoot: false, photosReady: false, photosNote: 'run db/RUN-ME-117' } });
  assert.match(w3.els.ifBox.innerHTML, /run db\/RUN-ME-117/);
  assert.ok(!/id="ifBtnC"|id="ifList"/.test(w3.els.ifBox.innerHTML));
  await tick();
  assert.deepEqual(plain(w3.sent), [], 'nothing is asked of a table that is not there');

  // A card with no `imp` draws nothing.
  const w4 = pageWorld();
  w4.ctx.impFuBox_({ ref: 'R1' });
  assert.equal(w4.els.ifBox.innerHTML, '');
});

test('the picture box (RUN): a refusal is said as NOT saved, in the server\'s words, never as a success; a camera that cannot be fetched is said under the buttons', async () => {
  const card = { ref: 'R1', imp: { id: 'REQ-1', canShoot: true, photosReady: true, photosNote: '' } };
  const w = pageWorld({ srv: fn => (fn === 'imprestFollowupPhotoAdd' ? Promise.reject(new Error('Imprest hii imeshafanyiwa retirement. / already retired.')) : Promise.resolve({ photosReady: true, items: [] })) });
  w.ctx.impFuBox_(card);
  w.els.ifBtnC.onclick();
  await tick(); await tick(); await tick();
  assert.match(w.els.ifStatus.textContent, /^Haikuhifadhiwa \/ NOT saved: Imprest hii imeshafanyiwa retirement/);
  assert.equal(w.els.ifStatus.style.color, 'var(--bad)');
  assert.deepEqual(w.toasts, [], 'no "saved" toast');
  assert.equal(w.els.ifBtnC.disabled, false, 'and the button is given back');
  // The migration is missing: the answer is "not stored", and the page says the server's sentence.
  const w2 = pageWorld({ srv: fn => (fn === 'imprestFollowupPhotoAdd' ? Promise.resolve({ ok: true, stored: false, pending: 'MIGRATION', note: 'run db/RUN-ME-117' }) : Promise.resolve({ photosReady: true, items: [] })) });
  w2.ctx.impFuBox_(card);
  w2.els.ifBtnC.onclick();
  await tick(); await tick(); await tick();
  assert.equal(w2.els.ifStatus.textContent, 'run db/RUN-ME-117'); assert.deepEqual(w2.toasts, []);
  // The camera module cannot be fetched.
  const w3 = pageWorld({ noCamera: true, srv: () => Promise.resolve({ photosReady: true, items: [] }) });
  w3.ctx.impFuBox_(card);
  w3.els.ifBtnG.onclick();
  await tick(); await tick();
  assert.match(w3.els.ifStatus.textContent, /did not load/);
  assert.equal(w3.sent.filter(x => x[0] === 'imprestFollowupPhotoAdd').length, 0);
  // The camera was opened and closed with no shot: nothing is sent.
  const w4 = pageWorld({ shot: null, srv: () => Promise.resolve({ photosReady: true, items: [] }) });
  w4.ctx.impFuBox_(card);
  w4.els.ifBtnC.onclick();
  await tick(); await tick();
  assert.equal(w4.sent.filter(x => x[0] === 'imprestFollowupPhotoAdd').length, 0);
});

test('the picture box (RUN): Back redraws the imprest and opens its list again; a picture is drawn only if it is one; an answer for a card that is gone is dropped', async () => {
  const w = pageWorld({ srv: fn => (fn === 'imprestFollowupPhoto' ? Promise.resolve({ party: 'C', by: 'J', at: 'T', photo: JPEG }) : Promise.resolve({ photosReady: true, items: [], rows: [] })) });
  let redrawn = 0;
  vm.runInContext('IMP_FU_BACK_ = function(){ __back(); };', Object.assign(w.ctx, { __back: () => { redrawn++; } }));
  w.ctx.impFuBox_({ ref: 'R1', imp: { id: 'REQ-1', canShoot: false, photosReady: true, photosNote: '' } });
  w.els.ifBack.onclick();
  await tick();
  assert.equal(redrawn, 1, 'the imprest\'s own drawer is drawn again');
  assert.ok(w.sent.some(x => x[0] === 'imprestFollowupRefs' && x[1].id === 'REQ-1'), 'and its list is opened again, read afresh');
  // With no drawer to go back to, Back closes the card.
  const w2 = pageWorld();
  w2.ctx.impFuBox_({ ref: 'R1', imp: { id: 'REQ-1', canShoot: false, photosReady: false, photosNote: 'x' } });
  w2.els.ifBack.onclick();
  assert.equal(w2.closed, 1);
  // The single picture.
  w.ctx.impFuBox_({ ref: 'R1', imp: { id: 'REQ-1', canShoot: false, photosReady: true, photosNote: '' } });
  w.ctx.impFuView_('REQ-1', 'P1');
  await tick();
  assert.deepEqual(plain(w.sent[w.sent.length - 1]), ['imprestFollowupPhoto', { id: 'REQ-1', photoId: 'P1' }]);
  assert.match(w.els.ifView.innerHTML, /<img alt="picha" src="data:image\/jpeg;base64,/);
  const w3 = pageWorld({ srv: fn => (fn === 'imprestFollowupPhoto' ? Promise.resolve({ party: 'C', photo: 'javascript:alert(1)' }) : Promise.resolve({ photosReady: true, items: [] })) });
  w3.ctx.impFuBox_({ ref: 'R1', imp: { id: 'REQ-1', canShoot: false, photosReady: true, photosNote: '' } });
  w3.ctx.impFuView_('REQ-1', 'P1');
  await tick();
  assert.ok(!/<img/.test(w3.els.ifView.innerHTML), 'something that is not a picture is never drawn as one');
  assert.match(w3.els.ifView.innerHTML, /Picha haikupatikana/);
  // The list's answer for ANOTHER customer's card (the first card was replaced while it was asked for) is dropped.
  let release;
  const w4 = pageWorld({ srv: () => new Promise(r => { release = r; }) });
  w4.ctx.impFuBox_({ ref: 'R1', imp: { id: 'REQ-1', canShoot: false, photosReady: true, photosNote: '' } });
  const first = release;
  w4.ctx.impFuBox_({ ref: 'R2', imp: { id: 'REQ-1', canShoot: false, photosReady: true, photosNote: '' } });
  first({ photosReady: true, items: [{ id: 'OLD', party: 'C', by: 'x', at: 't', bytes: 1 }] });
  await tick();
  assert.ok(!/OLD/.test(w4.els.ifList.innerHTML), 'the earlier card\'s pictures are not drawn on the later card');
});

test('the retirement form says, for a follow-up imprest, that its pictures close with the retirement; the drawers remember how to be drawn again', () => {
  assert.match(MOD, /\(r\.purposeKind === 'FOLLOWUP'\n\s+\? '<div class="note" id="irFuHint"/);
  assert.match(MOD, /Picha za wateja hupigwa KABLA ya retirement/); assert.match(MOD, /Once the retirement is sent, the pictures are closed\./);
  assert.match(MOD, /function imprestDetailsDrawer_\(r, opts\)\{\n  opts = opts \|\| \{\};\n  IMP_FU_BACK_ = function\(\)\{ imprestDetailsDrawer_\(r, opts\); \};/);
  assert.match(MOD, /function imprestDecideDrawer_\(r\)\{\n  IMP_FU_BACK_ = function\(\)\{ imprestDecideDrawer_\(r\); \};/);
  assert.match(MOD, /IMP_FU_BACK_ = function\(\)\{ imprestConfirmDrawer_\(id\); \};/);
  assert.match(MOD, /class="btn sm ghost imp-fu-open" onclick="imprestFollowupShow_\(/);
  assert.ok(((/var BUILD = '(\d{4}-\d{2}-\d{2})-[a-z]';/.exec(APP) || [])[1] || '') >= '2026-12-20', 'BUILD was bumped: the loader fetches the modules by it');
});

test('the picture box (RUN): the two camera buttons are locked while a picture is on its way, and free again after the answer, saved or refused', async () => {
  for (const outcome of ['saved', 'refused']) {
    let settle;
    const w = pageWorld({ srv: fn => (fn === 'imprestFollowupPhotoAdd'
      ? new Promise((res, rej) => { settle = () => (outcome === 'saved' ? res({ ok: true, stored: true, party: 'C' }) : rej(new Error('Imprest hii imeshafanyiwa retirement.'))); })
      : Promise.resolve({ ok: true, photosReady: true, items: [] })) });
    w.ctx.impFuBox_({ ref: 'R1', imp: { id: 'REQ-1', canShoot: true, photosReady: true, photosNote: '' } });
    await tick();
    assert.deepEqual([w.els.ifBtnC.disabled, w.els.ifBtnG.disabled], [false, false], 'free before a press');
    w.els.ifBtnC.onclick();
    await tick(); await tick();
    assert.equal(w.els.ifStatus.textContent, 'Inatumwa... / Sending...');
    assert.deepEqual([w.els.ifBtnC.disabled, w.els.ifBtnG.disabled], [true, true], outcome + ': both buttons are off while the picture is on its way');
    settle();
    await tick(); await tick();
    assert.deepEqual([w.els.ifBtnC.disabled, w.els.ifBtnG.disabled], [false, false], outcome + ': and on again once the server has answered');
    assert.match(w.els.ifStatus.textContent, outcome === 'saved' ? /^Imehifadhiwa \/ Saved$/ : /^Haikuhifadhiwa \/ NOT saved: Imprest hii imeshafanyiwa retirement\.$/);
  }
});

/* =================================================================== 9. THE CHECK PANE, AND THE HELPER */
test('the Imprest check pane: a retired follow-up imprest carries its purpose and scope, so the check drawer opens its customer list and its pictures; a book without db/RUN-ME-107 still lists its rows', async () => {
  const db = fakeDb(tables());
  const id = await openTrip(db);
  await add(db, STAFF, id, REFS.C1, 'C'); await add(db, STAFF, id, REFS.C1, 'G', PNG);
  await portalApi(db, REP, 'imprestFund', { id, amount: 20000 }, NOW);
  await portalApi(db, STAFF, 'imprestRetire', { id, accomActual: 20000, photos: [RECEIPT], officerFeedback: 'Visited the three customers.', customerFeedback: 'Two promised to pay.' }, NOW);
  const names = counting(db);
  const q = await portalApi(db, CHECKER, 'imprestCheckQueue', {}, NOW);
  const row = q.rows.find(x => x.id === id);
  assert.ok(row, 'the retired imprest is on the check list');
  assert.deepEqual([row.purposeKind, row.scopeKind, row.scopeValue], ['FOLLOWUP', 'TEAM', 'TEAM A'], 'with its purpose and scope');
  assert.equal(names.filter(n => n === 'imprest_requests').length, 4, 'and the scope rode with the rows the pane already read: the probe, two counts, the rows -- no read added');
  // The checker, who holds the check pane alone, opens the list, sees the counts, and opens a picture. They take none.
  const list = await refs(db, CHECKER, id);
  assert.equal(list.canShoot, false);
  assert.deepEqual([list.rows.find(x => x.ref === REFS.C1).pc, list.rows.find(x => x.ref === REFS.C1).pg], [1, 1]);
  const items = (await portalApi(db, CHECKER, 'imprestFollowupPhotos', { id, ref: REFS.C1 }, NOW)).items;
  assert.equal(items.length, 2);
  assert.equal((await portalApi(db, CHECKER, 'imprestFollowupPhoto', { id, photoId: items[0].id }, NOW)).photo.slice(0, 11), 'data:image/');
  for (const u of [STAFF, GM, REP, CHECKER, OTHER]) assert.ok(!JSON.stringify(q).includes(u.code), 'no sign-in code in the check list');

  // A book where db/RUN-ME-107 was never run: the scope columns are missing. The pane lists its rows all the same, with no purpose,
  // by reading once more without them; and it does not ask for them again inside the minute.
  const t2 = tables();
  const db2 = fakeDb(t2, { missingColumns: { imprest_requests: ['purpose_kind', 'scope_kind', 'scope_value'] } });
  const plain2 = await portalApi(db2, STAFF, 'imprestRequest', { fullName: STAFF.name, email: 'someone@x.com', imprestRole: 'field officer', travelDate: TODAY, purpose: 'a trip', accomDays: 1 }, NOW);
  await portalApi(db2, GM, 'imprestDecide', { id: plain2.id, approve: true, approvedAmount: 20000 }, NOW);
  await portalApi(db2, REP, 'imprestFund', { id: plain2.id, amount: 20000 }, NOW);
  await portalApi(db2, STAFF, 'imprestRetire', { id: plain2.id, accomActual: 20000, photos: [RECEIPT], officerFeedback: 'Went.', customerFeedback: 'Was heard.' }, NOW);
  const q2 = await portalApi(db2, CHECKER, 'imprestCheckQueue', {}, NOW);
  assert.equal(q2.notReady, undefined, 'the pane is ready: only the scope columns are missing');
  assert.equal(q2.rows.length, 1, 'and its row is listed');
  assert.deepEqual([q2.rows[0].purposeKind, q2.rows[0].scopeKind, q2.rows[0].scopeValue], [null, null, '']);
  const again = counting(db2);
  const q3 = await portalApi(db2, CHECKER, 'imprestCheckQueue', {}, NOW);
  assert.equal(q3.rows.length, 1);
  assert.equal(again.filter(n => n === 'imprest_requests').length, 4, 'the missing columns are remembered: four reads, not five');
  // A server instance that has not met the missing columns yet (a fresh client, nothing remembered: every call above went through readRows_, which
  // had already learnt it). Its first look asks for the scope, is told it is missing, and reads again without it IN THE SAME REQUEST: six reads (the
  // probe, two counts, the scope asked twice -- the paged reader asks once more plainly before it gives a refusal up -- and the rows without it);
  // its next look does not ask (four). Either way the row is listed.
  const db3 = fakeDb({ ...tables(), imprest_requests: db2._dump('imprest_requests'), imprest_retirements: db2._dump('imprest_retirements') },
    { missingColumns: { imprest_requests: ['purpose_kind', 'scope_kind', 'scope_value'] } });
  const fresh = counting(db3);
  const q4 = await portalApi(db3, CHECKER, 'imprestCheckQueue', {}, NOW);
  assert.equal(q4.notReady, undefined, 'a fresh instance: the pane is ready all the same');
  assert.equal(q4.rows.length, 1, 'and its row is listed at the first look');
  assert.equal(fresh.filter(n => n === 'imprest_requests').length, 6, 'asked with the scope, told it is missing, read again without it');
  fresh.length = 0;
  assert.equal((await portalApi(db3, CHECKER, 'imprestCheckQueue', {}, NOW)).rows.length, 1);
  assert.equal(fresh.filter(n => n === 'imprest_requests').length, 4, 'and remembered: the next look does not ask for it');

  // The drawer: the list sits in it for a follow-up imprest and not for another, and Back from a card redraws THIS drawer.
  const a = MOD.indexOf('function imprestCheckDrawer_(r){'), b = MOD.indexOf('var send = function(flag){', a);
  assert.ok(a > 0 && b > a, 'the check drawer was not found');
  const code = noComments(MOD.slice(a, b));
  assert.match(code, /IMP_FU_BACK_ = function\(\)\{ imprestCheckDrawer_\(r\); \};/);
  assert.match(code, /\+ imprestScopeDivHtml_\(r\)\n/);
  assert.match(MOD, /function imprestScopeDivHtml_\(r\)\{\n  if \(!r\.purposeKind && !r\.scopeKind\) return '';/, 'a request with no purpose draws nothing there');
});

test('the helper is taught where a picture is taken: one card for everybody, the phone included, in the screens\' own words; no other card says the sheet has a camera', async () => {
  const { CARDS } = await import('../api/_lib/claudian-cards-data.js');
  const card = CARDS.find(c => c.id === 'calls-followup-pictures');
  assert.ok(card, 'the card is there');
  assert.deepEqual([card.tabs, card.where, card.leader], [[], 'both', false], 'for everybody, the phone and the portal, an officer and a leader');
  assert.match(card.text, /is taken only from a follow-up imprest, not on the customer sheet in HOPE Calls\./);
  assert.match(card.text, /open your approved follow-up imprest, its Follow-up list, then Open card: it has Customer photo and Guarantor photo\./);
  assert.match(card.text, /Only the imprest's owner takes them, until the retirement is sent; approvers see them there\./);
  assert.ok(card.text.length <= 380, 'within a card\'s length: ' + card.text.length);
  // The words the card uses are the words the screens draw.
  for (const w of ['Orodha ya ufuatiliaji / Follow-up list', 'Fungua kadi / Open card', 'Picha ya mteja / Customer photo', 'Picha ya mdhamini / Guarantor photo']) assert.ok(MOD.includes(w), 'the imprest screen draws: ' + w);
  for (const c of CARDS) if (c.id !== card.id) assert.doesNotMatch(c.text, /camera button|Customer photo|Guarantor photo|picture on the (customer )?sheet/i, c.id + ' must not say the sheet has a camera');
});
