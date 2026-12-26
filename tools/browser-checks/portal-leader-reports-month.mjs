/* Leader Reports' new monthly fold (handbook Part 236), in the REAL public/app.html + public/mod/reports.js,
   in a real browser, against a stub /api/portal: that the real fold_()/board()/kpi() wiring -- not an
   isolated copy of the markup-builder functions run on hand-built data -- really renders a closed-by-default
   "Mwezi / Monthly" section with figures genuinely different from today's own boards above it, the same
   role-grouped table shape (Teams/Initial/Current/Recovered/Progress %/Cleared/Which teams: the list last since 26 Dec 2026), the write-off
   note worded the same way the "Current arrears" tile's note already is, and the "no deck yet" sentence
   when the month has no pair to compare.

     "Infact at leaders report it should be today, week and monthly" -- the owner, 15 Dec 2026.
     Answered via AskUserQuestion: "Same as today's performance, over a month" (handbook Part 236).

   What a source-only test (test/pages.test.mjs) and the server-side unit tests (test/portal.test.mjs) cannot
   say: that the REAL page, asked to draw Leader Reports, really keeps the new fold CLOSED until clicked
   (the same remembered-open/closed <details> every other fold on this screen uses); that fold_()'s own
   chip text really shows the month and its two dates; that board()'s own plumbing renders a THIRD set of
   role tables (lrm_recovery, lrm_manager, ...) alongside the existing lr_* (today) ones, with their own,
   different figures, not the week's re-labelled; and that the Teams column is never added across roles.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-leader-reports-month.mjs

   CHROME overrides the browser path. Exit code 0 = everything passed. */
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const APP = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');

const MON = '2026-12-14';   // this week's own Monday

/* Today's own boards (teamProgress) stay small and uninteresting -- the point of this check is the
   monthly fold, so the week figures below are deliberately unlike the month's own. */
function leaderReportsFor(weekOf, { noMonth } = {}) {
  const shown = weekOf || MON;
  const common = {
    ok: true, weekday: 'FRI', date: shown, paired: true,
    weekOf: shown, weekEnd: shown, asOfDate: MON,
    pastWeek: shown < MON, weekRequested: shown, weekFuture: shown > MON,
    note: '', rows: [
      { team: 'STRONG TEAM', initArrears: 100000, curArrears: 80000, recovered: 20000, cleared: 0,
        progress: 20, recovery: 'JUMA G', manager: 'BOSS' },
    ],
    sections: [
      { role: 'recovery', label: 'RECOVERY', unstaffed: 0,
        rows: [{ leader: 'JUMA G', teams: 1, teamList: 'STRONG TEAM', initArrears: 100000, curArrears: 80000, recovered: 20000, progress: 20, cleared: 0 }],
        totals: { teams: 1, initArrears: 100000, curArrears: 80000, recovered: 20000, progress: 20, cleared: 0 } },
      { role: 'manager', label: 'MANAGER', unstaffed: 0,
        rows: [{ leader: 'BOSS', teams: 1, teamList: 'STRONG TEAM', initArrears: 100000, curArrears: 80000, recovered: 20000, progress: 20, cleared: 0 }],
        totals: { teams: 1, initArrears: 100000, curArrears: 80000, recovered: 20000, progress: 20, cleared: 0 } },
    ],
    totals: { teams: 1, initArrears: 100000, curArrears: 80000, recovered: 20000, writtenOff: 0, writtenOffN: 0 },
    segments: [], segDays: {},
  };
  if (noMonth) {
    return { ...common, month: '2026-11', monthStart: '2026-11-01', monthEnd: '2026-11-01',
      monthIniDate: null, monthCurDate: null, monthPaired: false,
      monthNote: 'Hakuna deki la tarehe 1 ya mwezi huu (2026-11-01) bado / no deck on the 1st of this month '
        + 'yet -- Recovered shows 0 rather than a whole-book figure.',
      monthRows: [], monthSections: [], monthTotals: { teams: 0, initArrears: 0, curArrears: 0, recovered: 0, writtenOff: 0, writtenOffN: 0 } };
  }
  // The month's own figures -- a DIFFERENT team population and DIFFERENT numbers from the week
  // above, and a confirmed write-off on WEAK TEAM, so the note and the KPI tile both have
  // something real to say.
  return { ...common,
    month: '2026-12', monthStart: '2026-12-01', monthEnd: '2026-12-14', monthIniDate: '2026-12-01', monthCurDate: '2026-12-10',
    monthPaired: true, monthNote: '',
    monthRows: [
      { team: 'STRONG TEAM', initArrears: 900000, curArrears: 300000, recovered: 600000, cleared: 2, progress: 66.7 },
      { team: 'WEAK TEAM', initArrears: 500000, curArrears: 450000, recovered: 50000, cleared: 0, progress: 10,
        writtenOff: 120000, writtenOffN: 3 },
    ],
    monthSections: [
      { role: 'recovery', label: 'RECOVERY', unstaffed: 1,
        rows: [
          { leader: 'JUMA G', teams: 1, teamList: 'STRONG TEAM', initArrears: 900000, curArrears: 300000, recovered: 600000, progress: 66.7, cleared: 2 },
          { leader: '(unassigned)', teams: 1, teamList: 'WEAK TEAM', initArrears: 500000, curArrears: 450000, recovered: 50000, progress: 10, cleared: 0 },
        ],
        totals: { teams: 2, initArrears: 1400000, curArrears: 750000, recovered: 650000, progress: 46.4, cleared: 2 } },
      { role: 'manager', label: 'MANAGER', unstaffed: 0,
        rows: [{ leader: 'BOSS', teams: 2, teamList: 'STRONG TEAM, WEAK TEAM', initArrears: 1400000, curArrears: 750000, recovered: 650000, progress: 46.4, cleared: 2 }],
        totals: { teams: 2, initArrears: 1400000, curArrears: 750000, recovered: 650000, progress: 46.4, cleared: 2 } },
    ],
    monthTotals: { teams: 2, initArrears: 1400000, curArrears: 750000, recovered: 650000, writtenOff: 120000, writtenOffN: 3 } };
}

function answer(fn, args) {
  if (fn === 'leaderReports') return leaderReportsFor((args || {}).weekOf, { noMonth: (args || {}).weekOf === '2026-11-16' });
  if (fn === 'notifications') return { ok: true, unseen: 0, seenAt: '', items: [] };
  if (fn === 'settings') return { ok: true, rows: [] };
  return { ok: true, rows: [] };
}
const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/' || u.pathname.startsWith('/app') || u.pathname === '/dashboard') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(APP); return; }
  if (u.pathname.startsWith('/mod/')) {
    const f = path.join(ROOT, 'public', u.pathname);
    if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(fs.readFileSync(f)); return; }
  }
  if (u.pathname === '/api/me') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, build: null })); return; }
  if (u.pathname === '/api/call') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true })); return; }
  if (u.pathname === '/api/portal') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', () => {
      const { fn, args } = JSON.parse(b || '{}');
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(answer(fn, args)));
    });
    return;
  }
  res.writeHead(404); res.end('');
});
await new Promise(r => srv.listen(0, r));
const base = 'http://127.0.0.1:' + srv.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + extra : ''));
const BENIGN = /favicon|status of 404|ERR_FAILED|brand/;

async function open() {
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  await page.goto(base + '/');
  const ADMIN = { name: 'THE ADMIN', role: 'ADMIN', teams: null, teamCount: null,
    tabs: ['dashboard', 'weekly', 'reports', 'settings'], can: { dashboard: true, weekly: true, reports: true, upload: false, admin: true },
    ui: { presentSeconds: 30, refreshSeconds: 600, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 } };
  await page.evaluate(m => { S.code = 'ADM'; start(m); }, ADMIN);
  await page.waitForTimeout(500);
  await page.evaluate(() => go('reports'));
  await page.waitForSelector('#view .bar', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
  return page;
}

// --- 1. the fold exists, closed by default, with the month and its two dates on its own chip.
const page = await open();
const foldSummary = () => page.$eval('#view details.fold summary', el => el.textContent || '').catch(() => '');
let chip = await page.$$eval('#view details.fold summary', els => els.map(e => e.textContent || ''));
const monthChip = chip.find(t => /Mwezi \/ Monthly/.test(t));
check('the monthly fold is on the page, with its own chip', !!monthChip, JSON.stringify(chip));
check('the chip names the month and the two dates it compares', !!monthChip && /2026-12/.test(monthChip) && /2026-12-01/.test(monthChip) && /2026-12-10/.test(monthChip), monthChip);
const monthDetails = await page.$$('#view details.fold');
let monthDetailsEl = null;
for (const d of monthDetails) { const t = await d.$eval('summary', s => s.textContent || ''); if (/Mwezi \/ Monthly/.test(t)) { monthDetailsEl = d; break; } }
check('found the monthly <details> element to open', monthDetailsEl !== null);
const isOpen = monthDetailsEl ? await monthDetailsEl.evaluate(el => el.open) : null;
check('closed by default -- the same remembered-open/closed rule every other fold on this screen follows', isOpen === false, String(isOpen));

// --- 2. open it, and the KPI row + the role boards render with the MONTH's own figures.
// (a break that drops the fold entirely leaves monthDetailsEl null -- never crash the script
// over that, or every later point reads as "could not be built" instead of a named FAIL.)
if (monthDetailsEl) await monthDetailsEl.$eval('summary', s => s.click());
await page.waitForTimeout(300);
const kpis = await page.$$eval('#view details.fold', (details) => {
  for (const d of details) if (/Mwezi \/ Monthly/.test(d.querySelector('summary').textContent || '')) {
    const k = d.querySelector('.kpis'); return k ? k.textContent : null;
  }
  return null;
});
check('the Initial arrears KPI shows the MONTH\'s own 1,400,000, not the week\'s 100,000', /1,400,000/.test(kpis || ''), kpis);
check('and the week\'s own figures are not bleeding into it', !/\b100,000\b/.test((kpis || '').replace(/1,400,000|900,000/g, '')), kpis);
check('the Current arrears tile says what the confirmed write-off left out (120,000 over 3)',
  /120,000/.test(kpis || '') && /\b3\b/.test(kpis || ''), kpis);

const recBoard = await page.$('#lrm_recovery');
check('the month\'s own By RECOVERY board renders, a distinct element from today\'s lr_recovery', recBoard !== null);
if (recBoard) {
  const t = await recBoard.evaluate(el => el.textContent || '');
  check('names JUMA G under the month\'s own figures (600,000 recovered)', t.includes('JUMA G') && /600,000/.test(t), t.slice(0, 300));
  check('and the unstaffed team too, as "(unassigned)" -- nothing confirmed-written-off is silently dropped from view', t.includes('(unassigned)'), t.slice(0, 300));
}
const mgrBoard = await page.$('#lrm_manager');
check('the month\'s own By MANAGER board renders too, grouping both teams under BOSS', mgrBoard !== null);
if (mgrBoard) {
  const t = await mgrBoard.evaluate(el => el.textContent || '');
  check('BOSS holds both teams this month, not just the one on today\'s own board', t.includes('BOSS') && /1,400,000/.test(t), t.slice(0, 300));
}
if (recBoard) {
  const totRow = await recBoard.$$eval('table tbody tr', trs => trs.filter(tr => tr.classList.contains('totrow')).map(tr => tr.textContent));
  check('a total row is never a sum of "Teams" across roles -- each section totals its OWN role\'s teams', !totRow.some(t2 => /\b4\b/.test(t2)), JSON.stringify(totRow));
}
await page.close();

// --- 3. a month with no pair yet: the "no deck on the 1st" sentence, the figures held at zero, no board.
const page2 = await open();
await page2.evaluate(() => go('reports', { weekOf: '2026-11-16' }));
await page2.waitForSelector('#view .bar', { timeout: 8000 }).catch(() => {});
await page2.waitForTimeout(500);
const details2 = await page2.$$('#view details.fold');
let noteDetails = null;
for (const d of details2) { const t = await d.$eval('summary', s => s.textContent || ''); if (/Mwezi \/ Monthly/.test(t)) { noteDetails = d; break; } }
check('the monthly fold still renders for an unpaired month', noteDetails !== null);
if (noteDetails) {
  await noteDetails.$eval('summary', s => s.click());
  await page2.waitForTimeout(300);
  const t = await noteDetails.evaluate(el => el.textContent || '');
  check('says plainly there is no deck on the 1st yet, never a blank page with no reason', /no deck on the 1st of this month/.test(t), t.slice(0, 400));
  check('no role board drawn when there is nothing to group', (await page2.$('#lrm_recovery')) === null);
}
await page2.close();

check('no script error anywhere', errs.length === 0, errs.join(' | '));
await browser.close();
srv.close();
console.log(ok.map(x => 'PASS ' + x).join('\n'));
if (fail.length) { console.log(fail.map(x => 'FAIL ' + x).join('\n')); process.exit(1); }
console.log('\n' + ok.length + ' points pass');
