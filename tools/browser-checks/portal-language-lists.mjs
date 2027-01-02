/* ONE LANGUAGE AT A TIME, AND A ROLE SORTER ON THE WEEKLY BONUS LISTS, IN A REAL BROWSER (handbook Part 338): the REAL public/app.html, public/mod/bonus.js,
   points.js and accom.js against the REAL server over the repository's own fake database. The owner, 28 Dec 2026: "Role sorter on Orodha / List at ripoti ya
   pointing please" ... "At bonus earners too.. the lists are confusing me" ... "Have the headers in English only and I fact build the Sw and English tables so
   someone who needs sw the top switch should work" ... "a two language standard that's not mixed but my loan vocabs in English shouldn't change". Held:

     1. the Points list opens in ENGLISH, with the role sorter on the list card's title line: "All roles" and one entry for each value of the Role column;
     2. a role chosen narrows the list, its count, its total row and the list's own Excel, CSV and JPG; the counters above stay everybody's; the picture
        carries no dropdown; a search works inside the role chosen;
     3. the choice goes with the week arrows (a role nobody of that week carries stays in the box at nought) and is forgotten on another tab; the big
        "Weekly bonus report (Excel)" writes every earner whatever the sorter says;
     4. ONE PRESS OF THE TOP SWITCH turns the list card, the headers, the cell words and the line underneath to Swahili with nothing asked and the role
        still chosen, on all three lists; Sales, Collection and Recovery read the same in both; the device remembers the choice through a reload;
     5. with something typed on the screen the switch ASKS FIRST: "No" changes nothing, "Yes" switches;
     6. the admin's supervising view of Accommodation has the sorter too; on a phone the title line wraps, nothing scrolls sideways and the sorter works;
     7. another screen's list card follows the switch and carries no sorter.

   This is the check that found, before it shipped, that a page somebody had TYPED their code into never counted as quiet (the sign-in box keeps the code), so
   a switch that waited for a quiet page redrew nothing: the switch does not wait, it asks (5). (The quiet test itself no longer counts that box: Part 339.)

   Lives OUTSIDE test/ on purpose: it needs a browser. To run it: node tools/browser-checks/portal-language-lists.mjs (CHROME and SHOTS as the others).
   Made-up people only. */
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
const T = (team, code, o = {}) => ({ team, zone: 'DAR EAST', team_code: code, gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, ...o });
const PM = (metric, name, value, week) => ({ period: 'week', period_start: week, metric, scope: 'team', name, value, basis: 100, pct: null, recorded_at: addDaysKey(week, 7) + 'T07:00:00.000Z' });
const BR = (name, team, o = {}) => ({ name, team, dials: 10, calls: 5, duration: 600, otherDuration: 0, portfolio: 8, nonPortfolio: 2, connected: 5, customers: 5, pfDials: 9, pfCalls: 5, ...o });
const good = team => [PM('sales', team, 90, WEEK), PM('collection', team, 90, WEEK), PM('recovery', team, 90, WEEK)];
const BENCH = { GMO: { sales: 90, collection: 90, recovery: 90, amount: 50000 }, MANAGER: { sales: 90, collection: 90, recovery: 90, amount: 40000 } };
const GENERAL = [
  { level: 'BRONZE', min: 50, bonus: 5000 }, { level: 'SILVER', min: 100, bonus: 9000 }, { level: 'GOLD', min: 200, bonus: 12000 },
  { level: 'TITANIUM', min: 250, bonus: 20000 }, { level: 'PREMIUM', min: 500, word: 'Legend' },
];
const data = {
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'ACCOMMODATION_BENCHMARKS', value: JSON.stringify(BENCH) }, { key: 'POINTS_ROLE_WEIGHTS', value: JSON.stringify({ 'EXPECTED OFFICER': { early: 3 } }) }],
  accommodation_payouts: [], points_payouts: [], points_call_weeks: [],
  teams: [T('KONGOWE', 'KON 1', { gmo: 'THE GMO', manager: 'FIRST MANAGER', expected: 'EARLY OFFICER' }), T('MBEZI', 'MBE 1', { gmo: 'THE GMO', manager: 'FIRST MANAGER' }), T('TEGETA', 'TEG 1', { manager: 'SECOND MANAGER' })],
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'FINANCE DESK', tabs: ['accomrep'] }],
  access_codes: [
    { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
    { code: 'FIN1', name: 'THE FINANCE DESK', role: 'FINANCE DESK', teams: [], tabs: [], supervisor: null },
  ],
  performance_records: [...good('KONGOWE'), ...good('MBEZI'), PM('sales', 'TEGETA', 200, WEEK), PM('sales', 'TEGETA', 200, PREV)],
  call_users: [{ name: 'FIRST OFFICER', role: 'FIELD OFFICER' }, { name: 'SECOND OFFICER', role: 'FIELD OFFICER' }],
  staff_registry: [], audit_log: [], checklist_entries: [], followup_photos: [], call_logs: [], call_agents: [], followup_status: [], followup_comments: [],
  // The early officer earns from early collection alone (handbook Part 354): 900 of 1,000 paid on KONGOWE's early sheet of the week is 90%, at 3 points a percent the 270 points this check counts on.
  repayment_snapshots: ['PAID', 'UNPAID'].map((status, i) => ({ snapshot_type: 'initial', snapshot_date: WEEK, team: 'KONGOWE', ref: 'E' + i, payment_expected: i ? 100 : 900, arrears: status === 'PAID' ? 0 : 100,
    todays_status: status, upload_batch: 'e1', created_at: WEEK + 'T04:00:00Z' })),
  defaulter_snapshots: [], advance_requests: [], team_holders: [], claudian_chats: [],
};
const BOARD = [BR('THE GMO', 'KONGOWE', { pfCalls: 12 }), BR('FIRST OFFICER', 'KONGOWE', { pfCalls: 60, pfDials: 70, duration: 1200 }), BR('SECOND OFFICER', 'MBEZI', { pfCalls: 0, pfDials: 6, duration: 30 })];
const db = fakeDb(data, { rpc: { call_board_rollup: () => ({ w: BOARD, t: [], min: 5, pf: true }) } });
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};
await portalApi(db, { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings'], allTabs: true }, 'pointsConfigSave', { what: 'ladder', role: '*', levels: GENERAL }, NOW);

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 900) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name), fullPage: false }); };
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 300)); } };
const settle = (page, ms = 450) => page.waitForTimeout(ms);
/** A page whose yes/no questions are answered by `p.say` and written down in `p.asked`. */
async function pageOf(label, viewport = { width: 1366, height: 900 }) {
  const ctx = await browser.newContext({ viewport, acceptDownloads: true });
  const page = await ctx.newPage();
  const p = { page, ctx, say: true, asked: [] };
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.on('dialog', d => { p.asked.push(d.message()); return p.say ? d.accept() : d.dismiss(); });
  page.setDefaultTimeout(12000);
  return p;
}
async function signIn(page, code) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', code);
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.waitForSelector('#nav button');
}
/* The tabs of Finance's bar follow the switch (since the whole system reads one language at a time), so a tab is found by its name in either one. */
const PILL = { 'Weekly bonus': /Weekly bonus|Bonasi za wiki/, Points: /Points|Pointi/, Accommodation: /Accommodation|Malazi/, Earners: /Earners|Wanaostahili/ };
const pill = (page, label) => page.locator('#view .grpbar .pill', { hasText: PILL[label] || label }).first();
/** Wait until a screen of the bonus has drawn the asked week, with its list card up. */
const drawn = (page, view, weekOf) => page.waitForFunction(([v, w]) => S.view === v && !!S.args && (!w || S.args.weekOf === w) && !!document.querySelector('#view .grpbar') && !!document.querySelector('#mainCard .card-h')
  && /\u2192/.test((document.getElementById('view') || {}).textContent || ''), [view, weekOf || ''], { timeout: 12000 }).then(() => settle(page));
/** Wait until the list card is drawn in a language: its title is the word given. */
const titled = (page, word) => page.waitForFunction(w => { const h = document.querySelector('#mainCard .card-h'); return !!h && !!h.firstChild && (h.firstChild.textContent || '').trim() === w; }, word, { timeout: 12000 }).then(() => settle(page));
const openBonus = async (page, view, label, week) => { await page.locator('#nav button[data-v="grp_finance"]').click(); await settle(page); await pill(page, 'Weekly bonus').click(); await drawn(page, 'accomrep', week); if (view !== 'accomrep') { await pill(page, label).click(); await drawn(page, view, week); } };
const kpis = page => page.evaluate(() => [...document.querySelectorAll('#view .kpis .kpi')].map(k => (k.textContent || '').replace(/\s+/g, ' ').trim()));
const lang = page => page.evaluate(() => ({ btn: document.getElementById('langBtn').textContent, kept: localStorage.getItem('hopeLang2'), old: localStorage.getItem('hopeLang') }));
/** The list card as the page drew it. */
const card = page => page.evaluate(() => {
  const t = el => (el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '');
  const c = document.getElementById('mainCard');
  if (!c) return null;
  const h = c.querySelector('.card-h'), sel = c.querySelector('#bnRole'), tot = c.querySelector('tbody tr.totrow');
  const sub = t(c.querySelector('.card-h .sub'));
  return {
    title: h && h.firstChild && h.firstChild.nodeType === 3 ? h.firstChild.textContent.trim() : '',
    label: t(c.querySelector('label[for="bnRole"]')),
    inTitle: !!(sel && h && h.contains(sel)), filter: sel ? sel.getAttribute('data-filter') : '',
    options: sel ? [...sel.options].map(o => o.textContent) : [], values: sel ? [...sel.options].map(o => o.value) : [], chosen: sel ? sel.value : null,
    count: (/^([\d,]+) \/ ([\d,]+)/.exec(sub) || []).slice(1, 3).join('/'),
    placeholder: (c.querySelector('#tblQ') || {}).placeholder || '',
    heads: [...c.querySelectorAll('thead th')].map(th => t(th).replace(/\s*[\u25B2\u25BC].*$/, '')),
    rows: [...c.querySelectorAll('tbody tr[data-i]')].map(tr => [...tr.children].map(t)),
    total: tot ? [...tot.children].map(t) : [],
    foot: t(c.querySelector('.tblfoot')), empty: t(c.querySelector('.msg')),
  };
});
const colOf = (c, head) => c.rows.map(r => r[c.heads.indexOf(head)]);
/** What the sorter must offer for a list drawn whole: "all" with the number of rows, then each value of the Role column with how many rows say it, in order. */
const offered = (c, roleHead, all, unknown) => {
  const n = {}; for (const v of colOf(c, roleHead)) { const k = v || '-'; n[k] = (n[k] || 0) + 1; }
  const keys = Object.keys(n).sort((a, b) => (a === '-') - (b === '-') || (a < b ? -1 : a > b ? 1 : 0));
  return [all + ' (' + c.rows.length + ')', ...keys.map(k => (k === '-' ? unknown : k) + ' (' + n[k] + ')')];
};
const choose = async (page, role) => { await page.selectOption('#bnRole', role); await settle(page, 300); };
const download = async (page, locator) => { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), locator.click()]); return { name: dl.suggestedFilename(), text: fs.readFileSync(await dl.path(), 'utf8') }; };
const num = s => Number(String(s || '').replace(/[^\d.-]/g, '')) || 0;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const NO_SLASH = xs => xs.every(x => !/ \/ /.test(x));
const SW_WORDS = /Orodha|Wadhifa|Nyadhifa|Jina|Jumla|JUMLA|Tafuta|Inaonyesha|walioorodheshwa|waliopata|Timu|Hali|Imelipwa|Kiasi|gusa safu|Wiki /;
const EN_WORDS = /\bList\b|\bRole\b|All roles|\bName\b|\bTotal\b|TOTAL|Search this list|Showing|listed|earners|\bTeams\b|\bPlace\b|\bStatus\b|\bPaid\b|\bAmount\b|tap a row|Week /;
/** The card's own words (never the rows: a role, a team and a name are data). */
const wordsOf = c => [c.title, c.label, c.options[0] || '', c.placeholder, c.foot, c.empty, (c.total[1] || c.total[0] || ''), ...c.heads].join(' | ');

const EN = {
  points: ['Role', 'Name', 'Calls', 'Performance', 'Tasks', 'Follow-up', 'Total', 'Weaknesses', 'Level', 'Bonus (TZS)', 'Word', 'Status', 'Paid', 'Teams'],
  earners: ['Name', 'Role', 'Sales %', 'Collection %', 'Recovery %', 'Accommodation bonus (TZS)', 'Points from calls', 'Points from everything else', 'Points bonus (TZS)', 'PREMIUM word', 'Total bonus (TZS)', 'Paid', 'Place'],
  accom: ['Role', 'Name', 'Sales', 'Early Col', 'Collection', 'Recovery', 'Status', 'Amount', 'Paid', 'Teams'],
};
const SW = {
  points: ['Wadhifa', 'Jina', 'Simu', 'Utendaji', 'Kazi', 'Ufuatiliaji', 'Jumla', 'Udhaifu', 'Kiwango', 'Bonasi (TZS)', 'Neno', 'Hali', 'Imelipwa', 'Timu'],
  earners: ['Jina', 'Wadhifa', 'Sales %', 'Collection %', 'Recovery %', 'Malazi TZS', 'Pointi za simu', 'Pointi nyingine', 'Bonasi ya pointi TZS', 'Neno la PREMIUM', 'Jumla ya bonasi TZS', 'Imelipwa', 'Timu'],
  accom: ['Wadhifa', 'Jina', 'Sales', 'Early Col', 'Collection', 'Recovery', 'Hali', 'Kiasi', 'Imelipwa', 'Timu'],
};
/** The headings of a list are the screen's own, in one language, in the screen's order (a column the week has nothing for is not drawn). */
const headsAre = (c, list) => { const h = c.heads.filter(x => x !== 'S/N'); let at = -1; return h.length >= 6 && h.every(x => { const i = list.indexOf(x, at + 1); if (i < 0) return false; at = i; return true; }); };

/* 1. THE POINTS LIST OPENS IN ENGLISH, WITH THE ROLE SORTER ------------------------------------------------------------------------------------------------------------ */
const A = await pageOf('admin');
let pointsAll = null, kpisAll = null;
await section('1', async () => {
  const { page } = A;
  await signIn(page, 'ADM1');
  const l = await lang(page);
  check('1a. a device that never chose opens in English: the switch offers SW, the start stores nothing (a choice is stored at a press), and the old key is neither read nor written', l.btn === 'SW' && l.kept === null && l.old === null, l);
  await openBonus(page, 'pointsrep', 'Points', WEEK);
  const c = pointsAll = await card(page);
  kpisAll = await kpis(page);
  check('1b. the list card: "List", then the sorter on the title line (a label "Role" and the core\'s own filter box), then the count and the downloads', c.title === 'List' && c.label === 'Role' && c.inTitle && c.filter === 'rolef' && c.count === c.rows.length + '/' + c.rows.length && c.chosen === '', c);
  const want = offered(c, 'Role', 'All roles', '(role not known)');
  check('1c. the sorter offers "All roles" and exactly what the Role column says, each with how many rows say it, in order',
    same(c.options, want) && same(c.options, ['All roles (6)', 'EXPECTED OFFICER (1)', 'FIELD OFFICER (2)', 'GMO (1)', 'MANAGER (2)']), [c.options, want]);
  check('1d. the headings are English, one language each, in the screen\'s order: the role and the name first, the teams last', headsAre(c, EN.points) && NO_SLASH(c.heads) && c.heads[1] === 'Role' && c.heads[2] === 'Name' && c.heads[c.heads.length - 1] === 'Teams', c.heads);
  check('1e. the search box and the line under the list are English', c.placeholder === 'Search this list' && c.foot === 'Showing 6 of 6 \u00b7 6 listed \u00b7 tap a row for the details and to mark it paid \u00b7 blank = not measured', [c.placeholder, c.foot]);
  check('1f. the total row is named TOTAL, and no word of the card is Swahili', (c.total[1] || c.total[0]) === 'TOTAL' && !SW_WORDS.test(wordsOf(c)), wordsOf(c));
  const chips = [...new Set([].concat(colOf(c, 'Status'), colOf(c, 'Paid')).filter(Boolean))];
  check('1g. the words inside the cells are English too', chips.length > 0 && chips.every(x => ['Not yet', 'Locked', 'Not measured', 'Blacklisted', 'Yes'].includes(x)), chips);
  await shot(page, 'language-points-en.png');
});

/* 2. A ROLE CHOSEN ----------------------------------------------------------------------------------------------------------------------------------------------------- */
await section('2', async () => {
  const { page } = A;
  await choose(page, 'MANAGER');
  const c = await card(page);
  check('2a. MANAGER: the two managers and nobody else; the count says 2 of 6, the line under the list too, and the box still says MANAGER',
    same(colOf(c, 'Name').sort(), ['FIRST MANAGER', 'SECOND MANAGER']) && colOf(c, 'Role').every(r => r === 'MANAGER') && c.count === '2/6' && /^Showing 2 of 6 \u00b7 6 listed/.test(c.foot) && c.chosen === 'MANAGER', c);
  check('2b. the sorter still offers every role with the numbers of the whole list', same(c.options, pointsAll.options), c.options);
  check('2c. the counters above the list are still everybody\'s', same(await kpis(page), kpisAll) && kpisAll.length >= 4, [kpisAll, await kpis(page)]);
  const ti = c.heads.indexOf('Total'), sum = c.rows.reduce((t, r) => t + num(r[ti]), 0), all = pointsAll.rows.reduce((t, r) => t + num(r[pointsAll.heads.indexOf('Total')]), 0);
  check('2d. the total row adds up the rows shown, not the whole list', num(c.total[ti]) === sum && sum > 0 && sum < all && num(pointsAll.total[ti]) === all, [c.total, sum, all]);
  const xls = await download(page, page.locator('#mainCard [data-xls="mainCard"]'));
  const xh = [...xls.text.matchAll(/<th[^>]*>(.*?)<\/th>/g)].map(m => m[1].replace(/<[^>]+>/g, ''));
  check('2e. the list\'s own Excel holds the rows shown, under the English headings', /FIRST MANAGER/.test(xls.text) && /SECOND MANAGER/.test(xls.text) && !/THE GMO|FIRST OFFICER|SECOND OFFICER|EARLY OFFICER/.test(xls.text) && xh.includes('Role') && xh.includes('Name') && NO_SLASH(xh), [xls.name, xh]);
  const csv = await download(page, page.locator('#mainCard [data-csv="mainCard"]'));
  const lines = csv.text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(x => x.trim());
  check('2f. and so does its CSV: the headings and two people', /Role/.test(lines[0]) && /Name/.test(lines[0]) && !/ \/ /.test(lines[0]) && lines.filter(x => /MANAGER/.test(x)).length === 2 && !lines.some(x => /THE GMO|OFFICER/.test(x)), lines.slice(0, 4));
  await page.evaluate(() => { window.__drawn = []; const was = XMLSerializer.prototype.serializeToString; XMLSerializer.prototype.serializeToString = function (n) { const s = was.call(this, n); window.__drawn.push(s); return s; }; });
  const jpg = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.locator('#mainCard [data-jpg="mainCard"]').click()]).then(x => x[0].suggestedFilename());
  const pic = await page.evaluate(() => window.__drawn.join('\n'));
  check('2g. the JPG is the list shown, with no dropdown in the picture', /\.jpg$/.test(jpg) && /FIRST MANAGER/.test(pic) && !/<select|bnRole|All roles|THE GMO/.test(pic) && />List</.test(pic.replace(/\s+</g, '<')), [jpg, pic.length, pic.slice(0, 300)]);
  await page.fill('#tblQ', 'second'); await settle(page, 500);
  const s = await card(page);
  check('2h. a search works inside the role chosen, and the sorter stays', same(colOf(s, 'Name'), ['SECOND MANAGER']) && s.count === '1/6' && s.chosen === 'MANAGER', s);
  await page.fill('#tblQ', ''); await settle(page, 500);
  await choose(page, '');
  const back = await card(page);
  check('2i. "All roles" is everybody again', back.rows.length === 6 && back.count === '6/6' && back.chosen === '', back.count);
  await choose(page, 'GMO');
});

/* 3. THE WEEK ARROWS, ANOTHER TAB, AND THE BIG EXCEL ----------------------------------------------------------------------------------------------------------------- */
let earnersAll = null;
await section('3', async () => {
  const { page } = A;
  await pill(page, 'Earners').click(); await drawn(page, 'bonusearn', WEEK);
  const c = earnersAll = await card(page);
  check('3a. another tab starts on "All roles": the choice made on the Points list (GMO) did not follow', c.chosen === '' && c.rows.length === 5 && c.count === '5/5', [c.chosen, c.count]);
  check('3b. the Earners list: its sorter, its English headings (Sales, Collection and Recovery by name), and the place last',
    c.title === 'List' && c.inTitle && same(c.options, offered(c, 'Role', 'All roles', '(role not known)')) && same(c.options, ['All roles (5)', 'EXPECTED OFFICER (1)', 'FIELD OFFICER (1)', 'GMO (1)', 'MANAGER (2)'])
    && headsAre(c, EN.earners) && NO_SLASH(c.heads) && ['Sales %', 'Collection %', 'Recovery %'].every(h => c.heads.includes(h)) && c.heads[c.heads.length - 1] === 'Place', [c.options, c.heads]);
  check('3c. the line under it: the week, how many earners, and what a tap does', c.foot === 'Showing 5 of 5 \u00b7 Week ' + WEEK + ' \u2192 ' + addDaysKey(WEEK, 6) + ' \u00b7 5 earners \u00b7 tap a row for the details and to mark it paid' && !SW_WORDS.test(wordsOf(c)), c.foot);
  await choose(page, 'EXPECTED OFFICER');
  const one = await card(page);
  check('3d. EXPECTED OFFICER: one earner', same(colOf(one, 'Name'), ['EARLY OFFICER']) && one.count === '1/5', one.rows);
  await page.locator('[data-week-step="-1"]').click(); await drawn(page, 'bonusearn', PREV);
  const prev = await card(page);
  check('3e. the week before: the role chosen is still in the box, at nought, and the list says there is nothing (one earner that week, a manager)',
    prev.chosen === 'EXPECTED OFFICER' && same(prev.options, ['All roles (1)', 'EXPECTED OFFICER (0)', 'MANAGER (1)']) && prev.rows.length === 0 && prev.count === '0/1' && prev.empty === 'Nothing here yet.', prev);
  await page.locator('[data-week-step="1"]').click(); await drawn(page, 'bonusearn', WEEK);
  const again = await card(page);
  check('3f. and back: the same role, the same one earner', again.chosen === 'EXPECTED OFFICER' && same(colOf(again, 'Name'), ['EARLY OFFICER']), again.rows);
  const big = await download(page, page.locator('#view button', { hasText: 'Weekly bonus report (Excel)' }));
  check('3g. the big "Weekly bonus report (Excel)" writes EVERY earner whatever the sorter says', ['THE GMO', 'FIRST MANAGER', 'SECOND MANAGER', 'EARLY OFFICER', 'FIRST OFFICER'].every(n => big.text.includes(n)) && !/SECOND OFFICER/.test(big.text), big.name);
  await choose(page, 'MANAGER');
});

/* 4. ONE PRESS OF THE SWITCH ------------------------------------------------------------------------------------------------------------------------------------------- */
await section('4', async () => {
  const { page } = A;
  const asked = A.asked.length;
  await page.locator('#langBtn').click(); await titled(page, 'Orodha');
  const l = await lang(page), c = await card(page);
  check('4a. one press: the switch offers EN, the device remembers it, and nothing was asked', l.btn === 'EN' && l.kept === 'sw' && A.asked.length === asked, [l, A.asked]);
  const tabs = await page.locator('#view .grpbar .pill').allTextContents();
  check('4a2. the tabs of the bar are Swahili too, one language each', ['Malazi', 'Pointi', 'Wanaostahili'].every(w => tabs.some(x => x.includes(w))) && tabs.every(x => !/ \/ /.test(x)), tabs);
  check('4b. the list card is Swahili: its title, the sorter\'s label and "all roles", the search box', c.title === 'Orodha' && c.label === 'Wadhifa' && c.options[0] === 'Nyadhifa zote (5)' && c.placeholder === 'Tafuta kwenye orodha hii', c);
  check('4c. the role chosen before the press is still chosen, and the same two people are shown', c.chosen === 'MANAGER' && same(colOf(c, 'Jina').sort(), ['FIRST MANAGER', 'SECOND MANAGER']) && c.count === '2/5', c.rows);
  check('4d. the headings are Swahili, one language each, and Sales, Collection and Recovery are the SAME words', headsAre(c, SW.earners) && NO_SLASH(c.heads) && ['Sales %', 'Collection %', 'Recovery %'].every(h => c.heads.includes(h)) && c.heads[c.heads.length - 1] === 'Timu', c.heads);
  check('4e. the line under the list and the total row are Swahili, and no word of the card is English',
    c.foot === 'Inaonyesha 2 kati ya 5 \u00b7 Wiki ' + WEEK + ' \u2192 ' + addDaysKey(WEEK, 6) + ' \u00b7 5 waliopata \u00b7 gusa safu kuona maelezo na kuweka "imelipwa"' && (c.total[1] || c.total[0]) === 'JUMLA' && !EN_WORDS.test(wordsOf(c).replace(/Sales %|Collection %|Recovery %|PREMIUM/g, '')), [c.foot, c.total, wordsOf(c)]);
  await shot(page, 'language-earners-sw.png');
  check('4e2. the big Excel\'s own button is Swahili alone (since Part 340 everything on the screen follows the switch, not the list alone)',
    await page.locator('#view button', { hasText: 'Ripoti ya bonasi za wiki (Excel)' }).count() === 1 && await page.locator('#view button', { hasText: 'Weekly bonus report (Excel)' }).count() === 0);
  const big = await download(page, page.locator('#view button', { hasText: 'Ripoti ya bonasi za wiki (Excel)' }));
  const bh = [...big.text.matchAll(/<th[^>]*>(.*?)<\/th>/g)].map(m => m[1].replace(/^.*<th>/, '').replace(/<[^>]+>/g, ''));
  check('4f. the big Excel follows the language: Swahili headings, the loan words unchanged, every earner', ['Jina', 'Wadhifa', 'Sales %', 'Collection %', 'Recovery %', 'Malazi TZS', 'Jumla ya bonasi TZS', 'Timu'].every(h => bh.includes(h)) && NO_SLASH(bh) && ['THE GMO', 'EARLY OFFICER', 'FIRST OFFICER'].every(n => big.text.includes(n)), bh);
  await pill(page, 'Points').click(); await drawn(page, 'pointsrep', WEEK);
  const p = await card(page);
  const chips = [...new Set([].concat(colOf(p, 'Hali'), colOf(p, 'Imelipwa')).filter(Boolean))];
  check('4g. the Points list in Swahili: headings, the sorter, the cell words and the line under it',
    p.title === 'Orodha' && headsAre(p, SW.points) && NO_SLASH(p.heads) && same(p.options, offered(p, 'Wadhifa', 'Nyadhifa zote', '(wadhifa haujulikani)')) && chips.length > 0 && chips.every(x => ['Bado', 'Kimefungwa', 'Haijapimwa', 'Amezuiwa', 'Ndiyo'].includes(x))
    && p.foot === 'Inaonyesha 6 kati ya 6 \u00b7 6 walioorodheshwa \u00b7 gusa safu kuona maelezo na kuweka "imelipwa" \u00b7 tupu = haijapimwa' && !EN_WORDS.test(wordsOf(p)), [p.heads, p.options, chips, p.foot]);
  await pill(page, 'Accommodation').click(); await drawn(page, 'accomrep', WEEK);
  const a = await card(page);
  const cells = [...new Set([].concat(colOf(a, 'Hali'), colOf(a, 'Imelipwa')).filter(Boolean))].sort();
  check('4h. the Accommodation list in Swahili: Wadhifa, Jina, then Sales, Collection and Recovery as they are, and the cell words',
    same(a.heads.filter(x => x !== 'S/N'), SW.accom) && same(a.options, ['Nyadhifa zote (3)', 'GMO (1)', 'MANAGER (2)']) && same(cells, ['Bado', 'Hapana', 'Imefikiwa'])
    && a.foot === 'Inaonyesha 3 kati ya 3 \u00b7 Wiki ' + WEEK + ' \u2192 ' + addDaysKey(WEEK, 6) + ' \u00b7 3 wameandikishwa \u00b7 2 wamefikia kiwango \u00b7 gusa safu kuweka imelipwa au kubatilisha \u00b7 safu ya jumla: ~ ni wastani', [a.heads, a.options, cells, a.foot]);
  await page.reload();
  await page.waitForFunction(() => typeof S === 'object' && !!S.me); await page.waitForSelector('#nav button');
  const kept = await lang(page);
  await openBonus(page, 'accomrep', 'Accommodation', WEEK);
  const r = await card(page);
  check('4i. the device remembers Swahili through a reload: the switch offers EN and the list comes back Swahili', kept.btn === 'EN' && kept.kept === 'sw' && r.title === 'Orodha' && same(r.heads.filter(x => x !== 'S/N'), SW.accom), [kept, r.heads]);
  await page.locator('#langBtn').click(); await titled(page, 'List');
  const e = await card(page), le = await lang(page);
  check('4j. one more press is English again, on the same screen', le.btn === 'SW' && le.kept === 'en' && same(e.heads.filter(x => x !== 'S/N'), EN.accom) && same(e.options, ['All roles (3)', 'GMO (1)', 'MANAGER (2)'])
    && e.foot === 'Showing 3 of 3 \u00b7 Week ' + WEEK + ' \u2192 ' + addDaysKey(WEEK, 6) + ' \u00b7 3 enrolled \u00b7 2 met the benchmark \u00b7 tap a row to mark paid or take it back \u00b7 total row: ~ is the average' && A.asked.length === asked, [e.heads, e.options, e.foot, A.asked]);
});

/* 5. SOMETHING TYPED: THE SWITCH ASKS FIRST --------------------------------------------------------------------------------------------------------------------------- */
await section('5', async () => {
  const { page } = A;
  await page.waitForSelector('#accomBenchRole');
  await page.selectOption('#accomBenchRole', 'MANAGER'); await settle(page, 200);
  // The tips answer redraws the screen a few seconds after sign-in: waited for, so it cannot land while a figure is being typed.
  await page.waitForFunction(() => !!S.tips); await settle(page, 200);
  const saved = await page.inputValue('#accomBenchAmount');
  await page.fill('#accomBenchAmount', '47000');
  const before = A.asked.length;
  A.say = false;
  await page.locator('#langBtn').click(); await settle(page, 600);
  const no = await card(page), ln = await lang(page);
  check('5a. a figure typed and not saved: the switch asks, in the language on the screen', A.asked.length === before + 1 && A.asked[before] === 'Change the language now? Unsaved typing on this screen will be cleared.', A.asked.slice(before));
  check('5b. "No" changes nothing: English still, the same headings, and the typed figure is still in its box', ln.btn === 'SW' && ln.kept === 'en' && no.title === 'List' && same(no.heads.filter(x => x !== 'S/N'), EN.accom) && (await page.inputValue('#accomBenchAmount')) === '47000', [ln, no.heads]);
  A.say = true;
  await page.locator('#langBtn').click(); await titled(page, 'Orodha');
  const yes = await card(page), ly = await lang(page);
  check('5c. "Yes" switches: Swahili, the screen drawn again', A.asked.length === before + 2 && ly.btn === 'EN' && same(yes.heads.filter(x => x !== 'S/N'), SW.accom) && saved === '40000', [A.asked.slice(before), ly, yes.heads, saved]);
  const mid = A.asked.length;
  await page.locator('#langBtn').click(); await titled(page, 'List');
  check('5d. with nothing typed the next press asks nothing', A.asked.length === mid && (await lang(page)).btn === 'SW', A.asked.slice(mid));
});

/* 6. THE SUPERVISING VIEW, AND A PHONE --------------------------------------------------------------------------------------------------------------------------------- */
await section('6', async () => {
  const { page } = A;
  await page.evaluate(() => go('accom'));
  await page.waitForFunction(() => !!document.getElementById('accomWatchCard') && !!document.querySelector('#mainCard #bnRole'));
  await settle(page);
  const w = await card(page);
  check('6a. the admin\'s supervising view of Accommodation: the sorter and the English headings', w.title === 'List' && w.inTitle && same(w.options, ['All roles (3)', 'GMO (1)', 'MANAGER (2)']) && same(w.heads.filter(x => x !== 'S/N'), EN.accom)
    && w.foot === 'Showing 3 of 3 \u00b7 Week ' + WEEK + ' \u2192 ' + addDaysKey(WEEK, 6) + ' \u00b7 3 enrolled \u00b7 2 met the benchmark \u00b7 tap a row to see their card \u00b7 total row: ~ is the average', [w.options, w.heads, w.foot]);
  await choose(page, 'GMO');
  const g = await card(page);
  check('6b. GMO there: one leader', same(colOf(g, 'Name'), ['THE GMO']) && g.count === '1/3', g.rows);
  await shot(page, 'language-accommodation-supervise.png');

  const P = await pageOf('finance-phone', { width: 390, height: 844 });
  await signIn(P.page, 'FIN1');
  await P.page.evaluate(() => go('accomrep')); await drawn(P.page, 'accomrep', WEEK);
  for (const [view, label, role, left] of [['accomrep', 'Accommodation', 'GMO', 1], ['pointsrep', 'Points', 'FIELD OFFICER', 2], ['bonusearn', 'Earners', 'MANAGER', 2]]) {
    await pill(P.page, label).click(); await drawn(P.page, view, WEEK);
    const m = await P.page.evaluate(() => { const s = document.getElementById('bnRole').getBoundingClientRect(), h = document.querySelector('#mainCard .card-h').getBoundingClientRect(); return { doc: document.documentElement.scrollWidth, win: window.innerWidth, left: Math.round(s.left), right: Math.round(s.right), cardLeft: Math.round(h.left), cardRight: Math.round(h.right), tall: Math.round(h.height) }; });
    check('6c. ' + label + ' on a phone: the page does not scroll sideways and the sorter sits whole inside the card', m.doc <= m.win + 1 && m.left >= m.cardLeft && m.right <= m.cardRight + 1 && m.right <= m.win, m);
    await choose(P.page, role);
    const c = await card(P.page);
    check('6d. ' + label + ' on a phone: the sorter works (' + role + ')', c.chosen === role && c.rows.length === left && c.rows.every(r => r.includes(role)), [c.chosen, c.rows.length]);
    await shot(P.page, 'language-phone-' + view + '.png');
  }
  await P.page.locator('#langBtn').click(); await titled(P.page, 'Orodha');
  const s = await card(P.page);
  const m = await P.page.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }));
  check('6e. on the phone the switch turns the list Swahili too, the role still chosen, and it still does not scroll sideways', s.label === 'Wadhifa' && s.chosen === 'MANAGER' && headsAre(s, SW.earners) && m.doc <= m.win + 1, [s.heads, m]);
  await shot(P.page, 'language-phone-earners-sw.png');
  await P.ctx.close();
});

/* 7. ANOTHER SCREEN'S LIST CARD ----------------------------------------------------------------------------------------------------------------------------------------- */
await section('7', async () => {
  const { page } = A;
  await page.evaluate(() => go('promises'));
  await page.waitForFunction(() => S.view === 'promises' && !!document.querySelector('#mainCard .card-h'));
  await settle(page);
  const en = await card(page);
  check('7a. another screen (Promise to Pay): the list card says "List", its search box is English, and it carries NO sorter', en.title === 'List' && en.placeholder === 'Search this list' && en.options.length === 0 && en.chosen === null && await page.evaluate(() => !S.listHead && !S.filters.rolef), en);
  await page.locator('#langBtn').click(); await titled(page, 'Orodha');
  const sw = await card(page);
  check('7b. and it follows the switch: "Orodha" and the Swahili search box', sw.title === 'Orodha' && sw.placeholder === 'Tafuta kwenye orodha hii' && sw.options.length === 0, sw);
  await page.locator('#themeBtn').click(); await settle(page, 200);
  await page.evaluate(() => go('pointsrep')); await drawn(page, 'pointsrep', '');
  await shot(page, 'language-points-sw-dark.png');
  await page.locator('#themeBtn').click();
  await page.locator('#langBtn').click(); await titled(page, 'List');
});

check('no page error and no console error on any page', errs.length === 0, errs.join(' | '));
await browser.close(); server.close();
for (const f of fail) console.log('  FAIL ' + f);
console.log(ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
