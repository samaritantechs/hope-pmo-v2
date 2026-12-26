/* HOPE ADMIN'S TOP 50 FIELD OFFICERS AND ITS ROLE SORTER, IN A REAL BROWSER: the REAL public/app.html and its modules against the REAL server (server.js
   with every real handler of api/) over the repository's own fake database.

     "Role sorter infront of the phrase (Top 50 Maafisa wa Shambani / Top 50 Field Officers) please"            -- the owner, 26 Dec 2026 (handbook Part 330)

   A made-up company: fifty-five officers who each reached four to seven customers this week, three managers who reached three, two and one (so no manager is
   in everybody's fifty), a GMO and a head-office code; last week, one officer and one manager. What it proves:

     1. the sorter stands RIGHT AFTER the title, on the title's own line and above the week bar, and lists every role of the week with its count;
     2. it opens on every role: everybody's fifty, as the card always showed, and the note of the cut;
     3. a role chosen IN THE DROPDOWN ITSELF gives that role's own list, ranked among that role and numbered from 1: the three managers, none of whom was
        on everybody's fifty; the officers' list is cut at fifty of fifty-five and says "of this role";
     4. the Excel and the CSV are the role's rows, and the file says which role;
     5. the week arrows keep the role; a role nobody of that week carries stays in the dropdown at nought and the card says so; every role is one choice away;
     6. a repaint of the screen (a key in the list's search) draws the card again with the role still chosen, and the dropdown still answers;
     7. leaving the tab and opening it again starts on every role;
     8. in a phone's width the sorter folds under the title inside the card, and the page gains no sideways scroll;
     9. no page error anywhere.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-top50-role-sorter.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures. Exit code 0 = everything passed. Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const SHOTS = process.env.SHOTS || '';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { CALL_BOARD_RPC } = await import(path.join(ROOT, 'test/snapshot-totals-rpc.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));

// Today and the same weekday last week, as the server's East Africa clock names them.
const dayKey = ms => new Date(ms + 3 * 3600 * 1000).toISOString().slice(0, 10);
const TODAY = dayKey(Date.now()), LAST_WEEK = dayKey(Date.now() - 7 * 86400 * 1000);

const T = (team, o) => ({ team, zone: '', team_code: 'TC' + team.replace(/\W/g, ''), gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, legal: null, collection: null, ...(o || {}) });
const code = (c, name, role, teams) => ({ code: c, name, role, teams, tabs: [], supervisor: null });
const U = (name, team, role, o) => ({ user_id: 'U-' + name.replace(/\W/g, ''), name, team, role, is_leader: false, active: true, phone: null, device_id: null,
  registered_at: '2026-06-01T08:00:00Z', last_sync: new Date().toISOString(), ...(o || {}) });
let seq = 0;
/** `n` different portfolio numbers spoken to on `day` by `officer`, filed under `team`. */
const reach = (officer, team, n, day) => Array.from({ length: n }, () => { seq++; return { id: 'c' + seq, officer, team, phone: '0755' + String(100000 + seq), call_date: day, duration: 40 + n,
  portfolio: true, outcome: 'CONNECTED', ref: 'R' + seq, category: null }; });

const OFFICERS = Array.from({ length: 55 }, (_, i) => 'OFFICER ' + String(i).padStart(2, '0'));
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [T('KONGOWE', { zone: 'DAR SOUTH', gmo: 'GRACE GMO', manager: 'MGR THREE' }), T('GEITA', { zone: 'LAKE', gmo: 'GMO OF LAKE', manager: 'MGR TWO' }), T('KATORO', { zone: 'LAKE', gmo: 'GMO OF LAKE', manager: 'MGR ONE' })],
  access_codes: [
    code('ADM1', 'THE ADMIN', 'ADMIN', []), code('G1', 'GRACE GMO', 'GMO', ['KONGOWE']), code('H1', 'HELEN HQ', 'PMO DATA', []),
    code('M3', 'MGR THREE', 'Manager', ['KONGOWE']), code('M2', 'MGR TWO', 'MANAGER', ['GEITA']), code('M1', 'MGR ONE', 'manager', ['KATORO']),   // one role, spelt three ways
  ],
  roles: [{ role: 'GMO', tabs: ['dashboard'] }, { role: 'MANAGER', tabs: ['dashboard'] }, { role: 'PMO DATA', tabs: ['dashboard'] }],
  call_users: OFFICERS.map(n => U(n, 'KONGOWE', 'Field Officer')).concat([
    U('MGR THREE', 'KONGOWE', 'TEAM LEADER', { is_leader: true }), U('MGR TWO', 'GEITA', 'TEAM LEADER', { is_leader: true }), U('MGR ONE', 'KATORO', 'TEAM LEADER', { is_leader: true }),
    U('GRACE GMO', 'KONGOWE', 'GMO', { is_leader: true }), U('HELEN HQ', null, 'PMO DATA', { is_leader: true }),
  ]),
  call_logs: [].concat(
    ...OFFICERS.map((n, i) => reach(n, 'KONGOWE', 4 + (i % 4), TODAY)),
    reach('MGR THREE', 'KONGOWE', 3, TODAY), reach('MGR TWO', 'GEITA', 2, TODAY), reach('MGR ONE', 'KATORO', 1, TODAY), reach('GRACE GMO', 'KONGOWE', 2, TODAY), reach('HELEN HQ', null, 1, TODAY),
    reach('OFFICER 07', 'KONGOWE', 2, LAST_WEEK), reach('MGR ONE', 'KATORO', 1, LAST_WEEK)),
  team_holders: [], leader_onboarding: [], accommodation_payouts: [], points_payouts: [], staff_registry: [], call_agents: [], checklist_entries: [], followup_photos: [],
  performance_records: [], points_call_weeks: [], advance_requests: [], leave_requests: [], staff_change_requests: [], promotion_requests: [], recommendations: [],
  followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [],
  received_payments: [], complaints: [], customer_locations: [], audit_log: [], hints: [],
}, { rpc: CALL_BOARD_RPC });
supabase.from = db.from; supabase.rpc = db.rpc;
const warn = console.warn, cerr = console.error; console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 700) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** A wait that times out is a failed point, and the check goes on. */
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); } };

/** The card as it is drawn now: the title line and where its parts are, the dropdown, the week, the rows and the notes. */
const readCard = page => page.evaluate(() => {
  const card = document.getElementById('hoaLbCard'); if (!card) return null;
  const rect = el => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }; };
  const sel = document.getElementById('hoaLbRole'), h3 = card.querySelector('h3'), bar = card.querySelector('.bar'), t = document.getElementById('hoaLbTable');
  return { title: h3 ? h3.textContent : '', h3: rect(h3), sel: rect(sel), bar: rect(bar), card: rect(card),
    label: (card.querySelector('label[for="hoaLbRole"]') || {}).textContent || '',
    options: sel ? Array.prototype.map.call(sel.options, o => o.textContent) : null, value: sel ? sel.value : null, shown: sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].textContent : null,
    week: (card.querySelector('.bar b') || {}).textContent || '',
    rows: t ? Array.prototype.map.call(t.tBodies[0].rows, tr => Array.prototype.map.call(tr.cells, td => td.textContent.trim())) : [],
    notes: Array.prototype.map.call(card.querySelectorAll('.note'), n => n.textContent.trim()),
    pageWide: document.documentElement.scrollWidth, vw: window.innerWidth };
});
const signIn = async (page) => {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', 'ADM1');
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.evaluate(() => go('hopeadmin'));
  await page.waitForSelector('#hoaLbTable tbody tr');
};
/** Choose in the dropdown itself, as a person does, and wait until the card stands on that choice with its answer drawn. */
const choose = async (page, value) => {
  await page.selectOption('#hoaLbRole', value);
  await page.waitForFunction(v => { const s = document.getElementById('hoaLbRole'); return !!s && s.value === v && !!s.options[s.selectedIndex] && (v === '' || s.options[s.selectedIndex].hasAttribute('selected')); }, value);
};

try {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
  page.setDefaultTimeout(15000);
  await signIn(page);
  let c = await readCard(page);

  await section('1', async () => {
    check('1a. the title is the one the owner named', c.title === 'Top 50 Maafisa wa Shambani / Top 50 Field Officers', c.title);
    check('1b. the sorter is ON THE TITLE\'S OWN LINE and AFTER the words: it starts to the right of where the title ends, and the two overlap in height', !!c.sel && c.sel.l >= c.h3.r && c.sel.t < c.h3.b && c.sel.b > c.h3.t,
      JSON.stringify({ h3: c.h3, sel: c.sel }));
    check('1c. it is above the week bar and inside the card', !!c.sel && c.sel.b <= c.bar.t + 1 && c.sel.r <= c.card.r, JSON.stringify({ sel: c.sel, bar: c.bar, card: c.card }));
    check('1d. it is labelled, and lists every role of the week with its count, A to Z, after "all roles"', c.label === 'Cheo / Role'
      && eq(c.options, ['Vyeo vyote / All roles (60)', 'FIELD OFFICER (55)', 'GMO (1)', 'MANAGER (3)', 'PMO DATA (1)']), c.label + ' ' + JSON.stringify(c.options));
    if (SHOTS) { await page.evaluate(() => document.getElementById('hoaLbCard').scrollIntoView({ block: 'start' })); await page.screenshot({ path: path.join(SHOTS, 'top50-sorter-1-all.png') }); }
  });

  await section('2', async () => {
    check('2a. it opens on every role', c.value === '' && c.shown === 'Vyeo vyote / All roles (60)', JSON.stringify([c.value, c.shown]));
    check('2b. everybody\'s fifty, as the card always showed: fifty rows, all of them officers, numbered 1 to 50', c.rows.length === 50 && c.rows.every(r => /^OFFICER /.test(r[1])) && c.rows[0][0] === '1' && c.rows[49][0] === '50',
      JSON.stringify(c.rows.slice(0, 2)));
    check('2c. and the note of the cut, for everybody', c.notes.some(n => /Cut to the top 50, out of 60 seen\./.test(n)), JSON.stringify(c.notes));
  });

  await section('3', async () => {
    await choose(page, 'MANAGER');
    const m = await readCard(page);
    check('3a. MANAGER chosen in the dropdown: the three managers, ranked among themselves and numbered from 1, none of whom was on everybody\'s fifty',
      eq(m.rows.map(r => r.slice(0, 5)), [['1', 'MGR THREE', 'Manager', 'DAR SOUTH - GRACE GMO', '3'], ['2', 'MGR TWO', 'MANAGER', 'LAKE - GMO OF LAKE', '2'], ['3', 'MGR ONE', 'manager', 'LAKE - GMO OF LAKE', '1']])
      && !c.rows.some(r => /^MGR /.test(r[1])), JSON.stringify(m.rows));
    check('3b. the dropdown stands on the role, the week has not moved, and nothing is said to be cut', m.value === 'MANAGER' && m.shown === 'MANAGER (3)' && m.week === c.week && !m.notes.some(n => /Cut to/.test(n)), JSON.stringify([m.value, m.shown, m.week, m.notes]));
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'top50-sorter-2-manager.png') });
    await choose(page, 'FIELD OFFICER');
    const f = await readCard(page);
    check('3c. FIELD OFFICER: fifty of the fifty-five, and the note says "of this role"', f.rows.length === 50 && f.notes.some(n => /Cut to the top 50, out of 55 of this role seen\./.test(n)) && f.shown === 'FIELD OFFICER (55)', JSON.stringify([f.rows.length, f.notes, f.shown]));
  });

  await section('4', async () => {
    await choose(page, 'MANAGER');
    const fileOf = async (kind) => {
      const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.evaluate(k => exportBoard('hoaLbX', k), kind)]);
      const text = fs.readFileSync(await dl.path(), 'utf8');
      if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'top50-sorter.' + kind), text);
      return { name: dl.suggestedFilename(), text };
    };
    const xls = await fileOf('xls');
    check('4a. the Excel is the role\'s rows and says which role: the three managers, no officer', /cheo \/ role: MANAGER/.test(xls.text) && />MGR THREE</.test(xls.text) && />MGR ONE</.test(xls.text) && !/OFFICER \d\d/.test(xls.text), xls.name + ' ' + xls.text.slice(0, 300));
    const csv = await fileOf('csv');
    check('4b. the CSV too', csv.text.indexOf('"MGR THREE","Manager","DAR SOUTH - GRACE GMO","3"') >= 0 && csv.text.indexOf('"MGR ONE","manager"') >= 0 && !/OFFICER \d\d/.test(csv.text), csv.name + ' ' + csv.text.slice(0, 300));
  });

  await section('5', async () => {
    const before = await readCard(page);
    await page.evaluate(() => hoaLbStep_(-1));
    await page.waitForFunction(w => { const b = document.querySelector('#hoaLbCard .bar b'); return !!b && b.textContent !== w; }, before.week);
    const p = await readCard(page);
    check('5a. the previous week, by the card\'s own arrow, is still the managers\': the one manager who rang that week', p.value === 'MANAGER' && eq(p.rows.map(r => r.slice(0, 3)), [['1', 'MGR ONE', 'manager']]) && p.shown === 'MANAGER (1)',
      JSON.stringify([p.value, p.shown, p.rows]));
    check('5b. that week\'s own roles are listed', eq(p.options, ['Vyeo vyote / All roles (2)', 'FIELD OFFICER (1)', 'MANAGER (1)']), JSON.stringify(p.options));
    await page.evaluate(() => hoaLbStep_(0));
    await page.waitForFunction(w => { const b = document.querySelector('#hoaLbCard .bar b'); return !!b && b.textContent === w; }, before.week);
    await choose(page, 'PMO DATA');
    await page.evaluate(() => hoaLbStep_(-1));
    await page.waitForFunction(w => { const b = document.querySelector('#hoaLbCard .bar b'); return !!b && b.textContent !== w; }, before.week);
    const z = await readCard(page);
    check('5c. a role nobody of that week carries stays in the dropdown at nought, chosen, and the card says nobody of that role reached anybody', z.value === 'PMO DATA' && z.shown === 'PMO DATA (0)' && z.rows.length === 0
      && z.notes.some(n => /Nobody of the role PMO DATA reached a portfolio customer that week\./.test(n)), JSON.stringify([z.value, z.shown, z.rows.length, z.notes]));
    await choose(page, '');
    const a = await readCard(page);
    check('5d. every role is one choice away: that week\'s two names', a.value === '' && eq(a.rows.map(r => r[1]), ['OFFICER 07', 'MGR ONE']), JSON.stringify([a.value, a.rows]));
    await page.evaluate(() => hoaLbStep_(0));
    await page.waitForFunction(w => { const b = document.querySelector('#hoaLbCard .bar b'); return !!b && b.textContent === w; }, before.week);
  });

  await section('6', async () => {
    await choose(page, 'MANAGER');
    await page.evaluate(() => { const b = document.getElementById('tblQ'); b.value = 'a'; b.oninput(); });
    await page.waitForTimeout(400);
    const r = await readCard(page);
    check('6a. after a repaint of the screen (a key in the list\'s search) the card is drawn again with the role still chosen and its rows', !!r && r.value === 'MANAGER' && r.rows.length === 3 && r.rows[0][1] === 'MGR THREE', JSON.stringify(r && [r.value, r.rows]));
    await choose(page, 'GMO');
    const g = await readCard(page);
    check('6b. and the dropdown still answers', g.value === 'GMO' && eq(g.rows.map(x => x.slice(0, 3)), [['1', 'GRACE GMO', 'GMO']]), JSON.stringify([g.value, g.rows]));
    await page.evaluate(() => { const b = document.getElementById('tblQ'); b.value = ''; b.oninput(); });
    await page.waitForTimeout(300);
  });

  await section('7', async () => {
    await page.evaluate(() => go('dashboard'));
    await page.waitForFunction(() => S.view === 'dashboard');
    await page.evaluate(() => go('hopeadmin'));
    await page.waitForSelector('#hoaLbTable tbody tr');
    await page.waitForFunction(() => document.querySelectorAll('#hoaLbTable tbody tr').length === 50);
    const v = await readCard(page);
    check('7. the tab opened again starts on every role', v.value === '' && v.rows.length === 50, JSON.stringify([v.value, v.rows.length]));
  });
  await ctx.close();

  await section('8', async () => {
    const nctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
    const narrow = await nctx.newPage();
    narrow.on('pageerror', e => errs.push('narrow: ' + String(e)));
    narrow.setDefaultTimeout(15000);
    await signIn(narrow);
    const n = await readCard(narrow);
    check('8a. in a phone\'s width the sorter is inside the card (it folds under the title where the line is too short for both)', !!n.sel && n.sel.l >= n.card.l && n.sel.r <= n.card.r && n.sel.b <= n.bar.t + 1, JSON.stringify({ h3: n.h3, sel: n.sel, card: n.card, bar: n.bar }));
    check('8b. and the page gains no sideways scroll from it', n.pageWide <= n.vw + 1, JSON.stringify({ pageWide: n.pageWide, vw: n.vw }));
    await choose(narrow, 'MANAGER');
    const m = await readCard(narrow);
    check('8c. it answers there too', m.value === 'MANAGER' && m.rows.length === 3, JSON.stringify([m.value, m.rows.length]));
    if (SHOTS) { await narrow.evaluate(() => document.getElementById('hoaLbCard').scrollIntoView({ block: 'start' })); await narrow.screenshot({ path: path.join(SHOTS, 'top50-sorter-3-phone.png') }); }
    await nctx.close();
  });

  check('9. no page error anywhere', errs.length === 0, errs.join(' | '));
} catch (e) {
  fail.push('the check itself stopped: ' + (e && e.stack || e));
} finally {
  await browser.close();
  await new Promise(r => server.close(r));
  console.warn = warn; console.error = cerr;
}
for (const l of ok) console.log('  ok   ' + l);
for (const l of fail) console.log('  FAIL ' + l);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
