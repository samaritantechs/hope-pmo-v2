/* THE ADMIN SUPERVISES ACCOMMODATION ON THE LEADERS' OWN TAB, IN A REAL BROWSER: the REAL public/app.html and public/mod/accom.js against the REAL server (server.js
   with every real handler of api/) over the repository's own fake database.

     "am the admin and i cant supervise / crosscheck (Malazi / Accommodation Wadhifa wako hauingii kwenye malazi ya kila wiki. /
      Your role does not take part in weekly accommodation.)"                                                    -- the owner, 26 Dec 2026 (handbook Part 331)

   A made-up company: a GMO over twenty teams, four managers (two who met their benchmark, one who missed it, one whose week has no figures), five roles with no
   benchmark, an HR clerk who holds the Accommodation tab and nothing of Finance's, a Finance clerk who holds the Accommodation report. What it proves:

     1. the admin opens Malazi / Accommodation and is shown every enrolled leader: the week, what the screen is and (quietly) the admin's own line, the four counts,
        each role's benchmark and the roles that have none named in one line, and the list with its teams column last;
     2. a tap on a row opens that leader's card, with whether Finance has paid, and no way to pay from there;
     3. THE CARD THE ADMIN OPENS IS THE CARD THE LEADER READS: each leader signs in and their own tab says the same verdict, the same figures against the same
        targets and the same teams;
     4. a key in the list's search repaints the screen, and a row still opens its card;
     5. the button leads to the Accommodation report, which lists the same people for the same week;
     6. the HR clerk still reads the one line and nobody's name; the Finance clerk is shown the list;
     7. the leadership paperwork: a manager whose figures pass and whose paperwork is not in reads Met while the grace lasts, and from the day it ends reads Not met
        WITH THE REASON, on the supervising count, in the admin's drawer and in Finance's drawer (which of the two is checked depends on the day this is run: the
        earliest grace anybody can have ends on 28 Dec 2026);
     8. in a phone's width the card and its two tables stay inside the screen (each scrolls in its own box) and the page gains no sideways scroll;
     9. no page error anywhere.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-accom-supervise.mjs

   ONE LANGUAGE AT A TIME (handbook Part 340): these screens open in English and say everything in English alone, so every pin below is the English wording and
   holds that its old Swahili half is gone; the same screens in Swahili, and the switch, are tools/browser-checks/portal-language-screens.mjs.

   CHROME overrides the browser path; SHOTS=<dir> saves pictures; CLOCK=<an ISO time> runs the server as if it were then (to look at the paperwork's reason before
   the day it can first appear). Exit code 0 = everything passed. Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
if (process.env.CLOCK) {                                                                   // before the server's files are loaded: its clock, not the browser's
  const Real = Date, shift = Real.parse(process.env.CLOCK) - Real.now();
  if (!Number.isFinite(shift)) throw new Error('CLOCK is not a time: ' + process.env.CLOCK);
  globalThis.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } };
}
import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const SHOTS = process.env.SHOTS || '';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));
const { weekMondayKey, addDaysKey } = await import(path.join(ROOT, 'api/_lib/time.js'));
const { ONBOARDING_STARTS, onboardingDeadline } = await import(path.join(ROOT, 'api/_lib/onboarding.js'));

const week = addDaysKey(weekMondayKey(Date.now()), -7), weekEnd = addDaysKey(week, 6);     // the last full week, whatever day this is run
const today = new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);          // the server's East Africa day
const savedAt = addDaysKey(week, 7) + 'T07:00:00.000Z';                                    // the Monday after: a record of the whole week, which stands
const GRACE_ENDS = onboardingDeadline(ONBOARDING_STARTS);
const WITHHELD = today >= GRACE_ENDS;                                                      // is MANAGER TWO's paperwork past its grace on the day this runs?

const TEAMS = Array.from({ length: 20 }, (_, i) => 'TEAM ' + String(i + 1).padStart(2, '0'));
const MANAGER_OF = { 'TEAM 01': 'MANAGER ONE', 'TEAM 02': 'MANAGER ONE', 'TEAM 03': 'MANAGER ONE', 'TEAM 04': 'MANAGER TWO', 'TEAM 05': 'MANAGER TWO', 'TEAM 06': 'MANAGER THREE', 'TEAM 07': 'MANAGER FOUR' };
const team = name => ({ team: name, zone: 'DAR EAST', team_code: 'TC' + name.slice(5), gmo: 'GMO OF EAST', manager: MANAGER_OF[name] || null, opm: null, recovery: null, credit: null, expected: null, bike: null });
const PM = (metric, name, value) => ({ period: 'week', period_start: week, metric, scope: 'team', name, position: null, value, basis: 100, pct: value, recorded_at: savedAt });
// every team sold 100 of 100, collected 96 and recovered 115, but TEAM 06 (sales 40) and TEAM 07 (no figures at all)
const figures = TEAMS.filter(t => t !== 'TEAM 07').flatMap(t => [PM('sales', t, t === 'TEAM 06' ? 40 : 100), PM('collection', t, 96), PM('recovery', t, 115)]);
const code = (c, name, role, teams) => ({ code: c, name, role, teams, tabs: [], supervisor: null });
const data = {
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' },
    { key: 'ACCOMMODATION_BENCHMARKS', value: JSON.stringify({ GMO: { sales: 90, collection: 95, recovery: 110, amount: 50000 }, MANAGER: { sales: 95, collection: 95, recovery: 110, amount: 40000 } }) }],
  teams: TEAMS.map(team),
  access_codes: [
    code('ADM1', 'THE ADMIN', 'ADMIN', []), code('GMO1', 'GMO OF EAST', 'GMO', TEAMS),
    code('MGR1', 'MANAGER ONE', 'MANAGER', ['TEAM 01', 'TEAM 02', 'TEAM 03']), code('MGR2', 'MANAGER TWO', 'MANAGER', ['TEAM 04', 'TEAM 05']),
    code('MGR3', 'MANAGER THREE', 'MANAGER', ['TEAM 06']), code('MGR4', 'MANAGER FOUR', 'MANAGER', ['TEAM 07']),
    code('HR1', 'HR CLERK ONE', 'HR CLERK', []), code('FIN1', 'FINANCE CLERK ONE', 'FIN CLERK', []),
  ],
  roles: [{ role: 'GMO', tabs: ['accom'] }, { role: 'MANAGER', tabs: ['accom'] }, { role: 'HR CLERK', tabs: ['accom'] }, { role: 'FIN CLERK', tabs: ['accom', 'accomrep'] }],
  performance_records: figures,
  // MANAGER TWO became a manager on the day the leadership paperwork began, and has neither the letter nor the training on file
  team_holders: ['TEAM 04', 'TEAM 05'].map(t => ({ team: t, role: 'manager', name: 'MANAGER TWO', from_date: ONBOARDING_STARTS, to_date: '9999-12-31' })),
  leader_onboarding: [],
  loans: [], accommodation_payouts: [], staff_registry: [], audit_log: [], call_users: [], call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [],
  demand_notices: [], received_payments: [], complaints: [], customer_locations: [], hints: [], claudian_chats: [], points_payouts: [], points_call_weeks: [], checklist_entries: [], followup_photos: [],
};
// No week lock here: once Monday 04:00 has passed the first request locks last week, and the pins below would then meet the locked wording in one card and the live wording in the
// other. Locking has its own check (portal-bonus-lock.mjs); a database without the table works every screen as before (handbook Part 352).
const db = fakeDb(data, { missingTables: ['bonus_weeks'] });
supabase.from = t => db.from(t);
supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (cond || extra == null ? '' : ' -- ' + String(typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 700)));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name), fullPage: true }); };
async function pageOf(label, width) {
  const ctx = await browser.newContext({ viewport: { width: width || 1366, height: width && width < 600 ? 820 : 1500 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.setDefaultTimeout(15000);
  return page;
}
async function signIn(page, c) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', c);
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
}
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 300)); } };
const flat = s => String(s || '').replace(/\s+/g, ' ').trim();
const openAccom = async page => { await page.evaluate(() => go('accom')); await page.waitForFunction(() => /Accommodation/.test((document.querySelector('#view .card-h') || {}).innerText || '')); };
/** The page's list as its own columns: the core's S/N column and its total row are left out. */
const readList = page => page.evaluate(() => {
  const t = el => (el ? el.innerText.replace(/\s+/g, ' ').trim() : '');
  const sn = document.querySelectorAll('#mainCard thead th.sn').length;
  return {
    heads: [...document.querySelectorAll('#mainCard thead th')].slice(sn).map(t),
    rows: [...document.querySelectorAll('#mainCard tbody tr:not(.totrow):not(.hdr2)')].map(tr => [...tr.children].slice(sn).map(t)),
    total: [...document.querySelectorAll('#mainCard tbody tr.totrow')].map(tr => [...tr.children].slice(sn).map(t))[0] || null,
  };
});
/** The supervising screen, read off the page: the head card's text, the tiles, the benchmark table's lines, the list's headers and rows. */
const readWatch = async page => ({ ...(await page.evaluate(() => {
  const t = el => (el ? el.innerText.replace(/\s+/g, ' ').trim() : '');
  const card = document.getElementById('accomWatchCard');
  return {
    head: t(card && card.querySelector('.card-h')), text: t(card),
    first: t(card && card.querySelector('.note')), own: t(document.getElementById('accomWatchOwn')), off: t(document.getElementById('accomWatchOff')),
    tiles: card ? [...card.querySelectorAll('.kpi')].map(t) : [],
    bench: [...document.querySelectorAll('#accomWatchBench tbody tr')].map(tr => [...tr.children].map(t).join(' | ')),
  };
})), ...(await readList(page)) });
const dataRows = '#mainCard tbody tr:not(.totrow):not(.hdr2)';
/** A leader's card as words: the verdict, the reason if one is given, the four tiles, the teams. The same reading of the leader's own tab and of the admin's drawer. */
const readCard = (page, root) => page.evaluate(sel => {
  const t = el => (el ? el.innerText.replace(/\s+/g, ' ').trim() : '');
  const box = document.querySelector(sel);
  if (!box) return null;
  const notes = [...box.querySelectorAll('.note')].map(t);
  const teams = [...box.querySelectorAll('.sub')].map(t).find(x => /^Teams: /.test(x)) || '';
  return { verdict: notes.find(x => /^(Met \u2014 accommodation of TZS [\d,]+ is expected Monday\.|Not met|Not measured yet)$/.test(x)) || '', why: notes.find(x => /^Accommodation is withheld: /.test(x)) || '', tiles: [...box.querySelectorAll('.kpi')].map(t), teams };
}, root);
const tapRow = async (page, name) => {
  await page.evaluate(([n, sel]) => { const tr = [...document.querySelectorAll(sel)].find(r => r.innerText.indexOf(n) >= 0); tr.children[2].click(); }, [name, dataRows]);
  await page.waitForFunction(n => document.getElementById('drawerBg').style.display === 'flex' && document.querySelector('#drawer h3') && document.querySelector('#drawer h3').innerText.indexOf(n) >= 0, name);
};
const closeDrawerOf = page => page.evaluate(() => closeDrawer());

const LEADERS = ['GMO OF EAST', 'MANAGER ONE', 'MANAGER TWO', 'MANAGER THREE', 'MANAGER FOUR'];
const adminCards = {};

await section('1 to 5', async () => {
  const page = await pageOf('admin');
  await signIn(page, 'ADM1');
  await openAccom(page);
  await page.waitForFunction(sel => !!document.getElementById('accomWatchCard') && document.querySelectorAll(sel).length > 0, dataRows);
  const w = await readWatch(page);
  check('1a. the admin is shown the supervising view of the week the leaders\' cards judge', w.head.indexOf('supervising \u00b7 week of ' + week + ' \u2192 ' + weekEnd) >= 0 && /Accommodation/.test(w.head) && !/usimamizi|Malazi|wiki ya/.test(w.head), w.head);
  check('1b. the screen opens on what it is, and the admin\'s own line is said quietly under it', w.first === 'You supervise: here is everyone enrolled, for the last full week (the same one their own cards show), by the same figures as Finance\'s list. Tap a row to see their card.'
    && w.own === 'Your role does not take part in weekly accommodation.', [w.first, w.own]);
  const met = WITHHELD ? 2 : 3, owed = WITHHELD ? '90,000' : '130,000', miss = WITHHELD ? 2 : 1;
  check('1c. the four counts: 5 enrolled, ' + met + ' met (TZS ' + owed + '), ' + miss + ' not met, 1 not measured',
    w.tiles.length === 4 && /^Enrolled 5 roles with a benchmark: 2$/i.test(w.tiles[0]) && new RegExp('^Met the benchmark ' + met + ' TZS ' + owed + ' on Monday$', 'i').test(w.tiles[1])
    && new RegExp('^Did not meet it ' + miss + '( |$)', 'i').test(w.tiles[2]) && /^Not measured yet 1$/i.test(w.tiles[3]), w.tiles);
  check('1d. each role\'s benchmark with how many leaders it has, and the roles with none named in one line', w.bench.length === 2
    && w.bench[0] === 'GMO | 90% | \u2014 | 95% | 110% | 50,000 | 1' && w.bench[1] === 'MANAGER | 95% | \u2014 | 95% | 110% | 40,000 | 4'
    && w.off === 'Not enrolled, no benchmark: OPM, CREDIT ANALYST, RECOVERY OFFICER, EXPECTED OFFICER, BIKE OFFICER, PMO COLLECTION, LEGAL, FIELD OFFICER', [w.bench, w.off]);
  check('1e. the list is everybody enrolled, one row a leader', w.rows.length === 5 && LEADERS.every(n => w.rows.some(r => r[1] === n)), w.rows.map(r => r.slice(0, 2)));
  check('1f. the list of teams is the LAST column, and Early Col stands before Collection', w.heads.length === 10 && /^Teams$/i.test(w.heads[9]) && /^Paid$/i.test(w.heads[8]) && /^Early Col$/i.test(w.heads[3]) && /^Collection$/i.test(w.heads[4]) && !w.heads.some(h => / \/ /.test(h)), w.heads);   // one language at a time since Part 338: the page opens in English
  const gmo = w.rows.find(r => r[1] === 'GMO OF EAST');
  check('1g. a leader of twenty teams reads the figures before the long list', !!gmo && gmo[0] === 'GMO' && /^96\.8/.test(gmo[2]) && gmo[3] === '' && /^96\.0/.test(gmo[4]) && /^115\.0/.test(gmo[5]) && gmo[6] === 'Met' && gmo[7] === '50,000' && gmo[9].split(', ').length === 20, gmo);
  const four = w.rows.find(r => r[1] === 'MANAGER FOUR');
  check('1h. a week with no figures is "not measured" and never a nought', !!four && !/\d/.test(four[2] + four[3] + four[4] + four[5]) && four[6] === 'Not yet', four);
  check('1i. the list\'s total row adds up the money and AVERAGES the percentages with ~ (blank where nobody was measured)', !!w.total && /^~\d+\.\d$/.test(w.total[2]) && w.total[3] === ''
    && /^~\d+\.\d$/.test(w.total[4]) && /^~\d+\.\d$/.test(w.total[5]) && w.total[7] === '210,000', w.total);
  await shot(page, 'accom-supervise-1-admin.png');

  for (const name of LEADERS) {
    await tapRow(page, name);
    adminCards[name] = await readCard(page, '#drawer');
    const text = flat(await page.evaluate(() => document.getElementById('drawer').innerText));
    if (name === 'MANAGER THREE') {
      check('2a. a row opens that leader\'s card: named, the role, the week', /MANAGER THREE MANAGER \u00b7 week of /.test(text) && !/wiki ya/.test(text), text.slice(0, 200));
      check('2b. the card says the verdict and the figures against the role\'s targets', adminCards[name].verdict === 'Not met' && /^Sales 40\.0% target 95%$/i.test(adminCards[name].tiles[0] || '') && /^Early Col \u2014$/i.test(adminCards[name].tiles[1] || '') && /^Weekly amount TZS 40,000 if all three are met$/i.test(adminCards[name].tiles[4] || ''), adminCards[name]);
      check('2c. whether Finance has paid is said, and nothing here pays', /Paid No This is the card this person reads on their own Accommodation tab\. Paying is done on the Accommodation report\./.test(text) && !/Mark as paid|Imelipwa|Hapana|Hii ndiyo kadi/.test(text)
        && (await page.evaluate(() => !document.getElementById('accomPayBtn'))), text.slice(-300));
      await shot(page, 'accom-supervise-2-drawer.png');
    }
    await closeDrawerOf(page);
  }

  await page.fill('#tblQ', 'THREE');
  await page.waitForFunction(sel => document.querySelectorAll(sel).length === 1, dataRows);
  await tapRow(page, 'MANAGER THREE');
  const again = await readCard(page, '#drawer');
  check('4. after a search repaints the screen, a row still opens its card', JSON.stringify(again) === JSON.stringify(adminCards['MANAGER THREE']), again);
  await closeDrawerOf(page);

  await page.click('#accomWatchCard button[onclick="return accomWatchReport_()"]');
  await page.waitForFunction(() => S.view === 'accomrep' && document.querySelectorAll('#mainCard tbody tr').length > 0);
  const rep = { rows: (await readList(page)).rows.map(r => r[1]), text: await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ')) };
  check('5. the button leads to the Accommodation report: the same people, the same week', rep.rows.length === 5 && LEADERS.every(n => rep.rows.indexOf(n) >= 0) && rep.text.indexOf(week + ' \u2192 ' + weekEnd) >= 0, rep.rows);
  if (WITHHELD) {
    await tapRow(page, 'MANAGER TWO');
    const fin = flat(await page.evaluate(() => document.getElementById('drawer').innerText));
    check('7c. Finance\'s drawer says why a leader whose figures pass is not to be paid', /Accommodation is withheld: the appointment letter and the training confirmation are not both in on Hope Admin/.test(fin) && !/Malazi hayatolewi/.test(fin), fin.slice(0, 500));
    await shot(page, 'accom-supervise-7-finance-drawer.png');
    await closeDrawerOf(page);
  }
});

await section('3', async () => {
  for (const [c, name] of [['GMO1', 'GMO OF EAST'], ['MGR1', 'MANAGER ONE'], ['MGR2', 'MANAGER TWO'], ['MGR3', 'MANAGER THREE'], ['MGR4', 'MANAGER FOUR']]) {
    const page = await pageOf(name);
    await signIn(page, c);
    await openAccom(page);
    await page.waitForFunction(() => document.querySelectorAll('#view .kpi').length === 5);
    const own = await readCard(page, '#view');
    const asked = await page.evaluate(() => !!document.getElementById('accomWatchCard') || document.querySelectorAll('#mainCard tbody tr').length);
    check('3. ' + name + ' reads on their own tab the card the admin opened: verdict, reason, figures, targets, teams', !!adminCards[name] && JSON.stringify(own) === JSON.stringify(adminCards[name]), { own, admin: adminCards[name] });
    check('3b. ' + name + ' is shown nobody else', !asked && !LEADERS.some(n => n !== name && flat(own.verdict + own.teams).indexOf(n) >= 0));
    if (name === 'MANAGER TWO') await shot(page, 'accom-supervise-3-leader.png');
    await page.context().close();
  }
});

await section('6', async () => {
  const hr = await pageOf('hr');
  await signIn(hr, 'HR1');
  await openAccom(hr);
  const text = flat(await hr.evaluate(() => document.getElementById('view').innerText));
  check('6a. a person who is not enrolled and does not hold Finance\'s list reads the one line and nobody\'s name', /Accommodation Your role does not take part in weekly accommodation\.$/.test(text) && !/supervising|MANAGER|GMO OF EAST|Wadhifa wako|Malazi/.test(text)
    && (await hr.evaluate(() => !document.getElementById('mainCard') && !document.getElementById('accomWatchCard'))), text);
  await shot(hr, 'accom-supervise-6-hr.png');
  const fin = await pageOf('finance');
  await signIn(fin, 'FIN1');
  await openAccom(fin);
  await fin.waitForFunction(() => document.querySelectorAll('#mainCard tbody tr').length > 0);
  const w = await readWatch(fin);
  check('6b. a person who holds the Accommodation report is shown the list here too', w.rows.length === 5 && /supervising/.test(w.head), w.head);
});

await section('7', async () => {
  const two = adminCards['MANAGER TWO'];
  if (!WITHHELD) {
    check('7 (today ' + today + ', before ' + GRACE_ENDS + '). while the grace lasts the paperwork withholds nothing: MANAGER TWO reads Met and no reason is given', !!two && two.verdict === 'Met \u2014 accommodation of TZS 40,000 is expected Monday.' && two.why === '', two);
    return;
  }
  check('7a. from the day the grace ends a manager whose figures pass reads Not met WITH THE REASON', !!two && two.verdict === 'Not met'
    && two.why === 'Accommodation is withheld: the appointment letter and the training confirmation are not both in on Hope Admin (the grace ended ' + GRACE_ENDS + '). Once both are in, the week is judged on its figures.'
    && /^Sales 100\.0% target 95%$/i.test(two.tiles[0] || ''), two);
  const page = await pageOf('admin-7');
  await signIn(page, 'ADM1');
  await openAccom(page);
  await page.waitForFunction(() => document.querySelectorAll('#mainCard tbody tr').length > 0);
  const w = await readWatch(page);
  check('7b. the supervising count says how many of the not-met are withheld', /^Did not meet it 2 1 of them withheld by Hope Admin$/i.test(w.tiles[2] || ''), w.tiles);
  await tapRow(page, 'MANAGER TWO');
  await shot(page, 'accom-supervise-7-withheld.png');
});

await section('8', async () => {
  const page = await pageOf('phone', 390);
  await signIn(page, 'ADM1');
  await openAccom(page);
  await page.waitForFunction(() => document.querySelectorAll('#mainCard tbody tr').length > 0);
  const m = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth, r = el => el.getBoundingClientRect();
    const card = document.getElementById('accomWatchCard'), bench = document.getElementById('accomWatchBench').parentElement, btn = document.querySelector('#accomWatchCard button[onclick="return accomWatchReport_()"]'), off = document.getElementById('accomWatchOff');
    return { vw, page: document.documentElement.scrollWidth, card: Math.round(r(card).right), benchBox: Math.round(r(bench).right), benchScrolls: bench.scrollWidth > bench.clientWidth,
      btn: Math.round(r(btn).right), off: Math.round(r(off).right), tiles: [...card.querySelectorAll('.kpi')].map(k => Math.round(r(k).right)) };
  });
  check('8. in a phone\'s width the card, its tiles, its button, the line of roles with no benchmark and the benchmark table\'s box stay inside the screen, and the page gains no sideways scroll',
    m.page <= m.vw + 1 && m.card <= m.vw && m.benchBox <= m.vw && m.btn <= m.vw && m.off <= m.vw && m.tiles.every(x => x <= m.vw), m);
  await shot(page, 'accom-supervise-8-phone.png');
  await tapRow(page, 'MANAGER ONE');
  const d = await page.evaluate(() => { const r = document.getElementById('drawer').getBoundingClientRect(); return { right: Math.round(r.right), vw: document.documentElement.clientWidth, tiles: [...document.querySelectorAll('#drawer .kpi')].map(k => Math.round(k.getBoundingClientRect().right)) }; });
  check('8b. the leader\'s card in the drawer fits a phone', d.right <= d.vw + 1 && d.tiles.length === 5 && d.tiles.every(x => x <= d.vw), d);
  await shot(page, 'accom-supervise-8-phone-drawer.png');
});

check('9. no page error anywhere', errs.length === 0, errs.join(' || '));
await browser.close();
await new Promise(r => server.close(r));
for (const o of ok) process.stdout.write('  ok   ' + o + '\n');
for (const f of fail) process.stdout.write('  FAIL ' + f + '\n');
process.stdout.write('\n' + ok.length + ' passed, ' + fail.length + ' failed\n');
process.exit(fail.length ? 1 : 0);
