/* THE POINTS REPORT IN A REAL BROWSER: the REAL public/app.html and public/mod/points.js against the REAL server (server.js with every real handler of api/) over the
   repository's own fake database (handbook Part 258).

     "we'll pilot earned points in the next week to determine what amount of bonus to set per points"                                  -- the owner, 12 Dec 2026
     "And points pilot must be complete since it's a week+ already"                                                                       -- the owner, 21 Dec 2026

   What it proves, with made-up people (a week of points worked by hand: the same book as test/points-report.test.mjs, dated from today so it runs on any day):

     1. THE ADMIN finds the report as the last button of Finance's bar, and it opens on LAST FULL WEEK: six counters, a row for each of five people with each source's points and
        their total, the notes (no ladder is set: nobody is given a level; the calls are read live and can be kept), the admin's three cards, the pilot fold;
     2. THE WEEK BAR steps back and forward, the running week says it is not over, a week that has not begun says so, and a week the call log no longer holds says the calls are gone;
        and the page treats the report as a READ it may remember (READ_FNS), so a visit to it does not throw away what the other screens remembered;
     3. A ROW'S CARD says what each source gave and why there is no level, and offers no payment where there is nothing to pay;
     4. THE WEIGHTS card changes every total at once and puts the starting values back; THE LADDER card gives levels, bonuses, a level held back by its activity condition
        (and says which), and PREMIUM as a WORD, never an amount; THE BLACKLIST card takes a person out of the levels and the cost and still shows their points;
     5. FINANCE (a role that holds the report and nothing else) sees the menu entry under the service's own name, no admin cards, can mark a row paid and take it back, keeps
        the week's calls, and cannot mark a week that is not over;
     6. (not asked here) a view-only code is never given the report by sign-in (a view-only role holds a fixed list of tabs): its wall is held by the unit tests;
     7. THE PILOT suggests where the levels could begin when five people earned something, fills them into the ladder as a start (the admin alone, nothing saved by it), and a
        ladder with no bonus is refused;
     8. BEFORE db/RUN-ME-123 the report still answers, says the file, offers no payment and no keeping;
     9. what a person typed (a name, a role, a reason) is drawn as TEXT: nothing runs;
    10. THE PAGE does not slide sideways at 1700, 1366 or a phone's 390 pixels, the pictures are taken when SHOTS is set;
    11. THE COST: opening the report asks the server for ONE report, a week step for one more, and nothing else of the points is asked until a button is pressed; no page error.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       CHROME=/opt/pw-browsers/chromium node tools/browser-checks/portal-points.mjs

   SHOTS=<dir> saves pictures; APP_FILE and MOD_DIR run it on another copy of the page and its modules (how it is seen red on the page as it was: give that copy the server's BUILD
   string, or the page reloads itself past the cache). FAIL_FAST=1 stops at the FIRST failed point and names it: for a run of deliberate breaks, where a broken page otherwise waits
   out every step that depends on the broken one (minutes for each break). Exit code 0 = everything passed. Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const SHOTS = process.env.SHOTS || '';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { noteAnswersChanged } = await import(path.join(ROOT, 'api/_lib/answer-cache.js'));
const { noteSettingsWritten } = await import(path.join(ROOT, 'api/_lib/portal-core.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));

/* ---- the dates: worked out from today (East Africa), so the check runs on any day ---- */
const key = d => d.toISOString().slice(0, 10);
const add = (k, n) => { const d = new Date(k + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return key(d); };
const TODAY = key(new Date(Date.now() + 3 * 3600 * 1000));
const THIS_MON = add(TODAY, -((new Date(TODAY + 'T00:00:00Z').getUTCDay() + 6) % 7));
const WEEK = add(THIS_MON, -7), WEEK_END = add(WEEK, 6), PREV = add(WEEK, -7), AHEAD = add(THIS_MON, 14);
const DASH = String.fromCharCode(0x2014);

/* ---- the book: THE WEEK, BY HAND (default weights: a call 1, a percentage point 1 up to 150, a task on time 4, late 2, a follow-up customer 10)
     GRACE GMO    leads KONGOWE + MBEZI: sales (80+100)/(100+100) = 90, collection (90+70)/200 = 80, recovery 60/100 = 60 -> 230; 12 calls -> 242
     MUSA MANAGER the same two teams: 230 (no calls)
     PILI PMO     TEGETA: sales 200/100 = 200, capped at 150 -> 150 (collection and recovery not measured)
     ASHA OFFICER 40 calls + 3 tasks on time (12) + 1 late (2) + 2 follow-up customers (20) = 74
     BAKARI OFFICER rang and spoke to nobody: 0 calls (measured), nothing else -> total 0 ---- */
const T = (team, o = {}) => ({ team, zone: 'DAR EAST', team_code: team.slice(0, 3) + ' 1', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, ...o });
const PM = (metric, name, value, basis, week = WEEK) => ({ period: 'week', period_start: week, metric, scope: 'team', name, value, basis, pct: null });
const BR = (name, team, o = {}) => ({ name, team, dials: 10, calls: 5, duration: 600, otherDuration: 0, portfolio: 8, nonPortfolio: 2, connected: 5, customers: 5, pfDials: 9, pfCalls: 5, ...o });
const CK = (name, role, day, item, ticked, late) => ({ day, weekday: 'Mon', code: 'SECRET-CODE-' + name, name, role, item_id: item, activity: 'ACT', cutoff: '10:00', ticked_at: ticked ? day + 'T08:00:00.000Z' : null, late, photo: 'SECRET-PHOTO-DATA', photo_bytes: 99, photo_at: null, created_at: day + 'T07:00:00.000Z' });
const FP = (by, ref, at, imprest) => ({ id: by + ref + at, ref, docket_key: null, team: 'KONGOWE', party: 'C', photo: 'PIC', taken_by: by, taken_at: at, imprest_id: imprest });
const BOARD = [BR('GRACE GMO', 'KONGOWE', { pfCalls: 12 }), BR('ASHA OFFICER', 'KONGOWE', { pfCalls: 40, pfDials: 55, duration: 1200 }), BR('BAKARI OFFICER', 'MBEZI', { pfCalls: 0, pfDials: 6, duration: 30 })];
const ROLES = [{ role: 'ADMIN', tabs: [] }, { role: 'FINANCE DESK', tabs: ['pointsrep'] }, { role: 'FINANCE BOTH', tabs: ['pointsrep', 'advrep'] }, { role: 'AUDITOR', tabs: ['pointsrep'] }, { role: 'NO POINTS', tabs: ['dashboard'] }];
const CODES = [
  { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
  { code: 'FIN1', name: 'THE FINANCE MANAGER', role: 'FINANCE DESK', teams: [], tabs: [], supervisor: null },
  { code: 'FIB1', name: 'DEMO FINANCE BOTH', role: 'FINANCE BOTH', teams: [], tabs: [], supervisor: null },
  { code: 'AUD1', name: 'THE VIEWER', role: 'AUDITOR', teams: [], tabs: [], supervisor: null },
  { code: 'NOP1', name: 'DEMO NO POINTS', role: 'NO POINTS', teams: ['KONGOWE'], tabs: [], supervisor: null },
];
const tables = (o = {}) => ({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [T('KONGOWE', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' }), T('MBEZI', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' }), T('TEGETA', { manager: 'PILI PMO' })],
  roles: ROLES.map(r => ({ ...r })), access_codes: CODES.map(c => ({ ...c })),
  staff_registry: [], audit_log: [], points_payouts: [], points_call_weeks: [],
  performance_records: [
    PM('sales', 'KONGOWE', 80, 100), PM('sales', 'MBEZI', 100, 100), PM('collection', 'KONGOWE', 90, 100), PM('collection', 'MBEZI', 70, 100), PM('recovery', 'KONGOWE', 60, 100),
    PM('sales', 'TEGETA', 200, 100),
    PM('sales', 'KONGOWE', 1, 1, PREV),                    // the week before: only its own week reads it
  ],
  call_users: [{ name: 'ASHA OFFICER', role: 'FIELD OFFICER' }, { name: 'BAKARI OFFICER', role: 'FIELD OFFICER' }],
  checklist_entries: [
    CK('ASHA OFFICER', 'FIELD OFFICER', add(WEEK, 0), 1, true, false), CK('ASHA OFFICER', 'FIELD OFFICER', add(WEEK, 1), 1, true, false), CK('ASHA OFFICER', 'FIELD OFFICER', add(WEEK, 2), 1, true, false),
    CK('ASHA OFFICER', 'FIELD OFFICER', add(WEEK, 3), 1, true, true),
    CK('ASHA OFFICER', 'FIELD OFFICER', add(WEEK, 4), 1, false, false),      // not ticked: nothing
    CK('ASHA OFFICER', 'FIELD OFFICER', add(WEEK, 7), 1, true, false),      // the next week: not this one
  ],
  followup_photos: [
    FP('ASHA OFFICER', 'R1', add(WEEK, 1) + 'T10:00:00.000Z', 'imp1'), FP('ASHA OFFICER', 'R1', add(WEEK, 1) + 'T10:05:00.000Z', 'imp1'), FP('ASHA OFFICER', 'R2', add(WEEK, 2) + 'T10:00:00.000Z', 'imp1'),
    FP('ASHA OFFICER', 'R3', add(WEEK, 2) + 'T11:00:00.000Z', null),         // not on an imprest trip: nothing
    FP('ASHA OFFICER', 'R4', add(WEEK, 8) + 'T11:00:00.000Z', 'imp2'),       // the next week
  ],
  call_logs: [], call_agents: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], advance_requests: [], team_holders: [], claudian_chats: [],
  ...o,
});
const boardRpc = board => ({ call_board_rollup: () => ({ w: board, t: [], min: 5, pf: true }) });
/* The levels are changed step by step on the finished week here, which the Monday lock would keep as first locked (handbook Part 352): this check's book has no bonus_weeks table. The lock has its own
   browser check, portal-bonus-lock.mjs. */
const worldOf = (o = {}, opts = {}) => fakeDb(tables(o), { rpc: boardRpc(opts.board || BOARD), missingTables: ['bonus_weeks', ...(opts.missingTables || [])] });
let DB = worldOf();
/** A world is one fake database; the server keeps its answers and settings per database, so a new world starts them again. */
const useWorld = db => { DB = db; supabase.from = db.from; supabase.rpc = db.rpc; noteAnswersChanged(supabase); noteSettingsWritten(supabase); return db; };
useWorld(DB);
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
const FAIL_FAST = !!process.env.FAIL_FAST;
const failed = s => { fail.push(s); if (FAIL_FAST) { console.log('FAIL ' + s); console.log('\n1 FAILED (FAIL_FAST: stopped at the first failed point)'); process.exit(1); } };
const check = (name, cond, extra) => { const s = name + (extra ? ' -- ' + String(extra).slice(0, 600) : ''); if (cond) ok.push(s); else failed(s); };
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name), fullPage: false }); };
const section = async (title, fn) => { try { await fn(); } catch (e) { failed(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); } };
const settle = (page, ms = 350) => page.waitForTimeout(ms);
const num = s => Number(String(s).replace(/[^0-9.\-]/g, ''));

async function pageOf(label, viewport = { width: 1700, height: 1100 }) {
  const ctx = await browser.newContext({ viewport });
  // THE WHOLE SCREEN IS READ IN SWAHILI HERE. Since Part 338 the list speaks one language at a time and the page opens in English, and since Part 340 so does
  // everything else the screen says (the week bar, the counters, the notes, a row's card, the admin's cards, every message). This check reads the screen by its
  // Swahili words (Jina, Jumla, Kiwango, Hali, Kimefungwa, Wiki iliyopita kamili ...), so its pages are told the device chose Swahili, as the top switch would
  // have, and it holds that the English half is NOT there too. The English screen, the switch itself and the role sorter are held by
  // tools/browser-checks/portal-language-lists.mjs and portal-language-screens.mjs. Since the whole portal reads one language at a time the menu and Finance's bar are Swahili
  // here too; a refused save still arrives from the server in two languages and the screen shows the Swahili.
  await ctx.addInitScript(() => { try { localStorage.setItem('hopeLang2', 'sw'); } catch (e) { /* no storage: English */ } });
  const page = await ctx.newPage();
  page.asked = [];
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.dialogs = []; page.dialogMode = 'accept';
  page.on('dialog', d => { page.dialogs.push(d.message()); return page.dialogMode === 'dismiss' ? d.dismiss() : d.accept(); });
  page.on('request', r => { if (/\/api\/portal$/.test(r.url()) && r.method() === 'POST') { try { const b = JSON.parse(r.postData() || '{}'); page.asked.push([b.fn, b.args || {}]); } catch (e) { /* not ours */ } } });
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
const waitScreen = page => page.waitForFunction(() => S.view === 'pointsrep' && !!S.pts && (document.querySelector('#mainCard tbody tr[data-i]') || document.querySelector('#view .note')), null, { timeout: 12000 }).then(() => page.waitForTimeout(250));
/** From a tap on Finance (which lands on the weekly bonus's first screen for a holder of it) to the Points report. */
const toPointsTab = async page => { await page.locator('#view .grpbar .pill', { hasText: 'Pointi' }).first().click(); await waitScreen(page); };
const pilotText = page => page.evaluate(() => { const d = [...document.querySelectorAll('#view details.fold')].find(x => /Jaribio la pointi/.test((x.querySelector('summary') || {}).textContent || '')); return d ? { open: d.open, text: d.textContent.replace(/\s+/g, ' ') } : { open: false, text: '' }; });
const toPoints = async (page, args) => { await page.evaluate(a => { S.ptDraft = {}; S.ptRole = '*'; go('pointsrep', a || {}); }, args || {}); await waitScreen(page); };
const tableOf = page => page.evaluate(() => {
  const heads = [...document.querySelectorAll('#mainCard thead th')].map(th => (th.textContent || '').replace(/\s+/g, ' ').trim());
  const rows = [...document.querySelectorAll('#mainCard tbody tr[data-i]')].map(tr => [...tr.children].map(c => (c.textContent || '').replace(/\s+/g, ' ').trim()));
  return { heads, rows };
});
/** One person's row as { head: text }, found by the Name column. */
const personOf = (t, name) => {
  const ni = t.heads.findIndex(h => /^Jina/.test(h));
  const r = t.rows.find(x => x[ni] === name);
  if (!r) return null;
  const o = {}; t.heads.forEach((h, i) => { o[h.split(' / ')[0].replace(/\s*[\u25B2\u25BC].*$/, '')] = r[i]; }); return o;
};
/** The colour class of a chip in one person's row and one column (found by the column's heading), as the page drew it: 'ok', 'warn', 'bad', 'mut', or '' when there is no chip. */
const chipOf = (page, name, headRx) => page.evaluate(([n, rx]) => {
  const hs = [...document.querySelectorAll('#mainCard thead th')].map(th => (th.textContent || '').replace(/\s+/g, ' ').trim());
  const ni = hs.findIndex(h => /^Jina/.test(h)), ci = hs.findIndex(h => new RegExp(rx).test(h));
  const r = [...document.querySelectorAll('#mainCard tbody tr[data-i]')].find(tr => (tr.children[ni].textContent || '').trim() === n);
  const c = r && ci >= 0 && r.children[ci].querySelector('.chip');
  return c ? c.className.replace(/^chip\s*/, '').trim() : '';
}, [name, headRx.source]);
const kpisOf = page => page.evaluate(() => [...document.querySelectorAll('#view .kpis .kpi')].map(k => [((k.querySelector('.l') || {}).textContent || '').trim(), ((k.querySelector('.v') || {}).textContent || '').replace(/\s+/g, ' ').trim(), ((k.querySelector('.s') || {}).textContent || '').replace(/\s+/g, ' ').trim()]));
const viewText = page => page.evaluate(() => (document.getElementById('view') || {}).textContent.replace(/\s+/g, ' '));
const drawerText = page => page.evaluate(() => (document.getElementById('drawer') || {}).textContent.replace(/\s+/g, ' '));
const toastText = page => page.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
const waitToast = (page, rx) => page.waitForFunction(r => new RegExp(r).test((document.getElementById('toast') || {}).textContent || ''), rx.source, { timeout: 8000 });
const openRow = async (page, name) => {
  const i = await page.evaluate(n => { const ni = [...document.querySelectorAll('#mainCard thead th')].findIndex(th => /^Jina/.test(th.textContent.trim())); const rows = [...document.querySelectorAll('#mainCard tbody tr[data-i]')]; return rows.findIndex(tr => (tr.children[ni].textContent || '').trim() === n); }, name);
  if (i < 0) throw new Error('no row for ' + name);
  await page.locator('#mainCard tbody tr[data-i]').nth(i).click();
  await page.waitForFunction(() => /block|flex/.test(document.getElementById('drawerBg').style.display) && document.querySelector('#drawer h3'));
  await page.waitForTimeout(150);
};
const closeDrawerNow = async page => { await page.evaluate(() => closeDrawer()); await page.waitForTimeout(100); };
const settingOf = k => { const r = DB._dump('settings').find(x => x.key === k); return r ? r.value : null; };
const asked = (page, fn) => page.asked.filter(a => a[0] === fn);
const B = x => x['Bonasi (TZS)'];     // a person's bonus cell (the Swahili header; the English one is "Bonus (TZS)")
const LADDER = [['BRONZE', 50, 5000], ['SILVER', 100, 9000], ['GOLD', 150, 12000], ['TITANIUM', 200, 20000]];

/* ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- */
const admin = await pageOf('admin');
let adminOpen = false;

/* 1. THE ADMIN: the report is the last button of Finance's bar, and opens on last full week ------------------------------------------------------------------------------------ */
await section('1', async () => {
  const { page } = admin;
  await signIn(page, 'ADM1');
  const ids = await page.evaluate(() => [...document.querySelectorAll('#nav button')].map(b => b.getAttribute('data-v')));
  check('1a. the menu has Finance as ONE entry and the report is no entry of its own', ids.includes('grp_finance') && !ids.includes('pointsrep'), ids.join(','));
  await page.locator('#nav button[data-v="grp_finance"]').click(); await settle(page);
  const bar = await page.evaluate(() => [...document.querySelectorAll('#view .grpbar .pill')].map(b => ({ text: b.innerText.trim(), on: b.classList.contains('on') })));
  check('1b. Finance\'s bar has eight buttons, the Weekly bonus before the Bundle requests (the reports are inside it)', bar.length === 8 && /^Bonasi za wiki$/.test(bar[6].text.trim()) && /Maombi ya vifurushi/.test(bar[7].text), JSON.stringify(bar.map(b => b.text)));
  await page.locator('#view .grpbar .pill', { hasText: 'Bonasi za wiki' }).first().click(); await settle(page, 600);
  await toPointsTab(page);
  adminOpen = true;
  const sc = await page.evaluate(() => ({ view: S.view, on: [...document.querySelectorAll('#view .grpbar .pill.on')].map(b => b.innerText.trim()), lit: [...document.querySelectorAll('#nav button.on')].map(b => b.getAttribute('data-v')) }));
  check('1c. the buttons open the report; both bars stay with Weekly bonus and Points marked, and the menu keeps Finance lit', sc.view === 'pointsrep' && sc.on.length === 2 && /^Bonasi za wiki$/.test(sc.on[0]) && /^Pointi$/.test(sc.on[1]) && sc.lit.join() === 'grp_finance', JSON.stringify(sc));
  const first = asked(page, 'pointsReport');
  check('1d. opening it asked the server for ONE report, of the week the bonus screens are on (last full week)', first.length === 1 && (!first[0][1].weekOf || first[0][1].weekOf === WEEK), JSON.stringify(first));
  const txt = await viewText(page);
  check('1e. the week bar names last full week, Monday to Sunday, and says it is the last full week', new RegExp(WEEK + ' \\S+ ' + WEEK_END).test(txt) && /Wiki iliyopita kamili/.test(txt) && !/Last full week/.test(txt), txt.slice(0, 200));
  const k = await kpisOf(page);
  check('1f. six counters: 5 people, 696 points, average 139.2, cost a dash with no ladder, nobody paid, nobody blacklisted',
    k.length === 6 && k[0][1] === '5' && k[1][1] === '696' && k[2][1] === '139.2' && k[3][1] === DASH && k[4][1] === '0' && k[5][1] === '0', JSON.stringify(k));
  const t = await tableOf(page);
  const names = t.rows.map(r => r[t.heads.findIndex(h => /^Jina/.test(h))]);
  check('1g. a row for each of the five, best first', names.join('|') === 'GRACE GMO|MUSA MANAGER|PILI PMO|ASHA OFFICER|BAKARI OFFICER', names.join('|'));
  const g = personOf(t, 'GRACE GMO'), m = personOf(t, 'MUSA MANAGER'), p = personOf(t, 'PILI PMO'), a = personOf(t, 'ASHA OFFICER'), b = personOf(t, 'BAKARI OFFICER');
  check('1h. GRACE: 12 calls + 230 performance = 242; MUSA 230 with no calls; PILI 150 (a metric counts up to its cap)', g && g.Simu === '12' && g.Utendaji === '230' && g.Jumla === '242' && m.Jumla === '230' && m.Simu === '' && p.Jumla === '150' && p.Utendaji === '150', JSON.stringify([g, m, p]));
  check('1i. ASHA: 40 calls, 14 for tasks (3 on time x 4 + 1 late x 2), 20 for two follow-up customers = 74', a && a.Simu === '40' && a.Kazi === '14' && a.Ufuatiliaji === '20' && a.Jumla === '74', JSON.stringify(a));
  check('1j. BAKARI rang and spoke to nobody: a measured nought for calls, the rest blank (not measured)', b && b.Simu === '0' && b.Jumla === '0' && b.Utendaji === '' && b.Kazi === '' && b.Ufuatiliaji === '', JSON.stringify(b));
  check('1k. a part that is not measured is a BLANK cell, never a nought (GRACE has no tasks, no follow-up)', g.Kazi === '' && g.Ufuatiliaji === '' && p.Simu === '', JSON.stringify([g.Kazi, g.Ufuatiliaji, p.Simu]));
  check('1l. with no ladder the table has no level, bonus, word, status or paid column (nobody can be given one): only what each person earned', !t.heads.some(h => /^(Kiwango|Bonasi|Neno|Hali|Imelipwa)/.test(h)) && ['Wadhifa', 'Jina', 'Timu', 'Simu', 'Utendaji', 'Kazi', 'Ufuatiliaji', 'Jumla'].every(w => t.heads.some(h => h.indexOf(w) === 0)), JSON.stringify(t.heads));
  check('1m. the page says plainly that no ladder is set and nobody is given a level', /Hakuna ngazi iliyowekwa: pointi zinaonyeshwa, lakini hakuna anayepewa kiwango wala bonasi\. Admin aweke ngazi chini ya ukurasa huu\./.test(txt) && !/No ladder has been set/.test(txt));
  check('1n. the calls are said to be read live from the call log, with the day the log lets go of the week', /zinasomwa moja kwa moja/.test(txt) && new RegExp(add(WEEK, 13)).test(txt), txt.slice(0, 400));
  check('1o. the admin\'s three cards are under the table, and the pilot fold is above it', await page.evaluate(() => !!document.getElementById('ptWeightsCard') && !!document.getElementById('ptLadderCard') && !!document.getElementById('ptBlackCard') && [...document.querySelectorAll('#view details.fold summary')].some(s => /Jaribio la pointi/.test(s.textContent))));
  check('1p. the week\'s calls can be KEPT (they are read live and the week is over)', await page.evaluate(() => [...document.querySelectorAll('#view button')].some(b => /Hifadhi simu za wiki hii/.test(b.textContent))));
  check('1q. nothing secret is on the page: no checklist code and no photograph', !/SECRET-CODE|SECRET-PHOTO|PIC\b/.test(await page.evaluate(() => document.documentElement.innerHTML)));
  /* THE WEEKLY BONUS REPORT (handbook Part 322) stands on the week bar in place of the two-weeks sheet; what is in the file is portal-weekly-bonus.mjs's */
  const bonusBtn = page.locator('#view button', { hasText: 'Ripoti ya bonasi za wiki (Excel)' });
  check('1r. the weekly bonus report button is on the week bar', await bonusBtn.count() === 1);
  const askedBefore = asked(page, 'bonusReport').length;
  await bonusBtn.click();
  await waitToast(page, /^Hakuna aliyepata bonasi wiki hiyo\.$/);
  check('1s. with no ladder and no accommodation benchmark nobody earned anything: it asks once, says so, and downloads nothing', asked(page, 'bonusReport').length === askedBefore + 1, JSON.stringify(asked(page, 'bonusReport')));
  await shot(page, 'points-admin-1700.png');
});

/* 2. THE WEEK BAR ------------------------------------------------------------------------------------------------------------------------------------------------------------- */
await section('2', async () => {
  const { page } = admin;
  await toPoints(page);
  const before = asked(page, 'pointsReport').length;
  await page.locator('[data-week-step="-1"]').click(); await waitScreen(page);
  let txt = await viewText(page), t = await tableOf(page);
  const req = asked(page, 'pointsReport');
  check('2a. the left arrow asks for the week before (one more report, for that Monday)', req.length === before + 1 && req[req.length - 1][1].weekOf === PREV, JSON.stringify(req.slice(-2)));
  check('2b. the earlier week says it is an earlier week and offers the way back to last full week', /Wiki ya zamani/.test(txt) && /Rudi wiki iliyopita kamili/.test(txt) && !/An earlier week|Back to the last full week/.test(txt), txt.slice(0, 260));
  check('2c. it holds only what that week holds: KONGOWE\'s two leaders at 100 each, and PILI listed with nothing measured (a blank total, never a nought); no officer', t.rows.length === 3 && personOf(t, 'GRACE GMO').Jumla === '100' && personOf(t, 'MUSA MANAGER').Jumla === '100' && personOf(t, 'PILI PMO').Jumla === '' && /Haijapimwa/.test(personOf(t, 'PILI PMO').Hali), JSON.stringify(t.rows));
  check('2d. a week the call log no longer holds says the calls are gone, and offers no keeping', /zimeshafutwa kwenye kumbukumbu ya simu na hazikuhifadhiwa; hazipo\./.test(txt) && !/were deleted/.test(txt) && !(await page.evaluate(() => [...document.querySelectorAll('#view button')].some(b => /Hifadhi simu za wiki hii/.test(b.textContent)))), txt.slice(0, 500));
  await page.locator('[data-week-set=""]').click(); await waitScreen(page);
  txt = await viewText(page);
  check('2e. the way back goes to last full week', new RegExp(WEEK + ' \\S+ ' + WEEK_END).test(txt) && /Wiki iliyopita kamili/.test(txt) && !/Last full week/.test(txt), txt.slice(0, 200));
  await page.locator('[data-week-step="1"]').click(); await waitScreen(page);
  txt = await viewText(page);
  const fwd = await page.evaluate(() => { const b = document.querySelector('[data-week-step="1"]'); return { disabled: !!(b && b.disabled), span: [...document.querySelectorAll('#view .bar .chip')].map(c => c.textContent.trim()).join(' | ') }; });
  check('2f. the right arrow reaches the running week, which says it is not over yet, and the arrow is then dead', /Wiki hii: bado haijaisha/.test(txt) && !/not over yet/.test(txt) && fwd.disabled && new RegExp(THIS_MON).test(txt), JSON.stringify(fwd));
  check('2g. the running week offers no keeping of calls (it is not over)', !(await page.evaluate(() => [...document.querySelectorAll('#view button')].some(b => /Hifadhi simu za wiki hii/.test(b.textContent)))));
  await page.evaluate(a => go('pointsrep', a), { weekOf: AHEAD }); await page.waitForFunction(() => S.pts && S.pts.future, null, { timeout: 8000 }); await page.waitForTimeout(250);
  txt = await viewText(page);
  const fut = await page.evaluate(() => ({ rows: document.querySelectorAll('#mainCard tbody tr[data-i]').length, disabled: !!(document.querySelector('[data-week-step="1"]') || {}).disabled }));
  check('2h. a week that has not begun says so, has no rows and no counters', /Wiki hiyo bado haijaanza\./.test(txt) && !/has not begun/.test(txt) && fut.rows === 0 && (await kpisOf(page)).length === 0, txt.slice(0, 200));
});

/* 2r. THE REPORT IS A READ THE PAGE MAY REMEMBER (READ_FNS): a read that is not named there is taken for a write and empties every remembered screen at each use (handbook Part 245).
   Asked of the real page. A return-to-the-tab point was tried first and cannot be made steady: the page's own bell poll (the function notifications, which is not a read either)
   empties the same memory about half a minute after sign-in, whatever the report does. */
await section('2r', async () => {
  const { page } = admin;
  const named = await page.evaluate(() => ({ report: READ_FNS.pointsReport === 1, writes: ['pointsMarkPaid', 'pointsKeepCalls', 'pointsConfigSave', 'pointsConfigClear'].filter(f => READ_FNS[f]) }));
  check('2r. the page treats the report as a read it may remember, and none of the four writes of the points as one', named.report === true && named.writes.length === 0, JSON.stringify(named));
});

/* 3. A ROW'S CARD, with no ladder --------------------------------------------------------------------------------------------------------------------------------------------- */
await section('3', async () => {
  const { page } = admin;
  await toPoints(page);
  await openRow(page, 'GRACE GMO');
  let d = await drawerText(page);
  check('3a. the card names the person, the role, the teams and the week', /GRACE GMO/.test(d) && /GMO/.test(d) && /KONGOWE, MBEZI/.test(d) && new RegExp(WEEK).test(d), d.slice(0, 200));
  check('3b. it says what each source gave: 12 customers talked to, the three percentages, and 242 in all', /Simu12 wateja · 9 majaribio/.test(d) && /UtendajiSales 90\.0% · Collection 80\.0% · Recovery 60\.0% \u2192 230/.test(d) && /Jumla ya pointi242/.test(d) && !/Total points|customers/.test(d), d.slice(0, 700));
  check('3c. tasks and follow-up say "not measured" for a leader (no cell is read as zero)', /Kazi za kila sikuhaijapimwa/.test(d) && /Ufuatiliajihaijapimwa/.test(d) && !/not measured|Daily tasks/.test(d), d.slice(0, 700));
  check('3d. with no ladder it says so, and there is NO payment button, only the reason', /HaliHakuna ngazi/.test(d) && !/No ladder/.test(d) && !(await page.evaluate(() => !!document.getElementById('ptPayBtn'))) && /Hana kiwango wiki hii: hakuna cha kulipa\./.test(d), d.slice(0, 700));
  await closeDrawerNow(page);
  await openRow(page, 'ASHA OFFICER');
  d = await drawerText(page);
  check('3e. the officer\'s card counts the tasks on time and late and the customers photographed', /Kazi za kila siku3 kwa wakati · 1 kuchelewa \u2192 14/.test(d) && /Ufuatiliaji2 wateja \u2192 20/.test(d) && /Simu40 wateja/.test(d) && !/on time|late|customers/.test(d), d.slice(0, 700));
  await closeDrawerNow(page);
});

/* 4a. THE WEIGHTS ------------------------------------------------------------------------------------------------------------------------------------------------------------- */
await section('4a', async () => {
  const { page } = admin;
  await toPoints(page);
  const val = id => page.inputValue('#' + id);
  check('4a-0. the weights card opens on the first role, like the accommodation card, its boxes already filled with that role\'s starting values (GMO: the three measures at 1, Early Collection 0)',
    (await val('ptWeightsRole')) === 'GMO' && (await val('ptR_sales')) === '1' && (await val('ptR_collection')) === '1' && (await val('ptR_recovery')) === '1' && (await val('ptR_early')) === '0', [await val('ptWeightsRole'), await val('ptR_sales'), await val('ptR_early')].join());
  await page.selectOption('#ptWeightsRole', 'CREDIT ANALYST');
  check('4a-0b. a credit analyst starts with Sales alone', (await val('ptR_sales')) === '1' && (await val('ptR_collection')) === '0' && (await val('ptR_recovery')) === '0' && (await val('ptR_early')) === '0');
  if (SHOTS) await page.locator('#ptWeightsCard').screenshot({ path: path.join(SHOTS, 'points-weights-role.png') });
  await page.selectOption('#ptWeightsRole', '*');
  await page.fill('#ptW_calls', '2');
  await page.locator('#ptWeightsCard button', { hasText: 'Hifadhi' }).click();
  await waitToast(page, /Imehifadhiwa/);
  await waitScreen(page);
  let t = await tableOf(page);
  check('4a-1. saving the weights changes every total at once: a call is worth 2 now (ASHA 80 + 14 + 20 = 114, GRACE 24 + 230 = 254)', personOf(t, 'ASHA OFFICER').Jumla === '114' && personOf(t, 'GRACE GMO').Jumla === '254' && personOf(t, 'MUSA MANAGER').Jumla === '230', JSON.stringify(t.rows.map(r => r[2] + ':' + r[8])));
  check('4a-2. the weights are in Settings as saved (the starting values are not typed in for the others)', /"calls":\s*2/.test(settingOf('POINTS_WEIGHTS') || '') , settingOf('POINTS_WEIGHTS'));
  check('4a-3. the card now offers to go back to the starting values', await page.evaluate(() => [...document.querySelectorAll('#ptWeightsCard button')].some(b => /Rudisha thamani za kuanzia/.test(b.textContent))));
  await page.locator('#ptWeightsCard button', { hasText: 'Rudisha thamani za kuanzia' }).click();
  await waitToast(page, /Imehifadhiwa/);
  await waitScreen(page);
  t = await tableOf(page);
  check('4a-4. back to the starting values: ASHA 74 and GRACE 242 again', personOf(t, 'ASHA OFFICER').Jumla === '74' && personOf(t, 'GRACE GMO').Jumla === '242', JSON.stringify(t.rows.map(r => r[2] + ':' + r[8])));
  check('4a-4b. and the box shows the starting value again, not what was typed before (a save drops the drafts)', (await page.inputValue('#ptW_calls')) === '1', await page.inputValue('#ptW_calls'));
  await page.fill('#ptW_calls', '-3');
  await page.locator('#ptWeightsCard button', { hasText: 'Hifadhi' }).click();
  await waitToast(page, /^Haikuhifadhiwa: /);
  check('4a-5. a weight that is not allowed is refused in words and nothing is changed', /^Haikuhifadhiwa: /.test(await toastText(page)) && !/NOT saved/.test(await toastText(page)) && !/"calls":\s*-3/.test(settingOf('POINTS_WEIGHTS') || ''), await toastText(page));
  // THE WEIGHTS OF ONE ROLE (handbook Part 354): the manager's sales count twice and nothing else of the three; nobody else moves; then back
  await page.selectOption('#ptWeightsRole', 'MANAGER');
  await page.fill('#ptR_sales', '2'); await page.fill('#ptR_collection', '0'); await page.fill('#ptR_recovery', '0');
  await page.locator('#ptWeightsCard button', { hasText: 'Hifadhi' }).click();
  await waitToast(page, /uzito wa MANAGER/);
  await waitScreen(page);
  t = await tableOf(page);
  check('4a-6. saving one role\'s weights changes that role alone (both managers: MUSA sales 90% x 2 = 180 and PILI 150% x 2 = 300; GRACE, a GMO, 242 as before)', personOf(t, 'MUSA MANAGER').Jumla === '180' && personOf(t, 'PILI PMO').Jumla === '300' && personOf(t, 'GRACE GMO').Jumla === '242',
    JSON.stringify(['MUSA MANAGER', 'GRACE GMO', 'PILI PMO'].map(n => n + ':' + personOf(t, n).Jumla)));
  check('4a-7. the picker says which role has its own, and the box keeps the saved value', /MANAGER \u00b7 uzito wake/.test(await page.evaluate(() => document.getElementById('ptWeightsRole').textContent)) && (await val('ptR_sales')) === '2' && /"MANAGER":\{"calls":1,"sales":2/.test(settingOf('POINTS_ROLE_WEIGHTS') || ''), settingOf('POINTS_ROLE_WEIGHTS'));
  await page.locator('#ptWeightsCard button', { hasText: 'Rudisha thamani za kuanzia' }).click();
  await waitToast(page, /uzito wa MANAGER/);
  await waitScreen(page);
  t = await tableOf(page);
  check('4a-8. back to the role\'s starting values: MUSA 230 again and the box shows 1', personOf(t, 'MUSA MANAGER').Jumla === '230' && (await val('ptR_sales')) === '1', JSON.stringify(t.rows.map(r => r[2] + ':' + r[8])));
  await page.selectOption('#ptWeightsRole', '*');
});

/* 4b. THE LADDER -------------------------------------------------------------------------------------------------------------------------------------------------------------- */
await section('4b', async () => {
  const { page } = admin;
  await toPoints(page);
  for (const [L, min, bonus] of LADDER) { await page.fill('#ptL_' + L + '_min', String(min)); await page.fill('#ptL_' + L + '_bonus', String(bonus)); }
  await page.selectOption('#ptL_GOLD_src', 'checklist'); await page.fill('#ptL_GOLD_nmin', '20');
  await page.fill('#ptL_PREMIUM_min', '240'); await page.fill('#ptL_PREMIUM_word', 'Legend');
  await page.locator('#ptLadderCard button', { hasText: 'Hifadhi' }).click();
  await waitToast(page, /Imehifadhiwa/);
  await page.waitForFunction(() => /TZS 34,000/.test((document.querySelector('#view .kpis') || {}).textContent || ''), null, { timeout: 8000 });
  await waitScreen(page);
  const t = await tableOf(page), k = await kpisOf(page);
  const g = personOf(t, 'GRACE GMO'), m = personOf(t, 'MUSA MANAGER'), p = personOf(t, 'PILI PMO'), a = personOf(t, 'ASHA OFFICER'), b = personOf(t, 'BAKARI OFFICER');
  check('4b-1. GRACE (242) is PREMIUM and the cell is a WORD: the bonus cell is empty, not an amount', g.Kiwango === 'PREMIUM' && g.Neno === 'Legend' && B(g) === '', JSON.stringify(g));
  check('4b-2. MUSA (230) is TITANIUM with a bonus of 20,000', m.Kiwango === 'TITANIUM' && num(B(m)) === 20000 && m.Neno === '', JSON.stringify(m));
  check('4b-3. PILI (150) reached GOLD by points and is held back by its task condition: SILVER, 9,000, and the status says LOCKED', p.Kiwango === 'SILVER' && num(B(p)) === 9000 && p.Hali === 'Kimefungwa', JSON.stringify(p));
  check('4b-4. ASHA (74) is BRONZE with 5,000; the officer at nought has no level and the status says not yet', a.Kiwango === 'BRONZE' && num(B(a)) === 5000 && b.Kiwango === '' && B(b) === '' && b.Hali === 'Bado', JSON.stringify([a, b]));
  check('4b-4b. once a ladder is set the level, bonus, word and paid columns appear (and the status column, because PILI is locked and BAKARI is below)', ['Kiwango', 'Bonasi (TZS)', 'Neno', 'Hali', 'Imelipwa'].every(w => t.heads.some(h => h.indexOf(w) === 0)), JSON.stringify(t.heads));
  check('4b-4c. the level chips: GRACE\'s PREMIUM is the good colour, PILI\'s held-back SILVER is the warning colour (a level that is held back never reads as a plain one)', (await chipOf(page, 'GRACE GMO', /^Kiwango/)) === 'ok' && (await chipOf(page, 'PILI PMO', /^Kiwango/)) === 'warn', JSON.stringify([await chipOf(page, 'GRACE GMO', /^Kiwango/), await chipOf(page, 'PILI PMO', /^Kiwango/)]));
  check('4b-5. the cost counter is the sum of the amounts (20,000 + 9,000 + 5,000) and says one person is paid by word', k[3][1] === 'TZS 34,000' && /PREMIUM kwa neno/.test(k[3][2]), JSON.stringify(k[3]));
  const saved = settingOf('POINTS_LADDERS');
  check('4b-6. the ladder is in Settings as saved: five levels for the general ladder, PREMIUM carrying a word and no bonus', !!saved && (() => { try { const l = JSON.parse(saved)['*']; return l.length === 5 && l[4].level === 'PREMIUM' && l[4].word === 'Legend' && l[4].bonus === undefined && l[2].need && l[2].need.source === 'checklist' && l[2].need.min === 20; } catch (e) { return false; } })(), saved);
  await openRow(page, 'PILI PMO');
  let d = await drawerText(page);
  check('4b-7. PILI\'s card says which level is held back, by what, and what is next', /GOLD imefungwa: inahitaji pointi 20 kutoka Kazi\./.test(d) && /HaliKimefungwa/.test(d) && /Ngazi iliyotumikangazi ya wote/.test(d) && /Kiwango kijacho: GOLD kwa pointi 150 \(zimebaki 0\), inahitaji pointi 20 kutoka Kazi/.test(d) && !/Locked|the general ladder|Next:/.test(d), d.slice(0, 900));
  check('4b-8. a person with a level can be marked paid (the button is there on the admin\'s screen too)', await page.evaluate(() => !!document.getElementById('ptPayBtn')) && /SILVER/.test(d) && /TZS 9,000/.test(d), d.slice(0, 600));
  await closeDrawerNow(page);
  await openRow(page, 'GRACE GMO');
  d = await drawerText(page);
  check('4b-9. GRACE\'s card says PREMIUM and the word, and no TZS amount for the level', /KiwangoPREMIUM · Legend/.test(d) && !/KiwangoPREMIUM.{0,40}TZS/.test(d) && /HaliAna kiwango/.test(d), d.slice(0, 700));
  await closeDrawerNow(page);
  /* a ladder for ONE role changes only that role: GRACE's role is GMO */
  await page.selectOption('#ptLadderRole', 'GMO');
  await page.waitForTimeout(150);
  const empty = await page.evaluate(() => document.getElementById('ptL_BRONZE_min').value);
  check('4b-10. choosing a role starts from that role\'s own ladder (none yet: empty boxes, and the card says it uses the general one)', empty === '' && /unatumia ngazi ya wote/.test(await page.evaluate(() => document.getElementById('ptLadderCard').textContent)), empty);
  await page.fill('#ptL_BRONZE_min', '100'); await page.fill('#ptL_BRONZE_bonus', '7000');
  await page.locator('#ptLadderCard button', { hasText: 'Hifadhi' }).click();
  await waitToast(page, /Imehifadhiwa/);
  await page.waitForFunction(() => { const r = [...document.querySelectorAll('#mainCard tbody tr[data-i]')].find(tr => /GRACE GMO/.test(tr.textContent)); return r && /BRONZE/.test(r.textContent); }, null, { timeout: 8000 });
  const t2 = await tableOf(page);
  check('4b-11. GRACE, a GMO, now has her own ladder (BRONZE from 100: 7,000); the others keep the general one', personOf(t2, 'GRACE GMO').Kiwango === 'BRONZE' && num(B(personOf(t2, 'GRACE GMO'))) === 7000 && personOf(t2, 'MUSA MANAGER').Kiwango === 'TITANIUM', JSON.stringify([personOf(t2, 'GRACE GMO'), personOf(t2, 'MUSA MANAGER')]));
  await toPoints(page);
  await page.selectOption('#ptLadderRole', 'GMO');
  await page.waitForTimeout(150);
  await page.locator('#ptLadderCard button', { hasText: 'Ondoa ngazi hii' }).click();
  await waitToast(page, /Imehifadhiwa/);
  await page.waitForFunction(() => { const r = [...document.querySelectorAll('#mainCard tbody tr[data-i]')].find(tr => /GRACE GMO/.test(tr.textContent)); return r && /PREMIUM/.test(r.textContent); }, null, { timeout: 8000 });
  check('4b-12. taking that ladder off puts GRACE back on the general one (PREMIUM again) and removes it from Settings', (() => { try { const l = JSON.parse(settingOf('POINTS_LADDERS')); return !!l['*'] && l['GMO'] === undefined; } catch (e) { return false; } })(), settingOf('POINTS_LADDERS'));
  await shot(page, 'points-admin-ladder.png');
});

/* 4c. THE BLACKLIST ----------------------------------------------------------------------------------------------------------------------------------------------------------- */
await section('4c', async () => {
  const { page } = admin;
  await toPoints(page);
  await page.fill('#ptBlackText', 'musa   manager | on leave');
  await page.locator('#ptBlackCard button', { hasText: 'Hifadhi' }).click();
  await waitToast(page, /Imehifadhiwa/);
  await page.waitForFunction(() => { const r = [...document.querySelectorAll('#mainCard tbody tr[data-i]')].find(tr => /MUSA MANAGER/.test(tr.textContent)); return r && /Amezuiwa/.test(r.textContent); }, null, { timeout: 8000 });
  const t = await tableOf(page), k = await kpisOf(page);
  const m = personOf(t, 'MUSA MANAGER');
  check('4c-1. a listed person (written in another case, with spaces run together) still shows their 230 points, with no level and no bonus, and the status says blacklisted', m.Jumla === '230' && m.Kiwango === '' && B(m) === '' && m.Hali === 'Amezuiwa', JSON.stringify(m));
  check('4c-1b. the status of a blacklisted person is drawn in the bad colour, never the good one', (await chipOf(page, 'MUSA MANAGER', /^Hali/)) === 'bad', await chipOf(page, 'MUSA MANAGER', /^Hali/));
  check('4c-2. the counter counts one blacklisted person, and the cost is now the others (9,000 + 5,000)', k[5][1] === '1' && k[3][1] === 'TZS 14,000', JSON.stringify([k[3], k[5]]));
  await openRow(page, 'MUSA MANAGER');
  const d = await drawerText(page);
  check('4c-3. the card says why (the typed reason) and that there is nothing to pay; no payment button', /HaliAmezuiwaSababuon leave/.test(d) && /Yuko kwenye orodha ya waliozuiwa: hakuna cha kulipa\./.test(d) && !/Why|blacklist/.test(d) && !(await page.evaluate(() => !!document.getElementById('ptPayBtn'))), d.slice(0, 700));
  await closeDrawerNow(page);
  check('4c-4. the list is in Settings with the typed name as typed', /on leave/.test(settingOf('POINTS_BLACKLIST') || ''), settingOf('POINTS_BLACKLIST'));
  /* a keystroke in the table's own search box repaints the whole screen, the cards under it included: what was typed into a card and not saved is drawn again */
  await page.fill('#ptBlackText', 'musa   manager | on leave\nPILI PMO | draft only');
  await page.fill('#ptW_followup', '11');
  await page.locator('#tblQ').fill('GRACE'); await page.waitForTimeout(450);
  const drafts = await page.evaluate(() => ({ black: (document.getElementById('ptBlackText') || {}).value || '', weight: (document.getElementById('ptW_followup') || {}).value || '', rows: document.querySelectorAll('#mainCard tbody tr[data-i]').length }));
  check('4c-5. what was typed into the blacklist and the weights and not saved survives a search typed in the table\'s own box (and the search did narrow the table)', /draft only/.test(drafts.black) && drafts.weight === '11' && drafts.rows === 1, JSON.stringify(drafts));
  await page.locator('#tblQ').fill(''); await page.waitForTimeout(350);
  check('4c-6. nothing of it was saved by the repaint', !/draft only/.test(settingOf('POINTS_BLACKLIST') || '') && !/"followup":\s*11/.test(settingOf('POINTS_WEIGHTS') || ''), settingOf('POINTS_BLACKLIST'));
});

/* 5. FINANCE: holds the report and nothing else ------------------------------------------------------------------------------------------------------------------------------- */
await section('5', async () => {
  const { page, ctx } = await pageOf('finance');
  await signIn(page, 'FIN1');
  const entries = await page.evaluate(() => [...document.querySelectorAll('#nav button')].map(b => ({ id: b.getAttribute('data-v'), text: b.innerText.trim() })));
  const e = entries.find(x => x.id === 'grp_finance');
  check('5a. the menu shows the weekly bonus under its own name (the one service of Finance this role holds), not the group\'s', !!e && /Bonasi za wiki/.test(e.text) && !/Fedha|Finance/.test(e.text), JSON.stringify(entries.map(x => x.text)));
  await page.locator('#nav button[data-v="grp_finance"]').click(); await settle(page, 600);
  await toPointsTab(page);
  const sc = await page.evaluate(() => ({ view: S.view, bar: document.querySelectorAll('#view .grpbar .pill').length, cards: ['ptWeightsCard', 'ptLadderCard', 'ptBlackCard'].map(i => !!document.getElementById(i)) }));
  check('5b. the bar holds only the weekly bonus\'s three screens (nothing else of Finance), and NONE of the admin\'s cards', sc.view === 'pointsrep' && sc.bar === 3 && sc.cards.every(c => !c), JSON.stringify(sc));
  const t = await tableOf(page);
  check('5c. the levels Finance sees are the ladder the admin saved: PREMIUM by word, TITANIUM, SILVER (locked), BRONZE', personOf(t, 'GRACE GMO').Kiwango === 'PREMIUM' && personOf(t, 'GRACE GMO').Neno === 'Legend' && personOf(t, 'PILI PMO').Kiwango === 'SILVER' && personOf(t, 'ASHA OFFICER').Kiwango === 'BRONZE', JSON.stringify(t.rows.map(r => r[2] + ':' + r[9])));
  check('5d. the pilot offers no button to use the suggested ladder (that is the admin\'s)', !(await page.evaluate(() => [...document.querySelectorAll('#view button')].some(b => /Zitumie kama mwanzo wa ngazi/.test(b.textContent)))));
  /* mark a row paid and take it back */
  await openRow(page, 'GRACE GMO');
  let d = await drawerText(page);
  check('5e. a person with a level has the button "Mark as paid"', await page.evaluate(() => !!document.getElementById('ptPayBtn')) && /Weka "imelipwa"/.test(d), d.slice(0, 500));
  await page.locator('#ptPayBtn').click();
  await waitToast(page, /Imewekwa imelipwa/);
  await page.waitForFunction(() => { const r = [...document.querySelectorAll('#mainCard tbody tr[data-i]')].find(tr => /GRACE GMO/.test(tr.textContent)); return r && /Ndiyo/.test(r.textContent); }, null, { timeout: 8000 });
  const paidRow = DB._dump('points_payouts');
  check('5f. the payment is written down WORKED OUT ON THE SERVER: week, role, name, level, points, the word and no amount, and who marked it', paidRow.length === 1 && paidRow[0].week_start === WEEK && paidRow[0].role === 'GMO' && paidRow[0].name === 'GRACE GMO' && paidRow[0].level === 'PREMIUM' && Number(paidRow[0].points) === 242 && paidRow[0].word === 'Legend' && (paidRow[0].amount == null) && paidRow[0].paid_by === 'THE FINANCE MANAGER', JSON.stringify(paidRow));
  const k = await kpisOf(page);
  check('5g. the counter says one is paid and the row says Yes', k[4][1] === '1', JSON.stringify(k[4]));
  await openRow(page, 'GRACE GMO');
  d = await drawerText(page);
  check('5h. the card says when and by whom, what was paid, and offers to take it back (no second payment button)', /Imelipwa\d{4}-\d\d-\d\d \d\d:\d\d · THE FINANCE MANAGER/.test(d) && /Wakati wa kulipaPREMIUM · 242 pointi · Legend/.test(d) && /Batilisha "imelipwa"/.test(d) && !/Paid|At payment|points/.test(d), d.slice(0, 700));
  await page.locator('#ptPayBtn').click();
  await waitToast(page, /Imebatilishwa/);
  await page.waitForFunction(() => { const r = [...document.querySelectorAll('#mainCard tbody tr[data-i]')].find(tr => /GRACE GMO/.test(tr.textContent)); return r && !/Ndiyo/.test(r.textContent); }, null, { timeout: 8000 });
  check('5i. taking it back deletes the record', DB._dump('points_payouts').length === 0, JSON.stringify(DB._dump('points_payouts')));
  await openRow(page, 'BAKARI OFFICER');
  d = await drawerText(page);
  check('5j. a person with no level has no button and the reason is in words', !(await page.evaluate(() => !!document.getElementById('ptPayBtn'))) && /Hana kiwango wiki hii/.test(d), d.slice(0, 500));
  await closeDrawerNow(page);
  /* KEEP THE WEEK'S CALLS */
  const keepBtn = page.locator('#view button', { hasText: 'Hifadhi simu za wiki hii' });
  check('5k. the week\'s calls are offered to be kept (read live, the week is over)', await keepBtn.count() === 1);
  await keepBtn.click();
  await waitToast(page, /Simu zimehifadhiwa: 3 maafisa/);
  await page.waitForFunction(() => /zimehifadhiwa \(3 maafisa\)/.test((document.getElementById('view') || {}).textContent || ''), null, { timeout: 8000 });
  const kept = DB._dump('points_call_weeks');
  check('5l. three officers\' weeks are kept (name, team, customers, dials, talk) and the source line now says kept', kept.length === 3 && kept.every(r => r.week_start === WEEK) && kept.some(r => r.name === 'ASHA OFFICER' && Number(r.pf_calls) === 40 && Number(r.pf_dials) === 55), JSON.stringify(kept));
  check('5m. the keeping button is gone once the week is kept', await page.locator('#view button', { hasText: 'Hifadhi simu za wiki hii' }).count() === 0);
  /* the running week */
  await page.locator('[data-week-step="1"]').click(); await waitScreen(page);
  await openRow(page, 'GRACE GMO');
  d = await drawerText(page);
  check('5n. in the running week the card says the week is not over and offers no payment', /Wiki bado haijaisha/.test(d) && !(await page.evaluate(() => !!document.getElementById('ptPayBtn'))), d.slice(0, 500));
  await closeDrawerNow(page);
  check('5o. Finance holding the report alone was asked for nothing else of the points: no config function was called', ['pointsConfigSave', 'pointsConfigClear'].every(f => asked(page, f).length === 0));
  await shot(page, 'points-finance.png');
  await ctx.close();
});

/* 5b. A role with two services of Finance: the bar -------------------------------------------------------------------------------------------------------------------------- */
await section('5p', async () => {
  const { page, ctx } = await pageOf('finance-both');
  await signIn(page, 'FIB1');
  await page.locator('#nav button[data-v="grp_finance"]').click(); await settle(page, 500);
  const bar = await page.evaluate(() => ({ view: S.view, pills: [...document.querySelectorAll('#view .grpbar .pill')].map(b => b.innerText.trim()) }));
  check('5p. a role with the advance report and the points report sees a bar of exactly those two', bar.pills.length === 2 && /Ripoti ya advance/.test(bar.pills[0]) && /Bonasi za wiki/.test(bar.pills[1]), JSON.stringify(bar));
  await page.locator('#view .grpbar .pill', { hasText: 'Bonasi za wiki' }).first().click(); await settle(page, 600);
  await toPointsTab(page);
  check('5q. the second button opens the report', await page.evaluate(() => S.view === 'pointsrep' && document.querySelectorAll('#mainCard tbody tr[data-i]').length === 5));
  await ctx.close();
  const none = await pageOf('no-points');
  await signIn(none.page, 'NOP1');
  const ids = await none.page.evaluate(() => [...document.querySelectorAll('#nav button')].map(b => b.getAttribute('data-v')));
  check('5r. a role that holds none of Finance has no entry for it', !ids.includes('grp_finance') && !ids.includes('pointsrep'), ids.join(','));
  const refused = await none.page.evaluate(() => fetch('/api/portal', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: S.code, fn: 'pointsReport', args: {}, via: hopeVia_() }) }).then(r => r.status));
  check('5s. and the server refuses the report to it (the tab is the gate, not the menu)', refused === 403 || refused === 401, refused);
  await none.ctx.close();
});

/* 6. (A VIEW-ONLY CODE is not asked here: sign-in gives a view-only role its fixed list of tabs, USER_TABS and three more, and never a tab that is only ticked for a role, so the real
      sign-in cannot reach the report; the wall is held by test/points-report.test.mjs, which calls every write with a view-only user that holds the tab, and by test/view-only-wall.test.mjs.) */

/* 7. THE PILOT: five people earned something -------------------------------------------------------------------------------------------------------------------------------- */
await section('7', async () => {
  const many = BOARD.concat([1, 2, 3, 4, 5, 6, 7, 8].map(i => BR('OFFICER NO' + i, 'KONGOWE', { pfCalls: i * 10 })));
  useWorld(worldOf({}, { board: many }));
  const { page, ctx } = await pageOf('pilot');
  await signIn(page, 'ADM1');
  await toPoints(page);
  const fold = page.locator('#view details.fold summary', { hasText: 'Jaribio la pointi' });
  await fold.click(); await page.waitForTimeout(150);
  const f = await pilotText(page);
  check('7a. the pilot fold opens and says how the week\'s points are spread: everybody (13 people) and by role', f.open && /WadhifaWatuChiniKatiWastaniJuuWote13/.test(f.text) && /GMO1/.test(f.text) && /FIELD OFFICER2/.test(f.text) && /\(wadhifa haujulikani\)8/.test(f.text) && !/Everybody|\(none\)/.test(f.text), f.text.slice(0, 500));
  check('7b. with five people or more it suggests where the levels could begin, five levels, and says the bonus is the owner\'s', /Pointi za kuanzia zinazopendekezwa:/.test(f.text) && ['BRONZE', 'SILVER', 'GOLD', 'TITANIUM', 'PREMIUM'].every(L => f.text.includes(L)) && /kiasi cha bonasi ni chako kuamua\./.test(f.text) && !/yours to choose/.test(f.text), f.text.slice(0, 900));
  const before = asked(page, 'pointsConfigSave').length;
  await page.locator('#view button', { hasText: 'Zitumie kama mwanzo wa ngazi' }).click();
  await waitToast(page, /Pointi za kuanzia zimejazwa/);
  const boxes = await page.evaluate(() => ['BRONZE', 'SILVER', 'GOLD', 'TITANIUM', 'PREMIUM'].map(L => [document.getElementById('ptL_' + L + '_min').value, (document.getElementById('ptL_' + L + '_bonus') || {}).value]));
  const mins = boxes.map(b => Number(b[0]));
  check('7c. "use them as the start" fills the five minimum boxes with rising numbers and leaves every bonus box EMPTY', mins.every(n => n > 0) && mins.every((n, i) => i === 0 || n > mins[i - 1]) && boxes.slice(0, 4).every(b => b[1] === ''), JSON.stringify(boxes));
  check('7d. nothing was saved by pressing it', asked(page, 'pointsConfigSave').length === before && settingOf('POINTS_LADDERS') == null, settingOf('POINTS_LADDERS'));
  await page.locator('#ptLadderCard button', { hasText: 'Hifadhi' }).click();
  await waitToast(page, /^Haikuhifadhiwa: /);
  check('7e. saving that ladder with no bonus is refused in words (the bonus is the owner\'s to choose), and nothing is stored', /bonasi|bonus/i.test(await toastText(page)) && settingOf('POINTS_LADDERS') == null, await toastText(page));
  await page.fill('#ptL_BRONZE_bonus', '1000'); await page.fill('#ptL_SILVER_bonus', '2000'); await page.fill('#ptL_GOLD_bonus', '3000'); await page.fill('#ptL_TITANIUM_bonus', '4000');
  await page.locator('#ptLadderCard button', { hasText: 'Hifadhi' }).click();
  await waitToast(page, /Imehifadhiwa/);
  await page.waitForFunction(() => /TZS/.test((document.querySelector('#view .kpis') || {}).textContent || '') && !/\u2014/.test((document.querySelectorAll('#view .kpis .kpi')[3] || {}).textContent || ''), null, { timeout: 8000 });
  const k = await kpisOf(page);
  check('7f. with the bonuses added it saves, and the cost counter now prices the week', /^TZS [0-9,]+$/.test(k[3][1]) && num(k[3][1]) > 0, JSON.stringify(k[3]));
  await shot(page, 'points-pilot.png');
  await ctx.close();
  /* the same week as Finance sees it: the suggestion, with no button to use it */
  const fin = await pageOf('pilot-finance');
  await signIn(fin.page, 'FIN1');
  await fin.page.locator('#nav button[data-v="grp_finance"]').click(); await settle(fin.page, 600);
  await toPointsTab(fin.page);
  const ft = await fin.page.evaluate(() => ({ cost: [...document.querySelectorAll('#view .kpis .kpi')][3].textContent.replace(/\s+/g, ' '), use: [...document.querySelectorAll('#view button')].some(b => /Zitumie kama mwanzo/.test(b.textContent)) }));
  ft.text = (await pilotText(fin.page)).text;
  check('7g. Finance sees the same pilot and the cost of the ladder, with no button to use the suggestion', /TZS/.test(ft.cost) && !ft.use && /Pointi za kuanzia zinazopendekezwa/.test(ft.text || ''), JSON.stringify(ft).slice(0, 400));
  await fin.page.evaluate(() => [...document.querySelectorAll('#view details.fold')].forEach(d => { d.open = true; }));
  await fin.page.locator('#view button', { hasText: 'Wastani kwa kila wadhifa, wiki 3 zilizopita' }).click();
  await fin.page.waitForSelector('#ptAvg3 table', { timeout: 8000 });
  const a3 = await fin.page.evaluate(() => ({ head: [...document.querySelectorAll('#ptAvg3 th')].map(x => x.textContent.trim()), first: (document.querySelector('#ptAvg3 tbody tr') || {}).textContent, rows: document.querySelectorAll('#ptAvg3 tbody tr').length }));
  check('7h. one button puts the three finished weeks side by side: each role\'s average a week, and across them', a3.head.length === 5 && a3.head[0] === 'Wadhifa' && a3.head[4] === 'Wastani' && /^Wote/.test(a3.first || '') && a3.rows >= 2, JSON.stringify(a3));
  await fin.page.locator('#ptAvg3').scrollIntoViewIfNeeded();
  await shot(fin.page, 'points-avg3.png');
  await fin.ctx.close();
});

/* 8. BEFORE db/RUN-ME-123 ----------------------------------------------------------------------------------------------------------------------------------------------------- */
await section('8', async () => {
  useWorld(worldOf({}, { missingTables: ['points_payouts', 'points_call_weeks'] }));
  const { page, ctx } = await pageOf('no-tables');
  await signIn(page, 'ADM1');
  await toPoints(page);
  const txt = await viewText(page);
  const t = await tableOf(page);
  check('8a. the report still answers (five rows, the points worked out live)', t.rows.length === 5 && personOf(t, 'GRACE GMO').Jumla === '242', JSON.stringify(t.rows.length));
  check('8b. a red note names the file to run and says nothing can be kept or marked paid', await page.evaluate(() => /^\u26a0 Majedwali ya pointi bado hayapo \(db\/RUN-ME-123-points\.sql\): pointi zinahesabiwa moja kwa moja lakini hakuna kinachohifadhiwa wala kuwekwa "imelipwa"\.$/.test((document.querySelector('#view .note.bad') || {}).textContent || '')) && !/nothing is kept/.test(txt), txt.slice(0, 400));
  check('8c. the call line says the table of kept calls is not there, and no keeping is offered', /Jedwali la simu zilizohifadhiwa halipo \(db\/RUN-ME-123-points\.sql\): hakuna kinachohifadhiwa\./.test(txt) && !/The table of kept calls/.test(txt) && !(await page.evaluate(() => [...document.querySelectorAll('#view button')].some(b => /Hifadhi simu za wiki hii/.test(b.textContent)))), txt.slice(0, 600));
  await openRow(page, 'GRACE GMO');
  const d = await drawerText(page);
  check('8d. a person\'s card offers no payment and says why, with the file', !(await page.evaluate(() => !!document.getElementById('ptPayBtn'))) && /RUN-ME-123/.test(d), d.slice(0, 500));
  await ctx.close();
});

/* 9. WHAT A PERSON TYPED IS TEXT ---------------------------------------------------------------------------------------------------------------------------------------------- */
await section('9', async () => {
  const evil = '<img src=x onerror="window.__xss=1"> OFFICER';
  useWorld(worldOf({ call_users: [{ name: evil, role: '<u>ROLE</u>' }] }, { board: BOARD.concat([BR(evil, 'KONGOWE', { pfCalls: 7 })]) }));
  const { page, ctx } = await pageOf('hostile');
  await signIn(page, 'ADM1');
  await toPoints(page);
  await page.fill('#ptBlackText', evil + ' | <script>window.__xss=3</script></textarea><i id="ptpwn">x</i>');   // a textarea ends at its closing tag: only an escaped box holds this whole
  await page.locator('#ptBlackCard button', { hasText: 'Hifadhi' }).click();
  await waitToast(page, /Imehifadhiwa/);
  await page.waitForFunction(() => /Amezuiwa/.test((document.getElementById('mainCard') || {}).textContent || ''), null, { timeout: 8000 });
  const t = await tableOf(page);
  const ni = t.heads.findIndex(h => /^Jina/.test(h));
  check('9a. the hostile name is drawn as the text it is, and it is the blacklisted person', t.rows.some(r => r[ni] === evil && /Amezuiwa/.test(r.join(' '))), JSON.stringify(t.rows.map(r => r[ni])));
  await openRow(page, evil);
  const d = await drawerText(page);
  check('9b. the card shows the typed reason as text', d.includes('<script>window.__xss=3</script>') && d.includes('<U>ROLE</U>'), d.slice(0, 500));
  const roleOpts = await page.evaluate(() => [...document.querySelectorAll('#ptLadderRole option')].map(o => o.textContent));
  check('9c. the role picker lists the typed role as text', roleOpts.some(o => o.includes('<U>ROLE</U>')), JSON.stringify(roleOpts));
  check('9d. nothing ran: no script set the marker', await page.evaluate(() => typeof window.__xss === 'undefined' && !document.querySelector('#view img[src="x"], #drawer img[src="x"], #view script, #drawer script')));
  check('9e. the blacklist box holds the typed text whole: a closing tag typed into it ends nothing and adds nothing to the page', await page.evaluate(() => { const t = document.getElementById('ptBlackText'); return !!t && !document.getElementById('ptpwn') && t.value.includes('</textarea><i id="ptpwn">x</i>'); }), await page.evaluate(() => { const t = document.getElementById('ptBlackText'); return t ? t.value.slice(-120) : 'no box'; }));
  await ctx.close();
});

/* 9r. A ROW THAT CANNOT BE READ: the screen ASKS before it writes over it; a refusal changes nothing, a yes starts the row afresh ---------------------------------------------------- */
await section('9r', async () => {
  useWorld(worldOf({ settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'POINTS_WEIGHTS', value: '{not json' }] }));
  const { page, ctx } = await pageOf('unreadable');
  await signIn(page, 'ADM1');
  await toPoints(page);
  await page.selectOption('#ptWeightsRole', '*');      // the unreadable row is the general one: the card opens on the first role (handbook Part 354)
  page.dialogMode = 'dismiss';
  await page.fill('#ptW_calls', '3');
  await page.locator('#ptWeightsCard button', { hasText: 'Hifadhi' }).click();
  await page.waitForTimeout(700);
  check('9r-1. a weights row that cannot be read: saving ASKS first, and a refusal changes nothing', page.dialogs.length === 1 && page.dialogs[0] === 'Safu hii haisomeki. Kuianza upya kutafuta kilichopo. Endelea?' && settingOf('POINTS_WEIGHTS') === '{not json', page.dialogs.join(' | ') + ' :: ' + settingOf('POINTS_WEIGHTS'));
  page.dialogMode = 'accept';
  await page.locator('#ptWeightsCard button', { hasText: 'Hifadhi' }).click();
  await waitToast(page, /Imehifadhiwa/);
  check('9r-2. a yes starts the row afresh: the weights are saved', /"calls":\s*3/.test(settingOf('POINTS_WEIGHTS') || ''), settingOf('POINTS_WEIGHTS'));
  await ctx.close();
});

/* 10. THE PAGE DOES NOT SLIDE SIDEWAYS ----------------------------------------------------------------------------------------------------------------------------------------- */
await section('10', async () => {
  useWorld(worldOf({}, {}));
  const sizes = [[1700, 1100], [1366, 800], [390, 800]];
  for (const [w, h] of sizes) {
    const { page, ctx } = await pageOf('width-' + w, { width: w, height: h });
    await signIn(page, 'ADM1');
    await toPoints(page);
    const m = await page.evaluate(() => {
      let body = document.getElementById('view'); while (body && body.parentElement && !/auto|scroll/.test(getComputedStyle(body).overflowX + getComputedStyle(body).overflowY)) body = body.parentElement;
      const bar = document.querySelector('#view .bar'), kp = document.querySelector('#view .kpis');
      const sc = document.querySelector('#mainCard .scroll');
      return { docW: document.documentElement.scrollWidth, winW: window.innerWidth, bodyW: body ? body.scrollWidth : 0, bodyCW: body ? body.clientWidth : 0,
        barW: bar ? bar.scrollWidth : 0, barCW: bar ? bar.clientWidth : 0, kpW: kp ? kp.scrollWidth : 0, kpCW: kp ? kp.clientWidth : 0, hasScroll: !!sc, fit: !!document.querySelector('#mainCard .scroll.fitw, #mainCard .fitw') };
    });
    check('10-' + w + '. at ' + w + ' px the page does not slide sideways and the bar and the counters fit their boxes', m.docW <= m.winW + 1 && m.bodyW <= m.bodyCW + 1 && m.barW <= m.barCW + 1 && m.kpW <= m.kpCW + 1, JSON.stringify(m));
    check('10-' + w + 'b. the table sits in a scrolling box of its own and breaks at spaces only', m.hasScroll && m.fit, JSON.stringify(m));
    await shot(page, 'points-' + w + '.png');
    await ctx.close();
  }
});

/* 11. THE COST ----------------------------------------------------------------------------------------------------------------------------------------------------------------- */
await section('11', async () => {
  useWorld(worldOf({}, {}));
  const { page, ctx } = await pageOf('cost');
  await signIn(page, 'ADM1');
  page.asked.length = 0;
  await toPoints(page);
  const fns = page.asked.map(a => a[0]);
  check('11a. opening the report asks for the report once, and for no other function of the points', fns.filter(f => f === 'pointsReport').length === 1 && !fns.some(f => /^points(MarkPaid|KeepCalls|ConfigSave|ConfigClear)$/.test(f)), JSON.stringify(fns));
  await page.locator('[data-week-step="-1"]').click(); await waitScreen(page);
  check('11b. a week step is one more report and nothing else of the points', page.asked.filter(a => /^points/.test(a[0])).map(a => a[0]).join() === 'pointsReport,pointsReport', JSON.stringify(page.asked.map(a => a[0])));
  await openRow(page, 'GRACE GMO'); await closeDrawerNow(page);
  check('11c. opening a person\'s card asks the server nothing (it is drawn from the report)', page.asked.filter(a => /^points/.test(a[0])).length === 2, JSON.stringify(page.asked.map(a => a[0])));
  await ctx.close();
});

check('12. no page error anywhere', errs.length === 0, errs.slice(0, 4).join(' || '));

await browser.close();
server.close();
for (const f of ok) console.log('  ok   ' + f);
for (const f of fail) console.log('  FAIL ' + f);
console.log(ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
