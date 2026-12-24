/* FUNDS AND FINANCE ARE ONE TAB EACH IN THE LEFT MENU, IN A REAL BROWSER: the REAL public/app.html and its modules against the REAL server (server.js with every real
   handler of api/) over the repository's own fake database (handbook Part 256).

     "About funds I didn't mean the a division but literally taking all services into a single tab in the nav pane.. the objective was to reduce no of tabs" -- the owner, 14 Dec 2026
     "Funds grouping was meant for those I stated to be in a single tab not making another division in the left nav"                                          -- the owner, 21 Dec 2026

   What it proves, with made-up people and roles:

     1. THE ADMIN SEES TWO MENU ENTRIES, Fedha / Funds and Fedha / Finance, and none of the nine services as an entry of its own; a tap on Funds opens the first service with a
        bar of three buttons at the top, a tap on a button opens that service (the bar stays, the open button is marked, the menu keeps Funds lit), the menu's Funds comes back to
        the service last open, a deep link to a service of Finance lights Finance, and a search typed into a table keeps the bar;
     2. A PERSON WHO HOLDS ONE SERVICE sees that service's own name in the menu and no bar; one who holds two or more sees the group and the bar, with only their services; a person
        who holds none of a group has no entry for it; a role is not asked anything it was not asked before (the bar draws no grant);
     3. A SERVICE THAT FAILS TO LOAD KEEPS ITS BAR, and the others are one tap away;
     4. A PHONE'S WIDTH: the bar of seven buttons wraps and the page does not slide sideways; no page error.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-funds-one-tab.mjs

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

const FUNDS = ['advreq', 'impreq', 'accom'];
const FINANCE = ['finsum', 'advappr', 'advrep', 'impappr', 'imprep', 'impchk', 'accomrep', 'pointsrep', 'bundle'];
const SERVICES = FUNDS.concat(FINANCE);
const DAR = 'DAR EAST';
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [{ team: 'KONGOWE', zone: DAR, gmo: 'DEMO GMO ONE', team_code: 'TC-KONG-01' }],
  roles: [
    { role: 'ADMIN', tabs: [] },
    { role: 'FUND ASKER', tabs: FUNDS },
    { role: 'ONE SERVICE', tabs: ['advreq'] },
    { role: 'FINANCE DESK', tabs: ['impappr', 'imprep'] },
    { role: 'BOTH', tabs: ['advreq', 'advrep', 'imprep'] },   // advappr is not used here: the page hides an approver's desk while nothing waits for them
    { role: 'NO FUNDS', tabs: ['dashboard'] },
    { role: 'POINTS ONLY', tabs: ['pointsrep'] },
  ],
  access_codes: [
    { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
    { code: 'FA1', name: 'DEMO FUND ASKER', role: 'FUND ASKER', teams: ['KONGOWE'], tabs: [], supervisor: null },
    { code: 'ON1', name: 'DEMO ONE SERVICE', role: 'ONE SERVICE', teams: ['KONGOWE'], tabs: [], supervisor: null },
    { code: 'FD1', name: 'DEMO FINANCE DESK', role: 'FINANCE DESK', teams: ['KONGOWE'], tabs: [], supervisor: null },
    { code: 'BO1', name: 'DEMO BOTH', role: 'BOTH', teams: ['KONGOWE'], tabs: [], supervisor: null },
    { code: 'NO1', name: 'DEMO NO FUNDS', role: 'NO FUNDS', teams: ['KONGOWE'], tabs: [], supervisor: null },
    { code: 'PT1', name: 'DEMO POINTS ONLY', role: 'POINTS ONLY', teams: ['KONGOWE'], tabs: [], supervisor: null },
  ],
  staff_registry: [
    { id: 'DEM/001/2026', name: 'DEMO STAFF ONE', role: 'Manager - KONGOWE', zone: DAR, status: 'Active', bank: 'CRDB', account: '0152000111' },
    { id: 'DEM/002/2026', name: 'DEMO STAFF TWO', role: 'Manager - KONGOWE', zone: DAR, status: 'Active', bank: 'CRDB', account: '0152000222' },
  ],
  advance_requests: [
    { id: 'r1', submitted_at: '2026-12-10T08:00:00Z', staff_id: 'DEM/001/2026', staff_name: 'DEMO STAFF ONE', zone: DAR, app_date: '2026-12-10', amount: 100000, approval: 'Approved', decided_by: 'THE ADMIN', decided_at: '2026-12-11T08:00:00Z', req_role: 'MANAGER' },
    { id: 'r2', submitted_at: '2026-12-12T08:00:00Z', staff_id: 'DEM/002/2026', staff_name: 'DEMO STAFF TWO', zone: DAR, app_date: '2026-12-12', amount: 150000, approval: 'Approved', decided_by: 'THE ADMIN', decided_at: '2026-12-13T08:00:00Z', req_role: 'MANAGER' },
  ],
  call_users: [], call_logs: [], call_agents: [], audit_log: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [],
  demand_notices: [], loans: [], received_payments: [], complaints: [], customer_locations: [], hints: [], performance_records: [], team_holders: [], claudian_chats: [],
});
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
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
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, name), fullPage: false }); };
async function pageOf(label, viewport = { width: 1366, height: 900 }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.setDefaultTimeout(12000);
  return { page, ctx };
}
async function signIn(page, code) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', code);
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.waitForSelector('#nav button');
}
/** What the menu holds and what the open screen holds, read as a person would. */
const menu = page => page.evaluate(() => ({
  entries: Array.from(document.querySelectorAll('#nav button')).map(b => ({ id: b.getAttribute('data-v'), text: b.innerText.trim(), on: b.classList.contains('on') })),
}));
const screenOf = page => page.evaluate(() => ({
  view: S.view, title: (document.getElementById('title') || {}).textContent || '',
  bar: Array.from(document.querySelectorAll('#view .grpbar .pill')).map(b => ({ text: b.innerText.trim(), on: b.classList.contains('on') })),
  barFirst: !!document.querySelector('#view > .grpbar:first-child'),
  lit: Array.from(document.querySelectorAll('#nav button.on')).map(b => b.getAttribute('data-v')),
}));
const settle = page => page.waitForTimeout(350);
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); } };
const pill = (page, label) => page.locator('#view .grpbar .pill', { hasText: label }).first();
const entry = (page, id) => page.locator('#nav button[data-v="' + id + '"]').first();

/* 1. The admin ----------------------------------------------------------------------------------------------------------------------------------------------------------- */
await section('1', async () => {
  const { page, ctx } = await pageOf('admin');
  await signIn(page, 'ADM1');
  const m = await menu(page);
  const ids = m.entries.map(e => e.id);
  check('1a. the menu has an entry for Funds and one for Finance, each once', ids.filter(i => i === 'grp_funds').length === 1 && ids.filter(i => i === 'grp_finance').length === 1, ids.join(','));
  check('1b. NONE of the nine services is an entry of its own', SERVICES.every(s => !ids.includes(s)), SERVICES.filter(s => ids.includes(s)).join(','));
  check('1c. the two entries read Fedha / Funds and Fedha / Finance', m.entries.some(e => e.id === 'grp_funds' && /Fedha \/ Funds/.test(e.text)) && m.entries.some(e => e.id === 'grp_finance' && /Fedha \/ Finance/.test(e.text)), m.entries.map(e => e.text).join(' | '));
  check('1d. there is no sub-heading of Part 220 between the menu entries (no "Fedha" heading element)', await page.evaluate(() => !Array.from(document.querySelectorAll('#nav .navhead, #nav .navsub')).some(e => /Fedha/.test(e.textContent))));

  await entry(page, 'grp_funds').click(); await settle(page);
  let sc = await screenOf(page);
  check('1e. a tap on Funds opens its first service, Advance request', sc.view === 'advreq' && /Advance request/.test(sc.title), sc.view + ' / ' + sc.title);
  check('1f. the bar at the top holds the three services of Funds, the open one marked', sc.bar.length === 3 && sc.bar[0].on && !sc.bar[1].on && /imprest/i.test(sc.bar[1].text) && /ccommodation|alazi/i.test(sc.bar[2].text), JSON.stringify(sc.bar));
  check('1g. the bar is the first thing on the screen, and the menu has only Funds lit', sc.barFirst && sc.lit.length === 1 && sc.lit[0] === 'grp_funds', JSON.stringify(sc));
  await shot(page, 'funds-admin.png');

  await pill(page, 'mprest').click(); await settle(page);
  sc = await screenOf(page);
  check('1h. a button of the bar opens that service; the bar stays, with the new one marked', sc.view === 'impreq' && sc.bar.length === 3 && sc.bar[1].on && !sc.bar[0].on, JSON.stringify(sc));
  check('1i. the screen\'s own title is the service\'s, and the menu still has only Funds lit', /mprest/i.test(sc.title) && sc.lit.length === 1 && sc.lit[0] === 'grp_funds', JSON.stringify(sc));

  await entry(page, 'grp_finance').click(); await settle(page);
  sc = await screenOf(page);
  check('1j. a tap on Finance opens its first service, the summary, with eight buttons, the weekly bonus one of them', sc.view === 'finsum' && sc.bar.length === 8 && sc.bar[0].on && sc.bar.some(b => /Weekly bonus/.test(b.text)), JSON.stringify(sc));
  check('1k. now only Finance is lit in the menu', sc.lit.length === 1 && sc.lit[0] === 'grp_finance', JSON.stringify(sc.lit));
  await shot(page, 'finance-admin.png');

  await entry(page, 'grp_funds').click(); await settle(page);
  sc = await screenOf(page);
  check('1l. Funds again lands on the service last open in it (Imprest request), not the first', sc.view === 'impreq' && sc.bar[1].on, JSON.stringify(sc));

  await page.evaluate(() => go('advrep')); await settle(page);
  sc = await screenOf(page);
  check('1m. a deep link to a service of Finance lights Finance, with that service marked in its bar', sc.view === 'advrep' && sc.lit.length === 1 && sc.lit[0] === 'grp_finance' && sc.bar.some(b => b.on && /ripoti|report/i.test(b.text)), JSON.stringify(sc));

  const hasBox = await page.evaluate(() => !!document.getElementById('tblQ'));
  check('1n. the report has a table with its search box (the fixture has requests)', hasBox);
  if (hasBox) {
    await page.fill('#tblQ', 'STAFF ONE'); await page.waitForTimeout(250);
    sc = await screenOf(page);
    check('1o. a search typed into the table repaints the screen and keeps the bar', sc.bar.length === 8 && sc.barFirst, JSON.stringify(sc.bar.length));
    await page.click('#view .grpbar .pill:nth-child(5)'); await settle(page);
    sc = await screenOf(page);
    check('1p. and the bar still works after that repaint (the fifth button is the Imprest report)', sc.view === 'imprep', sc.view);
  }

  /* THE WEEKLY BONUS (handbook Part 322): one button of Finance with a bar of its own under it, Accommodation, Points and Earners */
  await page.evaluate(() => go('finsum')); await settle(page);
  await pill(page, 'Weekly bonus').click(); await settle(page);
  sc = await screenOf(page);
  const bars = await page.evaluate(() => [...document.querySelectorAll('#view .grpbar')].map(bar => [...bar.querySelectorAll('.pill')].map(b => ({ text: b.innerText.trim(), on: b.classList.contains('on') }))));
  check('1q. Weekly bonus opens the Accommodation report with TWO bars: Finance\'s eight with Weekly bonus marked, then Accommodation, Points and Earners',
    sc.view === 'accomrep' && bars.length === 2 && bars[0].length === 8 && bars[0].some(b => b.on && /Weekly bonus/.test(b.text)) && bars[1].map(b => b.text).join('|') === 'Malazi / Accommodation|Pointi / Points|Wanaostahili / Earners' && bars[1][0].on, JSON.stringify(bars));
  check('1r. the menu keeps Finance lit', sc.lit.length === 1 && sc.lit[0] === 'grp_finance', JSON.stringify(sc.lit));
  await shot(page, 'weekly-bonus-admin.png');
  await pill(page, 'Earners').click(); await settle(page);
  await page.evaluate(() => go('finsum')); await settle(page);
  await pill(page, 'Weekly bonus').click(); await settle(page);
  sc = await screenOf(page);
  check('1s. coming back to Weekly bonus lands on the screen last open in it (Earners)', sc.view === 'bonusearn', sc.view);
  await ctx.close();
});

/* 2. Each kind of person ------------------------------------------------------------------------------------------------------------------------------------------------- */
await section('2a', async () => {
  const { page, ctx } = await pageOf('fund-asker');
  await signIn(page, 'FA1');
  const m = await menu(page);
  const ids = m.entries.map(e => e.id);
  check('2a. a role with the three services of Funds sees Funds and NOT Finance', ids.includes('grp_funds') && !ids.includes('grp_finance') && SERVICES.every(s => !ids.includes(s)), ids.join(','));
  check('2b. its entry reads the group\'s name', m.entries.find(e => e.id === 'grp_funds' && /Fedha \/ Funds/.test(e.text)) != null, m.entries.map(e => e.text).join(' | '));
  await entry(page, 'grp_funds').click(); await settle(page);
  const sc = await screenOf(page);
  check('2c. it opens with three buttons, exactly its own', sc.view === 'advreq' && sc.bar.length === 3, JSON.stringify(sc.bar));
  await ctx.close();
});
await section('2d', async () => {
  const { page, ctx } = await pageOf('one-service');
  await signIn(page, 'ON1');
  const m = await menu(page);
  const e = m.entries.find(x => x.id === 'grp_funds');
  check('2d. a person who holds ONE service sees that service\'s own name in the menu', e && /Advance request/.test(e.text) && !/Fedha \/ Funds/.test(e.text), m.entries.map(x => x.text).join(' | '));
  check('2e. and no entry for Finance', !m.entries.some(x => x.id === 'grp_finance'));
  await entry(page, 'grp_funds').click(); await settle(page);
  const sc = await screenOf(page);
  check('2f. it opens that service with NO bar (there is nothing to switch to)', sc.view === 'advreq' && sc.bar.length === 0, JSON.stringify(sc));
  await ctx.close();
});
await section('2g', async () => {
  const { page, ctx } = await pageOf('finance-desk');
  await signIn(page, 'FD1');
  const m = await menu(page);
  const ids = m.entries.map(e => e.id);
  check('2g. a role with two services of Finance sees Finance, not Funds', ids.includes('grp_finance') && !ids.includes('grp_funds'), ids.join(','));
  await entry(page, 'grp_finance').click(); await settle(page);
  const sc = await screenOf(page);
  check('2h. it opens the first of its two, with a bar of exactly two buttons', sc.view === 'impappr' && sc.bar.length === 2 && sc.bar[0].on, JSON.stringify(sc));
  await pill(page, 'heck').first().isVisible().catch(() => false);
  const names = sc.bar.map(b => b.text).join(' | ');
  check('2i. and the bar names no service it does not hold (no summary, no advance, no check)', !/summary|muhtasari|advance|check/i.test(names), names);
  await ctx.close();
});
await section('2j', async () => {
  const { page, ctx } = await pageOf('both');
  await signIn(page, 'BO1');
  const m = await menu(page);
  const f = m.entries.find(x => x.id === 'grp_funds'), n = m.entries.find(x => x.id === 'grp_finance');
  check('2j. one service of Funds and two of Finance: Funds reads the service\'s own name, Finance the group\'s', f && /Advance request/.test(f.text) && n && /Fedha \/ Finance/.test(n.text), m.entries.map(x => x.text).join(' | '));
  await entry(page, 'grp_finance').click(); await settle(page);
  const sc = await screenOf(page);
  check('2k. Finance opens with two buttons, the Advance report first', sc.view === 'advrep' && sc.bar.length === 2 && sc.bar[0].on, JSON.stringify(sc));
  await ctx.close();
});
await section('2l', async () => {
  const { page, ctx } = await pageOf('no-funds');
  await signIn(page, 'NO1');
  const m = await menu(page);
  const ids = m.entries.map(e => e.id);
  check('2l. a role with none of the services has neither entry', !ids.includes('grp_funds') && !ids.includes('grp_finance') && SERVICES.every(s => !ids.includes(s)), ids.join(','));
  await ctx.close();
});
await section('2m', async () => {
  const { page, ctx } = await pageOf('points-only');
  await signIn(page, 'PT1');
  const m = await menu(page);
  const e = m.entries.find(x => x.id === 'grp_finance');
  check('2m. a role ticked for the points report alone has Finance, under the weekly bonus\'s own name (the one thing it holds)', e && /Weekly bonus/.test(e.text), m.entries.map(x => x.text).join(' | '));
  await entry(page, 'grp_finance').click(); await settle(page);
  const sc = await screenOf(page);
  check('2n. it opens with ONE bar, all three screens: either tick opens the accommodation report, the points report and the earners', sc.view === 'accomrep' && sc.bar.map(b => b.text).join('|') === 'Malazi / Accommodation|Pointi / Points|Wanaostahili / Earners', JSON.stringify(sc));
  await pill(page, 'Points').click(); await settle(page);
  const sc2 = await screenOf(page);
  check('2o. and the points report is one tap away', sc2.view === 'pointsrep' && sc2.bar.some(b => b.on && /Points/.test(b.text)), JSON.stringify(sc2));
  await ctx.close();
});

/* 3. A service that fails to load keeps its bar ---------------------------------------------------------------------------------------------------------------------------- */
await section('3', async () => {
  const { page, ctx } = await pageOf('failing');
  await page.route('**/api/portal', async route => {
    let fn = ''; try { fn = JSON.parse(route.request().postData() || '{}').fn; } catch (e) { /* not ours */ }
    if (fn === 'advReport') return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'DEMO failure' }) });
    return route.continue();
  });
  await signIn(page, 'ADM1');
  await page.evaluate(() => go('advrep')); await page.waitForSelector('#view .msg.bad'); await page.waitForTimeout(200);
  let sc = await screenOf(page);
  const msg = await page.evaluate(() => (document.querySelector('#view .msg.bad') || {}).innerText || '');
  check('3a. the failed service says so', /Could not load/.test(msg), msg);
  check('3b. and its bar is still there, with the failed service marked', sc.bar.length === 8 && sc.barFirst && sc.bar.some(b => b.on && /ripoti|report/i.test(b.text)), JSON.stringify(sc));
  await pill(page, 'Finance summary').click().catch(async () => { await page.click('#view .grpbar .pill:nth-child(1)'); });
  await settle(page);
  sc = await screenOf(page);
  check('3c. one tap on another button leaves the failed service', sc.view === 'finsum', sc.view);
  await ctx.close();
});

/* 4. A phone ---------------------------------------------------------------------------------------------------------------------------------------------------------------- */
await section('4', async () => {
  const { page, ctx } = await pageOf('phone', { width: 390, height: 800 });
  await signIn(page, 'ADM1');
  await page.evaluate(() => go('finsum')); await settle(page);
  const r = await page.evaluate(() => {
    const bar = document.querySelector('#view .grpbar'), view = document.getElementById('view');
    const pills = Array.from(document.querySelectorAll('#view .grpbar .pill')).map(p => p.getBoundingClientRect());
    return {
      barW: bar ? bar.scrollWidth : -1, barCW: bar ? bar.clientWidth : -1, barH: bar ? bar.getBoundingClientRect().height : -1, pillH: pills.length ? pills[0].height : -1,
      rows: new Set(pills.map(p => Math.round(p.top))).size, docW: document.documentElement.scrollWidth, winW: window.innerWidth, bodyW: document.getElementById('body') ? document.getElementById('body').scrollWidth : 0,
      bodyCW: document.getElementById('body') ? document.getElementById('body').clientWidth : 0, n: pills.length,
    };
  });
  check('4a. eight buttons on a phone\'s width wrap onto more than one line', r.n === 8 && r.rows >= 2, JSON.stringify(r));
  check('4b. the bar does not run past its own box, and the page does not slide sideways', r.barW <= r.barCW + 1 && r.docW <= r.winW + 1 && r.bodyW <= r.bodyCW + 1, JSON.stringify(r));
  await shot(page, 'finance-phone.png');
  await ctx.close();
});

check('5. no page error anywhere', errs.length === 0, errs.slice(0, 4).join(' || '));

await browser.close();
server.close();
for (const f of ok) console.log('  ok   ' + f);
for (const f of fail) console.log('  FAIL ' + f);
console.log(ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
