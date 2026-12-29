/* WHO SIGNS IN TO HOPE CALLS WITH A STAFF ID (handbook Part 291).
     "The managers - they should also use ID, so if field officer or managers inputs wrong id or nothing tell them to check their GMO" -- the owner, 22 December 2026
   A field officer always typed it; a manager must now too; every other leader is as before. Made-up names and IDs only.
   SINCE HANDBOOK PART 341 (28 Dec 2026) "wrong" is what the owner's words say and no more: nothing typed, an ID HR does not hold, an ID HR has switched off. An ID
   that HR holds is never refused, whoever's sign-in carried it and whatever the two names say: "People are entering correct I'd and correct code and still can't
   login ... Since I already gave them the code to use" -- the owner. It moves to the code the person signs in with (test/staff-id-whose.test.mjs holds the move).
   SINCE HANDBOOK PART 357 (29 Dec 2026) each refusal names PMO Data beside the GMO: "those who fail to do do are told to check with their GMO or PMO Data" (the owner;
   the first name the owner gave with it is in no file of the repository). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callApi, idRoleOf } = await import('../api/_lib/call-core.js');
const ID = await import('../api/_lib/staff-id-link.js');

const NOW = Date.UTC(2026, 11, 22, 6, 0, 0);
const staff = (id, name, extra = {}) => ({ id, name, role: 'Manager', zone: 'NORTH', status: 'Active', phone: '0712000000', ...extra });
const code = (c, name, role, extra = {}) => ({ code: c, name, role, teams: ['ALFA'], tabs: [], staff_id: null, ...extra });

function book(extra = {}) {
  return {
    teams: [{ team: 'ALFA', gmo: 'GMO TEST', manager: 'NEEMA TEST', zone: 'NORTH', team_code: 'ALF123' }],
    access_codes: [code('M1', 'NEEMA TEST', 'MANAGER'), code('G1', 'GMO TEST', 'GMO'), code('B1', 'PILI TEST', 'Manager - Alfa'),
      code('H1', 'HR TEST', 'MANAGEMENT'), code('M2', 'ZAWADI TEST', 'MANAGER', { staff_id: 'AA/002/2026' })],
    staff_registry: [staff('AA/001/2026', 'NEEMA TEST'), staff('AA/002/2026', 'ZAWADI TEST'), staff('AA/003/2026', 'PILI TEST'),
      staff('AA/009/2026', 'GONE TEST', { status: 'Inactive' }), staff('AA/007/2026', 'GMO TEST', { role: 'GMO' })],
    call_users: [], settings: [], roles: [], staff_id_dedupe_log: [],
    ...extra,
  };
}
const signIn = (db, c, staffId, dev = 'dev-' + c, phone = '0788000111') => callApi(db, 'api_callRegister', [dev, '', '', c, phone, '', staffId], NOW);
const refused = async (p, words) => assert.rejects(() => p, e => String(e.message) === words, words);
const nothingWritten = db => {
  assert.equal(db._dump('call_users').length, 0, 'no handset was registered');
  assert.equal(db._dump('access_codes').filter(c => c.staff_id && c.code !== 'M2').length, 0, 'no link was written');
};

test('a manager types a staff ID that HR holds and is active: nothing, a wrong one and an inactive one are refused, in words that send them to their GMO or PMO Data', async () => {
  for (const [typed, words] of [['', ID.CALL_ID_BLANK], ['ZZ/999/2026', ID.CALL_ID_UNKNOWN], ['AA/009/2026', ID.CALL_ID_INACTIVE]]) {
    const db = fakeDb(book());
    await refused(signIn(db, 'M1', typed), words);
    nothingWritten(db);
  }
  const db = fakeDb(book());
  const r = await signIn(db, 'M1', 'aa/001/2026');
  assert.equal(r.ok, true);
  assert.equal(r.name, 'NEEMA TEST', 'the name stays the access code\'s');
  assert.equal(db._dump('call_users')[0].staff_id, 'AA/001/2026');
  assert.equal(db._dump('access_codes').find(c => c.code === 'M1').staff_id, 'AA/001/2026', 'linked, as any leader\'s typed ID is');
  for (const w of [ID.CALL_ID_BLANK, ID.CALL_ID_UNKNOWN, ID.CALL_ID_INACTIVE]) {
    assert.match(w, /GMO wako au PMO Data\./, 'Swahili says the GMO or PMO Data');
    assert.match(w, /check with your GMO or PMO Data\.$/i, 'English says the GMO or PMO Data');
  }
  // and those three are the whole list: the two refusals of an ID that HR holds are said to nobody since Part 341
  for (const gone of ['CALL_ID_TAKEN', 'CALL_ID_NAME', 'STAFF_ID_TAKEN_PHONE', 'STAFF_ID_NAME_PHONE', 'STAFF_ID_TAKEN_PORTAL', 'STAFF_ID_NAME_PORTAL']) assert.equal(ID[gone], undefined, gone + ' is gone');
});

test('a link from an earlier sign-in does not stand in for typing it: nothing typed is refused all the same', async () => {
  const db = fakeDb(book());
  await refused(signIn(db, 'M2', ''), ID.CALL_ID_BLANK);
  assert.equal(db._dump('call_users').length, 0);
  assert.equal((await signIn(db, 'M2', 'AA/002/2026')).ok, true);
});

test('an ID that HR holds is never refused, though another person\'s sign-in carried it: the manager is signed in and the ID moves to the code they use today', async () => {
  const db = fakeDb(book());
  const linkOf = c => db._dump('access_codes').find(x => x.code === c).staff_id;
  const r = await signIn(db, 'M1', 'AA/002/2026');
  assert.equal(r.ok, true, 'signed in: a correct code and a staff ID HR holds');
  assert.equal(r.name, 'NEEMA TEST', 'under the name of the code they were given');
  assert.equal(linkOf('M1'), 'AA/002/2026', 'the ID is on the sign-in that typed it');
  assert.equal(linkOf('M2'), null, 'and no longer on the other name\'s: one name for one staff ID, as before');
  assert.equal(db._dump('call_users').find(u => u.user_id === r.userId).staff_id, 'AA/002/2026', 'the handset carries it');
  assert.deepEqual(db._dump('staff_id_dedupe_log').map(l => [l.code_name, l.code_role, l.staff_id, l.kept_on]), [['ZAWADI TEST', 'MANAGER', 'AA/002/2026', 'NEEMA TEST']], 'the move is kept');
  // the person it was taken from types it at their next sign-in and has it back: nobody is ever kept out
  assert.equal((await signIn(db, 'M2', 'AA/002/2026', 'dev-m2', '0788000444')).ok, true);
  assert.equal(linkOf('M2'), 'AA/002/2026'); assert.equal(linkOf('M1'), null);
});

test('every other leader is as before: a GMO signs in with nothing, an unknown ID is ignored, one another sign-in carried moves to them too; MANAGEMENT is not a manager', async () => {
  const db = fakeDb(book());
  assert.equal((await signIn(db, 'G1', '')).ok, true);
  assert.equal((await signIn(db, 'G1', 'ZZ/999/2026')).ok, true, 'an unknown ID is ignored for a GMO');
  assert.equal((await signIn(db, 'G1', 'AA/002/2026')).ok, true, 'an ID another sign-in carried is not refused');
  assert.equal(db._dump('access_codes').find(c => c.code === 'G1').staff_id, 'AA/002/2026');
  assert.equal(db._dump('access_codes').find(c => c.code === 'M2').staff_id, null);
  assert.equal((await signIn(db, 'H1', '', 'dev-h', '0788000222')).ok, true);
});

test('the manager is told by the level the role reads as, and the roles are a Settings row: blank is the default, a dash is nobody, a role added is asked too', async () => {
  const roles = ['MANAGER', 'Manager - Alfa', 'MENEJA', 'Branch Manager'];
  for (const r of roles) assert.equal(idRoleOf(r, ''), true, r);
  for (const r of ['GMO', 'OPM', 'OPERATIONS MANAGER', 'MANAGEMENT', 'ADMIN', '']) assert.equal(idRoleOf(r, null), false, r || 'blank');
  assert.equal(idRoleOf('MANAGER', '-'), false, 'a dash names nobody');
  assert.equal(idRoleOf('GMO', 'MANAGER; GMO'), true);
  await refused(signIn(fakeDb(book()), 'B1', ''), ID.CALL_ID_BLANK);                       // "Manager - Alfa"
  const off = fakeDb(book({ settings: [{ key: 'CALL_ID_ROLES', value: '-' }] }));
  assert.equal((await signIn(off, 'M1', '')).ok, true, 'the owner switched it off: a manager is as before');
  const gmo = fakeDb(book({ settings: [{ key: 'CALL_ID_ROLES', value: 'MANAGER, GMO' }] }));
  await refused(signIn(gmo, 'G1', ''), ID.CALL_ID_BLANK);
});

test('the block is for a manager HR holds: one card under the code\'s name, fuller names included; no card, or several that could be theirs, and nothing typed still signs in', async () => {
  const extra = [code('N1', 'HAMNA KADI', 'MANAGER'), code('N2', 'SIKUJUA', 'MANAGER'), code('N3', 'TATU TEST', 'MANAGER'), code('N4', 'HAKUNA MENEJA', 'MANAGER')];
  const cards = [staff('AA/011/2026', 'TATU MFANO TEST'), staff('AA/012/2026', 'SIKUJUA MOJA'), staff('AA/013/2026', 'SIKUJUA MBILI')];
  const make = () => { const b = book(); b.access_codes.push(...extra); b.staff_registry.push(...cards); return fakeDb(b); };
  await refused(signIn(make(), 'N3', ''), ID.CALL_ID_BLANK);                       // the card says a fuller name
  assert.equal((await signIn(make(), 'N1', '')).ok, true, 'no card under this name: nobody could give them an ID');
  assert.equal((await signIn(make(), 'N2', '')).ok, true, 'two cards could be theirs');
  assert.equal((await signIn(make(), 'N4', '')).ok, true, 'a code that is not a person');
  await refused(signIn(make(), 'N1', 'ZZ/999/2026'), ID.CALL_ID_UNKNOWN);            // a WRONG id is always said
  const down = make(); const from = down.from.bind(down); let n = 0;
  down.from = name => { if (name === 'staff_registry' && ++n) throw new Error('down'); return from(name); };
  assert.equal((await signIn(down, 'N3', '')).ok, true, 'a name that cannot be looked up asks nobody');
});

/* RESTATED ON 26 DEC 2026 (handbook Part 334), WITH THE REASON: until then a good ID read no Settings row at all. A code that several people share must never be
   given one person's staff ID, and whether a code is such a code is a Settings row, so the row is asked in ONE place more: where a link is about to be WRITTEN, the first
   time a code and a staff ID meet (call-core.js sharedCode_ counts it: one small row, through a half-minute memo). The steady state is as it was: a leader whose code
   already carries the ID they type reads no Settings row. And where a sign-in is about to fail the staff ID test, the place that always read one Settings row still makes
   exactly ONE query (the two rows ride it together). */
test('the call app never goes down over it: a good ID the code already carries reads no Settings row; the first time a code and an ID meet, ONE row is asked before the link is written; a failing sign-in still makes one Settings query; and a row that cannot be read refuses nobody', async () => {
  const db = fakeDb(book());
  const from = db.from.bind(db); let asked = [];
  db.from = name => { asked.push(name); return from(name); };
  assert.equal((await signIn(db, 'M1', 'AA/001/2026')).ok, true);
  assert.equal(asked.filter(n => n === 'settings').length, 1, 'the first meeting of this code and this ID asks once whether the code is one that several people share: ' + asked.join(','));
  assert.equal(db._dump('access_codes').find(c => c.code === 'M1').staff_id, 'AA/001/2026', 'and a code that is one person\'s is linked, as before');
  asked = [];
  assert.equal((await signIn(db, 'M1', 'AA/001/2026', 'dev-second')).ok, true);
  assert.equal(asked.includes('settings'), false, 'nothing was asked about the roles when the ID was good and the code already carried it: ' + asked.join(','));
  // a sign-in that is about to fail the test: ONE settings query, as since Part 291 (the shared-code row rides it; nothing is added)
  const fail = fakeDb(book());
  const from2 = fail.from.bind(fail), asked2 = [];
  fail.from = name => { asked2.push(name); return from2(name); };
  await refused(signIn(fail, 'M1', 'ZZ/999/2026'), ID.CALL_ID_UNKNOWN);
  assert.equal(asked2.filter(n => n === 'settings').length, 1, 'one settings query where the sign-in is refused: ' + asked2.join(','));
  const down = fakeDb(book());
  const real = down.from.bind(down);
  down.from = name => { if (name === 'settings') throw new Error('down'); return real(name); };
  assert.equal((await signIn(down, 'M1', '')).ok, true, 'fails open, as every read of a list of roles on this door');
  assert.equal((await signIn(down, 'M1', 'AA/001/2026', 'dev-third')).ok, true, 'and a good ID signs in while Settings will not answer');
  assert.equal(down._dump('access_codes').find(c => c.code === 'M1').staff_id, 'AA/001/2026', 'a row that cannot be read names no shared code: the link is written as before');
});

test('a field officer is told the same: nothing, wrong or inactive send them to their GMO or PMO Data', async () => {
  const db = fakeDb(book());
  const officer = staffId => callApi(db, 'api_callRegister', ['d-fo', '', '', '', '0788000333', 'ALF123', staffId], NOW);
  await refused(officer(''), ID.CALL_ID_BLANK);
  await refused(officer('ZZ/999/2026'), ID.CALL_ID_UNKNOWN);
  await refused(officer('AA/009/2026'), ID.CALL_ID_INACTIVE);
  assert.equal(db._dump('call_users').length, 0);
});
