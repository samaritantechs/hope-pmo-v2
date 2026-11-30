/* THE ADMIN'S CONFIRMATION OF A WRITE-OFF (handbook Part 176) --

     "Already written off customer's arreas shouldn't count to total arreas of a team like a team has 100m total def of 40 customers and 3 have 2m, so total arrea of the team should count 98m"
                                                                                                                                                  -- the owner, 29 Nov 2026

   What a person ticks on the Write-off tab is a proposal; the admin confirms it (api/_lib/writeoff.js: writeoffConfirm, writeoffUnconfirm), and from then on what the customer owes on each
   day's current deck is left out of the team's totals (api/_lib/adjustments.js, db/RUN-ME-095; test/writeoff-totals.test.mjs holds the folds). This file holds the two functions through the real
   portal dispatch against the fake PostgREST: who may, what is required of the case, what is written, what is locked, what the tab says it is leaving out, and what it says when the database function
   is not there. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const { fakeDb } = await import('./fake-db.mjs');
const { SNAPSHOT_TOTALS_RPC, WRITEOFF_CELLS_RPC, UPLOAD_STATUS_RPC, EXPDF_RECOVERY_RPC } = await import('./snapshot-totals-rpc.mjs');
const { portalApi } = await import('../api/_lib/portal-core.js');
const { AUDITED } = await import('../api/_lib/audit.js');
const A = await import('../api/_lib/adjustments.js');

const DAY = '2026-11-27', NOW = Date.parse(DAY + 'T09:00:00Z');            // Friday noon in East Africa; the line is 2025-05-27
const ADMIN = { code: 'AD1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'writeoff'] };
const AUDITOR = { ...ADMIN, code: 'AU1', name: 'AN AUDITOR', role: 'AUDITOR', readOnly: true };
const GMO = { code: 'G1', name: 'JUMA G', role: 'GMO', teams: ['KONGOWE'], tabs: ['writeoff'] };
const api = (db, user, fn, args, now = NOW) => portalApi(db, user, fn, args, now);
const RPCS = { ...SNAPSHOT_TOTALS_RPC, ...WRITEOFF_CELLS_RPC };

let seq = 0;
const D = (ref, team, chronic, arrears, over = {}) => ({ id: 'd' + (++seq), ref, full_name: 'CUSTOMER ' + ref, contact: '0712' + ref.padStart(6, '0').slice(-6), team, status: 'Chronic', ds: '3/12', dc: 4,
  arrears, balance: arrears * 3, chronic_date: chronic, snapshot_type: 'current', weekday: 'FRI', snapshot_date: DAY, upload_batch: 'b-fri', created_at: DAY + 'T17:00:00Z', ...over });
const deck = () => [
  D('W1', 'KONGOWE', '2024-01-10', 1000000), D('W2', 'KONGOWE', '2024-02-10', 600000), D('W3', 'MBAGALA', '2024-03-10', 400000), D('N1', 'KONGOWE', '2026-01-01', 50000),
  D('Z0', 'KONGOWE', '2024-05-05', 0), D('X1', 'KONGOWE', '2024-06-06', 2700000),
];
const case_ = (ref, team, reasons, extra = {}) => ({ ref, team, full_name: 'OLD NAME ' + ref, contact: '0700', arrears: 1, balance: 1, chronic_date: '2024-01-01', reasons, comment: null, marked_by: 'ASHA', marked_at: '2026-11-20T08:00:00Z', ...extra });
const book = (cases, extra = {}) => ({
  teams: [{ team: 'KONGOWE', zone: 'DAR CENTER' }, { team: 'MBAGALA', zone: 'DAR CENTER' }], settings: [], access_codes: [], roles: [], audit_log: [], demand_notices: [], pmo_adjustments: [],
  defaulter_snapshots: deck(), writeoff_cases: cases, writeoff_files: [], ...extra,
});
const proposed = () => [case_('W1', 'KONGOWE', [1]), case_('W2', 'KONGOWE', [3]), case_('W3', 'MBAGALA', [1, 2, 3]), case_('N1', 'KONGOWE', [1]), case_('Z0', 'KONGOWE', [1])];
const caseOf = (db, ref) => db._dump('writeoff_cases').find(c => c.ref === ref);

/* ---------------------------------------------------------------------- confirming */
test('THE ADMIN CONFIRMS A CASE ON THE DIRECT LIST: who, when, what the customer owed then, the note; the customer\'s own figures are brought up to the deck\'s', async () => {
  const db = fakeDb(book(proposed()), { rpc: RPCS });
  const out = await api(db, ADMIN, 'writeoffConfirm', { ref: 'W1', note: 'Bodi imeidhinisha 27/11.' });
  const c = caseOf(db, 'W1');
  assert.equal(c.confirmed_by, 'THE ADMIN');
  assert.equal(c.confirmed_at, new Date(NOW).toISOString());
  assert.equal(c.confirmed_arrears, 1000000);
  assert.equal(c.confirmed_note, 'Bodi imeidhinisha 27/11.');
  assert.equal(c.full_name, 'CUSTOMER W1', 'the name, team and figures are the deck\'s as they stand now');
  assert.equal(c.arrears, 1000000); assert.equal(c.balance, 3000000); assert.equal(c.chronic_date, '2024-01-10');
  assert.deepEqual(c.reasons, [1], 'the ticks are exactly what they were');
  assert.equal(out.row.confirmed, true); assert.equal(out.row.confirmed_arrears, 1000000); assert.equal(out.row.confirmed_by, 'THE ADMIN');
  assert.equal(out.row.paidSince, 0, 'nothing paid since the moment it was confirmed');
  assert.equal(out.canConfirm, true, 'the card is told the person may take it back');
  assert.equal(caseOf(db, 'W2').confirmed_at, undefined, 'another case is untouched');
});

test('WHAT THE CASE MUST BE: it exists, it is on the direct list, the customer is on the current file, over the line, and owes something; and it is not confirmed already', async () => {
  const db = fakeDb(book(proposed()), { rpc: RPCS });
  const refuse = async (ref, re, what, args = {}) => { await assert.rejects(api(db, ADMIN, 'writeoffConfirm', { ref, ...args }), e => e.status === 400 && re.test(e.message), what); };
  await refuse('NOBODY', /hana kesi|no case/i, 'a customer with no case');
  await refuse('W2', /orodha ya moja kwa moja|direct write-off list/i, 'reason 3 alone is not on the direct list');
  await refuse('N1', /miezi 18|18 months/i, 'a customer who is not more than eighteen months past their chronic date');
  await refuse('Z0', /hana deni|owes nothing/i, 'a customer who owes nothing');
  await refuse('W1', /ref|REF|chosen|haijachaguliwa/i, 'no REF', { ref: '' });
  await refuse('W1', /marefu|too long/i, 'a note over a thousand characters', { note: 'x'.repeat(1001) });
  assert.equal((await api(db, ADMIN, 'writeoffConfirm', { ref: 'W1', note: 'x'.repeat(1000) })).row.confirmed, true, 'a note of exactly a thousand is fine');
  await refuse('W1', /tayari|already/i, 'one already confirmed');
  const gone = fakeDb(book([case_('GONE', 'KONGOWE', [1])]), { rpc: RPCS });
  await assert.rejects(api(gone, ADMIN, 'writeoffConfirm', { ref: 'GONE' }), e => e.status === 400 && /hayuko kwenye faili|not on the current/i.test(e.message), 'a customer who has left the file has nothing to leave out');
  const none = fakeDb(book(proposed()), { rpc: RPCS, missingTables: ['writeoff_cases', 'writeoff_files'] });
  await assert.rejects(api(none, ADMIN, 'writeoffConfirm', { ref: 'W1' }), e => e.status === 400 && /RUN-ME-094/.test(e.message), 'a book without RUN-ME-094 says which file');
});

test('THE NOTE IS TEXT: control characters are taken out, the blanks at its ends too, and every line end is one kind', async () => {
  const db = fakeDb(book(proposed()), { rpc: RPCS });
  await api(db, ADMIN, 'writeoffConfirm', { ref: 'W1', note: '  Bodi\u0000 ime\u0007idhinisha\r\nleo\u007f  ' });
  assert.equal(caseOf(db, 'W1').confirmed_note, 'Bodi imeidhinisha\nleo');
  await api(db, ADMIN, 'writeoffConfirm', { ref: 'W3', note: '   ' });
  assert.equal(caseOf(db, 'W3').confirmed_note, null, 'a note of blanks is no note');
});

test('A CONFIRMATION IS SEEN BY THE DASHBOARD AT ONCE, ON THIS SERVER: the remembered answer is dropped, so the admin\'s own next dashboard is right (and again when it is taken back)', async () => {
  const db = fakeDb(book(proposed()), { rpc: { ...RPCS, ...UPLOAD_STATUS_RPC, ...EXPDF_RECOVERY_RPC } });
  // the dashboard reads a day only when both its decks are in: the morning's, too (what each customer owed that morning)
  for (const [ref, team, arrears] of [['W1', 'KONGOWE', 1200000], ['W2', 'KONGOWE', 700000], ['W3', 'MBAGALA', 500000], ['X1', 'KONGOWE', 2700000], ['N1', 'KONGOWE', 50000]])
    db._dump('defaulter_snapshots').push(D(ref, team, '2024-01-10', arrears, { snapshot_type: 'initial', upload_batch: 'b-ini', created_at: DAY + 'T05:00:00Z' }));
  const d0 = await api(db, ADMIN, 'dashboardFull', {});
  assert.equal(d0.cards.curArrears, 4750000);
  assert.equal((await api(db, ADMIN, 'dashboardFull', {})).cards.curArrears, 4750000, 'a second ask is the remembered answer');
  await api(db, ADMIN, 'writeoffConfirm', { ref: 'W1' });
  const d1 = await api(db, ADMIN, 'dashboardFull', {});
  assert.equal(d1.cards.curArrears, 3750000, 'the very next dashboard reads without the confirmed customer: nothing waits for the answer to expire');
  assert.deepEqual(d1.cards.writtenOff, { arrears: 1000000, customers: 1 });
  await api(db, ADMIN, 'writeoffUnconfirm', { ref: 'W1' });
  const d2 = await api(db, ADMIN, 'dashboardFull', {});
  assert.equal(d2.cards.curArrears, 4750000, 'and with it again as soon as it is taken back');
  assert.equal(d2.cards.writtenOff, undefined);
});

test('AN ADMIN WHO HOLDS ONLY SOME TEAMS can neither see nor confirm the case of a team that is not theirs: the case is not there for them', async () => {
  const db = fakeDb(book(proposed()), { rpc: RPCS });
  const scoped = { ...ADMIN, code: 'AD2', name: 'ONE TEAM ADMIN', teams: ['MBAGALA'] };
  await assert.rejects(api(db, scoped, 'writeoffConfirm', { ref: 'W1' }), e => e.status === 400 && /hana kesi|no case/i.test(e.message), 'KONGOWE\'s case is not theirs: it is not even found');
  assert.equal(caseOf(db, 'W1').confirmed_at, undefined);
  assert.equal((await api(db, scoped, 'writeoffConfirm', { ref: 'W3' })).row.confirmed, true, 'their own team\'s is');
  await assert.rejects(api(db, scoped, 'writeoffUnconfirm', { ref: 'W1' }), e => e.status === 400);
});

test('WHAT HAS BEEN PAID SINCE IS NEVER BELOW NOTHING: a customer who owes MORE on a later file than when confirmed has paid nothing since, not a negative sum', async () => {
  const db = fakeDb(book(proposed()), { rpc: RPCS });
  await api(db, ADMIN, 'writeoffConfirm', { ref: 'W1' });
  const tomorrow = '2026-11-28';
  db._dump('defaulter_snapshots').push(D('W1', 'KONGOWE', '2024-01-10', 1200000, { snapshot_date: tomorrow, weekday: 'SAT', upload_batch: 'b-sat', created_at: tomorrow + 'T17:00:00Z' }));
  const next = await api(db, ADMIN, 'writeoffList', {}, Date.parse(tomorrow + 'T09:00:00Z'));
  const w1 = next.rows.find(r => r.ref === 'W1');
  assert.equal(w1.arrears, 1200000); assert.equal(w1.confirmed_arrears, 1000000);
  assert.equal(w1.paidSince, 0);
});

test('WHAT IS LEFT OUT IS THE NEWEST DECK\'S, not the days before added to it: the same customer on two days is counted once, at the latest day', async () => {
  const db = fakeDb(book(proposed()), { rpc: RPCS });
  db._dump('defaulter_snapshots').push(D('W1', 'KONGOWE', '2024-01-10', 1100000, { snapshot_date: '2026-11-26', weekday: 'THU', upload_batch: 'b-thu', created_at: '2026-11-26T17:00:00Z' }));
  await api(db, ADMIN, 'writeoffConfirm', { ref: 'W1' });
  const list = await api(db, ADMIN, 'writeoffList', {});
  assert.equal(list.leftOut.date, DAY);
  assert.equal(list.leftOut.arrears, 1000000, 'Friday\'s 1,000,000, not Thursday\'s 1,100,000 added to it');
  assert.equal(list.leftOut.customers, 1);
  assert.deepEqual(list.leftOut.teams, [{ team: 'KONGOWE', arrears: 1000000, customers: 1 }]);
});

test('ONLY THE ADMIN: a role that holds the tab but not Settings is refused, and so is a view-only code; nothing is written', async () => {
  const db = fakeDb(book(proposed()), { rpc: RPCS });
  for (const fn of ['writeoffConfirm', 'writeoffUnconfirm']) {
    await assert.rejects(api(db, GMO, fn, { ref: 'W1' }), e => e.status === 403, fn + ': a holder of the tab alone');
    await assert.rejects(api(db, AUDITOR, fn, { ref: 'W1' }), e => e.status === 403 && /view-only|kuangalia tu/i.test(e.message), fn + ': a view-only code');
  }
  assert.equal(caseOf(db, 'W1').confirmed_at, undefined);
  assert.ok(AUDITED.has ? AUDITED.has('writeoffConfirm') && AUDITED.has('writeoffUnconfirm') : AUDITED.includes('writeoffConfirm') && AUDITED.includes('writeoffUnconfirm'), 'both are on the record, so the read-only wall stops them at the door');
});

test('A CONFIRMED CASE IS LOCKED: the ticks and the papers stay as they were until the confirmation is taken back, and then they can be changed again', async () => {
  const db = fakeDb(book(proposed()), { rpc: RPCS });
  await api(db, ADMIN, 'writeoffConfirm', { ref: 'W1' });
  await assert.rejects(api(db, ADMIN, 'writeoffSave', { ref: 'W1', reasons: [2] }), e => e.status === 400 && /confirmed|kumeshathibitishwa/i.test(e.message));
  assert.deepEqual(caseOf(db, 'W1').reasons, [1]);
  const out = await api(db, ADMIN, 'writeoffUnconfirm', { ref: 'W1' });
  const c = caseOf(db, 'W1');
  assert.equal(c.confirmed_at, null); assert.equal(c.confirmed_by, null); assert.equal(c.confirmed_arrears, null); assert.equal(c.confirmed_note, null);
  assert.equal(out.row.confirmed, false);
  assert.deepEqual(c.reasons, [1], 'the ticks are not touched by taking the confirmation back');
  assert.equal((await api(db, ADMIN, 'writeoffSave', { ref: 'W1', reasons: [1, 2] })).row.reasons.length, 2, 'it can be ticked again');
  await assert.rejects(api(db, ADMIN, 'writeoffUnconfirm', { ref: 'W1' }), e => e.status === 400 && /hakuna uthibitisho|no confirmation/i.test(e.message), 'nothing to take back');
});

test('BOTH ARE ON THE RECORD, with the customer and not the note', async () => {
  const db = fakeDb(book(proposed()), { rpc: RPCS });
  await api(db, ADMIN, 'writeoffConfirm', { ref: 'W1', note: 'SIRI YA BODI' });
  await api(db, ADMIN, 'writeoffUnconfirm', { ref: 'W1' });
  await assert.rejects(api(db, ADMIN, 'writeoffConfirm', { ref: 'W2' }));
  await new Promise(r => setTimeout(r, 20));
  const log = db._dump('audit_log');
  assert.deepEqual(log.filter(r => r.ok).map(r => r.action), ['writeoffConfirm', 'writeoffUnconfirm']);
  assert.ok(log.some(r => r.action === 'writeoffConfirm' && !r.ok && r.ref === 'W2'), 'the refusal is recorded too');
  assert.ok(log.every(r => r.actor_name === 'THE ADMIN'));
  assert.ok(!JSON.stringify(log).includes('SIRI YA BODI'), 'the note is not in the audit log');
});

/* ---------------------------------------------------------------------- what it does to the totals */
test('CONFIRMING TAKES THE CUSTOMER OUT OF THE TEAM\'S TOTALS AT ONCE, ON THIS SERVER, and taking it back puts them in again', async () => {
  const db = fakeDb(book(proposed()), { rpc: RPCS });
  assert.equal(await A.adjReceived_(db, ADMIN, { from: '2026-11-23', to: DAY }).then(x => x.woCells.length), 0, 'nothing confirmed: nothing left out (and the memory holds that answer)');
  await api(db, ADMIN, 'writeoffConfirm', { ref: 'W1' });
  const after = await A.adjReceived_(db, ADMIN, { from: '2026-11-23', to: DAY });
  assert.deepEqual(after.woCells, [{ team: 'KONGOWE', date: DAY, amount: 1000000, n: 1 }], 'the admin\'s own next read is right: the memory was dropped');
  await api(db, ADMIN, 'writeoffConfirm', { ref: 'W3' });
  assert.deepEqual((await A.adjReceived_(db, ADMIN, { from: '2026-11-23', to: DAY })).woCells.map(c => [c.team, c.amount, c.n]).sort(), [['KONGOWE', 1000000, 1], ['MBAGALA', 400000, 1]]);
  await api(db, ADMIN, 'writeoffUnconfirm', { ref: 'W1' });
  assert.deepEqual((await A.adjReceived_(db, ADMIN, { from: '2026-11-23', to: DAY })).woCells.map(c => c.team), ['MBAGALA']);
});

test('THE LIST SAYS WHAT IS BEING LEFT OUT, from the very reader the dashboard asks, for the teams the person holds; and what has been paid since', async () => {
  const cases = [...proposed()];
  const db = fakeDb(book(cases), { rpc: RPCS });
  assert.equal((await api(db, ADMIN, 'writeoffList', {})).leftOut, null, 'nothing confirmed, nothing said');
  await api(db, ADMIN, 'writeoffConfirm', { ref: 'W1' }); await api(db, ADMIN, 'writeoffConfirm', { ref: 'W3' });
  const list = await api(db, ADMIN, 'writeoffList', {});
  assert.equal(list.leftOut.on, true);
  assert.equal(list.leftOut.arrears, 1400000); assert.equal(list.leftOut.customers, 2);
  assert.deepEqual(list.leftOut.teams.map(t => [t.team, t.arrears, t.customers]), [['KONGOWE', 1000000, 1], ['MBAGALA', 400000, 1]]);
  assert.equal(list.leftOut.date, DAY);
  const mine = await api(db, GMO, 'writeoffList', {});
  assert.deepEqual(mine.leftOut.teams.map(t => t.team), ['KONGOWE'], 'a GMO is told of their own teams only');
  assert.equal(mine.leftOut.arrears, 1000000);
  // the customer pays 400,000 on the next evening's file; another leaves the file
  const tomorrow = '2026-11-28';
  db._dump('defaulter_snapshots').push(D('W1', 'KONGOWE', '2024-01-10', 600000, { snapshot_date: tomorrow, weekday: 'SAT', upload_batch: 'b-sat', created_at: tomorrow + 'T17:00:00Z' }));
  const next = await api(db, ADMIN, 'writeoffList', {}, Date.parse(tomorrow + 'T09:00:00Z'));
  const w1 = next.rows.find(r => r.ref === 'W1'), w3 = next.rows.find(r => r.ref === 'W3');
  assert.equal(w1.confirmed_arrears, 1000000); assert.equal(w1.arrears, 600000); assert.equal(w1.paidSince, 400000, 'what it was confirmed at less what the latest deck says');
  assert.equal(w1.leftFile, false);
  assert.equal(w3.onFile, false); assert.equal(w3.leftFile, true, 'a customer who is not on the latest file is said to have left it');
  assert.equal(w3.paidSince, null, 'and no payment is made up for them');
});

test('WITHOUT RUN-ME-095 the confirmation is saved and the tab says plainly that nothing leaves a total yet, naming the file', async () => {
  const db = fakeDb(book(proposed()), { rpc: { ...SNAPSHOT_TOTALS_RPC } });
  await api(db, ADMIN, 'writeoffConfirm', { ref: 'W1' });
  assert.ok(caseOf(db, 'W1').confirmed_at, 'saved');
  const list = await api(db, ADMIN, 'writeoffList', {});
  assert.equal(list.leftOut.on, false);
  assert.match(list.leftOut.note, /RUN-ME-095/); assert.equal(list.leftOut.file, 'db/RUN-ME-095');
  assert.match(list.leftOut.note, /db\/RUN-ME-095-write-off-left-out-of-totals\.sql/, 'the whole file name, so it can be found');
});

test('A CARD IS TOLD WHETHER THE PERSON MAY TAKE A CONFIRMATION BACK (Settings), and a view-only code never is', async () => {
  const db = fakeDb(book(proposed()), { rpc: RPCS });
  assert.equal((await api(db, ADMIN, 'writeoffCase', { ref: 'W1' })).canConfirm, true);
  assert.equal((await api(db, GMO, 'writeoffCase', { ref: 'W1' })).canConfirm, false);
  assert.equal((await api(db, AUDITOR, 'writeoffCase', { ref: 'W1' })).canConfirm, false);
});

/* ---------------------------------------------------------------------- wiring */
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
test('THE TWO ARE GATED BY SETTINGS AT THE DOOR AND CHECKED AGAIN INSIDE, and the call app and the upload never meet them', () => {
  const core = strip(rd('api/_lib/portal-core.js'));
  assert.match(core, /writeoffConfirm: \['settings'\], writeoffUnconfirm: \['settings'\]/);
  assert.match(core, /async function writeoffConfirm\(db, user, a, nowMs\) \{ requireAdmin\(user\);/);
  assert.match(core, /async function writeoffUnconfirm\(db, user, a, nowMs\) \{ requireAdmin\(user\);/);
  assert.ok(!/from '\.\/writeoff\.js'/.test(core), 'still no static import: api/upload.js imports portal-core.js');
  for (const f of ['api/upload.js', 'api/call.js', 'api/_lib/call-core.js', 'api/_lib/notify.js']) assert.ok(!/writeoff/i.test(strip(rd(f))), f + ' knows nothing of the write-off tab');
});

/* ======================================================================================================================================================================
   THE SECOND READER'S FINDINGS ON THE FIRST BUILD (handbook Part 176, addendum 1): what the card says before RUN-ME-095 is run (A5, c-int-1), a failure that is not a missing file
   (A6), the newest deck (F9, c-int-5), and two admins at once (c-int-3).
   ====================================================================================================================================================================== */
test('THE CARD TELLS THE TRUTH WITHOUT RUN-ME-095: the answer to a confirmation, and the card of a candidate the admin has not confirmed yet, say the totals cannot take it, naming the file (finding A5)', async () => {
  const none = fakeDb(book(proposed()), { rpc: { ...SNAPSHOT_TOTALS_RPC } });                        // 094 run, 095 not
  const before = await api(none, ADMIN, 'writeoffCase', { ref: 'W1' });
  assert.equal(before.leftOut.on, false, 'BEFORE the first confirmation the admin is told, so the dialog can say so');
  assert.equal(before.leftOut.why, 'missing'); assert.match(before.leftOut.note, /RUN-ME-095/);
  const out = await api(none, ADMIN, 'writeoffConfirm', { ref: 'W1', note: '' });
  assert.equal(out.row.confirmed, true, 'the confirmation is saved');
  assert.equal(out.leftOut.on, false, 'and the answer says nothing has left any total');
  assert.equal(out.leftOut.why, 'missing'); assert.match(out.leftOut.note, /db\/RUN-ME-095/);
  const ok = fakeDb(book(proposed()), { rpc: RPCS });
  const done = await api(ok, ADMIN, 'writeoffConfirm', { ref: 'W1', note: '' });
  assert.equal(done.leftOut.on, true, 'with the file run it says the totals took it'); assert.equal(done.leftOut.customers, 1); assert.equal(done.leftOut.arrears, 1000000);
  const plain = await api(ok, GMO, 'writeoffCase', { ref: 'W2' });
  assert.equal(plain.leftOut, null, 'a person who may not confirm, looking at a case nobody confirmed, is told nothing about the totals');
});

test('A FUNCTION THAT IS THERE AND DID NOT ANSWER IS NOT A MISSING FILE: the tab says look again, not run the file (finding A6: "I ran it still getting run db/RUN-ME-032")', async () => {
  const failing = fakeDb(book(proposed()), { rpc: { ...SNAPSHOT_TOTALS_RPC, writeoff_cells: () => { throw Object.assign(new Error('canceling statement due to statement timeout'), { code: '57014' }); } } });
  await api(failing, ADMIN, 'writeoffConfirm', { ref: 'W1', note: '' });
  const list = await api(failing, ADMIN, 'writeoffList', {});
  assert.equal(list.leftOut.on, false); assert.equal(list.leftOut.why, 'failed');
  assert.ok(!/db\/RUN-ME-095/.test(list.leftOut.note), 'it does not tell the owner to run a file they ran: ' + list.leftOut.note);
  assert.match(list.leftOut.note, /did not answer|haikujibu/);
});

test('WHAT IS LEFT OUT IS THE NEWEST DECK\'S, said by the function, and nought when the confirmed customers have left the newest deck: the tab and the dashboard say the same (findings F9, c-int-5)', async () => {
  const db = fakeDb(book(proposed()), { rpc: RPCS });
  await api(db, ADMIN, 'writeoffConfirm', { ref: 'W1', note: '' }, NOW);
  // and then Saturday's deck comes in, and it names nobody who was confirmed
  await db.from('defaulter_snapshots').insert([D('X1', 'KONGOWE', '2024-06-06', 2700000, { snapshot_date: '2026-11-28', weekday: 'SAT', upload_batch: 'b-sat', created_at: '2026-11-28T17:00:00Z' })]);
  const sat = Date.parse('2026-11-28T09:00:00Z');
  const list = await api(db, ADMIN, 'writeoffList', {}, sat);
  assert.equal(list.leftOut.on, true);
  assert.equal(list.leftOut.date, '2026-11-28', 'the newest deck is Saturday\'s');
  assert.equal(list.leftOut.customers, 0); assert.equal(list.leftOut.arrears, 0);
  const fri = await api(db, ADMIN, 'writeoffList', {}, NOW);
  assert.equal(fri.leftOut.date, DAY); assert.equal(fri.leftOut.customers, 1); assert.equal(fri.leftOut.arrears, 1000000);
});

test('TWO ADMINS CONFIRMING TOGETHER: the first stands, the second is told somebody else has just confirmed it, and nobody\'s name or note is overwritten (finding c-int-3)', async () => {
  const db = fakeDb(book(proposed()), { rpc: RPCS });
  const TWO = { ...ADMIN, code: 'AD2', name: 'ADMIN TWO' };
  const results = await Promise.allSettled([api(db, ADMIN, 'writeoffConfirm', { ref: 'W1', note: 'from one' }), api(db, TWO, 'writeoffConfirm', { ref: 'W1', note: 'from two' })]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1, 'exactly one succeeds');
  const lost = results.find(r => r.status === 'rejected');
  assert.ok(lost && lost.reason.status === 400 && /mwingine|somebody else|already confirmed|tayari|imethibitishwa/i.test(lost.reason.message), 'and the other is told: ' + (lost && lost.reason.message));
  const c = caseOf(db, 'W1');
  assert.ok(['THE ADMIN', 'ADMIN TWO'].includes(c.confirmed_by));
  assert.equal(c.confirmed_note, c.confirmed_by === 'THE ADMIN' ? 'from one' : 'from two', 'who and the note are of the same person');
});
