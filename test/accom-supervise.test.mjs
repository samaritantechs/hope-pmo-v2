/* THE ADMIN SUPERVISES ACCOMMODATION ON THE LEADERS' OWN TAB (handbook Part 331). The owner, 26 Dec 2026:

     "am the admin and i cant supervise / crosscheck (Malazi / Accommodation Wadhifa wako hauingii kwenye malazi ya kila wiki. /
      Your role does not take part in weekly accommodation.)"

   The Malazi / Accommodation tab showed a person whose own role is not enrolled one line and nothing else. Now a person who is not enrolled AND may open Finance's list
   (the admin always) is shown every enrolled leader there: the last full week by Finance's list's own rows, each role's benchmark, and a tap opens that leader's card,
   drawn by the builder the leader's own tab uses. Held here, with public/mod/accom.js run in an empty window against stand-ins for the core page's helpers and the
   REAL answers of the real portal door for each person:
     - a leader's own card, and the line of a person who may not open Finance's list, are what they were, letter for letter, in the language shown (since handbook
       Part 340 the tab speaks one language at a time: each pin below is the English half of what the tab drew, and its Swahili half after the switch), and still one request;
     - the admin (and whoever may open Finance's list) is shown everybody: three reads, all of them readers that existed, nothing written;
     - THE CARD A SUPERVISOR OPENS IS THE CARD THE LEADER READS: the same builder gives the same text for the same person;
     - the page's own opinion of who may look is not the gate: the server refuses Finance's list to a person who does not hold it;
     - a week withheld by the leadership paperwork SAYS so, on the leader's own card, in the supervisor's drawer and in Finance's drawer;
     - nobody enrolled, a benchmarks row that cannot be read, a list drawn again from memory, a name drawn as text.
   Every name below is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { fakeDb } from './fake-db.mjs';
import { listWords, oneLanguage } from './one-language.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');
const { AUDITED } = await import('../api/_lib/audit.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, 'public/mod', f), 'utf8');
const BONUS_SRC = read('bonus.js'), ACCOM_SRC = read('accom.js');
const require = createRequire(import.meta.url);

const NOW = Date.parse('2026-12-16T09:00:00Z');       // a Wednesday: the last full week is 7-13 Dec
const WEEK = '2026-12-07', WEEK_END = '2026-12-13';
const LATER = Date.parse('2027-01-05T09:00:00Z');     // a Tuesday past the paperwork's deadline of a leader who started on 15 Dec: the last full week is 28 Dec - 3 Jan
const LATER_WEEK = '2026-12-28';
const T = (team, o = {}) => ({ team, zone: 'DAR EAST', team_code: team.slice(0, 3) + ' 1', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, ...o });
const PM = (metric, name, value, basis = 100, week = WEEK) => ({ period: 'week', period_start: week, metric, scope: 'team', name, value, basis, pct: null, recorded_at: '2027-01-04T07:00:00.000Z' });
const BENCH = JSON.stringify({ GMO: { sales: 100, collection: 95, recovery: 110, amount: 50000 }, MANAGER: { sales: 90, collection: 90, recovery: 100, amount: 40000 } });
const FIGURES = [PM('sales', 'KONGOWE', 100), PM('collection', 'KONGOWE', 95), PM('recovery', 'KONGOWE', 120), PM('sales', 'MBEZI', 100), PM('collection', 'MBEZI', 95), PM('recovery', 'MBEZI', 100),
  PM('sales', 'TEGETA', 50), PM('collection', 'TEGETA', 95), PM('recovery', 'TEGETA', 110)];
const book = (over = {}) => ({
  settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: BENCH }], accommodation_payouts: [], points_payouts: [], points_call_weeks: [], team_holders: [], leader_onboarding: [],
  teams: [T('KONGOWE', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' }), T('MBEZI', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' }), T('TEGETA', { manager: 'PILI MANAGER' })],
  access_codes: [], staff_registry: [], call_agents: [], audit_log: [], advance_requests: [], leave_requests: [], checklist_entries: [], followup_photos: [], call_users: [],
  performance_records: FIGURES, ...over,
});
const mkdb = over => fakeDb(book(over), { rpc: { call_board_rollup: () => ({ w: [], t: [], min: 5, pf: true }) } });

const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'accomrep'], allTabs: true };
const GRACE = { code: 'GD', name: 'GRACE GMO', role: 'GMO', teams: ['KONGOWE', 'MBEZI'], tabs: ['accom'] };
const MUSA = { code: 'MM', name: 'MUSA MANAGER', role: 'MANAGER', teams: ['KONGOWE', 'MBEZI'], tabs: ['accom'] };
const PILI = { code: 'PM', name: 'PILI MANAGER', role: 'MANAGER', teams: ['TEGETA'], tabs: ['accom'] };
const HELEN = { code: 'HR', name: 'HELEN HR', role: 'HR', teams: null, tabs: ['accom'] };                                    // not enrolled, and Finance's list is not hers
const OMARI = { code: 'OP', name: 'OMARI OPM', role: 'OPM', teams: ['KONGOWE'], tabs: ['accom'] };                           // a leader's role with no benchmark
const FINANCE = { code: 'FIN', name: 'FATMA FINANCE', role: 'MANAGEMENT', teams: null, tabs: ['accom', 'accomrep'] };        // not enrolled, holds Finance's list
const POINTS = { code: 'PT', name: 'PETRO POINTS', role: 'MANAGEMENT', teams: null, tabs: ['accom', 'pointsrep'] };          // the other tick that opens the weekly bonus
const OPM_FIN = { code: 'OF', name: 'OMARI OPM', role: 'OPM', teams: ['KONGOWE'], tabs: ['accom', 'accomrep'] };             // a leader's role with no benchmark, who holds Finance's list
const VIEWER = { code: 'VW', name: 'VERA VIEWER', role: 'MANAGEMENT', teams: null, tabs: ['accom', 'accomrep'], readOnly: true };
const GMO_FIN = { code: 'GF', name: 'GRACE GMO', role: 'GMO', teams: ['KONGOWE', 'MBEZI'], tabs: ['accom', 'accomrep'] };      // an ENROLLED leader who also holds Finance's list

/** The page's own rule for "may this person open that tab" (allowed, public/app.html), for the tabs this module asks about: the admin every one, the Accommodation
    report by either of its two ticks, any other by its own tick. */
const pageAllows = who => t => who.role === 'ADMIN' || (t === 'accomrep' ? ['accomrep', 'pointsrep'].some(x => who.tabs.includes(x)) : who.tabs.includes(t));

/** Both modules in one empty window, signed in as `who`. */
function load(db, who, opts = {}) {
  const calls = [], drawers = [], gone = [], loads = [], toasts = [];
  const win = {
    S: { args: {}, filters: {}, view: 'accom', rows: [], cols: [], foot: '', tail: '' }, VIEWS: {}, HEAD: '', ONROW: null, BOARDS: {},
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    money: n => (n == null || n === '' ? '' : String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')),
    col: (key, label, kind) => ({ key, label, kind }),
    // the core's language helper (handbook Part 338): the English a screen writes, or its Swahili from the table the screen's file adds when S.lang is 'sw'
    STR: { sw: {}, en: {} }, t: k => (win.S.lang === 'sw' && Object.prototype.hasOwnProperty.call(win.STR.sw, k) ? win.STR.sw[k] : k), words_: o => { for (const k of Object.keys(o)) win.STR.sw[k] = o[k]; },
    kpi: (label, value, sub, cls) => '<kpi>' + label + '|' + value + '|' + (sub || '') + '|' + (cls || '') + '</kpi>',
    bar: h => '<bar>' + h + '</bar>',
    fold_: (id, title, sub, inner) => '<fold id="' + id + '">' + title + '|' + sub + '|' + inner + '</fold>',
    allowed: opts.allowed || pageAllows(who),
    srv: (fn, args) => { calls.push([fn, JSON.parse(JSON.stringify(args || {}))]); return portalApi(db, who, fn, args || {}, opts.now || NOW); },
    toast: (m, bad) => toasts.push([m, !!bad]), drawer: h => drawers.push(h), closeDrawer: () => {}, render: () => {}, confirm: () => true,
    go: v => gone.push(v),
    modLoad_: name => { loads.push(name); return Promise.resolve(); },
    document: { getElementById: () => null },
  };
  vm.createContext(win);
  vm.runInContext(BONUS_SRC, win);
  vm.runInContext(ACCOM_SRC, win);
  return { win, calls, drawers, gone, loads, toasts };
}
const J = x => JSON.parse(JSON.stringify(x === undefined ? null : x));
const names = win => J(win.S.rows.map(r => r.name));
const rowOf = (win, name) => win.S.rows.find(r => r.name === name);

test('THE MODULE IS PLAIN ES5 (the Android app\'s older web views read it), with the supervising view in it', () => {
  require('acorn').parse(ACCOM_SRC, { ecmaVersion: 5 });
  for (const fn of ['accomCardBody_', 'accomBlockedNote_', 'accomOwnNote_', 'accomCols_', 'accomBenchLines_', 'accomWatchDraw_', 'accomWatchRow_', 'accomWatchReport_']) {
    assert.ok(new RegExp('\\nfunction ' + fn + '\\(').test(ACCOM_SRC), fn + ' is a function of the module');
  }
});

test('A LEADER\'S OWN CARD IS WHAT IT WAS, LETTER FOR LETTER, IN THE LANGUAGE SHOWN, and still one request with no list under it', async () => {
  const { win, calls, loads } = load(mkdb(), GRACE);
  await win.VIEWS.accom();
  assert.deepEqual(calls, [['accommodationMine', {}]], 'a leader who is enrolled asks for nothing but their own card');
  assert.deepEqual(loads, ['bonus'], 'the shared file of the weekly bonus is fetched beside it: the words of the three screens and the helper that fills a figure in live there (handbook Part 340)');
  /* The text main's module drew for the same answer held each sentence twice, the Swahili and then the English with " / " between. This is that text with one half at a
     time, word for word: the English when the page is in English, the Swahili after the switch. The owner's three loan words read the same in both (the Swahili half
     said Mauzo, Makusanyo and Marejesho), and the verdict's two halves are one sentence in each language now. */
  const card = w => '<div class="card"><div class="card-h">\ud83c\udfe0 ' + w.title + '<span class="sub">GMO \u00b7 ' + w.week + ' 2026-12-07</span></div><div style="padding:12px 14px">'
    + '<div class="note">' + w.met + '</div>'
    + '<div class="kpis" style="margin-top:10px"><kpi>Sales|100.0%|' + w.bar + ' 100%|good</kpi><kpi>Early Col|\u2014||</kpi><kpi>Collection|95.0%|' + w.bar + ' 95%|good</kpi>'
    + '<kpi>Recovery|110.0%|' + w.bar + ' 110%|good</kpi><kpi>' + w.amount + '|TZS 50,000|' + w.all + '|</kpi></div>'
    + '<div class="sub" style="margin-top:8px">' + w.teams + ': KONGOWE, MBEZI</div></div></div>';
  assert.equal(win.HEAD, card({ title: 'Accommodation', week: 'week of', met: 'Met \u2014 accommodation of TZS 50,000 is expected Monday.', bar: 'target', amount: 'Weekly amount', all: 'if all three are met', teams: 'Teams' }));
  assert.deepEqual(J([win.S.rows, win.S.cols, win.ONROW, win.S.foot, win.S.tail]), [[], [], null, '', '']);
  win.S.lang = 'sw';
  await win.VIEWS.accom();
  assert.equal(win.HEAD, card({ title: 'Malazi', week: 'wiki ya', met: 'Imefikiwa \u2014 malazi ya TZS 50,000 yanatarajiwa Jumatatu.', bar: 'kiwango', amount: 'Malipo ya wiki', all: 'ikiwa yote yametimia', teams: 'Timu' }));
  assert.deepEqual(J([win.S.rows, win.S.cols, win.ONROW, win.S.foot, win.S.tail]), [[], [], null, '', '']);
});

test('AN ENROLLED LEADER WHO ALSO HOLDS FINANCE\'S LIST STILL READS THEIR OWN CARD: the supervising view is for a person who is not enrolled, and the report is one tab away for them', async () => {
  const own = load(mkdb(), GRACE), both = load(mkdb(), GMO_FIN);
  await own.win.VIEWS.accom(); await both.win.VIEWS.accom();
  assert.deepEqual(both.calls, [['accommodationMine', {}]], 'one request: nobody else\'s week is read for a leader who has a card of their own');
  assert.equal(both.win.HEAD, own.win.HEAD, 'the same card, letter for letter, as the same leader without the report');
  assert.ok(!/usimamizi|supervising|accomWatch/.test(both.win.HEAD), 'no supervising head');
  assert.deepEqual(J([both.win.S.rows, both.win.S.cols, both.win.ONROW, both.win.S.foot, both.win.S.tail]), [[], [], null, '', '']);
});

test('A PERSON WHO IS NOT ENROLLED AND MAY NOT OPEN FINANCE\'S LIST READS THE LINE THEY ALWAYS READ: one request, nobody else\'s week', async () => {
  const hr = load(mkdb(), HELEN);
  await hr.win.VIEWS.accom();
  assert.deepEqual(hr.calls, [['accommodationMine', {}]], 'Finance\'s list is never asked for a person who does not hold it');
  const line = (title, words) => '<div class="card"><div class="card-h">\ud83c\udfe0 ' + title + '</div><div style="padding:12px 14px"><div class="note">' + words + '</div></div></div>';
  assert.equal(hr.win.HEAD, line('Accommodation', 'Your role does not take part in weekly accommodation.'));
  assert.deepEqual(J([hr.win.S.rows, hr.win.S.cols, hr.win.ONROW]), [[], [], null]);
  const opm = load(mkdb(), OMARI);
  await opm.win.VIEWS.accom();
  assert.deepEqual(opm.calls, [['accommodationMine', {}]]);
  assert.equal(opm.win.HEAD, line('Accommodation', 'Your role (OPM) has no accommodation benchmark set by the admin, so you are not enrolled in the weekly payout.'));
  for (const w of [hr.win, opm.win]) assert.ok(!/usimamizi|supervising|GRACE GMO|MUSA MANAGER|PILI MANAGER/.test(w.HEAD), 'nothing of anybody else');
  // one language at a time (handbook Part 340): the Swahili half of the same two lines once the top switch says so
  hr.win.S.lang = opm.win.S.lang = 'sw';
  await hr.win.VIEWS.accom(); await opm.win.VIEWS.accom();
  assert.equal(hr.win.HEAD, line('Malazi', 'Wadhifa wako hauingii kwenye malazi ya kila wiki.'));
  assert.equal(opm.win.HEAD, line('Malazi', 'Wadhifa wako (OPM) haujawekewa kiwango cha malazi na admin, kwa hiyo huingii kwenye malipo ya kila wiki.'));
});

test('THE ADMIN IS SHOWN EVERY ENROLLED LEADER: the last full week by Finance\'s list\'s own rows, three reads and nothing written', async () => {
  const db = mkdb();
  const { win, calls } = load(db, ADMIN);
  await win.VIEWS.accom();
  assert.deepEqual(calls, [['accommodationMine', {}], ['accommodationReport', {}], ['accommodationBenchGet', {}]], 'no week is asked for: the last full week, the one a leader\'s card judges');
  for (const c of calls) assert.ok(!AUDITED.has(c[0]), c[0] + ' is a reader: a view-only code may make it, and nothing is written');
  assert.deepEqual(names(win), ['GRACE GMO', 'MUSA MANAGER', 'PILI MANAGER']);
  // the rows ARE Finance's list's rows for that week: one working out, so the two cannot differ
  const finance = await portalApi(db, FINANCE, 'accommodationReport', {}, NOW);
  assert.deepEqual(J(win.S.rows), J(finance.rows));
  assert.equal(finance.weekOf, WEEK);
  assert.deepEqual(J(win.S.cols.map(c => c.key)), ['role', 'name', 'sales', 'early', 'collection', 'recovery', 'met', 'amount', 'paid', 'teams'], 'the columns of Finance\'s list, Early Col before Collection, the teams last');
  assert.equal(typeof win.ONROW, 'function');
  assert.equal(win.S.tail, '');
  assert.equal(win.S.foot, 'Week 2026-12-07 \u2192 2026-12-13 \u00b7 3 enrolled \u00b7 2 met the benchmark \u00b7 tap a row to see the leader\'s card \u00b7 total row: ~ is the average');
  // the role sorter on the list card's title line (handbook Part 338; test/language-standard.test.mjs holds the sorter itself): one entry for each role the list holds, and every row carries what the core's filter narrows on
  assert.match(win.S.listHead, /^<span class="nojpg" [^>]*><label for="bnRole">Role<\/label><select id="bnRole" data-filter="rolef" /);
  assert.equal([...win.S.listHead.matchAll(/<option /g)].length - 1, new Set(win.S.rows.map(r => r.rolef)).size);
  for (const row of win.S.rows) assert.equal(row.rolef, String(row.role == null ? '' : row.role).trim() || '-');
  const h = win.HEAD;
  assert.match(h, /^<div class="card" id="accomWatchCard"><div class="card-h">\ud83c\udfe0 Accommodation<span class="sub">supervising \u00b7 week of 2026-12-07 \u2192 2026-12-13<\/span><\/div>/);
  // (the page escapes what it draws: the apostrophes of the sentence travel as &#39; and a person reads them as they were)
  assert.ok(h.includes('<div style="padding:12px 14px"><div class="note">You supervise: here is every enrolled leader, for the last full week (the same one their own cards show), by the same figures as Finance&#39;s list.'
    + ' Tap a row to see the leader&#39;s card.</div>'), 'the screen opens on what it is: the supervising list');
  assert.ok(/<div id="accomWatchOwn" style="[^"]*color:var\(--mut\)">Your role does not take part in weekly accommodation\.<\/div>/.test(h), 'the admin\'s own line is still said, quietly, under it');
  assert.ok(!/<div class="note">(?:Wadhifa wako|Your role)/.test(h), 'and no longer as the screen\'s one yellow box');
  assert.match(h, /<kpi>Enrolled\|3\|roles with a benchmark: 2\|<\/kpi>/);
  assert.match(h, /<kpi>Met the benchmark\|2\|TZS 90,000 on Monday\|good<\/kpi>/, 'GRACE 50,000 and MUSA 40,000');
  assert.match(h, /<kpi>Did not meet it\|1\|\|bad<\/kpi>/);
  assert.match(h, /<kpi>Not measured yet\|0\|\|<\/kpi>/);
  assert.match(h, /<button class="btn sm ghost" type="button" onclick="return accomWatchReport_\(\)">Accommodation report: other weeks, paying and the benchmarks<\/button>/);
  assert.ok(!/undefined|null|NaN/.test(h), 'nothing unfinished is printed');
  assert.ok(!/ \/ /.test(h), 'and nowhere are two languages joined (handbook Part 340)');
  // the same head in Swahili once the top switch says so
  win.S.lang = 'sw';
  await win.VIEWS.accom();
  const k = win.HEAD;
  assert.match(k, /^<div class="card" id="accomWatchCard"><div class="card-h">\ud83c\udfe0 Malazi<span class="sub">usimamizi \u00b7 wiki ya 2026-12-07 \u2192 2026-12-13<\/span><\/div>/);
  assert.ok(k.includes('<div style="padding:12px 14px"><div class="note">Unasimamia: hapa kuna kila kiongozi aliyeandikishwa, kwa wiki iliyopita kamili (ile ile ya kadi zao), kwa takwimu zile zile za orodha ya Fedha.'
    + ' Gusa safu kuona kadi ya kiongozi.</div>'));
  assert.ok(/<div id="accomWatchOwn" style="[^"]*color:var\(--mut\)">Wadhifa wako hauingii kwenye malazi ya kila wiki\.<\/div>/.test(k));
  assert.match(k, /<kpi>Wameandikishwa\|3\|nyadhifa zenye kiwango: 2\|<\/kpi>/);
  assert.match(k, /<kpi>Wamefikia kiwango\|2\|TZS 90,000 Jumatatu\|good<\/kpi>/);
  assert.match(k, /<kpi>Hawajafikia\|1\|\|bad<\/kpi>/);
  assert.match(k, /<kpi>Bado haijapimwa\|0\|\|<\/kpi>/);
  assert.match(k, /onclick="return accomWatchReport_\(\)">Ripoti ya malazi: wiki nyingine, kulipa na viwango<\/button>/);
  assert.ok(!/ \/ /.test(k) && !/undefined|null|NaN/.test(k));
});

test('THE SUPERVISING LIST DRAWS ONE LANGUAGE AT A TIME: every heading, every word a cell can say, the line under the list and the role box read in English, and in Swahili after the switch, and differ by the tables alone', async () => {
  const { win } = load(mkdb(), ADMIN);
  const every = [{ name: 'A', met: true, paid: true }, { name: 'B', met: false, paid: false }, { name: 'C', met: null, paid: false }];
  win.S.lang = 'en'; await win.VIEWS.accom(); const en = listWords(win.S, every);
  win.S.lang = 'sw'; await win.VIEWS.accom(); const sw = listWords(win.S, every);
  win.S.lang = 'en';
  const changed = oneLanguage(en, sw, 'the supervising view of Accommodation');
  assert.ok(changed >= 12, 'and the switch really changed the list: ' + changed + ' pieces');
});

test('EACH ROLE\'S BENCHMARK IS SAID with how many of the list each role has, AND THE ROLES WITH NONE ARE NAMED AS NOT ENROLLED in one line', async () => {
  const { win } = load(mkdb(), ADMIN);
  await win.VIEWS.accom();
  const linesOf = h => /<table class="tbl" id="accomWatchBench">([\s\S]*?)<\/table>/.exec(h)[1].split('<tr>').slice(1).map(x => x.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|').replace(/^\||\|$/g, ''));
  // the amount's heading carries its unit in both languages now (its Swahili half said "TZS" and its English half did not: handbook Part 340)
  assert.deepEqual(linesOf(win.HEAD), [
    'Role|Sales|Early Col|Collection|Recovery|Weekly amount (TZS)|Leaders',
    'GMO|100%|\u2014|95%|110%|50,000|1',
    'MANAGER|90%|\u2014|90%|100%|40,000|2',
  ]);
  assert.ok(/<div id="accomWatchOff" style="[^"]*color:var\(--mut\)">Not enrolled, no benchmark: OPM, RECOVERY OFFICER, CREDIT ANALYST, EXPECTED OFFICER, BIKE OFFICER, PMO COLLECTION, LEGAL<\/div>/.test(win.HEAD));
  win.S.lang = 'sw';
  await win.VIEWS.accom();
  assert.equal(linesOf(win.HEAD)[0], 'Wadhifa|Sales|Early Col|Collection|Recovery|Malipo ya wiki (TZS)|Viongozi', 'the same table in Swahili, the owner\'s three loan words unchanged');
  assert.ok(/<div id="accomWatchOff" style="[^"]*">Hawajaandikishwa, hawana kiwango: OPM, RECOVERY OFFICER, CREDIT ANALYST, EXPECTED OFFICER, BIKE OFFICER, PMO COLLECTION, LEGAL<\/div>/.test(win.HEAD));
  // a role whose benchmark is there and which no team names a leader for reads nought, not a blank
  const lone = load(mkdb({ teams: [T('KONGOWE', { gmo: 'GRACE GMO' })] }), ADMIN);
  await lone.win.VIEWS.accom();
  assert.match(lone.win.HEAD, /<td><b>MANAGER<\/b><\/td><td class="r">90%<\/td><td class="r">\u2014<\/td><td class="r">90%<\/td><td class="r">100%<\/td><td class="r">40,000<\/td><td class="r">0<\/td>/);
});

test('THE CARD A SUPERVISOR OPENS IS THE CARD THE LEADER READS: the same builder gives the same text for the same person, whatever their week says', async () => {
  const said = {
    en: { met: /<div class="note">Met \u2014 accommodation of TZS [\d,]+ is expected Monday\.<\/div>/, miss: /<div class="note bad">Not met<\/div>/, wait: /<div class="note">Not measured yet<\/div>/, week: 'week of',
      paid: /<span>Paid<\/span><span class="chip mut">No<\/span>/, own: /This is the card this leader reads on their own Accommodation tab\. Paying is done on the Accommodation report\./ },
    sw: { met: /<div class="note">Imefikiwa \u2014 malazi ya TZS [\d,]+ yanatarajiwa Jumatatu\.<\/div>/, miss: /<div class="note bad">Haijafikiwa<\/div>/, wait: /<div class="note">Bado haijapimwa<\/div>/, week: 'wiki ya',
      paid: /<span>Imelipwa<\/span><span class="chip mut">Hapana<\/span>/, own: /Hii ndiyo kadi anayoiona kiongozi huyu kwenye Malazi yake\. Kulipa hufanyika kwenye Ripoti ya malazi\./ },
  };
  for (const lang of ['en', 'sw']) for (const [who, over, verdict] of [[GRACE, {}, said[lang].met], [MUSA, {}, said[lang].met], [PILI, {}, said[lang].miss], [MUSA, { performance_records: [] }, said[lang].wait]]) {
    const leader = load(mkdb(over), who);
    leader.win.S.lang = lang;
    await leader.win.VIEWS.accom();
    const card = leader.win.accomCardBody_(leader.win.S.accomMine);
    assert.ok(leader.win.HEAD.includes(card), 'the leader\'s own tab is that builder\'s text');
    assert.match(card, verdict);
    const admin = load(mkdb(over), ADMIN);
    admin.win.S.lang = lang;
    await admin.win.VIEWS.accom();
    admin.win.ONROW(rowOf(admin.win, who.name));
    assert.equal(admin.drawers.length, 1);
    const d = admin.drawers[0];
    assert.ok(d.includes(card), who.name + ': the drawer holds the leader\'s own card, letter for letter');
    assert.ok(d.startsWith('<h3>' + who.name + '</h3><div class="sub">' + who.role + ' \u00b7 ' + said[lang].week + ' 2026-12-07</div>'), 'named, with the role and the week');
    assert.match(d, said[lang].paid);
    assert.match(d, said[lang].own);
    assert.ok(!/accomPayBtn|Mark as paid|Weka/.test(d), 'the supervising drawer pays nobody: that is Finance\'s, on the report');
    assert.ok(!/undefined|null|NaN/.test(d) && !/ \/ /.test(d), 'nothing unfinished, and one language (' + lang + ')');
  }
});

test('WHOEVER MAY OPEN FINANCE\'S LIST IS SHOWN IT HERE: either tick of the weekly bonus, a view-only code, and a leader\'s role that has no benchmark keeps its own line above it', async () => {
  for (const who of [FINANCE, POINTS, VIEWER]) {
    const { win, calls } = load(mkdb(), who);
    await win.VIEWS.accom();
    assert.deepEqual(calls.map(c => c[0]), ['accommodationMine', 'accommodationReport', 'accommodationBenchGet'], who.name);
    assert.deepEqual(names(win), ['GRACE GMO', 'MUSA MANAGER', 'PILI MANAGER'], who.name);
    assert.match(win.HEAD, /<span class="sub">supervising \u00b7 /);
  }
  const { win } = load(mkdb(), OPM_FIN);
  await win.VIEWS.accom();
  assert.ok(/<div id="accomWatchOwn" style="[^"]*">Your role \(OPM\) has no accommodation benchmark set by the admin, so you are not enrolled in the weekly payout\.<\/div>/.test(win.HEAD),
    'the line about their own role is the one that names it');
  assert.deepEqual(names(win), ['GRACE GMO', 'MUSA MANAGER', 'PILI MANAGER']);
});

test('THE PAGE\'S OPINION IS NOT THE GATE: the server refuses Finance\'s list to a person who does not hold it, and nothing of anybody is drawn', async () => {
  const { win, calls } = load(mkdb(), HELEN, { allowed: () => true });          // a page that wrongly thinks she may look
  await assert.rejects(() => win.VIEWS.accom(), /accommodationReport|haujafunguliwa|not open to your role/);
  assert.deepEqual(calls.map(c => c[0]), ['accommodationMine', 'accommodationReport', 'accommodationBenchGet']);
  assert.deepEqual(J([win.S.rows, win.S.cols, win.HEAD]), [[], [], ''], 'the screen\'s ordinary failure: no list, no name');
});

test('A WEEK WITHHELD BY THE LEADERSHIP PAPERWORK SAYS SO: on the leader\'s own card, in the supervisor\'s drawer and in Finance\'s drawer, and the supervising head counts it', async () => {
  const seed = {
    settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: JSON.stringify({ GMO: { sales: 100, collection: 95, recovery: 110, amount: 50000 } }) }],
    team_holders: [{ team: 'KONGOWE', role: 'gmo', name: 'GRACE GMO', from_date: '2026-12-15', to_date: '9999-12-31' }],
    performance_records: ['KONGOWE', 'MBEZI'].flatMap(t => [PM('sales', t, 220, 200, LATER_WEEK), PM('collection', t, 100, 100, LATER_WEEK), PM('recovery', t, 120, 100, LATER_WEEK)]),
  };
  const WHY = 'Accommodation is withheld: the appointment letter and the training confirmation are not both in on Hope Admin (the grace ended 2026-12-28). Once both are in, the week is judged on its figures.';
  const leader = load(mkdb(seed), GRACE, { now: LATER });
  await leader.win.VIEWS.accom();
  assert.equal(leader.win.S.accomMine.met, false);
  assert.ok(leader.win.HEAD.includes('<div class="note bad">Not met</div><div class="note bad" style="margin-top:8px">' + WHY + '</div>'), 'the reason stands right under the verdict');
  assert.match(leader.win.HEAD, /<kpi>Sales\|110\.0%\|target 100%\|good<\/kpi>/, 'the figures themselves passed, and still read as passed');
  // the same card in Swahili once the top switch says so (handbook Part 340)
  const kiongozi = load(mkdb(seed), GRACE, { now: LATER });
  kiongozi.win.S.lang = 'sw';
  await kiongozi.win.VIEWS.accom();
  assert.ok(kiongozi.win.HEAD.includes('<div class="note bad">Haijafikiwa</div><div class="note bad" style="margin-top:8px">Malazi hayatolewi: hati ya uteuzi na uthibitisho wa mafunzo havijakamilika kwenye Hope Admin'
    + ' (neema iliisha 2026-12-28). Vikikamilika, wiki huhukumiwa kwa takwimu zake.</div>'));
  assert.ok(!kiongozi.win.HEAD.includes('withheld'));

  const admin = load(mkdb(seed), ADMIN, { now: LATER });
  await admin.win.VIEWS.accom();
  assert.match(admin.win.HEAD, /<kpi>Did not meet it\|1\|1 of them withheld by Hope Admin\|bad<\/kpi>/);
  admin.win.ONROW(rowOf(admin.win, 'GRACE GMO'));
  assert.ok(admin.drawers[0].includes(leader.win.accomCardBody_(leader.win.S.accomMine)), 'the supervisor reads the same card, the reason included');
  assert.ok(admin.drawers[0].includes(WHY));

  const fin = load(mkdb(seed), ADMIN, { now: LATER });
  await fin.win.VIEWS.accomrep();
  fin.win.accomRepRow_(rowOf(fin.win, 'GRACE GMO'));
  assert.ok(fin.drawers[0].includes(WHY), 'Finance\'s drawer says why a leader whose figures pass is not to be paid');

  // a leader the paperwork does not withhold reads no such line anywhere
  const free = load(mkdb(), GRACE);
  await free.win.VIEWS.accom();
  assert.ok(!/hayatolewi|withheld/.test(free.win.HEAD));
  assert.equal(free.win.accomBlockedNote_({ state: 'grace', deadline: '2026-12-28' }), '', 'grace withholds nothing, so nothing is said');
  assert.equal(free.win.accomBlockedNote_(null), '');
  assert.match(free.win.accomBlockedNote_({ state: 'blocked', deadline: null }), /on Hope Admin\. Once both are in/, 'no date is made up when none is known');
});

test('NOBODY ENROLLED IS SAID, with every role named as having no benchmark and no empty table drawn', async () => {
  const { win, calls } = load(mkdb({ settings: [] }), ADMIN);
  await win.VIEWS.accom();
  assert.deepEqual(calls.map(c => c[0]), ['accommodationMine', 'accommodationReport', 'accommodationBenchGet']);
  assert.deepEqual(J([win.S.rows, win.S.cols, win.ONROW, win.S.foot]), [[], [], null, '']);
  assert.match(win.HEAD, /No leader is enrolled for that week: no role has a benchmark, or no team names a leader of a role that has one\./);
  assert.match(win.HEAD, /<kpi>Enrolled\|0\|roles with a benchmark: 0\|<\/kpi>/);
  assert.ok(!/accomWatchBench/.test(win.HEAD), 'no empty table of benchmarks');
  assert.ok(win.HEAD.includes('Not enrolled, no benchmark: OPM, RECOVERY OFFICER, GMO, MANAGER, CREDIT ANALYST, EXPECTED OFFICER, BIKE OFFICER, PMO COLLECTION, LEGAL</div>'), 'all nine roles that can be enrolled');
  assert.match(win.HEAD, /onclick="return accomWatchReport_\(\)"/, 'and the way to where a benchmark is set');
});

test('A BENCHMARKS ROW THAT CANNOT BE READ IS SAID ON THE SUPERVISING VIEW, never shown as "nobody enrolled" in silence', async () => {
  const { win } = load(mkdb({ settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: 'not json at all' }] }), ADMIN);
  await win.VIEWS.accom();
  assert.match(win.HEAD, /<div class="note bad" style="margin-top:8px">The accommodation benchmarks row in Settings cannot be read: every role shows with no benchmark\.<\/div>/);
  win.S.lang = 'sw';
  await win.VIEWS.accom();
  assert.match(win.HEAD, /<div class="note bad" style="margin-top:8px">Safu ya viwango vya malazi kwenye Settings haisomeki: kila wadhifa unaonekana bila kiwango\.<\/div>/);
});

test('A LIST DRAWN AGAIN FROM MEMORY OPENS THE CARD OF THE WEEK IT SHOWS: what a drawer needs goes with the row handler, not with the page\'s state', async () => {
  const when = { now: NOW };
  const { win, drawers } = load(mkdb(), ADMIN, when);
  await win.VIEWS.accom();
  const kept = { onrow: win.ONROW, rows: win.S.rows };                       // what the core remembers of a screen (snapTake_): its rows and its handler
  // ... and the same tab is then drawn from a LATER answer, of another week: whatever the page keeps in its own state is that answer's now
  when.now = LATER;
  await win.VIEWS.accom();
  assert.match(win.HEAD, /week of 2026-12-28 \u2192 2027-01-03/, 'the later draw is of another week');
  win.S.rows = []; win.S.accomMine = null;
  kept.onrow(kept.rows[2]);                                                   // the list of the first week is drawn again from memory and a row of it is tapped
  assert.match(drawers[0], /^<h3>PILI MANAGER<\/h3><div class="sub">MANAGER \u00b7 week of 2026-12-07<\/div>/, 'the card of the week the list shows, not of the week drawn last');
  assert.match(drawers[0], /<kpi>Sales\|50\.0%\|target 90%\|bad<\/kpi>/, 'the bar of her own role, from the answer the list was drawn with');
});

test('A NAME, A ROLE AND A TEAM ARE DRAWN AS TEXT, never as markup', async () => {
  const evil = '<img src=x onerror=1>';
  const { win, drawers } = load(mkdb({ teams: [T('KONGOWE', { gmo: evil })], performance_records: [PM('sales', 'KONGOWE', 100)] }), ADMIN);
  await win.VIEWS.accom();
  assert.deepEqual(names(win), [evil]);
  win.ONROW(win.S.rows[0]);
  assert.ok(!drawers[0].includes('<img'), 'escaped in the drawer');
  assert.match(drawers[0], /^<h3>&lt;img src=x onerror=1&gt;<\/h3>/);
  assert.ok(!win.HEAD.includes('<img'));
  for (const lines of [win.accomBenchLines_({ roles: ['<i>R</i>'], bench: {} }, {}), win.accomBenchLines_({ roles: ['<i>R</i>'], bench: { '<i>R</i>': { sales: 1, collection: 1, recovery: 1, amount: 1 } } }, {})]) {
    assert.ok(!lines.includes('<i>') && lines.includes('&lt;i&gt;R&lt;/i&gt;'), 'a role\'s name too, with a benchmark or without');
  }
});

test('THE BUTTON LEADS TO THE ACCOMMODATION REPORT (other weeks, paying, the benchmarks), and Finance\'s list still draws the same columns', async () => {
  const { win, gone } = load(mkdb(), ADMIN);
  await win.VIEWS.accom();
  assert.equal(win.accomWatchReport_(), false, 'an inline handler that never follows a link');
  assert.deepEqual(gone, ['accomrep']);
  await win.VIEWS.accomrep();
  assert.deepEqual(J(win.S.cols.map(c => c.key)), ['role', 'name', 'sales', 'early', 'collection', 'recovery', 'met', 'amount', 'paid', 'teams']);
  assert.deepEqual(J(win.accomCols_().map(c => c.label)), ['Role', 'Name', 'Sales', 'Early Col', 'Collection', 'Recovery', 'Status', 'Amount', 'Paid', 'Teams']);
  // one language at a time (handbook Part 338): the Swahili of each when the top switch says so, and the owner's three loan words unchanged
  win.S.lang = 'sw';
  assert.deepEqual(J(win.accomCols_().map(c => c.label)), ['Wadhifa', 'Jina', 'Sales', 'Early Col', 'Collection', 'Recovery', 'Hali', 'Kiasi', 'Imelipwa', 'Timu']);
  win.S.lang = 'en';
});

test('A VISIT THAT DREW THE LIST LEAVES NOTHING BEHIND FOR A CARD-ONLY VISIT: the list, its handler and its footer are cleared', async () => {
  const db = mkdb();
  const { win } = load(db, ADMIN);
  await win.VIEWS.accom();
  assert.equal(win.S.rows.length, 3);
  win.allowed = () => false;                                                   // the same window, now a person who may not open Finance's list
  await win.VIEWS.accom();
  assert.deepEqual(J([win.S.rows, win.S.cols, win.ONROW, win.S.foot, win.S.tail]), [[], [], null, '', '']);
  assert.ok(!/usimamizi|supervising/.test(win.HEAD));
});
