/* THE WRITE-OFF TAB, SERVER SIDE (handbook Part 175) --

     "I need a nav to list all defaulters who have their chronic date column more than last 18 months so that in the normal defaulter customer cards - people can choose/tick and
      add custom comments to - so as to collect report of writing off defaulters from there. Also one can add attachment. Options by checkbox (1-2 goes to direct writoff list
      report, the rest if a customer has 3+ tick checkbock goes to direct list report) ..."                                         -- the owner, 29 Nov 2026

   The rules (the line eighteen months back, the direct list, the papers) and the six functions behind the tab, through the real portal dispatch against the fake PostgREST. The
   page is held by test/writeoff-page.test.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { fakeDb } = await import('./fake-db.mjs');
const { portalApi } = await import('../api/_lib/portal-core.js');
const { EXTRA_TABS, ADMIN_TABS, USER_TABS } = await import('../api/_lib/auth.js');
const { AUDITED } = await import('../api/_lib/audit.js');
const { PAGE_KEY } = await import('../api/_lib/supabase.js');
const W = await import('../api/_lib/writeoff.js');

const NOW = Date.UTC(2026, 10, 29, 9, 0, 0);               // Sunday 29 Nov 2026, noon in East Africa: the line is 2025-05-29
const TODAY = '2026-11-29', LINE = '2025-05-29';
const ADMIN = { code: 'AD1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'writeoff'] };
const AUDITOR = { ...ADMIN, code: 'AU1', name: 'AN AUDITOR', role: 'AUDITOR', readOnly: true };
const GMO = { code: 'G1', name: 'JUMA G', role: 'GMO', teams: ['KONGOWE'], tabs: ['writeoff'] };
const NOTAB = { code: 'N1', name: 'NO TAB', role: 'GMO', teams: ['KONGOWE'], tabs: ['dashboard'] };
const api = (db, user, fn, args) => portalApi(db, user, fn, args, NOW);

/** A customer on a day's current deck. */
let seq = 0;
const D = (ref, team, chronic, over = {}) => ({ id: 'd' + (++seq), ref, full_name: 'CUSTOMER ' + ref, contact: '07' + ref.padStart(8, '0').slice(-8), guarantor_name: 'G ' + ref, guarantor_contact: '06' + ref.padStart(8, '0').slice(-8),
  team, branch: 'BR', zone: 'DAR CENTER', status: 'Chronic', ds: '3/12', dc: 4, days_elapsed: 400, arrears: 10000, balance: 50000, disb_date: '2024-01-05', expire_date: '2024-04-05',
  chronic_date: chronic, last_trans_date: '2024-02-01', snapshot_type: 'current', weekday: 'FRI', snapshot_date: TODAY, upload_batch: 'b-fri-' + TODAY, created_at: TODAY + 'T05:00:00Z', ...over });
const deckBook = () => [
  D('1001', 'KONGOWE', '2025-05-28', { arrears: 30000 }),                                        // a day over the line: old
  D('1002', 'KONGOWE', '2025-05-29'),                                                             // exactly eighteen months: NOT more
  D('1003', 'MBAGALA', '2024-01-10', { arrears: 90000, weekday: 'SAT', upload_batch: 'b-sat-' + TODAY }),   // old, filed under another weekday's deck
  D('1004', 'KONGOWE', null),                                                                      // no chronic date at all
  D('1005', 'KONGOWE', '2026-01-01'),                                                              // recent
  D('1006', 'KONGOWE', '2024-06-30', { arrears: 5000 }),                                         // old
  D('1006', 'KONGOWE', '2024-06-30', { arrears: 5000, weekday: 'SAT', upload_batch: 'b-sat-' + TODAY }),   // the same customer in a second weekday's deck: once
  D('1007', 'KONGOWE', '2024-01-01', { snapshot_type: 'initial', upload_batch: 'b-ini' }),         // an INITIAL file's row: never a candidate
  D('1008', 'KONGOWE', '2023-12-01', { snapshot_date: '2026-11-28', upload_batch: 'b-yesterday' }), // an older day's deck: the customer is gone from today's
  // a corrected same-day re-upload (a newer batch of the same weekday's deck) that DROPS 1009: the old batch's row must not survive
  D('1009', 'KONGOWE', '2024-02-02', { upload_batch: 'b-fri-old', created_at: TODAY + 'T03:00:00Z' }),
  D('1010', 'KONGOWE', '2024-03-03', { upload_batch: 'b-fri-' + TODAY }),
];
const book = (extra = {}) => ({
  teams: [{ team: 'KONGOWE', zone: 'DAR CENTER' }, { team: 'MBAGALA', zone: 'DAR CENTER' }], settings: [], access_codes: [], roles: [], audit_log: [], demand_notices: [],
  defaulter_snapshots: deckBook(), writeoff_cases: [], writeoff_files: [], ...extra,
});
const refsOf = out => out.rows.map(r => r.ref);

// A one-pixel JPEG, PNG and a tiny PDF: real magic bytes, a few dozen bytes each.
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]), Buffer.from('JFIF\0\x01\x01\0\0\x01\0\x01\0\0', 'latin1'), Buffer.alloc(40, 7)]).toString('base64');
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(60, 9)]).toString('base64');
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'latin1').toString('base64');

/* ---------------------------------------------------------------------- the rules */
test('THE LINE: eighteen calendar months back from today in East Africa; the day itself is not "more than"; a month that is shorter is cut to its last day', () => {
  assert.equal(W.cutoffKey(TODAY), LINE);
  assert.equal(W.addMonthsKey('2026-08-31', -6), '2026-02-28');
  assert.equal(W.addMonthsKey('2024-08-31', -6), '2024-02-29', 'a leap year');
  assert.equal(W.addMonthsKey('2026-01-15', -18), '2024-07-15', 'across a year');
  assert.equal(W.addMonthsKey('2026-12-31', 2), '2027-02-28');
  assert.equal(W.addMonthsKey('2026-03-31', -1), '2026-02-28');
  for (const junk of [null, undefined, '', 'x', '29/11/2026']) assert.equal(W.addMonthsKey(junk, -18), null);
  assert.equal(W.isOld('2025-05-28', LINE), true, 'a day before the line is more than eighteen months');
  assert.equal(W.isOld('2025-05-29', LINE), false, 'the line itself is exactly eighteen months');
  assert.equal(W.isOld('2025-05-30', LINE), false);
  assert.equal(W.isOld('2025-05-28T10:00:00', LINE), true, 'a timestamp is read by its day');
  for (const junk of [null, undefined, '', 'x', '2025-5-28', '28/05/2025', 0]) assert.equal(W.isOld(junk, LINE), false, 'not a date, never old: ' + junk);
  assert.equal(W.isOld('2020-01-01', null), false, 'no line, nothing is old');
  assert.equal(W.monthsSince('2025-05-28', TODAY), 18);
  assert.equal(W.monthsSince('2025-05-30', TODAY), 17, 'a day short of the month is not counted');
  assert.equal(W.monthsSince('2024-01-10', TODAY), 34);
  assert.equal(W.monthsSince('x', TODAY), null);
});

test('THE SEVEN REASONS are the owner\'s, in his order, each with its two languages', () => {
  assert.deepEqual(W.REASONS.map(r => r.n), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(W.REASONS.map(r => r.en), ['Death', 'Permanent disability', 'Demand notice', 'Debt collector', 'Court case', 'Bankruptcy', 'Disappeared']);
  assert.deepEqual(W.REASONS.slice(0, 2).map(r => r.sw), ['Kifo', 'Ulemavu wa kudumu']);
  assert.ok(W.REASONS.every(r => r.sw && r.en), 'both languages for each');
  assert.deepEqual(W.REASONS.map(r => r.sw), ['Kifo', 'Ulemavu wa kudumu', 'Notisi ya madai', 'Amepelekewa broker', 'Ana kesi mahakamani', 'Amefilisika', 'Hajulikani alipo'], 'the owner\'s own Swahili words (KIFO, ULEMAVU, AMEPELEKEWA BROKER, ANA KESI MAHAKAMANI, AMEFILISIKA, HAJULIKANI ALIPO; the third has none of his: the Legal tab\'s word)');
  assert.deepEqual([...W.RULE.direct], [1, 2]);
  assert.equal(W.RULE.ticks, 3);
});

test('THE DIRECT LIST\'S ONE RULE, over all 128 sets of ticks: reason 1 or 2 alone, or three reasons in all; and the reasons are read strictly', () => {
  for (let mask = 0; mask < 128; mask++) {
    const set = [1, 2, 3, 4, 5, 6, 7].filter((n, i) => mask & (1 << i));
    const want = set.includes(1) || set.includes(2) || set.length >= 3;                 // the owner's sentence, written again
    assert.equal(W.onDirectList(set), want, JSON.stringify(set));
  }
  assert.equal(W.onDirectList([3, 4]), false, 'two of "the rest" are not enough');
  assert.equal(W.onDirectList([3, 4, 5]), true, 'three of them are');
  assert.equal(W.onDirectList([2]), true, 'a disability alone');
  assert.equal(W.onDirectList([]), false);
  assert.equal(W.onDirectList(null), false);
  assert.deepEqual(W.cleanReasons([5, 3, 3, '1', ' 7 ']), [1, 3, 5, 7], 'in order, each once, numbers in text too');
  assert.deepEqual(W.cleanReasons('2, 4 6'), [2, 4, 6]);
  assert.deepEqual(W.cleanReasons(null), []);
  for (const junk of [[0], [8], [1.5], ['x'], [-1], [null], {}, 9, [[1]], ['1e1']]) assert.throws(() => W.cleanReasons(junk), e => e.status === 400, 'refused: ' + JSON.stringify(junk));
});

/* ---------------------------------------------------------------------- the list */
test('THE LIST is the latest current deck\'s customers whose chronic date is more than eighteen months old: once each, oldest chronic first, nobody else', async () => {
  const db = fakeDb(book());
  const out = await api(db, ADMIN, 'writeoffList', {});
  assert.equal(out.on, true);
  assert.equal(out.note, null);
  assert.equal(out.date, TODAY);
  assert.equal(out.today, TODAY);
  assert.equal(out.cutoff, LINE);
  assert.equal(out.months, 18);
  assert.deepEqual(refsOf(out), ['1003', '1010', '1006', '1001'], 'the four old ones, once each, oldest chronic date first (2024-01-10, 2024-03-03, 2024-06-30, 2025-05-28)');
  const r = Object.fromEntries(out.rows.map(x => [x.ref, x]));
  assert.equal(r['1001'].arrears, 30000);
  assert.equal(r['1001'].chronic_date, '2025-05-28');
  assert.equal(r['1001'].months, 18);
  assert.equal(r['1003'].months, 34);
  assert.equal(r['1003'].team, 'MBAGALA');
  assert.equal(r['1003'].guarantor_contact, '0600001003');
  assert.ok(out.rows.every(x => x.candidate === true && x.onFile === true && x.marked === false && x.direct === false && x.ticks === 0 && x.files === 0 && x.confirmed === false));
  for (const gone of ['1002', '1004', '1005', '1007', '1008', '1009']) assert.ok(!refsOf(out).includes(gone), gone + ' is not on the list');
  assert.deepEqual(out.reasons.map(x => x.n), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(out.rule, { direct: [1, 2], ticks: 3 });
  assert.equal(out.canEdit, true);
  assert.deepEqual(out.limits, { files: 5, bytes: 600 * 1024, comment: 4000 });
});

test('THE LIST IS SCOPED AT THE DATABASE: a GMO of KONGOWE is given KONGOWE\'s customers and nothing of MBAGALA\'s (not its REF, not its name)', async () => {
  const db = fakeDb(book());
  const out = await api(db, GMO, 'writeoffList', {});
  assert.deepEqual(refsOf(out), ['1010', '1006', '1001']);
  assert.ok(!JSON.stringify(out).includes('1003') && !JSON.stringify(out).includes('CUSTOMER 1003'), 'the other team\'s customer is nowhere in the answer');
  assert.equal(out.canEdit, true);
});

test('THE PAPERS\' NAMES ARE ASKED FOR WITHOUT THEIR CONTENTS: the list and the card select the names and sizes, and the contents are selected only when a paper is opened', async () => {
  const db = fakeDb(book({ writeoff_cases: [{ ref: '1001', team: 'KONGOWE', reasons: [1] }], writeoff_files: [{ id: '0b9d7a6e-0000-4000-8000-000000000001', ref: '1001', name: 'a.pdf', mime: 'application/pdf', bytes: 10, data: 'JVBERi0=' }] }));
  const seen = [];
  const real = db.from.bind(db);
  db.from = name => { const q = real(name); if (name === 'writeoff_files') { const sel = q.select.bind(q); q.select = c => { seen.push(c); return sel(c); }; } return q; };
  await api(db, ADMIN, 'writeoffList', {});
  await api(db, ADMIN, 'writeoffCase', { ref: '1001' });
  assert.equal(seen.length, 2);
  for (const c of seen) assert.ok(/\bname\b/.test(c) && !/\bdata\b/.test(c), 'the names, never the contents: ' + c);
  seen.length = 0;
  await api(db, ADMIN, 'writeoffFile', { id: '0b9d7a6e-0000-4000-8000-000000000001' });
  assert.ok(seen.some(c => /\bdata\b/.test(c)), 'a paper opened is read with its contents');
});

test('THE DECK IS ASKED FOR WHAT IT NEEDS: the latest current day, narrowed to the columns the list draws', async () => {
  const db = fakeDb(book());
  const seen = [];
  const real = db.from.bind(db);
  db.from = name => { const q = real(name); if (name === 'defaulter_snapshots') { const sel = q.select.bind(q); q.select = c => { seen.push(c); return sel(c); }; } return q; };
  await api(db, ADMIN, 'writeoffList', {});
  const cols = seen.filter(c => c !== 'snapshot_date');
  assert.ok(cols.length >= 1, 'one read of the day\'s rows');
  for (const c of cols) {
    assert.ok(/chronic_date/.test(c) && /\bref\b/.test(c) && /arrears/.test(c), 'it reads what it draws');
    assert.ok(!/\*/.test(c) && !/payment_exp|initial_inst|nearest_landmark|docket_no/.test(c), 'and not the whole row: ' + c);
  }
});

test('A CORRECTED RE-UPLOAD THAT DROPS A CUSTOMER DROPS THEM FROM THE LIST, and a customer who stands in two weekdays\' decks is one row', async () => {
  const db = fakeDb(book());
  const out = await api(db, ADMIN, 'writeoffList', {});
  assert.ok(!refsOf(out).includes('1009'), 'the old batch\'s row is superseded by the newer batch of the same weekday\'s deck');
  assert.equal(refsOf(out).filter(x => x === '1006').length, 1);
});

test('NO DECK AT ALL: an empty list, said as it is, nothing fails', async () => {
  const out = await api(fakeDb(book({ defaulter_snapshots: [] })), ADMIN, 'writeoffList', {});
  assert.deepEqual(out.rows, []);
  assert.equal(out.date, null);
  assert.equal(out.on, true);
});

test('THE CASES ARE LAID OVER THE LIST: the reasons, the direct flag, the comment, who and when, how many papers; a case whose customer has left the deck is still there, marked so', async () => {
  const db = fakeDb(book({
    writeoff_cases: [
      { ref: '1001', team: 'KONGOWE', full_name: 'CUSTOMER 1001', contact: '0700001001', arrears: 31000, balance: 1, chronic_date: '2025-05-28', reasons: [1], comment: 'Amefariki.', marked_by: 'JUMA G', marked_at: '2026-11-28T08:00:00Z', updated_by: 'JUMA G', updated_at: '2026-11-28T08:00:00Z' },
      { ref: '1010', team: 'KONGOWE', full_name: 'CUSTOMER 1010', arrears: 10000, chronic_date: '2024-03-03', reasons: [3, 4], comment: null, marked_by: 'ASHA', marked_at: '2026-11-28T09:00:00Z', updated_by: 'ASHA', updated_at: '2026-11-28T09:00:00Z' },
      { ref: '1006', team: 'KONGOWE', full_name: 'CUSTOMER 1006', arrears: 5000, chronic_date: '2024-06-30', reasons: [3, 5, 7], comment: 'x', marked_by: 'ASHA', marked_at: '2026-11-28T09:00:00Z', updated_by: 'ASHA', updated_at: '2026-11-28T09:00:00Z' },
      { ref: '9999', team: 'KONGOWE', full_name: 'LEFT THE FILE', contact: '0711', arrears: 7000, balance: 70000, chronic_date: '2023-01-01', reasons: [2], comment: 'Amelipa?', marked_by: 'ASHA', marked_at: '2026-11-20T09:00:00Z', updated_by: 'ASHA', updated_at: '2026-11-20T09:00:00Z' },
      { ref: '8888', team: 'MBAGALA', full_name: 'OTHER TEAM, GONE', arrears: 1, chronic_date: '2023-01-01', reasons: [1], comment: null },
    ],
    writeoff_files: [
      { id: 'f1', ref: '1001', name: 'cheti.jpg', mime: 'image/jpeg', bytes: 10, data: 'AAAA', uploaded_by: 'JUMA G', uploaded_at: '2026-11-28T08:05:00Z' },
      { id: 'f2', ref: '1001', name: 'barua.pdf', mime: 'application/pdf', bytes: 10, data: 'BBBB', uploaded_by: 'JUMA G', uploaded_at: '2026-11-28T08:06:00Z' },
    ],
  }));
  const out = await api(db, GMO, 'writeoffList', {});
  const r = Object.fromEntries(out.rows.map(x => [x.ref, x]));
  assert.deepEqual(Object.keys(r).sort(), ['1001', '1006', '1010', '9999'], 'the other team\'s gone customer is not shown to this GMO');
  assert.deepEqual(r['1001'].reasons, [1]);
  assert.equal(r['1001'].direct, true, 'a death alone is on the direct list');
  assert.equal(r['1001'].comment, 'Amefariki.');
  assert.equal(r['1001'].files, 2);
  assert.equal(r['1001'].marked_by, 'JUMA G');
  assert.equal(r['1001'].arrears, 30000, 'the deck\'s figure (fresh) wins over the case\'s snapshot while the customer is on the file');
  assert.equal(r['1010'].direct, false, 'two of "the rest" are not on the direct list');
  assert.equal(r['1010'].ticks, 2);
  assert.equal(r['1006'].direct, true, 'three reasons are');
  assert.ok(!('data' in r['1001']) && !JSON.stringify(out).includes('AAAA'), 'a paper\'s contents never travel with the list');
  assert.equal(r['9999'].onFile, false);
  assert.equal(r['9999'].candidate, false);
  assert.equal(r['9999'].arrears, 7000, 'the snapshot the case kept');
  assert.equal(r['9999'].full_name, 'LEFT THE FILE');
  assert.equal(r['9999'].direct, true);
  assert.equal(r['9999'].months, 46);
  const all = await api(db, ADMIN, 'writeoffList', {});
  assert.ok(all.rows.find(x => x.ref === '8888' && x.onFile === false), 'the admin sees every team\'s');
});

test('WITHOUT THE MIGRATION the list still draws from the deck, says which file to run, and nothing fails', async () => {
  const db = fakeDb(book(), { missingTables: ['writeoff_cases', 'writeoff_files'] });
  const out = await api(db, ADMIN, 'writeoffList', {});
  assert.equal(out.on, false);
  assert.match(out.note, /RUN-ME-094/);
  assert.deepEqual(refsOf(out), ['1003', '1010', '1006', '1001']);
  await assert.rejects(api(db, ADMIN, 'writeoffSave', { ref: '1001', reasons: [1] }), e => e.status === 400 && /RUN-ME-094/.test(e.message), 'ticking says the same');
  const card = await api(db, ADMIN, 'writeoffCase', { ref: '1001' });
  assert.equal(card.on, false);
  assert.match(card.note, /RUN-ME-094/);
});

test('THE DEMAND-NOTICE MARK rides on the list: a customer whose REF has a notice wears the d (reason 3\'s own evidence), the others do not', async () => {
  const db = fakeDb(book({ demand_notices: [{ id: 'n1', ref: '1001', team: 'KONGOWE', full_name: 'C', notice_date: '2026-01-01' }] }));
  const out = await api(db, ADMIN, 'writeoffList', {});
  assert.deepEqual(Object.fromEntries(out.rows.map(x => [x.ref, x.dn === 1])), { '1003': false, '1010': false, '1006': false, '1001': true });
});

/* ---------------------------------------------------------------------- the card */
test('THE CARD: a candidate says so with their figures; a customer not yet eighteen months says why not; one who is not on the deck says that', async () => {
  const db = fakeDb(book());
  const c1 = await api(db, ADMIN, 'writeoffCase', { ref: '1001' });
  assert.equal(c1.candidate, true);
  assert.equal(c1.onFile, true);
  assert.equal(c1.case, false);
  assert.equal(c1.row.arrears, 30000);
  assert.deepEqual(c1.files, []);
  const c2 = await api(db, ADMIN, 'writeoffCase', { ref: '1002' });
  assert.equal(c2.candidate, false, 'exactly eighteen months');
  assert.equal(c2.onFile, true);
  const c3 = await api(db, ADMIN, 'writeoffCase', { ref: '4242' });
  assert.equal(c3.onFile, false);
  assert.equal(c3.candidate, false);
  const c4 = await api(db, GMO, 'writeoffCase', { ref: '1003' });
  assert.equal(c4.onFile, false, 'a customer of another team is not on the file for a GMO of KONGOWE');
  assert.equal(c4.candidate, false);
  assert.ok(!JSON.stringify(c4).includes('CUSTOMER 1003'));
  for (const junk of ['', '   ', null, undefined, 'x'.repeat(41)]) await assert.rejects(api(db, ADMIN, 'writeoffCase', { ref: junk }), e => e.status === 400);
});

/* ---------------------------------------------------------------------- ticking */
test('TICK, COMMENT, SAVE: a new case keeps the customer\'s figures and who marked it; a second save changes the ticks, adds to the comment and keeps who marked it first', async () => {
  const db = fakeDb(book());
  const a = await api(db, GMO, 'writeoffSave', { ref: '1001', reasons: [3, 5], comment: '  Ana kesi, hukumu bado.  ' });
  assert.equal(a.case, true);
  assert.deepEqual(a.row.reasons, [3, 5]);
  assert.equal(a.row.direct, false);
  assert.equal(a.row.comment, 'Ana kesi, hukumu bado.');
  assert.equal(a.row.marked_by, 'JUMA G');
  const stored = db._dump('writeoff_cases');
  assert.equal(stored.length, 1);
  assert.deepEqual({ ref: stored[0].ref, team: stored[0].team, full_name: stored[0].full_name, arrears: stored[0].arrears, balance: stored[0].balance, chronic_date: stored[0].chronic_date }, { ref: '1001', team: 'KONGOWE', full_name: 'CUSTOMER 1001', arrears: 30000, balance: 50000, chronic_date: '2025-05-28' });
  assert.equal(stored[0].marked_at, new Date(NOW).toISOString());
  const b = await portalApi(db, { ...ADMIN, name: 'THE ADMIN' }, 'writeoffSave', { ref: '1001', reasons: [3, 5, 6], comment: '' }, NOW + 3600000);
  assert.equal(b.row.direct, true, 'three reasons');
  assert.equal(b.row.comment, 'Ana kesi, hukumu bado.', 'an emptied box removes nothing');
  assert.equal(b.row.marked_by, 'JUMA G', 'who marked it first is kept');
  assert.equal(b.row.updated_by, 'THE ADMIN');
  assert.equal(db._dump('writeoff_cases').length, 1, 'one case for one customer');
  assert.equal(db._dump('writeoff_cases')[0].marked_at, new Date(NOW).toISOString());
  assert.equal(db._dump('writeoff_cases')[0].updated_at, new Date(NOW + 3600000).toISOString());
  const c = await api(db, ADMIN, 'writeoffSave', { ref: '1001', reasons: [], comment: 'Hakuna sababu tena.' });
  assert.deepEqual(c.row.reasons, [], 'every tick may be taken off');
  assert.equal(c.row.direct, false);
  assert.match(c.row.comment, /^Ana kesi, hukumu bado\.\n\d{4}-\d\d-\d\d [^\n]+: Hakuna sababu tena\.$/, 'the new words go after the old, under who and when');
  const list = await api(db, ADMIN, 'writeoffList', {});
  assert.equal(list.rows.find(x => x.ref === '1001').marked, true);
  assert.equal(list.rows.find(x => x.ref === '1001').ticks, 0);
});

test('TICKING IS REFUSED where it should be: a customer not eighteen months over, one not on the file, one of another team, a bad reason, a long comment, no customer', async () => {
  const db = fakeDb(book());
  const refuse = async (args, re, user = ADMIN) => { await assert.rejects(api(db, user, 'writeoffSave', args), e => e.status === 400 && re.test(e.message), JSON.stringify(args).slice(0, 80)); };
  await refuse({ ref: '1002', reasons: [1] }, /18/);
  await refuse({ ref: '1005', reasons: [1] }, /18/);
  await refuse({ ref: '1004', reasons: [1] }, /18/, ADMIN);
  await refuse({ ref: '4242', reasons: [1] }, /not on the current defaulters file/);
  await refuse({ ref: '1003', reasons: [1] }, /not on the current defaulters file/, GMO);
  await refuse({ ref: '1001', reasons: [9] }, /1 hadi 7/);
  await refuse({ ref: '1001', reasons: ['x'] }, /1 hadi 7/);
  await refuse({ ref: '1001', reasons: [1], comment: 'a'.repeat(4001) }, /too long/);
  await refuse({ ref: '', reasons: [1] }, /REF/);
  assert.deepEqual(db._dump('writeoff_cases'), [], 'nothing was written by any of them');
  assert.equal((await api(db, ADMIN, 'writeoffSave', { ref: '1001', reasons: [1], comment: 'a'.repeat(4000) })).row.comment.length, 4000, 'exactly 4,000 is allowed');
  const ctl = await api(db, ADMIN, 'writeoffSave', { ref: '1006', reasons: [2], comment: 'a\u0000b\u0007c\r\nd' });
  assert.equal(ctl.row.comment, 'abc\nd', 'control characters are taken out, line ends are made plain');
});

test('A CASE THAT EXISTS CAN BE EDITED AFTER THE CUSTOMER HAS LEFT THE DECK, and keeps the snapshot it had; a stranger\'s customer cannot be edited by a GMO of another team', async () => {
  const db = fakeDb(book({ writeoff_cases: [
    { ref: '9999', team: 'KONGOWE', full_name: 'LEFT THE FILE', arrears: 7000, chronic_date: '2023-01-01', reasons: [2], comment: 'Amelipa?', marked_by: 'ASHA', marked_at: '2026-11-20T09:00:00Z' },
    { ref: '8888', team: 'MBAGALA', full_name: 'OTHER', arrears: 1, chronic_date: '2023-01-01', reasons: [1], comment: null },
  ] }));
  const out = await api(db, GMO, 'writeoffSave', { ref: '9999', reasons: [2, 7], comment: 'Amelipa, tumethibitisha.' });
  assert.deepEqual(out.row.reasons, [2, 7]);
  const c = db._dump('writeoff_cases').find(x => x.ref === '9999');
  assert.equal(c.full_name, 'LEFT THE FILE');
  assert.equal(c.arrears, 7000);
  assert.equal(c.marked_by, 'ASHA');
  await assert.rejects(api(db, GMO, 'writeoffSave', { ref: '8888', reasons: [1, 2] }), e => e.status === 400, 'a case of MBAGALA is not the KONGOWE GMO\'s to change');
  assert.deepEqual(db._dump('writeoff_cases').find(x => x.ref === '8888').reasons, [1], 'untouched');
});

test('A CONFIRMED WRITE-OFF IS NOT CHANGED BY A TICK, A PAPER ADDED OR A PAPER TAKEN OFF until the confirmation is removed', async () => {
  const db = fakeDb(book({ writeoff_cases: [{ ref: '1001', team: 'KONGOWE', reasons: [1], marked_by: 'ASHA', confirmed_at: '2026-11-28T10:00:00Z', confirmed_by: 'THE ADMIN', confirmed_arrears: 30000 }],
    writeoff_files: [{ id: '0b9d7a6e-0000-4000-8000-000000000001', ref: '1001', name: 'a.pdf', mime: 'application/pdf', bytes: 10, data: 'JVBERi0=' }] }));
  await assert.rejects(api(db, ADMIN, 'writeoffSave', { ref: '1001', reasons: [] }), e => e.status === 400 && /confirmed/.test(e.message));
  await assert.rejects(api(db, ADMIN, 'writeoffFileAdd', { ref: '1001', name: 'b.pdf', mime: 'application/pdf', data: PDF }), e => e.status === 400 && /confirmed/.test(e.message));
  await assert.rejects(api(db, ADMIN, 'writeoffFileRemove', { id: '0b9d7a6e-0000-4000-8000-000000000001' }), e => e.status === 400 && /confirmed/.test(e.message));
  assert.deepEqual(db._dump('writeoff_cases')[0].reasons, [1]);
  assert.equal(db._dump('writeoff_files').length, 1);
  const list = await api(db, ADMIN, 'writeoffList', {});
  assert.equal(list.rows.find(x => x.ref === '1001').confirmed, true);
  assert.equal(list.rows.find(x => x.ref === '1001').confirmed_arrears, 30000);
});

/* ---------------------------------------------------------------------- papers */
let clock = 0;                                                  // each paper is added a second after the one before, so that "in the order they were added" is a fact the test can read
const addFile = (db, over = {}, user = GMO) => portalApi(db, user, 'writeoffFileAdd', { ref: '1001', name: 'cheti.jpg', mime: 'image/jpeg', data: 'data:image/jpeg;base64,' + JPEG, ...over }, NOW + (++clock) * 1000);

test('A PAPER: a photo or a PDF is stored as text with its size and who added it; the case must be saved first; the list says how many', async () => {
  const db = fakeDb(book());
  await assert.rejects(addFile(db), e => e.status === 400 && /Save the card first/.test(e.message), 'no case, no paper');
  await api(db, GMO, 'writeoffSave', { ref: '1001', reasons: [1] });
  const a = await addFile(db);
  assert.equal(a.files.length, 1);
  assert.deepEqual(Object.keys(a.files[0]).sort(), ['bytes', 'id', 'mime', 'name', 'uploaded_at', 'uploaded_by'], 'the names and sizes, never the contents');
  assert.equal(a.files[0].name, 'cheti.jpg');
  assert.equal(a.files[0].bytes, Buffer.from(JPEG, 'base64').length);
  assert.equal(a.files[0].uploaded_by, 'JUMA G');
  assert.match(a.files[0].id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/, 'a UUID the server made');
  const b = await addFile(db, { name: 'hukumu.png', mime: 'image/png', data: PNG });
  // a base64 text with spare bits in its last character (a different string for the same bytes) is stored as the bytes' own encoding
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const odd = PNG.slice(0, -2) + ABC[ABC.indexOf(PNG[PNG.length - 2]) ^ 1] + '=';       // the last character carries two spare bits: flip the lowest
  assert.ok(odd !== PNG && PNG.endsWith('=') && Buffer.from(odd, 'base64').equals(Buffer.from(PNG, 'base64')), 'the fixture: another text for the same bytes');
  await addFile(db, { name: 'odd.png', mime: 'image/png', data: odd });
  assert.equal(db._dump('writeoff_files').find(f => f.name === 'odd.png').data, PNG, 'the stored text is the canonical encoding, whatever spare bits were sent');
  await api(db, GMO, 'writeoffFileRemove', { id: db._dump('writeoff_files').find(f => f.name === 'odd.png').id });
  const c = await addFile(db, { name: 'barua.pdf', mime: 'application/pdf', data: PDF });
  assert.deepEqual(c.files.map(f => f.name), ['cheti.jpg', 'hukumu.png', 'barua.pdf']);
  assert.equal(b.files.length, 2);
  const stored = db._dump('writeoff_files');
  assert.equal(stored.length, 3);
  assert.equal(stored[0].data, JPEG, 'bare base64 is what is kept (the data URL\'s head is taken off)');
  const list = await api(db, GMO, 'writeoffList', {});
  assert.equal(list.rows.find(x => x.ref === '1001').files, 3);
  const card = await api(db, GMO, 'writeoffCase', { ref: '1001' });
  assert.deepEqual(card.files.map(f => f.name), ['cheti.jpg', 'hukumu.png', 'barua.pdf']);
  assert.ok(!JSON.stringify(card).includes(JPEG), 'the card carries names, not contents');
});

test('A PAPER THAT IS NOT WHAT IT SAYS IS REFUSED: another kind, the wrong bytes, too big, too small, not base64, a name that lies, a sixth paper', async () => {
  const db = fakeDb(book());
  await api(db, GMO, 'writeoffSave', { ref: '1001', reasons: [1] });
  const refuse = async (over, re) => { await assert.rejects(addFile(db, over), e => e.status === 400 && re.test(e.message), JSON.stringify(over).slice(0, 70)); };
  await refuse({ mime: 'image/gif', data: JPEG }, /not allowed/);
  await refuse({ mime: 'application/x-msdownload', data: PDF }, /not allowed/);
  await refuse({ mime: 'image/jpeg', data: 'data:image/png;base64,' + JPEG }, /does not match/);
  await refuse({ mime: 'image/jpeg', data: PNG }, /not a valid photo/);
  await refuse({ mime: 'application/pdf', data: JPEG }, /not a valid PDF/);
  await refuse({ mime: 'image/jpeg', data: 'AAAA' }, /not a valid photo/);
  await refuse({ mime: 'image/jpeg', data: '' }, /could not be read/);
  await refuse({ mime: 'image/jpeg', data: 'not base64 at all!!' }, /could not be read/);
  await refuse({ mime: 'image/jpeg', data: JPEG.slice(0, -1) }, /could not be read/);
  const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(W.FILE_MAX_BYTES, 1)]).toString('base64');
  await refuse({ mime: 'image/jpeg', data: big }, /too big/);
  const ok = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(W.FILE_MAX_BYTES - 3, 1)]).toString('base64');
  assert.equal((await addFile(db, { data: ok })).files[0].bytes, W.FILE_MAX_BYTES, 'exactly the limit is allowed');
  for (let i = 0; i < 4; i++) await addFile(db);
  await refuse({}, /At most 5/);
  assert.equal(db._dump('writeoff_files').length, 5);
});

test('A PAPER\'S NAME is made safe: no folders, no markup, no control characters, never empty', async () => {
  const db = fakeDb(book());
  await api(db, GMO, 'writeoffSave', { ref: '1001', reasons: [1] });
  const names = [];
  for (const n of ['C:\\Users\\x\\cheti.jpg', '../../etc/passwd.jpg', '<img src=x onerror=alert(1)>.jpg', 'a\u0000b\nc.jpg', '', '   ', 'x'.repeat(300) + '.jpg']) {
    const made = (await addFile(db, { name: n })).files.pop();
    names.push(made.name);
    await api(db, GMO, 'writeoffFileRemove', { id: made.id });              // five papers at most for a case: take each off again
  }
  assert.equal(names[0], 'cheti.jpg');
  assert.equal(names[1], 'passwd.jpg');
  assert.ok(!/[<>"']/.test(names[2]));
  assert.ok(!/[\u0000-\u001f]/.test(names[3]));
  assert.equal(names[4], 'hati.jpg');
  assert.equal(names[5], 'hati.jpg');
  assert.equal(names[6].length, 120);
});

test('OPEN AND TAKE OFF A PAPER: the contents come back only for the person\'s own teams; a paper of another team is refused; removal says what is left', async () => {
  const db = fakeDb(book());
  await api(db, ADMIN, 'writeoffSave', { ref: '1001', reasons: [1] });
  await api(db, ADMIN, 'writeoffSave', { ref: '1003', reasons: [2] });
  const mine = (await addFile(db, {}, ADMIN)).files[0];
  const theirs = (await addFile(db, { ref: '1003', name: 'ya-mbagala.pdf', mime: 'application/pdf', data: PDF }, ADMIN)).files[0];
  const f = await api(db, GMO, 'writeoffFile', { id: mine.id });
  assert.equal(f.name, 'cheti.jpg');
  assert.equal(f.mime, 'image/jpeg');
  assert.equal(f.data, JPEG);
  assert.equal(f.bytes, Buffer.from(JPEG, 'base64').length);
  await assert.rejects(api(db, GMO, 'writeoffFile', { id: theirs.id }), e => e.status === 403, 'a KONGOWE GMO cannot open MBAGALA\'s paper');
  await assert.rejects(api(db, GMO, 'writeoffFileRemove', { id: theirs.id }), e => e.status === 403);
  assert.equal(db._dump('writeoff_files').length, 2, 'and nothing was removed');
  for (const junk of ['', 'nope', '123', null]) await assert.rejects(api(db, GMO, 'writeoffFile', { id: junk }), e => e.status === 400 && /No file chosen/.test(e.message), 'a bad id is told so, before the database is asked: ' + junk);
  await assert.rejects(api(db, GMO, 'writeoffFile', { id: '00000000-0000-4000-8000-000000000000' }), e => e.status === 400 && /not there/.test(e.message));
  const left = await api(db, GMO, 'writeoffFileRemove', { id: mine.id });
  assert.deepEqual(left.files, []);
  assert.equal(left.removed, mine.id);
  assert.equal(db._dump('writeoff_files').length, 1);
});

/* ---------------------------------------------------------------------- who may, and what is on the record */
test('THE TAB IS THE GATE: a role without it is refused every one of the six; the admin and a role ticked for it are not', async () => {
  const db = fakeDb(book());
  for (const [fn, args] of [['writeoffList', {}], ['writeoffCase', { ref: '1001' }], ['writeoffSave', { ref: '1001', reasons: [1] }], ['writeoffFileAdd', { ref: '1001', name: 'a', mime: 'application/pdf', data: PDF }],
    ['writeoffFile', { id: '00000000-0000-4000-8000-000000000000' }], ['writeoffFileRemove', { id: '00000000-0000-4000-8000-000000000000' }]])
    await assert.rejects(api(db, NOTAB, fn, args), e => e.status === 403, fn + ' is refused without the tab');
  assert.equal((await api(db, GMO, 'writeoffList', {})).on, true);
  assert.equal((await api(db, { ...ADMIN, tabs: [] }, 'writeoffList', {})).on, true, 'an ADMIN role passes every tab, as it does everywhere');
});

test('A VIEW-ONLY CODE READS AND NEVER WRITES: the three writes are refused at the one door, the three reads answer', async () => {
  const db = fakeDb(book());
  assert.equal((await api(db, AUDITOR, 'writeoffList', {})).canEdit, false, 'the page is told, so it draws no boxes');
  assert.equal((await api(db, AUDITOR, 'writeoffCase', { ref: '1001' })).canEdit, false);
  for (const [fn, args] of [['writeoffSave', { ref: '1001', reasons: [1] }], ['writeoffFileAdd', { ref: '1001', name: 'a', mime: 'application/pdf', data: PDF }], ['writeoffFileRemove', { id: '00000000-0000-4000-8000-000000000000' }]])
    await assert.rejects(api(db, AUDITOR, fn, args), e => e.status === 403 && /view-only|kuangalia tu/i.test(e.message), fn);
  assert.deepEqual(db._dump('writeoff_cases'), []);
});

test('EVERY WRITE IS ON THE RECORD (who, which customer, never the comment or the paper), and reading is not', async () => {
  const db = fakeDb(book());
  await api(db, GMO, 'writeoffSave', { ref: '1001', reasons: [1, 2], comment: 'SIRI YA MTEJA' });
  const f = (await addFile(db, {}, GMO)).files[0];
  await api(db, GMO, 'writeoffFileRemove', { id: f.id });
  await api(db, GMO, 'writeoffList', {});
  await api(db, GMO, 'writeoffCase', { ref: '1001' });
  await assert.rejects(api(db, GMO, 'writeoffSave', { ref: '1002', reasons: [1] }));
  await new Promise(r => setTimeout(r, 20));
  const log = db._dump('audit_log');
  assert.deepEqual(log.filter(r => r.ok).map(r => r.action), ['writeoffSave', 'writeoffFileAdd', 'writeoffFileRemove']);
  assert.ok(log.some(r => r.action === 'writeoffSave' && !r.ok), 'the refused attempt is recorded too');
  assert.ok(log.every(r => r.actor_name === 'JUMA G' && r.ref === '1001' || r.ref === '1002' || r.ref == null));
  assert.ok(!JSON.stringify(log).includes('SIRI YA MTEJA') && !JSON.stringify(log).includes(JPEG), 'neither what was written nor a paper is in the audit log');
});

/* ---------------------------------------------------------------------- wiring and cost */
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
test('THE TAB IS NAMED IN THE ONE PLACE A NEW TAB IS NAMED, gated by itself, the three writes audited, the page key set', () => {
  assert.ok(EXTRA_TABS.includes('writeoff') && ADMIN_TABS.includes('writeoff') && !USER_TABS.includes('writeoff'), 'an admin from the start, a role when ticked');
  const core = strip(rd('api/_lib/portal-core.js'));
  assert.match(core, /writeoffList: \['writeoff'\], writeoffCase: \['writeoff'\], writeoffSave: \['writeoff'\], writeoffFileAdd: \['writeoff'\], writeoffFile: \['writeoff'\], writeoffFileRemove: \['writeoff'\]/);
  assert.match(core, /writeoffList, writeoffCase, writeoffSave, writeoffFileAdd, writeoffFile, writeoffFileRemove,/);
  assert.match(core, /writeoffList: *\(o, m\) => \(\{ \.\.\.o, rows: m\(o\.rows\) \}\)/, 'and marked with the demand-notice d');
  for (const fn of ['writeoffSave', 'writeoffFileAdd', 'writeoffFileRemove']) assert.ok(AUDITED.has(fn), fn + ' is audited');
  for (const fn of ['writeoffList', 'writeoffCase', 'writeoffFile']) assert.ok(!AUDITED.has(fn), fn + ' is a read');
  for (const fn of ['extraSave', 'extraFileAdd', 'extraFileRemove']) assert.ok(AUDITED.has(fn), fn + ' (the staff\'s write) is audited too: a view-only code is refused at the one door');
  for (const fn of ['extraCase', 'extraFile']) assert.ok(!AUDITED.has(fn), fn + ' is a read');
  assert.equal(PAGE_KEY.writeoff_cases, 'ref', 'a paged read of the cases is ordered by the REF, the table has no id');
});

test('NOTHING OF THIS IS ON THE UPLOAD OR THE CALL APP, and the module is loaded only when one of its functions is called', () => {
  for (const f of ['api/upload.js', 'api/call.js', 'api/_lib/call-core.js', 'api/_lib/notify.js']) assert.ok(!/writeoff/i.test(strip(rd(f))), f + ' knows nothing of the write-off tab');
  const core = strip(rd('api/_lib/portal-core.js'));
  assert.ok(!/from '\.\/writeoff\.js'/.test(core), 'no static import: api/upload.js imports portal-core.js and must not pay for this module');
  assert.equal((core.match(/import\('\.\/writeoff\.js'\)/g) || []).length, 14, 'fourteen lazy imports, one for each function (the six of part 1, the admin\'s two and the staff\'s five of Part 177, and hopeAdminUploadLetter\'s own reuse of decodePaper, Part 219)');
});

test('WHAT THE TAB COSTS THE DATABASE: the list is one read of the day, one of the cases and one of the papers\' names for every sixty; a card is three; no deck is read twice', async () => {
  const count = async (db, fn, args, user = ADMIN) => {
    const seen = {};
    const real = db.from.bind(db);
    db.from = name => { seen[name] = (seen[name] || 0) + 1; return real(name); };
    await api(db, user, fn, args);
    db.from = real;
    return seen;
  };
  const cases = Array.from({ length: 130 }, (_, i) => ({ ref: 'C' + i, team: 'KONGOWE', reasons: [1], marked_by: 'X' }));
  const dbList = fakeDb(book({ writeoff_cases: cases }));
  const seen = await count(dbList, 'writeoffList', {});
  assert.equal(seen.defaulter_snapshots, 2, 'the latest day, then the day\'s rows (one page): ' + JSON.stringify(seen));
  assert.equal(seen.writeoff_cases, 1, 'the cases in one read');
  assert.equal(seen.writeoff_files, 3, 'the papers\' names, sixty refs to a read: 130 cases are three reads');
  const noCases = fakeDb(book());
  const s2 = await count(noCases, 'writeoffList', {});
  assert.ok(!s2.writeoff_files, 'no case, no look for papers: ' + JSON.stringify(s2));
  const card = await count(fakeDb(book({ writeoff_cases: [{ ref: '1001', team: 'KONGOWE', reasons: [1] }] })), 'writeoffCase', { ref: '1001' });
  assert.equal(card.defaulter_snapshots, 2);
  assert.equal(card.writeoff_cases, 1);
  assert.equal(card.writeoff_files, 1);
  const cold = await count(fakeDb(book()), 'writeoffCase', { ref: '1001' });
  assert.ok(!cold.writeoff_files, 'a customer with no case has no papers to ask for');
});

test('THE DEFAULTER CARD GETS THE WRITE-OFF SECTION ONLY FROM THE PAGE, FOR A HOLDER OF THE TAB: the server answers it for the customer asked and never lists anybody else', async () => {
  const db = fakeDb(book({ writeoff_cases: [{ ref: '1001', team: 'KONGOWE', reasons: [3], comment: 'c' }, { ref: '1010', team: 'KONGOWE', reasons: [4] }] }));
  const card = await api(db, GMO, 'writeoffCase', { ref: '1001' });
  assert.equal(card.row.ref, '1001');
  assert.deepEqual(card.row.reasons, [3]);
  assert.ok(!JSON.stringify(card).includes('1010'), 'another customer\'s case is not in this card');
});
