/* THE WEEKLY REPORT'S BOARDS BY LEADER ROLE, EACH ROLE ON ITS OWN MEASURES (handbook Part 260; ledger A113 and A078).

     "weekly reports tab - on by roles - by OPM, by gmo, by manager, by credit and by bike all had their criteria and columns that
      you never corresponded to - unless it is in pending" -- the owner, 19 Dec 2026
     "team names column or officers names column below gen average should be on red" -- the owner, kept in the page's colour rule (Part 233)

   What runs here is the page's own code: the module public/mod/wkroles.js is RUN whole, on the page's real col() / money() / pct()
   (taken out of public/app.html) and with board() stubbed to CAPTURE what it is asked to draw, so a figure in a captured board is the
   figure the screen would print. The colour rule is the page's own too (NAME_KEYS, colourCtx_, pctClass_, cellCls_), so "a name goes
   red" is asked of the real rule and not of a copy.

   The made-up fixture is small enough to work every figure by hand; the comments say how. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const PUBLIC = new URL('../public/', import.meta.url).pathname;
const APP = readFileSync(join(PUBLIC, 'app.html'), 'utf-8');
const MOD = readFileSync(join(PUBLIC, 'mod', 'wkroles.js'), 'utf-8');

function lift() {
  const grab = re => {
    const m = APP.match(re);
    assert.ok(m, 'app.html no longer contains ' + re + ' -- the extractor needs updating');
    return m[0];
  };
  const code = [
    'var S = { targets: { col: 90, rec: 120, ecol: 95 } };',
    'var BOARDS_CAPTURED = [];',
    'function board(id, title, sub, rows, cols, totalRow){ BOARDS_CAPTURED.push({id:id, title:title, sub:sub, rows:rows, cols:cols, totalRow:totalRow}); return ""; }',
    grab(/function col\(key, label, kind\)\{[^\n]*\}/),
    grab(/function money\(n\)\{[\s\S]*?\}/),
    grab(/function pct\(v\)\{[\s\S]*?\n\}/),
    grab(/var NAME_KEYS = \{[\s\S]*?\};/),
    grab(/var AVG_KEYS = \[[\s\S]*?\];/),
    grab(/function targetOf_\(c\)\{[\s\S]*?\n\}/),
    grab(/function colourCtx_\(cols, tot, rows\)\{[\s\S]*?\n\}/),
    grab(/function pctClass_\(r, c, ctx\)\{[\s\S]*?\n\}/),
    grab(/function cellCls_\(r, c, ctx\)\{[\s\S]*?\n\}/),
    MOD,
    'return { weeklyLeaderBoards: weeklyLeaderBoards, weeklyCreditMonthly: weeklyCreditMonthly, WK_SUMS: WK_SUMS, WK_PLAN: WK_PLAN,',
    '  colourCtx_: colourCtx_, cellCls_: cellCls_, captured: function(){ var c = BOARDS_CAPTURED; BOARDS_CAPTURED = []; return c; } };',
  ].join('\n');
  return new Function(code)();
}

const PER = 1000;                      // the weekly sales target of ONE team
const team = (name, o) => Object.assign({ team: name, sales: 0, salesN: 0, expected: 0, collected: 0, adjusted: 0, uncollected: 0,
  recovered: 0, recToday: 0, c16: 0, cleared: 0, reduced: 0, bad: 0, stat: 0 }, o);
/* Two named teams that hold the figures and a third that has produced nothing, plus a fourth that is named in the leaders' table and has no
   row at all this week. Every role column names the same two people on the first two teams and nobody on the others, except GMO and OPM,
   which name a second person on the last two. */
function data(extra) {
  return Object.assign({
    perTarget: PER, teamCount: 3,
    teamTotals: { adjusted: 0, companyTarget: 3 * PER },
    teams: [
      team('KONGOWE', { sales: 1500, salesN: 3, expected: 10000, collected: 9000, uncollected: 1000, recovered: 400, recToday: 100, c16: 4, cleared: 1, reduced: 1, bad: 1, stat: 1 }),
      team('MBAGALA', { sales: 500, salesN: 1, expected: 20000, collected: 10000, uncollected: 10000, recovered: 1000, recToday: 0, c16: 6, cleared: 1, reduced: 0, bad: 3, stat: 2 }),
      team('LUGUMI', { expected: 5000, uncollected: 5000 }),
    ],
    teamRows: [
      { team: 'KONGOWE', opm: 'OPM ONE', recovery: 'REC A', gmo: 'GMO A', manager: 'MGR A', credit: 'CRED A', expected: 'ECOL A', bike: 'BIKE A', collection: 'COL A' },
      { team: 'MBAGALA', opm: 'OPM ONE', recovery: 'REC A', gmo: 'GMO A', manager: 'MGR B', credit: 'CRED A', expected: 'ECOL A', bike: 'BIKE B', collection: 'COL A' },
      { team: 'LUGUMI', opm: 'OPM TWO', recovery: '', gmo: 'GMO B', manager: '', credit: '', expected: '', bike: '', collection: '' },
      { team: 'QUIET', opm: 'OPM TWO', recovery: '', gmo: 'GMO B', manager: '', credit: '', expected: '', bike: '', collection: '' },
    ],
    leadCols: ['opm', 'recovery', 'gmo', 'manager', 'credit', 'expected', 'bike', 'collection'],
  }, extra || {});
}
function boards(d) {
  const M = lift();
  M.weeklyLeaderBoards(d);
  const byId = Object.fromEntries(M.captured().map(b => [b.id, b]));
  return { M, byId };
}
const labels = b => b.cols.map(c => c.label);
const leaders = b => b.rows.map(r => r.leader);
/* The real colour rule, asked of one board's NAME cell for one row. */
function nameCls(M, b, leader) {
  const ctx = M.colourCtx_(b.cols, b.totalRow, b.rows);
  return M.cellCls_(b.rows.find(r => r.leader === leader), b.cols[0], ctx);
}

test('every role column still gets its own board, in the order the server sends them, and a board with nobody to name draws nothing', () => {
  const { byId } = boards(data());
  assert.deepEqual(Object.keys(byId), ['wl_opm', 'wl_recovery', 'wl_gmo', 'wl_manager', 'wl_credit', 'wl_expected', 'wl_bike', 'wl_collection']);
  assert.equal(byId.wl_gmo.title, 'Kwa GMO / By GMO');
  assert.equal(byId.wl_collection.title, 'Kwa PMO COL / By PMO COL', 'the PMO collection officers keep their plain label');
  const M = lift();
  assert.equal(M.weeklyLeaderBoards({ leadCols: ['gmo'], teamRows: [], teams: [] }), '', 'no teams, no boards');
  assert.equal(M.weeklyLeaderBoards({}), '', 'and the same when the server sent nothing to show');
});

test('GMO: judged on SALES against target, collection and recovery beside it; ranked on Sales %; the grand total is a ratio of sums', () => {
  const { byId } = boards(data());
  const b = byId.wl_gmo;
  assert.deepEqual(labels(b), ['GMO', 'Teams', 'Loans', 'Sales', 'Target', 'Sales %', 'Collection %', 'Recovery %', 'Which teams']);
  assert.deepEqual(leaders(b), ['GMO A', 'GMO B'], 'best Sales % first');
  const a = b.rows[0], z = b.rows[1];
  // GMO A holds KONGOWE and MBAGALA: 1,500 + 500 = 2,000 sold in 4 loans against 2 x 1,000.
  assert.deepEqual([a.teams, a.salesN, a.sales, a.target, a.salesPct], [2, 4, 2000, 2000, 100]);
  assert.equal(a.collPct, Math.round(1000 * 19000 / 30000) / 10);
  assert.equal(a.recPct, Math.round(1000 * 1400 / 11000) / 10);
  // GMO B holds LUGUMI (a row, sold nothing) and QUIET (no row at all): two teams, but a target for the one that has a row, as the
  // company target above is. Somebody named whose teams sold nothing is on the board at zero, never missing.
  assert.deepEqual([z.teams, z.salesN, z.sales, z.target, z.salesPct], [2, 0, 0, 1000, 0]);
  assert.equal(z.teamList, 'LUGUMI, QUIET');
  // The grand total is 2,000 of 3,000 -- 66.7%, not the 50% that averaging 100% and 0% would say.
  assert.equal(b.totalRow.salesPct, 66.7);
  assert.equal(b.totalRow.collPct, Math.round(1000 * 19000 / 35000) / 10);
  assert.equal(b.totalRow.recPct, Math.round(1000 * 1400 / 16000) / 10);
  assert.equal(b.totalRow.target, 3000, 'it agrees with the company target the by-team boards print');
  assert.equal(b.totalRow.teams, 4);
  assert.ok(/judged on: mauzo dhidi ya lengo/.test(b.sub) && /Sales 50% \u00b7 Col 32% \u00b7 Rec 6%/.test(b.sub),
    'the subtitle says what the board is judged on, and the mean of the named rows\' own percentages: ' + b.sub);
});

test('MANAGER: judged on COLLECTION; Iliyonasia appears only in a week that has a correction; ranked on Collection %', () => {
  const plain = boards(data()).byId.wl_manager;
  assert.deepEqual(labels(plain), ['MANAGER', 'Teams', 'Expected', 'Collected', 'Uncollected', 'Collection %', 'Sales %', 'Recovery %', 'Which teams']);
  assert.deepEqual(leaders(plain), ['MGR A', 'MGR B', '(hakuna / nobody named)']);
  assert.equal(plain.rows[0].collPct, 90);
  assert.equal(plain.rows[1].collPct, 50);
  assert.equal(plain.rows[0].salesPct, 150, 'KONGOWE sold 1,500 against its 1,000');
  assert.equal(plain.totalRow.collPct, Math.round(1000 * 19000 / 35000) / 10);
  const corrected = boards(data({ teamTotals: { adjusted: 700, companyTarget: 3 * PER } })).byId.wl_manager;
  assert.deepEqual(labels(corrected), ['MANAGER', 'Teams', 'Expected', 'Collected', 'Iliyonasia', 'Uncollected', 'Collection %', 'Sales %', 'Recovery %', 'Which teams'],
    'the correction has its own column when there is one, beside what it moved, as on the by-team board');
});

test('CREDIT: sales and Count 1-6 progress, and an Overall that is the mean of Sales % and Success % (the Credit screen\'s own rule, not halved when nothing is measured)', () => {
  const b = boards(data()).byId.wl_credit;
  assert.deepEqual(labels(b), ['CREDIT', 'Teams', 'Loans', 'Sales', 'Target', 'Sales %', 'Count 1\u20136', 'Cleared', 'Reduced', 'Bad', 'Success %', 'Overall %', 'Which teams']);
  assert.deepEqual(leaders(b), ['CRED A', '(hakuna / nobody named)']);
  const a = b.rows[0];
  // KONGOWE 4 + MBAGALA 6 = 10 customers in Count 1-6; cleared 2 and reduced 1 are the 3 wins: 30%. Sales 100%. Overall (100 + 30) / 2.
  assert.deepEqual([a.c16, a.cleared, a.reduced, a.bad, a.success, a.salesPct, a.overall], [10, 2, 1, 4, 30, 100, 65]);
  // The unnamed bucket has no customer in Count 1-6 to judge: Success % is a dash, and Overall is its Sales % alone (0), not half of it.
  const none = b.rows[1];
  assert.equal(none.success, null);
  assert.equal(none.overall, 0);
  const lone = boards(data({ teams: [team('KONGOWE', { sales: 800, salesN: 2 })], teamRows: [{ team: 'KONGOWE', credit: 'CRED A' }], leadCols: ['credit'] })).byId.wl_credit;
  assert.equal(lone.rows[0].success, null, 'nobody in Count 1-6 is not a nought');
  assert.equal(lone.rows[0].overall, 80, 'Overall is the mean of the figures that exist: here Sales % alone, 800 of 1,000');
  // The total row: 3 wins of 10 is 30% (a ratio of sums), and Overall is worked from the total row's own two figures.
  assert.equal(b.totalRow.success, 30);
  assert.equal(b.totalRow.salesPct, 66.7);
  assert.equal(b.totalRow.overall, 48.4);
});

test('BIKE: judged on RECOVERY -- what was uncollected, what came back, today, and Recovery %', () => {
  const b = boards(data()).byId.wl_bike;
  assert.deepEqual(labels(b), ['BIKE', 'Teams', 'Uncollected', 'Recovered', 'Leo rec / today', 'Recovery %', 'Which teams']);
  assert.deepEqual(leaders(b), ['BIKE A', 'BIKE B', '(hakuna / nobody named)']);
  assert.deepEqual(b.rows.map(r => r.recPct), [40, 10, 0]);
  assert.deepEqual([b.rows[0].uncollected, b.rows[0].recovered, b.rows[0].recToday], [1000, 400, 100]);
  assert.equal(b.totalRow.recPct, Math.round(1000 * 1400 / 16000) / 10);
});

test('OPM: the whole scorecard -- Sales %, Collection %, Recovery % and the average of the three, with Count 1-6 Success % beside it', () => {
  const b = boards(data()).byId.wl_opm;
  assert.deepEqual(labels(b), ['OPM', 'Teams', 'Sales', 'Sales %', 'Collected', 'Collection %', 'Recovered', 'Recovery %', 'Avg %', 'Success %', 'Which teams']);
  assert.deepEqual(leaders(b), ['OPM ONE', 'OPM TWO'], 'ranked on the average, best first');
  const one = b.rows[0];
  assert.deepEqual([one.salesPct, one.collPct, one.recPct], [100, 63.3, 12.7]);
  assert.equal(one.avg, 58.7, 'the mean of the three, to one decimal');
  assert.equal(one.success, 30);
  // The last row has no Count 1-6: Success % is a dash, and the average is of the three measures it does have (all nought here).
  assert.equal(b.rows[1].avg, 0);
  assert.equal(b.rows[1].success, null);
  assert.ok(/judged on: jumla ya vipimo/.test(b.sub) && /Avg is the mean of Sales %, Collection % and Recovery %/.test(b.sub));
});

test('the nobody-named bucket is LAST on every role board, even when its own figure is the best on the board', () => {
  const strong = data({ teams: [
    team('KONGOWE', { sales: 100, salesN: 1, expected: 10000, collected: 1000, uncollected: 9000, recovered: 100, c16: 2, cleared: 0, reduced: 0, bad: 2 }),
    team('LUGUMI', { sales: 5000, salesN: 9, expected: 5000, collected: 5000, uncollected: 0, recovered: 0, c16: 1, cleared: 1 }),
  ], teamRows: [
    { team: 'KONGOWE', opm: 'OPM ONE', gmo: 'GMO A', manager: 'MGR A', credit: 'CRED A', bike: 'BIKE A' },
    { team: 'LUGUMI', opm: '', gmo: '', manager: '', credit: '', bike: '' },
  ], leadCols: ['opm', 'gmo', 'manager', 'credit', 'bike'] });
  const { byId } = boards(strong);
  for (const id of ['wl_opm', 'wl_gmo', 'wl_manager', 'wl_credit', 'wl_bike']) {
    const ls = leaders(byId[id]);
    assert.equal(ls[ls.length - 1], '(hakuna / nobody named)', id + ': the prompt to fill the column in stands last, however well the unnamed teams did');
    assert.equal(ls.length, 2, id);
  }
  assert.equal(byId.wl_gmo.rows[1].salesPct, 500, 'and it is still the best figure there, which is why it had to be sent to the bottom on purpose');
});

test('a NAME goes red with its board\'s own percentage when below that board\'s total row -- the real colour rule, on every role board', () => {
  const { M, byId } = boards(data());
  // The leader column is told which percentage it answers to, and that it is a name (its key, "leader", is not one of the page's own).
  for (const id of ['wl_opm', 'wl_gmo', 'wl_manager', 'wl_credit', 'wl_bike']) {
    const lead = byId[id].cols[0];
    assert.equal(lead.nameCol, true, id);
    assert.equal(lead.avgKey, M.WK_PLAN[id.slice(3)].rank, id + ': the name answers to the rank percentage');
    assert.ok(byId[id].cols.some(c => c.key === lead.avgKey && c.kind === 'pct'), id + ': and that percentage is on the board');
  }
  // GMO: GMO A 100% is at the Sales target (green on its own cell, so its name is not red); GMO B 0% is below the 66.7% total: red.
  assert.equal(nameCls(M, byId.wl_gmo, 'GMO A'), '');
  assert.equal(nameCls(M, byId.wl_gmo, 'GMO B'), 'bad');
  // MANAGER: total 54.3%. MGR A 90% is at the Collection target (90), MGR B 50% is under the total: red; the unnamed bucket is red by its own rule.
  assert.equal(nameCls(M, byId.wl_manager, 'MGR A'), '');
  assert.equal(nameCls(M, byId.wl_manager, 'MGR B'), 'bad');
  // BIKE: total 8.8%. BIKE A 40% is clear of it, BIKE B 10% too, the unnamed 0% is under it.
  assert.equal(nameCls(M, byId.wl_bike, 'BIKE A'), '');
  assert.equal(nameCls(M, byId.wl_bike, 'BIKE B'), '');
  assert.equal(nameCls(M, byId.wl_bike, '(hakuna / nobody named)'), 'bad');
  // The generic boards follow the same rule: Collection % for early collection and PMO collection, Recovery % for the recovery officers.
  assert.equal(byId.wl_recovery.cols[0].avgKey, 'recPct');
  assert.equal(byId.wl_expected.cols[0].avgKey, 'collPct');
  assert.equal(byId.wl_collection.cols[0].avgKey, 'collPct');
  assert.equal(nameCls(M, byId.wl_collection, '(hakuna / nobody named)'), 'bad');
  assert.equal(nameCls(M, byId.wl_collection, 'COL A'), '', 'COL A is at 63% of 35% of the pooled books: above the total row, not red');
});

/* "anywhere else that sounds similar since some staff have 20 teams and its so vast" -- the owner, 26 Dec 2026 (handbook Part 326). */
test('ON EVERY BOARD BY LEADER the list of WHICH teams is the last column, after every figure; the count of teams stays beside the name', () => {
  const { byId } = boards(data());
  const ids = Object.keys(byId).filter(id => /^wl_/.test(id));
  assert.ok(ids.length >= 8, 'every leader role has a board: ' + ids.join(','));
  for (const id of ids) {
    const l = labels(byId[id]);
    assert.equal(l[l.length - 1], 'Which teams', id + ': which teams is last');
    assert.equal(l[1], 'Teams', id + ': how many teams is second');
    assert.equal(l.filter(x => x === 'Which teams').length, 1, id);
  }
});

test('the three boards that were not named keep the generic board they always had: the same columns, the same order (which teams last, as on every board since 26 Dec 2026), the same subtitle', () => {
  const { byId } = boards(data());
  for (const [id, label] of [['wl_recovery', 'RECOVERY'], ['wl_expected', 'EXPECTED'], ['wl_collection', 'PMO COL']]) {
    const b = byId[id];
    assert.deepEqual(labels(b), [label, 'Teams', 'Sales', 'Expected', 'Collected', 'Collection %', 'Uncollected', 'Recovered', 'Recovery %', 'Which teams'], id);
    assert.deepEqual(leaders(b), [label === 'PMO COL' ? 'COL A' : (label === 'RECOVERY' ? 'REC A' : 'ECOL A'), '(hakuna / nobody named)'], id + ': best collected first');
    // One named officer here: 19,000 of 30,000 is 63.3% and 1,400 of 11,000 is 12.7%, and the subtitle's mean of a single row is that row.
    assert.ok(b.sub.endsWith('avg of those named: Col 63% \u00b7 Rec 13%'), id + ': ' + b.sub);
    assert.ok(!/judged on/.test(b.sub), id + ': no new clause on the boards that were not asked about');
    assert.equal(b.totalRow.collPct, Math.round(1000 * 19000 / 35000) / 10);
  }
});

test('every column a board names is a field its rows (and its total row) really carry, and every part of a percentage is there to add up', () => {
  const { byId, M } = boards(data({ teamTotals: { adjusted: 700, companyTarget: 3 * PER } }));
  for (const [id, b] of Object.entries(byId)) {
    for (const c of b.cols) {
      for (const r of b.rows) assert.ok(c.key in r, id + ': a row has no ' + c.key);
      if (c.key !== 'leader' && c.key !== 'teamList') assert.ok(c.key in b.totalRow, id + ': the total row has no ' + c.key);
      if (c.from) for (const p of c.from) assert.ok(p in b.rows[0], id + ': ' + c.key + ' is made from ' + p + ', which a row does not carry');
      // A percentage that names its two parts has, on the total row, exactly the ratio of those two sums: the same one an Excel or JPG of the board is given.
      if (c.from && b.totalRow[c.from[1]] > 0) assert.equal(Math.round(1000 * b.totalRow[c.from[0]] / b.totalRow[c.from[1]]) / 10, b.totalRow[c.key],
        id + ': ' + c.key + ' on the total row is the ratio of the two sums it names (' + c.from.join(' / ') + ')');
    }
  }
  assert.deepEqual(M.WK_SUMS, ['salesN', 'sales', 'target', 'expected', 'collected', 'adjusted', 'uncollected', 'recovered', 'recToday', 'c16', 'cleared', 'reduced', 'bad', 'stat'],
    'the fields a leader is rolled up from -- the weekly answer\'s team rows carry every one (test/portal.test.mjs pins that end)');
});

test('the one table that says what each role is judged on names exactly the five roles that were asked about, each with a ranking percentage that is one of its columns', () => {
  const { M } = boards(data());
  assert.deepEqual(Object.keys(M.WK_PLAN).sort(), ['bike', 'credit', 'gmo', 'manager', 'opm']);
  for (const [role, plan] of Object.entries(M.WK_PLAN)) {
    assert.ok(plan.cols.includes(plan.rank), role + ': ranked on a column it shows');
    assert.ok(plan.judged && /\//.test(plan.judged), role + ': says in both languages what it is judged on');
  }
});

test('the credit analysts\' monthly table moved with the builders and still builds one board of its own', () => {
  const M = lift();
  assert.equal(M.weeklyCreditMonthly({}), '');
  M.weeklyCreditMonthly({ creditMonthly: { weeks: ['2026-12-07'], rows: [{ analyst: 'CRED A', teams: 2, total: 5, monthTarget: 10, w0: 5, totalPct: 50 }] } });
  const b = M.captured()[0];
  assert.equal(b.id, 'wCreditMonth');
  assert.deepEqual(b.cols.find(c => c.key === 'totalPct').from, ['total', 'monthTarget']);
});

test('the page: the weekly screen fetches the module beside its answer, says so on the screen when it cannot, and the core no longer holds the builders', () => {
  assert.ok(/Promise\.all\(\[srv\('weekly', \{weekOf:weekOf\}\), modLoad_\('wkroles'\)\.then\(function\(\)\{ return true; \}, function\(\)\{ return false; \}\)\]\)/.test(APP),
    'one wait for both, and a module that fails becomes false, never a rejected screen');
  assert.ok(/roles \? weeklyLeaderBoards\(d\) \+ weeklyCreditMonthly\(d\)/.test(APP), 'the boards are drawn only when the module is there');
  assert.ok(/Bodi za viongozi hazikupakia/.test(APP) && /The boards by leader did not load/.test(APP), 'and the screen says so in both languages when it is not');
  assert.ok(!/function weeklyLeaderBoards/.test(APP) && !/function weeklyCreditMonthly/.test(APP) && !/var LEAD_LABELS/.test(APP), 'the core carries no copy');
  assert.ok(!/^VIEWS\./m.test(MOD), 'a helper module: no screen of its own');
  assert.ok(!/wkroles/.test(APP.match(/var MOD_OF = \{[\s\S]*?\};/)[0]), 'and no tab is mapped to it');
  assert.ok(/^\/\* wkroles -- /.test(MOD), 'it carries the house header');
  // The legend says the names follow the rule on these boards too, in both languages.
  assert.ok(/jina la kiongozi linafuata sheria hiyo hiyo dhidi ya JUMLA ya bodi hiyo/.test(APP) && /a leader\u2019s name follows the same rule against that board\u2019s own JUMLA/.test(APP.replace(/'\s*\n\s*\+ '/g, '')),
    'the legend of the screen says so');
});
