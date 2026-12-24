// AN OFFICER'S STARS FOLLOW THE SYNC WHILE HOPE CALLS STAYS OPEN (handbook Part 319).
//   "YES" (to keeping the officers' stars fresh while the app stays open, with no load added to the sync)   -- the owner, 24 Dec 2026
// Until then the header's stars were drawn at start-up alone, so an app left open all day showed the morning's.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fakeDb } from './fake-db.mjs';
import { CALL_REPORT_RPC, OFFICERS_REACH_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callApi, _clearWidgetCache } = await import('../api/_lib/call-core.js');

const NOW = Date.parse('2026-12-11T09:00:00Z');                       // Friday noon in East Africa
const TODAY = '2026-12-11', T1 = NOW - 20 * 60000, MIN = 60000;

function tables() {
  const cust = (ref, team, c) => ({ ref, full_name: 'MTEJA ' + ref, contact: c, guarantor_name: null, guarantor_contact: null, team, payment_expected: 1000, arrears: 0,
    todays_status: 'UNPAID', due_summary: '2/6', snapshot_type: 'today', snapshot_date: TODAY, upload_batch: 'b1', created_at: TODAY + 'T03:00:00Z' });
  return {
    teams: [{ team: 'KONGOWE', opm: null, recovery: null, gmo: null, manager: 'ASHA JUMA', credit: null, expected: null, bike: null, team_code: 'KON123' }],
    access_codes: [{ code: 'LEAD1', name: 'ASHA JUMA', role: 'MANAGER', teams: ['KONGOWE'], tabs: [] }],
    settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
    repayment_snapshots: [cust('111', 'KONGOWE', '0712000001'), cust('112', 'KONGOWE', '0712000002'), cust('113', 'KONGOWE', '0712000003'), cust('114', 'KONGOWE', '0712000004')],
    defaulter_snapshots: [], followup_comments: [], followup_status: [], loans: [], call_users: [], call_logs: [], received_payments: [], complaints: [], customer_locations: [], demand_notices: [],
    performance_records: [],
    staff_registry: [{ id: 'ST01/2026', name: 'JUMA ISSA', phone: '0712999991', status: 'Active' }, { id: 'ST02/2026', name: 'NEEMA PAUL', phone: '0712999992', status: 'Active' }],
  };
}
const out = (num, dur, i, ts = T1) => ({ ts: ts + i * 1000, dur, dir: 'out', num });
const STAR_KEYS = ['stars', 'starsPct', 'starsBasis', 'starsOwn', 'starsAvg', 'starsN'];
const starsOf = a => Object.fromEntries(STAR_KEYS.filter(k => k in a).map(k => [k, a[k]]));

/** Two officers and a leader, registered; every question for the day's average is counted. JUMA talks to two customers, NEEMA to none yet. */
async function book() {
  _clearWidgetCache();
  const db = fakeDb(tables(), { rpc: { ...CALL_REPORT_RPC, ...OFFICERS_REACH_RPC } });
  const asked = { n: 0 };
  const realRpc = db.rpc.bind(db);
  db.rpc = (name, args) => { if (name === 'officers_reach_today') asked.n++; return realRpc(name, args); };
  await callApi(db, 'api_callRegister', ['dA', '', '', '', '0712999991', 'KON123', 'ST01/2026'], NOW);
  await callApi(db, 'api_callRegister', ['dB', '', '', '', '0712999992', 'KON123', 'ST02/2026'], NOW);
  await callApi(db, 'api_callRegister', ['dL', '', '', 'LEAD1', '0788111222'], NOW);
  await callApi(db, 'api_callSync', ['dA', [out('0712000001', 30, 1), out('0712000002', 25, 2)]], NOW);
  await callApi(db, 'api_callSync', ['dB', [out('0712000003', 2, 3)]], NOW);
  asked.n = 0;
  return { db, asked };
}
const boot = (db, dev, at = NOW) => callApi(db, 'api_callBoot', [dev], at);
const sync = (db, dev, calls, at = NOW) => callApi(db, 'api_callSync', [dev, calls], at);
const NEEMA_MORE = [out('0712000003', 2, 3), out('0712000001', 30, 4), out('0712000002', 40, 5), out('0712000002', 40, 6), out('0712000004', 3, 7)];

test('an officer\'s sync answers their stars from the calls it carries, and asks the database nothing for them', async () => {
  const { db, asked } = await book();
  const first = starsOf(await boot(db, 'dB'));
  assert.equal(first.starsOwn, 0, 'two seconds is not a conversation');
  assert.equal(asked.n, 1, 'the start-up asks for the day\'s average, as it always has');
  const a = await sync(db, 'dB', NEEMA_MORE);
  // two customers talked to (one rung twice; three seconds is not one), against JUMA's and NEEMA's average of 1 when the server last asked (JUMA 2, NEEMA 0)
  assert.deepEqual(starsOf(a), { stars: 5, starsPct: 200, starsBasis: 'avg', starsOwn: 2, starsAvg: 1, starsN: 2 });
  assert.equal(asked.n, 1, 'nothing asked by the sync');
  // the same figure the next start-up gives: one definition of a customer talked to
  assert.equal((await boot(db, 'dB')).starsOwn, 2);
  // ten minutes on, the average held is past its five fresh minutes: it is still used, and still not asked for by the sync
  assert.equal((await sync(db, 'dB', NEEMA_MORE, NOW + 10 * MIN)).starsOwn, 2);
  assert.equal(asked.n, 1);
  // past half an hour it is too old to judge anybody by: the answer says nothing about stars, and still nothing is asked
  assert.deepEqual(starsOf(await sync(db, 'dB', NEEMA_MORE, NOW + 31 * MIN)), {});
  assert.equal(asked.n, 1);
});

test('a server that holds no average says nothing about stars, and the rest of the sync\'s answer is the same', async () => {
  const cold = await book();
  const without = await sync(cold.db, 'dB', NEEMA_MORE);
  assert.deepEqual(starsOf(without), {});
  assert.equal(cold.asked.n, 0);
  const warm = await book();
  await boot(warm.db, 'dA');
  const withStars = await sync(warm.db, 'dB', NEEMA_MORE);
  assert.equal(withStars.starsBasis, 'avg');
  assert.deepEqual(Object.keys(withStars).filter(k => !STAR_KEYS.includes(k)).sort(), Object.keys(without).sort(), 'only the stars are new');
  assert.deepEqual([withStars.added, withStars.dup, withStars.portfolio], [without.added, without.dup, without.portfolio]);
});

test('yesterday\'s calls are not today\'s, a leader is sent none, and an empty ping carries none', async () => {
  const { db } = await book();
  await boot(db, 'dA');
  const yesterday = out('0712000004', 50, 1, T1 - 24 * 60 * MIN);
  assert.equal((await sync(db, 'dA', [out('0712000001', 30, 1), out('0712000002', 25, 2), yesterday])).starsOwn, 2);
  assert.deepEqual(starsOf(await sync(db, 'dL', [out('0712000001', 50, 8)])), {}, 'a leader\'s stars are last week\'s');
  assert.deepEqual(starsOf(await sync(db, 'dA', [])), {}, 'a ping carries no calls to count');
});

test('the phone draws what the sync brings on its header, and leaves the stars alone when it brings none', () => {
  const html = fs.readFileSync(new URL('../public/call.html', import.meta.url), 'utf8');
  const fn = /function starsFromSync_\(r\)\{[\s\S]*?\n\}\n/.exec(html);
  assert.ok(fn, 'the function is in the page');
  const painted = [];
  const ctx = { S: { boot: { stars: 2, starsPct: 50, starsBasis: 'avg', starsOwn: 1, starsAvg: 2, starsN: 3, name: 'JUMA ISSA' } }, callStarsPaint_: d => painted.push(d.stars) };
  vm.createContext(ctx);
  vm.runInContext(fn[0], ctx);
  vm.runInContext('starsFromSync_({ ok: true, added: 1 }); starsFromSync_({ ok: true, starsBasis: "week", stars: 1 });', ctx);
  assert.deepEqual(painted, [], 'nothing to say: nothing redrawn');
  assert.equal(ctx.S.boot.stars, 2);
  vm.runInContext('starsFromSync_({ ok: true, stars: 4, starsPct: 100, starsBasis: "avg", starsOwn: 3, starsAvg: 3, starsN: 3 });', ctx);
  assert.deepEqual(painted, [4]);
  assert.deepEqual([ctx.S.boot.stars, ctx.S.boot.starsOwn, ctx.S.boot.starsAvg, ctx.S.boot.name], [4, 3, 3, 'JUMA ISSA'], 'the card reads the same figures; the rest of the start-up stays');
  assert.ok(/summaryVersionCheck_\(r\.dataVersion\);[^\n]*\n\s*listVersionCheck_\(r\.dataVersion\);[^\n]*\n\s*starsFromSync_\(r\);/.test(html), 'the sync hands its answer over');
});
