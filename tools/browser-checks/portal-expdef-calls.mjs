/* Drives the REAL public/app.html in a real browser, against a stub /api/portal whose answers are the REAL server's (the same made-up fixture
   is run through portalApi first), to prove that the Expected Defaulters report counts reachability on screen (handbook Part 312):

     "yes change it, same as Ripoti or pmo calls in presentation / We count reachability bro" and "You may put portifolio dials as
     majaribio / Reached is the no of calls / On customers, guarantor and ana no nyingine" -- the owner, 23 Dec 2026

   * the three boards: Calls, then Majaribio, then Talk; the total row; the line under the boards in both languages with the seconds;
   * a leader's card: the KPI ("... majaribio / dials ... wateja waliopatikana / customers reached ..."), Calls and Majaribio for each
     customer, the day tab, and no sideways scroll of the page on a phone width.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-expdef-calls.mjs

   CHROME overrides the browser path. SHOTS=<dir> also saves a picture of each screen there. Exit code 0 = everything passed. */
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : '/opt/pw-browsers/chromium-1194/chrome-linux/chrome');
const SHOTS = process.env.SHOTS || '';
const APP = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { portalApi } = await import(path.join(ROOT, 'api/_lib/portal-core.js'));
const { USER_TABS } = await import(path.join(ROOT, 'api/_lib/auth.js'));

const NOW = Date.parse('2026-07-24T09:00:00Z');                 // a Friday
const TODAY = '2026-07-24';
const snaps = [];
for (let i = 1; i <= 6; i++) {
  const base = { ref: 'R' + i, full_name: 'CUSTOMER ' + i, contact: '071200000' + i, guarantor_contact: '061200000' + i, team: 'T1', status: 'Defaulter', days_elapsed: 4,
    disb_date: '2026-07-17', ds: '3-6', dc: 3, weekday: 'FRI', snapshot_date: TODAY };
  snaps.push({ ...base, arrears: 1000 * i, snapshot_type: 'initial', upload_batch: 'bi', created_at: TODAY + 'T04:00:00Z' });
  snaps.push({ ...base, arrears: 900 * i, snapshot_type: 'current', upload_batch: 'bc', created_at: TODAY + 'T08:00:00Z' });
}
let n = 0;
const call = (phone, duration, ref) => ({ id: 'c' + (++n), user_id: 'u1', officer: 'GINA G', team: 'T1', category: 'DEFAULTER', phone, ref: ref || null, call_date: TODAY, duration, outcome: 'CONNECTED', portfolio: true });
const tables = {
  teams: [{ team: 'T1', team_code: 'T1CODE', opm: 'OPM O', gmo: 'GINA G', manager: 'MARY M', bike: 'BIKE B' }],
  access_codes: [], roles: [], settings: [{ key: 'ASSIGN_ACTIVE', value: 'GMO' }, { key: 'ASSIGN_EXPIRED', value: 'GMO' }, { key: 'ASSIGN_CHRONIC', value: 'GMO' }],
  repayment_snapshots: [], defaulter_snapshots: snaps, followup_status: [], followup_comments: [],
  call_users: [{ user_id: 'u1', name: 'GINA G', team: 'T1', role: 'GMO', phone: '0700000001' }],
  call_logs: [
    call('0712000001', 0, 'R1'), call('0712000001', 3, 'R1'), call('0712000001', 60, 'R1'),   // one call, three tries
    call('0612000002', 40, 'R2'),                                                              // the guarantor: one call
    call('0712000003', 0, 'R3'), call('0712000003', 0, 'R3'),                                  // rung twice, never talked to
    call('0712000004', 200, 'R4'),
  ],
  loans: [], received_payments: [] };
const user = { name: 'GINA G', role: 'GMO', teams: ['T1'], tabs: USER_TABS.slice() };
const answers = {
  day: await portalApi(fakeDb(tables), user, 'expdfReport', { period: 'day' }, NOW),
  week: await portalApi(fakeDb(tables), user, 'expdfReport', { period: 'week' }, NOW),
  card: await portalApi(fakeDb(tables), user, 'expdfLeader', { role: 'GMO', leader: 'GINA G', period: 'day' }, NOW),
  cardWeek: await portalApi(fakeDb(tables), user, 'expdfLeader', { role: 'GMO', leader: 'GINA G', period: 'week' }, NOW),
};

function answer(fn, args) {
  if (fn === 'expdfReport') return answers[args && args.period === 'week' ? 'week' : 'day'];
  if (fn === 'expdfLeader') return answers[args && args.period === 'week' ? 'cardWeek' : 'card'];
  if (fn === 'notifications') return { ok: true, unseen: 0, seenAt: '', items: [] };
  if (fn === 'dashboardFull') return { ok: true, kpis: {}, teams: [], weekdays: [], pipeline: {}, totals: {}, recovery: {}, legal: {} };
  if (fn === 'officerBoards') return { ok: true, boards: [] };
  return { ok: true, rows: [] };
}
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
    req.on('end', () => { const { fn, args } = JSON.parse(b || '{}'); res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(answer(fn, args && args[0] !== undefined ? args[0] : args))); });
    return;
  }
  res.writeHead(404); res.end('');
});
await new Promise(r => srv.listen(0, r));
const base = 'http://127.0.0.1:' + srv.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + extra : ''));
const shot = async (page, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + '.png') }); } };

for (const [viewport, label] of [[{ width: 1366, height: 900 }, 'laptop'], [{ width: 390, height: 800 }, 'phone']]) {
  const page = await browser.newPage({ viewport });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|status of 404|ERR_FAILED|brand/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.goto(base + '/');
  await page.evaluate(u => { S.code = 'X1'; start(u); }, { ...user, teamCount: 1, tabs: ['dashboard', 'expdfrep'], ui: { presentSeconds: 30, refreshSeconds: 20, hintIntervalSeconds: 600, hintLifetimeSeconds: 12 } });
  await page.waitForTimeout(400);
  await page.evaluate(() => go('expdfrep'));
  await page.waitForFunction(() => !!document.querySelector('#xd_GMO'), null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
  const heads = await page.evaluate(() => [...document.querySelectorAll('#xd_GMO thead th')].map(t => t.textContent.trim()));
  const at = h => heads.findIndex(x => x.replace(/[▲▼↕]/g, '').trim() === h);
  check(label + ': the board reads Calls, Majaribio, Talk in that order', at('Calls') >= 0 && at('Majaribio') === at('Calls') + 1 && at('Talk') === at('Majaribio') + 1, heads.join(' | '));
  const row = await page.evaluate(() => { const tr = [...document.querySelectorAll('#xd_GMO tbody tr')].find(r => r.textContent.includes('GINA G')); return tr ? [...tr.children].map(c => c.textContent.trim()) : []; });
  check(label + ': GINA G\'s row: three calls, seven tries', row[at('Calls')] === '3' && row[at('Majaribio')] === '7', row.join(' | '));
  const body = await page.evaluate(() => document.body.innerText);
  check(label + ': the line under the boards says the seconds, in both languages', /zaidi ya sekunde 5/.test(body) && /longer than 5 seconds/.test(body));
  await shot(page, label + '-1-boards');
  await page.evaluate(() => document.querySelector('#xd_GMO [data-tap-leader="GINA G"]').click());
  await page.waitForFunction(() => /customers reached/.test(document.body.innerText), null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
  const card = await page.evaluate(() => { const d = document.querySelector('.drawer') || document.body; return d.innerText; });
  check(label + ': the card: three calls, "7 majaribio / dials", three customers reached', /7 majaribio \/ dials/.test(card) && /3 wateja waliopatikana \/ customers reached/.test(card), (card.match(/[^\n]*majaribio[^\n]*/) || ['none'])[0]);
  const cardHeads = await page.evaluate(() => [...(document.querySelector('.drawer table') || document.querySelector('table')).querySelectorAll('thead th')].map(t => t.textContent.replace(/[▲▼↕]/g, '').trim()));
  check(label + ': the card\'s columns read Calls then Majaribio', cardHeads.indexOf('Calls') >= 0 && cardHeads.indexOf('Majaribio') === cardHeads.indexOf('Calls') + 1, cardHeads.join(' | '));
  await shot(page, label + '-2-card');
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(label + ': no sideways scroll of the page', wide <= 1, 'over by ' + wide + 'px');
  check(label + ': no script error', errs.length === 0, errs.join(' | '));
  await page.close();
}
await browser.close(); srv.close();
for (const s of ok) console.log('ok   ' + s);
for (const s of fail) console.log('FAIL ' + s);
console.log(fail.length ? '\n' + fail.length + ' FAILED' : '\nall ' + ok.length + ' passed');
process.exit(fail.length ? 1 : 0);
