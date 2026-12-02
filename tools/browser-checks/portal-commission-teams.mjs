/* THE TEAMS COLUMN ON EVERY TABLE OF THE MONTH COMMISSION PAGE, IN A REAL BROWSER: the REAL public/app.html and its modules against the REAL server
   (server.js with every real handler of api/) over the repository's own fake database.

     "All commission tables at kamishen ya mwezi must have teams column like PMO Collection - mwezi / month does so that I always know each ones load"
                                                                                                              -- the owner, 2 Dec 2026 (handbook Part 193)

   What it proves:

     1. THE MONTH PAGE draws its three boards (Recovery, Early Collection, PMO Collection), each with a Teams header right after the officer;
     2. EACH OFFICER'S FIGURE is the server's: the teams that name the officer for that job (the PMO board: the teams on the access code);
     3. NO TOTAL ROW adds the teams up: the cell under Teams is blank on the three boards while the money beside it is added;
     4. THE LIST of the month page (behind its chip) has Teams after the officer: every team a person holds under any scheme, a team counted once; its
        total row leaves Teams blank and still adds the other number columns;
     5. A BOARD SORTS by Teams as a number, and its CSV carries the column;
     6. THE WEEK PAGE is as it was: no Teams on its recovery and early-collection boards or its list; its PMO boards keep theirs;
     7. A VIEWER WHO HOLDS ONE TEAM reads the officer's whole load;
     8. AT A PHONE'S WIDTH the page does not scroll sideways (each table scrolls in its own box);
     9. no page error anywhere.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-commission-teams.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures. Exit code 0 = everything passed. Made-up people only. */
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

/* THE DAY THE BOOK IS FOR: the latest weekday on or before today in East Africa (a collection day), so that the check does not depend on the day it is run. */
const eat = new Date(Date.now() + 3 * 3600 * 1000);
while (eat.getUTCDay() === 0 || eat.getUTCDay() === 6) eat.setUTCDate(eat.getUTCDate() - 1);
const DAY = eat.toISOString().slice(0, 10), MONTH = DAY.slice(0, 7);
const WD = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][eat.getUTCDay()];

const E = (ref, team, exp, status, type) => ({ ref, full_name: 'C' + ref, contact: '07120000' + ref, team, payment_expected: exp, arrears: 0, todays_status: status, due_summary: '2/6', nc: 0,
  snapshot_type: type, snapshot_date: DAY, upload_batch: 'b' + type + DAY, created_at: DAY + 'T04:00:00Z' });
const D = (ref, team, arrears, type) => ({ ref, full_name: 'C' + ref, contact: '07140000' + ref, team, arrears, status: 'Defaulter', guarantor_name: 'G' + ref, guarantor_contact: '07150000' + ref,
  ds: '3-6', dc: 3, days_elapsed: 45, disb_date: '2026-07-21', initial_inst: 100000, other_inst: 40000, balance: 500000,
  snapshot_type: type, weekday: WD, snapshot_date: DAY, upload_batch: 'b' + type + DAY, created_at: DAY + 'T04:00:00Z' });
const team = (name, recovery, expected) => ({ team: name, zone: 'DAR CENTER', opm: null, recovery, gmo: null, manager: null, credit: null, expected, bike: null });

/* Three teams. JUMA G recovers for KONGOWE and MBAGALA and is ALSO a PMO on KONGOWE and TEMEKE (three teams in all); EARLY E collects early for KONGOWE and
   TEMEKE; MB EARLY for MBAGALA; TEMEKE has no recovery officer; CATHERINE is a PMO on KONGOWE alone. */
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'COMMISSION_RATE', value: '5' }, { key: 'CMS_MODE', value: 'status' },
    { key: 'CMS_STATUS_RATES', value: 'defaulter:10, expired:5, chronic:2' }, { key: 'CMS_PAID_TZS', value: '1000' }, { key: 'CMS_OVER_TZS', value: '1500' }],
  teams: [team('KONGOWE', 'JUMA G', 'EARLY E'), team('MBAGALA', 'JUMA G', 'MB EARLY'), team('TEMEKE', null, 'EARLY E')],
  access_codes: [
    { code: 'ADM1', name: 'DAUDI A', role: 'ADMIN', teams: [], tabs: [] },
    { code: 'PMO111', name: 'CATHERINE', role: 'PMO COLLECTION', teams: ['KONGOWE'], tabs: [] },
    { code: 'PMO222', name: 'JUMA G', role: 'PMO COLLECTION', teams: ['KONGOWE', 'TEMEKE'], tabs: [] },
    { code: 'LED111', name: 'KONGOWE LEADER', role: 'LEADER', teams: ['KONGOWE'], tabs: [] },
  ],
  roles: [{ role: 'LEADER', tabs: ['commission', 'dashboard'] }, { role: 'PMO COLLECTION', tabs: ['dashboard'] }],
  repayment_snapshots: [
    E('K1', 'KONGOWE', 1000, 'PAID', 'today'), E('K2', 'KONGOWE', 1000, 'UNPAID', 'today'), E('M1', 'MBAGALA', 5000, 'PAID', 'today'), E('T1', 'TEMEKE', 2000, 'PAID', 'today'),
    E('K1', 'KONGOWE', 1000, 'PAID', 'initial'), E('K2', 'KONGOWE', 1000, 'UNPAID', 'initial'), E('M1', 'MBAGALA', 5000, 'PAID', 'initial'), E('T1', 'TEMEKE', 2000, 'PAID', 'initial'),
  ],
  defaulter_snapshots: [
    D('K9', 'KONGOWE', 1000, 'initial'), D('K9', 'KONGOWE', 700, 'current'), D('M9', 'MBAGALA', 9000, 'initial'), D('M9', 'MBAGALA', 1000, 'current'),
    D('T9', 'TEMEKE', 4000, 'initial'), D('T9', 'TEMEKE', 1000, 'current'),
  ],
  call_users: [], call_logs: [], followup_status: [], followup_comments: [], demand_notices: [], loans: [], received_payments: [], complaints: [],
  customer_locations: [], audit_log: [], hints: [], performance_records: [], team_holders: [], pmo_adjustments: [],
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
}
const openMonth = async page => { await page.evaluate(m => go('cmmonth', { month: m }), MONTH); await page.waitForSelector('#cmMRec table'); };
/** One board as text: its header cells, its rows (by officer) and its total row. */
const boardOf = (page, id) => page.evaluate(id => {
  const card = document.getElementById(id); if (!card) return null;
  const txt = el => el.textContent.replace(/\s+/g, ' ').trim();      // the text as written: the stylesheet draws a header in capitals
  const head = Array.prototype.map.call(card.querySelectorAll('thead th'), th => txt(th).replace(/ [\u2191\u2193]$/, ''));
  const titles = Array.prototype.map.call(card.querySelectorAll('thead th'), th => th.getAttribute('title') || '');
  const rows = {}, order = []; let total = null;
  Array.prototype.forEach.call(card.querySelectorAll('tbody tr'), tr => {
    const cells = Array.prototype.map.call(tr.cells, txt);
    if (tr.classList.contains('totrow')) total = cells; else { rows[cells[1]] = cells; order.push(cells[1]); }
  });
  return { head, titles, rows, order, total };
}, id);
/** The month page's list, opened from its chip. */
const listOf = page => page.evaluate(() => {
  const txt = el => el.textContent.replace(/\s+/g, ' ').trim();
  const t = document.querySelector('#view details.fold table');      // the list lives behind the chip (a <details class="fold">)
  if (!t) return null;
  const head = Array.prototype.map.call(t.querySelectorAll('thead th'), th => txt(th).replace(/ [\u2191\u2193]$/, ''));
  const rows = {}; let total = null;
  Array.prototype.forEach.call(t.querySelectorAll('tbody tr'), tr => {
    const cells = Array.prototype.map.call(tr.cells, txt);
    if (tr.classList.contains('totrow') || /JUMLA/.test(cells.join(' '))) total = cells; else rows[cells[head.indexOf('Officer')]] = cells;
  });
  return { head, rows, total };
});
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 220)); } };
const at = (b, name, col) => (b && b.rows[name]) ? b.rows[name][b.head.indexOf(col)] : undefined;
let ctx, admin, rec, colb, pmo;
const sent = [];

/* ---------------------------------------------------------------------------------------------- 1, 2, 3. the three boards */
await section('1-3. the three boards of the month page', async () => {
  ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 }, acceptDownloads: true });
  admin = await pageOf(ctx, 'admin');
  admin.on('request', q => { if (/\/api\//.test(q.url()) && q.method() === 'POST') { try { sent.push(JSON.parse(q.postData() || '{}').fn || q.url()); } catch (e) { sent.push(q.url()); } } });
  await signIn(admin, 'ADM1');
  await openMonth(admin);
  rec = await boardOf(admin, 'cmMRec'); colb = await boardOf(admin, 'cmMCol'); pmo = await boardOf(admin, 'cmMPmo');
  check('1a. the three boards of the month page are drawn', !!rec && !!colb && !!pmo);
  check('1b. Recovery - mwezi: S/N, the officer, then Teams', rec.head.slice(0, 3).join(' | ') === 'S/N | Recovery officer | Teams', rec.head.slice(0, 4).join(' | '));
  check('1c. Early Collection - mwezi: S/N, the officer, then Teams', colb.head.slice(0, 3).join(' | ') === 'S/N | Early col officer | Teams', colb.head.slice(0, 4).join(' | '));
  check('1d. PMO Collection - mwezi: S/N, the officer, then Teams (as it always had)', pmo.head.slice(0, 3).join(' | ') === 'S/N | PMO | Teams', pmo.head.slice(0, 4).join(' | '));
  check('1e. the Teams header says what it is when pointed at, on all three', [rec, colb, pmo].every(b => /load/.test(b.titles[2])), [rec, colb, pmo].map(b => b.titles[2]).join(' / '));
  check('2a. the recovery board: JUMA G recovers for two teams; the team with no recovery officer is one team of "(unassigned)"',
    at(rec, 'JUMA G', 'Teams') === '2' && at(rec, '(unassigned)', 'Teams') === '1', JSON.stringify([at(rec, 'JUMA G', 'Teams'), at(rec, '(unassigned)', 'Teams'), rec.order]));
  check('2b. the early-collection board: EARLY E two teams, MB EARLY one', at(colb, 'EARLY E', 'Teams') === '2' && at(colb, 'MB EARLY', 'Teams') === '1', JSON.stringify([at(colb, 'EARLY E', 'Teams'), at(colb, 'MB EARLY', 'Teams')]));
  check('2c. the PMO board: the teams on the access code (CATHERINE one, JUMA G two)', at(pmo, 'CATHERINE', 'Teams') === '1' && at(pmo, 'JUMA G', 'Teams') === '2', JSON.stringify([at(pmo, 'CATHERINE', 'Teams'), at(pmo, 'JUMA G', 'Teams')]));
  const blank = b => b.total && b.total[2] === '';
  const money = b => b.total && b.total.slice(3).some(c => /\d/.test(c));
  check('3a. no total row adds the teams up: the cell under Teams is blank on the three boards', blank(rec) && blank(colb) && blank(pmo), JSON.stringify([rec.total && rec.total[2], colb.total && colb.total[2], pmo.total && pmo.total[2]]));
  check('3b. while the figures beside it are still added', money(rec) && money(colb) && money(pmo));
  if (process.env.SHOTS) await admin.screenshot({ path: path.join(process.env.SHOTS, 'commission-month-teams.png'), fullPage: true });
});

/* ---------------------------------------------------------------------------------------------- 4. the list */
await section('4. the list of the month page', async () => {
  await admin.evaluate(() => { document.querySelector('#view details.fold').open = true; });
  await admin.waitForFunction(() => { const t = document.querySelector('#view details.fold table'); return !!t && t.offsetParent !== null; });
  const list = await listOf(admin);
  check('4a. the list: the officer, then Teams, then the money', !!list && list.head.slice(list.head.indexOf('Officer'), list.head.indexOf('Officer') + 3).join(' | ') === 'Officer | Teams | Recovered', list && list.head.join(' | '));
  const lt = n => list.rows[n] && list.rows[n][list.head.indexOf('Teams')];
  check('4b. every team a person holds under any scheme, a team counted once: JUMA G three (recovery on two, PMO on two, one shared)', lt('JUMA G') === '3', lt('JUMA G'));
  check('4c. a PMO-only row carries the PMO board\'s figure, an early officer\'s the early board\'s', lt('CATHERINE') === '1' && lt('EARLY E') === '2' && lt('MB EARLY') === '1', JSON.stringify([lt('CATHERINE'), lt('EARLY E'), lt('MB EARLY')]));
  check('4d. the list\'s total row leaves Teams blank and still adds the other number columns',
    !!list.total && list.total[list.head.indexOf('Teams')] === '' && /\d/.test(list.total[list.head.indexOf('Total')]), JSON.stringify(list.total));
});

/* ---------------------------------------------------------------------------------------------- 5. sorting and the CSV */
await section('5. sorting by Teams, and the CSV', async () => {
  const before = sent.length;
  await admin.click('#cmMRec th[data-bsort="teams"]');
  const a = await boardOf(admin, 'cmMRec');
  await admin.click('#cmMRec th[data-bsort="teams"]');
  const b = await boardOf(admin, 'cmMRec');
  const nums = x => x.order.map(n => Number(x.rows[n][2]));
  const sorted = (v, dir) => v.every((n, i) => i === 0 || (dir > 0 ? v[i - 1] <= n : v[i - 1] >= n));
  check('5a. a click on the Teams header sorts the board by it as a number, a second click the other way',
    (sorted(nums(a), 1) && sorted(nums(b), -1)) || (sorted(nums(a), -1) && sorted(nums(b), 1)), JSON.stringify([nums(a), nums(b)]));
  check('5b. sorting asks the server nothing', sent.length === before, sent.slice(before).join(','));
  const [dl] = await Promise.all([admin.waitForEvent('download'), admin.click('#cmMRec [data-csv="cmMRec"]')]);
  const csv = fs.readFileSync(await dl.path(), 'utf8');
  const lines = csv.split(/\r?\n/).filter(Boolean);
  const hi = lines.findIndex(l => /Recovery officer/.test(l));
  check('5c. the board\'s CSV carries the Teams column after the officer', hi >= 0 && /Recovery officer"?,"?Teams/.test(lines[hi]), lines[hi]);
  const j = lines.find(l => /JUMA G/.test(l)) || '';
  check('5d. and JUMA G\'s line carries the 2', /^"?(\d+"?,"?)?JUMA G"?,"?2\b/.test(j), j.slice(0, 80));
});

/* ---------------------------------------------------------------------------------------------- 6. the week page is as it was */
await section('6. the week page', async () => {
  await admin.evaluate(d => go('commission', { weekOf: d }), DAY);
  await admin.waitForSelector('#cmRecWeek table');
  const wr = await boardOf(admin, 'cmRecWeek'), wc = await boardOf(admin, 'cmColWeek'), wp = await boardOf(admin, 'cmPmoWeek'), wd = await boardOf(admin, 'cmPmoDay');
  check('6a. the week page\'s recovery and early-collection boards have no Teams column, as before', !!wr && !!wc && wr.head.indexOf('Teams') < 0 && wc.head.indexOf('Teams') < 0, JSON.stringify([wr && wr.head.slice(0, 4), wc && wc.head.slice(0, 4)]));
  check('6b. its two PMO boards keep the Teams column they always had', !!wp && !!wd && wp.head[2] === 'Teams' && wd.head[2] === 'Teams' && at(wp, 'JUMA G', 'Teams') === '2');
  await admin.evaluate(() => { document.querySelector('#view details.fold').open = true; });
  await admin.waitForFunction(() => { const t = document.querySelector('#view details.fold table'); return !!t && t.offsetParent !== null; });
  const wl = await listOf(admin);
  check('6c. the week page\'s list has no Teams column, as before', !!wl && wl.head.indexOf('Teams') < 0 && wl.head.indexOf('Officer') >= 0, wl && wl.head.join(' | '));
});

/* ---------------------------------------------------------------------------------------------- 7. a viewer who holds one team */
await section('7. a viewer who holds one team', async () => {
  const c2 = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
  const led = await pageOf(c2, 'leader');
  await signIn(led, 'LED111');
  await openMonth(led);
  const r = await boardOf(led, 'cmMRec'), c = await boardOf(led, 'cmMCol');
  check('7a. the KONGOWE leader reads JUMA G\'s whole load (two teams) and EARLY E\'s (two)', at(r, 'JUMA G', 'Teams') === '2' && at(c, 'EARLY E', 'Teams') === '2', JSON.stringify([at(r, 'JUMA G', 'Teams'), at(c, 'EARLY E', 'Teams')]));
  check('7b. and still does not see an officer of another team', !c.rows['MB EARLY'], Object.keys(c.rows).join(','));
  await c2.close();
});

/* ---------------------------------------------------------------------------------------------- 8. a phone's width */
await section('8. a phone\'s width', async () => {
  const c3 = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const small = await pageOf(c3, 'phone');
  await signIn(small, 'ADM1');
  await openMonth(small);
  const m = await small.evaluate(() => {
    const th = document.querySelector('#cmMRec th[data-bsort="teams"]');
    return { sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth, th: !!th, box: !!th.closest('.scroll') };
  });
  check('8a. at 390 pixels the page itself does not scroll sideways: each table scrolls in its own box', m.sideways <= 1 && m.th && m.box, JSON.stringify(m));
  if (process.env.SHOTS) await small.screenshot({ path: path.join(process.env.SHOTS, 'commission-month-teams-390.png'), fullPage: false });
  await c3.close();
});

check('9. no page error anywhere', errs.length === 0, errs.slice(0, 4).join(' || '));

await browser.close();
await new Promise(r => server.close(r));
console.warn = warn; console.error = cerr;
for (const l of ok) console.log('ok    ' + l);
for (const l of fail) console.log('FAIL  ' + l);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed  (the book\'s day: ' + DAY + ' ' + WD + ')');
process.exit(fail.length ? 1 : 0);
