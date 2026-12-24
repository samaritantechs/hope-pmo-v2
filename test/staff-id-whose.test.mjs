// WHOSE A STAFF ID IS (handbook Part 314). Made-up names and IDs only.
//   "Solve it now And solve how we tackle such in the future too bro"   -- the owner, 23 Dec 2026, under an answer that showed one manager's staff ID on another manager's sign-in
// A typed ID is written only on a sign-in that could be the person HR names; a wrong link on a sign-in that could not be is taken off when the typer clearly is that person;
// a code given to another person loses the last holder's HR record; and User management shows each link and takes one off.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callApi } = await import('../api/_lib/call-core.js');
const { portalApi } = await import('../api/_lib/portal-core.js');
const ID = await import('../api/_lib/staff-id-link.js');

const NOW = Date.UTC(2026, 11, 23, 6, 0, 0);
const staff = (id, name, extra = {}) => ({ id, name, role: 'Manager', zone: 'NORTH', status: 'Active', phone: '0712000000', ...extra });
const code = (c, name, role, extra = {}) => ({ code: c, name, role, teams: ['ALFA'], tabs: [], staff_id: null, ...extra });
const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'usermgmt'] };

/* The case the owner met: HR's ID of RASHIDI OMARI ZAWADI sits on the sign-in of FIKIRI, and RASHIDI signs in on his own code. */
function book(extra = {}) {
  return {
    teams: [{ team: 'ALFA', gmo: 'GMO TEST', manager: 'FIKIRI', zone: 'NORTH', team_code: 'ALF123' }],
    access_codes: [
      code('H1', 'FIKIRI', 'MANAGER', { staff_id: 'AA/001/2026' }),
      code('R1', 'RASHIDI ZAWADI', 'MANAGER'),
      code('G1', 'ZUBERI HASSANI', 'GMO'),
      code('ADM', 'THE ADMIN', 'ADMIN', { teams: null }),
    ],
    staff_registry: [staff('AA/001/2026', 'RASHIDI OMARI ZAWADI'), staff('AA/002/2026', 'FIKIRI PILI'), staff('AA/003/2026', 'ZUBERI HASANI', { role: 'GMO' }), staff('AA/004/2026', 'SOMEBODY ELSE ENTIRELY')],
    call_users: [{ user_id: 'uH', name: 'FIKIRI', role: 'MANAGER', phone: '255712000001', device_id: 'dH', staff_id: 'AA/001/2026', is_leader: true }],
    settings: [], roles: [], staff_id_dedupe_log: [],
    ...extra,
  };
}
const signIn = (db, c, staffId, dev = 'dev-' + c, phone = '0788000111') => callApi(db, 'api_callRegister', [dev, '', '', c, phone, '', staffId], NOW);
const linkOn = (db, c) => db._dump('access_codes').find(x => x.code === c).staff_id;

test('two names: could be the same person, and clearly is', () => {
  assert.equal(ID.couldBe('RASHIDI ZAWADI', 'RASHIDI OMARI ZAWADI'), true);
  assert.equal(ID.clearlyIs('RASHIDI ZAWADI', 'RASHIDI OMARI ZAWADI'), true);
  assert.equal(ID.clearlyIs('rashidi', 'RASHIDI OMARI ZAWADI'), true, 'one word, and it is there');
  assert.equal(ID.couldBe('RASHIDI MBWANA', 'RASHIDI OMARI ZAWADI'), true, 'one word in common');
  assert.equal(ID.clearlyIs('RASHIDI MBWANA', 'RASHIDI OMARI ZAWADI'), false, 'another word says otherwise');
  assert.equal(ID.couldBe('FIKIRI', 'RASHIDI OMARI ZAWADI'), false);
  for (const [a, b] of [['MWAJUMA SHAURI', 'MWAJUMA SHAURY'], ['ABDALLAH', 'ABDALAH'], ['SHABANI', 'SHABAN'], ['ZUBERI HASSANI', 'ZUBERI HASANI']]) {
    assert.equal(ID.clearlyIs(a, b), true, `one letter apart: ${a} / ${b}`);
  }
  assert.equal(ID.couldBe('TUNU', 'TUNA'), true, 'four letters, one changed');
  assert.equal(ID.couldBe('ALI', 'ALY'), false, 'a short word must be the same');
  assert.equal(ID.couldBe('ASHA A', 'ANNA A'), false, 'an initial says nothing');
  assert.equal(ID.clearlyIs('', 'ANNA'), false);
  assert.equal(ID.couldBe('', ''), false);
  // a short form signs in as the person, and is never enough to TAKE an ID off somebody else (the strict reading keeps whole words)
  assert.equal(ID.couldBe('ZAWA MBWANA', 'RASHIDI OMARI ZAWADI'), true, 'one word begins the other');
  assert.equal(ID.couldBe('ZAW', 'RASHIDI OMARI ZAWADI'), false, 'three letters is not a short form');
  assert.equal(ID.clearlyIs('ZAWA', 'RASHIDI OMARI ZAWADI'), false, 'the strict reading is not widened');
});

test('the manager the ID belongs to signs in and it moves to them, off the wrong sign-in and off that handset, and the move is kept', async () => {
  const db = fakeDb(book());
  const r = await signIn(db, 'R1', 'aa/001/2026');
  assert.equal(r.ok, true);
  assert.equal(r.name, 'RASHIDI ZAWADI', 'the name stays the access code\'s');
  assert.equal(linkOn(db, 'R1'), 'AA/001/2026');
  assert.equal(linkOn(db, 'H1'), null, 'taken off the sign-in that could not be that person');
  assert.equal(db._dump('call_users').find(u => u.user_id === 'uH').staff_id, null, 'and off the handset signed in under that name');
  assert.equal(db._dump('call_users').find(u => u.user_id === r.userId).staff_id, 'AA/001/2026');
  assert.deepEqual(db._dump('staff_id_dedupe_log').map(l => [l.code_name, l.code_role, l.staff_id, l.kept_on]), [['FIKIRI', 'MANAGER', 'AA/001/2026', 'RASHIDI ZAWADI']]);
});

test('a sign-in that could be that person keeps it: the typer is refused and nothing is written', async () => {
  const b = book();
  b.access_codes[0] = code('H1', 'RASHIDI MBWANA', 'MANAGER', { staff_id: 'AA/001/2026' });
  const db = fakeDb(b);
  await assert.rejects(() => signIn(db, 'R1', 'AA/001/2026'), e => e.message === ID.CALL_ID_TAKEN);
  assert.equal(linkOn(db, 'R1'), null);
  assert.equal(linkOn(db, 'H1'), 'AA/001/2026');
  assert.equal(db._dump('call_users').length, 1, 'no handset was registered');
});

test('the typer must clearly be that person to take it: one word in common is not enough', async () => {
  const b = book();
  b.access_codes[1] = code('R1', 'RASHIDI MBWANA', 'MANAGER');
  const db = fakeDb(b);
  await assert.rejects(() => signIn(db, 'R1', 'AA/001/2026'), e => e.message === ID.CALL_ID_TAKEN);
  assert.equal(linkOn(db, 'H1'), 'AA/001/2026');
});

test('a free ID under a name with nothing in common is refused: a manager is sent to the GMO, another leader told to leave the box empty', async () => {
  const db = fakeDb(book());
  await assert.rejects(() => signIn(db, 'R1', 'AA/004/2026'), e => e.message === ID.CALL_ID_NAME);
  await assert.rejects(() => signIn(db, 'G1', 'AA/004/2026'), e => e.message === ID.STAFF_ID_NAME_PHONE);
  assert.equal(linkOn(db, 'R1'), null);
  assert.equal(linkOn(db, 'G1'), null);
  assert.equal((await signIn(db, 'G1', '')).ok, true, 'a GMO signs in with the box empty, as before');
  for (const w of [ID.CALL_ID_NAME, ID.STAFF_ID_NAME_PHONE, ID.STAFF_ID_NAME_PORTAL]) {
    assert.match(w, /^Staff ID hiyo ni ya jina lingine kwenye orodha ya wafanyakazi\./, 'Swahili first');
    assert.match(w, /\/ That staff ID is under another name in the staff registry\./, 'then English');
  }
});

test('a sign-in whose name HR has on no card (a nickname, a title) cannot be judged, so it is never shut out', async () => {
  const b = book();
  b.access_codes.push(code('N1', 'BOSI MKUBWA', 'MANAGER'));
  const db = fakeDb(b);
  assert.equal((await signIn(db, 'N1', 'AA/004/2026')).ok, true);
  assert.equal(linkOn(db, 'N1'), 'AA/004/2026');
  const out = await portalApi(db, ADMIN, 'accessCodes', {}, NOW);
  assert.equal(out.rows.find(r => r.code === 'N1').hr.odd, true, 'and User management marks it');
});

test('an ID with a spelling a letter apart is the person\'s own; a seat nobody holds and an admin are not read by their names', async () => {
  const db = fakeDb(book());
  assert.equal((await signIn(db, 'G1', 'AA/003/2026')).ok, true, 'HASSANI and HASANI');
  assert.equal(linkOn(db, 'G1'), 'AA/003/2026');
  db._dump('access_codes').push(code('V1', 'VACANT', 'GMO'));
  assert.equal((await signIn(db, 'V1', 'AA/004/2026', 'dv', '0788000222')).ok, true);
  const t = fakeDb(book());
  assert.equal((await portalApi(t, ADMIN, 'leaderStaffIdSet', { staffId: 'AA/004/2026' }, NOW)).ok, true);
  assert.equal(linkOn(t, 'ADM'), 'AA/004/2026');
});

test('a link a sign-in already carries is never judged again: it keeps signing in whatever its name', async () => {
  const b = book();
  b.access_codes[2] = code('G1', 'MENEJA WA KANDA', 'GMO', { staff_id: 'AA/004/2026' });
  const db = fakeDb(b);
  assert.equal((await signIn(db, 'G1', 'AA/004/2026')).ok, true);
  const me = { code: 'G1', name: 'MENEJA WA KANDA', role: 'GMO', teams: ['ALFA'], tabs: [] };
  assert.equal((await portalApi(db, me, 'leaderStaffIdSet', { staffId: 'AA/004/2026' }, NOW)).ok, true);
});

test('the Dashboard card moves it too, and refuses a name with nothing in common with a 400', async () => {
  const db = fakeDb(book());
  const me = { code: 'R1', name: 'RASHIDI ZAWADI', role: 'MANAGER', teams: ['ALFA'], tabs: [] };
  await assert.rejects(() => portalApi(db, me, 'leaderStaffIdSet', { staffId: 'AA/004/2026' }, NOW), e => e.status === 400 && e.message === ID.STAFF_ID_NAME_PORTAL);
  assert.equal(linkOn(db, 'R1'), null);
  assert.equal((await portalApi(db, me, 'leaderStaffIdSet', { staffId: 'AA/001/2026' }, NOW)).ok, true);
  assert.equal(linkOn(db, 'R1'), 'AA/001/2026');
  assert.equal(linkOn(db, 'H1'), null);
});

/* ---- a code given to another person ---- */
const save = (db, p) => portalApi(db, ADMIN, 'saveAccessCode', { teams: 'ALFA', ...p }, NOW);

test('a code given to another person loses the last holder\'s HR record, on the same code and on a new one', async () => {
  const a = fakeDb(book());
  const r = await save(a, { code: 'H1', name: 'ZUBERI MPYA', role: 'MANAGER' });
  assert.equal(r.linkRemoved, true);
  assert.equal(linkOn(a, 'H1'), null);
  const b = fakeDb(book());
  b._dump('access_codes')[0].staff_id = 'AA/002/2026';
  const s = await save(b, { code: 'H2', oldCode: 'H1', name: 'ZUBERI MPYA', role: 'MANAGER' });
  assert.equal(s.linkRemoved, true);
  assert.equal(linkOn(b, 'H2') || null, null, 'not carried to the new code either');
});

test('the same person keeps their record: a spelling put right, a fuller name, an admin\'s code, a change of teams only', async () => {
  for (const [name, start] of [['FIKIRI PILI', 'FIKIR'], ['FIKIRI PILI', 'FIKIRI PILI'], ['FIKIRI', 'FIKIRI PILI']]) {
    const db = fakeDb(book());
    Object.assign(db._dump('access_codes')[0], { name: start, staff_id: 'AA/002/2026' });
    const r = await save(db, { code: 'H1', name, role: 'MANAGER', teams: 'ALFA' });
    assert.equal(r.linkRemoved, undefined, start + ' -> ' + name);
    assert.equal(linkOn(db, 'H1'), 'AA/002/2026');
    const s = await save(db, { code: 'H3', oldCode: 'H1', name, role: 'MANAGER' });
    assert.equal(s.linkRemoved, undefined);
    assert.equal(linkOn(db, 'H3'), 'AA/002/2026', 'and a change of code carries it, as before');
  }
  const adm = fakeDb(book());
  adm._dump('access_codes').find(x => x.code === 'ADM').staff_id = 'AA/004/2026';
  const r = await save(adm, { code: 'ADM', name: 'ANOTHER NAME', role: 'ADMIN', teams: 'ALL' });
  assert.equal(r.linkRemoved, undefined);
  assert.equal(linkOn(adm, 'ADM'), 'AA/004/2026');
});

test('a GMO\'s new holder writes no zone on the last holder\'s record', async () => {
  const b = book();
  b.staff_registry[2].zone = 'PWANI';
  Object.assign(b.access_codes[2], { staff_id: 'AA/003/2026' });
  const db = fakeDb(b);
  const r = await save(db, { code: 'G1', name: 'MPYA KABISA', role: 'GMO' });
  assert.equal(r.linkRemoved, true);
  assert.equal(r.registry.why, 'unlinked');
  assert.equal(db._dump('staff_registry').find(s => s.id === 'AA/003/2026').zone, 'PWANI', 'untouched');
});

/* ---- the list and the button ---- */
test('User management shows whose record each sign-in carries, and marks a name with nothing in common', async () => {
  const b = book();
  b.access_codes[2].staff_id = 'AA/003/2026';
  b.access_codes.push(code('L1', 'LOST ONE', 'SIMU IMEPOTEA', { staff_id: 'AA/004/2026' }));
  const out = await portalApi(fakeDb(b), ADMIN, 'accessCodes', {}, NOW);
  const by = new Map(out.rows.map(r => [r.code, r]));
  assert.deepEqual(by.get('H1').hr, { id: 'AA/001/2026', name: 'RASHIDI OMARI ZAWADI', odd: true });
  assert.deepEqual(by.get('G1').hr, { id: 'AA/003/2026', name: 'ZUBERI HASANI' });
  assert.equal(by.get('R1').hr, undefined, 'no link, no line');
  assert.equal(by.get('L1').hr, undefined, 'a lost phone\'s sign-in shows none');
  const old = await portalApi(fakeDb(book(), { missingColumns: { access_codes: ['staff_id'] } }), ADMIN, 'accessCodes', {}, NOW);
  assert.equal(old.rows.length, 4, 'a database without the column lists the codes all the same');
  assert.ok(old.rows.every(r => r.hr === undefined));
});

test('Remove Staff ID takes the link off the sign-in and its handset, keeps it in the log, and needs the User management permission', async () => {
  const db = fakeDb(book());
  const r = await portalApi(db, ADMIN, 'unlinkStaffId', { code: 'H1', name: 'FIKIRI' }, NOW);
  assert.deepEqual([r.ok, r.staffId], [true, 'AA/001/2026']);
  assert.equal(linkOn(db, 'H1'), null);
  assert.equal(db._dump('access_codes').find(x => x.code === 'H1').name, 'FIKIRI', 'the sign-in itself stays');
  assert.equal(db._dump('call_users')[0].staff_id, null);
  assert.equal(db._dump('staff_id_dedupe_log')[0].kept_on, 'removed by THE ADMIN');
  assert.equal((await portalApi(db, ADMIN, 'unlinkStaffId', { code: 'H1' }, NOW)).already, true);
  await assert.rejects(() => portalApi(db, { ...ADMIN, tabs: ['dashboard'] }, 'unlinkStaffId', { code: 'R1' }, NOW), e => e.status === 403);
  await assert.rejects(() => portalApi(db, { ...ADMIN, readOnly: true }, 'unlinkStaffId', { code: 'R1' }, NOW), e => e.status === 403);
  await assert.rejects(() => portalApi(db, ADMIN, 'unlinkStaffId', { code: 'NOPE' }, NOW), /Msimbo huo haupo/);
});

test('a handset copy or a log that cannot be written never stops the sign-in', async () => {
  const b = book();
  delete b.staff_id_dedupe_log;
  const db = fakeDb(b, { missingTables: ['staff_id_dedupe_log'] });
  assert.equal((await signIn(db, 'R1', 'AA/001/2026')).ok, true);
  assert.equal(linkOn(db, 'R1'), 'AA/001/2026');
  assert.equal(linkOn(db, 'H1'), null);
});
