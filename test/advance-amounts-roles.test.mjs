/* THE SALARY-ADVANCE AMOUNTS ARE SET FOR EACH ROLE (handbook Part 206). The owner, 9 Dec 2026:
     "Viwango vya advance / Advance amounts / Should be per role so I choose role then set update"

   On the Advance report's card a role is chosen, its amounts are set and Update is pressed: from that save the role has a list of its own, and the request
   screen offers it to that role's staff. A role with no list of its own uses the general list (the ADVANCE_AMOUNTS setting of Part 204, else the standard
   list), so nothing changes for a role until a list is saved for it. Held here:
     - ONE rule for a role's list (api/_lib/adv-amounts.js), tolerant of a setting somebody edited by hand;
     - WHICH ROLES the card offers: the roles of Roles & access (the roles table, a role only a code carries, ADMIN and FIELD OFFICER; never a lost phone's mark);
     - the save names a role and writes that role alone; an unknown role, a bad list and anybody but Finance or an admin are refused and nothing is written;
       a role's own list can be taken off again;
     - WHICH ROLE A REQUEST GOES BY: the sign-in's role; for an admin (who is offered every name) the picked staff's own role, when it is ONE role, else the
       general list; the request screen and the request check read the same lists, the check from the database as it is that second;
     - the reads are counted;
     - the helper's ready answers quote the asker's own role's amounts;
     - the card's own code is RUN: the role box, the draft, the change of role, the save, the way back to the general list, a reader's view. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const A = await import('../api/_lib/adv-amounts.js');
const { portalApi: portalApi0, PORTAL_FUNCTIONS, settingsFresh_, settingFresh_, readSettings } = await import('../api/_lib/portal-core.js');
const { AUDITED, subjectOf } = await import('../api/_lib/audit.js');
const { claudianHandle, portalSubject, loadCfg, varsFor } = await import('../api/_lib/claudian.js');
const { FAQ } = await import('../api/_lib/claudian-faq.js');

const rd = p => fs.readFileSync(fileURLToPath(new URL('../' + p, import.meta.url)), 'utf8');
const NOW = Date.parse('2026-12-09T09:00:00Z');            // a Wednesday in December: this month is December
const DAR = 'DAR EAST';
const STANDARD = [50000, 100000, 150000, 200000];
const BY_ROLE = 'ADVANCE_AMOUNTS_BY_ROLE', GENERAL = 'ADVANCE_AMOUNTS';
const ASHA = 'AAA/001/2026', BARAKA = 'BBB/005/2026', MUSA = 'MMM/002/2026', PILI = 'PPP/003/2026', CALL1 = 'CCC/004/2026';

const book0 = (settings = []) => ({
  settings,
  teams: [{ team: 'KONGOWE', zone: DAR, team_code: 'KON 123' }],
  roles: [{ role: 'FIELD OFFICER', tabs: ['advreq'] }, { role: 'MANAGER', tabs: ['advreq'] }, { role: 'GMO', tabs: ['advreq', 'advappr', 'advrep'] },
    { role: 'PMO COLLECTION', tabs: ['advreq'] }, { role: 'PMO RECOVERY', tabs: ['advreq'] }, { role: 'CUSTOMER SERVICE', tabs: ['advreq'] },
    { role: 'MANAGEMENT', tabs: ['advrep', 'advfinal'] }],
  access_codes: [
    { code: 'MG1', name: 'MUSA MANAGER', role: 'MANAGER', teams: ['KONGOWE'], tabs: [] },
    { code: 'CR1', name: 'CREDIT ONE', role: 'Credit Analyst', teams: ['KONGOWE'], tabs: ['advreq'] },     // a role only a code carries
    { code: 'LOST1', name: 'SOMEBODY (SIMU IMEPOTEA)', role: 'SIMU IMEPOTEA', teams: ['~'], tabs: [] },   // a lost phone's mark is not a role
  ],
  staff_registry: [
    { id: ASHA, name: 'ASHA ALI', role: 'Field Officer - KONGOWE', zone: DAR, status: 'Active', bank: 'CRDB', account: '0150123456789' },
    { id: BARAKA, name: 'BARAKA BAKARI', role: 'Field Officer - KONGOWE', zone: DAR, status: 'Active' },
    { id: MUSA, name: 'MUSA MANAGER', role: 'Manager - KONGOWE', zone: DAR, status: 'Active' },
    { id: PILI, name: 'PILI PMO', role: 'PMO', zone: DAR, status: 'Active' },                             // "PMO" fits two PMO roles: it is not ONE role
    { id: CALL1, name: 'CALL ONE', role: 'CALL AGENT', zone: 'HQ - CUSTOMER SERVICE', status: 'Active' },
  ],
  call_agents: [{ user_id: 'u1', names: 'CALL ONE; CALL TWO' }],
  advance_requests: [], leave_requests: [], audit_log: [],
});
/* EVERY SIGN-IN OF THIS FILE THAT FILES A REQUEST IS ONE THE SERVER RECOGNISES, as real ones are (handbook Part 332: nobody picks their own name on a request screen
   any more). The manager's code carries its Staff ID; the team code is used on the handset HOPE Calls registered to its officer, and every call it makes carries that
   handset's id, as the page sends it (portalApi below). Who is asking is held by test/advance-own-profile.test.mjs: this file is about the amounts. */
const DEV = 'dev-of-the-officer';
const book = (settings = []) => {
  const b = book0(settings);
  b.access_codes.find(c => c.code === 'MG1').staff_id = b.staff_registry[2].id;
  b.call_users = [{ user_id: 'U1', name: 'THE OFFICER', team: 'KONGOWE', role: 'OFFICER', is_leader: false, device_id: DEV, staff_id: b.staff_registry[0].id, active: true }];
  return b;
};
const portalApi = (db, user, fn, args, at) => portalApi0(db, user, fn, user && user.teamCode && args && typeof args === 'object' && !Array.isArray(args) ? { dev: DEV, ...args } : args, at);
const FIN = { code: 'FIN', name: 'THE FINANCE MANAGER', role: 'MANAGEMENT', teams: null, tabs: ['advrep', 'advfinal'] };
const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'advreq', 'advrep', 'advfinal'], allTabs: true };
const VIEW = { code: 'VW', name: 'THE VIEWER', role: 'MANAGEMENT', teams: null, tabs: ['advrep', 'advfinal'], readOnly: true };
const DESK = { code: 'GD', name: 'GMO D', role: 'GMO', teams: ['KONGOWE'], tabs: ['advreq', 'advappr', 'advrep'] };   // a desk's report: not Finance, not an admin
const FO = { code: 'KON 123', name: 'KONGOWE · F.O', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['advreq'], teamCode: true };
const MGR = { code: 'MG1', name: 'MUSA MANAGER', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advreq'] };
const CS = { code: 'CS1', name: 'CUSTOMER SERVICE', role: 'Customer Service', teams: null, tabs: ['advreq'] };
const PHONE = { code: 'PH', name: 'PHONE PERSON', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: [] };
const setting = (db, key) => { const r = db._dump('settings').find(x => x.key === key); return r ? r.value : undefined; };
const tick = () => new Promise(r => setImmediate(r));
/** How many times each table is asked for, from this moment on. */
const counting = db => { const n = {}; const from = db.from.bind(db); db.from = t => { n[t] = (n[t] || 0) + 1; return from(t); }; return n; };

test('ONE RULE FOR A ROLE\'S LIST: the second setting is a JSON object of role to amounts, read as tolerantly as the first; a role with none uses the general list', () => {
  assert.equal(A.ADV_AMOUNTS_ROLES_KEY, BY_ROLE);
  assert.deepEqual(A.advAmountsRolesOf('{"MANAGER":[300000,100000],"FIELD OFFICER":"50,000; 30000"}'), { MANAGER: [100000, 300000], 'FIELD OFFICER': [30000, 50000] },
    'numbers or text, sorted, comma thousands read');
  assert.deepEqual(A.advAmountsRolesOf('{" manager ":[100000],"MANAGER":[999999]}'), { MANAGER: [100000] }, 'a role is compared trimmed and upper-cased, and named twice it is read once');
  assert.deepEqual(A.advAmountsRolesOf('{"GMO":[],"OPM":"soon","HR":[999],"CREDIT":[200000,10000001]}'), { CREDIT: [200000] }, 'an entry with no amount within the limits is no list');
  // (an ARRAY of real amounts is among them: its positions 0 and 1 are not roles)
  for (const junk of ['', '   ', null, undefined, 'not json', '[1,2]', '[50000,60000]', '[[50000],[60000]]', '"text"', '12', 'null', '{"":[50000]}']) {
    assert.deepEqual(A.advAmountsRolesOf(junk), {}, JSON.stringify(junk) + ' reads as no role having its own list');
  }
  // a role's list, and the general list for a role with none
  const roles = '{"MANAGER":[100000,300000]}';
  assert.deepEqual(A.advAmountsForRole('60000, 90000', roles, 'Manager '), { list: [100000, 300000], own: true, role: 'MANAGER' });
  assert.deepEqual(A.advAmountsForRole('60000, 90000', roles, 'GMO'), { list: [60000, 90000], own: false, role: 'GMO' }, 'no list of its own: the general list');
  assert.deepEqual(A.advAmountsForRole('', roles, 'GMO'), { list: STANDARD, own: false, role: 'GMO' }, 'and the standard list when no general list is saved');
  assert.deepEqual(A.advAmountsForRole('60000', roles, ''), { list: [60000], own: false, role: null }, 'no role: the general list');
  assert.deepEqual(A.advAmountsForRole('60000', roles, null), { list: [60000], own: false, role: null });
  assert.deepEqual(A.advAmountsForRole('60000', 'broken', 'MANAGER'), { list: [60000], own: false, role: 'MANAGER' }, 'a setting that cannot be read gives nobody a list');
  // names every object has are not roles with lists
  for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    assert.equal(A.advAmountsForRole('60000', roles, name).own, false, name + ' has no list');
  }
  // written A to Z, as numbers
  assert.equal(A.advAmountsRolesText({ MANAGER: [100000, 300000], 'FIELD OFFICER': [30000] }), '{"FIELD OFFICER":[30000],"MANAGER":[100000,300000]}');
  assert.deepEqual(A.advAmountsRolesOf(A.advAmountsRolesText({ MANAGER: [100000, 300000] })), { MANAGER: [100000, 300000] }, 'what is written reads back the same');
});

test('THE ROLES THE CARD OFFERS: the roles of Roles & access, A to Z, each with the list it has now; at first every role uses the general list', async () => {
  const rep = await portalApi(fakeDb(book()), FIN, 'advReport', {}, NOW);
  const names = rep.amountsRoles.map(r => r.role);
  assert.deepEqual(names, ['ADMIN', 'CREDIT ANALYST', 'CUSTOMER SERVICE', 'FIELD OFFICER', 'GMO', 'MANAGEMENT', 'MANAGER', 'PMO COLLECTION', 'PMO RECOVERY'],
    'the roles table, a role only a code carries (CREDIT ANALYST), ADMIN and FIELD OFFICER; never the lost phone\'s mark');
  assert.ok(rep.amountsRoles.every(r => r.own === false && JSON.stringify(r.amounts) === JSON.stringify(STANDARD)), 'no role has its own list yet: each is offered the general list');
  assert.deepEqual(rep.amounts, STANDARD, 'the general list is still `amounts`');
  // FIELD OFFICER and ADMIN are roles even on a book where no row and no code names them
  const bare = book(); bare.roles = []; bare.access_codes = [];
  assert.deepEqual((await portalApi(fakeDb(bare), FIN, 'advReport', {}, NOW)).amountsRoles.map(r => r.role), ['ADMIN', 'FIELD OFFICER']);
  // with lists saved: the role's own list, and `own`
  const saved = fakeDb(book([{ key: GENERAL, value: '60000, 90000' }, { key: BY_ROLE, value: '{"MANAGER":[100000,300000],"GONE ROLE":[70000]}' }]));
  const s = await portalApi(saved, FIN, 'advReport', {}, NOW);
  const by = Object.fromEntries(s.amountsRoles.map(r => [r.role, r]));
  assert.deepEqual(by.MANAGER, { role: 'MANAGER', amounts: [100000, 300000], own: true });
  assert.deepEqual(by.GMO, { role: 'GMO', amounts: [60000, 90000], own: false }, 'a role with no list of its own shows the general list');
  assert.equal('GONE ROLE' in by, false, 'a list left behind by a role that is no longer on Roles & access is not offered');
  assert.deepEqual(s.amounts, [60000, 90000]);
  // an admin and a view-only code get the same lists; only who may change them differs
  assert.deepEqual((await portalApi(saved, ADMIN, 'advReport', {}, NOW)).amountsRoles, s.amountsRoles);
  const v = await portalApi(saved, VIEW, 'advReport', {}, NOW);
  assert.equal(v.canAmounts, false);
  assert.deepEqual(v.amountsRoles, s.amountsRoles);
  // a desk's report (not Finance, not an admin) reads the lists too, and cannot change them
  const d = await portalApi(saved, DESK, 'advReport', {}, NOW);
  assert.equal(d.canAmounts, false);
  assert.deepEqual(d.amountsRoles, s.amountsRoles, 'the desk names the roles from its routing table: the same roles, the same lists');
  // the lean answer the helper reads carries no list
  const lean = await portalApi(saved, FIN, 'advReport', { lean: true }, NOW);
  assert.equal('amountsRoles' in lean, false);
  assert.equal('amounts' in lean, false);
});

test('SAVING A ROLE\'S LIST: the role is named, that role alone is written, the general list is not touched, and the record names the role', async () => {
  const db = fakeDb(book([{ key: GENERAL, value: '60000, 90000' }]));
  const out = await portalApi(db, FIN, 'advAmountsSave', { role: 'manager ', amounts: ['300000', '100,000'] }, NOW);
  assert.deepEqual(out, { role: 'MANAGER', amounts: [100000, 300000], own: true, saved: true });
  assert.equal(setting(db, BY_ROLE), '{"MANAGER":[100000,300000]}', 'written as numbers under the role\'s name, upper-cased');
  assert.equal(setting(db, GENERAL), '60000, 90000', 'the general list is what it was');
  await tick();
  const rec = db._dump('audit_log').find(a => a.action === 'advAmountsSave');
  // the record keeps the role as it was SENT (here with its trailing blank) and the list as it reads
  assert.ok(rec && rec.ok === true && /role=manager\s+amounts=100000,300000/.test(rec.subject || ''), 'the record names the role and the list: ' + JSON.stringify(rec && rec.subject));
  // a second role is added beside the first; saving the first again replaces only it
  await portalApi(db, ADMIN, 'advAmountsSave', { role: 'FIELD OFFICER', amounts: ['30000', '60000'] }, NOW);
  assert.equal(setting(db, BY_ROLE), '{"FIELD OFFICER":[30000,60000],"MANAGER":[100000,300000]}');
  await portalApi(db, FIN, 'advAmountsSave', { role: 'MANAGER', amounts: ['500000'] }, NOW);
  assert.equal(setting(db, BY_ROLE), '{"FIELD OFFICER":[30000,60000],"MANAGER":[500000]}');
  // a role only a code carries can be given a list, by the name Roles & access shows
  await portalApi(db, FIN, 'advAmountsSave', { role: 'Credit Analyst', amounts: ['80000'] }, NOW);
  assert.deepEqual(A.advAmountsRolesOf(setting(db, BY_ROLE))['CREDIT ANALYST'], [80000]);
  // the report shows it at once
  const rep = await portalApi(db, FIN, 'advReport', {}, NOW);
  const by = Object.fromEntries(rep.amountsRoles.map(r => [r.role, r]));
  assert.deepEqual([by.MANAGER.amounts, by.MANAGER.own, by['FIELD OFFICER'].amounts, by.GMO.own], [[500000], true, [30000, 60000], false]);
  // no role named: the general list, as before, and the roles' lists are not touched
  const g = await portalApi(db, FIN, 'advAmountsSave', { amounts: ['70000'] }, NOW);
  assert.deepEqual(g, { role: null, amounts: [70000], own: false, saved: true });
  assert.equal(setting(db, GENERAL), '70000');
  assert.equal(setting(db, BY_ROLE), '{"CREDIT ANALYST":[80000],"FIELD OFFICER":[30000,60000],"MANAGER":[500000]}');
});

test('A REFUSED SAVE WRITES NOTHING: a role that is not on Roles & access, the mark of a lost phone, a bad list, and everybody but Finance or an admin', async () => {
  const db = fakeDb(book([{ key: BY_ROLE, value: '{"MANAGER":[100000]}' }]));
  const before = JSON.stringify(db._dump('settings'));
  await assert.rejects(() => portalApi(db, FIN, 'advAmountsSave', { role: 'DIRECTOR', amounts: ['50000'] }, NOW),
    e => e.status === 400 && /haupo kwenye Nafasi na ruhusa/.test(e.message) && /is not on Roles & access/.test(e.message), 'an unknown role is refused in both languages');
  await assert.rejects(() => portalApi(db, FIN, 'advAmountsSave', { role: 'SIMU IMEPOTEA', amounts: ['50000'] }, NOW), e => e.status === 400, 'a lost phone\'s mark is not a role');
  await assert.rejects(() => portalApi(db, FIN, 'advAmountsSave', { role: 'MANAGER', amounts: [] }, NOW), e => e.status === 400 && /angalau/.test(e.message));
  await assert.rejects(() => portalApi(db, FIN, 'advAmountsSave', { role: 'MANAGER', amounts: ['999'] }, NOW), e => e.status === 400);
  await assert.rejects(() => portalApi(db, FIN, 'advAmountsSave', { role: 'MANAGER', amounts: ['50000', '50000'] }, NOW), e => e.status === 400 && /kimejirudia/.test(e.message));
  await assert.rejects(() => portalApi(db, FIN, 'advAmountsSave', { role: 'MANAGER' }, NOW), e => e.status === 400);
  for (const who of [DESK, MGR, FO, PHONE]) {
    await assert.rejects(() => portalApi(db, who, 'advAmountsSave', { role: 'MANAGER', amounts: ['250000'] }, NOW), e => e.status === 403, who.name + ' is refused');
    await assert.rejects(() => portalApi(db, who, 'advAmountsRoleClear', { role: 'MANAGER' }, NOW), e => e.status === 403, who.name + ' may not take a list off either');
  }
  await assert.rejects(() => portalApi(db, VIEW, 'advAmountsSave', { role: 'MANAGER', amounts: ['250000'] }, NOW), e => e.status === 403 && /view-only/.test(e.message));
  await assert.rejects(() => portalApi(db, VIEW, 'advAmountsRoleClear', { role: 'MANAGER' }, NOW), e => e.status === 403 && /view-only/.test(e.message));
  assert.equal(JSON.stringify(db._dump('settings')), before, 'nothing was written by any of them');
  // a long role name typed into a request is not echoed whole
  await assert.rejects(() => portalApi(db, FIN, 'advAmountsSave', { role: 'X'.repeat(500), amounts: ['50000'] }, NOW), e => e.status === 400 && e.message.length < 300);
});

test('A ROLE GOES BACK TO THE GENERAL LIST: its own list is taken off, the others stay, and a role with none is said so', async () => {
  const db = fakeDb(book([{ key: GENERAL, value: '60000, 90000' }, { key: BY_ROLE, value: '{"FIELD OFFICER":[30000],"MANAGER":[100000,300000]}' }]));
  const out = await portalApi(db, FIN, 'advAmountsRoleClear', { role: 'manager' }, NOW);
  assert.deepEqual(out, { role: 'MANAGER', cleared: true, own: false, amounts: [60000, 90000] }, 'the answer says which list the role uses now');
  assert.equal(setting(db, BY_ROLE), '{"FIELD OFFICER":[30000]}', 'the other role keeps its list');
  assert.equal(setting(db, GENERAL), '60000, 90000', 'the general list is not touched');
  await tick();
  const rec = db._dump('audit_log').find(a => a.action === 'advAmountsRoleClear');
  assert.ok(rec && rec.ok === true && /role=manager/i.test(rec.subject || ''), 'the record names the role: ' + JSON.stringify(rec && rec.subject));
  const rep = await portalApi(db, FIN, 'advReport', {}, NOW);
  assert.deepEqual(rep.amountsRoles.find(r => r.role === 'MANAGER'), { role: 'MANAGER', amounts: [60000, 90000], own: false });
  // nothing to take off
  await assert.rejects(() => portalApi(db, FIN, 'advAmountsRoleClear', { role: 'MANAGER' }, NOW), e => e.status === 400 && /hauna orodha yake/.test(e.message) && /no list of its own/.test(e.message));
  await assert.rejects(() => portalApi(db, FIN, 'advAmountsRoleClear', {}, NOW), e => e.status === 400 && /Chagua wadhifa/.test(e.message));
  assert.equal(setting(db, BY_ROLE), '{"FIELD OFFICER":[30000]}');
  // a list left behind by a role that is gone can still be taken off by name
  const left = fakeDb(book([{ key: BY_ROLE, value: '{"GONE ROLE":[70000]}' }]));
  await portalApi(left, FIN, 'advAmountsRoleClear', { role: 'GONE ROLE' }, NOW);
  assert.equal(setting(left, BY_ROLE), '{}');
});

test('ANOTHER SERVER SAVED MEANWHILE: a save and a clear read the roles\' lists from the database before they write them back, never from this server\'s memo', async () => {
  const db = fakeDb(book([{ key: GENERAL, value: '60000, 90000' }, { key: BY_ROLE, value: '{"GMO":[70000]}' }]));
  const row = key => db._dump('settings').find(r => r.key === key);
  await portalApi(db, FO, 'advRequestPage', {}, NOW);                       // warms this server's memo: GMO alone has a list
  // another server gives MANAGER a list: the database has it, this server's memo does not
  row(BY_ROLE).value = '{"GMO":[70000],"MANAGER":[100000]}';
  await portalApi(db, FIN, 'advAmountsSave', { role: 'FIELD OFFICER', amounts: ['30000'] }, NOW);
  assert.equal(setting(db, BY_ROLE), '{"FIELD OFFICER":[30000],"GMO":[70000],"MANAGER":[100000]}', 'the list the other server saved is still there after this server\'s save');
  // the same for taking a list off: the memo is warm again, and another server has saved twice since
  await portalApi(db, FO, 'advRequestPage', {}, NOW);
  row(BY_ROLE).value = '{"FIELD OFFICER":[30000],"GMO":[70000],"MANAGER":[100000],"PMO RECOVERY":[40000]}';
  row(GENERAL).value = '80000';
  const out = await portalApi(db, FIN, 'advAmountsRoleClear', { role: 'GMO' }, NOW);
  assert.equal(setting(db, BY_ROLE), '{"FIELD OFFICER":[30000],"MANAGER":[100000],"PMO RECOVERY":[40000]}', 'the clear took GMO off and nothing else');
  assert.deepEqual(out.amounts, [80000], 'and the general list it answers is the database\'s, not the memo\'s');
  // a role whose list another server took off meanwhile has nothing to take off: said so, nothing written
  await portalApi(db, FO, 'advRequestPage', {}, NOW);
  row(BY_ROLE).value = '{"FIELD OFFICER":[30000]}';
  await assert.rejects(() => portalApi(db, FIN, 'advAmountsRoleClear', { role: 'MANAGER' }, NOW), e => e.status === 400 && /no list of its own/.test(e.message));
  assert.equal(setting(db, BY_ROLE), '{"FIELD OFFICER":[30000]}');
});

test('THE REQUEST SCREEN OFFERS THE ROLE\'S LIST: the sign-in\'s role decides; for an admin the picked staff\'s own role, when it is ONE role', async () => {
  const db = fakeDb(book([{ key: GENERAL, value: '60000, 90000' }]));
  const page = (who, args = {}) => portalApi(db, who, 'advRequestPage', args, NOW);
  // before any role has a list: everybody is offered the general list
  for (const who of [FO, MGR, CS]) {
    const p = await page(who);
    assert.deepEqual([p.amounts, p.amountsOwn], [[60000, 90000], false], who.name + ' is offered the general list');
  }
  await portalApi(db, FIN, 'advAmountsSave', { role: 'FIELD OFFICER', amounts: ['30000', '45000'] }, NOW);
  await portalApi(db, FIN, 'advAmountsSave', { role: 'CUSTOMER SERVICE', amounts: ['20000'] }, NOW);
  const fo = await page(FO, { staffId: ASHA });
  assert.deepEqual([fo.amounts, fo.amountsRole, fo.amountsOwn], [[30000, 45000], 'FIELD OFFICER', true], 'a team code is FIELD OFFICER: that role\'s list');
  assert.deepEqual((await page(FO)).amounts, [30000, 45000], 'the same before a name is picked: the sign-in\'s role decides');
  const mg = await page(MGR, { staffId: MUSA });
  assert.deepEqual([mg.amounts, mg.amountsRole, mg.amountsOwn], [[60000, 90000], 'MANAGER', false], 'a role with no list of its own: the general list');
  const cs = await page(CS, { staffName: 'CALL ONE' });
  assert.deepEqual([cs.amounts, cs.amountsRole, cs.amountsOwn], [[20000], 'CUSTOMER SERVICE', true], 'the shared customer-service code is its own role, whatever HR typed on the registry row');
  // an admin is offered every name: the picked staff's own role decides
  const none = await page(ADMIN);
  assert.deepEqual([none.amounts, none.amountsRole, none.amountsOwn], [[60000, 90000], null, false], 'no name picked yet: the general list');
  const a1 = await page(ADMIN, { staffId: ASHA });
  assert.deepEqual([a1.amounts, a1.amountsRole, a1.amountsOwn], [[30000, 45000], 'FIELD OFFICER', true], '"Field Officer - KONGOWE" is FIELD OFFICER');
  const a2 = await page(ADMIN, { staffId: MUSA });
  assert.deepEqual([a2.amounts, a2.amountsRole, a2.amountsOwn], [[60000, 90000], 'MANAGER', false], 'a manager\'s role has no list: the general list');
  const a3 = await page(ADMIN, { staffId: PILI });
  assert.deepEqual([a3.amounts, a3.amountsRole, a3.amountsOwn], [[60000, 90000], null, false], '"PMO" fits two PMO roles: it is not one role, so the general list (never a guess)');
  const a4 = await page(ADMIN, { staffId: CALL1 });
  assert.deepEqual([a4.amounts, a4.amountsRole], [[20000], 'CUSTOMER SERVICE'], 'the registry spells customer service staff CALL AGENT: one role');
});

test('THE REQUEST IS CHECKED AGAINST THE ROLE\'S LIST, from the database as it is that second', async () => {
  const db = fakeDb(book([{ key: GENERAL, value: '60000, 90000' }]));
  await portalApi(db, FIN, 'advAmountsSave', { role: 'FIELD OFFICER', amounts: ['30000', '45000'] }, NOW);
  await portalApi(db, FIN, 'advAmountsSave', { role: 'CUSTOMER SERVICE', amounts: ['20000'] }, NOW);
  const ask = (who, args) => portalApi(db, who, 'advRequest', args, NOW);
  // a field officer: an amount of the general list is not theirs to ask for; an amount of their role's list is
  await assert.rejects(() => ask(FO, { staffId: ASHA, amount: 60000 }), e => e.status === 400 && /Chagua kiasi kutoka kwenye orodha: 30000, 45000/.test(e.message), 'refused, with the role\'s list');
  assert.equal((await ask(FO, { staffId: ASHA, amount: 45000 })).amount, 45000);
  // a manager (no list of its own): the general list, and never the field officers' amounts
  await assert.rejects(() => ask(MGR, { staffId: MUSA, amount: 30000 }), e => e.status === 400 && /orodha: 60000, 90000/.test(e.message));
  assert.equal((await ask(MGR, { staffId: MUSA, amount: 90000 })).amount, 90000);
  // an admin files for a field officer: the field officers' list; for a staff whose role is not one role: the general list
  await assert.rejects(() => ask(ADMIN, { staffId: BARAKA, amount: 60000 }), e => e.status === 400 && /orodha: 30000, 45000/.test(e.message), 'an admin\'s request goes by the staff\'s own role');
  assert.equal((await ask(ADMIN, { staffId: BARAKA, amount: 30000 })).amount, 30000);
  await assert.rejects(() => ask(ADMIN, { staffId: PILI, amount: 30000 }), e => e.status === 400 && /orodha: 60000, 90000/.test(e.message), '"PMO" is not one role: the general list');
  assert.equal((await ask(ADMIN, { staffId: PILI, amount: 60000 })).amount, 60000);
  // customer service: the roster name with no registry row, by name
  await assert.rejects(() => ask(CS, { staffName: 'CALL TWO', amount: 60000 }), e => e.status === 400 && /orodha: 20000/.test(e.message));
  assert.equal((await ask(CS, { staffName: 'CALL TWO', amount: 20000 })).amount, 20000);
  // every request that was filed carries its own amount
  assert.deepEqual(db._dump('advance_requests').map(r => Number(r.amount)).sort((a, b) => a - b), [20000, 30000, 45000, 60000, 90000]);

  // ANOTHER SERVER: its memo still holds the old lists when a role's list changes under it
  const other = fakeDb(book([{ key: GENERAL, value: '60000, 90000' }]));
  await portalApi(other, FO, 'advRequestPage', {}, NOW);                                   // warms that server's memo: no role has a list
  other._dump('settings').push({ key: BY_ROLE, value: '{"FIELD OFFICER":[30000]}' });      // the save reached the database, not this memo
  await assert.rejects(() => portalApi(other, FO, 'advRequest', { staffId: ASHA, amount: 60000 }, NOW), e => e.status === 400 && /orodha: 30000/.test(e.message),
    'the request reads the roles\' lists fresh: an amount the role no longer has is refused even from a server with a warm memo');
  assert.equal((await portalApi(other, FO, 'advRequest', { staffId: ASHA, amount: 30000 }, NOW)).amount, 30000);

  // a role's list taken off: its staff are offered the general list again, and the requests it filed keep their amounts
  await portalApi(db, FIN, 'advAmountsRoleClear', { role: 'FIELD OFFICER' }, NOW);
  assert.deepEqual((await portalApi(db, FO, 'advRequestPage', {}, NOW)).amounts, [60000, 90000]);
  assert.ok(db._dump('advance_requests').some(r => Number(r.amount) === 45000), 'the request filed for 45,000 is still for 45,000');
});

test('THE READS ARE COUNTED: no read is added to the request screen or to a desk\'s report; Finance\'s report reads the roles\' names once; the request reads its settings once', async () => {
  // the request screen: the settings once, the roles table once (the routing table it always read)
  const pageDb = fakeDb(book());
  const c0 = counting(pageDb);
  await portalApi(pageDb, FO, 'advRequestPage', { staffId: ASHA }, NOW);
  assert.deepEqual([c0.settings, c0.roles], [1, 1], 'the request screen reads the settings once and the roles once, as before');
  // a request by a field officer: the three settings rows in ONE query; the routing is read after the request is filed, once
  const reqDb = fakeDb(book());
  const c1 = counting(reqDb);
  await portalApi(reqDb, FO, 'advRequest', { staffId: ASHA, amount: 50000 }, NOW);
  assert.deepEqual([c1.settings, c1.roles], [1, 1], 'one settings read (the month and the two amounts settings), one routing read');
  // a REFUSED request by a field officer reads no routing at all, as before
  const refDb = fakeDb(book());
  const c2 = counting(refDb);
  await assert.rejects(() => portalApi(refDb, FO, 'advRequest', { staffId: ASHA, amount: 1 }, NOW), e => e.status === 400);
  assert.equal(c2.roles || 0, 0, 'a request refused for its amount reads no routing table');
  // an admin's request: the routing is read once (before the amount is checked, and not again afterwards)
  const admDb = fakeDb(book());
  const c3 = counting(admDb);
  await portalApi(admDb, ADMIN, 'advRequest', { staffId: ASHA, amount: 50000 }, NOW);
  assert.deepEqual([c3.settings, c3.roles], [1, 1], 'an admin\'s request reads the routing once');
  // Finance's report: the settings once (fresh), the roles' names once, no routing (no supervisor column read)
  const finDb = fakeDb(book());
  const c4 = counting(finDb);
  await portalApi(finDb, FIN, 'advReport', {}, NOW);
  assert.deepEqual([c4.settings, c4.roles], [1, 1], 'Finance\'s report: one settings read and one read of the roles\' names');
  // a desk's report: nothing added (the routing table it always read names the roles)
  const deskDb = fakeDb(book());
  const c5 = counting(deskDb);
  await portalApi(deskDb, DESK, 'advReport', {}, NOW);
  assert.deepEqual([c5.settings, c5.roles], [1, 1], 'a desk\'s report: the settings once and the routing\'s own read of the roles, nothing more');
  // the helper's lean report reads no roles at all
  const leanDb = fakeDb(book());
  const c6 = counting(leanDb);
  await portalApi(leanDb, FIN, 'advReport', { lean: true }, NOW);
  assert.equal(c6.roles || 0, 0, 'the lean answer carries no amounts and reads no role names');
});

test('FINANCE\'S REPORT READS ITS SETTINGS FRESH: the card shows what was just saved even from a server whose memo is older', async () => {
  const db = fakeDb(book([{ key: GENERAL, value: '60000, 90000' }]));
  await portalApi(db, FIN, 'advReport', {}, NOW);                                             // this server's memo now holds the settings
  await portalApi(db, DESK, 'advReport', {}, NOW);
  db._dump('settings').push({ key: BY_ROLE, value: '{"MANAGER":[100000]}' });                 // another server saved a role's list: this memo was not told
  db._dump('settings').find(r => r.key === GENERAL).value = '70000';
  const fin = await portalApi(db, FIN, 'advReport', {}, NOW);
  assert.deepEqual(fin.amounts, [70000], 'the people who change the lists are shown the database as it is');
  assert.deepEqual(fin.amountsRoles.find(r => r.role === 'MANAGER'), { role: 'MANAGER', amounts: [100000], own: true });
  const adm = await portalApi(db, ADMIN, 'advReport', {}, NOW);
  assert.deepEqual(adm.amountsRoles.find(r => r.role === 'MANAGER').amounts, [100000]);
});

test('SEVERAL SETTINGS, FRESH, IN ONE QUERY: settingsFresh_ answers every key asked for, tells the memo, and falls back to the memo when the read fails', async () => {
  const db = fakeDb({ settings: [{ key: 'A', value: ' one ' }, { key: 'B', value: 'two' }, { key: 'D', value: null }] });
  await readSettings(db);                                                                    // the memo holds A and B
  db._dump('settings').find(r => r.key === 'A').value = '  changed ';
  const n = counting(db);
  assert.deepEqual(await settingsFresh_(db, ['A', 'B', 'C', 'D']), { A: 'changed', B: 'two', C: '', D: '' }, 'fresh values, trimmed; a key with no row, or an empty one, is the empty text');
  assert.equal(n.settings, 1, 'one query for all of them');
  assert.equal(String((await readSettings(db)).A).trim(), 'changed', 'the memo was told what was read');
  // a read that fails: the memo answers
  const from = db.from.bind(db);
  db.from = t => { if (t === 'settings') throw new Error('the database did not answer'); return from(t); };
  db._dump('settings').find(r => r.key === 'B').value = 'not seen';
  assert.deepEqual(await settingsFresh_(db, ['A', 'B', 'C']), { A: 'changed', B: 'two', C: '' }, 'a failed read falls back to the memo, as settingFresh_ does');
});

test('THE DOOR AND THE RECORD: both writes are functions the portal dispatches, are audited, and are gated to the advfinal tab', () => {
  for (const fn of ['advAmountsSave', 'advAmountsRoleClear']) {
    assert.ok(PORTAL_FUNCTIONS.includes(fn), fn + ' is a function of the portal');
    assert.ok(AUDITED.has(fn), fn + ' is a write: on the record, and refused to a view-only code');
  }
  const core = rd('api/_lib/portal-core.js');
  // since Part 206, addendum 1 the door names Settings too (an admin is whoever holds Settings: what the report's canAmounts already said)
  assert.ok(/advAmountsSave: \['advfinal', 'settings'\], advAmountsRoleClear: \['advfinal', 'settings'\]/.test(core), 'the tab map gates both to the advfinal tab or Settings (the ADMIN role passes every tab)');
  assert.equal(subjectOf({ role: 'MANAGER', amounts: ['300000', '100,000'] }), 'role=MANAGER amounts=100000,300000');
  assert.equal(subjectOf({ role: 'MANAGER' }), 'role=MANAGER');
  // the upload and the call app know nothing of it (CLAUDE.md section 1)
  for (const f of ['api/upload.js', 'api/call.js', 'api/_lib/call-core.js']) {
    assert.equal(/ADVANCE_AMOUNTS|advAmounts/.test(rd(f)), false, f + ' does not read the amounts');
  }
});

test('ONE DEFINITION: the routing and the amounts read "the one role a role text is" by the same function, and the role names come from Roles & access\'s own list', () => {
  const core = rd('api/_lib/portal-core.js');
  assert.ok(/const roleOfSheetRole = text => advRoleOfText_\(roleNames, text\);/.test(core), 'the routing reads an older request\'s role by advRoleOfText_');
  assert.ok(/function advAmtRoleOf_\(user, staffRole, roleNames\) \{\s*if \(!isAdminUser\(user\)\) return K\(user && user\.role\) \|\| null;\s*return advRoleOfText_\(roleNames \|\| \[\], staffRole\);\s*\}/.test(core),
    'the amounts go by the sign-in\'s role, and for an admin by the staff\'s role read with the same function');
  assert.ok(/const advAmtRoleNames_ = \(roleRows, codeRows\) => mergeRoles_\(roleRows \|\| \[\], codeRows \|\| \[\]\)\.map\(r => K\(r\.role\)\)\.filter\(Boolean\);/.test(core),
    'the roles the card offers are mergeRoles_\'s: the list Roles & access itself shows');
  assert.equal((core.match(/= advAmtRoleOf_\(user, /g) || []).length, 2, 'read in two places: the request screen and the request check');
});

test('THE HELPER QUOTES THE ASKER\'S OWN ROLE\'S AMOUNTS: {advAmounts} is the list of the person\'s role, {advAmountsGeneral} the general list', async () => {
  const db = fakeDb({ ...book([{ key: GENERAL, value: '60000, 90000' }, { key: BY_ROLE, value: '{"FIELD OFFICER":[30000,45000],"MANAGEMENT":[10000]}' }]), claudian_chats: [] });
  const cfg = await loadCfg(db, NOW);
  const fo = portalSubject(FO), mgr = portalSubject(MGR), fin = portalSubject(FIN);
  assert.equal(varsFor(cfg, fo).advAmounts, '30,000, 45,000', 'a field officer: the field officers\' list');
  assert.equal(varsFor(cfg, mgr).advAmounts, '60,000, 90,000', 'a manager: the general list (no list of its own)');
  assert.equal(varsFor(cfg, fo).advAmountsGeneral, '60,000, 90,000');
  assert.equal(varsFor(cfg, null).advAmounts, '60,000, 90,000', 'nobody: the general list');
  // every other figure is the cfg's own
  const { advAmounts: _a, advAmountsMineSw: _c, advAmountsMineEn: _d, ...rest } = varsFor(cfg, fo); const { advAmounts: _b, advAmountsMineSw: _e, advAmountsMineEn: _f, ...base } = cfg.vars;
  assert.deepEqual(rest, base);
  // the ready answers, through the real handler
  const ask = async (who, id, lang) => (await claudianHandle(db, portalSubject(who), { op: 'faq', id, lang }, { nowMs: NOW })).answer;
  const a1 = await ask(FO, 'advance-ask', 'en');
  assert.ok(/for your role they are 30,000, 45,000\./.test(a1), a1);
  const a2 = await ask(MGR, 'advance-ask', 'sw');
  assert.ok(/vya wadhifa wako ni 60,000, 90,000\./.test(a2), a2);
  // Finance's own role has a list of its own here (10,000): the card's answer still names the GENERAL list, never the asker's
  assert.equal(varsFor(cfg, fin).advAmounts, '10,000');
  const a3 = await ask(FIN, 'advance-amounts', 'en');
  assert.ok(/choose a role/.test(a3) && /then Update/.test(a3) && /the general list, now 60,000, 90,000\./.test(a3) && !/10,000/.test(a3), a3);
  const a4 = await ask(FIN, 'advance-amounts', 'sw');
  assert.ok(/chagua wadhifa/.test(a4) && /kisha Sasisha/.test(a4) && /ambayo sasa ni 60,000, 90,000\./.test(a4) && !/10,000/.test(a4), a4);
  // a TYPED question that a ready answer fits (the AI is off here) is filled for the asker the same way
  const typed = await claudianHandle(db, portalSubject(FO), { op: 'ask', q: 'Naombaje advance ya mshahara?', lang: 'sw' }, { nowMs: NOW, noGap: true });
  assert.equal(typed.mode, 'match', JSON.stringify(typed).slice(0, 200));
  assert.ok(typed.id === 'advance-ask' && /vya wadhifa wako ni 30,000, 45,000\./.test(typed.answer), typed.answer);
  for (const t of [a1, a2, a3, a4]) assert.equal(/\{\w+\}/.test(t), false, 'no placeholder is left unfilled: ' + t);
  // the two entries are the only ones that quote the amounts, and they use the two placeholders as said
  const quoting = FAQ.filter(e => /\{advAmounts\w*\}/.test(e.sw.a + e.en.a)).map(e => e.id).sort();
  assert.deepEqual(quoting, ['advance-amounts', 'advance-ask']);
  assert.ok(/\{advAmountsMineSw\}/.test(FAQ.find(e => e.id === 'advance-ask').sw.a) && /\{advAmountsMineEn\}/.test(FAQ.find(e => e.id === 'advance-ask').en.a), 'the ask answer says whose amounts, in each language');
});

/* ------------------------------------------------------------------ the card's own code, RUN ------------------------------------------------------------------ */
const ADV = rd('public/mod/advance.js');
const APP = rd('public/app.html');
const cut = (src, a, b, what) => { const i = src.indexOf(a), j = src.indexOf(b, i + 1); assert.ok(i >= 0 && j > i, what + ' is found'); return src.slice(i, j); };
const CARD = cut(ADV, 'function advAmtFromReport_(d, prev){', '/* THE FINAL DECISION -- the finance manager\'s, on the report:', 'the card\'s code');
const PAGE_FNS = cut(APP, 'function esc(s){', '/* THE AMOUNT, NOT A NOTE.', 'esc and money');
const NAMES = ['advAmtFromReport_', 'advAmtBase_', 'advAmtBody_', 'advAmtInput_', 'advAmtChange_', 'advAmtClick_', 'advAmtAfter_', 'advAmtSave_', 'advAmtClear_'];
/** The card's functions over a stand-in page: what was sent to the server, what was toasted, what the person was asked. */
function cardEnv({ confirmAnswer = true, answer = null, fail = null } = {}) {
  const log = { sent: [], toasts: [], asked: [], renders: 0, focused: 0, drawn: 0 };
  const card = { set innerHTML(v) { log.drawn++; log.html = v; }, get innerHTML() { return log.html; } };
  const env = {
    S: {},
    toast: (m, bad) => log.toasts.push([String(m), !!bad]),
    confirm: m => { log.asked.push(String(m)); return confirmAnswer; },
    srv: (fn, args) => { log.sent.push([fn, JSON.parse(JSON.stringify(args))]); return fail ? Promise.reject(new Error(fail)) : Promise.resolve(typeof answer === 'function' ? answer(fn, args) : answer); },
    render: () => { log.renders++; },
    document: { getElementById: id => (id === 'advAmtCard' ? card : id === 'advAmtRole' ? { focus() { log.focused++; } } : null), querySelector: () => null },
  };
  const fns = new Function(...Object.keys(env), PAGE_FNS + '\n' + CARD + '\nreturn { ' + NAMES.join(', ') + ' };')(...Object.values(env));
  return { ...fns, S: env.S, log };
}
const REPORT = (over = {}) => Object.assign({
  amounts: [60000, 90000], amountsSource: 'saved', canAmounts: true, amountsRule: { min: 1000, max: 10000000, count: 12 },
  amountsRoles: [{ role: 'FIELD OFFICER', amounts: [30000, 45000], own: true }, { role: 'GMO', amounts: [60000, 90000], own: false },
    { role: 'MANAGER', amounts: [100000, 300000], own: true }],
}, over);
const optionsOf = html => [...html.matchAll(/<option value="([^"]*)"( selected)?>([^<]*)<\/option>/g)].map(m => ({ value: m[1], selected: !!m[2], text: m[3] }));

test('THE CARD, RUN: it opens on the general list; the role box lists every role and marks the ones that have their own list; a chosen role survives a fresh report', () => {
  const c = cardEnv();
  c.S.advAmt = c.advAmtFromReport_(REPORT(), null);
  assert.deepEqual([c.S.advAmt.role, c.S.advAmt.list, c.S.advAmt.own, c.S.advAmt.dirty], ['', ['60000', '90000'], true, false], 'it opens on the general list');
  const html = c.advAmtBody_();
  const opts = optionsOf(html);
  assert.deepEqual(opts.map(o => o.value), ['', 'FIELD OFFICER', 'GMO', 'MANAGER'], 'the general list first, then every role');
  assert.ok(opts[0].selected && opts[0].text === 'Orodha ya jumla / General list');
  assert.deepEqual([opts[1].text, opts[2].text, opts[3].text], ['FIELD OFFICER · yake / own', 'GMO', 'MANAGER · yake / own'],
    'a role that has its own list is marked; a role with no mark uses the general list (short labels: a phone\'s box cuts a long one)');
  assert.ok(/id="advAmtSave"[^>]* disabled>Sasisha \/ Update</.test(html), 'the button says Update, and waits for a change');
  assert.equal(/data-advamt-clear/.test(html), false, 'the general list cannot be taken off');
  assert.ok(/This list is offered to every role that has no list of its own/.test(html));
  // a role with its own list
  c.S.advAmt = c.advAmtFromReport_(REPORT(), { role: 'MANAGER', dirty: false });
  assert.deepEqual([c.S.advAmt.role, c.S.advAmt.list, c.S.advAmt.own], ['MANAGER', ['100000', '300000'], true], 'the chosen role stays chosen across a fresh report');
  const m = c.advAmtBody_();
  assert.ok(optionsOf(m).find(o => o.value === 'MANAGER').selected);
  assert.ok(/Role MANAGER has a list of its own/.test(m) && /data-advamt-clear="1">Tumia orodha ya jumla \/ Use the general list</.test(m), 'its own list can be taken off');
  assert.deepEqual([...m.matchAll(/data-advamt-i="(\d+)"/g)].length, 2);
  // a role that uses the general list: the general amounts are the starting point, and the card says so
  c.S.advAmt = c.advAmtFromReport_(REPORT(), { role: 'GMO', dirty: false });
  const g = c.advAmtBody_();
  assert.deepEqual([c.S.advAmt.list, c.S.advAmt.own], [['60000', '90000'], false]);
  assert.ok(/Role GMO has no list of its own: it uses the general list/.test(g) && /press Update to give it its own/.test(g));
  assert.equal(/data-advamt-clear/.test(g), false, 'nothing to take off');
  // a role that is gone from Roles & access: back to the general list, and a draft made for it is not carried over
  c.S.advAmt = c.advAmtFromReport_(REPORT(), { role: 'DIRECTOR', dirty: true, list: ['1'] });
  assert.deepEqual([c.S.advAmt.role, c.S.advAmt.list, c.S.advAmt.dirty], ['', ['60000', '90000'], false]);
  // an unsaved draft of the role that is still chosen is kept
  c.S.advAmt = c.advAmtFromReport_(REPORT(), { role: 'MANAGER', dirty: true, list: ['100000', '350000'], neu: '7' });
  assert.deepEqual([c.S.advAmt.list, c.S.advAmt.dirty, c.S.advAmt.neu, c.S.advAmt.base], [['100000', '350000'], true, '7', ['100000', '300000']]);
});

test('THE CARD, RUN: choosing another role shows that role\'s saved list; a draft that was not saved is asked about first, and kept when the answer is no', () => {
  const yes = cardEnv({ confirmAnswer: true });
  yes.S.advAmt = yes.advAmtFromReport_(REPORT(), null);
  const sel = { id: 'advAmtRole', value: 'MANAGER' };
  yes.advAmtChange_({ target: sel });
  assert.deepEqual([yes.S.advAmt.role, yes.S.advAmt.list, yes.S.advAmt.own, yes.S.advAmt.dirty], ['MANAGER', ['100000', '300000'], true, false]);
  assert.deepEqual([yes.log.asked.length, yes.log.drawn, yes.log.focused], [0, 1, 1], 'nothing unsaved: no question; the card is drawn again and the box keeps the keyboard');
  // a draft, then another role: the person is asked
  yes.S.advAmt.list[1] = '350000'; yes.S.advAmt.dirty = true;
  yes.advAmtChange_({ target: { id: 'advAmtRole', value: 'GMO' } });
  assert.equal(yes.log.asked.length, 1);
  assert.ok(/have not saved will be lost/.test(yes.log.asked[0]));
  assert.deepEqual([yes.S.advAmt.role, yes.S.advAmt.list, yes.S.advAmt.dirty], ['GMO', ['60000', '90000'], false], 'yes: the other role\'s list, and the draft is gone');
  // the answer is no: the role, the draft and the box stay as they were
  const no = cardEnv({ confirmAnswer: false });
  no.S.advAmt = no.advAmtFromReport_(REPORT(), { role: 'MANAGER', dirty: true, list: ['100000', '350000'] });
  const box = { id: 'advAmtRole', value: 'FIELD OFFICER' };
  no.advAmtChange_({ target: box });
  assert.deepEqual([no.S.advAmt.role, no.S.advAmt.list, no.S.advAmt.dirty, box.value, no.log.drawn], ['MANAGER', ['100000', '350000'], true, 'MANAGER', 0]);
  // the same role chosen again, and an event from another box, do nothing
  no.advAmtChange_({ target: { id: 'advAmtRole', value: 'MANAGER' } });
  no.advAmtChange_({ target: { id: 'advAmtNew', value: 'GMO' } });
  assert.deepEqual([no.S.advAmt.role, no.log.asked.length], ['MANAGER', 1]);
});

test('THE CARD, RUN: Update sends the chosen role with the list; the card then holds what the server keeps; a refusal keeps the draft', async () => {
  const c = cardEnv({ answer: (fn, a) => ({ role: a.role ? a.role : null, amounts: a.amounts.map(Number).sort((x, y) => x - y), own: !!a.role, saved: true }) });
  c.S.advAmt = c.advAmtFromReport_(REPORT(), { role: 'GMO', dirty: false });
  c.S.advAmt.list = ['90000', '40,000']; c.S.advAmt.dirty = true;
  const btn = { disabled: false, hasAttribute: n => n === 'data-advamt-save', closest() { return this; } };
  c.advAmtClick_({ target: btn });
  await tick();
  assert.deepEqual(c.log.sent, [['advAmountsSave', { role: 'GMO', amounts: ['90000', '40000'] }]], 'ONE save, with the role and the list (commas taken off)');
  assert.deepEqual([c.S.advAmt.role, c.S.advAmt.list, c.S.advAmt.own, c.S.advAmt.dirty], ['GMO', ['40000', '90000'], true, false], 'the role now has its own list');
  assert.equal(c.S.advAmt.roles.find(r => r.role === 'GMO').own, true);
  assert.ok(/Saved \(GMO\): 40,000, 90,000\./.test(c.log.toasts[0][0]) && c.log.toasts[0][1] === false, c.log.toasts[0][0]);
  assert.equal(c.log.renders, 1, 'and the report is read again');
  // the general list: no role is sent as the empty text, and the roles that use it follow
  c.S.advAmt = c.advAmtFromReport_(REPORT(), null);
  c.S.advAmt.list = ['70000']; c.S.advAmt.dirty = true;
  c.advAmtClick_({ target: btn });
  await tick();
  assert.deepEqual(c.log.sent[1], ['advAmountsSave', { role: '', amounts: ['70000'] }]);
  assert.deepEqual([c.S.advAmt.general, c.S.advAmt.roles.find(r => r.role === 'GMO').amounts, c.S.advAmt.roles.find(r => r.role === 'MANAGER').amounts], [['70000'], ['70000'], ['100000', '300000']],
    'a role that uses the general list follows it; a role with its own list does not');
  assert.ok(/Saved \(orodha ya jumla \/ general list\): 70,000\./.test(c.log.toasts[1][0]));
  // an empty box is stopped on the page: nothing is sent
  c.S.advAmt.list = ['70000', '']; c.S.advAmt.dirty = true;
  c.advAmtClick_({ target: btn });
  assert.equal(c.log.sent.length, 2);
  assert.ok(/Fill every amount/.test(c.log.toasts[2][0]) && c.log.toasts[2][1] === true);
  // the server refuses: the draft, the role and the button come back, and the words say why
  const r = cardEnv({ fail: 'Wadhifa "X" haupo kwenye Nafasi na ruhusa. / Role "X" is not on Roles & access.' });
  r.S.advAmt = r.advAmtFromReport_(REPORT(), { role: 'MANAGER', dirty: true, list: ['100000', '350000'] });
  const b2 = { disabled: false, hasAttribute: n => n === 'data-advamt-save', closest() { return this; } };
  r.advAmtClick_({ target: b2 });
  await tick();
  assert.deepEqual([r.S.advAmt.role, r.S.advAmt.list, r.S.advAmt.dirty, b2.disabled, r.log.renders], ['MANAGER', ['100000', '350000'], true, false, 0]);
  assert.ok(/NOT saved: .*is not on Roles & access/.test(r.log.toasts[0][0]) && r.log.toasts[0][1] === true);
});

test('THE CARD, RUN: "Use the general list" asks first, sends the role, and the role then shows the general list', async () => {
  const c = cardEnv({ answer: () => ({ role: 'MANAGER', cleared: true, own: false, amounts: [60000, 90000] }) });
  c.S.advAmt = c.advAmtFromReport_(REPORT(), { role: 'MANAGER', dirty: false });
  const btn = { disabled: false, hasAttribute: n => n === 'data-advamt-clear', closest() { return this; } };
  c.advAmtClick_({ target: btn });
  await tick();
  assert.ok(/Remove the list of role MANAGER\? It will use the general list\./.test(c.log.asked[0]), c.log.asked[0]);
  assert.deepEqual(c.log.sent, [['advAmountsRoleClear', { role: 'MANAGER' }]]);
  assert.deepEqual([c.S.advAmt.role, c.S.advAmt.list, c.S.advAmt.own, c.S.advAmt.dirty], ['MANAGER', ['60000', '90000'], false, false]);
  assert.ok(/MANAGER now uses the general list/.test(c.log.toasts[0][0]));
  assert.equal(c.log.renders, 1);
  // the answer is no: nothing is sent
  const no = cardEnv({ confirmAnswer: false });
  no.S.advAmt = no.advAmtFromReport_(REPORT(), { role: 'MANAGER', dirty: false });
  no.advAmtClick_({ target: btn });
  assert.equal(no.log.sent.length, 0);
  // a refusal is said, and the button comes back
  const r = cardEnv({ fail: 'Role MANAGER has no list of its own' });
  r.S.advAmt = r.advAmtFromReport_(REPORT(), { role: 'MANAGER', dirty: false });
  const b2 = { disabled: false, hasAttribute: n => n === 'data-advamt-clear', closest() { return this; } };
  r.advAmtClick_({ target: b2 });
  await tick();
  assert.ok(/NOT removed: Role MANAGER has no list of its own/.test(r.log.toasts[0][0]) && r.log.toasts[0][1] === true);
  assert.deepEqual([b2.disabled, r.S.advAmt.own], [false, true]);
  // the general list has nothing to take off: a press with no role chosen sends nothing
  const g = cardEnv();
  g.S.advAmt = g.advAmtFromReport_(REPORT(), null);
  g.advAmtClick_({ target: btn });
  assert.equal(g.log.sent.length + g.log.asked.length, 0);
});

test('THE CARD, RUN: a reader sees the general list and every role that has its own, as text, with nothing to press; a role\'s name is drawn as text', () => {
  const c = cardEnv();
  c.S.advAmt = c.advAmtFromReport_(REPORT({ canAmounts: false }), null);
  const html = c.advAmtBody_();
  assert.equal(/<select|<input|<button/.test(html), false, 'no box, no button');
  assert.ok(/General list<\/span><b>TZS 60,000, TZS 90,000<\/b>/.test(html), html.slice(0, 400));
  assert.ok(/<span>FIELD OFFICER<\/span><b>TZS 30,000, TZS 45,000<\/b>/.test(html) && /<span>MANAGER<\/span><b>TZS 100,000, TZS 300,000<\/b>/.test(html), 'the roles that have their own list');
  assert.equal(/<span>GMO<\/span>/.test(html), false, 'a role that uses the general list is not listed again');
  assert.ok(/A role not named here uses the general list/.test(html) && /Only Finance or an admin changes these amounts/.test(html));
  // no role has its own list
  c.S.advAmt = c.advAmtFromReport_(REPORT({ canAmounts: false, amountsRoles: [{ role: 'GMO', amounts: [60000, 90000], own: false }] }), null);
  assert.ok(/No role has a list of its own: every role uses the general list/.test(c.advAmtBody_()));
  // a role whose name holds markup is text, for a reader and in the role box
  const evil = '<img src=x onerror=alert(1)>';
  for (const can of [false, true]) {
    c.S.advAmt = c.advAmtFromReport_(REPORT({ canAmounts: can, amountsRoles: [{ role: evil, amounts: [50000], own: true }] }), can ? { role: evil, dirty: false } : null);
    const h = c.advAmtBody_();
    assert.equal(h.includes('<img'), false, 'the name is escaped (can=' + can + ')');
    assert.ok(h.includes('&lt;img'), 'and shown as the text it is');
  }
});

test('THE PAGE: the role box is wired on every paint, the request screen says whose amounts are on offer, and the card decides nothing about a request\'s role', () => {
  assert.ok(/ac\.onchange = advAmtChange_;/.test(ADV), 'the role box\'s change is wired with the clicks and the typing, by wireAdvDesk, on every paint');
  assert.ok(/srv\('advAmountsRoleClear', \{ role: role \}\)/.test(ADV), 'the way back to the general list goes to advAmountsRoleClear');
  // the request screen: the note under the amount box, from the server's own answer
  assert.ok(/d\.amountsOwn && d\.amountsRole\s*\? '<div class="fldnote" id="advAmountNote">' \+ esc\('Viwango vya wadhifa ' \+ d\.amountsRole/.test(ADV), 'a role\'s own list is said under the amount box');
  assert.ok(/d\.role == null \? '<div class="fldnote" id="advAmountNote">Orodha ya jumla: wadhifa wa jina hili hauna orodha yake\./.test(ADV), 'an admin is told when the picked name\'s role uses the general list');
  // the page has no copy of the rule that decides which role a request goes by
  const code = ADV.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.equal(/advRoleSame|roleOfSheetRole|ADV_ROLE_ALIAS/.test(code), false, 'the page does not decide a request\'s role: the server does');
  // at least the build this change shipped under (a later change to the module bumps it again: the second read's fixes are 2026-12-09-b)
  const build = (APP.match(/var BUILD\s*=\s*'(\d{4}-\d{2}-\d{2}-[a-z])'/) || [])[1] || '';
  assert.ok(build >= '2026-12-09-b', 'the module is fetched under a new BUILD: ' + build);
});

/* ================================================= THE SECOND READ OF THE MERGED CHANGE (handbook Part 206, addendum 1) =================================================
   A reader read #895 after it merged (its probes were checked by hand: the reader itself stopped on the account's usage limit before it reported). What was real is
   held here; every test below fails on the code as it was merged.
     - THE DOOR AGREES WITH THE REPORT: "Finance or an admin" is one rule, and an admin is whoever holds Settings;
     - the shared customer-service code asks for names of its roster, by staff ID too (advance and leave);
     - a roles' row that cannot be read is SAID, and is not written over in silence;
     - a save that cannot read the row first saves nothing;
     - the card is locked while a save is on its way, keeps an amount that was typed and not yet added, and is not handed an older report's lists;
     - the helper tells an admin whose amounts they are offered. */
const SETT = { code: 'PD', name: 'THE PMO DATA', role: 'PMO DATA', teams: null, tabs: ['settings', 'advreq', 'advrep'] };       // can open Settings; the role is not spelt ADMIN; no Finance tab
const AUD = { code: 'AU', name: 'THE AUDITOR', role: 'AUDITOR', teams: null, tabs: ['settings', 'audit', 'advrep'], readOnly: true };
const CSU = { code: 'CS1', name: 'CUSTOMER SERVICE', role: 'CUSTOMER SERVICE', teams: null, tabs: ['advreq', 'leavereq'] };
/** The next read of the settings table fails once (a dropped connection, a statement cancelled); every other query goes through. */
const failNextSettingsRead = db => {
  const from = db.from.bind(db); let armed = true;
  db.from = t => {
    const q = from(t);
    if (t === 'settings' && armed) { const sel = q.select.bind(q); q.select = (...a) => { armed = false; const r = sel(...a); r.rejectWith = { message: 'canceling statement due to statement timeout' }; return r; }; }
    return q;
  };
};

test('THE DOOR AGREES WITH THE REPORT (second read): whoever the report tells may change the amounts or finalize is let through the door, and nobody else is', async () => {
  const people = [['Finance', FIN, true], ['the ADMIN role', ADMIN, true], ['a Settings holder whose role is not spelt ADMIN and who has no Finance tab', SETT, true],
    ['a desk', DESK, false], ['a view-only code that holds the Finance tab', VIEW, false], ['a view-only auditor who holds Settings', AUD, false]];
  for (const [who, user, may] of people) {
    const db = fakeDb(book([{ key: GENERAL, value: '60000, 90000' }, { key: BY_ROLE, value: '{"GMO":[70000]}' }]));
    const rep = await portalApi(db, user, 'advReport', {}, NOW);
    assert.equal(rep.canAmounts, may, who + ': what the report says about the amounts');
    if (!user.readOnly) assert.equal(rep.canFinalize, may, who + ': what the report says about Finalize');
    const tried = async (fn, args) => { try { await portalApi(db, user, fn, args, NOW); return 'done'; } catch (e) { return e.status; } };
    assert.equal(await tried('advAmountsSave', { role: 'MANAGER', amounts: ['111000'] }), may ? 'done' : 403, who + ': a role\'s list');
    assert.equal(await tried('advAmountsSave', { amounts: ['222000'] }), may ? 'done' : 403, who + ': the general list');
    assert.equal(await tried('advAmountsRoleClear', { role: 'GMO' }), may ? 'done' : 403, who + ': taking a list off');
    assert.equal(setting(db, BY_ROLE), may ? '{"MANAGER":[111000]}' : '{"GMO":[70000]}', who + ': what is stored');
    assert.equal(setting(db, GENERAL), may ? '222000' : '60000, 90000', who + ': the general list');
    // Finalize and Reopen are the same people, by their own rule (advRequireFinance_: the Finance tab, or whoever holds Settings)
    assert.equal(await tried('advFinalize', {}), may ? 'done' : 403, who + ': Finalize');
    assert.equal(await tried('advReopen', {}), may ? 'done' : 403, who + ': Reopen');
  }
  // the one door's table says it: the four are open to the Finance tab or to Settings, and to no other tab
  const core = rd('api/_lib/portal-core.js');
  for (const fn of ['advFinalize', 'advReopen', 'advAmountsSave', 'advAmountsRoleClear']) assert.ok(new RegExp(fn + ": \\['advfinal', 'settings'\\]").test(core), fn);
});

test('THE CUSTOMER-SERVICE CODE ASKS FOR NAMES OF ITS ROSTER, BY STAFF ID TOO (second read): a request made up by hand for a field officer or a manager is refused, for an advance and for leave', async () => {
  const sets = [{ key: GENERAL, value: '60000, 90000' }, { key: BY_ROLE, value: '{"CUSTOMER SERVICE":[500000],"FIELD OFFICER":[30000],"MANAGER":[40000]}' }];
  // NEAR: a field officer whose name only BEGINS like a roster name (the roster has CALL ONE). The match is the whole name, as the screen's is.
  const NEAR = 'CCC/009/2026';
  const withNear = () => { const b = book(sets); b.staff_registry = b.staff_registry.concat([{ id: NEAR, name: 'CALL ONEILL', role: 'Field Officer - KONGOWE', zone: DAR, status: 'Active' }]); return b; };
  const db = fakeDb(withNear());
  // the screen offers the shared code its roster and nothing else: asked for a field officer by staff ID, it picks nobody
  const page = await portalApi(db, CSU, 'advRequestPage', { staffId: ASHA }, NOW);
  assert.deepEqual([page.staff.map(s => s.name), page.chosen, page.amounts], [['CALL ONE', 'CALL TWO'], null, [500000]]);
  // ...and the check refuses what the screen never offers (it took any staff ID: at the customer-service amounts, and taking that person's one request of the month)
  for (const id of [ASHA, MUSA, PILI, NEAR]) {
    await assert.rejects(() => portalApi(db, CSU, 'advRequest', { staffId: id, amount: 500000 }, NOW), e => e.status === 400 && /not on the call-agents roster/.test(e.message), id);
  }
  assert.equal(db._dump('advance_requests').length, 0, 'nothing was filed');
  // a roster name that has a registry row is asked for by its staff ID, as the screen sends it; one with no row by its name
  const ok1 = await portalApi(db, CSU, 'advRequest', { staffId: CALL1, amount: 500000 }, NOW);
  const ok2 = await portalApi(db, CSU, 'advRequest', { staffName: 'call two', amount: 500000 }, NOW);
  assert.deepEqual([ok1.staffName, ok1.amount, ok2.staffName, ok2.amount], ['CALL ONE', 500000, 'CALL TWO', 500000]);
  assert.deepEqual(db._dump('advance_requests').map(r => [r.staff_id, r.staff_name, r.req_role, r.zone]), [[CALL1, 'CALL ONE', 'CUSTOMER SERVICE', null], [null, 'CALL TWO', 'CUSTOMER SERVICE', null]]);
  // the field officer's own request is untouched by all of this: the team code files it, at the field officers' amounts, and reads no roster
  const n = counting(db);
  assert.equal((await portalApi(db, FO, 'advRequest', { staffId: ASHA, amount: 30000 }, NOW)).amount, 30000);
  assert.equal(n.call_agents || 0, 0, 'nobody but the customer-service code reads the roster for a request');
  // an admin is offered every name and files for any of them, as before
  assert.equal((await portalApi(db, ADMIN, 'advRequest', { staffId: MUSA, amount: 40000 }, NOW)).staffName, 'MUSA MANAGER');
  // a book with no roster: the customer-service code can ask for nobody
  const bare = fakeDb({ ...withNear(), call_agents: [] });
  await assert.rejects(() => portalApi(bare, CSU, 'advRequest', { staffId: CALL1, amount: 500000 }, NOW), e => e.status === 400 && /not on the call-agents roster/.test(e.message));
  // LEAVE has the same door and the same rule
  const lv = { startDate: '2026-12-14', endDate: '2026-12-16', reason: 'LIKIZO' };
  for (const id of [ASHA, MUSA, NEAR]) {
    await assert.rejects(() => portalApi(db, CSU, 'leaveRequest', { staffId: id, ...lv }, NOW), e => e.status === 400 && /not on the call-agents roster/.test(e.message), 'leave: ' + id);
  }
  assert.equal(db._dump('leave_requests').length, 0, 'no leave was filed for them');
  await portalApi(db, CSU, 'leaveRequest', { staffId: CALL1, ...lv }, NOW);
  await portalApi(db, CSU, 'leaveRequest', { staffName: 'CALL TWO', ...lv }, NOW);
  assert.deepEqual(db._dump('leave_requests').map(r => [r.staff_id, r.staff_name]), [[CALL1, 'CALL ONE'], [null, 'CALL TWO']]);
  const n2 = counting(db);
  await portalApi(db, { ...FO, tabs: ['advreq', 'leavereq'] }, 'leaveRequest', { staffId: ASHA, ...lv }, NOW);
  assert.equal(n2.call_agents || 0, 0, 'and a team code\'s leave request reads no roster either');
});

test('A ROW THAT CANNOT BE READ IS SAID, AND IS NOT WRITTEN OVER IN SILENCE (second read): one comma too many in Settings used to cost every role its list at the next save', async () => {
  for (const [text, want] of [[undefined, 'none'], [null, 'none'], ['', 'none'], ['   ', 'none'], ['{}', 'saved'], ['{"GMO":[70000]}', 'saved'], ['{"GMO":"junk"}', 'saved'],
    ['{"MANAGER":[100000],}', 'invalid'], ['[{"GMO":[70000]}]', 'invalid'], ['"GMO"', 'invalid'], ['null', 'invalid'], ['70000', 'invalid'], ['GMO: 70000', 'invalid']]) {
    assert.equal(A.advAmountsRolesSource(text), want, JSON.stringify(text));
  }
  const TYPO = '{"MANAGER":[100000,300000],"GMO":[70000],"FIELD OFFICER":[30000,45000],}';      // typed by hand in Settings: one comma too many
  const db = fakeDb(book([{ key: GENERAL, value: '60000, 90000' }, { key: BY_ROLE, value: TYPO }]));
  // the report says so (it showed "no role has its own list", as if nothing were wrong)
  const rep = await portalApi(db, FIN, 'advReport', {}, NOW);
  assert.equal(rep.amountsRolesSource, 'invalid');
  assert.ok(rep.amountsRoles.length > 3 && rep.amountsRoles.every(r => !r.own), 'every role is on the general list meanwhile');
  assert.equal((await portalApi(db, DESK, 'advReport', {}, NOW)).amountsRolesSource, 'invalid', 'a reader of the report is told too');
  // a request still goes through, on the general list: a reader falls back, it never fails
  assert.deepEqual((await portalApi(db, FO, 'advRequestPage', { staffId: ASHA }, NOW)).amounts, [60000, 90000]);
  assert.equal((await portalApi(db, FO, 'advRequest', { staffId: ASHA, amount: 90000 }, NOW)).amount, 90000);
  // a save for a role is refused with the reason, in both languages, and so is a clear; the row is as the hand left it
  await assert.rejects(() => portalApi(db, FIN, 'advAmountsSave', { role: 'PMO COLLECTION', amounts: ['40000'] }, NOW),
    e => e.status === 400 && /ADVANCE_AMOUNTS_BY_ROLE\) cannot be read, so nothing was saved/.test(e.message) && /haisomeki, kwa hiyo hakuna kilichohifadhiwa/.test(e.message));
  for (const flag of ['true', 1, 'yes', {}, false]) {
    await assert.rejects(() => portalApi(db, FIN, 'advAmountsSave', { role: 'PMO COLLECTION', amounts: ['40000'], overwriteUnreadable: flag }, NOW), e => e.status === 400, 'only the word true: ' + JSON.stringify(flag));
  }
  await assert.rejects(() => portalApi(db, FIN, 'advAmountsRoleClear', { role: 'MANAGER' }, NOW), e => e.status === 400 && /cannot be read: there is no role's list to take off/.test(e.message));
  assert.equal(setting(db, BY_ROLE), TYPO, 'byte for byte what the hand typed');
  // the general list is another row: it saves as always and touches nothing of this one
  await portalApi(db, FIN, 'advAmountsSave', { amounts: ['80000'] }, NOW);
  assert.equal(setting(db, BY_ROLE), TYPO);
  // told to start the row afresh (the card asks the person first), the save writes this role alone, says that it did, and the record keeps the word
  const out = await portalApi(db, FIN, 'advAmountsSave', { role: 'PMO COLLECTION', amounts: ['40000'], overwriteUnreadable: true }, NOW);
  assert.deepEqual(out, { role: 'PMO COLLECTION', amounts: [40000], own: true, saved: true, startedAfresh: true });
  assert.equal(setting(db, BY_ROLE), '{"PMO COLLECTION":[40000]}');
  assert.equal((await portalApi(db, FIN, 'advReport', {}, NOW)).amountsRolesSource, 'saved');
  await tick();
  const recs = db._dump('audit_log').filter(a => a.action === 'advAmountsSave' && a.ok === true).map(a => a.subject);
  assert.ok(recs.some(s => /role=PMO COLLECTION amounts=40000 overwriteUnreadable=true/.test(s || '')), JSON.stringify(recs));
  // on a row that reads, the word changes nothing: the other roles stay, and nothing is "started afresh"
  const again = await portalApi(db, FIN, 'advAmountsSave', { role: 'GMO', amounts: ['70000'], overwriteUnreadable: true }, NOW);
  assert.deepEqual(again, { role: 'GMO', amounts: [70000], own: true, saved: true });
  assert.equal(setting(db, BY_ROLE), '{"GMO":[70000],"PMO COLLECTION":[40000]}');
  // the helper's lean answer carries no amounts, and none of this
  const lean = await portalApi(db, FIN, 'advReport', { lean: true }, NOW);
  assert.ok(!('amountsRolesSource' in lean) && !('amountsRoles' in lean) && !('amounts' in lean), Object.keys(lean).join(','));
});

test('A SAVE THAT CANNOT READ THE ROW FIRST SAVES NOTHING (second read): a failed read used to hand the save this server\'s older memo, and another server\'s list was written away', async () => {
  for (const [what, fn, args] of [['a save', 'advAmountsSave', { role: 'FIELD OFFICER', amounts: ['30000'] }], ['a clear', 'advAmountsRoleClear', { role: 'GMO' }]]) {
    const db = fakeDb(book([{ key: GENERAL, value: '60000, 90000' }, { key: BY_ROLE, value: '{"GMO":[70000]}' }]));
    await portalApi(db, FO, 'advRequestPage', {}, NOW);                                              // this server's memo: GMO alone has a list
    const OTHER = '{"GMO":[70000],"MANAGER":[100000]}';
    db._dump('settings').find(r => r.key === BY_ROLE).value = OTHER;                                // another server gave MANAGER a list a moment ago
    failNextSettingsRead(db);
    await assert.rejects(() => portalApi(db, FIN, fn, args, NOW),
      e => e.status === 503 && /could not be read just now, so nothing was saved/.test(e.message) && /hakuna kilichohifadhiwa/.test(e.message), what + ' is refused, with the reason');
    assert.equal(setting(db, BY_ROLE), OTHER, what + ': the row is what the other server left');
    // pressed again, with the database answering, it goes through and keeps the other server's list
    await portalApi(db, FIN, fn, args, NOW);
    assert.ok(/"MANAGER":\[100000\]/.test(setting(db, BY_ROLE)), what + ', again: ' + setting(db, BY_ROLE));
  }
  // a reader may still fall back: the request check with a failed fresh read goes by the memo, as before (it writes nothing back)
  const db = fakeDb(book([{ key: GENERAL, value: '60000, 90000' }]));
  await portalApi(db, FO, 'advRequestPage', {}, NOW);
  failNextSettingsRead(db);
  assert.equal((await portalApi(db, FO, 'advRequest', { staffId: ASHA, amount: 60000 }, NOW)).amount, 60000);
  // the two readers themselves: strict throws, plain falls back
  const s = fakeDb({ settings: [{ key: 'A', value: 'one' }] });
  await readSettings(s);
  failNextSettingsRead(s);
  assert.deepEqual(await settingsFresh_(s, ['A']), { A: 'one' });
  failNextSettingsRead(s);
  await assert.rejects(() => settingsFresh_(s, ['A'], { strict: true }), e => e.status === 503);
  failNextSettingsRead(s);
  await assert.rejects(() => settingFresh_(s, 'A', { strict: true }), e => e.status === 503);
  failNextSettingsRead(s);
  assert.equal(await settingFresh_(s, 'A'), 'one');
  assert.equal(await settingFresh_(s, 'A', { strict: true }), 'one', 'a read that answers is the same either way');
});

test('THE CARD, RUN (second read): while a save is on its way nothing on the card can be changed or pressed, and what was typed meanwhile is not thrown away in silence', async () => {
  let release;
  const held = () => new Promise(res => { release = res; });
  const c = cardEnv({ answer: (fn, a) => held().then(() => ({ role: a.role || null, amounts: a.amounts.map(Number).sort((x, y) => x - y), own: !!a.role, saved: true })) });
  c.S.advAmt = c.advAmtFromReport_(REPORT(), { role: 'MANAGER', dirty: false });
  c.S.advAmt.list = ['100000', '350000']; c.S.advAmt.dirty = true;
  const save = { hasAttribute: n => n === 'data-advamt-save', closest() { return this; } };
  c.advAmtClick_({ target: save });
  // the card is drawn again, locked: the role box, every amount, the new-amount box and every button are off, and a line says why
  const html = c.log.html;
  assert.equal(c.S.advAmt.busy, true);
  assert.ok(/id="advAmtBusy"/.test(html) && /Saving\.\.\. please wait\./.test(html), 'the card says it is saving');
  const tags = [...html.matchAll(/<(select|input|button)\b[^>]*>/g)].map(m => m[0]);
  assert.ok(tags.length >= 8 && tags.every(t => / disabled/.test(t)), 'every control is off: ' + tags.filter(t => !/ disabled/.test(t)).join(' '));
  // typing, adding, removing, changing the role and pressing Update again do nothing meanwhile
  c.advAmtInput_({ target: { id: '', value: '120000', getAttribute: n => (n === 'data-advamt-i' ? '0' : null) } });
  c.advAmtInput_({ target: { id: 'advAmtNew', value: '250000', getAttribute: () => null } });
  c.advAmtClick_({ target: { hasAttribute: n => n === 'data-advamt-del', getAttribute: () => '0', closest() { return this; } } });
  c.advAmtClick_({ target: save });
  // ... and neither does the save or the clear when called by itself (the click handler is one guard; each of the two has its own, for a caller that is not a click)
  c.advAmtSave_(); c.advAmtClear_();
  const sel = { id: 'advAmtRole', value: 'FIELD OFFICER' };
  c.advAmtChange_({ target: sel });
  assert.deepEqual([c.S.advAmt.list, c.S.advAmt.role, c.S.advAmt.neu || '', sel.value, c.log.sent.length, c.log.asked.length], [['100000', '350000'], 'MANAGER', '', 'MANAGER', 1, 0],
    'the draft, the role and the box are as they were; ONE save was sent; nobody was asked anything');
  // a repaint in the middle (a table search) draws the card from its state: still locked
  const again = c.advAmtBody_();
  assert.ok(/id="advAmtSave"[^>]* disabled/.test(again) && /id="advAmtRole"[^>]* disabled/.test(again));
  // a fresh report that lands meanwhile keeps the lock and the draft
  c.S.advAmt = c.advAmtFromReport_(REPORT(), c.S.advAmt);
  assert.deepEqual([c.S.advAmt.busy, c.S.advAmt.list, c.S.advAmt.dirty], [true, ['100000', '350000'], true]);
  // the answer comes: the card holds what was saved and is live again
  release(); await tick(); await tick();
  assert.deepEqual([c.S.advAmt.busy, c.S.advAmt.list, c.S.advAmt.dirty, c.log.renders], [false, ['100000', '350000'], false, 1]);
  assert.ok(!/ disabled/.test((c.advAmtBody_().match(/<select\b[^>]*>/) || [''])[0]), 'the role box is on again');
  // a save that is refused gives the card back as it was, with the draft, and says why
  const r = cardEnv({ fail: 'no' });
  r.S.advAmt = r.advAmtFromReport_(REPORT(), { role: 'MANAGER', dirty: true, list: ['100000', '350000'] });
  r.advAmtClick_({ target: save });
  assert.equal(r.S.advAmt.busy, true);
  await tick(); await tick();
  assert.deepEqual([r.S.advAmt.busy, r.S.advAmt.list, r.S.advAmt.dirty], [false, ['100000', '350000'], true]);
  assert.ok(!/id="advAmtBusy"/.test(r.log.html) && /id="advAmtSave" data-advamt-save="1">/.test(r.log.html), 'the card was drawn again, live: ' + (r.log.html.match(/<button class="btn" type="button" id="advAmtSave"[^>]*>/) || [''])[0]);
  assert.ok(/NOT saved: no/.test(r.log.toasts[0][0]) && r.log.toasts[0][1] === true);
  // the same lock for "Use the general list"
  let rel2; const c2 = cardEnv({ answer: () => new Promise(res => { rel2 = res; }).then(() => ({ role: 'MANAGER', cleared: true, own: false, amounts: [60000, 90000] })) });
  c2.S.advAmt = c2.advAmtFromReport_(REPORT(), { role: 'MANAGER', dirty: false });
  const clear = { hasAttribute: n => n === 'data-advamt-clear', closest() { return this; } };
  c2.advAmtClick_({ target: clear });
  c2.advAmtClick_({ target: clear });
  c2.advAmtClear_(); c2.advAmtSave_();                    // called by themselves while the clear is on its way: nothing is asked or sent
  assert.deepEqual([c2.S.advAmt.busy, c2.log.sent.length, c2.log.asked.length], [true, 1, 1], 'one clear, asked once');
  rel2(); await tick(); await tick();
  assert.deepEqual([c2.S.advAmt.busy, c2.S.advAmt.own, c2.S.advAmt.list], [false, false, ['60000', '90000']]);
});

test('THE CARD, RUN (second read): an amount typed and not yet added survives a fresh report; an older report that arrives after a save does not put the old list back', async () => {
  const c = cardEnv({ answer: (fn, a) => ({ role: a.role || null, amounts: a.amounts.map(Number).sort((x, y) => x - y), own: !!a.role, saved: true }) });
  c.S.advAmt = c.advAmtFromReport_(REPORT(), { role: 'MANAGER', dirty: false });
  c.advAmtInput_({ target: { id: 'advAmtNew', value: '250000', getAttribute: () => null } });
  assert.deepEqual([c.S.advAmt.neu, c.S.advAmt.dirty], ['250000', false]);
  // the screen's own quiet refresh lands: the box keeps what was typed (it was emptied under the person's fingers), and the list is still the saved one
  c.S.advAmt = c.advAmtFromReport_(REPORT(), c.S.advAmt);
  assert.deepEqual([c.S.advAmt.neu, c.S.advAmt.dirty, c.S.advAmt.list], ['250000', false, ['100000', '300000']]);
  assert.ok(/id="advAmtNew"[^>]*value="250000"/.test(c.advAmtBody_()));
  // it belongs to the role it was typed for: another role chosen, or the role gone from Roles & access, starts with an empty box
  c.S.advAmt = c.advAmtFromReport_(REPORT({ amountsRoles: [{ role: 'GMO', amounts: [60000, 90000], own: false }] }), c.S.advAmt);
  assert.deepEqual([c.S.advAmt.role, c.S.advAmt.neu], ['', '']);
  // a save does not empty the box either: what is in it was not part of the save
  c.S.advAmt = c.advAmtFromReport_(REPORT(), { role: 'MANAGER', dirty: true, list: ['100000', '350000'], neu: '250000' });
  c.advAmtClick_({ target: { hasAttribute: n => n === 'data-advamt-save', closest() { return this; } } });
  await tick(); await tick();
  assert.deepEqual([c.S.advAmt.list, c.S.advAmt.neu, c.S.advAmt.dirty], [['100000', '350000'], '250000', false]);
  // THE OLDER REPORT: the screen's code, RUN, with a report that was asked for before the save and answers after it
  const VIEW_FN = cut(ADV, 'VIEWS.advrep = function(){', 'var desk = d.desk || {};', 'the head of the report view');
  const runView = (S, srv) => new Function('S', 'srv', 'advAmtFromReport_', 'var VIEWS = {};\n' + VIEW_FN + '\n }); };\nreturn VIEWS.advrep();')(S, srv, c.advAmtFromReport_);
  let answerOld;
  const S = c.S; S.args = {};
  const pOld = runView(S, () => new Promise(res => { answerOld = res; }));                          // asked BEFORE the save
  c.S.advAmt = c.advAmtFromReport_(REPORT(), { role: 'MANAGER', dirty: true, list: ['100000', '350000'] });
  c.advAmtClick_({ target: { hasAttribute: n => n === 'data-advamt-save', closest() { return this; } } });
  await tick(); await tick();                                                                       // the save has answered: MANAGER is 100,000 and 350,000
  await runView(S, () => Promise.resolve(REPORT({ amountsRoles: [{ role: 'MANAGER', amounts: [100000, 350000], own: true }] })));   // the report the save itself started
  assert.deepEqual(c.S.advAmt.list, ['100000', '350000']);
  answerOld(REPORT());                                                                              // the older answer arrives last, with the list as it was: 100,000 and 300,000
  await pOld;
  assert.deepEqual([c.S.advAmt.list, c.S.advAmt.base], [['100000', '350000'], ['100000', '350000']], 'the card is not handed the old list');
  // a report asked for after the save is taken as always
  await runView(S, () => Promise.resolve(REPORT({ amountsRoles: [{ role: 'MANAGER', amounts: [100000, 400000], own: true }] })));
  assert.deepEqual(c.S.advAmt.list, ['100000', '400000']);
});

test('THE CARD, RUN (second read): a roles\' row that cannot be read is said on the card, and a role\'s save asks first and sends the word; the general list asks nothing', async () => {
  const c = cardEnv({ confirmAnswer: false, answer: (fn, a) => ({ role: a.role || null, amounts: a.amounts.map(Number), own: !!a.role, saved: true }) });
  c.S.advAmt = c.advAmtFromReport_(REPORT({ amountsRolesSource: 'invalid' }), { role: 'MANAGER', dirty: false });
  assert.equal(c.S.advAmt.rolesSource, 'invalid');
  const html = c.advAmtBody_();
  assert.ok(/id="advAmtRolesBad"/.test(html) && /ADVANCE_AMOUNTS_BY_ROLE\) cannot be read: every role is on the general list\. Saving a role's list here starts that row afresh \(you are asked first\)/.test(html), 'the editor is told');
  // a reader is told too, without the part about saving
  const rd2 = cardEnv();
  rd2.S.advAmt = rd2.advAmtFromReport_(REPORT({ amountsRolesSource: 'invalid', canAmounts: false }), null);
  const rh = rd2.advAmtBody_();
  assert.ok(/id="advAmtRolesBad"/.test(rh) && /cannot be read: every role is on the general list until an admin corrects it/.test(rh) && !/starts that row afresh/.test(rh));
  // a row that reads: no such line
  const fine = cardEnv(); fine.S.advAmt = fine.advAmtFromReport_(REPORT(), null);
  assert.ok(!/advAmtRolesBad/.test(fine.advAmtBody_()) && fine.S.advAmt.rolesSource === 'none');
  // Update for a role asks first; No sends nothing and leaves the draft
  const save = { hasAttribute: n => n === 'data-advamt-save', closest() { return this; } };
  c.S.advAmt.list = ['100000', '350000']; c.S.advAmt.dirty = true;
  c.advAmtClick_({ target: save });
  assert.deepEqual([c.log.sent.length, c.log.asked.length, c.S.advAmt.dirty, !!c.S.advAmt.busy], [0, 1, true, false]);
  assert.ok(/cannot be read\. Saving starts that row afresh with the list of MANAGER alone; whatever it held is lost\. Go on\?/.test(c.log.asked[0]), c.log.asked[0]);
  // Yes sends the word with the role and the list; afterwards the row reads again and nothing more is asked
  const y = cardEnv({ confirmAnswer: true, answer: (fn, a) => ({ role: a.role || null, amounts: a.amounts.map(Number), own: !!a.role, saved: true, startedAfresh: true }) });
  y.S.advAmt = y.advAmtFromReport_(REPORT({ amountsRolesSource: 'invalid' }), { role: 'MANAGER', dirty: true, list: ['100000', '350000'] });
  y.advAmtClick_({ target: save });
  await tick(); await tick();
  assert.deepEqual(y.log.sent, [['advAmountsSave', { role: 'MANAGER', amounts: ['100000', '350000'], overwriteUnreadable: true }]]);
  assert.equal(y.S.advAmt.rolesSource, 'saved');
  // the general list is another row: it is saved with no question and no word
  const g = cardEnv({ confirmAnswer: false, answer: (fn, a) => ({ role: null, amounts: a.amounts.map(Number), own: false, saved: true }) });
  g.S.advAmt = g.advAmtFromReport_(REPORT({ amountsRolesSource: 'invalid' }), null);
  g.S.advAmt.list = ['70000']; g.S.advAmt.dirty = true;
  g.advAmtClick_({ target: save });
  await tick(); await tick();
  assert.deepEqual([g.log.sent, g.log.asked.length, g.S.advAmt.rolesSource], [[['advAmountsSave', { role: '', amounts: ['70000'] }]], 0, 'invalid']);
});

test('THE HELPER TELLS AN ADMIN WHOSE AMOUNTS THEY ARE OFFERED (second read): whoever picks any name is not told "for your role"', async () => {
  const db = fakeDb({ ...book([{ key: GENERAL, value: '60000, 90000' }, { key: BY_ROLE, value: '{"FIELD OFFICER":[30000,45000],"ADMIN":[888000],"PMO DATA":[999000]}' }]), claudian_chats: [] });
  const ask = async (who, lang) => (await claudianHandle(db, portalSubject(who), { op: 'faq', id: 'advance-ask', lang }, { nowMs: NOW })).answer;
  // a requester: their own role's amounts, as the request screen offers them
  assert.ok(/for your role they are 30,000, 45,000\./.test(await ask(FO, 'en')));
  assert.ok(/vya wadhifa wako ni 30,000, 45,000\./.test(await ask(FO, 'sw')));
  // whoever can open Settings picks any name and is offered that person's role's amounts: never told the ADMIN role's own list, which the request screen does not offer them
  for (const who of [ADMIN, SETT, AUD]) {
    const en = await ask({ ...who, tabs: who.tabs.concat('advreq') }, 'en'), sw = await ask({ ...who, tabs: who.tabs.concat('advreq') }, 'sw');
    assert.ok(/you pick any staff member, and the amounts you are offered are those of that person's role \(the general list is 60,000, 90,000\)\./.test(en), who.name + ': ' + en);
    assert.ok(/wewe unamchagulia mfanyakazi yeyote, na viwango unavyopewa ni vya wadhifa wa huyo mfanyakazi \(orodha ya jumla ni 60,000, 90,000\)\./.test(sw), who.name + ': ' + sw);
    assert.ok(!/888,000|999,000/.test(en + sw) && !/\{\w+\}/.test(en + sw), who.name);
    // ...which is what the request screen does for them: the picked staff's role's list
    assert.deepEqual((await portalApi(db, { ...who, tabs: who.tabs.concat('advreq') }, 'advRequestPage', { staffId: ASHA }, NOW)).amounts, [30000, 45000], who.name);
  }
  // the two are one test: the helper's "picks any name" is the portal's isAdminUser (the settings tab)
  assert.ok(/const picks = !!\(subject && subject\.source === 'portal' && \(subject\.tabs \|\| \[\]\)\.includes\('settings'\)\);/.test(rd('api/_lib/claudian.js')));
});
