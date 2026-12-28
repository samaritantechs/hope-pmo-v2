/* THE ABNORMAL PAYMENTS TAB HAS TWO CALENDARS, FROM AND TO, YESTERDAY TO TODAY BY DEFAULT. The REAL public/app.html in a real browser, talking to the REAL
   portalApi over the repository's own fake database.

     "This (← Jana / Day before | Kesho / Day after → | Siku ya mwisho / Latest day | Wiki 2 zote / Whole fortnight) is so much at abnormals – just put 2
      start and end date calendars with default date of start from yesterday to todays date brother"     -- the owner, 29 Nov 2026 (handbook Part 171)

   (It replaced the check of the 25 Nov order, "Open Abnormal Payments panel with defaults at the two all weeks view, latest is an opt for user", Part 164:
   that tab had a day strip; this one has two calendars.)

   What it proves:

     1. the tab opens asking for a RANGE with both ends blank, and the server answers yesterday to today: the two calendars show those two days and the list is
        the flagged payments of those two days only;
     2. none of the old strip is on the page: no day-before / day-after buttons, no latest-day button, no whole-fortnight button, no single day box;
     3. changing the START asks the server (the end stays blank: today) and lists everything from that day;
     4. changing the END too narrows it, both calendars show what the server read;
     5. a START after the END is swapped by the server and the page SAYS so (and shows the two dates in the right order);
     6. a window longer than sixty days is cut and the page says so, and, because the payment book keeps two weeks, says what the book no longer holds
        (a short answer must never read as a quiet fortnight);
     7. clearing the calendars goes back to yesterday-to-today;
     8. no page error.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-abnormal-default.mjs

   CHROME overrides the browser path; APP_FILE runs it against another copy of the page (against the page as it stood before this change the first point is
   the one that fails: that tab had a day strip). SHOTS=<dir> saves a picture. Exit code 0 = everything passed. The dates are worked out from today, so it runs on
   any day. */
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

const eat = ms => new Date(ms + 3 * 3600 * 1000).toISOString().slice(0, 10);
const add = (k, n) => { const d = new Date(k + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const TODAY = eat(Date.now()), D1 = add(TODAY, -1), D3 = add(TODAY, -3), D5 = add(TODAY, -5);
// Flagged = not a whole multiple of 500. Today: one; yesterday: one; three days ago: two (and a clean one); five days ago: three (and a clean one).
const P = (id, day, amt, team = 'KONGOWE') => ({ id, team, amount_paid: amt, paid_at: day, transaction_id: 'TX' + id, ref_no: 'R' + id, customer_name: 'CUSTOMER ' + id, customer_no: '0700000000', payment_no: '0711111111', sender_name: 'SENDER ' + id });
const tables = () => ({
  teams: [{ team: 'KONGOWE', team_code: 'C-K', branch: null, zone: 'DAR', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null }],
  access_codes: [{ code: 'ADMIN1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['abnormal', 'settings'] }],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  roles: [], audit_log: [], abnormal_payments: [], followup_status: [], repayment_snapshots: [],
  received_payments: [P('9', TODAY, 1007), P('8', D1, 1006), P('1', D3, 1001), P('2', D3, 1002), P('3', D3, 3000), P('4', D5, 1003), P('5', D5, 1004), P('6', D5, 1005), P('7', D5, 2000)],
});
const ADMIN = { code: 'ADMIN1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['abnormal', 'settings'] };
const db = fakeDb(tables());
const ASKED = [];
const warn = console.warn; console.warn = () => {};

const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/' || u.pathname.startsWith('/app')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(APP); return; }
  if (u.pathname === '/api/me') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, build: null })); return; }
  if (u.pathname === '/api/portal') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', async () => {
      const { fn, args } = JSON.parse(b || '{}');
      let out;
      try { if (fn === 'abnormal') ASKED.push(args || {}); out = fn === 'abnormal' ? await portalApi(db, ADMIN, fn, args || {}) : { rows: [] }; }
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
const state = pg => pg.evaluate(() => {
  const t = e => (e.textContent || '').replace(/\s+/g, ' ').trim();
  return { from: (document.getElementById('abnFrom') || {}).value, to: (document.getElementById('abnTo') || {}).value,
    calendars: document.querySelectorAll('#view input[type=date]').length,
    strip: !!document.querySelector('[data-abn-step],[data-abn-set],#abnDate'),
    rows: document.querySelectorAll('#view table tbody tr:not(.totrow)').length,   // the total row by its class: its name follows the language switch (handbook Part 338)
    flagged: ((document.querySelector('#view .kpis .kpi .v') || {}).textContent || '').trim(),
    notes: [...document.querySelectorAll('#view .note')].map(t) };
});
/** Waits until the page's answer is the one for the dates (the calendars show what the SERVER read). */
const until = (pg, from, to) => pg.waitForFunction(([f, t]) => { const a = document.getElementById('abnFrom'), b = document.getElementById('abnTo'); return !!a && !!b && a.value === f && b.value === t; }, [from, to], { timeout: 8000 }).then(() => true, () => false);
const setDate = (pg, id, v) => pg.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]);

try {
const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
page.on('pageerror', e => errs.push(String(e)));
page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
page.on('dialog', d => d.accept());
page.setDefaultTimeout(8000);
await page.goto(base + '/');
await page.evaluate(m => { S.code = 'ADM'; start(m); }, { name: ADMIN.name, role: ADMIN.role, teams: ADMIN.teams, teamCount: null, tabs: ADMIN.tabs, can: { dashboard: true, upload: false, admin: true }, ui: UI });
await page.waitForTimeout(300);
await page.evaluate(() => go('abnormal', {}));
// ---- 1. the first open: yesterday to today
let got = await until(page, D1, TODAY);
await page.waitForTimeout(250);
let st = await state(page);
check('1 the tab opens asking for a RANGE with both ends blank (the server owns "yesterday")', ASKED[0] && ASKED[0].range === true && ASKED[0].from === '' && ASKED[0].to === '', JSON.stringify(ASKED[0]));
check('1 the two calendars show yesterday and today, as the server read them', got && st.from === D1 && st.to === TODAY && st.calendars === 2, JSON.stringify(st));
check('1 the list is the flagged payments of those two days only (one yesterday, one today)', st.rows === 2 && st.flagged === '2', JSON.stringify(st));
check('2 none of the old strip is on the page: no day buttons, no latest-day or whole-fortnight button, no single day box', st.strip === false, JSON.stringify(st));
if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, 'abnormal-two-calendars.png') }); }
// ---- 3. the start moves; the end stays today
await setDate(page, 'abnFrom', D5);
got = await until(page, D5, TODAY);
await page.waitForTimeout(250);
st = await state(page);
check('3 changing the START asks the server for it (the end still blank: today)', ASKED[ASKED.length - 1].from === D5 && ASKED[ASKED.length - 1].to === '' && got, JSON.stringify(ASKED[ASKED.length - 1]));
check('3 everything from that day on is listed: three from five days ago, two from three days ago, yesterday\'s, today\'s', st.rows === 7 && st.flagged === '7', JSON.stringify(st));
// ---- 4. the end moves too
await setDate(page, 'abnTo', D3);
got = await until(page, D5, D3);
await page.waitForTimeout(250);
st = await state(page);
check('4 changing the END too: both dates are asked for and the list narrows to those days (three and two)', ASKED[ASKED.length - 1].from === D5 && ASKED[ASKED.length - 1].to === D3 && got && st.rows === 5, JSON.stringify([ASKED[ASKED.length - 1], st]));
check('4 nothing is said about a window that was fine', !st.notes.some(n => /swapped|zimebadilishwa|60 days|siku 60|Payments are kept/.test(n)), JSON.stringify(st.notes));
// ---- 5. a start after the end is swapped, and said
await setDate(page, 'abnFrom', D1);                 // from yesterday... to three days ago
got = await until(page, D3, D1);
await page.waitForTimeout(250);
st = await state(page);
check('5 a start after the end is swapped by the server: the calendars show the right order', got && st.from === D3 && st.to === D1, JSON.stringify(st));
check('5 and the page SAYS it swapped them (in both languages)', st.notes.some(n => /zimebadilishwa/.test(n) && /swapped/.test(n)), JSON.stringify(st.notes));
check('5 the list is those two days: three days ago (two), yesterday (one)', st.rows === 3, JSON.stringify(st));
// ---- 6. a window longer than sixty days is cut and said; what the book no longer holds is said
await setDate(page, 'abnTo', '');                   // the end back to blank (today): wait for the page to draw it before the next change
await until(page, D1, TODAY);
await setDate(page, 'abnFrom', add(TODAY, -100));
got = await until(page, add(TODAY, -59), TODAY);
await page.waitForTimeout(250);
st = await state(page);
check('6 a hundred days is cut to sixty (counting both ends), ending today, and the calendars show the cut', got && st.from === add(TODAY, -59) && st.to === TODAY, JSON.stringify(st));
check('6 the cut is SAID', st.notes.some(n => /siku 60/.test(n) && /60 days/.test(n)), JSON.stringify(st.notes));
check('6 and so is what the payment book no longer holds (it keeps this week and last week only): a short answer never reads as a quiet fortnight', st.notes.some(n => /Payments are kept for this week and last week only/.test(n)), JSON.stringify(st.notes));
check('6 the payments the book does hold are all listed (seven flagged)', st.flagged === '7', JSON.stringify(st));
if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'abnormal-two-calendars-cut.png') });
// ---- 7. clearing the calendars goes back to yesterday-to-today
await setDate(page, 'abnFrom', '');
got = await until(page, D1, TODAY);
await page.waitForTimeout(250);
st = await state(page);
check('7 clearing the start goes back to yesterday-to-today and the first list', got && st.rows === 2 && ASKED[ASKED.length - 1].from === '' && ASKED[ASKED.length - 1].to === '', JSON.stringify([ASKED[ASKED.length - 1], st]));
await page.close();
} catch (e) { fail.push('the check stopped: ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); }

check('8 no page error', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close(); srv.close(); console.warn = warn;
if (process.env.VERBOSE) for (const o of ok) console.log('ok    ' + o);
for (const f of fail) console.log('FAIL  ' + f);
console.log(`${ok.length} passed, ${fail.length} failed`);
process.exit(fail.length ? 1 : 0);
