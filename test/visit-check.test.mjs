/* The visit check (handbook Part 275): a leader's photo of a defaulter visit is verified or rejected by whoever holds the tab; from the week of the first check only a verified
   visit counts for points, and more if the customer then paid. api/_lib/visits.js, through the portal's own door (the tab gate and the view-only wall are the real ones). Every name and number here is made up. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi, PORTAL_FUNCTIONS } = await import('../api/_lib/portal-core.js');
const { AUDITED, subjectOf } = await import('../api/_lib/audit.js');
const { EXTRA_TABS } = await import('../api/_lib/auth.js');
const V = await import('../api/_lib/visits.js');
const P = await import('../api/_lib/points.js');

const NOW = Date.parse('2026-12-16T09:00:00Z');       // a Wednesday: the last full week is 7-13 Dec; the payment book holds from Monday 7 Dec
const WEEK = '2026-12-07';
const TRIP_A = '11111111-1111-4111-8111-111111111111', TRIP_B = '22222222-2222-4222-8222-222222222222', TRIP_C = '33333333-3333-4333-8333-333333333333';
const PID = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const PIC = 'data:image/jpeg;base64,' + 'QUJD'.repeat(40);

const shot = (n, by, ref, at, trip, o = {}) => ({ id: PID(n), ref, team: 'KONGOWE', party: 'C', photo: PIC, photo_bytes: 120, taken_by: by, taken_at: at, imprest_id: trip, ...o });
const pay = (ref, day, amount) => ({ ref_no: ref, paid_at: day, amount_paid: amount });
const listed = (trip, ref, name) => ({ imprest_id: trip, ref, full_name: name, team: 'KONGOWE', leader: null });
const team = (name, o = {}) => ({ team: name, zone: 'DAR EAST', team_code: name.slice(0, 3) + ' 1', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, ...o });

const book = (o = {}) => ({
  settings: [], points_payouts: [], points_call_weeks: [], checklist_entries: [], performance_records: [], recommendations: [], access_codes: [], staff_registry: [], audit_log: [],
  teams: [team('KONGOWE'), team('MBEZI'), team('TEGETA')],
  call_users: [{ name: 'ASHA OFFICER', role: 'FIELD OFFICER' }, { name: 'DELTA OFFICER', role: 'FIELD OFFICER' }],
  followup_photos: [
    shot(1, 'ASHA OFFICER', 'R1', '2026-12-08T07:00:00.000Z', TRIP_A), shot(2, 'ASHA OFFICER', 'R1', '2026-12-08T07:05:00.000Z', TRIP_A, { party: 'G' }),
    shot(3, 'ASHA OFFICER', 'R2', '2026-12-08T08:00:00.000Z', TRIP_A),
    shot(4, 'ASHA OFFICER', 'R3', '2026-12-09T08:00:00.000Z', TRIP_A),
    shot(5, 'ASHA OFFICER', 'R4', '2026-12-14T08:00:00.000Z', TRIP_A),
    shot(6, 'ASHA OFFICER', 'R6', '2026-11-25T08:00:00.000Z', TRIP_A),
    shot(7, 'ASHA OFFICER', 'R5', '2026-12-09T09:00:00.000Z', null),                        // not taken on a trip: no visit
    shot(8, 'DELTA OFFICER', 'R9', '2026-12-10T08:00:00.000Z', TRIP_B, { team: 'MBEZI' }),
    shot(9, 'ASHA OFFICER', 'R7', '2026-12-13T22:30:00.000Z', TRIP_A),                      // 01:30 on the 14th in East Africa: that day's visit
  ],
  imprest_followup_refs: [listed(TRIP_A, 'R1', 'CUSTOMER ONE'), listed(TRIP_A, 'R2', 'CUSTOMER TWO'), listed(TRIP_A, 'R3', 'CUSTOMER THREE'), listed(TRIP_A, 'R4', 'CUSTOMER FOUR'),
    listed(TRIP_A, 'R6', 'CUSTOMER SIX'), listed(TRIP_A, 'R7', 'CUSTOMER SEVEN'), listed(TRIP_B, 'R9', 'CUSTOMER NINE')],
  followup_visit_checks: [],
  received_payments: [
    pay('R1', '2026-12-12', 5000), pay('R1', '2026-12-13', 2000),
    pay('R2', '2026-12-07', 900), pay('R2', '2026-12-10', 0),        // before the visit, and a nought: neither is "then paid"
    pay('R9', '2026-12-11', 3000),
  ],
  ...o,
});
const mk = (o = {}, opts = {}) => fakeDb(book(o), { rpc: { call_board_rollup: () => ({ w: [], t: [], min: 5, pf: true }) }, ...opts });

const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings'], allTabs: true };
const CHECKER = { code: 'PMO1', name: 'PILI CHECKER', role: 'PMO', teams: ['KONGOWE'], tabs: ['visitchk'] };
const ASHA = { code: 'AO', name: 'ASHA OFFICER', role: 'PMO', teams: ['KONGOWE'], tabs: ['visitchk'] };
const VIEWER = { code: 'VW', name: 'THE VIEWER', role: 'MANAGEMENT', teams: null, tabs: ['visitchk'], readOnly: true };
const BYSTANDER = { code: 'BY', name: 'A BYSTANDER', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['impreq'] };
const FINANCE = { code: 'FIN', name: 'THE FINANCE MANAGER', role: 'MANAGEMENT', teams: null, tabs: ['pointsrep'] };

const list = (db, user = CHECKER) => portalApi(db, user, 'visitCheckList', {}, NOW);
const decide = (db, user, args) => portalApi(db, user, 'visitCheckDecide', args, NOW);
const row = (r, ref) => r.rows.find(x => x.ref === ref);
const points = (db, args = {}, now = NOW) => portalApi(db, FINANCE, 'pointsReport', args, now);
const prow = (r, name) => r.rows.find(x => x.name === name);
const refused = (p, re) => assert.rejects(p, e => (re ? re.test(e.message) : true) && e.status >= 400 && e.status < 500);

test('the functions are registered, the write is on the audit list and the tab can be ticked for a role', () => {
  for (const fn of ['visitCheckList', 'visitCheckPhoto', 'visitCheckDecide']) assert.ok(PORTAL_FUNCTIONS.includes(fn), fn);
  assert.ok(AUDITED.has('visitCheckDecide'));
  assert.equal(AUDITED.has('visitCheckList'), false);
  assert.ok(EXTRA_TABS.includes('visitchk'));
  const s = subjectOf({ ref: 'R1', key: TRIP_A, what: 'rejected', note: 'SECRET WORDS' });
  assert.match(s, /ref=R1/); assert.match(s, /what=rejected/); assert.ok(s.includes('key=' + TRIP_A)); assert.doesNotMatch(s, /SECRET/);
});

test('ONE TRIP, for the imprest card: that trip\'s visits alone, in the same teams and window, by the same rule (handbook Part 304)', async () => {
  const db = mk();
  const one = (user, imprestId) => portalApi(db, user, 'visitCheckList', { imprestId }, NOW);
  const a = await one(CHECKER, TRIP_A);
  assert.deepEqual(a.rows.map(x => x.ref), ['R4', 'R7', 'R3', 'R2', 'R1', 'R6']);
  assert.ok(a.rows.every(x => x.imprestId === TRIP_A && x.canDecide));
  assert.deepEqual((await one(CHECKER, TRIP_B)).rows, [], 'a trip of another team reads as no visit');
  assert.deepEqual((await one(ADMIN, TRIP_B)).rows.map(x => x.ref), ['R9']);
  assert.deepEqual((await one(CHECKER, TRIP_C)).rows, [], 'a trip with no pictures');
  await refused(one(CHECKER, "x' or '1'='1"), /Choose|Chagua|chosen/i);
  await refused(one(BYSTANDER, TRIP_A));
});

test('THE TAB GATE: only the tab (or an admin) may list, see a photo or decide', async () => {
  const db = mk();
  for (const [fn, args] of [['visitCheckList', {}], ['visitCheckPhoto', { photoId: PID(1) }], ['visitCheckDecide', { key: TRIP_A, ref: 'R1', what: 'verified' }]]) {
    await refused(portalApi(db, BYSTANDER, fn, args, NOW));
  }
  assert.deepEqual(db._dump('followup_visit_checks'), []);
  assert.ok((await list(db, ADMIN)).rows.length > 0);
});

test('A VISIT is every photo one trip holds of one customer, in the viewer\'s teams, on the East Africa day of its first photo', async () => {
  const r = await list(mk());
  assert.equal(r.ready, true); assert.equal(r.checksReady, true); assert.equal(r.canDecide, true);
  assert.deepEqual(r.rows.map(x => x.ref), ['R4', 'R7', 'R3', 'R2', 'R1', 'R6'], 'newest first; MBEZI is not the checker\'s team; R5 was not taken on a trip');
  const one = row(r, 'R1');
  assert.equal(one.name, 'CUSTOMER ONE'); assert.equal(one.by, 'ASHA OFFICER'); assert.equal(one.day, '2026-12-08'); assert.equal(one.pc, 1); assert.equal(one.pg, 1);
  assert.deepEqual(one.shots.map(s => [s.id, s.party]), [[PID(1), 'C'], [PID(2), 'G']]);
  assert.equal(row(r, 'R7').day, '2026-12-14', '22:30 UTC is the next day in East Africa');
  assert.equal(one.status, 'waiting');
  assert.ok(JSON.stringify(r).indexOf(PIC) < 0, 'the list carries no picture');
  assert.deepEqual(r.totals, { visits: 6, waiting: 6, verified: 0, rejected: 0, paid: 0 });
  const all = await list(mk(), ADMIN);
  assert.ok(row(all, 'R9'), 'an admin sees every team');
});

test('THE CUSTOMER THEN PAID: a payment from the visit day up to seven days after it, and only what the payment book can still say', async () => {
  const r = await list(mk(), ADMIN);
  assert.deepEqual(row(r, 'R1').paid, { state: 'paid', day: '2026-12-12', amount: 7000 });
  assert.equal(row(r, 'R2').paid.state, 'no', 'paid before the visit and a nought after it: the window is over with nothing');
  assert.equal(row(r, 'R3').paid.state, 'open', 'the seventh day is today');
  assert.equal(row(r, 'R4').paid.state, 'open');
  assert.equal(row(r, 'R6').paid.state, 'unknown', 'the payments of late November are gone: never "did not pay"');
  assert.equal(row(r, 'R9').paid.state, 'paid');
});

test('the edges of the window: the seventh day counts, the eighth does not; before the visit never does', () => {
  const pays = [{ day: '2026-12-15', amount: 100 }];
  assert.equal(V.paidOf('2026-12-08', pays, NOW).state, 'paid');
  assert.equal(V.paidOf('2026-12-07', pays, NOW).state, 'no');
  assert.equal(V.paidOf('2026-12-16', pays, NOW).state, 'open', 'a payment before the visit is not one of its window');
  assert.equal(V.paidKeptFrom(NOW), WEEK);
});

test('VERIFY, REJECT, UNDO: one row a visit, filled from the photos and never from the page', async () => {
  const db = mk();
  const out = await decide(db, CHECKER, { key: TRIP_A, ref: 'R1', what: 'verified', note: '  seen   at the shop ' });
  assert.deepEqual([out.status, out.checkedBy], ['verified', 'PILI CHECKER']);
  let rows = db._dump('followup_visit_checks');
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].imprest_id, rows[0].ref, rows[0].verdict, rows[0].note, rows[0].taken_by, rows[0].team, rows[0].visit_day, rows[0].checked_by],
    [TRIP_A, 'R1', 'verified', 'seen at the shop', 'ASHA OFFICER', 'KONGOWE', '2026-12-08', 'PILI CHECKER']);
  let r = await list(db);
  assert.deepEqual([row(r, 'R1').status, row(r, 'R1').checkedBy, row(r, 'R1').note], ['verified', 'PILI CHECKER', 'seen at the shop']);
  assert.equal(r.totals.verified, 1); assert.equal(r.totals.paid, 1);
  await decide(db, CHECKER, { key: TRIP_A, ref: 'R1', what: 'rejected', note: 'not the customer' });
  rows = db._dump('followup_visit_checks');
  assert.equal(rows.length, 1, 'looking again changes the row');
  assert.equal(rows[0].verdict, 'rejected');
  assert.equal((await decide(db, CHECKER, { key: TRIP_A, ref: 'R1', what: 'undo' })).status, 'waiting');
  assert.deepEqual(db._dump('followup_visit_checks'), []);
});

test('REFUSALS write nothing: a bad verdict, no visit, another team, your own visit, a view-only code', async () => {
  const db = mk();
  await refused(decide(db, CHECKER, { key: TRIP_A, ref: 'R1', what: 'maybe' }), /verify, reject or undo/);
  await refused(decide(db, CHECKER, { key: 'not-a-trip', ref: 'R1', what: 'verified' }));
  await refused(decide(db, CHECKER, { key: TRIP_C, ref: 'R1', what: 'verified' }), /no pictures/);
  await refused(decide(db, CHECKER, { key: TRIP_A, ref: 'R5', what: 'verified' }), /no pictures/);
  await refused(decide(db, CHECKER, { key: TRIP_B, ref: 'R9', what: 'verified' }), /team MBEZI/);
  await refused(decide(db, ASHA, { key: TRIP_A, ref: 'R1', what: 'verified' }), /your own visit/);
  await refused(decide(db, VIEWER, { key: TRIP_A, ref: 'R1', what: 'verified' }), /view-only/);
  assert.deepEqual(db._dump('followup_visit_checks'), []);
  const mine = await list(db, ASHA);
  assert.ok(mine.rows.every(x => x.own && x.canDecide === false), 'her own visits are hers to see, not to check');
  const view = await list(db, VIEWER);
  assert.equal(view.canDecide, false); assert.ok(view.rows.every(x => x.canDecide === false));
});

test('ONE PHOTO at a time, only of a trip and only in the viewer\'s teams', async () => {
  const db = mk();
  const p = await portalApi(db, CHECKER, 'visitCheckPhoto', { photoId: PID(2) }, NOW);
  assert.equal(p.photo, PIC); assert.equal(p.party, 'G'); assert.equal(p.by, 'ASHA OFFICER');
  await refused(portalApi(db, CHECKER, 'visitCheckPhoto', { photoId: PID(8) }, NOW), /not there/);   // MBEZI
  await refused(portalApi(db, CHECKER, 'visitCheckPhoto', { photoId: PID(7) }, NOW), /not there/);   // no trip
  await refused(portalApi(db, CHECKER, 'visitCheckPhoto', { photoId: PID(99) }, NOW), /not there/);
  await refused(portalApi(db, CHECKER, 'visitCheckPhoto', { photoId: 'x' }, NOW));
});

test('BEFORE THE TABLE IS THERE the visits are shown, nothing can be checked and the file is named; with no photo table the tab says which files', async () => {
  const db = mk({}, { missingTables: ['followup_visit_checks'] });
  const r = await list(db);
  assert.equal(r.checksReady, false); assert.equal(r.canDecide, false); assert.match(r.note, /RUN-ME-131/); assert.ok(r.rows.length > 0);
  await refused(decide(db, CHECKER, { key: TRIP_A, ref: 'R1', what: 'verified' }), /RUN-ME-131/);
  await refused(decide(db, CHECKER, { key: TRIP_A, ref: 'R1', what: 'undo' }), /RUN-ME-131/);
  const none = await list(mk({}, { missingTables: ['followup_photos'] }));
  assert.equal(none.ready, false); assert.match(none.note, /RUN-ME-106/); assert.deepEqual(none.rows, []);
});

/* ---------------- the points ---------------- */

const checked = (ref, verdict, day, o = {}) => ({ imprest_id: TRIP_A, ref, verdict, taken_by: 'ASHA OFFICER', team: 'KONGOWE', visit_day: day, checked_by: 'PILI CHECKER', checked_at: day + 'T12:00:00.000Z', note: null, ...o });

test('POINTS before the table: every photographed customer counts, a customer once a week, as before', async () => {
  const r = await points(mk({}, { missingTables: ['followup_visit_checks'] }));
  const a = prow(r, 'ASHA OFFICER');
  assert.equal(a.facts.followup, 3, 'R1, R2, R3 (R4 and R7 are next week, R6 an earlier one)');
  assert.equal(a.parts.followup, 30);
  assert.equal(a.facts.followupPaid, null);
  assert.deepEqual([r.sources.followup.state, r.sources.followup.ready, r.sources.followup.verified, r.sources.followup.paid], ['ok', false, false, null]);
  assert.equal(r.sources.followup.file, V.VISIT_FILE);
});

test('POINTS with the table: only a verified visit counts; a rejected one counts nothing; an unchecked one waits and is neither', async () => {
  const db = mk({ followup_visit_checks: [checked('R1', 'verified', '2026-12-08'), checked('R2', 'rejected', '2026-12-08')] });
  const r = await points(db);
  const a = prow(r, 'ASHA OFFICER');
  assert.equal(a.facts.followup, 1); assert.equal(a.parts.followup, 10);
  assert.equal(a.facts.followupWaiting, 1, 'R3');
  assert.equal(a.facts.followupPaid, 1, 'R1 paid');
  const b = prow(r, 'DELTA OFFICER');
  assert.equal(b.facts.followup, null, 'only a visit nobody has looked at: not measured, never a nought');
  assert.equal(b.parts.followup, null); assert.equal(b.facts.followupWaiting, 1);
  assert.deepEqual([r.sources.followup.ready, r.sources.followup.verified, r.sources.followup.since, r.sources.followup.paid], [true, true, WEEK, 'ok']);
  const all = await points(mk({ followup_visit_checks: [checked('R1', 'rejected', '2026-12-08'), checked('R2', 'rejected', '2026-12-08')] }));
  assert.equal(prow(all, 'ASHA OFFICER').facts.followup, 0, 'checked and none passed: a measured nought');
});

test('POINTS: a customer once a week however many verified visits, and the extra for a customer who then paid is the admin\'s weight (0 until typed)', async () => {
  const db = mk({ followup_visit_checks: [checked('R1', 'verified', '2026-12-08'), checked('R1', 'verified', '2026-12-09', { imprest_id: TRIP_C }), checked('R2', 'verified', '2026-12-08')] });
  let a = prow(await points(db), 'ASHA OFFICER');
  assert.equal(a.facts.followup, 2); assert.equal(a.facts.followupPaid, 1); assert.equal(a.parts.followup, 20, 'no weight typed: the payment earns nothing');
  const w = { ...P.POINTS_WEIGHT_DEFAULTS, followupPaid: 7 };
  await portalApi(db, ADMIN, 'pointsConfigSave', { what: 'weights', weights: w }, NOW);
  a = prow(await points(db), 'ASHA OFFICER');
  assert.equal(a.parts.followup, 27);
  assert.equal(a.total, 27);
});

test('POINTS of a week the payment book no longer holds: the visits still count, the extra is not worked out', async () => {
  const db = mk({ followup_visit_checks: [checked('R6', 'verified', '2026-11-25')], received_payments: [pay('R6', '2026-11-26', 1000)],
    settings: [{ key: 'POINTS_WEIGHTS', value: JSON.stringify({ ...P.POINTS_WEIGHT_DEFAULTS, followupPaid: 7 }) }] });
  const r = await points(db, { weekOf: '2026-11-23' });
  const a = prow(r, 'ASHA OFFICER');
  assert.equal(a.facts.followup, 1); assert.equal(a.facts.followupPaid, null); assert.equal(a.parts.followup, 10);
  assert.equal(r.sources.followup.paid, 'gone');
});

test('THE RULE STARTS WITH THE FIRST CHECK: an empty table changes nothing, and the weeks before the first check keep counting photos (a rejected visit excepted)', async () => {
  const db = mk();                                                            // the table is there and nobody has checked anything
  let r = await points(db);
  assert.equal(prow(r, 'ASHA OFFICER').facts.followup, 3); assert.equal(prow(r, 'ASHA OFFICER').facts.followupWaiting, null);
  assert.deepEqual([r.sources.followup.ready, r.sources.followup.verified, r.sources.followup.since], [true, false, null]);
  assert.equal((await list(db)).since, null);
  await decide(db, CHECKER, { key: TRIP_A, ref: 'R4', what: 'verified' });    // made on Wednesday 16 Dec: the week of 14 Dec begins the rule
  assert.equal((await list(db)).since, '2026-12-14');
  r = await points(db);                                                       // the week of 7 Dec, before it
  assert.equal(prow(r, 'ASHA OFFICER').facts.followup, 3, 'R1, R2, R3 still count unchecked');
  assert.equal(prow(r, 'ASHA OFFICER').facts.followupWaiting, null);
  assert.deepEqual([r.sources.followup.verified, r.sources.followup.since], [false, '2026-12-14']);
  await decide(db, CHECKER, { key: TRIP_A, ref: 'R2', what: 'rejected' });    // a rejection counts nothing in any week
  r = await points(db);
  assert.equal(prow(r, 'ASHA OFFICER').facts.followup, 2);
  const now = prow(await points(db, { weekOf: '2026-12-14' }), 'ASHA OFFICER');
  assert.equal(now.facts.followup, 1, 'from the week checking began only the verified one counts');
  assert.equal(now.facts.followupWaiting, 1, 'R7 waits');
  await decide(db, CHECKER, { key: TRIP_A, ref: 'R4', what: 'undo' });
  await decide(db, CHECKER, { key: TRIP_A, ref: 'R2', what: 'undo' });
  assert.equal((await list(db)).since, null, 'the only checks undone: nothing has been checked');
});

test('THE EARNING RULE: a verified customer is one followup weight, and each who then paid adds the followupPaid weight; unknown adds nothing', () => {
  assert.equal(P.POINTS_WEIGHT_DEFAULTS.followupPaid, 0);
  const w = { ...P.POINTS_WEIGHT_DEFAULTS, followupPaid: 5 };
  assert.equal(P.pointsEarn({ followup: 2, followupPaid: 1 }, w).followup, 25);
  assert.equal(P.pointsEarn({ followup: 2, followupPaid: null }, w).followup, 20);
  assert.equal(P.pointsEarn({ followup: null, followupPaid: 1 }, w).followup, null);
  assert.match(P.pointsWeightsCheck({ ...P.POINTS_WEIGHT_DEFAULTS, followupPaid: '' }).why, /who then paid/);
  assert.deepEqual(P.pointsWeightsCheck(w), { weights: w });
});
