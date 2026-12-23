/* THE CAR SCREENS ON THE PHONE: the REAL public/call.html, public/mod/fleetdriver.js and public/mod/followupphoto.js in a real browser with a pretend camera, talking to the
   REAL call API (api/_lib/call-core.js) over the repository's own fake database. Handbook Parts 279, 281 and 289.

     "so the current switch cycle is of system now we add a car icon one that will only appear on driver roles"      -- the owner, 12 Dec 2026

   What it proves, on the phone's own viewport:
     1. the car button is in the header of a driver's phone and of nobody else's, and opening the app asks nothing about cars and fetches nothing for it;
     2. a tap on the car shows the team's car in the sheet: plate, kilometres, today's reports and one button a report; the screen's file is fetched once;
     3. a report without its three photos is not sent, and says so;
     4. a photo is TAKEN BY THE CAMERA: the camera opens over the sheet, the shot comes back as a small picture on the form, and the sheet stays open behind it;
     5. the phone's back button closes the camera and leaves the sheet; a second back closes the sheet;
     6. closing the sheet keeps what was typed and photographed until it is sent;
     7. A SEND WHOSE ANSWER IS LOST is sent again by the page and writes ONE report, and the screen says it had arrived; the once-a-day button then reads sent;
     8. a fault report with two faults writes two rows with the same report;
    12. (Part 286) a tyre exchange, an accident (a fourth photo added), the equipment check and a licence each write their row with what was asked, the last two with no photo;
     9. signing out takes the car button away;
    13. (Part 289) the car button opens a screen of its own, the whole height, with a menu down the left ("go into like its inide system with left navs as the system switch does", 22 Dec): the menu
        slides in from the \u2630 button on a phone and stands on a wide screen; its entries are the driver's pages (and, for somebody who looks after the cars, the day's reports by kind); the
        phone's back button closes the menu first and the screen second; "Simu / Calls" goes back to the calls.
    10. no horizontal overflow at 390 and 360 pixels and every button at least 44 pixels high; no page error.
     11. (Part 281) a leader without the Fleet tick has no car button; one with it sees their teams' cars, drivers and reports, with no send button anywhere, opens a report's photos and
         goes a day back and forward.

   Lives OUTSIDE test/ on purpose: it needs a browser. To run it:  npm i --no-save playwright-core && node tools/browser-checks/call-driver.mjs
   CHROME overrides the browser path; APP_FILE runs it against another copy of the call page; SHOTS=<dir> saves pictures. Exit code 0 = everything passed. Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import { signedInThisWeek, WHOLE_STAFF } from './_phone-signed-in.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { callApi } = await import(path.join(ROOT, 'api/_lib/call-core.js'));
const PAGE = fs.readFileSync(process.env.APP_FILE || path.join(ROOT, 'public/call.html'), 'utf8');
const MODS = { '/mod/fleetdriver.js': path.join(ROOT, 'public/mod/fleetdriver.js'), '/mod/followupphoto.js': path.join(ROOT, 'public/mod/followupphoto.js') };
const NOW = Date.now();

const db = fakeDb({
  teams: [{ team: 'KONGOWE', zone: 'DAR CENTER', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'KON123' }],
  access_codes: [{ code: 'SUP1', name: 'MSIMAMIZI MFANO', role: 'GMO', teams: ['KONGOWE'], tabs: ['fleet'] }, { code: 'PRT1', name: 'MHASIBU MFANO', role: 'FUELDESK', teams: ['KONGOWE'], tabs: ['fleet_fuel', 'fleet_fault'] },
    { code: 'LST1', name: 'MLINZI MFANO', role: 'YARD', teams: ['KONGOWE'], tabs: ['fleet_cars'] }, { code: 'LEAD1', name: 'MENEJA MFANO', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: [] }],
  roles: [], settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  repayment_snapshots: [], defaulter_snapshots: [], followup_status: [], followup_comments: [], demand_notices: [], loans: [], complaints: [],
  call_users: [], call_logs: [], performance_records: [], received_payments: [], audit_log: [],
  staff_registry: [
    { id: 'DV01/2026', name: 'DEREVA MFANO', phone: '0712999999', status: 'Active', driver_of: 'KONGOWE', ...WHOLE_STAFF },
    { id: 'FO02/2026', name: 'AFISA MFANO', phone: '0712999998', status: 'Active', ...WHOLE_STAFF },
  ],
  fleet_vehicles: [{ plate: 'T123ABC', team: 'KONGOWE', active: true, odometer: 45000 }],
  fleet_logs: [],
});
await callApi(db, 'api_callRegister', ['dD', '', '', '', '0712999999', 'KON123', 'DV01/2026'], NOW);
await callApi(db, 'api_callRegister', ['dN', '', '', '', '0712999998', 'KON123', 'FO02/2026'], NOW);
await callApi(db, 'api_callRegister', ['dS', '', '', 'SUP1', '0788111222'], NOW);
await callApi(db, 'api_callRegister', ['dL', '', '', 'LEAD1', '0788111224'], NOW);
await callApi(db, 'api_callRegister', ['dP', '', '', 'PRT1', '0788111225'], NOW);
await callApi(db, 'api_callRegister', ['dC', '', '', 'LST1', '0788111226'], NOW);
const warn = console.warn; console.warn = () => {};

const reqs = [], files = [];
const trouble = { loseSave: 0 };     // the next N saves reach the server and their answer is never heard
function server(dev) {
  return http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    if (url === '/' || url.startsWith('/call')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(PAGE); return; }
    if (MODS[url]) { files.push(url); res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(fs.readFileSync(MODS[url])); return; }
    if (url === '/api/call') {
      let b = ''; req.on('data', c => b += c);
      req.on('end', async () => {
        const { fn, args } = JSON.parse(b || '{}');
        const a = (args || []).slice(1);
        reqs.push({ fn, size: b.length, args: a });
        let out, status = 200;
        try { out = await callApi(db, fn, [dev].concat(a), NOW); }
        catch (e) { out = { ok: false, error: String((e && e.message) || e) }; status = e && e.status ? e.status : 500; }
        if (fn === 'api_callFleetSave' && trouble.loseSave > 0) { trouble.loseSave--; req.socket.destroy(); return; }
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(status === 200 ? (out == null ? { ok: true } : (out.ok === false ? out : { ok: true, ...out })) : out));
      });
      return;
    }
    res.writeHead(404); res.end('');
  });
}
const srvD = server('dD'), srvN = server('dN'), srvS = server('dS'), srvL = server('dL'), srvP = server('dP'), srvC = server('dC');
for (const s of [srvD, srvN, srvS, srvL, srvP, srvC]) await new Promise(r => s.listen(0, r));
const baseOf = s => 'http://127.0.0.1:' + s.address().port;

const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + extra : ''));
const BENIGN = /favicon|status of 404|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|ERR_EMPTY_RESPONSE/i;
const shot = (page, name) => (process.env.SHOTS ? page.screenshot({ path: path.join(process.env.SHOTS, name) }) : null);

async function open(label, srv, viewport = { width: 390, height: 800 }) {
  const ctx = await browser.newContext({ viewport, permissions: ['camera', 'geolocation'], geolocation: { latitude: -6.8, longitude: 39.28 }, deviceScaleFactor: 1 });
  await signedInThisWeek(ctx);
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.setDefaultTimeout(9000);
  await page.goto(baseOf(srv) + '/');
  await page.waitForFunction(() => !!document.getElementById('listQ') && typeof S === 'object' && !!S.boot, null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(900);
  return { page, ctx };
}
const sheetShown = page => page.evaluate(() => document.getElementById('sheet').style.display === 'flex');
const text = page => page.evaluate(() => { const r = document.getElementById('fdRoot'); return r ? r.innerText : ''; });
const toastText = page => page.evaluate(() => { const t = document.getElementById('toast'); return t && t.style.display !== 'none' ? t.textContent : ''; });
const camOpen = page => page.evaluate(() => !!document.querySelector('video'));
async function shoot(page, i) {
  await page.click('#fdRoot [data-shot="' + i + '"]');
  await page.waitForFunction(() => { const v = document.querySelector('video'); return !!v && v.videoWidth > 0; }, null, { timeout: 9000 });
  await page.getByText('Piga / Capture').click();
  await page.waitForFunction(k => !!document.querySelector('#fdRoot [data-shot="' + k + '"] img'), i, { timeout: 9000 });
  await page.waitForTimeout(250);
  // the sheet must still be open behind the camera; said as a failure, then reopened so that the rest of the run can be read
  if (!(await sheetShown(page))) { fail.push('4 the sheet closed when the camera closed (photo ' + (i + 1) + ')'); await page.click('#carBtn'); await page.waitForTimeout(500); }
}
const layout = (page) => page.evaluate(() => ({
  over: document.documentElement.scrollWidth - window.innerWidth,
  panel: (() => { const p = document.querySelector('#sheet .sheet-panel'); return p ? p.scrollWidth - p.clientWidth : 0; })(),
  small: [...document.querySelectorAll('#fdShell button:not(.linkbtn), #fdRoot input:not([type=checkbox]), #fdRoot select')].filter(x => x.getBoundingClientRect().height < 44).map(x => x.outerHTML.slice(0, 60)),
}));

// ============ 1. who sees the car
{
  const { page, ctx } = await open('not a driver', srvN);
  check('1 a phone of an officer who is no driver has no car button', await page.evaluate(() => document.getElementById('carBtn').classList.contains('hide')));
  await ctx.close();
}
const { page, ctx } = await open('driver', srvD);
const atStart = reqs.length;
check('1 a driver\'s phone has the car button in the header', await page.evaluate(() => { const b = document.getElementById('carBtn'); const r = b.getBoundingClientRect(); return !b.classList.contains('hide') && r.width >= 30 && r.top < 80; }));
check('1 and opening the app asks nothing about cars and fetches nothing for it', !reqs.some(r => /Fleet/.test(r.fn)) && files.length === 0, JSON.stringify({ fns: reqs.map(r => r.fn), files }));
await shot(page, 'driver-1-header.png');

// ============ 2. the car's page
await page.click('#carBtn');
await page.waitForFunction(() => !!document.querySelector('#fdRoot [data-kind="morning"]'), null, { timeout: 9000 }).catch(() => {});
await page.waitForTimeout(300);
const home = await text(page);
check('2 the sheet shows the team, the plate and the kilometres', (await sheetShown(page)) && /KONGOWE/.test(home) && /T123ABC/.test(home) && /45,000/.test(home), home.slice(0, 200));
check('2 one button a report, and the screen\'s file fetched once', (await page.locator('#fdRoot [data-kind]').count()) === 9 && files.filter(f => f === '/mod/fleetdriver.js').length === 1, JSON.stringify(files));
check('2 the car was asked for once', reqs.slice(atStart).filter(r => r.fn === 'api_callFleetMine').length === 1);

// ============ 13. a screen of its own with a menu down the left
const menuState = () => page.evaluate(() => { const sh = document.getElementById('fdShell'), side = sh && sh.querySelector('.fdside');
  return { open: !!sh && sh.classList.contains('fdnavopen'), left: side ? Math.round(side.getBoundingClientRect().left) : null, right: side ? Math.round(side.getBoundingClientRect().right) : null,
    seen: side ? getComputedStyle(side).visibility : '', title: (document.getElementById('fdTitle') || {}).textContent || '',
    items: [...document.querySelectorAll('#fdNav [data-go]')].map(b => b.getAttribute('data-go')), groups: [...document.querySelectorAll('#fdNav .fdgroup')].map(g => g.textContent) }; });
const shape = await page.evaluate(() => { const r = document.querySelector('#sheet .sheet-panel').getBoundingClientRect(); const m = document.getElementById('fdMenu').getBoundingClientRect();
  return { top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width), vh: window.innerHeight, vw: window.innerWidth, menu: Math.round(m.width) }; });
let ms = await menuState();
check('13 the car is a screen of its own: the whole height and width of the phone', shape.top === 0 && shape.h === shape.vh && shape.w === shape.vw, JSON.stringify(shape));
check('13 under the company name the screen says Fleet Maintenance', await page.evaluate(() => (document.querySelector('#fdShell .fdbrand small') || {}).textContent === 'Fleet Maintenance'));
check('13 on a phone the menu is away, behind a button at least 44 pixels wide, and the page is named', !ms.open && ms.right <= 0 && ms.seen === 'hidden' && shape.menu >= 44 && ms.title === 'Gari / My car', JSON.stringify(ms));
await page.click('#fdMenu');
await page.waitForTimeout(400);
ms = await menuState();
check('13 the button brings the menu in from the left', ms.open && ms.left === 0 && ms.seen === 'visible', JSON.stringify(ms));
check('13 a driver\'s menu: today and one entry a report, under one heading', JSON.stringify(ms.items) === JSON.stringify(['today', 'morning', 'evening', 'fuel', 'wash', 'fault', 'tyre', 'accident', 'equipment', 'licence'])
  && JSON.stringify(ms.groups) === JSON.stringify(['Gari langu / My car']), JSON.stringify(ms));
await shot(page, 'driver-2b-menu.png');
await page.evaluate(() => history.back());
await page.waitForTimeout(400);
ms = await menuState();
check('13 the back button closes the menu first and leaves the screen', !ms.open && (await sheetShown(page)), JSON.stringify(ms));
await page.click('#fdMenu');
await page.waitForTimeout(350);
await page.mouse.click(370, 420);
await page.waitForTimeout(400);
check('13 a tap beside the menu closes it too', !(await menuState()).open && (await sheetShown(page)));
await page.evaluate(() => history.back());
await page.waitForTimeout(400);
check('13 and one more back closes the screen: the menu left nothing behind', !(await sheetShown(page)));
await page.click('#carBtn');
await page.waitForTimeout(500);
await page.click('#fdMenu');
await page.waitForTimeout(350);
await page.click('#fdCalls');
await page.waitForTimeout(500);
check('13 "Simu / Calls" goes back to the calls, leaving no history entry behind', !(await sheetShown(page)) && await page.evaluate(() => !(history.state && (history.state.hopeSheet || history.state.fdMenu))));
await page.click('#carBtn');
await page.waitForTimeout(500);
const asked = reqs.length;
await page.click('#fdMenu');
await page.waitForTimeout(350);
await page.click('#fdNav [data-go="fuel"]');
await page.waitForTimeout(400);
ms = await menuState();
check('13 an entry of the menu opens its page and puts the menu away', !ms.open && ms.title === 'Mafuta / Fuel' && (await page.locator('#fdLitres').count()) === 1, JSON.stringify(ms));
check('13 and going to a report asks the server nothing', reqs.length === asked, JSON.stringify(reqs.slice(asked).map(r => r.fn)));
check('13 the menu marks the page open', (await page.locator('#fdNav [data-go="fuel"].on').count()) === 1);
await page.click('#fdBack');
await page.waitForTimeout(400);
check('13 and the form\'s own back is today again', (await menuState()).title === 'Gari / My car' && (await page.locator('#fdRoot [data-kind]').count()) === 9);
let l = await layout(page);
check('10 the car page fits 390 pixels, buttons at least 44 high', l.over <= 0 && l.panel <= 0 && l.small.length === 0, JSON.stringify(l));
await shot(page, 'driver-2-home.png');

// ============ 3. no photos, no send
await page.click('#fdRoot [data-kind="morning"]');
await page.fill('#fdKm', '45210');
await page.check('#fdRoot [data-val="fdOil"]');
await page.fill('#fdNote', 'kioo kimepasuka');
const saves0 = reqs.filter(r => r.fn === 'api_callFleetSave').length;
await page.click('#fdSend');
check('3 without the three photos nothing is sent and the form says so', /Piga picha 3 kwanza/.test(await text(page)) && reqs.filter(r => r.fn === 'api_callFleetSave').length === saves0);

// ============ 4. the camera
await page.click('#fdRoot [data-shot="0"]');
await page.waitForFunction(() => { const v = document.querySelector('video'); return !!v && v.videoWidth > 0; }, null, { timeout: 9000 }).catch(() => {});
check('4 the camera opens over the sheet', await camOpen(page));
await shot(page, 'driver-3-camera.png');
// ============ 5. back closes the camera, not the sheet
await page.evaluate(() => history.back());
await page.waitForTimeout(500);
check('5 the back button closes the camera and leaves the sheet with the form', !(await camOpen(page)) && (await sheetShown(page)) && /Kilomita/.test(await text(page)), await text(page));
if (!(await sheetShown(page))) { await page.click('#carBtn'); await page.waitForTimeout(500); }     // (so that a failure above does not stop the rest of the run)
await shoot(page, 0);
check('4 the shot comes back as a picture on the form, the camera gone and the sheet still open', !(await camOpen(page)) && (await sheetShown(page)));
await shoot(page, 1); await shoot(page, 2);
const shots = await page.evaluate(() => [...document.querySelectorAll('#fdRoot .fdshot img')].map(i => i.src.length));
check('4 three pictures, each small', shots.length === 3 && shots.every(n => n < 250000), JSON.stringify(shots));
check('4 the camera file was fetched once', files.filter(f => f === '/mod/followupphoto.js').length === 1, JSON.stringify(files));
await shot(page, 'driver-4-form.png');

// ============ 6. closing the sheet keeps the form
await page.click('#sheetClose');
await page.waitForTimeout(400);
check('5 the sheet closes on its own X', !(await sheetShown(page)));
await page.click('#carBtn');
await page.waitForTimeout(500);
const kept = await page.evaluate(() => ({ km: (document.getElementById('fdKm') || {}).value, oil: (document.querySelector('#fdRoot [data-val="fdOil"]') || {}).checked, note: (document.getElementById('fdNote') || {}).value, imgs: document.querySelectorAll('#fdRoot .fdshot img').length }));
check('6 what was typed and photographed is still there', kept.km === '45210' && kept.oil === true && kept.note === 'kioo kimepasuka' && kept.imgs === 3, JSON.stringify(kept));
l = await layout(page);
check('10 the form fits 390 pixels', l.over <= 0 && l.panel <= 0 && l.small.length === 0, JSON.stringify(l));

// ============ 7. a lost answer, sent again, one report
trouble.loseSave = 1;
const m7 = reqs.length;
await page.click('#fdSend');
await page.waitForFunction(() => { const t = document.getElementById('toast'); return !!t && t.style.display !== 'none' && /imeshafika|already arrived/.test(t.textContent); }, null, { timeout: 15000 }).catch(() => {});
const toast7 = await toastText(page);
const sends = reqs.slice(m7).filter(r => r.fn === 'api_callFleetSave');
check('7 the page sent it again after the lost answer, with the same report', sends.length === 2 && sends[0].args[0].report === sends[1].args[0].report, sends.length + ' sends');
check('7 ONE report is written, with what was typed and three photos', db._dump('fleet_logs').length === 1 && db._dump('fleet_logs')[0].odometer === 45210 && db._dump('fleet_logs')[0].oil_ok === true
  && Object.keys(db._storageDump('fleet-photos')).length === 3, JSON.stringify(db._dump('fleet_logs')));
check('7 and the screen says it had arrived', /imeshafika|already arrived/.test(toast7), toast7);
check('7 each request carries three small photos', sends[0].size < 900000, String(sends[0].size));
await page.waitForFunction(() => !!document.querySelector('#fdRoot [data-kind="morning"][disabled]'), null, { timeout: 9000 }).catch(() => {});
const after = await text(page);
check('7 the car page shows the morning sent, and its button can no longer be pressed', /Imetumwa \/ Sent/.test(after) && /45,210/.test(after), after.slice(0, 300));
await page.click('#fdMenu');
await page.waitForTimeout(350);
check('13 the menu ticks what was sent today', (await page.locator('#fdNav [data-go="morning"] .fdtick').count()) === 1 && (await page.locator('#fdNav [data-go="evening"] .fdtick').count()) === 0);
await page.click('#fdNav [data-go="morning"]');
await page.waitForTimeout(400);
check('13 and a once-a-day report already sent is said, not asked again', /Imetumwa leo/.test(await text(page)) && (await page.locator('#fdSend').count()) === 0, await text(page));
await page.click('#fdBack');
await page.waitForTimeout(400);
await shot(page, 'driver-5-sent.png');

// ============ 8. two faults, one report
await page.click('#fdRoot [data-kind="fault"]');
await page.selectOption('#fdRoot select[data-fault="0"]', 'Brakes');
await page.fill('#fdRoot textarea[data-fault="0"][data-key="description"]', 'breki laini');
await page.click('#fdMore');
await page.selectOption('#fdRoot select[data-fault="1"]', 'Tyres');
await page.fill('#fdRoot textarea[data-fault="1"][data-key="description"]', 'tairi la nyuma limeisha');
check('8 the first fault kept what was typed when another was added', (await page.inputValue('#fdRoot textarea[data-fault="0"][data-key="description"]')) === 'breki laini');
await shoot(page, 0); await shoot(page, 1); await shoot(page, 2);
await shot(page, 'driver-6-fault.png');
await page.click('#fdSend');
await page.waitForFunction(() => !!document.querySelector('#fdRoot [data-kind="fault"]'), null, { timeout: 9000 }).catch(() => {});
const faults = db._dump('fleet_logs').filter(r => r.kind === 'fault');
check('8 two faults are two rows of one report', faults.length === 2 && faults[0].report === faults[1].report && faults[0].note === 'Brakes - breki laini' && faults[1].note === 'Tyres - tairi la nyuma limeisha', JSON.stringify(faults.map(f => f.note)));

// ============ 12. the old app's other reports (Part 286)
const home9 = () => page.waitForFunction(() => !!document.querySelector('#fdRoot [data-kind="tyre"]'), null, { timeout: 9000 }).catch(() => {});
const rowsOf = k => db._dump('fleet_logs').filter(r => r.kind === k);
await home9();
await page.click('#fdRoot [data-kind="tyre"]');
await page.click('#fdSend');
check('12 a tyre with nothing chosen says so', /Chagua tairi/.test(await text(page)));
await page.selectOption('#fdSide', 'RL');
await page.fill('#fdCost', '150,000');
await shoot(page, 0); await shoot(page, 1); await shoot(page, 2);
await page.click('#fdSend');
await home9();
check('12 the tyre is written with which one, its cost and three photos', rowsOf('tyre').length === 1 && rowsOf('tyre')[0].details.side === 'RL' && rowsOf('tyre')[0].cost === 150000 && rowsOf('tyre')[0].photos === 3,
  JSON.stringify(rowsOf('tyre')));
await page.click('#fdRoot [data-kind="accident"]');
await page.fill('#fdTime', '08:30');
await page.fill('#fdPlace', 'Kariakoo, barabara ya mfano');
await page.fill('#fdActivity', 'Kurudi ofisini');
await page.fill('#fdType', 'Kugongana');
await page.fill('#fdStory', 'Gari liligongwa nyuma');
await page.check('#fdRoot [data-val="fdPolice"]');
await page.click('#fdMoreShot');
check('12 another photo can be added, the form keeping what was typed', (await page.locator('#fdRoot [data-shot]').count()) === 4 && (await page.inputValue('#fdPlace')) === 'Kariakoo, barabara ya mfano');
await shoot(page, 0); await shoot(page, 1); await shoot(page, 2); await shoot(page, 3);
l = await layout(page);
check('12 the accident form fits 390 pixels, buttons and boxes at least 44 high', l.over <= 0 && l.panel <= 0 && l.small.length === 0, JSON.stringify(l));
await shot(page, 'driver-8-accident.png');
await page.click('#fdSend');
await home9();
const acc = rowsOf('accident')[0] || { details: {} };
check('12 the accident is written with its form and four photos', acc.note === 'Gari liligongwa nyuma' && acc.photos === 4 && acc.details.time === '08:30' && acc.details.police === true && acc.details.medical === false
  && acc.details.location === 'Kariakoo, barabara ya mfano' && /^\d{4}-\d{2}-\d{2}$/.test(acc.details.date), JSON.stringify(acc));
await page.click('#fdRoot [data-kind="equipment"]');
check('12 the equipment check asks no photo', (await page.locator('#fdRoot [data-shot]').count()) === 0);
await page.check('#fdRoot [data-val="fd_spareTyre"]');
await page.check('#fdRoot [data-val="fd_fireExtinguisher"]');
await page.click('#fdSend');
await home9();
check('12 and writes each item, once a day', rowsOf('equipment').length === 1 && rowsOf('equipment')[0].details.spareTyre === true && rowsOf('equipment')[0].details.triangle === false
  && (await page.locator('#fdRoot [data-kind="equipment"][disabled]').count()) === 1, JSON.stringify(rowsOf('equipment')));
await page.click('#fdRoot [data-kind="licence"]');
await page.fill('#fdLic', 'TZ 1234 ABC');
await page.fill('#fdExpiry', '2027-06-05');
await page.selectOption('#fdStatus', 'valid');
l = await layout(page);
check('12 the licence form fits 390 pixels', l.over <= 0 && l.panel <= 0 && l.small.length === 0, JSON.stringify(l));
await page.click('#fdSend');
await home9();
await page.click('#fdRoot [data-kind="licence"]');
check('12 the licence is written, and the form then shows what is on file', rowsOf('licence').length === 1 && rowsOf('licence')[0].photos === 0 && /On file: TZ 1234 ABC · 5 Jun 2027/.test(await text(page)), await text(page));
await shot(page, 'driver-9-licence.png');
await page.click('#fdBack');
await shot(page, 'driver-10-home-all.png');

// ============ 10. a narrow phone
await page.setViewportSize({ width: 360, height: 760 });
await page.waitForTimeout(400);
l = await layout(page);
check('10 the car page fits 360 pixels', l.over <= 0 && l.panel <= 0 && l.small.length === 0, JSON.stringify(l));
await page.click('#fdRoot [data-kind="fuel"]');
l = await layout(page);
check('10 the fuel form fits 360 pixels', l.over <= 0 && l.panel <= 0 && l.small.length === 0, JSON.stringify(l));
await page.click('#sheetClose');
await page.waitForTimeout(400);
await shot(page, 'driver-7-header-360.png');

// ============ 9. signing out
await page.evaluate(() => doLogout());
await page.waitForTimeout(400);
check('9 signing out takes the car button away', await page.evaluate(() => document.getElementById('carBtn').classList.contains('hide')));
check('10 no page error', errs.length === 0, errs.join(' | '));
await ctx.close();

// ============ 11. somebody who looks after the cars (handbook Part 281)
{
  const l1 = await open('leader without the tick', srvL);
  check('11 a leader without the Fleet tick has no car button', await l1.page.evaluate(() => document.getElementById('carBtn').classList.contains('hide')));
  await l1.ctx.close();
  const { page: sp, ctx: sc } = await open('supervisor', srvS);
  const s0 = reqs.length;
  const title = await sp.evaluate(() => { const x = document.getElementById('carBtn'); return x.classList.contains('hide') ? '' : x.title; });
  check('11 a supervisor\'s phone has the car button, named for the cars', title === 'Magari / Cars', title);
  check('11 opening the app asks nothing about cars', !reqs.slice(s0).some(r => /Fleet/.test(r.fn)));
  await sp.click('#carBtn');
  await sp.waitForFunction(() => { const r = document.getElementById('fwRoot'); return !!r && /T123ABC/.test(r.innerText); }, null, { timeout: 9000 }).catch(() => {});
  const fw = () => sp.evaluate(() => { const r = document.getElementById('fwRoot'); return r ? r.innerText : ''; });
  const t = await fw();
  check('11 the team\'s car with its driver and what the driver sent', /KONGOWE · T123ABC/.test(t) && /Dereva \/ Driver: DEREVA MFANO/.test(t) && /45,210/.test(t) && /Breki \/ Brakes: breki laini/.test(t), t.slice(0, 500));
  check('11 nothing can be sent from it: no send button, no camera', (await sp.locator('#fwRoot #fdSend, #fwRoot [data-kind], #fwRoot [data-shot]').count()) === 0);
  check('12 the supervisor sees the new reports: the tyre and its cost, the accident and when', /Nyuma kushoto \/ Rear left/.test(t) && /150,000/.test(t) && /08:30/.test(t), t.slice(0, 900));
  check('11 one request for the look', reqs.slice(s0).filter(r => r.fn === 'api_callFleetWatch').length === 1);
  await sp.click('#fdMenu');
  await sp.waitForTimeout(400);
  const wm = await sp.evaluate(() => ({ groups: [...document.querySelectorAll('#fdNav .fdgroup')].map(g => g.textContent), items: [...document.querySelectorAll('#fdNav [data-go]')].map(b => b.getAttribute('data-go')),
    n: Object.fromEntries([...document.querySelectorAll('#fdNav [data-go]')].map(b => [b.getAttribute('data-go'), (b.querySelector('.fdn') || {}).textContent || ''])) }));
  check('13 a supervisor\'s menu: the day\'s reports by kind, and no driver\'s page', JSON.stringify(wm.groups) === JSON.stringify(['Magari ya timu / Teams\u2019 cars'])
    && JSON.stringify(wm.items) === JSON.stringify(['watch:', 'watch:km', 'watch:fuel', 'watch:wash', 'watch:fault', 'watch:tyre', 'watch:accident', 'watch:equipment', 'watch:licence']), JSON.stringify(wm));
  check('13 with how many of each the day holds', wm.n['watch:km'] === '1' && wm.n['watch:fault'] === '1' && wm.n['watch:tyre'] === '1' && wm.n['watch:fuel'] === '' && wm.n['watch:'] === '', JSON.stringify(wm.n));
  await shot(sp, 'watch-1b-menu.png');
  await sp.click('#fdNav [data-go="watch:fault"]');
  await sp.waitForTimeout(400);
  const only = await fw();
  check('13 one kind shows that kind alone', /Breki \/ Brakes/.test(only) && !/Nyuma kushoto/.test(only) && !/150,000/.test(only) && (await sp.locator('#fwRoot .fwrep').count()) === 1
    && (await sp.evaluate(() => document.getElementById('fdTitle').textContent)) === 'Hitilafu / Faults', only.slice(0, 400));
  await sp.click('#fdMenu');
  await sp.waitForTimeout(350);
  await sp.click('#fdNav [data-go="watch:fuel"]');
  await sp.waitForTimeout(400);
  check('13 a kind with nothing that day says so', /Hakuna ripoti ya aina hii/.test(await fw()));
  await sp.click('#fdMenu');
  await sp.waitForTimeout(350);
  await sp.click('#fdNav [data-go="watch:"]');
  await sp.waitForTimeout(400);
  check('13 and all cars again, the server asked nothing more', /45,210/.test(await fw()) && reqs.slice(s0).filter(r => r.fn === 'api_callFleetWatch').length === 1);
  let sl = await sp.evaluate(() => ({ over: document.documentElement.scrollWidth - window.innerWidth, panel: (() => { const p = document.querySelector('#sheet .sheet-panel'); return p ? p.scrollWidth - p.clientWidth : 0; })(),
    small: [...document.querySelectorAll('#fwRoot button:not(.linkbtn)')].filter(x => x.getBoundingClientRect().height < 44).length }));
  check('11 it fits 390 pixels, the day buttons at least 44 high', sl.over <= 0 && sl.panel <= 0 && sl.small === 0, JSON.stringify(sl));
  await shot(sp, 'watch-1-cars.png');
  // a three-photo report named by its id: the reports of one day share a time, so which comes first is chance (an accident carries four)
  const amId = db._dump('fleet_logs').find(r => r.kind === 'morning').report;
  const picsBtn = () => sp.locator('#fwRoot [data-pics="' + amId + '"]');
  await picsBtn().click();
  await sp.waitForFunction(() => document.querySelectorAll('#fwRoot .fwpics img').length === 3, null, { timeout: 9000 }).catch(() => {});
  const pics = await sp.evaluate(() => [...document.querySelectorAll('#fwRoot .fwpics img')].map(i => i.naturalWidth));
  check('11 the three photos of a report open, one request each', pics.length === 3 && pics.every(w => w > 0) && reqs.slice(s0).filter(r => r.fn === 'api_callFleetPhoto').length === 3, JSON.stringify(pics));
  await shot(sp, 'watch-2-photos.png');
  await sp.click('#fwRoot [data-shut]');
  check('11 and close again', (await sp.locator('#fwRoot .fwpics img').count()) === 0);
  await picsBtn().click();
  await sp.waitForTimeout(300);
  check('11 opened a second time, nothing is fetched again', reqs.slice(s0).filter(r => r.fn === 'api_callFleetPhoto').length === 3);
  check('11 the next-day button is off on today', await sp.locator('#fwNext').isDisabled());
  await sp.click('#fwPrev');
  await sp.waitForFunction(() => /Jana \/ Yesterday/.test(document.getElementById('fwRoot').innerText) && /Nothing sent/.test(document.getElementById('fwRoot').innerText), null, { timeout: 9000 }).catch(() => {});
  const y = await fw();
  check('11 a day back: yesterday, with nothing sent', /Jana \/ Yesterday/.test(y) && /Nothing sent/.test(y) && !/45,210/.test(y), y.slice(0, 300));
  await sp.click('#fwNext');
  await sp.waitForFunction(() => /45,210/.test(document.getElementById('fwRoot').innerText), null, { timeout: 9000 }).catch(() => {});
  check('11 and forward again: today', /Leo \/ Today/.test(await fw()) && /45,210/.test(await fw()));
  await sp.setViewportSize({ width: 360, height: 760 });
  await sp.waitForTimeout(300);
  sl = await sp.evaluate(() => ({ over: document.documentElement.scrollWidth - window.innerWidth, panel: (() => { const p = document.querySelector('#sheet .sheet-panel'); return p ? p.scrollWidth - p.clientWidth : 0; })() }));
  check('11 it fits 360 pixels', sl.over <= 0 && sl.panel <= 0, JSON.stringify(sl));
  await sp.setViewportSize({ width: 1180, height: 820 });
  await sp.waitForTimeout(500);
  const wide = await sp.evaluate(() => { const side = document.querySelector('#fdShell .fdside').getBoundingClientRect(), main = document.querySelector('#fdShell .fdmain').getBoundingClientRect();
    return { side: [Math.round(side.left), Math.round(side.width)], main: Math.round(main.left), button: getComputedStyle(document.getElementById('fdMenu')).display, over: document.documentElement.scrollWidth - window.innerWidth }; });
  check('13 on a wide screen the menu stands beside the page and needs no button', wide.side[0] === 0 && wide.side[1] >= 200 && wide.main >= wide.side[1] && wide.button === 'none' && wide.over <= 0, JSON.stringify(wide));
  await shot(sp, 'watch-3-wide.png');
  await sp.setViewportSize({ width: 360, height: 760 });
  await sp.waitForTimeout(300);
  await sp.evaluate(() => history.back());
  await sp.waitForTimeout(400);
  check('11 the back button closes it', !(await sheetShown(sp)));
  await sp.evaluate(() => doLogout());
  await sp.waitForTimeout(400);
  check('11 signing out takes the button away', await sp.evaluate(() => document.getElementById('carBtn').classList.contains('hide')));
  check('11 no page error', errs.length === 0, errs.join(' | '));
  await sc.close();
}

/* ONE PART AT A TIME (Part 290): the menu, the page it opens on and what is shown follow the ticks */
{
  const { page: pp, ctx: pc } = await open('part holder', srvP);
  const fw = () => pp.evaluate(() => { const r = document.getElementById('fwRoot'); return r ? r.innerText : ''; });
  await pp.click('#carBtn');
  await pp.waitForFunction(() => { const r = document.getElementById('fwRoot'); return !!r && /ripoti|report|Fuel/i.test(r.innerText); }, null, { timeout: 9000 }).catch(() => {});
  check('14 a person ticked for fuel and faults lands on the fuel', (await pp.evaluate(() => document.getElementById('fdTitle').textContent)) === 'Mafuta / Fuel');
  await pp.click('#fdMenu');
  await pp.waitForTimeout(400);
  const items = await pp.evaluate(() => [...document.querySelectorAll('#fdNav [data-go]')].map(b => b.getAttribute('data-go')));
  check('14 and the menu holds those two alone', JSON.stringify(items) === JSON.stringify(['watch:fuel', 'watch:fault']), JSON.stringify(items));
  await shot(pp, 'watch-4-two-parts-menu.png');
  await pp.click('#fdNav [data-go="watch:fault"]');
  await pp.waitForTimeout(400);
  const t = await fw();
  check('14 the faults show, and nothing of the other kinds reaches the phone', /Breki \/ Brakes/.test(t) && !/Nyuma kushoto|150,000|45,210|08:30/.test(t), t.slice(0, 500));
  await shot(pp, 'watch-5-two-parts.png');
  await pc.close();
  const { page: cp, ctx: cc } = await open('list holder', srvC);
  await cp.click('#carBtn');
  await cp.waitForFunction(() => { const r = document.getElementById('fwRoot'); return !!r && /T123ABC/.test(r.innerText); }, null, { timeout: 9000 }).catch(() => {});
  const list = await cp.evaluate(() => document.getElementById('fwRoot').innerText);
  check('14 somebody ticked for the list alone sees the car and its driver, and no report or odometer', /KONGOWE · T123ABC/.test(list) && /DEREVA MFANO/.test(list) && !/Hakuna kilichotumwa|Yaliyotuma|Last km|45,/.test(list), list.slice(0, 500));
  await cp.click('#fdMenu');
  await cp.waitForTimeout(400);
  const one = await cp.evaluate(() => [...document.querySelectorAll('#fdNav [data-go]')].map(b => b.getAttribute('data-go')));
  check('14 and their menu holds that one page', JSON.stringify(one) === JSON.stringify(['watch:']), JSON.stringify(one));
  await shot(cp, 'watch-6-list-only.png');
  await cc.close();
  check('14 no page error', errs.length === 0, errs.join(' | '));
}

await browser.close(); srvD.close(); srvN.close(); srvS.close(); srvL.close(); srvP.close(); srvC.close(); console.warn = warn;
for (const f of fail) console.log('FAIL  ' + f);
console.log(ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
