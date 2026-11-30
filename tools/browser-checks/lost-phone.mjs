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
     4L. THE LOST PHONE'S HOPE LIVE (the wall page, opened with the same code): a page that was already showing figures keeps them and its plain name;
         opened afresh it says it could not load and keeps the code in its box; NOTHING on it says the phone was reported lost (as merged in #860
         it printed the row's marked name and team: handbook Part 181, addendum 1);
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

/* ---------------------------------------------------------------------------------------------- 0. before: HOPE Live is open on the phone */
const APP_UA = 'Mozilla/5.0 (Linux; Android 13; SM-A135F Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36';
const liveCtx = await browser.newContext({ viewport: { width: 390, height: 800 }, userAgent: APP_UA });
await liveCtx.addInitScript(() => { try { if (!localStorage.getItem('hopeWidgetCode')) localStorage.setItem('hopeWidgetCode', 'OPM111'); } catch (e) {} });
const liveSent = [];
liveCtx.on('response', async r => { if (/\/api\/call\b/.test(r.url())) { let fn = null; try { fn = JSON.parse(r.request().postData() || '{}').fn || null; } catch (e) {} liveSent.push({ fn, status: r.status() }); } });
const lv = await pageOf(liveCtx, 'lost live');
await lv.goto(base + '/live');
await lv.waitForFunction(() => { const g = document.getElementById('grid'); return !!g && !g.classList.contains('hide'); }, null, { timeout: 15000 }).catch(() => {});
const liveBefore = await lv.evaluate(() => ({ scope: (document.getElementById('scope') || {}).textContent || '', grid: !document.getElementById('grid').classList.contains('hide') }));
check('0a. before the press, HOPE Live on the phone shows its holder\'s name and teams', liveBefore.grid && liveBefore.scope === 'ZED M \u00b7 KONGOWE, MBAGALA', JSON.stringify(liveBefore));

/* ---------------------------------------------------------------------------------------------- 1. the admin's one press */
const adminCtx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
const admin = await pageOf(adminCtx, 'admin');
await admin.goto(base + '/portal');
await admin.waitForSelector('#code');
await admin.fill('#code', 'ADM1');
await admin.click('#inBtn');
await admin.waitForFunction(() => typeof S === 'object' && !!S.me);
await admin.evaluate(() => go('settings'));
await admin.waitForSelector('button[data-code="OPM111"]');
await admin.click('button[data-code="OPM111"]');
await admin.waitForSelector('#kLost');
const form = await admin.evaluate(() => document.getElementById('drawer').innerText.replace(/\s+/g, ' '));
check('1a. the form of an ordinary code says not to change the code of a lost phone', /Do NOT change the code/.test(form) && /USIBADILISHE/.test(form), form.slice(0, 200));
check('1b. and offers "Phone lost or stolen" beside Save and Delete', /Phone lost or stolen/.test(form) && /Delete code/.test(form));
await admin.click('#kLost');
await admin.waitForSelector('#lpGo');
const ask = await admin.evaluate(() => document.getElementById('drawer').innerText.replace(/\s+/g, ' '));
check('1c. the drawer says what the press does, in both languages, and asks for the person\'s new code',
  /Do not change or delete the old code/.test(ask) && /Usibadilishe wala kufuta/.test(ask) && /new code/.test(ask) && !!(await admin.$('#lpNew')), ask.slice(0, 160));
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
check('1f. and a new row for the person, with the role and teams they held', !!newRow && /ZED M OPM KONGOWE, MBAGALA/.test(newRow.text), newRow && newRow.text);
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
await phoneCtx.addInitScript(([devId]) => {
  window.HopeCalls = {
    getDeviceId: () => devId, getCalls: () => '[]', setWatermark: () => {}, hasCallLogPermission: () => '1', getManufacturer: () => 'Tecno',
    isIgnoringBatteryOptimizations: () => '1', requestIgnoreBatteryOptimizations: () => {},
    setOfficerCode: c => { try { window.noteOfficerCode_(c); } catch (e) {} },
  };
  try { if (!localStorage.getItem('hopeCode')) localStorage.setItem('hopeCode', 'OPM111'); } catch (e) {}
}, [DEV]);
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

/* ---------------------------------------------------------------------------------------------- 4L. the lost phone's HOPE Live */
const lvN = liveSent.length;
L.clearLostSeenMemo();                             // the wall page asks every two minutes; here it asks seconds after the portal page did, and one line is kept for a burst
await lv.evaluate(() => tick());                   // the page's own two-minute refresh, asked for now
await lv.waitForTimeout(1500);
const liveAfter = await lv.evaluate(() => ({ scope: (document.getElementById('scope') || {}).textContent || '', grid: !document.getElementById('grid').classList.contains('hide'),
  body: document.body.innerText.replace(/\s+/g, ' '), stored: localStorage.getItem('hopeWidgetCode') }));
const liveAsk = liveSent.slice(lvN).filter(x => x.fn === 'api_widget');
check('4i. HOPE Live that was open on the lost phone is answered the outage (503), never data', liveAsk.length === 1 && liveAsk[0].status === 503, JSON.stringify(liveSent.slice(lvN)));
check('4j. it keeps its last figures and its plain name: the marked name and team are never printed', liveAfter.grid && liveAfter.scope === 'ZED M \u00b7 KONGOWE, MBAGALA', liveAfter.scope);
check('4k. NOTHING on it says the phone was reported lost, and it kept its code', !SECRET.test(liveAfter.body) && liveAfter.stored === 'OPM111', (liveAfter.body.match(SECRET) || [''])[0] + ' | ' + liveAfter.stored);
await shot(lv, 'lost-5b-phone-live-open.png');
await lv.reload();
await lv.waitForSelector('#c', { timeout: 15000 }).catch(() => {});
await lv.waitForTimeout(400);
const liveFresh = await lv.evaluate(() => ({ box: (document.getElementById('c') || {}).value || '', grid: !document.getElementById('grid').classList.contains('hide'),
  body: document.body.innerText.replace(/\s+/g, ' '), scope: (document.getElementById('scope') || {}).textContent || '' }));
check('4l. opened afresh, HOPE Live says it could not load, in the outage words, and shows no figure', /Could not load\. Try again later\./.test(liveFresh.body) && /Imeshindikana kupakia/.test(liveFresh.body) && !liveFresh.grid, liveFresh.body.slice(0, 200));
check('4m. the code stays in its box (it is not called a wrong code) and nothing says why', liveFresh.box === 'OPM111' && !/not recognised|haufahamiki/.test(liveFresh.body) && !SECRET.test(liveFresh.body) && !/KONGOWE|MBAGALA/.test(liveFresh.body), liveFresh.box + ' | ' + liveFresh.body.slice(0, 160));
await shot(lv, 'lost-5c-phone-live-fresh.png');
const heardLive = (() => { const r = db._dump('settings').find(x => x.key === L.LOST_SEEN_KEY); const e = r ? JSON.parse(r.value)[L.lostSeenId('OPM111')] : null; return e ? (e.recent || []).map(x => x.fn) : []; })();
check('4n. and that it opened HOPE Live is written down for the admin', heardLive.includes('api_widget'), JSON.stringify(heardLive));

/* ---------------------------------------------------------------------------------------------- 5. Officer locations */
await admin.click('#lcLoc');
await admin.waitForFunction(() => /Lost phones/.test(document.body.innerText), null, { timeout: 12000 }).catch(() => {});
await admin.waitForTimeout(400);
const loc = await admin.evaluate(() => {
  const cards = Array.prototype.slice.call(document.querySelectorAll('.card'));
  const lost = cards.find(c => /Simu zilizopotea \/ Lost phones/.test(c.innerText));
  const main = cards.find(c => /Mahali walipo maafisa \/ Officer locations/.test(c.innerText) && c !== lost);
  return { lost: lost ? lost.innerText.replace(/\s+/g, ' ') : '', maps: lost ? Array.prototype.map.call(lost.querySelectorAll('a[href*="google.com/maps"]'), a => a.href) : [],
    firstIsLost: !!lost && !!main && (lost.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    kpis: (document.querySelector('.kpis') || {}).innerText || '', codes: /OPM111|ZEDNEW7|ADM1|GMO111/.test(document.body.innerText) };
});
check('5a. the lost phones are a card of their own, ABOVE the list, and are counted at the top', loc.firstIsLost && /Lost phones\s*2/i.test(loc.kpis.replace(/\s+/g, ' ')), loc.kpis.replace(/\s+/g, ' '));
check('5b. the code: when it was last heard, what it asked for, from which network address', /last heard/.test(loc.lost) && /asked for: (me|officerBeat|[a-zA-Z]+)/.test(loc.lost) && /network address: [0-9a-f:.]+/.test(loc.lost), loc.lost.slice(0, 400));
check('5c2. the handset: when it last synced', /last synced: (sasa hivi|[0-9]+)/.test(loc.lost) && !/last synced: bado/.test(loc.lost), (loc.lost.match(/last synced:[^·]{0,40}/) || [''])[0]);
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
