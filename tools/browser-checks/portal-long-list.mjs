/* A LONG LIST ON THE PORTAL ANSWERS FIRST AND FILLS IN AFTER (handbook Part 373). The REAL public/app.html in a real browser, with a stub server that hands the
   Defaulters Followup tab 1,500 made-up customers.

     "then the app is heavy i dont knpw wether its postgress or anything else please checkup throuout"   -- the owner, 2 Jan 2027

   The whole table was built and laid out before the screen answered: at 12,000 rows about half a minute on a slowed computer, and again at every sort and every
   letter typed in the search box. Now the first 300 rows go in at once with the totals, and the rest together after a short quiet.

   What it proves:

     1. the screen answers with 300 rows and the totals of all of them;
     2. every row arrives, once each and in order, above the repeated headers and the total row;
     3. a row that arrived later opens on a tap, and its tick (on a screen with ticks) is kept;
     4. Excel has every row at once (it reads the rows, not the screen), and the JPG finishes the drawing before it photographs;
     5. a sort keeps the reader's place far down the list, and so does a redraw nobody asked to keep it (a quiet refresh): the rows up to it exist before it scrolls;
     6. typing in the search box draws the whole list once, after the typing stops, and shows only what matches, once each;
     7. no error on the page.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-long-list.mjs

   APP_FILE runs it against another copy of app.html (on the page as it was, the first check fails: all 1,500 rows are drawn before the screen answers), CHROME
   overrides the browser path. Exit code 0 = everything passed. */
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const APP = fs.readFileSync(process.env.APP_FILE || path.join(ROOT, 'public/app.html'), 'utf8');
const N = 1500;
const NAMES = ['AMINA', 'PILI', 'JUMA', 'ASHA', 'HAMISI', 'NEEMA', 'SALUM', 'REHEMA', 'BAKARI', 'ZAINABU'];
const row = i => ({ branch: 'TAWI', team: 'TIMU', ref: String(6000000 + i), full_name: NAMES[i % 10] + ' MFANO ' + i, contact: '0700' + String(100000 + i), new_no: '', guarantor_name: 'MDHAMINI MFANO',
  guarantor_contact: '', disb_date: '2026-06-05', last_trans: '2026-12-01', ds: '3-6', dc: i % 7, rejesho: 12000, arrears: 1000 + i, recovered: i % 5 ? 0 : 500, status: 'Default',
  fu_status: '', promise_date: '', last_comment: '', comment_by: '', comment_at: '' });
const ROWS = Array.from({ length: N }, (_, i) => row(i));
const ARREARS = ROWS.reduce((s, r) => s + r.arrears, 0);
const ME = { name: 'THE ADMIN', role: 'ADMIN', teams: null, teamCount: null, tabs: ['dashboard', 'followup'], can: { dashboard: true, upload: true, admin: true },
  ui: { presentSeconds: 30, refreshSeconds: 600, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 } };

const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/' || u.pathname.startsWith('/app')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(APP); return; }
  if (u.pathname.startsWith('/mod/')) { const f = path.join(ROOT, 'public', u.pathname.split('?')[0]); if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(fs.readFileSync(f)); return; } }
  if (u.pathname === '/api/me') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, build: null })); return; }
  if (u.pathname === '/api/portal') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', () => {
      const { fn } = JSON.parse(b || '{}');
      const out = fn === 'followup' ? { ok: true, rows: ROWS, count: N, arrears: ARREARS, recovered: 0, months: [] } : { ok: true, rows: [], items: [] };
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out));
    });
    return;
  }
  res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{}');
});
await new Promise(r => srv.listen(0, r));
const base = 'http://127.0.0.1:' + srv.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (cond || !extra ? '' : ' -- ' + extra));

const drawn = page => page.evaluate(() => {
  const trs = [...document.querySelectorAll('#mainCard tbody tr')], data = trs.filter(t => t.hasAttribute('data-i'));
  const tail = trs.slice(data.length).map(t => t.className);
  return { n: data.length, inOrder: data.every((t, i) => +t.getAttribute('data-i') === i), distinct: new Set(data.map(t => t.querySelector('td:nth-child(4)').textContent)).size,
    tail, totals: ((document.querySelector('#mainCard tr.totrow') || {}).textContent || '') };
});
const whole = page => page.waitForFunction(n => document.querySelectorAll('#mainCard tbody tr[data-i]').length === n, N, { timeout: 30000 });

try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  page.on('pageerror', e => errs.push(String(e)));
  await page.goto(base + '/');
  await page.evaluate(m => { S.code = 'ADM'; start(m); }, ME);
  await page.waitForTimeout(400);
  // the first paint: measured in the page itself, before the quiet is over
  const first = await page.evaluate(() => new Promise(done => {
    go('followup');
    const t0 = Date.now();
    (function look() {
      const n = document.querySelectorAll('#mainCard tbody tr[data-i]').length;
      if (n) return done({ n, ms: Date.now() - t0, totals: (document.querySelector('#mainCard tr.totrow') || {}).textContent || '' });
      setTimeout(look, 5);
    })();
  }));
  const money = ARREARS.toLocaleString('en-US');
  check('the screen answers with the first 300 rows and the totals of all of them', first.n === 300 && first.totals.includes(money), JSON.stringify({ n: first.n, want: money, totals: first.totals.slice(0, 200) }));
  await whole(page);
  const all = await drawn(page);
  check('every row arrives, once each and in order, above the repeated headers and the total row', all.n === N && all.inOrder && all.distinct === N && all.tail.join() === 'hdr2,totrow' && all.totals.includes(money), JSON.stringify({ ...all, totals: '' }));

  await page.click('#mainCard tbody tr[data-i="1400"] td:nth-child(5)');
  const opened = await page.waitForFunction(() => /REF 6001400/.test((document.querySelector('#drawer') || document.body).textContent), null, { timeout: 5000 }).then(() => true, () => false);
  check('a row that arrived later opens its card on a tap', opened);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { if (typeof closeDrawer === 'function') closeDrawer(); });

  const ticks = await page.evaluate(async () => {
    S.pickKey = 'ref'; S.pick = {}; paint(true);
    await new Promise(r => setTimeout(r, 1200));
    const cb = document.querySelector('#mainCard tbody tr[data-i="1300"] input[data-pick]');
    if (cb) cb.click();
    const r = { has: !!cb, picked: Object.keys(S.pick), drawer: !!document.querySelector('#drawer.on, #drawer.open') };
    S.pickKey = ''; S.pick = {}; paint(true);
    return r;
  });
  check('a tick on a row that arrived later is kept, and does not open the row', ticks.has && ticks.picked.join() === '6001300' && !ticks.drawer, JSON.stringify(ticks));

  await page.evaluate(() => { document.querySelector('.body').scrollTop = 0; window.scrollTo(0, 0); });   // opening the late row scrolled down to it
  const xls = await page.evaluate(async () => {
    let got = null; const real = window.download; window.download = b => { got = b; };
    paint(true); exportXls(); window.download = real;
    const text = got ? await got.text() : '';
    return { rows: (text.match(/<tr>/g) || []).length, drawnNow: document.querySelectorAll('#mainCard tbody tr[data-i]').length };
  });
  check('Excel has every row at once, drawn or not', xls.rows >= N && xls.drawnNow === 300, JSON.stringify(xls));

  const jpg = await page.evaluate(() => {
    paint(true);
    const before = document.querySelectorAll('#mainCard tbody tr[data-i]').length;
    try { saveJpg(document.getElementById('mainCard')); } catch (e) {}
    return { before, after: document.querySelectorAll('#mainCard tbody tr[data-i]').length };
  });
  check('the JPG finishes the drawing before it photographs the list', jpg.before === 300 && jpg.after === N, JSON.stringify(jpg));

  await page.evaluate(() => { document.querySelector('.body').scrollTop = 30000; });
  const place = await page.evaluate(() => {
    const y = document.querySelector('.body').scrollTop;
    document.querySelector('#mainCard th[data-sort="ref"]').click();      // newest first: a re-sort of the same list
    return { y, now: document.querySelector('.body').scrollTop, n: document.querySelectorAll('#mainCard tbody tr[data-i]').length };
  });
  check('a sort keeps the reader\'s place far down the list', place.y > 10000 && place.now === place.y && place.n === N, JSON.stringify(place));

  const quiet = await page.evaluate(() => {
    document.querySelector('.body').scrollTop = 30000;
    const y = document.querySelector('.body').scrollTop;
    paint();                                                              // not asked to keep the place: a quiet refresh under the reader
    return { y, now: document.querySelector('.body').scrollTop, n: document.querySelectorAll('#mainCard tbody tr[data-i]').length };
  });
  check('and so does a redraw that was not asked to (a quiet refresh under the reader)', quiet.y > 10000 && quiet.now === quiet.y && quiet.n === N, JSON.stringify(quiet));

  await page.evaluate(() => { document.querySelector('.body').scrollTop = 0; window.__draws = 0; const all = window.tblAll_; window.tblAll_ = function () { window.__draws++; return all.apply(this, arguments); }; });
  await page.click('#tblQ');
  await page.keyboard.type('mfano', { delay: 60 });
  await page.waitForFunction(() => S.q === 'mfano');
  await whole(page);
  const typed = await page.evaluate(() => ({ draws: window.__draws, focused: document.activeElement && document.activeElement.id }));
  check('typing draws the whole list once, after the typing stops, and the box keeps the caret', typed.draws === 1 && typed.focused === 'tblQ', JSON.stringify(typed));

  await page.fill('#tblQ', '');
  await page.keyboard.type('ZAINABU', { delay: 60 });
  await page.waitForTimeout(1500);
  const z = await page.evaluate(() => { const data = [...document.querySelectorAll('#mainCard tbody tr[data-i]')];
    return { n: data.length, names: data.every(t => /ZAINABU/.test(t.textContent)), distinct: new Set(data.map(t => t.querySelector('td:nth-child(4)').textContent)).size }; });
  check('a search shows what matches, once each, and nothing from the search before', z.n === N / 10 && z.names && z.distinct === N / 10, JSON.stringify(z));
  await page.close();
} catch (e) { fail.push('the run stopped: ' + String((e && e.message) || e).split('\n')[0].slice(0, 220)); }

check('no error was thrown on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
srv.close();
for (const s of ok) console.log('ok   ' + s);
for (const s of fail) console.log('FAIL ' + s);
console.log(ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
