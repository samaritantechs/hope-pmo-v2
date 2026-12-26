/* bonus -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time one of the Weekly bonus tabs opens (see modLoad_ in app.html). Plain script, no build
   step: every function here is a global exactly as it was inside app.html, and it may use any
   helper the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/bonus.js?v=BUILD. */

/* =====================================================================================
   THE WEEKLY BONUS (handbook Part 322). The owner, 24 Dec 2026:
     "First of all each week must have its own report" ... "Finance manager should depend on one report to pay off both accomodation and points so we have to combine that nav and grant it to all access codes that were
      granted any - inside it there is both two reports but eporting the final payments report" ... "at both views there is still the export weekly bonus report (that combines both and provides of earners only)"
     ... "set a table which is amounts earning by role"
   One service of Finance (grp_bonus) with three screens: the accommodation report (accom.js), the points report (points.js) and the earners (here). This file holds what the three share -- the week bar, the Excel of
   the earners, the table of what each role can earn, the words for a source that was not read -- and the earners' list. accom.js and points.js load it before they draw.
   Server side: api/_lib/portal-core.js's bonusReport, which lays the two reports' own rows side by side; nothing about who earns is worked out here. ES5: the Android app's older web views read it.
   ===================================================================================== */

var BN_LEVELS_ = ['BRONZE', 'SILVER', 'GOLD', 'TITANIUM', 'PREMIUM'];
var BN_PAID_ = { paid: 'Ndiyo / Yes', part: 'Sehemu / Partly', no: '' };
function bonusErr_(e){ return String((e && e.message) || e); }

/* ---- the week bar of all three screens: the core's own wiring (data-week-step, data-week-set) ---- */
function bonusWeekBar_(d, extra){
  var chip = d.future ? '<span class="chip warn">Wiki bado haijaanza / Not begun</span>'
    : d.current ? '<span class="chip warn">Wiki hii: bado haijaisha / This week: not over yet</span>'
    : d.weekOf === d.lastFull ? '<span class="chip ok">Wiki iliyopita kamili / Last full week</span>'
    : '<span class="chip mut">Wiki ya zamani / An earlier week</span>';
  var atEnd = d.weekOf >= d.thisWeek;
  return bar('<label style="font-size:12px;color:var(--mut)">Wiki (Jumatatu) / Week starting Monday</label>'
    + '<button class="btn sm ghost" data-week-step="-1" title="Wiki iliyopita / previous week">\u25c0</button>'
    + '<span class="chip" style="font-weight:600">' + esc(d.weekOf) + ' \u2192 ' + esc(d.weekEnd) + '</span>'
    + '<button class="btn sm ghost" data-week-step="1" title="Wiki ijayo / next week"' + (atEnd ? ' disabled' : '') + '>\u25b6</button>'
    + chip
    + (d.weekOf !== d.lastFull ? ' <button class="btn sm ghost" data-week-set="">Rudi wiki iliyopita kamili / Back to the last full week</button>' : '')
    + (d.future ? '' : ' <button class="btn sm" type="button" onclick="bonusExport_(this)">Ripoti ya bonasi za wiki (Excel) / Weekly bonus report (Excel)</button>')
    + (extra || ''));
}

/* ---- what the week was made of, said once, in words: every source that could not be read or is not kept ---- */
function ptSources_(d){
  var s = d.sources || {}, out = [], c = s.calls || {};
  if (c.state === 'kept') out.push('Simu: zimehifadhiwa (' + money(c.keptRows) + ' maafisa). / Calls: kept (' + money(c.keptRows) + ' officers).');
  else if (c.state === 'live') out.push('Simu: zinasomwa moja kwa moja kwenye kumbukumbu ya simu; kumbukumbu inazishikilia hadi ' + esc(d.callsKeptUntil) + '. / Calls: read live from the call log, which holds this week until ' + esc(d.callsKeptUntil) + '.');
  else if (c.state === 'late') out.push('Simu: ubao wa simu haukujibu, kwa hiyo pointi za simu hazikupimwa. / Calls: the call board did not answer, so the call points were not measured.');
  else if (c.state === 'nopf') out.push('Simu: ubao wa simu hauna takwimu za portfolio (RUN-ME-092 haijaendeshwa), kwa hiyo pointi za simu hazikupimwa. / Calls: the call board has no portfolio figures (RUN-ME-092 is not run), so the call points were not measured.');
  else out.push('Simu: za wiki hii zimeshafutwa kwenye kumbukumbu ya simu na hazikuhifadhiwa; hazipo. / Calls: this week\'s calls were deleted from the call log and were never kept; they are gone.');
  if (c.tableReady === false) out.push('Jedwali la simu zilizohifadhiwa halipo (' + esc(d.file) + '): hakuna kinachohifadhiwa. / The table of kept calls is not there (' + esc(d.file) + '): nothing can be kept.');
  [['performance', 'Utendaji / Performance'], ['checklist', 'Kazi / Tasks'], ['followup', 'Ufuatiliaji / Follow-up'], ['people', 'Watu / People']].forEach(function(p){
    var x = s[p[0]];
    if (x && x.state && x.state !== 'ok') out.push(p[1] + ': chanzo ' + (x.state === 'missing' ? 'hakipo' : 'hakikusomeka') + ', pointi zake hazikupimwa. / the source is ' + (x.state === 'missing' ? 'missing' : 'unreadable') + ', its points were not measured.');
  });
  // the follow-up visits (handbook Part 275): photos count unchecked until the table is there and somebody checks, and in the weeks before that; the extra for a
  // customer who paid needs the payments of that week
  var fu = s.followup || {}, extra = d.config && d.config.weights && d.config.weights.followupPaid > 0;
  if (fu.state === 'ok' && fu.ready === false) out.push('Ufuatiliaji: picha zinahesabiwa bila kuhakikiwa hadi ' + esc(fu.file) + ' iendeshwe. / Follow-up: photos count without being verified until ' + esc(fu.file) + ' is run.');
  if (fu.state === 'ok' && fu.ready && !fu.since) out.push('Ufuatiliaji: picha zinahesabiwa bila kuhakikiwa mpaka ziara ya kwanza ihakikiwe kwenye kichupo cha Ukaguzi wa ziara. / Follow-up: photos count without being verified until the first visit is checked on the Visit check tab.');
  if (fu.state === 'ok' && fu.ready && fu.since && !fu.verified) out.push('Ufuatiliaji: wiki hii ni ya kabla ya ukaguzi kuanza (wiki ya ' + esc(fu.since) + '), kwa hiyo picha zinahesabiwa bila kuhakikiwa. / Follow-up: this week is from before checking began (week of ' + esc(fu.since) + '), so photos count without being verified.');
  if (fu.state === 'ok' && fu.ready && extra && fu.paid === 'gone') out.push('Ufuatiliaji: malipo ya wiki hiyo hayapo tena, kwa hiyo nyongeza ya aliyelipa haikuhesabiwa. / Follow-up: the payments of that week are no longer kept, so the extra for a customer who paid was not worked out.');
  if (fu.state === 'ok' && fu.ready && extra && fu.paid === 'failed') out.push('Ufuatiliaji: malipo hayakusomeka sasa, kwa hiyo nyongeza ya aliyelipa haikuhesabiwa. / Follow-up: the payments could not be read just now, so the extra for a customer who paid was not worked out.');
  return out;
}
/* The same words for the earners, with what the accommodation and the payments could not say. */
function bonusNotes_(d){
  return [d.payoutsReady === false ? (d.accomNote || d.pointsNote) : null, d.accomWeekNote].filter(Boolean).concat(ptSources_(d));
}

/* ---- WHAT EACH ROLE CAN EARN IN A WEEK ("set a table which is amounts earning by role"), from the two rules that pay: the server reads them, this only lays them out ---- */
function bonusTable_(amounts){
  if (!amounts || !amounts.length) return '';
  var rows = amounts.map(function(a){
    var acc = a.accommodation, top = 0, by = {};
    (a.levels || []).forEach(function(l){ by[l.level] = l; if (l.level !== 'PREMIUM' && l.bonus > top) top = l.bonus; });
    var most = (acc ? acc.amount : 0) + top;
    return '<tr><td><b>' + esc(a.role) + '</b>' + (a.half ? ' <span class="chip warn">nusu / half</span>' : a.own ? ' <span class="chip mut">ngazi yake / own ladder</span>' : '') + '</td>'
      + '<td class="r">' + (acc ? money(acc.amount) + '<div class="sub">S ' + acc.sales + '% \u00b7 C ' + acc.collection + '% \u00b7 R ' + acc.recovery + '%</div>' : '\u2014') + '</td>'
      + BN_LEVELS_.map(function(name){
          var l = by[name];
          return '<td class="r">' + (l ? (name === 'PREMIUM' ? esc(l.word || 'PREMIUM') : money(l.bonus)) + '<div class="sub">' + money(l.min) + ' pts</div>' : '\u2014') + '</td>';
        }).join('')
      + '<td class="r"><b>' + (most ? money(most) : '\u2014') + '</b></td></tr>';
  }).join('');
  var inner = '<div class="scroll"><table class="tbl"><thead><tr><th>Wadhifa / Role</th><th class="r">Malazi / Accommodation</th>'
    + BN_LEVELS_.map(function(n){ return '<th class="r">' + n + '</th>'; }).join('')
    + '<th class="r">Juu kabisa kwa wiki / Most in a week</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
    + '<div style="margin-top:6px;font-size:12px;color:var(--mut)">TZS. Malazi yanahitaji mauzo (S), makusanyo (C) na marejesho (R) yote yatimie. / Accommodation needs all three: sales (S), collection (C) and recovery (R). '
    + 'Chini ya kiasi cha kila ngazi ni pointi inapoanzia. / Under each level\'s money are the points it begins at. '
    + '"nusu / half": wadhifa wa ofisi za PMO (Early Collection, PMO Collection, Recovery) kwenye ngazi ya wote. / the office roles of the three PMO units, on the general ladder.</div>';
  return fold_('bonusAmounts', 'Kiasi kwa kila wadhifa / What each role can earn', 'TZS kwa wiki / a week', inner);
}

/* ---- THE WEEKLY BONUS REPORT, the earners only ("this has fewer data just the people roles places sales, col, rec, - their bonus amount, points (with a coulmn or two if from calls and from evrything else) - their
   bonus amounts then total bonus earned") ---- */
function bonusPct_(key, label){ return { key: key, label: label, kind: 'pct', dec: 1, total: false }; }
function bonusCols_(rows){
  var cols = [col('name', 'Jina / Name'), col('role', 'Wadhifa / Role'),
    bonusPct_('sales', 'Mauzo % / Sales %'), bonusPct_('collection', 'Makusanyo % / Collection %'), bonusPct_('recovery', 'Marejesho % / Recovery %'),
    col('accomAmount', 'Malazi TZS / Accommodation bonus', 'money'),
    col('pointsCalls', 'Pointi za simu / Points from calls', 'num'), col('pointsOther', 'Pointi nyingine / Points from everything else', 'num'),
    col('pointsAmount', 'Bonasi ya pointi TZS / Points bonus', 'money')];
  if (rows.some(function(r){ return r.word; })) cols.push(col('word', 'Neno la PREMIUM / PREMIUM word'));
  cols.push(col('total', 'Jumla ya bonasi TZS / Total bonus', 'money'));
  /* THE PLACE (a leader's teams, which can be twenty) IS THE LAST COLUMN, after the total (handbook Part 326: "anywhere else that sounds similar since some staff have 20 teams
     and its so vast", the owner, 26 Dec 2026). On 24 Dec the owner listed it third ("the people roles places sales, col, rec ..."): the later order moves it, on the screen
     and in the Excel alike, and the owner was told. */
  cols.push(col('place', 'Timu / Place'));
  return cols;
}
function bonusTotals_(rows){
  var t = { accomAmount: 0, pointsCalls: null, pointsOther: null, pointsAmount: 0, total: 0 };
  rows.forEach(function(r){
    t.accomAmount += r.accomAmount || 0; t.pointsAmount += r.pointsAmount || 0; t.total += r.total || 0;
    ['pointsCalls', 'pointsOther'].forEach(function(k){ if (r[k] != null) t[k] = (t[k] || 0) + r[k]; });
  });
  return t;
}
function bonusBoard_(d){
  var foot = ['Wiki / Week: ' + d.weekOf + ' \u2192 ' + d.weekEnd + (d.current ? ' (bado haijaisha / not over yet)' : '') + '.',
    'Waliopata tu: malazi (malengo yote matatu yametimia) au bonasi ya pointi. / Earners only: accommodation (all three targets met) or a points bonus.'];
  if (d.rows.some(function(r){ return r.word; })) foot.push('PREMIUM ni neno, si kiasi: halimo kwenye jumla. / PREMIUM is a word, not an amount: it is not in the totals.');
  return { title: 'Weekly bonus ' + d.weekOf + ' to ' + d.weekEnd, rows: d.rows, cols: bonusCols_(d.rows),
    xls: { blank: true, total: bonusTotals_(d.rows), foot: foot.concat(bonusNotes_(d)) } };
}
/** The week's file, whichever of the three screens asked for it: the server's earners, in the one board exporter. */
function bonusExport_(btn){
  if (btn) btn.disabled = true;
  toast('Inatayarisha ripoti ya bonasi\u2026 / Preparing the weekly bonus report\u2026');
  return srv('bonusReport', { weekOf: S.args.weekOf || '' }).then(function(d){
    if (btn) btn.disabled = false;
    if (!(d.rows || []).length) { toast('Hakuna aliyepata bonasi wiki hiyo. / Nobody earned a bonus that week.', true); return; }
    BOARDS.bonusX = bonusBoard_(d);
    exportBoard('bonusX', 'xls');
  }).catch(function(e){
    if (btn) btn.disabled = false;
    toast('Haikupatikana / did not load: ' + bonusErr_(e), true);
  });
}

/* ---- THE EARNERS: a row a person, the pieces that make the total, and "paid" for them all at once ---- */
function bonusRow_(r){
  var d = S.bonus || {};
  S.bnOpen = r;
  var line = function(label, value){ return '<div class="frow"><span>' + label + '</span><b>' + value + '</b></div>'; };
  var done = function(p){ return p ? ' <span class="chip ok">imelipwa / paid</span>' : ''; };
  var pct = function(v){ return v == null ? '\u2014' : Number(v).toFixed(1) + '%'; };
  var pieces = r.accom.map(function(a){ return line('Malazi / Accommodation: ' + esc(a.role), 'TZS ' + money(a.amount) + done(a.paid)); });
  if (r.points) pieces.push(line('Pointi / Points: ' + esc(r.points.level || ''), (r.points.word ? esc(r.points.word) : 'TZS ' + money(r.points.amount)) + done(r.points.paid)));
  var unpaid = r.accom.filter(function(a){ return !a.paid; }).length + (r.points && !r.points.paid ? 1 : 0);
  var paidAny = r.accom.some(function(a){ return a.paid; }) || !!(r.points && r.points.paid);
  var owed = r.accom.reduce(function(t, a){ return t + (a.paid ? 0 : a.amount); }, 0) + (r.points && !r.points.paid ? r.points.amount : 0);
  var ready = d.payoutsReady !== false;
  var btns = '';
  if (unpaid && ready && !d.current && !d.future) btns += '<button class="btn w" id="bnPayBtn" type="button" style="margin-top:10px" onclick="bonusPay_(true)">Weka "imelipwa" (TZS ' + money(owed) + ') / Mark as paid</button>';
  else if (unpaid) btns += '<div class="note" style="margin-top:10px">' + (ready ? 'Wiki bado haijaisha: haiwezi kuwekwa "imelipwa". / The week is not over: it cannot be marked paid yet.' : esc(d.accomNote || d.pointsNote || '')) + '</div>';
  if (paidAny && ready) btns += '<button class="btn w ghost danger" type="button" style="margin-top:8px" onclick="bonusPay_(false)">Batilisha "imelipwa" / Take back "paid"</button>';
  drawer('<h3>' + esc(r.name) + '</h3><div class="sub">' + esc(r.role || '\u2014') + ' \u00b7 ' + esc(r.place || '\u2014') + ' \u00b7 wiki ya / week of ' + esc(d.weekOf) + '</div>'
    + '<div class="facts">'
      + line('Mauzo / Sales', pct(r.sales)) + line('Makusanyo / Collection', pct(r.collection)) + line('Marejesho / Recovery', pct(r.recovery))
      + pieces.join('')
      + line('Jumla / Total', 'TZS ' + money(r.total))
    + '</div>' + btns);
}
/* Every piece of the person that is not yet in the state asked for, one after another, by the two reports' own functions. A part that was refused is said, and the screen is read again. */
function bonusPay_(paid){
  var r = S.bnOpen, d = S.bonus; if (!r || !d) return;
  var btn = document.getElementById('bnPayBtn'); if (btn) btn.disabled = true;
  var asks = [];
  r.accom.forEach(function(a){ if (!!a.paid !== paid) asks.push(['accommodationMarkPaid', { periodStart: d.weekOf, role: a.role, name: a.name, paid: paid }]); });
  if (r.points && !!r.points.paid !== paid) asks.push(['pointsMarkPaid', { weekOf: d.weekOf, role: r.points.role, name: r.points.name, paid: paid }]);
  var done = 0;
  var next = function(){
    if (done >= asks.length) return Promise.resolve();
    return srv(asks[done][0], asks[done][1]).then(function(){ done++; return next(); });
  };
  var again = function(){ closeDrawer(); render({ force: true }); };
  return next().then(function(){ toast(paid ? 'Imewekwa imelipwa. / Marked paid.' : 'Imebatilishwa. / Taken back.'); again(); })
    .catch(function(e){ toast((done ? 'Sehemu tu imehifadhiwa / Only part was saved: ' : 'Haikuhifadhiwa / NOT saved: ') + bonusErr_(e), true); again(); });
}

VIEWS.bonusearn = function(){
  return srv('bonusReport', { weekOf: S.args.weekOf || '' }).then(function(d){
    S.bonus = d;
    S.args.weekOf = d.weekOf;                     // the arrows step from the week shown, not from the blank that means "last full week"
    S.fit = 'words';
    S.tail = '';
    if (d.future) {
      HEAD = bonusWeekBar_(d) + '<div class="note">Wiki hiyo bado haijaanza. / That week has not begun yet.</div>';
      S.rows = []; S.cols = []; ONROW = null; S.foot = '';
      return;
    }
    var k = d.kpis;
    HEAD = bonusWeekBar_(d)
      + '<div class="kpis">'
        + kpi('Waliopata bonasi / Earners', money(k.earners), 'wiki ya / week of ' + d.weekOf)
        + kpi('Malazi / Accommodation', 'TZS ' + money(k.accommodation))
        + kpi('Pointi / Points bonus', 'TZS ' + money(k.points))
        + kpi('Jumla ya kulipa / Total to pay', 'TZS ' + money(k.total), d.current ? 'hadi sasa / so far' : null)
        + kpi('Bado kulipwa / Still to pay', 'TZS ' + money(k.unpaid), money(k.paid) + ' wameshalipwa / fully paid', k.unpaid ? '' : 'good')
      + '</div>'
      + (d.current ? '<div class="note bad">Wiki bado haijaisha: hii ni hadi sasa, hakuna cha kuweka "imelipwa". / The week is not over: this is so far, nothing can be marked paid yet.</div>' : '')
      + (d.weekOf < d.lastFull ? '<div class="note">Wiki ya zamani: viwango vya malazi na ngazi ni vya leo. / An earlier week: judged by the benchmarks and ladders set today.</div>' : '')
      + bonusNotes_(d).map(function(t){ return '<div style="margin-top:2px;font-size:12px;color:var(--mut)">' + esc(t) + '</div>'; }).join('')
      + bonusTable_(d.amounts);
    S.rows = d.rows || [];
    // On the screen the Paid chip is added, and the place stays the LAST column after it (bonusCols_ ends with the place: handbook Part 326).
    var bnCols = bonusCols_(S.rows), bnPlace = bnCols.pop();
    S.cols = bnCols.concat([{ key: 'paidState', label: 'Imelipwa / Paid', kind: 'chip', get: function(r){ return BN_PAID_[r.paidState] || ''; },
      chip: function(r){ return r.paidState === 'paid' ? 'ok' : r.paidState === 'part' ? 'warn' : 'mut'; } }, bnPlace]);
    ONROW = bonusRow_;
    S.foot = 'Wiki ' + d.weekOf + ' \u2192 ' + d.weekEnd + ' \u00b7 ' + money(S.rows.length) + ' waliopata / earners \u00b7 gusa safu kuona maelezo na kuweka "imelipwa" / tap a row for the details and to mark it paid';
  });
};
