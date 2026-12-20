// The HOPE Calls backend, end to end against the mutation-capable fake PostgREST:
// register (officer + leader + phone-keyed re-register), scoped lists with called-today
// flags, sync with primary-key dedup and portfolio matching, the daily-summary strip
// (which must agree with buildDashboard by construction), comments, and leader reports.
// Clock pinned to Friday 2026-07-24 noon EAT unless a test says otherwise.

import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';
import { CALL_REPORT_RPC, EXPECTED_PHONE_WINDOW_RPC, SNAPSHOT_TOTALS_RPC, DEFAULTER_GHOST_ROWS_RPC, CALLED_PHONES_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callApi, pnorm, dsFmt, reportCoreForPortal, boardRowsFromLogs, callRollupRows } = await import('../api/_lib/call-core.js');

const NOW = Date.parse('2026-07-24T09:00:00Z');   // Friday noon EAT
const T1 = Date.parse('2026-07-24T05:00:00Z');    // this morning EAT -- calls synced below

function makeTables() {
  return {
    teams: [
      { team: 'KONGOWE', opm: null, recovery: 'ASHA JUMA', gmo: null, manager: 'BOB M', credit: null, expected: null, bike: null, team_code: 'KON123' },
      { team: 'MBAGALA', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'MBA456' },
    ],
    access_codes: [
      { code: 'LEAD1', name: 'ASHA JUMA', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: [] },
      { code: 'ADMIN1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] },   // ALL teams
    ],
    /* These fixtures describe a normal, open deployment (the open/closed switch is ON); the closed case has its own test below. */
    settings: [{ key: 'SALES_TARGET_MONTHLY', value: '4000000' }, { key: 'SYSTEM_OPEN', value: 'YES' }],
    repayment_snapshots: [
      { ref: '111', full_name: 'AMINA H', contact: '0712000001', guarantor_name: 'G ONE', guarantor_contact: '0713000001', team: 'KONGOWE', payment_expected: 1000, arrears: 0, todays_status: 'UNPAID', due_summary: '2/6', snapshot_type: 'today', snapshot_date: '2026-07-24', upload_batch: 'b1', created_at: '2026-07-24T04:00:00Z' },
      { ref: '222', full_name: 'PILI S', contact: '0712000002', guarantor_name: '', guarantor_contact: '', team: 'KONGOWE', payment_expected: 500, arrears: 0, todays_status: 'PAID', due_summary: '3/6', snapshot_type: 'today', snapshot_date: '2026-07-24', upload_batch: 'b1', created_at: '2026-07-24T04:00:00Z' },
      { ref: '333', full_name: 'OTHER TEAM', contact: '0712000003', guarantor_name: '', guarantor_contact: '', team: 'MBAGALA', payment_expected: 800, arrears: 0, todays_status: 'UNPAID', due_summary: '', snapshot_type: 'today', snapshot_date: '2026-07-24', upload_batch: 'b1', created_at: '2026-07-24T04:00:00Z' },
      { ref: '444', full_name: 'KESHO K', contact: '0712000004', guarantor_name: '', guarantor_contact: '', team: 'KONGOWE', payment_expected: 700, arrears: 0, todays_status: '', due_summary: '', snapshot_type: 'tomorrow', snapshot_date: '2026-07-24', upload_batch: 'b2', created_at: '2026-07-24T04:00:00Z' },
      // Thursday's today-snapshot: Friday's recovery denominator (yesterday basis)
      { ref: '111', full_name: 'AMINA H', contact: '0712000001', guarantor_name: '', guarantor_contact: '', team: 'KONGOWE', payment_expected: 400, arrears: 0, todays_status: 'UNPAID', due_summary: '', snapshot_type: 'today', snapshot_date: '2026-07-23', upload_batch: 'b0', created_at: '2026-07-23T04:00:00Z' },
    ],
    defaulter_snapshots: [
      { ref: '555', team: 'KONGOWE', arrears: 500, snapshot_type: 'initial', weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'bi', created_at: '2026-07-24T04:00:00Z' },
      { ref: '555', team: 'KONGOWE', arrears: 350, snapshot_type: 'current', weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'bc', created_at: '2026-07-24T04:00:00Z' },
    ],
    followup_status: [
      { ref: '555', team: 'KONGOWE', full_name: 'DEF GUY', contact: '0714000001', guarantor_name: 'G DEF', guarantor_contact: '0715000001', arrears: 900, rejesho: 100, status: 'Defaulter', fu_status: '', ds: '3-6', days_elapsed: 12 },
    ],
    followup_comments: [],
    loans: [
      { team: 'KONGOWE', principal_amt: 200000, loan_amt: null, approved_date: '2026-07-10', stage: 'approved' },
      { team: 'KONGOWE', principal_amt: 999999, loan_amt: null, approved_date: '2026-06-10', stage: 'approved' },   // last month -- out of the month-to-date window
    ],
    call_users: [],
    call_logs: [],
    received_payments: [],
    /* ONE ROW PER PHONE THIS FILE REGISTERS AN OFFICER WITH -- generated, not hand-picked: a
       field officer's team code alone is no longer enough (handbook Part N, "one will have to
       put a phone number and ID so that they can logging... only active ones could login").
       The NAME HERE IS WHAT ENDS UP ON call_users -- register() no longer keeps a typed name
       for the officer path (handbook Part N, "i no longer expect to see fake names at ripoti
       of staff who login by id"): it is always this row's name, so each is set to match the
       name the call sites below still type for readability (a leftover from before the fix;
       what is actually typed there no longer reaches call_users at all). Only phone, status
       and -- for the common team codes -- role are otherwise real: a role already naming the
       team the officer's own team code resolves to means no test here triggers the auto-correct
       write that fires when HR's row is stale (handbook Part N); it is harmless where it does
       fire, just one extra write this fixture was not built to measure. */
    staff_registry: [
    { id: 'ST001/2026', name: 'JUMA ISSA', phone: '0712999999', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST002/2026', name: 'MUSA T', phone: '0712999955', status: 'Active', role: '' },
    { id: 'ST003/2026', name: 'X', phone: '0711111111', status: 'Active', role: '' },
    { id: 'ST004/2026', name: 'SNEAKY', phone: '0700000123', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST005/2026', name: 'CASE TEST', phone: '0700000124', status: 'Active', role: '' },
    { id: 'ST006/2026', name: 'JUMA ISSA', phone: '0712999711', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST007/2026', name: 'JUMA ISSA', phone: '0712999803', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST008/2026', name: 'JUMA ISSA', phone: '0712999701', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST009/2026', name: 'ASHA', phone: '0712999702', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST010/2026', name: 'MBAGALA OFFICER', phone: '0712999721', status: 'Active', role: 'Field Officer - MBAGALA' },
    { id: 'ST011/2026', name: 'JUMA ISSA', phone: '0712999722', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST012/2026', name: 'JUMA ISSA', phone: '0712999777', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST013/2026', name: 'JUMA ISSA', phone: '0712999778', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST014/2026', name: 'JUMA ISSA', phone: '0712999776', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST015/2026', name: 'MBA OFFICER', phone: '0711000111', status: 'Active', role: 'Field Officer - MBAGALA' },
    { id: 'ST016/2026', name: 'CHA OFFICER', phone: '0711000222', status: 'Active', role: '' },
    { id: 'ST017/2026', name: 'JUMA ISSA', phone: '0712999981', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST018/2026', name: 'PILI S', phone: '0712888888', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST019/2026', name: 'ANALYST A', phone: '0799000111', status: 'Active', role: '' },
    { id: 'ST020/2026', name: 'CASE OFFICER', phone: '0712999888', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST021/2026', name: 'JUMA ISSA', phone: '0712999991', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST022/2026', name: 'ASHA M', phone: '0712999992', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST023/2026', name: 'JUMA ISSA', phone: '0712999998', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST024/2026', name: 'JUMA', phone: '0712999111', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST025/2026', name: 'JUMA ISSA', phone: '0712999770', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST026/2026', name: 'JUMA ISSA', phone: '0712999771', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST027/2026', name: 'JUMA ISSA', phone: '0712999772', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST028/2026', name: 'GMO G', phone: '0712999900', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST029/2026', name: 'BIKE BEE', phone: '0712999811', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST030/2026', name: 'JUMA ISSA', phone: '0712999773', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST031/2026', name: 'JUMA ISSA', phone: '0712999780', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST032/2026', name: 'JUMA ISSA', phone: '0712999781', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST033/2026', name: 'JUMA ISSA', phone: '0712999782', status: 'Active', role: 'Field Officer - KONGOWE' },
    { id: 'ST034/2026', name: 'JUMA ISSA', phone: '0712999783', status: 'Active', role: 'Field Officer - KONGOWE' },
    ],
  };
}

// An officer signs in with their TEAM'S code. The code decides which team they get -- it is
// not a team picker -- and their phone still decides who they are.
const ADMIN_U = { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] };
async function registeredDb() {
  /* The summary cache is MODULE-level -- one cache for the whole process, which is right
     in production (two hundred handsets asking for the same six figures) and wrong between
     tests: it is keyed on the device, and every fixture here uses the same device names. A test
     that built a fresh database could therefore be served an answer computed from a PREVIOUS
     test's book, and pass or fail on that. */
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  const db = fakeDb(makeTables());
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  await callApi(db, 'api_callRegister', ['d2', '', '', 'LEAD1', '0788111222'], NOW);
  return db;
}

/* THE PHONE ON THE MIXED-CASE TEAM. pseudoUser uppercased the handset's team, so an officer
   registered on Tunduru asked for TUNDURU and opened onto nothing; a leader whose code said
   TUNDURU fared the same. The scope now reaches the database as the registry spells it. */
test('a handset on Tunduru, or a leader whose code spells it in capitals, sees its book', async () => {
  const t = makeTables();
  t.teams.push({ team: 'Tunduru', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'TUN789' });
  // One count behind, so the collection officer's own narrowing (single counts) keeps them.
  t.followup_status.push({ ref: 'T55', team: 'Tunduru', full_name: 'MTEJA WA TUNDURU', contact: '0714000009', guarantor_name: '', guarantor_contact: '', arrears: 700, rejesho: 100, status: 'Defaulter', fu_status: '', ds: '5-6', days_elapsed: 12 });
  t.access_codes.push({ code: 'CATH1', name: 'CATHERINE', role: 'PMO COLLECTION', teams: ['TUNDURU'], tabs: [] });
  const db = fakeDb(t);

  await callApi(db, 'api_callRegister', ['d5', 'MUSA T', '', '', '0712999955', 'TUN789', 'ST002/2026'], NOW);
  const off = await callApi(db, 'api_callList', ['d5', 'defaulters'], NOW);
  assert.deepEqual(off.rows.map(r => r.ref), ['T55'], 'the officer sees their own team');

  await callApi(db, 'api_callRegister', ['d6', '', '', 'CATH1', '0788111255'], NOW);
  assert.deepEqual(db._dump('call_users').find(u => u.device_id === 'd6').leader_teams, ['Tunduru'],
    'the handset carries the registry spelling, whatever the code says');
  const lead = await callApi(db, 'api_callList', ['d6', 'defaulters'], NOW);
  assert.deepEqual(lead.rows.map(r => r.ref), ['T55'], 'and so does the leader');
});

test('boot on an unknown device gives branding only, never the team list', async () => {
  const db = fakeDb(makeTables());
  const d = await callApi(db, 'api_callBoot', ['dev-x'], NOW);
  assert.equal(d.ok, false);
  assert.equal(d.error, 'DEVICE_NOT_REGISTERED');
  // Publishing every team name to an unauthenticated handset was half of what made
  // self-registration work: pick a team off the list, get handed its book.
  assert.deepEqual(d.teams, []);
  assert.ok(d.brand, 'branding still loads so the sign-in screen is recognisable');
});

/* AND A REGISTERED HANDSET DOES NOT GET THE WHOLE LIST EITHER.
   The test above closed the unauthenticated door. The registered branch went on sending every
   team name in the company to all two hundred handsets -- and nothing on the phone ever read
   it: call.html draws its header from `team` and `leaderTeams`. So it was a standing
   disclosure of exactly the enrolment surface the test above exists to protect, paid for on
   every boot, in exchange for nothing. */
test('a registered officer boots with their own team only, not the company list', async () => {
  const t = makeTables();
  // A second team the officer has nothing to do with.
  t.teams.push({ team: 'MBAGALA', team_code: 'MBA999', gmo: 'G2', manager: 'M2', bike: 'B2' });
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);

  const d = await callApi(db, 'api_callBoot', ['d1'], NOW);
  assert.equal(d.ok, true);
  assert.deepEqual(d.teams, ['KONGOWE'], 'their own team, and no other');
  // The sign-in code of ANY team must never ride along on a boot.
  assert.ok(!JSON.stringify(d).includes('MBA999'), 'no other team\'s sign-in code');
  assert.ok(!JSON.stringify(d).includes('KON123'), 'not even their own');
});

/* THE BIKE OFFICER'S FOUR LISTS -- "Our bike users are the most illiterate sorry to say that, for that only specific role - they
   should find only 4 default lists in call app view. 1 - the bike expected defaulters list of today (gmo and manager excluded)
   2 - the second is from defaulters to expired but let them find their customers at visit".

   The phone draws the four lists; the server says who gets them, off the teams read boot already makes: somebody named in a
   team's Bike column and in no GMO or Manager column, or registered under a role that says BIKE. */
test('boot marks a bike officer for the four-list view, and nobody else', async () => {
  const t = makeTables();
  t.teams[0] = { ...t.teams[0], gmo: 'GEE G', manager: 'BOB M', bike: 'BAKARI B' };
  t.teams[1] = { ...t.teams[1], gmo: 'GEE G', manager: 'MOSES M', bike: 'Bakari B' };          // the same bike officer, typed in another case
  t.teams.push({ team: 'TEMEKE', team_code: 'TEM789', gmo: 'DOUBLE D', manager: null, bike: 'ZUBERI Z' },
    { team: 'KIGAMBONI', team_code: 'KIG321', gmo: null, manager: null, bike: 'DOUBLE D' });   // DOUBLE D is a GMO here and a bike officer there
  const db = fakeDb(t);
  // The registry's own name has to match these teams' bike/gmo/manager columns for the
  // matching this test is actually about to fire at all -- register() now writes the registry's
  // name unconditionally, so what is typed below is no longer what call_users ends up holding.
  const STAFF_ID_BY_PHONE = { '0712990001': ['STB01/2026', 'BAKARI B'], '0712990002': ['STB02/2026', 'GEE G'],
    '0712990003': ['STB03/2026', 'BOB M'], '0712990004': ['STB04/2026', 'JUMA ISSA'],
    '0712990005': ['STB05/2026', 'DOUBLE D'], '0712990006': ['STB06/2026', 'RAMA R'] };
  db._dump('staff_registry').push(...Object.entries(STAFF_ID_BY_PHONE).map(([phone, [id, name]]) =>
    ({ id, name, phone, status: 'Active' })));
  const reg = async (dev, name, phone) => { const r = await callApi(db, 'api_callRegister', [dev, name, '', '', phone, 'KON123', STAFF_ID_BY_PHONE[phone][0]], NOW); assert.equal(r.ok, true, name); };
  await reg('b1', 'BAKARI B', '0712990001');     // bike on two teams
  await reg('g1', 'GEE G', '0712990002');        // a GMO
  await reg('m1', 'BOB M', '0712990003');        // a manager
  await reg('o1', 'JUMA ISSA', '0712990004');    // a plain officer
  await reg('x1', 'DOUBLE D', '0712990005');     // GMO on one team, bike on another
  await reg('r1', 'RAMA R', '0712990006');       // on no column, but registered as a bike officer
  db._dump('call_users').find(u => u.device_id === 'r1').role = 'Bike Officer';
  const boot = async dev => callApi(db, 'api_callBoot', [dev], NOW);
  assert.equal((await boot('b1')).bikeView, true, 'named in the Bike column, whatever the case it was typed in');
  assert.equal((await boot('g1')).bikeView, false, 'a GMO keeps the whole app');
  assert.equal((await boot('m1')).bikeView, false, 'so does a manager');
  assert.equal((await boot('o1')).bikeView, false, 'and the plain officer, who is most of the 300 handsets');
  assert.equal((await boot('x1')).bikeView, false, 'a GMO who also rides a bike list elsewhere works more than the bike list');
  assert.equal((await boot('r1')).bikeView, true, 'a role that says BIKE is enough');
  // A simpler view, not a narrower permission: every list still answers for a bike officer, so the phone decides what to draw.
  for (const which of ['today', 'tomorrow', 'defaulters', 'expdf']) assert.equal((await callApi(db, 'api_callList', ['b1', which], NOW)).ok, true, which);
  // The rotation tab and the owner flag are as they were.
  const b = await boot('b1');
  assert.equal(b.expdfLeader, true); assert.equal(b.expdfOwner, true);
});

/* NO NEW READ ON THE BOOT -- rule 1. The flag comes off the teams rows the boot already holds; the tables it touches are the ones
   it touched before. */
test('the bike flag costs the boot nothing: the same reads with it as without', async () => {
  const count = async bike => {
    const t = makeTables();
    t.teams[0] = { ...t.teams[0], bike: bike ? 'JUMA ISSA' : 'SOMEBODY ELSE' };
    const db = fakeDb(t);
    await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
    const seen = []; const from = db.from.bind(db);
    db.from = name => { seen.push(name); return from(name); };
    const d = await callApi(db, 'api_callBoot', ['d1'], NOW);
    return { bikeView: d.bikeView, reads: seen.slice().sort().join(',') };
  };
  const yes = await count(true), no = await count(false);
  assert.equal(yes.bikeView, true); assert.equal(no.bikeView, false);
  assert.equal(yes.reads, no.reads, 'a bike officer\'s boot reads exactly what anybody\'s does');
});

test('officer registration: boot resolves the device to the user', async () => {
  const db = await registeredDb();
  const d = await callApi(db, 'api_callBoot', ['d1'], NOW);
  assert.equal(d.ok, true);
  assert.equal(d.name, 'JUMA ISSA');
  assert.equal(d.team, 'KONGOWE');
  assert.equal(d.leader, false);
  assert.equal(d.watermark, 0);
  // The handset's own day comes under the call counting rule (dials beside calls, portfolio
  // talk time apart from other talk) -- the same shape callTotals gives every board.
  assert.deepEqual(d.today, { dials: 0, calls: 0, duration: 0, otherDuration: 0, portfolio: 0, nonPortfolio: 0, connected: 0, customers: 0 });
});

test('an officer cannot register without their team code', async () => {
  const db = fakeDb(makeTables());
  // This is what the APK used to allow: a name, any team off the public list, and a phone.
  // It handed over that team's whole portfolio -- names, numbers, arrears, guarantors.
  await assert.rejects(() => callApi(db, 'api_callRegister', ['d9', 'X', 'KONGOWE', '', '0711111111'], NOW),
    /team code/i);
  await assert.rejects(() => callApi(db, 'api_callRegister', ['d9', 'X', '', '', '0711111111', 'WRONG9', 'ST003/2026'], NOW),
    /not correct/i);
  // No name is typed any more -- it is read off the registry -- but a valid team code alone
  // is still not enough to get in: a staff ID is required, and it must check out (handbook
  // Part N, "one will have to put a phone number and ID so that they can logging").
  await assert.rejects(() => callApi(db, 'api_callRegister', ['d9', '', '', '', '0711111111', 'KON123'], NOW),
    /utambulisho|staff id/i);
});

test('the staff ID must check out: found and Active; THE PHONE IS NOT PART OF THE PROOF ("I never said we use the db phone number to authenticate login" -- the owner, 13 Dec 2026)', async () => {
  const db = fakeDb(makeTables());
  // A staff ID nobody has heard of.
  await assert.rejects(() => callApi(db, 'api_callRegister', ['d9', '', '', '', '0711111111', 'KON123', 'NOPE/999/2026'], NOW),
    /halipo kwenye orodha|not in the registry/i);
  // A real staff ID on a number HR's registry does NOT hold for it: the officer is IN. From 12 to 13 Dec this was refused ("Namba ya simu haiendani na ID
  // hiyo"), and real officers whose registry number is old or wrong were turned away. The number typed is the officer's own: the handset is registered
  // under it, the name is still the registry's, and the registry's own phone is not written.
  {
    const db3 = fakeDb(makeTables());
    const before = JSON.stringify(db3._dump('staff_registry').find(r => r.id === 'ST001/2026'));
    const hrPhone = db3._dump('staff_registry').find(r => r.id === 'ST001/2026').phone;
    assert.notEqual(String(hrPhone).replace(/\D/g, '').slice(-9), '711111111', 'the fixture: HR holds another number for this staff ID');
    const r = await callApi(db3, 'api_callRegister', ['d9', 'A NAME SOMEBODY TYPED', '', '', '0711111111', 'KON123', 'ST001/2026'], NOW);
    assert.equal(r.ok, true, 'signed in: the team code and the staff ID are the proof');
    const hr = db3._dump('staff_registry').find(x => x.id === 'ST001/2026');
    assert.equal(r.name, hr.name, 'under the name HR holds for the staff ID, never a typed one');
    const reg = db3._dump('call_users').find(u => u.device_id === 'd9');
    assert.ok(reg && reg.staff_id === 'ST001/2026' && String(reg.phone).slice(-9) === '711111111', 'the registration carries the staff ID and the number the officer typed');
    assert.equal(hr.phone, hrPhone, 'and the number in HR staff data is left exactly as HR has it');
    assert.equal(JSON.stringify({ ...hr, role: undefined, zone: undefined, updated_by: undefined, updated_at: undefined }), JSON.stringify({ ...JSON.parse(before), role: undefined, zone: undefined, updated_by: undefined, updated_at: undefined }),
      'nothing of the registry row but the team correction the sign-in always made');
    const b = await callApi(db3, 'api_callBoot', ['d9'], NOW);
    assert.equal(b.ok, true, 'and the handset starts');
    // no sentence of the door says the number does not match any more
    for (const phone of ['0799000001', '0655123456', '255744000111']) {
      const again = await callApi(db3, 'api_callRegister', ['dX' + phone, '', '', '', phone, 'KON123', 'ST001/2026'], NOW);
      assert.equal(again.ok, true, phone);
    }
  }
  // A real staff ID of someone HR has marked Inactive.
  const t = makeTables();
  t.staff_registry.push({ id: 'INA01/2026', name: 'GONE G', phone: '0711111111', status: 'Inactive' });
  const db2 = fakeDb(t);
  await assert.rejects(() => callApi(db2, 'api_callRegister', ['d9', '', '', '', '0711111111', 'KON123', 'INA01/2026'], NOW),
    /si active|inactive/i);
  // The right staff ID, the right phone, Active: it goes through, and the name is the
  // registry's, never whatever (if anything) was typed.
  const r = await callApi(db, 'api_callRegister', ['d9', '', '', '', '0711111111', 'KON123', 'ST003/2026'], NOW);
  assert.equal(r.ok, true);
  assert.equal(db._dump('call_users').find(u => u.device_id === 'd9').name, 'X');
});

test('a team mismatch moves the registry to the team the code just proved, never the role word', async () => {
  // "A team mismatch - update to new team / no settlement issue since the code they put is
  // of their current team" -- the owner. HR's row still says MBAGALA; the officer signs in
  // on KONGOWE's own team code, which is handed out team by team and so is current proof.
  const t = makeTables();
  t.staff_registry.push({ id: 'MOV01/2026', name: 'MOVED M', phone: '0788222333', status: 'Active', role: 'Field Officer - MBAGALA' });
  const db = fakeDb(t);
  const r = await callApi(db, 'api_callRegister', ['dmv', '', '', '', '0788222333', 'KON123', 'MOV01/2026'], NOW);
  assert.equal(r.ok, true);
  assert.equal(r.team, 'KONGOWE');
  const row = db._dump('staff_registry').find(s => s.id === 'MOV01/2026');
  assert.equal(row.role, 'Field Officer - KONGOWE', 'the role word is kept, only the team moves');
  assert.equal(row.updated_by, 'HOPE Calls');
  // A SECOND sign-in on the SAME team makes no further write -- the row already agrees.
  const before = row.updated_at;
  await callApi(db, 'api_callRegister', ['dmv2', '', '', '', '0788222333', 'KON123', 'MOV01/2026'], NOW + 1000);
  assert.equal(db._dump('staff_registry').find(s => s.id === 'MOV01/2026').updated_at, before,
    'nothing to correct a second time, nothing written a second time');
});

test('a team mismatch never touches a role that is not Field Officer: a bare "Manager" stays exactly as HR filed it', async () => {
  // "This login only applies to field officer role" -- the owner (handbook Part 210). 14 Dec
  // 2026: this exact shape -- a role with NO team at all, just the bare word -- is a real staff
  // record this registry already holds. Before this test the correction above was keyed only
  // on "does the trailing part match the team they used", with no check that the role is a
  // Field Officer's at all -- so the moment such a person ever signed in on ANY team's code,
  // their own role would have been silently rewritten to "Manager - <that team>".
  const t = makeTables();
  t.staff_registry.push({ id: 'MGR01/2026', name: 'A MANAGER', phone: '0788333444', status: 'Active', role: 'Manager' });
  const db = fakeDb(t);
  const r = await callApi(db, 'api_callRegister', ['dmg', '', '', '', '0788333444', 'KON123', 'MGR01/2026'], NOW);
  assert.equal(r.ok, true);
  assert.equal(r.team, 'KONGOWE', 'the session itself still gets the right team');
  const row = db._dump('staff_registry').find(s => s.id === 'MGR01/2026');
  assert.equal(row.role, 'Manager', 'a role whose own word is not Field Officer is never corrected');
  assert.equal(row.updated_by, undefined, 'no write to the registry at all, not even a timestamp');
});

test('a team mismatch never mistakes a "Word - ZONE" role for a stale team: a GMO keeps her own zone', async () => {
  // "GMO - DAR CENTER" reads TEAM-shaped to a plain split on " - ", but DAR CENTER is a zone,
  // never one of the teams a code is issued for -- so the mismatch test below would have fired
  // on EVERY sign-in and overwritten her zone with whichever single team's code she used.
  const t = makeTables();
  t.staff_registry.push({ id: 'GMO01/2026', name: 'A GMO', phone: '0788444555', status: 'Active', role: 'GMO - DAR CENTER', zone: 'DAR CENTER' });
  const db = fakeDb(t);
  const r = await callApi(db, 'api_callRegister', ['dgm', '', '', '', '0788444555', 'KON123', 'GMO01/2026'], NOW);
  assert.equal(r.ok, true);
  const row = db._dump('staff_registry').find(s => s.id === 'GMO01/2026');
  assert.equal(row.role, 'GMO - DAR CENTER', 'her role, zone word included, is never touched');
  assert.equal(row.zone, 'DAR CENTER', 'nor is the zone cell itself');
});

test('a team mismatch still picks up a team for a Field Officer who has none on file yet', async () => {
  // The one case this correction exists FOR: a Field Officer filed with no team at all (the
  // bare word, same shape as the Manager above) is handed a team the first time they sign in
  // -- the guard above must not also catch this, only-correct-role case.
  const t = makeTables();
  t.staff_registry.push({ id: 'FO01/2026', name: 'A NEW FO', phone: '0788555666', status: 'Active', role: 'Field Officer' });
  const db = fakeDb(t);
  const r = await callApi(db, 'api_callRegister', ['dfo', '', '', '', '0788555666', 'KON123', 'FO01/2026'], NOW);
  assert.equal(r.ok, true);
  const row = db._dump('staff_registry').find(s => s.id === 'FO01/2026');
  assert.equal(row.role, 'Field Officer - KONGOWE', 'a bare Field Officer role still gets a team picked up');
});

test('a team mismatch resolves the zone through "a team\'s zone is its GMO\'s", not the team\'s own blank cell alone', async () => {
  // Found 14 Dec 2026, the owner's own words: "the important one so that gmo gives them IDs
  // is zone". MASWA's own ZONE cell is blank on this fixture; SOMBA, the GMO's other team, is
  // zoned LAKE ZONE -- teamsZoned's own GMO-fallback rule gives MASWA that zone too, and this
  // correction must use it, never read MASWA's own (blank) cell alone and stop there.
  const t = makeTables();
  t.teams.push({ team: 'MASWA', opm: null, recovery: null, gmo: 'ONE GMO', manager: null, credit: null, expected: null, bike: null, team_code: 'MAS000', zone: '' });
  t.teams.push({ team: 'SOMBA', opm: null, recovery: null, gmo: 'ONE GMO', manager: null, credit: null, expected: null, bike: null, team_code: 'SOM000', zone: 'LAKE ZONE' });
  t.staff_registry.push({ id: 'FO02/2026', name: 'A FRESH FO', phone: '0788666777', status: 'Active', role: 'Field Officer' });
  const db = fakeDb(t);
  // Counted, not guessed (test/zone.test.mjs's own source-slice check cannot actually see a new
  // read -- it is fooled the moment a variable is renamed -- so the real guarantee lives here,
  // against the real door). register() already reads 'teams' TWICE before this fold ever runs:
  // once in teamList(db) at its very top (every branch pays this), once more via the explicit,
  // un-memoized fetchAll at the team-code match (NOT THE MEMO, on purpose: a rotated code must
  // take effect at once). teamsZoned folds THAT SECOND array in memory -- it must add no third.
  const asked = [];
  const origFrom = db.from.bind(db); db.from = (n) => { asked.push(n); return origFrom(n); };
  const r = await callApi(db, 'api_callRegister', ['dfo2', '', '', '', '0788666777', 'MAS000', 'FO02/2026'], NOW);
  assert.equal(r.ok, true);
  assert.equal(asked.filter(n => n === 'teams').length, 2, 'the GMO-fallback zone fold must cost no read of its own: the same two "teams" reads as before it existed, never a third');
  const row = db._dump('staff_registry').find(s => s.id === 'FO02/2026');
  assert.equal(row.role, 'Field Officer - MASWA');
  assert.equal(row.zone, 'LAKE ZONE', 'the GMO-fallback zone, not MASWA\'s own blank cell');
});

test('a Field Officer whose team is already correct still has a blank zone healed: the old guard skipped this whole block on a team match, zone included', async () => {
  // "the important one so that gmo gives them IDs is zone so any staff with missing zones for
  // field officers?" -- the owner, the message right after the fix above. Found by re-reading
  // the guard it was asking about: it fired ONLY on a team mismatch, so an officer whose role
  // already read "Field Officer - KONGOWE" exactly and who signed in with KONGOWE's own code --
  // the ordinary, correct case -- never reached the zone fold at all, however many times they
  // logged in. teamsZoned costs nothing extra to run on a match: the fold happens every time,
  // the write only when something is actually missing.
  const t = makeTables();
  t.teams.push({ team: 'KIBAHA', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'KIB000', zone: 'PWANI ZONE' });
  t.staff_registry.push({ id: 'FO03/2026', name: 'A FO WITH NO ZONE', phone: '0788777888', status: 'Active', role: 'Field Officer - KIBAHA' });
  const db = fakeDb(t);
  const r = await callApi(db, 'api_callRegister', ['dfo3', '', '', '', '0788777888', 'KIB000', 'FO03/2026'], NOW);
  assert.equal(r.ok, true);
  const row = db._dump('staff_registry').find(s => s.id === 'FO03/2026');
  assert.equal(row.role, 'Field Officer - KIBAHA', 'the team did not need touching, and was not');
  assert.equal(row.zone, 'PWANI ZONE', 'the zone, which WAS blank, must now be filled from the team\'s own cell');
});

test('a Field Officer who is already correct in both team and zone costs the registry no write at all: no churned updated_at on an ordinary, unremarkable login', async () => {
  const t = makeTables();
  t.teams.push({ team: 'KIBAHA', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'KIB000', zone: 'PWANI ZONE' });
  t.staff_registry.push({ id: 'FO04/2026', name: 'ALREADY RIGHT FO', phone: '0788888999', status: 'Active', role: 'Field Officer - KIBAHA', zone: 'PWANI ZONE' });
  const db = fakeDb(t);
  const r = await callApi(db, 'api_callRegister', ['dfo4', '', '', '', '0788888999', 'KIB000', 'FO04/2026'], NOW);
  assert.equal(r.ok, true);
  const row = db._dump('staff_registry').find(s => s.id === 'FO04/2026');
  assert.equal(row.role, 'Field Officer - KIBAHA');
  assert.equal(row.zone, 'PWANI ZONE');
  assert.equal(row.updated_by, undefined, 'nothing to fix: no write, not even a timestamp');
});

test('register() still succeeds on a book where the staff_id column has not been added yet', async () => {
  // CLAUDE.md section 2: every code path that depends on a hand-run migration must work
  // without it. call_users.staff_id arrives by one; until it does, the ONE write every
  // sign-in makes must still go through, column dropped, not refused outright.
  const db = fakeDb(makeTables());
  const origFrom = db.from.bind(db);
  db.from = (table) => {
    const q = origFrom(table);
    if (table !== 'call_users') return q;
    const origUpsert = q.upsert.bind(q);
    q.upsert = (row, opts) => {
      if (row && Object.prototype.hasOwnProperty.call(row, 'staff_id')) {
        return Promise.resolve({ data: null, error: { message: "Could not find the 'staff_id' column of 'call_users' in the schema cache" } });
      }
      return origUpsert(row, opts);
    };
    return q;
  };
  const r = await callApi(db, 'api_callRegister', ['dnc', '', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  assert.equal(r.ok, true);
  const row = db._dump('call_users').find(u => u.device_id === 'dnc');
  assert.ok(row, 'the row was still written');
  assert.equal(row.staff_id, undefined, 'without the column, nothing claims to have written it');
});

test('the team code decides the team -- a typed team name cannot override it', async () => {
  const db = fakeDb(makeTables());
  // Claiming MBAGALA while holding KONGOWE's code must land on KONGOWE, not MBAGALA.
  await callApi(db, 'api_callRegister', ['dx', 'SNEAKY', 'MBAGALA', '', '0700000123', 'KON123', 'ST004/2026'], NOW);
  const row = db._dump('call_users').find(u => u.name === 'SNEAKY');
  assert.equal(row.team, 'KONGOWE');
  // Codes are matched loosely on case and punctuation -- they get read aloud over a phone.
  await callApi(db, 'api_callRegister', ['dy', 'CASE TEST', '', '', '0700000124', ' kon-123 ', 'ST005/2026'], NOW);
  assert.equal(db._dump('call_users').find(u => u.name === 'CASE TEST').team, 'KONGOWE');
});

/* "i no longer expect to see fake names at ripoti of staff who login by id" -- the owner.
   The production form never types a name on this path (call.html sends '' for it), so every
   other test in this file that types one for a device is only naming the fixture's own
   staff_registry row for its own readability -- it does not, by itself, prove the typed name
   is ignored, since those fixture rows were deliberately given the same name back (handbook
   Part N). This is the one test that types something the registry DISAGREES with, and checks
   the disagreement is settled the registry's way, every time: a first registration, a
   re-registration of the same phone, and a re-registration under a different device (the
   phone stays the identity; staff_id is unique by phone, so upserting by user_id covers both). */
test('a typed name never survives registration on the staff-ID path -- the registry\'s always wins', async () => {
  const db = fakeDb(makeTables());        // ST001/2026's registry name is JUMA ISSA
  await callApi(db, 'api_callRegister', ['dfk', 'TOTALLY FAKE NAME', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  assert.equal(db._dump('call_users').find(u => u.device_id === 'dfk').name, 'JUMA ISSA',
    'the registry\'s own spelling, never what was typed');
  // Re-registering the same phone (a new handset, or the weekly forced sign-in) heals a name
  // that was stuck from before this rule existed -- no backfill script needed.
  await callApi(db, 'api_callRegister', ['dfk2', 'STILL FAKE', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW + 1000);
  const row = db._dump('call_users').find(u => u.phone === pnorm('0712999999'));
  assert.equal(row.name, 'JUMA ISSA');
  assert.equal(row.device_id, 'dfk2', 'the newer handset is now the one signed in');
});

test('leader registration pulls name and scope from the access code', async () => {
  const db = await registeredDb();
  const d = await callApi(db, 'api_callBoot', ['d2'], NOW);
  assert.equal(d.ok, true);
  assert.equal(d.name, 'ASHA JUMA');            // from the code, never typed
  assert.equal(d.leader, true);
  assert.equal(d.leaderTeams, 'KONGOWE');
});

/* "Leaders (GMOs and managers) signing in by Staff ID, their names taken from HR" -- the owner's
   own next-in-order report, 15 Dec 2026, read against the 13 Dec standing order (ledger A087).
   The SAME self-asserted act register()'s officer branch above already trusts for a field
   officer: HOPE Calls' own leader sign-in, extended, not a second, fuzzy, guessed match of the
   whole registry. Optional and never blocking: left blank, or wrong, or Inactive, the sign-in is
   exactly what it was.

   THE NAME ON THE REGISTRATION IS THE ACCESS CODE'S, LINKED OR NOT (handbook Part 242, 20 Dec 2026).
   From 15 to 20 Dec these tests held the opposite (the registration took HR's spelling), and that
   name is the key the phone finds a leader by: the code that gives the handset its teams, the way
   across to the portal, the leader's own Exp.Def list. The staff ID is what the sign-in proves,
   and it is what is written, on the code and on the registration. */
test('leader registration: a staff ID typed fresh is verified and links the code; the name the phone is found by stays the access code\'s', async () => {
  const db = fakeDb(makeTables());
  db._dump('staff_registry').push({ id: 'GMO/022/2026', name: 'ASHA JUMA KIBO', phone: '0788111222', status: 'Active', role: 'GMO' });
  const r = await callApi(db, 'api_callRegister', ['dL', '', '', 'LEAD1', '0788111222', '', ' gmo/022/2026 '], NOW);
  assert.equal(r.ok, true);
  assert.equal(r.name, 'ASHA JUMA', 'the access code\'s own name: the one every screen of the phone finds this leader by');
  const row = db._dump('call_users').find(u => u.user_id === r.userId);
  assert.equal(row.name, 'ASHA JUMA');
  assert.equal(row.staff_id, 'GMO/022/2026', 'what the sign-in proved is on the registration');
  assert.equal(db._dump('access_codes').find(c => c.code === 'LEAD1').staff_id, 'GMO/022/2026', 'the code is linked for the portal\'s own sign-in too');
  const b = await callApi(db, 'api_callBoot', ['dL'], NOW);
  assert.equal(b.name, 'ASHA JUMA');
});

test('leader registration: a prior link keeps winning when nothing fresh is typed -- an ongoing state, not a one-time override', async () => {
  const db = fakeDb(makeTables());
  db._dump('staff_registry').push({ id: 'GMO/022/2026', name: 'ASHA JUMA KIBO', status: 'Active', role: 'GMO' });
  db._dump('access_codes').find(c => c.code === 'LEAD1').staff_id = 'GMO/022/2026';   // linked by an earlier sign-in
  const r = await callApi(db, 'api_callRegister', ['dL', '', '', 'LEAD1', '0788111222'], NOW);   // nothing typed this time
  assert.equal(r.ok, true);
  assert.equal(r.name, 'ASHA JUMA');
  assert.equal(db._dump('call_users').find(u => u.user_id === r.userId).staff_id, 'GMO/022/2026', 'the stored link still writes the staff ID onto the registration');
});

test('leader registration: blank, unknown or Inactive staff ID never blocks the sign-in, and writes nothing', async () => {
  const db = fakeDb(makeTables());
  db._dump('staff_registry').push({ id: 'OLD/900/2026', name: 'OLD RECORD', status: 'Inactive' });
  for (const bad of ['', 'NOPE/999/2026', 'OLD/900/2026']) {
    const r = await callApi(db, 'api_callRegister', ['dL', '', '', 'LEAD1', '0788111222', '', bad], NOW);
    assert.equal(r.ok, true, 'never thrown');
    assert.equal(r.name, 'ASHA JUMA', 'the code\'s own name stands');
    assert.equal(db._dump('call_users').find(u => u.user_id === r.userId).staff_id, null, 'and no staff ID is written on the registration');
  }
  assert.equal(db._dump('access_codes').find(c => c.code === 'LEAD1').staff_id, undefined, 'none of the three wrote a link');
});

test('leader registration: typing a DIFFERENT staff ID than the one already linked re-links to the fresh one', async () => {
  const db = fakeDb(makeTables());
  db._dump('staff_registry').push({ id: 'GMO/022/2026', name: 'ASHA OLD LINK', status: 'Active' });
  db._dump('staff_registry').push({ id: 'GMO/033/2026', name: 'ASHA NEW LINK', status: 'Active' });
  db._dump('access_codes').find(c => c.code === 'LEAD1').staff_id = 'GMO/022/2026';
  const r = await callApi(db, 'api_callRegister', ['dL', '', '', 'LEAD1', '0788111222', '', 'GMO/033/2026'], NOW);
  assert.equal(r.name, 'ASHA JUMA');
  assert.equal(db._dump('access_codes').find(c => c.code === 'LEAD1').staff_id, 'GMO/033/2026');
  assert.equal(db._dump('call_users').find(u => u.user_id === r.userId).staff_id, 'GMO/033/2026');
});

test('leader registration: a database that has not run db/RUN-ME-114 still signs the leader in, with no link written', async () => {
  const t = makeTables();
  t.staff_registry.push({ id: 'GMO/022/2026', name: 'ASHA JUMA KIBO', status: 'Active' });
  const db = fakeDb(t, { missingColumns: { access_codes: ['staff_id'] } });
  const r = await callApi(db, 'api_callRegister', ['dL', '', '', 'LEAD1', '0788111222', '', 'GMO/022/2026'], NOW);
  assert.equal(r.ok, true);
  assert.equal(r.name, 'ASHA JUMA');
  assert.equal(db._dump('call_users').find(u => u.user_id === r.userId).staff_id, 'GMO/022/2026', 'the registration still carries the staff ID: it is only the WRITE of the link on the code that the missing column refuses');
});

/* WHY THE NAME STAYS THE CODE'S (handbook Part 242): a leader whose HR record spells the name in full is still that leader on his own phone.
   Each of the four things below is found by the name on the registration, and each was lost from the leader's next sign-in after a link while
   the registration took HR's spelling (15 to 20 Dec 2026): reproduced on the code as merged, where this test fails on its first assertion. */
test('a linked leader is still found on the phone by the access code\'s name: the way across, the code\'s teams live, the rotation and Ripoti', async () => {
  const t = makeTables();
  t.teams[0].gmo = 'ASHA JUMA';                                  // Teams & Staff follows the access codes (Part 121): the sheet names her as the code does
  t.staff_registry.push({ id: 'GMO/022/2026', name: 'ASHA JUMA KIBO', status: 'Active', role: 'GMO' });
  const db = fakeDb(t);
  const r = await callApi(db, 'api_callRegister', ['dL', '', '', 'LEAD1', '0788111222', '', 'GMO/022/2026'], NOW);
  assert.equal(r.ok, true);
  assert.equal(db._dump('call_users').find(u => u.user_id === r.userId).name, 'ASHA JUMA');
  // 1. the way across to the portal hands over the code that carries the name on the registration
  assert.deepEqual(await callApi(db, 'api_portalCode', ['dL'], NOW), { ok: true, code: 'LEAD1', kind: 'access' });
  // 2. the rotation knows her: the boot says she owns an Exp.Def list (the sheet's GMO column carries the code's name)
  assert.equal((await callApi(db, 'api_callBoot', ['dL'], NOW)).expdfOwner, true);
  // 3. the code's teams, LIVE: a team added to the code in the portal reaches the phone with no new sign-in. A fresh database client over
  //    the same book stands in for the memo's minute (the codes are remembered a minute for each client).
  const t2 = {};
  for (const name of [...new Set([...Object.keys(t), 'call_users'])]) t2[name] = db._dump(name);
  const db2 = fakeDb(t2);
  db2._dump('access_codes').find(c => c.code === 'LEAD1').teams = ['KONGOWE', 'MBAGALA'];
  assert.deepEqual(db2._dump('call_users').find(u => u.user_id === r.userId).leader_teams, ['KONGOWE'], 'the copy made at sign-in still says one team');
  const rep = await callApi(db2, 'api_callReport', ['dL', '2026-07-24', '2026-07-24'], NOW);
  assert.equal(rep.ok, true);
  assert.deepEqual([...rep.debugScope].sort(), ['KONGOWE', 'MBAGALA'], 'the teams the code holds NOW, not the copy made at sign-in');
});

test('ALL-teams admin registers: home team is NULL, not the literal "ALL"', async () => {
  // call_users.team is a FK into teams; writing 'ALL' there used to violate the constraint
  // and blocked admin registration outright ("violates foreign key constraint").
  const db = fakeDb(makeTables());
  const r = await callApi(db, 'api_callRegister', ['dA', '', '', 'ADMIN1', '0755000111'], NOW);
  assert.equal(r.ok, true);
  assert.equal(r.leaderTeams, 'ALL');
  const row = db._dump('call_users').find(u => u.user_id === r.userId);
  assert.equal(row.team, null);                  // no home team -- never a fake one
  assert.equal(row.leader_teams, null);          // null scope = every team
  const b = await callApi(db, 'api_callBoot', ['dA'], NOW);
  assert.equal(b.ok, true);
  assert.equal(b.name, 'THE ADMIN');
  assert.equal(b.leaderTeams, 'ALL');
});

test('an ALL-teams admin sees every team in the lists', async () => {
  const db = fakeDb(makeTables());
  await callApi(db, 'api_callRegister', ['dA', '', '', 'ADMIN1', '0755000111'], NOW);
  const d = await callApi(db, 'api_callList', ['dA', 'today'], NOW);
  assert.deepEqual(d.rows.map(r => r.ref).sort(), ['111', '222', '333']);   // MBAGALA included
});



test('same phone on a new device keeps ONE identity and releases the old device', async () => {
  const db = await registeredDb();
  const r1 = await callApi(db, 'api_callBoot', ['d1'], NOW);
  await callApi(db, 'api_callRegister', ['d3', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  const r3 = await callApi(db, 'api_callBoot', ['d3'], NOW);
  assert.equal(r3.userId, r1.userId);            // phone-keyed identity survived the device swap
  const old = await callApi(db, 'api_callBoot', ['d1'], NOW);
  assert.equal(old.ok, false);                   // old device released -- one device, one identity
});

test('list today: team-scoped, unpaid first, batch-resolved', async () => {
  const db = await registeredDb();
  const d = await callApi(db, 'api_callList', ['d1', 'today'], NOW);
  assert.deepEqual(d.rows.map(r => r.ref), ['111', '222']);   // MBAGALA row excluded; UNPAID before PAID
  assert.equal(d.rows[0].installment, 1000);                  // payment_expected feeds Rejesho on expected lists
  assert.equal(d.rows[0].ds, '2/6');
});

test('list defaulters: from followup, sorted by arrears, D.S text intact', async () => {
  const db = await registeredDb();
  const d = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW);
  assert.equal(d.rows.length, 1);
  assert.equal(d.rows[0].ref, '555');
  assert.equal(d.rows[0].amt, 900);
  assert.equal(d.rows[0].installment, 100);
  assert.equal(d.rows[0].ds, '3-6');
});

test('sync: portfolio matching + in-batch dedup + watermark', async () => {
  const db = await registeredDb();
  const calls = [
    { ts: T1, dur: 60, dir: 'out', num: '0712000001' },                        // customer on today's expected
    { ts: T1 + 60000, dur: 30, dir: 'in', num: '+255715000001' },              // guarantor of the defaulter
    { ts: T1 + 120000, dur: 5, dir: 'out', num: '0799999999', outcome: 'MISSED' },   // outside the portfolio
    { ts: T1, dur: 60, dir: 'out', num: '0712000001' },                        // exact duplicate in the same batch
  ];
  const r = await callApi(db, 'api_callSync', ['d1', calls], NOW);
  assert.equal(r.added, 3);
  assert.equal(r.dup, 1);
  assert.equal(r.portfolio, 2);
  assert.equal(r.nonPortfolio, 1);
  assert.equal(r.watermark, T1 + 120000);
  const logs = db._dump('call_logs');
  const cust = logs.find(l => l.phone === pnorm('0712000001'));
  assert.equal(cust.match_type, 'CUSTOMER');
  assert.equal(cust.ref, '111');
  assert.equal(cust.category, 'EXPECTED');
  assert.equal(cust.call_date, '2026-07-24');
  const guar = logs.find(l => l.phone === pnorm('0715000001'));
  assert.equal(guar.match_type, 'GUARANTOR');
  assert.equal(guar.ref, '555');
  assert.equal(guar.category, 'DEFAULTER');
  // Re-sending the same window is the DESIGN (no fragile watermark cutoffs) -- all dups, no growth.
  const r2 = await callApi(db, 'api_callSync', ['d1', calls], NOW);
  assert.equal(r2.added, 0);
  assert.equal(r2.dup, 4);
  assert.equal(db._dump('call_logs').length, 3);
});

/* THE TWO-WEEK WINDOW. "any customer number within these 2 weeks is portfolio call,
   guarantors inclusive too ... sometimes they call customers not in these batches like
   expected of two next days b/se they have their numbers and i have not yet uploaded but
   last week has that number." Officers' and leaders' own numbers stay OUT until further
   notice. */
test('sync: the two-week window counts future sheets and last week\'s numbers, officers\' own stay out', async () => {
  const t = makeTables();
  t.repayment_snapshots.push(
    // Uploaded EARLY for two days ahead -- on nobody's today or tomorrow list yet.
    { ref: '661', full_name: 'BAADAYE B', contact: '0716000001', guarantor_name: 'G BAADAYE', guarantor_contact: '0716000002', team: 'KONGOWE', payment_expected: 900, arrears: 0, todays_status: '', due_summary: '', snapshot_type: 'today', snapshot_date: '2026-07-26', upload_batch: 'bf', created_at: '2026-07-24T05:00:00Z' },
    // Last week's sheet -- the customer is on no current list, but the number is known.
    { ref: '662', full_name: 'WIKI ILIYOPITA', contact: '0716000003', guarantor_name: '', guarantor_contact: '', team: 'KONGOWE', payment_expected: 500, arrears: 0, todays_status: 'PAID', due_summary: '', snapshot_type: 'today', snapshot_date: '2026-07-17', upload_batch: 'bw', created_at: '2026-07-17T04:00:00Z' },
    // FIFTEEN days old -- outside the two weeks, must not count.
    { ref: '663', full_name: 'ZAMANI SANA', contact: '0716000005', guarantor_name: '', guarantor_contact: '', team: 'KONGOWE', payment_expected: 500, arrears: 0, todays_status: 'PAID', due_summary: '', snapshot_type: 'today', snapshot_date: '2026-07-09', upload_batch: 'bo', created_at: '2026-07-09T04:00:00Z' },
    // The standing defaulter also sat on an old sheet -- the register must still win.
    { ref: '555', full_name: 'DEF GUY', contact: '0714000001', guarantor_name: '', guarantor_contact: '', team: 'KONGOWE', payment_expected: 300, arrears: 0, todays_status: 'UNPAID', due_summary: '', snapshot_type: 'today', snapshot_date: '2026-07-18', upload_batch: 'bw2', created_at: '2026-07-18T04:00:00Z' },
  );
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  /* The window rides the expected_phone_window DATABASE function (RUN-ME-017) -- the first
     cut read the raw sheets over REST and the load slowed sign-in for the whole company. */
  const db = fakeDb(t, { rpc: EXPECTED_PHONE_WINDOW_RPC });
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  const r = await callApi(db, 'api_callSync', ['d1', [
    { ts: T1, dur: 40, dir: 'out', num: '0716000001' },              // expected, two days ahead
    { ts: T1 + 1000, dur: 40, dir: 'out', num: '0716000002' },       // that customer's guarantor
    { ts: T1 + 2000, dur: 40, dir: 'out', num: '0716000003' },       // last week's number
    { ts: T1 + 3000, dur: 40, dir: 'out', num: '0714000001' },       // register customer, also on an old sheet
    { ts: T1 + 4000, dur: 40, dir: 'out', num: '0716000005' },       // fifteen days old -- outside
    { ts: T1 + 5000, dur: 40, dir: 'out', num: '0712999999' },       // the officer's own number
  ]], NOW);
  assert.equal(r.portfolio, 4, 'future sheet, its guarantor, last week\'s number, and the register customer');
  assert.equal(r.nonPortfolio, 2, 'the 15-day-old sheet and the officer\'s own number stay outside');
  const logs = db._dump('call_logs');
  const ahead = logs.find(l => l.phone === pnorm('0716000001'));
  assert.equal(ahead.match_type, 'CUSTOMER');
  assert.equal(ahead.category, 'EXPECTED');
  const g = logs.find(l => l.phone === pnorm('0716000002'));
  assert.equal(g.match_type, 'GUARANTOR');
  assert.equal(g.portfolio, true, 'guarantors inclusive too');
  const lastWeek = logs.find(l => l.phone === pnorm('0716000003'));
  assert.equal(lastWeek.portfolio, true);
  assert.equal(lastWeek.category, 'EXPECTED');
  const def = logs.find(l => l.phone === pnorm('0714000001'));
  assert.equal(def.category, 'DEFAULTER', 'the standing register still outranks an old sheet');
  assert.equal(logs.find(l => l.phone === pnorm('0716000005')).portfolio, false);
  assert.equal(logs.find(l => l.phone === pnorm('0712999999')).portfolio, false,
    'officers\' and leaders\' own numbers are not portfolio until further notice');
});

/* A database WITHOUT the RUN-ME-017 function must fall back to the coverage the index always
   had -- today, tomorrow, the register -- NARROWER, NEVER HEAVIER. The heavy fallback (reading
   the raw sheets over REST) is the thing that slowed sign-in for the whole company; this pins
   it out of existence. */
test('sync without the window function: old coverage stands, the wide read never comes back', async () => {
  const t = makeTables();
  t.repayment_snapshots.push(
    { ref: '662', full_name: 'WIKI ILIYOPITA', contact: '0716000003', guarantor_name: '', guarantor_contact: '', team: 'KONGOWE', payment_expected: 500, arrears: 0, todays_status: 'PAID', due_summary: '', snapshot_type: 'today', snapshot_date: '2026-07-17', upload_batch: 'bw', created_at: '2026-07-17T04:00:00Z' });
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  const db = fakeDb(t);                       // no rpc: the function is not installed
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  const r = await callApi(db, 'api_callSync', ['d1', [
    { ts: T1, dur: 40, dir: 'out', num: '0712000001' },              // today's sheet -- always covered
    { ts: T1 + 1000, dur: 40, dir: 'out', num: '0716000003' },       // last week only -- needs the function
  ]], NOW);
  assert.equal(r.portfolio, 1, 'today\'s sheet still matches without the function');
  assert.equal(r.nonPortfolio, 1, 'the window number waits for RUN-ME-017 -- never a heavy REST fallback');
});

test('after a sync, the called-today tick shows on the list', async () => {
  const db = await registeredDb();
  await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 60, dir: 'out', num: '0712000001' }]], NOW);
  const d = await callApi(db, 'api_callList', ['d1', 'today'], NOW);
  assert.equal(d.rows.find(r => r.ref === '111').called, true);
  assert.equal(d.rows.find(r => r.ref === '222').called, false);
});

test('the called-today tick needs a real conversation, not a dial attempt', async () => {
  const db = await registeredDb();
  // 111 rang out (2s); 222 was actually spoken to (30s).
  await callApi(db, 'api_callSync', ['d1', [
    { ts: T1, dur: 2, dir: 'out', num: '0712000001' },
    { ts: T1, dur: 30, dir: 'out', num: '0712000002' },
  ]], NOW);
  const d = await callApi(db, 'api_callList', ['d1', 'today'], NOW);
  assert.equal(d.rows.find(r => r.ref === '111').called, false);   // 2s -- nobody was spoken to
  assert.equal(d.rows.find(r => r.ref === '222').called, true);

  // Direction does not matter: the customer ringing back and talking counts the same.
  await callApi(db, 'api_callSync', ['d1', [{ ts: T1 + 1000, dur: 40, dir: 'in', num: '0712000001' }]], NOW);
  assert.equal((await callApi(db, 'api_callList', ['d1', 'today'], NOW)).rows.find(r => r.ref === '111').called, true);

  // Exactly at the threshold is still a dial attempt; a second past it is a call.
  const db2 = await registeredDb();
  await callApi(db2, 'api_callSync', ['d1', [{ ts: T1, dur: 5, dir: 'out', num: '0712000001' }]], NOW);
  assert.equal((await callApi(db2, 'api_callList', ['d1', 'today'], NOW)).rows.find(r => r.ref === '111').called, false);
  await callApi(db2, 'api_callSync', ['d1', [{ ts: T1 + 1000, dur: 6, dir: 'out', num: '0712000001' }]], NOW);
  assert.equal((await callApi(db2, 'api_callList', ['d1', 'today'], NOW)).rows.find(r => r.ref === '111').called, true);

  // The threshold is tunable without a deploy.
  const db3 = await registeredDb();
  db3._dump('settings').push({ key: 'CALL_MIN_SECS', value: '20' });
  await callApi(db3, 'api_callSync', ['d1', [{ ts: T1, dur: 12, dir: 'out', num: '0712000001' }]], NOW);
  assert.equal((await callApi(db3, 'api_callList', ['d1', 'today'], NOW)).rows.find(r => r.ref === '111').called, false);
});

/* =====================================================================================
   THE BAR MUST NOT CONTRADICT ITSELF, AND IT MUST NOT CONTRADICT THE PORTAL.
   =====================================================================================
     "the col% of excels and our system differ ... not just there: that was evidence so
      everywhere the amount should add as stated during manual input"

   The strip carries TWO collection figures -- today's, out of buildDashboard, and the week's,
   which is its own read. Correcting one and not the other would leave the bar disagreeing with
   itself in front of three hundred officers. Both take the register; Kesho does not, because
   the `tomorrow` book has no adjustment target and inventing one would print a figure from one
   book against another. */
test('the phone strip counts a registered Iliyonasia in Col, today and for the week', async () => {
  const { _clearSummaryCache } = await import('../api/_lib/call-core.js');
  const withAdj = () => {
    const t = makeTables();
    t.pmo_adjustments = [
      { id: 'a1', adj_date: '2026-07-24', target: 'expected-current', team: 'KONGOWE',
        amount: 400, reason: 'ilipwa benki', created_by: 'PMO DATA' },
    ];
    return t;
  };
  const strip = async (tables) => {
    const db = fakeDb(tables);
    await callApi(db, 'api_callRegister', ['bx', 'JUMA ISSA', '', '', '0712999711', 'KON123', 'ST006/2026'], NOW);
    _clearSummaryCache();
    return callApi(db, 'api_callDailySummary', ['bx'], NOW);
  };
  _clearSummaryCache();
  const plain = await strip(makeTables());
  const d = await strip(withAdj());

  assert.ok(d.col.num > plain.col.num, 'today Col on the bar counts the registered payment');
  assert.ok(d.col.pct > plain.col.pct);
  assert.ok(d.weekCol.num > plain.weekCol.num,
    'and so does the week beside it -- one bar, one rule');
  assert.equal(d.kesho.num, plain.kesho.num,
    'Kesho reads the tomorrow book, which has no adjustment target -- it must not borrow one');
});

test('a leader\'s strip is the scope of their ACCESS CODE, whatever the sheet says', async () => {
  /* "the teams i set in access codes are the ones correct". A handset's leader_teams come
     from its access code and that is the scope the owner maintains; the teams table's role
     columns go stale. A sheet that names ASHA JUMA on a second team her code does not carry
     must not widen her strip -- the portal is brought to the codes instead (readTeamsAll). */
  const { _clearSummaryCache, _clearWidgetCache } = await import('../api/_lib/call-core.js');
  const t = makeTables();
  t.teams[1] = { ...t.teams[1], recovery: 'ASHA JUMA' };                 // stale on the sheet
  t.defaulter_snapshots.push(
    { ref: '777', team: 'MBAGALA', arrears: 900, snapshot_type: 'initial', weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'mi', created_at: '2026-07-24T04:00:00Z' },
    { ref: '777', team: 'MBAGALA', arrears: 800, snapshot_type: 'current', weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'mc', created_at: '2026-07-24T04:00:00Z' });
  const db = fakeDb(t);
  _clearWidgetCache(); _clearSummaryCache();
  await callApi(db, 'api_callRegister', ['d2', '', '', 'LEAD1', '0788111222'], NOW);
  const d = await callApi(db, 'api_callDailySummary', ['d2'], NOW);
  assert.equal(d.recovery.num, 150, 'KONGOWE only -- the code\'s teams, not the sheet\'s');
});

/* =====================================================================================
   THE SWITCH TO THE PORTAL, REVEALED BY THE PORTAL'S OWN RULE.
   =====================================================================================
     "some leaders aint seeing the 🔁 in call app"

   It used to be `K(cu.role) === 'ADMIN'` -- an exact match on the role string copied onto the
   handset at registration. The portal's door asks `user.tabs.includes('settings')`, the
   RESOLVED tab list, and the two disagree for exactly the people who complained. */
test('a leader whose ROLE grants settings sees the switch, whatever the role is called', async () => {
  const { callIsAdmin_ } = await import('../api/_lib/call-core.js');
  const codes = [{ name: 'ASHA JUMA', role: 'Management', tabs: [] }];
  const roles = [{ role: 'MANAGEMENT', tabs: ['dashboard', 'settings'] }];
  const cu = { name: 'ASHA JUMA', role: 'Management', is_leader: true };
  assert.equal(callIsAdmin_(cu, codes, roles), true,
    'an administrator to the portal is an administrator to the phone');
  /* AND THE CAPITALS DO NOT DECIDE IT. "Management" on the code beside "MANAGEMENT" in the
     roles table is one role spelled twice -- the Tunduru blackout for the third time. */
  assert.equal(callIsAdmin_({ ...cu, role: 'management' }, codes, roles), true);
});

test('a leader granted settings on their own code sees it too, and an officer never does', async () => {
  const { callIsAdmin_ } = await import('../api/_lib/call-core.js');
  const roles = [{ role: 'GMO', tabs: ['dashboard'] }];
  const onCode = [{ name: 'BOSS M', role: 'GMO', tabs: ['settings'] }];
  assert.equal(callIsAdmin_({ name: 'BOSS M', role: 'GMO', is_leader: true }, onCode, roles), true,
    'resolveTabs merges the code and the role -- so must this');
  // A role that grants nothing, on a code that grants nothing, is not an administrator.
  const plain = [{ name: 'BOSS M', role: 'GMO', tabs: [] }];
  assert.equal(callIsAdmin_({ name: 'BOSS M', role: 'GMO', is_leader: true }, plain, roles), false);
  /* AN OFFICER ON A TEAM CODE IS NEVER ONE, and this is the line that keeps rule 1: a handset
     that is not a leader returns before any read, so three hundred officers pay nothing. */
  assert.equal(callIsAdmin_({ name: 'BOSS M', role: 'ADMIN', is_leader: false }, onCode, roles), false);
});

test('the admin switch survives a roles table that will not answer', async () => {
  const { callIsAdmin_ } = await import('../api/_lib/call-core.js');
  // Reading fails -> empty lists -> not an admin. A hidden button is somebody asking a
  // question; a failed boot is an officer who cannot work.
  assert.equal(callIsAdmin_({ name: 'X', role: 'GMO', is_leader: true }, [], []), false);
  // ...except the one case that needs no read at all.
  assert.equal(callIsAdmin_({ name: 'X', role: 'ADMIN', is_leader: true }, [], []), true);
});

test('boot reveals the switch to a leader the portal would let in', async () => {
  const t = makeTables();
  t.access_codes.push({ code: 'MGR1', name: 'ASHA JUMA', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: [] });
  t.roles = [{ role: 'MANAGEMENT', tabs: ['dashboard', 'settings'] }];
  // Closed, which is when the switch is hidden from everybody who is not an administrator.
  t.settings = t.settings.filter(x => x.key !== 'SYSTEM_OPEN').concat([{ key: 'SYSTEM_OPEN', value: 'NO' }]);
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['dv1', '', '', 'MGR1', '0712999801', ''], NOW);
  const d = await callApi(db, 'api_callBoot', ['dv1'], NOW);
  assert.equal(d.ok, true);
  assert.equal(d.systemOpen, false, 'the system really is closed');
  assert.equal(d.systemAdmin, true, 'and this leader still gets the door to it');
});

test('every leader with an access code gets the door; an officer on a team code does not', async () => {
  /* "yes widen it to all leaders with access codes". `is_leader` is set only on the access-code
     branch of register(), so it IS the definition of "has a portal account" -- which makes it
     the right test for a button whose only purpose is to reach the portal. The phone reads
     `leader` for this; the server has always sent it. Pinned here because the call app now
     depends on that meaning, and a change to what is_leader means would silently hand three
     hundred officers a door. */
  const t = makeTables();
  t.access_codes.push({ code: 'GMO1', name: 'BOSS M', role: 'GMO', teams: ['KONGOWE'], tabs: [] });
  t.roles = [{ role: 'GMO', tabs: ['dashboard'] }];              // no settings: not an admin
  t.settings = t.settings.filter(x => x.key !== 'SYSTEM_OPEN').concat([{ key: 'SYSTEM_OPEN', value: 'NO' }]);
  const db = fakeDb(t);

  await callApi(db, 'api_callRegister', ['dv2', '', '', 'GMO1', '0712999802', ''], NOW);
  const lead = await callApi(db, 'api_callBoot', ['dv2'], NOW);
  assert.equal(lead.leader, true, 'registered on an access code');
  assert.equal(lead.systemAdmin, false, 'and NOT an administrator -- the portal would turn them away');

  // An ordinary officer, on the team code. Three hundred of these, and none of them gets it.
  await callApi(db, 'api_callRegister', ['dv3', 'JUMA ISSA', '', '', '0712999803', 'KON123', 'ST007/2026'], NOW);
  const off = await callApi(db, 'api_callBoot', ['dv3'], NOW);
  assert.equal(off.leader, false);
  assert.equal(off.systemAdmin, false);
});

/* =====================================================================================
   THE CALL LOG IS TRIMMED, AND THE REPORT SAYS SO RATHER THAN SHOWING A QUIET ZERO.
   =====================================================================================
     "please always autodelete call logs by keeping only last week and current [2]"

   977,000 rows after one month, on the table the phone reads all day, so the retention is the
   right call. But a leader can still pick any two dates on this report -- and a range reaching
   past the cut would come back as every officer at nought calls, which reads as a team that did
   no work rather than as a book that no longer holds it. Silence reading as success, on people's
   performance. */
test('the calls report says when the range reaches before what is kept', async () => {
  const db = fakeDb(makeTables());
  await callApi(db, 'api_callRegister', ['bR', '', '', 'LEAD1', '0712999901', ''], NOW);

  // Inside the window: this week and last week, nothing to warn about.
  const near = await callApi(db, 'api_callReport', ['bR', '2026-07-20', '2026-07-24', '', ''], NOW);
  assert.equal(near.keepFrom, '2026-07-13', 'the Monday of last week, matching prune_call_logs');
  assert.ok(!near.prunedNote, 'a range inside the window is not qualified');

  // Reaching back past the cut: the figures are short, and the report has to say why.
  const far = await callApi(db, 'api_callReport', ['bR', '2026-06-01', '2026-07-24', '', ''], NOW);
  assert.ok(far.prunedNote, 'a range before the cut is explained, never left looking like nil work');
  assert.match(far.prunedNote, /2026-07-13/, 'and it names the date the log now starts at');
});

test('the customer sheet says how far back the payment book now goes', async () => {
  /* "always auto delete received payments with 2 weeks lifetime"

     This screen has no date range -- it shows the newest forty payments and nothing else -- and
     it exists so an officer can answer "did my payment arrive?" for somebody standing in front
     of them. After the trim, a customer asking about last month gets an empty list, which an
     officer would reasonably read out as "your payment never came". That is the worst sentence
     this system could put in anybody's mouth, so the sheet carries the date the book starts at
     and can say so instead. */
  const t = makeTables();
  t.received_payments = [{ id: 'p1', ref_no: '555', team: 'KONGOWE', amount_paid: 5000,
    paid_at: '2026-07-24', transaction_id: 'TX1' }];
  const db = fakeDb(t);
  // The CUSTOMER's own door -- they type their reference number, no handset involved.
  const sheet = await callApi(db, 'api_customerLookup', ['555', ''], NOW);
  assert.equal(sheet.paymentsKeptFrom, '2026-07-13',
    'the Monday of last week, matching prune_received_payments');
  assert.equal(sheet.payments.length, 1, 'and a payment inside the window is still listed');
});

/* THE BURST. pg_stat_activity on the morning the dashboard would not load: 27 queries active
   at once, nearly all the totals functions, nothing old, nothing blocked -- three hundred
   handsets re-asking for the strip after an upload, every one of them running buildDashboard
   side by side. One computation per scope now, a few at a time, and the last known strip
   served while the line is long. */
test('a burst of handsets on one team computes the strip once', async () => {
  const { _clearSummaryCache } = await import('../api/_lib/call-core.js');
  const db = fakeDb(makeTables());
  await callApi(db, 'api_callRegister', ['b1', 'JUMA ISSA', '', '', '0712999701', 'KON123', 'ST008/2026'], NOW);
  await callApi(db, 'api_callRegister', ['b2', 'ASHA', '', '', '0712999702', 'KON123', 'ST009/2026'], NOW);
  let reads = 0;
  const from0 = db.from.bind(db), rpc0 = db.rpc.bind(db);
  db.from = (...a) => { reads += 1; return from0(...a); };
  db.rpc = (...a) => { reads += 1; return rpc0(...a); };
  _clearSummaryCache();
  await callApi(db, 'api_callDailySummary', ['b1'], NOW);
  const alone = reads;
  _clearSummaryCache(); reads = 0;
  const [x, y] = await Promise.all([
    callApi(db, 'api_callDailySummary', ['b1'], NOW),
    callApi(db, 'api_callDailySummary', ['b2'], NOW),
  ]);
  // Two handsets at once cost one strip plus two device lookups, not two strips.
  assert.ok(reads <= alone + 4, `two handsets at once cost ${reads} reads; one alone cost ${alone}`);
  assert.equal(x.col.pct, y.col.pct);
  assert.equal(x.cached, false);
  assert.equal(y.cached, false, 'shared, not served from a cache that did not exist yet');
});

test('while the line is full, a handset whose scope has a strip gets the last one at once', async () => {
  const { _clearSummaryCache } = await import('../api/_lib/call-core.js');
  _clearSummaryCache();
  const db = fakeDb(makeTables());
  await callApi(db, 'api_callRegister', ['sA', 'MBAGALA OFFICER', '', '', '0712999721', 'MBA456', 'ST010/2026'], NOW);
  await callApi(db, 'api_callRegister', ['sB', 'JUMA ISSA', '', '', '0712999722', 'KON123', 'ST011/2026'], NOW);
  // KONGOWE has a strip from earlier; two minutes on it is past its TTL.
  const first = await callApi(db, 'api_callDailySummary', ['sB'], NOW);
  assert.equal(first.cached, false);
  const later = NOW + 130000;
  // One slot only, and MBAGALA's computation is slow enough to hold it.
  process.env.CALL_SUMMARY_MAX_INFLIGHT = '1';
  const from0 = db.from.bind(db);
  let slow = true;
  db.from = (...a) => {
    const q = from0(...a);
    if (!slow) return q;
    const then0 = q.then.bind(q);
    q.then = (ok, bad) => new Promise(r => setTimeout(r, 120)).then(() => then0(ok, bad));
    return q;
  };
  try {
    const a = callApi(db, 'api_callDailySummary', ['sA'], later);     // holds the one slot
    let aDone = false;
    a.then(() => { aDone = true; }, () => { aDone = true; });
    await new Promise(r => setTimeout(r, 10));
    const b = await callApi(db, 'api_callDailySummary', ['sB'], later);
    assert.equal(aDone, false, 'MBAGALA was still holding the slot when KONGOWE was answered');
    assert.equal(b.cached, true);
    assert.equal(b.stale, true, 'the last strip, marked stale, not a wait in the line');
    assert.equal(b.computedAt, NOW);
    slow = false;
    const ra = await a;
    assert.equal(ra.cached, false);
    // The refresh that joined the line lands afterwards: KONGOWE is fresh again.
    await new Promise(r => setTimeout(r, 150));
    const b2 = await callApi(db, 'api_callDailySummary', ['sB'], later + 1);
    assert.equal(b2.cached, true);
    assert.equal(b2.stale, undefined);
    assert.equal(b2.computedAt, later);
  } finally { delete process.env.CALL_SUMMARY_MAX_INFLIGHT; }
});

test('daily summary strip reconciles with the dashboard rule (Friday = yesterday basis)', async () => {
  const db = await registeredDb();
  const d = await callApi(db, 'api_callDailySummary', ['d1'], NOW);
  assert.equal(d.ok, true);
  assert.equal(d.period, 'day');
  assert.ok(Math.abs(d.col.pct - 500 / 1500) < 1e-9);          // KONGOWE today: PAID 500 of 1500 expected
  assert.equal(d.recovery.den, 400);                            // THURSDAY's uncollected -- the basis rule
  assert.equal(d.recovery.num, 150);                            // FRI deck: initial 500 - current 350
  assert.equal(d.recovery.basis, 'yesterday');
  assert.ok(Math.abs(d.recovery.pct - 0.375) < 1e-9);
  assert.ok(Math.abs(d.sales.pct - 200000 / 4000000) < 1e-9);   // month-to-date vs the MONTHLY target x 1 team
  assert.equal(d.sales.basis, 'month');
  // Col wiki: Thursday's 400 expected + Friday's 1500, none of Thursday's collected, 500 of Friday's.
  assert.equal(d.weekCol.den, 1900);
  assert.equal(d.weekCol.num, 500);
});

test('sales is month-to-date on the WEEKEND too, and defaults to 100m a team', async () => {
  const db = fakeDb(makeTables());
  db._dump('settings').length = 0;                              // no target configured -- the default stands
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  const sat = Date.parse('2026-07-25T09:00:00Z');               // Saturday
  const d = await callApi(db, 'api_callDailySummary', ['d1'], sat);
  assert.equal(d.sales.basis, 'month');
  assert.equal(d.sales.num, 200000);                            // still the month, not the week
  assert.equal(d.sales.den, 100000000);                         // 5m x 5 days x 4 weeks, one team
});

/* REC LEO. On a weekend the strip's Rec is the whole week Mon-Fri, because decks are per
   weekday and there is no Saturday or Sunday one to read. That total is the right thing to
   chase and it cannot answer the question an officer asks at the door: what did the LAST day
   actually bring in? A steady week and a week carried entirely by Friday print the same Rec. */
test('Rec leo: the weekend strip carries the newest deck day beside the week total', async () => {
  const { _clearSummaryCache, _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearSummaryCache(); _clearWidgetCache();
  const t = makeTables();
  /* A SECOND DECK DAY, so the week and the latest day are DIFFERENT numbers. A fixture where
     they coincide would pass whether or not the code distinguishes them, which is no test. */
  t.defaulter_snapshots.push(
    { ref: '556', team: 'KONGOWE', arrears: 300, snapshot_type: 'initial', weekday: 'THU', snapshot_date: '2026-07-23', upload_batch: 'ti', created_at: '2026-07-23T04:00:00Z' },
    { ref: '556', team: 'KONGOWE', arrears: 250, snapshot_type: 'current', weekday: 'THU', snapshot_date: '2026-07-23', upload_batch: 'tc', created_at: '2026-07-23T04:00:00Z' },
  );
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['dRT', 'JUMA ISSA', '', '', '0712999777', 'KON123', 'ST012/2026'], NOW);
  const sat = Date.parse('2026-07-25T09:00:00Z');            // Saturday: no deck of its own
  const d = await callApi(db, 'api_callDailySummary', ['dRT'], sat);

  assert.equal(d.period, 'week');
  assert.equal(d.recovery.num, 200, 'the week: THU 300-250 = 50, plus FRI 500-350 = 150');
  assert.ok(d.recToday, 'the newest paired day travels beside the week');
  assert.equal(d.recToday.num, 150, 'Friday ALONE -- not the week, and not the sum');
  assert.equal(d.recToday.day, 'FRI');
  assert.equal(d.recToday.date, '2026-07-24');
  /* THE LABEL MUST NOT SAY "LEO". Saturday has no deck, so this is Friday's money; a figure
     printed as today's when it is not is the one mistake this whole strip cannot afford. */
  assert.equal(d.recToday.isToday, false);

  // On a WEEKDAY the latest day IS today, and it agrees with Rec to the shilling -- the phone
  // hides the tile there rather than printing one number twice under two labels.
  _clearSummaryCache(); _clearWidgetCache();
  const db2 = fakeDb(makeTables());
  await callApi(db2, 'api_callRegister', ['dRT2', 'JUMA ISSA', '', '', '0712999778', 'KON123', 'ST013/2026'], NOW);
  const fri = await callApi(db2, 'api_callDailySummary', ['dRT2'], NOW);
  assert.equal(fri.period, 'day');
  assert.equal(fri.recToday.isToday, true);
  assert.equal(fri.recToday.num, fri.recovery.num);
});

/* SATURDAY IS A WORKING DAY, AND THE WEEKEND VIEW WAS THROWING IT AWAY.
   The weekend aggregation walked MON..FRI over a MON..FRI date range, on the assumption that a
   weekend has no decks. This operation uploads one: on 2026-08-29 the live book held 18,224
   initial and 18,150 current rows filed under weekday SAT. Both were outside the range AND
   outside the loop, so a whole day of recovery work was missing from the week's total and the
   phone's Rec quietly fell back to Friday's money. */
test('a Saturday deck counts: the week includes it and Rec leo is Saturday\'s own', async () => {
  const { _clearSummaryCache, _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearSummaryCache(); _clearWidgetCache();
  const t = makeTables();
  const SATDAY = '2026-07-25';                       // the Saturday after the fixture's Friday
  t.defaulter_snapshots.push(
    { ref: '557', team: 'KONGOWE', arrears: 900, snapshot_type: 'initial', weekday: 'SAT', snapshot_date: SATDAY, upload_batch: 'si', created_at: SATDAY + 'T04:00:00Z' },
    { ref: '557', team: 'KONGOWE', arrears: 600, snapshot_type: 'current', weekday: 'SAT', snapshot_date: SATDAY, upload_batch: 'sc', created_at: SATDAY + 'T04:00:00Z' },
  );
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['dSAT', 'JUMA ISSA', '', '', '0712999776', 'KON123', 'ST014/2026'], NOW);
  const d = await callApi(db, 'api_callDailySummary', ['dSAT'], Date.parse(SATDAY + 'T09:00:00Z'));

  assert.equal(d.period, 'week');
  // FRI 500-350 = 150, SAT 900-600 = 300. Before the fix the week read 150 and Saturday's 300
  // was nowhere -- not in the total, not on the strip.
  assert.equal(d.recovery.num, 450, 'Saturday\'s recovery counts towards the week');
  assert.equal(d.recToday.day, 'SAT', 'and it is the newest deck day');
  assert.equal(d.recToday.num, 300, 'Saturday alone, not the week');
  assert.equal(d.recToday.isToday, true, 'so the phone says "Rec leo", not another day\'s name');
});

test('follow-up: validations enforced; expected customers get a followup stub for the FK', async () => {
  const db = await registeredDb();
  await assert.rejects(() => callApi(db, 'api_callAddComment', ['d1', { ref: '111', fu: 'AMETOA AHADI' }], NOW), /promise date/i);
  const r = await callApi(db, 'api_callAddComment', ['d1', { ref: '111', team: 'KONGOWE', name: 'AMINA H', fu: 'ANALIPA LEO', comment: 'atalipa mchana' }], NOW);
  assert.equal(r.ok, true);
  assert.ok(db._dump('followup_status').some(s => s.ref === '111'));   // stub created -- ref 111 wasn't a defaulter
  const c = await callApi(db, 'api_callComments', ['d1', '111'], NOW);
  assert.equal(c.items.length, 1);
  assert.equal(c.items[0].by, 'JUMA ISSA');
  assert.equal(c.items[0].fu, 'ANALIPA LEO');
});

test('the Expected card wears the last follow-up status, same as a defaulter card', async () => {
  // "some cards show the latest comment type before opening ... all should. in both expected
  // and def pannels" -- the expected/kesho branch hard-coded fuStatus: '' and never read
  // followup_status back, so a status saved against an Expected customer was invisible on
  // the list and the next officer rang them again.
  const db = await registeredDb();
  await callApi(db, 'api_callAddComment', ['d1', { ref: '111', team: 'KONGOWE', name: 'AMINA H', fu: 'ANALIPA LEO', comment: 'atalipa mchana' }], NOW);
  const d = await callApi(db, 'api_callList', ['d1', 'today'], NOW);
  assert.equal(d.rows.find(r => r.ref === '111').fuStatus, 'ANALIPA LEO');
  assert.equal(d.rows.find(r => r.ref === '222').fuStatus, '', 'a customer nobody has followed up stays blank');
});

test('a comment without a status keeps the status -- on the record and on the card', async () => {
  // "latest comments don't always ferment on the top card as some of them do" -- the form
  // accepts a status OR a bare comment, and the bare comment used to write fu_status: null
  // over whatever the card was wearing.
  const db = await registeredDb();
  await callApi(db, 'api_callAddComment', ['d1', { ref: '555', team: 'KONGOWE', name: 'DEF GUY', fu: 'ANALIPA LEO', comment: 'first pass' }], NOW);
  await callApi(db, 'api_callAddComment', ['d1', { ref: '555', team: 'KONGOWE', name: 'DEF GUY', fu: '', comment: 'niliongea na mke wake' }], NOW);
  const st = db._dump('followup_status').find(s => s.ref === '555');
  assert.equal(st.fu_status, 'ANALIPA LEO', 'the standing status survives a bare comment');
  assert.equal(st.last_comment, 'niliongea na mke wake', 'while the comment trail moves on');
  const d = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW);
  assert.equal(d.rows.find(r => r.ref === '555').fuStatus, 'ANALIPA LEO');
  // A NEW chosen status still replaces the old one -- keeping is for bare comments only.
  await callApi(db, 'api_callAddComment', ['d1', { ref: '555', team: 'KONGOWE', name: 'DEF GUY', fu: 'AMETOA AHADI', promiseDate: '2026-07-28' }], NOW);
  assert.equal(db._dump('followup_status').find(s => s.ref === '555').fu_status, 'AMETOA AHADI');
});

test('reports are leader-only and live-scoped off the teams role columns', async () => {
  const db = await registeredDb();
  await callApi(db, 'api_callSync', ['d1', [
    { ts: T1, dur: 60, dir: 'out', num: '0712000001' },
    { ts: T1 + 60000, dur: 30, dir: 'in', num: '0715000001' },
    { ts: T1 + 120000, dur: 5, dir: 'out', num: '0799999999', outcome: 'MISSED' },
  ]], NOW);
  await assert.rejects(() => callApi(db, 'api_callReport', ['d1', '2026-07-24', '2026-07-24'], NOW), /Leader access only/);
  const d = await callApi(db, 'api_callReport', ['d2', '2026-07-24', '2026-07-24'], NOW);
  assert.equal(d.ok, true);
  assert.deepEqual(d.debugScope, ['KONGOWE']);                 // resolved LIVE from teams.recovery = ASHA JUMA
  assert.equal(d.totals.calls, 3);
  assert.equal(d.totals.portfolio, 2);
  const u = d.users.find(x => x.name === 'JUMA ISSA');
  assert.equal(u.calls, 3);
  assert.equal(u.expected, 1);
  assert.equal(u.defaulter, 1);
  assert.equal(u.position, 'Officer');
  assert.deepEqual(d.byCategory.map(c => c.category), ['EXPECTED', 'DEFAULTER', 'OTHER']);
});

/* RIPOTI COUNTS CUSTOMERS TALKED TO (handbook Part 186):

     "Even at "ripoti" in calls interface - no of calls should be no of dinstict customers someone talked too - then majaribio carry all
      portifolio dials."                                                                                      -- the owner, 1 Dec 2026

   The report carries, beside the figures it always had, the two the Presentation's HOPE Calls slide has been counted by since 29 Nov
   (callPortfolioFigures): pfCalls = the portfolio numbers SPOKEN TO for longer than the minimum seconds, a number once a day however often
   it was rung; pfDials = every dial to a portfolio number. The phone's Ripoti draws those two as Simu and Majaribio. */
const RIPOTI_CALLS = [
  // "calling 1x5 = 1 call": the expected customer is rung five times and spoken to once (30 s)
  { ts: T1, dur: 0, dir: 'out', num: '0712000001' }, { ts: T1 + 1000, dur: 3, dir: 'out', num: '0712000001' }, { ts: T1 + 2000, dur: 30, dir: 'out', num: '0712000001' },
  { ts: T1 + 3000, dur: 0, dir: 'out', num: '0712000001' }, { ts: T1 + 4000, dur: 5, dir: 'out', num: '0712000001' },
  // the defaulter's guarantor is rung three times and never spoken to: five seconds is NOT longer than the minimum of five
  { ts: T1 + 5000, dur: 5, dir: 'out', num: '0715000001' }, { ts: T1 + 6000, dur: 0, dir: 'out', num: '0715000001' }, { ts: T1 + 7000, dur: 4, dir: 'out', num: '0715000001' },
  // the defaulter himself is spoken to (20 s)
  { ts: T1 + 8000, dur: 20, dir: 'out', num: '0714000001' },
  // the collection customer's own guarantor is rung once and hangs up after two seconds: a number rung on the collection list that was NOT talked to (so "rung" and "talked to" differ on both lists)
  { ts: T1 + 9500, dur: 2, dir: 'out', num: '0713000001' },
  // a number that is nobody's on the book, talked to for a minute: not a call of Ripoti, and not a dial of it either
  { ts: T1 + 9000, dur: 60, dir: 'out', num: '0799999999' },
  // the day before, the same expected customer is spoken to again: a number counts once a DAY
  { ts: T1 - 86400000, dur: 12, dir: 'out', num: '0712000001' },
];
test('RIPOTI COUNTS CUSTOMERS TALKED TO: Simu is the portfolio numbers spoken to (once a day, however often rung), Majaribio is every portfolio dial, and the figures the report always had are as they were', async () => {
  const db = await registeredDb();
  await callApi(db, 'api_callSync', ['d1', RIPOTI_CALLS], NOW);
  const d = await callApi(db, 'api_callReport', ['d2', '2026-07-23', '2026-07-24'], NOW);
  assert.equal(d.ok, true);
  // the two new figures
  assert.equal(d.totals.pfCalls, 3, 'the expected customer on two days (1 + 1) and the defaulter (1): three customers talked to; the guarantor rung three times was never spoken to');
  assert.equal(d.totals.pfDials, 11, 'every dial to a portfolio number: 5 + 3 + 1 + 1 today and 1 yesterday; the stranger\'s minute is not one of them');
  // the figures the report always had, untouched (the portal's Call Reports tab reads these)
  assert.equal(d.totals.dials, 12, 'every dial of every kind');
  assert.equal(d.totals.calls, 6, 'numbers rung, a number once a day: the customer (two days), her guarantor, the defaulter\'s guarantor, the defaulter, the stranger');
  assert.equal(d.totals.portfolio, 5);
  assert.equal(d.totals.nonPortfolio, 1);
  assert.equal(d.totals.connected, 4, 'numbers reached of every kind: the three customers talked to and the stranger');
  assert.equal(d.totals.duration, 0 + 3 + 30 + 0 + 5 + 5 + 0 + 4 + 20 + 2 + 12, 'talk time is portfolio talk time, as before');
  assert.equal(d.totals.otherDuration, 60);
  // the officer's own row: the same figures, and COL / REC are the customers talked to by list
  const u = d.users.find(x => x.name === 'JUMA ISSA');
  assert.deepEqual([u.pfCalls, u.pfDials, u.pfExpected, u.pfDefaulter], [3, 11, 2, 1], 'two talks with the collection customer (two days), one with the defaulter');
  assert.deepEqual([u.calls, u.dials, u.expected, u.defaulter, u.nonPortfolio], [6, 12, 3, 2, 1], 'numbers rung by list are as they were, and are NOT the customers talked to: three rung on the collection list (two talked to), two on the defaulters book (one talked to)');
  // a leader who made no call is on the board at nought, never missing and never "not known"
  const asha = d.users.find(x => x.name === 'ASHA JUMA');
  assert.deepEqual([asha.pfCalls, asha.pfDials, asha.pfExpected, asha.pfDefaulter], [0, 0, 0, 0]);
  // the team's line
  const tm = d.teams.find(x => x.team === 'KONGOWE');
  assert.deepEqual([tm.pfCalls, tm.pfDials], [3, 11]);
  // the rule, in words, with the minimum it was counted by
  assert.equal(d.reachKnown, true); assert.equal(d.reachMin, 5);
  assert.ok(d.rulePf.includes('zaidi ya sekunde 5') && d.rulePf.includes('for over 5 seconds'), d.rulePf);
  assert.ok(d.rulePf.includes('mara moja kwa siku') && d.rulePf.includes('once a day') && d.rulePf.includes('Majaribio = kila upigaji kwa namba za portfolio'), d.rulePf);
  assert.equal(d.ruleNotePf, undefined, 'no note where the figures are known');
  assert.ok(d.rule && d.rule !== d.rulePf, 'the older sentence is still sent for the screens that count numbers rung');
  // ONE DEFINITION with the Presentation's HOPE Calls slide: the board's rows, made from the very same call rows, say the same two figures
  const logs = db._dump('call_logs');
  const board = boardRowsFromLogs(logs, '2026-07-23', '2026-07-24', 5).find(b => b.name === 'JUMA ISSA');
  assert.deepEqual([board.pfCalls, board.pfDials], [u.pfCalls, u.pfDials], 'the slide and Ripoti cannot disagree about what a call is');
  // each day's own row carries the same two figures (the helper's "today" is read off these): Friday 2 and 10, Thursday 1 and 1
  const dayOf = k => d.byDay.filter(r => r.day === k && r.officer === 'JUMA ISSA').map(r => [r.pfCalls, r.pfDials]);
  assert.deepEqual(dayOf('2026-07-24'), [[2, 10]]); assert.deepEqual(dayOf('2026-07-23'), [[1, 1]]);
  assert.deepEqual(d.byDay.map(r => [r.calls, r.dials]).sort(), [[1, 1], [5, 11]].sort(), 'and the figures a day\'s row always had are as they were');
  // one day alone: the day before is its own count
  const fri = await callApi(db, 'api_callReport', ['d2', '2026-07-24', '2026-07-24'], NOW);
  assert.deepEqual([fri.totals.pfCalls, fri.totals.pfDials], [2, 10]);
  const thu = await callApi(db, 'api_callReport', ['d2', '2026-07-23', '2026-07-23'], NOW);
  assert.deepEqual([thu.totals.pfCalls, thu.totals.pfDials], [1, 1]);
});

test('RIPOTI, THE MINIMUM AND THE UNKNOWN: the setting decides what "talked to" is; where the database is behind the rule the spoken-to figures are null (a dash, never a nought) and the note names the file; the dials are still known', async () => {
  const db = await registeredDb();
  await callApi(db, 'api_callSync', ['d1', RIPOTI_CALLS], NOW);
  // a longer minimum: 12 seconds is no longer a talk, 20 and 30 still are
  db._dump('settings').push({ key: 'CALL_MIN_SECS', value: '12' });
  const strict = await callApi(db, 'api_callReport', ['d2', '2026-07-23', '2026-07-24'], NOW + 60000);
  assert.equal(strict.reachMin, 12);
  assert.deepEqual([strict.totals.pfCalls, strict.totals.pfDials], [2, 11], 'the 12-second talk of the day before is not longer than twelve; the dials do not move with the setting');
  const su = strict.users.find(x => x.name === 'JUMA ISSA');
  assert.deepEqual([su.pfExpected, su.pfDefaulter, su.expected, su.defaulter], [1, 1, 3, 2], 'COL and REC move with the setting (customers talked to); the numbers rung by list do not');
  assert.ok(strict.rulePf.includes('zaidi ya sekunde 12'), strict.rulePf);
  // a rollup from a database function older than db/RUN-ME-088: its 'd' rows carry no mark, so what was reached is not known
  const roll = callRollupRows(db._dump('call_logs'), undefined, 5).map(r => (r.kind === 'd' ? { ...r, outcome: null } : r));
  const old = { ...db, from: (...a) => db.from(...a), rpc: (name, args) => (name === 'call_report_rollup' ? Promise.resolve({ data: roll, error: null }) : db.rpc(name, args)) };
  const d = await callApi(old, 'api_callReport', ['d2', '2026-07-23', '2026-07-24'], NOW + 120000);
  assert.equal(d.reachKnown, false);
  assert.equal(d.totals.pfCalls, null, 'not known is null, never 0');
  assert.equal(d.totals.pfDials, 11, 'a dial needs no rule: it is known');
  const u = d.users.find(x => x.name === 'JUMA ISSA');
  assert.deepEqual([u.pfCalls, u.pfExpected, u.pfDefaulter, u.pfDials], [null, null, null, 11]);
  assert.equal(d.teams.find(x => x.team === 'KONGOWE').pfCalls, null);
  assert.deepEqual(d.byDay.map(r => [r.pfCalls, r.pfDials]).sort((a, b) => a[1] - b[1]), [[null, 1], [null, 10]], 'a day\'s row too: not known, with its dials');
  assert.ok(d.ruleNotePf && d.ruleNotePf.includes('db/RUN-ME-088') && d.ruleNotePf.includes('Simu'), 'the phone is told which file to run, in its own words');
  // the portal's narrowing to ONE officer adds its totals up from the officers' rows: what is not known stays null there too, never the nought a sum of nulls would give
  const oneOld = await reportCoreForPortal(old, { name: 'ADMIN', role: 'ADMIN', teams: null, tabs: ['calls'] }, { from: '2026-07-23', to: '2026-07-24', user: 'JUMA ISSA' }, NOW + 180000);
  assert.equal(oneOld.user, 'JUMA ISSA'); assert.ok(oneOld.userTeams.includes('KONGOWE'), 'the narrowing ran: ' + JSON.stringify(oneOld.userTeams));
  assert.deepEqual([oneOld.totals.pfCalls, oneOld.totals.connected, oneOld.totals.pfDials, oneOld.totals.dials], [null, null, 11, 12]);
  // and where it IS known, the narrowed totals are the officers' own figures added up
  const oneNew = await reportCoreForPortal(db, { name: 'ADMIN', role: 'ADMIN', teams: null, tabs: ['calls'] }, { from: '2026-07-23', to: '2026-07-24', user: 'JUMA ISSA' }, NOW + 240000);
  assert.deepEqual([oneNew.totals.pfCalls, oneNew.totals.pfDials], [2, 11], 'at the twelve-second minimum this book is on: two customers talked to, eleven portfolio dials');
  assert.ok(!d.rulePf.includes('sekunde 5'), 'and the rule is not said with a minimum nobody counted by');
});

/* What one calls report asks the database for, with the function installed, ten minutes after the last one (so nothing is still remembered): the handset, the teams with the
   codes and roles laid over them (readTeamsAll), the officers, and the ONE grouped answer. Measured on the code as it was before 1 Dec 2026 and on the change: the same six.
   SINCE 13 DEC 2026 (handbook Part 215) A SEVENTH, AND THE REASON IT IS HERE: HR's registry, three columns (the staff ID, the name, the status), read beside the other reads
   of the report's one wave, so that an officer who signed in by staff ID is listed under the registry's name and nothing typed is ever shown ("I no longer expect to see fake
   names at ripoti of staff who login by ID", the owner). It is kept a minute for the whole process, so a second report inside the minute asks six again (the test below
   counts both). The report is a leader's tap; nothing was added to a list, the sync, the boot or the bell. */
const REPORT_ASKS = ['from:call_users', 'from:teams', 'from:access_codes', 'from:roles', 'from:call_users', 'rpc:call_report_rollup', 'from:staff_registry'];
test('THE CALLS REPORT COSTS WHAT IT COST, AND THE TWO ROADS AGREE: with the database function installed the customers-talked-to figures are read off the one grouped answer the report already asked for, and they equal the row road\'s', async () => {
  const slowDb = await registeredDb();
  await callApi(slowDb, 'api_callSync', ['d1', RIPOTI_CALLS], NOW);
  const slow = await callApi(slowDb, 'api_callReport', ['d2', '2026-07-23', '2026-07-24'], NOW);
  // the live book: db/RUN-ME-042 and 088 are run, so the report asks the function (the fake's transcription of the SQL)
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  const db = fakeDb(makeTables(), { rpc: CALL_REPORT_RPC });
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  await callApi(db, 'api_callRegister', ['d2', '', '', 'LEAD1', '0788111222'], NOW);
  await callApi(db, 'api_callSync', ['d1', RIPOTI_CALLS], NOW);
  const fast = await callApi(db, 'api_callReport', ['d2', '2026-07-23', '2026-07-24'], NOW);
  assert.deepEqual(fast.totals, slow.totals, 'the function\'s road and the row road say the same totals, the two new figures among them');
  assert.deepEqual([fast.totals.pfCalls, fast.totals.pfDials], [3, 11]);
  const pick = r => r.users.map(u => [u.name, u.pfCalls, u.pfDials, u.pfExpected, u.pfDefaulter, u.calls, u.dials]);
  assert.deepEqual(pick(fast), pick(slow), 'and the same for every officer');
  assert.deepEqual(fast.teams, slow.teams);
  assert.equal(fast.rulePf, slow.rulePf);
  const asks = [];
  const spy = { ...db, from: t => { asks.push('from:' + t); return db.from(t); }, rpc: (n, a) => { asks.push('rpc:' + n); return db.rpc(n, a); } };
  await callApi(spy, 'api_callReport', ['d2', '2026-07-23', '2026-07-24'], NOW + 600000);
  const names = [...new Set(asks)].sort();
  assert.ok(names.includes('rpc:call_report_rollup'), 'the one grouped answer is what it reads: ' + names.join(', '));
  assert.ok(!names.includes('from:call_logs'), 'never the call rows themselves where the function answers');
  assert.ok(!names.some(n => /call_board_rollup|followup_status|repayment_snapshots|defaulter_snapshots/.test(n)), 'and nothing of the books or the slide\'s function: ' + names.join(', '));
  assert.equal(asks.filter(a => a === 'rpc:call_report_rollup').length, 1, 'asked once');
  // THE WHOLE LIST OF WHAT A REPORT ASKS, pinned: the manager's name and the two new figures came from what was already read, so the list is exactly what it was before 1 Dec 2026
  // (one more ask anywhere here is a read added to the call app's report: CLAUDE.md section 1)
  if (process.env.SHOW_ASKS) console.log('ASKS ' + JSON.stringify(asks));
  assert.deepEqual(asks.slice().sort(), REPORT_ASKS.slice().sort(), 'the report asks: ' + JSON.stringify(asks));
});

test('CALL REPORTS, BY TEAM: each team\'s line names its MANAGER as Teams & Staff holds it, a cell that names nobody is nobody, and the branch is still sent', async () => {
  // the book is made BEFORE anybody signs in: the teams are read once for a database and kept (readTeamsAll), so a cell changed afterwards would not be seen
  const t = makeTables();
  t.teams.find(x => x.team === 'KONGOWE').branch = 'KIBAHA-KONGOWE';
  t.teams.find(x => x.team === 'MBAGALA').manager = 'NO MANAGER';
  t.teams.push({ team: 'CHANIKA', opm: null, recovery: null, gmo: null, manager: ' - ', credit: null, expected: null, bike: null, team_code: 'CHA789' });
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  await callApi(db, 'api_callRegister', ['d2', '', '', 'LEAD1', '0788111222'], NOW);
  await callApi(db, 'api_callRegister', ['m1', 'MBA OFFICER', '', '', '0711000111', 'MBA456', 'ST015/2026'], NOW);
  await callApi(db, 'api_callRegister', ['c1', 'CHA OFFICER', '', '', '0711000222', 'CHA789', 'ST016/2026'], NOW);
  await callApi(db, 'api_callSync', ['d1', RIPOTI_CALLS], NOW);
  await callApi(db, 'api_callSync', ['m1', [{ ts: T1, dur: 40, dir: 'out', num: '0712000003' }]], NOW);
  await callApi(db, 'api_callSync', ['c1', [{ ts: T1, dur: 40, dir: 'out', num: '0799000000' }]], NOW);
  const d = await reportCoreForPortal(db, ADMIN_U, { from: '2026-07-23', to: '2026-07-24' }, NOW + 900000);
  const by = Object.fromEntries(d.teams.map(t => [t.team, t]));
  assert.equal(by.KONGOWE.manager, 'BOB M');
  assert.equal(by.KONGOWE.branch, 'KIBAHA-KONGOWE', 'the branch is still in the answer: only the table stopped drawing it');
  assert.equal(by.MBAGALA.manager, null, '"NO MANAGER" is a way of saying nobody, not a person');
  assert.equal(by.CHANIKA.manager, null, 'and so is a dash');
  assert.deepEqual([by.KONGOWE.pfCalls, by.KONGOWE.pfDials, by.MBAGALA.pfCalls, by.MBAGALA.pfDials], [3, 11, 1, 1]);
  // narrowed to one person's teams, the totals are added up again from the people left: the two figures with them
  const one = await reportCoreForPortal(db, ADMIN_U, { from: '2026-07-23', to: '2026-07-24', user: 'MBA OFFICER' }, NOW + 900000);
  assert.deepEqual([one.totals.pfCalls, one.totals.pfDials, one.totals.calls], [1, 1, 1]);
  assert.deepEqual(one.teams.map(t => [t.team, t.manager]), [['MBAGALA', null]]);
});

/* "There is roles expected and pmo expected, recovery and pmo recovery -- which one should be
 * the one?" Same job, two name sources: a name on the teams sheet's role columns got the clean
 * label, while a free-typed access-code role like PMO RECOVERY surfaced as its own "Pmo
 * recovery" group in the Ripoti role picker, splitting one role's people and totals in two.
 * The owner confirmed they are the same job, so the registration-role fallback folds them in.
 */
test('a PMO RECOVERY access code groups under Recovery, not a second role of its own', async () => {
  const db = await registeredDb();
  // CAREEN holds a PMO RECOVERY code and is NOT on the teams sheet's role columns.
  db._dump('access_codes').push({ code: 'REC9', name: 'CAREEN G', role: 'PMO RECOVERY', teams: ['KONGOWE'], tabs: [] });
  await callApi(db, 'api_callRegister', ['d9', '', '', 'REC9', '0788555666'], NOW);
  await callApi(db, 'api_callSync', ['d9', [{ ts: T1, dur: 40, dir: 'out', num: '0712000001' }]], NOW);
  const d = await callApi(db, 'api_callReport', ['d2', '2026-07-24', '2026-07-24'], NOW);
  const careen = d.users.find(x => x.name === 'CAREEN G');
  assert.equal(careen.position, 'Recovery',
    'the registration role folds into the teams-sheet label -- one Recovery group, not two');
  // ASHA holds the sheet's recovery column itself: both land in the SAME picker group.
  const asha = d.users.find(x => x.name === 'ASHA JUMA');
  assert.equal(asha && asha.position, 'Recovery');
});

test('Ripoti team dropdown: the list is what you may see, and picking one narrows the report', async () => {
  const db = await registeredDb();
  await callApi(db, 'api_callRegister', ['d3', '', '', 'ADMIN1', '0788333444'], NOW);
  await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 60, dir: 'out', num: '0712000001' }]], NOW);

  // A leader tied to one team is offered only that team...
  const one = await callApi(db, 'api_callReport', ['d2', '2026-07-24', '2026-07-24'], NOW);
  assert.deepEqual(one.teamChoices, ['KONGOWE']);
  assert.equal(one.team, '');

  // ...and naming a team they do not lead changes nothing -- the dropdown is not a back door.
  const sneak = await callApi(db, 'api_callReport', ['d2', '2026-07-24', '2026-07-24', 'MBAGALA'], NOW);
  assert.equal(sneak.team, '');
  assert.deepEqual(sneak.debugScope, ['KONGOWE']);
  assert.equal(sneak.totals.calls, one.totals.calls);

  // Someone who sees everything is offered every team on the books, quiet ones included.
  const all = await callApi(db, 'api_callReport', ['d3', '2026-07-24', '2026-07-24'], NOW);
  assert.deepEqual(all.teamChoices, ['KONGOWE', 'MBAGALA']);
  assert.equal(all.debugScope, 'ALL');
  assert.equal(all.totals.calls, 1);

  // Picking one keeps only that team's calls. MBAGALA made none, so the report is empty --
  // it must not fall back to showing everybody.
  const mb = await callApi(db, 'api_callReport', ['d3', '2026-07-24', '2026-07-24', 'MBAGALA'], NOW);
  assert.equal(mb.team, 'MBAGALA');
  assert.deepEqual(mb.debugScope, ['MBAGALA']);
  assert.equal(mb.totals.calls, 0);

  // Spelling and spacing are not a trap: ' kongowe ' is KONGOWE.
  const kg = await callApi(db, 'api_callReport', ['d3', '2026-07-24', '2026-07-24', ' kongowe '], NOW);
  assert.equal(kg.team, 'KONGOWE');
  assert.equal(kg.totals.calls, 1);
});

/* HOPE LIVE IS GONE (handbook Part 185: "Kill the "hope live thing"", the owner, 1 Dec 2026).
   The wall page and the figures' door are removed. The name the old page asked by is still answered, with the LAST answer: `ok` and no
   figure, so a wall that is still running the old page draws six dashes under words that say it was removed (that page repaints only on
   `ok`; anything else leaves its old figures up for ever). It reads nothing and says the same to everybody. */
test('HOPE Live is gone: the old door reads nothing, carries no figure and answers everybody alike', async () => {
  const { LIVE_GONE, CALL_FUNCTIONS } = await import('../api/_lib/call-core.js');
  assert.ok(CALL_FUNCTIONS.includes('api_widget'), 'the old page still asks by this name: it must be answered, or an open wall keeps its old figures for ever');
  // A database that throws if it is looked at in any way: the last answer is given without one read, one write or one function call.
  let touched = 0;
  const dead = { from() { touched++; throw new Error('the removed door read a table'); }, rpc() { touched++; throw new Error('the removed door called a function'); } };
  const want = { ok: true, gone: true, who: '', brand: 'HOPE Live imeondolewa / removed', scope: 'Fungua HOPE PMO, kichupo cha Presentation. / Open HOPE PMO, the Presentation tab.' };
  assert.deepEqual({ ...LIVE_GONE }, want);
  const WEB = { via: 'web', xrw: '', ua: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/130.0 Safari/537.36' };
  for (const args of [['LEAD1'], ['KON123'], [' kon-123 '], ['ADMIN1'], ['NOPE'], ['  '], [], [null], [{ code: 'LEAD1' }], ['LEAD1', 'extra']]) {
    for (const ctx of [null, WEB, { via: 'app' }]) {
      const r = await callApi(dead, 'api_widget', args, NOW, ctx);
      assert.deepEqual(r, want, 'the same answer whatever it is handed: ' + JSON.stringify(args));
      // not one of the six figures, their day or their time: the old page's tiles read a dash for each
      for (const k of ['col', 'kesho', 'weekCol', 'sales', 'expdf', 'recovery', 'day', 'at', 'logo', 'cached']) assert.equal(k in r, false, k + ' is not on the last answer');
    }
  }
  assert.equal(touched, 0, 'nothing was read');
  // each asker gets an object of its own (one caller cannot change what the next is told)
  const one = await callApi(dead, 'api_widget', ['LEAD1'], NOW); one.brand = 'changed'; one.col = { pct: 1 };
  assert.deepEqual(await callApi(dead, 'api_widget', ['LEAD1'], NOW), want);
  assert.equal(Object.isFrozen(LIVE_GONE), true);
  // and with a real book: no name, no team, no customer, nothing of the code it was handed
  const db = fakeDb(makeTables());
  const blob = JSON.stringify(await callApi(db, 'api_widget', ['LEAD1'], NOW));
  for (const leak of ['ASHA', 'KONGOWE', 'AMINA', 'PILI', 'LEAD1', '0712000001', 'pct']) assert.equal(blob.includes(leak), false, 'the last answer must not carry ' + leak);
  assert.ok(blob.length < 300, 'and it is small: ' + blob.length + ' bytes');
});

/* THE SIX FIGURES ARE WORKED OUT ONCE FOR A SCOPE AND HANDED TO EVERYBODY ON IT (the phone's top strip; until Part 185 a wall display read the
   same cache through its own door, and this test went through that door). For a leader who sees all teams the question is the heaviest one this
   system can be asked -- heavy enough that the platform was cutting the request off before it answered. */
test('the strip works the figures out once for a scope, keeps the moment they were made, and redoes them when they are old', async () => {
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();

  const base = fakeDb(makeTables());
  await callApi(base, 'api_callRegister', ['s1', 'JUMA ISSA', '', '', '0712999981', 'KON123', 'ST017/2026'], NOW);      // an officer of KONGOWE
  await callApi(base, 'api_callRegister', ['s2', '', '', 'LEAD1', '0712999982'], NOW);                     // the leader whose code holds KONGOWE: the same scope
  await callApi(base, 'api_callRegister', ['s3', '', '', 'ADMIN1', '0712999983'], NOW);                    // a code over every team: another scope
  // Count what actually gets asked of the database.
  let reads = 0;
  const counting = { from(n){ reads++; return base.from(n); }, rpc: base.rpc, _dump: n => base._dump(n) };

  const first = await callApi(counting, 'api_callDailySummary', ['s1'], NOW);
  const afterFirst = reads;
  assert.equal(first.ok, true);
  assert.equal(first.cached, false);
  assert.ok(afterFirst > 10, 'the first answer really is expensive: ' + afterFirst + ' reads');

  // The same handset a second later pays almost nothing: who it is, and its scope.
  const second = await callApi(counting, 'api_callDailySummary', ['s1'], NOW + 1000);
  const cost = reads - afterFirst;
  assert.equal(second.cached, true);
  assert.ok(cost <= 4, 'a repeat costs ' + cost + ' reads, not ' + afterFirst);
  assert.deepEqual(second.col, first.col);
  assert.deepEqual(second.recovery, first.recovery);

  // The figures carry the moment they were worked out, not the moment they were handed over.
  assert.equal(second.computedAt, first.computedAt);
  assert.equal(first.computedAt, NOW);

  // A LEADER whose code holds the same team lands on the same figures, because it is the same scope.
  const viaLeader = await callApi(counting, 'api_callDailySummary', ['s2'], NOW + 2000);
  assert.equal(viaLeader.cached, true);
  assert.deepEqual(viaLeader.col, first.col);

  // A DIFFERENT scope is a different question and is worked out properly.
  const before = reads;
  const admin = await callApi(counting, 'api_callDailySummary', ['s3'], NOW + 3000);
  assert.equal(admin.cached, false);
  assert.ok(reads - before > 10, 'all-teams is computed, not served from the team cache');
  assert.ok(admin.col.den >= first.col.den, 'and it is the wider book');

  // And it stops being reused once it is old enough to be worth redoing.
  const later = await callApi(counting, 'api_callDailySummary', ['s1'], NOW + 130000);
  assert.equal(later.cached, false);

  // A clock that jumps backwards must not make an old copy look brand new.
  _clearWidgetCache();
  await callApi(counting, 'api_callDailySummary', ['s1'], NOW);
  assert.equal((await callApi(counting, 'api_callDailySummary', ['s1'], NOW - 60000)).cached, false);

  _clearWidgetCache();
});

/* THE CUSTOMER'S OWN DOOR. A reference number is the only thing being asked for, so the shape
   of what comes back is a security decision as much as a design one. */
test('a customer sees their own loan, and nothing that would help anyone else', async () => {
  const db = fakeDb(makeTables());
  db._dump('received_payments').push(
    { ref_no: '111', paid_at: '2026-07-22', amount_paid: 1000, transaction_id: 'TX1' },
    { ref_no: '111', paid_at: '2026-07-24', amount_paid: 500, transaction_id: 'TX2' },
    { ref_no: '222', paid_at: '2026-07-24', amount_paid: 900, transaction_id: 'TX9' },
  );

  const me = await callApi(db, 'api_customerLookup', ['111'], NOW);
  assert.equal(me.ok, true);
  assert.equal(me.name, 'AMINA H');
  assert.equal(me.ref, '111');
  assert.equal(me.team, 'KONGOWE');
  assert.equal(me.loan.expectedToday, 1000);
  assert.equal(me.loan.dueSummary, '2/6');

  // A phone number is the one field that turns a leaked ref into something worth harvesting.
  // It must not be here, on this door, in any form.
  for (const k of ['contact', 'phone', 'guarantor_name', 'guarantor_contact', 'guarantorName']) {
    assert.equal(k in me, false, k + ' must never be returned to a customer');
  }
  assert.equal(JSON.stringify(me).includes('0712000001'), false, 'no customer phone anywhere in the reply');
  assert.equal(JSON.stringify(me).includes('0713000001'), false, 'no guarantor phone anywhere in the reply');
  assert.equal(JSON.stringify(me).includes('G ONE'), false, 'no guarantor name anywhere in the reply');

  // Their payments, newest first -- and ONLY theirs.
  assert.deepEqual(me.payments.map(p => p.date), ['2026-07-24', '2026-07-22']);
  assert.equal(me.payments.some(p => p.receipt === 'TX9'), false, "another customer's payment leaked");

  // Nothing about anybody else, at all.
  assert.equal(JSON.stringify(me).includes('PILI S'), false);
  assert.equal(JSON.stringify(me).includes('OTHER TEAM'), false);

  // A customer who has fallen behind is told so plainly, off the follow-up book -- they must
  // not be turned away just because they dropped off the daily repayment list.
  const late = await callApi(db, 'api_customerLookup', ['555'], NOW);
  assert.equal(late.ok, true);
  assert.equal(late.name, 'DEF GUY');
  assert.equal(late.behind, true);
  assert.equal(late.loan.arrears, 900);
  assert.equal(JSON.stringify(late).includes('0714000001'), false, 'no phone on the follow-up path either');
  assert.equal(JSON.stringify(late).includes('0715000001'), false);

  // A ref nobody has is a plain "not found", not an error and not a hint.
  const none = await callApi(db, 'api_customerLookup', ['999999'], NOW);
  assert.deepEqual(none, { ok: false, error: 'NOT_FOUND' });
  assert.deepEqual(await callApi(db, 'api_customerLookup', ['  '], NOW), { ok: false, error: 'NO_REF' });
});

test('customer login can be hardened with the last 4 digits of the phone', async () => {
  const t = makeTables();
  t.settings = (t.settings || []).concat([{ key: 'CUSTOMER_LOGIN_VERIFY', value: 'phone4' }]);
  const db = fakeDb(t);

  // The ref alone is no longer enough.
  assert.deepEqual(await callApi(db, 'api_customerLookup', ['111'], NOW), { ok: false, error: 'VERIFY_FAILED' });
  assert.deepEqual(await callApi(db, 'api_customerLookup', ['111', '9999'], NOW), { ok: false, error: 'VERIFY_FAILED' });

  // The right four digits open it, however the number is written down.
  assert.equal((await callApi(db, 'api_customerLookup', ['111', '0001'], NOW)).ok, true);
  assert.equal((await callApi(db, 'api_customerLookup', ['111', '00 01'], NOW)).ok, true);

  // A customer with no number on file has nothing to check against. Refusing them would lock
  // out exactly the people whose records are thinnest, so the ref alone still stands.
  db._dump('repayment_snapshots').push({ ref: '888', full_name: 'NO PHONE', contact: '', team: 'KONGOWE',
    payment_expected: 100, arrears: 0, snapshot_type: 'today', snapshot_date: '2026-07-24',
    upload_batch: 'b1', created_at: '2026-07-24T04:00:00Z' });
  assert.equal((await callApi(db, 'api_customerLookup', ['888'], NOW)).ok, true);

  // And with the setting off (the default), four digits are never asked for.
  const open = fakeDb(makeTables());
  assert.equal((await callApi(open, 'api_customerLookup', ['111'], NOW)).ok, true);
});

test('dsFmt: coerced M/d/yyyy dates render back as paid/target; real text passes through', () => {
  assert.equal(dsFmt('3/6/2026'), '3/6');
  assert.equal(dsFmt('11-12-2025'), '11/12');
  assert.equal(dsFmt('7-12'), '7-12');
  assert.equal(dsFmt(''), '');
});





test('rotating a team code cuts the handsets that had the old one', async () => {
  const db = await registeredDb();
  const { portalApi } = await import('../api/_lib/portal-core.js');
  assert.equal((await callApi(db, 'api_callBoot', ['d1'], NOW)).ok, true);

  // "Someone left -- change the code" has to actually lock them out, or nothing changed for
  // whoever is holding that handset.
  const r = await portalApi(db, ADMIN_U, 'saveTeam', { team: 'KONGOWE', teamCode: 'NEW777' }, NOW);
  assert.equal(r.rotated, true);
  assert.equal(r.released, 1);

  const after = await callApi(db, 'api_callBoot', ['d1'], NOW);
  assert.equal(after.ok, false);
  assert.equal(after.error, 'DEVICE_NOT_REGISTERED');
  await assert.rejects(() => callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW),
    /not correct/i);
  assert.equal((await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'NEW777', 'ST001/2026'], NOW)).ok, true);

  // The leader signed in with a portal access code, not the team code -- rotating must not
  // knock them out alongside the field officers.
  assert.equal((await callApi(db, 'api_callBoot', ['d2'], NOW)).ok, true);
});

test('one officer can be cut without changing the whole team code', async () => {
  const db = await registeredDb();
  const { portalApi } = await import('../api/_lib/portal-core.js');
  await portalApi(db, ADMIN_U, 'saveOfficerAccount',
    { name: 'JUMA ISSA', team: 'KONGOWE', phone: '0712999999', active: false }, NOW);

  assert.equal((await callApi(db, 'api_callBoot', ['d1'], NOW)).ok, false);
  // And the still-valid team code does not let them back in.
  await assert.rejects(() => callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW),
    /switched off/i);
  // A colleague on the same team is unaffected -- that is the point of cutting one person.
  assert.equal((await callApi(db, 'api_callRegister', ['dq', 'OTHER OFFICER', '', '', '0712888888', 'KON123', 'ST018/2026'], NOW)).ok, true);
});

test('team codes must be unique and long enough to not be guessed', async () => {
  const db = await registeredDb();
  const { portalApi } = await import('../api/_lib/portal-core.js');
  // Two teams on one code would silently put officers on the wrong book.
  await assert.rejects(() => portalApi(db, ADMIN_U, 'saveTeam', { team: 'MBAGALA', teamCode: 'KON123' }, NOW),
    e => e.status === 400 && /already used by team KONGOWE/.test(e.message));
  await assert.rejects(() => portalApi(db, ADMIN_U, 'saveTeam', { team: 'MBAGALA', teamCode: 'AB' }, NOW),
    e => e.status === 400 && /at least 4/.test(e.message));
  // Generating one gives a code that actually works on the phone.
  const g = await portalApi(db, ADMIN_U, 'saveTeam', { team: 'MBAGALA', generateCode: true }, NOW);
  assert.ok(g.teamCode && g.teamCode.length >= 6);
  assert.equal((await callApi(db, 'api_callRegister', ['dm', 'MB OFFICER', '', '', '0799000111', g.teamCode, 'ST019/2026'], NOW)).ok, true);
  assert.equal(db._dump('call_users').find(u => u.device_id === 'dm').team, 'MBAGALA');
});

test('KESHO is derived from the date, never a second upload of the same file', async () => {
  const t = makeTables();
  const E = (ref, date) => ({ ref, full_name: 'C' + ref, contact: '07120000' + ref, team: 'KONGOWE',
    payment_expected: 500, arrears: 0, todays_status: 'UNPAID', due_summary: '2/6',
    snapshot_type: 'today', snapshot_date: date, upload_batch: 'b' + date, created_at: date + 'T04:00:00Z' });
  // The PMO uploads each day's sheet under its own date -- exactly as the live system worked.
  t.repayment_snapshots = [E('MON1', '2026-07-27'), E('TUE1', '2026-07-28'), E('MON2', '2026-08-03')];
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);

  // Monday 2026-07-27 -> kesho is Tuesday's sheet.
  const mon = Date.parse('2026-07-27T09:00:00Z');
  assert.deepEqual((await callApi(db, 'api_callList', ['d1', 'tomorrow'], mon)).rows.map(r => r.ref), ['TUE1']);
  assert.deepEqual((await callApi(db, 'api_callList', ['d1', 'today'], mon)).rows.map(r => r.ref), ['MON1']);

  // There are no weekend sheets, so Friday's "tomorrow" is MONDAY -- and so is the weekend's.
  const fri = Date.parse('2026-07-31T09:00:00Z');
  assert.deepEqual((await callApi(db, 'api_callList', ['d1', 'tomorrow'], fri)).rows.map(r => r.ref), ['MON2']);
  const sun = Date.parse('2026-08-02T09:00:00Z');
  assert.deepEqual((await callApi(db, 'api_callList', ['d1', 'tomorrow'], sun)).rows.map(r => r.ref), ['MON2']);

  // The bar's Kesho % reads the SAME sheet the Kesho tab does -- Monday's bar is Tuesday's list.
  const s = await callApi(db, 'api_callDailySummary', ['d1'], mon);
  assert.equal(s.kesho.den, 500);
  assert.equal(s.kesho.customers, 1);
  assert.equal(s.kesho.pct, 0);           // TUE1 is UNPAID -- nothing collected early yet
});

// The launcher, the dashboard sign-in and the upload page all show the company before anyone
// has identified themselves. They read the brand from here rather than hard-coding it, so this
// endpoint must answer with no device and no code at all.
test('the brand endpoint is public, and one setting feeds every surface', async () => {
  const t = makeTables();
  const bare = await callApi(fakeDb(t), 'api_brand', [], NOW);
  assert.equal(bare.brand, 'HOPE MICROCREDIT CO. LTD');   // the built-in default
  assert.equal(bare.logo, '');                            // nothing uploaded -> the drawn mark stands

  t.settings.push({ key: 'CALL_BRAND', value: 'HOPE MICRO CREDIT' },
    { key: 'CALL_LOGO_URL', value: 'data:image/png;base64,AAAA' });
  const set = await callApi(fakeDb(t), 'api_brand', [], NOW);
  assert.equal(set.brand, 'HOPE MICRO CREDIT');
  assert.equal(set.logo, 'data:image/png;base64,AAAA');
});

// A field officer has exactly ONE code -- their team's -- and typing it into the launcher's
// sign-in box used to dead-end at "invalid code". It is valid, just for the other door.
test('a team code is recognised as a team code, however it is typed', async () => {
  const db = fakeDb(makeTables());
  assert.deepEqual(await callApi(db, 'api_teamCode', ['KON123'], NOW), { ok: true, team: 'KONGOWE' });
  // Read aloud over a phone and typed back with whatever spacing and case land -- same rule
  // register() itself applies, so a code that works there is recognised here.
  assert.deepEqual(await callApi(db, 'api_teamCode', [' kon-123 '], NOW), { ok: true, team: 'KONGOWE' });
  assert.deepEqual(await callApi(db, 'api_teamCode', ['MBA456'], NOW), { ok: true, team: 'MBAGALA' });
  // An access code is NOT a team code: it belongs to the portal door, and must not be
  // mistaken for this one.
  assert.equal((await callApi(db, 'api_teamCode', ['ADMIN1'], NOW)).ok, false);
  assert.equal((await callApi(db, 'api_teamCode', [''], NOW)).ok, false);
  assert.equal((await callApi(db, 'api_teamCode', [null], NOW)).ok, false);
});

// 0.147 GB of data became 81 GB of transfer in a month because every officer downloaded every
// team's book on every load. Narrowing happens at the DATABASE now, so the wrong team's rows
// never travel -- but under-matching here would show an officer an EMPTY list with no error,
// which is worse than the waste. Both directions are pinned.
test('an officer is served only their own team, and case never loses them their list', async () => {
  const t = makeTables();
  // MBAGALA's defaulter must never reach a KONGOWE officer, and KONGOWE's must always arrive.
  t.followup_status.push({ ref: '777', team: 'MBAGALA', full_name: 'OTHER TEAM DEF',
    contact: '0714000777', arrears: 500, status: 'Defaulter', ds: '2-6', days_elapsed: 5 });
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);

  const mine = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW);
  assert.deepEqual(mine.rows.map(r => r.ref), ['555']);
  assert.equal(mine.rows.every(r => r.team === 'KONGOWE'), true);

  // An ADMIN sees everything -- no team filter is applied at all when scope is ALL teams.
  await callApi(db, 'api_callRegister', ['d3', '', '', 'ADMIN1', '0788999000'], NOW);
  const all = await callApi(db, 'api_callList', ['d3', 'defaulters'], NOW);
  assert.deepEqual(all.rows.map(r => r.ref).sort(), ['555', '777']);

  // A team spelled in lower case on the account must still match the stored UPPERCASE name.
  // Getting this wrong is silent: the officer simply sees no customers.
  const db2 = fakeDb(makeTables());
  await callApi(db2, 'api_callRegister', ['d4', 'CASE OFFICER', '', '', '0712999888', 'KON123', 'ST020/2026'], NOW);
  db2._dump('call_users').find(u => u.name === 'CASE OFFICER').team = 'kongowe';
  const lower = await callApi(db2, 'api_callList', ['d4', 'defaulters'], NOW);
  assert.deepEqual(lower.rows.map(r => r.ref), ['555'], 'lower-case team must still find its list');
});


test('"Amepigiwa leo" ticks for a call by ANYBODY, not just the officer looking', async () => {
  /* An officer reported that the tick only appeared for their own calls. It does not: the flag
     is built from every call log of today regardless of who made it, matched on the PHONE
     NUMBER. This pins that down so the question is settled with evidence rather than opinion.

     What IS true is that another officer's call only counts once their handset has SYNCED --
     the row has to reach the server before anybody else can see it. That is a delay, not a
     scope: the default sync is every five minutes. */
  // Before anybody has called: no tick.
  const before = await callApi(await registeredDb(), 'api_callList', ['d1', 'today'], NOW);
  assert.equal(before.rows.find(r => r.ref === '111').called, false);

  // A call to AMINA's number, made by a DIFFERENT officer on a DIFFERENT team's handset.
  const db = await registeredDb();
  db._dump('call_logs').push({ id: 'other-1', user_id: 'SOMEBODY-ELSE', officer: 'MBAGALA OFFICER',
    team: 'MBAGALA', phone: '0712000001', call_date: '2026-07-24', duration: 120,
    portfolio: true, outcome: 'CONNECTED' });
  const list = await callApi(db, 'api_callList', ['d1', 'today'], NOW);
  assert.equal(list.rows.find(r => r.ref === '111').called, true,
    'somebody else spoke to her today, so she is ticked for everybody');

  // And a dial attempt is still not a call, whoever made it.
  const db2 = await registeredDb();
  db2._dump('call_logs').push({ id: 'other-2', user_id: 'SOMEBODY-ELSE', officer: 'OTHER O',
    team: 'MBAGALA', phone: '0712000001', call_date: '2026-07-24', duration: 3,
    portfolio: true, outcome: 'CONNECTED' });
  const list2 = await callApi(db2, 'api_callList', ['d1', 'today'], NOW);
  assert.equal(list2.rows.find(r => r.ref === '111').called, false,
    'three seconds is a dial attempt, not a conversation — by anyone');
});


test('the bell reaches the field, scoped to the handset\'s own teams', async () => {
  /* An officer had no way to learn that a complaint had been raised against a customer on
     their round except by being telephoned about it. Same updates the portal shows, through
     the same implementation, so the office and the field can never see different lists. */
  const db = await registeredDb();
  db.from('complaints');          // the fake makes a table on first touch
  db._dump('complaints').push({ id: 'k9', team: 'KONGOWE', complainant: 'MAMA A',
    details: 'hakupata risiti', created_at: '2026-07-24T05:00:00Z', created_by: 'DESK' });
  db._dump('complaints').push({ id: 'k8', team: 'MBAGALA', complainant: 'OTHER TEAM',
    details: 'not mine', created_at: '2026-07-24T06:00:00Z', created_by: 'DESK' });

  const d = await callApi(db, 'api_callNotifications', ['d1'], NOW);
  assert.equal(d.ok, true);
  const blob = JSON.stringify(d.items);
  assert.match(blob, /hakupata risiti/);
  assert.doesNotMatch(blob, /not mine/, 'another team\'s complaint is not this officer\'s news');
  assert.ok(d.unseen > 0, 'nothing read yet means everything is unread');

  // Marking read is per HANDSET: one officer clearing theirs must not clear anybody else's.
  const seen = await callApi(db, 'api_callNotifSeen', ['d1'], NOW + 1000);
  assert.ok(seen.seenAt);
  assert.equal((await callApi(db, 'api_callNotifications', ['d1'], NOW)).unseen, 0);
  assert.ok((await callApi(db, 'api_callNotifications', ['d2'], NOW)).unseen > 0,
    'the leader on another handset has still read nothing');

  // An unregistered phone is told so rather than handed the company's updates.
  assert.equal((await callApi(db, 'api_callNotifications', ['nope'], NOW)).error, 'DEVICE_NOT_REGISTERED');
});

/* THE PERFORMANCE STRIP HAS TO KEEP UP WITH UPLOADS, AND CANNOT BE RECOMPUTED ON A TIMER.
 *
 * "The performance bar in app should be permanent and updating whenever I upload reports; it
 *  gets lost so much that I am even not sure if it'll get back."
 *
 * The figures come from the whole book, so asking for them every few minutes for two hundred
 * officers is not affordable -- which is why the strip lagged an upload by a quarter of an hour
 * at best. The signal is DATA_VERSION: uploads stamp it, and the phone's routine sync carries
 * it back so the phone asks for new figures only when something has actually changed.
 */
test('a sync carries the data version, so a phone knows when an upload has happened', async () => {
  const db = await registeredDb();
  const before = await callApi(db, 'api_callSync', ['d1', []], NOW);
  assert.equal(before.ok, true);
  assert.equal(before.dataVersion, '', 'nothing uploaded yet on this database');

  // What an upload does, at the end of writing its rows.
  await db.from('settings').upsert({ key: 'DATA_VERSION', value: '1700000000000' }, { onConflict: 'key' });

  const after = await callApi(db, 'api_callSync', ['d1', []], NOW);
  // The scope rides on the stamp (handsetVersion_): the upload, then the officer's team.
  assert.equal(after.dataVersion, '1700000000000|KONGOWE', 'the next sync reports the new version');
  assert.notEqual(after.dataVersion, before.dataVersion, 'and it differs, which is the whole signal');
});

/* NUMBERS FROM "ANA NAMBA NYINGINE" ARE PORTFOLIO CALLS TOO.
 *
 * The field pattern is record-then-dial: the officer writes the replacement number and rings
 * it within the minute. The phone index that classifies the synced call is cached for five
 * minutes against DATA_VERSION -- which a comment does not move -- so exactly that call used
 * to land on a stale index, get stamped non-portfolio, and stay that way forever (a synced
 * log is never reclassified). Recording a number now moves NEW_NUMBER_VERSION, which is part
 * of the index's cache key, so the very next sync rebuilds and the call counts.
 */
test('a call to a just-recorded "Ana namba nyingine" number counts as portfolio', async () => {
  const db = await registeredDb();
  // Warm the index with an ordinary sync: an unknown number, correctly non-portfolio.
  const w = await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 30, dir: 'out', num: '0789555444' }]], NOW);
  assert.equal(w.portfolio, 0);
  assert.equal(w.nonPortfolio, 1, 'before the number is recorded it is nobody\'s');

  // The officer records the replacement number on defaulter 555...
  await callApi(db, 'api_callAddComment',
    ['d1', { ref: '555', fu: 'ANA NAMBA NYINGINE', comment: 'namba mpya', newNo: '0715999888' }], NOW + 60000);

  // ...and dials it a minute later. Well inside the old five-minute cache window on the SAME
  // warm client -- this is exactly the call that used to be stamped non-portfolio for good.
  const r = await callApi(db, 'api_callSync', ['d1', [{ ts: T1 + 120000, dur: 45, dir: 'out', num: '0715999888' }]], NOW + 120000);
  assert.equal(r.portfolio, 1, 'the just-recorded number is portfolio on the very next sync');
  const log = db._dump('call_logs').find(l => l.phone === pnorm('0715999888'));
  assert.equal(log.portfolio, true);
  assert.equal(log.ref, '555');
  assert.equal(log.match_type, 'CUSTOMER');
  assert.equal(log.category, 'DEFAULTER');
});

test('an empty sync stays cheap -- it is asked far more often than any other question', async () => {
  /* This runs every few minutes on every handset in the company, including officers with no
     calls to send at all. If it ever grows a list read it stops being affordable. */
  const db0 = await registeredDb();
  let trips = 0;
  const wrap = q => new Proxy(q, { get(o, p) {
    if (p === 'then') return (res, rej) => o.then(r => { trips++; return res(r); }, rej);
    const v = o[p];
    return typeof v === 'function' ? (...a) => { const out = v.apply(o, a); return out === o ? wrap(o) : out; } : v;
  } });
  const db = { from: n => wrap(db0.from(n)), rpc: (...a) => db0.rpc(...a), _dump: n => db0._dump(n) };
  await callApi(db, 'api_callSync', ['d1', []], NOW);
  assert.ok(trips <= 3, `an empty sync took ${trips} round trips; it must stay a couple of key lookups`);
});

test('the daily summary says which upload it was computed from', async () => {
  const db = await registeredDb();
  await db.from('settings').upsert({ key: 'DATA_VERSION', value: '1700000000001' }, { onConflict: 'key' });
  const d = await callApi(db, 'api_callDailySummary', ['d1'], NOW);
  assert.equal(d.ok, true);
  assert.equal(d.dataVersion, '1700000000001|KONGOWE',
    'the figures carry their own version, so the phone cannot store them against the wrong one');
});

/* KESHO ON THE STRIP MUST AGREE WITH THE KESHO TAB.
 *
 * Nobody uploads an "Expected - Tomorrow" sheet: tomorrow's list is the ordinary Expected sheet
 * filed under tomorrow's date, and the tab has always read it that way with the old explicit
 * type behind it as a fallback. The strip's figure only had the first half -- so on a
 * deployment that never files a sheet ahead, Kesho on the strip was a permanent dash while the
 * Kesho tab right underneath it listed customers. A number that is always blank looks exactly
 * like a bar that is not working.
 */
test('the strip\'s Kesho figure falls back exactly as the Kesho tab does', async () => {
  const db = await registeredDb();
  // Nothing is filed under tomorrow's date -- only the old explicit type exists.
  db._dump('repayment_snapshots').length;
  await db.from('repayment_snapshots').insert([
    { ref: '901', full_name: 'KESHO ONE', team: 'KONGOWE', payment_expected: 1000, arrears: 0,
      todays_status: 'PAID', snapshot_type: 'tomorrow', snapshot_date: '2026-07-24',
      upload_batch: 'kb', created_at: '2026-07-24T04:00:00Z' },
    { ref: '902', full_name: 'KESHO TWO', team: 'KONGOWE', payment_expected: 1000, arrears: 0,
      todays_status: 'UNPAID', snapshot_type: 'tomorrow', snapshot_date: '2026-07-24',
      upload_batch: 'kb', created_at: '2026-07-24T04:00:00Z' },
  ]);
  const list = await callApi(db, 'api_callList', ['d1', 'tomorrow'], NOW);
  assert.ok(list.rows.length > 0, 'the tab shows customers');

  const sum = await callApi(db, 'api_callDailySummary', ['d1'], NOW);
  assert.notEqual(sum.kesho.pct, null, 'so the strip must not show a dash');
  assert.equal(sum.kesho.customers, list.rows.length, 'and it is the same list, not a second one');
});

/* AN ADMIN WITH NO HOME TEAM MUST SEE THE WHOLE COMPANY, ON THE STRIP TOO.
 *
 * "The performance bar is still dashes."
 *
 * An ALL-teams admin registers with call_users.team = NULL deliberately -- the column is a
 * foreign key into teams, so writing the literal 'ALL' broke registration outright. Wrapping
 * that NULL in an array scoped them to a team named "", which matches nothing, so every
 * denominator was zero and every percentage came back null. Dashes, all the way across, for the
 * one person most likely to be looking at the bar.
 *
 * The customer LISTS escaped it because they take their own path; the strip did not.
 */
test('an ALL-teams admin gets real figures on the strip, not dashes', async () => {
  const db = fakeDb(makeTables());
  await callApi(db, 'api_callRegister', ['dA', '', '', 'ADMIN1', '0755000111'], NOW);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  const d = await callApi(db, 'api_callDailySummary', ['dA'], NOW);
  assert.equal(d.ok, true);
  assert.notEqual(d.col.pct, null, 'Col leo must be a number, not a dash');
  assert.ok(d.col.den > 0, 'and it is measured against a real expected amount');
  // MBAGALA is a second team; an ALL-teams admin's figures must include it.
  const scoped = await callApi(db, 'api_callDailySummary', ['d1'], NOW);   // KONGOWE officer
  assert.ok(d.col.den > scoped.col.den, 'the admin sees more of the book than one team does');
});

test('an officer with a home team is still scoped to it', async () => {
  // The fix must not turn every officer into an admin.
  const db = await registeredDb();
  const d = await callApi(db, 'api_callDailySummary', ['d1'], NOW);
  assert.equal(d.ok, true);
  assert.equal(d.col.den, 1500, 'KONGOWE only: 1000 + 500, never MBAGALA\'s 800');
});

/* TWO HUNDRED PHONES MUST NOT EACH RUN THE WHOLE DASHBOARD.
 *
 * The six figures on the strip are the dashboard's own, deliberately -- working them out a
 * second, cheaper way would be two answers that can disagree on a wall in front of the company.
 * The mistake was letting every handset run that read: two hundred officers opening the app,
 * plus a refresh on every upload, is two hundred whole-book reads. For an all-teams admin it is
 * the full forty teams, and it is what turned a JSON reply into an HTML error page.
 *
 * A wall display (HOPE Live, gone since Part 185) already had a cache. The figures themselves did not, so the phones paid full price.
 */
test('officers on the same team share one calculation, not one each', async () => {
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  const base = fakeDb(makeTables());
  await callApi(base, 'api_callRegister', ['p1', 'JUMA ISSA', '', '', '0712999991', 'KON123', 'ST021/2026'], NOW);
  await callApi(base, 'api_callRegister', ['p2', 'ASHA M', '', '', '0712999992', 'KON123', 'ST022/2026'], NOW);

  let reads = 0;
  const counting = { from(n){ reads++; return base.from(n); }, rpc: base.rpc, _dump: n => base._dump(n) };

  const first = await callApi(counting, 'api_callDailySummary', ['p1'], NOW);
  const afterFirst = reads;
  assert.equal(first.ok, true);
  assert.ok(afterFirst > 8, 'the first officer really does pay for it: ' + afterFirst + ' reads');

  const second = await callApi(counting, 'api_callDailySummary', ['p2'], NOW + 1000);
  const cost = reads - afterFirst;
  assert.ok(cost <= 3, 'the next officer costs ' + cost + ' reads, not ' + afterFirst);
  assert.deepEqual(second.col, first.col, 'and gets the identical figures');

  // Still redone once it is old enough to be worth redoing.
  const before = reads;
  await callApi(counting, 'api_callDailySummary', ['p1'], NOW + 130000);
  assert.ok(reads - before > 8, 'two minutes on, it is worked out again');
  _clearWidgetCache();
});

/* =====================================================================================
   WHOSE CUSTOMER IS THIS? -- the fourth chip.
   =====================================================================================
   "On the status, default days and default summary at customer widgets in the exp.def add the
    4th -- Leader (Show -- Bike, Manager, or GMO so that we know whose customer followup it is)"

   The rotation moves every defaulter between a GMO, a MANAGER and a BIKE officer on a clock,
   so on any given day whose customer this is genuinely cannot be guessed from the row. The
   phone showed status, cycle and D.S and stopped there.

   Also the fourth special case: a BIKE leader must get their own book on a handset exactly as
   a MANAGER or a GMO does. That is decided by holding the `bike` column on a team -- not by
   the role written on their access code -- and this pins it.
*/
async function bikeLeaderDb() {
  const t = makeTables();
  // ASHA JUMA holds the BIKE column, and nothing else. LEAD1 is their portal code.
  t.teams[0] = { ...t.teams[0], gmo: null, manager: null, bike: 'ASHA JUMA', recovery: null };
  t.settings.push({ key: 'ASSIGN_ACTIVE', value: 'BIKE,MANAGER,GMO' },
    { key: 'ASSIGN_BUCKET_DAYS', value: '2' });
  const D = (ref, arrears, type, days) => ({
    ref, full_name: 'C' + ref, contact: '07140000' + ref, team: 'KONGOWE', arrears,
    status: 'Defaulter', ds: '2/6', dc: 2, days_elapsed: days,
    disb_date: '2026-07-21',                       // a Tuesday -> due Tue and Fri; NOW is Friday
    snapshot_type: type, weekday: 'FRI', snapshot_date: '2026-07-24',
    upload_batch: 'b' + type, created_at: '2026-07-24T04:00:00Z',
  });
  t.defaulter_snapshots = [
    D('B1', 1000, 'initial', 1), D('B1', 600, 'current', 1),     // days 1-2 -> bucket 1 -> BIKE
    D('B2', 2000, 'initial', 3), D('B2', 2000, 'current', 3),    // days 3-4 -> bucket 2 -> MANAGER
  ];
  const db = fakeDb(t);
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  await callApi(db, 'api_callRegister', ['d2', '', '', 'LEAD1', '0788111222'], NOW);
  return db;
}

test('a BIKE leader gets their own expected defaulters on the phone', async () => {
  const db = await bikeLeaderDb();
  const d = await callApi(db, 'api_callList', ['d2', 'expdf'], NOW);
  assert.equal(d.ok, true);
  assert.deepEqual(d.rows.map(r => r.ref), ['B1'],
    'the bike officer\'s own bucket, not the manager\'s');
  assert.equal(d.expdf.scope, 'mine');
  assert.equal(d.expdf.canSwitch, true, 'and they are recognised as a leader, so they may widen it');
});

test('every expected-defaulter row on the phone names the role and the leader', async () => {
  const db = await bikeLeaderDb();
  const d = await callApi(db, 'api_callList', ['d2', 'expdf', 'team'], NOW);
  assert.equal(d.rows.length, 2, 'the whole team book');
  for (const r of d.rows) {
    assert.ok(r.role, 'the chip has nothing to draw without a role: ' + r.ref);
    assert.ok(r.leader, 'nor without a leader name: ' + r.ref);
  }
  const by = {};
  for (const r of d.rows) by[r.ref] = r;
  assert.equal(by.B1.role, 'BIKE');
  assert.equal(by.B1.leader, 'ASHA JUMA');
  assert.equal(by.B2.role, 'MANAGER');
  assert.equal(by.B2.leader, '(unassigned)',
    'a team that names nobody for the role says so, rather than leaving the chip blank');
});

/* =====================================================================================
   THREE KINDS OF USER SEE A NARROWER LIST -- AND ONLY THOSE THREE.
   =====================================================================================
   "i have a special case for credit analysts, expected and collection officers in call app
    only and not in system ... thats for 3 kind of users only and not the rest"

   The examples given, which are what these assertions are built from:
     credit               3-5, 4-12, 5-9, 0-3 in   ·   6-9, 10-12 out
     expected/collection  0-1, 2-3, 6-9 in         ·   5-9, 3-9 out
*/
const { narrowForRole, dsParts } = await import('../api/_lib/call-core.js');
const DSROWS = ds => ds.map(v => ({ ref: v, ds: v }));

test('a due summary reads as paid-of-target, in either spelling', () => {
  assert.deepEqual(dsParts('4/6'), { paid: 4, target: 6 });
  assert.deepEqual(dsParts('4-6'), { paid: 4, target: 6 });
  assert.equal(dsParts(''), null);
  assert.equal(dsParts('n/a'), null);
  assert.equal(dsParts(null), null);
});

test('a credit analyst sees only customers short of the fifth instalment', () => {
  const rows = DSROWS(['3-5', '4-12', '5-9', '0-3', '6-9', '10-12']);
  const kept = narrowForRole(rows, 'CREDIT', 'today', { creditMaxPaid: 5, earlyMaxBehind: 3 });
  assert.deepEqual(kept.map(r => r.ref), ['3-5', '4-12', '5-9', '0-3'],
    'exactly the worked example, and 6-9 / 10-12 are past the fifth');
});

test('the credit rule applies to every list they hold, not just Leo and Kesho', () => {
  const rows = DSROWS(['3-5', '6-9']);
  for (const which of ['today', 'tomorrow', 'defaulters']) {
    assert.deepEqual(
      narrowForRole(rows, 'CREDIT', which, { creditMaxPaid: 5, earlyMaxBehind: 3 }).map(r => r.ref),
      ['3-5'], which);
  }
});

test('expected and collection officers see only the one-behind, on Leo and Kesho only', () => {
  /* "expected for earl col and collection leaders only (keep those which behind = 1 only)".
     6-9 is three behind and therefore NOT theirs, which settles the one thing the original
     examples left ambiguous. */
  const rows = DSROWS(['0-1', '2-3', '6-9', '5-9', '3-9']);
  const lim = { creditMaxPaid: 5, earlyMaxBehind: 1 };
  for (const role of ['EXPECTED', 'COLLECTION']) {
    assert.deepEqual(narrowForRole(rows, role, 'today', lim).map(r => r.ref), ['0-1', '2-3'],
      role + ' on Leo');
    assert.deepEqual(narrowForRole(rows, role, 'tomorrow', lim).map(r => r.ref), ['0-1', '2-3'],
      role + ' on Kesho');
  }
  /* Both collection classes are chased on single counts ON EVERY TAB -- said twice by the
     owner ("Catherine is still seeing 2-12 samples", then "still multi defaulter beeing seen
     in both pmo early collection and today collection users"). */
  for (const role of ['EXPECTED', 'COLLECTION']) {
    assert.deepEqual(narrowForRole(rows, role, 'defaulters', lim).map(r => r.ref),
      ['0-1', '2-3'], role + ' sees the single counts everywhere');
  }
});

test('the threshold is a setting, so it can be widened without a deploy', () => {
  const rows = DSROWS(['0-1', '2-3', '6-9', '5-9', '3-9']);
  assert.deepEqual(
    narrowForRole(rows, 'EXPECTED', 'today', { creditMaxPaid: 5, earlyMaxBehind: 3 }).map(r => r.ref),
    ['0-1', '2-3', '6-9']);
});

test('everybody else keeps the whole list -- "that\'s for 3 kind of users only"', () => {
  const rows = DSROWS(['0-1', '6-9', '10-12']);
  assert.equal(narrowForRole(rows, null, 'today', { creditMaxPaid: 5, earlyMaxBehind: 3 }).length, 3);
});

test('a customer with no readable due summary is never hidden', () => {
  /* A missing or unreadable D.S is a fault in the upload. Answering it by hiding the customer
     turns a bad column into somebody nobody rings, silently -- which is far worse than the
     bad column. */
  const rows = [{ ref: 'NODS', ds: '' }, { ref: 'JUNK', ds: 'n/a' }, { ref: 'OK', ds: '10-12' }];
  const lim = { creditMaxPaid: 5, earlyMaxBehind: 1 };
  assert.deepEqual(narrowForRole(rows, 'CREDIT', 'today', lim).map(r => r.ref), ['NODS', 'JUNK'],
    'the readable one is past the fifth instalment, so only the unreadable pair survive');
  assert.deepEqual(narrowForRole(rows, 'EXPECTED', 'today', lim).map(r => r.ref), ['NODS', 'JUNK'],
    '10-12 is two behind, so the early rule drops it -- but neither unreadable row is hidden');
});

test('the narrowing runs end to end, and the phone is told it happened', async () => {
  const t = makeTables();
  // The ROLE is what makes them a credit analyst -- "We should read them by roles not names".
  t.access_codes.push({ code: 'CRED1', name: 'ASHA JUMA', role: 'CREDIT ANALYST', teams: ['KONGOWE'], tabs: [] });
  t.repayment_snapshots = [
    { ref: 'P1', full_name: 'EARLY', contact: '0712000011', team: 'KONGOWE', payment_expected: 1000,
      arrears: 0, todays_status: 'UNPAID', due_summary: '2/6', snapshot_type: 'today',
      snapshot_date: '2026-07-24', upload_batch: 'z1', created_at: '2026-07-24T04:00:00Z' },
    { ref: 'P2', full_name: 'LATE', contact: '0712000012', team: 'KONGOWE', payment_expected: 1000,
      arrears: 0, todays_status: 'UNPAID', due_summary: '9/12', snapshot_type: 'today',
      snapshot_date: '2026-07-24', upload_batch: 'z1', created_at: '2026-07-24T04:00:00Z' },
  ];
  const db = fakeDb(t);
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  await callApi(db, 'api_callRegister', ['d9', '', '', 'CRED1', '0788111333'], NOW);

  const d = await callApi(db, 'api_callList', ['d9', 'today'], NOW);
  assert.deepEqual(d.rows.map(r => r.ref), ['P1'], 'only the one short of the fifth instalment');
  assert.deepEqual(d.narrowed, { role: 'CREDIT', shown: 1, of: 2 },
    'and the phone is told, or a shorter list is just a discrepancy nobody can explain');
});

test('a field officer on the same book still sees everybody', async () => {
  const t = makeTables();
  t.teams[0] = { ...t.teams[0], credit: 'ASHA JUMA' };
  t.repayment_snapshots = [
    { ref: 'P1', full_name: 'EARLY', contact: '0712000011', team: 'KONGOWE', payment_expected: 1000,
      arrears: 0, todays_status: 'UNPAID', due_summary: '2/6', snapshot_type: 'today',
      snapshot_date: '2026-07-24', upload_batch: 'z1', created_at: '2026-07-24T04:00:00Z' },
    { ref: 'P2', full_name: 'LATE', contact: '0712000012', team: 'KONGOWE', payment_expected: 1000,
      arrears: 0, todays_status: 'UNPAID', due_summary: '9/12', snapshot_type: 'today',
      snapshot_date: '2026-07-24', upload_batch: 'z1', created_at: '2026-07-24T04:00:00Z' },
  ];
  const db = fakeDb(t);
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  await callApi(db, 'api_callRegister', ['d8', 'JUMA ISSA', '', '', '0712999998', 'KON123', 'ST023/2026'], NOW);
  const d = await callApi(db, 'api_callList', ['d8', 'today'], NOW);
  assert.deepEqual(d.rows.map(r => r.ref).sort(), ['P1', 'P2']);
  assert.equal(d.narrowed, null);
});

/* =====================================================================================
   THE NARROWED READ STILL CARRIES EVERYTHING THE PHONE DRAWS.
   =====================================================================================
   The Leo and Kesho lists now ask for ten named columns instead of every column of the table
   -- this is the read two hundred handsets make several times a day on a mobile connection,
   and it was carrying the docket, four schedule dates, the branch, the zone and the totals,
   none of which appears anywhere on a phone.

   The saving is only safe if the list is complete. A forgotten column is not an error: it is
   a customer on somebody's phone with no name and nothing to tap, which is exactly how that
   happened once before. The fake database honours the projection, so this test is the guard.
*/
test('the phone\'s Leo list carries every field its row and sheet render', async () => {
  const db = await registeredDb();
  const d = await callApi(db, 'api_callList', ['d1', 'today'], NOW);
  const r = d.rows.find(x => x.ref === '111');
  assert.ok(r, 'the fixture customer is on the list');

  // rowHtml: the name, the team, the arrears, the instalment, the status chips, the D.S.
  assert.equal(r.name, 'AMINA H');
  assert.equal(r.team, 'KONGOWE');
  assert.equal(r.contact, '0712000001');
  assert.equal(r.custStatus, 'UNPAID');
  assert.equal(r.ds, '2/6');
  assert.equal(r.installment, 1000, 'the expected amount is what Leo shows as the instalment');
  // sheetSkeleton: the guarantor, and their number, which is who an officer rings when the
  // customer does not answer.
  assert.equal(r.gName, 'G ONE');
  assert.equal(r.gContact, '0713000001');
  // Nothing may be undefined -- an undefined field renders as the word "undefined" or as blank,
  // and both look like a data problem rather than a narrowed read.
  for (const k of ['ref', 'name', 'contact', 'gName', 'gContact', 'amt', 'installment',
    'custStatus', 'fuStatus', 'ds', 'disb', 'team', 'called']) {
    assert.notEqual(r[k], undefined, k + ' is missing from the narrowed read');
  }
});

test('the phone\'s Kesho list carries the same fields', async () => {
  const db = await registeredDb();
  const d = await callApi(db, 'api_callList', ['d1', 'tomorrow'], NOW);
  assert.ok(d.rows.length, 'the fixture has a Kesho customer');
  for (const r of d.rows) {
    for (const k of ['ref', 'name', 'contact', 'gName', 'gContact', 'amt', 'team']) {
      assert.notEqual(r[k], undefined, k + ' is missing on ' + r.ref);
    }
  }
});

/* =====================================================================================
   PORTFOLIO MEANS *THEIR* BOOK, NOT THE COMPANY'S.
   =====================================================================================
   "A user's portfolio calls should count for their assigned team's customers only, a call in
    other teams not assigned to the users are non portfolio."

   A match against any customer anywhere used to count, so ringing somebody who happens to
   borrow from another branch scored as portfolio work -- and an officer's portfolio ratio was
   not a measure of their own book at all.
*/
test('a call to another team\'s customer is not portfolio work', async () => {
  const db = await registeredDb();          // d1 = JUMA ISSA, a field officer on KONGOWE
  const r = await callApi(db, 'api_callSync', ['d1', [
    // 0712000001 is AMINA H on KONGOWE -- this officer's own team.
    { num: '0712000001', ts: Date.parse('2026-07-24T07:00:00Z'), dur: 60, outcome: 'CONNECTED' },
    // 0712000003 is OTHER TEAM on MBAGALA -- a real customer, but not theirs.
    { num: '0712000003', ts: Date.parse('2026-07-24T07:05:00Z'), dur: 60, outcome: 'CONNECTED' },
    // Nobody at all.
    { num: '0755999999', ts: Date.parse('2026-07-24T07:10:00Z'), dur: 30, outcome: 'MISSED' },
  ]], NOW);
  assert.equal(r.ok, true);
  assert.equal(r.portfolio, 1, 'only the KONGOWE customer counts');
  assert.equal(r.nonPortfolio, 2, 'the other team\'s customer counts as non-portfolio, like a stranger');

  const logs = db._dump('call_logs');
  const mbagala = logs.find(l => l.phone.slice(-9) === '712000003');
  assert.equal(mbagala.portfolio, false);
  assert.equal(mbagala.customer, 'OTHER TEAM',
    'but the customer is still named -- the officer dialled the number, so this hides nothing');
  assert.equal(mbagala.category, null, 'and it is not filed under a category it does not belong to');
});

test('a leader who sees every team keeps every match', async () => {
  /* Their book IS every team, so narrowing would take away exactly the thing that makes a
     leader's ratio meaningful. d2 registers with LEAD1, whose teams are KONGOWE only, so this
     uses the admin code to get the all-teams case. */
  const t = makeTables();
  t.access_codes.push({ code: 'ALLT', name: 'BIG BOSS', role: 'MANAGEMENT', teams: null, tabs: [] });
  const db = fakeDb(t);
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  await callApi(db, 'api_callRegister', ['dz', '', '', 'ALLT', '0788000111'], NOW);
  const r = await callApi(db, 'api_callSync', ['dz', [
    { num: '0712000001', ts: Date.parse('2026-07-24T07:00:00Z'), dur: 60, outcome: 'CONNECTED' },
    { num: '0712000003', ts: Date.parse('2026-07-24T07:05:00Z'), dur: 60, outcome: 'CONNECTED' },
  ]], NOW);
  assert.equal(r.portfolio, 2, 'every team is their book');
  assert.equal(r.nonPortfolio, 0);
});

test('a customer with no team recorded still counts as portfolio', async () => {
  /* That is a gap in the upload, not evidence the call was outside their book. Demoting it
     would dock an officer for somebody else's blank cell. */
  const t = makeTables();
  t.followup_status.push({ ref: 'NOTEAM', team: null, full_name: 'NO TEAM GUY',
    contact: '0719000001', arrears: 500, status: 'Defaulter', fu_status: '' });
  const db = fakeDb(t);
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  await callApi(db, 'api_callRegister', ['dn', 'JUMA ISSA', '', '', '0712999777', 'KON123', 'ST012/2026'], NOW);
  const r = await callApi(db, 'api_callSync', ['dn', [
    { num: '0719000001', ts: Date.parse('2026-07-24T07:00:00Z'), dur: 60, outcome: 'CONNECTED' },
  ]], NOW);
  assert.equal(r.portfolio, 1);
});

/* =====================================================================================
   WHO THE THREE SPECIAL CASES ACTUALLY REACH.

     "logged in to catherine and at leo just the first customer is 6-10, at kesho 4-12"

   6-10 is four behind, 4-12 is eight. Neither belongs in front of a collection officer, so
   the narrowing was not running for her at all -- and the cause was that the rule matched a
   role by exact equality against the literal word 'COLLECTION', while every collection
   officer in this system carries 'PMO COLLECTION' (pmo.js names it, register() copies it off
   the access code onto call_users.role verbatim).

   These assertions pin the role RESOLUTION on its own, which is where the fault was -- the
   arithmetic below it was always right and was never the problem.
   ===================================================================================== */
const { callRoleKind } = await import('../api/_lib/call-core.js');
const roleDb = (role, extra = {}) => ({ db: fakeDb(Object.assign(makeTables(), extra)),
  user: { name: 'CATHERINE', role } });

test('a PMO collection officer is recognised -- the spelling every access code actually uses', async () => {
  // THE REPORTED BUG. 'PMO COLLECTION' is what pmo.js calls the role and what register()
  // writes; matching the bare word 'COLLECTION' never saw it.
  const a = roleDb('PMO COLLECTION');
  assert.equal(await callRoleKind(a.db, a.user), 'COLLECTION');
});

test('the collection role forgives case and punctuation, as isPmoRole always has', async () => {
  for (const spelling of ['PMO COLLECTION', 'pmo collection', 'PMO-COLLECTION', 'Pmo  Collection',
                          'COLLECTION', 'Collection Officer', 'EARLY COLLECTION']) {
    const { db, user } = roleDb(spelling);
    const got = await callRoleKind(db, user);
    // 'EARLY COLLECTION' carries both words; either early rule narrows identically, which is
    // the point -- EXPECTED and COLLECTION share one threshold.
    assert.ok(got === 'COLLECTION' || got === 'EXPECTED',
      spelling + ' must reach the early-collection rule, got ' + got);
  }
});

test('renaming the role in Settings moves the rule with it, with no deploy', async () => {
  /* The whole reason PMO_ROLE is a setting. A deployment that calls them something else must
     not silently lose the narrowing. */
  const { db, user } = roleDb('WAKUSANYAJI', { settings: [{ key: 'PMO_ROLE', value: 'WAKUSANYAJI' }] });
  assert.equal(await callRoleKind(db, user), 'COLLECTION');
});

test('a credit analyst is recognised however the role was typed', async () => {
  for (const spelling of ['CREDIT', 'CREDIT ANALYST', 'Credit Analyst', 'credit-analyst']) {
    const { db, user } = roleDb(spelling);
    assert.equal(await callRoleKind(db, user), 'CREDIT', spelling);
  }
});

test('no other role is narrowed -- everybody else keeps the whole book', async () => {
  /* The one real risk in matching on a contained word rather than the whole string: a role
     that was never special quietly becoming so, and an officer losing customers with nothing
     to explain it. None of these carries any of the three words. */
  for (const role of ['OFFICER', 'RECOVERY', 'GMO', 'MANAGER', 'BIKE', 'OPM', 'LEGAL',
                      'ADMIN', 'MANAGEMENT', 'LEADER', '']) {
    const { db, user } = roleDb(role);
    assert.equal(await callRoleKind(db, user), null,
      role + ' must keep the whole book');
  }
});

test('a name on the teams table decides NOTHING -- only the role does', async () => {
  /* "We should read them by roles not names" ... "careen is in recovery". The old name
     fallback was one wrong match away from narrowing the book of somebody who needs all of
     it. A plain OFFICER stays plain, whatever the sheets call somebody with their name. */
  const t = makeTables();
  t.teams[0].credit = 'CATHERINE';
  const db = fakeDb(t);
  assert.equal(await callRoleKind(db, { name: 'CATHERINE', role: 'OFFICER' }), null);
  // And the role alone is enough, with no teams row saying anything.
  assert.equal(await callRoleKind(db, { name: 'ANYONE', role: 'EARLY COLLECTION' }), 'EXPECTED');
  assert.equal(await callRoleKind(db, { name: 'ANYONE', role: 'TODAY COLLECTION' }), 'COLLECTION');
  assert.equal(await callRoleKind(db, { name: 'ANYONE', role: 'PMO RECOVERY' }), null,
    'recovery keeps the whole book -- that is their job');
});

test('an early-collection officer with a leader role name is still narrowed to behind = 1', async () => {
  /* End to end, the way Catherine actually meets it: the role resolves, so the Leo list drops
     6-10 (four behind) and keeps 2-3 (one). Before the fix both stayed. */
  const rows = DSROWS(['2-3', '6-10', '4-12']);
  const kept = narrowForRole(rows, 'COLLECTION', 'today', { creditMaxPaid: 5, earlyMaxBehind: 1 });
  assert.deepEqual(kept.map(r => r.ref), ['2-3'],
    'the two she reported seeing are exactly the two that go');
});

/* =====================================================================================
   THE LEADER PICKER IN RIPOTI.
   =====================================================================================
     "Add leader drop down after team selection in Ripoti, so if I choose leader from a
      dropdown of present system leaders eg Catherine then the below calls appear of
      catherine's teams and leaders too"

   The portal has had this since the same request was made about it. Ripoti was left with the
   team dropdown alone, so "how is Catherine's book doing" meant picking her teams out of the
   list one at a time and adding them up by hand.

   The rule that matters most here is the one that is easy to get wrong: a leader filter NARROWS,
   it never widens. Naming somebody whose teams you do not hold must show you nothing, not show
   you their book.
   ===================================================================================== */
test('Ripoti: naming a leader reports their teams, and everybody working on them', async () => {
  const t = makeTables();
  // ASHA JUMA leads KONGOWE (recovery). BOB M leads it too (manager), and also MBAGALA.
  t.teams[1].manager = 'BOB M';
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', 'KONGOWE', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  await callApi(db, 'api_callRegister', ['d3', '', '', 'ADMIN1', '0788333444'], NOW);
  await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 60, dir: 'out', num: '0712000001' }]], NOW);

  const all = await callApi(db, 'api_callReport', ['d3', '2026-07-24', '2026-07-24'], NOW);
  assert.equal(all.debugScope, 'ALL');
  // The dropdown is built from the teams table's own leader columns, with how many teams each
  // holds -- two people can share a name and the count is how you tell the books apart.
  const names = all.leaderChoices.map(L => L.name).sort();
  assert.deepEqual(names, ['ASHA JUMA', 'BOB M']);
  assert.equal(all.leaderChoices.find(L => L.name === 'BOB M').teams, 2);

  // Naming ASHA resolves to the one team she holds, and keeps the calls made on it.
  const asha = await callApi(db, 'api_callReport', ['d3', '2026-07-24', '2026-07-24', '', 'ASHA JUMA'], NOW);
  assert.equal(asha.leader, 'ASHA JUMA');
  assert.deepEqual(asha.debugScope, ['KONGOWE']);
  assert.equal(asha.totals.calls, 1);
  assert.ok(asha.users.some(u => u.name === 'JUMA ISSA'), 'and the officer working under her');
});

test('Ripoti on the handset: the leader\'s code decides the scope, the sheet does not widen it', async () => {
  /* The same fault as the portal's report ("CATHERINE27 is seeing other teams not assigned to
     CATHERINE27"): the sheet's teams were read FIRST and the code's only when the sheet named
     nobody. ASHA's code LEAD1 carries KONGOWE; the sheet files MBAGALA under her name too. */
  const t = makeTables();
  t.teams[1].recovery = 'ASHA JUMA';
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', 'KONGOWE', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  await callApi(db, 'api_callRegister', ['d2', '', '', 'LEAD1', '0788111222'], NOW);   // ASHA JUMA
  await callApi(db, 'api_callRegister', ['d5', 'PILI S', 'MBAGALA', '', '0712888888', 'MBA456', 'ST018/2026'], NOW);
  await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 60, dir: 'out', num: '0712000001' }]], NOW);
  await callApi(db, 'api_callSync', ['d5', [{ ts: T1, dur: 60, dir: 'out', num: '0712000003' }]], NOW);
  const d = await callApi(db, 'api_callReport', ['d2', '2026-07-24', '2026-07-24'], NOW);
  assert.deepEqual(d.debugScope, ['KONGOWE'], 'the code\'s team, not the sheet\'s two');
  assert.deepEqual(d.teamChoices, ['KONGOWE']);
  assert.equal(d.totals.calls, 1);
  assert.ok(!d.users.some(u => u.name === 'PILI S'), 'MBAGALA\'s calls stay out');
  // An ALL code still reads everything.
  await callApi(db, 'api_callRegister', ['d3', '', '', 'ADMIN1', '0788333444'], NOW);
  const all = await callApi(db, 'api_callReport', ['d3', '2026-07-24', '2026-07-24'], NOW);
  assert.equal(all.debugScope, 'ALL');
  assert.equal(all.totals.calls, 2);
});

/* "So i fear if thats just a case study and the error is wide." It was: a leader's handset
   copied the code's teams at registration and never looked again. Every screen on the phone
   now reads the code live -- boot, the lists, Ripoti -- so an edit in the portal reaches the
   handset without anybody registering again. */
test('a leader\'s handset follows the access code live: edit the code, the phone changes scope', async () => {
  const t = makeTables();
  t.followup_status = [
    { ref: 'K1', team: 'KONGOWE', full_name: 'KON CUSTOMER', status: 'Defaulter', arrears: 5000 },
    { ref: 'M1', team: 'MBAGALA', full_name: 'MBA CUSTOMER', status: 'Defaulter', arrears: 9000 },
  ];
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d2', '', '', 'LEAD1', '0788111222'], NOW);   // ASHA JUMA, KONGOWE
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', 'KONGOWE', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  await callApi(db, 'api_callRegister', ['d5', 'PILI S', 'MBAGALA', '', '0712888888', 'MBA456', 'ST018/2026'], NOW);
  await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 60, dir: 'out', num: '0712000001' }]], NOW);
  await callApi(db, 'api_callSync', ['d5', [{ ts: T1, dur: 60, dir: 'out', num: '0712000003' }]], NOW);
  assert.deepEqual(db._dump('call_users').find(u => u.name === 'ASHA JUMA').leader_teams, ['KONGOWE'],
    'registration stored what the code said that day');

  // The admin moves her code to MBAGALA in the portal. Nobody re-registers.
  db._dump('access_codes').find(c => c.code === 'LEAD1').teams = ['MBAGALA'];
  const LATER = NOW + 2 * 60 * 1000;                        // past the one-minute memo
  const boot = await callApi(db, 'api_callBoot', ['d2'], LATER);
  assert.equal(boot.leaderTeams, 'MBAGALA', 'boot says the code\'s teams as they are now');
  assert.deepEqual(boot.teams, ['MBAGALA']);
  const list = await callApi(db, 'api_callList', ['d2', 'defaulters'], LATER);
  assert.deepEqual(list.rows.map(r => r.ref), ['M1'], 'the lists follow the code, not the stored copy');
  const rep = await callApi(db, 'api_callReport', ['d2', '2026-07-24', '2026-07-24'], LATER);
  assert.deepEqual(rep.debugScope, ['MBAGALA'], 'and so does Ripoti');
  assert.equal(rep.totals.calls, 1);
  assert.ok(rep.users.some(u => u.name === 'PILI S') && !rep.users.some(u => u.name === 'JUMA ISSA'));

  /* Cleared to ALL on the code: everything, live. On its own database, because the codes memo
     is stamped with the wall clock (a late read must still serve the next boot) and the test's
     pinned July clock never reaches a minute past October. */
  const t2 = makeTables();
  const db2 = fakeDb(t2);
  await callApi(db2, 'api_callRegister', ['d2', '', '', 'LEAD1', '0788111222'], NOW);
  db2._dump('access_codes').find(c => c.code === 'LEAD1').teams = null;
  assert.equal((await callApi(db2, 'api_callBoot', ['d2'], NOW)).leaderTeams, 'ALL');
  assert.equal((await callApi(db2, 'api_callReport', ['d2', '2026-07-24', '2026-07-24'], NOW)).debugScope, 'ALL');
});

/* "I expect both the catherine type issue and presentation slides all autofix at interfaces
   with no need to refresh nor logout." The phone drops its hour-long list cache when the
   version a sync brings back differs from the one it holds; the version now carries the scope,
   so a code edited in the portal empties the phone's lists at the next sync by itself. */
test('the version a handset compares carries its scope, the same on boot, sync and the strip', async () => {
  const t = makeTables();
  t.settings.push({ key: 'DATA_VERSION', value: '1000' });
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', 'KONGOWE', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  await callApi(db, 'api_callRegister', ['d2', '', '', 'LEAD1', '0788111222'], NOW);   // ASHA JUMA, KONGOWE
  await callApi(db, 'api_callRegister', ['d3', '', '', 'ADMIN1', '0788333444'], NOW);  // ALL
  const boot2 = await callApi(db, 'api_callBoot', ['d2'], NOW);
  const sync2 = await callApi(db, 'api_callSync', ['d2', []], NOW);
  const strip2 = await callApi(db, 'api_callDailySummary', ['d2'], NOW);
  assert.equal(boot2.dataVersion, '1000|KONGOWE', 'the upload stamp, then the scope');
  assert.equal(sync2.dataVersion, boot2.dataVersion, 'sync says the same string, or the strip would reload on every sync');
  assert.equal(strip2.dataVersion, boot2.dataVersion);
  assert.equal((await callApi(db, 'api_callBoot', ['d3'], NOW)).dataVersion, '1000|ALL');
  assert.equal((await callApi(db, 'api_callSync', ['d1', []], NOW)).dataVersion, '1000|KONGOWE', 'an officer carries their team');
  // The code is edited: a fresh database stands in for the memo's minute. The stamp moves, so
  // the handset's next sync drops its lists and asks again -- no logout, no re-registration.
  const t2 = makeTables();
  t2.settings.push({ key: 'DATA_VERSION', value: '1000' });
  t2.access_codes.find(c => c.code === 'LEAD1').teams = ['MBAGALA', 'KONGOWE'];
  const db2 = fakeDb(t2);
  await callApi(db2, 'api_callRegister', ['d2', '', '', 'LEAD1', '0788111222'], NOW);
  assert.equal((await callApi(db2, 'api_callSync', ['d2', []], NOW)).dataVersion, '1000|KONGOWE,MBAGALA', 'sorted, in capitals');
  // Nothing uploaded yet stays empty: an older server reads the same.
  const t3 = makeTables();
  const db3 = fakeDb(t3);
  await callApi(db3, 'api_callRegister', ['d2', '', '', 'LEAD1', '0788111222'], NOW);
  assert.equal((await callApi(db3, 'api_callSync', ['d2', []], NOW)).dataVersion, '');
});

test('a leader whose name two codes carry, or no code at all, keeps what registration stored', async () => {
  const t = makeTables();
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d2', '', '', 'LEAD1', '0788111222'], NOW);   // ASHA JUMA, KONGOWE
  // A second code with the same name: the handset cannot tell which is hers, so it guesses nothing.
  db._dump('access_codes').push({ code: 'LEAD2', name: 'Asha Juma', role: 'GMO', teams: ['MBAGALA'], tabs: [] });
  const LATER = NOW + 2 * 60 * 1000;
  assert.equal((await callApi(db, 'api_callBoot', ['d2'], LATER)).leaderTeams, 'KONGOWE');
  // Her code deleted outright: the stored copy still stands rather than the phone going blank or ALL.
  const codes = db._dump('access_codes');
  codes.splice(0, codes.length, ...codes.filter(c => String(c.name || '').trim().toUpperCase() !== 'ASHA JUMA'));
  const LATER2 = LATER + 2 * 60 * 1000;
  assert.equal((await callApi(db, 'api_callBoot', ['d2'], LATER2)).leaderTeams, 'KONGOWE');
});

test('the sheet widens a team-code officer\'s lists, never a leader\'s', async () => {
  /* ANALYST A on a team code holds MBAGALA's credit column: widened, as before. ASHA on an
     access code holds MBAGALA's credit column too: her code says KONGOWE, so KONGOWE it is. */
  const t = makeTables();
  t.teams[1].credit = 'ANALYST A';
  t.teams[1].recovery = 'ASHA JUMA';
  t.followup_status = [
    { ref: 'K1', team: 'KONGOWE', full_name: 'KON CUSTOMER', status: 'Defaulter', arrears: 5000, ds: '2-4' },
    { ref: 'M1', team: 'MBAGALA', full_name: 'MBA CUSTOMER', status: 'Defaulter', arrears: 9000, ds: '2-4' },
  ];
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d9', 'ANALYST A', '', '', '0799000111', 'KON123', 'ST019/2026'], NOW);
  await callApi(db, 'api_callRegister', ['d2', '', '', 'LEAD1', '0788111222'], NOW);
  assert.deepEqual((await callApi(db, 'api_callList', ['d9', 'defaulters'], NOW)).rows.map(r => r.ref).sort(), ['K1', 'M1']);
  assert.deepEqual((await callApi(db, 'api_callList', ['d2', 'defaulters'], NOW)).rows.map(r => r.ref), ['K1'],
    'the leader reads her code\'s team only');
});

test('Ripoti: a leader filter narrows and can never widen what you may see', async () => {
  const t = makeTables();
  t.teams[1].manager = 'BOB M';                       // BOB holds MBAGALA; ASHA does not
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', 'KONGOWE', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  await callApi(db, 'api_callRegister', ['d2', '', '', 'LEAD1', '0788111222'], NOW);   // ASHA JUMA
  await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 60, dir: 'out', num: '0712000001' }]], NOW);

  // ASHA is scoped to KONGOWE. Naming BOB, who also holds MBAGALA, gives her the OVERLAP only.
  const overlap = await callApi(db, 'api_callReport', ['d2', '2026-07-24', '2026-07-24', '', 'BOB M'], NOW);
  assert.deepEqual(overlap.debugScope, ['KONGOWE'], 'MBAGALA is his, not hers');

  // And she is only offered leaders whose teams overlap her own -- not the whole staff list.
  assert.ok(overlap.leaderChoices.every(L => L.name === 'ASHA JUMA' || L.name === 'BOB M'));

  // A name nobody leads is ignored rather than obeyed: the report stays exactly as it was.
  const junk = await callApi(db, 'api_callReport', ['d2', '2026-07-24', '2026-07-24', '', 'NOBODY AT ALL'], NOW);
  assert.equal(junk.leader, '');
  assert.deepEqual(junk.debugScope, ['KONGOWE']);
});

test('Ripoti: a team chosen outside the named leader\'s teams does not escape the leader', async () => {
  const t = makeTables();
  t.teams[1].manager = 'BOB M';
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d3', '', '', 'ADMIN1', '0788333444'], NOW);
  /* An admin sees both teams, so MBAGALA is a legitimate choice on its own. Named alongside
     ASHA -- who does not hold it -- it must not win: the pair would otherwise report MBAGALA
     under her name, which is the one reading nobody could defend. */
  const both = await callApi(db, 'api_callReport', ['d3', '2026-07-24', '2026-07-24', 'MBAGALA', 'ASHA JUMA'], NOW);
  assert.deepEqual(both.debugScope, ['KONGOWE'], 'the leader holds, the stray team is dropped');
});

/* =====================================================================================
   THE TEAMS SOMEBODY HOLDS, NOT THE ONE THEY REGISTERED FROM.
   =====================================================================================
     "just legal officers and credit analysists told me they dont see their customers"

   Two roles and not everybody, which is what made it findable. Both hold MANY teams, and both
   register the ordinary way -- with a team's code -- which makes them a non-leader, which
   scopes them to the single team whose code they typed.

   That is right for a field officer, who works one team, and wrong for a credit analyst, who
   supervises every team carrying their name in `teams.credit`. Their book is thirty teams and
   the handset showed them one, then narrowed THAT by paid <= 5 on top.
   ===================================================================================== */
test('a credit analyst sees every team they hold, not just the one whose code they typed', async () => {
  const t = makeTables();
  // ANALYST A holds both teams in the credit column. They register on KONGOWE's team code.
  t.teams[0].credit = 'ANALYST A';
  t.teams[1].credit = 'ANALYST A';
  t.followup_status = [
    { ref: 'K1', team: 'KONGOWE', full_name: 'KON CUSTOMER', status: 'Defaulter', arrears: 5000, ds: '2-4' },
    { ref: 'M1', team: 'MBAGALA', full_name: 'MBA CUSTOMER', status: 'Defaulter', arrears: 9000, ds: '2-4' },
  ];
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d9', 'ANALYST A', '', '', '0799000111', 'KON123', 'ST019/2026'], NOW);

  const d = await callApi(db, 'api_callList', ['d9', 'defaulters'], NOW);
  const refs = d.rows.map(r => r.ref).sort();
  assert.deepEqual(refs, ['K1', 'M1'],
    'MBAGALA is theirs too -- they hold its credit column, they just did not register on it');
});

test('a plain officer is still scoped to their own team and nothing else', async () => {
  /* The half that must not move. Nearly every handset is a field officer holding no role column
     anywhere, and widening their book would be the worst possible outcome of this change. */
  const t = makeTables();
  t.followup_status = [
    { ref: 'K1', team: 'KONGOWE', full_name: 'KON CUSTOMER', status: 'Defaulter', arrears: 5000 },
    { ref: 'M1', team: 'MBAGALA', full_name: 'MBA CUSTOMER', status: 'Defaulter', arrears: 9000 },
  ];
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  const d = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW);
  assert.deepEqual(d.rows.map(r => r.ref), ['K1'], 'one team, exactly as before');
});

test('holding a role column widens scope but is never a way round it', async () => {
  const { scopeFor } = await import('../api/_lib/call-core.js');
  const t = makeTables();
  t.teams[1].credit = 'ANALYST A';                 // holds MBAGALA only
  const db = fakeDb(t);

  // Their own team plus the one they hold -- and no more than that.
  const widened = await scopeFor(db, { name: 'ANALYST A', teams: ['KONGOWE'] });
  assert.deepEqual(widened.map(x => x.toUpperCase()).sort(), ['KONGOWE', 'MBAGALA']);

  // Somebody holding nothing keeps exactly what they had.
  assert.deepEqual(await scopeFor(db, { name: 'NOBODY', teams: ['KONGOWE'] }), ['KONGOWE']);

  // An ALL-teams user stays ALL -- widening "everything" is meaningless.
  assert.equal(await scopeFor(db, { name: 'THE ADMIN', teams: null }), null);
});

test('a recovery or expected officer is widened by the same rule', async () => {
  /* The credit column is not special. Every role column on the teams table names somebody whose
     book is those teams, and the rotation and the portal's leader filter have always read them
     that way -- only the handset did not. */
  const { scopeFor } = await import('../api/_lib/call-core.js');
  const t = makeTables();
  t.teams[1].expected = 'EXP PERSON';
  const db = fakeDb(t);
  const widened = await scopeFor(db, { name: 'EXP PERSON', teams: ['KONGOWE'] });
  assert.deepEqual(widened.map(x => x.toUpperCase()).sort(), ['KONGOWE', 'MBAGALA']);
});

test('boot tells the handset which upload its answer belongs to', async () => {
  /* The device keeps every list for an hour, in storage that survives closing the app. That is
     right on a bad connection and wrong the moment an upload corrects something: the handset
     never asks, so a fix that landed at nine reaches nobody until ten -- and "uploaded, still
     not there" means two completely different things, which has cost days of this.

     DATA_VERSION moves whenever anything is uploaded. Handing it to the phone costs nothing --
     it rides in the same settings query as the brand and the sync interval -- and lets the
     device throw its cache away the instant the book behind it changes. */
  const t = makeTables();
  t.settings.push({ key: 'DATA_VERSION', value: '1754900000000' });
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  const d = await callApi(db, 'api_callBoot', ['d1'], NOW);
  assert.equal(d.ok, true);
  assert.equal(d.dataVersion, '1754900000000|KONGOWE', 'the upload stamp, then this handset\'s scope');
});

test('a deployment with nothing uploaded yet reports an empty version, not a wrong one', async () => {
  /* An empty version must never look like a NEW version, or every handset would drop its cache
     on every launch and the hour of offline resilience would be gone. */
  const db = fakeDb(makeTables());
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  const d = await callApi(db, 'api_callBoot', ['d1'], NOW);
  assert.equal(d.dataVersion, '');
});

/* =====================================================================================
   A CUSTOMER ON TODAY'S COLLECTION LIST IS A COLLECTION CALL, EVEN IF THEY ALSO OWE.
   =====================================================================================
     "Simu zangu zinaenda upande wa defaulter"  -- CATHERINE, PMO COLLECTION, 34 teams
     Her Ripoti row: 258 calls, Expected 8, Defaulter 229.

   The phone index is first-add-wins, and the follow-up REGISTER was added before today's
   expected sheet. Most customers are in both -- the register is the standing book of everyone
   who has ever fallen behind -- so they were stamped DEF, and a collection officer working Leo
   all morning read as somebody chasing defaulters.

   It got worse the moment the register was repaired: while the upload wrote only one slice of
   the deck, most numbers fell through to EXP by accident. Filling it properly moved almost
   everybody to DEF. Her 229 is the size of that.
   ===================================================================================== */
test('a customer on today\'s sheet AND in the register counts as a collection call', async () => {
  /* Ref 111 is on today's expected sheet in the fixture. Put the same person in the register
     too, which is the ordinary state of a customer who is behind AND has a payment due. */
  const t = makeTables();
  t.followup_status = [{ ref: '111', team: 'KONGOWE', full_name: 'AMINA H',
    contact: '0712000001', status: 'Defaulter', arrears: 4000 }];
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 60, dir: 'out', num: '0712000001' }]], NOW);

  const log = db._dump('call_logs').find(r => r.phone === '712000001');
  assert.ok(log, 'the call was recorded');
  assert.equal(log.category, 'EXPECTED',
    'she was called because a payment is due today, not because she is behind');
});

test('somebody ONLY in the register is still a defaulter call', async () => {
  /* The other half, and the one that must not be traded away: a customer with nothing due
     today, called because they owe, is a defaulter call. */
  const t = makeTables();
  t.followup_status = [{ ref: '999', team: 'KONGOWE', full_name: 'OWES ONLY',
    contact: '0712555555', status: 'Defaulter', arrears: 9000 }];
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 45, dir: 'out', num: '0712555555' }]], NOW);

  const log = db._dump('call_logs').find(r => r.phone === '712555555');
  assert.ok(log, 'the call was recorded');
  assert.equal(log.category, 'DEFAULTER');
});

test('the Ripoti board splits a collection officer\'s calls the way they were worked', async () => {
  /* Catherine's row read 258 calls, Expected 8, Defaulter 229. This is that board, in miniature:
     two customers due today and one who merely owes, and the split has to follow the work. */
  const t = makeTables();
  t.followup_status = [
    { ref: '111', team: 'KONGOWE', full_name: 'AMINA H', contact: '0712000001', status: 'Defaulter', arrears: 4000 },
    { ref: '222', team: 'KONGOWE', full_name: 'PILI S', contact: '0712000002', status: 'Defaulter', arrears: 2000 },
    { ref: '999', team: 'KONGOWE', full_name: 'OWES ONLY', contact: '0712555555', status: 'Defaulter', arrears: 9000 },
  ];
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  await callApi(db, 'api_callRegister', ['d2', '', '', 'LEAD1', '0788111222'], NOW);
  await callApi(db, 'api_callSync', ['d1', [
    { ts: T1, dur: 60, dir: 'out', num: '0712000001' },
    { ts: T1 + 60000, dur: 30, dir: 'out', num: '0712000002' },
    { ts: T1 + 120000, dur: 45, dir: 'out', num: '0712555555' },
  ]], NOW);

  const d = await callApi(db, 'api_callReport', ['d2', '2026-07-24', '2026-07-24'], NOW);
  const u = d.users.find(x => x.name === 'JUMA ISSA');
  assert.equal(u.expected, 2, 'both customers due today are collection calls');
  assert.equal(u.defaulter, 1, 'and the one who only owes is not');
});

/* =====================================================================================
   CRISIS PREPAREDNESS -- the admin's switch reaches every handset through boot.
   ===================================================================================== */
test('the offline pack switch is off until the admin says otherwise, and readable when set', async () => {
  const { fakeDb } = await import('./fake-db.mjs');
  const SR = [{ id: 'ST024/2026', name: 'JUMA', phone: '0712999111', status: 'Active' }];
  const t = { teams: [{ team: 'KONGOWE', team_code: 'KON123' }], settings: [], call_users: [], call_logs: [], staff_registry: SR };
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['dvC', 'JUMA', '', '', '0712999111', 'KON123', 'ST024/2026'], NOW);
  const off = await callApi(db, 'api_callBoot', ['dvC'], NOW);
  assert.equal(off.offlinePack, false, 'OFF by default -- a crisis plan, not an everyday feature');

  const t2 = { ...t, settings: [{ key: 'OFFLINE_PACK', value: 'YES' }], call_users: [], call_logs: [], staff_registry: SR };
  const db2 = fakeDb(t2);
  await callApi(db2, 'api_callRegister', ['dvC', 'JUMA', '', '', '0712999111', 'KON123', 'ST024/2026'], NOW);
  const on = await callApi(db2, 'api_callBoot', ['dvC'], NOW);
  assert.equal(on.offlinePack, true);
});

/* =====================================================================================
   THE RIPOTI ROW CAN RING ITS OFFICER.
   =====================================================================================
   "at the end after %PF add a call icon where we can call that registered user too"

   The number on the row is the one the officer REGISTERED with -- and it must ride on the
   zero rows especially, because the officer who made no calls is the one the supervisor
   reading this board most needs to ring.
*/
test('every Ripoti row carries the officer\'s own registered number', async () => {
  const db = await registeredDb();
  await callApi(db, 'api_callSync', ['d1', [
    { ts: T1, dur: 60, dir: 'out', num: '0712000001' },
  ]], NOW);
  const d = await callApi(db, 'api_callReport', ['d2', '2026-07-24', '2026-07-24'], NOW);
  const juma = d.users.find(x => x.name === 'JUMA ISSA');
  // Stored as the registration normalised it: bare digits, leading zero stripped --
  // exactly the shape telHref() turns into +255...
  assert.equal(juma.phone, '712999999', 'the number he registered with, on a row with calls');
  const asha = d.users.find(x => x.name === 'ASHA JUMA');
  assert.ok(asha, 'the leader is on the board at zero');
  assert.equal(asha.phone, '788111222', 'and her number rides on the zero row too');
});

/* =====================================================================================
   THE NEAR-WINS RIDE ON THE COLLECTION OFFICER'S OWN LIST.
   =====================================================================================
   "for early collection and today collection, not just leo and kesho but they should also
    see defaults of single count since thats were they repair their performance -- if a
    customer of 3-7 pays to 6-7 by their effort then they got nothing"

   A defaulter only turns into collection on the day they COMPLETE, so the defaulters one
   count from done are appended to Leo and Kesho for the early/today-collection roles --
   the wins waiting to happen, not the whole book.
*/
test('an expected officer\'s Leo carries the single-count defaulters at the end', async () => {
  const t = makeTables();
  // Their ROLE is what makes them early collection -- "We should read them by roles not names".
  t.access_codes.push({ code: 'EARLY1', name: 'JUMA ISSA', role: 'EARLY COLLECTION', teams: ['KONGOWE'], tabs: [] });
  t.followup_status.push(
    { ref: 'S1', team: 'KONGOWE', full_name: 'NEAR WIN', contact: '0712000777', arrears: 900,
      rejesho: 100, status: 'Defaulter', ds: '5-6' },      // one count from done
    { ref: 'S2', team: 'KONGOWE', full_name: 'FAR AWAY', contact: '0712000778', arrears: 5000,
      rejesho: 100, status: 'Defaulter', ds: '2-6' },      // four behind -- not a near-win
    { ref: 'S3', team: 'MBAGALA', full_name: 'OTHER TEAM SINGLE', contact: '0712000779',
      arrears: 700, rejesho: 100, status: 'Defaulter', ds: '5-6' });
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', '', '', 'EARLY1', '0712999999'], NOW);
  const d = await callApi(db, 'api_callList', ['d1', 'today'], NOW);
  const near = d.rows.find(r => r.ref === 'S1');
  assert.ok(near, 'the one-count defaulter is on Leo');
  assert.equal(near.sc, true, 'and marked as an added near-win, not a customer due today');
  assert.equal(d.singles, 1);
  assert.equal(d.rows.some(r => r.ref === 'S2'), false, 'four counts behind is Def-tab work');
  assert.equal(d.rows.some(r => r.ref === 'S3'), false, 'another team\'s book stays theirs');
});

test('a plain officer\'s Leo is exactly what it was -- no singles appended', async () => {
  const db = await registeredDb();
  // registeredDb's d1 has no special role; fixture followup rows (555 at 3-6, 999) stay off Leo.
  const t = await callApi(db, 'api_callList', ['d1', 'today'], NOW);
  assert.equal(t.singles, undefined);
  assert.equal(t.rows.some(r => r.sc), false);
});

/* =====================================================================================
   THE DISBURSEMENT DATE ON THE CUSTOMER'S SHEET -- "Status / Disb" (30 Nov 2026, handbook Part 178)
   =====================================================================================
   "At customer card / Row of hali ya mteja / customer status just name it short into: Status / Disb
    [e.g Chronic 5 Jun 24] / For us to notice dib date of customer right there since the disb date is
    already in the def file columns" -- the owner

   ONE field, `disb` ('YYYY-MM-DD', or '' where the row has none), on every row of every list that draws a
   status row, taken from a column of a read the list already makes: no read is added (test/speed.test.mjs
   is unchanged and green). The fake database honours the projection, so a select that forgot the column
   leaves '' on a row whose source has a date, and a test below goes red.
*/
test('disbOf_: the day as the database stores it, and nothing at all for what is not a real day', async () => {
  const { disbOf_ } = await import('../api/_lib/call-core.js');
  assert.equal(disbOf_('2024-06-05'), '2024-06-05');
  assert.equal(disbOf_(' 2024-06-05 '), '2024-06-05', 'blanks around it are not part of it');
  assert.equal(disbOf_('2024-06-05T00:00:00'), '2024-06-05', 'a stamp is cut to its day');
  assert.equal(disbOf_('2024-06-05 13:45:00+03'), '2024-06-05');
  assert.equal(disbOf_('2024-02-29'), '2024-02-29', 'a leap day exists');
  for (const bad of [null, undefined, '', '   ', 'x', '05/06/2024', '2024-6-5', '2024-06-055', '2024-06-05x', '2023-02-29', '2024-02-31',
    '2024-13-01', '2024-00-10', '2024-06-00', '2024-06-32', '0024-06-05', 20240605, {}, []]) {
    assert.equal(disbOf_(bad), '', 'not a day: ' + JSON.stringify(bad));
  }
});

test('the Def tab, Leo, Kesho and a collection officer\'s near-wins carry the loan\'s disbursement date as stored, and "" where a row has none', async () => {
  const t = makeTables();
  t.repayment_snapshots.find(r => r.ref === '111' && r.snapshot_date === '2026-07-24').disb_date = '2024-06-05';
  t.repayment_snapshots.find(r => r.ref === '444').disb_date = '2025-12-31';
  t.followup_status.find(r => r.ref === '555').disb_date = '2026-01-09';
  t.followup_status.push(
    { ref: 'N1', team: 'KONGOWE', full_name: 'NO DATE', contact: '0712000771', arrears: 900, rejesho: 100, status: 'Chronic', ds: '3-6', disb_date: null },
    { ref: 'N2', team: 'KONGOWE', full_name: 'NEAR WIN', contact: '0712000772', arrears: 800, rejesho: 100, status: 'Defaulter', ds: '5-6', disb_date: '2025-03-07' });
  t.access_codes.push({ code: 'EARLY1', name: 'MUSA E', role: 'EARLY COLLECTION', teams: ['KONGOWE'], tabs: [] });
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  await callApi(db, 'api_callRegister', ['dE', '', '', 'EARLY1', '0712999990'], NOW);
  const at = (d, ref) => d.rows.find(r => r.ref === ref);

  const def = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW);
  assert.equal(at(def, '555').disb, '2026-01-09', 'the Def tab: the register\'s own DISB DATE');
  assert.equal(at(def, 'N1').disb, '', 'a row with no date says so: "", never undefined and never a made-up day');

  const leo = await callApi(db, 'api_callList', ['d1', 'today'], NOW);
  assert.equal(at(leo, '111').disb, '2024-06-05', 'Leo: the Expected sheet\'s own DISB DATE column');
  assert.equal(at(leo, '222').disb, '', 'a sheet row that has none');

  const kesho = await callApi(db, 'api_callList', ['d1', 'tomorrow'], NOW);
  assert.equal(at(kesho, '444').disb, '2025-12-31', 'Kesho');

  const early = await callApi(db, 'api_callList', ['dE', 'today'], NOW);
  const near = at(early, 'N2');
  assert.ok(near && near.sc === true, 'the one-count defaulter rides on the early-collection officer\'s Leo');
  assert.equal(near.disb, '2025-03-07', 'and its card carries the date too');

  for (const [name, d] of [['Def', def], ['Leo', leo], ['Kesho', kesho], ['Leo with near-wins', early]]) {
    assert.ok(d.rows.length > 0, name + ' has rows');
    for (const r of d.rows) assert.equal(typeof r.disb, 'string', name + ' ' + r.ref + ': the field is always there (a missing one would draw nothing on the sheet)');
  }
});

test('the expected-defaulters list carries the deck row\'s disbursement date; an undated customer carries ""', async () => {
  const db = await bikeLeaderDb();
  for (const x of db._dump('defaulter_snapshots')) if (x.ref === 'B2') x.disb_date = null;     // the sheet never carried it
  const d = await callApi(db, 'api_callList', ['d2', 'expdf', 'team'], NOW);
  const by = ref => d.rows.find(r => r.ref === ref);
  assert.equal(by('B1').disb, '2026-07-21', 'the deck\'s DISB DATE, which the rotation already reads: no read, one more field');
  assert.equal(by('B2').disb, '', 'undated: ""');
});

test('a search card that owes carries the date field for field with the Def tab, and its register read names the column', async () => {
  const db = await findRegDb_();
  for (const x of db._dump('followup_status')) if (x.ref === '603') x.disb_date = '2025-09-30';
  const d = await callApi(db, 'api_callFind', ['dC', 'MDAIWA WA MBALI'], NOW);
  assert.equal(d.rows.length, 1);
  assert.equal(d.rows[0].disb, '2025-09-30', 'the card an officer taps from a search says when the loan was disbursed');
  const fo = (await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW)).rows.find(x => x.ref === '603');
  assert.equal(d.rows[0].disb, fo.disb, 'and it is the Def tab\'s own value');
});

test('the Def tab itself is untouched by the near-win rule', async () => {
  const t = makeTables();
  t.access_codes.push({ code: 'EARLY1', name: 'JUMA ISSA', role: 'EARLY COLLECTION', teams: ['KONGOWE'], tabs: [] });
  t.followup_status.push({ ref: 'S1', team: 'KONGOWE', full_name: 'NEAR WIN',
    contact: '0712000777', arrears: 900, rejesho: 100, status: 'Defaulter', ds: '5-6' });
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', '', '', 'EARLY1', '0712999999'], NOW);
  const d = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW);
  // The near-win is on the book in its own right -- NARROWED there, never APPENDED: no row
  // on the Def tab is an sc extra. (555 sits at 3-6, so the single-count rule removes it.)
  assert.ok(d.rows.some(r => r.ref === 'S1'));
  assert.equal(d.rows.some(r => r.ref === '555'), false);
  assert.equal(d.rows.some(r => r.sc), false, 'nothing on the Def tab is an appended extra');
});

/* =====================================================================================
   A COLLECTION OFFICER'S WHOLE JOB IS THE SINGLE COUNTS -- ON EVERY TAB.
   =====================================================================================
   "Catherine is still seeing 2-12 samples"

   The Leo/Kesho-only narrowing left her Def/Exp/Chr tabs carrying the entire book,
   ten-counts-behind and all. For the COLLECTION role the rule now follows onto every list.
*/
test('a collection officer\'s defaulter book is narrowed to the single counts', async () => {
  const t = makeTables();
  t.access_codes.push({ code: 'COLL1', name: 'CATHERINE C', role: 'COLLECTION', teams: ['KONGOWE'], tabs: [] });
  t.followup_status.push(
    { ref: 'S1', team: 'KONGOWE', full_name: 'NEAR WIN', contact: '0712000777', arrears: 900,
      rejesho: 100, status: 'Defaulter', ds: '5-6' },       // one behind: her work
    { ref: 'F1', team: 'KONGOWE', full_name: 'TEN BEHIND', contact: '0712000778', arrears: 5000,
      rejesho: 100, status: 'Defaulter', ds: '2-12' },      // the "2-12 samples"
    { ref: 'N1', team: 'KONGOWE', full_name: 'NO DS', contact: '0712000780', arrears: 400,
      rejesho: 100, status: 'Defaulter' });                 // no readable D.S at all
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d9', '', '', 'COLL1', '0766000555'], NOW);
  const d = await callApi(db, 'api_callList', ['d9', 'defaulters'], NOW);
  assert.equal(d.rows.some(r => r.ref === 'F1'), false, '2-12 is not her book');
  assert.ok(d.rows.some(r => r.ref === 'S1'), 'the single count is');
  // 555 sits at 3-6 in the fixture -- three behind, also gone from her view.
  assert.equal(d.rows.some(r => r.ref === '555'), false);
  // A row with no readable D.S stays: unknown is not "far behind".
  assert.ok(d.rows.some(r => r.ref === 'N1'));
  assert.ok(d.narrowed && d.narrowed.role === 'COLLECTION', 'and the phone is told it was narrowed');
});

test('an early-collection officer\'s defaulter book is narrowed the same way', async () => {
  const t = makeTables();
  t.access_codes.push({ code: 'EARLY1', name: 'JUMA ISSA', role: 'EARLY COLLECTION', teams: ['KONGOWE'], tabs: [] });
  t.followup_status.push({ ref: 'F1', team: 'KONGOWE', full_name: 'TEN BEHIND',
    contact: '0712000778', arrears: 5000, rejesho: 100, status: 'Defaulter', ds: '2-12' });
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', '', '', 'EARLY1', '0712999999'], NOW);
  const d = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW);
  assert.equal(d.rows.some(r => r.ref === 'F1'), false, '2-12 is not early-collection work either');
});

test('CAREEN is in recovery -- her whole book stays, whatever the sheets call her', async () => {
  /* "careen is in recovery". The old name fallback could have matched her against a
     collection column and narrowed the book of somebody whose job is all of it. Under
     role-only reading, a RECOVERY role is a plain book, full stop. */
  const t = makeTables();
  t.teams[0].collection = 'CAREEN GODFREY';   // the sheet may say anything -- it decides nothing
  t.access_codes.push({ code: 'REC1', name: 'CAREEN', role: 'PMO RECOVERY', teams: ['KONGOWE'], tabs: [] });
  t.followup_status.push({ ref: 'F1', team: 'KONGOWE', full_name: 'TEN BEHIND',
    contact: '0712000778', arrears: 5000, rejesho: 100, status: 'Defaulter', ds: '2-12' });
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d9', '', '', 'REC1', '0766000555'], NOW);
  const d = await callApi(db, 'api_callList', ['d9', 'defaulters'], NOW);
  assert.ok(d.rows.some(r => r.ref === 'F1'), 'the 2-12 defaulter is exactly her work');
  assert.equal(d.narrowed, null, 'nothing was narrowed for a recovery role');
});

/* =====================================================================================
   A DEFAULTER WHO HAS PAID SAYS SO.
   =====================================================================================
   "some customers in defaulters have 0 or negative balance and officers rapidly call them
    without seeing they have no status at all"
*/
test('zero or negative arrears wears a PAID chip on the defaulter book', async () => {
  const t = makeTables();
  t.followup_status.push(
    { ref: 'Z1', team: 'KONGOWE', full_name: 'CLEARED', contact: '0712000801', arrears: 0,
      rejesho: 100, status: '' },
    { ref: 'Z2', team: 'KONGOWE', full_name: 'OVERPAID', contact: '0712000802', arrears: -500,
      rejesho: 100, status: 'Defaulter' });
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  const d = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW);
  assert.equal(d.rows.find(r => r.ref === 'Z1').custStatus, 'PAID');
  assert.equal(d.rows.find(r => r.ref === 'Z2').custStatus, 'PAID', 'overpaid is paid, not more work');
  // A real debt keeps its real status; unknown arrears never reads as paid.
  assert.equal(d.rows.find(r => r.ref === '555').custStatus, 'Defaulter');
});

/* =====================================================================================
   THE "ANA NAMBA NYINGINE" NUMBER IS ON THE CUSTOMER PANEL.
   =====================================================================================
   "Ana namba nyingine comments should show the other number - dialable on customer panel"

   The number was written into the comment log and never shown anywhere on the phone -- the
   one fact that changes which number to dial next.
*/
test('the history items carry the recorded replacement number', async () => {
  const db = await registeredDb();
  await callApi(db, 'api_callAddComment',
    ['d1', { ref: '555', fu: 'ANA NAMBA NYINGINE', comment: 'namba mpya', newNo: '0788123456' }], NOW);
  const d = await callApi(db, 'api_callComments', ['d1', '555'], NOW);
  const withNo = d.items.find(i => i.newNo);
  assert.ok(withNo, 'the comment that recorded a number says so');
  assert.equal(withNo.newNo, '788123456', 'normalised like every phone in the system');
  // Comments without one stay clean -- no empty field noise.
  assert.ok(d.items.every(i => typeof i.newNo === 'string'));
});

/* THE TWO ROADS TO THE CALL REPORT MUST LAND ON IDENTICAL FIGURES.
   "call reports in site is failing to load ... the server did not answer within 45 seconds."
   The report used to read every call row in its window -- six figures of rows for a week of
   321 officers -- and add them up in JavaScript. call_report_rollup (db/RUN-ME-014) now does
   that grouping in the database, and the row read stays as the fallback for a deployment
   that has not run the paste yet. Two roads to one report is only safe while something holds
   them to the same answer, so this compares the ENTIRE response, field for field, on a
   fixture that exercises every category, every outcome, both portfolio kinds, several days,
   two teams, an officer who moved team after her calls synced, and an officer who made no
   calls at all. */
test('Ripoti: the database rollup and the row read produce the same report, field for field', async () => {
  const t = makeTables();
  t.teams.push({ team: 'MBAGALA', team_code: 'MBA1' });
  t.call_users = [
    { user_id: 'u1', name: 'ASHA K', team: 'KONGOWE', phone: '0711000001', role: 'OFFICER', active: true, staff_id: 'RP01/2026' },
    { user_id: 'u2', name: 'BEN M', team: 'MBAGALA', phone: '0711000002', role: 'OFFICER', active: true, staff_id: 'RP02/2026' },
    // Moved to MBAGALA AFTER her calls synced under KONGOWE -- the report must follow her.
    { user_id: 'u3', name: 'CECI T', team: 'MBAGALA', phone: '0711000003', role: 'OFFICER', active: true, staff_id: 'RP03/2026' },
    // Never called all week: the report exists to show this name at zero.
    { user_id: 'u4', name: 'DENIS P', team: 'KONGOWE', phone: '0711000004', role: 'OFFICER', active: true, staff_id: 'RP04/2026' },
  ];
  // Each of the four signed in with their staff ID (handbook Part 215): the report lists an officer by the staff ID their sign-in proved, under the registry's
  // name for it, so the two roads are compared with that rule ON, which is the state of a book that has a registry and the staff ID column.
  t.staff_registry.push(
    { id: 'RP01/2026', name: 'ASHA K', status: 'Active' }, { id: 'RP02/2026', name: 'BEN M', status: 'Active' },
    { id: 'RP03/2026', name: 'CECI T', status: 'Active' }, { id: 'RP04/2026', name: 'DENIS P', status: 'Active' });
  const L = (id, uid, team, date, dur, pf, cat, out, ref, phone) =>
    ({ id, user_id: uid, officer: 'OLD NAME', team, call_date: date, duration: dur,
       portfolio: pf, category: cat, outcome: out, ref, phone });
  t.call_logs = [
    L('c1', 'u1', 'KONGOWE', '2026-07-20', 60, true,  'EXPECTED',  'CONNECTED', 'R1', '0700000001'),
    L('c2', 'u1', 'KONGOWE', '2026-07-20', 30, true,  'DEFAULTER', 'MISSED',    'R2', '0700000002'),
    L('c3', 'u1', 'KONGOWE', '2026-07-22', 45, true,  'EXPECTED',  'CONNECTED', 'R1', '0700000001'), // same customer twice: uniq = 2, not 3
    L('c4', 'u1', 'KONGOWE', '2026-07-22', 10, false, null,        'REJECTED',  '',   '0700000009'),
    L('c5', 'u2', 'MBAGALA', '2026-07-21', 90, true,  null,        'BLOCKED',   '',   '0700000003'), // portfolio, no category: UNCATEGORIZED
    L('c6', 'u2', 'MBAGALA', '2026-07-23', 20, false, null,        null,        '',   '0700000004'), // no outcome: CONNECTED
    L('c7', 'u3', 'KONGOWE', '2026-07-21', 75, true,  'DEFAULTER', 'CONNECTED', 'R7', '0700000005'), // synced under her OLD team
    /* THE RUMOUR, IN THE FIXTURE. "when a staff finds an unreachable contact they redial that
       contact too much then find their one portfolio or non portfolio call to talk for so long
       to balance the counts and duration". ASHA rings R2 twice more the same morning; BEN
       spends fifteen minutes on the non-portfolio number he already rang that day. */
    L('c8', 'u1', 'KONGOWE', '2026-07-20', 0,  true,  'DEFAULTER', 'MISSED',    'R2', '0700000002'), // redial of c2
    L('c9', 'u1', 'KONGOWE', '2026-07-20', 5,  true,  'DEFAULTER', 'MISSED',    'R2', '0700000002'), // and again
    L('c10','u2', 'MBAGALA', '2026-07-23', 900, false, null,       null,        '',   '0700000004'), // the long chat, same number as c6
  ];
  const ADMIN = { code: 'A', name: 'ADMIN', role: 'ADMIN', teams: null, tabs: ['settings'] };
  const GMO = { code: 'G', name: 'G', role: 'GMO', teams: ['KONGOWE'], tabs: [] };

  const slow = await reportCoreForPortal(fakeDb(t), ADMIN, {}, NOW);
  const fast = await reportCoreForPortal(fakeDb(t, { rpc: CALL_REPORT_RPC }), ADMIN, {}, NOW);
  assert.deepEqual(fast, slow, 'admin over every team: every field identical');
  assert.equal(fast.ruleNote, undefined, 'the database counts under the rule: nothing to say');
  assert.equal(fast.staffIdRule, true, 'and the four are listed by the staff ID they signed in with');
  assert.equal(fast.namesNote, undefined, 'everybody in view has: nothing to say about the names either');
  /* THE CALL COUNTING RULE. Ten dials, seven numbers: the three rings of R2 on Monday are one
     call, and BEN's second ring of 0700000004 on Thursday is not a second call either. */
  assert.equal(fast.totals.dials, 10);
  assert.equal(fast.totals.calls, 7);
  const asha = fast.users.find(u => u.name === 'ASHA K');
  assert.equal(asha.dials, 6); assert.equal(asha.calls, 4);
  assert.equal(asha.duration, 140, 'portfolio talk time: 60+30+45+0+5');
  assert.equal(asha.otherDuration, 10, 'the non-portfolio ten seconds are shown apart, never added in');
  assert.equal(asha.connected, 2, 'numbers reached: 0700000001 on Monday and again on Wednesday; R2 never');
  assert.equal(asha.connectRatio, 0.5);
  assert.equal(asha.expected, 2, 'EXPECTED numbers (0700000001 on two days), not EXPECTED dials');
  assert.equal(asha.defaulter, 1, 'R2 three times on Monday is one DEFAULTER call');
  const ben = fast.users.find(u => u.name === 'BEN M');
  assert.equal(ben.calls, 2); assert.equal(ben.dials, 3);
  assert.equal(ben.duration, 90, 'his portfolio talk time is the one portfolio call');
  assert.equal(ben.otherDuration, 920, 'the fifteen-minute chat lands on the other side of the line');
  assert.equal(fast.totals.duration, 140 + 90 + 75);
  assert.equal(fast.totals.otherDuration, 10 + 920);
  assert.equal(fast.byOutcome.find(o => o.outcome === 'MISSED').dials, 3, 'outcomes stay per dial: a number can be missed three times');
  const dfl = fast.byCategory.find(c => c.category === 'DEFAULTER');
  assert.equal(dfl.calls, 2, 'ASHA\'s R2 and CECI\'s R7'); assert.equal(dfl.dials, 4); assert.equal(dfl.connected, 1, 'only R7 was reached');
  assert.equal(fast.teams.find(x => x.team === 'MBAGALA').duration, 90 + 75, 'CECI\'s call counts on her CURRENT team');
  assert.equal(asha.uniqCustomers, 2, 'the same customer twice counts once');
  assert.equal(fast.users.find(u => u.name === 'CECI T').team, 'MBAGALA', 'reported under her CURRENT team');
  assert.equal(fast.users.find(u => u.name === 'DENIS P').calls, 0, 'the zero-call officer is on the board');

  // And scoped: a one-team leader gets the same narrowed report on both roads.
  const slowG = await reportCoreForPortal(fakeDb(t), GMO, {}, NOW);
  const fastG = await reportCoreForPortal(fakeDb(t, { rpc: CALL_REPORT_RPC }), GMO, {}, NOW);
  assert.deepEqual(fastG, slowG, 'team scoping agrees on both roads');

  /* A DATABASE STILL ON RUN-ME-014 returns 'g' and 'u' rows and no 'd' rows. The report must
     not fall back to reading every call row (the 45-second tab), and must not pass dials off
     as calls either: the dials stand in, and the report SAYS so. Talk time is still split
     right, because the dials carry their category. */
  const OLD_RPC = { call_report_rollup: (s, a) => CALL_REPORT_RPC.call_report_rollup(s, a).filter(r => r.kind !== 'd') };
  const old = await reportCoreForPortal(fakeDb(t, { rpc: OLD_RPC }), ADMIN, {}, NOW);
  assert.match(old.ruleNote, /RUN-ME-042/, 'names the paste that is missing');
  assert.equal(old.totals.calls, 10, 'until then, calls are dials');
  assert.equal(old.totals.dials, 10);
  assert.equal(old.totals.duration, 140 + 90 + 75, 'portfolio talk time is right even so');
  assert.equal(old.totals.otherDuration, 930);
  // A quiet window is not a legacy database.
  const QUIET_RPC = { call_report_rollup: () => [] };
  const quiet = await reportCoreForPortal(fakeDb(t, { rpc: QUIET_RPC }), ADMIN, {}, NOW);
  assert.equal(quiet.ruleNote, undefined);
  assert.equal(quiet.totals.calls, 0);
});

/* THE WAY ACROSS, WITHOUT A SECOND SIGN-IN -- "when people press the switch the system is
   re-prompting to enter code yet they already logged in for calls". A registered handset is
   handed the code its registration rests on -- the team's code for an officer, the leader's
   own access code (by the name on their account, when exactly one carries it) -- and the
   switch stores it where the portal signs in from. An unregistered device gets nothing. */
test('api_portalCode: the switch into the portal signs in with the code the handset already used', async () => {
  const t = makeTables();
  t.call_users = [
    { user_id: 'U1', name: 'OFFICER ONE', team: 'KONGOWE', role: 'OFFICER', device_id: 'DEV-O', is_leader: false, active: true },
    { user_id: 'U2', name: 'ASHA JUMA', team: 'KONGOWE', role: 'MANAGEMENT', device_id: 'DEV-L', is_leader: true, active: true },
    { user_id: 'U3', name: 'NOBODY', team: 'KONGOWE', role: 'MANAGEMENT', device_id: 'DEV-N', is_leader: true, active: true },
    { user_id: 'U4', name: 'NO CODE TEAM', team: 'NOCODE', role: 'OFFICER', device_id: 'DEV-T', is_leader: false, active: true },
  ];
  t.teams.push({ team: 'NOCODE' });
  const db = fakeDb(t);
  assert.deepEqual(await callApi(db, 'api_portalCode', ['DEV-O'], NOW), { ok: true, code: 'KON123', kind: 'team' }, 'an officer: the team\'s code');
  assert.deepEqual(await callApi(db, 'api_portalCode', ['DEV-L'], NOW), { ok: true, code: 'LEAD1', kind: 'access' }, 'a leader: their own code, by name');
  assert.deepEqual(await callApi(db, 'api_portalCode', ['DEV-N'], NOW), { ok: false, error: 'NO_CODE' }, 'a leader whose name is on no code');
  assert.deepEqual(await callApi(db, 'api_portalCode', ['DEV-T'], NOW), { ok: false, error: 'NO_TEAM_CODE' }, 'a team with no code');
  assert.equal((await callApi(db, 'api_portalCode', ['nope'], NOW)).ok, false, 'an unregistered device');
  // Two codes carrying the same name: neither is handed out.
  db._dump('access_codes').push({ code: 'LEAD2', name: 'ASHA JUMA', role: 'GMO', teams: null, tabs: [] });
  assert.deepEqual(await callApi(db, 'api_portalCode', ['DEV-L'], NOW), { ok: false, error: 'AMBIGUOUS_NAME' });
});

/* =========================================================================================
   WHERE THE OFFICER IS -- api_callBeat. "A field officer has run with 567k today ... no any
   field officer appearing there in 300+ company handsets" / "Not using lock app but callapp".
   One UPDATE of the row holding this device id: no reads, nothing added to sync or boot. */
const FIX = { lat: -6.7924, lng: 39.2083, locAcc: 22, locAt: NOW - 120000 };

test('api_callBeat stores the officer\'s own fix on their own row, with the fix\'s own time', async () => {
  const db = await registeredDb();
  const r = await callApi(db, 'api_callBeat', ['d1', FIX], NOW);
  assert.deepEqual(r, { ok: true, stored: true });
  const me = db._dump('call_users').find(u => u.device_id === 'd1');
  assert.equal(me.last_lat, -6.7924); assert.equal(me.last_lng, 39.2083); assert.equal(me.last_loc_acc, 22);
  assert.equal(Date.parse(me.last_loc_at), NOW - 120000, 'when the fix was taken, not when it arrived');
  const other = db._dump('call_users').find(u => u.device_id === 'd2');
  assert.equal(other.last_lat, undefined, 'nobody else\'s row is touched');
});

test('api_callBeat drops what is not a position, and refuses a handset nobody registered or switched off', async () => {
  const db = await registeredDb();
  for (const bad of [{ lat: -6.79 }, { lat: 0, lng: 0 }, { lat: 91, lng: 200 }, { lat: 'x', lng: 'y' }, null]) {
    assert.deepEqual(await callApi(db, 'api_callBeat', ['d1', bad], NOW), { ok: true, stored: false });
  }
  assert.equal(db._dump('call_users').find(u => u.device_id === 'd1').last_lat, undefined);
  assert.deepEqual(await callApi(db, 'api_callBeat', ['nobody', FIX], NOW), { ok: false, error: 'DEVICE_NOT_REGISTERED' });
  assert.deepEqual(await callApi(db, 'api_callBeat', ['', FIX], NOW), { ok: false, error: 'DEVICE_NOT_REGISTERED' });
  assert.deepEqual(await callApi(db, 'api_callBeat', [], NOW), { ok: false, error: 'DEVICE_NOT_REGISTERED' });
  db._dump('call_users').find(u => u.device_id === 'd1').active = false;           // the admin switched this officer off
  assert.deepEqual(await callApi(db, 'api_callBeat', ['d1', FIX], NOW), { ok: false, error: 'DEVICE_NOT_REGISTERED' },
    'a switched-off account does not report, and is told so');
  assert.equal(db._dump('call_users').find(u => u.device_id === 'd1').last_lat, undefined);
});

test('api_callBeat before the migration: accepted and dropped, said plainly, never an error', async () => {
  const t = makeTables();
  const db = fakeDb(t, { missingColumns: { call_users: ['last_lat', 'last_lng', 'last_loc_acc', 'last_loc_at'] } });
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  assert.deepEqual(await callApi(db, 'api_callBeat', ['d1', FIX], NOW), { ok: true, stored: false, pending: 'MIGRATION' });
});

test('boot carries the location switch on the settings read it already makes: on unless the admin says OFF', async () => {
  let db = await registeredDb();
  assert.equal((await callApi(db, 'api_callBoot', ['d1'], NOW)).locReport, true);
  const t = makeTables(); t.settings.push({ key: 'CALL_LOCATION', value: 'off' });
  db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  assert.equal((await callApi(db, 'api_callBoot', ['d1'], NOW)).locReport, false);
});


/* =========================================================================================
   REC ON THE WEEKEND, UNDER THE ONE RULE (recovery_standing, RUN-ME-032 -- the book as it really is).
     "On Sat, and sunday.. the rec% and amounts on app is the same as rec leo yet it should be of
      week and of leo today's."
   With the standing function installed the shared dashboard read ONE standing, as of today, and
   gave it to BOTH figures: Rec (which on a weekend is the whole week) and Rec leo (the newest day).
   So on Saturday and Sunday they were the same number, and the percentage divided one day's money
   by the whole week's uncollected. The tests above ran without the function, in the pairing path,
   which was already right -- which is how this stayed hidden. */
const standingDb_ = t => fakeDb(t, { rpc: { recovery_standing: SNAPSHOT_TOTALS_RPC.recovery_standing } });

test('weekend with the standing rule: Rec is the WEEK, Rec leo is the newest day, and they differ', async () => {
  const { _clearSummaryCache, _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearSummaryCache(); _clearWidgetCache();
  const t = makeTables();
  t.defaulter_snapshots.push(                                  // THU: 300 -> 250 = 50; FRI (fixture): 500 -> 350 = 150
    { ref: '556', team: 'KONGOWE', arrears: 300, snapshot_type: 'initial', weekday: 'THU', snapshot_date: '2026-07-23', upload_batch: 'ti', created_at: '2026-07-23T04:00:00Z' },
    { ref: '556', team: 'KONGOWE', arrears: 250, snapshot_type: 'current', weekday: 'THU', snapshot_date: '2026-07-23', upload_batch: 'tc', created_at: '2026-07-23T04:00:00Z' },
  );
  const db = standingDb_(t);
  await callApi(db, 'api_callRegister', ['dST', 'JUMA ISSA', '', '', '0712999770', 'KON123', 'ST025/2026'], NOW);
  const sat = Date.parse('2026-07-25T09:00:00Z');
  const d = await callApi(db, 'api_callDailySummary', ['dST'], sat);
  assert.equal(d.period, 'week');
  assert.equal(d.recovery.basis, 'week');
  assert.equal(d.recovery.num, 200, 'Rec is the week: THU 50 + FRI 150, not one day\'s standing');
  assert.equal(d.recToday.num, 150, 'Rec leo is the newest day alone');
  assert.notEqual(d.recovery.num, d.recToday.num, 'the two are never the same figure on a weekend');
  assert.equal(d.recToday.day, 'FRI', 'and it names its day, so the phone does not print a bare "Rec"');
  assert.equal(d.recToday.isToday, false);
  assert.ok(d.recovery.den > 0 && Math.abs(d.recovery.pct - 200 / d.recovery.den) < 1e-9,
    'the percentage is the WEEK\'s money over the week\'s uncollected (den ' + d.recovery.den + ', pct ' + d.recovery.pct + ')');

  // Sunday: no deck of its own either, the week is the same week.
  _clearSummaryCache(); _clearWidgetCache();
  const dbSun = standingDb_(t);
  await callApi(dbSun, 'api_callRegister', ['dST2', 'JUMA ISSA', '', '', '0712999771', 'KON123', 'ST026/2026'], NOW);
  const sun = await callApi(dbSun, 'api_callDailySummary', ['dST2'], Date.parse('2026-07-26T09:00:00Z'));
  assert.equal(sun.recovery.num, 200);
  assert.equal(sun.recToday.num, 150);
});

test('weekend with the standing rule and a Saturday deck: the week includes Saturday, Rec leo is Saturday alone', async () => {
  const { _clearSummaryCache, _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearSummaryCache(); _clearWidgetCache();
  const t = makeTables();
  const SATDAY = '2026-07-25';
  t.defaulter_snapshots.push(
    { ref: '557', team: 'KONGOWE', arrears: 900, snapshot_type: 'initial', weekday: 'SAT', snapshot_date: SATDAY, upload_batch: 'si', created_at: SATDAY + 'T04:00:00Z' },
    { ref: '557', team: 'KONGOWE', arrears: 600, snapshot_type: 'current', weekday: 'SAT', snapshot_date: SATDAY, upload_batch: 'sc', created_at: SATDAY + 'T04:00:00Z' },
  );
  const db = standingDb_(t);
  await callApi(db, 'api_callRegister', ['dST3', 'JUMA ISSA', '', '', '0712999772', 'KON123', 'ST027/2026'], NOW);
  const d = await callApi(db, 'api_callDailySummary', ['dST3'], Date.parse(SATDAY + 'T09:00:00Z'));
  assert.equal(d.recovery.num, 450, 'FRI 150 + SAT 300');
  assert.equal(d.recToday.num, 300, 'Saturday alone');
  assert.equal(d.recToday.day, 'SAT');
  assert.equal(d.recToday.isToday, true);
});

/* THE PHONE'S OWN EXP.DEF LIST AND ITS TOP-BAR % SHARE expdfCore/buildRows_ WITH THE PORTAL --
   "lets give all the expected defaulters to sunday for full week recoveries" (the owner,
   handbook Part 60) removed the Sunday-onto-Monday fold there, and api_callList('expdf') /
   api_callDailySummary's own expdf figure call straight into that same shared function
   (expdfMine, api/_lib/expdf.js) -- not a second copy. Checked directly here, through the
   phone's own two entry points, rather than only through the portal's: a customer disbursed
   Thursday has their own Day 2 genuinely on Sunday now, and the phone sees it on the real
   Sunday and nowhere else. */
test('the phone\'s own Exp.Def list and daily-summary % see a customer\'s Sunday cycle day, not Monday\'s', async () => {
  const { _clearSummaryCache, _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearSummaryCache(); _clearWidgetCache();
  const t = makeTables();
  t.teams[0] = { ...t.teams[0], gmo: 'GMO G' };
  t.settings.push({ key: 'ASSIGN_ACTIVE', value: 'BIKE,MANAGER,GMO' }, { key: 'ASSIGN_BUCKET_DAYS', value: '2' });
  // Disbursed Thursday 2026-07-23 -> Day 1 Thursday, Day 2 three days later -> Sunday 2026-07-26,
  // not Monday. Filed on that Sunday, days_elapsed 5 -> bucket 3 -> GMO (the role this book rotates it to).
  t.defaulter_snapshots.push(
    { ref: 'SUN1', full_name: 'C SUN1', contact: '0714000900', team: 'KONGOWE', arrears: 500, status: 'Defaulter', ds: '2/6', dc: 2,
      days_elapsed: 5, disb_date: '2026-07-23', snapshot_type: 'initial', weekday: 'SUN', snapshot_date: '2026-07-26', upload_batch: 'bi', created_at: '2026-07-26T04:00:00Z' },
    { ref: 'SUN1', full_name: 'C SUN1', contact: '0714000900', team: 'KONGOWE', arrears: 200, status: 'Defaulter', ds: '2/6', dc: 2,
      days_elapsed: 5, disb_date: '2026-07-23', snapshot_type: 'current', weekday: 'SUN', snapshot_date: '2026-07-26', upload_batch: 'bc', created_at: '2026-07-26T18:00:00Z' });
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['dSUN', 'GMO G', '', '', '0712999900', 'KON123', 'ST028/2026'], NOW);
  const sun = Date.parse('2026-07-26T09:00:00Z');

  const list = await callApi(db, 'api_callList', ['dSUN', 'expdf'], sun);
  assert.equal(list.ok, true);
  assert.deepEqual(list.rows.map(r => r.ref), ['SUN1'], 'on the real Sunday, the customer whose own Day 2 is Sunday is on the phone\'s list');
  assert.equal(list.rows[0].recovered, 300); assert.equal(list.rows[0].initial, 500);

  const summarySun = await callApi(db, 'api_callDailySummary', ['dSUN'], sun);
  assert.equal(summarySun.expdf.customers, 1); assert.equal(summarySun.expdf.num, 300); assert.equal(summarySun.expdf.den, 500);

  // The following Monday: the same deck is still the latest filed (nothing newer), but this
  // customer's two days are Thursday and Sunday, never Monday -- so they are correctly absent,
  // the same as any other off-cycle day, not a second visit silently borrowed from the fold
  // this fix removed.
  _clearSummaryCache(); _clearWidgetCache();
  const mon = Date.parse('2026-07-27T09:00:00Z');
  const listMon = await callApi(db, 'api_callList', ['dSUN', 'expdf'], mon);
  assert.deepEqual(listMon.rows, [], 'Monday is not this customer\'s cycle day, on the phone either');
  const summaryMon = await callApi(db, 'api_callDailySummary', ['dSUN'], mon);
  assert.equal(summaryMon.expdf.customers, 0); assert.equal(summaryMon.expdf.num, 0);
});

/* "they dessapear from the expected defaulters report, yet they should stay there as of
   recovery" (the owner, 13 Nov 2026) is answered in buildRows_ (api/_lib/expdf.js) for the
   REPORT family. "So even in call app if they clear they go down with status cleared" (the
   owner, same day) extends it to the phone's own worklist: expdfMine no longer excludes a
   CLEARED row, and both of the phone's own entry points below call straight into expdfMine,
   never into buildRows_/expdfCore directly, so this is the one place that has to hold. Checked
   here through the real call dispatch, not only through the portal's own expdfLeader/Report. */
test('a customer who pays in full sinks to the bottom of the phone\'s own Exp.Def list, status CLEARED, team scope included', async () => {
  const { _clearSummaryCache, _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearSummaryCache(); _clearWidgetCache();
  const t = makeTables();
  t.teams[0] = { ...t.teams[0], bike: 'BIKE BEE' };
  t.settings.push({ key: 'ASSIGN_ACTIVE', value: 'BIKE,MANAGER,GMO' }, { key: 'ASSIGN_BUCKET_DAYS', value: '2' });
  // makeTables() already seeds its own '555' on KONGOWE for this exact day -- cleared so this
  // fixture is just the two customers the test is actually about.
  t.defaulter_snapshots = t.defaulter_snapshots.filter(r => r.ref !== '555');
  // Both disbursed today, a Friday, same bucket (days_elapsed 1 -> BIKE) -- the one still
  // owing 500 and the one who paid in full. The list's own sort (arrears descending) has to
  // put the real defaulter first and the cleared one last on its own, with no extra code.
  // Both share ONE upload_batch per type, same as a real upload: the winning batch is decided
  // per team, so two refs of the same team/day with DIFFERENT batch ids would make one of them
  // lose to the other rather than both surviving together.
  t.defaulter_snapshots.push(
    { ref: 'ACT1', full_name: 'C ACT1', contact: '0714000700', team: 'KONGOWE', arrears: 500, status: 'Defaulter', ds: '1/6', dc: 1,
      days_elapsed: 1, disb_date: '2026-07-24', snapshot_type: 'initial', weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'bi', created_at: '2026-07-24T04:00:00Z' },
    { ref: 'ACT1', full_name: 'C ACT1', contact: '0714000700', team: 'KONGOWE', arrears: 500, status: 'Defaulter', ds: '1/6', dc: 1,
      days_elapsed: 1, disb_date: '2026-07-24', snapshot_type: 'current', weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'bc', created_at: '2026-07-24T08:00:00Z' },
    { ref: 'PAID1', full_name: 'C PAID1', contact: '0714000800', team: 'KONGOWE', arrears: 800, status: 'Defaulter', ds: '2/6', dc: 2,
      days_elapsed: 1, disb_date: '2026-07-24', snapshot_type: 'initial', weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'bi', created_at: '2026-07-24T04:00:00Z' },
    { ref: 'PAID1', full_name: 'C PAID1', contact: '0714000800', team: 'KONGOWE', arrears: 0, status: 'PAID', ds: '2/6', dc: 2,
      days_elapsed: 1, disb_date: '2026-07-24', snapshot_type: 'current', weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'bc', created_at: '2026-07-24T08:00:00Z' });
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['dBEE', 'BIKE BEE', '', '', '0712999811', 'KON123', 'ST029/2026'], NOW);

  const mine = await callApi(db, 'api_callList', ['dBEE', 'expdf'], NOW);
  assert.equal(mine.ok, true);
  assert.deepEqual(mine.rows.map(r => r.ref), ['ACT1', 'PAID1'],
    'the real defaulter first, the cleared one sunk to the bottom -- the list\'s own arrears-descending sort, no new code');
  const paid = mine.rows.find(r => r.ref === 'PAID1');
  assert.equal(paid.custStatus, 'CLEARED', 'status says the account is settled, not a guess about why it is gone');
  assert.equal(paid.amt, 0); assert.equal(paid.recovered, 800); assert.equal(paid.initial, 800);

  // Not a narrowing that only applies to a leader's own view -- the team-wide scope agrees too.
  const team = await callApi(db, 'api_callList', ['dBEE', 'expdf', 'team'], NOW);
  assert.deepEqual(team.rows.map(r => r.ref), ['ACT1', 'PAID1']);

  const summary = await callApi(db, 'api_callDailySummary', ['dBEE'], NOW);
  assert.equal(summary.expdf.customers, 2, 'the daily-summary % strip now counts the settled account too, same as the list');
  assert.equal(summary.expdf.num, 800, 'ACT1 has recovered nothing yet; PAID1\'s full 800 is the whole figure');
  assert.equal(summary.expdf.den, 1300, '500 (ACT1) + 800 (PAID1), the same baseline the list itself carries');
});

/* A REAL BUG, caught by an independent review before this merged: CLEARED was being assigned to
   ANY row whose status text did not literally contain Chronic/Expired/Defaulter -- including a
   BLANK status, which is not evidence of payment (settled.js's own rule, written after a real
   customer sat on an officer's phone as a defaulter owing one shilling while the expected book
   had her overpaid: a stale or missing status is unknown, never "paid"). A customer who paid
   PART of their arrears, with no status on their current row at all -- the exact shape of this
   suite's own '555' fixture row, which the test above has to filter out for that reason -- was
   coming back CLEARED, rendered green, and sorted ABOVE a genuine lower-arrears defaulter by
   the list's own arrears-descending sort: not sunk to the bottom, promoted to the top, with a
   chip telling the officer the account is clear while its own arrears column said otherwise. */
test('a blank status is not evidence of payment -- only isSettled(arrears) earns CLEARED', async () => {
  const { _clearSummaryCache, _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearSummaryCache(); _clearWidgetCache();
  const t = makeTables();
  t.teams[0] = { ...t.teams[0], bike: 'BIKE BEE' };
  t.settings.push({ key: 'ASSIGN_ACTIVE', value: 'BIKE,MANAGER,GMO' }, { key: 'ASSIGN_BUCKET_DAYS', value: '2' });
  t.defaulter_snapshots = t.defaulter_snapshots.filter(r => r.ref !== '555');
  t.defaulter_snapshots.push(
    // LOW1: a genuine, still-owing defaulter, arrears 200 -- the lower of the two.
    { ref: 'LOW1', full_name: 'C LOW1', contact: '0714000900', team: 'KONGOWE', arrears: 200, status: 'Defaulter',
      days_elapsed: 1, disb_date: '2026-07-24', snapshot_type: 'initial', weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'bi', created_at: '2026-07-24T04:00:00Z' },
    { ref: 'LOW1', full_name: 'C LOW1', contact: '0714000900', team: 'KONGOWE', arrears: 200, status: 'Defaulter',
      days_elapsed: 1, disb_date: '2026-07-24', snapshot_type: 'current', weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'bc', created_at: '2026-07-24T08:00:00Z' },
    // PART1: paid PART of their arrears (900 -> 700, nowhere near settled), current row carries
    // no status at all -- the '555' shape. Higher arrears than LOW1, so a mislabelled CLEARED
    // sorting by raw arrears would put it first, ahead of the real defaulter.
    { ref: 'PART1', full_name: 'C PART1', contact: '0714000901', team: 'KONGOWE', arrears: 900, status: 'Defaulter',
      days_elapsed: 1, disb_date: '2026-07-24', snapshot_type: 'initial', weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'bi', created_at: '2026-07-24T04:00:00Z' },
    { ref: 'PART1', full_name: 'C PART1', contact: '0714000901', team: 'KONGOWE', arrears: 700,
      days_elapsed: 1, disb_date: '2026-07-24', snapshot_type: 'current', weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'bc', created_at: '2026-07-24T08:00:00Z' });
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['dBEE', 'BIKE BEE', '', '', '0712999811', 'KON123', 'ST029/2026'], NOW);

  const mine = await callApi(db, 'api_callList', ['dBEE', 'expdf'], NOW);
  assert.equal(mine.ok, true);
  const part1 = mine.rows.find(r => r.ref === 'PART1');
  assert.ok(part1, 'still on the list -- 700 owed is not settled, and not silently dropped either');
  assert.notEqual(part1.custStatus, 'CLEARED', 'a blank status is not evidence of payment');
  assert.equal(part1.custStatus, 'DEFAULTER', 'no status of its own and not settled -- the same fallback statusWithPaid uses elsewhere');
  assert.equal(part1.amt, 700, 'the real arrears, not a figure invented by the mislabel');
  assert.deepEqual(mine.rows.map(r => r.ref), ['PART1', 'LOW1'], 'sorted by their real arrears, same as always -- nothing about the sort itself was ever broken');
});

/* A CUSTOMER WHO LEFT THE FILES ON AN EARLIER DAY IS NOT ON TODAY'S PHONE LIST -- "How comes staff are seeing expected
   defaultes with cleared like 62561111341 who are not even in the initial file of today" ... "not just dropping but
   analyzing how that robust problem happens", the owner, 23 Nov 2026 (handbook Part 136). From 13 to 23 Nov the phone's
   list carried an "all-time ghost" for every customer the team had ever had on a file whom the latest file did not name:
   CLEARED, with the last arrears anybody knew still shown as owed, nothing recovered, counted in the strip. LEFT1 below is
   that customer (its last row ten days old, on no file of today). It is not on the list and not in the strip, with or
   without the database function the ghost used to ask (db/RUN-ME-055) -- and the phone no longer asks it: one read fewer
   on /api/call for every list. */
test('a customer who left the files on an earlier day is not on the phone\'s Exp.Def list or in its strip, and the phone does not ask the all-time lookup', async () => {
  const { _clearSummaryCache, _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearSummaryCache(); _clearWidgetCache();
  const t = makeTables();
  t.teams[0] = { ...t.teams[0], bike: 'BIKE BEE', gmo: 'BIKE BEE' };
  t.settings.push({ key: 'ASSIGN_ACTIVE', value: 'BIKE,MANAGER,GMO' }, { key: 'ASSIGN_CHRONIC', value: 'GMO,MANAGER,BIKE' },
    { key: 'ASSIGN_BUCKET_DAYS', value: '2' });
  t.defaulter_snapshots = t.defaulter_snapshots.filter(r => r.ref !== '555');
  t.defaulter_snapshots.push(
    { ref: 'ACT2', full_name: 'C ACT2', contact: '0714000902', team: 'KONGOWE', arrears: 300, status: 'Defaulter',
      days_elapsed: 1, disb_date: '2026-07-24', snapshot_type: 'initial', weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'bi', created_at: '2026-07-24T04:00:00Z' },
    { ref: 'ACT2', full_name: 'C ACT2', contact: '0714000902', team: 'KONGOWE', arrears: 300, status: 'Defaulter',
      days_elapsed: 1, disb_date: '2026-07-24', snapshot_type: 'current', weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'bc', created_at: '2026-07-24T08:00:00Z' },
    // LEFT1's last real sighting: ten days before NOW, Chronic, 15,500 still owed -- nothing since, of either type.
    { ref: 'LEFT1', full_name: 'C LEFT1', contact: '0714000903', team: 'KONGOWE', arrears: 15500, status: 'Chronic',
      days_elapsed: 1, disb_date: '2026-07-14', snapshot_type: 'current', weekday: 'TUE', snapshot_date: '2026-07-14', upload_batch: 'bold', created_at: '2026-07-14T08:00:00Z' });
  let asked = 0;
  const rpc = { ...DEFAULTER_GHOST_ROWS_RPC, defaulter_ghost_rows: (store, a) => { asked++; return DEFAULTER_GHOST_ROWS_RPC.defaulter_ghost_rows(store, a); } };
  for (const [name, db] of [['a book without the function', fakeDb(t)], ['a book with it', fakeDb(t, { rpc })]]) {
    _clearSummaryCache(); _clearWidgetCache();
    await callApi(db, 'api_callRegister', ['dBEE', 'BIKE BEE', '', '', '0712999811', 'KON123', 'ST029/2026'], NOW);
    const list = await callApi(db, 'api_callList', ['dBEE', 'expdf'], NOW);
    assert.equal(list.ok, true);
    assert.deepEqual(list.rows.map(r => r.ref), ['ACT2'], name + ': the customer of today\'s files, and nobody who left ten days ago');
    assert.deepEqual([list.expdf.totals.customers, list.expdf.totals.initial, list.expdf.totals.arrears], [1, 300, 300], name + ': no 15,500 "owed" in the totals');
    const summary = await callApi(db, 'api_callDailySummary', ['dBEE'], NOW);
    assert.equal(summary.expdf.customers, 1, name + ': nor in the strip');
    assert.equal(summary.expdf.den, 300);
  }
  assert.equal(asked, 0, 'the all-time lookup is not asked by the phone');
});

/* A CUSTOMER THE DAY'S CURRENT DECK NO LONGER NAMES STAYS ON THE PHONE'S LIST, AS RECOVERED --
   "how comes tou said 'should disappear.' yet we are fighting allover to say cleared people
   shouldnt dissapear for verifications", the owner, 16 Nov 2026 (handbook Part 87). The phone's
   own Exp.Def list and its EXP.DEF % strip are the SACRED path (/api/call): the rule is read off
   the two decks expdfCore already read, so it costs the phone nothing -- proved below by counting
   the reads with and without such customers. Two customers here: GONE2, on this morning's initial
   deck and on no current row today (an older chronic row from ten days ago exists, and would put
   them in the GMO's book if it governed); NOCUR2, on this morning's deck and on no current file
   at all. Both are BIKE BEE's by their MORNING row (one day in default). */
function clearedPhoneDb_(currentDate, { withLeavers = true } = {}) {
  const t = makeTables();
  t.teams[0] = { ...t.teams[0], bike: 'BIKE BEE', manager: 'BOSS', gmo: 'GMO GEE' };
  t.settings.push({ key: 'ASSIGN_ACTIVE', value: 'BIKE,MANAGER,GMO' }, { key: 'ASSIGN_CHRONIC', value: 'GMO,MANAGER,BIKE' },
    { key: 'ASSIGN_BUCKET_DAYS', value: '2' });
  t.defaulter_snapshots = t.defaulter_snapshots.filter(r => r.ref !== '555');
  const R = (ref, arrears, type, over = {}) => ({ ref, full_name: 'C ' + ref, contact: '0714000' + ref, team: 'KONGOWE', arrears,
    status: 'Defaulter', ds: '2/6', dc: 2, days_elapsed: 1, disb_date: '2026-07-24', snapshot_type: type, weekday: 'FRI',
    snapshot_date: type === 'initial' ? '2026-07-24' : currentDate, upload_batch: type === 'initial' ? 'bi' : 'bc',
    created_at: (type === 'initial' ? '2026-07-24T04:00:00Z' : currentDate + 'T08:00:00Z'), ...over });
  t.defaulter_snapshots.push(R('ACT3', 300, 'initial'), R('ACT3', 300, 'current'));
  // NEW2: on the EVENING deck only -- it entered default after the morning deck was filed (handbook Part 88).
  t.defaulter_snapshots.push(R('NEW2', 900, 'current'));
  if (withLeavers) t.defaulter_snapshots.push(
    R('GONE2', 1200, 'initial'),
    { ref: 'GONE2', full_name: 'C GONE2', contact: '0714000GONE2', team: 'KONGOWE', arrears: 1500, status: 'Chronic', days_elapsed: 40,
      disb_date: '2026-07-24', chronic_date: '2026-06-01', snapshot_type: 'current', weekday: 'TUE', snapshot_date: '2026-07-14',
      upload_batch: 'bold', created_at: '2026-07-14T08:00:00Z' },
    R('NOCUR2', 800, 'initial'));
  return fakeDb(t, { rpc: DEFAULTER_GHOST_ROWS_RPC });
}
test('a customer the day\'s current deck no longer names stays on the phone\'s Exp.Def list, CLEARED, the morning\'s arrears recovered -- and in the strip\'s percentage', async () => {
  const { _clearSummaryCache, _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearSummaryCache(); _clearWidgetCache();
  const db = clearedPhoneDb_('2026-07-24');
  await callApi(db, 'api_callRegister', ['dBEE', 'BIKE BEE', '', '', '0712999811', 'KON123', 'ST029/2026'], NOW);

  const mine = await callApi(db, 'api_callList', ['dBEE', 'expdf'], NOW);
  assert.equal(mine.ok, true);
  assert.deepEqual(mine.rows.map(r => r.ref), ['ACT3', 'GONE2', 'NOCUR2'],
    'the customer still owing first; the two who left the current deck sunk below, by the sort the list always had -- and placed by their MORNING row: BIKE BEE, not the GMO an older chronic row says');
  for (const ref of ['GONE2', 'NOCUR2']) {
    const r = mine.rows.find(x => x.ref === ref);
    assert.equal(r.custStatus, 'CLEARED', ref); assert.equal(r.amt, 0, ref + ': nothing owed');
    assert.equal(r.recovered, r.initial, ref + ': the whole of the morning\'s arrears recovered');
    assert.ok(r.name && r.contact, ref + ': a name and a number to verify them with');
    assert.equal(r.fuStatus, 'D1', ref + ': the cycle label the rotation gives them off the morning row');
  }
  assert.equal(mine.rows.find(r => r.ref === 'GONE2').initial, 1200); assert.equal(mine.rows.find(r => r.ref === 'NOCUR2').initial, 800);
  assert.deepEqual([mine.expdf.totals.customers, mine.expdf.totals.initial, mine.expdf.totals.recovered, mine.expdf.totals.arrears], [3, 2300, 2000, 300]);
  // "Should the report and the phone also leave out customers who fall into default after the morning file ... all count the same people?" --
  // "YES", the owner, 16 Nov 2026 (Part 88): NEW2 is on the evening deck only, so it is not on the day's list, and the strip says how many it left out.
  assert.ok(!mine.rows.some(r => r.ref === 'NEW2'), 'a customer who entered default after the morning deck is not on today\'s list: they join tomorrow\'s');
  assert.deepEqual(mine.expdf.diag.enteredAfter, { customers: 1, arrears: 900 }, 'and the answer says how many were left out, so a shorter list is explained');
  const team = await callApi(db, 'api_callList', ['dBEE', 'expdf', 'team'], NOW);
  assert.deepEqual(team.rows.map(r => r.ref), ['ACT3', 'GONE2', 'NOCUR2'], 'the team-wide scope agrees');

  const summary = await callApi(db, 'api_callDailySummary', ['dBEE'], NOW);
  assert.equal(summary.expdf.customers, 3);
  assert.equal(summary.expdf.num, 2000, 'GONE2\'s 1,200 and NOCUR2\'s 800: the strip counts what was recovered, as the dashboard\'s card does');
  assert.equal(summary.expdf.den, 2300, '300 + 1,200 + 800 owed at the start of the day');
  // Part 140: both of the day's files are in, so the day is measured and the bar prints its percentage.
  assert.equal(mine.expdf.diag.stage, 'pair'); assert.equal(summary.expdf.stage, 'pair');
  assert.ok(Math.abs(summary.expdf.pct - 2000 / 2300) < 1e-9, 'the bar\'s Exp.Def % is recovered over owed: ' + summary.expdf.pct);
});

test('before the day\'s later file is in, the phone lists THIS MORNING\'s file: its customers owing the morning\'s arrears, nobody marked paid, nobody from last week\'s file', async () => {
  const { _clearSummaryCache, _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearSummaryCache(); _clearWidgetCache();
  // This Friday's initial file with a current file dated LAST Friday: the day's later file has not been uploaded yet. The list used to
  // be built from last Friday's file (found by weekday); it is this morning's file now (found by date). Handbook Part 136.
  const db = clearedPhoneDb_('2026-07-17');
  await callApi(db, 'api_callRegister', ['dBEE', 'BIKE BEE', '', '', '0712999811', 'KON123', 'ST029/2026'], NOW);
  const mine = await callApi(db, 'api_callList', ['dBEE', 'expdf'], NOW);
  assert.deepEqual(mine.rows.map(r => [r.ref, r.custStatus, r.amt, r.initial, r.recovered]),
    [['GONE2', 'DEFAULTER', 1200, 1200, 0], ['NOCUR2', 'DEFAULTER', 800, 800, 0], ['ACT3', 'DEFAULTER', 300, 300, 0]],
    'the three customers of this morning\'s file, owing what it says; nobody is invented as recovered, and a customer new on it is ON the list');
  assert.ok(!mine.rows.some(r => r.ref === 'NEW2'), 'a customer who is only on last Friday\'s file is not on today\'s list');
  assert.equal(mine.expdf.diag.paired, false); assert.equal(mine.expdf.diag.enteredAfter, null);
  assert.equal(mine.expdf.date, '2026-07-24', 'the list is dated today: the strip says Leo, not last week\'s date');
  assert.equal(mine.expdf.hasBaseline, true);
  const summary = await callApi(db, 'api_callDailySummary', ['dBEE'], NOW);
  assert.equal(summary.expdf.num, 0, 'nothing recovered yet: nothing has been compared');
  assert.equal(summary.expdf.den, 2300, 'against the morning\'s 300 + 1,200 + 800');
  /* Part 140: the later file comes in at about 20:00 (the owner's RUN-ME-087 answer), so this is how a day reads through the whole
     working day. The answer NAMES the stage, so the page can say the later file is not in; and the bar's Exp.Def % is null (a dash),
     because a day that has not been compared is not measured -- a nought read as "nobody recovered anything" on every handset. */
  assert.equal(mine.expdf.diag.stage, 'morning', 'the list says which of the day\'s files are in');
  assert.equal(summary.expdf.stage, 'morning');
  assert.equal(summary.expdf.pct, null, 'not measured yet is a dash on the bar, never 0%');
});

test('closing the customers who left the current deck costs the phone\'s Exp.Def list no extra read', async () => {
  const { _clearSummaryCache, _clearWidgetCache } = await import('../api/_lib/call-core.js');
  const countFor = async withLeavers => {
    _clearSummaryCache(); _clearWidgetCache();
    const base = clearedPhoneDb_('2026-07-24', { withLeavers });
    await callApi(base, 'api_callRegister', ['dBEE', 'BIKE BEE', '', '', '0712999811', 'KON123', 'ST029/2026'], NOW);
    let reads = 0;
    const counting = { from(n) { reads++; return base.from(n); }, rpc(n, a) { reads++; return base.rpc(n, a); }, _dump: n => base._dump(n) };
    const out = await callApi(counting, 'api_callList', ['dBEE', 'expdf'], NOW);
    assert.equal(out.ok, true);
    return { reads, rows: out.rows.length };
  };
  const without = await countFor(false), withL = await countFor(true);
  assert.equal(without.rows, 1); assert.equal(withL.rows, 3, 'two more customers on the list ...');
  assert.equal(withL.reads, without.reads, '... and not one more read of the database: the rule is arithmetic over the two decks the list already reads');
});

test('weekday with the standing rule is untouched: Rec IS today, one figure, agreeing with Rec leo', async () => {
  const { _clearSummaryCache, _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearSummaryCache(); _clearWidgetCache();
  const db = standingDb_(makeTables());
  await callApi(db, 'api_callRegister', ['dST4', 'JUMA ISSA', '', '', '0712999773', 'KON123', 'ST030/2026'], NOW);
  const d = await callApi(db, 'api_callDailySummary', ['dST4'], NOW);
  assert.equal(d.period, 'day');
  assert.equal(d.recovery.num, 150);
  assert.equal(d.recToday.num, 150);
  assert.equal(d.recToday.isToday, true);
});

/* =========================================================================================
   WHERE THE CUSTOMER IS -- the Location and Map buttons on the customer card.
   "An officer can pinpoint coordinates of the customer during visitation. And pressing map
   later will open maps app in phone or browser to direct us towards that customer."
   api_callCustPin writes customer_locations; the point comes back with the card's history. */
const DOOR = { ref: '111', team: 'KONGOWE', name: 'AMINA H', lat: -6.79240, lng: 39.20830, acc: 12 };

test('Location: an officer pins the customer at the door; the point is on file with who and when', async () => {
  const db = await registeredDb();
  const r = await callApi(db, 'api_callCustPin', ['d1', DOOR], NOW);
  assert.equal(r.ok, true); assert.equal(r.stored, true); assert.equal(r.replaced, false);
  assert.equal(r.loc.lat, -6.7924); assert.equal(r.loc.by, 'JUMA ISSA'); assert.equal(r.loc.acc, 12);
  const row = db._dump('customer_locations').find(x => x.ref === '111');
  assert.equal(row.lat, -6.7924); assert.equal(row.lng, 39.2083); assert.equal(row.acc, 12);
  assert.equal(row.saved_by, 'JUMA ISSA'); assert.equal(row.team, 'KONGOWE'); assert.equal(row.full_name, 'AMINA H');
  assert.equal(Date.parse(row.saved_at), NOW);
});

test('Map: the pinned point comes back with the customer\'s history -- and nothing is claimed when there is none', async () => {
  const db = await registeredDb();
  let c = await callApi(db, 'api_callComments', ['d1', '111'], NOW);
  assert.equal(c.ok, true); assert.equal(c.loc, null); assert.equal(c.locReady, true, 'no point yet is not "feature off"');
  await callApi(db, 'api_callCustPin', ['d1', DOOR], NOW);
  c = await callApi(db, 'api_callComments', ['d1', '111'], NOW);
  assert.deepEqual({ lat: c.loc.lat, lng: c.loc.lng, acc: c.loc.acc, by: c.loc.by }, { lat: -6.7924, lng: 39.2083, acc: 12, by: 'JUMA ISSA' });
  assert.match(c.loc.at, /^2026-07-24 \d\d:\d\d$/, 'stamped on the EAT clock, like the history beside it');
  c = await callApi(db, 'api_callComments', ['d1', '222'], NOW);
  assert.equal(c.loc, null, 'another customer has no point');
});

test('Location: a point already on file is never replaced from somewhere else without the officer saying yes', async () => {
  const db = await registeredDb();
  await callApi(db, 'api_callCustPin', ['d1', DOOR], NOW);
  // 400 m away (about 0.0036 degrees of latitude): the page is told, nothing is written.
  const far = { ...DOOR, lat: -6.7960, lng: 39.2083 };
  const ask = await callApi(db, 'api_callCustPin', ['d1', far], NOW + 60000);
  assert.equal(ask.stored, false); assert.equal(ask.exists.by, 'JUMA ISSA');
  assert.ok(ask.exists.distM > 300 && ask.exists.distM < 500, 'says how far the old pin is: ' + ask.exists.distM);
  assert.equal(db._dump('customer_locations')[0].lat, -6.7924, 'the old point stands');
  const yes = await callApi(db, 'api_callCustPin', ['d1', { ...far, replace: true }], NOW + 120000);
  assert.equal(yes.stored, true); assert.equal(yes.replaced, true);
  assert.equal(db._dump('customer_locations').length, 1, 'one row per customer, replaced not added');
  assert.equal(db._dump('customer_locations')[0].lat, -6.796);
  // The same door again (a few metres off) just refreshes, no question asked.
  const same = await callApi(db, 'api_callCustPin', ['d1', { ...far, lat: -6.79601 }], NOW + 180000);
  assert.equal(same.stored, true);
});

test('Location: only a real position, only for a team the officer works, only from a registered handset', async () => {
  const db = await registeredDb();
  for (const bad of [{ lat: 0, lng: 0 }, { lat: 91, lng: 10 }, { lat: 'x', lng: 'y' }, { lat: undefined, lng: undefined }]) {
    assert.deepEqual(await callApi(db, 'api_callCustPin', ['d1', { ...DOOR, ...bad }], NOW), { ok: false, error: 'BAD_FIX' });
  }
  assert.deepEqual(await callApi(db, 'api_callCustPin', ['d1', { ...DOOR, ref: '' }], NOW), { ok: false, error: 'NO_REF' });
  // Juma works KONGOWE; ref 333 belongs to MBAGALA. Leaving the team out is no way round it.
  assert.deepEqual(await callApi(db, 'api_callCustPin', ['d1', { ...DOOR, ref: '333', team: 'MBAGALA' }], NOW), { ok: false, error: 'NOT_YOUR_TEAM' });
  assert.deepEqual(await callApi(db, 'api_callCustPin', ['d1', { ...DOOR, ref: '333', team: '' }], NOW), { ok: false, error: 'NOT_YOUR_TEAM' });
  assert.deepEqual(await callApi(db, 'api_callCustPin', ['nobody', DOOR], NOW), { ok: false, error: 'DEVICE_NOT_REGISTERED' });
  assert.deepEqual(await callApi(db, 'api_callCustPin', [], NOW), { ok: false, error: 'DEVICE_NOT_REGISTERED' });
  assert.equal(db._dump('customer_locations').length, 0, 'nothing refused was stored');
  // A leader works the teams on their code: ASHA JUMA (d2) has KONGOWE, so KONGOWE is fine, MBAGALA is not.
  assert.equal((await callApi(db, 'api_callCustPin', ['d2', DOOR], NOW)).stored, true);
  assert.equal((await callApi(db, 'api_callCustPin', ['d2', { ...DOOR, ref: '333', team: 'MBAGALA' }], NOW)).error, 'NOT_YOUR_TEAM');
});

test('Location before the migration: the card opens as before, Location says pending, never an error', async () => {
  const t = makeTables();
  const db = fakeDb(t, { missingTables: ['customer_locations'] });
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  assert.deepEqual(await callApi(db, 'api_callCustPin', ['d1', DOOR], NOW), { ok: true, stored: false, pending: 'MIGRATION' });
  const c = await callApi(db, 'api_callComments', ['d1', '111'], NOW);
  assert.equal(c.ok, true, 'the history still loads'); assert.equal(c.loc, null); assert.equal(c.locReady, false);
  // And it stops asking: the table is known to be absent, so the next card pays nothing for it.
  const asked = [];
  const from = db.from.bind(db); db.from = n => { asked.push(n); return from(n); };
  await callApi(db, 'api_callComments', ['d1', '222'], NOW + 30000);
  assert.ok(!asked.includes('customer_locations'), 'not asked again inside five minutes');
  await callApi(db, 'api_callComments', ['d1', '222'], NOW + 6 * 60000);
  assert.ok(asked.includes('customer_locations'), 'asked again after five, so the migration is noticed without a redeploy');
});

test('the customer\'s point costs sync, boot and every list NOTHING -- it rides only the card\'s own history call', async () => {
  const db = await registeredDb();
  const asked = [];
  const from = db.from.bind(db); db.from = n => { asked.push(n); return from(n); };
  await callApi(db, 'api_callBoot', ['d1'], NOW);
  for (const v of ['today', 'tomorrow', 'defaulters']) await callApi(db, 'api_callList', ['d1', v], NOW);
  await callApi(db, 'api_callSync', ['d1', [{ phone: '0712000001', date: '2026-07-24', ts: 1, duration: 60, outcome: 'CONNECTED' }]], NOW);
  await callApi(db, 'api_callDailySummary', ['d1'], NOW);
  assert.ok(!asked.includes('customer_locations'), 'boot, lists, sync and the strip never touch it');
  await callApi(db, 'api_callComments', ['d1', '111'], NOW);
  assert.equal(asked.filter(n => n === 'customer_locations').length, 1, 'one keyed read per card opening');
});

/* THE GUARANTOR'S POINT -- "two rows map icons for both customer and guarantor. All tied to ref no."
   One loan, one REF NO, two places to go: customer (party 'C', the default) and guarantor ('G'). */
const GDOOR = { ...DOOR, party: 'G', name: 'G ONE', lat: -6.8010, lng: 39.2150, acc: 15 };

test('Location for the guarantor: a second point on the same REF NO, apart from the customer\'s, both back with the one history read', async () => {
  const db = await registeredDb();
  await callApi(db, 'api_callCustPin', ['d1', DOOR], NOW);                          // no party sent: the customer, as the first release did
  const g = await callApi(db, 'api_callCustPin', ['d1', GDOOR], NOW + 1000);
  assert.equal(g.stored, true); assert.equal(g.party, 'G'); assert.equal(g.replaced, false, 'the customer\'s point is not the guarantor\'s');
  const rows = db._dump('customer_locations').filter(x => x.ref === '111');
  assert.deepEqual(rows.map(x => x.party).sort(), ['C', 'G'], 'one ref, two rows');
  assert.equal(rows.find(x => x.party === 'G').full_name, 'G ONE', 'the guarantor\'s own name');
  assert.equal(rows.find(x => x.party === 'C').lat, -6.7924, 'the customer\'s is untouched');
  const asked = [];
  const from = db.from.bind(db); db.from = n => { asked.push(n); return from(n); };
  const c = await callApi(db, 'api_callComments', ['d1', '111'], NOW + 2000);
  assert.equal(asked.filter(n => n === 'customer_locations').length, 1, 'both points come back in ONE read, not two');
  assert.equal(c.loc.lat, -6.7924); assert.equal(c.gloc.lat, -6.801); assert.equal(c.gloc.by, 'JUMA ISSA');
  const other = await callApi(db, 'api_callComments', ['d1', '222'], NOW + 3000);
  assert.deepEqual([other.loc, other.gloc], [null, null], 'another loan has neither');
});

test('Location for the guarantor: replacing the guarantor\'s point asks first and never touches the customer\'s; a made-up party is read as the customer', async () => {
  const db = await registeredDb();
  await callApi(db, 'api_callCustPin', ['d1', DOOR], NOW);
  await callApi(db, 'api_callCustPin', ['d1', GDOOR], NOW);
  const far = { ...GDOOR, lat: -6.8100 };
  const ask = await callApi(db, 'api_callCustPin', ['d1', far], NOW + 60000);
  assert.equal(ask.stored, false); assert.ok(ask.exists.distM > 900, 'how far the old pin is: ' + ask.exists.distM);
  assert.equal(db._dump('customer_locations').find(x => x.party === 'G').lat, -6.801, 'the guarantor\'s old point stands');
  const yes = await callApi(db, 'api_callCustPin', ['d1', { ...far, replace: true }], NOW + 120000);
  assert.equal(yes.replaced, true);
  const rows = db._dump('customer_locations');
  assert.equal(rows.length, 2, 'still one row per party');
  assert.equal(rows.find(x => x.party === 'G').lat, -6.81); assert.equal(rows.find(x => x.party === 'C').lat, -6.7924);
  const odd = await callApi(db, 'api_callCustPin', ['d1', { ...DOOR, party: 'X', lat: -6.7925 }], NOW + 180000);
  assert.equal(odd.party, 'C', 'nothing but C and G is ever stored');
  assert.equal(db._dump('customer_locations').length, 2);
});

test('the guarantor\'s point obeys the same guards: a real position, the officer\'s own team', async () => {
  const db = await registeredDb();
  assert.deepEqual(await callApi(db, 'api_callCustPin', ['d1', { ...GDOOR, lat: 0, lng: 0 }], NOW), { ok: false, error: 'BAD_FIX' });
  assert.deepEqual(await callApi(db, 'api_callCustPin', ['d1', { ...GDOOR, ref: '333', team: 'MBAGALA' }], NOW), { ok: false, error: 'NOT_YOUR_TEAM' });
  assert.equal(db._dump('customer_locations').length, 0);
});

test('before the party migration (the first file ran, this one has not): the card opens, both icons say pending, nothing is stored wrongly', async () => {
  const t = makeTables();
  const db = fakeDb(t, { missingColumns: { customer_locations: ['party'] } });
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  assert.deepEqual(await callApi(db, 'api_callCustPin', ['d1', GDOOR], NOW), { ok: true, stored: false, pending: 'MIGRATION' });
  assert.deepEqual(await callApi(db, 'api_callCustPin', ['d1', DOOR], NOW), { ok: true, stored: false, pending: 'MIGRATION' });
  const c = await callApi(db, 'api_callComments', ['d1', '111'], NOW);
  assert.equal(c.ok, true, 'the history still loads'); assert.equal(c.locReady, false); assert.deepEqual([c.loc, c.gloc], [null, null]);
  assert.equal(db._dump('customer_locations').length, 0);
});

/* LOCATION HISTORY -- "Someone fraudulent could update real location into fake, so if there is more than one
   location, open location history once the button is clicked." A replaced point is kept, with who and when. */
const FAKE = { ...DOOR, lat: -6.8500, lng: 39.3000, acc: 5, replace: true };   // about 10 km from the door

test('History: replacing a point keeps the real one -- who pinned it, when, how accurate -- and the card gets it with the point', async () => {
  const db = await registeredDb();
  await callApi(db, 'api_callCustPin', ['d1', DOOR], NOW);                       // the real door, pinned by JUMA ISSA
  let c = await callApi(db, 'api_callComments', ['d1', '111'], NOW);
  assert.deepEqual(c.loc.hist, [], 'one location: no history yet');
  const r = await callApi(db, 'api_callCustPin', ['d2', FAKE], NOW + 3600000);   // somebody else replaces it, an hour later
  assert.equal(r.replaced, true); assert.equal(r.loc.lat, -6.85);
  assert.equal(r.loc.hist.length, 1, 'the answer to the pin already carries the history');
  c = await callApi(db, 'api_callComments', ['d1', '111'], NOW + 3700000);
  assert.equal(c.loc.lat, -6.85, 'the latest point is the current one');
  assert.equal(c.loc.hist.length, 1);
  const h = c.loc.hist[0];
  assert.deepEqual({ lat: h.lat, lng: h.lng, acc: h.acc, by: h.by }, { lat: -6.7924, lng: 39.2083, acc: 12, by: 'JUMA ISSA' }, 'the real door, with who pinned it');
  assert.match(h.at, /^2026-07-24 \d\d:\d\d$/, 'and when, on the EAT clock like everything beside it');
  assert.equal(c.loc.by, 'ASHA JUMA', 'the replacement is attributed to who made it');
  assert.deepEqual(c.gloc, null, 'the guarantor\'s record is a separate thing');
});

test('History: the first pin is never the one dropped, however many times somebody re-pins', async () => {
  const db = await registeredDb();
  await callApi(db, 'api_callCustPin', ['d1', DOOR], NOW);
  for (let i = 1; i <= 30; i++) {
    const far = { ...DOOR, lat: -6.7924 - i * 0.01, replace: true };
    await callApi(db, 'api_callCustPin', [i % 2 ? 'd2' : 'd1', far], NOW + i * 60000);
  }
  const c = await callApi(db, 'api_callComments', ['d1', '111'], NOW + 3600000);
  assert.equal(c.loc.hist.length, 20, 'bounded');
  assert.equal(c.loc.hist[0].lat, -6.7924, 'the original pin is still the first entry');
  assert.equal(c.loc.hist[0].by, 'JUMA ISSA');
  assert.equal(c.loc.hist[19].lat, -6.7924 - 29 * 0.01, 'and the newest replaced point is the last');
});

test('History: the same door measured again by the same officer is not a second location; somebody else confirming it is recorded', async () => {
  const db = await registeredDb();
  await callApi(db, 'api_callCustPin', ['d1', DOOR], NOW);
  await callApi(db, 'api_callCustPin', ['d1', { ...DOOR, lat: -6.79241 }], NOW + 60000);       // about 1 m away, same officer
  assert.deepEqual(db._dump('customer_locations')[0].hist, [], 'nothing added: it is the same door');
  assert.equal(db._dump('customer_locations')[0].lat, -6.79241, 'but the point is refreshed');
  await callApi(db, 'api_callCustPin', ['d2', { ...DOOR, lat: -6.79241 }], NOW + 120000);      // the same spot, a different officer
  assert.equal(db._dump('customer_locations')[0].hist.length, 1, 'a different officer is on the record');
  assert.equal(db._dump('customer_locations')[0].hist[0].by, 'JUMA ISSA');
});

test('History: the guarantor keeps a history of their own, apart from the customer\'s', async () => {
  const db = await registeredDb();
  await callApi(db, 'api_callCustPin', ['d1', DOOR], NOW);
  await callApi(db, 'api_callCustPin', ['d1', GDOOR], NOW);
  await callApi(db, 'api_callCustPin', ['d2', { ...GDOOR, lat: -6.9, replace: true }], NOW + 60000);
  const c = await callApi(db, 'api_callComments', ['d1', '111'], NOW + 120000);
  assert.equal(c.loc.hist.length, 0, 'the customer\'s point was never replaced');
  assert.equal(c.gloc.hist.length, 1); assert.equal(c.gloc.hist[0].lat, -6.801);
});

test('History before its migration: pinning, replacing and Map work as before, nothing is recorded, and the column is only retried after five minutes', async () => {
  const t = makeTables();
  const db = fakeDb(t, { missingColumns: { customer_locations: ['hist'] } });
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  assert.equal((await callApi(db, 'api_callCustPin', ['d1', DOOR], NOW)).stored, true, 'a first pin still works');
  const r = await callApi(db, 'api_callCustPin', ['d1', FAKE], NOW + 60000);
  assert.equal(r.stored, true); assert.equal(r.replaced, true); assert.deepEqual(r.loc.hist, [], 'nothing was recorded, and it says so');
  assert.equal(db._dump('customer_locations')[0].lat, -6.85, 'the point itself was replaced as before');
  assert.equal(db._dump('customer_locations')[0].hist, undefined, 'the column was never written');
  const c = await callApi(db, 'api_callComments', ['d1', '111'], NOW + 90000);
  assert.equal(c.ok, true); assert.equal(c.locReady, true, 'the feature is NOT switched off for want of the history column');
  assert.equal(c.loc.lat, -6.85); assert.deepEqual(c.loc.hist, []);
  const asked = [];
  const from = db.from.bind(db); db.from = n => { asked.push(n); return from(n); };
  await callApi(db, 'api_callComments', ['d1', '111'], NOW + 120000);
  assert.equal(asked.filter(n => n === 'customer_locations').length, 1, 'inside five minutes: one read, no retry dance');
  await callApi(db, 'api_callComments', ['d1', '111'], NOW + 7 * 60000);
  assert.equal(asked.filter(n => n === 'customer_locations').length, 3, 'after five minutes it tries the column again (one failed read, one fallback), so the migration is noticed');
});

test('History once the column exists: the happy path is still ONE read of customer_locations per card', async () => {
  const db = await registeredDb();
  await callApi(db, 'api_callCustPin', ['d1', DOOR], NOW);
  const asked = [];
  const from = db.from.bind(db); db.from = n => { asked.push(n); return from(n); };
  await callApi(db, 'api_callComments', ['d1', '111'], NOW + 1000);
  assert.equal(asked.filter(n => n === 'customer_locations').length, 1);
});

/* =========================================================================================
   T.DEF -- TOTAL DEFAULT ON THE SUMMARY STRIP, after the recovery.
     "Add total default after recovery on the call app summary line. In figures e.g. T.Def
      34.6m or 378k or 3.2b"
   The defaulters' arrears as the NEWEST current deck leaves them -- one deck, never the sum of
   the week's decks -- for the handset's own scope. A field of the answer the strip already builds. */
const clearSummaries_ = async () => { const m = await import('../api/_lib/call-core.js'); m._clearSummaryCache(); m._clearWidgetCache(); };

test('T.Def on a weekday is the defaulters\' arrears on today\'s current deck, with the day it belongs to', async () => {
  await clearSummaries_();
  const db = await registeredDb();
  const d = await callApi(db, 'api_callDailySummary', ['d1'], NOW);
  assert.deepEqual({ num: d.totalDef.num, customers: d.totalDef.customers, day: d.totalDef.day, date: d.totalDef.date, isToday: d.totalDef.isToday },
    { num: 350, customers: 1, day: 'FRI', date: '2026-07-24', isToday: true }, 'the fixture\'s Friday current deck: one defaulter owing 350');
});

test('T.Def on a weekend is the NEWEST deck alone -- not Monday plus Tuesday plus Friday of the same defaulters', async () => {
  await clearSummaries_();
  const t = makeTables();
  t.defaulter_snapshots.push(
    { ref: '556', team: 'KONGOWE', arrears: 300, snapshot_type: 'initial', weekday: 'THU', snapshot_date: '2026-07-23', upload_batch: 'ti', created_at: '2026-07-23T04:00:00Z' },
    { ref: '556', team: 'KONGOWE', arrears: 250, snapshot_type: 'current', weekday: 'THU', snapshot_date: '2026-07-23', upload_batch: 'tc', created_at: '2026-07-23T04:00:00Z' },
  );
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['dTD1', 'JUMA ISSA', '', '', '0712999780', 'KON123', 'ST031/2026'], NOW);
  const sat = await callApi(db, 'api_callDailySummary', ['dTD1'], Date.parse('2026-07-25T09:00:00Z'));
  assert.equal(sat.period, 'week');
  assert.equal(sat.totalDef.num, 350, 'Friday\'s deck (350), not Thursday\'s 250 added to it (600)');
  assert.equal(sat.totalDef.day, 'FRI'); assert.equal(sat.totalDef.isToday, false, 'and it says it is Friday\'s, not today\'s');
});

test('T.Def with a Saturday deck is that deck, and says it is today\'s', async () => {
  await clearSummaries_();
  const t = makeTables();
  t.defaulter_snapshots.push(
    { ref: '557', team: 'KONGOWE', arrears: 900, snapshot_type: 'initial', weekday: 'SAT', snapshot_date: '2026-07-25', upload_batch: 'si', created_at: '2026-07-25T04:00:00Z' },
    { ref: '557', team: 'KONGOWE', arrears: 600, snapshot_type: 'current', weekday: 'SAT', snapshot_date: '2026-07-25', upload_batch: 'sc', created_at: '2026-07-25T04:00:00Z' },
  );
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['dTD2', 'JUMA ISSA', '', '', '0712999781', 'KON123', 'ST032/2026'], NOW);
  const d = await callApi(db, 'api_callDailySummary', ['dTD2'], Date.parse('2026-07-25T09:00:00Z'));
  assert.equal(d.totalDef.num, 600); assert.equal(d.totalDef.day, 'SAT'); assert.equal(d.totalDef.isToday, true);
});

test('T.Def is the handset\'s own scope: a team officer never gets another team\'s arrears, an all-teams code gets both', async () => {
  await clearSummaries_();
  const t = makeTables();
  t.defaulter_snapshots.push(
    { ref: '901', team: 'MBAGALA', arrears: 9000, snapshot_type: 'initial', weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'mi', created_at: '2026-07-24T04:00:00Z' },
    { ref: '901', team: 'MBAGALA', arrears: 8000, snapshot_type: 'current', weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'mc', created_at: '2026-07-24T04:00:00Z' },
  );
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['dTD3', 'JUMA ISSA', '', '', '0712999782', 'KON123', 'ST033/2026'], NOW);
  await callApi(db, 'api_callRegister', ['dTD4', '', '', 'ADMIN1', '0788111299'], NOW);
  const mine = await callApi(db, 'api_callDailySummary', ['dTD3'], NOW);
  assert.equal(mine.totalDef.num, 350, 'KONGOWE\'s defaulters only');
  assert.equal(mine.totalDef.customers, 1);
  const all = await callApi(db, 'api_callDailySummary', ['dTD4'], NOW);
  assert.equal(all.totalDef.num, 8350, 'an all-teams code sees the company: 350 + 8000');
  assert.equal(all.totalDef.customers, 2);
});

test('T.Def with no current deck uploaded is null (a dash on the phone), never a total of nothing', async () => {
  await clearSummaries_();
  const t = makeTables(); t.defaulter_snapshots.length = 0;
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['dTD5', 'JUMA ISSA', '', '', '0712999783', 'KON123', 'ST034/2026'], NOW);
  const d = await callApi(db, 'api_callDailySummary', ['dTD5'], NOW);
  assert.equal(d.ok, true); assert.equal(d.totalDef, null);
});

test('T.Def is on the dashboard answer too, so the portal and the phone can never quote two totals', async () => {
  const { buildDashboard } = await import('../api/_lib/dashboard-core.js');
  const db = fakeDb(makeTables());
  const dash = await buildDashboard(db, { name: 'X', role: 'ADMIN', teams: null }, NOW);
  assert.equal(dash.totals.defaulterLatest.arrears, 350);
  assert.equal(dash.totals.defaulterLatest.date, '2026-07-24');
});

/* =========================================================================================
   THE HISTORY AND THE POINTS FOLLOW THE DOCKET, NOT THE LOAN (db/RUN-ME-2026-10-19-docket-keys.sql).
     "remember comments and location should be docket based so that they travel all reference
      numbers / loan tracks"
   One customer: docket 2217110984, loan 1 = ref 22171109841, loan 2 = ref 22171109842. */
const L1 = '22171109841', L2 = '22171109842', OTHER = '30010000011';
async function docketDb_(opts) {
  const t = makeTables();
  t.followup_status.push(
    { ref: L1, team: 'KONGOWE', full_name: 'AMINA DOCKET', contact: '0712555001', arrears: 100, status: 'Defaulter' },
    { ref: L2, team: 'KONGOWE', full_name: 'AMINA DOCKET', contact: '0712555001', arrears: 900, status: 'Defaulter' },
    { ref: OTHER, team: 'KONGOWE', full_name: 'SOMEBODY ELSE', contact: '0712555002', arrears: 500, status: 'Defaulter' });
  const db = fakeDb(t, opts);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  return db;
}

test('a note written on the first loan is on the card of the second, marked with the loan it was about; another customer\'s is not', async () => {
  const db = await docketDb_();
  await callApi(db, 'api_callAddComment', ['d1', { ref: L1, team: 'KONGOWE', name: 'AMINA DOCKET', fu: 'AMETOA AHADI', promiseDate: '2026-07-30', comment: 'mkopo wa kwanza' }], NOW);
  await callApi(db, 'api_callAddComment', ['d1', { ref: OTHER, team: 'KONGOWE', name: 'SOMEBODY ELSE', comment: 'mtu mwingine' }], NOW + 1000);
  await callApi(db, 'api_callAddComment', ['d1', { ref: L2, team: 'KONGOWE', name: 'AMINA DOCKET', comment: 'mkopo wa pili' }], NOW + 2000);
  const row = db._dump('followup_comments').find(c => c.ref === L1);
  assert.equal(row.docket_key, '2217110984', 'every new note is filed under the customer\'s docket key');
  const c = await callApi(db, 'api_callComments', ['d1', L2], NOW + 3000);
  assert.equal(c.byDocket, true);
  assert.deepEqual(c.items.map(i => [i.comment, i.ref]), [['mkopo wa pili', L2], ['mkopo wa kwanza', L1]], 'both loans\' notes, newest first, each saying its ref');
  assert.ok(!c.items.some(i => i.comment === 'mtu mwingine'), 'and not another customer\'s');
  const c1 = await callApi(db, 'api_callComments', ['d1', L1], NOW + 3000);
  assert.equal(c1.items.length, 2, 'from the first loan\'s card the second loan\'s note shows too');
  // The portal's drawer reads the same history, by the same rule.
  const { portalApi } = await import('../api/_lib/portal-core.js').catch(() => ({}));
  if (portalApi) {
    const d = await portalApi(db, { name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['followup'] }, 'comments', { ref: L2 }, NOW + 3000);
    assert.deepEqual(d.rows.map(r => r.ref), [L2, L1]);
  }
});

test('a point pinned on the first loan is the customer\'s on the second: Map works, and re-pinning asks before replacing it', async () => {
  const db = await docketDb_();
  const atDoor = { ref: L1, team: 'KONGOWE', name: 'AMINA DOCKET', lat: -6.7924, lng: 39.2083, acc: 10 };
  assert.equal((await callApi(db, 'api_callCustPin', ['d1', atDoor], NOW)).stored, true);
  assert.equal(db._dump('customer_locations')[0].docket_key, '2217110984');
  const c = await callApi(db, 'api_callComments', ['d1', L2], NOW + 1000);
  assert.equal(c.loc.lat, -6.7924, 'the second loan\'s card has the point pinned on the first');
  const far = { ...atDoor, ref: L2, lat: -6.8100 };
  const ask = await callApi(db, 'api_callCustPin', ['d1', far], NOW + 2000);
  assert.equal(ask.stored, false); assert.ok(ask.exists && ask.exists.distM > 1000, 'the first loan\'s point is put to the officer before anything is replaced');
  const yes = await callApi(db, 'api_callCustPin', ['d1', { ...far, replace: true }], NOW + 3000);
  assert.equal(yes.replaced, true);
  const rows = db._dump('customer_locations');
  assert.equal(rows.length, 1, 'ONE point per customer and party, however many loans');
  assert.equal(rows[0].ref, L2, 'now pinned under the second loan');
  assert.equal(rows[0].hist.length, 1, 'and the first loan\'s point is kept in its history');
  const other = await callApi(db, 'api_callComments', ['d1', OTHER], NOW + 4000);
  assert.equal(other.loc, null, 'another customer has no point');
});

test('before the docket migration: notes and points are read and written by ref exactly as before -- no error, no empty card', async () => {
  const db = await docketDb_({ missingColumns: { followup_comments: ['docket_key'], customer_locations: ['docket_key'] } });
  const r = await callApi(db, 'api_callAddComment', ['d1', { ref: L1, team: 'KONGOWE', name: 'AMINA DOCKET', comment: 'kabla' }], NOW);
  assert.equal(r.ok, true);
  assert.equal(db._dump('followup_comments')[0].docket_key, undefined, 'the column is not written');
  const c = await callApi(db, 'api_callComments', ['d1', L1], NOW + 1000);
  assert.equal(c.ok, true); assert.equal(c.byDocket, false);
  assert.deepEqual(c.items.map(i => i.comment), ['kabla'], 'the history by ref, as it always was');
  assert.equal((await callApi(db, 'api_callComments', ['d1', L2], NOW + 1000)).items.length, 0, 'and not yet across loans');
  const pin = await callApi(db, 'api_callCustPin', ['d1', { ref: L1, team: 'KONGOWE', name: 'AMINA DOCKET', lat: -6.7924, lng: 39.2083, acc: 10 }], NOW + 2000);
  assert.equal(pin.stored, true);
  assert.equal((await callApi(db, 'api_callComments', ['d1', L1], NOW + 3000)).loc.lat, -6.7924);
  // Inside five minutes the column is not asked for again; after, it is tried once more.
  const asked = [];
  const from = db.from.bind(db); db.from = n => { asked.push(n); return from(n); };
  await callApi(db, 'api_callComments', ['d1', L1], NOW + 60000);
  assert.equal(asked.filter(n => n === 'followup_comments').length, 1, 'one read, no retry dance, inside five minutes');
});

test('the happy path still costs ONE read of comments and ONE of locations per card', async () => {
  const db = await docketDb_();
  await callApi(db, 'api_callAddComment', ['d1', { ref: L1, team: 'KONGOWE', name: 'AMINA DOCKET', comment: 'x' }], NOW);
  const asked = [];
  const from = db.from.bind(db); db.from = n => { asked.push(n); return from(n); };
  await callApi(db, 'api_callComments', ['d1', L2], NOW + 1000);
  assert.equal(asked.filter(n => n === 'followup_comments').length, 1);
  assert.equal(asked.filter(n => n === 'customer_locations').length, 1);
});

/* =========================================================================================
   FIND A CUSTOMER ANYWHERE IN THE BOOK -- api_callFind, behind the phone's search box.
     "searching through call app can bring a customer card from the latest expected or default or
      approved so that even if not yet started repayments people can search and add comment or
      location" / "Search can check from loan applications too.." */
async function findDb_() {
  const t = makeTables();
  t.loans.push(
    { team: 'KONGOWE', stage: 'assessed', docket_no: '2-217-110999', track_no: '1', loan_id: null, full_name: 'MWOMBAJI MPYA', contact: '0719000001',
      guarantor_name: 'MDHAMINI WAKE', guarantor_contact: '0719000002', requested_amt: 300000, created_at: '2026-07-20T08:00:00Z' },
    { team: 'KONGOWE', stage: 'approved', docket_no: '2-217-110555', track_no: '1', loan_id: '555', full_name: 'DEF GUY', contact: '0714000001',
      principal_amt: 200000, approved_date: '2026-07-10', created_at: '2026-07-10T08:00:00Z' },
    { team: 'MBAGALA', stage: 'unassessed', docket_no: '2-300-000777', track_no: '1', loan_id: null, full_name: 'MWOMBAJI WA MBAGALA', contact: '0719000003',
      requested_amt: 100000, created_at: '2026-07-21T08:00:00Z' });
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  await callApi(db, 'api_callRegister', ['dA', '', '', 'ADMIN1', '0788111299'], NOW);
  return db;
}

test('find: an application under assessment is found by name, with its stage and amount, and gets a REF to hang notes and a point on', async () => {
  const db = await findDb_();
  const d = await callApi(db, 'api_callFind', ['d1', 'mwombaji'], NOW);
  assert.equal(d.ok, true); assert.equal(d.loansReady, true);
  assert.deepEqual(d.rows.map(r => r.name), ['MWOMBAJI MPYA'], 'the KONGOWE applicant; MBAGALA\'s is not this officer\'s');
  const r = d.rows[0];
  assert.equal(r.ref, '22171109991', 'docket + track, the same REF the loan will carry');
  assert.equal(r.noBook, true); assert.equal(r._seg, 'Maombi');
  assert.match(r.note, /Maombi .* assessed .* TZS 300,000/);
  assert.equal(r.gName, 'MDHAMINI WAKE');
  // Notes and a point can be made on it right away, keyed on its docket.
  await callApi(db, 'api_callAddComment', ['d1', { ref: r.ref, team: r.team, name: r.name, comment: 'tathmini: biashara ipo' }], NOW);
  assert.equal((await callApi(db, 'api_callCustPin', ['d1', { ref: r.ref, team: r.team, name: r.name, lat: -6.79, lng: 39.2, acc: 8 }], NOW)).stored, true);
  assert.equal(db._dump('customer_locations')[0].docket_key, '2217110999');
});

test('find: the book the officer already works comes off the warm index -- register and Expected window, scoped -- and a loan already listed is not sent twice', async () => {
  const db = await findDb_();
  await callApi(db, 'api_callSync', ['d1', []], NOW);                           // warms the index the way the phone does
  const d = await callApi(db, 'api_callFind', ['d1', 'DEF GUY'], NOW);
  assert.equal(d.rows.length, 1, 'DEF GUY is in the register AND has an approved loan under the same ref: one row');
  assert.equal(d.rows[0].ref, '555'); assert.equal(d.rows[0]._seg, 'Def'); assert.equal(d.rows[0].src, 'DEF');
  const byPhone = await callApi(db, 'api_callFind', ['d1', '0714000001'], NOW);
  assert.deepEqual(byPhone.rows.map(r => r.ref), ['555'], 'found by the number too');
  const other = await callApi(db, 'api_callFind', ['d1', 'OTHER TEAM'], NOW);
  assert.deepEqual(other.rows, [], 'MBAGALA\'s customer on today\'s sheet is not this officer\'s');
  const admin = await callApi(db, 'api_callFind', ['dA', 'OTHER TEAM'], NOW);
  assert.deepEqual(admin.rows.map(r => [r.ref, r._seg]), [['333', 'Exp']], 'an all-teams code sees them, as on an Expected sheet');
});

test('find: fewer than three letters asks the database for nothing; a missing loans table costs only that part', async () => {
  const db = await findDb_();
  const asked = [];
  const from = db.from.bind(db); db.from = n => { asked.push(n); return from(n); };
  assert.deepEqual(await callApi(db, 'api_callFind', ['d1', 'mw'], NOW), { ok: true, rows: [] });
  assert.ok(!asked.includes('loans') && !asked.includes('followup_status'), 'nothing read for two letters');
  const t = makeTables();
  const db2 = fakeDb(t, { missingTables: ['loans'] });
  await callApi(db2, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  const d = await callApi(db2, 'api_callFind', ['d1', 'DEF GUY'], NOW);
  assert.equal(d.ok, true); assert.equal(d.loansReady, false);
  assert.deepEqual(d.rows.map(r => r.ref), ['555'], 'the register still answers');
});

/* THE SEARCH SAYS WHAT THE REGISTER KNOWS OF A CUSTOMER -- 24 Nov 2026 (handbook Part 145).
     "people are reporting some customer cards abnormally displaying what were not used of as on the picture, Not showing
      arreas e.t.c" -- the owner, with a card that read only "Hali / Status: Kwenye rejista ya waliokosa / in the defaulter register"
   THE OWNER'S OWN SAMPLE, REPLAYED with made-up people: a customer who was a defaulter, has LEFT the defaulters file (the upload
   blanks the status and the arrears and keeps the row) and carries an "Ana namba nyingine" comment, exactly the card of the
   picture. And the other customer the same search could bring back with nothing on the card: one who owes today, kept off a
   collection officer's own list by the single-count narrowing. */
async function findRegDb_(extra = {}) {
  const t = makeTables();
  t.followup_status.push(
    // left the defaulters file: the row stays, blanked (retireFollowupAfterDeck)
    { ref: '601', team: 'KONGOWE', full_name: 'ALIYEMALIZA DENI', contact: '0714000601', guarantor_name: 'MDHAMINI WA 601', guarantor_contact: '0715000601',
      arrears: null, rejesho: 200, status: null, fu_status: 'ANA NAMBA NYINGINE', ds: '11-12', days_elapsed: 80, updated_at: '2026-07-20T05:00:00Z' },
    // a comment once written on an Expected customer: a row made for the comment to hang on, never a defaulter
    { ref: '602', team: 'KONGOWE', full_name: 'MTEJA WA EXPECTED', contact: '0714000602', guarantor_name: '', guarantor_contact: '',
      arrears: null, rejesho: null, status: null, fu_status: null, ds: null, days_elapsed: null, updated_at: '2026-07-01T05:00:00Z' },
    // owes today, eight installments behind: on the Def tab of a field officer, narrowed off a collection officer's
    { ref: '603', team: 'KONGOWE', full_name: 'MDAIWA WA MBALI', contact: '0714000603', guarantor_name: 'MDHAMINI WA 603', guarantor_contact: '0715000603',
      arrears: 48000, rejesho: 6000, status: 'Chronic', fu_status: 'Ametoa Ahadi', ds: '4-12', days_elapsed: 140, updated_at: '2026-07-24T05:00:00Z' },
    // owes nothing any more but is still on the file: the Def tab says PAID, and so must the search
    { ref: '604', team: 'KONGOWE', full_name: 'AMELIPA YOTE', contact: '0714000604', guarantor_name: '', guarantor_contact: '',
      arrears: 0, rejesho: 3000, status: 'Defaulter', fu_status: '', ds: '6-6', days_elapsed: 30, updated_at: '2026-07-24T05:00:00Z' },
    // a debt with no status word on it: the Def tab lists it (only a row with NEITHER is blanked), and so must the search
    { ref: '605', team: 'KONGOWE', full_name: 'DENI BILA HALI', contact: '0714000605', guarantor_name: '', guarantor_contact: '',
      arrears: 2500, rejesho: 500, status: null, fu_status: '', ds: '2-12', days_elapsed: 200, updated_at: '2026-07-24T05:00:00Z' });
  t.followup_comments.push({ ref: '601', team: 'KONGOWE', full_name: 'ALIYEMALIZA DENI', comment: 'namba mpya', fu_status: 'ANA NAMBA NYINGINE',
    new_number: '0752430101', created_by: 'JUMA ISSA', created_at: '2026-07-15T08:00:00Z' });
  t.access_codes.push({ code: 'COL1', name: 'CATHERINE C', role: 'PMO COLLECTION', teams: ['KONGOWE'], tabs: [] });
  const db = fakeDb(t, extra);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  await callApi(db, 'api_callRegister', ['dC', '', '', 'COL1', '0788111288'], NOW);
  return db;
}

test('find: a customer who has LEFT the defaulters file is not called a defaulter, and the card says so (the owner\'s sample, replayed)', async () => {
  const { FIND_NOT_DEFAULTER } = await import('../api/_lib/call-core.js');
  const db = await findRegDb_();
  // The officer's own Def tab does not hold them (a blanked row is not a defaulter), which is why the search is what finds them.
  const defTab = await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW);
  assert.ok(!defTab.rows.some(r => r.ref === '601' || r.ref === '602'), 'not on the Def tab');
  const d = await callApi(db, 'api_callFind', ['d1', 'ALIYEMALIZA'], NOW);
  assert.equal(d.rows.length, 1);
  const r = d.rows[0];
  assert.equal(r.note, FIND_NOT_DEFAULTER, 'the card\'s Status line: not a defaulter now');
  assert.doesNotMatch(r.note, /in the defaulter register/, 'never the words of the picture again');
  assert.match(r.note, /Si mdaiwa kwa sasa/); assert.match(r.note, /not on the current defaulters file/);
  assert.equal(r.noBook, true, 'there is no debt to print, so the card prints the status line and no "Deni TZS 0"');
  assert.deepEqual([r.amt, r.installment, r.custStatus, r.ds, r.days], [null, null, '', '', ''], 'no figure is made up for somebody who owes nothing on a file');
  assert.equal(r._seg, 'Rejista', 'and the chip does not say Def');
  assert.equal(r.fuStatus, 'ANA NAMBA NYINGINE', 'the last follow-up still rides on the card, as the picture\'s history shows it');
  assert.deepEqual([r.name, r.contact, r.gName, r.gContact, r.team, r.ref], ['ALIYEMALIZA DENI', '714000601', 'MDHAMINI WA 601', '715000601', 'KONGOWE', '601'], 'the card can still be rung, noted and pinned');
  // found by the other number recorded for them too, as the picture's customer would be
  const byAlt = await callApi(db, 'api_callFind', ['d1', '0752430101'], NOW);
  assert.deepEqual(byAlt.rows.map(x => [x.ref, x.note]), [], 'the other number is a number of the index, not a field the search matches: unchanged (only name, own number, guarantor, REF)');
  // the Expected customer who only ever had a comment: the same honest line
  const e = await callApi(db, 'api_callFind', ['d1', 'MTEJA WA EXPECTED'], NOW);
  assert.deepEqual(e.rows.map(x => [x.ref, x.note, x.noBook, x._seg]), [['602', FIND_NOT_DEFAULTER, true, 'Rejista']]);
});

test('find: a defaulter the role narrowing keeps off a collection officer\'s list comes back with the Def tab\'s own figures', async () => {
  const db = await findRegDb_();
  const colTab = await callApi(db, 'api_callList', ['dC', 'defaulters'], NOW);
  assert.ok(!colTab.rows.some(r => r.ref === '603'), 'eight behind: not on a collection officer\'s Def tab (single counts only)');
  const d = await callApi(db, 'api_callFind', ['dC', 'MDAIWA WA MBALI'], NOW);
  assert.equal(d.rows.length, 1);
  const r = d.rows[0];
  assert.equal(r.noBook, false, 'a real debt: the card draws Deni / Arrears, as an officer is used to');
  assert.deepEqual([r.amt, r.installment, r.custStatus, r.fuStatus, r.ds, r.days], [48000, 6000, 'Chronic', 'Ametoa Ahadi', '4-12', 140]);
  assert.equal(r.note, ''); assert.equal(r._seg, 'Def'); assert.equal(r.src, 'DEF');
  // and it is field for field the row a field officer's Def tab carries for the same customer
  const fo = (await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW)).rows.find(x => x.ref === '603');
  for (const k of ['ref', 'name', 'gName', 'amt', 'installment', 'custStatus', 'fuStatus', 'ds', 'days', 'disb', 'team']) assert.deepEqual(r[k], fo[k], k + ' is the Def tab\'s');
  // a customer still on the file who owes nothing says PAID, by the Def tab's own rule
  const paid = await callApi(db, 'api_callFind', ['dC', 'AMELIPA YOTE'], NOW);
  assert.deepEqual([paid.rows[0].noBook, paid.rows[0].amt, paid.rows[0].custStatus], [false, 0, 'PAID']);
  // a debt with no status word is still a debt: the Def tab's own test is "neither a status nor arrears"
  const bare = await callApi(db, 'api_callFind', ['dC', 'DENI BILA HALI'], NOW);
  assert.deepEqual([bare.rows[0].noBook, bare.rows[0].amt, bare.rows[0].custStatus, bare.rows[0].note], [false, 2500, '', '']);
});

test('find: the register is asked ONCE, by its key, only for the customers the search found there; a failed read never fails the search', async () => {
  const { FIND_REG_UNREAD } = await import('../api/_lib/call-core.js');
  const db = await findRegDb_();
  await callApi(db, 'api_callFind', ['d1', 'nobody at all'], NOW);              // the index is warm, as on a working handset (a sync of no calls does not build it)
  const asked = [];
  const from = db.from.bind(db);
  db.from = n => { const q = from(n); if (n === 'followup_status') { const inn = q.in.bind(q); q.in = (c, v) => { asked.push([c, v.slice().sort()]); return inn(c, v); }; } return q; };
  let reads = 0; const from2 = db.from.bind(db); db.from = n => { if (n === 'followup_status') reads++; return from2(n); };
  const d = await callApi(db, 'api_callFind', ['d1', 'ALIYEMALIZA'], NOW);      // one hit in the register
  assert.equal(d.rows.length, 1);
  assert.equal(reads, 1, 'one read of the register');
  assert.deepEqual(asked, [['ref', ['601']]], 'by its primary key, for exactly the customer found');
  reads = 0; asked.length = 0;
  const none = await callApi(db, 'api_callFind', ['d1', 'KESHO K'], NOW);       // on tomorrow's sheet only: nobody of the register
  assert.equal(none.rows.length, 1); assert.equal(none.rows[0]._seg, 'Exp');
  assert.equal(reads, 0, 'nobody of the register among the found: the register is not read at all');
  assert.equal(none.rows[0].note, 'Kwenye Expected (wiki 2) / on an Expected sheet (two weeks)', 'an Expected customer\'s row is as it was');
  // the register read fails: the search still answers, and the row says only what is known
  const db2 = await findRegDb_();
  await callApi(db2, 'api_callFind', ['d1', 'nobody at all'], NOW);
  const f2 = db2.from.bind(db2);
  db2.from = n => { const q = f2(n); if (n === 'followup_status') { q.in = () => Promise.resolve({ data: null, error: { message: 'canceling statement due to statement timeout', code: '57014' } }); } return q; };
  const bad = await callApi(db2, 'api_callFind', ['d1', 'MDAIWA WA MBALI'], NOW);
  assert.equal(bad.ok, true); assert.equal(bad.rows.length, 1, 'still found');
  assert.equal(bad.rows[0].note, FIND_REG_UNREAD, 'no "defaulter", no "not a defaulter": the arrears could not be read just now');
  assert.equal(bad.rows[0].noBook, true);
});

test('find: the register read goes out while the loans read is still on its way, so a search waits no longer than it did', async () => {
  const db = await findRegDb_();
  await callApi(db, 'api_callFind', ['d1', 'nobody at all'], NOW);              // warm index
  const events = [];
  const from = db.from.bind(db);
  db.from = n => {
    const q = from(n);
    if (n === 'loans') {
      // a loans read that takes a while: its answer arrives a tick of the clock later
      const then = q.then.bind(q);
      const limit = q.limit.bind(q);
      q.limit = (...a) => { const r = limit(...a); events.push('loans asked');
        const t = r.then.bind(r);
        r.then = (ok, bad) => new Promise(res => setTimeout(res, 25)).then(() => t(v => { events.push('loans answered'); return v; })).then(ok, bad);
        return r; };
      void then;
    }
    if (n === 'followup_status') { const inn = q.in.bind(q); q.in = (c, v) => { events.push('register asked'); return inn(c, v); }; }
    return q;
  };
  const d = await callApi(db, 'api_callFind', ['d1', 'MDAIWA WA MBALI'], NOW);
  assert.equal(d.rows.length, 1); assert.equal(d.rows[0].amt, 48000);
  assert.deepEqual(events, ['loans asked', 'register asked', 'loans answered'], 'asked before the loans read has answered, not after it');
});

/* THE CALL APP KEEPS UP: boot carries the build of the call.html the server holds, read off the file. */
test('boot says which call.html the server has, and it is the one in public/', async () => {
  const { readFileSync } = await import('node:fs');
  const want = /var CALL_BUILD = '([^']{1,40})';/.exec(readFileSync(new URL('../public/call.html', import.meta.url), 'utf8'))[1];
  const db = await registeredDb();
  const d = await callApi(db, 'api_callBoot', ['d1'], NOW);
  assert.equal(d.callBuild, want);
  assert.match(want, /^\d{4}-\d{2}-\d{2}-[a-z]$/, 'the same shape as app.html\'s BUILD, bumped on every change to the file');
});

/* =====================================================================================
   THE DAY'S CALLED NUMBERS FROM ONE SMALL DATABASE ANSWER -- db/RUN-ME-077, 20 Nov 2026.
   =====================================================================================
     "postgress war please; and that shouldnt distract efficiency of system operations"

   The owner's pg_stat_statements put `select phone, duration from call_logs where call_date =
   today` at the top of the whole book: 272,573 page reads, 87,148 seconds. calledTodaySet now asks
   called_phones_today(p_day, p_min) first -- ONE value holding the distinct numbers -- and keeps
   the page-by-page read as the answer when the function is not installed or fails. The ticks
   must be exactly the ticks the old read gave, the table must not be read when the function
   answers, and a broken function must never become a list with nobody ticked. */
async function calledDb_(rpc) {
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  const db = fakeDb(makeTables(), rpc === undefined ? {} : { rpc });
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  await callApi(db, 'api_callRegister', ['d2', '', '', 'LEAD1', '0788111222'], NOW);
  return db;
}
/* What the database is asked, during the one call being watched. */
function watch_(db) {
  const seen = { tables: [], rpcs: [] };
  const from = db.from.bind(db), rpc = db.rpc.bind(db);
  db.from = n => { seen.tables.push(n); return from(n); };
  db.rpc = (n, a) => { seen.rpcs.push([n, a]); return rpc(n, a); };
  seen.clear = () => { seen.tables.length = 0; seen.rpcs.length = 0; };
  return seen;
}
const ticks_ = d => d.rows.map(r => r.ref + ':' + (r.called ? 1 : 0)).sort().join(' ');

test('called today, RUN-ME-077 installed: the same ticks as the page-by-page read, and call_logs is not read', async () => {
  const calls = [
    { ts: T1, dur: 2, dir: 'out', num: '0712000001' },          // rang out: no tick
    { ts: T1, dur: 30, dir: 'out', num: '0712000002' },         // spoken to: tick
    { ts: T1 + 1000, dur: 5, dir: 'out', num: '0712000001' },   // exactly the threshold: still a dial attempt
  ];
  const withFn = await calledDb_(CALLED_PHONES_RPC), without = await calledDb_();
  for (const db of [withFn, without]) await callApi(db, 'api_callSync', ['d1', calls], NOW);
  const seen = watch_(withFn);
  const a = await callApi(withFn, 'api_callList', ['d1', 'today'], NOW);
  const b = await callApi(without, 'api_callList', ['d1', 'today'], NOW);
  assert.equal(ticks_(a), ticks_(b), 'the same customers are ticked either way');
  assert.equal(a.rows.find(r => r.ref === '222').called, true);
  assert.equal(a.rows.find(r => r.ref === '111').called, false);
  assert.ok(!seen.tables.includes('call_logs'), 'the day\'s calls were not read: ' + seen.tables.join(','));
  const asked = seen.rpcs.filter(([n]) => n === 'called_phones_today');
  assert.equal(asked.length, 1, 'the function is asked once');
  assert.deepEqual(asked[0][1], { p_day: '2026-07-24', p_min: 5 }, 'for today, with the threshold the setting names');
});

test('called today: a number rung from ANOTHER handset ticks for this officer, through the function', async () => {
  const db = await calledDb_(CALLED_PHONES_RPC);
  await callApi(db, 'api_callSync', ['d2', [{ ts: T1, dur: 45, dir: 'out', num: '+255 712 000 002' }]], NOW);   // written another way
  // And a row that arrived with the number as it was typed (the v1 history was imported so): the
  // function hands numbers back AS STORED, and pnorm decides here that this is customer 111.
  db._dump('call_logs').push({ id: 'OLD1', user_id: null, officer: 'IMPORTED', team: 'KONGOWE', phone: '0712 000 001', direction: 'OUT',
    call_date: '2026-07-24', duration: 50, portfolio: true });
  const d = await callApi(db, 'api_callList', ['d1', 'today'], NOW);
  assert.equal(d.rows.find(r => r.ref === '222').called, true, 'pnorm still decides what a number is');
  assert.equal(d.rows.find(r => r.ref === '111').called, true, 'a number stored with blanks in it is the same number');
});

test('called today: the threshold setting travels to the function, and the answer is kept for half a minute', async () => {
  const db = await calledDb_(CALLED_PHONES_RPC);
  db._dump('settings').push({ key: 'CALL_MIN_SECS', value: '20' });
  await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 12, dir: 'out', num: '0712000001' }, { ts: T1, dur: 21, dir: 'out', num: '0712000002' }]], NOW);
  const seen = watch_(db);
  const d = await callApi(db, 'api_callList', ['d1', 'today'], NOW);
  assert.equal(d.rows.find(r => r.ref === '111').called, false, '12 s is under the 20 s the owner set');
  assert.equal(d.rows.find(r => r.ref === '222').called, true);
  assert.equal(seen.rpcs.find(([n]) => n === 'called_phones_today')[1].p_min, 20);
  seen.clear();
  await callApi(db, 'api_callList', ['d1', 'today'], NOW + 10000);
  assert.equal(seen.rpcs.filter(([n]) => n === 'called_phones_today').length, 0, 'inside the half-minute nothing is asked again');
  assert.ok(!seen.tables.includes('call_logs'));
});

test('called today: an officer\'s own new call ticks at once, with no second question to the database', async () => {
  const db = await calledDb_(CALLED_PHONES_RPC);
  await callApi(db, 'api_callList', ['d1', 'today'], NOW);                       // builds the set from the function
  const seen = watch_(db);
  await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 40, dir: 'out', num: '0712000001' }]], NOW + 1000);
  seen.clear();
  const d = await callApi(db, 'api_callList', ['d1', 'today'], NOW + 2000);
  assert.equal(d.rows.find(r => r.ref === '111').called, true, 'merged into the warm set by the sync');
  assert.equal(seen.rpcs.filter(([n]) => n === 'called_phones_today').length, 0);
});

test('called today: a function that is not installed, that throws or that answers a wrong shape falls back to the read, never to nobody ticked', async () => {
  const shapes = {
    'not installed': undefined,
    'throws (a statement timeout)': { called_phones_today: () => { throw new Error('canceling statement due to statement timeout'); } },
    'answers a list, not the value': { called_phones_today: () => ['0712000002'] },
    'answers a value with no phones': { called_phones_today: () => ({ nothing: 1 }) },
    'answers phones that are not a list': { called_phones_today: () => ({ phones: 'oops' }) },
    'answers nothing': { called_phones_today: () => null },
  };
  for (const [name, rpc] of Object.entries(shapes)) {
    const db = await calledDb_(rpc);
    await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 30, dir: 'out', num: '0712000002' }]], NOW);
    const seen = watch_(db);
    const d = await callApi(db, 'api_callList', ['d1', 'today'], NOW);
    assert.equal(d.rows.find(r => r.ref === '222').called, true, name + ': the customer spoken to is still ticked');
    assert.ok(seen.tables.includes('call_logs'), name + ': the day\'s calls were read the old way');
  }
});

test('called today: a function that failed is not asked again for five minutes, and is asked again after', async () => {
  const realNow = Date.now;
  try {
    let asked = 0;
    const db = await calledDb_({ called_phones_today: () => { asked++; throw new Error('boom'); } });
    await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 30, dir: 'out', num: '0712000002' }]], NOW);
    await callApi(db, 'api_callList', ['d1', 'today'], NOW);
    assert.equal(asked, 1);
    await callApi(db, 'api_callList', ['d1', 'today'], NOW + 40000);             // the half-minute is over: the read is rebuilt
    assert.equal(asked, 1, 'but the function is not asked again inside its pause');
    const t0 = realNow();
    Date.now = () => t0 + 6 * 60 * 1000;
    await callApi(db, 'api_callList', ['d1', 'today'], NOW + 80000);
    assert.equal(asked, 2, 'after the pause it is asked once more');
  } finally { Date.now = realNow; }
});

/* THE LAST GOOD SET STANDS IN WHEN THE DATABASE IS ONLY BRIEFLY UNREACHABLE -- 20 Nov 2026 (handbook Part 123).
     "postgress war please; and that shouldnt distract efficiency of system operations" -- the owner

   Three and a half hours after the function landed, the owner's second pg_stat_statements paste showed the OLD read still running as
   often as the function (389 runs beside 386): when the function failed once, every refresh of the next five minutes was the
   heavy read, made when the database was already busy. A failure that is the database being busy or unreachable (isTransient: a
   timeout, a cancelled statement, a full pool, the network) leaves the last good set only OLDER, so for ten minutes it stands in and
   the day's calls are not read. Every other failure is a fault and is answered by the old read, as it always was. */
async function flakyCalled_() {
  const db = await calledDb_(CALLED_PHONES_RPC);
  const real = db.rpc.bind(db), state = { fail: null, asked: 0 };
  db.rpc = (name, args) => {
    if (name !== 'called_phones_today') return real(name, args);
    state.asked++;
    if (!state.fail) return real(name, args);
    const f = state.fail;
    return typeof f === 'function' ? f() : Promise.resolve(f);                  // an error PostgREST RETURNS, or one the client THROWS
  };
  return { db, state };
}
const TIMEOUT_ = { data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } };
/* One clock for both things that keep time: the request's own (what the set's age is counted in) and Date.now (the five-minute pause). */
function clock_() {
  const real = Date.now, t0 = real.call(Date);
  return { at: ms => { Date.now = () => t0 + ms; return NOW + ms; }, restore: () => { Date.now = real; } };
}
const readsOf_ = seen => seen.tables.filter(t => t === 'call_logs').length;

test('called today: when the database is only briefly unreachable the set the instance holds stands in for ten minutes, and the day\'s calls are not read', async () => {
  const c = clock_();
  try {
    const { db, state } = await flakyCalled_();
    await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 30, dir: 'out', num: '0712000002' }]], c.at(0));
    const first = await callApi(db, 'api_callList', ['d1', 'today'], c.at(0));               // the function answers: the set is built
    assert.equal(first.rows.find(r => r.ref === '222').called, true);
    const seen = watch_(db);
    state.fail = TIMEOUT_;
    for (const s of [40, 90, 200, 340, 400, 500]) {                                          // every one is past the half-minute: each used to be the whole day, read page by page
      const d = await callApi(db, 'api_callList', ['d1', 'today'], c.at(s * 1000));
      assert.equal(d.rows.find(r => r.ref === '222').called, true, s + ' s: still ticked');
    }
    assert.equal(readsOf_(seen), 0, 'the day was not read: ' + seen.tables.join(','));
    assert.equal(state.asked, 3, 'the function is asked at 0 s, then at 40 s (it fails: five minutes of pause), then at 340 s (it fails again)');
    const old = await callApi(db, 'api_callList', ['d1', 'today'], c.at(600 * 1000));       // the set is ten minutes old: it no longer stands in
    assert.equal(old.rows.find(r => r.ref === '222').called, true);
    assert.ok(readsOf_(seen) >= 1, 'ten minutes old, the day is read the old way');
    const reads = readsOf_(seen);
    await callApi(db, 'api_callList', ['d1', 'today'], c.at(700 * 1000));
    assert.equal(readsOf_(seen), reads, 'and the set built then stands in again, its ten minutes counted from its own age');
  } finally { c.restore(); }
});

test('called today: twelve minutes of a database that keeps failing cost one read of the day, where each refresh used to cost one', async () => {
  const c = clock_();
  try {
    const { db, state } = await flakyCalled_();
    await callApi(db, 'api_callList', ['d1', 'today'], c.at(0));
    state.fail = TIMEOUT_;
    const seen = watch_(db);
    for (let s = 40; s <= 720; s += 40) await callApi(db, 'api_callList', ['d1', 'today'], c.at(s * 1000));   // 17 requests, each past the half-minute
    const pages = readsOf_(seen);
    assert.ok(pages >= 1 && pages <= 3, 'one read of the day (a page or two), at the one moment the set was ten minutes old: ' + pages);
  } finally { c.restore(); }
});

test('called today: a function that is not installed, refused, or that answers a shape it does not make is a fault, not a bad moment: the old read answers, as it always did', async () => {
  const faults = {
    'not installed (what PostgREST says)': { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.called_phones_today(p_day, p_min) in the schema cache' } },
    'refused': { data: null, error: { code: '42501', message: 'permission denied for function called_phones_today' } },
    'a shape it does not make': { data: { phones: 'oops' }, error: null },
    'nothing at all': { data: null, error: null },
    'a call that throws something that is not a bad moment': () => { throw new Error('boom'); },
  };
  for (const [name, answer] of Object.entries(faults)) {
    const c = clock_();
    try {
      const { db, state } = await flakyCalled_();
      await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 30, dir: 'out', num: '0712000002' }]], c.at(0));
      await callApi(db, 'api_callList', ['d1', 'today'], c.at(0));
      state.fail = answer;
      const seen = watch_(db);
      const d = await callApi(db, 'api_callList', ['d1', 'today'], c.at(40000));
      assert.equal(d.rows.find(r => r.ref === '222').called, true, name + ': ticked all the same');
      assert.ok(readsOf_(seen) >= 1, name + ': the day was read the old way, not served from the set held');
    } finally { c.restore(); }
  }
});

test('called today: every way the database can be briefly unreachable stands in: a returned error, a thrown one, a full pool, the network', async () => {
  const moments = {
    'a statement timeout, returned': TIMEOUT_,
    'a full connection pool, returned': { data: null, error: { code: 'PGRST003', message: 'Timed out acquiring connection from connection pool.' } },
    'a gateway page, returned': { data: null, error: { message: '<!DOCTYPE html><html><title>522: Connection timed out</title>' } },
    'the network, thrown': () => { throw new TypeError('fetch failed'); },
    'a timeout, thrown': () => { throw new Error('canceling statement due to statement timeout'); },
  };
  for (const [name, fail] of Object.entries(moments)) {
    const c = clock_();
    try {
      const { db, state } = await flakyCalled_();
      await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 30, dir: 'out', num: '0712000002' }]], c.at(0));
      await callApi(db, 'api_callList', ['d1', 'today'], c.at(0));
      state.fail = fail;
      const seen = watch_(db);
      const d = await callApi(db, 'api_callList', ['d1', 'today'], c.at(40000));
      assert.equal(d.rows.find(r => r.ref === '222').called, true, name);
      assert.equal(readsOf_(seen), 0, name + ': the day was not read');
    } finally { c.restore(); }
  }
});

/* WHAT THE SECOND READER OF #767 FOUND (handbook Part 126): the stand-in read the threshold on every list request while it stood in; the kind of
   a failure was read back from memory another list might have overwritten; a failure's kind was judged by the reader's loose retry test; and a
   failure that cannot be turned into words made the LIST throw. */
test('called today: while the held set stands in NOTHING is read, the threshold included: the settings read of every list request is gone', async () => {
  const c = clock_();
  try {
    const { db, state } = await flakyCalled_();
    await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 30, dir: 'out', num: '0712000002' }]], c.at(0));
    await callApi(db, 'api_callList', ['d1', 'today'], c.at(0));                             // the function answers: the set is built
    state.fail = TIMEOUT_;
    await callApi(db, 'api_callList', ['d1', 'today'], c.at(40 * 1000));                     // the first bad moment: the function is asked, fails, the held set stands in, five minutes of pause begin
    const seen = watch_(db);
    for (const s of [45, 60, 90, 150, 200, 250, 300]) {                                      // seven lists inside the pause, each past the half-minute
      const d = await callApi(db, 'api_callList', ['d1', 'today'], c.at(s * 1000));
      assert.equal(d.rows.find(r => r.ref === '222').called, true, s + ' s: still ticked');
    }
    const asked = t => seen.tables.filter(x => x === t).length;
    assert.equal(asked('settings'), 0, 'the threshold is not read while the held set stands in: ' + seen.tables.join(','));
    assert.equal(asked('call_logs'), 0, 'nor the day');
    assert.equal(seen.rpcs.filter(([n]) => n === 'called_phones_today').length, 0, 'nor is the function asked');
  } finally { c.restore(); }
});

test('called today: two lists that meet different failures at the same instant each act on THEIR OWN: a bad moment is not turned into a fault by the other list\'s', async () => {
  const c = clock_();
  try {
    const { db, state } = await flakyCalled_();
    await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 30, dir: 'out', num: '0712000002' }]], c.at(0));
    await callApi(db, 'api_callList', ['d1', 'today'], c.at(0));
    const pending = [];
    state.fail = () => new Promise(res => pending.push(res));                                // the function is asked and does not answer yet
    const seen = watch_(db);
    const at = c.at(40 * 1000);
    const a = callApi(db, 'api_callList', ['d1', 'today'], at), b = callApi(db, 'api_callList', ['d1', 'today'], at);     // two lists, both past the half-minute, both asking
    for (let i = 0; i < 400 && pending.length < 2; i++) await new Promise(r => setImmediate(r));
    assert.equal(pending.length, 2, 'both lists asked the function');
    pending[0](TIMEOUT_);                                                                    // the first asked sees a bad moment ...
    pending[1]({ data: null, error: { code: '42501', message: 'permission denied for function called_phones_today' } });   // ... and the second a fault, in the same instant
    const [ra, rb] = await Promise.all([a, b]);
    assert.equal(ra.rows.find(r => r.ref === '222').called, true);
    assert.equal(rb.rows.find(r => r.ref === '222').called, true);
    assert.equal(readsOf_(seen), 1, 'the list that saw a fault read the day the old way, ONCE; the list that saw a bad moment was handed the held set (read back from memory, it would have found the other\'s fault and read the day too): ' + readsOf_(seen));
  } finally { c.restore(); }
});

test('called today: a failure that cannot even be turned into words never fails a list: it is a fault, and the day is read the old way', async () => {
  const unreadable = {
    'a null-prototype object, thrown': () => { throw Object.create(null); },
    'an object whose toString throws, thrown': () => { throw { toString() { throw new Error('x'); } }; },
    'a null-prototype object, returned as the error': { data: null, error: Object.create(null) },
  };
  for (const [name, fail] of Object.entries(unreadable)) {
    const c = clock_();
    try {
      const { db, state } = await flakyCalled_();
      await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 30, dir: 'out', num: '0712000002' }]], c.at(0));
      await callApi(db, 'api_callList', ['d1', 'today'], c.at(0));
      state.fail = fail;
      const seen = watch_(db);
      const d = await callApi(db, 'api_callList', ['d1', 'today'], c.at(40000));
      assert.equal(d.rows.find(r => r.ref === '222').called, true, name + ': the list answered, ticked');
      assert.ok(readsOf_(seen) >= 1, name + ': nobody can say it was a bad moment, so it is a fault: the day is read the old way');
    } finally { c.restore(); }
  }
});

test('called today: a fault whose message merely CONTAINS 502, network or timeout is a fault; PostgREST\'s schema-cache code and a refused connection are bad moments', async () => {
  const faults = {
    'a bad value whose text holds 502': { data: null, error: { code: '22P02', message: 'invalid input syntax for type integer: "15022"' } },
    'a missing column called network_id': { data: null, error: { code: '42703', message: 'column "network_id" does not exist' } },
    'no right on a schema called timeouts': { data: null, error: { code: '42501', message: 'permission denied for schema "timeouts"' } },
    'a bug of ours that mentions a timeout': () => { throw new TypeError("Cannot read properties of undefined (reading 'timeout')"); },
  };
  const moments = {
    'the schema cache is being rebuilt': { data: null, error: { code: 'PGRST002', message: 'Could not query the database for the schema cache. Retrying.' } },
    'a refused connection': () => { throw new Error('connect ECONNREFUSED 10.0.0.1:443'); },
    'a connection that failed (08006)': { data: null, error: { code: '08006', message: 'connection failure' } },
  };
  for (const [kind, table, wantRead] of [['fault', faults, true], ['bad moment', moments, false]]) {
    for (const [name, fail] of Object.entries(table)) {
      const c = clock_();
      try {
        const { db, state } = await flakyCalled_();
        await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 30, dir: 'out', num: '0712000002' }]], c.at(0));
        await callApi(db, 'api_callList', ['d1', 'today'], c.at(0));
        state.fail = fail;
        const seen = watch_(db);
        const d = await callApi(db, 'api_callList', ['d1', 'today'], c.at(40000));
        assert.equal(d.rows.find(r => r.ref === '222').called, true, name);
        if (wantRead) {
          assert.ok(readsOf_(seen) >= 1, kind + ' ' + name + ': the day is read the old way, the held set is not handed out under a log line that says the database was busy');
          const before = readsOf_(seen);
          await callApi(db, 'api_callList', ['d1', 'today'], c.at(90000));                      // inside the five minutes of pause the failure began
          assert.ok(readsOf_(seen) > before, kind + ' ' + name + ': and inside the pause a fault is still answered by the old read: the held set is for bad moments only');
        } else assert.equal(readsOf_(seen), 0, kind + ' ' + name + ': the held set stands in and the day is not read');
      } finally { c.restore(); }
    }
  }
});

/* A FAILED SMALL ANSWER SAYS WHY, IN THE SERVER'S OWN LOG (handbook Part 123): one line for each failure, never on a good answer, nothing
   from the five minutes of pause (the function is not asked then). The words are the database's own: pg_stat_statements cannot say them,
   because a cancelled statement is not in it. */
test('called today: a failed function says why in the server\'s own log, once for each failure, never on a good answer, and says whether a held set stands in', async () => {
  const c = clock_(), lines = [], real = console.warn;
  console.warn = (...a) => lines.push(a.join(' '));
  try {
    const { db, state } = await flakyCalled_();
    await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 30, dir: 'out', num: '0712000002' }]], c.at(0));
    await callApi(db, 'api_callList', ['d1', 'today'], c.at(0));
    assert.deepEqual(lines, [], 'a good answer says nothing');
    state.fail = TIMEOUT_;
    await callApi(db, 'api_callList', ['d1', 'today'], c.at(40000));              // asked, fails: says why
    await callApi(db, 'api_callList', ['d1', 'today'], c.at(90000));              // inside the pause: asks nothing, says nothing
    assert.equal(lines.length, 1, lines.join(' | '));
    assert.equal(lines[0], '[call] called_phones_today did not answer: 57014 canceling statement due to statement timeout -- the database was busy or unreachable: a set held for today stands in, else the day is read the old way');
    state.fail = { data: null, error: { code: '42501', message: 'permission denied for function called_phones_today' } };
    await callApi(db, 'api_callList', ['d1', 'today'], c.at(400000));             // the pause is over: asked, refused
    assert.equal(lines.length, 2);
    assert.equal(lines[1], '[call] called_phones_today did not answer: 42501 permission denied for function called_phones_today -- a fault: the day is read the old way');
    state.fail = { data: { phones: 'oops' }, error: null };
    await callApi(db, 'api_callList', ['d1', 'today'], c.at(800000));             // a shape it does not make
    assert.equal(lines.length, 3);
    assert.equal(lines[2], '[call] called_phones_today did not answer: no error, but an answer of a shape the app does not take -- a fault: the day is read the old way');
  } finally { console.warn = real; c.restore(); }
});

test('errWords: a failure\'s own words on one line, with its code, cut at 160 characters, and a reason when there is no error at all', async () => {
  const { errWords } = await import('../api/_lib/supabase.js');
  assert.equal(errWords(null), 'no error, but an answer of a shape the app does not take');
  assert.equal(errWords({ code: '57014', message: 'canceling\n  statement   due to statement timeout' }), '57014 canceling statement due to statement timeout');
  assert.equal(errWords(new TypeError('fetch failed')), 'fetch failed');
  assert.equal(errWords('plain text'), 'plain text');
  const long = errWords({ code: 'PGRST003', message: '<!DOCTYPE html>' + 'x'.repeat(500) });
  assert.equal(long.length, 160, 'cut at 160');
  assert.ok(long.startsWith('PGRST003 <!DOCTYPE html>x'));
  assert.ok(!/\n/.test(errWords({ message: 'a\r\nb\nc' })), 'one line');
});

test('called today: an instance with no set yet reads the day once when the database is busy, and that set then stands in', async () => {
  const c = clock_();
  try {
    const { db, state } = await flakyCalled_();
    state.fail = TIMEOUT_;
    await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 30, dir: 'out', num: '0712000002' }]], c.at(0));
    const seen = watch_(db);
    const a = await callApi(db, 'api_callList', ['d1', 'today'], c.at(0));
    assert.equal(a.rows.find(r => r.ref === '222').called, true);
    const reads = readsOf_(seen);
    assert.ok(reads >= 1, 'no set at all: the day is read, as before');
    for (const s of [40, 200, 400, 500]) await callApi(db, 'api_callList', ['d1', 'today'], c.at(s * 1000));
    assert.equal(readsOf_(seen), reads, 'and then not again for ten minutes');
  } finally { c.restore(); }
});

test('called today: an officer\'s own new call still ticks while the held set stands in', async () => {
  const c = clock_();
  try {
    const { db, state } = await flakyCalled_();
    await callApi(db, 'api_callList', ['d1', 'today'], c.at(0));
    state.fail = TIMEOUT_;
    await callApi(db, 'api_callList', ['d1', 'today'], c.at(40000));
    await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 40, dir: 'out', num: '0712000001' }]], c.at(60000));
    const seen = watch_(db);
    const d = await callApi(db, 'api_callList', ['d1', 'today'], c.at(70000));
    assert.equal(d.rows.find(r => r.ref === '111').called, true, 'merged into the held set by the sync');
    assert.equal(readsOf_(seen), 0);
  } finally { c.restore(); }
});

test('called today: a clock that went backwards never makes a held set younger than it is', async () => {
  const c = clock_();
  try {
    const { db, state } = await flakyCalled_();
    await callApi(db, 'api_callList', ['d1', 'today'], c.at(300000));            // built five minutes "in"
    state.fail = TIMEOUT_;
    const seen = watch_(db);
    await callApi(db, 'api_callList', ['d1', 'today'], c.at(100000));            // the request's clock is EARLIER than the set's own
    assert.ok(readsOf_(seen) >= 1, 'a set from the future is not trusted: the day is read');
  } finally { c.restore(); }
});

test('called today: yesterday\'s set never stands in', async () => {
  // A set built at 23:55 EAT is seven minutes old at 00:02 and still never serves the new day.
  const c = clock_(), late = Date.parse('2026-07-24T20:55:00Z');
  try {
    const { db, state } = await flakyCalled_();
    await callApi(db, 'api_callList', ['d1', 'today'], late);
    state.fail = TIMEOUT_;
    const seen = watch_(db);
    await callApi(db, 'api_callList', ['d1', 'today'], late + 7 * 60 * 1000);
    assert.ok(readsOf_(seen) >= 1, 'another day: the table is read');
  } finally { c.restore(); }
});

test('called today: a set built at another threshold still stands in: the threshold is read from the same busy database, and comparing it would send the heavy read', async () => {
  const c = clock_();
  try {
    const { db, state } = await flakyCalled_();
    await callApi(db, 'api_callList', ['d1', 'today'], c.at(0));
    db._dump('settings').push({ key: 'CALL_MIN_SECS', value: '20' });            // the owner raised it while the set was held at 5 s
    state.fail = TIMEOUT_;
    const seen = watch_(db);
    await callApi(db, 'api_callList', ['d1', 'today'], c.at(40000));
    assert.equal(readsOf_(seen), 0, 'for the ten minutes it is the set it was: the day is not read');
  } finally { c.restore(); }
});

test('called today: a quiet day is an empty answer from the function, not a reason to read the table', async () => {
  const db = await calledDb_(CALLED_PHONES_RPC);
  const seen = watch_(db);
  const d = await callApi(db, 'api_callList', ['d1', 'today'], NOW);
  assert.ok(d.rows.length > 0 && d.rows.every(r => r.called === false));
  assert.ok(!seen.tables.includes('call_logs'));
});

/* THE PHONE INDEX READS SIX COLUMNS OF AN EXPECTED SHEET, not thirty (20 Nov 2026, the Postgres war).
   Today's and tomorrow's sheets are read whole, all teams, for every index a server instance builds; the index adds a customer's
   number and a guarantor's and nothing else of the row. The list is opt-in on latestSnapshot and this caller names it: a column
   left out would give a customer no name or a guarantor no number in this index only, and the fake database honours the
   projection, so each of the six is held here by a call that needs it. The window's own function is NOT installed in these
   tests, so only the two sheet reads feed the index. */
const SHEET_COLS_ = 'ref, full_name, contact, guarantor_name, guarantor_contact, team, upload_batch, created_at';
async function sheetIndexDb_() {
  const t = makeTables();
  t.repayment_snapshots.push(
    { ref: '445', full_name: 'KESHO GEE', contact: '0712000005', guarantor_name: 'G KESHO', guarantor_contact: '0713000009', team: 'KONGOWE', payment_expected: 650, arrears: 0, todays_status: '', due_summary: '', snapshot_type: 'tomorrow', snapshot_date: '2026-07-24', upload_batch: 'b2', created_at: '2026-07-24T04:00:00Z' });
  const { _clearWidgetCache } = await import('../api/_lib/call-core.js');
  _clearWidgetCache();
  const db = fakeDb(t);
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  return db;
}
test('phone index: the two expected sheets are read for six columns (and the two that decide which upload wins), never every column', async () => {
  const db = await sheetIndexDb_();
  const seen = [];
  const from = db.from.bind(db);
  db.from = name => {
    const q = from(name);
    if (name !== 'repayment_snapshots') return q;
    const sel = q.select.bind(q);
    q.select = cols => { seen.push(String(cols)); return sel(cols); };
    return q;
  };
  await callApi(db, 'api_callSync', ['d1', [{ ts: T1, dur: 30, dir: 'out', num: '0712000001' }]], NOW);
  const sheets = seen.filter(c => c !== 'snapshot_date');
  assert.deepEqual(sheets, [SHEET_COLS_, SHEET_COLS_], 'today\'s sheet and tomorrow\'s, each with exactly those columns: ' + JSON.stringify(sheets));
  assert.ok(!seen.includes('*'), 'no read of a sheet takes every column');
});
test('phone index: a customer AND a guarantor on today\'s or tomorrow\'s sheet are recognised, with their names, refs and the sheet\'s category', async () => {
  const db = await sheetIndexDb_();
  const r = await callApi(db, 'api_callSync', ['d1', [
    { ts: T1, dur: 40, dir: 'out', num: '0712000001' },           // today's customer
    { ts: T1 + 1000, dur: 40, dir: 'out', num: '0713000001' },    // today's customer's guarantor
    { ts: T1 + 2000, dur: 40, dir: 'out', num: '0712000005' },    // tomorrow's customer
    { ts: T1 + 3000, dur: 40, dir: 'out', num: '0713000009' },    // tomorrow's customer's guarantor
    { ts: T1 + 4000, dur: 40, dir: 'out', num: '0799999999' },    // nobody
  ]], NOW);
  assert.equal(r.portfolio, 4);
  assert.equal(r.nonPortfolio, 1);
  const logs = db._dump('call_logs');
  const by = n => logs.find(l => l.phone === pnorm(n));
  assert.equal(by('0712000001').match_type, 'CUSTOMER');
  assert.equal(by('0712000001').customer, 'AMINA H', 'the name comes with the number');
  assert.equal(by('0712000001').ref, '111');
  assert.equal(by('0713000001').match_type, 'GUARANTOR');
  assert.equal(by('0713000001').customer, 'G ONE', 'a guarantor is found by their own number and named by their own name');
  assert.equal(by('0713000001').ref, '111', 'and belongs to the customer\'s ref');
  assert.equal(by('0712000005').match_type, 'CUSTOMER');
  assert.equal(by('0712000005').customer, 'KESHO GEE');
  assert.equal(by('0713000009').match_type, 'GUARANTOR');
  assert.equal(by('0713000009').customer, 'G KESHO');
  assert.equal(by('0713000009').ref, '445');
  for (const n of ['0712000001', '0713000001', '0712000005', '0713000009']) assert.equal(by(n).category, 'EXPECTED', n + ' is on an expected sheet');
});

/* =========================================================================================
   FOLLOW-UP PHOTOS -- the two camera buttons on a sheet (handbook Part 221, db/RUN-ME-106).
   "(6) followup photo capture (customer + guarantor, reusing HOPE Loan's own camera code) plus
   comments." -- the owner, 12 Dec 2026, the tasking, item 6.

   api_callFollowupPhotoAdd stores one; api_callFollowupPhotoList is the small list of metadata
   alone (for refreshing the sheet after a capture); api_callFollowupPhotoGet is the one full
   photo, on a tap. The FIRST render of the list rides on api_callComments -- its fourth parallel
   read, beside the history, the complaints and the location pin -- so opening a sheet never
   pays a trip of its own for this unless a camera button is actually pressed. */
const PHOTO = 'data:image/jpeg;base64,' + Buffer.from('a tiny jpeg for the test').toString('base64');
const PHOTO_G = 'data:image/png;base64,' + Buffer.from('a guarantor tiny png for the test').toString('base64');
const BIG_PHOTO = 'data:image/jpeg;base64,' + Buffer.from('x'.repeat(400 * 1024)).toString('base64'); // 400KB decoded, over the 350KB backstop

test('Photo: a customer photo is stored, and the card\'s own history carries it with who, when and how big', async () => {
  const db = await registeredDb();
  const r = await callApi(db, 'api_callFollowupPhotoAdd', ['d1', { ref: '111', team: 'KONGOWE', party: 'C', photo: PHOTO }], NOW);
  assert.equal(r.ok, true); assert.equal(r.stored, true); assert.equal(r.party, 'C');
  const row = db._dump('followup_photos').find(x => x.ref === '111');
  assert.equal(row.party, 'C'); assert.equal(row.team, 'KONGOWE'); assert.equal(row.taken_by, 'JUMA ISSA');
  assert.equal(row.photo, PHOTO); assert.equal(row.photo_bytes, Buffer.from('a tiny jpeg for the test').length);
  assert.equal(Date.parse(row.taken_at), NOW);
  const c = await callApi(db, 'api_callComments', ['d1', '111'], NOW + 1000);
  assert.equal(c.ok, true); assert.equal(c.photosReady, true);
  assert.equal(c.photos.length, 1); assert.equal(c.photos[0].party, 'C'); assert.equal(c.photos[0].by, 'JUMA ISSA');
  assert.equal(c.photos[0].bytes, row.photo_bytes);
  assert.match(c.photos[0].at, /^2026-07-24 \d\d:\d\d$/, 'stamped on the EAT clock, like the history beside it');
  assert.ok(!('photo' in c.photos[0]), 'the card\'s history carries only the metadata, never the picture itself');
});

test('Photo: a customer\'s and a guarantor\'s photos are SEPARATE rows, and a SECOND customer photo does not replace the first -- append-only, like the follow-up log', async () => {
  const db = await registeredDb();
  // Three DIFFERENT sizes, in a NON-palindromic order (1, 2, 3): a reversed read is distinguishable
  // from the insertion order even though the party sequence (C, G, C) alone happens to read the
  // same either way -- the first form of this test asserted only the party sequence and so could
  // not actually see "newest first" broken into "oldest first" (handbook Part 221).
  const p1 = 'data:image/jpeg;base64,' + Buffer.from('a').toString('base64');
  const p2 = 'data:image/png;base64,' + Buffer.from('bb').toString('base64');
  const p3 = 'data:image/jpeg;base64,' + Buffer.from('ccc').toString('base64');
  await callApi(db, 'api_callFollowupPhotoAdd', ['d1', { ref: '111', team: 'KONGOWE', party: 'C', photo: p1 }], NOW);
  await callApi(db, 'api_callFollowupPhotoAdd', ['d1', { ref: '111', team: 'KONGOWE', party: 'G', photo: p2 }], NOW + 1000);
  await callApi(db, 'api_callFollowupPhotoAdd', ['d1', { ref: '111', team: 'KONGOWE', party: 'C', photo: p3 }], NOW + 2000);
  const rows = db._dump('followup_photos').filter(x => x.ref === '111');
  assert.equal(rows.length, 3, 'three visits, three rows -- unlike the one-row-per-party location pin');
  assert.deepEqual(rows.map(x => x.party).sort(), ['C', 'C', 'G']);
  const c = await callApi(db, 'api_callComments', ['d1', '111'], NOW + 3000);
  assert.equal(c.photos.length, 3);
  assert.deepEqual(c.photos.map(p => p.party), ['C', 'G', 'C'], 'newest first, by party');
  assert.deepEqual(c.photos.map(p => p.bytes), [3, 2, 1], 'newest first, by size -- proves the order itself, not only the party label');
  const other = await callApi(db, 'api_callComments', ['d1', '222'], NOW + 4000);
  assert.deepEqual(other.photos, [], 'another customer has none');
});

test('Photo: a party that is not C or G is read as the customer, as the location pin already does', async () => {
  const db = await registeredDb();
  const r = await callApi(db, 'api_callFollowupPhotoAdd', ['d1', { ref: '111', team: 'KONGOWE', party: 'X', photo: PHOTO }], NOW);
  assert.equal(r.party, 'C');
  assert.equal(db._dump('followup_photos')[0].party, 'C');
});

test('Photo: refused -- not a real photo, too big, no ref, not the officer\'s team, no registered handset -- and nothing refused is ever stored', async () => {
  const db = await registeredDb();
  for (const badPhoto of ['', 'not-a-data-url', 'data:image/gif;base64,QQ==', 'data:image/jpeg;base64,']) {
    assert.deepEqual(await callApi(db, 'api_callFollowupPhotoAdd', ['d1', { ref: '111', team: 'KONGOWE', photo: badPhoto }], NOW), { ok: false, error: 'BAD_PHOTO' });
  }
  assert.deepEqual(await callApi(db, 'api_callFollowupPhotoAdd', ['d1', { ref: '111', team: 'KONGOWE', photo: BIG_PHOTO }], NOW), { ok: false, error: 'PHOTO_TOO_LARGE' });
  assert.deepEqual(await callApi(db, 'api_callFollowupPhotoAdd', ['d1', { ref: '', team: 'KONGOWE', photo: PHOTO }], NOW), { ok: false, error: 'NO_REF' });
  // Juma works KONGOWE; ref 333 belongs to MBAGALA, as the location pin's own test fixes it.
  assert.deepEqual(await callApi(db, 'api_callFollowupPhotoAdd', ['d1', { ref: '333', team: 'MBAGALA', photo: PHOTO }], NOW), { ok: false, error: 'NOT_YOUR_TEAM' });
  assert.deepEqual(await callApi(db, 'api_callFollowupPhotoAdd', ['d1', { ref: '333', team: '', photo: PHOTO }], NOW), { ok: false, error: 'NOT_YOUR_TEAM' });
  assert.deepEqual(await callApi(db, 'api_callFollowupPhotoAdd', ['nobody', { ref: '111', team: 'KONGOWE', photo: PHOTO }], NOW), { ok: false, error: 'DEVICE_NOT_REGISTERED' });
  assert.deepEqual(await callApi(db, 'api_callFollowupPhotoAdd', [], NOW), { ok: false, error: 'DEVICE_NOT_REGISTERED' });
  assert.equal(db._dump('followup_photos').length, 0, 'nothing refused was stored');
});

test('Photo before the migration: the sheet opens as before, the list and a get both say pending or not found, never an error -- and it stops asking after five minutes', async () => {
  const t = makeTables();
  const db = fakeDb(t, { missingTables: ['followup_photos'] });
  await callApi(db, 'api_callRegister', ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  assert.deepEqual(await callApi(db, 'api_callFollowupPhotoAdd', ['d1', { ref: '111', team: 'KONGOWE', photo: PHOTO }], NOW), { ok: true, stored: false, pending: 'MIGRATION' });
  assert.deepEqual(await callApi(db, 'api_callFollowupPhotoList', ['d1', { ref: '111' }], NOW), { ok: true, items: [] });
  assert.deepEqual(await callApi(db, 'api_callFollowupPhotoGet', ['d1', { id: 'whatever' }], NOW), { ok: false, error: 'NOT_FOUND' });
  const c = await callApi(db, 'api_callComments', ['d1', '111'], NOW);
  assert.equal(c.ok, true, 'the history still loads'); assert.deepEqual(c.photos, []); assert.equal(c.photosReady, false);
  // And it stops asking: the table is known to be absent, so the next card pays nothing for it.
  const asked = [];
  const from = db.from.bind(db); db.from = n => { asked.push(n); return from(n); };
  await callApi(db, 'api_callComments', ['d1', '222'], NOW + 30000);
  assert.ok(!asked.includes('followup_photos'), 'not asked again inside five minutes');
  await callApi(db, 'api_callComments', ['d1', '222'], NOW + 6 * 60000);
  assert.ok(asked.includes('followup_photos'), 'asked again after five, so the migration is noticed without a redeploy');
});

test('Photo: a camera button costs sync, boot and every list NOTHING -- opening a sheet pays exactly ONE read, as the fourth parallel read of the history call', async () => {
  const db = await registeredDb();
  const asked = [];
  const from = db.from.bind(db); db.from = n => { asked.push(n); return from(n); };
  await callApi(db, 'api_callBoot', ['d1'], NOW);
  for (const v of ['today', 'tomorrow', 'defaulters']) await callApi(db, 'api_callList', ['d1', v], NOW);
  await callApi(db, 'api_callSync', ['d1', [{ phone: '0712000001', date: '2026-07-24', ts: 1, duration: 60, outcome: 'CONNECTED' }]], NOW);
  await callApi(db, 'api_callDailySummary', ['d1'], NOW);
  assert.ok(!asked.includes('followup_photos'), 'boot, lists, sync and the strip never touch it');
  await callApi(db, 'api_callComments', ['d1', '111'], NOW);
  assert.equal(asked.filter(n => n === 'followup_photos').length, 1, 'one keyed read per card opening');
});

test('api_callFollowupPhotoList on its own: just the metadata, never the picture, and no other table rides with it', async () => {
  const db = await registeredDb();
  await callApi(db, 'api_callFollowupPhotoAdd', ['d1', { ref: '111', team: 'KONGOWE', party: 'C', photo: PHOTO }], NOW);
  await callApi(db, 'api_callFollowupPhotoAdd', ['d1', { ref: '111', team: 'KONGOWE', party: 'G', photo: PHOTO_G }], NOW + 1000);
  const asked = [];
  const from = db.from.bind(db); db.from = n => { asked.push(n); return from(n); };
  const r = await callApi(db, 'api_callFollowupPhotoList', ['d1', { ref: '111' }], NOW + 2000);
  assert.equal(r.ok, true); assert.equal(r.items.length, 2);
  assert.deepEqual(r.items.map(x => x.party), ['G', 'C'], 'newest first');
  assert.ok(!r.items.some(x => 'photo' in x), 'the list alone never carries the picture');
  assert.ok(asked.includes('followup_photos'), 'reads the photos table');
  for (const other of ['followup_comments', 'complaints', 'customer_locations']) {
    assert.ok(!asked.includes(other), 'narrower than opening the card: no ' + other + ' read');
  }
  assert.deepEqual(await callApi(db, 'api_callFollowupPhotoList', ['d1', { ref: '' }], NOW), { ok: false, error: 'NO_REF' });
  assert.deepEqual(await callApi(db, 'api_callFollowupPhotoList', ['nobody', { ref: '111' }], NOW), { ok: false, error: 'DEVICE_NOT_REGISTERED' });
});

test('api_callFollowupPhotoGet: the one full photo comes back on a tap, by its id alone, exactly as it was sent', async () => {
  const db = await registeredDb();
  await callApi(db, 'api_callFollowupPhotoAdd', ['d1', { ref: '111', team: 'KONGOWE', party: 'C', photo: PHOTO }], NOW);
  const list = await callApi(db, 'api_callFollowupPhotoList', ['d1', { ref: '111' }], NOW + 1000);
  const id = list.items[0].id;
  assert.ok(id, 'the fake database still fills a generated id on insert');
  const g = await callApi(db, 'api_callFollowupPhotoGet', ['d1', { id }], NOW + 2000);
  assert.equal(g.ok, true); assert.equal(g.party, 'C'); assert.equal(g.photo, PHOTO); assert.equal(g.by, 'JUMA ISSA');
  assert.match(g.at, /^2026-07-24 \d\d:\d\d$/, 'the moment it was TAKEN, not the moment it was viewed');
  assert.deepEqual(await callApi(db, 'api_callFollowupPhotoGet', ['d1', { id: '' }], NOW), { ok: false, error: 'NO_ID' });
  assert.deepEqual(await callApi(db, 'api_callFollowupPhotoGet', ['d1', {}], NOW), { ok: false, error: 'NO_ID' });
  assert.deepEqual(await callApi(db, 'api_callFollowupPhotoGet', ['d1', { id: 'gen-999999' }], NOW), { ok: false, error: 'NOT_FOUND' });
  assert.deepEqual(await callApi(db, 'api_callFollowupPhotoGet', ['nobody', { id }], NOW), { ok: false, error: 'DEVICE_NOT_REGISTERED' });
});

test('Photo: follows the docket, like every note and pin on the same card -- taken on one loan of a customer, found on every loan of theirs', async () => {
  const db = await docketDb_();
  await callApi(db, 'api_callFollowupPhotoAdd', ['d1', { ref: L1, team: 'KONGOWE', party: 'C', photo: PHOTO }], NOW);
  assert.equal(db._dump('followup_photos')[0].docket_key, '2217110984', 'filed under the customer\'s docket key, not the one loan\'s ref');
  const c = await callApi(db, 'api_callComments', ['d1', L2], NOW + 1000);
  assert.equal(c.photos.length, 1, 'the second loan\'s card has the photo taken on the first');
  assert.equal(c.photos[0].party, 'C');
  const otherRef = await callApi(db, 'api_callComments', ['d1', OTHER], NOW + 2000);
  assert.deepEqual(otherRef.photos, [], 'another customer\'s docket has none');
});

test('Photo before the docket migration: stored and read by ref exactly as before, no error, no empty card', async () => {
  const db = await docketDb_({ missingColumns: { followup_photos: ['docket_key'] } });
  const r = await callApi(db, 'api_callFollowupPhotoAdd', ['d1', { ref: L1, team: 'KONGOWE', party: 'C', photo: PHOTO }], NOW);
  assert.equal(r.ok, true); assert.equal(r.stored, true);
  assert.equal(db._dump('followup_photos')[0].docket_key, undefined, 'the column is not written');
  const c1 = await callApi(db, 'api_callComments', ['d1', L1], NOW + 1000);
  assert.equal(c1.photos.length, 1, 'found by ref, as it always was');
  const c2 = await callApi(db, 'api_callComments', ['d1', L2], NOW + 1000);
  assert.deepEqual(c2.photos, [], 'and not yet across loans');
});
