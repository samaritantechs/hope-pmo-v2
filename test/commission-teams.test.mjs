/* THE TEAMS COLUMN ON EVERY TABLE OF THE MONTH COMMISSION PAGE -- the page's side (docs/HANDOFF.md Part 193).

     "All commission tables at kamishen ya mwezi must have teams column like PMO Collection - mwezi / month does so that I always know each ones load"
                                                                                                                              -- the owner, 2 Dec 2026

   The server's side (every row of the three boards and of the list carries `teams`) is tested through the real door in test/portal.test.mjs. This file
   holds the page to it:
     - ONE definition of the column (CMS_TEAMS_COL) for the three boards and the list of the month page, the second column, after the officer;
     - a count that is each row's own is NOT added up in a total row: the page's automatic total (autoTotals) skips a column that says total:false, and the
       boards' own total rows do not name it. Every other number column is added up exactly as before (the page's own function is RUN, not matched);
     - the week page is as it was (the order was for the month page): its list and its recovery and early-collection boards have no Teams column, its PMO
       boards keep theirs.
   The page drawn in a real browser from the real server's answer is tools/browser-checks/portal-commission-teams.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const rd = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const APP = rd('public/app.html');
const REP = rd('public/mod/reports.js');
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* The list's columns and the Teams column, RUN out of the module with the page's own `col`. */
function liftCols() {
  const from = REP.indexOf('var CMS_COLS = ['), to = REP.indexOf('VIEWS.commission = function(){');
  assert.ok(from > 0 && to > from, 'the module still defines the list\'s columns before the week view');
  const col = (APP.match(/function col\(key, label, kind\)\{[^\n]*\}/) || [])[0];
  assert.ok(col, 'the page\'s col() is found');
  return new Function(col + '\n' + REP.slice(from, to) + '\nreturn { CMS_COLS: CMS_COLS, CMS_TEAMS_COL: CMS_TEAMS_COL, CMS_COLS_MONTH: CMS_COLS_MONTH };')();
}
/* The page's automatic total row, RUN as itself. */
function liftAutoTotals() {
  const from = APP.indexOf('var PCT_FROM = {'), to = APP.indexOf('/** Every board is its own card with its OWN Excel and JPG buttons');
  assert.ok(from > 0 && to > from, 'autoTotals is found between the percentage table and the boards');
  const allNull = (APP.match(/function allNull_\([^)]*\)\{[\s\S]*?\n\}/) || [])[0];
  assert.ok(allNull, 'allNull_ is found');
  return new Function('function targetOf_(){ return null; }\n' + allNull + '\n' + APP.slice(from, to) + '\nreturn autoTotals;')();
}

test('ONE Teams column: a number, never added up, the second column of the month page\'s list; the week list is as it was', () => {
  const { CMS_COLS, CMS_TEAMS_COL, CMS_COLS_MONTH } = liftCols();
  assert.equal(CMS_TEAMS_COL.key, 'teams');
  assert.equal(CMS_TEAMS_COL.label, 'Teams', 'named as the PMO board has always named it');
  assert.equal(CMS_TEAMS_COL.kind, 'num', 'a number: right-aligned and sorted as one');
  assert.equal(CMS_TEAMS_COL.total, false, 'and never added up');
  assert.ok(/load/.test(CMS_TEAMS_COL.title), 'its header says what it is (the owner\'s word: the load)');
  assert.deepEqual(CMS_COLS.map(c => c.key), ['officer', 'recovered', 'recComm', 'paid', 'over', 'colComm', 'pmoComm', 'total', 'pct'], 'the week page\'s list: no Teams column, as before');
  assert.deepEqual(CMS_COLS_MONTH.map(c => c.key), ['officer', 'teams', 'recovered', 'recComm', 'paid', 'over', 'colComm', 'pmoComm', 'total', 'pct'], 'the month page\'s list: Teams after the officer');
  assert.equal(CMS_COLS_MONTH[1], CMS_TEAMS_COL, 'the very same column object the boards use');
  for (let i = 0; i < CMS_COLS.length; i++) assert.equal(CMS_COLS_MONTH[i === 0 ? 0 : i + 1], CMS_COLS[i], 'every other column is the week list\'s own');
});

test('the automatic total row skips a column that says total:false, and adds every other number column exactly as before', () => {
  const autoTotals = liftAutoTotals();
  const rows = [{ officer: 'A', teams: 3, paid: 4, total: 1000 }, { officer: 'B', teams: 2, paid: 1, total: 500 }, { officer: 'C', teams: 3, paid: 0, total: 0 }];
  const teams = { key: 'teams', label: 'Teams', kind: 'num', total: false };
  const cols = [{ key: 'officer', label: 'Officer', kind: 'text' }, teams, { key: 'paid', label: 'Paid', kind: 'num' }, { key: 'total', label: 'Total', kind: 'money' }];
  const t = autoTotals(rows, cols);
  assert.equal('teams' in t, false, 'three officers who each hold the same teams are not eight teams: the cell stays blank');
  assert.equal(t.paid, 5); assert.equal(t.total, 1500);
  // the same column WITHOUT the switch is added up, as every number column always was: the switch is what decides, not the key
  const t2 = autoTotals(rows, [cols[0], { key: 'teams', label: 'Teams', kind: 'num' }, cols[2], cols[3]]);
  assert.equal(t2.teams, 8); assert.equal(t2.paid, 5); assert.equal(t2.total, 1500);
  // total:true and total:undefined are "add it up"; only an explicit false is not
  assert.equal(autoTotals(rows, [cols[0], { key: 'teams', kind: 'num', total: true }]).teams, 8);
  assert.equal(autoTotals(rows, [cols[0], { key: 'teams', kind: 'num', total: undefined }]).teams, 8);
  // a list whose only number column is not added up has no total row at all (nothing to total), as a list with no number column always had
  assert.equal(autoTotals(rows, [cols[0], teams]), null);
  // money and durations obey the switch too
  assert.equal('total' in autoTotals(rows, [cols[0], cols[2], { key: 'total', kind: 'money', total: false }]), false);
  // and a percentage: a column that says total:false gets no average either (handbook Part 301)
  const shares = [{ share: 75, paid: 1 }, { share: 25, paid: 2 }];
  assert.equal(autoTotals(shares, [{ key: 'share', kind: 'pct' }, { key: 'paid', kind: 'num' }]).share, '~50%');
  assert.equal('share' in autoTotals(shares, [{ key: 'share', kind: 'pct', total: false }, { key: 'paid', kind: 'num' }]), false);
  assert.equal(autoTotals(shares, [{ key: 'share', kind: 'pct', total: false }]), null);
});

test('the month page: the three boards and the list carry the Teams column after the officer, and no total row adds it up', () => {
  const code = noComments(REP);
  const from = code.indexOf("board('cmMRec'"), to = code.indexOf("S.foldLabel = 'Orodha / List", from);      // the month page's own (the week page has one too, earlier)
  assert.ok(from > 0 && to > from, 'the month page\'s boards are found');
  const mo = code.slice(from, to);
  assert.match(mo, /d\.recBoard,\s*\[col\('officer','Recovery officer'\), CMS_TEAMS_COL\]/, 'Recovery - mwezi: the officer, then Teams');
  assert.match(mo, /d\.colBoard,\s*\[col\('officer','Early col officer'\), CMS_TEAMS_COL\]/, 'Early Collection - mwezi: the officer, then Teams');
  assert.match(mo, /d\.pmo, \[col\('officer','PMO'\), CMS_TEAMS_COL\]/, 'PMO Collection - mwezi: the same column object (it was a column of its own)');
  assert.equal((mo.match(/CMS_TEAMS_COL/g) || []).length, 3, 'three boards, one column each');
  assert.doesNotMatch(mo, /col\('teams'/, 'no second definition of the column on the month page');
  assert.match(mo, /S\.cols = CMS_COLS_MONTH;/, 'the list of the month page has it too');
  // the boards' own total rows name the fields to add: `teams` is not one of them
  const sums = [...mo.matchAll(/sumRow\(([\s\S]*?)\)\)\)/g)].map(m => m[1]);
  assert.equal(sums.length, 3, 'each of the three boards has its own total row');
  for (const s of sums) assert.doesNotMatch(s, /'teams'/, 'a board\'s total row does not add the teams up');
});

test('the week page is as it was: no Teams column on its list or on its recovery and early-collection boards; its PMO boards keep theirs', () => {
  const code = noComments(REP);
  const from = code.indexOf('VIEWS.commission = function(){'), to = code.indexOf('VIEWS.cmmonth = function(');
  assert.ok(from > 0 && to > from, 'the week view is found before the month view');
  const wk = code.slice(from, to);
  assert.doesNotMatch(wk, /CMS_TEAMS_COL|CMS_COLS_MONTH/, 'the week page does not use the month page\'s column');
  assert.match(wk, /S\.cols = CMS_COLS;/, 'its list is the week list');
  assert.match(wk, /d\.recBoard, \[col\('officer','Recovery officer'\)\]/, 'its recovery board begins with the officer alone');
  assert.match(wk, /d\.colBoard, \[col\('officer','Early col officer'\)\]/, 'and so does its early-collection board');
  assert.equal((wk.match(/col\('officer','PMO'\), col\('teams','Teams','num'\)/g) || []).length, 2, 'its two PMO boards (today, this week) keep the Teams column they always had');
});

/* THE HELPER IS TOLD IN THE SAME COMMIT (the owner's standing order of 1 Dec, A056): a card for the people who hold the Commission screen, in the page's own
   words, found by the questions people would ask about the column, and never sent to somebody who does not hold that screen. */
test('Claudian-PMO knows the Teams column: a card for the holders of the Commission screen, and for nobody else', async () => {
  process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
  const K = await import('../api/_lib/claudian-cards.js');
  const card = K.CARDS.find(c => c.id === 'reports-commission-teams');
  assert.ok(card, 'the card exists');
  assert.deepEqual(card.tabs, ['commission'], 'bound to the Commission screen');
  assert.equal(card.where, 'web'); assert.equal(card.leader, false);
  assert.match(card.text, /Month Commission page every table has a Teams column/);
  assert.match(card.text, /how many teams that officer holds/);
  assert.match(card.text, /Teams & Staff/); assert.match(card.text, /access code/);
  assert.match(card.text, /every team a person holds once/, 'the list counts a team once');
  assert.match(card.text, /never added up in a total row/);
  assert.doesNotMatch(card.text, /\d{2,}/, 'a statement of the system: no figure of anybody');
  const HOLDER = { source: 'portal', allTabs: false, tabs: ['commission', 'dashboard'], leader: false };
  const CLERK = { source: 'portal', allTabs: false, tabs: ['followup', 'dashboard'], leader: false };
  const PHONE = { source: 'call', allTabs: false, tabs: [], leader: true };
  const ids = (who, q) => K.pickCards(who, q).map(c => c.id);
  for (const q of ['what is the teams column on the month commission page', 'safu ya timu kwenye kamisheni ya mwezi inaonyesha nini', 'timu ngapi anashika kila afisa kwenye jedwali la kamisheni',
    'why is the teams column not added up in the total row of the commission table']) {
    assert.ok(ids(HOLDER, q).includes('reports-commission-teams'), 'a holder of the Commission screen is sent it for: ' + q);
    assert.equal(ids(CLERK, q).includes('reports-commission-teams'), false, 'somebody who does not hold the screen is not: ' + q);
    assert.equal(ids(PHONE, q).includes('reports-commission-teams'), false, 'nor a phone: ' + q);
  }
  // a question about commission that is not about the column still gets the commission card, and is not taken over by this one
  const general = ids(HOLDER, 'how are commission bands calculated');
  assert.ok(general.includes('reports-commission'), 'the commission card still answers a commission question');
  assert.equal(general[0] === 'reports-commission-teams', false, 'and the new card does not stand in front of it');
});
