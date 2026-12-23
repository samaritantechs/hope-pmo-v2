/* A VACANT SEAT (handbook Part 308). The owner, 23 Dec 2026: "At access codes, sometimes the role is vacant I need that opt since I saw writing text No-PMO still takes that
   leader to admin". Held here: the one rule of a seat cell (leaderCell) reads the vacant words as nobody; saving a code as vacant takes the last holder off Teams & Staff and
   off the code's HR link and writes no zone; no list counts an empty seat as a person (Hope Admin's leaders, the codes laid over the sheet, the sync from the codes); and the
   page offers the tick. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { leaderCell } = await import('../api/_lib/parse.js');
const { portalApi } = await import('../api/_lib/portal-core.js');
const { planLeaderSync } = await import('../api/_lib/leaders-sync.js');

const NOW = Date.parse('2026-12-23T09:00:00Z');
const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'hopeadmin'] };
const team = (name, gmo, manager, recovery) => ({ team: name, zone: 'DAR EAST', gmo, manager, recovery: recovery || null, opm: null, credit: null, expected: null, bike: null, collection: null });
const book = () => ({
  teams: [team('KONGOWE', 'ASHA KIMARO', 'No-PMO'), team('MBAGALA', 'ASHA KIMARO', null), team('HIMO', 'OMARI SEIF', 'NAFASI WAZI')],
  access_codes: [
    { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings'], staff_id: null },
    { code: 'G1', name: 'ASHA KIMARO', role: 'GMO', teams: ['KONGOWE', 'MBAGALA'], tabs: [], staff_id: 'AAA/001/2026' },
    { code: 'C1', name: 'VACANT', role: 'PMO COLLECTION', teams: ['HIMO'], tabs: [], staff_id: null },
    { code: 'R1', name: 'No-PMO', role: 'RECOVERY OFFICER', teams: ['KONGOWE'], tabs: [], staff_id: null },
  ],
  staff_registry: [{ id: 'AAA/001/2026', name: 'ASHA KIMARO SAMPLE', role: 'GMO', zone: 'OLD ZONE', status: 'Active' }],
  settings: [], call_users: [], roles: [], team_holders: [], leader_onboarding: [], audit_log: [],
});
const names = rows => rows.map(r => String(r.name)).sort();

test('LEADERCELL: the vacant words name nobody, and a person whose name holds them is still a person', () => {
  for (const s of ['VACANT', 'Vacant - PMO', 'PMO VACANT', 'WAZI', 'NAFASI WAZI', 'nafasi iko wazi', 'No-PMO', 'NO GMO', '(unassigned)', '-']) assert.equal(leaderCell(s), '', s);
  for (const s of ['NOEL SAMPLE', 'WAZIRI SAMPLE', 'WAZI SAMPLE', 'SAMPLE WAZIRI', 'VACANTI X']) assert.equal(leaderCell(s), s, s);
});

test('SAVING A CODE AS VACANT: the last holder leaves Teams & Staff and the HR link, no zone is written, and VACANT is never written to a team', async () => {
  const db = fakeDb(book());
  const r = await portalApi(db, ADMIN, 'saveAccessCode', { code: 'G1', oldCode: 'G1', name: 'VACANT', role: 'GMO', teams: 'KONGOWE, MBAGALA' }, NOW);
  assert.equal(r.vacant, true);
  assert.deepEqual({ role: r.staff.role, cleared: r.staff.cleared, added: r.staff.added, renamedOn: r.staff.renamedOn }, { role: 'gmo', cleared: 2, added: 0, renamedOn: 0 });
  assert.equal(r.registry, null, 'no HR zone is written for an empty seat');
  const teams = db._dump('teams');
  assert.equal(teams.find(t => t.team === 'KONGOWE').gmo, null);
  assert.equal(teams.find(t => t.team === 'MBAGALA').gmo, null);
  assert.equal(teams.find(t => t.team === 'HIMO').gmo, 'OMARI SEIF', 'nobody else is touched');
  assert.ok(!JSON.stringify(teams).includes('VACANT'));
  assert.equal(db._dump('access_codes').find(c => c.code === 'G1').staff_id, null, 'the last holder is unlinked');
  assert.equal(db._dump('staff_registry')[0].zone, 'OLD ZONE', 'the last holder\'s HR record is untouched');
});

test('AN EMPTY SEAT IS NOBODY: not in Hope Admin\'s leaders, not laid over the sheet, not claimed by the sync, and the codes list says which are vacant', async () => {
  const db = fakeDb(book());
  const h = await portalApi(db, ADMIN, 'hopeAdminList', {}, NOW);
  assert.deepEqual(names(h.rows), ['ASHA KIMARO', 'OMARI SEIF'], 'No-PMO, NAFASI WAZI and VACANT are no leaders');
  const t = await portalApi(db, ADMIN, 'teams', {}, NOW);
  assert.ok(!JSON.stringify(t).includes('VACANT'), 'a vacant collection code is laid over no team');
  const list = await portalApi(db, ADMIN, 'accessCodes', {}, NOW);
  assert.deepEqual(list.rows.filter(c => c.vacant).map(c => c.code).sort(), ['C1', 'R1']);
  const codes = db._dump('access_codes');
  const plan = planLeaderSync({ teams: db._dump('teams'), codes, cols: ['gmo', 'recovery'], colOf: r => (r === 'GMO' ? 'gmo' : r === 'RECOVERY OFFICER' ? 'recovery' : null) });
  assert.ok(!plan.changes.some(c => /VACANT|No-PMO/.test(JSON.stringify(c))), 'the vacant code claims no cell');
  // a dash or WAZI typed as the name is the same empty seat: it claims nothing, and the person the sheet names stays
  const dashes = planLeaderSync({ teams: [{ team: 'T9', gmo: 'PERSON SAMPLE' }], cols: ['gmo'], colOf: r => (r === 'GMO' ? 'gmo' : null),
    codes: [{ code: 'X1', name: '-', role: 'GMO', teams: ['T9'] }, { code: 'X2', name: 'WAZI', role: 'GMO', teams: ['T9'] }] });
  assert.deepEqual(dashes.changes, [], 'an empty seat claims no cell');
});

test('THE PAGE offers the tick: a Vacant box on the code form, a chip on the list, and no empty seat in the approver picker', () => {
  const admin = readFileSync(new URL('../public/mod/admin.js', import.meta.url), 'utf8');
  assert.match(admin, /id="kVacant"/);
  assert.match(admin, /name\.value = vac\.checked \? 'VACANT'/);
  assert.match(admin, /x\.vacant \? ' <span class="chip mut">nafasi wazi \/ vacant<\/span>'/);
  assert.match(admin, /\(!c\.vacant \|\| c\.code === \(x && x\.supervisor\)\)/);
});
