/* LEAVE / HOLIDAY REQUESTS -- the FOMU YA RUHUSA NA LIKIZO Google Form moved into the portal
 * the same way the salary-advance sheet was: "the tunnels and approvals must be the same to
 * advances when people request leaves / holidays" (api/_lib/portal-core.js's leave section).
 *
 * The routing itself (who approves whose request) is advance's own engine, already exercised
 * against roles/access_codes elsewhere; what is new here is leave_requests' own shape: the
 * day count from two dates, the overlap guard, the balance (Approved-only, against
 * LEAVE_ANNUAL_DAYS), expiry by start date rather than by calendar month, and the missing-
 * table fallback. Clock pinned to Thursday 2026-11-12 noon EAT, the day this shipped.
 *
 * WHO IS ASKING (handbook Part 332; the owner, 26 Dec 2026: "i think we agreed never to find
 * (... Pick your name above ...) such in request since now everyone has their a/cs unless tell
 * them to login with their id input if they didnt fill it"). The leave ask decides it by the
 * advance's own definition (advAsker_): a personal code that carries a Staff ID, or a team
 * code's registered handset, IS the asker; a person nothing proves gets no list of names and
 * files nothing; a name is chosen only by an admin, by customer service off its roster, and on
 * a book that has not got the Staff ID column. So the two codes of this file carry their Staff
 * IDs, as real ones do, and the tests at the foot hold every other case. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');

const NOW = Date.parse('2026-11-12T09:00:00Z');   // Thursday noon EAT
// isAdminUser (api/_lib/system-gate.js) reads the resolved tabs, not the role text: 'settings' is what ADMIN_TABS always carries.
const ADMIN = { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'leavereq', 'leaveappr', 'leaverep'] };
const FO = { code: 'KON', name: 'KONGOWE', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['leavereq'] };
const GMO = { code: 'G', name: 'JUMA G', role: 'GMO', teams: ['KONGOWE'], tabs: ['leavereq', 'leaveappr', 'leaverep'] };

// Each personal code of the book carries its Staff ID (the registry's S1 and S2), as real ones do: added here, so that the book below reads as it always did.
const linked = t => { t.access_codes.find(c => c.code === 'KON').staff_id = 'S1'; t.access_codes.find(c => c.code === 'G').staff_id = 'S2'; return t; };
function tables() {
  return linked({
    teams: [{ team: 'KONGOWE', zone: 'LAKE ZONE', gmo: 'JUMA G', manager: 'BOSS' }],
    roles: [
      { role: 'ADMIN', tabs: ['leavereq', 'leaveappr', 'leaverep'] },
      // FIELD OFFICER's requests are routed to the GMO role, in zone -- advance's own rule, read again here.
      { role: 'FIELD OFFICER', tabs: ['leavereq'], approver_role: 'GMO' },
      { role: 'GMO', tabs: ['leavereq', 'leaveappr', 'leaverep'] },
    ],
    access_codes: [
      { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null },
      { code: 'KON', name: 'KONGOWE', role: 'FIELD OFFICER', teams: ['KONGOWE'] },
      { code: 'G', name: 'JUMA G', role: 'GMO', teams: ['KONGOWE'] },
    ],
    staff_registry: [
      { id: 'S1', name: 'ASHA K', role: 'FIELD OFFICER', zone: 'LAKE ZONE', status: 'Active' },
      { id: 'S2', name: 'JUMA G', role: 'GMO', zone: 'LAKE ZONE', status: 'Active' },
    ],
    settings: [],
    leave_requests: [],
  });
}

test('the ask: a recognised field officer IS the asker -- no list of names, their own record and balance, the reasons list, and who will decide it', async () => {
  const d = await portalApi(fakeDb(tables()), FO, 'leaveRequestPage', {}, NOW);
  assert.equal(d.on, true);
  assert.equal(d.mine, true); assert.equal(d.mineBy, 'code'); assert.equal(d.mineWhy, null); assert.equal(d.mineNote, null); assert.equal(d.pick, null);
  assert.deepEqual(d.staff, [], 'no list of names for a person the server recognises');
  assert.equal(d.count, 1, 'only how many names their role has in the zone: the field officer, not the GMO');
  assert.deepEqual(d.chosen, { id: 'S1', name: tables().staff_registry[0].name, role: 'FIELD OFFICER', zone: 'LAKE ZONE' }, 'their own record, with nothing picked');
  assert.ok(d.reasons.includes('LIKIZO') && d.reasons.includes('Other'), 'the ported reason list');
  assert.equal(d.route.kind, 'role'); assert.equal(d.route.label.split(' ')[0], 'GMO', 'routed to the GMO role, by advance\'s own rule');
  assert.deepEqual(d.balance, { annualDays: 26, taken: 0, pending: 0, remaining: 26 }, 'nothing asked yet: the sheet\'s own default');
  assert.deepEqual(d.myHistory, [], 'their own requests: none yet');
  // the form's name decides nothing for them: a colleague's ID sent by an old page is read for nobody else
  const other = await portalApi(fakeDb(tables()), FO, 'leaveRequestPage', { staffId: 'S2' }, NOW);
  assert.equal(other.chosen.id, 'S1');
});
test('the ask itself: days is the two dates, inclusive -- never a third typed number', async () => {
  const db = fakeDb(tables());
  const r = await portalApi(db, FO, 'leaveRequest', { staffId: 'S1', startDate: '2026-11-16', endDate: '2026-11-18', reason: 'LIKIZO', coverName: 'BAKARI' }, NOW);
  assert.equal(r.days, 3, 'Mon to Wed, inclusive');
  assert.equal(r.route.label.split(' ')[0], 'GMO');
  const rows = await db.from('leave_requests').select('*');
  assert.equal(rows.data.length, 1);
  assert.equal(rows.data[0].req_role, 'FIELD OFFICER'); assert.equal(rows.data[0].zone, 'LAKE ZONE');
  assert.equal(rows.data[0].cover_name, 'BAKARI'); assert.equal(rows.data[0].approval, 'Pending');
});

test('a same-day request is one day, not zero; a return before the start is refused', async () => {
  const db = fakeDb(tables());
  const r = await portalApi(db, FO, 'leaveRequest', { staffId: 'S1', startDate: '2026-11-16', endDate: '2026-11-16', reason: 'UGONJWA' }, NOW);
  assert.equal(r.days, 1);
  await assert.rejects(() => portalApi(fakeDb(tables()), FO, 'leaveRequest', { staffId: 'S1', startDate: '2026-11-16', endDate: '2026-11-10', reason: 'UGONJWA' }, NOW),
    /haiwezi kuwa kabla/);
});

test('an overlapping request is refused -- the Google Form had no such check at all, this is new', async () => {
  const db = fakeDb(tables());
  await portalApi(db, FO, 'leaveRequest', { staffId: 'S1', startDate: '2026-11-16', endDate: '2026-11-20', reason: 'LIKIZO' }, NOW);
  await assert.rejects(
    () => portalApi(db, FO, 'leaveRequest', { staffId: 'S1', startDate: '2026-11-19', endDate: '2026-11-22', reason: 'MSIBA' }, NOW),
    /linalogongana/);
  // A request OUTSIDE the first one's dates is unaffected.
  const r = await portalApi(db, FO, 'leaveRequest', { staffId: 'S1', startDate: '2026-11-23', endDate: '2026-11-23', reason: 'MSIBA' }, NOW);
  assert.equal(r.days, 1);
});

test('the balance: Approved days are deducted, Pending days are shown but not deducted -- unlike the sheet\'s own unconditional SUMIF', async () => {
  const db = fakeDb(tables());
  const a = await portalApi(db, FO, 'leaveRequest', { staffId: 'S1', startDate: '2026-11-16', endDate: '2026-11-20', reason: 'LIKIZO' }, NOW);
  const b = await portalApi(db, FO, 'leaveRequest', { staffId: 'S1', startDate: '2026-11-23', endDate: '2026-11-24', reason: 'UGONJWA' }, NOW);
  await portalApi(db, GMO, 'leaveDecide', { updates: [{ id: a.id, approval: 'Approved', comment: '' }] }, NOW);
  const pick = await portalApi(db, FO, 'leaveRequestPage', { staffId: 'S1' }, NOW);
  assert.deepEqual(pick.balance, { annualDays: 26, taken: 5, pending: 2, remaining: 21 }, 'a\'s 5 approved days taken; b\'s 2 pending, shown, not subtracted');
  // Disapprove b: it stops counting as pending, and never counted against the balance at all.
  await portalApi(db, GMO, 'leaveDecide', { updates: [{ id: b.id, approval: 'Disapproved', comment: 'hapana' }] }, NOW);
  const after = await portalApi(db, FO, 'leaveRequestPage', { staffId: 'S1' }, NOW);
  assert.deepEqual(after.balance, { annualDays: 26, taken: 5, pending: 0, remaining: 21 });
});

/* "26-day annual leave allowance should reset each calendar year" -- the owner, 13 Nov 2026,
   answering the question Part 58/59 flagged rather than guessed. The balance now sums only
   the current calendar year's own requests; a past year's Approved days are kept in the table
   and in the report -- nothing is deleted or hidden -- they simply stop costing the new
   year's allowance. */
test('the balance resets each calendar year: a past year\'s approved days are kept in the report but no longer cost the new year\'s allowance', async () => {
  const t = tables();
  t.leave_requests.push({ id: 'old1', staff_id: 'S1', staff_name: 'ASHA K', zone: 'LAKE ZONE', req_role: 'FIELD OFFICER',
    start_date: '2025-11-16', end_date: '2025-11-20', days: 5, reason: 'LIKIZO', approval: 'Approved',
    submitted_at: '2025-11-01T08:00:00Z' });
  const db = fakeDb(t);
  const pick = await portalApi(db, FO, 'leaveRequestPage', { staffId: 'S1' }, NOW);
  assert.deepEqual(pick.balance, { annualDays: 26, taken: 0, pending: 0, remaining: 26 },
    "2025's 5 approved days do not touch 2026's balance");
  // This year's own request still counts, exactly as it always did.
  const a = await portalApi(db, FO, 'leaveRequest', { staffId: 'S1', startDate: '2026-11-16', endDate: '2026-11-18', reason: 'LIKIZO' }, NOW);
  await portalApi(db, GMO, 'leaveDecide', { updates: [{ id: a.id, approval: 'Approved', comment: '' }] }, NOW);
  const after = await portalApi(db, FO, 'leaveRequestPage', { staffId: 'S1' }, NOW);
  assert.deepEqual(after.balance, { annualDays: 26, taken: 3, pending: 0, remaining: 23 });
  // The past request is still there, still reportable -- only the balance's own arithmetic
  // changed, not the history.
  const rep = await portalApi(db, GMO, 'leaveReport', { from: '2025-01-01', to: '2025-12-31', approval: 'ALL' }, NOW);
  assert.ok(rep.rows.some(r => r.id === 'old1'), "2025's request is still visible in the report, never deleted");
});

test('the desk: the GMO sees the field officer\'s pending request by role routing, decides it, and it leaves pending', async () => {
  const db = fakeDb(tables());
  const r = await portalApi(db, FO, 'leaveRequest', { staffId: 'S1', startDate: '2026-11-16', endDate: '2026-11-18', reason: 'LIKIZO' }, NOW);
  const q0 = await portalApi(db, GMO, 'leaveQueue', {}, NOW);
  assert.equal(q0.count, 1); assert.equal(q0.pending[0].staff_name, 'ASHA K'); assert.equal(q0.pending[0].routeKind, 'role');
  const dec = await portalApi(db, GMO, 'leaveDecide', { updates: [{ id: r.id, approval: 'Approved', comment: 'sawa' }] }, NOW);
  assert.equal(dec.approved, 1);
  const q1 = await portalApi(db, GMO, 'leaveQueue', {}, NOW);
  assert.equal(q1.count, 0); assert.equal(q1.recent.length, 1); assert.equal(q1.recent[0].approval, 'Approved');
  // A field officer holds no leaveappr tab at all -- the desk is its own tab now, not a pill on the ask -- so the gate refuses outright.
  await assert.rejects(() => portalApi(db, FO, 'leaveQueue', {}, NOW), /leaveappr|ask the admin/i);
  const again = await portalApi(db, GMO, 'leaveDecide', { updates: [{ id: r.id, approval: 'Disapproved', comment: 'x' }] }, NOW);
  assert.deepEqual(again, { updated: 0, approved: 0, disapproved: 0, skipped: ['ASHA K: already Approved -- a request is decided once'] });
});

test('a stray tick outside this desk is skipped, not fatal to the rest of a bulk decision', async () => {
  const db = fakeDb(tables());
  const r = await portalApi(db, FO, 'leaveRequest', { staffId: 'S1', startDate: '2026-11-16', endDate: '2026-11-16', reason: 'LIKIZO' }, NOW);
  const res = await portalApi(db, GMO, 'leaveDecide', { updates: [{ id: r.id, approval: 'Approved', comment: '' }, { id: 'ffffffff-ffff-ffff-ffff-ffffffffffff', approval: 'Approved', comment: '' }] }, NOW);
  assert.equal(res.approved, 1); assert.equal(res.skipped.length, 1);
});

test('expired: a request not decided before its own start date can no longer be decided, and reads Expired, not Pending', async () => {
  const db = fakeDb(tables());
  const past = await portalApi(db, FO, 'leaveRequest', { staffId: 'S1', startDate: '2026-11-10', endDate: '2026-11-11', reason: 'UGONJWA' }, Date.parse('2026-11-09T09:00:00Z'));
  const q = await portalApi(db, GMO, 'leaveQueue', {}, NOW);   // NOW is after 2026-11-10
  assert.equal(q.count, 0, 'not pending any more'); assert.equal(q.expiredCount, 1);
  assert.equal(q.expired[0].approval, 'Expired');
  const dec = await portalApi(db, GMO, 'leaveDecide', { updates: [{ id: past.id, approval: 'Approved', comment: '' }] }, NOW);
  assert.deepEqual(dec, { updated: 0, approved: 0, disapproved: 0, skipped: [dec.skipped[0]] });
  assert.match(dec.skipped[0], /expired -- its start date \(2026-11-10\) came and went undecided/);
  // The database row itself is now written Expired too (leaveExpireOld_), not just read that way.
  const raw = await db.from('leave_requests').select('approval').eq('id', past.id);
  assert.equal(raw.data[0].approval, 'Expired');
});

test('the report: Approved by default, by zone, with each row\'s own balance after', async () => {
  const db = fakeDb(tables());
  const r = await portalApi(db, FO, 'leaveRequest', { staffId: 'S1', startDate: '2026-11-16', endDate: '2026-11-20', reason: 'LIKIZO' }, NOW);
  await portalApi(db, GMO, 'leaveDecide', { updates: [{ id: r.id, approval: 'Approved', comment: '' }] }, NOW);
  const rep = await portalApi(db, GMO, 'leaveReport', { from: '2026-11-01', to: '2026-11-30' }, NOW);
  assert.equal(rep.approval, 'Approved'); assert.equal(rep.count, 1); assert.equal(rep.days, 5); assert.equal(rep.approvedDays, 5);
  assert.equal(rep.rows[0].staff_name, 'ASHA K'); assert.deepEqual(rep.rows[0].balance, { annualDays: 26, taken: 5, pending: 0, remaining: 21 });
  assert.equal(rep.summary[0].zone, 'LAKE ZONE'); assert.equal(rep.summary[0].approvedDays, 5);
});

test('no month to close: leave has no finance Finalize, unlike advance -- a decision made in a later calendar month still stands', async () => {
  const db = fakeDb(tables());
  // Filed in November, FOR a December date -- still well before its own start date, a month
  // later, which is exactly where advance's own calendar-month lock would have closed it.
  const r = await portalApi(db, FO, 'leaveRequest', { staffId: 'S1', startDate: '2026-12-15', endDate: '2026-12-16', reason: 'LIKIZO' }, NOW);
  const nextMonth = Date.parse('2026-12-01T09:00:00Z');
  const dec = await portalApi(db, GMO, 'leaveDecide', { updates: [{ id: r.id, approval: 'Approved', comment: '' }] }, nextMonth);
  assert.equal(dec.approved, 1, 'no month-closed refusal exists for leave -- only its own start date can expire it');
});

test('a database without RUN-ME-051 refuses cleanly on every leave action that reads or writes leave_requests, never throws', async () => {
  const db = fakeDb(tables(), { missingTables: ['leave_requests'] });
  // leaveRequestPage's `on` mirrors advRequestPage's own: it reports whether staff_registry (the
  // name picker) is reachable, not leave_requests -- the same design advance already ships with.
  // The ask still draws; it is leaveRequest, leaveQueue and leaveReport (which read leave_requests
  // directly) that must refuse.
  const page = await portalApi(db, FO, 'leaveRequestPage', {}, NOW);
  assert.equal(page.on, true);
  await assert.rejects(() => portalApi(db, FO, 'leaveRequest', { staffId: 'S1', startDate: '2026-11-16', endDate: '2026-11-16', reason: 'LIKIZO' }, NOW), /RUN-ME-051/);
  const q = await portalApi(db, GMO, 'leaveQueue', {}, NOW);
  assert.equal(q.on, false); assert.match(q.note, /RUN-ME-051/);
  const rep = await portalApi(db, GMO, 'leaveReport', {}, NOW);
  assert.equal(rep.on, false); assert.match(rep.note, /RUN-ME-051/);
});

test('neither migration run at all (a fresh database): the ask says so plainly instead of pretending there is nobody to pick', async () => {
  const db = fakeDb(tables(), { missingTables: ['leave_requests', 'staff_registry'] });
  const page = await portalApi(db, FO, 'leaveRequestPage', {}, NOW);
  assert.equal(page.on, false); assert.match(page.note, /RUN-ME-051/); assert.deepEqual(page.staff, []);
});

test('the annual allowance: admin alone can change it, from the report screen the owner expected to find it on', async () => {
  const db = fakeDb(tables());
  const before = await portalApi(db, GMO, 'leaveReport', {}, NOW);
  assert.equal(before.annualDays, 26); assert.equal(before.canSetAnnualDays, false, 'a GMO sees the figure but not the edit control');
  await assert.rejects(() => portalApi(db, GMO, 'leaveSetAnnualDays', { days: 30 }, NOW), /admin/i);
  const adminBefore = await portalApi(db, ADMIN, 'leaveReport', {}, NOW);
  assert.equal(adminBefore.canSetAnnualDays, true);
  const r = await portalApi(db, ADMIN, 'leaveSetAnnualDays', { days: 30 }, NOW);
  assert.deepEqual(r, { annualDays: 30 });
  const after = await portalApi(db, ADMIN, 'leaveReport', {}, NOW);
  assert.equal(after.annualDays, 30, 'reads back from the one Setting, not cached from the old value');
  const pick = await portalApi(db, FO, 'leaveRequestPage', { staffId: 'S1' }, NOW);
  assert.equal(pick.balance.annualDays, 30, 'the ask\'s own balance reads the new figure too -- one Setting, not two');
  await assert.rejects(() => portalApi(db, ADMIN, 'leaveSetAnnualDays', { days: -1 }, NOW), /sifuri|zero/i);
});

test('without RUN-ME-045, leavereq and leaveappr are now two tabs like advance\'s own: holding leaveappr is trusted, holding only leavereq is not', async () => {
  // access_codes.supervisor absent -> advRouting_'s own signal for "RUN-ME-045 not run", routing.on = false.
  const db = fakeDb(tables(), { missingColumns: { access_codes: ['supervisor'] } });
  // The history pane is the viewer's own role's requests (ilike req_role) -- not the approval
  // queue -- so a GMO's own leave request (S2, JUMA G, a GMO themselves) is what proves this.
  await portalApi(db, GMO, 'leaveRequest', { staffId: 'S2', startDate: '2026-11-16', endDate: '2026-11-18', reason: 'UGONJWA' }, NOW);
  const foPage = await portalApi(db, FO, 'leaveRequestPage', {}, NOW);
  assert.equal(foPage.routingOn, false);
  assert.equal(foPage.canHistory, false, 'FO holds only leavereq -- never trusted as an approver, routing columns or not');
  assert.deepEqual(foPage.history, [], 'and not a colleague\'s dates, cover name or reason either');
  // GMO genuinely holds leaveappr (ticked on Roles & access, same as GMO's own advappr) -- trusted the same way
  // advRequestPage's own legacy fallback trusts advappr, since nobody is handed that tab who should not decide.
  const gmoPage = await portalApi(db, GMO, 'leaveRequestPage', {}, NOW);
  assert.equal(gmoPage.canHistory, true, 'GMO holds leaveappr, so the legacy fallback trusts it, exactly as advance\'s own does for advappr');
  // a recognised person's page shows their OWN requests in the history's place (handbook Part 332, as the advance page has since Part 255)
  assert.deepEqual(gmoPage.history, []); assert.equal(gmoPage.myHistory.length, 1);
  // ...and an approver the server does not recognise still reads the role's history of the zone, by the same fallback
  db._dump('access_codes').push({ code: 'G2', name: 'DEMO GMO TWO', role: 'GMO', teams: ['KONGOWE'] });
  const gmo2Page = await portalApi(db, { code: 'G2', name: 'DEMO GMO TWO', role: 'GMO', teams: ['KONGOWE'], tabs: ['leavereq', 'leaveappr', 'leaverep'] }, 'leaveRequestPage', {}, NOW);
  assert.equal(gmo2Page.mine, false); assert.equal(gmo2Page.canHistory, true); assert.equal(gmo2Page.history.length, 1);
  const adminPage = await portalApi(db, ADMIN, 'leaveRequestPage', {}, NOW);
  assert.equal(adminPage.canHistory, true); assert.equal(adminPage.history.length, 1, 'admin always sees it regardless');
});

test('customer service: one shared code, names off the call-agents roster, no zone -- the same special case advance makes', async () => {
  const t = tables();
  t.access_codes.push({ code: 'CS', name: 'CS DESK', role: 'CUSTOMER SERVICE', teams: null });
  t.roles.push({ role: 'CUSTOMER SERVICE', tabs: ['leavereq'], approver_role: 'GMO' });
  t.call_agents = [{ user_id: 'u1', names: 'HAPPY AGENT' }];
  const CS = { code: 'CS', name: 'CS DESK', role: 'CUSTOMER SERVICE', teams: null, tabs: ['leavereq'] };
  const db = fakeDb(t);
  const page = await portalApi(db, CS, 'leaveRequestPage', {}, NOW);
  assert.deepEqual(page.staff.map(s => s.name), ['HAPPY AGENT']);
  const r = await portalApi(db, CS, 'leaveRequest', { staffName: 'HAPPY AGENT', startDate: '2026-11-16', endDate: '2026-11-16', reason: 'LIKIZO' }, NOW);
  assert.equal(r.zone, null, 'customer service requests carry no zone, like advance\'s');
});

/* MANY TICKS, FEW TRIPS -- the leave desk's bulk save is the advance desk's, and failed the same
   way on a big tick ("ticking multiple advance requests to approve at once fails unless one by
   one", the owner, 16 Nov 2026): every ticked id in one address, then a trip to the database
   for each request. Read in chunks and saved one statement a chunk, like advance's. */
test('the desk: a big tick is saved in a few statements, never one a request', async () => {
  const db0 = fakeDb(tables());
  await portalApi(db0, FO, 'leaveRequest', { staffId: 'S1', startDate: '2026-11-16', endDate: '2026-11-16', reason: 'LIKIZO' }, NOW);
  const rows = db0._dump('leave_requests');
  const proto = rows[0];
  const N = 130;
  const uid = i => '00000000-0000-4000-8000-' + String(i).padStart(12, '0');
  for (let i = 2; i <= N; i++) rows.push({ ...proto, id: uid(i), staff_id: 'X' + i, staff_name: 'STAFF ' + i });
  let writes = 0; const lists = [];
  const db = { ...db0, from(name) {
    const q = db0.from(name);
    if (name !== 'leave_requests') return q;
    const inn = q.in.bind(q), upd = q.update.bind(q);
    q.in = (c, v) => { if (c === 'id') lists.push(v.length); return inn(c, v); };
    q.update = patch => { writes++; return upd(patch); };
    return q; } };
  const out = await portalApi(db, GMO, 'leaveDecide', { updates: rows.map(r => ({ id: r.id, approval: 'Approved', comment: 'sawa' })) }, NOW);
  assert.deepEqual([out.approved, out.disapproved, out.skipped.length], [N, 0, 0]);
  assert.equal(writes, 3, '130 requests are three statements, where they were 130');
  assert.ok(Math.max(...lists) <= 60, 'no address carries more than sixty ids: ' + Math.max(...lists));
  assert.equal(db0._dump('leave_requests').filter(r => r.approval === 'Approved' && r.decided_by === 'JUMA G').length, N);
});

/* ---------------- who is asking (handbook Part 332) ---------------- */

const TODAY_ASK = { startDate: '2026-11-16', endDate: '2026-11-17', reason: 'LIKIZO' };
const rowsOf = db => db._dump('leave_requests');

test('NOBODY PICKS THEIR OWN NAME: a personal code with no Staff ID gets no list and files nothing, is told to fill it in, and is recognised the moment it has', async () => {
  const t = tables();
  t.access_codes.push({ code: 'KO2', name: 'DEMO OFFICER TWO', role: 'FIELD OFFICER', teams: ['KONGOWE'] });
  t.staff_registry.push({ id: 'S3', name: 'DEMO OFFICER TWO', role: 'FIELD OFFICER', zone: 'LAKE ZONE', status: 'Active' });
  const U = { code: 'KO2', name: 'DEMO OFFICER TWO', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['leavereq'] };
  const db = fakeDb(t);
  const page = await portalApi(db, U, 'leaveRequestPage', { staffId: 'S1' }, NOW);
  assert.equal(page.on, true); assert.equal(page.mine, false); assert.equal(page.mineBy, null); assert.equal(page.mineWhy, 'unlinked'); assert.equal(page.pick, null);
  assert.match(page.mineNote, /Hujajaza Staff ID yako/); assert.match(page.mineNote, /Your Staff ID is not filled in/); assert.match(page.mineNote, /HOPE Calls/);
  assert.deepEqual(page.staff, [], 'no list of names'); assert.equal(page.count, 2, 'only how many');
  assert.equal(page.chosen, null, 'the name the form sent is read for nobody'); assert.equal(page.balance, null); assert.equal(page.myHistory, null);
  assert.equal(JSON.stringify(page).includes(t.staff_registry[0].name), false, 'a colleague\'s name is nowhere in the answer');
  assert.equal((await portalApi(db, U, 'leaveRequestPage', { staffName: t.staff_registry[0].name }, NOW)).chosen, null, 'nor a name sent as a name');
  // the request is refused in the words the page showed, whatever name it carries, and nothing is written
  for (const who of [{ staffId: 'S1' }, { staffId: 'S3' }, { staffName: 'DEMO OFFICER TWO' }, {}]) {
    await assert.rejects(() => portalApi(db, U, 'leaveRequest', { ...who, ...TODAY_ASK }, NOW), e => e.status === 400 && e.message === page.mineNote, JSON.stringify(who));
  }
  assert.equal(rowsOf(db).length, 0, 'nothing was filed under anybody\'s name');
  // they type their OWN Staff ID (the Dashboard card's own function, pressed from the request screen): recognised at once
  assert.equal((await portalApi(db, U, 'leaderStaffIdSet', { staffId: 'S3' }, NOW)).ok, true);
  const now = await portalApi(db, U, 'leaveRequestPage', {}, NOW);
  assert.equal(now.mine, true); assert.equal(now.mineBy, 'code'); assert.equal(now.chosen.id, 'S3'); assert.equal(now.mineNote, null);
  const r = await portalApi(db, U, 'leaveRequest', { ...TODAY_ASK }, NOW);
  assert.equal(r.staffId, 'S3'); assert.equal(rowsOf(db)[0].staff_id, 'S3');
});

test('EVERY WAY A STAFF ID CAN FAIL TO PROVE THE PERSON IS SAID IN WORDS: an Inactive record, a record of another role or zone, a check that could not be made -- and none of them brings a list back', async () => {
  const t = tables();
  t.staff_registry.push({ id: 'S4', name: 'DEMO OFFICER GONE', role: 'FIELD OFFICER', zone: 'LAKE ZONE', status: 'Inactive' },
    { id: 'S5', name: 'DEMO OFFICER FAR', role: 'FIELD OFFICER', zone: 'COAST ZONE', status: 'Active' });
  t.access_codes.push({ code: 'K4', name: 'DEMO OFFICER GONE', role: 'FIELD OFFICER', teams: ['KONGOWE'], staff_id: 'S4' },
    { code: 'K5', name: 'DEMO OFFICER FAR', role: 'FIELD OFFICER', teams: ['KONGOWE'], staff_id: 'S5' },
    { code: 'K6', name: 'DEMO OFFICER ELSE', role: 'FIELD OFFICER', teams: ['KONGOWE'], staff_id: 'S2' },
    { code: 'K7', name: 'DEMO OFFICER NONE', role: 'FIELD OFFICER', teams: ['KONGOWE'], staff_id: 'NOPE' });
  const u = (code, name) => ({ code, name, role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['leavereq'] });
  for (const [code, name, why, re] of [['K4', 'DEMO OFFICER GONE', 'unusable', /Inactive or not there/], ['K7', 'DEMO OFFICER NONE', 'unusable', /Ask HR to look at it/],
    ['K5', 'DEMO OFFICER FAR', 'roster', /another role or zone/], ['K6', 'DEMO OFFICER ELSE', 'roster', /Sign in again \(HOPE Calls, or here with your own code\)[^/]*ask HR to set the right zone\./]]) {
    const db = fakeDb(JSON.parse(JSON.stringify(t)));
    const page = await portalApi(db, u(code, name), 'leaveRequestPage', { staffId: 'S1' }, NOW);
    assert.equal(page.mine, false, code); assert.equal(page.mineWhy, why, code); assert.match(page.mineNote, re, code); assert.ok(page.mineNote.includes(' / '), code + ': both languages');
    assert.deepEqual(page.staff, [], code + ': no list'); assert.equal(page.pick, null, code); assert.equal(page.chosen, null, code); assert.equal(page.myHistory, null, code);
    await assert.rejects(() => portalApi(db, u(code, name), 'leaveRequest', { staffId: 'S1', ...TODAY_ASK }, NOW), e => e.status === 400 && e.message === page.mineNote, code);
    assert.equal(rowsOf(db).length, 0, code + ': nothing filed');
  }
  // a read of the Staff ID that fails is "not known just now": never a failed screen, never a list, and nothing filed under the name the form sent
  const db = fakeDb(tables());
  const from = db.from.bind(db);
  db.from = n => { const q = from(n); if (n === 'access_codes') { const sel = q.select.bind(q); q.select = (cols, ...r) => { if (cols === 'staff_id') throw new Error('connection reset'); return sel(cols, ...r); }; } return q; };
  const page = await portalApi(db, FO, 'leaveRequestPage', { staffId: 'S1' }, NOW);
  assert.equal(page.on, true); assert.equal(page.mine, false); assert.equal(page.mineWhy, 'retry'); assert.match(page.mineNote, /Open the page again/); assert.deepEqual(page.staff, []);
  await assert.rejects(() => portalApi(db, FO, 'leaveRequest', { staffId: 'S1', ...TODAY_ASK }, NOW), e => e.status === 400 && e.message === page.mineNote);
  assert.equal(rowsOf(db).length, 0);
});

test('A TEAM CODE IS RECOGNISED BY ITS REGISTERED HANDSET: the officer who holds the phone is the asker whatever the form names; with no handset it is told to sign in through HOPE Calls with its Staff ID', async () => {
  const t = tables();
  t.teams[0].team_code = 'KON 123';
  t.staff_registry.push({ id: 'S3', name: 'DEMO OFFICER TWO', role: 'FIELD OFFICER', zone: 'LAKE ZONE', status: 'Active' });
  t.call_users = [{ user_id: 'U1', name: 'DEMO OFFICER TWO', team: 'KONGOWE', role: 'OFFICER', is_leader: false, device_id: 'dev1', staff_id: 'S3', active: true },
    { user_id: 'U2', name: 'DEMO LEADER', team: 'KONGOWE', role: 'LEADER', is_leader: true, device_id: 'dev2', staff_id: 'S2', active: true }];
  const TEAM = { code: 'KON 123', name: 'KONGOWE \u00b7 F.O', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['leavereq'], teamCode: true };
  const db = fakeDb(t);
  const page = await portalApi(db, TEAM, 'leaveRequestPage', { staffId: 'S1', dev: 'dev1' }, NOW);
  assert.equal(page.mine, true); assert.equal(page.mineBy, 'device'); assert.equal(page.chosen.id, 'S3', 'the phone decides, not the form'); assert.deepEqual(page.staff, []);
  assert.deepEqual(page.balance, { annualDays: 26, taken: 0, pending: 0, remaining: 26 }); assert.deepEqual(page.myHistory, []);
  const r = await portalApi(db, TEAM, 'leaveRequest', { staffId: 'S1', dev: 'dev1', ...TODAY_ASK }, NOW);
  assert.equal(r.staffId, 'S3'); assert.equal(rowsOf(db).length, 1); assert.equal(rowsOf(db)[0].staff_id, 'S3'); assert.equal(rowsOf(db)[0].code, 'KONGOWE', 'the team whose shared code filed it');
  assert.deepEqual((await portalApi(db, TEAM, 'leaveRequestPage', { dev: 'dev1' }, NOW)).myHistory.map(x => x.start_date), ['2026-11-16'], 'and their own request is on their own page');
  // no handset, a handset nobody registered, a leader's handset: nobody, no list, and the words say what to do
  for (const dev of [undefined, '', 'dev-nobody', 'dev2']) {
    const none = await portalApi(db, TEAM, 'leaveRequestPage', { staffId: 'S1', dev }, NOW);
    assert.equal(none.mine, false, String(dev)); assert.equal(none.mineWhy, 'device', String(dev)); assert.equal(none.chosen, null, String(dev)); assert.deepEqual(none.staff, [], String(dev));
    assert.match(none.mineNote, /Open HOPE Calls on your phone, sign in with the team code and your Staff ID/, String(dev)); assert.match(none.mineNote, /GMO/, String(dev));
    await assert.rejects(() => portalApi(db, TEAM, 'leaveRequest', { staffId: 'S1', dev, ...TODAY_ASK, startDate: '2026-12-01', endDate: '2026-12-01' }, NOW), e => e.status === 400 && e.message === none.mineNote, String(dev));
  }
  assert.equal(rowsOf(db).length, 1, 'none of them filed anything');
});

test('AN ADMIN STILL CHOOSES THE STAFF MEMBER IT ASKS FOR, of every role, and is asked for a name when it sent none; a view-only code that does not hold Settings is nobody\'s own', async () => {
  const db = fakeDb(tables());
  const page = await portalApi(db, ADMIN, 'leaveRequestPage', {}, NOW);
  assert.equal(page.pick, 'admin'); assert.equal(page.mine, false); assert.equal(page.mineWhy, null); assert.equal(page.mineNote, null); assert.equal(page.myHistory, null);
  assert.deepEqual(page.staff.map(x => x.id), ['S1', 'S2'], 'every Active name: the admin asks for the staff member it picks');
  const picked = await portalApi(db, ADMIN, 'leaveRequestPage', { staffId: 'S2' }, NOW);
  assert.equal(picked.chosen.id, 'S2'); assert.equal(picked.balance.remaining, 26);
  const r = await portalApi(db, ADMIN, 'leaveRequest', { staffId: 'S2', ...TODAY_ASK }, NOW);
  assert.equal(r.staffId, 'S2'); assert.equal(rowsOf(db)[0].staff_id, 'S2');
  await assert.rejects(() => portalApi(db, ADMIN, 'leaveRequest', { ...TODAY_ASK }, NOW), e => e.status === 400 && /Pick the staff member from the list/.test(e.message));
  // a view-only code of a role, linked or not: never resolved, no list, and told why
  const VIEW = { ...FO, readOnly: true };
  const v = await portalApi(db, VIEW, 'leaveRequestPage', { staffId: 'S1' }, NOW);
  assert.equal(v.mine, false); assert.equal(v.pick, null); assert.equal(v.mineWhy, 'viewonly'); assert.match(v.mineNote, /A view-only code cannot ask/); assert.deepEqual(v.staff, []); assert.equal(v.chosen, null);
});

test('A BOOK THAT HAS NOT GOT THE STAFF ID COLUMN KEEPS THE PICKER, EXACTLY AS BEFORE: nothing can be proved on it, so nothing is asked of anybody', async () => {
  const db = fakeDb(tables(), { missingColumns: { access_codes: ['staff_id'] } });
  const d = await portalApi(db, FO, 'leaveRequestPage', {}, NOW);
  assert.equal(d.on, true); assert.equal(d.pick, 'old'); assert.equal(d.mine, false); assert.equal(d.mineWhy, null); assert.equal(d.mineNote, null);
  assert.deepEqual(d.staff.map(x => x.id), ['S1'], 'only the field officer, not the GMO');
  const pick = await portalApi(db, FO, 'leaveRequestPage', { staffId: 'S1' }, NOW);
  assert.equal(pick.chosen.id, 'S1'); assert.deepEqual(pick.balance, { annualDays: 26, taken: 0, pending: 0, remaining: 26 }); assert.equal(pick.myHistory, null, 'a picked name is handed nobody\'s history');
  const r = await portalApi(db, FO, 'leaveRequest', { staffId: 'S1', ...TODAY_ASK }, NOW);
  assert.equal(r.staffId, 'S1');
  await assert.rejects(() => portalApi(db, FO, 'leaveRequest', { ...TODAY_ASK }, NOW), e => e.status === 400 && /Pick your name from the list/.test(e.message));
  await assert.rejects(() => portalApi(db, FO, 'leaveRequest', { staffId: 'S2', ...TODAY_ASK }, NOW), e => e.status === 403 && /not of your role/.test(e.message), 'the picker\'s own checks stand');
});

test('A RECOGNISED PERSON READS THEIR OWN LEAVE REQUESTS, newest first, and nobody else\'s; one nobody decided before its start date reads Expired and no longer counts as pending', async () => {
  const t = tables();
  const mk = (id, staff, role, start, end, days, approval, at, more = {}) => ({ id, staff_id: staff, staff_name: 'X', zone: 'LAKE ZONE', req_role: role, start_date: start, end_date: end, days, reason: 'LIKIZO',
    cover_name: 'DEMO COVER', notes: 'PRIVATE NOTE', approval, comment: null, decided_by: null, decided_at: null, submitted_at: at, ...more });
  t.leave_requests.push(mk('m1', 'S2', 'GMO', '2026-10-05', '2026-10-06', 2, 'Approved', '2026-10-01T08:00:00Z', { decided_by: 'THE ADMIN', decided_at: '2026-10-02T08:00:00Z', comment: 'sawa' }),
    mk('m2', 'S2', 'GMO', '2026-11-10', '2026-11-10', 1, 'Pending', '2026-11-08T08:00:00Z'),          // its start date came and went undecided
    mk('m3', 'S2', 'GMO', '2026-12-01', '2026-12-03', 3, 'Pending', '2026-11-11T08:00:00Z'),
    mk('o1', 'S1', 'FIELD OFFICER', '2026-11-20', '2026-11-21', 2, 'Pending', '2026-11-12T07:00:00Z'));
  const db = fakeDb(t);
  const page = await portalApi(db, GMO, 'leaveRequestPage', {}, NOW);
  assert.equal(page.mine, true); assert.equal(page.canHistory, true);
  assert.deepEqual(page.myHistory.map(r => r.id), ['m3', 'm2', 'm1'], 'their own, newest first, and not the officer\'s');
  assert.equal(page.myHistory[1].approval, 'Expired');
  assert.deepEqual(Object.keys(page.myHistory[0]).sort(), ['approval', 'comment', 'cover_name', 'days', 'decided_at', 'decided_by', 'end_date', 'id', 'reason', 'start_date', 'submitted_at'],
    'the facts of a request and its decision: no note, no code, no name');
  assert.deepEqual(page.history, [], 'the zone\'s history is not sent in their place');
  assert.deepEqual(page.balance, { annualDays: 26, taken: 2, pending: 3, remaining: 24 }, 'the expired day is not pending any more');
  assert.equal(db._dump('leave_requests').find(r => r.id === 'm2').approval, 'Expired', 'written once the first reader met it, as the zone\'s history does it');
  // the officer's own page holds the officer's own
  assert.deepEqual((await portalApi(db, FO, 'leaveRequestPage', {}, NOW)).myHistory.map(r => r.id), ['o1']);
  // THE REQUEST IS FILED FOR THE PROVED PERSON WHATEVER THE FORM SENT
  const r = await portalApi(db, FO, 'leaveRequest', { staffId: 'S2', staffName: 'X', startDate: '2026-12-10', endDate: '2026-12-10', reason: 'MSIBA' }, NOW);
  assert.equal(r.staffId, 'S1'); assert.equal(db._dump('leave_requests').find(x => x.id === r.id).staff_id, 'S1');
});

test('WHAT WHO-IS-ASKING COSTS THE LEAVE PAGE: one small read of the link and one of the record for a personal code, one of the person\'s own requests when proved; an admin and customer service pay nothing for it', async () => {
  const reads = async (user, args, t = tables()) => {
    const db = fakeDb(t); const log = []; const from = db.from.bind(db);
    db.from = n => { const q = from(n); const sel = q.select.bind(q); q.select = (cols, ...r) => { log.push(n + ':' + cols); return sel(cols, ...r); }; return q; };
    await portalApi(db, user, 'leaveRequestPage', args, NOW);
    return log;
  };
  const proved = await reads(FO, {});
  assert.equal(proved.filter(x => x === 'access_codes:staff_id').length, 1, 'the link, once');
  assert.equal(proved.filter(x => x.startsWith('staff_registry:id, name, role, zone, status, bank, account')).length, 1, 'the linked record, once');
  assert.equal(proved.filter(x => x.startsWith('leave_requests:id, submitted_at, start_date')).length, 1, 'their own requests, once');
  assert.equal(proved.filter(x => x.startsWith('call_users:')).length, 0, 'a personal code reads no handset');
  const approver = await reads(GMO, {});
  assert.equal(approver.filter(x => x.startsWith('leave_requests:id, submitted_at, staff_id')).length, 0, 'a recognised approver\'s page does not read the zone\'s history it is not shown');
  const admin = await reads(ADMIN, {});
  assert.equal(admin.filter(x => x === 'access_codes:staff_id' || x.startsWith('call_users:')).length, 0, 'an admin is never resolved and pays nothing');
  assert.equal(admin.filter(x => x.startsWith('leave_requests:id, submitted_at, staff_id')).length, 1, 'and reads the zone\'s history as before');
});
