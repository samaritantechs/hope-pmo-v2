/* STAFF CHANGES -- the HR shift and inactivation workflow (handbook Part 263). The owner, 12 Dec 2026, the tasking, item 15:

     "HR shift/inactivation workflow, settings-configurable per role (manager within own teams; GMO same or request-out-of-zone;
      routes to Hope Admin for approval; GMO-over-manager-equivalent roles likewise)."

   Held here, through the real door (portalApi), with made-up people and made-up codes:
     - the pure rules (api/_lib/staff-change.js): how a Settings row of roles is read, how far a role reaches, who may decide, the team inside a registry role,
       what is wrong with a request before the book is read;
     - REACH: a manager reaches the active staff whose card names one of their own teams; a GMO reaches the whole zone (and may ask to move one OUT of it, flagged);
       the admin reaches every zone; a role named in neither Settings row cannot ask even with the tab; never the asker's own row, never an Inactive one;
     - ASK: one waiting request for one staff (checked, and held by the database's own index when two ask in the same second); every refusal writes nothing;
     - DECIDE: nothing changes in the registry before a yes; a yes changes exactly the boxes the owner's own staff script changes (the status for a switch-off,
       the role's team and the zone for a move) and never an access code or a team; the request is claimed FIRST so two approvers cannot both apply it; a registry
       that refuses puts the request back to waiting; a card that changed since the request is not moved on a stale reading;
     - THE DOOR: the five functions, the tab gates, the view-only wall, the audit list, no access code in any answer;
     - THE PAGE: the tab is wired everywhere a tab must be (NAV, MOD_OF, MGMT_ORDER, EXTRA_TABS, the Settings group), and nothing staff may read says a word of the write-off. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakeDb } from './fake-db.mjs';
import { findWords, STAFF_WORDS } from './staff-words.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const S = await import('../api/_lib/staff-change.js');
const { portalApi, PORTAL_FUNCTIONS } = await import('../api/_lib/portal-core.js');
const { AUDITED } = await import('../api/_lib/audit.js');
const { EXTRA_TABS } = await import('../api/_lib/auth.js');

const NOW = Date.parse('2026-12-21T09:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const iso = ms => new Date(ms).toISOString();
const FIVE = ['staffChangeMine', 'staffChangeAsk', 'staffChangeWithdraw', 'hopeAdminChanges', 'hopeAdminChangeDecide'];

/* ---------------- the made-up book ---------------- */

const team = (name, zone, gmo, manager) => ({ team: name, zone, team_code: 'TC-' + name + '-77', gmo, manager, opm: null, recovery: null, credit: null, expected: null, bike: null });
const TEAMS = () => [
  team('KONGOWE', 'DAR EAST', 'GRACE GMO', 'MUSA MANAGER'),
  team('MBEZI', 'DAR EAST', 'GRACE GMO', 'MUSA MANAGER'),
  team('TEGETA', 'DAR WEST', 'WANDA GMO', 'PETRO MANAGER'),
  team('NOZONE', null, null, null),
];
const person = (id, name, role, zone, status = 'Active') => ({ id, name, role, zone, status });
const REGISTRY = () => [
  person('S1', 'ASHA ALI', 'Field Officer - KONGOWE', 'DAR EAST'),
  person('S2', 'BAKARI JUMA', 'Field Officer - MBEZI', 'DAR EAST'),
  person('S3', 'CHRISTINA MOSHI', 'Field Officer - TEGETA', 'DAR WEST'),
  person('S4', 'DAUDI KIMARO', 'Credit Analyst', 'DAR EAST'),                      // a card that names no team
  person('S5', 'ELIZA NDOSI', 'Field Officer - KONGOWE', 'DAR EAST', 'Inactive'),   // already switched off
  person('S6', 'MUSA MANAGER', 'Manager - KONGOWE', 'DAR EAST'),                    // the manager's own row
  person('S7', 'FATUMA SALUM', 'Field Officer - OLDTEAM', 'DAR EAST'),              // a team Teams & Staff does not file
  person('S8', 'GRACE GMO', 'GMO', 'DAR EAST'),                                     // the GMO's own row
];
const CODES = () => [
  { code: 'ZQ-MGR-4471', name: 'MUSA MANAGER', role: 'MANAGER', teams: ['KONGOWE', 'MBEZI'], tabs: ['staffchg'] },
  { code: 'ZQ-GMO-3310', name: 'GRACE GMO', role: 'GMO', teams: ['KONGOWE', 'MBEZI'], tabs: ['staffchg'] },
  { code: 'ZQ-HR-2208', name: 'AN HR CLERK', role: 'HR', teams: null, tabs: ['hopeadmin'] },
];
const SECRETS = ['ZQ-MGR-4471', 'ZQ-GMO-3310', 'ZQ-HR-2208', 'ZQ-ADM-9001', 'TC-KONGOWE-77', 'TC-MBEZI-77', 'TC-TEGETA-77', 'TC-NOZONE-77'];

const ADMIN = { code: 'ZQ-ADM-9001', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'hopeadmin', 'staffchg'], allTabs: true };
const MANAGER = { code: 'ZQ-MGR-4471', name: 'MUSA MANAGER', role: 'MANAGER', teams: ['KONGOWE', 'MBEZI'], tabs: ['staffchg'] };
const MANAGER_B = { code: 'ZQ-MGR-5582', name: 'PETRO MANAGER', role: 'MANAGER', teams: ['TEGETA'], tabs: ['staffchg'] };
const GMO = { code: 'ZQ-GMO-3310', name: 'GRACE GMO', role: 'GMO', teams: ['KONGOWE', 'MBEZI'], tabs: ['staffchg'] };
const HR = { code: 'ZQ-HR-2208', name: 'AN HR CLERK', role: 'HR', teams: null, tabs: ['hopeadmin'] };                // holds Hope Admin only
const OFFICER = { code: 'ZQ-FO-1100', name: 'A FIELD OFFICER', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['staffchg'] };   // the tab was ticked, the role is named in neither row
const NOTAB = { code: 'ZQ-NT-0001', name: 'NO TAB', role: 'MANAGER', teams: ['KONGOWE'], tabs: [] };
const VIEW = { code: 'ZQ-VW-0002', name: 'THE VIEWER', role: 'MANAGEMENT', teams: null, tabs: ['hopeadmin', 'staffchg', 'settings'], readOnly: true };

const mk = (over = {}, opts = {}) => fakeDb({ settings: [], teams: TEAMS(), access_codes: CODES(), staff_registry: REGISTRY(), staff_change_requests: [], audit_log: [], ...over }, opts);
const setting = (key, value) => ({ key, value });
let seq = 0;
const request = (o = {}) => ({ id: 'R' + (++seq), created_at: iso(NOW - DAY), kind: 'off', staff_id: 'S1', staff_name: 'ASHA ALI', staff_role: 'Field Officer - KONGOWE', staff_zone: 'DAR EAST',
  to_team: null, to_zone: null, out_of_zone: false, reason: 'Left the company', asked_by: 'MUSA MANAGER', asked_role: 'MANAGER', status: 'pending',
  decided_by: null, decided_at: null, decision_note: null, before_role: null, before_zone: null, before_status: null, ...o });
const call = (db, user, fn, args = {}, at = NOW) => portalApi(db, user, fn, args, at);
const refused = (p, status, re) => assert.rejects(p, e => { assert.equal(e.status, status, String(e.message)); if (re) assert.match(e.message, re); return true; });
const snap = (db, names) => JSON.stringify(names.map(n => db._dump(n)));
const BEYOND = ['teams', 'access_codes'];                       // what a decision may never reach
const row = (db, id) => db._dump('staff_registry').find(r => r.id === id);
const reqRow = (db, id) => db._dump('staff_change_requests').find(r => r.id === id);

/* ---------------- the pure rules ---------------- */

test('ROLEWORDS: a Settings row is a comma list read whole, in any case, with any separator, and never a blank', () => {
  assert.deepEqual(S.roleWords('Manager, field-officer ,, GMO'), ['MANAGER', 'FIELD OFFICER', 'GMO']);
  assert.deepEqual(S.roleWords(''), []);
  assert.deepEqual(S.roleWords(null), []);
  assert.deepEqual(S.roleWords(undefined), []);
  assert.deepEqual(S.roleWords(' , ,'), []);
  assert.deepEqual(S.roleWords('Field   Officer'), ['FIELD OFFICER'], 'a run of blanks is one blank');
});

test('LEVELOF: a manager reaches their teams, a GMO their zone, the admin every zone; a role in neither row reaches nobody; both rows read as the wider', () => {
  const lv = (role, admin = false, zoneRoles = 'GMO', teamRoles = 'MANAGER') => S.levelOf({ role, admin, zoneRoles, teamRoles });
  assert.equal(lv('MANAGER'), 'team');
  assert.equal(lv('manager'), 'team', 'any case');
  assert.equal(lv('GMO'), 'zone');
  assert.equal(lv('Gmo'), 'zone');
  assert.equal(lv('FIELD OFFICER'), null);
  assert.equal(lv(''), null);
  assert.equal(lv(null), null);
  assert.equal(lv('', true), 'zone', 'the admin reads as the widest, whatever their role says');
  assert.equal(lv('FIELD OFFICER', true), 'zone');
  assert.equal(lv('GMO', false, 'GMO', 'GMO'), 'zone', 'a role named in both rows reads as the wider');
  assert.equal(lv('ASSISTANT MANAGER'), null, 'a role that only CONTAINS a listed word is not that role: the rows are matched whole');
  assert.equal(lv('GMOS'), null);
  assert.equal(lv('OPM', false, 'GMO, REGIONAL HEAD', 'MANAGER, OPM'), 'team');
  assert.equal(lv('regional head', false, 'GMO, REGIONAL HEAD', 'MANAGER, OPM'), 'zone', 'GMO-equivalent: a role the owner names in the zone row');
});

test('CANDECIDE: the admin, or a role the third row names; a blank row is the admin alone', () => {
  assert.equal(S.canDecide({ role: 'ADMIN', admin: true, approverRoles: '' }), true);
  assert.equal(S.canDecide({ role: 'HR', admin: false, approverRoles: '' }), false);
  assert.equal(S.canDecide({ role: 'HR', admin: false, approverRoles: 'HR, Finance' }), true);
  assert.equal(S.canDecide({ role: 'hr', admin: false, approverRoles: 'HR' }), true);
  assert.equal(S.canDecide({ role: 'HR ASSISTANT', admin: false, approverRoles: 'HR' }), false, 'matched whole');
  assert.equal(S.canDecide({ role: '', admin: false, approverRoles: 'HR' }), false);
  assert.equal(S.canDecide({ role: null, admin: false, approverRoles: null }), false);
});

test('TEAMOFROLE: the team is the text after " - " in a registry role; a role with none names no team', () => {
  assert.equal(S.teamOfRole('Field Officer - KONGOWE'), 'KONGOWE');
  assert.equal(S.teamOfRole('Field Officer -   MBEZI  '), 'MBEZI');
  assert.equal(S.teamOfRole('Field Officer'), null);
  assert.equal(S.teamOfRole('Field Officer - '), null);
  assert.equal(S.teamOfRole('Field-Officer'), null, 'a hyphen inside a word is not the separator');
  assert.equal(S.teamOfRole(''), null);
  assert.equal(S.teamOfRole(null), null);
  assert.equal(S.teamOfRole('Credit - DAR - EAST'), 'DAR - EAST', 'the first " - " is the separator, the same cut the registry writer makes');
});

test('CLEANTEXT AND ASKPROBLEM: a reason is a few words on one line; the shape is checked before the book is read', () => {
  assert.equal(S.cleanText('  Left   the\n company  '), 'Left the company');
  assert.equal(S.cleanText(null), '');
  assert.equal(S.cleanText('x'.repeat(500)).length, S.STAFF_CHANGE_TEXT_MAX);
  assert.equal(S.askProblem({ kind: 'off', reason: 'Left the company' }), null);
  assert.equal(S.askProblem({ kind: 'move', reason: 'abc' }), null, 'three letters is the least');
  assert.match(S.askProblem({ kind: 'move', reason: 'ab' }), /sababu/);
  assert.match(S.askProblem({ kind: 'move', reason: '   ' }), /sababu/);
  assert.match(S.askProblem({ kind: 'promote', reason: 'Good work' }), /kitendo/, 'only move and off exist: a promotion is another order');
  assert.match(S.askProblem({ kind: '', reason: 'Good work' }), /kitendo/);
  assert.deepEqual(S.STAFF_CHANGE_KINDS, ['off', 'move']);
  assert.deepEqual(S.STAFF_CHANGE_STATUSES, ['pending', 'approved', 'declined', 'withdrawn']);
});

test('THE DEFAULTS ARE THE OWNER\'S READING, AND THE FILE THEY NEED IS NAMED: manager within own teams, GMO across the zone, the admin alone decides', async () => {
  assert.equal(S.STAFF_CHANGE_TEAM_KEY, 'STAFF_CHANGE_TEAM_ROLES');
  assert.equal(S.STAFF_CHANGE_TEAM_DEFAULT, 'MANAGER');
  assert.equal(S.STAFF_CHANGE_ZONE_KEY, 'STAFF_CHANGE_ZONE_ROLES');
  assert.equal(S.STAFF_CHANGE_ZONE_DEFAULT, 'GMO');
  assert.equal(S.STAFF_CHANGE_APPROVER_KEY, 'STAFF_CHANGE_APPROVER_ROLES');
  assert.equal(S.STAFF_CHANGE_APPROVER_DEFAULT, '');
  assert.deepEqual(S.STAFF_CHANGE_KEYS, ['STAFF_CHANGE_TEAM_ROLES', 'STAFF_CHANGE_ZONE_ROLES', 'STAFF_CHANGE_APPROVER_ROLES']);
  for (const w of [S.STAFF_CHANGE_NOLEVEL, S.STAFF_CHANGE_DECIDE_WHO]) {
    assert.match(w, / \/ /, 'both languages, as every refusal here');
    assert.match(w, /Settings/);
  }
  const file = new URL('../' + S.STAFF_CHANGE_FILE, import.meta.url);
  assert.ok(fs.existsSync(file), S.STAFF_CHANGE_FILE + ' is not in the repository');
  const sql = fs.readFileSync(file, 'utf8');
  assert.match(sql, /create table if not exists public\.staff_change_requests/);
  assert.match(sql, /create unique index if not exists staff_change_requests_one_waiting on public\.staff_change_requests \(staff_id\) where status = 'pending'/, 'one waiting request for one staff is the database\'s rule too');
  assert.match(sql, /-- END OF RUN-ME-126/);
});

/* ---------------- who reaches whom ---------------- */

test('STAFFCHANGEMINE: a manager reaches the active staff whose card names one of their own teams, and nobody else', async () => {
  const r = await call(mk(), MANAGER, 'staffChangeMine');
  assert.equal(r.level, 'team');
  assert.equal(r.canAsk, true);
  assert.equal(r.ready, true);
  assert.equal(r.note, null);
  assert.deepEqual(r.staff.map(x => x.id), ['S1', 'S2'], 'the manager\'s own row, an Inactive one, another team\'s, a card with no team and a team the book does not file are all out of reach');
  assert.deepEqual(r.staff.map(x => x.team), ['KONGOWE', 'MBEZI']);
  assert.deepEqual(r.teams, [{ team: 'KONGOWE', zone: 'DAR EAST', out: false }, { team: 'MBEZI', zone: 'DAR EAST', out: false }], 'a manager may move a staff only between their own teams');
  assert.deepEqual(r.noZoneTeams, []);
  const b = await call(mk(), MANAGER_B, 'staffChangeMine');
  assert.deepEqual(b.staff.map(x => x.id), ['S3']);
  assert.deepEqual(b.teams.map(t => t.team), ['TEGETA']);
});

test('STAFFCHANGEMINE: a GMO reaches the whole zone, a card with no team included; every team is offered and the ones outside the zone are marked', async () => {
  const r = await call(mk(), GMO, 'staffChangeMine');
  assert.equal(r.level, 'zone');
  assert.deepEqual(r.staff.map(x => x.id), ['S1', 'S2', 'S4', 'S7', 'S6'], 'the zone\'s active staff by name, never the GMO\'s own row, never another zone\'s, never an Inactive one');
  assert.deepEqual(r.staff.map(x => x.team), ['KONGOWE', 'MBEZI', null, null, 'KONGOWE'], 'a card with no team, or a team the book does not file, has no team to show');
  assert.deepEqual(r.teams, [{ team: 'KONGOWE', zone: 'DAR EAST', out: false }, { team: 'MBEZI', zone: 'DAR EAST', out: false }, { team: 'TEGETA', zone: 'DAR WEST', out: true }]);
  assert.deepEqual(r.noZoneTeams, ['NOZONE'], 'a team with no zone cannot be chosen, and the screen says which');
});

test('STAFFCHANGEMINE: the admin reaches every active staff of every zone and no team is ever outside theirs', async () => {
  const r = await call(mk(), ADMIN, 'staffChangeMine');
  assert.equal(r.level, 'zone');
  assert.deepEqual(r.staff.map(x => x.id), ['S1', 'S2', 'S3', 'S4', 'S7', 'S8', 'S6']);
  assert.ok(r.teams.every(t => t.out === false));
});

test('STAFFCHANGEMINE: a role named in neither Settings row cannot ask, even with the tab ticked: it is told so and handed nobody', async () => {
  const r = await call(mk(), OFFICER, 'staffChangeMine');
  assert.equal(r.level, null);
  assert.equal(r.canAsk, false);
  assert.deepEqual(r.staff, []);
  assert.equal(r.note, S.STAFF_CHANGE_NOLEVEL);
  await refused(call(mk(), OFFICER, 'staffChangeAsk', { key: 'S1', what: 'off', reason: 'Left the company' }), 403, /not set to ask|haujaruhusiwa/);
});

test('SETTINGS: the roles are the owner\'s to name; "GMO-equivalent" is a role in the zone row, "manager-equivalent" one in the team row; a blank box is the default', async () => {
  const RH = { code: 'ZQ-RH-1', name: 'THE REGIONAL HEAD', role: 'Regional Head', teams: ['KONGOWE', 'MBEZI'], tabs: ['staffchg'] };
  const OPM = { code: 'ZQ-OPM-1', name: 'AN OPM', role: 'OPM', teams: ['MBEZI'], tabs: ['staffchg'] };
  assert.equal((await call(mk(), RH, 'staffChangeMine')).level, null, 'nobody is a GMO-equivalent until the owner says so');
  const z = await call(mk({ settings: [setting('STAFF_CHANGE_ZONE_ROLES', 'GMO, regional-head')] }), RH, 'staffChangeMine');
  assert.equal(z.level, 'zone');
  assert.deepEqual(z.staff.map(x => x.id), ['S1', 'S2', 'S4', 'S7', 'S8', 'S6'], 'the same reach a GMO has: the zone');
  assert.ok(z.teams.some(t => t.team === 'TEGETA' && t.out), 'and the same right to ask for a move out of it');
  const t = await call(mk({ settings: [setting('STAFF_CHANGE_TEAM_ROLES', 'manager, OPM')] }), OPM, 'staffChangeMine');
  assert.equal(t.level, 'team');
  assert.deepEqual(t.staff.map(x => x.id), ['S2']);
  for (const blank of ['', '   ']) {
    const db = mk({ settings: [setting('STAFF_CHANGE_TEAM_ROLES', blank), setting('STAFF_CHANGE_ZONE_ROLES', blank)] });
    assert.equal((await call(db, MANAGER, 'staffChangeMine')).level, 'team', 'a blank box is the default shown, never "nobody"');
    assert.equal((await call(db, GMO, 'staffChangeMine')).level, 'zone');
  }
  const narrowed = mk({ settings: [setting('STAFF_CHANGE_TEAM_ROLES', 'OPM')] });
  assert.equal((await call(narrowed, MANAGER, 'staffChangeMine')).level, null, 'a typed row REPLACES the default: the owner narrows the right by naming only who they want');
});

test('STAFFCHANGEMINE: a staff who already has a request waiting is flagged, for the asker as theirs and for anybody else as a plain wait', async () => {
  const db = mk({ staff_change_requests: [request({ id: 'RW', staff_id: 'S1', asked_by: 'MUSA MANAGER' })] });
  const mine = await call(db, MANAGER, 'staffChangeMine');
  assert.deepEqual(mine.staff.find(x => x.id === 'S1'), { id: 'S1', name: 'ASHA ALI', role: 'Field Officer - KONGOWE', zone: 'DAR EAST', team: 'KONGOWE', waiting: true, waitingMine: true });
  assert.equal(mine.staff.find(x => x.id === 'S2').waiting, false);
  assert.equal(mine.waiting, 1);
  const other = await call(db, GMO, 'staffChangeMine');
  const s1 = other.staff.find(x => x.id === 'S1');
  assert.equal(s1.waiting, true);
  assert.equal(s1.waitingMine, false, 'it is the manager\'s request, not the GMO\'s: the GMO is not offered to take it back');
  assert.equal(other.waiting, 0);
});

test('STAFFCHANGEMINE: a person\'s own requests are listed newest first with what was answered', async () => {
  const db = mk({ staff_change_requests: [
    request({ id: 'R-old', created_at: iso(NOW - 9 * DAY), staff_id: 'S2', staff_name: 'BAKARI JUMA', status: 'approved', decided_by: 'THE ADMIN', decided_at: iso(NOW - 8 * DAY) }),
    request({ id: 'R-new', created_at: iso(NOW - 1 * DAY), staff_id: 'S1', status: 'declined', decided_by: 'THE ADMIN', decided_at: iso(NOW - 12 * 3600 * 1000), decision_note: 'Not yet: the month is not closed' }),
    request({ id: 'R-else', created_at: iso(NOW - 2 * DAY), staff_id: 'S4', asked_by: 'GRACE GMO', asked_role: 'GMO' }),
  ] });
  const r = await call(db, MANAGER, 'staffChangeMine');
  assert.deepEqual(r.mine.map(x => x.id), ['R-new', 'R-old'], 'only the manager\'s own, the newest on top');
  assert.equal(r.mine[0].decision_note, 'Not yet: the month is not closed');
  assert.equal(r.waiting, 0, 'both are answered');
});

test('STAFFCHANGEMINE: before RUN-ME-126 the screen says so and names the file, and still lists the staff', async () => {
  const r = await call(mk({}, { missingTables: ['staff_change_requests'] }), MANAGER, 'staffChangeMine');
  assert.equal(r.ready, false);
  assert.match(r.note, /RUN-ME-126-staff-change-requests\.sql/);
  assert.deepEqual(r.staff.map(x => x.id), ['S1', 'S2']);
  assert.deepEqual(r.mine, []);
});

test('STAFFCHANGEMINE: before the staff registry is there the screen says so (the registry\'s own file) and lists nobody', async () => {
  const r = await call(mk({}, { missingTables: ['staff_registry'] }), MANAGER, 'staffChangeMine');
  assert.equal(r.ready, false);
  assert.match(r.note, /RUN-ME-044/);
  assert.deepEqual(r.staff, []);
});

/* ---------------- asking ---------------- */

test('ASK: a manager asks to switch a staff off; ONE row is written, it waits, and nothing else in the book moves', async () => {
  const db = mk();
  const before = snap(db, ['staff_registry', ...BEYOND]);
  const r = await call(db, MANAGER, 'staffChangeAsk', { key: 'S1', what: 'off', reason: '  Left   the company, the team confirmed it  ' });
  assert.deepEqual(r, { kind: 'off', staff: 'ASHA ALI', toTeam: null, outOfZone: false, status: 'pending' });
  const rows = db._dump('staff_change_requests');
  assert.equal(rows.length, 1);
  const q = rows[0];
  assert.deepEqual({ kind: q.kind, staff_id: q.staff_id, staff_name: q.staff_name, staff_role: q.staff_role, staff_zone: q.staff_zone, to_team: q.to_team, to_zone: q.to_zone,
    out_of_zone: q.out_of_zone, reason: q.reason, asked_by: q.asked_by, asked_role: q.asked_role, status: q.status },
  { kind: 'off', staff_id: 'S1', staff_name: 'ASHA ALI', staff_role: 'Field Officer - KONGOWE', staff_zone: 'DAR EAST', to_team: null, to_zone: null,
    out_of_zone: false, reason: 'Left the company, the team confirmed it', asked_by: 'MUSA MANAGER', asked_role: 'MANAGER', status: 'pending' }, 'the card is copied as it stood, the reason is one clean line');
  assert.equal(snap(db, ['staff_registry', ...BEYOND]), before, 'a request changes NOTHING in the registry, the teams or the access codes');
  const log = db._dump('audit_log').find(a => a.action === 'staffChangeAsk');
  assert.ok(log && log.ok === true && log.actor_name === 'MUSA MANAGER', 'the write is on the record');
  assert.ok(!/ASHA|Left the company/.test(String(log.subject || '')) || /key=S1/.test(String(log.subject)), 'the record names the staff by id');
});

test('ASK: a manager asks to move a staff to another of their own teams; the team is read as Teams & Staff files it, and the zone is that team\'s', async () => {
  const db = mk();
  const r = await call(db, MANAGER, 'staffChangeAsk', { key: 'S1', what: 'move', team: ' mbezi ', reason: 'Their home is near there' });
  assert.deepEqual(r, { kind: 'move', staff: 'ASHA ALI', toTeam: 'MBEZI', outOfZone: false, status: 'pending' });
  const q = db._dump('staff_change_requests')[0];
  assert.equal(q.to_team, 'MBEZI');
  assert.equal(q.to_zone, 'DAR EAST');
  assert.equal(q.out_of_zone, false);
});

test('ASK: a GMO may ask to move a staff OUT of the zone, to any team; the request says so, and Hope Admin sees the flag', async () => {
  const db = mk();
  const r = await call(db, GMO, 'staffChangeAsk', { key: 'S1', what: 'move', team: 'TEGETA', reason: 'The other zone is short of officers' });
  assert.equal(r.outOfZone, true);
  const q = db._dump('staff_change_requests')[0];
  assert.deepEqual({ to_team: q.to_team, to_zone: q.to_zone, out_of_zone: q.out_of_zone, asked_role: q.asked_role }, { to_team: 'TEGETA', to_zone: 'DAR WEST', out_of_zone: true, asked_role: 'GMO' });
  const list = await call(db, ADMIN, 'hopeAdminChanges');
  assert.equal(list.pending.length, 1);
  assert.equal(list.pending[0].out_of_zone, true);
  const inZone = await call(mk(), GMO, 'staffChangeAsk', { key: 'S1', what: 'move', team: 'MBEZI', reason: 'Closer to home' });
  assert.equal(inZone.outOfZone, false, 'a move inside the zone is not flagged');
});

test('ASK: a GMO\'s card with no team, and one naming a team the book does not file, can be switched off or given a team', async () => {
  const db = mk();
  await call(db, GMO, 'staffChangeAsk', { key: 'S4', what: 'off', reason: 'Resigned last week' });
  await call(db, GMO, 'staffChangeAsk', { key: 'S7', what: 'move', team: 'KONGOWE', reason: 'Their old team was closed' });
  assert.deepEqual(db._dump('staff_change_requests').map(q => [q.staff_id, q.kind, q.to_team]), [['S4', 'off', null], ['S7', 'move', 'KONGOWE']]);
});

test('ASK: the admin may ask for anything, in any zone, and a move is never "out of the zone" for them', async () => {
  const db = mk();
  const r = await call(db, ADMIN, 'staffChangeAsk', { key: 'S3', what: 'move', team: 'KONGOWE', reason: 'Head office decision' });
  assert.equal(r.outOfZone, false);
  await call(db, ADMIN, 'staffChangeAsk', { key: 'S8', what: 'off', reason: 'Head office decision' });
  assert.equal(db._dump('staff_change_requests').length, 2, 'even the admin\'s ask WAITS: nothing is applied by asking');
});

test('ASK: every refusal says why in both languages and writes nothing', async () => {
  const cases = [
    ['a staff on another team', MANAGER, { key: 'S3', what: 'off', reason: 'Left the company' }, 403, /not on one of your teams|timu zako/],
    ['a card with no team, for a manager', MANAGER, { key: 'S4', what: 'off', reason: 'Left the company' }, 403, /names no team/],
    ['a team the book does not file, for a manager', MANAGER, { key: 'S7', what: 'off', reason: 'Left the company' }, 403, /names no team/],
    ['the asker\'s own row', MANAGER, { key: 'S6', what: 'off', reason: 'Left the company' }, 403, /cannot ask for a change to yourself/],
    ['the GMO\'s own row', GMO, { key: 'S8', what: 'off', reason: 'Left the company' }, 403, /cannot ask for a change to yourself/],
    ['another zone, for a GMO', GMO, { key: 'S3', what: 'off', reason: 'Left the company' }, 403, /zone DAR WEST/],
    ['a staff already Inactive', MANAGER, { key: 'S5', what: 'off', reason: 'Left the company' }, 400, /already Inactive/],
    ['a staff that is not in the registry', MANAGER, { key: 'S99', what: 'off', reason: 'Left the company' }, 400, /no longer in the registry/],
    ['no staff chosen', MANAGER, { key: '', what: 'off', reason: 'Left the company' }, 400, /Choose a staff/],
    ['no action', MANAGER, { key: 'S1', what: '', reason: 'Left the company' }, 400, /Choose the action/],
    ['an action that does not exist', MANAGER, { key: 'S1', what: 'promote', reason: 'Left the company' }, 400, /Choose the action/],
    ['no reason', MANAGER, { key: 'S1', what: 'off', reason: '' }, 400, /short reason/],
    ['a two-letter reason', MANAGER, { key: 'S1', what: 'off', reason: 'ok' }, 400, /short reason/],
    ['a move with no team', MANAGER, { key: 'S1', what: 'move', team: '', reason: 'Closer to home' }, 400, /not on Teams & Staff/],
    ['a move to a team that does not exist', MANAGER, { key: 'S1', what: 'move', team: 'ATLANTIS', reason: 'Closer to home' }, 400, /not on Teams & Staff/],
    ['a manager moving a staff to a team that is not theirs', MANAGER, { key: 'S1', what: 'move', team: 'TEGETA', reason: 'Closer to home' }, 403, /do not have access to team TEGETA/],
    ['a move to the team they are already on', MANAGER, { key: 'S1', what: 'move', team: 'KONGOWE', reason: 'Closer to home' }, 400, /already on that team/],
    ['a move to a team that has no zone (GMO)', GMO, { key: 'S1', what: 'move', team: 'NOZONE', reason: 'Closer to home' }, 400, /no zone/],
    ['a move to a team that has no zone (admin)', ADMIN, { key: 'S1', what: 'move', team: 'NOZONE', reason: 'Closer to home' }, 400, /no zone/],
  ];
  for (const [what, user, args, status, re] of cases) {
    const db = mk();
    const before = snap(db, ['staff_registry', 'staff_change_requests', ...BEYOND]);
    await refused(call(db, user, 'staffChangeAsk', args), status, re);
    assert.equal(snap(db, ['staff_registry', 'staff_change_requests', ...BEYOND]), before, 'refused, so nothing was written: ' + what);
  }
});

test('ASK: ONE request waits for one staff at a time, whoever asks; once it is answered or taken back, a new one may be asked', async () => {
  const db = mk();
  await call(db, MANAGER, 'staffChangeAsk', { key: 'S1', what: 'off', reason: 'Left the company' });
  await refused(call(db, MANAGER, 'staffChangeAsk', { key: 'S1', what: 'move', team: 'MBEZI', reason: 'Closer to home' }), 400, /already waiting/);
  await refused(call(db, GMO, 'staffChangeAsk', { key: 'S1', what: 'off', reason: 'Same staff, the GMO asks too' }), 400, /already waiting/);
  assert.equal(db._dump('staff_change_requests').length, 1);
  const id = db._dump('staff_change_requests')[0].id;
  await call(db, MANAGER, 'staffChangeWithdraw', { key: id });
  await call(db, GMO, 'staffChangeAsk', { key: 'S1', what: 'move', team: 'MBEZI', reason: 'Closer to home' });
  assert.deepEqual(db._dump('staff_change_requests').map(q => q.status), ['withdrawn', 'pending']);
  const db2 = mk({ staff_change_requests: [request({ id: 'RD', staff_id: 'S2', staff_name: 'BAKARI JUMA', status: 'declined', decided_by: 'THE ADMIN', decided_at: iso(NOW - DAY), decision_note: 'No' })] });
  await call(db2, MANAGER, 'staffChangeAsk', { key: 'S2', what: 'off', reason: 'Asking again with more facts' });
  assert.equal(db2._dump('staff_change_requests').filter(q => q.status === 'pending').length, 1, 'a declined request does not bar a new one');
});

test('ASK: two people asking in the same second, past the screen\'s own check, are stopped by the database\'s index and told the same plain thing', async () => {
  const real = mk();
  const racing = { ...real, from(name) {
    const q = real.from(name);
    if (name === 'staff_change_requests') {
      const ins = q.insert.bind(q);
      q.insert = rows => { ins(rows); q.rejectWith = { code: '23505', message: 'duplicate key value violates unique constraint "staff_change_requests_one_waiting"' }; return q; };
    }
    return q;
  } };
  await refused(call(racing, MANAGER, 'staffChangeAsk', { key: 'S1', what: 'off', reason: 'Left the company' }), 400, /already waiting/);
  assert.deepEqual(real._dump('staff_change_requests'), []);
});

test('ASK: before RUN-ME-126 an ask is refused by name of the file, and writes nothing', async () => {
  const db = mk({}, { missingTables: ['staff_change_requests'] });
  await refused(call(db, MANAGER, 'staffChangeAsk', { key: 'S1', what: 'off', reason: 'Left the company' }), 400, /RUN-ME-126-staff-change-requests\.sql/);
  assert.deepEqual(db._dump('staff_registry'), REGISTRY());
});

/* ---------------- taking a request back ---------------- */

test('WITHDRAW: the person who asked takes their own waiting request back; the row stays, marked taken back', async () => {
  const db = mk({ staff_change_requests: [request({ id: 'RA', staff_id: 'S1' })] });
  const r = await call(db, MANAGER, 'staffChangeWithdraw', { key: 'RA' }, NOW);
  assert.deepEqual(r, { id: 'RA', status: 'withdrawn' });
  const q = reqRow(db, 'RA');
  assert.deepEqual({ status: q.status, decided_by: q.decided_by, decided_at: q.decided_at }, { status: 'withdrawn', decided_by: 'MUSA MANAGER', decided_at: iso(NOW) });
  assert.equal(row(db, 'S1').status, 'Active', 'nothing in the registry moved');
});

test('WITHDRAW: nobody takes back another person\'s request, an answered one, one that is not there; and nothing is written by a refusal', async () => {
  const db = mk({ staff_change_requests: [
    request({ id: 'RA', staff_id: 'S1' }),
    request({ id: 'RB', staff_id: 'S2', staff_name: 'BAKARI JUMA', status: 'approved', decided_by: 'THE ADMIN', decided_at: iso(NOW - DAY) }),
  ] });
  const before = snap(db, ['staff_change_requests', 'staff_registry']);
  await refused(call(db, GMO, 'staffChangeWithdraw', { key: 'RA' }), 403, /only your own/);
  await refused(call(db, MANAGER, 'staffChangeWithdraw', { key: 'RB' }), 400, /already been dealt with/);
  await refused(call(db, MANAGER, 'staffChangeWithdraw', { key: 'RZ' }), 400, /not there/);
  await refused(call(db, MANAGER, 'staffChangeWithdraw', { key: '' }), 400, /id is required/);
  assert.equal(snap(db, ['staff_change_requests', 'staff_registry']), before);
});

/* ---------------- the Hope Admin card ---------------- */

test('HOPEADMINCHANGES: what waits (the oldest first) and the last two months\' answers (the newest first); older ones drop out', async () => {
  const db = mk({ staff_change_requests: [
    request({ id: 'P-late', created_at: iso(NOW - 1 * DAY), staff_id: 'S2', staff_name: 'BAKARI JUMA' }),
    request({ id: 'P-early', created_at: iso(NOW - 6 * DAY), staff_id: 'S1' }),
    request({ id: 'D-10', created_at: iso(NOW - 12 * DAY), staff_id: 'S3', status: 'approved', decided_by: 'THE ADMIN', decided_at: iso(NOW - 10 * DAY) }),
    request({ id: 'D-5', created_at: iso(NOW - 7 * DAY), staff_id: 'S4', status: 'withdrawn', decided_by: 'MUSA MANAGER', decided_at: iso(NOW - 5 * DAY) }),
    request({ id: 'D-70', created_at: iso(NOW - 72 * DAY), staff_id: 'S6', status: 'declined', decided_by: 'THE ADMIN', decided_at: iso(NOW - 70 * DAY), decision_note: 'Old' }),
  ] });
  const r = await call(db, ADMIN, 'hopeAdminChanges');
  assert.equal(r.ready, true);
  assert.equal(r.keepDays, S.STAFF_CHANGE_KEEP_DAYS);
  assert.deepEqual(r.pending.map(x => x.id), ['P-early', 'P-late'], 'the longest wait is on top');
  assert.deepEqual(r.decided.map(x => x.id), ['D-5', 'D-10'], 'the newest answer first; one answered 70 days ago is out of the window');
  assert.equal(r.canDecide, true);
});

test('HOPEADMINCHANGES: who sees buttons: the admin, a role the third row names; never a role that may only ask, never a view-only code', async () => {
  const withHr = mk({ settings: [setting('STAFF_CHANGE_APPROVER_ROLES', 'HR, Finance')] });
  assert.equal((await call(withHr, HR, 'hopeAdminChanges')).canDecide, true);
  assert.equal((await call(mk(), HR, 'hopeAdminChanges')).canDecide, false, 'the third row is blank: the admin alone');
  assert.equal((await call(mk(), ADMIN, 'hopeAdminChanges')).canDecide, true);
  const gmoAtHopeAdmin = { ...GMO, tabs: ['staffchg', 'hopeadmin'] };
  assert.equal((await call(mk(), gmoAtHopeAdmin, 'hopeAdminChanges')).canDecide, false, 'a GMO who is let into Hope Admin to read can still not decide: asking is not approving');
  assert.equal((await call(mk(), VIEW, 'hopeAdminChanges')).canDecide, false, 'a view-only code reads the card and is handed no button');
});

test('HOPEADMINCHANGES: before RUN-ME-126 the card says so and names the file', async () => {
  const r = await call(mk({}, { missingTables: ['staff_change_requests'] }), ADMIN, 'hopeAdminChanges');
  assert.equal(r.ready, false);
  assert.match(r.note, /RUN-ME-126-staff-change-requests\.sql/);
  assert.deepEqual([r.pending, r.decided], [[], []]);
});

/* ---------------- deciding ---------------- */

test('DECIDE, A YES TO A SWITCH-OFF: the staff becomes Inactive, the role and zone stay, the request keeps what the card said, and nothing else moves', async () => {
  const db = mk({ staff_change_requests: [request({ id: 'RA', kind: 'off', staff_id: 'S1' })] });
  const beyond = snap(db, BEYOND);
  const r = await call(db, ADMIN, 'hopeAdminChangeDecide', { key: 'RA', what: 'approve', note: '' });
  assert.deepEqual(r, { id: 'RA', status: 'approved', changed: ['status'] });
  assert.deepEqual(row(db, 'S1'), { id: 'S1', name: 'ASHA ALI', role: 'Field Officer - KONGOWE', zone: 'DAR EAST', status: 'Inactive', updated_by: 'THE ADMIN', updated_at: iso(NOW) });
  const q = reqRow(db, 'RA');
  assert.deepEqual({ status: q.status, decided_by: q.decided_by, decided_at: q.decided_at, decision_note: q.decision_note, before_role: q.before_role, before_zone: q.before_zone, before_status: q.before_status },
    { status: 'approved', decided_by: 'THE ADMIN', decided_at: iso(NOW), decision_note: null, before_role: 'Field Officer - KONGOWE', before_zone: 'DAR EAST', before_status: 'Active' },
    'what the registry said just before is kept, so a wrong yes is put back by hand');
  assert.equal(snap(db, BEYOND), beyond, 'the teams and the access codes are never touched');
  assert.deepEqual(db._dump('staff_registry').filter(x => x.id !== 'S1'), REGISTRY().filter(x => x.id !== 'S1'), 'nobody else moved');
});

test('DECIDE, A YES TO A MOVE: the role\'s team follows the move, the zone becomes the new team\'s, the person stays Active', async () => {
  const db = mk({ staff_change_requests: [request({ id: 'RA', kind: 'move', staff_id: 'S1', to_team: 'MBEZI', to_zone: 'DAR EAST' })] });
  const beyond = snap(db, BEYOND);
  const r = await call(db, ADMIN, 'hopeAdminChangeDecide', { key: 'RA', what: 'approve', note: 'Agreed with the GMO' });
  assert.deepEqual(r, { id: 'RA', status: 'approved', changed: ['role', 'zone'] });
  assert.deepEqual(row(db, 'S1'), { id: 'S1', name: 'ASHA ALI', role: 'Field Officer - MBEZI', zone: 'DAR EAST', status: 'Active', updated_by: 'THE ADMIN', updated_at: iso(NOW) });
  assert.equal(reqRow(db, 'RA').decision_note, 'Agreed with the GMO');
  assert.equal(snap(db, BEYOND), beyond);
});

test('DECIDE, A YES TO AN OUT-OF-ZONE MOVE: the staff takes the other zone with the team', async () => {
  const db = mk();
  await call(db, GMO, 'staffChangeAsk', { key: 'S1', what: 'move', team: 'TEGETA', reason: 'The other zone is short of officers' });
  const id = db._dump('staff_change_requests')[0].id;
  await call(db, ADMIN, 'hopeAdminChangeDecide', { key: id, what: 'approve' });
  assert.deepEqual([row(db, 'S1').role, row(db, 'S1').zone, row(db, 'S1').status], ['Field Officer - TEGETA', 'DAR WEST', 'Active']);
  assert.deepEqual([reqRow(db, id).before_role, reqRow(db, id).before_zone], ['Field Officer - KONGOWE', 'DAR EAST']);
});

test('DECIDE, A YES TO A MOVE FOR A CARD WITH NO TEAM, OR AN OLD TEAM: the team is written into the role, and the old one goes', async () => {
  const db = mk({ staff_change_requests: [
    request({ id: 'RA', kind: 'move', staff_id: 'S4', staff_name: 'DAUDI KIMARO', staff_role: 'Credit Analyst', staff_zone: 'DAR EAST', to_team: 'MBEZI', to_zone: 'DAR EAST', asked_by: 'GRACE GMO', asked_role: 'GMO' }),
    request({ id: 'RB', kind: 'move', staff_id: 'S7', staff_name: 'FATUMA SALUM', staff_role: 'Field Officer - OLDTEAM', staff_zone: 'DAR EAST', to_team: 'KONGOWE', to_zone: 'DAR EAST', asked_by: 'GRACE GMO', asked_role: 'GMO' }),
  ] });
  await call(db, ADMIN, 'hopeAdminChangeDecide', { key: 'RA', what: 'approve' });
  await call(db, ADMIN, 'hopeAdminChangeDecide', { key: 'RB', what: 'approve' });
  assert.equal(row(db, 'S4').role, 'Credit Analyst - MBEZI');
  assert.equal(row(db, 'S7').role, 'Field Officer - KONGOWE', 'never "Field Officer - OLDTEAM - KONGOWE"');
});

test('DECIDE, A NO: it needs its reason, the request is marked declined, and the registry is not touched', async () => {
  const db = mk({ staff_change_requests: [request({ id: 'RA', kind: 'off', staff_id: 'S1' })] });
  const before = snap(db, ['staff_registry', ...BEYOND]);
  await refused(call(db, ADMIN, 'hopeAdminChangeDecide', { key: 'RA', what: 'decline', note: '   ' }), 400, /reason for declining/);
  assert.equal(reqRow(db, 'RA').status, 'pending', 'a no with no reason is refused and the request still waits');
  const r = await call(db, ADMIN, 'hopeAdminChangeDecide', { key: 'RA', what: 'decline', note: '  Not  yet, the\nmonth is open ' });
  assert.deepEqual(r, { id: 'RA', status: 'declined' });
  const q = reqRow(db, 'RA');
  assert.deepEqual({ status: q.status, decided_by: q.decided_by, decided_at: q.decided_at, decision_note: q.decision_note }, { status: 'declined', decided_by: 'THE ADMIN', decided_at: iso(NOW), decision_note: 'Not yet, the month is open' });
  assert.equal(snap(db, ['staff_registry', ...BEYOND]), before);
});

test('DECIDE: a request is answered ONCE; a second answer, a withdrawn request, an unknown one and a wrong word are refused, and the registry is changed once only', async () => {
  const db = mk({ staff_change_requests: [request({ id: 'RA', kind: 'off', staff_id: 'S1' }), request({ id: 'RW', kind: 'off', staff_id: 'S2', staff_name: 'BAKARI JUMA', status: 'withdrawn', decided_by: 'MUSA MANAGER', decided_at: iso(NOW - DAY) })] });
  await call(db, ADMIN, 'hopeAdminChangeDecide', { key: 'RA', what: 'approve' });
  const after = snap(db, ['staff_registry', 'staff_change_requests']);
  await refused(call(db, ADMIN, 'hopeAdminChangeDecide', { key: 'RA', what: 'approve' }), 400, /already been dealt with/);
  await refused(call(db, ADMIN, 'hopeAdminChangeDecide', { key: 'RA', what: 'decline', note: 'Changed my mind' }), 400, /already been dealt with/);
  await refused(call(db, ADMIN, 'hopeAdminChangeDecide', { key: 'RW', what: 'approve' }), 400, /already been dealt with/);
  await refused(call(db, ADMIN, 'hopeAdminChangeDecide', { key: 'RZ', what: 'approve' }), 400, /not there/);
  await refused(call(db, ADMIN, 'hopeAdminChangeDecide', { key: '', what: 'approve' }), 400, /id is required/);
  await refused(call(db, ADMIN, 'hopeAdminChangeDecide', { key: 'RA', what: 'maybe' }), 400, /approve or decline/);
  assert.equal(snap(db, ['staff_registry', 'staff_change_requests']), after);
});

test('DECIDE: two approvers at the same moment: the one who claims the request first applies it, the other is told it is already answered and applies nothing', async () => {
  const real = mk({ staff_change_requests: [request({ id: 'RA', kind: 'move', staff_id: 'S1', to_team: 'MBEZI', to_zone: 'DAR EAST' })] });
  let done = false;
  const racing = { ...real, from(name) {
    const q = real.from(name);
    if (name === 'staff_change_requests') {
      const upd = q.update.bind(q);
      q.update = patch => {
        if (!done && patch.status === 'approved') { done = true; Object.assign(real._dump(name)[0], { status: 'declined', decided_by: 'ANOTHER APPROVER', decision_note: 'No' }); }   // the other approver got there first
        return upd(patch);
      };
    }
    return q;
  } };
  await refused(call(racing, ADMIN, 'hopeAdminChangeDecide', { key: 'RA', what: 'approve' }), 400, /already been dealt with/);
  assert.deepEqual([reqRow(real, 'RA').status, reqRow(real, 'RA').decided_by], ['declined', 'ANOTHER APPROVER'], 'the first answer stands');
  assert.deepEqual(row(real, 'S1'), REGISTRY()[0], 'and nothing was applied on the second approver\'s yes');
});

test('DECIDE: a registry that refuses the change puts the request back to waiting and says why; nothing is half done', async () => {
  const db = mk({ staff_change_requests: [request({ id: 'RA', kind: 'off', staff_id: 'S1' })] }, { missingColumns: { staff_registry: ['updated_by'] } });
  await assert.rejects(call(db, ADMIN, 'hopeAdminChangeDecide', { key: 'RA', what: 'approve' }), /updated_by/);
  const q = reqRow(db, 'RA');
  assert.deepEqual({ status: q.status, decided_by: q.decided_by, decided_at: q.decided_at, decision_note: q.decision_note, before_role: q.before_role, before_zone: q.before_zone, before_status: q.before_status },
    { status: 'pending', decided_by: null, decided_at: null, decision_note: null, before_role: null, before_zone: null, before_status: null }, 'back to waiting, as if never answered');
  assert.deepEqual(row(db, 'S1'), REGISTRY()[0]);
});

test('DECIDE: a request is never applied to a card that is not what it was asked about; the request stays waiting for the approver to decline', async () => {
  const cases = [
    ['the card changed since the request', { kind: 'move', staff_id: 'S1', to_team: 'MBEZI', to_zone: 'DAR EAST', staff_role: 'Field Officer - MBEZI' }, /card has changed since the request/],
    ['the zone changed since the request', { kind: 'move', staff_id: 'S1', to_team: 'MBEZI', to_zone: 'DAR EAST', staff_zone: 'DAR WEST' }, /card has changed since the request/],
    ['the staff was switched off meanwhile', { kind: 'off', staff_id: 'S5', staff_name: 'ELIZA NDOSI' }, /already Inactive/],
    ['the staff left the registry', { kind: 'off', staff_id: 'S99', staff_name: 'NOBODY HERE' }, /no longer in the registry/],
    ['the target team was removed', { kind: 'move', staff_id: 'S1', to_team: 'GONETEAM', to_zone: 'DAR EAST' }, /no longer on Teams & Staff/],
    ['the target team lost its zone', { kind: 'move', staff_id: 'S1', to_team: 'NOZONE', to_zone: 'DAR EAST' }, /no zone/],
    ['the request is of a kind this version does not know', { kind: 'promote', staff_id: 'S1' }, /not understood/],
  ];
  for (const [what, over, re] of cases) {
    const db = mk({ staff_change_requests: [request({ id: 'RA', ...over })] });
    const before = snap(db, ['staff_registry', ...BEYOND]);
    await refused(call(db, ADMIN, 'hopeAdminChangeDecide', { key: 'RA', what: 'approve' }), 400, re);
    assert.equal(reqRow(db, 'RA').status, 'pending', 'still waiting: ' + what);
    assert.equal(snap(db, ['staff_registry', ...BEYOND]), before, 'the registry untouched: ' + what);
    const no = await call(db, ADMIN, 'hopeAdminChangeDecide', { key: 'RA', what: 'decline', note: 'The card is not what it was' });
    assert.equal(no.status, 'declined', 'and it can be declined: ' + what);
  }
});

test('DECIDE: who may say yes: the admin, or a role the third Settings row names that also holds the Hope Admin tab; never a role that may only ask', async () => {
  const seeded = () => [request({ id: 'RA', kind: 'off', staff_id: 'S1' })];
  const denied = mk({ staff_change_requests: seeded() });
  await refused(call(denied, HR, 'hopeAdminChangeDecide', { key: 'RA', what: 'approve' }), 403, /Only the admin, or a role named in Settings/);
  assert.equal(reqRow(denied, 'RA').status, 'pending');
  const allowed = mk({ staff_change_requests: seeded(), settings: [setting('STAFF_CHANGE_APPROVER_ROLES', 'HR')] });
  const r = await call(allowed, HR, 'hopeAdminChangeDecide', { key: 'RA', what: 'approve' });
  assert.equal(r.status, 'approved');
  assert.equal(reqRow(allowed, 'RA').decided_by, 'AN HR CLERK');
  assert.equal(row(allowed, 'S1').updated_by, 'AN HR CLERK');
  const hrWithoutTab = { ...HR, tabs: [] };
  await refused(call(mk({ staff_change_requests: seeded(), settings: [setting('STAFF_CHANGE_APPROVER_ROLES', 'HR')] }), hrWithoutTab, 'hopeAdminChangeDecide', { key: 'RA', what: 'approve' }), 403, /not open to your role/);
  const gmoWithTab = { ...GMO, tabs: ['staffchg', 'hopeadmin'] };
  await refused(call(mk({ staff_change_requests: seeded() }), gmoWithTab, 'hopeAdminChangeDecide', { key: 'RA', what: 'approve' }), 403, /Only the admin/);
  await refused(call(mk({ staff_change_requests: seeded(), settings: [setting('STAFF_CHANGE_APPROVER_ROLES', 'HR')] }), gmoWithTab, 'hopeAdminChangeDecide', { key: 'RA', what: 'approve' }), 403, /Only the admin/);
});

test('DECIDE: before RUN-ME-126 an answer is refused by name of the file, and the registry is untouched', async () => {
  const db = mk({}, { missingTables: ['staff_change_requests'] });
  await refused(call(db, ADMIN, 'hopeAdminChangeDecide', { key: 'RA', what: 'approve' }), 400, /RUN-ME-126-staff-change-requests\.sql/);
  assert.deepEqual(db._dump('staff_registry'), REGISTRY());
});

test('A WHOLE JOURNEY: asked by a manager, seen by the admin, answered, and the registry reads as the owner\'s own staff script would have left it', async () => {
  const db = mk();
  await call(db, MANAGER, 'staffChangeAsk', { key: 'S2', what: 'move', team: 'KONGOWE', reason: 'Closer to the market' });
  await call(db, MANAGER, 'staffChangeAsk', { key: 'S1', what: 'off', reason: 'Left the company' });
  const card = await call(db, ADMIN, 'hopeAdminChanges');
  assert.equal(card.pending.length, 2);
  const move = card.pending.find(x => x.kind === 'move'), off = card.pending.find(x => x.kind === 'off');
  assert.equal(move.staff_name, 'BAKARI JUMA');
  await call(db, ADMIN, 'hopeAdminChangeDecide', { key: move.id, what: 'approve', note: 'Yes' });
  await call(db, ADMIN, 'hopeAdminChangeDecide', { key: off.id, what: 'decline', note: 'Keep them until the month closes' });
  assert.equal(row(db, 'S2').role, 'Field Officer - KONGOWE');
  assert.equal(row(db, 'S1').status, 'Active');
  const after = await call(db, ADMIN, 'hopeAdminChanges');
  assert.deepEqual([after.pending.length, after.decided.length], [0, 2]);
  const mine = await call(db, MANAGER, 'staffChangeMine');
  assert.deepEqual(mine.mine.map(x => x.status).sort(), ['approved', 'declined']);
  assert.deepEqual(mine.staff.map(x => x.id), ['S1', 'S2'], 'the moved staff is still on the manager\'s teams: both are KONGOWE now');
  assert.equal(mine.waiting, 0);
});

/* ---------------- the door ---------------- */

test('THE DOOR: the five functions are registered, the three writes are on the audit list, the two reads are not', () => {
  for (const fn of FIVE) assert.ok(PORTAL_FUNCTIONS.includes(fn), fn + ' is not registered');
  for (const fn of ['staffChangeAsk', 'staffChangeWithdraw', 'hopeAdminChangeDecide']) assert.ok(AUDITED.has(fn), fn + ' writes and must be on the wall');
  for (const fn of ['staffChangeMine', 'hopeAdminChanges']) assert.ok(!AUDITED.has(fn), fn + ' only reads');
});

test('THE DOOR: the Staff changes functions need the staffchg tab and the Hope Admin ones need hopeadmin; a role with the wrong tab, or none, is refused', async () => {
  const args = { key: 'S1', what: 'off', reason: 'Left the company' };
  for (const fn of ['staffChangeMine', 'staffChangeAsk', 'staffChangeWithdraw']) {
    await refused(call(mk(), NOTAB, fn, args), 403, /not open to your role/);
    await refused(call(mk(), HR, fn, args), 403, /not open to your role/);                        // Hope Admin's tab does not open the leaders' screen
  }
  for (const fn of ['hopeAdminChanges', 'hopeAdminChangeDecide']) {
    await refused(call(mk(), NOTAB, fn, { key: 'RA', what: 'approve' }), 403, /not open to your role/);
    await refused(call(mk(), MANAGER, fn, { key: 'RA', what: 'approve' }), 403, /not open to your role/);   // the leaders' tab does not open Hope Admin
  }
  assert.ok(Array.isArray((await call(mk(), HR, 'hopeAdminChanges')).pending), 'the Hope Admin tab alone reads the card');
});

test('THE VIEW-ONLY WALL: a view-only code reads both screens and is handed no form, no button; the three writes are refused and the book is byte for byte as it was', async () => {
  const db = mk({ staff_change_requests: [request({ id: 'RA', kind: 'off', staff_id: 'S1' })] });
  const before = snap(db, ['staff_registry', 'staff_change_requests', ...BEYOND]);
  await refused(call(db, VIEW, 'staffChangeAsk', { key: 'S2', what: 'off', reason: 'Left the company' }), 403, /view-only/);
  await refused(call(db, VIEW, 'staffChangeWithdraw', { key: 'RA' }), 403, /view-only/);
  await refused(call(db, VIEW, 'hopeAdminChangeDecide', { key: 'RA', what: 'approve' }), 403, /view-only/);
  assert.equal(snap(db, ['staff_registry', 'staff_change_requests', ...BEYOND]), before);
  const mine = await call(db, VIEW, 'staffChangeMine');
  assert.equal(mine.canAsk, false, 'no form is drawn for a code that cannot send it');
  assert.ok(mine.staff.length > 0, 'but it reads the list');
  const card = await call(db, VIEW, 'hopeAdminChanges');
  assert.equal(card.canDecide, false);
  assert.equal(card.pending.length, 1);
});

test('NO ACCESS CODE AND NO TEAM CODE IS EVER IN AN ANSWER OF THESE SCREENS, whoever asks', async () => {
  const db = mk({ staff_change_requests: [request({ id: 'RA', staff_id: 'S1' }), request({ id: 'RB', staff_id: 'S2', staff_name: 'BAKARI JUMA', status: 'approved', decided_by: 'THE ADMIN', decided_at: iso(NOW - DAY) })] });
  const seen = [];
  for (const user of [ADMIN, MANAGER, GMO, HR, VIEW]) {
    for (const fn of ['staffChangeMine', 'hopeAdminChanges']) {
      try { seen.push(JSON.stringify(await call(db, user, fn))); } catch (e) { /* a door that refuses has nothing to leak */ }
    }
  }
  seen.push(JSON.stringify(await call(db, GMO, 'staffChangeAsk', { key: 'S4', what: 'move', team: 'TEGETA', reason: 'Closer to home' })));
  seen.push(JSON.stringify(await call(db, MANAGER, 'staffChangeWithdraw', { key: 'RA' })));
  seen.push(JSON.stringify(await call(db, ADMIN, 'hopeAdminChangeDecide', { key: db._dump('staff_change_requests').find(q => q.status === 'pending').id, what: 'approve' })));
  assert.ok(seen.length >= 8);
  for (const text of seen) for (const secret of SECRETS) assert.ok(!text.includes(secret), 'an answer carries ' + secret);
});

/* ---------------- the page, and the words staff may read ---------------- */

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('THE TAB IS WIRED EVERYWHERE A TAB MUST BE, and admin holds it from the start without a hand-typed list', () => {
  const app = read('public/app.html'), hoa = read('public/mod/hopeadmin.js'), adm = read('public/mod/admin.js');
  assert.ok(EXTRA_TABS.includes('staffchg'), 'EXTRA_TABS: the one list Roles & access offers a tick from (the admin needs no list)');
  assert.match(app, /\{ id:'staffchg',\s+div:'mgmt', label:'Mabadiliko ya wafanyakazi \/ Staff changes'/, 'NAV, under HOPE Management');
  assert.match(app, /var MGMT_ORDER = \['teams', 'advstaff', 'staffchg',/, 'drawn right after the advance desk\'s staff register');
  assert.match(app, /hopeadmin:'hopeadmin', staffchg:'hopeadmin'/, 'MOD_OF: loaded with the Hope Admin module, not in the core page');
  assert.match(hoa, /VIEWS\.staffchg = function/);
  for (const fn of FIVE) assert.ok(hoa.includes("srv('" + fn + "'"), 'the module asks ' + fn);
  const dflt = { STAFF_CHANGE_TEAM_ROLES: S.STAFF_CHANGE_TEAM_DEFAULT, STAFF_CHANGE_ZONE_ROLES: S.STAFF_CHANGE_ZONE_DEFAULT, STAFF_CHANGE_APPROVER_ROLES: S.STAFF_CHANGE_APPROVER_DEFAULT };
  for (const k of S.STAFF_CHANGE_KEYS) {
    const m = new RegExp("key:'" + k + "'[^}]*?type:'text', dflt:'([^']*)'").exec(adm);
    assert.ok(m, 'Settings has a box for ' + k);
    assert.equal(m[1], dflt[k], 'the box shows the default the server uses: ' + k);
  }
  assert.match(adm, /id:'staffChanges', title:'Mabadiliko ya wafanyakazi \/ Staff changes'/);
  assert.match(hoa, /d\.canAsk/, 'the form and the take-back button come from the server\'s own word, not from the page\'s guess');
  assert.match(hoa, /ch\.canDecide/);
});

test('NOT A WORD OF THE WRITE-OFF is on these screens, in what they draw, in what they say, in the Settings boxes, or in any answer or refusal', async () => {
  const hoa = read('public/mod/hopeadmin.js');
  const start = hoa.indexOf('STAFF CHANGES -- the HR shift'), end = hoa.length;
  const adm = read('public/mod/admin.js');
  const core = read('api/_lib/portal-core.js');
  const coreStart = core.indexOf('STAFF CHANGES -- the HR shift'), coreEnd = core.indexOf('FINANCE -- one landing tab');
  assert.ok(start > 0 && coreStart > 0 && coreEnd > coreStart, 'the markers are found');
  const settingsGroup = adm.slice(adm.indexOf("id:'staffChanges'"), adm.indexOf("id:'rotation'"));
  const texts = {
    'public/mod/hopeadmin.js (the staff-change part)': hoa.slice(start, end),
    'the Settings group': settingsGroup,
    'api/_lib/portal-core.js (the staff-change part)': core.slice(coreStart, coreEnd),
    'api/_lib/staff-change.js': read('api/_lib/staff-change.js'),
    'db/RUN-ME-126': read(S.STAFF_CHANGE_FILE),
  };
  for (const [where, text] of Object.entries(texts)) assert.deepEqual(findWords(text, STAFF_WORDS), [], where + ' says a word of the write-off');
  const db = mk({ staff_change_requests: [request({ id: 'RA', staff_id: 'S1' })] });
  const answers = [];
  for (const [user, fn, args] of [[MANAGER, 'staffChangeMine', {}], [ADMIN, 'hopeAdminChanges', {}], [MANAGER, 'staffChangeAsk', { key: 'S2', what: 'off', reason: 'Left the company' }],
    [ADMIN, 'hopeAdminChangeDecide', { key: 'RA', what: 'approve' }]]) answers.push(JSON.stringify(await call(db, user, fn, args)));
  for (const [user, fn, args] of [[MANAGER, 'staffChangeAsk', { key: 'S3', what: 'off', reason: 'Left the company' }], [HR, 'hopeAdminChangeDecide', { key: 'RA', what: 'approve' }],
    [MANAGER, 'staffChangeAsk', { key: 'S1', what: 'off', reason: 'x' }], [OFFICER, 'staffChangeAsk', { key: 'S1', what: 'off', reason: 'Left the company' }]]) {
    try { await call(mk(), user, fn, args); } catch (e) { answers.push(String(e.message)); }
  }
  answers.push(S.STAFF_CHANGE_NOLEVEL, S.STAFF_CHANGE_DECIDE_WHO);
  for (const a of answers) assert.deepEqual(findWords(a, STAFF_WORDS), [], 'an answer or refusal says a word of the write-off: ' + a.slice(0, 120));
});
