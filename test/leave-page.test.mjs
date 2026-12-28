/* THE LEAVE REQUEST SCREEN, RUN (handbook Part 332).
 *
 * "i think we agreed never to find (Chagua jina lako juu ili kuomba dakika au MB. / Pick your name above to ask for minutes or MB.) such in request since now
 * everyone has their a/cs unless tell them to login with their id input if they didnt fill it" -- the owner, 26 Dec 2026.
 *
 * test/leave.test.mjs holds what the SERVER decides for the leave request (who is asking, by the advance's own definition, advAsker_). This file holds what a
 * person SEES: the page's own code (public/mod/leave.js, with the helper module it fetches, public/mod/ask.js) run over the REAL server's answers, so that a field
 * the server renames or the page misreads fails here and not on somebody's phone:
 *   - a person the server recognises is asked for no name: their own details on top, their balance, the form, and their own requests under it;
 *   - a person it cannot recognise is sent no list of names: the server's words, the box for a Staff ID when it is theirs to fill in (and the whole loop: the box's
 *     save makes them recognised on the next draw), and no form;
 *   - a list of names is drawn only for the kinds of sign-in that still choose one (an admin; a book that has no Staff ID column yet), each told why;
 *   - the request that is sent carries the handset id, and the server files it for the person it proves.
 * Every name and number here is made up. */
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
const APP = rd('public/app.html'), LV = rd('public/mod/leave.js'), ASK = rd('public/mod/ask.js');
const cut = (src, a, b, what) => { const i = src.indexOf(a), j = src.indexOf(b, i + 1); assert.ok(i >= 0 && j > i, what + ' is found'); return src.slice(i, j); };
// the page's own small helpers (esc, money, kpi), the helper module as the page fetches it, and the leave request's own code (its profile, its view, its submit)
const PAGE_FNS = cut(APP, 'function esc(s){', '/* THE AMOUNT, NOT A NOTE.', 'esc and money') + '\n' + cut(APP, 'function kpi(', 'function bar(html)', 'kpi') + '\n' + ASK;
const VIEW_FN = cut(LV, 'function leaveApprCls_(', '/* THE DESK: pending / decided / expired', 'the leave request: its profile, its view and its submit');

const NOW = Date.parse('2026-12-21T09:00:00Z');   // Monday noon, East Africa time
const DAR = 'DAR EAST';
const F1 = 'DFO/010/2026', M1 = 'DMN/003/2026', M2 = 'DMN/004/2026', G1 = 'DGM/001/2026';
const ADMIN = { code: 'ZQ-AD', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'leavereq', 'leaveappr', 'leaverep'] };
const MGR1 = { code: 'ZQ-M1', name: 'DEMO MANAGER ONE', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['leavereq'] };             // its code carries its Staff ID
const MGR2 = { code: 'ZQ-M2', name: 'DEMO MANAGER TWO', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['leavereq'] };             // its code carries none yet
const GMO1 = { code: 'ZQ-G1', name: 'DEMO GMO ONE', role: 'GMO', teams: ['KONGOWE'], tabs: ['leavereq', 'leaveappr', 'leaverep'] };   // an approver, recognised
const GMO2 = { code: 'ZQ-G2', name: 'DEMO GMO TWO', role: 'GMO', teams: ['KONGOWE'], tabs: ['leavereq', 'leaveappr', 'leaverep'] };   // an approver nothing proves
const FO = { code: 'KON 123', name: 'KONGOWE \u00b7 F.O', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['leavereq'], teamCode: true };
const NO_STAFF_ID_COLUMNS = { call_users: ['staff_id'], access_codes: ['staff_id'] };

function book() {
  return {
    teams: [{ team: 'KONGOWE', zone: DAR, gmo: 'DEMO GMO ONE', manager: 'DEMO MANAGER ONE' }],
    roles: [
      { role: 'ADMIN', tabs: ['leavereq', 'leaveappr', 'leaverep'] },
      { role: 'FIELD OFFICER', tabs: ['leavereq'], approver_role: 'GMO' },
      { role: 'MANAGER', tabs: ['leavereq'], approver_role: 'GMO' },
      { role: 'GMO', tabs: ['leavereq', 'leaveappr', 'leaverep'] },
    ],
    access_codes: [
      { code: 'ZQ-AD', name: 'THE ADMIN', role: 'ADMIN', teams: null },
      { code: 'ZQ-M1', name: 'DEMO MANAGER ONE', role: 'MANAGER', teams: ['KONGOWE'], staff_id: M1 },
      { code: 'ZQ-M2', name: 'DEMO MANAGER TWO', role: 'MANAGER', teams: ['KONGOWE'] },
      { code: 'ZQ-G1', name: 'DEMO GMO ONE', role: 'GMO', teams: ['KONGOWE'], staff_id: G1 },
      { code: 'ZQ-G2', name: 'DEMO GMO TWO', role: 'GMO', teams: ['KONGOWE'] },
    ],
    // one handset HOPE Calls registered by Staff ID (an officer signs in there with the team code AND the Staff ID)
    call_users: [{ user_id: 'H1', name: 'HANDSET 1', team: 'KONGOWE', role: 'OFFICER', is_leader: false, device_id: 'dev-fo-1', staff_id: F1, active: true }],
    staff_registry: [
      { id: F1, name: 'DEMO OFFICER ONE', role: 'FIELD OFFICER', zone: DAR, status: 'Active' },
      { id: M1, name: 'DEMO MANAGER ONE', role: 'MANAGER', zone: DAR, status: 'Active' },
      { id: M2, name: 'DEMO MANAGER TWO', role: 'MANAGER', zone: DAR, status: 'Active' },
      { id: G1, name: 'DEMO GMO ONE', role: 'GMO', zone: DAR, status: 'Active' },
    ],
    settings: [],
    leave_requests: [],
  };
}

/** The leave request screen of one sign-in over one database: the page's own code, asking the real server as that person. */
function screenOf(db, user, { dev = '', args = {} } = {}) {
  const asked = [], order = [], toasts = [], renders = [], els = {};
  const S = { args: { ...args }, filters: {} };
  const env = { S,
    srv: (fn, a) => { order.push('srv:' + fn); asked.push([fn, JSON.parse(JSON.stringify(a))]); return portalApi(db, user, fn, a, NOW); },
    hcDevice_: () => dev, modLoad_: name => { order.push('mod:' + name); return Promise.resolve(); },
    today: () => '2026-12-21', col: (key, label, kind) => ({ key, label, kind }),
    $: sel => els[sel] || null, confirm: () => true, toast: (m, bad) => toasts.push([m, !!bad]), render: o => renders.push(o) };
  const page = new Function(...Object.keys(env), 'var HEAD = "", ONROW = null;\n' + PAGE_FNS + '\nvar VIEWS = {};\n' + VIEW_FN
    + '\nreturn { draw: function(){ return VIEWS.leavereq().then(function(){ return HEAD; }); }, submit: leaveSubmit_ };')(...Object.values(env));
  return { ...page, S, els, asked, order, toasts, renders };
}
const noList = h => { assert.equal(/data-arg="staff(Id|Name)"/.test(h), false, 'no list of names'); assert.equal(/chagua jina lako|pick your name/i.test(h), false, 'and nobody is told to pick their name'); };
const tick = () => new Promise(r => setImmediate(r));

test('the modules: the leave request and the block it shares with the advance request are ES5, and the block is fetched before the server is asked', async () => {
  require('acorn').parse(LV, { ecmaVersion: 5 });
  require('acorn').parse(ASK, { ecmaVersion: 5 });
  const v = screenOf(fakeDb(book()), MGR1, { dev: 'a-phone' });
  await v.draw();
  assert.deepEqual(v.order, ['mod:ask', 'srv:leaveRequestPage'], 'mod/ask.js first (modLoad_ keeps it: a second open fetches nothing), then the page');
  assert.deepEqual(v.asked[0][1], { staffId: '', staffName: '', dev: 'a-phone' }, 'no name is sent; the handset id rides along, and the server decides');
});

test('A PERSON THE SERVER RECOGNISES picks no name: their own details on top, their balance, the form, and their own requests under it', async () => {
  const db = fakeDb(book());
  const v = screenOf(db, MGR1);
  const h = await v.draw();
  noList(h);
  assert.ok(/id="lvProfile"/.test(h), 'the block on top');
  for (const part of ['DEMO MANAGER ONE', M1, 'MANAGER', DAR]) assert.ok(h.slice(h.indexOf('id="lvProfile"')).includes(part), 'it carries ' + part);
  assert.ok(/msimbo wako wa kuingia/.test(h) && /Identified automatically from your sign-in/.test(h), 'and says the sign-in code is how they were recognised');
  assert.equal((h.match(/class="facts"/g) || []).length, 1, 'their details are drawn once: no second block as for a picked person');
  assert.equal(/askIdInput|Huna Staff ID bado|askIdNote/.test(h), false, 'a recognised person is told nothing about being recognised');
  assert.ok(/Siku za likizo kwa mwaka \/ Annual days/.test(h) && /Zilizobaki \/ Remaining/.test(h), 'their balance');
  assert.ok(/id="lvStart"/.test(h) && /id="lvEnd"/.test(h) && /id="lvReason"/.test(h) && /id="lvSubmit"/.test(h), 'the form');
  assert.ok(h.indexOf('id="lvProfile"') < h.indexOf('id="lvStart"'), 'their details are above the form');
  assert.ok(/Ombi lako litaenda kwa \/ Your request goes to: <b>GMO/.test(h), 'and who will decide it');
  assert.deepEqual(v.S.rows, [], 'no request yet'); assert.match(v.S.foot, /Historia yako ya maombi ya likizo \/ Your own leave request history: 0/);
  // THE REQUEST: the page sends the handset id with it, and the server files it for the person it proves
  Object.assign(v.els, { '#lvStart': { value: '2026-12-28' }, '#lvEnd': { value: '2026-12-30' }, '#lvReason': { value: 'LIKIZO' }, '#lvOther': { value: '' }, '#lvCover': { value: 'DEMO COVER' }, '#lvNotes': { value: '' } });
  v.submit();
  await tick(); await tick(); await tick();
  const sent = v.asked.find(a => a[0] === 'leaveRequest');
  assert.deepEqual(sent[1], { staffId: M1, staffName: 'DEMO MANAGER ONE', startDate: '2026-12-28', endDate: '2026-12-30', reason: 'LIKIZO', reasonOther: '', coverName: 'DEMO COVER', notes: '', dev: '' });
  assert.equal(v.toasts.length, 1, JSON.stringify(v.toasts)); assert.equal(v.toasts[0][1], false, 'it was filed: ' + v.toasts[0][0]);
  assert.deepEqual(v.renders, [{ force: true }], 'and the screen is asked for again');
  const filed = db._dump('leave_requests');
  assert.equal(filed.length, 1); assert.equal(filed[0].staff_id, M1); assert.equal(filed[0].days, 3);
  // drawn again: their own request is under the form, with no column of names (the rows are all theirs)
  const again = screenOf(db, MGR1);
  await again.draw();
  assert.equal(again.S.rows.length, 1); assert.equal(again.S.rows[0].start_date, '2026-12-28'); assert.equal(again.S.rows[0].days, 3);
  assert.equal('staff_name' in again.S.rows[0] || 'staff_id' in again.S.rows[0], false, 'the server sends their own rows without a name or an ID: there is nobody else\'s to tell apart');
  assert.ok(again.S.cols.some(c => c.key === 'approval') && !again.S.cols.some(c => c.key === 'staff_name' || c.key === 'zone'), 'their own rows: no names column');
  // an old page's name, or somebody else's ID in the address, changes nothing: the person is who the server proves
  const stray = screenOf(db, MGR1, { args: { staffId: M2 } });
  const hs = await stray.draw();
  assert.ok(hs.includes('DEMO MANAGER ONE') && !hs.includes('DEMO MANAGER TWO'), 'the name that was sent is nobody\'s');
});

test('A TEAM CODE is recognised by the handset HOPE Calls registered under the officer\'s Staff ID; on any other handset it is told to sign in there, and is sent no list', async () => {
  const db = fakeDb(book());
  const mine = screenOf(db, FO, { dev: 'dev-fo-1' });
  const h = await mine.draw();
  noList(h);
  assert.ok(h.includes('DEMO OFFICER ONE') && h.includes(F1), 'the officer of that handset');
  assert.ok(/kifaa chako/.test(h) && /Identified automatically from your device/.test(h) && !/msimbo wako wa kuingia/.test(h), 'and it says the device is how');
  assert.ok(/id="lvSubmit"/.test(h), 'the form');
  for (const dev of ['', 'some-other-phone']) {
    const v = screenOf(db, FO, { dev });
    const x = await v.draw();
    noList(x);
    assert.ok(/id="askIdNote"/.test(x) && /Fungua HOPE Calls kwenye simu yako/.test(x) && /sign in with the team code and your Staff ID/.test(x), 'the server\'s own words: how to be recognised');
    assert.equal(/askIdInput|askIdSave_/.test(x), false, 'no box: a team code is recognised at HOPE Calls\' own sign-in, where the Staff ID is typed');
    assert.ok(/Huna Staff ID bado\?/.test(x) && /No Staff ID yet\?/.test(x), 'and how a person who has no Staff ID is given one');
    assert.equal(/id="lvSubmit"|id="lvStart"/.test(x), false, 'no form: there is nobody to file for');
    assert.equal(/kuona fomu|to see the form/.test(x), false, 'and no word about picking somebody to see it');
    assert.equal(x.includes('DEMO OFFICER ONE'), false, 'no name of the roster leaves the server');
    assert.deepEqual(v.S.rows, []);
  }
});

test('A HANDSET PROVES ITS OFFICER ONLY WHILE HOPE CALLS HOLDS IT FOR ONE: a handset switched off, a leader\'s, one registered with no Staff ID and one whose HR record is switched off are not recognised, on any of the three request screens', async () => {
  /* The registered handset of the book (dev-fo-1), spoilt one way at a time. Each of these four was a rule of the advance request's own device check (Part 210) that no test
     held for the leave request or for the card, and two of them (switched off; an Inactive record) that no test held at all: broken on purpose, nothing failed. */
  const CODE3 = { ...FO, tabs: ['leavereq', 'advreq'] };   // the same team code, asking on the advance request and its minutes and MB card too
  const spoilt = {
    'a handset an admin switched off': b => { b.call_users[0].active = false; },
    'a leader\'s handset': b => { b.call_users[0].is_leader = true; },
    'a handset registered with no Staff ID': b => { b.call_users[0].staff_id = null; },
    'a handset whose HR record is switched off': b => { b.staff_registry.find(s => s.id === F1).status = 'Inactive'; },
  };
  const refused = e => e.status === 400 && /You are not recognised by your Staff ID/.test(e.message);
  for (const [what, spoil] of Object.entries(spoilt)) {
    const b = book(); spoil(b);
    const db = fakeDb(b);
    // the Leave request, as the person sees it: told how to be recognised, nobody's details, no form, no list
    const x = await screenOf(db, FO, { dev: 'dev-fo-1' }).draw();
    noList(x);
    assert.ok(/id="askIdNote"/.test(x) && /sign in with the team code and your Staff ID/.test(x), what + ': told how to be recognised');
    assert.equal(/id="lvProfile"|id="lvSubmit"/.test(x) || x.includes('DEMO OFFICER ONE'), false, what + ': nobody\'s details and no form');
    // what the server answers each of the three screens
    for (const fn of ['leaveRequestPage', 'advRequestPage']) {
      const d = await portalApi(db, CODE3, fn, { dev: 'dev-fo-1' }, NOW);
      assert.deepEqual([d.mine, d.mineWhy, d.pick, d.chosen, d.staff], [false, 'device', null, null, []], what + ', ' + fn);
    }
    const card = await portalApi(db, CODE3, 'bundleMine', { dev: 'dev-fo-1' }, NOW);
    assert.deepEqual([card.who, card.proved, card.ask, card.pick], [null, null, 'device', null], what + ', the minutes and MB card');
    // and a request from such a handset files nothing, whatever name it sends
    await assert.rejects(() => portalApi(db, CODE3, 'leaveRequest', { staffId: F1, dev: 'dev-fo-1', startDate: '2026-12-28', endDate: '2026-12-29', reason: 'LIKIZO', coverName: 'DEMO COVER' }, NOW), refused, what + ': leave');
    await assert.rejects(() => portalApi(db, CODE3, 'advRequest', { staffId: F1, dev: 'dev-fo-1', amount: 50000 }, NOW), refused, what + ': advance');
    await assert.rejects(() => portalApi(db, CODE3, 'bundleRequest', { staffId: F1, dev: 'dev-fo-1', kind: 'minutes' }, NOW), refused, what + ': minutes and MB');
    assert.equal(db._dump('leave_requests').length, 0, what + ': nothing was filed');
  }
  // the same handset, unspoilt, is the officer on all three: the four cases above fail for their own reason and not for the book's
  const db = fakeDb(book());
  for (const fn of ['leaveRequestPage', 'advRequestPage']) {
    const d = await portalApi(db, CODE3, fn, { dev: 'dev-fo-1' }, NOW);
    assert.deepEqual([d.mine, d.mineBy, d.mineWhy, d.chosen && d.chosen.id], [true, 'device', null, F1], fn);
  }
  const card = await portalApi(db, CODE3, 'bundleMine', { dev: 'dev-fo-1' }, NOW);
  assert.deepEqual([card.who && card.who.id, card.proved], [F1, 'device'], 'the minutes and MB card');
});

test('A PERSONAL CODE THAT CARRIES NO STAFF ID is told to fill it in, in a box on the request screen itself; saved, the same screen recognises the person', async () => {
  const db = fakeDb(book());
  const v = screenOf(db, MGR2);
  const h = await v.draw();
  noList(h);
  assert.ok(/id="askIdNote"/.test(h) && /Hujajaza Staff ID yako/.test(h) && /Your Staff ID is not filled in/.test(h), 'the server\'s own words');
  assert.ok(/<input id="askIdInput" type="text"/.test(h) && /onclick="return askIdSave_\(this\)">Hifadhi Staff ID \/ Save Staff ID</.test(h), 'the box and its button');
  assert.ok(/the same one as the "Staff ID yangu \/ My Staff ID" card on the Dashboard/.test(h), 'said to be the Dashboard card\'s own');
  assert.ok(/Huna Staff ID bado\?/.test(h), 'and how a person with no Staff ID is given one');
  assert.equal(/id="lvSubmit"|id="lvStart"/.test(h), false, 'no form yet');
  for (const name of ['DEMO MANAGER ONE', 'DEMO MANAGER TWO', 'DEMO GMO ONE', 'DEMO OFFICER ONE']) assert.equal(h.includes(name + ' \u00b7'), false, 'no roster name is drawn: ' + name);
  // a request an old page sends for a picked name files nothing
  await assert.rejects(() => portalApi(db, MGR2, 'leaveRequest', { staffId: M2, startDate: '2026-12-28', endDate: '2026-12-29', reason: 'LIKIZO', coverName: 'DEMO COVER' }, NOW), e => e.status === 400 && /Your Staff ID is not filled in/.test(e.message));
  assert.equal(db._dump('leave_requests').length, 0);
  // THE BOX'S SAVE is the Dashboard card's own function on the server (leaderStaffIdSet): after it the same screen, asked for again, recognises the person
  const saved = await portalApi(db, MGR2, 'leaderStaffIdSet', { staffId: ' ' + M2.toLowerCase() + ' ' }, NOW);
  assert.equal(saved.ok, true); assert.equal(saved.staffId, M2);
  const after = screenOf(db, MGR2);
  const h2 = await after.draw();
  noList(h2);
  assert.ok(/id="lvProfile"/.test(h2) && h2.includes('DEMO MANAGER TWO') && h2.includes(M2) && /id="lvSubmit"/.test(h2), 'recognised: their details and the form');
  assert.equal(/askIdInput|askIdNote/.test(h2), false, 'and the box is gone');
});

test('THE OTHER REASONS a person is not recognised are said in the server\'s words, with no box and no list: a record HR switched off, a record of another role', async () => {
  const off = book(); off.staff_registry.find(s => s.id === M1).status = 'Inactive';
  const a = await screenOf(fakeDb(off), MGR1).draw();
  noList(a);
  assert.ok(/Staff ID iliyo kwenye msimbo wako haitumiki/.test(a) && /Ask HR to look at it/.test(a));
  assert.equal(/askIdInput|Huna Staff ID bado|id="lvSubmit"/.test(a), false, 'the Staff ID is there, so there is no box; and no form');
  const other = book(); other.access_codes.find(c => c.code === 'ZQ-M1').staff_id = F1;   // a manager's code that carries a field officer's record
  const b = await screenOf(fakeDb(other), MGR1).draw();
  noList(b);
  // since handbook Part 342 the record follows the code at a sign-in, so the way out named is a sign-in, and HR only for a zone the code cannot give
  assert.ok(/Your HR record has another role or zone than this sign-in/.test(b) && /Sign in again \(HOPE Calls, or here with your own code\): the HR record follows the code you sign in with/.test(b)
    && /If it still says this, ask HR to set the right zone\./.test(b));
  assert.equal(/Ask HR to set the right role/.test(b), false, 'HR is no longer sent a role to set: the code gives it');
  assert.equal(/askIdInput|id="lvSubmit"/.test(b), false);
  assert.equal(b.includes('DEMO OFFICER ONE'), false, 'and the record it carries is not shown as theirs');
});

test('AN APPROVER: recognised, they see their own requests on this screen; not recognised, the role\'s history of the zone as before; the admin picks the staff member and is told why', async () => {
  const db = fakeDb(book());
  await portalApi(db, MGR1, 'leaveRequest', { startDate: '2026-12-28', endDate: '2026-12-29', reason: 'LIKIZO', coverName: 'DEMO COVER' }, NOW);
  await portalApi(db, GMO1, 'leaveRequest', { startDate: '2027-01-04', endDate: '2027-01-05', reason: 'LIKIZO', coverName: 'DEMO COVER' }, NOW);
  // the recognised approver: their own one request, no names column
  const g1 = screenOf(db, GMO1);
  const h1 = await g1.draw();
  noList(h1);
  assert.deepEqual(g1.S.rows.map(r => r.start_date), ['2027-01-04'], 'their own request, and not the manager\'s'); assert.equal(g1.S.cols.some(c => c.key === 'staff_name'), false);
  assert.match(g1.S.foot, /Historia yako/);
  // an approver nothing proves: told to fill the Staff ID in, and the history of their role in the zone is under it, as it always was
  const g2 = screenOf(db, GMO2);
  const h2 = await g2.draw();
  noList(h2);
  assert.ok(/id="askIdInput"/.test(h2));
  assert.deepEqual(g2.S.rows.map(r => r.staff_id), [G1], 'the GMO role\'s requests in the zone');
  assert.ok(g2.S.cols.some(c => c.key === 'staff_name'));
  // THE ADMIN still chooses: the staff member, never "your name"
  const ad = screenOf(db, ADMIN);
  const ha = await ad.draw();
  assert.ok(/<select data-arg="staffId">/.test(ha) && /Mfanyakazi \/ Staff member \*/.test(ha) && /chagua mfanyakazi \/ pick the staff member/.test(ha));
  assert.ok(/id="askPickWhy"/.test(ha) && /Orodha hii ni ya admin tu/.test(ha) && /Staff themselves never pick a name/.test(ha), 'told why an admin has a list and staff have none');
  assert.ok(/Chagua mfanyakazi kuona fomu/.test(ha) && !/id="lvSubmit"/.test(ha));
  assert.equal(/jina lako|your name/i.test(ha), false, 'an admin is never told to pick its own name');
  assert.equal(/askIdInput|Huna Staff ID bado/.test(ha), false);
  for (const name of ['DEMO OFFICER ONE', 'DEMO MANAGER ONE', 'DEMO MANAGER TWO', 'DEMO GMO ONE']) assert.ok(ha.includes('>' + name + ' \u00b7'), 'the admin\'s list has ' + name);
  const picked = screenOf(db, ADMIN, { args: { staffId: M2 } });
  const hp = await picked.draw();
  assert.ok(new RegExp('<option value="' + M2.replace(/\//g, '\\/') + '" selected>').test(hp) && /id="lvSubmit"/.test(hp), 'the picked staff member stays chosen and the form is there');
  assert.equal((hp.match(/class="facts"/g) || []).length, 1, 'the picked person\'s facts, once');
  assert.equal(/id="lvProfile"/.test(hp), false, 'a picked person is not drawn as "you"');
});

test('A BOOK WITHOUT THE STAFF ID COLUMN proves nobody, so it keeps the list of the role\'s names in the zone, as every book did until 26 Dec 2026', async () => {
  const db = fakeDb(book(), { missingColumns: NO_STAFF_ID_COLUMNS });
  const v = screenOf(db, MGR2, { dev: 'a-phone' });
  const h = await v.draw();
  assert.ok(/<select data-arg="staffId">/.test(h) && /Jina lako \/ Your name \*/.test(h) && /chagua jina lako \/ pick your name/.test(h), 'the old list');
  assert.ok(/id="askPickWhy"/.test(h) && /Majina ya wadhifa wako katika zone yako tu/.test(h) && /Only your role&#39;s names in your zone/.test(h));
  assert.ok(h.includes('>DEMO MANAGER ONE \u00b7') && h.includes('>DEMO MANAGER TWO \u00b7') && !h.includes('DEMO GMO ONE \u00b7') && !h.includes('DEMO OFFICER ONE \u00b7'), 'only the names of their own role');
  assert.ok(/Chagua jina lako kuona fomu/.test(h));
  assert.equal(/askIdInput|askIdNote/.test(h), false);
});
