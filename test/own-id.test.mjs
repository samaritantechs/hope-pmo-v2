/* A CODE THAT SEVERAL PEOPLE SHARE IS SIGNED IN WITH EACH PERSON'S OWN STAFF ID (handbook Part 334; api/_lib/own-id.js).

     "so then ill give cs agents thier IDs and prevent their sign in without ID"                                  -- the owner, 26 Dec 2026

   Customer service is one access code for all its agents. This is an access rule on a live system, so what is held here, in this order of importance:

     - NOBODY NAMED (the default, until the admin types a role in Settings) changes nothing for anybody, anywhere: no sign-in is asked, no answer changes;
     - /api/upload is not asked at all, and neither are the installed app's own background requests; on /api/call nothing is read on boot, sync or a list,
       and a leader's sign-in reads the Settings row only where it already read one, or where a personal link is about to be written;
     - whoever can open Settings is never asked (they are the ones who can undo it); a team's code and a lost phone's code are never asked;
     - a named role with no staff ID, or one HR does not hold, or one HR has switched off, IS refused: at the portal's sign-in, at every portal door and at
       HOPE Calls' sign-in, in words that send the person to HR, and nothing is written;
     - a table that will not answer refuses nobody;
     - a shared code is never given one person's staff ID: nothing is written on the code, by any door;
     - the request screens know the person and send no list of names; the record of what they change names the person;
     - the page's twin of the code-and-ID text reads exactly as the server's does.

   Every name, code and staff ID below is made up for this file. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';

const OWN = await import('../api/_lib/own-id.js');
const LP = await import('../api/_lib/lost-phone.js');
const { supabase } = await import('../api/_lib/supabase.js');
const AUTH = await import('../api/_lib/auth.js');
const { clearLinkRolesCache, LINK_KEY } = await import('../api/_lib/link-gate.js');
const { clearSystemOpenCache } = await import('../api/_lib/system-gate.js');
const { portalApi } = await import('../api/_lib/portal-core.js');
const { callApi, _clearWidgetCache } = await import('../api/_lib/call-core.js');
const meHandler = (await import('../api/me.js')).default;
const portalHandler = (await import('../api/portal.js')).default;
const dashboardHandler = (await import('../api/dashboard.js')).default;
const uploadHandler = (await import('../api/upload.js')).default;

const rd = p => fs.readFileSync(fileURLToPath(new URL('../' + p, import.meta.url)), 'utf8');
const NOW = Date.parse('2026-12-21T09:00:00Z');            // a Monday in December, noon in East Africa
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const A1 = 'DCS/001/2026', A2 = 'DCS/002/2026', GONE = 'DCS/009/2026', ELSE = 'DFO/005/2026', MG = 'DMN/003/2026', NOPE = 'DZZ/999/2026';
const DESK = 'ZQCS11', MGR = 'ZQMN11', ADM = 'ZQAD11', OPS = 'ZQOP11', VIEW = 'ZQVW11', MARKED = 'ZQ~GM1', TEAM = 'NOR123';

/** The made-up book. `named`: what the Settings row holds (undefined = no row at all). */
function tables(named, extra = {}) {
  return {
    settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }].concat(named === undefined ? [] : [{ key: OWN.OWN_ID_KEY, value: named }]),
    teams: [{ team: 'NORTH ONE', zone: 'NORTH', gmo: 'DEMO GMO ONE', manager: 'DEMO MANAGER ONE', bike: null, team_code: TEAM }],
    roles: [
      { role: 'CUSTOMER SERVICE', tabs: ['dashboard', 'advreq', 'leavereq'] },
      { role: 'MANAGER', tabs: ['dashboard', 'advreq'], approver_role: 'GMO' },
      { role: 'GMO', tabs: ['dashboard', 'advreq', 'advappr'] },
      { role: 'OPERATIONS', tabs: ['dashboard', 'settings'] },                    // a role ticked for Settings: it can undo the rule, so the rule never asks it
      { role: 'FIELD OFFICER', tabs: ['followup', 'upload'] },
    ],
    access_codes: [
      { code: ADM, name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [], staff_id: null },
      { code: DESK, name: 'THE DESK', role: 'Customer Service', teams: [], tabs: ['upload'], staff_id: null },      // ONE code for every agent
      { code: MGR, name: 'DEMO MANAGER ONE', role: 'MANAGER', teams: ['NORTH ONE'], tabs: [], staff_id: null },
      { code: OPS, name: 'DEMO OPM ONE', role: 'OPERATIONS', teams: [], tabs: [], staff_id: null },
      { code: VIEW, name: 'THE VIEWER', role: 'AUDITOR', teams: [], tabs: [], staff_id: null },
      { code: MARKED, name: 'DEMO GMO ONE', role: 'GMO', teams: ['NORTH ONE'], tabs: [], staff_id: null },           // a code that itself holds the mark
    ],
    staff_registry: [
      { id: A1, name: 'DEMO AGENT ONE', role: 'Customer Service', zone: 'HQ', status: 'Active', phone: '0712000001', bank: 'DEMO BANK', account: '0150000011' },
      { id: A2, name: 'DEMO AGENT TWO', role: 'Call Centre', zone: 'HQ', status: 'Active', phone: '0712000002', bank: 'DEMO BANK', account: '0150000022' },
      { id: GONE, name: 'DEMO AGENT GONE', role: 'Customer Service', zone: 'HQ', status: 'Inactive', phone: '0712000009' },
      { id: ELSE, name: 'DEMO OFFICER ONE', role: 'Field Officer - NORTH ONE', zone: 'NORTH', status: 'Active', phone: '0712000005' },
      { id: MG, name: 'DEMO MANAGER ONE', role: 'Manager - NORTH ONE', zone: 'NORTH', status: 'Active', phone: '0712000003' },
    ],
    call_agents: [{ user_id: 'DESK', names: 'DEMO AGENT TWO' }],                // the roster customer service picked a name off until now
    call_users: [], call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [],
    demand_notices: [], loans: [], received_payments: [], audit_log: [], advance_requests: [], leave_requests: [], bundle_requests: [],
    ...extra,
  };
}
const book = (named, extra, opts) => { _clearWidgetCache(); return fakeDb(tables(named, extra), opts); };

function fakeRes() {
  const res = { statusCode: 200, body: null, setHeader() {}, status(c) { res.statusCode = c; return res; }, json(o) { res.body = o; return res; }, end() { return res; } };
  return res;
}
const dropMemos = () => { OWN.clearOwnIdCache(supabase); clearLinkRolesCache(supabase); clearSystemOpenCache(supabase); };
/** Drive a REAL endpoint handler once against a fake database standing in for the module's own client (the harness of test/link-gate.test.mjs), with the
    half-minute memos that are kept against that client dropped first and after, so one test's book never answers for the next. */
async function run(handler, db, req) {
  const orig = { from: supabase.from, rpc: supabase.rpc };
  supabase.from = db.from; supabase.rpc = db.rpc;
  dropMemos();
  try { const res = fakeRes(); await handler({ method: 'GET', headers: { 'user-agent': UA }, query: {}, ...req }, res); return res; }
  finally { supabase.from = orig.from; supabase.rpc = orig.rpc; dropMemos(); }
}
const me = (db, code) => run(meHandler, db, { query: { code, zone: '1', via: 'web' } });
const portal = (db, code, fn, args) => run(portalHandler, db, { method: 'POST', body: { code, fn, args: args || {}, via: 'web' } });
/** A database that remembers every table asked, so "no read was added" is a list and not a hope. */
function watched(db) { const asked = []; const from = db.from.bind(db); db.from = n => { asked.push(n); return from(n); }; return asked; }
const pair = (code, id) => code + OWN.OWN_ID_SEP + id;

/* ============================================================================================ the text a page sends */

test('THE CODE AND THE STAFF ID TRAVEL AS ONE TEXT: split at the LAST mark, the ID in capitals with no blanks; anything that is not "a code, the mark, an ID" is a code as it came', () => {
  const S = OWN.splitCred, J = OWN.joinCred;
  assert.deepEqual(S('ZQCS11'), { code: 'ZQCS11', id: '' });
  assert.deepEqual(S('ZQCS11~dcs/001/2026 '), { code: 'ZQCS11', id: 'DCS/001/2026' });
  assert.deepEqual(S(' ZQCS11 ~ dcs / 001 / 2026'), { code: 'ZQCS11', id: 'DCS/001/2026' }, 'blanks round either part are not part of it');
  assert.deepEqual(S('ZQ~GM1'), { code: 'ZQ', id: 'GM1' }, 'the text alone cannot say whether the mark is the code\'s own: the door asks the database (below)');
  assert.deepEqual(S('ZQ~GM1~dcs/001/2026'), { code: 'ZQ~GM1', id: 'DCS/001/2026' }, 'the LAST mark divides');
  for (const odd of ['~DCS/001/2026', 'ZQCS11~', 'ZQCS11~   ', '~', '', '   ']) assert.deepEqual(S(odd), { code: odd, id: '' }, JSON.stringify(odd) + ' is no pair: handed back untouched');
  for (const odd of [null, undefined, 0, 7, {}, ['a~b']]) assert.deepEqual(S(odd), { code: odd, id: '' }, 'not a text: handed back, never thrown on');
  assert.equal(J('ZQCS11', 'dcs/001/2026'), 'ZQCS11~DCS/001/2026');
  assert.equal(J(' ZQCS11 ', ' dcs / 001/2026 '), 'ZQCS11~DCS/001/2026');
  assert.equal(J('ZQCS11', ''), 'ZQCS11'); assert.equal(J('ZQCS11', null), 'ZQCS11'); assert.equal(J('ZQCS11', '   '), 'ZQCS11', 'no ID: the code alone, with no mark');
  assert.equal(J('', 'DCS/001/2026'), '', 'an ID with no code is nothing to send');
  for (const [c, i] of [['ZQCS11', A1], ['ZQ~GM1', A2], ['a b', 'x/1']]) assert.deepEqual(S(J(c, i)), { code: c, id: OWN.idKey(i) }, 'what is joined splits back');
  assert.equal(OWN.OWN_ID_SEP, '~'); assert.equal(/[A-Za-z0-9/]/.test(OWN.OWN_ID_SEP), false, 'the mark is no letter of a staff ID');
  assert.equal(encodeURIComponent('ZQCS11~DCS/001/2026'), 'ZQCS11~DCS%2F001%2F2026', 'and a URL carries the mark as it is');
});

test('THE ROW IN SETTINGS: a comma list or a JSON array, one for each role whatever its case, a dash or a blank is nobody, and the mark of a lost phone is never a role', () => {
  const P = OWN.parseOwnIdRoles;
  assert.deepEqual(P('Customer Service'), ['Customer Service']);
  assert.deepEqual(P('Customer Service, customer service ,CUSTOMER SERVICE'), ['Customer Service'], 'one for each role');
  assert.deepEqual(P('Customer Service; GMO\nMANAGER'), ['Customer Service', 'GMO', 'MANAGER']);
  assert.deepEqual(P(JSON.stringify(['Customer Service', 'GMO'])), ['Customer Service', 'GMO']);
  for (const none of ['', '   ', '-', ' - ', ',', '--, -', null, undefined]) assert.deepEqual(P(none), [], JSON.stringify(none) + ' names nobody');
  assert.deepEqual(P('SIMU IMEPOTEA, Customer Service'), ['Customer Service'], 'a lost phone\'s mark is never a role');
  assert.equal(OWN.ownIdRole(P('customer service'), 'Customer Service'), true); assert.equal(OWN.ownIdRole(P('customer service'), ' CUSTOMER SERVICE '), true);
  assert.equal(OWN.ownIdRole(P('customer service'), 'CUSTOMER SERVICES'), false, 'a role is compared whole, never by a part');
  assert.equal(OWN.ownIdRole([], 'Customer Service'), false); assert.equal(OWN.ownIdRole(P('GMO'), ''), false);
  assert.equal(OWN.OWN_ID_KEY, 'OWN_ID_ROLES');
});

test('THE WORDS A PERSON IS TOLD: Swahili first, each says what to do and sends them to their GMO or PMO Data (the owner, 29 Dec 2026); the refusal is a 401 that carries `needId`', () => {
  for (const w of [OWN.OWN_ID_BLANK, OWN.OWN_ID_UNKNOWN, OWN.OWN_ID_INACTIVE]) {
    const [sw, en] = w.split(' / ');
    assert.ok(sw && en, 'two languages: ' + w);
    assert.match(sw, /GMO wako au PMO Data/); assert.match(en, /check with your GMO or PMO Data/i);
    assert.equal(/permission|ruhusa/i.test(w), false, 'nothing of another rule\'s words');
  }
  assert.match(OWN.OWN_ID_BLANK, /Weka Staff ID yako/); assert.match(OWN.OWN_ID_BLANK, /Enter your staff ID/);
  // PMO Data's first name, as the owner typed it in Settings, is put in where a refusal is made (made-up name)
  const named = OWN.withPmoName(OWN.OWN_ID_BLANK, 'Demo');
  assert.match(named, /muulize GMO wako au PMO Data \(Demo\)\./); assert.match(named, /check with your GMO or PMO Data \(Demo\)\./);
  for (const blank of ['', '   ', null, undefined, '12345', '+255 700 000']) assert.equal(OWN.withPmoName(OWN.OWN_ID_BLANK, blank), OWN.OWN_ID_BLANK, 'nothing without a letter names anybody: ' + JSON.stringify(blank));
  const e = new OWN.OwnIdError('unknown');
  assert.equal(e.status, 401); assert.equal(e.needId, true); assert.equal(e.message, OWN.OWN_ID_UNKNOWN); assert.equal(e.why, 'unknown');
  assert.equal(new OWN.OwnIdError('no-such-reason').message, OWN.OWN_ID_BLANK, 'an unknown reason still says something a person can act on');
});

/* ============================================================================================ nobody named */

test('NOBODY NAMED (the default) CHANGES NOTHING: the shared code signs in alone exactly as before, at the sign-in, at a portal door and at HOPE Calls; the answers carry nothing new', async () => {
  for (const named of [undefined, '', '-', 'MANAGER']) {                  // no row; an empty row; a dash; another role named
    const db = book(named);
    let r = await me(db, DESK);
    assert.equal(r.statusCode, 200, JSON.stringify(named) + ': ' + JSON.stringify(r.body)); assert.equal(r.body.name, 'THE DESK'); assert.equal('ownId' in r.body, false);
    r = await portal(db, DESK, 'advRequestPage', {});
    assert.equal(r.statusCode, 200, JSON.stringify(r.body)); assert.equal(r.body.pick, 'cs', 'customer service still picks a name off its roster, as before');
    assert.deepEqual(r.body.staff.map(s => s.name), ['DEMO AGENT TWO']);
    const reg = await callApi(db, 'api_callRegister', ['dev-a', '', '', DESK, '0788000111', '', ''], NOW);
    assert.equal(reg.ok, true); assert.equal('ownId' in reg, false, 'HOPE Calls signs the code in with no staff ID, as before');
  }
  // and a staff ID typed after a code whose role is NOT named does no harm: the code signs in, the ID is let go, the page is told nothing new
  const db = book('-');
  const r = await me(db, pair(MGR, MG));
  assert.equal(r.statusCode, 200); assert.equal(r.body.name, 'DEMO MANAGER ONE'); assert.equal('ownId' in r.body, false);
  assert.equal(db._dump('access_codes').find(c => c.code === MGR).staff_id, null, 'and nothing is linked by it');
});

/* ============================================================================================ the rule at the portal's doors */

test('A NAMED ROLE IS REFUSED WITHOUT ITS OWN STAFF ID, at the sign-in and at every portal door: no ID, one HR does not hold, one HR has switched off; with a good one it is in, and the page is told', async () => {
  for (const named of ['Customer Service', ' customer service ', 'GMO, CUSTOMER SERVICE', JSON.stringify(['Customer Service'])]) {
    const db = book(named);
    for (const [code, words] of [[DESK, OWN.OWN_ID_BLANK], [pair(DESK, NOPE), OWN.OWN_ID_UNKNOWN], [pair(DESK, GONE), OWN.OWN_ID_INACTIVE]]) {
      for (const r of [await me(db, code), await portal(db, code, 'advRequestPage', {}), await run(dashboardHandler, db, { query: { code, via: 'web' } })]) {
        assert.equal(r.statusCode, 401, named + ' / ' + code + ': ' + JSON.stringify(r.body));
        assert.deepEqual(r.body, { ok: false, error: words, needId: true });
      }
    }
    for (const typed of [A1, 'dcs/001/2026', ' dcs / 001 / 2026 ']) {
      const r = await me(db, pair(DESK, typed));
      assert.equal(r.statusCode, 200, JSON.stringify(r.body));
      assert.equal(r.body.ownId, true, 'the page is told this sign-in is by the person\'s own staff ID, so it keeps the pair');
      assert.equal(r.body.name, 'DEMO AGENT ONE', 'and the name beside the sign-in is the PERSON\'s, as HR holds it');
      assert.equal(r.body.role, 'Customer Service');
      assert.equal(JSON.stringify(r.body).includes(A1), false, 'the answer never repeats the staff ID');
    }
    assert.equal((await portal(db, pair(DESK, A1), 'advRequestPage', {})).statusCode, 200);
  }
});

test('WHO THE SHARED CODES\' RULE NEVER ASKS: whoever can open Settings (the admin, a role ticked for it, a view-only code), a team\'s code, a lost phone\'s code; and every other role beside a named one', async () => {
  // every role of the book is named, so only the rule's own exemptions can explain a sign-in that goes through
  const all = 'ADMIN, Customer Service, MANAGER, OPERATIONS, AUDITOR, GMO, FIELD OFFICER, ' + LP.LOST_ROLE;
  const db = book(all, { access_codes: tables().access_codes.concat([{ code: 'ZQLOST', name: 'DEMO GMO TWO' + LP.LOST_MARK, role: LP.LOST_ROLE, teams: [], tabs: [], staff_id: null }]) });
  for (const [who, code] of [['the admin', ADM], ['a role ticked for Settings', OPS], ['a view-only code', VIEW]]) {
    const r = await me(db, code);
    assert.equal(r.statusCode, 200, who + ': ' + JSON.stringify(r.body)); assert.equal('ownId' in r.body, false, who + ' is not marked either');
  }
  let r = await me(db, TEAM);
  assert.equal(r.statusCode, 200, 'a team\'s code: ' + JSON.stringify(r.body)); assert.equal('ownId' in r.body, false);
  r = await me(db, pair(TEAM, ELSE));
  assert.equal(r.statusCode, 200, 'a team\'s code with a staff ID typed after it still signs in as the team\'s: ' + JSON.stringify(r.body)); assert.equal('ownId' in r.body, false);
  r = await me(db, 'ZQLOST');
  assert.equal(r.statusCode, 200, 'a lost phone\'s code is answered before the rule, as before it'); assert.equal(r.body.needId, undefined);
  // the roles that ARE asked, in the same book
  for (const code of [DESK, MGR, MARKED]) assert.equal((await me(db, code)).body.needId, true, code + ' is asked');
  // and with one role named, the role beside it is not asked
  const one = book('Customer Service');
  for (const code of [MGR, MARKED, ADM, OPS, VIEW, TEAM]) { const x = await me(one, code); assert.equal(x.statusCode, 200, code + ': ' + JSON.stringify(x.body)); assert.equal('ownId' in x.body, false); }
  assert.equal(OWN.ownIdAsked({ role: 'Customer Service', tabs: ['dashboard'] }), true);
  for (const u of [null, { role: 'X', tabs: ['settings'] }, { role: 'X', tabs: [], lost: true }, { role: LP.LOST_ROLE, tabs: [] }]) assert.equal(OWN.ownIdAsked(u), false, JSON.stringify(u));
  assert.equal(OWN.ownIdAsked({ role: 'X', tabs: [], teamCode: true }), true, 'a team\'s code can be asked by the second rule (Part 357), never by the first');
});

test('A CODE THAT ITSELF HOLDS THE MARK SIGNS IN AS BEFORE: the whole text is tried as a code first, in ONE read; the part before the mark only when no code is the whole text', async () => {
  const db = book('-');
  const asked = watched(db);
  const u = await AUTH.authCode(MARKED, db);
  assert.equal(u.name, 'DEMO GMO ONE'); assert.equal(u.code, MARKED); assert.equal('typedId' in u, false, 'nothing after the mark was a staff ID: it is the code');
  assert.deepEqual(asked.filter(n => n === 'access_codes'), ['access_codes'], 'one read of the codes, as a sign-in always made');
  asked.length = 0;
  const v = await AUTH.authCode(pair(MARKED, A1), db);
  assert.equal(v.code, MARKED); assert.equal(v.typedId, A1, 'the same code with a staff ID after it');
  assert.deepEqual(asked.filter(n => n === 'access_codes'), ['access_codes'], 'still one read: both candidates in it');
  asked.length = 0;
  const w = await AUTH.authCode(pair(DESK, 'dcs/001/2026'), db);
  assert.equal(w.code, DESK, 'the user is the CODE\'s: its name, its role, and the code itself, never the pair'); assert.equal(w.typedId, A1); assert.equal(w.name, 'THE DESK');
  assert.deepEqual(asked.filter(n => n === 'access_codes'), ['access_codes']);
  // a plain code takes the path it always took: no pair, no second candidate
  asked.length = 0;
  const p = await AUTH.authCode(DESK, db);
  assert.equal(p.code, DESK); assert.equal('typedId' in p, false);
  assert.deepEqual(asked.filter(n => n === 'access_codes'), ['access_codes']);
  await assert.rejects(() => AUTH.authCode(pair('NOSUCH', A1), db), e => e.status === 401 && /Invalid access code/.test(e.message), 'a wrong code with an ID after it is a wrong code');
  await assert.rejects(() => AUTH.authCode('NOSUCH', db), e => e.status === 401);
  // typed in another case, the pair still finds the code (the case-blind look every sign-in falls back to)
  const c = await AUTH.authCode(pair(DESK.toLowerCase(), A1), db);
  assert.equal(c.code, DESK); assert.equal(c.typedId, A1);
  // a lost phone's code never carries a typed ID, whatever came after it
  const lostDb = book('-', { access_codes: [{ code: 'ZQLOST', name: 'X' + LP.LOST_MARK, role: LP.LOST_ROLE, teams: [], tabs: [], staff_id: null }] });
  const l = await AUTH.authCode(pair('ZQLOST', A1), lostDb);
  assert.equal(l.lost, true); assert.equal('typedId' in l, false);
});

test('A TABLE THAT WILL NOT ANSWER REFUSES NOBODY: Settings down is "nobody named"; HR\'s list down lets the person in under the code\'s name, marked with what they typed', async () => {
  const noSettings = book('Customer Service');
  const real = noSettings.from.bind(noSettings);
  noSettings.from = n => { if (n === 'settings') throw new Error('down'); return real(n); };
  assert.deepEqual(await OWN.ownIdRoles(noSettings, NOW), [], 'a read that throws names nobody');
  const user = { code: DESK, name: 'THE DESK', role: 'Customer Service', teams: null, tabs: ['dashboard'] };
  assert.equal(await OWN.requireOwnId(noSettings, { ...user }, NOW + 60000) !== null, true, 'and nobody is refused by it');
  const errRow = fakeDb(tables('Customer Service'), { missingTables: ['settings'] });
  assert.deepEqual(await OWN.ownIdRoles(errRow, NOW), [], 'a read that comes back as an error names nobody too');
  // HR's list will not answer: the person is not refused, is marked with what they typed, and carries no name from HR
  const noHr = book('Customer Service');
  const real2 = noHr.from.bind(noHr);
  noHr.from = n => { if (n === 'staff_registry') throw new Error('down'); return real2(n); };
  const got = await OWN.requireOwnId(noHr, { ...user, typedId: 'dcs/001/2026' }, NOW);
  assert.equal(got.ownId, A1); assert.equal('person' in got, false);
  assert.equal(await OWN.ownIdPerson(noHr, A1, NOW), null, 'not known is never "unknown"');
  await assert.rejects(() => OWN.requireOwnId(noHr, { ...user }, NOW), e => e.needId === true && e.message === OWN.OWN_ID_BLANK, 'but no ID at all is refused whatever HR\'s list is doing: nothing was typed');
});

test('WHAT THE RULE COSTS A DOOR: one small Settings read, kept half a minute; a named role\'s person, one registry row by its key, kept half a minute; a refusal is asked again', async () => {
  const db = book('Customer Service');
  const asked = watched(db);
  const mgr = { code: MGR, name: 'DEMO MANAGER ONE', role: 'MANAGER', teams: ['NORTH ONE'], tabs: ['dashboard'] };
  const desk = id => ({ code: DESK, name: 'THE DESK', role: 'Customer Service', teams: null, tabs: ['dashboard'], typedId: id });
  await OWN.requireOwnId(db, { ...mgr }, NOW);
  assert.deepEqual(asked, ['settings'], 'a role that is not named: the Settings row and nothing else');
  await OWN.requireOwnId(db, { ...mgr }, NOW + 29000);
  assert.deepEqual(asked, ['settings'], 'and not again inside the half minute');
  await OWN.requireOwnId(db, desk(A1), NOW + 1000);
  assert.deepEqual(asked, ['settings', 'staff_registry'], 'a named role: one registry row');
  await OWN.requireOwnId(db, desk(A1), NOW + 2000);
  assert.deepEqual(asked, ['settings', 'staff_registry'], 'kept half a minute for the same person');
  await assert.rejects(() => OWN.requireOwnId(db, desk(NOPE), NOW + 3000), e => e.message === OWN.OWN_ID_UNKNOWN);
  await assert.rejects(() => OWN.requireOwnId(db, desk(NOPE), NOW + 4000), e => e.message === OWN.OWN_ID_UNKNOWN);
  assert.deepEqual(asked.slice(2), ['staff_registry', 'staff_registry'], 'a refusal is never kept: HR may have just put it right');
  await OWN.requireOwnId(db, { ...mgr }, NOW + 31000);
  assert.deepEqual(asked.filter(n => n === 'settings').length, 2, 'past the half minute the row is asked again');
  // whoever is never asked reads NOTHING
  const none = book('Customer Service'); const askedNone = watched(none);
  for (const u of [{ role: 'ADMIN', tabs: ['settings'] }, { role: LP.LOST_ROLE, tabs: [], lost: true }]) await OWN.requireOwnId(none, u, NOW);
  assert.deepEqual(askedNone, []);
  // a team's code is asked only by the second rule (Part 357): with the switch off it costs the one Settings memo the others share and is not refused
  const teamBook = book('Customer Service'); const askedTeam = watched(teamBook);
  await OWN.requireOwnId(teamBook, { role: 'FIELD OFFICER', tabs: [], teamCode: true }, NOW);
  await OWN.requireOwnId(teamBook, { role: 'FIELD OFFICER', tabs: [], teamCode: true }, NOW + 1000);
  assert.deepEqual(askedTeam, ['settings']);
  // a row the caller has just read is taken as read (the place that may not add a read: call-core.js idRulesAtFault_)
  const known = book('-'); const askedKnown = watched(known);
  assert.deepEqual(OWN.ownIdRulesKnown(known, 'Customer Service', null, null, NOW).roles, ['Customer Service']);
  assert.deepEqual(await OWN.ownIdRoles(known, NOW + 5), ['Customer Service']); assert.deepEqual(askedKnown, [], 'nothing was read for it');
  OWN.clearOwnIdCache(known);
  assert.deepEqual(await OWN.ownIdRoles(known, NOW + 6), [], 'and the setter drops it');
});

test('/api/upload IS NOT ASKED AT ALL, AND NEITHER ARE THE INSTALLED APP\'S OWN BACKGROUND REQUESTS: a named role uploads and reports as before, with the same trips as with nobody named', async () => {
  const body = { code: DESK, type: 'no-such-type', rows: [] };
  const tripsOf = async named => {
    const db = book(named); const asked = watched(db);
    const r = await run(uploadHandler, db, { method: 'POST', body });
    return { status: r.statusCode, err: String(r.body && r.body.error), asked };
  };
  const none = await tripsOf('-'), some = await tripsOf('Customer Service');
  assert.equal(some.status, 400); assert.match(some.err, /No data rows found/, 'it got PAST the sign-in to the upload\'s own check of the file: ' + some.err);
  assert.deepEqual(some.asked, none.asked, 'the same reads with the role named as with nobody named');
  // a kept pair uploads too: the staff ID after the code is let go with no read
  const withId = await (async () => { const db = book('Customer Service'); const asked = watched(db); const r = await run(uploadHandler, db, { method: 'POST', body: { ...body, code: pair(DESK, A1) } }); return { status: r.statusCode, err: String(r.body && r.body.error), asked }; })();
  assert.equal(withId.status, 400); assert.match(withId.err, /No data rows found/);
  assert.equal(withId.asked.length, none.asked.length, 'and makes no more trips for it');
  assert.equal(withId.asked.includes('staff_registry'), false, 'HR\'s list is not read by an upload');
  // the app's background requests (its alert poller, its position, its month strip): the code alone, with the role named
  const up = rd('api/upload.js').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(/await gatedUser\(/.test(up) && !/gatedUserVia|requireOwnId|own-id/.test(up), 'the upload keeps the gate that does not ask');
  for (const fn of ['pushPending', 'officerBeat', 'monthStrip']) {
    const db = book('Customer Service');
    const r = await run(portalHandler, db, { method: 'POST', headers: { 'user-agent': 'Dalvik/2.1.0 (Linux; U; Android 13)' }, body: { code: DESK, fn, args: { since: 0, lat: -6.8, lng: 39.2 } } });
    assert.notEqual(r.statusCode, 401, fn + ' is not turned away for having no staff ID: ' + JSON.stringify(r.body));
    assert.equal(r.body.needId, undefined, fn);
  }
});

/* ============================================================================================ HOPE Calls' sign-in */

const signIn = (db, code, staffId, dev = 'dev-1', phone = '0788000111') => callApi(db, 'api_callRegister', [dev, '', '', code, phone, '', staffId], NOW);
const refused = (p, words) => assert.rejects(() => p, e => String(e.message) === words, words);

test('HOPE CALLS\' SIGN-IN, A NAMED ROLE: no staff ID, one HR does not hold or one HR switched off is refused in the rule\'s words and NOTHING is written; a good one signs in, on the HANDSET\'s row only', async () => {
  for (const [typed, words] of [['', OWN.OWN_ID_BLANK], [NOPE, OWN.OWN_ID_UNKNOWN], [GONE, OWN.OWN_ID_INACTIVE]]) {
    const db = book('Customer Service');
    await refused(signIn(db, DESK, typed), words);
    assert.equal(db._dump('call_users').length, 0, 'no handset was registered');
    assert.equal(db._dump('access_codes').some(c => c.staff_id), false, 'and no code was given an ID');
  }
  const db = book('Customer Service');
  const r1 = await signIn(db, DESK, ' dcs/001/2026', 'dev-1', '0788000111');
  assert.equal(r1.ok, true); assert.equal(r1.ownId, A1, 'the answer says which staff ID it was, as HR holds it'); assert.equal(r1.name, 'THE DESK', 'the handset\'s name stays the code\'s (Part 242)');
  const r2 = await signIn(db, DESK, A2, 'dev-2', '0788000222');
  assert.equal(r2.ok, true); assert.equal(r2.ownId, A2);
  const sets = db._dump('call_users');
  assert.deepEqual(sets.map(u => [u.device_id, u.staff_id]).sort(), [['dev-1', A1], ['dev-2', A2]], 'two agents, one code: each handset carries its own person\'s ID');
  assert.equal(db._dump('access_codes').find(c => c.code === DESK).staff_id, null, 'THE SHARED CODE IS NEVER GIVEN ONE PERSON\'S STAFF ID');
  assert.equal(db._dump('access_codes').some(c => c.staff_id), false);
  assert.equal(JSON.stringify(r1).includes(DESK), false, 'and the answer carries no code');
  // an ID that is another ROLE's on HR still signs in here: the sign-in proves the person, and the request screens say what they may file for
  assert.equal((await signIn(db, DESK, ELSE, 'dev-3', '0788000333')).ownId, ELSE);
});

test('HOPE CALLS\' SIGN-IN, EVERYBODY ELSE: a role that is not named is linked and refused exactly as before, the admin and a role ticked for Settings are never asked, and a named role beside them changes none of it', async () => {
  const db = book('Customer Service');
  // a manager types a good ID: linked to the code, as since Part 291, and told nothing new
  const m = await signIn(db, MGR, MG, 'dev-m', '0788000444');
  assert.equal(m.ok, true); assert.equal('ownId' in m, false);
  assert.equal(db._dump('access_codes').find(c => c.code === MGR).staff_id, MG, 'a code that is one person\'s is linked');
  // whoever can open Settings, in a book where THEIR role is named too
  const all = book('ADMIN, OPERATIONS, Customer Service');
  for (const [code, dev, phone] of [[ADM, 'dev-ad', '0788000555'], [OPS, 'dev-op', '0788000666']]) {
    const r = await signIn(all, code, '', dev, phone);
    assert.equal(r.ok, true, code + ' signs in with no staff ID'); assert.equal('ownId' in r, false);
  }
  // nobody named: the shared code signs in alone, and a staff ID typed on it is handled as it was before the rule (the personal-link path, which tests the name)
  const off = book('-');
  assert.equal((await signIn(off, DESK, '', 'dev-x', '0788000777')).ok, true);
});

test('HOPE CALLS\' SIGN-IN NEVER GOES DOWN OVER IT, AND READS NO MORE THAN IT DID: Settings down refuses nobody; the refusal path makes ONE Settings query; a named role\'s good ID reads Settings once and writes no link', async () => {
  const down = book('Customer Service');
  const real = down.from.bind(down);
  down.from = n => { if (n === 'settings') throw new Error('down'); return real(n); };
  assert.equal((await signIn(down, DESK, '', 'dev-1', '0788000111')).ok, true, 'no ID, and Settings will not answer: signed in, as before the rule');
  // the refusal: ONE settings query, which is the one a failing leader sign-in has made since Part 291
  const db = book('Customer Service'); const asked = watched(db);
  await refused(signIn(db, DESK, ''), OWN.OWN_ID_BLANK);
  assert.equal(asked.filter(n => n === 'settings').length, 1, asked.join(','));
  assert.equal(asked.includes('staff_registry'), false, 'nothing typed: HR\'s list is not even read');
  // a good ID: one Settings read (the memo), the one registry row a manager\'s sign-in reads, and NO write to the codes
  const ok = book('Customer Service'); const askedOk = watched(ok);
  const writes = []; const from = ok.from.bind(ok);
  ok.from = n => { const q = from(n); if (n === 'access_codes') { const upd = q.update.bind(q); q.update = (...a) => { writes.push(a); return upd(...a); }; } return q; };
  assert.equal((await signIn(ok, DESK, A1)).ownId, A1);
  assert.equal(askedOk.filter(n => n === 'settings').length, 1, askedOk.join(','));
  assert.equal(askedOk.filter(n => n === 'staff_registry').length, 1);
  assert.deepEqual(writes, [], 'the code is not written');
  // boot, the lists and the sync never ask the rule: the Settings row is not among what boot reads
  const core = rd('api/_lib/call-core.js');
  const bootKeys = core.match(/const BOOT_KEYS = \[[^\]]*\]/)[0];
  assert.equal(/OWN_ID/.test(bootKeys), false, 'the row does not ride boot');
  const uses = core.split('\n').filter(l => /sharedCode_\(|ownIdRoles\(|ownIdRules\(/.test(l) && !/^\s*(\/\/|\*|\/\*)/.test(l) && !/^async function sharedCode_/.test(l)).length;
  // FIVE since handbook Part 342 (was four): the fifth is the HR card that follows the code (card-follows-code.js), which must know whether the code is one several
  // people share before it rewrites anybody's card. It is handed over as a function and asked ONLY where a card is about to be written: the sign-ins counted above
  // (nothing typed, a good ID with a card already in line) still read Settings once and no more, which the three counts above hold.
  // SIX since handbook Part 357: the officer's switch to the system also asks (from the same half-minute memo) whether everybody signs in with a staff ID.
  assert.equal(uses, 6, 'the rule is asked in six places of the call door and no more: inside sharedCode_ itself, before a link is written, where a sign-in is about to fail, at the switch (an officer\'s handset and a leader\'s), and where a card is about to be rewritten');
  assert.ok(core.includes('known: ownIdKept ? true : () => sharedCode_(db, u, nowMs) }'), 'the fifth is a function, asked only where a card is about to be written');
});

test('THE SWITCH FROM HOPE CALLS TO THE SYSTEM HANDS THE PAIR ACROSS for a shared code\'s handset, and only for it: the code alone for a role that is not named or a handset with no staff ID', async () => {
  const db = book('Customer Service');
  await signIn(db, DESK, A1, 'dev-1', '0788000111');
  await signIn(db, MGR, MG, 'dev-m', '0788000444');
  let r = await callApi(db, 'api_portalCode', ['dev-1'], NOW);
  assert.deepEqual(r, { ok: true, code: pair(DESK, A1), kind: 'access' }, 'the code and the staff ID this handset signed in with');
  r = await callApi(db, 'api_portalCode', ['dev-m'], NOW);
  assert.deepEqual(r, { ok: true, code: MGR, kind: 'access' }, 'a manager\'s handset carries a staff ID too, and is handed the code alone: its role is not named');
  // the pair it was handed opens the system, and the code alone does not
  assert.equal((await me(db, pair(DESK, A1))).statusCode, 200); assert.equal((await me(db, DESK)).body.needId, true);
  // a handset of the same code from BEFORE the rule (no staff ID on its row) is handed the code alone, and the system's sign-in asks
  const old = book('Customer Service', { call_users: [{ user_id: 'U9', name: 'THE DESK', team: null, role: 'Customer Service', is_leader: true, leader_teams: null, device_id: 'dev-old', phone: '788000999', staff_id: null, active: true }] });
  const askedOld = watched(old);
  r = await callApi(old, 'api_portalCode', ['dev-old'], NOW);
  assert.deepEqual(r, { ok: true, code: DESK, kind: 'access' });
  assert.equal(askedOld.includes('settings'), false, 'and nothing is read of the rule for a handset that carries no staff ID');
});

/* ============================================================================================ the request screens */

test('THE REQUEST SCREENS KNOW THE PERSON AND SEND NO LIST OF NAMES: a locked name, their own details, their own history; the request is filed for them whatever the form sent', async () => {
  const db = book('Customer Service', { advance_requests: [
    { id: 'a1-old', submitted_at: '2026-11-10T08:00:00Z', staff_id: A1, staff_name: 'DEMO AGENT ONE', zone: null, app_date: '2026-11-10', amount: 50000, approval: 'Approved', req_role: 'Customer Service' },
    { id: 'a2-old', submitted_at: '2026-11-11T08:00:00Z', staff_id: A2, staff_name: 'DEMO AGENT TWO', zone: null, app_date: '2026-11-11', amount: 50000, approval: 'Approved', req_role: 'Customer Service' },
  ] });
  let r = await portal(db, pair(DESK, A1), 'advRequestPage', { staffId: A2, staffName: 'DEMO AGENT TWO' });        // the form names a colleague: the sign-in decides
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  const page = r.body;
  assert.equal(page.mine, true); assert.equal(page.mineBy, 'own'); assert.equal(page.pick, null); assert.equal(page.mineWhy, null);
  assert.deepEqual(page.chosen, { id: A1, name: 'DEMO AGENT ONE', role: 'Customer Service', zone: 'HQ' });
  assert.deepEqual(page.staff, [], 'NO LIST OF NAMES: the "pick your name" list is gone for a person who signed in with their own staff ID');
  assert.deepEqual(page.myHistory.map(x => x.id), ['a1-old'], 'their own requests, and not the colleague\'s');
  assert.deepEqual(page.mineData, { bank: 'DEMO BANK', accountLast4: '0011', hasAccount: true });
  assert.equal(JSON.stringify(page).includes('0150000011'), false, 'the account number never leaves the server in full');
  // the roster's agent (HR calls her role something else): on the roster, so the code may file for her
  r = await portal(db, pair(DESK, A2), 'advRequestPage', {});
  assert.equal(r.body.mine, true); assert.equal(r.body.mineBy, 'own'); assert.equal(r.body.chosen.id, A2);
  // a staff ID that is real and Active but is neither this role's on HR nor on the roster: in, and told why they cannot ask here; still no list
  r = await portal(db, pair(DESK, ELSE), 'advRequestPage', {});
  assert.equal(r.statusCode, 200); assert.equal(r.body.mine, false); assert.equal(r.body.mineWhy, 'roster'); assert.equal(r.body.pick, null); assert.deepEqual(r.body.staff, []);
  assert.ok(r.body.mineNote, 'the reason is said in words');
  await assertRefusedToFile(db, pair(DESK, ELSE));
  // filing: for the proved person, whatever the form sent
  r = await portal(db, pair(DESK, A1), 'advRequest', { staffId: A2, staffName: 'DEMO AGENT TWO', amount: 50000 });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  const filed = db._dump('advance_requests').filter(x => !/-old$/.test(x.id));
  assert.equal(filed.length, 1); assert.equal(filed[0].staff_id, A1); assert.equal(filed[0].staff_name, 'DEMO AGENT ONE', 'filed for the person who signed in, not the name the form sent');
  // minutes and MB, and leave: the same person, proved the same way
  r = await portal(db, pair(DESK, A1), 'bundleMine', { staffId: A2 });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body)); assert.equal(r.body.proved, 'own'); assert.equal(r.body.who.id, A1); assert.equal(r.body.pick, null);
  r = await portal(db, pair(DESK, A1), 'leaveRequestPage', { staffId: A2 });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body)); assert.equal(r.body.mine, true); assert.equal(r.body.mineBy, 'own'); assert.deepEqual(r.body.staff, []);
});
async function assertRefusedToFile(db, code) {
  const before = db._dump('advance_requests').length;
  const r = await portal(db, code, 'advRequest', { staffId: A1, staffName: 'DEMO AGENT ONE', amount: 50000 });
  assert.notEqual(r.statusCode, 200, 'a person the code may not file for files nothing, whatever the form sent: ' + JSON.stringify(r.body));
  assert.equal(db._dump('advance_requests').length, before);
}

test('THE REQUEST SCREENS, ANOTHER NAMED ROLE: the record HR holds for the staff ID must be of the code\'s role and zone; and a shared sign-in can never save a staff ID on its code', async () => {
  // MANAGER named (a made-up arrangement: several managers on one code)
  const db = book('MANAGER', { roles: tables().roles });
  let r = await portal(db, pair(MGR, MG), 'advRequestPage', {});
  assert.equal(r.statusCode, 200, JSON.stringify(r.body)); assert.equal(r.body.mine, true); assert.equal(r.body.mineBy, 'own'); assert.equal(r.body.chosen.id, MG);
  r = await portal(db, pair(MGR, ELSE), 'advRequestPage', {});
  assert.equal(r.body.mine, false, 'a field officer\'s staff ID on the managers\' code is not a manager'); assert.equal(r.body.mineWhy, 'roster');
  r = await portal(db, pair(MGR, A1), 'advRequestPage', {});
  assert.equal(r.body.mine, false, 'and neither is a record of another role in another zone');
  // the Dashboard's "My Staff ID" function refuses a shared sign-in: a shared code never carries one person's staff ID
  const user = { code: MGR, name: 'DEMO MANAGER ONE', role: 'MANAGER', teams: ['NORTH ONE'], tabs: ['dashboard', 'advreq'], ownId: MG, person: { id: MG, name: 'DEMO MANAGER ONE' } };
  await assert.rejects(() => portalApi(db, user, 'leaderStaffIdSet', { staffId: MG }, NOW), e => e.status === 400 && /shared by several people/.test(e.message));
  assert.equal(db._dump('access_codes').find(c => c.code === MGR).staff_id, null, 'nothing was written on the code');
});

/* ============================================================================================ Settings, and the record */

test('THE SETTINGS ROW: a name that is no role is refused BY NAME and nothing is saved; a real role is saved in any case and takes effect at the very next sign-in; emptied, nobody is asked again', async () => {
  const db = book(undefined);
  const ADMIN = { code: ADM, name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'dashboard'], allTabs: true };
  await assert.rejects(() => portalApi(db, ADMIN, 'settingSet', { key: OWN.OWN_ID_KEY, value: 'Customer Service, Custmer Servce' }, NOW),
    e => e.status === 400 && /Custmer Servce/.test(e.message) && /Nothing was saved/.test(e.message) && /Hakuna kilichohifadhiwa/.test(e.message));
  assert.equal(db._dump('settings').some(s => s.key === OWN.OWN_ID_KEY), false, 'nothing was saved');
  assert.equal((await OWN.ownIdRoles(db, NOW)).length, 0);
  await portalApi(db, ADMIN, 'settingSet', { key: OWN.OWN_ID_KEY, value: 'customer service' }, NOW);
  assert.equal(db._dump('settings').find(s => s.key === OWN.OWN_ID_KEY).value, 'customer service');
  assert.deepEqual(await OWN.ownIdRoles(db, NOW), ['customer service'], 'the save drops the memo: the server that saved it knows at once');
  await assert.rejects(() => OWN.requireOwnId(db, { code: DESK, name: 'THE DESK', role: 'Customer Service', teams: null, tabs: ['dashboard'] }, NOW), e => e.needId === true);
  // a dash, or an empty row: nobody
  for (const none of ['-', '']) {
    await portalApi(db, ADMIN, 'settingSet', { key: OWN.OWN_ID_KEY, value: none }, NOW);
    assert.deepEqual(await OWN.ownIdRoles(db, NOW), []);
  }
  // nobody but a holder of Settings saves it, and a view-only code never does
  await assert.rejects(() => portalApi(db, { code: MGR, name: 'DEMO MANAGER ONE', role: 'MANAGER', teams: ['NORTH ONE'], tabs: ['dashboard'] }, 'settingSet', { key: OWN.OWN_ID_KEY, value: 'MANAGER' }, NOW), e => e.status === 403);
  await assert.rejects(() => portalApi(db, { ...ADMIN, readOnly: true }, 'settingSet', { key: OWN.OWN_ID_KEY, value: 'MANAGER' }, NOW), e => e.status === 403);
  // the field is on the Settings card that already says who signs in with a staff ID, and says what an empty row means
  const admin = rd('public/mod/admin.js');
  const card = admin.slice(admin.indexOf("id:'callStaffId'"), admin.indexOf("id:'recommendations'"));
  assert.ok(/key:'CALL_ID_ROLES'/.test(card) && /key:'OWN_ID_ROLES'/.test(card), 'one card, two rows');
  const field = card.slice(card.indexOf("key:'OWN_ID_ROLES'"));
  assert.match(field, /dflt:''/, 'empty by default: nobody is kept out before their staff IDs are given');
  assert.match(field, /Wazi = hakuna mtu/); assert.match(field, /Blank = nobody/); assert.match(field, /CUSTOMER SERVICE/); assert.match(field, /AFTER you have given them their staff IDs/);
});

test('THE RECORD OF WHAT WAS CHANGED NAMES THE PERSON: HR\'s name for the staff ID first, the code\'s own name after it in brackets; every other sign-in is recorded as before', async () => {
  const db = book('Customer Service');
  const r = await portal(db, pair(DESK, A1), 'advRequest', { amount: 50000 });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  const line = db._dump('audit_log').find(x => x.action === 'advRequest');
  assert.ok(line, 'the request is on the record');
  assert.equal(line.actor_name, 'DEMO AGENT ONE (THE DESK)'); assert.equal(line.actor_role, 'Customer Service'); assert.equal(line.actor_code, DESK, 'the code as it is, never the pair');
  const src = rd('api/_lib/audit.js');
  assert.match(src, /const typed = user && \(user\.ownId \|\| \(user\.teamCode && user\.staffId\)\);/);
  assert.match(src, /const who = typed \? \(\(user\.person && user\.person\.name\) \|\| typed\) \+ ' \(' \+ \(user\.name \|\| ''\) \+ '\)' : \(user && user\.name\);/);
  assert.match(src, /actor_name: short\(who\),/);
});

/* ============================================================================================ the pages */

/** The Staff ID box of public/brand.js, RUN on a stand-in page: one sign-in box (optionally inside the wrapper the masking puts round it), a device store. */
function page({ wrapped = false, marked = false, late = null, margin = null } = {}) {
  class El {
    constructor(tag) { this.tagName = tag; this.kids = []; this.parentNode = null; this.attrs = {}; this.style = {}; this.value = ''; this.className = ''; this.focused = 0; this.textContent = ''; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; }
    appendChild(k) { k.parentNode = this; this.kids.push(k); return k; }
    insertBefore(k, ref) { k.parentNode = this; const i = ref ? this.kids.indexOf(ref) : -1; if (i < 0) this.kids.push(k); else this.kids.splice(i, 0, k); return k; }
    get nextSibling() { const p = this.parentNode; return p ? (p.kids[p.kids.indexOf(this) + 1] || null) : null; }
    get firstChild() { return this.kids[0] || null; }
    focus() { this.focused++; }
    setSelectionRange() {}
  }
  const form = new El('div'), code = new El('input'), button = new El('button');
  code.className = 'inp'; code.setAttribute('data-own-id', '');
  if (wrapped) { const wrap = new El('span'); form.appendChild(wrap); wrap.appendChild(code); code.setAttribute('data-secret-on', '1'); } else form.appendChild(code);
  form.appendChild(button);
  const store = new Map(marked ? [['hopeIdAsk', '1']] : []);
  const win = { hopeIdBody: late };
  if (margin != null) win.getComputedStyle = () => ({ marginBottom: margin });      // what the page's own style sheet leaves under its code box
  const ctx = vm.createContext({
    window: win,
    document: { readyState: 'complete', querySelector: sel => (sel === 'input[data-own-id]' ? code : null), createElement: t => new El(t), addEventListener() {} },
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); }, removeItem: k => { store.delete(k); } },
  });
  const brand = rd('public/brand.js');
  const a = brand.indexOf('/* HOPEId:begin'), b = brand.indexOf('/* HOPEId:end */');
  assert.ok(a > 0 && b > a, 'the block is marked in brand.js');
  vm.runInContext(brand.slice(a, b), ctx);
  const box = () => { const at = wrapped ? code.parentNode : code; const n = at.nextSibling; return n && n.getAttribute && n.getAttribute('data-own-id-box') ? n : null; };
  return { H: win.HOPEId, win, form, code, button, store, box, idInput: () => (box() ? box().firstChild : null) };
}

test('THE PAGE\'S TWIN READS THE PAIR EXACTLY AS THE SERVER DOES: join and split of public/brand.js against joinCred and splitCred, over every shape', () => {
  const { H } = page();
  const texts = ['ZQCS11', 'ZQCS11~dcs/001/2026 ', ' ZQCS11 ~ dcs / 001 / 2026', 'ZQ~GM1', 'ZQ~GM1~dcs/001/2026', '~DCS/001/2026', 'ZQCS11~', 'ZQCS11~   ', '~', '', '   ', 'a~b~c~d', 'x ~ y'];
  for (const t of texts) assert.deepEqual({ ...H.split(t) }, OWN.splitCred(t), 'split ' + JSON.stringify(t));
  for (const odd of [null, undefined, 0, 7]) assert.deepEqual({ ...H.split(odd) }, OWN.splitCred(odd), 'split ' + String(odd));
  for (const [c, i] of [['ZQCS11', 'dcs/001/2026'], [' ZQCS11 ', ' dcs / 001/2026 '], ['ZQCS11', ''], ['ZQCS11', null], ['ZQCS11', '   '], ['', 'DCS/001/2026'], [null, null], ['ZQ~GM1', 'x 1']]) {
    assert.equal(H.join(c, i), OWN.joinCred(c, i), 'join ' + JSON.stringify([c, i]));
  }
  // the block is plain ES5 and plain ASCII, like the rest of the file the pages share
  const brand = rd('public/brand.js');
  const block = brand.slice(brand.indexOf('/* HOPEId:begin'), brand.indexOf('/* HOPEId:end */'));
  assert.equal(/=>|\bconst\b|\blet\b|`/.test(block.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')), false, 'no arrow, const, let or template text');
  assert.equal(/[^\x00-\x7F]/.test(block), false, 'plain ASCII');
});

test('THE STAFF ID BOX IS DRAWN ONLY WHEN THE SERVER ASKS, OR ON A DEVICE THAT SIGNED IN BY STAFF ID LAST TIME; nobody\'s staff ID is ever filled in; what is kept is the pair only when the server says so', () => {
  // a device where nobody needs it never sees it, and its sign-in reads exactly the code box
  let p = page();
  assert.equal(p.box(), null, 'no box on an ordinary device');
  p.code.value = '  ZQMN11 ';
  assert.equal(p.H.read(), 'ZQMN11');
  assert.equal(p.H.kept('ZQMN11', { ok: true, name: 'X' }), 'ZQMN11'); assert.equal(p.store.has('hopeIdAsk'), false);
  p.H.ask({ ok: false, error: 'Invalid access code.' }); p.H.ask(null); p.H.ask({ appOnly: true });
  assert.equal(p.box(), null, 'a refusal that is not about a staff ID draws nothing');
  // the server asks: the box is drawn under the code box, focused, empty, with the page's own look and the plain note
  p.H.ask({ ok: false, error: OWN.OWN_ID_BLANK, needId: true });
  const id = p.idInput();
  assert.ok(id, 'the box is drawn'); assert.equal(id.value, '', 'and it is EMPTY: nobody\'s staff ID is filled in for them'); assert.equal(id.focused, 1);
  assert.equal(id.className, 'inp'); assert.equal(id.placeholder, 'Staff ID'); assert.equal(id.getAttribute('autocomplete'), 'off');
  assert.equal(p.form.kids.indexOf(p.box()), p.form.kids.indexOf(p.code) + 1, 'right under the code box, above the button');
  assert.match(p.box().kids[1].textContent, /Staff ID yako mwenyewe/); assert.match(p.box().kids[1].textContent, /check with your GMO or PMO Data/);
  p.H.ask({ needId: true });
  assert.equal(p.form.kids.filter(k => k.getAttribute('data-own-id-box')).length, 1, 'asked twice, drawn once');
  // typed: capitals as typed, and one text is sent
  p.code.value = 'ZQCS11'; id.value = 'dcs/001/2026'; id.oninput();
  assert.equal(id.value, 'DCS/001/2026');
  const sent = p.H.read();
  assert.equal(sent, 'ZQCS11~DCS/001/2026');
  // Enter in the staff ID box does what Enter in the code box does
  let entered = 0; p.code.onkeydown = () => { entered++; };
  id.onkeydown({ key: 'Enter' }); id.onkeydown({ key: 'a' });
  assert.equal(entered, 1);
  // accepted BY STAFF ID: the pair is kept, the device is marked, and the staff ID does not stay in its box
  assert.equal(p.H.kept(sent, { ok: true, ownId: true }), 'ZQCS11~DCS/001/2026');
  assert.equal(p.store.get('hopeIdAsk'), '1'); assert.equal(id.value, '');
  // a marked device (a shared office computer) shows the box at once, empty; a person whose code needs no ID leaves it empty and keeps exactly their code
  p = page({ marked: true, wrapped: true });
  assert.ok(p.idInput(), 'drawn at load on a device whose last sign-in was by staff ID'); assert.equal(p.idInput().value, '');
  assert.equal(p.code.parentNode.parentNode.kids.indexOf(p.box()), 1, 'after the masking\'s wrapper, not inside it');
  p.code.value = 'ZQMN11';
  assert.equal(p.H.read(), 'ZQMN11');
  assert.equal(p.H.kept('ZQMN11', { ok: true }), 'ZQMN11'); assert.equal(p.store.has('hopeIdAsk'), false, 'and the device is no longer marked');
  // a staff ID typed beside a code that needs none is NOT kept: exactly the code is
  p = page({ marked: true });
  p.code.value = 'ZQMN11'; p.idInput().value = 'DMN/003/2026';
  const both = p.H.read();
  assert.equal(both, 'ZQMN11~DMN/003/2026');
  assert.equal(p.H.kept(both, { ok: true }), 'ZQMN11');
  // a code that itself holds the mark is kept whole
  p = page();
  p.code.value = 'ZQ~GM1';
  assert.equal(p.H.kept(p.H.read(), { ok: true }), 'ZQ~GM1');
  // A PAGE THAT WAS ALREADY OPEN when its code began to need a staff ID: out() gives the server's words safe to draw as HTML, and the device remembers to draw the box at
  // its next sign-in (the person is put out to the sign-in, where the box is waiting); any other refusal gives nothing and marks nothing
  p = page();
  assert.equal(p.H.out({ ok: false, error: 'x' }), ''); assert.equal(p.H.out(null), ''); assert.equal(p.H.out({ ok: false, error: 'x', needId: 'yes' }), '', 'needId is true or it is not');
  assert.equal(p.store.has('hopeIdAsk'), false, 'another refusal marks nothing');
  assert.equal(p.H.out({ ok: false, error: OWN.OWN_ID_BLANK, needId: true }), OWN.OWN_ID_BLANK, 'the rule\'s own words (they hold nothing to escape)');
  assert.equal(p.store.get('hopeIdAsk'), '1', 'and the device is marked');
  assert.equal(p.H.out({ ok: false, error: '<img src=x onerror=1> & "q" \'s\'', needId: true }), '&#60;img src=x onerror=1&#62; &#38; &#34;q&#34; &#39;s&#39;', 'whatever the words are, they are drawn as text');
  p = page({ marked: true });
  assert.ok(p.idInput(), 'so the next sign-in page draws the box at once');
  // THE BOX NEVER TOUCHES THE CODE BOX: where the page leaves no gap under its code box (the launcher) the box brings its own; where the page leaves one (the portal's
  // sign-in: 12px) nothing is added; and a browser that cannot say is left as it was (every case above ran with no such answer, and drew the box)
  p = page({ margin: '0px' });
  p.H.ask({ needId: true });
  assert.equal(p.box().style.marginTop, '10px', 'a gap above the box'); assert.equal(p.idInput().style.marginBottom, '8px', 'and between the box and its note');
  p = page({ margin: '12px' });
  p.H.ask({ needId: true });
  assert.equal(p.box().style.marginTop, undefined, 'the page\'s own gap stands'); assert.equal(p.idInput().style.marginBottom, undefined);
  // a refusal that came BEFORE this file had loaded is found where the page left it, once
  p = page({ late: { ok: false, error: OWN.OWN_ID_BLANK, needId: true } });
  assert.ok(p.idInput(), 'the box is drawn for it the moment the file runs'); assert.equal(p.win.hopeIdBody, null, 'and the note is taken, so it is not drawn for again');
});

test('THE THREE PAGES USE THE ONE BOX, AND WORK WITHOUT IT: every use is guarded (a page must sign in when brand.js did not load), the sign-in boxes are marked, and a refusal is never left with no box', () => {
  const app = rd('public/app.html'), home = rd('public/home.html'), call = rd('public/call.html'), ask = rd('public/mod/ask.js'), admin = rd('public/mod/admin.js');
  // the portal
  assert.match(app, /<input id="code" placeholder="Access code" autocomplete="off" data-secret data-own-id>/);
  assert.match(app, /var code = window\.HOPEId \? HOPEId\.read\(\) : \$\('#code'\)\.value\.trim\(\);/);
  assert.match(app, /if \(window\.HOPEId\) code = HOPEId\.kept\(code, x\.body\);\n\s*S\.code = code; store\('hopeCode', code\); pushOfficerCode_\(code\); start\(x\.body\);/, 'what is kept is decided before it is kept');
  assert.match(app, /if \(window\.HOPEId\) HOPEId\.ask\(body\); else window\.hopeIdBody = body;/);
  // a browser that KEPT the code alone from before the rule: the page that opens on it is told why, and is not left at a silent sign-in box (the browser check opens one)
  assert.match(app, /if \(x\.body && \(x\.body\.appOnly === true \|\| x\.body\.needId\)\) signInSaid_\(x\.body\);/, 'a kept code refused for want of a staff ID says so');
  // a tab that was already open: its next request is refused, and the page says the server's words where it said "no longer current" (and says those when the box's file did not load)
  assert.match(app, /\+ \(window\.HOPEId && HOPEId\.out\(x\.body\) \|\| 'Msimbo wako si wa sasa &mdash; umetolewa nje\.<br>'\n\s*\+ 'Your access code is no longer current &mdash; you have been signed out\.'\) \+ '<br><br>'/);
  // the launcher
  assert.match(home, /<input id="code" placeholder="Weka msimbo \/ Enter code" autocomplete="off" data-secret data-upper data-own-id>/);
  assert.match(home, /var code = window\.HOPEId \? HOPEId\.read\(\) : \$\('code'\)\.value\.trim\(\);/);
  assert.match(home, /\$\('code'\)\.value = window\.HOPEId \? HOPEId\.split\(load\('hopeCode'\)\)\.code : load\('hopeCode'\);/, 'only the code is put back in its box: never the staff ID');
  assert.match(home, /if \(res\.body && res\.body\.needId === true\)\{\s*renderSignIn\(res\.body\.error \|\| ''\);/, 'a shared code is told in the server\'s words');
  const needAt = home.indexOf("if (res.body && res.body.needId === true){\n          renderSignIn"), teamAt = home.indexOf('tryTeamCode(window.HOPEId');
  assert.ok(needAt > 0 && teamAt > needAt, 'and is NOT tried as a team\'s code: the refusal is handled before that');
  assert.match(home, /if \(window\.HOPEId\) code = HOPEId\.kept\(code, res\.body\);/);
  assert.equal((home.match(/else window\.hopeIdBody = res\.body;/g) || []).length, 2, 'both refusals leave the note for a brand.js that loads late');
  // HOPE Calls: the answer of the sign-in says which staff ID, and the pair is kept for the way across
  assert.match(call, /srv\('api_callRegister', DEV, '', '', code, phone, pass, staffId\)\.then\(function\(r\)\{\s*reg = r;/);
  assert.match(call, /if \(regRole !== 'officer' && reg && reg\.ownId && window\.HOPEId\) localStorage\.setItem\('hopeCode', HOPEId\.join\(code, reg\.ownId\)\);/);
  // and the note under its leader's Staff ID box is true for a shared code's person too: optional UNLESS it is asked for, and HR is named beside the GMO
  assert.match(call, /Meneja: jaza Staff ID yako\. Wengine ni hiari, isipokuwa ukiombwa\. Ukiwa huijui, muulize GMO wako au PMO Data\. \/ Managers: fill in your Staff ID; for others it is optional unless you are asked for it\. If you do not know it, check with your GMO or PMO Data\./);
  // while everybody signs in with a staff ID (Part 357) the pair is kept for the way across, and a kept code with no ID in it is fetched again
  assert.match(call, /if \(d\.askStaffId && staffId && window\.HOPEId\) localStorage\.setItem\('hopeCode', HOPEId\.join\(regRole === 'officer' \? pass : code, staffId\)\);/);
  assert.match(call, /var bare = d\.askStaffId === true && !!have && !!window\.HOPEId && !HOPEId\.split\(have\)\.id;/);
  assert.match(rd('public/upload.html'), /d\.needId[\s\S]{0,200}Sign in on the first page/, 'the upload page, which keeps only a code, says where to sign in');
  // every use of the box in a page is guarded
  for (const [name, src] of [['app.html', app], ['home.html', home], ['call.html', call], ['mod/admin.js', admin]]) {
    const uses = src.split('\n').filter(l => /\bHOPEId\.(read|ask|kept|out|ready|join|split)\(/.test(l) && !/^\s*(\/\/|\*|\/\*)/.test(l));
    assert.ok(uses.length >= 1, name + ' uses it');
    for (const l of uses) assert.ok(/window\.HOPEId/.test(l) || /if \(window\.HOPEId\)\{/.test(src.slice(Math.max(0, src.indexOf(l) - 200), src.indexOf(l))), name + ': guarded: ' + l.trim().slice(0, 120));
  }
  // signInSaid_ RUN: with the box's file loaded it asks it; without, it says the words all the same and leaves the note
  const fn = app.match(/function signInSaid_\(body\)\{[\s\S]*?\n\}/)[0];
  const el = { textContent: '', appendChild() {} };
  const asked = [];
  const withBox = vm.createContext({ $: () => el, document: { createElement: () => ({ style: {} }) }, apkLink_() {}, window: { HOPEId: { ask: b => asked.push(b) } }, HOPEId: { ask: b => asked.push(b) } });
  vm.runInContext(fn, withBox);
  const body = { ok: false, error: OWN.OWN_ID_BLANK, needId: true };
  withBox.signInSaid_(body);
  assert.equal(el.textContent, OWN.OWN_ID_BLANK, 'the server\'s words, as text'); assert.deepEqual(asked, [body]);
  const win = {};
  const noBox = vm.createContext({ $: () => el, document: { createElement: () => ({ style: {} }) }, apkLink_() {}, window: win });
  vm.runInContext(fn, noBox);
  noBox.signInSaid_(body);
  assert.equal(el.textContent, OWN.OWN_ID_BLANK); assert.equal(win.hopeIdBody, body, 'left where brand.js finds it when it loads');
  // the request screens say how the person was recognised, and a person who changes a shared code keeps their staff ID with it
  assert.match(ask, /d\.mineBy === 'own'\s*\? 'Imetambuliwa kwa Staff ID uliyoingia nayo\. \/ Identified by the Staff ID you signed in with\.'/);
  assert.match(admin, /var kept = window\.HOPEId \? HOPEId\.join\(r\.code, HOPEId\.split\(S\.code\)\.id\) : r\.code;/);
});

/* ============================================================================================ what the deliberate mistakes showed was held by nothing */

test('HR\'S LIST THAT ANSWERS WITH AN ERROR IS "NOT KNOWN JUST NOW", NEVER "NO SUCH ID": the person is let in under what they typed, at the rule and at the sign-in', async () => {
  // the test above stops the table by THROWING; a database that is up and refuses the read answers { error } instead, and that is a different line of the rule
  const errHr = () => book('Customer Service', {}, { missingTables: ['staff_registry'] });
  assert.equal(await OWN.ownIdPerson(errHr(), A1, NOW), null, 'an error is not "unknown"');
  const user = { code: DESK, name: 'THE DESK', role: 'Customer Service', teams: null, tabs: ['dashboard'] };
  const got = await OWN.requireOwnId(errHr(), { ...user, typedId: A1 }, NOW);
  assert.equal(got.ownId, A1); assert.equal('person' in got, false);
  const res = await me(errHr(), pair(DESK, A1));
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.equal(res.body.ownId, true); assert.equal(res.body.name, 'THE DESK', 'under the code\'s own name: HR\'s could not be read');
});

test('A DATABASE WHOSE CODES HAVE NO STAFF ID COLUMN YET SIGNS A PAIR IN: the read of a code with a staff ID names no column that a hand-run file brings', async () => {
  const old = () => book('Customer Service', {}, { missingColumns: { access_codes: ['staff_id'] } });
  const res = await me(old(), pair(DESK, A1));
  assert.equal(res.statusCode, 200, JSON.stringify(res.body)); assert.equal(res.body.ownId, true); assert.equal(res.body.name, 'DEMO AGENT ONE');
  const alone = await me(old(), DESK);
  assert.equal(alone.statusCode, 401); assert.equal(alone.body.needId, true); assert.equal(alone.body.error, OWN.OWN_ID_BLANK);
  assert.equal((await me(old(), MGR)).statusCode, 200, 'and a code alone signs in as it always did');
  assert.equal((await portal(old(), pair(DESK, A1), 'advRequestPage', {})).statusCode, 200, 'at a door too');
});

test('A ROLE THAT USES THE APP ONLY IS TOLD THAT FIRST: the web-link rule is asked before this one at the sign-in and at a door, and the installed app is still asked for the staff ID', async () => {
  const both = () => book('Customer Service', { settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: OWN.OWN_ID_KEY, value: 'Customer Service' }, { key: LINK_KEY, value: '["CUSTOMER SERVICE"]' }] });
  for (const code of [DESK, pair(DESK, NOPE), pair(DESK, GONE), pair(DESK, A1)]) {
    for (const r of [await me(both(), code), await portal(both(), code, 'advRequestPage', {})]) {
      assert.equal(r.statusCode, 403, code + ': ' + JSON.stringify(r.body));
      assert.equal(r.body.appOnly, true); assert.equal('needId' in r.body, false, 'never asked for a staff ID through a link the role may not use');
    }
  }
  // the installed app is never turned away by the link rule, and IS asked for the staff ID
  const app = code => run(meHandler, both(), { query: { code, zone: '1', via: 'app' } });
  let r = await app(DESK);
  assert.equal(r.statusCode, 401); assert.equal(r.body.needId, true); assert.equal(r.body.error, OWN.OWN_ID_BLANK);
  r = await app(pair(DESK, A1));
  assert.equal(r.statusCode, 200, JSON.stringify(r.body)); assert.equal(r.body.ownId, true);
});

test('THE SWITCH ON A DATABASE WHOSE CODES HAVE NO STAFF ID COLUMN YET: a handset is still handed its code, and a shared code\'s handset the pair', async () => {
  // the handset's row carries the staff ID (its own hand-run file); the codes do not have the column yet: the switch reads the ID off the HANDSET, never off the code
  const rows = [
    { user_id: 'U1', name: 'THE DESK', team: null, role: 'Customer Service', is_leader: true, leader_teams: null, device_id: 'dev-1', phone: '788000111', staff_id: A1, active: true },
    { user_id: 'U2', name: 'DEMO MANAGER ONE', team: null, role: 'MANAGER', is_leader: true, leader_teams: ['NORTH ONE'], device_id: 'dev-m', phone: '788000444', staff_id: MG, active: true },
  ];
  const db = book('Customer Service', { call_users: rows }, { missingColumns: { access_codes: ['staff_id'] } });
  assert.deepEqual(await callApi(db, 'api_portalCode', ['dev-1'], NOW), { ok: true, code: pair(DESK, A1), kind: 'access' });
  assert.deepEqual(await callApi(db, 'api_portalCode', ['dev-m'], NOW), { ok: true, code: MGR, kind: 'access' });
});

test('THE REQUEST SCREENS KEEP THE ZONE RULE FOR A SIGN-IN BY STAFF ID: the same role in another zone is not this code\'s to file for; a head-office record is its role\'s wherever the code sits', async () => {
  const OUT = 'DMN/004/2026', HEAD = 'DMN/006/2026';
  const db = book('MANAGER', { staff_registry: tables().staff_registry.concat([
    { id: OUT, name: 'DEMO MANAGER TWO', role: 'Manager - SOUTH ONE', zone: 'SOUTH', status: 'Active', phone: '0712000004' },
    { id: HEAD, name: 'DEMO MANAGER THREE', role: 'Manager', zone: 'HQ', status: 'Active', phone: '0712000006' },
  ]) });
  let r = await portal(db, pair(MGR, MG), 'advRequestPage', {});
  assert.equal(r.statusCode, 200, JSON.stringify(r.body)); assert.equal(r.body.mine, true, 'the code\'s own zone');
  r = await portal(db, pair(MGR, OUT), 'advRequestPage', {});
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  assert.equal(r.body.mine, false, 'a manager of another zone, on a code that holds the north'); assert.equal(r.body.mineWhy, 'roster'); assert.deepEqual(r.body.staff, []);
  await assertRefusedToFile(db, pair(MGR, OUT));
  r = await portal(db, pair(MGR, HEAD), 'advRequestPage', {});
  assert.equal(r.body.mine, true, 'a head-office record belongs to its role (the advance desk\'s own department rule)'); assert.equal(r.body.chosen.id, HEAD);
});

test('A RECORD THAT COULD NOT BE READ IS "TRY AGAIN", NEVER "THIS RECORD CANNOT BE USED": the request screens of a sign-in by staff ID when HR\'s list answers the door and not the screen', async () => {
  // the door reads three columns of the record (kept half a minute); the request screen reads the record again, whole, to prove the person: that read is the one that fails here
  const db = book('Customer Service');
  const real = db.from.bind(db); let failed = 0;
  db.from = name => {
    const q = real(name);
    if (name === 'staff_registry') { const sel = q.select.bind(q); q.select = (cols, ...a) => { if (/\bbank\b/.test(String(cols))) { failed++; throw new Error('down'); } return sel(cols, ...a); }; }
    return q;
  };
  const r = await portal(db, pair(DESK, A1), 'advRequestPage', {});
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  assert.equal(r.body.mine, false); assert.equal(r.body.mineWhy, 'retry', 'not known just now is never "not usable"'); assert.equal(r.body.pick, null); assert.deepEqual(r.body.staff, []);
  assert.ok(r.body.mineNote, 'and it is said in words');
  assert.equal(failed, 1, 'the proof read is the one that was failed, once');
  await assertRefusedToFile(db, pair(DESK, A1));
});

test('A LEAVE AND AN ADVANCE FILED WITH AN EMPTY FORM ARE THE SIGNED-IN PERSON\'S: nobody who signed in with a staff ID is told to pick a name', async () => {
  const db = book('Customer Service');
  let r = await portal(db, pair(DESK, A1), 'leaveRequest', { startDate: '2026-12-28', endDate: '2026-12-29', reason: 'LIKIZO' });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  const leave = db._dump('leave_requests');
  assert.equal(leave.length, 1); assert.equal(leave[0].staff_id, A1); assert.equal(leave[0].staff_name, 'DEMO AGENT ONE');
  r = await portal(db, pair(DESK, A1), 'advRequest', { amount: 50000 });
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  const adv = db._dump('advance_requests');
  assert.equal(adv.length, 1); assert.equal(adv[0].staff_id, A1); assert.equal(adv[0].staff_name, 'DEMO AGENT ONE');
  // the same code WITHOUT the rule still chooses, and is told so when it sent no name
  const free = book(undefined);
  r = await portal(free, DESK, 'leaveRequest', { startDate: '2026-12-28', endDate: '2026-12-29', reason: 'LIKIZO' });
  assert.equal(r.statusCode, 400, JSON.stringify(r.body)); assert.equal(free._dump('leave_requests').length, 0);
});

test('DELETING THE SETTINGS ROW TAKES EFFECT AT ONCE on the server that deleted it: the code alone is let in from the very next sign-in', async () => {
  const db = book('Customer Service');
  const ADMIN = { code: ADM, name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'dashboard'], allTabs: true };
  const user = { code: DESK, name: 'THE DESK', role: 'Customer Service', teams: null, tabs: ['dashboard'] };
  assert.deepEqual(await OWN.ownIdRoles(db, NOW), ['Customer Service']);                    // the half-minute memo holds the role now
  await assert.rejects(() => OWN.requireOwnId(db, { ...user }, NOW), e => e.needId === true);
  await portalApi(db, ADMIN, 'settingDelete', { key: OWN.OWN_ID_KEY }, NOW);
  assert.equal(db._dump('settings').some(s => s.key === OWN.OWN_ID_KEY), false);
  assert.deepEqual(await OWN.ownIdRoles(db, NOW), [], 'the delete drops the memo: no half minute of a rule that is gone');
  assert.equal((await OWN.requireOwnId(db, { ...user }, NOW)) !== null, true, 'and the code alone signs in again');
});

test('A RECORD HR SWITCHED OFF AFTER THE DOOR LET THE PERSON IN IS NOT THE ASKER: the request screens read the record themselves and file nothing for it', async () => {
  // the door keeps a found person half a minute; HR can switch the record off inside it, and a registry the door could not read lets a person in under what they typed
  const db = book('Customer Service');
  const user = { code: DESK, name: 'THE DESK', role: 'Customer Service', teams: null, tabs: ['dashboard', 'advreq', 'leavereq'], ownId: GONE, person: { id: GONE, name: 'DEMO AGENT GONE' } };
  const page = await portalApi(db, user, 'advRequestPage', {}, NOW);
  assert.equal(page.mine, false); assert.equal(page.mineWhy, 'unusable'); assert.equal(page.pick, null); assert.deepEqual(page.staff, []);
  await assert.rejects(() => portalApi(db, user, 'advRequest', { amount: 50000 }, NOW));
  assert.equal(db._dump('advance_requests').length, 0);
  // and a staff ID HR does not hold at all (a door that could not read HR's list let it through) is the same
  const ghost = await portalApi(db, { ...user, ownId: NOPE, person: undefined }, 'advRequestPage', {}, NOW);
  assert.equal(ghost.mine, false); assert.equal(ghost.mineWhy, 'unusable');
});

/* ============================================================================================ everybody signs in with a staff ID (handbook Part 357)

   "so that from now on everyone uses their staff ID and those who fail to do do are told to check with their GMO or PMO Data" -- the owner, 29 Dec 2026. One Settings
   row, off until the admin turns it on. */

const LINK = await import('../api/_lib/staff-id-link.js');
const AUDIT = await import('../api/_lib/audit.js');
const PMO_KEY = 'CLAUDIAN_CONTACT_PMO_DATA';
const everyBook = (rows = [], extra = {}) => book(undefined, { settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: OWN.EVERYONE_KEY, value: 'YES' }, ...rows], ...extra });
const offBook = value => book(undefined, { settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }].concat(value === undefined ? [] : [{ key: OWN.EVERYONE_KEY, value }]) });
const officerIn = (db, staffId, dev = 'dev-f', phone = '0788000777') => callApi(db, 'api_callRegister', [dev, '', '', '', phone, TEAM, staffId], NOW);

test('THE SWITCH IS OFF UNTIL SOMEBODY TURNS IT ON: with no row, a blank, a no or any other word, a personal code and a team code sign in alone as before', async () => {
  assert.equal(OWN.EVERYONE_KEY, 'STAFF_ID_EVERYONE');
  for (const yes of ['YES', 'yes', ' On ', 'TRUE', '1']) assert.equal(OWN.readsAsEveryone(yes), true, yes);
  for (const no of [undefined, null, '', 'NO', 'no', 'off', 'false', '0', 'maybe', 'yess']) assert.equal(OWN.readsAsEveryone(no), false, JSON.stringify(no));
  for (const value of [undefined, '', 'NO', 'maybe']) {
    const db = offBook(value);
    for (const code of [MGR, TEAM, MARKED, DESK]) {
      const r = await me(db, code);
      assert.equal(r.statusCode, 200, JSON.stringify(value) + ' ' + code + ': ' + JSON.stringify(r.body));
      assert.equal('ownId' in r.body, false); assert.equal(r.body.needId, undefined);
    }
    // a GMO code HR holds no card for registers a handset with nothing typed, as before (a manager whose card HR holds types it at HOPE Calls since Part 291, whatever this switch says)
    assert.equal((await signIn(db, MARKED, '', 'dev-g', '0788000444')).ok, true);
  }
});

test('WHILE IT IS ON a personal code and a team code are refused without a staff ID that HR holds and has not switched off, at the sign-in and at every portal door, in words that send them to their GMO or PMO Data', async () => {
  for (const [code, typed, words] of [[MGR, '', LINK.CALL_ID_BLANK], [MGR, NOPE, LINK.CALL_ID_UNKNOWN], [MGR, GONE, LINK.CALL_ID_INACTIVE],
    [TEAM, '', LINK.CALL_ID_BLANK], [TEAM, NOPE, LINK.CALL_ID_UNKNOWN], [TEAM, GONE, LINK.CALL_ID_INACTIVE], [MARKED, '', LINK.CALL_ID_BLANK]]) {
    for (const [rows, said] of [[[], words], [[{ key: PMO_KEY, value: 'Demo' }], OWN.withPmoName(words, 'Demo')]]) {
      const db = everyBook(rows);
      const typedCode = typed ? pair(code, typed) : code;
      let r = await me(db, typedCode);
      assert.equal(r.statusCode, 401, code + ' ' + typed + ': ' + JSON.stringify(r.body)); assert.equal(r.body.needId, true); assert.equal(r.body.error, said);
      r = await portal(db, typedCode, 'advRequestPage', {});
      assert.equal(r.statusCode, 401, 'the door too: ' + code + ' ' + typed); assert.equal(r.body.needId, true); assert.equal(r.body.error, said);
    }
  }
  for (const w of [LINK.CALL_ID_BLANK, LINK.CALL_ID_UNKNOWN, LINK.CALL_ID_INACTIVE]) {
    const [sw, en] = w.split(' / ');
    assert.match(sw, /GMO wako au PMO Data\./); assert.match(en, /check with your GMO or PMO Data\./i);
    assert.equal(/permission|ruhusa/i.test(w), false);
  }
});

test('WITH A GOOD STAFF ID EVERYBODY IS IN: a team\'s code is shown the person HR names, a personal code keeps its own name, and the page is told to keep the pair', async () => {
  const db = everyBook();
  let r = await me(db, pair(TEAM, ' dfo/005/2026'));
  assert.equal(r.statusCode, 200, JSON.stringify(r.body)); assert.equal(r.body.role, 'FIELD OFFICER'); assert.equal(r.body.ownId, true); assert.equal(r.body.name, 'DEMO OFFICER ONE');
  r = await me(db, pair(MGR, MG));
  assert.equal(r.statusCode, 200, JSON.stringify(r.body)); assert.equal(r.body.ownId, true); assert.equal(r.body.name, 'DEMO MANAGER ONE', 'the code\'s own name stands');
  assert.equal(db._dump('access_codes').some(c => c.staff_id), false, 'the portal writes no staff ID on a code');
  for (const u of [{ role: 'MANAGER', tabs: ['dashboard'], typedId: MG }, { role: 'FIELD OFFICER', tabs: [], teamCode: true, typedId: ELSE }]) {
    const got = await OWN.requireOwnId(everyBook(), { ...u }, NOW);
    assert.equal(got.staffId, u.typedId); assert.equal('ownId' in got, false, 'the request screens keep their own rule for them');
  }
  // a shared code is still told the shared code's words, and its ID still says who asks
  const shared = book('Customer Service', { settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: OWN.OWN_ID_KEY, value: 'Customer Service' }, { key: OWN.EVERYONE_KEY, value: 'YES' }] });
  r = await me(shared, DESK);
  assert.equal(r.body.error, OWN.OWN_ID_BLANK);
  r = await me(shared, pair(DESK, A1));
  assert.equal(r.statusCode, 200); assert.equal(r.body.ownId, true); assert.equal(r.body.name, 'DEMO AGENT ONE', 'a shared code shows the person HR names, as since Part 334');
});

test('WHO IS NEVER ASKED, EVEN WHILE IT IS ON: whoever can open Settings, and a lost phone\'s code; and /api/upload is not asked at all', async () => {
  const db = everyBook([], { access_codes: tables().access_codes.concat([{ code: 'ZQLOST', name: 'DEMO GMO TWO' + LP.LOST_MARK, role: LP.LOST_ROLE, teams: [], tabs: [], staff_id: null }]) });
  for (const code of [ADM, OPS, VIEW, 'ZQLOST']) { const r = await me(db, code); assert.equal(r.statusCode, 200, code + ': ' + JSON.stringify(r.body)); assert.equal(r.body.needId, undefined, code); }
  for (const [code, dev, phone] of [[ADM, 'dev-ad', '0788000555'], [OPS, 'dev-op', '0788000666']]) assert.equal((await signIn(db, code, '', dev, phone)).ok, true, code + ' registers a handset with no staff ID');
  const body = { code: DESK, type: 'no-such-type', rows: [] };
  const r = await run(uploadHandler, everyBook(), { method: 'POST', body });
  assert.equal(r.statusCode, 400, JSON.stringify(r.body)); assert.match(String(r.body.error), /No data rows found/, 'an upload goes past the sign-in exactly as before');
});

test('HOPE CALLS WHILE IT IS ON: a leader and an officer register only with a staff ID that HR holds; a handset already in is told to keep the pair, and the way across hands it over', async () => {
  const named = [{ key: PMO_KEY, value: 'Demo' }];
  for (const [code, typed, words] of [[MGR, '', LINK.CALL_ID_BLANK], [MGR, NOPE, LINK.CALL_ID_UNKNOWN], [MARKED, '', LINK.CALL_ID_BLANK], [MARKED, GONE, LINK.CALL_ID_INACTIVE]]) {
    const db = everyBook(named);
    await refused(signIn(db, code, typed), OWN.withPmoName(words, 'Demo'));
    assert.equal(db._dump('call_users').length, 0, 'no handset was registered: ' + code + ' ' + typed);
  }
  const no = everyBook(named);
  await refused(officerIn(no, ''), OWN.withPmoName(LINK.CALL_ID_BLANK, 'Demo'));
  await refused(officerIn(no, NOPE), OWN.withPmoName(LINK.CALL_ID_UNKNOWN, 'Demo'));
  const db = everyBook(named);
  assert.equal((await signIn(db, MGR, MG, 'dev-m', '0788000444')).ok, true);
  assert.equal((await officerIn(db, ELSE)).ok, true);
  assert.equal((await callApi(db, 'api_callBoot', ['dev-m'], NOW)).askStaffId, true);
  assert.equal((await callApi(db, 'api_callBoot', ['dev-f'], NOW)).askStaffId, true);
  assert.deepEqual(await callApi(db, 'api_portalCode', ['dev-m'], NOW), { ok: true, code: pair(MGR, MG), kind: 'access' });
  assert.deepEqual(await callApi(db, 'api_portalCode', ['dev-f'], NOW), { ok: true, code: pair(TEAM, ELSE), kind: 'team' });
  assert.equal((await me(db, pair(TEAM, ELSE))).statusCode, 200, 'and what it was handed opens the system');
  // the switch off: the same handsets are handed the code alone and told nothing
  const off = offBook('NO');
  await signIn(off, MGR, MG, 'dev-m', '0788000444'); await officerIn(off, ELSE);
  assert.equal('askStaffId' in (await callApi(off, 'api_callBoot', ['dev-m'], NOW)), false);
  assert.deepEqual(await callApi(off, 'api_portalCode', ['dev-m'], NOW), { ok: true, code: MGR, kind: 'access' });
  assert.deepEqual(await callApi(off, 'api_portalCode', ['dev-f'], NOW), { ok: true, code: TEAM, kind: 'team' });
});

test('WHAT IT COSTS A DOOR: the one Settings memo and, for a person who is asked, one registry row by its key; a team\'s code too', async () => {
  const db = everyBook(); const asked = watched(db);
  const team = () => ({ role: 'FIELD OFFICER', tabs: [], teamCode: true, typedId: ELSE });
  await OWN.requireOwnId(db, team(), NOW);
  await OWN.requireOwnId(db, team(), NOW + 1000);
  assert.deepEqual(asked, ['settings', 'staff_registry']);
  await assert.rejects(() => OWN.requireOwnId(db, { role: 'MANAGER', tabs: [], typedId: '' }, NOW + 2000), e => e.message === LINK.CALL_ID_BLANK);
  assert.deepEqual(asked, ['settings', 'staff_registry'], 'a refusal for nothing typed reads nothing more: the name to send them to came with the rules');
});

test('THE SETTINGS ROW FOR EVERYBODY: yes or no only, takes effect at the next sign-in; and the record names the person behind a team\'s code', async () => {
  const db = book(undefined);
  const ADMIN = { code: ADM, name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'dashboard'], allTabs: true };
  await assert.rejects(() => portalApi(db, ADMIN, 'settingSet', { key: OWN.EVERYONE_KEY, value: 'maybe' }, NOW), e => e.status === 400 && /Type YES or NO/.test(e.message) && /Andika YES au NO/.test(e.message));
  assert.equal(db._dump('settings').some(s => s.key === OWN.EVERYONE_KEY), false, 'nothing was saved');
  for (const value of ['NO', '', 'off']) await portalApi(db, ADMIN, 'settingSet', { key: OWN.EVERYONE_KEY, value }, NOW);
  assert.equal((await OWN.ownIdRules(db, NOW)).everyone, false);
  await portalApi(db, ADMIN, 'settingSet', { key: OWN.EVERYONE_KEY, value: 'YES' }, NOW);
  await assert.rejects(() => OWN.requireOwnId(db, { code: MGR, name: 'DEMO MANAGER ONE', role: 'MANAGER', tabs: ['dashboard'] }, NOW), e => e.needId === true);
  const who = await OWN.requireOwnId(db, { code: TEAM, name: 'NORTH ONE TEAM', role: 'FIELD OFFICER', teams: ['NORTH ONE'], tabs: [], teamCode: true, typedId: ELSE }, NOW);
  await AUDIT.audited(db, who, 'saveTeam', {}, async () => 1);
  const personal = await OWN.requireOwnId(db, { code: MGR, name: 'DEMO MANAGER ONE', role: 'MANAGER', tabs: ['dashboard'], typedId: MG }, NOW);
  await AUDIT.audited(db, personal, 'saveTeam', {}, async () => 1);
  assert.deepEqual(db._dump('audit_log').filter(x => x.action === 'saveTeam').map(x => x.actor_name), ['DEMO OFFICER ONE (NORTH ONE TEAM)', 'DEMO MANAGER ONE']);
  // the field is on the Settings card that says who signs in with a staff ID, with yes and no to choose from
  const admin = rd('public/mod/admin.js');
  const card = admin.slice(admin.indexOf("id:'callStaffId'"), admin.indexOf("id:'recommendations'"));
  assert.match(card, /key:'STAFF_ID_EVERYONE'[\s\S]*type:'select'[\s\S]*\['YES', 'Ndiyo \/ Yes'\]/);
  assert.match(card, /GMO wake au PMO Data/); assert.match(card, /GMO or PMO Data/);
  assert.match(admin, /function settingsSelect_\(/);
});
