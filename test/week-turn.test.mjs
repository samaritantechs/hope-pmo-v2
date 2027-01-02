/* THE FRIDAY SIGN-OUT AND A LOST PHONE (handbook Part 335; api/_lib/lost-phone.js, api/me.js, api/_lib/call-core.js, public/app.html, public/call.html).

     "always autologout all devices on fridays so that people memorize their codes"                              -- the owner, 12 Dec 2026
     "now am going to change his access code.. but I want to still receive update of that user whenever it pings /reads"
                                                                                                                  -- the owner, 30 Nov 2026

   The two orders met badly: the Friday sign-out ran on each device's own clock and never asked the server, so a phone marked lost was signed out
   with all the rest, and a signed-out page tells the installed app to stop reporting where the phone is. Both pages now ask before they sign out.

   What is held here:
     - the server answers the week's question with one of two plain words: `stay` for a lost phone's code or handset and for NOTHING else, `out` for
       everybody else, and neither answer says why;
     - nobody pays for it: a request that does not ask is answered exactly as before, the question reads nothing after the code is known, and the
       call door's function reads the handset's own row once and writes nothing;
     - the pages, run here on stand-ins: `stay` keeps the code, the week's stamp and the app's reporting; `out` (also an older server's ordinary
       answer, and a code the server refuses) signs the device out exactly as before; anything else (a fault, no answer) drops NOTHING;
     - a device whose week has not turned asks nothing it did not ask before, and a handset that is already signed out is not asked at all. */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const L = await import('../api/_lib/lost-phone.js');
const { supabase } = await import('../api/_lib/supabase.js');
const { clearSystemOpenCache } = await import('../api/_lib/system-gate.js');
const { clearLinkRolesCache } = await import('../api/_lib/link-gate.js');
const { clearOwnIdCache } = await import('../api/_lib/own-id.js');
const { callApi, CALL_FUNCTIONS } = await import('../api/_lib/call-core.js');
const { lastFridayKey } = await import('../api/_lib/time.js');
const meHandler = (await import('../api/me.js')).default;
const callHandler = (await import('../api/call.js')).default;

const APP = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');
const CALL = fs.readFileSync(path.join(ROOT, 'public/call.html'), 'utf8');
const SECRET_WORDS = /SIMU|IMEPOTEA|LOST/i;
const THIS_WEEK = lastFridayKey(Date.now());
const LAST_WEEK = lastFridayKey(Date.now() - 7 * 86400000);
const WEEK_WORDS = /Wiki mpya imeanza: tafadhali ingia tena\. \/ A new week has begun: please sign in again\./;

const DEV_LOST = 'c0123456789abcdef', DEV_HAND = 'c1123456789abcdef', DEV_OFF = 'c2123456789abcdef', DEV_LEAD = 'c3123456789abcdef', DEV_GONE = 'c4123456789abcdef';

function tables(extra = {}) {
  return {
    settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
    teams: [
      { team: 'NORTH ONE', zone: 'DEMO ZONE', opm: 'DEMO OPM ONE', gmo: 'DEMO GMO ONE', team_code: 'NOR123' },
      { team: 'SOUTH ONE', zone: 'DEMO ZONE', opm: 'DEMO OPM ONE', gmo: null, team_code: 'SOU456' },
    ],
    access_codes: [
      { code: 'ZQAD11', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
      { code: 'ZQOP11', name: 'DEMO OPM ONE', role: 'OPM', teams: ['NORTH ONE', 'SOUTH ONE'], tabs: [], supervisor: null },
      { code: 'ZQGM11', name: 'DEMO GMO ONE', role: 'GMO', teams: ['NORTH ONE'], tabs: [], supervisor: 'ZQOP11' },
      { code: 'ZQVW11', name: 'THE VIEWER', role: 'AUDITOR', teams: [], tabs: [], supervisor: null },
      // a lost phone's code, as the admin's one press leaves it, and one an admin typed by hand
      { code: 'ZQLS11', name: 'DEMO MANAGER ONE (SIMU IMEPOTEA)', role: 'SIMU IMEPOTEA', teams: ['NORTH ONE'], tabs: ['dashboard', 'settings'], supervisor: null },
      { code: 'ZQLS22', name: 'DEMO MANAGER TWO', role: ' simu  imepotea ', teams: null, tabs: [], supervisor: null },
    ],
    roles: [
      { role: 'OPM', tabs: ['dashboard', 'followup', 'upload', 'settings'], approver_code: null },
      { role: 'GMO', tabs: ['dashboard', 'followup'], approver_code: 'ZQOP11' },
      { role: 'AUDITOR', tabs: ['dashboard'], approver_code: null },
      { role: 'FIELD OFFICER', tabs: ['dashboard'], approver_code: null },
    ],
    call_users: [
      { user_id: 'Ulost', device_id: DEV_LOST, name: 'DEMO MANAGER ONE (SIMU IMEPOTEA)', role: 'SIMU IMEPOTEA', team: null, is_leader: true, leader_teams: null, active: true, phone: '0712000001', last_sync: null },
      { user_id: 'Uhand', device_id: DEV_HAND, name: 'DEMO OFFICER TWO', role: 'simu  imepotea', team: 'NORTH ONE', is_leader: false, leader_teams: null, active: true, phone: '0712000002', last_sync: null },
      { user_id: 'Uoff', device_id: DEV_OFF, name: 'DEMO OFFICER ONE', role: 'OFFICER', team: 'NORTH ONE', is_leader: false, leader_teams: null, active: true, phone: '0712000003', last_sync: null },
      { user_id: 'Ulead', device_id: DEV_LEAD, name: 'DEMO OPM ONE', role: 'OPM', team: null, is_leader: true, leader_teams: ['NORTH ONE', 'SOUTH ONE'], active: true, phone: '0712000004', last_sync: null },
      // switched off: it cannot start the app at all (ACCOUNT_OFF), so there is nothing of it to keep, whatever its role says
      { user_id: 'Ugone', device_id: DEV_GONE, name: 'DEMO OFFICER THREE', role: 'SIMU IMEPOTEA', team: 'NORTH ONE', is_leader: false, leader_teams: null, active: false, phone: '0712000005', last_sync: null },
    ],
    call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [],
    received_payments: [], audit_log: [], team_holders: [],
    ...extra,
  };
}
const book = extra => fakeDb(tables(extra));

/** A database that counts what is asked of it, by table, and whether anything was written. */
function counting(db0) {
  const seen = [], writes = [];
  const wrap = (name, q) => new Proxy(q, { get(o, p) {
    const v = o[p];
    if (typeof v !== 'function' || p === 'then') return typeof v === 'function' ? v.bind(o) : v;
    return (...a) => { if (p === 'upsert' || p === 'insert' || p === 'update' || p === 'delete') writes.push(name); const out = v.apply(o, a); return out === o ? wrap(name, o) : out; };
  } });
  return { db: { from: n => { seen.push(n); return wrap(n, db0.from(n)); }, rpc: (n, a) => { seen.push('rpc:' + n); return db0.rpc(n, a); }, _dump: n => db0._dump(n) }, seen, writes };
}
function fakeRes() {
  const res = { statusCode: 200, body: null, setHeader() {}, status(c) { res.statusCode = c; return res; }, json(o) { res.body = o; return res; }, end() { return res; } };
  return res;
}
async function run(handler, db, req) {
  const orig = { from: supabase.from, rpc: supabase.rpc };
  const fresh = () => { clearSystemOpenCache(supabase); clearLinkRolesCache(supabase); clearOwnIdCache(supabase); };   // each door keeps its Settings rows for a while: every request here meets its own book
  supabase.from = db.from; supabase.rpc = db.rpc; fresh(); L.clearLostSeenMemo();
  try {
    const res = fakeRes();
    await handler({ method: 'GET', headers: { 'x-forwarded-for': '41.59.200.17', 'user-agent': 'Dalvik/2.1.0 (Linux; U; Android 13)' }, query: {}, ...req }, res);
    return res;
  } finally { supabase.from = orig.from; supabase.rpc = orig.rpc; fresh(); }
}
const me = (db, code, more = {}) => run(meHandler, db, { query: { code, zone: '1', ...more } });
/** The same sign-in from a BROWSER: the web-link rule (link-gate.js) lets the installed app through on a string test and reads a settings row only for a browser. */
const BROWSER = { 'x-forwarded-for': '41.59.200.17', 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36' };
const meWeb = (db, code, more = {}) => run(meHandler, db, { headers: BROWSER, query: { code, zone: '1', via: 'web', ...more } });
const callDoor = (db, fn, args) => run(callHandler, db, { method: 'POST', body: { fn, args } });
const tick = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise(r => setImmediate(r)); };

/* ============================================ the rule's own words ============================================ */

test('THE QUESTION AND ITS TWO ANSWERS, in one place: only the plain "1" asks, only a lost phone stays, and neither word says why', () => {
  assert.equal(L.WEEK_ASK, 'wk'); assert.equal(L.WEEK_STAY, 'stay'); assert.equal(L.WEEK_OUT, 'out');
  for (const yes of ['1', ' 1 ', 1]) assert.equal(L.weekAsked(yes), true, JSON.stringify(yes));
  for (const no of [undefined, null, '', '0', 'true', 'yes', '2', '11', 0, true, {}, [], ['1', '1']]) assert.equal(L.weekAsked(no), false, JSON.stringify(no));
  assert.equal(L.weekWord(true), 'stay');
  for (const no of [false, undefined, null, 0, 1, 'true', 'stay', {}, []]) assert.equal(L.weekWord(no), 'out', 'only the plain true stays: ' + JSON.stringify(no));
  assert.doesNotMatch(L.WEEK_ASK + L.WEEK_STAY + L.WEEK_OUT, SECRET_WORDS, 'what travels says nothing of a lost phone');
});

/* ============================================ the sign-in route ============================================ */

test('/api/me, THE WEEK HAS TURNED: a lost phone\'s code is told to stay, on the same answer it is given anyway, and nothing in it says why', async () => {
  for (const code of ['ZQLS11', 'ZQLS22', 'zqls11']) {
    const plain = await me(book(), code);
    const asked = await me(book(), code, { wk: '1' });
    assert.equal(plain.statusCode, 200); assert.equal(asked.statusCode, 200, JSON.stringify(asked.body));
    assert.equal('week' in plain.body, false, 'a request that does not ask is answered exactly as before');
    assert.deepEqual(asked.body, { ...plain.body, week: 'stay' }, code + ': the same sign-in, with the one word more');
    assert.equal(asked.body.ok, true); assert.deepEqual(asked.body.tabs, []); assert.equal(asked.body.role, L.LOST_SHOWN_ROLE);
    assert.doesNotMatch(JSON.stringify(asked.body), SECRET_WORDS, 'nothing it is answered says the phone was reported lost');
  }
  // the ask is written down like every other request a lost phone makes (its "last heard")
  const db = book();
  await me(db, 'ZQLS11', { wk: '1' });
  const row = db._dump('settings').find(r => r.key === L.LOST_SEEN_KEY);
  assert.ok(row, 'the lost phone\'s ask is written down');
  assert.equal(JSON.parse(row.value)[L.lostSeenId('ZQLS11')].fn, 'me');
});

test('/api/me, THE WEEK HAS TURNED: every other code is told to go, in two fields and nothing more, and a wrong code is refused as it always was', async () => {
  for (const code of ['ZQAD11', 'ZQOP11', 'ZQGM11', 'ZQVW11', 'NOR123', 'nor-123', 'SOU456']) {
    const r = await me(book(), code, { wk: '1' });
    assert.equal(r.statusCode, 200, code + ': ' + JSON.stringify(r.body));
    assert.deepEqual(r.body, { ok: false, week: 'out' }, code + ' is told to sign out: no name, no role, no tab, no build');
  }
  for (const code of ['NOPE99', '', '   ']) {
    const plain = await me(book(), code), asked = await me(book(), code, { wk: '1' });
    assert.equal(asked.statusCode, 401); assert.deepEqual(asked.body, plain.body, 'a code nobody holds: the same refusal, asked or not');
    assert.equal('week' in asked.body, false);
  }
});

test('/api/me, NOT ASKED: the sign-in is the sign-in it was, for everybody, whatever else the request carries in that field', async () => {
  for (const code of ['ZQAD11', 'ZQOP11', 'ZQGM11', 'ZQVW11', 'NOR123', 'ZQLS11']) {
    const plain = await me(book(), code);
    assert.equal(plain.statusCode, 200); assert.equal(plain.body.ok, true); assert.equal('week' in plain.body, false, code);
    for (const wk of ['', '0', 'true', '2', 'stay', 'out']) {
      const r = await me(book(), code, { wk });
      assert.deepEqual(r.body, plain.body, code + ' with wk=' + JSON.stringify(wk) + ' is the plain sign-in');
    }
  }
});

test('/api/me, THE COST: told to go, a code reads nothing after it is known (no settings, no zone, no stars), and writes nothing', async () => {
  const KNOW = ['access_codes', 'teams', 'roles'];                       // what authCodeResolvedPortal reads to know who this is, as every sign-in begins
  for (const code of ['ZQOP11', 'ZQGM11', 'ZQAD11', 'NOR123']) {
    const asked = counting(book()), plain = counting(book());
    assert.deepEqual((await me(asked.db, code, { wk: '1' })).body, { ok: false, week: 'out' });
    await me(plain.db, code);
    assert.deepEqual(asked.seen.filter(t => !KNOW.includes(t)), [], code + ' told to go touched: ' + asked.seen.join(', '));
    assert.ok(asked.seen.length >= 1, code + ': the code was looked up');
    assert.deepEqual(asked.seen, plain.seen.slice(0, asked.seen.length), code + ': it is the plain sign-in, stopped where the code is known (' + asked.seen.join(', ') + ')');
    assert.deepEqual(asked.writes, [], 'and wrote nothing');
    assert.ok(plain.seen.includes('settings') && plain.seen.length > asked.seen.length, code + ': the plain sign-in reads on (' + plain.seen.length + ' against ' + asked.seen.length + '), so the count above can see a read');
  }
  // a lost code that asks reads exactly what a lost code that does not ask reads
  const a = counting(book()), b = counting(book());
  await me(a.db, 'ZQLS11', { wk: '1' }); await me(b.db, 'ZQLS11');
  assert.deepEqual(a.seen, b.seen);
  // from a BROWSER the plain sign-in goes on to the web-link rule's settings row: the week's answer comes before that too
  for (const code of ['ZQOP11', 'ZQGM11', 'NOR123']) {
    const asked = counting(book()), plain = counting(book());
    assert.deepEqual((await meWeb(asked.db, code, { wk: '1' })).body, { ok: false, week: 'out' });
    await meWeb(plain.db, code);
    assert.deepEqual(asked.seen.filter(t => !KNOW.includes(t)), [], code + ' told to go from a browser touched: ' + asked.seen.join(', '));
    assert.deepEqual(asked.seen, plain.seen.slice(0, asked.seen.length), code + ' from a browser: ' + asked.seen.join(', '));
    assert.ok(plain.seen.includes('settings'));
  }
});

test('/api/me, THE WEEK HAS TURNED, AND THE OTHER RULES OF THE DOOR: a code another rule would turn away is told to go in the same two fields, never that rule\'s words', async () => {
  // a role ticked "app only" (the web-link rule), asking from a browser: without the question it is told the app-only words; with it, to go, like everybody
  const appOnly = () => book({ settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'APP_ONLY_ROLES', value: '["GMO"]' }] });
  const refused = await meWeb(appOnly(), 'ZQGM11');
  assert.equal(refused.statusCode, 403, JSON.stringify(refused.body)); assert.equal(refused.body.appOnly, true, 'the made-up book does tick the role');
  const asked = await meWeb(appOnly(), 'ZQGM11', { wk: '1' });
  assert.equal(asked.statusCode, 200); assert.deepEqual(asked.body, { ok: false, week: 'out' });
  // the system closed for everybody but the admin: the same
  const closed = () => book({ settings: [{ key: 'SYSTEM_OPEN', value: 'NO' }] });
  const c = await me(closed(), 'ZQGM11', { wk: '1' });
  assert.equal(c.statusCode, 200); assert.deepEqual(c.body, { ok: false, week: 'out' });
  // and a lost phone's code stays whatever those two say (it is answered before either is asked)
  for (const mk of [appOnly, closed]) {
    const l = await meWeb(mk(), 'ZQLS11', { wk: '1' });
    assert.equal(l.statusCode, 200); assert.equal(l.body.ok, true); assert.equal(l.body.week, 'stay');
  }
});

/* ============================================ the call door ============================================ */

test('api_callWeek: a handset registered as a lost phone stays, however the role was typed; every other handset goes; and it says nothing of why', async () => {
  assert.ok(CALL_FUNCTIONS.includes('api_callWeek'), 'registered at the call door');
  const db = book();
  const ask = dev => callApi(db, 'api_callWeek', [dev], Date.now());
  assert.deepEqual(await ask(DEV_LOST), { ok: true, week: 'stay' }, 'the handset the admin\'s press moved onto a row of its own');
  assert.deepEqual(await ask(DEV_HAND), { ok: true, week: 'stay' }, 'an officer\'s handset made lost by hand, the role typed in small letters');
  assert.deepEqual(await ask(' ' + DEV_LOST + ' '), { ok: true, week: 'stay' }, 'the id trimmed as every call trims it');
  for (const dev of [DEV_OFF, DEV_LEAD, DEV_GONE, 'a9999999999999999', 'ZQLS11', '', null, undefined, 0, {}, []]) {
    assert.deepEqual(await ask(dev), { ok: true, week: 'out' }, JSON.stringify(dev) + ' is signed out as before');
  }
  assert.deepEqual(await callApi(db, 'api_callWeek', [], Date.now()), { ok: true, week: 'out' }, 'asked with nothing');
  assert.deepEqual(await callApi(db, 'api_callWeek', [DEV_LOST, { anything: 1 }, 'else'], Date.now()), { ok: true, week: 'stay' }, 'only the handset is looked at');
  assert.doesNotMatch(JSON.stringify(await ask(DEV_LOST)), SECRET_WORDS);
});

test('api_callWeek, THE COST: one read of the handset\'s own row, no write, nothing else; and a database that cannot answer is an error, never "out"', async () => {
  for (const dev of [DEV_LOST, DEV_OFF, DEV_LEAD, DEV_GONE, 'a9999999999999999']) {
    const c = counting(book());
    await callApi(c.db, 'api_callWeek', [dev], Date.now());
    assert.deepEqual(c.seen, ['call_users'], dev + ' read: ' + c.seen.join(', '));
    assert.deepEqual(c.writes, []);
  }
  const none = counting(book());
  await callApi(none.db, 'api_callWeek', [''], Date.now());
  assert.deepEqual(none.seen, [], 'no handset named: nothing is read at all');
  // a register that cannot be read: the page must not take silence, or a fault, for "sign this handset out"
  const broken = fakeDb(tables(), { missingTables: ['call_users'] });
  await assert.rejects(callApi(broken, 'api_callWeek', [DEV_LOST], Date.now()));
  const r = await callDoor(broken, 'api_callWeek', [DEV_LOST]);
  assert.ok(r.statusCode >= 500, 'through the route it is a fault (' + r.statusCode + '), which the page reads as no answer');
  assert.equal(r.body.ok, false); assert.equal('week' in r.body, false);
});

test('api_callWeek THROUGH THE ROUTE, and what an older server says to it: the page leans on both shapes', async () => {
  const stay = await callDoor(book(), 'api_callWeek', [DEV_LOST]);
  assert.equal(stay.statusCode, 200); assert.deepEqual(stay.body, { ok: true, week: 'stay' });
  const out = await callDoor(book(), 'api_callWeek', [DEV_OFF]);
  assert.equal(out.statusCode, 200); assert.deepEqual(out.body, { ok: true, week: 'out' });
  // a name the door does not know is a 400 with ok:false: that is what a server from before this change answers the question with
  const old = await callDoor(book(), 'api_callWeekOfAnOlderServer', [DEV_LOST]);
  assert.equal(old.statusCode, 400); assert.equal(old.body.ok, false); assert.match(old.body.error, /^Unknown call API/);
});

test('NOTHING ELSE AT THE CALL DOOR MOVED: the boot, the sync and the ping make the trips they made, for a lost handset and for an ordinary one', async () => {
  const core = fs.readFileSync(path.join(ROOT, 'api/_lib/call-core.js'), 'utf8');
  assert.equal(core.split('weekWord(').length - 1, 1, 'the week\'s word is used once at the call door: in its own function');
  const fn = core.slice(core.indexOf('async function callWeek('), core.indexOf('\n}\n', core.indexOf('async function callWeek(')) + 3);
  assert.equal(fn.split('await ').length - 1, 1, 'one wait: the handset\'s row');
  assert.match(fn, /const cu = await userByDeviceSoft\(db, dev\);\s*return \{ ok: true, week: weekWord\(!!cu && isLostRole\(cu\.role\)\) \};/);
  for (const name of ['async function boot(', 'async function sync(', 'async function callBeat(', 'async function list(']) {
    const at = core.indexOf(name); assert.ok(at > 0, name);
    const body = core.slice(at, core.indexOf('\n}\n', at) + 3);        // a function of this file ends at the first brace in column one
    assert.ok(body.length > 200, name + ' was cut whole');
    assert.equal(/weekWord|WEEK_|callWeek/.test(body), false, name + ' knows nothing of the week');
  }
});

/* ============================================ the portal page, run on a stand-in ============================================ */

const lineOf = (src, start) => { const l = src.split('\n').find(x => x.startsWith(start)); assert.ok(l, start + ' is in the page'); return l; };
const fnOf = (src, name) => { const m = src.match(new RegExp('\\nfunction ' + name + '\\([^)]*\\)\\{[\\s\\S]*?\\n\\}')); assert.ok(m, name + ' is in the page'); return m[0]; };
const APP_BOOT = (() => {
  const from = APP.indexOf("  var saved = load('hopeCode');"), to = APP.indexOf("})();\n</script>\n<script src=\"/brand.js\">");
  assert.ok(from > 0 && to > from, 'the portal\'s restore of a kept code is where it was');
  return APP.slice(from, to);
})();

function portalPage({ kept = 'ZQOP11', week = THIS_WEEK, answer, signedIn = false }) {
  const ls = new Map(), heard = [], urls = [], els = {}, timers = [], started = [], said = [], order = [], count = { reloads: 0, forgot: 0, weekOut: 0, applied: 0 };
  if (kept) ls.set('hopeCode', kept);
  if (week) ls.set('hopeCodeWeek', week);
  const el = sel => els[sel] || (els[sel] = { textContent: '', value: 'typed', cls: new Set(), classList: { add: c => els[sel].cls.add(c), remove: c => els[sel].cls.delete(c) } });
  const S = { code: signedIn ? kept : '', me: signedIn ? { name: 'x' } : null, buildBehind: null };
  const ctx = vm.createContext({
    S, BUILD: 'this-build', Date, JSON, Promise, encodeURIComponent, String, Error, console,
    load: k => ls.get(k) || '', store: (k, v) => { order.push((v == null ? 'drop:' : 'set:') + k); if (v == null) ls.delete(k); else ls.set(k, v); },
    $: el, hopeVia_: () => 'web',
    pushOfficerCode_: c => heard.push(c), helperForget_: () => { count.forgot++; order.push('forget'); }, signInSaid_: b => said.push(b),
    start: body => { started.push(body); S.me = body; ls.set('hopeCodeWeek', THIS_WEEK); },
    weekLoggedOut_: () => { count.weekOut++; ls.delete('hopeCode'); ls.delete('hopeCodeWeek'); heard.push(''); },
    buildApply_: () => { count.applied++; },
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, location: { reload: () => { count.reloads++; } },
    fetch: url => {
      urls.push(url);
      const a = answer(url);
      if (a == null) return Promise.reject(new TypeError('Failed to fetch'));
      return Promise.resolve({ status: a.status, text: () => Promise.resolve(a.text != null ? a.text : JSON.stringify(a.body)) });
    },
  });
  vm.runInContext([lineOf(APP, 'function today(){'), lineOf(APP, 'function addDays(key,n){'), fnOf(APP, 'lastFridayKey_'), lineOf(APP, 'function weekStillOk_(){'),
    fnOf(APP, 'weekSaid_'), fnOf(APP, 'readJson_'), fnOf(APP, 'buildWatch_')].join('\n'), ctx);
  return { ctx, S, ls, heard, urls, els, el, timers, started, said, order, count,
    boot: async () => { vm.runInContext('(function(){\n' + APP_BOOT + '\n})();', ctx); await tick(); },
    watch: async () => { vm.runInContext('buildWatch_();', ctx); await tick(); } };
}
const SIGNED_IN = { ok: true, name: 'DEMO OPM ONE', role: 'OPM', tabs: ['dashboard'], build: 'this-build' };
const LOST_STAYS = { ok: true, name: 'DEMO MANAGER ONE', role: 'OFFICER', tabs: [], build: 'this-build', week: 'stay' };
const TOLD_OUT = { ok: false, week: 'out' };

test('THE PAGE\'S OWN READING OF THE ANSWER (portal): stay only on the server\'s own word; out on its word, a refused code or an older server; anything else is no answer', () => {
  const ctx = vm.createContext({});
  vm.runInContext(fnOf(APP, 'weekSaid_'), ctx);
  const said = (status, body) => vm.runInContext('weekSaid_(' + JSON.stringify({ status, body }) + ')', ctx);
  assert.equal(said(200, LOST_STAYS), 'stay');
  assert.equal(said(200, { week: 'stay' }), 'stay');
  assert.equal(said(200, TOLD_OUT), 'out');
  assert.equal(said(200, SIGNED_IN), 'out', 'an older server\'s ordinary answer: it does not know the question, so the device signs out as it always did');
  assert.equal(said(401, { ok: false, error: 'Invalid access code.' }), 'out', 'a code the server refuses');
  assert.equal(said(403, { ok: false, error: 'x', appOnly: true }), 'out');
  assert.equal(said(401, { ok: false, error: 'x', needId: true }), 'out');
  for (const [s, b] of [[500, { ok: false, error: 'x' }], [503, { ok: false, error: 'x' }], [502, {}], [429, { ok: false, error: 'slow down' }], [400, { ok: false }], [404, { ok: false }],
    [200, {}], [200, { hello: 1 }], [200, { week: 'maybe' }], [204, null], [0, null], [401, {}], [401, { error: 'not ours' }], [500, { week: 'out' }], [503, { week: 'stay' }], [401, { week: 'stay' }]]) {
    assert.equal(said(s, b), '', s + ' ' + JSON.stringify(b) + ' is nothing to go by: nothing is dropped (a fault is a fault, whatever it carries)');
  }
  assert.equal(vm.runInContext('weekSaid_(null)', ctx), ''); assert.equal(vm.runInContext('weekSaid_(undefined)', ctx), ''); assert.equal(vm.runInContext('weekSaid_({})', ctx), '');
});

test('THE PORTAL, OPENED IN THE SAME WEEK: the kept code is restored exactly as before, and the week\'s question is not asked', async () => {
  const p = portalPage({ week: THIS_WEEK, answer: () => ({ status: 200, body: SIGNED_IN }) });
  await p.boot();
  assert.deepEqual(p.urls, ['/api/me?code=ZQOP11&zone=1&via=web'], 'the one request it always made, word for word');
  assert.equal(p.started.length, 1); assert.deepEqual(p.heard, ['ZQOP11']); assert.equal(p.ls.get('hopeCode'), 'ZQOP11');
  assert.equal(p.timers.length, 0, 'no deadline is set'); assert.equal(p.el('#inErr').textContent, '');
  // and a code refused in the same week is dropped as before, told why when the server says why
  const q = portalPage({ week: THIS_WEEK, answer: () => ({ status: 403, body: { ok: false, error: 'app only', appOnly: true } }) });
  await q.boot();
  assert.equal(q.ls.has('hopeCode'), false); assert.deepEqual(q.heard, ['']); assert.equal(q.count.forgot, 1); assert.equal(q.said.length, 1);
  // nothing kept, nothing asked
  const none = portalPage({ kept: '', week: '', answer: () => { throw new Error('asked'); } });
  await none.boot();
  assert.deepEqual(none.urls, []);
});

test('THE PORTAL, OPENED AFTER A FRIDAY, A SIGN-IN THE SERVER KEEPS: it asks, stays signed in, and the app is told to go on with the code, never to stop', async () => {
  for (const week of [LAST_WEEK, '2026-11-27', '']) {                    // last week's stamp, an old one, and a device signed in before the stamp existed
    const p = portalPage({ kept: 'ZQLS11', week, answer: () => ({ status: 200, body: LOST_STAYS }) });
    await p.boot();
    assert.deepEqual(p.urls, ['/api/me?code=ZQLS11&zone=1&via=web&wk=1'], 'the same request, with the question on it');
    assert.equal(p.started.length, 1, 'it is signed in'); assert.equal(p.started[0].week, 'stay');
    assert.equal(p.ls.get('hopeCode'), 'ZQLS11', 'the code is kept'); assert.equal(p.ls.get('hopeCodeWeek'), THIS_WEEK, 'and stamped with this week');
    assert.deepEqual(p.heard, ['ZQLS11'], 'the app heard the code, and never an empty one');
    assert.equal(p.el('#inErr').textContent, '', 'no word of a new week is left on the page');
    assert.equal(p.count.forgot, 0); assert.equal(p.count.reloads, 0);
    assert.equal(p.el('#signin').cls.has('booting'), true, 'the sign-in box was never shown (start() takes the screen from here)');
    // the deadline that would show the box does nothing once the page is in
    assert.equal(p.timers.length, 1); assert.equal(p.timers[0].ms, 6000);
    p.timers[0].fn();
    assert.equal(p.el('#signin').cls.has('booting'), true);
  }
});

test('THE PORTAL, OPENED AFTER A FRIDAY, EVERYBODY ELSE: signed out exactly as before -- the code and its stamp dropped, the app told nobody is in, the words under the box', async () => {
  const outs = [
    ['the server\'s own word', { status: 200, body: TOLD_OUT }, 0],
    ['an older server\'s ordinary answer', { status: 200, body: SIGNED_IN }, 0],
    ['a code the server no longer knows', { status: 401, body: { ok: false, error: 'Invalid access code.' } }, 1],
    ['a role turned away from the web link (older server)', { status: 403, body: { ok: false, error: 'app only', appOnly: true } }, 1],
  ];
  for (const [what, a, forgot] of outs) {
    const p = portalPage({ week: LAST_WEEK, answer: () => a });
    await p.boot();
    assert.deepEqual(p.urls, ['/api/me?code=ZQOP11&zone=1&via=web&wk=1'], what);
    assert.equal(p.ls.has('hopeCode'), false, what + ': the code is dropped'); assert.equal(p.ls.has('hopeCodeWeek'), false, what + ': and its stamp');
    assert.deepEqual(p.heard, [''], what + ': the app is told nobody is signed in, once');
    assert.match(p.el('#inErr').textContent, WEEK_WORDS, what + ': the words it always showed');
    assert.equal(p.el('#signin').cls.has('booting'), false, what + ': the box is shown');
    assert.equal(p.started.length, 0); assert.equal(p.S.code, '', 'the page holds no code (so a later return to the tab does not send it to the launcher)');
    assert.equal(p.count.forgot, forgot, what + (forgot ? ': a code the server REFUSES takes the helper\'s conversation with it (Part 336)' : ': the week\'s own sign-out leaves the helper\'s conversation for the same person\'s next sign-in, as it always did'));
    assert.equal(p.said.length, 0, 'the week\'s words stand: no other reason is put over them');
    assert.equal(p.el('#code').value, 'typed', 'what is in the code box is not touched');
    assert.equal(p.count.reloads, 0);
  }
});

/* A REFUSED CODE FORGETS, AT THE TURN OF THE WEEK TOO (handbook Part 167, addendum 2, finding F3: "every road that drops the code forgets the conversation"; Part 336).
   The helper's conversation is kept in the browser under a mark of the CODE. Until Part 335 the weekly branch at load asked the server nothing, so it could not know a code
   had been refused: it dropped the code and left the conversation, and whoever was next given that code on that browser was shown it. The page asks now, so it knows.
   AS THE SERVER STANDS, only the first of the three refusals below reaches a page at the turn of the week: a code it KNOWS is answered its week's word before the web-link
   rule and the own-ID rule are asked (the tests of /api/me above). The page is held to all three so that it does not lean on that order: whatever is refused by status
   forgets, as the ordinary start does for the same answers. */
test('THE PORTAL, OPENED AFTER A FRIDAY, A CODE THE SERVER REFUSES: the helper\'s kept conversation goes BEFORE the code, as at any other load; a code the server still knows keeps it', async () => {
  const refused = [
    ['a code the server no longer knows', { status: 401, body: { ok: false, error: 'Invalid access code.' } }],
    ['a role turned away from the web link', { status: 403, body: { ok: false, error: 'app only', appOnly: true } }],
    ['a role that must sign in with its Staff ID', { status: 401, body: { ok: false, error: 'id', needId: true } }],
  ];
  for (const [what, a] of refused) {
    const p = portalPage({ week: LAST_WEEK, answer: () => a });
    await p.boot();
    assert.equal(p.count.forgot, 1, what + ': forgotten, once');
    assert.deepEqual(p.order, ['forget', 'drop:hopeCode', 'drop:hopeCodeWeek'], what + ': the conversation first, then the code and its stamp, and nothing else is written');
    assert.equal(p.ls.has('hopeCode'), false); assert.deepEqual(p.heard, ['']); assert.match(p.el('#inErr').textContent, WEEK_WORDS, what + ': the weekly words stand');
    assert.equal(p.said.length, 0, what + ': no other reason is put over them'); assert.equal(p.started.length, 0);
  }
  // a code the server still KNOWS is signed out by the week and nothing more: the same person signs in again and finds their own conversation
  for (const [what, a] of [['the server\'s own word', { status: 200, body: TOLD_OUT }], ['an older server\'s ordinary answer', { status: 200, body: SIGNED_IN }]]) {
    const p = portalPage({ week: LAST_WEEK, answer: () => a });
    await p.boot();
    assert.equal(p.count.forgot, 0, what); assert.deepEqual(p.order, ['drop:hopeCode', 'drop:hopeCodeWeek'], what);
  }
  // a sign-in the server keeps, and no answer at all, forget nothing
  for (const a of [{ status: 200, body: LOST_STAYS }, { status: 500, body: { ok: false, error: 'boom' } }, { status: 401, body: {} }, null]) {
    const p = portalPage({ kept: 'ZQLS11', week: LAST_WEEK, answer: () => a });
    await p.boot();
    assert.equal(p.count.forgot, 0, JSON.stringify(a)); assert.equal(p.ls.get('hopeCode'), 'ZQLS11', JSON.stringify(a));
  }
  // and a refusal that arrives AFTER the person signed in again (here, or in another tab) is the old question's answer: nothing of the fresh sign-in is forgotten
  for (const here of [false, true]) {
    const p = portalPage({ week: LAST_WEEK, answer: () => ({ status: 401, body: { ok: false, error: 'Invalid access code.' } }) });
    const realFetch = p.ctx.fetch;
    p.ctx.fetch = url => { const out = realFetch(url); p.ls.set('hopeCode', 'ZQGM11'); p.ls.set('hopeCodeWeek', THIS_WEEK); if (here) p.S.me = { name: 'signed in here' }; return out; };
    await p.boot();
    assert.equal(p.count.forgot, 0, 'the late refusal forgets nothing'); assert.deepEqual(p.order, []); assert.equal(p.ls.get('hopeCode'), 'ZQGM11');
  }
});

test('THE PORTAL, OPENED AFTER A FRIDAY, NO ANSWER: nothing is dropped -- the code, its stamp and the app\'s reporting stay, and the box with the words is the way in', async () => {
  const nones = [
    ['the server is down', { status: 500, body: { ok: false, error: 'boom' } }],
    ['the database is out', { status: 503, body: { ok: false, error: 'Could not load.' } }],
    ['a gateway answers in its own words', { status: 502, text: '<html>Bad gateway</html>' }],
    ['a sign-in wall of a network answers instead of the server', { status: 200, text: '<html>Please log in to the wifi</html>' }],
    ['something that is not the server\'s answer', { status: 200, body: { hello: 'world' } }],
    ['too many requests', { status: 429, body: { ok: false, error: 'slow down' } }],
    ['no connection at all', null],
  ];
  for (const [what, a] of nones) {
    const p = portalPage({ kept: 'ZQLS11', week: LAST_WEEK, answer: () => a });
    await p.boot();
    assert.equal(p.urls.length, 1, what);
    assert.equal(p.ls.get('hopeCode'), 'ZQLS11', what + ': the code is kept'); assert.equal(p.ls.get('hopeCodeWeek'), LAST_WEEK, what + ': the stamp is left as it was, so the next opening asks again');
    assert.deepEqual(p.heard, [], what + ': the app is told nothing, so it goes on reporting');
    assert.match(p.el('#inErr').textContent, WEEK_WORDS); assert.equal(p.el('#signin').cls.has('booting'), false, what + ': the box is shown');
    assert.equal(p.started.length, 0); assert.equal(p.count.forgot, 0); assert.equal(p.count.reloads, 0);
  }
});

test('THE PORTAL, A SLOW ANSWER: the box and the words are shown after six seconds, nothing is dropped meanwhile, and the answer still decides when it comes', async () => {
  for (const [body, want] of [[LOST_STAYS, 'stay'], [TOLD_OUT, 'out']]) {
    let let_go;
    const held = new Promise(r => { let_go = r; });
    const p = portalPage({ kept: 'ZQLS11', week: LAST_WEEK, answer: () => ({ status: 200, body }) });
    const realFetch = p.ctx.fetch;
    p.ctx.fetch = url => held.then(() => realFetch(url));
    await p.boot();
    assert.equal(p.el('#signin').cls.has('booting'), true, 'waiting: the box is not painted');
    assert.equal(p.timers.length, 1); assert.equal(p.timers[0].ms, 6000);
    p.timers[0].fn();
    assert.equal(p.el('#signin').cls.has('booting'), false, 'six seconds on: the box is shown');
    assert.match(p.el('#inErr').textContent, WEEK_WORDS);
    assert.equal(p.ls.get('hopeCode'), 'ZQLS11'); assert.deepEqual(p.heard, [], 'and nothing has been dropped');
    let_go(); await tick();
    if (want === 'stay') { assert.equal(p.started.length, 1); assert.deepEqual(p.heard, ['ZQLS11']); assert.equal(p.el('#inErr').textContent, ''); }
    else { assert.equal(p.ls.has('hopeCode'), false); assert.deepEqual(p.heard, ['']); assert.match(p.el('#inErr').textContent, WEEK_WORDS); }
  }
});

test('THE PORTAL, SIGNED IN AGAIN WHILE THE QUESTION WAS OUT: the late answer drops nothing -- another tab\'s sign-in reloads this one, this tab\'s own is left alone', async () => {
  for (const here of [false, true]) {
    const p = portalPage({ week: LAST_WEEK, answer: () => ({ status: 200, body: TOLD_OUT }) });
    const realFetch = p.ctx.fetch;
    p.ctx.fetch = url => { const out = realFetch(url); p.ls.set('hopeCode', 'ZQGM11'); p.ls.set('hopeCodeWeek', THIS_WEEK); if (here) p.S.me = { name: 'signed in here' }; return out; };
    await p.boot();
    assert.equal(p.ls.get('hopeCode'), 'ZQGM11', 'the fresh sign-in is not thrown away by the old question\'s answer');
    assert.equal(p.ls.get('hopeCodeWeek'), THIS_WEEK); assert.deepEqual(p.heard, [], 'and the app is not told to stop');
    assert.equal(p.count.reloads, here ? 0 : 1); assert.equal(p.started.length, 0);
  }
});

test('AN OPEN PORTAL TAB AT THE TURN OF THE WEEK: its one 15-minute request carries the question; stay stamps the week, out shows the full-page message, no answer changes nothing', async () => {
  // the same week: the request it always made, and the version check it is for
  const same = portalPage({ signedIn: true, week: THIS_WEEK, answer: () => ({ status: 200, body: { ...SIGNED_IN, build: 'a-newer-build' } }) });
  await same.watch();
  assert.deepEqual(same.urls, ['/api/me?code=ZQOP11&via=web']); assert.equal(same.count.weekOut, 0);
  assert.equal(same.S.buildBehind.build, 'a-newer-build'); assert.equal(same.count.applied, 1, 'the version check goes on as before');
  // a sign-in the server keeps
  const stay = portalPage({ kept: 'ZQLS11', signedIn: true, week: LAST_WEEK, answer: () => ({ status: 200, body: { ...LOST_STAYS, build: 'a-newer-build' } }) });
  await stay.watch();
  assert.deepEqual(stay.urls, ['/api/me?code=ZQLS11&via=web&wk=1']);
  assert.equal(stay.count.weekOut, 0, 'not signed out'); assert.equal(stay.ls.get('hopeCodeWeek'), THIS_WEEK, 'stamped, so the next tick does not ask again');
  assert.equal(stay.ls.get('hopeCode'), 'ZQLS11'); assert.deepEqual(stay.heard, []); assert.equal(stay.count.applied, 1, 'and the version check still runs on the same answer');
  await stay.watch();
  assert.equal(stay.urls[1], '/api/me?code=ZQLS11&via=web', 'the next tick is an ordinary one');
  // everybody else
  for (const a of [{ status: 200, body: TOLD_OUT }, { status: 200, body: SIGNED_IN }, { status: 401, body: { ok: false, error: 'Invalid access code.' } }]) {
    const out = portalPage({ signedIn: true, week: LAST_WEEK, answer: () => a });
    await out.watch();
    assert.deepEqual(out.urls, ['/api/me?code=ZQOP11&via=web&wk=1']);
    assert.equal(out.count.weekOut, 1, 'signed out by the same full-page message as before: ' + JSON.stringify(a.body));
    assert.equal(out.count.applied, 0); assert.equal(out.S.buildBehind, null);
  }
  // no answer: not signed out, not stamped (the next tick asks again)
  for (const a of [{ status: 500, body: { ok: false, error: 'boom' } }, { status: 502, text: 'Bad gateway' }, null]) {
    const none = portalPage({ kept: 'ZQLS11', signedIn: true, week: LAST_WEEK, answer: () => a });
    await none.watch();
    assert.equal(none.count.weekOut, 0); assert.equal(none.ls.get('hopeCodeWeek'), LAST_WEEK); assert.equal(none.ls.get('hopeCode'), 'ZQLS11'); assert.deepEqual(none.heard, []);
    await none.watch();
    assert.equal(none.urls.length, 2); assert.match(none.urls[1], /&wk=1$/, 'asked again on the next tick');
  }
  // signed in again in another tab while the question was out: nothing is done to this one
  const race = portalPage({ signedIn: true, week: LAST_WEEK, answer: () => ({ status: 200, body: TOLD_OUT }) });
  const realFetch = race.ctx.fetch;
  race.ctx.fetch = url => { const out = realFetch(url); race.ls.set('hopeCodeWeek', THIS_WEEK); return out; };
  await race.watch();
  assert.equal(race.count.weekOut, 0); assert.equal(race.ls.get('hopeCode'), 'ZQOP11');
  // not signed in: nothing is asked
  const idle = portalPage({ signedIn: false, week: LAST_WEEK, answer: () => { throw new Error('asked'); } });
  await idle.watch();
  assert.deepEqual(idle.urls, []);
});

test('THE PORTAL PAGE, AS WRITTEN: the week is never acted on without the server\'s answer, and the full-page sign-out has one caller', () => {
  assert.doesNotMatch(APP, /if \(!weekStillOk_\(\)\) \{/, 'no place signs out on the device\'s clock alone');
  assert.equal(APP.split('weekLoggedOut_()').length - 1, 2, 'its definition and the open tab\'s answer');
  assert.equal(APP.split("'&wk=1'").length - 1, 2, 'the question rides the two requests the page already made: the restore and the 15-minute tick');
  assert.equal(APP.split('weekSaid_(x)').length - 1, 3, 'one reading of the answer, used by both');
  assert.match(APP_BOOT, /var turned = !weekStillOk_\(\);/);
  assert.match(APP_BOOT, /if \(w === 'out'\) \{ if \(x\.status > 299\) helperForget_\(\); store\('hopeCode', null\); store\('hopeCodeWeek', null\); pushOfficerCode_\(''\); S\.code = ''; \}\s*\n\s*if \(w !== 'stay'\) \{ \$\('#signin'\)\.classList\.remove\('booting'\); return; \}/,
    'the code is dropped only on "out" (and the helper\'s conversation with it only when the server REFUSED the code: Part 336); every answer but "stay" shows the box');
  // the words the pages test for are the server's own
  assert.ok(APP.includes("b.week === '" + L.WEEK_STAY + "'") && APP.includes("b.week === '" + L.WEEK_OUT + "'"));
  assert.ok(APP.includes("'&" + L.WEEK_ASK + "=1'"));
});

/* ============================================ the HOPE Calls page, run on a stand-in ============================================ */

const CALL_BOOT_HEAD = (() => {
  const from = CALL.indexOf('function boot(weekKept){'), to = CALL.indexOf('  loadCacheFromDevice_();', from);
  assert.ok(from > 0 && to > from, 'the call page\'s start is where it was');
  return CALL.slice(from, to) + '  reached.push(weekKept === true ? "kept" : "plain");\n}';
})();

function callPage({ week = THIS_WEEK, loggedOut = false, answers = [], brokenStore = false }) {
  const ls = new Map(), asked = [], timers = [], els = {}, reached = [], count = { logouts: 0, logoutArgs: [], syncs: 0, aborted: 0, pings: 0, bells: 0, saved: 0 }, ticks = [], heard = {};
  if (week) ls.set('hcWeek', week);
  if (loggedOut) ls.set('hcLoggedOut', '1');
  ls.set('hcBoot_v1', '{"ok":true}'); ls.set('hopeCode', 'ZQLS11');
  const el = sel => els[sel] || (els[sel] = { cls: new Set(), classList: { add: c => els[sel].cls.add(c), remove: c => els[sel].cls.delete(c) } });
  el('#bootErr').cls.add('hide');                                         // as the page is written: the note is hidden until something shows it
  let n = 0;
  const ctx = vm.createContext({
    Date, JSON, Promise, String, Error, console, reached, DEV: DEV_LOST, S: { workspace: '', wsCode: '', boot: { ok: true } }, window: {},
    localStorage: { getItem: k => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => { if (brokenStore) throw new Error('QuotaExceededError'); ls.set(k, String(v)); }, removeItem: k => { ls.delete(k); } },
    $: el, hopeVia_: () => 'app',
    doLogout: () => { count.logouts++; count.logoutArgs.push(vm.runInContext('weekStart_', ctx)); ls.set('hcLoggedOut', '1'); ls.delete('hopeCode'); ls.delete('hcBoot_v1'); },
    doSync: () => { count.syncs++; },
    versionPing_: () => { count.pings++; }, bellRefresh: () => { count.bells++; }, saveUi_: () => { count.saved++; },
    AbortController: class { constructor() { this.signal = {}; } abort() { count.aborted++; } },
    setTimeout: (fn, ms) => { timers.push({ fn, ms, live: true }); return timers.length; },
    clearTimeout: id => { if (timers[id - 1]) timers[id - 1].live = false; },
    setInterval: (fn, ms) => { ticks.push({ fn, ms }); return ticks.length; }, clearInterval: () => {},
    document: { hidden: false, addEventListener: (ev, fn) => { heard[ev] = fn; } },
    fetch: (url, opt) => {
      asked.push({ url, method: opt.method, body: JSON.parse(opt.body) });
      if (asked.length > 12) return new Promise(() => {});                // a page that asks on and on is stopped here: a loop fails a test, it never hangs one
      const a = answers[Math.min(n++, answers.length - 1)];
      if (a == null) return Promise.reject(new TypeError('Failed to fetch'));
      if (a === 'never') return new Promise(() => {});
      return Promise.resolve({ status: a.status, text: () => Promise.resolve(a.text != null ? a.text : JSON.stringify(a.body)) });
    },
  });
  vm.runInContext([fnOf(CALL, 'lastFridayKey_'), lineOf(CALL, 'function weekStillOk_(){'), lineOf(CALL, 'var weekAsking_ = false, weekStart_ = false;'), fnOf(CALL, 'weekSaid_'), fnOf(CALL, 'weekAsk_'),
    fnOf(CALL, 'weekTurned_'), fnOf(CALL, 'weekOpenOk_'), fnOf(CALL, 'readJson_'), CALL_BOOT_HEAD, 'var syncVisListenerAdded = false;', fnOf(CALL, 'startSyncLoop')].join('\n'), ctx);
  return { ctx, ls, asked, timers, els, el, reached, count, ticks, heard,
    boot: async (...a) => { ctx.bootArgs = a; vm.runInContext('boot.apply(null, bootArgs);', ctx); await tick(10); },
    openOk: async () => { const r = vm.runInContext('weekOpenOk_()', ctx); await tick(10); return r; },
    asking: () => vm.runInContext('weekAsking_', ctx) };
}
const STAY = { status: 200, body: { ok: true, week: 'stay' } }, OUT = { status: 200, body: { ok: true, week: 'out' } };
const OLDER = { status: 400, body: { ok: false, error: 'Unknown call API: api_callWeek' } }, FAULT = { status: 500, body: { ok: false, error: 'boom' } };

test('THE PAGE\'S OWN READING OF THE ANSWER (HOPE Calls): stay and out only on the server\'s own words; an older server is out, as before; anything else is no answer', () => {
  const ctx = vm.createContext({});
  vm.runInContext(fnOf(CALL, 'weekSaid_'), ctx);
  const said = (status, body) => vm.runInContext('weekSaid_(' + JSON.stringify({ status, body }) + ')', ctx);
  assert.equal(said(200, { ok: true, week: 'stay' }), 'stay');
  assert.equal(said(200, { ok: true, week: 'out' }), 'out');
  assert.equal(said(400, { ok: false, error: 'Unknown call API: api_callWeek' }), 'out', 'a server from before this change: the handset is signed out as it always was');
  for (const [s, b] of [[500, { ok: false, error: 'x' }], [503, { ok: false }], [502, {}], [429, { ok: false }], [403, { ok: false, appOnly: true }], [401, { ok: false }], [404, { ok: false }],
    [200, {}], [200, { ok: true }], [200, { ok: true, week: 'maybe' }], [400, {}], [400, { error: 'not ours' }], [500, { week: 'stay' }], [500, { week: 'out' }], [0, null]]) {
    assert.equal(said(s, b), '', s + ' ' + JSON.stringify(b) + ' is nothing to go by');
  }
  assert.equal(vm.runInContext('weekSaid_(null)', ctx), ''); assert.equal(vm.runInContext('weekSaid_({})', ctx), '');
});

test('HOPE CALLS, STARTED IN THE SAME WEEK: nothing is asked and the start goes on exactly as before', async () => {
  const p = callPage({ week: THIS_WEEK, answers: [STAY] });
  await p.boot();
  assert.deepEqual(p.asked, [], 'no request for the week'); assert.deepEqual(p.reached, ['plain']); assert.equal(p.count.logouts, 0);
  assert.equal(await p.openOk(), true, 'and the open handset\'s tick carries on to its sync'); assert.deepEqual(p.asked, []);
});

test('HOPE CALLS, STARTED AFTER A FRIDAY, A HANDSET THE SERVER KEEPS: one small question, then the ordinary start -- nothing is signed out, nothing is cleared', async () => {
  for (const week of [LAST_WEEK, '2026-11-27', '']) {                    // last week's stamp, an old one, and a handset that entered before the stamp existed
    const p = callPage({ week, answers: [STAY] });
    await p.boot();
    assert.equal(p.asked.length, 1);
    assert.deepEqual(p.asked[0], { url: '/api/call', method: 'POST', body: { fn: 'api_callWeek', args: [DEV_LOST], workspace: '', code: '', via: 'app' } }, 'the question, on the call door, by the handset\'s own id');
    assert.equal(p.count.logouts, 0, 'not signed out'); assert.deepEqual(p.reached, ['kept'], 'the start carries on from where the week check stood');
    assert.equal(p.ls.get('hcWeek'), THIS_WEEK, 'stamped with this week'); assert.equal(p.ls.get('hopeCode'), 'ZQLS11', 'the portal\'s kept code is not touched');
    assert.equal(p.ls.get('hcBoot_v1'), '{"ok":true}', 'nor what the handset remembers'); assert.equal(p.ls.has('hcLoggedOut'), false);
    assert.equal(p.asking(), false);
  }
});

test('HOPE CALLS, A HANDSET WHOSE STORAGE CANNOT BE WRITTEN: kept by the server, it starts once (never a loop of questions), and an open one asks again each tick', async () => {
  const p = callPage({ week: LAST_WEEK, brokenStore: true, answers: [STAY] });
  await p.boot();
  assert.equal(p.asked.length, 1, 'one question, not one after another'); assert.deepEqual(p.reached, ['kept'], 'the start goes on, once');
  assert.equal(p.ls.get('hcWeek'), LAST_WEEK, 'the stamp could not be written'); assert.equal(p.count.logouts, 0);
  assert.equal(await p.openOk(), false); assert.equal(p.asked.length, 2); assert.equal(p.count.syncs, 1, 'and its sync still runs once the server has said stay');
});

test('HOPE CALLS, STARTED AFTER A FRIDAY, EVERY OTHER HANDSET: signed out by the same doLogout() as before, after the one question', async () => {
  for (const [what, a] of [['the server\'s own word', OUT], ['an older server', OLDER]]) {
    const p = callPage({ week: LAST_WEEK, answers: [a] });
    await p.boot();
    assert.equal(p.asked.length, 1, what); assert.equal(p.count.logouts, 1, what + ': signed out, once'); assert.deepEqual(p.reached, [], what + ': the start does not go on');
    assert.equal(p.ls.get('hcLoggedOut'), '1'); assert.equal(p.asking(), false);
    assert.deepEqual(p.count.logoutArgs, [true], what + ': it is the START\'s sign-out (the one that tells neither the app nor the helper, as the start always did)');
    assert.equal(vm.runInContext('weekStart_', p.ctx), false, what + ': and the mark is down again once it has run');
  }
  // already signed out (it has not registered again yet): the old road at once, and the server is not asked
  const out = callPage({ week: LAST_WEEK, loggedOut: true, answers: [STAY] });
  await out.boot();
  assert.deepEqual(out.asked, [], 'a handset that is already signed out is not asked'); assert.equal(out.count.logouts, 1); assert.deepEqual(out.reached, []);
  assert.deepEqual(out.count.logoutArgs, [false], 'the bare call the start always made (it runs before brand.js is read, as it always did)');
});

test('HOPE CALLS, STARTED AFTER A FRIDAY, NO ANSWER: one more try, then the "server is not answering" note -- and nothing is signed out or cleared', async () => {
  for (const [what, a] of [['a fault', FAULT], ['no connection', null], ['a gateway\'s own page', { status: 502, text: '<html>Bad gateway</html>' }], ['not the server\'s answer', { status: 200, body: { hello: 1 } }]]) {
    const p = callPage({ week: LAST_WEEK, answers: [a] });
    await p.boot();
    assert.equal(p.asked.length, 2, what + ': asked, and once more');
    assert.equal(p.count.logouts, 0, what + ': NOT signed out'); assert.deepEqual(p.reached, []);
    assert.equal(p.ls.get('hcWeek'), LAST_WEEK); assert.equal(p.ls.get('hopeCode'), 'ZQLS11'); assert.equal(p.ls.get('hcBoot_v1'), '{"ok":true}', what + ': nothing the handset holds is cleared');
    assert.equal(p.el('#bootErr').cls.has('hide'), false, what + ': the note with its Try again button is shown'); assert.equal(p.el('#bootSpin').cls.has('hide'), true);
    assert.equal(p.asking(), false);
  }
  // the second try is the answer when it has one
  const second = callPage({ week: LAST_WEEK, answers: [null, STAY] });
  await second.boot();
  assert.equal(second.asked.length, 2); assert.deepEqual(second.reached, ['kept']); assert.equal(second.count.logouts, 0);
  const second2 = callPage({ week: LAST_WEEK, answers: [FAULT, OUT] });
  await second2.boot();
  assert.equal(second2.count.logouts, 1);
  // Try again asks again (the button calls boot())
  const again = callPage({ week: LAST_WEEK, answers: [null, null, STAY] });
  await again.boot();
  assert.deepEqual(again.reached, []);
  await again.boot();
  assert.equal(again.asked.length, 3); assert.deepEqual(again.reached, ['kept']);
});

test('HOPE CALLS, A SERVER THAT NEVER ANSWERS: each try is given eight seconds, then it is no answer -- the handset is never left on a blank screen for ever, and never signed out', async () => {
  const p = callPage({ week: LAST_WEEK, answers: ['never'] });
  await p.boot();
  assert.equal(p.asked.length, 1); assert.equal(p.timers.length, 1); assert.equal(p.timers[0].ms, 8000);
  p.timers[0].fn(); await tick(10);
  assert.equal(p.count.aborted, 1, 'the stuck request is let go'); assert.equal(p.asked.length, 2, 'and tried once more');
  assert.equal(p.el('#bootErr').cls.has('hide'), true, 'the note is not shown before the second try ends');
  p.timers[1].fn(); await tick(10);
  assert.equal(p.asked.length, 2, 'two tries, no third'); assert.equal(p.count.logouts, 0);
  assert.equal(p.el('#bootSpin').cls.has('hide'), true); assert.equal(p.el('#bootErr').cls.has('hide'), false, 'then the note with its button');
  assert.equal(p.ls.get('hopeCode'), 'ZQLS11');
  // an answer that lands after its deadline is not acted on twice
  p.timers[0].fn(); p.timers[1].fn(); await tick(10);
  assert.equal(p.asked.length, 2); assert.equal(p.count.logouts, 0);
});

test('HOPE CALLS, OPEN ACROSS THE FRIDAY TURN (the sync tick and the return to the screen): asked once at a time; stay syncs and stamps, out signs out, no answer waits for the next tick', async () => {
  const stay = callPage({ week: LAST_WEEK, answers: [STAY] });
  assert.equal(await stay.openOk(), false, 'this tick does not sync by itself: the answer decides');
  assert.equal(stay.asked.length, 1); assert.equal(stay.count.syncs, 1, 'kept: the sync this tick was for runs'); assert.equal(stay.count.logouts, 0);
  assert.equal(stay.ls.get('hcWeek'), THIS_WEEK);
  assert.equal(await stay.openOk(), true, 'and the next tick is an ordinary one'); assert.equal(stay.asked.length, 1);

  const out = callPage({ week: LAST_WEEK, answers: [OUT] });
  assert.equal(await out.openOk(), false);
  assert.equal(out.count.logouts, 1); assert.equal(out.count.syncs, 0);
  assert.deepEqual(out.count.logoutArgs, [false], 'an OPEN handset is signed out by the full sign-out (the app is told), as it always was: never the start\'s');

  const none = callPage({ week: LAST_WEEK, answers: [null] });
  assert.equal(await none.openOk(), false);
  assert.equal(none.asked.length, 2); assert.equal(none.count.logouts, 0); assert.equal(none.count.syncs, 0, 'no sync on a week nobody has answered for');
  assert.equal(none.ls.get('hcWeek'), LAST_WEEK); assert.equal(none.asking(), false);
  assert.equal(await none.openOk(), false, 'the next tick asks again'); assert.equal(none.asked.length, 4);

  // the tick and the return to the screen together: one question, not two
  const both = callPage({ week: LAST_WEEK, answers: ['never'] });
  assert.equal(vm.runInContext('weekOpenOk_()', both.ctx), false); assert.equal(vm.runInContext('weekOpenOk_()', both.ctx), false);
  await tick(10);
  assert.equal(both.asked.length, 1, 'while one question is out, a second is not sent'); assert.equal(both.asking(), true);

  // registered again in another tab of the same browser while the question was out: nothing is signed out
  const race = callPage({ week: LAST_WEEK, answers: [OUT] });
  const realFetch = race.ctx.fetch;
  race.ctx.fetch = (u, o) => { const r = realFetch(u, o); race.ls.set('hcWeek', THIS_WEEK); return r; };
  assert.equal(await race.openOk(), false);
  assert.equal(race.count.logouts, 0, 'the fresh registration is not thrown out by the old question\'s answer'); assert.equal(race.count.syncs, 1);
});

test('HOPE CALLS, THE SYNC LOOP ITSELF: its tick and the return to the screen both go through the week\'s question, and neither asks anything in the same week or with the screen off', async () => {
  // the same week: the loop is the loop it was
  const same = callPage({ week: THIS_WEEK, answers: [OUT] });
  vm.runInContext('startSyncLoop();', same.ctx);
  assert.equal(same.count.syncs, 1, 'the sync at the start'); assert.equal(same.ticks.length, 1); assert.equal(same.ticks[0].ms, 300000, 'every five minutes unless the server says otherwise');
  same.ticks[0].fn(); same.heard.visibilitychange(); await tick(10);
  assert.equal(same.count.syncs, 3, 'the tick and the return to the screen sync'); assert.deepEqual(same.asked, [], 'and nothing is asked about the week');
  // the week turns while the handset is open: a handset the server keeps
  const kept = callPage({ week: THIS_WEEK, answers: [STAY] });
  vm.runInContext('startSyncLoop();', kept.ctx);
  kept.ls.set('hcWeek', LAST_WEEK);
  kept.ticks[0].fn(); await tick(10);
  assert.equal(kept.asked.length, 1, 'the tick asks'); assert.equal(kept.asked[0].body.fn, 'api_callWeek'); assert.equal(kept.count.logouts, 0); assert.equal(kept.count.syncs, 2, 'and syncs once it is kept');
  kept.ls.set('hcWeek', LAST_WEEK);
  kept.heard.visibilitychange(); await tick(10);
  assert.equal(kept.asked.length, 2, 'the return to the screen asks too'); assert.equal(kept.count.syncs, 3); assert.equal(kept.count.logouts, 0);
  // every other handset: signed out by the tick, and by the return to the screen
  for (const how of ['tick', 'screen']) {
    const out = callPage({ week: THIS_WEEK, answers: [OUT] });
    vm.runInContext('startSyncLoop();', out.ctx);
    out.ls.set('hcWeek', LAST_WEEK);
    if (how === 'tick') out.ticks[0].fn(); else out.heard.visibilitychange();
    await tick(10);
    assert.equal(out.asked.length, 1, how); assert.equal(out.count.logouts, 1, how + ': signed out as before'); assert.equal(out.count.syncs, 1, how + ': and no sync of a handset that is going');
    assert.deepEqual(out.count.logoutArgs, [false], how + ': the full sign-out');
  }
  // the screen is off: nothing is asked and nothing syncs, in any week
  const dark = callPage({ week: LAST_WEEK, answers: [OUT] });
  vm.runInContext('startSyncLoop();', dark.ctx);
  dark.ctx.document.hidden = true;
  dark.ticks[0].fn(); dark.heard.visibilitychange(); await tick(10);
  assert.deepEqual(dark.asked, []); assert.equal(dark.count.logouts, 0); assert.equal(dark.count.syncs, 1);
  // not entered (no boot answer held): the return to the screen does nothing
  const cold = callPage({ week: LAST_WEEK, answers: [OUT] });
  vm.runInContext('startSyncLoop(); S.boot = null;', cold.ctx);
  cold.heard.visibilitychange(); await tick(10);
  assert.deepEqual(cold.asked, []); assert.equal(cold.count.logouts, 0);
});

test('THE SIGN-OUT ITSELF, at the start of the page and anywhere else: everybody but a lost phone is signed out EXACTLY as before', () => {
  /* Before Part 335 the week's sign-out at the START of the page ran before brand.js was read: the kept code was dropped, and neither the app nor the
     helper was told. Everywhere else (an open handset, the Log out button, a sign-out in another tab) the three pages' one sign-out ran, which tells
     both. The server's answer now arrives after brand.js is in, so the start's sign-out raises a mark for as long as it runs; this runs the page's
     own statement with the mark up and down. */
  const line = lineOf(CALL, '  try { if (window.HOPESession && !weekStart_) HOPESession.clearPortal();');
  const run = (mark, withSession) => {
    const ls = new Map([['hopeCode', 'ZQGM11'], ['claudianChat.call', 'kept']]), told = [];
    const session = { clearPortal: () => { ls.delete('hopeCode'); ls.delete('claudianChat.call'); told.push(''); } };
    const ctx = vm.createContext({ window: withSession ? { HOPESession: session } : {}, HOPESession: session, weekStart_: mark,
      localStorage: { removeItem: k => { ls.delete(k); } } });
    vm.runInContext(line, ctx);
    return { code: ls.has('hopeCode'), helper: ls.has('claudianChat.call'), told };
  };
  assert.deepEqual(run(true, true), { code: false, helper: true, told: [] }, 'at the start: the kept code goes, the app and the helper are not told (as it was when brand.js had not been read)');
  assert.deepEqual(run(true, false), { code: false, helper: true, told: [] }, 'and the same when brand.js really has not been read');
  assert.deepEqual(run(false, true), { code: false, helper: false, told: [''] }, 'anywhere else: the one sign-out of the three pages, which tells the app nobody is in');
  assert.deepEqual(run(false, false), { code: false, helper: true, told: [] }, 'without brand.js the code alone can be dropped, as before');
  // the mark is raised in ONE place, for the start's own answer alone, and is down again whatever the sign-out does
  assert.equal(CALL.split('weekStart_ = ').length - 1, 3, 'declared, raised, lowered: nowhere else');
  assert.match(fnOf(CALL, 'weekTurned_'), /else if \(a === 'out'\) \{ weekStart_ = atStart === true; try \{ doLogout\(\); \} finally \{ weekStart_ = false; \} \}/);
  assert.match(CALL, /function\(\)\{ var spin = \$\('#bootSpin'\); if \(spin\) spin\.classList\.add\('hide'\); \$\('#bootErr'\)\.classList\.remove\('hide'\); \}, true\);/, 'the start says it is the start');
  assert.match(fnOf(CALL, 'weekOpenOk_'), /weekTurned_\(doSync\);/, 'an open handset does not');
  assert.match(CALL, /\nfunction doLogout\(\)\{\n/, 'and the sign-out takes nothing: no caller can ask for the start\'s by a slip of an argument');
  // a sign-out that throws leaves no mark behind (the page's own weekTurned_, answered 'out' on the spot)
  const p = callPage({ week: LAST_WEEK, answers: [OUT] });
  const seen = [];
  p.ctx.doLogout = () => { seen.push(vm.runInContext('weekStart_', p.ctx)); throw new Error('a sign-out that fails half way'); };
  p.ctx.weekAsk_ = done => { try { done('out'); } catch (e) { seen.push('threw'); } };
  vm.runInContext('weekTurned_(null, null, true);', p.ctx);
  assert.deepEqual(seen, [true, 'threw'], 'the mark stood while the sign-out ran, and the failure came out');
  assert.equal(vm.runInContext('weekStart_', p.ctx), false, 'and the mark is lowered all the same: the next sign-out on this page is a full one');
});

test('HOPE CALLS, LOOKED AT AGAIN AFTER THE WEEK HAS TURNED: nothing else is asked until the week is answered (the handset used to be signed out before anything else ran)', () => {
  // the page's own second "looked at again" listener: the bell's count (the version question is the sync listener's, handbook Part 372)
  const from = CALL.indexOf("  document.addEventListener('visibilitychange', function(){\n    // Going dark is the last moment"), to = CALL.indexOf('  claudianLater_();', from);
  assert.ok(from > 0 && to > from, 'the listener is where it was');
  const look = ({ week, hidden = false, boot = true }) => {
    const p = callPage({ week, answers: [OUT] });
    vm.runInContext(CALL.slice(from, to), p.ctx);
    p.ctx.document.hidden = hidden; if (!boot) p.ctx.S.boot = null;
    p.heard.visibilitychange();
    return p.count;
  };
  let c = look({ week: THIS_WEEK });
  assert.deepEqual([c.pings, c.bells, c.saved], [0, 1, 0], 'the same week: the bell; the cheap question is the sync listener\'s, which asks it itself');
  c = look({ week: LAST_WEEK });
  assert.deepEqual([c.pings, c.bells, c.saved], [0, 0, 0], 'the week has turned: nothing is asked here; the listener before this one is asking whether the handset stays');
  c = look({ week: null });
  assert.deepEqual([c.pings, c.bells], [0, 0], 'no stamp at all is a week that has turned');
  c = look({ week: THIS_WEEK, hidden: true });
  assert.deepEqual([c.pings, c.bells, c.saved], [0, 0, 1], 'put away: the place is written down, in any week');
  c = look({ week: LAST_WEEK, hidden: true });
  assert.deepEqual([c.pings, c.bells, c.saved], [0, 0, 1]);
  c = look({ week: THIS_WEEK, boot: false });
  assert.deepEqual([c.pings, c.bells], [0, 0], 'not entered: nothing, as before');
  // the two listeners in the order the page registers them: the week's question first
  assert.ok(CALL.indexOf('  startSyncLoop();\n') > 0 && CALL.indexOf('  startSyncLoop();\n') < from, 'the sync loop (and its listener) is started before this one is added');
});

test('THE HOPE CALLS PAGE, AS WRITTEN: its three week checks ask first, one bare sign-out remains (the handset already signed out), and the words are the server\'s own', () => {
  assert.doesNotMatch(CALL, /weekStillOk_\(\)\) \{ doLogout\(\)/, 'no place signs a handset out on its own clock alone');
  assert.equal(CALL.split('if (!weekOpenOk_()) return; doSync();').length - 1, 2, 'the sync tick and the return to the screen');
  assert.match(CALL, /if \(weekKept !== true && !weekStillOk_\(\)\) \{\s*var wasOut = false;\s*try \{ wasOut = localStorage\.getItem\('hcLoggedOut'\) === '1'; \} catch\(e\)\{\}\s*if \(wasOut\) \{ doLogout\(\); return; \}\s*weekTurned_\(function\(\)\{ boot\(true\); \}/);
  // the sign-out's four callers, each once: the week's answer, a handset already out at the start, a sign-out elsewhere, the Log out button
  for (const caller of ["else if (a === 'out') { weekStart_ = atStart === true; try { doLogout(); } finally { weekStart_ = false; } }", 'if (wasOut) { doLogout(); return; }', 'if (out && S.entered) doLogout();', "showConfirm_('Toka kwenye akaunti hii? / Log out of this account?', doLogout);"]) {
    assert.equal(CALL.split(caller).length - 1, 1, caller);
  }
  assert.equal(CALL.split("fn: 'api_callWeek'").length - 1, 1, 'one place asks');
  assert.ok(CALL.includes("b.week === '" + L.WEEK_STAY + "'") && CALL.includes("b.week === '" + L.WEEK_OUT + "'"));
  const ask = fnOf(CALL, 'weekAsk_');
  assert.doesNotMatch(ask, /srv\(/, 'its own request: the page\'s ordinary sender hides whether the server answered at all');
  assert.match(ask, /\(window\.HC_API_BASE \|\| ''\) \+ '\/api\/call'/, 'to the same door, on the same server, as every other request of the page');
  assert.match(ask, /workspace: S\.workspace, code: S\.wsCode, via: hopeVia_\(\)/, 'carrying what every request of the page carries');
  // the Try again button starts the page over, which asks again
  assert.match(CALL, /\$\('#bootRetry'\)\.onclick = function\(\)\{\s*\$\('#bootErr'\)\.classList\.add\('hide'\);\s*var spin = \$\('#bootSpin'\); if \(spin\) spin\.classList\.remove\('hide'\);\s*boot\(\);\s*\};/);
});
