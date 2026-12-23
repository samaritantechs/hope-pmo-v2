/* THE DRIVER'S SCREEN ON THE PHONE, THE SERVER'S SIDE (handbook Part 279) --

     "so the current switch cycle is of system now we add a car icon one that will only appear on driver roles"      -- the owner, 12 Dec 2026
     "So drivers are field officers - the difference with field officers marked as drivers is the access theyll be autogranted into the fleet mantainance
      build in the future"                                                                                            -- the owner, 22 Dec 2026

   Through the real call dispatch against the fake PostgREST. What is held:
     - the boot says `driverOf` to an officer whose own card makes them a driver and to nobody else, with no read added;
     - the two functions of the car screen answer the driver's own car alone: no car, a teammate who is not a driver, a driver switched off, a leader and a handset
       nobody registered are each told so and write nothing;
     - a report takes three camera photos, the kilometres and the wash once a day, one report id however often it is sent;
     - the evening's kilometres become the car's; the audit record says who and which car, never a figure, a word or a photo;
     - with db/RUN-ME-132 not run, the screen says so and nothing fails.
   The page is checked in a real browser by tools/browser-checks/call-driver.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callApi, _clearWidgetCache } = await import('../api/_lib/call-core.js');
const { AUDITED } = await import('../api/_lib/audit.js');
const F = await import('../api/_lib/fleet-phone.js');

const NOW = Date.UTC(2026, 11, 22, 6, 0, 0);                 // Tuesday 22 Dec 2026, 09:00 in East Africa
const DAY = '2026-12-22';
const JPEG_BYTES = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(400, 9)]);
const PHOTO = 'data:image/jpeg;base64,' + JPEG_BYTES.toString('base64');
const THREE = [PHOTO, PHOTO, PHOTO];
const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');

const tables = (extra = {}) => ({
  teams: [
    { team: 'KONGOWE', zone: 'DAR CENTER', gmo: null, manager: 'BOB M', bike: null, recovery: 'MENEJA MFANO', team_code: 'KON123' },
    { team: 'TIMUB', zone: 'DAR CENTER', gmo: null, manager: null, bike: null, recovery: null, team_code: 'TMB456' },
  ],
  access_codes: [{ code: 'LEAD1', name: 'MENEJA MFANO', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: [] }],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  staff_registry: [
    { id: 'ST001/2026', name: 'DEREVA MFANO', phone: '0712999999', status: 'Active', role: 'Field Officer - KONGOWE', driver_of: 'KONGOWE' },
    { id: 'ST002/2026', name: 'AFISA PILI', phone: '0712999888', status: 'Active', role: 'Field Officer - TIMUB', driver_of: null },
    { id: 'ST003/2026', name: 'AFISA TATU', phone: '0712999777', status: 'Active', role: 'Field Officer - KONGOWE' },
  ],
  fleet_vehicles: [
    { plate: 'T123ABC', team: 'KONGOWE', active: true, odometer: 45000 },
    { plate: 'T999ZZZ', team: 'KONGOWE', active: false, odometer: 90000 },
  ],
  fleet_logs: [], call_users: [], call_logs: [], audit_log: [], performance_records: [], defaulter_snapshots: [], repayment_snapshots: [],
  followup_status: [], followup_comments: [], complaints: [], demand_notices: [], loans: [], received_payments: [],
  ...extra,
});

/** A book with a driver (d1), an officer of another team (d2), a KONGOWE officer who is no driver (d3) and a leader (dL). */
async function book(extra = {}, opts = {}) {
  _clearWidgetCache();
  const db = fakeDb(tables(extra), opts);
  await callApi(db, 'api_callRegister', ['d1', 'DEREVA MFANO', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
  await callApi(db, 'api_callRegister', ['d2', 'AFISA PILI', '', '', '0712999888', 'TMB456', 'ST002/2026'], NOW);
  await callApi(db, 'api_callRegister', ['d3', 'AFISA TATU', '', '', '0712999777', 'KON123', 'ST003/2026'], NOW);
  await callApi(db, 'api_callRegister', ['dL', '', '', 'LEAD1', '0788111222'], NOW);
  return db;
}
/** The database's own two unique rules on fleet_logs (the id, and one morning, evening and wash a car a day), which the fake does not hold by itself. */
function unique(db) {
  const from = db.from.bind(db);
  db.from = name => {
    const q = from(name);
    if (name !== 'fleet_logs') return q;
    const insert = q.insert.bind(q);
    q.insert = rows => {
      const have = db._dump('fleet_logs');
      const clash = rows.some(r => have.some(h => h.id === r.id) || (['morning', 'evening', 'wash'].includes(r.kind) && have.some(h => h.plate === r.plate && h.day === r.day && h.kind === r.kind)));
      return clash ? Promise.resolve({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } }) : insert(rows);
    };
    return q;
  };
  return db;
}
const mine = (db, dev, nowMs = NOW) => callApi(db, 'api_callFleetMine', [dev, {}], nowMs);
const save = (db, dev, p, nowMs = NOW) => callApi(db, 'api_callFleetSave', [dev, { photos: THREE, ...p }], nowMs);
const refused = async (promise, words) => assert.rejects(promise, e => { assert.match(String(e.message), words); return true; });
const settle = () => new Promise(r => setImmediate(r));
const stored = db => Object.keys(db._storageDump('fleet-photos')).sort();

test('the start-up says who drives: the driver alone, not a teammate, not another officer, not a leader, and not a card switched off', async () => {
  const db = await book();
  const boot = dev => callApi(db, 'api_callBoot', [dev], NOW);
  assert.equal((await boot('d1')).driverOf, 'KONGOWE');
  for (const dev of ['d2', 'd3', 'dL']) assert.equal((await boot(dev)).driverOf, undefined, dev + ' is no driver');
  // switched off after signing in (a switched-off card cannot sign in at all): a driver who left is no driver
  const off = await book();
  off._dump('staff_registry').find(r => r.id === 'ST001/2026').status = 'Inactive';
  assert.equal((await callApi(off, 'api_callBoot', ['d1'], NOW)).driverOf, undefined, 'a driver who left is no driver');
  await refused(mine(off, 'd1'), /not marked as a driver/);
});

test('the start-up reads nothing more for a driver: the card it already read is the only one, and no fleet table is touched', async () => {
  const db = await book();
  const seen = [];
  const from = db.from.bind(db);
  db.from = name => { seen.push(name); return from(name); };
  await callApi(db, 'api_callBoot', ['d1'], NOW);
  assert.equal(seen.filter(n => n === 'staff_registry').length, 1, seen.join(', '));
  assert.ok(!seen.some(n => n.startsWith('fleet_')), 'no car is read at start-up: ' + seen.join(', '));
});

test('the car screen: the driver sees their team\'s one active car; anybody else is told they are not a driver', async () => {
  const db = await book();
  const d = await mine(db, 'd1');
  assert.deepEqual([d.ok, d.team, d.car, d.day, d.sent], [true, 'KONGOWE', { plate: 'T123ABC', odometer: 45000 }, DAY, []]);
  assert.deepEqual(d.faultTypes, F.FAULT_TYPES);
  for (const dev of ['d2', 'd3', 'dL']) await refused(mine(db, dev), /not marked as a driver/);
  assert.deepEqual(await mine(db, 'nobody-has-this'), { ok: false, error: 'DEVICE_NOT_REGISTERED' });
  // a driver whose team has no car yet is told so, and can send nothing
  const bare = await book({ fleet_vehicles: [] });
  const n = await mine(bare, 'd1');
  assert.deepEqual([n.car, /No car has been set/.test(n.note)], [null, true]);
  await refused(save(bare, 'd1', { kind: 'morning', report: uuid(1), odometer: '1' }), /No car has been set/);
  assert.equal(bare._dump('fleet_logs').length, 0);
});

test('a morning report: the rows, the photos under the day and the report, and an audit record with no figure in it', async () => {
  const db = await book();
  const out = await save(db, 'd1', { kind: 'morning', report: uuid(1), odometer: '45,210', oilOk: true, waterOk: false, tyresOk: true, note: ' dent on the left ' });
  assert.deepEqual(out, { ok: true, kind: 'morning', already: false });
  const [r] = db._dump('fleet_logs');
  assert.deepEqual([r.report, r.kind, r.day, r.staff_id, r.driver, r.plate, r.team, r.odometer, r.oil_ok, r.water_ok, r.tyres_ok, r.note, r.photos],
    [uuid(1), 'morning', DAY, 'ST001/2026', 'DEREVA MFANO', 'T123ABC', 'KONGOWE', 45210, true, false, true, 'dent on the left', 3]);
  assert.match(r.id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  assert.deepEqual(stored(db), [1, 2, 3].map(i => DAY + '/' + uuid(1) + '/' + i + '.jpg'));
  assert.equal(db._storageDump('fleet-photos')[DAY + '/' + uuid(1) + '/1.jpg'].contentType, 'image/jpeg');
  // the morning's kilometres do not move the car's own: the evening's do
  assert.equal(db._dump('fleet_vehicles')[0].odometer, 45000);
  await settle();
  const a = db._dump('audit_log').find(x => x.action === 'fleetReportSave');
  assert.ok(a, 'the report is on the audit record');
  assert.deepEqual([a.actor_code, a.actor_name, a.team, a.ok], ['HOPE CALLS', 'DEREVA MFANO', 'KONGOWE', true]);
  assert.match(a.subject, /T123ABC/);
  assert.ok(!/45210|dent|base64/.test(JSON.stringify(a)), 'never a figure, a word or a photo: ' + JSON.stringify(a));
  assert.ok(AUDITED.has('fleetReportSave'));
  // and the screen shows it
  assert.deepEqual((await mine(db, 'd1')).sent.map(s => [s.kind, s.odometer]), [['morning', 45210]]);
});

test('once a day, and one report however often it is sent', async () => {
  const db = unique(await book());
  await save(db, 'd1', { kind: 'morning', report: uuid(1), odometer: 100 });
  const again = await save(db, 'd1', { kind: 'morning', report: uuid(1), odometer: 100 });
  assert.deepEqual(again, { ok: true, kind: 'morning', already: true }, 'the same report sent twice is told it arrived');
  await refused(save(db, 'd1', { kind: 'morning', report: uuid(2), odometer: 101 }), /already been sent today/);
  assert.equal(db._dump('fleet_logs').length, 1);
  assert.equal(stored(db).length, 3, 'nothing is uploaded for a report that is refused or already in');
  // the next day takes a new one
  assert.equal((await save(db, 'd1', { kind: 'morning', report: uuid(3), odometer: 101 }, NOW + 86400000)).already, false);
  // a send that crossed midnight finds its own first copy through the ids, not through today's list
  const late = await save(db, 'd1', { kind: 'morning', report: uuid(1), odometer: 100 }, NOW + 2 * 86400000);
  assert.deepEqual(late, { ok: true, kind: 'morning', already: true });
  assert.equal(db._dump('fleet_logs').length, 2);
});

test('the evening\'s kilometres become the car\'s; fuel and faults may be sent more than once; each fault is a row of its own', async () => {
  const db = unique(await book());
  await save(db, 'd1', { kind: 'evening', report: uuid(1), odometer: 45300 });
  assert.equal(db._dump('fleet_vehicles')[0].odometer, 45300);
  assert.equal(db._dump('fleet_vehicles')[0].updated_by, 'DEREVA MFANO');
  await save(db, 'd1', { kind: 'fuel', report: uuid(2), litres: '12.5', cost: '40,000' });
  await save(db, 'd1', { kind: 'fuel', report: uuid(3), litres: '10,5', cost: 32000 });        // a comma for the decimal mark, as some keypads type it
  await save(db, 'd1', { kind: 'wash', report: uuid(4), cost: 0 });
  await refused(save(db, 'd1', { kind: 'wash', report: uuid(5), cost: 5000 }), /already been sent today/);
  await save(db, 'd1', { kind: 'fault', report: uuid(6), faults: [{ type: 'Brakes', description: 'soft pedal' }, { type: 'Sunroof', description: 'leaks' }] });
  const logs = db._dump('fleet_logs');
  assert.deepEqual(logs.filter(r => r.kind === 'fuel').map(r => [r.litres, r.cost]), [[12.5, 40000], [10.5, 32000]]);
  const faults = logs.filter(r => r.kind === 'fault');
  assert.deepEqual(faults.map(r => r.note), ['Brakes - soft pedal', 'Other - leaks']);
  assert.equal(new Set(faults.map(r => r.id)).size, 2);
  assert.equal(new Set(faults.map(r => r.report)).size, 1);
});

test('what a report must carry: three camera photos, the figures of its kind, and a report id', async () => {
  const db = await book();
  const bad = async (p, words) => refused(save(db, 'd1', { kind: 'morning', report: uuid(1), odometer: 5, ...p }), words);
  await bad({ photos: [PHOTO, PHOTO] }, /Take the 3 photos/);
  await bad({ photos: [PHOTO, PHOTO, 'data:image/png;base64,iVBORw0KGgo='] }, /could not be read or is too big/);
  await bad({ photos: [PHOTO, PHOTO, 'data:image/jpeg;base64,' + Buffer.concat([JPEG_BYTES, Buffer.alloc(F.PHOTO_MAX_BYTES, 1)]).toString('base64')] }, /too big/);
  await bad({ photos: Array(7).fill(PHOTO) }, /too big|could not be read/);
  await bad({ odometer: 'about 40k' }, /kilometres/);
  await bad({ odometer: '45210.5' }, /kilometres/);
  await bad({ report: 'not-a-uuid' }, /Close this screen/);
  await bad({ kind: 'tyres' }, /Close this screen/);
  await refused(save(db, 'd1', { kind: 'fuel', report: uuid(2), litres: 0, cost: 100 }), /litres/);
  await refused(save(db, 'd1', { kind: 'fuel', report: uuid(2), litres: 10, cost: 0 }), /cost/);
  await refused(save(db, 'd1', { kind: 'wash', report: uuid(2) }), /cost/);
  await refused(save(db, 'd1', { kind: 'fault', report: uuid(2), faults: [{ type: 'Engine', description: '  ' }] }), /Describe the fault/);
  await refused(save(db, 'd1', { kind: 'fault', report: uuid(2), faults: [] }), /Describe the fault/);
  assert.equal(db._dump('fleet_logs').length, 0);
  assert.equal(stored(db).length, 0);
});

test('with the database file not run, the screen says so and the start-up is as it was', async () => {
  const db = await book({ staff_registry: tables().staff_registry.map(({ driver_of, ...r }) => r) }, { missingTables: ['fleet_vehicles', 'fleet_logs'] });
  const boot = await callApi(db, 'api_callBoot', ['d1'], NOW);
  assert.deepEqual([boot.ok, boot.driverOf], [true, undefined]);
  const later = await book({}, { missingTables: ['fleet_vehicles'] });
  await refused(mine(later, 'd1'), /RUN-ME-132/);
  await refused(save(later, 'd1', { kind: 'morning', report: uuid(1), odometer: 5 }), /RUN-ME-132/);
});

test('the page: the car button is hidden until the start-up says driver or car watcher; its screen is fetched on a press and never before', () => {
  const call = fs.readFileSync(new URL('../public/call.html', import.meta.url), 'utf8');
  assert.match(call, /<button type="button" class="swapBtn hide" id="carBtn"/);
  assert.match(call, /var hasCar = !!\(d\.driverOf \|\| d\.carWatch\);\s*\n\s*\$\('#carBtn'\)\.classList\.toggle\('hide', !hasCar\);/);
  // a driver opens their own car's page; somebody who only looks opens the list of the teams' cars (handbook Part 281)
  assert.match(call, /function carShow_\(\)\{ if \(S\.boot && !S\.boot\.driverOf && S\.boot\.carWatch\) FD\.watch\(\); else FD\.open\(\); \}/);
  assert.match(call, /sc\.src = \(window\.HC_API_BASE \|\| ''\) \+ '\/mod\/fleetdriver\.js\?v=' \+ encodeURIComponent\(CALL_BUILD\);/);
  assert.equal((call.match(/'\/mod\/fleetdriver\.js\?v='/g) || []).length, 1, 'one place fetches it: the car button\'s own loader');
  const mod = fs.readFileSync(new URL('../public/mod/fleetdriver.js', import.meta.url), 'utf8');
  assert.match(mod, /window\.FP\.shoot\(\{ who: who \+ \(car \? ' · ' \+ car\.plate : ''\), steps: SHOT_\.steps, maxBytes: SHOT_\.maxBytes \}/);
  assert.ok(!/type="file"|capture=/.test(mod), 'camera photos only: no gallery picker');
  // what the screen accepts as a photo is under what the server refuses above
  const max = Number(/maxBytes: (\d+) \* 1024/.exec(mod)[1]) * 1024;
  assert.ok(max < F.PHOTO_MAX_BYTES, 'the camera shrinks below the server\'s ceiling');
});

/* THE OLD APP'S OTHER REPORTS (handbook Part 286): tyre exchange, accident, equipment check and licence. */
const ACCIDENT = { date: DAY, time: '08:30', location: ' Kariakoo, barabara ya mfano ', activity: 'Kurudi ofisini', type: 'Kugongana', note: 'Gari liligongwa nyuma', cause: 'Breki za ghafla',
  damage: 'Taa ya nyuma', witnesses: 'Abiria mmoja', medical: false, police: true };
const LICENCE = { number: 'TZ 1234 ABC', expiry: '2027-06-05', status: 'valid' };

test('the car screen offers the other reports and shows the car\'s licence on file, once the file is run', async () => {
  const db = await book();
  const d = await mine(db, 'd1');
  assert.deepEqual([d.more, d.licence], [true, null]);
  for (const k of ['tyre', 'accident', 'equipment', 'licence']) assert.ok(F.FLEET_KINDS.includes(k), k);
  await save(db, 'd1', { kind: 'licence', report: uuid(1), ...LICENCE, photos: [] });
  assert.deepEqual((await mine(db, 'd1')).licence, { number: 'TZ 1234 ABC', expiry: '2027-06-05', status: 'valid' });
  // the newest is the one on file, whoever wrote it
  await save(db, 'd1', { kind: 'licence', report: uuid(2), number: 'TZ 9999 XYZ', expiry: '2028-01-01', status: 'valid' }, NOW + 1000);
  assert.equal((await mine(db, 'd1', NOW + 2000)).licence.number, 'TZ 9999 XYZ');
});

test('a tyre exchange: which tyre and its cost, with the invoice photos', async () => {
  const db = await book();
  await refused(save(db, 'd1', { kind: 'tyre', report: uuid(1), side: 'XX', cost: 5000 }), /Choose the tyre/);
  await refused(save(db, 'd1', { kind: 'tyre', report: uuid(1), side: 'FL', cost: 0 }), /cost/);
  await refused(save(db, 'd1', { kind: 'tyre', report: uuid(1), side: 'FL', cost: 5000, photos: [] }), /Take the 3 photos/);
  await save(db, 'd1', { kind: 'tyre', report: uuid(1), side: 'RR', cost: '150,000', note: 'tairi jipya' });
  const [r] = db._dump('fleet_logs');
  assert.deepEqual([r.kind, r.cost, r.note, r.details, r.photos], ['tyre', 150000, 'tairi jipya', { side: 'RR' }, 3]);
  assert.equal(stored(db).length, 3);
  assert.deepEqual((await mine(db, 'd1')).sent.map(s => [s.kind, s.cost, s.details]), [['tyre', 150000, { side: 'RR' }]]);
  // not once a day: a second tyre the same day is a second report
  await save(db, 'd1', { kind: 'tyre', report: uuid(2), side: 'FL', cost: 100000 });
  assert.equal(db._dump('fleet_logs').length, 2);
});

test('an accident: the old app\'s form, three to six photos; the driver\'s own day shows the time and place alone', async () => {
  const db = await book();
  const bad = async (p, words) => refused(save(db, 'd1', { kind: 'accident', report: uuid(1), ...ACCIDENT, ...p }), words);
  await bad({ date: '' }, /date of the accident/);
  await bad({ date: '2026-12-23' }, /date of the accident/);      // not in the future
  await bad({ date: '2025-12-01' }, /date of the accident/);      // not more than a year back
  await bad({ date: '2026-02-30' }, /date of the accident/);      // a day that is not
  await bad({ time: '25:00' }, /time of the accident/);
  await bad({ location: ' ' }, /where the accident happened/);
  await bad({ activity: '' }, /what you were doing/);
  await bad({ type: '' }, /kind of accident/);
  await bad({ note: '' }, /Describe what happened/);
  await bad({ photos: [PHOTO, PHOTO] }, /Take the 3 photos/);
  await bad({ photos: Array(7).fill(PHOTO) }, /could not be read or is too big/);
  assert.deepEqual([db._dump('fleet_logs').length, stored(db).length], [0, 0]);
  await save(db, 'd1', { kind: 'accident', report: uuid(1), ...ACCIDENT, time: '8:30', photos: [PHOTO, PHOTO, PHOTO, PHOTO] });
  const [r] = db._dump('fleet_logs');
  assert.deepEqual([r.kind, r.note, r.photos, r.driver, r.plate], ['accident', 'Gari liligongwa nyuma', 4, 'DEREVA MFANO', 'T123ABC']);
  assert.deepEqual(r.details, { date: DAY, time: '08:30', location: 'Kariakoo, barabara ya mfano', activity: 'Kurudi ofisini', type: 'Kugongana', cause: 'Breki za ghafla', damage: 'Taa ya nyuma',
    witnesses: 'Abiria mmoja', medical: false, police: true });
  assert.equal(stored(db).length, 4);
  // what the office adds later is never shown to the phone
  Object.assign(r.details, { action: 'onyo', paidBy: 'Ofisi', actionBy: 'ADMIN ONE' });
  r.repair_cost = 90000;
  const m = await mine(db, 'd1');
  assert.deepEqual(m.sent[0].details, { time: '08:30', location: 'Kariakoo, barabara ya mfano' });
  assert.ok(!/onyo|Ofisi|90000|ADMIN ONE/.test(JSON.stringify(m)), JSON.stringify(m));
});

test('the equipment check: once a day, no photos, each item its own tick', async () => {
  const db = unique(await book());
  await save(db, 'd1', { kind: 'equipment', report: uuid(1), spareTyre: true, wheelSpanner: false, triangle: true, fireExtinguisher: true, note: 'spana haipo', photos: THREE });
  const [r] = db._dump('fleet_logs');
  assert.deepEqual([r.kind, r.note, r.details, r.photos], ['equipment', 'spana haipo', { spareTyre: true, wheelSpanner: false, triangle: true, fireExtinguisher: true }, 0]);
  assert.equal(stored(db).length, 0, 'whatever is sent, the check stores no photo');
  await refused(save(db, 'd1', { kind: 'equipment', report: uuid(2) }), /already been sent today/);
  assert.equal((await save(db, 'd1', { kind: 'equipment', report: uuid(3) }, NOW + 86400000)).already, false);
});

test('a licence: number, expiry and status; the same one is refused within a day, however it is spaced', async () => {
  const db = await book();
  const bad = async (p, words) => refused(save(db, 'd1', { kind: 'licence', report: uuid(1), ...LICENCE, ...p }), words);
  await bad({ number: ' ' }, /licence number/);
  await bad({ expiry: '05/06/2027' }, /date the licence expires/);
  await bad({ expiry: '1999-12-31' }, /date the licence expires/);
  await bad({ status: 'fine' }, /licence status/);
  await save(db, 'd1', { kind: 'licence', report: uuid(1), ...LICENCE, photos: THREE });
  assert.equal(stored(db).length, 0, 'a licence carries no photo');
  await refused(save(db, 'd1', { kind: 'licence', report: uuid(2), ...LICENCE, number: 'tz1234abc' }), /already been recorded/);
  assert.deepEqual(await save(db, 'd1', { kind: 'licence', report: uuid(1), ...LICENCE }), { ok: true, kind: 'licence', already: true });
  // a changed status is a new record, and after a day the same one may be filed again
  await save(db, 'd1', { kind: 'licence', report: uuid(3), ...LICENCE, status: 'expiring' });
  assert.equal((await save(db, 'd1', { kind: 'licence', report: uuid(4), ...LICENCE }, NOW + 2 * 86400000)).already, false);
});

test('before db/RUN-ME-135: the five reports as before, the other four refused by the file\'s name, and nothing stored', async () => {
  const gone = { missingColumns: { fleet_logs: ['details', 'status', 'repair_cost', 'closed_by', 'closed_at'] } };
  const db = await book({}, gone);
  const d = await mine(db, 'd1');
  assert.deepEqual([d.ok, d.more, d.licence, d.car.plate], [true, undefined, undefined, 'T123ABC']);
  for (const p of [{ kind: 'tyre', side: 'FL', cost: 5 }, { kind: 'accident', ...ACCIDENT }, { kind: 'equipment' }, { kind: 'licence', ...LICENCE }])
    await refused(save(db, 'd1', { report: uuid(1), ...p }), /RUN-ME-135/);
  assert.deepEqual([db._dump('fleet_logs').length, stored(db).length], [0, 0]);
  await save(db, 'd1', { kind: 'morning', report: uuid(2), odometer: 45100 });
  await save(db, 'd1', { kind: 'fault', report: uuid(3), faults: [{ type: 'Lights', description: 'taa' }] });
  assert.equal(db._dump('fleet_logs').length, 2);
  assert.deepEqual((await mine(db, 'd1')).sent.map(s => s.kind), ['morning', 'fault']);
});

test('under the company name on the cars screen of the phone: Fleet Maintenance (handbook Part 303)', () => {
  const mod = fs.readFileSync(new URL('../public/mod/fleetdriver.js', import.meta.url), 'utf8');
  assert.equal((mod.match(/<div class="fdbrand">HOPE MICROCREDIT<small>Fleet Maintenance<\/small><\/div>/g) || []).length, 1);
  assert.ok(!/<small>Magari \/ Cars<\/small>/.test(mod));
});

test('the phone page\'s words for the tyres, the equipment and the licence are the server\'s', async () => {
  const mod = fs.readFileSync(new URL('../public/mod/fleetdriver.js', import.meta.url), 'utf8');
  const { TYRE_SIDES, EQUIPMENT_ITEMS, LICENCE_STATUS, MORE_KINDS } = await import('../api/_lib/fleet.js');
  const object = name => Function('return ' + new RegExp('var ' + name + ' = (\\{[^\\n]*?\\});').exec(mod)[1])();
  assert.deepEqual(object('TYRES_'), { ...TYRE_SIDES });
  assert.deepEqual(object('ITEMS_'), { ...EQUIPMENT_ITEMS });
  assert.deepEqual(object('LICENCE_'), { ...LICENCE_STATUS });
  for (const k of MORE_KINDS) assert.match(mod, new RegExp('\\b' + k + ':\\s+\\{'), 'the screen knows the kind ' + k);
});
