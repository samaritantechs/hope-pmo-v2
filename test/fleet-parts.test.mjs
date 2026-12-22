/* THE CARS, PART BY PART (handbook Part 290) --

     "as the widgets or navs in magari - ill allow different roles per access"                                                     -- the owner, 22 Dec 2026

   Each menu of Magari has its own tick in Roles & access. `fleet` is every part (as it was), `fleet_<part>` is that part alone. What is held here:
     - one list of parts, named the same by the server, Roles & access, the computer's screen and the phone's menu;
     - the SERVER answers only the parts a person holds: reports of other kinds are not read, figures of other parts are not sent, their photos are refused;
     - a tick for one part opens the screen on the computer and the car button on the phone (the two computer-only parts give no car button);
     - a driver's own screens are not behind any tick (the mark on their staff card is what gives them). */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callApi, _clearWidgetCache } = await import('../api/_lib/call-core.js');
const { portalApi } = await import('../api/_lib/portal-core.js');
const { EXTRA_TABS, ADMIN_TABS, USER_TABS } = await import('../api/_lib/auth.js');
const F = await import('../api/_lib/fleet.js');

const NOW = Date.UTC(2026, 11, 22, 6, 0, 0);                 // Tuesday 22 Dec 2026, 09:00 in East Africa
const DAY = '2026-12-22';
const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const jpeg = fill => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, fill)]);
const photos = fill => [1, 2, 3].map(i => 'data:image/jpeg;base64,' + jpeg(fill + i).toString('base64'));
const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

const tables = () => ({
  teams: [{ team: 'KONGOWE', zone: 'DAR CENTER', gmo: null, team_code: 'KON123' }],
  access_codes: [
    { code: 'ADM1', name: 'ADMIN ONE', role: 'ADMIN', teams: [], tabs: [] },
    { code: 'FUEL1', name: 'MSIMAMIZI MAFUTA', role: 'GMO', teams: ['KONGOWE'], tabs: ['fleet_fuel'] },
    { code: 'LIST1', name: 'MSIMAMIZI ORODHA', role: 'OPM', teams: ['KONGOWE'], tabs: ['fleet_cars'] },
    { code: 'DESK1', name: 'MHASIBU MFANO', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: ['fleet_open', 'fleet_cards'] },
    { code: 'ALL1', name: 'MSIMAMIZI WOTE', role: 'BM', teams: ['KONGOWE'], tabs: ['fleet'] },
  ],
  roles: [], settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  staff_registry: [{ id: 'ST001/2026', name: 'DEREVA MFANO', phone: '0712999999', status: 'Active', role: 'Field Officer - KONGOWE', driver_of: 'KONGOWE' }],
  fleet_vehicles: [{ plate: 'T123ABC', team: 'KONGOWE', active: true, odometer: 45000 }],
  fleet_logs: [], call_users: [], call_logs: [], audit_log: [], performance_records: [], defaulter_snapshots: [], repayment_snapshots: [],
  followup_status: [], followup_comments: [], complaints: [], demand_notices: [], loans: [], received_payments: [],
});

const PHONES = [['dA', 'ADM1', '0788111001'], ['dF', 'FUEL1', '0788111002'], ['dC', 'LIST1', '0788111003'], ['dK', 'DESK1', '0788111004'], ['dW', 'ALL1', '0788111005']];

/** A driver who has sent a morning, a fuel and a fault, and five people with different ticks, each signed in on their own handset. */
async function book() {
  _clearWidgetCache();
  const db = fakeDb(tables());
  await callApi(db, 'api_callRegister', ['d1', 'DEREVA MFANO', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  for (const [dev, code, phone] of PHONES) await callApi(db, 'api_callRegister', [dev, '', '', code, phone], NOW);
  const send = p => callApi(db, 'api_callFleetSave', ['d1', p], NOW);
  await send({ kind: 'morning', report: uuid(1), odometer: '45,010', oilOk: true, waterOk: true, photos: photos(10) });
  await send({ kind: 'fuel', report: uuid(2), litres: '30', cost: '90000', photos: photos(20) });
  await send({ kind: 'fault', report: uuid(3), faults: [{ type: 'Tyres', description: 'tairi la mbele' }], photos: photos(30) });
  return db;
}
const boot = (db, dev) => callApi(db, 'api_callBoot', [dev], NOW);
const watch = (db, dev) => callApi(db, 'api_callFleetWatch', [dev, {}], NOW);
const photo = (db, dev, report) => callApi(db, 'api_callFleetPhoto', [dev, { report, n: 1 }], NOW);
/** the tables asked while `fn` runs */
async function asked(db, fn) {
  const seen = [], from = db.from.bind(db);
  db.from = name => { seen.push(name); return from(name); };
  try { await fn(); } finally { db.from = from; }
  return seen;
}

test('one list of parts: the tick words, the two screens and the phone menu name the same ones', () => {
  assert.deepEqual(F.FLEET_PART_TABS, F.FLEET_PARTS.map(p => 'fleet_' + p));
  assert.deepEqual(F.FLEET_ANY_TAB, ['fleet', ...F.FLEET_PART_TABS]);
  for (const t of F.FLEET_ANY_TAB) {
    assert.equal(EXTRA_TABS.filter(x => x === t).length, 1, t + ' is named once in EXTRA_TABS');
    assert.ok(ADMIN_TABS.includes(t) && !USER_TABS.includes(t), t + ' is the admin\'s from the start and a role\'s when ticked');
  }
  assert.deepEqual(F.PHONE_PARTS, F.FLEET_PARTS.filter(p => p !== 'open' && p !== 'cards'), 'the faults not repaired and the fuel cards are on the computer only');
  const literal = (file, name, open) => vm.runInNewContext('(' + new RegExp('var ' + name + ' = (\\' + open + '[\\s\\S]*?);\\n').exec(src(file))[1] + ')');   // the list as written in the page
  const words = literal('public/mod/admin.js', 'FLEET_TICK_WORDS_', '{');
  assert.deepEqual(Object.keys(words), F.FLEET_PART_TABS, 'Roles & access words every part, in the same order');
  const web = literal('public/mod/fleet.js', 'FL_PARTS_', '[');
  assert.deepEqual(Array.from(web, p => p[0]).sort(), [...F.FLEET_PARTS].sort(), 'the computer\'s menu has each part once');
  const phone = literal('public/mod/fleetdriver.js', 'WNAV_', '[');
  assert.deepEqual(Array.from(phone, n => n[0] || 'cars'), [...F.PHONE_PARTS], 'the phone\'s menu has each phone part once, in order');
});

test('what a set of ticks holds: fleet is every part, fleet_<part> that part alone; kinds follow parts', () => {
  assert.deepEqual(F.fleetPartsOf([], false), []);
  assert.deepEqual(F.fleetPartsOf(['dashboard', 'calls'], false), []);
  assert.deepEqual(F.fleetPartsOf(['fleet'], false), F.FLEET_PARTS);
  assert.deepEqual(F.fleetPartsOf(['fleet_open', 'fleet_fuel'], false), ['fuel', 'open']);
  assert.deepEqual(F.fleetPartsOf([], true), F.FLEET_PARTS, 'the admin and a view-only code hold all');
  assert.deepEqual([F.partOfKind('morning'), F.partOfKind('evening'), F.partOfKind('fuel'), F.partOfKind('accident')], ['km', 'km', 'fuel', 'accident']);
  assert.deepEqual(F.kindsOfParts(['km', 'fuel', 'cars', 'open', 'cards']), ['morning', 'evening', 'fuel']);
  assert.equal(F.readsEveryKind(F.FLEET_PARTS), true);
  assert.equal(F.readsEveryKind(['cars', 'km']), false);
});

test('the start-up names the phone parts a person holds; a tick for the computer-only parts gives no car button', async () => {
  const db = await book();
  assert.deepEqual((await boot(db, 'dF')).carParts, ['fuel']);
  assert.deepEqual((await boot(db, 'dC')).carParts, ['cars']);
  for (const dev of ['dA', 'dW']) assert.deepEqual((await boot(db, dev)).carParts, F.PHONE_PARTS, dev);
  const desk = await boot(db, 'dK');
  assert.deepEqual([desk.carWatch, desk.carParts], [undefined, undefined], 'faults not repaired and fuel cards are read on the computer');
  const driver = await boot(db, 'd1');
  assert.deepEqual([driver.driverOf, driver.carParts], ['KONGOWE', undefined], 'the driver\'s own screens are not behind a tick');
});

test('the phone is answered only the parts held: other kinds of report are not sent, the odometer is the kilometres\' part, and a list alone reads no report', async () => {
  const db = await book();
  const fuel = await watch(db, 'dF');
  assert.deepEqual(fuel.parts, ['fuel']);
  assert.deepEqual(fuel.cars.map(c => [c.plate, c.odometer, c.sent.map(s => s.kind)]), [['T123ABC', null, ['fuel']]]);
  assert.equal(fuel.cars[0].driver, 'DEREVA MFANO', 'the cars and their drivers are the frame of every view');

  const seen = await asked(db, async () => {
    const list = await watch(db, 'dC');
    assert.deepEqual(list.cars.map(c => [c.plate, c.odometer, c.sent.length]), [['T123ABC', null, 0]]);
  });
  assert.ok(!seen.includes('fleet_logs'), 'no report is read for somebody who may see only the list: ' + seen.join(', '));

  const all = await watch(db, 'dW');
  assert.deepEqual(all.parts, F.PHONE_PARTS);
  assert.equal(all.cars[0].odometer, 45000, 'the car\'s own figure: a morning report does not move it');
  assert.equal(all.cars[0].sent.length, 3);
});

test('a photo only for a kind of report held, by name of the part', async () => {
  const db = await book();
  assert.equal((await photo(db, 'dF', uuid(2))).ok, true);
  await assert.rejects(photo(db, 'dF', uuid(1)), /tick for this part/);
  await assert.rejects(photo(db, 'dC', uuid(2)), /tick for this part/);
  assert.equal((await photo(db, 'dW', uuid(1))).ok, true);
  await assert.rejects(photo(db, 'dK', uuid(2)), /may not look at the cars/);
});

const person = (tabs, extra = {}) => ({ code: 'X', name: 'MTU MFANO', role: 'GMO', teams: ['KONGOWE'], tabs, ...extra });
const ask = (db, user, fn, args = {}) => portalApi(db, user, fn, args, NOW);
const forbidden = (promise, fn) => assert.rejects(promise, e => { assert.equal(e.status, 403, String(e.message)); assert.match(String(e.message), new RegExp(fn)); return true; });

test('the computer: the board and each list open by their own tick, and another part\'s list is refused', async () => {
  const db = await book();
  for (const fn of ['fleetBoard', 'fleetBoardPhoto', 'fleetFaultsOpen', 'fleetCards', 'fleetLicences']) await forbidden(ask(db, person(['calls']), fn, { report: uuid(1), n: 1 }), fn);
  const fuel = person(['fleet_fuel']);
  for (const fn of ['fleetFaultsOpen', 'fleetCards', 'fleetLicences']) await forbidden(ask(db, fuel, fn), fn);
  await forbidden(ask(db, fuel, 'fleetFaultSet', { id: uuid(1), status: 'fixed' }), 'fleetFaultSet');
  assert.equal((await ask(db, person(['fleet_open']), 'fleetFaultsOpen')).ok, true);
  assert.equal((await ask(db, person(['fleet_cards']), 'fleetCards')).ok, true);
  assert.equal((await ask(db, person(['fleet_licence']), 'fleetLicences')).ok, true);
});

test('the computer\'s board holds only the parts held: its kinds of report, its figures and the cars list; nothing else is even read', async () => {
  const db = await book();
  const fuel = await ask(db, person(['fleet_fuel']), 'fleetBoard');
  assert.deepEqual(fuel.parts, ['fuel']);
  assert.deepEqual(fuel.cars, [], 'the list of cars is its own tick');
  assert.deepEqual(fuel.rows.map(r => r.kind), ['fuel']);
  assert.deepEqual([fuel.totals.fuelCost, fuel.totals.faults, fuel.totals.reports], [90000, 0, 1]);

  const km = await ask(db, person(['fleet_cars', 'fleet_km']), 'fleetBoard');
  assert.deepEqual(km.rows.map(r => r.kind), ['morning']);
  assert.deepEqual(km.cars.map(c => [c.plate, c.odometer, c.morning, 'fuelCost' in c, 'washCost' in c, 'faults' in c]), [['T123ABC', 45000, 1, false, false, false]]);

  const seen = await asked(db, async () => {
    const open = await ask(db, person(['fleet_open']), 'fleetBoard');
    assert.deepEqual([open.parts, open.rows, open.cars], [['open'], [], []]);
  });
  assert.ok(!seen.some(t => t === 'fleet_logs' || t === 'fleet_vehicles'), seen.join(', '));

  const all = await ask(db, person(['fleet']), 'fleetBoard');
  assert.deepEqual(all.parts, F.FLEET_PARTS);
  assert.deepEqual(all.rows.map(r => r.kind).sort(), ['fault', 'fuel', 'morning']);
  const boss = await ask(db, { code: 'ADM', name: 'ADMIN ONE', role: 'ADMIN', teams: null, tabs: ['settings'] }, 'fleetBoard');
  assert.deepEqual(boss.parts, F.FLEET_PARTS, 'the admin holds all without a tick');
});

test('the computer\'s photo only for a kind held; the faults not repaired open a fault\'s picture', async () => {
  const db = await book();
  assert.equal((await ask(db, person(['fleet_fuel']), 'fleetBoardPhoto', { report: uuid(2), n: 1 })).ok, true);
  await assert.rejects(ask(db, person(['fleet_fuel']), 'fleetBoardPhoto', { report: uuid(1), n: 1 }), /tick for this part/);
  await assert.rejects(ask(db, person(['fleet_open']), 'fleetBoardPhoto', { report: uuid(2), n: 1 }), /tick for this part/);
  assert.equal((await ask(db, person(['fleet_open']), 'fleetBoardPhoto', { report: uuid(3), n: 1 })).ok, true);
});

test('the menu entry: any one part opens Magari on the computer, and nothing else does', () => {
  const app = src('public/app.html');
  const body = app.slice(app.indexOf('function allowed(id){'), app.indexOf('/** The first tab this person actually holds'));
  const allowed = tabs => vm.runInNewContext(body + '; allowed("fleet")', { S: { me: { role: 'GMO', tabs } }, NAV: [{ id: 'fleet' }], NAV_LOAN: [], HIDDEN_VIEWS: [], isLoanId_: () => false });
  assert.equal(allowed(['fleet']), true);
  assert.equal(allowed(['fleet_tyre']), true);
  assert.equal(allowed(['calls', 'fleetx']), false);
});
