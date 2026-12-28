/* THE LINK RULE IN A REAL BROWSER: the repository's OWN server (server.js: the real routes of vercel.json, the real pages of public/, the real handlers of api/)
   over the repository's own fake database, driven by a real Chromium. Handbook Part 182; api/_lib/link-gate.js.

     "The hope-pmo vercel dashboard link leaked. Now I need in settings to select roles that can access system only through app. ... Now everyone must
      access system even officers the problem is accessing from where."
     "I want to choose roles that cant access the sytem nor app through link - so detect that at login"            -- the owner, 30 Nov 2026

   What it proves:
     1. NOTHING PICKED (the default): a browser signs in at the portal with a team code and registers at HOPE Calls exactly as before, and the Settings card says so;
     2. THE ADMIN PICKS A ROLE ON THE SETTINGS CARD: the card sits right under "Mfumo kwa watumiaji wote", a role that can open Settings cannot be ticked, Save asks first,
        the row is saved as the roles' own spellings and the save is on the audit record;
     3. A BROWSER OF THE PICKED ROLE IS TURNED AWAY AT LOGIN, in the page's language (the portal opens in English; HOPE Calls says both), with the way to the app: the portal's sign-in (no code is kept), an open tab's next request
        (the page says it once and drops the code), a stored code at load, HOPE Calls' sign-in (nobody is registered), HOPE Calls' boot of a browser handset that was
        registered before the pick, and the launcher (HOPE Live is gone: its old address is the front door); AND A HOPE CALLS BROWSER TAB THAT IS OPEN IS PUT OUT at its next ping and at its next list
        ("so even already logged in roles, if i add them at app only they'll get kicked out from web access"): what the browser remembers goes, it lands on the
        sign-in screen with the words, the handset itself stays registered, and nothing of this is asked of the installed app;
     4. THE INSTALLED APP IS LET IN (a web view with the app's bridge in the window): the same code signs in at the portal and registers at HOPE Calls, and the requests
        say `via: app`;
     5. A PAGE FROM BEFORE THE RULE, which says nothing of where it runs: inside the app it is let in by the web view's mark, and HOPE Calls by the handset id only the
        bridge makes even when the request shows no other mark; in a browser it is turned away;
     6. ROLES THAT ARE NOT PICKED, AND THE ADMIN, COME IN FROM A BROWSER as before (the portal and HOPE Calls);
     7. TAKING THE TICK OFF lets the browser back in at once;
     8. no page error anywhere.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/link-gate.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures. Exit code 0 = everything passed. Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const G = await import(path.join(ROOT, 'api/_lib/link-gate.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));
const APK = JSON.parse(fs.readFileSync(path.join(ROOT, 'app-version.json'), 'utf8')).apkUrl;

const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [
    { team: 'KONGOWE', zone: 'DAR CENTER', gmo: 'A GMO', manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, team_code: 'KON123' },
    { team: 'MBAGALA', zone: 'DAR CENTER', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, team_code: 'MBA456' },
  ],
  access_codes: [
    { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [] },
    { code: 'GMO1', name: 'A GMO', role: 'GMO', teams: ['KONGOWE'], tabs: [] },
    { code: 'COL1', name: 'CATHERINE C', role: 'PMO COLLECTION', teams: ['KONGOWE'], tabs: [] },
  ],
  roles: [
    { role: 'GMO', tabs: ['dashboard', 'followup'] },
    { role: 'PMO COLLECTION', tabs: ['followup'] },
    { role: 'FIELD OFFICER', tabs: ['followup'] },
    { role: 'OPERATIONS', tabs: ['dashboard', 'settings'] },
  ],
  /* HR's registry: since Part 210 an officer registers at HOPE Calls with a phone, a Staff ID the registry holds and the team's code, and the name is read off
     the registry (the name box is hidden). One made-up officer for each handset this check registers or tries to. */
  staff_registry: ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT'].map((n, i) => ({ id: 'DFO/00' + (i + 1) + '/2026', name: 'DEMO OFFICER ' + n,
    role: 'Field Officer - KONGOWE', zone: 'DAR CENTER', status: 'Active', phone: '071200000' + (i + 1) })),
  call_users: [], call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [],
  received_payments: [], complaints: [], customer_locations: [], audit_log: [], hints: [], performance_records: [],
});
/* The handlers of api/ read the module's own client: it is pointed at the made-up book for the life of this process. */
supabase.from = db.from; supabase.rpc = db.rpc;
const warn = console.warn, cerr = console.error; console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 260) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 500|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = (page, name) => (process.env.SHOTS ? page.screenshot({ path: path.join(process.env.SHOTS, name) }) : null);

const UA_WEBVIEW = 'Mozilla/5.0 (Linux; Android 13; SM-A135F Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36';
const UA_PHONE = 'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
/** The app's bridge, as the installed app puts it in the window of every page it shows (MainActivity: addJavascriptInterface(..., "HopeCalls")). */
const bridge = id => ([devId]) => {
  window.HopeCalls = {
    getDeviceId: () => devId, getCalls: () => '[]', setWatermark: () => {}, hasCallLogPermission: () => '1', getManufacturer: () => 'Tecno',
    isIgnoringBatteryOptimizations: () => '1', requestIgnoreBatteryOptimizations: () => {},
  };
};
/** A page from before the rule says nothing of where it runs: its requests are sent on without the word. `forwarded` is what really went on to the server. */
const forwarded = [];
const stripVia = label => async route => {
  const req = route.request();
  const url = req.url().replace(/([?&])via=[^&]*(&|$)/, (m, a, b) => (b ? a : '')).replace(/[?&]$/, '');
  let post = req.postData();
  if (post) { try { const j = JSON.parse(post); delete j.via; post = JSON.stringify(j); } catch (e) { /* not JSON: left as it is */ } }
  forwarded.push({ label, url: url.replace(base, ''), saysVia: /[?&]via=/.test(url) || /"via"/.test(post || '') });
  await route.continue({ url, postData: post || undefined });
};
/** The doors that ask where a request comes from: the portal's sign-in and its functions, and of the call door the sign-in, the boot, a list and the ping. */
const ASKS = s => /^\/api\/(me|portal)\b/.test(s.url) || (/^\/api\/call\b/.test(s.url) && /^api_(callRegister|callBoot|callList|callSync)$/.test(s.fn || ''));

const sent = [];                                                   // what each page really sent to the doors that ask
async function ctxOf(label, { app = null, ua = null, xrw = false, old = false, phone = false } = {}) {
  const ctx = await browser.newContext({
    viewport: phone ? { width: 390, height: 800 } : { width: 1400, height: 900 },
    ...(ua ? { userAgent: ua } : {}),
    ...(xrw ? { extraHTTPHeaders: { 'X-Requested-With': G.APP_PACKAGE } } : {}),
  });
  if (app) await ctx.addInitScript(bridge(app), [app]);
  if (old) await ctx.route('**/api/**', stripVia(label));
  ctx.on('request', r => { if (/\/api\/(me|portal|call)\b/.test(r.url())) { let via = (r.url().match(/[?&]via=([^&]*)/) || [])[1], fn = null; try { const j = JSON.parse(r.postData() || '{}'); if (j.via) via = j.via; fn = j.fn || null; } catch (e) {} sent.push({ label, url: r.url().replace(base, ''), fn, via: via || null }); } });
  ctx.label = label;
  return ctx;
}
async function pageOf(ctx) {
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(ctx.label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(ctx.label + ' console: ' + m.text()); });
  page.dialogs = [];
  page.on('dialog', d => { page.dialogs.push(d.message()); d.accept(); });
  page.setDefaultTimeout(12000);
  return page;
}
const portalState = page => page.evaluate(() => ({
  entered: typeof S === 'object' && !!S.me,
  err: (document.getElementById('inErr') || {}).textContent || '',
  boxShown: !!document.getElementById('signin') && !document.getElementById('signin').classList.contains('hide') && !document.getElementById('signin').classList.contains('booting'),
  name: (document.getElementById('meName') || {}).textContent || '',
  stored: (function () { try { return localStorage.getItem('hopeCode') || ''; } catch (e) { return 'ERR'; } })(),
  link: (function () { const a = document.getElementById('apkGetIn') || document.getElementById('apkGet'); return a ? { href: a.href, shown: a.style.display !== 'none' } : null; })(),
  body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 700),
}));
async function portalOpen(page) {
  await page.goto(base + '/portal');
  await page.waitForFunction(() => (typeof S === 'object' && !!S.me) || (!!document.getElementById('signin') && !document.getElementById('signin').classList.contains('booting')) || !document.getElementById('signin'), null, { timeout: 12000 }).catch(() => {});
  await page.waitForTimeout(500);
}
/** Sign in at the portal with a typed code. Where the browser already holds the code (HOPE Calls' sign-in keeps it as the portal's too, so the switch
    to the system never asks twice) the page signs itself in at load, and that is what is reported. */
async function portalSignIn(page, code) {
  await portalOpen(page);
  if (await page.evaluate(() => typeof S === 'object' && !!S.me)) return portalState(page);
  await page.fill('#code', code);
  await page.click('#inBtn');
  await page.waitForFunction(() => (typeof S === 'object' && !!S.me) || ((document.getElementById('inErr') || {}).textContent || '').trim().length > 0, null, { timeout: 12000 }).catch(() => {});
  await page.waitForTimeout(700);
  return portalState(page);
}
const callState = page => page.evaluate(() => ({
  entered: typeof S === 'object' && !!S.entered,
  regShown: !!document.getElementById('scrRegister') && !document.getElementById('scrRegister').classList.contains('hide'),
  err: ((document.getElementById('regErr') || {}).innerText || '').replace(/\s+/g, ' ').trim(),
  link: (function () { const a = document.getElementById('apkGet'); return a ? { href: a.href, shown: a.style.display !== 'none' } : null; })(),
  dev: (function () { try { return (window.HopeCalls && window.HopeCalls.getDeviceId) ? window.HopeCalls.getDeviceId() : localStorage.getItem('hcDev'); } catch (e) { return 'ERR'; } })(),
}));
async function callOpen(page) {
  await page.goto(base + '/call');
  await page.waitForFunction(() => (typeof S === 'object' && !!S.entered) || (!!document.getElementById('scrRegister') && !document.getElementById('scrRegister').classList.contains('hide')), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(600);
}
async function callRegister(page, { phone, staffId, pass, code }) {
  await callOpen(page);
  if (code) { await page.click('.regToggleBtn[data-role="leader"]'); await page.fill('#regPhone', phone); await page.fill('#regCode', code); }
  else { await page.fill('#regPhone', phone); await page.fill('#regStaffId', staffId); await page.fill('#regPass', pass); }
  await page.click('#regBtn');
  await page.waitForFunction(() => (typeof S === 'object' && !!S.entered) || ((document.getElementById('regErr') || {}).innerText || '').trim().length > 0, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(900);
  return callState(page);
}
const usersNow = () => db._dump('call_users').length;
const pickedRow = () => (db._dump('settings').find(r => r.key === G.LINK_KEY) || {}).value;
const SW = /Cheo chako kinaingia kwa app ya HOPE Calls tu, si kwa kiungo cha wavuti/, EN = /Your role signs in through the installed HOPE Calls app only, not through the web link/;
const saidBoth = (t, what) => check(what + ': the words, in both languages, and nothing else in front of them', SW.test(t) && EN.test(t) && !/^\s*Error:/.test(t), t);
const saidInEnglish = (t, what) => check(what + ': the words, in the page\'s language alone, and nothing else in front of them', EN.test(t) && !SW.test(t) && !/^\s*Error:/.test(t), t);

/* ------------------------------------------------------------------------------------------------ 1. nothing picked */
const cP1 = await ctxOf('browser officer (portal, will make a request)'), pP1 = await pageOf(cP1);
let st = await portalSignIn(pP1, 'KON123');
check('1 nothing picked: a team code signs in at the portal in a browser, as before', st.entered && /KONGOWE/.test(st.name) && st.stored === 'KON123', JSON.stringify(st));
const cP2 = await ctxOf('browser officer (portal, will reload)'), pP2 = await pageOf(cP2);
st = await portalSignIn(pP2, 'KON123');
check('1 nothing picked: and a second browser of the same team', st.entered && st.stored === 'KON123', JSON.stringify(st));
const cC1 = await ctxOf('browser officer (HOPE Calls, registered before the pick)', { phone: true, ua: UA_PHONE }), pC1 = await pageOf(cC1);
let cs = await callRegister(pC1, { phone: '0712000001', staffId: 'DFO/001/2026', pass: 'KON123' });
check('1 nothing picked: a team code registers at HOPE Calls in a browser, as before', cs.entered && usersNow() === 1 && /^w/.test(String(cs.dev)), JSON.stringify(cs));
// two more browser handsets of the same team, registered before the pick and LEFT OPEN: one will ping, one will ask for a list (section 3h)
const cC2 = await ctxOf('browser officer (HOPE Calls, open tab that will ping)', { phone: true, ua: UA_PHONE }), pC2 = await pageOf(cC2);
cs = await callRegister(pC2, { phone: '0712000011', staffId: 'DFO/002/2026', pass: 'KON123' });
const cC3 = await ctxOf('browser officer (HOPE Calls, open tab that will ask for a list)', { phone: true, ua: UA_PHONE }), pC3 = await pageOf(cC3);
const cs3 = await callRegister(pC3, { phone: '0712000012', staffId: 'DFO/003/2026', pass: 'KON123' });
check('1 nothing picked: two more browser handsets register and are left open', cs.entered && cs3.entered && usersNow() === 3, JSON.stringify([cs, cs3]));
const DEV2 = cs.dev, DEV3 = cs3.dev;

/* ------------------------------------------------------------------------------------------------ 2. the admin picks the role */
const cA = await ctxOf('browser admin'), pA = await pageOf(cA);
st = await portalSignIn(pA, 'ADM1');
check('2 the admin signs in from a browser', st.entered, JSON.stringify(st));
const openSettings = async page => { await page.evaluate(() => go('settings')); await page.waitForSelector('#lrCard', { timeout: 12000 }).catch(() => {}); await page.waitForTimeout(500); };
await openSettings(pA);
let card = await pA.evaluate(() => {
  const c = document.getElementById('lrCard'); if (!c) return null;
  const prev = c.previousElementSibling;
  return { prev: prev ? prev.innerText.slice(0, 80) : '', state: (document.getElementById('lrState') || {}).textContent || '', text: c.innerText.replace(/\s+/g, ' '),
    boxes: [...c.querySelectorAll('input.lrcb')].map(b => [b.value, b.checked, b.disabled]) };
});
check('2 the card is on Settings, right under "The system, for everybody"', !!card && /The system, for everybody/.test(card.prev), card && card.prev);
check('2 it says NOTHING PICKED, and offers a tick for every role', !!card && /NOTHING PICKED/.test(card.state) && !/HAKUNA/.test(card.state) && card.boxes.length === 5, card && JSON.stringify(card.boxes));
check('2 a role that can open Settings (ADMIN, and a role ticked for Settings) cannot be ticked; the others can',
  !!card && card.boxes.every(b => (b[0] === 'ADMIN' || b[0] === 'OPERATIONS') === b[2]) && card.boxes.every(b => b[1] === false), card && JSON.stringify(card.boxes));
check('2 it says in plain words what it cannot stop', !!card && /does not stop a person who deliberately forges a request/.test(card.text));
if (process.env.SHOTS) await pA.locator('#lrCard').screenshot({ path: path.join(process.env.SHOTS, 'link-1-settings-card.png') }).catch(() => {});
await pA.check('#lrCard input.lrcb[value="FIELD OFFICER"]');
pA.dialogs.length = 0;
await pA.click('#lrSave');
await pA.waitForFunction(() => /1 ROLE APP ONLY/.test((document.getElementById('lrState') || {}).textContent || ''), null, { timeout: 12000 }).catch(() => {});
await pA.waitForTimeout(400);
card = await pA.evaluate(() => ({ state: (document.getElementById('lrState') || {}).textContent || '', boxes: [...document.querySelectorAll('#lrCard input.lrcb')].map(b => [b.value, b.checked, b.disabled]) }));
check('2 Save asks first, naming the role being added', pA.dialogs.length === 1 && /FIELD OFFICER/.test(pA.dialogs[0]), JSON.stringify(pA.dialogs));
check('2 the row is saved as the role\'s own spelling', pickedRow() === '["FIELD OFFICER"]', String(pickedRow()));
check('2 the card is drawn again from the server: 1 ROLE APP ONLY, FIELD OFFICER ticked', /1 ROLE APP ONLY/.test(card.state) && !/VYEO/.test(card.state) && card.boxes.some(b => b[0] === 'FIELD OFFICER' && b[1]), JSON.stringify(card));
await new Promise(r => setTimeout(r, 150));
check('2 the save is on the audit record, under the admin\'s name', db._dump('audit_log').some(a => (a.fn || a.action) === 'linkRolesSet' && /THE ADMIN/.test(JSON.stringify(a))), JSON.stringify(db._dump('audit_log').slice(-2)));
if (process.env.SHOTS) await pA.locator('#lrCard').screenshot({ path: path.join(process.env.SHOTS, 'link-2-settings-saved.png') }).catch(() => {});

/* ------------------------------------------------------------------------------------------------ 3. a browser of the picked role is turned away */
// 3a the portal's sign-in, in a fresh browser
const c3a = await ctxOf('browser officer (fresh, portal)'), p3a = await pageOf(c3a);
st = await portalSignIn(p3a, 'KON123');
check('3a the portal\'s sign-in turns the browser away and keeps the sign-in box', !st.entered && st.boxShown && st.stored === '', JSON.stringify(st));
saidInEnglish(st.err, '3a the sign-in box');
check('3a with the way to the app: the release address every installed app asks for, and no other', !!st.link && st.link.shown && st.link.href === APK, JSON.stringify(st.link));
await shot(p3a, 'link-3a-portal-signin.png');
// 3b an open tab's next request
await pP1.evaluate(() => { try { go('followup'); } catch (e) {} });
await pP1.waitForFunction(() => /HOPE Calls app only/.test(document.body.innerText), null, { timeout: 12000 }).catch(() => {});
await pP1.waitForTimeout(600);
st = await portalState(pP1);
saidInEnglish(st.body, '3b an open portal tab, at its next request');
check('3b the page drops the stored code and offers the app', st.stored === '' && !!st.link && st.link.shown && st.link.href === APK, JSON.stringify({ stored: st.stored, link: st.link }));
check('3b it is NOT the closed-system page', !/Mfumo umefungwa/.test(st.body), st.body);
await shot(pP1, 'link-3b-portal-open-tab.png');
// 3c a stored code, at load
await portalOpen(pP2);
await pP2.waitForFunction(() => ((document.getElementById('inErr') || {}).textContent || '').trim().length > 0, null, { timeout: 12000 }).catch(() => {});
st = await portalState(pP2);
check('3c a stored code is turned away at load: the sign-in box, the code forgotten', !st.entered && st.boxShown && st.stored === '', JSON.stringify(st));
saidInEnglish(st.err, '3c a stored code at load');
// 3d HOPE Calls' sign-in, in a fresh browser
const before = usersNow();
const c3d = await ctxOf('browser officer (fresh, HOPE Calls)', { phone: true, ua: UA_PHONE }), p3d = await pageOf(c3d);
cs = await callRegister(p3d, { phone: '0712000002', staffId: 'DFO/004/2026', pass: 'KON123' });
check('3d HOPE Calls\' sign-in turns the browser away: still on the sign-in screen, nobody registered', !cs.entered && cs.regShown && usersNow() === before, JSON.stringify(cs));
saidInEnglish(cs.err, '3d HOPE Calls\' sign-in');   // HOPE Calls opens in English (the one-language switch)
check('3d with the way to the app', !!cs.link && cs.link.shown && cs.link.href === APK, JSON.stringify(cs.link));
await shot(p3d, 'link-3d-call-signin.png');
// 3e HOPE Calls' boot, on a browser handset that was registered before the pick
await callOpen(pC1);
await pC1.waitForFunction(() => /HOPE Calls app only/.test(((document.getElementById('regErr') || {}).innerText) || ''), null, { timeout: 15000 }).catch(() => {});
cs = await callState(pC1);
check('3e a browser handset registered before the pick is turned away at its next opening', !cs.entered && cs.regShown, JSON.stringify(cs));
saidInEnglish(cs.err, '3e HOPE Calls\' boot');
await shot(pC1, 'link-3e-call-boot.png');
// 3f the launcher
const c3f = await ctxOf('browser officer (launcher)'), p3f = await pageOf(c3f);
await p3f.goto(base + '/?menu=1');
await p3f.waitForSelector('#code', { timeout: 12000 }).catch(() => {});
await p3f.fill('#code', 'KON123'); await p3f.click('#go');
await p3f.waitForFunction(() => /HOPE Calls app only/.test(document.body.innerText), null, { timeout: 12000 }).catch(() => {});
let txt = await p3f.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
saidBoth((txt.match(/Cheo chako.*inside it\./) || [''])[0], '3f the launcher');
check('3f the launcher does not send the officer on to HOPE Calls\' sign-in (which would only turn the browser away again)', /\/(\?menu=1)?$/.test(new URL(p3f.url()).pathname + new URL(p3f.url()).search), p3f.url());
// 3g HOPE Live is gone (handbook Part 185): its address is the front door now, and the front door turns the picked role's browser away as HOPE Calls' sign-in does
const c3g = await ctxOf('browser officer (the old /live)'), p3g = await pageOf(c3g);
await p3g.goto(base + '/live?code=KON123');
await p3g.waitForFunction(() => /\/call\b/.test(location.pathname), null, { timeout: 12000 }).catch(() => {});
await p3g.waitForTimeout(600);
txt = await p3g.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
check('3g the old /live address leads to the front door (HOPE Calls\' sign-in), and shows no figure to a browser of the picked role', /\/call$/.test(new URL(p3g.url()).pathname) && !/Col leo|Col wiki|Exp\.Def/.test(txt), p3g.url() + ' | ' + txt.slice(0, 160));

// 3h a HOPE Calls browser tab that was ALREADY OPEN when the role was ticked: put out at its next ping, and at its next list
const remembered = page => page.evaluate(() => { const o = {}; for (const k of ['hcBoot_v1', 'hcDaySummary_v1', 'hcUi_v1', 'hcListCache_v1', 'hcDev']) { try { o[k] = localStorage.getItem(k); } catch (e) { o[k] = 'ERR'; } } return o; });
const waitOut = page => page.waitForFunction(() => /HOPE Calls app only/.test(((document.getElementById('regErr') || {}).innerText) || ''), null, { timeout: 15000 }).catch(() => {});
let mem = await remembered(pC2);
cs = await callState(pC2);
check('3h (before) the open tab is still in, and remembers its boot answer', cs.entered && !!mem.hcBoot_v1 && mem.hcDev === DEV2, JSON.stringify({ cs, has: Object.keys(mem).filter(k => mem[k]) }));
const refused = [];
for (const [pg, tag] of [[pC2, 'ping'], [pC3, 'list']]) pg.on('response', r => { if (/\/api\/call\b/.test(r.url()) && r.status() === 403) { let fn = ''; try { fn = JSON.parse(r.request().postData() || '{}').fn; } catch (e) {} refused.push(tag + ':' + fn); } });
await pC2.evaluate(() => { doSync(); });                                   // the ping the page's own timer makes every few minutes
await waitOut(pC2);
cs = await callState(pC2); mem = await remembered(pC2);
check('3h an open HOPE Calls browser tab is put out at its next ping: it lands on the sign-in screen', !cs.entered && cs.regShown, JSON.stringify(cs));
saidInEnglish(cs.err, '3h the open tab, after its ping');
check('3h with the way to the app', !!cs.link && cs.link.shown && cs.link.href === APK, JSON.stringify(cs.link));
check('3h it was the ping that was refused (403), not a guess of the page', refused.includes('ping:api_callSync'), JSON.stringify(refused));
check('3h what the browser remembered is gone: the boot answer, the day summary, the place, the cached lists', !mem.hcBoot_v1 && !mem.hcDaySummary_v1 && !mem.hcUi_v1 && !mem.hcListCache_v1, JSON.stringify(Object.keys(mem).filter(k => mem[k])));
check('3h the handset keeps its own id and stays registered (taking the tick off lets it straight back in)', mem.hcDev === DEV2 && db._dump('call_users').some(u => u.device_id === DEV2 && u.active !== false), JSON.stringify({ dev: mem.hcDev, DEV2 }));
await shot(pC2, 'link-3h-call-open-tab-put-out.png');
await pC3.evaluate(() => { fetchSource_('defaulters', false); });          // the open tab asks for a list (a tab tap, a pull to refresh)
await waitOut(pC3);
cs = await callState(pC3);
check('3h an open HOPE Calls browser tab is put out at its next list too', !cs.entered && cs.regShown && EN.test(cs.err) && !SW.test(cs.err) && refused.includes('list:api_callList'), JSON.stringify({ cs, refused }));
// and opening it again does not loop: the boot says the same thing once, on the sign-in screen
const loads = []; pC3.on('framenavigated', f => { if (f === pC3.mainFrame()) loads.push(f.url()); });
await callOpen(pC3); await waitOut(pC3); await pC3.waitForTimeout(1500);
cs = await callState(pC3);
check('3h opening it again shows the sign-in screen with the words, once: no reload loop', !cs.entered && cs.regShown && EN.test(cs.err) && !SW.test(cs.err) && loads.length === 1, JSON.stringify({ loads: loads.length, cs }));

/* ------------------------------------------------------------------------------------------------ 4. the installed app is let in */
const APP1 = 'a0123456789abcdef', APP2 = 'a1111111111111111', APP3 = 'a2222222222222222', APP4 = 'a3333333333333333';
const c4 = await ctxOf('the app', { app: APP1, ua: UA_WEBVIEW, xrw: true, phone: true }), p4 = await pageOf(c4);
cs = await callRegister(p4, { phone: '0712000003', staffId: 'DFO/005/2026', pass: 'KON123' });
check('4 inside the app the same team code registers at HOPE Calls', cs.entered && cs.dev === APP1 && db._dump('call_users').some(u => u.device_id === APP1 || u.device === APP1), JSON.stringify(cs));
await callOpen(p4);
cs = await callState(p4);
check('4 and the app opens again (its boot) as before', cs.entered && !cs.regShown, JSON.stringify(cs));
const appAnswers = [];
p4.on('response', r => { if (/\/api\/call\b/.test(r.url())) { let fn = ''; try { fn = JSON.parse(r.request().postData() || '{}').fn; } catch (e) {} appAnswers.push(fn + ':' + r.status()); } });
await p4.evaluate(() => { doSync(); fetchSource_('defaulters', false); });
await p4.waitForTimeout(1500);
cs = await callState(p4);
check('4 the app\'s own ping and list are answered as before with its role ticked: it is never put out', cs.entered && appAnswers.includes('api_callSync:200') && appAnswers.includes('api_callList:200') && !appAnswers.some(a => /:403$/.test(a)), JSON.stringify(appAnswers));
const p4b = await pageOf(c4);
st = await portalSignIn(p4b, 'KON123');
check('4 inside the app the same team code signs in at the portal', st.entered && /KONGOWE/.test(st.name), JSON.stringify(st));
const fromApp = sent.filter(s => s.label === 'the app' && ASKS(s));
check('4 every request of the app\'s pages to the doors that ask says via: app', fromApp.length >= 4 && fromApp.every(s => s.via === 'app'), JSON.stringify(fromApp.filter(s => s.via !== 'app').slice(0, 4)));
const fromWeb = sent.filter(s => /^browser/.test(s.label) && ASKS(s));
check('4 and every request of a browser\'s pages to those doors says via: web', fromWeb.length >= 8 && fromWeb.every(s => s.via === 'web'), JSON.stringify(fromWeb.filter(s => s.via !== 'web').slice(0, 4)));
await shot(p4b, 'link-4-app-portal.png');

/* ------------------------------------------------------------------------------------------------ 5. a page from before the rule */
const c5a = await ctxOf('old page in the app', { app: APP2, ua: UA_WEBVIEW, xrw: true, old: true, phone: true }), p5a = await pageOf(c5a);
cs = await callRegister(p5a, { phone: '0712000004', staffId: 'DFO/006/2026', pass: 'KON123' });
check('5 a page from before the rule, inside the app: HOPE Calls registers', cs.entered, JSON.stringify(cs));
const p5a2 = await pageOf(c5a);
st = await portalSignIn(p5a2, 'KON123');
check('5 a page from before the rule, inside the app: the portal signs in (the web view\'s own mark speaks)', st.entered, JSON.stringify(st));
const went = forwarded.filter(f => f.label === 'old page in the app');
check('5 (what went on to the server from those pages really said nothing)', went.length >= 3 && went.every(f => f.saysVia === false), JSON.stringify(went.filter(f => f.saysVia).slice(0, 3)));
const c5b = await ctxOf('old page in an app whose web view shows no mark', { app: APP3, ua: UA_PHONE, old: true, phone: true }), p5b = await pageOf(c5b);
cs = await callRegister(p5b, { phone: '0712000005', staffId: 'DFO/007/2026', pass: 'KON123' });
check('5 HOPE Calls is let in by the handset id only the app\'s bridge makes, even when the request shows no other mark', cs.entered && cs.dev === APP3, JSON.stringify(cs));
await callOpen(p5b);
cs = await callState(p5b);
check('5 and it opens again', cs.entered, JSON.stringify(cs));
const c5c = await ctxOf('old page in a browser', { ua: UA_PHONE, old: true, phone: true }), p5c = await pageOf(c5c);
const n5 = usersNow();
cs = await callRegister(p5c, { phone: '0712000006', staffId: 'DFO/008/2026', pass: 'KON123' });
check('5 a page from before the rule, in a browser: HOPE Calls turns it away, nobody registered', !cs.entered && usersNow() === n5 && EN.test(cs.err) && !SW.test(cs.err), JSON.stringify(cs));
const p5c2 = await pageOf(c5c);
st = await portalSignIn(p5c2, 'KON123');
check('5 a page from before the rule, in a browser: the portal turns it away', !st.entered && EN.test(st.err) && !SW.test(st.err), JSON.stringify(st));

/* ------------------------------------------------------------------------------------------------ 6. roles that are not picked, and the admin */
const c6 = await ctxOf('browser GMO'), p6 = await pageOf(c6);
st = await portalSignIn(p6, 'GMO1');
check('6 a role that is not picked signs in at the portal from a browser', st.entered && /A GMO/.test(st.name), JSON.stringify(st));
const c6b = await ctxOf('browser collection officer (HOPE Calls)', { phone: true, ua: UA_PHONE }), p6b = await pageOf(c6b);
cs = await callRegister(p6b, { phone: '0788111288', code: 'COL1' });
check('6 a leader whose role is not picked registers at HOPE Calls from a browser', cs.entered, JSON.stringify(cs));
await portalOpen(pA);
st = await portalState(pA);
check('6 the admin\'s browser is still in after the pick', st.entered, JSON.stringify(st));

/* ------------------------------------------------------------------------------------------------ 7. taking the tick off */
await openSettings(pA);
await pA.uncheck('#lrCard input.lrcb[value="FIELD OFFICER"]');
pA.dialogs.length = 0;
await pA.click('#lrSave');
await pA.waitForFunction(() => /NOTHING PICKED/.test((document.getElementById('lrState') || {}).textContent || ''), null, { timeout: 12000 }).catch(() => {});
check('7 taking a tick off does not ask (only adding a role does) and the row is emptied', pA.dialogs.length === 0 && pickedRow() === '[]', JSON.stringify([pA.dialogs, pickedRow()]));
st = await portalSignIn(p3a, 'KON123');
check('7 the browser that was turned away signs in at the portal at once', st.entered && /KONGOWE/.test(st.name), JSON.stringify(st));
cs = await callRegister(p3d, { phone: '0712000002', staffId: 'DFO/004/2026', pass: 'KON123' });
check('7 and registers at HOPE Calls', cs.entered, JSON.stringify(cs));
const usersBefore = usersNow();
await callOpen(pC2);
cs = await callState(pC2);
check('7 the tab that was put out is straight back in at its next opening, with no sign-in (it is the same registered handset)', cs.entered && !cs.regShown && cs.dev === DEV2 && usersNow() === usersBefore, JSON.stringify(cs));

check('8 no page error', errs.length === 0, errs.slice(0, 4).join(' | '));

await browser.close();
await new Promise(r => server.close(r));
console.warn = warn; console.error = cerr;
for (const o of ok) console.log('ok   ' + o);
for (const f of fail) console.log('FAIL ' + f);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
