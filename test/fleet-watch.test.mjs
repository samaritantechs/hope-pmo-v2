/* THE CARS, TO LOOK AT: THE SERVER'S SIDE (handbook Part 281) --

     "But as admin I should see that gateway too.. or we should have it at role access so that I allow those who aren't drivers who can have it. For supervisory purposes"
                                                                                                                                  -- the owner, 22 Dec 2026

   Through the real call dispatch against the fake PostgREST. What is held:
     - the start says `carWatch` to the admin and to a leader whose code or role holds the Fleet tick, and to nobody else (no officer, whatever their role holds; no lost phone; a view-only code
       cannot sign in to HOPE Calls at all, and the rule refuses one too);
     - a leader sees the cars, drivers and reports of their own teams only, and the admin all of them; nobody without the tick sees anything;
     - a photo is given only for a report of one of the person's teams, byte for byte; a look writes nothing;
     - a day of the last 31 can be looked at; a car that sent something and was changed since is still shown.
   The page is checked in a real browser by tools/browser-checks/call-driver.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callApi, callFleetWatch_, _clearWidgetCache } = await import('../api/_lib/call-core.js');
const { EXTRA_TABS, ADMIN_TABS, USER_TABS } = await import('../api/_lib/auth.js');
const W = await import('../api/_lib/fleet-watch.js');

const NOW = Date.UTC(2026, 11, 22, 6, 0, 0);                 // Tuesday 22 Dec 2026, 09:00 in East Africa
const DAY = '2026-12-22', DAY_BEFORE = '2026-12-21';
const jpeg = fill => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(300, fill)]);
const photos = fill => [1, 2, 3].map(i => 'data:image/jpeg;base64,' + jpeg(fill + i).toString('base64'));
const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');

const tables = (extra = {}) => ({
  teams: [
    { team: 'KONGOWE', zone: 'DAR CENTER', gmo: null, manager: null, bike: null, recovery: null, team_code: 'KON123' },
    { team: 'TIMUB', zone: 'DAR CENTER', gmo: null, manager: null, bike: null, recovery: null, team_code: 'TMB456' },
  ],
  access_codes: [
    { code: 'ADM1', name: 'ADMIN ONE', role: 'ADMIN', teams: [], tabs: [] },
    { code: 'SUP1', name: 'MSIMAMIZI MFANO', role: 'GMO', teams: ['KONGOWE'], tabs: ['fleet'] },
    { code: 'OPM1', name: 'MKUU MFANO', role: 'OPM', teams: ['TIMUB'], tabs: [] },
    { code: 'LEAD1', name: 'MENEJA MFANO', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: [] },
    { code: 'VIEW1', name: 'MTAZAMAJI MFANO', role: 'AUDITOR', teams: [], tabs: ['fleet'] },
  ],
  roles: [{ role: 'OPM', tabs: ['fleet'] }, { role: 'FIELD OFFICER', tabs: ['fleet'] }],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  staff_registry: [
    { id: 'ST001/2026', name: 'DEREVA MFANO', phone: '0712999999', status: 'Active', role: 'Field Officer - KONGOWE', driver_of: 'KONGOWE' },
    { id: 'ST002/2026', name: 'DEREVA PILI', phone: '0712999888', status: 'Active', role: 'Field Officer - TIMUB', driver_of: 'TIMUB' },
    { id: 'ST003/2026', name: 'AFISA TATU', phone: '0712999777', status: 'Active', role: 'Field Officer - KONGOWE' },
  ],
  fleet_vehicles: [
    { plate: 'T123ABC', team: 'KONGOWE', active: true, odometer: 45000 },
    { plate: 'T555BBB', team: 'TIMUB', active: true, odometer: 70000 },
    { plate: 'T999ZZZ', team: 'KONGOWE', active: false, odometer: 90000 },
  ],
  fleet_logs: [], call_users: [], call_logs: [], audit_log: [], performance_records: [], defaulter_snapshots: [], repayment_snapshots: [],
  followup_status: [], followup_comments: [], complaints: [], demand_notices: [], loans: [], received_payments: [],
  ...extra,
});

const OFFICERS = [['d1', 'DEREVA MFANO', '0712999999', 'KON123', 'ST001/2026'], ['d2', 'DEREVA PILI', '0712999888', 'TMB456', 'ST002/2026'], ['d3', 'AFISA TATU', '0712999777', 'KON123', 'ST003/2026']];
const LEADERS = [['dA', 'ADM1', '0788111221'], ['dS', 'SUP1', '0788111222'], ['dO', 'OPM1', '0788111223'], ['dL', 'LEAD1', '0788111224']];   // identity follows the phone number: one each   // a view-only code is refused by the sign-in itself

/** Two drivers and an officer, and four leaders, each signed in on their own handset. */
async function book(extra = {}) {
  _clearWidgetCache();
  const db = fakeDb(tables(extra));
  for (const [dev, name, phone, team, id] of OFFICERS) await callApi(db, 'api_callRegister', [dev, name, '', '', phone, team, id], NOW);
  for (const [dev, code, phone] of LEADERS) await callApi(db, 'api_callRegister', [dev, '', '', code, phone], NOW);
  return db;
}
const boot = (db, dev, nowMs = NOW) => callApi(db, 'api_callBoot', [dev], nowMs);
const watch = (db, dev, p = {}, nowMs = NOW) => callApi(db, 'api_callFleetWatch', [dev, p], nowMs);
const photo = (db, dev, report, n) => callApi(db, 'api_callFleetPhoto', [dev, { report, n }], NOW);
const save = (db, dev, p, nowMs = NOW) => callApi(db, 'api_callFleetSave', [dev, p], nowMs);
const refused = async (promise, words) => assert.rejects(promise, e => { assert.match(String(e.message), words); return true; });
/** KONGOWE sends a morning, a fuel and a fault; TIMUB sends a morning. */
async function sent(db) {
  await save(db, 'd1', { kind: 'morning', report: uuid(1), odometer: '45,010', oilOk: true, waterOk: true, note: 'poa', photos: photos(10) }, NOW - 3000000);
  await save(db, 'd1', { kind: 'fuel', report: uuid(2), litres: '30', cost: '90000', photos: photos(20) }, NOW - 2000000);
  await save(db, 'd1', { kind: 'fault', report: uuid(3), faults: [{ type: 'Tyres', description: 'tairi la mbele' }, { type: 'Lights', description: 'taa moja' }], photos: photos(30) }, NOW - 1000000);
  await save(db, 'd2', { kind: 'morning', report: uuid(4), odometer: '70,100', photos: photos(40) }, NOW);
}

test('the tick: an EXTRA_TABS word, so the admin holds it and a role or a code can be given it; not one of the screens a view-only code is handed', () => {
  assert.ok(EXTRA_TABS.includes('fleet') && ADMIN_TABS.includes('fleet'));
  assert.ok(!USER_TABS.includes('fleet'));
});

test('who may look, by the one rule: the admin, a tick on the code or on its role; never an officer, a view-only code or a lost phone', () => {
  const codes = tables().access_codes, roles = tables().roles;
  const who = (name, role, leader = true) => callFleetWatch_({ is_leader: leader, name, role }, codes, roles);
  assert.equal(who('ADMIN ONE', 'ADMIN'), true);
  assert.equal(who('MSIMAMIZI MFANO', 'GMO'), true, 'a tick on the code');
  assert.equal(who('MKUU MFANO', 'OPM'), true, 'a tick on the role');
  assert.equal(who('MENEJA MFANO', 'MANAGEMENT'), false);
  assert.equal(who('MTAZAMAJI MFANO', 'AUDITOR'), false, 'a view-only code gets what the portal gives it');
  assert.equal(who('AFISA TATU', 'FIELD OFFICER', false), false, 'an officer is never one, whatever the role holds');
  assert.equal(who('ADMIN ONE', 'SIMU IMEPOTEA'), false, 'a lost phone is never one');
});

test('the start-up says carWatch to them and to nobody else, and a driver is a driver, not a watcher', async () => {
  const db = await book();
  for (const dev of ['dA', 'dS', 'dO']) assert.equal((await boot(db, dev)).carWatch, true, dev);
  for (const dev of ['dL', 'd1', 'd2', 'd3']) assert.equal((await boot(db, dev)).carWatch, undefined, dev);
  assert.equal((await boot(db, 'd1')).driverOf, 'KONGOWE');
  assert.equal((await boot(db, 'dS')).driverOf, undefined);
});

test('the start-up reads nothing more for it: the codes and roles are the ones the leader\'s start already reads, and no fleet table is touched', async () => {
  const db = await book();
  _clearWidgetCache();
  const seen = [];
  const from = db.from.bind(db);
  db.from = name => { seen.push(name); return from(name); };
  await boot(db, 'dS', NOW + 5 * 60000);
  assert.equal(seen.filter(n => n === 'access_codes').length, 1, seen.join(', '));
  assert.equal(seen.filter(n => n === 'roles').length, 1, seen.join(', '));
  assert.ok(!seen.some(n => n.startsWith('fleet_')), seen.join(', '));
});

test('nobody without the tick sees anything, and a look writes nothing', async () => {
  const db = await book();
  await sent(db);
  for (const dev of ['dL', 'd1', 'd3']) await refused(watch(db, dev), /may not look at the cars/);
  await refused(photo(db, 'dL', uuid(1), 1), /may not look at the cars/);
  assert.deepEqual(await callApi(db, 'api_callFleetWatch', ['nobody', {}], NOW), { ok: false, error: 'DEVICE_NOT_REGISTERED' });
  const before = [db._dump('audit_log').length, db._dump('fleet_logs').length, Object.keys(db._storageDump('fleet-photos')).length];
  await watch(db, 'dA');
  await photo(db, 'dA', uuid(1), 1);
  assert.deepEqual([db._dump('audit_log').length, db._dump('fleet_logs').length, Object.keys(db._storageDump('fleet-photos')).length], before);
});

test('a leader sees their own teams\' cars, drivers and reports; the admin sees every team', async () => {
  const db = await book();
  await sent(db);
  const k = await watch(db, 'dS');
  assert.equal(k.day, DAY);
  assert.deepEqual(k.cars.map(c => [c.team, c.plate, c.driver]), [['KONGOWE', 'T123ABC', 'DEREVA MFANO']]);
  const [m, f, x] = k.cars[0].sent;
  assert.deepEqual([m.kind, f.kind, x.kind], ['morning', 'fuel', 'fault']);
  assert.equal(m.by, 'DEREVA MFANO');
  assert.equal(m.odometer, 45010);
  assert.deepEqual(m.checks, { oil: true, water: true, tyres: false });
  assert.deepEqual(m.notes, ['poa']);
  assert.deepEqual([f.litres, f.cost, f.photos], [30, 90000, 3]);
  assert.deepEqual([...x.notes].sort(), ['Lights - taa moja', 'Tyres - tairi la mbele'], 'a fault report is one entry with each fault');
  const all = await watch(db, 'dA');
  assert.deepEqual(all.cars.map(c => c.team), ['KONGOWE', 'TIMUB']);
  assert.equal(all.cars[1].driver, 'DEREVA PILI');
  assert.equal(all.cars[1].sent.length, 1);
  const t = await watch(db, 'dO');
  assert.deepEqual(t.cars.map(c => c.team), ['TIMUB'], 'the OPM holds TIMUB alone');
  // and nothing in the answer carries a phone number or a staff number
  assert.doesNotMatch(JSON.stringify(all), /0712999|ST00[123]\/2026/);
});

test('a photo: the bytes that were sent, for a report of one of their teams only', async () => {
  const db = await book();
  await sent(db);
  const p = await photo(db, 'dS', uuid(2), 3);
  assert.equal(p.dataUrl, 'data:image/jpeg;base64,' + jpeg(23).toString('base64'));
  await refused(photo(db, 'dS', uuid(4), 1), /not one of your teams/);
  assert.match((await photo(db, 'dA', uuid(4), 1)).dataUrl, /^data:image\/jpeg;base64,/);
  await refused(photo(db, 'dS', uuid(2), 4), /could not be found/);
  await refused(photo(db, 'dS', 'x', 1), /could not be found/);
  await refused(photo(db, 'dS', uuid(99), 1), /not one of your teams/);
});

test('the day: one of the last 31; anything else is today; a car changed since is still shown with what it sent', async () => {
  assert.equal(W.watchDay_('2026-11-22', NOW), '2026-11-22');
  assert.equal(W.watchDay_('2026-11-21', NOW), DAY);
  assert.equal(W.watchDay_('2026-12-23', NOW), DAY);
  assert.equal(W.watchDay_('yesterday', NOW), DAY);
  const db = await book();
  await save(db, 'd1', { kind: 'evening', report: uuid(7), odometer: '45,200', photos: photos(50) }, NOW - 86400000);
  db._dump('fleet_vehicles').find(v => v.plate === 'T123ABC').active = false;
  db._dump('fleet_vehicles').find(v => v.plate === 'T999ZZZ').active = true;
  const y = await watch(db, 'dS', { day: DAY_BEFORE });
  assert.equal(y.day, DAY_BEFORE);
  assert.deepEqual(y.cars.map(c => [c.plate, c.earlier === true, c.driver, c.sent.map(s => s.kind)]),
    [['T123ABC', true, null, ['evening']], ['T999ZZZ', false, 'DEREVA MFANO', []]]);
  assert.deepEqual((await watch(db, 'dS')).cars.map(c => c.plate), ['T999ZZZ'], 'today: the car in use alone');
});

test('a team with no car says nothing for it, and a car with no driver says so', async () => {
  const db = await book({ fleet_vehicles: [{ plate: 'T123ABC', team: 'KONGOWE', active: true, odometer: null }] });
  db._dump('staff_registry').find(r => r.id === 'ST001/2026').driver_of = null;
  const k = await watch(db, 'dS');
  assert.deepEqual(k.cars, [{ plate: 'T123ABC', team: 'KONGOWE', odometer: null, driver: null, sent: [] }]);
  assert.deepEqual((await watch(db, 'dO')).cars, []);
});

test('before db/RUN-ME-132: said in words, and nothing else fails', async () => {
  _clearWidgetCache();
  const db = fakeDb(tables(), { missingTables: ['fleet_vehicles', 'fleet_logs'] });
  await callApi(db, 'api_callRegister', ['dA', '', '', 'ADM1', '0788111222'], NOW);
  assert.equal((await boot(db, 'dA')).ok, true);
  await refused(watch(db, 'dA'), /RUN-ME-132/);
});

test('the old app\'s other reports reach the supervisor with what each said (Part 286); before db/RUN-ME-135 the day reads as before', async () => {
  const db = await book();
  await save(db, 'd1', { kind: 'tyre', report: uuid(8), side: 'FL', cost: '150,000', photos: photos(60) }, NOW - 1000);
  await save(db, 'd1', { kind: 'equipment', report: uuid(9), spareTyre: true, triangle: true }, NOW - 500);
  const sentNow = (await watch(db, 'dS')).cars[0].sent;
  assert.deepEqual(sentNow.map(s => [s.kind, s.details, s.photos]),
    [['tyre', { side: 'FL' }, 3], ['equipment', { spareTyre: true, wheelSpanner: false, triangle: true, fireExtinguisher: false }, 0]]);
  _clearWidgetCache();
  const old = fakeDb(tables(), { missingColumns: { fleet_logs: ['details', 'status', 'repair_cost', 'closed_by', 'closed_at'] } });
  for (const [dev, name, phone, team, id] of OFFICERS.slice(0, 1)) await callApi(old, 'api_callRegister', [dev, name, '', '', phone, team, id], NOW);
  await callApi(old, 'api_callRegister', ['dA', '', '', 'ADM1', '0788111221'], NOW);
  await save(old, 'd1', { kind: 'morning', report: uuid(1), odometer: 45010, photos: photos(10) }, NOW - 1000);
  const w = await watch(old, 'dA');
  assert.deepEqual(w.cars[0].sent.map(s => [s.kind, 'details' in s]), [['morning', false]]);
});
