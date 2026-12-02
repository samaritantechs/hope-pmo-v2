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
     9. no page error anywhere;
    10. THE WIDGETS' ORDER (handbook Part 198): "Rearrange the widgets Recovery, early col, col / At monthly commissions into the order early col,
        col, rec" -- the owner, 2 Dec 2026. The month page's row of widgets reads the company's (or "my teams'") commission, then Early Collection,
        PMO Collection, Recovery, in the page and on the screen; each unit's widget carries ITS OWN percentage and officer count (worked out here
        from the server's answer, so a label over another unit's figures fails); the company widget's money line reads early, PMO, rec; the three
        TABLES under them keep the week page's order; the week page's own widgets and tables are as they were; nothing more is asked of the server.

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

/* Five teams. JUMA G recovers for KONGOWE and MBAGALA and is ALSO a PMO on KONGOWE and TEMEKE (three teams in all); EARLY E collects early for KONGOWE and
   TEMEKE; MB EARLY for MBAGALA; TEMEKE has no recovery officer; CATHERINE is a PMO on KONGOWE alone. KIGAMBONI and MBEZI (handbook Part 198) are there so that
   the three units have DIFFERENT numbers of officers (early collection four, recovery three with "(unassigned)", PMO two): with two in every unit, as the
   book first had, a widget that counted another unit's officers could not be told from a right one (a deliberate break showed it). */
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'COMMISSION_RATE', value: '5' }, { key: 'CMS_MODE', value: 'status' },
    { key: 'CMS_STATUS_RATES', value: 'defaulter:10, expired:5, chronic:2' }, { key: 'CMS_PAID_TZS', value: '1000' }, { key: 'CMS_OVER_TZS', value: '1500' }],
  teams: [team('KONGOWE', 'JUMA G', 'EARLY E'), team('MBAGALA', 'JUMA G', 'MB EARLY'), team('TEMEKE', null, 'EARLY E'),
    team('KIGAMBONI', 'KG REC', 'KG EARLY'), team('MBEZI', 'KG REC', 'MZ EARLY')],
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
    E('G1', 'KIGAMBONI', 3000, 'PAID', 'today'), E('G1', 'KIGAMBONI', 3000, 'PAID', 'initial'), E('Z1', 'MBEZI', 4000, 'PAID', 'today'), E('Z1', 'MBEZI', 4000, 'PAID', 'initial'),
  ],
  defaulter_snapshots: [
    D('K9', 'KONGOWE', 1000, 'initial'), D('K9', 'KONGOWE', 700, 'current'), D('M9', 'MBAGALA', 9000, 'initial'), D('M9', 'MBAGALA', 1000, 'current'),
    D('T9', 'TEMEKE', 4000, 'initial'), D('T9', 'TEMEKE', 1000, 'current'),
    D('G9', 'KIGAMBONI', 2000, 'initial'), D('G9', 'KIGAMBONI', 1500, 'current'), D('Z9', 'MBEZI', 3000, 'initial'), D('Z9', 'MBEZI', 1000, 'current'),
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
/** The widgets (the tiles of the page's one row), in the order they stand in the page, with where each stands on the screen. */
const tilesOf = page => page.evaluate(() => {
  const txt = el => el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
  return Array.prototype.map.call(document.querySelectorAll('#view .kpis .kpi'), k => {
    const b = k.getBoundingClientRect(), v = k.querySelector('.v');
    return { label: txt(k.querySelector('.l')), value: txt(v), sub: txt(k.querySelector('.s')), tone: v ? v.className.replace(/^v\s*/, '') : '', top: Math.round(b.top), left: Math.round(b.left), w: Math.round(b.width) };
  });
});
/** Do the tiles stand on the screen in the order they are listed in: left to right, and top to bottom where the row wraps? */
const inReadingOrder = t => t.every((x, i) => i === 0 || t[i - 1].top < x.top - 4 || (Math.abs(t[i - 1].top - x.top) <= 4 && t[i - 1].left < x.left));
/** The boards (tables) of the page, in the order they stand on the screen. */
const boardsOnScreen = (page, ids) => page.evaluate(ids => ids.map(id => { const el = document.getElementById(id); return el ? { id: id, top: Math.round(el.getBoundingClientRect().top + window.scrollY) } : { id: id, top: null }; }), ids);
const DASH = String.fromCharCode(0x2014), DOT = String.fromCharCode(0xB7);
const EARLY = 'Early Collection ' + DASH + ' mwezi', PMOW = 'PMO Collection ' + DASH + ' mwezi', RECW = 'Recovery ' + DASH + ' mwezi';
const sumOf = (rows, k) => (rows || []).reduce((s, r) => s + (Number(r[k]) || 0), 0);
const ratioOf = (n, dn) => dn > 0 ? Math.round(n / dn * 1000) / 10 : null;
const pcOf = p => p == null ? DASH : Math.round(p).toLocaleString('en-US') + '%';
const moneyOf = n => Math.round(Number(n) || 0).toLocaleString('en-US');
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

/* ---------------------------------------------------------------------------------------------- 10. the widgets' order (Part 198) */
await section('10. the widgets of the month page', async () => {
  const asks = sent.filter(f => f === 'commission').length;
  const t = await tilesOf(admin);
  check('10a. the month page has one row of four widgets: the company\'s commission, then Early Collection, PMO Collection, Recovery (the owner\'s order)',
    t.map(x => x.label).join(' | ') === ['Company total ' + DASH + ' month to date', EARLY, PMOW, RECW].join(' | '), t.map(x => x.label).join(' | '));
  check('10b. and they stand in that order on the screen, left to right', inReadingOrder(t), JSON.stringify(t.map(x => [x.left, x.top])));
  check('10c. opening the month page asked the server for the month ONCE: the order costs no request', asks === 1, 'commission asked ' + asks + ' time(s)');
  // the server's own answer for the month, asked again by the page's own function, to work each widget's figures out independently of the page
  const d = await admin.evaluate(m => srv('commission', { scope: 'month', month: m }), MONTH);
  const e = ratioOf(sumOf(d.colBoard, 'weekCollected'), sumOf(d.colBoard, 'weekExpected')), p = ratioOf(sumOf(d.pmo, 'weekCollected'), sumOf(d.pmo, 'weekExpected')),
    r = ratioOf(sumOf(d.recBoard, 'weekRecovered'), sumOf(d.recBoard, 'weekBase'));
  check('10d. this book\'s three units have three different percentages AND three different numbers of officers, so a widget over another unit\'s figures or count would show',
    e != null && p != null && r != null && new Set([pcOf(e), pcOf(p), pcOf(r)]).size === 3 && new Set([(d.colBoard || []).length, (d.pmo || []).length, (d.recBoard || []).length]).size === 3,
    JSON.stringify([pcOf(e), pcOf(p), pcOf(r), (d.colBoard || []).length, (d.pmo || []).length, (d.recBoard || []).length]));
  const by = {}; t.forEach(x => { by[x.label] = x; });
  check('10e. Early Collection carries the early board\'s own percentage, amounts and officer count',
    !!by[EARLY] && by[EARLY].value === pcOf(e) && by[EARLY].sub.indexOf('expected ' + moneyOf(sumOf(d.colBoard, 'weekExpected')) + ' ' + DOT + ' early collected ' + moneyOf(sumOf(d.colBoard, 'weekCollected'))) === 0
      && by[EARLY].sub.endsWith(' ' + (d.colBoard || []).length + ' officer(s)'), JSON.stringify([by[EARLY], pcOf(e)]));
  check('10f. PMO Collection carries the PMO board\'s own',
    !!by[PMOW] && by[PMOW].value === pcOf(p) && by[PMOW].sub.indexOf('expected ' + moneyOf(sumOf(d.pmo, 'weekExpected')) + ' ' + DOT + ' collected ' + moneyOf(sumOf(d.pmo, 'weekCollected'))) === 0
      && by[PMOW].sub.endsWith(' ' + (d.pmo || []).length + ' officer(s)'), JSON.stringify([by[PMOW], pcOf(p)]));
  check('10g. Recovery carries the recovery board\'s own',
    !!by[RECW] && by[RECW].value === pcOf(r) && by[RECW].sub.indexOf('uncol ' + moneyOf(sumOf(d.recBoard, 'weekBase')) + ' ' + DOT + ' imerejeshwa / recovered ' + moneyOf(sumOf(d.recBoard, 'weekRecovered'))) === 0
      && by[RECW].sub.endsWith(' ' + (d.recBoard || []).length + ' officer(s)'), JSON.stringify([by[RECW], pcOf(r)]));
  const sp = (d.totals && d.totals.split) || {};
  const line = ['early ' + moneyOf(sp.colWeek), 'PMO ' + moneyOf(sp.pmoWeek), 'rec ' + moneyOf(sp.recWeek)].join(' ' + DOT + ' ') + ' ' + DOT + ' utendaji / PMO performance ';
  check('10h. the company widget keeps the month\'s money, and its money line reads early, PMO, rec; its average is still of early col, col, rec',
    t[0].value === moneyOf(d.totals.week) && t[0].sub.indexOf(line) === 0
      && t[0].sub.endsWith('avg of early col ' + pcOf(e) + ' ' + DOT + ' col ' + pcOf(p) + ' ' + DOT + ' rec ' + pcOf(r)), t[0].sub);
  check('10i. this book\'s three money parts differ, so the money line\'s order is really read', new Set([moneyOf(sp.colWeek), moneyOf(sp.pmoWeek), moneyOf(sp.recWeek)]).size === 3, JSON.stringify(sp));
  const b = await boardsOnScreen(admin, ['cmMRec', 'cmMCol', 'cmMPmo']);
  check('10j. the three TABLES under the widgets keep their order (Recovery, Early Collection, PMO Collection): they were not asked for',
    b.every(x => x.top != null) && b[0].top < b[1].top && b[1].top < b[2].top, JSON.stringify(b));
  const lastTile = Math.max.apply(null, t.map(x => x.top));
  check('10k. and the widgets stand above them', b[0].top != null && lastTile < b[0].top - (await admin.evaluate(() => window.scrollY)), JSON.stringify([lastTile, b[0]]));
  if (process.env.SHOTS) await admin.locator('#view .kpis').screenshot({ path: path.join(process.env.SHOTS, 'commission-month-widgets.png') });
});

/* ---------------------------------------------------------------------------------------------- 6. the week page is as it was */
await section('6. the week page', async () => {
  await admin.evaluate(d => go('commission', { weekOf: d }), DAY);
  await admin.waitForSelector('#cmRecWeek table');
  const wt = await tilesOf(admin);
  check('6d. the week page\'s own widgets are as they were: today, this week, the recovery pay and the early collection rates',
    wt.length === 4 && /^Company total today$/.test(wt[0].label) && /^Company total this week$/.test(wt[1].label) && /^Recovery pay$/.test(wt[2].label) && /^Early collection$/.test(wt[3].label), wt.map(x => x.label).join(' | '));
  const wb = await boardsOnScreen(admin, ['cmRecWeek', 'cmColWeek', 'cmPmoDay', 'cmPmoWeek']);
  check('6e. and its tables stand Recovery, Early Collection, PMO today, PMO week, as before',
    wb.every(x => x.top != null) && wb[0].top < wb[1].top && wb[1].top < wb[2].top && wb[2].top < wb[3].top, JSON.stringify(wb));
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
  const lt = await tilesOf(led);
  check('7c. a leader\'s own page: "My teams", then Early Collection, PMO Collection, Recovery -- the same order',
    lt.map(x => x.label).join(' | ') === ['Timu zangu ' + DASH + ' mwezi hadi sasa / My teams ' + DASH + ' month to date', EARLY, PMOW, RECW].join(' | ') && inReadingOrder(lt), lt.map(x => x.label).join(' | '));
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
  const st = await tilesOf(small);
  check('8b. at 390 pixels the four widgets keep the order (company, Early Collection, PMO Collection, Recovery), reading down the screen',
    st.map(x => x.label).join(' | ') === ['Company total ' + DASH + ' month to date', EARLY, PMOW, RECW].join(' | ') && inReadingOrder(st), JSON.stringify(st.map(x => [x.label.slice(0, 8), x.left, x.top])));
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
