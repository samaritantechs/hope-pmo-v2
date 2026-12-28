// WHOSE A STAFF ID IS (handbook Part 314). Made-up names and IDs only.
//   "Solve it now And solve how we tackle such in the future too bro"   -- the owner, 23 Dec 2026, under an answer that showed one manager's staff ID on another manager's sign-in
// As built on 23 Dec: a typed ID was written only on a sign-in that could be the person HR names, and a wrong link was taken off only when the typer clearly was that person.
//
// SINCE HANDBOOK PART 341 (28 Dec 2026) NOBODY IS REFUSED A STAFF ID THAT HR HOLDS:
//   "People are entering correct I'd and correct code and still can't login"
//   "Some staff had different roles before so when they login with correct Code or code and staff ID, the role sitting in db should update. Since I already gave them the
//    code to use"                                                       -- the owner, under a leader's sign-in answered "that staff ID is under another name"
// The names on a code and on an HR record prove nothing (a code handed on keeps the last holder's name), so they refuse nobody: a typed ID is ALWAYS written on the
// sign-in that types it, and where a sign-in of another name carried it, it is taken off that one first (one name for one staff ID, as before) and the move is kept.
// What stands: a code the admin gives to another name loses the last holder's HR record; User management shows each link, marks a strange name and takes one off.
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
const moves = db => db._dump('staff_id_dedupe_log').map(l => [l.code_name, l.code_role, l.staff_id, l.kept_on]);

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

test('a sign-in that could be that person no longer keeps the typer out: the ID moves to the code typed today, and the move is kept', async () => {
  const b = book();
  b.access_codes[0] = code('H1', 'RASHIDI MBWANA', 'MANAGER', { staff_id: 'AA/001/2026' });
  const db = fakeDb(b);
  assert.equal((await signIn(db, 'R1', 'AA/001/2026')).ok, true, 'from 23 to 28 Dec this sign-in was refused');
  assert.equal(linkOn(db, 'R1'), 'AA/001/2026');
  assert.equal(linkOn(db, 'H1'), null, 'one name for one staff ID');
  assert.deepEqual(moves(db), [['RASHIDI MBWANA', 'MANAGER', 'AA/001/2026', 'RASHIDI ZAWADI']]);
});

test('the typer need not clearly be that person: one word in common, or none at all, and the ID still follows the code they sign in with', async () => {
  const b = book();
  b.access_codes[1] = code('R1', 'RASHIDI MBWANA', 'MANAGER');
  const db = fakeDb(b);
  assert.equal((await signIn(db, 'R1', 'AA/001/2026')).ok, true);
  assert.equal(linkOn(db, 'R1'), 'AA/001/2026');
  assert.equal(linkOn(db, 'H1'), null);
  // none in common, and the sign-in that carries it IS under the name HR holds: a person on a code handed on, whose own ID still sits on the sign-in of the role they left
  const c = book();
  c.access_codes[0] = code('H1', 'RASHIDI OMARI ZAWADI', 'MANAGER', { staff_id: 'AA/001/2026' });
  c.access_codes[1] = code('R1', 'SECOND MANAGER', 'GMO');
  const moved = fakeDb(c);
  assert.equal((await signIn(moved, 'R1', 'AA/001/2026')).ok, true, 'the role they hold now is the code they were given');
  assert.equal(linkOn(moved, 'R1'), 'AA/001/2026');
  assert.equal(linkOn(moved, 'H1'), null);
  assert.deepEqual(moves(moved), [['RASHIDI OMARI ZAWADI', 'MANAGER', 'AA/001/2026', 'SECOND MANAGER']]);
});

test('a free ID under a name with nothing in common is linked, for a manager and for any other leader, and User management marks both', async () => {
  const db = fakeDb(book());
  assert.equal((await signIn(db, 'R1', 'AA/004/2026')).ok, true, 'a manager: the sign-in the owner was shown refusing on 28 Dec');
  assert.equal((await signIn(db, 'G1', 'AA/002/2026', 'dev-g', '0788000333')).ok, true, 'and another leader');
  assert.equal(linkOn(db, 'R1'), 'AA/004/2026');
  assert.equal(linkOn(db, 'G1'), 'AA/002/2026');
  const out = await portalApi(db, ADMIN, 'accessCodes', {}, NOW);
  for (const c of ['R1', 'G1']) assert.equal(out.rows.find(r => r.code === c).hr.odd, true, c + ' is marked: the names are shown to the admin, and refuse nobody');
  assert.deepEqual(moves(db), [], 'nobody carried either: nothing was moved');
});

/* THE OWNER'S CASE (28 Dec 2026): A CODE HANDED ON. The seat's code still says the last holder's name and carries the last holder's record; the person now given the
   code was an officer until now, so their own staff ID is on no sign-in. From 23 to 28 Dec they were told "that staff ID is under another name". */
test('a code handed on: the person given it signs in with their own staff ID, whichever of the two signs in first', async () => {
  const seat = () => {
    const b = book();
    b.access_codes[0] = code('H1', 'FIKIRI PILI', 'MANAGER', { staff_id: 'AA/002/2026' });
    b.access_codes.push(code('S2', 'SECOND MANAGER', 'MANAGER'));
    b.staff_registry.push(staff('AA/005/2026', 'OFFICER ONE', { role: 'Field Officer - ALFA' }));
    return fakeDb(b);
  };
  const db = seat();
  const r = await signIn(db, 'H1', 'AA/005/2026');
  assert.equal(r.ok, true, 'signed in with the code they were given and their own staff ID');
  assert.equal(linkOn(db, 'H1'), 'AA/005/2026', 'the code carries the record of the person who uses it now, not the last holder\'s');
  assert.equal(db._dump('call_users').find(u => u.user_id === r.userId).staff_id, 'AA/005/2026', 'and so does their handset');
  assert.equal(r.name, 'FIKIRI PILI', 'the name on the phone is still the code\'s, until the admin puts the new one on it (handbook Part 242)');
  const out = await portalApi(db, ADMIN, 'accessCodes', {}, NOW);
  assert.deepEqual(out.rows.find(x => x.code === 'H1').hr, { id: 'AA/005/2026', name: 'OFFICER ONE', odd: true }, 'User management shows whose record it is, in red: the name is put right there');
  // the last holder, on the code of the seat they moved to, types their own ID: nobody carries it now
  assert.equal((await signIn(db, 'S2', 'AA/002/2026', 'dev-s2', '0788000555')).ok, true);
  assert.equal(linkOn(db, 'S2'), 'AA/002/2026');
  assert.deepEqual(moves(db), [], 'neither sign-in took anything from anybody');
  // the other order: the last holder signs in first, while the seat they left still carries their record under their own name
  const other = seat();
  assert.equal((await signIn(other, 'S2', 'AA/002/2026', 'dev-s2', '0788000555')).ok, true, 'from 20 to 28 Dec: "already linked to another person\'s sign-in"');
  assert.equal(linkOn(other, 'S2'), 'AA/002/2026');
  assert.equal(linkOn(other, 'H1'), null, 'it left the seat with them');
  assert.equal((await signIn(other, 'H1', 'AA/005/2026')).ok, true);
  assert.equal(linkOn(other, 'H1'), 'AA/005/2026');
  assert.deepEqual(moves(other), [['FIKIRI PILI', 'MANAGER', 'AA/002/2026', 'SECOND MANAGER']]);
});

/* WHAT IS STILL REFUSED AT THE DOOR, IN THE OWNER'S OWN WORDS OF 22 DEC ("inputs wrong id or nothing"): an ID HR does not hold, one HR has switched off, and nothing
   typed by a role that must type it (test/call-staff-id.test.mjs holds the three). And what the door costs now: HR is asked for the ONE card, by its ID. */
test('the door reads no name: a sign-in under a name with nothing in common asks HR for the one card by its ID, and for nothing more', async () => {
  const db = fakeDb(book());
  // READS are counted (a select on HR's table), not writes: since handbook Part 342 the card this sign-in proves may be WRITTEN once, to follow the code.
  const from = db.from.bind(db), asked = [];
  db.from = name => {
    const t = from(name);
    if (name === 'staff_registry') { const select = t.select.bind(t); t.select = (...a) => { asked.push(a[0]); return select(...a); }; }
    return t;
  };
  assert.equal((await signIn(db, 'R1', 'AA/004/2026')).ok, true);
  assert.equal(asked.length, 1, 'one read of HR (Part 314 read one row more for each word of the name): ' + asked.join(' | '));
  assert.equal(asked[0], 'id, name, status, role, zone', 'the one row, by its ID: role and zone ride it for the card rule, and no name is asked for');
  await assert.rejects(() => signIn(fakeDb(book()), 'R1', 'ZZ/999/2026'), e => e.message === ID.CALL_ID_UNKNOWN, 'an ID HR does not hold is still refused');
});

test('a move that cannot be written keeps nobody out of HOPE Calls: the other sign-in keeps the ID, this one is not given it, and the person is signed in; the Dashboard card says to try again', async () => {
  const stuck = db => {
    const from = db.from.bind(db);
    db.from = name => {
      const t = from(name);
      if (name !== 'access_codes') return t;
      const update = t.update.bind(t);
      t.update = patch => (patch && patch.staff_id === null ? { in: async () => ({ error: { message: 'down' } }) } : update(patch));
      return t;
    };
    return db;
  };
  const db = stuck(fakeDb(book()));
  const r = await signIn(db, 'R1', 'AA/001/2026');
  assert.equal(r.ok, true, 'signed in all the same');
  assert.equal(linkOn(db, 'H1'), 'AA/001/2026', 'kept where it was');
  assert.equal(linkOn(db, 'R1'), null, 'never two names for one staff ID');
  assert.equal(db._dump('call_users').find(u => u.user_id === r.userId).staff_id, 'AA/001/2026', 'the handset carries what was typed');
  assert.deepEqual(moves(db), [], 'nothing was moved, so nothing is logged');
  const me = { code: 'R1', name: 'RASHIDI ZAWADI', role: 'MANAGER', teams: ['ALFA'], tabs: [] };
  const card = stuck(fakeDb(book()));
  await assert.rejects(() => portalApi(card, me, 'leaderStaffIdSet', { staffId: 'AA/001/2026' }, NOW),
    e => e.status === 400 && /^Staff ID haikuweza kuhifadhiwa sasa hivi\./.test(e.message) && /\/ The staff ID could not be saved just now\. Try again in a moment\.$/.test(e.message));
  assert.equal(linkOn(card, 'R1'), null);
  assert.equal(linkOn(card, 'H1'), 'AA/001/2026');
});

test('a sign-in whose name HR has on no card (a nickname, a title) is never shut out either, and User management marks it', async () => {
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

test('the Dashboard card follows the same rule: a name with nothing in common is saved, and an ID another name carried moves to the card\'s own code', async () => {
  const db = fakeDb(book());
  const me = { code: 'R1', name: 'RASHIDI ZAWADI', role: 'MANAGER', teams: ['ALFA'], tabs: [] };
  assert.equal((await portalApi(db, me, 'leaderStaffIdSet', { staffId: 'AA/004/2026' }, NOW)).ok, true, 'from 23 to 28 Dec: a 400, "under another name"');
  assert.equal(linkOn(db, 'R1'), 'AA/004/2026');
  assert.equal((await portalApi(db, me, 'leaderStaffIdSet', { staffId: 'AA/001/2026' }, NOW)).ok, true);
  assert.equal(linkOn(db, 'R1'), 'AA/001/2026');
  assert.equal(linkOn(db, 'H1'), null);
  assert.deepEqual(moves(db), [['FIKIRI', 'MANAGER', 'AA/001/2026', 'RASHIDI ZAWADI']]);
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
