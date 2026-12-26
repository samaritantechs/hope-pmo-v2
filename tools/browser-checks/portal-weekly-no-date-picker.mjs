/* Weekly Report's week bar, in the REAL public/app.html, in a real browser, against a stub /api/portal: the
   native date field is gone, and the step arrows, the chip and "back to this week" still carry
   current/previous/next on their own. It also covers red cells below average (Part 233): that
   the REAL board() + tableSimple() wiring, not an isolated copy of the colour functions, really
   paints a Team name's own <td> red alongside its board's percentage, and really leaves Branch
   and a team above the line uncoloured. And PMO collection officers joining the leader boards
   (Part 234): that the real weeklyLeaderBoards(d), fed server-shaped data, really renders an
   eighth board on screen, titled plainly rather than by its bare key. And the credit analysts'
   own monthly progress table (Part 235): that the real weeklyCreditMonthly(d), fed server-shaped
   data, really renders a board with one money column a week and an HONEST grand total -- the
   real board()/autoTotals()/fillPctTotals() wiring summing the real per-row week-target fields,
   not a percentage averaged across analysts who may hold a different number of teams each.

     "switchable week (current/previous/next, Mon-Sun, no date picker)" -- item 13 of the 12 Dec 2026
     standing order (handbook Part 232).
     "team names column or officers names column below gen average should be on red" -- the same
     order's earlier words, quoted again at app.html:2494 -- the rule behind red cells below
     average (handbook Part 233).

   What a source-only test (test/pages.test.mjs) cannot say: that the REAL page, asked to draw Weekly
   Report, really omits <input type="date"> from the rendered DOM rather than merely from the regex's
   idea of the source; that the arrows still WORK (a click still moves the week, with no input to
   lean on); and that board()'s own plumbing -- not a hand-built cols/rows array run against the
   colour functions in isolation, which is all pages.test.mjs's unit test can do -- really applies
   avgKey's verdict to the right <td> on the real, rendered table. That the shared weekBar() keeps
   its native date field on every OTHER screen is proved there instead, exhaustively, by counting
   every call site across the whole app rather than by spot-checking one more of them here --
   pages.test.mjs's own job, not this one's.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-weekly-no-date-picker.mjs

   CHROME overrides the browser path. Exit code 0 = everything passed. */
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const APP = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');

/* THE STAND-IN "THIS WEEK" THE ADMIN OPENS ON is the Monday of the REAL week, worked out the way the page's own today() and mondayOf() do (East
   Africa time): the page steps the week from its own clock when no week was chosen, so a Monday written into this file goes stale the day the
   week turns and every arrow check after it fails for the wrong reason. (It was '2026-12-14' until 21 Dec 2026, when exactly that happened.) */
const mondayKey = key => { const d = new Date(key + 'T09:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
const TODAY_MONDAY = mondayKey(new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10));
const PREV_MONDAY = (() => { const d = new Date(TODAY_MONDAY + 'T09:00:00Z'); d.setUTCDate(d.getUTCDate() - 7); return d.toISOString().slice(0, 10); })();
function weeklyFor(weekOf) {
  const shown = weekOf || TODAY_MONDAY;
  return {
    ok: true, recoveryNote: '',
    weekOf: shown, weekRequested: shown, weekEnd: shown, weekEndDate: shown,
    pastWeek: shown < TODAY_MONDAY, weekFuture: shown > TODAY_MONDAY, asOfDate: TODAY_MONDAY,
    hasMonday: true, hasWeekEnd: true, teamCount: 2, perTarget: 1000000,
    totals: { expected: 1000000, collected: 800000, uncollected: 200000, recovered: 150000, recoveredToday: 50000,
              received: 900000, salesAmount: 500000, salesCount: 3, isCurrentWeek: shown === TODAY_MONDAY },
    // The JUMLA floor for salesPct is 50 -- below sales' own 100% target either way, so
    // neither team can go green, but ABOVE it is still "not red" and BELOW it is.
    teamTotals: { companyTarget: 2000000, sales: 500000, salesPct: 50, c16: 2, cleared: 1, reduced: 1, bad: 0,
                  stat: 0, success: 50, expected: 1000000, collected: 800000, adjusted: 0, uncollected: 200000,
                  collPct: 80, recovered: 150000, recToday: 50000, recPct: 75, mondayDebt: 300000, curDebt: 250000,
                  debtDelta: -50000, writtenOff: 0, writtenOffN: 0 },
    teams: [
      { branch: 'B1', team: 'STRONG TEAM', sales: 700000, salesN: 5, salesPct: 90, c16: 1, cleared: 0, reduced: 1, bad: 0, stat: 0, success: 50,
        expected: 500000, collected: 450000, uncollected: 50000, recovered: 40000 },
      { branch: 'B2', team: 'WEAK TEAM', sales: 300000, salesN: 2, salesPct: 30, c16: 1, cleared: 0, reduced: 0, bad: 1, stat: 0, success: 50,
        expected: 500000, collected: 350000, uncollected: 150000, recovered: 110000 },
    ],
    days: [],
    // PMO COLLECTION OFFICERS (handbook Part 234, item 13's "eight sub-reports"): the one leader
    // role that lives on the access code rather than a sheet column, now resolved server-side
    // and landed here as a plain string, exactly like the other seven leadCols could be.
    // The GMO column rides beside it (handbook Part 260): two GMOs, one a team, so the board has two rows to rank.
    leadCols: ['gmo', 'collection'],
    teamRows: [
      { team: 'STRONG TEAM', gmo: 'GMO STRONG', collection: 'HAPPY PMO' },
      { team: 'WEAK TEAM', gmo: 'GMO WEAK', collection: 'HAPPY PMO' },
    ],
    // CREDIT ANALYSTS' MONTHLY PROGRESS (handbook Part 235): two analysts holding a DIFFERENT
    // number of teams, deliberately, so the grand total's own % column can only be told apart
    // from a naive average of the two rows' own percentages (62% and 3%, averaging 32%) by
    // actually summing the real per-row target fields (17.5% -- a 3-team analyst's own target
    // is three times the 1-team one's, so the mean of the two percentages is not the ratio of
    // the sums, and only the real `from` mechanism gets the second number).
    creditMonthly: {
      monthStart: '2026-12-01', weeks: ['2026-11-30', '2026-12-07', '2026-12-14'],
      rows: [
        { analyst: 'ANALYST A', teams: 1, weekTarget: 2000000, monthTarget: 6000000,
          w0: 1000000, w1: 1500000, w2: 1200000, total: 3700000, totalPct: 61.7 },
        { analyst: '(unassigned)', teams: 3, weekTarget: 6000000, monthTarget: 18000000,
          w0: 200000, w1: 0, w2: 300000, total: 500000, totalPct: 2.8 },
      ],
    },
    segments: null, segMetrics: [], segRoles: [],
  };
}

function answer(fn, args) {
  if (fn === 'weekly') return weeklyFor((args || {}).weekOf);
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

async function open(beforeGoto) {
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  if (beforeGoto) await beforeGoto(page);
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  await page.goto(base + '/');
  const ADMIN = { name: 'THE ADMIN', role: 'ADMIN', teams: null, teamCount: null,
    tabs: ['dashboard', 'weekly', 'settings'], can: { dashboard: true, weekly: true, upload: false, admin: true },
    ui: { presentSeconds: 30, refreshSeconds: 600, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 } };
  await page.evaluate(m => { S.code = 'ADM'; start(m); }, ADMIN);
  await page.waitForTimeout(500);
  await page.evaluate(() => go('weekly'));
  await page.waitForSelector('#view .bar', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
  return page;
}
const barText = page => page.evaluate(() => (document.querySelector('#view .bar') || {}).textContent || '');

// --- 1. the native date field is gone; the arrows, the chip and "back to this week" are not.
const page = await open();
check('no native date input anywhere on the screen', (await page.$('#view input[type="date"]')) === null);
check('the chosen Monday still shows, as plain text', (await barText(page)).includes(TODAY_MONDAY));
check('the previous-week arrow is there', (await page.$('#view [data-week-step="-1"]')) !== null);
check('the next-week arrow is there', (await page.$('#view [data-week-step="1"]')) !== null);
check('the week label still says which day it counts from', /Week starting Monday/.test(await barText(page)));

// --- 2. the arrow still moves the week with no input to lean on
await page.click('#view [data-week-step="-1"]');
await page.waitForTimeout(500);
let afterStep = await barText(page);
check('clicking back a week moves to the week before (no input, but the step still works)', afterStep.includes(PREV_MONDAY), afterStep.slice(0, 160));
check('and it is now flagged a past week, with the "back to this week" jump offered', /Rudi wiki hii \/ Back to this week/.test(afterStep));

// --- 3. "back to this week" is the third word of current/previous/next, with no input needed to get there either
await page.click('#view [data-week-set=""]');
await page.waitForTimeout(500);
afterStep = await barText(page);
check('"back to this week" returns to the admin\'s own Monday', afterStep.includes(TODAY_MONDAY) && !afterStep.includes(PREV_MONDAY), afterStep.slice(0, 160));

// --- 4. RED CELLS BELOW AVERAGE (Part 233): the real board()/tableSimple wiring, on the real
// rendered #wSales table -- not an isolated copy of the colour functions run on hand-built data.
const salesRows = () => page.$$eval('#wSales table tbody tr', trs => trs
  .filter(tr => !tr.classList.contains('totrow'))
  .map(tr => {
    const tds = [...tr.querySelectorAll('td')];
    return { branchCls: tds[1] && tds[1].className, teamCls: tds[2] && tds[2].className,
             salesPctCls: tds[4] && tds[4].className, text: tr.textContent };
  }));
const rows4 = await salesRows();
const strong = rows4.find(r => /STRONG TEAM/.test(r.text));
const weak = rows4.find(r => /WEAK TEAM/.test(r.text));
check('the weaker team\'s own percentage cell is red (90% real cells found)', rows4.length === 2, JSON.stringify(rows4));
check('STRONG TEAM (90%, above the 50% JUMLA floor) is NOT painted red on its percentage', strong && !/bad/.test(strong.salesPctCls || ''), JSON.stringify(strong));
check('STRONG TEAM\'s own name is not painted either -- only WHO is below the line is marked', strong && !/bad/.test(strong.teamCls || ''), JSON.stringify(strong));
check('WEAK TEAM (30%, below the 50% JUMLA floor) IS painted red on its own percentage', weak && /bad/.test(weak.salesPctCls || ''), JSON.stringify(weak));
check('and WEAK TEAM\'s own name turns red WITH it -- avgKey, wired through the real board() call', weak && /bad/.test(weak.teamCls || ''), JSON.stringify(weak));
check('Branch stays uncoloured on both rows, whatever the percentage does', [strong, weak].every(r => r && !/bad/.test(r.branchCls || '') && !/good/.test(r.branchCls || '')), JSON.stringify([strong, weak]));

const legendText = await page.evaluate(() => (document.querySelector('#view') || {}).textContent || '');
check('the new legend explains the rule, in Swahili', legendText.includes('jina la Timu linakuwa nyekundu pamoja na asilimia'));
check('and in English', legendText.includes('The Team name turns red along with that board’s own percentage'));
check('and says plainly it is scoped to the viewer\'s own teams, never the whole company', legendText.includes('not the whole company'));

// --- 5. PMO COLLECTION OFFICERS (Part 234): the eighth leader board, real-rendered, not a
// stand-in -- both teams here share one PMO code's own name, so this is one grouped row.
const pmoBoard = await page.$('#wl_collection');
check('an eighth board renders for the PMO collection role', pmoBoard !== null);
if (pmoBoard) {
  const pmoText = await pmoBoard.evaluate(el => el.textContent || '');
  check('titled plainly, not the bare key', pmoText.includes('Kwa PMO COL / By PMO COL'), pmoText.slice(0, 200));
  check('the one named officer holds both teams, grouped under one row', pmoText.includes('HAPPY PMO'), pmoText.slice(0, 400));
  // STRONG 450000/500000=90%, WEAK 350000/500000=70% individually, but grouped under one
  // name this is ONE row -- combined 800000/1000000 = 80% -- so the mean of one row is 80%.
  check('the subtitle states the mean figure, worded as an average of those named', /avg of those named: Col 80%/.test(pmoText), pmoText.slice(0, 400));
}

// --- 6. CREDIT ANALYSTS' MONTHLY PROGRESS (Part 235): a NEW, real-rendered board, one money
// column per week, an honest grand total summed from the real per-row target fields.
const creditBoard = await page.$('#wCreditMonth');
check('the credit analysts\' monthly table renders', creditBoard !== null);
if (creditBoard) {
  const creditText = await creditBoard.evaluate(el => el.textContent || '');
  check('titled plainly', creditText.includes('Credit analysts') && creditText.includes('monthly progress'), creditText.slice(0, 200));
  check('each week column is headed by its own Monday', /2026-11-30/.test(creditText) && /2026-12-07/.test(creditText) && /2026-12-14/.test(creditText), creditText.slice(0, 400));
  check('both analysts are named, the unassigned bucket included -- a real sale is never dropped', creditText.includes('ANALYST A') && creditText.includes('(unassigned)'), creditText.slice(0, 400));
  const creditCells = await page.$$eval('#wCreditMonth table tbody tr', trs => trs.map(tr =>
    ({ isTotal: tr.classList.contains('totrow'), cells: [...tr.querySelectorAll('td')].map(td => td.textContent) })));
  const totRow = creditCells.find(r => r.isTotal);
  check('the week columns of the grand total are summed plainly (1,000,000 + 200,000)',
    totRow && totRow.cells.some(c => /1,200,000/.test(c)), JSON.stringify(totRow));
  // 3,700,000 + 500,000 = 4,200,000 over 6,000,000 + 18,000,000 = 24,000,000 -- 17.5%, which
  // pct()'s own whole-number display rounds to 18% (the same rounding every other percentage
  // column on this screen already shows). The naive mean of 61.7% and 2.8% is 32.25%, which
  // would display as 32% -- a genuinely different number, because the second analyst's own
  // target is three times the first's. Only the real `from` mechanism, summing the real
  // target fields, gets 18%.
  check('the grand total\'s own % column is the HONEST ratio of sums (18%), not a naive average of the rows (32%)',
    totRow && totRow.cells.some(c => /\b18%/.test(c)) && !totRow.cells.some(c => /32%|~/.test(c)), JSON.stringify(totRow));
  check('Teams is never added across analysts -- a count of each one\'s own load, not a whole',
    totRow && !totRow.cells.some(c => /^\s*4\s*$/.test(c)), JSON.stringify(totRow));
}
// --- 7. BOARDS BY LEADER ROLE, EACH ROLE ON ITS OWN MEASURES (Part 260): a real-rendered GMO board from the new module, fetched beside the answer.
const gmoBoard = await page.$('#wl_gmo');
check('a board for the GMO renders (the role module was fetched beside the weekly answer)', gmoBoard !== null);
if (gmoBoard) {
  const heads = await gmoBoard.$$eval('thead th', ths => ths.map(t => t.textContent.replace(/[\u2191\u2193]/g, '').trim()));
  check('its columns are the GMO\'s own measures: loans, sales, target, Sales %, then collection and recovery beside them, and WHICH teams last (handbook Part 326)',
    JSON.stringify(heads) === JSON.stringify(['S/N', 'GMO', 'Teams', 'Loans', 'Sales', 'Target', 'Sales %', 'Collection %', 'Recovery %', 'Which teams']), JSON.stringify(heads));
  const gmoRows = await gmoBoard.$$eval('tbody tr', trs => trs.map(tr => ({ isTotal: tr.classList.contains('totrow'),
    nameCls: (tr.querySelectorAll('td')[1] || {}).className, cells: [...tr.querySelectorAll('td')].map(td => td.textContent.trim()) })));
  const people = gmoRows.filter(r => !r.isTotal), tot = gmoRows.find(r => r.isTotal);
  check('ranked best Sales % first: the stronger GMO above the weaker', people.length === 2 && /GMO STRONG/.test(people[0].cells[1]) && /GMO WEAK/.test(people[1].cells[1]), JSON.stringify(people));
  // 700,000 of 1,000,000 is 70% and 300,000 of 1,000,000 is 30%; together 1,000,000 of 2,000,000 is 50% -- not the 50% that happens to equal a mean here,
  // so the loans (5 + 2 = 7) and the money are what show the total is summed, not averaged.
  check('the weaker GMO\'s own NAME is red (30% is below the board\'s 50% total row), the stronger one\'s is not',
    people.length === 2 && /bad/.test(people[1].nameCls || '') && !/bad/.test(people[0].nameCls || ''), JSON.stringify(people.map(p => p.nameCls)));
  check('the total row adds the loans (7) and the sales (1,000,000) and gives the HONEST Sales % of the sums (50%)',
    tot && tot.cells.includes('7') && tot.cells.some(c => /1,000,000/.test(c)) && tot.cells.some(c => /\b50%/.test(c)), JSON.stringify(tot));
  const gmoText = await gmoBoard.evaluate(el => el.textContent || '');
  check('the subtitle says what the board is judged on, in both languages', /kipimo \/ judged on: mauzo dhidi ya lengo/.test(gmoText) && /sales against target/.test(gmoText), gmoText.slice(0, 300));
}
check('the leader boards that were not asked about are still drawn beside it (PMO COL keeps its generic board)', (await page.$('#wl_collection')) !== null);
await page.close();

// --- 8. THE MODULE CANNOT BE FETCHED: the screen says so, in both languages, and everything else on it still draws.
const noMod = await open(p => p.route(/\/mod\/wkroles\.js/, r => r.abort()));
const viewText = await noMod.evaluate(() => (document.querySelector('#view') || {}).textContent || '');
check('with the role module unreachable the screen SAYS so (Swahili and English)', /Bodi za viongozi hazikupakia/.test(viewText) && /The boards by leader did not load/.test(viewText));
check('and the by-team boards above it are still there', (await noMod.$('#wSales')) !== null && (await noMod.$('#wColl')) !== null);
check('and no leader board is drawn half-way', (await noMod.$('#wl_gmo')) === null && (await noMod.$('#wl_collection')) === null);
await noMod.close();

check('no script error anywhere', errs.length === 0, errs.join(' | '));
await browser.close();
srv.close();
console.log(ok.map(x => 'PASS ' + x).join('\n'));
if (fail.length) { console.log(fail.map(x => 'FAIL ' + x).join('\n')); process.exit(1); }
console.log('\n' + ok.length + ' points pass');
