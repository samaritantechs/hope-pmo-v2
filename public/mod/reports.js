/* reports -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it was inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/reports.js?v=BUILD. */

/* =====================================================================================
   THE MONTH REPORT -- "i wish like a chip to open a monthly report that shows the 4 weeks
   summaries progress and summary".
   One row per week of the CALENDAR month (a month opening midweek gets a short first week
   rather than borrowing days from the month before), sales / collection / recovery on each,
   the movement against the week before beside each figure, and the month's totals in the
   cards and the footer. The table engine gives search, sort, Excel and JPG for free, which
   is the point -- this is the report that goes to the WhatsApp groups. */
/* =====================================================================================
   GOOD AND BAD PERFORMING TEAMS, WEEK BY WEEK.

     "GM needs monthly Good and Bad performing teams trend by sales, collection and recovery
      ... sales progress by weeks with columns: Team, w1%, w2%, w3%... Avrg% (autosorted by
      general high to low but in the trend if a week had a drop then format values red if
      constant black if rising leave black if over target set = green)"

   Three boards, one per metric, off the MONTH REPORT'S OWN ANSWER -- the same call the
   dashboard's dot makes, so opening this a moment later costs nothing (the server holds that
   answer for a minute per team-set) and the two screens cannot print two different figures
   for the same week.

   THE COLOURS ARE THE REPORT. Sorted best-average-first, a director reads down the Avrg
   column for the ranking and ACROSS a row for the direction: a red cell is a week that fell
   below the one before it, green is a week at or over target, black is holding or climbing.
   ===================================================================================== */
/* One cell's colour. The drop is measured against the last week that HAD a figure -- comparing
   against a blank week would paint a team red for a week nobody uploaded. */
function trendCellCls_(weeks, i, target){
  return function(r){
    var v = r[weeks[i].key];
    if (v == null || v === '') return '';
    var tg = targetOf_({ target: target });
    if (tg != null && Number(v) >= tg) return 'good';
    for (var j = i - 1; j >= 0; j--){
      var p = r[weeks[j].key];
      if (p == null || p === '') continue;
      return Number(v) < Number(p) ? 'bad' : '';
    }
    return '';                                   // the first measured week has nothing to fall from
  };
}

/* The last two measured weeks as one mark: which way this team is going, whatever its average.
   A team can average well and still be sliding, and that is the pair of facts the GM asked to
   see side by side. */
function trendDir_(weeks){
  return function(r){
    var got = [];
    for (var i = 0; i < weeks.length; i++){
      var v = r[weeks[i].key];
      if (v != null && v !== '') got.push(Number(v));
    }
    if (got.length < 2) return '';
    var d = got[got.length - 1] - got[got.length - 2];
    return d > 0 ? '▲' : (d < 0 ? '▼' : '▬');
  };
}

function trendCols_(weeks, target){
  var cols = [col('team', 'Timu / Team'), col('branch', 'Branch')];
  weeks.forEach(function(w, i){
    cols.push({ key: w.key, label: w.key + ' %', kind: 'pct', noAuto: true,
      title: w.from + ' → ' + w.to + (w.started ? '' : ' · bado / not yet'),
      cls: trendCellCls_(weeks, i, target) });
  });
  cols.push({ key: 'avg', label: 'Wastani / Avrg %', kind: 'pct', noAuto: true,
    title: 'wastani wa wiki zilizopimwa / the mean of the weeks that were measured',
    cls: function(r){
      var tg = targetOf_({ target: target });
      return (r.avg != null && tg != null && Number(r.avg) >= tg) ? 'good' : '';
    } });
  cols.push({ key: 'dir', label: 'Mwelekeo', title: 'wiki 2 za mwisho zilizopimwa / the last two measured weeks',
    get: trendDir_(weeks),
    cls: function(r){
      var m = trendDir_(weeks)(r);
      return m === '▲' ? 'good' : (m === '▼' ? 'bad' : '');
    } });
  return cols;
}

VIEWS.teamtrend = function(){
  return srv('monthReport', { weekOf: S.args.weekOf || '' }).then(function(d){
    var tt = d.teamTrend || { weeks: [], sales: [], collection: [], recovery: [] };
    var weeks = tt.weeks || [];
    /* WHAT THE GREEN MEANS, SAID OUT LOUD. Sales is measured against the team's own weekly
       target, so 100% IS the target; collection and recovery are measured against the
       percentage targets in Settings, and where one has not been set there is no green on
       that board at all -- better a board with no green than a green nobody can account for. */
    var tgCol = targetOf_({ target: 'col' }), tgRec = targetOf_({ target: 'rec' });
    var legend = function(tg, what){
      return '<div class="note">Kijani / green = ' + (tg == null
          ? '<b>lengo halijawekwa</b> — weka <b>' + esc(what) + '</b> kwenye Settings ili kuona kijani.'
            + ' / no target set yet — set <b>' + esc(what) + '</b> in Settings to get greens on this board.'
          : 'imefika lengo la <b>' + pct(tg) + '</b> / at or over the <b>' + pct(tg) + '</b> target.')
        + ' Nyekundu / red = imeshuka kuliko wiki iliyopita / lower than the week before.'
        + ' Nyeusi / black = imeshikilia au inapanda / holding or climbing.</div>';
    };
    var counted = function(rows, tg){
      if (tg == null) return null;
      return rows.filter(function(r){ return r.avg != null && r.avg >= tg; }).length;
    };
    var sliding = function(rows){
      var f = trendDir_(weeks);
      return rows.filter(function(r){ return f(r) === '▼'; }).length;
    };
    HEAD = weekBar(d, '<button class="pill" data-go="weekly" data-carry="weekOf" style="margin-left:8px">← Weekly Report</button>'
        + '<button class="pill" data-go="monthreport" data-carry="weekOf" style="margin-left:8px">Ripoti ya Mwezi / Month Report</button>')
      + '<div class="kpis">'
      + kpi('Mwezi / Month', esc(d.month), esc(d.monthStart) + ' → ' + esc(d.monthEnd)
            + ' · hadi / so far: ' + esc(d.asOfDate) + ' · ' + money(weeks.filter(function(w){ return w.started; }).length) + ' wiki')
      + kpi('Timu / Teams', money((tt.sales || []).length), 'kila timu unayoiona / every team you hold')
      + kpi('Mauzo ≥ lengo', money(counted(tt.sales || [], 100)),
            'wastani wa mwezi umefika lengo la wiki / month average at or over the weekly target', 'good')
      + kpi('Zinashuka / Sliding', money(sliding(tt.sales || []) + sliding(tt.collection || []) + sliding(tt.recovery || [])),
            'safu zilizoshuka wiki ya mwisho (bodi zote 3) / rows down on the last measured week, all three boards', 'warnc')
      + '</div>'
      + (d.ledgerReady ? '' : '<div class="note">Hesabu za makusanyo na urejeshaji bado zinajazwa — fungua tena baada ya dakika moja.'
          + ' / The collection & recovery ledger is still filling — open this again in a minute; sales are already exact.</div>')
      + (weeks.length
          ? board('ttSales', 'Mauzo / Sales · ' + esc(d.month),
              'kila wiki dhidi ya lengo la timu (TZS ' + money(tt.weeklyTarget) + '/wiki) / each week against the team’s own weekly target',
              tt.sales || [], trendCols_(weeks, 'sales'), false)
            + legend(100, 'SALES_TARGET_WEEKLY')
            + board('ttCol', 'Makusanyo / Collection · ' + esc(d.month),
              'yaliyokusanywa dhidi ya yaliyotarajiwa, wiki kwa wiki / collected over expected, week by week',
              tt.collection || [], trendCols_(weeks, 'col'), false)
            + legend(tgCol, 'TARGET_COL_PCT')
            + board('ttRec', 'Urejeshaji / Recovery · ' + esc(d.month),
              'kilichorejeshwa dhidi ya kisichokusanywa, siku zilizooanishwa tu / recovered over uncollected, paired days only',
              tt.recovery || [], trendCols_(weeks, 'rec'), false)
            + legend(tgRec, 'TARGET_REC_PCT')
          : '<div class="msg">—</div>')
      /* A BLANK IS NOT A ZERO, and on a board people are ranked on that distinction has to be
         written down where they read it. */
      + '<div class="note">Nafasi tupu = haikupimwa wiki hiyo (hakuna karatasi au hakuna kitabu kilichooanishwa) —'
      + ' si sifuri. Wastani hupiga hesabu ya wiki zilizopimwa tu.'
      + ' / An empty cell means that week was not measured (no sheet, or no paired deck) — never a zero.'
      + ' The average covers only the weeks that were measured.</div>';
    S.rows = [];
    S.cols = [];
    ONROW = null;
  });
};

VIEWS.monthreport = function(){
  return srv('monthReport', { weekOf: S.args.weekOf || '', teams: teamPickLoad_() }).then(function(d){
    var t = d.totals || {};
    var rows = d.rows || [];
    /* WASTANI / AVERAGE, over the weeks that have actually happened -- an average that
       divides by weeks still in the future would flatter nobody and mislead everybody. */
    var started = rows.filter(function(r){ return r.started; });
    var nWk = Math.max(started.length, 1);
    var avgOf = function(k){ return Math.round(started.reduce(function(s,r){ return s + (Number(r[k])||0); }, 0) / nWk); };
    // The latest week that has actually happened -- its deltas are the month's direction.
    var last = started.length ? started[started.length - 1] : null;
    /* The movement, drawn small beside the figure it belongs to -- green up, red down, the
       direction a WhatsApp picture is scanned for. */
    var mv = function(v, isPct){
      if (v == null || !v) return '';
      return ' <span class="' + (v>0?'good':'bad') + '" style="font-size:10px;font-weight:700">'
        + (v>0?'▲':'▼') + (isPct ? Math.round(Math.abs(v))+'%' : money(Math.abs(v))) + '</span>';
    };
    var mmdd = function(k){ return k.slice(8) + '/' + k.slice(5,7); };
    var cells = rows.map(function(r){
      var head = 'WIKI ' + r.week + ' · ' + mmdd(r.from) + '–' + mmdd(r.to);
      if (!r.started) return tcell(head, [['—','mutl'],['bado / not yet','mutl']], 'pend');
      var live = r.from <= d.asOfDate && d.asOfDate <= r.to;
      return tcell(head + (live ? ' · SASA' : ''), [
        ['<b>TZS ' + money(r.sales) + '</b>' + mv(r.dSales)],
        [money(r.loans) + ' loans', 'mutl'],
        [r.expected != null
            ? 'Col TZS ' + money(r.collected) + ' · <b>' + pct(r.colPct) + '</b>' + mv(r.dColPct, true)
            : 'Col — bado', r.expected != null ? '' : 'mutl'],
        [r.recovered != null
            ? 'Rec TZS ' + money(r.recovered) + ' · <b>' + pct(r.recPct) + '</b>' + mv(r.dRecPct, true)
            : 'Rec — bado', r.recovered != null ? '' : 'mutl'],
        ['Perf <b>' + pct(r.perf) + '</b>' + mv(r.dPerf, true), 'mutl'],
        ['<span class="mrbar"><i style="width:' + Math.max(0, Math.min(100, r.colPct||0)) + '%"></i></span>'],
      ], live ? 'now' : '');
    });
    var totCell = tcell('JUMLA / TOTAL', [
      ['<b>TZS ' + money(t.sales) + '</b>'],
      [money(t.loans) + ' loans' + (t.monthTarget>0 ? ' · ' + pct(t.salesPct) + ' ya lengo' : ''), 'mutl'],
      [t.collected != null ? 'Col TZS ' + money(t.collected) + ' · <b>' + pct(t.colPct) + '</b>' : 'Col —', 'mutl'],
      [t.recovered != null ? 'Rec TZS ' + money(t.recovered) + ' · <b>' + pct(t.recPct) + '</b>' : 'Rec —', 'mutl'],
      ['Perf <b>' + pct(t.perfPct) + '</b>', 'mutl'],
      ['<span class="mrbar"><i style="width:' + Math.max(0, Math.min(100, t.colPct||0)) + '%"></i></span>'],
    ], 'tot');
    /* The average of a percentage only counts the weeks that HAVE one -- a week whose ledger
       is still empty would drag the average toward zero and read as a collapse. */
    var avgPctOf = function(k){
      var xs = started.map(function(r){ return r[k]; }).filter(function(v){ return v != null; });
      if (!xs.length) return null;
      return Math.round(xs.reduce(function(s, v){ return s + Number(v); }, 0) / xs.length);
    };
    var aSales = avgPctOf('salesPct'), aCol = avgPctOf('colPct'), aRec = avgPctOf('recPct');
    /* "still has no percentages": the SAME card shape as every week's -- amount, then the
       percentage in bold, then the bar -- so the month summary reads exactly like the week
       summaries beside it. */
    var avgCell = tcell('WASTANI / AVERAGE', [
      ['<b>TZS ' + money(avgOf('sales')) + '</b> / wiki' + (aSales != null ? ' · <b>' + pct(aSales) + '</b>' : '')],
      [(Math.round((Number(t.loans)||0) / nWk * 10) / 10) + ' loans / wiki', 'mutl'],
      [d.ledgerReady
          ? 'Col TZS ' + money(avgOf('collected')) + ' / wiki' + (aCol != null ? ' · <b>' + pct(aCol) + '</b>' : '')
          : 'Col —', 'mutl'],
      [d.ledgerReady
          ? 'Rec TZS ' + money(avgOf('recovered')) + ' / wiki' + (aRec != null ? ' · <b>' + pct(aRec) + '</b>' : '')
          : 'Rec —', 'mutl'],
      ['Perf ~<b>' + pct(avgOf('perf')) + '</b> / wiki', 'mutl'],
      ['<span class="mrbar"><i style="width:' + Math.max(0, Math.min(100, aCol||0)) + '%"></i></span>'],
    ], 'tot');
    var c = d.cards || {};
    /* THE MONTHLY CARDS -- "the monthly cards for csagents loan apps, credit analysts, early
       col, col and rec": what the call agents brought in, what the analysts sold, and the
       three collection percentages, month to date. Null carries the same meaning it does on
       the dashboard tiles: the ledger is still filling -- a dash, never a month of zeros. */
    HEAD = weekBar(d, '<button class="pill" data-go="dashboard" data-carry="weekOf,teams" style="margin-left:8px">← Dashibodi / Dashboard</button>' + teamPick_(d))
      + (d.recoveryNote ? '<div class="note">' + esc(d.recoveryNote) + '</div>' : '')
      + '<div class="kpis">'
      + kpi('Mwezi / Month', esc(d.month), esc(d.monthStart)+' → '+esc(d.monthEnd)+' · hadi / so far: '+esc(d.asOfDate))
      + kpi('Maombi ya mikopo / Loan apps', money(c.apps), 'CS agents · yaliyoletwa mwezi huu / brought in this month')
      + kpi('Credit analysts · Sales', money(t.sales),
            (t.monthTarget>0 ? pct(t.salesPct)+' of '+money(t.monthTarget)+' · ' : '') + money(t.loans)
              + ' loans · wastani TZS '+money(avgOf('sales'))+'/wiki', 'good')
      + (c.ecolPct != null
          ? kpi('Early col % · mwezi', pct(c.ecolPct), 'karatasi ya awali / the initial sheets, month to date')
          : kpi('Early col % · mwezi', '—', 'haipatikani bado / not available yet'))
      + (t.expected != null
          ? kpi('Col % · mwezi', pct(t.colPct),
                'TZS '+money(t.collected)+' of '+money(t.expected)+' · wastani TZS '+money(avgOf('collected'))+'/wiki', 'good')
          : kpi('Col % · mwezi', '—', 'haipatikani bado / not available yet'))
      + (t.recovered != null
          ? kpi('Rec % · mwezi', pct(t.recPct),
                'TZS '+money(t.recovered)+' of '+money(t.uncollected)+' uncollected · wastani TZS '+money(avgOf('recovered'))+'/wiki', 'good')
          : kpi('Rec % · mwezi', '—', 'haipatikani bado / not available yet'))
      + '</div>'
      /* The month's own performance strip: the same three percentages and their average,
         with the arrows reading the LATEST week against the one before it -- the direction
         the month is moving right now. */
      + '<div class="kpis sm" style="margin-top:8px">'
      + kpi('Sales %', pct(t.salesPct) + trendArrow(last && last.dSalesPct), trendSub(last && last.dSalesPct, 'wiki 2 za mwisho / last two weeks'))
      + kpi('Collection %', pct(t.colPct) + trendArrow(last && last.dColPct), trendSub(last && last.dColPct, 'wiki 2 za mwisho / last two weeks'))
      + kpi('Recovery %', pct(t.recPct) + trendArrow(last && last.dRecPct), trendSub(last && last.dRecPct, 'wiki 2 za mwisho / last two weeks'))
      + kpi('Performance · wastani', pct(t.perfPct) + trendArrow(last && last.dPerf), avgSub(last && last.dPerf, t.perfOn, 'wiki 2 za mwisho / last two weeks'))
      + '</div>'
      + (d.ledgerReady ? '' : '<div class="note">Hesabu za makusanyo na urejeshaji bado zinajazwa'
          + ' — fungua tena baada ya dakika moja. / The collection & recovery ledger is still'
          + ' filling — open this again in a minute; sales are already exact.</div>')
      /* THE PICTURE FOR THE GROUPS: week 1 to the last as tiles, the live week ringed, the
         month's TOTAL and the per-week AVERAGE closing the grid -- with trendGrid's own JPG
         button on the card, so this one card is the download. The full sortable table stays
         below for search, Excel and the row-by-row detail. */
      + trendGrid('Wiki kwa wiki / Week by week · ' + d.month,
          'sales · collection · recovery kwa kila wiki · ▲▼ dhidi ya wiki iliyopita / vs the week before',
          'gMonth', cells, totCell + avgCell);
    /* The movement column: this week against the LAST week that had figures. Green up, red
       down -- the direction somebody scans a WhatsApp picture for. */
    var dcol = function(key, label, fmt){ return { key:key, label:label, kind:'text',
      get: function(r){ var v = r[key]; if (v==null) return '';
        return v ? (v>0 ? '▲ +' : '▼ −') + fmt(Math.abs(v)) : '0'; },
      cls: function(r){ var v = r[key]; return v>0 ? 'good' : (v<0 ? 'bad' : ''); } }; };
    /* The week-by-week table is a board of its own now (with its Excel and JPG), because the
       main list below became the leaders. */
    var weekCols = [
      col('week','Wiki','num'),
      col('from','Kuanzia / From','date'),
      col('to','Hadi / To','date'),
      col('sales','Sales','money'),
      col('loans','Loans','num'),
      col('salesPct','Sales %','pct'),
      dcol('dSales','± Sales', function(v){ return money(v); }),
      col('expected','Expected','money'),
      col('collected','Collected','money'),
      col('colPct','Col %','pct'),
      dcol('dColPct','± Col %', function(v){ return Math.round(v)+'%'; }),
      col('uncollected','Uncollected','money'),
      {key:'recovered', label:'Recovered', kind:'money', cls:function(r){ return r.recovered>0?'good':''; }},
      col('recPct','Rec %','pct'),
      dcol('dRecPct','± Rec %', function(v){ return Math.round(v)+'%'; }),
      col('perf','Perf %','pct'),
      dcol('dPerf','± Perf', function(v){ return Math.round(v)+'%'; }),
    ];
    /* "2026-08 has no grand totals" -- the week table's JUMLA row is the MONTH's own figures,
       the exact ones the cards carry, not a sum of week rows (a percentage cannot be summed and
       a month's target is not four quarters added back up). */
    var weekTot = { week: null, sales: t.sales, loans: t.loans, salesPct: t.salesPct,
      expected: t.expected, collected: t.collected, colPct: t.colPct,
      uncollected: t.uncollected, recovered: t.recovered, recPct: t.recPct, perf: t.perfPct };
    /* "monthly loan application report before the all leaders chip" -- what the call agents
       brought in this month, by the day the admin chose for each report, whatever stage each
       application has reached since. */
    var ag = d.agents || {};
    HEAD += board('mrWeeks', 'Wiki kwa wiki / Week by week — jedwali / table', d.month, rows, weekCols, weekTot)
      + board('mrAgents', 'Maombi ya mikopo / Loan applications — mwezi huu / this month',
          'CS agents · TRACK# reads 1 · roster agents only · kwa siku ya ripoti / by the report\'s day · ' + money(ag.total || 0) + ' apps',
          ag.rows || [],
          [{key:'id', label:'Agent'},
           {key:'names', label:'Who', cls:function(r){ return r.names?'':'bad'; },
            get:function(r){ return r.names || 'not named — add in Teams & Staff'; }},
           col('total','Apps','num'), col('unassigned','Unassigned','num'), col('assigned','Assigned','num'),
           col('advanced','Approved+','num'), col('amount','Requested','money')],
          ag.totals ? Object.assign({ id:'', names:'' }, ag.totals) : undefined)
      + csExcludedNote(ag.excluded)
      /* The role filter narrows the leaders list below, the same way a team filter narrows
         any other list. */
      + bar('<select data-filter="role"><option value="">Nafasi zote / All roles</option>'
          + (d.leaderRoles||[]).map(function(x){
              return '<option'+(S.filters.role===x?' selected':'')+'>'+esc(x)+'</option>'; }).join('') + '</select>'
          + '<span class="chip">'+money((d.leaders||[]).length)+' viongozi / leaders</span>');
    /* THE LEADERS, CHIPPED. "then list of leaders and columns of sales, early col, col, rec and
       avrg performance where average performance gives the best one by auto sort largest to
       smallest averg % ... role column, name ... This is a chipped list of all leaders in the
       system". Best first from the server; the headers still sort; the colour rule paints a
       name red when its average is under the line. */
    S.rows = d.leaders || [];
    S.cols = [
      col('role','Nafasi / Role'),
      col('name','Jina / Name'),
      col('teams','Timu / Teams','num'),
      {key:'salesPct', label:'Sales %', kind:'pct', title:'Mauzo ya mwezi ÷ lengo (wiki × 4 kwa kila timu) / month sales ÷ weekly target × 4 per team'},
      {key:'ecolPct', label:'Early col %', kind:'pct', title:'Karatasi ya awali, mwezi huu / initial sheets, month to date'},
      {key:'colPct', label:'Col %', kind:'pct', title:'Makusanyo ya siku, mwezi huu / day collection, month to date'},
      {key:'recPct', label:'Rec %', kind:'pct', title:'Kilichorejeshwa ÷ kisichokusanywa, mwezi huu / recovered ÷ uncollected, month to date'},
      {key:'avgPct', label:'Wastani / Avg %', kind:'pct', title:'Wastani wa asilimia zilizopimwa / average of the percentages measured'},
    ];
    S.foldMain = 'mrleaders';
    S.foldLabel = 'Viongozi wote / All leaders — mwezi huu / this month, best first';
    ONROW = null;
    S.foot = 'JUMLA / TOTAL · Sales TZS '+money(t.sales)+' ('+money(t.loans)+' loans)'
      + (t.collected!=null ? ' · Collected TZS '+money(t.collected)+' of '+money(t.expected)
          +(t.colPct!=null?' ('+pct(t.colPct)+')':'') : '')
      + (t.recovered!=null ? ' · Recovered TZS '+money(t.recovered)
          +(t.recPct!=null?' ('+pct(t.recPct)+')':'') : '')
      + ' — WASTANI/wiki: Sales TZS '+money(avgOf('sales'))+(aSales!=null?' ('+pct(aSales)+')':'')
      + (d.ledgerReady
          ? ', Col TZS '+money(avgOf('collected'))+(aCol!=null?' ('+pct(aCol)+')':'')
            +', Rec TZS '+money(avgOf('recovered'))+(aRec!=null?' ('+pct(aRec)+')':'')
          : ' · M. bado zinajaza / month columns still filling');
  });
};

/* PAR reads two ways and the meeting uses both: how OLD the arrears are, and how BIG the
   loans behind them are. The second is what gets acted on -- it says where the overdue money
   is concentrated -- so it leads. */
/* AND THE ALL-TIME PAR: today's deck is every defaulter there is, so its arrears over the TOTAL
   LOAN (P+I) of everything the team was ever lent, from the loans table, is the team's all-time
   PAR; the grand total is the company's. The total loan column, never the principal. */
VIEWS.par = function(){
  return srv('par').then(function(d){
    var t = d.totals, at = d.allTime || {};
    HEAD = '<div class="kpis">'
      + kpi('At-risk arrears', money(t.arrears), 'overdue across defaulters', 'bad')
      + kpi('Outstanding balance', money(t.balance), 'remaining portfolio in default')
      + kpi('Portfolio at risk', pct(t.par), 'arrears ÷ outstanding balance',
            (t.par>=50?'bad':(t.par>=25?'warnc':'')))
      + kpi('PAR all-time', t.parAll == null ? '—' : pct1(t.parAll),
            'arrears ÷ total loan (P+I) ever lent: TZS ' + money(at.totalLoan) + ' on ' + money(at.loans) + ' loans' + (at.since ? ' since ' + at.since : ''),
            (t.parAll>=10?'bad':(t.parAll>=5?'warnc':'')))
      + kpi('Defaulters', money(t.customers), d.weekday+' · '+(d.date||''))
      + kpi('Average principal', money(t.avgLoan), 'mean principal in default (interest stripped)')
      + '</div>'
      + (at.note ? '<div class="note">' + esc(at.note) + '</div>' : '')
      + board('pBand','Kwa ukubwa wa mkopo / By principal band','where the overdue money sits by loan size', d.byBand,
          [col('band','Band (principal)'), col('customers','Defaulters','num'), col('avgLoan','Avg principal','money'),
           {key:'arrears', label:'Arrears', kind:'money', cls:function(){ return 'bad'; }},
           col('balance','Balance','money'), {key:'par', label:'PAR %', kind:'pct', lowGood:true}, {key:'share', label:'Share of arrears', kind:'pct', lowGood:true}],
          {customers:t.customers, arrears:t.arrears, balance:t.balance, avgLoan:t.avgLoan, par:t.par, share:100})
      + board('pAge','Kwa muda / By days in arrears','how long each customer has been overdue', d.bands,
          [col('band','Days'), col('customers','Customers','num'), col('arrears','Arrears','money')],
          sumRow(d.bands, ['customers','arrears']))
      + board('pStat','Kwa hali / By status', null, d.byStatus,
          [col('status','Status'), col('customers','Customers','num'), col('arrears','Arrears','money')],
          sumRow(d.byStatus, ['customers','arrears']));
    S.rows = d.byTeam;
    // "In orodha/list at par, drop branch column replace with opm name": the team's OPM, from Teams & Staff.
    S.cols = [col('opm','OPM'), col('team','Team'), col('customers','Defaulters','num'), col('avgLoan','Avg principal','money'),
      {key:'arrears', label:'Arrears', kind:'money', cls:function(){ return 'bad'; }},
      col('balance','Balance','money'), {key:'par', label:'PAR %', kind:'pct', lowGood:true},
      col('loans','Loans all-time','num'), col('totalLoan','Total loan all-time (P+I)','money'),
      {key:'parAll', label:'PAR all-time %', kind:'pct', dec:1, lowGood:true, title:'Arrears ya leo ÷ jumla ya mikopo (P+I) iliyowahi kutolewa kwa timu / today\'s arrears over everything ever lent to the team'}];
    ONROW = null;
    S.foot = 'Defaulters: '+money(t.customers)+' · Arrears: TZS '+money(t.arrears)+' · PAR: '+pct(t.par)
      + ' · Total loan all-time: TZS '+money(t.totalLoan)+' ('+money(t.loans)+' loans) · PAR all-time: '+(t.parAll == null ? '—' : pct1(t.parAll));
  });
};

/* THE AUDIT REPORT PANEL. One month, the questionnaire's sections in its order, every figure
   from the server's auditReport (see its note in portal-core.js). The customer list behind the
   month's own cohort is the tab's Orodha, so Excel/CSV export it as any other list. */
VIEWS.auditrep = function(){
  var m = S.args.month || todayKeyClient().slice(0, 7);
  return srv('auditReport', { month: m }).then(function(d){
    var thisM = todayKeyClient().slice(0, 7);
    var c0 = d.cohorts[0] || {}, c1 = d.cohorts[1] || {};
    var pc = function(v){ return v == null ? '—' : pct(v); };
    var mo = function(v){ return v == null ? '—' : money(v); };
    var sales = d.sales || {}, colx = d.collection || {}, rec = d.recovery || {};
    HEAD = bar('<label style="font-size:12px;color:var(--mut)">Mwezi wa ukaguzi / Audit month</label>'
        + '<button class="btn sm ghost" data-arg="month" data-val="' + esc(addMonths(m, -1)) + '">&#9664;</button>'
        + '<input type="month" data-arg="month" value="' + esc(m) + '">'
        + '<button class="btn sm ghost" data-arg="month" data-val="' + esc(addMonths(m, 1)) + '">&#9654;</button>'
        + '<span class="chip ' + (d.live ? 'warn' : 'mut') + '">' + (d.live ? 'Mwezi unaendelea / live month' : 'Mwezi umeisha / finished month')
          + ' &middot; as at ' + esc(d.asAt) + ' &middot; deck ' + esc(d.deckDate || '—') + '</span>'
        + (m === thisM ? '' : ' <button class="btn sm ghost" data-arg="month" data-val="' + esc(thisM) + '">Rudi mwezi huu / Back to this month</button>'))
      + (d.monthReady ? '' : '<div class="note bad">Ripoti ya mwezi haikupatikana; mauzo, collection, recovery na bonasi hazipo. / The month report could not be read; sales, collection, recovery and bonus sections are missing. Jaribu tena.</div>')
      + (d.monthReady && !d.ledgerReady ? '<div class="note">Leja ya mwezi bado inajengwa; collection na recovery zinaweza kukosekana kwa wiki za mwanzo. / The month ledger is still being built; collection and recovery may be missing for early weeks.</div>' : '')
      // 1. SALES
      + '<div class="kpis">'
      + kpi('1. Mauzo / Sales target', mo(sales.target), 'principal, weekly x 4 x teams')
      + kpi('Mauzo halisi / Actual disbursed', mo(sales.actual), (sales.loans != null ? money(sales.loans) + ' loans' : ''), (sales.pct != null && sales.pct >= 80) ? 'good' : 'bad')
      + kpi('Tofauti / Variance', mo(sales.variance), 'target − actual')
      + kpi('% Achieved', pc(sales.pct), '', (sales.pct != null && sales.pct >= 80) ? 'good' : 'bad')
      + '</div>'
      // 2. COLLECTION EFFICIENCY and RECOVERY
      + '<div class="kpis">'
      + kpi('2. Jumla ya kudaiwa / Total due', mo(colx.due), 'expected, the month’s days')
      + kpi('Kilichokusanywa / Collected', mo(colx.collected))
      + kpi('Collection efficiency', pc(colx.pct), 'collected over due', (colx.pct != null && colx.pct >= 92) ? 'good' : 'bad')
      + kpi('3. Recovery: uncollected', mo(rec.uncollected), 'arrears at the start')
      + kpi('Recovered', mo(rec.recovered), rec.target ? 'target ' + money(rec.target) + ' · variance ' + money(rec.variance) : 'no RECOVERY_TARGET_MONTHLY set', (rec.pct != null && rec.pct >= 120) ? 'good' : '')
      + kpi('Recovery %', pc(rec.pct), '', (rec.pct != null && rec.pct >= 120) ? 'good' : 'bad')
      + '</div>'
      // 4. COHORTS
      + '<div class="kpis">'
      + kpi('4. Defaulters disbursed in ' + esc(m), money(c0.customers || 0), 'customers in arrears as at ' + esc(d.asAt), 'warnc')
      + kpi('Their arrears', mo(c0.arrears))
      + kpi('Their balance', mo(c0.balance))
      + kpi('PAR (arrears / balance)', pc(c0.par), 'the PAR tab’s definition')
      + kpi('PAR > 30 days', pc(c0.par30), c0.disbursedTotal != null ? '> 30 days: ' + money(c0.over30Balance) + ' over ' + money(c0.disbursedTotal) + ' disbursed (' + money(c0.disbursedLoans) + ' loans)' : 'no disbursements of ' + esc(m) + ' in the loans table', c0.par30 == null ? '' : (c0.par30 > 5 ? 'bad' : 'good'))
      + '</div>';
    var cohortRows = d.cohorts.map(function(c){ return { month: c.month, customers: c.customers, arrears: c.arrears, balance: c.balance,
      over30Customers: c.over30Customers, over30Balance: c.over30Balance, par: c.par, disbursedLoans: c.disbursedLoans, disbursedTotal: c.disbursedTotal, par30: c.par30 }; });
    HEAD += board('auCohort', 'PAR kwa mwezi wa mkopo / PAR by disbursement month', esc(m) + ' na mwezi uliopita · as at ' + esc(d.asAt), cohortRows,
      [col('month','Disbursed in'), col('customers','Defaulters','num'), col('arrears','Arrears','money'), col('balance','Balance','money'),
       col('over30Customers','> 30 days','num'), col('over30Balance','> 30 days balance','money'), {key:'par', label:'PAR', kind:'pct', from:['arrears','balance']},
       col('disbursedLoans','Loans disbursed','num'), col('disbursedTotal','Disbursed (P+I)','money'), {key:'par30', label:'PAR > 30', kind:'pct', from:['over30Balance','disbursedTotal']}], false);
    HEAD += board('auCohortTeam', 'Timu: waliokopa ' + esc(m) + ' walio na madeni / ' + esc(m) + ' cohort by team', 'balance kubwa kwanza', c0.byTeam || [],
      [col('team','Team'), col('customers','Defaulters','num'), col('arrears','Arrears','money'), col('balance','Balance','money'), col('over30','> 30 days balance','money'), {key:'par', label:'PAR', kind:'pct', from:['arrears','balance']}]);
    HEAD += board('auCohortStatus', 'Hali ya waliokopa ' + esc(m) + ' / ' + esc(m) + ' cohort by status', '', c0.byStatus || [],
      [col('status','Status'), col('customers','Customers','num'), col('arrears','Arrears','money'), col('balance','Balance','money')]);
    // 5. AGING
    HEAD += '<div class="kpis">'
      + kpi('5. Kitabu chote / Whole book as at ' + esc(d.asAt), money(d.book.customers), 'customers in arrears')
      + kpi('Arrears', mo(d.book.arrears)) + kpi('Balance', mo(d.book.balance))
      + kpi('PAR > 30 days, whole book', pc(d.book.par30), '> 30 days balance ' + money(d.book.over30Balance) + ' over the book’s balance')
      + kpi('Chronic (> 90 days)', money(d.book.chronic), 'balance ' + money(d.book.chronicBalance), 'warnc')
      + '</div>';
    HEAD += board('auAging', 'Aging ya madeni / Aging of overdue loans', 'as at ' + esc(d.asAt) + ' · the auditor’s buckets', d.aging,
      [col('bucket','Days overdue'), col('customers','# Clients','num'), col('arrears','Arrears','money'), col('balance','Outstanding balance','money')]);
    HEAD += board('auParTeam', 'PAR kwa timu / PAR per team', 'kitabu chote as at ' + esc(d.asAt) + ' · arrears kubwa kwanza', d.bookByTeam || [],
      [col('team','Team'), col('branch','Branch'), col('customers','Customers','num'), col('arrears','Arrears','money'), col('balance','Balance','money'),
       {key:'par', label:'PAR', kind:'pct', from:['arrears','balance']}, col('over30','> 30 days balance','money'), {key:'par30', label:'PAR > 30', kind:'pct', from:['over30','balance']},
       col('chronic','Chronic','num'), {key:'share', label:'% of arrears', kind:'pct', from:['arrears','arrears']}]);
    // 6. TOP / BOTTOM
    var tb = function(id, title, r, key, label){
      var rows = (r.top || []).map(function(x){ return { ...x, end: 'Top' }; }).concat((r.bottom || []).map(function(x){ return { ...x, end: 'Bottom' }; }));
      return board(id, title, (r.teams || 0) + ' teams measured · monthly average of the weeks', rows,
        [{key:'end', label:'', kind:'chip', chip:function(x){ return x.end === 'Top' ? 'ok' : 'bad'; }}, col('team','Team'), col('branch','Branch'), {key:'avg', label: label, kind:'pct'}, col('on','Weeks','num')], false);
    };
    HEAD += tb('auTopSales', '6. Timu bora na dhaifu: Mauzo / Sales', d.ranking.sales, 'avg', 'Sales %')
      + tb('auTopCol', 'Timu bora na dhaifu: Collection', d.ranking.collection, 'avg', 'Collection %')
      + tb('auTopRec', 'Timu bora na dhaifu: Recovery', d.ranking.recovery, 'avg', 'Recovery %');
    // 7. BONUS
    var bw = [];
    (d.bonusWeeks || []).forEach(function(w){ (w.teams || []).forEach(function(t){ bw.push({ week: w.week + ' (' + w.from + ' → ' + w.to + ')', team: t.team, sales: t.sales, collection: t.collection, recovery: t.recovery }); });
      if (!(w.teams || []).length) bw.push({ week: w.week + ' (' + w.from + ' → ' + w.to + ')', team: '— hakuna / none', sales: null, collection: null, recovery: null }); });
    HEAD += board('auBonusW', '7. Bonasi ya wiki / Weekly bonus: teams that cleared all three', 'sales ≥ ' + d.thresholds.sales + '% · collection ≥ ' + d.thresholds.col + '% · recovery ≥ ' + d.thresholds.rec + '%', bw,
      [col('week','Week'), col('team','Team'), col('sales','Sales %','pct'), col('collection','Collection %','pct'), col('recovery','Recovery %','pct')], false);
    HEAD += board('auBonusM', 'Bonasi ya mwezi / Monthly bonus: teams that cleared all three on the month', 'monthly averages', d.bonusMonth || [],
      [col('team','Team'), col('sales','Sales %','pct'), col('collection','Collection %','pct'), col('recovery','Recovery %','pct')], false);
    HEAD += board('auWeeks', 'Wiki za mwezi / The month’s weeks', 'company figures, the month report’s own', d.weeksRows || [],
      [col('week','W','num'), col('from','From','date'), col('to','To','date'), col('sales','Sales','money'), col('salesPct','Sales %','pct'), col('expected','Due','money'), col('collected','Collected','money'), col('colPct','Col %','pct'), col('uncollected','Uncollected','money'), col('recovered','Recovered','money'), col('recPct','Rec %','pct')], false);
    HEAD += '<div class="note" style="display:block">' + (d.notes || []).map(esc).join('<br>') + '</div>';
    S.rows = d.list || [];
    S.cols = [col('ref','REF#'), col('full_name','Fullname'), {key:'contact', label:'Contact#', kind:'tel'}, col('team','Team'), col('branch','Branch'), col('status','Status'),
      col('disb_date','Disb date','date'), col('days','Days','num'), col('ds','D.S'), col('arrears','Arrears','money'), col('balance','Balance','money'), col('principal','Principal','money')];
    S.foldMain = 'aulist'; S.foldLabel = 'Orodha / Defaulters disbursed in ' + m;
    ONROW = openFollowup;
    S.foot = 'Waliokopa ' + m + ' na wana madeni as at ' + d.asAt;
  });
};

/* ======================================================================================
   THE LEADER REPORTS' ORODHA -- nine tables, and the chip that picks which.

     "I need chipped table segments of 9 ... so one leader goes his teams, grand
      totals/averages row then start the other leader in the same table"
     "Opening orodha chip should list the roles so that I tick the role(s) and get reports
      (sales, col or recovery) that I need to spill. [TWO CHOICES - Roles and Report types]"

   Two tick lists, and a table for every ticked pair the server emits. The nine open ticked;
   sales and the credit analyst are one tick away. What is ticked is remembered on the device,
   because whoever opens this screen opens it for the same reason every week.

   J3..IJ are a LOOKUP of the latest occurrence of that weekday, not this week's -- see
   leaderSegments_ in portal-core.js. The date each column actually read is on its tooltip. */
function lrDayCol_(sec, k, subCls){
  var when = (sec.dayDates && sec.dayDates[k]) || '';
  if (sec.metric === 'sales'){
    /* "for sales in the 6 days use format of 10c-10% to refer last achievied no of customers
       and sales%" -- two facts in one column, because a count without its percentage does not
       say whether the day was good. */
    return { key:'d_'+k, label:k, kind:'text', title:'Wateja na % / customers and % · '+when,
      get:function(r){ var c = r.d ? r.d[k] : null;
        return c ? (money(c.n)+'c-'+(c.pct==null?'—':Math.round(c.pct)+'%')) : ''; }, cls:subCls };
  }
  return { key:'d_'+k, label:k, kind:'pct', title:when,
    get:function(r){ return r.d ? r.d[k] : null; }, cls:subCls };
}
function lrCols_(sec){
  var subCls = function(r){ return r.sub ? 'subrow' : ''; };
  var cols = [ {key:'leader', label:'Kiongozi / Leader', kind:'text', cls:subCls},
               {key:'team', label:'Timu / Team', kind:'text', cls:subCls} ];
  if (sec.metric === 'rec'){
    var bl = sec.basis === 'week' ? 'wiki / week' : sec.basis === 'mon' ? 'Jumatatu / Mon' : 'jana / yest';
    cols.push({key:'uncol', label:'Uncol '+bl, kind:'money', cls:subCls});
    cols.push({key:'recovered', label:'Recovered', kind:'money', cls:subCls});
    cols.push({key:'pct', label:'Rec %', kind:'pct', target:'rec', cls:subCls});
  } else if (sec.metric === 'sales'){
    cols.push({key:'count', label:'Count', kind:'num', title:'Idadi ya wateja / number of customers', cls:subCls});
    cols.push({key:'pct', label:'Sales %', kind:'pct', target:'sales', cls:subCls});
  } else {
    cols.push({key:'uncol', label:'Uncollected', kind:'money', cls:subCls});
    cols.push({key:'pct', label:(sec.metric==='ecol'?'E.Col %':'Col %'), kind:'pct',
      target:(sec.metric==='ecol'?'ecol':'col'), cls:subCls});
  }
  // The wall between today's figures and the same-day lookups beside them.
  cols.push({key:'_gap', label:'', kind:'text', get:function(){ return ''; }, cls:function(){ return 'gapcol'; }});
  (sec.dayKeys||[]).forEach(function(k){ cols.push(lrDayCol_(sec, k, subCls)); });
  (sec.amtKeys||[]).forEach(function(k){
    cols.push({key:'a_'+k, label:k, kind:'text',
      title:'Kilichorejeshwa / recovered · '+((sec.dayDates&&sec.dayDates[k])||''),
      get:function(r){ return m1_(r.a ? r.a[k] : null); }, cls:subCls});
  });
  return cols;
}
function lrSegHtml_(sec){
  var rows = [];
  (sec.groups||[]).forEach(function(g){
    (g.rows||[]).forEach(function(r){ rows.push(Object.assign({}, r, {leader:g.leader})); });
    rows.push(Object.assign({}, g.total, {leader:'JUMLA — '+g.leader, team:'', sub:true}));
  });
  var days = (sec.dayKeys||[]).concat(sec.amtKeys||[])
    .map(function(k){ return k+' = '+((sec.dayDates&&sec.dayDates[k])||'—'); }).join(' · ');
  return board('lrseg_'+sec.id, sec.label,
    money((sec.groups||[]).length)+' viongozi / leaders · '+money(sec.teams||0)+' timu / teams'
      + (sec.unstaffed ? ' · '+money(sec.unstaffed)+' bila jina / with nobody named' : '')
      + (days ? ' · ' + days : ''),
    rows, lrCols_(sec),
    Object.assign({}, sec.totals, {leader:'JUMLA / TOTAL', team:'', sub:true}));
}
function lrSegsHtml_(d){
  if (!d || !d.segments) return '<div class="msg">—</div>';
  var segs = d.segments.filter(function(s){
    return S.lrM.indexOf(s.metric) >= 0 && S.lrR.indexOf(s.role) >= 0; });
  if (!segs.length) return '<div class="msg">Chagua angalau ripoti moja na nafasi moja hapo juu.'
    + ' / Tick at least one report type and one role above.</div>';
  return segs.map(lrSegHtml_).join('');
}
function lrPicksHtml_(d){
  var box = function(cls, items, keyOf, labOf, have){
    return items.map(function(x){
      return '<label><input type="checkbox" class="'+cls+'" value="'+esc(keyOf(x))+'"'
        + (have.indexOf(keyOf(x))>=0 ? ' checked' : '') + ' onchange="lrPick_()"> '+esc(labOf(x))+'</label>';
    }).join('');
  };
  return '<div class="cleanbox">'
    + '<div class="fld"><label>Ripoti / Report types</label><div class="checks">'
    + box('lrM', d.segMetrics||[], function(x){ return x.metric; }, function(x){ return x.label; }, S.lrM)
    + '</div></div>'
    + '<div class="fld"><label>Nafasi / Roles</label><div class="checks">'
    + box('lrR', d.segRoles||[], function(x){ return x.role; }, function(x){ return x.label; }, S.lrR)
    + '</div></div></div>';
}
function lrPick_(){
  var pick = function(cls){ return Array.prototype.filter.call(document.querySelectorAll('.'+cls),
    function(c){ return c.checked; }).map(function(c){ return c.value; }); };
  S.lrM = pick('lrM'); S.lrR = pick('lrR');
  try { localStorage.setItem('hopeLrM', S.lrM.join(',')); localStorage.setItem('hopeLrR', S.lrR.join(',')); } catch(e){}
  var host = document.getElementById('lrSegs');
  if (host){ host.innerHTML = lrSegsHtml_(S.lrData); wireBar(); }
}
/** What was ticked last time, or the nine the report opened with. */
function lrPicksInit_(d){
  var read = function(key, dflt){
    var v = null; try { v = localStorage.getItem(key); } catch(e){}
    if (v == null) return dflt;
    return String(v).split(',').filter(Boolean);
  };
  S.lrM = read('hopeLrM', (d.segMetrics||[]).filter(function(x){ return x.dflt; }).map(function(x){ return x.metric; }));
  /* Every role opens ticked, including the credit analyst -- who has no early-col, col or rec
     table of their own, so the default view is still exactly the nine, and ticking Sales shows
     all three of its tables at once instead of one blank screen. */
  S.lrR = read('hopeLrR', (d.segRoles || []).map(function(x){ return x.role; }));
}

/* Per-team numbers answer "how is this team doing". A leader report answers "how is this
   PERSON doing" — and most supervisors carry several teams, so their real performance is the
   roll-up across all of them. The same teams appear under a different name in each section.

   FOLDED INTO WEEKLY REPORT (handbook Part 231): no nav tile of its own any more — reached by
   the "Leo / Today's performance" button on the Weekly Report tab, which carries weekOf across;
   this screen is TODAY'S half of the two content types the owner named ("Today's performance
   and weekly"), the Orodha below it being the week's half. Nothing here changed. */
VIEWS.reports = function(){
  return srv('leaderReports', { weekOf: S.args.weekOf || '' }).then(function(d){
    S.lrData = d; lrPicksInit_(d);
    var t = d.totals;
    HEAD = weekBar(d, '<button class="btn sm ghost" data-go="weekly" data-carry="weekOf" style="margin-left:8px">&#9666; Wiki / Weekly</button>')
      + (d.note ? '<div class="note">'+esc(d.note)+'</div>' : '')
      + (d.recoveryNote ? '<div class="note">' + esc(d.recoveryNote) + '</div>' : '')
      + '<div class="kpis">'
      + kpi('Teams', money(t.teams), d.weekday+' · '+(d.date||''))
      + kpi('Initial arrears', money(t.initArrears))
      + kpi('Current arrears', money(t.curArrears), (woLeftNote_({ writtenOff: { arrears: t.writtenOff, customers: t.writtenOffN } }) || '').replace(/^ · /, '') || null, 'bad')
      + kpi('Recovered', money(t.recovered), null, 'good')
      + '</div>'
      + (d.sections||[]).map(function(sec){
          return board('lr_'+sec.role, 'Kwa ' + sec.label + ' / By ' + sec.label,
            money(sec.rows.length) + ' named · ' + money(sec.totals.teams) + ' teams'
              + (sec.unstaffed ? ' · ' + money(sec.unstaffed) + ' with nobody named' : ''),
            sec.rows,
            [{key:'leader', label:sec.label, cls:function(r){ return r.leader==='(unassigned)'?'bad':''; }},
             col('teams','Teams','num'),
             col('initArrears','Initial','money'), col('curArrears','Current','money'),
             {key:'recovered', label:'Recovered', kind:'money', cls:function(r){ return r.recovered>0?'good':''; }},
             col('progress','Progress %','pct'), col('cleared','Cleared','num'),
             col('teamList','Which teams')],          // WHICH teams stands last (handbook Part 326, the owner's order of 26 Dec 2026)
            {leader:'', teams:sec.totals.teams, teamList:'',
             initArrears:sec.totals.initArrears, curArrears:sec.totals.curArrears,
             recovered:sec.totals.recovered, progress:sec.totals.progress, cleared:sec.totals.cleared});
        }).join('')
      /* THE ORODHA, behind its chip: the pickers, then a table per ticked pair. The team
         distributions above are untouched -- "leave the team distributions, just ammend
         orodha". */
      + fold_('lrsegs', 'Orodha / List — ripoti kwa kiongozi / by leader',
          money((d.segments||[]).length) + ' zinapatikana / available',
          lrPicksHtml_(d) + '<div id="lrSegs">' + lrSegsHtml_(d) + '</div>')
      /* THE THIRD CONTENT TYPE (handbook Part 236): "it should be today, week and monthly"
         (the owner, 15 Dec 2026), settled as the SAME comparison as the boards above --
         the calendar month's own 1st deck against the latest current one within it, by role.
         Behind its own chip, closed by default like the Orodha, so a page that already stacks
         today's boards and the week's Orodha does not open three dense sections at once. */
      + fold_('lrmonth', 'Mwezi / Monthly — ripoti kwa kiongozi / by leader',
          (d.month ? d.month + ' · ' : '') + (d.monthIniDate||'?') + ' \u2192 ' + (d.monthCurDate||'?'),
          (d.monthNote ? '<div class="note">'+esc(d.monthNote)+'</div>' : '')
          + '<div class="kpis">'
          + kpi('Teams', money((d.monthTotals||{}).teams))
          + kpi('Initial arrears', money((d.monthTotals||{}).initArrears))
          + kpi('Current arrears', money((d.monthTotals||{}).curArrears),
              (woLeftNote_({ writtenOff: { arrears: (d.monthTotals||{}).writtenOff, customers: (d.monthTotals||{}).writtenOffN } }) || '').replace(/^ · /, '') || null, 'bad')
          + kpi('Recovered', money((d.monthTotals||{}).recovered), null, 'good')
          + '</div>'
          + (d.monthSections||[]).map(function(sec){
              return board('lrm_'+sec.role, 'Kwa ' + sec.label + ' / By ' + sec.label,
                money(sec.rows.length) + ' named · ' + money(sec.totals.teams) + ' teams'
                  + (sec.unstaffed ? ' · ' + money(sec.unstaffed) + ' with nobody named' : ''),
                sec.rows,
                [{key:'leader', label:sec.label, cls:function(r){ return r.leader==='(unassigned)'?'bad':''; }},
                 col('teams','Teams','num'),
                 col('initArrears','Initial','money'), col('curArrears','Current','money'),
                 {key:'recovered', label:'Recovered', kind:'money', cls:function(r){ return r.recovered>0?'good':''; }},
                 col('progress','Progress %','pct'), col('cleared','Cleared','num'),
                 col('teamList','Which teams')],      // last, as on today's boards
                {leader:'', teams:sec.totals.teams, teamList:'',
                 initArrears:sec.totals.initArrears, curArrears:sec.totals.curArrears,
                 recovered:sec.totals.recovered, progress:sec.totals.progress, cleared:sec.totals.cleared});
            }).join(''));
    S.rows = d.rows;
    S.cols = [col('branch','Branch'), col('team','Team'), col('recovery','Recovery officer'), col('gmo','GMO'), col('manager','Manager'),
      col('initArrears','Initial','money'), col('curArrears','Current','money'), col('recovered','Recovered','money'),
      col('progress','Progress %','pct'), col('initCust','Init cust','num'), col('curCust','Cur cust','num'), col('cleared','Cleared','num')];
    // The per-team list keeps its place, behind a chip of its own, so the Orodha above is the
    // leader reports and this stays available without crowding them.
    S.foldMain = 'lrteams';
    S.foldLabel = 'Timu moja moja / team by team';
    ONROW = null;
  });
};

/* Commission is earned by PEOPLE and from two different jobs: the recovery officer earns a
   PERCENTAGE of what a customer's arrears fell by, the early-collection officer earns a FLAT
   amount per client who came in PAID or OVERPAID. Both are summed day by day. Officers see
   only their own row; admins see the company. */
var CMS_COLS = [col('officer','Officer'), col('recovered','Recovered','money'),
  col('recComm','Recovery comm.','money'), col('paid','Paid','num'), col('over','Overpaid','num'),
  col('colComm','Collection comm.','money'),
  /* "orodha has no these people [PMO Collection]" -- the combined table carries all THREE
     schemes, PMO's pay in its own column. */
  col('pmoComm','PMO comm.','money'),
  {key:'total', label:'Total', kind:'money', cls:function(r){ return r.total>0?'good':''; }},
  /* "have a last colomn of their weekly performance percentage" -- scheme-aware: rec % for
     recovery officers, initial col % for early, week % for PMO. Sortable like every header. */
  col('pct','Wiki % / Weekly %','pct')];
/* THE TEAMS COLUMN, ON EVERY TABLE OF THE MONTH PAGE (handbook Part 193).
     "All commission tables at kamishen ya mwezi must have teams column like PMO Collection - mwezi / month does so that I always know each ones load"
                                                                                                                              -- the owner, 2 Dec 2026
   One definition of the column for the three boards and the list: how many teams the officer holds (the server's `teams` on every row). It is a count of
   each row's own, never a part of a whole, so it is NOT added up in a total row (total:false): the PMO board's total row has always left it blank. */
var CMS_TEAMS_COL = { key:'teams', label:'Teams', kind:'num', total:false,
  title:'Timu anazoshika / the teams this officer holds: their load' };
/* The month page's list: the week list's columns with Teams after the officer. The week page's list is as it was (the order was for the month page). */
var CMS_COLS_MONTH = CMS_COLS.slice(0, 1).concat([CMS_TEAMS_COL], CMS_COLS.slice(1));
/* THE ORDER OF THE THREE UNIT WIDGETS OF THE MONTH PAGE (handbook Part 198): early collection, collection, recovery.
     "Rearrange the widgets Recovery, early col, col / At monthly commissions into the order early col, col, rec"
                                                                                                                              -- the owner, 2 Dec 2026
   Said ONCE, here: VIEWS.cmmonth draws its three unit tiles in this order and writes the company widget's money line in it. A chat that is asked for
   another order changes this list and nothing else. The three TABLES under the widgets are not widgets: they keep the week page's order. */
var CMS_UNIT_ORDER = ['ecol', 'col', 'rec'];

VIEWS.commission = function(){
  /* THE WEEK IS CHOSEN HERE TOO -- "back and foward weeks in commission". The same week bar
     the dashboard and the presentation use, so a finished week's pay can be read back and an
     upcoming one previewed; the server says which week it answered for. */
  return srv('commission', { weekOf: S.args.weekOf || '' }).then(function(d){
    var noRates = !d.paidTzs && !d.overTzs;
    /* THE BLINKING DOT, exactly as the dashboard's: a quiet pulse that opens the MONTH
       record. "each commission has daily and weekly record with a blinking dot for monthly
       record as the dot in dashboard". It carries the chosen week, so a past week opens
       THAT month's record. */
    HEAD = weekBar(d, '<span class="chip mut">' + esc(d.from||'') + ' &rarr; ' + esc(d.to||'') + '</span>'
        + '<button class="syncdot" data-go="cmmonth" data-carry="weekOf" title=""></button>')
      + (d.recoveryNote ? '<div class="note">' + esc(d.recoveryNote) + '</div>' : '')
      + '<div class="kpis">'
      /* THE SPLIT, BESIDE THE TOTAL. Three schemes pay three different people here --
         recovery on a percentage, early collection per PAID/OVERPAID, and PMO collection on a
         band -- and the headline used to add up only the first two, leaving a whole board out.
         Printing the three parts under the total is what makes a wrong figure findable
         without scrolling to the boards and adding them up by hand. */
      + kpi(d.teamsScoped?'Timu zangu leo / My teams today':'Company total today', money(d.totals.day),
            (d.totals.split
              ? 'rec ' + money(d.totals.split.recDay) + ' · early ' + money(d.totals.split.colDay)
                + ' · PMO ' + money(d.totals.split.pmoDay)
              : d.weekday+' · '+(d.date||'')), d.totals.day?'good':'')
      + kpi(d.teamsScoped?'Timu zangu wiki hii / My teams this week':'Company total this week', money(d.totals.week),
            (d.totals.split
              ? 'rec ' + money(d.totals.split.recWeek) + ' · early ' + money(d.totals.split.colWeek)
                + ' · PMO ' + money(d.totals.split.pmoWeek) + ' · Mon–Sun'
              : 'Mon–Sun, summed day by day'), d.totals.week?'good':'')
      /* THE LADDER, not a rate mode. Recovery is paid on the percentage now, so the headline
         says what the bands are worth rather than what percentage of an amount is paid. */
      + kpi('Recovery pay', 'Kwa asilimia / by %',
            (d.recoveryBands||[]).map(function(b){ return b.floor + '%+ ' + money(b.tzs); }).join(' · ')
              || 'ladder not loaded')
      + kpi('Early collection', money(d.paidTzs)+' / '+money(d.overTzs),
            'per PAID / per OVERPAID client', noRates?'warnc':'')
      + '</div>'
      + (d.isAdmin ? '<div class="card"><div class="card-h">Viwango / Rates</div><div class="cmsrates">'
          /* THE RECOVERY LADDER: the PERCENTAGES are fixed, the AMOUNTS are the admin's.
               "i want to have the commision amounts editable by admin on the % bands payment"
             One box per band, drawn from the bands the server sent (never retyped here), each
             showing its built-in amount beside it so a change can be seen and undone. */
          + '<div class="fld" style="grid-column:1/-1"><label>Recovery — malipo kwa asilimia / paid by percentage — TZS kwa siku / per day</label>'
            + '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px;margin:6px 0">'
            /* The five bands and the one under them -- "add 0% - 49% payment 15,000/=" -- the
               last box, nought unless the admin says otherwise. */
            + (d.recoveryBands||[]).concat(d.recoveryBelow ? [d.recoveryBelow] : []).map(function(b){
                return '<div class="fld" style="margin:0"><label>' + esc(b.label) + '</label>'
                  + '<input class="cmBand" data-floor="' + b.floor + '" type="number" min="0" step="1000" value="' + (b.tzs||0) + '">'
                  + (b.defaultTzs != null && b.defaultTzs !== b.tzs
                      ? '<div class="fldnote">chaguo-msingi / default ' + money(b.defaultTzs) + '</div>' : '')
                  + '</div>'; }).join('')
            + '</div>'
            + '<div class="fldnote">Asilimia hazibadiliki hapa; kiasi cha kila kundi ndicho kinachowekwa. / The percentages are fixed; the amount of each band is yours to set.'
            + ' Siku 6 kwa wiki: Jumatatu&ndash;Ijumaa kila siku yake, na wiki nzima kama siku ya 6.'
            + ' / Six days a week: Monday&ndash;Friday each on its own, and the whole week as the sixth.'
            + (d.recBandsCustom
                ? ' <button class="btn sm ghost" id="cmBandsReset" style="margin-left:6px">Rudisha chaguo-msingi / Reset to defaults</button>'
                : '')
            + '</div></div>'
          /* THE PMO COLLECTION LADDER, the same way -- "every recovery unit bands too, make those
             amounts editable". Per day, five bands and the one under them. */
          + '<div class="fld" style="grid-column:1/-1"><label>PMO Collection — malipo kwa asilimia / paid by percentage — TZS kwa siku / per day</label>'
            + '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px;margin:6px 0">'
            + (d.pmoBands||[]).concat(d.pmoBelow ? [d.pmoBelow] : []).map(function(b){
                return '<div class="fld" style="margin:0"><label>' + esc(b.label) + '</label>'
                  + '<input class="cmPmoBand" data-floor="' + b.floor + '" type="number" min="0" step="1000" value="' + (b.tzs||0) + '">'
                  + (b.defaultTzs != null && b.defaultTzs !== b.tzs
                      ? '<div class="fldnote">chaguo-msingi / default ' + money(b.defaultTzs) + '</div>' : '')
                  + '</div>'; }).join('')
            + '</div>'
            + '<div class="fldnote">Kila siku kwa kundi lake, zimejumlishwa kwa wiki. / Each day banded on its own percentage, added up for the week.'
            + (d.pmoBandsCustom
                ? ' <button class="btn sm ghost" id="cmPmoBandsReset" style="margin-left:6px">Rudisha chaguo-msingi / Reset to defaults</button>'
                : '')
            + '</div></div>'
          /* THE EARLY COLLECTION SWITCH -- "i need a switch at viwango/rates where i can change
             early collection commission mode to performance or back to counts". Counts is the
             two flat rates below; performance is the plan's own ladder on each day's initial
             col %, with the PMO-style weekly bonus. The ladder and the bonus are drawn whichever
             mode is on, so the amounts can be set before the switch is thrown. */
          + '<div class="fld" style="grid-column:1/-1;border-top:1px solid var(--line);padding-top:10px"><label>Early Collection — hulipwa kwa / paid by</label>'
            + '<select id="cmEarlyMode" style="max-width:520px">'
            + '<option value="counts"' + (d.earlyMode !== 'performance' ? ' selected' : '') + '>Idadi / Counts — TZS kwa kila mteja PAID / OVERPAID (viwango viwili hapa chini)</option>'
            + '<option value="performance"' + (d.earlyMode === 'performance' ? ' selected' : '') + '>Utendaji / Performance — asilimia ya kila siku (initial col %) kwa kundi lake, kama PMO Collection</option>'
            + '</select>'
            + '<div class="fldnote">' + (d.earlyMode === 'performance'
                ? 'Inatumika sasa: <b>utendaji</b>. Kila siku ya afisa inalipwa kundi la asilimia yake ya siku hiyo — timu ngapi, wateja wangapi au kiasi gani haijalishi; wiki ni siku zake zikijumlishwa. / In force: <b>performance</b>. Each officer’s day pays the band of that day’s %, whatever the teams, customers or amount; the week is its days added.'
                : 'Inatumika sasa: <b>idadi</b>. Kila mteja aliyelipa (PAID) na aliyezidisha (OVERPAID) hulipa kiasi chake. / In force: <b>counts</b>. Every PAID and every OVERPAID customer pays its flat amount.')
            + '</div></div>'
          + '<div class="fld" style="grid-column:1/-1"><label>Early Collection — utendaji / performance — TZS kwa siku / per day'
            + (d.earlyMode === 'performance' ? '' : ' <span class="chip mut">haitumiki sasa / not in force</span>') + '</label>'
            + '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px;margin:6px 0">'
            + (d.earlyBands||[]).concat(d.earlyBelow ? [d.earlyBelow] : []).map(function(b){
                return '<div class="fld" style="margin:0"><label>' + esc(b.label) + '</label>'
                  + '<input class="cmEarlyBand" data-floor="' + b.floor + '" type="number" min="0" step="1000" value="' + (b.tzs||0) + '">'
                  + (b.defaultTzs != null && b.defaultTzs !== b.tzs
                      ? '<div class="fldnote">chaguo-msingi / default ' + money(b.defaultTzs) + '</div>' : '')
                  + '</div>'; }).join('')
            + '</div>'
            + '<div class="fldnote">80–84 = 20,000 · 85–87 = 25,000 · 88–90 = 30,000 · 91–93 = 40,000 · 94–100 = 60,000 kwa siku; chini ya 80 hailipi. Siku 5 kwa wiki, wiki ni siku zake zikijumlishwa.'
            + ' / per day; below 80 pays nothing. Five days a week, the week is its days added.'
            + (d.earlyBandsCustom
                ? ' <button class="btn sm ghost" id="cmEarlyBandsReset" style="margin-left:6px">Rudisha chaguo-msingi / Reset to defaults</button>'
                : '')
            + '</div></div>'
          + '<div class="fld"><label>Early Collection — bonasi ya wiki / weekly bonus (TZS)</label>'
            + '<input id="cmEarlyBonus" type="number" min="0" step="1000" value="'+(d.earlyBonus && d.earlyBonus.tzs || 0)+'">'
            + (d.earlyBonus && d.earlyBonus.set
                ? '<button class="btn sm ghost danger" id="cmEarlyBonusDel" style="margin-top:6px">Futa bonasi / Delete bonus</button>' : '')
            + '<label style="display:flex;align-items:center;gap:8px;margin-top:8px;font-weight:600">'
            + '<input type="checkbox" id="cmEarlyBonusOn" style="width:auto"'
            + ((!d.earlyBonus || d.earlyBonus.enabled !== false) ? ' checked' : '') + '>'
            + 'Bonasi inatumika / Bonus enabled</label>'
            + '<div class="fldnote">Utendaji pekee: kwa kiongozi wa initial col % wa wiki aliyepita asilimia yake ya wiki iliyopita. / Performance mode only: to the week’s initial col % leader who beat their own previous week.</div></div>'
          + '<div class="fld"><label>TZS per PAID client' + (d.earlyMode === 'performance' ? ' <span class="chip mut">haitumiki sasa / not in force</span>' : '') + '</label>'
            + '<input id="cmPaid" type="number" min="0" step="50" value="'+(d.paidTzs||0)+'"></div>'
          + '<div class="fld"><label>TZS per OVERPAID client</label>'
            + '<input id="cmOver" type="number" min="0" step="50" value="'+(d.overTzs||0)+'"></div>'
          /* The weekly bonus, beside the rates it belongs with. It used to live only as a raw
             key in Settings, so the person deciding what a week is worth had to leave the board
             showing it and type a number with no context beside it. */
          + '<div class="fld"><label>Bonasi ya wiki / Weekly bonus (TZS)</label>'
            + '<input id="cmBonus" type="number" min="0" step="1000" value="'+(d.pmoBonus && d.pmoBonus.tzs || 0)+'">'
            /* DELETE, not "type a zero over it". Offered only when there is a bonus to remove:
               a Delete button beside something already unset is a button that does nothing, and
               one of those on a pay screen makes an admin wonder what it did. */
            + (d.pmoBonus && d.pmoBonus.set
                ? '<button class="btn sm ghost danger" id="cmBonusDel" style="margin-top:6px">'
                  + 'Futa bonasi / Delete bonus</button>' : '')
            /* SWITCHED OFF IS NOT DELETED. The amount stays where it is and stops paying, which
               is what a month with no budget for it looks like -- deleting the figure and
               remembering it is how somebody remembers it wrongly. */
            + '<label style="display:flex;align-items:center;gap:8px;margin-top:8px;font-weight:600">'
            + '<input type="checkbox" id="cmBonusOn" style="width:auto"'
            + ((!d.pmoBonus || d.pmoBonus.enabled !== false) ? ' checked' : '') + '>'
            + 'Bonasi inatumika / Bonus enabled</label>'
            + '<div class="fldnote">Hulipwa kwa kiongozi mmoja anayeongoza kwa asilimia ya wiki NA amepita asilimia yake ya wiki iliyopita. 0 = hakuna bonasi.'
            + ' / Paid to the single leader who tops the week AND beat their own previous week. 0 means no bonus.'
            + (d.pmoBonus && d.pmoBonus.set
                ? ' <b>Futa</b> huondoa sheria kabisa — tumia unapobadilisha vigezo.'
                  + ' / <b>Delete</b> removes the rule entirely, for when the criteria change.' : '')
            + '</div></div>'
          + '<div class="fld" style="grid-column:1/-1"><label>Maelezo ya malipo / Payout note shown to officers</label>'
            + '<input id="cmPayText" placeholder="mf. Kamisheni hulipwa kila tarehe 5 ya mwezi" value="'+esc(d.payText||'')+'"></div>'
          + '<button class="btn sm" id="cmSave">Hifadhi / Save &amp; recalculate</button>'
          + (noRates ? '<div class="note">Viwango vyote ni <b>0</b> — ndiyo maana Collection comm. inaonyesha 0.'
              + ' / Both flat rates are <b>0</b>, which is exactly why Collection comm. reads 0 while the'
              + ' PAID/OVERPAID counts flow. Type the amounts and press Save.</div>' : '')
          + '</div></div>' : '')
      // The payout note. An officer looking at a commission figure asks "when do I get it?"
      // next, and without this they ask a person instead of the screen.
      + (d.payText ? '<div class="note" style="background:var(--b50);border-color:var(--b100);color:var(--b800)">'
          + esc(d.payText) + '</div>' : '')
      /* THE TWO INDEPENDENT BOARDS -- "early col and rec should also be independent tables".
         Recovery and early collection are different people on different rules; each gets a
         day-by-day week board like the PMO pair below. No separate "leo" board -- "having
         weekly by day should kill the today only": today is simply the newest column. */
      /* TODAY'S RECOVERY BY BAND -- "how much each person earned from each disb year band in
         that days rec". One column pair per band that actually earned today: the year (or
         status) that priced the drop, the amount, and the TZS. Sits where the today table
         stood. */
      /* An empty recovery board has more than one truth behind it, and the note says which --
         guessing sent somebody to upload the same file a fourth time. Recovery is the STANDING
         as of the day -- each team's latest INITIAL decks minus the company's latest CURRENT
         deck (the dashboard's own rule, the same function), so the note lists, day by day,
         whether the day had a current deck to stand against and who was left holding one. */
      + (!(d.recBoard||[]).length
          ? '<div class="card"><div class="card-h">Recovery — wiki hii / this week</div>'
            + '<div class="note" style="margin:10px 14px">'
            + 'Urejeshaji wa siku = deki za INITIAL za mwisho za kila timu toa deki ya CURRENT ya mwisho hadi siku hiyo — kanuni ile ile ya dashibodi.'
            + ' Hakuna siku ya wiki hii ('+esc((d.recDiag&&d.recDiag.from)||'')+' → '+esc((d.recDiag&&d.recDiag.to)||'')+') yenye deki ya CURRENT ya kupimia.'
            + ' / A day’s recovery is each team’s latest INITIAL decks minus the latest CURRENT deck as of that day — the dashboard’s rule.'
            + ' No day this week has a CURRENT deck to stand against, so there is nothing to pay on yet.'
            + ((d.recDiag && d.recDiag.days && d.recDiag.days.length)
                ? '<br><span style="color:var(--mut)">' + d.recDiag.days.map(function(x){
                    return esc(x.date)+' '+esc(x.weekday||'')+': '
                      + (x.measured ? 'imepimwa / measured' : 'haijapimwa / not measured')
                      + (x.initialOnly ? ' · initial pekee / initial only: '+money(x.initialOnly)+' team(s)' : '')
                      + (x.currentOnly ? ' · current pekee / current only: '+money(x.currentOnly)+' team(s)' : '')
                      + (!x.paired && !x.initialOnly && !x.currentOnly ? ' · hakuna deki / no deck' : '');
                  }).join('<br>') + '</span>'
                : '')
            + '</div></div>'
          : '')
      + ((d.recBoard||[]).length
          ? board('cmRecWeek','Recovery — wiki hii / this week',
              'asilimia ya urejeshaji kwa KILA siku na kundi inayolipa · WK ni wiki nzima, siku ya 6 / the recovery percentage day by day and the band it pays — WK is the whole week, the 6th day'
                /* The same recovery the dashboard tiles draw, per team, filed under the officer --
                   so the total here IS the dashboard's total, and the note says how many days
                   actually had both decks to measure. */
                + ((d.recDiag && d.recDiag.days)
                    ? ' · rec = initial ya mwisho − current ya mwisho hadi siku hiyo, kama dashibodi / latest initial − latest current as of the day, same figure as the dashboard'
                      + ' · siku zilizopimwa / days measured: ' + money(d.recDiag.measured||0) + ' / ' + money(d.recDiag.days.length)
                    : ''),
              /* SIX RECORDS. Five weekdays, each its own percentage and what that band pays,
                 then WK -- the week's own percentage, which is the weekend's commission day.
                 The percentage leads each pair because it is what decides the pay now; the
                 amount follows it as the thing it was worked out from. */
              d.recBoard, [col('officer','Recovery officer')]
                .concat(['J3','J4','J5','AL','IJ','WK'].reduce(function(a,k){
                  return a.concat([
                    // The grand cell: the record's recovered over its uncollected, added across officers.
                    {key:'pct'+k, label:(k==='WK'?'Wiki %':k+' %'), kind:'pct', target:'rec', from:['rec'+k, 'base'+k]},
                    col('rec'+k, (k==='WK'?'Wiki rec':k+' rec'), 'money'),
                    col('tzs'+k, (k==='WK'?'Wiki TZS':k+' TZS'), 'money')]); }, []))
                .concat([col('weekRecovered','Jumla rec / total','money'),
                  col('weekCommission','Wiki / Week TZS','money')]),
              sumRow(d.recBoard, ['J3','J4','J5','AL','IJ','WK'].reduce(function(a,k){
                  return a.concat(['rec'+k,'tzs'+k]); }, ['weekRecovered','weekCommission'])))
          : '')
      + ((d.colBoard||[]).length
          ? board('cmColWeek','Early Collection — wiki hii / this week',
              (d.earlyMode === 'performance'
                ? 'UTENDAJI / PERFORMANCE: kila siku inalipwa kundi la asilimia yake ya initial col % (kama PMO Collection), wiki ni siku zake zikijumlishwa'
                  + ' / each day pays the band of its own initial col %, the week is its days added'
                  + (d.earlyBonus ? ' · ' + (d.earlyBonus.won
                      ? 'bonasi ya wiki: ' + money(d.earlyBonus.tzs) + ' → ' + esc(d.earlyBonus.leader || '')
                      : 'bonasi: ' + esc(d.earlyBonus.why || '')) : '')
                : 'asilimia dhidi ya kitabu cha initial expected na idadi ya PAID+OVERPAID kwa KILA siku'
                  + ' / the col % against the initial expected book and the PAID+OVERPAID count, day by day'),
              /* EACH DAY'S OWN TZS, beside its count -- "collection wiki is not showing what
                 they earned per day as recovery does". The count is what the day pays on and
                 the shillings are what it paid; a board that showed only the first left the
                 officer working the second out by hand. Same shape as the recovery board. */
              d.colBoard, [col('officer','Early col officer')]
                .concat(['J3','J4','J5','AL','IJ'].reduce(function(a,k){
                  return a.concat([col('pct'+k, k, 'pct'), col('n'+k, k+' P+O', 'num'), col('ctzs'+k, k+' TZS', 'money')]); }, []))
                .concat([{key:'weekPct', label:'Wiki %', kind:'pct', target:'ecol'}, col('weekN','Wiki P+O','num')])
                // In performance mode the bonus has a column, as on the PMO board, with last week's % beside it.
                .concat(d.earlyMode === 'performance'
                  ? [{key:'prevWeekPct', label:'Last week %', kind:'pct', target:'ecol'}, col('weekCommission','Wiki / Week TZS','money'), col('bonus','Bonus','money')]
                  : [col('weekCommission','Wiki / Week TZS','money')]),
              sumRow(d.colBoard, ['J3','J4','J5','AL','IJ'].reduce(function(a,k){
                  return a.concat(['n'+k, 'ctzs'+k]); }, ['weekN','weekCommission'].concat(d.earlyMode === 'performance' ? ['bonus'] : []))))
          : '<div class="card"><div class="card-h">Early Collection — wiki hii / this week</div>'
            + '<div class="note" style="margin:10px 14px">Hakuna faili la <b>INITIAL expected</b> la wiki hii — '
            + 'bodi hii inasoma faili la INITIAL pekee, hakuna mbadala. Pakia la leo na hujaa yenyewe. '
            + '/ No <b>INITIAL expected</b> file has landed in this range — this board reads the INITIAL file '
            + 'only, no fallback. Upload today’s initial file and it fills itself.</div></div>')
      /* PMO COLLECTION. Paid on the percentage and nothing else -- not team count, not customer
         count, not amount. This is the ONE screen the money appears on: the presentation shows
         the same officers with the shillings deliberately left out. */
      /* Empty, and SAYING WHY. Before, an unrecognised role name produced a blank space and a
         telephone call. */
      + ((!d.pmo || !d.pmo.length) && d.isAdmin ? (
          '<div class="card"><div class="card-h">PMO Collection</div><div class="note bad" style="margin:10px 14px">'
          + (d.pmoDiag.withRole === 0
              ? 'Hakuna msimbo wenye wadhifa <b>' + esc(d.pmoDiag.roleWanted) + '</b>.'
                + ' / No access code has the role <b>' + esc(d.pmoDiag.roleWanted) + '</b>.'
                + '<br>Wadhifa uliopo sasa / roles currently in use: '
                + (d.pmoDiag.rolesSeen.length ? '<code>' + d.pmoDiag.rolesSeen.map(esc).join('</code> · <code>') + '</code>' : '—')
                + '<br>Badilisha wadhifa kwenye msimbo, au weka <code>PMO_ROLE</code> kwenye Settings ulingane na uliotumia.'
                + ' / Change the role on the code, or set <code>PMO_ROLE</code> in Settings to match what you typed.'
              : 'Misimbo <b>' + money(d.pmoDiag.withRole) + '</b> ina wadhifa huo lakini haina timu.'
                + ' Mtu asiye na timu huonekana kama mwenye timu ZOTE, na asilimia yake ingekuwa ya kampuni nzima —'
                + ' hivyo hajahesabiwa. Weka timu zake kwenye msimbo wake.'
                + ' / <b>' + money(d.pmoDiag.withRole) + '</b> code(s) carry that role but list no teams.'
                + ' A code with no teams means ALL teams, whose percentage would be the whole company’s,'
                + ' so it is left off. Put their teams on the code.')
          + '</div></div>')
        : '')
      + ((d.pmo && d.pmo.length) ? (
          '<div class="card"><div class="card-h">PMO Collection'
          + '<span class="sub">asilimia ya makusanyo pekee / the collection percentage, and nothing else</span></div>'
          + '<div class="cleanbox"><div style="display:flex;gap:8px;flex-wrap:wrap">'
          + (d.pmoBands||[]).map(function(b){
              return '<span class="chip">' + esc(b.label) + ' &middot; ' + money(b.tzs) + '/siku</span>'; }).join('')
          + '</div>'
          /* The bonus condition is checked, not assumed -- and when it is not won the screen
             says WHICH half failed, because "no bonus" with no reason is the kind of thing
             somebody has to ring the office about. */
          + '<div class="note" style="margin-top:10px">'
          + (!d.pmoBonus.set
              ? '<b>Bonasi ya wiki haijawekwa.</b> Sheria ipo — atakayeongoza akiwa amepita asilimia yake ya wiki iliyopita —'
                + ' lakini kiasi hakijawekwa. Weka <code>PMO_WEEKLY_BONUS</code> kwenye Settings.'
                + ' / <b>The weekly bonus amount is not set.</b> The rule is in place; type the amount into Settings'
                + ' as <code>PMO_WEEKLY_BONUS</code> and it starts paying.'
              : d.pmoBonus.won
                ? '<b>Bonasi ya wiki: ' + money(d.pmoBonus.tzs) + '</b> &rarr; ' + esc(d.pmoBonus.leader||'')
                  + ' (' + pct(d.pmoBonus.leaderPct) + ' dhidi ya '
                  + pct(d.pmoBonus.leaderPrevPct) + ' wiki iliyopita)'
                : '<b>Bonasi ya wiki haijashindwa bado.</b> ' + esc(d.pmoBonus.why||''))
          + '</div></div></div>')
        : '')
      + ((d.pmo && d.pmo.length) ? board('cmPmoDay','PMO Collection — leo / today',
          'kiwango cha siku kinatokana na asilimia ya siku hiyo / the day’s rate follows that day’s percentage',
          /* EXPECTED IS GONE FROM BOTH THESE BOARDS. What is owed is not what anybody here is
             judged on -- uncollected and the percentage are, and a column nobody reads is a
             column between them and the two that matter. */
          d.pmo, [col('officer','PMO'), col('teams','Teams','num'), col('customers','Customers','num'),
            col('uncollected','Uncollected','money'),
            {key:'pct', label:'Collection %', kind:'pct', target:'col'}, col('band','Band'), col('commission','Today TZS','money')]) : '');
    /* The week's PMO board is a board of its own rather than the main table, because the main
       table is the recovery/early-collection week and the two are different people paid on
       different things. */
    if (d.pmo && d.pmo.length) HEAD += board('cmPmoWeek','PMO Collection — wiki hii / this week',
      'jumla ya viwango vya kila siku, si asilimia ya wiki iliyowekwa kwenye kundi moja'
      + ' / each day banded on its own percentage and added up, not the week scored once',
      /* THE FIVE DAYS, EACH WITH ITS OWN PERCENTAGE, BEFORE THE WEEK'S.
         Pay follows each day's own band added up -- a good Ijumaa is worth something after a
         poor Jumanne -- so the five percentages are what tell somebody what they are earning,
         and Week TZS is their sum. The week's own percentage is context, not the basis, which
         is why it sits AFTER them and not in front. */
      /* AND WHAT EACH DAY PAID, beside its percentage -- "collection wiki is not showing what
         they earned per day as recovery does". The rate was already on the row (tzsJ3..tzsIJ,
         see pmoBoard); the table just never drew it, so Week TZS was a sum with no parts. Same
         shape as the recovery board: the percentage, then the shillings it was worth. */
      d.pmo, [col('officer','PMO'), col('teams','Teams','num'),
        col('weekUncollected','Uncollected','money')]
        .concat(['J3','J4','J5','AL','IJ'].reduce(function(a,k){
          return a.concat([{key:'pct'+k, label:k, kind:'pct', target:'col'}, col('tzs'+k, k+' TZS', 'money')]); }, []))
        .concat([{key:'weekPct', label:'Wiki %', kind:'pct', target:'col'},
        {key:'prevWeekPct', label:'Last week %', kind:'pct', target:'col'},
        col('weekCommission','Week TZS','money'), col('bonus','Bonus','money')]),
      sumRow(d.pmo, ['J3','J4','J5','AL','IJ'].map(function(k){ return 'tzs'+k; }).concat(['weekCommission','bonus'])));
    S.rows = d.week;
    S.cols = CMS_COLS;
    // "chip the last AIO" -- the combined all-in-one Orodha folds behind a chip; the
    // independent boards above are the read, the AIO is the occasional export. It is
    // ALWAYS the weekly progress, and its chip carries its own blinking dot to the
    // month record -- "orodha should always be weekly progress with a blinking dot to
    // show monthly".
    S.foldMain = 'cmlist';
    S.foldLabel = 'Orodha / List — wiki hii / weekly progress';
    S.foldDot = '<button class="syncdot" data-go="cmmonth" data-carry="weekOf" title=""></button>';
    ONROW = null;
    S.foot = 'Wiki hii / this week (Mon–Sun): TZS ' + money(d.totals.week)
      + ((d.pmo && d.pmo.length) ? ' · PMO Collection: TZS ' + money(d.pmoTotals.week) : '');
  });
};

/* THE MONTH RECORD, behind the commission screen's blinking dot. The SAME computation from
   the month's first day -- the walk that pays the weeks pays the month, so the two can never
   disagree -- with each scheme's board reduced to its month totals per officer: thirty-one
   day columns is not a table anybody reads. The weekly bonus is a weekly rule and is
   deliberately absent here. */
VIEWS.cmmonth = function(){
  /* A MONTH CHOSEN -- typed, or stepped with the arrows -- is the whole month again: any start and end dates chosen before are let go. */
  if (S.args.pickMonth != null){ S.args.month = S.args.pickMonth; delete S.args.pickMonth; delete S.args.from; delete S.args.to; }
  /* WHICH MONTH -- "back and foward months in the blinking dot too". Chosen outright, or
     taken from the week the dot was pressed on, or this month. */
  var month = S.args.month || (S.args.weekOf ? String(S.args.weekOf).slice(0, 7) : '');
  /* AND WHICH DATES, when the person chose any ("At monthly commissions we should have start and end date choices too not just a whole month bro. i need
     this", the owner, 24 Dec 2026). The server fills a blank one and says which days it read (commissionDates_), and the two boxes then show those. */
  var ask = { scope: 'month', month: month };
  if (S.args.from) ask.from = S.args.from;
  if (S.args.to) ask.to = S.args.to;
  return srv('commission', ask).then(function(d){
    var sp = d.totals.split || {};
    var m = d.month || month || todayKeyClient().slice(0, 7);
    var thisM = todayKeyClient().slice(0, 7);
    var picked = d.dates || null;
    if (picked){ S.args.from = picked.from; S.args.to = picked.to; }
    /* THE WORDS FOR WHAT THE PAGE ADDS UP: the month, or the chosen dates. */
    var MW = picked ? 'tarehe' : 'mwezi', WM = picked ? 'Jumla' : 'Mwezi';
    var SPAN = picked ? 'tarehe / dates ' + (d.from || '') + ' \u2192 ' + (d.to || '') : 'mwezi / month';
    var sub_ = function(x){ return picked ? x.replace('Mwezi =', 'Jumla =').replace('the month is', 'the total is') : x; };
    /* THE WEEKS OF THE MONTH AS COLUMNS -- "weekly progress to month there with the same
       columns for each PMO Unit among the 3 as we had daily to weekly on the landing nav
       page". W1, W2 ... each carrying the cells its day columns carry on the week page; the
       month's own figures close the row. The server says which weeks the month has and which
       days each covers, so a week clipped by the month's edge is labelled with its real days. */
    var wks = d.weeks || [];
    var wkCols = function(mk){ return wks.reduce(function(a, w){ return a.concat(mk(w)); }, []); };
    var span = function(w){ return esc(w.from) + ' → ' + esc(w.to); };
    HEAD = bar('<button class="pill" data-go="commission">&larr; Kamisheni / Commission</button>'
        + '<label style="font-size:12px;color:var(--mut)">Mwezi / Month</label>'
        + '<button class="btn sm ghost" data-arg="pickMonth" data-val="' + esc(addMonths(m, -1)) + '" title="Mwezi uliopita / previous month">&#9664;</button>'
        + '<input type="month" data-arg="pickMonth" value="' + esc(m) + '">'
        + '<button class="btn sm ghost" data-arg="pickMonth" data-val="' + esc(addMonths(m, 1)) + '" title="Mwezi ujao / next month">&#9654;</button>'
        // each label stays with its own box when the bar wraps on a phone
        + [['cmFrom', 'from', 'Kuanzia / From', picked ? picked.from : d.from], ['cmTo', 'to', 'Hadi / To', picked ? picked.to : d.to]].map(function(x){
            return '<span style="display:inline-flex;align-items:center;gap:8px;white-space:nowrap"><label for="' + x[0] + '" style="font-size:12px;color:var(--mut)">' + x[2] + '</label>'
              + '<input type="date" id="' + x[0] + '" data-arg="' + x[1] + '" value="' + esc(x[3] || '') + '"></span>';
          }).join('')
        + (picked
            ? '<span class="chip warn">Tarehe ulizochagua / chosen dates &middot; ' + esc(d.from||'') + ' &rarr; ' + esc(d.to||'') + '</span>'
              + ' <button class="btn sm ghost" data-arg="pickMonth" data-val="' + esc(m) + '">Mwezi mzima / Whole month</button>'
            : m === thisM
            ? '<span class="chip mut">Mwezi huu / this month &middot; ' + esc(d.from||'') + ' &rarr; ' + esc(d.to||'') + '</span>'
            : '<span class="chip warn">' + (m < thisM ? 'Mwezi uliopita / past month' : 'Mwezi ujao / upcoming month')
              + ' &middot; ' + esc(d.from||'') + ' &rarr; ' + esc(d.to||'') + '</span>'
              + ' <button class="btn sm ghost" data-arg="pickMonth" data-val="' + esc(thisM) + '">Rudi mwezi huu / Back to this month</button>'))
      + (picked && picked.swapped ? '<div class="note">Tarehe ya mwisho ilikuwa kabla ya ya kuanzia, kwa hiyo zimebadilishwa. / The end date was before the start date, so the two were swapped.</div>' : '')
      + (picked && picked.capped ? '<div class="note">Dirisha limepunguzwa hadi siku ' + esc(picked.max) + ' kabla ya tarehe ya mwisho. / The window was cut to the ' + esc(picked.max) + ' days before the end date.</div>' : '')
      + (picked ? '<div class="note">Wiki iliyokatwa na tarehe hizi inahesabu siku zake zilizo ndani tu. / A week cut by these dates counts only its days inside them.</div>' : '')
      + '<div class="kpis">'
      + (function(){
          /* THE THREE UNIT WIDGETS READ PERFORMANCE, NOT MONEY.
               "for rec, early col and col widgets remove the total since its on the first
                company widget, leave the officers and add the percentage performance"
             Each unit's percentage is the RATIO of its officers' amounts over the month (the
             same figure its board's JUMLA row shows), never a mean of their percentages; the
             amounts it is made of sit under it, with the officer count. The company widget
             keeps the money and gains the average of the three unit percentages. */
          var sumOf = function(rows, k){ return (rows||[]).reduce(function(s,r){ return s + (Number(r[k])||0); }, 0); };
          var ratio = function(n, dn){ return dn > 0 ? Math.round(n / dn * 1000) / 10 : null; };
          var pc = function(p){ return p == null ? '—' : money(p) + '%'; };
          var tone = function(p, t){ var tg = targetOf_({ target: t }); return (p == null || tg == null) ? '' : (p >= tg ? 'good' : 'bad'); };
          var rUncol = sumOf(d.recBoard, 'weekBase'), rRec = sumOf(d.recBoard, 'weekRecovered'), rPct = ratio(rRec, rUncol);
          var eExp = sumOf(d.colBoard, 'weekExpected'), eCol = sumOf(d.colBoard, 'weekCollected'), ePct = ratio(eCol, eExp);
          var eN = sumOf(d.colBoard, 'weekN'), eCust = sumOf(d.colBoard, 'weekCustomers');
          var pExp = sumOf(d.pmo, 'weekExpected'), pCol = sumOf(d.pmo, 'weekCollected'), pPct = ratio(pCol, pExp);
          var units = [ePct, pPct, rPct].filter(function(x){ return x != null; });
          var perf = units.length ? Math.round(units.reduce(function(s,x){ return s + x; }, 0) / units.length * 10) / 10 : null;
          /* THE THREE UNIT WIDGETS STAND EARLY COL, COL, REC (handbook Part 198).
               "Rearrange the widgets Recovery, early col, col / At monthly commissions into
                the order early col, col, rec" -- the owner, 2 Dec 2026
             They stood Recovery, Early Collection, PMO Collection. The order is said ONCE,
             in CMS_UNIT_ORDER: the three tiles are drawn in it and the company widget's
             money line reads in it (its average already did: "erly col, col, rec"). Each
             tile keeps its own figures, tone and officer count: only its place changed.
             The three TABLES under the widgets are not widgets: they keep the week page's
             order (Recovery, Early Collection, PMO Collection) until the owner says. */
          var tile = {
            ecol: kpi('Early Collection — ' + MW, pc(ePct),
                'expected ' + money(eExp) + ' · early collected ' + money(eCol)
                  + ' · ' + money(eN) + '/' + money(eCust) + ' paid+overpaid kati ya wateja wote expected / of all expected'
                  + ' · ' + money((d.colBoard||[]).length) + ' officer(s)', tone(ePct, 'ecol')),
            col: kpi('PMO Collection — ' + MW, pc(pPct),
                'expected ' + money(pExp) + ' · collected ' + money(pCol)
                  + ' · ' + money((d.pmo||[]).length) + ' officer(s)', tone(pPct, 'col')),
            rec: kpi('Recovery — ' + MW, pc(rPct),
                'uncol ' + money(rUncol) + ' · imerejeshwa / recovered ' + money(rRec)
                  + ' · ' + money((d.recBoard||[]).length) + ' officer(s)', tone(rPct, 'rec'))
          };
          var paid = { ecol: 'early ' + money(sp.colWeek||0), col: 'PMO ' + money(sp.pmoWeek||0), rec: 'rec ' + money(sp.recWeek||0) };
          return kpi(d.teamsScoped ? (picked ? 'Timu zangu — tarehe ulizochagua / My teams — chosen dates' : 'Timu zangu — mwezi hadi sasa / My teams — month to date')
                : (picked ? 'Company total — chosen dates' : 'Company total — month to date'),
              money(d.totals.week),
              CMS_UNIT_ORDER.map(function(u){ return paid[u]; }).join(' · ')
                + ' · utendaji / PMO performance ' + pc(perf) + ' = wastani wa / avg of early col ' + pc(ePct)
                + ' · col ' + pc(pPct) + ' · rec ' + pc(rPct),
              d.totals.week ? 'good' : '')
            + CMS_UNIT_ORDER.map(function(u){ return tile[u]; }).join('');
        })()
      + '</div>'
      + (d.payText ? '<div class="note" style="background:var(--b50);border-color:var(--b100);color:var(--b800)">'
          + esc(d.payText) + '</div>' : '')
      /* RECOVERY: each week's percentage, recovered and TZS (the six records added), then the
         month -- the shape the week page has per day. */
      + board('cmMRec','Recovery — ' + SPAN,
          sub_('kila wiki: asilimia ya wiki, kilichorejeshwa na TZS ya rekodi 6 · Mwezi = jumla ya wiki / each week: its %, recovered and the six records’ TZS · the month is the weeks added'),
          d.recBoard,
          [col('officer','Recovery officer'), CMS_TEAMS_COL]
            .concat(wkCols(function(w){ return [
              // Each grand cell is that week's recovered over its uncollected, every officer added.
              {key:'pct'+w.key, label:w.key+' %', kind:'pct', target:'rec', title: span(w), from:['rec'+w.key, 'base'+w.key]},
              {key:'rec'+w.key, label:w.key+' rec', kind:'money', title: span(w)},
              {key:'tzs'+w.key, label:w.key+' TZS', kind:'money', title: span(w)}]; }))
            .concat([{key:'weekPct', label:WM + ' %', kind:'pct', target:'rec', from:['weekRecovered', 'weekBase']},
              col('weekRecovered', WM + ' rec','money'), col('weekCommission', picked ? 'Jumla / Total TZS' : 'Mwezi / Month TZS','money')]),
          sumRow(d.recBoard||[], wks.reduce(function(a,w){ return a.concat(['rec'+w.key,'tzs'+w.key]); }, ['weekRecovered','weekCommission'])))
      /* EARLY COLLECTION: each week's initial col %, PAID+OVER count and TZS, then the month. */
      + board('cmMCol','Early Collection — ' + SPAN,
          sub_(d.earlyMode === 'performance'
            ? 'UTENDAJI / PERFORMANCE: kila wiki: asilimia dhidi ya kitabu cha initial, idadi ya PAID+OVERPAID na TZS ya siku zake kwa makundi · Mwezi = jumla / each week: the initial col %, the PAID+OVERPAID count and its days’ bands added · the month is the sum'
            : 'kila wiki: asilimia dhidi ya kitabu cha initial, idadi ya PAID+OVERPAID na TZS · Mwezi = jumla / each week: the initial col %, the PAID+OVERPAID count and its TZS · the month is the sum'),
          d.colBoard,
          [col('officer','Early col officer'), CMS_TEAMS_COL]
            .concat(wkCols(function(w){ return [
              {key:'pct'+w.key, label:w.key+' %', kind:'pct', target:'ecol', title: span(w), from:['col'+w.key, 'exp'+w.key]},
              {key:'n'+w.key, label:w.key+' P+O', kind:'num', title: span(w)},
              {key:'ctzs'+w.key, label:w.key+' TZS', kind:'money', title: span(w)}]; }))
            .concat([{key:'weekPct', label:WM + ' %', kind:'pct', target:'ecol'},
              col('weekPaid','Paid','num'), col('weekOver','Overpaid','num'),
              col('weekN', WM + ' P+O','num'), col('weekCommission', picked ? 'Jumla / Total TZS' : 'Mwezi / Month TZS','money')]),
          sumRow(d.colBoard||[], wks.reduce(function(a,w){ return a.concat(['n'+w.key,'ctzs'+w.key]); }, ['weekPaid','weekOver','weekN','weekCommission'])))
      /* PMO COLLECTION: each week's percentage and its days' bands added, then the month. */
      + ((d.pmo && d.pmo.length) ? board('cmMPmo','PMO Collection — ' + SPAN,
          sub_('kila wiki: asilimia ya wiki na TZS ya siku zake (kila siku kwa kundi lake) · Mwezi = jumla / each week: its % and its days’ bands added · the month is the sum'),
          d.pmo, [col('officer','PMO'), CMS_TEAMS_COL]
            .concat(wkCols(function(w){ return [
              {key:'pct'+w.key, label:w.key+' %', kind:'pct', target:'col', title: span(w), from:['col'+w.key, 'exp'+w.key]},
              {key:'tzs'+w.key, label:w.key+' TZS', kind:'money', title: span(w)}]; }))
            .concat([col('weekUncollected','Uncollected','money'),
              {key:'weekPct', label:WM + ' %', kind:'pct', target:'col'}, col('weekCommission', picked ? 'Jumla / Total TZS' : 'Mwezi / Month TZS','money')]),
          sumRow(d.pmo||[], wks.map(function(w){ return 'tzs'+w.key; }).concat(['weekUncollected','weekCommission']))) : '');
    S.rows = d.week || [];
    S.cols = CMS_COLS_MONTH;                     // the list too: Teams after the officer (Part 193)
    S.foldMain = 'cmlist';
    S.foldLabel = 'Orodha / List — ' + (picked ? 'tarehe ulizochagua / chosen dates' : 'mwezi / month to date');
    ONROW = null;
    S.foot = (picked ? 'Tarehe / chosen dates (' : 'Mwezi / month to date (') + esc(d.from||'') + ' → ' + esc(d.to||'') + '): TZS '
      + money(d.totals.week)
      + ((d.pmo && d.pmo.length) ? ' · PMO: TZS ' + money(d.pmoTotals.week) : '');
  });
};

VIEWS.calls = function(){
  var from = S.args.from || addDays(today(), -7), to = S.args.to || today();
  return srv('callReport', {from:from, to:to, leader:S.args.leader||'', team:S.args.team||'',
                            user:S.args.user||''}).then(function(d){
    var t=d.totals;
    /* THIS TAB COUNTS AS RIPOTI AND THE HOPE CALLS SLIDE DO (the owner, 23 Dec 2026: "Yes both tabs of the presentation", asked whether this tab and the Legal calls
       slide should count that way too; "We count reachability bro"): CALLS = the portfolio numbers talked to for longer than the minimum seconds, a number once a day
       (pfCalls); MAJARIBIO = every dial to a portfolio number (pfDials); REACHED % = Calls out of the portfolio numbers rung. Portfolio, Non-portfolio and Portfolio %
       stay numbers rung: they say who was rung, not who answered. Talk time is portfolio talk time, as before. The server counts (reportCore: callPortfolioFigures);
       this page only arranges the figures. A figure the server does not know (db/RUN-ME-088 not run) is a dash or a blank, never a nought and never the old count. */
    var reach_ = function(talked, rung){ return talked == null || !rung ? null : Math.round(1000*talked/rung)/10; };
    // By category: the portfolio lists only (the server files every number that is not portfolio under OTHER). By outcome: portfolio dials only.
    var catRows = (d.byCategory||[]).filter(function(c){ return c.category !== 'OTHER'; }).map(function(c){
      return { category: c.category, calls: c.connected, dials: c.dials, duration: c.duration, rung: c.calls, reach: reach_(c.connected, c.calls) }; });
    var outRows = (d.byOutcome||[]).filter(function(o){ return o.pfDials > 0; }).map(function(o){
      return { outcome: o.outcome, dials: o.pfDials, duration: o.pfDuration }; });
    var teamRows = (d.teams||[]).map(function(x){ return Object.assign({}, x, { calls: x.pfCalls, dials: x.pfDials }); });
    HEAD = '<div class="kpis">'
      + (t.pfCalls == null ? kpi('Calls', '\u2014', 'inasubiri / waits for db/RUN-ME-088 · ' + money(t.pfDials) + ' majaribio')
          : kpi('Calls', money(t.pfCalls), 'customers talked to · ' + money(t.pfDials) + ' majaribio · ' + d.from+' → '+d.to))
      + kpi('Talk time', fmtDur(t.duration), 'portfolio only · other talk ' + fmtDur(t.otherDuration))
      + kpi('Portfolio', money(t.portfolio), Math.round(100*(t.ratio||0))+'% of numbers rung', 'good')
      + kpi('Non-portfolio', money(t.nonPortfolio), 'numbers rung')
      + kpi('Reached %', pct(reach_(t.pfCalls, t.portfolio)), 'of portfolio numbers rung')
      + '</div>'
      + (d.rulePf ? '<div class="note">' + esc(d.rulePf) + '</div>' : '')
      + ((d.ruleNotePf || d.ruleNote) ? '<div class="note bad">' + esc(d.ruleNotePf || d.ruleNote) + '</div>' : '')
      + (d.prunedNote ? '<div class="note bad">' + esc(d.prunedNote) + '</div>' : '')
      /* WHO IS ON THIS LIST (handbook Part 215): an officer is listed only once they have signed in with their staff ID, under the name HR holds for it; a
         registration with no staff ID is never named and its calls sit on one "Old registrations" line a team. The server says so when there is something
         to say (what that line is; that nobody of these teams has signed in by staff ID yet; which file the database still needs). Its words, drawn as text. */
      + (d.namesNote ? '<div class="note" id="clNames">' + esc(d.namesNote) + '</div>' : '')
      /* SORT BY A LEADER, NOT ONLY BY A TEAM. A leader holds several teams, and "how is this
         person's book doing" meant picking their teams out of a forty-line list one at a time
         and adding the answers up by hand. Naming them scopes the whole report to exactly the
         teams they hold, so every officer under them appears together. */
      + bar('<input type="date" data-arg="from" value="'+d.from+'"><input type="date" data-arg="to" value="'+d.to+'">'
        + '<select data-arg="leader"><option value="">Viongozi wote / Every leader</option>'
        + (d.leaders||[]).map(function(x){
            return '<option value="'+esc(x.name)+'"'+(S.args.leader===x.name?' selected':'')+'>'
              + esc(x.name) + ' \u00B7 ' + esc(x.position) + ' \u00B7 ' + x.teams + ' timu</option>'; }).join('')
        + '</select>'
        + '<select data-arg="team"><option value="">Timu zote / All teams</option>'
        + (d.teams||[]).map(function(x){
            return '<option value="'+esc(x.team)+'"'+(S.args.team===x.team?' selected':'')+'>'+esc(x.team)+'</option>'; }).join('')
        + '</select>'
        /* BY USER: their teams, and everybody on them. Not that one person -- "how is Juma's
           patch doing" is meaningless without the officers beside him.

           A SEARCH, NOT A DROPDOWN OF EVERYBODY. A list of every user who made a call is a
           long list on a big company, and it is sent whole to the browser to be scrolled. The
           box below asks the database for the two or three people whose name or number matches
           what is typed, and shows enough to tell them apart -- name, number, team. */
        + '<span style="position:relative;display:inline-block">'
        + '<input id="ofFind" placeholder="Tafuta afisa: jina au namba / officer name or number"'
        + ' value="' + esc(S.args.user || '') + '" style="min-width:260px">'
        + '<div id="ofHits" class="card" style="display:none;position:absolute;z-index:30;left:0;top:100%;'
        + 'margin-top:4px;min-width:300px;max-height:280px;overflow:auto"></div></span>'
        + (S.args.user ? ' <button class="btn sm ghost" id="ofClear">\u2715 Ondoa / Clear</button>' : '')
        + (d.leader ? '<span class="chip ok" style="margin-left:8px">' + esc(d.leader) + ' \u00B7 '
            + (d.scope === 'ALL' ? 'timu zote' : (d.scope||[]).length + ' timu') + '</span>' : '')
        + (d.user ? '<span class="chip ok" style="margin-left:8px">' + esc(d.user) + ' \u00B7 '
            + (d.userTeams||[]).length + ' timu \u00B7 na wenzake / with their teams\u2019 users</span>' : ''))
      // The backend already computed all five of v1's breakdowns; only the officer table was
      // ever shown, so category, outcome, team and per-day were computed and thrown away.
      // Category and outcome answer different questions and carry different columns, so they
      // are two boards side by side rather than one shared shape.
      + '<div class="pair">'
      + board('clCat','Kwa aina / By category', 'portfolio numbers by their list: talked to, dials, share reached', catRows,
          [col('category','Category'), col('calls','Calls','num'), col('dials','Majaribio','num'), col('duration','Talk time','dur'),
           {key:'reach', label:'Reached %', kind:'pct', from:['calls','rung']}],
          sumRow(catRows, ['calls','dials','duration','rung']))
      /* Outcomes belong to DIALS, not calls: the same number can be missed four times and
         reached once, so this board counts attempts and says so in its heading. */
      + board('clOut','Kwa matokeo / By outcome', 'every dial to a portfolio number: CONNECTED was spoken on, NO ANSWER only rang or ended at once', outRows,
          [col('outcome','Outcome'), col('dials','Majaribio','num'), col('duration','Talk time','dur')],
          sumRow(outRows, ['dials','duration']))
      + '</div>'
      + board('clTeam','Kwa timu / By team', 'customers talked to and portfolio dials; Portfolio and Non-portfolio are numbers rung', teamRows,
          /* The team's MANAGER where the branch stood ("replace the branch column with manager name", the owner, 1 Dec 2026): the name Teams & Staff holds
             for the team, blank where it names nobody. The server still sends the branch; this table no longer draws it. */
          [col('manager','Manager'), col('team','Team'), col('calls','Calls','num'), col('dials','Majaribio','num'), col('duration','Talk time','dur'),
           {key:'portfolio', label:'Portfolio', kind:'num', cls:function(){ return 'good'; }},
           col('nonPortfolio','Non-portfolio','num'),
           {key:'ratio', label:'Portfolio %', kind:'pct', get:function(r){ return Math.round((r.ratio||0)*1000)/10; }}],
          sumRow(teamRows, ['calls','dials','duration','portfolio','nonPortfolio']))
      /* THE DAY-BY-OFFICER BOARD AND THE FULL OFFICER LIST ARE GONE FROM HERE.

           "having the whole list on font end is tooo long"

         Both were the same page answering a question nobody asked it: every officer times every
         day, and then every officer again. On three hundred handsets that is thousands of rows
         drawn so somebody can look for one person in them. The summaries above answer "how is
         the company doing"; a NAME answers "how is this person doing", and searching for a name
         is the thing the screen was missing.

         The officer table still exists -- it appears the moment a person is chosen, showing
         their patch. Empty until then, so the page opens short. */
      + (d.user ? '' : '<div class="card"><div class="card-h">Tafuta afisa / Find an officer</div>'
          + '<div class="cleanbox"><div class="note" style="display:block">Andika jina au namba ya afisa hapo juu '
          + 'ili kuona ripoti yake. / Type an officer\u2019s name or number in the box above to see their report. '
          + 'Muhtasari wa kampuni nzima upo hapo juu. / The company-wide summary is above.</div></div></div>');
    /* The officer table is the person's own report, so it is drawn only when there is a person.
       Before that the page is the summaries and the search, and nothing else. */
    // Calls, Majaribio, Expected and Defaulter are Ripoti's own figures: customers talked to (by list) and every dial to a portfolio number.
    S.rows = d.user ? d.users.map(function(u){
      return Object.assign({}, u, { calls: u.pfCalls, dials: u.pfDials, expected: u.pfExpected, defaulter: u.pfDefaulter, reach: reach_(u.pfCalls, u.portfolio) }); }) : [];
    S.cols = [col('name','Officer'), col('branch','Branch'), col('team','Team'), col('position','Position'), col('calls','Calls','num'),
      col('dials','Majaribio','num'), col('duration','Talk time','dur'), col('otherDuration','Other talk','dur'),
      {key:'portfolio', label:'Portfolio', kind:'num', cls:function(){ return 'good'; }},
      col('nonPortfolio','Non-portfolio','num'),
      {key:'ratio', label:'Portfolio %', kind:'pct', get:function(r){ return Math.round((r.ratio||0)*1000)/10; }},
      col('expected','Expected','num'), col('defaulter','Defaulter','num'),
      {key:'reach', label:'Reached %', kind:'pct', from:['calls','portfolio']},
      col('uniqCustomers','Customers rung','num'), col('days','Days','num')];
    ONROW = null;
    S.foot = (t.pfCalls == null ? '\u2014' : money(t.pfCalls)) + ' calls (' + money(t.pfDials) + ' majaribio) · ' + fmtDur(t.duration) + ' portfolio talk time · '
      + money(t.portfolio) + ' portfolio numbers rung (' + Math.round(100*(t.ratio||0)) + '%)';
  });
};

/* Credit Analysts. The analyst is judged on their COUNT 1–6 book — defaulters who have paid
   fewer than 6 of 12 and are therefore still winnable — plus sales. The scorecard is the
   ranking; the portfolio under it is the call list. */
VIEWS.credit = function(){
  return srv('credit').then(function(d){
    var t = d.totals;
    HEAD = '<div class="kpis">'
      + kpi('Count 1–6 defaulters', money(t.cnt), 'paid 0–'+d.threshold+' of 12 (not past the 6th)')
      + kpi('Success (1–6)', pct(t.success), money(t.cleared + t.reduced)+' cleared/reduced · '+money(t.bad)+' bad', 'good')
      + kpi('Sales', money(t.sales), pct(t.salesPct)+' of target', (t.salesPct>=100?'good':''))
      + kpi('Overall', pct(t.overall), 'success & sales averaged — this ranks the analyst')
      + kpi('Below average', money(d.rows.filter(function(r){ return r.below; }).length),
            'under '+pct(d.avgOverall)+' overall', 'warnc')
      + '</div>'
      + ((!d.hasInitial || !d.hasCurrent)
          ? '<div class="note">Pakia <b>Defaulters Initial</b> na <b>Current Defaulters</b> ili kupima cleared / reduced / bad / static.'
            + ' / Both uploads are needed to measure the four states.</div>'
          : (d.usedMondayBaseline ? '' :
             '<div class="note">Monday’s baseline haijapakiwa — inatumia orodha ya leo. / Monday’s initial deck is not uploaded yet, so today’s is standing in as the baseline.</div>'))
      + board('crPerf','Ufanisi wa wachambuzi / Analyst performance',
          d.analystCount+' analysts · Init 1–6 = the baseline deck, Now 1–6 = still defaulting today', d.rows,
          [col('analyst','Analyst'), col('teams','Teams','num'), col('cnt','Init 1–6','num'), col('cntCur','Now 1–6','num'),
           {key:'cleared', label:'Cleared', kind:'num', cls:function(){ return 'good'; }},
           {key:'reduced', label:'Reduced', kind:'num', cls:function(){ return 'good'; }},
           {key:'stat', label:'Static', kind:'num'},
           {key:'bad', label:'Bad', kind:'num', cls:function(){ return 'bad'; }},
           col('success','Success %','pct'), col('recovered','Recovered','money'),
           col('sales','Sales','money'), col('salesPct','Sales %','pct'),
           {key:'overall', label:'Overall %', kind:'pct', cls:function(r){ return r.below?'bad':'good'; }}],
          {analyst:'', teams:'', cnt:t.cnt, cntCur:t.cntCur, cleared:t.cleared, reduced:t.reduced,
           stat:t.stat, bad:t.bad, success:t.success, recovered:t.recovered, sales:t.sales,
           salesPct:t.salesPct, overall:t.overall})
      + bar('<label style="font-size:12px;color:var(--mut)">Analyst</label>'
        + '<select data-filter="analyst"><option value="">All analysts</option>'
        + (d.analysts||[]).map(function(a){
            return '<option'+(S.filters.analyst===a?' selected':'')+'>'+esc(a)+'</option>'; }).join('') + '</select>'
        + '<select data-filter="state"><option value="">All states</option>'
        + ['Cleared','Reduced','Static','Bad'].map(function(s){
            return '<option'+(S.filters.state===s?' selected':'')+'>'+s+'</option>'; }).join('') + '</select>'
        + '<span class="chip">Count 1–6 portfolio · '+money(d.portfolio.length)+' customers</span>');
    S.rows = d.portfolio;
    /* The guarantor and their number: this is a list for RINGING PEOPLE, and the number you
       ring when the customer does not answer was the one column not on it. */
    S.cols = [col('ref','REF#'), col('full_name','Customer'), col('branch','Branch'), col('team','Team'), col('analyst','Analyst'),
      {key:'contact', label:'Contact', kind:'tel'},
      col('guarantor_name','Guarantor'),
      {key:'guarantor_contact', label:'G. Contact', kind:'tel'},
      {key:'paid', label:'Paid', kind:'num', get:function(r){ return (r.paid||0)+'/12'; }},
      col('initArr','Init arrears','money'), col('curArr','Current','money'),
      {key:'recovered', label:'Recovered', kind:'money', cls:function(r){ return r.recovered>0?'good':''; }},
      {key:'state', label:'State', kind:'chip', chip:function(r){
        return (r.state==='Cleared'||r.state==='Reduced') ? 'ok' : (r.state==='Static' ? 'warn' : 'bad'); }}];
    ONROW = openFollowup;
    S.foot = 'Count 1–6: '+money(d.portfolio.length)+' · Overall: '+pct(t.overall)
      + ' · average '+pct(d.avgOverall);
  });
};

/* =====================================================================================
   CREDIT INFO -- the stats pane behind the download page's CREDIT INFO REPORT.

   The same server answer the workbook is built from: the whole current defaulter book with
   each customer's credit standing, the four states, and who answers for them. This screen
   shows what the file adds up to -- by state, by analyst, by branch -- and keeps the rows
   themselves underneath, searchable and exportable, so a question about one customer does not
   need a download to answer.

   "have its stats info nav pane in the system"
   ===================================================================================== */
VIEWS.creditinfo = function(){
  return srv('creditInfo').then(function(d){
    var s = d.stats || {}, t = s.totals || {};
    HEAD = '<div class="kpis">'
      + kpi('Wateja / Customers', money(t.customers), 'kitabu cha sasa / the current deck'
            + (d.asOf ? ' · ' + esc(d.asOf) : ''))
      + kpi('Count 1–6', money(s.c16), 'hawajavuka nusu / not past the 6th of 12')
      + kpi('Deni la sasa / Current', money(t.curArr),
            'msingi / baseline TZS ' + money(t.initArr), t.curArr < t.initArr ? 'good' : '')
      + kpi('Kilichorejeshwa / Recovered', money(t.recovered), 'tangu msingi / since the baseline', 'good')
      + kpi('Success %', pct(t.success), money(t.cleared) + ' cleared · ' + money(t.reduced) + ' reduced · '
            + money(t.bad) + ' bad', 'good')
      + '</div>'
      /* WHICH BASELINE THIS IS MEASURED FROM. "Recovered since Monday" and "recovered since
         some Thursday" are different sentences, and the screen must not print the first while
         meaning the second. */
      + (!d.hasCurrent
          ? '<div class="note bad">Kitabu cha wadaiwa (Current Defaulters) hakijapakiwa bado.'
            + ' / The current defaulter deck has not been uploaded yet — there is nothing to report on.</div>'
          : (d.usedMondayBaseline
              ? '<div class="note">Msingi / baseline: <b>Jumatatu ' + esc(d.baselineDate || '') + '</b>.</div>'
              : '<div class="note">Kitabu cha Jumatatu hakijapakiwa — msingi ni cha <b>'
                + esc(d.baselineDate || '—') + '</b>. / Monday’s initial deck is not uploaded, so'
                + ' the latest one is standing in as the baseline.</div>'))
      + '<div class="note">Faili kamili linapakuliwa kwenye ukurasa wa kupakia: <b>Pakua CREDIT INFO</b>.'
      + ' / The full workbook downloads from the Upload page under <b>Credit info report</b> — it is'
      + ' this same answer, so the sheet and this screen always agree.</div>'
      + board('ciState', 'Hali / State', 'wateja, deni la sasa na kilichorejeshwa kwa kila hali',
          s.byState || [],
          [{key:'state', label:'Hali / State', kind:'chip', chip:function(r){
              return (r.state==='Cleared'||r.state==='Reduced') ? 'ok' : (r.state==='Static' ? 'warn' : 'bad'); }},
           col('customers','Wateja','num'), col('curArr','Deni la sasa','money'),
           {key:'recovered', label:'Kilichorejeshwa', kind:'money', cls:function(r){ return r.recovered>0?'good':''; }}])
      + board('ciAnalyst', 'Kwa mchambuzi / By analyst',
          money((s.byAnalyst||[]).length) + ' wachambuzi / analysts', s.byAnalyst || [],
          [{key:'analyst', label:'Mchambuzi / Analyst', cls:function(r){ return r.analyst==='(—)'?'bad':''; }},
           col('customers','Wateja','num'), col('initArr','Msingi','money'), col('curArr','Deni la sasa','money'),
           {key:'recovered', label:'Kilichorejeshwa', kind:'money', cls:function(r){ return r.recovered>0?'good':''; }},
           {key:'cleared', label:'Cleared', kind:'num', cls:function(){ return 'good'; }},
           {key:'reduced', label:'Reduced', kind:'num', cls:function(){ return 'good'; }},
           col('stat','Static','num'),
           {key:'bad', label:'Bad', kind:'num', cls:function(r){ return r.bad>0?'bad':''; }},
           col('success','Success %','pct')])
      + board('ciBranch', 'Kwa tawi / By branch', 'wapi deni lilipo / where the book sits',
          s.byBranch || [],
          [col('branch','Branch'), col('customers','Wateja','num'), col('curArr','Deni la sasa','money'),
           {key:'recovered', label:'Kilichorejeshwa', kind:'money', cls:function(r){ return r.recovered>0?'good':''; }},
           col('success','Success %','pct')]);
    /* The rows the file carries, in the file's own order (biggest debt first), behind the
       ordinary search / Excel / CSV the rest of the system uses. */
    S.rows = d.rows || [];
    S.cols = [col('ref','REF#'), col('full_name','Mteja / Customer'), col('branch','Branch'),
      col('team','Timu / Team'), col('analyst','Mchambuzi / Analyst'),
      {key:'contact', label:'Namba / Contact', kind:'tel'},
      col('guarantor_name','Mdhamini / Guarantor'),
      {key:'guarantor_contact', label:'Namba ya mdhamini', kind:'tel'},
      {key:'paid', label:'Paid', kind:'num', get:function(r){ return (r.paid||0)+'/12'; }},
      col('days','Siku','num'), col('status','Hadhi / Status'),
      col('initArr','Msingi','money'), col('curArr','Deni la sasa','money'),
      {key:'recovered', label:'Kilichorejeshwa', kind:'money', cls:function(r){ return r.recovered>0?'good':''; }},
      {key:'state', label:'Hali / State', kind:'chip', chip:function(r){
        return (r.state==='Cleared'||r.state==='Reduced') ? 'ok' : (r.state==='Static' ? 'warn' : 'bad'); }},
      col('balance','Salio','money'), col('principal','Mkopo','money'), col('disb_date','Tarehe ya mkopo','date')];
    ONROW = openFollowup;
    S.foot = money(d.count) + ' wateja / customers · Count 1–6: ' + money(s.c16);
  });
};

/* MODULE: bonusplan -- this screen lives in public/mod/bonusplan.js and loads when its tab opens (modLoad_). */

VIEWS.perf = function(){
  var a = S.args || {};
  var period = a.period || 'week';
  return srv('perfHistory', { period: period, metric: a.metric || '', scope: a.scope || '' }).then(function(d){
    /* THE BEST IS A PERCENTAGE, NOT A PURSE. "Positions and performance at best of record
       should show be perfomance % and not amounts" -- the amount crowned whoever held the
       biggest book; the percentage crowns whoever did most with theirs. The shillings ride
       along underneath as context, never as the headline. */
    var best = function(scope, metric){
      var top = (d.rows||[]).filter(function(r){ return r.scope===scope && r.metric===metric; })[0];
      return top ? ((top.pct != null ? pct(top.pct) : 'TZS ' + money(top.value)) + ' · ' + top.name) : '—';
    };
    var bestSub = function(scope, metric){
      var top = (d.rows||[]).filter(function(r){ return r.scope===scope && r.metric===metric; })[0];
      // In the month and year views the cards say which one they speak of: the newest period of one metric need not be another's.
      return top ? ('TZS ' + money(top.value) + (top.basis ? ' / ' + money(top.basis) : '') + (d.books ? ' · ' + String(top.period_start).slice(0, period === 'year' ? 4 : 7) : '')) : 'best leader, newest period';
    };
    // The month and the year come added up from the books, the Annual report's figures; the week is what was recorded at the time (handbook Part 310).
    var books = !!d.books;
    HEAD = '<div class="kpis">'
      + kpi('Rekodi / Records', money(d.count), d.available ? (d.periods||[]).length + ' periods' : 'not set up yet')
      + kpi('Sales %', best('leader','sales'), bestSub('leader','sales'))
      + kpi('Collection %', best('leader','collection'), bestSub('leader','collection'), 'good')
      + kpi('Recovery %', best('leader','recovery'), bestSub('leader','recovery'), 'good')
      + '</div>'
      + (d.note ? '<div class="note bad">' + esc(d.note) + '</div>' : '')
      + '<div class="note" style="display:block">' + (books
        ? 'Majina ni ya aliyeshika timu mwishoni mwa kila mwezi (mwezi unaoendelea: sasa). Ukibadilisha viongozi, miezi iliyopita haibadiliki.<br>'
          + '<i>The names are who held each team at the end of each month (the running month: now). Reassign a leader and the finished months do not move.</i>'
        : 'Majina hapa ni ya WAKATI ULE. Ukibadilisha viongozi kesho, '
          + 'rekodi za nyuma hazibadiliki.<br><i>The names here are as they were AT THE TIME. Reassign a leader '
          + 'tomorrow and every live board re-points with them — these records do not, which is the only thing '
          + 'that makes a year of them worth keeping.</i>') + '</div>'
      + bar('<span class="pills" style="margin:0">' + ['week','month','year'].map(function(p){
          return '<button class="pill'+(p===period?' on':'')+'" data-arg="period" data-val="'+p+'">'
            + (p==='week'?'Wiki / Weekly':p==='month'?'Mwezi / Monthly':'Mwaka / Yearly') + '</button>'; }).join('') + '</span>'
        + '<select data-filter="metric" style="margin-left:auto"><option value="">Vyote / All three</option>'
        + ['sales','collection','recovery'].map(function(m){
            return '<option'+(S.filters.metric===m?' selected':'')+'>'+m+'</option>'; }).join('') + '</select>'
        + '<select data-filter="scope"><option value="">Timu na viongozi / Teams and leaders</option>'
        + ['team','leader'].map(function(x){
            return '<option'+(S.filters.scope===x?' selected':'')+'>'+x+'</option>'; }).join('') + '</select>');
    S.rows = d.rows || [];
    S.cols = [col('period_start','Period','date'),
      {key:'metric', label:'Metric', kind:'chip', chip:function(r){
        return r.metric==='recovery'?'ok':(r.metric==='sales'?'warn':'mut'); }},
      {key:'scope', label:'Team or leader', kind:'chip', chip:function(r){ return r.scope==='leader'?'ok':'mut'; }},
      col('name','Name'), col('position','Position then'),
      // The percentage is the record; the amounts explain it. Order says so. A ranking is not added up: a team's shillings are its leader's too.
      {key:'pct', label:'Perf %', kind:'pct', total:false},
      {key:'value', label:'Value', kind:'money', total:false}, {key:'basis', label:'Out of', kind:'money', total:false}]
      .concat(books ? [] : [col('recorded_at','Recorded','dt')]);
    S.foot = books
      ? 'Imejumlishwa kutoka vitabuni, kama Ripoti ya Mwaka; mwaka ni wastani wa asilimia za miezi yake. / Added up from the books, as the Annual report; a year\'s % is the average of its months.'
      : 'Imehifadhiwa na ripoti ya wiki; wiki iliyopita inajihifadhi yenyewe. / Written by the weekly report; last week saves itself.';
  });
};

/* THE AUDIT LOG IS BROWSED BY ROLE FIRST, THEN BY THE PEOPLE OF THAT ROLE (handbook Part 245; ledger A112).

     "Auditlog tab shouldn't sort by users but roles, which next my continue to users in it" -- the owner, 19 Dec 2026.

   The screen had one list of every person who had done anything in the window. It has the ROLES first now, each with the number of acts behind
   it, and the person box follows the role the way the Expected Defaulters' person box follows its role box (xdSyncLeaders_): with a role chosen
   it lists that role's people only, and a person who is not of the role just chosen is cleared, never left over an empty table; with no role
   chosen the same people stand under their roles. A role is read the way the Access codes sorter reads one (Part 191): blanks run together, any
   case, a blank role named. The role is a filter on the rows the server already answered (r.actor_role_g, made here), so nothing is asked of the
   server and no row is rebuilt. "Panga kwa cheo / Arrange by role" stands the rows role by role and then person with the core's own two-level sort
   (inside a person the order the server sent them in is kept: newest first). The log is NOT re-ordered unless the reader asks: it opens newest
   first, as it always did. When the role changes the head is made again from the last answer (AU_D_) and the remembered screen is told, so a
   repaint, a keystroke in the search box or a return to the tab keeps the choice. */
var AU_NOROLE_ = '(hakuna cheo / no role)';
var AU_D_ = null;
function auRoleKey_(role){
  var s = String(role == null ? '' : role).replace(/\s+/g, ' ').trim().toUpperCase();
  return s || AU_NOROLE_;
}
/* The roles the rows carry and the people under each: [{ role, n, people: [{ name, n }] }], the roles A to Z (the named blank one sorts first, as in the
   Access codes sorter), the people A to Z. The maps have no prototype: a person called "constructor" is a person like any other. */
function auGroups_(rows){
  var by = Object.create(null), order = [];
  (rows || []).forEach(function(r){
    var k = auRoleKey_(r.actor_role), g = by[k];
    if (!g) { g = by[k] = { role: k, n: 0, who: Object.create(null) }; order.push(g); }
    g.n++;
    var w = String(r.actor_name == null ? '' : r.actor_name).trim();
    if (w) g.who[w] = (g.who[w] || 0) + 1;
  });
  order.sort(function(a, b){ return a.role < b.role ? -1 : a.role > b.role ? 1 : 0; });
  return order.map(function(g){
    return { role: g.role, n: g.n, people: Object.keys(g.who).sort(function(a, b){
      var x = a.toUpperCase(), y = b.toUpperCase();
      return x < y ? -1 : x > y ? 1 : (a < b ? -1 : a > b ? 1 : 0);
    }).map(function(w){ return { name: w, n: g.who[w] }; }) };
  });
}
/* Is this person among the people of this role (any role when none is given)? */
function auHas_(groups, role, name){
  return groups.some(function(g){
    return (!role || g.role === role) && g.people.some(function(p){ return p.name === name; });
  });
}
/* A role or a person the window no longer holds is cleared, never left over an empty table (a screen drawn again for other dates comes back with
   the boxes it had). */
function auClamp_(groups){
  var f = S.filters;
  if (f.actor_role_g && !groups.some(function(g){ return g.role === f.actor_role_g; })) f.actor_role_g = '';
  if (f.actor_name && !auHas_(groups, f.actor_role_g, f.actor_name)) f.actor_name = '';
}
/* The totals row the core adds under a table is not an act: it has no time and no action, so the two columns that are worked out from a row (the role,
   the result) read blank on it, not "no role" and a red REFUSED. */
function auIsAct_(r){ return r.at != null || r.action != null; }
function auRoleBox_(groups){
  var want = S.filters.actor_role_g || '';
  return '<select id="auRole" title="Cheo / Role" aria-label="Cheo / Role" onchange="auRolePick_(this.value)">'
    + '<option value="">Vyeo vyote / Every role</option>'
    + groups.map(function(g){
        return '<option value="' + esc(g.role) + '"' + (g.role === want ? ' selected' : '') + '>' + esc(g.role) + ' (' + g.n + ')</option>'; }).join('')
    + '</select>';
}
/* The person box: the people of the chosen role, or, with no role chosen, every person under the role they acted as. A person who acted as two
   roles stands under both and is marked once. */
function auPersonOptions_(groups){
  var f = S.filters, role = f.actor_role_g || '', marked = false;
  function one(p){
    var on = !marked && f.actor_name === p.name;
    if (on) marked = true;
    return '<option value="' + esc(p.name) + '"' + (on ? ' selected' : '') + '>' + esc(p.name) + '</option>';
  }
  var out = '<option value="">Kila mtu / Everyone</option>';
  if (role) {
    groups.forEach(function(g){ if (g.role === role) out += g.people.map(one).join(''); });
    return out;
  }
  groups.forEach(function(g){
    if (g.people.length) out += '<optgroup label="' + esc(g.role) + '">' + g.people.map(one).join('') + '</optgroup>';
  });
  return out;
}
function auHead_(d){
  var a = S.args || {}, rows = d.rows || [], groups = auGroups_(rows);
  var bad = rows.filter(function(r){ return !r.ok; }).length;
  return '<div class="kpis">'
    + kpi('Matendo / Actions', money(d.count), d.available ? 'opens newest first' : 'not set up yet')
    + kpi('Yaliyoshindwa / Refused', money(bad), 'attempts that were blocked or failed', bad?'bad':'good')
    + kpi('Watu / People', money((d.actors||[]).length))
    + kpi('Vyeo / Roles', money(groups.length))
    + '</div>'
    + (d.available ? '' : '<div class="note bad">' + esc(d.note) + '</div>')
    + bar('<input type="date" data-arg="from" value="'+esc(a.from||'')+'">'
      + '<input type="date" data-arg="to" value="'+esc(a.to||'')+'">'
      + '<select data-filter="action"><option value="">Matendo yote / Every action</option>'
      + (d.actions||[]).map(function(x){
          return '<option'+(S.filters.action===x?' selected':'')+'>'+esc(x)+'</option>'; }).join('') + '</select>'
      + auRoleBox_(groups)
      + '<select data-filter="actor_name" title="Mtu / Person" aria-label="Mtu / Person">' + auPersonOptions_(groups) + '</select>'
      + '<button class="btn sm ghost" type="button" onclick="auByRole_()">Panga kwa cheo / Arrange by role</button>');
}
/* A role is picked. It narrows the rows through the core's own filter (a data-filter box narrows on the row property of its name), the person box
   is made again from the people of that role, and the head is put in the remembered screen too: what the reader chose is what a return finds. */
function auRolePick_(v){
  var f = S.filters;
  f.actor_role_g = v || '';
  if (f.actor_name && f.actor_role_g && !auHas_(auGroups_(S.rows || []), f.actor_role_g, f.actor_name)) f.actor_name = '';
  if (AU_D_) HEAD = auHead_(AU_D_);
  var snap = (typeof VC === 'object' && VC && VC.store) ? VC.store[VC.key] : null;
  if (snap) { snap.head = HEAD; snap.filters = JSON.parse(JSON.stringify(S.filters)); }
  paint(true);
  var box = document.getElementById('auRole');
  if (box) box.focus();
}
function auByRole_(){
  S.sort = 'actor_role'; S.asc = true; S.sort2 = 'actor_name'; S.asc2 = true;
  paint(true);
}

VIEWS.audit = function(){
  var a = S.args || {};
  /* First open shows TODAY's acts, not the whole history -- the question this screen usually
     answers is "what just happened", and 300 rows of last week buries it. Only truly unset
     dates get the default: a field the reader has cleared on purpose (undefined vs '') stays
     cleared, so the full log is still one erase away. */
  if (a.from === undefined && a.to === undefined) { a.from = today(); a.to = today(); S.args = a; }
  return srv('auditLog', { limit: 300, actor: a.actor || '', action: a.action || '',
                           from: a.from || '', to: a.to || '' }).then(function(d){
    (d.rows || []).forEach(function(r){ r.actor_role_g = auRoleKey_(r.actor_role); });
    AU_D_ = d;
    auClamp_(auGroups_(d.rows));
    HEAD = auHead_(d);
    S.rows = d.rows || [];
    /* The Role column reads the role the way the box does (r.actor_role_g: blanks run together, any case, a blank one named), so that the rows, the box and
       "Arrange by role" agree on what a role is: sorted on the stored text a role typed with a leading blank would stand away from the same role without one. */
    S.cols = [col('at','When','dt'), col('actor_name','Who'),
      {key:'actor_role', label:'Role', kind:'text', get:function(r){ return auIsAct_(r) ? (r.actor_role_g || auRoleKey_(r.actor_role)) : ''; }},
      col('action','Action'),
      {key:'ok', label:'Result', kind:'chip', chip:function(r){ return r.ok?'ok':'bad'; },
       get:function(r){ return !auIsAct_(r) ? '' : (r.ok ? 'OK' : 'REFUSED'); }},
      col('team','Team'), col('ref','REF'), col('subject','What'),
      col('error','Why not'), col('ms','ms','num')];
    S.foot = 'Kumbukumbu haihifadhi maudhui — majina, namba na maoni hayamo. '
      + '/ The log records the act, not the data: no amounts, no phone numbers, no comment text.'
      // A code is a password: only a full admin is handed the access codes in the log (handbook Part 207). Everybody else is told that they are hidden.
      + (d.codesHidden ? ' Misimbo ya kuingia imefichwa kwenye kumbukumbu hii. / Access codes are hidden in this log.' : '');
  });
};

/* "put their live location link on their rows in settings nav system view not call view" --
   officers signed into the ordinary HOPE Calls app (no lock app needed, see officerBeat).
   Reached from a button on Settings; a real page of its own rather than a table squeezed onto
   an already-busy screen. */
VIEWS.officerloc = function(){
  return srv('officerLocationsList').then(function(d){
    var rows = (d.rows || []).slice().sort(function(a, b){
      return String(b.last_loc_at || '').localeCompare(String(a.last_loc_at || ''));
    });
    /* LOST PHONES FIRST (api/_lib/lost-phone.js; handbook Part 181): "I want to still receive update of that user whenever it pings /reads".
       A code or a handset an admin marked lost opens nothing and goes on being heard: where it is, when the position was taken, and for a code
       when it last asked for anything, what it asked and from which network address. Shown even before it has reported a position. */
    var lost = rows.filter(function(r){ return r.lost; });
    var located = rows.filter(function(r){ return r.last_lat != null && r.last_lng != null; });
    var calls = located.filter(function(r){ return r.source === 'calls'; }).length;
    /* THE LOST BUTTON IS ON THIS LIST (phoneLostRow; handbook Part 183): "this list of locations should be the one to have a lost button".
       A row carries what its press sends back (a code's keyed id, or a handset's id) only for somebody who may press; the page decides nothing
       else. The rows are kept so that a button names its row by its place in them: no id is written into the page's markup. */
    OL_ROWS_ = located; OL_CAN_LOST_ = d.canLost === true;
    /* THE SCREEN SAYS HOW MUCH IT CANNOT SEE: the officers who synced HOPE Calls this week, beside
       the ones that have reported a position. A list that looks complete and is not is how an
       officer ran off with 567k and nobody could be found. */
    HEAD = '<div class="kpis">' + (lost.length ? kpi('Simu zilizopotea / Lost phones', money(lost.length)) : '') + kpi('Wenye mahali / Reporting', money(located.length))
      + kpi('HOPE Calls zenye mahali / Call-app officers located', money(calls))
      + (d.callUsers7d != null ? kpi('Maafisa wa HOPE Calls wiki hii / Call-app officers, 7 days', money(d.callUsers7d)) : '') + '</div>'
      + (d.callsReady === false
        ? '<div class="note bad">Maafisa wa HOPE Calls hawajaanza kuripoti: endesha db/RUN-ME-2026-10-17-call-locations.sql kwenye Supabase. / '
          + 'Call-app officers cannot report yet: run db/RUN-ME-2026-10-17-call-locations.sql in Supabase. Until then this list is portal codes only.</div>'
        : '')
      + olLostCard_(lost)
      + '<div class="card"><div class="card-h">Mahali walipo maafisa / Officer locations'
      + '<span class="sub">Ramani inafunguliwa kwenye kivinjari / Maps opens in the browser</span></div>'
      + (!located.length
        ? '<div class="note">Hakuna aliyeripoti mahali bado. Inahitaji ruhusa ya location ikiwa imeruhusiwa kwenye simu, na programu ifunguliwe. / '
          + 'Nobody has reported a position yet. It needs location permission granted on the phone, and the app to have been opened.</div>'
        /* "am not seeing location link at locations" -- it was there, as the LAST of six
           columns, in a table with no scroll box: on a phone that column sat past the right
           edge, clipped. The link is now the officer's own name in the FIRST column, so it
           is on screen whatever the width, and the table scrolls like every other one here.
           With three hundred rows the list also has a search box: a name, a team or a number. */
        : '<div class="fld" style="margin:8px 14px"><input id="olQ" placeholder="Tafuta jina, timu au namba / Search name, team or number" '
          + 'oninput="olFilter_(this.value)" autocomplete="off"></div>'
          + '<div class="scroll"><table id="olTable"><thead><tr><th>Jina / Name (bonyeza = ramani / tap = map)</th><th>Chanzo / Source</th><th>Wadhifa / Role</th>'
          + '<th>Simu / Phone</th><th>Usahihi / Accuracy</th><th>Ilipimwa / Fix taken</th><th>Ilisawazisha / Last sync</th><th>Timu / Team</th></tr></thead><tbody>'
          + located.map(function(r, i){
              var teams = r.lost ? '\u2014' : ((r.teams || []).join(', ') || 'zote / all');
              var mapUrl = olMapUrl_(r);
              return '<tr><td><a href="' + esc(mapUrl) + '" target="_blank" rel="noopener" class="btn sm ghost">📍 ' + esc(r.name) + '</a>' + olLostBtn_(r, i) + '</td>'
                + '<td>' + (r.source === 'calls' ? 'HOPE Calls' : 'HOPE PMO') + '</td>'
                + '<td>' + (r.lost ? '<span class="chip bad">Simu imepotea / Lost phone</span>' : esc(r.role)) + '</td>'
                + '<td>' + esc(r.phone || '—') + '</td>'
                + '<td>' + (r.last_loc_acc != null ? '±' + esc(r.last_loc_acc) + 'm' : '—') + '</td>'
                + '<td>' + esc(devAgo_(r.last_loc_at)) + '</td>'
                + '<td>' + (r.last_sync ? esc(devAgo_(r.last_sync)) : '—') + '</td>'
                + '<td>' + esc(teams) + '</td></tr>';     // a leader's code can hold twenty teams: the list stands LAST (handbook Part 326)
            }).join('')
          + '</tbody></table></div>')
      + '</div>';
    S.rows = []; S.cols = null;
    ONROW = null;
  });
};
function olMapUrl_(r){ return 'https://www.google.com/maps?q=' + encodeURIComponent(r.last_lat) + ',' + encodeURIComponent(r.last_lng); }
/* THE LOST BUTTON ON A ROW OF THE LIST (phoneLostRow; api/_lib/lost-phone.js; handbook Part 183).
     "Then I think this list of locations should be the one to have a \"lost\" button" -- the owner, 30 Nov 2026
   The same one press as on the access code's own form (Part 181), from the place an admin is looking when a phone is gone. Drawn only for a row
   the server says may be pressed: a code's row carries `rid` (a keyed id: this list holds no access code), a HOPE Calls handset its `id` and
   `leader` (sent only while a phone is signed in on the row). A row that is already a lost phone's has none, a row with no phone on it has
   none, and a view-only code is sent none. The press opens a form first; nothing happens on one tap. */
var OL_ROWS_ = [], OL_CAN_LOST_ = false;
function olCanLost_(r){ return !!(OL_CAN_LOST_ && r && !r.lost && (r.source === 'calls' ? (r.id && typeof r.leader === 'boolean') : r.rid)); }
function olLostBtn_(r, i){
  return olCanLost_(r)
    ? ' <button type="button" class="btn sm ghost ollost" style="color:var(--bad);border-color:var(--badline)" onclick="olLost_(' + Number(i) + ')">Imepotea / Lost</button>'
    : '';
}
function olLost_(i){
  var r = OL_ROWS_[i];
  if (!olCanLost_(r)) return;
  var isCall = r.source === 'calls';
  var hasCode = !isCall || r.leader === true;          // an access code is behind this row: the person can be given a new one
  var what = !isCall
    ? '1. Msimbo wake hautafungua ukurasa wowote, lakini utaendelea kupokea mahali simu ilipo na kila inapouliza kitu.'
      + '<br>2. Simu yake ya HOPE Calls haitaona mteja yeyote, na itaendelea kuripoti.'
      + '<br>3. Mhusika anapata msimbo mpya wenye wadhifa na timu zake zile zile.'
      + '<br><br>1. Their code opens no screen, and goes on receiving where the phone is and every time it asks for anything.'
      + '<br>2. Their HOPE Calls handset sees no customer, and goes on reporting.'
      + '<br>3. The person gets a new code with the same role and teams.'
    : (hasCode
      ? '1. Simu hii ya HOPE Calls haitaona mteja yeyote, na itaendelea kuripoti mahali ilipo.'
        + '<br>2. Ni simu ya kiongozi: msimbo wake wa kuingia nao hautafungua chochote na utaendelea kusikilizwa, ikiwa msimbo mmoja tu una jina hili.'
        + '<br>3. Mhusika anapata msimbo mpya ukiuandika hapa chini.'
        + '<br><br>1. This HOPE Calls handset sees no customer, and goes on reporting where it is.'
        + '<br>2. It is a leader\'s phone: their access code opens nothing too and is still listened to, when exactly one code carries this name.'
        + '<br>3. The person gets a new code if you type one below.'
      : '1. Simu hii ya HOPE Calls haitaona mteja yeyote, na itaendelea kuripoti mahali ilipo.'
        + '<br>2. Afisa atajisajili kwenye simu yake mpya kama kawaida, na atakuta historia yake.'
        + '<br><br>1. This HOPE Calls handset sees no customer, and goes on reporting where it is.'
        + '<br>2. The officer registers on their next phone as usual, and finds their history.');
  drawer('<h3>Simu imepotea au imeibiwa / Phone lost or stolen</h3>'
    + '<div class="sub">' + esc(r.name || '') + ' &middot; ' + esc(r.role || '') + ' &middot; ' + (isCall ? 'HOPE Calls' : 'HOPE PMO') + '</div>'
    + '<div class="note bad" style="margin:10px 0">'
      + (isCall ? '' : '<b>Usibadilishe wala kufuta msimbo wa zamani.</b> Simu inaripoti mahali ilipo kwa msimbo huo. / '
        + '<b>Do not change or delete the old code.</b> The phone reports where it is with that code.<br><br>')
      + 'Ukithibitisha hapa chini: / Confirming below:<br>' + what + '</div>'
    + (hasCode
      ? '<div class="fld"><label>Msimbo mpya wa mhusika / The person\'s new code</label>'
        + '<input id="olNew" autocomplete="off" autocapitalize="characters" placeholder="herufi au namba 6+ / 6+ letters or digits">'
        + '<div class="fldnote">Mpe mhusika msimbo huu kwa simu yake mpya. Ukiuacha wazi, utampa msimbo mpya baadaye kwenye Misimbo ya kuingia.'
        + ' / Give the person this code for their new phone. Left empty, you make them a new code later under Access codes.</div></div>'
      : '')
    + '<button class="btn w" id="olGo" style="background:var(--bad);border-color:var(--bad)">Thibitisha: simu imepotea / Confirm: the phone is lost</button>'
    + '<button class="btn ghost w" style="margin-top:8px" id="olBack">Rudi / Back</button>');
  document.getElementById('olBack').onclick = function(){ closeDrawer(); };
  var go = document.getElementById('olGo');
  go.onclick = function(){
    if (go.disabled) return;
    var box = document.getElementById('olNew');
    var nw = box ? box.value.trim() : '';
    go.disabled = true; go.textContent = 'Inahifadhi\u2026 / Saving\u2026';
    srv('phoneLostRow', isCall ? { source: 'calls', id: r.id, name: r.name, newCode: nw } : { source: 'portal', rid: r.rid, name: r.name, newCode: nw })
      .then(function(a){ toast(olLostTold_(a), !!(a && (a.handsetsNote || a.codeNote))); closeDrawer(); render(); })
      .catch(function(e){ go.disabled = false; go.textContent = 'Thibitisha: simu imepotea / Confirm: the phone is lost'; toast(String(e.message || e), true); });
  };
}
/* What the press did, in the server's own answer: which of the two was marked (the code, or the handset alone), the new code if one was made,
   how many handsets see no customer now, and anything the server could not do. */
function olLostTold_(a){
  a = a || {};
  if (a.already) return 'Tayari ni simu iliyopotea. / It is already a lost phone.';
  var hs = a.handsets || [];
  var msg = a.via === 'code'
    ? 'Imewekwa: msimbo wa zamani haufungui chochote na unaendelea kusikilizwa. / Done: the old code opens nothing and is still listened to.'
      + (a.newCode ? ' Msimbo mpya wa ' + (a.name || '') + ': ' + a.newCode + '.' : '')
      + (hs.length ? ' Simu ' + hs.length + ' ya HOPE Calls haioni mteja tena. / ' + hs.length + ' HOPE Calls handset(s) see no customer now.'
                   : ' Hakuna simu ya HOPE Calls iliyoingia kwa jina hilo. / No HOPE Calls handset was signed in under that name.')
    : 'Imewekwa: simu ya HOPE Calls ya ' + (a.name || '') + ' haioni mteja tena na inaendelea kuripoti. / Done: the HOPE Calls handset of ' + (a.name || '') + ' sees no customer now and goes on reporting.';
  if (a.codeNote) msg += ' \u26A0\uFE0F ' + a.codeNote;
  if (a.handsetsNote) msg += ' \u26A0\uFE0F ' + a.handsetsNote;
  return msg + ' Ipo juu ya orodha hii sasa. / It is at the top of this list now.';
}
/* The lost phones' card. One block a phone: where it is (a map link, or that it has not said yet), when the position was taken, and what was last
   heard of it -- for HOPE Calls its last sync, for a code its last request with the network address it came from and the newest few before it.
   Every value is drawn as text. Empty when no phone is lost. */
function olLostCard_(lost){
  if (!lost || !lost.length) return '';
  return '<div class="card" style="border-color:var(--badline)"><div class="card-h">Simu zilizopotea / Lost phones'
    + '<span class="sub">hazifungui chochote; zinaendelea kusikilizwa / they open nothing; they are still listened to</span></div>'
    + lost.map(function(r){
        var has = r.last_lat != null && r.last_lng != null;
        var h = r.heard || null;
        var lines = [];
        lines.push(has
          ? '<a href="' + esc(olMapUrl_(r)) + '" target="_blank" rel="noopener" class="btn sm" style="align-self:flex-start">📍 Fungua ramani / Open the map</a>'
            + ' <span class="sub">mahali palipimwa / position taken ' + esc(devAgo_(r.last_loc_at)) + (r.last_loc_acc != null ? ' &middot; \u00B1' + esc(r.last_loc_acc) + 'm' : '') + '</span>'
          : '<span class="sub">Haijaripoti mahali bado. / It has not reported a position yet.</span>');
        if (r.source === 'calls') {
          lines.push('<span class="sub">HOPE Calls ilisawazisha / last synced: ' + (r.last_sync ? esc(devAgo_(r.last_sync)) : 'bado / not yet') + '</span>');
        } else if (h && h.at) {
          lines.push('<span class="sub">Ilisikika mara ya mwisho / last heard: <b>' + esc(devAgo_(h.at)) + '</b>'
            + ' &middot; iliomba / asked for: ' + esc(h.fn || '\u2014')
            + ' &middot; mtandao / network address: <b>' + esc(h.ip || '\u2014') + '</b>'
            + ' &middot; mara / times: ' + esc(h.n) + '</span>');
          if (h.recent && h.recent.length > 1) {
            lines.push('<span class="sub">Kabla yake / before that: ' + h.recent.slice(1, 6).map(function(x){
              return esc(devAgo_(x.at)) + ' (' + esc(x.fn || '\u2014') + (x.ip ? ', ' + esc(x.ip) : '') + ')'; }).join('; ') + '</span>');
          }
        } else {
          lines.push('<span class="sub">Msimbo haujaomba chochote tangu uwekwe. / The code has asked for nothing since it was marked.</span>');
        }
        return '<div style="padding:10px 14px;border-top:1px solid var(--line)"><b>' + esc(r.name) + '</b> '
          + '<span class="chip bad">' + (r.source === 'calls' ? 'HOPE Calls' : 'HOPE PMO') + '</span>'
          + '<div style="margin-top:6px;display:flex;flex-direction:column;gap:5px;font-size:13px;line-height:1.45">' + lines.join('') + '</div></div>';
      }).join('')
    + '<div class="fldnote" style="padding:8px 14px 12px;font-size:12px;line-height:1.45;color:var(--mut)">Mahali panatumwa na simu ikiwa imewashwa, ina mtandao na ruhusa ya location. Anwani ya mtandao inaonyesha kampuni ya simu au Wi-Fi iliyotumika, si mahali kamili.'
    + ' / The position is sent by the phone while it is on, has data and location is allowed. The network address shows the mobile company or Wi-Fi it used, not an exact place.</div></div>';
}
/* The search box on that list: hides rows whose text does not contain what was typed. Plain DOM,
   no server round trip -- the whole list is already on the page. */
function olFilter_(q){
  var t = document.getElementById('olTable'); if (!t) return;
  var needle = String(q || '').trim().toLowerCase();
  Array.prototype.forEach.call(t.tBodies[0].rows, function(tr){
    tr.style.display = !needle || tr.textContent.toLowerCase().indexOf(needle) >= 0 ? '' : 'none';
  });
}

