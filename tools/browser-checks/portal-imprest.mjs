/* Drives the REAL public/app.html in a real browser, against a stub /api/portal, to prove the
   imprest request form's Submit button is wired and sends what was typed -- and that every
   state in which it is closed SAYS WHY on the screen.

     "GMO is saying he can't submit imprest request that the button ain't working"

   The button is wired by wireForms() in the core after every draw, while the form itself is
   drawn by the imprest module (public/mod/imprest.js); a break anywhere between the two leaves
   a button that looks fine and does nothing. That cannot be seen by reading either file.

   THE CLOSED STATES, as the form has them since handbook Part 21 ("The button says why it is
   closed before the tap ... no role, nights on a role with no rate, no costs on the request"):
   a blank form is closed and says so quietly (no costs yet); an empty rate table no longer
   closes the form (a trip without nights goes through, nights wait for the approver's rate).
   Until 27 Dec 2026 three points here still held the rules from before that (a blank form
   open; no rates = closed), and failed on the page as it has been since.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-imprest.mjs

   CHROME overrides the browser path; APP_FILE runs it on another copy of the page. Exit code 0 = everything passed. */
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const APP = fs.readFileSync(process.env.APP_FILE || path.join(ROOT, 'public/app.html'), 'utf8');   // APP_FILE: another copy of the page (to see a point fail on a copy with the guarded line broken)

const calls = [];                 // every portal fn the page asked for, in order
const requests = [];              // every imprestRequest body the page sent
let mine = { ok: true, rows: [], roles: [{ role: 'GMO', rate: 30000 }, { role: 'MANAGER', rate: 40000 }], unretired: [], unretiredNote: '' };

function answer(fn, args) {
  calls.push(fn);
  if (fn === 'imprestMine') return mine;
  if (fn === 'imprestRequest') { requests.push(args); return { ok: true, id: 'imp-1', total: 50000, accomRate: 30000, emailed: true, emailNote: '', pushed: 1, pushNote: '' }; }
  if (fn === 'notifications') return { ok: true, unseen: 0, seenAt: '', items: [] };
  if (fn === 'settings') return { ok: true, rows: [] };
  if (fn === 'dashboardFull') return { ok: true, kpis: {}, teams: [], weekdays: [], pipeline: {}, totals: {}, recovery: {}, legal: {} };
  if (fn === 'officerBoards') return { ok: true, boards: [] };
  return { ok: true, rows: [] };
}
const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/' || u.pathname.startsWith('/app') || u.pathname === '/dashboard') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(APP); return; }
  if (u.pathname.startsWith('/mod/')) {                       // the screens that load at tab open
    const f = path.join(ROOT, 'public', u.pathname);
    if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(fs.readFileSync(f)); return; }
  }
  if (u.pathname === '/api/me') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, build: null })); return; }
  if (u.pathname === '/api/call') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true })); return; }
  if (u.pathname === '/api/portal') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', () => { const { fn, args } = JSON.parse(b || '{}'); res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(answer(fn, args || {}))); });
    return;
  }
  res.writeHead(404); res.end('');
});
await new Promise(r => srv.listen(0, r));
const base = 'http://127.0.0.1:' + srv.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const page = await browser.newPage({ viewport: { width: 390, height: 800 } });   // a GMO's phone
const errs = [];
page.on('pageerror', e => errs.push(String(e)));
const BENIGN = /favicon|status of 404|ERR_FAILED|brand/;
page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
const ok = [], fail = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + extra : ''));
const text = sel => page.evaluate(s => (document.querySelector(s) || {}).textContent || '', sel);
const btn = () => page.evaluate(() => { const b = document.getElementById('imqSend'); return b ? { there: true, disabled: b.disabled, label: b.textContent.trim(), wired: typeof b.onclick === 'function' } : { there: false }; });
/* A tab opened AGAIN is drawn from the page's kept answer at once and then from the server's fresh one (render() and load_() in public/app.html):
   the form is waited for, and then the fresh answer, or what this check types next is drawn over by it. */
const openForm = async () => {
  await page.evaluate(() => go('impreq'));
  await page.waitForSelector('#imqSend', { timeout: 8000 });
  await page.waitForFunction(() => { const b = document.getElementById('busy'); return !b || !b.classList.contains('on'); }, null, { timeout: 8000 });
  await page.waitForTimeout(300);
};

await page.goto(base + '/');
// Signed in as a GMO holding the request pane -- driven the way start() does it, as portal-nav.mjs does.
await page.evaluate(() => { S.code = 'GMO1'; start({ name: 'GMO TEST', role: 'GMO', teams: ['KONGOWE'], teamCount: 1,
  tabs: ['dashboard', 'advreq', 'impreq'], ui: { presentSeconds: 30, refreshSeconds: 20, hintIntervalSeconds: 600, hintLifetimeSeconds: 12 } }); });
/* THE ONE REPAINT NOBODY ASKS FOR. The page asks for its hints 2.5 s after a sign-in and, when they land, draws the list on screen again
   (tipsStart() in public/app.html; portal-repaint-wiring.mjs holds what that repaint must wire). A form being typed in at that moment is drawn
   again with its boxes as they first were. This check is about the form, so it lets that one repaint pass before it types anything: on
   27 Dec 2026 its fifth step happened to type across it, and two points failed on boxes that had been emptied under them. */
await page.waitForFunction(() => !!S.tips, null, { timeout: 12000 });
await page.waitForTimeout(300);

// --- 1. the form opens, the button is there and WIRED; a blank form is closed and says why, quietly
await openForm();
let b = await btn();
const whyIs = () => page.evaluate(() => { const w = document.getElementById('imqWhy'); return w ? { text: w.textContent.trim(), shown: w.style.display !== 'none', bad: w.classList.contains('bad') } : null; });
check('the request form opens for a GMO with the impreq tab', b.there);
check('the Submit button has a click handler and its own words', b.wired && /Submit request/.test(b.label) && !/Tuma ombi/.test(b.label), JSON.stringify(b));
let w = await whyIs();
check('a blank form is closed and says why, quietly (no costs on the request yet)', b.disabled === true && !!w && w.shown && /halina gharama|no costs on it yet/.test(w.text) && w.bad === false, JSON.stringify([b, w]));

// --- 2. filled and pressed: the request reaches the server with what was typed
await page.selectOption('#imqRole', 'GMO');
await page.fill('#imqEmail', 'gmo@example.com');
await page.fill('#imqTrips', '2'); await page.fill('#imqTrip', '10000');
await page.fill('#imqDays', '1');
await page.fill('#imqDest', 'Mtwara');
await page.fill('#imqPurpose', 'Ukaguzi wa timu');
await page.waitForTimeout(150);
b = await btn(); w = await whyIs();
check('with costs typed the button opens and the reason is gone', b.disabled === false && !!w && w.shown === false && w.text === '', JSON.stringify([b, w]));
check('the preview totals as typed: 2 x 10,000 + 1 night at 30,000 = 50,000', (await text('#imqTotal')).replace(/[^\d]/g, '') === '50000', await text('#imqTotal'));
await page.click('#imqSend');
await page.waitForFunction(() => /Ombi limetumwa/.test((document.getElementById('imqOut') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
check('pressing Submit sends ONE imprestRequest', requests.length === 1, JSON.stringify(requests.length));
check('with the fields as typed', requests[0] && requests[0].imprestRole === 'GMO' && requests[0].fareTrips === '2' && requests[0].farePerTrip === '10000'
  && requests[0].accomDays === '1' && requests[0].purpose === 'Ukaguzi wa timu' && requests[0].email === 'gmo@example.com', JSON.stringify(requests[0]));
check('and the screen says it was sent, emailed and buzzed', /Request sent/.test(await text('#imqOut')) && /GM was emailed/.test(await text('#imqOut')) && /1 phone\(s\) buzzed/.test(await text('#imqOut')) && !/Ombi|ameambiwa/.test(await text('#imqOut')), await text('#imqOut'));

// --- 3. a figure that is not a whole number closes the button -- and the screen must say why
await openForm();
await page.selectOption('#imqRole', 'GMO');
await page.fill('#imqTrip', '10000');      // a fare, so that the request has costs once the figure is right
await page.fill('#imqTrips', '1.5');
await page.waitForTimeout(150);
b = await btn();
check('a decimal closes the button and blanks the total', b.disabled === true && (await text('#imqTotal')).trim() === '—', JSON.stringify(b) + ' total=' + await text('#imqTotal'));
const why1 = await text('#imqWhy');
check('and the screen says WHY it is closed (whole numbers only)', /namba nzima|whole numbers/i.test(why1), why1 || '(no reason shown)');
await page.fill('#imqTrips', '2');
await page.waitForTimeout(150);
b = await btn();
check('fixing the figure reopens it and clears the reason', b.disabled === false && (await text('#imqWhy')).trim() === '', JSON.stringify(b) + ' why=' + await text('#imqWhy'));

// --- 4. an approved imprest not yet retired closes the button, in the server's own words
mine = { ...mine, unretired: ['old-1'], unretiredNote: 'Una imprest 1 iliyoidhinishwa bila retirement (2026-10-10 Lindi · TZS 80,000). Retire hiyo kwanza, kisha omba.' };
await openForm();
b = await btn();
check('an unretired imprest closes the button and relabels it', b.disabled === true && /Retire the previous imprest first/.test(b.label) && !/awali/.test(b.label), JSON.stringify(b));
check('with the reason on the screen, in the server\'s words', /bila retirement/.test(await text('#view')) && /Lindi/.test(await text('#view')));
mine = { ...mine, unretired: [], unretiredNote: '' };

// --- 5. no rate table yet: the form is NOT closed by it. A trip without nights can be asked for; nights wait for the approver's rate, and say so
mine = { ...mine, roles: [] };
await openForm();
const view5 = await text('#view');
check('no rates: the form says a trip without nights can be requested now and that nights wait for the approver',
  /No nightly rates yet/.test(view5) && /nights wait for the approver/.test(view5), view5.replace(/\s+/g, ' ').slice(0, 200));
await page.fill('#imqTrips', '2'); await page.fill('#imqTrip', '10000');
await page.waitForTimeout(150);
b = await btn(); w = await whyIs();
check('no rates: fares alone open the button (the requester\'s own role is on the box)', b.disabled === false && !!w && w.shown === false
  && (await page.evaluate(() => (document.getElementById('imqRole') || {}).value)) === 'GMO', JSON.stringify([b, w]));
await page.fill('#imqDays', '1');
await page.waitForTimeout(150);
b = await btn(); w = await whyIs();
check('no rates: a night closes it, and the reason names the rate the approver has to set', b.disabled === true && !!w && w.shown && w.bad
  && /hauna kiwango cha malazi|has no nightly rate yet/.test(w.text) && /GMO/.test(w.text), JSON.stringify([b, w]));
await page.fill('#imqDays', '0');
await page.waitForTimeout(150);
b = await btn();
check('no rates: taking the night off opens it again', b.disabled === false, JSON.stringify(b));

check('no script errors', errs.length === 0, errs.join(' | '));
await browser.close(); srv.close();
for (const o of ok) console.log('ok   ' + o);
for (const f of fail) console.log('FAIL ' + f);
console.log(ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
