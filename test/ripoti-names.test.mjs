/* WHO IS ON RIPOTI: THE PEOPLE WHO SIGNED IN WITH THEIR STAFF ID, UNDER HR'S NAME (handbook Part 215).

     "I no longer expect to see fake names at "ripoti" of staff who login by ID"                        -- the owner, 13 Dec 2026
     "Don't use device id now yet.. we are waiting for the right logins. ... Each login will add new staff and we'll know who is not yet there
      Or those who login already by ID - those are the right ones to appear"                            -- the owner, 13 Dec 2026

   Since Part 210 a field officer signs in with the team code, their staff ID and the phone HR holds, and that sign-in writes the staff ID on the registration
   and the registry's name. The calls report named an officer by whatever their registration carried and listed every registration ever made, so the names
   typed before the staff-ID sign-in stayed on the screen. What is held here, through the real report (the phone's door and the portal's):

     * a registration whose sign-in proved a staff ID that HR's registry holds is shown under the registry's CURRENT name, ONE line a staff member, in the
       team of the registration that synced last;
     * every other officer's registration is never named: not listed at zero, its calls kept on one unnamed line for its team. A number HR holds for
       somebody, a matching name and a device id name NOBODY: only the staff ID a sign-in proved does;
     * each sign-in by staff ID, through the real door, adds that person to the list, with the calls their registration had already made;
     * a staff member HR marked Inactive keeps their calls under their name and is not listed at zero;
     * a leader's row and a lost phone's row are as they were;
     * the totals do not move, whoever is named how;
     * a book with no registry, and a book whose staff ID column has not been installed, are exactly what they were, and the second SAYS which file to run;
     * a registry that cannot be read never brings a typed name back: the rule is kept from what the registrations themselves carry;
     * the registry is read once a minute for the whole process, shared while in flight;
     * the helper finds a person's own line by who they are, tells a person on an old registration that it has no figure for them, and never counts the
       unnamed line as an officer;
     * the search box of the portal's Call Reports screen offers the names the report shows and no others: an officer under HR's name (found by it, though
       the registration carries another spelling), once however many registrations they have; an old registration by neither its typed name nor its number;
     * the two pages draw the server's note as text. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeDb } from './fake-db.mjs';
import { CALL_REPORT_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const C = await import('../api/_lib/call-core.js');
const D = await import('../api/_lib/claudian-data.js');
const { portalApi } = await import('../api/_lib/portal-core.js');
const { LOST_ROLE, LOST_MARK } = await import('../api/_lib/lost-phone.js');
const { callApi, reportCoreForPortal, staffIndex, staffOfRow, namesNoteOf, OLD_REG_LABEL, STAFF_ID_COLUMN_FILE, pnorm, h36 } = C;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const NOW = Date.parse('2026-07-24T09:00:00Z');   // Friday noon in East Africa; the week began Monday 20 July
const FROM = '2026-07-20', TO = '2026-07-24';
const ADMIN = { code: 'A', name: 'ADMIN', role: 'ADMIN', teams: null, tabs: ['calls', 'settings'] };
const P = n => pnorm(n);                          // call_users keeps a number as the sign-in normalises it
const U = n => 'U' + h36(P(n));                   // and a registration's id is made from its number, as the sign-in makes it

/* The people. Every name and number here is made up. */
const REG = [
  { id: 'RG01/2026', name: 'AMBELE KITWANA', phone: '0711000001', status: 'Active' },                          // signed in by staff ID; HR has since corrected her spelling
  { id: 'RG02/2026', name: 'BARAKA JOHN', phone: '0711000002', phone2: '0755000002', status: 'Active' },     // signed in by staff ID under each of the two numbers HR holds
  { id: 'RG03/2026', name: 'CHAUSIKU PETER', phone: '+255 711 000 003', status: 'Inactive' },                // signed in, called on Tuesday, left this week
  { id: 'RG04/2026', name: 'DAUDI ALLY', phone: '0711000004', status: 'inactive' },                          // signed in, left, never called in the window
  { id: 'RG05/2026', name: 'ESTER MUSA', phone: '255711000005', status: 'Active' },                          // signed in by staff ID, made no call
  { id: 'RG06/2026', name: 'FATUMA SAID', phone: '0711000006', status: 'Active' },                           // HR holds her number, and she has NOT signed in by staff ID yet
  { id: 'RG09/2026', name: 'ASHA J MWAKYUSA', phone: '0788111222', status: 'Active' },                       // HR's spelling of the LEADER, whose row is named by her access code
];
const row = (phone, o) => ({ user_id: U(phone), phone: P(phone), role: 'OFFICER', is_leader: false, active: true, staff_id: null, registered_at: '2026-06-01T08:00:00Z', ...o });
const USERS = [
  row('0711000001', { name: 'AMBELE K', team: 'KONGOWE', staff_id: 'RG01/2026', device_id: 'dA', last_sync: '2026-07-24T05:00:00Z' }),          // the name HR held on the day she signed in
  row('0711000002', { name: 'BARAKA JOHN', team: 'KONGOWE', staff_id: 'rg02/2026', device_id: null, last_sync: '2026-07-20T05:00:00Z' }),      // his first number; the ID as somebody typed it into the table
  row('0755000002', { name: 'BARAKA JOHN', team: 'MBAGALA', staff_id: 'RG02/2026', device_id: 'dB', last_sync: '2026-07-23T05:00:00Z' }),      // the number he uses now
  row('0711000003', { name: 'CHAUSIKU PETER', team: 'KONGOWE', staff_id: 'RG03/2026', device_id: 'dC' }),
  row('0711000004', { name: 'DAUDI ALLY', team: 'KONGOWE', staff_id: 'RG04/2026', device_id: 'dD' }),
  row('0711000005', { name: 'ESTER MUSA', team: 'KONGOWE', staff_id: 'RG05/2026', device_id: 'dE', registered_at: '2026-07-24T06:00:00Z' }),
  // OLD REGISTRATIONS: no staff ID was ever proved on them
  row('0711000006', { name: 'MAMA FATU', team: 'KONGOWE', device_id: 'd6' }),                        // HER NUMBER IS THE ONE HR HOLDS FOR FATUMA SAID: it still names nobody. Called on Wednesday
  row('0799000007', { name: 'TEST TEST', team: 'KONGOWE', device_id: 'd7' }),                        // a handset still signed in, no call
  row('0799000008', { name: 'GHOST', team: 'MBAGALA', device_id: null, registered_at: '2026-04-01T08:00:00Z' }),
  row('0799000009', { name: 'SWITCHED OFF', team: 'KONGOWE', active: false, device_id: null }),
  row('0799000010', { name: 'WAS HERE', team: 'KONGOWE', staff_id: 'ZZ77/2020', device_id: 'd10' }),  // a staff ID the registry no longer holds. Called on Thursday
  // a LEADER (her name is her access code's) and a LOST PHONE: neither is the registry's to rename
  row('0788111222', { name: 'ASHA JUMA', team: 'KONGOWE', role: 'MANAGEMENT', is_leader: true, leader_teams: null, device_id: 'dL' }),
  row('0711999999', { name: 'SOMEBODY' + LOST_MARK, team: 'KONGOWE', role: LOST_ROLE, device_id: 'dX' }),
];
const L = (id, phone, team, date, dur, pf, cat, out, rang) => ({ id, user_id: U(phone), officer: 'AS SYNCED', team, call_date: date, duration: dur, portfolio: pf, category: cat, outcome: out, ref: pf ? 'R' + id : '', phone: rang });
const LOGS = [
  L('a1', '0711000001', 'KONGOWE', '2026-07-20', 60, true, 'EXPECTED', 'CONNECTED', '0700000001'),
  L('a2', '0711000001', 'KONGOWE', '2026-07-24', 30, true, 'DEFAULTER', 'CONNECTED', '0700000002'),
  L('b1', '0711000002', 'KONGOWE', '2026-07-20', 40, true, 'EXPECTED', 'CONNECTED', '0700000003'),     // under his first number, when he was on KONGOWE
  L('b2', '0755000002', 'MBAGALA', '2026-07-23', 50, true, 'EXPECTED', 'CONNECTED', '0700000004'),     // under the number he uses now
  L('b3', '0755000002', 'MBAGALA', '2026-07-23', 20, false, null, 'CONNECTED', '0700000099'),
  L('c1', '0711000003', 'KONGOWE', '2026-07-21', 70, true, 'DEFAULTER', 'CONNECTED', '0700000005'),
  L('f1', '0711000006', 'KONGOWE', '2026-07-22', 80, true, 'EXPECTED', 'CONNECTED', '0700000006'),
  L('f2', '0711000006', 'KONGOWE', '2026-07-22', 0, true, 'EXPECTED', 'MISSED', '0700000007'),
  L('w1', '0799000010', 'KONGOWE', '2026-07-23', 10, true, 'DEFAULTER', 'CONNECTED', '0700000009'),
  L('l1', '0788111222', 'KONGOWE', '2026-07-22', 25, true, 'EXPECTED', 'CONNECTED', '0700000008'),
];
const TYPED = ['AMBELE K', 'MAMA FATU', 'TEST TEST', 'GHOST', 'SWITCHED OFF', 'WAS HERE'];   // what the registrations carry and the report must not say
const book = (over = {}) => ({
  teams: [
    { team: 'KONGOWE', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'KON123' },
    { team: 'MBAGALA', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'MBA456' },
    { team: 'TEMEKE', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'TEM789' },
  ],
  access_codes: [{ code: 'LEAD1', name: 'ASHA JUMA', role: 'MANAGEMENT', teams: null, tabs: [] }],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  call_users: USERS.map(u => ({ ...u })), call_logs: LOGS.map(l => ({ ...l })), staff_registry: REG.map(r => ({ ...r })),
  ...over });
const noIdColumn = t => { t.call_users = t.call_users.map(u => { const { staff_id, ...rest } = u; return rest; }); return t; };   // a book where the column was never installed
const line = (d, name, team) => d.users.find(u => u.name === name && (team == null || u.team === team));
const namesOf = d => d.users.map(u => u.name).sort();
const says = (d, typed) => JSON.stringify(d).includes('"' + typed + '"');
const run = (t, who = ADMIN, extra = {}, at = NOW) => reportCoreForPortal(fakeDb(t), who, { from: FROM, to: TO, ...extra }, at);

test('THE REGISTRY, READ AS THE REPORT READS IT: each staff member by their staff ID and by nothing else', () => {
  const ix = staffIndex([...REG, { id: '', name: 'NO ID' }, { id: 'RG77/2026', name: '   ' }, null, { id: ' rg 08/2026 ', name: '  NEEMA  ', phone: '0712 555 008' }]);
  assert.equal(ix.ok, true); assert.equal(ix.n, 8, 'a row with no ID or no name is nobody');
  assert.equal(ix.byId.get('RG01/2026').name, 'AMBELE KITWANA');
  assert.deepEqual(ix.byId.get('RG08/2026'), { id: 'RG08/2026', name: 'NEEMA', active: true }, 'the ID as the sign-in reads it (capitals, no blanks), the name trimmed, and nothing else kept');
  assert.equal(ix.byId.get('RG03/2026').active, false); assert.equal(ix.byId.get('RG04/2026').active, false, 'Inactive in any case, as the sign-in refuses it');
  assert.equal(ix.byId.get('RG01/2026').active, true);
  assert.deepEqual(Object.keys(ix).sort(), ['byId', 'n', 'ok'], 'no index by number: a number names nobody');
  for (const v of ix.byId.values()) assert.deepEqual(Object.keys(v).sort(), ['active', 'id', 'name'], 'and no number is carried into the report');
  assert.deepEqual([staffIndex(null).n, staffIndex([]).n, staffIndex(undefined).ok], [0, 0, true]);
});

test('WHO A REGISTRATION IS: the staff ID its sign-in proved, and NOTHING ELSE: not the number HR holds, not the name, not the device', () => {
  const ix = staffIndex(REG);
  const who = r => { const s = staffOfRow(ix, r); return s ? s.id : null; };
  assert.equal(who({ staff_id: 'RG01/2026', name: 'ANYTHING TYPED', phone: '799999999' }), 'RG01/2026', 'the staff ID decides, whatever the name and the number say');
  assert.equal(who({ staff_id: ' rg01 / 2026 ', name: 'X' }), 'RG01/2026', 'the ID in any case, blanks aside');
  assert.equal(who({ staff_id: null, name: 'FATUMA SAID', phone: P('0711000006'), device_id: 'd6' }), null, 'HR\'s own name AND HR\'s own number, and no staff ID: nobody');
  assert.equal(who({ staff_id: '', name: 'AMBELE KITWANA', phone: P('0711000001') }), null);
  assert.equal(who({ name: 'AMBELE KITWANA', phone: P('0711000001') }), null, 'a row from a book with no staff ID column');
  assert.equal(who({ staff_id: 'ZZ77/2020', name: 'WAS HERE', phone: P('0711000001') }), null, 'a staff ID the registry does not hold is nobody, though the number is somebody\'s');
  assert.equal(staffOfRow(ix, { staff_id: 'RG03/2026' }).active, false, 'somebody HR marked Inactive is still themselves');
  assert.equal(who(null), null); assert.equal(who({}), null);
  // THE REGISTRY COULD NOT BE READ (null): the registration speaks for itself, under the name its sign-in wrote
  assert.deepEqual(staffOfRow(null, { staff_id: 'rg01/2026', name: '  AMBELE K ' }), { id: 'RG01/2026', name: 'AMBELE K', active: true, stored: true });
  assert.equal(staffOfRow(null, { staff_id: 'RG01/2026', name: '   ' }), null, 'no name to show: nobody');
  assert.equal(staffOfRow(null, { staff_id: null, name: 'MAMA FATU' }), null, 'and a registration with no staff ID is an old registration whether or not the registry answers');
});

test('WHAT THE REPORT SAYS OF ITS OWN NAMES: nothing when there is nothing to say, each state in both languages, and never a count of handsets', () => {
  assert.equal(namesNoteOf(), null); assert.equal(namesNoteOf({}), null); assert.equal(namesNoteOf({ hasLine: false, nobody: false, colMissing: false }), null);
  const lineOnly = namesNoteOf({ hasLine: true }), nobody = namesNoteOf({ nobody: true }), both = namesNoteOf({ hasLine: true, nobody: true }), col = namesNoteOf({ colMissing: true, hasLine: true, nobody: true });
  assert.match(lineOnly, /^Mstari "Usajili wa zamani" .* \/ The "Old registrations" line is calls made under registrations with no staff ID: it is not named\. An officer appears here under their HR name once they sign in with the team code and their staff ID\.$/);
  assert.ok(!/HR holds|iliyoko HR/.test(String(lineOnly) + nobody + both + col), 'and no sentence of it says the phone number is HR\'s to check (the owner, 13 Dec 2026)');
  assert.ok(!/No officer of these teams/.test(lineOnly));
  assert.match(nobody, /^Hakuna afisa wa timu hizi aliyeingia kwa Staff ID bado\. .* \/ No officer of these teams has signed in with a staff ID yet\. An officer appears here /);
  assert.ok(!/Old registrations" line/.test(nobody), 'no line to speak of when no call was made under one');
  assert.match(both, /No officer of these teams has signed in with a staff ID yet\. The "Old registrations" line is /);
  // the staff ID column is not installed: that is ALL it says, with the file to run
  assert.ok(col.includes(STAFF_ID_COLUMN_FILE) && col.split(STAFF_ID_COLUMN_FILE).length === 3, 'the file is named in both languages');
  assert.match(col, /^Majina hapa bado ni yale ya usajili wa zamani: .* \/ The names here are still the ones of the old registrations: the staff ID column is not in the database yet /);
  assert.ok(!/Old registrations" line|No officer of these teams/.test(col));
  for (const t of [lineOnly, nobody, both, col]) { assert.ok(!/[<>]/.test(t), 'words only'); assert.ok(!/\d+ handsets?|Simu \d+/.test(t), 'no device is counted'); }
});

for (const road of ['the row road (no database function)', 'the database function']) {
  const mk = t => (road.startsWith('the row') ? fakeDb(t) : fakeDb(t, { rpc: CALL_REPORT_RPC }));
  test('THE OWNER\'S ORDER, on ' + road + ': only who signed in by staff ID is named, as HR names them, one line a person; every other registration is never named', async () => {
    const d = await reportCoreForPortal(mk(book()), ADMIN, { from: FROM, to: TO }, NOW);
    for (const typed of TYPED) assert.ok(!says(d, typed), typed + ' is nowhere in the answer');
    assert.deepEqual(namesOf(d), ['AMBELE KITWANA', 'ASHA JUMA', 'BARAKA JOHN', 'CHAUSIKU PETER', 'ESTER MUSA', 'SOMEBODY' + LOST_MARK, OLD_REG_LABEL].sort());
    // her registration carries the spelling HR held when she signed in; the report says HR's name of TODAY, with her calls
    const ambele = line(d, 'AMBELE KITWANA');
    assert.deepEqual([ambele.team, ambele.calls, ambele.dials, ambele.duration, ambele.days, ambele.phone], ['KONGOWE', 2, 2, 90, 2, P('0711000001')]);
    // two registrations under one staff ID are ONE line: the figures of both, in the team and under the number of the one that synced last
    const baraka = d.users.filter(u => u.name === 'BARAKA JOHN');
    assert.equal(baraka.length, 1, 'one person, one line');
    assert.deepEqual([baraka[0].team, baraka[0].calls, baraka[0].dials, baraka[0].portfolio, baraka[0].nonPortfolio, baraka[0].duration, baraka[0].otherDuration, baraka[0].days, baraka[0].phone, baraka[0].uniqCustomers],
      ['MBAGALA', 3, 3, 2, 1, 90, 20, 2, P('0755000002'), 2]);
    // she left on Thursday: her Tuesday call is hers, by name
    const chau = line(d, 'CHAUSIKU PETER');
    assert.deepEqual([chau.calls, chau.duration, chau.team], [1, 70, 'KONGOWE']);
    assert.equal(line(d, 'DAUDI ALLY'), undefined, 'left, and no call in the window: not listed at zero (he is not expected to be calling)');
    // signed in by staff ID and silent: the name a supervisor most needs to see
    const ester = line(d, 'ESTER MUSA');
    assert.deepEqual([ester.calls, ester.dials, ester.days, ester.team], [0, 0, 0, 'KONGOWE']);
    // FATUMA SAID HAS NOT SIGNED IN BY STAFF ID: HR holds her number and a handset is registered under it, and she is still not on the list
    assert.equal(line(d, 'FATUMA SAID'), undefined, 'a number HR holds names nobody');
    // the old registrations: ONE unnamed line for the team, holding the calls of the registration with no staff ID and of the one whose ID HR no longer holds
    const old = d.users.filter(u => u.old);
    assert.equal(old.length, 1);
    assert.deepEqual([old[0].name, old[0].team, old[0].calls, old[0].dials, old[0].duration, old[0].phone, old[0].position], [OLD_REG_LABEL, 'KONGOWE', 3, 3, 90, '', 'Officer']);
    assert.equal(d.users.filter(u => !u.old).every(u => !('old' in u)), true, 'only that line says it is one');
    assert.equal(d.namesNote, namesNoteOf({ hasLine: true }), 'the line is explained, and how an officer comes to be named');
    assert.equal(d.staffIdRule, true, 'and the answer says that its officers are listed by staff ID');
    // the leader and the lost phone are as they were
    const asha = line(d, 'ASHA JUMA');
    assert.deepEqual([asha.calls, asha.team], [1, 'KONGOWE'], 'her name is her access code\'s, though HR spells her another way');
    assert.ok(line(d, 'SOMEBODY' + LOST_MARK), 'a lost phone\'s row is not the registry\'s to rename');
    // each day's row carries the same name as the officer's line
    assert.deepEqual(d.byDay.map(r => r.day + ' ' + r.officer + ' ' + r.team + ' ' + r.calls).sort(), [
      '2026-07-20 AMBELE KITWANA KONGOWE 1', '2026-07-20 BARAKA JOHN MBAGALA 1', '2026-07-21 CHAUSIKU PETER KONGOWE 1', '2026-07-22 ' + OLD_REG_LABEL + ' KONGOWE 2',
      '2026-07-22 ASHA JUMA KONGOWE 1', '2026-07-23 ' + OLD_REG_LABEL + ' KONGOWE 1', '2026-07-23 BARAKA JOHN MBAGALA 2', '2026-07-24 AMBELE KITWANA KONGOWE 1'].sort());
    assert.deepEqual(d.users_, [...new Set(d.byDay.map(r => r.officer))].sort(), 'the people the tab offers are the names the report shows');
  });

  test('THE TOTALS DO NOT MOVE, on ' + road + ': the same book with no registry adds up to the same figures; only the names, the lines and one man\'s team differ', async () => {
    const withReg = await reportCoreForPortal(mk(book()), ADMIN, { from: FROM, to: TO }, NOW);
    const without = await reportCoreForPortal(mk(book({ staff_registry: [] })), ADMIN, { from: FROM, to: TO }, NOW);
    assert.deepEqual(withReg.totals, without.totals);
    assert.deepEqual(withReg.byCategory, without.byCategory); assert.deepEqual(withReg.byOutcome, without.byOutcome);
    const sum = (d, f) => d.users.reduce((s, u) => s + (u[f] || 0), 0);
    for (const f of ['calls', 'dials', 'duration', 'otherDuration', 'portfolio', 'nonPortfolio', 'connected', 'pfCalls', 'pfDials', 'expected', 'defaulter'])
      assert.equal(sum(withReg, f), sum(without, f), f + ': the officers\' lines add up to what they added up to');
    for (const f of ['calls', 'dials', 'duration', 'portfolio']) assert.equal(sum(withReg, f), withReg.totals[f], f + ': and to the report\'s own total');
    // his Monday call under the first number follows him to the team he is on now (the report's own rule for somebody who moved)
    const tm = (d, t) => d.teams.find(x => x.team === t).calls;
    assert.deepEqual([tm(without, 'KONGOWE'), tm(without, 'MBAGALA'), tm(withReg, 'KONGOWE'), tm(withReg, 'MBAGALA')], [8, 2, 7, 3]);
    // AND WITH NO REGISTRY THE REPORT IS WHAT IT ALWAYS WAS: the stored names, a line a registration, everybody who is not switched off listed, nothing said
    assert.deepEqual(namesOf(without), ['AMBELE K', 'ASHA JUMA', 'BARAKA JOHN', 'BARAKA JOHN', 'CHAUSIKU PETER', 'DAUDI ALLY', 'ESTER MUSA', 'GHOST', 'MAMA FATU', 'SOMEBODY' + LOST_MARK, 'TEST TEST', 'WAS HERE'].sort());
    assert.equal(without.namesNote, undefined); assert.ok(without.users.every(u => !('old' in u)));
    assert.ok(!('staffIdRule' in without), 'and nothing in the answer that was not there before');
  });
}

test('EACH SIGN-IN BY STAFF ID ADDS THAT PERSON, through the real door: the list fills as people sign in, with the calls their registration had already made', async () => {
  const db = fakeDb(book());
  const before = await reportCoreForPortal(db, ADMIN, { from: FROM, to: TO }, NOW);
  assert.equal(line(before, 'FATUMA SAID'), undefined);
  assert.equal(before.users.find(u => u.old).calls, 3);
  // she signs in: the team's code, her staff ID, the number HR holds
  const r = await callApi(db, 'api_callRegister', ['d6', '', '', '', '0711000006', 'KON123', 'rg06/2026'], NOW);
  assert.deepEqual([r.ok, r.name, r.team, r.userId], [true, 'FATUMA SAID', 'KONGOWE', U('0711000006')]);
  const mine = db._dump('call_users').filter(u => u.phone === P('0711000006'));
  assert.deepEqual(mine.map(u => [u.user_id, u.name, u.staff_id]), [[U('0711000006'), 'FATUMA SAID', 'RG06/2026']], 'the same registration, now carrying the staff ID and HR\'s name');
  const after = await reportCoreForPortal(db, ADMIN, { from: FROM, to: TO }, NOW + 61000);
  const fatuma = line(after, 'FATUMA SAID');
  assert.deepEqual([fatuma.team, fatuma.calls, fatuma.dials, fatuma.duration], ['KONGOWE', 2, 2, 80], 'her Wednesday calls are hers now, by name');
  assert.deepEqual([after.users.find(u => u.old).calls, after.users.find(u => u.old).duration], [1, 10], 'and the unnamed line keeps only what is still nobody\'s');
  assert.ok(!says(after, 'MAMA FATU'));
  assert.deepEqual(after.totals, before.totals, 'nothing was counted twice or dropped');
  // somebody who was never registered at all signs in on a new handset: a new line, at zero
  db._dump('staff_registry').push({ id: 'RG30/2026', name: 'GLORIA NEW', phone: '0711000030', status: 'Active' });
  await callApi(db, 'api_callRegister', ['d30', 'A TYPED NAME', '', '', '0711000030', 'MBA456', 'RG30/2026'], NOW);
  const third = await reportCoreForPortal(db, ADMIN, { from: FROM, to: TO }, NOW + 122000);
  assert.deepEqual([line(third, 'GLORIA NEW').team, line(third, 'GLORIA NEW').calls], ['MBAGALA', 0]);
  assert.ok(!says(third, 'A TYPED NAME'));
});

test('NOTHING IS READ OFF A DEVICE ID OR A PHONE NUMBER: the same list whatever handset is signed in where, and whatever numbers the registrations carry', async () => {
  const base = await run(book());
  // every device id gone; then every device id handed to another registration
  const none = book(); none.call_users.forEach(u => { u.device_id = null; });
  assert.deepEqual(await run(none), base);
  const swapped = book(); const ids = swapped.call_users.map(u => u.device_id); swapped.call_users.forEach((u, i) => { u.device_id = ids[(i + 5) % ids.length]; });
  assert.deepEqual(await run(swapped), base);
  // every officer's number replaced by one HR holds for nobody (the registration's id is unchanged, as its calls are filed under it):
  // the same names, lines and figures; only the number shown beside a name is the new one
  const renumbered = book(); renumbered.call_users.forEach((u, i) => { if (!u.is_leader) u.phone = P('0744' + String(100000 + i)); });
  const strip = d => ({ ...d, users: d.users.map(u => ({ ...u, phone: '' })) });
  assert.deepEqual(strip(await run(renumbered)), strip(base));
  // and the reverse: a registration with no staff ID is given the name AND the number HR holds for somebody: still nobody
  const dressed = book(); Object.assign(dressed.call_users.find(u => u.name === 'TEST TEST'), { name: 'ESTER MUSA', phone: P('0711000005') });
  const d = await run(dressed);
  assert.equal(d.users.filter(u => u.name === 'ESTER MUSA').length, 1, 'one ESTER: the one who signed in');
  assert.deepEqual(namesOf(d), namesOf(base));
  // the report's own code reads neither
  const core = fs.readFileSync(path.join(ROOT, 'api/_lib/call-core.js'), 'utf8');
  const from = core.indexOf('/* ---------- WHO IS ON RIPOTI'), to = core.indexOf('async function report(db, [dev, from, to, team, leader, zone], nowMs)');
  assert.ok(from > 0 && to > from);
  const code = core.slice(from, to).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.ok(!/device_id/.test(code), 'no device id anywhere in the report');
  assert.ok(!/pnorm\(|phone2|byPhone/.test(code), 'and no matching by number');
});

test('THE PHONE\'S RIPOTI, through the call door: a leader reads the same list on the handset, with the note', async () => {
  const db = fakeDb(book(), { rpc: CALL_REPORT_RPC });
  await callApi(db, 'api_callRegister', ['dLead', '', '', 'LEAD1', '0788111222'], NOW);
  const d = await callApi(db, 'api_callReport', ['dLead', FROM, TO], NOW);
  assert.equal(d.ok, true);
  assert.ok(line(d, 'AMBELE KITWANA') && line(d, 'BARAKA JOHN') && line(d, 'ESTER MUSA') && !line(d, 'FATUMA SAID'));
  for (const typed of TYPED) assert.ok(!says(d, typed), typed);
  assert.equal(d.users.filter(u => u.old).length, 1);
  assert.equal(d.namesNote, namesNoteOf({ hasLine: true }));
  assert.equal(d.who, undefined, 'the phone\'s report is never asked about one registration');
});

test('A VIEWER WITH TEAMS sees their own teams\' lines only; and is TOLD when no officer of their teams has signed in by staff ID yet', async () => {
  const gmo = (...teams) => ({ code: 'G', name: 'G', role: 'GMO', teams, tabs: ['calls'] });
  const k = await run(book(), gmo('KONGOWE'));
  assert.deepEqual(namesOf(k), ['AMBELE KITWANA', 'ASHA JUMA', 'CHAUSIKU PETER', 'ESTER MUSA', 'SOMEBODY' + LOST_MARK, OLD_REG_LABEL].sort(), 'BARAKA is on MBAGALA now: not this viewer\'s');
  assert.equal(k.namesNote, namesNoteOf({ hasLine: true }));
  const m = await run(book(), gmo('MBAGALA'));
  assert.deepEqual(namesOf(m), ['BARAKA JOHN']);
  assert.equal(m.namesNote, undefined, 'the MBAGALA old registration made no call and BARAKA has signed in: nothing to say');
  // TEMEKE has registrations and none by staff ID: an empty list, and the reason for it
  const t = book(); t.call_users.push(row('0799000020', { name: 'TEMEKE ONE', team: 'TEMEKE', device_id: 'd20' }), row('0799000021', { name: 'TEMEKE TWO', team: 'TEMEKE', device_id: 'd21' }));
  const tk = await run(t, gmo('TEMEKE'));
  assert.deepEqual(tk.users, []);
  assert.equal(tk.namesNote, namesNoteOf({ nobody: true }));
  // one of them calls: the line appears and both things are said
  t.call_logs.push(L('t1', '0799000020', 'TEMEKE', '2026-07-21', 15, true, 'DEFAULTER', 'CONNECTED', '0700000020'));
  const tk2 = await run(t, gmo('TEMEKE'));
  assert.deepEqual(tk2.users.map(u => [u.name, u.team, u.calls, u.old]), [[OLD_REG_LABEL, 'TEMEKE', 1, true]]);
  assert.equal(tk2.namesNote, namesNoteOf({ hasLine: true, nobody: true }));
  // a team nobody ever registered on has nothing to say; nor has one whose only registrations are switched off
  assert.equal((await run(book(), gmo('TEMEKE'))).namesNote, undefined);
  const off = book(); off.call_users.push(row('0799000022', { name: 'TEMEKE OFF', team: 'TEMEKE', active: false }));
  assert.equal((await run(off, gmo('TEMEKE'))).namesNote, undefined);
  // and the admin, who sees the teams that HAVE signed in, is not told "nobody"
  assert.equal((await run(t)).namesNote, namesNoteOf({ hasLine: true }));
});

test('ONE UNNAMED LINE A TEAM: each team\'s old registrations are that team\'s own line, with that team\'s calls, and a viewer with one team sees only theirs', async () => {
  const t = book();
  t.call_logs.push(L('g1', '0799000008', 'MBAGALA', '2026-07-21', 15, true, 'DEFAULTER', 'CONNECTED', '0700000010'));     // the MBAGALA old registration called too
  const d = await run(t);
  const old = d.users.filter(u => u.old).map(u => [u.name, u.team, u.calls, u.duration]).sort((a, b) => (a[1] < b[1] ? -1 : 1));
  assert.deepEqual(old, [[OLD_REG_LABEL, 'KONGOWE', 3, 90], [OLD_REG_LABEL, 'MBAGALA', 1, 15]], 'two teams, two lines: never one line for the whole company');
  const m = await run(t, { code: 'H', name: 'H', role: 'GMO', teams: ['MBAGALA'], tabs: ['calls'] });
  assert.deepEqual(m.users.filter(u => u.old).map(u => [u.team, u.calls]), [['MBAGALA', 1]]);
  assert.equal(m.namesNote, namesNoteOf({ hasLine: true }));
});

test('ONE PERSON\'S LINE: listed at zero while ANY of their registrations is on, in the team of the one that synced last, and not at all once every one is switched off', async () => {
  const t = book({ call_logs: [] });
  const b = (await run(t)).users.filter(u => u.name === 'BARAKA JOHN');
  assert.deepEqual([b.length, b[0].team, b[0].phone, b[0].calls], [1, 'MBAGALA', P('0755000002'), 0]);
  // the registration he uses now is switched off and the first one is still on: he is still listed
  const t2 = book({ call_logs: [] }); t2.call_users.find(u => u.phone === P('0755000002')).active = false;
  assert.equal((await run(t2)).users.filter(u => u.name === 'BARAKA JOHN').length, 1);
  // both off: not listed
  t2.call_users.find(u => u.phone === P('0711000002')).active = false;
  assert.equal((await run(t2)).users.filter(u => u.name === 'BARAKA JOHN').length, 0);
  // the first number syncs later than the second: the line follows the sync, never the handset
  const t3 = book({ call_logs: [] }); t3.call_users.find(u => u.phone === P('0711000002')).last_sync = '2026-07-24T08:00:00Z';
  const b3 = (await run(t3)).users.find(u => u.name === 'BARAKA JOHN');
  assert.deepEqual([b3.team, b3.phone], ['KONGOWE', P('0711000002')]);
  // neither ever synced: the one registered last speaks
  const t4 = book({ call_logs: [] });
  for (const u of t4.call_users) if (/BARAKA/.test(u.name)) u.last_sync = null;
  t4.call_users.find(u => u.phone === P('0711000002')).registered_at = '2026-07-23T08:00:00Z';
  const b4 = (await run(t4)).users.find(u => u.name === 'BARAKA JOHN');
  assert.deepEqual([b4.team, b4.phone], ['KONGOWE', P('0711000002')]);
});

test('THE STAFF ID COLUMN IS NOT INSTALLED: the report is exactly what it was, and SAYS which file to run; it is never emptied for want of a migration', async () => {
  const plain = await run(noIdColumn(book({ staff_registry: [] })));
  const d = await run(noIdColumn(book()));
  assert.equal(d.namesNote, namesNoteOf({ colMissing: true }));
  const { namesNote, ...rest } = d;
  assert.deepEqual(rest, plain, 'everything else is the report as it was before any of this: stored names, a line a registration, everybody listed');
  assert.ok(line(d, 'MAMA FATU') && line(d, 'TEST TEST') && line(d, 'AMBELE K') && !line(d, 'AMBELE KITWANA') && d.users.every(u => !('old' in u)) && !('staffIdRule' in d));
  assert.ok(fs.existsSync(path.join(ROOT, STAFF_ID_COLUMN_FILE)), 'the file it names is in the repository');
  assert.match(fs.readFileSync(path.join(ROOT, STAFF_ID_COLUMN_FILE), 'utf8'), /alter table (public\.)?call_users\s+add column if not exists staff_id text/i);
  // the helper is told the same by the same answer, and a book with no registration at all has nothing to say
  assert.equal((await run(noIdColumn(book({ call_users: [], call_logs: [] })))).namesNote, undefined);
  // ONE registration that carries the column is the column: the rule is on
  const one = noIdColumn(book()); one.call_users[0].staff_id = 'RG01/2026';
  const on = await run(one);
  assert.ok(line(on, 'AMBELE KITWANA') && !line(on, 'MAMA FATU') && on.users.some(u => u.old));
});

test('A REGISTRY THAT CANNOT BE READ NEVER BRINGS A TYPED NAME BACK: the rule is kept from what the registrations carry; a missing table is a book with no registry', async () => {
  // the table is not there: a book with no HR registry, exactly as it was
  const plain = await run(book({ staff_registry: [] }));
  assert.deepEqual(await reportCoreForPortal(fakeDb(book(), { missingTables: ['staff_registry'] }), ADMIN, { from: FROM, to: TO }, NOW), plain);
  // the read throws: who signed in by staff ID is listed under the name their sign-in wrote; everybody else is an old registration
  const base = fakeDb(book());
  const thrower = { ...base, from: n => { if (n === 'staff_registry') throw new Error('connection reset'); return base.from(n); }, rpc: (...a) => base.rpc(...a) };
  const d = await reportCoreForPortal(thrower, ADMIN, { from: FROM, to: TO }, NOW);
  assert.deepEqual(namesOf(d), ['AMBELE K', 'ASHA JUMA', 'BARAKA JOHN', 'CHAUSIKU PETER', 'DAUDI ALLY', 'ESTER MUSA', 'SOMEBODY' + LOST_MARK, 'WAS HERE', OLD_REG_LABEL].sort(),
    'the names the sign-ins wrote (HR\'s, of the day of each sign-in): the correction HR made since, and who has left, wait for the registry');
  for (const typed of ['MAMA FATU', 'TEST TEST', 'GHOST', 'SWITCHED OFF']) assert.ok(!says(d, typed), typed + ' did not come back');
  assert.equal(d.users.filter(u => u.name === 'BARAKA JOHN').length, 1, 'still one line a staff ID');
  assert.deepEqual([d.users.find(u => u.old).calls, d.users.find(u => u.old).duration], [2, 80]);
  assert.equal(d.namesNote, namesNoteOf({ hasLine: true }));
  assert.deepEqual(d.totals, plain.totals);
  // the read is slow: the report does not wait past its budget, and the reading that lands serves the next report
  C._staffNamesBudget(40);
  try {
    const b2 = fakeDb(book()); let asks = 0;
    const slow = { ...b2, rpc: (...a) => b2.rpc(...a), from: n => {
      const q = b2.from(n);
      if (n !== 'staff_registry') return q;
      asks++;
      const then = q.then.bind(q);
      q.then = (res, rej) => new Promise(r => setTimeout(r, 160)).then(() => then(res, rej));
      return q; } };
    const t0 = Date.now();
    const late = await reportCoreForPortal(slow, ADMIN, { from: FROM, to: TO }, NOW);
    assert.ok(Date.now() - t0 < 140, 'answered inside the budget, not after the slow read: ' + (Date.now() - t0) + ' ms');
    assert.deepEqual(late, d, 'as with a read that failed: the registrations\' own names');
    await new Promise(r => setTimeout(r, 200));
    const next = await reportCoreForPortal(slow, ADMIN, { from: FROM, to: TO }, NOW + 1000);
    assert.ok(line(next, 'AMBELE KITWANA') && !line(next, 'AMBELE K') && !line(next, 'WAS HERE') && !line(next, 'DAUDI ALLY'), 'the reading that landed is used');
    assert.equal(asks, 1, 'and it was asked for once');
  } finally { C._staffNamesBudget(null); }
});

test('THE REGISTRY IS READ ONCE A MINUTE FOR THE WHOLE PROCESS: shared while in flight, kept a minute, a failure not asked again for half a minute with the last good reading standing in', async () => {
  const t = book();
  const base = fakeDb(t); let good = 0, bad = 0, fail = false;
  const db = { ...base, rpc: (...a) => base.rpc(...a), from: n => {
    if (n !== 'staff_registry') return base.from(n);
    if (!fail) { good++; return base.from(n); }
    bad++;
    const q = base.from(n); q.rejectWith = { code: '42501', message: 'permission denied for table staff_registry' };
    return q; } };
  // ONE READ is one ask that answers, or the two asks of a read that is refused (the reader tries a refused read once more without its ordering before it gives up)
  const reads = () => good + bad / 2;
  const at = ms => reportCoreForPortal(db, ADMIN, { from: FROM, to: TO }, ms);
  const named = d => !!line(d, 'AMBELE KITWANA') && !line(d, 'AMBELE K');
  const five = await Promise.all([at(NOW), at(NOW), at(NOW), at(NOW + 5), at(NOW + 9)]);
  assert.equal(reads(), 1, 'five reports at once are one read');
  assert.ok(five.every(named));
  await at(NOW + 59000); assert.equal(reads(), 1, 'inside the minute: not asked again');
  await at(NOW + 61000); assert.equal(reads(), 2, 'a minute on: read again');
  // HR corrects a spelling: the report follows within the minute
  base._dump('staff_registry').find(r => r.id === 'RG01/2026').name = 'AMBELE K. JUMA';
  assert.ok(named(await at(NOW + 100000)), 'still the kept reading');
  const fresh = await at(NOW + 122000); assert.equal(reads(), 3);
  assert.ok(line(fresh, 'AMBELE K. JUMA') && !line(fresh, 'AMBELE KITWANA'), 'the registry\'s CURRENT name');
  // the database starts refusing: the last good reading stands in, and the refused read is not repeated for half a minute
  fail = true;
  const a = await at(NOW + 190000); assert.equal(reads(), 4, 'the failing read was tried once');
  assert.ok(line(a, 'AMBELE K. JUMA'), 'the last good reading stands in');
  const b = await at(NOW + 200000); assert.equal(reads(), 4, 'inside the pause: not asked');
  assert.ok(line(b, 'AMBELE K. JUMA'));
  const c = await at(NOW + 225000); assert.equal(reads(), 5, 'half a minute on: tried again');
  assert.ok(line(c, 'AMBELE K. JUMA'));
  // ten minutes of failure: the reading is too old to stand in, and the registrations speak for themselves. Never a typed name
  const d = await at(NOW + 122000 + 11 * 60000);
  assert.ok(line(d, 'AMBELE K') && !line(d, 'AMBELE K. JUMA') && !says(d, 'MAMA FATU') && d.users.some(u => u.old));
  // and it recovers by itself
  fail = false;
  const e = await at(NOW + 122000 + 12 * 60000);
  assert.ok(line(e, 'AMBELE K. JUMA'));
  // a clock that goes backwards is not trusted: the reading is made again
  const before = reads(); await at(NOW - 5000); assert.equal(reads(), before + 1);
});

test('ONE REGISTRATION, ASKED BY THE SERVER ALONE: the helper is told how the report names it; a browser\'s arguments are never read for it', async () => {
  const db = fakeDb(book());
  const who = async phone => (await reportCoreForPortal(db, ADMIN, { from: FROM, to: TO }, NOW, { whoUid: U(phone) })).who;
  assert.deepEqual(await who('0711000001'), { name: 'AMBELE KITWANA', old: false });
  assert.deepEqual(await who('0711000002'), { name: 'BARAKA JOHN', old: false });
  assert.deepEqual(await who('0799000007'), { name: OLD_REG_LABEL, old: true });
  assert.deepEqual(await who('0711000006'), { name: OLD_REG_LABEL, old: true }, 'HR holds her number, and she has not signed in by staff ID: an old registration');
  assert.deepEqual(await who('0788111222'), { name: 'ASHA JUMA', old: false });
  assert.equal((await reportCoreForPortal(db, ADMIN, { from: FROM, to: TO }, NOW, { whoUid: 'nobody' })).who, undefined);
  for (const args of [{ from: FROM, to: TO, who: U('0711000001') }, { from: FROM, to: TO, whoUid: U('0711000001') }, { from: FROM, to: TO, inner: { whoUid: U('0711000001') } }])
    assert.equal((await reportCoreForPortal(db, ADMIN, args, NOW)).who, undefined, 'the third argument is the browser\'s: ' + JSON.stringify(args));
  // and the portal's own door hands the function exactly four arguments
  const src = fs.readFileSync(path.join(ROOT, 'api/_lib/portal-core.js'), 'utf8');
  assert.match(src, /callReport: \(db, user, a, now\) => reportCoreForPortal\(db, user, a, now\),/);
});

test('SORT BY A USER finds a person the report lists at zero under HR\'s name, though their registration still carries another spelling', async () => {
  const d = await run(book({ call_logs: [] }), ADMIN, { user: 'ambele kitwana' });
  assert.deepEqual(d.userTeams, ['KONGOWE']);
  assert.ok(d.users.length && d.users.every(u => u.team === 'KONGOWE'));
  // somebody who has not signed in by staff ID is not a person to sort by, under any of their names; nor is the unnamed line
  for (const user of ['fatuma said', 'mama fatu', 'ambele h', 'test test', 'somebody not there']) assert.deepEqual((await run(book(), ADMIN, { user })).userTeams, [], user);
  // a leader is still found by the name her registration carries (her access code's), with the teams her registration holds
  assert.deepEqual((await run(book({ call_logs: [] }), ADMIN, { user: 'asha juma' })).userTeams, ['KONGOWE']);
  const two = book({ call_logs: [] }); two.call_users.push(row('0788111333', { name: 'NURU LEAD', team: 'KONGOWE', role: 'MANAGER', is_leader: true, leader_teams: ['KONGOWE', 'MBAGALA'] }));
  assert.deepEqual((await run(two, ADMIN, { user: 'nuru lead' })).userTeams.slice().sort(), ['KONGOWE', 'MBAGALA'], 'the teams her access code gave her registration, not only the team of her own line');
  // and on a book where the rule is not on (no registry), a search by a stored name finds the registration as it always did
  assert.deepEqual((await run(book({ staff_registry: [], call_logs: [] }), ADMIN, { user: 'mama fatu' })).userTeams, ['KONGOWE']);
  // (a switched-off account is on no line of that report, so only its registration can answer for it: the read by name is still made there)
  assert.deepEqual((await run(book({ staff_registry: [], call_logs: [] }), ADMIN, { user: 'switched off' })).userTeams, ['KONGOWE']);
});

test('THE SEARCH BOX OF THE CALL REPORTS SCREEN OFFERS THE NAMES THE REPORT SHOWS, NO OTHERS: HR\'s name for who signed in by staff ID, an old registration by neither its typed name nor its number', async () => {
  const find = async (q, who = ADMIN, t = book(), opts) => (await portalApi(fakeDb(t, opts), who, 'callOfficers', { q }, NOW)).rows;
  const names = rows => rows.map(r => r.name);
  // by the name the report shows: HR's CURRENT spelling, though the registration still carries the one a sign-in wrote before HR corrected it
  assert.deepEqual(await find('ambele'), [{ name: 'AMBELE KITWANA', phone: P('0711000001'), team: 'KONGOWE', role: 'OFFICER' }], 'name, number, team, role and nothing else leaves');
  assert.deepEqual(names(await find('KITWANA')), ['AMBELE KITWANA'], 'found by HR\'s name, which her registration ("AMBELE K") does not hold: looked up by her staff ID');
  // ONE line a person, in the team and under the number of the registration that synced last (the report's own choice)
  assert.deepEqual(await find('baraka'), [{ name: 'BARAKA JOHN', phone: P('0755000002'), team: 'MBAGALA', role: 'OFFICER' }]);
  // by number: the staff member under HR's name; an old registration's number finds NOBODY, though it is the number HR holds for somebody
  assert.deepEqual(names(await find('0711000001')), ['AMBELE KITWANA']);
  assert.deepEqual(await find('0711000006'), [], 'MAMA FATU\'s registration carries the number HR holds for FATUMA SAID and no staff ID: nobody');
  // an old registration is offered by NEITHER its typed name NOR the name HR holds for its number
  for (const q of ['MAMA', 'mama fatu', 'TEST', 'GHOST', 'WAS HERE', 'FATUMA', 'SAID', 'SWITCHED']) assert.deepEqual(await find(q), [], q + ' offers nobody');
  for (const q of ['AM', 'MA', 'TE', 'ER', '07', '0711', '711000', 'A K', 'SA']) for (const r of await find(q)) assert.ok(!TYPED.includes(r.name), q + ' offered the typed name ' + r.name);
  // a staff member HR marked Inactive is still themselves (their calls of the window are on the report)
  assert.deepEqual(names(await find('chausiku')), ['CHAUSIKU PETER']);
  // a LEADER is offered as before, by the name her access code gave the registration; HR's spelling of her finds nothing yet
  assert.deepEqual(await find('asha'), [{ name: 'ASHA JUMA', phone: P('0788111222'), team: 'KONGOWE', role: 'MANAGEMENT' }]);
  assert.deepEqual(await find('MWAKYUSA'), []);
  // a lost phone's row is as it was (its own marked name), never renamed
  assert.deepEqual(names(await find('SOMEBODY')), ['SOMEBODY' + LOST_MARK]);
  // scoped at the database to the viewer's teams, as ever: a KONGOWE viewer is offered BARAKA by his KONGOWE registration and never a MBAGALA row
  const GMO = { code: 'G', name: 'A GMO', role: 'GMO', teams: ['KONGOWE'], tabs: ['calls'] };
  assert.deepEqual(await find('baraka', GMO), [{ name: 'BARAKA JOHN', phone: P('0711000002'), team: 'KONGOWE', role: 'OFFICER' }]);
  assert.deepEqual(await find('GHOST', GMO), []);
  // one letter is still refused; a search that names nobody answers nobody
  assert.equal((await portalApi(fakeDb(book()), ADMIN, 'callOfficers', { q: 'A' }, NOW)).tooShort, true);
  assert.deepEqual(await find('NOBODY AT ALL'), []);
  // BOTH reads of the registrations are scoped AT THE DATABASE (a filter applied after the rows arrive is a download, not a filter)
  {
    const base = fakeDb(book()); const asked = [];
    const db = { ...base, rpc: (...a) => base.rpc(...a), from: n => {
      const q = base.from(n);
      if (n === 'call_users') { const rec = { keys: [] }; asked.push(rec); const list = q.in.bind(q); q.in = (k, a) => { rec.keys.push(k); return list(k, a); }; }
      return q; } };
    await portalApi(db, GMO, 'callOfficers', { q: 'baraka' }, NOW);
    assert.equal(asked.length, 2, 'the search by what was typed, and the search by the staff IDs of the HR names that hold it');
    assert.ok(asked.every(r => r.keys.includes('team')), 'each carries the viewer\'s teams to the database: ' + JSON.stringify(asked));
    assert.equal(asked.filter(r => r.keys.includes('staff_id')).length, 1);
  }
  // a spelling a registration carries is NOT a way to find the person: only the name that is shown, or the number
  {
    const t = book(); t.call_users.find(u => u.staff_id === 'RG05/2026').name = 'ZAWADI TYPED';
    assert.deepEqual(await find('ZAWADI', ADMIN, t), [], 'her registration says ZAWADI TYPED, HR says ESTER MUSA: ZAWADI finds nobody');
    assert.deepEqual(names(await find('ester', ADMIN, t)), ['ESTER MUSA']);
    assert.deepEqual(names(await find('0711000005', ADMIN, t)), ['ESTER MUSA'], 'and her number finds her, under HR\'s name');
  }
  // THE REGISTRY IS THE REPORT'S OWN READING: a search inside the minute after a report reads the registry no second time
  {
    const base = fakeDb(book()); let reg = 0;
    const db = { ...base, rpc: (...a) => base.rpc(...a), from: n => { if (n === 'staff_registry') reg++; return base.from(n); } };
    await reportCoreForPortal(db, ADMIN, { from: FROM, to: TO }, NOW);
    assert.equal(reg, 1);
    await portalApi(db, ADMIN, 'callOfficers', { q: 'ambele' }, NOW + 1000);
    await portalApi(db, ADMIN, 'callOfficers', { q: 'baraka' }, NOW + 30000);
    assert.equal(reg, 1, 'two searches inside the minute: the registry was not read again');
  }
  // MANY PEOPLE: at most 25 are offered and the answer says there may be more; at most 60 staff IDs are ever asked for by name
  {
    const many = n => String(n).padStart(3, '0');
    const t = book({
      staff_registry: Array.from({ length: 100 }, (_, i) => ({ id: 'JN' + many(i) + '/2026', name: 'JOHN NUMBER ' + many(i), status: 'Active' })),
      call_users: Array.from({ length: 100 }, (_, i) => row('0733000' + many(i), { name: 'TYPED ' + many(i), team: 'KONGOWE', staff_id: 'JN' + many(i) + '/2026', device_id: 'j' + i })),
      call_logs: [] });
    const base = fakeDb(t); let idsAsked = -1;
    const db = { ...base, rpc: (...a) => base.rpc(...a), from: n => {
      const q = base.from(n);
      if (n === 'call_users') { const list = q.in.bind(q); q.in = (k, a) => { if (k === 'staff_id') idsAsked = a.length; return list(k, a); }; }
      return q; } };
    const r = await portalApi(db, ADMIN, 'callOfficers', { q: 'john' }, NOW);
    assert.equal(r.rows.length, 25); assert.equal(r.capped, true);
    assert.ok(r.rows.every(x => /^JOHN NUMBER \d{3}$/.test(x.name)), 'found by HR\'s name alone: no registration carries JOHN');
    assert.equal(idsAsked, 60, 'a hundred staff hold what was typed: sixty IDs are asked for, never a hundred in one address');
    // and where the rows a read brought are then not offered (old registrations), the answer still says it was cut short
    const olds = book({ call_users: Array.from({ length: 30 }, (_, i) => row('0744000' + many(i), { name: 'JUMA OLD ' + many(i), team: 'KONGOWE', device_id: 'o' + i })), call_logs: [] });
    const cut = await portalApi(fakeDb(olds), ADMIN, 'callOfficers', { q: 'juma' }, NOW);
    assert.deepEqual(cut.rows, []); assert.equal(cut.capped, true, 'twenty-five rows came back and none is offered: there may be more, and the answer says so');
    const few = await portalApi(fakeDb(book()), ADMIN, 'callOfficers', { q: 'ambele' }, NOW);
    assert.equal(few.capped, false);
    // the two reads can bring fifty different people between them (leaders by the name typed, officers by staff ID): still twenty-five are offered
    const both = book({
      staff_registry: t.staff_registry,
      call_users: Array.from({ length: 25 }, (_, i) => row('0788000' + many(i), { name: 'JOHN LEADER ' + many(i), team: 'KONGOWE', role: 'MANAGER', is_leader: true, device_id: 'L' + i })).concat(t.call_users),
      call_logs: [] });
    const fifty = await portalApi(fakeDb(both), ADMIN, 'callOfficers', { q: 'john' }, NOW);
    assert.equal(fifty.rows.length, 25, 'never more than twenty-five lines in the box');
    assert.equal(fifty.capped, true);
  }

  // A BOOK WITH NO REGISTRY is exactly what it was: every registration that is on, by its stored name
  const legacy = () => book({ staff_registry: [] });
  assert.deepEqual(names(await find('MAMA', ADMIN, legacy())), ['MAMA FATU']);
  assert.deepEqual(names(await find('AMBELE', ADMIN, legacy())), ['AMBELE K']);
  assert.deepEqual(names(await find('baraka', ADMIN, legacy())), ['BARAKA JOHN', 'BARAKA JOHN'], 'two registrations, two lines, as before');
  assert.deepEqual(await find('SWITCHED', ADMIN, legacy()), [], 'a switched-off account was never offered');

  // THE REGISTRY COULD NOT BE READ: never a typed name back. Who signed in by staff ID is offered under the name that sign-in wrote; an old registration is not
  const broken = t => { const base = fakeDb(t); return { ...base, rpc: (...a) => base.rpc(...a), from: n => { const q = base.from(n); if (n === 'staff_registry') q.rejectWith = { code: '42501', message: 'permission denied for table staff_registry' }; return q; } }; };
  const lost = async q => (await portalApi(broken(book()), ADMIN, 'callOfficers', { q }, NOW)).rows.map(r => r.name);
  assert.deepEqual(await lost('AMBELE'), ['AMBELE K']);
  assert.deepEqual(await lost('MAMA'), []);
  assert.deepEqual(await lost('asha'), ['ASHA JUMA']);
});

test('THE SEARCH ON A BOOK WHOSE STAFF ID COLUMN IS NOT INSTALLED is what it was, and the read the database refuses is not made again for five minutes', async () => {
  const t = noIdColumn(book());
  const base = fakeDb(t, { missingColumns: { call_users: ['staff_id'] } });
  let users = 0;
  const db = { ...base, rpc: (...a) => base.rpc(...a), from: n => { if (n === 'call_users') users++; return base.from(n); } };
  const find = async (q, at) => (await portalApi(db, ADMIN, 'callOfficers', { q }, at)).rows.map(r => r.name);
  assert.deepEqual(await find('AMBELE', NOW), ['AMBELE K'], 'the stored names, as before: nobody could sign in by staff ID on this book');
  const first = users;
  assert.ok(first >= 2, 'the first search asked by staff ID as well, and the database refused it (' + first + ')');
  users = 0;
  assert.deepEqual(await find('MAMA', NOW + 1000), ['MAMA FATU']);
  assert.deepEqual(await find('baraka', NOW + 4 * 60 * 1000), ['BARAKA JOHN', 'BARAKA JOHN']);
  assert.equal(users, 2, 'two searches inside five minutes: one read each, the refused one not made again');
  users = 0;
  await find('AMBELE', NOW + 5 * 60 * 1000 + 2000);
  assert.ok(users >= 2, 'after five minutes it is asked once more (the owner may have run the file meanwhile)');
  // any OTHER failure of that read is a failure, said as one: never a silently shorter list
  const base2 = fakeDb(book());
  const db2 = { ...base2, rpc: (...a) => base2.rpc(...a), from: name => {
    const q = base2.from(name);
    if (name === 'call_users') { const list = q.in.bind(q); q.in = (k, a) => { list(k, a); if (k === 'staff_id') q.rejectWith = { code: '42501', message: 'permission denied for table call_users' }; return q; }; }
    return q; } };
  await assert.rejects(() => portalApi(db2, ADMIN, 'callOfficers', { q: 'AMBELE' }, NOW), e => /permission denied/.test(String((e && e.message) || e)));
});

test('THE HELPER: a person\'s own figures are found by who they are; a handset on an old registration is given NO figure and told what to do; the unnamed line is never an officer', async () => {
  const fmt = { std: { sales: 100, col: 100, rec: 120 }, names: teams => teams };
  const t = book({ performance_records: [] });
  const subj = phone => { const cu = t.call_users.find(u => u.phone === P(phone)); return { source: 'call', leader: false, teams: [cu.team], tabs: [], allTabs: false, key: 'c:' + cu.user_id, name: cu.name, cu: { ...cu } }; };
  // her registration says AMBELE K; the report says AMBELE KITWANA; her own calls are hers
  const ambele = await D.readViews(fakeDb(t), subj('0711000001'), ['mine'], NOW, fmt);
  const text = ambele.lines.join('\n');
  assert.match(text, /YOUR CALLS \(AMBELE KITWANA\), today 2026-07-24: 1 call/);
  assert.match(text, /THIS WEEK \(2026-07-20 to 2026-07-24\): 2 calls, 2 portfolio, on 2 days/);
  assert.ok(!/MAMA FATU|TEST TEST|BARAKA|Usajili wa zamani/.test(text), 'nobody else\'s line, and nothing typed');
  // the number he uses now: his line, by HR's name. (His own view is read for the team he is on, and a call is read by the team it was synced under, so the
  // Monday call under his first number on KONGOWE is in the admin's report above and not in this one: the report's rule for anybody who moved, older than this change.)
  const baraka = (await D.readViews(fakeDb(t), subj('0755000002'), ['mine'], NOW, fmt)).lines.join('\n');
  assert.match(baraka, /YOUR CALLS \(BARAKA JOHN\)/); assert.match(baraka, /THIS WEEK \(2026-07-20 to 2026-07-24\): 2 calls, 1 portfolio, on 1 day/);
  // an old registration, though HR holds its number: no figure, and never the unnamed line's (other people's calls are on it)
  const old = await D.readViews(fakeDb(t), subj('0711000006'), ['mine'], NOW, fmt);
  assert.deepEqual(old.lines.filter(l => /YOUR CALLS/.test(l)), [D.OLD_REG_MINE]);
  assert.ok(!/\b3 calls\b|\b90\b|1:30/.test(old.lines.join('\n')), 'none of the line\'s figures');
  assert.match(D.OLD_REG_MINE, /has not signed in with a staff ID/); assert.match(D.OLD_REG_MINE, /team code/);
  // the team view: the unnamed line's calls are in the team's figures, and it is not an officer
  const calls = (await D.readViews(fakeDb(t), { source: 'portal', allTabs: true, tabs: [], teams: null, leader: false }, ['calls'], NOW, fmt)).lines.join('\n');
  assert.match(calls, /registered active officers: 6;/, 'AMBELE, BARAKA, CHAUSIKU, ESTER, the leader and the lost phone: six lines that are people');
  assert.ok(!calls.includes('Usajili wa zamani'), 'the unnamed line is never named among the officers');
  assert.match(calls, /Every team, today, lowest first: MBAGALA 0\/0, KONGOWE 1\/1\./);
  assert.match(calls, /lowest \d teams: MBAGALA 2\/2, KONGOWE 6\/7\./, 'and the week\'s team figures hold every customer talked to and every portfolio dial, the old registrations\' among them');
});

test('THE TWO PAGES DRAW THE NOTE, as text, and nothing else of theirs changed shape', () => {
  const call = fs.readFileSync(path.join(ROOT, 'public/call.html'), 'utf8'), rep = fs.readFileSync(path.join(ROOT, 'public/mod/reports.js'), 'utf8');
  assert.match(call, /var namesHtml = d\.namesNote \? '<div class="hint" id="repNames" style="color:var\(--warn\)' \+ \(d\.staffIdRule \? '' : ';font-size:11px;margin-bottom:8px'\) \+ '">' \+ esc\(d\.namesNote\) \+ '<\/div>' : '';/, 'the phone draws the server\'s note as text');
  // WHERE IT STANDS (handbook Part 216; the owner, 13 Dec 2026: "Take these to the bottom"): under the table, after the scope and the rule, once the
  // staff-ID rule is on (it explains the list); above the widgets while it still names a file to run (it is something to do)
  assert.match(call, /\+ \(d\.staffIdRule \? '' : namesHtml\)\n/, 'above the widgets only while the rule is not on');
  // (the red roles' two lines of handbook Part 270 come last: red is the last thing the foot explains)
  // (and, since handbook Part 272, the one line that says which roles a leader is given stands right after the rule: what the list is made of comes before who is on it)
  assert.match(call, /\+ '<div class="rpfoot">' \+ scopeHtml \+ ruleHtml \+ viewHtml \+ \(d\.staffIdRule \? namesHtml : ''\) \+ roleFootHtml_\(d, users\) \+ '<\/div>';/, 'under the table, after the scope and the rule, once it is, and before nothing but the red roles\' lines');
  assert.match(rep, /\+ \(d\.namesNote \? '<div class="note" id="clNames">' \+ esc\(d\.namesNote\) \+ '<\/div>' : ''\)/);
  for (const src of [call, rep]) assert.equal((src.match(/d\.namesNote/g) || []).length >= 2, true);
  // neither page decides who is named: no page reads the registry or the old-registration flag to hide a row
  assert.ok(!/staff_registry/.test(call), 'the phone page knows nothing of the registry');
  // nothing of this on the upload, and the call door's hot paths (a list, the sync, the bell) do not read the registry: only the report and the
  // sign-in name the table, and since handbook Part 224 one more, boot's own HR-data-completion read -- gated to an ordinary officer's own boot
  // alone (staffRowAsked in call-core.js: never a leader, never lost, never a list/sync/bell), the same cadence as the permissions prompt beside it.
  // And since 15 Dec 2026 (GM report, ledger A087) a fifth, the leader's own self-asserted Staff-ID link, the same act register()'s officer
  // branch already trusts, never more than one read a sign-in (reused as both the look-up AND the resolved name: no second round trip for it).
  // And since Part 291 (the owner, 22 Dec 2026: managers sign in with their ID) a sixth, cardUnderName_: the sign-in only, and only for a manager who typed
  // nothing and whose code carries no card, when the sign-in is about to be refused: is there a card whose ID they could be given. Two rows at most.
  const core = fs.readFileSync(path.join(ROOT, 'api/_lib/call-core.js'), 'utf8');
  assert.equal((core.match(/from\('staff_registry'\)/g) || []).length, 6, 'the sign-in (a read and the team correction), the report, boot\'s own HR-completion read, a leader\'s own staff-ID link and the look for a manager\'s card: six places, no more');
  assert.match(core, /db\.from\('staff_registry'\)\.select\('id, name, status'\)/, 'and the report reads three columns of it: no number, no account, nothing of a person but their name');
  assert.ok(!/staffNamesAsk|staffOfRow|OLD_REG_LABEL/.test(fs.readFileSync(path.join(ROOT, 'api/upload.js'), 'utf8')));
});

test('THE HELPER IS TAUGHT IT IN THE SAME COMMIT: the card says what the report does, in the report\'s own words, and reaches the people who read the report', async () => {
  const K = await import('../api/_lib/claudian-cards.js');
  const card = K.CARDS.find(c => c.id === 'calls-report-names');
  assert.ok(card, 'the card');
  assert.ok(card.text.includes('"' + OLD_REG_LABEL.split(' / ')[1] + '"'), 'the line\'s name is the report\'s own, as an English screen shows it');
  assert.match(card.text, /list only officers who signed in with their staff ID, under HR's name for that ID/); assert.match(card.text, /one line a person/); assert.match(card.text, /never a typed name/);
  assert.match(card.text, /not named or listed at zero/); assert.match(card.text, /until the officer signs in with team code and staff ID \(any phone\)\./);
  assert.ok(!/HR's phone|phone HR/.test(card.text), 'and nothing says the phone is HR\'s to check (the owner, 13 Dec 2026: the db phone number is not what authenticates)');
  assert.ok(!/phone HR holds for exactly|number HR holds for one/.test(card.text), 'nothing of naming somebody by a number');
  assert.ok(card.text.length <= 340, 'short enough to be sent as a third card: ' + card.text.length);
  // the older card no longer says that everybody registered is listed
  const reading = K.CARDS.find(c => c.id === 'calls-report-reading');
  assert.ok(!/registered in your teams is listed/.test(reading.text)); assert.match(reading.text, /who has signed in with their staff ID is listed under their HR name, at zero if no calls synced/);
  // who is sent it: a leader on a phone and a holder of the Call Reports screen; never an officer on a phone, never somebody without the screen
  const ask = 'usajili wa zamani kwenye ripoti ni nini';
  const ids = subject => K.pickCards(subject, ask).map(c => c.id);
  assert.ok(ids({ source: 'call', allTabs: false, tabs: [], leader: true }).includes('calls-report-names'));
  assert.ok(ids({ source: 'portal', allTabs: false, tabs: ['calls'], leader: false }).includes('calls-report-names'));
  assert.ok(ids({ source: 'portal', allTabs: true, tabs: [], leader: false }).includes('calls-report-names'));
  assert.ok(!ids({ source: 'call', allTabs: false, tabs: [], leader: false }).includes('calls-report-names'), 'an officer on a phone is not sent a leader\'s card');
  assert.ok(!ids({ source: 'portal', allTabs: false, tabs: ['dashboard', 'legal'], leader: false }).includes('calls-report-names'));
});
