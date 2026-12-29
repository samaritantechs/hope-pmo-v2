/* THE EXTRA FOLLOWUP CHECKLIST ON THE PHONE'S CUSTOMER SHEET, THE SERVER'S SIDE (handbook Part 180) --

     "Why 18+ has no extra followup" -- the owner, 30 Nov 2026, with the phone's sheet of a customer who wears the circled 18

   Five functions of the CALL door (`api_callExtraCase`, `api_callExtraSave`, `api_callExtraFileAdd`, `api_callExtraFile`, `api_callExtraFileRemove`), through the real call dispatch against the fake
   PostgREST. What is held:
     - they are the portal's staff functions run for the officer the handset is registered to: the same answers in the same shape and words, the same refusals (nothing of the audit in any of them);
     - the officer is scoped as the phone's own search is: a team-code officer to their team, a leader to the teams on their code NOW, at the database; a scope with no team reads NOTHING;
     - a handset nobody registered, or a switched-off account, is told so and reads nothing;
     - the three writes are on the audit record under the officer's name and the marker HOPE CALLS (never the comment, never a paper); a paper sent twice is one paper;
     - NOTHING is read for the checklist on a list, a sync, the boot, the bell, a customer's history, the search or the daily summary: only an officer's own tap asks (CLAUDE.md section 1);
     - the module is loaded only when one of the five is called: no static import of it or of the portal's write-off module from the call door (and test/claudian-import-graph.test.mjs holds that
       /api/upload and /api/call reach neither).
   The page is test/call-extra-page.test.mjs and tools/browser-checks/call-extra.mjs. The portal's own side is test/extra-staff.test.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakeDb } from './fake-db.mjs';
import { EXTRA_FOLLOWUP_RPC } from './snapshot-totals-rpc.mjs';
import { findWords } from './staff-words.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callApi, _clearWidgetCache } = await import('../api/_lib/call-core.js');
const W = await import('../api/_lib/writeoff.js');
const X = await import('../api/_lib/call-extra.js');

const NOW = Date.UTC(2026, 10, 30, 9, 0, 0);               // Monday 30 Nov 2026, noon in East Africa: the line is 2025-05-30
const TODAY = '2026-11-30';
const FNS = { case: 'api_callExtraCase', save: 'api_callExtraSave', add: 'api_callExtraFileAdd', open: 'api_callExtraFile', remove: 'api_callExtraFileRemove' };
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]), Buffer.from('JFIF\0\x01\x01\0\0\x01\0\x01\0\0', 'latin1'), Buffer.alloc(40, 7)]).toString('base64');
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'latin1').toString('base64');
const PAPER_ID = '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
let seq = 0;
const D = (ref, team, chronic, over = {}) => ({ id: 'd' + (++seq), ref, full_name: 'MTEJA ' + ref, contact: '0714' + String(ref).padStart(6, '0'), guarantor_name: 'G ' + ref, guarantor_contact: '0715' + String(ref).padStart(6, '0'),
  team, branch: 'BR', zone: 'DAR CENTER', status: 'Chronic', ds: '3-12', dc: 4, days_elapsed: 400, arrears: 10000, balance: 50000, disb_date: '2024-01-05', expire_date: '2024-04-05',
  chronic_date: chronic, last_trans_date: '2024-02-01', snapshot_type: 'current', weekday: 'MON', snapshot_date: TODAY, upload_batch: 'b-mon-' + TODAY, created_at: TODAY + 'T05:00:00Z', ...over });

function tables(extra = {}) {
  return {
    teams: [
      { team: 'KONGOWE', zone: 'DAR CENTER', opm: null, recovery: 'ASHA JUMA', gmo: null, manager: 'BOB M', credit: null, expected: null, bike: null, team_code: 'KON123' },
      { team: 'MBAGALA', zone: 'DAR CENTER', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'MBA456' },
    ],
    access_codes: [
      { code: 'LEAD1', name: 'ASHA JUMA', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: [] },
      { code: 'COL1', name: 'CATHERINE C', role: 'PMO COLLECTION', teams: ['KONGOWE'], tabs: [] },
    ],
    settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
    defaulter_snapshots: [
      D('501', 'KONGOWE', '2025-05-29', { arrears: 30000 }),         // old (the day before the line)
      D('502', 'KONGOWE', '2025-05-30'),                              // exactly eighteen months: NOT old
      D('503', 'KONGOWE', '2026-01-01'),                              // recent
      D('601', 'MBAGALA', '2024-01-10', { arrears: 90000 }),          // old, another team's
    ],
    followup_status: [
      { ref: '501', team: 'KONGOWE', full_name: 'MTEJA 501', contact: '0714000501', guarantor_name: 'G 501', guarantor_contact: '0715000501', arrears: 30000, rejesho: 3000, status: 'Chronic', fu_status: '', ds: '3-12', days_elapsed: 400, updated_at: TODAY + 'T05:00:00Z' },
      { ref: '601', team: 'MBAGALA', full_name: 'MTEJA 601', contact: '0714000601', guarantor_name: '', guarantor_contact: '', arrears: 90000, rejesho: 9000, status: 'Chronic', fu_status: '', ds: '3-12', days_elapsed: 400, updated_at: TODAY + 'T05:00:00Z' },
    ],
    followup_comments: [], demand_notices: [], loans: [], complaints: [], call_users: [], call_logs: [], received_payments: [],
    staff_registry: [
      { id: 'ST001/2026', name: 'JUMA ISSA', phone: '0712999999', status: 'Active', role: 'Field Officer - KONGOWE' },
      { id: 'ST002/2026', name: 'OMARI RAJABU', phone: '0712999888', status: 'Active', role: 'Field Officer - MBAGALA' },
      { id: 'ST003/2026', name: 'ASHA JUMA', phone: '0712999777', status: 'Active', role: 'Field Officer - MBAGALA' },
    ],
    repayment_snapshots: [
      { ref: '111', full_name: 'AMINA H', contact: '0712000001', guarantor_name: 'G ONE', guarantor_contact: '0713000001', team: 'KONGOWE', payment_expected: 1000, arrears: 0,
        todays_status: 'UNPAID', due_summary: '2-6', snapshot_type: 'today', snapshot_date: TODAY, upload_batch: 'bt', created_at: TODAY + 'T04:00:00Z' },
    ],
    writeoff_cases: [], writeoff_files: [], audit_log: [],
    ...extra,
  };
}
/** A book with four handsets registered: d1 a KONGOWE team-code officer, dM a MBAGALA team-code officer, dC a collection officer on an access code (KONGOWE), dL a leader on an access code (KONGOWE). */
async function phoneDb(extra = {}, opts = {}) {
  _clearWidgetCache();
  const db = fakeDb(tables(extra), { rpc: EXTRA_FOLLOWUP_RPC, ...opts });
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  await callApi(db, 'api_callRegister', ['dM', 'OMARI RAJABU', '', '', '0712999888', 'MBA456', 'ST002/2026'], NOW);
  await callApi(db, 'api_callRegister', ['dC', '', '', 'COL1', '0788111288'], NOW);
  await callApi(db, 'api_callRegister', ['dL', '', '', 'LEAD1', '0788111222'], NOW);
  return db;
}
let clock = 0;
const at = () => NOW + (++clock) * 1000;
const ph = (db, key, dev, args, nowMs = at()) => callApi(db, FNS[key], [dev, args], nowMs);
const quiet = async fn => { const w = console.warn, e = console.error; console.warn = () => {}; console.error = () => {}; try { return await fn(); } finally { console.warn = w; console.error = e; } };
const settle = () => new Promise(r => setImmediate(r));
const noWords = (v, what) => assert.deepEqual(findWords(typeof v === 'string' ? v : JSON.stringify(v)), [], what + ' carries a word staff must not read');

/** The exact keys of the staff's answer (the portal's own test holds the same list): nothing the audit's answer carries beyond them. */
const ANSWER_KEYS = ['canEdit', 'candidate', 'case', 'date', 'files', 'limits', 'locked', 'lockedNote', 'note', 'on', 'onFile', 'reasons', 'ref', 'row', 'today'];
const ROW_KEYS = ['arrears', 'chronic_date', 'comment', 'full_name', 'marked_at', 'marked_by', 'months', 'ref', 'reasons', 'team', 'updated_at', 'updated_by'].sort();
const shapeOk = a => {
  assert.deepEqual(Object.keys(a).sort(), ANSWER_KEYS, 'the staff\'s answer has exactly these keys');
  assert.deepEqual(Object.keys(a.row).sort(), ROW_KEYS, 'and its row exactly these');
  noWords(a, 'an answer');
};

/* ---------------------------------------------------------------------- the door */
test('THE FIVE ARE OWN ENTRIES OF THE CALL DOOR AND A HANDSET NOBODY REGISTERED IS TOLD SO, reading nothing of the checklist', async () => {
  const db = await phoneDb();
  const touched = [];
  const from = db.from.bind(db);
  db.from = t => { touched.push(t); return from(t); };
  for (const key of Object.keys(FNS)) {
    const out = await ph(db, key, 'nobody', { ref: '501' });
    assert.deepEqual(out, { ok: false, error: 'DEVICE_NOT_REGISTERED' }, key);
  }
  assert.ok(!touched.includes('writeoff_cases') && !touched.includes('writeoff_files') && !touched.includes('defaulter_snapshots'), 'a handset nobody registered reads nothing of the checklist or the decks: ' + touched.join(','));
  // a switched-off account is the same soft refusal, not a thrown error and not a read
  db._dump('call_users').find(u => u.device_id === 'd1').active = false;
  assert.deepEqual(await ph(db, 'case', 'd1', { ref: '501' }), { ok: false, error: 'DEVICE_NOT_REGISTERED' });
  assert.deepEqual(await ph(db, 'save', 'd1', { ref: '501', reasons: [1] }), { ok: false, error: 'DEVICE_NOT_REGISTERED' });
  assert.deepEqual(db._dump('writeoff_cases'), [], 'and nothing was written');
});

test('THE ANSWER IS THE STAFF\'S ANSWER, IN THE STAFF\'S SHAPE AND WORDS: a team-code officer opens the checklist of their own old customer', async () => {
  const db = await phoneDb();
  const a = await ph(db, 'case', 'd1', { ref: '501' });
  shapeOk(a);
  assert.equal(a.on, true); assert.equal(a.ref, '501'); assert.equal(a.candidate, true); assert.equal(a.onFile, true); assert.equal(a.case, false);
  assert.equal(a.locked, false); assert.equal(a.canEdit, true); assert.equal(a.lockedNote, null);
  assert.deepEqual(a.reasons.map(r => r.n), [1, 2, 3, 4, 5, 6, 7], 'the owner\'s seven, in his order');
  assert.equal(a.row.arrears, 30000); assert.equal(a.row.chronic_date, '2025-05-29'); assert.equal(a.row.months, 18);
  assert.deepEqual(a.limits, { files: W.FILE_MAX, bytes: W.FILE_MAX_BYTES, comment: W.COMMENT_MAX }, 'the limits the page shrinks and counts by come from the server, never from the page');
  // it is the portal's answer for the same person, not a second one: the same function, the same figures
  const portal = await (await import('../api/_lib/portal-core.js')).portalApi(db, { code: 'S1', name: 'JUMA ISSA', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['dashboard'] }, 'extraCase', { ref: '501' }, NOW);
  assert.deepEqual(a, portal, 'the phone\'s answer equals the portal\'s staff answer for the same officer and customer');
  const recent = await ph(db, 'case', 'd1', { ref: '502' });              // exactly eighteen months: no checklist is offered, and nothing says why
  shapeOk(recent); assert.equal(recent.candidate, false); assert.equal(recent.case, false);
});

test('ANOTHER TEAM\'S CUSTOMER IS NOT THERE FOR THIS OFFICER: not read, not saved, not opened, not removed (scope is applied at the database)', async () => {
  const db = await phoneDb();
  await ph(db, 'save', 'dM', { ref: '601', reasons: [3, 4], comment: 'Siri ya timu nyingine.' });          // the MBAGALA officer ticks their own
  const mine = await ph(db, 'add', 'dM', { ref: '601', name: 'hati.pdf', mime: 'application/pdf', data: PDF });
  const paper = mine.files[0];
  const away = await ph(db, 'case', 'd1', { ref: '601' });
  shapeOk(away); assert.equal(away.candidate, false); assert.equal(away.onFile, false); assert.equal(away.case, false);
  assert.ok(!JSON.stringify(away).includes('MTEJA 601') && !JSON.stringify(away).includes('Siri ya timu nyingine'), 'nothing of the other team\'s customer or their checklist');
  await assert.rejects(ph(db, 'save', 'd1', { ref: '601', reasons: [1] }), e => e.status === 400 && /hayuko kwenye faili la sasa/.test(e.message));
  await assert.rejects(ph(db, 'add', 'd1', { ref: '601', name: 'x.pdf', mime: 'application/pdf', data: PDF }), e => e.status === 400);
  await assert.rejects(ph(db, 'open', 'd1', { id: paper.id }), e => e.status === 403, 'another team\'s paper cannot be opened');
  await assert.rejects(ph(db, 'remove', 'd1', { id: paper.id }), e => e.status === 403, 'nor taken off');
  assert.equal(db._dump('writeoff_files').length, 1);
  assert.deepEqual(db._dump('writeoff_cases').map(c => c.ref), ['601']);
});

test('A LEADER AND A COLLECTION OFFICER ON AN ACCESS CODE ARE SCOPED BY THE CODE: the teams on the code, not another team\'s', async () => {
  const db = await phoneDb();
  for (const dev of ['dL', 'dC']) {
    const own = await ph(db, 'case', dev, { ref: '501' });
    assert.equal(own.candidate, true, dev + ': the code holds KONGOWE');
    assert.equal((await ph(db, 'case', dev, { ref: '601' })).onFile, false, dev + ': MBAGALA is not on the code');
  }
});

test('A LEADER FOLLOWS HER CODE LIVE: the owner moves the code to another team and the very next request is scoped by it, with nobody re-registering', async () => {
  /* On a book of its own, because the codes memo is stamped with the wall clock (a late read must still serve the next boot) and the test's pinned clock never reaches a minute past it
     (test/call.test.mjs does the same). The code is edited before the first read of it; the stored copy of the registration still says KONGOWE. */
  const db = await phoneDb();
  assert.deepEqual(db._dump('call_users').find(u => u.name === 'ASHA JUMA').leader_teams, ['KONGOWE'], 'registration stored what the code said that day');
  db._dump('access_codes').find(c => c.code === 'LEAD1').teams = ['MBAGALA'];
  const LATER = NOW + 2 * 60 * 1000;
  const moved = await ph(db, 'case', 'dL', { ref: '601' }, LATER);
  assert.equal(moved.onFile, true, 'the leader\'s code now holds MBAGALA');
  assert.equal(moved.candidate, true);
  assert.equal((await ph(db, 'case', 'dL', { ref: '501' }, LATER)).onFile, false, 'and no longer KONGOWE');
  await assert.rejects(ph(db, 'save', 'dL', { ref: '501', reasons: [1] }, LATER), e => e.status === 400, 'she can no longer tick KONGOWE\'s customers');
  assert.equal((await ph(db, 'save', 'dL', { ref: '601', reasons: [1] }, LATER)).case, true, 'and ticks MBAGALA\'s');
});

test('A TEAM-CODE OFFICER WHO IS ALSO NAMED ON ANOTHER TEAM\'S ROLE COLUMN IS SCOPED AS THE PHONE\'S OWN LISTS ARE: their home team and the teams the sheet gives them; a plain officer gets no more than their own', async () => {
  const db = await phoneDb();
  await callApi(db, 'api_callRegister', ['dH', 'ASHA JUMA', '', '', '0712999777', 'MBA456', 'ST003/2026'], NOW);      // home team MBAGALA; the teams sheet names ASHA JUMA on KONGOWE (recovery)
  assert.equal((await ph(db, 'case', 'dH', { ref: '601' })).candidate, true, 'the home team');
  assert.equal((await ph(db, 'case', 'dH', { ref: '501' })).candidate, true, 'and the team the sheet names them on');
  assert.equal((await ph(db, 'save', 'dH', { ref: '501', reasons: [3] })).case, true, 'they tick there');
  assert.equal((await ph(db, 'case', 'dM', { ref: '501' })).onFile, false, 'a plain officer of MBAGALA, named nowhere, gets KONGOWE\'s customer not at all');
});

test('A SAVE BY THE OFFICER: the case carries their name, only an old customer or one with a checklist can be ticked, and a second save keeps who first marked it', async () => {
  const db = await phoneDb();
  const first = await ph(db, 'save', 'd1', { ref: '501', reasons: [1, 3], add: 'Amefariki.' });
  shapeOk(first); assert.equal(first.case, true); assert.deepEqual(first.row.reasons, [1, 3]); assert.match(first.row.comment, /^\d{4}-\d\d-\d\d JUMA ISSA: Amefariki\.$/, 'who and when in front of what was typed');
  assert.equal(first.row.marked_by, 'JUMA ISSA'); assert.equal(first.row.updated_by, 'JUMA ISSA');
  const stored = db._dump('writeoff_cases');
  assert.equal(stored.length, 1); assert.equal(stored[0].ref, '501'); assert.equal(stored[0].team, 'KONGOWE'); assert.equal(stored[0].full_name, 'MTEJA 501');
  // a colleague of the same team ticks more: the first person stays "marked by"
  const second = await ph(db, 'save', 'dL', { ref: '501', reasons: [1, 3, 7], add: 'Mke wake yupo.' });
  assert.ok(second.row.comment.startsWith(first.row.comment + '\n'), 'what was written stays and the new words go after it');
  assert.match(second.row.comment, /\n\d{4}-\d\d-\d\d ASHA JUMA: Mke wake yupo\.$/);
  assert.equal(second.row.marked_by, 'JUMA ISSA', 'who first marked it is kept'); assert.equal(second.row.updated_by, 'ASHA JUMA', 'and the last person is the leader');
  assert.deepEqual(second.row.reasons, [1, 3, 7]);
  for (const [ref, why] of [['502', 'exactly eighteen months'], ['503', 'a recent customer'], ['4242', 'not on the file']])
    await assert.rejects(ph(db, 'save', 'd1', { ref, reasons: [1] }), e => e.status === 400, why + ' is refused');
  await assert.rejects(ph(db, 'save', 'd1', { ref: '501', reasons: [1], add: 'x'.repeat(W.COMMENT_MAX + 1) }), e => e.status === 400);
  await assert.rejects(ph(db, 'save', 'd1', { ref: '501', reasons: [1], add: 'x'.repeat(W.COMMENT_MAX - 10) }), e => e.status === 400 && /full/.test(e.message) && !findWords(e.message).length, 'what is stored and what is added together stay within the limit');
  for (const comment of ['', undefined, 'Amefariki.']) {
    const kept = await ph(db, 'save', 'd1', { ref: '501', reasons: [1, 3, 7], comment });
    assert.equal(kept.row.comment, second.row.comment, 'a page from before the rule that sends an emptied, missing or old box removes nothing: ' + comment);
  }
  assert.equal(db._dump('writeoff_cases').length, 1);
  // a repeated tick is one tick, a number written as its digits is that number; anything else is a mistake of the caller and is REFUSED, never dropped in silence
  const odd = await ph(db, 'save', 'd1', { ref: '501', reasons: [3, 3, '7'], add: 123 });
  assert.deepEqual(odd.row.reasons, [3, 7]); assert.ok(odd.row.comment.startsWith(second.row.comment + '\n') && /: 123$/.test(odd.row.comment));
  for (const reasons of [[99], ['x'], [null], [2.5], [0], 'abc', { 1: 1 }])
    await assert.rejects(ph(db, 'save', 'd1', { ref: '501', reasons }), e => e.status === 400 && !findWords(e.message).length, JSON.stringify(reasons));
  assert.deepEqual(db._dump('writeoff_cases')[0].reasons, [3, 7], 'a refused save changed nothing');
});

test('PAPERS FROM THE PHONE: added, opened, taken off; a paper sent twice is ONE paper; five at most; a kind that is not allowed and a paper that is not what it says are refused in staff words', async () => {
  const db = await phoneDb();
  await assert.rejects(ph(db, 'add', 'd1', { ref: '501', name: 'a.jpg', mime: 'image/jpeg', data: 'data:image/jpeg;base64,' + JPEG }), e => e.status === 400 && /Save the card first/.test(e.message), 'no checklist, no paper');
  await ph(db, 'save', 'd1', { ref: '501', reasons: [3] });
  const a = await ph(db, 'add', 'd1', { ref: '501', id: PAPER_ID, name: 'cheti.jpg', mime: 'image/jpeg', data: 'data:image/jpeg;base64,' + JPEG });
  assert.equal(a.files.length, 1); assert.equal(a.files[0].id, PAPER_ID, 'the page names the paper'); assert.equal(a.files[0].uploaded_by, 'JUMA ISSA');
  assert.ok(!('data' in a.files[0]), 'the list of papers carries no contents');
  // the answer was lost and the handset sends it again: the same paper, saved once
  const again = await ph(db, 'add', 'd1', { ref: '501', id: PAPER_ID, name: 'cheti.jpg', mime: 'image/jpeg', data: 'data:image/jpeg;base64,' + JPEG });
  assert.equal(again.files.length, 1, 'a second send of the same paper is the same paper'); assert.equal(db._dump('writeoff_files').length, 1);
  // a paper with no id of its own gets one (the portal's page names none)
  const b = await ph(db, 'add', 'd1', { ref: '501', name: 'barua.pdf', mime: 'application/pdf', data: PDF });
  assert.equal(b.files.length, 2); assert.match(b.files[1].id, /^[0-9a-f-]{36}$/);
  const f = await ph(db, 'open', 'd1', { id: PAPER_ID });
  assert.equal(f.data, JPEG); assert.equal(f.mime, 'image/jpeg'); assert.equal(f.name, 'cheti.jpg');
  noWords({ ...f, data: undefined }, 'an opened paper');
  const msgs = [];
  const refused = async args => { try { await ph(db, 'add', 'd1', { ref: '501', ...args }); assert.fail('refused'); } catch (e) { if (e.code === 'ERR_ASSERTION') throw e; assert.equal(e.status, 400, e.message); msgs.push(e.message); } };
  await refused({ name: 'x.gif', mime: 'image/gif', data: JPEG });                                        // a kind that is not allowed
  await refused({ name: 'x.jpg', mime: 'image/jpeg', data: PDF });                                         // a PDF that says it is a photo
  await refused({ name: 'x.jpg', mime: 'image/jpeg', data: 'not base64 !!' });
  await refused({ name: 'big.jpg', mime: 'image/jpeg', data: Buffer.concat([Buffer.from(JPEG, 'base64'), Buffer.alloc(W.FILE_MAX_BYTES, 1)]).toString('base64') });
  const odd = await ph(db, 'add', 'd1', { ref: '501', id: 'not-a-uuid', name: 'y.pdf', mime: 'application/pdf', data: PDF });
  assert.equal(odd.files.length, 3, 'a name that is not a UUID is not trusted as an id: the paper gets one of its own');
  assert.ok(!odd.files.some(f => f.id === 'not-a-uuid'));
  for (let i = 0; i < 2; i++) await ph(db, 'add', 'd1', { ref: '501', name: 'p' + i + '.pdf', mime: 'application/pdf', data: PDF });
  assert.equal(db._dump('writeoff_files').length, W.FILE_MAX, 'five papers');
  await refused({ name: 'sita.pdf', mime: 'application/pdf', data: PDF });                                  // the sixth
  assert.ok(msgs.every(m => !findWords(m).length), 'every refusal is in the staff\'s words: ' + msgs.join(' | '));
  const left = await ph(db, 'remove', 'd1', { id: PAPER_ID });
  assert.equal(left.removed, PAPER_ID); assert.equal(left.files.length, W.FILE_MAX - 1);
  assert.equal(db._dump('writeoff_files').length, W.FILE_MAX - 1);
  noWords(left, 'a removal\'s answer');
});

test('THE SAME PAPER SENT TWICE AT ONCE IS ONE PAPER: the second send meets the first\'s id at the insert and is told it is saved (a unique violation is not a failure); another customer\'s id is a failure said in staff words', async () => {
  const db = await phoneDb();
  await ph(db, 'save', 'd1', { ref: '501', reasons: [3] });
  const real = db.from.bind(db);
  /* The insert of a paper whose id is already in the table answers with the database's unique violation. `landed` says whether the OTHER request's copy is really there (a concurrent send) or not (an id that is
     another customer's paper): the fake database enforces no keys, so the test plays the database's part. */
  const clash = landed => {
    db.from = t => {
      const q = real(t);
      if (t !== 'writeoff_files') return q;
      return new Proxy(q, { get(target, k) {
        if (k === 'insert') return rows => ({ then: (res, rej) => Promise.resolve(landed ? real('writeoff_files').insert(rows) : null)
          .then(() => ({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "writeoff_files_pkey"' } })).then(res, rej) });
        return typeof target[k] === 'function' ? target[k].bind(target) : target[k];
      } });
    };
  };
  clash(true);
  const second = await ph(db, 'add', 'd1', { ref: '501', id: PAPER_ID, name: 'a.jpg', mime: 'image/jpeg', data: JPEG });
  assert.equal(second.files.length, 1, 'told the paper is saved'); assert.equal(second.files[0].id, PAPER_ID);
  assert.equal(db._dump('writeoff_files').length, 1, 'once');
  // an id that is NOT this customer's paper is not "saved": the officer is told it did not work, in the staff's words, and nothing is claimed
  clash(false);
  await quiet(() => assert.rejects(ph(db, 'add', 'd1', { ref: '501', id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d', name: 'z.pdf', mime: 'application/pdf', data: PDF }),
    e => e.message === W.STAFF_FAIL && e.status === 500));
  assert.equal(db._dump('writeoff_files').length, 1);
  db.from = real;
});

test('A CONFIRMED CASE READS ON THE PHONE AS A LOCKED CHECKLIST: nothing can be changed, the words say to keep following the customer up, and nothing says why', async () => {
  const db = await phoneDb();
  await ph(db, 'save', 'd1', { ref: '501', reasons: [1], comment: 'Amefariki.' });
  const paper = (await ph(db, 'add', 'd1', { ref: '501', name: 'cheti.jpg', mime: 'image/jpeg', data: JPEG })).files[0];
  const row = db._dump('writeoff_cases')[0];
  row.confirmed_at = '2026-11-30T07:00:00Z'; row.confirmed_by = 'THE ADMIN'; row.confirmed_arrears = 30000; row.confirmed_note = 'Bodi imeidhinisha.';
  const c = await ph(db, 'case', 'd1', { ref: '501' });
  shapeOk(c);
  assert.equal(c.locked, true); assert.equal(c.canEdit, false); assert.equal(c.lockedNote, W.LOCKED_STAFF);
  assert.match(c.lockedNote, /endelea kumfuatilia mteja kama kawaida/);
  assert.ok(!JSON.stringify(c).includes('Bodi imeidhinisha') && !JSON.stringify(c).includes('THE ADMIN'), 'who confirmed and what they wrote are not on the phone');
  for (const [key, args] of [['save', { ref: '501', reasons: [] }], ['add', { ref: '501', name: 'b.pdf', mime: 'application/pdf', data: PDF }], ['remove', { id: paper.id }]])
    await assert.rejects(ph(db, key, 'd1', args), e => e.status === 400 && e.message === W.LOCKED_STAFF, key + ' is refused in the staff\'s own words');
  assert.deepEqual(db._dump('writeoff_cases')[0].reasons, [1]); assert.equal(db._dump('writeoff_files').length, 1);
  delete row.confirmed_at;
  assert.equal((await ph(db, 'case', 'd1', { ref: '501' })).locked, false, 'the confirmation taken back, the checklist is open again');
  // the paper can still be OPENED while the case is locked: reading is not changing
  assert.equal((await ph(db, 'open', 'd1', { id: paper.id })).data, JPEG);
});

test('WITHOUT THE MIGRATION (no table) THE PHONE IS TOLD IN NEUTRAL WORDS: nothing fails, no file is named', async () => {
  const db = await phoneDb({}, { missingTables: ['writeoff_cases', 'writeoff_files'] });
  const a = await ph(db, 'case', 'd1', { ref: '501' });
  shapeOk(a); assert.equal(a.on, false); assert.equal(a.note, W.NOTE_STAFF);
  assert.ok(!/RUN-ME|db\//.test(JSON.stringify(a)), 'a file to run is for the person who runs files');
  await assert.rejects(ph(db, 'save', 'd1', { ref: '501', reasons: [1] }), e => e.status === 400 && e.message === W.NOTE_STAFF);
});

test('A FAILURE THAT IS NOT OURS TO EXPLAIN IS SAID IN ONE NEUTRAL SENTENCE: the database\'s own words (a table, a constraint) never reach a phone', async () => {
  const db = await phoneDb();
  const real = db.from.bind(db);
  db.from = t => {
    if (t !== 'writeoff_cases') return real(t);
    const q = real(t);
    return new Proxy(q, { get(target, k) {
      if (k === 'upsert') return () => ({ then: (res, rej) => Promise.resolve({ data: null, error: { code: '23514', message: 'new row for relation "writeoff_cases" violates check constraint "writeoff_cases_reasons_check"' } }).then(res, rej) });
      return typeof target[k] === 'function' ? target[k].bind(target) : target[k];
    } });
  };
  await quiet(() => assert.rejects(ph(db, 'save', 'd1', { ref: '501', reasons: [1] }), e => e.status === 500 && e.message === W.STAFF_FAIL && !/writeoff|constraint|relation/i.test(e.message)));
});

/* ---------------------------------------------------------------------- the audit record */
test('THE THREE WRITES ARE ON THE AUDIT RECORD under the officer\'s name and the marker HOPE CALLS; the two reads are not; never the comment or a paper', async () => {
  const db = await phoneDb();
  await ph(db, 'case', 'd1', { ref: '501' });
  await ph(db, 'save', 'd1', { ref: '501', reasons: [1], comment: 'SIRI YA MTEJA: amefariki.' });
  const added = await ph(db, 'add', 'd1', { ref: '501', name: 'siri.jpg', mime: 'image/jpeg', data: JPEG });
  await ph(db, 'open', 'd1', { id: added.files[0].id });
  await ph(db, 'remove', 'd1', { id: added.files[0].id });
  await settle();
  const rows = db._dump('audit_log');
  assert.deepEqual(rows.map(r => r.action), ['extraSave', 'extraFileAdd', 'extraFileRemove'], 'exactly the three writes, in order');
  for (const r of rows) {
    assert.equal(r.actor_name, 'JUMA ISSA'); assert.equal(r.actor_code, X.EXTRA_PHONE_ACTOR); assert.equal(r.actor_code, 'HOPE CALLS'); assert.equal(r.actor_role, 'OFFICER'); assert.equal(r.ok, true);
  }
  assert.equal(rows[0].ref, '501'); assert.equal(rows[1].ref, '501');
  assert.ok(!JSON.stringify(rows).includes('SIRI YA MTEJA') && !JSON.stringify(rows).includes(JPEG.slice(0, 20)), 'neither the comment nor the paper is in the record');
  // a refused write is on the record too, as a failure, and the officer still gets the refusal
  await assert.rejects(ph(db, 'save', 'd1', { ref: '502', reasons: [1] }), e => e.status === 400);
  await settle();
  const fail = db._dump('audit_log').slice(-1)[0];
  assert.equal(fail.action, 'extraSave'); assert.equal(fail.ok, false); assert.ok(fail.error);
});

test('A BOOK WITH NO AUDIT TABLE STILL SAVES: the record can never fail a write', async () => {
  const db = await phoneDb({}, { missingTables: ['audit_log'] });
  const s = await ph(db, 'save', 'd1', { ref: '501', reasons: [2] });
  assert.equal(s.case, true); assert.deepEqual(s.row.reasons, [2]);
});

/* ---------------------------------------------------------------------- scope: an empty one reads nothing */
test('A SCOPE WITH NO TEAM IN IT READS NOTHING (the portal\'s narrowing takes an empty list for "every team"; a phone\'s must never)', async () => {
  const tripwire = new Proxy({}, { get(_t, k) { if (k === 'then') return undefined; throw new Error('the checklist read the database: ' + String(k)); } });
  for (const fn of X.EXTRA_PHONE_FNS)
    await assert.rejects(X.runExtraPhone(tripwire, { name: 'X', role: 'FIELD OFFICER', teams: [] }, fn, { ref: '501', id: PAPER_ID }, NOW), e => e.status === 400 && e.message === W.NOT_LISTED_STAFF, fn);
  // null is "every team" (an admin registered on the phone with no team), and reads
  const db = await phoneDb();
  const all = await X.runExtraPhone(db, { name: 'ADMIN P', role: 'ADMIN', teams: null }, 'extraCase', { ref: '601' }, NOW);
  assert.equal(all.candidate, true); assert.equal(all.row.team, 'MBAGALA');
  // an unknown function is refused before anything is read, whatever its name
  for (const fn of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'writeoffConfirm', 'writeoffSave', 'extraFileAdd2', '', null])
    await assert.rejects(X.runExtraPhone(tripwire, { name: 'X', role: 'FIELD OFFICER', teams: ['KONGOWE'] }, fn, {}, NOW), e => e.status === 400, String(fn));
});

test('THE AUDIT\'S OWN SIX CANNOT BE REACHED FROM THE PHONE: the call door has no confirm, no list, no direct-list answer', async () => {
  const db = await phoneDb();
  for (const fn of ['api_callWriteoffList', 'api_callWriteoffCase', 'api_callWriteoffConfirm', 'api_callExtraConfirm', 'writeoffConfirm', 'extraCase'])
    await assert.rejects(callApi(db, fn, ['dL', { ref: '501' }], NOW), e => e.status === 400 && /Unknown call API/.test(e.message), fn);
  const src = fs.readFileSync(new URL('../api/_lib/call-extra.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.ok(!/writeoffList|writeoffCase|writeoffSave|writeoffConfirm|writeoffUnconfirm|writeoffFile/.test(src), 'the module names none of the audit\'s functions');
});

/* ---------------------------------------------------------------------- what the call app's hot paths read */
test('NOTHING IS READ FOR THE CHECKLIST ON A LIST, A SYNC, THE BOOT, THE BELL, A CUSTOMER\'S HISTORY, THE SEARCH OR THE DAILY SUMMARY (CLAUDE.md section 1)', async () => {
  const db = await phoneDb({ writeoff_cases: [{ ref: '501', team: 'KONGOWE', reasons: [1] }], writeoff_files: [] });
  const touched = new Set();
  const from = db.from.bind(db);
  db.from = t => { touched.add(t); return from(t); };
  const calls = [
    ['api_callBoot', ['d1']], ['api_callList', ['d1', 'defaulters']], ['api_callList', ['d1', 'today']], ['api_callList', ['d1', 'tomorrow']], ['api_callList', ['d1', 'expdf']],
    ['api_callList', ['dC', 'defaulters']], ['api_callList', ['dL', 'defaulters']],
    ['api_callSync', ['d1', [{ ts: NOW - 60000, dur: 60, dir: 'out', num: '0714000501' }]]], ['api_callNotifications', ['d1']], ['api_callNotifSeen', ['d1']],
    ['api_callComments', ['d1', '501']], ['api_callFind', ['d1', 'MTEJA']], ['api_callDailySummary', ['d1']], ['api_callReport', ['dL']],
  ];
  for (const [fn, args] of calls) { try { await callApi(db, fn, args, NOW + 1000); } catch (e) { /* a fixture that cannot answer one of them is not the question: what it touched is */ } }
  assert.ok(touched.size > 8, 'the calls really read the book (' + [...touched].join(',') + ')');
  assert.ok(!touched.has('writeoff_cases') && !touched.has('writeoff_files'), 'no list, sync, boot, bell, history, search or summary reads the checklist\'s tables: ' + [...touched].join(','));
  // and the checklist's own request touches them (the control: the harness can see a read)
  touched.clear();
  await ph(db, 'case', 'd1', { ref: '501' });
  assert.ok(touched.has('writeoff_cases') && touched.has('call_users'), 'the one request an officer\'s tap makes does read them');
});

test('THE CHECKLIST\'S COST, COUNTED: one tap is the device lookup, the scope, and the staff function\'s own small reads, by key; a save adds the write and one more look', async () => {
  const db = await phoneDb();
  const log = [];
  const from = db.from.bind(db);
  db.from = t => { log.push(t); return from(t); };
  _clearWidgetCache();
  await ph(db, 'case', 'd1', { ref: '501' });
  const first = log.slice();
  log.length = 0;
  await ph(db, 'case', 'd1', { ref: '501' });                    // warm: the registry read is kept
  const warm = log.slice();
  assert.ok(first.length <= 5 && warm.length <= 5, 'a tap makes at most 5 trips (4 measured here: the device, the newest deck\'s date, the customer\'s deck row, the case; the registry of teams adds one to the first of a minute): ' + first.join(',') + ' / ' + warm.join(','));
  assert.deepEqual(warm.filter(t => t === 'call_users'), ['call_users'], 'ONE device lookup');
  assert.ok(warm.includes('writeoff_cases') && warm.includes('defaulter_snapshots'), 'and the staff function\'s own reads: ' + warm.join(','));
  log.length = 0;
  await ph(db, 'save', 'd1', { ref: '501', reasons: [1] });
  assert.ok(log.length <= 11, 'a save is bounded too (10 measured, one of them the audit record\'s own insert, which nothing waits for): ' + log.join(','));
});

/* ---------------------------------------------------------------------- the source */
test('THE CALL DOOR LOADS THE MODULE ONLY WHEN ONE OF THE FIVE IS CALLED: no static import of it or of the write-off module, the dynamic import is inside the wrapper, and each function runs its own', () => {
  const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\'"`])\/\/.*$/gm, '$1');
  const core = strip(fs.readFileSync(new URL('../api/_lib/call-core.js', import.meta.url), 'utf8'));
  assert.ok(!/(?:^|[\n;])\s*(?:import|export)\s+[^'"`;]*?['"][^'"]*(?:call-extra|writeoff)[^'"]*['"]/.test(core), 'call-core.js has no static import of the checklist or the write-off module');
  const wrap = core.slice(core.indexOf('function extraPhone_('), core.indexOf('const HANDLERS = {'));
  assert.match(wrap, /await import\('\.\/call-extra\.js'\)/, 'the module is loaded by a dynamic import inside the wrapper');
  assert.ok(wrap.indexOf('userByDeviceSoft') < wrap.indexOf('await import(') && wrap.indexOf('scopedUser') < wrap.indexOf('await import('), 'the device and the scope are settled BEFORE the module is loaded: a handset nobody registered loads nothing');
  assert.equal((core.match(/await import\('\.\/call-extra\.js'\)/g) || []).length, 1, 'one place');
  for (const [fn, name] of [['api_callExtraCase', 'extraCase'], ['api_callExtraSave', 'extraSave'], ['api_callExtraFileAdd', 'extraFileAdd'], ['api_callExtraFile', 'extraFile'], ['api_callExtraFileRemove', 'extraFileRemove']])
    assert.ok(new RegExp(fn + ': extraPhone_\\(\'' + name + '\'\\)').test(core), fn + ' runs ' + name);
  const mod = strip(fs.readFileSync(new URL('../api/_lib/call-extra.js', import.meta.url), 'utf8'));
  const imports = [...mod.matchAll(/(?:^|[\n;])\s*import\s+[^'"`;]*?['"]([^'"]+)['"]/g)].map(m => m[1]).sort();
  assert.deepEqual(imports, ['./audit.js', './writeoff.js'], 'the module imports the portal\'s write-off module and the audit record, and nothing else (no call-core: the door resolves the officer)');
});
