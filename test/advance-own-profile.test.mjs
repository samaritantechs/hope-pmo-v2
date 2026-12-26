/* THE ADVANCE REQUEST PAGE KNOWS WHO IS ASKING, WHEN THE SERVER CAN PROVE IT (handbook Part 255). The owner, 19 Dec 2026:
     "Advance page must show user data on top when requesting since they are in their own profile already and even rows of their own past advances"
   (and, on 12 Dec: "staff cant choose name they find their name ... for roles that login with their ID they can see their requests history too").

   Two proofs of who is asking, and only two:
     - a field officer's TEAM code on a handset HOPE Calls registered by staff ID (the device; since Part 210);
     - a PERSONAL access code that is linked to an HR record (access_codes.staff_id, db/RUN-ME-114: typed by the person themself at HOPE Calls' sign-in or on the Dashboard card, or
       set by the owner's own block for a GMO's code). A name is never matched to the registry by its spelling: that would be a guess.
   Whoever is proved gets: a locked name (no picker), their own details on top (staff ID, role, zone, bank, and the account as its last four digits, or a plain warning when
   the registry holds none), and their OWN past requests, newest first.

   NOBODY ELSE PICKS THEIR OWN NAME EITHER (handbook Part 332). The owner, 26 Dec 2026:
     "i think we agreed never to find (Chagua jina lako juu ili kuomba dakika au MB. / Pick your name above to ask for minutes or MB.) such in request since now everyone
      has their a/cs unless tell them to login with their id input if they didnt fill it."
   A person nothing proves is sent NO list of names and files NOTHING: the screen says, in the server's own words, why they are not recognised and what to do, and a personal
   code that carries no Staff ID types it on the request screen itself (the Dashboard card's own function). A name is still chosen by three kinds of sign-in only: an admin
   (whoever holds Settings: the staff member they ask for), customer service's one shared code (the call-agents roster, by the owner's own order) and a book that has not got
   the Staff ID column (nothing can be proved on it, so it keeps the old way: CLAUDE.md section 2).

   Held here: both proofs and every way they fail (no Staff ID, an inactive record, a record that is not on this role's roster, a read that fails, a column that is not
   there, an admin or customer service or a view-only code, which are never resolved); that the full account number never leaves the server; that the request itself is
   filed for the proved person whatever the form sent, and for NOBODY when nothing is proved; and what each case costs the database. The page's own code is RUN at the end. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');

const require = createRequire(import.meta.url);
const rd = p => fs.readFileSync(fileURLToPath(new URL('../' + p, import.meta.url)), 'utf8');
const NOW = Date.parse('2026-12-21T09:00:00Z');            // a Monday in December, noon EAT: this month is December
const DAR = 'DAR EAST';
// Every name, number and ID below is made up for this file.
const G1 = 'DGM/001/2026', G2 = 'DGM/002/2026', M1 = 'DMN/003/2026', M2 = 'DMN/004/2026', F1 = 'DFO/005/2026', I1 = 'DIN/006/2026', X1 = 'DXO/007/2026', R1 = 'DRZ/008/2026';
const ACCT_G1 = '0152004455', ACCT_G2 = '0152009911', ACCT_F1 = '0152007788';

const book = () => ({
  settings: [],
  teams: [{ team: 'KONGOWE', zone: DAR, gmo: 'DEMO GMO ONE', team_code: 'KON 123' }],
  roles: [{ role: 'GMO', tabs: ['advreq', 'advappr'] }, { role: 'MANAGER', tabs: ['advreq'], approver_role: 'GMO' },
    { role: 'FIELD OFFICER', tabs: ['advreq'], approver_role: 'GMO' }, { role: 'CUSTOMER SERVICE', tabs: ['advreq'] }],
  access_codes: [
    { code: 'GD', name: 'DEMO GMO ONE', role: 'GMO', teams: ['KONGOWE'], tabs: ['advreq', 'advappr'], staff_id: G1 },
    { code: 'MM', name: 'DEMO MANAGER ONE', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advreq'], staff_id: M1 },
    { code: 'MU', name: 'DEMO MANAGER TWO', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advreq'] },                       // not linked to any record
    { code: 'MI', name: 'DEMO MANAGER GONE', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advreq'], staff_id: I1 },       // linked to an Inactive record
    { code: 'MX', name: 'DEMO MANAGER ELSE', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advreq'], staff_id: X1 },       // linked to a record of another role
    { code: 'MZ', name: 'DEMO MANAGER FAR', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advreq'], staff_id: R1 },        // linked to a record of another zone
    { code: 'MN', name: 'DEMO MANAGER NONE', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advreq'], staff_id: 'NOPE/000/2026' },   // linked to nobody the registry holds
    { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'advreq'], staff_id: M1 },               // an admin is never resolved, linked or not
    { code: 'CS1', name: 'CUSTOMER SERVICE', role: 'Customer Service', teams: null, tabs: ['advreq'], staff_id: F1 },
    { code: 'VW', name: 'THE VIEWER', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advreq'], staff_id: M1 },
  ],
  staff_registry: [
    { id: G1, name: 'DEMO GMO ONE', role: 'GMO', zone: DAR, status: 'Active', bank: 'CRDB', account: ACCT_G1 },
    { id: G2, name: 'DEMO GMO TWO', role: 'GMO', zone: DAR, status: 'Active', bank: 'NMB', account: ACCT_G2 },
    { id: M1, name: 'DEMO MANAGER ONE', role: 'Manager - KONGOWE', zone: DAR, status: 'Active', bank: '', account: 'ON PROCESS' },
    { id: M2, name: 'DEMO MANAGER TWO', role: 'Manager - KONGOWE', zone: DAR, status: 'Active', bank: 'CRDB', account: '0152001122' },
    { id: F1, name: 'DEMO OFFICER ONE', role: 'Field Officer - KONGOWE', zone: DAR, status: 'Active', bank: 'CRDB', account: ACCT_F1 },
    { id: I1, name: 'DEMO MANAGER GONE', role: 'Manager - KONGOWE', zone: DAR, status: 'Inactive', bank: 'CRDB', account: '0152003344' },
    { id: X1, name: 'DEMO OFFICER ELSE', role: 'Field Officer - KONGOWE', zone: DAR, status: 'Active', bank: 'CRDB', account: '0152005566' },
    { id: R1, name: 'DEMO MANAGER FAR', role: 'Manager - MBEYA', zone: 'MBEYA', status: 'Active', bank: 'CRDB', account: '0152006677' },
  ],
  call_users: [{ user_id: 'U1', name: 'DEMO OFFICER ONE', team: 'KONGOWE', role: 'OFFICER', is_leader: false, device_id: 'dev1', phone: '711000111', staff_id: F1, active: true },
    { user_id: 'U2', name: 'DEMO MANAGER TWO', team: 'KONGOWE', role: 'OFFICER', is_leader: false, device_id: 'dev2', phone: '711000222', staff_id: M2, active: true }],
  advance_requests: [
    { id: 'g-old', submitted_at: '2026-11-10T08:00:00Z', staff_id: G1, staff_name: 'DEMO GMO ONE', zone: DAR, app_date: '2026-11-10', amount: 100000, approval: 'Approved', decided_by: 'THE ADMIN', decided_at: '2026-11-11T08:00:00Z', req_role: 'GMO' },
    { id: 'g-no', submitted_at: '2026-10-05T08:00:00Z', staff_id: G1, staff_name: 'DEMO GMO ONE', zone: DAR, app_date: '2026-10-05', amount: 50000, approval: 'Disapproved', comment: 'subiri', req_role: 'GMO' },
    { id: 'g2-old', submitted_at: '2026-11-12T08:00:00Z', staff_id: G2, staff_name: 'DEMO GMO TWO', zone: DAR, app_date: '2026-11-12', amount: 150000, approval: 'Approved', req_role: 'GMO' },
    { id: 'm-now', submitted_at: '2026-12-02T08:00:00Z', staff_id: M1, staff_name: 'DEMO MANAGER ONE', zone: DAR, app_date: '2026-12-02', amount: 50000, approval: 'Pending', req_role: 'MANAGER' },
    { id: 'f-old', submitted_at: '2026-11-15T08:00:00Z', staff_id: F1, staff_name: 'DEMO OFFICER ONE', zone: DAR, app_date: '2026-11-15', amount: 50000, approval: 'Approved', req_role: 'FIELD OFFICER' },
  ],
  call_agents: [{ user_id: 'CS1', names: 'DEMO OFFICER ONE' }],
});
const GD = { code: 'GD', name: 'DEMO GMO ONE', role: 'GMO', teams: ['KONGOWE'], tabs: ['advreq', 'advappr'] };
const MM = { code: 'MM', name: 'DEMO MANAGER ONE', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advreq'] };
const mgr = (code, name) => ({ code, name, role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advreq'] });
const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'advreq'], allTabs: true };
const CS = { code: 'CS1', name: 'CUSTOMER SERVICE', role: 'Customer Service', teams: null, tabs: ['advreq'] };
const VIEW = { ...mgr('VW', 'THE VIEWER'), readOnly: true };
const FO = { code: 'KON 123', name: 'KONGOWE · F.O', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['advreq'], teamCode: true };

/** Which columns each table is asked for, from this moment on, as 'table:columns'. */
const spy = db => { const log = []; const from = db.from.bind(db); db.from = t => { const q = from(t); const sel = q.select.bind(q); q.select = (cols, ...r) => { log.push(t + ':' + cols); return sel(cols, ...r); }; return q; }; return log; };
const linkReads = log => log.filter(x => x === 'access_codes:staff_id').length;
const storedOf = (db, id) => db._dump('advance_requests').find(r => r.id === id);

test('A PERSONAL CODE LINKED TO AN HR RECORD IS RECOGNISED: a locked name, their own details on top, their own past requests, and nobody else\'s', async () => {
  const db = fakeDb(book());
  // The form sends a colleague's staff ID (an old cached page, a hand-made request): the proof decides, never the form.
  const page = await portalApi(db, GD, 'advRequestPage', { staffId: G2 }, NOW);
  assert.equal(page.mine, true); assert.equal(page.mineBy, 'code'); assert.equal(page.mineWhy, null);
  assert.deepEqual(page.chosen, { id: G1, name: 'DEMO GMO ONE', role: 'GMO', zone: DAR }, 'exactly the four facts the screen has always had: nothing of the bank in the chosen person');
  assert.deepEqual(page.mineData, { bank: 'CRDB', accountLast4: '4455', hasAccount: true });
  assert.deepEqual(page.myHistory.map(r => r.id), ['g-old', 'g-no'], 'their own requests, newest first, and not the colleague\'s');
  assert.deepEqual(page.myHistory[0], { id: 'g-old', submitted_at: '2026-11-10T08:00:00Z', app_date: '2026-11-10', amount: 100000, approval: 'Approved', comment: null, decided_by: 'THE ADMIN', decided_at: '2026-11-11T08:00:00Z' });
  assert.equal(page.monthTaken, null, 'this month is still theirs to ask for');
  assert.deepEqual(page.history, [], 'the zone\'s history (a wider disclosure) is not sent: the page shows the person\'s own rows in its place');
  assert.equal(page.requester, 'DEMO GMO ONE');
  // the whole answer: the account number as the registry holds it is nowhere in it, and neither is a colleague's
  const text = JSON.stringify(page);
  for (const secret of [ACCT_G1, ACCT_G2, ACCT_F1, '0152001122']) assert.equal(text.includes(secret), false, 'no account number leaves the server in full: ' + secret);
  // the request goes to the desk as before (the route, the amounts and the month's state are the screen's own)
  assert.deepEqual(page.amounts, [50000, 100000, 150000, 200000]); assert.ok(page.route && page.route.label);
});

test('A LINKED PERSON WITH NO REAL ACCOUNT ON FILE IS TOLD SO: no account is not the same as an account', async () => {
  const db = fakeDb(book());
  const page = await portalApi(db, MM, 'advRequestPage', {}, NOW);
  assert.equal(page.mine, true); assert.equal(page.mineBy, 'code');
  assert.deepEqual(page.mineData, { bank: null, accountLast4: null, hasAccount: false }, '"ON PROCESS" is not an account (the owner\'s own definition: hasAccount in parse.js); no bank is a null, not a blank');
  assert.deepEqual(page.myHistory.map(r => r.id), ['m-now']);
  assert.deepEqual(Object.keys(page.monthTaken), ['submitted_at'], 'and this month is already taken: the date alone, as for everybody');
});

test('A PERSONAL CODE THAT CARRIES NO STAFF ID GETS NO LIST OF NAMES AND FILES NOTHING: it is told to fill its Staff ID in, and is recognised the moment it has', async () => {
  const db = fakeDb(book());
  const MU = mgr('MU', 'DEMO MANAGER TWO');
  const page = await portalApi(db, MU, 'advRequestPage', {}, NOW);
  assert.equal(page.mine, false); assert.equal(page.mineBy, null); assert.equal(page.mineWhy, 'unlinked'); assert.equal(page.pick, null);
  assert.match(page.mineNote, /Hujajaza Staff ID yako/); assert.match(page.mineNote, /Your Staff ID is not filled in/);
  assert.match(page.mineNote, /HOPE Calls/, 'the owner\'s own instruction: sign in with the Staff ID filled in');
  assert.equal(page.mineData, null); assert.equal(page.myHistory, null);
  assert.deepEqual(page.staff, [], 'no name of the roster is sent to a person who is not recognised');
  assert.equal(page.count, 2, 'only how many names the role has in the zone');
  assert.equal(JSON.stringify(page).includes('DEMO MANAGER ONE'), false, 'a colleague\'s name is nowhere in the answer');
  // a name sent by the form (an old cached page, a hand-made request) is read for nobody
  const picked = await portalApi(db, MU, 'advRequestPage', { staffId: M2 }, NOW);
  assert.equal(picked.chosen, null); assert.equal(picked.mine, false); assert.equal(picked.monthTaken, null);
  const byName = await portalApi(db, MU, 'advRequestPage', { staffName: 'DEMO MANAGER ONE' }, NOW);
  assert.equal(byName.chosen, null, 'nor a name sent as a name');
  // ...and the request is refused in the words the page showed, and nothing is written
  const before = db._dump('advance_requests').length;
  await assert.rejects(() => portalApi(db, MU, 'advRequest', { staffId: M2, amount: 100000, appDate: '2026-12-21' }, NOW), e => e.status === 400 && e.message === page.mineNote);
  await assert.rejects(() => portalApi(db, MU, 'advRequest', { amount: 100000, appDate: '2026-12-21' }, NOW), e => e.status === 400 && e.message === page.mineNote);
  assert.equal(db._dump('advance_requests').length, before, 'nothing was filed under anybody\'s name');
  // the person types their OWN Staff ID (the Dashboard card's own function, pressed from the request screen): recognised at once, and the request is theirs
  assert.equal((await portalApi(db, MU, 'leaderStaffIdSet', { staffId: M2 }, NOW)).ok, true);
  const now = await portalApi(db, MU, 'advRequestPage', {}, NOW);
  assert.equal(now.mine, true); assert.equal(now.mineBy, 'code'); assert.equal(now.chosen.id, M2); assert.equal(now.mineWhy, null); assert.equal(now.mineNote, null);
  const made = await portalApi(db, MU, 'advRequest', { amount: 100000, appDate: '2026-12-21' }, NOW);
  assert.equal(storedOf(db, made.id).staff_id, M2);
});

test('EVERY WAY A STAFF ID CAN FAIL TO PROVE THE PERSON IS SAID IN WORDS, AND NONE OF THEM BRINGS A LIST OF NAMES BACK', async () => {
  const db = fakeDb(book());
  const inactive = await portalApi(db, mgr('MI', 'DEMO MANAGER GONE'), 'advRequestPage', {}, NOW);
  assert.equal(inactive.mine, false); assert.equal(inactive.mineWhy, 'unusable', 'the linked record is Inactive');
  const nobody = await portalApi(db, mgr('MN', 'DEMO MANAGER NONE'), 'advRequestPage', {}, NOW);
  assert.equal(nobody.mine, false); assert.equal(nobody.mineWhy, 'unusable', 'the linked staff ID is in no record');
  assert.match(inactive.mineNote, /Inactive/); assert.match(inactive.mineNote, /HR/);
  const elseRole = await portalApi(db, mgr('MX', 'DEMO MANAGER ELSE'), 'advRequestPage', {}, NOW);
  assert.equal(elseRole.mine, false); assert.equal(elseRole.mineWhy, 'roster', 'the linked record is a Field Officer on a manager\'s code: not on this role\'s roster, so never an identity here');
  const far = await portalApi(db, mgr('MZ', 'DEMO MANAGER FAR'), 'advRequestPage', {}, NOW);
  assert.equal(far.mine, false); assert.equal(far.mineWhy, 'roster', 'the linked record is in another zone');
  assert.match(far.mineNote, /wadhifa au zone/); assert.match(far.mineNote, /role or zone/);
  for (const p of [inactive, nobody, elseRole, far]) {
    assert.equal(p.mineData, null); assert.equal(p.myHistory, null); assert.equal(p.on, true, 'the screen still opens');
    assert.deepEqual(p.staff, [], 'no list'); assert.equal(p.pick, null); assert.equal(p.chosen, null);
    assert.ok(p.mineNote && p.mineNote.includes(' / '), 'the reason, in both languages');
  }
});

test('A COLUMN THAT IS NOT THERE (RUN-ME-114 not run) IS NOT AN ERROR AND NOT A HINT: nothing can be proved on such a book, so it keeps the picker, exactly as before', async () => {
  const db = fakeDb(book(), { missingColumns: { access_codes: ['staff_id'] } });
  const page = await portalApi(db, GD, 'advRequestPage', {}, NOW);
  assert.equal(page.on, true); assert.equal(page.mine, false); assert.equal(page.mineWhy, null, 'nothing is said about being recognised: nobody can be'); assert.equal(page.mineNote, null);
  assert.equal(page.pick, 'old', 'the old way, and the answer says so');
  assert.deepEqual(page.staff.map(s => s.name), ['DEMO GMO ONE', 'DEMO GMO TWO']);
  assert.equal((await portalApi(db, GD, 'advRequestPage', { staffId: G2 }, NOW)).chosen.id, G2, 'a picked name is read on such a book');
  const made = await portalApi(db, GD, 'advRequest', { staffId: G2, amount: 50000, appDate: '2026-12-21' }, NOW);
  assert.equal(storedOf(db, made.id).staff_id, G2, 'and a request files for the picked name, as it did before the column existed');
  await assert.rejects(() => portalApi(db, GD, 'advRequest', { amount: 50000 }, NOW), e => e.status === 400 && /Pick your name from the list/.test(e.message), 'with no name it asks for one, in the old words');
  // the same for a team code on a book whose handsets carry no Staff ID column
  const dbt = fakeDb(book(), { missingColumns: { call_users: ['staff_id'] } });
  const team = await portalApi(dbt, FO, 'advRequestPage', { dev: 'dev1' }, NOW);
  assert.equal(team.pick, 'old'); assert.equal(team.mineWhy, null); assert.deepEqual(team.staff.map(s => s.id), [X1, F1], 'the zone\'s field officers, by name');
  // A READ THAT FAILS FOR ANY OTHER REASON IS "NOT KNOWN JUST NOW": never a failed screen, never a list, and the person is asked to open the page again
  const db2 = fakeDb(book());
  const from = db2.from.bind(db2);
  db2.from = t => { const q = from(t); if (t === 'access_codes') { const sel = q.select.bind(q); q.select = (cols, ...r) => { if (cols === 'staff_id') throw new Error('connection reset'); return sel(cols, ...r); }; } return q; };
  const page2 = await portalApi(db2, GD, 'advRequestPage', {}, NOW);
  assert.equal(page2.on, true); assert.equal(page2.mine, false); assert.equal(page2.mineWhy, 'retry'); assert.equal(page2.pick, null); assert.deepEqual(page2.staff, []);
  assert.match(page2.mineNote, /Open the page again/);
  await assert.rejects(() => portalApi(db2, GD, 'advRequest', { staffId: G2, amount: 50000 }, NOW), e => e.status === 400 && e.message === page2.mineNote);
  assert.equal(db2._dump('advance_requests').some(r => r.staff_id === G2 && String(r.submitted_at).startsWith('2026-12')), false, 'a failed check files nothing under the name the form sent');
});

test('AN ADMIN, CUSTOMER SERVICE AND A VIEW-ONLY CODE ARE NEVER RESOLVED, LINKED OR NOT, AND PAY NOTHING FOR IT: the first two still choose a name, each of its own list', async () => {
  const seen = {};
  for (const [who, user] of [['an admin', ADMIN], ['customer service', CS], ['a view-only code', VIEW]]) {
    const db = fakeDb(book());
    const log = spy(db);
    const page = await portalApi(db, user, 'advRequestPage', {}, NOW);
    assert.equal(page.mine, false, who + ' is never resolved'); assert.equal(page.mineBy, null);
    assert.equal(linkReads(log), 0, who + ' makes no read of the link'); assert.equal(log.filter(x => x.startsWith('call_users:')).length, 0, who + ' makes no read of a handset');
    seen[who] = page;
  }
  assert.equal(seen['an admin'].pick, 'admin'); assert.equal(seen['an admin'].mineWhy, null); assert.equal(seen['an admin'].staff.length, 7, 'every Active name of the book, of every role and zone: the admin asks for the staff member they pick');
  assert.equal(seen['customer service'].pick, 'cs'); assert.equal(seen['customer service'].mineWhy, null);
  assert.deepEqual(seen['customer service'].staff.map(s => s.name), ['DEMO OFFICER ONE'], 'the call-agents roster: the one shared code is the owner\'s own exception');
  // a view-only code that does not hold Settings is nobody's own and files nothing: no list, and told so
  assert.equal(seen['a view-only code'].pick, null); assert.equal(seen['a view-only code'].mineWhy, 'viewonly'); assert.deepEqual(seen['a view-only code'].staff, []);
  assert.match(seen['a view-only code'].mineNote, /A view-only code cannot ask/);
  // an admin still files for whom they pick (they are offered every name), and is asked for a name when none is sent
  const db = fakeDb(book());
  const made = await portalApi(db, ADMIN, 'advRequest', { staffId: G2, amount: 50000, appDate: '2026-12-21' }, NOW);
  assert.equal(storedOf(db, made.id).staff_id, G2, 'the admin\'s own link to some record does not decide who they file for');
  await assert.rejects(() => portalApi(db, ADMIN, 'advRequest', { amount: 50000 }, NOW), e => e.status === 400 && /Pick the staff member from the list/.test(e.message));
  await assert.rejects(() => portalApi(db, CS, 'advRequest', { amount: 50000 }, NOW), e => e.status === 400 && /Pick your name from the agents' roster/.test(e.message));
});

test('THE REQUEST ITSELF IS FILED FOR THE PROVED PERSON, WHATEVER THE FORM SENT; NOTHING PROVED, NOTHING IS FILED', async () => {
  const db = fakeDb(book());
  const made = await portalApi(db, GD, 'advRequest', { staffId: G2, amount: 150000, appDate: '2026-12-21' }, NOW);
  const row = storedOf(db, made.id);
  assert.equal(row.staff_id, G1, 'the linked GMO\'s own record, not the colleague the form named'); assert.equal(row.staff_name, 'DEMO GMO ONE');
  assert.equal(row.account, ACCT_G1, 'the account is copied from the registry at this moment, as it always was (payroll prints it)');
  assert.equal(row.created_by, 'DEMO GMO ONE'); assert.equal(row.req_code, 'GD');
  assert.equal(storedOf(db, 'g2-old').approval, 'Approved', 'and the colleague\'s own history is untouched');
  // the month is used up for the proved person, and the page says so
  await assert.rejects(() => portalApi(db, GD, 'advRequest', { staffId: G2, amount: 50000 }, NOW), e => e.status === 400 && /one request per month|Ombi moja tu kwa mwezi/i.test(e.message));
  assert.ok((await portalApi(db, GD, 'advRequestPage', {}, NOW)).monthTaken, 'the screen shows it too');
  // A STAFF ID THAT PROVES NOBODY FILES FOR NOBODY: a record off this role's roster, an Inactive one and one the registry does not hold are each refused in the page's own
  // words, and the name the form sent (a colleague's) is filed under by none of them
  for (const [code, name, why] of [['MX', 'DEMO MANAGER ELSE', 'roster'], ['MI', 'DEMO MANAGER GONE', 'unusable'], ['MN', 'DEMO MANAGER NONE', 'unusable'], ['MZ', 'DEMO MANAGER FAR', 'roster']]) {
    const d2 = fakeDb(book());
    const page = await portalApi(d2, mgr(code, name), 'advRequestPage', {}, NOW);
    assert.equal(page.mineWhy, why, code);
    const n = d2._dump('advance_requests').length;
    await assert.rejects(() => portalApi(d2, mgr(code, name), 'advRequest', { staffId: M2, amount: 100000, appDate: '2026-12-21' }, NOW), e => e.status === 400 && e.message === page.mineNote, code + ' is refused in the words its page shows');
    assert.equal(d2._dump('advance_requests').length, n, code + ' filed nothing');
  }
});

test('THE DEVICE PROOF GIVES THE SAME DATA ON TOP, AND SAYS WHICH PROOF IT WAS; A TEAM CODE WITH NO DEVICE IS TOLD HOW TO BE RECOGNISED AND IS OFFERED NO NAME', async () => {
  const db = fakeDb(book());
  const page = await portalApi(db, FO, 'advRequestPage', { staffId: M2, dev: 'dev1' }, NOW);
  assert.equal(page.mine, true); assert.equal(page.mineBy, 'device'); assert.equal(page.mineWhy, null); assert.equal(page.pick, null); assert.deepEqual(page.staff, []);
  assert.deepEqual(page.chosen, { id: F1, name: 'DEMO OFFICER ONE', role: 'Field Officer - KONGOWE', zone: DAR }, 'no bank and no account in the chosen person, ever');
  assert.deepEqual(page.mineData, { bank: 'CRDB', accountLast4: '7788', hasAccount: true });
  assert.deepEqual(page.myHistory.map(r => r.id), ['f-old']);
  assert.equal(JSON.stringify(page).includes(ACCT_F1), false);
  const none = await portalApi(db, FO, 'advRequestPage', { staffId: F1 }, NOW);
  assert.equal(none.mine, false); assert.equal(none.mineBy, null); assert.equal(none.mineWhy, 'device', 'a team code that nothing proves is told it is the device that is missing');
  assert.equal(none.chosen, null, 'and the name the form sent is read for nobody: a shared team code picks no name'); assert.deepEqual(none.staff, []); assert.equal(none.pick, null);
  assert.match(none.mineNote, /HOPE Calls/); assert.match(none.mineNote, /Staff ID/); assert.match(none.mineNote, /GMO/, 'who to ask for a Staff ID one does not know');
  assert.equal(JSON.stringify(none).includes('DEMO OFFICER'), false, 'no officer\'s name is in the answer');
  const unknown = await portalApi(db, FO, 'advRequestPage', { dev: 'dev-nobody' }, NOW);
  assert.equal(unknown.mine, false); assert.equal(unknown.mineWhy, 'device');
  const offRoster = await portalApi(db, FO, 'advRequestPage', { dev: 'dev2' }, NOW);
  assert.equal(offRoster.mine, false); assert.equal(offRoster.mineBy, null);
  assert.equal(offRoster.mineWhy, 'roster', 'a handset whose person is not on this role\'s roster is said to be off the roster, not said to be missing');
  assert.equal(JSON.stringify(offRoster).includes(ACCT_F1), false);
  // THE REQUEST: a handset files for its own officer whatever the form sent; a team code nothing proves files for nobody, in the page's words
  const made = await portalApi(db, FO, 'advRequest', { staffId: X1, amount: 50000, appDate: '2026-12-21', dev: 'dev1' }, NOW);
  assert.equal(storedOf(db, made.id).staff_id, F1, 'the handset\'s officer, not the colleague the form named');
  const n = db._dump('advance_requests').length;
  for (const args of [{ staffId: X1, amount: 50000 }, { staffId: X1, amount: 50000, dev: 'dev-nobody' }, { staffName: 'DEMO OFFICER ELSE', amount: 50000 }]) {
    await assert.rejects(() => portalApi(db, FO, 'advRequest', args, NOW), e => e.status === 400 && e.message === none.mineNote, JSON.stringify(args));
  }
  await assert.rejects(() => portalApi(db, FO, 'advRequest', { staffId: X1, amount: 50000, dev: 'dev2' }, NOW), e => e.status === 400 && e.message === offRoster.mineNote);
  assert.equal(db._dump('advance_requests').length, n, 'none of them filed anything');
});

test('WHAT IT COSTS: nothing for a team code, an admin, customer service or a view-only code; a personal code pays one small read of its link and, when linked, one of the record', async () => {
  const count = async (user, args) => { const db = fakeDb(book()); const log = spy(db); await portalApi(db, user, 'advRequestPage', args, NOW); return { link: linkReads(log), bank: log.filter(x => x.startsWith('staff_registry:') && /\bbank\b/.test(x)).length, calls: log.filter(x => x.startsWith('call_users:')).length }; };
  assert.deepEqual(await count(GD, {}), { link: 1, bank: 1, calls: 0 }, 'a linked leader: the link, then the record (by its key)');
  assert.deepEqual(await count(mgr('MU', 'DEMO MANAGER TWO'), {}), { link: 1, bank: 0, calls: 0 }, 'an unlinked leader: the one read that found nothing');
  assert.deepEqual(await count(FO, { dev: 'dev1' }), { link: 0, bank: 1, calls: 1 }, 'a team code on a device: the device, then the record: the same two reads as before, the record\'s select now carries two more columns and nothing more');
  assert.deepEqual(await count(FO, {}), { link: 0, bank: 0, calls: 0 }, 'a team code with no device: nothing');
  assert.deepEqual(await count(ADMIN, {}), { link: 0, bank: 0, calls: 0 });
});

/* ---------------------------------------------------------- the page's own code, RUN ---------------------------------------------------------- */
const ADV = rd('public/mod/advance.js');
const APP = rd('public/app.html');
const ASK = rd('public/mod/ask.js');   // who is asking: the helper module the advance request and the leave request share (handbook Part 332)
const cut = (src, a, b, what) => { const i = src.indexOf(a), j = src.indexOf(b, i + 1); assert.ok(i >= 0 && j > i, what + ' is found'); return src.slice(i, j); };
const VIEW_FN = cut(ADV, 'function advProfile_(', 'function advSubmit(){', 'the request view and the two helpers it draws with');
const PAGE_FNS = cut(APP, 'function esc(s){', '/* THE AMOUNT, NOT A NOTE.', 'esc and money')
  // the drawing of who is asking (askHow_, askWho_, askNoForm_, askIdSave_: handbook Part 332), which the request view calls: the whole helper module, as the page fetches it
  + '\n' + ASK;

/** The request view over a stand-in page: the screen it draws (HEAD), its table (rows and columns) and what it asked the server. */
async function drawn(answer, { dev = 'dev1' } = {}) {
  const asked = [], order = [];
  const S = { args: {}, filters: {} };
  const env = { S, srv: (fn, args) => { order.push('srv:' + fn); asked.push([fn, JSON.parse(JSON.stringify(args))]); return Promise.resolve(answer); }, hcDevice_: () => dev,
    modLoad_: name => { order.push('mod:' + name); return Promise.resolve(); },
    today: () => '2026-12-21', eatDt_: v => String(v), col: (key, label, kind) => ({ key, label, kind }), advApprCls_: () => '' };
  const run = new Function(...Object.keys(env), 'var HEAD = "", ONROW = null;\n' + PAGE_FNS + '\nvar VIEWS = {};\n' + VIEW_FN + '\nreturn VIEWS.advreq().then(function(){ return { HEAD: HEAD, ONROW: ONROW, S: S }; });');
  const out = await run(...Object.values(env));
  return { ...out, asked, order };
}
const pageAnswer = (over = {}) => ({ on: true, zones: [DAR], staff: [], role: 'MANAGER', chosen: null, amounts: [50000, 100000], month: '2026-12', monthTaken: null, monthClosed: null,
  route: { kind: 'role', label: 'GMO · zone ' + DAR }, routingOn: true, history: [], canHistory: false, myHistory: null, mine: false, mineBy: null, mineWhy: null, mineNote: null, pick: null, mineData: null, teamCode: false, ...over });
const profile = (over = {}) => pageAnswer({ mine: true, mineBy: 'code', mineWhy: null, chosen: { id: G1, name: 'DEMO GMO ONE', role: 'GMO', zone: DAR },
  mineData: { bank: 'CRDB', accountLast4: '4455', hasAccount: true },
  myHistory: [{ id: 'g-old', submitted_at: '2026-11-10T08:00:00Z', app_date: '2026-11-10', amount: 100000, approval: 'Approved', decided_by: 'THE ADMIN', decided_at: '2026-11-11T08:00:00Z' }], ...over });

test('THE PAGE, RUN: a proved person sees no picker, their details on top, the account as its last four digits, and their own rows', async () => {
  const v = await drawn(profile());
  assert.equal(v.asked[0][0], 'advRequestPage'); assert.equal(v.asked[0][1].dev, 'dev1', 'the device still rides along: the server decides');
  assert.equal(/<select[^>]*data-arg/.test(v.HEAD), false, 'no picker');
  assert.ok(v.HEAD.includes('DEMO GMO ONE'), 'the name'); assert.ok(v.HEAD.includes(G1), 'the staff ID'); assert.ok(v.HEAD.includes('CRDB'), 'the bank');
  assert.ok(v.HEAD.includes('**** 4455'), 'the account as its last four digits'); assert.equal(v.HEAD.includes(ACCT_G1), false);
  assert.ok(v.HEAD.indexOf('DEMO GMO ONE') < v.HEAD.indexOf('id="advAmount"'), 'their data is above the form');
  assert.ok(/id="advSubmit"/.test(v.HEAD) && /id="advAmount"/.test(v.HEAD) && /id="advDate"/.test(v.HEAD), 'and the form is there');
  assert.equal((v.HEAD.match(/class="facts"/g) || []).length, 1, 'their details are drawn once: the picked person\'s facts block is not drawn beside the profile');
  assert.equal((v.HEAD.match(/Wadhifa \/ Role/g) || []).length, 1);
  const both = await drawn(profile({ mineWhy: 'unlinked' }));
  assert.equal(/Staff ID yangu|My Staff ID/.test(both.HEAD), false, 'a proved person is never told how to be recognised, even by an answer that says both');
  assert.ok(/msimbo wako wa kuingia/.test(v.HEAD) && /sign-in/.test(v.HEAD), 'it says the code is how they were recognised');
  assert.deepEqual(v.S.rows.map(r => r.id), ['g-old']); assert.ok(v.S.cols.some(c => c.key === 'approval') && !v.S.cols.some(c => c.key === 'staff_name'), 'their own rows: no names column');
  assert.match(v.S.foot, /Historia yako/);
  const dev = await drawn(profile({ mineBy: 'device' }));
  assert.ok(/kifaa chako/.test(dev.HEAD) && /your device/.test(dev.HEAD) && !/msimbo wako wa kuingia/.test(dev.HEAD), 'a device says it was the device');
});

test('THE PAGE, RUN: no real account is said in words, in red, before the request; a markup-bearing name is drawn as text', async () => {
  const v = await drawn(profile({ mineData: { bank: null, accountLast4: null, hasAccount: false } }));
  assert.ok(/Hakuna akaunti/.test(v.HEAD) && /No account/.test(v.HEAD), 'the missing account is said');
  assert.ok(/class="note bad"/.test(v.HEAD.slice(v.HEAD.indexOf('Hakuna akaunti') - 120, v.HEAD.indexOf('Hakuna akaunti'))), 'in the red note');
  assert.equal(v.HEAD.includes('****'), false);
  const evil = await drawn(profile({ chosen: { id: '<b>X</b>', name: '<img src=x onerror=alert(1)>', role: '"><script>', zone: '&' }, mineData: { bank: '<i>B</i>', accountLast4: '1234', hasAccount: true } }));
  assert.equal(/<img|<script|<b>X|<i>B/.test(evil.HEAD), false, 'drawn as text');
  assert.ok(evil.HEAD.includes('&lt;img src=x'), 'escaped, not dropped');
});

test('THE PAGE, RUN: an older load that answers after a newer one writes nothing, so what Submit sends is what the screen shows (handbook Part 298)', async () => {
  const waiting = [];
  const S = { args: {}, filters: {}, rid: 1 };
  const env = { S, srv: () => new Promise(r => waiting.push(r)), hcDevice_: () => 'dev1', modLoad_: () => Promise.resolve(), today: () => '2026-12-21', eatDt_: v => String(v), col: (key, label, kind) => ({ key, label, kind }), advApprCls_: () => '' };
  const screen = new Function(...Object.keys(env), 'var HEAD = "", ONROW = null;\n' + PAGE_FNS + '\nvar VIEWS = {};\n' + VIEW_FN + '\nreturn { view: VIEWS.advreq, head: function(){ return HEAD; } };')(...Object.values(env));
  const first = screen.view(); S.rid = 2; const second = screen.view();
  await new Promise(r => setImmediate(r));   // each load fetches the shared block first (mod/ask.js, already in: a settled promise) and asks the server on the turn after
  assert.equal(waiting.length, 2, 'both loads asked the server');
  waiting[1](pageAnswer({ role: 'GMO' })); await second;
  const drawnNow = screen.head();
  waiting[0](pageAnswer({ role: 'MANAGER' })); await first;
  assert.equal(screen.head(), drawnNow, 'the screen is the newer one');
  assert.equal(S.advReq.role, 'GMO', 'and so is what Submit would send');
});

test('THE PAGE, RUN: a person who is not recognised gets NO list of names: the server\'s words, the box for a Staff ID when it is theirs to fill in, and how to get one', async () => {
  const NOTE = 'MANENO YA SEVA <b>&</b> / THE SERVER WORDS';
  const noPick = h => { assert.equal(/<select[^>]*data-arg/.test(h), false, 'no list of names'); assert.equal(/chagua jina lako|pick your name/i.test(h), false, 'and nobody is told to pick their name'); };
  const unlinked = await drawn(pageAnswer({ mineWhy: 'unlinked', mineNote: NOTE }));
  noPick(unlinked.HEAD);
  assert.ok(unlinked.HEAD.includes('MANENO YA SEVA &lt;b&gt;&amp;&lt;/b&gt; / THE SERVER WORDS'), 'the server\'s words, drawn as text');
  assert.ok(/<input id="askIdInput" type="text"/.test(unlinked.HEAD) && /<button type="button" class="btn" onclick="return askIdSave_\(this\)">Hifadhi Staff ID \/ Save Staff ID<\/button>/.test(unlinked.HEAD), 'the box for the Staff ID and its button');
  assert.equal(/<button[^>]*\bid=/.test(unlinked.HEAD.slice(unlinked.HEAD.indexOf('id="askIdInput"'), unlinked.HEAD.indexOf('Hifadhi Staff ID'))), false, 'the button carries no id: it is pressed by its own inline handler, on every repaint, and nothing has to wire it');
  assert.ok(/Huna Staff ID bado\?/.test(unlinked.HEAD) && /JINA KAMILI \(kama benki\)/.test(unlinked.HEAD) && /No Staff ID yet\?/.test(unlinked.HEAD), 'how a person with no Staff ID is given one: the list HR needs');
  assert.equal(/id="advSubmit"|id="advAmount"|id="advDate"/.test(unlinked.HEAD), false, 'no form: there is nobody to file for');
  assert.equal(/kuona fomu|to see the form/.test(unlinked.HEAD), false, 'and no word about picking somebody to see it');
  const device = await drawn(pageAnswer({ mineWhy: 'device', mineNote: NOTE, teamCode: true }), { dev: '' });
  noPick(device.HEAD);
  assert.ok(device.HEAD.includes('MANENO YA SEVA'), 'a team code with no handset reads the server\'s words');
  assert.equal(/askIdInput|askIdSave/.test(device.HEAD), false, 'no box: a team code is recognised by its handset, at HOPE Calls\' sign-in');
  assert.ok(/Huna Staff ID bado\?/.test(device.HEAD), 'and is told how a person with no Staff ID gets one');
  for (const w of ['unusable', 'roster', 'retry', 'viewonly']) {
    const v = await drawn(pageAnswer({ mineWhy: w, mineNote: NOTE }));
    noPick(v.HEAD);
    assert.ok(v.HEAD.includes('MANENO YA SEVA'), w + ': the server\'s words');
    assert.equal(/askIdInput|askIdSave|Huna Staff ID bado/.test(v.HEAD), false, w + ': no box and no "no Staff ID yet": the Staff ID is there, or is not this code\'s to fill');
    assert.equal(/id="advSubmit"/.test(v.HEAD), false, w + ': no form');
  }
  // a name the server did not choose is never drawn as chosen, whatever the answer carries beside it
  const stray = await drawn(pageAnswer({ mineWhy: 'unlinked', mineNote: NOTE, staff: [{ id: M1, name: 'DEMO MANAGER ONE', role: 'Manager', zone: DAR }] }));
  assert.equal(stray.HEAD.includes('DEMO MANAGER ONE'), false, 'a list that came anyway is not drawn for a person who does not choose');
  // A FINALIZED MONTH: the form is not drawn, and who is asking still is (the minutes and MB card under the form points up to it)
  const closed = await drawn(pageAnswer({ mineWhy: 'unlinked', mineNote: NOTE, monthClosed: { note: 'IMEFUNGWA / CLOSED', by: 'FINANCE', at: '2026-12-20T08:00:00Z' } }));
  assert.ok(closed.HEAD.includes('IMEFUNGWA / CLOSED') && /id="askIdInput"/.test(closed.HEAD) && !/id="advSubmit"/.test(closed.HEAD));
  const closedMine = await drawn(profile({ monthClosed: { note: 'IMEFUNGWA / CLOSED' } }));
  assert.equal(/askIdInput|data-arg/.test(closedMine.HEAD), false, 'a proved person is asked nothing under a closed month either');
  // an approver who is not proved keeps the zone's history, as before
  const appr = await drawn(pageAnswer({ mineWhy: 'unlinked', mineNote: NOTE, canHistory: true, history: [{ submitted_at: '2026-12-01T08:00:00Z', staff_name: 'DEMO MANAGER ONE', zone: DAR, app_date: '2026-12-01', amount: 50000, approval: 'Pending' }] }));
  assert.equal(appr.S.rows.length, 1); assert.ok(appr.S.cols.some(c => c.key === 'staff_name'));
});

test('THE PAGE, RUN: the block the two request screens share is fetched before the server is asked, and a block that cannot be fetched asks the server nothing', async () => {
  const v = await drawn(pageAnswer({ mineWhy: 'unlinked', mineNote: 'N' }));
  assert.deepEqual(v.order, ['mod:ask', 'srv:advRequestPage'], 'mod/ask.js first (modLoad_ keeps it: a second open fetches nothing), then the page');
  // the module is ES5, as every module the Android app's older web views read; it defines the four drawings and the box's press, and nothing else of the page's
  require('acorn').parse(ASK, { ecmaVersion: 5 });
  assert.deepEqual([...ASK.matchAll(/^(?:function|var) ([A-Za-z_]+)/gm)].map(m => m[1]), ['ASK_PICK_WHY', 'askHow_', 'askWho_', 'askNoForm_', 'askIdSave_']);
  assert.equal(/[^\x00-\x7f]/.test(ASK), false, 'plain ASCII: every other character is an escape');
  assert.equal(/function ask(How|Who|NoForm|IdSave)_|var ASK_PICK_WHY/.test(APP + ADV + rd('public/mod/leave.js')), false, 'written once: neither the core nor a screen has a copy');
  // a module that cannot be fetched (no network): the loader's own words are the screen's, and the server is not asked
  let askedServer = 0;
  const env = { S: { args: {}, filters: {} }, srv: () => { askedServer++; return Promise.resolve(pageAnswer()); }, hcDevice_: () => 'dev1', modLoad_: () => Promise.reject(new Error('Skrini hii haikupakia (ask).')),
    today: () => '2026-12-21', eatDt_: v => String(v), col: (key, label, kind) => ({ key, label, kind }), advApprCls_: () => '' };
  const run = new Function(...Object.keys(env), 'var HEAD = "", ONROW = null;\n' + PAGE_FNS + '\nvar VIEWS = {};\n' + VIEW_FN + '\nreturn VIEWS.advreq();');
  await assert.rejects(() => run(...Object.values(env)), /haikupakia \(ask\)/);
  assert.equal(askedServer, 0);
});

test('THE BOX, RUN: its button presses the ONE save of a person\'s own Staff ID (the Dashboard card\'s) and has the request screen asked for again', () => {
  const inp = { value: ' ' + M1 + ' ' }, btn = {}, saved = [], again = [];
  const env = { document: { getElementById: id => (id === 'askIdInput' ? inp : null) }, staffIdSave_: (i, b, after) => { saved.push([i, b]); after({ name: 'DEMO MANAGER ONE' }); }, render: o => again.push(o), esc: v => String(v) };
  const press = new Function(...Object.keys(env), ASK + '\nreturn askIdSave_;')(...Object.values(env));
  assert.equal(press(btn), false, 'an inline handler: the press does nothing else');
  assert.equal(saved.length, 1); assert.equal(saved[0][0], inp); assert.equal(saved[0][1], btn, 'the box and the pressed button go to the one save');
  assert.deepEqual(again, [{ force: true }], 'and the screen is asked for again, past what was kept: the person is recognised now');
  assert.ok(/function staffIdSave_\(inp, btn, after\)\{/.test(APP) && !/staffIdSave_ = |function staffIdSave_/.test(ASK), 'the save itself is the core\'s, once');
  assert.ok(/if \(mss\) mss\.onclick = function\(\)\{ staffIdSave_\(document\.getElementById\('myStaffIdInput'\), mss\); \};/.test(APP), 'the Dashboard card presses the same one');
});

test('THE ONE SAVE, RUN: an empty box saves nothing; a save is ONE call of leaderStaffIdSet, then what the screen asked for, then the name line from /api/me; a refusal is said and the button comes back', async () => {
  const SAVE_FN = cut(APP, 'function staffIdSave_(inp, btn, after){', '/* A SECTION THAT OPENS AND CLOSES ON A CHIP', 'the one save');
  const tick = () => new Promise(r => setImmediate(r));
  const make = ({ refuse = null, me = { status: 200, body: { ok: true, name: 'DEMO MANAGER ONE', zone: DAR } } } = {}) => {
    const log = { srv: [], toast: [], fetched: [], after: [] }, line = { textContent: 'BEFORE' }, S = { code: 'ZQ 1&x', me: null };
    const env = { S, srv: (fn, a) => { log.srv.push([fn, a]); return refuse ? Promise.reject(new Error(refuse)) : Promise.resolve({ ok: true, name: 'DEMO MANAGER ONE' }); },
      toast: (m, bad) => log.toast.push([m, !!bad]), fetch: u => { log.fetched.push(u); return Promise.resolve(me); }, readJson_: x => x, hopeVia_: () => 'web', $: () => line };
    return { save: new Function(...Object.keys(env), SAVE_FN + '\nreturn staffIdSave_;')(...Object.values(env)), log, line, S };
  };
  // nothing typed: said, and nothing is sent
  const empty = make(), b0 = { disabled: false };
  empty.save({ value: '   ' }, b0, r => empty.log.after.push(r));
  await tick();
  assert.deepEqual(empty.log.srv, []); assert.deepEqual(empty.log.toast, [['Weka Staff ID. / Type a Staff ID.', true]]); assert.equal(b0.disabled, false); assert.deepEqual(empty.log.after, []);
  // a save: one call, trimmed; the button is off while it is out; `after` runs once the save is in; then the name line is asked for with the sign-in's own flag
  const ok = make(), b1 = { disabled: false }, inp = { value: ' ' + M1 + ' ' };
  ok.save(inp, b1, r => ok.log.after.push(r && r.name));
  assert.equal(b1.disabled, true, 'a second press cannot send it twice');
  await tick(); await tick();
  assert.deepEqual(ok.log.srv, [['leaderStaffIdSet', { staffId: M1 }]]);
  assert.equal(b1.disabled, false); assert.equal(inp.defaultValue, inp.value);
  assert.deepEqual(ok.log.after, ['DEMO MANAGER ONE']);
  assert.deepEqual(ok.log.fetched, ['/api/me?code=ZQ%201%26x&zone=1&via=web'], 'the name line is read the way the sign-in reads it');
  assert.equal(ok.line.textContent, 'DEMO MANAGER ONE - "' + DAR + '"'); assert.equal(ok.S.me.name, 'DEMO MANAGER ONE');
  assert.equal(ok.log.toast.length, 1); assert.equal(ok.log.toast[0][1], false); assert.match(ok.log.toast[0][0], /Saved: DEMO MANAGER ONE/);
  // the Dashboard card passes no `after`: the save still works
  const card = make(), b2 = { disabled: false };
  card.save({ value: M1 }, b2);
  await tick(); await tick();
  assert.equal(card.log.srv.length, 1); assert.equal(card.line.textContent, 'DEMO MANAGER ONE - "' + DAR + '"');
  // a name line that cannot be read leaves the sidebar as it was: the link was still saved
  const dim = make({ me: { status: 503, body: { ok: false } } }), b3 = { disabled: false };
  dim.save({ value: M1 }, b3, r => dim.log.after.push(1));
  await tick(); await tick();
  assert.equal(dim.line.textContent, 'BEFORE'); assert.deepEqual(dim.log.after, [1]);
  // a refusal: the server's own words, in red; the button comes back; nothing is drawn again
  const no = make({ refuse: 'Staff ID hiyo ni ya mtu mwingine. / That Staff ID is somebody else\'s.' }), b4 = { disabled: false };
  no.save({ value: M1 }, b4, r => no.log.after.push(1));
  await tick(); await tick();
  assert.deepEqual(no.log.toast, [['Staff ID hiyo ni ya mtu mwingine. / That Staff ID is somebody else\'s.', true]]);
  assert.equal(b4.disabled, false); assert.deepEqual(no.log.after, []); assert.deepEqual(no.log.fetched, []);
});

test('THE PAGE, RUN: a list of names is drawn only for the three kinds of sign-in that still choose one, and each is told why it does', async () => {
  const staff = [{ id: M1, name: 'DEMO MANAGER ONE', role: 'Manager - KONGOWE', zone: DAR }, { id: G1, name: 'DEMO GMO ONE', role: 'GMO', zone: DAR }];
  // AN ADMIN picks the staff member it asks for: never "your name"
  const admin = await drawn(pageAnswer({ pick: 'admin', role: null, staff }));
  assert.ok(/<select data-arg="staffId">/.test(admin.HEAD), 'the list, by staff ID');
  assert.ok(/Mfanyakazi \/ Staff member \*/.test(admin.HEAD) && /chagua mfanyakazi \/ pick the staff member/.test(admin.HEAD));
  assert.ok(/Orodha hii ni ya admin tu/.test(admin.HEAD) && /Staff themselves never pick a name/.test(admin.HEAD), 'told why an admin has a list and staff have none');
  assert.ok(/Chagua mfanyakazi kuona fomu/.test(admin.HEAD) && /Pick the staff member to see the form/.test(admin.HEAD));
  assert.equal(/jina lako|your name/i.test(admin.HEAD), false, 'an admin is never told to pick its own name');
  assert.equal(/askIdInput|Huna Staff ID bado/.test(admin.HEAD), false);
  const picked = await drawn(pageAnswer({ pick: 'admin', role: null, staff, chosen: { id: M1, name: 'DEMO MANAGER ONE', role: 'Manager - KONGOWE', zone: DAR } }));
  assert.equal((picked.HEAD.match(/class="facts"/g) || []).length, 1, 'a picked person\'s facts are drawn once, as before');
  assert.ok(/<option value="DMN\/003\/2026" selected>/.test(picked.HEAD) && /id="advSubmit"/.test(picked.HEAD), 'the picked name stays chosen and the form is there');
  // CUSTOMER SERVICE: one shared code, so its people choose their name off the call-agents roster, BY NAME
  const cs = await drawn(pageAnswer({ pick: 'cs', csAgents: true, role: 'Customer Service', staff: [{ id: null, name: 'DEMO AGENT', role: 'CUSTOMER SERVICE', zone: '', onRegistry: false }] }));
  assert.ok(/<select data-arg="staffName">/.test(cs.HEAD) && /Jina lako \/ Your name \*/.test(cs.HEAD));
  assert.ok(/Msimbo huu ni mmoja kwa Customer Service wote/.test(cs.HEAD) && /shared by all of Customer Service/.test(cs.HEAD), 'told why this code alone still chooses a name');
  assert.ok(/ili akaunti ya benki ipatikane/.test(cs.HEAD), 'the advance\'s own line about a roster name HR has not registered');
  assert.ok(/si kwenye rejista ya HR \/ not on HR registry/.test(cs.HEAD), 'such a name is still offered, flagged');
  // A BOOK THAT CANNOT PROVE ANYBODY keeps the old picker, word for word
  const old = await drawn(pageAnswer({ pick: 'old', staff }));
  assert.ok(/<select data-arg="staffId">/.test(old.HEAD) && /chagua jina lako \/ pick your name/.test(old.HEAD));
  assert.ok(/Majina ya wadhifa wako katika zone yako tu/.test(old.HEAD) && /Jina lako halionekani\?/.test(old.HEAD) && /Chagua jina lako kuona fomu/.test(old.HEAD));
  // every name in a list is drawn as text
  const evil = await drawn(pageAnswer({ pick: 'admin', role: null, staff: [{ id: '"><i>', name: '<img src=x onerror=alert(1)>', role: '<b>R</b>', zone: '<u>Z</u>' }], zones: [DAR, 'MBEYA'] }));
  assert.equal(/<img|<i>|<b>R|<u>Z/.test(evil.HEAD), false); assert.ok(evil.HEAD.includes('&lt;img src=x'));
});
