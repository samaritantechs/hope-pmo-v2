/* HOPE ADMIN'S TOP 50 FIELD OFFICERS, ITS TEAM COLUMN AND ITS ZONE - GMO COLUMN, IN A REAL BROWSER: the REAL public/app.html and its modules against the
   REAL server (server.js with every real handler of api/) over the repository's own fake database.

     "At hope admin - add 2 columns - 1. team column which shows team or role if leader and 2. zone + GMO name in the same column, the headers stay on
      single english language so that columns are not wide, so the role column has been modified" ... "at hope admin am talking of Top 50 Maafisa wa
      Shambani / Top 50 Field Officers"                                                         -- the owner, 26 Dec 2026 (handbook Part 327)

   A made-up company: officers on five teams, a manager, a GMO, a head-office code and an OPM named on teams of FIVE zones under five GMOs (the longest
   cell the column can hold). What it proves:

     1. the card's headings are the seven English words, in order, and nothing of the old bilingual ones or of a Role column is left;
     2. an officer's row: the team, then the zone and the GMO of that team in ONE cell (a team with no ZONE cell reads its GMO's zone);
     3. a leader's row: the role stands where the team would; the head office reads HQ; what is not known is a dash;
     4. AT A LAPTOP'S WIDTH the whole table is on screen with no scroll to the right, the three figures included; in a narrow window the long
        cell folds onto more lines instead of widening the table;
     5. the Excel and the CSV carry the same seven headings and the same two cells;
     6. the previous week (the card's own arrow) still draws the same seven columns;
     7. no page error anywhere.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-top50-columns.mjs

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

const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [
    T('KONGOWE', { zone: 'DAR SOUTH', gmo: 'GRACE GMO', manager: 'MUSA MANAGER', opm: 'OMAR OPM' }),
    T('MBAGALA', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' }),                 // no ZONE cell of its own: its GMO's
    T('GEITA', { zone: 'LAKE', gmo: 'PAUL GMO', opm: 'OMAR OPM' }),
    T('KATORO', { zone: 'LAKE', gmo: 'PETER GMO' }),
    T('LINDI', { gmo: '-' }),
    T('ARUSHA', { zone: 'NORTH', gmo: 'NEEMA GMO', opm: 'OMAR OPM' }),
    T('MBEYA', { zone: 'SOUTHERN HIGHLANDS', gmo: 'SAID GMO', opm: 'OMAR OPM' }),
    T('TANGA', { zone: 'COAST', gmo: 'TATU GMO', opm: 'OMAR OPM' }),
  ],
  access_codes: [
    code('ADM1', 'THE ADMIN', 'ADMIN', []),
    code('G1', 'GRACE GMO', 'GMO', ['KONGOWE', 'MBAGALA']),
    code('M1', 'MUSA MANAGER', 'MANAGER', ['KONGOWE', 'MBAGALA']),
    code('O1', 'OMAR OPM', 'OPM', []),
    code('H1', 'HELEN HQ', 'PMO DATA', []),
  ],
  roles: [{ role: 'GMO', tabs: ['dashboard'] }, { role: 'MANAGER', tabs: ['dashboard'] }, { role: 'OPM', tabs: ['dashboard'] }, { role: 'PMO DATA', tabs: ['dashboard'] }],
  call_users: [
    U('ANNA OFFICER', 'KONGOWE', 'Field Officer'), U('BEN OFFICER', 'MBAGALA', 'Field Officer'), U('CAT OFFICER', 'GEITA', 'Field Officer'),
    U('DAN OFFICER', 'KATORO', 'Field Officer'), U('EVA OFFICER', 'LINDI', 'Field Officer'),
    U('MUSA MANAGER', 'KONGOWE', 'MANAGER', { is_leader: true }), U('GRACE GMO', 'KONGOWE', 'GMO', { is_leader: true }),
    U('OMAR OPM', null, 'OPM', { is_leader: true }), U('HELEN HQ', null, 'PMO DATA', { is_leader: true }),
  ],
  call_logs: [].concat(
    reach('ANNA OFFICER', 'KONGOWE', 12, TODAY), reach('BEN OFFICER', 'MBAGALA', 11, TODAY), reach('CAT OFFICER', 'GEITA', 10, TODAY), reach('DAN OFFICER', 'KATORO', 9, TODAY),
    reach('EVA OFFICER', 'LINDI', 8, TODAY), reach('MUSA MANAGER', 'KONGOWE', 7, TODAY), reach('GRACE GMO', 'KONGOWE', 6, TODAY), reach('OMAR OPM', null, 5, TODAY),
    reach('HELEN HQ', null, 4, TODAY), reach('NOBODY KNOWN', 'NOT A TEAM', 3, TODAY),
    reach('BEN OFFICER', 'MBAGALA', 2, LAST_WEEK), reach('MUSA MANAGER', 'KONGOWE', 1, LAST_WEEK)),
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
const HEADS = ['#', 'Name', 'Team', 'Zone - GMO', 'Reach', 'Dials', 'Portfolio talk'];
const LONG = 'COAST, DAR SOUTH +3 - GRACE GMO / NEEMA GMO / PAUL GMO +2';
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The card's table as it is drawn: headings by their text (the page shows them in capitals by a style, which is not their text), each row's cells, and where things are. */
const readCard = page => page.evaluate(() => {
  const t = document.getElementById('hoaLbTable'); if (!t) return null;
  const box = t.closest('.scroll'), b = box.getBoundingClientRect();
  const rect = el => { const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height) }; };
  const rows = Array.prototype.map.call(t.tBodies[0].rows, tr => ({ cells: Array.prototype.map.call(tr.cells, td => td.textContent.trim()), h: Math.round(tr.getBoundingClientRect().height),
    zone: rect(tr.cells[3]), last: rect(tr.cells[tr.cells.length - 1]) }));
  return { heads: Array.prototype.map.call(t.tHead.rows[0].cells, th => th.textContent.trim()), tips: Array.prototype.map.call(t.tHead.rows[0].cells, th => th.getAttribute('title') || ''),
    rows, box: { l: Math.round(b.left), r: Math.round(b.right) }, scrollLeft: box.scrollLeft, scrollWidth: box.scrollWidth, clientWidth: box.clientWidth, vw: window.innerWidth,
    week: (document.querySelector('#hoaLbCard .bar b') || {}).textContent || '', text: document.getElementById('hoaLbCard').innerText };
});
const byName = (card, name) => (card.rows.find(r => r.cells[1] === name) || { cells: [] });

try {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
  page.setDefaultTimeout(15000);
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', 'ADM1');
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.evaluate(() => go('hopeadmin'));
  await page.waitForSelector('#hoaLbTable tbody tr');
  const c = await readCard(page);

  /* ------------------------------------------------------------------------------------------ 1. the headings */
  check('1a. seven headings, the English word alone, in order', eq(c.heads, HEADS), JSON.stringify(c.heads));
  check('1b. nothing of the bilingual headings or of a Role column is left on the card', !/Wadhifa|Jina|Waliofikiwa|Simu zote|Muda wa maongezi|Maafisa wa Shambani|\bROLE\b/i.test(c.text.split('\n').slice(2).join('\n')), c.text.slice(0, 300));
  check('1c. the Team heading says on hover that a leader shows the role', /for a leader, their role/.test(c.tips[2]) && /zone/i.test(c.tips[3]), JSON.stringify(c.tips));

  /* ------------------------------------------------------------------------------------------ 2, 3. the rows */
  check('2a. ten names ranked, each row with a cell for every heading', c.rows.length === 10 && c.rows.every(r => r.cells.length === 7), JSON.stringify(c.rows.map(r => r.cells.length)));
  check('2b. an officer: the team, then the zone and the GMO of that team in one cell', eq(byName(c, 'ANNA OFFICER').cells.slice(0, 5), ['1', 'ANNA OFFICER', 'KONGOWE', 'DAR SOUTH - GRACE GMO', '12']), JSON.stringify(byName(c, 'ANNA OFFICER').cells));
  check('2c. a team with no ZONE cell reads its GMO\'s zone', eq(byName(c, 'BEN OFFICER').cells.slice(2, 4), ['MBAGALA', 'DAR SOUTH - GRACE GMO']), JSON.stringify(byName(c, 'BEN OFFICER').cells));
  check('2d. two GMOs of one zone: each officer has their own team\'s GMO', eq(byName(c, 'CAT OFFICER').cells.slice(2, 4), ['GEITA', 'LAKE - PAUL GMO']) && eq(byName(c, 'DAN OFFICER').cells.slice(2, 4), ['KATORO', 'LAKE - PETER GMO']),
    JSON.stringify([byName(c, 'CAT OFFICER').cells, byName(c, 'DAN OFFICER').cells]));
  check('3a. a leader: the ROLE stands where the team would', eq(byName(c, 'MUSA MANAGER').cells.slice(2, 4), ['MANAGER', 'DAR SOUTH - GRACE GMO']) && eq(byName(c, 'GRACE GMO').cells.slice(2, 4), ['GMO', 'DAR SOUTH - GRACE GMO']),
    JSON.stringify([byName(c, 'MUSA MANAGER').cells, byName(c, 'GRACE GMO').cells]));
  check('3b. a leader over five zones: two zones and three GMOs written out, the rest counted', eq(byName(c, 'OMAR OPM').cells.slice(2, 4), ['OPM', LONG]), JSON.stringify(byName(c, 'OMAR OPM').cells));
  check('3c. the head office reads HQ', eq(byName(c, 'HELEN HQ').cells.slice(2, 4), ['PMO DATA', 'HQ']), JSON.stringify(byName(c, 'HELEN HQ').cells));
  check('3d. what is not known is a dash, never a blank: a team with nobody, and a team Teams & Staff does not hold', eq(byName(c, 'EVA OFFICER').cells.slice(2, 4), ['LINDI', '\u2014']) && eq(byName(c, 'NOBODY KNOWN').cells.slice(2, 4), ['NOT A TEAM', '\u2014']),
    JSON.stringify([byName(c, 'EVA OFFICER').cells, byName(c, 'NOBODY KNOWN').cells]));

  /* ------------------------------------------------------------------------------------------ 4. it fits */
  const omar = c.rows.find(r => r.cells[1] === 'OMAR OPM'), anna = c.rows.find(r => r.cells[1] === 'ANNA OFFICER');
  check('4a. at a laptop\'s width the whole table is on screen: nothing to scroll right for, the last figure included', c.scrollLeft === 0 && c.scrollWidth <= c.clientWidth + 1 && c.rows.every(r => r.last.r <= c.box.r + 1 && r.last.r <= c.vw),
    JSON.stringify({ box: c.box, scrollWidth: c.scrollWidth, clientWidth: c.clientWidth, last: anna.last, vw: c.vw }));
  if (SHOTS) { await page.evaluate(() => document.getElementById('hoaLbCard').scrollIntoView({ block: 'start' })); await page.screenshot({ path: path.join(SHOTS, 'top50-1-laptop.png') }); }

  /* ------------------------------------------------------------------------------------------ 5. the files */
  const fileOf = async (kind) => {
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.evaluate(k => exportBoard('hoaLbX', k), kind)]);
    const text = fs.readFileSync(await dl.path(), 'utf8');
    if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'top50.' + kind), text);
    return { name: dl.suggestedFilename(), text };
  };
  const xls = await fileOf('xls');
  const xHeads = [...xls.text.matchAll(/<th[^>]*>(.*?)<\/th>/g)].map(m => m[1].replace(/<[^>]+>/g, '').trim());
  check('5a. the Excel: the same seven headings in the same order, after the file\'s own S/N', eq(xHeads, ['S/N'].concat(HEADS)), xls.name + ' ' + JSON.stringify(xHeads));
  check('5b. the Excel: the team or the role, and the zone with its GMO, as on the screen', />KONGOWE</.test(xls.text) && />DAR SOUTH - GRACE GMO</.test(xls.text) && />MANAGER</.test(xls.text) && />HQ</.test(xls.text) && xls.text.indexOf(LONG) >= 0
    && !/Wadhifa|>Role</.test(xls.text), xls.text.slice(0, 400));
  const csv = await fileOf('csv');
  const line1 = csv.text.replace(/^\uFEFF/, '').split(/\r?\n/).find(l => /Name/.test(l) && /Reach/.test(l)) || '';
  // (every file the page makes begins with its own S/N column; the card's seven follow it)
  check('5c. the CSV: the same seven headings, and an officer\'s line with the team and the zone cell', eq(line1.split(',').map(x => x.replace(/^"|"$/g, '')), ['S/N'].concat(HEADS))
    && csv.text.indexOf('"ANNA OFFICER","KONGOWE","DAR SOUTH - GRACE GMO","12","12"') >= 0 && csv.text.indexOf('"MUSA MANAGER","MANAGER","DAR SOUTH - GRACE GMO"') >= 0,
    csv.name + ' ' + line1 + ' | ' + csv.text.slice(0, 300));

  /* ------------------------------------------------------------------------------------------ 6. the week before, by the card's own arrow */
  await page.evaluate(() => hoaLbStep_(-1));
  await page.waitForFunction(w => { const b = document.querySelector('#hoaLbCard .bar b'); return !!b && b.textContent !== w && !!document.querySelector('#hoaLbTable tbody tr'); }, c.week);
  const p = await readCard(page);
  check('6. the previous week draws the same seven columns, with that week\'s own two names', eq(p.heads, HEADS) && p.rows.length === 2 && eq(byName(p, 'BEN OFFICER').cells.slice(0, 5), ['1', 'BEN OFFICER', 'MBAGALA', 'DAR SOUTH - GRACE GMO', '2'])
    && eq(byName(p, 'MUSA MANAGER').cells.slice(2, 4), ['MANAGER', 'DAR SOUTH - GRACE GMO']), JSON.stringify(p.rows.map(r => r.cells)));
  await ctx.close();

  /* ------------------------------------------------------------------------------------------ 4b. a narrow window: the long cell folds */
  const nctx = await browser.newContext({ viewport: { width: 900, height: 900 } });
  const narrow = await nctx.newPage();
  narrow.on('pageerror', e => errs.push('narrow: ' + String(e)));
  narrow.setDefaultTimeout(15000);
  await narrow.goto(base + '/portal');
  await narrow.waitForSelector('#code');
  await narrow.fill('#code', 'ADM1');
  await narrow.click('#inBtn');
  await narrow.waitForFunction(() => typeof S === 'object' && !!S.me);
  await narrow.evaluate(() => go('hopeadmin'));
  await narrow.waitForSelector('#hoaLbTable tbody tr');
  const n = await readCard(narrow);
  const nOmar = n.rows.find(r => r.cells[1] === 'OMAR OPM'), nAnna = n.rows.find(r => r.cells[1] === 'ANNA OFFICER');
  // The long cell would be about 400 pixels on one line. Folded it keeps to its floor (11em), so a window too narrow for seven columns scrolls by a few pixels and not by hundreds.
  const over = n.scrollWidth - n.clientWidth, zoneWide = nOmar.zone.r - nOmar.zone.l;
  check('4b. in a narrow window the long zone cell FOLDS onto more lines (its row is taller than an officer\'s) instead of widening the table: the cell stays under 200 pixels and the scroll under 60', nOmar.h > nAnna.h && zoneWide < 200 && over < 60,
    JSON.stringify({ omarRow: nOmar.h, annaRow: nAnna.h, zoneWide, over, box: n.box, scrollWidth: n.scrollWidth, clientWidth: n.clientWidth, laptop: { omarRow: omar.h, annaRow: anna.h, zoneWide: omar.zone.r - omar.zone.l } }));
  if (SHOTS) { await narrow.evaluate(() => document.getElementById('hoaLbCard').scrollIntoView({ block: 'start' })); await narrow.screenshot({ path: path.join(SHOTS, 'top50-2-narrow.png') }); }
  await nctx.close();

  check('7. no page error anywhere', errs.length === 0, errs.join(' | '));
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
