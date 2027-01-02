/* ONE PERSON ON TWO PHONES, EACH SIGNED IN WITH A DIFFERENT NUMBER.

     "multiple login in different device shouldnt logout another user if they used another no to login"
     "and if one does so like a recovery officer - the no of portifolio calls at presentation will combine? (i want so)"   -- the owner, 2 Jan 2027

     "yes combine them in ripoti and call reports too"                                                              -- the owner, 2 Jan 2027

   Made-up book: one recovery officer with an access code of their own, signing in on phone one with one number and on phone two with another, then ringing
   customers from both. What is held: neither sign-in takes the other away; the Presentation's HOPE Calls board shows ONE line for the person, with the calls
   of both phones added up and a customer rung from both phones counted once in the day; Ripoti and Call Reports say the same, as ONE line (db/RUN-ME-140
   counts the customer once; without it the line adds both up); and the one case that does release a sign-in (the SAME number, or the SAME phone) stays as
   it was. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';
import { CALL_BOARD_RPC, CALL_REPORT_RPC, CALL_REPORT_SAME_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callApi, reportCoreForPortal } = await import('../api/_lib/call-core.js');
const { portalApi } = await import('../api/_lib/portal-core.js');

const NOW = Date.parse('2026-07-24T09:00:00Z');     // Friday noon in East Africa
const AT = Date.parse('2026-07-24T07:00:00Z');      // this morning
const ADMIN = { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['present', 'dashboard'] };
const ONE = '0788000001', TWO = '0788000002';       // the two numbers the one person signs in with

const snap = (ref, contact, guarantor) => ({ ref, full_name: 'CUSTOMER ' + ref, contact, guarantor_name: guarantor ? 'GUARANTOR ' + ref : '', guarantor_contact: guarantor || '',
  team: 'KONGOWE', payment_expected: 1000, arrears: 0, todays_status: 'UNPAID', due_summary: '2/6', snapshot_type: 'today', snapshot_date: '2026-07-24', upload_batch: 'b1', created_at: '2026-07-24T04:00:00Z' });

const tables = () => ({
  teams: [{ team: 'KONGOWE', opm: null, recovery: 'REC OFFICER', gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'KON123' }],
  access_codes: [
    { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: [] },
    { code: 'REC1', name: 'REC OFFICER', role: 'Recovery Officer', teams: ['KONGOWE'], tabs: [] },
  ],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  repayment_snapshots: [snap('111', '0712000001', '0713000001'), snap('222', '0712000002'), snap('333', '0712000003')],
  defaulter_snapshots: [], followup_status: [], followup_comments: [], loans: [], call_users: [], call_logs: [], received_payments: [], staff_registry: [], roles: [], audit_log: [],
});

const signIn = (db, dev, phone) => callApi(db, 'api_callRegister', [dev, '', '', 'REC1', phone], NOW);
const boot = (db, dev) => callApi(db, 'api_callBoot', [dev], NOW);
const call = (number, minutes) => ({ ts: AT + minutes * 60000, dur: 30, dir: 'out', num: number, outcome: 'CONNECTED' });
const sync = (db, dev, calls) => callApi(db, 'api_callSync', [dev, calls], NOW);
const handsets = db => db._dump('call_users');
const row = (db, dev) => handsets(db).find(r => r.device_id === dev);

test('a second phone with ANOTHER number takes nothing away from the first: both stay signed in, each as its own sign-in of the one person', async () => {
  const db = fakeDb(tables(), { rpc: CALL_BOARD_RPC });
  assert.equal((await signIn(db, 'phone-one', ONE)).ok, true);
  assert.equal((await signIn(db, 'phone-two', TWO)).ok, true);
  assert.equal((await signIn(db, 'phone-one', ONE)).ok, true, 'the first signing in again does not take the second away either');
  assert.equal((await boot(db, 'phone-one')).ok, true, 'phone one is still signed in');
  assert.equal((await boot(db, 'phone-two')).ok, true, 'phone two is signed in');
  assert.deepEqual(handsets(db).map(r => r.name), ['REC OFFICER', 'REC OFFICER'], 'two sign-ins, one name');
  assert.ok(row(db, 'phone-one') && row(db, 'phone-two'), 'each phone keeps its own');
});

test('the SAME number on another phone moves the sign-in (one number, one sign-in), and a phone that signs in as another person lets the first person go: unchanged', async () => {
  const db = fakeDb(tables());
  await signIn(db, 'phone-one', ONE);
  await signIn(db, 'phone-two', ONE);
  assert.equal((await boot(db, 'phone-two')).ok, true);
  const gone = await boot(db, 'phone-one');
  assert.deepEqual([gone.ok, gone.error], [false, 'DEVICE_NOT_REGISTERED'], 'the same number moved to phone two, so phone one asks to sign in again');
  assert.equal(handsets(db).length, 1);
});

test('THE PRESENTATION ADDS THE TWO PHONES UP: one line for the person, a customer rung from both phones counted once in the day', async () => {
  const db = fakeDb(tables(), { rpc: CALL_BOARD_RPC });
  await signIn(db, 'phone-one', ONE);
  await signIn(db, 'phone-two', TWO);
  // phone one: customer 111 and customer 222; phone two: customer 111 AGAIN, customer 111's guarantor, and customer 333
  assert.equal((await sync(db, 'phone-one', [call('0712000001', 0), call('0712000002', 5)])).portfolio, 2);
  assert.equal((await sync(db, 'phone-two', [call('0712000001', 10), call('0713000001', 15), call('0712000003', 20)])).portfolio, 3);
  const board = await portalApi(db, ADMIN, 'officerBoards', {}, NOW);
  for (const [label, list] of [['today', board.callToday], ['the week', board.callWeek]]) {
    const mine = list.filter(r => r.agent === 'REC OFFICER');
    assert.equal(mine.length, 1, label + ': one line for the person, not one a phone');
    assert.equal(mine[0].unit, 'RECOVERY');
    assert.equal(mine[0].pfCalls, 4, label + ': 0712000001, 0712000002, 0713000001 and 0712000003 spoken to (the first one rung from both phones is one)');
    assert.equal(mine[0].pfDials, 5, label + ': every dial of both phones');
    assert.equal(mine[0].duration, 150, label + ': portfolio talk of both phones');
  }
});

test('A FIELD OFFICER on two phones (team code and staff ID): both stay signed in, and the Presentation adds them into one line, a customer rung from both counted once', async () => {
  const book = tables();
  book.staff_registry = [{ id: 'DFO/001/2026', name: 'ONE OFFICER', status: 'Active', role: 'Field Officer - KONGOWE', zone: null, phone: null }];
  const db = fakeDb(book, { rpc: CALL_BOARD_RPC });
  for (const [dev, phone] of [['phone-a', ONE], ['phone-b', TWO]]) assert.equal((await callApi(db, 'api_callRegister', [dev, '', '', '', phone, 'KON123', 'DFO/001/2026'], NOW)).ok, true, dev);
  assert.equal((await boot(db, 'phone-a')).ok, true);
  assert.equal((await boot(db, 'phone-b')).ok, true);
  await sync(db, 'phone-a', [call('0712000001', 0), call('0712000002', 5)]);
  await sync(db, 'phone-b', [call('0712000001', 10)]);
  const board = await portalApi(db, ADMIN, 'officerBoards', {}, NOW);
  const mine = board.callToday.filter(r => r.agent === 'ONE OFFICER');
  assert.equal(mine.length, 1, 'one line for the officer');
  assert.deepEqual([mine[0].pfCalls, mine[0].pfDials], [2, 3], 'two customers spoken to (the shared one once), three dials');
});

/* RIPOTI (the phone's report) AND CALL REPORTS (the portal's): the same person, one line. */
const DAY = '2026-07-24';
const ripoti = (db, dev) => callApi(db, 'api_callReport', [dev, DAY, DAY], NOW);
const callReports = db => reportCoreForPortal(db, ADMIN, { from: DAY, to: DAY }, NOW);
const linesOf = (rep, name) => rep.users.filter(u => u.name === name);
const figures = u => ({ pfCalls: u.pfCalls, pfDials: u.pfDials, dials: u.dials, talk: u.duration, customers: u.uniqCustomers });
const LEADER_CALLS = async db => {
  await signIn(db, 'phone-one', ONE);
  await signIn(db, 'phone-two', TWO);
  await sync(db, 'phone-one', [call('0712000001', 0), call('0712000002', 5)]);
  await sync(db, 'phone-two', [call('0712000001', 10), call('0713000001', 15), call('0712000003', 20)]);
};
const watch = db => { const tried = []; const real = db.rpc.bind(db); db.rpc = (name, args) => { tried.push(name); return real(name, args); }; return tried; };

test('RIPOTI AND CALL REPORTS SHOW ONE LINE for a leader on two phones, a customer rung from both counted once, with the Presentation figures', async () => {
  const db = fakeDb(tables(), { rpc: { ...CALL_BOARD_RPC, ...CALL_REPORT_SAME_RPC } });
  await LEADER_CALLS(db);
  const board = (await portalApi(db, ADMIN, 'officerBoards', {}, NOW)).callToday.find(r => r.agent === 'REC OFFICER');
  for (const [label, rep] of [['Ripoti, asked from phone one', await ripoti(db, 'phone-one')], ['Ripoti, asked from phone two', await ripoti(db, 'phone-two')], ['Call Reports', await callReports(db)]]) {
    const mine = linesOf(rep, 'REC OFFICER');
    assert.equal(mine.length, 1, label + ': one line for the person, not one a phone');
    assert.deepEqual(figures(mine[0]), { pfCalls: 4, pfDials: 5, dials: 5, talk: 150, customers: 3 }, label);
    assert.deepEqual([mine[0].pfCalls, mine[0].pfDials, mine[0].duration], [board.pfCalls, board.pfDials, board.duration], label + ': as the Presentation says it');
    assert.deepEqual([rep.totals.pfCalls, rep.totals.pfDials], [4, 5], label + ': the totals add up the same');
    assert.equal(rep.byDay.filter(d => d.officer === 'REC OFFICER').length, 1, label + ': one row for the person that day');
    assert.equal(rep.teams.length, 1, label + ': the calls sit on one team');
    assert.equal(rep.teams[0].pfCalls, 4, label + ': the team counts the customer once too');
  }
});

test('WITHOUT db/RUN-ME-140 the line is still one and adds both phones up (a customer rung from both is two), and the missing function is asked for once', async () => {
  const db = fakeDb(tables(), { rpc: { ...CALL_BOARD_RPC, ...CALL_REPORT_RPC } });
  await LEADER_CALLS(db);
  const tried = watch(db), people = () => tried.filter(n => n === 'call_report_rollup_people').length;
  const first = await ripoti(db, 'phone-one');
  const after = people();
  assert.ok(after >= 1 && after <= 2, 'the first report asks once for each of its two passes at most (its own, and the company pass of the role averages): ' + after);
  for (const rep of [first, await ripoti(db, 'phone-one'), await callReports(db)]) {
    const mine = linesOf(rep, 'REC OFFICER');
    assert.equal(mine.length, 1, 'one line');
    assert.deepEqual(figures(mine[0]), { pfCalls: 5, pfDials: 5, dials: 5, talk: 150, customers: 4 });
  }
  assert.equal(people(), after, 'and not asked again for five minutes');
  assert.ok(tried.includes('call_report_rollup'), 'the function it always had answers');
});

test('ON A BOOK WITH NO GROUPED FUNCTION (the row read) the person is still one line, a customer counted once', async () => {
  const db = fakeDb(tables(), { rpc: CALL_BOARD_RPC });
  await LEADER_CALLS(db);
  const mine = linesOf(await ripoti(db, 'phone-one'), 'REC OFFICER');
  assert.equal(mine.length, 1);
  assert.deepEqual(figures(mine[0]), { pfCalls: 4, pfDials: 5, dials: 5, talk: 150, customers: 3 });
});

test('A leader whose second phone stands on a team outside their own scope still sees every call of theirs on their one line', async () => {
  const book = tables();
  book.teams.push({ team: 'MBEZI', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'MBZ123' });
  const db = fakeDb(book, { rpc: { ...CALL_BOARD_RPC, ...CALL_REPORT_SAME_RPC } });
  await signIn(db, 'phone-one', ONE);
  await sync(db, 'phone-one', [call('0712000001', 0)]);
  assert.equal((await callApi(db, 'api_callRegister', ['phone-two', '', 'MBEZI', 'REC1', TWO], NOW + 60000)).ok, true);
  await callApi(db, 'api_callSync', ['phone-two', [call('0788999999', 30)]], NOW + 120000);   // used last: the line stands on its team
  assert.equal(row(db, 'phone-two').team, 'MBEZI');
  for (const dev of ['phone-one', 'phone-two']) {
    const mine = linesOf(await ripoti(db, dev), 'REC OFFICER');
    assert.equal(mine.length, 1, dev + ': one line');
    assert.equal(mine[0].pfCalls, 1, dev + ': the call made on the first phone is theirs from either phone');
  }
});

test('A FIELD OFFICER on two phones is one line on Ripoti and Call Reports too, a customer rung from both counted once', async () => {
  const book = tables();
  book.staff_registry = [{ id: 'DFO/001/2026', name: 'ONE OFFICER', status: 'Active', role: 'Field Officer - KONGOWE', zone: null, phone: null }];
  const db = fakeDb(book, { rpc: { ...CALL_BOARD_RPC, ...CALL_REPORT_SAME_RPC } });
  for (const [dev, phone] of [['phone-a', ONE], ['phone-b', TWO]]) assert.equal((await callApi(db, 'api_callRegister', [dev, '', '', '', phone, 'KON123', 'DFO/001/2026'], NOW)).ok, true, dev);
  assert.equal((await signIn(db, 'phone-leader', '0788000009')).ok, true);
  await sync(db, 'phone-a', [call('0712000001', 0), call('0712000002', 5)]);
  await sync(db, 'phone-b', [call('0712000001', 10)]);
  for (const [label, rep] of [['Ripoti', await ripoti(db, 'phone-leader')], ['Call Reports', await callReports(db)]]) {
    const mine = linesOf(rep, 'ONE OFFICER');
    assert.equal(mine.length, 1, label);
    assert.deepEqual(figures(mine[0]), { pfCalls: 2, pfDials: 3, dials: 3, talk: 90, customers: 2 }, label);
  }
});

test('two DIFFERENT people stay two lines, and a lost phone is never added to anybody', async () => {
  const book = tables();
  book.access_codes.push({ code: 'REC2', name: 'OTHER OFFICER', role: 'Recovery Officer', teams: ['KONGOWE'], tabs: [] });
  const db = fakeDb(book, { rpc: { ...CALL_BOARD_RPC, ...CALL_REPORT_SAME_RPC } });
  await signIn(db, 'phone-one', ONE);
  assert.equal((await callApi(db, 'api_callRegister', ['phone-other', '', '', 'REC2', TWO], NOW)).ok, true);
  await sync(db, 'phone-one', [call('0712000001', 0)]);
  await sync(db, 'phone-other', [call('0712000001', 10)]);
  const rep = await callReports(db);
  assert.deepEqual(['REC OFFICER', 'OTHER OFFICER'].map(n => linesOf(rep, n).length), [1, 1]);
  assert.deepEqual([linesOf(rep, 'REC OFFICER')[0].pfCalls, linesOf(rep, 'OTHER OFFICER')[0].pfCalls, rep.totals.pfCalls], [1, 1, 2], 'two people who ring the same customer are two calls');
  // the same person's second registration marked as a lost phone keeps a line of its own
  const lost = db._dump('call_users').find(r => r.device_id === 'phone-other');
  lost.name = 'REC OFFICER'; lost.role = 'SIMU IMEPOTEA';
  const after = await callReports(db);
  assert.equal(after.users.filter(u => u.name === 'REC OFFICER').length, 2, 'a lost phone is never added to the person');
});
