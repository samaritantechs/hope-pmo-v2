/* A LOST OR STOLEN PHONE (handbook Part 181; api/_lib/lost-phone.js).

     "now am going to change his access code.. but I want to still receive update of that user whenever it pings /reads"
     "we should be sure when someone logs out, or I change password, as long as the app is there.. I could always view where it currently is"
                                                                                                                  -- the owner, 30 Nov 2026

   What is held here, in this order of importance:
     - a lost phone's code OPENS NOTHING: every portal function but its own position report is refused, at every door, and nothing it is answered
       says the phone was reported lost;
     - it is NEVER answered with a 401 (a 401 signs the page out, and a signed-out page tells the app to stop reporting where the phone is);
     - its position still lands on its row, and every ask it makes is written down (when, what, from which network), never under the code itself;
     - a lost HANDSET stays registered in HOPE Calls and sees no customer: lists, search, report, summary, the bell, a follow-up;
     - nobody else pays for any of it: an ordinary code and an ordinary handset never touch the lost-phone row and make the trips they made;
     - the admin's one press (phoneLost): a new code for the person, the old one kept listening, the handset moved onto a row of its own;
       admin only, audited, refused to a view-only code; a lost code is never edited; deleting it ends the watch;
     - an ordinary change of code no longer throws the last position away. */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';

const L = await import('../api/_lib/lost-phone.js');
const { supabase } = await import('../api/_lib/supabase.js');
const { clearSystemOpenCache } = await import('../api/_lib/system-gate.js');
const { portalApi, PORTAL_FUNCTIONS } = await import('../api/_lib/portal-core.js');
const { callApi, CALL_FUNCTIONS } = await import('../api/_lib/call-core.js');
const { resolveTabs, can, authCode } = await import('../api/_lib/auth.js');
const meHandler = (await import('../api/me.js')).default;
const portalHandler = (await import('../api/portal.js')).default;
const dashboardHandler = (await import('../api/dashboard.js')).default;
const defaultersHandler = (await import('../api/defaulters.js')).default;
const expectedHandler = (await import('../api/expected.js')).default;
const commentsHandler = (await import('../api/comments.js')).default;
const followupHandler = (await import('../api/followup.js')).default;
const claudianHandler = (await import('../api/claudian.js')).default;
const uploadHandler = (await import('../api/upload.js')).default;
const callHandler = (await import('../api/call.js')).default;

const NOW = Date.UTC(2026, 10, 30, 18, 0, 0);
const DEV = 'a0123456789abcdef';
const DEV2 = 'afedcba9876543210';
const IP = '41.59.200.17';
const UA = 'Dalvik/2.1.0 (Linux; U; Android 13; SM-A135F Build/TP1A.220624.014)';
const SECRET_WORDS = /SIMU|IMEPOTEA|LOST/i;

function tables(extra = {}) {
  return {
    settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
    teams: [
      { team: 'KONGOWE', zone: 'DAR CENTER', opm: 'ZED M', gmo: 'A GMO', team_code: 'KON123' },
      { team: 'MBAGALA', zone: 'DAR CENTER', opm: 'ZED M', gmo: null, team_code: 'MBA456' },
    ],
    access_codes: [
      { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [], supervisor: null, last_lat: null, last_lng: null, last_loc_acc: null, last_loc_at: null },
      { code: 'OPM111', name: 'ZED M', role: 'OPM', teams: ['KONGOWE', 'MBAGALA'], tabs: [], supervisor: null, last_lat: -6.8, last_lng: 39.2, last_loc_acc: 20, last_loc_at: '2026-11-30T15:00:00.000Z' },
      { code: 'GMO111', name: 'A GMO', role: 'GMO', teams: ['KONGOWE'], tabs: [], supervisor: 'OPM111', last_lat: null, last_lng: null, last_loc_acc: null, last_loc_at: null },
      { code: 'AUD111', name: 'AN AUDITOR', role: 'AUDITOR', teams: [], tabs: [], supervisor: null, last_lat: null, last_lng: null, last_loc_acc: null, last_loc_at: null },
    ],
    roles: [
      { role: 'OPM', tabs: ['dashboard', 'followup', 'impreq', 'upload', 'settings'], approver_code: null },
      { role: 'GMO', tabs: ['dashboard', 'followup'], approver_code: 'OPM111' },
    ],
    call_users: [
      { user_id: 'Uzed', device_id: DEV, name: 'ZED M', role: 'OPM', team: null, is_leader: true, leader_teams: ['KONGOWE', 'MBAGALA'], active: true, phone: '0700000001',
        last_sync: '2026-11-30T14:00:00.000Z', last_ts: 0, last_lat: -6.81, last_lng: 39.21, last_loc_acc: 30, last_loc_at: '2026-11-30T14:30:00.000Z', registered_at: '2026-10-01T00:00:00.000Z' },
      { user_id: 'Uoff', device_id: DEV2, name: 'ASHA O', role: 'OFFICER', team: 'KONGOWE', is_leader: false, leader_teams: null, active: true, phone: '0700000002',
        last_sync: null, last_ts: 0, last_lat: null, last_lng: null, last_loc_acc: null, last_loc_at: null, registered_at: '2026-10-01T00:00:00.000Z' },
    ],
    call_logs: [],
    followup_status: [
      { ref: 'R1', team: 'KONGOWE', full_name: 'CUST ONE', arrears: 5000, status: 'DEFAULTER', contact: '0711111111' },
      { ref: 'R2', team: 'MBAGALA', full_name: 'CUST TWO', arrears: 7000, status: 'CHRONIC', contact: '0722222222' },
    ],
    followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [], received_payments: [], audit_log: [], team_holders: [],
    ...extra,
  };
}
const book = extra => fakeDb(tables(extra));

/** A database that remembers every request, so "nobody else pays" is a count. */
function spyDb(db0) {
  const log = [];
  const wrap = (name, q, rec) => new Proxy(q, { get(o, p) {
    if (p === 'then') return (res, rej) => o.then(r => { log.push(rec); return res(r); }, rej);
    const v = o[p];
    if (typeof v !== 'function') return v;
    return (...a) => {
      if (name === 'settings' && (p === 'eq' || p === 'in') && a[0] === 'key') rec.keys = rec.keys.concat(a[1]);
      if (p === 'upsert' || p === 'insert' || p === 'update' || p === 'delete') { rec.write = true; if (name === 'settings' && a[0] && a[0].key) rec.keys = rec.keys.concat(a[0].key); }
      const out = v.apply(o, a);
      return out === o ? wrap(name, o, rec) : out;
    };
  } });
  return {
    db: { from: n => wrap(n, db0.from(n), { table: n, keys: [], write: false }), rpc: (n, a) => wrap('rpc:' + n, db0.rpc(n, a), { table: 'rpc:' + n, keys: [], write: false }), _dump: n => db0._dump(n) },
    log, trips: () => log.length,
    lostTouches: () => log.filter(r => r.table === 'settings' && r.keys.includes(L.LOST_SEEN_KEY)).length,
  };
}
function fakeRes() {
  const res = { statusCode: 200, body: null, setHeader() {}, status(c) { res.statusCode = c; return res; }, json(o) { res.body = o; return res; }, end() { return res; } };
  return res;
}
async function run(handler, db, req) {
  const orig = { from: supabase.from, rpc: supabase.rpc };
  supabase.from = db.from; supabase.rpc = db.rpc; clearSystemOpenCache(supabase);
  try { const res = fakeRes(); await handler({ method: 'GET', headers: { 'x-forwarded-for': IP + ', 10.0.0.1', 'user-agent': UA }, query: {}, ...req }, res); return res; }
  finally { supabase.from = orig.from; supabase.rpc = orig.rpc; clearSystemOpenCache(supabase); }
}
const portal = (db, code, fn, args) => run(portalHandler, db, { method: 'POST', body: { code, fn, args } });
const me = (db, code) => run(meHandler, db, { query: { code, zone: '1' } });
const codeRow = (db, code) => db._dump('access_codes').find(r => r.code === code);
const seenRow = db => { const r = db._dump('settings').find(x => x.key === L.LOST_SEEN_KEY); return r ? JSON.parse(r.value) : null; };
/** A book where OPM111 has been made a lost phone's code BY HAND, the way an admin can with the ordinary form (the role typed, the code untouched). */
async function handMade() {
  const db = book();
  const r = await portal(db, 'ADM1', 'saveAccessCode', { code: 'OPM111', oldCode: 'OPM111', name: 'ZED M (simu imepotea)', role: ' simu  imepotea ', teams: 'ALL', tabs: 'dashboard,settings' });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  L.clearLostSeenMemo();
  return db;
}

test('WHAT A LOST PHONE IS: a role typed any way a person types it; its name marked once for the lists and shown bare to the phone itself', () => {
  for (const yes of ['SIMU IMEPOTEA', 'simu imepotea', ' Simu  Imepotea ', 'SIMU\tIMEPOTEA']) assert.equal(L.isLostRole(yes), true, JSON.stringify(yes));
  for (const no of ['', null, undefined, 'SIMU', 'IMEPOTEA', 'SIMUIMEPOTEA', 'SIMU IMEPOTEA 2', 'OPM', 'ADMIN', 'LOST PHONE', 0, {}, []]) assert.equal(L.isLostRole(no), false, JSON.stringify(no));
  assert.equal(L.lostMarkedName('ZED M'), 'ZED M (SIMU IMEPOTEA)');
  assert.equal(L.lostMarkedName('ZED M (SIMU IMEPOTEA)'), 'ZED M (SIMU IMEPOTEA)', 'marked once however often it is marked');
  assert.equal(L.lostMarkedName('ZED M ( simu  imepotea ) '), 'ZED M (SIMU IMEPOTEA)');
  assert.equal(L.lostShownName('ZED M (SIMU IMEPOTEA)'), 'ZED M');
  assert.equal(L.lostShownName('ZED M'), 'ZED M');
  assert.equal(L.lostShownName(null), '');
  // The role's own rules: nothing ticked anywhere can give a lost code a tab, and it is never asked the roles table to find that out.
  assert.deepEqual(resolveTabs({ role: 'simu imepotea', tabs: ['settings', 'upload'] }, ['dashboard', 'settings']), []);
  const wall = L.lostWall();
  assert.equal(wall.status, 503); assert.equal(wall.message, L.LOST_WALL_WORDS);
  assert.doesNotMatch(L.LOST_WALL_WORDS, SECRET_WORDS, 'the words a thief reads say nothing');
  assert.doesNotMatch(L.LOST_SHOWN_ROLE + L.LOST_SHOWN_TEAM, SECRET_WORDS);
  assert.match(L.lostSeenId('OPM111'), /^[0-9a-f]{16}$/); assert.notEqual(L.lostSeenId('OPM111'), L.lostSeenId('opm111'));
});

test('A LOST CODE STILL SIGNS IN AND HOLDS NOTHING: /api/me answers 200 with no tab, no real team and no word that says the phone was reported lost', async () => {
  const db = await handMade();
  assert.equal(await can({ role: 'SIMU IMEPOTEA', tabs: ['upload'] }, 'upload'), false);
  // THE SIGN-IN ITSELF hands back nothing of the row: the hand-made row says ALL teams and two tabs, and the person it resolves to holds one team no
  // team is called and no tab. (The wall behind it would refuse the code anyway; this is the first of the two walls, held on its own.)
  assert.equal(codeRow(db, 'OPM111').teams, null, 'the row itself says ALL teams'); assert.deepEqual(codeRow(db, 'OPM111').tabs, ['dashboard', 'settings']);
  assert.deepEqual(await authCode('OPM111', db), { code: 'OPM111', name: 'ZED M (simu imepotea)', role: 'simu  imepotea', teams: [L.LOST_TEAM], tabs: [], lost: true });
  assert.equal((await authCode('GMO111', db)).lost, undefined);
  const r = await me(db, 'OPM111');
  assert.equal(r.statusCode, 200, 'never a 401: a 401 signs the page out and the app stops reporting where the phone is');
  assert.equal(r.body.ok, true);
  assert.deepEqual(r.body.tabs, []);
  assert.equal(r.body.name, 'ZED M'); assert.equal(r.body.role, L.LOST_SHOWN_ROLE); assert.deepEqual(r.body.teams, [L.LOST_SHOWN_TEAM]);
  assert.deepEqual(r.body.can, { dashboard: true, upload: false, admin: false });
  assert.doesNotMatch(JSON.stringify(r.body), SECRET_WORDS, 'nothing in the answer says so');
  assert.doesNotMatch(JSON.stringify(r.body), /KONGOWE|MBAGALA/, 'nor names a team the person held');
  // In any capitals the code is typed, as the sign-in has always allowed.
  assert.equal((await me(db, 'opm111')).statusCode, 200);
  // And the others are exactly as they were.
  const adm = await me(db, 'ADM1'); assert.equal(adm.body.role, 'ADMIN'); assert.ok(adm.body.tabs.includes('settings'));
  const gmo = await me(db, 'GMO111'); assert.deepEqual(gmo.body.tabs, ['dashboard', 'followup']); assert.deepEqual(gmo.body.teams, ['KONGOWE']);
});

test('AT THE PORTAL\'S ONE DOOR A LOST CODE MAY REPORT WHERE IT IS AND NOTHING ELSE: every registered function, an unknown name and an inherited one are answered with the outage words', async () => {
  const db = await handMade();
  assert.ok(PORTAL_FUNCTIONS.length > 150, 'the sweep is over the real registry');
  const lostUser = { code: 'OPM111', name: 'ZED M (SIMU IMEPOTEA)', role: 'SIMU IMEPOTEA', teams: [L.LOST_TEAM], tabs: [], lost: true };
  let refused = 0;
  for (const fn of PORTAL_FUNCTIONS.concat(['noSuchFunction', 'constructor', 'toString', '__proto__', '', null])) {
    if (L.LOST_MAY.includes(fn)) continue;
    await assert.rejects(() => portalApi(db, lostUser, fn, {}, NOW), e => e.status === 503 && e.message === L.LOST_WALL_WORDS && e.lostWall === true, 'refused: ' + fn);
    refused++;
  }
  assert.equal(refused, PORTAL_FUNCTIONS.length + 6 - L.LOST_MAY.length);
  assert.deepEqual(L.LOST_MAY.slice(), ['officerBeat'], 'the one thing it may do is say where it is');
  // Through the real handler: a screen, a write, the code change a person may make for themselves, the alert poll of the app.
  for (const [fn, args] of [['dashboardFull', {}], ['followup', {}], ['accessCodes', {}], ['settings', {}], ['officerLocationsList', {}],
    ['changeMyCode', { oldCode: 'OPM111', newCode: 'NEWONE1', confirmCode: 'NEWONE1' }], ['pushPending', { device: DEV, since: 0 }], ['addComment', { ref: 'R1', comment: 'x' }]]) {
    const r = await portal(db, 'OPM111', fn, args);
    assert.equal(r.statusCode, 503, fn); assert.equal(r.body.error, L.LOST_WALL_WORDS, fn);
    assert.doesNotMatch(JSON.stringify(r.body), SECRET_WORDS, fn);
  }
  assert.equal(codeRow(db, 'OPM111').code, 'OPM111', 'and it could not change its own code');
  // Its position report is answered and STORED, on its own row, the code untouched.
  const beat = await portal(db, 'OPM111', 'officerBeat', { lat: -6.9, lng: 39.3, locAcc: 15, locAt: NOW - 1000 });
  assert.equal(beat.statusCode, 200, JSON.stringify(beat.body));
  const row = codeRow(db, 'OPM111');
  assert.equal(row.last_lat, -6.9); assert.equal(row.last_lng, 39.3); assert.equal(row.last_loc_acc, 15); assert.equal(row.last_loc_at, new Date(NOW - 1000).toISOString());
  // A CLOSED SYSTEM DOES NOT END THE TRAIL: the lost code is not asked the open/closed switch.
  await portal(db, 'ADM1', 'systemOpenSet', { open: false });
  const beat2 = await portal(db, 'OPM111', 'officerBeat', { lat: -7.0, lng: 39.4 });
  assert.equal(beat2.statusCode, 200, JSON.stringify(beat2.body)); assert.equal(codeRow(db, 'OPM111').last_lat, -7.0);
  assert.equal((await me(db, 'OPM111')).statusCode, 200);
});

test('EVERY OTHER DOOR ANSWERS A LOST CODE WITH THE OUTAGE WORDS, NEVER A 401 AND NEVER DATA: the dashboard, defaulters, expected, comments, follow-up, the helper and the upload', async () => {
  const db = await handMade();
  const doors = [
    ['dashboard', dashboardHandler, { query: { code: 'OPM111' } }],
    ['defaulters', defaultersHandler, { query: { code: 'OPM111' } }],
    ['expected', expectedHandler, { query: { code: 'OPM111' } }],
    ['comments', commentsHandler, { query: { code: 'OPM111', ref: 'R1' } }],
    ['followup GET', followupHandler, { query: { code: 'OPM111' } }],
    ['followup POST', followupHandler, { method: 'POST', body: { code: 'OPM111', ref: 'R1', comment: 'x' } }],
    ['claudian', claudianHandler, { method: 'POST', body: { code: 'OPM111', op: 'status' } }],
    ['upload', uploadHandler, { method: 'POST', body: { code: 'OPM111', type: 'defaulters_current', rows: [{ a: 1 }] } }],
  ];
  for (const [name, h, req] of doors) {
    const r = await run(h, db, req);
    assert.equal(r.statusCode, 503, name + ': ' + JSON.stringify(r.body).slice(0, 200));
    assert.equal(r.body.error, L.LOST_WALL_WORDS, name);
    assert.doesNotMatch(JSON.stringify(r.body), SECRET_WORDS, name);
  }
  assert.equal(db._dump('followup_comments').length, 0, 'and nothing was written');
});

test('EVERY ASK A LOST CODE MAKES IS WRITTEN DOWN: when, what, from which network; one line for a burst; never under the code itself; and nobody else touches the row', async () => {
  const db = await handMade();
  const spy = spyDb(db);
  // An ordinary code, an admin and a wrong code: the row is never read and never written, whatever they ask.
  for (const [code, fn] of [['GMO111', 'followup'], ['ADM1', 'accessCodes'], ['GMO111', 'officerBeat'], ['WRONG', 'followup']]) await portal(spy.db, code, fn, { lat: -6.1, lng: 39.1 });
  await me(spy.db, 'GMO111'); await me(spy.db, 'ADM1');
  assert.equal(spy.lostTouches(), 0, 'nobody else pays');
  assert.equal(seenRow(db), null);
  // The lost code asks who it is (the page opening), then for three screens in one breath.
  const realNow = Date.now;
  let clock = NOW;
  Date.now = () => clock;
  try {
    await me(spy.db, 'OPM111');
    await Promise.all([portal(spy.db, 'OPM111', 'dashboardFull', {}), portal(spy.db, 'OPM111', 'followup', {}), portal(spy.db, 'OPM111', 'notifications', {})]);
    let seen = seenRow(db);
    const id = L.lostSeenId('OPM111');
    assert.deepEqual(Object.keys(seen), [id], 'kept under a key that is not the code');
    assert.doesNotMatch(JSON.stringify(db._dump('settings')), /OPM111/, 'the code is nowhere in the settings table');
    assert.equal(seen[id].n, 1, 'a page that asks four things in one breath is one line');
    assert.equal(seen[id].fn, 'me'); assert.equal(seen[id].ip, IP, 'the first hop of X-Forwarded-For'); assert.equal(seen[id].ua, UA);
    assert.equal(seen[id].at, new Date(NOW).toISOString()); assert.equal(seen[id].first, seen[id].at);
    assert.equal(spy.lostTouches(), 2, 'one read and one write, once');
    // Twenty seconds on: the next ask is a second line, the newest first; the count goes up; the first time stays.
    clock = NOW + L.LOST_SEEN_EVERY_MS;
    const beat = await portal(spy.db, 'OPM111', 'officerBeat', { lat: -6.95, lng: 39.35 });
    assert.equal(beat.statusCode, 200);
    seen = seenRow(db);
    assert.equal(seen[id].n, 2); assert.equal(seen[id].fn, 'officerBeat'); assert.equal(seen[id].first, new Date(NOW).toISOString());
    assert.deepEqual(seen[id].recent.map(x => x.fn), ['officerBeat', 'me']);
    assert.equal(seen[id].recent[0].ip, IP);
    // A clock that went backwards does not silence the next line for ever.
    clock = NOW - 5000;
    await portal(spy.db, 'OPM111', 'followup', {});
    assert.equal(seenRow(db)[id].n, 3, 'a backwards clock is not trusted');
    // A hostile function name and hostile headers are stored as plain, cut text.
    clock = NOW + 10 * L.LOST_SEEN_EVERY_MS;
    await run(portalHandler, spy.db, { method: 'POST', headers: { 'x-forwarded-for': '<img src=x>\u0000' + 'x'.repeat(300), 'user-agent': 'U'.repeat(500) },
      body: { code: 'OPM111', fn: { toString() { return '<script>'.repeat(40); } }, args: {} } });
    seen = seenRow(db);
    assert.ok(seen[id].ip.length <= 64 && seen[id].ua.length <= 160 && seen[id].fn.length <= 40);
    assert.doesNotMatch(seen[id].ip, /\u0000/);
    // The row keeps the newest lines only, and the newest phones only.
    for (let i = 0; i < L.LOST_SEEN_KEEP + 8; i++) { clock += L.LOST_SEEN_EVERY_MS; await portal(spy.db, 'OPM111', 'followup', {}); }
    assert.equal(seenRow(db)[id].recent.length, L.LOST_SEEN_KEEP);
  } finally { Date.now = realNow; L.clearLostSeenMemo(); }
  // A damaged row is an empty record, never a failure; a database that fails is swallowed.
  assert.deepEqual(L.parseLostSeen('{'), {}); assert.deepEqual(L.parseLostSeen('[1,2]'), {}); assert.deepEqual(L.parseLostSeen(null), {});
  assert.deepEqual(L.parseLostSeen(JSON.stringify({ nothex: { n: 1 }, '0123456789abcdef': 'x' })), {});
  const dead = { from() { throw new Error('down'); } };
  assert.equal(await L.lostSeen(dead, 'OPM111', { fn: 'x' }, NOW + 1e9), false);
  assert.deepEqual(await L.lostSeenAll(dead), {});
});

/* ============================================================================================ the admin's one press */

const callRows = (db, id) => db._dump('call_users').find(r => r.user_id === id);
const lostHandset = db => db._dump('call_users').find(r => L.isLostRole(r.role));

test('ONE PRESS: the person gets a new code with everything they held, the old code keeps listening and opens nothing, and the handset is moved onto a row of its own', async () => {
  const db = book();
  L.clearLostSeenMemo();
  const r = await portal(db, 'ADM1', 'phoneLost', { code: 'OPM111', newCode: 'ZEDNEW7' });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  assert.equal(r.body.name, 'ZED M'); assert.equal(r.body.newCode, 'ZEDNEW7'); assert.equal(r.body.already, false);
  assert.deepEqual(r.body.moved, { supervisor: 1, approver: 1 }, 'whoever was routed to the old code is routed to the new one');
  assert.deepEqual(r.body.handsets, [{ name: 'ZED M', phone: '0700000001' }]); assert.equal(r.body.handsetsNote, null);
  // The person's new code: the same person, role, teams; signs in with everything they held.
  const fresh = codeRow(db, 'ZEDNEW7');
  assert.equal(fresh.name, 'ZED M'); assert.equal(fresh.role, 'OPM'); assert.deepEqual(fresh.teams, ['KONGOWE', 'MBAGALA']);
  const meNew = await me(db, 'ZEDNEW7');
  assert.equal(meNew.statusCode, 200); assert.deepEqual(meNew.body.tabs.slice().sort(), ['dashboard', 'followup', 'impreq', 'settings', 'upload']);
  assert.equal(codeRow(db, 'GMO111').supervisor, 'ZEDNEW7'); assert.equal(db._dump('roles').find(x => x.role === 'GMO').approver_code, 'ZEDNEW7');
  // The old code: the SAME code, its role and teams the lost phone's, its name marked, its last position kept.
  const old = codeRow(db, 'OPM111');
  assert.equal(old.role, L.LOST_ROLE); assert.deepEqual(old.teams, [L.LOST_TEAM]); assert.deepEqual(old.tabs, []); assert.equal(old.name, 'ZED M (SIMU IMEPOTEA)');
  assert.equal(old.supervisor, null); assert.equal(old.last_lat, -6.8, 'the last position is still on the row');
  assert.equal((await me(db, 'OPM111')).body.tabs.length, 0);
  assert.equal((await portal(db, 'OPM111', 'followup', {})).statusCode, 503);
  assert.equal((await portal(db, 'OPM111', 'officerBeat', { lat: -6.7, lng: 39.1 })).statusCode, 200);
  assert.equal(codeRow(db, 'OPM111').last_lat, -6.7);
  // Teams & Staff still names the person (the new code names them on the same teams): nobody's leader cell moved.
  assert.deepEqual(db._dump('teams').map(t => t.opm), ['ZED M', 'ZED M']);
  // The handset: a row of its own holds the device; the person's own row let it go and kept its identity and history.
  const mine = callRows(db, 'Uzed');
  assert.equal(mine.device_id, null); assert.equal(mine.name, 'ZED M'); assert.equal(mine.role, 'OPM'); assert.equal(mine.phone, '0700000001');
  const lh = lostHandset(db);
  assert.equal(lh.device_id, DEV); assert.equal(lh.name, 'ZED M (SIMU IMEPOTEA)'); assert.equal(lh.is_leader, true); assert.deepEqual(lh.leader_teams, [L.LOST_TEAM]);
  assert.equal(lh.team, null); assert.notEqual(lh.user_id, 'Uzed'); assert.notEqual(lh.phone, '0700000001');
  assert.doesNotMatch(lh.user_id, SECRET_WORDS, 'its own key says nothing: the boot hands it to the handset');
  assert.equal(lh.last_lat, -6.81, 'the handset\'s last position came with it');
  assert.equal(callRows(db, 'Uoff').device_id, DEV2, 'an officer of another name is not touched');
  // It is on the audit record under the admin's name, and the record holds neither code.
  const audit = db._dump('audit_log').filter(a => a.action === 'phoneLost');
  assert.equal(audit.length, 1); assert.equal(audit[0].actor_name, 'THE ADMIN'); assert.equal(audit[0].ok, true);
  assert.doesNotMatch(JSON.stringify(audit[0]), /ZEDNEW7/);
  // A SECOND PRESS changes nothing more.
  const again = await portal(db, 'ADM1', 'phoneLost', { code: 'OPM111' });
  assert.equal(again.statusCode, 200); assert.equal(again.body.already, true); assert.deepEqual(again.body.handsets, []);
  assert.equal(codeRow(db, 'OPM111').name, 'ZED M (SIMU IMEPOTEA)', 'marked once');
  assert.equal(db._dump('call_users').filter(x => L.isLostRole(x.role)).length, 1);
  assert.equal(db._dump('access_codes').length, 5);
});

test('ONE PRESS, REFUSED: the admin\'s own code, a code that does not exist, a new code already in use in any capitals or too short, a lost code given a new code; a view-only code and a non-admin', async () => {
  const db = book();
  const bad = async (who, args, status, re) => {
    const r = await portal(db, who, 'phoneLost', args);
    assert.equal(r.statusCode, status, JSON.stringify(args) + ' ' + JSON.stringify(r.body)); if (re) assert.match(String(r.body.error), re);
  };
  await bad('ADM1', { code: 'ADM1' }, 400, /signed in with/);
  await bad('ADM1', { code: 'adm1' }, 400, /signed in with/);
  await bad('ADM1', { code: 'NOPE99' }, 400, /does not exist/);
  await bad('ADM1', {}, 400);
  await bad('ADM1', { code: 'OPM111', newCode: 'gmo111' }, 400, /already in use/);
  await bad('ADM1', { code: 'OPM111', newCode: 'OPM111' }, 400, /already in use/);
  await bad('ADM1', { code: 'OPM111', newCode: 'AB1' }, 400, /6 or more/);
  await bad('ADM1', { code: 'OPM111', newCode: 'HAS SPACE 1' }, 400, /6 or more/);
  await bad('AUD111', { code: 'OPM111', newCode: 'ZEDNEW7' }, 403, /view-only/);
  await bad('GMO111', { code: 'OPM111', newCode: 'ZEDNEW7' }, 403);
  assert.equal(codeRow(db, 'OPM111').role, 'OPM', 'nothing was changed by any of them');
  assert.equal(db._dump('access_codes').length, 4); assert.equal(callRows(db, 'Uzed').device_id, DEV);
  await portal(db, 'ADM1', 'phoneLost', { code: 'OPM111' });
  assert.equal(codeRow(db, 'OPM111').role, L.LOST_ROLE, 'with no new code the old one is made the lost phone\'s and nothing else');
  assert.equal(db._dump('access_codes').length, 4);
  await bad('ADM1', { code: 'OPM111', newCode: 'ZEDNEW7' }, 400, /already a lost phone/);
});

test('A LOST CODE IS NEVER EDITED AND NEVER RENAMED; DELETING IT ENDS THE WATCH AND SIGNS ITS HANDSET OUT', async () => {
  const db = book();
  await portal(db, 'ADM1', 'phoneLost', { code: 'OPM111', newCode: 'ZEDNEW7' });
  for (const args of [
    { code: 'OPM111', oldCode: 'OPM111', name: 'ZED M', role: 'OPM', teams: 'KONGOWE', tabs: '' },            // giving it its role back
    { code: 'CHANGED9', oldCode: 'OPM111', name: 'ZED M (SIMU IMEPOTEA)', role: 'SIMU IMEPOTEA', teams: 'X', tabs: '' },   // changing the code the phone reports with
    { code: 'OPM111', oldCode: '', name: 'SOMEBODY', role: 'GMO', teams: 'KONGOWE', tabs: '' },               // "a new code" that is the lost one
  ]) {
    const r = await portal(db, 'ADM1', 'saveAccessCode', args);
    assert.equal(r.statusCode, 400, JSON.stringify(args)); assert.match(String(r.body.error), /lost phone/);
  }
  const old = codeRow(db, 'OPM111');
  assert.equal(old.role, L.LOST_ROLE); assert.equal(old.name, 'ZED M (SIMU IMEPOTEA)'); assert.equal(codeRow(db, 'CHANGED9'), undefined);
  // The handset is listening...
  assert.equal((await callApi(db, 'api_callBoot', [DEV], NOW)).ok, true);
  // ...until the lost code is deleted.
  const del = await portal(db, 'ADM1', 'deleteAccessCode', { code: 'OPM111' });
  assert.equal(del.statusCode, 200, JSON.stringify(del.body)); assert.equal(del.body.lostHandsets, 1);
  assert.equal(codeRow(db, 'OPM111'), undefined);
  assert.equal((await callApi(db, 'api_callBoot', [DEV], NOW)).error, 'DEVICE_NOT_REGISTERED');
  assert.equal((await me(db, 'OPM111')).statusCode, 401, 'and from now on the old code is a wrong code like any other');
  assert.ok(lostHandset(db), 'the row and what it sent stay as the record');
  // Deleting an ordinary code is as it was, and says nothing of handsets.
  const del2 = await portal(db, 'ADM1', 'deleteAccessCode', { code: 'GMO111' });
  assert.equal(del2.statusCode, 200); assert.equal('lostHandsets' in del2.body, false);
});

test('AN ORDINARY CHANGE OF CODE KEEPS THE LAST POSITION: it used to go with the old row', async () => {
  const db = book();
  const r = await portal(db, 'ADM1', 'saveAccessCode', { code: 'OPM222', oldCode: 'OPM111', name: 'ZED M', role: 'OPM', teams: 'KONGOWE, MBAGALA', tabs: '' });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body)); assert.equal(r.body.renamedFrom, 'OPM111');
  assert.equal(codeRow(db, 'OPM111'), undefined);
  const row = codeRow(db, 'OPM222');
  assert.equal(row.last_lat, -6.8); assert.equal(row.last_lng, 39.2); assert.equal(row.last_loc_acc, 20); assert.equal(row.last_loc_at, '2026-11-30T15:00:00.000Z');
  // A code that never reported has nothing to carry, and a save that changes no code touches no position.
  const g = await portal(db, 'ADM1', 'saveAccessCode', { code: 'GMO222', oldCode: 'GMO111', name: 'A GMO', role: 'GMO', teams: 'KONGOWE', tabs: '' });
  assert.equal(g.statusCode, 200); assert.ok(codeRow(db, 'GMO222').last_lat == null, 'nothing to carry');
  const same = await portal(db, 'ADM1', 'saveAccessCode', { code: 'OPM222', oldCode: 'OPM222', name: 'ZED M', role: 'OPM', teams: 'KONGOWE', tabs: '' });
  assert.equal(same.statusCode, 200); assert.equal(codeRow(db, 'OPM222').last_lat, -6.8);
});

/* ============================================================================================ HOPE Calls */

test('A LOST HANDSET STAYS IN HOPE CALLS AND SEES NO CUSTOMER: the boot says nothing, every list, the search, the report, the summary and the bell are empty, a follow-up is refused, and its position and its sync still land', async () => {
  const db = book();
  // Before: the leader's handset sees both teams' customers.
  const before = await callApi(db, 'api_callList', [DEV, 'defaulters'], NOW);
  assert.deepEqual(before.rows.map(x => x.ref).sort(), ['R1', 'R2']);
  await portal(db, 'ADM1', 'phoneLost', { code: 'OPM111', newCode: 'ZEDNEW7' });
  const boot = await callApi(db, 'api_callBoot', [DEV], NOW);
  assert.equal(boot.ok, true, 'it still boots: an app that is signed in goes on reporting');
  assert.equal(boot.name, 'ZED M'); assert.equal(boot.role, L.LOST_SHOWN_ROLE); assert.equal(boot.leaderTeams, L.LOST_SHOWN_TEAM); assert.deepEqual(boot.teams, []);
  assert.equal(boot.team, null); assert.equal(boot.systemAdmin, false);
  assert.doesNotMatch(JSON.stringify(boot), SECRET_WORDS, 'nothing the page is handed says so');
  assert.doesNotMatch(JSON.stringify(boot), /KONGOWE|MBAGALA/);
  for (const tab of ['today', 'tomorrow', 'defaulters', 'expdf']) {
    const l = await callApi(db, 'api_callList', [DEV, tab], NOW);
    assert.equal(l.ok, true, tab); assert.deepEqual(l.rows, [], tab + ' is empty');
    assert.doesNotMatch(JSON.stringify(l), SECRET_WORDS, tab);
  }
  const found = await callApi(db, 'api_callFind', [DEV, 'CUST'], NOW);
  assert.deepEqual(found.rows || [], [], 'the search finds nobody');
  await assert.rejects(() => callApi(db, 'api_callReport', [DEV, '', '', '', ''], NOW), e => e.status === 503, 'the leader report lists the handset\'s own row: a lost phone is not shown it');
  const sum = await callApi(db, 'api_callDailySummary', [DEV], NOW).catch(e => ({ threw: e.message }));
  assert.doesNotMatch(JSON.stringify(sum), /KONGOWE|MBAGALA/);
  const bell = await callApi(db, 'api_callNotifications', [DEV], NOW).catch(e => ({ threw: e.message }));
  assert.doesNotMatch(JSON.stringify(bell), /CUST ONE|CUST TWO/);
  // What is asked for BY REF or BY NAME is not narrowed by a scope, so it is refused outright, in the outage words: a customer's history, a
  // follow-up, a pinned place, the checklist, the way across to the portal.
  const walled = e => e.status === 503 && e.message === L.LOST_WALL_WORDS;
  await assert.rejects(() => callApi(db, 'api_callComments', [DEV, 'R1'], NOW), walled);
  await assert.rejects(() => callApi(db, 'api_callAddComment', [DEV, { ref: 'R1', comment: 'from the lost phone', fu: '', team: 'KONGOWE', name: 'CUST ONE' }], NOW), walled);
  await assert.rejects(() => callApi(db, 'api_callCustPin', [DEV, { ref: 'R1', lat: -6.8, lng: 39.2, team: 'KONGOWE' }], NOW), walled);
  await assert.rejects(() => callApi(db, 'api_portalCode', [DEV], NOW), walled);
  for (const fn of ['api_callExtraCase', 'api_callExtraSave', 'api_callExtraFileAdd', 'api_callExtraFile', 'api_callExtraFileRemove']) {
    await assert.rejects(() => callApi(db, fn, [DEV, { ref: 'R1' }], NOW), walled, fn);
  }
  assert.equal(db._dump('followup_comments').length, 0, 'nothing was written on a customer');
  assert.deepEqual(db._dump('followup_status').map(x => x.ref).sort(), ['R1', 'R2']);
  /* THE WHOLE DOOR, SWEPT: every name the call door answers to is asked by the lost handset, and no answer names a customer, a team or the
     person's new code. A handler added tomorrow is in this sweep the day it is registered. The ones that are open to anybody by design (the
     brand, a team code, the customer's own page, the wall display, the notice board) take no handset and are not the handset's to be refused. */
  const PUBLIC = ['api_brand', 'api_teamCode', 'api_customerLookup', 'api_widget', 'api_announcement', 'api_callRegister'];
  assert.ok(CALL_FUNCTIONS.length >= 24);
  for (const fn of CALL_FUNCTIONS) {
    if (PUBLIC.includes(fn)) continue;
    const out = await callApi(db, fn, [DEV, fn === 'api_callSync' ? [] : (fn === 'api_callFind' ? 'CUST' : (fn === 'api_callList' ? 'defaulters' : { ref: 'R1' }))], NOW).catch(e => ({ refused: e.message }));
    const text = JSON.stringify(out);
    assert.doesNotMatch(text, /CUST ONE|CUST TWO|0711111111|0722222222|KONGOWE|MBAGALA|ZEDNEW7|OPM111/, fn + ' hands the lost handset nothing: ' + text.slice(0, 200));
    assert.doesNotMatch(text, SECRET_WORDS, fn + ' says nothing of it: ' + text.slice(0, 200));
  }
  // Its position and its sync still land, on its own row.
  const beat = await callApi(db, 'api_callBeat', [DEV, { lat: -6.5, lng: 39.0, locAcc: 12, locAt: NOW - 500 }], NOW);
  assert.deepEqual(beat, { ok: true, stored: true });
  const lh = lostHandset(db);
  assert.equal(lh.last_lat, -6.5); assert.equal(lh.last_loc_at, new Date(NOW - 500).toISOString());
  const sync = await callApi(db, 'api_callSync', [DEV, [{ num: '0755000111', dir: 'out', ts: NOW - 60000, dur: 42 }]], NOW).catch(e => ({ ok: false, threw: e.message }));
  assert.equal(sync.ok, true, JSON.stringify(sync)); assert.equal(sync.added, 1, 'the call it made is kept: ' + JSON.stringify(sync));
  const kept = db._dump('call_logs')[0];
  assert.equal(kept.user_id, lostHandset(db).user_id); assert.equal(kept.officer, 'ZED M (SIMU IMEPOTEA)'); assert.equal(kept.portfolio, false);
  assert.equal(lostHandset(db).last_sync, new Date(NOW).toISOString(), 'the sync is stamped: that is its last-heard time');
  // A sync that carries NO call is stamped too, for a lost handset: the phone saying it is on. An ordinary handset's empty sync writes nothing, as before.
  const empty = await callApi(db, 'api_callSync', [DEV, []], NOW + 300000);
  assert.equal(empty.ok, true); assert.equal(lostHandset(db).last_sync, new Date(NOW + 300000).toISOString());
  const offBefore = JSON.stringify(callRows(db, 'Uoff'));
  await callApi(db, 'api_callSync', [DEV2, []], NOW + 300000);
  assert.equal(JSON.stringify(callRows(db, 'Uoff')), offBefore, 'an ordinary handset\'s empty sync writes nothing');
  // THE PERSON REGISTERS THEIR NEXT PHONE with the new code and their own number: their own row, their own teams; the lost handset is still the lost one.
  const reg = await callApi(db, 'api_callRegister', ['a1111111111111111', '', '', 'ZEDNEW7', '0700000001', ''], NOW);
  assert.equal(reg.ok, true, JSON.stringify(reg)); assert.equal(reg.userId, 'Uzed' === reg.userId ? 'Uzed' : reg.userId);
  const mineList = await callApi(db, 'api_callList', ['a1111111111111111', 'defaulters'], NOW);
  assert.deepEqual(mineList.rows.map(x => x.ref).sort(), ['R1', 'R2'], 'the person works as before on the new phone');
  assert.deepEqual((await callApi(db, 'api_callList', [DEV, 'defaulters'], NOW)).rows, [], 'and the lost one still sees nothing');
  assert.equal((await callApi(db, 'api_callBoot', [DEV], NOW)).ok, true);
});

test('A HANDSET ROW MADE LOST BY HAND (the role typed on the officer form) is the same lost phone, whatever its teams say; and an ordinary handset reads exactly what it read', async () => {
  const db = book();
  // By hand: the row keeps its name and its leader_teams of ALL; only the role is typed.
  const row = db._dump('call_users').find(r => r.user_id === 'Uzed');
  row.role = 'simu imepotea'; row.leader_teams = null;
  const boot = await callApi(db, 'api_callBoot', [DEV], NOW);
  assert.equal(boot.ok, true); assert.deepEqual(boot.teams, []); assert.equal(boot.role, L.LOST_SHOWN_ROLE);
  assert.deepEqual((await callApi(db, 'api_callList', [DEV, 'defaulters'], NOW)).rows, [], 'ALL teams on the row does not open the book: the role decides');
  // AN OFFICER'S HANDSET (registered with a team code, not a leader's) made lost by hand keeps its team on its row, and sees none of it: the role
  // decides for an officer's row exactly as for a leader's.
  const odb = book();
  assert.deepEqual((await callApi(odb, 'api_callList', [DEV2, 'defaulters'], NOW)).rows.map(x => x.ref), ['R1'], 'before: the officer sees their team');
  odb._dump('call_users').find(r => r.user_id === 'Uoff').role = 'Simu Imepotea';
  assert.deepEqual((await callApi(odb, 'api_callList', [DEV2, 'defaulters'], NOW)).rows, [], 'after: nothing, though the row still says KONGOWE');
  const ob = await callApi(odb, 'api_callBoot', [DEV2], NOW);
  assert.equal(ob.ok, true); assert.equal(ob.team, null); assert.deepEqual(ob.teams, []); assert.equal(ob.role, L.LOST_SHOWN_ROLE);
  assert.doesNotMatch(JSON.stringify(ob), /KONGOWE|SIMU|IMEPOTEA/i);
  assert.deepEqual((await callApi(odb, 'api_callFind', [DEV2, 'CUST'], NOW)).rows || [], []);
  // The helper answers it with the outage words and no model is asked.
  const h = await run(claudianHandler, db, { method: 'POST', body: { device: DEV, op: 'ask', q: 'timu gani hazipigi simu' } });
  assert.equal(h.statusCode, 503); assert.equal(h.body.error, L.LOST_WALL_WORDS);
  // An ordinary officer beside it: the same list, and the lost-phone row of the settings table is never touched.
  const spy = spyDb(db);
  const l = await callApi(spy.db, 'api_callList', [DEV2, 'defaulters'], NOW);
  assert.deepEqual(l.rows.map(x => x.ref), ['R1']);
  await callApi(spy.db, 'api_callBoot', [DEV2], NOW);
  await callApi(spy.db, 'api_callSync', [DEV2, []], NOW);
  assert.equal(spy.lostTouches(), 0);
  // A lost handset's list asks the database for LESS than an ordinary leader's: its scope is fixed, so the codes are not read for it.
  const a = spyDb(book()), b = spyDb(book());
  b.db._dump('call_users').find(r => r.user_id === 'Uzed').role = 'SIMU IMEPOTEA';
  await callApi(a.db, 'api_callList', [DEV, 'defaulters'], NOW);
  await callApi(b.db, 'api_callList', [DEV, 'defaulters'], NOW);
  assert.ok(b.trips() <= a.trips(), 'lost ' + b.trips() + ' trips, ordinary ' + a.trips());
  assert.equal(b.log.filter(x => x.table === 'access_codes').length, 0, 'the codes are never asked for a lost handset');
  // THE BOOT of a lost handset never reads the codes or the roles either: it is not given a code's teams by its name and it is not asked whether
  // it is an admin (each on a book of its own: the minute's memo of the codes is kept against the database it was read from). An ordinary
  // leader's boot reads them, which is what the lost one is spared.
  const lostBoot = spyDb(book()), plainBoot = spyDb(book());
  lostBoot.db._dump('call_users').find(r => r.user_id === 'Uzed').role = 'SIMU IMEPOTEA';
  const lb = await callApi(lostBoot.db, 'api_callBoot', [DEV], NOW);
  assert.equal(lb.ok, true); assert.equal(lb.systemAdmin, false);
  assert.deepEqual(lostBoot.log.filter(x => x.table === 'access_codes' || x.table === 'roles').map(x => x.table), [], 'a lost handset\'s boot asks for no code and no role');
  await callApi(plainBoot.db, 'api_callBoot', [DEV], NOW);
  assert.ok(plainBoot.log.some(x => x.table === 'access_codes'), 'an ordinary leader\'s boot does read the codes: the comparison is a real one');
  assert.ok(lostBoot.trips() < plainBoot.trips(), 'lost boot ' + lostBoot.trips() + ' trips, ordinary ' + plainBoot.trips());
});

/* ============================================================================================ the admin's list */

/** The call door through its real route, as a page reaches it (the route supplies the clock). */
const callDoor = (db, fn, args, more) => run(callHandler, db, { method: 'POST', body: { fn, args, ...(more || {}) } });

test('THE NAMES OF THE CALL DOOR THAT TAKE A CODE AND NOT A HANDSET: HOPE Live answers a lost phone\'s code with the outage words, never its marked name, and writes the ask down; a handset signed in with it is a lost handset and is told nothing; and no name of the door, asked with the code, says so', async () => {
  for (const how of ['the press', 'by hand']) {
    const db = how === 'the press' ? book() : await handMade();
    if (how === 'the press') {
      // BEFORE: the code opens the wall display with its holder's name and teams.
      const was = await callDoor(db, 'api_widget', ['OPM111']);
      assert.equal(was.statusCode, 200, JSON.stringify(was.body).slice(0, 300)); assert.equal(was.body.ok, true);
      assert.equal(was.body.who, 'ZED M'); assert.equal(was.body.scope, 'KONGOWE, MBAGALA');
      const r = await portal(db, 'ADM1', 'phoneLost', { code: 'OPM111', newCode: 'ZEDNEW7' });
      assert.equal(r.statusCode, 200, JSON.stringify(r.body));
      L.clearLostSeenMemo();
    }
    /* HOPE LIVE (public/live.html prints `who` and `scope` as they come): the row's name carries the mark and its team IS the mark, so an `ok`
       answer told the phone, in words, that it had been reported lost. It is the outage answer now, as at every other door. */
    const live = await callDoor(db, 'api_widget', ['OPM111']);
    assert.equal(live.statusCode, 503, how + ': never data and never a wrong code: ' + JSON.stringify(live.body).slice(0, 200));
    assert.deepEqual(live.body, { ok: false, error: L.LOST_WALL_WORDS }, how + ': the outage words and nothing else');
    assert.doesNotMatch(JSON.stringify(live.body), SECRET_WORDS, how);
    // The ask is written down: when, that it was HOPE Live, and from which network address. One line for a burst; the wall stands either way.
    const id = L.lostSeenId('OPM111');
    const first = seenRow(db)[id];
    assert.ok(first, how + ': written down'); assert.equal(first.fn, 'api_widget'); assert.equal(first.n, 1); assert.equal(first.recent.length, 1);
    assert.equal(first.ip, IP, how + ': and from which network address'); assert.equal(first.recent[0].ip, IP); assert.equal(first.ua, UA);
    assert.doesNotMatch(JSON.stringify(seenRow(db)), /OPM111/, 'never under the code itself');
    const again = await callDoor(db, 'api_widget', ['OPM111']);
    assert.equal(again.statusCode, 503); assert.equal(seenRow(db)[id].n, 1, 'a second ask in the same moment is not a second line');
    // A CLOSED SYSTEM answers it as it answers everybody (the switch is asked before the code is looked up): no word of it there either.
    await portal(db, 'ADM1', 'systemOpenSet', { open: false });
    const shut = await callDoor(db, 'api_widget', ['OPM111']);
    assert.deepEqual(shut.body, { ok: false, error: 'SYSTEM_CLOSED' }); assert.equal(shut.statusCode, 200);
    await portal(db, 'ADM1', 'systemOpenSet', { open: true });
    // EVERYBODY ELSE IS AS THEY WERE, and none of them reads or writes the lost phones' row.
    const s = spyDb(db);
    const gmo = await callDoor(s.db, 'api_widget', ['GMO111']);
    assert.equal(gmo.body.ok, true, JSON.stringify(gmo.body).slice(0, 200)); assert.equal(gmo.body.who, 'A GMO'); assert.equal(gmo.body.scope, 'KONGOWE');
    const team = await callDoor(s.db, 'api_widget', ['KON123']);
    assert.equal(team.body.ok, true); assert.equal(team.body.who, 'KONGOWE');
    assert.deepEqual((await callDoor(s.db, 'api_widget', ['NOPE'])).body, { ok: false, error: 'BAD_CODE' });
    assert.deepEqual((await callDoor(s.db, 'api_widget', [''])).body, { ok: false, error: 'NO_CODE' });
    if (how === 'the press') {
      const mine = await callDoor(s.db, 'api_widget', ['ZEDNEW7']);
      assert.equal(mine.body.ok, true); assert.equal(mine.body.who, 'ZED M'); assert.equal(mine.body.scope, 'KONGOWE, MBAGALA', 'the person\'s new code opens it as the old one did');
    }
    assert.equal(s.lostTouches(), 0, how + ': nobody else touches the row');
    /* THE SIGN-IN. A handset signed in with a lost phone's code is a lost handset from that moment: it is registered (so it is heard), its row is
       marked for the admin's lists, and what it is answered, here and at its boot, names no team and carries no mark. */
    const NEWDEV = 'a2222222222222222';
    const reg = await callDoor(db, 'api_callRegister', [NEWDEV, '', '', 'OPM111', '0700000009', '']);
    assert.equal(reg.statusCode, 200, JSON.stringify(reg.body)); assert.equal(reg.body.ok, true);
    assert.equal(reg.body.name, 'ZED M'); assert.equal(reg.body.team, null); assert.equal(reg.body.leaderTeams, L.LOST_SHOWN_TEAM);
    assert.doesNotMatch(JSON.stringify(reg.body), SECRET_WORDS, how + ': the sign-in\'s answer says nothing');
    assert.doesNotMatch(JSON.stringify(reg.body), /KONGOWE|MBAGALA/, how + ': nor names a team the person held');
    const row = db._dump('call_users').find(r => r.device_id === NEWDEV);
    assert.ok(row && L.isLostRole(row.role), how + ': the row is a lost handset\'s');
    const boot = await callApi(db, 'api_callBoot', [NEWDEV], NOW);
    assert.equal(boot.ok, true); assert.equal(boot.name, 'ZED M'); assert.deepEqual(boot.teams, []);
    assert.doesNotMatch(JSON.stringify(boot), SECRET_WORDS); assert.doesNotMatch(JSON.stringify(boot), /KONGOWE|MBAGALA/);
    assert.deepEqual((await callApi(db, 'api_callList', [NEWDEV, 'defaulters'], NOW)).rows, [], how + ': and it sees no customer');
    // An ordinary code's sign-in answers exactly what it answered.
    const ok = await callDoor(db, 'api_callRegister', ['a4444444444444444', '', '', 'GMO111', '0700000010', '']);
    assert.deepEqual(ok.body, { ok: true, userId: ok.body.userId, name: 'A GMO', team: 'KONGOWE', leader: true, leaderTeams: 'KONGOWE' });
    // THE SANDBOX SWITCH of the call route takes a code too: a lost code is no admin's, so the request stays on the real book, in silence.
    const plain = await callDoor(db, 'api_brand', []);
    const switched = await callDoor(db, 'api_brand', [], { workspace: 'hopeloan', code: 'OPM111' });
    assert.equal(switched.statusCode, 200); assert.deepEqual(switched.body, plain.body);
    /* THE WHOLE DOOR, ASKED WITH THE CODE: every name the call door answers to, with the lost code where a handset id goes, where a code goes at
       HOPE Live and where it goes at the sign-in. Whatever each answers, it never carries the mark, a customer, or the person's new code. (The
       sweep by HANDSET is in the test above; it passed the handset id to the names that take a code, which answered "no such code": that read
       as "gets nothing" and is how HOPE Live was missed.) */
    for (const fn of CALL_FUNCTIONS) {
      for (const args of [['OPM111'], ['OPM111', 'OPM111'], ['a3333333333333333', 'x', '', 'OPM111', '0700000008', '']]) {
        const out = await callDoor(db, fn, args);
        const text = JSON.stringify(out.body);
        assert.doesNotMatch(text, SECRET_WORDS, how + ', ' + fn + ' says nothing of it: ' + text.slice(0, 200));
        assert.doesNotMatch(text, /CUST ONE|CUST TWO|0711111111|0722222222|ZEDNEW7/, how + ', ' + fn + ' hands it nothing: ' + text.slice(0, 200));
      }
    }
  }
});

test('OFFICER LOCATIONS SHOWS A LOST PHONE FIRST, WITH WHEN IT WAS LAST HEARD AND FROM WHERE, even before it has reported a position; and it hands nobody a code', async () => {
  const db = book({ access_codes: tables().access_codes.map(c => c.code === 'OPM111' ? { ...c, last_lat: null, last_lng: null, last_loc_acc: null, last_loc_at: null } : c.code === 'GMO111' ? { ...c, last_lat: -3.1, last_lng: 36.6, last_loc_acc: 9, last_loc_at: '2026-11-30T17:59:00.000Z' } : c) });
  L.clearLostSeenMemo();
  await portal(db, 'ADM1', 'phoneLost', { code: 'OPM111', newCode: 'ZEDNEW7' });
  const realNow = Date.now; Date.now = () => NOW;
  try { await me(db, 'OPM111'); } finally { Date.now = realNow; L.clearLostSeenMemo(); }
  const r = await portal(db, 'ADM1', 'officerLocationsList', {});
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  const rows = r.body.rows;
  assert.equal(r.body.lost, 2, 'the code and its handset');
  assert.deepEqual(rows.slice(0, 2).map(x => !!x.lost), [true, true], 'lost phones first');
  const code = rows.find(x => x.lost && x.source === 'portal');
  assert.equal(code.name, 'ZED M (SIMU IMEPOTEA)'); assert.equal(code.last_lat, null, 'shown although it has reported no position yet');
  assert.equal(code.heard.n, 1); assert.equal(code.heard.fn, 'me'); assert.equal(code.heard.ip, IP); assert.equal(code.heard.at, new Date(NOW).toISOString());
  const hs = rows.find(x => x.lost && x.source === 'calls');
  assert.equal(hs.name, 'ZED M (SIMU IMEPOTEA)'); assert.equal(hs.last_lat, -6.81);
  const gmo = rows.find(x => x.name === 'A GMO');
  assert.equal(gmo.lost, undefined); assert.equal(gmo.heard, undefined); assert.equal(gmo.last_lat, -3.1);
  assert.equal(rows.some(x => x.name === 'THE ADMIN'), false, 'a code that reported nothing and is not lost is not listed');
  for (const x of rows) assert.equal('code' in x, false, 'no row carries an access code');
  assert.doesNotMatch(JSON.stringify(r.body), /OPM111|ZEDNEW7|GMO111|ADM1/);
  // A view-only code may open the list and is handed no code either.
  const aud = await portal(db, 'AUD111', 'officerLocationsList', {});
  assert.equal(aud.statusCode, 200); assert.doesNotMatch(JSON.stringify(aud.body), /OPM111|ZEDNEW7/);
  // With no lost phone the lost-phone row is not read at all.
  const spy = spyDb(book());
  await portalApi(spy.db, { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings'] }, 'officerLocationsList', {}, NOW);
  assert.equal(spy.lostTouches(), 0);
});

/* ============================================================================================================================================
   THE LOST BUTTON ON THE OFFICER LOCATIONS LIST (handbook Part 183).
     "Then I think this list of locations should be the one to have a "lost" button"                              -- the owner, 30 Nov 2026
   The same one press from the place an admin is looking, and the list still hands the page no access code: a row names its code by a keyed id.
   ============================================================================================================================================ */
/** A book where everybody on the list has a position: the admin's own code, an officer's handset, and (when asked) a second code of one name. */
function listBook(more = {}) {
  const t = tables();
  const at = '2026-11-30T16:00:00.000Z';
  t.access_codes = t.access_codes.map(c => c.code === 'ADM1' ? { ...c, last_lat: -6.9, last_lng: 39.3, last_loc_acc: 8, last_loc_at: at } : c).concat(more.codes || []);
  t.call_users = t.call_users.map(u => u.user_id === 'Uoff' ? { ...u, last_lat: -6.82, last_lng: 39.22, last_loc_acc: 12, last_loc_at: at, last_sync: at } : u).concat(more.users || []);
  return fakeDb(t);
}
const press = (db, who, args) => portal(db, who, 'phoneLostRow', args);
const CODES = /OPM111|GMO111|AUD111|ADM1|ZEDNEW7/;

test('THE ID A ROW OF THE LIST GOES BY: made with a key only the server holds, never the code or a plain hash of it, the same every time, and absent where the server has no key', () => {
  const id = L.lostRowId('OPM111');
  assert.match(id, /^[0-9a-f]{24}$/);
  assert.equal(L.lostRowId('OPM111'), id, 'the same code is the same id on every server instance of one deployment');
  assert.equal(L.lostRowId(' OPM111 '), id, 'blanks aside');
  assert.notEqual(L.lostRowId('OPM112'), id); assert.notEqual(L.lostRowId('opm111'), id, 'a code is exact');
  assert.equal(id.includes('OPM111'.toLowerCase()), false);
  assert.notEqual(id.slice(0, 16), L.lostSeenId('OPM111'), 'not the plain hash the heard-of lines are kept under: a code is short, and a plain hash of it is the code to anybody patient');
  for (const none of ['', '   ', null, undefined]) assert.equal(L.lostRowId(none), null, JSON.stringify(none));
  // It cannot be made without the server's key: another key is another id, and no key is no id at all (so no button).
  const keep = { a: process.env.SUPABASE_SERVICE_ROLE_KEY, b: process.env.LOST_ROW_SECRET };
  try {
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'another-key';
    const other = L.lostRowId('OPM111');
    assert.match(other, /^[0-9a-f]{24}$/); assert.notEqual(other, id);
    process.env.LOST_ROW_SECRET = 'its-own-secret';
    const own = L.lostRowId('OPM111');
    assert.notEqual(own, other, 'a secret of its own, when the host sets one, is the key');
    delete process.env.LOST_ROW_SECRET; process.env.SUPABASE_SERVICE_ROLE_KEY = '   ';
    assert.equal(L.lostRowId('OPM111'), null, 'no key on the server: no id');
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    assert.equal(L.lostRowId('OPM111'), null);
  } finally {
    if (keep.a === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = keep.a;
    if (keep.b === undefined) delete process.env.LOST_ROW_SECRET; else process.env.LOST_ROW_SECRET = keep.b;
  }
  assert.equal(L.lostRowId('OPM111'), id, 'and the key put back gives the id back');
});

test('THE LIST CARRIES WHAT A PRESS SENDS BACK ONLY FOR SOMEBODY WHO MAY PRESS: a keyed id on a code\'s row, never on the viewer\'s own code or a lost phone; nothing for a view-only code; and still no access code anywhere', async () => {
  const db = listBook();
  const r = await portal(db, 'ADM1', 'officerLocationsList', {});
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  assert.equal(r.body.canLost, true);
  const by = n => r.body.rows.filter(x => x.name === n);
  const opm = by('ZED M').find(x => x.source === 'portal');
  assert.equal(opm.rid, L.lostRowId('OPM111'), 'a code that reported a position can be pressed: it is named by its keyed id');
  const own = by('THE ADMIN')[0];
  assert.ok(own, 'the admin\'s own code is on the list (it reported a position)'); assert.equal('rid' in own, false, 'and cannot be pressed: nobody marks the code they are signed in with');
  const lead = by('ZED M').find(x => x.source === 'calls'), off = by('ASHA O')[0];
  assert.equal(lead.id, 'Uzed'); assert.equal(lead.leader, true, 'a leader\'s handset: an access code is behind it');
  assert.equal(off.id, 'Uoff'); assert.equal(off.leader, false, 'an officer\'s handset has no access code');
  // A row with a position and NO phone signed in on it (a person waiting for their next phone) is listed and cannot be pressed.
  const idle = fakeDb({ ...tables(), call_users: tables().call_users.map(u => u.user_id === 'Uzed' ? { ...u, device_id: null } : u) });
  const idleRow = (await portal(idle, 'ADM1', 'officerLocationsList', {})).body.rows.find(x => x.id === 'Uzed');
  assert.ok(idleRow, 'it is on the list'); assert.equal('leader' in idleRow, false, 'and carries nothing a press could use');
  for (const x of r.body.rows) { assert.equal('code' in x, false, 'no row carries an access code'); assert.equal('is_leader' in x, false); }
  assert.doesNotMatch(JSON.stringify(r.body), CODES);
  // A view-only code may open the list, and is handed nothing a press could send.
  const aud = await portal(db, 'AUD111', 'officerLocationsList', {});
  assert.equal(aud.statusCode, 200); assert.equal(aud.body.canLost, false);
  for (const x of aud.body.rows) { assert.equal('rid' in x, false); assert.equal('leader' in x, false); assert.equal('code' in x, false); }
  assert.doesNotMatch(JSON.stringify(aud.body), CODES);
  // Once a phone is lost its rows carry no id: there is nothing left to press.
  await portal(db, 'ADM1', 'phoneLost', { code: 'OPM111', newCode: 'ZEDNEW7' });
  const after = await portal(db, 'ADM1', 'officerLocationsList', {});
  for (const x of after.body.rows.filter(y => y.lost)) { assert.equal('rid' in x, false); assert.equal('leader' in x, false); }
  assert.equal(after.body.rows.filter(y => y.lost).length, 2);
  assert.doesNotMatch(JSON.stringify(after.body), CODES);
  // A server with no key sends no id (and the page draws no button for a code's row): the list itself is whole.
  const keep = process.env.SUPABASE_SERVICE_ROLE_KEY;
  try {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bare = await portal(listBook(), 'ADM1', 'officerLocationsList', {});
    assert.equal(bare.statusCode, 200); assert.equal(bare.body.rows.length, r.body.rows.length);
    for (const x of bare.body.rows) assert.equal('rid' in x, false);
  } finally { process.env.SUPABASE_SERVICE_ROLE_KEY = keep; }
});

test('THE PRESS ON A CODE\'S ROW IS THE ONE PRESS: the id is turned back into the code on the server, the person gets the new code, the old one keeps listening, the handset is moved; on the record by name, with no code in it', async () => {
  const db = listBook();
  L.clearLostSeenMemo();
  const rid = L.lostRowId('OPM111');
  const r = await press(db, 'ADM1', { source: 'portal', rid, name: 'ZED M', newCode: 'ZEDNEW7' });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  assert.equal(r.body.via, 'code'); assert.equal(r.body.source, 'portal'); assert.equal(r.body.name, 'ZED M'); assert.equal(r.body.newCode, 'ZEDNEW7'); assert.equal(r.body.already, false);
  assert.deepEqual(r.body.moved, { supervisor: 1, approver: 1 }); assert.deepEqual(r.body.handsets, [{ name: 'ZED M', phone: '0700000001' }]);
  const old = codeRow(db, 'OPM111');
  assert.equal(old.role, L.LOST_ROLE); assert.equal(old.name, 'ZED M (SIMU IMEPOTEA)'); assert.deepEqual(old.teams, [L.LOST_TEAM]); assert.equal(old.last_lat, -6.8);
  const fresh = codeRow(db, 'ZEDNEW7');
  assert.equal(fresh.name, 'ZED M'); assert.equal(fresh.role, 'OPM'); assert.deepEqual(fresh.teams, ['KONGOWE', 'MBAGALA']);
  assert.equal(callRows(db, 'Uzed').device_id, null); assert.equal(lostHandset(db).device_id, DEV);
  assert.equal((await portal(db, 'OPM111', 'followup', {})).statusCode, 503);
  assert.equal((await portal(db, 'OPM111', 'officerBeat', { lat: -6.7, lng: 39.1 })).statusCode, 200);
  const audit = db._dump('audit_log').filter(a => a.action === 'phoneLostRow');
  assert.equal(audit.length, 1); assert.equal(audit[0].actor_name, 'THE ADMIN'); assert.equal(audit[0].ok, true);
  assert.match(String(audit[0].subject), /name=ZED M/, 'the record says whose phone');
  assert.doesNotMatch(JSON.stringify({ ...audit[0], actor_code: '' }), /OPM111|ZEDNEW7/, 'and holds neither the old code nor the new one');
  assert.equal(JSON.stringify(audit[0]).includes(rid), false);
  /* THE PERSON'S OWN ROW, LEFT BEHIND WITH NO PHONE ON IT, IS NOT A PHONE. A press on it from a list that was not opened again must do nothing:
     the one code that carries the name is by now the person's NEW code, and marking that would lock out the very person the press was for. */
  const freed = await press(db, 'ADM1', { source: 'calls', id: 'Uzed', name: 'ZED M', newCode: 'ZEDTWO77' });
  assert.equal(freed.statusCode, 400, JSON.stringify(freed.body)); assert.match(String(freed.body.error), /No phone is signed in to HOPE Calls on this row now/);
  assert.equal(codeRow(db, 'ZEDNEW7').role, 'OPM', 'the person\'s new code is untouched'); assert.equal(codeRow(db, 'ZEDTWO77'), undefined);
  assert.equal((await me(db, 'ZEDNEW7')).body.tabs.length > 0, true, 'and still opens what the person held');
  assert.equal(callRows(db, 'Uzed').last_lat, null, 'the person\'s row no longer claims the lost phone\'s position');
  // The same row pressed again from a page that was not refreshed: nothing more happens.
  const again = await press(db, 'ADM1', { source: 'portal', rid, name: 'ZED M' });
  assert.equal(again.statusCode, 200); assert.equal(again.body.already, true); assert.deepEqual(again.body.handsets, []);
  assert.equal(db._dump('access_codes').length, 5); assert.equal(db._dump('call_users').filter(x => L.isLostRole(x.role)).length, 1);
});

test('THE PRESS ON A CODE\'S ROW, REFUSED AND NOTHING CHANGED: an id that is not one, a made-up id, the code itself, the plain hash, an id made with another key, another row\'s name, the admin\'s own code, no name, an unknown source; a view-only code and a non-admin', async () => {
  const db = listBook();
  const rid = L.lostRowId('OPM111');
  const keep = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'another-key'; const forged = L.lostRowId('OPM111'); process.env.SUPABASE_SERVICE_ROLE_KEY = keep;
  const bad = async (who, args, status, re) => {
    const r = await press(db, who, args);
    assert.equal(r.statusCode, status, JSON.stringify(args) + ' ' + JSON.stringify(r.body)); if (re) assert.match(String(r.body.error), re);
    assert.doesNotMatch(JSON.stringify(r.body), CODES, 'a refusal names no code');
  };
  await bad('ADM1', { source: 'portal', name: 'ZED M' }, 400, /rid/);
  await bad('ADM1', { source: 'portal', rid: 'OPM111', name: 'ZED M' }, 400, /rid/);
  await bad('ADM1', { source: 'portal', rid: L.lostSeenId('OPM111'), name: 'ZED M' }, 400, /rid/);
  await bad('ADM1', { source: 'portal', rid: rid.toUpperCase(), name: 'ZED M' }, 400, /rid/);
  await bad('ADM1', { source: 'portal', rid: { $ne: '' }, name: 'ZED M' }, 400, /rid/);
  await bad('ADM1', { source: 'portal', rid: 'a'.repeat(24), name: 'ZED M' }, 400, /no longer on the list/);
  await bad('ADM1', { source: 'portal', rid: forged, name: 'ZED M' }, 400, /no longer on the list/);
  await bad('ADM1', { source: 'portal', rid: rid.slice(0, 16) + '00000000', name: 'ZED M' }, 400, /no longer on the list/);   // the WHOLE id is compared, never a part of it
  await bad('ADM1', { source: 'portal', rid: '00000000' + rid.slice(8), name: 'ZED M' }, 400, /no longer on the list/);
  await bad('ADM1', { source: 'portal', rid, name: 'A GMO' }, 400, /no longer on the list/);
  await bad('ADM1', { source: 'portal', rid }, 400, /name/);
  await bad('ADM1', { source: 'portal', rid: L.lostRowId('ADM1'), name: 'THE ADMIN' }, 400, /signed in with/);
  await bad('ADM1', { source: 'web', rid, name: 'ZED M' }, 400, /source/);
  await bad('ADM1', { rid, name: 'ZED M' }, 400, /source/);
  await bad('ADM1', { source: 'portal', rid, name: 'ZED M', newCode: 'gmo111' }, 400, /already in use/);
  await bad('ADM1', { source: 'portal', rid, name: 'ZED M', newCode: 'AB1' }, 400, /6 or more/);
  await bad('AUD111', { source: 'portal', rid, name: 'ZED M', newCode: 'ZEDNEW7' }, 403, /view-only/);
  await bad('GMO111', { source: 'portal', rid, name: 'ZED M', newCode: 'ZEDNEW7' }, 403);
  assert.equal(codeRow(db, 'OPM111').role, 'OPM', 'nothing was changed by any of them');
  assert.equal(db._dump('access_codes').length, 4); assert.equal(callRows(db, 'Uzed').device_id, DEV); assert.equal(callRows(db, 'Uoff').device_id, DEV2);
  assert.equal(db._dump('call_users').some(x => L.isLostRole(x.role)), false);
});

test('THE PRESS ON AN OFFICER\'S HOPE CALLS ROW moves that one handset onto a row of its own: it stays registered and sees no customer, the officer keeps their number and history for the next phone, and no access code is touched', async () => {
  const db = listBook();
  const before = await callApi(db, 'api_callList', [DEV2, 'defaulters'], NOW);
  assert.ok(before.rows.length > 0, 'the officer\'s handset saw their team\'s customers');
  const r = await press(db, 'ADM1', { source: 'calls', id: 'Uoff', name: 'ASHA O', newCode: 'IGNORED77' });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  assert.equal(r.body.via, 'handset'); assert.equal(r.body.name, 'ASHA O'); assert.equal(r.body.newCode, null, 'an officer has no access code: none is made');
  assert.deepEqual(r.body.handsets, [{ name: 'ASHA O', phone: '0700000002' }]); assert.equal(r.body.codeNote, undefined);
  const own = callRows(db, 'Uoff');
  assert.equal(own.device_id, null, 'the officer\'s own row let the phone go'); assert.equal(own.name, 'ASHA O'); assert.equal(own.role, 'OFFICER');
  assert.equal(own.team, 'KONGOWE'); assert.equal(own.phone, '0700000002'); assert.equal(own.is_leader, false);
  const lh = lostHandset(db);
  assert.equal(lh.device_id, DEV2); assert.equal(lh.name, 'ASHA O (SIMU IMEPOTEA)'); assert.deepEqual(lh.leader_teams, [L.LOST_TEAM]); assert.equal(lh.team, null);
  assert.equal(lh.last_lat, -6.82, 'its last position came with it'); assert.doesNotMatch(lh.user_id, SECRET_WORDS);
  assert.equal(db._dump('access_codes').length, 4); assert.equal(db._dump('access_codes').some(c => L.isLostRole(c.role)), false, 'no code was touched or made');
  assert.equal(callRows(db, 'Uzed').device_id, DEV, 'nobody else\'s handset moved');
  // The phone itself: still signed in, told nothing, shown no customer; its position and its sync still land.
  const boot = await callApi(db, 'api_callBoot', [DEV2], NOW);
  assert.equal(boot.ok, true); assert.equal(boot.name, 'ASHA O'); assert.doesNotMatch(JSON.stringify(boot), SECRET_WORDS);
  for (const tab of ['defaulters', 'today', 'expdf']) assert.equal((await callApi(db, 'api_callList', [DEV2, tab], NOW)).rows.length, 0, tab);
  const beat = await callApi(db, 'api_callBeat', [DEV2, { lat: -6.5, lng: 39.0, acc: 15, at: NOW }], NOW).catch(e => ({ threw: e.message }));
  assert.equal(beat.threw, undefined, JSON.stringify(beat));
  assert.equal(lostHandset(db).last_lat, -6.5, 'where it is still lands, on the lost row');
  // The list shows it first, as a lost phone, and it can no longer be pressed.
  const list = await portal(db, 'ADM1', 'officerLocationsList', {});
  const row = list.body.rows.find(x => x.lost && x.source === 'calls');
  assert.equal(row.name, 'ASHA O (SIMU IMEPOTEA)'); assert.equal('leader' in row, false); assert.equal(list.body.rows[0].lost, true);
  // Pressed again from an old page (the row's old id): told plainly, nothing changes.
  const again = await press(db, 'ADM1', { source: 'calls', id: 'Uoff', name: 'ASHA O' });
  assert.equal(again.statusCode, 400); assert.match(String(again.body.error), /No phone is signed in to HOPE Calls on this row now/);
  assert.equal(callRows(db, 'Uoff').last_lat, null, 'the officer\'s own row no longer claims the lost phone\'s position: the position went with the phone');
  assert.equal(list.body.rows.some(x => x.id === 'Uoff'), false, 'so the list does not show the officer standing where the phone is');
  const lostAgain = await press(db, 'ADM1', { source: 'calls', id: lh.user_id, name: 'ASHA O' });
  assert.equal(lostAgain.statusCode, 200); assert.equal(lostAgain.body.already, true);
  assert.equal(db._dump('call_users').filter(x => L.isLostRole(x.role)).length, 1);
  const audit = db._dump('audit_log').filter(a => a.action === 'phoneLostRow' && a.ok);
  assert.match(String(audit[0].subject), /name=ASHA O/);
});

test('THE PRESS ON A LEADER\'S HOPE CALLS ROW: one access code of that name is the whole press; two codes, no code, or the admin\'s own code choose nothing and mark the handset alone, and say so', async () => {
  // Exactly one code carries the name: the code is the lost phone's, the person gets the new code, every handset under the name is moved.
  const one = listBook();
  const a = await press(one, 'ADM1', { source: 'calls', id: 'Uzed', name: 'ZED M', newCode: 'ZEDNEW7' });
  assert.equal(a.statusCode, 200, JSON.stringify(a.body));
  assert.equal(a.body.via, 'code'); assert.equal(a.body.newCode, 'ZEDNEW7'); assert.deepEqual(a.body.handsets, [{ name: 'ZED M', phone: '0700000001' }]);
  assert.equal(codeRow(one, 'OPM111').role, L.LOST_ROLE); assert.equal(codeRow(one, 'ZEDNEW7').role, 'OPM'); assert.equal(lostHandset(one).device_id, DEV);
  // The code spells the name with a doubled blank: still one person and one code, and THE HANDSET THAT WAS PRESSED is moved all the same.
  const blanks = listBook();
  codeRow(blanks, 'OPM111').name = 'ZED  M';
  const a2 = await press(blanks, 'ADM1', { source: 'calls', id: 'Uzed', name: 'ZED M', newCode: 'ZEDNEW7' });
  assert.equal(a2.statusCode, 200, JSON.stringify(a2.body));
  assert.equal(a2.body.via, 'code'); assert.equal(codeRow(blanks, 'OPM111').role, L.LOST_ROLE);
  assert.deepEqual(a2.body.handsets, [{ name: 'ZED M', phone: '0700000001' }], 'the pressed handset is among the moved, once');
  assert.equal(callRows(blanks, 'Uzed').device_id, null); assert.equal(lostHandset(blanks).device_id, DEV);
  assert.equal((await callApi(blanks, 'api_callList', [DEV, 'defaulters'], NOW)).rows.length, 0, 'and sees no customer');
  // Two codes of one name: nobody is chosen. The handset alone is marked and the answer says why.
  const two = listBook({ codes: [{ code: 'OPM222', name: 'zed  m', role: 'MANAGER', teams: ['MBAGALA'], tabs: [], supervisor: null, last_lat: null, last_lng: null, last_loc_acc: null, last_loc_at: null }] });
  const b = await press(two, 'ADM1', { source: 'calls', id: 'Uzed', name: 'ZED M', newCode: 'ZEDNEW7' });
  assert.equal(b.statusCode, 200, JSON.stringify(b.body));
  assert.equal(b.body.via, 'handset'); assert.equal(b.body.newCode, null); assert.match(b.body.codeNote, /2 access codes carry this name/);
  assert.equal(codeRow(two, 'OPM111').role, 'OPM'); assert.equal(codeRow(two, 'OPM222').role, 'MANAGER'); assert.equal(two._dump('access_codes').length, 5, 'no code was touched or made');
  assert.equal(callRows(two, 'Uzed').device_id, null); assert.equal(lostHandset(two).device_id, DEV); assert.equal(lostHandset(two).name, 'ZED M (SIMU IMEPOTEA)');
  assert.doesNotMatch(JSON.stringify(b.body), CODES);
  // No code carries the name (a leader whose code was renamed or deleted): the handset alone.
  const none = listBook({ users: [{ user_id: 'Ugone', device_id: 'a1111111111111111', name: 'NO SUCH LEADER', role: 'MANAGER', team: null, is_leader: true, leader_teams: ['KONGOWE'], active: true, phone: '0700000009',
    last_sync: null, last_ts: 0, last_lat: -6.1, last_lng: 39.1, last_loc_acc: 5, last_loc_at: '2026-11-30T16:00:00.000Z', registered_at: '2026-10-01T00:00:00.000Z' }] });
  const c = await press(none, 'ADM1', { source: 'calls', id: 'Ugone', name: 'NO SUCH LEADER' });
  assert.equal(c.statusCode, 200, JSON.stringify(c.body));
  assert.equal(c.body.via, 'handset'); assert.match(c.body.codeNote, /No access code carries this name/);
  assert.equal(none._dump('access_codes').some(x => L.isLostRole(x.role)), false); assert.equal(lostHandset(none).device_id, 'a1111111111111111');
  // The name's code is ALREADY a lost phone's (made so by hand, which moves no handset): the handset is what is left, it is marked, and nothing is said about a code.
  const hand = await handMade();
  assert.equal(callRows(hand, 'Uzed').device_id, DEV, 'a code made lost by hand left its handset signed in');
  const e = await press(hand, 'ADM1', { source: 'calls', id: 'Uzed', name: 'ZED M', newCode: 'ZEDNEW7' });
  assert.equal(e.statusCode, 200, JSON.stringify(e.body));
  assert.equal(e.body.via, 'handset'); assert.equal(e.body.codeNote, undefined, 'no warning: the code needs nothing more'); assert.equal(e.body.newCode, null);
  assert.equal(callRows(hand, 'Uzed').device_id, null); assert.equal(lostHandset(hand).device_id, DEV);
  assert.equal(L.isLostRole(codeRow(hand, 'OPM111').role), true); assert.equal(codeRow(hand, 'ZEDNEW7'), undefined, 'and the lost code is not touched again, nor a code made');
  // The only code of that name is the one the admin is signed in with: it is never marked from here.
  const mine = listBook({ users: [{ user_id: 'Uadm', device_id: 'a2222222222222222', name: 'THE ADMIN', role: 'ADMIN', team: null, is_leader: true, leader_teams: null, active: true, phone: '0700000008',
    last_sync: null, last_ts: 0, last_lat: -6.2, last_lng: 39.2, last_loc_acc: 5, last_loc_at: '2026-11-30T16:00:00.000Z', registered_at: '2026-10-01T00:00:00.000Z' }] });
  const d = await press(mine, 'ADM1', { source: 'calls', id: 'Uadm', name: 'THE ADMIN', newCode: 'ADMNEW77' });
  assert.equal(d.statusCode, 200, JSON.stringify(d.body));
  assert.equal(d.body.via, 'handset'); assert.match(d.body.codeNote, /signed in with/); assert.equal(codeRow(mine, 'ADM1').role, 'ADMIN'); assert.equal(codeRow(mine, 'ADMNEW77'), undefined);
  assert.equal(lostHandset(mine).device_id, 'a2222222222222222');
});

test('THE PRESS ON A HOPE CALLS ROW, REFUSED AND NOTHING CHANGED: a row that is not there, another row\'s name, no id, no name; a view-only code and a non-admin; and the new function is behind the same walls as every write', async () => {
  const db = listBook();
  const bad = async (who, args, status, re) => {
    const r = await press(db, who, args);
    assert.equal(r.statusCode, status, JSON.stringify(args) + ' ' + JSON.stringify(r.body)); if (re) assert.match(String(r.body.error), re);
  };
  await bad('ADM1', { source: 'calls', id: 'Unobody', name: 'ASHA O' }, 400, /no longer on the list/);
  await bad('ADM1', { source: 'calls', id: 'Uoff', name: 'ZED M' }, 400, /no longer on the list/);
  await bad('ADM1', { source: 'calls', name: 'ASHA O' }, 400, /id/);
  await bad('ADM1', { source: 'calls', id: 'Uoff' }, 400, /name/);
  await bad('AUD111', { source: 'calls', id: 'Uoff', name: 'ASHA O' }, 403, /view-only/);
  await bad('GMO111', { source: 'calls', id: 'Uoff', name: 'ASHA O' }, 403);
  assert.equal(callRows(db, 'Uoff').device_id, DEV2); assert.equal(db._dump('call_users').some(x => L.isLostRole(x.role)), false);
  assert.ok(PORTAL_FUNCTIONS.includes('phoneLostRow'), 'registered at the one door (so the sweep of a lost code\'s own asks covers it)');
  const { AUDITED } = await import('../api/_lib/audit.js');
  assert.ok(AUDITED.has('phoneLostRow'), 'a write: on the record, and refused to a view-only code at the door');
  // It is a lost code's to call no more than any other function is.
  await portal(db, 'ADM1', 'phoneLost', { code: 'OPM111' });
  const walled = await press(db, 'OPM111', { source: 'calls', id: 'Uoff', name: 'ASHA O' });
  assert.equal(walled.statusCode, 503); assert.equal(walled.body.error, L.LOST_WALL_WORDS);
  assert.equal(callRows(db, 'Uoff').device_id, DEV2);
});
