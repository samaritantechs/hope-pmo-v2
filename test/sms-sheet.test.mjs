/* THE SMS SHEET THE OWNER SENDS TO CUSTOMERS (handbook Part 197; the server side is smsBuild_ in api/_lib/portal-core.js, the page side
   public/upload.html).

     "The excel I send to customers is always like
        Contact No | Contact Person | Arreas | Balance | Role | Staff | Staff no
        (one row of that sheet followed: a customer's number and name | 281,000 | 281,000 | Credit | the officer's first name |
         the officer's number -- left out here, because this repository is public and they are real people)
      Where at staff column
       - Put credit officer if the customer is a defaulter DS 1-6 [Not yet paid the 6th installment]
       - Put legal officer number for those with demand notice.
       - The rest of defaulters (def, expired and chronic) to recovery officer
       - The remaining expected today and the other days of the week who are not defalters (those in today put collection
         officer and the rest of the week put earl;y collection officer)
      So update (Pakua faili la sms full active portifolio) at uploads page to always give such / that excel sheet please."
        -- the owner, 2 Dec 2026
     and the next day, 3 Dec: "Add ref no column After customer name in SMS files." (handbook Part 199: Ref No is the third column and
     everything from Arreas on moved one letter to the right)

   Through the real portal door (portalApi) over the fake book, and the page's own functions RUN out of public/upload.html. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { fakeDb } from './fake-db.mjs';
import { UPLOAD_STATUS_RPC, SNAPSHOT_TOTALS_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const P = await import('../api/_lib/portal-core.js');
const { portalApi, SMS_HEADERS, SMS_BUCKET_CHAINS, SMS_ROLE_WORD, smsBucketFor, smsFirstName, smsStaffFor } = P;
const { pnorm } = await import('../api/_lib/call-core.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = fs.readFileSync(path.join(ROOT, 'public/upload.html'), 'utf8');
const CORE = fs.readFileSync(path.join(ROOT, 'api/_lib/portal-core.js'), 'utf8');

const NOW = Date.parse('2026-07-22T09:00:00Z');            // Wednesday noon, East Africa time
const TODAY = '2026-07-22', MON = '2026-07-20', TUE = '2026-07-21', THU = '2026-07-23', FRI = '2026-07-24', LASTFRI = '2026-07-17';
const ADMIN = { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] };
const dbOf = t => fakeDb(t, { rpc: { ...SNAPSHOT_TOTALS_RPC, ...UPLOAD_STATUS_RPC } });

/* A defaulter on today's current deck, and a customer on an expected sheet. */
const D = (ref, team, o = {}) => ({
  ref, full_name: 'CUSTOMER ' + ref, contact: '7140' + String(ref).padStart(5, '0'), team, status: 'Defaulter',
  arrears: 281000, balance: 281000, ds: '3-6', dc: 3, days_elapsed: 45, disb_date: '2026-03-03',
  initial_inst: 100000, other_inst: 40000, t_payment: 180000,
  snapshot_type: 'current', weekday: 'WED', snapshot_date: TODAY, upload_batch: 'bcur', created_at: TODAY + 'T04:00:00Z', ...o,
});
const E = (ref, team, date, o = {}) => ({
  ref, full_name: 'PAYER ' + ref, contact: '7120' + String(ref).padStart(5, '0'), team, payment_expected: 40000, arrears: 0, balance: 320000,
  todays_status: 'UNPAID', due_summary: '8/12', nc: 0, snapshot_type: 'today', snapshot_date: date, upload_batch: 'b' + date, created_at: date + 'T04:00:00Z', ...o,
});
function tables(over = {}) {
  return {
    teams: [
      /* KONGOWE names everybody and holds everybody's number (nine digits, as saveTeam stores them). Its legal and collection officers
         are named on their ACCESS CODES, as they are on the live book; the numbers are the team's own cells. */
      { team: 'KONGOWE', opm: null, gmo: 'GMO ONE', manager: 'BOSS', bike: null,
        credit: 'AMANI JOHN', credit_no: '677000111', recovery: 'JUMA RECOVERY', recovery_no: '688000111',
        expected: 'EARLY EVA', expected_no: '699000222', collection: null, collection_no: '611000444', legal: null, legal_no: '655000333' },
      // MBAGALA names nobody and holds no number: every chain ends at the PMO's number, or at nothing.
      { team: 'MBAGALA', opm: null, gmo: null, manager: null, bike: null, credit: null, credit_no: null, recovery: null, recovery_no: null,
        expected: null, expected_no: null, collection: null, collection_no: null, legal: null, legal_no: null },
    ],
    access_codes: [
      { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] },
      { code: 'L1', name: 'LAWYER LEAH', role: 'LEGAL', teams: ['KONGOWE'], tabs: ['legal'] },
      { code: 'P1', name: 'COLLINS PMO', role: 'PMO COLLECTION', teams: ['KONGOWE'], tabs: [] },
    ],
    roles: [{ role: 'ADMIN', tabs: ['upload', 'settings'] }],
    settings: [],
    defaulter_snapshots: [
      D('101', 'KONGOWE', { ds: '3-6' }),                                   // D.S 1-6, no notice           -> Credit
      D('102', 'KONGOWE', { ds: '9-12', status: 'Chronic' }),               // the rest                     -> Recovery
      D('103', 'KONGOWE', { ds: '9-12', status: 'Expired' }),               // a demand notice              -> Legal
      D('104', 'KONGOWE', { ds: '2-12', status: 'Chronic' }),               // a notice AND D.S 1-6         -> Legal (the notice is asked first)
      D('201', 'MBAGALA', { ds: '9-12' }),
    ],
    demand_notices: [
      { id: 'n1', ref: '103', team: 'KONGOWE', full_name: 'CUSTOMER 103', notice_date: '2026-06-01', total_demand: 900000, issued_by: 'LAWYER LEAH', created_at: '2026-06-01T05:00:00Z' },
      { id: 'n2', ref: '104', team: 'KONGOWE', full_name: 'CUSTOMER 104', notice_date: '2026-06-02', total_demand: 900000, issued_by: 'LAWYER LEAH', created_at: '2026-06-02T05:00:00Z' },
    ],
    repayment_snapshots: [
      E('301', 'KONGOWE', TODAY),                                           // on today's sheet             -> Collection
      E('302', 'KONGOWE', THU),                                             // tomorrow's (another day)     -> Early Collection
      E('303', 'KONGOWE', MON),                                             // Monday's                     -> Early Collection
      E('101', 'KONGOWE', TODAY),                                           // already a defaulter          -> not a second row
      E('304', 'KONGOWE', TODAY), E('304', 'KONGOWE', TUE),                 // on today's AND Tuesday's     -> today's, once
      E('399', 'KONGOWE', LASTFRI),                                         // last week's sheet            -> not in the file
    ],
    ...over,
  };
}
const exportOf = (t, audience = 'portfolio', user = ADMIN, db) => portalApi(db || dbOf(t), user, 'smsExport', { audience }, NOW);
/** The sheet's row of a customer, found by the Contact No its fixture gave it. */
const rowOf = (d, ref, kind = 'D') => d.rows.find(r => r[0] === (kind === 'D' ? '7140' : '7120') + String(ref).padStart(5, '0'));
const staffOf = (d, ref, kind) => rowOf(d, ref, kind).slice(5);        // Role, Staff, Staff no: the last three of the eight cells

/* ---------------------------------------------------------------------------------------------------------------------------------------
   1. THE SHEET
   --------------------------------------------------------------------------------------------------------------------------------------- */
test('THE SHEET IS THE OWNER\'S: eight columns in their words and order (Ref No right after the name), one row a customer, and a row of the shape of their sample (made-up people) comes out as they wrote theirs', async () => {
  assert.deepEqual(SMS_HEADERS, ['Contact No', 'Contact Person', 'Ref No', 'Arreas', 'Balance', 'Role', 'Staff', 'Staff no'], 'the headers, letter for letter (the gateway reads the first two by name)');
  const t = tables();
  // a row of the shape of the owner's sample, with made-up people: a number | a name | 281,000 | 281,000 | Credit | the first name | the number
  t.defaulter_snapshots.push(D('900', 'KONGOWE', { contact: '714000900', full_name: 'SAMPLE CUSTOMER ONE', arrears: 281000, balance: 281000, ds: '4-9' }));
  const d = await exportOf(t, 'defaulters');
  assert.deepEqual(d.headers, SMS_HEADERS);
  assert.ok(d.rows.every(r => r.length === 8), 'every row has the eight cells');
  assert.deepEqual(d.rows.find(r => r[0] === '714000900'), ['714000900', 'SAMPLE CUSTOMER ONE', '900', 281000, 281000, 'Credit', 'Amani', '677000111']);
  assert.equal(d.count, d.rows.length); assert.equal(d.count, 6, 'the five defaulters of the fixture and the sample, once each');
  // a second upload of the same deck row (the same ref) is one customer
  t.defaulter_snapshots.push(D('900', 'KONGOWE', { contact: '714000900', full_name: 'SAMPLE CUSTOMER ONE' }));
  assert.equal((await exportOf(t, 'defaulters')).rows.filter(r => r[0] === '714000900').length, 1, 'deduplicated by ref');
  // the same loan on TWO teams' decks (a loan that was moved) is still one customer and one message: the first deck row met
  t.defaulter_snapshots.push(D('900', 'MBAGALA', { contact: '714000900', full_name: 'SAMPLE CUSTOMER ONE', upload_batch: 'bcur2' }));
  const two = await exportOf(t, 'defaulters');
  assert.equal(two.rows.filter(r => r[0] === '714000900').length, 1, 'one row for a loan on two teams\' decks');
  assert.equal(two.summary.defaulters, two.rows.length, 'and the count of defaulters is the count of rows');
});

test('ARREAS AND BALANCE ARE ROUNDED UP TO THE NEXT 500 ("all amounts sent in the messages must be capped 500"), and an exact multiple is left alone', async () => {
  const t = tables();
  t.defaulter_snapshots = [D('101', 'KONGOWE', { arrears: 45333, balance: 281001 }), D('102', 'KONGOWE', { arrears: 67800, balance: 50000 }), D('103', 'KONGOWE', { arrears: 50000, balance: 0 })];
  const d = await exportOf(t, 'defaulters');
  assert.deepEqual(rowOf(d, 101).slice(3, 5), [45500, 281500]);
  assert.deepEqual(rowOf(d, 102).slice(3, 5), [68000, 50000]);
  assert.deepEqual(rowOf(d, 103).slice(3, 5), [50000, 0]);
  assert.ok(d.rows.every(r => typeof r[3] === 'number' && typeof r[4] === 'number'), 'both land in the sheet as numbers');
});

/* THE REF NO COLUMN (3 Dec 2026: "Add ref no column After customer name in SMS files"): the customer's REF#, the third cell of every row. */
test('THE REF NO COLUMN IS THE THIRD, RIGHT AFTER THE CUSTOMER\'S NAME: the customer\'s own REF as text, blanks trimmed, for a defaulter and for an expected customer, never empty', async () => {
  const t = tables();
  t.defaulter_snapshots.push(
    D('0123456789', 'KONGOWE', { contact: '714000555', full_name: 'LONG REF CUSTOMER' }),            // a leading zero and ten digits: text, or a spreadsheet shows 123456789 or 1.23E+09
    D(' 777 ', 'KONGOWE', { contact: '714000777', full_name: 'BLANKS ROUND THE REF' }),             // stored with blanks round it: written without them
    D('Hm-0042', 'KONGOWE', { contact: '714000042', full_name: 'LETTERS IN THE REF' }));            // letters and a dash: written exactly as stored, case included
  t.repayment_snapshots.push(E('888', 'KONGOWE', TODAY, { contact: '712000888' }));
  const d = await exportOf(t);
  assert.deepEqual(d.headers.slice(0, 4), ['Contact No', 'Contact Person', 'Ref No', 'Arreas'], 'Ref No stands right after the name, before the amounts');
  assert.ok(d.rows.every(r => typeof r[2] === 'string' && r[2] !== '' && r[2] === r[2].trim()), 'every row carries its REF: text, never empty, never padded');
  const ref = c => d.rows.find(r => r[0] === c)[2];
  assert.equal(ref('714000555'), '0123456789', 'the leading zero survives: it is text');
  assert.equal(ref('714000777'), '777', 'blanks round a stored REF are not written');
  assert.equal(ref('714000042'), 'Hm-0042', 'a REF is written exactly as stored: its letters, its dash and its case');
  assert.equal(ref('712000888'), '888', 'an expected customer carries the REF of the expected sheet');
  assert.equal(rowOf(d, 101)[2], '101'); assert.equal(rowOf(d, 301, 'E')[2], '301');
  // the fixture's customers: the REF is the one their number was made from, in every row, whoever the officer is
  const special = ['714000555', '714000777', '714000042', '712000888'];
  const plainRows = d.rows.filter(r => /^71[24]0\d{5}$/.test(r[0]) && !special.includes(r[0]));
  assert.ok(plainRows.length >= 8, 'the fixture\'s own customers were checked: ' + plainRows.length);
  for (const r of plainRows) assert.equal(r[0].slice(4).replace(/^0+/, ''), r[2], 'the REF of ' + r[0]);
  // the REF a row carries is the key the file is deduplicated by: the same loan with and without the blanks is ONE row
  t.defaulter_snapshots.push(D('777', 'KONGOWE', { contact: '714000777', full_name: 'BLANKS ROUND THE REF' }));
  const again = await exportOf(t);
  assert.equal(again.rows.filter(r => r[0] === '714000777').length, 1, 'one row for the loan, whichever way its REF is written');
  assert.equal(again.rows.find(r => r[0] === '714000777')[2], '777');
  // the defaulters-only audience carries it too
  const only = await exportOf(t, 'defaulters');
  assert.ok(only.rows.every(r => r.length === 8 && typeof r[2] === 'string' && r[2] !== ''));
});

/* ---------------------------------------------------------------------------------------------------------------------------------------
   2. THE OWNER'S FOUR LINES
   --------------------------------------------------------------------------------------------------------------------------------------- */
test('THE FOUR LINES: a demand notice -> the legal officer; D.S 1-6 -> the credit analyst; the rest of the defaulters -> the recovery officer; today\'s expected -> collection, the rest of the week\'s -> early collection', async () => {
  const d = await exportOf(tables());
  assert.deepEqual(staffOf(d, 101), ['Credit', 'Amani', '677000111'], 'a defaulter who has not paid the sixth installment: the credit analyst');
  assert.deepEqual(staffOf(d, 102), ['Recovery', 'Juma', '688000111'], 'the rest of the defaulters: the recovery officer');
  assert.deepEqual(staffOf(d, 103), ['Legal', 'Lawyer', '655000333'], 'a demand notice: the lawyer whose access code holds the team, and the team\'s legal number');
  assert.deepEqual(staffOf(d, 301, 'E'), ['Collection', 'Collins', '611000444'], 'on today\'s expected sheet: the collection officer (named on the access code)');
  assert.deepEqual(staffOf(d, 302, 'E'), ['Early Collection', 'Early', '699000222'], 'on tomorrow\'s sheet: the early collection officer');
  assert.deepEqual(staffOf(d, 303, 'E'), ['Early Collection', 'Early', '699000222'], 'on Monday\'s sheet: the early collection officer');
  // who is in the file, and in what order
  assert.equal(d.rows.filter(r => r[0] === '714000101').length, 1, 'a defaulter who is also on an expected sheet is ONE row, the defaulter\'s');
  assert.deepEqual(staffOf(d, 304, 'E'), ['Collection', 'Collins', '611000444'], 'a ref on today\'s sheet and on another day\'s is today\'s');
  assert.equal(d.rows.filter(r => r[0] === '712000304').length, 1, '... once');
  assert.equal(rowOf(d, 399, 'E'), undefined, 'last week\'s sheet is not this week\'s');
  const order = d.rows.map(r => r[0]);
  assert.ok(Math.max(...['714000101', '714000102', '714000103', '714000104', '714000201'].map(c => order.indexOf(c))) < Math.min(...['712000301', '712000302', '712000303', '712000304'].map(c => order.indexOf(c))),
    'the defaulters lead and the expected follow');
  assert.ok(order.indexOf('712000301') < order.indexOf('712000303'), 'and today\'s expected stand before the other days\'');
  // the defaulters-only audience is the same sheet without the expected
  const only = await exportOf(tables(), 'defaulters');
  assert.deepEqual(only.headers, SMS_HEADERS);
  assert.deepEqual(only.rows, d.rows.slice(0, 5), 'the same five rows, the same staff');
  assert.deepEqual(only.summary.days, [], 'and no expected sheet is read for it');
});

test('"DS 1-6 [Not yet paid the 6th installment]" IS THE PAID PART OF D.S UNDER SIX, read in both ways it is written; a row with no D.S is read off what was paid', async () => {
  const t = tables();
  t.demand_notices = [];
  t.defaulter_snapshots = [
    D('1', 'KONGOWE', { ds: '5-12' }), D('2', 'KONGOWE', { ds: '6-12' }), D('3', 'KONGOWE', { ds: '0-3' }), D('4', 'KONGOWE', { ds: '11-12' }),
    D('5', 'KONGOWE', { ds: '5/12' }), D('6', 'KONGOWE', { ds: '6/12' }), D('7', 'KONGOWE', { ds: ' 3 - 6 ' }),
    // no D.S at all: 100,000 + 4 x 40,000 paid is five installments (Credit); 100,000 + 5 x 40,000 is six (Recovery)
    D('8', 'KONGOWE', { ds: null, t_payment: 260000 }), D('9', 'KONGOWE', { ds: '', t_payment: 300000 }),
    D('10', 'KONGOWE', { ds: 'Jun-03', t_payment: 0 }),                     // a D.S a spreadsheet spoilt, nothing paid: none paid
  ];
  const d = await exportOf(t, 'defaulters');
  const role = ref => staffOf(d, ref)[0];
  assert.deepEqual(['1', '2', '3', '4'].map(role), ['Credit', 'Recovery', 'Credit', 'Recovery'], 'written with a dash, as the loan system writes it: five paid is Credit, six is Recovery');
  assert.deepEqual(['5', '6', '7'].map(role), ['Credit', 'Recovery', 'Credit'], 'written with a slash, or with blanks: the same');
  assert.deepEqual(['8', '9', '10'].map(role), ['Credit', 'Recovery', 'Credit'], 'no readable D.S: the count comes from what was paid against the schedule');
  assert.equal(d.summary.dsUnread, 3, 'and the answer says how many were read that way');
  // THE FIRST EXPORT'S FAULT (found on 2 Dec 2026): it read a slash only and did not select the schedule columns, so on a deck written with dashes EVERY defaulter was "1-6"
  assert.match(CORE, /columns: 'ref, team, weekday, full_name, contact, arrears, balance, ds, initial_inst, other_inst, t_payment' \}\),/, 'the deck read carries D.S and the three schedule columns the fallback needs');
  assert.match(CORE, /function smsPaid_\(r\) \{\s*\n\s*const p = dsParts\(dsOf\(r\)\);/, 'and D.S is read by the one reader that takes both ways of writing it');
});

test('A DEFAULTER WHO HAS A NOTICE AND HAS NOT PAID THE SIXTH INSTALLMENT GOES TO THE LEGAL OFFICER (the notice is asked first), and the answer counts them', async () => {
  const d = await exportOf(tables(), 'defaulters');
  assert.deepEqual(staffOf(d, 104), ['Legal', 'Lawyer', '655000333']);
  assert.deepEqual([d.summary.defaulters, d.summary.noticed, d.summary.noticedEarly], [5, 2, 1], 'five defaulters, two with a notice, one of them at D.S 1-6');
  assert.equal(smsBucketFor('defaulter', { notice: true, early: true }), 0);
  assert.equal(smsBucketFor('defaulter', { notice: true, early: false }), 1);
  assert.equal(smsBucketFor('defaulter', { notice: false, early: true }), 2);
  assert.equal(smsBucketFor('defaulter', { notice: false, early: false }), 3);
  assert.equal(smsBucketFor('expected', { today: true }), 4);
  assert.equal(smsBucketFor('expected', { today: false, notice: true, early: true }), 5, 'a notice and a paid count do not move a customer who is not a defaulter');
  // a notice of a customer who is NOT on the defaulters deck (they cleared) changes nothing for an expected row
  const t = tables();
  t.demand_notices.push({ id: 'n3', ref: '301', team: 'KONGOWE', notice_date: '2026-05-01', created_at: '2026-05-01T05:00:00Z' });
  assert.deepEqual(staffOf(await exportOf(t), 301, 'E'), ['Collection', 'Collins', '611000444']);
  // "has a notice" is the circled d's own set: the REF, trimmed and in any case
  const u = tables();
  u.demand_notices = [{ id: 'n9', ref: ' ab12 ', team: 'KONGOWE', notice_date: '2026-05-01', created_at: '2026-05-01T05:00:00Z' }];
  u.defaulter_snapshots = [D('AB12', 'KONGOWE', { ds: '9-12', contact: '714000777' })];
  assert.equal((await exportOf(u, 'defaulters')).rows[0][5], 'Legal');
});

/* ---------------------------------------------------------------------------------------------------------------------------------------
   3. WHO THE STAFF IS, AND WHAT HAPPENS WHEN A NUMBER IS NOT THERE
   --------------------------------------------------------------------------------------------------------------------------------------- */
test('THE LAWYER IS THE ACCESS CODE\'S, THE OTHERS ARE THE TEAM\'S ROW AS EVERY BOARD READS IT; a cell that names nobody is nobody; the Staff column is the first name', async () => {
  const t = tables();
  t.teams[0].legal = 'SOMEBODY TYPED';                                      // the code wins over what is typed on the row, as on Teams & Staff
  let d = await exportOf(t, 'defaulters');
  assert.equal(staffOf(d, 103)[1], 'Lawyer');
  t.access_codes = t.access_codes.filter(c => c.code !== 'L1');             // no legal code holds the team: the row's own cell names the lawyer
  d = await exportOf(t, 'defaulters');
  assert.deepEqual(staffOf(d, 103), ['Legal', 'Somebody', '655000333']);
  t.teams[0].legal = 'NO LEGAL';                                            // a cell that names nobody: the number still answers, the name is empty
  d = await exportOf(t, 'defaulters');
  assert.deepEqual(staffOf(d, 103), ['Legal', '', '655000333']);
  // a recovery code lays its officer over the sheet (readTeamsAll), and the sheet's own number is the one printed
  const u = tables();
  u.access_codes.push({ code: 'R1', name: 'RAPHAEL NEW', role: 'RECOVERY', teams: ['KONGOWE'], tabs: [] });
  assert.deepEqual(staffOf(await exportOf(u, 'defaulters'), 102), ['Recovery', 'Raphael', '688000111']);
  // the first name, a capital and small letters
  assert.deepEqual(['AMANI JOHN', 'amani', '  mary  ann  ', "N'GORO PETER", '', null, undefined].map(smsFirstName), ['Amani', 'Amani', 'Mary', "N'goro", '', '', '']);
});

test('A CHAIN OF DESKS: the first that has a NUMBER on the team answers; a noticed customer with no legal number takes the desk they would have had; with nothing, the PMO\'s number; with no PMO number, none', async () => {
  // no legal number on the team: the noticed customers fall to recovery (the rest) and to credit (D.S 1-6), and the answer counts them
  const t = tables();
  t.teams[0].legal_no = null;
  let d = await exportOf(t, 'defaulters');
  assert.deepEqual(staffOf(d, 103), ['Recovery', 'Juma', '688000111']);
  assert.deepEqual(staffOf(d, 104), ['Credit', 'Amani', '677000111']);
  assert.equal(d.summary.legalFellBack, 2);
  assert.equal((await exportOf(tables(), 'defaulters')).summary.legalFellBack, 0);
  // "if no recovery officer at all default to collection officer"
  const u = tables();
  u.teams[0].recovery = null; u.teams[0].recovery_no = null;
  d = await exportOf(u, 'defaulters');
  assert.deepEqual(staffOf(d, 102), ['Collection', 'Collins', '611000444']);
  // a team with nobody and no number: the PMO's number under the desk's own word, never an officer of another team
  const v = tables();
  v.settings.push({ key: 'PMO_RECOVERY_NO', value: '700000999' });
  d = await exportOf(v, 'defaulters');
  assert.deepEqual(staffOf(d, 201), ['Recovery', '', '700000999']);
  assert.deepEqual(staffOf(d, 102), ['Recovery', 'Juma', '688000111'], 'and the PMO number never wins over a team that has its own');
  // ... and with no PMO number either, the cell is empty and the gaps say a number is needed
  d = await exportOf(tables(), 'defaulters');
  assert.deepEqual(staffOf(d, 201), ['Recovery', '', '']);
  assert.equal(d.gaps.pmoNeeded, true);
  // the resolver itself, link by link
  assert.deepEqual(smsStaffFor(1, { legal: 'A B', recovery: 'C D', recovery_no: '1', collection_no: '2' }, '9'), { role: 'Recovery', name: 'C', no: '1', via: 'recovery' });
  assert.deepEqual(smsStaffFor(1, { legal: 'A B', collection: 'E F', collection_no: '2' }, '9'), { role: 'Collection', name: 'E', no: '2', via: 'collection' });
  assert.deepEqual(smsStaffFor(1, { legal: 'A B' }, '9'), { role: 'Legal', name: 'A', no: '9', via: 'pmo' });
  assert.deepEqual(smsStaffFor(1, {}, ''), { role: 'Legal', name: '', no: '', via: 'none' });
  assert.deepEqual(smsStaffFor(5, { collection_no: '2', expected: 'X Y' }, ''), { role: 'Early Collection', name: 'X', no: '', via: 'none' }, 'the early collection chain is that desk alone');
  assert.deepEqual(SMS_BUCKET_CHAINS, [['legal', 'credit'], ['legal', 'recovery', 'collection'], ['credit'], ['recovery', 'collection'], ['collection'], ['expected']]);
  assert.deepEqual(SMS_ROLE_WORD, { legal: 'Legal', credit: 'Credit', recovery: 'Recovery', collection: 'Collection', expected: 'Early Collection' });
});

test('THE MISSING NUMBERS ARE ASKED FOR BEFORE THE DOWNLOAD: a named officer with no number is asked for even where a later desk would answer; a desk nobody holds is asked for only when nothing else answers', async () => {
  const gapsOf = async (t, audience = 'portfolio') => (await exportOf(t, audience)).gaps;
  const keys = g => g.teamGaps.map(x => x.team + '|' + x.role + '|' + x.name).sort();
  // the full fixture: KONGOWE is whole; MBAGALA's one defaulter needs a recovery officer nobody names, and there is no PMO number
  let g = await gapsOf(tables());
  assert.deepEqual(keys(g), ['MBAGALA|recovery|']);
  assert.equal(g.pmoNeeded, true); assert.equal(g.count, 2);
  assert.deepEqual(g.teamGaps[0], { team: 'MBAGALA', role: 'recovery', roleLabel: 'Recovery Officer', nameField: 'recovery', phoneField: 'recovery_no', name: '' });
  // a named lawyer with no number is a gap although the recovery officer would answer: "put legal officer number for those with demand notice"
  const t = tables();
  t.teams[0].legal_no = null;
  g = await gapsOf(t);
  assert.ok(keys(g).includes('KONGOWE|legal|LAWYER LEAH'), 'the lawyer is asked for by name');
  assert.deepEqual(g.teamGaps.find(x => x.role === 'legal'), { team: 'KONGOWE', role: 'legal', roleLabel: 'Legal Officer', nameField: 'legal', phoneField: 'legal_no', name: 'LAWYER LEAH' });
  // a named recovery officer with no number is a gap although the collection officer would answer
  const u = tables();
  u.teams[0].recovery_no = null;
  assert.ok(keys(await gapsOf(u)).includes('KONGOWE|recovery|JUMA RECOVERY'));
  // nobody named for recovery and the collection officer answers: no gap ("if no recovery officer at all default to collection officer")
  const v = tables();
  v.teams[0].recovery = null; v.teams[0].recovery_no = null;
  assert.ok(!keys(await gapsOf(v)).some(k => k.startsWith('KONGOWE|recovery')));
  // no legal officer at all on the team and the recovery officer answers: no gap, but the answer counts who fell back
  const w = tables();
  w.access_codes = w.access_codes.filter(c => c.code !== 'L1'); w.teams[0].legal_no = null;
  const dw = await exportOf(w);
  assert.ok(!keys(dw.gaps).some(k => k.startsWith('KONGOWE|legal')));
  assert.equal(dw.summary.legalFellBack, 2);
  // the desks only the expected need are asked for by the full portfolio and never by the defaulters-only file
  const x = tables();
  x.teams[0].expected_no = null; x.teams[0].collection_no = null;
  assert.deepEqual(keys(await gapsOf(x)).filter(k => k.startsWith('KONGOWE')), ['KONGOWE|collection|COLLINS PMO', 'KONGOWE|expected|EARLY EVA']);
  assert.deepEqual(keys(await gapsOf(x, 'defaulters')).filter(k => k.startsWith('KONGOWE')), []);
  // a PMO number on file: nothing is left without a number, so it is not asked for again
  const y = tables();
  y.settings.push({ key: 'PMO_RECOVERY_NO', value: '700000999' });
  g = await gapsOf(y);
  assert.equal(g.pmoNeeded, false); assert.equal(g.pmoNo, '700000999'); assert.equal(g.count, 1);
  // smsGaps on its own says the same as the export's own gaps
  const alone = await portalApi(dbOf(tables()), ADMIN, 'smsGaps', { audience: 'portfolio' }, NOW);
  assert.deepEqual({ ...alone, audience: undefined }, { ...(await gapsOf(tables())), audience: undefined });
});

test('A NUMBER SAVED THROUGH saveTeam CLEARS THE GAP, and the next file carries it as Teams & Staff stores it (nine digits)', async () => {
  const t = tables();
  t.teams[0].legal_no = null;
  const db = dbOf(t);
  assert.ok((await exportOf(null, 'defaulters', ADMIN, db)).gaps.teamGaps.some(x => x.role === 'legal'));
  await portalApi(db, ADMIN, 'saveTeam', { team: 'KONGOWE', legal_no: '0655 123 456' }, NOW);
  const d = await exportOf(null, 'defaulters', ADMIN, db);
  assert.ok(!d.gaps.teamGaps.some(x => x.role === 'legal'));
  assert.deepEqual(staffOf(d, 103), ['Legal', 'Lawyer', '655123456']);
});

/* ---------------------------------------------------------------------------------------------------------------------------------------
   4. WHAT THE ANSWER SAYS ABOUT ITSELF
   --------------------------------------------------------------------------------------------------------------------------------------- */
test('THE ANSWER SAYS WHICH DAYS\' EXPECTED SHEETS ARE IN THE FILE AND WHICH ARE NOT UPLOADED YET, and how many customers each brought', async () => {
  const d = await exportOf(tables());
  assert.deepEqual(d.summary.days, [
    { date: MON, today: false, uploaded: true, rows: 1 },                   // 303
    { date: TUE, today: false, uploaded: true, rows: 0 },                   // 304 is on Tuesday's too, and was taken as today's
    { date: TODAY, today: true, uploaded: true, rows: 2 },                  // 301 and 304 (101 is a defaulter)
    { date: THU, today: false, uploaded: true, rows: 1 },                   // 302
    { date: FRI, today: false, uploaded: false, rows: 0 },                  // Friday's sheet is not in yet
  ]);
  assert.deepEqual([d.summary.expectedToday, d.summary.expectedWeek], [2, 2]);
  assert.equal(d.count, 5 + 4);
  // today's and the week's are counted apart, each under its own name: one more customer on Monday's sheet moves the week's count and not today's
  const more = tables(); more.repayment_snapshots.push(E('306', 'KONGOWE', MON));
  const dm = await exportOf(more);
  assert.deepEqual([dm.summary.expectedToday, dm.summary.expectedWeek], [2, 3]);
  assert.equal(dm.rows.filter(r => r[5] === 'Collection').length, dm.summary.expectedToday, 'the Collection rows of the sheet are today\'s expected');
  assert.equal(dm.rows.filter(r => r[5] === 'Early Collection').length, dm.summary.expectedWeek, 'the Early Collection rows are the week\'s other days');
  // the newest upload of a day is that day's sheet: a customer only on the replaced upload is not in the file
  const t = tables();
  t.repayment_snapshots.push(E('305', 'KONGOWE', THU, { upload_batch: 'bOLD', created_at: MON + 'T04:00:00Z' }));
  assert.equal(rowOf(await exportOf(t), 305, 'E'), undefined);
});

test('THE DEMAND NOTICES CANNOT BE READ: the file is still made, nobody is given the legal officer, and the answer SAYS so (never a silent file)', async () => {
  const db = dbOf(tables());
  const from = db.from.bind(db);
  db.from = name => { const q = from(name); if (name === 'demand_notices') q.rejectWith = { code: '42501', message: 'permission denied for table demand_notices' }; return q; };
  const d = await portalApi(db, ADMIN, 'smsExport', { audience: 'defaulters' }, NOW);
  assert.equal(d.summary.noticesOk, false);
  assert.deepEqual([staffOf(d, 103)[0], staffOf(d, 104)[0]], ['Recovery', 'Credit'], 'the noticed customers take the desk they would have had');
  assert.equal(d.summary.noticed, 0);
  // a book with no demand_notices table at all has no notices: that is not a failure
  const none = await portalApi(fakeDb(tables(), { rpc: { ...SNAPSHOT_TOTALS_RPC, ...UPLOAD_STATUS_RPC }, missingTables: ['demand_notices'] }), ADMIN, 'smsExport', { audience: 'defaulters' }, NOW);
  assert.equal(none.summary.noticesOk, true); assert.equal(staffOf(none, 103)[0], 'Recovery');
  assert.equal((await exportOf(tables(), 'defaulters')).summary.noticesOk, true);
});

test('TEAM SCOPE: a person who holds one team gets that team\'s customers and that team\'s staff, and nothing of another team', async () => {
  const GMO = { code: 'G', name: 'GMO ONE', role: 'GMO', teams: ['MBAGALA'], tabs: ['upload'] };
  const t = tables();
  t.access_codes.push({ code: 'G', name: 'GMO ONE', role: 'GMO', teams: ['MBAGALA'], tabs: ['upload'] });
  t.repayment_snapshots.push(E('401', 'MBAGALA', TODAY));
  const d = await exportOf(t, 'portfolio', GMO);
  assert.deepEqual(d.rows.map(r => r[0]).sort(), ['712000401', '714000201']);
  assert.deepEqual(d.teamNames, ['MBAGALA']);
  assert.deepEqual(Object.keys(d.staff), ['MBAGALA'], 'no other team\'s names or numbers travel with the answer');
  assert.ok(!JSON.stringify(d).includes('677000111') && !JSON.stringify(d).includes('LAWYER'), 'nothing of KONGOWE\'s staff');
});

test('THE DOWNLOAD WAITS FOR THE DEMAND NOTICES ON A COLD SERVER: a notices read slower than every other read still gives the noticed customers the legal officer', async () => {
  const db = dbOf(tables());
  const from = db.from.bind(db);
  let asked = 0;
  db.from = name => {
    const q = from(name);
    if (name === 'demand_notices') { asked++; const then = q.then.bind(q); q.then = (res, rej) => new Promise(r => setTimeout(r, 250)).then(() => then(res, rej)); }
    return q;
  };
  const t0 = Date.now();
  const d = await portalApi(db, ADMIN, 'smsExport', { audience: 'defaulters' }, NOW);
  const took = Date.now() - t0;
  assert.ok(asked >= 1, 'the notices were asked for');
  assert.equal(d.summary.noticesOk, true, 'the file was not made without them');
  assert.deepEqual([staffOf(d, 103)[0], staffOf(d, 104)[0]], ['Legal', 'Legal']);
  assert.ok(took >= 200 && took < 3000, 'it waited for the slow read and no longer: ' + took + ' ms');
  // and the wait is a bound written in the code, well inside what a download can take
  const wait = Number((CORE.match(/const SMS_NOTICE_WAIT_MS = (\d+);/) || [])[1]);
  assert.ok(wait >= 3000 && wait <= 15000, 'the wait is ' + wait + ' ms');
});

test('THE SECOND WALL OF THE TEAM SCOPE: if the database ever handed over another team\'s rows, they are still not in the file (defaulters and expected alike)', async () => {
  const GMO = { code: 'G', name: 'GMO ONE', role: 'GMO', teams: ['MBAGALA'], tabs: ['upload'] };
  const t = tables();
  t.access_codes.push({ code: 'G', name: 'GMO ONE', role: 'GMO', teams: ['MBAGALA'], tabs: ['upload'] });
  t.repayment_snapshots.push(E('401', 'MBAGALA', TODAY));
  const db = dbOf(t);
  const from = db.from.bind(db);
  let dropped = 0;
  // a first wall that leaks: the team filter of the two customer tables is ignored
  db.from = name => {
    const q = from(name);
    if (name === 'defaulter_snapshots' || name === 'repayment_snapshots') { const inn = q.in.bind(q); q.in = (col, vals) => (col === 'team' ? (dropped++, q) : inn(col, vals)); }
    return q;
  };
  const d = await portalApi(db, GMO, 'smsExport', { audience: 'portfolio' }, NOW);
  assert.ok(dropped >= 2, 'the leak was really made: ' + dropped + ' team filters ignored');
  assert.deepEqual(d.rows.map(r => r[0]).sort(), ['712000401', '714000201'], 'only MBAGALA\'s customers');
  assert.deepEqual(d.teamNames, ['MBAGALA']);
});

/* ---------------------------------------------------------------------------------------------------------------------------------------
   5. THE PAGE: ITS COPY OF THE RULE IS THE SERVER'S, AND A NUMBER TYPED INTO THE GAP FORM GOES INTO THE SHEET WITH NO SECOND READ OF THE BOOK
   --------------------------------------------------------------------------------------------------------------------------------------- */
/** The page's own SMS functions, cut out of public/upload.html and run in an empty context. */
function pageSms() {
  const a = PAGE.indexOf('/* THE SAME CHAINS, ROLE WORDS AND STAFF RULE THE SERVER RESOLVES WITH');
  const b = PAGE.indexOf('/* THE GOOGLE CONTACTS FILE. A plain CSV');
  assert.ok(a > 0 && b > a, 'the page still holds its SMS block where it was');
  const told = { confirms: [], saved: [], box: { className: 'hide', innerHTML: '' } };
  const ctx = {
    $: id => (id === 'smsDoneBox' ? told.box : null),
    esc: x => String(x == null ? '' : x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])),
    confirm: m => { told.confirms.push(String(m)); return told.answer !== false; },
    saveSmsFile_: d => { told.saved.push(JSON.parse(JSON.stringify(d.rows))); },
  };
  vm.createContext(ctx);
  vm.runInContext(PAGE.slice(a, b), ctx);
  return { ctx, told };
}
const plain = v => JSON.parse(JSON.stringify(v));

test('THE PAGE\'S COPY OF THE STAFF RULE IS THE SERVER\'S: the same chains and role words, and the same answer for thousands of made-up teams; its phone rule is pnorm', () => {
  const { ctx } = pageSms();
  assert.deepEqual(plain(ctx.SMS_BUCKET_CHAINS_), SMS_BUCKET_CHAINS);
  assert.deepEqual(plain(ctx.SMS_ROLE_WORD_), SMS_ROLE_WORD);
  // mulberry32: the low bits of a plain multiply-and-add generator repeat with a short period, and a draw of "one in two" taken from them
  // never made some of the cases below (the check that every way was drawn failed on it at its first run)
  let seed = 20261202;
  const rnd = n => { seed = (seed + 0x6D2B79F5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return (((x ^ (x >>> 14)) >>> 0) % n); };
  const NAMES = ['AMANI JOHN', 'mary ann', '  JUMA  ', "N'GORO", '', 'X'];
  let differ = 0, vias = new Set();
  for (let i = 0; i < 6000; i++) {
    const slot = {};
    for (const role of ['legal', 'credit', 'recovery', 'collection', 'expected']) {
      if (rnd(3)) slot[role] = NAMES[rnd(NAMES.length)];
      if (rnd(2)) slot[role + '_no'] = String(600000000 + rnd(99999999));
    }
    const bucket = rnd(7), pmo = rnd(2) ? '700000999' : '';
    const a = smsStaffFor(bucket, slot, pmo), b = plain(ctx.smsStaffFor_(bucket, slot, pmo));
    vias.add(a.via);
    try { assert.deepEqual(b, a); } catch (e) { differ++; }
  }
  assert.equal(differ, 0, 'the page and the server name the same staff for every case');
  assert.ok(['legal', 'credit', 'recovery', 'collection', 'expected', 'pmo', 'none'].every(v => vias.has(v)), 'and every way of finding one was drawn');
  for (const v of ['AMANI JOHN', 'amani', '  mary  ann ', "N'GORO PETER", '', null, undefined, 'x']) assert.equal(ctx.smsFirstName_(v), smsFirstName(v));
  for (const v of ['0655 123 456', '+255655123456', '255655123456', '655123456', '00655123456', '', null, 'abc', '0655-123-456 ext 9', '6551234567890', '25565512345', '+255 6551 2345', '2550655123', '255', '2552551234']) // the short 255 numbers are where the 255 line decides (with nine digits after it, the last-nine rule hides it)
    assert.equal(ctx.smsPnorm_(v), pnorm(v), 'the phone rule for ' + JSON.stringify(v));
});

test('THE PAGE READS THE THREE STAFF COLUMNS OFF THE HEADERS, so a column added to the sheet cannot make it write an officer over an amount or the REF', async () => {
  const { ctx } = pageSms();
  const d = plain(await exportOf(tables()));
  assert.deepEqual(plain(ctx.smsCols_(d)), { role: 5, staff: 6, no: 7 }, 'the server\'s headers: Role is the sixth cell, Staff the seventh, Staff no the eighth');
  assert.deepEqual(plain(ctx.smsCols_({})), { role: 5, staff: 6, no: 7 }, 'an answer with no headers: the positions of the sheet as it is today');
  assert.deepEqual(plain(ctx.smsCols_(null)), { role: 5, staff: 6, no: 7 });
  assert.deepEqual(plain(ctx.smsCols_({ headers: ['Contact No', 'Contact Person', 'Ref No', 'Branch', 'Arreas', 'Balance', 'Role', 'Staff', 'Staff no'] })), { role: 6, staff: 7, no: 8 }, 'a sheet with another column in front: the page follows the headers');
  // the patch writes where the headers say and nowhere else: the number, the name, the REF and both amounts are as the server sent them
  const t = tables(); t.teams[0].legal_no = null;
  const first = plain(await exportOf(t));
  const patched = plain(ctx.patchSmsStaff_(plain(first), { KONGOWE: { team: 'KONGOWE', legal_no: '0655 123 456' } }, ''));
  first.rows.forEach((r, i) => {
    assert.equal(patched.rows[i].length, 8, 'still eight cells');
    assert.deepEqual(patched.rows[i].slice(0, 5), r.slice(0, 5), 'cells A to E untouched');
  });
  assert.deepEqual(staffOf(patched, 103), ['Legal', 'Lawyer', '655123456']);
  // the summary counts the Role column, not whatever else once stood in its place
  const line = plain(ctx.smsSummaryLines_(patched))[0];
  assert.match(line, /File saved: 9 customers\./);
  assert.ok(['Legal 2', 'Credit 1', 'Recovery 2', 'Collection 2', 'Early Collection 2'].every(w => line.includes(w)), line);
});

test('A NUMBER TYPED INTO THE GAP FORM GOES INTO THE SHEET IN THE BROWSER, and the sheet is what a fresh download after the save gives; the book is read once', async () => {
  const t = tables();
  t.teams[0].legal_no = null; t.teams[0].expected_no = null;                // the lawyer's and the early collection officer's numbers are missing
  const db = dbOf(t);
  const first = plain(await exportOf(null, 'portfolio', ADMIN, db));
  assert.deepEqual(first.gaps.teamGaps.map(g => g.team + '|' + g.role).sort(), ['KONGOWE|expected', 'KONGOWE|legal', 'MBAGALA|recovery']);
  // what the gap form collects (the fields the server named), and what it then does: saveTeam for each team, the PMO number as a setting
  const byTeam = { KONGOWE: { team: 'KONGOWE', legal_no: '0655 123 456', expected_no: '+255 699 111 222' }, MBAGALA: { team: 'MBAGALA', recovery: 'rehema new', recovery_no: '0688 222 333' } };
  for (const team of Object.keys(byTeam)) await portalApi(db, ADMIN, 'saveTeam', byTeam[team], NOW);
  await portalApi(db, ADMIN, 'settingSet', { key: 'PMO_RECOVERY_NO', value: '700000999' }, NOW);
  const { ctx } = pageSms();
  const patched = plain(ctx.patchSmsStaff_(plain(first), byTeam, '700000999'));
  const fresh = plain(await exportOf(null, 'portfolio', ADMIN, db));
  assert.deepEqual(patched.rows, fresh.rows, 'the sheet filled in the browser is the sheet the server now gives, row for row');
  assert.deepEqual(patched.rows.map(r => r.slice(0, 5)), first.rows.map(r => r.slice(0, 5)), 'the staff patch writes only the last three cells: the number, the name, the REF and both amounts are as they were');
  assert.deepEqual(staffOf(patched, 103), ['Legal', 'Lawyer', '655123456']);
  assert.deepEqual(staffOf(patched, 302, 'E'), ['Early Collection', 'Early', '699111222']);
  assert.deepEqual(staffOf(patched, 201), ['Recovery', 'Rehema', '688222333'], 'a name typed for a desk nobody held is in the sheet too');
  assert.equal(fresh.gaps.count, 0);
  // nothing typed: the sheet is unchanged
  assert.deepEqual(plain(ctx.patchSmsStaff_(plain(first), {}, '')).rows, first.rows);
  // ONLY THE PMO'S NUMBER TYPED (a team that names nobody): its customers carry it in the file saved right away, as the next download will
  const db2 = dbOf(tables());
  const first2 = plain(await exportOf(null, 'defaulters', ADMIN, db2));
  assert.equal(first2.gaps.pmoNeeded, true); assert.deepEqual(staffOf(first2, 201), ['Recovery', '', '']);
  await portalApi(db2, ADMIN, 'settingSet', { key: 'PMO_RECOVERY_NO', value: '700000999' }, NOW);
  const patched2 = plain(ctx.patchSmsStaff_(plain(first2), {}, '700000999'));
  assert.deepEqual(staffOf(patched2, 201), ['Recovery', '', '700000999'], 'the PMO number just typed is in the sheet');
  assert.deepEqual(patched2.rows, plain(await exportOf(null, 'defaulters', ADMIN, db2)).rows, 'and the sheet is the one the server now gives');
  assert.ok(plain(ctx.smsSummaryLines_(patched2)).some(l => /1 carry the PMO number/.test(l)), 'and the page says one customer carries the PMO number');
  // WHAT THE PAGE SAYS FOLLOWS THE ROWS AS SAVED: before the number was typed two noticed customers had fallen back from the lawyer, after it none has
  // (the first form printed the server's count, made before the typing: found by the real-browser check)
  const before = plain(ctx.smsSummaryLines_(plain(first))), after = plain(ctx.smsSummaryLines_(patched));
  assert.ok(before.some(l => /2 with a demand notice are on a team with no legal officer's number/.test(l)));
  assert.ok(!after.some(l => /no legal officer's number/.test(l)) && !after.some(l => /NO staff number|PMO number/.test(l)), 'nobody fell back, nobody is without a number');
  assert.ok(after[0].includes('Legal 2') && before[0].includes('Legal 0'));
  // the page asks the server for the export ONCE on a press and never again for a gap: one call of smsExport in the page, and none of smsGaps
  assert.equal((PAGE.match(/'smsExport'/g) || []).length, 1); assert.ok(!/'smsGaps'/.test(PAGE));
  assert.ok(!/patchSmsPhones_|teamPhones|HOPE Phone No/.test(PAGE.slice(PAGE.indexOf('function fetchSmsExport_'))), 'the first export\'s column and its patch are gone from the page\'s code');
});

test('THE PAGE SAYS WHAT THE FILE HOLDS, and asks first when the demand notices could not be read', async () => {
  const { ctx, told } = pageSms();
  const d = plain(await exportOf(tables()));
  ctx.smsFinish_(d);
  assert.equal(told.saved.length, 1, 'the file is saved');
  assert.equal(told.confirms.length, 0, 'with no question when the notices were read');
  const said = told.box.innerHTML;
  assert.match(said, /File saved: 9 customers\. Legal 2 \u00B7 Credit 1 \u00B7 Recovery 2 \u00B7 Collection 2 \u00B7 Early Collection 2\./);
  assert.match(said, /1 have a demand notice AND are at D\.S 1-6: they were given the legal officer/);
  assert.match(said, /1 have NO staff number at all/, 'MBAGALA\'s defaulter, with no officer and no PMO number');
  assert.match(said, /This week&#39;s expected sheets in the file|This week's expected sheets in the file/);
  assert.match(said, /Mon 1, Tue 0, Wed \(leo \/ today\) 2, Thu 1/); assert.match(said, /Not uploaded yet: Fri/);
  assert.equal(told.box.className, '');
  assert.ok(!/<script|onerror=/i.test(said), 'what it says is text');
  assert.match(PAGE, /' 0 0">' \+ esc\(l\) \+ '<\/div>';/, 'every line of the box goes through the page\'s escaper');
  // and a line that DID carry markup is drawn as text: the page's own summary function is handed one through the box
  const real = ctx.smsSummaryLines_;
  ctx.smsSummaryLines_ = () => ['<img src=x onerror=alert(1)> & "quoted"'];
  ctx.smsFinish_(d);
  assert.ok(!/<img/.test(told.box.innerHTML) && /&lt;img src=x onerror=alert\(1\)&gt; &amp; &quot;quoted&quot;/.test(told.box.innerHTML), told.box.innerHTML);
  ctx.smsSummaryLines_ = real; told.saved.length = 0; ctx.smsFinish_(d);
  // a customer name with markup in it cannot reach the box (the lines carry counts only), and a team name is never printed there
  // the notices could not be read: the page asks, and saves nothing on No
  const bad = plain(d); bad.summary.noticesOk = false;
  told.answer = false; told.saved.length = 0; told.box.innerHTML = 'OLD';
  ctx.smsFinish_(bad);
  assert.equal(told.confirms.length, 1); assert.match(told.confirms[0], /The demand notices could not be read just now/);
  assert.equal(told.saved.length, 0, 'No: nothing is saved'); assert.equal(told.box.innerHTML, 'OLD');
  told.answer = true;
  ctx.smsFinish_(bad);
  assert.equal(told.saved.length, 1, 'Yes: the file is saved');
  assert.match(told.box.innerHTML, /The demand notices could NOT be read: nobody was given the legal officer/);
  // the lines for what fell back
  const t = tables(); t.teams[0].legal_no = null; t.settings.push({ key: 'PMO_RECOVERY_NO', value: '700000999' });
  const lines = plain(ctx.smsSummaryLines_(plain(await exportOf(t))));
  assert.ok(lines.some(l => /2 with a demand notice are on a team with no legal officer's number/.test(l)));
  assert.ok(lines.some(l => /1 carry the PMO number/.test(l)));
  // the page's hint names the eight columns and the four lines
  assert.match(PAGE, /Contact No, Contact Person, Ref No, Arreas, Balance, Role, Staff, Staff no\./);
});

/* ---------------------------------------------------------------------------------------------------------------------------------------
   THE STAFF NUMBER IS THE ONE THE PERSON SIGNED IN WITH (handbook Part 325)
     "and remember sign ins autoupdate teams & staff table leader phone numbers so that when i download sms files at upload page i ever
      get updated ones"                                                                                     -- the owner, 26 Dec 2026
   The rule is the owner's older one ("read phone numbers in leaders table directly from call app users b/se thats where i mostly update
   leaders data and their teams"): the Teams & Staff screen reads numbers by it, and this file had not. Made-up people throughout.
   --------------------------------------------------------------------------------------------------------------------------------------- */
const SIGNED = (name, phone, o = {}) => ({ user_id: 'U' + phone, name, phone, team: 'KONGOWE', role: 'LEADER', is_leader: true, leader_teams: ['KONGOWE'],
  device_id: 'DEV' + phone, active: true, registered_at: '2026-07-01T06:00:00Z', ...o });
const THREE_SIGNED = () => [SIGNED('JUMA RECOVERY', '688999000'), SIGNED('COLLINS PMO', '611777888'), SIGNED('LAWYER LEAH', '655444555')];

test('THE STAFF NO IS THE NUMBER THE PERSON SIGNED IN WITH AT HOPE CALLS: a new SIM reaches the file with nothing typed, and somebody who is not signed in keeps the number on Teams & Staff', async () => {
  const d = await exportOf(tables({ call_users: THREE_SIGNED() }));
  assert.deepEqual(staffOf(d, 102), ['Recovery', 'Juma', '688999000'], 'the recovery officer (typed on the team\'s row): the sign-in\'s number, not the 688000111 of the sheet');
  assert.deepEqual(staffOf(d, 103), ['Legal', 'Lawyer', '655444555'], 'the lawyer (named on an access code)');
  assert.deepEqual(staffOf(d, 301, 'E'), ['Collection', 'Collins', '611777888'], 'the collection officer (named on an access code)');
  assert.deepEqual(staffOf(d, 101), ['Credit', 'Amani', '677000111'], 'nobody of that name is signed in: the number typed on Teams & Staff');
  assert.deepEqual(staffOf(d, 302, 'E'), ['Early Collection', 'Early', '699000222']);
  assert.deepEqual([d.summary.appNumbersOk, d.summary.appStaff], [true, 3], 'and the answer says how many people carry a number that is not the sheet\'s');
  // the slots the page keeps for a gap filled later carry the same numbers, so a file saved after a gap is filled does not go back to the old ones
  assert.deepEqual([d.staff.KONGOWE.recovery_no, d.staff.KONGOWE.legal_no, d.staff.KONGOWE.collection_no, d.staff.KONGOWE.credit_no], ['688999000', '655444555', '611777888', '677000111']);
  // everything but the three staff cells is as it was: the same customers, numbers, REFs and amounts, in the same order
  const before = await exportOf(tables());
  assert.deepEqual(d.rows.map(r => r.slice(0, 6)), before.rows.map(r => r.slice(0, 6)), 'who gets which desk does not move');
  assert.deepEqual([before.summary.appNumbersOk, before.summary.appStaff], [true, 0], 'a book where nobody is signed in: the sheet\'s numbers, and nothing to say');
  // the same number written another way on the sheet is the same number: it is not counted as newer
  const same = tables({ call_users: [SIGNED('JUMA RECOVERY', '688000111')] }); same.teams[0].recovery_no = '0688 000 111';
  const ds = await exportOf(same);
  assert.equal(staffOf(ds, 102)[2], '688000111'); assert.equal(ds.summary.appStaff, 0);
});

test('IT IS THE TEAMS & STAFF SCREEN\'S OWN RULE, NOT A SECOND ONE: for every way a sign-in can stand, the file\'s number for a desk is the number that screen shows for it', async () => {
  const cases = {
    'a switched-off sign-in is not a number to ring': [[SIGNED('JUMA RECOVERY', '688999000', { active: false })], { recovery_no: '688000111' }],
    'a sign-in with no number changes nothing': [[SIGNED('JUMA RECOVERY', '')], { recovery_no: '688000111' }],
    'a leader\'s sign-in beats an officer\'s of the same name, and the newest of the leader\'s wins': [[
      SIGNED('JUMA RECOVERY', '688111111', { is_leader: false, registered_at: '2026-07-10T06:00:00Z' }),
      SIGNED('JUMA RECOVERY', '688222222', { registered_at: '2026-07-02T06:00:00Z' }),
      SIGNED('JUMA RECOVERY', '688333333', { registered_at: '2026-07-05T06:00:00Z' })], { recovery_no: '688333333' }],
    'a sign-in under the short form of the name on the sheet is that person': [[SIGNED('AMANI', '677555666')], { credit_no: '677555666' }],
    'two sign-ins that could both be meant: neither is taken': [[SIGNED('EVA', '699111000'), SIGNED('EARLY', '699222000')], { expected_no: '699000222' }],
    'three people signed in': [THREE_SIGNED(), { recovery_no: '688999000', legal_no: '655444555', collection_no: '611777888' }],
  };
  for (const [what, [users, want]] of Object.entries(cases)) {
    const db = dbOf(tables({ call_users: users }));
    const d = await exportOf(null, 'portfolio', ADMIN, db);
    const screen = (await portalApi(db, ADMIN, 'teams', {}, NOW)).rows.find(r => r.team === 'KONGOWE');
    for (const role of ['legal', 'credit', 'recovery', 'collection', 'expected']) {
      assert.equal(d.staff.KONGOWE[role + '_no'] || null, screen[role + '_no'] || null, what + ': ' + role + ' is the number Teams & Staff shows');
    }
    for (const [col, no] of Object.entries(want)) assert.equal(d.staff.KONGOWE[col], no, what + ': ' + col);
  }
  // held in the code as well: the file reads through the screen's own two functions and has no read of the sign-ins of its own
  const body = CORE.slice(CORE.indexOf('async function smsBuild_('), CORE.indexOf('async function smsExport('));
  assert.ok(body.length > 2000, 'the function is found');
  assert.match(body, /appPhoneBook\(db\)\.catch\(\(\) => null\)/, 'the screen\'s phone book, and a read that fails is not the end of the download');
  assert.match(body, /phones \? overlayPhones\(named, phones\) : named/, 'the screen\'s overlay');
  assert.ok(!/call_users/.test(body), 'no read of the registrations written here');
});

test('THE NUMBERS OF THE SIGN-INS COULD NOT BE READ: the file is still made, with the numbers typed on Teams & Staff, and it SAYS so', async () => {
  const t = tables({ call_users: THREE_SIGNED() });
  const db = fakeDb(t, { rpc: { ...SNAPSHOT_TOTALS_RPC, ...UPLOAD_STATUS_RPC }, missingTables: ['call_users'] });
  const d = await exportOf(null, 'portfolio', ADMIN, db);
  assert.equal(d.summary.appNumbersOk, false); assert.equal(d.summary.appStaff, 0);
  assert.deepEqual(d.rows, (await exportOf(tables())).rows, 'the sheet as it was before the sign-ins were read');
  const { ctx } = pageSms();
  const lines = plain(ctx.smsSummaryLines_(plain(d)));
  const line = lines.find(l => /could NOT be read: the file carries the numbers typed on Teams & Staff/.test(l));
  assert.ok(line && line.charAt(0) === '\u26A0', 'the page says it as a warning');
  assert.ok(!lines.some(l => /staff carry the number they signed in with/.test(l)));
  // read, and three people's numbers came from their sign-ins: the page says how many; read, and none did: it says nothing of it
  const ok = plain(ctx.smsSummaryLines_(plain(await exportOf(t))));
  assert.ok(ok.some(l => /3 staff carry the number they signed in with at HOPE Calls, which is not the one typed on Teams & Staff\./.test(l)), ok.join('\n'));
  assert.ok(!ok.some(l => /could NOT be read: the file carries/.test(l)));
  const none = plain(ctx.smsSummaryLines_(plain(await exportOf(tables()))));
  assert.ok(!none.some(l => /signed in with|could NOT be read: the file carries/.test(l)), 'nothing to say where every number is the sheet\'s');
});

test('A NUMBER A SIGN-IN ALREADY GAVE IS NOT ASKED FOR: the gap form asks only for a desk that neither a sign-in nor Teams & Staff answers', async () => {
  const bare = () => { const t = tables(); t.teams[0].legal_no = null; t.teams[0].recovery_no = null; return t; };
  const asked = d => d.gaps.teamGaps.map(g => g.team + '|' + g.role).sort();
  assert.deepEqual(asked(await exportOf(bare())), ['KONGOWE|legal', 'KONGOWE|recovery', 'MBAGALA|recovery'], 'nobody signed in: both are asked for');
  const t = bare(); t.call_users = [SIGNED('LAWYER LEAH', '655444555')];
  const d = await exportOf(t);
  assert.deepEqual(asked(d), ['KONGOWE|recovery', 'MBAGALA|recovery'], 'the lawyer is signed in: her number is not asked for');
  assert.deepEqual(staffOf(d, 103), ['Legal', 'Lawyer', '655444555']);
  assert.equal(d.summary.legalFellBack, 0, 'and her noticed customers do not fall back to another desk');
  assert.equal(d.summary.appStaff, 1);
});

/* CLAUDIAN-PMO IS TAUGHT IN THE SAME COMMIT (the standing order of 1 Dec, ledger A056): the card says what the sheet holds in the sheet's own
   words, and reaches only the people who hold the Upload screen. */
test('THE HELPER\'S CARD SAYS WHAT THE FILE HOLDS, in the sheet\'s own headers, and reaches only a holder of the Upload screen', async () => {
  const K = await import('../api/_lib/claudian-cards.js');
  const card = K.CARDS.find(c => c.id === 'admin-upload-sms-sheet');
  assert.ok(card, 'the card exists');
  assert.deepEqual(card.tabs, ['upload']); assert.equal(card.where, 'web'); assert.equal(card.leader, false);
  // the eight headers, exactly as the server writes them, in order
  assert.ok(card.text.includes(SMS_HEADERS.join(', ')), 'the card names the eight columns as the sheet does: ' + SMS_HEADERS.join(', '));
  assert.match(card.text, /rounded up to 500/);
  // the five desks, in the order the rule asks them, each by the word the Role column or the rule uses
  const at = w => card.text.indexOf(w);
  const order = ['legal officer', 'credit analyst', 'recovery officer', 'collection officer', 'early collection'].map(at);
  assert.ok(order.every(i => i > 0), 'every desk is named'); assert.deepEqual(order, order.slice().sort((a, b) => a - b), 'in the order the rule asks them');
  assert.match(card.text, /D\.S 1-6/); assert.match(card.text, /demand notice/); assert.match(card.text, /today's expected/);
  assert.match(card.text, /Missing numbers are asked first/);
  assert.match(card.text, /Staff no: HOPE Calls sign-in number, else Teams & Staff's/, 'and where the staff number comes from (handbook Part 325)');
  // who is sent it: the admin and a person who holds Upload; never a leader without it, never a phone
  const admin = { source: 'portal', allTabs: true, tabs: [], leader: false };
  const data = { source: 'portal', allTabs: false, tabs: ['upload'], leader: false };
  const gmo = { source: 'portal', allTabs: false, tabs: ['dashboard', 'weekly', 'followup', 'legal'], leader: false };
  const ids = (who, q) => K.pickCards(who, q).map(c => c.id);
  for (const q of ['faili la sms lina nini ndani yake', 'what columns are in the sms file', 'how is the staff chosen in the bulk sms export', 'nipakue wapi excel ya sms za wateja']) {
    assert.equal(ids(data, q)[0], 'admin-upload-sms-sheet', 'first for a holder of Upload: ' + q);
    assert.ok(ids(admin, q).includes('admin-upload-sms-sheet'), 'the admin: ' + q);
    assert.ok(!ids(gmo, q).includes('admin-upload-sms-sheet'), 'not a leader without the Upload screen: ' + q);
    for (const leader of [true, false]) assert.ok(!ids({ source: 'call', allTabs: false, tabs: [], leader }, q).includes('admin-upload-sms-sheet'), 'never a phone: ' + q);
  }
  // neighbours that are not about this file do not bring it: an SMS to ONE customer, an SMS that does not arrive, the upload of a deck
  for (const q of ['andika sms ya kumkumbusha mteja kulipa', 'write a reminder sms for a customer who is late', 'sms haifiki kwa mteja', 'how do i upload the defaulters file', 'the staff no longer sees their team']) {
    assert.ok(!ids(admin, q).includes('admin-upload-sms-sheet'), 'not brought by: ' + q);
  }
});
