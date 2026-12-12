/* THE DEMAND-NOTICE MARK ON THE PHONE (handbook Part 173), through the real call dispatch against the fake PostgREST.

     "A ref no in defaults and has a demand notice, always have it labelled with a small cycle and a small letter d inside ...
      but here scuch customer cards carry a d" -- the owner, 29 Nov 2026

   What is held: the rows of a DEFAULTERS list carry `dn: 1` when their REF has a notice (the Def list, the Exp.Def list, the near-wins that ride on a collection officer's Leo
   and Kesho, a search result that owes); the Expected rows, a customer who left the file and a loan not yet started do not; a warm process reads nothing; a thousand
   handsets are one read; a read that fails, or is late, never fails or holds up a list (it goes out as it was and says dnOk: false); sync, boot and the lists that cannot
   carry a mark never start the read. The set itself (its TTL, its sharing, its pause) is held by test/notice-marks.test.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callApi, _clearWidgetCache } = await import('../api/_lib/call-core.js');

const NOW = Date.parse('2026-07-24T09:00:00Z');   // Friday noon EAT

function tables() {
  return {
    teams: [
      { team: 'KONGOWE', opm: null, recovery: 'ASHA JUMA', gmo: null, manager: 'BOB M', credit: null, expected: null, bike: null, team_code: 'KON123' },
      { team: 'MBAGALA', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'MBA456' },
    ],
    access_codes: [
      { code: 'LEAD1', name: 'ASHA JUMA', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: [] },
      { code: 'COL1', name: 'CATHERINE C', role: 'PMO COLLECTION', teams: ['KONGOWE'], tabs: [] },
    ],
    settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
    repayment_snapshots: [
      { ref: '111', full_name: 'AMINA H', contact: '0712000001', guarantor_name: 'G ONE', guarantor_contact: '0713000001', team: 'KONGOWE', payment_expected: 1000, arrears: 0,
        todays_status: 'UNPAID', due_summary: '2-6', snapshot_type: 'today', snapshot_date: '2026-07-24', upload_batch: 'bt', created_at: '2026-07-24T04:00:00Z' },
    ],
    defaulter_snapshots: [],
    followup_status: [
      // owes, has a notice (written with blanks: the REF is compared trimmed)
      { ref: '501', team: 'KONGOWE', full_name: 'MDAIWA A', contact: '0714000501', guarantor_name: 'G A', guarantor_contact: '0715000501', arrears: 90000, rejesho: 9000,
        status: 'Chronic', fu_status: '', ds: '3-12', days_elapsed: 120, updated_at: '2026-07-24T05:00:00Z' },
      // owes, no notice
      { ref: '502', team: 'KONGOWE', full_name: 'MDAIWA B', contact: '0714000502', guarantor_name: 'G B', guarantor_contact: '0715000502', arrears: 50000, rejesho: 5000,
        status: 'Defaulter', fu_status: '', ds: '4-12', days_elapsed: 60, updated_at: '2026-07-24T05:00:00Z' },
      // owes, has a notice, ONE behind (a collection officer's near-win)
      { ref: '503', team: 'KONGOWE', full_name: 'MDAIWA C', contact: '0714000503', guarantor_name: '', guarantor_contact: '', arrears: 20000, rejesho: 4000,
        status: 'Defaulter', fu_status: '', ds: '5-6', days_elapsed: 30, updated_at: '2026-07-24T05:00:00Z' },
      // LEFT the defaulters file (the row stays, blanked): has a notice, is not in default
      { ref: '504', team: 'KONGOWE', full_name: 'ALIYEMALIZA D', contact: '0714000504', guarantor_name: '', guarantor_contact: '', arrears: null, rejesho: 200,
        status: null, fu_status: null, ds: '11-12', days_elapsed: 80, updated_at: '2026-07-20T05:00:00Z' },
      // another team's customer with a notice: never on this officer's list, never in this officer's answer
      { ref: '601', team: 'MBAGALA', full_name: 'WA TIMU NYINGINE', contact: '0714000601', guarantor_name: '', guarantor_contact: '', arrears: 77000, rejesho: 7000,
        status: 'Chronic', fu_status: '', ds: '2-12', days_elapsed: 150, updated_at: '2026-07-24T05:00:00Z' },
    ],
    followup_comments: [],
    loans: [
      { team: 'KONGOWE', stage: 'approved', docket_no: '2-217-110111', track_no: '1', loan_id: '111', full_name: 'AMINA H', contact: '0712000001', principal_amt: 200000,
        approved_date: '2026-07-10', created_at: '2026-07-10T08:00:00Z' },
    ],
    demand_notices: [
      { id: 'n1', ref: ' 501 ', team: 'KONGOWE', full_name: 'MDAIWA A', notice_date: '2026-07-01' },
      { id: 'n2', ref: '503', team: 'KONGOWE', full_name: 'MDAIWA C', notice_date: '2026-07-02' },
      { id: 'n3', ref: '504', team: 'KONGOWE', full_name: 'ALIYEMALIZA D', notice_date: '2026-06-01' },
      { id: 'n4', ref: '111', team: 'KONGOWE', full_name: 'AMINA H', notice_date: '2026-06-02' },     // an EXPECTED customer who once had a notice
      { id: 'n5', ref: '601', team: 'MBAGALA', full_name: 'WA TIMU NYINGINE', notice_date: '2026-07-03' },
    ],
    call_users: [],
    call_logs: [],
    received_payments: [],
    staff_registry: [{ id: 'ST001/2026', name: 'JUMA ISSA', phone: '0712999999', status: 'Active', role: 'Field Officer - KONGOWE' }],
  };
}

/** A registered book whose reads of demand_notices are counted, can be made to fail or come late. */
async function phoneDb(extra = {}, opts = {}) {
  _clearWidgetCache();
  const t = tables();
  if (extra.tables) extra.tables(t);
  const db = fakeDb(t, opts);
  const reads = { n: 0 };
  const real = db.from.bind(db);
  db.mode = { fail: false, delay: 0 };
  db.from = name => {
    const q = real(name);
    if (name !== 'demand_notices') return q;
    reads.n++;
    if (db.mode.fail) q.rejectWith = { code: '57014', message: 'canceling statement due to statement timeout' };
    if (db.mode.delay) { const then = q.then.bind(q); q.then = (res, rej) => new Promise(r => setTimeout(r, db.mode.delay)).then(() => then(res, rej)); }
    return q;
  };
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  await callApi(db, 'api_callRegister', ['dC', '', '', 'COL1', '0788111288'], NOW);
  await callApi(db, 'api_callRegister', ['dL', '', '', 'LEAD1', '0788111222'], NOW);
  return { db, reads };
}
const byRef = rows => Object.fromEntries(rows.map(r => [r.ref, r]));
async function quiet(fn) { const w = console.warn; console.warn = () => {}; try { return await fn(); } finally { console.warn = w; } }

test('THE DEF LIST: a defaulter whose REF has a notice carries dn, one who has none does not, and another team\'s customer is nowhere in the answer', async () => {
  const { db } = await phoneDb();
  const d = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW);
  assert.equal(d.ok, true);
  const r = byRef(d.rows);
  assert.deepEqual(Object.keys(r).sort(), ['501', '502', '503'], 'this officer\'s three defaulters (the blanked row and the other team are not on it)');
  assert.equal(r['501'].dn, 1, 'a notice stored as " 501 " marks the customer 501');
  assert.equal(r['503'].dn, 1);
  assert.equal(r['502'].dn, undefined, 'no notice, no mark');
  assert.equal(d.dnOk, undefined, 'nothing to say: the set was had');
  assert.ok(!JSON.stringify(d).includes('601') && !JSON.stringify(d).includes('WA TIMU'), 'no row, REF or name of another team reached this officer');
});

test('THE EXPECTED LISTS carry no mark (their customers are due to pay, not in default), and for a plain officer they never start the read', async () => {
  const { db, reads } = await phoneDb();
  for (const which of ['today', 'tomorrow']) {
    const d = await callApi(db, 'api_callList', ['d1', which], NOW);
    assert.equal(d.ok, true);
    assert.ok(d.rows.every(r => r.dn === undefined), which + ': no row marked, even customer 111 whose REF has an old notice');
    assert.equal(d.dnOk, undefined);
  }
  assert.equal(reads.n, 0, 'Leo and Kesho cost a plain officer exactly what they cost before: the notice table was not asked');
});

test('A COLLECTION OFFICER\'S NEAR-WINS on Leo (defaulters one instalment behind) are marked, and the expected customers beside them are not', async () => {
  const { db, reads } = await phoneDb();
  const d = await callApi(db, 'api_callList', ['dC', 'today'], NOW);
  assert.equal(d.ok, true);
  const near = d.rows.filter(r => r.sc);
  assert.deepEqual(near.map(r => r.ref), ['503'], 'the one near-win');
  assert.equal(near[0].dn, 1, 'marked: it is a defaulter and its REF has a notice');
  assert.ok(d.rows.filter(r => !r.sc).every(r => r.dn === undefined), 'the day\'s own customers are not marked');
  assert.ok(reads.n >= 1, 'and for this officer the read WAS started, beside the near-wins\' own read');
});

test('THE EXP.DEF LIST (a leader\'s rotation) is a list of defaulters and is marked', async () => {
  const { db } = await phoneDb({ tables: t => {
    t.teams[0] = { ...t.teams[0], gmo: null, manager: null, bike: 'ASHA JUMA', recovery: null };
    t.settings.push({ key: 'ASSIGN_ACTIVE', value: 'BIKE,MANAGER,GMO' }, { key: 'ASSIGN_BUCKET_DAYS', value: '2' });
    const D = (ref, arrears, type, days) => ({ ref, full_name: 'C' + ref, contact: '07140000' + ref, team: 'KONGOWE', arrears, status: 'Defaulter', ds: '2/6', dc: 2, days_elapsed: days,
      disb_date: '2026-07-21', snapshot_type: type, weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'b' + type, created_at: '2026-07-24T04:00:00Z' });
    t.defaulter_snapshots = [D('B1', 1000, 'initial', 1), D('B1', 600, 'current', 1), D('B2', 2000, 'initial', 3), D('B2', 2000, 'current', 3)];
    t.demand_notices.push({ id: 'n9', ref: 'B1', team: 'KONGOWE', full_name: 'CB1', notice_date: '2026-07-05' });
  } });
  const d = await callApi(db, 'api_callList', ['dL', 'expdf', 'team'], NOW);
  assert.equal(d.ok, true);
  const r = byRef(d.rows);
  assert.deepEqual(Object.keys(r).sort(), ['B1', 'B2']);
  assert.equal(r.B1.dn, 1);
  assert.equal(r.B2.dn, undefined);
});

test('SEARCH: a customer the register says OWES is marked when their REF has a notice; one who left the file, an expected customer and a loan are not', async () => {
  const { db } = await phoneDb();
  const owes = await callApi(db, 'api_callFind', ['d1', 'MDAIWA A'], NOW);
  assert.equal(owes.ok, true);
  const a = owes.rows.find(r => r.ref === '501');
  assert.ok(a && a.noBook === false, 'found, and the register\'s own figures are on the row (it owes)');
  assert.equal(a.dn, 1);
  const left = await callApi(db, 'api_callFind', ['d1', 'ALIYEMALIZA'], NOW);
  const l = left.rows.find(r => r.ref === '504');
  assert.ok(l, 'found');
  assert.equal(l.dn, undefined, 'a customer who has LEFT the defaulters file is not in default, whatever notice they once had');
  const loan = await callApi(db, 'api_callFind', ['d1', 'AMINA'], NOW);
  assert.ok(loan.rows.length >= 1);
  assert.ok(loan.rows.every(r => r.dn === undefined), 'a loan or an expected customer carries none');
});

test('A WARM PROCESS READS NOTHING: the second list, the other handsets\' lists and the search after it never ask the table again', async () => {
  const { db, reads } = await phoneDb();
  await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW);
  const after1 = reads.n;
  assert.equal(after1, 1, 'one read (one page: the table is small)');
  for (let i = 0; i < 20; i++) await callApi(db, 'api_callList', [i % 2 ? 'dL' : 'd1', i % 3 ? 'defaulters' : 'expdf'], NOW + i * 1000);
  await callApi(db, 'api_callFind', ['d1', 'MDAIWA A'], NOW + 30000);
  assert.equal(reads.n, after1, 'twenty-one more requests, no more reads');
});

test('A THOUSAND HANDSETS AT ONCE ARE ONE READ', async () => {
  const { db, reads } = await phoneDb();
  db.mode.delay = 40;
  const all = await Promise.all(Array.from({ length: 60 }, (_, i) => callApi(db, 'api_callList', [i % 2 ? 'd1' : 'dL', 'defaulters'], NOW)));
  assert.ok(all.every(d => d.ok), 'every list answered');
  assert.equal(reads.n, 1, 'one read of the table for sixty lists in flight together: ' + reads.n);
  assert.ok(all.filter(d => d.rows.length).every(d => d.rows.some(r => r.dn === 1)), 'and every one that has a customer with a notice has it marked');
});

test('A READ THAT FAILS NEVER FAILS A LIST: the rows are as they were, nothing is marked, the list says dnOk false, and the table is left alone for a minute', async () => {
  const { db, reads } = await phoneDb();
  db.mode.fail = true;
  const d = await quiet(() => callApi(db, 'api_callList', ['d1', 'defaulters'], NOW));
  assert.equal(d.ok, true);
  assert.deepEqual(d.rows.map(r => r.ref).sort(), ['501', '502', '503'], 'the same three customers');
  assert.ok(d.rows.every(r => r.dn === undefined), 'none marked');
  assert.equal(d.dnOk, false, 'and the list SAYS the mark could not be had');
  await quiet(() => new Promise(r => setTimeout(r, 1700)));          // the read goes on behind the list (two waits of the database helper) and gives up
  const n = reads.n;
  const again = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW + 20000);
  assert.equal(again.dnOk, false);
  assert.equal(reads.n, n, 'inside the minute the failing table is not asked again');
  db.mode.fail = false;
  const later = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW + 70000);
  assert.equal(later.dnOk, undefined);
  assert.equal(byRef(later.rows)['501'].dn, 1, 'after the minute it works again');
});

test('A SEARCH WHOSE SET CANNOT BE HAD goes out unmarked and says so', async () => {
  const { db } = await phoneDb();
  db.mode.fail = true;
  const d = await quiet(() => callApi(db, 'api_callFind', ['d1', 'MDAIWA A'], NOW));
  assert.equal(d.ok, true);
  assert.ok(d.rows.find(r => r.ref === '501'), 'found all the same');
  assert.equal(d.rows.find(r => r.ref === '501').dn, undefined);
  assert.equal(d.dnOk, false);
});

test('THE WAIT IS BOUNDED: a notice read slower than the budget costs the list at most the budget, the list says dnOk false, and the NEXT list finds the set warm', async () => {
  const { db, reads } = await phoneDb();
  db.mode.delay = 900;
  const t = Date.now();
  const d = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW);
  const waited = Date.now() - t;
  assert.equal(d.ok, true);
  assert.equal(d.dnOk, false);
  assert.ok(waited < 700, 'the list did not wait for the slow read: ' + waited + ' ms');
  await new Promise(r => setTimeout(r, 1100));                         // the read the list started finishes and fills the cache
  const next = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW + 1000);
  assert.equal(next.dnOk, undefined);
  assert.equal(byRef(next.rows)['501'].dn, 1);
  assert.equal(reads.n, 1, 'one read in all');
});

test('THE READ RUNS BESIDE THE LIST\'S OWN READS, NOT AFTER THEM: with the register and the notice table each 260 ms slow, the Def list takes about one of them, and is marked', async () => {
  const { db } = await phoneDb();
  const real = db.from;
  db.from = name => {
    const q = real(name);
    if (name === 'followup_status') { const then = q.then.bind(q); q.then = (res, rej) => new Promise(r => setTimeout(r, 260)).then(() => then(res, rej)); }
    return q;
  };
  db.mode.delay = 260;
  const t = Date.now();
  const d = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW);
  const took = Date.now() - t;
  assert.equal(d.ok, true);
  assert.equal(d.dnOk, undefined, 'the set arrived with the register: nothing to say');
  assert.equal(byRef(d.rows)['501'].dn, 1, 'and the list is marked');
  assert.ok(took < 480, 'the two reads overlapped: ' + took + ' ms (one after the other would be over 520)');
});

test('A BOOK WITH NO demand_notices TABLE has no notices: the lists answer, nothing is marked, and nothing is said', async () => {
  const { db } = await phoneDb({}, { missingTables: ['demand_notices'] });
  const d = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW);
  assert.equal(d.ok, true);
  assert.ok(d.rows.length === 3 && d.rows.every(r => r.dn === undefined));
  assert.equal(d.dnOk, undefined, 'a missing table is not a failure');
});

test('A SEARCH THAT FINDS NO DEFAULTER\'S RECORD (a loan, an expected customer) NEVER STARTS THE READ', async () => {
  const { db, reads } = await phoneDb();
  const d = await callApi(db, 'api_callFind', ['d1', 'AMINA'], NOW);
  assert.equal(d.ok, true);
  assert.ok(d.rows.length >= 1, 'the customer was found');
  assert.ok(d.rows.every(r => r.src !== 'DEF'), 'and none of what was found is a defaulter\'s record');
  assert.equal(reads.n, 0, 'the notice table was not asked');
});

test('SYNC, BOOT, THE BELL AND A CUSTOMER\'S HISTORY NEVER ASK THE NOTICE TABLE (the paths that never slow down)', async () => {
  const { db, reads } = await phoneDb();
  const sync = await callApi(db, 'api_callSync', ['d1', [{ phone: '0714000501', date: '2026-07-24', ts: 1, duration: 60, outcome: 'CONNECTED' }]], NOW);
  assert.equal(sync.ok, true);
  await callApi(db, 'api_callBoot', ['d1'], NOW);
  await callApi(db, 'api_callNotifications', ['d1'], NOW);
  await callApi(db, 'api_callComments', ['d1', '501'], NOW);
  assert.equal(reads.n, 0, 'none of them read demand_notices');
});

test('THE CALL PATH\'S CODE: the notice read is started in exactly the four places a mark can appear, and /api/upload does not call it', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../api/_lib/call-core.js', import.meta.url), 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, m => '');
  assert.equal((code.match(/noticeRefsAsk\(/g) || []).length, 2, 'noticeRefsAsk is called in two places (the list holder and the search)');
  assert.equal((code.match(/dn\.start\(\)/g) || []).length, 4, 'and the list starts it in four: the Def branch, the Exp.Def branch, the near-wins and the wrapper that awaits it');
  const upload = fs.readFileSync(new URL('../api/upload.js', import.meta.url), 'utf8');
  assert.ok(!/notice-marks|noticeRefsAsk|noticeSetWithin|markInPlace|markedCopy|demand_notices'\)\.select\('ref'\)/.test(upload), '/api/upload names none of it');
});
