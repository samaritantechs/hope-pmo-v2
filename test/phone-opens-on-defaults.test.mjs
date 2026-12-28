/* TWO SCREENS OF THE PHONE OPEN ON THEIR DEFAULT, EVERY TIME THEY ARE ENTERED (the owner, 22 Dec 2026; handbook Part 276).

     "at expected defaulter always open "wote" as default since some staff domt notice the muhtasari and after all the assigned ones alredady
      have their names on customer cards"
     "and always open the staff list at ripoti in calls interface default sort by simu column many to lower - not by names"

   1. EXP.DEF OPENS ON EVERYBODY. The Muhtasari holds two switches: the scope (Zangu / Timu yote) and the role pills (Wote, GMO, Manager, Bike). A leader's list
      opened on "Zangu" and a pill pressed once was remembered on the handset for good (localStorage hcXdRole), so the list stayed narrowed with nothing above it to
      say so. Now the tab opens on the whole team and on Wote, each card naming who it is assigned to; a narrower choice lasts for the visit. A list held from before
      (the leader's own) is shown at once and the whole team's is asked for behind it. A bike officer is untouched. The top bar's EXP.DEF % and the portal are untouched.
   2. THE RIPOTI STAFF LIST OPENS BY THE SIMU COLUMN, the officer who talked to the most customers first, not in the server's order (by name).

   The page's own code is RUN here on a stand-in page (the way test/ripoti-page.test.mjs runs drawReports): the sort and its tie-break against a model written
   again, the tab entry through the real setView, the real list fetch against a stand-in server that answers when the test says, and one check through the real call
   door. tools/browser-checks/call-opens-on-defaults.mjs and call-ripoti.mjs see the same in a real browser. Made-up people only. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callApi, _clearWidgetCache } = await import('../api/_lib/call-core.js');

const CALL = fs.readFileSync(new URL('../public/call.html', import.meta.url), 'utf8');
/** Code without its comments: what runs, not what a note says about the past. */
const bare = s => s.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
const DOWN = String.fromCharCode(0x25BC), UP = String.fromCharCode(0x25B2), DASH = String.fromCharCode(0x2014);

const fnText = (src, name) => {
  const i = src.indexOf('function ' + name + '(');
  assert.ok(i >= 0, name + ' is on the page');
  const j = src.indexOf('\n}\n', i);
  assert.ok(j > i, name + ' ends where a function ends');
  return src.slice(i, j + 2);
};
/** The same, for a function the page of an earlier day does not have: absent is no text at all, so a test run on that page fails on what the page DOES. */
const fnTextIf = (src, name) => (src.indexOf('function ' + name + '(') >= 0 ? fnText(src, name) : '');
const lineOf = (src, startsWith) => {
  const i = src.indexOf(startsWith);
  assert.ok(i >= 0, startsWith + ' is on the page');
  return src.slice(i, src.indexOf('\n', i));
};

/** A made-up officer's row of the report: every figure the table reads, so that the real drawReports draws it. */
const row = (name, team, pfCalls, extra = {}) => ({ name, team, position: 'Officer', phone: '', dials: 0, calls: 0, duration: 0, otherDuration: 0, portfolio: 0, nonPortfolio: 0, connected: 0,
  ratio: 0, pfCalls, pfDials: 0, pfExpected: 0, pfDefaulter: 0, ...extra });
const TOTALS = { dials: 0, calls: 0, duration: 0, otherDuration: 0, portfolio: 0, nonPortfolio: 0, connected: 0, ratio: 0, pfCalls: 9, pfDials: 0 };
const answer = users => ({ totals: TOTALS, users, byCategory: [], debugScope: ['KONGOWE'], debugHomeTeam: 'KONGOWE', teamChoices: ['KONGOWE'], team: '', reachKnown: true, staffIdRule: true, rulePf: '' });

/** The page's own sort functions on a stand-in S: what is needed to sort, press a header and draw the arrow (no page around them). */
function sorter(state = {}) {
  const redraws = [];
  const sb = vm.createContext({ S: { repSort: null, ...state }, esc: s => String(s), drawReports() { redraws.push(JSON.stringify(sb.S.repSort)); }, console });
  vm.runInContext([lineOf(CALL, 'var REP_SORT_KEYS_ ='), fnTextIf(CALL, 'repDefaultSort_'), fnTextIf(CALL, 'repSortNow_'), fnText(CALL, 'sortReportRows_'), fnText(CALL, 'toggleReportSort_'),
    fnText(CALL, 'repSortArrow_')].join('\n'), sb, { filename: 'call.html (Ripoti sort)' });
  return { sb, redraws, sort: rows => JSON.parse(JSON.stringify(vm.runInContext('sortReportRows_', sb)(rows))), run: code => vm.runInContext(code, sb) };
}
/* ---- the model, written again (never the page's own comparator): Simu most first, then name A to Z, then team ---- */
const num = v => Number(v) || 0;
const model = rows => rows.slice().sort((a, b) => (num(b.pfCalls) - num(a.pfCalls)) || String(a.name || '').localeCompare(String(b.name || '')) || String(a.team || '').localeCompare(String(b.team || '')));
/** A seeded generator, so a failure is the same failure tomorrow. */
let seed = 20261222; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const pick = list => list[Math.floor(rnd() * list.length)];
const shuffle = list => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const NAMES = ['ASHA JUMA', 'BAKARI ALLY', 'CHAUSIKU PAUL', 'DAUDI SALUM', 'EVA MARO', 'FADHILI OMARI', 'GRACE LUKA', 'HAMISI RAJABU', 'IDDI SEIF', 'JUMA ISSA'];
const TEAMS = ['KONGOWE', 'MWANZA B', 'TEMEKE', 'MAKAMBAKO'];
const SIMU = [null, undefined, 0, 0, 0, 1, 2, 5, 12, 12, 30, '7'];

test('THE STAFF LIST OPENS BY SIMU, MOST CUSTOMERS FIRST (the page\'s own sort, RUN): the same as a model written again on 400 random boards, whatever order the server sent them in', () => {
  const P = sorter();
  const PAIRS = NAMES.flatMap(nm => TEAMS.map(tm => [nm, tm]));    // 40 people: one row for each, so that no two rows tie on EVERYTHING the comparator reads
  for (let n = 0; n < 400; n++) {
    const size = Math.floor(rnd() * 41);
    const users = shuffle(PAIRS).slice(0, size).map(([nm, tm]) => row(nm, tm, pick(SIMU)));
    const before = JSON.stringify(users);
    const got = P.sort(users);
    assert.deepEqual(got, JSON.parse(JSON.stringify(model(users))), 'board ' + n + ': Simu most first, then name, then team');
    assert.equal(JSON.stringify(users), before, 'the board the server sent is not rearranged in place');
    assert.deepEqual(P.sort(shuffle(users)), got, 'board ' + n + ': the same order however the rows arrived (the older web views do not keep the order of equal rows when they sort)');
  }
});

test('THE BOARDS THE OWNER WILL SEE: the busiest first; a nought, a dash (not known) and a missing figure all stand last, by name; two of one name stand by team', () => {
  const P = sorter();
  const users = [row('ASHA JUMA', 'KONGOWE', 0), row('JUMA ISSA', 'KONGOWE', 3), row('NEEMA PAUL', 'KONGOWE', null), row('ZUWENA ALI', 'TEMEKE', 12), row('BAKARI ALLY', 'KONGOWE', 3),
    row('JUMA ISSA', 'ARUSHA', 3), row('OMARI KASSIM', 'KONGOWE', undefined)];
  assert.deepEqual(P.sort(users).map(u => u.name + ' ' + u.team + ' ' + u.pfCalls),
    ['ZUWENA ALI TEMEKE 12', 'BAKARI ALLY KONGOWE 3', 'JUMA ISSA ARUSHA 3', 'JUMA ISSA KONGOWE 3', 'ASHA JUMA KONGOWE 0', 'NEEMA PAUL KONGOWE null', 'OMARI KASSIM KONGOWE undefined'],
    'the busiest first; the three of 3 by name, and the two JUMA ISSA by team; then the noughts and the unknown, by name');
  assert.deepEqual(P.sort([]), [], 'nobody on the board is nobody');
  assert.equal(P.run('sortReportRows_(null)'), null, 'and no board at all is handed back as it came');
});

test('THE HEADER SAYS SO, AND A PRESS IS THE PERSON\'S OWN CHOICE: Simu shows the arrow at open; a press of Simu turns it over; another column starts its own way; the server\'s order is gone', () => {
  const P = sorter();
  assert.equal(P.run("repSortArrow_('pfCalls')"), '<span> ' + DOWN + '</span>', 'at open the Simu header carries the arrow of "most first"');
  for (const k of ['name', 'duration', 'pfExpected', 'pfDefaulter', 'nonPortfolio', 'ratio']) assert.equal(P.run("repSortArrow_('" + k + "')"), '', k + ' carries none');
  assert.equal(P.sb.S.repSort, null, 'null is "the default": nothing was pressed');
  P.run("toggleReportSort_('pfCalls')");
  assert.deepEqual(JSON.parse(JSON.stringify(P.sb.S.repSort)), { key: 'pfCalls', dir: 'asc' }, 'the first press of Simu turns the open order round (fewest first)');
  assert.equal(P.run("repSortArrow_('pfCalls')"), '<span> ' + UP + '</span>');
  P.run("toggleReportSort_('pfCalls')");
  assert.deepEqual(JSON.parse(JSON.stringify(P.sb.S.repSort)), { key: 'pfCalls', dir: 'desc' }, 'the second press turns it back');
  P.run("toggleReportSort_('name')");
  assert.deepEqual(JSON.parse(JSON.stringify(P.sb.S.repSort)), { key: 'name', dir: 'asc' }, 'the name column starts A to Z');
  assert.equal(P.run("repSortArrow_('pfCalls')"), '', 'and Simu loses its arrow');
  P.run("toggleReportSort_('name')");
  assert.equal(P.sb.S.repSort.dir, 'desc', 'a second press of the name turns it round');
  P.run("toggleReportSort_('duration')");
  assert.deepEqual(JSON.parse(JSON.stringify(P.sb.S.repSort)), { key: 'duration', dir: 'desc' }, 'a figure column starts with the biggest first, as it always did');
  assert.equal(P.redraws.length, 5, 'each press redraws once and asks the server for nothing');
  // a column sorted by the person still settles its equals by name, whichever way it runs
  const users = [row('BAKARI ALLY', 'KONGOWE', 1, { duration: 50 }), row('ASHA JUMA', 'KONGOWE', 1, { duration: 50 }), row('CHAUSIKU PAUL', 'KONGOWE', 1, { duration: 90 })];
  P.sb.S.repSort = { key: 'duration', dir: 'desc' };
  assert.deepEqual(P.sort(users).map(u => u.name), ['CHAUSIKU PAUL', 'ASHA JUMA', 'BAKARI ALLY']);
  P.sb.S.repSort = { key: 'duration', dir: 'asc' };
  assert.deepEqual(P.sort(users).map(u => u.name), ['ASHA JUMA', 'BAKARI ALLY', 'CHAUSIKU PAUL'], 'the equals stand by name A to Z in both directions');
  P.sb.S.repSort = { key: 'name', dir: 'desc' };
  assert.deepEqual(P.sort(users).map(u => u.name), ['CHAUSIKU PAUL', 'BAKARI ALLY', 'ASHA JUMA'], 'and the name column itself still runs Z to A when asked');
});

/** The whole phone page as far as these two screens go: the page's own setView, tab entry, list freshness, list fetch, role and scope narrowing, empty-list
    hint and drawReports, on a stand-in page. The server is a stand-in too: every question is written down, and answered or failed when the test says so. */
function world(state = {}) {
  const i = CALL.indexOf('function $(s,r)'), j = CALL.indexOf('function isoToday('), k = CALL.indexOf('var CALL_CAT_LABEL_ ='), l = CALL.indexOf('/* ================= Ripoti -> JPG');
  assert.ok(i > 0 && j > i && k > j && l > k, 'the helpers Ripoti draws with are where they have been');
  const els = {}, el = sel => els[sel] || (els[sel] = { sel, innerHTML: '', classList: { add() {}, remove() {}, toggle() {} }, querySelectorAll: () => [], getAttribute: () => null });
  const log = [], asks = [];
  const sb = vm.createContext({
    document: { querySelector: el, querySelectorAll: () => [] }, console,
    DEV: 'DEV-1',
    S: { view: 'today', cache: {}, cacheAt: {}, rows: [], bike: false, expdf: null, expdfRole: '', expdfScope: '', reqId: 0, asOf: {}, q: '',
      repData: null, repFrom: '2026-12-22', repTo: '2026-12-22', repRole: '', repSort: null, repCacheAt: 0, repCacheKey: null, ...state },
    LIST_SOURCE: { today: 'today', tomorrow: 'tomorrow', def: 'defaulters', exp: 'defaulters', chr: 'defaulters', expdf: 'expdf' },
    saveUi_() {}, saveCacheToDevice_() {}, drawBikeStrip_() {}, drawExpdfStrip_() {}, globalSearchRows_: () => [], classifyStatus_: () => 'def', ripotiJpg_() {},
    reportsFresh_() { return sb.__fresh !== false; },
    renderReports() { log.push('renderReports repSort=' + JSON.stringify(sb.S.repSort)); },
    drawList() { log.push('drawList role=' + JSON.stringify(sb.S.expdfRole) + ' rows=' + sb.S.rows.map(r => r.ref).join(',')); },
    srv(fn, dev, src, scope) { return new Promise((resolve, reject) => { asks.push({ said: [fn, dev, src, scope], resolve, reject }); }); },
    toast(msg, bad) { log.push('toast ' + (bad ? 'bad ' : '') + msg); }, crisisDraw_() {}, alert(msg) { log.push('alert ' + msg); },
    localStorage: { setItem() {}, getItem() { return null; }, removeItem() {} }, navigator: {}, CRISIS_LS: 'hcCrisis',
  });
  vm.runInContext([CALL.slice(i, j), CALL.slice(k, l), lineOf(CALL, 'var CACHE_COOLDOWN_MS ='), lineOf(CALL, 'function xdRole_(){'), lineOf(CALL, 'function xdScope_(){'),
    fnText(CALL, 'drawReports'), fnText(CALL, 'filterForView_'), fnTextIf(CALL, 'opensOnDefaults_'), fnText(CALL, 'setView'), fnText(CALL, 'sourceFresh_'),
    fnTextIf(CALL, 'xdHeldOther_'), fnText(CALL, 'fetchSource_'), fnTextIf(CALL, 'xdBackToHeld_'), fnText(CALL, 'emptyWhy_'), lineOf(CALL, 'function searchSources_(){'),
    fnText(CALL, 'crisisSave_'), fnText(CALL, 'dropCacheIfStale_')].join('\n'), sb, { filename: 'call.html (two screens)' });
  const names = () => [...(els['#body'].innerHTML.matchAll(/<tr><td>([^<]*)<div/g))].map(m => m[1]);
  // a header's words as a person reads them: the arrow stands in an element of its own beside the column's word (handbook Part 345)
  const head = key => { const m = els['#body'].innerHTML.match(new RegExp('data-sort-key="' + key + '"[^>]*>([\\s\\S]*?)</th>')); return m ? m[1].replace(/<[^>]*>/g, '').trim() : null; };
  return { sb, S: sb.S, els, log, asks, names, head, run: code => vm.runInContext(code, sb), fresh: v => { sb.__fresh = v; },
    said: () => asks.map(a => a.said), refs: () => sb.S.rows.map(r => r.ref) };
}
const DECK = [{ ref: 'A1', role: 'GMO' }, { ref: 'B1', role: 'Manager' }, { ref: 'B2', role: 'MANAGER' }, { ref: 'C1', role: 'BIKE' }];
const MINE = DECK.slice(1, 3);                                       // what the server gives a manager on "Zangu"
const held = (rows, scope, canSwitch = true) => ({ cache: { expdf: rows, today: [{ ref: 'T1' }] }, cacheAt: { expdf: Date.now(), today: Date.now() }, expdf: { scope, canSwitch } });   // Leo held too, so that leaving the tab asks nothing
const answered = (rows, scope, canSwitch = true) => ({ rows, asOf: '2026-12-22', expdf: { scope, canSwitch } });
/** Let the promise callbacks of an answered question run. */
const settle = () => new Promise(r => setImmediate(r));

test('EXP.DEF OPENS ON EVERYBODY EVERY TIME THE TAB IS ENTERED (the page\'s own setView, RUN): the whole team and the Wote pill, whatever an earlier visit was left on', () => {
  for (const [role, scope] of [['GMO', ''], ['MANAGER', 'mine'], ['BIKE', 'team']]) {
    const w = world({ ...held(DECK, 'team'), expdfRole: role, expdfScope: scope });
    w.run("setView('expdf')");
    assert.equal(w.S.expdfRole, '', role + ' left on from before: Wote again');
    assert.equal(w.S.expdfScope, '', 'and the scope switch goes back too');
    assert.equal(w.run('xdScope_()'), 'team', 'the whole team is what is asked for');
    assert.deepEqual(w.refs(), ['A1', 'B1', 'B2', 'C1'], 'and the list holds everybody, not the ' + role + ' customers alone');
    assert.deepEqual(w.log, ['drawList role="" rows=A1,B1,B2,C1'], 'the reset is made BEFORE the list is built and drawn');
    assert.deepEqual(w.said(), [], 'and a list of the whole team that is still fresh is not asked for again');
  }
});

test('A HELD LIST OF THEIR OWN IS SHOWN AT ONCE AND THE WHOLE TEAM\'S IS ASKED FOR BEHIND IT: one request, no spinner, and only once', async () => {
  // back to the tab after "Zangu", and the app opened afresh on a handset whose stored list is the leader's own (what yesterday's page asked for)
  for (const before of [{ expdfScope: 'mine' }, {}]) {
    const w = world({ ...held(MINE, 'mine'), ...before });
    w.run("setView('expdf')");
    assert.deepEqual(w.log, ['drawList role="" rows=B1,B2'], 'the list in hand is on the screen at once: an officer with no signal keeps it');
    assert.deepEqual(w.said(), [['api_callList', 'DEV-1', 'expdf', 'team']], 'one question, for the whole team');
    assert.equal(w.els['#body'] ? w.els['#body'].innerHTML : '', '', 'quietly: no spinner over the list');
    w.asks[0].resolve(answered(DECK, 'team'));
    await settle();
    assert.deepEqual(w.refs(), ['A1', 'B1', 'B2', 'C1'], 'then the whole team\'s takes its place');
    assert.equal(w.S.expdf.scope, 'team', 'and the switch lights "Timu yote"');
    w.run("setView('today')");
    w.run("setView('expdf')");
    assert.equal(w.asks.length, 1, 'the next entry asks nothing: the list is the right one and still fresh');
  }
});

test('"ZANGU" PRESSED IN THIS VISIT STAYS FOR IT AND IS GONE AT THE NEXT ENTRY', async () => {
  const w = world({ ...held(DECK, 'team') });
  w.run("setView('expdf')");
  // what the switch's own handler does (pinned below, word for word)
  w.run("S.expdfScope = 'mine'; fetchSource_('expdf', true, xdBackToHeld_);");
  assert.deepEqual(w.said(), [['api_callList', 'DEV-1', 'expdf', 'mine']]);
  assert.ok(/class="sk"/.test(w.els['#body'].innerHTML), 'a different scope is different data: the spinner while it comes');
  w.asks[0].resolve(answered(MINE, 'mine'));
  await settle();
  assert.deepEqual(w.refs(), ['B1', 'B2']);
  w.run('setView(S.view)');                                          // the page redrawing the tab it is on
  assert.equal(w.asks.length, 1, 'an in-place redraw asks nothing more');
  assert.equal(w.S.expdfScope, 'mine', 'and keeps the choice of this visit');
  assert.deepEqual(w.refs(), ['B1', 'B2']);
  w.run("setView('today')");
  w.log.length = 0;
  w.run("setView('expdf')");
  assert.equal(w.run('xdScope_()'), 'team');
  assert.deepEqual(w.log, ['drawList role="" rows=B1,B2'], 'their own list shows while the whole team\'s is on its way');
  assert.deepEqual(w.said()[1], ['api_callList', 'DEV-1', 'expdf', 'team']);
});

test('SOMEBODY WITHOUT THE SWITCH, AND A BIKE OFFICER, ARE NEVER ASKED AGAIN FOR IT; xdHeldOther_ says yes only for the other scope\'s list of somebody who has the switch', () => {
  const none = world({ ...held(MINE, 'mine', false) });
  none.run("setView('expdf')");
  assert.deepEqual(none.said(), [], 'no switch, no second question (a loop of one would never end)');
  const cases = [
    [null, false, '', false], [{ scope: 'mine', canSwitch: false }, false, '', false], [{ scope: 'mine', canSwitch: true }, true, '', false],
    [{ canSwitch: true }, false, '', false], [{ scope: 'mine', canSwitch: true }, false, '', true], [{ scope: 'team', canSwitch: true }, false, '', false],
    [{ scope: 'team', canSwitch: true }, false, 'mine', true], [{ scope: 'mine', canSwitch: true }, false, 'mine', false],
  ];
  for (const [expdf, bike, expdfScope, want] of cases) {
    const w = world({ expdf, bike, expdfScope });
    assert.equal(w.run('xdHeldOther_()'), want, JSON.stringify([expdf, bike, expdfScope]));
  }
  // the other lists' freshness is not touched by it
  const w = world({ cache: { today: [{ ref: 'T1' }], expdf: MINE }, cacheAt: { today: Date.now(), expdf: Date.now() }, expdf: { scope: 'mine', canSwitch: true } });
  assert.equal(w.run("sourceFresh_('today')"), true);
  assert.equal(w.run("sourceFresh_('expdf')"), false);
});

test('A QUESTION THAT FAILS LEAVES THE HELD LIST ON THE SCREEN, its own switch lit, and the next entry asks again', async () => {
  const w = world({ ...held(MINE, 'mine') });
  w.run("setView('expdf')");
  assert.equal(w.asks.length, 1, 'the whole team\'s list is asked for behind the held one');
  w.asks[0].reject(new Error('no network'));
  await settle();
  assert.deepEqual(w.refs(), ['B1', 'B2']);
  assert.ok(!/Imeshindikana/.test(w.els['#body'] ? w.els['#body'].innerHTML : ''), 'no error over a list the officer can still work');
  assert.equal(w.S.expdf.scope, 'mine', 'the switch says what is shown');
  w.run("setView('today')");
  w.run("setView('expdf')");
  assert.equal(w.asks.length, 2);
});

test('A BIKE OFFICER IS NOT AFFECTED: the bike customers, their own list, whatever the switches say', () => {
  const w = world({ ...held(DECK, 'mine'), bike: true });
  w.run("setView('expdf')");
  assert.equal(w.run('xdRole_()'), 'BIKE');
  assert.equal(w.run('xdScope_()'), 'auto', 'asked for as before: the server\'s own choice');
  assert.deepEqual(w.refs(), ['C1'], 'their list is the bike customers and nothing else');
  assert.deepEqual(w.said(), [], 'and nothing new is asked for them');
  assert.equal(world({ bike: false, expdfRole: '' }).run('xdRole_()'), '', 'and everybody else is not narrowed by the role of a bike officer');
});

test('AN EMPTY LIST SAYS THE TRUE REASON: on the whole team there is no "Timu yote" to press; on "Zangu" the hint is what it was', () => {
  const say = (scope, mine, extra = {}) => world({ expdf: { scope, canSwitch: true, diag: { deck: 9, deckWeekday: 'FRI', assigned: 4, mine, ...extra } } }).run("emptyWhy_('expdf')");
  const team = say('team', 4);
  assert.ok(/wateja 4 waliopangwa/.test(team) && !/Timu yote/.test(team), team);
  assert.ok(/Bonyeza "Timu yote" kuona wa timu nzima \(4\)/.test(say('mine', 0)));
  assert.ok(/wateja wako 2 wapo kwenye siku nyingine/.test(say('mine', 2)) && /Timu yote/.test(say('mine', 2)));
  assert.ok(/Def, Exp na Chr/.test(world({ bike: true, expdf: { scope: 'mine', diag: { deck: 9, assigned: 4, mine: 0 } } }).run("emptyWhy_('expdf')")));
  assert.ok(/haijapakiwa/.test(say('team', 0, { deck: 0 })));
  assert.ok(/hakuna aliyepangwa kwa GMO/.test(say('team', 0, { assigned: 0 })), 'nobody assigned at all is still said first');
});

test('RIPOTI OPENS BY SIMU EVERY TIME THE TAB IS ENTERED, AND THE REAL drawReports DRAWS IT SO (RUN): the arrow on the header, the busiest on top, the server\'s order gone', () => {
  const users = [row('ASHA JUMA', 'KONGOWE', 0), row('BAKARI ALLY', 'KONGOWE', 3), row('NEEMA PAUL', 'KONGOWE', 0), row('JUMA ISSA', 'KONGOWE', 7)];   // the server sends them by name
  const w = world({ repData: answer(users), repCacheAt: Date.now(), repCacheKey: 'k' });
  w.run("reportsKey_ = function(){ return 'k'; }");
  w.S.repSort = { key: 'name', dir: 'desc' };                        // a header pressed in an earlier visit
  w.run("setView('reports')");
  assert.equal(w.S.repSort, null, 'the earlier visit\'s sort is not carried over');
  assert.deepEqual(w.names(), ['JUMA ISSA', 'BAKARI ALLY', 'ASHA JUMA', 'NEEMA PAUL'], 'most customers talked to first; the two noughts by name');
  assert.equal(w.head('pfCalls'), 'Simu ' + DOWN, 'and the Simu header says so');
  assert.equal(w.head('name'), 'Afisa', 'the name header carries no arrow');
  // a press is the person\'s own choice, and the page redrawing the tab it is on does not undo it
  w.run("toggleReportSort_('name')");
  assert.deepEqual(w.names(), ['ASHA JUMA', 'BAKARI ALLY', 'JUMA ISSA', 'NEEMA PAUL']);
  assert.equal(w.head('name'), 'Afisa ' + UP);
  w.run('setView(S.view)');
  assert.deepEqual(w.names(), ['ASHA JUMA', 'BAKARI ALLY', 'JUMA ISSA', 'NEEMA PAUL'], 'an in-place redraw keeps what was pressed in this visit');
  // away and back: the default again
  w.run("setView('today')");
  w.run("setView('reports')");
  assert.deepEqual(w.names(), ['JUMA ISSA', 'BAKARI ALLY', 'ASHA JUMA', 'NEEMA PAUL']);
  assert.equal(w.head('pfCalls'), 'Simu ' + DOWN);
  // when the report has to be asked for again (the range changed meanwhile) the reset is made before the question goes out
  w.S.repSort = { key: 'duration', dir: 'asc' };
  w.run("setView('today')");
  w.fresh(false);
  w.run("setView('reports')");
  assert.deepEqual(w.log.filter(l => /^renderReports/.test(l)), ['renderReports repSort=null']);
});

test('NOTHING IS REMEMBERED ON THE HANDSET ANY MORE: neither switch is stored or read, the old key is removed, the sort resets with every new question, and the switches are as they were (the code, comments stripped)', () => {
  const code = bare(CALL);
  assert.ok(!/getItem\('hcXdRole'\)/.test(code) && !/setItem\('hcXdRole'/.test(code), 'the role pill is neither read from nor written to the handset');
  assert.equal((code.match(/hcXdRole/g) || []).length, 1, 'the key is named once: to take away what an older version left');
  assert.ok(code.includes("try { localStorage.removeItem('hcXdRole'); } catch(e){}"), 'and it is taken away');
  assert.ok(!/expdfScope|expdfRole/.test(bare(fnText(CALL, 'saveUi_'))) && !/expdfScope|expdfRole/.test(bare(fnText(CALL, 'saveCacheToDevice_'))), 'neither switch rides with what is stored');
  assert.ok(/\n  expdfScope: '', expdfRole: '' \};/.test(code), 'both start on their widest');
  assert.ok(code.includes("function xdRole_(){ return S.bike ? 'BIKE' : (S.expdfRole || ''); }"), 'a bike officer is still narrowed by xdRole_ itself');
  assert.ok(code.includes("function xdScope_(){ return S.bike ? 'auto' : (S.expdfScope === 'mine' ? 'mine' : 'team'); }"), 'the whole team unless "Zangu" was pressed');
  assert.ok(code.includes("[['', 'Wote'], ['GMO', 'GMO'], ['MANAGER', 'Manager'], ['BIKE', 'Bike']].map(function(o){")
    && code.includes("((S.expdfRole||'') === o[0] ? ' class=\"on\"' : '')"), 'Wote is the first pill and is the lit one while the role is empty');
  assert.ok(/S\.expdfRole = b\.getAttribute\('data-xr'\) \|\| '';/.test(code), 'a pill press sets the role for the visit');
  assert.ok(/S\.expdfScope = b\.getAttribute\('data-xs'\);[^\n]*\s*fetchSource_\('expdf', true, xdBackToHeld_\);/.test(code), 'a switch press: the test above runs the same two steps');
  assert.ok(!/delete S\.cache\.expdf/.test(code), 'and the list in hand is not thrown away before the other one has arrived');
  // neither switch goes anywhere near the handset's storage, under any key (a break that stored Zangu under a new key was once missed here)
  assert.ok(!/(?:localStorage|sessionStorage)\.(?:setItem|getItem)\([^\n]*expdf(?:Scope|Role)/.test(code), 'the switches are never stored or read back');
  // the sort: null stays "the default", set by the new question and by entering the tab
  const rr = bare(fnText(CALL, 'renderReports'));
  assert.ok(rr.includes('S.repSort = null;'), 'a new range, team or leader starts again from the default order');
  const view = bare(fnText(CALL, 'setView'));
  assert.ok(view.indexOf('var was = S.view;') >= 0 && view.indexOf('var was = S.view;') < view.indexOf('S.view = v;') && view.indexOf('S.view = v;') < view.indexOf('if (v !== was) opensOnDefaults_(v);'),
    'the tab being left is read before it is replaced, and the defaults are put back only when the tab is entered from another');
  const opens = bare(fnText(CALL, 'opensOnDefaults_'));
  assert.ok(opens.includes("if (v === 'expdf'){ S.expdfScope = ''; S.expdfRole = ''; }") && opens.includes("if (v === 'reports') S.repSort = null;"), 'the defaults, in one place');
  assert.ok(!/localStorage|srv\(|fetch|setTimeout/.test(opens), 'and nothing is stored, asked for or started');
  assert.equal((code.match(/S\.view *= *[^=]/g) || []).length, 2, 'only setView and the sign-out reset ever assign the tab (a new way to switch would have to run the entry reset too)');
  assert.ok(code.includes("S.view = 'today'; S.repData = null;"), 'the sign-out reset is the other place, and it returns to the first tab');
});

/* Two older faults of the same two screens, found by reading them: the summary strip stayed on Ripoti (pressing its switch there left a blank page), and a
   report that came in late was drawn over whatever tab was open by then. */
test('THE EXP.DEF SUMMARY STAYS ON ITS OWN TAB: the page\'s own setView and strip, every other tab hides it at once, Ripoti included', () => {
  for (const view of ['reports', 'today', 'tomorrow', 'def', 'exp', 'chr']) {
    const w = world(held(DECK, 'team'));
    w.fresh(false);                                                    // Ripoti asks rather than draws what it has not got
    w.run("setView('expdf')");
    w.run(fnText(CALL, 'drawExpdfStrip_'));                            // the real one, from here on
    const said = [];
    w.els['#expdfStrip'] = { sel: '#expdfStrip', innerHTML: '', classList: { add: c => said.push('add ' + c), remove: c => said.push('remove ' + c), toggle() {} }, querySelectorAll: () => [] };
    w.run("setView('" + view + "')");
    // at once: also while a list not yet on the handset is still on the wire, when nothing else would draw the strip again
    assert.ok(said.length >= 1 && said.every(x => x === 'add hide'), view + ': hidden at once, and nothing else done to it: ' + said.join());
  }
});

test('A REPORT THAT ARRIVES AFTER THE PERSON HAS MOVED ON IS KEPT FOR THE NEXT VISIT, never drawn over the tab they are on; a failure the same', async () => {
  for (const how of ['answered', 'failed']) {
    const w = world(held(DECK, 'team'));
    w.run(fnText(CALL, 'renderReports') + '\n' + fnText(CALL, 'reportsKey_'));
    w.fresh(false);
    w.run("setView('reports')");
    assert.deepEqual(w.asks.map(a => a.said[0]), ['api_callReport']);
    w.run("setView('today')");
    w.els['#body'].innerHTML = 'THE LEO LIST';
    if (how === 'answered') w.asks[0].resolve({ users: [], totals: {}, teams: [], debugScope: 'ALL' });
    else w.asks[0].reject(new Error('no signal'));
    await settle();
    assert.equal(w.els['#body'].innerHTML, 'THE LEO LIST', how + ': the tab the person is on is left as it is');
    if (how === 'answered') assert.ok(w.S.repData, 'and the answer is kept for the next visit');
  }
});

test('THE PORTAL IS UNTOUCHED: its Expected Defaulters keeps its own "Wangu / Wote" buttons, which stand in full view, and it never knew the phone\'s keys', () => {
  const APP = fs.readFileSync(new URL('../public/app.html', import.meta.url), 'utf8');
  assert.ok(APP.includes("var who = S.args.who || (d.iAmLeader ? 'mine' : 'all');"), 'a leader still opens the portal\'s list on their own, with the two buttons at the top');
  assert.ok(!APP.includes('hcXdRole'), 'and the portal never knew the phone\'s key');
  assert.ok(DASH.length === 1);
});

/** A press of the scope switch, as the page's own handler makes it (pinned in the test below, word for word). */
const press = (w, scope) => w.run("S.expdfScope = '" + scope + "'; fetchSource_('expdf', true, xdBackToHeld_);");
const shown = w => (w.els['#body'] ? w.els['#body'].innerHTML : '');

test('A PRESS OF THE SWITCH WITH NO NETWORK KEEPS THE LIST IN HAND, in both directions: the list comes back, its own switch is lit, the officer is told, and the next try works', async () => {
  // on the whole team, "Zangu" pressed with no signal
  const w = world({ ...held(DECK, 'team') });
  w.run("setView('expdf')");
  press(w, 'mine');
  assert.ok(/class="sk"/.test(shown(w)), 'the spinner while it is asked for');
  w.asks[0].reject(new Error('no network'));
  await settle();
  assert.deepEqual(w.refs(), ['A1', 'B1', 'B2', 'C1'], 'the list that was in hand is on the screen again');
  assert.equal(w.S.expdfScope, '', 'and the choice goes back with it, so the next entry asks for nothing it already holds');
  assert.equal(w.run('xdScope_()'), 'team');
  assert.ok(w.log.some(l => /^toast bad Hakuna mtandao/.test(l)), 'the officer is told the list has not changed: ' + JSON.stringify(w.log));
  assert.ok(!/Imeshindikana/.test(shown(w)), 'and no error screen over a list the officer can still work');
  assert.deepEqual(w.S.cache.expdf.map(r => r.ref), ['A1', 'B1', 'B2', 'C1'], 'the held list itself was never thrown away');
  // the connection is back: the same press works
  press(w, 'mine');
  w.asks[1].resolve(answered(MINE, 'mine'));
  await settle();
  assert.deepEqual(w.refs(), ['B1', 'B2']);
  assert.equal(w.S.expdf.scope, 'mine');
  // and from their own list, "Timu yote" pressed with no signal keeps the own list
  w.log.length = 0;
  press(w, 'team');
  w.asks[2].reject(new Error('no network'));
  await settle();
  assert.deepEqual(w.refs(), ['B1', 'B2']);
  assert.equal(w.S.expdfScope, 'mine', 'the choice says what is held');
  assert.equal(w.run('xdScope_()'), 'mine');
  assert.equal(w.run('xdHeldOther_()'), false, 'so nothing keeps asking for it behind the officer');
  assert.ok(w.log.some(l => /^toast bad Hakuna mtandao/.test(l)));
});

test('A FIRST LOAD THAT FAILS STILL SAYS SO (there is no list to keep), and the other lists are as they were', async () => {
  const w = world({});
  w.run("setView('expdf')");
  w.asks[0].reject(new Error('no network'));
  await settle();
  assert.ok(/Imeshindikana kupakia/.test(shown(w)), shown(w));
  const t = world({ view: 'def' });
  t.run("setView('today')");
  t.asks[0].reject(new Error('no network'));
  await settle();
  assert.ok(/Imeshindikana kupakia/.test(shown(t)), 'a list that never arrived says so, as before');
});

test('A PRESS RIGHT AFTER AN UPLOAD DROPPED THE LIST, WITH NO NETWORK, SAYS IT COULD NOT LOAD: there is nothing to keep, so nothing claims the list is unchanged', async () => {
  const w = world({ ...held(DECK, 'team'), dataVersion: 'V1' });
  w.run("setView('expdf')");
  assert.equal(w.run("dropCacheIfStale_('V2')"), true, 'an upload landed: every list on the handset is thrown away (the page\'s own function)');
  press(w, 'mine');   // the switch is still drawn: it is pressed before the new list has arrived
  w.asks[w.asks.length - 1].reject(new Error('no network'));
  await settle();
  assert.ok(/Imeshindikana kupakia/.test(shown(w)), shown(w));
  assert.ok(!w.log.some(l => /^toast bad Hakuna mtandao/.test(l)), 'no claim that the list has not changed: ' + JSON.stringify(w.log));
});

test('AN ANSWER FOR A CHOICE NO LONGER MADE IS NOT PUT OVER THE LIST IN HAND: "Zangu", away and back, then the answer arrives', async () => {
  for (const late of ['resolve', 'reject']) {
    const w = world({ ...held(DECK, 'team') });
    w.run("setView('expdf')");
    press(w, 'mine');
    w.run("setView('today')");
    w.run("setView('expdf')");                       // the whole team again: the entry resets the choice
    assert.deepEqual(w.refs(), ['A1', 'B1', 'B2', 'C1']);
    w.log.length = 0;
    if (late === 'resolve') w.asks[0].resolve(answered(MINE, 'mine'));
    else w.asks[0].reject(new Error('no network'));
    await settle();
    assert.deepEqual(w.refs(), ['A1', 'B1', 'B2', 'C1'], 'the late ' + late + ' changes nothing');
    assert.equal(w.S.expdf.scope, 'team');
    assert.deepEqual(w.S.cache.expdf.map(r => r.ref), ['A1', 'B1', 'B2', 'C1']);
    assert.deepEqual(w.log, [], 'no redraw and no toast from a question nobody is waiting on');
  }
});

test('THE OFFLINE COPY TAKES THE WIDEST LIST, whatever an earlier visit was left on, and the screen says what is held; a bike officer is asked as before', async () => {
  const w = world({ ...held(MINE, 'mine'), view: 'expdf', expdfScope: 'mine' });
  w.run('crisisSave_()');
  const said = w.said();
  assert.deepEqual(said.filter(a => a[2] === 'expdf'), [['api_callList', 'DEV-1', 'expdf', 'team']], 'one question for the rotation list, the whole team');
  for (const [i, a] of said.entries()) w.asks[i].resolve(a[2] === 'expdf' ? answered(DECK, 'team') : { rows: [] });
  await settle();
  assert.equal(w.S.expdfScope, '', 'the choice goes back to the widest, which is what is held');
  assert.deepEqual(w.S.cache.expdf.map(r => r.ref), ['A1', 'B1', 'B2', 'C1'], 'and the whole team is what is kept for a day with no network');
  assert.equal(w.S.expdf.scope, 'team');
  assert.deepEqual(w.refs(), ['A1', 'B1', 'B2', 'C1'], 'the list on the screen is the one that was saved');
  assert.equal(w.S.asOf.expdf.date, '2026-12-22', 'with its own date for the offline line');
  const bike = world({ ...held(DECK, 'mine'), bike: true, view: 'expdf' });
  bike.run('crisisSave_()');
  assert.deepEqual(bike.said().filter(a => a[2] === 'expdf'), [['api_callList', 'DEV-1', 'expdf', 'auto']]);
});

/** The summary strip itself, the page's own drawExpdfStrip_ on a stand-in page: what the folded line says. */
function strip(state = {}) {
  const a = CALL.indexOf('function mc_('), b = CALL.indexOf('function loadDaySummary(');
  assert.ok(a > 0 && b > a, 'mc_ is where it was');
  const el = { innerHTML: '', classList: { add() {}, remove() {}, toggle() {} } };
  const sb = vm.createContext({ console, document: { querySelector: () => el, querySelectorAll: () => [] },
    S: { view: 'expdf', expdfOpen: false, expdfScope: '', expdfRole: '', bike: false, cache: {}, ...state }, localStorage: { getItem: () => null, setItem() {} } });
  const i = CALL.indexOf('function $(s,r)'), j = CALL.indexOf('function money(');
  vm.runInContext([CALL.slice(i, j), CALL.slice(a, b), lineOf(CALL, 'function xdRole_(){'), lineOf(CALL, 'function xdNum_('), fnText(CALL, 'xdSum_'),
    fnText(CALL, 'xdGroup_'), lineOf(CALL, 'function xdMorning_('), fnText(CALL, 'filterForView_'), fnText(CALL, 'drawExpdfStrip_')].join('\n'), sb, { filename: 'call.html (the strip)' });
  sb.drawExpdfStrip_();
  return el.innerHTML;
}
const TOTAL = { customers: 4, arrears: 5000000 };

test('THE FOLDED SUMMARY SAYS WHEN THE LIST IS NARROWED: the own list and a role pill; the whole team says neither; a bike officer has no switches at all', () => {
  const rows = [{ ref: 'A1', role: 'GMO', amt: 3000000 }, { ref: 'B1', role: 'Manager', amt: 2000000 }];
  const say = (expdf, extra = {}) => strip({ expdf: { totals: TOTAL, canSwitch: true, ...expdf }, cache: { expdf: rows }, ...extra }).replace(/<[^>]+>/g, '');
  const whole = say({ scope: 'team' });
  assert.ok(/Muhtasari/.test(whole) && !/Zangu/.test(whole) && !/GMO|Manager|Bike/.test(whole), whole);
  assert.ok(/4 /.test(whole) && /5\.0m|5m/.test(whole), whole);
  assert.ok(/Muhtasari \u00B7 Zangu \u00B7 4/.test(say({ scope: 'mine' })), say({ scope: 'mine' }));
  assert.ok(/Muhtasari \u00B7 GMO \u00B7 1/.test(say({ scope: 'team' }, { expdfRole: 'GMO' })), say({ scope: 'team' }, { expdfRole: 'GMO' }));
  assert.ok(/Muhtasari \u00B7 Zangu \u00B7 Manager \u00B7 1/.test(say({ scope: 'mine' }, { expdfRole: 'MANAGER' })));
  // somebody without the switch is never told "Zangu": theirs is the only list there is
  assert.ok(!/Zangu/.test(say({ scope: 'mine', canSwitch: false })));
  // and open, the folded label adds nothing: the switches say it themselves
  const open = strip({ expdf: { totals: TOTAL, canSwitch: true, scope: 'mine' }, cache: { expdf: rows }, expdfOpen: true });
  assert.ok(/data-xs="mine" class="on">Zangu<\/button>/.test(open), open.slice(0, 400));
  assert.ok(!/Muhtasari \u00B7 Zangu/.test(open.replace(/<[^>]+>/g, '')));
});

test('A ROLE PILL THAT EMPTIES THE LIST SAYS SO, and how many are under "Wote"; the other reasons keep their places', () => {
  const g = { deck: 9, deckWeekday: 'FRI', assigned: 4, mine: 4 };
  const say = (role, rows, diag = g, scope = 'team') => world({ expdfRole: role, cache: { expdf: rows }, expdf: { scope, canSwitch: true, diag } }).run("emptyWhy_('expdf')");
  assert.equal(say('GMO', MINE), 'Hakuna mteja wa GMO leo. Bonyeza "Wote" kuona wote (2).');
  assert.equal(say('MANAGER', [DECK[0]]), 'Hakuna mteja wa Manager leo. Bonyeza "Wote" kuona wote (1).');
  assert.equal(say('BIKE', MINE), 'Hakuna mteja wa Bike leo. Bonyeza "Wote" kuona wote (2).');
  assert.ok(/wateja 4 waliopangwa/.test(say('GMO', [])), 'nothing held at all: the reason is the list, not the pill');
  assert.ok(/wateja 4 waliopangwa/.test(say('', [])), 'and no pill, no pill message');
  assert.ok(/haijapakiwa/.test(say('GMO', MINE, { ...g, deck: 0 })), 'no deck comes first');
  assert.ok(/hakuna aliyepangwa kwa GMO/.test(say('GMO', MINE, { ...g, assigned: 0 })), 'and nobody assigned');
});

/* ---- through the real call door: the whole team costs what the own list costs ---- */
const NOW = Date.parse('2026-07-24T09:00:00Z');   // Friday noon EAT
function book() {
  const D = (ref, arrears, type, days) => ({ ref, full_name: 'C ' + ref, contact: '07000000' + ref.slice(1), team: 'KONGOWE', arrears, status: 'Defaulter', ds: '2/6', dc: 2, days_elapsed: days,
    disb_date: '2026-07-21', snapshot_type: type, weekday: 'FRI', snapshot_date: '2026-07-24', upload_batch: 'b' + type, created_at: '2026-07-24T04:00:00Z' });
  return fakeDb({
    teams: [{ team: 'KONGOWE', opm: null, recovery: null, gmo: null, manager: 'ASHA JUMA', credit: null, expected: null, bike: null, team_code: 'KON123' }],
    access_codes: [{ code: 'LEAD1', name: 'ASHA JUMA', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: [] }],
    settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'ASSIGN_ACTIVE', value: 'BIKE,MANAGER,GMO' }, { key: 'ASSIGN_BUCKET_DAYS', value: '2' }],
    defaulter_snapshots: [D('B1', 1000, 'initial', 1), D('B1', 600, 'current', 1), D('B2', 2000, 'initial', 3), D('B2', 2000, 'current', 3)],
    repayment_snapshots: [], followup_status: [], followup_comments: [], loans: [], demand_notices: [], call_users: [], call_logs: [], received_payments: [], staff_registry: [],
  });
}
test('THE WHOLE TEAM NAMES WHO EACH CUSTOMER IS ASSIGNED TO AND COSTS WHAT THE OWN LIST COSTS (the real call door): the page\'s default is a filter on the server\'s side, not one more read', async () => {
  const ask = async scope => {
    _clearWidgetCache();
    const db = book(), seen = [];
    await callApi(db, 'api_callRegister', ['d1', '', '', 'LEAD1', '0700000001'], NOW);
    const counting = { ...db, from: t => { seen.push(t); return db.from(t); }, rpc: (f, a) => { seen.push('rpc ' + f); return db.rpc(f, a); } };
    const d = await callApi(counting, 'api_callList', ['d1', 'expdf', scope], NOW);
    assert.equal(d.ok, true);
    return { d, seen: seen.slice().sort() };
  };
  const team = await ask('team'), mine = await ask('mine');
  assert.deepEqual(team.d.rows.map(r => r.ref).sort(), ['B1', 'B2'], 'everybody of the team');
  assert.equal(team.d.expdf.scope, 'team');
  assert.equal(team.d.expdf.canSwitch, true, '"Zangu" stays one tap away');
  assert.ok(team.d.rows.every(r => r.role && r.leader), 'each card names the role and the leader: ' + JSON.stringify(team.d.rows.map(r => [r.role, r.leader])));
  assert.deepEqual(mine.d.rows.map(r => r.ref), ['B2'], 'their own, the manager\'s bucket');
  assert.deepEqual(team.seen, mine.seen, 'the same reads for either: the choice is made from rows already read');
});
