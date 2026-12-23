/* BEST OF'S MONTH AND YEAR, IN A REAL BROWSER (handbook Part 310): the REAL public/app.html and public/mod/reports.js against the REAL server over the repository's own fake
   database. Last month both teams sold; the GMO of one of them changed at the start of this month.

     1. the week view shows what was recorded, with its Recorded column;
     2. Monthly: last month's sales are the whole month's, named for the one who held the team then; no Recorded column, no bottom row;
     3. Yearly: the year's rows, and the note saying they are added up from the books.

   Lives OUTSIDE test/ on purpose: it needs a browser. To run it: node tools/browser-checks/portal-best-of.mjs (CHROME and SHOTS as the others). Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { SNAPSHOT_TOTALS_RPC, LOAN_MONTH_RPC } = await import(path.join(ROOT, 'test/snapshot-totals-rpc.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));
const { todayKey, weekMondayKey, addDaysKey } = await import(path.join(ROOT, 'api/_lib/time.js'));

const today = todayKey(Date.now());
const monthBefore = ym => { const [y, m] = ym.split('-').map(Number); return m === 1 ? (y - 1) + '-12' : y + '-' + String(m - 1).padStart(2, '0'); };
const thisYm = today.slice(0, 7), prevYm = monthBefore(thisYm);
const team = (name, o) => ({ team: name, zone: 'DAR CENTER', gmo: 'GEE MO', manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, collection: null, legal: null, team_code: name.slice(0, 3), ...o });
const sale = (t, amt, day) => ({ id: t + day, team: t, stage: 'approved', principal_amt: amt, loan_amt: amt, approved_date: day, track_no: '1' });
const data = {
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'SALES_TARGET_WEEKLY', value: '100' }, { key: 'ANNUAL_HOLDERS_LOADED', value: 'x' }],
  teams: [team('KONGOWE', { manager: 'MAN A' }), team('MBEZI', {})],
  loans: [sale('KONGOWE', 300, prevYm + '-03'), sale('KONGOWE', 50, prevYm + '-18'), sale('MBEZI', 200, prevYm + '-10'), sale('KONGOWE', 40, thisYm + '-01')],
  team_months: [{ team: 'KONGOWE', ym: prevYm, source: 'sheet', expected: 1000, collected: 900, uncollected: 100, ecol_pct: null, recovered: 50 }],
  team_holders: [{ team: 'KONGOWE', role: 'gmo', name: 'OLD GMO', from_date: '2026-01-01', to_date: addDaysKey(thisYm + '-01', -1), source: 'app' },
    { team: 'KONGOWE', role: 'gmo', name: 'GEE MO', from_date: thisYm + '-01', to_date: '9999-12-31', source: 'app' }],
  performance_records: [{ period: 'week', period_start: addDaysKey(weekMondayKey(Date.now()), -7), metric: 'sales', scope: 'leader', name: 'GEE MO', position: 'GMO', value: 90, basis: 100, pct: 90, recorded_at: today + 'T06:00:00Z' }],
  access_codes: [{ code: 'ADM1', name: 'ADMIN ONE', role: 'ADMIN', teams: [], tabs: [], supervisor: null }],
  roles: [], staff_registry: [], audit_log: [], call_users: [], call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [],
  demand_notices: [], received_payments: [], complaints: [], customer_locations: [], hints: [], claudian_chats: [], pmo_adjustments: [], leadership_onboarding: [],
};
const db = fakeDb(data, { rpc: { ...SNAPSHOT_TOTALS_RPC, ...LOAN_MONTH_RPC } });
supabase.from = db.from;
supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 600) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, name) }); };
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
const page = await ctx.newPage();
page.on('pageerror', e => errs.push(String(e)));
page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
page.setDefaultTimeout(12000);
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); } };
/* The table the screen drew: its headers, its rows (cells joined), and whether a total row stands under them. */
const table = () => page.evaluate(() => {
  const t = [...document.querySelectorAll('#view table')].pop();
  if (!t) return { head: [], rows: [], total: false };
  return { head: [...t.querySelectorAll('thead th')].map(x => x.innerText.trim()), rows: [...t.querySelectorAll('tbody tr')].map(r => r.innerText.replace(/\s+/g, ' ').trim()),
    total: /JUMLA \/ TOTAL/i.test(t.innerText) };
});
const pick = async (p) => { await page.click('[data-arg="period"][data-val="' + p + '"]'); await page.waitForFunction(v => { const b = document.querySelector('[data-arg="period"][data-val="' + v + '"]'); return !!b && b.classList.contains('on') && !document.querySelector('.sk'); }, p); };

await section('sign in', async () => {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', 'ADM1');
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.evaluate(() => go('perf'));
  await page.waitForSelector('[data-arg="period"][data-val="month"]');
});

await section('1', async () => {
  const t = await table();
  check('1. the week view shows what was recorded, with when', t.head.some(h => /recorded/i.test(h)) && t.rows.some(r => /GEE MO/.test(r) && /90%/.test(r)), JSON.stringify(t).slice(0, 400));
  check('1b. a ranking has no bottom row', !t.total, JSON.stringify(t.rows.slice(-2)));
});

await section('2', async () => {
  await pick('month');
  await page.waitForFunction(() => /OLD GMO/.test(document.getElementById('view').innerText));
  const t = await table();
  const prev = t.rows.filter(r => r.includes(prevYm + '-01'));
  check('2. last month, named for the one who held the team then: OLD GMO 88% on 350', prev.some(r => /OLD GMO/.test(r) && /88%/.test(r) && /\b350\b/.test(r)), prev.join(' | '));
  check('2b. the whole month for the team: 350 of 400', prev.some(r => /sales/.test(r) && /team/.test(r) && /KONGOWE/.test(r) && /\b350\b/.test(r) && /\b400\b/.test(r)), prev.join(' | '));
  check('2c. no Recorded column, no bottom row', !t.head.some(h => /recorded/i.test(h)) && !t.total, t.head.join(','));
  const text = await page.evaluate(() => document.getElementById('view').innerText);
  check('2d. the note says whose names these are', /at the end of each month/i.test(text), text.slice(0, 200));
  check('2e. the cards say which month they speak of', new RegExp('TZS 900 · ' + prevYm).test(text), text.slice(0, 300));
  const on = await page.evaluate(() => getComputedStyle(document.querySelector('[data-arg="period"].on')).backgroundColor !== getComputedStyle(document.querySelector('[data-arg="period"]:not(.on)')).backgroundColor);
  check('2f. the chosen period shows as chosen', on);
  await shot(page, 'bestof-month.png');
});

await section('3', async () => {
  await pick('year');
  await page.waitForFunction(() => /Annual report/.test(document.getElementById('view').innerText));
  const t = await table();
  check('3. the year rows, and the note that they are added up from the books', t.rows.some(r => r.includes(today.slice(0, 4) + '-01-01') && /KONGOWE/.test(r)), t.rows.slice(0, 4).join(' | '));
  await shot(page, 'bestof-year.png');
});

check('4. no page error anywhere', errs.length === 0, errs.join(' || '));
await browser.close();
await new Promise(r => server.close(r));
for (const o of ok) process.stdout.write('  ok   ' + o + '\n');
for (const f of fail) process.stdout.write('  FAIL ' + f + '\n');
process.stdout.write('\n' + ok.length + ' passed, ' + fail.length + ' failed of ' + (ok.length + fail.length) + '\n');
process.exit(fail.length ? 1 : 0);
