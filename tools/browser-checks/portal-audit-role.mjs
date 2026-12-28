/* THE AUDIT LOG, ROLE FIRST, IN A REAL BROWSER: the REAL public/app.html and its modules against the REAL server (server.js with every real
   handler of api/) over the repository's own fake database.

     "Auditlog tab shouldn't sort by users but roles, which next my continue to users in it" -- the owner, 19 Dec 2026 (handbook Part 245)

   What it proves:

     1. THE ROLE BOX is in the bar before the person box and offers every role the log's acts carry with its count (a role typed three ways is one role,
        an act with no role has a named group), and the person box, with no role chosen, stands the people under their roles;
     2. AS IT OPENS the log is what it always was: today, newest first;
     3. ONE ROLE shows that role's acts only, says how many of how many, the person box lists that role's people only, the focus stays on the role box,
        and the server is asked nothing;
     4. A PERSON of the role narrows further; picking another role CLEARS a person who is not of it and shows the role's acts, not an empty table;
     5. "ARRANGE BY ROLE" stands the acts role by role and then person (the stored text of a role typed with a leading blank does not split it), with the
        arrow on the Role header, and the server is asked nothing;
     6. A KEYSTROKE in the table's search box (the whole screen is painted again) keeps the role, the person box's list and the arrangement;
     7. A RETURN TO THE TAB inside the remembered-screen window finds the same boxes: the role chosen and the person box narrowed to it;
     8. THE REAL DISPATCH: a role that is not ticked for the Audit log is refused, and a code that may read it but not see codes reads the same boxes;
     9. AT A PHONE'S WIDTH the role box and the person box are on screen and the page does not scroll sideways;
    10. no page error anywhere.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-audit-role.mjs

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

/* The screen opens on TODAY in East Africa: the acts are stamped inside that day, whatever the hour the check runs at. */
const D = new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);
const act = (h, name, role, action, ok = true) => ({ at: D + 'T' + h + ':00Z', actor_code: 'C-' + name, actor_name: name, actor_role: role, action, ref: null, team: 'KONGOWE', subject: null, ok, error: ok ? null : 'refused', ms: 7 });
const code = (c, name, role, teams) => ({ code: c, name, role, teams, tabs: [], supervisor: null });
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [{ team: 'KONGOWE', zone: 'DAR CENTER', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, team_code: 'KON123' }],
  access_codes: [code('ADM1', 'DAUDI A', 'ADMIN', []), code('AUD111', 'AN AUDITOR', 'AUDITOR', []), code('GMO111', 'FATUMA G', 'GMO', ['KONGOWE'])],
  roles: [{ role: 'GMO', tabs: ['dashboard'] }],
  audit_log: [
    act('10:00', 'ASHA L', 'LEGAL', 'addDemandNotice'),
    act('09:30', 'CHIKU L', ' legal ', 'addDemandNotice'),
    act('09:00', 'ZAWADI L', 'Legal', 'demandNoticePrint', false),
    act('08:30', 'BARAKA C', 'PMO COLLECTION', 'adjustmentRecord'),
    act('08:15', 'HAMISI C', 'Pmo  Collection', 'adjustmentRecord'),
    act('08:00', 'FATUMA G', 'GMO', 'saveTeam'),
    act('07:45', 'FATUMA G', 'MANAGER', 'saveTeam'),
    act('07:30', 'DAUDI A', 'ADMIN', 'settingSet'),
    act('07:15', 'GODI N', '', 'saveTeam'),
  ],
  call_users: [], call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [],
  received_payments: [], complaints: [], customer_locations: [], hints: [], performance_records: [], team_holders: [],
});
supabase.from = db.from; supabase.rpc = db.rpc;
const warn = console.warn, cerr = console.error; console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 500) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = async (page, name) => {
  if (!process.env.SHOTS) return;
  await page.evaluate(() => window.scrollTo(0, 0));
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
  await page.evaluate(() => go('audit'));
  await page.waitForSelector('#auRole');
}
/** What the screen shows now: the boxes' values and options, and the rows of the table by the key of their column (the totals row aside). */
const screenOf = page => page.evaluate(() => {
  const sel = document.getElementById('auRole'), who = document.querySelector('select[data-filter="actor_name"]');
  const t = document.querySelector('#mainCard table');
  const keys = Array.prototype.map.call(t ? t.querySelectorAll('thead th') : [], th => th.getAttribute('data-sort'));
  const heads = Array.prototype.map.call(t ? t.querySelectorAll('thead th') : [], th => th.innerText.trim());
  const rows = Array.prototype.map.call(t ? t.querySelectorAll('tbody tr:not(.totrow)') : [], tr => ({
    who: tr.cells[keys.indexOf('actor_name')].innerText.trim(), role: tr.cells[keys.indexOf('actor_role')].innerText.trim(), at: tr.cells[keys.indexOf('at')].innerText.trim() }));
  const groups = Array.prototype.map.call(who.querySelectorAll('optgroup'), g => g.label);
  return { role: sel.value, roles: Array.prototype.map.call(sel.options, o => o.value + ' | ' + o.text), who: who.value, people: Array.prototype.map.call(who.options, o => o.value),
    groups, rows, heads, shown: ((document.querySelector('#mainCard .card-h .sub') || {}).innerText || '').split('\n')[0].trim(),
    focus: document.activeElement && document.activeElement.id, tiles: Array.prototype.map.call(document.querySelectorAll('.kpis .kpi'), k => k.innerText.replace(/\s+/g, ' ').trim()) };
});
/* Counting what the page asks the server while a step is done. */
const asks = [];
const watch = page => page.on('request', r => { if (/\/api\//.test(r.url())) asks.push(r.url().split('/api/')[1] + ' ' + String(r.postData() || '').slice(0, 60)); });
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 220)); } };
const ROLES = ['', '(no role)', 'ADMIN', 'GMO', 'LEGAL', 'MANAGER', 'PMO COLLECTION'];   // as they read on the screen
/* The option VALUES are the page's own; only what is read is put into the switch's language. */
const VALUES = ROLES.map(r => (r === '(no role)' ? '(hakuna cheo / no role)' : r));

let ctx, page, small, smallCtx, audCtx, aud, gmoCtx, gmo;

/* ---------------------------------------------------------------------------------------------- 1 and 2. the boxes and the opening */
await section('1. the boxes', async () => {
  ctx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
  page = await pageOf(ctx, 'admin'); watch(page);
  await signIn(page, 'ADM1');
  const s = await screenOf(page);
  check('1a. the role box offers every role with its count (three spellings of one role are one role, an act with no role has a named group)',
    JSON.stringify(s.roles.map(x => x.split(' | ')[0])) === JSON.stringify(VALUES) && s.roles.includes('LEGAL | LEGAL (3)') && s.roles.includes('PMO COLLECTION | PMO COLLECTION (2)') && s.roles.includes('(hakuna cheo / no role) | (no role) (1)'), s.roles.join(' ; '));
  check('1b. with no role chosen the person box stands the people under their roles', JSON.stringify(s.groups) === JSON.stringify(ROLES.slice(1)) && s.people.length === 10 && s.people.includes('FATUMA G'), s.groups.join(',') + ' / ' + s.people.length);
  const order = await page.evaluate(() => { const bar = document.querySelector('.bar'); const ids = Array.prototype.map.call(bar.querySelectorAll('select, button'), e => e.id || e.getAttribute('data-filter') || e.textContent.trim().slice(0, 12)); return ids; });
  check('1c. in the bar the role box stands before the person box', order.indexOf('auRole') > -1 && order.indexOf('auRole') < order.indexOf('actor_name'), order.join(' | '));
  check('2a. as it opens the log is today, newest first, nothing chosen', s.role === '' && s.who === '' && s.rows.length === 9 && s.shown.startsWith('9 / 9') && s.rows[0].who === 'ASHA L' && s.rows[8].who === 'GODI N', JSON.stringify(s.rows.map(r => r.who)));
  const tot = await page.evaluate(() => { const tr = document.querySelector('#mainCard tbody tr.totrow'); return tr ? { cells: Array.prototype.map.call(tr.cells, c => c.innerText.trim()), chips: tr.querySelectorAll('.chip').length } : null; });
  check('2d. the totals row is not an act: it says nothing under Role and Result (no "no role", no red REFUSED) and adds the ms', !!tot && tot.chips === 0 && !tot.cells.some(c => /hakuna cheo|no role|REFUSED/.test(c)) && tot.cells.includes('63'), JSON.stringify(tot));
  check('2b. a tile says how many roles acted', s.tiles.some(t => /^Roles 6/i.test(t)) && !s.tiles.some(t => /Vyeo/.test(t)), s.tiles.join(' ; '));
  check('2c. the Role column reads the role the way the box does', JSON.stringify(s.rows.map(r => r.role)) === JSON.stringify(['LEGAL', 'LEGAL', 'LEGAL', 'PMO COLLECTION', 'PMO COLLECTION', 'GMO', 'MANAGER', 'ADMIN', '(no role)']), JSON.stringify(s.rows.map(r => r.role)));
  await shot(page, 'audit-1-opening.png');
});

/* ---------------------------------------------------------------------------------------------- 3. one role */
await section('3. one role', async () => {
  asks.length = 0;
  await page.selectOption('#auRole', 'LEGAL');
  await page.waitForFunction(() => document.querySelectorAll('#mainCard tbody tr:not(.totrow)').length === 3);
  const s = await screenOf(page);
  check('3a. one role shows that role\'s acts only and says how many of how many', s.role === 'LEGAL' && s.rows.length === 3 && s.rows.every(r => r.role === 'LEGAL') && s.shown.startsWith('3 / 9'), JSON.stringify(s.rows) + ' ' + s.shown);
  check('3b. the person box lists the people of that role only', JSON.stringify(s.people) === JSON.stringify(['', 'ASHA L', 'CHIKU L', 'ZAWADI L']) && s.groups.length === 0, JSON.stringify(s.people));
  check('3c. the focus stays on the role box (the repaint made a new one)', s.focus === 'auRole', s.focus);
  check('3d. the server is asked nothing for a role', asks.length === 0, asks.join(' ; '));
  await shot(page, 'audit-2-one-role.png');
});

/* ---------------------------------------------------------------------------------------------- 4. a person, then another role */
await section('4. a person, then another role', async () => {
  await page.selectOption('select[data-filter="actor_name"]', 'ZAWADI L');
  await page.waitForFunction(() => document.querySelectorAll('#mainCard tbody tr:not(.totrow)').length === 1);
  let s = await screenOf(page);
  check('4a. a person of the role narrows further', s.who === 'ZAWADI L' && s.role === 'LEGAL' && s.rows.length === 1 && s.rows[0].who === 'ZAWADI L', JSON.stringify(s.rows));
  asks.length = 0;
  await page.selectOption('#auRole', 'PMO COLLECTION');
  await page.waitForFunction(() => document.querySelectorAll('#mainCard tbody tr:not(.totrow)').length === 2);
  s = await screenOf(page);
  check('4b. another role clears a person who is not of it and shows that role\'s acts, not an empty table', s.who === '' && s.role === 'PMO COLLECTION' && s.rows.map(r => r.who).sort().join() === 'BARAKA C,HAMISI C', JSON.stringify(s.rows) + ' who=' + s.who);
  check('4c. and the person box lists the people of the new role', JSON.stringify(s.people) === JSON.stringify(['', 'BARAKA C', 'HAMISI C']), JSON.stringify(s.people));
  await page.selectOption('select[data-filter="actor_name"]', 'HAMISI C');
  await page.waitForFunction(() => document.querySelectorAll('#mainCard tbody tr:not(.totrow)').length === 1);
  await page.selectOption('#auRole', 'LEGAL');
  s = await screenOf(page);
  check('4d. a person who is not of the role just chosen is cleared whichever order the boxes were picked in', s.who === '' && s.rows.length === 3, JSON.stringify(s.rows) + ' who=' + s.who);
  await page.selectOption('#auRole', '');
  await page.selectOption('select[data-filter="actor_name"]', 'FATUMA G');
  s = await screenOf(page);
  check('4e. with no role chosen a person of two roles shows both their acts (and is marked once in the box)', s.rows.length === 2 && s.rows.map(r => r.role).sort().join() === 'GMO,MANAGER' && s.who === 'FATUMA G', JSON.stringify(s.rows));
  check('4f. none of this asked the server anything', asks.length === 0, asks.join(' ; '));
  await page.selectOption('select[data-filter="actor_name"]', '');
});

/* ---------------------------------------------------------------------------------------------- 5. arrange by role */
await section('5. arrange by role', async () => {
  asks.length = 0;
  await page.click('button:has-text("Arrange by role")');
  await page.waitForFunction(() => /\u2191/.test((document.querySelector('#mainCard th[data-sort="actor_role"]') || {}).innerText || ''));
  const s = await screenOf(page);
  const expect = ['(no role)|GODI N', 'ADMIN|DAUDI A', 'GMO|FATUMA G', 'LEGAL|ASHA L', 'LEGAL|CHIKU L', 'LEGAL|ZAWADI L', 'MANAGER|FATUMA G', 'PMO COLLECTION|BARAKA C', 'PMO COLLECTION|HAMISI C'];
  check('5a. the acts stand role by role and then person (a role typed with a leading blank is not split from the same role)', JSON.stringify(s.rows.map(r => r.role + '|' + r.who)) === JSON.stringify(expect), JSON.stringify(s.rows.map(r => r.role + '|' + r.who)));
  check('5b. the arrow is on the Role header and the server was asked nothing', s.heads.some(h => /^Role\s*\u2191/i.test(h)) && asks.length === 0, s.heads.join(' ; ') + ' / ' + asks.join(' ; '));
  await shot(page, 'audit-3-by-role.png');
  // The core's own header click still takes over.
  await page.click('#mainCard th[data-sort="at"]');
  await page.waitForFunction(() => /\u2193|\u2191/.test((document.querySelector('#mainCard th[data-sort="at"]') || {}).innerText || ''));
  const t = await screenOf(page);
  check('5c. a click on the When header takes the order back from the arrangement', t.rows.length === 9 && t.rows[0].who === 'ASHA L' || t.rows[8].who === 'ASHA L', JSON.stringify(t.rows.map(r => r.at)));
});

/* ---------------------------------------------------------------------------------------------- 6. a keystroke in the search box */
await section('6. a keystroke repaints the whole screen', async () => {
  await page.selectOption('#auRole', 'LEGAL');
  await page.waitForFunction(() => document.querySelectorAll('#mainCard tbody tr:not(.totrow)').length === 3);
  asks.length = 0;
  await page.click('#tblQ');
  await page.keyboard.type('chi');
  await page.waitForFunction(() => document.querySelectorAll('#mainCard tbody tr:not(.totrow)').length === 1);
  const s = await screenOf(page);
  check('6a. the role stays chosen after a keystroke in the search box, the person box still lists the role\'s people, and the search narrows inside the role', s.role === 'LEGAL' && JSON.stringify(s.people) === JSON.stringify(['', 'ASHA L', 'CHIKU L', 'ZAWADI L']) && s.rows.length === 1 && s.rows[0].who === 'CHIKU L', JSON.stringify(s));
  check('6b. the search asked the server nothing', asks.length === 0, asks.join(' ; '));
  await page.fill('#tblQ', '');
  await page.waitForFunction(() => document.querySelectorAll('#mainCard tbody tr:not(.totrow)').length === 3);
});

/* ---------------------------------------------------------------------------------------------- 7. a return to the tab */
await section('7. a return to the tab', async () => {
  await page.evaluate(() => go('dashboard'));
  await page.waitForFunction(() => S.view === 'dashboard');
  await page.evaluate(() => go('audit'));
  await page.waitForSelector('#auRole');
  await page.waitForFunction(() => !document.querySelector('.msg') || true);
  await page.waitForTimeout(600);                                        // the quiet refresh lands behind the remembered screen
  const s = await screenOf(page);
  check('7. inside the remembered-screen window the tab comes back with the role chosen and the person box narrowed to it', s.role === 'LEGAL' && JSON.stringify(s.people) === JSON.stringify(['', 'ASHA L', 'CHIKU L', 'ZAWADI L']) && s.rows.length === 3, JSON.stringify(s));
});

/* ---------------------------------------------------------------------------------------------- 8. the dispatch */
await section('8. the real dispatch', async () => {
  audCtx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
  aud = await pageOf(audCtx, 'auditor');
  await signIn(aud, 'AUD111');
  await aud.selectOption('#auRole', 'GMO');
  await aud.waitForFunction(() => document.querySelectorAll('#mainCard tbody tr:not(.totrow)').length === 1);
  const s = await screenOf(aud);
  check('8a. a code that may read the log but not see codes reads the same boxes', s.role === 'GMO' && s.rows.length === 1 && s.roles.length === 7, JSON.stringify(s.roles));
  const foot = await aud.evaluate(() => (document.querySelector('#mainCard .tblfoot') || {}).innerText || '');
  check('8b. and is told the access codes are hidden', /Access codes are hidden/.test(foot), foot);
  gmoCtx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
  gmo = await pageOf(gmoCtx, 'gmo');
  await gmo.goto(base + '/portal'); await gmo.waitForSelector('#code'); await gmo.fill('#code', 'GMO111'); await gmo.click('#inBtn');
  await gmo.waitForFunction(() => typeof S === 'object' && !!S.me);
  const refused = await gmo.evaluate(() => srv('auditLog', {}).then(() => 'answered', e => String((e && e.message) || e)));
  check('8c. a role the Audit log is not ticked for is refused by the server, not only hidden', refused !== 'answered' && /admin-only|admin/i.test(refused), refused);
});

/* ---------------------------------------------------------------------------------------------- 9. at a phone's width */
await section('9. at a phone\'s width', async () => {
  smallCtx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  small = await pageOf(smallCtx, 'phone width');
  await signIn(small, 'ADM1');
  const geo = await small.evaluate(() => { const r = document.getElementById('auRole').getBoundingClientRect(), w = document.querySelector('select[data-filter="actor_name"]').getBoundingClientRect(), b = document.querySelector('.bar button').getBoundingClientRect();
    return { rl: Math.round(r.left), rr: Math.round(r.right), wl: Math.round(w.left), wr: Math.round(w.right), br: Math.round(b.right), vw: window.innerWidth, docW: document.documentElement.scrollWidth }; });
  check('9. at 390 pixels the role box, the person box and the button are on screen and the page does not scroll sideways', geo.rl >= 0 && geo.rr <= geo.vw && geo.wl >= 0 && geo.wr <= geo.vw && geo.br <= geo.vw && geo.docW <= geo.vw + 1, JSON.stringify(geo));
  await small.selectOption('#auRole', 'LEGAL');
  await shot(small, 'audit-4-phone-width.png');
});

/* ---------------------------------------------------------------------------------------------- 10. no page error */
check('10. no page error anywhere', errs.length === 0, errs.slice(0, 4).join(' | '));

console.warn = warn; console.error = cerr;
await browser.close(); server.close();
for (const o of ok) console.log('  ok   ' + o);
for (const f of fail) console.log('  FAIL ' + f);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
