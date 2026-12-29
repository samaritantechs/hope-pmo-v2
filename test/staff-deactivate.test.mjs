/* A GMO SWITCHES OFF A FIELD OFFICER WHO LEFT, ON THE HR STAFF SCREEN ITSELF (handbook Part 274). The owner, 22 Dec 2026:

     "GMO should be able to deactivate field officer ... at hr and staff nav i gave them (GMO)"

   Held here, through the real door (portalApi) over a made-up book of made-up people and codes, and by the page's own code run on a stand-in:
     - THE LIST stays the read-only list it was, and says the one thing a GMO may do and on WHICH ROWS (the server's word, canOff on the row): an Active card of their
       own zones whose role reads as Field Officer, in every spelling the request tab already reads as one, and a Driver; nobody else is handed anything new;
     - THE SWITCH changes one box of one card and says who and when; a card that is already off is left exactly as it is;
     - EVERY OTHER ASK IS REFUSED AND WRITES NOTHING: bringing somebody back (refused before a card is read), a card that is not a Field Officer's, a card of
       another zone or with no zone, and a staff ID that does not exist is refused in the same words as a card of another zone;
     - WHO HOLDS THE SWITCH is one Settings row (GMO alone when blank, matched whole, a dash for nobody), and the people who change the registry are untouched;
     - THE DOOR: the tab, the view-only wall, the audit list, no access code in an answer, and no read added to the switch;
     - THE PAGE: a row of theirs opens a small card with the red button alone, every other row says why it opens nothing, one tap is one ask, and the page decides
       nothing the server did not say;
     - the Settings box and the helper say the same rule, and nothing here says a word of the write-off. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fakeDb } from './fake-db.mjs';
import { findWords, STAFF_WORDS } from './staff-words.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi, PORTAL_FUNCTIONS } = await import('../api/_lib/portal-core.js');
const { AUDITED } = await import('../api/_lib/audit.js');

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-22T09:00:00Z');
const AT = new Date(NOW).toISOString();
const KEY = 'ADV_STAFF_DEACTIVATE_ROLES';

/* ---------------- the made-up book ---------------- */

const team = (name, zone, gmo, manager) => ({ team: name, zone, team_code: 'TC-' + name + '-77', gmo, manager, opm: null, recovery: null, credit: null, expected: null, bike: null });
const TEAMS = () => [
  team('KONGOWE', 'DAR EAST', 'GRACE GMO', 'MUSA MANAGER'),
  team('MBEZI', 'DAR EAST', 'GRACE GMO', 'MUSA MANAGER'),
  team('TEGETA', 'DAR WEST', 'WANDA GMO', 'PETRO MANAGER'),
  team('NOZONE', null, null, null),
];
const person = (id, name, role, zone, status = 'Active', more = {}) => ({ id, name, role, zone, status, bank: 'TEST BANK', account: 'ACC-' + id, residence: 'A MADE-UP STREET', updated_by: null, updated_at: null, ...more });
const REGISTRY = () => [
  person('S1', 'ASHA ALI', 'Field Officer - KONGOWE', 'DAR EAST'),
  person('S2', 'BENSON KITALE', 'FO - MBEZI', 'DAR EAST'),                                // the short spelling
  person('S3', 'CHRISTINA MOSHI', 'Field Officer - TEGETA', 'DAR WEST'),                // another zone
  person('S4', 'DORA KIMARO', 'Credit Analyst', 'DAR EAST'),                           // not a Field Officer
  person('S5', 'ELIZA NDOSI', 'Field Officer - KONGOWE', 'DAR EAST', 'Inactive', { updated_by: 'AN HR CLERK', updated_at: '2026-12-01T08:00:00.000Z' }),   // already off, by HR
  person('S6', 'MUSA MANAGER', 'Manager - KONGOWE', 'DAR EAST'),
  person('S7', 'FATUMA SWAI', 'Driver - KONGOWE', 'DAR EAST'),                         // "I said drivers have same role to role officer bro" (read: field officer)
  person('S8', 'GRACE GMO', 'GMO', 'DAR EAST'),                                         // the GMO's own row
  person('S9', 'HAMISI OMARI', 'Field Officer', 'DAR EAST'),                            // no team on the card
  person('S10', 'IDDI SANGA', 'LOAN OFFICER - MBEZI', 'DAR EAST'),                    // the sheet's other name for the role
  person('S11', 'JOYCE PALLANGYO', null, 'DAR EAST'),                                       // a card with no role
  person('S12', 'KULWA SHAYO', 'Field Officer - LOST', null),                          // a card with no zone
  person('S13', 'LEAH MUSHI', 'TEAM KONGOWE', 'DAR EAST'),                              // the sheet's TEAM column
  person('S14', 'MASUDI NJAU', 'Field Supervisor - KONGOWE', 'DAR EAST'),                // starts like the role and is not it
  person('S15', 'NEEMA JOHN', 'Dereva - MBEZI', 'DAR EAST'),                            // a driver, in Swahili
  person('S16', 'OMARI ALLY', 'field officer-kongowe', 'DAR EAST'),                     // typed carelessly
  person('S17', 'PILI <b>HAULE</b> "P"', 'Field Officer - MBEZI', 'DAR EAST'),         // a name that would be markup if a page drew it raw
];
const OFFABLE = ['S1', 'S2', 'S7', 'S9', 'S10', 'S13', 'S15', 'S16', 'S17'];            // what GRACE GMO may switch off
const LISTED_NOT_OFFABLE = ['S4', 'S5', 'S6', 'S8', 'S11', 'S14'];                      // on her list, and not hers to switch off
const NOT_LISTED = ['S3', 'S12'];                                                        // another zone, and no zone

const SECRETS = ['ZQ-GMO-3310', 'ZQ-GMO-3311', 'ZQ-GMO-3312', 'ZQ-HR-2208', 'ZQ-HR-2209', 'ZQ-ADM-9001', 'ZQ-MGR-4471', 'ZQ-OPM-5501', 'ZQ-VW-0002', 'TC-KONGOWE-77', 'TC-MBEZI-77', 'TC-TEGETA-77', 'TC-NOZONE-77'];
const CODES = () => [
  { code: 'ZQ-GMO-3310', name: 'GRACE GMO', role: 'GMO', teams: ['KONGOWE', 'MBEZI'], tabs: ['advstaff'] },
  { code: 'ZQ-HR-2208', name: 'AN HR CLERK', role: 'MANAGEMENT', teams: null, tabs: ['advstaff'] },
];
const ADMIN = { code: 'ZQ-ADM-9001', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'advstaff'], allTabs: true };
const HR = { code: 'ZQ-HR-2208', name: 'AN HR CLERK', role: 'MANAGEMENT', teams: null, tabs: ['advstaff'] };
const HR_EAST = { code: 'ZQ-HR-2209', name: 'THE EAST HR CLERK', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: ['advstaff'] };     // changes the registry, in one zone
const GMO = { code: 'ZQ-GMO-3310', name: 'GRACE GMO', role: 'GMO', teams: ['KONGOWE', 'MBEZI'], tabs: ['advstaff'] };
const GMO_WEST = { code: 'ZQ-GMO-3311', name: 'WANDA GMO', role: 'GMO', teams: ['TEGETA'], tabs: ['advstaff'] };
const GMO_ALL = { code: 'ZQ-GMO-3312', name: 'THE ALL-TEAMS GMO', role: 'GMO', teams: null, tabs: ['advstaff'] };
const MANAGER = { code: 'ZQ-MGR-4471', name: 'MUSA MANAGER', role: 'MANAGER', teams: ['KONGOWE', 'MBEZI'], tabs: ['advstaff'] }; // a reader: the tab was ticked, the role is not named
const OPM = { code: 'ZQ-OPM-5501', name: 'OMAR OPM', role: 'OPM', teams: ['KONGOWE'], tabs: ['advstaff'] };
const NOTAB = { ...GMO, tabs: ['dashboard', 'staffchg', 'advreq', 'advappr'] };          // a GMO with every other screen of hers and not this one: the screen is the gate, not the role
const VIEW = { code: 'ZQ-VW-0002', name: 'THE VIEWER', role: 'GMO', teams: ['KONGOWE', 'MBEZI'], tabs: ['advstaff'], readOnly: true };

const ALL_TABLES = ['settings', 'teams', 'roles', 'access_codes', 'staff_registry', 'advance_requests', 'staff_change_requests'];
const mk = (over = {}, opts = {}) => fakeDb({ settings: [], teams: TEAMS(), roles: [{ role: 'GMO' }, { role: 'MANAGEMENT' }, { role: 'FIELD OFFICER' }, { role: 'MANAGER' }], access_codes: CODES(),
  staff_registry: REGISTRY(), advance_requests: [], staff_change_requests: [], audit_log: [], ...over }, opts);
const setting = (key, value) => ({ key, value });
const call = (db, user, fn, args = {}, at = NOW) => portalApi(db, user, fn, args, at);
const refused = (p, status, re) => assert.rejects(p, e => { assert.equal(e.status, status, String(e.message)); if (re) assert.match(e.message, re); return true; });
const snap = db => JSON.stringify(ALL_TABLES.map(n => db._dump(n)));
const row = (db, id) => db._dump('staff_registry').find(r => r.id === id);
const off = (db, user, id, status = 'Inactive') => call(db, user, 'advStaffStatus', { id, status });
const messageOf = async p => { try { await p; } catch (e) { return [e.status, e.message]; } return [null, 'it was not refused']; };
/** Every table name the code asks the database for, in order. */
function watching(db0) {
  const seen = [];
  return { db: { ...db0, from: n => { seen.push(n); return db0.from(n); } }, seen };
}

const RE_READONLY = /Read-only list: staff changes are made by MANAGEMENT or an admin/;
const RE_NOTE = /Read-only list, with one exception: you may switch off \(Inactive\) a Field Officer of your zones who has left/;
const RE_OFF_ONLY = /You may only switch a staff off \(Inactive\): bringing one back \(Active\) is done by MANAGEMENT or an admin/;
const RE_FO = /You may switch off a Field Officer only\. For any other staff, send MANAGEMENT or an admin/;
const RE_NOT_YOURS = /That staff is not on the list of your zones/;

/* ---------------- the list ---------------- */

test('THE LIST, FOR A GMO: still the read-only list of her zones, and it says the one thing she may do and on which rows', async () => {
  const d = await call(mk(), GMO, 'advStaff');
  assert.equal(d.canEdit, false, 'she changes no card');
  assert.equal(d.canDeactivate, true);
  assert.match(d.readOnlyNote, RE_NOTE);
  assert.match(d.readOnlyNote, /Orodha ya kusoma tu, isipokuwa jambo moja/, 'in Swahili first, as every note of the screen is');
  assert.deepEqual(d.teamZones, [], 'no team list: there is no form to fill');
  assert.deepEqual(d.zones, ['DAR EAST']);
  assert.deepEqual(d.rows.map(r => r.id).sort(), OFFABLE.concat(LISTED_NOT_OFFABLE).sort(), 'her zones\' staff and nobody else\'s');
  assert.deepEqual(d.rows.filter(r => r.canOff === true).map(r => r.id).sort(), OFFABLE.slice().sort(), 'an Active card whose role reads as Field Officer, a Driver included');
  for (const r of d.rows.filter(x => !OFFABLE.includes(x.id))) assert.ok(!('canOff' in r), r.id + ' carries no mark at all');
  // a reader's rows are what her list draws and no more (29 Dec): the exports write those same columns, so nothing she had on a file is gone
  // the marks the server adds (the switch here, the driver choice of Part 277) are not the registry's boxes: taken off, the row is the drawn boxes of the registry's own
  const { canOff, canDrive, roleTeam, ...s1 } = d.rows.find(r => r.id === 'S1');
  assert.deepEqual(s1, Object.fromEntries(Object.entries(REGISTRY()[0]).filter(([k]) => ['id', 'name', 'role', 'zone', 'phone', 'bank', 'account', 'reg_date', 'birth_date', 'status', 'driver_of'].includes(k))));
});

test('WHO CAN ONLY LOOK IS SENT ONLY WHAT THE LIST DRAWS; WHO CAN OPEN A CARD IS SENT THE WHOLE ROW (the owner, 29 Dec 2026)', async () => {
  // every box the registry holds beyond the list, filled with made-up values
  const full = { phone: '0700000001', phone2: '0700000002', nida: '11111111111111111111', tin: '222222222', nssf: '33333333', guarantor1: 'A MADE-UP ONE', guarantor1_phone: '0700000003',
    guarantor2: 'A MADE-UP TWO', guarantor2_phone: '0700000004', reg_date: '2025-02-03', birth_date: '1990-04-05', driver_of: 'MBEZI', created_by: 'AN HR CLERK', created_at: AT, upload_batch: null, upload_date: null };
  const db = () => mk({ staff_registry: REGISTRY().map(r => ({ ...r, ...full })) });
  const DRAWN = ['id', 'name', 'role', 'zone', 'phone', 'bank', 'account', 'reg_date', 'birth_date', 'status', 'driver_of'];
  const MARKS = ['canOff', 'canDrive', 'roleTeam'];
  for (const user of [GMO, VIEW]) {
    const d = await call(db(), user, 'advStaff');
    assert.ok(d.rows.length, user.name);
    for (const r of d.rows) {
      assert.deepEqual(Object.keys(r).filter(k => !DRAWN.includes(k) && !MARKS.includes(k)), [], user.name + ' · ' + r.id);
      assert.equal(r.account, 'ACC-' + r.id); assert.equal(r.driver_of, 'MBEZI', 'the columns the screen draws are all there');
    }
    const json = JSON.stringify(d);
    for (const v of ['11111111111111111111', '222222222', '33333333', 'A MADE-UP ONE', 'A MADE-UP STREET', '0700000002', '0700000003', '0700000004']) assert.ok(!json.includes(v), user.name + ' is not sent ' + v);
  }
  for (const user of [HR, ADMIN]) {
    const d = await call(db(), user, 'advStaff');
    const s1 = d.rows.find(r => r.id === 'S1');
    assert.equal(s1.nida, full.nida, user.name + ' opens the card: the whole row'); assert.equal(s1.guarantor1, full.guarantor1); assert.equal(s1.residence, 'A MADE-UP STREET');
  }
});

test('THE LIST, FOR EVERYBODY ELSE, is what it was: nobody who changes the registry, and no reader whose role is not named, is handed the switch', async () => {
  for (const user of [HR, ADMIN, HR_EAST]) {
    const d = await call(mk(), user, 'advStaff');
    assert.equal(d.canEdit, true, user.name);
    assert.equal(d.canDeactivate, false, user.name + ' changes everything already: no second answer');
    assert.equal(d.readOnlyNote, null);
    assert.ok(d.rows.length > 0 && d.rows.every(r => !('canOff' in r)), 'no row is marked for ' + user.name);
  }
  for (const user of [MANAGER, OPM]) {
    const d = await call(mk(), user, 'advStaff');
    assert.equal(d.canEdit, false); assert.equal(d.canDeactivate, false, user.role + ' is not named in the row');
    assert.match(d.readOnlyNote, RE_READONLY);
    assert.ok(d.rows.length > 0 && d.rows.every(r => !('canOff' in r)));
  }
  // a view-only GMO reads the list and is handed no button: the door refuses its writes anyway
  const v = await call(mk(), VIEW, 'advStaff');
  assert.equal(v.canDeactivate, false); assert.match(v.readOnlyNote, RE_READONLY); assert.ok(v.rows.every(r => !('canOff' in r)));
});

test('THE LIST: a GMO of another zone is offered her own zone\'s officers only, and an all-teams GMO every zone\'s', async () => {
  const w = await call(mk(), GMO_WEST, 'advStaff');
  assert.deepEqual(w.rows.map(r => r.id), ['S3']); assert.equal(w.rows[0].canOff, true);
  const a = await call(mk(), GMO_ALL, 'advStaff');
  assert.equal(a.canDeactivate, true);
  assert.deepEqual(a.rows.filter(r => r.canOff).map(r => r.id).sort(), OFFABLE.concat(['S3', 'S12']).sort(), 'every zone, and the card with no zone, which only an all-zones viewer is shown');
});

/* ---------------- the switch ---------------- */

test('THE SWITCH: a GMO switches off a Field Officer of her zones; one box of one card changes, and the card says who and when', async () => {
  const db = mk();
  const before = REGISTRY();
  const out = await off(db, GMO, 'S1');
  assert.deepEqual(out, { id: 'S1', status: 'Inactive' });
  assert.deepEqual(row(db, 'S1'), { ...before[0], status: 'Inactive', updated_by: 'GRACE GMO', updated_at: AT }, 'the status, and the stamp of who and when; no other box');
  assert.deepEqual(db._dump('staff_registry').filter(r => r.id !== 'S1'), before.filter(r => r.id !== 'S1'), 'no other card is touched');
  assert.equal(JSON.stringify(['settings', 'teams', 'roles', 'access_codes', 'advance_requests', 'staff_change_requests'].map(n => db._dump(n))),
    JSON.stringify([[], TEAMS(), [{ role: 'GMO' }, { role: 'MANAGEMENT' }, { role: 'FIELD OFFICER' }, { role: 'MANAGER' }], CODES(), [], []]), 'no team, no access code, no request and no setting is touched');
  // the list she reads next shows it at the bottom, Inactive, and no longer hers to tap
  const d = await call(db, GMO, 'advStaff');
  const s1 = d.rows.find(r => r.id === 'S1');
  assert.equal(s1.status, 'Inactive'); assert.ok(!('canOff' in s1));
  assert.equal(d.active, d.total - 2, 'two Inactive now: the one HR switched off and hers');
});

test('THE SWITCH reaches every spelling of the role the request tab reads as Field Officer, a card with no team, and a Driver', async () => {
  for (const id of OFFABLE) {
    const db = mk();
    assert.deepEqual(await off(db, GMO, id), { id, status: 'Inactive' }, id + ' (' + row(db, id).role + ')');
    assert.equal(row(db, id).status, 'Inactive'); assert.equal(row(db, id).updated_by, 'GRACE GMO');
  }
  // the ID is found however it is typed around its edges; the status word in any case
  const db = mk();
  assert.deepEqual(await call(db, GMO, 'advStaffStatus', { id: '  S2 ', status: 'inactive' }), { id: 'S2', status: 'Inactive' });
});

test('BRINGING SOMEBODY BACK is refused to a GMO before a card is read, whatever the card and however the ask is spelt', async () => {
  for (const status of ['Active', 'active', '', undefined, null, 'ON', 'Inactive ', 'yes']) {
    const w = watching(mk());
    const before = snap(w.db);
    if (status === 'Inactive ') {                       // a trailing blank is still the word Inactive: this one is NOT a way back
      assert.deepEqual(await call(w.db, GMO, 'advStaffStatus', { id: 'S1', status }), { id: 'S1', status: 'Inactive' });
      continue;
    }
    await refused(call(w.db, GMO, 'advStaffStatus', { id: 'S5', status }), 403, RE_OFF_ONLY);
    // what IS asked: the door's own teams (it scopes every team-limited code against them), the settings row, and the audit line of the refusal
    assert.ok(!w.seen.includes('staff_registry') && !w.seen.includes('access_codes'), 'no card was read for ' + JSON.stringify(status) + ': ' + w.seen.join(', '));
    assert.deepEqual(w.seen, ['teams', 'settings', 'audit_log']);
    assert.equal(snap(w.db), before, 'nothing written');
    assert.equal(row(w.db, 'S5').status, 'Inactive');
  }
  // her own switch-off is not hers to undo either
  const db = mk();
  await off(db, GMO, 'S1');
  await refused(off(db, GMO, 'S1', 'Active'), 403, RE_OFF_ONLY);
  assert.equal(row(db, 'S1').status, 'Inactive');
  assert.deepEqual(await off(db, HR, 'S1', 'Active'), { id: 'S1', status: 'Active' }, 'the people who change the registry bring her officer back');
});

test('A CARD THAT IS NOT A FIELD OFFICER\'S is refused, and nothing is written: a manager, a credit analyst, the GMO\'s own card, a card with no role, a role that only starts like it', async () => {
  for (const id of ['S4', 'S6', 'S8', 'S11', 'S14']) {
    const db = mk(), before = snap(db);
    await refused(off(db, GMO, id), 403, RE_FO);
    assert.equal(snap(db), before, id + ': nothing written');
  }
});

test('A CARD OF ANOTHER ZONE, A CARD WITH NO ZONE AND A STAFF ID THAT DOES NOT EXIST are refused in the same words: the switch is no way to ask who exists elsewhere', async () => {
  const answers = [];
  for (const id of ['S3', 'S12', 'NOBODY-HAS-THIS-ID', 'S99', 's3']) {
    const db = mk(), before = snap(db);
    const got = await messageOf(off(db, GMO, id));
    assert.equal(got[0], 403, id); assert.match(got[1], RE_NOT_YOURS);
    assert.equal(snap(db), before, id + ': nothing written');
    answers.push(JSON.stringify(got));
  }
  assert.equal(new Set(answers).size, 1, 'one answer for all of them, to the letter');
  assert.ok(!/DAR WEST/.test(answers[0]), 'the other zone is not named');
  // the same card is hers to the GMO of that zone, and to an all-teams GMO
  assert.deepEqual(await off(mk(), GMO_WEST, 'S3'), { id: 'S3', status: 'Inactive' });
  assert.deepEqual(await off(mk(), GMO_ALL, 'S12'), { id: 'S12', status: 'Inactive' });
  await refused(off(mk(), GMO_WEST, 'S1'), 403, RE_NOT_YOURS);
});

test('A CARD THAT IS ALREADY INACTIVE is left exactly as it is: the answer says so and the name of whoever switched it off stays on it', async () => {
  const db = mk(), before = snap(db);
  assert.deepEqual(await off(db, GMO, 'S5'), { id: 'S5', status: 'Inactive', already: true });
  assert.equal(snap(db), before, 'nothing written');
  assert.equal(row(db, 'S5').updated_by, 'AN HR CLERK'); assert.equal(row(db, 'S5').updated_at, '2026-12-01T08:00:00.000Z');
  // a second tap on her own switch-off is the same: the first stamp stays
  const db2 = mk();
  await off(db2, GMO, 'S1');
  assert.deepEqual(await call(db2, GMO, 'advStaffStatus', { id: 'S1', status: 'Inactive' }, NOW + 60000), { id: 'S1', status: 'Inactive', already: true });
  assert.equal(row(db2, 'S1').updated_at, AT);
  // an Inactive card that is not a Field Officer's is still refused as not a Field Officer's
  const db3 = mk({ staff_registry: REGISTRY().map(r => (r.id === 'S6' ? { ...r, status: 'Inactive' } : r)) });
  await refused(off(db3, GMO, 'S6'), 403, RE_FO);
});

test('WITHOUT AN ID nothing is asked of the book at all', async () => {
  for (const p of [{}, { status: 'Inactive' }, { id: '', status: 'Inactive' }]) await refused(call(mk(), GMO, 'advStaffStatus', p), 400, /id is required/);
});

/* ---------------- who holds the switch ---------------- */

test('WHO HOLDS THE SWITCH IS ONE SETTINGS ROW: GMO alone when blank, a comma list read whole in any case, and a dash for nobody', async () => {
  const holds = async (user, value) => {
    const db = mk({ settings: value === undefined ? [] : [setting(KEY, value)] });
    const d = await call(db, user, 'advStaff');
    const got = await messageOf(off(db, user, 'S1'));
    // the list and the switch never disagree
    if (d.canDeactivate) { assert.equal(got[0], null, user.role + ' with ' + JSON.stringify(value) + ' was refused: ' + got[1]); assert.equal(row(db, 'S1').status, 'Inactive'); }
    else { assert.equal(got[0], 403); assert.match(got[1], RE_READONLY); assert.equal(row(db, 'S1').status, 'Active'); assert.ok(d.rows.every(r => !('canOff' in r))); }
    return d.canDeactivate;
  };
  assert.equal(await holds(GMO, undefined), true, 'no row: the GMO');
  assert.equal(await holds(GMO, ''), true, 'a blank row is the default');
  assert.equal(await holds(GMO, '   '), true);
  assert.equal(await holds(OPM, undefined), false);
  assert.equal(await holds(MANAGER, undefined), false);
  assert.equal(await holds(OPM, 'GMO, OPM'), true, 'a role the owner adds');
  assert.equal(await holds(GMO, 'GMO, OPM'), true);
  assert.equal(await holds(OPM, 'gmo ,  opm '), true, 'any case, any spacing');
  assert.equal(await holds(GMO, 'OPM'), false, 'a row that names another role takes the GMO out');
  assert.equal(await holds(GMO, '-'), false, 'a dash names nobody');
  assert.equal(await holds(OPM, '-'), false);
  for (const role of ['GMO ZONE B', 'ASSISTANT GMO', 'GMOS', 'GM', '']) {
    assert.equal(await holds({ ...GMO, role }, undefined), false, JSON.stringify(role) + ' is not the role GMO: the row is matched whole');
  }
  assert.equal(await holds({ ...GMO, role: 'gmo' }, undefined), true, 'the sign-in\'s role in any case');
  assert.equal(await holds({ ...GMO, role: 'Regional Head' }, 'GMO, regional-head'), true, 'a role of several words, however it is punctuated');
});

test('A ROLE NAMED IN BOTH ROWS changes the registry: the wider right wins and there is no second answer', async () => {
  const db = mk({ settings: [setting('ADV_STAFF_EDIT_ROLES', 'MANAGEMENT, GMO')] });
  const d = await call(db, GMO, 'advStaff');
  assert.equal(d.canEdit, true); assert.equal(d.canDeactivate, false); assert.equal(d.readOnlyNote, null);
  assert.deepEqual(await off(db, GMO, 'S6'), { id: 'S6', status: 'Inactive' }, 'a manager\'s card, as an editor may');
  assert.deepEqual(await off(db, GMO, 'S6', 'Active'), { id: 'S6', status: 'Active' }, 'and back');
});

test('THE PEOPLE WHO CHANGE THE REGISTRY ARE UNTOUCHED: either way, any card of their zones, the old words for a card that is not there or not theirs, and a rewrite of a card already off', async () => {
  for (const user of [HR, ADMIN]) {
    const db = mk();
    assert.deepEqual(await off(db, user, 'S6'), { id: 'S6', status: 'Inactive' }, 'a manager');
    assert.deepEqual(await off(db, user, 'S5', 'Active'), { id: 'S5', status: 'Active' }, 'somebody brought back');
    assert.equal(row(db, 'S5').updated_by, user.name);
    assert.deepEqual(await off(db, user, 'S12'), { id: 'S12', status: 'Inactive' }, 'a card with no zone: an all-zones viewer');
    await refused(off(db, user, 'NOBODY-HAS-THIS-ID'), 400, /That staff is no longer in the registry/);
    // an editor's switch of a card already off is written again, as it always was (no "already")
    assert.deepEqual(await call(db, user, 'advStaffStatus', { id: 'S6', status: 'Inactive' }, NOW + 60000), { id: 'S6', status: 'Inactive' });
    assert.equal(row(db, 'S6').updated_at, new Date(NOW + 60000).toISOString());
  }
  const db = mk(), before = snap(db);
  await refused(off(db, HR_EAST, 'S3'), 403, /You do not have access to zone DAR WEST/);
  assert.equal(snap(db), before);
  assert.deepEqual(await off(db, HR_EAST, 'S4'), { id: 'S4', status: 'Inactive' }, 'her own zone, any role');
});

/* ---------------- the door ---------------- */

test('THE DOOR: the tab, the view-only wall and the audit list; and no access code is in any answer or refusal', async () => {
  assert.ok(PORTAL_FUNCTIONS.includes('advStaff') && PORTAL_FUNCTIONS.includes('advStaffStatus'));
  assert.ok(AUDITED.has('advStaffStatus'), 'the switch is in the audit log, whoever uses it');
  assert.ok(!AUDITED.has('advStaff'), 'the list only reads');
  const db = mk(), before = snap(db);
  await refused(call(db, NOTAB, 'advStaff'), 403);
  await refused(off(db, NOTAB, 'S1'), 403);
  await refused(off(db, VIEW, 'S1'), 403, /view-only/);
  await refused(off(db, MANAGER, 'S1'), 403, RE_READONLY);
  assert.equal(snap(db), before, 'nothing written by any of them');
  const seen = [];
  for (const user of [GMO, GMO_ALL, GMO_WEST, MANAGER, HR, ADMIN, VIEW]) seen.push(JSON.stringify(await call(mk(), user, 'advStaff')));
  for (const [user, id, status] of [[GMO, 'S1', 'Inactive'], [GMO, 'S5', 'Inactive'], [GMO, 'S5', 'Active'], [GMO, 'S4', 'Inactive'], [GMO, 'S3', 'Inactive'], [GMO, 'NOPE', 'Inactive'], [MANAGER, 'S1', 'Inactive']]) {
    try { seen.push(JSON.stringify(await off(mk(), user, id, status))); } catch (e) { seen.push(String(e.message)); }
  }
  for (const text of seen) for (const secret of SECRETS) assert.ok(!text.includes(secret), 'an answer carries ' + secret);
});

test('NO READ IS ADDED: a GMO\'s switch asks the database for exactly what HR\'s does, in the same order', async () => {
  const run = async user => { const w = watching(mk()); await off(w.db, user, 'S1'); return w.seen; };
  // like with like: the door itself reads the teams once for a team-limited code, whoever holds it, so a GMO of two teams is put beside an HR clerk of one team,
  // and an all-teams GMO beside the all-teams HR clerk
  const hrEast = await run(HR_EAST), gmo = await run(GMO), hr = await run(HR), gmoAll = await run(GMO_ALL);
  assert.deepEqual(gmo, hrEast);
  assert.deepEqual(gmoAll, hr);
  assert.deepEqual(hr, ['settings', 'staff_registry', 'teams', 'access_codes', 'staff_registry', 'audit_log'], 'the settings memo, the card, the teams with their codes, the write, the audit line');
  assert.equal(hr.filter(n => n === 'staff_registry').length, 2, 'one read of the card and one write');
  // a card already off costs a GMO one read of the card and no write
  const w5 = watching(mk()); await off(w5.db, GMO, 'S5');
  assert.equal(w5.seen.filter(n => n === 'staff_registry').length, 1);
  // and the list: the same tables for a GMO as for a reader whose role is not named
  const list = async user => { const w = watching(mk()); await call(w.db, user, 'advStaff'); return w.seen.slice().sort(); };
  assert.deepEqual(await list(GMO), await list(MANAGER));
});

/* ---------------- the page, run on a stand-in ---------------- */

const ADV = read('public/mod/advance.js');
const settle = async () => { for (let i = 0; i < 6; i++) await new Promise(r => setImmediate(r)); };
const unesc = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
/** The advance module as the browser loads it, over a made-up book and a signed-in person: its own VIEWS.advstaff and advStaffOff, with the core page's helpers stood in. */
function page(user, opts = {}) {
  const db = opts.db || mk(opts.tables || {});
  const calls = [], toasts = [], drawers = [], renders = [], confirms = [];
  const els = {};
  const S = { filters: {}, rows: [], cols: [], foot: '' };
  const win = {
    S, VIEWS: {}, HEAD: '', ONROW: null, console,
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    money: n => (n == null || n === '' ? '' : String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')),
    col: (key, label, kind) => ({ key, label, kind }),
    kpi: (label, value, sub) => '<kpi>' + label + '|' + value + '|' + (sub || '') + '</kpi>',
    bar: html => '<bar>' + html + '</bar>',
    today: () => '2026-12-22',
    srv: (fn, args) => {
      calls.push([fn, JSON.parse(JSON.stringify(args || {}))]);
      if (opts.answer) { const a = opts.answer(fn, args); if (a !== undefined) return a instanceof Error ? Promise.reject(a) : Promise.resolve(a); }
      return portalApi(db, user, fn, args || {}, NOW);
    },
    toast: (m, bad) => toasts.push([m, !!bad]),
    drawer: h => {
      drawers.push(h);
      for (const k of Object.keys(els)) delete els[k];
      for (const m of h.matchAll(/\bid="([A-Za-z0-9_]+)"/g)) els[m[1]] = { id: m[1], disabled: false, onclick: null, value: '', innerHTML: '', oninput: null };
    },
    closeDrawer: () => drawers.push('closed'),
    render: o => renders.push(o || {}),
    confirm: m => { confirms.push(m); return opts.confirm !== false; },
    $: sel => els[String(sel).replace(/^#/, '')] || null,
  };
  vm.createContext(win);
  vm.runInContext(ADV, win, { filename: 'public/mod/advance.js' });
  return { win, S, db, calls, toasts, drawers, renders, confirms, els, open: async () => { await win.VIEWS.advstaff(); await settle(); } };
}
const lastDrawer = h => h.drawers.filter(d => d !== 'closed').pop();

test('THE PAGE, FOR A GMO: the list is still read-only (no New button, the note of what to send), a second note says the one thing she may do, and a row opens the small card', async () => {
  const h = page(GMO);
  await h.open();
  assert.deepEqual(h.calls, [['advStaff', {}]]);
  assert.equal(h.win.ONROW, h.win.advStaffOff, 'a tap on a row goes to the small card, never to the form');
  assert.notEqual(h.win.ONROW, h.win.advStaffForm);
  const head = h.win.HEAD;
  assert.ok(!head.includes('id="newAdvStaff"'), 'no New button');
  assert.ok(head.includes('kusoma tu / read-only</span>'));
  assert.ok(head.includes('Read-only list of your zones&#39; staff') || head.includes("Read-only list of your zones' staff"), 'the note of what to send HR stays');
  assert.match(head, /<b>Field Officer aliyeondoka kazini:<\/b> bofya jina lake kwenye orodha, kisha kitufe chekundu, kumtoa \(Inactive\)/);
  assert.match(head, /<b>A Field Officer who has left:<\/b> tap the name in the list, then the red button, to switch them off \(Inactive\)\. Only a Field Officer of your zones; bringing one back is for MANAGEMENT or an admin\./);
  assert.match(h.S.foot, / active · kusoma tu \/ read-only · bofya Field Officer aliyeondoka kumtoa \/ tap a Field Officer who left to switch them off$/);
  assert.deepEqual(h.S.rows.filter(r => r.canOff).map(r => r.id).sort(), OFFABLE.slice().sort(), 'the rows are the server\'s, marks and all');
  assert.deepEqual(Array.from(h.S.cols, c => c.key), ['id', 'name', 'role', 'zone', 'phone', 'bank', 'account', 'reg_date', 'birth_date', 'status'], 'the columns are what they were: the mark is no column and is in no export');
});

test('THE PAGE: the small card shows what the list already shows and the red button alone; one tap asks once, and the card closes on a list read again', async () => {
  const h = page(GMO);
  await h.open();
  const r = h.S.rows.find(x => x.id === 'S17');
  h.win.ONROW(r);
  const card = lastDrawer(h);
  assert.ok(card.includes('<h3>PILI &lt;b&gt;HAULE&lt;/b&gt; &quot;P&quot;</h3>'), 'the name is drawn as text');
  assert.ok(!/<b>HAULE<\/b>/.test(card), 'never as markup');
  assert.ok(card.includes('ID: <b>S17</b> · Field Officer - MBEZI · DAR EAST'));
  assert.ok(card.includes('<button class="btn w danger" id="asOff">✕ Inactive / Ameondoka</button>'));
  assert.equal((card.match(/<button/g) || []).length, 1, 'one button');
  assert.ok(!/<input|<select|<textarea/.test(card), 'no box to fill');
  for (const hidden of ['TEST BANK', 'ACC-S17', 'A MADE-UP STREET']) assert.ok(!card.includes(hidden), 'the card shows nothing of the bank, the account or the address: ' + hidden);
  assert.ok(!card.includes('asActive') && !card.includes('asSave'), 'no way back and no save');
  assert.match(card, /a new sign-in to HOPE Calls with this staff ID is refused; their history is kept\. Bringing them back \(Active\) is done by HR \/ admin\./);
  // the tap
  h.els.asOff.onclick();
  assert.equal(h.confirms.length, 1);
  assert.ok(h.confirms[0].includes('Set PILI <b>HAULE</b> "P" Inactive?') && h.confirms[0].includes('Mtoe PILI <b>HAULE</b> "P" (Inactive)?'), 'the question names the person, in both languages (a confirm box is text)');
  assert.equal(h.els.asOff.disabled, true, 'one tap, one ask');
  assert.deepEqual(h.calls[h.calls.length - 1], ['advStaffStatus', { id: 'S17', status: 'Inactive' }]);
  await settle();
  assert.equal(row(h.db, 'S17').status, 'Inactive'); assert.equal(row(h.db, 'S17').updated_by, 'GRACE GMO');
  assert.deepEqual(h.toasts, [['PILI <b>HAULE</b> "P" → Inactive', false]]);
  assert.equal(h.drawers[h.drawers.length - 1], 'closed');
  assert.deepEqual(JSON.parse(JSON.stringify(h.renders)), [{ force: true }], 'the list is read again from the server');
});

test('THE PAGE: "No" in the confirm box asks nothing; a refusal from the server is said and the card stays open with its button alive', async () => {
  const no = page(GMO, { confirm: false });
  await no.open();
  no.win.ONROW(no.S.rows.find(x => x.id === 'S1'));
  no.els.asOff.onclick();
  await settle();
  assert.deepEqual(no.calls.map(c => c[0]), ['advStaff'], 'nothing was asked');
  assert.equal(no.els.asOff.disabled, false);
  assert.equal(row(no.db, 'S1').status, 'Active'); assert.deepEqual(no.toasts, []); assert.deepEqual(no.renders, []);

  const bad = page(GMO, { answer: fn => (fn === 'advStaffStatus' ? new Error('the database said no') : undefined) });
  await bad.open();
  bad.win.ONROW(bad.S.rows.find(x => x.id === 'S1'));
  bad.els.asOff.onclick();
  await settle();
  assert.deepEqual(bad.toasts, [['the database said no', true]]);
  assert.equal(bad.els.asOff.disabled, false, 'the button is alive again');
  assert.ok(!bad.drawers.includes('closed'), 'the card stays open'); assert.deepEqual(bad.renders, []);
});

test('THE PAGE: a row that is not hers to switch off opens nothing and says why; an Inactive one says who brings people back', async () => {
  const h = page(GMO);
  await h.open();
  for (const id of ['S4', 'S6', 'S8', 'S11', 'S14']) {
    h.toasts.length = 0;
    h.win.ONROW(h.S.rows.find(x => x.id === id));
    assert.deepEqual(h.toasts, [['Unaweza kumtoa Field Officer tu. Kwa mwingine yeyote tuma kwa HR / admin. / You may switch off a Field Officer only. For anyone else, send HR / admin.', true]], id);
  }
  h.toasts.length = 0;
  h.win.ONROW(h.S.rows.find(x => x.id === 'S5'));
  assert.deepEqual(h.toasts, [['Tayari Inactive. Kumrudisha (Active) ni kazi ya HR / admin. / Already Inactive. Bringing them back (Active) is for HR / admin.', true]]);
  h.win.ONROW(undefined);
  assert.deepEqual(h.drawers, [], 'no card was drawn for any of them');
  assert.deepEqual(h.calls.map(c => c[0]), ['advStaff'], 'and nothing was asked of the server');
});

test('THE PAGE DECIDES NOTHING: a reader is handed no card whatever the rows say, an editor keeps the form, and a contradictory answer is read as the narrower', async () => {
  const reader = page(MANAGER);
  await reader.open();
  assert.equal(reader.win.ONROW, null);
  assert.ok(!reader.win.HEAD.includes('Field Officer aliyeondoka kazini'), 'no second note');
  assert.match(reader.S.foot, / active · kusoma tu \/ read-only$/);

  const hr = page(HR);
  await hr.open();
  assert.equal(hr.win.ONROW, hr.win.advStaffForm, 'the people who change the registry open the whole card, as before');
  assert.ok(hr.win.HEAD.includes('id="newAdvStaff"') && !hr.win.HEAD.includes('Field Officer aliyeondoka kazini') && !hr.win.HEAD.includes('kusoma tu'));
  assert.match(hr.S.foot, / active$/);

  // rows that carry the mark without the server's word open nothing
  const forged = page(MANAGER, { answer: fn => (fn === 'advStaff' ? { canEdit: false, rows: [{ id: 'S1', name: 'ASHA ALI', role: 'Field Officer - KONGOWE', zone: 'DAR EAST', status: 'Active', canOff: true }], zones: ['DAR EAST'], count: 1, active: 1, total: 1 } : undefined) });
  await forged.open();
  assert.equal(forged.win.ONROW, null);
  for (const odd of [{ canDeactivate: 'yes' }, { canDeactivate: 1 }, { canDeactivate: {} }]) {
    const p = page(MANAGER, { answer: fn => (fn === 'advStaff' ? { canEdit: false, ...odd, rows: [], zones: [], count: 0, active: 0, total: 0 } : undefined) });
    await p.open();
    assert.equal(p.win.ONROW, null, 'only the word true is the server\'s yes: ' + JSON.stringify(odd));
  }
  // both said at once: the form, as an editor always had
  const both = page(HR, { answer: fn => (fn === 'advStaff' ? { canEdit: true, canDeactivate: true, rows: [], zones: [], count: 0, active: 0, total: 0, nextSerial: 1, year: '2026' } : undefined) });
  await both.open();
  assert.equal(both.win.ONROW, both.win.advStaffForm);
  assert.ok(!both.win.HEAD.includes('Field Officer aliyeondoka kazini'));
});

test('THE PAGE: the small card of a row the server did not mark cannot be opened by calling it with a row that says canOff false, null, or a word', async () => {
  const h = page(GMO);
  await h.open();
  for (const canOff of [false, null, undefined, 0, '']) {
    h.win.advStaffOff({ id: 'S4', name: 'DORA KIMARO', role: 'Credit Analyst', zone: 'DAR EAST', status: 'Active', canOff });
  }
  assert.deepEqual(h.drawers, []);
});

/* ---------------- the Settings box, the helper, and the words ---------------- */

test('THE SETTINGS BOX shows the default the server uses, sits with the staff-change roles, and says what the row does and does not give', async () => {
  const adm = read('public/mod/admin.js');
  const m = new RegExp("key:'" + KEY + "', label:'([^']+)', type:'text', dflt:'([^']*)',\\s+note:'([^']+)'").exec(adm);
  assert.ok(m, 'Settings has a box for ' + KEY);
  assert.equal(m[2], 'GMO', 'the box shows the default');
  // ... and the default shown is the one the server uses: with no row, a GMO holds the switch and nobody else does (held above); here, the word itself
  assert.match(read('api/_lib/portal-core.js'), /const ADV_STAFF_OFF_KEY = 'ADV_STAFF_DEACTIVATE_ROLES', ADV_STAFF_OFF_DEFAULT = 'GMO';/);
  assert.equal(m[1], 'Wadhifa wanaomtoa Field Officer wenyewe / Roles that switch off a Field Officer themselves');
  assert.match(m[3], /Blank = GMO; a dash \(-\) = nobody\.$/);
  assert.match(m[3], /They cannot bring anyone back or change a card/);
  assert.match(m[3], /Wazi = GMO; kistari \(-\) = hakuna\./);
  const at = adm.indexOf("key:'" + KEY + "'");
  assert.ok(at > adm.indexOf("id:'staffChanges'") && at < adm.indexOf("id:'recommendations'"), 'in the staff changes group, after its three rows');
  assert.ok(at > adm.indexOf("key:'STAFF_CHANGE_APPROVER_ROLES'"));
});

test('THE HELPER IS TAUGHT THE SAME RULE, in both languages: a card and a ready answer for the holders of HR staff data', async () => {
  const cards = read('api/_lib/claudian-cards-data.js'), faq = read('api/_lib/claudian-faq.js'), keys = read('api/_lib/claudian-faq-keys.js');
  const { CARDS } = await import('../api/_lib/claudian-cards-data.js');
  const card = CARDS.find(c => c.id === 'hr-staff-gmo-switch-off');
  assert.ok(card, 'the card is there');
  assert.deepEqual(card.tabs, ['advstaff']); assert.equal(card.where, 'web');
  assert.match(card.text, /a GMO .*switch off \(Inactive\) a Field Officer/);
  assert.match(card.text, /Bringing .*back/);
  assert.ok(cards.includes('hr-staff-gmo-switch-off') && faq.includes("id: 'staff-gmo-switch-off'") && keys.includes("'staff-gmo-switch-off'"));
  const fx = JSON.parse(read('test/fixtures/claudian-cards-questions.json'));
  assert.equal(fx.own['hr-staff-gmo-switch-off'].length, 12, 'twelve questions of its own, as every card has');
  const fq = JSON.parse(read('test/fixtures/claudian-faq-questions.json'));
  assert.ok(fq.entries['staff-gmo-switch-off'].direct.length >= 10 && fq.entries['staff-gmo-switch-off'].near.length >= 3);
  // the older card of the register no longer says that everybody else only reads
  const reg = CARDS.find(c => c.id === 'hr-staff-register');
  assert.ok(!/others get a read-only list\./.test(reg.text), 'the register card is not left saying a GMO can do nothing');
  assert.match(reg.text, /others get a read-only list, but a GMO may switch off a Field Officer\./);
  // WHO IS TOLD: the holders of the HR staff tab, in the portal, and nobody else (privacy as mechanism: the card and the ready answer carry the screen's name)
  const K2 = await import('../api/_lib/claudian-cards.js');
  const M2 = await import('../api/_lib/claudian-match.js');
  const { FAQ } = await import('../api/_lib/claudian-faq.js');
  const entry = FAQ.find(e => e.id === 'staff-gmo-switch-off');
  assert.ok(entry, 'the ready answer is there');
  assert.deepEqual(entry.tabs, ['advstaff']); assert.ok(!entry.call, 'not a phone answer');
  assert.equal(entry.sw.q, 'GMO anamtoaje Field Officer aliyeondoka kazini?'); assert.equal(entry.en.q, 'How does a GMO switch off a Field Officer who has left?');
  for (const a of [entry.sw.a, entry.en.a]) assert.ok(a.length <= 420, 'an answer of ' + a.length + ' characters');
  assert.match(entry.en.a, /tap the name of the Field Officer of your zone who has left, then the red Inactive button/);
  assert.match(entry.en.a, /a new sign-in to HOPE Calls with that staff ID is refused; their history is kept/);
  assert.match(entry.en.a, /Bringing someone back \(Active\) and every other change is done by MANAGEMENT or an admin\./);
  assert.match(entry.sw.a, /bofya jina la Field Officer wa zone yako aliyeondoka, kisha kitufe chekundu Inactive/);
  assert.match(entry.sw.a, /Kumrudisha \(Active\) na marekebisho mengine yote hufanywa na MANAGEMENT au admin\./);
  const GMO_WEB = { source: 'portal', allTabs: false, tabs: ['dashboard', 'advstaff', 'staffchg'], leader: false };
  const NO_TAB = { source: 'portal', allTabs: false, tabs: ['dashboard', 'staffchg'], leader: false };
  const PHONE_LEADER = { source: 'call', allTabs: false, tabs: [], leader: true };
  for (const q of ['GMO anamtoaje Field Officer aliyeondoka kazini?', 'How does a GMO switch off a Field Officer who has left?', 'nawezaje kumtoa field officer aliyeondoka', 'where is the red button to switch off a field officer']) {
    assert.equal(K2.pickCards(GMO_WEB, q)[0].id, 'hr-staff-gmo-switch-off', 'a GMO who holds the tab is sent the card first: ' + q);
    const m = M2.faqMatch(GMO_WEB, q);
    assert.equal(m.best && m.best.id, 'staff-gmo-switch-off', 'and the ready answer, with the AI off: ' + q);
    for (const who of [NO_TAB, PHONE_LEADER]) {
      assert.ok(!K2.pickCards(who, q).some(c => c.id === 'hr-staff-gmo-switch-off' || c.id === 'hr-staff-register'), 'a person without the tab is not sent the card: ' + q);
      const n = M2.faqMatch(who, q);
      assert.ok(!(n.best && n.best.id === 'staff-gmo-switch-off') && !n.near.some(x => x.id === 'staff-gmo-switch-off'), 'nor offered the ready answer: ' + q);
    }
  }
  // the staff-change answer keeps its own question for the same person: asking Hope Admin is a different road
  assert.equal(M2.faqMatch(GMO_WEB, 'How do I ask that a staff be moved to another team or switched off?').best.id, 'staff-change-ask');
  assert.equal(M2.faqMatch(GMO_WEB, 'Naombaje mfanyakazi ahamishwe timu au atolewe kazini?').best.id, 'staff-change-ask');
});

test('NOT A WORD OF THE WRITE-OFF is in what this change says: the notes, the refusals, the small card, the Settings box, the helper\'s card and answer', async () => {
  const core = read('api/_lib/portal-core.js');
  const a = core.indexOf('/* A GMO SWITCHES OFF A FIELD OFFICER WHO LEFT'), b = core.indexOf('/** HR\'s registry: everybody in the zones the viewer may see');
  assert.ok(a > 0 && b > a, 'the markers are found');
  const adm = read('public/mod/admin.js');
  const box = adm.slice(adm.indexOf('/* THE ONE CHANGE THAT WAITS FOR NOBODY'), adm.indexOf("id:'recommendations'"));
  const fn = ADV.slice(ADV.indexOf('/* A GMO\'S ONE BUTTON ON THE HR STAFF LIST'), ADV.indexOf('THE MINUTES / MB REQUEST'));
  assert.ok(box.length > 300 && fn.length > 1500);
  const { CARDS } = await import('../api/_lib/claudian-cards-data.js');
  const { FAQ } = await import('../api/_lib/claudian-faq.js');
  const ready = FAQ.find(e => e.id === 'staff-gmo-switch-off');
  const texts = { 'the server\'s rule and its words': core.slice(a, b), 'the Settings box': box, 'the small card': fn, 'the helper\'s card': CARDS.find(c => c.id === 'hr-staff-gmo-switch-off').text,
    'the register card': CARDS.find(c => c.id === 'hr-staff-register').text, 'the ready answer': [ready.sw.q, ready.sw.a, ready.en.q, ready.en.a].join(' ') };
  for (const [where, text] of Object.entries(texts)) assert.deepEqual(findWords(text, STAFF_WORDS), [], where + ' says a word of the write-off');
  const answers = [];
  for (const [user, id, status] of [[GMO, 'S5', 'Active'], [GMO, 'S4', 'Inactive'], [GMO, 'S3', 'Inactive'], [MANAGER, 'S1', 'Inactive']]) answers.push((await messageOf(off(mk(), user, id, status)))[1]);
  answers.push((await call(mk(), GMO, 'advStaff')).readOnlyNote);
  for (const text of answers) assert.deepEqual(findWords(text, STAFF_WORDS), [], 'a refusal or a note says a word of the write-off: ' + text.slice(0, 80));
  assert.equal(unesc('&lt;b&gt;'), '<b>');
});
