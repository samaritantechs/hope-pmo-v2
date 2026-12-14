/* A COMPLAINT GOES TO THE CUSTOMER'S CARD BY THE NUMBER TYPED ON IT (handbook Part 217).
 *
 *   "Compalaint register is not yet being serious so if it is filled with customer ref no or docket no - the complaint
 *    goes to customer card too. So in the whatsapp note I have to emphasize customer service to use the complaint register
 *    leaving nothing behind"                                                              -- the owner, 12 Dec 2026
 *
 * WHAT WAS WRONG. A complaint has one box for the customer's number, typed by hand. The customer's card (the phone's and
 * the portal's) asked for the complaints whose box held EXACTLY the card's REF as text: a complaint filed under the
 * customer's docket, under another loan of the same customer, or with a dash or a blank in the number, was on no card.
 *
 * WHAT IS HELD HERE.
 *   - the one rule (api/_lib/docket.js): what the box is stored as (a number as its digits, anything else as typed) and
 *     every number a complaint about a card's customer may be stored under (the REF, the docket, the other loans);
 *   - the phone's card through the real call door and the portal's drawer through the real portal door: the customer's
 *     complaints and nobody else's, on every loan of theirs, in the ONE read the card already made;
 *   - the three places a complaint is typed (the portal's form, HOPE Loan's customer-service screen, the register's
 *     upload) store the number by the same rule, and the portal's save says whether it will be on a card;
 *   - the page words the server's answer and decides nothing; the helper says the same thing the code does.
 * Made-up people and numbers only.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fakeDb } from './fake-db.mjs';
import { CALL_REPORT_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const D = await import('../api/_lib/docket.js');
const { callApi, _clearWidgetCache } = await import('../api/_lib/call-core.js');
const { portalApi } = await import('../api/_lib/portal-core.js');
const { loanApi } = await import('../api/_lib/loan-core.js');
const IMP = await import('../api/_lib/importers.js');
const { CARDS } = await import('../api/_lib/claudian-cards.js');
const { FAQ, faqAllowed } = await import('../api/_lib/claudian-faq.js');
const M = await import('../api/_lib/claudian-match.js');
const { FAQ_KEYS } = await import('../api/_lib/claudian-faq-keys.js');
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

const NOW = Date.parse('2026-12-11T09:00:00Z');                       // Friday noon in East Africa
const TODAY = '2026-12-11';
const ADMIN = { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] };

/* One customer with three loans (docket 4-380-552761: tracks 1, 2 and 10), a second customer one docket on, and a third far away. */
const A1 = '43805527611', A2 = '43805527612', A10 = '438055276110', A_DOCKET = '4380552761', A_DASHED = '4-380-552761';
const B1 = '43805527621', B_DOCKET = '4380552762';
const C1 = '81440977213';

/* =================================== the one rule =================================== */
test('WHAT THE BOX IS STORED AS: a number, however it was written, is its digits; anything else is kept as typed; nothing is nothing', () => {
  const same = (typed, stored) => assert.equal(D.complaintRefClean(typed), stored, JSON.stringify(typed));
  same(A1, A1); same(' ' + A1 + ' ', A1);
  same(A_DASHED, A_DOCKET); same(' 4-380-552761 ', A_DOCKET); same('4 380 552761', A_DOCKET); same('4.380.552761', A_DOCKET); same('4/380/552761', A_DOCKET);
  same('REF# 7305512208', '7305512208'); same('ref no 7305512208', '7305512208'); same('Ref: 7305512208', '7305512208'); same('REFERENCE 7305512208', '7305512208');
  same('docket: 4-380-552761', A_DOCKET); same('Docket No. 4-380-552761', A_DOCKET); same('DKT 4-380-552761', A_DOCKET); same('Kumb. Na 7305512208', '7305512208');
  // words are kept as typed (trimmed, blanks run together): nothing is guessed out of them
  same('HAKUNA', 'HAKUNA'); same('N/A', 'N/A'); same('  mteja   wa KONGOWE ', 'mteja wa KONGOWE'); same('REF 73-05512208 ya mteja', 'REF 73-05512208 ya mteja'); same('ref', 'ref'); same('R-1', 'R-1');
  // two numbers in one box are not one number: more digits than a REF can have
  same('7305512208 / 73061200457', '7305512208 / 73061200457'); same('73055122087306120045', '73055122087306120045');
  // too short to be a customer's number
  same('12', '12'); same('7', '7');
  for (const none of ['', '   ', null, undefined]) assert.equal(D.complaintRefClean(none), null, 'nothing typed is null: ' + JSON.stringify(none));
  // the rule applied twice is the rule applied once, and it never throws on something that is not text
  for (const v of [A1, A_DASHED, 'REF# 7305512208', 'HAKUNA', 'N/A', '7305512208 / 73061200457', '12', 'R-1']) assert.equal(D.complaintRefClean(D.complaintRefClean(v)), D.complaintRefClean(v), 'idempotent: ' + v);
  assert.equal(D.complaintRefClean(43805527611), A1, 'a number from a spreadsheet cell');
  for (const odd of [{}, [], true, 0, NaN]) assert.doesNotThrow(() => D.complaintRefClean(odd));
  // "is it one customer number": the digits, or nothing
  assert.equal(D.complaintRefDigits(A_DASHED), A_DOCKET); assert.equal(D.complaintRefDigits(A1), A1);
  for (const no of ['HAKUNA', 'N/A', '', null, '12', '7305512208 / 73061200457', 'R-1', 'ref']) assert.equal(D.complaintRefDigits(no), '', JSON.stringify(no));
});

test('WHAT A CARD ASKS FOR: its own REF, the customer\'s docket (digits, and with its dashes) and every other loan of that customer; never another customer\'s number', () => {
  const k1 = D.customerRefKeys(A1);
  assert.deepEqual([...k1].sort(), [A1, A_DOCKET, A_DASHED, '43805527612', '43805527613', '43805527614', '43805527615', '43805527616', '43805527617', '43805527618', '43805527619', A10].sort());
  assert.equal(k1[0], A1, 'the card\'s own REF is first');
  // every loan of the customer asks for the same family
  assert.deepEqual([...D.customerRefKeys(A2)].sort(), [...k1].sort(), 'track 2 asks what track 1 asks');
  assert.deepEqual([...D.customerRefKeys(A10)].sort(), [...k1].sort(), 'and so does track 10 (a REF that ends in 0 is the tenth loan)');
  assert.equal(new Set(k1).size, k1.length, 'no number twice'); assert.ok(k1.length <= 14, 'a short list: ' + k1.length);
  // whatever a complaint about this customer is stored as (the rule above), the card asks for it
  for (const typed of [A1, A2, A10, A_DASHED, '4 380 552761', 'Docket No. 4-380-552761', 'REF# ' + A2]) assert.ok(k1.includes(D.complaintRefClean(typed)), 'typed ' + JSON.stringify(typed) + ' is asked for');
  // and the neighbours are not: the next docket, its loans, a far customer, words
  for (const other of [B1, B_DOCKET, '4-380-552762', C1, 'HAKUNA', 'N/A', '438055276', '4380552761111']) assert.ok(!k1.includes(other), JSON.stringify(other) + ' is somebody else\'s');
  assert.ok(!D.customerRefKeys(B1).includes(A1) && !D.customerRefKeys(B1).includes(A_DOCKET), 'and the other customer\'s card does not ask for this one\'s');
  // a REF that is not a number asks for itself alone, as it always did; no REF asks for nothing
  assert.deepEqual(D.customerRefKeys('R-1'), ['R-1']); assert.deepEqual(D.customerRefKeys(' MPANGO / PLAN '), ['MPANGO / PLAN']);
  for (const none of ['', '  ', null, undefined]) assert.deepEqual(D.customerRefKeys(none), []);
  // a card whose own REF is written with a dash or a blank (a deck cell somebody formatted) asks for it as its digits too: that is how a complaint about it is stored
  for (const written of ['4380552761-1', '4380 552761 1', '4-380-552761-1']) {
    const k = D.customerRefKeys(written);
    assert.equal(k[0], written, 'the REF as the card has it stays first'); assert.ok(k.includes(A1), written + ' asks for ' + A1 + ': ' + JSON.stringify(k));
    assert.ok(k.includes(A_DOCKET) && k.includes(A2), 'and for the docket and the other loans');
  }
  // the family is the docket rule's own: every key but the dashed one decodes to the customer's docket key or is the key itself
  for (const k of k1) if (k !== A_DASHED && k !== A_DOCKET) assert.equal(D.docketKeyOf(k), A_DOCKET, k + ' is a loan of this docket');
  assert.equal(D.docketKeyOf(null, A_DASHED), A_DOCKET);
});

/* =================================== the book =================================== */
function tables() {
  const cust = (ref, team, c, g) => ({ ref, full_name: 'MTEJA ' + ref, contact: c, guarantor_name: 'MDHAMINI ' + ref, guarantor_contact: g, team, payment_expected: 1000, arrears: 0,
    todays_status: 'UNPAID', due_summary: '2/6', snapshot_type: 'today', snapshot_date: TODAY, upload_batch: 'b1', created_at: TODAY + 'T03:00:00Z' });
  // details carries the label (who the complaint is about, not who filed it) so a row stays identifiable after the card's privacy scrub strips complainant/who.
  const cx = (id, ref, who, extra = {}) => ({ id, ref, team: 'KONGOWE', complainant: who, phone: null, category: null, channel: null, details: who, status: 'Open',
    resolution: null, logged_by: 'DESK', created_at: '2026-12-0' + (1 + (Number(id.slice(1)) % 9)) + 'T08:00:00Z', ...extra });
  return {
    teams: [{ team: 'KONGOWE', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'KON123' },
      { team: 'MBAGALA', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'MBA456' }],
    access_codes: [], settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
    repayment_snapshots: [cust(A1, 'KONGOWE', '0712000001', '0713000001'), cust(A2, 'KONGOWE', '0712000001', '0713000001'), cust(B1, 'KONGOWE', '0712000002', '0713000002'), cust(C1, 'MBAGALA', '0722000001', '0723000001')],
    defaulter_snapshots: [], followup_comments: [], followup_status: [], loans: [], call_users: [], call_logs: [], received_payments: [], customer_locations: [], demand_notices: [],
    performance_records: [], complaint_log: [],
    staff_registry: [{ id: 'ST01/2026', name: 'JUMA ISSA', phone: '0712999991', status: 'Active' }],
    complaints: [
      cx('k1', A1, 'UNDER THIS LOAN'),
      cx('k2', A_DOCKET, 'UNDER THE DOCKET'),
      cx('k3', A_DASHED, 'UNDER THE DOCKET WITH DASHES', { status: 'Resolved', resolution: 'amepigiwa' }),
      cx('k4', A2, 'UNDER THE SECOND LOAN'),
      cx('k5', A10, 'UNDER THE TENTH LOAN'),
      cx('k6', B1, 'THE NEXT CUSTOMER'),
      cx('k7', B_DOCKET, 'THE NEXT CUSTOMER BY DOCKET'),
      cx('k8', null, 'NO NUMBER AT ALL'),
      cx('k9', 'HAKUNA', 'WORDS IN THE BOX'),
      cx('k10', C1, 'A FAR CUSTOMER', { team: 'MBAGALA' }),
    ],
  };
}
async function book() {
  _clearWidgetCache();
  const db = fakeDb(tables(), { rpc: CALL_REPORT_RPC });
  await callApi(db, 'api_callRegister', ['dA', '', '', '', '0712999991', 'KON123', 'ST01/2026'], NOW);
  return db;
}
/** Counts the reads of one table, and keeps the lists a `.in('ref', ...)` was asked with. */
function watch(db, table) {
  const seen = { n: 0, ins: [], eqs: [] }, from = db.from.bind(db);
  db.from = name => {
    const q = from(name);
    if (name !== table) return q;
    seen.n++;
    const wrap = b => new Proxy(b, { get(t, p, r) {
      const v = Reflect.get(t, p, r);
      if (typeof v !== 'function') return v;
      return (...a) => { if (p === 'in') seen.ins.push(a); if (p === 'eq') seen.eqs.push(a); const out = v.apply(t, a); return out && typeof out === 'object' && out !== t && typeof out.then !== 'function' ? wrap(out) : (out === t ? r : out); };
    } });
    return wrap(q);
  };
  return seen;
}
const MINE = ['UNDER THIS LOAN', 'UNDER THE DOCKET', 'UNDER THE DOCKET WITH DASHES', 'UNDER THE SECOND LOAN', 'UNDER THE TENTH LOAN'];

/* =================================== the phone's card, through the real call door =================================== */
test('THE PHONE\'S CARD shows the customer\'s complaints whichever number they were filed under (this loan, the docket, the docket with dashes, another loan), on every loan of theirs, and nobody else\'s', async () => {
  const db = await book();
  for (const ref of [A1, A2, A10]) {
    const r = await callApi(db, 'api_callComments', ['dA', ref], NOW);
    assert.equal(r.ok, true);
    assert.deepEqual(r.complaints.map(c => c.what).sort(), [...MINE].sort(), 'the card of ' + ref);
    /* NEVER WHO FILED IT (the owner, 14 Dec: "Comment of rejesho limeliwa and complaints must
       never show who put that at customer card to keep reporting privacy"): the field is gone
       from the shape entirely, not merely emptied. */
    for (const c of r.complaints) { assert.deepEqual(Object.keys(c).sort(), ['at', 'status', 'what'], 'the shape the page draws'); assert.ok(!('who' in c) && !('complainant' in c)); }
  }
  const mine = await callApi(db, 'api_callComments', ['dA', A1], NOW);
  // newest first, as before
  const order = mine.complaints.map(c => c.at); assert.deepEqual(order, [...order].sort().reverse(), 'newest first');
  assert.equal(mine.complaints.find(c => c.what === 'UNDER THE DOCKET WITH DASHES').status, 'Resolved');
  // the next customer's card has the next customer's two, and the far customer's the one
  assert.deepEqual((await callApi(db, 'api_callComments', ['dA', B1], NOW)).complaints.map(c => c.what).sort(), ['THE NEXT CUSTOMER', 'THE NEXT CUSTOMER BY DOCKET']);
  assert.deepEqual((await callApi(db, 'api_callComments', ['dA', C1], NOW)).complaints.map(c => c.what), ['A FAR CUSTOMER']);
  // a complaint with no number, or with words in the box, is on no card
  for (const ref of [A1, A2, A10, B1, C1]) {
    const what = (await callApi(db, 'api_callComments', ['dA', ref], NOW)).complaints.map(c => c.what);
    assert.ok(!what.includes('NO NUMBER AT ALL') && !what.includes('WORDS IN THE BOX'), ref);
  }
});

test('IT IS THE ONE READ THE CARD ALREADY MADE: the complaints table is asked once a card, by a short list of exact numbers; a card with more than ten complaints still gets the ten newest', async () => {
  const db = await book();
  const seen = watch(db, 'complaints');
  await callApi(db, 'api_callComments', ['dA', A1], NOW);
  assert.equal(seen.n, 1, 'one read of the complaints table for a card');
  assert.equal(seen.ins.length, 1); assert.equal(seen.ins[0][0], 'ref');
  assert.deepEqual([...seen.ins[0][1]].sort(), [...D.customerRefKeys(A1)].sort(), 'asked by the rule\'s own list');
  assert.equal(seen.eqs.filter(a => a[0] === 'ref').length, 0, 'and no longer by the REF\'s exact text alone');
  // a list, the sync, the start-up and the bell do not read the complaints table for this (the bell reads it for itself, as it always did)
  const quiet = watch(db, 'complaints');
  await callApi(db, 'api_callList', ['dA', 'today'], NOW);
  await callApi(db, 'api_callSync', ['dA', []], NOW);
  await callApi(db, 'api_callBoot', ['dA'], NOW);
  assert.equal(quiet.n, 0, 'a list, the sync and the start-up read no complaint');
  // more than ten: the ten newest, across all the numbers
  for (let i = 0; i < 9; i++) db._dump('complaints').push({ id: 'x' + i, ref: i % 2 ? A_DOCKET : A2, team: 'KONGOWE', complainant: 'LATER ' + i, details: 'LATER ' + i, status: 'Open', created_at: '2026-12-10T0' + i + ':00:00Z' });
  const many = await callApi(db, 'api_callComments', ['dA', A1], NOW);
  assert.equal(many.complaints.length, 10);
  assert.deepEqual(many.complaints.slice(0, 9).map(c => c.what), ['LATER 8', 'LATER 7', 'LATER 6', 'LATER 5', 'LATER 4', 'LATER 3', 'LATER 2', 'LATER 1', 'LATER 0']);
});

/* =================================== the portal's drawer and its save, through the real portal door =================================== */
test('THE PORTAL\'S CARD shows the same complaints as the phone\'s, for every loan of the customer', async () => {
  const db = await book();
  for (const ref of [A1, A2, A10]) {
    const r = await portalApi(db, ADMIN, 'comments', { ref }, NOW);
    assert.deepEqual(r.complaints.map(c => c.details).sort(), [...MINE].sort(), 'the drawer of ' + ref);
    // NEVER WHO FILED IT, in the portal drawer either (the owner's order names both cards).
    for (const c of r.complaints) assert.ok(!('complainant' in c) && !('who' in c));
  }
  const seen = watch(db, 'complaints');
  const r = await portalApi(db, ADMIN, 'comments', { ref: B1 }, NOW);
  assert.deepEqual(r.complaints.map(c => c.details).sort(), ['THE NEXT CUSTOMER', 'THE NEXT CUSTOMER BY DOCKET']);
  assert.equal(seen.n, 1, 'one read'); assert.deepEqual([...seen.ins[0][1]].sort(), [...D.customerRefKeys(B1)].sort());
});

test('THE SAVE STORES THE NUMBER BY THE RULE AND SAYS WHETHER IT WILL BE ON A CARD: a docket typed with dashes at the desk is on the phone\'s card of that customer\'s second loan the next moment', async () => {
  const db = await book();
  const saved = await portalApi(db, ADMIN, 'saveComplaint', { complainant: 'MAMA WA DAWATI', ref: '  Docket No. 4-380-552761 ', team: 'KONGOWE', details: 'hakupata risiti' }, NOW);
  assert.equal(saved.action, 'registered'); assert.equal(saved.ref, A_DOCKET); assert.equal(saved.onCard, true);
  assert.equal(db._dump('complaints').find(c => c.complainant === 'MAMA WA DAWATI').ref, A_DOCKET, 'stored as the digits');
  const card = await callApi(db, 'api_callComments', ['dA', A2], NOW);
  const mine = card.complaints.find(c => c.what === 'hakupata risiti');
  assert.ok(mine, 'on the card of the customer\'s second loan'); assert.equal(mine.status, 'Open'); assert.ok(!('complainant' in mine) && !('who' in mine));
  assert.ok(!(await callApi(db, 'api_callComments', ['dA', B1], NOW)).complaints.some(c => c.what === 'hakupata risiti'), 'and not on the next customer\'s');
  // a REF typed with a label in front
  const byRef = await portalApi(db, ADMIN, 'saveComplaint', { complainant: 'BABA WA REF', ref: 'REF# ' + B1, details: 'barua ya baba' }, NOW);
  assert.equal(byRef.ref, B1); assert.equal(byRef.onCard, true);
  assert.ok((await portalApi(db, ADMIN, 'comments', { ref: B1 }, NOW)).complaints.some(c => c.details === 'barua ya baba'));
  // words in the box: saved as typed, on no card, and the answer says so
  const words = await portalApi(db, ADMIN, 'saveComplaint', { complainant: 'MGENI', ref: ' hana  namba ', details: 'maoni ya mgeni' }, NOW);
  assert.equal(words.ref, 'hana namba'); assert.equal(words.onCard, false);
  // no number: saved, on no card
  const none = await portalApi(db, ADMIN, 'saveComplaint', { complainant: 'MPITA NJIA', ref: '   ' }, NOW);
  assert.equal(none.ref, null); assert.equal(none.onCard, false);
  assert.equal(db._dump('complaints').find(c => c.complainant === 'MPITA NJIA').ref, null);
  // two numbers in one box are not one number
  const two = await portalApi(db, ADMIN, 'saveComplaint', { complainant: 'WAWILI', ref: A1 + ' / ' + B1 }, NOW);
  assert.equal(two.onCard, false); assert.equal(two.ref, A1 + ' / ' + B1);
  // an edit goes through the same rule (a wrong number corrected at the desk moves the complaint to the right card), and so does the older page's resolve
  const id = db._dump('complaints').find(c => c.complainant === 'MGENI').id;
  const edited = await portalApi(db, ADMIN, 'saveComplaint', { id, complainant: 'MGENI', ref: '8-144-097721-3'.replace(/-3$/, '3'), details: 'maoni ya mgeni' }, NOW);
  assert.equal(edited.action, 'edited'); assert.equal(edited.ref, C1); assert.equal(edited.onCard, true);
  assert.ok((await callApi(db, 'api_callComments', ['dA', C1], NOW)).complaints.some(c => c.what === 'maoni ya mgeni'), 'the corrected complaint is on the right card');
  const res = await portalApi(db, ADMIN, 'resolveComplaint', { id, resolution: 'imetatuliwa' }, NOW);
  assert.equal(res.action, 'resolved'); assert.equal(db._dump('complaints').find(c => c.id === id).ref, C1, 'resolving leaves the number as it is');
});

/* ================================= privacy: who put it never shows at the customer card ================================= */
/* "Comment of rejesho limeliwa and complaints must never show who put that at customer card to keep reporting privacy"
   -- the owner, 14 Dec 2026. A complaint's complainant is covered above, on every status, both cards. This is the
   follow-up comment's half: ONLY the "Rejesho limeliwa" status drops the officer's name; every other status still
   carries it (the owner named that one status, not the whole history). */
test('PRIVACY: a "Rejesho limeliwa" comment names no officer, on either card -- every other status still does', async () => {
  const db = await book();
  db._dump('followup_comments').push(
    { id: 'fc1', ref: A1, team: 'KONGOWE', full_name: 'MTEJA ' + A1, comment: 'amelipa yote', fu_status: 'REJESHO LIMELIWA', created_by: 'JUMA ISSA', created_at: TODAY + 'T06:00:00Z' },
    { id: 'fc2', ref: A1, team: 'KONGOWE', full_name: 'MTEJA ' + A1, comment: 'ataleta kesho', fu_status: 'AMETOA AHADI', promise_date: TODAY, promise_amt: 500, created_by: 'JUMA ISSA', created_at: TODAY + 'T05:00:00Z' },
  );
  const phone = await callApi(db, 'api_callComments', ['dA', A1], NOW);
  const fed = phone.items.find(i => i.fu === 'REJESHO LIMELIWA'), kept = phone.items.find(i => i.fu === 'AMETOA AHADI');
  assert.ok(fed && kept, 'both comments are on the phone\'s card');
  assert.equal(fed.by, '', 'Rejesho limeliwa names no officer on the phone');
  assert.equal(kept.by, 'JUMA ISSA', 'every other status still does');

  const drawer = await portalApi(db, ADMIN, 'comments', { ref: A1 }, NOW);
  const fedP = drawer.rows.find(r => r.fu_status === 'REJESHO LIMELIWA'), keptP = drawer.rows.find(r => r.fu_status === 'AMETOA AHADI');
  assert.ok(fedP && keptP, 'both comments are in the portal drawer');
  assert.equal(fedP.created_by, '', 'Rejesho limeliwa names no officer in the portal drawer');
  assert.equal(keptP.created_by, 'JUMA ISSA', 'every other status still does');
});

test('THE OTHER TWO PLACES A COMPLAINT IS TYPED STORE THE NUMBER THE SAME WAY: HOPE Loan\'s customer-service screen and the register\'s upload', async () => {
  const db = fakeDb({ complaints: [], teams: [], settings: [] });
  const CS = { code: 'CS1', name: 'DESK ONE', role: 'CUSTOMER SERVICE', teams: null, tabs: ['customer_service'] };
  const row = (await loanApi(db, CS, 'csComplaint', { ref: ' 4-380-552761 ', team: 'KONGOWE', type: 'Misallocation', details: 'wrong team' })).row;
  assert.equal(row.ref, A_DOCKET, 'HOPE Loan stores the digits');
  assert.equal((await loanApi(db, CS, 'csComplaint', { ref: '', type: 'Other', details: 'x' })).row.ref, null);
  assert.equal((await loanApi(db, CS, 'csComplaint', { ref: 'hana', type: 'Other', details: 'x' })).row.ref, 'hana');
  // the upload: the company's own register sheet
  const H = ['TIMESTAMP', 'REF#', 'TEAM', 'COMPLAINANT', 'PHONE', 'CATEGORY', 'CHANNEL', 'DETAILS', 'STATUS', 'RESOLUTION', 'BY', 'RESOLVED BY', 'RESOLVED AT'];
  const line = (ref, who) => ['2026-12-01', ref, 'KONGOWE', who, '0712000009', 'Other', 'Call', 'd', 'Open', '', 'DESK', '', ''];
  const out = IMP.importComplaints([H, line('4-380-552761', 'A'), line(A1, 'B'), line('REF# ' + B1, 'C'), line('', 'D'), line('hana', 'E'), line(' 4 380 552761 ', 'F')]);
  assert.deepEqual(out.map(x => [x.complainant, x.ref]), [['A', A_DOCKET], ['B', A1], ['C', B1], ['D', null], ['E', 'hana'], ['F', A_DOCKET]]);
});

/* =================================== the page words the server's answer =================================== */
test('THE FORM SAYS WHAT THE BOX IS FOR AND THE SAVE SAYS WHAT HAPPENED: the page words the server\'s answer and decides nothing about a number', () => {
  const html = read('public/app.html');
  const at = html.indexOf('var CX_REF_HINT = '), end = html.indexOf('function openComplaint(r){');
  assert.ok(at > 0 && end > at, 'the hint and the wording stand before the form');
  const ctx = vm.createContext({});
  vm.runInContext(html.slice(at, end), ctx);
  const says = d => vm.runInContext('cxSavedSays_(' + JSON.stringify(d) + ')', ctx);
  assert.equal(says({ id: 'x', action: 'registered', ref: A_DOCKET, onCard: true }),
    'Imehifadhiwa. Litaonekana kwenye kadi ya mteja mwenye REF au docket ' + A_DOCKET + '. / Saved. It shows on the card of the customer with REF or docket ' + A_DOCKET + '.');
  assert.match(says({ id: 'x', action: 'registered', ref: 'hana namba', onCard: false }), /^Imehifadhiwa\. Kisanduku cha REF hakina namba moja ya mteja: halitaonekana kwenye kadi ya mteja\. \/ Saved\. The REF box does not hold one customer number: it shows on no customer's card\.$/);
  assert.match(says({ id: 'x', action: 'registered', ref: null, onCard: false }), /^Imehifadhiwa bila REF: halitaonekana kwenye kadi ya mteja yeyote\. \/ Saved with no REF: it shows on no customer's card\.$/);
  // an answer from a server older than the rule says only that it was saved, and claims nothing
  assert.equal(says({ id: 'x', action: 'registered' }), 'Imehifadhiwa. / Saved.'); assert.equal(says(null), 'Imehifadhiwa. / Saved.');
  const hint = vm.runInContext('CX_REF_HINT', ctx);
  assert.match(hint, /Andika REF au docket ya mteja \(namba tu\): lalamiko litaonekana kwenye kadi ya mteja huyo, simu na portal\./);
  assert.match(hint, /Type the customer's REF or docket \(number only\): the complaint shows on that customer's card, phone and portal\./);
  // the form draws the hint under the box, sends what was typed and words the answer; it does not clean or judge the number itself
  const form = html.slice(end, html.indexOf('/* Removing one entirely.', end));
  assert.match(form, /REF# au Docket ya mteja \/ Customer\\'s REF# or docket/);
  assert.match(form, /id="cxRefHint"[^>]*>' \+ CX_REF_HINT \+ '/);
  assert.match(form, /ref:\$\('#cxRef'\)\.value\.trim\(\)/, 'what was typed is what is sent');
  assert.match(form, /\.then\(function\(d\)\{ toast\(cxSavedSays_\(d\)\); closeDrawer\(\); render\(\); \}\)/);
  assert.ok(!/replace\(\s*\/\\D\/g/.test(form + html.slice(at, end)), 'the page strips no digits: the server\'s rule is the only one');
});

/* =================================== the helper says what the code does =================================== */
test('THE HELPER IS TAUGHT IN THE SAME COMMIT: the Complaint Register\'s card and ready answer say the number puts the complaint on the customer\'s card, to the holders of that screen alone', () => {
  const card = CARDS.find(c => c.id === 'reports-complaints'), entry = FAQ.find(e => e.id === 'complaint-register');
  assert.ok(card && entry, 'the card and the ready answer exist');
  assert.deepEqual(card.tabs, ['complaints']); assert.deepEqual(entry.tabs, ['complaints']);
  assert.match(card.text, /Put the customer's REF or docket number in the REF box and the complaint shows on that customer's card, on the phone and in the portal, on every loan of theirs; with no number it shows on no card\./);
  assert.match(entry.en.a, /type the customer's REF or docket number in the REF box: the complaint then shows on that customer's card, on the phone and in the portal, above the history, on every loan of theirs\. With no number, or with words in the box, it shows on no card\./);
  assert.match(entry.sw.a, /andika REF au docket ya mteja kwenye kisanduku cha REF: lalamiko linaonekana kwenye kadi ya mteja huyo, kwenye simu na kwenye portal, juu ya historia, kwa mkopo wake wowote\. Bila namba, au ukiandika maneno, halionekani kwenye kadi yoyote\./);
  for (const l of ['sw', 'en']) assert.ok(entry[l].a.length <= 420, l + ': ' + entry[l].a.length);
  /* THE NUMBER THE SYSTEM FIXES is held to the code: the register is asked through the real door with no dates, and the window it answers is the one
     the helper names (the ready answer and the list's own card). */
  return (async () => {
    const reg = await portalApi(fakeDb({ complaints: [], teams: [], access_codes: [], settings: [] }), ADMIN, 'complaints', {}, NOW);
    const days = Math.round((Date.parse(reg.to + 'T00:00:00Z') - Date.parse(reg.from + 'T00:00:00Z')) / 86400000);
    assert.equal(reg.to, TODAY); assert.equal(days, 30, 'the register opens on the last ' + days + ' days');
    const listCard = CARDS.find(c => c.id === 'reports-complaints-list');
    assert.ok(listCard, 'the list has its own card'); assert.deepEqual(listCard.tabs, ['complaints']);
    assert.match(listCard.text, new RegExp('The list opens on the last ' + days + ' days: change the two dates above it to see older complaints\\.'));
    assert.match(entry.en.a, new RegExp('The list shows the last ' + days + ' days; change the dates to see older ones\\.'));
    assert.match(entry.sw.a, new RegExp('Orodha inaonyesha siku ' + days + ' zilizopita; badilisha tarehe kuona za zamani\\.'));
    await rest();
  })();
  async function rest() {
  const holder = { source: 'portal', allTabs: false, tabs: ['complaints'], leader: false }, admin = { source: 'portal', allTabs: true, tabs: [], leader: false };
  const others = [{ source: 'portal', allTabs: false, tabs: ['dashboard'], leader: false }, { source: 'call', allTabs: false, tabs: [], leader: true }, { source: 'call', allTabs: false, tabs: [], leader: false }];
  for (const s of [holder, admin]) {
    assert.equal(faqAllowed(entry, s), true);
    for (const q of [entry.sw.q, entry.en.q, 'nasajili vipi lalamiko la mteja', 'how do I register a complaint', 'lalamiko litaonekana kwenye kadi ya mteja?', 'does a complaint show on the customer card',
      'docket ya mteja naiandika wapi kwenye lalamiko', 'where do I put the docket number on a complaint', 'malalamiko ya mteja yanasajiliwa wapi']) {
      const m = M.faqMatch(s, q);
      assert.equal(m.best && m.best.id, 'complaint-register', JSON.stringify(s.tabs) + ' asks "' + q + '": ' + JSON.stringify({ best: m.best && m.best.id, near: m.near.map(n => n.id) }));
    }
  }
  /* A DOCKET IS NOT THIS ANSWER'S WORD. The first form gave the entry phrase keys about a docket ("docket_number", "namba_ya_docket" ...) and a deliberate break
     showed nothing held them: asked what a docket number is, or where a loan's docket is found, the helper answered how to register a complaint. A question
     about a docket that names no complaint brings this answer neither given nor offered; one that names a complaint still finds it (above). */
  const mine = FAQ_KEYS['complaint-register'];
  assert.ok(Array.isArray(mine) && mine.length >= 5, 'the entry has its keys');
  for (const k of mine) {
    assert.ok(!/docket/.test(k), 'no key of this answer is about a docket: ' + k);
    for (const [id, keys] of Object.entries(FAQ_KEYS)) if (id !== 'complaint-register') assert.ok(!keys.includes(k), 'the key "' + k + '" is this answer\'s alone (it is also on ' + id + ')');
  }
  for (const s of [holder, admin]) {
    for (const q of ['what is a docket number', 'docket ni nini', 'namba ya docket ni nini', 'docket ya mteja inapatikana wapi', 'where do I find the docket number of a loan', 'docket no ya mkopo ni ipi',
      'is history by docket on the card', 'historia inafuata docket?']) {
      const m = M.faqMatch(s, q);
      assert.ok(!(m.best && m.best.id === 'complaint-register') && !m.near.some(n => n.id === 'complaint-register'), 'a docket question that names no complaint: "' + q + '" -> ' + JSON.stringify({ best: m.best && m.best.id, near: m.near.map(n => n.id) }));
    }
  }
  for (const s of others) {
    assert.equal(faqAllowed(entry, s), false, 'not offered to ' + JSON.stringify(s));
    for (const q of [entry.sw.q, entry.en.q, 'how do I register a complaint']) { const m = M.faqMatch(s, q); assert.ok(!(m.best && m.best.id === 'complaint-register') && !m.near.some(n => n.id === 'complaint-register'), 'not given to somebody without the screen: ' + q); }
  }
  }
});
