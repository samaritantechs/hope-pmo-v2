/* THE PHONE'S EXP.DEF TAB OPENS ON EVERYBODY EVERY TIME IT IS ENTERED: the whole team ("Timu yote") and not a leader's own list ("Zangu"), and the
   "Wote" pill and not a role. The REAL public/call.html in a real browser, against a stub /api/call that answers the scope the page asks for the way
   api_callList does (a leader asking for "team" is given everybody's list, asking anything else their own), as a leader (a manager), a plain officer
   and a bike officer.

     "at expected defaulter always open "wote" as default since some staff domt notice the muhtasari and after all the assigned ones alredady have
      their names on customer cards"                                                          -- the owner, 22 Dec 2026 (handbook Part 276)

   Both switches live INSIDE the collapsible Muhtasari. A leader's list opened on their own customers and a role pill pressed once was kept on the
   handset for good, so a person who never noticed the Muhtasari, or folded it away, saw a narrowed list with nothing on the screen to say so.
   What it proves:

     1. a leader opens Exp.Def: the page asks for the whole team, "Timu yote" and the only lit pill "Wote", all six customers are listed, Wateja says
        6, and every card names the leader it is assigned to;
     2. a pill pressed in this visit narrows the list (GMO: two customers, the pill lit, Wateja 2) and a search typed and cleared, which redraws the
        screen in place, does NOT put Wote back: the visit's own choice stays while the person is on the tab;
     3. leaving for Leo and coming back puts Wote back at once, all six customers, and asks the server for nothing (the list is the one on the handset);
     4. THE OWNER'S OWN REASON: press Manager, fold the Muhtasari away (so that no pill is on the screen), go to Leo and come back: all six customers are
        listed, not the two the pill had narrowed to, and the Muhtasari is still folded (what the person folded is theirs);
     5. a page opened afresh on a handset that holds the role an OLDER version remembered (localStorage hcXdRole = GMO) opens on Wote with all six
        customers, and the old key is gone from the handset;
     6. a bike officer has no pills and no switch and sees the two bike customers, on opening and after another tab and back: nothing changed for them;
     7. "Zangu" pressed is for this visit: the leader's own two customers, a search typed and cleared keeps it, and coming back from Leo shows the
        list in hand at once while ONE request for the whole team's is on its way, then all six with "Timu yote" lit, and no request after that;
     8. if that request fails, the list in hand stays on the screen with its switch ("Zangu") lit and no error over it, and the next entry asks again;
     9. a handset whose saved list is a leader's own one (kept by a version of this page that opened a leader on Zangu) shows it at once and asks for
        the whole team's behind it, which replaces it on the screen and in the handset's saved copy;
     10. an officer with no switch opens on everybody's list (asked for as "team", which the server answers exactly as it answered "auto" for them)
         and is never asked again on coming back;
     11. a press of "Zangu" or "Timu yote" that fails (no signal) leaves the list in hand, lights the switch that matches it and says so, where it
         used to throw the list away;
     12. with the Muhtasari folded, its label still says "Zangu" (and the role) when the list is narrowed, and nothing extra when it is not;
     13. a role pill that leaves nobody says it is the pill, with the number "Wote" would show;
     14. the offline copy saves the whole team's list whatever was pressed before it, and the screen and the saved copy agree with it (a bike
         officer's own list, unchanged);
     15. reloading the page after "Zangu" opens on everybody: the choice is not on the handset;
     16. no page error in any of it.

   Lives OUTSIDE test/ on purpose (it needs a browser). To run it:

       npm i --no-save playwright-core
       CHROME=/opt/pw-browsers/chromium node tools/browser-checks/call-opens-on-defaults.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures; APP_FILE=<path> runs it on another copy of the page. Exit code 0 = everything
   passed. Made-up people only. */
import { chromium } from 'playwright-core';
import { signedInThisWeek, speaksSwahili } from './_phone-signed-in.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const SHOTS = process.env.SHOTS || '';
const PAGE = fs.readFileSync(process.env.APP_FILE || path.join(ROOT, 'public/call.html'), 'utf8');

const row = (ref, name, role, team, leader) => ({ ref, name, contact: '07120000' + ref.slice(1).padStart(2, '0'), gName: '', gContact: '', amt: 5000,
  installment: 100, custStatus: 'DEFAULTER', fuStatus: 'D3', initial: 6000, recovered: 1000, ds: '3/6', days: 3, team, called: false, leader, role });
const ROWS = [
  row('R1', 'AMINA JUMA', 'GMO', 'T1', 'GERARD G'), row('R2', 'PILI SALUM', 'GMO', 'T1', 'GERARD G'),
  row('R3', 'ZAWADI OMARI', 'MANAGER', 'T2', 'MARY M'), row('R4', 'HAMISI RAJABU', 'MANAGER', 'T2', 'MARY M'),
  row('R5', 'NEEMA PAUL', 'BIKE', 'T3', 'BAKARI B'), row('R6', 'SALMA IDDI', 'BIKE', 'T3', 'BAKARI B'),
];
const OWN = [ROWS[2], ROWS[3]];   // MARY M's own customers
const BOOT_LEADER = { ok: true, name: 'MARY M', team: 'T1', role: 'Manager', leader: true, expdfLeader: true, bikeView: false, logoutEnabled: true,
  syncEverySec: 300, brand: 'HOPE', fuStatuses: ['AMETOA AHADI'], fuNeedDate: [], fuNeedComment: [], fuNeedNumber: [], userId: 'U-MARY', systemOpen: true,
  callBuild: null, leaderTeams: 'T1,T2,T3' };
const BOOT_OFFICER = Object.assign({}, BOOT_LEADER, { name: 'JOHN O', role: 'Officer', leader: false, userId: 'U-JOHN', leaderTeams: '' });
const BOOT_BIKE = Object.assign({}, BOOT_LEADER, { name: 'JUMA B', role: 'Bike Recovery', leader: false, bikeView: true, userId: 'U-JUMA' });
let BOOT = BOOT_LEADER;
const ASKS = [];            // the scope asked for, each time the page asked for the Exp.Def list
let FAIL = 0;               // the next n Exp.Def requests are answered with a server error
let GATE = null;            // while set, an Exp.Def answer waits for it
let REPGATE = null;         // while set, a Ripoti answer waits for it

const holdExpdf = () => { let release; GATE = new Promise(r => { release = r; }); return () => { GATE = null; release(); }; };
const holdReport = () => { let release; REPGATE = new Promise(r => { release = r; }); return () => { REPGATE = null; release(); }; };

/* What api_callList(…, 'expdf', scope) says (api/_lib/expdf.js expdfMine): a leader of some of the book gets their own list unless they ask for the
   team's; somebody who leads none of it gets the team's either way and no switch. A bike officer is a leader of their own bike customers. */
function expdfAnswer(scope) {
  const sw = !!(BOOT.leader || BOOT.bikeView);
  const mine = BOOT.bikeView ? true : (sw && scope !== 'team');
  const rows = (BOOT.leader && mine) ? OWN : ROWS;
  const sum = k => rows.reduce((a, r) => a + r[k], 0);
  return { ok: true, rows, asOf: '2026-07-24', stale: false, expdf: { totals: { customers: rows.length, arrears: sum('amt'), initial: sum('initial'),
    recovered: sum('recovered'), pct: Math.round(100 * sum('recovered') / sum('initial')) }, byCycle: [{ cycle: 'D3', customers: rows.length, arrears: sum('amt') }],
    byLeader: [], dayName: 'Fri', date: '2026-07-24', hasBaseline: true, scope: mine ? 'mine' : 'team', canSwitch: sw, outside: [],
    diag: { deck: 144, assigned: 6, mine: 2, dated: 2, onToday: rows.length, undated: 0, noCycleDates: false } } };
}
function answer(fn) {
  if (fn === 'api_callBoot') return BOOT;
  if (fn === 'api_callList') return { ok: true, rows: [], asOf: '2026-07-24', stale: false };
  if (fn === 'api_callDailySummary') return { ok: true, period: 'day', col: { pct: 0.4 }, kesho: { pct: 0.1 }, weekCol: { pct: 0.5 }, sales: { pct: 0.3 },
    expdf: { pct: 0.2, num: 1000 }, recovery: { pct: 0.6, num: 900 }, totalDef: { num: 1, customers: 1, day: 'FRI', date: '2026-07-24', isToday: true }, dataVersion: 'v1' };
  if (fn === 'api_callSync') return { ok: true, added: 0, watermark: 1, dataVersion: 'v1' };
  if (fn === 'api_callReport') return { ok: true, users: [], totals: { dials: 0, calls: 0, duration: 0, otherDuration: 0, portfolio: 0, nonPortfolio: 0, connected: 0, ratio: 0, pfCalls: 0, pfDials: 0 },
    teams: [], days: [], categories: [], outcomes: [], leaders: [], debugScope: 'ALL', from: '2026-12-22', to: '2026-12-22' };
  if (fn === 'api_callNotifications') return { ok: true, unseen: 0, seenAt: '', items: [] };
  return { ok: true };
}
const srv = http.createServer((req, res) => {
  if (req.url === '/' || req.url.startsWith('/call')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(PAGE); return; }
  if (req.url === '/sw.js') { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(''); return; }
  if (req.url === '/api/call') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', async () => {
      const { fn, args } = JSON.parse(b || '{}');
      let code = 200, out;
      if (fn === 'api_callList' && (args || [])[1] === 'expdf') {
        ASKS.push(String(args[2]));
        if (FAIL > 0) { FAIL--; code = 500; out = { ok: false, error: 'simulated server error' }; }
        else { out = expdfAnswer(args[2]); if (GATE) await GATE; }
      } else { if (fn === 'api_callReport' && REPGATE) await REPGATE; out = answer(fn); }
      res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out));
    });
    return;
  }
  res.writeHead(404); res.end('');
});
await new Promise(r => srv.listen(0, r));
const base = 'http://127.0.0.1:' + srv.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + extra : ''));
// A section that throws is a failed point with its own name, never a crash that says nothing (the check goes on with the next one).
async function section(name, fn) {
  try { await fn(); } catch (e) { fail.push(name + ' -- the check stopped: ' + String(e && e.message || e).slice(0, 240)); }
  GATE = null; REPGATE = null; FAIL = 0;
}

async function open(label, boot, before, beforeArg) {
  BOOT = boot;
  ASKS.length = 0;
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 } });
  await signedInThisWeek(ctx);   // Part 211: a fresh browser is signed out by the weekly rule; this check is not about that
  await speaksSwahili(ctx);
  if (before) await ctx.addInitScript(before, beforeArg);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|status of 404|status of 500|ERR_FAILED|Failed to fetch|boot failed/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.goto(base + '/');
  await page.waitForFunction(() => { const t = document.getElementById('tabExpdf'); return t && !t.classList.contains('hide'); }, null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
  return { page, ctx, errs, label,
    shot: async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, label + '-' + name + '.png') }); } } };
}
const rowsAre = (page, n) => page.waitForFunction(n => document.querySelectorAll('#listRows .crow').length === n, n, { timeout: 5000 }).catch(() => {});
const state = page => page.evaluate(() => {
  const all = s => Array.from(document.querySelectorAll(s));
  return {
    lit: all('#expdfStrip .xrole button.on').map(b => b.textContent),
    pills: all('#expdfStrip .xrole button').map(b => b.textContent),
    scopes: all('#expdfStrip .xscope button').map(b => b.textContent),
    scope: all('#expdfStrip .xscope button.on').map(b => b.textContent),
    rows: all('#listRows .crow').map(r => r.getAttribute('data-ref')),
    chips: all('#listRows .crow').map(r => (r.querySelector('.crow-chips') || {}).textContent || ''),
    wateja: (document.querySelector('#expdfStrip .xstat b') || {}).textContent || '',
    shut: document.getElementById('expdfStrip').classList.contains('shut'),
    fold: (document.querySelector('#expdfStrip [data-xtog]') || {}).textContent || '',
    body: document.getElementById('body').textContent,
    // the report is on the screen when its own user-type list is in the list's place. (Its first choice read "Aina zote / All user types" until the
    // Zone list came, handbook Part 278: these points looked for those WORDS and held nothing once the words went.)
    report: !!document.querySelector('#body #repRole'),
    toast: (function () { const t = document.getElementById('toast'); return t && t.style.display !== 'none' ? t.textContent + '|' + t.className : ''; })(),
    // the list's own place (#body): the whole document's text would hold the page's own script, which has the sentence in it
    error: document.getElementById('body').textContent.indexOf('Imeshindikana kupakia') >= 0,
    key: (function () { try { return localStorage.getItem('hcXdRole'); } catch (e) { return 'ERR'; } })(),
    saved: (function () { try { const v = JSON.parse(localStorage.getItem('hcListCache_v1') || 'null'); return v && v.expdf ? v.expdf.scope + ':' + (v.cache.expdf || []).length : null; } catch (e) { return 'ERR'; } })(),
  };
});
const enterExpdf = async (page, n = 6) => { await page.click('#tabExpdf'); await rowsAre(page, n); await page.waitForTimeout(150); };
const enterLeo = async page => { await page.click('#tabs button[data-v="today"]'); await page.waitForTimeout(350); };
const six = ['R1', 'R2', 'R3', 'R4', 'R5', 'R6'].join();

await section('1-3 a leader opens, narrows, redraws in place, leaves and comes back', async () => {
  const h = await open('leader', BOOT_LEADER);
  await enterExpdf(h.page);
  let s = await state(h.page);
  check('1 opening Exp.Def asks for the whole team, once', ASKS.join() === 'team', ASKS.join());
  check('1 "Timu yote" is lit and the only lit pill is Wote (the pills are Wote, GMO, Manager, Bike)', s.scope.join() === 'Timu yote' && s.lit.join() === 'Wote' && s.pills.join() === 'Wote,GMO,Manager,Bike' && s.scopes.join() === 'Zangu,Timu yote', JSON.stringify([s.scope, s.lit, s.pills, s.scopes]));
  check('1 all six customers are listed and Wateja says 6', s.rows.join() === six && s.wateja === '6', JSON.stringify([s.rows, s.wateja]));
  check('1 every card names the leader it is assigned to', ['GMO · GERARD G', 'GMO · GERARD G', 'MANAGER · MARY M', 'MANAGER · MARY M', 'BIKE · BAKARI B', 'BIKE · BAKARI B'].every((t, i) => (s.chips[i] || '').indexOf(t) >= 0), JSON.stringify(s.chips));
  await h.shot('opens-on-everybody');

  await h.page.click('#expdfStrip [data-xr="GMO"]');
  await rowsAre(h.page, 2);
  s = await state(h.page);
  check('2 a pill pressed in this visit narrows the list: GMO lit, the two GMO customers, Wateja 2', s.lit.join() === 'GMO' && s.rows.join() === 'R1,R2' && s.wateja === '2', JSON.stringify([s.lit, s.rows, s.wateja]));

  await h.page.fill('#listQ', 'A');
  await h.page.waitForTimeout(500);
  await h.page.fill('#listQ', '');
  await h.page.waitForTimeout(500);
  s = await state(h.page);
  check('2 a search typed and cleared redraws the screen in place and the visit\'s own choice stays: GMO still lit, still the two GMO customers', s.lit.join() === 'GMO' && s.rows.join() === 'R1,R2', JSON.stringify([s.lit, s.rows]));

  const before = ASKS.length;
  await enterLeo(h.page);
  await enterExpdf(h.page);
  s = await state(h.page);
  check('3 leaving for Leo and coming back puts Wote back at once: Wote lit, all six customers, Wateja 6', s.lit.join() === 'Wote' && s.rows.join() === six && s.wateja === '6', JSON.stringify([s.lit, s.rows, s.wateja]));
  check('3 coming back asks the server for no new Exp.Def list (the one on the handset is used)', ASKS.length === before, 'asked ' + ASKS.slice(before).join());
  check('3 and the old key is not written: nothing is remembered on the handset for good', s.key === null, String(s.key));
  check('1-3 no page error', h.errs.length === 0, h.errs.join(' | '));
  await h.ctx.close();
});

await section('4 the owner\'s own reason: a pill, the Muhtasari folded away, another tab, and back', async () => {
  const h = await open('folded', BOOT_LEADER);
  await enterExpdf(h.page);
  await h.page.click('#expdfStrip [data-xr="MANAGER"]');
  await rowsAre(h.page, 2);
  let s = await state(h.page);
  check('4 Manager pressed: the two manager customers', s.lit.join() === 'Manager' && s.rows.join() === 'R3,R4', JSON.stringify([s.lit, s.rows]));
  await h.page.click('#expdfStrip [data-xtog]');
  await h.page.waitForTimeout(250);
  s = await state(h.page);
  check('4 the Muhtasari is folded away: no pill and no switch is on the screen at all', s.shut === true && s.pills.length === 0 && s.scopes.length === 0, JSON.stringify([s.shut, s.pills, s.scopes]));
  await h.shot('folded-before-leaving');
  await enterLeo(h.page);
  await enterExpdf(h.page);
  s = await state(h.page);
  check('4 coming back: all six customers are listed, not the two a pill nobody can see had narrowed the list to', s.rows.join() === six, JSON.stringify(s.rows));
  check('4 and what the person folded is theirs: the Muhtasari is still folded', s.shut === true, String(s.shut));
  await h.page.click('#expdfStrip [data-xtog]');
  await h.page.waitForTimeout(250);
  s = await state(h.page);
  check('4 opened again, the Muhtasari shows "Timu yote" and Wote lit', s.scope.join() === 'Timu yote' && s.lit.join() === 'Wote' && s.rows.join() === six, JSON.stringify([s.scope, s.lit, s.rows]));
  check('4 no page error', h.errs.length === 0, h.errs.join(' | '));
  await h.ctx.close();
});

await section('5 a handset that holds the role an older version remembered', async () => {
  const h = await open('old-key', BOOT_LEADER, () => { try { localStorage.setItem('hcXdRole', 'GMO'); } catch (e) { /* no storage: the check will say so */ } });
  await enterExpdf(h.page);
  const s = await state(h.page);
  check('5 opened afresh with hcXdRole = GMO left by an older version: Wote lit and all six customers', s.lit.join() === 'Wote' && s.rows.join() === six, JSON.stringify([s.lit, s.rows]));
  check('5 and the old key is gone from the handset', s.key === null, String(s.key));
  check('5 no page error', h.errs.length === 0, h.errs.join(' | '));
  await h.ctx.close();
});

await section('6 a bike officer is not changed', async () => {
  const h = await open('bike', BOOT_BIKE);
  await h.page.waitForFunction(() => document.querySelectorAll('#listRows .crow').length > 0, null, { timeout: 8000 }).catch(() => {});
  await h.page.waitForTimeout(250);
  let s = await state(h.page);
  check('6 a bike officer has no role pills and no switch', s.pills.length === 0 && s.scopes.length === 0, JSON.stringify([s.pills, s.scopes]));
  check('6 and sees the two bike customers', s.rows.join() === 'R5,R6', JSON.stringify(s.rows));
  check('6 and asks for the list the same way as before ("auto")', ASKS.length >= 1 && ASKS.every(a => a === 'auto'), ASKS.join());
  const before = ASKS.length;
  await h.page.click('#tabs button[data-v="def"]');
  await h.page.waitForTimeout(350);
  await h.page.click('#tabExpdf');
  await h.page.waitForTimeout(450);
  s = await state(h.page);
  check('6 after another tab and back it is the same: no pills, the two bike customers', s.pills.length === 0 && s.rows.join() === 'R5,R6', JSON.stringify([s.pills, s.rows]));
  check('6 and nothing more is asked', ASKS.length === before, ASKS.join());
  check('6 no page error', h.errs.length === 0, h.errs.join(' | '));
  await h.ctx.close();
});

await section('7 "Zangu" lasts the visit; the next entry goes back to the whole team behind the list in hand', async () => {
  const h = await open('zangu', BOOT_LEADER);
  await enterExpdf(h.page);
  await h.page.click('#expdfStrip [data-xs="mine"]');
  await rowsAre(h.page, 2);
  let s = await state(h.page);
  check('7 "Zangu": one request for "mine", the two own customers, "Zangu" lit, Wote lit', ASKS.join() === 'team,mine' && s.rows.join() === 'R3,R4' && s.scope.join() === 'Zangu' && s.lit.join() === 'Wote', JSON.stringify([ASKS, s.rows, s.scope, s.lit]));
  await h.page.fill('#listQ', 'H');
  await h.page.waitForTimeout(500);
  await h.page.fill('#listQ', '');
  await h.page.waitForTimeout(500);
  s = await state(h.page);
  check('7 a search typed and cleared keeps the visit\'s choice: still "Zangu" and the two', s.scope.join() === 'Zangu' && s.rows.join() === 'R3,R4' && ASKS.length === 2, JSON.stringify([s.scope, s.rows, ASKS]));

  await enterLeo(h.page);
  const release = holdExpdf();
  await h.page.click('#tabExpdf');
  await rowsAre(h.page, 2);
  await h.page.waitForTimeout(250);
  s = await state(h.page);
  check('7 coming back shows the list in hand at once (the two, "Zangu" lit) while the whole team\'s is on its way', s.rows.join() === 'R3,R4' && s.scope.join() === 'Zangu', JSON.stringify([s.rows, s.scope]));
  check('7 exactly one request, for "team"', ASKS.join() === 'team,mine,team', ASKS.join());
  await h.shot('held-while-asking');
  release();
  await rowsAre(h.page, 6);
  await h.page.waitForTimeout(150);
  s = await state(h.page);
  check('7 the answer: all six, "Timu yote" lit, Wote lit', s.rows.join() === six && s.scope.join() === 'Timu yote' && s.lit.join() === 'Wote', JSON.stringify([s.rows, s.scope, s.lit]));
  check('7 and the handset keeps the whole team\'s list', s.saved === 'team:6', String(s.saved));
  await h.shot('back-on-everybody');
  await enterLeo(h.page);
  await enterExpdf(h.page);
  check('7 nothing more is asked on the next entry', ASKS.join() === 'team,mine,team', ASKS.join());
  check('7 no page error', h.errs.length === 0, h.errs.join(' | '));
  await h.ctx.close();
});

await section('8 the request for the whole team fails (no signal)', async () => {
  const h = await open('offline', BOOT_LEADER);
  await enterExpdf(h.page);
  await h.page.click('#expdfStrip [data-xs="mine"]');
  await rowsAre(h.page, 2);
  await enterLeo(h.page);
  FAIL = 1;
  await h.page.click('#tabExpdf');
  await h.page.waitForTimeout(700);
  let s = await state(h.page);
  check('8 the list in hand stays: the two, "Zangu" lit, and no error over it', s.rows.join() === 'R3,R4' && s.scope.join() === 'Zangu' && !s.error, JSON.stringify([s.rows, s.scope, s.error]));
  check('8 one request was made for "team"', ASKS.join() === 'team,mine,team', ASKS.join());
  await enterLeo(h.page);
  await enterExpdf(h.page);
  s = await state(h.page);
  check('8 the next entry asks again, and now the whole team is listed with "Timu yote" lit', ASKS.join() === 'team,mine,team,team' && s.rows.join() === six && s.scope.join() === 'Timu yote', JSON.stringify([ASKS, s.rows, s.scope]));
  check('8 no page error', h.errs.length === 0, h.errs.join(' | '));
  await h.ctx.close();
});

await section('9 a saved list from a version that opened a leader on their own', async () => {
  const saved = { cache: { expdf: OWN }, cacheAt: { expdf: 0 }, expdf: null, dataVersion: 'v1', asOf: { expdf: { date: '2026-07-24', stale: false, dnOk: true, xOk: true } }, narrowed: {}, singles: {} };
  BOOT = BOOT_LEADER;
  saved.expdf = expdfAnswer('auto').expdf;                   // what that version asked for: a leader's own, with the switch
  const release = holdExpdf();
  const h = await open('old-saved', BOOT_LEADER, v => { try { v.cacheAt.expdf = Date.now(); localStorage.setItem('hcListCache_v1', JSON.stringify(v)); } catch (e) { /* the check will say so */ } }, saved);
  await h.page.click('#tabExpdf');
  await rowsAre(h.page, 2);
  await h.page.waitForTimeout(250);
  let s = await state(h.page);
  check('9 the saved own list is shown at once ("Zangu" lit)', s.rows.join() === 'R3,R4' && s.scope.join() === 'Zangu', JSON.stringify([s.rows, s.scope]));
  check('9 and the whole team\'s is asked for, once', ASKS.join() === 'team', ASKS.join());
  release();
  await rowsAre(h.page, 6);
  await h.page.waitForTimeout(150);
  s = await state(h.page);
  check('9 it replaces the saved one: all six, "Timu yote" lit, saved on the handset', s.rows.join() === six && s.scope.join() === 'Timu yote' && s.saved === 'team:6', JSON.stringify([s.rows, s.scope, s.saved]));
  check('9 no page error', h.errs.length === 0, h.errs.join(' | '));
  await h.ctx.close();
});

await section('10 an officer with no switch', async () => {
  const h = await open('officer', BOOT_OFFICER);
  await enterExpdf(h.page);
  let s = await state(h.page);
  check('10 everybody\'s six, no switch drawn, Wote lit, asked once', s.rows.join() === six && s.scopes.length === 0 && s.lit.join() === 'Wote' && ASKS.join() === 'team', JSON.stringify([s.rows, s.scopes, s.lit, ASKS]));
  await enterLeo(h.page);
  await enterExpdf(h.page);
  check('10 coming back asks nothing', ASKS.join() === 'team', ASKS.join());
  check('10 no page error', h.errs.length === 0, h.errs.join(' | '));
  await h.ctx.close();
});

await section('11 a press that fails keeps the list in hand, and says so', async () => {
  const h = await open('press-offline', BOOT_LEADER);
  await enterExpdf(h.page);
  FAIL = 1;
  await h.page.click('#expdfStrip [data-xs="mine"]');
  await h.page.waitForTimeout(700);
  let s = await state(h.page);
  check('11 "Zangu" with no signal: the six stay listed, "Timu yote" is still lit, no error', s.rows.join() === six && s.scope.join() === 'Timu yote' && !s.error, JSON.stringify([s.rows, s.scope, s.error]));
  check('11 and the officer is told the list has not changed', s.toast.indexOf('orodha haijabadilika') >= 0 && s.toast.indexOf('bad') >= 0, JSON.stringify(s.toast));
  await h.shot('press-failed');
  await h.page.click('#expdfStrip [data-xs="mine"]');
  await rowsAre(h.page, 2);
  s = await state(h.page);
  check('11 pressed again with signal: the two own customers, "Zangu" lit', s.rows.join() === 'R3,R4' && s.scope.join() === 'Zangu', JSON.stringify([s.rows, s.scope]));
  FAIL = 1;
  await h.page.click('#expdfStrip [data-xs="team"]');
  await h.page.waitForTimeout(700);
  s = await state(h.page);
  check('11 the other way, "Timu yote" with no signal: the two stay listed, "Zangu" is still lit, no error', s.rows.join() === 'R3,R4' && s.scope.join() === 'Zangu' && !s.error, JSON.stringify([s.rows, s.scope, s.error]));
  check('11 and the toast again', s.toast.indexOf('orodha haijabadilika') >= 0, JSON.stringify(s.toast));
  await h.page.click('#expdfStrip [data-xs="team"]');
  await rowsAre(h.page, 6);
  s = await state(h.page);
  check('11 and with signal again: all six, "Timu yote" lit', s.rows.join() === six && s.scope.join() === 'Timu yote', JSON.stringify([s.rows, s.scope]));
  check('11 no page error', h.errs.length === 0, h.errs.join(' | '));
  await h.ctx.close();
});

await section('12-13 the folded label, and a pill that leaves nobody', async () => {
  const h = await open('folded-label', BOOT_LEADER);
  await enterExpdf(h.page);
  const fold = async () => { await h.page.click('#expdfStrip [data-xtog]'); await h.page.waitForTimeout(250); };
  await fold();
  let s = await state(h.page);
  check('12 folded on everybody: the label says neither "Zangu" nor a role', s.shut === true && s.fold.indexOf('Muhtasari') >= 0 && s.fold.indexOf('Zangu') < 0 && !/GMO|Manager|Bike/.test(s.fold), JSON.stringify(s.fold));
  await fold();
  await h.page.click('#expdfStrip [data-xs="mine"]');
  await rowsAre(h.page, 2);
  await fold();
  s = await state(h.page);
  check('12 folded on their own: the label says "Zangu" and the two', s.fold.indexOf('Zangu') >= 0 && s.fold.indexOf('2') >= 0, JSON.stringify(s.fold));
  await h.shot('folded-zangu');
  await fold();
  await h.page.click('#expdfStrip [data-xr="MANAGER"]');
  await h.page.waitForTimeout(250);
  await fold();
  s = await state(h.page);
  check('12 folded on their own with a role pill: the label says both', s.fold.indexOf('Zangu') >= 0 && s.fold.indexOf('Manager') >= 0, JSON.stringify(s.fold));
  await fold();
  await h.page.click('#expdfStrip [data-xr="GMO"]');
  await h.page.waitForTimeout(350);
  s = await state(h.page);
  check('13 a pill that leaves nobody: no cards, and the words name the pill and the number "Wote" would show', s.rows.length === 0 && s.body.indexOf('Hakuna mteja wa GMO leo') >= 0 && s.body.indexOf('(2)') >= 0, JSON.stringify([s.rows, s.body.slice(0, 160)]));
  check('13 and it does not give the reason for the whole list', s.body.indexOf('mzunguko') < 0 && s.body.indexOf('haijapakiwa') < 0, JSON.stringify(s.body.slice(0, 160)));
  await h.shot('pill-emptied');
  await h.page.click('#expdfStrip [data-xr=""]');
  await rowsAre(h.page, 2);
  s = await state(h.page);
  check('13 "Wote" shows the two again', s.rows.join() === 'R3,R4', JSON.stringify(s.rows));
  check('12-13 no page error', h.errs.length === 0, h.errs.join(' | '));
  await h.ctx.close();
});

await section('14 the offline copy takes the whole team list', async () => {
  const h = await open('crisis', Object.assign({}, BOOT_LEADER, { offlinePack: true }));
  await enterExpdf(h.page);
  await h.page.click('#expdfStrip [data-xs="mine"]');
  await rowsAre(h.page, 2);
  await h.page.click('#crisisBtn');
  await rowsAre(h.page, 6);
  await h.page.waitForTimeout(300);
  let s = await state(h.page);
  check('14 after "Zangu", saving the offline copy asks for the whole team\'s list', ASKS[ASKS.length - 1] === 'team', ASKS.join());
  check('14 and the screen shows it: all six, "Timu yote" lit', s.rows.join() === six && s.scope.join() === 'Timu yote', JSON.stringify([s.rows, s.scope]));
  check('14 and the copy on the handset is the whole team\'s', s.saved === 'team:6', String(s.saved));
  check('14 and the switch is told as saved', s.toast.indexOf('itafanya kazi bila mtandao') >= 0, JSON.stringify(s.toast));
  await h.shot('offline-copy');
  check('14 no page error', h.errs.length === 0, h.errs.join(' | '));
  await h.ctx.close();

  const b = await open('crisis-bike', Object.assign({}, BOOT_BIKE, { offlinePack: true }));
  await b.page.waitForFunction(() => document.querySelectorAll('#listRows .crow').length > 0, null, { timeout: 8000 }).catch(() => {});
  await b.page.click('#crisisBtn');
  await b.page.waitForTimeout(700);
  s = await state(b.page);
  check('14 a bike officer\'s offline copy takes their own list as before ("auto")', ASKS.every(a => a === 'auto') && ASKS.length >= 2 && s.rows.join() === 'R5,R6', JSON.stringify([ASKS, s.rows]));
  check('14 a bike officer: no page error', b.errs.length === 0, b.errs.join(' | '));
  await b.ctx.close();
});

await section('15 reloading after "Zangu"', async () => {
  const h = await open('reload', BOOT_LEADER);
  await enterExpdf(h.page);
  await h.page.click('#expdfStrip [data-xs="mine"]');
  await rowsAre(h.page, 2);
  await h.page.reload();
  await h.page.waitForFunction(() => { const t = document.getElementById('tabExpdf'); return t && !t.classList.contains('hide'); }, null, { timeout: 8000 }).catch(() => {});
  await h.page.waitForTimeout(300);
  await enterExpdf(h.page);
  const s = await state(h.page);
  check('15 after a reload the tab is on everybody: all six, "Timu yote" and Wote lit', s.rows.join() === six && s.scope.join() === 'Timu yote' && s.lit.join() === 'Wote', JSON.stringify([s.rows, s.scope, s.lit]));
  const keys = await h.page.evaluate(() => Object.keys(localStorage).filter(k => /xd|expdf|scope|zangu/i.test(k) && k !== 'hcXdOpen'));
  check('15 and the handset keeps no key for the choice', keys.length === 0, JSON.stringify(keys));
  check('15 no page error', h.errs.length === 0, h.errs.join(' | '));
  await h.ctx.close();
});

await section('16 the summary stays on its own tab', async () => {
  const h = await open('strip', BOOT_LEADER);
  await enterExpdf(h.page);
  const strip = () => h.page.evaluate(() => { const s = document.getElementById('expdfStrip'); return !s.classList.contains('hide') && s.offsetHeight > 0; });
  check('16 the summary shows on Exp.Def', (await strip()) === true);
  await h.page.click('#tabReports');
  await h.page.waitForTimeout(500);
  check('16 it is not on Ripoti (where a press of its switch blanked the report)', (await strip()) === false);
  await enterExpdf(h.page);
  check('16 and it is back on Exp.Def', (await strip()) === true);
  check('16 no page error', h.errs.length === 0, h.errs.join(' | '));
  await h.ctx.close();
});

await section('17 a report that comes in late', async () => {
  const h = await open('late-report', BOOT_LEADER);
  const release = holdReport();
  await h.page.click('#tabReports');
  await h.page.waitForTimeout(300);
  await enterExpdf(h.page);
  release();
  await h.page.waitForTimeout(700);
  const s = await state(h.page);
  check('17 the report that arrives after the person moved on is not drawn over the list', s.report === false && s.rows.join() === six, JSON.stringify([s.report, s.rows, s.body.slice(0, 80)]));
  await h.page.click('#tabReports');
  await h.page.waitForTimeout(500);
  const back = await state(h.page);
  check('17 and going back to Ripoti shows it', back.report === true && back.rows.length === 0, JSON.stringify([back.report, back.rows, back.body.slice(0, 80)]));
  check('17 no page error', h.errs.length === 0, h.errs.join(' | '));
  await h.ctx.close();
});

await browser.close(); srv.close();
for (const s of ok) console.log('ok   ' + s);
for (const s of fail) console.log('FAIL ' + s);
console.log(fail.length ? '\n' + fail.length + ' FAILED' : '\nall ' + ok.length + ' passed');
process.exit(fail.length ? 1 : 0);
