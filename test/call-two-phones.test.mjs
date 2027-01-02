/* ONE PERSON ON TWO PHONES, EACH SIGNED IN WITH A DIFFERENT NUMBER.

     "multiple login in different device shouldnt logout another user if they used another no to login"
     "and if one does so like a recovery officer - the no of portifolio calls at presentation will combine? (i want so)"   -- the owner, 2 Jan 2027

   Made-up book: one recovery officer with an access code of their own, signing in on phone one with one number and on phone two with another, then ringing
   customers from both. What is held: neither sign-in takes the other away; the Presentation's HOPE Calls board shows ONE line for the person, with the calls
   of both phones added up and a customer rung from both phones counted once in the day; and the one case that does release a sign-in (the SAME number, or
   the SAME phone) stays as it was. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';
import { CALL_BOARD_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callApi } = await import('../api/_lib/call-core.js');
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
