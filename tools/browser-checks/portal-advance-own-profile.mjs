/* THE ADVANCE REQUEST SCREEN KNOWS WHO IS ASKING, IN A REAL BROWSER: the REAL public/app.html and public/mod/advance.js against the REAL server (server.js with every real handler
   of api/) over the repository's own fake database (handbook Part 255).

     "Advance page must show user data on top when requesting since they are in their own profile already and even rows of their own past advances" -- the owner, 19 Dec 2026.

   What it proves, with made-up people:

     1. A PERSONAL CODE LINKED TO AN HR RECORD: no name picker at all; the person's name, staff ID, role, zone, bank and the account as its LAST FOUR DIGITS are drawn on top, ABOVE the
        amount and the button; the whole account number is nowhere on the page, in its markup or in what the server answered; the table under the form is the person's OWN past requests
        (not a colleague's, no names column); and a request filed from the form is stored for that person;
     2. NO REAL ACCOUNT ON FILE ("ON PROCESS") IS SAID IN RED before the request, and no asterisks are drawn;
     3. A CODE THAT IS NOT LINKED GETS NO LIST OF NAMES: the screen says how to be recognised and has a box for the Staff ID (the owner, 26 Dec 2026, handbook Part 332:
        until then such a code kept the picker; tools/browser-checks/portal-request-who-asks.mjs follows the box through its save); an admin still picks, a staff member;
     4. A NAME THAT CARRIES MARKUP IS DRAWN AS TEXT; the block fits a phone's width; no page error.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-advance-own-profile.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures; APP_FILE and MOD_DIR run it on another copy of the page and its modules (how the check is seen red on the page as it
   was: give that copy the server's BUILD string, or the page reloads itself). Exit code 0 = everything passed. Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));

const DAR = 'DAR EAST';
const G1 = 'DGM/001/2026', M1 = 'DMN/003/2026', M2 = 'DMN/004/2026', H1 = 'DHX/009/2026';
const ACCT_G1 = '0152004455', ACCT_M2 = '0152001122', ACCT_H1 = '0152008899';
const HOSTILE = 'DEMO <i>HOSTILE</i> NAME';
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [{ team: 'KONGOWE', zone: DAR, gmo: 'DEMO GMO ONE', team_code: 'TC-KONG-01' }],
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'GMO', tabs: ['advreq', 'advappr'] }, { role: 'MANAGER', tabs: ['advreq'], approver_role: 'GMO' }],
  access_codes: [
    { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
    { code: 'GD1', name: 'DEMO GMO ONE', role: 'GMO', teams: ['KONGOWE'], tabs: [], supervisor: null, staff_id: G1 },
    { code: 'MM1', name: 'DEMO MANAGER ONE', role: 'MANAGER', teams: ['KONGOWE'], tabs: [], supervisor: null, staff_id: M1 },
    { code: 'MU1', name: 'DEMO MANAGER TWO', role: 'MANAGER', teams: ['KONGOWE'], tabs: [], supervisor: null },
    { code: 'HX1', name: 'DEMO MANAGER HOSTILE', role: 'MANAGER', teams: ['KONGOWE'], tabs: [], supervisor: null, staff_id: H1 },
  ],
  staff_registry: [
    { id: G1, name: 'DEMO GMO ONE', role: 'GMO', zone: DAR, status: 'Active', bank: 'CRDB', account: ACCT_G1 },
    { id: M1, name: 'DEMO MANAGER ONE', role: 'Manager - KONGOWE', zone: DAR, status: 'Active', bank: '', account: 'ON PROCESS' },
    { id: M2, name: 'DEMO MANAGER TWO', role: 'Manager - KONGOWE', zone: DAR, status: 'Active', bank: 'CRDB', account: ACCT_M2 },
    { id: H1, name: HOSTILE, role: 'Manager - KONGOWE', zone: DAR, status: 'Active', bank: '<b>NMB</b>', account: ACCT_H1 },
  ],
  advance_requests: [
    { id: 'g-old', submitted_at: '2026-11-10T08:00:00Z', staff_id: G1, staff_name: 'DEMO GMO ONE', zone: DAR, app_date: '2026-11-10', amount: 100000, approval: 'Approved', decided_by: 'THE ADMIN', decided_at: '2026-11-11T08:00:00Z', req_role: 'GMO' },
    { id: 'g-no', submitted_at: '2026-10-05T08:00:00Z', staff_id: G1, staff_name: 'DEMO GMO ONE', zone: DAR, app_date: '2026-10-05', amount: 50000, approval: 'Disapproved', comment: 'subiri', req_role: 'GMO' },
    { id: 'm2-old', submitted_at: '2026-11-12T08:00:00Z', staff_id: M2, staff_name: 'DEMO MANAGER TWO', zone: DAR, app_date: '2026-11-12', amount: 175000, approval: 'Approved', req_role: 'MANAGER' },
  ],
  call_users: [], call_logs: [], call_agents: [], audit_log: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [],
  demand_notices: [], loans: [], received_payments: [], complaints: [], customer_locations: [], hints: [], performance_records: [], team_holders: [], claudian_chats: [],
});
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
/* The page and its modules may be another copy (APP_FILE / MOD_DIR), so the check can be seen red on the page as it was. */
if (process.env.APP_FILE || process.env.MOD_DIR) {
  const orig = server.listeners('request')[0];
  server.removeAllListeners('request');
  server.on('request', (req, res) => {
    const u = req.url.split('?')[0];
    if (process.env.APP_FILE && (u === '/portal' || u === '/dashboard' || u === '/app.html')) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(fs.readFileSync(process.env.APP_FILE));
    }
    const m = /^\/mod\/([a-z0-9-]+\.js)$/.exec(u);
    if (process.env.MOD_DIR && m && fs.existsSync(path.join(process.env.MOD_DIR, m[1]))) {
      res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(fs.readFileSync(path.join(process.env.MOD_DIR, m[1])));
    }
    return orig(req, res);
  });
}

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 700) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = async (page, name) => {
  if (!process.env.SHOTS) return;
  await page.screenshot({ path: path.join(process.env.SHOTS, name), fullPage: false });
};
/** A page of its own for each person (a new context is a new browser: its own storage, its own S), with every answer the portal gave kept as text. */
async function pageOf(label, viewport = { width: 1366, height: 900 }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const answers = [];
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.on('response', async r => {
    if (!/\/api\/portal$/.test(r.url()) || r.request().method() !== 'POST') return;
    try { answers.push({ fn: JSON.parse(r.request().postData() || '{}').fn, text: await r.text() }); } catch (e) { /* not ours */ }
  });
  page.setDefaultTimeout(12000);
  return { page, answers, ctx };
}
async function signIn(page, code) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', code);
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
}
const openRequest = async page => { await page.evaluate(() => go('advreq')); await page.waitForSelector('#advAmount, select[data-arg], #advProfile, #askIdNote'); await page.waitForTimeout(150); };
/* a wait that times out is a FAILED POINT with a name, never a crash that says nothing */
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); } };

/* 1. A personal code linked to an HR record ------------------------------------------------------------------------------------------------------------------------------ */
await section('1', async () => {
  const { page, answers, ctx } = await pageOf('linked-gmo');
  await signIn(page, 'GD1');
  await openRequest(page);
  const seen = await page.evaluate(() => {
    const v = document.getElementById('view');
    const prof = document.getElementById('advProfile');
    const amount = document.getElementById('advAmount');
    return {
      picker: !!document.querySelector('#view select[data-arg]'),
      profile: prof ? prof.innerText : '', profileTop: prof ? prof.getBoundingClientRect().top : -1,
      amountTop: amount ? amount.getBoundingClientRect().top : -1,
      html: document.documentElement.outerHTML, view: v ? v.innerText : '',
      stored: S.rows.length, table: (document.querySelector('#view table') || {}).innerText || '', heads: Array.from(document.querySelectorAll('#view table thead th')).map(t => t.innerText.trim()),
      foot: (document.querySelector('.foot, #tfoot, .tfoot') || {}).innerText || '',
    };
  });
  check('1a. NO NAME PICKER IS DRAWN for a person the server recognised', !seen.picker);
  check('1b. their name, staff ID, role, zone and bank are on top', /DEMO GMO ONE/.test(seen.profile) && seen.profile.includes(G1) && /GMO/.test(seen.profile) && seen.profile.includes(DAR) && /CRDB/.test(seen.profile), seen.profile);
  check('1c. the account is its LAST FOUR DIGITS', seen.profile.includes('**** 4455'), seen.profile);
  check('1d. the whole account number is nowhere: not on the page, not in its markup, not in anything the server answered', !seen.html.includes(ACCT_G1) && !seen.view.includes(ACCT_G1) && !answers.some(a => a.text.includes(ACCT_G1)),
    'html ' + seen.html.includes(ACCT_G1) + ' answers ' + answers.filter(a => a.text.includes(ACCT_G1)).map(a => a.fn).join(','));
  check('1e. their details stand ABOVE the amount and the button', seen.profileTop >= 0 && seen.amountTop > seen.profileTop, seen.profileTop + ' / ' + seen.amountTop);
  check('1f. the table under the form is their OWN two past requests (100,000 and 50,000), no names column, and not the colleague\'s 175,000 (their total row says 150,000, which is the two added up)', seen.stored === 2 && /100,000/.test(seen.table) && /50,000/.test(seen.table) && /150,000/.test(seen.table) && !/175,000/.test(seen.table) && !seen.heads.some(h => /Name/i.test(h)) && seen.heads.some(h => /Approval/i.test(h)), JSON.stringify({ stored: seen.stored, heads: seen.heads, table: seen.table.slice(0, 300) }));
  check('1g. it says how they were recognised: the sign-in code linked to the HR record', !/msimbo wako wa kuingia/.test(seen.profile) && /sign-in, which is linked to your HR record/.test(seen.profile), seen.profile);
  await shot(page, 'advance-own-profile.png');

  // a request from the form is stored for the person who was proved
  page.once('dialog', d => d.accept());                                  // the form asks "Submit an advance request of TZS ... for ...?"
  await page.selectOption('#advAmount', '100000');
  await page.click('#advSubmit');
  await page.waitForFunction(() => /tayari limetumwa|already sent/i.test((document.getElementById('view') || {}).innerText || ''));
  const mine = db._dump('advance_requests').filter(r => r.staff_id === G1 && r.id !== 'g-old' && r.id !== 'g-no');
  check('1h. A REQUEST FROM THE FORM IS STORED FOR THE PERSON WHO WAS RECOGNISED, once', mine.length === 1 && mine[0].staff_name === 'DEMO GMO ONE' && Number(mine[0].amount) === 100000, JSON.stringify(mine));
  await ctx.close();
});

/* 2. no real account on file ------------------------------------------------------------------------------------------------------------------------------------------------------ */
await section('2', async () => {
  const { page, ctx } = await pageOf('no-account');
  await signIn(page, 'MM1');
  await openRequest(page);
  const seen = await page.evaluate(() => { const p = document.getElementById('advProfile'); const n = p ? p.querySelector('.note.bad') : null; return { profile: p ? p.innerText : '', note: n ? n.innerText : '', red: n ? getComputedStyle(n).color : '' }; });
  check('2a. NO REAL ACCOUNT IS SAID IN RED, in the page\'s language, before the request', !/Hakuna akaunti/.test(seen.note) && /No account/.test(seen.note), JSON.stringify(seen));
  check('2b. and no asterisks are drawn for an account that is not there', !seen.profile.includes('****'), seen.profile);
  await shot(page, 'advance-own-profile-no-account.png');
  await ctx.close();
});

/* 3. a code that is not linked gets no list of names: it is told how to be recognised, with a box for the Staff ID; an admin still picks, a staff member ------------------------ */
await section('3', async () => {
  const a = await pageOf('unlinked');
  await signIn(a.page, 'MU1');
  await openRequest(a.page);
  const un = await a.page.evaluate(() => ({ lists: document.querySelectorAll('#view select[data-arg]').length, box: !!document.getElementById('askIdInput'), text: document.getElementById('view').innerText, profile: !!document.getElementById('advProfile'), form: !!document.getElementById('advAmount') }));
  check('3a. A CODE THAT IS NOT LINKED GETS NO LIST OF NAMES and is not told to pick one: no picker, no profile, no form', un.lists === 0 && !un.profile && !un.form && !/chagua jina lako|pick your name/i.test(un.text), JSON.stringify({ lists: un.lists, profile: un.profile, form: un.form }));
  check('3b. and the screen says how to be recognised, with a box for the Staff ID that is the Dashboard card\'s own', un.box && /Your Staff ID is not filled in/.test(un.text) && /My Staff ID/.test(un.text) && /Dashboard/.test(un.text), un.text.slice(0, 400));
  await shot(a.page, 'advance-own-profile-unlinked.png');
  await a.ctx.close();
  const b = await pageOf('admin');
  await signIn(b.page, 'ADM1');
  await openRequest(b.page);
  const ad = await b.page.evaluate(() => ({ picker: !!document.querySelector('#view select[data-arg]'), text: document.getElementById('view').innerText }));
  check('3c. AN ADMIN KEEPS THE PICKER, OF STAFF MEMBERS, AND IS TOLD NOTHING ABOUT BEING RECOGNISED', ad.picker && /Staff member/.test(ad.text) && !/Staff ID yangu|kutambuliwa|HOPE Calls ukiwa|Huna Staff ID bado/.test(ad.text), ad.text.slice(0, 200));
  await b.ctx.close();
});

/* 4. markup is text; the block fits a phone ------------------------------------------------------------------------------------------------------------------------------------------ */
await section('4', async () => {
  const { page, ctx } = await pageOf('markup-and-phone', { width: 390, height: 800 });
  await signIn(page, 'HX1');
  await openRequest(page);
  const seen = await page.evaluate(() => {
    const p = document.getElementById('advProfile');
    const r = p ? p.getBoundingClientRect() : { left: -1, right: 9999 };
    return { text: p ? p.textContent : '', italics: p ? p.querySelectorAll('i').length : -1, bolds: p ? Array.from(p.querySelectorAll('b')).filter(b => /NMB|DEMO/.test(b.innerHTML) && /</.test(b.innerHTML.replace(/&lt;/g, ''))).length : -1,
      left: r.left, right: r.right, vw: window.innerWidth, sw: document.documentElement.scrollWidth, bodySw: (document.getElementById('body') || {}).scrollWidth, bodyCw: (document.getElementById('body') || {}).clientWidth };
  });
  check('4a. A NAME AND A BANK THAT CARRY MARKUP ARE DRAWN AS TEXT', seen.text.includes(HOSTILE) && seen.text.includes('<b>NMB</b>') && seen.italics === 0, JSON.stringify({ italics: seen.italics, text: seen.text.slice(0, 160) }));
  check('4b. THE BLOCK FITS A PHONE\'S WIDTH (390 px): inside the window, and nothing slides sideways', seen.left >= 0 && seen.right <= seen.vw && seen.sw <= seen.vw + 1 && (!seen.bodySw || seen.bodySw <= seen.bodyCw + 1), JSON.stringify(seen));
  await shot(page, 'advance-own-profile-phone.png');
  await ctx.close();
});

check('5. no page error anywhere', errs.length === 0, errs.slice(0, 4).join(' | '));
await browser.close();
server.close();
for (const n of ok) console.log('  ok   ' + n);
for (const n of fail) console.log('  FAIL ' + n);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed of ' + (ok.length + fail.length));
process.exit(fail.length ? 1 : 0);
