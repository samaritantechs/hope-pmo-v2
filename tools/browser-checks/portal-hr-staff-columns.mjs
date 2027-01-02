/* HR STAFF DATA, THE START DATE HEADER AND THE S/N COLUMN, IN A REAL BROWSER: the REAL public/app.html and public/mod/advance.js against the REAL
   server (server.js with every real handler of api/) over the repository's own fake database.

     "At HR Staff Data: Tarehe ya kuanza / startdte just call it start date, the sn column width isn't autofit leading to some rows height being huge"
        -- the owner, 19 Dec 2026 (handbook Part 246)

   What it proves, on a list of 1,300 staff (so the S/N runs to four digits) at a laptop's width:

     1. THE HEADER: the registration-date column reads "Start date" and nothing else (no Swahili half in front of it);
     2. THE S/N NEVER BREAKS: every S/N cell of the list, header and body, is on ONE line, whatever its number (the core's S.fit lets a cell break anywhere,
        and a column of width 1% then shrinks to one character: a four-digit number stood four lines tall and made its whole row tall);
     3. NO ROW IS TALLER THAN ITS OWN CONTENT NEEDS: the tallest body row is no taller than three lines of the list's own text;
     4. THE REST OF THE LIST STILL FITS: the table does not slide the page sideways at that width, and a phone's width still draws (the page does not scroll
        sideways there either) with its S/N whole;
     5. ANOTHER S.fit LIST (the Hope Ai tab's, which asks for "words") keeps its own S/N whole too;
     6. no page error anywhere.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-hr-staff-columns.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures; APP_FILE and MOD_DIR run it on another copy of the page and its modules (how the check
   is seen red on the page as it was). Exit code 0 = everything passed. Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));

const ZONES = ['DAR CENTER', 'LAKE COAST', 'NORTH', 'SOUTH WEST'];
/* Twenty-four made-up chats of today, so that the Hope Ai list (the other list that sets S.fit) has rows with two-digit numbers too. */
const TODAY = new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);
const chats = [];
for (let i = 1; i <= 24; i++) {
  chats.push({ id: 'c' + String(i).padStart(5, '0'), created_at: TODAY + 'T05:' + String(10 + (i % 40)).padStart(2, '0') + ':00Z', day: TODAY, source: 'portal', user_key: 'k-' + i,
    user_name: 'PERSON ' + i, role: 'MANAGER', teams: 'KONGOWE', zone: 'DAR CENTER', lang: 'sw', thread: 'k-' + i + ':' + TODAY, mode: 'ai', faq_id: null,
    question: 'Swali la majaribio namba ' + i + ' kuhusu simu za portfolio', answer: 'Jibu fupi.', tokens_in: 1500, tokens_out: 40, cache_read: 1200, ms: 900, behind: i % 2 === 0, note: null });
}
const TEAMS = ['KONGOWE', 'BUNDA', 'TEMEKE', 'CHAMWINO', 'HIMO', 'LINDI'];
const staff = [];
for (let i = 1; i <= 1300; i++) {
  const n = String(i).padStart(4, '0');
  staff.push({
    id: 'AB' + (i % 7) + '/' + n + '/2026', reg_date: '2026-0' + (1 + (i % 9)) + '-1' + (i % 9), name: 'STAFFA' + n + ' MWANAKOMBO' + (i % 13) + ' JUMANNE',
    phone: '07' + String(10000000 + i * 37).slice(0, 8), phone2: null, role: 'Field Officer - ' + TEAMS[i % TEAMS.length], residence: null,
    bank: i % 3 ? 'CRDB' : 'NMB', account: String(15000000000 + i * 7919), zone: ZONES[i % ZONES.length], nida: null, birth_date: '1990-0' + (1 + (i % 9)) + '-2' + (i % 8),
    status: i % 11 ? 'Active' : 'Inactive',
  });
}
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: TEAMS.map((t, i) => ({ team: t, zone: ZONES[i % ZONES.length], gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, team_code: 'TC' + i })),
  access_codes: [{ code: 'ADM1', name: 'DAUDI A', role: 'ADMIN', teams: [], tabs: [], supervisor: null }],
  roles: [{ role: 'ADMIN', tabs: [] }],
  staff_registry: staff, audit_log: [], claudian_chats: chats,
  call_users: [], call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [],
  received_payments: [], complaints: [], customer_locations: [], hints: [], performance_records: [], team_holders: [],
});
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
/* The page and its modules may be another copy (APP_FILE / MOD_DIR), so the check can be seen red on the page as it was. */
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
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 500) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = async (page, name) => {
  if (!process.env.SHOTS) return;
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(process.env.SHOTS, name), fullPage: false });
};
async function pageOf(ctx, label) {
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.setDefaultTimeout(20000);
  return page;
}
async function signInTo(page, view, waitFor) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', 'ADM1');
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.evaluate(v => go(v), view);
  await page.waitForSelector(waitFor);
}
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 220)); } };

/** What the list looks like: the headers, and for every S/N cell how many lines its text takes (one Range over the text node) and how tall its row is. */
const listOf = page => page.evaluate(() => {
  const t = Array.prototype.slice.call(document.querySelectorAll('#view table')).sort((a, b) => b.querySelectorAll('tbody tr').length - a.querySelectorAll('tbody tr').length)[0];
  const heads = Array.prototype.map.call(t.querySelectorAll('thead th'), th => th.textContent.trim());
  const lines = el => { const r = document.createRange(); r.selectNodeContents(el); return Math.max(1, new Set(Array.prototype.map.call(r.getClientRects(), q => Math.round(q.top))).size); };
  const snHead = t.querySelector('thead th.sn');
  const body = Array.prototype.slice.call(t.querySelectorAll('tbody tr:not(.totrow)'));
  const sn = body.map(tr => ({ n: tr.querySelector('td.sn').textContent.trim(), lines: lines(tr.querySelector('td.sn')), h: tr.getBoundingClientRect().height }));
  const sc = document.querySelector('#body') || document.scrollingElement;
  return { heads, snHeadLines: lines(snHead), snHeadW: snHead.getBoundingClientRect().width, rows: sn.length,
    broken: sn.filter(x => x.lines > 1).length, brokenSample: sn.filter(x => x.lines > 1).slice(0, 3).map(x => x.n), tallest: Math.max.apply(null, sn.map(x => x.h)),
    median: sn.map(x => x.h).sort((a, b) => a - b)[Math.floor(sn.length / 2)], tableW: t.getBoundingClientRect().width, cardW: t.parentElement.getBoundingClientRect().width,
    pageSlides: sc.scrollWidth > sc.clientWidth + 1, docSlides: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    snW: body.length ? body[body.length - 1].querySelector('td.sn').getBoundingClientRect().width : 0, lineH: parseFloat(getComputedStyle(body[0].querySelector('td')).lineHeight) || 16 };
});

let ctx, page;

/* ---------------------------------------------------------------------------------------------- 1 to 4. the HR staff list at a laptop's width */
await section('1. the list', async () => {
  ctx = await browser.newContext({ viewport: { width: 1366, height: 800 } });
  page = await pageOf(ctx, 'laptop');
  await signInTo(page, 'advstaff', '#mainCard tbody tr, #view tbody tr');
  await page.evaluate(() => tableFinish_());   // a long list draws its rest as the reader nears it: ask for all of it
  await page.waitForFunction(() => document.querySelectorAll('#view tbody tr').length > 1000);
  const s = await listOf(page);
  check('1a. the registration-date column reads Start date, and only that', s.heads.indexOf('Start date') > -1 && !s.heads.some(h => /Tarehe ya kuanza/i.test(h)), JSON.stringify(s.heads));
  check('2a. the list is long enough to have four-digit numbers (the S/N runs past 1,000)', s.rows >= 1300, s.rows);
  check('2b. every S/N cell of the body is on ONE line, whatever its number', s.broken === 0, s.broken + ' broken, for example ' + s.brokenSample.join(', '));
  check('2c. the S/N header is on one line too', s.snHeadLines === 1, s.snHeadLines);
  check('2d. the S/N column is as wide as its numbers and no wider (a four-digit number at 11.5 px is about 30 px: under 60)', s.snW >= 20 && s.snW < 60, s.snW);
  check('3a. no row is taller than the usual row by more than half a line: the row numbers no longer make rows huge', s.tallest <= s.median + s.lineH / 2, 'tallest ' + s.tallest + ' px, median ' + s.median + ' px, line ' + s.lineH);
  check('4a. the table fits the card (nothing slides the page sideways)', !s.pageSlides && !s.docSlides && s.tableW <= s.cardW + 1, JSON.stringify({ tableW: s.tableW, cardW: s.cardW, pageSlides: s.pageSlides }));
  await shot(page, 'hr-staff-1-laptop.png');
  /* A SHORT list: the search narrows the 1,300 to nine rows, so every number is one digit and the column has nothing wide to lean on: the header must stay whole there too. */
  await page.fill('.tblsearch input', 'STAFFA000');
  await page.waitForFunction(() => document.querySelectorAll('#view tbody tr:not(.totrow)').length === 9);
  const t = await listOf(page);
  check('2e. in a short list (nine rows, one-digit numbers) the S/N header and the numbers are whole', t.rows === 9 && t.snHeadLines === 1 && t.broken === 0, JSON.stringify({ rows: t.rows, header: t.snHeadLines, broken: t.broken, headW: t.snHeadW }));
  await shot(page, 'hr-staff-1b-short.png');
});

await section('4. a phone\'s width', async () => {
  const c2 = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const p2 = await pageOf(c2, 'phone');
  await signInTo(p2, 'advstaff', '#view tbody tr');
  await p2.evaluate(() => tableFinish_());
  await p2.waitForFunction(() => document.querySelectorAll('#view tbody tr').length > 1000);
  const s = await listOf(p2);
  check('4b. at a phone\'s width the S/N is still whole on every row', s.broken === 0 && s.snHeadLines === 1, s.broken + ' broken, header lines ' + s.snHeadLines);
  check('4c. and the page itself does not slide sideways (the list scrolls in its own box)', !s.docSlides, JSON.stringify({ docSlides: s.docSlides }));
  await shot(p2, 'hr-staff-2-phone.png');
  await c2.close();
});

await section('5. another fit list', async () => {
  const c3 = await browser.newContext({ viewport: { width: 1366, height: 800 } });
  const p3 = await pageOf(c3, 'hopeai');
  await signInTo(p3, 'hopeai', '#view table tbody tr');
  const s = await listOf(p3);
  check('5a. the Hope Ai list (24 chats) keeps its S/N whole too, header and rows', s.rows >= 20 && s.broken === 0 && s.snHeadLines === 1, JSON.stringify({ rows: s.rows, broken: s.broken, header: s.snHeadLines }));
  await shot(p3, 'hr-staff-3-hopeai.png');
  await c3.close();
});

check('6. no page error anywhere', errs.length === 0, errs.slice(0, 3).join(' ; '));

await browser.close();
server.close();
console.log(ok.map(x => '  PASS ' + x).join('\n'));
if (fail.length) console.log(fail.map(x => '  FAIL ' + x).join('\n'));
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
