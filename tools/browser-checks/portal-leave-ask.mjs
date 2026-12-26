/* Drives the REAL public/app.html in a real browser, against a stub /api/portal, to prove the
   Leave & Holiday ask screen's own fields (lvReason/lvStart/lvEnd/lvSubmit) are wired the moment
   the form is on the page, and stay wired.

     "clicking name on omba likizo - Imeshindikana / Could not load.
      Cannot set properties of null (setting 'onchange')" -- the owner

   VIEWS.leavereq's own promise sets HEAD and used to wire those fields in the same breath --
   before drawView_() ever paints HEAD into the page (the exact bug HOPE Loan's own HEAD buttons
   had on first write; see the note beside wireLnCs_ in app.html, and portal-imprest.mjs's own
   doc-comment for the same class of bug on impreq's Submit button). That cannot be seen by
   reading either file: it needs the page painted and the form's fields looked at.

   WHO GETS THE FORM, AND WHEN (handbook Part 332; "never to find (pick your name) such in request",
   the owner, 26 Dec 2026). Nobody picks their own name any more, so the form is on the page in
   two ways, and both are driven here:
     1. A PERSON THE SERVER RECOGNISES (here a field officer) has the form at the FIRST paint, with
        no list of names and their own details on top: the fields must be wired at that paint;
     2. AN ADMIN still picks a staff member: the form is drawn after a change event, which is the
        path the owner's report came from, and the fields must be wired then, and again on a re-pick.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-leave-ask.mjs

   CHROME overrides the browser path. Exit code 0 = everything passed. Made-up people only. */
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const APP = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');
const LEAVE_JS = fs.readFileSync(path.join(ROOT, 'public/mod/leave.js'), 'utf8');

const calls = [];                 // every portal fn the page asked for, in order
const requests = [];              // every leaveRequest body the page sent
const STAFF = { id: 'DFO/010/2026', name: 'DEMO OFFICER ONE', role: 'FIELD OFFICER', zone: 'LAKE ZONE' };
const ROUTE = { kind: 'role', label: 'GMO \u00b7 DEMO GMO ONE' };
let mode = 'mine';                // who is signed in for this part of the run: 'mine' = a person the server recognises; 'admin' = the sign-in that still picks a staff member

/* The server's answer, in the shape the real one has since Part 332: `mine` (the person is proved: their own record, no list), or `pick` (the kind of sign-in that
   still chooses a name; the list of names is sent to it alone). */
function page_(staffId) {
  const mine = mode === 'mine';
  const chosen = mine || staffId === STAFF.id ? STAFF : null;
  return { ok: true, on: true, staff: mine ? [] : [STAFF], count: 1, chosen,
    reasons: ['LIKIZO', 'UGONJWA', 'Other'], zones: ['LAKE ZONE'], role: mine ? 'FIELD OFFICER' : null,
    route: chosen ? ROUTE : null,
    balance: chosen ? { annualDays: 26, taken: 0, pending: 0, remaining: 26 } : null,
    mine, mineBy: mine ? 'device' : null, mineWhy: null, mineNote: null, pick: mine ? null : 'admin',
    myHistory: mine ? [] : null, canHistory: !mine, history: [] };
}
function answer(fn, args) {
  calls.push(fn);
  if (fn === 'leaveRequestPage') return page_(args.staffId);
  if (fn === 'leaveRequest') { requests.push(args); return { ok: true, days: 3, route: ROUTE }; }
  if (fn === 'notifications') return { ok: true, unseen: 0, seenAt: '', items: [] };
  if (fn === 'settings') return { ok: true, rows: [] };
  if (fn === 'dashboardFull') return { ok: true, kpis: {}, teams: [], weekdays: [], pipeline: {}, totals: {}, recovery: {}, legal: {} };
  if (fn === 'officerBoards') return { ok: true, boards: [] };
  return { ok: true, rows: [] };
}
const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/' || u.pathname.startsWith('/app') || u.pathname === '/dashboard') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(APP); return; }
  if (u.pathname === '/mod/leave.js') { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(LEAVE_JS); return; }
  if (u.pathname.startsWith('/mod/')) {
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
const errs = [];
const BENIGN = /favicon|status of 404|ERR_FAILED|brand/;
const ok = [], fail = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + extra : ''));
const UI = { presentSeconds: 30, refreshSeconds: 20, hintIntervalSeconds: 600, hintLifetimeSeconds: 12 };
/** A browser page signed in the way start() does it, as portal-nav.mjs does. */
async function signedIn(who) {
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });   // a phone
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  await page.goto(base + '/');
  await page.evaluate(({ w, ui }) => { S.code = w.code; start({ name: w.name, role: w.role, teams: w.teams, teamCount: w.teams.length, tabs: w.tabs, ui }); }, { w: who, ui: UI });
  await page.waitForTimeout(500);
  return page;
}
const textOf = (page, sel) => page.evaluate(s => (document.querySelector(s) || {}).textContent || '', sel);
const wired = (page, sel) => page.evaluate(s => { const el = document.querySelector(s); return !!el && typeof (el.onclick || el.onchange || el.oninput) === 'function'; }, sel);
const allWired = async page => (await Promise.all(['#lvReason', '#lvStart', '#lvEnd', '#lvSubmit'].map(s => wired(page, s)))).every(Boolean);

/* ---------- 1. A PERSON THE SERVER RECOGNISES: the form is there at the first paint, with no list of names, and its fields are wired at that paint */
mode = 'mine';
const page = await signedIn({ code: 'FO1', name: 'FO TEST', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['dashboard', 'leavereq'] });
await page.evaluate(() => go('leavereq'));
await page.waitForSelector('#lvSubmit', { timeout: 8000 });
await page.waitForTimeout(300);
check('the ask screen opens for a field officer with the leavereq tab', (await textOf(page, '#view')).length > 0);
check('NO LIST OF NAMES is drawn for a person the server recognises, and nobody is told to pick their name', (await page.$('#view select[data-arg]')) === null && !/chagua jina lako|pick your name/i.test(await textOf(page, '#view')));
check('their own details are on top of the form', /DEMO OFFICER ONE/.test(await textOf(page, '#lvProfile')) && (await textOf(page, '#lvProfile')).includes(STAFF.id), await textOf(page, '#lvProfile'));
check('no script error at the first paint', errs.length === 0, errs.join(' | '));
check('the form is there at once, with Start/End/Reason/Submit all in the real DOM', await page.$('#lvStart') && await page.$('#lvEnd') && await page.$('#lvReason') && await page.$('#lvSubmit'));

// every field is actually wired at that first paint (not looking fine and doing nothing)
check('#lvReason.onchange is wired', await wired(page, '#lvReason'));
check('#lvStart.oninput is wired', await wired(page, '#lvStart'));
check('#lvEnd.oninput is wired', await wired(page, '#lvEnd'));
check('#lvSubmit.onclick is wired', await wired(page, '#lvSubmit'));

// the Other-reason field toggles, and the day count recalculates -- proof the wiring runs, not just exists
await page.selectOption('#lvReason', 'Other');
await page.waitForTimeout(100);
check('"Other" reveals the other-reason box', await page.evaluate(() => document.getElementById('lvOtherFld').style.display !== 'none'));
await page.selectOption('#lvReason', 'LIKIZO');
await page.waitForTimeout(100);
check('picking a named reason hides it again', await page.evaluate(() => document.getElementById('lvOtherFld').style.display === 'none'));
await page.fill('#lvStart', '2026-11-16'); await page.fill('#lvEnd', '2026-11-18');
await page.waitForTimeout(100);
check('the day count recalculates as the dates change', /3 siku|3 day/.test(await textOf(page, '#lvDaysNote')), await textOf(page, '#lvDaysNote'));

// pressing Submit actually sends ONE leaveRequest, with what was filled in
await page.fill('#lvCover', 'DEMO COVER');
await page.click('#lvSubmit');
await page.waitForFunction(() => /Ombi limetumwa/.test((document.getElementById('toast') || {}).textContent || ''), null, { timeout: 4000 }).catch(() => {});
await page.waitForTimeout(300);
check('pressing Submit sends ONE leaveRequest', requests.length === 1, JSON.stringify(requests.length));
check('with the fields as typed, and the handset id riding along for the server to decide by', requests[0] && requests[0].staffId === STAFF.id && requests[0].startDate === '2026-11-16'
  && requests[0].endDate === '2026-11-18' && requests[0].reason === 'LIKIZO' && requests[0].coverName === 'DEMO COVER' && 'dev' in requests[0], JSON.stringify(requests[0]));
// the screen is asked for again after a request: the form is drawn anew, and is wired anew
await page.waitForSelector('#lvSubmit', { timeout: 8000 });
await page.waitForTimeout(300);
check('after a request the form is drawn again and its fields are wired again', await allWired(page));
await page.close();

/* ---------- 2. AN ADMIN STILL PICKS A STAFF MEMBER: the form is drawn after a change event (the owner's report), and is wired then */
mode = 'admin';
const adm = await signedIn({ code: 'AD1', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: ['dashboard', 'settings', 'leavereq'] });
await adm.evaluate(() => go('leavereq'));
await adm.waitForSelector('select[data-arg="staffId"]', { timeout: 8000 });
await adm.waitForTimeout(300);
check('an admin is given the list, of staff members and not "your name"', /Mfanyakazi \/ Staff member/.test(await textOf(adm, '#view')) && !/jina lako|your name/i.test(await textOf(adm, '#view')));
check('no form fields before a staff member is picked', (await adm.$('#lvStart')) === null && (await adm.$('#lvSubmit')) === null);

// CLICKING THE NAME -- the exact action the owner's report names
await adm.selectOption('select[data-arg="staffId"]', STAFF.id);
await adm.waitForSelector('#lvSubmit', { timeout: 8000 });
await adm.waitForTimeout(300);
check('no script error when a name is picked for the first time', errs.length === 0, errs.join(' | '));
check('the form appears, with Start/End/Reason/Submit all in the real DOM', await adm.$('#lvStart') && await adm.$('#lvEnd') && await adm.$('#lvReason') && await adm.$('#lvSubmit'));
check('and every field of it is wired', await allWired(adm));

// re-picking the same name wires once more, harmlessly
await adm.selectOption('select[data-arg="staffId"]', '');
await adm.waitForTimeout(200);
await adm.selectOption('select[data-arg="staffId"]', STAFF.id);
await adm.waitForSelector('#lvSubmit', { timeout: 8000 });
await adm.waitForTimeout(300);
check('no script error re-picking the name a second time', errs.length === 0, errs.join(' | '));
check('and the fields are wired again', await allWired(adm));

check('no script errors over the whole run', errs.length === 0, errs.join(' | '));
await browser.close(); srv.close();
for (const o of ok) console.log('ok   ' + o);
for (const f of fail) console.log('FAIL ' + f);
console.log(ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
