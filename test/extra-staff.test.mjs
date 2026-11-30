/* THE EXTRA FOLLOWUP CHECKLIST, THE STAFF'S SIDE OF THE SERVER (handbook Part 177) --

     "Brother staff must not know of write off or kufuta deni. They just know it's extra followup of those customers. It's just the audit committee with access to the nav so as to
      supervise what's going on .. and that's why we never omit those customers from defaulters lists so that staff deal with them forever bro
      Well just notify staff that wateja wote wa zamani wamewekewa (extra followup) checklist"                                                    -- the owner, 30 Nov 2026

   The five functions a person who holds no write-off tab is given (`extraCase`, `extraSave`, `extraFileAdd`, `extraFile`, `extraFileRemove`), through the real portal dispatch against the
   fake PostgREST. What is held: they are open to whoever opens the defaulter card for a customer of their teams (like `comments` beside them), scoped at the database; they answer in the staff's
   words and shape and in no other (no direct list, no confirmation, no figure of what is left out of a total); a confirmed case reads to them as a checklist that is LOCKED for now; every
   refusal and every failure a person can be given has none of the audit's words in it; and the audit's own six functions stay behind the tab (test/writeoff.test.mjs). The page is
   test/extra-page.test.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findWords } from './staff-words.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { fakeDb } = await import('./fake-db.mjs');
const { portalApi, PORTAL_FUNCTIONS } = await import('../api/_lib/portal-core.js');
const { AUDITED } = await import('../api/_lib/audit.js');
const W = await import('../api/_lib/writeoff.js');

const NOW = Date.UTC(2026, 10, 29, 9, 0, 0);               // Sunday 29 Nov 2026, noon in East Africa: the line is 2025-05-29
const TODAY = '2026-11-29';
const ADMIN = { code: 'AD1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'writeoff'] };
const AUDITOR = { ...ADMIN, code: 'AU1', name: 'AN AUDITOR', role: 'AUDITOR', readOnly: true };
const STAFF = { code: 'S1', name: 'ASHA JUMA', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['dashboard'] };          // holds no write-off tab
const ELSEWHERE = { code: 'S2', name: 'OTHER PERSON', role: 'FIELD OFFICER', teams: ['MBAGALA'], tabs: ['dashboard'] };
const api = (db, user, fn, args) => portalApi(db, user, fn, args, NOW);

let seq = 0;
const D = (ref, team, chronic, over = {}) => ({ id: 'd' + (++seq), ref, full_name: 'CUSTOMER ' + ref, contact: '07' + ref.padStart(8, '0').slice(-8), guarantor_name: 'G ' + ref, guarantor_contact: '06' + ref.padStart(8, '0').slice(-8),
  team, branch: 'BR', zone: 'DAR CENTER', status: 'Chronic', ds: '3/12', dc: 4, days_elapsed: 400, arrears: 10000, balance: 50000, disb_date: '2024-01-05', expire_date: '2024-04-05',
  chronic_date: chronic, last_trans_date: '2024-02-01', snapshot_type: 'current', weekday: 'SUN', snapshot_date: TODAY, upload_batch: 'b-sun-' + TODAY, created_at: TODAY + 'T05:00:00Z', ...over });
const book = (extra = {}) => ({
  teams: [{ team: 'KONGOWE', zone: 'DAR CENTER' }, { team: 'MBAGALA', zone: 'DAR CENTER' }], settings: [], access_codes: [], roles: [], audit_log: [], demand_notices: [],
  defaulter_snapshots: [
    D('1001', 'KONGOWE', '2025-05-28', { arrears: 30000 }),        // old
    D('1002', 'KONGOWE', '2025-05-29'),                             // exactly eighteen months: NOT old
    D('1003', 'MBAGALA', '2024-01-10', { arrears: 90000 }),         // old, another team
    D('1005', 'KONGOWE', '2026-01-01'),                             // recent
    D('1006', 'KONGOWE', '2024-06-30', { arrears: 5000 }),          // old
  ], writeoff_cases: [], writeoff_files: [], ...extra,
});
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]), Buffer.from('JFIF\0\x01\x01\0\0\x01\0\x01\0\0', 'latin1'), Buffer.alloc(40, 7)]).toString('base64');
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'latin1').toString('base64');
let clock = 0;
const addFile = (db, over = {}, user = STAFF) => portalApi(db, user, 'extraFileAdd', { ref: '1001', name: 'cheti.jpg', mime: 'image/jpeg', data: 'data:image/jpeg;base64,' + JPEG, ...over }, NOW + (++clock) * 1000);
const noWords = (v, what) => assert.deepEqual(findWords(typeof v === 'string' ? v : JSON.stringify(v)), [], what + ' carries a word staff must not read');

/** The exact keys of the staff's answer: nothing the audit's answer carries beyond them (`rule`, `cutoff`, `months`, `canConfirm`, `leftOut`, and each row's `direct`, `ticks`, `confirmed*`, `paidSince`, `leftFile`). */
const ANSWER_KEYS = ['canEdit', 'candidate', 'case', 'date', 'files', 'limits', 'locked', 'lockedNote', 'note', 'on', 'onFile', 'reasons', 'ref', 'row', 'today'];
const ROW_KEYS = ['arrears', 'chronic_date', 'comment', 'full_name', 'marked_at', 'marked_by', 'months', 'ref', 'reasons', 'team', 'updated_at', 'updated_by'].sort();
const shapeOk = a => {
  assert.deepEqual(Object.keys(a).sort(), ANSWER_KEYS, 'the staff\'s answer has exactly these keys');
  assert.deepEqual(Object.keys(a.row).sort(), ROW_KEYS, 'and its row exactly these');
  noWords(a, 'an answer');
};

/* ---------------------------------------------------------------------- who may ask */
test('THE STAFF\'S FIVE ARE OPEN TO WHOEVER OPENS THE CARD, NOT BEHIND THE TAB: a person with no write-off tab is answered; the audit\'s six stay refused to them', async () => {
  const db = fakeDb(book());
  const a = await api(db, STAFF, 'extraCase', { ref: '1001' });
  assert.equal(a.on, true);
  for (const [fn, args] of [['writeoffList', {}], ['writeoffCase', { ref: '1001' }], ['writeoffSave', { ref: '1001', reasons: [1] }], ['writeoffConfirm', { ref: '1001' }], ['writeoffUnconfirm', { ref: '1001' }]])
    await assert.rejects(api(db, STAFF, fn, args), e => e.status === 403, fn + ' stays refused without the tab');
  const core = fs.readFileSync(path.join(ROOT, 'api/_lib/portal-core.js'), 'utf8');
  const tabs = core.slice(core.indexOf('const FN_TAB = {'), core.indexOf('function tabGate_'));
  assert.ok(!/extra(Case|Save|FileAdd|File|FileRemove)\s*:/.test(tabs), 'no tab is asked for in front of the staff\'s five (they are open like `comments` and `addComment`)');
  for (const fn of ['extraCase', 'extraSave', 'extraFileAdd', 'extraFile', 'extraFileRemove']) assert.ok(PORTAL_FUNCTIONS.includes(fn), fn + ' is dispatched');
  assert.ok(AUDITED.has('extraSave') && AUDITED.has('extraFileAdd') && AUDITED.has('extraFileRemove') && !AUDITED.has('extraCase') && !AUDITED.has('extraFile'), 'the three writes are on the record and refused to a view-only code; the two reads are not');
});

test('A VIEW-ONLY CODE READS THE CHECKLIST AND NEVER WRITES IT: the three writes are refused at the one door, the card is told it may not edit', async () => {
  const db = fakeDb(book());
  assert.equal((await api(db, AUDITOR, 'extraCase', { ref: '1001' })).canEdit, false);
  for (const [fn, args] of [['extraSave', { ref: '1001', reasons: [1] }], ['extraFileAdd', { ref: '1001', name: 'a', mime: 'application/pdf', data: PDF }], ['extraFileRemove', { id: '00000000-0000-4000-8000-000000000000' }]])
    await assert.rejects(api(db, AUDITOR, fn, args), e => e.status === 403 && /view-only|kuangalia tu/i.test(e.message), fn);
  assert.deepEqual(db._dump('writeoff_cases'), []);
});

/* ---------------------------------------------------------------------- the staff's answer */
test('THE STAFF\'S ANSWER, IN EVERY STATE A CUSTOMER CAN BE IN, has the checklist\'s shape and none of the audit\'s words or keys', async () => {
  const db = fakeDb(book());
  const fresh = await api(db, STAFF, 'extraCase', { ref: '1001' });                       // an old customer, no checklist yet
  shapeOk(fresh);
  assert.equal(fresh.candidate, true); assert.equal(fresh.onFile, true); assert.equal(fresh.case, false); assert.equal(fresh.locked, false); assert.equal(fresh.canEdit, true);
  assert.equal(fresh.lockedNote, null);
  assert.deepEqual(fresh.reasons.map(r => r.n), [1, 2, 3, 4, 5, 6, 7], 'the owner\'s seven, in his order');
  assert.equal(fresh.row.months, 18); assert.equal(fresh.row.arrears, 30000); assert.equal(fresh.row.chronic_date, '2025-05-28');
  const recent = await api(db, STAFF, 'extraCase', { ref: '1002' });                      // exactly eighteen months: no checklist is offered, and nothing says why
  shapeOk(recent); assert.equal(recent.candidate, false); assert.equal(recent.case, false);
  const away = await api(db, STAFF, 'extraCase', { ref: '1003' });                        // another team's customer: not on the file for this person
  shapeOk(away); assert.equal(away.onFile, false); assert.equal(away.candidate, false);
  assert.ok(!JSON.stringify(away).includes('CUSTOMER 1003'), 'nothing of another team\'s customer');
  const saved = await api(db, STAFF, 'extraSave', { ref: '1001', reasons: [1, 3], comment: 'Amefariki.' });
  shapeOk(saved); assert.equal(saved.case, true); assert.deepEqual(saved.row.reasons, [1, 3]); assert.equal(saved.row.comment, 'Amefariki.'); assert.equal(saved.row.marked_by, 'ASHA JUMA');
  // a customer who has left the file keeps their checklist
  const gone = fakeDb(book({ writeoff_cases: [{ ref: '9999', team: 'KONGOWE', full_name: 'LEFT', reasons: [2], comment: 'c', marked_by: 'X', arrears: 700, chronic_date: '2023-01-01' }] }));
  const g = await api(gone, STAFF, 'extraCase', { ref: '9999' });
  shapeOk(g); assert.equal(g.onFile, false); assert.equal(g.case, true); assert.deepEqual(g.row.reasons, [2]);
  // a customer whose book has no table says so in its own, neutral words
  const off = fakeDb(book(), { missingTables: ['writeoff_cases', 'writeoff_files'] });
  const o = await api(off, STAFF, 'extraCase', { ref: '1001' });
  shapeOk(o); assert.equal(o.on, false); assert.equal(o.note, W.NOTE_STAFF);
  assert.ok(!/RUN-ME|db\//.test(JSON.stringify(o)), 'a file to run is for the person who runs files');
});

test('THE STAFF\'S ANSWER IS THE AUDIT\'S, CUT: the same ticks, comment, papers and who marked it; the audit also has the rest', async () => {
  const db = fakeDb(book());
  await api(db, STAFF, 'extraSave', { ref: '1001', reasons: [2, 4], comment: 'Ana ulemavu.' });
  await addFile(db, {}, STAFF);
  const s = await api(db, STAFF, 'extraCase', { ref: '1001' }), a = await api(db, ADMIN, 'writeoffCase', { ref: '1001' });
  assert.deepEqual(s.row.reasons, a.row.reasons); assert.equal(s.row.comment, a.row.comment); assert.equal(s.row.marked_by, a.row.marked_by);
  assert.deepEqual(s.files, a.files); assert.deepEqual(s.reasons, a.reasons); assert.deepEqual(s.limits, a.limits);
  assert.equal(a.row.direct, true, 'the audit is told it is on the direct list (reason 2)');
  assert.ok('rule' in a && 'cutoff' in a && 'canConfirm' in a, 'and has the rule, the line and the confirm button');
  assert.ok(!('rule' in s) && !('cutoff' in s) && !('canConfirm' in s) && !('leftOut' in s) && !('direct' in s.row) && !('confirmed' in s.row), 'the staff have none of them');
});

test('THE TWO SIDES READ ONE TABLE: what staff tick is what the audit reads, and the audit\'s list follows the customer the staff ticked', async () => {
  const db = fakeDb(book());
  await api(db, STAFF, 'extraSave', { ref: '1006', reasons: [1], comment: 'Amefariki kwa ajali.' });
  const list = await api(db, ADMIN, 'writeoffList', {});
  const r = list.rows.find(x => x.ref === '1006');
  assert.equal(r.marked, true); assert.equal(r.direct, true); assert.deepEqual(r.reasons, [1]); assert.equal(r.marked_by, 'ASHA JUMA');
  assert.equal(db._dump('writeoff_cases')[0].comment, 'Amefariki kwa ajali.');
});

/* ---------------------------------------------------------------------- a confirmed case reads as a locked checklist */
test('A CONFIRMED CASE READS TO STAFF AS A LOCKED CHECKLIST: the ticks, the comment and the papers cannot be changed, the words say to keep following the customer up, and nothing says why', async () => {
  const db = fakeDb(book());
  await api(db, STAFF, 'extraSave', { ref: '1001', reasons: [1], comment: 'Amefariki.' });
  const paper = (await addFile(db, {}, STAFF)).files[0];
  await api(db, ADMIN, 'writeoffConfirm', { ref: '1001', note: 'Bodi imeidhinisha.' });
  const c = await api(db, STAFF, 'extraCase', { ref: '1001' });
  shapeOk(c);
  assert.equal(c.locked, true); assert.equal(c.canEdit, false); assert.equal(c.lockedNote, W.LOCKED_STAFF);
  assert.match(c.lockedNote, /endelea kumfuatilia mteja kama kawaida/);
  assert.ok(!JSON.stringify(c).includes('Bodi imeidhinisha') && !JSON.stringify(c).includes('THE ADMIN') && !('confirmed_by' in c.row), 'who confirmed and what they wrote are not in the staff\'s answer');
  assert.equal(c.row.updated_by, 'ASHA JUMA', 'and the last person to change the checklist is still the staff person who did: the confirmation does not stamp it');
  assert.equal(c.row.updated_at, new Date(NOW).toISOString(), 'at the moment they did it, not at the moment of the confirmation');
  for (const [fn, args] of [['extraSave', { ref: '1001', reasons: [] }], ['extraFileAdd', { ref: '1001', name: 'b.pdf', mime: 'application/pdf', data: PDF }], ['extraFileRemove', { id: paper.id }]])
    await assert.rejects(api(db, STAFF, fn, args), e => e.status === 400 && e.message === W.LOCKED_STAFF, fn + ' is refused in the staff\'s own words');
  assert.deepEqual(db._dump('writeoff_cases')[0].reasons, [1]); assert.equal(db._dump('writeoff_files').length, 1);
  await api(db, ADMIN, 'writeoffUnconfirm', { ref: '1001' });
  const u = await api(db, STAFF, 'extraCase', { ref: '1001' });
  assert.equal(u.locked, false); assert.equal(u.canEdit, true); assert.equal(u.lockedNote, null);
  assert.equal(u.row.updated_by, 'ASHA JUMA', 'taking the confirmation back does not stamp the last-edit either: nothing on the checklist says the audit has been at it');
  assert.equal(u.row.updated_at, new Date(NOW).toISOString());
  assert.deepEqual((await api(db, STAFF, 'extraSave', { ref: '1001', reasons: [1, 2] })).row.reasons, [1, 2], 'the confirmation taken back, the checklist can be changed again');
});

/* ---------------------------------------------------------------------- ticking, scoped */
test('STAFF TICK, COMMENT AND ATTACH FOR THEIR OWN TEAMS ONLY, AND ONLY OLD CUSTOMERS: another team\'s customer, a customer under eighteen months and a customer not on the file are refused in the staff\'s words', async () => {
  const db = fakeDb(book());
  await assert.rejects(api(db, STAFF, 'extraSave', { ref: '1003', reasons: [1] }), e => e.status === 400 && /hayuko kwenye faili la sasa/.test(e.message), 'MBAGALA\'s customer is not on the file for a KONGOWE person');
  await assert.rejects(api(db, STAFF, 'extraSave', { ref: '1002', reasons: [1] }), e => e.status === 400 && e.message === W.NOT_LISTED_STAFF, 'exactly eighteen months: no checklist');
  await assert.rejects(api(db, STAFF, 'extraSave', { ref: '1005', reasons: [1] }), e => e.status === 400 && e.message === W.NOT_LISTED_STAFF);
  await assert.rejects(api(db, STAFF, 'extraSave', { ref: '4242', reasons: [1] }), e => e.status === 400 && /hayuko kwenye faili la sasa/.test(e.message));
  assert.deepEqual(db._dump('writeoff_cases'), []);
  const mine = await api(db, ELSEWHERE, 'extraSave', { ref: '1003', reasons: [3, 4] });
  assert.equal(mine.case, true, 'the person of MBAGALA ticks their own');
  const stranger = await api(db, STAFF, 'extraCase', { ref: '1003' });
  assert.equal(stranger.case, false, 'and a KONGOWE person is shown none of it');
  assert.equal(stranger.row.comment, '');
});

test('A PAPER BY STAFF: stored as text with its size and who added it; the checklist must exist first; opened only for the person\'s own teams; removal says what is left', async () => {
  const db = fakeDb(book());
  await assert.rejects(addFile(db), e => e.status === 400 && /Save the card first/.test(e.message), 'no checklist, no paper');
  await api(db, STAFF, 'extraSave', { ref: '1001', reasons: [3] });
  const a = await addFile(db);
  assert.equal(a.files.length, 1); assert.equal(a.files[0].name, 'cheti.jpg'); assert.equal(a.files[0].uploaded_by, 'ASHA JUMA');
  assert.ok(!('data' in a.files[0]), 'the list of papers carries no contents');
  noWords(a, 'the papers\' answer');
  await api(db, ELSEWHERE, 'extraSave', { ref: '1003', reasons: [3] });
  const theirs = (await addFile(db, { ref: '1003', name: 'ya-mbagala.pdf', mime: 'application/pdf', data: PDF }, ELSEWHERE)).files[0];
  const f = await api(db, STAFF, 'extraFile', { id: a.files[0].id });
  assert.equal(f.data, JPEG); assert.equal(f.mime, 'image/jpeg');
  noWords({ ...f, data: undefined }, 'an opened paper');
  await assert.rejects(api(db, STAFF, 'extraFile', { id: theirs.id }), e => e.status === 403, 'a KONGOWE person cannot open MBAGALA\'s paper');
  await assert.rejects(api(db, STAFF, 'extraFileRemove', { id: theirs.id }), e => e.status === 403);
  assert.equal(db._dump('writeoff_files').length, 2);
  const left = await api(db, STAFF, 'extraFileRemove', { id: a.files[0].id });
  assert.deepEqual(left.files, []); assert.equal(left.removed, a.files[0].id);
  noWords(left, 'a removal\'s answer');
});

/* ---------------------------------------------------------------------- the words of every refusal and every failure */
test('EVERY REFUSAL A STAFF PERSON CAN BE GIVEN HAS NONE OF THE AUDIT\'S WORDS: bad input, too many papers, a kind that is not allowed, a paper that is not what it says, no table, a locked case', async () => {
  const db = fakeDb(book());
  const msgs = [];
  const fail = async (p, user = STAFF) => { try { await p; assert.fail('should have been refused'); } catch (e) { if (e.code === 'ERR_ASSERTION') throw e; msgs.push(e.message); assert.ok(e.status >= 400, e.message); } };
  await fail(api(db, STAFF, 'extraCase', { ref: '' }));
  await fail(api(db, STAFF, 'extraCase', { ref: 'x'.repeat(41) }));
  await fail(api(db, STAFF, 'extraSave', { ref: '1001', reasons: [9] }));
  await fail(api(db, STAFF, 'extraSave', { ref: '1001', reasons: 'x' }));
  await fail(api(db, STAFF, 'extraSave', { ref: '1001', reasons: [1], comment: 'c'.repeat(4001) }));
  await fail(api(db, STAFF, 'extraSave', { ref: '1002', reasons: [1] }));
  await fail(api(db, STAFF, 'extraSave', { ref: '1003', reasons: [1] }));
  await fail(addFile(db));                                                       // no checklist yet
  await api(db, STAFF, 'extraSave', { ref: '1001', reasons: [1] });
  await fail(addFile(db, { mime: 'application/x-msdownload' }));
  await fail(addFile(db, { name: 'x.pdf', mime: 'application/pdf', data: 'data:image/jpeg;base64,' + JPEG }));
  await fail(addFile(db, { mime: 'image/jpeg', data: '!!!' }));
  await fail(addFile(db, { mime: 'application/pdf', data: Buffer.from('not a pdf at all, just text').toString('base64') }));
  await fail(addFile(db, { mime: 'application/pdf', data: Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(700000, 1)]).toString('base64') }));
  for (let i = 0; i < 5; i++) await addFile(db);
  await fail(addFile(db));                                                       // the sixth
  await fail(api(db, STAFF, 'extraFile', { id: 'nope' }));
  await fail(api(db, STAFF, 'extraFile', { id: '00000000-0000-4000-8000-000000000000' }));
  await fail(api(db, STAFF, 'extraFileRemove', { id: '' }));
  await fail(api(db, AUDITOR, 'extraSave', { ref: '1001', reasons: [1] }));
  const off = fakeDb(book(), { missingTables: ['writeoff_cases', 'writeoff_files'] });
  await fail(api(off, STAFF, 'extraSave', { ref: '1001', reasons: [1] }));
  await fail(api(off, STAFF, 'extraFileAdd', { ref: '1001', name: 'a', mime: 'application/pdf', data: PDF }));
  await api(db, ADMIN, 'writeoffConfirm', { ref: '1001' });
  await fail(api(db, STAFF, 'extraSave', { ref: '1001', reasons: [] }));
  assert.ok(msgs.length >= 20, 'twenty refusals tried: ' + msgs.length);
  for (const m of msgs) noWords(m, 'the refusal "' + m.slice(0, 70) + '"');
  assert.ok(msgs.includes(W.NOTE_STAFF) && msgs.includes(W.LOCKED_STAFF) && msgs.includes(W.NOT_LISTED_STAFF), 'the three fixed sentences were among them');
});

test('A FAILURE THE DATABASE REPORTS IN ITS OWN WORDS (a table\'s name, a constraint\'s) NEVER REACHES A STAFF PERSON: they are told it did not work just now, and the original goes to the server\'s log', async () => {
  const boom = 'new row for relation "writeoff_cases" violates check constraint "writeoff_cases_reasons_check"';
  const failing = () => { const db = fakeDb(book()); const real = db.from.bind(db); db.from = name => (name === 'writeoff_cases' ? Object.assign(real(name), { upsert: () => Promise.resolve({ error: { message: boom } }) }) : real(name)); return db; };
  const logged = []; const realErr = console.error; console.error = (...a) => logged.push(a.join(' '));
  try {
    await assert.rejects(api(failing(), STAFF, 'extraSave', { ref: '1001', reasons: [1] }), e => e.message === W.STAFF_FAIL && e.status === 500);
    await assert.rejects(api(failing(), ADMIN, 'writeoffSave', { ref: '1001', reasons: [1] }), e => /writeoff_cases/.test(e.message), 'the audit is given the database\'s words as before');
  } finally { console.error = realErr; }
  noWords(W.STAFF_FAIL, 'the failure line');
  /* A table's NAME in an error is not "the table is not there": only the words of a missing table are (a constraint failure names the table too). */
  const missing = fakeDb(book(), { missingTables: ['writeoff_cases'] });
  await assert.rejects(api(missing, STAFF, 'extraSave', { ref: '1001', reasons: [1] }), e => e.message === W.NOTE_STAFF);
  assert.ok(logged.some(l => /\[extra\]/.test(l) && /writeoff_cases/.test(l)), 'the original is in the log: ' + JSON.stringify(logged));
});

/* ---------------------------------------------------------------------- what it is and is not */
test('NOTHING OF THIS IS ON THE UPLOAD OR THE CALL APP, the module is loaded only when a function is called, and the staff\'s page module carries no word of the audit', () => {
  const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
  const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  for (const f of ['api/upload.js', 'api/call.js', 'api/_lib/notify.js']) assert.ok(!/extraCase|extraSave|writeoff/i.test(strip(rd(f))), f + ' knows nothing of the checklist');
  /* THE PHONE'S SHEET HAS THE CHECKLIST SINCE 30 NOV (the owner's question "Why 18+ has no extra followup", handbook Part 180): the call door has ONE thin door to it, `extraPhone_` and its five
     entries, which loads api/_lib/call-extra.js by a dynamic import when one of the five is CALLED (test/call-extra.test.mjs holds that, and that no list, sync, boot or bell reads it). Nothing else of
     the call door's code knows the word. */
  const callCore = strip(rd('api/_lib/call-core.js'))
    .replace(/function extraPhone_\([\s\S]*?\n\}\n/, '')
    .replace(/^\s*api_callExtra\w+: extraPhone_\('\w+'\),\n/gm, '');
  assert.ok(!/extraCase|extraSave|writeoff/i.test(callCore), 'api/_lib/call-core.js knows nothing of the checklist beyond the phone\'s one door (extraPhone_ and its five entries)');
  const core = strip(rd('api/_lib/portal-core.js'));
  assert.ok(!/from '\.\/writeoff\.js'/.test(core), 'no static import');
  for (const fn of ['extraCase', 'extraSave', 'extraFileAdd', 'extraFile', 'extraFileRemove']) assert.ok(new RegExp('async function ' + fn + '\\(db, user, a(?:, nowMs)?\\)[^\\n]*import\\(\'\\./writeoff\\.js\'\\)').test(core), fn + ' loads the module when it is called');
  noWords(rd('public/mod/extra.js'), 'public/mod/extra.js');
});

test('WHAT THE CHECKLIST COSTS THE DATABASE WHEN A STAFF PERSON OPENS A CARD: a card is two reads of the deck and one of the cases, and the papers\' names only when a checklist exists; no deck is read twice', async () => {
  const count = async (db, fn, args, user = STAFF) => {
    const seen = {}; const real = db.from.bind(db);
    db.from = name => { seen[name] = (seen[name] || 0) + 1; return real(name); };
    await api(db, user, fn, args);
    db.from = real;
    delete seen.teams;                                          // the one door's own memoised read of the teams, made for every call of every screen
    return seen;
  };
  const cold = await count(fakeDb(book()), 'extraCase', { ref: '1001' });
  assert.deepEqual(cold, { defaulter_snapshots: 2, writeoff_cases: 1 }, 'a customer with no checklist: the day, the day\'s rows for the one customer, the case: ' + JSON.stringify(cold));
  const withCase = await count(fakeDb(book({ writeoff_cases: [{ ref: '1001', team: 'KONGOWE', reasons: [1] }] })), 'extraCase', { ref: '1001' });
  assert.deepEqual(withCase, { defaulter_snapshots: 2, writeoff_cases: 1, writeoff_files: 1 });
  const same = await count(fakeDb(book({ writeoff_cases: [{ ref: '1001', team: 'KONGOWE', reasons: [1] }] })), 'writeoffCase', { ref: '1001' }, ADMIN);
  assert.equal(same.defaulter_snapshots, 2); assert.equal(same.writeoff_cases, 1);
});
