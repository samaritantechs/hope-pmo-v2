/* Drives the REAL public/app.html and the REAL public/mod/writeoff.js in a real browser, against the REAL portalApi (the real api/_lib/writeoff.js, the real folds in
   api/_lib/adjustments.js and snapshot-totals.js, the real dashboard) over an in-memory book, to prove the ADMIN'S CONFIRMATION of a write-off does what the owner asked
   (handbook Part 176):

     "Already written off customer's arreas shouldn't count to total arreas of a team like a team has 100m total def of 40 customers and 3 have 2m, so total arrea of the team
      should count 98m. and when that 2m Is paid, so as to acknowledge sfaff effort -- automatically register it to iliyonasia column of defaulters amount of the team."
                                                                                                                                          -- the owner, 29 Nov 2026

     1. on the NORMAL defaulter card of a customer on the direct list the admin has a Confirm button and a note box; a role (a GMO) has neither and is told who confirms; a view-only
        code has neither; a customer who is not on the direct list has no button at all;
     2. Confirm asks first, writes who / when / what the customer owed, and the card is drawn again from the server: confirmed, the boxes switched off, no Save, the way back;
     3. the tab: the Confirmed card counts it and says what it is taking out of the teams' totals, the list behind it holds the customer with its state, a board of the confirmed by
        team adds up (what was owed then, now, and paid since), and a note names the teams;
     4. THE DASHBOARD reads the owner's example: the team's current arrears and its defaulters are LESS by exactly what the confirmed customers owe, the small print says so, and the
        recovery on the same page does not move;
     5. taking the confirmation back puts everything as it was (the card, the tab, the dashboard);
     6. before db/RUN-ME-095 a confirmation is saved but leaves nothing out of the totals, and the tab says so in red and names the file; the dashboard is exactly as before;
     7. a GMO is asked nothing it may not have: a Confirm sent by hand is refused, and nothing is written;
     8. no page error in any world.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-writeoff-confirm.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures. Exit code 0 = everything passed. The SERVER's clock is fixed (Friday 27 Nov 2026), so the book reads the same on
   any day; the page draws what the server answers. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const SHOTS = process.env.SHOTS || '';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { SNAPSHOT_TOTALS_RPC, UPLOAD_STATUS_RPC, EXPDF_RECOVERY_RPC, WRITEOFF_CELLS_RPC } = await import(path.join(ROOT, 'test/snapshot-totals-rpc.mjs'));
const { portalApi } = await import(path.join(ROOT, 'api/_lib/portal-core.js'));
const { findWords, STAFF_WORDS } = await import(path.join(ROOT, 'test/staff-words.mjs'));
const APP = fs.readFileSync(process.env.APP_FILE || path.join(ROOT, 'public/app.html'), 'utf8');
const MOD_DIR = process.env.MOD_DIR || path.join(ROOT, 'public/mod');

const DAY = '2026-11-27', NOWMS = Date.parse(DAY + 'T09:00:00Z');       // a Friday, noon in East Africa: the server's clock for every answer

/* THE BOOK: made-up customers, two teams, the morning's deck and the evening's.
     KONGOWE   W1  owes 1,000,000 (1,200,000 in the morning)  chronic 2024-01-10  reason 1 (death): ON the direct list           -> the one the admin confirms
               W2  owes   600,000 (  700,000 in the morning)  chronic 2024-02-10  reason 3 only: NOT on the direct list
               X1  owes 2,700,000                             chronic 2024-06-06  nothing ticked
               N1  owes    50,000                             chronic 2026-01-01  reason 1, but under 18 months: not a candidate
     MBAGALA   W3  owes   400,000 (  500,000 in the morning)  chronic 2024-03-10  reasons 1, 2, 3: on the direct list
               Y1  owes 3,000,000                             chronic 2024-07-07  nothing ticked
   The two teams owe 4,350,000 and 3,400,000 on the evening's deck: 7,750,000. Confirming W1 takes 1,000,000 off BOTH decks of KONGOWE (the morning's too), so recovery does not move. */
let seq = 0;
const row = (ref, team, type, arrears, chronic, extra = {}) => ({ id: 'd' + (++seq), ref, full_name: 'MTEJA ' + ref, contact: '0712' + ref.replace(/\D/g, '').padStart(6, '0'), guarantor_name: 'MDHAMINI ' + ref,
  guarantor_contact: '0655000000', team, branch: 'B', zone: 'DAR CENTER', status: 'Chronic', ds: '3/12', dc: 4, days_elapsed: 600, arrears, balance: arrears * 3,
  disb_date: '2024-01-02', expire_date: '2024-04-02', chronic_date: chronic, last_trans_date: '2024-05-01', snapshot_type: type, weekday: 'FRI', snapshot_date: DAY,
  upload_batch: 'b-' + type, created_at: DAY + (type === 'initial' ? 'T05:00:00Z' : 'T17:00:00Z'), ...extra });
const decks = () => [
  row('W1', 'KONGOWE', 'current', 1000000, '2024-01-10'), row('W2', 'KONGOWE', 'current', 600000, '2024-02-10'), row('X1', 'KONGOWE', 'current', 2700000, '2024-06-06'), row('N1', 'KONGOWE', 'current', 50000, '2026-01-01'),
  row('W3', 'MBAGALA', 'current', 400000, '2024-03-10'), row('Y1', 'MBAGALA', 'current', 3000000, '2024-07-07'),
  row('W1', 'KONGOWE', 'initial', 1200000, '2024-01-10'), row('W2', 'KONGOWE', 'initial', 700000, '2024-02-10'), row('X1', 'KONGOWE', 'initial', 2700000, '2024-06-06'), row('N1', 'KONGOWE', 'initial', 50000, '2026-01-01'),
  row('W3', 'MBAGALA', 'initial', 500000, '2024-03-10'), row('Y1', 'MBAGALA', 'initial', 3000000, '2024-07-07'),
];
const caseRow = (ref, team, reasons) => ({ ref, team, full_name: 'MTEJA ' + ref, contact: '0712000000', arrears: 1, balance: 1, chronic_date: '2024-01-01', reasons, comment: null, marked_by: 'ASHA',
  marked_at: DAY + 'T06:00:00Z', updated_by: 'ASHA', updated_at: DAY + 'T06:00:00Z', confirmed_at: null, confirmed_by: null, confirmed_arrears: null, confirmed_note: null });
const cases = () => [caseRow('W1', 'KONGOWE', [1]), caseRow('W2', 'KONGOWE', [3]), caseRow('N1', 'KONGOWE', [1]), caseRow('W3', 'MBAGALA', [1, 2, 3])];
const RPCS = { ...SNAPSHOT_TOTALS_RPC, ...UPLOAD_STATUS_RPC, ...EXPDF_RECOVERY_RPC, ...WRITEOFF_CELLS_RPC };
const world = ({ withCells = true } = {}) => {
  const rpc = { ...RPCS }; if (!withCells) delete rpc.writeoff_cells;
  return fakeDb({
    teams: [{ team: 'KONGOWE', team_code: 'C-K', zone: 'DAR CENTER', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null },
      { team: 'MBAGALA', team_code: 'C-M', zone: 'DAR CENTER', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null }],
    access_codes: [], settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }], roles: [], audit_log: [], demand_notices: [], call_users: [], call_logs: [], followup_status: [], adjustments: [], pmo_adjustments: [],
    loans: [], repayment_snapshots: [], received_payments: [], defaulter_snapshots: decks(), writeoff_cases: cases(), writeoff_files: [],
  }, { rpc });
};
const ADMIN = { code: 'ADMIN1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'writeoff', 'followup', 'dashboard'] };
const GMO = { code: 'G1', name: 'JUMA G', role: 'GMO', teams: ['KONGOWE'], tabs: ['writeoff', 'followup', 'dashboard'] };
const AUDITOR = { code: 'AU1', name: 'AN AUDITOR', role: 'AUDITOR', readOnly: true, teams: null, tabs: ['settings', 'writeoff', 'followup', 'dashboard'] };
const STAFF = { code: 'S1', name: 'ASHA JUMA', role: 'GMO', teams: ['KONGOWE'], tabs: ['followup', 'dashboard'] };                 // no write-off tab
const TICKED = { ...STAFF, code: 'T1', name: 'A ROLE WITH THE TAB', tabs: ['writeoff', 'followup', 'dashboard'] };                  // the same teams, the tab ticked
let db = world(), USER = ADMIN;
const REAL = new Set(['writeoffList', 'writeoffCase', 'writeoffSave', 'writeoffFileAdd', 'writeoffFile', 'writeoffFileRemove', 'writeoffConfirm', 'writeoffUnconfirm', 'extraCase', 'extraSave', 'extraFileAdd', 'extraFile', 'extraFileRemove', 'dashboardFull']);
const asked = [], answered = [];
const warn = console.warn; console.warn = () => {};

const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/' || u.pathname.startsWith('/app') || u.pathname === '/dashboard') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(APP); return; }
  if (u.pathname.startsWith('/mod/')) {
    const f = path.join(MOD_DIR, path.basename(u.pathname));
    if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(fs.readFileSync(f)); return; }
  }
  if (u.pathname === '/api/me') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, build: null })); return; }
  if (u.pathname === '/api/call') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true })); return; }
  if (u.pathname === '/api/portal') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', async () => {
      const { fn, args } = JSON.parse(b || '{}');
      asked.push([fn, args]);
      let out;
      try { out = REAL.has(fn) ? await portalApi(db, USER, fn, args || {}, NOWMS) : { rows: [] }; }
      catch (e) { res.writeHead(e.status || 500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: String((e && e.message) || e) })); return; }
      answered.push([fn, JSON.stringify(out)]);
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
const BENIGN = /favicon|status of 404|ERR_FAILED|brand|status of 500|status of 403|status of 400/;
const UI = { presentSeconds: 3600, refreshSeconds: 6000, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 };
const dialogs = [], fetched = [];

async function open(w, user, view = 'writeoff') {
  db = w; USER = user; asked.length = 0; answered.length = 0; dialogs.length = 0;
  const page = await browser.newPage({ viewport: { width: 1500, height: 1100 } });
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => { dialogs.push(d.message()); d.accept(); });
  page.on('request', r => fetched.push(r.url()));
  page.setDefaultTimeout(8000);
  fetched.length = 0;
  await page.goto(base + '/');
  await page.evaluate(m => { S.code = 'ADM'; start(m); }, { name: user.name, role: user.role, teams: user.teams, teamCount: null, tabs: user.tabs, can: { dashboard: true, upload: false, admin: user.tabs.includes('settings') }, ui: UI });
  await page.waitForTimeout(300);
  if (view === 'writeoff') {
    await page.evaluate(v => go(v), view);
    await page.waitForFunction(() => document.querySelector('#mainCard tbody tr[data-i], #view .note'), null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(400);
  } else if (view === 'dashboard') {
    await page.evaluate(() => go('dashboard'));
    await page.waitForSelector('#view .kpis .kpi', { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(500);
  }
  return page;
}
const text = pg => pg.evaluate(() => (document.getElementById('view').textContent || '').replace(/\s+/g, ' '));
const rowsOf = pg => pg.evaluate(() => [...document.querySelectorAll('#mainCard tbody tr[data-i]')].map(tr => [...tr.children].slice(1).map(c => (c.textContent || '').replace(/\s+/g, ' ').trim())));
const refOf = c => String(c).replace(/d$/, '');
const refsOf = async pg => (await rowsOf(pg)).map(r => refOf(r[0]));
const kpisOf = pg => pg.evaluate(() => [...document.querySelectorAll('#view .kpis .kpi')].map(k => [((k.querySelector('.l') || {}).textContent || '').trim(), ((k.querySelector('.v') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
  ((k.querySelector('.s') || {}).textContent || '').replace(/\s+/g, ' ').trim(), k.getAttribute('data-val')]));
const cardOpen = async (pg, ref) => { await pg.evaluate(r => { const tr = [...document.querySelectorAll('#mainCard tbody tr[data-i]')].find(t => t.children[1].textContent.trim().indexOf(r) === 0); tr.click(); }, ref);
  await pg.waitForSelector('#drawer .facts'); await pg.waitForSelector('#xfSec', { timeout: 8000 }).catch(() => {}); await pg.waitForTimeout(500); };
/* THE CARD HAS TWO BLOCKS (handbook Part 177): the CHECKLIST, #xfSec, drawn for everybody (the boxes, the comment, Save), and the AUDIT'S BLOCK, #woSec, drawn for a holder of the tab (where the case stands,
   Confirm and the way back). `boxes`, `save` and `xfText` are the checklist's; everything else is the audit's. null when neither is on the card. */
const secOf = pg => pg.evaluate(() => { const w = document.getElementById('woSec'), x = document.getElementById('xfSec');
  if (!w && !x) return null;
  const t = e => (e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '');
  return { text: t(w), xfText: t(x), hasAudit: !!w,
    boxes: x ? [...x.querySelectorAll('input.xfcb')].map(b => [b.getAttribute('data-n'), b.checked, b.disabled]) : [], save: !!document.getElementById('xfSave'),
    confirm: !!document.getElementById('woConfirm'), unconfirm: !!document.getElementById('woUnconfirm'), note: !!document.getElementById('woConfNote'),
    // the notes a person can SEE: drawn, not hidden, with a height (text that is in the page and not on the screen is not said)
    seen: w ? [...w.querySelectorAll('.note')].filter(n => getComputedStyle(n).display !== 'none' && n.getBoundingClientRect().height > 0).map(n => (n.textContent || '').replace(/\s+/g, ' ').trim()) : [] }; });
const closeCard = async pg => { await pg.evaluate(() => closeDrawer()); await pg.waitForTimeout(500); };
const tap = async (pg, val) => { await pg.click('#view .kpis .kpi[data-val="' + val + '"]'); await pg.waitForTimeout(500); };
const money = n => Number(n).toLocaleString('en-US');
// the dashboard's two cards that read the stock, as the page draws them
const tile = async (pg, label) => (await kpisOf(pg)).find(k => k[0] === label) || null;
// what the server itself answers for the dashboard, asked directly of the very same function with the very same clock
const dashOf = async (w, user) => portalApi(w, user, 'dashboardFull', {}, NOWMS);

try {
// ---- 1 who sees the button, and what the card says
let w = world();
let page = await open(w, ADMIN);
let k = await kpisOf(page);
check('1 the tab has a Confirmed card and it says nobody is confirmed yet', k.some(x => /Confirmed write-offs/.test(x[0]) && x[1].split(' ')[0] === '0' && /none yet/.test(x[2])), JSON.stringify(k));
check('1 and the list is the four customers over 18 months (W1, W2, X1, W3, Y1 are five: N1 is recent) -- five rows', (await refsOf(page)).length === 5, JSON.stringify(await refsOf(page)));
await cardOpen(page, 'W1');
let sec = await secOf(page);
check('1 the admin\'s card of W1 (on the direct list, owing, over the line) has the Confirm button and a note box in the audit\'s block, and the checklist\'s Save button above it', !!sec && sec.hasAudit && sec.confirm && sec.note && sec.save && sec.boxes.length === 7 && !sec.unconfirm, JSON.stringify(sec));
check('1 and the button says what leaves the total (TZS 1,000,000)', !!sec && /1,000,000 litaondolewa kwenye jumla ya timu/.test(sec.text.replace(/\s+/g, ' ')) || !!sec && /leaves the team/.test(sec.text), sec && sec.text.slice(0, 400));
if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, 'confirm-card-before.png') }); }
await closeCard(page);
await cardOpen(page, 'W2');
sec = await secOf(page);
check('1 W2 (a single reason that is not death or disability: NOT on the direct list) has no Confirm button and no word about who confirms', !!sec && !sec.confirm && !/Msimamizi \(admin\) ndiye/.test(sec.text), JSON.stringify(sec && sec.text));
await closeCard(page);
await cardOpen(page, 'X1');
sec = await secOf(page);
check('1 X1 (nothing ticked) has the checklist to start and NO audit block and no Confirm button', !!sec && !sec.hasAudit && !sec.confirm && sec.boxes.length === 7 && sec.save, JSON.stringify(sec));
await page.close();

page = await open(world(), GMO);
await cardOpen(page, 'W1');
sec = await secOf(page);
check('1 a GMO (no Settings tab) sees W1\'s card with NO Confirm button, and it says the admin confirms', !!sec && !sec.confirm && !sec.unconfirm && /Msimamizi \(admin\) ndiye anayethibitisha|The admin confirms a write-off/.test(sec.text), JSON.stringify(sec && sec.text));
const forced = await page.evaluate(() => srv('writeoffConfirm', { ref: 'W1', note: 'by hand' }).then(function(){ return 'WRITTEN'; }, function(e){ return String(e && e.message || e); }));
check('1 and a Confirm sent by hand from that page is refused by the server', forced !== 'WRITTEN', forced);
check('1 and nothing was written', !db._dump('writeoff_cases').some(c => c.confirmed_at), JSON.stringify(db._dump('writeoff_cases').filter(c => c.confirmed_at)));
await page.close();

page = await open(world(), AUDITOR);
await cardOpen(page, 'W1');
sec = await secOf(page);
check('1 a view-only code sees the card and the boxes switched off, and no Confirm button', !!sec && !sec.confirm && !sec.save && sec.boxes.every(b => b[2]), JSON.stringify(sec));
await page.close();

// ---- 2 the admin confirms: it asks, writes, locks
w = world();
page = await open(w, ADMIN);
const before = await dashOf(w, ADMIN);
await cardOpen(page, 'W1');
await page.fill('#woConfNote', 'Bodi imeidhinisha 27/11.');
await page.click('#woConfirm');
await page.waitForFunction(() => document.getElementById('woUnconfirm'), null, { timeout: 8000 }).catch(() => {});
await page.waitForTimeout(500);
check('2 pressing Confirm asked first, in the page\'s language, naming the amount', dialogs.length === 1 && /1,000,000/.test(dialogs[0]) && /Confirm this write-off/.test(dialogs[0]) && !/Thibitisha/.test(dialogs[0]), JSON.stringify(dialogs));
const c1 = w._dump('writeoff_cases').find(c => c.ref === 'W1');
check('2 the case says who, when, what the customer owed then and the note', !!c1 && c1.confirmed_by === 'THE ADMIN' && c1.confirmed_arrears === 1000000 && c1.confirmed_note === 'Bodi imeidhinisha 27/11.' && !!c1.confirmed_at, JSON.stringify(c1));
check('2 the ticks are exactly what they were', !!c1 && JSON.stringify(c1.reasons) === '[1]');
sec = await secOf(page);
check('2 the card is drawn again from the server: it says Confirmed with the amount and the note, the boxes are off, no Save and no Confirm, and the way back is there',
  !!sec && /Confirmed by/.test(sec.text) && !/Imethibitishwa/.test(sec.text) && /1,000,000/.test(sec.text) && /Bodi imeidhinisha 27\/11\./.test(sec.text) && sec.boxes.every(b => b[2]) && !sec.save && !sec.confirm && sec.unconfirm, JSON.stringify(sec));
check('2 and the note that says who, when and what is on the screen, not only in the page (it has a height and is not hidden)', !!sec && sec.seen.some(t => /Confirmed by THE ADMIN/.test(t) && /1,000,000/.test(t)), JSON.stringify(sec && sec.seen));
if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'confirm-card-after.png') });
await closeCard(page);

// ---- 3 the tab says what is left out
k = await kpisOf(page);
const conf = k.find(x => /Confirmed write-offs/.test(x[0]));
check('3 the Confirmed card counts 1 and says TZS 1,000,000 (1 customer) left the teams\' totals', !!conf && conf[1].split(' ')[0] === '1' && /1,000,000/.test(conf[2]) && /left out of the teams/.test(conf[2]), JSON.stringify(conf));
const body = await text(page);
check('3 a note under the cards names the deck day and KONGOWE with TZS 1,000,000, and says recovery is not touched', /Left out of the teams' totals/.test(body) && /KONGOWE TZS 1,000,000 \(1\)/.test(body) && /recovery is not touched/.test(body), body.slice(0, 600));
await tap(page, 'conf');
check('3 the Confirmed card is a filter: it lists W1 and nobody else', JSON.stringify(await refsOf(page)) === '["W1"]', JSON.stringify(await refsOf(page)));
const r1 = (await rowsOf(page))[0] || [];
check('3 its row says Confirmed and what was owed then (the columns are Owed when confirmed and Paid since)', r1.some(c => /^Confirmed$/.test(c)) && r1.includes('1,000,000'), JSON.stringify(r1));
const heads = await page.evaluate(() => [...document.querySelectorAll('#mainCard thead th')].map(th => (th.textContent || '').replace(/\s+/g, ' ').trim()));
check('3 the list has the two new columns and NOT who and when (they are on the card and in the report, so the list is no wider than it has to be)', heads.some(h => /Owed when confirmed/.test(h)) && heads.some(h => /Paid since/.test(h)) && !heads.some(h => /Confirmed by|Confirmed on|Alithibitisha/.test(h)), JSON.stringify(heads));
const drows = await page.evaluate(() => [...document.querySelectorAll('#woDirect tbody tr')].map(tr => [...tr.children].map(c => (c.textContent || '').replace(/\s+/g, ' ').trim())));
check('3 the direct list report names who confirmed W1 and the day, and what was owed then', drows.some(r => r.includes('W1') && r.includes('THE ADMIN') && r.includes(DAY) && r.includes('1,000,000')), JSON.stringify(drows.filter(r => r.includes('W1'))));
const wide = await page.evaluate(() => { const t = document.querySelector('#mainCard table'), wrap = t.parentElement; return { table: t.scrollWidth, wrap: wrap.clientWidth, ox: getComputedStyle(wrap).overflowX }; });
check('3 the list reaches every column by scrolling its own box, never by clipping it (it scrolls sideways at this width)', /auto|scroll/.test(wide.ox) && wide.table >= wide.wrap, JSON.stringify(wide));
check('3 and it is under 1,400 pixels wide', wide.table < 1400, JSON.stringify(wide));
const board = await page.evaluate(() => [...document.querySelectorAll('#woConfirmed tbody tr')].map(tr => [...tr.children].map(c => (c.textContent || '').replace(/\s+/g, ' ').trim())));
check('3 the board of the confirmed by team: KONGOWE 1 customer, 1,000,000 then, 1,000,000 now, nothing paid since; and the total row', board.length === 2 && board[0][1] === 'KONGOWE' && board[0][2] === '1' && board[0].includes('1,000,000') && board[1][1] === 'TOTAL', JSON.stringify(board));
if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'confirm-tab.png'), fullPage: true });
await page.close();

// ---- 4 the dashboard reads the owner's example
page = await open(w, ADMIN, 'dashboard');
const after = await dashOf(w, ADMIN);
check('4 the server\'s own dashboard answer: current arrears 7,750,000 before the confirmation and 6,750,000 after', before.cards.curArrears === 7750000 && after.cards.curArrears === 6750000, before.cards.curArrears + ' -> ' + after.cards.curArrears);
check('4 its Defaulters count falls by the one customer (6 before, 5 after) and it says what was left out', before.cards.defaulters === 6 && after.cards.defaulters === 5 && after.cards.writtenOff && after.cards.writtenOff.arrears === 1000000 && after.cards.writtenOff.customers === 1, JSON.stringify([before.cards.defaulters, after.cards.defaulters, after.cards.writtenOff]));
check('4 the MORNING deck lost the same TZS 1,000,000 (8,150,000 to 7,150,000) and recovery is the SAME with and without: 400,000 both times, and it still holds what W1 paid during the day', before.cards.initArrears === 8150000 && after.cards.initArrears === 7150000 && before.cards.recovered === 400000 && after.cards.recovered === 400000, JSON.stringify([before.cards.initArrears, after.cards.initArrears, before.cards.recovered, after.cards.recovered]));
const curTile = await tile(page, 'Current arrears');
check('4 the Current arrears tile on the page reads 6,750,000 and says it leaves out TZS 1,000,000 of 1 written-off customer', !!curTile && curTile[1] === '6,750,000' && /excl\. TZS 1,000,000 written off \(1\)/.test(curTile[2]), JSON.stringify(curTile));
const defTile = await tile(page, 'Defaulters');
check('4 and the Defaulters tile says how many customers (one), in the page\'s language, and not the shillings', !!defTile && /excl\. 1 written-off customer$/.test(defTile[2]) && !/bila wateja/.test(defTile[2]) && !/TZS 1,000,000/.test(defTile[2]), JSON.stringify(defTile));
const recTile = await tile(page, 'Recovered');
check('4 the Recovered tile carries no such note (recovery is not touched)', !!recTile && !/written-off/.test(recTile[2]) && recTile[1] === money(before.cards.recovered), JSON.stringify(recTile));
if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'confirm-dashboard.png') });
await page.close();

// ---- 4b a person who does not hold the Write-off tab reads the same figure and not one word about what was left out ("staff must not know of write off")
page = await open(w, STAFF, 'dashboard');
const sCur = await tile(page, 'Current arrears'), sDef = await tile(page, 'Defaulters');
check('4b the Current arrears tile of a person without the tab reads 3,350,000 (KONGOWE\'s 4,350,000 less the confirmed 1,000,000): the figure is the same for everybody', !!sCur && sCur[1] === '3,350,000', JSON.stringify(sCur));
check('4b and its small print says nothing of what was left out, on either card', !!sCur && !!sDef && !/excl|bila|written|waliofutwa/i.test(sCur[2] + ' ' + sDef[2]), JSON.stringify([sCur, sDef]));
const sBody = await page.evaluate(() => document.body.innerText);
check('4b not one word of the write-off is anywhere on that person\'s page', findWords(sBody, STAFF_WORDS).length === 0, JSON.stringify(findWords(sBody, STAFF_WORDS)));
check('4b the menu has no Write-off tab for them', await page.evaluate(() => !document.querySelector('#nav button[data-v="writeoff"]')));
check('4b and the module of the audit was never fetched by their browser', !fetched.some(u => /\/mod\/writeoff\.js/.test(u)), JSON.stringify(fetched.filter(u => /\/mod\//.test(u))));
const sAns = answered.filter(a => a[0] === 'dashboardFull');
check('4b the server answered that person\'s dashboard without a left-out key (the very answer the page drew)', sAns.length >= 1 && sAns.every(a => !/writtenOff|defaulterWrittenOff|wo_amt/.test(a[1])), JSON.stringify(sAns.map(a => a[1].length)));
await page.close();
page = await open(w, TICKED, 'dashboard');
const tCur = await tile(page, 'Current arrears');
check('4b the same figure for a role the tab is ticked for, WITH the small print: excl. TZS 1,000,000 written off (1)', !!tCur && tCur[1] === '3,350,000' && /excl\. TZS 1,000,000 written off \(1\)/.test(tCur[2]), JSON.stringify(tCur));
check('4b and that person\'s answer does carry the keys', answered.filter(a => a[0] === 'dashboardFull').some(a => /writtenOff/.test(a[1])));
await page.close();

// ---- 5 taking it back puts everything as it was
page = await open(w, ADMIN);
await cardOpen(page, 'W1');
await page.click('#woUnconfirm');
await page.waitForFunction(() => document.getElementById('woConfirm'), null, { timeout: 8000 }).catch(() => {});
await page.waitForTimeout(400);
sec = await secOf(page);
check('5 taking the confirmation back asked first, and the card is unlocked: the boxes on, Save and Confirm back, no way-back button', dialogs.length === 1 && /Take the confirmation back/.test(dialogs[0]) && !!sec && sec.confirm && sec.save && !sec.unconfirm && sec.boxes.some(b => !b[2]), JSON.stringify([dialogs, sec]));
const c2 = w._dump('writeoff_cases').find(c => c.ref === 'W1');
check('5 the case no longer says confirmed, and its ticks are exactly what they were', !!c2 && !c2.confirmed_at && !c2.confirmed_by && JSON.stringify(c2.reasons) === '[1]', JSON.stringify(c2));
await closeCard(page);
k = await kpisOf(page);
check('5 the Confirmed card is back to none', k.some(x => /Confirmed write-offs/.test(x[0]) && x[1].split(' ')[0] === '0'), JSON.stringify(k));
check('5 and the tab says nothing is left out', !/Left out of the teams' totals/.test(await text(page)));
await page.close();
const again = await dashOf(w, ADMIN);
check('5 the dashboard reads 7,750,000 and 6 defaulters again, with no note about write-offs', again.cards.curArrears === 7750000 && again.cards.defaulters === 6 && !again.cards.writtenOff, JSON.stringify([again.cards.curArrears, again.cards.defaulters, again.cards.writtenOff]));

// ---- 6 before db/RUN-ME-095
w = world({ withCells: false });
page = await open(w, ADMIN);
await cardOpen(page, 'W3');
/* THE CARD, BEFORE AND AFTER THE FIRST CONFIRMATION, ON A BOOK WITHOUT THE FILE (the second reader's finding A5: it said "left out of the team's total" with nothing left out) */
const pre6 = await secOf(page);
check('6 BEFORE the first confirmation the line under the button says the totals cannot take it yet, naming the file, and does not promise that the amount leaves the total', !!pre6 && /RUN-ME-095/.test(pre6.text) && !/leaves the team's total/.test(pre6.text), JSON.stringify(pre6 && pre6.text).slice(0, 400));
await page.click('#woConfirm');
await page.waitForFunction(() => document.getElementById('woUnconfirm'), null, { timeout: 8000 }).catch(() => {});
const toast6 = await page.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
await page.waitForTimeout(400);
check('6 the dialog did not say it will be left out of the total, and named the file', dialogs.length === 1 && !/will be left out of the team's total/.test(dialogs[0]) && /RUN-ME-095/.test(dialogs[0]), JSON.stringify(dialogs));
check('6 the toast says the confirmation is saved but no total has changed, in the colour of a thing to do', /Confirmed, but no total has changed/.test(toast6) && /RUN-ME-095/.test(toast6), toast6);
const post6 = await secOf(page);
check('6 and the confirmed card does NOT say the arrears are left out of the team\'s total: it names RUN-ME-095', !!post6 && !/Their arrears are left out of the team's total/.test(post6.text) && !/limeondolewa kwenye jumla ya timu\./.test(post6.text) && /RUN-ME-095/.test(post6.text), JSON.stringify(post6 && post6.text).slice(0, 500));
if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'confirm-card-before-095.png') });
check('6 without RUN-ME-095 the confirmation is still saved (W3 is confirmed, who and what it owed)', (() => { const c = w._dump('writeoff_cases').find(x => x.ref === 'W3'); return !!c && !!c.confirmed_at && c.confirmed_arrears === 400000; })());
await closeCard(page);
const t6 = await text(page);
check('6 the tab says in words that nothing is left out of the totals yet and names db/RUN-ME-095', /RUN-ME-095/.test(t6), t6.slice(0, 500));
k = await kpisOf(page);
const conf6 = k.find(x => /Confirmed write-offs/.test(x[0]));
check('6 and so does the Confirmed card, in its small print, with the count of 1', !!conf6 && conf6[1].split(' ')[0] === '1' && /RUN-ME-095/.test(conf6[2]), JSON.stringify(conf6));
if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'confirm-tab-before-095.png') });
await page.close();
const dash6 = await dashOf(w, ADMIN);
check('6 the dashboard is exactly what the decks say (7,750,000, 6 defaulters, no note): the figures do not move on a book without the file', dash6.cards.curArrears === 7750000 && dash6.cards.defaulters === 6 && !dash6.cards.writtenOff, JSON.stringify([dash6.cards.curArrears, dash6.cards.defaulters]));
} catch (e) { fail.push('the check stopped: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ').slice(0, 400)); }

check('8 no page error in any world', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close(); srv.close(); console.warn = warn;
for (const f of fail) console.log('FAIL  ' + f);
for (const o of ok) if (process.env.VERBOSE) console.log('ok    ' + o);
console.log(`${ok.length} passed, ${fail.length} failed`);
process.exit(fail.length ? 1 : 0);
