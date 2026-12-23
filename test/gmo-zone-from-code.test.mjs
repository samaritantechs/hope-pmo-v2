// A GMO'S ACCESS CODE GIVES THE GMO'S ZONE TO THEIR RECORD IN HR STAFF DATA (handbook Part 250).
//
//   "Filling GMO in access codes should automatically fill that/those team's zone from teams and staff
//    table to their zone column in database too" -- the owner, 19 Dec 2026 (ledger A118)
//
// The record is the one the code is LINKED to (access_codes.staff_id), never one found by a name; the zone is the zone of
// the teams the code holds, by the one rule of zone.js; everything that cannot be said for certain writes nothing and the
// answer says why. Only people and teams of this test's own invention are in it.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');

const NOW = Date.parse('2026-12-20T09:00:00Z');
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const ADMIN = { code: 'ADMIN1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['teams', 'settings', 'upload'] };
const ROLES = ['opm', 'recovery', 'gmo', 'manager', 'credit', 'expected', 'bike'];
const team = (name, zone, gmo) => {
  const o = { team: name, zone, team_code: 'TC-' + name.replace(/\s+/g, '') };
  for (const c of ROLES) o[c] = null;
  o.gmo = gmo || null;
  return o;
};
const rec = (id, name, role, zone, status = 'Active') => ({ id, name, role, zone, status, bank: 'A BANK', residence: 'A PLACE', created_by: 'HR PERSON', updated_by: 'HR PERSON', updated_at: '2026-12-01T00:00:00.000Z' });

function book(extra = {}) {
  return {
    teams: [
      team('KONGOWE', 'DAR EAST', 'ASHA KIMARO'),
      team('KIBAHA', '', null),                      // no ZONE of its own and no GMO yet: the code gives it its GMO, and the GMO's other team gives it the zone
      team('MBAGALA', 'DAR EAST', null),
      team('HIMO', 'NORTH', 'OMARI SEIF'),
      team('NOZONE', '', null),                      // no ZONE and, once its GMO is alone on it, nothing to take one from
      team('TEMEKE', 'DAR EAST', null),
    ],
    access_codes: [
      { code: 'ADMIN1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'], staff_id: null },
      { code: 'G1', name: 'ASHA KIMARO', role: 'GMO', teams: ['KONGOWE'], tabs: [], staff_id: 'AAA/001/2026' },
      { code: 'G2', name: 'OMARI SEIF', role: 'GMO', teams: ['HIMO'], tabs: [], staff_id: null },                  // not linked to an HR record
      { code: 'G3', name: 'JUMA BAKARI', role: 'GMO', teams: ['MBAGALA'], tabs: [], staff_id: 'ZZZ/999/2026' },     // linked to a record that is not there
      { code: 'G4', name: 'MARY MGMT', role: 'GMO', teams: ['TEMEKE'], tabs: [], staff_id: 'AAA/004/2026' },        // linked to an Inactive record
      { code: 'M1', name: 'OMARI SEIF', role: 'MANAGER', teams: ['HIMO'], tabs: [], staff_id: 'AAA/001/2026' },
    ],
    staff_registry: [
      rec('AAA/001/2026', 'ASHA KIMARO HASSAN', 'GMO', 'OLD ZONE'),
      rec('AAA/004/2026', 'MARY MGMT', 'GMO', 'OLD ZONE', 'Inactive'),
    ],
    settings: [], call_users: [], roles: [], team_holders: [],
    ...extra,
  };
}
const save = (db, who, p, at = NOW) => portalApi(db, who, 'saveAccessCode', p, at);
const registryRow = (db, id = 'AAA/001/2026') => db._dump('staff_registry').find(r => r.id === id);
const copy = rows => JSON.parse(JSON.stringify(rows));

test('saving a GMO\'s code writes the zone of its teams on the HR record it is linked to, and only the zone', async () => {
  const db = fakeDb(book());
  const before = copy(registryRow(db));
  const r = await save(db, ADMIN, { code: 'G1', oldCode: 'G1', name: 'ASHA KIMARO', role: 'GMO', teams: 'KONGOWE, KIBAHA' });
  assert.deepEqual({ ok: r.registry.ok, changed: r.registry.changed, staffId: r.registry.staffId, name: r.registry.name, zone: r.registry.zone, from: r.registry.from },
    { ok: true, changed: true, staffId: 'AAA/001/2026', name: 'ASHA KIMARO HASSAN', zone: 'DAR EAST', from: 'OLD ZONE' });
  const after = registryRow(db);
  assert.equal(after.zone, 'DAR EAST');
  assert.equal(after.updated_by, 'THE ADMIN', 'who changed it is on the record');
  assert.ok(after.updated_at !== before.updated_at);
  for (const k of Object.keys(before)) if (!['zone', 'updated_by', 'updated_at'].includes(k)) assert.deepEqual(after[k], before[k], k + ' is untouched');
  // KIBAHA has no ZONE cell and had no GMO: the code gave it its GMO, and the zone the GMO's other team carries came with it (the order of the save matters)
  assert.equal(db._dump('teams').find(t => t.team === 'KIBAHA').gmo, 'ASHA KIMARO');
  // nothing on the way out carries a team's sign-in code or any access code
  assert.ok(!/TC-|"ADMIN1"|"G1"/.test(JSON.stringify(r.registry)), 'the answer names a person and a zone, never a code');

  // saved again with nothing changed: the answer says it is already so, and nothing is written
  const stamp = registryRow(db).updated_at;
  const again = await save(db, ADMIN, { code: 'G1', oldCode: 'G1', name: 'ASHA KIMARO', role: 'GMO', teams: 'KONGOWE, KIBAHA' }, NOW + 60000);
  assert.deepEqual({ ok: again.registry.ok, changed: again.registry.changed, zone: again.registry.zone, from: again.registry.from }, { ok: true, changed: false, zone: 'DAR EAST', from: 'DAR EAST' });
  assert.equal(registryRow(db).updated_at, stamp, 'nothing was written the second time');
});

test('what cannot be said for certain writes nothing, and the answer says why in both languages', async () => {
  const cases = [
    { name: 'a code with no HR link', code: 'G2', teams: 'HIMO', why: 'unlinked', id: 'AAA/001/2026', warn: false },
    { name: 'a code that holds every team', code: 'G1', teams: 'ALL', why: 'all-teams', warn: false },
    { name: 'a team with no zone and nothing to take one from', code: 'G1', teams: 'NOZONE', why: 'no-zone', warn: true, mentions: /NOZONE/ },
    { name: 'teams of more than one zone (a rule that has to choose is a guess)', code: 'G1', teams: 'KONGOWE, HIMO', why: 'many-zones', warn: true, mentions: /DAR EAST, NORTH/ },
    { name: 'a link to a record that is not in the registry', code: 'G3', teams: 'MBAGALA', why: 'not-found', warn: true },
    { name: 'a link to an Inactive record', code: 'G4', teams: 'TEMEKE', why: 'inactive', warn: true, id: 'AAA/004/2026' },
  ];
  for (const c of cases) {
    const db = fakeDb(book());
    const before = copy(db._dump('staff_registry'));
    const r = await save(db, ADMIN, { code: c.code, oldCode: c.code, name: book().access_codes.find(x => x.code === c.code).name, role: 'GMO', teams: c.teams });
    assert.equal(r.code, c.code, c.name + ': the code itself is saved all the same');
    assert.equal(r.registry.ok, false, c.name);
    assert.equal(r.registry.why, c.why, c.name);
    assert.equal(r.registry.warn, c.warn, c.name + ': whether the screen shows it as a warning');
    assert.ok(/ \/ /.test(r.registry.note) && /HR/.test(r.registry.note), c.name + ': one sentence in Swahili and one in English: ' + r.registry.note);
    if (c.mentions) assert.ok(c.mentions.test(r.registry.note), c.name + ': names what is wrong: ' + r.registry.note);
    assert.deepEqual(db._dump('staff_registry'), before, c.name + ': the registry is exactly as it was');
  }
});

test('only a GMO\'s code names a zone: a manager\'s code, linked to the same record, writes nothing and says nothing', async () => {
  const db = fakeDb(book());
  const before = copy(db._dump('staff_registry'));
  const r = await save(db, ADMIN, { code: 'M1', oldCode: 'M1', name: 'OMARI SEIF', role: 'MANAGER', teams: 'HIMO' });
  assert.equal(r.registry, null);
  assert.deepEqual(db._dump('staff_registry'), before);
  // the exact role names are the rule (roleColumnOf), as for the sheet: "GMO" in any case
  const lower = await save(db, ADMIN, { code: 'G1', oldCode: 'G1', name: 'ASHA KIMARO', role: ' gmo ', teams: 'KONGOWE' });
  assert.equal(lower.registry.ok, true);
});

test('a change of code takes the link to the HR record with it, and the zone goes on following', async () => {
  const db = fakeDb(book());
  const r = await save(db, ADMIN, { code: 'G1-NEW', oldCode: 'G1', name: 'ASHA KIMARO', role: 'GMO', teams: 'KONGOWE' });
  const rows = db._dump('access_codes');
  assert.ok(!rows.some(x => x.code === 'G1'), 'the old code is gone');
  assert.equal(rows.find(x => x.code === 'G1-NEW').staff_id, 'AAA/001/2026', 'the new row carries the staff ID: before this the leader lost the name HR holds for them');
  assert.equal(r.registry.ok, true);
  assert.equal(registryRow(db).zone, 'DAR EAST');
  // a code with no link has none to carry, and a new code starts with none
  const db2 = fakeDb(book());
  await save(db2, ADMIN, { code: 'G2-NEW', oldCode: 'G2', name: 'OMARI SEIF', role: 'GMO', teams: 'HIMO' });
  assert.ok(!db2._dump('access_codes').find(x => x.code === 'G2-NEW').staff_id);
  const fresh = await save(db2, ADMIN, { code: 'G9', name: 'ASHA ALI AMANI', role: 'GMO', teams: 'MBAGALA' });
  assert.equal(fresh.registry.why, 'unlinked');
});

test('only a person who may edit HR staff data, in the zones they hold, changes a GMO\'s zone there', async () => {
  const helper = { code: 'U1', name: 'USER HELPER', role: 'HELPER', teams: null, tabs: ['usermgmt'] };         // may save codes, may not edit HR staff data
  const hr = { code: 'U2', name: 'HR PERSON', role: 'MANAGEMENT', teams: null, tabs: ['usermgmt'] };            // the default role that edits HR staff data
  const hrNorth = { code: 'U3', name: 'HR NORTH', role: 'MANAGEMENT', teams: ['HIMO'], tabs: ['usermgmt'] };    // ... but only in NORTH
  for (const [who, expected] of [[helper, 'not-allowed'], [hrNorth, 'not-allowed'], [hr, null]]) {
    const db = fakeDb(book());
    const r = await save(db, who, { code: 'G1', oldCode: 'G1', name: 'ASHA KIMARO', role: 'GMO', teams: 'KONGOWE' });
    assert.equal(r.code, 'G1', who.name + ': the code is saved');
    if (expected) {
      assert.equal(r.registry.why, expected, who.name);
      assert.equal(registryRow(db).zone, 'OLD ZONE', who.name + ': the HR record is not changed');
    } else {
      assert.equal(r.registry.ok, true, who.name);
      assert.equal(registryRow(db).zone, 'DAR EAST', who.name);
    }
  }
});

test('an HR editor who holds only some zones can neither take a record out of a zone they do not hold nor move one into it', async () => {
  const hrNorth = { code: 'U3', name: 'HR NORTH', role: 'MANAGEMENT', teams: ['HIMO'], tabs: ['usermgmt'] };                       // holds NORTH only
  const hrBoth = { code: 'U4', name: 'HR BOTH', role: 'MANAGEMENT', teams: ['HIMO', 'KONGOWE'], tabs: ['usermgmt'] };               // holds NORTH and DAR EAST
  const world = zone => fakeDb(book({
    staff_registry: [rec('AAA/009/2026', 'ASHA KIMARO HASSAN', 'GMO', zone)],
    access_codes: [{ code: 'G9', name: 'ASHA KIMARO', role: 'GMO', teams: ['HIMO'], tabs: [], staff_id: 'AAA/009/2026' }],
  }));
  const go = (db, who, teams) => save(db, who, { code: 'G9', oldCode: 'G9', name: 'ASHA KIMARO', role: 'GMO', teams });
  // the record is in NORTH (his) and the code's teams are in DAR EAST (not his): the write would move it into a zone he does not hold
  { const db = world('NORTH'); const r = await go(db, hrNorth, 'KONGOWE');
    assert.equal(r.registry.why, 'not-allowed'); assert.equal(registryRow(db, 'AAA/009/2026').zone, 'NORTH'); }
  // the record is in SOUTH (not his) and the code's teams are in NORTH (his): the write would take it out of a zone he does not hold
  { const db = world('SOUTH'); const r = await go(db, hrNorth, 'HIMO');
    assert.equal(r.registry.why, 'not-allowed'); assert.equal(registryRow(db, 'AAA/009/2026').zone, 'SOUTH'); }
  // a person who holds both zones may make the same move
  { const db = world('NORTH'); const r = await go(db, hrBoth, 'KONGOWE');
    assert.deepEqual({ ok: r.registry.ok, changed: r.registry.changed, from: r.registry.from, zone: r.registry.zone }, { ok: true, changed: true, from: 'NORTH', zone: 'DAR EAST' });
    assert.equal(registryRow(db, 'AAA/009/2026').zone, 'DAR EAST'); }
});

test('a failure of the registry never fails the save of the code: it is said as a warning, in both languages', async () => {
  const db = fakeDb(book());
  const from0 = db.from.bind(db);
  db.from = n => { if (n === 'staff_registry') throw new Error('registry boom'); return from0(n); };
  const r = await save(db, ADMIN, { code: 'G1', oldCode: 'G1', name: 'ASHA KIMARO', role: 'GMO', teams: 'KONGOWE' });
  db.from = from0;
  assert.equal(r.code, 'G1', 'the code is saved');
  assert.deepEqual({ ok: r.registry.ok, why: r.registry.why, warn: r.registry.warn }, { ok: false, why: 'error', warn: true });
  assert.ok(/registry boom/.test(r.registry.note) && / \/ /.test(r.registry.note), r.registry.note);
  assert.equal(registryRow(db).zone, 'OLD ZONE', 'and the record is as it was');
});

test('teams typed in another case and with odd blanks are found: the save puts them in the sheet\'s spelling first', async () => {
  const db = fakeDb(book());
  const r = await save(db, ADMIN, { code: 'G1', oldCode: 'G1', name: 'ASHA KIMARO', role: 'GMO', teams: ' kongowe ,   kibaha ' });
  assert.deepEqual(db._dump('access_codes').find(x => x.code === 'G1').teams, ['KONGOWE', 'KIBAHA'], 'the code holds the sheet\'s own spelling');
  assert.equal(r.registry.ok, true);
  assert.equal(r.registry.zone, 'DAR EAST');
  assert.equal(registryRow(db).zone, 'DAR EAST');
});

test('a book with no HR registry still saves the code and says so', async () => {
  const db = fakeDb(book(), { missingTables: ['staff_registry'] });
  const r = await save(db, ADMIN, { code: 'G1', oldCode: 'G1', name: 'ASHA KIMARO', role: 'GMO', teams: 'KONGOWE' });
  assert.equal(r.code, 'G1');
  assert.equal(r.registry.ok, false);
  assert.equal(r.registry.why, 'no-registry');
  assert.ok(/RUN-ME-044/.test(r.registry.note));
});

test('no read is added where it is not needed: one registry read for a linked GMO code, and a write only when the zone changes', async () => {
  const count = async (args, who = ADMIN, db = fakeDb(book())) => {
    const seen = []; const from0 = db.from.bind(db);
    db.from = n => { seen.push(n); return from0(n); };
    await save(db, who, args);
    db.from = from0;
    return { seen, db };
  };
  const registryTouches = seen => seen.filter(n => n === 'staff_registry').length;
  // a linked GMO code, zone changes: one read of the record and one write
  const a = await count({ code: 'G1', oldCode: 'G1', name: 'ASHA KIMARO', role: 'GMO', teams: 'KONGOWE' });
  assert.equal(registryTouches(a.seen), 2, 'read the record, then write its zone: ' + a.seen.join());
  // the same again: one read, no write
  const b = await count({ code: 'G1', oldCode: 'G1', name: 'ASHA KIMARO', role: 'GMO', teams: 'KONGOWE' }, ADMIN, a.db);
  assert.equal(registryTouches(b.seen), 1, 'read only: ' + b.seen.join());
  // a code that is not a GMO's, a code with no link, a code with every team, teams of two zones: the registry is not touched at all
  for (const args of [
    { code: 'M1', oldCode: 'M1', name: 'OMARI SEIF', role: 'MANAGER', teams: 'HIMO' },
    { code: 'G2', oldCode: 'G2', name: 'OMARI SEIF', role: 'GMO', teams: 'HIMO' },
    { code: 'G1', oldCode: 'G1', name: 'ASHA KIMARO', role: 'GMO', teams: 'ALL' },
    { code: 'G1', oldCode: 'G1', name: 'ASHA KIMARO', role: 'GMO', teams: 'KONGOWE, HIMO' },
  ]) {
    const c = await count(args);
    assert.equal(registryTouches(c.seen), 0, JSON.stringify(args) + ' touches no registry: ' + c.seen.join());
  }
});

test('the page says what the save did to the GMO\'s zone, or why it did not (registryTold_ run out of the module)', () => {
  const admin = read('public/mod/admin.js');
  const src = admin.slice(admin.indexOf('function registryTold_('), admin.indexOf('function agentForm('));
  assert.ok(src.startsWith('function registryTold_('), 'the helper is in the module');
  const win = {}; win.window = win; vm.createContext(win);
  vm.runInContext(src, win);
  const told = G => JSON.parse(JSON.stringify(win.registryTold_(G)));
  assert.deepEqual(told(null), { text: '', warn: false });
  assert.deepEqual(told(undefined), { text: '', warn: false });
  const changed = told({ ok: true, changed: true, zone: 'DAR EAST', from: 'OLD ZONE' });
  assert.ok(/OLD ZONE → DAR EAST/.test(changed.text) && /HR staff data/.test(changed.text), changed.text);
  assert.equal(changed.warn, false);
  assert.ok(/ - → DAR EAST/.test(told({ ok: true, changed: true, zone: 'DAR EAST', from: null }).text), 'a record that had no zone reads a dash before the arrow');
  const same = told({ ok: true, changed: false, zone: 'DAR EAST', from: 'DAR EAST' });
  assert.ok(/tayari ni DAR EAST/.test(same.text) && /already DAR EAST/.test(same.text), same.text);
  assert.equal(same.warn, false);
  const skipped = told({ ok: false, why: 'many-zones', warn: true, note: 'SW / EN reason' });
  assert.equal(skipped.text, ' ⚠️ SW / EN reason');
  assert.equal(skipped.warn, true);
  const quiet = told({ ok: false, why: 'unlinked', warn: false, note: 'SW / EN not linked' });
  assert.equal(quiet.text, ' SW / EN not linked', 'an expected state is said without a warning sign');
  assert.equal(quiet.warn, false);
  assert.deepEqual(told({ ok: false, why: 'x', warn: true }), { text: '', warn: true }, 'a skip with no words says nothing and still marks a warning');
  // the save of a code says it, in the one toast, and a skipped zone can turn the toast red
  assert.ok(/registryTold_\(r && r\.registry\)/.test(admin), 'the save asks the helper for the registry line');
  assert.ok(/msg \+= zoned\.text;/.test(admin), 'and puts the line into the message');
  assert.ok(/toast\(msg, !!\(r && r\.note\) \|\| !!\(r && r\.linkRemoved\) \|\| told\.warn \|\| zoned\.warn\)/.test(admin), 'and the toast turns red for a skipped zone as it does for the other warnings');
});

test('the save of a code does it in this order: the sheet, the other leaders, then the HR zone; and only there', () => {
  const core = read('api/_lib/portal-core.js');
  const body = core.slice(core.indexOf('async function saveAccessCode('), core.indexOf('async function syncStaffFromCode('));
  const iStaff = body.indexOf('await syncStaffFromCode(');
  const iLeaders = body.indexOf('await syncLeadersFromCodes_(');
  const iRegistry = body.indexOf('await registryZoneFromCode_(');
  assert.ok(iStaff > 0 && iLeaders > iStaff && iRegistry > iLeaders, 'the zone is worked out from the teams as the save just left them');
  assert.equal((core.match(/registryZoneFromCode_\(/g) || []).length, 2, 'defined once and asked for once');
  assert.ok(/staff_id: wasRow\.staff_id/.test(body), 'a change of code carries the link');
  const fn = core.slice(core.indexOf('async function registryZoneFromCode_('), core.indexOf('/* =======================================================================================\n   THE WHOLE OF THE SHEET'));
  assert.ok(/roleColumnOf\(role\) !== 'gmo'\) return null/.test(fn), 'only a GMO\'s code reaches it');
  assert.ok(/advStaffCanEdit_\(user, cfg\)/.test(fn) && /advZoneOk_\(mine, rec\.zone\)/.test(fn) && /advZoneOk_\(mine, zone\)/.test(fn), 'the HR form\'s own permission rules');
  assert.ok(!/ilike|\.like\(/.test(fn), 'the record is found by the staff ID on the code, never by a name');
  assert.ok(/update\(\{ zone, updated_by/.test(fn) && !/role:/.test(fn.slice(fn.indexOf('.update('))), 'only the zone is written');
});
