/* AN OFFICER'S STARS ON THE PHONE, THROUGH THE REAL CALL DOOR (handbook Part 216), against the fake PostgREST.

     "Wastani wa simu za maafisa performance should be against reached 5sec+ average of available ones of all portifolio not 300."
                                                                                                      -- the owner, 13 Dec 2026

   What is held: an officer's start-up answers their own customers talked to today against the average of the officers who are calling today, in
   every team, with the three numbers a person is told when they tap the stars; a leader's calls and a lost phone's are in nobody's average; the
   300-a-day target (each TEAM's) moves nobody's stars; a number is ONE customer a day for an officer on both sides of the percentage; the average is
   asked for ONCE for the whole process, by an officer's start-up alone -- never by a list, the sync, the bell, a search, a customer's history, the
   daily summary, a leader's start-up or a lost phone's; where db/RUN-ME-103 has not been run, or the database fails or is late, an officer simply has
   no stars and the rest of the start-up's answer is exactly what it was; a leader's stars are last week against target, and a lost phone has none;
   and a missing average is SAID where a leader reads the officers' day (Ripoti names the file), from what the process already knows, with no read.

   The arithmetic and the memo's own rules (five minutes, stale while refreshed, the pauses) are test/stars.test.mjs; the database function is held to
   this count on a real PostgreSQL by tools/db-checks/officers-reach.mjs and pinned by test/officers-reach-sql.test.mjs; the header and the card are
   seen in a real browser by tools/browser-checks/portal-call-stars.mjs. Made-up people only. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';
import { CALL_REPORT_RPC, OFFICERS_REACH_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callApi, _clearWidgetCache } = await import('../api/_lib/call-core.js');
const { LOST_ROLE } = await import('../api/_lib/lost-phone.js');
const { weekMondayKey, addDaysKey } = await import('../api/_lib/time.js');

const NOW = Date.parse('2026-12-11T09:00:00Z');                       // Friday noon in East Africa
const TODAY = '2026-12-11', T1 = NOW - 20 * 60000;
const LAST_WEEK = addDaysKey(weekMondayKey(NOW), -7);

function tables() {
  const cust = (ref, team, c, g) => ({ ref, full_name: 'MTEJA ' + ref, contact: c, guarantor_name: 'MDHAMINI ' + ref, guarantor_contact: g, team, payment_expected: 1000, arrears: 0,
    todays_status: 'UNPAID', due_summary: '2/6', snapshot_type: 'today', snapshot_date: TODAY, upload_batch: 'b1', created_at: TODAY + 'T03:00:00Z' });
  const perf = (team, metric, value) => ({ period: 'week', period_start: LAST_WEEK, scope: 'team', name: team, metric, value, basis: 100, pct: null });
  return {
    teams: [{ team: 'KONGOWE', opm: null, recovery: null, gmo: null, manager: 'ASHA JUMA', credit: null, expected: null, bike: null, team_code: 'KON123' },
      { team: 'MBAGALA', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'MBA456' }],
    access_codes: [{ code: 'LEAD1', name: 'ASHA JUMA', role: 'MANAGER', teams: ['KONGOWE'], tabs: [] }],
    // the calls-a-day target is set absurdly low on purpose: against it every officer here would have five stars
    settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'TARGET_CALLS_DAILY', value: '1' }],
    repayment_snapshots: [cust('111', 'KONGOWE', '0712000001', '0713000001'), cust('112', 'KONGOWE', '0712000002', '0713000002'), cust('113', 'KONGOWE', '0712000003', '0713000003'),
      cust('114', 'KONGOWE', '0712000004', '0713000004'), cust('211', 'MBAGALA', '0722000001', '0723000001'), cust('212', 'MBAGALA', '0722000002', '0723000002')],
    defaulter_snapshots: [], followup_comments: [], followup_status: [], loans: [], call_users: [], call_logs: [], received_payments: [], complaints: [], customer_locations: [], demand_notices: [],
    // the leader's team last full week: 80, 95 and 110 of 100: an average of 95% of target
    performance_records: [perf('KONGOWE', 'sales', 80), perf('KONGOWE', 'collection', 95), perf('KONGOWE', 'recovery', 110)],
    staff_registry: [{ id: 'ST01/2026', name: 'JUMA ISSA', phone: '0712999991', status: 'Active' }, { id: 'ST02/2026', name: 'NEEMA PAUL', phone: '0712999992', status: 'Active' },
      { id: 'ST03/2026', name: 'ALI OMAR', phone: '0712999993', status: 'Active' }],
  };
}
const out = (num, dur, i) => ({ ts: T1 + i * 1000, dur, dir: 'out', num });

/** A registered book: three officers of two teams and a leader, their calls of today synced, and every call of the average's function counted. `fn: false` is a
    database where db/RUN-ME-103 has NOT been run; `db.mode` makes the function fail, reject or answer late. `calls: false` leaves the day without a call. */
async function book({ fn = true, calls: withCalls = true } = {}) {
  _clearWidgetCache();
  const db = fakeDb(tables(), { rpc: fn ? { ...CALL_REPORT_RPC, ...OFFICERS_REACH_RPC } : CALL_REPORT_RPC });
  const calls = { n: 0, args: [] };
  const realRpc = db.rpc.bind(db);
  db.mode = { fail: false, reject: false, delay: 0, installed: false };
  db.rpc = (name, args) => {
    if (name !== 'officers_reach_today') return realRpc(name, args);
    calls.n++; calls.args.push(args);
    if (db.mode.reject) return Promise.reject(new Error('fetch failed'));
    if (db.mode.fail) return Promise.resolve({ data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } });
    // the owner ran db/RUN-ME-103 on a book that began without it
    if (db.mode.installed) return Promise.resolve({ data: OFFICERS_REACH_RPC.officers_reach_today({ call_logs: { rows: db._dump('call_logs') }, call_users: { rows: db._dump('call_users') } }, args), error: null });
    const p = realRpc(name, args);
    return db.mode.delay ? new Promise(r => setTimeout(r, db.mode.delay)).then(() => p) : p;
  };
  await callApi(db, 'api_callRegister', ['dA', '', '', '', '0712999991', 'KON123', 'ST01/2026'], NOW);
  await callApi(db, 'api_callRegister', ['dB', '', '', '', '0712999992', 'KON123', 'ST02/2026'], NOW);
  await callApi(db, 'api_callRegister', ['dC', '', '', '', '0712999993', 'MBA456', 'ST03/2026'], NOW);
  await callApi(db, 'api_callRegister', ['dL', '', '', 'LEAD1', '0788111222'], NOW);
  if (withCalls) {
    // JUMA talks to three customers (one of them rung twice); NEEMA to one, and rings another who does not answer; ALI, of the other team, to two
    await callApi(db, 'api_callSync', ['dA', [out('0712000001', 30, 1), out('0712000001', 40, 2), out('0712000002', 25, 3), out('0712000003', 9, 4)]], NOW);
    await callApi(db, 'api_callSync', ['dB', [out('0712000004', 20, 5), out('0712000001', 2, 6)]], NOW);
    await callApi(db, 'api_callSync', ['dC', [out('0722000001', 15, 7), out('0722000002', 60, 8)]], NOW);
    // the leader talks to four customers of her team
    await callApi(db, 'api_callSync', ['dL', [out('0712000001', 50, 9), out('0712000002', 50, 10), out('0712000003', 50, 11), out('0712000004', 50, 12)]], NOW);
  }
  calls.n = 0; calls.args.length = 0;
  return { db, calls };
}
const boot = (db, dev, at = NOW) => callApi(db, 'api_callBoot', [dev], at);
const STAR_KEYS = ['stars', 'starsPct', 'starsBasis', 'starsOwn', 'starsAvg', 'starsN'];
const starsOf = a => Object.fromEntries(STAR_KEYS.filter(k => k in a).map(k => [k, a[k]]));
const rest = a => Object.fromEntries(Object.entries(a).filter(([k]) => !STAR_KEYS.includes(k)));
async function quiet(fn) { const w = console.warn; console.warn = () => {}; try { return await fn(); } finally { console.warn = w; } }

test('AN OFFICER\'S START-UP: their own customers talked to today against the average of the officers calling today, in every team -- never against 300', async () => {
  const { db, calls } = await book();
  assert.deepEqual(starsOf(await boot(db, 'dA')), { stars: 5, starsPct: 150, starsBasis: 'avg', starsOwn: 3, starsAvg: 2, starsN: 3 }, 'three customers against an average of two: 150%');
  assert.deepEqual(starsOf(await boot(db, 'dB')), { stars: 2, starsPct: 50, starsBasis: 'avg', starsOwn: 1, starsAvg: 2, starsN: 3 }, 'one against two: 50%, the second band (against a target of 1 a day she would have had four stars)');
  assert.deepEqual(starsOf(await boot(db, 'dC')), { stars: 4, starsPct: 100, starsBasis: 'avg', starsOwn: 2, starsAvg: 2, starsN: 3 }, 'the officer of the OTHER team is measured against the same average: it is of every team');
  // the leader's four conversations are in nobody's average: with them the average would be 10 of 4 handsets = 2.5 and NEEMA at 40%
  assert.deepEqual(calls.args[0], { p_day: TODAY, p_min: 5 }, 'asked for the East Africa day the start-up is working in, by the minimum seconds the officer\'s own figure is counted by');
  assert.equal(calls.n, 1, 'three start-ups, one call');
  // the officer's own figure is the day's own strip of the same answer: one definition
  const a = await boot(db, 'dA');
  assert.equal(a.starsOwn, 3);
  assert.equal(a.today.connected >= 3, true, 'the customers talked to are among the numbers reached that the same answer has always carried');
});

test('A NUMBER IS ONE CUSTOMER A DAY FOR AN OFFICER ON BOTH SIDES OF THE PERCENTAGE: filed under two lists or two teams, it is still one, in the officer\'s own figure and in the average alike', async () => {
  const { db } = await book({ calls: false });
  const uid = db._dump('call_users').find(u => u.device_id === 'dA').user_id;
  const row = (id, phone, dur, extra = {}) => ({ id, user_id: uid, officer: 'JUMA ISSA', team: 'KONGOWE', phone, call_date: TODAY, called_at: new Date(T1).toISOString(), duration: dur, portfolio: true, outcome: null, category: 'EXPECTED',
    direction: 'OUT', ...extra });
  // the same customer talked to in the morning as Expected and in the evening as a Defaulter (an upload moved her), and once more under another team's name
  db._dump('call_logs').push(row('n1', '712000001', 30), row('n2', '712000001', 40, { category: 'DEFAULTER' }), row('n3', '712000001', 50, { team: 'MBAGALA', category: null }), row('n4', '712000002', 3));
  assert.deepEqual(starsOf(await boot(db, 'dA')), { stars: 4, starsPct: 100, starsBasis: 'avg', starsOwn: 1, starsAvg: 1, starsN: 1 },
    'one customer: his own figure says one, the average counts one for him, and the only officer calling is exactly the average');
});

test('THE AVERAGE IS ASKED FOR ONCE FOR THE WHOLE PROCESS, BY AN OFFICER\'S START-UP ALONE: never by a leader\'s or a lost phone\'s, never by a list, the sync, the bell, a search, a history or the daily summary', async () => {
  const { db, calls } = await book();
  // a lost phone: NEEMA's handset is marked
  db._dump('call_users').find(u => u.device_id === 'dB').role = LOST_ROLE;
  const l = await boot(db, 'dL'), x = await quiet(() => boot(db, 'dB'));
  assert.equal(calls.n, 0, 'a leader\'s start-up and a lost phone\'s ask nothing');
  assert.deepEqual(starsOf(l), { stars: 4, starsPct: 95, starsBasis: 'week' }, 'a leader: last full week against target (80, 95 and 110 of 100), and none of the officers\' numbers');
  // "Is like in the dark show the progress in all aspects to that average in that card" -- the owner, 13 Dec 2026 (addendum 2)
  assert.equal(l.starsSales, 80); assert.equal(l.starsCollection, 95); assert.equal(l.starsRecovery, 110);
  assert.deepEqual(starsOf(x), { stars: null, starsPct: null, starsBasis: null }, 'a lost phone is told nothing');
  assert.equal(x.starsSales, undefined, 'a lost phone carries none of the three either');
  for (const [fn, args] of [['api_callList', ['dA', 'today']], ['api_callList', ['dA', 'defaulters']], ['api_callList', ['dA', 'expdf']], ['api_callList', ['dL', 'today']], ['api_callSync', ['dA', []]],
    ['api_callSync', ['dA', [out('0712000004', 12, 40)]]], ['api_callNotifications', ['dA']], ['api_callFind', ['dA', 'MTEJA']], ['api_callComments', ['dA', '111']], ['api_callDailySummary', ['dA']],
    ['api_callDailySummary', ['dL']], ['api_callReport', ['dL', TODAY, TODAY, '']], ['api_callBeat', ['dA', { lat: -6.8, lng: 39.2, acc: 10 }]]]) {
    await quiet(() => callApi(db, fn, args, NOW).catch(() => null));
    assert.equal(calls.n, 0, fn + '(' + JSON.stringify(args.slice(1)) + ') does not ask for the average');
  }
  // forty start-ups of the two officers left, at once and one after another: ONE call (the lost phone's calls are in nobody's average either)
  const many = await Promise.all(Array.from({ length: 40 }, (_, i) => boot(db, i % 2 ? 'dA' : 'dC')));
  assert.equal(calls.n, 1, 'forty start-ups in flight share one call');
  // JUMA now has four customers (the sync above added one), ALI two: 6 of 2 officers
  assert.deepEqual(starsOf(many[1]), { stars: 5, starsPct: 133, starsBasis: 'avg', starsOwn: 4, starsAvg: 3, starsN: 2 });
  for (let i = 0; i < 10; i++) await boot(db, 'dA', NOW + i * 20000);
  assert.equal(calls.n, 1, 'and for five minutes nothing more is asked, however many handsets start');
  // past five minutes the number held is handed out at once and one refresh runs behind it
  await boot(db, 'dA', NOW + 6 * 60000); await boot(db, 'dC', NOW + 6 * 60000 + 500);
  assert.equal(calls.n, 2, 'one refresh after five minutes, shared');
});

test('A LEADER\'S BOOT READS performance_records EXACTLY ONCE, the average AND the three aspects together: addendum 2 added fields, never a second read for them', async () => {
  const { db } = await book();
  let trips = 0;
  const wrap = q => new Proxy(q, { get(o, p) {
    if (p === 'then') return (res, rej) => o.then(r => { trips++; return res(r); }, rej);
    const v = o[p];
    return typeof v === 'function' ? (...a) => { const out = v.apply(o, a); return out === o ? wrap(o) : out; } : v;
  } });
  const realFrom = db.from.bind(db);
  db.from = n => (n === 'performance_records' ? wrap(realFrom(n)) : realFrom(n));
  const l = await boot(db, 'dL');
  assert.equal(trips, 1, 'one round trip of performance_records for the whole boot, carrying the blended percentage and the three aspects alike');
  assert.equal(l.starsPct, 95); assert.equal(l.starsSales, 80); assert.equal(l.starsCollection, 95); assert.equal(l.starsRecovery, 110);
});

test('WHERE db/RUN-ME-103 HAS NOT BEEN RUN, or the database fails or is late: an officer has no stars, the start-up is not held up, and the rest of its answer is exactly what it was', async () => {
  const withFn = await book(), a = await boot(withFn.db, 'dA');
  const { db, calls } = await book({ fn: false });
  const b = await quiet(() => boot(db, 'dA'));
  assert.deepEqual(starsOf(b), { stars: null, starsPct: null, starsBasis: 'avg', starsOwn: null, starsAvg: null, starsN: null }, 'not installed: no stars, and nothing made up in their place');
  assert.deepEqual(rest(b), rest(a), 'every other field of the answer is the same with and without the function');
  for (let i = 0; i < 6; i++) await quiet(() => boot(db, i % 2 ? 'dA' : 'dC', NOW + i * 30000));
  assert.equal(calls.n, 1, 'a function that is not there is asked for once in five minutes, not by every handset');
  // the database refuses the call (a timeout): no stars, asked again only after a minute
  const f = await book();
  f.db.mode.fail = true;
  assert.equal((await quiet(() => boot(f.db, 'dA'))).stars, null);
  await quiet(() => boot(f.db, 'dC', NOW + 30000));
  assert.equal(f.calls.n, 1, 'not again inside the minute');
  f.db.mode.fail = false;
  assert.deepEqual(starsOf(await boot(f.db, 'dA', NOW + 61000)), { stars: 5, starsPct: 150, starsBasis: 'avg', starsOwn: 3, starsAvg: 2, starsN: 3 }, 'and the first start-up after the pause has them');
  // the call itself breaks (the network): no stars, never a failed start-up
  const r = await book();
  r.db.mode.reject = true;
  const rb = await quiet(() => boot(r.db, 'dA'));
  assert.ok(rb.ok === true && rb.stars === null && rb.name === 'JUMA ISSA');
  // the database answers late: a start-up on a process that holds nothing waits 300 ms for it and no longer, and the next one has it without a second call
  const s = await book();
  s.db.mode.delay = 1500;
  const t = Date.now();
  const sb = await boot(s.db, 'dA');
  const took = Date.now() - t;
  assert.ok(sb.ok === true && sb.stars === null, 'no stars for this one start-up');
  assert.ok(took < 1200, 'it did not wait for the database (' + took + ' ms; the function was made to take 1,500)');
  await new Promise(res => setTimeout(res, 1500 - took + 150));
  assert.deepEqual(starsOf(await boot(s.db, 'dA', NOW + 2000)), { stars: 5, starsPct: 150, starsBasis: 'avg', starsOwn: 3, starsAvg: 2, starsN: 3 }, 'the read went on behind it, and the next start-up has the stars');
  assert.equal(s.calls.n, 1);
});

test('NOBODY HAS CALLED YET TODAY: no officer has stars (an average of nothing is not a yardstick), and the first conversations of the day bring them', async () => {
  const { db, calls } = await book({ calls: false });
  assert.deepEqual(starsOf(await boot(db, 'dA')), { stars: null, starsPct: null, starsBasis: 'avg', starsOwn: null, starsAvg: null, starsN: null }, 'the morning, before anybody has rung: nothing is drawn');
  assert.equal(calls.n, 1);
  await callApi(db, 'api_callSync', ['dA', [out('0712000001', 30, 1)]], NOW);
  await callApi(db, 'api_callSync', ['dB', [out('0712000004', 2, 2)]], NOW);                // NEEMA rang and was not answered: one of the officers calling, at nought
  assert.deepEqual(starsOf(await boot(db, 'dA', NOW + 6 * 60000)), { stars: null, starsPct: null, starsBasis: 'avg', starsOwn: null, starsAvg: null, starsN: null },
    'six minutes on, the first start-up still holds the empty reading it is refreshing behind itself');
  assert.deepEqual(starsOf(await boot(db, 'dA', NOW + 6 * 60000 + 1000)), { stars: 5, starsPct: 200, starsBasis: 'avg', starsOwn: 1, starsAvg: 0.5, starsN: 2 }, 'and the next one has it: one customer against an average of half a customer');
  assert.deepEqual(starsOf(await boot(db, 'dB', NOW + 6 * 60000 + 2000)), { stars: 1, starsPct: 0, starsBasis: 'avg', starsOwn: 0, starsAvg: 0.5, starsN: 2 }, 'the officer who has talked to nobody while a colleague has: the lowest band, a real reading');
});

test('A MISSING AVERAGE IS SAID WHERE A LEADER READS THE OFFICERS\' DAY: Ripoti names db/RUN-ME-103 once an officer\'s start-up has found the function missing, asks the database nothing for it, and says nothing in any other state', async () => {
  const { db, calls } = await book({ fn: false });
  const rep = (dev = 'dL', at = NOW) => quiet(() => callApi(db, 'api_callReport', [dev, TODAY, TODAY, ''], at));
  const r0 = await rep();
  assert.ok(r0.ok === true && !('starsNote' in r0), 'before any officer has started this process knows nothing of the function, and says nothing');
  assert.equal(calls.n, 0, 'the report never asks for the average');
  await quiet(() => boot(db, 'dA'));
  assert.equal(calls.n, 1, 'an officer starts: the function is asked for and is not there');
  const r1 = await rep();
  assert.equal(typeof r1.starsNote, 'string');
  assert.match(r1.starsNote, /db\/RUN-ME-103-officers-reach-today\.sql/, 'the file to run is named');
  assert.match(r1.starsNote, /^Nyota za maafisa hazionekani bado: .+ \/ Officers have no stars yet: /, 'in Swahili and English');
  assert.equal(calls.n, 1, 'and the report read what the process remembers, not the database');
  // nothing else of the report moved
  const strip = o => Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'starsNote'));
  assert.deepEqual(strip(r1), strip(r0), 'the rest of the report is exactly what it was');
  // a failure is not "missing": a book whose function is there and times out says nothing of a file to run
  const f = await book(); f.db.mode.fail = true;
  await quiet(() => boot(f.db, 'dA'));
  const rf = await quiet(() => callApi(f.db, 'api_callReport', ['dL', TODAY, TODAY, ''], NOW));
  assert.ok(rf.ok === true && !('starsNote' in rf), 'a function that timed out is not a file to run');
  // and a book where the function answers never says it
  const g = await book(); await boot(g.db, 'dA');
  assert.ok(!('starsNote' in await quiet(() => callApi(g.db, 'api_callReport', ['dL', TODAY, TODAY, ''], NOW))));
  // the owner runs the file: the first officer's start-up after the pause gets an answer, and the line is gone by itself
  db.mode.installed = true;
  assert.equal(typeof (await rep('dL', NOW + 60000)).starsNote, 'string', 'inside the five-minute pause nothing is asked again, so the line still stands');
  assert.equal(calls.n, 1);
  const again = await boot(db, 'dA', NOW + 5 * 60000 + 1000);
  assert.equal(calls.n, 2, 'after the pause the next officer\'s start-up asks once more');
  assert.deepEqual(starsOf(again), { stars: 5, starsPct: 150, starsBasis: 'avg', starsOwn: 3, starsAvg: 2, starsN: 3 }, 'and has stars');
  assert.ok(!('starsNote' in await rep('dL', NOW + 5 * 60000 + 2000)), 'the line went with the first good answer');
  // tomorrow starts clean: what was learnt about yesterday is not said about today
  const h = await book({ fn: false });
  await quiet(() => boot(h.db, 'dA'));
  assert.equal(typeof (await quiet(() => callApi(h.db, 'api_callReport', ['dL', TODAY, TODAY, ''], NOW))).starsNote, 'string');
  const tomorrow = NOW + 24 * 3600000;
  assert.ok(!('starsNote' in await quiet(() => callApi(h.db, 'api_callReport', ['dL', TODAY, TODAY, ''], tomorrow))), 'nothing is said of a day no officer has started in yet');
});
