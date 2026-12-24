/* THE ORDER OF THE THREE UNIT WIDGETS ON THE MONTH COMMISSION PAGE (docs/HANDOFF.md Part 198).

     "Rearrange the widgets Recovery, early col, col / At monthly commissions into the order early col, col, rec"
                                                                                                                              -- the owner, 2 Dec 2026

   The widgets are the tiles at the top of Kamisheni ya Mwezi (the page behind the blinking dot on the Commission tab): the company's (or "my teams'")
   commission for the month, then one tile for each unit. They stood Recovery, Early Collection, PMO Collection; they stand Early Collection, PMO
   Collection, Recovery. This file holds:
     - the order is said ONCE (CMS_UNIT_ORDER) and the page follows that list and nothing else: the month view is RUN, with the page's own tile
       builder and number formatter, on a made-up answer whose three units have different figures, and the tiles are read out of what it drew;
     - each tile kept its OWN figures, tone and officer count (a reorder that swapped a label with another unit's numbers fails here);
     - the company widget's money line reads in the same order, and its average is the one it always was;
     - what was NOT asked is as it was: the three TABLES under the widgets (Recovery, Early Collection, PMO Collection: the week page's order), the
       list, and the whole week page.
   The page drawn in a real browser from the real server's answer is tools/browser-checks/portal-commission-teams.mjs (its section on the widgets). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const rd = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const APP = rd('public/app.html');
const REP = rd('public/mod/reports.js');
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const DASH = String.fromCharCode(0x2014), DOT = String.fromCharCode(0xB7);       // the page's own em dash and middle dot, kept out of this file's text
const cut = (src, a, b, what) => { const i = src.indexOf(a), j = src.indexOf(b, i + 1); assert.ok(i >= 0 && j > i, what + ' is found'); return src.slice(i, j); };

const DEFS = cut(REP, 'var CMS_COLS = [', 'VIEWS.commission = function(){', 'the month page\'s definitions');
const WEEK = cut(REP, 'VIEWS.commission = function(){', 'VIEWS.cmmonth = function(){', 'the week view');
const MONTH = cut(REP, 'VIEWS.cmmonth = function(){', 'VIEWS.calls = function(){', 'the month view');
const ORDER_LINE = "var CMS_UNIT_ORDER = ['ecol', 'col', 'rec'];";

/* The page's own builders, lifted as they stand: the tile (kpi), the bar, the escaper, the number formatter and the target reader. */
const PAGE_FNS = cut(APP, 'function esc(s){', '/* THE AMOUNT, NOT A NOTE.', 'esc and money')
  + '\n' + cut(APP, 'function kpi(l, v, s, cls, id){', '/* WHAT A DESK IS', 'kpi and bar')
  + '\n' + cut(APP, 'function targetOf_(c){', '\n}\n', 'targetOf_') + '\n}\n';

/* A made-up month: three units whose figures cannot be taken for each other's. */
const answer = (over = {}) => Object.assign({
  month: '2026-11', from: '2026-11-01', to: '2026-11-30', teamsScoped: false, payText: '', earlyMode: 'counts',
  weeks: [{ key: 'W1', from: '2026-11-02', to: '2026-11-08' }, { key: 'W2', from: '2026-11-09', to: '2026-11-15' }],
  totals: { week: 123456, split: { recWeek: 111, colWeek: 222, pmoWeek: 333 } }, pmoTotals: { week: 333 },
  recBoard: [{ officer: 'REC ONE', teams: 2, weekBase: 1000, weekRecovered: 900 }, { officer: 'REC TWO', teams: 1, weekBase: 3000, weekRecovered: 2700 }],
  colBoard: [{ officer: 'EARLY ONE', teams: 1, weekExpected: 2000, weekCollected: 1500, weekN: 4, weekCustomers: 8 },
    { officer: 'EARLY TWO', teams: 1, weekExpected: 2000, weekCollected: 1500, weekN: 5, weekCustomers: 8 },
    { officer: 'EARLY THREE', teams: 2, weekExpected: 1000, weekCollected: 500, weekN: 1, weekCustomers: 4 }],
  pmo: [{ officer: 'PMO ONE', teams: 4, weekExpected: 8000, weekCollected: 7600 }],
  week: [{ officer: 'REC ONE', teams: 2 }],
}, over);

/* RUN the month view as the page runs it. `defs` lets a test hand it another order list, to prove the list is what decides. */
async function runMonth(d, { defs = DEFS, args = { month: '2026-11' } } = {}) {
  const asked = [], boards = [];
  const env = {
    S: { args, targets: { ecol: 60, col: 100, rec: 80 } },
    srv: (fn, a) => { asked.push([fn, a]); return Promise.resolve(d); },
    board: (id, title, sub, rows, cols) => { boards.push({ id, title, rows: (rows || []).length, cols: (cols || []).map(c => c.key) }); return '<section data-board="' + id + '"></section>'; },
    col: (key, label, kind) => ({ key, label, kind: kind || 'text' }),
    sumRow: (rows, keys) => ({ keys }),
    addMonths: (m, n) => m + (n < 0 ? '-prev' : '-next'),
    todayKeyClient: () => '2026-12-02',
  };
  const body = 'var VIEWS = {}, HEAD = "", ONROW = "unset";\n' + PAGE_FNS + '\n' + defs + '\n' + MONTH
    + '\nreturn VIEWS.cmmonth().then(function(){ return { HEAD: HEAD, ONROW: ONROW, S: S, order: (typeof CMS_UNIT_ORDER === "undefined" ? null : CMS_UNIT_ORDER), monthCols: CMS_COLS_MONTH }; });';
  const out = await new Function(...Object.keys(env), body)(...Object.values(env));
  const tiles = [...out.HEAD.matchAll(/<div class="kpi"><div class="l">([\s\S]*?)<\/div><div class="v( [a-z]+)?">([\s\S]*?)<\/div>(?:<div class="s">([\s\S]*?)<\/div>)?<\/div>/g)]
    .map(m => ({ label: m[1], tone: (m[2] || '').trim(), value: m[3], sub: m[4] || '' }));
  return Object.assign(out, { tiles, boards, asked });
}
const EARLY = 'Early Collection ' + DASH + ' mwezi', PMO = 'PMO Collection ' + DASH + ' mwezi', REC = 'Recovery ' + DASH + ' mwezi';
const sep = ' ' + DOT + ' ';

test('THE ORDER IS SAID ONCE: early collection, collection, recovery; the month view names the list twice (the tiles, the money line) and draws no unit tile outside it', () => {
  assert.equal((REP.match(/var CMS_UNIT_ORDER = /g) || []).length, 1, 'one definition in the module');
  assert.ok(DEFS.includes(ORDER_LINE), 'and it reads early col, col, rec');
  const code = noComments(MONTH);
  assert.equal((code.match(/CMS_UNIT_ORDER\.map\(/g) || []).length, 2, 'the tiles and the company widget\'s money line, and nothing else, follow it');
  for (const label of ['Early Collection', 'PMO Collection', 'Recovery']) {
    // the period word after the dash is MW (mwezi, or tarehe when the dates are chosen): still one tile for each unit
    assert.equal((code.match(new RegExp("kpi\\('" + label + ' ' + DASH + " ' \\+ MW", 'g')) || []).length, 1, 'one ' + label + ' tile');
    assert.equal(new RegExp("\\+ kpi\\('" + label).test(code), false, 'and it is not strung into the page by hand, in an order of its own: ' + label);
  }
  assert.match(code, /var tile = \{\s*ecol: kpi\('Early Collection/, 'the three tiles are built by name');
  assert.match(code, /\+ CMS_UNIT_ORDER\.map\(function\(u\)\{ return tile\[u\]; \}\)\.join\(''\);/, 'and drawn in the list\'s order');
  assert.equal(noComments(WEEK).includes('CMS_UNIT_ORDER'), false, 'the week page does not use the month page\'s order');
});

test('THE MONTH PAGE, RUN: the company widget, then Early Collection, PMO Collection, Recovery -- each with its OWN percentage, amounts, officer count and tone', async () => {
  const r = await runMonth(answer());
  assert.deepEqual(r.asked, [['commission', { scope: 'month', month: '2026-11' }]], 'one ask, the month\'s');
  assert.deepEqual(r.tiles.map(t => t.label), ['Company total ' + DASH + ' month to date', EARLY, PMO, REC], 'the owner\'s order: early col, col, rec, after the company widget');
  assert.deepEqual(r.order, ['ecol', 'col', 'rec'], 'and it is the list that says so');
  const [co, e, p, rc] = r.tiles;
  // early collection: 3,500 collected of 5,000 expected = 70%; 10 of 20 customers; three officers; over its floor of 60
  assert.equal(e.value, '70%');
  assert.equal(e.sub, ['expected 5,000', 'early collected 3,500', '10/20 paid+overpaid kati ya wateja wote expected / of all expected', '3 officer(s)'].join(sep));
  assert.equal(e.tone, 'good');
  // PMO collection: 7,600 of 8,000 = 95%; one officer; under its floor of 100
  assert.equal(p.value, '95%');
  assert.equal(p.sub, ['expected 8,000', 'collected 7,600', '1 officer(s)'].join(sep));
  assert.equal(p.tone, 'bad');
  // recovery: 3,600 recovered of 4,000 uncollected = 90%; two officers; over its floor of 80
  assert.equal(rc.value, '90%');
  assert.equal(rc.sub, ['uncol 4,000', 'imerejeshwa / recovered 3,600', '2 officer(s)'].join(sep));
  assert.equal(rc.tone, 'good');
  // the company widget: the money, its three parts in the same order, and the average it always carried
  assert.equal(co.value, '123,456'); assert.equal(co.tone, 'good');
  assert.equal(co.sub, ['early 222', 'PMO 333', 'rec 111', 'utendaji / PMO performance 85% = wastani wa / avg of early col 70%', 'col 95%', 'rec 90%'].join(sep),
    'the money line reads early, PMO, rec; the average is of the three unit percentages, as before');
});

test('THE LIST DECIDES, AND NOTHING ELSE: the same page run with another order list draws the tiles and the money line in THAT order, each tile still its own', async () => {
  for (const [list, labels, money] of [
    [['rec', 'ecol', 'col'], [REC, EARLY, PMO], ['rec 111', 'early 222', 'PMO 333']],
    [['col', 'rec', 'ecol'], [PMO, REC, EARLY], ['PMO 333', 'rec 111', 'early 222']],
  ]) {
    const defs = DEFS.replace(ORDER_LINE, 'var CMS_UNIT_ORDER = ' + JSON.stringify(list) + ';');
    assert.notEqual(defs, DEFS, 'the list was replaced for this run');
    const r = await runMonth(answer(), { defs });
    assert.deepEqual(r.tiles.slice(1).map(t => t.label), labels);
    assert.ok(r.tiles[0].sub.startsWith(money.join(sep) + sep + 'utendaji'), 'the money line follows the list: ' + list.join(','));
    const by = Object.fromEntries(r.tiles.map(t => [t.label, t.value]));
    assert.equal(by[EARLY], '70%'); assert.equal(by[PMO], '95%'); assert.equal(by[REC], '90%');
  }
});

test('A UNIT NOBODY WORKED IS A DASH IN ITS OWN PLACE, never a nought and never a gap: the order holds with no PMO, no recovery, no early collection, and for a leader\'s own teams', async () => {
  const noPmo = await runMonth(answer({ pmo: [] }));
  assert.deepEqual(noPmo.tiles.map(t => t.label), ['Company total ' + DASH + ' month to date', EARLY, PMO, REC]);
  assert.equal(noPmo.tiles[2].value, DASH, 'no PMO officer: a dash, not 0%');
  assert.equal(noPmo.tiles[2].tone, '', 'and no colour');
  assert.ok(noPmo.tiles[0].sub.endsWith(['PMO performance 80% = wastani wa / avg of early col 70%', 'col ' + DASH, 'rec 90%'].join(sep)), 'the average is of the units that have a figure (70 and 90)');
  const noRec = await runMonth(answer({ recBoard: [] }));
  assert.deepEqual(noRec.tiles.slice(1).map(t => [t.label, t.value]), [[EARLY, '70%'], [PMO, '95%'], [REC, DASH]]);
  const noEarly = await runMonth(answer({ colBoard: [] }));
  assert.deepEqual(noEarly.tiles.slice(1).map(t => [t.label, t.value]), [[EARLY, DASH], [PMO, '95%'], [REC, '90%']]);
  const mine = await runMonth(answer({ teamsScoped: true }));
  assert.deepEqual(mine.tiles.map(t => t.label), ['Timu zangu ' + DASH + ' mwezi hadi sasa / My teams ' + DASH + ' month to date', EARLY, PMO, REC], 'a leader\'s own teams: the same order');
  const empty = await runMonth(answer({ recBoard: [], colBoard: [], pmo: [], totals: { week: 0, split: {} } }));
  assert.deepEqual(empty.tiles.slice(1).map(t => [t.label, t.value]), [[EARLY, DASH], [PMO, DASH], [REC, DASH]], 'a month with nothing: three dashes, in order');
  assert.ok(empty.tiles[0].sub.startsWith(['early 0', 'PMO 0', 'rec 0'].join(sep)), 'and the money line still reads in order');
});

test('WHAT WAS NOT ASKED IS AS IT WAS: the three TABLES under the widgets keep the week page\'s order, the list is the month list, and the widgets come before the tables', async () => {
  const r = await runMonth(answer());
  assert.deepEqual(r.boards.map(b => b.id), ['cmMRec', 'cmMCol', 'cmMPmo'], 'Recovery, Early Collection, PMO Collection: the tables were not reordered');
  assert.deepEqual(r.boards.map(b => b.title), ['Recovery ' + DASH + ' mwezi / month', 'Early Collection ' + DASH + ' mwezi / month', 'PMO Collection ' + DASH + ' mwezi / month']);
  assert.deepEqual(r.boards.map(b => b.rows), [2, 3, 1], 'each table still holds its own unit\'s officers');
  for (const b of r.boards) assert.deepEqual(b.cols.slice(0, 2), ['officer', 'teams'], 'and still begins with the officer and Teams (Part 193)');
  assert.equal(r.S.cols, r.monthCols, 'the list is the month list');
  assert.equal(r.S.foldMain, 'cmlist'); assert.equal(r.ONROW, null);
  const lastTile = r.HEAD.lastIndexOf('<div class="kpi">'), firstBoard = r.HEAD.indexOf('data-board="cmMRec"');
  assert.ok(lastTile > 0 && firstBoard > lastTile, 'the widgets stand above the tables');
  assert.equal((r.HEAD.match(/<div class="kpis">/g) || []).length, 1, 'one row of widgets');
  const noPmo = await runMonth(answer({ pmo: [] }));
  assert.deepEqual(noPmo.boards.map(b => b.id), ['cmMRec', 'cmMCol'], 'with no PMO officer its table is not drawn (as before); its tile still is');
});

test('THE WEEK PAGE IS AS IT WAS: its tiles and its tables stand in the order they stood in', () => {
  const wk = noComments(WEEK);
  const at = s => { const i = wk.indexOf(s); assert.ok(i >= 0, 'the week page still has ' + s); return i; };
  const tiles = ["'Company total today'", "'Company total this week'", "kpi('Recovery pay'", "kpi('Early collection'"].map(at);
  assert.deepEqual([...tiles].sort((a, b) => a - b), tiles, 'the week page\'s four tiles, in their order');
  const boards = ["board('cmRecWeek'", "board('cmColWeek'", "board('cmPmoDay'", "board('cmPmoWeek'"].map(at);
  assert.deepEqual([...boards].sort((a, b) => a - b), boards, 'Recovery, Early Collection, PMO today, PMO week: the week page\'s tables, in their order');
  // and the month page's tables stand in that same order in the source: the two pages mirror each other, as they were built to
  const mo = noComments(MONTH);
  const mb = ["board('cmMRec'", "board('cmMCol'", "board('cmMPmo'"].map(s => mo.indexOf(s));
  assert.ok(mb.every(i => i > 0) && mb[0] < mb[1] && mb[1] < mb[2]);
});

/* THE HELPER IS TOLD IN THE SAME COMMIT (the owner's standing order of 1 Dec, A056): a card for the people who hold the Commission screen that says what the
   month page's four widgets are and the order they stand in, in the page's own words; never sent to somebody who does not hold that screen, never to a phone. */
test('Claudian-PMO knows the month page\'s widgets and their order: a card for the holders of the Commission screen, and for nobody else', async () => {
  process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
  const K = await import('../api/_lib/claudian-cards.js');
  const card = K.CARDS.find(c => c.id === 'reports-commission-month-widgets');
  assert.ok(card, 'the card exists');
  assert.deepEqual(card.tabs, ['commission'], 'bound to the Commission screen');
  assert.equal(card.where, 'web'); assert.equal(card.leader, false);
  // what it says is what the page does: four widgets, the company's (or "my teams'") first with the average, then the three units in the owner's order
  assert.match(card.text, /opens with four widgets/);
  assert.match(card.text, /commission of the company, or of your teams/, 'the first widget: the company\'s, or a leader\'s own teams\'');
  assert.match(card.text, /PMO performance: the average of the three unit percentages/);
  assert.match(card.text, /Then Early Collection, PMO Collection and Recovery, in that order/, 'the order the page draws them in');
  assert.match(card.text, /its officers' amounts added up, not an average/, 'a unit\'s percentage is the ratio of the amounts, never a mean of percentages');
  assert.doesNotMatch(card.text, /\d/, 'a statement of the system: no figure of anybody');
  // and the order the card states IS the page's list: the labels of the list, in its order
  const order = new Function(DEFS.slice(DEFS.indexOf('var CMS_UNIT_ORDER')) + '\nreturn CMS_UNIT_ORDER;')();
  const NAME = { ecol: 'Early Collection', col: 'PMO Collection', rec: 'Recovery' };
  const said = order.map(u => NAME[u]);
  assert.ok(card.text.includes(said[0] + ', ' + said[1] + ' and ' + said[2] + ', in that order'), 'the card names the units in the order of CMS_UNIT_ORDER: ' + said.join(', '));
  const HOLDER = { source: 'portal', allTabs: false, tabs: ['commission', 'dashboard'], leader: false };
  const CLERK = { source: 'portal', allTabs: false, tabs: ['followup', 'dashboard'], leader: false };
  const PHONE = { source: 'call', allTabs: false, tabs: [], leader: true };
  const ids = (who, q) => K.pickCards(who, q).map(c => c.id);
  for (const q of ['what do the widgets on the month commission page show', 'kadi za kamisheni ya mwezi zinaonyesha nini', 'why is recovery the last widget on monthly commissions',
    'widgets za kamisheni zimepangwaje', 'utendaji wa pmo kwenye kamisheni ni nini', 'which widget comes first on the month commission page']) {
    assert.equal(ids(HOLDER, q)[0], 'reports-commission-month-widgets', 'a holder of the Commission screen is sent it first for: ' + q);
    assert.equal(ids(CLERK, q).includes('reports-commission-month-widgets'), false, 'somebody who does not hold the screen is not: ' + q);
    assert.equal(ids(PHONE, q).includes('reports-commission-month-widgets'), false, 'nor a phone: ' + q);
  }
  // the neighbours keep their place: a question about the Teams column still gets the Teams card first, a question about pay bands the commission card, and neither is taken over
  const teams = ids(HOLDER, 'what is the teams column on the month commission page');
  assert.equal(teams[0], 'reports-commission-teams', 'the Teams column\'s card still answers first');
  assert.ok(teams.includes('reports-commission-month-widgets'), 'and the page\'s widgets card comes with it (the question names the page)');
  const general = ids(HOLDER, 'how are commission bands calculated');
  assert.ok(general.includes('reports-commission'), 'the commission card still answers a commission question');
  assert.equal(general.includes('reports-commission-month-widgets'), false, 'and a question that does not name the month page or its widgets does not bring this card');
  // "widget" alone is not this card's word: the dashboard has widgets too, and a question about one of those must not bring the commission page's card
  for (const q of ['what does the legal recovery widget on the dashboard show', 'widget ya early collection kwenye dashibodi inaonyesha nini', 'add a widget to the presentation day slide'])
    assert.equal(ids(HOLDER, q).includes('reports-commission-month-widgets'), false, 'a widget of another screen does not bring it: ' + q);
});

/* START AND END DATES ON THE MONTH PAGE ("At monthly commissions we should have start and end date choices too not just a whole month bro. i need this",
   the owner, 24 Dec 2026): the page sends what was chosen, shows what the server read, names the dates where it named the month; a month chosen lets the dates go. */
const ARROW = String.fromCharCode(0x2192);
test('with dates chosen the page asks for them, shows what was read in both boxes, and names the dates where it named the month', async () => {
  const dates = { from: '2026-11-05', to: '2026-11-20', swapped: false, capped: false, max: 62 };
  const r = await runMonth(answer({ from: '2026-11-05', to: '2026-11-20', dates }), { args: { month: '2026-11', from: '2026-11-05' } });
  assert.deepEqual(r.asked, [['commission', { scope: 'month', month: '2026-11', from: '2026-11-05' }]]);
  assert.deepEqual(r.S.args, { month: '2026-11', from: '2026-11-05', to: '2026-11-20' }, 'both boxes now hold what was read, so changing one keeps the other');
  assert.ok(r.HEAD.includes('<input type="date" id="cmFrom" data-arg="from" value="2026-11-05">'));
  assert.ok(r.HEAD.includes('<input type="date" id="cmTo" data-arg="to" value="2026-11-20">'));
  assert.match(r.HEAD, /data-arg="pickMonth" data-val="2026-11">Mwezi mzima \/ Whole month</, 'one press back to the month');
  assert.match(r.HEAD, /A week cut by these dates counts only its days inside them\./);
  assert.doesNotMatch(r.HEAD, /the two were swapped|window was cut/);
  assert.deepEqual(r.tiles.map(t => t.label), ['Company total ' + DASH + ' chosen dates', 'Early Collection ' + DASH + ' tarehe',
    'PMO Collection ' + DASH + ' tarehe', 'Recovery ' + DASH + ' tarehe']);
  const span = ' ' + DASH + ' tarehe / dates 2026-11-05 ' + ARROW + ' 2026-11-20';
  assert.deepEqual(r.boards.map(b => b.title), ['Recovery' + span, 'Early Collection' + span, 'PMO Collection' + span], 'a downloaded table says its dates');
  const told = await runMonth(answer({ dates: Object.assign({}, dates, { swapped: true, capped: true }) }), { args: { from: '2026-11-20', to: '2026-11-05' } });
  assert.match(told.HEAD, /the two were swapped/); assert.match(told.HEAD, /cut to the 62 days before the end date/);
});

test('a month typed or stepped lets the dates go; with none chosen the page asks as it did and its boxes show the month', async () => {
  const r = await runMonth(answer(), { args: { pickMonth: '2026-10', from: '2026-11-05', to: '2026-11-20' } });
  assert.deepEqual(r.asked, [['commission', { scope: 'month', month: '2026-10' }]]);
  assert.deepEqual(r.S.args, { month: '2026-10' });
  assert.ok(r.HEAD.includes('<input type="date" id="cmFrom" data-arg="from" value="2026-11-01">'), 'the boxes show the days the month reads');
  assert.equal((r.HEAD.match(/data-arg="pickMonth"/g) || []).length >= 3, true, 'the arrows and the month box choose a whole month');
  assert.doesNotMatch(r.HEAD, /data-arg="month"/);
  assert.deepEqual(r.tiles[0].label, 'Company total ' + DASH + ' month to date');
});
