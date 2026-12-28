/* A CODE THAT SEVERAL PEOPLE SHARE IS SIGNED IN WITH EACH PERSON'S OWN STAFF ID, IN A REAL BROWSER: the repository's OWN server (server.js: the real routes, the real
   pages of public/, the real handlers of api/) over the repository's own fake database, driven by a real Chromium. Handbook Part 334; api/_lib/own-id.js; brand.js HOPEId.

     "so then ill give cs agents thier IDs and prevent their sign in without ID"                                  -- the owner, 26 Dec 2026

   What it proves, with made-up people:

     A. NOBODY NAMED (the default): customer service's one code signs in alone at the portal, at the launcher and at HOPE Calls exactly as before, and NO Staff ID box
        is drawn anywhere on the portal's or the launcher's sign-in;
     B. THE ADMIN NAMES THE ROLE on Settings, in the second box of the card "Who signs in with a staff ID": the box is empty to begin with, a name that is no role is
        refused in words that say which name and that nothing was saved, the role as typed is saved, and the save is on the audit record;
     C. FROM THEN ON, in a browser:
        1. the portal's sign-in refuses the code alone in the rule's words (both languages), draws ONE Staff ID box right under the code box (empty, focused, marked
           "Staff ID"), keeps nothing; an ID HR does not hold and one HR has switched off are each refused in their own words; the person's own ID lets them in, the
           sidebar names THEM as HR spells them, the browser keeps the code and the ID together and a reload stays in; the code box never shows the ID;
        2. the Advance request knows the person: no list of names, no "pick your name", and it says how they were recognised;
        3. after a sign-out the device draws the box at once at the portal's sign-in, EMPTY (nobody's Staff ID is filled in for them); a person whose code is their own
           (a manager) signs in there with the box left empty, and the device then stops drawing it;
        4. A TAB THAT WAS ALREADY OPEN under the code alone is told the rule's words at its next request (not "your access code is no longer current"), the code it
           kept is dropped, and the portal's sign-in then has the box waiting;
        5. the launcher (/?menu=1) with a kept code: the code is put back in its box, the words are said and the Staff ID box is drawn; the ID signs the person in;
           and THE PORTAL OPENED AFRESH in a browser that kept the code alone is not left at a silent sign-in box: the words are said, the box is drawn, the kept code is
           dropped; the code with the person's own ID then signs them in;
        6. HOPE Calls' sign-in: the code alone is refused in the rule's words, a wrong ID in its own, the person's own ID signs them in; the code itself is given
           NOBODY's Staff ID; the switch to the system opens the portal as that person with nothing typed again;
        7. a HOPE Calls handset that was signed in before the rule is NOT put out (the call app never slows down for this);
        8. the admin and a manager sign in with their own codes as before, and no box is drawn for them on a fresh device;
        9. at a phone's width the box sits inside the screen, under the code box, on the portal's sign-in and on the launcher;
     D. TAKING THE ROLE OFF the box lets the code alone in again at once;
     E. no page error anywhere.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/shared-code-staff-id.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures. Exit code 0 = everything passed. Every name, code and staff ID is made up for this file. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const OWN = await import(path.join(ROOT, 'api/_lib/own-id.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));

const A1 = 'DCS/001/2026', A2 = 'DCS/002/2026', GONE = 'DCS/009/2026', MG = 'DMN/003/2026', NOPE = 'DZZ/999/2026';
const DESK = 'ZQCS11', MGR = 'ZQMN11', ADM = 'ZQAD11';
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [{ team: 'NORTH ONE', zone: 'NORTH', gmo: 'DEMO GMO ONE', manager: 'DEMO MANAGER ONE', bike: null, team_code: 'NOR123' }],
  roles: [
    { role: 'CUSTOMER SERVICE', tabs: ['dashboard', 'advreq', 'leavereq'] },
    { role: 'MANAGER', tabs: ['dashboard', 'advreq'], approver_role: 'GMO' },
    { role: 'GMO', tabs: ['dashboard', 'advreq', 'advappr'] },
    { role: 'FIELD OFFICER', tabs: ['followup'] },
  ],
  access_codes: [
    { code: ADM, name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [], staff_id: null },
    { code: DESK, name: 'THE DESK', role: 'Customer Service', teams: [], tabs: [], staff_id: null },            // ONE code for every agent
    { code: MGR, name: 'DEMO MANAGER ONE', role: 'MANAGER', teams: ['NORTH ONE'], tabs: [], staff_id: MG },
  ],
  staff_registry: [
    { id: A1, name: 'DEMO AGENT ONE', role: 'Customer Service', zone: 'HQ', status: 'Active', phone: '0712000001', bank: 'DEMO BANK', account: '0150000011' },
    { id: A2, name: 'DEMO AGENT TWO', role: 'Customer Service', zone: 'HQ', status: 'Active', phone: '0712000002', bank: 'DEMO BANK', account: '0150000022' },
    { id: GONE, name: 'DEMO AGENT GONE', role: 'Customer Service', zone: 'HQ', status: 'Inactive', phone: '0712000009' },
    { id: MG, name: 'DEMO MANAGER ONE', role: 'Manager - NORTH ONE', zone: 'NORTH', status: 'Active', phone: '0712000003', bank: 'DEMO BANK', account: '0150000033' },
  ],
  call_agents: [], call_users: [], call_logs: [], advance_requests: [], leave_requests: [], bundle_requests: [], audit_log: [], hints: [], performance_records: [], team_holders: [],
  claudian_chats: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [], received_payments: [], complaints: [],
  customer_locations: [],
}, { rpc: { call_board_rollup: () => ({ w: [], t: [] }) } });
/* The handlers of api/ read the module's own client: it is pointed at the made-up book for the life of this process. */
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 420) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const LAPTOP = { width: 1366, height: 900 }, PHONE = { width: 390, height: 800 };
const UA_PHONE = 'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, name) }).catch(() => {}); };
/** A browser of its own for each device (its own storage). */
async function deviceOf(label, { phone = false } = {}) {
  const ctx = await browser.newContext({ viewport: phone ? PHONE : LAPTOP, serviceWorkers: 'block', ...(phone ? { userAgent: UA_PHONE } : {}) });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(12000);
  return page;
}
const settled = (page, ms) => page.waitForTimeout(ms || 450);

/* ---- the three sign-in screens, as a person meets them ---- */
/** The sign-in box of the page on screen: the code box, the Staff ID box under it (if drawn), the words, and what the browser keeps. */
const boxState = page => page.evaluate(() => {
  const code = document.querySelector('input[data-own-id]');
  const holder = document.querySelector('[data-own-id-box]');
  const id = holder ? holder.querySelector('input') : null;
  const r = el => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), width: Math.round(b.width) }; };
  const errEl = document.getElementById('inErr') || document.querySelector('#view .err');
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return 'ERR'; } };
  return {
    entered: typeof S === 'object' && !!(S && S.me),
    codeValue: code ? code.value : null, codeRect: r(code),            // the box a person sees (its wrapper also holds the page's margin under it)
    boxes: document.querySelectorAll('[data-own-id-box]').length,
    id: id ? { value: id.value, placeholder: id.placeholder, focused: document.activeElement === id, cls: id.className, rect: r(id), note: holder.innerText.replace(/\s+/g, ' ').trim() } : null,
    err: errEl ? errEl.textContent.replace(/\s+/g, ' ').trim() : '',
    name: (document.getElementById('meName') || {}).textContent || '',
    stored: get('hopeCode') || '', mark: get('hopeIdAsk') || '',
    body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 900),
  };
});
async function portalOpen(page) {
  await page.goto(base + '/portal');
  await page.waitForFunction(() => (typeof S === 'object' && !!S.me) || (!!document.getElementById('signin') && !document.getElementById('signin').classList.contains('booting')), null, { timeout: 12000 }).catch(() => {});
  await page.waitForFunction(() => !!window.HOPEId, null, { timeout: 12000 }).catch(() => {});
  await settled(page);
}
/** Press the portal's Sign in with what is typed and wait for the page to say something or let the person in. */
async function portalPress(page) {
  await page.evaluate(() => { document.getElementById('inErr').textContent = ''; });
  await page.click('#inBtn');
  await page.waitForFunction(() => (typeof S === 'object' && !!S.me) || ((document.getElementById('inErr') || {}).textContent || '').trim().length > 0, null, { timeout: 12000 }).catch(() => {});
  await settled(page, 600);
  return boxState(page);
}
async function portalSignIn(page, code, staffId) {
  await portalOpen(page);
  await page.fill('#code', code);
  if (staffId != null) await page.fill('[data-own-id-box] input', staffId);
  return portalPress(page);
}
const callState = page => page.evaluate(() => {
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return 'ERR'; } };
  return {
    entered: typeof S === 'object' && !!S.entered,
    regShown: !!document.getElementById('scrRegister') && !document.getElementById('scrRegister').classList.contains('hide'),
    err: ((document.getElementById('regErr') || {}).innerText || '').replace(/\s+/g, ' ').trim(),
    note: ((document.getElementById('regStaffIdNote') || {}).innerText || '').replace(/\s+/g, ' ').trim(),
    stored: get('hopeCode') || '',
  };
});
async function callOpen(page) {
  await page.goto(base + '/call');
  await page.waitForFunction(() => (typeof S === 'object' && !!S.entered) || (!!document.getElementById('scrRegister') && !document.getElementById('scrRegister').classList.contains('hide')), null, { timeout: 15000 }).catch(() => {});
  await settled(page, 600);
}
/** A leader's sign-in at HOPE Calls: the phone, the access code and, when given, the Staff ID. The form is left as it is between presses, as a person leaves it. */
async function callPress(page, { phone, code, staffId }) {
  await page.click('.regToggleBtn[data-role="leader"]');
  await page.fill('#regPhone', phone); await page.fill('#regCode', code); await page.fill('#regStaffId', staffId || '');
  await page.evaluate(() => { document.getElementById('regErr').innerHTML = ''; });
  await page.click('#regBtn');
  await page.waitForFunction(() => (typeof S === 'object' && !!S.entered) || ((document.getElementById('regErr') || {}).innerText || '').trim().length > 0, null, { timeout: 15000 }).catch(() => {});
  await settled(page, 900);
  return callState(page);
}
const row = key => (db._dump('settings').find(r => r.key === key) || {}).value;
const deskRow = () => db._dump('access_codes').find(r => r.code === DESK);
const said = (text, words) => { const [sw, en] = words.split(' / '); return text.includes(sw.trim()) && text.includes(en.trim()); };      // a page that shows both (the launcher)
const saidEn = (text, words) => { const [sw, en] = words.split(' / '); return text.includes(en.trim()) && !text.includes(sw.trim()); };   // the portal and HOPE Calls: one language at a time, English first
const PAIR1 = DESK + OWN.OWN_ID_SEP + A1, PAIR2 = DESK + OWN.OWN_ID_SEP + A2;

/* ------------------------------------------------------------------------------------------------ A. nobody named */
const pOpen = await deviceOf('agent, a tab left open');
let st = await portalSignIn(pOpen, DESK);
check('A nobody named: the shared code signs in alone at the portal, as before', st.entered && /THE DESK/.test(st.name) && st.stored === DESK, JSON.stringify(st).slice(0, 300));
check('A and no Staff ID box was drawn, and the device is not marked', st.boxes === 0 && st.mark === '', JSON.stringify({ boxes: st.boxes, mark: st.mark }));
const pLaunch = await deviceOf('agent, the launcher');
await pLaunch.goto(base + '/?menu=1'); await pLaunch.waitForSelector('#code'); await settled(pLaunch);
st = await boxState(pLaunch);
check('A the launcher\'s sign-in has no Staff ID box either', st.boxes === 0, JSON.stringify(st.id));
await pLaunch.fill('#code', DESK); await pLaunch.click('#go');
await pLaunch.waitForSelector('#out'); await settled(pLaunch);
st = await boxState(pLaunch);
check('A the shared code signs in alone at the launcher, and the code is what is kept', /THE DESK/.test(st.body) && st.stored === DESK, st.body.slice(0, 160));
const pHandset = await deviceOf('agent, a HOPE Calls handset from before the rule', { phone: true });
await callOpen(pHandset);
let cs = await callPress(pHandset, { phone: '0712000101', code: DESK });
check('A the shared code signs in to HOPE Calls with no Staff ID, as before', cs.entered && cs.stored === DESK && db._dump('call_users').length === 1, JSON.stringify(cs));

/* ------------------------------------------------------------------------------------------------ B. the admin names the role */
const pAdmin = await deviceOf('the admin');
st = await portalSignIn(pAdmin, ADM);
check('B the admin signs in with the code alone, and no box is drawn', st.entered && st.boxes === 0 && st.stored === ADM, JSON.stringify(st).slice(0, 200));
const openSettings = async page => { await page.evaluate(() => go('settings')); await page.waitForSelector('#cfg_OWN_ID_ROLES', { timeout: 12000 }); await settled(page); };
await openSettings(pAdmin);
let card = await pAdmin.evaluate(() => {
  const own = document.getElementById('cfg_OWN_ID_ROLES'), first = document.getElementById('cfg_CALL_ID_ROLES'), save = document.getElementById('cfgSave_callStaffId');
  const c = own.closest('.card');                                  // the whole card: its title, its boxes and its Save
  const all = c ? Array.from(c.querySelectorAll('input')) : [];
  return { found: !!c && c.contains(first) && c.contains(save), text: c ? c.innerText.replace(/\s+/g, ' ') : '', order: all.map(i => i.id), value: own.value };
});
check('B the card "Who signs in with a staff ID" holds the box, SECOND, after the leaders\' box', card.found && /Who signs in with a staff ID/.test(card.text) && card.order.indexOf('cfg_OWN_ID_ROLES') === card.order.indexOf('cfg_CALL_ID_ROLES') + 1, JSON.stringify(card.order));
check('B the box is EMPTY: nobody is asked until the admin types a role', card.value === '' && row(OWN.OWN_ID_KEY) === undefined, JSON.stringify([card.value, row(OWN.OWN_ID_KEY)]));
check('B the card says what it does and when to type it: after the staff IDs are given', /Roles that share one code: each person signs in with their own staff ID/.test(card.text) && /Type it AFTER you have given them their staff IDs/.test(card.text) && /Blank = nobody/.test(card.text) && /Whoever can open Settings is never asked/.test(card.text), card.text.slice(0, 200));
if (process.env.SHOTS) await pAdmin.locator('#cfg_OWN_ID_ROLES').scrollIntoViewIfNeeded().catch(() => {});
await shot(pAdmin, 'own-1-settings-card.png');
const saveCard = async (page, value, done) => {
  await page.fill('#cfg_OWN_ID_ROLES', value);
  await page.click('#cfgSave_callStaffId');
  await page.waitForFunction(re => new RegExp(re).test((document.getElementById('cfgOut_callStaffId') || {}).textContent || ''), done, { timeout: 12000 }).catch(() => {});
  await settled(page);
  return page.evaluate(() => (document.getElementById('cfgOut_callStaffId') || {}).textContent || '');
};
let out = await saveCard(pAdmin, 'CUSTOMER CARE', 'Nothing was saved|Saved');
check('B a name that is no role is refused, by name, in the switch\'s language, and nothing is saved', !/Hakuna wadhifa/.test(out) && /There is no role called: "CUSTOMER CARE"/.test(out) && /Nothing was saved/.test(out) && !row(OWN.OWN_ID_KEY), out);
out = await saveCard(pAdmin, 'customer service', 'Saved');
check('B the role is saved as typed, and the card says Saved', /^Saved\./.test(out) && !/Imehifadhiwa/.test(out) && !!OWN.ownIdRole(OWN.parseOwnIdRoles(row(OWN.OWN_ID_KEY)), 'CUSTOMER SERVICE'), JSON.stringify([out, row(OWN.OWN_ID_KEY)]));
await new Promise(r => setTimeout(r, 200));
check('B the save is on the audit record, under the admin\'s name', db._dump('audit_log').some(a => (a.fn || a.action) === 'settingSet' && /THE ADMIN/.test(JSON.stringify(a)) && /OWN_ID_ROLES/.test(JSON.stringify(a))), JSON.stringify(db._dump('audit_log').slice(-1)).slice(0, 300));
await shot(pAdmin, 'own-2-settings-saved.png');

/* ------------------------------------------------------------------------------------------------ C1. the portal's sign-in */
const pAgent = await deviceOf('agent one, a fresh browser');
st = await portalSignIn(pAgent, DESK);
check('C1 the code alone is refused at the portal\'s sign-in, in the rule\'s words, in the portal\'s language', !st.entered && saidEn(st.err, OWN.OWN_ID_BLANK), st.err);
check('C1 ONE Staff ID box is drawn right under the code box: empty, focused, marked "Staff ID", in the page\'s own look',
  st.boxes === 1 && !!st.id && st.id.value === '' && st.id.focused && st.id.placeholder === 'Staff ID' && st.id.rect.top - st.codeRect.bottom >= 6 && st.id.rect.top - st.codeRect.bottom < 40 && Math.abs(st.id.rect.left - st.codeRect.left) < 3,
  JSON.stringify({ boxes: st.boxes, id: st.id, code: st.codeRect }));
check('C1 it says whose ID it is and that a code of one\'s own needs none', !!st.id && /Your own staff ID/.test(st.id.note) && /if the code is yours alone, leave this empty/.test(st.id.note), st.id && st.id.note);
check('C1 nothing is kept of a refused sign-in, and the code typed is still in its box', st.stored === '' && st.codeValue === DESK, JSON.stringify([st.stored, st.codeValue]));
await shot(pAgent, 'own-3-portal-asked.png');
await pAgent.fill('[data-own-id-box] input', NOPE);
st = await portalPress(pAgent);
check('C1 an ID HR does not hold is refused in its own words', !st.entered && saidEn(st.err, OWN.OWN_ID_UNKNOWN) && st.boxes === 1 && st.stored === '', st.err);
await pAgent.fill('[data-own-id-box] input', GONE);
st = await portalPress(pAgent);
check('C1 an ID HR has switched off is refused in its own words', !st.entered && saidEn(st.err, OWN.OWN_ID_INACTIVE) && st.boxes === 1 && st.stored === '', st.err);
await pAgent.fill('[data-own-id-box] input', '');
await pAgent.type('[data-own-id-box] input', ' dcs/001/2026 ');
const typed = await pAgent.evaluate(() => document.querySelector('[data-own-id-box] input').value);
check('C1 what is typed in the box goes to capitals as it is typed', typed === ' DCS/001/2026 ', JSON.stringify(typed));
st = await portalPress(pAgent);
check('C1 the person\'s own Staff ID lets them in, and the sidebar names THEM as HR spells them', st.entered && /DEMO AGENT ONE/.test(st.name) && !/THE DESK/.test(st.name), st.name);
check('C1 the browser keeps the code and the ID together, and remembers that this device signs in by Staff ID', st.stored === PAIR1 && st.mark === '1', JSON.stringify([st.stored, st.mark]));
await shot(pAgent, 'own-4-portal-in.png');
await portalOpen(pAgent);
st = await boxState(pAgent);
check('C1 a reload stays signed in, as the same person', st.entered && /DEMO AGENT ONE/.test(st.name) && st.stored === PAIR1, JSON.stringify([st.entered, st.name]));

/* ------------------------------------------------------------------------------------------------ C2. the request screens */
await pAgent.evaluate(() => go('advreq'));
await pAgent.waitForSelector('#askIdNote, #advProfile, #view select[data-arg], #advAmount'); await settled(pAgent, 600);
let req = await pAgent.evaluate(() => ({ text: document.getElementById('view').innerText.replace(/\s+/g, ' '), lists: document.querySelectorAll('#view select[data-arg]').length, profile: !!document.getElementById('advProfile'), box: !!document.getElementById('askIdInput') }));
check('C2 the Advance request knows the person: their own details, no list of names, no box asking for a Staff ID', req.profile && req.lists === 0 && !req.box && /DEMO AGENT ONE/.test(req.text), req.text.slice(0, 260));
check('C2 it says how they were recognised, and never "pick your name"', /Identified by the Staff ID you signed in with\./.test(req.text) && !/Imetambuliwa/.test(req.text) && !/chagua jina lako|pick your name/i.test(req.text), req.text.slice(0, 260));
await shot(pAgent, 'own-5-advance-request.png');

/* ------------------------------------------------------------------------------------------------ C3. the same device, after a sign-out */
await pAgent.evaluate(() => { try { localStorage.removeItem('hopeCode'); } catch (e) {} });       // what a sign-out leaves: no code; the device's mark stays
await portalOpen(pAgent);
st = await boxState(pAgent);
check('C3 a device that signed in by Staff ID draws the box at once at the next sign-in, EMPTY: nobody\'s Staff ID is filled in for them', !st.entered && st.boxes === 1 && st.id.value === '' && st.codeValue === '' && st.mark === '1', JSON.stringify({ boxes: st.boxes, id: st.id && st.id.value, code: st.codeValue }));
await shot(pAgent, 'own-6-portal-box-waiting.png');
await pAgent.fill('#code', MGR);
st = await portalPress(pAgent);
check('C3 a manager signs in there with their own code and the box left empty; exactly the code is kept', st.entered && /DEMO MANAGER ONE/.test(st.name) && st.stored === MGR, JSON.stringify([st.entered, st.name, st.stored]));
check('C3 and the device stops drawing the box', st.mark === '', st.mark);

/* ------------------------------------------------------------------------------------------------ C4. a tab that was already open */
await pOpen.evaluate(() => { try { go('advreq'); } catch (e) {} });
await pOpen.waitForFunction(() => /Ingia upya \/ Sign in/.test(document.body.innerText), null, { timeout: 12000 }).catch(() => {});
await settled(pOpen, 600);
st = await boxState(pOpen);
check('C4 a tab that was open under the code alone is told the rule\'s words at its next request', saidEn(st.body, OWN.OWN_ID_BLANK), st.body.slice(0, 300));
check('C4 and NOT that the access code is no longer current', !/no longer current|si wa sasa/.test(st.body), st.body.slice(0, 300));
check('C4 the code it kept is dropped, and the device will draw the box', st.stored === '' && st.mark === '1', JSON.stringify([st.stored, st.mark]));
await shot(pOpen, 'own-7-open-tab.png');
await portalOpen(pOpen);
st = await boxState(pOpen);
check('C4 the portal\'s sign-in then has the Staff ID box waiting', !st.entered && st.boxes === 1 && st.id.value === '', JSON.stringify({ boxes: st.boxes }));
await pOpen.fill('#code', DESK); await pOpen.fill('[data-own-id-box] input', A2);
st = await portalPress(pOpen);
check('C4 and the second agent signs in on the SAME code with their own ID, as themselves', st.entered && /DEMO AGENT TWO/.test(st.name) && st.stored === PAIR2, JSON.stringify([st.name, st.stored]));

/* ------------------------------------------------------------------------------------------------ C5. the launcher, with a kept code */
await pLaunch.goto(base + '/?menu=1');
await pLaunch.waitForSelector('[data-own-id-box] input', { timeout: 12000 }).catch(() => {});
await settled(pLaunch, 600);
st = await boxState(pLaunch);
check('C5 the launcher, holding the code alone: the words are said, the code is back in its box and the Staff ID box is drawn, empty', said(st.err, OWN.OWN_ID_BLANK) && st.codeValue === DESK && st.boxes === 1 && st.id.value === '' && st.stored === '', JSON.stringify({ err: st.err.slice(0, 80), code: st.codeValue, boxes: st.boxes, stored: st.stored }));
check('C5 the box sits under the code box with a gap of its own (the launcher leaves none: the two boxes must not touch), as wide as the code box', !!st.id && st.id.rect.top - st.codeRect.bottom >= 6 && st.id.rect.top - st.codeRect.bottom < 40 && Math.abs(st.id.rect.width - st.codeRect.width) < 3, JSON.stringify([st.id && st.id.rect, st.codeRect]));
await shot(pLaunch, 'own-8-launcher-asked.png');
await pLaunch.fill('[data-own-id-box] input', A1);
await pLaunch.click('#go'); await pLaunch.waitForSelector('#out'); await settled(pLaunch);
st = await boxState(pLaunch);
check('C5 the ID signs the person in at the launcher, by name, and the pair is kept', /DEMO AGENT ONE/.test(st.body) && st.stored === PAIR1, st.body.slice(0, 160));

/* ------------------------------------------------------------------------------------------------ C5b. the portal, opened afresh on a kept code */
const pKept = await deviceOf('an agent whose browser kept the code alone from before the rule');
await portalOpen(pKept);
await pKept.evaluate(c => { try { localStorage.setItem('hopeCode', c); localStorage.setItem('hopeCodeWeek', lastFridayKey_()); } catch (e) {} }, DESK);   // as the portal's own sign-in left it
await portalOpen(pKept);
await pKept.waitForSelector('[data-own-id-box] input', { timeout: 12000 }).catch(() => {});
await settled(pKept, 600);
st = await boxState(pKept);
check('C5b the portal, opened in a browser that kept the code alone, is not left at a silent sign-in box: the rule\'s words are said and the Staff ID box is drawn, empty', !st.entered && saidEn(st.err, OWN.OWN_ID_BLANK) && st.boxes === 1 && !!st.id && st.id.value === '', JSON.stringify({ entered: st.entered, err: st.err.slice(0, 80), boxes: st.boxes }));
check('C5b the code it kept is dropped: the sign-in box, with the Staff ID box under it, is the way back in', st.stored === '' && st.codeValue === '', JSON.stringify([st.stored, st.codeValue]));
await pKept.fill('#code', DESK); await pKept.fill('[data-own-id-box] input', A1);
st = await portalPress(pKept);
check('C5b and the code with the person\'s own ID signs them in there, by name; the pair is kept and the device draws the box from now on', st.entered && /DEMO AGENT ONE/.test(st.name) && st.stored === PAIR1 && st.mark === '1', JSON.stringify([st.entered, st.name, st.stored, st.mark]));

/* ------------------------------------------------------------------------------------------------ C6. HOPE Calls' sign-in */
const pCall = await deviceOf('agent two, a fresh HOPE Calls handset', { phone: true });
await callOpen(pCall);
await pCall.click('.regToggleBtn[data-role="leader"]');
cs = await callState(pCall);
check('C6 HOPE Calls\' leader sign-in says the Staff ID is optional unless it is asked for, and names HR', /unless you are asked for it \(a shared code\)/.test(cs.note) && /check with your GMO or HR/.test(cs.note), cs.note);
const usersBefore = db._dump('call_users').length;
cs = await callPress(pCall, { phone: '0712000102', code: DESK });
check('C6 the code alone is refused at HOPE Calls\' sign-in, in the rule\'s words, and nobody is registered', !cs.entered && saidEn(cs.err, OWN.OWN_ID_BLANK) && db._dump('call_users').length === usersBefore, cs.err);
await shot(pCall, 'own-9-call-asked.png');
cs = await callPress(pCall, { phone: '0712000102', code: DESK, staffId: NOPE });
check('C6 an ID HR does not hold is refused in the rule\'s own words (get it from HR)', !cs.entered && saidEn(cs.err, OWN.OWN_ID_UNKNOWN) && db._dump('call_users').length === usersBefore, cs.err);
cs = await callPress(pCall, { phone: '0712000102', code: DESK, staffId: A2 });
check('C6 the person\'s own Staff ID signs them in', cs.entered && db._dump('call_users').length === usersBefore + 1, JSON.stringify(cs));
check('C6 the handset keeps the code and the ID together for the way to the system', cs.stored === PAIR2, cs.stored);
check('C6 the handset\'s own row carries the ID, and the CODE is given nobody\'s', db._dump('call_users').some(u => u.staff_id === A2) && deskRow().staff_id == null, JSON.stringify([db._dump('call_users').map(u => u.staff_id), deskRow().staff_id]));
await portalOpen(pCall);
st = await boxState(pCall);
check('C6 the switch to the system opens the portal as that person, with nothing typed again', st.entered && /DEMO AGENT TWO/.test(st.name), JSON.stringify([st.entered, st.name, st.err]));

/* ------------------------------------------------------------------------------------------------ C7. a handset from before the rule */
await callOpen(pHandset);
cs = await callState(pHandset);
check('C7 a HOPE Calls handset that was signed in before the rule is NOT put out', cs.entered && !cs.regShown, JSON.stringify(cs));

/* ------------------------------------------------------------------------------------------------ C8. the others */
const pMgr = await deviceOf('a manager, a fresh browser');
st = await portalSignIn(pMgr, MGR);
check('C8 a manager signs in with their own code as before, and no box is drawn for them', st.entered && /DEMO MANAGER ONE/.test(st.name) && st.boxes === 0 && st.stored === MGR && st.mark === '', JSON.stringify([st.entered, st.boxes, st.stored]));
const pAdmin2 = await deviceOf('the admin, another browser');
st = await portalSignIn(pAdmin2, ADM);
check('C8 the admin too: whoever can open Settings is never asked', st.entered && st.boxes === 0 && st.stored === ADM, JSON.stringify([st.entered, st.boxes]));

/* ------------------------------------------------------------------------------------------------ C9. at a phone's width */
const pSmall = await deviceOf('agent one, a phone browser', { phone: true });
st = await portalSignIn(pSmall, DESK);
const inside = s2 => !!s2.id && s2.id.rect.left >= 0 && s2.id.rect.left + s2.id.rect.width <= PHONE.width && s2.id.rect.top - s2.codeRect.bottom >= 6;
check('C9 at a phone\'s width the portal\'s box is asked for the same way and sits inside the screen, under the code box', !st.entered && saidEn(st.err, OWN.OWN_ID_BLANK) && st.boxes === 1 && inside(st), JSON.stringify([st.id && st.id.rect, st.codeRect]));
await shot(pSmall, 'own-10-portal-phone.png');
await pSmall.evaluate(c => { try { localStorage.setItem('hopeCode', c); } catch (e) {} }, DESK);      // a phone that kept the code alone from before the rule
await pSmall.goto(base + '/?menu=1');
await pSmall.waitForSelector('[data-own-id-box] input', { timeout: 12000 }).catch(() => {});
await settled(pSmall, 600);
st = await boxState(pSmall);
check('C9 and the launcher\'s too', said(st.err, OWN.OWN_ID_BLANK) && st.boxes === 1 && inside(st) && st.codeValue === DESK, JSON.stringify([st.id && st.id.rect, st.codeRect, st.err.slice(0, 60)]));
await shot(pSmall, 'own-11-launcher-phone.png');

/* ------------------------------------------------------------------------------------------------ D. the role is taken off */
out = await saveCard(pAdmin, '', 'Saved');
check('D the admin empties the box and saves', /Saved/.test(out) && OWN.parseOwnIdRoles(row(OWN.OWN_ID_KEY)).length === 0, JSON.stringify([out, row(OWN.OWN_ID_KEY)]));
const pAfter = await deviceOf('an agent, after the role is taken off');
st = await portalSignIn(pAfter, DESK);
check('D the code alone signs in again at once, as it did before', st.entered && /THE DESK/.test(st.name) && st.boxes === 0 && st.stored === DESK, JSON.stringify([st.entered, st.name, st.err]));

/* ------------------------------------------------------------------------------------------------ E. the pages */
check('E no page error anywhere', errs.length === 0, errs.join(' | '));

await browser.close(); server.close();
for (const l of ok) console.log('  ok   ' + l);
for (const l of fail) console.log('  FAIL ' + l);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
