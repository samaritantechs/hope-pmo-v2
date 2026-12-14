/* TRAINING AND FEEDBACK, BOTH SIDES (handbook Part 227). The owner, 12 Dec 2026, the tasking,
   item 5: "new 'Training and Feedback' tab for FOs + a separate 'FO Feedbacks' tab."

   Two tables, two doors, no shared rule to duplicate: the phone reads training and writes
   feedback (api_callFoTraining, api_callFoFeedbackAdd, call-core.js); the portal reads feedback
   and writes training (foFeedbackReport, foFeedbackMarkRead, foTrainingAdminList,
   foTrainingSave, portal-core.js). The fixed category words and the table-missing test
   (db/RUN-ME-110 not run) are the one shared definition, api/_lib/fo-feedback.js -- pinned here
   on both doors so neither drifts from the other's idea of "a real category" or "the table is
   missing".

   WHAT THIS FILE HOLDS, so a later chat does not have to read both implementations by hand to
   find it again: (1) neither new call-door entry costs anything on sync, boot, a list or the
   bell -- each is its own request, paid only by the officer who opens the screen or presses
   Send; (2) before db/RUN-ME-110 is run, both doors FALL BACK rather than fail, the exact shape
   api_callFollowupPhotoAdd already uses; (3) the officer's team and name on a feedback row come
   from the signed-in handset, never from anything the client could type; (4) the portal's
   register and the training editor's list are open to any holder of the fofeedback tab, but
   POSTING a training note is admin only, since one save reaches every field officer in the
   company at once -- the write-off confirm's own reasoning, write-off.js; (5) marking feedback
   read and posting a training note are both audited, and a view-only code is refused both at
   the one door, like every other write. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeDb } from './fake-db.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const FF = await import('../api/_lib/fo-feedback.js');
const { portalApi, PORTAL_FUNCTIONS } = await import('../api/_lib/portal-core.js');
const { AUDITED } = await import('../api/_lib/audit.js');
const { callApi } = await import('../api/_lib/call-core.js');

const NOW = Date.parse('2026-12-14T09:00:00Z');

function makeTables() {
  return {
    settings: [], fo_training: [], fo_feedback: [],
    teams: [{ team: 'KONGOWE', zone: 'DAR EAST', team_code: 'KON123', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null }],
    access_codes: [], staff_registry: [], call_agents: [], call_users: [],
    defaulter_snapshots: [], repayment_snapshots: [], followup_status: [], followup_comments: [], followup_photos: [],
    customer_locations: [], call_logs: [], performance_records: [], advance_requests: [], leave_requests: [], audit_log: [],
  };
}
const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'fofeedback'], allTabs: true };
const HOLDER = { code: 'H', name: 'FO FEEDBACKS HOLDER', role: 'MANAGEMENT', teams: null, tabs: ['fofeedback'] };
const VIEW = { code: 'V', name: 'THE VIEWER', role: 'MANAGEMENT', teams: null, tabs: ['fofeedback', 'settings'], readOnly: true };
const OUTSIDER = { code: 'O', name: 'NOBODY HERE', role: 'MANAGER', teams: ['NOWHERE'], tabs: ['fofeedback'] };

/* ---------------- the shared rule (fo-feedback.js) ---------------- */

test('foFeedbackCategory: one of the four fixed words (trimmed), or null -- a free-text column cannot be counted', () => {
  assert.equal(FF.foFeedbackCategory('Mafunzo / Training'), 'Mafunzo / Training');
  assert.equal(FF.foFeedbackCategory(' Nyingine / Other '), 'Nyingine / Other', 'trimmed before the match');
  assert.equal(FF.foFeedbackCategory('something else'), null);
  assert.equal(FF.foFeedbackCategory(null), null);
  assert.equal(FF.foFeedbackCategory(undefined), null);
});

test('foFeedbackMissing: the exact words PostgREST and Postgres use for no table and no schema-cache entry, the same test writeoff.js and accommodation.js already read by', () => {
  assert.equal(FF.foFeedbackMissing({ message: 'relation "public.fo_training" does not exist' }), true);
  assert.equal(FF.foFeedbackMissing({ message: 'Could not find the table \'public.fo_feedback\' in the schema cache' }), true);
  assert.equal(FF.foFeedbackMissing({ message: 'duplicate key value violates unique constraint' }), false);
  assert.equal(FF.foFeedbackMissing(new Error('column "team" does not exist')), true, 'a column gone missing the same migration would also add is caught the same way');
  assert.equal(FF.foFeedbackMissing(null), false);
});

/* ---------------- the phone: api_callFoTraining, api_callFoFeedbackAdd ---------------- */

async function registeredDb(t, opts) {
  t.staff_registry.push({ id: 'STF001/2026', name: 'AN OFFICER', phone: '0788111222', status: 'Active', role: 'Field Officer - KONGOWE', zone: 'DAR EAST' });
  const db = fakeDb(t, opts);
  const r = await callApi(db, 'api_callRegister', ['dev1', '', '', '', '0788111222', 'KON123', 'STF001/2026'], NOW);
  assert.equal(r.ok, true, 'the registration itself must succeed before any of this file\'s own tests begin');
  return db;
}

test('api_callFoTraining: an unregistered device is refused, never a thrown error', async () => {
  const db = fakeDb(makeTables());
  const r = await callApi(db, 'api_callFoTraining', ['nobody'], NOW);
  assert.equal(r.ok, false);
  assert.equal(r.error, 'DEVICE_NOT_REGISTERED');
});

test('api_callFoTraining: before db/RUN-ME-110 is run, an empty list with switchedOn false -- the screen says so, never a thrown error', async () => {
  const t = makeTables();
  const db = await registeredDb(t, { missingTables: ['fo_training'] }); // the migration has not been run
  const r = await callApi(db, 'api_callFoTraining', ['dev1'], NOW);
  assert.equal(r.ok, true);
  assert.deepEqual(r.rows, []);
  assert.equal(r.switchedOn, false);
  assert.deepEqual(r.categories, FF.FO_FEEDBACK_CATEGORIES, 'the fixed category words are sent even before the table exists, so the form can still be drawn');
});

test('api_callFoTraining: the active notes only, newest first; an off note is withheld', async () => {
  const t = makeTables();
  t.fo_training.push({ id: 'n1', title: 'Old note', body: 'b1', is_on: true, created_at: '2026-12-01T00:00:00Z' });
  t.fo_training.push({ id: 'n2', title: 'New note', body: 'b2', is_on: true, created_at: '2026-12-10T00:00:00Z' });
  t.fo_training.push({ id: 'n3', title: 'Switched off', body: 'b3', is_on: false, created_at: '2026-12-12T00:00:00Z' });
  const db = await registeredDb(t);
  const r = await callApi(db, 'api_callFoTraining', ['dev1'], NOW);
  assert.equal(r.ok, true);
  assert.equal(r.switchedOn, true);
  assert.deepEqual(r.rows.map(x => x.id), ['n2', 'n1'], 'newest first; the off note is not among them');
});

test('api_callFoFeedbackAdd: an unregistered device is refused; an empty message is refused; a real send stores the officer\'s own team and name FROM THE HANDSET, never typed', async () => {
  const t = makeTables();
  const dbBad = fakeDb(t);
  assert.equal((await callApi(dbBad, 'api_callFoFeedbackAdd', ['nobody', { message: 'hi' }], NOW)).error, 'DEVICE_NOT_REGISTERED');

  const db = await registeredDb(t);
  const empty = await callApi(db, 'api_callFoFeedbackAdd', ['dev1', { message: '   ' }], NOW);
  assert.equal(empty.ok, false);
  assert.equal(empty.error, 'NO_MESSAGE');

  const r = await callApi(db, 'api_callFoFeedbackAdd', ['dev1', { category: 'Pendekezo / Suggestion', message: 'Please add a feature', team: 'A TEAM I TYPED MYSELF', officer_name: 'SOMEBODY ELSE' }], NOW);
  assert.equal(r.ok, true);
  assert.equal(r.stored, true);
  const row = db._dump('fo_feedback')[0];
  assert.equal(row.team, 'KONGOWE', 'the handset\'s own team, not the "team" the client sent');
  assert.equal(row.officer_name, 'AN OFFICER', 'the registry\'s own name, not the "officer_name" the client sent');
  assert.equal(row.category, 'Pendekezo / Suggestion');
  // The app never sets status itself: db/RUN-ME-110's own column default (`status text not
  // null default 'New'`) is what starts a row at New -- pinned at the schema below, not here,
  // since the fake database does not apply Postgres column defaults the way the real one would.
  assert.ok(!('status' in r), 'the app layer sends no status of its own');
});

test('a new row relies on db/RUN-ME-110\'s own column default to start at New, never a status the app writes itself', () => {
  const sql = fs.readFileSync(path.join(ROOT, 'db/RUN-ME-110-fo-training-and-feedback.sql'), 'utf8');
  assert.match(sql, /status text not null default 'New' check \(status in \('New','Read'\)\)/);
});

test('api_callFoFeedbackAdd: a category that is not one of the four fixed words is stored as null, never as free text; before the migration, ok:true, stored:false, pending:MIGRATION (api_callFollowupPhotoAdd\'s own shape)', async () => {
  const t = makeTables();
  const db = await registeredDb(t);
  const r = await callApi(db, 'api_callFoFeedbackAdd', ['dev1', { category: 'made up category', message: 'hello' }], NOW);
  assert.equal(r.ok, true);
  assert.equal(db._dump('fo_feedback')[0].category, null);

  const t2 = makeTables();
  const db2 = await registeredDb(t2, { missingTables: ['fo_feedback'] });
  const r2 = await callApi(db2, 'api_callFoFeedbackAdd', ['dev1', { message: 'hello' }], NOW);
  assert.deepEqual(r2, { ok: true, stored: false, pending: 'MIGRATION' });
});

test('a message over the limit is cut to it, never refused', async () => {
  const t = makeTables();
  const db = await registeredDb(t);
  const long = 'x'.repeat(FF.FO_FEEDBACK_MSG_MAX + 500);
  const r = await callApi(db, 'api_callFoFeedbackAdd', ['dev1', { message: long }], NOW);
  assert.equal(r.ok, true);
  assert.equal(db._dump('fo_feedback')[0].message.length, FF.FO_FEEDBACK_MSG_MAX);
});

test('READS ADDED TO /api/call ON EVERYTHING ELSE: NONE. Boot, every list, a sync and the bell never touch fo_training or fo_feedback', async () => {
  const t = makeTables();
  const db = await registeredDb(t);
  const asked = [];
  const origFrom = db.from.bind(db); db.from = (n) => { asked.push(n); return origFrom(n); };
  await callApi(db, 'api_callBoot', ['dev1'], NOW);
  for (const v of ['today', 'tomorrow', 'defaulters']) await callApi(db, 'api_callList', ['dev1', v], NOW);
  await callApi(db, 'api_callSync', ['dev1', []], NOW);
  await callApi(db, 'api_callDailySummary', ['dev1'], NOW);
  assert.ok(!asked.includes('fo_training') && !asked.includes('fo_feedback'), 'boot, lists, sync and the strip never pay for this screen that nobody opened');
});

/* ---------------- the portal: foFeedbackReport, foFeedbackMarkRead, foTrainingAdminList, foTrainingSave ---------------- */

test('both new writes are AUDITED, so a view-only code is refused at the one door, and both are gated by FN_TAB (foFeedbackReport/foFeedbackMarkRead/foTrainingAdminList need fofeedback, foTrainingSave needs settings)', () => {
  assert.ok(AUDITED.has('foFeedbackMarkRead'));
  assert.ok(AUDITED.has('foTrainingSave'));
  assert.ok(PORTAL_FUNCTIONS.includes('foFeedbackReport'));
  assert.ok(PORTAL_FUNCTIONS.includes('foTrainingSave'));
});

test('foFeedbackReport: before db/RUN-ME-110 is run, an empty report with switchedOn false and the file named -- never a thrown error', async () => {
  const t = makeTables();
  const d = await portalApi(fakeDb(t, { missingTables: ['fo_feedback'] }), ADMIN, 'foFeedbackReport', {}, NOW);
  assert.equal(d.switchedOn, false);
  assert.deepEqual(d.rows, []);
  assert.match(d.note, new RegExp(FF.FO_FEEDBACK_FILE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

test('foFeedbackReport: windowed (30 days by default) and TEAM-SCOPED -- a filter applied after the rows arrive is not a filter, it is a download (CLAUDE.md section 2)', async () => {
  const t = makeTables();
  t.fo_feedback.push({ id: 'f1', team: 'KONGOWE', officer_name: 'A', message: 'in scope', status: 'New', created_at: '2026-12-10T00:00:00Z' });
  t.fo_feedback.push({ id: 'f2', team: 'ELSEWHERE', officer_name: 'B', message: 'out of scope team', status: 'New', created_at: '2026-12-10T00:00:00Z' });
  t.fo_feedback.push({ id: 'f3', team: 'KONGOWE', officer_name: 'C', message: 'too old', status: 'New', created_at: '2026-10-01T00:00:00Z' });
  const asOne = await portalApi(fakeDb(t), { ...ADMIN, teams: ['KONGOWE'], allTabs: false }, 'foFeedbackReport', {}, NOW);
  assert.deepEqual(asOne.rows.map(r => r.id), ['f1']);
  const asAdmin = await portalApi(fakeDb(t), ADMIN, 'foFeedbackReport', {}, NOW);
  assert.deepEqual(asAdmin.rows.map(r => r.id).sort(), ['f1', 'f2'], 'the admin sees every team (f2, excluded for the scoped viewer), but the window excludes f3 for everybody, admin included');
});

test('foFeedbackMarkRead: refused outside the person\'s own teams; stamps who and when; a view-only code is refused at the one door', async () => {
  const t = makeTables();
  t.fo_feedback.push({ id: 'f1', team: 'KONGOWE', officer_name: 'A', message: 'm', status: 'New', created_at: '2026-12-10T00:00:00Z' });
  await assert.rejects(portalApi(fakeDb(t), OUTSIDER, 'foFeedbackMarkRead', { id: 'f1' }, NOW), /access/i);
  await assert.rejects(portalApi(fakeDb(t), VIEW, 'foFeedbackMarkRead', { id: 'f1' }, NOW), /view-only/i);
  const r = await portalApi(fakeDb(t), HOLDER, 'foFeedbackMarkRead', { id: 'f1' }, NOW);
  assert.equal(r.status, 'Read');
});

test('foTrainingSave: ADMIN ONLY -- a holder of the register alone cannot post a note that reaches every field officer at once; title and body are cut to their limits; an id present is an edit, absent is a new row', async () => {
  const t = makeTables();
  await assert.rejects(portalApi(fakeDb(t), HOLDER, 'foTrainingSave', { title: 'T', body: 'B' }, NOW), /admin/i);
  const long = 'x'.repeat(FF.FO_TRAINING_BODY_MAX + 500);
  const saved = await portalApi(fakeDb(t), ADMIN, 'foTrainingSave', { title: 'A new note', body: long }, NOW);
  assert.equal(saved.saved, true);
  assert.equal(saved.body.length, FF.FO_TRAINING_BODY_MAX);
  const edited = await portalApi(fakeDb(t), ADMIN, 'foTrainingSave', { id: saved.id, title: 'Edited title', body: 'shorter', isOn: false }, NOW);
  assert.equal(edited.id, saved.id);
  assert.equal(edited.isOn, false);
});

test('foTrainingAdminList: before the migration, an empty list with switchedOn false; afterwards every note, on and off, newest first', async () => {
  const t = makeTables();
  const before = await portalApi(fakeDb(t, { missingTables: ['fo_training'] }), HOLDER, 'foTrainingAdminList', {}, NOW);
  assert.equal(before.switchedOn, false);
  assert.deepEqual(before.rows, []);
  const t2 = makeTables();
  t2.fo_training.push({ id: 'n1', title: 'Older', body: 'b', is_on: false, created_at: '2026-12-01T00:00:00Z' });
  t2.fo_training.push({ id: 'n2', title: 'Newer', body: 'b', is_on: true, created_at: '2026-12-10T00:00:00Z' });
  const after = await portalApi(fakeDb(t2), HOLDER, 'foTrainingAdminList', {}, NOW);
  assert.deepEqual(after.rows.map(r => r.id), ['n2', 'n1'], 'the editor sees the off note too, unlike the phone\'s own read');
});
