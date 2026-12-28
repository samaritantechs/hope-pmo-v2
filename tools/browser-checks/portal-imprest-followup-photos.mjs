/* THE PICTURES OF A FOLLOW-UP IMPREST, end to end: the REAL public/app.html and its modules in a real browser, with a real
   (fake-device) camera, talking to the REAL portalApi over the repository's own fake database (handbook Part 243).

     "Photos capturing in customer cards shouldn't be there unless the card has been opened from / during imprest filling"
       -- the owner, 19 Dec 2026

   What it walks:
     A. the traveller, on their own APPROVED follow-up imprest: the request, its follow-up list, "Open card" on a customer,
        the portal's own customer card with the imprest's picture box and its two camera buttons; a picture of the customer
        and one of the guarantor are TAKEN with the live camera, stored under the imprest, listed and opened; Cancel and the
        back button close the camera and leave the card; "Back to the imprest" shows the list with its counts;
     B. a reviewer (the report's drawer): the same card, the pictures listed and opened, and NO camera button;
     C. a customer card opened any other way has no picture box and no camera;
     D. the retirement form says, before it is sent, that the pictures close with it; once retired the traveller's own card
        has no camera button either, and the pictures are still there;
     E. a book where db/RUN-ME-117 is not run: the list and the card say that pictures are not switched on, name the file,
        and offer no camera;
     F. a card for a customer the finder does not return (a team the person's code does not hold) still opens, from what the
        list holds, and still takes a picture.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       CHROME=/opt/pw-browsers/chromium node tools/browser-checks/portal-imprest-followup-photos.mjs

   APP_FILE / MOD_DIR / API_ROOT point it at another copy of the page, its modules and the server code (how it is run
   against the code as it was). SHOTS=<folder> saves the pictures of the screens, to be LOOKED at. Exit code 0 = all passed. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const APP_FILE = process.env.APP_FILE || path.join(ROOT, 'public/app.html');
const MOD_DIR = process.env.MOD_DIR || path.join(ROOT, 'public/mod');
const API_ROOT = process.env.API_ROOT || ROOT;
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { portalApi } = await import(path.join(API_ROOT, 'api/_lib/portal-core.js'));
const APP = fs.readFileSync(APP_FILE, 'utf8');

const TODAY = '2026-12-10';   // a Thursday
const NOW = Date.parse(TODAY + 'T12:00:00Z');
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const WD = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const wdOf = d => WD[new Date(d + 'T12:00:00Z').getUTCDay()];
const DISB = addDays(TODAY, -70);
const REFS = { C1: '1300456781', C2: '1300456791', C3: '1300456801' };
function row(ref, name, team, days, type) {
  return { ref, full_name: name, contact: '0712000001', guarantor_name: 'GUARANTOR OF ' + name, guarantor_contact: '0713000001',
    team, arrears: 10000, balance: 10000, ds: '3-12', dc: 1, days_elapsed: days,
    status: 'Partial Defaulter', disb_date: DISB, expire_date: addDays(DISB, 91), chronic_date: addDays(DISB, 105),
    other_inst: 5000, snapshot_type: type, weekday: wdOf(TODAY), snapshot_date: TODAY,
    upload_batch: type[0] + TODAY + '#1', created_at: TODAY + (type === 'initial' ? 'T03:30:00Z' : 'T09:00:00Z') };
}
const tables = () => {
  const deck = [];
  for (const [ref, name, days] of [[REFS.C1, 'ASHA ONE', 1], [REFS.C2, 'BARAKA TWO', 3], [REFS.C3, 'CHAUSIKU THREE', 5]]) {
    deck.push(row(ref, name, 'TEAM A', days, 'initial'), row(ref, name, 'TEAM A', days, 'current'));
  }
  return {
    access_codes: [{ code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] }],
    roles: [], settings: [], audit_log: [], call_users: [], push_subscriptions: [],
    teams: [{ team: 'TEAM A', zone: 'ZONE X', gmo: 'LEADER ONE', manager: 'LEADER TWO', bike: 'BIKE ONE' }],
    imprest_roles: [{ role: 'FIELD OFFICER', accommodation_per_day: 20000, updated_by: 'A', updated_at: TODAY + 'T00:00:00Z' }],
    imprest_requests: [], imprest_retirements: [], imprest_photos: [], imprest_followup_refs: [], followup_photos: [],
    defaulter_snapshots: deck, repayment_snapshots: [], followup_status: [], followup_comments: [], complaints: [], call_logs: [],
  };
};
const STAFF = { code: 'S1', name: 'JOHN OFFICER', role: 'FIELD OFFICER', teams: null, tabs: ['impreq'] };
const NARROW = { code: 'S3', name: 'NEEMA OFFICER', role: 'FIELD OFFICER', teams: ['TEAM Z'], tabs: ['impreq'] };   // a code that does not hold TEAM A
const GM = { code: 'GM1', name: 'THE GM', role: 'GM', teams: null, tabs: ['impappr'] };
const REP = { code: 'AC1', name: 'THE ACCOUNTANT', role: 'FINANCE', teams: null, tabs: ['imprep'] };
const CHECKER = { code: 'CK1', name: 'THE CHECKER', role: 'HOPE ADMIN', teams: null, tabs: ['impchk'] };   // holds the Imprest check pane and nothing else

let db = null;
let ACTOR = STAFF;
const SHOTS = process.env.SHOTS || '';
const calls = [];          // [fn, args] of everything the page asked, in order
const fetched = [];        // every /mod/ file the page fetched
/** A follow-up imprest of TEAM A's three customers, approved: its trip is open. */
async function book(opts, who) {
  db = fakeDb(tables(), opts || {});
  const u = who || STAFF;
  const r = await portalApi(db, u, 'imprestRequest', { fullName: u.name, email: 's@x.com', imprestRole: 'field officer', travelDate: TODAY,
    destination: 'MOROGORO', purpose: 'a follow-up trip', accomDays: 1, purposeKind: 'FOLLOWUP', scopeKind: 'TEAM', scopeValue: 'TEAM A' }, NOW);
  await portalApi(db, GM, 'imprestDecide', { id: r.id, approve: true, approvedAmount: 20000 }, NOW);
  return r.id;
}
/* Asked of the REAL server; anything else the page asks while it starts (the bell, the tips) is answered empty. */
const REAL = /^(imprest|findCustomer|comments|addComment|extra)/;

const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/' || u.pathname.startsWith('/app') || u.pathname === '/dashboard') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(APP); return; }
  if (u.pathname.startsWith('/mod/')) {
    fetched.push(path.basename(u.pathname));
    const f = path.join(MOD_DIR, path.basename(u.pathname));
    if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(fs.readFileSync(f)); return; }
  }
  if (u.pathname === '/api/me') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, build: null })); return; }
  if (u.pathname === '/api/call') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true })); return; }
  if (u.pathname === '/api/portal') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', async () => {
      const { fn, args } = JSON.parse(b || '{}');
      calls.push([fn, args || {}]);
      let out;
      try { out = REAL.test(fn) ? await portalApi(db, ACTOR, fn, args || {}, NOW) : { rows: [] }; }
      catch (e) { res.writeHead(e.status || 500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: String((e && e.message) || e) })); return; }
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, ...out, workspace: 'hopepmo' }));
    });
    return;
  }
  res.writeHead(404); res.end('');
});
await new Promise(r => srv.listen(0, r));
const base = 'http://127.0.0.1:' + srv.address().port;

/* A fake camera device and no permission question: getUserMedia answers a real moving picture, as a phone's camera does. */
const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + extra : ''));
const BENIGN = /favicon|status of 404|ERR_FAILED|brand|status of 400|status of 403|status of 500/;
const UI = { presentSeconds: 30, refreshSeconds: 600, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 };

async function open(opts) {
  const o = opts || {};
  const who = o.as || STAFF, tab = o.tab || 'impreq';
  ACTOR = who;
  const ctx = await browser.newContext({ viewport: o.viewport || { width: 390, height: 800 }, permissions: ['camera', 'geolocation'], geolocation: { latitude: -6.8235, longitude: 37.6612 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  await page.goto(base + '/');
  await page.evaluate(([m, code]) => { S.code = code; start(m); }, [{ name: who.name, role: who.role, teams: who.teams, teamCount: null, tabs: who.tabs, can: { dashboard: false, upload: false, admin: false }, ui: UI }, who.code]);
  await page.waitForTimeout(400);
  calls.length = 0; fetched.length = 0;
  await page.evaluate(t => go(t), tab);
  await page.waitForSelector('#view table tbody tr', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
  return page;
}
const shot = async (page, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: false }); } };
const has = (page, sel) => page.evaluate(s => !!document.querySelector(s), sel);
const text = (page, sel) => page.evaluate(s => { const el = document.querySelector(s); return el ? el.textContent : null; }, sel);
const names = () => calls.map(c => c[0]);
const drawerOpen = page => page.evaluate(() => { const b = document.querySelector('.drawer-bg'); return !!b && getComputedStyle(b).display !== 'none'; });
/** Wait until `fn` (run in the page) is true; false, never a throw, when it does not come. */
const until = async (page, fn, arg, ms) => { try { await page.waitForFunction(fn, arg, { timeout: ms || 8000 }); return true; } catch (e) { return false; } };
/** The camera overlay: is it up, and may its shutter be pressed. */
const cam = page => page.evaluate(() => { const v = document.querySelector('body > div > video'); if (!v) return { up: false };
  const btns = [...v.parentNode.querySelectorAll('button')]; return { up: true, live: !!v.srcObject && v.videoWidth > 0, shutter: btns[0] ? !btns[0].disabled : false, labels: btns.map(b => b.textContent) }; });
const camButton = (page, i) => page.evaluate(n => { const v = document.querySelector('body > div > video'); if (!v) return false; const b = v.parentNode.querySelectorAll('button')[n]; if (!b || b.disabled) return false; b.click(); return true; }, i);
/** Tap the request of the list whose row holds `word`, then open its follow-up list. */
async function toList(page, tag, word) {
  const tapped = await page.evaluate(w => { const tr = [...document.querySelectorAll('#view table tbody tr')].find(x => !w || x.textContent.includes(w)); if (!tr) return false; (tr.querySelector('td') || tr).click(); return true; }, word || '');
  await until(page, () => !!document.querySelector('#drawer .imp-fu-open'), null, 5000);
  const btn = await has(page, '#drawer .imp-fu-open');
  check(tag + ' the request is on the list, a tap opens it, and its drawer has the follow-up list button', tapped && btn, 'tapped ' + tapped + ', button ' + btn);
  if (!btn) return false;
  widthBefore = await page.evaluate(() => document.querySelector('#drawer').scrollWidth);
  await page.click('#drawer .imp-fu-open');
  return until(page, () => !!document.querySelector('#drawer .imp-fu-card') || /RUN-ME|Hakuna wateja/.test((document.querySelector('#drawer .imp-fu-list') || {}).textContent || ''), null, 6000);
}
const listRows = page => page.evaluate(() => [...document.querySelectorAll('#drawer .imp-fu-list .imp-fu-row')].map(tr => { const t = c => (tr.querySelector(c) || {}).textContent || '';
  return { name: t('.imp-fu-name'), sub: t('.imp-fu-sub'), n: t('.imp-fu-n'), card: !!tr.querySelector('.imp-fu-card') }; }));
/** How the open list sits in the card. The imprest's own drawer is a table of labels and values that is ALREADY wider than a phone before the list is
    opened (482 px on a 390 px screen: older than the pictures, said in handbook Part 243 and not changed here), so what is asked of the list is that it
    ADDS no width, leaves the card where it was, and has every name and every Open card button whole, inside the screen and a finger high. */
let widthBefore = 0;
const listFit = async page => { const f = await page.evaluate(() => { const d = document.querySelector('#drawer'); if (!d) return null; const dr = d.getBoundingClientRect();
  const btns = [...d.querySelectorAll('.imp-fu-card')].map(b => { const r = b.getBoundingClientRect(); return { left: Math.round(r.left - dr.left), right: Math.round(dr.right - r.right), h: Math.round(r.height), cut: b.scrollWidth > b.clientWidth + 1 }; });
  const names = [...d.querySelectorAll('.imp-fu-name')].map(n => { const r = n.getBoundingClientRect(); return r.right <= dr.right + 1 && r.left >= dr.left - 1; });
  return { now: d.scrollWidth, left: d.scrollLeft, w: Math.round(dr.width), btns, namesIn: names.every(Boolean) }; });
  if (f) { f.before = widthBefore; f.added = f.now - widthBefore; }
  return f; };
const listFits = f => !!f && f.added <= 0 && f.left === 0 && f.namesIn && f.btns.length === 3 && f.btns.every(b => b.left >= 0 && b.right >= 0 && b.h >= 40 && !b.cut);
/** Open the card of the list's row that holds `ref`. */
async function toCard(page, ref) {
  const clicked = await page.evaluate(r => { const tr = [...document.querySelectorAll('#drawer .imp-fu-list .imp-fu-row')].find(x => x.textContent.includes(r)); const b = tr && tr.querySelector('.imp-fu-card'); if (!b) return false; b.click(); return true; }, ref);
  if (!clicked) return false;
  return until(page, () => !!document.querySelector('#ifBox') && document.querySelector('#ifBox').children.length > 0, null, 8000);
}
const boxState = page => page.evaluate(() => { const box = document.querySelector('#ifBox'); if (!box) return null;
  const q = s => box.querySelector(s); const r = el => { const b = el.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height), cut: el.scrollWidth > el.clientWidth + 1 }; };
  return { html: box.innerHTML.length, heading: (q('b') || {}).textContent || '', c: q('#ifBtnC') ? r(q('#ifBtnC')) : null, g: q('#ifBtnG') ? r(q('#ifBtnG')) : null,
    why: (q('#ifWhy') || {}).textContent || '', note: (q('.note') || {}).textContent || '', status: (q('#ifStatus') || {}).textContent || '',
    items: [...box.querySelectorAll('#ifList .hist')].map(x => x.textContent), listText: (q('#ifList') || {}).textContent || '', back: !!q('#ifBack'),
    wide: box.scrollWidth > box.clientWidth + 1 }; });

// ============ A. the traveller, on their own approved follow-up imprest
try {
  const id = await book();
  const page = await open();
  if (await toList(page, 'A1')) {
    const rows = await listRows(page);
    check('A2 the list names the imprest\'s three customers (name; REF, team and leader under it), each with a picture count of none and an Open card button', rows.length === 3 && rows.every(r => r.card && /Customer 0 . Guarantor 0/.test(r.n) && !/Mteja/.test(r.n)) && rows[0].name === 'ASHA ONE' && /^1300456781 . TEAM A . Leader: /.test(rows[0].sub), JSON.stringify(rows));
    const lf = await listFit(page);
    check('A2 on a phone (390 px) the list fits the screen: it adds no width to the card, every name is inside it, every Open card button is whole, inside it and a finger high', listFits(lf), JSON.stringify(lf));
    check('A2 and says, above it, how many have a picture and that the card is where the traveller takes them', /Pictures: 0 of 3 customers have one/.test(await text(page, '#drawer .imp-fu-sum') || '') && /to take their pictures/.test(await text(page, '#drawer .imp-fu-sum') || '') && !/wana picha/.test(await text(page, '#drawer .imp-fu-sum') || ''), await text(page, '#drawer .imp-fu-sum'));
    await shot(page, 'a-list');
    calls.length = 0; fetched.length = 0;
    const opened = await toCard(page, REFS.C1);
    await page.waitForTimeout(500);
    const b0 = await boxState(page);
    check('A3 Open card opens the PORTAL\'S OWN customer card for that customer (its history and its follow-up form are there)', opened && await has(page, '#hist') && /ASHA ONE/.test(await text(page, '#drawer') || ''), 'opened ' + opened);
    check('A3 the card carries the imprest\'s picture box, with its heading in the page\'s language', !!b0 && /Imprest follow-up pictures/.test(b0.heading), JSON.stringify(b0 && b0.heading));
    check('A3 and its two camera buttons: the customer\'s and the guarantor\'s, each a finger high and not cut (a phone, 390 px)', !!b0 && !!b0.c && !!b0.g && b0.c.h >= 44 && b0.g.h >= 44 && !b0.c.cut && !b0.g.cut && !b0.wide, JSON.stringify(b0 && { c: b0.c, g: b0.g, wide: b0.wide }));
    check('A3 the box says there is no picture yet', !!b0 && /No pictures yet/.test(b0.listText) && !/Hakuna/.test(b0.listText), b0 && b0.listText);
    check('A3 opening the card asked the server for the customer ONCE and for this imprest\'s pictures of them ONCE', names().filter(n => n === 'findCustomer').length === 1 && names().filter(n => n === 'imprestFollowupPhotos').length === 1 && JSON.stringify(calls.find(c => c[0] === 'imprestFollowupPhotos')[1]) === JSON.stringify({ id, ref: REFS.C1 }), names().join(','));
    check('A3 and no camera code was fetched before a camera button is pressed', !fetched.includes('followupphoto.js'), fetched.join(','));
    await shot(page, 'a-card-box');

    // --- Cancel: the camera opens and closes, the card stays, nothing is sent
    calls.length = 0;
    await page.click('#ifBtnC');
    const up1 = await until(page, () => !!document.querySelector('body > div > video'), null, 8000);
    check('A4 a press of the camera button fetches the camera module (once) and opens the LIVE camera', up1 && fetched.filter(f => f === 'followupphoto.js').length === 1, 'overlay ' + up1 + ', fetched ' + fetched.join(','));
    await until(page, () => { const v = document.querySelector('body > div > video'); return !!v && v.videoWidth > 0; }, null, 8000);
    const c1 = await cam(page);
    check('A4 the camera shows a moving picture and offers Capture and Cancel', c1.up && c1.live && c1.shutter && /Capture/.test(c1.labels[0]) && /Cancel/.test(c1.labels[1]), JSON.stringify(c1));
    await shot(page, 'a-camera');
    await camButton(page, 1);
    await page.waitForTimeout(500);
    check('A4 Cancel closes the camera, leaves the customer card open, and sends nothing', !(await cam(page)).up && await drawerOpen(page) && await has(page, '#ifBtnC') && !names().includes('imprestFollowupPhotoAdd'), names().join(','));

    // --- the back button, with the camera open: the camera closes, the card stays
    await page.click('#ifBtnC');
    await until(page, () => { const v = document.querySelector('body > div > video'); return !!v && v.videoWidth > 0; }, null, 8000);
    await page.goBack();
    await page.waitForTimeout(500);
    check('A5 the phone\'s back button, with the camera open, closes the camera and NOT the card under it', !(await cam(page)).up && await drawerOpen(page) && await has(page, '#ifBtnC') && !names().includes('imprestFollowupPhotoAdd'));

    // --- a picture of the customer
    calls.length = 0;
    await page.click('#ifBtnC');
    await until(page, () => { const v = document.querySelector('body > div > video'); const b = v && v.parentNode.querySelector('button'); return !!v && v.videoWidth > 0 && !!b && !b.disabled; }, null, 8000);
    await camButton(page, 0);
    const saved = await until(page, () => /Saved/.test((document.querySelector('#ifStatus') || {}).textContent || ''), null, 10000);
    await until(page, () => document.querySelectorAll('#ifList .hist').length === 1, null, 5000);
    const b1 = await boxState(page);
    const sent = calls.filter(c => c[0] === 'imprestFollowupPhotoAdd');
    const stored = db._dump('followup_photos');
    check('A6 Capture takes the picture, closes the camera, and the card says Saved', saved && !(await cam(page)).up && await drawerOpen(page), b1 && b1.status);
    check('A6 ONE request carried it: this imprest, this customer, the customer\'s own picture, a JPEG', sent.length === 1 && sent[0][1].id === id && sent[0][1].ref === REFS.C1 && sent[0][1].party === 'C' && /^data:image\/jpeg;base64,/.test(sent[0][1].photo), JSON.stringify(sent.map(c => ({ ...c[1], photo: String(c[1].photo).slice(0, 30) }))));
    const one = stored[0] || {};
    check('A6 the server stored it once: under the imprest, the REF and the list\'s team, by NAME, between 1 KB and 350 KB', stored.length === 1 && one.imprest_id === id && one.ref === REFS.C1 && one.team === 'TEAM A' && one.party === 'C' && one.taken_by === 'JOHN OFFICER' && one.photo_bytes >= 1024 && one.photo_bytes <= 350 * 1024, JSON.stringify({ n: stored.length, imprest: one.imprest_id === id, ref: one.ref, team: one.team, party: one.party, by: one.taken_by, bytes: one.photo_bytes }));
    const dims = await page.evaluate(u => new Promise(res => { const im = new Image(); im.onload = () => res({ w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => res(null); im.src = u; }), one.photo || '');
    check('A6 what was stored is a real picture, no longer than 1280 px on its long side', !!dims && dims.w > 0 && Math.max(dims.w, dims.h) <= 1280, JSON.stringify(dims));
    check('A6 the box lists it: whose picture, who took it, when (East Africa time), how big', !!b1 && b1.items.length === 1 && /Customer . JOHN OFFICER . .*15:00.* . \d+ KB/.test(b1.items[0]), JSON.stringify(b1 && b1.items));

    // --- a picture of the guarantor
    await page.click('#ifBtnG');
    await until(page, () => { const v = document.querySelector('body > div > video'); const b = v && v.parentNode.querySelector('button'); return !!v && v.videoWidth > 0 && !!b && !b.disabled; }, null, 8000);
    await camButton(page, 0);
    await until(page, () => document.querySelectorAll('#ifList .hist').length === 2, null, 10000);
    const b2 = await boxState(page);
    check('A7 the guarantor\'s picture is a second row, never a replacement', db._dump('followup_photos').length === 2 && db._dump('followup_photos')[1].party === 'G' && !!b2 && b2.items.length === 2 && b2.items.some(t => /Guarantor/.test(t)) && b2.items.some(t => /Customer/.test(t)), JSON.stringify(b2 && b2.items));

    // --- open one
    await page.evaluate(() => document.querySelector('#ifList .hist button').click());
    const drawn = await until(page, () => { const im = document.querySelector('#ifView img'); return !!im && im.complete && im.naturalWidth > 0; }, null, 8000);
    const fit = await page.evaluate(() => { const im = document.querySelector('#ifView img'), d = document.querySelector('#drawer'); if (!im || !d) return null; return { img: Math.round(im.getBoundingClientRect().width), drawer: Math.round(d.getBoundingClientRect().width) }; });
    check('A8 View opens the picture on the card, drawn as a picture and no wider than the card', drawn && !!fit && fit.img > 100 && fit.img <= fit.drawer, JSON.stringify(fit));
    await page.evaluate(() => { const im = document.querySelector('#ifView img'); if (im) im.scrollIntoView({ block: 'center' }); });
    await shot(page, 'a-picture-open');
    await page.click('#ifViewClose');
    check('A8 and Close the picture takes it away again', !(await has(page, '#ifView img')));

    // --- back to the imprest: its list, with the counts
    await page.evaluate(() => document.querySelector('#ifBack').scrollIntoView({ block: 'center' }));
    await page.click('#ifBack');
    const back = await until(page, () => !!document.querySelector('#drawer .imp-fu-card'), null, 8000);
    const rows2 = await listRows(page);
    const first = rows2.find(r => r.sub.startsWith(REFS.C1));
    check('A9 Back to the imprest shows the imprest again with its follow-up list open, read afresh: that customer now has a picture of each', back && !!first && /Customer 1 . Guarantor 1/.test(first.n) && /Pictures: 1 of 3 customers have one/.test(await text(page, '#drawer .imp-fu-sum') || ''), JSON.stringify(first) + ' | ' + await text(page, '#drawer .imp-fu-sum'));
    await shot(page, 'a-list-after');

    // --- the retirement form says what happens to the pictures, before it is sent (a retirement is offered once the imprest is funded)
    await page.evaluate(() => closeDrawer());
    await portalApi(db, REP, 'imprestFund', { id, amount: 20000 }, NOW);
    await page.evaluate(() => go('impreq'));
    await page.waitForTimeout(900);
    await page.evaluate(() => { const tr = document.querySelector('#view table tbody tr'); (tr.querySelector('td') || tr).click(); });
    await until(page, () => !!document.querySelector('#imRetireBtn'), null, 5000);
    if (await has(page, '#imRetireBtn')) {
      await page.click('#imRetireBtn');
      await until(page, () => !!document.querySelector('#irSend'), null, 5000);
      const hint = await text(page, '#irFuHint');
      check('D1 the retirement form of a follow-up imprest says, before it is sent, that pictures are taken BEFORE it and close with it', /BEFORE the retirement/.test(hint || '') && !/KABLA/.test(hint || '') && /Once the retirement is sent, the pictures are closed\./.test(hint || ''), hint);
      await shot(page, 'd-retire-hint');
    } else check('D1 the approved request offers Retire', false, 'no #imRetireBtn');
    await page.evaluate(() => closeDrawer());
  }
  await page.context().close();

  // ============ B. a reviewer: the same card, the pictures, and no camera
  {
    const page2 = await open({ as: REP, tab: 'imprep', viewport: { width: 1100, height: 900 } });
    if (await toList(page2, 'B1', 'MOROGORO')) {
      check('B1 a reviewer\'s list says the card is where the pictures are SEEN', /to see their pictures/.test(await text(page2, '#drawer .imp-fu-sum') || '') && !/picha zake/.test(await text(page2, '#drawer .imp-fu-sum') || ''), await text(page2, '#drawer .imp-fu-sum'));
      calls.length = 0; fetched.length = 0;
      const opened = await toCard(page2, REFS.C1);
      await until(page2, () => document.querySelectorAll('#ifList .hist').length === 2, null, 6000);
      const b = await boxState(page2);
      check('B2 the reviewer\'s card of that customer lists the two pictures', opened && !!b && b.items.length === 2, JSON.stringify(b && b.items));
      check('B2 and has NO camera button: it says who takes pictures, and when', !!b && !b.c && !b.g && /the person whose imprest this is/.test(b.why) && /while the trip is open/.test(b.why) && !/aliyeomba/.test(b.why), JSON.stringify(b && { c: b.c, g: b.g, why: b.why }));
      await page2.evaluate(() => document.querySelector('#ifList .hist button').click());
      check('B2 a reviewer can open a picture', await until(page2, () => { const im = document.querySelector('#ifView img'); return !!im && im.complete && im.naturalWidth > 0; }, null, 8000));
      check('B2 and the camera module was never fetched for them', !fetched.includes('followupphoto.js'), fetched.join(','));
      await shot(page2, 'b-reviewer-card');
    }
    await page2.context().close();
  }

  // ============ C. a customer card opened any other way: no picture box, no camera
  {
    const page3 = await open();
    calls.length = 0; fetched.length = 0;
    await page3.evaluate(([ref]) => openFollowup({ team: 'TEAM A', ref, full_name: 'ASHA ONE' }), [REFS.C1]);
    await until(page3, () => !!document.querySelector('#hist'), null, 5000);
    await page3.waitForTimeout(600);
    const st = await page3.evaluate(() => { const b = document.querySelector('#ifBox'); return { there: !!b, empty: !!b && b.innerHTML === '', cam: !!document.querySelector('#ifBtnC, #ifBtnG, #fpBtnC, #fpBtnG'), words: /Picha ya mteja|Customer photo|Picha ya mdhamini/.test(document.querySelector('#drawer').textContent) }; });
    check('C1 the same customer\'s card opened WITHOUT an imprest has an empty picture box: no camera button, no word of one', st.there && st.empty && !st.cam && !st.words, JSON.stringify(st));
    check('C1 and asks the server for no imprest picture and fetches no camera', !names().some(n => /^imprestFollowup/.test(n)) && !fetched.includes('followupphoto.js'), names().join(',') + ' | ' + fetched.join(','));
    await page3.context().close();
  }

  // ============ D. retired: the pictures are closed, and still there
  {
    await portalApi(db, STAFF, 'imprestRetire', { id, accomActual: 20000, photos: ['data:image/jpeg;base64,' + '/9j/'.repeat(400)], officerFeedback: 'Visited the three.', customerFeedback: 'Two promised.' }, NOW);
    const page4 = await open();
    if (await toList(page4, 'D2')) {
      const opened = await toCard(page4, REFS.C1);
      await until(page4, () => document.querySelectorAll('#ifList .hist').length === 2, null, 6000);
      const b = await boxState(page4);
      check('D2 once the imprest is retired the traveller\'s own card has no camera button, and the two pictures are still listed', opened && !!b && !b.c && !b.g && b.items.length === 2 && /not yet retired/.test(b.why) && !/bado/.test(b.why), JSON.stringify(b && { c: b.c, g: b.g, items: b.items.length, why: b.why }));
      await shot(page4, 'd-retired-card');
    }
    let msg = '';
    try { await portalApi(db, STAFF, 'imprestFollowupPhotoAdd', { id, ref: REFS.C1, party: 'C', photo: 'data:image/jpeg;base64,' + '/9j/'.repeat(400) }, NOW); } catch (e) { msg = String((e && e.message) || e); }
    check('D2 and a picture sent anyway is refused by the server in words, with nothing stored', /already retired/.test(msg) && db._dump('followup_photos').length === 2, msg);
    await page4.context().close();
  }

  // ============ D3. the Imprest check pane: the checker opens the same list from the check drawer, and sees the pictures there
  {
    const page5 = await open({ as: CHECKER, tab: 'impchk' });
    if (await toList(page5, 'D3')) {
      const sum = await text(page5, '#drawer .imp-fu-sum');
      const rows = await listRows(page5);
      check('D3 the check drawer of the retired follow-up imprest opens its customer list: the counts are there and the card is where the pictures are SEEN',
        /to see their pictures/.test(sum || '') && rows.length === 3 && /Customer 1 . Guarantor 1/.test((rows.find(r => r.sub.includes(REFS.C1)) || {}).n || ''), (sum || '').slice(0, 90) + ' | ' + JSON.stringify(rows.map(r => r.n)));
      const opened = await toCard(page5, REFS.C1);
      await until(page5, () => document.querySelectorAll('#ifList .hist').length === 2, null, 6000);
      const b = await boxState(page5);
      check('D3 the checker\'s card lists the two pictures and has no camera button', opened && !!b && !b.c && !b.g && b.items.length === 2, JSON.stringify(b && { c: b.c, g: b.g, items: b.items.length }));
      check('D3 and the camera module was never fetched for the checker', !fetched.includes('followupphoto.js'), fetched.join(','));
      await page5.click('#ifBack');
      const back = await until(page5, () => !!document.querySelector('#drawer #ickOk') && !!document.querySelector('#drawer .imp-fu-card'), null, 6000);
      check('D3 Back to the imprest shows the CHECK drawer again (Mark as checked is there) with its list open', back, 'back ' + back);
      await shot(page5, 'd3-check-drawer');
    }
    await page5.context().close();
  }
} catch (e) { check('A-D ran to the end', false, String((e && e.stack) || e).slice(0, 400)); }

// ============ E. a book where db/RUN-ME-117 is not run
try {
  await book({ missingColumns: { followup_photos: ['imprest_id'] } });
  const page = await open();
  if (await toList(page, 'E1')) {
    const listText = await text(page, '#drawer .imp-fu-list');
    const rows = await listRows(page);
    check('E1 the list still names the customers, says that pictures are not switched on yet and names the file to run', rows.length === 3 && !/hazijawashwa/.test(listText) && /not switched on yet/.test(listText) && /db\/RUN-ME-117-imprest-followup-photos\.sql/.test(listText), (listText || '').slice(0, 200));
    check('E1 and claims no count of pictures', rows.every(r => !/(Mteja|Customer) \d/.test(r.n)), JSON.stringify(rows.map(r => r.n)));
    calls.length = 0;
    const opened = await toCard(page, REFS.C2);
    await page.waitForTimeout(500);
    const b = await boxState(page);
    check('E2 the card opens; its box says the same sentence and offers NO camera button', opened && !!b && !b.c && !b.g && /db\/RUN-ME-117-imprest-followup-photos\.sql/.test(b.note), JSON.stringify(b && { c: b.c, g: b.g, note: b.note.slice(0, 120) }));
    check('E2 and asks the server for no picture list of a table that is not there', !names().includes('imprestFollowupPhotos'), names().join(','));
    await shot(page, 'e-not-switched-on');
  }
  await page.context().close();
} catch (e) { check('E ran to the end', false, String((e && e.stack) || e).slice(0, 400)); }

// ============ F. a customer the finder does not return (the person's code does not hold the customer's team)
try {
  const id = await book({}, NARROW);
  const page = await open({ as: NARROW });
  if (await toList(page, 'F1')) {
    calls.length = 0;
    const opened = await toCard(page, REFS.C3);
    await page.waitForTimeout(500);
    const b = await boxState(page);
    const title = await text(page, '#drawer');
    check('F1 a card still opens for a customer of a team the person\'s code does not hold: from what the imprest\'s list holds (name, team, REF)', opened && /CHAUSIKU THREE/.test(title || '') && names().includes('findCustomer'), names().join(','));
    check('F1 and it carries the camera buttons: the pictures are the imprest\'s', !!b && !!b.c && !!b.g, JSON.stringify(b && { c: !!b.c, g: !!b.g }));
    await page.click('#ifBtnC');
    await until(page, () => { const v = document.querySelector('body > div > video'); const bt = v && v.parentNode.querySelector('button'); return !!v && v.videoWidth > 0 && !!bt && !bt.disabled; }, null, 8000);
    await camButton(page, 0);
    await until(page, () => document.querySelectorAll('#ifList .hist').length === 1, null, 10000);
    const one = db._dump('followup_photos')[0] || {};
    check('F2 a picture taken there is stored under the imprest and the LIST\'s team', db._dump('followup_photos').length === 1 && one.imprest_id === id && one.team === 'TEAM A' && one.taken_by === 'NEEMA OFFICER', JSON.stringify({ n: db._dump('followup_photos').length, team: one.team, by: one.taken_by }));
  }
  await page.context().close();
} catch (e) { check('F ran to the end', false, String((e && e.stack) || e).slice(0, 400)); }

// ============ G. the list and the picture box at the narrowest phones, and at a desk
try {
  await book();
  for (const [wpx, hpx] of [[320, 640], [360, 740], [1280, 900]]) {
    const page = await open({ viewport: { width: wpx, height: hpx } });
    if (await toList(page, 'G' + wpx)) {
      const fit = await listFit(page);
      check('G' + wpx + ' the list fits the screen at ' + wpx + ' px: it adds no width to the card, and every name and every Open card button is inside it', listFits(fit), JSON.stringify(fit));
      await shot(page, 'g-list-' + wpx);
      const opened = await toCard(page, REFS.C2);
      await page.waitForTimeout(400);
      const b = await boxState(page);
      const d = await page.evaluate(() => { const el = document.querySelector('#drawer'); return { sideways: el.scrollWidth > el.clientWidth + 1 }; });
      check('G' + wpx + ' the customer card with its picture box fits at ' + wpx + ' px: no sideways scroll, both camera buttons whole and a finger high', opened && !!b && !!b.c && !!b.g && b.c.h >= 44 && b.g.h >= 44 && !b.c.cut && !b.g.cut && !b.wide && !d.sideways, JSON.stringify(b && { c: b.c, g: b.g, wide: b.wide, sideways: d.sideways }));
      await shot(page, 'g-card-' + wpx);
    }
    await page.context().close();
  }
} catch (e) { check('G ran to the end', false, String((e && e.stack) || e).slice(0, 400)); }

await browser.close(); srv.close();
for (const o of ok) console.log('  ok    ' + o);
for (const f of fail) console.log('  FAIL  ' + f);
for (const e of errs) console.log('  PAGE ERROR  ' + e);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed, ' + errs.length + ' page error(s)');
process.exit(fail.length || errs.length ? 1 : 0);
