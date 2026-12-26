/* wkroles -- the Weekly Report's boards by LEADER ROLE, a helper module of HOPE PMO's portal: fetched by modLoad_('wkroles') beside the
   weekly answer (VIEWS.weekly in app.html), with no VIEWS and no tab of its own. Plain script, no build step: every function here is a
   global exactly as it would be inside app.html, and it may use any helper the core page defines (board, col, money, pct). Bump `var BUILD`
   in app.html whenever this file changes -- the loader fetches it as /mod/wkroles.js?v=BUILD. */

/* =====================================================================================
   EVERY LEADER IN THE LEADERS' TABLE, ON THE WEEKLY REPORT -- AND EACH ROLE ON ITS OWN MEASURES.

     "weekly report is intended to have reports of all leaders in the leaders' table"      (Part 19)
     "weekly reports tab - on by roles - by OPM, by gmo, by manager, by credit and by bike all
      had their criteria and columns that you never corresponded to - unless it is in pending"
                                                                          (the owner, 19 Dec 2026)

   The weekly report answers "how is each TEAM doing"; a director asks "how is each PERSON doing", and most
   supervisors carry several teams, so a person's week is the roll-up across all of them. ALL of them, not
   just the ones with figures: a person named in the table whose teams produced nothing appears with zeros,
   because "this GMO sold nothing this week" is exactly what a Monday meeting needs to see. A team whose
   column is blank is grouped under (hakuna / nobody named), which is the prompt to go and fill it in.

   COMPUTED ON THIS SCREEN, from the team rows and the leaders table the weekly answer already carries: no
   request of its own, no second definition of a week. These are the same numbers the boards above print,
   added up a different way, so the two can never disagree.

   WHAT EACH ROLE IS MEASURED ON is ONE table, WK_PLAN below, so the owner can change it by a word. It is read
   off what the owner has already ordered, never made up:
     GMO      sales is the GMO's own (performance records: LEADER_COL.sales = gmo); the Leader Reports' Orodha also
              measures a GMO on collection and recovery, so they stand beside it.
     MANAGER  collection is the manager's own (LEADER_COL.collection = manager), with sales and recovery beside it.
     CREDIT   the Credit screen's own two measures: sales and the Count 1-6 progress, and its "overall" (the mean
              of the two). The analyst's approved sales by MONTH stay on the table that follows these boards.
     BIKE     recovery. "for bike ... they have how many customers, amount, recovered amt and recovery%" (Part 40).
     OPM      the whole scorecard: sales, collection and recovery, and their average. Early collection is not in the
              weekly book (it is on Leader Reports), so this average is of three and says so.
   The other three roles (PMO COL, RECOVERY and EXPECTED = early collection) keep the one generic board they
   have always had, which measures collection and recovery. */
var LEAD_LABELS = { collection: 'PMO COL' };
var WK_NOBODY = '(hakuna / nobody named)';
var WK_PLAN = {
  gmo:     { rank: 'salesPct', cols: ['salesN', 'sales', 'target', 'salesPct', 'collPct', 'recPct'],
             judged: 'mauzo dhidi ya lengo, makusanyo na urejeshaji pembeni / sales against target, collection and recovery beside it' },
  manager: { rank: 'collPct', cols: ['expected', 'collected', 'adjusted', 'uncollected', 'collPct', 'salesPct', 'recPct'],
             judged: 'makusanyo, mauzo na urejeshaji pembeni / collection, with sales and recovery beside it' },
  credit:  { rank: 'overall', cols: ['salesN', 'sales', 'target', 'salesPct', 'c16', 'cleared', 'reduced', 'bad', 'success', 'overall'],
             judged: 'mauzo na maendeleo ya Count 1\u20136; Overall ni wastani wa Sales % na Success % / sales and Count 1\u20136 progress; Overall is the mean of Sales % and Success %' },
  bike:    { rank: 'recPct', cols: ['uncollected', 'recovered', 'recToday', 'recPct'],
             judged: 'urejeshaji / recovery: what came back of what was uncollected' },
  opm:     { rank: 'avg', cols: ['sales', 'salesPct', 'collected', 'collPct', 'recovered', 'recPct', 'avg', 'success'],
             judged: 'jumla ya vipimo / the whole scorecard; Avg ni wastani wa Sales %, Collection % na Recovery % / Avg is the mean of Sales %, Collection % and Recovery %' }
};
/* The short names the subtitle gives each percentage's average by. */
var WK_PCT_NAMES = { salesPct: 'Sales', collPct: 'Col', recPct: 'Rec', success: 'Success', overall: 'Overall', avg: 'Avg' };
var WK_SUMS = ['salesN', 'sales', 'target', 'expected', 'collected', 'adjusted', 'uncollected', 'recovered', 'recToday',
  'c16', 'cleared', 'reduced', 'bad', 'stat'];
var WK_GOOD = function(){ return 'good'; }, WK_BAD = function(){ return 'bad'; };
var WK_MOVE = function(r){ return r.recovered > 0 ? 'good' : (r.recovered < 0 ? 'bad' : ''); };

/* Every column a role board may use, by key. A percentage names its two parts (`from`), so a grand total -- and an Excel
   or JPG of one -- is the ratio of the sums and never an average of the rows' own percentages. */
var WK_COL = {
  salesN:      function(){ return col('salesN', 'Loans', 'num'); },
  sales:       function(){ return col('sales', 'Sales', 'money'); },
  target:      function(){ return col('target', 'Target', 'money'); },
  salesPct:    function(){ return { key: 'salesPct', label: 'Sales %', kind: 'pct', from: ['sales', 'target'] }; },
  expected:    function(){ return col('expected', 'Expected', 'money'); },
  collected:   function(){ return { key: 'collected', label: 'Collected', kind: 'money', cls: WK_GOOD }; },
  adjusted:    function(){ return { key: 'adjusted', label: 'Iliyonasia', kind: 'money', cls: function(r){ return r.adjusted ? 'good' : ''; } }; },
  uncollected: function(){ return { key: 'uncollected', label: 'Uncollected', kind: 'money', cls: WK_BAD }; },
  collPct:     function(){ return { key: 'collPct', label: 'Collection %', kind: 'pct', from: ['collected', 'expected'] }; },
  recovered:   function(){ return { key: 'recovered', label: 'Recovered', kind: 'money', cls: WK_MOVE }; },
  recToday:    function(){ return { key: 'recToday', label: 'Leo rec / today', kind: 'money',
                  cls: function(r){ return r.recToday > 0 ? 'good' : (r.recToday < 0 ? 'bad' : ''); } }; },
  recPct:      function(){ return { key: 'recPct', label: 'Recovery %', kind: 'pct', from: ['recovered', 'uncollected'] }; },
  c16:         function(){ return col('c16', 'Count 1\u20136', 'num'); },
  cleared:     function(){ return { key: 'cleared', label: 'Cleared', kind: 'num', cls: WK_GOOD }; },
  reduced:     function(){ return { key: 'reduced', label: 'Reduced', kind: 'num', cls: WK_GOOD }; },
  bad:         function(){ return { key: 'bad', label: 'Bad', kind: 'num', cls: WK_BAD }; },
  success:     function(){ return { key: 'success', label: 'Success %', kind: 'pct', from: ['wins', 'c16'] }; },
  overall:     function(){ return { key: 'overall', label: 'Overall %', kind: 'pct' }; },
  avg:         function(){ return { key: 'avg', label: 'Avg %', kind: 'pct' }; }
};

/* One percentage, from its own two sums: null (a dash on screen) when there is nothing to divide by, never a nought. */
function wkPct_(n, den){ return den > 0 ? Math.round(1000 * n / den) / 10 : null; }
/* The mean of the figures that exist: a measure that has nothing to measure is not a nought, so it is left out of the mean. */
function wkMean_(list){
  var vs = list.filter(function(v){ return v != null; });
  return vs.length ? Math.round(10 * vs.reduce(function(s, v){ return s + v; }, 0) / vs.length) / 10 : null;
}
/* Every percentage of ONE row -- or of the total row -- worked out from that row's own sums. */
function wkFill_(b){
  b.salesPct = wkPct_(b.sales, b.target);
  b.collPct = wkPct_(b.collected, b.expected);
  b.recPct = wkPct_(b.recovered, b.uncollected);
  b.wins = b.cleared + b.reduced;
  b.success = wkPct_(b.wins, b.c16);
  b.overall = wkMean_([b.salesPct, b.success]);
  b.avg = wkMean_([b.salesPct, b.collPct, b.recPct]);
  return b;
}

/* The people of one role column, each with the roll-up of the teams they hold. A team's sales target is counted
   only where the team has a row this week, exactly as the company target above it is (so the totals agree). */
function wkGroup_(d, colKey){
  var byTeam = {};
  (d.teams || []).forEach(function(t){ byTeam[String(t.team || '').trim().toUpperCase()] = t; });
  var per = Number(d.perTarget) || (d.teamTotals && d.teamCount ? Number(d.teamTotals.companyTarget) / d.teamCount : 0) || 0;
  var by = {};
  (d.teamRows || []).forEach(function(tr){
    var who = String(tr[colKey] == null ? '' : tr[colKey]).trim();
    var k = who ? who.toUpperCase() : ' ';                       // blank sorts last, under one heading
    if (!by[k]) {
      by[k] = { leader: who || WK_NOBODY, teams: 0, teamList: [] };
      WK_SUMS.forEach(function(f){ by[k][f] = 0; });
    }
    var b = by[k];
    b.teams++; b.teamList.push(tr.team);
    var t = byTeam[String(tr.team || '').trim().toUpperCase()];
    if (t) {
      b.target += per;
      WK_SUMS.forEach(function(f){ if (f !== 'target') b[f] += Number(t[f]) || 0; });
    }
  });
  return Object.keys(by).map(function(k){
    var b = by[k];
    b.teamList = b.teamList.slice().sort().join(', ');
    return wkFill_(b);
  });
}

/* ONE board: the rows of wkGroup_, in the order the caller chose, a leader column that says which role it is, and a total row
   that is the ratio of the sums. Where the caller names a ranking percentage (`rank`), a name whose own figure is below the
   total row goes red with it ("officers names column below gen average should be on red"): the same rule the team boards
   already follow, told which percentage this board's names answer to. */
function wkBoard_(d, colKey, label, rows, cols, rank, judged){
  var sum = function(f){ return rows.reduce(function(s, r){ return s + (Number(r[f]) || 0); }, 0); };
  var named = rows.filter(function(r){ return r.leader.charAt(0) !== '('; });
  var pctCols = cols.filter(function(c){ return c.kind === 'pct'; });
  /* THE AVERAGE IS OF THE NAMED ROWS SHOWN HERE, NEVER A RATIO OF SUMS -- the grand total row below is already that
     (collected over expected, over every team put together); a second figure with the same arithmetic would say nothing
     new. This one means "how is the typical named person on THIS board doing": the mean of each one's own percentage,
     which a big team and a small team pull on equally. Said that way in the subtitle so neither is mistaken for the other. */
  var means = pctCols.map(function(c){
    var m = wkMean_(named.map(function(r){ return r[c.key]; }));
    return (WK_PCT_NAMES[c.key] || c.label) + ' ' + pct(m);
  });
  var tot = { leader: '', teams: sum('teams'), teamList: '' };
  WK_SUMS.forEach(function(f){ tot[f] = sum(f); });
  wkFill_(tot);
  return board('wl_' + colKey, 'Kwa ' + label + ' / By ' + label,
    money(named.length) + ' named \u00b7 ' + money(sum('teams')) + ' teams \u00b7 wiki nzima / the whole week'
      + (judged ? ' \u00b7 kipimo / judged on: ' + judged : '')
      + ' \u00b7 wastani wa waliotajwa / avg of those named: ' + means.join(' \u00b7 '),
    rows,
    [{ key: 'leader', label: label, nameCol: true, avgKey: rank,
       cls: function(r){ return r.leader.charAt(0) === '(' ? 'bad' : ''; } },
     col('teams', 'Teams', 'num')].concat(cols, [col('teamList', 'Which teams')]),      // WHICH teams stands last (handbook Part 326, the owner's order of 26 Dec 2026)
    tot);
}

function weeklyLeaderBoards(d){
  var colKeys = d.leadCols || ['opm', 'recovery', 'gmo', 'manager', 'credit', 'expected', 'bike', 'collection'];
  var withAdj = !!(d.teamTotals && d.teamTotals.adjusted);
  var any = false;
  var out = colKeys.map(function(colKey){
    var rows = wkGroup_(d, colKey);
    if (!rows.length) return '';
    any = true;
    var label = LEAD_LABELS[colKey] || colKey.toUpperCase();
    var plan = WK_PLAN[colKey];
    if (plan) {
      /* A ROLE WITH ITS OWN MEASURES: ranked best to worst on its own percentage, the unnamed bucket last. */
      rows.sort(function(a, b){
        var an = a.leader === WK_NOBODY, bn = b.leader === WK_NOBODY;
        if (an !== bn) return an ? 1 : -1;
        var x = a[plan.rank], y = b[plan.rank];
        if ((x == null) !== (y == null)) return x == null ? 1 : -1;
        return ((y || 0) - (x || 0)) || (b.sales - a.sales) || (a.leader < b.leader ? -1 : (a.leader > b.leader ? 1 : 0));
      });
      var cols = plan.cols.filter(function(k){ return k !== 'adjusted' || withAdj; }).map(function(k){ return WK_COL[k](); });
      return wkBoard_(d, colKey, label, rows, cols, plan.rank, plan.judged);
    }
    /* THE GENERIC BOARD, as it has always been (collection and recovery of the teams a person holds): PMO COL, RECOVERY and
       EXPECTED (early collection) officers. Best collected first. The name goes red with the percentage it answers to. */
    rows.sort(function(a, b){ return (b.collected - a.collected) || (b.sales - a.sales); });
    return wkBoard_(d, colKey, label, rows, [
      col('sales', 'Sales', 'money'),
      col('expected', 'Expected', 'money'),
      WK_COL.collected(),
      WK_COL.collPct(),
      WK_COL.uncollected(),
      { key: 'recovered', label: 'Recovered', kind: 'money', cls: function(r){ return r.recovered > 0 ? 'good' : ''; } },
      WK_COL.recPct()], colKey === 'recovery' ? 'recPct' : 'collPct', '');
  }).join('');
  return any ? out : '';
}

/* CREDIT ANALYSTS' OWN MONTHLY PROGRESS, week by week (item 13's own words: "the credit analyst with its own monthly progress table").
   One row an analyst, one MONEY column a week of the calendar month the shown week falls in (the server already stopped at it -- never
   past the week the bar is on), a Total and its % of the whole month's own target. The target is the SAME per-team weekly figure every
   other board on this screen measures Sales against, scaled by however many teams the analyst's name sits on today's credit column
   (credit()'s own floor-at-one, Part 235) -- so a one-team analyst and a three-team analyst are never compared on the same bar. Paging
   the week bar pages this table with it; there is no second week to choose here.

   The grand total is never an average of the rows' own percentages -- the same rule every board on this screen already follows
   (fillPctTotals' own `from`): the week and month columns carry their own target alongside the money, so the bar at the foot is the
   honest ratio of the SUMS, not of what each analyst happened to score. */
function weeklyCreditMonthly(d){
  var cm = d.creditMonthly;
  if (!cm || !cm.rows || !cm.rows.length) return '';
  var cols = [col('analyst', 'Mchambuzi wa mikopo / Credit analyst'),
    { key: 'teams', label: 'Teams', kind: 'num', total: false }]
    .concat((cm.weeks || []).map(function(w, i){ return col('w' + i, w, 'money'); }))
    .concat([col('total', 'Jumla / Total', 'money'),
      { key: 'totalPct', label: '% ya mwezi / % of month', kind: 'pct', from: ['total', 'monthTarget'] }]);
  return board('wCreditMonth',
    'Wachambuzi wa mikopo \u2014 maendeleo ya mwezi / Credit analysts \u2014 monthly progress',
    'mauzo yaliyoidhinishwa, wiki kwa wiki, dhidi ya lengo la kila wiki \u00b7 jina kutoka Teams & Staff'
      + ' kamwe si ID / approved sales, week by week, against each week\u2019s own target \u00b7 named from'
      + ' Teams & Staff, never an ID',
    cm.rows, cols);
}
