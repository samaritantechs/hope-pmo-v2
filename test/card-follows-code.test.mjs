// THE HR CARD FOLLOWS THE CODE A PERSON SIGNS IN WITH (handbook Part 342). Made-up names, teams and staff IDs only.
//   "Some staff had different roles before so when they login with correct Code or code and staff ID, the role sitting in db should update. Since I already gave them
//    the code to use"                                                   -- the owner, 28 Dec 2026
// The rule is one module (api/_lib/card-follows-code.js) asked by four doors: HOPE Calls' leader sign-in, its officers' door, the Dashboard's Staff ID card and the
// portal's sign-in. What this file holds: what is written (the role always, the team and the zone only where the code is sure), what is never written, who never
// rewrites a card, that a sign-in is never failed or held by it, that every rewrite leaves a line on the audit record, and that a sign-in which changes nothing
// reads nothing more than it did before.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fakeDb } from './fake-db.mjs';
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';

const CARD = await import('../api/_lib/card-follows-code.js');
const RW = await import('../api/_lib/role-words.js');
const OWN = await import('../api/_lib/own-id.js');
const { LOST_ROLE } = await import('../api/_lib/lost-phone.js');
const { teamsOneZone } = await import('../api/_lib/zone.js');
const { supabase } = await import('../api/_lib/supabase.js');
const { clearLinkRolesCache } = await import('../api/_lib/link-gate.js');
const { clearSystemOpenCache } = await import('../api/_lib/system-gate.js');
const { callApi, _clearWidgetCache } = await import('../api/_lib/call-core.js');
const { portalApi } = await import('../api/_lib/portal-core.js');
const meHandler = (await import('../api/me.js')).default;

const read = p => fs.readFileSync(fileURLToPath(new URL('../' + p, import.meta.url)), 'utf8');
const NOW = Date.UTC(2026, 11, 28, 9, 0, 0);
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

/* Teams & Staff. MBEZI has no zone of its own and takes its GMO's (the one zone rule, teamsZoned); HIMO has neither a zone nor a GMO: nobody can say. */
const TEAMS = () => [
  { team: 'ALFA', gmo: 'FIRST GMO', manager: 'FIRST MANAGER', zone: 'NORTH', team_code: 'ALF123' },
  { team: 'MBEZI', gmo: 'FIRST GMO', manager: null, zone: '', team_code: 'MBE123' },
  { team: 'TEGETA', gmo: 'SECOND GMO', manager: null, zone: 'COAST', team_code: 'TEG123' },
  { team: 'UBUNGO', gmo: 'SECOND GMO', manager: null, zone: 'COAST', team_code: 'UBU123' },
  { team: 'HIMO', gmo: null, manager: null, zone: '', team_code: 'HIM123' },
];
const code = (c, name, role, teams, extra = {}) => ({ code: c, name, role, teams, tabs: [], staff_id: null, ...extra });
const staff = (id, name, role, zone, extra = {}) => ({ id, name, role, zone, status: 'Active', phone: '0712000000', ...extra });
const ID = 'AA/005/2026';

/** The made-up book: one person's card (`card`), the codes named, and whatever a test adds. */
function book(card, codes, extra = {}) {
  return {
    teams: TEAMS(),
    access_codes: codes.concat([code('ADM', 'THE ADMIN', 'ADMIN', null, { tabs: ['settings', 'usermgmt'] })]),
    staff_registry: [card, staff('AA/099/2026', 'MPYA KABISA', 'Field Officer - ALFA', 'NORTH')],
    roles: [{ role: 'MANAGER', tabs: ['dashboard'] }, { role: 'GMO', tabs: ['dashboard'] }, { role: 'CUSTOMER SERVICE', tabs: ['dashboard'] }, { role: 'PMO COLLECTION', tabs: ['dashboard'] }],
    settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
    call_users: [], staff_id_dedupe_log: [], audit_log: [],
    ...extra,
  };
}
const db_ = (...a) => { _clearWidgetCache(); return fakeDb(book(...a)); };
const cardOf = (db, id = ID) => db._dump('staff_registry').find(s => s.id === id);
const lines = db => db._dump('audit_log').filter(l => l.action === CARD.CARD_ACTION);
const leaderIn = (db, c, staffId, n = 1) => callApi(db, 'api_callRegister', ['dev-' + c + n, '', '', c, '078800011' + n, '', staffId], NOW);
const officerIn = (db, teamCode, staffId, n = 1) => callApi(db, 'api_callRegister', ['dof-' + n, '', '', '', '078800022' + n, teamCode, staffId], NOW);
/** A database that remembers every table asked, in order: "no read was added" is a list and not a hope. */
function watched(db) { const asked = []; const from = db.from.bind(db); db.from = n => { asked.push(n); return from(n); }; return asked; }
/** One table of a database made to fail one kind of request, everything else as it is. */
function failing(db, table, how) {
  const from = db.from.bind(db);
  db.from = name => { const t = from(name); return name === table ? how(t) : t; };
  return db;
}

/* ============================================================================================ the rule, with nothing read */

test('THE THREE ROLES WHOSE CARD NAMES A PLACE: a field officer (by every spelling the request screens read as one), a manager, a GMO; no other role', () => {
  for (const r of ['FIELD OFFICER', 'Field Officer', 'Field Officer - ALFA', 'LOAN OFFICER', 'FO', 'TEAM']) assert.equal(CARD.placeKind(r), 'officer', r);
  for (const r of ['MANAGER', 'manager', 'BRANCH MANAGER']) assert.equal(CARD.placeKind(r), 'manager', r);
  assert.equal(CARD.placeKind('GMO'), 'gmo');
  for (const r of ['OPM', 'OPERATIONS MANAGER', 'PMO COLLECTION', 'PMO MANAGER', 'CUSTOMER SERVICE', 'RECOVERY', 'CREDIT', 'LEGAL', 'HR', 'FINANCE MANAGER', 'ADMIN', '', null]) {
    assert.equal(CARD.placeKind(r), null, String(r) + ': the role is written, the place is HR\'s');
  }
});

test('WHO NEVER REWRITES A CARD: a blank, the ADMIN role, a lost phone\'s code and a view-only code', () => {
  for (const r of ['', '   ', null, undefined, 'ADMIN', ' admin ', LOST_ROLE, LOST_ROLE.toLowerCase(), 'AUDITOR', 'READONLY', 'READ ONLY', 'read-only']) {
    assert.equal(CARD.codeRewritesCards(r), false, JSON.stringify(r));
    assert.equal(CARD.cardPatch({ role: 'Field Officer - ALFA', zone: 'NORTH', status: 'Active' }, { role: r, teams: ['TEGETA'] }, TEAMS()), null, JSON.stringify(r));
  }
  for (const r of ['MANAGER', 'GMO', 'OPM', 'PMO COLLECTION', 'Customer Service', 'HOPE ADMIN', 'FIELD OFFICER']) assert.equal(CARD.codeRewritesCards(r), true, r);
});

test('THE ROLE FOLLOWS THE CODE: as the code spells it, with the team written into it only for an officer\'s or a manager\'s code of exactly ONE team', () => {
  const P = (card, c) => CARD.cardPatch({ status: 'Active', ...card }, c, TEAMS());
  // the owner's case: an officer who was promoted signs in with the manager's code they were given
  assert.deepEqual(P({ role: 'Field Officer - MBEZI', zone: 'NORTH' }, { role: 'MANAGER', teams: ['TEGETA'] }), { role: 'MANAGER - TEGETA', zone: 'COAST' });
  // several teams of one zone: nothing is chosen among the teams, and the zone is still certain
  assert.deepEqual(P({ role: 'Field Officer - MBEZI', zone: 'NORTH' }, { role: 'MANAGER', teams: ['TEGETA', 'UBUNGO'] }), { role: 'MANAGER', zone: 'COAST' });
  // several teams of two zones, a team nobody can place, every team: the role alone
  assert.deepEqual(P({ role: 'Field Officer - MBEZI', zone: 'NORTH' }, { role: 'MANAGER', teams: ['ALFA', 'TEGETA'] }), { role: 'MANAGER' });
  assert.deepEqual(P({ role: 'Field Officer - MBEZI', zone: 'NORTH' }, { role: 'MANAGER', teams: ['HIMO'] }), { role: 'MANAGER - HIMO' }, 'a team with no zone and no GMO gives none');
  assert.deepEqual(P({ role: 'Field Officer - MBEZI', zone: 'NORTH' }, { role: 'MANAGER', teams: null }), { role: 'MANAGER' });
  assert.deepEqual(P({ role: 'Field Officer - MBEZI', zone: 'NORTH' }, { role: 'MANAGER', teams: [] }), { role: 'MANAGER' });
  // a manager who became a GMO: never a team in a GMO's role, the zone of the teams when they share one
  assert.deepEqual(P({ role: 'Manager - ALFA', zone: 'NORTH' }, { role: 'GMO', teams: ['TEGETA', 'UBUNGO'] }), { role: 'GMO', zone: 'COAST' });
  assert.deepEqual(P({ role: 'Manager - ALFA', zone: 'NORTH' }, { role: 'GMO', teams: ['TEGETA'] }), { role: 'GMO', zone: 'COAST' }, 'one team, and still no team in a GMO\'s role');
  // any other role: the role is written and the zone is left to HR, however sure the teams are
  assert.deepEqual(P({ role: 'Field Officer - MBEZI', zone: 'NORTH' }, { role: 'PMO COLLECTION', teams: ['TEGETA'] }), { role: 'PMO COLLECTION' });
  assert.deepEqual(P({ role: 'Manager - ALFA', zone: 'NORTH' }, { role: ' Customer   Service ', teams: [] }), { role: 'Customer Service' }, 'as the code spells it, blanks tidied');
  assert.deepEqual(P({ role: 'Manager - ALFA', zone: 'NORTH' }, { role: 'OPM', teams: null }), { role: 'OPM' });
  // a card with no role at all names another role than any code
  assert.deepEqual(P({ role: '', zone: '' }, { role: 'MANAGER', teams: ['ALFA'] }), { role: 'MANAGER - ALFA', zone: 'NORTH' });
  assert.deepEqual(P({ role: null, zone: null }, { role: 'OPM', teams: null }), { role: 'OPM' });
  // a team's own code: the role is a field officer's of that team, and MBEZI's zone is its GMO's (it has none of its own)
  assert.deepEqual(P({ role: 'Manager - ALFA', zone: 'COAST' }, { role: 'Field Officer', teams: ['MBEZI'] }), { role: 'Field Officer - MBEZI', zone: 'NORTH' });
  // what is written is a role the request screens then read as the code's own
  for (const [card, c] of [[{ role: 'Field Officer - MBEZI' }, { role: 'MANAGER', teams: ['TEGETA'] }], [{ role: 'Manager' }, { role: 'PMO COLLECTION', teams: [] }]]) {
    assert.equal(RW.roleSame(P(card, c).role, c.role), true);
  }
});

test('A ROLE THAT IS ALREADY RIGHT IS NOT RESPELT: the request screens\' own reading decides (roleSame), so HR\'s spelling of the same role stands', () => {
  const P = (card, c) => CARD.cardPatch({ status: 'Active', ...card }, c, TEAMS());
  assert.equal(P({ role: 'CALL AGENT', zone: 'HQ' }, { role: 'CUSTOMER SERVICE', teams: [] }), null, 'the alias the request screens read');
  assert.equal(P({ role: 'GMO COAST', zone: 'COAST' }, { role: 'GMO', teams: ['TEGETA', 'UBUNGO'] }), null);
  assert.equal(P({ role: 'PMO Collection', zone: 'HQ' }, { role: 'PMO COLLECTION', teams: ['ALFA'] }), null);
  assert.equal(P({ role: 'Manager - TEGETA', zone: 'COAST' }, { role: 'MANAGER', teams: ['TEGETA'] }), null, 'role, team and zone all agree: nothing is written');
  assert.equal(P({ role: 'Manager - tegeta', zone: ' coast ' }, { role: 'MANAGER', teams: ['TEGETA'] }), null, 'case and blanks are not a difference');
  // an officer's card is the officers' door's own business: this rule never moves a team inside a role that is already a field officer's
  assert.equal(P({ role: 'LOAN OFFICER - ALFA', zone: 'NORTH' }, { role: 'Field Officer', teams: ['TEGETA'] }), null);
  assert.equal(P({ role: 'Field Officer - ALFA', zone: '' }, { role: 'FIELD OFFICER', teams: ['TEGETA'] }), null);
  // never MANAGER = PMO MANAGER: those are two roles, and the card follows
  assert.deepEqual(P({ role: 'PMO Manager', zone: 'HQ' }, { role: 'MANAGER', teams: ['ALFA'] }), { role: 'MANAGER - ALFA', zone: 'NORTH' });
});

test('A MANAGER WHO MOVED: the team inside the role follows a one-team code (the card\'s own role word kept), and the zone follows wherever every team of the code carries one', () => {
  const P = (card, c) => CARD.cardPatch({ status: 'Active', ...card }, c, TEAMS());
  assert.deepEqual(P({ role: 'Manager - ALFA', zone: 'NORTH' }, { role: 'MANAGER', teams: ['TEGETA'] }), { role: 'Manager - TEGETA', zone: 'COAST' });
  assert.deepEqual(P({ role: 'Manager', zone: 'COAST' }, { role: 'MANAGER', teams: ['TEGETA'] }), { role: 'Manager - TEGETA' }, 'a bare role is given its one team');
  assert.deepEqual(P({ role: 'Branch Manager - ALFA', zone: '' }, { role: 'BRANCH MANAGER', teams: ['ALFA'] }), { zone: 'NORTH' }, 'only the zone was missing');
  assert.deepEqual(P({ role: 'Manager - ALFA', zone: 'NORTH' }, { role: 'MANAGER', teams: ['TEGETA', 'UBUNGO'] }), { zone: 'COAST' }, 'several teams: no team is chosen, the zone is certain');
  assert.equal(P({ role: 'Manager - ALFA', zone: 'NORTH' }, { role: 'MANAGER', teams: ['ALFA', 'TEGETA'] }), null, 'two zones: nothing is chosen at all');
  assert.equal(P({ role: 'Manager - ALFA', zone: 'NORTH' }, { role: 'MANAGER', teams: null }), null, 'every team: nothing');
  assert.deepEqual(P({ role: 'Manager - HIMO', zone: 'NORTH' }, { role: 'MANAGER', teams: ['HIMO'] }), null, 'a team nobody can place leaves the zone HR typed');
  // a GMO: the zone alone, and only when every team of the code carries the same one
  assert.deepEqual(P({ role: 'GMO NORTH', zone: 'NORTH' }, { role: 'GMO', teams: ['TEGETA', 'UBUNGO'] }), { zone: 'COAST' }, 'the role text is HR\'s; the zone column follows');
  assert.equal(P({ role: 'GMO', zone: 'NORTH' }, { role: 'GMO', teams: ['ALFA', 'TEGETA'] }), null);
  assert.equal(P({ role: 'GMO', zone: 'NORTH' }, { role: 'GMO', teams: null }), null);
  // the zone is the one zone rule's reading, never a second one
  assert.equal(teamsOneZone(TEAMS(), ['MBEZI']).zone, 'NORTH');
  assert.deepEqual(P({ role: 'Manager - MBEZI', zone: '' }, { role: 'MANAGER', teams: ['MBEZI'] }), { zone: 'NORTH' });
});

test('NOTHING IS WRITTEN on a card HR has switched off, on no card, on no code; and with no team rows at hand the zone is not worked out (the role still is)', () => {
  assert.equal(CARD.cardPatch({ role: 'Field Officer - ALFA', zone: 'NORTH', status: 'Inactive' }, { role: 'MANAGER', teams: ['TEGETA'] }, TEAMS()), null);
  assert.equal(CARD.cardPatch({ role: 'Field Officer - ALFA', zone: 'NORTH', status: ' inactive ' }, { role: 'MANAGER', teams: ['TEGETA'] }, TEAMS()), null);
  assert.equal(CARD.cardPatch(null, { role: 'MANAGER', teams: ['TEGETA'] }, TEAMS()), null);
  assert.equal(CARD.cardPatch({ role: 'Manager', zone: '' }, null, TEAMS()), null);
  assert.deepEqual(CARD.cardPatch({ role: 'Field Officer - ALFA', zone: 'NORTH' }, { role: 'MANAGER', teams: ['TEGETA'] }, null), { role: 'MANAGER - TEGETA' });
  assert.equal(CARD.cardPatch({ role: 'Manager - TEGETA', zone: 'NORTH' }, { role: 'MANAGER', teams: ['TEGETA'] }, null), null, 'a stale zone alone is not seen without the teams');
});

test('THE LINE ON THE AUDIT RECORD names the staff ID and each box that changed as "was > now": never a name, never a code, never longer than the column', () => {
  const s = CARD.cardSubject({ id: ID, role: 'Field Officer - MBEZI', zone: 'NORTH' }, { role: 'MANAGER - TEGETA', zone: 'COAST' });
  assert.equal(s, 'staff=AA/005/2026 role=Field Officer - MBEZI > MANAGER - TEGETA zone=NORTH > COAST');
  assert.equal(CARD.cardSubject({ id: ID, role: null, zone: '' }, { role: 'OPM' }), 'staff=AA/005/2026 role=- > OPM');
  assert.equal(CARD.cardSubject({ id: ID, role: 'GMO', zone: null }, { zone: 'COAST' }), 'staff=AA/005/2026 zone=- > COAST');
  assert.equal(/(^|\s)code=/.test(s), false, 'the audit record masks what follows "code=": nothing here is one');
  assert.ok(CARD.cardSubject({ id: ID, role: 'X'.repeat(300), zone: '' }, { role: 'Y'.repeat(300) }).length <= 240);
  assert.equal(CARD.CARD_ACTION, 'cardFollowsCode');
});

/* ============================================================================================ HOPE Calls: a leader's sign-in */

test('THE OWNER\'S CASE: an officer who was promoted signs in to HOPE Calls with the manager\'s code and their staff ID, and their HR card becomes a manager\'s of that team and zone', async () => {
  const db = db_(staff(ID, 'NEEMA TEST', 'Field Officer - MBEZI', 'NORTH'), [code('MG1', 'NEEMA TEST', 'MANAGER', ['TEGETA'])]);
  const r = await leaderIn(db, 'MG1', 'aa/005/2026');
  assert.equal(r.ok, true);
  const row = cardOf(db);
  assert.equal(row.role, 'MANAGER - TEGETA');
  assert.equal(row.zone, 'COAST');
  assert.equal(row.updated_by, 'HOPE Calls');
  assert.equal(row.updated_at, new Date(NOW).toISOString());
  assert.equal(row.name, 'NEEMA TEST'); assert.equal(row.status, 'Active'); assert.equal(row.phone, '0712000000', 'nothing but the role and the zone is touched');
  const l = lines(db);
  assert.equal(l.length, 1, 'one line on the audit record');
  assert.deepEqual([l[0].actor_code, l[0].actor_name, l[0].actor_role, l[0].team, l[0].ok], ['MG1', 'NEEMA TEST', 'MANAGER', 'TEGETA', true]);
  assert.equal(l[0].subject, 'staff=AA/005/2026 role=Field Officer - MBEZI > MANAGER - TEGETA zone=NORTH > COAST');
  assert.equal(cardOf(db, 'AA/099/2026').role, 'Field Officer - ALFA', 'nobody else\'s card is touched');
  // the next sign-in finds the card in line: nothing is written a second time
  db._dump('staff_registry').find(s => s.id === ID).updated_at = 'MARK';
  assert.equal((await leaderIn(db, 'MG1', 'AA/005/2026')).ok, true);
  assert.equal(cardOf(db).updated_at, 'MARK');
  assert.equal(lines(db).length, 1);
});

test('the staff ID the code already carries is enough: a sign-in that types nothing brings the linked card into line too; a manager, who must type it, is followed when they do', async () => {
  // a GMO is not asked to type the staff ID at every sign-in (Part 291 asks the managers): the link on the code is what the sign-in proves
  const db = db_(staff(ID, 'ZAWADI TEST', 'Manager - ALFA', 'NORTH'), [code('GM2', 'ZAWADI TEST', 'GMO', ['TEGETA', 'UBUNGO'], { staff_id: ID })]);
  assert.equal((await leaderIn(db, 'GM2', '')).ok, true);
  assert.deepEqual([cardOf(db).role, cardOf(db).zone], ['GMO', 'COAST']);
  // a manager who types nothing is turned back by the rule of 22 Dec, in its own words, and the card is not touched; typed, it follows
  const mg = db_(staff(ID, 'ZAWADI TEST', 'Field Officer - ALFA', 'NORTH'), [code('MG2', 'ZAWADI TEST', 'MANAGER', ['TEGETA', 'UBUNGO'], { staff_id: ID })]);
  await assert.rejects(() => leaderIn(mg, 'MG2', ''), /Staff ID/);
  assert.equal(cardOf(mg).role, 'Field Officer - ALFA');
  assert.equal((await leaderIn(mg, 'MG2', ID)).ok, true);
  assert.equal(cardOf(mg).role, 'MANAGER', 'several teams: the role alone');
  assert.equal(cardOf(mg).zone, 'COAST', 'and the zone they all carry');
});

test('a manager whose code is of two zones or of every team, an office role and a GMO, each through the real sign-in', async () => {
  const two = db_(staff(ID, 'PILI TEST', 'Field Officer - ALFA', 'NORTH'), [code('MG3', 'PILI TEST', 'MANAGER', ['ALFA', 'TEGETA'])]);
  await leaderIn(two, 'MG3', ID);
  assert.deepEqual([cardOf(two).role, cardOf(two).zone], ['MANAGER', 'NORTH'], 'two zones: the zone HR typed stays');
  const all = db_(staff(ID, 'TUNU PILI', 'Manager - ALFA', 'NORTH'), [code('OP1', 'TUNU PILI', 'OPM', null)]);
  await leaderIn(all, 'OP1', ID);
  assert.deepEqual([cardOf(all).role, cardOf(all).zone], ['OPM', 'NORTH']);
  const pmo = db_(staff(ID, 'ASHA KIMARO', 'Field Officer - ALFA', 'NORTH'), [code('PM1', 'ASHA KIMARO', 'PMO COLLECTION', ['TEGETA', 'UBUNGO'])]);
  await leaderIn(pmo, 'PM1', ID);
  assert.deepEqual([cardOf(pmo).role, cardOf(pmo).zone], ['PMO COLLECTION', 'NORTH'], 'an office role: the zone is HR\'s, however sure the teams are');
  const gmo = db_(staff(ID, 'GMO TEST', 'GMO NORTH', 'NORTH'), [code('GM1', 'GMO TEST', 'GMO', ['TEGETA', 'UBUNGO'])]);
  await leaderIn(gmo, 'GM1', ID);
  assert.deepEqual([cardOf(gmo).role, cardOf(gmo).zone], ['GMO NORTH', 'COAST'], 'a GMO: the zone column follows the teams, the role text is HR\'s');
  assert.equal(lines(gmo)[0].subject, 'staff=AA/005/2026 zone=NORTH > COAST');
});

test('THE ADMIN ROLE NEVER REWRITES A CARD, at the phone\'s sign-in or on the Dashboard card', async () => {
  const db = db_(staff(ID, 'THE ADMIN', 'Manager - ALFA', 'NORTH'), []);
  assert.equal((await leaderIn(db, 'ADM', ID)).ok, true);
  const me = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'usermgmt'] };
  const out = await portalApi(db, me, 'leaderStaffIdSet', { staffId: ID }, NOW);
  assert.equal(out.ok, true); assert.equal('card' in out, false);
  assert.deepEqual([cardOf(db).role, cardOf(db).zone, cardOf(db).updated_by], ['Manager - ALFA', 'NORTH', undefined]);
  assert.equal(lines(db).length, 0);
});

test('A SIGN-IN THAT IS REFUSED WRITES NOTHING: the card is asked last, after every rule of the door has let the person in', async () => {
  const b = book(staff(ID, 'NEEMA TEST', 'Field Officer - MBEZI', 'NORTH'), [code('MG1', 'NEEMA TEST', 'MANAGER', ['TEGETA'])]);
  b.call_users.push({ user_id: 'uOff', name: 'NEEMA TEST', role: 'MANAGER', phone: '788000111', device_id: 'old', is_leader: true, active: false });   // the number as the sign-in files it
  _clearWidgetCache();
  const db = fakeDb(b);
  await assert.rejects(() => leaderIn(db, 'MG1', ID), /switched off/);
  assert.deepEqual([cardOf(db).role, cardOf(db).zone, cardOf(db).updated_by], ['Field Officer - MBEZI', 'NORTH', undefined]);
  assert.equal(lines(db).length, 0);
  // and the place in the source: after the handset is written, before the answer
  const core = read('api/_lib/call-core.js');
  const at = core.indexOf('await cardFollowsCode(db, cardAsk.teamRows ? cardAsk');
  assert.ok(at > core.indexOf("upsertSheddingCol_(db, 'call_users', vals, 'staff_id', 'user_id')"), 'after the handset is registered');
  assert.ok(at > core.indexOf("if (off && off.active === false) throw") && at > core.indexOf("if (acct && acct.active === false) throw"), 'after both doors\' last refusal');
  assert.ok(at < core.indexOf('if (isLostRole(role)) return { ok: true, userId: uid'), 'before the answer');
  assert.equal(core.split('cardFollowsCode(').length - 1, 1, 'asked in one place for both doors');
});

test('A WRITE THAT FAILS KEEPS NOBODY OUT: the sign-in stands, the card is as it was, and nothing is put on the audit record', async () => {
  const db = failing(db_(staff(ID, 'NEEMA TEST', 'Field Officer - MBEZI', 'NORTH'), [code('MG1', 'NEEMA TEST', 'MANAGER', ['TEGETA'])]), 'staff_registry',
    t => { t.update = () => ({ eq: async () => ({ error: { message: 'down' } }) }); return t; });
  assert.equal((await leaderIn(db, 'MG1', ID)).ok, true);
  assert.equal(cardOf(db).role, 'Field Officer - MBEZI');
  assert.equal(lines(db).length, 0);
  // and a write that throws outright is swallowed the same way
  const thrown = failing(db_(staff(ID, 'NEEMA TEST', 'Field Officer - MBEZI', 'NORTH'), [code('MG1', 'NEEMA TEST', 'MANAGER', ['TEGETA'])]), 'staff_registry',
    t => { t.update = () => { throw new Error('boom'); }; return t; });
  assert.equal((await leaderIn(thrown, 'MG1', ID)).ok, true);
  assert.equal(await CARD.cardFollowsCode(null, { card: { id: ID, role: 'X' }, code: { role: 'MANAGER' } }, NOW), null, 'no database at all: null, never a throw');
  assert.equal(await CARD.cardFollowsCode(thrown, null, NOW), null);
});

test('NO READ IS ADDED TO A SIGN-IN THAT CHANGES NOTHING: HR\'s card is read once (two more columns on the row the door always read), the teams once, and nothing else', async () => {
  const mk = () => db_(staff(ID, 'NEEMA TEST', 'Manager - TEGETA', 'COAST'), [code('MG1', 'NEEMA TEST', 'MANAGER', ['TEGETA'], { staff_id: ID })]);
  const db = mk(), asked = watched(db);
  assert.equal((await leaderIn(db, 'MG1', ID)).ok, true);
  assert.equal(asked.filter(n => n === 'staff_registry').length, 1, asked.join(','));
  assert.equal(asked.filter(n => n === 'teams').length, 1, 'the kept copy the top of the sign-in filled: ' + asked.join(','));
  assert.equal(asked.includes('audit_log'), false);
  // the whole list of tables, held: a sign-in whose card needs a rewrite asks exactly three things more, all after everything the sign-in always asked:
  // is this a code several people share (one settings row, through the half-minute memo), the UPDATE, and the audit line
  const other = db_(staff(ID, 'NEEMA TEST', 'Field Officer - MBEZI', 'NORTH'), [code('MG1', 'NEEMA TEST', 'MANAGER', ['TEGETA'], { staff_id: ID })]);
  const more = watched(other);
  assert.equal((await leaderIn(other, 'MG1', ID)).ok, true);
  assert.deepEqual(more, asked.concat(['settings', 'staff_registry', 'audit_log']), 'what a rewrite adds, and where');
  assert.ok(/select\('id, name, status, role, zone'\)\.eq\('id', effectiveStaffId\)/.test(read('api/_lib/call-core.js')), 'role and zone ride the read the door always made');
});

/* ============================================================================================ a code several people know */

test('THE OFFICERS\' DOOR: a person who had another role and holds no sign-in of their own becomes a field officer of the team whose code they used, with that team\'s zone', async () => {
  const db = db_(staff(ID, 'DAUDI A', 'Manager - ALFA', 'NORTH'), []);
  const r = await officerIn(db, 'TEG123', ID);
  assert.equal(r.ok, true); assert.equal(r.team, 'TEGETA');
  assert.deepEqual([cardOf(db).role, cardOf(db).zone, cardOf(db).updated_by], ['Field Officer - TEGETA', 'COAST', 'HOPE Calls']);
  const l = lines(db);
  assert.equal(l.length, 1);
  assert.deepEqual([l[0].actor_code, l[0].actor_name, l[0].actor_role, l[0].team], [CARD.CARD_PHONE_ACTOR, 'DAUDI A', 'Field Officer', 'TEGETA'], 'a team\'s code is not an access code: none is written');
  assert.equal(l[0].subject, 'staff=AA/005/2026 role=Manager - ALFA > Field Officer - TEGETA zone=NORTH > COAST');
});

test('THE GUARD OF 14 DEC IS KEPT: a team\'s code never rewrites the card of a person whose staff ID a sign-in of their own carries', async () => {
  const db = db_(staff(ID, 'FIKIRI PILI', 'Manager - ALFA', 'NORTH'), [code('MG9', 'FIKIRI PILI', 'MANAGER', ['ALFA'], { staff_id: ID })]);
  assert.equal((await officerIn(db, 'TEG123', ID)).ok, true, 'they are signed in as an officer of that team all the same');
  assert.deepEqual([cardOf(db).role, cardOf(db).zone, cardOf(db).updated_by], ['Manager - ALFA', 'NORTH', undefined]);
  assert.equal(lines(db).length, 0);
  // a lost phone's code is nobody's sign-in: it does not hold the card back
  const lost = db_(staff(ID, 'FIKIRI PILI', 'Manager - ALFA', 'NORTH'), [code('LP1', 'FIKIRI PILI', LOST_ROLE, [], { staff_id: ID })]);
  await officerIn(lost, 'TEG123', ID);
  assert.equal(cardOf(lost).role, 'Field Officer - TEGETA');
  // nor is a code several people share (a link left on one from before that rule names no one)
  const desk = db_(staff(ID, 'FIKIRI PILI', 'Customer Service', 'HQ'), [code('CS1', 'THE DESK', 'Customer Service', [], { staff_id: ID })],
    { settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: OWN.OWN_ID_KEY, value: 'Customer Service' }] });
  await officerIn(desk, 'TEG123', ID);
  assert.equal(cardOf(desk).role, 'Field Officer - TEGETA');
});

test('NOTHING IS WRITTEN ON A DOUBT: when the access codes cannot be read, a code several people know leaves the card as it is and the person is signed in', async () => {
  const db = failing(db_(staff(ID, 'DAUDI A', 'Manager - ALFA', 'NORTH'), []), 'access_codes',
    t => { const select = t.select.bind(t); t.select = (...a) => (a[0] === 'code, role' ? { eq: async () => ({ data: null, error: { message: 'down' } }) } : select(...a)); return t; });
  assert.equal((await officerIn(db, 'TEG123', ID)).ok, true);
  assert.equal(cardOf(db).role, 'Manager - ALFA');
  assert.equal(lines(db).length, 0);
});

test('THE OFFICERS\' OWN RULE IS AS IT WAS: a field officer\'s team follows their team\'s code by the door itself, and a card the request screens read as an officer\'s is not respelt', async () => {
  const fo = db_(staff(ID, 'OFFICER ONE', 'Field Officer - ALFA', 'NORTH'), []);
  await officerIn(fo, 'TEG123', ID);
  assert.equal(cardOf(fo).role, 'Field Officer - TEGETA', 'the correction of 12 Dec');
  assert.equal(lines(fo).length, 0, 'the door\'s own correction, not this rule\'s: no line of this rule');
  const loan = db_(staff(ID, 'OFFICER TWO', 'LOAN OFFICER - ALFA', 'NORTH'), []), asked = watched(loan);
  await officerIn(loan, 'TEG123', ID);
  assert.deepEqual([cardOf(loan).role, cardOf(loan).zone, cardOf(loan).updated_by], ['LOAN OFFICER - ALFA', 'NORTH', undefined], 'exactly as before this rule');
  assert.equal(asked.includes('access_codes'), false, 'and nothing is read for it');
  assert.ok(read('api/_lib/call-core.js').includes('else if (!roleSame(staffRow.role, FIELD_OFFICER_ROLE)) {'), 'the new branch hangs from the old one and takes only a card of another role');
});

test('A CODE THAT SEVERAL PEOPLE SHARE: the person who types their own staff ID has their card follow the code\'s role, unless a sign-in of their own carries that ID', async () => {
  const named = { settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: OWN.OWN_ID_KEY, value: 'Customer Service' }] };
  const db = db_(staff(ID, 'BETA LEADER', 'Field Officer - ALFA', 'NORTH'), [code('CS1', 'THE DESK', 'Customer Service', [])], named);
  const r = await leaderIn(db, 'CS1', ID);
  assert.equal(r.ok, true); assert.equal(r.ownId, ID, 'the shared code\'s own answer is as it was');
  assert.deepEqual([cardOf(db).role, cardOf(db).zone], ['Customer Service', 'NORTH'], 'the role as the code spells it; the zone is HR\'s');
  assert.equal(db._dump('access_codes').find(c => c.code === 'CS1').staff_id, null, 'and the shared code is still given nobody\'s staff ID');
  const own = db_(staff(ID, 'BETA LEADER', 'Manager - ALFA', 'NORTH'), [code('CS1', 'THE DESK', 'Customer Service', []), code('MG9', 'BETA LEADER', 'MANAGER', ['ALFA'], { staff_id: ID })], named);
  assert.equal((await leaderIn(own, 'CS1', ID)).ok, true);
  assert.equal(cardOf(own).role, 'Manager - ALFA', 'a manager at the desk\'s code stays a manager on HR\'s card');
  // a link left on the shared code itself from before that rule: the person who types that ID is still followed (the shared code is nobody's own sign-in)
  const stale = db_(staff(ID, 'BETA LEADER', 'Field Officer - ALFA', 'NORTH'), [code('CS1', 'THE DESK', 'Customer Service', [], { staff_id: ID })], named);
  assert.equal((await leaderIn(stale, 'CS1', ID)).ok, true);
  assert.equal(cardOf(stale).role, 'Customer Service');
});

/* ============================================================================================ the portal: the Dashboard card and the sign-in */

test('THE DASHBOARD\'S STAFF ID CARD follows the same rule and says what it wrote; with nothing to change it says nothing', async () => {
  const db = db_(staff(ID, 'NEEMA TEST', 'Field Officer - MBEZI', 'NORTH'), [code('MG1', 'NEEMA TEST', 'MANAGER', ['TEGETA'])]);
  const me = { code: 'MG1', name: 'NEEMA TEST', role: 'MANAGER', teams: ['TEGETA'], tabs: ['dashboard'] };
  const out = await portalApi(db, me, 'leaderStaffIdSet', { staffId: ID }, NOW);
  assert.deepEqual(out, { ok: true, staffId: ID, name: 'NEEMA TEST', card: { role: 'MANAGER - TEGETA', zone: 'COAST' } });
  assert.deepEqual([cardOf(db).role, cardOf(db).zone, cardOf(db).updated_by], ['MANAGER - TEGETA', 'COAST', 'HOPE PMO']);
  assert.equal(lines(db).length, 1);
  const again = await portalApi(db, me, 'leaderStaffIdSet', { staffId: ID }, NOW);
  assert.deepEqual(again, { ok: true, staffId: ID, name: 'NEEMA TEST' });
  assert.equal(lines(db).length, 1);
});

function fakeRes() {
  const res = { statusCode: 200, body: null, setHeader() {}, status(c) { res.statusCode = c; return res; }, json(o) { res.body = o; return res; }, end() { return res; } };
  return res;
}
const dropMemos = () => { OWN.clearOwnIdCache(supabase); clearLinkRolesCache(supabase); clearSystemOpenCache(supabase); };
/** Drive the REAL /api/me handler once against a fake database standing in for the module's own client (the harness of test/own-id.test.mjs). */
async function me(db, credential, query = { zone: '1' }) {
  const orig = { from: supabase.from, rpc: supabase.rpc };
  supabase.from = db.from; supabase.rpc = db.rpc;
  dropMemos();
  try { const res = fakeRes(); await meHandler({ method: 'GET', headers: { 'user-agent': UA }, query: { code: credential, via: 'web', ...query } }, res); return res; }
  finally { supabase.from = orig.from; supabase.rpc = orig.rpc; dropMemos(); }
}

test('THE PORTAL\'S SIGN-IN: the card the code is linked to follows the code (from the team rows the sign-in\'s own zone read answered with), and the page is answered as before', async () => {
  const db = db_(staff(ID, 'NEEMA TEST', 'Field Officer - MBEZI', 'NORTH'), [code('MG1', 'NEEMA T', 'MANAGER', ['TEGETA'], { staff_id: ID })]);
  const res = await me(db, 'MG1');
  assert.equal(res.statusCode, 200); assert.equal(res.body.ok, true);
  assert.equal(res.body.name, 'NEEMA TEST', 'HR\'s spelling still shows beside the sign-in');
  assert.deepEqual([cardOf(db).role, cardOf(db).zone, cardOf(db).updated_by], ['MANAGER - TEGETA', 'COAST', 'HOPE PMO']);
  const l = lines(db);
  assert.equal(l.length, 1);
  assert.deepEqual([l[0].actor_code, l[0].actor_name, l[0].actor_role], ['MG1', 'NEEMA T', 'MANAGER']);
});

test('THE PORTAL\'S SIGN-IN READS NOTHING MORE FOR THE WHOLE RULE: a linked sign-in asks one table more than an unlinked one (HR\'s card, once); the teams are the rows its own zone read answered with', async () => {
  const tally = a => { const m = {}; for (const n of a) m[n] = (m[n] || 0) + 1; return m; };
  const plain = db_(staff(ID, 'NEEMA TEST', 'Manager - TEGETA', 'COAST'), [code('MG1', 'NEEMA T', 'MANAGER', ['TEGETA'])]), a0 = watched(plain);
  assert.equal((await me(plain, 'MG1')).body.ok, true);
  const linked = db_(staff(ID, 'NEEMA TEST', 'Manager - TEGETA', 'COAST'), [code('MG1', 'NEEMA T', 'MANAGER', ['TEGETA'], { staff_id: ID })]), a1 = watched(linked);
  assert.equal((await me(linked, 'MG1')).body.ok, true);
  const want = tally(a0); want.staff_registry = (want.staff_registry || 0) + 1;
  assert.deepEqual(tally(a1), want, 'in line: ' + a1.join(','));
  assert.equal(want.teams, tally(a0).teams, 'the teams are asked exactly as often as an unlinked sign-in asks them');
  // WHAT A WRITE COSTS: the UPDATE and the line on the audit record, and no read (the teams are not asked a second time)
  const wrote = { ...want }; wrote.staff_registry += 1; wrote.audit_log = (wrote.audit_log || 0) + 1;
  // a role that is right with a stale zone is brought into line here too, as at HOPE Calls' sign-in
  const stale = db_(staff(ID, 'NEEMA TEST', 'Manager - TEGETA', 'NORTH'), [code('MG1', 'NEEMA T', 'MANAGER', ['TEGETA'], { staff_id: ID })]), a2 = watched(stale);
  assert.equal((await me(stale, 'MG1')).body.ok, true);
  assert.deepEqual(tally(a2), wrote, 'a stale zone: ' + a2.join(','));
  assert.deepEqual([cardOf(stale).role, cardOf(stale).zone, cardOf(stale).updated_by], ['Manager - TEGETA', 'COAST', 'HOPE PMO']);
  assert.equal(lines(stale)[0].subject, 'staff=AA/005/2026 zone=NORTH > COAST');
  // a manager who moved team inside the same role: the team inside the role (HR's own role word kept) and the zone
  const moved = db_(staff(ID, 'NEEMA TEST', 'Manager - MBEZI', 'NORTH'), [code('MG1', 'NEEMA T', 'MANAGER', ['TEGETA'], { staff_id: ID })]), a3 = watched(moved);
  assert.equal((await me(moved, 'MG1')).body.ok, true);
  assert.deepEqual(tally(a3), wrote, 'a manager who moved: ' + a3.join(','));
  assert.deepEqual([cardOf(moved).role, cardOf(moved).zone], ['Manager - TEGETA', 'COAST']);
  // a role that changed: the same two writes, and still no second read of the teams
  const promoted = db_(staff(ID, 'NEEMA TEST', 'Field Officer - MBEZI', 'NORTH'), [code('MG1', 'NEEMA T', 'MANAGER', ['TEGETA'], { staff_id: ID })]), a4 = watched(promoted);
  assert.equal((await me(promoted, 'MG1')).body.ok, true);
  assert.deepEqual(tally(a4), wrote, 'a role that changed: ' + a4.join(','));
  assert.deepEqual([cardOf(promoted).role, cardOf(promoted).zone], ['MANAGER - TEGETA', 'COAST']);
  // a GMO: the role text is HR's, the zone follows the code's teams
  const gmo = db_(staff(ID, 'THE GMO', 'GMO KAGERA', 'NORTH'), [code('GM1', 'THE GMO', 'GMO', ['TEGETA', 'UBUNGO'], { staff_id: ID })]);
  assert.equal((await me(gmo, 'GM1')).body.ok, true);
  assert.deepEqual([cardOf(gmo).role, cardOf(gmo).zone], ['GMO KAGERA', 'COAST']);
  // and a second sign-in of each writes nothing more
  for (const db of [stale, moved, promoted, gmo]) { const n = lines(db).length; await me(db, db === gmo ? 'GM1' : 'MG1'); assert.equal(lines(db).length, n); }
});

test('WHERE THE PORTAL\'S ZONE READ GAVE NO ROWS (it failed, or outlived its budget): a role that changed is still written and the teams are asked once more for its zone; a place alone waits for the next sign-in', async () => {
  const tally = a => { const m = {}; for (const n of a) m[n] = (m[n] || 0) + 1; return m; };
  /** The FIRST read of the teams fails (the sign-in's zone read); every later one answers. */
  const firstTeamsReadFails = db => { let n = 0; return failing(db, 'teams', t => (n++ === 0 ? { select: () => Promise.resolve({ data: null, error: { message: 'down' } }) } : t)); };
  const base = db_(staff(ID, 'NEEMA TEST', 'Manager - TEGETA', 'COAST'), [code('MG1', 'NEEMA T', 'MANAGER', ['TEGETA'], { staff_id: ID })]), a0 = watched(base);
  assert.equal((await me(base, 'MG1')).body.ok, true);
  assert.equal(a0.indexOf('teams') >= 0, true, 'the sign-in reads the teams for the zone beside the name');
  // the role changed: written, with the zone from ONE more read of the teams
  const promoted = firstTeamsReadFails(db_(staff(ID, 'NEEMA TEST', 'Field Officer - MBEZI', 'NORTH'), [code('MG1', 'NEEMA T', 'MANAGER', ['TEGETA'], { staff_id: ID })])), a1 = watched(promoted);
  const res = await me(promoted, 'MG1');
  assert.equal(res.body.ok, true); assert.equal(res.body.zone, '', 'the zone beside the name could not be read, and the sign-in stands');
  const more = tally(a0); more.teams += 1; more.staff_registry += 1; more.audit_log = (more.audit_log || 0) + 1;
  assert.deepEqual(tally(a1), more, 'a role that changed, with no rows at hand: ' + a1.join(','));
  assert.deepEqual([cardOf(promoted).role, cardOf(promoted).zone], ['MANAGER - TEGETA', 'COAST']);
  // only the place is stale: nothing is read for it and nothing written; the next sign-in, whose zone read answers, brings it into line
  const stale = firstTeamsReadFails(db_(staff(ID, 'NEEMA TEST', 'Manager - TEGETA', 'NORTH'), [code('MG1', 'NEEMA T', 'MANAGER', ['TEGETA'], { staff_id: ID })])), a2 = watched(stale);
  assert.equal((await me(stale, 'MG1')).body.ok, true);
  assert.deepEqual(tally(a2), tally(a0), 'a place alone, with no rows at hand: ' + a2.join(','));
  assert.deepEqual([cardOf(stale).zone, lines(stale).length], ['NORTH', 0]);
  assert.equal((await me(stale, 'MG1')).body.ok, true);
  assert.deepEqual([cardOf(stale).zone, lines(stale).length], ['COAST', 1]);
});

test('THE PORTAL\'S SIGN-IN WAITS FOR ITS OWN ZONE READ rather than read the teams a second time: a teams read slower than every other read still gives the rule its rows', async () => {
  const tally = a => { const m = {}; for (const n of a) m[n] = (m[n] || 0) + 1; return m; };
  /** Every read of the teams answers 40 ms late (well inside the zone read's budget); everything else answers at once. */
  const slowTeams = db => failing(db, 'teams', t => ({ select: (...a) => new Promise(resolve => setTimeout(() => resolve(t.select(...a)), 40)) }));
  const base = slowTeams(db_(staff(ID, 'NEEMA TEST', 'Manager - TEGETA', 'COAST'), [code('MG1', 'NEEMA T', 'MANAGER', ['TEGETA'], { staff_id: ID })])), a0 = watched(base);
  const first = await me(base, 'MG1');
  assert.equal(first.body.ok, true); assert.equal(first.body.zone, 'COAST', 'the zone beside the name is read');
  const stale = slowTeams(db_(staff(ID, 'NEEMA TEST', 'Manager - TEGETA', 'NORTH'), [code('MG1', 'NEEMA T', 'MANAGER', ['TEGETA'], { staff_id: ID })])), a1 = watched(stale);
  assert.equal((await me(stale, 'MG1')).body.ok, true);
  const wrote = tally(a0); wrote.staff_registry += 1; wrote.audit_log = (wrote.audit_log || 0) + 1;
  assert.deepEqual(tally(a1), wrote, 'the one teams read, the UPDATE and the audit line: ' + a1.join(','));
  assert.deepEqual([cardOf(stale).zone, lines(stale).length], ['COAST', 1]);
  const promoted = slowTeams(db_(staff(ID, 'NEEMA TEST', 'Field Officer - MBEZI', 'NORTH'), [code('MG1', 'NEEMA T', 'MANAGER', ['TEGETA'], { staff_id: ID })])), a2 = watched(promoted);
  assert.equal((await me(promoted, 'MG1')).body.ok, true);
  assert.deepEqual(tally(a2), wrote, 'a role that changed asks the teams no second time: ' + a2.join(','));
  assert.deepEqual([cardOf(promoted).role, cardOf(promoted).zone], ['MANAGER - TEGETA', 'COAST']);
});

test('THE PORTAL\'S SIGN-IN writes nothing for the page\'s version checks, for the ADMIN role, for a view-only code, or for a code several people share', async () => {
  const card = () => staff(ID, 'NEEMA TEST', 'Field Officer - MBEZI', 'NORTH');
  const same = db => assert.deepEqual([cardOf(db).role, cardOf(db).zone, cardOf(db).updated_by, lines(db).length], ['Field Officer - MBEZI', 'NORTH', undefined, 0]);
  const poll = db_(card(), [code('MG1', 'NEEMA T', 'MANAGER', ['TEGETA'], { staff_id: ID })]), asked = watched(poll);
  assert.equal((await me(poll, 'MG1', {})).body.ok, true);
  same(poll); assert.equal(asked.includes('staff_registry'), false, 'the version check never reads HR at all');
  const adm = db_(card(), []);
  adm._dump('access_codes').find(c => c.code === 'ADM').staff_id = ID;
  assert.equal((await me(adm, 'ADM')).body.ok, true); same(adm);
  const view = db_(card(), [code('VW1', 'THE VIEWER', 'AUDITOR', null, { staff_id: ID })]);
  assert.equal((await me(view, 'VW1')).body.ok, true); same(view);
  // a shared code that still carries one person's link from before the rule of 26 Dec: whoever signs in with it, that person's card is left alone
  const desk = db_(card(), [code('CS1', 'THE DESK', 'Customer Service', [], { staff_id: ID })],
    { settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: OWN.OWN_ID_KEY, value: 'Customer Service' }] });
  const res = await me(desk, 'CS1' + OWN.OWN_ID_SEP + 'AA/099/2026');
  assert.equal(res.body.ok, true); assert.equal(res.body.ownId, true);
  same(desk);
  assert.equal(cardOf(desk, 'AA/099/2026').role, 'Field Officer - ALFA', 'nor is the card of the person who typed their own ID rewritten at this door');
  const src = read('api/me.js');
  assert.ok(src.includes('if (linkedCard && !user.ownId) {'), 'a shared code is not asked here');
  assert.ok(src.includes("linkedStaffName(user.code, supabase, card => { linkedCard = card; })"), 'the card rides the read that shows HR\'s name');
});

/* ============================================================================================ where the rule lives */

test('ONE DEFINITION, AND NOTHING ON AN UPLOAD: the four doors import the one module; the upload door and the sign-in gate do not; the role and zone readings are the shared ones', () => {
  for (const f of ['api/_lib/call-core.js', 'api/_lib/portal-core.js', 'api/me.js']) assert.ok(/import \{ cardFollowsCode \} from '\.\/(_lib\/)?card-follows-code\.js';/.test(read(f)), f);
  for (const f of ['api/upload.js', 'api/_lib/auth.js', 'api/call.js']) assert.equal(/from '\.\/(_lib\/)?card-follows-code\.js'/.test(read(f)), false, f + ' does not load the rule');
  const rule = read('api/_lib/card-follows-code.js');
  assert.ok(rule.includes("import { roleSame, roleWithTeam, roleColumnOf } from './role-words.js';"), 'the request screens\' own reading of a role');
  assert.ok(rule.includes("import { teamsOneZone } from './zone.js';"), 'the one zone rule');
  assert.equal(/from\('staff_registry'\)\s*\.(insert|upsert|delete)/.test(rule), false, 'it only ever updates one row');
  assert.equal(rule.split(".from('staff_registry')").length - 1, 1, 'one write, by the primary key');
  assert.ok(/\.update\(\{ \.\.\.patch, updated_by: [^}]+\}\)\s*\.eq\('id', card\.id\)/.test(rule));
  // the role rules were MOVED, not copied: portal-core.js no longer defines them
  const core = read('api/_lib/portal-core.js');
  assert.equal(/function advRoleSame_\(|const ADV_ROLE_ALIAS = |function roleColumnOf\(/.test(core), false);
  assert.ok(core.includes("import { roleWords as advRoleWords_, roleSame as advRoleSame_, roleWithTeam, TEAM_ROLE_COLS, roleColumnOf } from './role-words.js';"));
  assert.equal(RW.roleSame('MANAGER', 'PMO MANAGER'), false); assert.equal(RW.roleSame('CALL AGENT', 'Customer Service'), true); assert.equal(RW.roleSame('', 'MANAGER'), false);
  assert.equal(RW.roleWithTeam('Manager - ALFA', 'TEGETA'), 'Manager - TEGETA'); assert.equal(RW.roleWithTeam('  ', 'TEGETA'), null);
});
