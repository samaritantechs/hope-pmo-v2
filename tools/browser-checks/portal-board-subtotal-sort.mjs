/* A SUBTOTAL ROW STAYS WITH ITS GROUP WHEN A HEADER IS CLICKED, IN A REAL BROWSER (handbook Part 248): the REAL public/app.html and public/mod/reports.js
   against a stub /api/portal that answers the Leader Reports the way the server does (the shape is held by test/portal.test.mjs).

     "Sorting headers at report type by role - sorts their grand subtotals into data columns too" -- the owner, 19 Dec 2026 (ledger A114)

   The Orodha draws one table for each role and report type, and a table holds one block for each leader: the leader's teams, then the leader's own JUMLA
   row. A click on a header sorted the whole list as one, so every JUMLA row was thrown in among the teams of the others.

   What it proves, in the real page (made-up leaders and teams only):

     1. THE BOARD OPENS AS THE SERVER MADE IT: each leader's teams, then that leader's JUMLA row, and the grand total last;
     2. A CLICK ON EVERY COLUMN, TWICE (the leader, the team, the money, the percentage, each day), keeps every JUMLA row last in its own block (the
        teams above it are that leader's and nobody else's), puts the blocks in order by their JUMLA row and the teams in order inside their block, and
        gives the order a model written again in this file gives (worked out from the figures of the answer, not from the flag the page reads, and from the
        order that was on the screen before the click, so that a tie is settled the way the page settles it);
     3. THE GRAND TOTAL DOES NOT MOVE: it is the last row of the table after every click, with the figures it had, and the row numbers still run 1 to n;
     4. THE RECOVERY TABLE, whose columns include amounts, keeps its blocks as well;
     5. A BOARD WITH NO JUMLA ROWS (the team distributions above the Orodha) sorts exactly as it always did;
     6. THE DOWNLOAD FOLLOWS THE SCREEN: the CSV of a sorted table lists the rows in the order on the screen;
     7. THE TICKS STILL WORK: the report types and roles are ticked and unticked from the module that holds them now, a board goes and comes back as
        the server made it, and what was ticked is remembered after a reload;
     8. no page error anywhere.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-board-subtotal-sort.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures; APP_FILE and MOD_DIR run it on another copy of the page and its modules (how the check is
   seen red on the page as it was). Exit code 0 = everything passed. */
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const APP = fs.readFileSync(process.env.APP_FILE || path.join(ROOT, 'public/app.html'), 'utf8');
const MODS = process.env.MOD_DIR || path.join(ROOT, 'public/mod');
const MON = '2026-12-14';

/* ---- the answer: the Orodha's tables the way leaderSegments_ makes them (groups sorted by their total, a leader's teams A to Z, each total flagged `sub`) ---- */
const DAYS = ['J3', 'AL', 'IJ'];
const DATES = { J3: '2026-12-14', AL: '2026-12-17', IJ: '2026-12-18' };
const d3 = (a, b, c) => ({ J3: a, AL: b, IJ: c });
const colRow = (team, pct, uncol, d, sub) => ({ team, sub: !!sub, uncol, collected: 0, expected: 0, pct, d, a: {} });
const COL_GROUPS = [
  { leader: 'BAKARI M', teams: 1, rows: [colRow('HIMO', 75, 300000, d3(60, 30, 75))], total: colRow('', 75, 300000, d3(60, 30, 75), true) },
  { leader: 'ASHA L', teams: 3, rows: [colRow('KIBAHA', 40, 900000, d3(10, 70, 40)), colRow('MBAGALA', 55, 500000, d3(20, 85, 55)), colRow('TEMEKE', 90, 100000, d3(80, 20, 90))],
    total: colRow('', 61.7, 1500000, d3(36.7, 58.3, 61.7), true) },
  { leader: 'OMARI S', teams: 2, rows: [colRow('BUNDA', 10, 700000, d3(5, 5, 10)), colRow('TANDIKA', 30, 600000, d3(25, 95, 30))], total: colRow('', 20, 1300000, d3(15, 50, 20), true) },
];
const COL_TOTALS = colRow('', 55, 2900000, d3(40, 45, 55), true);
const recRow = (team, recovered, uncol, pct, d, a, sub) => ({ team, sub: !!sub, recovered, uncol, paired: true, pct, d, a });
const REC_GROUPS = [
  { leader: 'JUMA G', teams: 2, rows: [recRow('HIMO', 400000, 500000, 80, { AL: 70, IJ: 80 }, { J1: 12000, J2: 3000 }), recRow('NYAMA', 150000, 600000, 25, { AL: 20, IJ: 25 }, { J1: 0, J2: 90000 })],
    total: recRow('', 550000, 1100000, 50, { AL: 45, IJ: 52.5 }, { J1: 12000, J2: 93000 }, true) },
  { leader: 'NURU P', teams: 2, rows: [recRow('BUNDA', 90000, 300000, 30, { AL: 35, IJ: 30 }, { J1: 40000, J2: 1000 }), recRow('TANDIKA', 260000, 400000, 65, { AL: 60, IJ: 65 }, { J1: 5000, J2: 7000 })],
    total: recRow('', 350000, 700000, 50, { AL: 47.5, IJ: 47.5 }, { J1: 45000, J2: 8000 }, true) },
  { leader: '(unassigned)', teams: 1, rows: [recRow('KIGAMBONI', 30000, 600000, 5, { AL: 4, IJ: 5 }, { J1: 100, J2: 200 })], total: recRow('', 30000, 600000, 5, { AL: 4, IJ: 5 }, { J1: 100, J2: 200 }, true) },
];
const REC_TOTALS = recRow('', 930000, 2400000, 38.8, { AL: 30, IJ: 35 }, { J1: 57100, J2: 101200 }, true);
const SEGMENTS = [
  { id: 'col_collection', metric: 'col', role: 'collection', roleLabel: 'PMO Collection', metricLabel: 'Col', dflt: true, label: 'Col — by PMO Collection',
    dayKeys: DAYS, amtKeys: [], dayDates: DATES, basis: null, groups: COL_GROUPS, totals: COL_TOTALS, teams: 6, unstaffed: 0 },
  { id: 'rec_recovery', metric: 'rec', role: 'recovery', roleLabel: 'Recovery', metricLabel: 'Rec', dflt: true, label: 'Rec — by Recovery',
    dayKeys: ['AL', 'IJ'], amtKeys: ['J1', 'J2'], dayDates: { AL: DATES.AL, IJ: DATES.IJ, J1: '2026-12-12', J2: '2026-12-13' }, basis: 'yest', groups: REC_GROUPS, totals: REC_TOTALS, teams: 5, unstaffed: 1 },
];
const SECTIONS = [{ role: 'recovery', label: 'RECOVERY', unstaffed: 0, totals: { teams: 4, initArrears: 2000000, curArrears: 1100000, recovered: 900000, progress: 45, cleared: 3 },
  rows: [
    { leader: 'JUMA G', teams: 1, teamList: 'HIMO', initArrears: 900000, curArrears: 300000, recovered: 600000, progress: 66.7, cleared: 2 },
    { leader: 'ASMA K', teams: 1, teamList: 'NYAMA', initArrears: 300000, curArrears: 200000, recovered: 100000, progress: 33.3, cleared: 0 },
    { leader: 'NURU P', teams: 1, teamList: 'BUNDA', initArrears: 500000, curArrears: 150000, recovered: 350000, progress: 70, cleared: 1 },
    { leader: 'OMARI S', teams: 1, teamList: 'TANDIKA', initArrears: 300000, curArrears: 250000, recovered: 50000, progress: 16.7, cleared: 0 },
  ] }];
function answer(fn) {
  if (fn === 'leaderReports') {
    return { ok: true, weekday: 'FRI', date: '2026-12-18', paired: true, weekOf: MON, weekEnd: MON, asOfDate: MON, pastWeek: false, weekRequested: MON, weekFuture: false, note: '',
      rows: [{ team: 'HIMO', initArrears: 900000, curArrears: 300000, recovered: 600000, cleared: 2, progress: 66.7, recovery: 'JUMA G', manager: 'BOSS' }],
      sections: SECTIONS, totals: { teams: 4, initArrears: 2000000, curArrears: 1100000, recovered: 900000, writtenOff: 0, writtenOffN: 0 },
      segments: SEGMENTS, segDays: DATES, segRoles: [{ role: 'collection', label: 'PMO Collection' }, { role: 'recovery', label: 'Recovery' }],
      segMetrics: [{ metric: 'col', label: 'Col', dflt: true }, { metric: 'rec', label: 'Rec', dflt: true }],
      month: '2026-12', monthStart: '2026-12-01', monthEnd: '2026-12-14', monthIniDate: null, monthCurDate: null, monthPaired: false, monthNote: '', monthRows: [], monthSections: [],
      monthTotals: { teams: 0, initArrears: 0, curArrears: 0, recovered: 0, writtenOff: 0, writtenOffN: 0 } };
  }
  if (fn === 'notifications') return { ok: true, unseen: 0, seenAt: '', items: [] };
  return { ok: true, rows: [] };
}
const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/' || u.pathname.startsWith('/app') || u.pathname === '/dashboard') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(APP); return; }
  if (u.pathname.startsWith('/mod/')) {
    const f = path.join(MODS, path.basename(u.pathname));
    if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(fs.readFileSync(f)); return; }
  }
  if (u.pathname === '/api/me') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, build: null })); return; }
  if (u.pathname === '/api/call') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true })); return; }
  if (u.pathname === '/api/portal') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', () => { const { fn } = JSON.parse(b || '{}'); res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(answer(fn))); });
    return;
  }
  res.writeHead(404); res.end('');
});
await new Promise(r => srv.listen(0, r));
const base = 'http://127.0.0.1:' + srv.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 700) : ''));
const BENIGN = /favicon|status of 404|ERR_FAILED|brand/;
const shot = async (page, id, name) => { if (process.env.SHOTS) { const el = await page.$('#' + id); if (el) await el.screenshot({ path: path.join(process.env.SHOTS, name) }); } };

async function open() {
  const page = await browser.newPage({ viewport: { width: 1500, height: 1000 }, acceptDownloads: true });
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  await page.goto(base + '/');
  const ADMIN = { name: 'THE ADMIN', role: 'ADMIN', teams: null, teamCount: null,
    tabs: ['dashboard', 'weekly', 'reports', 'settings'], can: { dashboard: true, weekly: true, reports: true, upload: false, admin: true },
    ui: { presentSeconds: 30, refreshSeconds: 600, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 } };
  await page.evaluate(m => { S.code = 'ADM'; start(m); }, ADMIN);
  /* The page asks for its tips about 2.5 seconds after sign-in and repaints the screen it is on when they arrive (handbook Part 133): wait that out
     BEFORE the Orodha is opened, or the repaint would put the screen back from its remembered markup under the check's hands. */
  await page.waitForTimeout(3600);
  // the Orodha sits behind its chip, closed until it is opened: the remembered state of the chip is what a person leaves behind, so leave it open
  await page.evaluate(() => { try { localStorage.setItem('fold_lrsegs', '1'); } catch (e) {} });
  await page.evaluate(() => go('reports'));
  await page.waitForSelector('#view .bar', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
  return page;
}
/** The rows of a board as the DOM shows them. A JUMLA row is the one whose cells carry the `subrow` class: read from the screen, not from the page's flag. */
const readBoard = (page, id) => page.$$eval('#' + id + ' tbody tr', trs => trs.map(tr => {
  const tds = Array.from(tr.children);
  const total = tr.classList.contains('totrow');
  /* the portal reads one language (English first): a leader's total row is 'TOTAL — NAME'. This check names it 'JUMLA — NAME' inside itself, as it always did; `raw` keeps what the screen says. */
  const raw = (tds[1].textContent || '').trim();
  return { kind: total ? 'total' : (tds[1] && tds[1].classList.contains('subrow') ? 'sub' : 'team'), sn: (tds[0].textContent || '').trim(), raw,
    leader: raw.replace(/^TOTAL — /, 'JUMLA — '), team: (tds[2].textContent || '').trim(), cells: tds.map(t => (t.textContent || '').trim()) };
}));
const sig = rows => rows.map(r => r.kind + ':' + r.leader + '/' + r.team);

/* ---- the model, written again here: the figures of the answer, the blocks as the answer made them, the order that was on the screen ---- */
function figuresOf(groups) {
  const by = {};
  for (const g of groups) {
    for (const r of g.rows) by['team:' + r.team] = Object.assign({}, r, { kind: 'team', leader: g.leader });
    by['sub:' + g.leader] = Object.assign({}, g.total, { kind: 'sub', leader: 'JUMLA — ' + g.leader, team: '' });
  }
  return by;
}
const valueOf = (r, key) => (key === 'leader' ? r.leader : key === 'team' ? r.team : /^d_/.test(key) ? r.d[key.slice(2)] : /^a_/.test(key) ? String(r.a[key.slice(2)] == null ? '' : Number(r.a[key.slice(2)]).toLocaleString('en-US')) : r[key]);
const compare = (key, dir) => (x, y) => {
  const a = valueOf(x, key), z = valueOf(y, key), na = Number(a), nz = Number(z);
  if (!isNaN(na) && !isNaN(nz) && a !== '' && z !== '' && a != null && z != null) return (na - nz) * dir;
  return String(a == null ? '' : a).localeCompare(String(z == null ? '' : z)) * dir;
};
const stable = (arr, f) => { const out = []; arr.forEach(x => { let i = out.length; while (i > 0 && f(out[i - 1], x) > 0) i--; out.splice(i, 0, x); }); return out; };
function modelOrder(rows, cmp) {
  const blocks = []; let cur = [];
  for (const r of rows) { cur.push(r); if (r.kind === 'sub') { blocks.push(cur); cur = []; } }
  if (cur.length) blocks.push(cur);
  const sorted = blocks.map(b => { const foot = b[b.length - 1].kind === 'sub' ? b[b.length - 1] : null; const body = stable(foot ? b.slice(0, -1) : b, cmp); return foot ? body.concat([foot]) : body; });
  return [].concat(...stable(sorted, (p, q) => cmp(p[p.length - 1].kind === 'sub' ? p[p.length - 1] : p[0], q[q.length - 1].kind === 'sub' ? q[q.length - 1] : q[0])));
}

/** The shape of a board that is right whatever the order: teams of ONE leader, then that leader's JUMLA row, again and again, and the total last. */
function shapeProblems(rows, label) {
  const out = []; let cur = [];
  const body = rows.filter(r => r.kind !== 'total');
  if (!rows.length || rows[rows.length - 1].kind !== 'total') out.push(label + ': the total row is not last');
  if (rows.filter(r => r.kind === 'total').length !== 1) out.push(label + ': not exactly one total row');
  for (const r of body) {
    if (r.kind === 'team') { cur.push(r); continue; }
    const name = r.leader.replace(/^JUMLA — /, '');
    if (!cur.length) out.push(label + ': ' + r.leader + ' has no team rows above it');
    for (const t of cur) if (t.leader !== name) out.push(label + ': ' + t.team + ' (' + t.leader + ') stands above ' + r.leader);
    cur = [];
  }
  if (cur.length) out.push(label + ': team rows after the last JUMLA row: ' + cur.map(t => t.team).join(','));
  body.forEach((r, i) => { if (r.sn !== String(i + 1)) out.push(label + ': row number ' + r.sn + ' at place ' + (i + 1)); });
  return out;
}

/* A section that stops (a header that is not there, an element that has gone) is a FAILED POINT with its own name, never a crash of the run: a crash says that
   something broke and not what. */
async function section(name, fn) {
  try { await fn(); } catch (e) { fail.push(name + ' -- the check itself stopped here: ' + String((e && e.message) || e).split('\n')[0].slice(0, 300)); }
}
const figOf = (fig, r) => fig[r.kind === 'sub' ? 'sub:' + r.leader.replace(/^JUMLA — /, '') : 'team:' + r.team] || { kind: r.kind, leader: r.leader, team: r.team, d: {}, a: {}, unknown: true };
const said = x => (x.kind === 'sub' ? '[' + x.leader + ']' : x.team);
async function clickHeader(page, id, key) {
  const ths = await page.$$('#' + id + ' th[data-bsort="' + key + '"]');
  if (!ths.length) throw new Error('no header "' + key + '" on ' + id);
  await ths[0].click();
  await page.waitForTimeout(60);
}

const page = await open();
const COLBOARD = 'lrseg_col_collection', RECBOARD = 'lrseg_rec_recovery';
const colFig = figuresOf(COL_GROUPS), recFig = figuresOf(REC_GROUPS);
let rows0 = [], totalAt0 = '';
const state = { key: null, asc: false };
const model = { rows: [] };

await section('0. the real page draws the Orodha\'s two tables', async () => {
  const hasBoards = (await page.$('#' + COLBOARD)) && (await page.$('#' + RECBOARD));
  check('0. the real page draws the Orodha\'s two tables (the module and the core agree on the board names)', !!hasBoards);
});

// ---- 1. the board as the server made it
await section('1. the board as the answer made it', async () => {
  rows0 = await readBoard(page, COLBOARD);
  check('1. the board opens as the answer made it: each leader\'s teams then the leader\'s JUMLA row, the grand total last',
    JSON.stringify(sig(rows0)) === JSON.stringify([
      'team:BAKARI M/HIMO', 'sub:JUMLA — BAKARI M/', 'team:ASHA L/KIBAHA', 'team:ASHA L/MBAGALA', 'team:ASHA L/TEMEKE', 'sub:JUMLA — ASHA L/', 'team:OMARI S/BUNDA', 'team:OMARI S/TANDIKA', 'sub:JUMLA — OMARI S/',
      'total:TOTAL/']), JSON.stringify(sig(rows0)));
  check('1b. and each leader\'s total row reads in the page\'s language alone', rows0.some(r => r.kind === 'sub') && rows0.filter(r => r.kind === 'sub').every(r => /^TOTAL — /.test(r.raw) && !/JUMLA/.test(r.raw)), JSON.stringify(rows0.filter(r => r.kind === 'sub').map(r => r.raw)));
  totalAt0 = rows0.length ? rows0[rows0.length - 1].cells.join('|') : '';
  model.rows = rows0.filter(r => r.kind !== 'total').map(r => figOf(colFig, r));
  await shot(page, COLBOARD, 'orodha-before.png');
});

// ---- 2. every column, twice
await section('2. every column, twice', async () => {
  const bad = [];
  for (const key of ['pct', 'uncol', 'd_J3', 'd_AL', 'd_IJ', 'leader', 'team']) {
    for (let click = 1; click <= 2; click++) {
      try { await clickHeader(page, COLBOARD, key); } catch (e) { bad.push(String(e.message)); break; }
      if (state.key === key) state.asc = !state.asc; else { state.key = key; state.asc = false; }
      const rows = await readBoard(page, COLBOARD);
      const label = key + (state.asc ? ' asc' : ' desc');
      bad.push(...shapeProblems(rows, label));
      const want = modelOrder(model.rows, compare(key, state.asc ? 1 : -1));
      const got = rows.filter(r => r.kind !== 'total').map(r => figOf(colFig, r));
      if (!(want.length === got.length && want.every((w, i) => w === got[i]))) bad.push(label + ': the order is not the model\'s: ' + got.map(said).join(',') + ' <> ' + want.map(said).join(','));
      if (rows.length && rows[rows.length - 1].cells.join('|') !== totalAt0) bad.push(label + ': the grand total row changed');
      model.rows = got;
    }
  }
  check('2. a click on each of the seven columns, twice: every JUMLA row closes its own leader\'s teams, the blocks and the teams are in the model\'s order, the total stays last and the row numbers run 1 to n', bad.length === 0, bad.slice(0, 6).join(' | '));
  await shot(page, COLBOARD, 'orodha-after.png');
});

// ---- 3. one known click, the whole table worked out by hand
await section('3. by percentage, the whole table', async () => {
  await clickHeader(page, COLBOARD, 'pct');      // a column other than the last one clicked: the first click is best first
  const afterPct = await readBoard(page, COLBOARD);
  state.key = 'pct'; state.asc = false;
  model.rows = afterPct.filter(r => r.kind !== 'total').map(r => figOf(colFig, r));
  await shot(page, COLBOARD, 'orodha-by-pct.png');
  check('3. by percentage, best first, the whole table is exactly this: Bakari\'s block (75), Asha\'s (61.7), Omari\'s (20), each with its teams best first and its JUMLA row last, the total under all',
    JSON.stringify(sig(afterPct)) === JSON.stringify([
      'team:BAKARI M/HIMO', 'sub:JUMLA — BAKARI M/',
      'team:ASHA L/TEMEKE', 'team:ASHA L/MBAGALA', 'team:ASHA L/KIBAHA', 'sub:JUMLA — ASHA L/',
      'team:OMARI S/TANDIKA', 'team:OMARI S/BUNDA', 'sub:JUMLA — OMARI S/',
      'total:TOTAL/']), JSON.stringify(sig(afterPct)));
});

// ---- 4. the recovery table, with its amounts
await section('4. the recovery table', async () => {
  const rbad = []; let rstate = { key: null, asc: false };
  let rmodel = (await readBoard(page, RECBOARD)).filter(r => r.kind !== 'total').map(r => figOf(recFig, r));
  for (const key of ['recovered', 'uncol', 'pct', 'd_AL', 'a_J1', 'a_J2', 'leader']) {
    for (let click = 1; click <= 2; click++) {
      try { await clickHeader(page, RECBOARD, key); } catch (e) { rbad.push(String(e.message)); break; }
      if (rstate.key === key) rstate.asc = !rstate.asc; else { rstate = { key, asc: false }; }
      const rows = await readBoard(page, RECBOARD);
      const label = 'rec ' + key + (rstate.asc ? ' asc' : ' desc');
      rbad.push(...shapeProblems(rows, label));
      const want = modelOrder(rmodel, compare(key, rstate.asc ? 1 : -1));
      const got = rows.filter(r => r.kind !== 'total').map(r => figOf(recFig, r));
      if (!(want.length === got.length && want.every((w, i) => w === got[i]))) rbad.push(label + ': the order is not the model\'s: ' + got.map(said).join(',') + ' <> ' + want.map(said).join(','));
      rmodel = got;
    }
  }
  check('4. the recovery table (money, percentage and amount columns) keeps its blocks and the model\'s order on every click', rbad.length === 0, rbad.slice(0, 6).join(' | '));
});

// ---- 5. a board with no JUMLA rows sorts as it always did
await section('5. a board with no JUMLA rows', async () => {
  const names = () => page.$$eval('#lr_recovery tbody tr:not(.totrow)', trs => trs.map(tr => tr.children[1].textContent.trim()));
  const plainBefore = await names();
  await clickHeader(page, 'lr_recovery', 'recovered'); const plainDesc = await names();
  await clickHeader(page, 'lr_recovery', 'recovered'); const plainAsc = await names();
  check('5. the team distribution board (no JUMLA rows) is sorted as ever: recovered, best first, then the other way',
    JSON.stringify(plainBefore) === JSON.stringify(['JUMA G', 'ASMA K', 'NURU P', 'OMARI S']) && JSON.stringify(plainDesc) === JSON.stringify(['JUMA G', 'NURU P', 'ASMA K', 'OMARI S'])
    && JSON.stringify(plainAsc) === JSON.stringify(['OMARI S', 'ASMA K', 'NURU P', 'JUMA G']), JSON.stringify([plainBefore, plainDesc, plainAsc]));
});

// ---- 6. the download follows the screen
await section('6. the download follows the screen', async () => {
  await clickHeader(page, COLBOARD, 'uncol');
  const shown = (await readBoard(page, COLBOARD)).filter(r => r.kind !== 'total').map(r => r.leader + '|' + r.team);
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.click('button[data-csv="' + COLBOARD + '"]', { timeout: 5000 })]);
  let csvOrder = null;
  if (dl) {
    const f = await dl.path();
    const text = fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '');
    csvOrder = text.split(/\r?\n/).slice(1).filter(Boolean).map(l => { const c = l.match(/"((?:[^"]|"")*)"/g).map(x => x.slice(1, -1).replace(/""/g, '"')); return c[1].replace(/^TOTAL — /, 'JUMLA — ') + '|' + c[2]; });
  }
  /* the file's own shape, worked out from the file alone: a JUMLA row is the row whose first cell begins with the word, and the rows above it since the last JUMLA row are its leader's */
  const csvShape = list => {
    const out = []; let cur = [];
    for (const s of list) {
      const leader = s.split('|')[0];
      if (/^JUMLA — /.test(leader)) {
        const name = leader.replace(/^JUMLA — /, '');
        if (!cur.length) out.push(leader + ' has no team rows above it');
        for (const t of cur) if (t.split('|')[0] !== name) out.push(t + ' stands above ' + leader);
        cur = [];
      } else cur.push(s);
    }
    if (cur.length) out.push('team rows after the last JUMLA row: ' + cur.join(','));
    return out;
  };
  const problems = csvOrder === null ? ['no file came'] : csvShape(csvOrder);
  check('6. the CSV of the sorted table lists the rows in the order on the screen, each JUMLA row still under its own teams',
    csvOrder !== null && JSON.stringify(csvOrder) === JSON.stringify(shown) && problems.length === 0, problems.slice(0, 4).join(' | ') + ' ' + JSON.stringify([shown, csvOrder]));
});

// ---- 7. the ticks, from the module
const boardIds = () => page.$$eval('#lrSegs .card', cs => cs.map(c => c.id));
await section('7a. unticking and ticking a role', async () => {
  const before = await boardIds();
  await page.uncheck('input.lrR[value="recovery"]'); await page.waitForTimeout(150);
  const afterUntick = await boardIds();
  await page.check('input.lrR[value="recovery"]'); await page.waitForTimeout(150);
  const afterTick = await boardIds();
  const backAsMade = (await readBoard(page, RECBOARD)).map(r => r.kind + ':' + r.leader + '/' + r.team);
  check('7a. unticking a role takes its table away and ticking brings it back, as the answer made it (the sort is not carried over)',
    before.includes(RECBOARD) && !afterUntick.includes(RECBOARD) && afterUntick.includes(COLBOARD) && afterTick.includes(RECBOARD)
    && backAsMade[0] === 'team:JUMA G/HIMO' && backAsMade[2] === 'sub:JUMLA — JUMA G/', JSON.stringify([before, afterUntick, afterTick, backAsMade.slice(0, 3)]));
});
await section('7b. what was ticked is remembered', async () => {
  await page.uncheck('input.lrM[value="rec"]'); await page.waitForTimeout(150);
  const noRec = await boardIds();
  const remembered = await page.evaluate(() => { try { return [localStorage.getItem('hopeLrM'), localStorage.getItem('hopeLrR')]; } catch (e) { return null; } });
  await page.reload(); await page.waitForTimeout(300);
  await page.evaluate(m => { S.code = 'ADM'; start(m); }, { name: 'THE ADMIN', role: 'ADMIN', teams: null, teamCount: null, tabs: ['dashboard', 'weekly', 'reports', 'settings'],
    can: { dashboard: true, weekly: true, reports: true, upload: false, admin: true }, ui: { presentSeconds: 30, refreshSeconds: 600, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 } });
  await page.waitForTimeout(3600);
  await page.evaluate(() => go('reports')); await page.waitForSelector('#view .bar', { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(500);
  const afterReload = await boardIds();
  check('7b. a report type unticked stays unticked after a reload (what was ticked is remembered on the device)',
    !noRec.includes(RECBOARD) && noRec.includes(COLBOARD) && !!remembered && remembered[0] === 'col' && !afterReload.includes(RECBOARD) && afterReload.includes(COLBOARD), JSON.stringify([noRec, remembered, afterReload]));
});
await page.close();

check('8. no script error anywhere', errs.length === 0, errs.join(' | '));
await browser.close();
srv.close();
console.log(ok.map(x => 'PASS ' + x).join('\n'));
if (fail.length) { console.log(fail.map(x => 'FAIL ' + x).join('\n')); process.exit(1); }
console.log('\n' + ok.length + ' points pass');
