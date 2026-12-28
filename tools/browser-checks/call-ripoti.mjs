/* THE PHONE'S RIPOTI: SIX WIDGETS IN THREE ROWS OF TWO, CUSTOMERS TALKED TO, AND THE EXPLAINING LINES UNDER THE TABLE. The REAL public/call.html in a
   real browser, talking to the REAL call API (api/_lib/call-core.js) over the repository's own fake database, with the database function installed
   as on the live book.

     "Even at "ripoti" in calls interface - no of calls should be no of dinstict customers someone talked too - then majaribio carry all
      portifolio dials."                                                                    -- the owner, 1 Dec 2026 (handbook Part 186)
     "At ripoti tab in calls - having (just 2 columns, 3 rows needed not 4) with left and right widgets as: - 1. (majaribio ya portifolio AND simu
      /walioongea 2. % za portifolio AND then portifolio talk time ) 3. then nje ya portifolio AND its other talktime"
                                                                                            -- the owner, 12 Dec 2026 (handbook Part 216)
     "Take these to the bottom (Wigo / Scope ... Simu = mteja uliyeongea naye ... Mstari "Usajili wa zamani" ...) and in the revolution text there
      is modification of ripoti widgets"                                                    -- the owner, 13 Dec 2026 (handbook Part 216)

   What it proves, as a leader opening Ripoti on a phone:

     1. the six widgets stand in three rows of two, in the owner's order (Majaribio ya portfolio, Simu; % za portfolio, Muda wa portfolio; Nje ya
        portfolio, Muda wa nje), each with its English name under the Swahili one, the two figures of a row standing level, and each row wearing a
        colour of its own down its left edge;
     2. Majaribio is every dial to a portfolio number: 11 (the stranger's is not one), "kwa namba 5" under it; Simu is the customers talked to
        (portfolio numbers spoken to for longer than the minimum, once a day): 3 for an officer who rang one customer five times and spoke once, rang
        that customer's guarantor once (two seconds: no talk), rang a defaulter's guarantor three times and never spoke, spoke to the defaulter once,
        and spoke to the first customer again the day before; under it Reached, 3 of 5: "60% walipatikana";
     3. the portfolio's share is 5 numbers of the 6 rung (83%), its talk time 1:21 (57% of all the talk); one number outside the portfolio (17%),
        a minute of talk (43%);
     4. the officer's row says the same: Simu 3 with "11 maj." under it, COL 2 and REC 1 (the customers talked to by list: NOT the 3 and 2 numbers
        rung on those lists), and the two list chips under the widgets count those same customers (Expected 2 of 3 rung, Defaulter 1 of 2);
     5. the lines that EXPLAIN the screen (its scope, what a call is, in both languages with the minimum seconds) stand UNDER the table, in that
        order, and nothing but the date and team pickers stands above the widgets while the figures are known;
     6. the staff list OPENS by the Simu column, the officer who talked to the most customers first, with the arrow on that header (the owner,
        22 Dec 2026: "default sort by simu column many to lower - not by names"); a tap on Simu turns it round and a second tap back, another
        column starts its own way, and leaving the tab and coming back opens on Simu again;
     7. where the server does not know the spoken-to figures (the database behind the rule) the widget and the cells are a DASH, never a nought, the
        dials are still shown, Reached is not printed, and the red line that names the file stands ABOVE the widgets;
     8. at 390 and 360 pixels no line of any widget is cut off, and the table does not push the page sideways;
     9. no page error;
    10. the list is the people who signed in with their staff ID, under the name HR holds today (handbook Part 215): a spelling HR corrected after the
        sign-in is the one shown; somebody who signed in and made no call is on it at nought; a registration with no staff ID is not named (its calls are on
        one "Usajili wa zamani / Old registrations" line); nothing anybody typed is anywhere on the screen; and the server's note is drawn word for word, as
        text, inside a 360-pixel screen, UNDER the table after the rule;
    11. the note that says the staff ID column is still to be added (it names the file to run) stands ABOVE the widgets: it is something to do, not an
        explanation;
    12. the picture the JPG button makes holds the six widgets and the table and none of the explaining lines.

   Lives OUTSIDE test/ on purpose (it needs a browser). To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/call-ripoti.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures. Exit code 0 = everything passed. Made-up people only. */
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
const { CALL_REPORT_RPC } = await import(path.join(ROOT, 'test/snapshot-totals-rpc.mjs'));
const { callApi } = await import(path.join(ROOT, 'api/_lib/call-core.js'));
const PAGE = fs.readFileSync(path.join(ROOT, 'public/call.html'), 'utf8');
const NOW = Date.now();
const dayKey = ms => new Date(ms + 3 * 3600 * 1000).toISOString().slice(0, 10);
const TODAY = dayKey(NOW), YESTERDAY = dayKey(NOW - 86400000);
const T1 = NOW - 20 * 60000;                                        // twenty minutes ago: today in East Africa unless it is just past midnight there
if (dayKey(T1) !== TODAY) { console.log('SKIPPED: within twenty minutes of midnight in East Africa (the calls of "today" would fall on yesterday). Run it again in half an hour.'); process.exit(0); }
// The few characters outside plain text this check compares with, made here so that no escape is ever typed into this file.
const DOT = String.fromCharCode(0xB7), DASH = String.fromCharCode(0x2014), UP = String.fromCharCode(0x25B2), DOWN = String.fromCharCode(0x25BC);

const db = fakeDb({
  teams: [{ team: 'KONGOWE', opm: null, recovery: 'ASHA JUMA', gmo: null, manager: 'BOB M', credit: null, expected: null, bike: null, team_code: 'KON123' }],
  access_codes: [{ code: 'LEAD1', name: 'ASHA JUMA', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: [] }],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  repayment_snapshots: [
    { ref: '111', full_name: 'MTEJA WA MAKUSANYO', contact: '0712000001', guarantor_name: 'MDHAMINI WA 111', guarantor_contact: '0713000001', team: 'KONGOWE', payment_expected: 1000, arrears: 0,
      todays_status: 'UNPAID', due_summary: '2/6', snapshot_type: 'today', snapshot_date: TODAY, upload_batch: 'b1', created_at: TODAY + 'T03:00:00Z' }],
  defaulter_snapshots: [], followup_comments: [],
  followup_status: [
    { ref: '555', team: 'KONGOWE', full_name: 'MDAIWA WA KWANZA', contact: '0714000001', guarantor_name: 'MDHAMINI WA 555', guarantor_contact: '0715000001',
      arrears: 900, rejesho: 100, status: 'Defaulter', fu_status: '', ds: '3-6', days_elapsed: 12, updated_at: TODAY + 'T05:00:00Z' }],
  loans: [], call_users: [], call_logs: [], received_payments: [], complaints: [], customer_locations: [],
  // HR's registry: since Part 210 an officer signs in with the team's code, their staff ID and the number HR holds (this check stopped at its first sign-in
  // from the day that shipped until it was brought up to it, 13 Dec 2026)
  staff_registry: [{ id: 'RP01/2026', name: 'JUMA ISSA', phone: '0712999999', status: 'Active' }, { id: 'RP02/2026', name: 'NEEMA PAUL', phone: '0712888888', status: 'Active' }],
}, { rpc: CALL_REPORT_RPC });
await callApi(db, 'api_callRegister', ['dF', 'A NAME SOMEBODY TYPED', '', '', '0712999999', 'KON123', 'RP01/2026'], NOW);
await callApi(db, 'api_callRegister', ['dL', '', '', 'LEAD1', '0788111222'], NOW);
await callApi(db, 'api_callSync', ['dF', [
  { ts: T1, dur: 0, dir: 'out', num: '0712000001' }, { ts: T1 + 1000, dur: 3, dir: 'out', num: '0712000001' }, { ts: T1 + 2000, dur: 30, dir: 'out', num: '0712000001' },
  { ts: T1 + 3000, dur: 0, dir: 'out', num: '0712000001' }, { ts: T1 + 4000, dur: 5, dir: 'out', num: '0712000001' },
  { ts: T1 + 5000, dur: 5, dir: 'out', num: '0715000001' }, { ts: T1 + 6000, dur: 0, dir: 'out', num: '0715000001' }, { ts: T1 + 7000, dur: 4, dir: 'out', num: '0715000001' },
  { ts: T1 + 8000, dur: 20, dir: 'out', num: '0714000001' },
  { ts: T1 + 9000, dur: 60, dir: 'out', num: '0799999999' },
  { ts: T1 + 9500, dur: 2, dir: 'out', num: '0713000001' },
  { ts: T1 - 86400000, dur: 12, dir: 'out', num: '0712000001' },
]], NOW);
const warn = console.warn; console.warn = () => {};
const ASKED = {};
let CLOCK = NOW;                                                    // the server's clock: moved on by a minute for section 10 (the registry is read once a minute)

const srv = http.createServer((req, res) => {
  if (req.url === '/' || req.url.startsWith('/call')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(PAGE); return; }
  if (req.url === '/api/call') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', async () => {
      const { fn, args } = JSON.parse(b || '{}');
      ASKED[fn] = (ASKED[fn] || 0) + 1;                              // what the page asks of the server, by name (section 6: coming back to the tab asks for nothing)
      let out;
      try { out = await callApi(db, fn, ['dL'].concat((args || []).slice(1)), CLOCK); }
      catch (e) { out = { ok: false, error: String((e && e.message) || e) }; }
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out == null ? { ok: true } : out));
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
const BENIGN = /favicon|status of 404|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js/i;
/* A picture of what is on the screen, and (bottom = true) of the END of the report: the app scrolls inside its own body, so a full-page picture
   stops at the first screen. */
const shot = async (page, name, bottom) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  if (bottom) { await page.evaluate(() => { const b = document.getElementById('body'); if (b) b.scrollTop = b.scrollHeight; }); await page.waitForTimeout(150); }
  await page.screenshot({ path: path.join(SHOTS, name) });
  if (bottom) await page.evaluate(() => { const b = document.getElementById('body'); if (b) b.scrollTop = 0; });
};

/** A handset that has signed in THIS week: since Part 211 the page signs a handset out when its stored week is not the current one (a fresh browser has
    none), which is the page working and not the thing this check is about. The same key the page computes (lastFridayKey_), stored before its scripts run. */
const signedInThisWeek = ctx => ctx.addInitScript(() => {
  var iso = new Date(Date.now() + 3 * 3600 * 1000).getUTCDay() || 7, d = new Date(Date.now() + 3 * 3600 * 1000);
  d.setUTCDate(d.getUTCDate() - (iso >= 5 ? iso - 5 : iso + 2));
  try { localStorage.setItem('hcWeek', d.toISOString().slice(0, 10)); localStorage.setItem('hopeLang2', 'sw'); } catch (e) { /* no storage: the page will say so itself */ }
});   // in Swahili: what is checked here is the report, and call-one-language.mjs holds the two languages

/** What the Ripoti screen shows: the six widgets (each line of each, where it stands, the colour of its left edge), every explaining line and where
    it stands against the widgets and the table, the chips and the officers' table. */
const read = page => page.evaluate(() => {
  const txt = e => (e ? e.textContent : '').replace(/\s+/g, ' ').trim();
  const box = e => { const b = e.getBoundingClientRect(); return { top: Math.round(b.top), left: Math.round(b.left), right: Math.round(b.right), bottom: Math.round(b.bottom), w: Math.round(b.width) }; };
  const tiles = [...document.querySelectorAll('#repTiles .kpi')].map(k => {
    const v = k.querySelector('.k-v');
    return { sw: txt(k.querySelector('.k-l')), en: k.getAttribute('title') || '', v: txt(v), s: txt(k.querySelector('.k-s')), at: box(k), vTop: v ? box(v).top : -1,
      row: ((k.className.match(/rp(\d)/) || [])[1]) || '', edge: getComputedStyle(k).borderLeftColor, edgeW: getComputedStyle(k).borderLeftWidth };
  });
  const kpis = {}, subs = {}; tiles.forEach(t => { kpis[t.sw] = t.v; subs[t.sw] = t.s; });
  const rows = [...document.querySelectorAll('.otable tbody tr')].map(tr => [...tr.children].map(td => txt(td)));
  const heads = [...document.querySelectorAll('.otable thead th')].map(th => txt(th));
  const table = document.querySelector('.otable'), tb = table ? box(table) : null, grid = document.getElementById('repTiles'), gb = grid ? box(grid) : null;
  const hints = [...document.querySelectorAll('#body .hint')].map(h => {
    const b = box(h);
    return { id: h.id || '', t: txt(h), red: /var\(--bad\)/.test(h.getAttribute('style') || ''), amber: /var\(--warn\)/.test(h.getAttribute('style') || ''), foot: !!h.closest('.rpfoot'), top: b.top, at: [Math.round(b.left), Math.round(b.right), Math.round(b.bottom), window.innerWidth],
      underTable: !!tb && b.top >= tb.bottom - 1, aboveTiles: !!gb && b.bottom <= gb.top + 1, inside: b.left >= 0 && b.right <= window.innerWidth + 1 && b.bottom > b.top };
  });
  const chips = [...document.querySelectorAll('#repTiles + div .chip')].map(c => txt(c));
  const cut = [...document.querySelectorAll('#repTiles .k-l, #repTiles .k-v, #repTiles .k-s')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => txt(e));
  // THE TABLE FITS THE PHONE (handbook Part 216): nothing of the report may make the page body slide sideways, and every call button is on the screen.
  const B = document.getElementById('body'), wrap = document.querySelector('.otwrap');
  const btns = [...document.querySelectorAll('.otable .callbtn')].map(a => box(a));
  const fit = { body: [B.scrollWidth, B.clientWidth], wrap: wrap ? [wrap.scrollWidth, wrap.clientWidth] : null, table: tb ? [tb.left, tb.right] : null, w: window.innerWidth,
    btnsOut: btns.filter(b => b.left < 0 || b.right > window.innerWidth).length, btns: btns.length, btnMin: btns.reduce((m, b) => Math.min(m, b.right - b.left, b.bottom - b.top), 999) };
  return { tiles, kpis, subs, rows, heads, hints, chips, cut, fit, sideways: document.documentElement.scrollWidth > window.innerWidth + 1 };
});
const NAMES = ['Majaribio ya portfolio', 'Simu (walioongea)', '% za portfolio', 'Muda wa portfolio', 'Nje ya portfolio', 'Muda wa nje'];
const ENGLISH = ['Portfolio dials', 'Customers talked to', 'Portfolio share', 'Portfolio talk time', 'Outside the portfolio', 'Other talk time'];

try {
for (const width of [390, 360, 412, 320]) {
  const ctx = await browser.newContext({ viewport: { width, height: 820 } });
  await signedInThisWeek(ctx);
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(width + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(width + ' console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(9000);
  await page.goto(base + '/');
  await page.waitForFunction(() => !!document.getElementById('listQ') && typeof S === 'object' && !!S.user, null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(700);
  await page.click('#tabReports');
  await page.waitForFunction(() => !!document.querySelector('.otable'), null, { timeout: 9000 }).catch(() => {});
  // the two days the calls were made on, whatever weekday today is
  await page.evaluate(([f, t]) => { S.repFrom = f; S.repTo = t; renderReports(); }, [YESTERDAY, TODAY]);
  await page.waitForFunction(f => !!document.querySelector('.otable') && document.getElementById('repFrom') && document.getElementById('repFrom').value === f, YESTERDAY, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(600);
  const r = await read(page);
  const P = width + ' px: ';
  await shot(page, 'ripoti-' + width + '.png');
  await shot(page, 'ripoti-' + width + '-foot.png', true);
  const T = r.tiles;
  // 1. three rows of two, in the owner's order, level and coloured by row
  check('1 ' + P + 'six widgets in the owner\'s order: Majaribio and Simu, the share and its talk time, outside the portfolio and its talk time',
    T.length === 6 && T.map(t => t.sw).join('|') === NAMES.join('|'), JSON.stringify(T.map(t => t.sw)));
  check('1 ' + P + 'no widget carries a second name (no title, no line of its own for it): its one name follows the switch', T.length === 6 && T.every(t => t.en === '' && !ENGLISH.some(e => t.sw.indexOf(e) >= 0)), JSON.stringify(T.map(t => [t.sw, t.en])));
  // THIN ("Just thin widgets bro it's not the summary were concerned with" -- the owner, 13 Dec 2026): a widget is a strip, and the six together leave the screen to the table
  { const hs = T.map(t => t.at.bottom - t.at.top), all = T.length ? T[T.length - 1].at.bottom - T[0].at.top : 999, lim = width < 340 ? 66 : 52;
    check('1 ' + P + 'each widget is thin: ' + Math.max(...hs) + ' px tall at most (the first form was 96), and the six together take ' + all + ' px', T.length === 6 && Math.max(...hs) <= lim && all <= lim * 3 + 16, JSON.stringify(hs)); }
  check('1 ' + P + 'they stand in three rows of two: each pair shares a line, each row under the one before, the left ones and the right ones in a column',
    T.length === 6 && T[0].at.top === T[1].at.top && T[2].at.top === T[3].at.top && T[4].at.top === T[5].at.top
      && T[2].at.top >= T[0].at.bottom && T[4].at.top >= T[2].at.bottom
      && T[0].at.left === T[2].at.left && T[2].at.left === T[4].at.left && T[1].at.left === T[3].at.left && T[3].at.left === T[5].at.left && T[1].at.left >= T[0].at.right,
    JSON.stringify(T.map(t => t.at)));
  check('1 ' + P + 'the two figures of a row stand level, and the two widgets of a row are equally wide and tall',
    T.length === 6 && [0, 2, 4].every(i => T[i].vTop === T[i + 1].vTop && Math.abs(T[i].at.w - T[i + 1].at.w) <= 1 && T[i].at.bottom === T[i + 1].at.bottom),
    JSON.stringify(T.map(t => [t.vTop, t.at.w, t.at.bottom])));
  check('1 ' + P + 'each row wears one colour down its left edge, and the three rows wear three',
    T.length === 6 && T[0].edge === T[1].edge && T[2].edge === T[3].edge && T[4].edge === T[5].edge && new Set([T[0].edge, T[2].edge, T[4].edge]).size === 3
      && T.every(t => /^rgb/.test(t.edge) && t.edge !== 'rgba(0, 0, 0, 0)' && t.edgeW === '3px'), JSON.stringify(T.map(t => [t.edge, t.edgeW])));
  // 5. what explains the screen stands under the table
  const scope = r.hints.find(h => h.id === 'repScope'), rule = r.hints.find(h => h.id === 'repRule');
  check('5 ' + P + 'the scope line and the sentence that says what a call is stand UNDER the table, the scope first',
    !!scope && !!rule && scope.foot && rule.foot && scope.underTable && rule.underTable && scope.top < rule.top && /^Wigo: /.test(scope.t), JSON.stringify([scope, rule]));
  check('5 ' + P + 'nothing but the pickers stands above the widgets while the figures are known', !r.hints.some(h => h.aboveTiles), JSON.stringify(r.hints.filter(h => h.aboveTiles)));
  check('5 ' + P + 'the lines under the table are inside the screen', r.hints.every(h => h.inside), JSON.stringify(r.hints.filter(h => !h.inside)));
  if (width === 390) {
    check('2 Majaribio is every portfolio dial: 11 (not the 12 dials of every kind), and under it the numbers they went to', r.kpis[NAMES[0]] === '11' && r.subs[NAMES[0]] === 'kwa namba 5', JSON.stringify([r.kpis, r.subs]));
    check('2 Simu is the customers talked to: 3, and under it Reached, 3 of the 5 portfolio numbers rung', r.kpis[NAMES[1]] === '3' && r.subs[NAMES[1]] === '60% walipatikana', JSON.stringify([r.kpis, r.subs]));
    check('3 the portfolio\'s share of the numbers rung is 5 of 6, and its talk time 1:21 of the 2:21 talked', r.kpis[NAMES[2]] === '83%' && r.subs[NAMES[2]] === 'namba 5 kati ya 6'
      && r.kpis[NAMES[3]] === '1:21' && r.subs[NAMES[3]] === '57% ya muda wote', JSON.stringify([r.kpis, r.subs]));
    check('3 one number outside the portfolio (17% of the numbers) and a minute of talk there (43% of the talk)', r.kpis[NAMES[4]] === '1' && r.subs[NAMES[4]] === '17% ya namba zote'
      && r.kpis[NAMES[5]] === '1:00' && r.subs[NAMES[5]] === '43% ya muda wote', JSON.stringify([r.kpis, r.subs]));
    const juma = r.rows.find(x => /^JUMA ISSA/.test(x[0])) || [];
    check('4 the officer\'s row: Simu 3 with the portfolio dials under it, COL 2 (not the 3 rung), REC 1 (not the 2 rung), one number outside the portfolio', juma[1] === '311 maj.' && juma[3] === '2' && juma[4] === '1' && juma[5] === '1', JSON.stringify(juma));
    check('4 the two list chips count the same customers: Expected 2 of the 3 numbers rung, Defaulter 1 of the 2', r.chips.length === 2 && r.chips[0] === 'Expected: 2 ' + DOT + ' 67% walipatikana' && r.chips[1] === 'Defaulter: 1 ' + DOT + ' 50% walipatikana', JSON.stringify(r.chips));
    const asha = r.rows.find(x => /^ASHA JUMA/.test(x[0])) || [];
    check('4 a leader who rang nobody is on the board at nought, not a dash', asha[1] === '00 maj.' && asha[3] === '0' && asha[4] === '0', JSON.stringify(asha));
    check('5 the rule is said with the minimum seconds, in the language chosen alone, and not in red', !!rule && !rule.red && /Simu = mteja uliyeongea naye/.test(rule.t) && /zaidi ya sekunde 5/.test(rule.t) && !/A call = /.test(rule.t) && /Majaribio = kila upigaji kwa namba za portfolio/.test(rule.t), JSON.stringify(rule));
    check('5 no red line where the figures are known', !r.hints.some(h => h.red), JSON.stringify(r.hints.filter(h => h.red)));
    check('5 the old sentence ("a call is one number per day however many times it was dialled") is not what this screen says any more', !r.hints.some(h => /A call is one number per day however many times it was dialled/.test(h.t)), '');
    // 12. the picture: the six widgets and the table, none of the explaining lines
    await page.evaluate(() => {
      const Orig = window.Image, src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
      window.__svg = '';
      window.Image = function(){ const im = new Orig(); Object.defineProperty(im, 'src', { configurable: true, get(){ return src.get.call(im); },
        set(v){ const s = String(v); if (s.indexOf('data:image/svg+xml') === 0) window.__svg = decodeURIComponent(s.slice(s.indexOf(',') + 1)); src.set.call(im, v); } }); return im; };
      window.saveJpgBlob_ = function(b, name){ window.__jpg = { size: b ? b.size : 0, name: name };
        const fr = new FileReader(); fr.onload = function(){ window.__jpgData = String(fr.result); }; fr.readAsDataURL(b); };
    });
    await page.click('#repJpg');
    await page.waitForFunction(() => !!window.__svg, null, { timeout: 6000 }).catch(() => {});
    await page.waitForFunction(() => !!window.__jpgData, null, { timeout: 4000 }).catch(() => {});   // the picture itself, when this browser can paint one: kept under SHOTS, never asserted on
    const pic = await page.evaluate(() => {
      // the picture's markup is everything after the two style blocks: the styles themselves name every class of the page
      const s = window.__svg || '', body = s.slice(s.lastIndexOf('</style>') + 8);
      const rootAt = s.indexOf('<foreignObject'), root = s.slice(rootAt, s.indexOf('<style>', rootAt));   // the drawing's own root: there is no body inside it, so the font is said on it
      return { made: !!s, body, root, font: getComputedStyle(document.body).fontFamily, jpg: window.__jpg || null, data: window.__jpgData || '' };
    });
    if (SHOTS && pic.data.indexOf('base64,') > 0) { fs.mkdirSync(SHOTS, { recursive: true }); fs.writeFileSync(path.join(SHOTS, 'ripoti-picture.jpg'), Buffer.from(pic.data.slice(pic.data.indexOf('base64,') + 7), 'base64')); }
    check('12 the picture holds the six widgets and the officers\' table', pic.made && NAMES.every(n => pic.body.indexOf(n) >= 0) && /class="otable/.test(pic.body) && /JUMA ISSA/.test(pic.body), pic.made ? pic.body.slice(0, 160) : 'no picture was built');
    check('12 the picture is drawn in the page\'s font, not the browser\'s serif', pic.made && /font-family:/.test(pic.root) && /Inter/.test(pic.font) && /Inter/.test(pic.root), JSON.stringify([pic.font, pic.root.slice(0, 200)]));
    check('12 and none of the explaining lines: no scope, no rule, no empty foot', pic.made && !/Wigo \/ Scope/.test(pic.body) && !/Simu = mteja/.test(pic.body) && !/class="rpfoot/.test(pic.body) && !/class="hint/.test(pic.body), '');
    // 6. the staff list OPENS by Simu, most customers talked to first (the owner, 22 Dec 2026); a press is the person's own choice
    //    (`r` is the screen as it opened, read above before anything was pressed)
    const arrows = h => h.map((x, i) => (x.indexOf(UP) >= 0 || x.indexOf(DOWN) >= 0) ? i : -1).filter(i => i >= 0);
    check('6 the staff list OPENS by Simu, most first: the arrow is on the Simu header and JUMA ISSA (3) stands above ASHA JUMA (0), not in the server\'s order by name',
      r.heads[1] === 'Simu ' + DOWN && /^JUMA ISSA/.test((r.rows[0] || [])[0] || '') && /^ASHA JUMA/.test((r.rows[1] || [])[0] || ''), JSON.stringify([r.heads, r.rows.map(x => x[0])]));
    check('6 and no other header carries an arrow', arrows(r.heads).join() === '1', JSON.stringify(r.heads));
    await page.click('.otable thead th[data-sort-key="pfCalls"]');
    await page.waitForTimeout(250);
    const s1 = await read(page);
    check('6 the first tap on Simu turns the open order round: fewest first, the arrow up', s1.heads[1] === 'Simu ' + UP && /^ASHA JUMA/.test((s1.rows[0] || [])[0] || ''), JSON.stringify([s1.heads, s1.rows.map(x => x[0])]));
    await page.click('.otable thead th[data-sort-key="pfCalls"]');
    await page.waitForTimeout(250);
    const s2 = await read(page);
    check('6 a second tap turns it back: most first, the arrow down', s2.heads[1] === 'Simu ' + DOWN && /^JUMA ISSA/.test((s2.rows[0] || [])[0] || ''), JSON.stringify([s2.heads, s2.rows.map(x => x[0])]));
    await page.click('.otable thead th[data-sort-key="name"]');
    await page.waitForTimeout(250);
    const s3 = await read(page);
    check('6 another column starts its own way (the name, A to Z) and the Simu header loses its arrow', s3.heads[0] === 'Afisa ' + UP && arrows(s3.heads).join() === '0' && /^ASHA JUMA/.test((s3.rows[0] || [])[0] || ''), JSON.stringify([s3.heads, s3.rows.map(x => x[0])]));
    // away and back: what was pressed in the earlier visit does not carry over, and the report is not asked for again (it is still within its cooldown)
    const asked0 = ASKED.api_callReport || 0;
    await page.click('#tabs button[data-v="today"]');
    await page.waitForTimeout(250);
    await page.click('#tabReports');
    await page.waitForFunction(() => !!document.querySelector('.otable'), null, { timeout: 9000 }).catch(() => {});
    await page.waitForTimeout(250);
    const s4 = await read(page);
    check('6 leaving the tab and coming back opens on Simu again, most first (a header pressed in the earlier visit does not stay)', s4.heads[1] === 'Simu ' + DOWN && arrows(s4.heads).join() === '1' && /^JUMA ISSA/.test((s4.rows[0] || [])[0] || ''), JSON.stringify([s4.heads, s4.rows.map(x => x[0])]));
    check('6 and coming back asked the server for nothing (the report is still within its cooldown: only the order was put back)', (ASKED.api_callReport || 0) === asked0, 'asked ' + asked0 + ' before, ' + (ASKED.api_callReport || 0) + ' after');
    await shot(page, 'ripoti-opens-by-simu.png');
    check('6 COL and REC sort by the customers talked to as well', await page.evaluate(() => !!document.querySelector('.otable thead th[data-sort-key="pfExpected"]') && !!document.querySelector('.otable thead th[data-sort-key="pfDefaulter"]') && !document.querySelector('.otable thead th[data-sort-key="calls"]')), '');
    // 7. the server does not know the spoken-to figures: what the page draws for the answer the server gives then
    await page.evaluate(() => {
      var d = S.repData; d.reachKnown = false; d.totals.pfCalls = null; d.totals.connected = null;
      d.users.forEach(function(u){ u.pfCalls = null; u.pfExpected = null; u.pfDefaulter = null; u.connected = null; });
      (d.byCategory || []).forEach(function(c){ c.connected = null; c.connectRatio = null; });
      d.ruleNotePf = 'Simu (wateja ulioongea nao): hesabu hii inahitaji db/RUN-ME-088 iendeshwe / Calls (customers talked to) need db/RUN-ME-088';
      drawReports();
    });
    await page.waitForTimeout(250);
    const u = await read(page);
    const ju = u.rows.find(x => /^JUMA ISSA/.test(x[0])) || [];
    check('7 not known is a dash on the widget, never a nought; Reached is not printed; the dials are still shown', u.kpis[NAMES[1]] === DASH && u.subs[NAMES[1]] === '' && u.kpis[NAMES[0]] === '11' && u.subs[NAMES[0]] === 'kwa namba 5', JSON.stringify([u.kpis, u.subs]));
    check('7 and the two figures of the first row still stand level', u.tiles.length === 6 && u.tiles[0].vTop === u.tiles[1].vTop && u.tiles[0].at.bottom === u.tiles[1].at.bottom, JSON.stringify(u.tiles.slice(0, 2).map(t => [t.vTop, t.at.bottom])));
    check('7 and a dash in the officer\'s cells, with the dials under it', ju[1] === DASH + '11 maj.' && ju[3] === DASH && ju[4] === DASH, JSON.stringify(ju));
    check('7 and a dash on the two list chips, with no percentage', u.chips.length === 2 && u.chips[0] === 'Expected: ' + DASH && u.chips[1] === 'Defaulter: ' + DASH, JSON.stringify(u.chips));
    check('7 the red line names the file and stands ABOVE the widgets', u.hints.some(h => h.red && h.aboveTiles && !h.foot && /RUN-ME-088/.test(h.t) && /Simu/.test(h.t)), JSON.stringify(u.hints.filter(h => h.red)));
    await shot(page, 'ripoti-not-known.png');
    // 11. the staff ID column is still to be added: what the page draws for the answer the server gives then
    await page.evaluate(() => {
      var d = S.repData; d.staffIdRule = false;
      d.namesNote = 'Majina ya HR: endesha db/RUN-ME-102-mark-staff-id-sign-ins.sql kwanza / HR names: run db/RUN-ME-102-mark-staff-id-sign-ins.sql first';
      drawReports();
    });
    await page.waitForTimeout(250);
    const w = await read(page);
    const todo = w.hints.find(h => h.id === 'repNames');
    check('11 the note that names the file still to be run stands ABOVE the widgets, not among the explanations', !!todo && todo.aboveTiles && !todo.foot && /RUN-ME-102/.test(todo.t), JSON.stringify(todo));
    check('11 and the scope and the rule stay under the table', w.hints.filter(h => h.foot).map(h => h.id).join('|') === 'repScope|repRule', JSON.stringify(w.hints.map(h => [h.id, h.foot])));
    // 13. the officers' average is not installed (db/RUN-ME-103): what the page draws for the line the server sends then
    await page.evaluate(() => {
      var d = S.repData;
      d.starsNote = 'Nyota za maafisa hazionekani bado: wastani wa maafisa wa leo haujawekwa kwenye hifadhidata (db/RUN-ME-103-officers-reach-today.sql). / Officers have no stars yet: the officers\' average for the day is not in the database yet (db/RUN-ME-103-officers-reach-today.sql).';
      drawReports();
    });
    await page.waitForTimeout(250);
    const z = await read(page);
    const sn = z.hints.find(h => h.id === 'repStars');
    check('13 the line that says the officers\' average is not installed stands ABOVE the widgets and names the file', !!sn && sn.aboveTiles && !sn.foot && /RUN-ME-103-officers-reach-today\.sql/.test(sn.t) && /Nyota za maafisa hazionekani bado/.test(sn.t) && !/Officers have no stars/.test(sn.t), JSON.stringify(sn));
    check('13 it is inside the screen, in the amber of something still to do (not the red of a figure that is wrong)', !!sn && sn.inside && !sn.red && sn.amber, JSON.stringify(sn));
    check('13 and the six widgets under it are whole', z.tiles.length === 6 && z.cut.length === 0 && !z.sideways, JSON.stringify(z.cut));
    await shot(page, 'ripoti-stars-note.png');
  }
  check('8 ' + P + 'no line of any widget is cut off', r.cut.length === 0, JSON.stringify(r.cut));
  check('8 ' + P + 'the page is not pushed sideways', !r.sideways, '');
  if (width >= 360) {
    check('8 ' + P + 'the report cannot be slid sideways: the body is no wider than the screen', r.fit.body[0] <= r.fit.body[1] + 1, JSON.stringify(r.fit));
    check('8 ' + P + 'the officers\' table is inside the screen, edge to edge, and needs no sliding of its own', !!r.fit.table && r.fit.table[0] >= 0 && r.fit.table[1] <= width && !!r.fit.wrap && r.fit.wrap[0] <= r.fit.wrap[1] + 1, JSON.stringify(r.fit));
  } else {
    check('8 ' + P + 'on a screen this narrow the table alone slides, inside its own box: the page body still does not', r.fit.body[0] <= r.fit.body[1] + 1 && !!r.fit.wrap && r.fit.wrap[0] > r.fit.wrap[1], JSON.stringify(r.fit));
  }
  check('8 ' + P + 'every officer\'s call button is whole, and still a full 44 px tap target', r.fit.btns >= 2 && r.fit.btnMin >= 44 && (width < 360 || r.fit.btnsOut === 0), JSON.stringify(r.fit));
  check('8 ' + P + 'six widgets and the seven columns of the table', r.tiles.length === 6 && r.heads.length === 8 && r.heads.slice(0, 7).map(h => h.replace(' ' + UP, '').replace(' ' + DOWN, '')).join('|') === 'Afisa|Simu|Muda|COL|REC|Nje ya pf|% pf', JSON.stringify([r.tiles.length, r.heads]));
  await ctx.close();
}
/* 10. WHO IS ON THE LIST (handbook Part 215): the people who signed in with their staff ID, under HR's name; nobody else by name.
   The book is changed under the page: HR corrects JUMA's spelling after he signed in (his registration keeps the old one); NEEMA signs in by staff ID and
   makes no call; and a registration from before the staff-ID sign-in, under a typed name, rings a customer. */
{
  db._dump('staff_registry').find(r => r.id === 'RP01/2026').name = 'JUMA ISSA MOHAMED';
  CLOCK = NOW + 61 * 1000;                                           // the report keeps its reading of the registry for a minute: HR's correction shows after it
  await callApi(db, 'api_callRegister', ['dN', '', '', '', '0712888888', 'KON123', 'RP02/2026'], NOW);
  db._dump('call_users').push({ user_id: 'Uold1', name: 'JINA LA KUANDIKA', team: 'KONGOWE', phone: '799000001', role: 'OFFICER', is_leader: false, active: true, device_id: 'dOld', staff_id: null, registered_at: new Date(NOW - 90 * 86400000).toISOString() });
  await callApi(db, 'api_callSync', ['dOld', [{ ts: T1 + 20000, dur: 40, dir: 'out', num: '0714000001' }]], NOW);
  const ctx = await browser.newContext({ viewport: { width: 360, height: 820 } });
  await signedInThisWeek(ctx);
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push('names: ' + String(e)));
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(9000);
  await page.goto(base + '/');
  await page.waitForFunction(() => !!document.getElementById('listQ') && typeof S === 'object' && !!S.user, null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(700);
  await page.click('#tabReports');
  await page.waitForFunction(() => !!document.querySelector('.otable'), null, { timeout: 9000 }).catch(() => {});
  await page.evaluate(([f, t]) => { S.repFrom = f; S.repTo = t; S.repData = null; renderReports(); }, [YESTERDAY, TODAY]);
  await page.waitForFunction(() => !!document.getElementById('repNames'), null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(600);
  const n = await page.evaluate(() => {
    const txt = e => (e ? e.textContent : '').replace(/\s+/g, ' ').trim();
    const note = document.getElementById('repNames'), rule = document.getElementById('repRule'), table = document.querySelector('.otable');
    const rows = [...document.querySelectorAll('.otable tbody tr')].map(tr => [...tr.children].map(td => txt(td)));
    const box = note ? note.getBoundingClientRect() : null;
    return { names: rows.map(r => r[0]), rows, note: txt(note), kids: note ? note.children.length : -1, inside: !!box && box.left >= 0 && box.right <= window.innerWidth + 1 && box.height > 0,
      foot: !!note && !!note.closest('.rpfoot'), underTable: !!box && !!table && box.top >= table.getBoundingClientRect().bottom - 1,
      afterRule: !!box && !!rule && box.top >= rule.getBoundingClientRect().bottom - 1,
      whole: document.body.textContent, sideways: document.documentElement.scrollWidth > window.innerWidth + 1, served: (window.S && S.repData && S.repData.namesNote) || '' };
  });
  await shot(page, 'ripoti-names-360.png');
  await shot(page, 'ripoti-names-360-foot.png', true);
  const starts = w => n.names.some(x => x.indexOf(w) === 0);
  check('10 an officer who signed in by staff ID is listed under the name HR holds TODAY, not the one his registration carries', starts('JUMA ISSA MOHAMED') && !n.names.some(x => /^JUMA ISSA(?! MOHAMED)/.test(x)), JSON.stringify(n.names));
  check('10 somebody who signed in by staff ID and made no call is on the list at nought', ((n.rows.find(r => r[0].indexOf('NEEMA PAUL') === 0) || [])[1] || '').indexOf('0') === 0, JSON.stringify(n.rows.find(r => r[0].indexOf('NEEMA PAUL') === 0)));
  check('10 nothing anybody typed is anywhere on the screen', !/A NAME SOMEBODY TYPED|JINA LA KUANDIKA/.test(n.whole), '');
  check('10 the calls of the registration with no staff ID are on ONE unnamed line', n.names.filter(x => x.indexOf('Usajili wa zamani') === 0 && !/Old registrations/.test(x)).length === 1, JSON.stringify(n.names));
  check('10 the leader is on the list under her access code\'s name, as before', starts('ASHA JUMA'), JSON.stringify(n.names));
  check('10 the server\'s note is on the screen, the half of the language chosen, word for word, as text', n.note.length > 40 && n.served.indexOf(n.note + ' / ') === 0 && /Usajili wa zamani/.test(n.note) && n.kids === 0, JSON.stringify([n.note, n.served, n.kids]));
  check('10 it stands under the table, after the sentence that says what a call is', n.foot && n.underTable && n.afterRule, JSON.stringify([n.foot, n.underTable, n.afterRule]));
  check('10 at 360 px the note is inside the screen and the page is not pushed sideways', n.inside && !n.sideways, JSON.stringify([n.inside, n.sideways]));
  await ctx.close();
}
check('9 no page error', errs.length === 0, errs.join(' | '));
} catch (e) { fail.push('the check itself stopped: ' + String((e && e.stack) || e).slice(0, 600)); }

await browser.close(); srv.close(); console.warn = warn;
for (const l of ok) console.log('  ok  ' + l);
for (const l of fail) console.log('FAIL  ' + l);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
