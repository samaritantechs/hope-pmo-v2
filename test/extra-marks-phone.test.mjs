/* THE CIRCLED 18 ON THE PHONE (handbook Part 179), through the real call dispatch against the fake PostgREST.

     "add a 18 in a cycle icon so as to notice extra followeiup customers by just card / So a costomer could have even the two cycles behind of name
      if both are to be there" -- the owner, 30 Nov 2026

   What is held: the rows of a DEFAULTERS list carry `x18: 1` when the customer is in Extra followup (their chronic date is OLDER than the line, or they have a checklist), beside
   the d (`dn: 1`) when they have both; the Expected rows, a customer who left the file and a loan not yet started do not; a warm process asks nothing; sixty handsets are one call;
   a call that fails, or is late, never fails or holds up a list (it goes out as it was and says xOk: false, and the d is untouched by it); where db/RUN-ME-096 is not run the
   lists are exactly as they were and say nothing; sync, boot, the bell and a customer's history never ask. The set itself (its TTL, its sharing, its pause) is held by
   test/extra-marks.test.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakeDb } from './fake-db.mjs';
import { EXTRA_FOLLOWUP_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callApi, _clearWidgetCache } = await import('../api/_lib/call-core.js');
const { extraRefsAsk } = await import('../api/_lib/extra-marks.js');

const NOW = Date.parse('2026-07-24T09:00:00Z');   // Friday noon EAT: the line is 2025-01-24 (the same day eighteen months ago)

function tables() {
  const deck = (ref, chronic, team = 'KONGOWE') => ({ ref, full_name: 'C' + ref, contact: '07140000' + ref, team, arrears: 1000, status: 'Chronic', ds: '3-12', dc: 2, days_elapsed: 500,
    chronic_date: chronic, snapshot_type: 'current', weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'bcur', created_at: '2026-07-24T04:00:00Z' });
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
    /* THE LATEST CURRENT DECK, which is where "old" is read from: 501 is old (2025-01-01); 502 is not (2026-05-01) but HAS A CHECKLIST (the case below); 503 is exactly ON the line
       (2025-01-24): the day itself is not over it; 601 is old and another team's, in the set and never on this officer's rows. 504 is not on the deck (it left the file) and has a checklist. */
    defaulter_snapshots: [deck('501', '2025-01-01'), deck('502', '2026-05-01'), deck('503', '2025-01-24'), deck('601', '2024-01-01', 'MBAGALA')],
    writeoff_cases: [{ ref: '502', team: 'KONGOWE' }, { ref: ' 504 ', team: 'KONGOWE' }, { ref: '505', team: 'KONGOWE' }],
    followup_status: [
      { ref: '501', team: 'KONGOWE', full_name: 'MDAIWA A', contact: '0714000501', guarantor_name: 'G A', guarantor_contact: '0715000501', arrears: 90000, rejesho: 9000,
        status: 'Chronic', fu_status: '', ds: '3-12', days_elapsed: 500, updated_at: '2026-07-24T05:00:00Z' },
      { ref: '502', team: 'KONGOWE', full_name: 'MDAIWA B', contact: '0714000502', guarantor_name: 'G B', guarantor_contact: '0715000502', arrears: 50000, rejesho: 5000,
        status: 'Defaulter', fu_status: '', ds: '4-12', days_elapsed: 60, updated_at: '2026-07-24T05:00:00Z' },
      { ref: '503', team: 'KONGOWE', full_name: 'MDAIWA C', contact: '0714000503', guarantor_name: '', guarantor_contact: '', arrears: 20000, rejesho: 4000,
        status: 'Defaulter', fu_status: '', ds: '5-6', days_elapsed: 30, updated_at: '2026-07-24T05:00:00Z' },
      // LEFT the defaulters file (the row stays, blanked): has a checklist, is not in default
      { ref: '504', team: 'KONGOWE', full_name: 'ALIYEMALIZA D', contact: '0714000504', guarantor_name: '', guarantor_contact: '', arrears: null, rejesho: 200,
        status: null, fu_status: null, ds: '11-12', days_elapsed: 80, updated_at: '2026-07-20T05:00:00Z' },
      // LEFT the file too, and its name is one a search for the owing customers' name finds: in the set (a checklist), not in default
      { ref: '505', team: 'KONGOWE', full_name: 'MDAIWA ALIYEMALIZA E', contact: '0714000505', guarantor_name: '', guarantor_contact: '', arrears: null, rejesho: 200,
        status: null, fu_status: null, ds: '11-12', days_elapsed: 80, updated_at: '2026-07-20T05:00:00Z' },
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
    ],
    call_users: [],
    call_logs: [],
    received_payments: [],
    staff_registry: [{ id: 'ST001/2026', name: 'JUMA ISSA', phone: '0712999999', status: 'Active', role: 'Field Officer - KONGOWE' }],
  };
}

/** A registered book whose calls of the 18's function are counted, can be made to fail or come late. `rpc: false` is a database where db/RUN-ME-096 has NOT been run. */
async function phoneDb(extra = {}, { rpc = true } = {}) {
  _clearWidgetCache();
  const t = tables();
  if (extra.tables) extra.tables(t);
  const db = fakeDb(t, rpc ? { rpc: EXTRA_FOLLOWUP_RPC } : {});
  const calls = { n: 0 };
  const realRpc = db.rpc.bind(db);
  db.mode = { fail: false, delay: 0 };
  db.rpc = (name, args) => {
    if (name !== 'extra_followup_refs') return realRpc(name, args);
    calls.n++;
    if (db.mode.reject) return Promise.reject(db.mode.error);
    if (db.mode.fail) return Promise.resolve({ data: null, error: db.mode.error || { code: '57014', message: 'canceling statement due to statement timeout' } });
    const p = realRpc(name, args);
    return db.mode.delay ? new Promise(r => setTimeout(r, db.mode.delay)).then(() => p) : p;
  };
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  await callApi(db, 'api_callRegister', ['dC', '', '', 'COL1', '0788111288'], NOW);
  await callApi(db, 'api_callRegister', ['dL', '', '', 'LEAD1', '0788111222'], NOW);
  return { db, calls };
}
const byRef = rows => Object.fromEntries(rows.map(r => [r.ref, r]));
async function quiet(fn) { const w = console.warn; console.warn = () => {}; try { return await fn(); } finally { console.warn = w; } }
const codeOf = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test('THE DEF LIST: a customer in Extra followup wears x18 (an old chronic date, or a checklist); the line itself does not; the d and the 18 ride on one row; another team\'s customer is nowhere', async () => {
  const { db } = await phoneDb();
  const d = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW);
  assert.equal(d.ok, true);
  const r = byRef(d.rows);
  assert.deepEqual(Object.keys(r).sort(), ['501', '502', '503'], 'this officer\'s three defaulters');
  assert.equal(r['501'].x18, 1, 'older than the line: in Extra followup');
  assert.equal(r['501'].dn, 1, 'and it has a demand notice too: BOTH marks on the one row ("a customer could have even the two cycles")');
  assert.equal(r['502'].x18, 1, 'not old, but it has a checklist: in Extra followup');
  assert.equal(r['502'].dn, undefined, 'no notice: the 18 alone');
  assert.equal(r['503'].x18, undefined, 'chronic date exactly ON the line (2025-01-24): the day itself is not over it');
  assert.equal(r['503'].dn, 1, 'its notice is its own business: the d alone');
  assert.equal(d.xOk, undefined, 'nothing to say: the set was had');
  assert.equal(d.dnOk, undefined);
  assert.ok(!JSON.stringify(d).includes('601') && !JSON.stringify(d).includes('WA TIMU'), 'nothing of another team reached this officer, though 601 is in the set (it is old)');
});

test('THE MARK SAYS ONLY THAT THE CUSTOMER IS IN EXTRA FOLLOWUP: the row gains exactly one field, and no word of why', async () => {
  const { db } = await phoneDb();
  const plain = await phoneDb({}, { rpc: false });
  const marked = byRef((await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW)).rows);
  const bare = byRef((await callApi(plain.db, 'api_callList', ['d1', 'defaulters'], NOW)).rows);
  for (const ref of ['501', '502']) {
    const { x18, ...rest } = marked[ref];
    assert.equal(x18, 1);
    assert.deepEqual(rest, bare[ref], ref + ': the marked row is the plain row plus x18, nothing else changed');
  }
  const wire = JSON.stringify(marked);
  assert.ok(!/write.?off|written off|kufuta|chronic_date|checklist/i.test(wire.replace(/"status":"Chronic"/g, '')), 'no word of the write-off, of the line or of the checklist in what a phone is sent');
});

test('THE EXPECTED LISTS carry no 18 (their customers are due to pay, not in default), and for a plain officer they never ask for the set', async () => {
  const { db, calls } = await phoneDb();
  for (const which of ['today', 'tomorrow']) {
    const d = await callApi(db, 'api_callList', ['d1', which], NOW);
    assert.equal(d.ok, true);
    assert.ok(d.rows.every(r => r.x18 === undefined), which + ': no row marked');
    assert.equal(d.xOk, undefined);
  }
  assert.equal(calls.n, 0, 'Leo and Kesho cost a plain officer exactly what they cost before: the function was not asked');
});

test('A COLLECTION OFFICER\'S NEAR-WINS on Leo are marked, and the expected customers beside them are not', async () => {
  const { db, calls } = await phoneDb({ tables: t => { t.defaulter_snapshots.find(r => r.ref === '503').chronic_date = '2024-12-31'; } });   // 503 is old now
  const d = await callApi(db, 'api_callList', ['dC', 'today'], NOW);
  assert.equal(d.ok, true);
  const near = d.rows.filter(r => r.sc);
  assert.deepEqual(near.map(r => r.ref), ['503'], 'the one near-win');
  assert.equal(near[0].x18, 1);
  assert.equal(near[0].dn, 1, 'and its notice');
  assert.ok(d.rows.filter(r => !r.sc).every(r => r.x18 === undefined), 'the day\'s own customers are not marked');
  assert.equal(calls.n, 1, 'for this officer the set WAS asked, once, beside the near-wins\' own read');
});

test('THE EXP.DEF LIST (a leader\'s rotation) is a list of defaulters and is marked', async () => {
  const { db } = await phoneDb({ tables: t => {
    t.teams[0] = { ...t.teams[0], gmo: null, manager: null, bike: 'ASHA JUMA', recovery: null };
    t.settings.push({ key: 'ASSIGN_ACTIVE', value: 'BIKE,MANAGER,GMO' }, { key: 'ASSIGN_BUCKET_DAYS', value: '2' });
    const D = (ref, arrears, type, days, chronic) => ({ ref, full_name: 'C' + ref, contact: '07140000' + ref, team: 'KONGOWE', arrears, status: 'Defaulter', ds: '2/6', dc: 2, days_elapsed: days,
      disb_date: '2026-07-21', chronic_date: chronic, snapshot_type: type, weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'b' + type, created_at: '2026-07-24T04:00:00Z' });
    t.defaulter_snapshots = [D('B1', 1000, 'initial', 1, '2025-01-01'), D('B1', 600, 'current', 1, '2025-01-01'), D('B2', 2000, 'initial', 3, '2026-05-01'), D('B2', 2000, 'current', 3, '2026-05-01')];
  } });
  const d = await callApi(db, 'api_callList', ['dL', 'expdf', 'team'], NOW);
  assert.equal(d.ok, true);
  const r = byRef(d.rows);
  assert.deepEqual(Object.keys(r).sort(), ['B1', 'B2']);
  assert.equal(r.B1.x18, 1, 'B1\'s chronic date is older than the line');
  assert.equal(r.B2.x18, undefined);
});

test('SEARCH: a customer the register says OWES is marked when they are in Extra followup; one who left the file (even with a checklist), an expected customer and a loan are not', async () => {
  const { db } = await phoneDb();
  const owes = await callApi(db, 'api_callFind', ['d1', 'MDAIWA A'], NOW);
  assert.equal(owes.ok, true);
  const a = owes.rows.find(r => r.ref === '501');
  assert.ok(a && a.noBook === false, 'found, with the register\'s own figures (it owes)');
  assert.equal(a.x18, 1);
  assert.equal(a.dn, 1);
  const left = await callApi(db, 'api_callFind', ['d1', 'ALIYEMALIZA'], NOW);
  const l = left.rows.find(r => r.ref === '504');
  assert.ok(l, 'found');
  assert.equal(l.x18, undefined, 'a customer who has LEFT the defaulters file is not in default: no 18, though a checklist of theirs is in the set');
  const loan = await callApi(db, 'api_callFind', ['d1', 'AMINA'], NOW);
  assert.ok(loan.rows.length >= 1);
  assert.ok(loan.rows.every(r => r.x18 === undefined), 'a loan or an expected customer carries none');
  // one search that finds owing customers AND one who left the file (505 is in the set by its checklist): only those who owe are marked
  const mixed = await callApi(db, 'api_callFind', ['d1', 'MDAIWA'], NOW);
  const m = byRef(mixed.rows);
  assert.equal(m['501'].x18, 1, 'the owing customer in Extra followup is marked');
  assert.ok(m['505'], 'and the customer who left the file is in the same answer');
  assert.equal(m['505'].x18, undefined, 'but is not marked: not in default, whatever a checklist of theirs says');
});

test('A WARM PROCESS ASKS NOTHING: the second list, the other handsets\' lists and the search after it never call the function again', async () => {
  const { db, calls } = await phoneDb();
  await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW);
  assert.equal(calls.n, 1, 'one call');
  for (let i = 0; i < 20; i++) await callApi(db, 'api_callList', [i % 2 ? 'dL' : 'd1', i % 3 ? 'defaulters' : 'expdf'], NOW + i * 1000);
  await callApi(db, 'api_callFind', ['d1', 'MDAIWA A'], NOW + 30000);
  assert.equal(calls.n, 1, 'twenty-one more requests, no more calls');
});

test('SIXTY HANDSETS AT ONCE ARE ONE CALL', async () => {
  const { db, calls } = await phoneDb();
  db.mode.delay = 40;
  const all = await Promise.all(Array.from({ length: 60 }, (_, i) => callApi(db, 'api_callList', [i % 2 ? 'd1' : 'dL', 'defaulters'], NOW)));
  assert.ok(all.every(d => d.ok), 'every list answered');
  assert.equal(calls.n, 1, 'one call for sixty lists in flight together: ' + calls.n);
  assert.ok(all.filter(d => d.rows.length).every(d => d.rows.some(r => r.x18 === 1)), 'and every one that has a customer in Extra followup has it marked');
});

test('A CALL THAT FAILS NEVER FAILS A LIST: the rows are as they were, nothing is marked, the list says xOk false, the d is untouched, and the function is left alone for a minute', async () => {
  const { db, calls } = await phoneDb();
  db.mode.fail = true;
  const d = await quiet(() => callApi(db, 'api_callList', ['d1', 'defaulters'], NOW));
  assert.equal(d.ok, true);
  assert.deepEqual(d.rows.map(r => r.ref).sort(), ['501', '502', '503'], 'the same three customers');
  assert.ok(d.rows.every(r => r.x18 === undefined), 'none marked with the 18');
  assert.equal(d.xOk, false, 'and the list SAYS the 18 could not be had');
  assert.equal(d.dnOk, undefined, 'the d is a different set and was had');
  assert.equal(byRef(d.rows)['501'].dn, 1, 'its mark is on the row');
  const n = calls.n;
  const again = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW + 20000);
  assert.equal(again.xOk, false);
  assert.equal(calls.n, n, 'inside the minute the failing function is not asked again');
  db.mode.fail = false;
  const later = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW + 70000);
  assert.equal(later.xOk, undefined);
  assert.equal(byRef(later.rows)['501'].x18, 1, 'after the minute it works again');
});

test('A FAILURE THAT CANNOT BE TURNED INTO WORDS never fails a list or a search (an object with no prototype, a toString that throws, a message that throws): the rows are as they were, xOk false, ONE call inside the minute, no promise left rejected', async () => {
  const weird = () => [Object.create(null), { toString: 1 }, { get message() { throw new Error('no words'); } }];
  const unhandled = [];
  const onUnhandled = e => unhandled.push(e);
  process.on('unhandledRejection', onUnhandled);
  try {
    for (const reject of [false, true]) {
      for (const value of weird()) {
        const { db, calls } = await phoneDb();
        db.mode.fail = !reject; db.mode.reject = reject; db.mode.error = value;
        const label = (reject ? 'thrown ' : 'returned ') + Object.prototype.toString.call(value);
        const d = await quiet(() => callApi(db, 'api_callList', ['d1', 'defaulters'], NOW));
        assert.equal(d.ok, true, label + ': the list answered');
        assert.deepEqual(d.rows.map(r => r.ref).sort(), ['501', '502', '503'], label + ': the same three customers');
        assert.ok(d.rows.every(r => r.x18 === undefined), label + ': none marked');
        assert.equal(d.xOk, false, label + ': and it says so');
        const f = await quiet(() => callApi(db, 'api_callFind', ['d1', 'MDAIWA A'], NOW + 1000));
        assert.equal(f.ok, true, label + ': the search answered');
        assert.equal(f.xOk, false);
        assert.equal(calls.n, 1, label + ': one call inside the minute');
      }
    }
    await new Promise(r => setTimeout(r, 30));
    assert.deepEqual(unhandled, [], 'no promise was left rejected');
  } finally { process.off('unhandledRejection', onUnhandled); }
});

test('BOTH SETS SLOW: with the d\'s read and the 18\'s call each 900 ms late, a Def list and a search cost the handset about ONE budget, never the two added (CLAUDE.md section 1), and both marks say they are missing', async () => {
  const slowBoth = async () => {
    const { db } = await phoneDb();
    const real = db.from;
    db.from = name => {
      const q = real(name);
      if (name === 'demand_notices') { const then = q.then.bind(q); q.then = (res, rej) => new Promise(r => setTimeout(r, 900)).then(() => then(res, rej)); }
      return q;
    };
    db.mode.delay = 900;
    return db;
  };
  for (const [what, fn, args] of [['the Def list', 'api_callList', ['d1', 'defaulters']], ['the search', 'api_callFind', ['d1', 'MDAIWA A']]]) {
    const db = await slowBoth();
    const t = Date.now();
    const d = await callApi(db, fn, args, NOW);
    const waited = Date.now() - t;
    assert.equal(d.ok, true, what);
    assert.equal(d.dnOk, false, what + ': the d says it is missing');
    assert.equal(d.xOk, false, what + ': the 18 says it is missing');
    assert.ok(waited < 520, what + ' waited for both slow sets ' + waited + ' ms: the two waits are one after the other (two budgets would be over 600)');
  }
});

test('AN EXPECTED CUSTOMER WHOSE REF IS IN THE SET IS NOT MARKED: the 18 goes on the defaulters of a list, never on the customers due to pay', async () => {
  // 111 is due to pay today and tomorrow (the expected sheet) AND is old on the deck; 503 is a near-win that is old as well
  const { db } = await phoneDb({ tables: t => {
    t.defaulter_snapshots.find(r => r.ref === '503').chronic_date = '2024-12-31';
    t.repayment_snapshots[0].due_summary = '5-6';          // one count from done: the rule that narrows a collection officer's list keeps this customer
    t.defaulter_snapshots.push({ ref: '111', full_name: 'C111', contact: '0712000001', team: 'KONGOWE', arrears: 0, status: 'Chronic', ds: '3-12', dc: 2, days_elapsed: 500,
      chronic_date: '2024-01-01', snapshot_type: 'current', weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'bcur', created_at: '2026-07-24T04:00:00Z' });
  } });
  const set = (await extraRefsAsk(db, NOW)).set;
  assert.ok(set.has('111') && set.has('503'), 'precondition: the expected customer is in the set, so only the list\'s rule keeps the 18 off them');
  // Leo (today); Kesho takes the same code path and the fixture holds no sheet for tomorrow
  const d = await callApi(db, 'api_callList', ['dC', 'today'], NOW);
  assert.equal(d.ok, true);
  const mine = d.rows.filter(r => !r.sc);
  assert.ok(mine.some(r => r.ref === '111'), 'the expected customer is on the list');
  assert.ok(mine.every(r => r.x18 === undefined), 'no expected customer wears the 18');
  assert.equal(d.rows.find(r => r.ref === '503' && r.sc).x18, 1, 'the near-win beside them does');
});

test('A SEARCH WHOSE SET CANNOT BE HAD goes out unmarked and says so', async () => {
  const { db } = await phoneDb();
  db.mode.fail = true;
  const d = await quiet(() => callApi(db, 'api_callFind', ['d1', 'MDAIWA A'], NOW));
  assert.equal(d.ok, true);
  assert.equal(d.rows.find(r => r.ref === '501').x18, undefined);
  assert.equal(d.rows.find(r => r.ref === '501').dn, 1, 'the d is still there');
  assert.equal(d.xOk, false);
});

test('THE WAIT IS BOUNDED: a call slower than the budget costs the list at most the budget, the list says xOk false, and the NEXT list finds the set warm', async () => {
  const { db, calls } = await phoneDb();
  db.mode.delay = 900;
  const t = Date.now();
  const d = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW);
  const waited = Date.now() - t;
  assert.equal(d.ok, true);
  assert.equal(d.xOk, false);
  assert.ok(waited < 700, 'the list did not wait for the slow call: ' + waited + ' ms');
  await new Promise(r => setTimeout(r, 1100));                         // the call the list started finishes and fills the cache
  const next = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW + 1000);
  assert.equal(next.xOk, undefined);
  assert.equal(byRef(next.rows)['501'].x18, 1);
  assert.equal(calls.n, 1, 'one call in all');
});

test('THE CALL RUNS BESIDE THE LIST\'S OWN READS, NOT AFTER THEM: with the register and the function each 260 ms slow, the Def list takes about one of them, and is marked', async () => {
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
  assert.equal(d.xOk, undefined, 'the set arrived with the register: nothing to say');
  assert.equal(byRef(d.rows)['501'].x18, 1, 'and the list is marked');
  assert.ok(took < 480, 'the two overlapped: ' + took + ' ms (one after the other would be over 520)');
});

test('THE SEARCH STARTS BOTH ASKS BESIDE ITS OWN READ OF THE REGISTER, NOT AFTER IT (a second read: only the Def list was held to this): with that read, the function and the d\'s read each 260 ms slow, a search that finds a defaulter takes about one of them, and is marked with both', async () => {
  const { db } = await phoneDb();
  // warm the phone's index with a search that finds no defaulter's record (it never asks for either set), so that what is slow below is the search's OWN read of the register
  const warm = await callApi(db, 'api_callFind', ['d1', 'AMINA'], NOW);
  assert.equal(warm.ok, true);
  const real = db.from;
  db.from = name => {
    const q = real(name);
    if (name === 'followup_status' || name === 'demand_notices') { const then = q.then.bind(q); q.then = (res, rej) => new Promise(r => setTimeout(r, 260)).then(() => then(res, rej)); }
    return q;
  };
  db.mode.delay = 260;
  const t = Date.now();
  const d = await callApi(db, 'api_callFind', ['d1', 'MDAIWA A'], NOW);
  const took = Date.now() - t;
  assert.equal(d.ok, true);
  const a = d.rows.find(r => r.ref === '501');
  assert.ok(a && a.noBook === false, 'found, with the register\'s own figures (it owes)');
  assert.equal(a.x18, 1, 'the 18 arrived with the register');
  assert.equal(a.dn, 1, 'and the d');
  assert.equal(d.xOk, undefined, 'nothing to say about the 18');
  assert.equal(d.dnOk, undefined, 'nothing to say about the d');
  assert.ok(took < 480, 'the three overlapped: ' + took + ' ms (the register read and then either ask would be over 520)');
});

test('WHERE db/RUN-ME-096 IS NOT RUN the lists are exactly as they were: nothing is drawn, nothing is said, and the d still works', async () => {
  const { db, calls } = await phoneDb({}, { rpc: false });
  const d = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW);
  assert.equal(d.ok, true);
  assert.ok(d.rows.length === 3 && d.rows.every(r => r.x18 === undefined), 'no 18 anywhere');
  assert.equal(d.xOk, undefined, 'a function that is not installed is not a failure of the list (the Write-off tab names the file)');
  assert.equal(byRef(d.rows)['501'].dn, 1, 'the d is unaffected');
  assert.equal(calls.n, 1, 'asked once, found missing, and then remembered for five minutes');
  await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW + 60000);
  assert.equal(calls.n, 1, 'not asked again inside the five minutes');
});

test('A SEARCH THAT FINDS NO DEFAULTER\'S RECORD (a loan, an expected customer) NEVER ASKS FOR THE SET', async () => {
  const { db, calls } = await phoneDb();
  const d = await callApi(db, 'api_callFind', ['d1', 'AMINA'], NOW);
  assert.equal(d.ok, true);
  assert.ok(d.rows.length >= 1, 'the customer was found');
  assert.ok(d.rows.every(r => r.src !== 'DEF'), 'and none of what was found is a defaulter\'s record');
  assert.equal(calls.n, 0, 'the function was not asked');
});

test('SYNC, BOOT, THE BELL AND A CUSTOMER\'S HISTORY NEVER ASK FOR THE SET (the paths that never slow down)', async () => {
  const { db, calls } = await phoneDb();
  const sync = await callApi(db, 'api_callSync', ['d1', [{ phone: '0714000501', date: '2026-07-24', ts: 1, duration: 60, outcome: 'CONNECTED' }]], NOW);
  assert.equal(sync.ok, true);
  await callApi(db, 'api_callBoot', ['d1'], NOW);
  await callApi(db, 'api_callNotifications', ['d1'], NOW);
  await callApi(db, 'api_callComments', ['d1', '501'], NOW);
  assert.equal(calls.n, 0, 'none of them called the function');
});

test('THE CALL PATH\'S CODE: the set is asked for in exactly the two places a mark can appear (the list holder and the search); /api/upload, /api/call and the bell know nothing of it; and no staff-unsafe word is in the module', () => {
  const core = codeOf('api/_lib/call-core.js');
  assert.equal((core.match(/extraRefsAsk\(/g) || []).length, 2, 'extraRefsAsk is called in two places: the list holder\'s start() and the search');
  assert.equal((core.match(/dn\.start\(\)/g) || []).length, 4, 'start() is called in the same four places as before: the d and the 18 ride together');
  for (const f of ['api/upload.js', 'api/call.js', 'api/_lib/notify.js']) assert.ok(!/extra-marks|extraRefsAsk|extraSetWithin|markExtraInPlace|extra_followup_refs/.test(codeOf(f)), f + ' names none of it');
  for (const f of ['api/_lib/extra-marks.js', 'api/_lib/old-line.js']) {
    assert.ok(!/write.?off|written off|kufuta/i.test(codeOf(f)), f + ': no word of the write-off in the code a phone\'s request runs (comments aside)');
  }
});
