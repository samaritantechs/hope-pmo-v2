/* A LOST OR STOLEN PHONE, IN A REAL BROWSER: the REAL public/app.html, public/call.html and their modules against the REAL server (server.js with
   every real handler of api/) over the repository's own fake database.

     "now am going to change his access code.. but I want to still receive update of that user whenever it pings /reads" -- the owner, 30 Nov 2026
     (handbook Part 181; api/_lib/lost-phone.js)

   What it proves:

     1. THE ADMIN'S ONE PRESS: the access-code form of an ordinary code says not to change the code of a lost phone and offers "Phone lost or stolen";
        the drawer asks for the person's new code; after Confirm the list shows the old row as a lost phone and a new row for the person;
     2. A LOST CODE'S ROW IS NOT EDITED: its drawer has no boxes, a way to Officer locations and one button that ends the watch;
     3. THE LOST PHONE'S OWN PORTAL PAGE (inside the app, signed in with the old code): it is still signed in, the page did not drop the code and told
        the app to keep reporting (setOfficerCode with the code, never with ''), every screen "could not load", and NOTHING on the page says the phone
        was reported lost;
     4. THE LOST PHONE'S OWN HOPE CALLS: it boots, shows no customer, shows a plain name and role, and its position still reaches the server;
     4W. THE SAME PHONE, OPENED AFTER A FRIDAY ("always autologout all devices on fridays", handbook Part 211; put right in Part 335): both of its
         pages ask the server before they sign out and are kept -- still signed in, the code and its stamp kept, the app never told to stop --
         while an ordinary person's phone beside it is signed out exactly as before; a page left open across the turn stays too; and with no
         answer from the server the lost phone drops NOTHING and carries on once the server is back;
     4X. EACH PAGE ALONE: a phone on which only HOPE Calls is opened after a Friday, and a HOPE Calls page that was open when the week turned.
         An ordinary handset is signed out as it always was in each (the start of the page tells the app nothing; an open page tells it nobody
         is in; one question is asked and nothing else), and the lost phone stays in both;
     4L. HOPE LIVE IS GONE (handbook Part 185; as merged in #860 the wall page printed a lost phone's marked name and team: Part 181, addendum 1):
         its old address is the front door, and what is left of its door answers the lost code what it answers everybody;
     5. OFFICER LOCATIONS shows the lost phones first: the code (when it was last heard, what it asked, from which network address) and the handset
        (where it is);
     6. no page error anywhere.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/lost-phone.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures. Exit code 0 = everything passed. Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const L = await import(path.join(ROOT, 'api/_lib/lost-phone.js'));
const { lastFridayKey } = await import(path.join(ROOT, 'api/_lib/time.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));

const DEV = 'a0123456789abcdef';
const SECRET = /SIMU\s+IMEPOTEA|IMEPOTEA|LOST PHONE|lost phone|reported lost/i;
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [
    { team: 'KONGOWE', zone: 'DAR CENTER', gmo: 'A GMO', manager: null, opm: 'ZED M', recovery: null, credit: null, expected: null, bike: null, team_code: 'KON123' },
    { team: 'MBAGALA', zone: 'DAR CENTER', gmo: null, manager: null, opm: 'ZED M', recovery: null, credit: null, expected: null, bike: null, team_code: 'MBA456' },
  ],
  access_codes: [
    { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
    { code: 'OPM111', name: 'ZED M', role: 'OPM', teams: ['KONGOWE', 'MBAGALA'], tabs: [], supervisor: null, last_lat: -6.8, last_lng: 39.2, last_loc_acc: 20, last_loc_at: new Date(Date.now() - 3 * 3600000).toISOString() },
    { code: 'GMO111', name: 'A GMO', role: 'GMO', teams: ['KONGOWE'], tabs: [], supervisor: 'OPM111' },
  ],
  roles: [
    { role: 'OPM', tabs: ['dashboard', 'followup', 'settings'] },
    { role: 'GMO', tabs: ['dashboard', 'followup'] },
  ],
  call_users: [
    { user_id: 'Uzed', device_id: DEV, name: 'ZED M', role: 'OPM', team: null, is_leader: true, leader_teams: ['KONGOWE', 'MBAGALA'], active: true, phone: '0700000001',
      last_sync: new Date(Date.now() - 4 * 3600000).toISOString(), last_ts: 0, last_lat: null, last_lng: null, last_loc_acc: null, last_loc_at: null, registered_at: '2026-10-01T00:00:00.000Z' },
    // an ordinary officer's handset, for the control of section 4W: it is signed out at the turn of the week exactly as before
    { user_id: 'Uord', device_id: 'b0123456789abcdef', name: 'DEMO OFFICER ONE', role: 'OFFICER', team: 'KONGOWE', is_leader: false, leader_teams: null, active: true, phone: '0700000002',
      last_sync: null, last_ts: 0, last_lat: null, last_lng: null, last_loc_acc: null, last_loc_at: null, registered_at: '2026-10-01T00:00:00.000Z' },
  ],
  call_logs: [],
  followup_status: [
    { ref: 'R1', team: 'KONGOWE', full_name: 'CUST ONE', arrears: 5000, status: 'DEFAULTER', contact: '0711111111' },
    { ref: 'R2', team: 'MBAGALA', full_name: 'CUST TWO', arrears: 7000, status: 'CHRONIC', contact: '0722222222' },
  ],
  followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [],
  received_payments: [], complaints: [], customer_locations: [], audit_log: [], hints: [], performance_records: [], team_holders: [],
});
supabase.from = db.from; supabase.rpc = db.rpc;
const warn = console.warn, cerr = console.error; console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 300) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = (page, name) => (process.env.SHOTS ? page.screenshot({ path: path.join(process.env.SHOTS, name), fullPage: false }) : null);
async function pageOf(ctx, label) {
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.dialogs = [];
  page.on('dialog', d => { page.dialogs.push(d.message()); d.accept(); });
  page.setDefaultTimeout(15000);
  return page;
}
const codeRow = c => db._dump('access_codes').find(r => r.code === c);

/* ---------------------------------------------------------------------------------------------- 1. the admin's one press */
const adminCtx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
const admin = await pageOf(adminCtx, 'admin');
await admin.goto(base + '/portal');
await admin.waitForSelector('#code');
await admin.fill('#code', 'ADM1');
await admin.click('#inBtn');
await admin.waitForFunction(() => typeof S === 'object' && !!S.me);
await admin.evaluate(() => go('usermgmt'));                    // the access codes card lives on User management (it was on Settings when this check was written)
await admin.waitForSelector('button[data-code="OPM111"]');
await admin.click('button[data-code="OPM111"]');
await admin.waitForSelector('#kLost');
const form = await admin.evaluate(() => document.getElementById('drawer').innerText.replace(/\s+/g, ' '));
check('1a. the form of an ordinary code says not to change the code of a lost phone', /Do NOT change the code/.test(form) && !/USIBADILISHE/.test(form), form.slice(0, 200));
check('1b. and offers "Phone lost or stolen" beside Save and Delete', /Phone lost or stolen/.test(form) && /Delete code/.test(form));
await admin.click('#kLost');
await admin.waitForSelector('#lpGo');
const ask = await admin.evaluate(() => document.getElementById('drawer').innerText.replace(/\s+/g, ' '));
check('1c. the drawer says what the press does, in the page\'s language, and asks for the person\'s new code',
  /Do not change or delete the old code/.test(ask) && !/Usibadilishe wala kufuta/.test(ask) && /new code/.test(ask) && !!(await admin.$('#lpNew')), ask.slice(0, 160));
await shot(admin, 'lost-1-ask.png');
await admin.fill('#lpNew', 'ZEDNEW7');
await admin.click('#lpGo');
await admin.waitForFunction(() => !!document.querySelector('button[data-code="ZEDNEW7"]'));
const toast1 = await admin.evaluate(() => { const t = document.getElementById('toast'); return t ? t.innerText.replace(/\s+/g, ' ') : ''; });
check('1d. the toast says what the server did: the new code, the handset, where to look', /ZEDNEW7/.test(toast1) && /HOPE Calls/.test(toast1) && /Officer locations/.test(toast1), toast1);
const list = await admin.evaluate(() => Array.prototype.map.call(document.querySelectorAll('button[data-code]'), b => {
  const tr = b.closest('tr'); return { code: b.getAttribute('data-code'), text: tr.innerText.replace(/\s+/g, ' ') }; }).filter(x => x.code.indexOf('OPM') === 0 || x.code.indexOf('ZED') === 0));
const oldRow = list.find(x => x.code === 'OPM111'), newRow = list.find(x => x.code === 'ZEDNEW7');
check('1e. the list shows the old code as a lost phone', !!oldRow && /Lost phone/.test(oldRow.text) && /ZED M \(SIMU IMEPOTEA\)/.test(oldRow.text) && !/KONGOWE/.test(oldRow.text), oldRow && oldRow.text);
check('1f. and a new row for the person, with the role and teams they held (the teams are the table\'s last column)', !!newRow && /^ZED M OPM\b/.test(newRow.text) && /KONGOWE, MBAGALA$/.test(newRow.text.trim()), newRow && newRow.text);
check('1g. on the server: the old code is the lost phone\'s, the code itself unchanged, its last position kept',
  L.isLostRole(codeRow('OPM111').role) && codeRow('OPM111').last_lat === -6.8 && codeRow('ZEDNEW7').role === 'OPM' && codeRow('GMO111').supervisor === 'ZEDNEW7');
await shot(admin, 'lost-2-list.png');

/* ---------------------------------------------------------------------------------------------- 2. a lost code is not edited */
await admin.click('button[data-code="OPM111"]');
await admin.waitForSelector('#lcLoc');
const lostForm = await admin.evaluate(() => ({ text: document.getElementById('drawer').innerText.replace(/\s+/g, ' '),
  boxes: document.querySelectorAll('#drawer input, #drawer select').length, save: !!document.getElementById('kSave'), end: !!document.getElementById('lcEnd') }));
check('2a. the lost code\'s drawer has no box to edit and no Save', lostForm.boxes === 0 && !lostForm.save, JSON.stringify(lostForm).slice(0, 200));
check('2b. it says the code is not edited and why, and offers the one button that ends the watch', /It is not edited/.test(lostForm.text) && lostForm.end);
await shot(admin, 'lost-3-lost-row.png');

/* ---------------------------------------------------------------------------------------------- 3. the lost phone's own portal page */
const officerCodes = [];
const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 800 }, geolocation: { latitude: -6.7512, longitude: 39.2534, accuracy: 18 }, permissions: ['geolocation'],
  userAgent: 'Mozilla/5.0 (Linux; Android 13; SM-A135F Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36' });
await phoneCtx.exposeFunction('noteOfficerCode_', c => { officerCodes.push(String(c)); });
await phoneCtx.addInitScript(([devId, wk]) => {
  window.HopeCalls = {
    getDeviceId: () => devId, getCalls: () => '[]', setWatermark: () => {}, hasCallLogPermission: () => '1', getManufacturer: () => 'Tecno',
    isIgnoringBatteryOptimizations: () => '1', requestIgnoreBatteryOptimizations: () => {},
    setOfficerCode: c => { try { window.noteOfficerCode_(c); } catch (e) {} },
  };
  // as the phone's own last sign-in left it: the code, and the stamp of the week it was typed in (the portal's and HOPE Calls' own keys; a page with no stamp of
  // this week signs itself out: the Friday sign-out)
  try { if (!localStorage.getItem('hopeCode')) { localStorage.setItem('hopeCode', 'OPM111'); localStorage.setItem('hopeCodeWeek', wk); localStorage.setItem('hcWeek', wk); } } catch (e) {}
}, [DEV, lastFridayKey(Date.now())]);
const sent = [];
phoneCtx.on('response', async r => { if (/\/api\/(me|portal|call)\b/.test(r.url())) { let fn = null; try { fn = JSON.parse(r.request().postData() || '{}').fn || null; } catch (e) {} sent.push({ url: r.url().replace(base, '').split('?')[0], fn, status: r.status() }); } });
const pp = await pageOf(phoneCtx, 'lost portal');
await pp.goto(base + '/portal');
await pp.waitForFunction(() => typeof S === 'object' && !!S.me, null, { timeout: 15000 }).catch(() => {});
await pp.waitForTimeout(2500);
const ps = await pp.evaluate(() => ({ in: typeof S === 'object' && !!S.me, name: (document.getElementById('meName') || {}).textContent || '', role: (document.getElementById('meRole') || {}).textContent || '',
  stored: localStorage.getItem('hopeCode'), body: document.body.innerText.replace(/\s+/g, ' '), html: document.documentElement.outerHTML.length,
  nav: document.querySelectorAll('#nav a, #nav button, .nav a').length }));
check('3a. the lost phone\'s portal page is still signed in (a sign-out would stop the app reporting)', ps.in === true, JSON.stringify(ps).slice(0, 300));
check('3b. the page kept the code', ps.stored === 'OPM111', ps.stored);
check('3c. and told the app to go on with it: setOfficerCode was called with the code and never with nothing', officerCodes.length > 0 && officerCodes.every(c => c === 'OPM111'), JSON.stringify(officerCodes));
check('3d. it shows a plain name and a plain role', /^ZED M\b/.test(ps.name) && /OFFICER/.test(ps.role), ps.name + ' | ' + ps.role);
check('3e. NOTHING on the page says the phone was reported lost', !SECRET.test(ps.body), (ps.body.match(SECRET) || [''])[0] + ' in: ' + ps.body.slice(0, 200));
check('3f. and no customer or team of the person is on it', !/CUST ONE|CUST TWO|KONGOWE|MBAGALA/.test(ps.body));
const meCalls = sent.filter(s => s.url === '/api/me');
check('3g. the sign-in was answered 200 and nothing was answered 401', meCalls.length > 0 && meCalls.every(s => s.status === 200) && !sent.some(s => s.status === 401), JSON.stringify(sent.slice(0, 12)));
const walled = sent.filter(s => s.url === '/api/portal' && s.status === 503);
check('3h. the screens it asked for were answered with the outage words (503), none with data', walled.length > 0 && !sent.some(s => s.url === '/api/portal' && s.status === 200 && s.fn !== 'officerBeat'), JSON.stringify(sent.filter(s => s.url === '/api/portal').slice(0, 10)));
const n1 = sent.length;
await pp.waitForTimeout(3000);
check('3i. and the page does not hammer the server in a loop', sent.length - n1 <= 6, 'requests in 3 s: ' + (sent.length - n1));
await shot(pp, 'lost-4-phone-portal.png');

/* ---------------------------------------------------------------------------------------------- 4. the lost phone's own HOPE Calls */
const pc = await pageOf(phoneCtx, 'lost calls');
const before = sent.length;
await pc.goto(base + '/call');
await pc.waitForFunction(() => typeof S === 'object' && !!S.entered, null, { timeout: 15000 }).catch(() => {});
await pc.waitForTimeout(6500);                     // the first look at the position is four seconds after the first screen
const cs = await pc.evaluate(() => ({ entered: typeof S === 'object' && !!S.entered, reg: !!document.getElementById('scrRegister') && !document.getElementById('scrRegister').classList.contains('hide'),
  team: (document.getElementById('appTeam') || {}).textContent || '', body: document.body.innerText.replace(/\s+/g, ' '),
  rows: document.querySelectorAll('.row, .crow, [data-ref]').length }));
check('4a. HOPE Calls on the lost phone boots: it is still registered', cs.entered === true && cs.reg === false, JSON.stringify(cs).slice(0, 240));
check('4b. it shows no customer', cs.rows === 0 && !/CUST ONE|CUST TWO|0711111111|0722222222/.test(cs.body), 'rows ' + cs.rows);
check('4c. it shows a plain role and no team of the person', /OFFICER/.test(cs.team) && !/KONGOWE|MBAGALA/.test(cs.body), cs.team);
check('4d. NOTHING on it says the phone was reported lost', !SECRET.test(cs.body), (cs.body.match(SECRET) || [''])[0]);
const lostRow = db._dump('call_users').find(r => L.isLostRole(r.role));
check('4e. its position reached the server, on the lost handset\'s own row', !!lostRow && Math.abs(lostRow.last_lat - (-6.7512)) < 1e-6 && Math.abs(lostRow.last_lng - 39.2534) < 1e-6, lostRow && (lostRow.last_lat + ',' + lostRow.last_lng));
check('4f. the person\'s own row let the device go and kept their name and number', (() => { const m = db._dump('call_users').find(r => r.user_id === 'Uzed'); return m.device_id == null && m.name === 'ZED M' && m.phone === '0700000001'; })());
const callSent = sent.slice(before).filter(s => s.url === '/api/call');
check('4g. the call door answered it 200 for the boot, the lists and the position', callSent.some(s => s.fn === 'api_callBoot' && s.status === 200) && callSent.some(s => s.fn === 'api_callBeat' && s.status === 200) && !callSent.some(s => s.status === 401),
  JSON.stringify(callSent.slice(0, 12)));
check('4h. and a sync that carried no call still stamped when the phone was last heard', !!lostRow && !!lostRow.last_sync && (Date.now() - Date.parse(lostRow.last_sync)) < 60000, lostRow && String(lostRow.last_sync));
await shot(pc, 'lost-5-phone-calls.png');

/* ---------------------------------------------------------------------------------------------- 4W. the lost phone, opened after a Friday */
/* "always autologout all devices on fridays" (handbook Part 211): a page whose stamp is not this week's signs itself out. A phone marked lost is the one device
   that must NOT: a sign-out drops the code and tells the app to stop its position service, and that is the end of the watch. So the same phone again, as its
   last sign-in of LAST week left it. And an ordinary person's phone beside it, which is signed out exactly as before. */
const LAST_WEEK = lastFridayKey(Date.now() - 7 * 86400000);
const weekPhone = async (code, devId, codesHeard, stamp = LAST_WEEK) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, geolocation: { latitude: -6.7512, longitude: 39.2534, accuracy: 18 }, permissions: ['geolocation'],
    userAgent: 'Mozilla/5.0 (Linux; Android 13; SM-A135F Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36' });
  await ctx.exposeFunction('noteOfficerCode_', c => { codesHeard.push(String(c)); });
  await ctx.addInitScript(([dev, c, wk]) => {
    window.HopeCalls = {
      getDeviceId: () => dev, getCalls: () => '[]', setWatermark: () => {}, hasCallLogPermission: () => '1', getManufacturer: () => 'Tecno',
      isIgnoringBatteryOptimizations: () => '1', requestIgnoreBatteryOptimizations: () => {},
      setOfficerCode: x => { try { window.noteOfficerCode_(x); } catch (e) {} },
    };
    try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('hopeCode', c); localStorage.setItem('hopeCodeWeek', wk); localStorage.setItem('hcWeek', wk); } } catch (e) {}
  }, [devId, code, stamp]);
  ctx.asks = [];                                                 // what this phone asked the server, and what it was answered
  ctx.on('response', async r => {
    if (!/\/api\/(me|call)\b/.test(r.url())) return;
    let fn = null, body = '';
    try { fn = JSON.parse(r.request().postData() || '{}').fn || null; } catch (e) {}
    try { body = await r.text(); } catch (e) {}
    ctx.asks.push({ url: r.url().replace(base, ''), fn, status: r.status(), body: body.slice(0, 400) });
  });
  return ctx;
};
const weekAsks = ctx => ctx.asks.filter(a => a.fn === 'api_callWeek' || /[?&]wk=1\b/.test(a.url));
const THIS_WEEK = lastFridayKey(Date.now());
const portalAfter = async page => {
  await page.goto(base + '/portal');
  await page.waitForFunction(() => (typeof S === 'object' && !!S.me) || ((document.getElementById('inErr') || {}).textContent || '').trim().length > 0, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(2000);
  return page.evaluate(() => ({ in: typeof S === 'object' && !!S.me, name: (document.getElementById('meName') || {}).textContent || '', stored: localStorage.getItem('hopeCode'),
    week: localStorage.getItem('hopeCodeWeek'), err: ((document.getElementById('inErr') || {}).textContent || '').replace(/\s+/g, ' ').trim(), body: document.body.innerText.replace(/\s+/g, ' ') }));
};
const lostHeard = [];
const lostWeekCtx = await weekPhone('OPM111', DEV, lostHeard);
const lw = await pageOf(lostWeekCtx, 'lost portal, a Friday later');
const lws = await portalAfter(lw);
check('4W-a. opened after a Friday, the lost phone\'s portal page is STILL signed in: the Friday sign-out does not end the watch', lws.in === true, JSON.stringify(lws).slice(0, 300));
check('4W-b. it kept the code, and its stamp is this week\'s now', lws.stored === 'OPM111' && lws.week === lastFridayKey(Date.now()), JSON.stringify([lws.stored, lws.week]));
check('4W-c. and the app was told to go on with the code, never to stop', lostHeard.length > 0 && lostHeard.every(c => c === 'OPM111'), JSON.stringify(lostHeard));
check('4W-d. nothing on the page says the phone was reported lost, and nothing says a new week has begun', !SECRET.test(lws.body) && !/new week has begun|Wiki mpya imeanza/i.test(lws.body), lws.body.slice(0, 200));
await shot(lw, 'lost-7-a-friday-later.png');
const ordHeard = [];
const ordWeekCtx = await weekPhone('GMO111', 'b0123456789abcdef', ordHeard);
const ow = await pageOf(ordWeekCtx, 'an ordinary phone, a Friday later');
const ows = await portalAfter(ow);
check('4W-e. an ordinary person\'s phone opened after a Friday is signed out exactly as before: the words, the code dropped', ows.in === false && ows.stored === null && /A new week has begun: please sign in again/.test(ows.err) && !/Wiki mpya imeanza/.test(ows.err), JSON.stringify(ows).slice(0, 300));
check('4W-f. and the app was told there is nobody signed in', ordHeard.length > 0 && ordHeard[ordHeard.length - 1] === '', JSON.stringify(ordHeard));
await shot(ow, 'lost-8-ordinary-a-friday-later.png');
const lwAsk = weekAsks(lostWeekCtx), owAsk = weekAsks(ordWeekCtx);
check('4W-g. each page asked the server ONE question before deciding: the lost phone was told to stay, the ordinary phone to go, and neither answer says why',
  lwAsk.length === 1 && lwAsk[0].status === 200 && /"week":"stay"/.test(lwAsk[0].body) && owAsk.length === 1 && owAsk[0].status === 200 && /^\{"ok":false,"week":"out"\}$/.test(owAsk[0].body)
    && !SECRET.test(lwAsk[0].body + owAsk[0].body), JSON.stringify([lwAsk, owAsk]).slice(0, 400));

/* HOPE CALLS ON THE SAME TWO PHONES, A FRIDAY LATER. A new tab of each phone, as its last sign-in of last week left it. */
const lostRowNow = () => db._dump('call_users').find(r => L.isLostRole(r.role));
const beatBefore = Date.parse(lostRowNow().last_loc_at || 0) || 0;
await new Promise(r => setTimeout(r, 30));
const lc = await pageOf(lostWeekCtx, 'lost calls, a Friday later');
await lc.goto(base + '/call');
await lc.waitForFunction(() => typeof S === 'object' && !!S.entered, null, { timeout: 15000 }).catch(() => {});
await lc.waitForTimeout(6500);                     // the first look at the position is four seconds after the first screen
const callState = page => page.evaluate(() => ({ entered: typeof S === 'object' && !!S.entered, reg: !document.getElementById('scrRegister').classList.contains('hide'),
  note: !document.getElementById('bootErr').classList.contains('hide'), week: localStorage.getItem('hcWeek'), out: localStorage.getItem('hcLoggedOut'), code: localStorage.getItem('hopeCode'),
  body: document.body.innerText.replace(/\s+/g, ' ') }));
const lcs = await callState(lc);
const lcAsk = lostWeekCtx.asks.filter(a => a.fn === 'api_callWeek');
check('4W-h. HOPE Calls on the lost phone, opened after a Friday: it asked the one small question and was told to stay, in two fields that say nothing of why',
  lcAsk.length === 1 && lcAsk[0].status === 200 && /^\{"ok":true,"week":"stay"\}$/.test(lcAsk[0].body), JSON.stringify(lcAsk));
check('4W-i. it is STILL registered and entered: no registration screen, not marked signed out, its stamp this week\'s now', lcs.entered === true && lcs.reg === false && lcs.out !== '1' && lcs.week === THIS_WEEK,
  JSON.stringify({ ...lcs, body: lcs.body.slice(0, 80) }));
check('4W-j. the portal\'s kept code is still on the phone, and the app was never told to stop', lcs.code === 'OPM111' && lostHeard.every(c => c === 'OPM111'), JSON.stringify([lcs.code, lostHeard]));
check('4W-k. nothing on it says the phone was reported lost or that a new week has begun, and no customer is on it', !SECRET.test(lcs.body) && !/new week|Wiki mpya/i.test(lcs.body) && !/CUST ONE|CUST TWO|KONGOWE|MBAGALA/.test(lcs.body),
  (lcs.body.match(SECRET) || [''])[0] + ' ' + lcs.body.slice(0, 160));
check('4W-l. and its position still reaches the server, on the lost handset\'s own row, after the Friday', (Date.parse(lostRowNow().last_loc_at || 0) || 0) > beatBefore
  && lostWeekCtx.asks.some(a => a.fn === 'api_callBeat' && a.status === 200), String(lostRowNow().last_loc_at) + ' against ' + new Date(beatBefore).toISOString());
await shot(lc, 'lost-9-phone-calls-a-friday-later.png');

const oc = await pageOf(ordWeekCtx, 'an ordinary handset, a Friday later');
const ordHeardBefore = ordHeard.length;
await oc.goto(base + '/call');
await oc.waitForFunction(() => !document.getElementById('scrRegister').classList.contains('hide'), null, { timeout: 15000 }).catch(() => {});
await oc.waitForTimeout(800);
const ocs = await callState(oc);
const ocAsk = ordWeekCtx.asks.filter(a => a.fn === 'api_callWeek');
check('4W-m. an ordinary officer\'s handset opened after a Friday asks the same question, is told to go, and is signed out exactly as before: the registration screen',
  ocAsk.length === 1 && ocAsk[0].status === 200 && /^\{"ok":true,"week":"out"\}$/.test(ocAsk[0].body) && ocs.reg === true && ocs.entered === false && ocs.out === '1' && ocs.code === null,
  JSON.stringify([ocAsk, { ...ocs, body: ocs.body.slice(0, 80) }]).slice(0, 400));
check('4W-n. the app, told by the system page already that nobody is signed in, is told nothing more by this start (the start of HOPE Calls never told the app: 4X-b)',
  ordHeard[ordHeard.length - 1] === '' && ordHeard.length === ordHeardBefore, JSON.stringify([ordHeard, ordHeardBefore]));
await shot(oc, 'lost-10-ordinary-calls-a-friday-later.png');
await oc.reload();
await oc.waitForFunction(() => !document.getElementById('scrRegister').classList.contains('hide'), null, { timeout: 15000 }).catch(() => {});
await oc.waitForTimeout(600);
check('4W-o. opened again while it is signed out, it asks nothing more and shows the registration screen at once',
  ordWeekCtx.asks.filter(a => a.fn === 'api_callWeek').length === 1 && (await callState(oc)).reg === true, JSON.stringify(ordWeekCtx.asks.filter(a => a.fn === 'api_callWeek').length));

/* A PAGE LEFT OPEN ACROSS THE FRIDAY TURN: the portal's own 15-minute check carries the same question. (The check is run by hand here: nobody waits a quarter of an hour.) */
await lw.bringToFront();
await lw.evaluate(wk => { localStorage.setItem('hopeCodeWeek', wk); }, LAST_WEEK);
const lwBefore = weekAsks(lostWeekCtx).filter(a => /^\/api\/me/.test(a.url)).length;
await lw.evaluate(() => buildWatch_());
await lw.waitForFunction(wk => localStorage.getItem('hopeCodeWeek') !== wk, LAST_WEEK, { timeout: 8000 }).catch(() => {});
await lw.waitForTimeout(500);
const lt = await lw.evaluate(() => ({ in: typeof S === 'object' && !!S.me, stored: localStorage.getItem('hopeCode'), week: localStorage.getItem('hopeCodeWeek'), body: document.body.innerText.replace(/\s+/g, ' ') }));
check('4W-p. the lost phone\'s portal page LEFT OPEN across the Friday turn: its 15-minute check asks once and it stays signed in, the code kept and stamped',
  lt.in === true && lt.stored === 'OPM111' && lt.week === THIS_WEEK && !/new week has begun|Wiki mpya imeanza/i.test(lt.body) && weekAsks(lostWeekCtx).filter(a => /^\/api\/me/.test(a.url)).length === lwBefore + 1
    && lostHeard.every(c => c === 'OPM111'), JSON.stringify({ ...lt, body: lt.body.slice(0, 80) }));
const openCtx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
const oo = await pageOf(openCtx, 'an ordinary open tab at the Friday turn');
await oo.goto(base + '/portal');
await oo.waitForSelector('#code');
await oo.fill('#code', 'GMO111');
await oo.click('#inBtn');
await oo.waitForFunction(() => typeof S === 'object' && !!S.me);
await oo.evaluate(wk => { localStorage.setItem('hopeCodeWeek', wk); }, LAST_WEEK);
await oo.evaluate(() => buildWatch_());
await oo.waitForFunction(() => /new week has begun/i.test(document.body.innerText), null, { timeout: 8000 }).catch(() => {});
const oos = await oo.evaluate(() => ({ body: document.body.innerText.replace(/\s+/g, ' '), stored: localStorage.getItem('hopeCode'), week: localStorage.getItem('hopeCodeWeek') }));
check('4W-q. an ordinary person\'s open tab at the Friday turn is signed out by the same full-page message as before, the code dropped',
  /A new week has begun/.test(oos.body) && !/Wiki mpya imeanza/.test(oos.body) && oos.stored === null && oos.week === null, JSON.stringify(oos).slice(0, 300));
await shot(oo, 'lost-11-ordinary-open-tab.png');

/* NO ANSWER FROM THE SERVER AT THE TURN OF THE WEEK: the lost phone drops nothing, on either page, and carries on once the server is back. */
const quietHeard = [];
const quietCtx = await weekPhone('OPM111', DEV, quietHeard);
let quiet = true;
await quietCtx.route('**/api/me**', route => (quiet ? route.abort() : route.continue()));
await quietCtx.route('**/api/call', (route, req) => { let fn = null; try { fn = JSON.parse(req.postData() || '{}').fn; } catch (e) {} return quiet && fn === 'api_callWeek' ? route.abort() : route.continue(); });
const qp = await pageOf(quietCtx, 'lost portal, a Friday later, no answer');
const qps = await portalAfter(qp);
check('4W-r. the lost phone\'s portal page with NO answer from the server drops nothing: the code and its stamp are kept, the app is not told to stop, and the sign-in box shows the week\'s words',
  qps.in === false && qps.stored === 'OPM111' && qps.week === LAST_WEEK && quietHeard.every(c => c !== '') && /A new week has begun: please sign in again/.test(qps.err) && !SECRET.test(qps.body),
  JSON.stringify({ ...qps, body: qps.body.slice(0, 80) }) + ' ' + JSON.stringify(quietHeard));
await shot(qp, 'lost-12-portal-no-answer.png');
const qc = await pageOf(quietCtx, 'lost calls, a Friday later, no answer');
await qc.goto(base + '/call');
await qc.waitForFunction(() => !document.getElementById('bootErr').classList.contains('hide'), null, { timeout: 25000 }).catch(() => {});
await qc.waitForTimeout(400);
const qcs = await callState(qc);
check('4W-s. HOPE Calls on the lost phone with NO answer drops nothing either: the "server is not answering" note and its button, no registration screen, not marked signed out, the kept code untouched',
  qcs.note === true && qcs.reg === false && qcs.entered === false && qcs.out !== '1' && qcs.code === 'OPM111' && qcs.week === LAST_WEEK && quietHeard.every(c => c !== '') && /Try again/.test(qcs.body),
  JSON.stringify({ ...qcs, body: qcs.body.slice(0, 120) }) + ' ' + JSON.stringify(quietHeard));
await shot(qc, 'lost-13-calls-no-answer.png');
quiet = false;
await qc.click('#bootRetry', { timeout: 5000 }).catch(() => {});      // a page that shows no note fails the point below; it does not stop the check
await qc.waitForFunction(() => typeof S === 'object' && !!S.entered, null, { timeout: 15000 }).catch(() => {});
const qcs2 = await callState(qc);
check('4W-t. the server back, Try again carries on: entered, still registered, stamped with this week', qcs2.entered === true && qcs2.reg === false && qcs2.out !== '1' && qcs2.week === THIS_WEEK, JSON.stringify({ ...qcs2, body: qcs2.body.slice(0, 80) }));
await qp.bringToFront();
await qp.evaluate(wk => { localStorage.setItem('hopeCodeWeek', wk); }, LAST_WEEK);      // the portal page, opened again with the server back
const qps2 = await portalAfter(qp);
check('4W-u. and the portal page opened again is signed in without anything being typed, the app told to go on with the code', qps2.in === true && qps2.stored === 'OPM111' && qps2.week === THIS_WEEK && quietHeard.length > 0 && quietHeard.every(c => c === 'OPM111'),
  JSON.stringify({ ...qps2, body: qps2.body.slice(0, 80) }) + ' ' + JSON.stringify(quietHeard));

/* ---------------------------------------------------------------------------------------------- 4X. each page ALONE, and HOPE Calls left open across the turn */
/* A phone on which ONLY HOPE Calls is opened after a Friday, and a HOPE Calls page that was open when the week turned and is looked at again. Before
   Part 335 the first signed the handset out and dropped the kept code WITHOUT telling the app (the start of the page runs before brand.js is read),
   and the second signed out and told the app to stop. For an ordinary handset both are what they were, one small question later; a lost phone stays. */
const aloneOf = async (code, dev, stamp) => { const heard = [], ctx = await weekPhone(code, dev, heard, stamp), page = await pageOf(ctx, 'alone ' + code + ' ' + stamp); return { heard, ctx, page }; };
const fnsOf = (ctx, from) => ctx.asks.slice(from || 0).map(a => a.fn || 'me');
const bare = st => ({ ...st, body: '' });
const ORD_DEV = 'b0123456789abcdef';
const a1 = await aloneOf('GMO111', ORD_DEV, LAST_WEEK);
await a1.page.goto(base + '/call');
await a1.page.waitForFunction(() => !document.getElementById('scrRegister').classList.contains('hide'), null, { timeout: 15000 }).catch(() => {});
await a1.page.waitForTimeout(2500);
const a1s = await callState(a1.page);
check('4X-a. an ordinary handset on which ONLY HOPE Calls is opened after a Friday: one question, told to go, the registration screen, the kept code dropped',
  JSON.stringify(fnsOf(a1.ctx)) === '["api_callWeek"]' && a1s.reg === true && a1s.entered === false && a1s.out === '1' && a1s.code === null, JSON.stringify([fnsOf(a1.ctx), bare(a1s)]));
check('4X-b. and its start told the app NOTHING, as the start never did (the system page, or a page that was open, is what tells the app)', a1.heard.length === 0, JSON.stringify(a1.heard));
const a2 = await aloneOf('OPM111', DEV, LAST_WEEK);
await a2.page.goto(base + '/call');
await a2.page.waitForFunction(() => typeof S === 'object' && !!S.entered, null, { timeout: 15000 }).catch(() => {});
await a2.page.waitForTimeout(1500);
const a2s = await callState(a2.page);
check('4X-c. the lost phone on which ONLY HOPE Calls is opened after a Friday: the question comes first and once, and it stays -- entered, registered, stamped, the kept code where it was, the app told nothing',
  fnsOf(a2.ctx)[0] === 'api_callWeek' && fnsOf(a2.ctx).filter(f => f === 'api_callWeek').length === 1 && a2s.entered === true && a2s.reg === false && a2s.out !== '1' && a2s.code === 'OPM111'
    && a2s.week === THIS_WEEK && a2.heard.length === 0, JSON.stringify([fnsOf(a2.ctx), bare(a2s), a2.heard]));
const turnOf = async (code, dev) => {
  const p = await aloneOf(code, dev, THIS_WEEK);
  await p.page.goto(base + '/call');
  await p.page.waitForFunction(() => typeof S === 'object' && !!S.entered, null, { timeout: 15000 }).catch(() => {});
  await p.page.waitForTimeout(6500);                                   // past the first looks of the entry (the position, the day's figures)
  const before = p.ctx.asks.length, entered = (await callState(p.page)).entered;
  await p.page.evaluate(wk => { localStorage.setItem('hcWeek', wk); document.dispatchEvent(new Event('visibilitychange')); }, LAST_WEEK);   // the week turns, and the phone is looked at again
  await p.page.waitForTimeout(3500);
  return { ...p, entered, after: fnsOf(p.ctx, before), state: await callState(p.page) };
};
const t1 = await turnOf('GMO111', ORD_DEV);
check('4X-d. an ordinary handset whose HOPE Calls was OPEN when the week turned, looked at again: it asks the ONE question and nothing else, and is signed out by the full sign-out as before -- the registration screen, the kept code dropped, the app told nobody is in',
  t1.entered === true && JSON.stringify(t1.after) === '["api_callWeek"]' && t1.state.reg === true && t1.state.entered === false && t1.state.out === '1' && t1.state.code === null
    && JSON.stringify(t1.heard) === '[""]', JSON.stringify([t1.entered, t1.after, bare(t1.state), t1.heard]));
const t2 = await turnOf('OPM111', DEV);
check('4X-e. the lost phone whose HOPE Calls was OPEN when the week turned, looked at again: the question first and once, then its sync -- still entered, registered, stamped, the app never told to stop',
  t2.entered === true && t2.after[0] === 'api_callWeek' && t2.after.filter(f => f === 'api_callWeek').length === 1 && t2.after.includes('api_callSync') && t2.state.entered === true && t2.state.reg === false
    && t2.state.out !== '1' && t2.state.code === 'OPM111' && t2.state.week === THIS_WEEK && t2.heard.length === 0, JSON.stringify([t2.entered, t2.after, bare(t2.state), t2.heard]));

/* ---------------------------------------------------------------------------------------------- 4L. HOPE Live is gone: nothing of it can tell the phone anything */
const lvCtx = await browser.newContext({ viewport: { width: 390, height: 800 } });
const lv = await pageOf(lvCtx, 'lost live');
await lv.goto(base + '/live');
await lv.waitForFunction(() => /\/call\b/.test(location.pathname), null, { timeout: 12000 }).catch(() => {});
await lv.waitForTimeout(600);
const lvBody = await lv.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
check('4i. the old /live address is the front door now: no figure, no name, and nothing that says the phone was reported lost', /\/call$/.test(new URL(lv.url()).pathname) && !/Col leo|Col wiki/.test(lvBody) && !SECRET.test(lvBody) && !/ZED M|KONGOWE|MBAGALA/.test(lvBody), lv.url() + ' | ' + lvBody.slice(0, 160));
const goneAns = await lv.evaluate(async () => { const r = await fetch('/api/call', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fn: 'api_widget', args: ['OPM111'] }) }); return { status: r.status, body: await r.text() }; });
check('4j. what is left of its door answers the lost code its one last answer: no name, no team, no figure, no mark, not even the outage', goneAns.status === 200 && /"gone":true/.test(goneAns.body) && !SECRET.test(goneAns.body) && !/ZED M|KONGOWE|MBAGALA|OPM111|"pct"/.test(goneAns.body), goneAns.body.slice(0, 200));

/* ---------------------------------------------------------------------------------------------- 5. Officer locations */
await admin.click('#lcLoc');
await admin.waitForFunction(() => /Lost phones/.test(document.body.innerText), null, { timeout: 12000 }).catch(() => {});
await admin.waitForTimeout(400);
const loc = await admin.evaluate(() => {
  const cards = Array.prototype.slice.call(document.querySelectorAll('.card'));
  const lost = cards.find(c => /Lost phones/.test(c.innerText) && /they open nothing/.test(c.innerText));
  const main = cards.find(c => /Officer locations/.test(c.innerText) && /Maps opens in the browser/.test(c.innerText) && c !== lost);
  return { lost: lost ? lost.innerText.replace(/\s+/g, ' ') : '', maps: lost ? Array.prototype.map.call(lost.querySelectorAll('a[href*="google.com/maps"]'), a => a.href) : [],
    firstIsLost: !!lost && !!main && (lost.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    kpis: (document.querySelector('.kpis') || {}).innerText || '', codes: /OPM111|ZEDNEW7|ADM1|GMO111/.test(document.body.innerText) };
});
check('5a. the lost phones are a card of their own, ABOVE the list, and are counted at the top', loc.firstIsLost && /Lost phones\s*2/i.test(loc.kpis.replace(/\s+/g, ' ')), loc.kpis.replace(/\s+/g, ' '));
check('5b. the code: when it was last heard, what it asked for, from which network address', /last heard/.test(loc.lost) && /asked for: (me|officerBeat|[a-zA-Z]+)/.test(loc.lost) && /network address: [0-9a-f:.]+/.test(loc.lost), loc.lost.slice(0, 400));
check('5c2. the handset: when it last synced', /last synced: (just now|[0-9]+)/.test(loc.lost) && !/last synced: not yet/.test(loc.lost), (loc.lost.match(/last synced:[^·]{0,40}/) || [''])[0]);
check('5c. the handset: where it is, with a map link to the position the phone just sent', loc.maps.some(h => /-6\.7512/.test(h) && /39\.2534/.test(h)), JSON.stringify(loc.maps));
check('5d. and the code\'s last known position from before it was marked', loc.maps.some(h => /-6\.8/.test(h) && /39\.2/.test(h)), JSON.stringify(loc.maps));
check('5e. no access code is on the screen', loc.codes === false);
await shot(admin, 'lost-6-locations.png');
const seenRow = db._dump('settings').find(r => r.key === L.LOST_SEEN_KEY);
check('5f. what was heard is kept under a key that is not the code', !!seenRow && !/OPM111/.test(seenRow.value) && new RegExp(L.lostSeenId('OPM111')).test(seenRow.value));

/* ---------------------------------------------------------------------------------------------- 6. no page error */
check('6. no page error anywhere', errs.length === 0, errs.slice(0, 4).join(' | '));

console.warn = warn; console.error = cerr;
await browser.close(); server.close();
for (const o of ok) console.log('  ok   ' + o);
for (const f of fail) console.log('  FAIL ' + f);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
