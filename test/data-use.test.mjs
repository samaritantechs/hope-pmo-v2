/* THE PHONE'S MOBILE DATA FIGURES, SENT BY THE PHONE ITSELF (handbook Part 316). The owner, 24 Dec 2026: "Am not yet seeing internet usage".
   A reading used to ride only on a minutes or MB request, so a phone nobody asked from never showed. HOPE Calls now sends it once a day to a door of its own (api/data-use.js),
   when the person has allowed auto updates (db/RUN-ME-137). Held here with made-up people:
     - a phone's reading is kept one row a sign-in, the latest replacing the one before, with the name, role, team and the team's zone by the one zone rule;
     - the question before any reading: asked only when the table is there; a lost phone, an unknown or a switched-off handset is never asked and nothing is kept for them;
     - the Bundle Reports show it beside the requests' readings, one a person, the latest, scoped to the viewer's teams, and say when the file is still to be run;
     - nothing of it is on /api/call or /api/upload; a request reads the sign-in's row, then one read or one write (and the teams for the zone);
     - the call page asks only to allow auto updates and posts to the new door (never /api/call). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fakeDb } from './fake-db.mjs';
import { findWords, DATA_WORDS } from './staff-words.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { dataUse } = await import('../api/_lib/data-use.js');
const { portalApi } = await import('../api/_lib/portal-core.js');
const { LOST_ROLE } = await import('../api/_lib/lost-phone.js');

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-21T09:00:00Z');
const DAY = 24 * 3600 * 1000;
const MONTH_START = Date.parse('2026-11-30T21:00:00Z');   // 1 December, 00:00 East Africa time
const reading = (mb = 800, over = {}) => ({ since: MONTH_START, until: NOW - 60000, apps: [{ pkg: 'com.a.browser', app: 'Chrome', mb }, { pkg: 'com.b.chat', app: 'WhatsApp', mb: 100 }], ...over });
const phone = (o = {}) => ({ user_id: 'U1', name: 'DEMO OFFICER ONE', team: 'KONGOWE', role: 'FIELD OFFICER', is_leader: false, device_id: 'dev1', staff_id: 'DFO/005/2026', active: true, ...o });
const book = (over = {}) => ({
  teams: [{ team: 'KONGOWE', zone: null, gmo: 'DEMO GMO ONE' }, { team: 'MBAGALA', zone: 'DAR EAST', gmo: 'DEMO GMO ONE' }, { team: 'UYOLE', zone: 'MBEYA', gmo: 'DEMO GMO FAR' }],
  call_users: [phone(), phone({ user_id: 'U2', name: 'DEMO OFFICER TWO', team: 'UYOLE', device_id: 'dev2', staff_id: 'DFO/006/2026' })],
  phone_data_use: [], bundle_requests: [], settings: [], roles: [], access_codes: [], staff_registry: [],
  ...over,
});
const mk = (over = {}, opts = {}) => fakeDb(book(over), { rpc: { call_board_rollup: () => ({ w: [], t: [] }) }, ...opts });
const reader = (teams = null) => ({ code: 'ZQ-R', name: 'DEMO READER', role: 'GMO', teams, tabs: ['calls'] });

test('A PHONE\'S READING IS KEPT ONE ROW A SIGN-IN, WITH WHO IT IS AND THE TEAM\'S ZONE; the next one replaces it', async () => {
  const db = mk();
  assert.deepEqual(await dataUse(db, { dev: 'dev1', reading: reading(800) }, NOW), { stored: true });
  let rows = db._dump('phone_data_use');
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].user_id, rows[0].staff_id, rows[0].staff_name, rows[0].staff_role, rows[0].team, rows[0].zone], ['U1', 'DFO/005/2026', 'DEMO OFFICER ONE', 'FIELD OFFICER', 'KONGOWE', 'DAR EAST'],
    'the zone is the team\'s by the one rule: its GMO\'s');
  assert.equal(rows[0].data_usage.total, 900); assert.equal(rows[0].data_usage.apps[0].app, 'Chrome');
  assert.deepEqual(await dataUse(db, { dev: 'dev1', reading: reading(1200) }, NOW + DAY, ), { stored: false }, 'a reading made a day ago is stale, and nothing changes');
  assert.deepEqual(await dataUse(db, { dev: 'dev1', reading: reading(1200, { until: NOW + DAY - 1000 }) }, NOW + DAY), { stored: true });
  rows = db._dump('phone_data_use');
  assert.equal(rows.length, 1, 'still one row'); assert.equal(rows[0].data_usage.total, 1300); assert.equal(rows[0].created_at, new Date(NOW + DAY).toISOString());
  for (const bad of [{}, { since: 1, until: 2, apps: 'x' }, reading(5, { since: NOW - 40 * DAY })]) assert.deepEqual(await dataUse(db, { dev: 'dev1', reading: bad }, NOW), { stored: false });
  assert.equal(db._dump('phone_data_use').length, 1);
});

test('THE QUESTION BEFORE ANYBODY IS ASKED: yes only when the table is there; never for a lost phone, a handset nobody registered or one switched off', async () => {
  assert.deepEqual(await dataUse(mk(), { dev: 'dev1' }, NOW), { want: true });
  const none = mk({}, { missingTables: ['phone_data_use'] });
  assert.deepEqual(await dataUse(none, { dev: 'dev1' }, NOW), { want: false, pending: 'MIGRATION' });
  assert.deepEqual(await dataUse(none, { dev: 'dev1', reading: reading() }, NOW), { stored: false, want: false, pending: 'MIGRATION' });
  const lost = mk({ call_users: [phone({ role: LOST_ROLE })] });
  assert.deepEqual(await dataUse(lost, { dev: 'dev1' }, NOW), { want: false });
  assert.deepEqual(await dataUse(lost, { dev: 'dev1', reading: reading() }, NOW), { want: false });
  assert.equal(lost._dump('phone_data_use').length, 0, 'nothing of a lost phone is kept as the person\'s');
  for (const db of [mk({ call_users: [] }), mk({ call_users: [phone({ active: false })] })]) {
    assert.deepEqual(await dataUse(db, { dev: 'dev1', reading: reading() }, NOW), { ok: false, error: 'DEVICE_NOT_REGISTERED' });
    assert.equal(db._dump('phone_data_use').length, 0);
  }
  assert.deepEqual(await dataUse(mk(), {}, NOW), { ok: false, error: 'DEVICE_NOT_REGISTERED' });
});

test('THE ADMIN ROLE IS LEFT OUT (the owner, 29 Dec 2026): the ADMIN\'s phone is never asked, nothing of it is kept, and only the sign-in\'s row is read', async () => {
  for (const role of ['ADMIN', ' Admin ']) {
    const db = mk({ call_users: [phone({ role })] });
    for (const body of [{ dev: 'dev1' }, { dev: 'dev1', reading: reading() }, { dev: 'dev1', state: 'wait' }]) assert.deepEqual(await dataUse(db, body, NOW), { want: false }, role + ' ' + Object.keys(body));
    assert.equal(db._dump('phone_data_use').length, 0);
  }
  const seen = []; const db = mk({ call_users: [phone({ role: 'ADMIN' })] }); const from = db.from.bind(db); db.from = n => { seen.push(n); return from(n); };
  await dataUse(db, { dev: 'dev1' }, NOW);
  assert.deepEqual(seen, ['call_users']);
});

test('WHAT IT COSTS: the sign-in\'s row, then one read (the question) or the teams and one write; nothing else is read or written', async () => {
  const names = async (body, over) => { const db = mk(over); const seen = []; const from = db.from.bind(db); db.from = n => { seen.push(n); return from(n); }; await dataUse(db, body, NOW); return seen; };
  assert.deepEqual(await names({ dev: 'dev1' }), ['call_users', 'phone_data_use']);
  assert.deepEqual(await names({ dev: 'dev1', reading: reading() }), ['call_users', 'teams', 'phone_data_use']);
  assert.deepEqual(await names({ dev: 'dev1', state: 'wait' }), ['call_users', 'phone_data_use', 'teams', 'phone_data_use']);
  const had = { user_id: 'U1', created_at: new Date(NOW - DAY).toISOString(), staff_name: 'DEMO OFFICER ONE', data_usage: { since: MONTH_START, until: NOW - DAY, apps: [] } };
  assert.deepEqual(await names({ dev: 'dev1', state: 'wait' }, { phone_data_use: [had] }), ['call_users', 'phone_data_use'], 'a phone with a reading this month: nothing is written');
});

test('A PHONE WITH NOTHING TO SEND SAYS WHY (not allowed yet, or an old app); a reading replaces that, and it never replaces a reading of this month', async () => {
  const db = mk();
  const rows = () => db._dump('phone_data_use').map(r => r.data_usage);
  assert.deepEqual(await dataUse(db, { dev: 'dev1', state: 'wait' }, NOW), { want: true });
  const [row] = db._dump('phone_data_use');
  assert.deepEqual([row.user_id, row.staff_name, row.team, row.zone, row.data_usage], ['U1', 'DEMO OFFICER ONE', 'KONGOWE', 'DAR EAST', { state: 'wait' }]);
  assert.deepEqual(await dataUse(db, { dev: 'dev1', state: 'old' }, NOW + 1000), { want: false, update: true }, 'an old app is never asked to allow: it is told to update first');
  assert.deepEqual(await dataUse(db, { dev: 'dev1', state: 'cannot' }, NOW + 1500), { want: false }, 'nor a phone nothing can be read from');
  assert.deepEqual(rows(), [{ state: 'cannot' }]);
  assert.deepEqual(await dataUse(db, { dev: 'dev1', state: 'old' }, NOW + 1600), { want: false, update: true });
  assert.deepEqual(rows(), [{ state: 'old' }], 'one row, the latest word');
  assert.deepEqual(await dataUse(db, { dev: 'dev1', reading: reading() }, NOW + 2000), { stored: true });
  assert.equal(rows()[0].total, 900);
  assert.deepEqual(await dataUse(db, { dev: 'dev1', state: 'wait' }, NOW + DAY), { want: true });
  assert.equal(rows()[0].total, 900, 'the month\'s reading stays');
  assert.deepEqual(await dataUse(db, { dev: 'dev1', state: 'wait' }, Date.parse('2027-01-02T09:00:00Z')), { want: true });
  assert.deepEqual(rows(), [{ state: 'wait' }], 'last month\'s reading is not this month\'s');
  for (const [d, state] of [[mk(), 'something else'], [mk({ call_users: [phone({ role: LOST_ROLE })] }), 'wait']]) {
    await dataUse(d, { dev: 'dev1', state }, NOW);
    assert.equal(d._dump('phone_data_use').length, 0, state);
  }
  assert.deepEqual(await dataUse(mk({}, { missingTables: ['phone_data_use'] }), { dev: 'dev1', state: 'wait' }, NOW), { want: false, pending: 'MIGRATION' });
});

test('THE BUNDLE REPORTS LIST THE PHONES STILL WAITED FOR, for the viewer\'s teams, and nobody who has a reading', async () => {
  const db = mk();
  await dataUse(db, { dev: 'dev2', state: 'cannot' }, NOW);
  await dataUse(db, { dev: 'dev1', state: 'wait' }, NOW);
  const all = await portalApi(db, reader(null), 'bundleUsage', {}, NOW);
  assert.deepEqual(all.data.people, [], 'no reading yet: nobody is a row of the list');
  assert.deepEqual(all.data.waiting.map(w => [w.name, w.role, w.zone, w.team, w.why]), [['DEMO OFFICER ONE', 'FIELD OFFICER', 'DAR EAST', 'KONGOWE', 'wait'], ['DEMO OFFICER TWO', 'FIELD OFFICER', 'MBEYA', 'UYOLE', 'cannot']]);
  const one = await portalApi(mk({ phone_data_use: db._dump('phone_data_use') }), reader(['UYOLE']), 'bundleUsage', {}, NOW);
  assert.deepEqual(one.data.waiting.map(w => w.name), ['DEMO OFFICER TWO'], 'the viewer\'s teams only');
  const asked = { id: 'r1', created_at: new Date(NOW - DAY).toISOString(), staff_id: 'DFO/005/2026', staff_name: 'DEMO OFFICER ONE', staff_role: 'FIELD OFFICER', zone: 'DAR EAST', team: 'KONGOWE',
    data_usage: { since: MONTH_START, until: NOW - DAY, total: 100, apps: [{ pkg: 'com.a.browser', app: 'Chrome', mb: 100 }] } };
  const two = await portalApi(mk({ phone_data_use: db._dump('phone_data_use'), bundle_requests: [asked] }), reader(null), 'bundleUsage', {}, NOW);
  assert.deepEqual([two.data.people.map(p => p.name), two.data.waiting.map(w => w.name)], [['DEMO OFFICER ONE'], ['DEMO OFFICER TWO']], 'a reading that rode on a request counts');
  assert.match(read('public/mod/bundlerep.js'), /function brWaiting_\(w\)[\s\S]*S\.tail = m\.ready === false \? '' : brWaiting_\(waiting\)/, 'drawn under the list');
});

test('THE BUNDLE REPORTS SHOW IT: beside the requests\' readings, one a person and the latest, for the viewer\'s teams; before the file is run they say which file', async () => {
  const db = mk({ bundle_requests: [{ id: 'r1', created_at: new Date(NOW - 5 * DAY).toISOString(), staff_id: 'DFO/005/2026', staff_name: 'DEMO OFFICER ONE', staff_role: 'FIELD OFFICER', zone: 'DAR EAST', team: 'KONGOWE', data_usage: { since: MONTH_START, until: NOW - 5 * DAY, total: 100, apps: [{ app: 'Old', pkg: 'o', mb: 100 }] } }] });
  await dataUse(db, { dev: 'dev1', reading: reading(800) }, NOW);
  await dataUse(db, { dev: 'dev2', reading: reading(400) }, NOW);
  const all = await portalApi(db, reader(null), 'bundleUsage', {}, NOW);
  assert.equal(all.data.auto, true);
  assert.deepEqual(all.data.people.map(p => [p.name, p.monthMb]), [['DEMO OFFICER ONE', 900], ['DEMO OFFICER TWO', 500]], 'the phone\'s own reading is the later one, and somebody who asked for nothing is here');
  const one = await portalApi(mk({ phone_data_use: db._dump('phone_data_use') }), reader(['UYOLE']), 'bundleUsage', {}, NOW);
  assert.deepEqual(one.data.people.map(p => p.name), ['DEMO OFFICER TWO'], 'the viewer\'s teams only');
  const before = await portalApi(mk({}, { missingTables: ['phone_data_use'] }), reader(null), 'bundleUsage', {}, NOW);
  assert.equal(before.data.ready, true); assert.equal(before.data.auto, false);
  assert.match(read('public/mod/bundlerep.js'), /m\.auto === false[\s\S]{0,400}db\/RUN-ME-137-phone-data-use\.sql/);
});

test('NOTHING OF IT IS ON THE CALL APP\'S DOOR OR THE UPLOAD: its own entry point, and the file it needs is the one named', () => {
  for (const f of fs.readdirSync(new URL('../api/_lib/', import.meta.url)).filter(f => /^(upload|call)/.test(f)).map(f => 'api/_lib/' + f).concat(['api/upload.js', 'api/call.js'])) {
    assert.ok(!/phone_data_use|data-use|dataUse/.test(read(f)), f);
  }
  assert.match(read('api/data-use.js'), /req\.method !== 'POST'[\s\S]*dataUse\(supabase, req\.body \|\| \{\}\)/);
  assert.match(read('db/RUN-ME-137-phone-data-use.sql'), /create table if not exists public\.phone_data_use \(user_id text primary key, created_at timestamptz not null default now\(\), staff_id text, staff_name text not null, staff_role text, zone text, team text, data_usage jsonb not null\);/);
});

test('THE CALL PAGE: asks only to allow auto updates, starts after the location beat, and posts to the new door', () => {
  const page = read('public/call.html');
  assert.match(page, /locInit_\(\);[^\n]*\n\s*duInit_\(\);/, 'started once, after the person is in');
  assert.match(page, /'\/api\/data-use'/);
  const du = page.slice(page.indexOf('AUTO UPDATES OF THE PHONE\'S MOBILE DATA FIGURES'), page.indexOf('THE CALL APP KEEPS UP'));
  assert.ok(du.length > 500, 'the block is there');
  assert.ok(!/\/api\/call/.test(du.replace(/nothing on \/api\/call/g, '')), 'never the call app\'s door');
  const bar = page.slice(page.indexOf('id="duBar"'), page.indexOf('<main class="body" id="body">'));
  assert.match(bar, /Ruhusu auto updates/); assert.match(bar, /Allow auto updates/);
  assert.match(bar, /id="duHelp"[\s\S]*Allow restricted settings/, 'the Android step, for a try that did not take');
  assert.match(du, /duPost_\(null, b \? 'wait' : 'old'\)/, 'a phone with nothing to send says why');
  assert.match(du, /m\.error === 'unavailable'\) return 'cannot'/, 'and one that can never be read says so too');
  assert.deepEqual(findWords(bar, DATA_WORDS), [], 'the person is told nothing of what is read');
});

/* "some not yet updated apps cant find the 3 dots to allow restricted access - so an unupdated app should 1st be recommended to update before that" (the owner, 2 Jan 2027). */
test('AN OLD APP IS TOLD TO UPDATE FIRST; a lost phone and the ADMIN are told nothing; a new app is asked to allow as before', async () => {
  for (const [who, over] of [['a lost phone', { call_users: [phone({ role: LOST_ROLE })] }], ['the ADMIN', { call_users: [phone({ role: 'ADMIN' })] }]]) {
    assert.deepEqual(await dataUse(mk(over), { dev: 'dev1', state: 'old' }, NOW), { want: false }, who + ' is not told to update');
  }
  const page = read('public/call.html');
  const src = page.slice(page.indexOf('var DU = { busy: false'), page.indexOf('function duInit_(){'));
  assert.ok(src.length > 1500, 'the block that asks is found');
  const DAYS = '2026-12-21';
  const run = async (app, answer) => {
    const shown = {}, posted = [], asked = [];
    const el = id => (shown[id] = shown[id] || { id, hidden: true, attrs: {}, classList: { toggle(c, on) { if (c === 'hide') shown[id].hidden = !!on; }, remove(c) { if (c === 'hide') shown[id].hidden = false; } }, getAttribute(n) { return shown[id].attrs[n] || null; }, set href(v) { shown[id].attrs.href = v; } });
    const store = {};
    const box = {
      $: q => el(q.replace('#', '')), nativeBridge: () => app, S: { entered: true, boot: { userId: 'U1' } }, document: { hidden: false }, DEV: 'dev1', window: {},
      localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } }, todayKeyLocal_: () => DAYS, Date, JSON, AbortController,
      setTimeout: () => 0, clearTimeout: () => {}, toast: () => {}, readJson_: r => Promise.resolve({ status: 200, body: r.body }),
      fetch: (url, init) => { if (String(url).includes('/api/app-version')) { asked.push(url); return Promise.resolve({ json: () => Promise.resolve({ apkUrl: 'https://example.test/HOPE-Calls.apk' }) }); } posted.push(JSON.parse(init.body)); return Promise.resolve({ body: answer }); },
    };
    vm.createContext(box);
    vm.runInContext(src, box);
    box.duLook_();
    await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r));
    const again = () => { box.duLook_(); };
    return { shown, posted, asked, store, again };
  };
  const OLD = {}, NEW = { getAppUsage: () => '{}', hasUsageAccess: () => false };
  const old = await run(OLD, { ok: true, want: false, update: true });
  assert.deepEqual(old.posted, [{ dev: 'dev1', state: 'old' }], 'the office is still told it is an old app');
  assert.equal(old.shown.duOld.hidden, false, 'the update-first notice shows');
  assert.equal(old.shown.duGet.attrs.href, 'https://example.test/HOPE-Calls.apk', 'with the button to the new app');
  assert.equal(old.shown.duGet.hidden, false);
  assert.ok(!old.shown.duBar || old.shown.duBar.hidden, 'and it is not asked to allow what it has no switch for');
  old.again(); await new Promise(r => setImmediate(r));
  assert.equal(old.posted.length, 1, 'once a day: the same answer is kept, the server is not asked again');
  assert.equal(old.shown.duOld.hidden, false, 'and the notice stays on the screen');
  const lost = await run(OLD, { ok: true, want: false });
  assert.ok(!lost.shown.duOld || lost.shown.duOld.hidden, 'a phone the server does not tell to update shows nothing');
  const fresh = await run(NEW, { ok: true, want: true });
  assert.deepEqual(fresh.posted, [{ dev: 'dev1', state: 'wait' }]);
  assert.equal(fresh.shown.duBar.hidden, false, 'a new app is asked to allow, as before');
  assert.ok(!fresh.shown.duOld || fresh.shown.duOld.hidden, 'and is not told to update');
  assert.match(page.slice(page.indexOf('id="duOld"'), page.indexOf('<main class="body" id="body">')), /Sasisha programu kwanza[\s\S]*Update the app first/);
});
