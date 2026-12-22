/* THE CARS ON THE COMPUTER: THE PORTAL'S SIDE (handbook Part 283) --

     "But as admin I should see that gateway too.. or we should have it at role access so that I allow those who aren't drivers who can have it. For supervisory purposes"
                                                                                                                                  -- the owner, 22 Dec 2026

   Through the real portal door against the fake PostgREST. What is held:
     - behind the tab `fleet` (the admin always), the person's own teams only, and a code that holds no team sees nothing;
     - yesterday and today unless chosen, at most 31 days, a start after the end swapped, both said;
     - one row for each report (a fault report one for each fault), newest first, and a car's totals over those days; the zone is Teams & Staff's; no staff ID and no code in the answer;
     - a photo only for a report of one of the person's teams, byte for byte; nothing is written, so a view-only code may look. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');
const { FAULT_LABELS, faultParts } = await import('../api/_lib/fleet.js');
const { calendarRange } = await import('../api/_lib/time.js');

const NOW = Date.UTC(2026, 11, 22, 6, 0, 0);                 // Tuesday 22 Dec 2026, 09:00 in East Africa
const DAY = '2026-12-22', DAY_BEFORE = '2026-12-21', OLD = '2026-11-02';
const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const jpeg = fill => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, fill)]);

const log = (n, over) => ({ id: uuid(100 + n), report: uuid(n), kind: 'morning', day: DAY, at: DAY + 'T0' + (n % 9) + ':00:00Z', staff_id: 'ST001/2026', driver: 'DEREVA MFANO', plate: 'T123ABC', team: 'Kongowe', photos: 3,
  odometer: null, litres: null, cost: null, oil_ok: null, water_ok: null, tyres_ok: null, note: null, ...over });
const tables = () => ({
  teams: [
    { team: 'Kongowe', zone: 'DAR CENTER', gmo: 'MSIMAMIZI MFANO' },
    { team: 'TimuB', zone: '', gmo: 'MSIMAMIZI MFANO' },
  ],
  staff_registry: [
    { id: 'ST001/2026', name: 'DEREVA MFANO', status: 'Active', role: 'Field Officer - Kongowe', driver_of: 'Kongowe' },
    { id: 'ST002/2026', name: 'DEREVA PILI', status: 'Inactive', role: 'Field Officer - TimuB', driver_of: 'TimuB' },
  ],
  fleet_vehicles: [
    { plate: 'T123ABC', team: 'Kongowe', active: true, odometer: 45100 },
    { plate: 'T555BBB', team: 'TimuB', active: true, odometer: 70000 },
    { plate: 'T999ZZZ', team: 'Kongowe', active: false, odometer: 90000 },
  ],
  fleet_logs: [
    log(1, { odometer: 45000, oil_ok: true, water_ok: false, tyres_ok: true, note: 'poa' }),
    log(2, { kind: 'fuel', litres: 30.5, cost: 90000 }),
    log(3, { kind: 'fault', note: 'Tyres - tairi la mbele', id: uuid(303) }),
    log(3, { kind: 'fault', note: 'Lights - taa moja', id: uuid(304) }),
    log(4, { kind: 'wash', cost: 5000, day: DAY_BEFORE, at: DAY_BEFORE + 'T14:00:00Z' }),
    log(5, { kind: 'evening', odometer: 45100, day: DAY_BEFORE, at: DAY_BEFORE + 'T15:00:00Z' }),
    log(6, { plate: 'T555BBB', team: 'TimuB', odometer: 70000, driver: 'DEREVA PILI', staff_id: 'ST002/2026' }),
    log(7, { kind: 'fuel', litres: 10, cost: 31000, day: OLD, at: OLD + 'T08:00:00Z', plate: 'T999ZZZ' }),
  ],
  access_codes: [], roles: [], settings: [], audit_log: [],
});
const ADMIN = { code: 'ADM', name: 'ADMIN ONE', role: 'ADMIN', teams: null, tabs: ['settings'] };   // as a sign-in makes an admin: Settings is what an admin is
const SUPER = { code: 'SUP', name: 'MSIMAMIZI MFANO', role: 'GMO', teams: ['KONGOWE'], tabs: ['fleet'] };
const NONE = { code: 'NON', name: 'MTU MFANO', role: 'GMO', teams: [], tabs: ['fleet'] };
const WITHOUT = { code: 'WO', name: 'MKUU MFANO', role: 'OPM', teams: ['TimuB'], tabs: ['calls'] };
const VIEW = { code: 'VW', name: 'MTAZAMAJI MFANO', role: 'AUDITOR', teams: null, tabs: [], readOnly: true };

const book = () => fakeDb(tables());
const board = (db, user, args = {}) => portalApi(db, user, 'fleetBoard', args, NOW);
const snapshot = db => JSON.stringify(db.tables || null);

test('yesterday and today unless chosen: the cars and their totals, one row for each report and fault, newest first, the zone from Teams & Staff', async () => {
  const d = await board(book(), ADMIN);
  assert.deepEqual([d.ok, d.ready, d.from, d.to, d.swapped, d.capped, d.days], [true, true, DAY_BEFORE, DAY, false, false, 31]);
  assert.deepEqual(d.cars.map(c => c.plate), ['T123ABC', 'T555BBB']);       // the car that sent nothing in these days and is nobody's now is not here
  assert.deepEqual(d.cars[0], { plate: 'T123ABC', team: 'Kongowe', zone: 'DAR CENTER', driver: 'DEREVA MFANO', odometer: 45100, morning: 1, evening: 1, litres: 30.5, fuelCost: 90000, washCost: 5000, faults: 2, open: 2, repairCost: 0, last: DAY + 'T03:00:00Z' });
  assert.equal(d.cars[1].driver, null);                                      // a switched-off card is no driver
  assert.equal(d.cars[1].zone, 'DAR CENTER');                                // TimuB has no zone cell: its GMO's
  assert.deepEqual(d.totals, { cars: 2, noDriver: 1, reports: 6, litres: 30.5, fuelCost: 90000, washCost: 5000, washes: 1, faults: 2, open: 2, repairCost: 0, tyres: 0, tyreCost: 0, accidents: 0 });
  assert.deepEqual([d.repairs, d.admin], [true, true]);             // the fault statuses and costs (Part 285) are in test/fleet-records.test.mjs
  assert.deepEqual(d.rows.map(r => r.kind + ' ' + r.at.slice(0, 13)), ['morning 2026-12-22T06', 'fault 2026-12-22T03', 'fault 2026-12-22T03', 'fuel 2026-12-22T02', 'morning 2026-12-22T01', 'evening 2026-12-21T15', 'wash 2026-12-21T14']);
  const am = d.rows.find(r => r.report === uuid(1));
  assert.deepEqual([am.oil, am.water, am.tyres, am.odometer, am.note, am.photos, am.driver, am.zone], [true, false, true, 45000, 'poa', 3, 'DEREVA MFANO', 'DAR CENTER']);
  assert.deepEqual(d.rows.filter(r => r.kind === 'fault').map(r => [r.fault, r.note]), [['Matairi / Tyres', 'tairi la mbele'], ['Taa na umeme / Lights', 'taa moja']]);
  assert.equal(d.rows.find(r => r.kind === 'fuel').oil, null);
  const said = JSON.stringify(d);
  assert.doesNotMatch(said, /ST00\d|staff_id|"code"|ADM|SUP1|team_code/, 'no staff ID and no code in the answer');
});

test('two calendars: a longer look, a start after the end swapped, and never more than 31 days; an old car that sent something in them is shown as an earlier one', async () => {
  const d = await board(book(), ADMIN, { from: OLD, to: OLD });
  assert.deepEqual(d.cars.map(c => [c.plate, c.earlier === true, c.driver]), [['T123ABC', false, 'DEREVA MFANO'], ['T999ZZZ', true, null], ['T555BBB', false, null]]);   // by team, then plate
  assert.deepEqual(d.rows.map(r => r.plate), ['T999ZZZ']);
  assert.deepEqual([d.totals.cars, d.totals.litres, d.totals.fuelCost], [2, 10, 31000]);
  const s = await board(book(), ADMIN, { from: DAY, to: DAY_BEFORE });
  assert.deepEqual([s.from, s.to, s.swapped], [DAY_BEFORE, DAY, true]);
  const c = await board(book(), ADMIN, { from: '2026-10-01', to: DAY });
  assert.deepEqual([c.from, c.to, c.capped], ['2026-11-22', DAY, true]);
  const one = await board(book(), ADMIN, { to: DAY_BEFORE });
  assert.deepEqual([one.from, one.to], ['2026-12-20', DAY_BEFORE]);
});

test('a person with the tick sees their own teams only; a code that holds no team sees nobody; without the tick the screen is refused', async () => {
  const d = await board(book(), SUPER);
  assert.deepEqual(d.cars.map(c => c.plate), ['T123ABC']);
  assert.ok(d.rows.length && d.rows.every(r => r.team === 'Kongowe'), 'the code spells it KONGOWE, the book Kongowe');
  const none = await board(book(), NONE);
  assert.deepEqual([none.noTeam, none.cars, none.rows, none.from, none.to], [true, [], [], DAY_BEFORE, DAY]);
  await assert.rejects(board(book(), WITHOUT), e => e.status === 403 && /fleetBoard/.test(e.message));
  await assert.rejects(portalApi(book(), WITHOUT, 'fleetBoardPhoto', { report: uuid(6), n: 1 }, NOW), e => e.status === 403);
});

test('a photo only for a report of the person\'s own teams, byte for byte; a look writes nothing, so a view-only code may look', async () => {
  const db = book();
  await db.storage.from('fleet-photos').upload(DAY + '/' + uuid(1) + '/2.jpg', jpeg(7), { contentType: 'image/jpeg' });
  await db.storage.from('fleet-photos').upload(DAY + '/' + uuid(6) + '/1.jpg', jpeg(9), { contentType: 'image/jpeg' });
  const before = snapshot(db);
  const got = await portalApi(db, SUPER, 'fleetBoardPhoto', { report: uuid(1), n: 2 }, NOW);
  assert.equal(got.dataUrl, 'data:image/jpeg;base64,' + jpeg(7).toString('base64'));
  await assert.rejects(portalApi(db, SUPER, 'fleetBoardPhoto', { report: uuid(6), n: 1 }, NOW), /not one of your teams/);
  await assert.rejects(portalApi(db, NONE, 'fleetBoardPhoto', { report: uuid(1), n: 2 }, NOW), /not one of your teams/);
  await assert.rejects(portalApi(db, ADMIN, 'fleetBoardPhoto', { report: uuid(1), n: 3 }, NOW), /could not be found/);
  assert.equal((await board(db, VIEW)).cars.length, 2);
  assert.equal((await portalApi(db, VIEW, 'fleetBoardPhoto', { report: uuid(6), n: 1 }, NOW)).ok, true);
  assert.equal(snapshot(db), before, 'nothing written');
});

test('before db/RUN-ME-132: said in words, and nothing else fails', async () => {
  const db = fakeDb(tables(), { missingTables: ['fleet_vehicles', 'fleet_logs'] });
  const d = await board(db, ADMIN);
  assert.equal(d.ready, false);
  assert.match(d.note, /RUN-ME-132/);
  assert.deepEqual([d.cars, d.rows, d.totals.cars], [[], [], 0]);
});

test('the kinds of fault read the same on the phone\'s buttons and on the computer; a note the screen did not make is shown as it is', () => {
  const phone = readFileSync(new URL('../public/mod/fleetdriver.js', import.meta.url), 'utf8');
  const m = /var FAULTS_ = (\{[^}]*\});/.exec(phone);
  assert.ok(m, 'the phone\'s list');
  assert.deepEqual(Function('return ' + m[1])(), { ...FAULT_LABELS });
  assert.deepEqual(faultParts('Brakes - zinalia'), { fault: 'Breki / Brakes', words: 'zinalia' });
  assert.deepEqual(faultParts('gari - halina taa'), { fault: '', words: 'gari - halina taa' });
  assert.deepEqual(faultParts(null), { fault: '', words: '' });
});

test('the page asks both names as reads (a remembered screen is not thrown away by a look)', () => {
  const app = readFileSync(new URL('../public/app.html', import.meta.url), 'utf8');
  const reads = /var READ_FNS = \{([\s\S]*?)\};/.exec(app)[1];
  assert.match(reads, /\bfleetBoard:1/);
  assert.match(reads, /\bfleetBoardPhoto:1/);
  assert.deepEqual(calendarRange({ from: '2026-02-31', to: DAY }, NOW, 31), { from: DAY_BEFORE, to: DAY, swapped: false, capped: false });
});

test('the old app\'s other reports (Part 286): each row carries what it said, an accident its repair cost, and the totals count tyres and accidents', async () => {
  const more = [
    log(8, { kind: 'tyre', cost: 150000, details: { side: 'FL' } }),
    log(9, { kind: 'accident', note: 'Gari liligongwa', repair_cost: 90000, details: { date: DAY, time: '08:30', location: 'Kariakoo', type: 'Kugongana', police: true } }),
    log(10, { kind: 'equipment', photos: 0, details: { spareTyre: true, triangle: false } }),
    log(11, { kind: 'licence', photos: 0, details: { number: 'TZ 1234', expiry: '2027-06-05', status: 'valid' } }),
  ];
  const d = await board(fakeDb({ ...tables(), fleet_logs: [...tables().fleet_logs, ...more] }), ADMIN);
  assert.deepEqual([d.totals.tyres, d.totals.tyreCost, d.totals.accidents, d.totals.repairCost], [1, 150000, 1, 0], 'an accident\'s repair is not a fault\'s');
  const by = k => d.rows.find(r => r.kind === k);
  assert.deepEqual([by('tyre').cost, by('tyre').details], [150000, { side: 'FL' }]);
  assert.deepEqual([by('accident').note, by('accident').repairCost, by('accident').id, by('accident').details.location], ['Gari liligongwa', 90000, uuid(109), 'Kariakoo']);
  assert.deepEqual([by('equipment').details.spareTyre, by('equipment').photos], [true, 0]);
  assert.equal(by('licence').details.number, 'TZ 1234');
  const old = await board(fakeDb(tables(), { missingColumns: { fleet_logs: ['details', 'status', 'repair_cost', 'closed_by', 'closed_at'] } }), ADMIN);
  assert.ok(old.rows.every(r => !('details' in r)), 'no details before the file');
});
