/* THE DEFAULTERS FOLLOWUP TAB HAS A TEAM CHOICE. The REAL public/app.html in a real browser, talking to the REAL portalApi over the repository's own fake database.

     "Add team sort, at defaulter followup nav so that I can choose team(s)"                        -- the owner, 29 Nov 2026 (handbook Part 171)

   What it proves:

     1. the tab opens asking for no team in particular and lists every customer of the person's teams; the team dropdown (the dashboard's own) is the first
        thing in the filter row and says "All teams";
     2. ticking one team and pressing Sawa / OK asks the SERVER for that team and the list narrows to its customers (the totals follow);
     3. ticking two teams brings both;
     4. the choice is REMEMBERED for this tab on its own key (leaving the tab and coming back asks for the same teams), and the dashboard's saved pick is left
        exactly as it was;
     5. "All teams" brings everything back and forgets the choice;
     6. a person with ONE team sees no dropdown (there is nothing to choose);
     7. a person who holds some teams is never shown the others, whatever is asked (narrower, never wider);
     8. no page error.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-followup-teams.mjs

   CHROME overrides the browser path; APP_FILE and MOD_DIR run it against another copy of the page; SHOTS=<dir> saves a picture. Exit code 0 = all passed. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { portalApi } = await import(path.join(ROOT, 'api/_lib/portal-core.js'));
const APP = fs.readFileSync(process.env.APP_FILE || path.join(ROOT, 'public/app.html'), 'utf8');
const MOD_DIR = process.env.MOD_DIR || path.join(ROOT, 'public/mod');

const F = (ref, team, arrears) => ({ ref, team, full_name: 'CUSTOMER ' + ref, contact: '0700000' + ref, status: 'DEFAULTER', arrears, ds: '3/6', dc: 1, last_trans: '2026-07-10', fu_status: null });
const tables = () => ({
  teams: ['KONGOWE', 'MBAGALA', 'TEMEKE'].map(team => ({ team, team_code: 'C-' + team[0], branch: null, zone: 'DAR CENTER', opm: null, recovery: null, gmo: 'GMO ONE', manager: null, credit: null, expected: null, bike: null })),
  access_codes: [{ code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['followup'] }, { code: 'GMO1', name: 'GMO ONE', role: 'GMO', teams: ['KONGOWE'], tabs: ['followup'] }],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }], roles: [], audit_log: [],
  followup_status: [F('1001', 'KONGOWE', 100), F('1002', 'KONGOWE', 200), F('1003', 'MBAGALA', 400), F('1004', 'TEMEKE', 800)],
  followup_comments: [], defaulter_snapshots: [], repayment_snapshots: [],
});
const ADMIN = { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['followup'] };
const GMO = { code: 'GMO1', name: 'GMO ONE', role: 'GMO', teams: ['KONGOWE'], tabs: ['followup'] };
const db = fakeDb(tables());
let USER = ADMIN; const ASKED = [];
const warn = console.warn; console.warn = () => {};

const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/' || u.pathname.startsWith('/app')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(APP); return; }
  if (u.pathname.startsWith('/mod/')) {
    const f = path.join(MOD_DIR, path.basename(u.pathname));
    if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(fs.readFileSync(f)); return; }
  }
  if (u.pathname === '/api/me') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, build: null })); return; }
  if (u.pathname === '/api/portal') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', async () => {
      const { fn, args } = JSON.parse(b || '{}');
      let out;
      try { if (fn === 'followup') ASKED.push(args || {}); out = fn === 'followup' ? await portalApi(db, USER, fn, args || {}) : { rows: [] }; }
      catch (e) { res.writeHead(e.status || 500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: String((e && e.message) || e) })); return; }
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, ...out, workspace: 'hopepmo' }));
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
const BENIGN = /favicon|status of 404|ERR_FAILED|brand|status of 500|status of 403/;
const UI = { presentSeconds: 3600, refreshSeconds: 6000, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 };

async function open(user, pre) {
  USER = user; ASKED.length = 0;
  const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(8000);
  await page.goto(base + '/');
  if (pre) await page.evaluate(([k, v]) => localStorage.setItem(k, v), pre);
  await page.evaluate(m => { S.code = m.code; start(m); }, { code: user.code, name: user.name, role: user.role, teams: user.teams, teamCount: null, tabs: user.tabs, can: { dashboard: true, upload: false, admin: false }, ui: UI });
  await page.waitForTimeout(300);
  await page.evaluate(() => go('followup', {}));
  await page.waitForFunction(() => document.querySelectorAll('#view table tbody tr').length >= 1);
  /* THE ONE REPAINT NOBODY ASKS FOR. The page asks for its hints 2.5 s after a sign-in and, when they land, draws the list on screen again
     (tipsStart() in public/app.html; handbook Part 133). The team dropdown is part of what is drawn again, so one that is open at that moment
     comes back closed. This check is about the choice of teams, so it lets that one repaint pass before it presses anything: its fifth step
     comes about two and a half seconds after the sign-in, and on 27 Dec 2026 it opened the dropdown just as the repaint landed and then found
     no OK button to press, each time it was run (handbook Part 336). */
  await page.waitForFunction(() => !!S.tips, null, { timeout: 12000 });
  await page.waitForTimeout(250);
  return page;
}
const view = pg => pg.evaluate(() => {
  const t = e => (e.textContent || '').replace(/\s+/g, ' ').trim();
  return { btn: t(document.getElementById('teamPickBtn') || { textContent: '' }), hasPick: !!document.getElementById('teamPick'),
    rows: [...document.querySelectorAll('#view table tbody tr:not(.totrow)')].map(t).filter(x => !/^Showing/.test(x)),   // the total row by its class: its name follows the language switch (handbook Part 338)
    kpis: [...document.querySelectorAll('#view .kpis .kpi')].map(k => t(k)), foot: (document.querySelector('#view .tfoot, #view .foot') || {}).textContent || '' };
});
const refsOf = v => v.rows.map(r => (/CUSTOMER (100\d)/.exec(r) || [])[1]).filter(Boolean).sort();
const pick = async (pg, teams) => {
  await pg.click('#teamPickBtn'); await pg.waitForSelector('#teamPickMenu:not([hidden])');
  await pg.evaluate(ts => { const m = document.getElementById('teamPickMenu'); const all = m.querySelector('[data-teamopt=""]');
    if (!ts.length) { all.checked = true; all.dispatchEvent(new Event('change', { bubbles: true })); return; }
    for (const b of m.querySelectorAll('[data-teamopt]')) { const n = b.getAttribute('data-teamopt'); if (!n) continue; b.checked = ts.includes(n); b.dispatchEvent(new Event('change', { bubbles: true })); } }, teams);
  await pg.click('#teamPickOk'); await pg.waitForTimeout(500);
};

try {
// ---- 1. the first open: nobody picked
let page = await open(ADMIN, ['hopeDashTeams_ADM1', JSON.stringify(['MBAGALA'])]);
let v = await view(page);
check('1 the tab opens asking for no team in particular', ASKED[0] && Array.isArray(ASKED[0].teams) && ASKED[0].teams.length === 0, JSON.stringify(ASKED[0]));
check('1 every customer of the person\'s teams is listed (four)', JSON.stringify(refsOf(v)) === JSON.stringify(['1001', '1002', '1003', '1004']), JSON.stringify(v.rows));
check('1 the team dropdown is there and says all teams', v.hasPick && /Timu zote \/ All teams/.test(v.btn), JSON.stringify(v.btn));
if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, 'followup-teams-all.png') }); }
// ---- 2. one team
await pick(page, ['MBAGALA']);
v = await view(page);
check('2 ticking MBAGALA and pressing OK asks the SERVER for that team', JSON.stringify(ASKED[ASKED.length - 1].teams) === JSON.stringify(['MBAGALA']), JSON.stringify(ASKED[ASKED.length - 1]));
check('2 the list is that team\'s customer only', JSON.stringify(refsOf(v)) === JSON.stringify(['1003']), JSON.stringify(v.rows));
check('2 the dropdown names the team', /MBAGALA/.test(v.btn) && !/All teams/.test(v.btn), JSON.stringify(v.btn));
check('2 the totals follow: one customer, 400 in arrears', v.kpis.some(k => /Customers\s*1\b/.test(k)) && v.kpis.some(k => /Total arrears\s*400\b/.test(k)), JSON.stringify(v.kpis));
if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'followup-teams-one.png') });
// ---- 3. two teams
await pick(page, ['KONGOWE', 'TEMEKE']);
v = await view(page);
check('3 two teams: both are listed (three customers)', JSON.stringify(refsOf(v)) === JSON.stringify(['1001', '1002', '1004']) && /KONGOWE, TEMEKE/.test(v.btn), JSON.stringify([v.rows, v.btn]));
// ---- 4. remembered on its own key; the dashboard's pick untouched
const keys = await page.evaluate(() => ({ fu: localStorage.getItem('hopeTeams_followup_ADM1'), dash: localStorage.getItem('hopeDashTeams_ADM1') }));
check('4 the choice is remembered for this tab on its own key', keys.fu === JSON.stringify(['KONGOWE', 'TEMEKE']), JSON.stringify(keys));
check('4 the dashboard\'s saved pick is exactly as it was', keys.dash === JSON.stringify(['MBAGALA']), JSON.stringify(keys));
await page.evaluate(() => go('dashboard', {})); await page.waitForTimeout(400);
await page.evaluate(() => go('followup', {}));
await page.waitForFunction(() => document.querySelectorAll('#view table tbody tr').length >= 1); await page.waitForTimeout(300);
v = await view(page);
check('4 leaving the tab and coming back asks for the same teams and shows them', JSON.stringify(ASKED[ASKED.length - 1].teams) === JSON.stringify(['KONGOWE', 'TEMEKE']) && JSON.stringify(refsOf(v)) === JSON.stringify(['1001', '1002', '1004']), JSON.stringify([ASKED[ASKED.length - 1], v.rows]));
// ---- 5. all teams again
await pick(page, []);
v = await view(page);
const keys2 = await page.evaluate(() => ({ fu: localStorage.getItem('hopeTeams_followup_ADM1'), dash: localStorage.getItem('hopeDashTeams_ADM1') }));
check('5 "All teams" brings everything back', JSON.stringify(refsOf(v)) === JSON.stringify(['1001', '1002', '1003', '1004']) && /All teams/.test(v.btn), JSON.stringify([v.rows, v.btn]));
check('5 and forgets the choice, leaving the dashboard\'s alone', keys2.fu === null && keys2.dash === JSON.stringify(['MBAGALA']), JSON.stringify(keys2));
await page.close();

// ---- 6 and 7. a person with one team: no dropdown, and never another team's customers
page = await open(GMO);
v = await view(page);
check('6 a person with ONE team sees no dropdown: there is nothing to choose', v.hasPick === false, JSON.stringify(v.btn));
check('7 they see their own team\'s customers only', JSON.stringify(refsOf(v)) === JSON.stringify(['1001', '1002']), JSON.stringify(v.rows));
// even a stored pick for a team they do not hold changes nothing (narrower, never wider)
await page.evaluate(() => { localStorage.setItem('hopeTeams_followup_GMO1', JSON.stringify(['TEMEKE'])); S.args = {}; go('followup', {}); });
await page.waitForTimeout(600);
v = await view(page);
check('7 a remembered pick of a team they do not hold changes nothing for them', JSON.stringify(refsOf(v)) === JSON.stringify(['1001', '1002']) && !v.rows.some(r => /1004/.test(r)), JSON.stringify([ASKED[ASKED.length - 1], v.rows]));
await page.close();
} catch (e) { fail.push('the check stopped: ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); }

check('8 no page error', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close(); srv.close(); console.warn = warn;
if (process.env.VERBOSE) for (const o of ok) console.log('ok    ' + o);
for (const f of fail) console.log('FAIL  ' + f);
console.log(`${ok.length} passed, ${fail.length} failed`);
process.exit(fail.length ? 1 : 0);
