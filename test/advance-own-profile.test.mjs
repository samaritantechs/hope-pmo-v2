/* THE ADVANCE REQUEST PAGE KNOWS WHO IS ASKING, WHEN THE SERVER CAN PROVE IT (handbook Part 255). The owner, 19 Dec 2026:
     "Advance page must show user data on top when requesting since they are in their own profile already and even rows of their own past advances"
   (and, on 12 Dec: "staff cant choose name they find their name ... for roles that login with their ID they can see their requests history too").

   Two proofs of who is asking, and only two:
     - a field officer's TEAM code on a handset HOPE Calls registered by staff ID (the device; since Part 210);
     - a PERSONAL access code that is linked to an HR record (access_codes.staff_id, db/RUN-ME-114: typed by the person themself at HOPE Calls' sign-in or on the Dashboard card, or
       set by the owner's own block for a GMO's code). A name is never matched to the registry by its spelling: that would be a guess.
   Whoever is proved gets: a locked name (no picker), their own details on top (staff ID, role, zone, bank, and the account as its last four digits, or a plain warning when
   the registry holds none), and their OWN past requests, newest first. Everyone else keeps the picker exactly as before and is told, on the screen, why and how to be recognised.

   Held here: both proofs and every way they fail (no link, an inactive record, a record that is not on this role's roster, a column that is not there, an admin or customer
   service or a view-only code, which are never resolved); that the full account number never leaves the server; that the request itself is filed for the proved person whatever
   the form sent, and for the picked person when nothing is proved; and what each case costs the database. The page's own code is RUN at the end. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');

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

test('A PERSONAL CODE THAT IS NOT LINKED KEEPS THE PICKER, AND THE SCREEN SAYS WHY', async () => {
  const db = fakeDb(book());
  const MU = mgr('MU', 'DEMO MANAGER TWO');
  const page = await portalApi(db, MU, 'advRequestPage', {}, NOW);
  assert.equal(page.mine, false); assert.equal(page.mineBy, null); assert.equal(page.mineWhy, 'unlinked');
  assert.equal(page.mineData, null); assert.equal(page.myHistory, null);
  assert.deepEqual(page.staff.map(s => s.name), ['DEMO MANAGER ONE', 'DEMO MANAGER TWO'], 'the roster of the role in the zone, as it has always been (the inactive and the other roles are not on it)');
  const picked = await portalApi(db, MU, 'advRequestPage', { staffId: M2 }, NOW);
  assert.equal(picked.chosen.id, M2); assert.equal(picked.mine, false, 'a picked name is the old flow, untouched');
  // ...and a request files for the picked person, as before
  const made = await portalApi(db, MU, 'advRequest', { staffId: M2, amount: 100000, appDate: '2026-12-21' }, NOW);
  assert.equal(storedOf(db, made.id).staff_id, M2);
});

test('EVERY WAY A LINK CAN FAIL FALLS BACK TO THE PICKER, SAYING WHICH', async () => {
  const db = fakeDb(book());
  const inactive = await portalApi(db, mgr('MI', 'DEMO MANAGER GONE'), 'advRequestPage', {}, NOW);
  assert.equal(inactive.mine, false); assert.equal(inactive.mineWhy, 'unusable', 'the linked record is Inactive');
  const nobody = await portalApi(db, mgr('MN', 'DEMO MANAGER NONE'), 'advRequestPage', {}, NOW);
  assert.equal(nobody.mine, false); assert.equal(nobody.mineWhy, 'unusable', 'the linked staff ID is in no record');
  const elseRole = await portalApi(db, mgr('MX', 'DEMO MANAGER ELSE'), 'advRequestPage', {}, NOW);
  assert.equal(elseRole.mine, false); assert.equal(elseRole.mineWhy, 'roster', 'the linked record is a Field Officer on a manager\'s code: not on this role\'s roster, so never an identity here');
  assert.equal(elseRole.staff.some(s => s.id === X1), false);
  const far = await portalApi(db, mgr('MZ', 'DEMO MANAGER FAR'), 'advRequestPage', {}, NOW);
  assert.equal(far.mine, false); assert.equal(far.mineWhy, 'roster', 'the linked record is in another zone');
  for (const p of [inactive, nobody, elseRole, far]) { assert.equal(p.mineData, null); assert.equal(p.myHistory, null); assert.ok(p.on === true && Array.isArray(p.staff), 'the screen works as it always did'); }
});

test('A COLUMN THAT IS NOT THERE (RUN-ME-114 not run) IS NOT AN ERROR AND NOT A HINT: the picker, exactly as before', async () => {
  const db = fakeDb(book(), { missingColumns: { access_codes: ['staff_id'] } });
  const page = await portalApi(db, GD, 'advRequestPage', {}, NOW);
  assert.equal(page.on, true); assert.equal(page.mine, false); assert.equal(page.mineWhy, null, 'not known: nothing is said about it');
  assert.deepEqual(page.staff.map(s => s.name), ['DEMO GMO ONE', 'DEMO GMO TWO']);
  // and a read of the registry that fails for any other reason is also "not known", never a failed screen
  const db2 = fakeDb(book());
  const from = db2.from.bind(db2);
  db2.from = t => { const q = from(t); if (t === 'access_codes') { const sel = q.select.bind(q); q.select = (cols, ...r) => { if (cols === 'staff_id') throw new Error('connection reset'); return sel(cols, ...r); }; } return q; };
  const page2 = await portalApi(db2, GD, 'advRequestPage', {}, NOW);
  assert.equal(page2.on, true); assert.equal(page2.mine, false); assert.equal(page2.mineWhy, null);
});

test('AN ADMIN, CUSTOMER SERVICE AND A VIEW-ONLY CODE ARE NEVER RESOLVED, LINKED OR NOT, AND PAY NOTHING FOR IT', async () => {
  for (const [who, user] of [['an admin', ADMIN], ['customer service', CS], ['a view-only code', VIEW]]) {
    const db = fakeDb(book());
    const log = spy(db);
    const page = await portalApi(db, user, 'advRequestPage', {}, NOW);
    assert.equal(page.mine, false, who + ' is never resolved'); assert.equal(page.mineBy, null); assert.equal(page.mineWhy, null, who + ' is told nothing about links');
    assert.equal(linkReads(log), 0, who + ' makes no read of the link');
  }
  // an admin still files for whom they pick (they are offered every name)
  const db = fakeDb(book());
  const made = await portalApi(db, ADMIN, 'advRequest', { staffId: G2, amount: 50000, appDate: '2026-12-21' }, NOW);
  assert.equal(storedOf(db, made.id).staff_id, G2, 'the admin\'s own link to some record does not decide who they file for');
});

test('THE REQUEST ITSELF IS FILED FOR THE PROVED PERSON, WHATEVER THE FORM SENT; NOTHING PROVED, THE PICKED PERSON', async () => {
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
  // a link that is not on this role's roster is NEVER forced onto the request: the picker's rules apply, exactly as the page showed
  const db2 = fakeDb(book());
  const picked = await portalApi(db2, mgr('MX', 'DEMO MANAGER ELSE'), 'advRequest', { staffId: M2, amount: 100000, appDate: '2026-12-21' }, NOW);
  assert.equal(storedOf(db2, picked.id).staff_id, M2, 'the roster miss decides nothing; the person asks for the name they picked, as before');
  // an unlinked code and an Inactive link: the picked person
  const db3 = fakeDb(book());
  const m3 = await portalApi(db3, mgr('MI', 'DEMO MANAGER GONE'), 'advRequest', { staffId: M2, amount: 100000 }, NOW);
  assert.equal(storedOf(db3, m3.id).staff_id, M2);
});

test('THE DEVICE PROOF GIVES THE SAME DATA ON TOP, AND SAYS WHICH PROOF IT WAS; A TEAM CODE WITH NO DEVICE IS TOLD HOW TO BE RECOGNISED', async () => {
  const db = fakeDb(book());
  const page = await portalApi(db, FO, 'advRequestPage', { staffId: M2, dev: 'dev1' }, NOW);
  assert.equal(page.mine, true); assert.equal(page.mineBy, 'device'); assert.equal(page.mineWhy, null);
  assert.deepEqual(page.chosen, { id: F1, name: 'DEMO OFFICER ONE', role: 'Field Officer - KONGOWE', zone: DAR }, 'no bank and no account in the chosen person, ever');
  assert.deepEqual(page.mineData, { bank: 'CRDB', accountLast4: '7788', hasAccount: true });
  assert.deepEqual(page.myHistory.map(r => r.id), ['f-old']);
  assert.equal(JSON.stringify(page).includes(ACCT_F1), false);
  const none = await portalApi(db, FO, 'advRequestPage', { staffId: F1 }, NOW);
  assert.equal(none.mine, false); assert.equal(none.mineBy, null); assert.equal(none.mineWhy, 'device', 'a team code that nothing proves is told it is the device that is missing');
  assert.equal(none.chosen.id, F1, 'and the picker still works');
  const unknown = await portalApi(db, FO, 'advRequestPage', { dev: 'dev-nobody' }, NOW);
  assert.equal(unknown.mine, false); assert.equal(unknown.mineWhy, 'device');
  const offRoster = await portalApi(db, FO, 'advRequestPage', { dev: 'dev2' }, NOW);
  assert.equal(offRoster.mine, false); assert.equal(offRoster.mineBy, null);
  assert.equal(offRoster.mineWhy, 'roster', 'a handset whose person is not on this role\'s roster is said to be off the roster, not said to be missing');
  assert.equal(JSON.stringify(offRoster).includes(ACCT_F1), false);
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
const cut = (src, a, b, what) => { const i = src.indexOf(a), j = src.indexOf(b, i + 1); assert.ok(i >= 0 && j > i, what + ' is found'); return src.slice(i, j); };
const VIEW_FN = cut(ADV, 'function advProfile_(', 'function advSubmit(){', 'the request view and the two helpers it draws with');
const PAGE_FNS = cut(APP, 'function esc(s){', '/* THE AMOUNT, NOT A NOTE.', 'esc and money');

/** The request view over a stand-in page: the screen it draws (HEAD), its table (rows and columns) and what it asked the server. */
async function drawn(answer, { dev = 'dev1' } = {}) {
  const asked = [];
  const S = { args: {}, filters: {} };
  const env = { S, srv: (fn, args) => { asked.push([fn, JSON.parse(JSON.stringify(args))]); return Promise.resolve(answer); }, hcDevice_: () => dev,
    today: () => '2026-12-21', eatDt_: v => String(v), col: (key, label, kind) => ({ key, label, kind }), advApprCls_: () => '' };
  const run = new Function(...Object.keys(env), 'var HEAD = "", ONROW = null;\n' + PAGE_FNS + '\nvar VIEWS = {};\n' + VIEW_FN + '\nreturn VIEWS.advreq().then(function(){ return { HEAD: HEAD, ONROW: ONROW, S: S }; });');
  const out = await run(...Object.values(env));
  return { ...out, asked };
}
const pageAnswer = (over = {}) => ({ on: true, zones: [DAR], staff: [], role: 'MANAGER', chosen: null, amounts: [50000, 100000], month: '2026-12', monthTaken: null, monthClosed: null,
  route: { kind: 'role', label: 'GMO · zone ' + DAR }, routingOn: true, history: [], canHistory: false, myHistory: null, mine: false, mineBy: null, mineWhy: null, mineData: null, teamCode: false, ...over });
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
  const env = { S, srv: () => new Promise(r => waiting.push(r)), hcDevice_: () => 'dev1', today: () => '2026-12-21', eatDt_: v => String(v), col: (key, label, kind) => ({ key, label, kind }), advApprCls_: () => '' };
  const screen = new Function(...Object.keys(env), 'var HEAD = "", ONROW = null;\n' + PAGE_FNS + '\nvar VIEWS = {};\n' + VIEW_FN + '\nreturn { view: VIEWS.advreq, head: function(){ return HEAD; } };')(...Object.values(env));
  const first = screen.view(); S.rid = 2; const second = screen.view();
  waiting[1](pageAnswer({ role: 'GMO' })); await second;
  const drawnNow = screen.head();
  waiting[0](pageAnswer({ role: 'MANAGER' })); await first;
  assert.equal(screen.head(), drawnNow, 'the screen is the newer one');
  assert.equal(S.advReq.role, 'GMO', 'and so is what Submit would send');
});

test('THE PAGE, RUN: everyone else keeps the picker and is told why, in words that say what to do', async () => {
  const unlinked = await drawn(pageAnswer({ mineWhy: 'unlinked', staff: [{ id: M1, name: 'DEMO MANAGER ONE', role: 'Manager', zone: DAR }] }));
  assert.ok(/<select[^>]*data-arg="staffId"/.test(unlinked.HEAD), 'the picker, as before');
  assert.ok(/Staff ID yangu/.test(unlinked.HEAD) && /My Staff ID/.test(unlinked.HEAD) && /Dashboard/.test(unlinked.HEAD), 'the unlinked are told where to type their staff ID');
  const unusable = await drawn(pageAnswer({ mineWhy: 'unusable' }));
  assert.ok(/HR/.test(unusable.HEAD) && /Inactive|haitumiki|si active|not usable|haiwezi/i.test(unusable.HEAD), 'a record that cannot be used is said');
  const roster = await drawn(pageAnswer({ mineWhy: 'roster' }));
  assert.ok(/wadhifa/.test(roster.HEAD) && /role/.test(roster.HEAD), 'a role that does not match is said');
  const device = await drawn(pageAnswer({ mineWhy: 'device', teamCode: true }), { dev: '' });
  assert.ok(/HOPE Calls/.test(device.HEAD) && /Staff ID/.test(device.HEAD), 'a team code with no device is told to open the system from HOPE Calls, signed in with the staff ID');
  const picked = await drawn(pageAnswer({ mineWhy: 'unlinked', chosen: { id: M1, name: 'DEMO MANAGER ONE', role: 'Manager - KONGOWE', zone: DAR }, staff: [{ id: M1, name: 'DEMO MANAGER ONE', role: 'Manager - KONGOWE', zone: DAR }] }));
  assert.equal((picked.HEAD.match(/class="facts"/g) || []).length, 1, 'a picked person\'s facts are drawn once, as before');
  const none = await drawn(pageAnswer({ mineWhy: null }));
  assert.equal(/Staff ID yangu|HOPE Calls ukiwa|kutambuliwa kiotomatiki/.test(none.HEAD), false, 'an admin, customer service or a view-only code (or a database with no link column) is told nothing');
  // an approver who is not proved keeps the zone's history, as before
  const appr = await drawn(pageAnswer({ canHistory: true, history: [{ submitted_at: '2026-12-01T08:00:00Z', staff_name: 'DEMO MANAGER ONE', zone: DAR, app_date: '2026-12-01', amount: 50000, approval: 'Pending' }] }));
  assert.equal(appr.S.rows.length, 1); assert.ok(appr.S.cols.some(c => c.key === 'staff_name'));
});
