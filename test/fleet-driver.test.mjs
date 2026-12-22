/* WHO DRIVES FOR A TEAM, CHOSEN ON THE HR STAFF SCREEN (item 9 of the 12 Dec tasking; handbook Part 277). The owner, 12 Dec 2026:

     "GMO assigns a driver per team (HR tab)"

   Held here, through the real door (portalApi) over a made-up book of made-up people, cars and codes:
     - THE LIST marks which cards may be made a driver (the server's word), gives the teams of the viewer's zones and their cars, and says when db/RUN-ME-132 has not been run;
     - CHOOSING writes the mark on one card, takes it off the team's earlier driver, keeps the team's car by its plate and sets the earlier one aside;
     - EVERY OTHER ASK IS REFUSED AND WRITES NOTHING, in the same words for a card that is not there and a card of another zone;
     - BEFORE THE FILE IS RUN every ask is told which file, and nothing is written;
     - the door: the tab, the view-only wall, the audit list. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakeDb } from './fake-db.mjs';
import { plateKey, FLEET_FILE } from '../api/_lib/fleet.js';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi, PORTAL_FUNCTIONS } = await import('../api/_lib/portal-core.js');
const { AUDITED } = await import('../api/_lib/audit.js');

const NOW = Date.parse('2026-12-22T09:00:00Z');
const team = (name, zone, gmo) => ({ team: name, zone, team_code: 'TC-' + name + '-55', gmo, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null });
const TEAMS = () => [team('KONGOWE', 'DAR EAST', 'GRACE GMO'), team('MBEZI', 'DAR EAST', 'GRACE GMO'), team('TEGETA', 'DAR WEST', 'WANDA GMO')];
const person = (id, name, role, zone, status = 'Active', more = {}) => ({ id, name, role, zone, status, driver_of: null, updated_by: null, updated_at: null, ...more });
const REGISTRY = () => [
  person('S1', 'ASHA ALI', 'Field Officer - KONGOWE', 'DAR EAST'),
  person('S2', 'BENSON KITALE', 'FO - MBEZI', 'DAR EAST'),
  person('S3', 'CHRISTINA MOSHI', 'Field Officer - TEGETA', 'DAR WEST'),            // another zone
  person('S4', 'DORA KIMARO', 'Credit Analyst', 'DAR EAST'),                        // not a Field Officer
  person('S5', 'ELIZA NDOSI', 'Field Officer - KONGOWE', 'DAR EAST', 'Inactive'),
  person('S6', 'FRED NOTEAM', 'Field Officer', 'DAR EAST'),                        // no team on the card
  person('S7', 'GINA DRIVER', 'Driver - KONGOWE', 'DAR EAST'),
];
const GMO = { code: 'ZQ-GMO-7710', name: 'GRACE GMO', role: 'GMO', teams: ['KONGOWE', 'MBEZI'], tabs: ['advstaff'] };
const HR = { code: 'ZQ-HR-7720', name: 'AN HR CLERK', role: 'MANAGEMENT', teams: null, tabs: ['advstaff'] };
const MANAGER = { code: 'ZQ-MGR-7730', name: 'A MANAGER', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advstaff'] };
const VIEW = { code: 'ZQ-VW-7740', name: 'THE VIEWER', role: 'GMO', teams: ['KONGOWE'], tabs: ['advstaff'], readOnly: true };
const NOTAB = { ...GMO, tabs: ['dashboard'] };
const mk = (opts = {}) => fakeDb({ teams: TEAMS(), staff_registry: REGISTRY(), fleet_vehicles: [], roles: [], settings: [], audit_log: [], access_codes: [], ...(opts.tables || {}) }, opts);
const list = (db, user = GMO) => portalApi(db, user, 'advStaff', {}, NOW);
const set = (db, user, args) => portalApi(db, user, 'advDriverSet', args, NOW);
const card = (db, id) => db._dump('staff_registry').find(r => r.id === id);
const cars = db => db._dump('fleet_vehicles').map(v => [v.plate, v.team, v.active]);
const writes = db => JSON.stringify([db._dump('staff_registry'), db._dump('fleet_vehicles')]);

test('a plate is one key: capitals and digits only, four to twelve, with a letter and a digit', () => {
  assert.equal(plateKey('t 123 abc'), 'T123ABC');
  assert.equal(plateKey(' T-123-ABC '), 'T123ABC');
  assert.equal(plateKey('MC 456 DEF'), 'MC456DEF');
  for (const bad of ['', null, 'ABC', '1234567', 'ABCDEF', 'T12', 'T123456789ABC', '<b>']) assert.equal(plateKey(bad), null, String(bad));
});

test('THE LIST: the cards that may be made a driver, the teams of the viewer\'s zones and their cars, and nothing of it for a view-only code', async () => {
  const db = mk({ tables: { fleet_vehicles: [{ plate: 'T100AAA', team: 'KONGOWE', active: true }, { plate: 'T200BBB', team: 'KONGOWE', active: false }, { plate: 'T300CCC', team: 'TEGETA', active: true }] } });
  const d = await list(db);
  assert.equal(d.driversReady, true);
  assert.deepEqual(d.driverTeams, ['KONGOWE', 'MBEZI']);
  assert.deepEqual(d.cars, { KONGOWE: 'T100AAA' }, 'the car in use of a team she holds: not the one set aside, not another zone\'s');
  assert.deepEqual(d.rows.filter(r => r.canDrive).map(r => r.id).sort(), ['S1', 'S2', 'S6', 'S7'], 'Active Field Officers and drivers of her zones');
  assert.equal(d.rows.find(r => r.id === 'S1').roleTeam, 'KONGOWE');
  assert.equal(d.rows.find(r => r.id === 'S6').roleTeam, null);
  const hr = await list(db, HR);
  assert.deepEqual(hr.rows.filter(r => r.canDrive).map(r => r.id).sort(), ['S1', 'S2', 'S3', 'S6', 'S7'], 'whoever changes the register may choose too');
  const v = await list(db, VIEW);
  assert.ok(!v.rows.some(r => r.canDrive), 'a view-only code is handed no button');
  assert.deepEqual([v.driverTeams, v.cars], [[], {}]);
  const m = await list(db, MANAGER);
  assert.ok(!m.rows.some(r => r.canDrive), 'a manager whose tab is ticked reads the list and chooses nobody');
});

test('CHOOSING writes the mark on one card and keeps the car; a new driver takes the mark off the old one, and the old car is set aside, not deleted', async () => {
  const db = mk();
  const a = await set(db, GMO, { id: 'S1', team: 'KONGOWE', plate: 't 123 abc' });
  assert.deepEqual([a.on, a.team, a.plate, a.replaced, a.movedFrom, a.leftTeam], [true, 'KONGOWE', 'T123ABC', [], null, null]);
  assert.equal(card(db, 'S1').driver_of, 'KONGOWE');
  assert.equal(card(db, 'S1').updated_by, 'GRACE GMO');
  assert.deepEqual(cars(db), [['T123ABC', 'KONGOWE', true]]);
  const b = await set(db, GMO, { id: 'S2', team: 'KONGOWE', plate: 'T 999 XYZ' });
  assert.deepEqual(b.replaced, ['ASHA ALI']);
  assert.equal(card(db, 'S1').driver_of, null);
  assert.equal(card(db, 'S2').driver_of, 'KONGOWE');
  assert.deepEqual(cars(db), [['T123ABC', 'KONGOWE', false], ['T999XYZ', 'KONGOWE', true]], 'one car in use for the team');
  const c = await set(db, GMO, { id: 'S2', team: 'MBEZI', plate: 'T999XYZ' });
  assert.deepEqual([c.leftTeam, c.movedFrom], ['KONGOWE', 'KONGOWE'], 'the answer says the team left behind and the car taken with them');
  assert.deepEqual(cars(db), [['T123ABC', 'KONGOWE', false], ['T999XYZ', 'MBEZI', true]]);
});

test('the team is the one on the card when none is chosen; a driver may be taken off again', async () => {
  const db = mk();
  const a = await set(db, GMO, { id: 'S7', plate: 'T555DDD' });
  assert.equal(a.team, 'KONGOWE');
  const off = await set(db, GMO, { id: 'S7', on: false });
  assert.deepEqual([off.on, card(db, 'S7').driver_of], [false, null]);
  assert.deepEqual(cars(db), [['T555DDD', 'KONGOWE', true]], 'the car stays the team\'s');
});

test('EVERY OTHER ASK IS REFUSED AND WRITES NOTHING', async () => {
  const cases = [
    [GMO, { id: 'S6', plate: 'T123ABC' }, /Chagua timu/, 'no team on the card and none chosen'],
    [GMO, { id: 'S1', team: 'TEGETA', plate: 'T123ABC' }, /do not have access|Timu hiyo/, 'a team outside her zones'],
    [GMO, { id: 'S1', team: 'NOWHERE', plate: 'T123ABC' }, /haipo/, 'a team Teams & Staff does not hold'],
    [GMO, { id: 'S1', team: 'KONGOWE', plate: 'abc' }, /namba ya gari/, 'not a plate'],
    [GMO, { id: 'S4', team: 'KONGOWE', plate: 'T123ABC' }, /Field Officer/, 'not a Field Officer'],
    [GMO, { id: 'S5', team: 'KONGOWE', plate: 'T123ABC' }, /Field Officer/, 'Inactive'],
    [GMO, { id: 'S3', team: 'KONGOWE', plate: 'T123ABC' }, /si staff wa zone zako/, 'another zone\'s card'],
    [GMO, { id: 'NOBODY', team: 'KONGOWE', plate: 'T123ABC' }, /si staff wa zone zako/, 'a card that is not there, in the same words'],
    [MANAGER, { id: 'S1', team: 'KONGOWE', plate: 'T123ABC' }, /kusoma tu|read-only/i, 'a role that may not choose'],
    [VIEW, { id: 'S1', team: 'KONGOWE', plate: 'T123ABC' }, /view|angalia|read-only/i, 'a view-only code'],
    [NOTAB, { id: 'S1', team: 'KONGOWE', plate: 'T123ABC' }, /./, 'without the screen'],
  ];
  for (const [user, args, words, why] of cases) {
    const db = mk({ tables: { fleet_vehicles: [{ plate: 'T777TEG', team: 'TEGETA', active: true }] } });
    const before = writes(db);
    await assert.rejects(() => set(db, user, args), words, why);
    assert.equal(writes(db), before, why + ': nothing written');
  }
  const db = mk({ tables: { fleet_vehicles: [{ plate: 'T777TEG', team: 'TEGETA', active: true }] } });
  const before = writes(db);
  await assert.rejects(() => set(db, GMO, { id: 'S1', team: 'KONGOWE', plate: 'T777TEG' }), /timu nyingine isiyo yako/, 'another zone\'s car is not taken');
  assert.equal(writes(db), before);
});

test('BEFORE db/RUN-ME-132 IS RUN every ask names the file and nothing is written, and the list says so', async () => {
  const REG = () => REGISTRY().map(({ driver_of, ...r }) => r);
  for (const opts of [{ missingColumns: { staff_registry: ['driver_of'] } }, { missingTables: ['fleet_vehicles'] }]) {
    const db = mk({ ...opts, tables: opts.missingColumns ? { staff_registry: REG() } : {} });
    await assert.rejects(() => set(db, GMO, { id: 'S1', team: 'KONGOWE', plate: 'T123ABC' }), new RegExp(FLEET_FILE.replace(/[.]/g, '\\.')));
    assert.ok(!db._dump('staff_registry').some(r => r.driver_of), 'no mark is written');
  }
  const d = await list(mk({ tables: { staff_registry: REG() }, missingColumns: { staff_registry: ['driver_of'] } }));
  assert.equal(d.driversReady, false);
  assert.deepEqual(d.cars, {}, 'and no car is read');
});

test('WHAT IT COSTS THE STAFF SCREEN: one narrow read more, the cars, and only when a driver can be chosen', async () => {
  const trips = async (user, tables) => {
    const db = mk({ tables });
    const seen = [], from = db.from;
    db.from = n => { seen.push(n); return from(n); };
    await list(db, user);
    return seen.filter(n => n === 'fleet_vehicles').length;
  };
  assert.equal(await trips(GMO), 1, 'a GMO with Field Officers on the list');
  assert.equal(await trips(HR), 1, 'HR too');
  assert.equal(await trips(MANAGER), 0, 'a reader never');
  assert.equal(await trips(VIEW), 0, 'a view-only code never');
  assert.equal(await trips(GMO, { staff_registry: [person('S4', 'DORA KIMARO', 'Credit Analyst', 'DAR EAST')] }), 0, 'nobody on the list can drive: no read');
  assert.equal(await trips(HR, { staff_registry: REGISTRY().map(({ driver_of, ...r }) => r) }), 0, 'and none before the file is run');
});

test('TWO CHOICES AT ONCE: the database refuses the second and the person is told in words, not in its own', async () => {
  const db = mk();
  const from = db.from;
  db.from = n => {
    const q = from(n);
    if (n !== 'staff_registry') return q;
    const update = q.update.bind(q);
    q.update = patch => (patch.driver_of ? { eq: async () => ({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "staff_registry_one_driver_per_team"' } }) } : update(patch));
    return q;
  };
  await assert.rejects(set(db, GMO, { id: 'S1', team: 'KONGOWE', plate: 'T123ABC' }), /Somebody else chose that team/);
});

test('THE DOOR: registered under the screen\'s tab and named in the audit list, and the choice is on the audit record', async () => {
  assert.ok(PORTAL_FUNCTIONS.includes ? PORTAL_FUNCTIONS.includes('advDriverSet') : PORTAL_FUNCTIONS.advDriverSet, 'registered');
  assert.ok(AUDITED.has ? AUDITED.has('advDriverSet') : AUDITED.includes('advDriverSet'), 'in the audit list, so a view-only code is stopped at the wall');
  const db = mk();
  await set(db, GMO, { id: 'S1', key: 'S1', what: 'driver', team: 'KONGOWE', plate: 'T123ABC' });
  const rec = db._dump('audit_log').find(r => JSON.stringify(r).includes('advDriverSet'));
  assert.ok(rec, 'the choice is recorded');
  assert.ok(/team=KONGOWE/.test(JSON.stringify(rec)) && /key=S1/.test(JSON.stringify(rec)) && /what=driver/.test(JSON.stringify(rec)), 'it says who was made the driver of which team: ' + JSON.stringify(rec));
  const src = fs.readFileSync(new URL('../public/mod/advance.js', import.meta.url), 'utf8');
  assert.equal((src.match(/srv\('advDriverSet'/g) || []).length, 2, 'the page asks it from two buttons alone: choose and remove');
  assert.equal((src.match(/srv\('advDriverSet', \{ id: x\.id, key: x\.id, what: /g) || []).length, 2, 'and both name the person for the record');
});
