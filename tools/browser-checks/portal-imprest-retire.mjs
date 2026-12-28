/* THE IMPREST RETIREMENT, end to end: the REAL public/app.html and public/mod/imprest.js in a real browser, talking to the
   REAL portalApi over the repository's own fake database (not a stub that answers what the page hopes to hear).

     "Imprest retirement is telling people to fill actual expense and there is nowhere to do so, they can't submit even
      after I checked them. (This is urgent - people have been stuck throughout the week)" -- the owner, 19 Dec 2026

   Why this one exists (handbook Part 241): since db/RUN-ME-112 was run (14 Dec) the server has refused a retirement that
   carries no officer feedback and no customer feedback (Part 230), and the retirement form was never given the two boxes.
   Every test of Part 230 called the server directly WITH the two fields; the only browser check of the imprest screens
   (portal-imprest.mjs) answers the page from a stub, which cannot refuse anything. So nothing walked a retirement from the
   form to the server, and for five days nobody could retire an imprest -- and an unretired imprest closes the next request.

   What it walks, as the traveller, on a book where the check migration IS run:
     1. the request tab lists the funded request; a tap opens it; the Retire button is there;
     2. the retirement form HAS the two feedback boxes, each marked required;
     3. Send with the boxes empty is refused ON THE PAGE, in the server's own sentence, and nothing is sent;
     4. with both filled and one receipt photo the retirement is FILED: the server stored both texts verbatim, the request
        is retired, and the request tab is open for a new request again;
     5. what was typed is sent as typed (trimmed by the server only), and markup in it is stored as text.
   And on a book where the check migration is NOT run (the server tells the page so):
     6. the form shows no feedback box and a retirement goes through as it always did.
   And the cycle closes (8): with the retirement filed, a NEW request goes through the real request form.
   And for a page OLDER than the fix (it sends neither field):
     7. the server's refusal says to reload, in both languages, instead of asking for a box the old page does not have.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       CHROME=/opt/pw-browsers/chromium node tools/browser-checks/portal-imprest-retire.mjs

   APP_FILE / MOD_DIR point it at another copy of the page and its modules (how it is run against the code as it was).
   Exit code 0 = everything passed. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const APP_FILE = process.env.APP_FILE || path.join(ROOT, 'public/app.html');
const MOD_DIR = process.env.MOD_DIR || path.join(ROOT, 'public/mod');
const API_ROOT = process.env.API_ROOT || ROOT;          // the server code under test (another checkout = the code as it was)
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { portalApi } = await import(path.join(API_ROOT, 'api/_lib/portal-core.js'));
const APP = fs.readFileSync(APP_FILE, 'utf8');

const NOW = Date.parse('2026-07-24T09:00:00Z');
const TODAY = '2026-07-24';
const GM = { code: 'GM1', name: 'THE GM', role: 'GM', teams: null, tabs: ['impappr'] };
const REP = { code: 'AC1', name: 'THE ACCOUNTANT', role: 'FINANCE', teams: null, tabs: ['imprep'] };
const STAFF = { code: 'S1', name: 'JOHN OFFICER', role: 'FIELD OFFICER', teams: null, tabs: ['impreq'] };
const CHECKER = { code: 'CHK1', name: 'THE CHECKER', role: 'OPERATIONS', teams: null, tabs: ['impchk'] };
const tables = () => ({
  access_codes: [{ code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] },
    { code: 'GM1', name: 'THE GM', role: 'GM', teams: null, tabs: ['impappr'] }],
  roles: [], settings: [], audit_log: [], call_users: [], push_subscriptions: [],
  imprest_roles: [{ role: 'FIELD OFFICER', accommodation_per_day: 20000, updated_by: 'A', updated_at: TODAY + 'T00:00:00Z' }],
  imprest_requests: [], imprest_retirements: [], imprest_photos: [],
});
const NOT_MIGRATED = { missingColumns: { imprest_retirements: ['officer_feedback', 'customer_feedback'], imprest_requests: ['checked_at', 'checked_by', 'check_flagged', 'check_comment'] } };

let db = null;
let ACTOR = STAFF;                    // who the page under test is signed in as (the server answers as them)
const SHOTS = process.env.SHOTS || '';  // a folder: the form's pictures are saved there, to be LOOKED at
const calls = [];                      // [fn, args] for everything the page asked, in order
async function book(opts) {
  db = fakeDb(tables(), opts || {});
  const r = await portalApi(db, STAFF, 'imprestRequest', { fullName: STAFF.name, email: 's@x.com', imprestRole: 'field officer',
    travelDate: TODAY, destination: 'MOROGORO', purpose: 'trip', accomDays: 1 }, NOW);
  await portalApi(db, GM, 'imprestDecide', { id: r.id, approve: true, approvedAmount: 20000 }, NOW);
  await portalApi(db, REP, 'imprestFund', { id: r.id, amount: 20000 }, NOW);
  return r.id;
}

const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/' || u.pathname.startsWith('/app') || u.pathname === '/dashboard') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(APP); return; }
  if (u.pathname.startsWith('/mod/')) {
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
      try { out = /^imprest/.test(fn) ? await portalApi(db, ACTOR, fn, args || {}, NOW) : { rows: [] }; }
      catch (e) { res.writeHead(e.status || 500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: String((e && e.message) || e) })); return; }
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, ...out, workspace: 'hopepmo' }));
    });
    return;
  }
  res.writeHead(404); res.end('');
});
await new Promise(r => srv.listen(0, r));
const base = 'http://127.0.0.1:' + srv.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + extra : ''));
const BENIGN = /favicon|status of 404|ERR_FAILED|brand|status of 400|status of 500/;
const UI = { presentSeconds: 30, refreshSeconds: 600, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 };
const ME = { name: STAFF.name, role: STAFF.role, teams: null, teamCount: null, tabs: ['impreq'], can: { dashboard: false, upload: false, admin: false }, ui: UI };

/** A PNG of noise (3 bytes a pixel): a real picture the page has to shrink, as a phone's camera gives it. */
function noisePng(w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; crypto.randomFillSync(raw.subarray(y * (w * 3 + 1) + 1, (y + 1) * (w * 3 + 1))); }
  const crcT = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 1 })), chunk('IEND', Buffer.alloc(0))]);
}

const dialogs = [];
async function open(opts) {
  const o = opts || {};
  const who = o.as || STAFF, tab = o.tab || 'impreq';
  ACTOR = who;
  const page = await browser.newPage({ viewport: o.viewport || { width: 390, height: 800 } });
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => { dialogs.push(d.message()); d.accept(); });
  await page.goto(base + '/');
  await page.evaluate(([m, code]) => { S.code = code; start(m); }, [{ ...ME, name: who.name, role: who.role, tabs: who.tabs }, who.code]);
  await page.waitForTimeout(400);
  calls.length = 0;
  await page.evaluate(t => go(t), tab);
  await page.waitForSelector('#view table tbody tr', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
  return page;
}
const shot = async (page, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: false }); } };
const has = (page, sel) => page.evaluate(s => !!document.querySelector(s), sel);
const toastText = page => page.evaluate(() => { const t = document.querySelector('#toast'); return t && t.style.display !== 'none' ? t.textContent : ''; });
const waitToast = async (page, re, ms) => { const end = Date.now() + (ms || 15000); let t = ''; while (Date.now() < end) { t = await toastText(page); if (re.test(t)) return t; await page.waitForTimeout(120); } return t; };
const names = () => calls.map(c => c[0]);
/** Type into a box only if the page has it: on a page without the box this is a failed point further down, never a crash. */
const fillIf = async (page, sel, v) => { if (!(await has(page, sel))) return false; await page.fill(sel, v); return true; };
/** Tap the one request of the list, then the Retire button of its drawer: the road a traveller takes. */
async function toRetireForm(page, tag) {
  const tapped = await page.evaluate(() => { const tr = document.querySelector('#view table tbody tr'); if (!tr) return false; (tr.querySelector('td') || tr).click(); return true; });
  await page.waitForTimeout(350);
  const btn = await has(page, '#imRetireBtn');
  check(tag + ' the request is on the list, a tap opens it and the Retire button is there', tapped && btn, 'tapped ' + tapped + ', button ' + btn);
  if (!btn) return false;
  await page.click('#imRetireBtn');
  await page.waitForSelector('#irSend', { timeout: 5000 }).catch(() => {});
  return has(page, '#irSend');
}
const OFB = 'Safari ilienda vizuri; barabara zilipitika. <b>bold</b>';
const CFB = 'Mteja aliridhika na ziara -- "asante" & karibu tena.';

// ============ A. the check migration IS run: the two boxes are required
{
  const id = await book();
  const page = await open();
  const mine0 = await portalApi(db, STAFF, 'imprestMine', {}, NOW);
  check('A0 the server says the feedback is required on this book (so the page knows before anyone types)', mine0.feedbackRequired === true, JSON.stringify({ feedbackRequired: mine0.feedbackRequired }));
  check('A0 and while this imprest is unretired a new request is closed (the reason a stuck retirement stops everything)', mine0.unretired.length === 1 && await page.evaluate(() => { const b = document.querySelector('#imqSend'); return !!(b && b.disabled); }));
  if (await toRetireForm(page, 'A1')) {
    const boxes = await page.evaluate(() => ['#irOfb', '#irCfb'].map(s => { const el = document.querySelector(s); if (!el) return null;
      const lab = el.closest('.fld') && el.closest('.fld').querySelector('label'); const r = el.getBoundingClientRect();
      return { tag: el.tagName, label: lab ? lab.textContent : '', w: Math.round(r.width), h: Math.round(r.height), max: el.getAttribute('maxlength') }; }));
    check('A2 the form has a box for the traveller\'s own assessment of the trip, marked required, in the page\'s language', !!boxes[0] && boxes[0].tag === 'TEXTAREA' && !/Tathmini yako/.test(boxes[0].label) && /Your own assessment/.test(boxes[0].label) && /\*/.test(boxes[0].label), JSON.stringify(boxes[0]));
    check('A2 and a box for the feedback of the customer or the place visited, marked required, in the page\'s language', !!boxes[1] && boxes[1].tag === 'TEXTAREA' && !/Maoni ya mteja/.test(boxes[1].label) && /customer or (the )?place/i.test(boxes[1].label) && /\*/.test(boxes[1].label), JSON.stringify(boxes[1]));
    check('A2 each box is big enough for a thumb and a sentence (a phone, 390 px wide), and takes what the server keeps (1,000 characters)', boxes.every(b => b && b.w >= 280 && b.h >= 44 && b.max === '1000'), JSON.stringify(boxes));
    const order = await page.evaluate(() => { const ids = ['irNotes', 'irOfb', 'irCfb', 'irP1', 'irSend']; const top = i => { const el = document.getElementById(i); return el ? el.getBoundingClientRect().top + window.scrollY + (document.getElementById('drawer') ? document.getElementById('drawer').scrollTop : 0) : null; };
      return ids.map(top); });
    check('A2 they stand after the notes and before the receipt photos and the Send button (the order a person fills the form in)', order.every(v => v != null) && order[0] < order[1] && order[1] < order[2] && order[2] < order[3] && order[3] < order[4], JSON.stringify(order));

    // a receipt photo, as a phone gives it
    await page.setInputFiles('#irP1', { name: 'risiti.png', mimeType: 'image/png', buffer: noisePng(900, 700) });
    await page.waitForFunction(() => { const v = document.querySelector('#irV1'); return v && /KB/.test(v.textContent); }, null, { timeout: 25000 }).catch(() => {});

    // 3. both boxes empty: refused on the page, nothing sent
    calls.length = 0; dialogs.length = 0;
    await page.click('#irSend');
    const t3 = await waitToast(page, /tathmini|assessment/i, 4000);
    check('A3 Send with the boxes empty is refused on the page with the server\'s own sentence for the first box', /Write your own assessment of this trip\./.test(t3) && !/Andika tathmini/.test(t3), t3);
    check('A3 nothing was sent, and no question about the photos was asked first', !names().includes('imprestRetire') && dialogs.length === 0, names().join(',') + ' | dialogs ' + dialogs.length);
    check('A3 the empty box is marked and takes the cursor', await page.evaluate(() => { const el = document.querySelector('#irOfb'); return !!el && document.activeElement === el && /bad|var\(--bad\)/.test(el.style.borderColor || ''); }));
    await page.evaluate(() => { const el = document.querySelector('#irWhy'); if (el) el.scrollIntoView({ block: 'center' }); });
    await shot(page, 'retire-form-refused');
    await page.waitForTimeout(3600);                          // a toast is gone after 3.2 s
    const lasting = await page.evaluate(() => { const w = document.querySelector('#irWhy'), t = document.querySelector('#toast'); const r = w ? w.getBoundingClientRect() : null;
      return { toastGone: !t || t.style.display === 'none', note: w ? w.textContent : null, shown: !!w && getComputedStyle(w).display !== 'none' && r.height > 10 }; });
    check('A3 the reason STAYS on the form under the Send button after the toast has gone (a person can read it)', lasting.toastGone && lasting.shown && /Write your own assessment of this trip\./.test(lasting.note || ''), JSON.stringify(lasting));
    // the first filled, the second empty
    await page.evaluate(() => { const el = document.querySelector('#irOfb'); if (el) el.scrollIntoView({ block: 'start' }); });
    await shot(page, 'retire-form-boxes');
    const f1 = await fillIf(page, '#irOfb', OFB);
    check('A3 typing into the marked box clears its mark', f1 && await page.evaluate(() => !(document.querySelector('#irOfb').style.borderColor || '')));
    calls.length = 0;
    await page.click('#irSend');
    const t3b = await waitToast(page, /maoni ya mteja|customer/i, 4000);
    check('A3 with the first box filled, the second is asked for in the server\'s own sentence, and still nothing is sent', /Write feedback from the customer or place you visited\./.test(t3b) && !/Andika maoni/.test(t3b) && !names().includes('imprestRetire'), t3b);
    check('A3 a box of blanks only is an empty box', await fillIf(page, '#irCfb', '   \n  ') && await (async () => { calls.length = 0; await page.click('#irSend'); await page.waitForTimeout(250); return !names().includes('imprestRetire'); })());

    // 4. both filled: filed
    const f2 = await fillIf(page, '#irCfb', CFB);
    check('A4 both boxes could be typed into', f1 && f2, 'officer box ' + f1 + ', customer box ' + f2);
    calls.length = 0; dialogs.length = 0;
    await page.click('#irSend');
    const t4 = await waitToast(page, /Retirement submitted/, 20000);
    const sent = calls.find(c => c[0] === 'imprestRetire');
    const ret = db._dump('imprest_retirements').find(x => x.request_id === id);
    const reqRow = db._dump('imprest_requests').find(x => x.id === id);
    check('A4 with both filled and one receipt photo the retirement is FILED (the toast says so)', /Retirement submitted/.test(t4) && !/imewasilishwa/.test(t4), t4 || '(no toast) last: ' + await toastText(page));
    check('A4 the page asked once whether one photo of three is enough, then sent ONE request carrying both texts', dialogs.length === 1 && /1 of 3/.test(dialogs[0]) && !/kati ya/.test(dialogs[0]) && calls.filter(c => c[0] === 'imprestRetire').length === 1 && !!sent && sent[1].officerFeedback === OFB && sent[1].customerFeedback === CFB, JSON.stringify({ dialogs, sent: sent && { o: sent[1].officerFeedback, c: sent[1].customerFeedback } }));
    check('A4 the server stored both texts exactly as typed (markup as text), with the photo', !!ret && ret.officer_feedback === OFB && ret.customer_feedback === CFB && ret.photo_count === 1 && db._dump('imprest_photos').filter(p => p.request_id === id).length === 1, JSON.stringify(ret && { o: ret.officer_feedback, c: ret.customer_feedback, n: ret.photo_count }));
    check('A4 the request is retired: its actual total and balance are on it', !!reqRow && reqRow.retire_total === 20000 && reqRow.retire_balance === 0 && !!reqRow.retired_at, JSON.stringify(reqRow && { t: reqRow.retire_total, b: reqRow.retire_balance }));
    await page.waitForTimeout(700);
    const after = await portalApi(db, STAFF, 'imprestMine', {}, NOW);
    check('A4 and the request tab is OPEN for a new request again: nothing is owed, the button is not closed', after.unretired.length === 0 && await page.evaluate(() => { const b = document.querySelector('#imqSend'); return !!b && !b.hasAttribute('data-blocked'); }), JSON.stringify({ unretired: after.unretired }));

    // ============ E. the cycle closes: a NEW request goes through the real form once the retirement is filed
    const before = db._dump('imprest_requests').length;
    await page.waitForSelector('#imqSend', { timeout: 6000 }).catch(() => {});
    const typed = await fillIf(page, '#imqEmail', 's@x.com') && await fillIf(page, '#imqDate', TODAY) && await fillIf(page, '#imqDest', 'DODOMA')
      && await fillIf(page, '#imqDays', '1') && await fillIf(page, '#imqPurpose', 'the next trip');
    await page.evaluate(() => { const el = document.querySelector('#imqDays'); if (el && el.oninput) el.oninput(); });
    const open2 = await page.evaluate(() => { const b = document.querySelector('#imqSend'); return !!b && !b.disabled; });
    check('E8 with the retirement filed the request form takes a new trip and its Submit button is open', typed && open2, 'typed ' + typed + ', open ' + open2 + ' | ' + await page.evaluate(() => (document.querySelector('#imqWhy') || {}).textContent || ''));
    calls.length = 0;
    if (open2) await page.click('#imqSend');
    const t8 = await waitToast(page, /Request sent/, 15000);
    const rowsNow = db._dump('imprest_requests');
    check('E8 and the new request is filed (pending), so the traveller is no longer stuck', /Request sent/.test(t8) && !/Ombi/.test(t8) && rowsNow.length === before + 1 && rowsNow.some(r => r.status === 'pending' && r.destination === 'DODOMA'), t8 || '(no toast) rows ' + rowsNow.length);
  }
  await page.close();
}

// ============ D. where the two texts are READ: the Imprest check tab, and the report's own drawer -- as text, never as markup
{
  const page = await open({ as: CHECKER, tab: 'impchk', viewport: { width: 1100, height: 900 } });
  const tapped = await page.evaluate(() => { const tr = document.querySelector('#view table tbody tr'); if (!tr) return false; (tr.querySelector('td') || tr).click(); return true; });
  await page.waitForTimeout(500);
  const seen = await page.evaluate(() => { const d = document.querySelector('#drawer'); return { text: d ? d.textContent : '', bold: d ? [...d.querySelectorAll('b')].some(b => b.textContent === 'bold') : false }; });
  check('D5 the Imprest check tab lists the retirement that was just filed, and its drawer shows both texts', tapped && seen.text.includes(OFB) && seen.text.includes(CFB), tapped ? seen.text.slice(0, 160) : 'no row on the check tab');
  check('D5 what was typed is drawn as TEXT there (the <b> typed into the box is not a bold word)', tapped && !seen.bold);
  await page.close();
  const page2 = await open({ as: REP, tab: 'imprep', viewport: { width: 1100, height: 900 } });
  // the report lists the new pending request of section E too: tap the RETIRED one (the trip to MOROGORO)
  const tapped2 = await page2.evaluate(() => { const tr = [...document.querySelectorAll('#view table tbody tr')].find(x => /MOROGORO/.test(x.textContent)); if (!tr) return false; (tr.querySelector('td') || tr).click(); return true; });
  await page2.waitForTimeout(500);
  const seen2 = await page2.evaluate(() => { const d = document.querySelector('#drawer'); return { text: d ? d.textContent : '', bold: d ? [...d.querySelectorAll('b')].some(b => b.textContent === 'bold') : false }; });
  check('D5 the report\'s own drawer of that request shows both texts too, as text', tapped2 && seen2.text.includes(OFB) && seen2.text.includes(CFB) && !seen2.bold, tapped2 ? seen2.text.slice(-260) : 'no row on the report');
  await shot(page2, 'report-drawer-feedback');
  await page2.close();
}

// ============ B. the check migration is NOT run: no box, and the retirement goes through as it always did
{
  const id = await book(NOT_MIGRATED);
  const page = await open();
  const mine0 = await portalApi(db, STAFF, 'imprestMine', {}, NOW);
  check('B6 on a book without db/RUN-ME-112 the server says the feedback is NOT required', mine0.feedbackRequired === false, JSON.stringify({ feedbackRequired: mine0.feedbackRequired }));
  if (await toRetireForm(page, 'B6')) {
    check('B6 the form shows no feedback box (there is nowhere to keep one)', !(await has(page, '#irOfb')) && !(await has(page, '#irCfb')));
    await page.setInputFiles('#irP1', { name: 'risiti.png', mimeType: 'image/png', buffer: noisePng(600, 500) });
    await page.waitForFunction(() => { const v = document.querySelector('#irV1'); return v && /KB/.test(v.textContent); }, null, { timeout: 25000 }).catch(() => {});
    calls.length = 0;
    await page.click('#irSend');
    const t6 = await waitToast(page, /Retirement submitted/, 20000);
    const reqRow = db._dump('imprest_requests').find(x => x.id === id);
    check('B6 and the retirement is filed exactly as before the feedback existed', /Retirement submitted/.test(t6) && !!reqRow && reqRow.retire_total === 20000, t6 || '(no toast) last: ' + await toastText(page));
  }
  await page.close();
}

// ============ C. a page older than the fix (it sends neither field): the refusal says to reload
{
  const id = await book();
  await portalApi(db, STAFF, 'imprestMine', {}, NOW);          // the list read every page makes before a retirement
  let msg = '';
  try { await portalApi(db, STAFF, 'imprestRetire', { id, accomActual: 20000, photos: ['data:image/jpeg;base64,' + '/9j/'.repeat(400)] }, NOW); }
  catch (e) { msg = String((e && e.message) || e); }
  check('C7 a request with NEITHER field (an old page) is refused with words that say to reload, in both languages', /reload|fungua upya|funga/i.test(msg) && /Swahili|\//.test(msg) && /visanduku|boxes/i.test(msg), msg);
  check('C7 and nothing was filed by it', db._dump('imprest_retirements').length === 0 && db._dump('imprest_requests').find(x => x.id === id).retire_total == null);
}

await browser.close(); srv.close();
for (const o of ok) console.log('  ok    ' + o);
for (const f of fail) console.log('  FAIL  ' + f);
for (const e of errs) console.log('  PAGE ERROR  ' + e);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed, ' + errs.length + ' page error(s)');
process.exit(fail.length || errs.length ? 1 : 0);
