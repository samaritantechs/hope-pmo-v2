/* THE ROLE SORTER ON THE ACCESS CODES CARD, IN A REAL BROWSER: the REAL public/app.html and its modules against the REAL server (server.js with
   every real handler of api/) over the repository's own fake database.

     "ROLE SORTER AT (Misimbo ya kuingia / Access codes) please." -- the owner, 1 Dec 2026 (handbook Part 191)

   The card was on Settings; since 12 Dec it is on User management (handbook Part 212), so this check opens it there.

   What it proves:

     1. THE DROPDOWN is in the card's head and offers every role the codes carry with its count, the lost phones last;
     2. AS IT OPENS the list is every code in name order, as it always was;
     3. ONE ROLE shows that role's codes only (two spellings of one role are one role), says how many of how many, and asks the server nothing;
     4. THE EDIT BUTTON of a row that is showing opens THAT code's form (the rows were hidden and moved, never rebuilt);
     5. "BY ROLE" stands every code role by role, the lost phones last; "by name" puts the list back;
     6. A REPAINT of the screen keeps the choice;
     7. A CODE SAVED (the card is drawn again) keeps the choice, and a role whose last code is gone falls back to every role;
     8. A VIEW-ONLY CODE has the dropdown too, over masked codes;
     9. AT A PHONE'S WIDTH the dropdown is on screen;
    10. no page error anywhere.

   Since 26 Dec 2026 the Teams column is the LAST one, after the Edit button (handbook Part 326): 3d reads it there, and
   tools/browser-checks/portal-teams-column-last.mjs measures it with a code of twenty teams.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-access-role-sorter.mjs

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
const { createServer } = await import(path.join(ROOT, 'server.js'));

const code = (c, name, role, teams) => ({ code: c, name, role, teams, tabs: [], supervisor: null });
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [
    { team: 'KONGOWE', zone: 'DAR CENTER', gmo: 'FATUMA G', manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, team_code: 'KON123' },
    { team: 'MBAGALA', zone: 'DAR CENTER', gmo: 'FATUMA G', manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, team_code: 'MBA456' },
    { team: 'TANDIKA', zone: 'DAR CENTER', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, team_code: 'TAN789' },
  ],
  access_codes: [
    code('ADM1', 'DAUDI A', 'ADMIN', []),
    code('LEG111', 'ASHA L', 'LEGAL', ['KONGOWE']),
    code('LEG222', 'CHIKU L', ' legal ', ['TANDIKA']),
    code('LEG333', 'ZAWADI L', 'Legal', []),
    code('COL111', 'BARAKA C', 'PMO COLLECTION', ['MBAGALA']),
    code('COL222', 'HAMISI C', 'Pmo  Collection', ['TANDIKA']),
    code('GMO111', 'FATUMA G', 'GMO', ['KONGOWE', 'MBAGALA']),
    code('AUD111', 'AN AUDITOR', 'AUDITOR', []),
    code('OLD999', 'ESTA X (SIMU IMEPOTEA)', 'SIMU IMEPOTEA', ['HAKUNA TIMU']),
  ],
  roles: [
    { role: 'LEGAL', tabs: ['legal', 'dashboard'] }, { role: 'PMO COLLECTION', tabs: ['dashboard'] }, { role: 'GMO', tabs: ['dashboard', 'followup'] },
  ],
  call_users: [], call_logs: [],
  followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [],
  received_payments: [], complaints: [], customer_locations: [], audit_log: [], hints: [], performance_records: [], team_holders: [],
});
supabase.from = db.from; supabase.rpc = db.rpc;
const warn = console.warn, cerr = console.error; console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 400) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = async (page, name) => {
  if (!process.env.SHOTS) return;
  await page.evaluate(() => { const h = document.getElementById('acRole').closest('.card'); h.scrollIntoView({ block: 'start' }); });      // the card itself, not the top of the screen
  await page.screenshot({ path: path.join(process.env.SHOTS, name), fullPage: false });
};
async function pageOf(ctx, label) {
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.setDefaultTimeout(15000);
  return page;
}
async function signIn(page, c) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', c);
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.evaluate(() => go('usermgmt'));
  await page.waitForSelector('#acRole');
}
/** What the card shows now: the dropdown's value and options, the names showing in order, the count line. */
const cardOf = page => page.evaluate(() => {
  const sel = document.getElementById('acRole'), body = document.getElementById('acBody');
  const trs = Array.prototype.slice.call(body.querySelectorAll('tr'));
  const vis = trs.filter(tr => tr.offsetParent !== null);
  return { value: sel.value, options: Array.prototype.map.call(sel.options, o => o.value + ' | ' + o.text),
    names: vis.map(tr => tr.cells[0].innerText.trim()), roles: vis.map(tr => tr.cells[1].innerText.trim()), codes: vis.map(tr => tr.cells[3].innerText.trim()),
    all: trs.length, shown: document.getElementById('acShown').innerText.trim() };
});
const choose = async (page, v) => { await page.selectOption('#acRole', v); };
const NAMES = ['AN AUDITOR', 'ASHA L', 'BARAKA C', 'CHIKU L', 'DAUDI A', 'ESTA X (SIMU IMEPOTEA)', 'FATUMA G', 'HAMISI C', 'ZAWADI L'];

/* A wait that times out, or a row that is not there, is a FAILED POINT of the section it happened in, and the check goes on to the next
   section: a broken page must be told what broke, never end the check with a stack. */
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 220)); } };
let adminCtx, admin, c1, sentBefore, audCtx, aud, smallCtx, small;
const sent = [];

/* ---------------------------------------------------------------------------------------------- 1, 2. the dropdown; as it opens */
await section('1, 2. the dropdown; as it opens', async () => {
  adminCtx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
  admin = await pageOf(adminCtx, 'admin');
  admin.on('request', q => { if (/\/api\//.test(q.url()) && q.method() === 'POST') { try { sent.push(JSON.parse(q.postData() || '{}').fn || q.url()); } catch (e) { sent.push(q.url()); } } });
  await signIn(admin, 'ADM1');
  c1 = await cardOf(admin);
  check('1a. the dropdown is in the card\'s head and offers the two ways to see every role, then every role with its count, the lost phones last',
    JSON.stringify(c1.options) === JSON.stringify(['| Vyeo vyote, kwa jina / All roles, by name (9)', '* | Vyeo vyote, kwa cheo / All roles, by role (9)', 'R:ADMIN | ADMIN (1)', 'R:AUDITOR | AUDITOR (1)',
      'R:GMO | GMO (1)', 'R:LEGAL | LEGAL (3)', 'R:PMO COLLECTION | PMO COLLECTION (2)', 'R:lost | Simu imepotea / Lost phone (1)'].map(s => s.replace(/^\| /, ' | '))), JSON.stringify(c1.options));
  check('1b. it stands in the head of the Access codes card, beside the New code button',
    await admin.evaluate(() => { const s = document.getElementById('acRole'), h = s.closest('.card-h'); return !!h && /Misimbo ya kuingia \/ Access codes/.test(h.innerText) && !!h.querySelector('#newCode'); }));
  check('2. as it opens: every code, in name order, nothing said', c1.value === '' && JSON.stringify(c1.names) === JSON.stringify(NAMES) && c1.shown === '', JSON.stringify(c1));
  await shot(admin, 'acrole-1-opens.png');
});

/* ---------------------------------------------------------------------------------------------- 3. one role */
await section('3. one role', async () => {
  sentBefore = sent.length;
  await choose(admin, 'R:LEGAL');
  const c3 = await cardOf(admin);
  check('3a. LEGAL: that role\'s three codes only (three spellings of one role), in name order', JSON.stringify(c3.names) === JSON.stringify(['ASHA L', 'CHIKU L', 'ZAWADI L']), JSON.stringify(c3.names));
  check('3b. the card says how many of how many', c3.shown === 'inaonyesha / showing 3 / 9' && c3.all === 9, c3.shown);
  check('3c. the choice asked the server nothing', sent.length === sentBefore, sent.slice(sentBefore).join(','));
  check('3d. a code whose team list is empty holds every team, and its cell says ALL (never a blank)',
    await admin.evaluate(() => { const tr = Array.prototype.filter.call(document.querySelectorAll('#acBody tr'), t => /ZAWADI L/.test(t.cells[0].innerText))[0]; return tr.cells[5].innerText.trim(); }) === 'ALL');
  await shot(admin, 'acrole-2-legal.png');
});

/* ---------------------------------------------------------------------------------------------- 4. the Edit button of a showing row */
await section('4. the Edit button of a showing row', async () => {
  await admin.evaluate(() => { const trs = Array.prototype.filter.call(document.querySelectorAll('#acBody tr'), tr => tr.offsetParent !== null); trs[1].querySelector('button[data-code]').click(); });
  await admin.waitForSelector('#kCode');
  const form = await admin.evaluate(() => ({ code: document.getElementById('kCode').value, name: document.getElementById('kName').value, role: document.getElementById('kRole').value }));
  check('4. the Edit button of the second showing row opens THAT code\'s form', form.code === 'LEG222' && form.name === 'CHIKU L', JSON.stringify(form));
  await admin.evaluate(() => closeDrawer());
});

/* ---------------------------------------------------------------------------------------------- 5. by role, and back */
await section('5. by role, and back', async () => {
  await choose(admin, '*');
  const c5 = await cardOf(admin);
  check('5a. by role: every code, role by role (A to Z), the same role in name order, the lost phone last',
    JSON.stringify(c5.names) === JSON.stringify(['DAUDI A', 'AN AUDITOR', 'FATUMA G', 'ASHA L', 'CHIKU L', 'ZAWADI L', 'BARAKA C', 'HAMISI C', 'ESTA X (SIMU IMEPOTEA)']) && c5.shown === '', JSON.stringify(c5.names));
  await shot(admin, 'acrole-3-by-role.png');
  await admin.evaluate(() => { const trs = document.querySelectorAll('#acBody tr'); trs[trs.length - 2].querySelector('button[data-code]').click(); });
  await admin.waitForSelector('#kCode');
  check('5b. a row that was moved still opens its own form', await admin.evaluate(() => document.getElementById('kCode').value) === 'COL222');
  await admin.evaluate(() => closeDrawer());
  await choose(admin, '');
  const c5c = await cardOf(admin);
  check('5c. by name: the list is as it opened', JSON.stringify(c5c.names) === JSON.stringify(NAMES) && c5c.shown === '', JSON.stringify(c5c.names));
});

/* ---------------------------------------------------------------------------------------------- 6. a repaint keeps the choice */
await section('6. a repaint keeps the choice', async () => {
  await choose(admin, 'R:PMO COLLECTION');
  await admin.evaluate(() => { paintHeadOnly(); });
  const c6 = await cardOf(admin);
  check('6a. after a repaint of the screen the dropdown and the rows are still on the chosen role', c6.value === 'R:PMO COLLECTION' && JSON.stringify(c6.names) === JSON.stringify(['BARAKA C', 'HAMISI C']) && c6.shown === 'inaonyesha / showing 2 / 9', JSON.stringify(c6));
  await admin.evaluate(() => { const trs = Array.prototype.filter.call(document.querySelectorAll('#acBody tr'), tr => tr.offsetParent !== null); trs[0].querySelector('button[data-code]').click(); });
  await admin.waitForSelector('#kCode');
  check('6b. and its Edit buttons work', await admin.evaluate(() => document.getElementById('kCode').value) === 'COL111');
  await admin.evaluate(() => closeDrawer());
  await choose(admin, '*'); await admin.evaluate(() => { paintHeadOnly(); });
  const c6c = await cardOf(admin);
  check('6c. a repaint keeps "by role" too', c6c.value === '*' && c6c.names[0] === 'DAUDI A' && c6c.names[8] === 'ESTA X (SIMU IMEPOTEA)', JSON.stringify(c6c.names));
});

/* ---------------------------------------------------------------------------------------------- 7. a code saved; a role that is gone */
await section('7. a code saved; a role that is gone', async () => {
  await choose(admin, 'R:GMO');
  await admin.evaluate(() => { const trs = Array.prototype.filter.call(document.querySelectorAll('#acBody tr'), tr => tr.offsetParent !== null); trs[0].querySelector('button[data-code]').click(); });
  await admin.waitForSelector('#kName');
  await admin.fill('#kName', 'FATUMA GMO');
  await admin.click('#kSave');
  await admin.waitForFunction(() => { const b = document.getElementById('acBody'); return !!b && /FATUMA GMO/.test(b.innerText); });
  const c7 = await cardOf(admin);
  check('7a. a code is saved and the card is drawn again: still on the chosen role, with the new name', c7.value === 'R:GMO' && JSON.stringify(c7.names) === JSON.stringify(['FATUMA GMO']) && c7.shown === 'inaonyesha / showing 1 / 9', JSON.stringify(c7));
  check('7b. the save reached the server', (db._dump('access_codes').find(r => r.code === 'GMO111') || {}).name === 'FATUMA GMO');
  // her role is changed: nobody is a GMO any more, so the card falls back to every role, by name
  await admin.evaluate(() => { const trs = Array.prototype.filter.call(document.querySelectorAll('#acBody tr'), tr => tr.offsetParent !== null); trs[0].querySelector('button[data-code]').click(); });
  await admin.waitForSelector('#kRole');
  await admin.fill('#kRole', 'LEGAL');
  await admin.click('#kSave');
  await admin.waitForFunction(() => { const s = document.getElementById('acRole'); return !!s && !Array.prototype.some.call(s.options, o => o.value === 'R:GMO'); });
  const c7c = await cardOf(admin);
  check('7c. the last code of the chosen role is gone: every role, by name, nothing hidden', c7c.value === '' && c7c.names.length === 9 && c7c.shown === '' && c7c.options.some(o => /^R:LEGAL \| LEGAL \(4\)$/.test(o)), JSON.stringify(c7c));
});

/* ---------------------------------------------------------------------------------------------- 8. a view-only code */
await section('8. a view-only code', async () => {
  audCtx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
  aud = await pageOf(audCtx, 'auditor');
  await signIn(aud, 'AUD111');
  await choose(aud, 'R:LEGAL');
  const c8 = await cardOf(aud);
  check('8. a view-only code has the dropdown too, over masked codes', c8.names.length === 4 && c8.shown === 'inaonyesha / showing 4 / 9' && c8.codes.every(c => !/LEG|GMO/.test(c)), JSON.stringify(c8));
});

/* ---------------------------------------------------------------------------------------------- 9. at a phone's width */
await section('9. at a phone\'s width', async () => {
  smallCtx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  small = await pageOf(smallCtx, 'phone width');
  await signIn(small, 'ADM1');
  await small.evaluate(() => document.getElementById('acRole').scrollIntoView({ block: 'center' }));
  const geo = await small.evaluate(() => { const r = document.getElementById('acRole').getBoundingClientRect(), b = document.getElementById('newCode').getBoundingClientRect();
    return { left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), vw: window.innerWidth, btnRight: Math.round(b.right), docW: document.documentElement.scrollWidth }; });
  check('9. at 390 pixels the dropdown and the New code button are on screen and the page does not scroll sideways', geo.left >= 0 && geo.right <= geo.vw && geo.w >= 120 && geo.btnRight <= geo.vw && geo.docW <= geo.vw + 1, JSON.stringify(geo));
  await choose(small, 'R:LEGAL');
  await shot(small, 'acrole-4-phone-width.png');
});

/* ---------------------------------------------------------------------------------------------- 10. no page error */
check('10. no page error anywhere', errs.length === 0, errs.slice(0, 4).join(' | '));

console.warn = warn; console.error = cerr;
await browser.close(); server.close();
for (const o of ok) console.log('  ok   ' + o);
for (const f of fail) console.log('  FAIL ' + f);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
