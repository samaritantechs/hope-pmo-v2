/* THE HOPE CALLS SLIDE IS RANKED BY CALLS -- THE PORTFOLIO NUMBERS SPOKEN TO (handbook Part 172; the file keeps the name it was given on 25 Nov, when the same slide was
   ranked by portfolio talk time). The REAL public/app.html and public/mod/present.js in a real browser, talking to the REAL portalApi over the repository's own fake database
   (the database functions of RUN-ME-078, RUN-ME-088 and RUN-ME-092 stood in for by the tests' own stand-ins; the same book read WITHOUT them, the road the board takes where
   they are not installed; and the book as RUN-ME-088 alone left it, before RUN-ME-092).

     "Calls count should count of portfolio calls with 5sec+ ONLY! (and distinctive per no of customers, calling 1x5 = 1 call). Now from then we sort busiest and least active by
      calls. Portfolio talk must be of customers 3 (customer no, guarantor no or "ana namba nyingine") ONLY! Dials should be total of portfolio dials ONLY!" -- the owner, 29 Nov 2026

   The book: twenty officers of the three PMO units and one who belongs to none (and has the most talk of all of them), made so that the order by portfolio calls, the order by
   portfolio talk time and the order by numbers rung are very different: the officer who rang the MOST numbers (forty-three, thirty-eight of them not portfolio, and not one
   portfolio call answered) is near the red end, the one who rang thirty portfolio numbers and spoke to none of them is red though he is far above the bottom six, and the one with
   the most talk of the three units is only seventh.

   What it proves, at the sizes a TV and a laptop really are (3840x2160, 1920x1080, 1366x768, 1280x720, 1024x768):

     1. the slide lists the twenty officers of the three units in descending CALLS (the Calls column, as the wall prints it, never rises going down), the ones with no call
        ordered by their portfolio dials among themselves; the officer of no unit is not on it; the Portfolio talk column is NOT in descending order (it is not what is ranked);
     2. the first six rows say Busiest and are green, the last six say Least active and are red, and the seventh from the bottom, who is only red because he spoke to no
        portfolio number (thirty rung, nobody answered), is red too: the mark follows the key; the ones between are not marked;
     3. the Calls cell reads the portfolio numbers spoken to, the Dials cell every dial to a portfolio number and Reached % the first out of the Portfolio column: the officer who
        rang forty-three numbers shows 0 calls, 5 dials and 0%; the title and the caption say what each is;
     4. the same on the road where the database function is not installed (the rows read and added up by the portal);
     5. WHERE THE DATABASE IS NOT YET RUN-ME-092 the Calls, Dials and Reached % cells are blank (never the old figures), the list is ranked by portfolio talk time as on 25 Nov,
        and the title and the caption name the file;
     6. no cell runs past its own box and the slide fits its screen, caption included, at each size; the picture is looked at (SHOTS=<dir>);
     7. no page error in any world.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-present-calls-talk-order.mjs

   CHROME overrides the browser path; APP_FILE and MOD_DIR run it against another copy of the page and of the modules (the page and the server as they stood before this change
   show what the check is for: run from a copy of the repository); SHOTS=<dir> saves pictures. Exit code 0 = everything passed. The dates are worked out from today. */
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
const { CALL_REPORT_RPC, CALL_BOARD_RPC, CALL_BOARD_088_RPC } = await import(path.join(ROOT, 'test/snapshot-totals-rpc.mjs'));
const { portalApi } = await import(path.join(ROOT, 'api/_lib/portal-core.js'));
const APP = fs.readFileSync(process.env.APP_FILE || path.join(ROOT, 'public/app.html'), 'utf8');
const MOD_DIR = process.env.MOD_DIR || path.join(ROOT, 'public/mod');
const TODAY = new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);          // the Dar es Salaam day the server counts by

/* THE BOOK. [name, unit, team, numbers rung with a portfolio customer, seconds of talk on them, numbers rung that are not portfolio]
   Thirteen officers talked, in the order of their talk; seven did not, in the order of their calls. PAUL X is of no unit and talked the most. */
const OFFICERS = [
  ['AMINA K', 'EXPECTED', 'T01', 14, 5400, 0], ['BAKARI J', 'COLLECTION', 'T02', 31, 4800, 0], ['CHAUSIKU M', 'RECOVERY', 'T01', 9, 4500, 0],
  ['DAUDI R', 'EXPECTED', 'T02', 25, 3900, 0], ['EMMA T', 'COLLECTION', 'T03', 22, 3300, 0], ['FADHILI S', 'RECOVERY', 'T02', 17, 3000, 0],
  ['GRACE N', 'EXPECTED', 'T03', 40, 2400, 0], ['HAMISI O', 'COLLECTION', 'T04', 12, 1800, 0], ['IDDI P', 'RECOVERY', 'T03', 8, 1500, 0],
  ['JANETH L', 'EXPECTED', 'T04', 19, 900, 0], ['KASIM V', 'COLLECTION', 'T05', 6, 420, 0], ['LUCY W', 'RECOVERY', 'T04', 11, 130, 0],
  ['MWITA B', 'EXPECTED', 'T05', 3, 25, 0],
  ['NEEMA Z', 'COLLECTION', 'T06', 5, 0, 38], ['OMARI Q', 'RECOVERY', 'T05', 30, 0, 0], ['PENDO D', 'EXPECTED', 'T06', 12, 0, 0], ['QUEEN A', 'COLLECTION', 'T07', 7, 0, 0],
  ['RAJAB H', 'RECOVERY', 'T06', 4, 0, 0], ['SALMA G', 'EXPECTED', 'T07', 2, 0, 0], ['TUMAINI F', 'RECOVERY', 'T07', 0, 0, 0],
  ['PAUL X', null, 'T01', 20, 9000, 0],
];
/* The slide's rows, top to bottom. By CALLS (the portfolio numbers spoken to: a number counts when its calls lasted longer than the 5 seconds; here every talker's numbers did), then
   talk time (all nought among the ones who spoke to nobody), then portfolio dials: GRACE spoke to forty, the three at the bottom rang 5, 4 and 2 portfolio numbers and 0.
   The order of the 25 Nov rank (portfolio talk time, then numbers rung) is WANT_OLD: what the slide shows where the database is not yet RUN-ME-092. */
const WANT = ['GRACE N', 'BAKARI J', 'DAUDI R', 'EMMA T', 'JANETH L', 'FADHILI S', 'AMINA K', 'HAMISI O', 'LUCY W', 'CHAUSIKU M', 'IDDI P', 'KASIM V', 'MWITA B',
  'OMARI Q', 'PENDO D', 'QUEEN A', 'NEEMA Z', 'RAJAB H', 'SALMA G', 'TUMAINI F'];
const WANT_OLD = OFFICERS.filter(o => o[1]).map(o => o[0]);
const calls = () => {
  const rows = []; let n = 0;
  for (const [name, , team, rung, talk, other] of OFFICERS) {
    for (let i = 0; i < rung; i++) {
      const secs = rung ? Math.floor(talk / rung) + (i === 0 ? talk % rung : 0) : 0;
      rows.push({ id: 'c' + String(1000 + n++), user_id: 'u-' + name, officer: name, team, phone: '07' + String(10000000 + n), call_date: TODAY, duration: secs, portfolio: true,
        ref: 'R' + n, category: 'EXPECTED', outcome: secs > 5 ? 'CONNECTED' : 'MISSED' });
    }
    for (let i = 0; i < other; i++) rows.push({ id: 'c' + String(1000 + n++), user_id: 'u-' + name, officer: name, team, phone: '07' + String(10000000 + n), call_date: TODAY, duration: 20,
      portfolio: false, ref: null, category: null, outcome: 'CONNECTED' });
  }
  return rows;
};
const book = rpc => fakeDb({
  teams: [['T01', 'AMINA K', 'CHAUSIKU M'], ['T02', 'DAUDI R', 'FADHILI S'], ['T03', 'GRACE N', 'IDDI P'], ['T04', 'JANETH L', 'LUCY W'], ['T05', 'MWITA B', 'OMARI Q'],
    ['T06', 'PENDO D', 'RAJAB H'], ['T07', 'SALMA G', 'TUMAINI F']].map(([team, expected, recovery]) => ({ team, team_code: 'C-' + team, expected, recovery })),
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'CALL_MIN_SECS', value: '5' }],
  access_codes: [{ code: 'ADMIN1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['calls', 'present', 'dashboard'] },
    ...['BAKARI J', 'EMMA T', 'HAMISI O', 'KASIM V', 'NEEMA Z', 'QUEEN A'].map((name, i) => ({ code: 'COL' + i, name, role: 'PMO COLLECTION', teams: ['T0' + (i + 1)], tabs: [] }))],
  call_users: OFFICERS.map(([name, , team]) => ({ user_id: 'u-' + name, name, team, role: 'OFFICER', active: true })),
  call_logs: calls(), roles: [], audit_log: [],
}, { rpc });
const WORLDS = { run: book({ ...CALL_REPORT_RPC, ...CALL_BOARD_RPC }), rows: book({}), old088: book({ ...CALL_REPORT_RPC, ...CALL_BOARD_088_RPC }) };
let db = WORLDS.run;
const USER = { code: 'ADMIN1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['calls', 'present', 'dashboard'] };
const REAL = new Set(['callReport', 'dashboardFull', 'officerBoards']);
const warn = console.warn; console.warn = () => {};

const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/' || u.pathname.startsWith('/app') || u.pathname === '/dashboard') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(APP); return; }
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
const SIZES = [[3840, 2160], [1920, 1080], [1366, 768], [1280, 720], [1024, 768]];
const shot = async (page, name) => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, name + '.png') }); } };

async function open(world, size) {
  db = WORLDS[world];
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } });
  page.on('pageerror', e => errs.push(world + ' ' + size.join('x') + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(world + ' console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(9000);
  await page.goto(base + '/');
  await page.evaluate(m => { S.code = 'ADM'; start(m); }, ME);
  await page.waitForTimeout(300);
  await page.evaluate(() => go('present'));
  await page.waitForFunction(() => window.S && S.slides && S.slides.some(s => s.id === 'calls') && S.presData && S.presData.b, null, { timeout: 15000 });
  await page.evaluate(() => { presStart(0); clearInterval(S.presTimer); clearInterval(S.presRefresh); });
  await page.waitForTimeout(250);
  return page;
}
// the HOPE Calls slide as the page built it and as the wall draws it
const slideOf = page => page.evaluate(async () => {
  const i = S.slides.findIndex(s => s.id === 'calls'); if (i < 0) return null;
  S.presI = i; presDraw();
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const pres = document.getElementById('pres'), tb = pres.querySelector('.ptable'), clean = e => (e.textContent || '').replace(/\s+/g, ' ').trim();
  const trs = [...tb.querySelectorAll('tbody tr')];
  const cells = trs.map(tr => [...tr.children].map(clean));
  const mark = trs.map(tr => { const td = tr.children[1]; return { text: clean(td), cls: td.className.trim() }; });
  const s = S.slides[i];
  return { title: s.title, head: [...tb.querySelectorAll('thead th')].map(clean), cells, mark, model: s.rows.map(r => [r.agent, r.pfCalls, r.duration, r.end]), caption: s.caption || '',
    /* a cell whose text runs past its own box. ONE exception, proved harmless by its own condition: the total row's label (JUMLA / TOTAL) is written in the narrow mark column and
       spills over the officer cell beside it, which is empty on that row (so nothing is under it): it did so before this change, at 1024 px (checked on the code as it was) */
    over: [...tb.querySelectorAll('th, td')].filter(c => c.scrollWidth > c.clientWidth + 1 && !(/JUMLA|TOTAL/i.test(c.textContent) && c.nextElementSibling && !clean(c.nextElementSibling))).map(clean),
    totalLabelOver: [...tb.querySelectorAll('td')].filter(c => /JUMLA|TOTAL/i.test(c.textContent) && c.scrollWidth > c.clientWidth + 1).map(c => [clean(c), clean(c.nextElementSibling || c)]),
    scrolls: pres.scrollHeight > pres.clientHeight + 1, scrollH: [pres.scrollHeight, pres.clientHeight, Math.round(pres.querySelector('.pcap') ? pres.querySelector('.pcap').getBoundingClientRect().height : 0), Math.round(pres.querySelector('.pcap') ? pres.querySelector('.pcap').getBoundingClientRect().bottom : 0)],
    hscrolls: pres.scrollWidth > pres.clientWidth + 1, tableBottom: tb.getBoundingClientRect().bottom, vh: innerHeight, fs: parseFloat(getComputedStyle(tb).fontSize) };
});
const secs = t => { if (t == null || t === '' || t === '—') return 0; const p = String(t).split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : p[0]; };
const isTotal = r => /JUMLA|TOTAL/i.test(r.join(' '));

try {
  // ---- 1 to 5: the drawn slide at five sizes, from the real server's answer
  let first = null;
  for (const [w, h] of SIZES) {
    const tag = w + 'x' + h;
    const page = await open('run', [w, h]);
    const s = await slideOf(page);
    check(tag + ' the slide is built', !!s);
    if (!s) { await page.close(); continue; }
    if (!first) first = s;
    const H = re => s.head.findIndex(x => re.test(x));
    const iOff = H(/^Officer$/), iCalls = H(/^Calls$/), iTalk = H(/^Portfolio talk$/), iDials = H(/^Dials$/), iPort = H(/^Portfolio$/), iPct = H(/^Reached %$/);
    const rows = s.cells.filter(r => !isTotal(r)), marks = s.mark.slice(0, rows.length);
    const by = n => rows.find(r => r[iOff] === n);
    check(tag + ' the columns are the nine it always had, the mark column first after the row number', iOff === 2 && iCalls === 5 && iTalk === 7 && iDials === 6 && iPort === 8 && iPct === 9 && s.head.length === 10, JSON.stringify(s.head));
    check(tag + ' it lists the twenty officers of the three units and not the one of no unit, in the order of their calls, then (for the ones who spoke to nobody) their portfolio dials',
      JSON.stringify(rows.map(r => r[iOff])) === JSON.stringify(WANT), JSON.stringify(rows.map(r => r[iOff])));
    const talk = rows.map(r => secs(r[iTalk])), call = rows.map(r => Number(r[iCalls]));
    check(tag + ' the CALLS column never rises going down (the S/N reads as one ranking)', call.length === 20 && call.every((c, i) => !i || call[i - 1] >= c), JSON.stringify(call));
    check(tag + ' the first row spoke to forty portfolio numbers (GRACE N: 40 calls, 40 dials, 40:00 of talk, 100% reached)', JSON.stringify([by('GRACE N')[iCalls], by('GRACE N')[iDials], by('GRACE N')[iTalk], by('GRACE N')[iPct]]) === JSON.stringify(['40', '40', '40:00', '100%']) && rows[0][iOff] === 'GRACE N', JSON.stringify(rows[0]));
    check(tag + ' the Portfolio talk column is NOT in descending order: it is not what is ranked', !talk.every((t, i) => !i || talk[i - 1] >= t), JSON.stringify(talk));
    check(tag + ' the officer with the most talk of the three units (AMINA K, 1:30:00) is seventh, with fourteen calls', rows[6][iOff] === 'AMINA K' && rows[6][iTalk] === '1:30:00' && rows[6][iCalls] === '14', JSON.stringify(rows[6]));
    const redIdx = marks.map((m, i) => (m.text === 'Least active' ? i : -1)).filter(i => i >= 0), greenIdx = marks.map((m, i) => (m.text === 'Busiest' ? i : -1)).filter(i => i >= 0);
    check(tag + ' the first six say Busiest, in green', JSON.stringify(greenIdx) === '[0,1,2,3,4,5]' && greenIdx.every(i => /(^| )good( |$)/.test(marks[i].cls)), JSON.stringify(marks.slice(0, 7)));
    check(tag + ' the last six say Least active, in red, and so does the seventh from the bottom, who is red only because he spoke to no portfolio number',
      JSON.stringify(redIdx) === '[13,14,15,16,17,18,19]' && redIdx.every(i => /(^| )bad( |$)/.test(marks[i].cls)), JSON.stringify(marks.slice(11)));
    check(tag + ' that officer (OMARI Q) rang thirty portfolio numbers and nobody answered: 0 calls, 30 dials, no talk, 0% reached, and the first of the red',
      rows[13][iOff] === 'OMARI Q' && JSON.stringify([rows[13][iCalls], rows[13][iDials], rows[13][iTalk], rows[13][iPct]]) === JSON.stringify(['0', '30', '0:00', '0%']), JSON.stringify(rows[13]));
    check(tag + ' the officer who rang the most numbers of all (NEEMA Z: 43, thirty-eight of them nobody\'s portfolio) shows 0 calls and 5 dials: the numbers that are no customer\'s count for nothing',
      JSON.stringify([by('NEEMA Z')[iCalls], by('NEEMA Z')[iDials], by('NEEMA Z')[iPort], by('NEEMA Z')[iPct]]) === JSON.stringify(['0', '5', '5', '0%']), JSON.stringify(by('NEEMA Z')));
    check(tag + ' the ones between are not marked', marks.slice(6, 13).every(m => m.text === '' && !/good|bad/.test(m.cls)), JSON.stringify(marks.slice(6, 13)));
    check(tag + ' the title says what the slide is ranked by', /busiest first by calls: portfolio numbers spoken to for over 5 s, once each, today/.test(s.title) && /Expected · Collection · Recovery/.test(s.title) && !/db\/RUN-ME-092/.test(s.title), s.title);
    check(tag + ' the caption defines the five figures and says only a customer\'s, a guarantor\'s or a recorded other number counts',
      ['Calls = ', 'Dials = ', 'Portfolio talk = ', 'Portfolio = ', 'Reached % = Calls ÷ Portfolio', 'only a customer\'s, a guarantor\'s or a recorded other number counts'].every(w => s.caption.includes(w)) && !/db\/RUN-ME-092/.test(s.caption), s.caption.slice(0, 160));
    check(tag + ' the page\'s own rows say the same (the model the wall draws)', JSON.stringify(s.model.map(m => m[0])) === JSON.stringify(WANT) && s.model[13][3] === 'Least active' && s.model[0][3] === 'Busiest', JSON.stringify(s.model.slice(11, 15)));
    check(tag + ' no cell runs past its own box, and the slide scrolls nowhere (its caption included)', s.over.length === 0 && !s.scrolls && !s.hscrolls, JSON.stringify({ over: s.over.slice(0, 4), scrolls: s.scrolls, hscrolls: s.hscrolls, scrollH_clientH_capH_capBottom: s.scrollH }));
    check(tag + ' the table ends inside the screen', s.tableBottom <= s.vh + 1, 'table bottom ' + Math.round(s.tableBottom) + ' of ' + s.vh);
    check(tag + ' the total row is there, and its label spills over nothing but an empty cell', s.cells.some(isTotal) && s.totalLabelOver.every(([label, next]) => next === ''), JSON.stringify(s.totalLabelOver));
    const tot = s.cells.find(isTotal) || [];
    check(tag + ' the total row adds the two portfolio figures up (217 calls, 277 dials, 277 portfolio numbers) and works Reached % out of THEIR totals (78.3%), never the average of the percentages', tot[iCalls] === '217' && tot[iDials] === '277' && tot[iPort] === '277' && /^78(\.3)?%$/.test(tot[iPct] || ''), JSON.stringify(tot));
    if (w === 1920 || w === 1366 || w === 1024) await shot(page, 'calls-slide-' + tag);
    await page.close();
  }
  // ---- 4: the road where the database function is not installed: the same ranking, from the rows
  {
    const page = await open('rows', [1920, 1080]);
    const s = await slideOf(page);
    check('rows: the slide is built where the database function is not installed', !!s);
    if (s) {
      const iOff = s.head.findIndex(x => /^Officer$/.test(x)), iCalls = s.head.findIndex(x => /^Calls$/.test(x)), rows = s.cells.filter(r => !isTotal(r));
      check('rows: the same twenty officers in the same order', JSON.stringify(rows.map(r => r[iOff])) === JSON.stringify(WANT), JSON.stringify(rows.map(r => r[iOff])));
      check('rows: the same marks (six green, seven red) and the same Calls', s.mark.filter(m => m.text === 'Busiest').length === 6 && s.mark.filter(m => m.text === 'Least active').length === 7 && rows[0][iCalls] === '40');
    }
    await page.close();
  }
  // ---- 5: the database as RUN-ME-088 alone left it: the two figures are not known; blank cells, the 25 Nov rank, the file named
  for (const [w, h] of [[1920, 1080], [1024, 768]]) {
    const tag = 'before RUN-ME-092 ' + w + 'x' + h;
    const page = await open('old088', [w, h]);
    const s = await slideOf(page);
    check(tag + ': the slide is built', !!s);
    if (s) {
      const H = re => s.head.findIndex(x => re.test(x));
      const iOff = H(/^Officer$/), iCalls = H(/^Calls$/), iDials = H(/^Dials$/), iTalk = H(/^Portfolio talk$/), iPort = H(/^Portfolio$/), iPct = H(/^Reached %$/);
      const rows = s.cells.filter(r => !isTotal(r)), marks = s.mark.slice(0, rows.length);
      check(tag + ': ranked by portfolio talk time, as on 25 Nov (never by a figure it does not hold)', JSON.stringify(rows.map(r => r[iOff])) === JSON.stringify(WANT_OLD), JSON.stringify(rows.map(r => r[iOff])));
      check(tag + ': the Calls, Dials and Reached % cells are BLANK, never the old figures under the new names', rows.every(r => r[iCalls] === '' && r[iDials] === '' && r[iPct] === ''), JSON.stringify(rows[0]));
      check(tag + ': the Portfolio talk and Portfolio columns are still there', rows[0][iTalk] === '1:30:00' && rows[0][iPort] !== '', JSON.stringify(rows[0]));
      check(tag + ': the mark follows the talk time (the seven with none are red)', marks.filter(m => m.text === 'Least active').length === 7 && marks.slice(0, 6).every(m => m.text === 'Busiest'), JSON.stringify(marks.slice(10, 14)));
      check(tag + ': the title and the caption name the file', /wait for db\/RUN-ME-092/.test(s.title) && /wait for db\/RUN-ME-092/.test(s.caption), s.title);
      check(tag + ': nothing runs past its box and the slide scrolls nowhere', s.over.length === 0 && !s.scrolls && !s.hscrolls, JSON.stringify({ over: s.over.slice(0, 4), scrolls: s.scrolls }));
      if (w === 1920) await shot(page, 'calls-slide-before-092-' + tag);
    }
    await page.close();
  }
} finally {
  await browser.close(); srv.close(); console.warn = warn;
}
for (const o of ok) console.log('  ok   ' + o);
for (const f of fail) console.log('  FAIL ' + f);
for (const e of errs) console.log('  PAGE ERROR ' + e);
console.log(`${ok.length} passed, ${fail.length} failed, ${errs.length} page errors`);
process.exit(fail.length || errs.length ? 1 : 0);
