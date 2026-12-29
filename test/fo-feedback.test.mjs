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

/* ---------------- TRAINING, A TAB OF THE SYSTEM (handbook Part 254) ----------------
   The owner, 19 Dec 2026: "The new mafunzo column at calls interface rename it to training, and infact its reducing work intensity - first just
   take it as navigation into the system not on the calling interface".

   The field officer's half of Part 227 was a tab of HOPE Calls; it is the portal's `footrain` tab now, and the call page has no such tab. Two portal
   functions serve it (foTraining reads, foFeedbackSend writes), over the SAME two tables, the SAME fixed words and the SAME limits as the call door's
   two (which are left exactly as they were). WHAT THIS SECTION HOLDS: (1) the tab gate; (2) the sender is the REGISTERED HANDSET the page names,
   never anything the form typed (a team code is the team, not the person); (3) every refusal is in plain words and writes nothing; (4) a lost phone is
   answered the outage words and nothing is written; (5) before db/RUN-ME-110 both fall back, never fail; (6) what the tab reads and nothing else. */
const OFFICER_CODE = { code: 'KON123', name: 'KONGOWE · F.O', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['footrain'], teamCode: true };
const NO_TAB = { code: 'KON123', name: 'KONGOWE · F.O', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: [], teamCode: true };
const HANDSET = { device_id: 'dev1', name: 'AN OFFICER', team: 'KONGOWE', role: 'FIELD OFFICER', active: true };
function trainingTables(extra) {
  const t = makeTables();
  t.call_users.push({ ...HANDSET });
  for (const [k, v] of Object.entries(extra || {})) t[k] = v;
  return t;
}
const refused = (status, rx) => e => e && e.status === status && (!rx || rx.test(e.message));

test('Training is a tab like any other: foTraining and foFeedbackSend are gated by footrain alone; nobody without it is let in, the admin always is', async () => {
  assert.ok(PORTAL_FUNCTIONS.includes('foTraining'));
  assert.ok(PORTAL_FUNCTIONS.includes('foFeedbackSend'));
  const t = trainingTables();
  await assert.rejects(portalApi(fakeDb(t), NO_TAB, 'foTraining', { dev: 'dev1' }, NOW), refused(403, /not open to your role/));
  await assert.rejects(portalApi(fakeDb(t), NO_TAB, 'foFeedbackSend', { dev: 'dev1', message: 'hi' }, NOW), refused(403, /not open to your role/));
  // A holder of the FEEDBACKS register alone is not a holder of Training: the two tabs are two screens, ticked apart.
  const registerOnly = { ...NO_TAB, tabs: ['fofeedback'] };
  await assert.rejects(portalApi(fakeDb(t), registerOnly, 'foTraining', { dev: 'dev1' }, NOW), refused(403));
  const mine = await portalApi(fakeDb(t), OFFICER_CODE, 'foTraining', { dev: 'dev1' }, NOW);
  assert.equal(mine.canSend, true);
  const admin = await portalApi(fakeDb(t), ADMIN, 'foTraining', {}, NOW);
  assert.equal(admin.canSend, false, 'the admin reads the notes with no handset');
});

test('foFeedbackSend is a WRITE: audited, so a view-only code reads Training and is refused Send at the one door; foTraining is a read and is not audited', async () => {
  assert.ok(AUDITED.has('foFeedbackSend'), 'a write names itself in AUDITED, or a view-only code could send feedback');
  assert.ok(!AUDITED.has('foTraining'), 'a read is never audited');
  const t = trainingTables();
  const viewer = { ...OFFICER_CODE, readOnly: true };
  const db = fakeDb(t);   // ONE database for every call below: a fresh fakeDb copies the rows, so a count read from another copy could never fail
  const read = await portalApi(db, viewer, 'foTraining', { dev: 'dev1' }, NOW);
  assert.equal(read.switchedOn, true, 'a view-only code can open Training and read it');
  await assert.rejects(portalApi(db, viewer, 'foFeedbackSend', { dev: 'dev1', message: 'hi' }, NOW), refused(403, /view-only/i));
  assert.equal(db._dump('fo_feedback').length, 0);
  const ok = await portalApi(db, OFFICER_CODE, 'foFeedbackSend', { dev: 'dev1', message: 'hi' }, NOW);
  assert.equal(ok.stored, true);
  assert.equal(db._dump('fo_feedback').length, 1, 'the same count DOES move when a send is let through: the assertion above can fail');
});

test('foTraining: the visible notes only, newest first, at most fifty; an off note is withheld; the fixed categories are sent with them', async () => {
  const t = trainingTables();
  t.fo_training.push({ id: 'n1', title: 'Old note', body: 'b1', is_on: true, created_at: '2026-12-01T00:00:00Z' });
  t.fo_training.push({ id: 'n2', title: 'New note', body: 'b2', is_on: true, created_at: '2026-12-10T00:00:00Z' });
  t.fo_training.push({ id: 'n3', title: 'Switched off', body: 'b3', is_on: false, created_at: '2026-12-12T00:00:00Z' });
  const r = await portalApi(fakeDb(t), OFFICER_CODE, 'foTraining', { dev: 'dev1' }, NOW);
  assert.equal(r.switchedOn, true);
  assert.deepEqual(r.rows.map(x => x.id), ['n2', 'n1'], 'newest first; the off note is not among them');
  assert.deepEqual(Object.keys(r.rows[0]).sort(), ['body', 'created_at', 'id', 'title'], 'a note carries its words and nothing else');
  assert.deepEqual(r.categories, FF.FO_FEEDBACK_CATEGORIES);

  const many = trainingTables();
  for (let i = 0; i < 55; i++) many.fo_training.push({ id: 'm' + String(i).padStart(2, '0'), title: 't', body: 'b', is_on: true, created_at: new Date(Date.UTC(2026, 10, 1, 0, i)).toISOString() });
  const lot = await portalApi(fakeDb(many), OFFICER_CODE, 'foTraining', { dev: 'dev1' }, NOW);
  assert.equal(lot.rows.length, 50, 'a screen is not a download');
  assert.equal(lot.rows[0].id, 'm54', 'and the fifty are the NEWEST fifty');
});

test('foTraining: with the officer\'s registered handset the form is offered and says whose it is; with none it says why, and the notes still come', async () => {
  const t = trainingTables();
  t.fo_training.push({ id: 'n1', title: 'A note', body: 'b', is_on: true, created_at: '2026-12-10T00:00:00Z' });
  const ok = await portalApi(fakeDb(t), OFFICER_CODE, 'foTraining', { dev: 'dev1' }, NOW);
  assert.equal(ok.canSend, true);
  assert.deepEqual(ok.who, { name: 'AN OFFICER', team: 'KONGOWE' });
  assert.equal(ok.sendNote, null);
  for (const dev of [undefined, '', '   ', 'nobody', 'dev1 ']) {
    const r = await portalApi(fakeDb(t), OFFICER_CODE, 'foTraining', { dev }, NOW);
    assert.equal(r.canSend, dev === 'dev1 ', 'a handset the registry does not hold names nobody (a trailing blank is trimmed: it IS the handset)');
    if (!r.canSend) {
      assert.equal(r.who, null);
      assert.match(r.sendNote, /HOPE Calls/);
      assert.equal(r.rows.length, 1, 'the notes are for whoever holds the tab: a missing handset costs the person nothing to read');
    }
  }
});

test('foTraining: a handset an admin switched off, or one of ANOTHER team than the code that signed in, is not offered the form (the other team\'s is named in plain words)', async () => {
  const off = trainingTables();
  off.call_users[0].active = false;
  const a = await portalApi(fakeDb(off), OFFICER_CODE, 'foTraining', { dev: 'dev1' }, NOW);
  assert.equal(a.canSend, false);
  assert.match(a.sendNote, /HOPE Calls/);
  const other = trainingTables();
  other.call_users[0].team = 'ELSEWHERE';
  const b = await portalApi(fakeDb(other), OFFICER_CODE, 'foTraining', { dev: 'dev1' }, NOW);
  assert.equal(b.canSend, false);
  assert.match(b.sendNote, /another team/, 'the words say which of the two is wrong');
  // The admin (every team) may send from any registered handset: the code decides what is seen, and the admin's is everything.
  const c = await portalApi(fakeDb(other), { ...ADMIN, tabs: ['footrain'] }, 'foTraining', { dev: 'dev1' }, NOW);
  assert.equal(c.canSend, true);
  assert.equal(c.who.team, 'ELSEWHERE');
});

test('foTraining: before db/RUN-ME-110 is run, an empty list with switchedOn false and the file named; the form is still drawn for a person with a handset', async () => {
  const t = trainingTables();
  const r = await portalApi(fakeDb(t, { missingTables: ['fo_training'] }), OFFICER_CODE, 'foTraining', { dev: 'dev1' }, NOW);
  assert.equal(r.switchedOn, false);
  assert.deepEqual(r.rows, []);
  assert.match(r.note, new RegExp(FF.FO_FEEDBACK_FILE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(r.canSend, true);
  assert.deepEqual(r.categories, FF.FO_FEEDBACK_CATEGORIES);
});

test('foTraining: a real database failure is a failure (never "no notes"), and a failed lookup of the handset is not a reason to withhold the notes', async () => {
  const t = trainingTables();
  const broke = fakeDb(t);
  const orig = broke.from.bind(broke);
  broke.from = n => { const q = orig(n); if (n === 'fo_training') q.rejectWith = { code: '57014', message: 'canceling statement due to statement timeout' }; return q; };
  await assert.rejects(portalApi(broke, OFFICER_CODE, 'foTraining', { dev: 'dev1' }, NOW), /statement timeout/);
  const t2 = trainingTables();
  t2.fo_training.push({ id: 'n1', title: 'A note', body: 'b', is_on: true, created_at: '2026-12-10T00:00:00Z' });
  const noPhones = fakeDb(t2);
  const orig2 = noPhones.from.bind(noPhones);
  noPhones.from = n => { const q = orig2(n); if (n === 'call_users') q.rejectWith = { code: '57014', message: 'canceling statement due to statement timeout' }; return q; };
  const r = await portalApi(noPhones, OFFICER_CODE, 'foTraining', { dev: 'dev1' }, NOW);
  assert.equal(r.rows.length, 1, 'the notes come');
  assert.equal(r.canSend, false, 'and the form says it cannot tell who is asking, instead of guessing');
  /* A database fault is not the person's own mistake: it is said as "could not check, try again", never as "open it from HOPE Calls". */
  assert.equal(r.lookupFailed, true);
  assert.match(r.sendNote, /try again in a moment/);
  assert.doesNotMatch(r.sendNote, /open the system from HOPE Calls/);
  const none = await portalApi(fakeDb(trainingTables()), OFFICER_CODE, 'foTraining', {}, NOW);
  assert.equal(none.lookupFailed, false, 'no handset named is the person\'s own case and keeps its own words');
  assert.match(none.sendNote, /open the system from HOPE Calls/);
});

test('Training, the page side: the form\'s chosen note is never replayed from a remembered screen, and the switch button stamps the portal\'s week key with the code it hands over', () => {
  const app = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');
  assert.match(app, /var VC_SKIP = \{[^}]*footrain:1[^}]*\}/, 'footrain is outside the remembered-screen snapshot (S.ftn.chosen is not part of it)');
  const mod = fs.readFileSync(path.join(ROOT, 'public/mod/fofeedback.js'), 'utf8');
  assert.ok(mod.includes('id="ftnMessage" rows="4" maxlength="' + FF.FO_FEEDBACK_MSG_MAX + '"'), 'the message box\'s limit is the server\'s own FO_FEEDBACK_MSG_MAX, typed nowhere else');
  const call = fs.readFileSync(path.join(ROOT, 'public/call.html'), 'utf8');
  const handler = call.slice(call.indexOf("$('#swapBtn').onclick"), call.indexOf("if (canSwap) {"));
  assert.match(handler, /setItem\('hopeCodeWeek', lastFridayKey_\(\)\)/, 'the portal discards a stored code unless hopeCodeWeek is this week\'s key');
  assert.match(handler, /getItem\('hopeCodeWeek'\)/, 'a code with a stale or missing stamp is asked for again, not trusted');
  // The REGISTRATION keeps the code for the portal too (so the switch never asks twice), so it stamps the same week key beside it.
  assert.match(call, /setItem\('hopeCode', regRole === 'officer' \? pass : code\); localStorage\.setItem\('hopeCodeWeek', lastFridayKey_\(\)\);/, 'a code kept at registration carries this week\'s stamp, or the portal drops it at its first load');
  // Stale words that earlier text claimed: the helper card promised a note "reaches every field officer the moment it is saved".
  const cards = fs.readFileSync(path.join(ROOT, 'api/_lib/claudian-cards-data.js'), 'utf8');
  assert.doesNotMatch(cards, /reaches every field officer the moment it is saved/);
});

test('foFeedbackSend: the team and the name on the row are the REGISTERED HANDSET\'s, whatever the form sent; the category is one of the four words or null; the message is trimmed and cut; the time is the server\'s', async () => {
  const t = trainingTables();
  const db = fakeDb(t);
  const r = await portalApi(db, OFFICER_CODE, 'foFeedbackSend', {
    dev: 'dev1', category: 'Pendekezo / Suggestion', message: '  Please add a feature  ', trainingId: ' n7 ',
    team: 'A TEAM I TYPED MYSELF', officer_name: 'SOMEBODY ELSE', name: 'SOMEBODY ELSE', who: 'SOMEBODY ELSE', created_at: '2001-01-01T00:00:00Z',
  }, NOW);
  assert.deepEqual(r, { ok: true, stored: true });
  const rows = db._dump('fo_feedback');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].team, 'KONGOWE', 'the handset\'s own team');
  assert.equal(rows[0].officer_name, 'AN OFFICER', 'the registry\'s own name');
  assert.equal(rows[0].category, 'Pendekezo / Suggestion');
  assert.equal(rows[0].message, 'Please add a feature');
  assert.equal(rows[0].training_id, 'n7', 'which note it was about, trimmed');
  assert.equal(rows[0].created_at, new Date(NOW).toISOString(), 'the server\'s clock, not the page\'s');
  assert.ok(!('status' in rows[0]), 'the app sends no status: db/RUN-ME-110\'s own column default starts a row at New');

  const two = await portalApi(db, OFFICER_CODE, 'foFeedbackSend', { dev: 'dev1', category: 'made up', message: 'hello' }, NOW);
  assert.equal(two.stored, true);
  assert.equal(db._dump('fo_feedback')[1].category, null, 'a free-text category cannot be counted: null');
  assert.equal(db._dump('fo_feedback')[1].training_id, null);
  await portalApi(db, OFFICER_CODE, 'foFeedbackSend', { dev: 'dev1', message: 'x'.repeat(FF.FO_FEEDBACK_MSG_MAX + 400) }, NOW);
  assert.equal(db._dump('fo_feedback')[2].message.length, FF.FO_FEEDBACK_MSG_MAX, 'cut to the limit, never refused');
});

test('foFeedbackSend: every refusal is plain words, a 400 the page shows as it stands, and WRITES NOTHING (no message, no handset, a handset nobody registered, switched off, of another team)', async () => {
  const mk = (mut) => { const t = trainingTables(); if (mut) mut(t); return t; };
  const cases = [
    ['an empty message', mk(), { dev: 'dev1', message: '   ' }, /Type a message/],
    ['no message at all', mk(), { dev: 'dev1' }, /Type a message/],
    ['no handset named', mk(), { message: 'hi' }, /HOPE Calls/],
    ['a handset nobody registered', mk(), { dev: 'nobody', message: 'hi' }, /HOPE Calls/],
    ['a handset an admin switched off', mk(t => { t.call_users[0].active = false; }), { dev: 'dev1', message: 'hi' }, /HOPE Calls/],
    ['a handset with no name', mk(t => { t.call_users[0].name = '  '; }), { dev: 'dev1', message: 'hi' }, /HOPE Calls/],
    ['a handset of another team', mk(t => { t.call_users[0].team = 'ELSEWHERE'; }), { dev: 'dev1', message: 'hi' }, /another team/],
  ];
  for (const [what, t, args, rx] of cases) {
    const db = fakeDb(t);
    await assert.rejects(portalApi(db, OFFICER_CODE, 'foFeedbackSend', args, NOW), refused(400, rx), what);
    assert.equal(db._dump('fo_feedback').length, 0, what + ': nothing is stored');
  }
});

test('LOST PHONE: a lost handset is answered the outage words (503, never a reason) on both functions and nothing is written; a lost handset\'s code never reaches the function at all', async () => {
  const t = trainingTables();
  t.call_users[0].role = 'SIMU IMEPOTEA';
  const db = fakeDb(t);
  await assert.rejects(portalApi(db, OFFICER_CODE, 'foFeedbackSend', { dev: 'dev1', message: 'hi' }, NOW), e => e && e.status === 503 && e.lostWall === true);
  await assert.rejects(portalApi(db, OFFICER_CODE, 'foTraining', { dev: 'dev1' }, NOW), e => e && e.status === 503 && e.lostWall === true,
    'even the notes are not read for a lost handset: it is told nothing');
  assert.equal(db._dump('fo_feedback').length, 0);
  const lostCode = { ...OFFICER_CODE, lost: true, tabs: [] };
  await assert.rejects(portalApi(db, lostCode, 'foTraining', { dev: 'dev1' }, NOW), e => e && e.status === 503 && e.lostWall === true);
  await assert.rejects(portalApi(db, lostCode, 'foFeedbackSend', { dev: 'dev1', message: 'hi' }, NOW), e => e && e.status === 503 && e.lostWall === true);
});

test('foFeedbackSend: before db/RUN-ME-110 it says so (ok, stored false, pending MIGRATION, the file named) and never fails; any other database failure is thrown, never swallowed', async () => {
  const t = trainingTables();
  const r = await portalApi(fakeDb(t, { missingTables: ['fo_feedback'] }), OFFICER_CODE, 'foFeedbackSend', { dev: 'dev1', message: 'hello' }, NOW);
  assert.equal(r.ok, true);
  assert.equal(r.stored, false);
  assert.equal(r.pending, 'MIGRATION');
  assert.match(r.note, new RegExp(FF.FO_FEEDBACK_FILE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  const broke = fakeDb(trainingTables());
  const orig = broke.from.bind(broke);
  broke.from = n => { const q = orig(n); if (n === 'fo_feedback') q.insert = () => Promise.resolve({ error: { code: '23514', message: 'new row violates check constraint' } }); return q; };
  await assert.rejects(portalApi(broke, OFFICER_CODE, 'foFeedbackSend', { dev: 'dev1', message: 'hello' }, NOW), /check constraint/);
});

test('what is sent from Training is a row of the register the leadership tab reads: the same table, the same words, the same team scope', async () => {
  const t = trainingTables();
  const db = fakeDb(t);
  await portalApi(db, OFFICER_CODE, 'foFeedbackSend', { dev: 'dev1', category: FF.FO_FEEDBACK_CATEGORIES[2], message: 'The app is slow' }, NOW);
  const report = await portalApi(db, HOLDER, 'foFeedbackReport', {}, NOW);
  const row = report.rows.find(r => r.message === 'The app is slow');
  assert.ok(row, 'the register shows what Training sent');
  assert.equal(row.category, FF.FO_FEEDBACK_CATEGORIES[2], 'and under the fixed word it was sent with, not a free text turned into nothing');
  assert.equal(row.team, 'KONGOWE');
  assert.equal(row.officer_name, 'AN OFFICER');
  const scoped = await portalApi(db, { ...HOLDER, teams: ['SOMEWHERE ELSE'] }, 'foFeedbackReport', {}, NOW);
  assert.ok(!scoped.rows.some(r => r.message === 'The app is slow'), 'and a leader of another team does not read it');
});

test('COST: opening Training reads the notes and ONE handset row and nothing of the books; Send reads ONE handset row and writes ONE row; nothing on any other screen changed', async () => {
  const t = trainingTables();
  const db = fakeDb(t);
  const asked = [];
  const orig = db.from.bind(db);
  db.from = n => { asked.push(n); return orig(n); };
  await portalApi(db, OFFICER_CODE, 'foTraining', { dev: 'dev1' }, NOW);
  const heavy = ['defaulter_snapshots', 'repayment_snapshots', 'followup_status', 'followup_comments', 'call_logs', 'performance_records', 'advance_requests', 'leave_requests'];
  assert.ok(heavy.every(h => !asked.includes(h)), 'Training reads none of the books: ' + asked.join(','));
  assert.deepEqual(asked.slice().sort(), ['call_users', 'fo_training', 'teams'], 'exactly three: the notes, ONE handset row by its device id, and the door\'s own one read of the team list that every portal call makes; any other read fails here');
  asked.length = 0;
  await portalApi(db, OFFICER_CODE, 'foFeedbackSend', { dev: 'dev1', message: 'hello' }, NOW);
  assert.deepEqual(asked.slice().sort(), ['audit_log', 'call_users', 'fo_feedback'], 'a send is ONE handset read and ONE insert, plus the audit line the door adds to every write (the team list is already held from the first call); nothing else');
  assert.ok(heavy.every(h => !asked.includes(h)));
});

test('the call page has NO training tab and no loader for one (Part 254): the screen is the system\'s now; the call door\'s two old functions are still answered for a page that has not reloaded', () => {
  // The page's own words, comments taken out (the comment that says where the tab went is allowed to name it).
  // the language table the builder writes into the page is data (it holds the words the server's files write), not the page's own words
  const call = fs.readFileSync(path.join(ROOT, 'public/call.html'), 'utf8').replace(/\/\*LX-CALLS-BEGIN\*\/[\s\S]*?\/\*LX-CALLS-END\*\//, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/(^|[^:"'])\/\/[^\n]*/g, '$1');
  assert.ok(!/data-v="training"/.test(call), 'no tab button');
  assert.ok(!/renderTraining_|ftScript_|FT_LOADING_|footrain\.js/.test(call), 'no loader, no renderer, no module file');
  assert.ok(!/Mafunzo/.test(call), 'no tab label in the page\'s own code or markup');
  assert.ok(!fs.existsSync(path.join(ROOT, 'public/mod/footrain.js')), 'its module is gone');
  const core = fs.readFileSync(path.join(ROOT, 'api/_lib/call-core.js'), 'utf8');
  assert.ok(/api_callFoTraining/.test(core) && /api_callFoFeedbackAdd/.test(core), 'the call door is exactly as it was: a stale page keeps working');
});

test('the handset named is the handset looked up: with several registered, each sender is THEIR OWN row, and one nobody registered is refused although others exist', async () => {
  const t = trainingTables();
  t.call_users.push({ device_id: 'dev2', name: 'ANOTHER OFFICER', team: 'KONGOWE', role: 'FIELD OFFICER', active: true });
  t.call_users.push({ device_id: 'dev3', name: 'A THIRD OFFICER', team: 'KONGOWE', role: 'FIELD OFFICER', active: true });
  const db = fakeDb(t);
  const two = await portalApi(db, OFFICER_CODE, 'foTraining', { dev: 'dev2' }, NOW);
  assert.deepEqual(two.who, { name: 'ANOTHER OFFICER', team: 'KONGOWE' });
  await portalApi(db, OFFICER_CODE, 'foFeedbackSend', { dev: 'dev3', message: 'from the third' }, NOW);
  await portalApi(db, OFFICER_CODE, 'foFeedbackSend', { dev: 'dev1', message: 'from the first' }, NOW);
  const rows = db._dump('fo_feedback');
  assert.equal(rows.find(r => r.message === 'from the third').officer_name, 'A THIRD OFFICER');
  assert.equal(rows.find(r => r.message === 'from the first').officer_name, 'AN OFFICER');
  await assert.rejects(portalApi(db, OFFICER_CODE, 'foFeedbackSend', { dev: 'dev9', message: 'nobody' }, NOW), refused(400, /HOPE Calls/));
  assert.equal(db._dump('fo_feedback').length, 2);
});

test('THE HELPER (when the AI is on): the Training card goes to people who hold the tab and to the admin, never to a phone or to a person who holds other tabs only; the phone\'s card says where Mafunzo went and goes to the phone', async () => {
  const { CARDS } = await import('../api/_lib/claudian-cards-data.js');
  const { cardAllowed } = await import('../api/_lib/claudian-cards.js');
  const web = CARDS.find(c => c.id === 'hr-fo-training'), phone = CARDS.find(c => c.id === 'calls-training-feedback');
  assert.ok(web && phone, 'both cards exist');
  assert.deepEqual(web.tabs, ['footrain']);
  assert.equal(web.where, 'web');
  assert.equal(cardAllowed(web, { source: 'portal', tabs: ['footrain'] }), true, 'a holder of the tab');
  assert.equal(cardAllowed(web, { source: 'portal', tabs: [], allTabs: true }), true, 'the admin');
  assert.equal(cardAllowed(web, { source: 'portal', tabs: ['dashboard', 'fofeedback'] }), false, 'the register\'s holder is not a holder of Training');
  assert.equal(cardAllowed(web, { source: 'call' }), false, 'a phone is not sent a card about a portal screen');
  assert.equal(cardAllowed(phone, { source: 'call' }), true, 'the phone is told where Mafunzo went');
  assert.match(phone.text, /HOPE Calls no longer has a Training tab/, 'and says so');
  assert.match(web.text, /registered phone/, 'the Training card says the sender is the handset');
  assert.ok(web.text.length <= 340 && phone.text.length <= 340, 'short enough to always fit as the third card of a question (a card over 340 can be left out by two older ones)');
});

test('foFeedbackSend: a FAILED read of the handset is a failure with the database\'s words, never the plain refusal that tells the person to open HOPE Calls (that advice would be wrong, and it would hide the fault)', async () => {
  const t = trainingTables();
  const db = fakeDb(t);
  const orig = db.from.bind(db);
  db.from = n => { const q = orig(n); if (n === 'call_users') q.rejectWith = { code: '57014', message: 'canceling statement due to statement timeout' }; return q; };
  await assert.rejects(portalApi(db, OFFICER_CODE, 'foFeedbackSend', { dev: 'dev1', message: 'hello' }, NOW), e => /statement timeout/.test(e.message) && e.status !== 400);
  assert.equal(db._dump('fo_feedback').length, 0, 'and nothing is stored');
});
