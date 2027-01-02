/* THE MONDAY LOCK IN A REAL BROWSER (handbook Parts 352 and 356): the REAL public/app.html, public/mod/bonus.js, points.js and accom.js against the REAL server
   over the repository's own fake database. The owner, 29 Dec 2026: "we'll have to always hardcore last week performances every Monday at day turn so that
   reports are viewed in the morning" ... "Yes Monday lock". Held:

     1. Finance opens the Weekly bonus and steps the weeks with the arrows: NOTHING is locked by it, the bar reads "Not locked yet" ("Pressing the foward
        and back weeks shouldnt lock points man", 29 Dec). The nightly timer's own request then locks it: the bar reads "Locked <date>", no "Lock again" for Finance;
     2. the admin triples the ladder: last week's amounts stay as locked;
     3. the admin presses "Lock again": last week takes the new ladder;
     4. the top switch: "Imefungwa", "Funga upya"; the earners' list carries the lock too; at phone width nothing scrolls sideways.

   Run on a Monday before 4:00 East Africa time the week is not yet locked: the check says so and holds that the bar reads "Locks on Monday at 4 am".
   Lives OUTSIDE test/ on purpose: it needs a browser. To run it: node tools/browser-checks/portal-bonus-lock.mjs (CHROME and SHOTS as the others).
   Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const SHOTS = process.env.SHOTS || '';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));
const { portalApi } = await import(path.join(ROOT, 'api/_lib/portal-core.js'));
const { weekMondayKey, addDaysKey } = await import(path.join(ROOT, 'api/_lib/time.js'));

const NOW = Date.now();
const THIS_MON = weekMondayKey(NOW), WEEK = addDaysKey(THIS_MON, -7);
const EARLY_MONDAY = NOW < Date.parse(THIS_MON + 'T01:00:00Z');        // before 4:00 East Africa time on the Monday
const T = (team, o = {}) => ({ team, zone: 'DAR EAST', team_code: team.slice(0, 3) + ' 1', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, ...o });
const PM = (metric, name, value, week) => ({ period: 'week', period_start: week, metric, scope: 'team', name, value, basis: 100, pct: null, recorded_at: addDaysKey(week, 7) + 'T07:00:00.000Z' });
const BR = (name, team, o = {}) => ({ name, team, dials: 10, calls: 5, duration: 600, otherDuration: 0, portfolio: 8, nonPortfolio: 2, connected: 5, customers: 5, pfDials: 9, pfCalls: 5, ...o });
const good = team => [PM('sales', team, 90, WEEK), PM('collection', team, 90, WEEK), PM('recovery', team, 90, WEEK)];
const BENCH = { GMO: { sales: 90, collection: 90, recovery: 90, amount: 50000 } };
const LADDER = [{ level: 'BRONZE', min: 50, bonus: 5000 }, { level: 'SILVER', min: 100, bonus: 9000 }, { level: 'GOLD', min: 200, bonus: 12000 }, { level: 'TITANIUM', min: 250, bonus: 20000 }];
const data = {
  // Locking is off until the owner's start days are set (handbook Part 356): this check is about the lock, so both start long ago.
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'ACCOMMODATION_BENCHMARKS', value: JSON.stringify(BENCH) },
    { key: 'ACCOM_LOCK_FROM', value: '2026-01-05' }, { key: 'POINTS_LOCK_FROM', value: '2026-01-05' }],
  accommodation_payouts: [], points_payouts: [], points_call_weeks: [], bonus_weeks: [],
  teams: [T('KONGOWE', { gmo: 'GRACE GMO' })],
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'FINANCE DESK', tabs: ['accomrep'] }],
  access_codes: [
    { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
    { code: 'FIN1', name: 'THE FINANCE MANAGER', role: 'FINANCE DESK', teams: [], tabs: [], supervisor: null },
  ],
  performance_records: good('KONGOWE'),
  call_users: [{ name: 'ASHA OFFICER', role: 'FIELD OFFICER' }],
  staff_registry: [], audit_log: [], checklist_entries: [], followup_photos: [], call_logs: [], call_agents: [], followup_status: [], followup_comments: [],
  repayment_snapshots: [], defaulter_snapshots: [], advance_requests: [], team_holders: [], claudian_chats: [],
};
const BOARD = [BR('ASHA OFFICER', 'KONGOWE', { pfCalls: 60, pfDials: 70, duration: 1200 })];
const db = fakeDb(data, { rpc: { call_board_rollup: () => ({ w: BOARD, t: [], min: 5, pf: true }) } });
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};
const ADMIN = { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings'], allTabs: true };
/* The ladder is put in before the page opens, as it is on the live book: nothing is locked by putting it in (there is no ladder to judge by until then). */
db._dump('settings').push({ key: 'POINTS_LADDERS', value: JSON.stringify({ '*': LADDER }) });

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 500) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name) }); };
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); } };
async function pageOf(label, viewport = { width: 1366, height: 900 }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(12000);
  return page;
}
async function signIn(page, code) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', code);
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
}
const weekBar = page => page.evaluate(() => { const b = document.querySelector('#view .grpbar'); const w = b && b.nextElementSibling; return (w && w.textContent || document.getElementById('view').textContent).replace(/\s+/g, ' '); });
const viewText = page => page.evaluate(() => document.getElementById('view').textContent.replace(/\s+/g, ' '));
const waitText = (page, rx) => page.waitForFunction(r => new RegExp(r).test(document.getElementById('view').textContent.replace(/\s+/g, ' ')), rx.source, { timeout: 10000 });
const toastSays = (page, rx) => page.waitForFunction(r => new RegExp(r).test((document.getElementById('toast') || {}).textContent || ''), rx.source, { timeout: 8000 });
/* ASHA's bonus on the Points list, by the header's own name in either language. */
const ashaBonus = page => page.evaluate(() => {
  const heads = [...document.querySelectorAll('#mainCard thead th')].map(th => th.textContent.trim());
  const i = heads.findIndex(h => /^(Bonus|Bonasi) \(TZS\)/.test(h));
  const tr = [...document.querySelectorAll('#mainCard tbody tr[data-i]')].find(r => /ASHA OFFICER/.test(r.textContent));
  return tr && i >= 0 ? tr.children[i].textContent.trim() : null;
});
const lockButton = page => page.evaluate(() => [...document.querySelectorAll('#view button')].some(b => /^(Lock again|Funga upya)$/.test(b.textContent.trim())));
const pill = (page, label) => page.locator('#view .grpbar .pill', { hasText: label }).first();
async function open(page, view) {
  await page.evaluate(v => go(v), view);
  await page.waitForFunction(v => S.view === v && !!document.querySelector('#view .grpbar'), view);
}

let finance;
await section('1', async () => {
  finance = await pageOf('finance');
  await signIn(finance, 'FIN1');
  await open(finance, 'accomrep');
  await waitText(finance, /GRACE GMO/);
  if (EARLY_MONDAY) {
    check('1. (run on a Monday before 4:00) the week waits: the bar says when it locks', /Locks on Monday at 4 am/.test(await viewText(finance)), await viewText(finance));
    return;
  }
  await waitText(finance, /Not locked yet/);
  for (const step of ['-1', '-1', '1', '1']) { await finance.locator('#view [data-week-step="' + step + '"]').first().click(); await finance.waitForTimeout(500); }
  await waitText(finance, /GRACE GMO/);
  await waitText(finance, /Not locked yet/);
  check('1a. opening the week and stepping the arrows back and forth locks nothing', db._dump('bonus_weeks').length === 0, JSON.stringify(db._dump('bonus_weeks').map(r => [r.week_start, r.kind])));
  const page0 = await fetch(base + '/api/keep-week', { headers: { 'user-agent': 'Mozilla/5.0 (made-up browser)' } }).then(r => r.json());
  check('1b. a browser asking the door locks nothing either', page0.ok === true && page0.locked === 0 && db._dump('bonus_weeks').length === 0, JSON.stringify(page0));
  const timer = await fetch(base + '/api/keep-week', { headers: { 'user-agent': 'vercel-cron/1.0' } }).then(r => r.json());
  check('1c. the nightly timer\'s own request locks last week', timer.ok === true && db._dump('bonus_weeks').filter(r => r.week_start === WEEK).length === 2, JSON.stringify(timer));
  await finance.locator('#view [data-week-step="-1"]').first().click();
  await finance.waitForTimeout(500);
  await finance.locator('#view [data-week-step="1"]').first().click();
  await waitText(finance, /Locked 20\d\d-\d\d-\d\d \d\d:\d\d/);
  check('1d. Finance is offered no "Lock again"', !(await lockButton(finance)));
  await shot(finance, 'bonus-lock-finance.png');
});

await section('2 and 3', async () => {
  if (EARLY_MONDAY) return;
  const page = await pageOf('admin');
  await signIn(page, 'ADM1');
  await open(page, 'pointsrep');
  await waitText(page, /Locked 20\d\d/);
  await page.waitForSelector('#mainCard tbody tr[data-i]');
  const before = await ashaBonus(page);
  check('2a. the admin sees the lock and may lock again', before === '5,000' && await lockButton(page), JSON.stringify([before, await lockButton(page)]));
  for (const [i, l] of LADDER.entries()) await page.fill('#ptL_' + l.level + '_bonus', String(l.bonus * 3));
  await page.locator('#ptLadderCard button', { hasText: /^(Save|Hifadhi)/ }).first().click();
  await toastSays(page, /Saved|Imehifadhiwa/);
  await page.waitForTimeout(700);
  await waitText(page, /Locked 20\d\d/);
  await page.waitForSelector('#mainCard tbody tr[data-i]');
  check('2b. a tripled ladder leaves the locked week as it was', (await ashaBonus(page)) === '5,000', await ashaBonus(page));
  await page.locator('#view button', { hasText: /^Lock again$/ }).click();
  await toastSays(page, /Locked again/);
  await page.waitForFunction(() => { const tr = [...document.querySelectorAll('#mainCard tbody tr[data-i]')].find(r => /ASHA OFFICER/.test(r.textContent)); return tr && /15,000/.test(tr.textContent); }, null, { timeout: 10000 });
  check('3. "Lock again" gives last week the new ladder', (await ashaBonus(page)) === '15,000', await ashaBonus(page));
  await shot(page, 'bonus-lock-admin.png');
  await page.locator('#langBtn').click();
  await waitText(page, /Imefungwa 20\d\d/);
  check('4a. the switch: Imefungwa and Funga upya', await page.evaluate(() => [...document.querySelectorAll('#view button')].some(b => b.textContent.trim() === 'Funga upya')), await weekBar(page));
  await shot(page, 'bonus-lock-sw.png');
  await pill(page, /Wanaostahili|Earners/).click();
  await page.waitForFunction(() => S.view === 'bonusearn');
  await waitText(page, /Imefungwa 20\d\d/);
  check('4b. the earners list carries the lock', /Imefungwa 20\d\d/.test(await viewText(page)));
  await page.setViewportSize({ width: 390, height: 800 });
  await page.waitForTimeout(300);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('4c. at phone width nothing scrolls sideways', over <= 1, String(over));
  await shot(page, 'bonus-lock-phone.png');
});

check('5. no page error anywhere', errs.length === 0, errs.join(' || '));
await browser.close();
await new Promise(r => server.close(r));
for (const o of ok) process.stdout.write('  ok   ' + o + '\n');
for (const f of fail) process.stdout.write('  FAIL ' + f + '\n');
process.stdout.write('\n' + ok.length + ' passed, ' + fail.length + ' failed of ' + (ok.length + fail.length) + '\n');
process.exit(fail.length ? 1 : 0);
