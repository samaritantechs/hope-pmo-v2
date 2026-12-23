/* THE EXP.DEF REPORT COUNTS REACHABILITY (handbook Part 312).

     "yes change it, same as Ripoti or pmo calls in presentation / We count reachability bro" -- the owner, 23 Dec 2026
     "You may put portifolio dials as majaribio / Reached is the no of calls / On customers, guarantor and ana no nyingine"

   Calls = the portfolio numbers talked to for longer than the minimum seconds, once a day. Majaribio = every dial to them. Made-up data. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';
import { DEFAULTER_GHOST_ROWS_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');
const { callRollupRows, callPortfolioFigures } = await import('../api/_lib/call-core.js');

const SUN = '2026-11-22', SAT = '2026-11-21', NOW = Date.parse(SUN + 'T10:00:00Z');
const ADMIN = { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings', 'expdfrep'] };
const CUSTOMERS = [1, 2, 3, 4].map(n => ({ ref: '100' + n, contact: '071000000' + n, guarantor: '061000000' + n }));
const deck = type => CUSTOMERS.map(c => ({ ref: c.ref, full_name: 'CUST ' + c.ref, contact: c.contact, guarantor_name: 'G ' + c.ref, guarantor_contact: c.guarantor,
  team: 'T1', arrears: 1000, balance: 1000, ds: '9-12', dc: 2, days_elapsed: 6, status: 'Partial Defaulter', disb_date: '2026-10-04', expire_date: '2027-01-03', chronic_date: '2027-01-17',
  other_inst: 34000, snapshot_type: type, weekday: 'SUN', snapshot_date: SUN, upload_batch: type[0] + SUN, created_at: SUN + 'T03:30:00Z' }));
let n = 0;
const call = (phone, duration, { ref = null, day = SUN, outcome = 'CONNECTED', portfolio = true } = {}) => ({ id: 'c' + (++n), user_id: 'u1', officer: 'LEADER ONE', team: 'T1',
  category: 'DEFAULTER', phone, ref, call_date: day, duration, outcome, portfolio });
const LOGS = [
  call('0710000001', 0, { ref: '1001' }),                      // rang out
  call('0710000001', 3, { ref: '1001' }),                      // taken and dropped inside the minimum
  call('0710000001', 30, { ref: '1001' }),                     // talked: ONE call for that number that day
  call('0610000001', 5, { ref: '1001' }),                      // the guarantor, exactly five seconds: "longer than", so a try
  call('0710000002', 0, { ref: '1002', outcome: 'MISSED' }),   // a call nobody took
  call('0750000002', 40),                                      // ANA NAMBA NYINGINE, matched by the number
  call('0710000003', 6, { ref: '1003' }),
  call('0710000003', 200, { ref: '1003' }),                    // the same number again: still one call
  call('0710000004', 0, { ref: '1004' }),
  call('0710000004', 2, { ref: '1004' }),                      // rung twice, never talked to
  call('0799999999', 300, { portfolio: false }),               // not portfolio: nowhere
  call('0710000001', 500, { ref: '1001', day: SAT }),          // another day: not today's
];
const tables = (settings = []) => ({
  teams: [{ team: 'T1', zone: 'LAKE', team_code: 'T1 1', gmo: 'LEADER ONE', manager: 'MANAGER M', bike: 'BIKE M', opm: 'OPM M' }],
  settings: [{ key: 'ASSIGN_ACTIVE', value: 'GMO' }, { key: 'ASSIGN_EXPIRED', value: 'GMO' }, { key: 'ASSIGN_CHRONIC', value: 'GMO' }, ...settings],
  access_codes: [], roles: [], defaulter_snapshots: [...deck('initial'), ...deck('current')], repayment_snapshots: [], followup_status: [],
  followup_comments: [{ id: 'f1', ref: '1002', team: 'T1', full_name: 'CUST 1002', comment: 'namba mpya', new_number: '0750000002', created_by: 'SOMEBODY', created_at: SUN + 'T06:00:00Z' }],
  call_users: [{ user_id: 'u1', name: 'LEADER ONE', team: 'T1', role: 'GMO', phone: '0700000009' }], call_logs: LOGS.map(c => ({ ...c })),
});
const db = settings => fakeDb(tables(settings), { rpc: DEFAULTER_GHOST_ROWS_RPC });
const report = async (settings, args = { period: 'day' }) => portalApi(db(settings), ADMIN, 'expdfReport', args, NOW);
const card = async (settings, args = { period: 'day' }) => portalApi(db(settings), ADMIN, 'expdfLeader', { role: 'GMO', leader: 'LEADER ONE', ...args }, NOW);
const gmo = rep => rep.sections.find(s => s.role === 'GMO');

test('Calls are the numbers talked to for longer than the minimum, once a day; Majaribio are every dial', async () => {
  const rep = await report();
  const r = gmo(rep).rows.find(x => x.leader === 'LEADER ONE');
  assert.deepEqual([r.calls, r.dials, r.talk], [3, 10, 286], 'three numbers talked to (customer, other number, customer); ten tries');
  assert.deepEqual([gmo(rep).totals.calls, gmo(rep).totals.dials], [3, 10], 'the board\'s total row');
  assert.equal(rep.minSecs, 5);
});

test('the leader card says the same: per customer, and the customers reached', async () => {
  const d = await card();
  assert.deepEqual([d.totals.calls, d.totals.dials, d.totals.reached, d.totals.customers], [3, 10, 3, 4], 'four on the list, three reached');
  const by = Object.fromEntries(d.rows.map(r => [r.ref, [r.calls, r.dials]]));
  assert.deepEqual(by, { 1001: [1, 4], 1002: [1, 2], 1003: [1, 2], 1004: [0, 2] }, '1004 was rung twice and never talked to');
  assert.deepEqual(d.rows.map(r => [r.ref, r.lastCall]).sort(), [['1001', SUN], ['1002', SUN], ['1003', SUN], ['1004', null]], 'no "Last call" for a number never talked to');
  assert.equal(d.minSecs, 5);
});

test('a week: the day\'s tab is the day\'s card, and the week adds the days', async () => {
  const d = await card([], { period: 'week' });
  const sun = d.dayTabs.find(x => x.date === SUN);
  assert.deepEqual([sun.totals.calls, sun.totals.dials, sun.totals.reached], [3, 10, 3]);
  assert.deepEqual([d.totals.calls, d.totals.dials, d.totals.reached], [4, 11, 3], 'Saturday\'s talk is a second day of the same number: a second call in the week, not a second customer');
});

test('the same as Ripoti and the Presentation: callPortfolioFigures counts the same calls the same way', async () => {
  const mine = LOGS.filter(c => c.portfolio && c.call_date === SUN);
  const pf = callPortfolioFigures(callRollupRows(mine, () => 'u1', 5));
  const r = gmo(await report()).rows.find(x => x.leader === 'LEADER ONE');
  assert.deepEqual([r.calls, r.dials], [pf.pfCalls, pf.pfDials]);
});

test('the setting "Minimum seconds to count a call" moves it: at thirty, a call of exactly thirty is a try', async () => {
  const rep = await report([{ key: 'CALL_MIN_SECS', value: '30' }]);
  const r = gmo(rep).rows.find(x => x.leader === 'LEADER ONE');
  assert.deepEqual([r.calls, r.dials, rep.minSecs], [2, 10, 30]);
  assert.equal((await card([{ key: 'CALL_MIN_SECS', value: '30' }])).totals.reached, 2);
});
