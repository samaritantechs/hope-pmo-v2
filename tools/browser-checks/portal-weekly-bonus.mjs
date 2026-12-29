/* THE WEEKLY BONUS IN A REAL BROWSER (handbook Part 322): the REAL public/app.html, public/mod/bonus.js, accom.js and points.js against the REAL server over the repository's
   own fake database. Held:

     1. the benchmark card keeps the figures of every role when another role is chosen and the first is chosen again (the owner: "doesnt recover the data saved for the roles after rechoosing another role");
     2. every week is its own report: the arrows carry the week across Accommodation, Points and Earners, and a week that is not over offers no payment;
     3. the earners: the counters, the table of what each role can earn (office roles of the three PMO units at half), one "paid" for both pieces and taking it back;
     4. the Excel of the earners only, with what each was paid for;
     5. a role ticked for one of the two reports only sees all three screens and no benchmark card; a phone's width does not scroll the page sideways.

   Lives OUTSIDE test/ on purpose: it needs a browser. To run it: node tools/browser-checks/portal-weekly-bonus.mjs (CHROME and SHOTS as the others). Made-up people only. */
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
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));
const { portalApi } = await import(path.join(ROOT, 'api/_lib/portal-core.js'));
const { weekMondayKey, addDaysKey } = await import(path.join(ROOT, 'api/_lib/time.js'));

const NOW = Date.now();
const THIS_MON = weekMondayKey(NOW), WEEK = addDaysKey(THIS_MON, -7), PREV = addDaysKey(THIS_MON, -14);
const T = (team, o = {}) => ({ team, zone: 'DAR EAST', team_code: team.slice(0, 3) + ' 1', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, ...o });
const PM = (metric, name, value, week) => ({ period: 'week', period_start: week, metric, scope: 'team', name, value, basis: 100, pct: null, recorded_at: addDaysKey(week, 7) + 'T07:00:00.000Z' });
const BR = (name, team, o = {}) => ({ name, team, dials: 10, calls: 5, duration: 600, otherDuration: 0, portfolio: 8, nonPortfolio: 2, connected: 5, customers: 5, pfDials: 9, pfCalls: 5, ...o });
const good = team => [PM('sales', team, 90, WEEK), PM('collection', team, 90, WEEK), PM('recovery', team, 90, WEEK)];
const BENCH = { GMO: { sales: 90, collection: 90, recovery: 90, amount: 50000 }, MANAGER: { sales: 90, collection: 90, recovery: 90, amount: 40000 } };
const GENERAL = [
  { level: 'BRONZE', min: 50, bonus: 5000 }, { level: 'SILVER', min: 100, bonus: 9000 }, { level: 'GOLD', min: 200, bonus: 12000 },
  { level: 'TITANIUM', min: 250, bonus: 20000 }, { level: 'PREMIUM', min: 500, word: 'Legend' },
];
const data = {
  // the expected officer collects points from early collection and calls only (handbook Part 354): 90% early at 3 points a percent is the 270 the check below pins
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'ACCOMMODATION_BENCHMARKS', value: JSON.stringify(BENCH) }, { key: 'POINTS_ROLE_WEIGHTS', value: JSON.stringify({ 'EXPECTED OFFICER': { early: 3 } }) }],
  accommodation_payouts: [], points_payouts: [], points_call_weeks: [],
  teams: [T('KONGOWE', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER', expected: 'HAWA EXPECTED' }), T('MBEZI', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' }), T('TEGETA', { manager: 'PILI MANAGER' })],
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'FINANCE DESK', tabs: ['accomrep'] }],
  access_codes: [
    { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
    { code: 'FIN1', name: 'THE FINANCE MANAGER', role: 'FINANCE DESK', teams: [], tabs: [], supervisor: null },
  ],
  performance_records: [...good('KONGOWE'), ...good('MBEZI'), PM('sales', 'TEGETA', 200, WEEK), PM('sales', 'TEGETA', 200, PREV)],
  call_users: [{ name: 'ASHA OFFICER', role: 'FIELD OFFICER' }, { name: 'BAKARI OFFICER', role: 'FIELD OFFICER' }],
  staff_registry: [], audit_log: [], checklist_entries: [], followup_photos: [], call_logs: [], call_agents: [], followup_status: [], followup_comments: [],
  repayment_snapshots: ['PAID', 'UNPAID'].map((status, i) => ({ snapshot_type: 'initial', snapshot_date: WEEK, team: 'KONGOWE', ref: 'E' + i, payment_expected: i ? 100 : 900, arrears: status === 'PAID' ? 0 : 100,
    todays_status: status, upload_batch: 'e1', created_at: WEEK + 'T04:00:00Z' })),
  defaulter_snapshots: [], advance_requests: [], team_holders: [], claudian_chats: [],
};
const BOARD = [BR('GRACE GMO', 'KONGOWE', { pfCalls: 12 }), BR('ASHA OFFICER', 'KONGOWE', { pfCalls: 60, pfDials: 70, duration: 1200 }), BR('BAKARI OFFICER', 'MBEZI', { pfCalls: 0, pfDials: 6, duration: 30 })];
const db = fakeDb(data, { rpc: { call_board_rollup: () => ({ w: BOARD, t: [], min: 5, pf: true }) } });
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};
await portalApi(db, { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings'], allTabs: true }, 'pointsConfigSave', { what: 'ladder', role: '*', levels: GENERAL }, NOW);

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 700) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name), fullPage: false }); };
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); } };
const settle = (page, ms = 450) => page.waitForTimeout(ms);
async function pageOf(label, viewport = { width: 1366, height: 900 }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(12000);
  return { page, ctx };
}
async function signIn(page, code) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', code);
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.waitForSelector('#nav button');
}
const viewText = page => page.evaluate(() => (document.getElementById('view') || {}).textContent.replace(/\s+/g, ' '));
const toastText = page => page.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
const waitToast = (page, rx) => page.waitForFunction(r => new RegExp(r).test((document.getElementById('toast') || {}).textContent || ''), rx.source, { timeout: 8000 });
const pill = (page, label) => page.locator('#view .grpbar .pill', { hasText: label }).first();
/** Wait until a screen of the bonus has drawn the asked week. */
const drawn = (page, view, weekOf) => page.waitForFunction(([v, w]) => S.view === v && !!S.args && (!w || S.args.weekOf === w) && !!document.querySelector('#view .grpbar') && /\u2192/.test((document.getElementById('view') || {}).textContent || ''), [view, weekOf || ''], { timeout: 12000 }).then(() => settle(page));
const kpis = page => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#view .kpis .kpi')].map(k => [((k.querySelector('.l') || {}).textContent || '').split(' / ').pop().trim(), ((k.querySelector('.v') || {}).textContent || '').trim()])));
const names = page => page.evaluate(() => { const hs = [...document.querySelectorAll('#mainCard thead th')].map(th => th.textContent.trim()); const i = hs.findIndex(h => /^(Name|Jina)$/.test(h)); return [...document.querySelectorAll('#mainCard tbody tr[data-i]')].map(tr => (tr.children[i].textContent || '').trim()); });
const openRow = async (page, name) => {
  const i = (await names(page)).indexOf(name);
  if (i < 0) throw new Error('no row for ' + name);
  await page.locator('#mainCard tbody tr[data-i]').nth(i).click();
  await page.waitForFunction(() => /block|flex/.test(document.getElementById('drawerBg').style.display) && document.querySelector('#drawer h3'));
  await page.waitForTimeout(150);
};
const drawerText = page => page.evaluate(() => (document.getElementById('drawer') || {}).textContent.replace(/\s+/g, ' '));
const boxes = page => page.evaluate(() => ['Sales', 'Collection', 'Recovery', 'Amount'].map(k => (document.getElementById('accomBench' + k) || {}).value));
const pick = async (page, role) => { await page.selectOption('#accomBenchRole', role); await page.waitForTimeout(120); };

/* 1. THE BENCHMARK CARD -------------------------------------------------------------------------------------------------------------------------------------------------------- */
const admin = await pageOf('admin');
await section('1', async () => {
  const { page } = admin;
  await signIn(page, 'ADM1');
  await page.locator('#nav button[data-v="grp_finance"]').click(); await settle(page);
  await pill(page, 'Weekly bonus').click(); await drawn(page, 'accomrep', WEEK);
  await page.waitForSelector('#accomBenchRole');
  await pick(page, 'GMO');
  const a = await boxes(page);
  await pick(page, 'MANAGER');
  const b = await boxes(page);
  await pick(page, 'GMO');
  const c = await boxes(page);
  check('1a. GMO, then MANAGER, then GMO again: each choice shows that role\'s saved figures, the second choice of GMO as the first', a.join() === '90,90,90,50000' && b.join() === '90,90,90,40000' && c.join() === a.join(), JSON.stringify([a, b, c]));
  await pick(page, 'OPM');
  const d = await boxes(page);
  const txt = await page.evaluate(() => document.getElementById('accomBenchCard').textContent);
  check('1b. a role with no benchmark shows empty boxes and says it is not enrolled', d.join() === ',,,' && /is not enrolled/.test(txt), JSON.stringify(d));
  await pick(page, 'MANAGER');
  await page.fill('#accomBenchAmount', '45000');
  await page.locator('#accomBenchSave').click();
  await waitToast(page, /Saved: MANAGER/);
  await drawn(page, 'accomrep', WEEK); await page.waitForSelector('#accomBenchRole');
  const e = await boxes(page);
  await pick(page, 'GMO'); await pick(page, 'MANAGER');
  const f = await boxes(page);
  check('1c. saving MANAGER keeps the new figure, and it is still there after choosing another role and coming back', e.join() === '90,90,90,45000' && f.join() === '90,90,90,45000', JSON.stringify([e, f]));
  await pick(page, 'MANAGER'); await page.fill('#accomBenchAmount', '40000'); await page.locator('#accomBenchSave').click(); await waitToast(page, /Saved: MANAGER/); await drawn(page, 'accomrep', WEEK);
  await shot(page, 'weekly-bonus-accommodation.png');
});

/* 2. EVERY WEEK ITS OWN REPORT ----------------------------------------------------------------------------------------------------------------------------------------------------- */
await section('2', async () => {
  const { page } = admin;
  await pill(page, 'Earners').click(); await drawn(page, 'bonusearn', WEEK);
  check('2a. the earners of the last full week: five people, not the officer who spoke to nobody', (await names(page)).sort().join('|') === 'ASHA OFFICER|GRACE GMO|HAWA EXPECTED|MUSA MANAGER|PILI MANAGER', (await names(page)).join('|'));
  await page.locator('[data-week-step="-1"]').click(); await drawn(page, 'bonusearn', PREV);
  const older = await names(page);
  check('2b. the week before is its own list: only the manager whose sales were measured that week', older.join() === 'PILI MANAGER', older.join('|'));
  check('2c. and it says it is an earlier week', /An earlier week/.test(await viewText(page)));
  await pill(page, 'Points').click(); await drawn(page, 'pointsrep', PREV);
  await pill(page, 'Accommodation').click(); await drawn(page, 'accomrep', PREV);
  check('2d. the chosen week follows from Earners to Points to Accommodation', new RegExp(PREV).test(await viewText(page)));
  await page.locator('[data-week-set=""]').click(); await drawn(page, 'accomrep', WEEK);
  await page.locator('[data-week-step="1"]').click(); await drawn(page, 'accomrep', THIS_MON);
  const txt = await viewText(page);
  check('2e. the running week says it is not over, its arrow forward is dead, and nothing can be marked paid', /not over yet/.test(txt) && await page.evaluate(() => !!document.querySelector('[data-week-step="1"]').disabled), txt.slice(0, 200));
  await pill(page, 'Earners').click(); await drawn(page, 'bonusearn', THIS_MON);
  const cur = await names(page);
  if (cur.length) {
    await openRow(page, cur[0]);
    check('2f. in the running week a person\'s card offers no payment', !(await page.evaluate(() => !!document.getElementById('bnPayBtn'))) && /The week is not over/.test(await drawerText(page)), await drawerText(page));
    await page.evaluate(() => closeDrawer());
  } else check('2f. in the running week there is somebody to look at (the fixture has calls this week)', false, 'no rows');
  await page.locator('[data-week-set=""]').click(); await drawn(page, 'bonusearn', WEEK);
});

/* 3. THE EARNERS, THE ROLE TABLE, AND ONE PAYMENT FOR BOTH ------------------------------------------------------------------------------------------------------------------------- */
await section('3', async () => {
  const { page } = admin;
  const k = await kpis(page);
  check('3a. the counters: 5 earners, accommodation 90,000, points 64,000, total 154,000 to pay and all of it still to pay', k['Earners'] === '5' && k['Accommodation'] === 'TZS 90,000' && k['Points bonus'] === 'TZS 64,000' && k['Total to pay'] === 'TZS 154,000' && k['Still to pay'] === 'TZS 154,000', JSON.stringify(k));
  const fold = page.locator('#view details.fold summary', { hasText: 'What each role can earn' });
  await fold.click(); await page.waitForTimeout(150);
  const table = await page.evaluate(() => [...document.querySelectorAll('#view details.fold tbody tr')].map(tr => [...tr.children].map(td => td.textContent.replace(/\s+/g, ' ').trim())));
  const rowOf = r => table.find(x => x[0].indexOf(r) === 0) || [];
  check('3b. the table: GMO 50,000 accommodation and the general ladder; PMO COLLECTION at half (a TITANIUM of 10,000, marked "half"), with no accommodation', /50,000/.test(rowOf('GMO')[1] || '') && /20,000/.test(rowOf('GMO')[5] || '') && /half/.test(rowOf('PMO COLLECTION')[0] || '') && /10,000/.test(rowOf('PMO COLLECTION')[5] || '') && rowOf('PMO COLLECTION')[1] === '\u2014', JSON.stringify([rowOf('GMO'), rowOf('PMO COLLECTION')]));
  check('3c. the office roles are Early Collection, Collection and Recovery only: a field role keeps the whole amounts', ['EXPECTED OFFICER', 'PMO COLLECTION', 'RECOVERY OFFICER'].every(r => /half/.test(rowOf(r)[0] || '')) && ['FIELD OFFICER', 'BIKE OFFICER', 'LEGAL', 'MANAGER', 'CREDIT ANALYST'].every(r => !/half/.test(rowOf(r)[0] || '')), JSON.stringify(table.map(x => x[0])));
  await openRow(page, 'GRACE GMO');
  let d = await drawerText(page);
  check('3d. GRACE\'s card: accommodation 50,000 and points 20,000, and one button for both (TZS 70,000)', /50,000/.test(d) && /20,000/.test(d) && /TZS 70,000/.test(d) && await page.evaluate(() => /70,000/.test(document.getElementById('bnPayBtn').textContent)), d.slice(0, 500));
  await shot(page, 'weekly-bonus-earner-card.png');
  await page.locator('#bnPayBtn').click();
  await waitToast(page, /Marked paid/);
  await drawn(page, 'bonusearn', WEEK);
  await page.waitForFunction(() => /84,000/.test(document.getElementById('view').textContent), null, { timeout: 8000 });
  const after = await kpis(page);
  check('3e. both pieces are written down and the counters follow: 84,000 still to pay, one person fully paid', db._dump('accommodation_payouts').length === 1 && db._dump('points_payouts').length === 1 && after['Still to pay'] === 'TZS 84,000' && /1 fully paid/.test(await viewText(page)) && !/wameshalipwa/.test(await viewText(page)), JSON.stringify(after));
  await openRow(page, 'GRACE GMO');
  d = await drawerText(page);
  check('3f. a paid card offers no second payment, only taking it back', !(await page.evaluate(() => !!document.getElementById('bnPayBtn'))) && /Take back "paid"/.test(d), d.slice(0, 500));
  await page.locator('#drawer button', { hasText: 'Take back "paid"' }).click();
  await waitToast(page, /Taken back/);
  await page.waitForFunction(() => /154,000/.test([...document.querySelectorAll('#view .kpis .kpi')].map(k => k.textContent).join(' ')) && !/84,000/.test(document.getElementById('view').textContent), null, { timeout: 8000 });
  check('3g. taking it back deletes both records', db._dump('accommodation_payouts').length === 0 && db._dump('points_payouts').length === 0, JSON.stringify([db._dump('accommodation_payouts'), db._dump('points_payouts')]));
  await shot(page, 'weekly-bonus-earners.png');
});

/* 4. THE EXCEL OF THE EARNERS -------------------------------------------------------------------------------------------------------------------------------------------------------- */
await section('4', async () => {
  const { page } = admin;
  const btn = page.locator('#view button', { hasText: 'Weekly bonus report (Excel)' });
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), btn.click()]);
  const file = await dl.path();
  const sheet = fs.readFileSync(file, 'utf8');
  if (SHOTS) fs.copyFileSync(file, path.join(SHOTS, 'weekly-bonus.xls'));
  const heads = [...sheet.matchAll(/<th[^>]*>(.*?)<\/th>/g)].map(m => m[1]);
  check('4a. the file: its week in its name, earners only, and the columns asked for', /\.xls$/.test(dl.suggestedFilename()) && /GRACE GMO/.test(sheet) && /PILI MANAGER/.test(sheet) && !/BAKARI OFFICER/.test(sheet)
    // one language at a time since Part 338: the page opens in English, and so does the file (tools/browser-checks/portal-language-lists.mjs holds the Swahili of it)
    && ['Name', 'Role', 'Place', 'Sales %', 'Collection %', 'Recovery %', 'Accommodation bonus (TZS)', 'Points from calls', 'Points from everything else', 'Points bonus (TZS)', 'Total bonus (TZS)'].every(h => heads.some(x => x.replace(/^.*<th>/, '') === h))
    && !heads.some(x => / \/ /.test(x)),
  dl.suggestedFilename() + ' ' + JSON.stringify(heads));
  check('4a2. the place (a leader\'s teams) is the LAST column of the file, after the total (handbook Part 326)',
    heads[heads.length - 1] === 'Place' && heads.findIndex(x => /^Total bonus/.test(x)) === heads.length - 2, JSON.stringify(heads));
  check('4b. the totals row: accommodation 90,000, points bonus 64,000, total 154,000', /90000|90,000/.test(sheet) && /64000|64,000/.test(sheet) && /154000|154,000/.test(sheet), sheet.slice(-1500));
  check('4c. and it says who is in it', /Earners only/.test(sheet));
});

/* 5. A ROLE TICKED FOR ONE REPORT ONLY, ON A PHONE ------------------------------------------------------------------------------------------------------------------------------------ */
await section('5', async () => {
  const { page, ctx } = await pageOf('finance-phone', { width: 390, height: 844 });
  await signIn(page, 'FIN1');
  await page.evaluate(() => go('accomrep')); await drawn(page, 'accomrep', WEEK);
  const bars = await page.evaluate(() => [...document.querySelectorAll('#view .grpbar .pill')].map(b => b.textContent.trim()));
  check('5a. ticked for the accommodation report only, a role sees all three screens of the weekly bonus and no benchmark card', ['Accommodation', 'Points', 'Earners'].every(t => bars.some(b => b.indexOf(t) >= 0)) && !(await page.evaluate(() => !!document.getElementById('accomBenchCard'))), JSON.stringify(bars));
  for (const [view, label] of [['accomrep', 'Accommodation'], ['pointsrep', 'Points'], ['bonusearn', 'Earners']]) {
    await pill(page, label).click(); await drawn(page, view, WEEK);
    const w = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }));
    check('5b. ' + label + ': the page does not scroll sideways on a phone', w.doc <= w.win + 1, JSON.stringify(w));
    await shot(page, 'weekly-bonus-phone-' + view + '.png');
  }
  await ctx.close();
});

await admin.ctx.close();
await browser.close();
server.close();
check('6. no page error anywhere', !errs.length, errs.slice(0, 4).join(' | '));
for (const n of ok) console.log('  ok   ' + n);
for (const n of fail) console.log('  FAIL ' + n);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
