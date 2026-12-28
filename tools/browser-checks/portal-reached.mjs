/* REACHED MEANS SPOKEN TO, on the screens: the REAL public/app.html, public/mod/reports.js and public/mod/present.js in a real browser,
   talking to the REAL portalApi over the repository's own fake database, in the two states the live book passes through.

     "At calls slide in presentation "REACHED %" Should be percentage of connected calls against calls not just dialled b/se some ring
      but dont get connected" -- the owner, 23 Nov 2026 (handbook Part 137)

   Since 23 Dec 2026 the Call Reports tab counts as Ripoti does ("Yes both tabs of the presentation"; "We count reachability bro"): Calls are the customers
   talked to (portfolio numbers spoken to for longer than the minimum seconds, once a day), Majaribio every dial to a portfolio number, Reached % the Calls
   out of the portfolio numbers rung.
   What it proves:
     1. with db/RUN-ME-088 run, the Call Reports tab shows those figures (2 calls, 9 majaribio, 29% of 7), says what a call means, lists NO ANSWER among
        the outcomes of the portfolio dials, and the Presentation's HOPE Calls slide carries Reached % and says the minimum in its title;
     2. on a database where the file has NOT been run, the same screens draw without an error, the Calls and Reached % tiles are dashes, the red line
        names the file, the Calls and Reached % cells and their totals are BLANK (never 0 and never the old figure), Majaribio and the other figures are as
        they were, and the slide's title says it is waiting;
     3. WHO IS NAMED (13 Dec 2026, handbook Part 215: "I no longer expect to see fake names at "ripoti" of staff who login by ID"): on a book
        with HR's registry, the tab draws the server's note about its names as text; the search box offers an officer who signed in by
        staff ID under the name HR holds (found by it, though the registration carries a typed spelling) and never an old registration,
        by its typed name or otherwise; and the officer table that opens shows HR's names and one unnamed line, never a typed name.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-reached.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves a picture of the By team board (the Manager column of 1 Dec 2026, handbook Part 186). Exit code 0 = everything passed. The dates are worked out from today, so it runs on any day. */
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
const { CALL_REPORT_RPC, CALL_REPORT_OLD_RPC, CALL_BOARD_RPC, CALL_BOARD_OLD_RPC } = await import(path.join(ROOT, 'test/snapshot-totals-rpc.mjs'));
const { portalApi } = await import(path.join(ROOT, 'api/_lib/portal-core.js'));
const APP = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');
const TODAY = new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);          // the Dar es Salaam day the server counts by

/* One officer's morning (test/reached-rule.test.mjs has the same book): seven numbers, nine dials, two spoken to; BEN has one. */
const L = (id, uid, officer, team, tail, dur, extra = {}) => ({ id, user_id: uid, officer, team, phone: '07000000' + tail, call_date: TODAY,
  duration: dur, portfolio: true, category: 'EXPECTED', outcome: 'CONNECTED', ref: 'R' + tail, ...extra });
const calls = () => [
  L('c01', 'u1', 'ASHA K', 'KONGOWE', '01', 40), L('c02', 'u1', 'ASHA K', 'KONGOWE', '02', 0), L('c03', 'u1', 'ASHA K', 'KONGOWE', '03', 3),
  L('c04', 'u1', 'ASHA K', 'KONGOWE', '04', 0), L('c05', 'u1', 'ASHA K', 'KONGOWE', '04', 25), L('c06', 'u1', 'ASHA K', 'KONGOWE', '05', 5),
  L('c07', 'u1', 'ASHA K', 'KONGOWE', '06', 2), L('c08', 'u1', 'ASHA K', 'KONGOWE', '06', 4),
  L('c09', 'u1', 'ASHA K', 'KONGOWE', '07', 60, { outcome: 'MISSED' }),
  L('c10', 'u2', 'BEN M', 'MBAGALA', '08', 6, { portfolio: false, category: null, ref: '' }),
];
const book = rpc => fakeDb({
  // a manager on one team and a cell that names nobody on the other: the By team table shows the manager where it showed the branch (the owner, 1 Dec 2026; handbook Part 186)
  teams: [{ team: 'KONGOWE', team_code: 'KON1', expected: 'ASHA K', manager: 'MENEJA WA KONGOWE', branch: 'KIBAHA-KONGOWE' }, { team: 'MBAGALA', team_code: 'MBA1', recovery: 'BEN M', manager: 'NO MANAGER', branch: 'TEMEKE' }],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'CALL_MIN_SECS', value: '5' }],
  access_codes: [{ code: 'ADMIN1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['calls', 'present', 'dashboard'] }],
  call_users: [{ user_id: 'u1', name: 'ASHA K', team: 'KONGOWE', role: 'OFFICER', active: true }, { user_id: 'u2', name: 'BEN M', team: 'MBAGALA', role: 'OFFICER', active: true }],
  call_logs: calls(), roles: [], audit_log: [],
}, { rpc });
/* THE NAMES WORLD (section 3). Every name here is made up. Two officers signed in by staff ID (one registration still carries the spelling somebody typed
   before the staff-ID sign-in); one registration has no staff ID and a typed name, and rang a number today; a leader's row is named by her access code. */
const namesBook = () => fakeDb({
  teams: [{ team: 'KONGOWE', team_code: 'KON1', manager: 'MENEJA WA KONGOWE', branch: 'KIBAHA-KONGOWE' }, { team: 'MBAGALA', team_code: 'MBA1', manager: 'NO MANAGER', branch: 'TEMEKE' }],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'CALL_MIN_SECS', value: '5' }],
  access_codes: [{ code: 'ADMIN1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['calls', 'present', 'dashboard'] }],
  staff_registry: [{ id: 'RP01/2026', name: 'ASHA KHAMIS', status: 'Active' }, { id: 'RP03/2026', name: 'CAROLINE PETRO', status: 'Active' }, { id: 'RP02/2026', name: 'BENEDICT MUSA', status: 'Active' }],
  call_users: [
    { user_id: 'u1', name: 'ASHA K', phone: '711000001', team: 'KONGOWE', role: 'OFFICER', active: true, is_leader: false, staff_id: 'RP01/2026' },   // signed in by staff ID; the stored spelling is older than HR's
    { user_id: 'u2', name: 'BEN THE BEST', phone: '711000002', team: 'MBAGALA', role: 'OFFICER', active: true, is_leader: false, staff_id: null },   // an old registration: a typed name, no staff ID
    { user_id: 'u4', name: 'CAROLINE PETRO', phone: '711000004', team: 'MBAGALA', role: 'OFFICER', active: true, is_leader: false, staff_id: 'RP03/2026' },
    { user_id: 'u9', name: 'MENEJA WA KONGOWE', phone: '788000009', team: 'KONGOWE', role: 'MANAGER', active: true, is_leader: true, staff_id: null },
  ],
  call_logs: calls().map(c => c.user_id === 'u2' ? { ...c, officer: 'BEN THE BEST' } : c), roles: [], audit_log: [],
}, { rpc: { ...CALL_REPORT_RPC, ...CALL_BOARD_RPC } });
const WORLDS = { run: book({ ...CALL_REPORT_RPC, ...CALL_BOARD_RPC }), notRun: book({ ...CALL_REPORT_OLD_RPC, ...CALL_BOARD_OLD_RPC }), names: namesBook() };
let db = WORLDS.run;
const USER = { code: 'ADMIN1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['calls', 'present', 'dashboard'] };
const REAL = new Set(['callReport', 'callOfficers', 'dashboardFull', 'officerBoards']);

const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/' || u.pathname.startsWith('/app') || u.pathname === '/dashboard') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(APP); return; }
  if (u.pathname.startsWith('/mod/')) {
    const f = path.join(ROOT, 'public', u.pathname);
    if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(fs.readFileSync(f)); return; }
  }
  if (u.pathname === '/api/me') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, build: null })); return; }
  if (u.pathname === '/api/portal') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', async () => {
      const { fn, args } = JSON.parse(b || '{}');
      let out;
      try { out = REAL.has(fn) ? await portalApi(db, USER, fn, args || {}) : { rows: [] }; }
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
const BENIGN = /favicon|status of 404|ERR_FAILED|brand|status of 500/;
const UI = { presentSeconds: 3600, refreshSeconds: 6000, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 };
const ME = { name: 'THE ADMIN', role: 'ADMIN', teams: null, teamCount: null, tabs: ['dashboard', 'calls', 'present'], can: { dashboard: true, upload: false, admin: true }, ui: UI };

async function open(world) {
  db = WORLDS[world];
  const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
  page.on('pageerror', e => errs.push(world + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(world + ' console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(8000);
  await page.goto(base + '/');
  await page.evaluate(m => { S.code = 'ADM'; start(m); }, ME);
  await page.waitForTimeout(400);
  return page;
}
// the Call Reports tab: its tiles, its notes, and a board's cells by column label
const callsTab = async page => {
  await page.evaluate(() => go('calls'));
  await page.waitForFunction(() => /Reached/.test(document.getElementById('view').textContent), null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(300);
  if (SHOTS) {
    const card = await page.$('#clTeam');
    if (card) { await card.scrollIntoViewIfNeeded(); fs.mkdirSync(SHOTS, { recursive: true }); await card.screenshot({ path: path.join(SHOTS, 'calls-by-team.png') }); }
  }
  return page.evaluate(() => {
    const tiles = {}; document.querySelectorAll('#view .kpi').forEach(k => { tiles[(k.querySelector('.l') || {}).textContent] = [(k.querySelector('.v') || {}).textContent, (k.querySelector('.s') || {}).textContent || '']; });
    const boardOf = id => {
      const t = document.querySelector('#' + id + ' table');            // board() draws <div class="card" id="..."> around its table
      if (!t) return null;
      const head = [...t.querySelectorAll('thead th')].map(th => th.textContent.trim());
      const cellsOf = tr => [...tr.children].map(td => td.textContent.trim());
      const isTotal = tr => !!tr.closest('tfoot') || /tot/i.test(tr.className);
      const all = [...t.querySelectorAll('tbody tr, tfoot tr')];
      return { head, rows: all.filter(tr => !isTotal(tr)).map(cellsOf), foot: all.filter(isTotal).map(cellsOf) };
    };
    return { tiles, notes: [...document.querySelectorAll('#view .note')].map(n => [n.className, n.textContent]), cat: boardOf('clCat'), out: boardOf('clOut'), team: boardOf('clTeam'), html: document.getElementById('view').innerHTML.length };
  });
};
const colOf = (b, label) => { const i = b.head.findIndex(h => h.replace(/[^A-Za-z% ]/g, '').trim() === label); return { i, cells: b.rows.map(r => r[i]), foot: b.foot.map(r => r[i]) }; };
// the Presentation: the calls slide as the page built it, then drawn
const callsSlide = async page => {
  await page.evaluate(() => go('present'));
  await page.waitForFunction(() => window.S && S.slides && S.slides.some(s => s.id === 'calls') && S.presData && S.presData.b, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(300);
  return page.evaluate(() => {
    const i = S.slides.findIndex(s => s.id === 'calls'); if (i < 0) return null;
    const s = S.slides[i];
    S.presI = i; presDraw();
    const stage = document.body;
    const t = document.querySelector('table.ptable');                  // presDraw's own table
    const head = t ? [...t.querySelectorAll('thead th')].map(th => th.textContent.trim()) : [];
    const rows = t ? [...t.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => td.textContent.trim())) : [];
    return { title: s.title, rows: s.rows.map(r => [r.agent, r.calls, r.connected, r.connectPct]), head, cells: rows, shown: stage.textContent.includes(s.title) };
  });
};

/* ---- 1. db/RUN-ME-088 run ---- */
{
  const page = await open('run');
  const c = await callsTab(page);
  const tile = (l, v, sub) => !!c.tiles[l] && c.tiles[l][0] === v && sub.test(c.tiles[l][1]);
  check('1 the Calls tile is the customers talked to: 2 of the 9 majaribio (it was 8 numbers rung)', tile('Calls', '2', /^customers talked to · 9 majaribio · /), JSON.stringify(c.tiles.Calls));
  check('1 the Reached % tile is Calls out of the portfolio numbers rung: 2 of 7, 29% (the old tile was 3 of 8 numbers)', tile('Reached %', '29%', /of portfolio numbers rung/) && !c.tiles.Reached, JSON.stringify([c.tiles['Reached %'], c.tiles.Reached]));
  check('1 Portfolio and Non-portfolio are numbers rung, and say so', tile('Portfolio', '7', /^88% of numbers rung$/) && tile('Non-portfolio', '1', /^numbers rung$/), JSON.stringify([c.tiles.Portfolio, c.tiles['Non-portfolio']]));
  check('1 the screen says what a call means, with the minimum', c.notes.some(n => /A call = a customer you talked to for over 5 seconds/.test(n[1])), JSON.stringify(c.notes));
  check('1 no red line about a file to run', !c.notes.some(n => /RUN-ME-088/.test(n[1])));
  check('1 the category board is drawn: the portfolio lists only (the number off the book is not a list)', !!c.cat && c.cat.rows.length === 1, c.cat ? JSON.stringify([c.cat.head, c.cat.rows]) : 'not found');
  // "at call reports tab, on Kwa timu / By team ... replace the branch column with manager name"
  check('1 By team: the manager stands where the branch stood (first after S/N) and there is no Branch column', !!c.team && c.team.head[0] === 'S/N' && c.team.head[1] === 'Manager' && c.team.head[2] === 'Team' && !c.team.head.includes('Branch'), c.team ? JSON.stringify(c.team.head) : 'not found');
  if (c.team) {
    const byTeam = Object.fromEntries(c.team.rows.map(r => [r[2], r]));
    check('1 By team: KONGOWE names its manager; a cell that says NO MANAGER is drawn as nobody, never as a person; the branch is drawn nowhere in the table', (byTeam.KONGOWE || [])[1] === 'MENEJA WA KONGOWE' && (byTeam.MBAGALA || ['', 'x'])[1] === '' && !c.team.rows.some(r => r.includes('KIBAHA-KONGOWE') || r.includes('TEMEKE')), JSON.stringify(c.team.rows));
    check('1 By team: Calls, Majaribio, talk time and the numbers rung', c.team.head.join('|').replace(/[^A-Za-z|% /-]/g, '') === 'S/N|Manager|Team|Calls|Majaribio|Talk time|Portfolio|Non-portfolio|Portfolio %', JSON.stringify(c.team.head));
    const k = byTeam.KONGOWE || [], m = byTeam.MBAGALA || [];
    check('1 By team: KONGOWE 2 calls and 9 majaribio; MBAGALA (a number off the book only) nought of each, with its number under Non-portfolio', k[3] === '2' && k[4] === '9' && k[6] === '7' && m[3] === '0' && m[4] === '0' && m[7] === '1', JSON.stringify([k, m]));
  }
  if (c.cat) {
    const q = colOf(c.cat, 'Calls'), d = colOf(c.cat, 'Majaribio'), p = colOf(c.cat, 'Reached %');
    check('1 by category: EXPECTED 2 calls of 9 majaribio, 29% of the 7 numbers rung, and the total the same', JSON.stringify([q.cells, d.cells, p.cells]) === '[["2"],["9"],["29%"]]' && q.foot[0] === '2' && d.foot[0] === '9' && p.foot[0] === '29%', JSON.stringify([q, d, p]));
  }
  check('1 the outcome board lists CONNECTED, NO ANSWER, MISSED with their portfolio dials (the call off the book is not there)', !!c.out && JSON.stringify(colOf(c.out, 'Outcome').cells.map((o, i) => [o, colOf(c.out, 'Majaribio').cells[i]])) === '[["CONNECTED","2"],["NO ANSWER","6"],["MISSED","1"]]', c.out ? JSON.stringify(c.out.rows) : 'not found');
  const s = await callsSlide(page);
  check('1 the calls slide is built', !!s && s.rows.length >= 2, s ? '' : 'no slide with id calls');
  if (s) {
    // 29 Nov 2026 (Part 172): the HOPE Calls slide counts the portfolio numbers SPOKEN TO by this same minimum, and says so in its title
    check('1 the slide\'s title says the minimum', /portfolio numbers spoken to for over 5 s/.test(s.title), s.title);
    const asha = s.rows.find(r => r[0] === 'ASHA K');
    check('1 the slide\'s row: ASHA K rang 7, reached 2, 28.6%', !!asha && asha[1] === 7 && asha[2] === 2 && asha[3] === 28.6, JSON.stringify(asha));
    const i = s.head.indexOf('Reached %'), row = s.cells.find(r => r.includes('ASHA K'));
    check('1 the slide draws Reached % for her (the portfolio numbers spoken to out of the portfolio numbers rung: all seven are portfolio)', i >= 0 && !!row && /^(28\.6|29)%$/.test(row[i]), JSON.stringify([s.head, row]));
    const ci1 = s.head.indexOf('Calls'), di1 = s.head.indexOf('Dials');
    check('1 the slide\'s Calls are the numbers she spoke to (2) and its Dials every dial to a portfolio number (9)', ci1 >= 0 && di1 >= 0 && !!row && row[ci1] === '2' && row[di1] === '9', JSON.stringify([s.head, row]));
  }
  await page.close();
}
/* ---- 2. the file NOT run: the state of the live book after the deploy and before the paste ---- */
{
  const page = await open('notRun');
  const c = await callsTab(page);
  check('2 the screen draws (tiles, boards)', c.html > 2000 && !!c.cat && !!c.out, 'view length ' + c.html);
  check('2 the Calls tile is a dash that names the file and still counts the majaribio', !!c.tiles.Calls && c.tiles.Calls[0] === '—' && /waits for db\/RUN-ME-088 · 9 majaribio/.test(c.tiles.Calls[1]), JSON.stringify(c.tiles.Calls));
  check('2 the Reached % tile is a dash', !!c.tiles['Reached %'] && c.tiles['Reached %'][0] === '—', JSON.stringify(c.tiles['Reached %']));
  check('2 Portfolio is as it was', !!c.tiles.Portfolio && c.tiles.Portfolio[0] === '7', JSON.stringify(c.tiles.Portfolio));
  check('2 the red line names the file', c.notes.some(n => /bad/.test(n[0]) && /db\/RUN-ME-088-reached-is-a-conversation\.sql/.test(n[1])));
  check('2 the rule line does not claim a minimum', !c.notes.some(n => /for over 5 seconds|zaidi ya sekunde 5/.test(n[1])), JSON.stringify(c.notes));
  if (c.cat) {
    const q = colOf(c.cat, 'Calls'), p = colOf(c.cat, 'Reached %'), d = colOf(c.cat, 'Majaribio');
    check('2 by category: the Calls cells and their total are BLANK, not 0 and not the old figure', q.cells.every(x => x === '') && q.foot.every(x => x === ''), JSON.stringify([q.cells, q.foot]));
    check('2 by category: the Reached % cells and their total are BLANK', p.cells.every(x => x === '') && p.foot.every(x => x === ''), JSON.stringify([p.cells, p.foot]));
    check('2 by category: Majaribio are counted all the same (9, total 9)', JSON.stringify(d.cells) === '["9"]' && d.foot[0] === '9', JSON.stringify([d.cells, d.foot]));
  }
  const s = await callsSlide(page);
  check('2 the calls slide is built', !!s && s.rows.length >= 2);
  if (s) {
    // since 29 Nov the slide's Reached %, Calls and Dials are the portfolio figures of db/RUN-ME-092 (the file after RUN-ME-088): the title names that one
    check('2 the slide\'s title says Calls, Dials and Reached % are waiting for the file', /wait for db\/RUN-ME-092/.test(s.title), s.title);
    check('2 no row of the slide carries a reached figure', s.rows.every(r => r[2] === null && r[3] === null), JSON.stringify(s.rows.slice(0, 3)));
    const i = s.head.indexOf('Reached %'), ci = s.head.indexOf('Calls'), row = s.cells.find(r => r.includes('ASHA K'));
    check('2 the slide draws a blank under Reached %, Calls and Dials (never the old figures under the new names), and her talk time as it was', i >= 0 && !!row && row[i] === '' && row[ci] === '' && row[s.head.indexOf('Dials')] === '' && /\d/.test(row[s.head.indexOf('Portfolio talk')] || ''), JSON.stringify([s.head, row]));
    check('2 her row still carries the figures of every kind (7 numbers, 9 dials) for the slides that read them', s.rows.some(r => r[0] === 'ASHA K' && r[1] === 7), JSON.stringify(s.rows.slice(0, 2)));
  }
  await page.close();
}
/* ---- 3. who is named: the note, the search box, the officer table ---- */
{
  const TYPED = ['ASHA K', 'BEN THE BEST'];                              // what two registrations carry and no screen may say
  const page = await open('names');
  try {
    await callsTab(page);
    const want = (await portalApi(WORLDS.names, USER, 'callReport', {})).namesNote;
    const note = await page.evaluate(() => { const n = document.getElementById('clNames'); return n ? { text: n.textContent, kids: n.children.length } : null; });
    check('3 the server has something to say about its names on this book (an unnamed line holds calls)', /Usajili wa zamani/.test(String(want)) && /Old registrations/.test(String(want)), String(want));
    check('3 the tab draws the server\'s words in the switch\'s language, word for word, as text', !!note && note.text.length > 40 && String(want).endsWith(note.text) && !/Usajili/.test(note.text) && note.kids === 0, JSON.stringify(note));
    const seen = await page.evaluate(() => document.getElementById('view').textContent);
    const typedOn = t => /ASHA K(?!HAMIS)/.test(t) || t.includes('BEN THE BEST');
    check('3 the company view says no typed name anywhere', seen.length > 500 && !typedOn(seen), 'view length ' + seen.length);
    // the search box: what is typed, what is offered. The page repaints itself once, about three seconds after sign-in, when its tips arrive (handbook Part 133):
    // a search in flight at that moment writes into a box that is no longer on the page. Not this change's: the check waits the repaint out, and asks once more
    // if a box came back empty.
    await page.waitForTimeout(3500);
    const ask = async q => {
      await page.fill('#ofFind', '');
      await page.fill('#ofFind', q);
      await page.waitForFunction(() => { const h = document.getElementById('ofHits'); return h && h.style.display === 'block' && h.children.length > 0; }, null, { timeout: 6000 }).catch(() => {});
      return page.evaluate(() => { const h = document.getElementById('ofHits'); return { names: [...h.querySelectorAll('.ofhit b')].map(b => b.textContent), lines: [...h.querySelectorAll('.ofhit .m')].map(m => m.textContent), msg: (h.querySelector('.msg') || {}).textContent || '' }; });
    };
    const offer = async q => { const r = await ask(q); return (r.names.length || r.msg) ? r : ask(q); };
    const a = await offer('asha');
    check('3 "asha" offers her under the name HR holds, with her number and team, and not the typed spelling', JSON.stringify(a.names) === '["ASHA KHAMIS"]' && /711000001/.test(a.lines[0]) && /KONGOWE/.test(a.lines[0]), JSON.stringify(a));
    const k = await offer('KHAMIS');
    check('3 "KHAMIS" finds her by HR\'s name, which her registration does not hold', JSON.stringify(k.names) === '["ASHA KHAMIS"]', JSON.stringify(k));
    const b1 = await offer('BEN');
    check('3 "BEN" offers nobody: the old registration by its typed name, and the HR record nobody signed in with, are neither offered', b1.names.length === 0 && /no officer matches/.test(b1.msg), JSON.stringify(b1));
    const b2 = await offer('711000002');
    check('3 the old registration\'s number offers nobody either', b2.names.length === 0 && /no officer matches/.test(b2.msg), JSON.stringify(b2));
    const m = await offer('MENEJA');
    check('3 a leader is offered as before', JSON.stringify(m.names) === '["MENEJA WA KONGOWE"]', JSON.stringify(m));
    // choose CAROLINE: the officer table opens on her team, with HR's names and the one unnamed line
    const c = await offer('caroline');
    check('3 "caroline" offers CAROLINE PETRO', JSON.stringify(c.names) === '["CAROLINE PETRO"]', JSON.stringify(c));
    await page.click('#ofHits .ofhit');
    await page.waitForFunction(() => window.S && S.args && S.args.user === 'CAROLINE PETRO' && (S.rows || []).length > 0, null, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(400);
    const tbl = await page.evaluate(() => ({ user: S.args.user, names: (S.rows || []).map(r => r.name), old: (S.rows || []).filter(r => r.old).map(r => [r.name, r.calls, r.nonPortfolio]), text: document.getElementById('view').textContent }));
    check('3 her officer table lists her under HR\'s name', tbl.user === 'CAROLINE PETRO' && tbl.names.includes('CAROLINE PETRO'), JSON.stringify(tbl.names));
    check('3 and ONE unnamed line for her team\'s old registrations, holding the number the typed-name registration rang (off the book: no Call of its own)', tbl.old.length === 1 && /Old registrations/.test(tbl.old[0][0]) && tbl.old[0][1] === 0 && tbl.old[0][2] === 1, JSON.stringify(tbl.old));
    check('3 no typed name is on the screen, in the table or around it', TYPED.every(t => !tbl.names.includes(t)) && !typedOn(tbl.text), JSON.stringify(tbl.names));
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, 'calls-names.png'), fullPage: false }); }
  } catch (e) { check('3 the names section ran to its end', false, String((e && e.message) || e)); }
  await page.close();
}

await browser.close(); srv.close();
for (const o of ok) console.log('  ok   ' + o);
for (const f of fail) console.log('  FAIL ' + f);
for (const e of errs) console.log('  PAGE ERROR ' + e);
console.log(`${ok.length} passed, ${fail.length} failed, ${errs.length} page errors`);
process.exit(fail.length || errs.length ? 1 : 0);
