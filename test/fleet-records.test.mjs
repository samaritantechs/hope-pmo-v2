/* THE REST OF THE CAR RECORDS ON THE COMPUTER (handbook Part 285; db/RUN-ME-135): fault repairs and fuel cards.

     "But as admin I should see that gateway too.. or we should have it at role access so that I allow those who aren't drivers who can have it. For supervisory purposes"
                                                                                                                                  -- the owner, 22 Dec 2026

   Through the real portal door against the fake PostgREST. What is held:
     - before db/RUN-ME-135 the cars read as before, and faults, cards and every save say which file to run;
     - the faults not resolved, whenever reported, longest waiting first, the person's own teams;
     - only the admin changes a fault or a card (a view-only code never), both are on the audit record without any figure;
     - a repair cost counts once the fault is resolved; a card's left is its balance less the fuel bought since it was set; a card number is whole for the admin only. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');
const { AUDITED } = await import('../api/_lib/audit.js');
const { carsMissing_, faultStatusOf, FAULT_STATUS } = await import('../api/_lib/fleet.js');

const NOW = Date.UTC(2026, 11, 22, 6, 0, 0);                 // Tuesday 22 Dec 2026, 09:00 in East Africa
const DAY = '2026-12-22', DAY_BEFORE = '2026-12-21';
const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const log = (n, over) => ({ id: uuid(100 + n), report: uuid(n), kind: 'fault', day: DAY, at: DAY + 'T05:00:00Z', staff_id: 'ST001/2026', driver: 'DEREVA MFANO', plate: 'T123ABC', team: 'Kongowe',
  photos: 3, odometer: null, litres: null, cost: null, oil_ok: null, water_ok: null, tyres_ok: null, note: null, status: 'pending', repair_cost: null, closed_by: null, closed_at: null, ...over });
const tables = () => ({
  teams: [{ team: 'Kongowe', zone: 'DAR CENTER', gmo: 'MSIMAMIZI MFANO' }, { team: 'TimuB', zone: '', gmo: 'MSIMAMIZI MFANO' }, { team: 'TimuC', zone: 'PWANI', gmo: 'MSIMAMIZI PILI' }],
  staff_registry: [{ id: 'ST001/2026', name: 'DEREVA MFANO', status: 'Active', role: 'Field Officer - Kongowe', driver_of: 'Kongowe' }],
  fleet_vehicles: [{ plate: 'T123ABC', team: 'Kongowe', active: true, odometer: 45100 }, { plate: 'T555BBB', team: 'TimuB', active: true, odometer: 70000 }],
  fleet_logs: [
    log(1, { note: 'Tyres - tairi la mbele', day: '2026-11-30', at: '2026-11-30T08:00:00Z' }),
    log(2, { note: 'Brakes - zinalia', status: 'garage', repair_cost: 80000, day: DAY_BEFORE, at: DAY_BEFORE + 'T08:00:00Z' }),
    log(3, { note: 'Lights - taa', status: 'fixed', repair_cost: 15000, closed_by: 'ADMIN ONE', closed_at: DAY_BEFORE + 'T10:00:00Z', day: DAY_BEFORE, at: DAY_BEFORE + 'T07:00:00Z' }),
    log(4, { note: 'Engine - moshi', plate: 'T555BBB', team: 'TimuB' }),
    log(5, { kind: 'fuel', litres: 30, cost: 90000, at: DAY + 'T04:00:00Z' }),                       // after the card was set
    log(6, { kind: 'fuel', litres: 20, cost: 60000, at: DAY_BEFORE + 'T04:00:00Z', day: DAY_BEFORE }),   // before it
    log(7, { kind: 'fuel', litres: 5, cost: 16000, plate: 'T555BBB', team: 'TimuB', at: DAY + 'T04:00:00Z' }),
    log(8, { kind: 'wash', cost: 5000 }),
  ],
  fleet_fuel_cards: [{ team: 'Kongowe', card_number: '7001 2233 4455', balance: 500000, balance_at: DAY_BEFORE + 'T12:00:00Z', updated_by: 'ADMIN ONE' }],
  access_codes: [], roles: [], settings: [], audit_log: [],
});
/* db/RUN-ME-135's function, stood in by the plain count the database check proves it equals (tools/db-checks/car-records.mjs). */
const rpc = { fleet_card_spend: (store, a) => (store.fleet_fuel_cards ? store.fleet_fuel_cards.rows : []).filter(c => !a.p_teams || a.p_teams.includes(c.team)).map(c => {
  const mine = (store.fleet_logs ? store.fleet_logs.rows : []).filter(l => l.kind === 'fuel' && l.team === c.team && String(l.at) > String(c.balance_at));
  return { team: c.team, fills: mine.length, spent: mine.reduce((s, l) => s + Number(l.cost || 0), 0) };
}) };
const book = (over = {}) => fakeDb({ ...tables(), ...over }, { rpc });
const before135 = () => fakeDb((() => { const t = tables(); delete t.fleet_fuel_cards; t.fleet_logs = t.fleet_logs.map(({ status, repair_cost, closed_by, closed_at, ...l }) => l); return t; })(),
  { missingColumns: { fleet_logs: ['details', 'status', 'repair_cost', 'closed_by', 'closed_at'] }, missingTables: ['fleet_fuel_cards'] });

const ADMIN = { code: 'ADM', name: 'ADMIN ONE', role: 'ADMIN', teams: null, tabs: ['settings'] };
const SUPER = { code: 'SUP', name: 'MSIMAMIZI MFANO', role: 'GMO', teams: ['KONGOWE'], tabs: ['fleet'] };
const NONE = { code: 'NON', name: 'MTU MFANO', role: 'GMO', teams: [], tabs: ['fleet'] };
const WITHOUT = { code: 'WO', name: 'MKUU MFANO', role: 'OPM', teams: ['TimuB'], tabs: ['calls'] };
const VIEW = { code: 'VW', name: 'MTAZAMAJI MFANO', role: 'AUDITOR', teams: null, tabs: ['settings', 'audit'], readOnly: true };
const ask = (db, user, fn, args = {}) => portalApi(db, user, fn, args, NOW);
const audits = db => db._dump('audit_log');

test('before db/RUN-ME-135: the cars read as before and the file is named; faults, cards and every save say which file to run', async () => {
  const d = await ask(before135(), ADMIN, 'fleetBoard');
  assert.equal(d.ready, true);
  assert.equal(d.repairs, false);
  assert.match(d.repairNote, /RUN-ME-135/);
  assert.equal(d.rows.filter(r => r.kind === 'fault').length, 3);
  assert.ok(d.rows.every(r => !('status' in r) && !('id' in r)), 'no repair field before the file');
  assert.ok(d.cars.every(c => !('open' in c) && !('repairCost' in c)));
  for (const fn of ['fleetFaultsOpen', 'fleetCards']) {
    const r = await ask(before135(), ADMIN, fn);
    assert.deepEqual([r.ready, r.rows], [false, []], fn);
    assert.match(r.note, /RUN-ME-135/, fn);
  }
  await assert.rejects(ask(before135(), ADMIN, 'fleetFaultSet', { id: uuid(101), status: 'fixed' }), /RUN-ME-135/);
  await assert.rejects(ask(before135(), ADMIN, 'fleetCardSave', { team: 'Kongowe', mode: 'add', amount: 1000 }), /RUN-ME-135/);
  // the function alone missing (the table made by hand, say) is the same file
  assert.equal((await ask(fakeDb(tables()), ADMIN, 'fleetCards')).ready, false);
  assert.ok(carsMissing_({ message: 'Could not find the function public.fleet_card_spend(p_teams) in the schema cache' }));
});

test('the faults not resolved: any date, longest waiting first, days counted, a resolved one gone, the person\'s own teams only', async () => {
  const d = await ask(book(), ADMIN, 'fleetFaultsOpen');
  assert.deepEqual(d.rows.map(r => [r.id, r.status, r.days]), [[uuid(101), 'pending', 22], [uuid(102), 'garage', 1], [uuid(104), 'pending', 0]]);
  assert.deepEqual([d.rows[0].fault, d.rows[0].note, d.rows[0].plate, d.rows[0].zone, d.rows[1].repairCost], ['Matairi / Tyres', 'tairi la mbele', 'T123ABC', 'DAR CENTER', 80000]);
  assert.equal(d.admin, true);
  const s = await ask(book(), SUPER, 'fleetFaultsOpen');
  assert.deepEqual(s.rows.map(r => r.id), [uuid(101), uuid(102)]);
  assert.equal(s.admin, false);
  assert.deepEqual([(await ask(book(), NONE, 'fleetFaultsOpen')).noTeam, (await ask(book(), NONE, 'fleetCards')).noTeam], [true, true]);
  await assert.rejects(ask(book(), WITHOUT, 'fleetFaultsOpen'), e => e.status === 403);
  await assert.rejects(ask(book(), WITHOUT, 'fleetCards'), e => e.status === 403);
  assert.equal((await ask(book(), VIEW, 'fleetFaultsOpen')).admin, false, 'a view-only code looks, and is offered no change');
});

test('the admin marks a fault at the garage with its quote, then resolved: closed under their name, and only then does the money count', async () => {
  const db = book();
  const g = await ask(db, ADMIN, 'fleetFaultSet', { id: uuid(101), status: 'garage', cost: '120,000', key: 'T123ABC', what: 'garage', team: 'Kongowe' });
  assert.deepEqual([g.status, g.repairCost, g.closedBy, g.closedAt], ['garage', 120000, '', null]);
  let b = await ask(db, ADMIN, 'fleetBoard');
  assert.deepEqual([b.repairs, b.totals.open, b.totals.repairCost, b.admin], [true, 2, 15000, true], 'yesterday and today: the resolved Lights cost, not the quote; Nov fault is outside the days');
  const f = await ask(db, ADMIN, 'fleetFaultSet', { id: uuid(102), status: 'fixed', cost: 85000, key: 'T123ABC', what: 'fixed', team: 'Kongowe' });
  assert.deepEqual([f.status, f.repairCost, f.closedBy, f.closedAt], ['fixed', 85000, 'ADMIN ONE', new Date(NOW).toISOString()]);
  b = await ask(db, ADMIN, 'fleetBoard');
  assert.deepEqual([b.totals.open, b.totals.repairCost], [1, 100000]);
  assert.deepEqual([b.cars[0].open, b.cars[0].repairCost], [0, 100000]);
  const row = b.rows.find(r => r.id === uuid(102));
  assert.deepEqual([row.status, row.repairCost, row.closedBy], ['fixed', 85000, 'ADMIN ONE']);
  // reopened: no closer any more
  const back = await ask(db, ADMIN, 'fleetFaultSet', { id: uuid(102), status: 'pending', cost: '', key: 'T123ABC', what: 'pending', team: 'Kongowe' });
  assert.deepEqual([back.status, back.repairCost, back.closedBy, back.closedAt], ['pending', null, '', null]);
  const log1 = audits(db).filter(a => a.action === 'fleetFaultSet');
  assert.equal(log1.length, 3);
  assert.deepEqual([log1[0].actor_name, log1[0].ok, log1[0].team, log1[0].subject], ['ADMIN ONE', true, 'Kongowe', 'team=Kongowe key=T123ABC what=garage']);
  assert.doesNotMatch(JSON.stringify(log1), /120000|85000|120,000/, 'never a figure');
});

test('a fault only the admin changes: a supervisor, a view-only code, a bad status or amount and another kind of report are all refused', async () => {
  const db = book(), snap = () => JSON.stringify(db._dump('fleet_logs'));
  const was = snap();
  await assert.rejects(ask(db, SUPER, 'fleetFaultSet', { id: uuid(101), status: 'fixed' }), e => e.status === 403 && /kwa admin/.test(e.message));
  await assert.rejects(ask(db, VIEW, 'fleetFaultSet', { id: uuid(101), status: 'fixed' }), e => e.status === 403 && /view-only/.test(e.message));
  await assert.rejects(ask(db, ADMIN, 'fleetFaultSet', { id: uuid(101), status: 'done' }), /Choose the fault/);
  await assert.rejects(ask(db, ADMIN, 'fleetFaultSet', { id: 'x', status: 'fixed' }), /Choose the fault/);
  await assert.rejects(ask(db, ADMIN, 'fleetFaultSet', { id: uuid(101), status: 'fixed', cost: -1 }), /valid amount/);
  await assert.rejects(ask(db, ADMIN, 'fleetFaultSet', { id: uuid(101), status: 'fixed', cost: 'mbili' }), /valid amount/);
  await assert.rejects(ask(db, ADMIN, 'fleetFaultSet', { id: uuid(105), status: 'fixed' }), /could not be found/);      // a fuel report
  await assert.rejects(ask(db, ADMIN, 'fleetFaultSet', { id: uuid(999), status: 'fixed' }), /could not be found/);
  assert.equal(snap(), was, 'nothing changed');
});

test('each team with a car or a card: the fuel bought since the card was set, what is left, and the number whole for the admin only', async () => {
  const d = await ask(book(), ADMIN, 'fleetCards');
  assert.equal(d.ready, true);
  assert.deepEqual(d.rows.map(r => [r.team, r.card, r.number, r.balance, r.fills, r.spent, r.left, r.plates]), [
    ['Kongowe', true, '7001 2233 4455', 500000, 1, 90000, 410000, 'T123ABC'],
    ['TimuB', false, '', null, null, null, null, 'T555BBB'],
  ]);
  assert.deepEqual([d.rows[0].zone, d.rows[0].setAt, d.rows[0].by], ['DAR CENTER', DAY_BEFORE + 'T12:00:00Z', 'ADMIN ONE']);
  const s = await ask(book(), SUPER, 'fleetCards');
  assert.deepEqual(s.rows.map(r => [r.team, r.number]), [['Kongowe', '•••• 4455']]);
  assert.equal((await ask(book(), VIEW, 'fleetCards')).rows[0].number, '•••• 4455', 'a view-only code is not handed a card number');
  assert.doesNotMatch(JSON.stringify(s), /7001/);
});

test('the admin tops a card up, sets it, or renumbers it; the record says which and never the figure or the number', async () => {
  const db = book();
  const add = await ask(db, ADMIN, 'fleetCardSave', { team: 'Kongowe', mode: 'add', amount: '100,000', what: 'add' });
  assert.deepEqual([add.left, add.setAt], [510000, new Date(NOW).toISOString()], 'what was left, 410,000, and 100,000 more');
  let c = (await ask(db, ADMIN, 'fleetCards')).rows[0];
  assert.deepEqual([c.balance, c.fills, c.spent, c.left, c.number], [510000, 0, 0, 510000, '7001 2233 4455']);
  const set = await ask(db, ADMIN, 'fleetCardSave', { team: 'Kongowe', mode: 'set', amount: 0, what: 'set' });
  assert.equal(set.left, 0);
  const num = await ask(db, ADMIN, 'fleetCardSave', { team: 'Kongowe', mode: 'number', number: '9999 0000', what: 'number' });
  assert.equal(num.left, 0);
  c = (await ask(db, ADMIN, 'fleetCards')).rows[0];
  assert.deepEqual([c.number, c.balance, c.setAt], ['9999 0000', 0, new Date(NOW).toISOString()]);
  // a team with a car and no card: its first top-up makes the card
  const first = await ask(db, ADMIN, 'fleetCardSave', { team: 'TimuB', mode: 'add', amount: 50000, number: '1234 5678', what: 'add' });
  assert.equal(first.left, 50000);
  c = (await ask(db, ADMIN, 'fleetCards')).rows.find(r => r.team === 'TimuB');
  assert.deepEqual([c.card, c.number, c.left], [true, '1234 5678', 50000]);
  const rows = audits(db).filter(a => a.action === 'fleetCardSave');
  assert.deepEqual(rows.map(a => a.subject), ['team=Kongowe what=add', 'team=Kongowe what=set', 'team=Kongowe what=number', 'team=TimuB what=add']);
  assert.doesNotMatch(JSON.stringify(rows), /100000|100,000|9999|1234|50000/);
});

test('a card save only by the admin, only for a team that has a car or a card, and with the amount its way needs', async () => {
  const db = book(), was = () => JSON.stringify(db._dump('fleet_fuel_cards'));
  const before = was();
  await assert.rejects(ask(db, SUPER, 'fleetCardSave', { team: 'Kongowe', mode: 'add', amount: 1 }), e => e.status === 403);
  await assert.rejects(ask(db, VIEW, 'fleetCardSave', { team: 'Kongowe', mode: 'add', amount: 1 }), /view-only/);
  await assert.rejects(ask(db, ADMIN, 'fleetCardSave', { team: 'TimuC', mode: 'add', amount: 1000 }), /has no car/);
  await assert.rejects(ask(db, ADMIN, 'fleetCardSave', { team: 'Kongowe', mode: 'add', amount: 0 }), /amount to add/);
  await assert.rejects(ask(db, ADMIN, 'fleetCardSave', { team: 'Kongowe', mode: 'set', amount: '' }), /card's balance/);
  await assert.rejects(ask(db, ADMIN, 'fleetCardSave', { team: 'Kongowe', mode: 'number', number: ' ' }), /card number/);
  await assert.rejects(ask(db, ADMIN, 'fleetCardSave', { team: 'Kongowe', mode: 'spend', amount: 1 }), /has no car/);
  await assert.rejects(ask(db, ADMIN, 'fleetCardSave', { team: 'Kongowe', mode: 'set', amount: 2e9 }), /valid amount/);
  assert.equal(was(), before);
});

test('an admin held to some teams changes only theirs, and a person with the tick is shown only their own teams\' cards', async () => {
  const two = { fleet_fuel_cards: [...tables().fleet_fuel_cards, { team: 'TimuB', card_number: '8888 0000 1111', balance: 200000, balance_at: DAY_BEFORE + 'T00:00:00Z', updated_by: 'ADMIN ONE' }] };
  const held = { code: 'AD2', name: 'ADMIN MBILI', role: 'ADMIN', teams: ['TIMUB'], tabs: ['settings'] };
  const db = book(two);
  await assert.rejects(ask(db, held, 'fleetFaultSet', { id: uuid(101), status: 'fixed' }), /could not be found/);
  await assert.rejects(ask(db, held, 'fleetCardSave', { team: 'Kongowe', mode: 'add', amount: 1000 }), /has no car/);
  assert.equal((await ask(db, held, 'fleetFaultSet', { id: uuid(104), status: 'garage' })).status, 'garage');
  assert.equal((await ask(db, held, 'fleetCardSave', { team: 'TimuB', mode: 'add', amount: 1000 })).left, 185000);
  assert.deepEqual((await ask(db, held, 'fleetCards')).rows.map(r => r.team), ['TimuB']);
  assert.deepEqual((await ask(book(two), SUPER, 'fleetCards')).rows.map(r => r.team), ['Kongowe']);
});

test('both changes are on the view-only wall, the words of a status are the old app\'s three, and the page asks both looks as reads', () => {
  assert.ok(AUDITED.has('fleetFaultSet') && AUDITED.has('fleetCardSave'));
  assert.deepEqual(Object.keys(FAULT_STATUS), ['pending', 'garage', 'fixed']);
  assert.deepEqual([faultStatusOf('fixed'), faultStatusOf(null), faultStatusOf('zzz'), faultStatusOf('toString')], ['fixed', 'pending', 'pending', 'pending']);
  const app = readFileSync(new URL('../public/app.html', import.meta.url), 'utf8');
  const reads = /var READ_FNS = \{([\s\S]*?)\};/.exec(app)[1];
  assert.match(reads, /\bfleetFaultsOpen:1/);
  assert.match(reads, /\bfleetCards:1/);
  assert.doesNotMatch(reads, /fleetFaultSet|fleetCardSave/);
});

test('the screen names each status in the server\'s own words', () => {
  const page = readFileSync(new URL('../public/mod/fleet.js', import.meta.url), 'utf8');
  const m = /var FL_STATUS_ = (\{[^}]*\});/.exec(page);
  assert.ok(m, 'the page has its list of statuses');
  assert.deepEqual(new Function('return ' + m[1])(), { ...FAULT_STATUS });
});

/* THE LICENCES AND WHAT THE OFFICE ADDS TO AN ACCIDENT (handbook Part 286). */
const licence = (n, plate, expiry, over = {}) => log(n, { kind: 'licence', plate, photos: 0, status: null, note: null, details: { number: 'TZ ' + n, expiry, status: 'valid' }, ...over });
const withLicences = () => {
  const t = tables();
  t.fleet_vehicles = [...t.fleet_vehicles, { plate: 'T777CCC', team: 'TimuC', active: true, odometer: 1 }, { plate: 'T888DDD', team: 'Kongowe', active: true, odometer: 2 }, { plate: 'T000OLD', team: 'Kongowe', active: false, odometer: 3 }];
  t.fleet_logs = [...t.fleet_logs,
    licence(20, 'T123ABC', '2028-01-01', { at: DAY_BEFORE + 'T05:00:00Z' }), licence(21, 'T123ABC', '2026-12-31'),        // the newer one is on file
    licence(22, 'T555BBB', '2026-12-01', { team: 'TimuB', driver: 'DEREVA PILI' }),
    licence(23, 'T888DDD', '2027-06-01'), licence(24, 'T000OLD', '2026-01-01')];
  return t;
};

test('each car\'s latest licence: the ended first, then ending within 30 days, a car with none, then the rest; a car no longer in use is not listed', async () => {
  const d = await ask(fakeDb(withLicences(), { rpc }), ADMIN, 'fleetLicences');
  assert.deepEqual([d.ready, d.soonDays, d.admin], [true, 30, true]);
  assert.deepEqual(d.rows.map(r => [r.plate, r.state, r.daysLeft, r.expiry]), [
    ['T555BBB', 'expired', -21, '2026-12-01'], ['T123ABC', 'soon', 9, '2026-12-31'], ['T777CCC', 'none', null, ''], ['T888DDD', 'ok', 161, '2027-06-01']]);
  assert.deepEqual([d.rows[0].by, d.rows[0].zone, d.rows[1].number], ['DEREVA PILI', 'DAR CENTER', 'TZ 21']);   // TimuB has no zone cell: its GMO's
  const s = await ask(fakeDb(withLicences(), { rpc }), SUPER, 'fleetLicences');
  assert.deepEqual([s.rows.map(r => r.plate), s.admin], [['T123ABC', 'T888DDD'], false]);
  assert.equal((await ask(fakeDb(withLicences(), { rpc }), NONE, 'fleetLicences')).noTeam, true);
  await assert.rejects(ask(fakeDb(withLicences(), { rpc }), WITHOUT, 'fleetLicences'), e => e.status === 403);
  assert.equal((await ask(fakeDb(withLicences(), { rpc }), VIEW, 'fleetLicences')).admin, false);
  const old = await ask(before135(), ADMIN, 'fleetLicences');
  assert.deepEqual([old.ready, old.rows, /RUN-ME-135/.test(old.note)], [false, [], true]);
});

const accident = () => log(30, { kind: 'accident', note: 'Gari liligongwa nyuma', status: null, repair_cost: null, details: { date: DAY, time: '08:30', location: 'Kariakoo', type: 'Kugongana', police: true } });
const withAccident = () => { const t = tables(); t.fleet_logs = [...t.fleet_logs, accident()]; return t; };

test('the office adds the corrective action, the repair cost and who paid; what the driver wrote stays, and the record holds no figure', async () => {
  const db = fakeDb(withAccident(), { rpc });
  const r = await ask(db, ADMIN, 'fleetAccidentSet', { id: uuid(130), action: 'Onyo kwa dereva', cost: '350,000', paidBy: 'Bima', key: 'T123ABC', what: 'accident', team: 'Kongowe' });
  assert.deepEqual([r.ok, r.repairCost], [true, 350000]);
  const row = db._dump('fleet_logs').find(x => x.id === uuid(130));
  assert.deepEqual(row.details, { date: DAY, time: '08:30', location: 'Kariakoo', type: 'Kugongana', police: true, action: 'Onyo kwa dereva', paidBy: 'Bima', actionBy: 'ADMIN ONE', actionAt: new Date(NOW).toISOString() });
  assert.deepEqual([row.note, row.repair_cost], ['Gari liligongwa nyuma', 350000]);
  const b = await ask(db, ADMIN, 'fleetBoard');
  const shown = b.rows.find(x => x.id === uuid(130));
  assert.deepEqual([shown.repairCost, shown.details.paidBy], [350000, 'Bima']);
  const a = audits(db).filter(x => x.action === 'fleetAccidentSet');
  assert.deepEqual([a.length, a[0].subject], [1, 'team=Kongowe key=T123ABC what=accident']);
  assert.doesNotMatch(JSON.stringify(a), /350|Onyo|Bima/);
  // an empty box clears the figure
  assert.equal((await ask(db, ADMIN, 'fleetAccidentSet', { id: uuid(130), action: '', cost: '', paidBy: '' })).repairCost, null);
  assert.ok(AUDITED.has('fleetAccidentSet'));
});

test('an accident only the admin writes on: a supervisor, a view-only code, a bad amount, another kind of report and another team\'s are all refused', async () => {
  const db = fakeDb(withAccident(), { rpc }), was = () => JSON.stringify(db._dump('fleet_logs'));
  const before = was();
  await assert.rejects(ask(db, SUPER, 'fleetAccidentSet', { id: uuid(130), action: 'x' }), e => e.status === 403);
  await assert.rejects(ask(db, VIEW, 'fleetAccidentSet', { id: uuid(130), action: 'x' }), e => e.status === 403 && /view-only/.test(e.message));
  await assert.rejects(ask(db, ADMIN, 'fleetAccidentSet', { id: uuid(130), cost: 'nyingi' }), /valid amount/);
  await assert.rejects(ask(db, ADMIN, 'fleetAccidentSet', { id: uuid(101), action: 'x' }), /could not be found/);   // a fault, not an accident
  await assert.rejects(ask(db, ADMIN, 'fleetAccidentSet', { id: 'x', action: 'x' }), /could not be found/);
  const held = { code: 'AD2', name: 'ADMIN MBILI', role: 'ADMIN', teams: ['TIMUB'], tabs: ['settings'] };
  await assert.rejects(ask(db, held, 'fleetAccidentSet', { id: uuid(130), action: 'x' }), /could not be found/);
  await assert.rejects(ask(before135(), ADMIN, 'fleetAccidentSet', { id: uuid(130), action: 'x' }), /RUN-ME-135/);
  assert.equal(was(), before);
});

test('the computer\'s words for the tyres, the equipment and the licence are the server\'s, and the licences are asked as a read', async () => {
  const mod = readFileSync(new URL('../public/mod/fleet.js', import.meta.url), 'utf8');
  const { TYRE_SIDES, EQUIPMENT_ITEMS, LICENCE_STATUS, MORE_KINDS } = await import('../api/_lib/fleet.js');
  const object = name => Function('return ' + new RegExp('var ' + name + ' = (\\{[\\s\\S]*?\\});').exec(mod)[1])();
  assert.deepEqual(object('FL_TYRES_'), { ...TYRE_SIDES });
  assert.deepEqual(object('FL_ITEMS_'), { ...EQUIPMENT_ITEMS });
  assert.deepEqual(object('FL_LICENCE_'), { ...LICENCE_STATUS });
  for (const k of MORE_KINDS) assert.match(mod, new RegExp('\\b' + k + ': \''), 'the screen names the kind ' + k);
  const app = readFileSync(new URL('../public/app.html', import.meta.url), 'utf8');
  assert.match(/var READ_FNS = \{([\s\S]*?)\};/.exec(app)[1], /\bfleetLicences:1/);
});
