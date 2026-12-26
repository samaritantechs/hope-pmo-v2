/* A LIST OF A PERSON'S TEAMS IS THE LAST COLUMN OF ITS TABLE, IN A REAL BROWSER: the REAL public/app.html and its modules against the REAL
   server (server.js with every real handler of api/) over the repository's own fake database.

     "I hustle alot to scroll right the (Misimbo ya kuingia / Access codes) table list, please take the teams column list last after edit button"
     "evrn the Orodha / List of teams at hope admin should go last as of user managerment for the same reson - and anywhere else that sounds
      similar since some staff have 20 teams and its so vast"                                  -- the owner, 26 Dec 2026 (handbook Part 326)

   A GMO here holds TWENTY teams. What it proves:

     1. ACCESS CODES (User management): the head ends Code, (Edit), Teams; on the twenty-team row the supervisor, the code and the Edit
        button are on screen WITHOUT scrolling right, and the list of teams begins after the button;
     2. the Edit button of that row still opens THAT code's form, and the role dropdown still shows one role's codes only;
     3. AT A PHONE'S WIDTH the Edit button is reached before the list of teams (the list no longer stands in the way);
     4. HOPE ADMIN's Orodha / List: the head ends with Timu / Teams; on the twenty-team leader's row the state, the dates, the letter and the
        training are on screen without scrolling right and the twenty teams are the last cell;
     5. the PERFORMANCE WATCH on the same tab: the head ends Hali / State, Timu / Teams, every row has a cell for every heading;
     6. no page error anywhere.

   The other tables the order reached are held by their own checks: portal-weekly-bonus.mjs (the place last in the Excel),
   portal-weekly-no-date-picker.mjs (which teams last on a board by leader), lost-phone-list.mjs (Officer locations) and the page tests
   named at the top of test/teams-column-last.test.mjs.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-teams-column-last.mjs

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

const TWENTY = Array.from({ length: 20 }, (_, i) => 'TEAM ' + String(i + 1).padStart(2, '0'));
const code = (c, name, role, teams, o) => ({ code: c, name, role, teams, tabs: [], supervisor: null, ...(o || {}) });
const T = (team, o) => ({ team, zone: 'DAR EAST', team_code: 'T' + team.replace(/\D/g, '') + 'X', gmo: 'GRACE GMO', manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, ...(o || {}) });
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'WATCH_BARS', value: 'GMO=200; MANAGER=250; FIELD OFFICER=100' }],
  teams: TWENTY.map((t, i) => T(t, i === 0 ? { manager: 'MUSA MANAGER' } : i === 1 ? { manager: 'MARY MANAGER' } : {})),
  access_codes: [
    code('ADM1', 'THE ADMIN', 'ADMIN', []),
    code('GMO20', 'GRACE GMO', 'GMO', TWENTY, { supervisor: 'ADM1' }),
    code('MGR1', 'MUSA MANAGER', 'MANAGER', ['TEAM 01'], { supervisor: 'GMO20' }),
    code('MGR2', 'MARY MANAGER', 'MANAGER', ['TEAM 02'], { supervisor: 'GMO20' }),
    code('LEG1', 'ASHA L', 'LEGAL', []),
  ],
  roles: [{ role: 'GMO', tabs: ['dashboard'] }, { role: 'MANAGER', tabs: ['dashboard'] }, { role: 'LEGAL', tabs: ['legal'] }],
  team_holders: [], leader_onboarding: [], accommodation_payouts: [], points_payouts: [], staff_registry: [], call_agents: [], checklist_entries: [], followup_photos: [],
  performance_records: [], points_call_weeks: [], advance_requests: [], leave_requests: [], staff_change_requests: [], promotion_requests: [], recommendations: [],
  call_users: [], call_logs: [],
  followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [],
  received_payments: [], complaints: [], customer_locations: [], audit_log: [], hints: [],
}, { rpc: { call_board_rollup: () => ({ w: [], t: [], min: 5, pf: true }) } });
supabase.from = db.from; supabase.rpc = db.rpc;
const warn = console.warn, cerr = console.error; console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 500) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = async (page, name, sel) => {
  if (!process.env.SHOTS) return;
  if (sel) await page.evaluate(s => { const el = document.querySelector(s); if (el) el.scrollIntoView({ block: 'start' }); }, sel);
  await page.screenshot({ path: path.join(process.env.SHOTS, name), fullPage: false });
};
async function pageOf(ctx, label) {
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.setDefaultTimeout(15000);
  return page;
}
async function signIn(page, c, view, sel) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', c);
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.evaluate(v => go(v), view);
  await page.waitForSelector(sel);
}
/** The twenty-team code's row on the Access codes card, measured: where each cell is against the scroll box that holds the table. */
const acRow = page => page.evaluate(() => {
  const body = document.getElementById('acBody'), box = body.closest('.scroll'), b = box.getBoundingClientRect();
  const tr = Array.prototype.find.call(body.rows, r => /GRACE GMO/.test(r.cells[0].innerText));
  const rect = el => { const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right) }; };
  const btn = tr.querySelector('button[data-code]');
  return { heads: Array.prototype.map.call(body.closest('table').tHead.rows[0].cells, th => th.textContent.trim()),
    cells: tr.cells.length, box: { l: Math.round(b.left), r: Math.round(b.right) }, scrollLeft: box.scrollLeft, scrollWidth: box.scrollWidth, clientWidth: box.clientWidth,
    sup: rect(tr.cells[2]), supText: tr.cells[2].innerText.trim(), codeCell: rect(tr.cells[3]), codeText: tr.cells[3].innerText.trim(), btn: rect(btn), btnCell: btn.closest('td') === tr.cells[4],
    teams: rect(tr.cells[5]), teamsText: tr.cells[5].innerText.trim(), vw: window.innerWidth };
});

try {
  /* ------------------------------------------------------------------------------------------ 1, 2. the Access codes card, a laptop's width */
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 } });
  const admin = await pageOf(ctx, 'admin');
  await signIn(admin, 'ADM1', 'usermgmt', '#acBody');
  const a = await acRow(admin);
  check('1a. the head: Name, Role, Supervisor, Code, (Edit), Teams', JSON.stringify(a.heads) === JSON.stringify(['Name', 'Role', 'Msimamizi / Supervisor', 'Code', '', 'Teams']), JSON.stringify(a.heads));
  check('1b. the twenty-team row has a cell for every heading, the Edit button in the fifth, the twenty teams whole in the last', a.cells === 6 && a.btnCell && a.teamsText === TWENTY.join(', '), a.teamsText.slice(0, 80));
  check('1c. WITHOUT scrolling right the supervisor, the code and the Edit button are on screen', a.scrollLeft === 0 && a.sup.l >= a.box.l && a.btn.r <= a.box.r && a.btn.r <= a.vw && a.codeText === 'GMO20' && a.supText === 'THE ADMIN',
    JSON.stringify({ box: a.box, sup: a.sup, code: a.codeCell, btn: a.btn, vw: a.vw }));
  check('1d. the list of teams begins after the Edit button', a.teams.l >= a.btn.r - 1, JSON.stringify({ btn: a.btn, teams: a.teams }));
  await shot(admin, 'teams-last-1-access-codes.png', '#acRole');
  // 2. the Edit button of THAT row opens that code's form
  await admin.evaluate(() => { const tr = Array.prototype.find.call(document.getElementById('acBody').rows, r => /GRACE GMO/.test(r.cells[0].innerText)); tr.querySelector('button[data-code]').click(); });
  await admin.waitForSelector('#kTeams');
  const form = await admin.evaluate(() => ({ teams: document.getElementById('kTeams').value, name: (document.getElementById('kName') || {}).value || '' }));
  check('2a. Edit on the twenty-team row opens that code\'s form, with its twenty teams', form.teams === TWENTY.join(', ') && /GRACE GMO/.test(form.name), JSON.stringify(form).slice(0, 200));
  await admin.evaluate(() => closeDrawer());
  await admin.selectOption('#acRole', 'R:MANAGER');
  const shown = await admin.evaluate(() => Array.prototype.filter.call(document.getElementById('acBody').rows, r => r.offsetParent !== null).map(r => r.cells[0].innerText.trim() + '|' + r.cells[5].innerText.trim()));
  check('2b. the role dropdown still shows one role\'s codes only, each with its teams in the last cell', JSON.stringify(shown) === JSON.stringify(['MARY MANAGER|TEAM 02', 'MUSA MANAGER|TEAM 01']), JSON.stringify(shown));
  await admin.selectOption('#acRole', '');

  /* ------------------------------------------------------------------------------------------ 4, 5. HOPE Admin: the list and the watch */
  await admin.evaluate(() => go('hopeadmin'));
  await admin.waitForFunction(() => /GRACE GMO/.test((document.querySelector('#view') || {}).innerText || ''));
  const h = await admin.evaluate(() => {
    const tr = Array.prototype.find.call(document.querySelectorAll('#view table tbody tr'), r => /GRACE GMO/.test(r.innerText));
    const table = tr.closest('table'), box = tr.closest('.scroll') || table.parentElement, b = box.getBoundingClientRect();
    const heads = Array.prototype.map.call(table.tHead.rows[0].cells, th => th.textContent.replace(/[\u2191\u2193]/g, '').replace(/\s+/g, ' ').trim());
    const rect = el => { const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right) }; };
    return { heads, cells: tr.cells.length, last: tr.cells[tr.cells.length - 1].innerText.trim(), box: { l: Math.round(b.left), r: Math.round(b.right) }, scrollLeft: box.scrollLeft,
      beforeLast: rect(tr.cells[tr.cells.length - 2]), teams: rect(tr.cells[tr.cells.length - 1]), vw: window.innerWidth };
  });
  const hk = h.heads.filter(x => x && !/^S\/N$|^#$/.test(x));
  check('4a. HOPE Admin\'s list: the head ends with Timu / Teams, after the state, the dates, the letter and the training',
    hk[hk.length - 1] === 'Timu / Teams' && /Mafunzo \/ Training/.test(hk[hk.length - 2]) && hk.indexOf('Hali / State') >= 0 && hk.indexOf('Hali / State') < hk.length - 2, JSON.stringify(h.heads));
  check('4b. the twenty-team leader\'s row: the twenty teams are the last cell, whole', h.last === TWENTY.join(', ') && h.cells === h.heads.length, h.last.slice(0, 80));
  check('4c. WITHOUT scrolling right the training (the column before the teams) is on screen', h.scrollLeft === 0 && h.beforeLast.r <= h.box.r && h.beforeLast.r <= h.vw, JSON.stringify({ box: h.box, training: h.beforeLast, teams: h.teams, vw: h.vw }));
  await shot(admin, 'teams-last-4-hope-admin.png');
  // 5. the Performance watch, by its own button
  await admin.evaluate(() => hoaWatchLoad_());
  await admin.waitForFunction(() => { const c = document.getElementById('hoaWatchCard'); return !!c && !!c.querySelector('table tbody tr'); });
  const w = await admin.evaluate(() => {
    const t = document.querySelector('#hoaWatchCard table');
    return { heads: Array.prototype.map.call(t.tHead.rows[0].cells, th => th.textContent.replace(/\s+/g, ' ').trim()),
      rows: Array.prototype.map.call(t.tBodies[0].rows, tr => ({ n: tr.cells.length, name: tr.cells[1].innerText.trim(), last: tr.cells[tr.cells.length - 1].innerText.trim() })) };
  });
  const grace = w.rows.find(r => r.name === 'GRACE GMO');
  check('5a. the watch\'s head ends Hali / State, Timu / Teams', w.heads[w.heads.length - 1] === 'Timu / Teams' && w.heads[w.heads.length - 2] === 'Hali / State' && w.heads[2] === 'Wadhifa / Role', JSON.stringify(w.heads));
  check('5b. every row has a cell for every heading, and the twenty-team leader\'s teams are her last cell', w.rows.length >= 3 && w.rows.every(r => r.n === w.heads.length) && !!grace && /TEAM 01/.test(grace.last) && /TEAM 20/.test(grace.last),
    JSON.stringify(w.rows.map(r => [r.name, r.n, r.last.slice(0, 30)])));
  await shot(admin, 'teams-last-5-watch.png', '#hoaWatchCard');
  await ctx.close();

  /* ------------------------------------------------------------------------------------------ 3. a phone's width */
  const pctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const phone = await pageOf(pctx, 'phone');
  await signIn(phone, 'ADM1', 'usermgmt', '#acBody');
  const p = await acRow(phone);
  const toEdit = Math.max(0, p.btn.r - p.box.r), toTeamsEnd = Math.max(0, p.teams.r - p.box.r);
  check('3a. at a phone\'s width the Edit button is reached BEFORE the list of teams: the scroll to it does not cross the list', p.btn.r <= p.teams.l + 1 && toEdit < toTeamsEnd, JSON.stringify({ box: p.box, btn: p.btn, teams: p.teams, toEdit, toTeamsEnd }));
  check('3b. and the scroll to reach Edit is shorter than the list of twenty teams is wide (it was the list plus the columns before it)', toEdit < (p.teams.r - p.teams.l), JSON.stringify({ toEdit, teamsWide: p.teams.r - p.teams.l }));
  await shot(phone, 'teams-last-3-phone.png', '#acRole');
  await pctx.close();

  check('6. no page error anywhere', errs.length === 0, errs.join(' | '));
} catch (e) {
  fail.push('the check itself stopped: ' + (e && e.stack || e));
} finally {
  await browser.close();
  await new Promise(r => server.close(r));
  console.warn = warn; console.error = cerr;
}
for (const l of ok) console.log('  ok   ' + l);
for (const l of fail) console.log('  FAIL ' + l);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
