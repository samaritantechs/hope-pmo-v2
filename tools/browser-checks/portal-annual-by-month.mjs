/* THE ANNUAL REPORT, MONTH BY MONTH, IN A REAL BROWSER (handbook Part 333): the REAL public/app.html, public/mod/annual.js and public/deck/annual-ppt.js
   against the REAL server over the repository's own fake database.

   The book: three teams that sold every month. NORTH ONE's PMO changed on 21 March (the history holds it); the PMO it had before joined the company on
   1 February (HR's start date, reached through the Staff ID on the sign-in); nothing is on record before 5 March.

     1. a month's own sheet names the leaders OF THAT MONTH: January nobody (it ended before the next PMO on record had started), February the first
        PMO (the start point), March the second (the record), and the board says whose names they are;
     2. the whole year's sheet still names today's holder;
     3. the tab says how many team-months went to nobody, in plain words;
     4. Leaders: a board for the managers and one for the PMOs, each PMO with the months that were theirs;
     5. Export deck (PPT): the file the browser saves has the month-by-month slides of the teams, the GMOs, the OPMs, the managers and the PMOs, and
        the list of every team and of every one of each role.

   Lives OUTSIDE test/ on purpose: it needs a browser. To run it: node tools/browser-checks/portal-annual-by-month.mjs (CHROME and SHOTS as the others).
   Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { SNAPSHOT_TOTALS_RPC, LOAN_MONTH_RPC } = await import(path.join(ROOT, 'test/snapshot-totals-rpc.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));
const { todayKey } = await import(path.join(ROOT, 'api/_lib/time.js'));

/* The year looked at: this one once March is over, else the one before (a finished year), so that January, February and March are finished months
   whenever the check is run. */
const today = todayKey(Date.now());
const thisYear = Number(today.slice(0, 4)), Y = Number(today.slice(5, 7)) >= 4 ? thisYear : thisYear - 1;
const lastMonth = Y === thisYear ? Number(today.slice(5, 7)) : 12;
const ym = m => Y + '-' + String(m).padStart(2, '0');
const P1 = 'DEMO PMO ONE', P2 = 'DEMO PMO TWO';
const team = (name, o) => ({ team: name, region: 'NORTH', zone: 'NORTH ZONE', gmo: 'DEMO GMO ONE', manager: null, opm: 'DEMO OPM ONE', recovery: null, credit: null, expected: null, bike: null, collection: null, legal: null,
  team_code: name.replace(/\s/g, '').slice(0, 6), ...o });
const loans = [];
['NORTH ONE', 'NORTH TWO', 'SOUTH ONE'].forEach((t, i) => {
  for (const y of [Y - 1, Y]) for (let m = 1; m <= (y === Y ? lastMonth : 12); m++) for (let j = 0; j < 2 + i; j++)
    loans.push({ id: 'L' + y + '-' + i + '-' + m + '-' + j, team: t, stage: 'approved', principal_amt: 300000 + 20000 * m, loan_amt: 420000, approved_date: y + '-' + String(m).padStart(2, '0') + '-0' + (j + 3), track_no: j ? '2' : '1' });
});
const data = {
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'SALES_TARGET_WEEKLY', value: '250000' }, { key: 'ANNUAL_HOLDERS_LOADED', value: 'x' }],
  teams: [team('NORTH ONE', { manager: 'DEMO MANAGER ONE', collection: P2 }), team('NORTH TWO', { manager: 'DEMO MANAGER ONE', collection: P2 }), team('SOUTH ONE', { manager: 'DEMO MANAGER TWO', collection: 'DEMO PMO THREE', gmo: 'DEMO GMO TWO', opm: 'DEMO OPM TWO' })],
  loans, team_months: [],
  team_holders: [
    { team: 'NORTH ONE', role: 'collection', name: P1, from_date: ym(3).concat('-05'), to_date: ym(3).concat('-20'), source: 'app' },
    { team: 'NORTH ONE', role: 'collection', name: P2, from_date: ym(3).concat('-21'), to_date: '9999-12-31', source: 'app' }],
  access_codes: [{ code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
    { code: 'ZQ-P1', name: P1, role: 'PMO COLLECTION', teams: [], tabs: [], supervisor: null, staff_id: 'DPM/001/2026' },
    { code: 'ZQ-P2', name: P2, role: 'PMO COLLECTION', teams: ['NORTH ONE', 'NORTH TWO'], tabs: [], supervisor: null, staff_id: 'DPM/002/2026' },
    { code: 'ZQ-P3', name: 'DEMO PMO THREE', role: 'PMO COLLECTION', teams: ['SOUTH ONE'], tabs: [], supervisor: null, staff_id: 'DPM/003/2026' }],
  staff_registry: [{ id: 'DPM/001/2026', name: P1, role: 'PMO COLLECTION', status: 'active', reg_date: ym(2).concat('-01') },
    { id: 'DPM/002/2026', name: P2, role: 'PMO COLLECTION', status: 'active', reg_date: (Y - 3) + '-06-01' },
    { id: 'DPM/003/2026', name: 'DEMO PMO THREE', role: 'PMO COLLECTION', status: 'active', reg_date: (Y - 2) + '-01-15' }],
  roles: [], audit_log: [], call_users: [], call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [],
  demand_notices: [], received_payments: [], complaints: [], customer_locations: [], hints: [], claudian_chats: [], pmo_adjustments: [], leadership_onboarding: [], performance_records: [],
};
const db = fakeDb(data, { rpc: { ...SNAPSHOT_TOTALS_RPC, ...LOAN_MONTH_RPC } });
supabase.from = db.from;
supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 700) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, name), fullPage: true }); };
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on('pageerror', e => errs.push(String(e)));
page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
page.setDefaultTimeout(15000);
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); } };
/* A board the screen drew, by its id: its heading (title and subtitle), its headers and its rows as { HEADER: cell } (the page prints headers in capitals). */
const board = id => page.evaluate(i => {
  const card = document.getElementById(i);
  if (!card || !card.querySelector('table')) return null;
  const t = card.querySelector('table');
  const head = [...t.querySelectorAll('thead th')].map(x => x.innerText.replace(/\s+/g, ' ').trim().toUpperCase());
  const rows = [...t.querySelectorAll('tbody tr')].map(r => { const o = {}; [...r.children].forEach((c, k) => { o[head[k] || ('c' + k)] = c.innerText.replace(/\s+/g, ' ').trim(); }); return o; });
  return { text: (card.querySelector('.card-h') || card).innerText.replace(/\s+/g, ' ').slice(0, 400), head, rows };
}, id);
const viewText = () => page.evaluate(() => document.getElementById('view').innerText);
const settle = () => page.waitForFunction(() => !document.querySelector('.sk') && !!document.querySelector('#view table'));
const pickMonth = async m => { await page.selectOption('select[data-arg="month"]', m ? ym(m) : ''); await settle(); await page.waitForFunction(v => (document.querySelector('select[data-arg="month"]') || {}).value === v, m ? ym(m) : ''); };
const rowOf = (b, teamName) => (b && b.rows.find(r => Object.values(r).includes(teamName))) || null;
const empty = v => v == null || v === '' || v === '\u2014' || v === '-';

await section('sign in', async () => {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', 'ADM1');
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.evaluate(() => go('annual'));
  await page.waitForSelector('select[data-arg="month"]');
  await page.waitForFunction(() => !document.querySelector('.sk'));      // in January the year it opens on holds nothing yet: no table to wait for
  if (Y !== thisYear) { await page.click('button[data-arg="year"][aria-label="Previous year"]'); await page.waitForFunction(y => S.anData && String(S.anData.year) === String(y), Y); await settle(); }
  check('0. the tab opens on the year ' + Y, await page.evaluate(y => String(S.anData.year) === String(y), Y));
});

await section('1', async () => {
  await pickMonth(1);
  let b = await board('anTeams');
  check('1a. the month board says whose names its leader columns are', !!b && /the leaders of that month/.test(b.text), b && b.text.slice(0, 200));
  const jan = rowOf(b, 'NORTH ONE');
  check('1b. January: NORTH ONE had no PMO anybody can be credited with (it ended before the next PMO on record had started)', !!jan && empty(jan.PMO), JSON.stringify(jan));
  check('1c. and the manager, who did not change, is named', !!jan && jan.MANAGER === 'DEMO MANAGER ONE', JSON.stringify(jan));
  await shot(page, 'annual-january.png');
  await pickMonth(2);
  b = await board('anTeams');
  check('1d. February: the first PMO, from the month HR says they started', (rowOf(b, 'NORTH ONE') || {}).PMO === P1, JSON.stringify(rowOf(b, 'NORTH ONE')));
  await pickMonth(3);
  b = await board('anTeams');
  check('1e. March: the PMO on record at the end of March', (rowOf(b, 'NORTH ONE') || {}).PMO === P2, JSON.stringify(rowOf(b, 'NORTH ONE')));
  check('1f. a team where nobody changed names its own PMO in every month', (rowOf(b, 'SOUTH ONE') || {}).PMO === 'DEMO PMO THREE', JSON.stringify(rowOf(b, 'SOUTH ONE')));
  await shot(page, 'annual-march.png');
});

await section('2', async () => {
  await pickMonth(0);
  const b = await board('anTeams');
  check('2. the whole year\'s sheet names today\'s holder, and does not say "of that month"', (rowOf(b, 'NORTH ONE') || {}).PMO === P2 && !/the leaders of that month/.test(b.text), b && b.text.slice(0, 160));
});

await section('3', async () => {
  const text = await viewText();
  check('3a. the tab says how many team-months went to nobody', /1 team-month\(s\) with no PMO on record are counted for nobody/.test(text), (text.match(/[^\n]*counted for nobody[^\n]*/) || [text.slice(0, 300)])[0]);
  check('3b. and the rule at the foot says a PMO is not given a month before their HR start date', /a PMO is not given a month before their HR start date/.test(text), text.slice(-400));
});

await section('4', async () => {
  await page.click('[data-arg="rep"][data-val="leaders"]');
  await page.waitForFunction(() => /By PMO/.test(document.getElementById('view').innerText));
  await settle();
  const mg = await board('anL_manager'), pm = await board('anL_pmo');
  const nameOf = r => r['NAME'], monthsOf = r => r['MONTHS'];
  check('4a. a board for the managers', !!mg && mg.rows.filter(r => /^DEMO MANAGER/.test(nameOf(r))).length === 2, mg && JSON.stringify(mg.rows.map(nameOf)));
  check('4b. a board for the PMOs, all three', !!pm && [P1, P2, 'DEMO PMO THREE'].every(n => pm.rows.some(r => nameOf(r) === n)), pm && JSON.stringify(pm.rows.map(nameOf)));
  const one = pm && pm.rows.find(r => nameOf(r) === P1), two = pm && pm.rows.find(r => nameOf(r) === P2);
  check('4c. the first PMO is credited with one month (February), the second with every month of the year so far', !!one && monthsOf(one) === '1' && !!two && monthsOf(two) === String(lastMonth), JSON.stringify([one, two]));
  await shot(page, 'annual-leaders.png');
  // one month of the Leaders report: February is the first PMO's on NORTH ONE
  await pickMonth(2);
  const feb = await board('anL_pmo');
  check('4d. Leaders for February alone names the first PMO', !!feb && feb.rows.some(r => nameOf(r) === P1), feb && JSON.stringify(feb.rows.map(nameOf)));
  await pickMonth(0);
});

await section('5', async () => {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('button[onclick="anPptExport_(this)"]')]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'annual-deck-')), file = path.join(dir, 'deck.pptx');
  await dl.saveAs(file);
  check('5a. the browser saved a PowerPoint file named for the year', /^HOPE_Annual_Report_\d{4}(_to_date)?\.pptx$/.test(dl.suggestedFilename()) && fs.statSync(file).size > 20000, dl.suggestedFilename() + ' ' + fs.statSync(file).size);
  const names = execFileSync('unzip', ['-Z1', file], { encoding: 'utf8' }).split('\n').filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n));
  const slides = names.map(n => [...execFileSync('unzip', ['-p', file, n], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(m => m[1]));
  const titled = t => slides.find(s => s[0] === t);
  const wanted = ['Teams', 'GMOs', 'OPMs', 'Managers', 'PMOs'].flatMap(x => [x + ': who led each month', x + ' by month: General %'])
    .concat(['General performance by team: every team', 'General performance by GMO', 'General performance by OPM', 'General performance by manager', 'General performance by PMO']);
  for (const t of wanted) check('5b. the deck has a slide "' + t + '"', !!titled(t), slides.map(s => s[0]).join(' | ').slice(0, 900));
  const order = wanted.map(t => slides.findIndex(s => s[0] === t));
  check('5b. the five come in one order (teams, GMOs, OPMs, managers, PMOs), month by month first and the lists after', order.every((n, i) => n >= 0 && (i === 0 || n > order[i - 1])), order.join(','));
  const list = titled('General performance by PMO') || [];
  check('5c. the PMOs\' list names every one of them, numbered, and says the start point', [P1, P2, 'DEMO PMO THREE'].every(n => list.some(c => new RegExp('^\\d\\. ' + n + '$').test(c))) && list.some(c => /never before the day HR says they started/.test(c)), list.join(' | ').slice(0, 500));
  const teamsList = titled('General performance by team: every team') || [];
  check('5d. the teams\' list names every team, numbered, with no Teams column', teamsList.slice(1, 7).join('|') === 'Team|Months|Sales|Collect.|Recov.|General' &&
    ['NORTH ONE', 'NORTH TWO', 'SOUTH ONE'].every(n => teamsList.some(c => new RegExp('^\\d\\. ' + n + '$').test(c))) && teamsList.some(c => /^All 3 teams, best General % first\. /.test(c)), teamsList.join(' | ').slice(0, 500));
  for (const [title, people, said] of [['General performance by GMO', ['DEMO GMO ONE', 'DEMO GMO TWO'], /^All 2 GMOs, best General % first\. A GMO is judged each month/], ['General performance by OPM', ['DEMO OPM ONE', 'DEMO OPM TWO'], /^All 2 OPMs, best General % first\. An OPM is judged each month/]]) {
    const l = titled(title) || [];
    check('5e. "' + title + '" names every one of them, numbered, and says how they are judged', l.slice(1, 8).join('|') === title.split(' ').pop() + '|Teams|Months|Sales|Collect.|Recov.|General' &&
      people.every(n => l.some(c => new RegExp('^\\d\\. ' + n + '$').test(c))) && l.some(c => said.test(c)), l.join(' | ').slice(0, 500));
  }
  const contents = slides.find(s => s.includes('What this report covers')) || [];
  check('5f. the contents slide names the lists', contents.some(c => c.includes('everyone ranked (teams, GMOs, OPMs, managers, PMOs)')), contents.join(' | ').slice(0, 700));
  if (process.env.SHOTS) fs.copyFileSync(file, path.join(process.env.SHOTS, 'annual-deck.pptx'));
  fs.rmSync(dir, { recursive: true, force: true });
});

check('6. no page error anywhere', errs.length === 0, errs.join(' || '));
await browser.close();
await new Promise(r => server.close(r));
for (const o of ok) process.stdout.write('  ok   ' + o + '\n');
for (const f of fail) process.stdout.write('  FAIL ' + f + '\n');
process.stdout.write('\n' + ok.length + ' passed, ' + fail.length + ' failed of ' + (ok.length + fail.length) + '\n');
process.exit(fail.length ? 1 : 0);
