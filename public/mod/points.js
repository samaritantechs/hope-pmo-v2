/* points -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it was inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/points.js?v=BUILD. */

/* =====================================================================================
   THE POINTS REPORT AND ITS PILOT (handbook Part 258). The owner, 12 Dec 2026 (the tasking, item 2): medal tiers -- bronze,
   silver, gold, titanium, premium -- "configurable thresholds and weekly bonus per tier in Settings", "premium" shown as a
   WORD and not an amount in the finance report, activity-tier locking and a leadership blacklist; "we'll pilot earned points
   in the next week to determine what amount of bonus to set per points". And on 21 Dec: "And points pilot must be complete
   since it's a week+ already".

   ONE TAB, `pointsrep`, in Finance: for ONE week (the last full week when it opens, every week by the week bar's arrows) a row for
   each person with the points each source gave (calls, performance, daily tasks, follow-up photographs), the total, the level the
   ladder gives, the bonus (or the word, for PREMIUM), what a level is locked on, and whether Finance marked it paid. Under the
   table the admin sets the weights, the ladders (one for each role, or one for everybody) and the blacklist. THERE IS NO DEFAULT
   LADDER: until the admin sets one nobody is given a level or a bonus, and the pilot card says how the points are spread this
   week and where the levels could begin, which is what the owner needs in order to choose the amounts.
   Server side: api/_lib/portal-core.js's pointsReport / pointsMarkPaid / pointsKeepCalls / pointsConfigSave / pointsConfigClear;
   the pure rules in api/_lib/points.js. The week bar is the core's own (data-week-step, data-week-set), so stepping a week is the
   one definition every week screen uses.
   ===================================================================================== */

var PT_LEVELS_ = ['BRONZE', 'SILVER', 'GOLD', 'TITANIUM', 'PREMIUM'];
var PT_SRC_ = { calls: 'Simu / Calls', performance: 'Utendaji / Performance', checklist: 'Kazi / Tasks', followup: 'Ufuatiliaji / Follow-up' };
var PT_STATUS_ = { ok: 'Ana kiwango / Has a level', below: 'Chini ya kiwango cha kwanza / Below the first level', locked: 'Kimefungwa / Locked',
  noladder: 'Hakuna ngazi / No ladder', unmeasured: 'Haijapimwa / Not measured', blacklisted: 'Amezuiwa / Blacklisted' };
/* In the table only what needs a look is drawn, and short (the level chip already says "has a level" and the amber note says "no ladder"); the row's drawer has the whole sentence.
   The words are the English the core's t() is asked with; their Swahili is in the table below (the list speaks one language at a time: handbook Part 338, bonus.js). */
var PT_STATUS_TABLE_ = { below: 'Not yet', locked: 'Locked', unmeasured: 'Not measured', blacklisted: 'Blacklisted' };
/* THE LIST'S OWN WORDS IN SWAHILI, word for word from the two-language labels they replace; the words the three lists share (Role, Name, Total, Status, Paid, Yes,
   Teams, Not yet, the sorter's) are in bonus.js, which this screen loads before it draws. */
if (typeof words_ === 'function') words_({
  'Calls': 'Simu', 'Performance': 'Utendaji', 'Tasks': 'Kazi', 'Follow-up': 'Ufuatiliaji', 'Weaknesses': 'Udhaifu', 'Level': 'Kiwango', 'Bonus (TZS)': 'Bonasi (TZS)', 'Word': 'Neno',
  'Locked': 'Kimefungwa', 'Not measured': 'Haijapimwa', 'Blacklisted': 'Amezuiwa', '{n} listed': '{n} walioorodheshwa', 'blank = not measured': 'tupu = haijapimwa'
});
function ptStatusCls_(s){ return s === 'ok' ? 'ok' : s === 'locked' ? 'warn' : s === 'blacklisted' ? 'bad' : 'mut'; }
function ptNum_(v){ return v == null ? '—' : money(v); }
function ptPct_(v){ return v == null ? '—' : Number(v).toFixed(1) + '%'; }
function ptErr_(e){ return String((e && e.message) || e); }
/* What a person typed into a settings box and has not saved yet survives a repaint (a keystroke in the table's search box repaints the
   whole screen, tail included). `S.ptDraft` is emptied by every save. */
function ptDraft_(){ if (!S.ptDraft) S.ptDraft = {}; return S.ptDraft; }
function ptD_(el){
  if (!el || !el.id) return;
  ptDraft_()[el.id] = el.value;
  /* S.tail is a string the core draws again at every repaint, so it is made again from the drafts at every change: the boxes in the page are not touched (typing goes on),
     and a repaint put there by a keystroke in the table's own search box draws what was typed and not yet saved. */
  if (S.view === 'pointsrep' && S.pts) S.tail = ptTail_(S.pts);
}
function ptV_(id, saved){ var d = ptDraft_(); return Object.prototype.hasOwnProperty.call(d, id) ? d[id] : (saved == null ? '' : saved); }
function ptBox_(id){ var el = document.getElementById(id); return el ? String(el.value).trim() : ''; }
function ptIn_(id, val, extra){ return '<input id="' + id + '" value="' + esc(ptV_(id, val)) + '" oninput="ptD_(this)"' + (extra || '') + '>'; }
function ptField_(label, inner){ return '<div class="fld"><label>' + label + '</label>' + inner + '</div>'; }

/* ---- the week bar is the weekly bonus's (bonus.js), with this screen's own button: keep a finished week's calls ---- */
function ptBar_(d){
  return bonusWeekBar_(d, d.sources && d.sources.calls && d.sources.calls.state === 'live' && !d.current && !d.future && d.sources.calls.tableReady !== false
    ? ' <button class="btn sm" type="button" onclick="ptKeep_()" title="Simu zinafutwa kwenye kumbukumbu baada ya wiki mbili / the call log is deleted after about two weeks">Hifadhi simu za wiki hii / Keep this week\'s calls</button>' : '');
}

/* ---- the pilot card: how the points are spread, a ladder to start from, and what the ladder now set would cost ---- */
function ptPilot_(d){
  var dist = d.distribution || {}, keys = Object.keys(dist).sort(function(a, b){ return a === 'ALL' ? -1 : b === 'ALL' ? 1 : a < b ? -1 : 1; });
  if (!keys.length) return '';
  var rows = keys.map(function(k){
    var x = dist[k];
    return '<tr><td>' + (k === 'ALL' ? '<b>Wote / Everybody</b>' : esc(k)) + '</td><td class="r">' + money(x.count) + '</td><td class="r">' + money(x.min) + '</td><td class="r">' + money(x.median) + '</td><td class="r">' + esc(String(x.average)) + '</td><td class="r">' + money(x.max) + '</td></tr>';
  }).join('');
  var sug = d.suggest, k = d.kpis || {}, cost = k.cost || {}, has = d.config && Object.keys(d.config.ladders || {}).length;
  var inner = '<div style="padding:12px 14px">'
    + '<div class="sub" style="margin:0 0 6px">Jinsi pointi za wiki hii zilivyosambaa kwa kila wadhifa. / How this week\'s points are spread, for each role.</div>'
    + '<div class="scroll"><table class="tbl"><thead><tr><th>Wadhifa / Role</th><th class="r">Watu / People</th><th class="r">Chini / Lowest</th><th class="r">Kati / Median</th><th class="r">Wastani / Average</th><th class="r">Juu / Highest</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
    + (sug
        ? '<div class="note" style="margin-top:10px"><b>Pointi za kuanzia zinazopendekezwa / Suggested starting points:</b> '
          + sug.map(function(x){ return esc(x.level) + ' ' + money(x.min); }).join(' · ')
          + '<div class="sub" style="margin-top:4px">Zinatokana na asilimia ya 50, 70, 85, 95 na 99 ya waliopimwa wiki hii; kiasi cha bonasi ni chako kuamua. / Worked out from the 50th, 70th, 85th, 95th and 99th percentile of the people measured this week; the bonus amount is yours to choose.</div>'
          + (allowed('settings') ? '<button class="btn sm" type="button" style="margin-top:6px" onclick="ptUseSuggestion_()">Zitumie kama mwanzo wa ngazi / Use them as the start of a ladder</button>' : '') + '</div>'
        : '<div class="note mut" style="margin-top:10px">Pendekezo la ngazi linahitaji watu watano au zaidi wenye pointi. / A suggested ladder needs five or more people with points.</div>')
    + (has
        ? '<div class="note" style="margin-top:10px"><b>Ngazi iliyowekwa ingegharimu wiki hii / The ladder now set would cost this week:</b> TZS ' + money(cost.amount) + ' kwa watu ' + money(cost.people || 0)
          + (cost.premium ? ' (kati yao ' + money(cost.premium) + ' wa PREMIUM wanalipwa kwa neno, si kiasi / of them ' + money(cost.premium) + ' in PREMIUM are paid by word, no amount)' : '')
          + (cost.locked ? ' · ' + money(cost.locked) + ' wamefungwa kwa sharti la shughuli / ' + money(cost.locked) + ' held back by an activity condition' : '') + '</div>'
        : '')
    + '</div>';
  return fold_('pointsPilot', 'Jaribio la pointi / The points pilot', 'wiki ya / week of ' + d.weekOf, inner);
}

/* ---- the row's card ---- */
function ptRow_(r){
  var d = S.pts || {}, f = r.facts || {}, p = r.parts || {};
  S.ptOpen = r;
  var line = function(label, value){ return '<div class="frow"><span>' + label + '</span><b>' + value + '</b></div>'; };
  var perf = f.perf ? 'Mauzo / Sales ' + ptPct_(f.perf.sales) + ' · Makusanyo / Collection ' + ptPct_(f.perf.collection) + ' · Marejesho / Recovery ' + ptPct_(f.perf.recovery) : 'haijapimwa / not measured';
  var calls = f.calls == null ? 'haijapimwa / not measured'
    : money(f.calls) + ' wateja / customers' + (f.dials != null ? ' · ' + money(f.dials) + ' majaribio / dials' : '') + (f.talkSecs != null ? ' · ' + fmtDur(Math.round(f.talkSecs)) : '');
  var tasks = f.onTime == null && f.late == null ? 'haijapimwa / not measured' : money(f.onTime || 0) + ' kwa wakati / on time · ' + money(f.late || 0) + ' kuchelewa / late';
  var follow = f.followup == null ? 'haijapimwa / not measured' : money(f.followup) + ' wateja / customers';
  if (f.followupPaid) follow += ' · ' + money(f.followupPaid) + ' walilipa baada ya ziara / paid after the visit';
  if (f.followupWaiting) follow += ' · ' + money(f.followupWaiting) + ' zinasubiri ukaguzi / waiting to be checked';
  var level = r.blacklisted ? '—' : r.level ? esc(r.level) + (r.level === 'PREMIUM' ? ' · ' + esc(r.word || '') : r.amount != null ? ' · TZS ' + money(r.amount) : '') : '—';
  var ladder = r.ladder === '*' ? 'ngazi ya wote / the general ladder' : r.ladder === '*half' ? 'ngazi ya wote, nusu ya kiasi (ofisi ya PMO) / the general ladder at half the money (PMO office role)' : r.ladder ? 'ngazi ya ' + esc(r.ladder) + ' / the ' + esc(r.ladder) + ' ladder' : 'hakuna ngazi / no ladder';
  var locked = (r.locked || []).map(function(x){
    return '<div class="note" style="margin-top:6px">' + esc(x.level) + ' imefungwa' + (x.need ? ': inahitaji pointi ' + money(x.need.min) + ' kutoka ' + esc(PT_SRC_[x.need.source] || x.need.source) : '') + '. / ' + esc(x.level) + ' is locked' + (x.need ? ': it needs ' + money(x.need.min) + ' points from ' + esc(PT_SRC_[x.need.source] || x.need.source) : '') + '.</div>';
  }).join('');
  var next = r.next && !r.blacklisted ? '<div class="sub" style="margin-top:6px">Kiwango kijacho / Next: ' + esc(r.next.level) + ' kwa pointi ' + money(r.next.min) + ' (zimebaki ' + money(r.next.gap) + ' / ' + money(r.next.gap) + ' more)'
    + (r.next.need ? ', inahitaji pointi ' + money(r.next.need.min) + ' kutoka ' + esc(PT_SRC_[r.next.need.source] || r.next.need.source) + ' / needs ' + money(r.next.need.min) + ' points from ' + esc(PT_SRC_[r.next.need.source] || r.next.need.source) : '') + '</div>' : '';
  var paid = '';
  if (r.paid) {
    var now = r.level === 'PREMIUM' ? (r.word || '') : (r.amount == null ? '' : r.amount);
    var then = r.paid.word ? r.paid.word : (r.paid.amount == null ? '' : r.paid.amount);
    paid = line('Imelipwa / Paid', esc(String(r.paid.at || '').replace('T', ' ').slice(0, 16)) + ' · ' + esc(r.paid.by || '—'))
      + line('Wakati wa kulipa / At payment', esc(r.paid.level || '—') + ' · ' + ptNum_(r.paid.points) + ' pointi / points · ' + (r.paid.word ? esc(r.paid.word) : 'TZS ' + money(r.paid.amount)))
      + (String(now) !== String(then) || (r.level || '') !== (r.paid.level || '') ? '<div class="note" style="margin-top:6px">Ngazi au kiasi kimebadilika tangu kulipa: kilicholipwa ndicho kilichorekodiwa hapo juu. / The ladder or the amount has changed since it was paid: what was paid is what is recorded above.</div>' : '');
  }
  var why = d.payoutsReady === false ? esc(d.note || '') : d.current || d.future ? 'Wiki bado haijaisha: haiwezi kuwekwa "imelipwa". / The week is not over: it cannot be marked paid yet.'
    : r.blacklisted ? 'Yuko kwenye orodha ya waliozuiwa: hakuna cha kulipa. / On the blacklist: there is nothing to pay.' : !r.level ? 'Hana kiwango wiki hii: hakuna cha kulipa. / No level this week: there is nothing to pay.' : '';
  var btn = r.paid
    ? '<button class="btn w ghost danger" id="ptPayBtn" type="button" style="margin-top:10px" onclick="ptPay_(false)">Batilisha "imelipwa" / Take back "paid"</button>'
    : why ? '<div class="note" style="margin-top:10px">' + why + '</div>'
    : '<button class="btn w" id="ptPayBtn" type="button" style="margin-top:10px" onclick="ptPay_(true)">Weka "imelipwa" / Mark as paid</button>';
  drawer('<h3>' + esc(r.name) + '</h3><div class="sub">' + esc(r.role || '—') + ' · ' + esc(r.teams || '—') + ' · wiki ya / week of ' + esc(d.weekOf) + '</div>'
    + '<div class="facts">'
      + line('Simu / Calls', calls + (p.calls != null ? ' → ' + ptNum_(p.calls) : ''))
      + line('Utendaji / Performance', perf + (p.performance != null ? ' → ' + ptNum_(p.performance) : ''))
      + line('Kazi za kila siku / Daily tasks', tasks + (p.checklist != null ? ' → ' + ptNum_(p.checklist) : ''))
      + line('Ufuatiliaji / Follow-up', follow + (p.followup != null ? ' → ' + ptNum_(p.followup) : ''))
      + (r.weak > 0 ? line('Udhaifu ulioandikwa / Weaknesses logged', money(r.weak) + ' <span class="mut">(habari tu: haubadilishi pointi / information only: it changes no points)</span>') : '')
      + line('Jumla ya pointi / Total points', r.total == null ? '—' : money(r.total))
      + line('Kiwango / Level', level)
      + line('Ngazi iliyotumika / Ladder used', ladder)
      + line('Hali / Status', '<span class="chip ' + ptStatusCls_(r.status) + '">' + esc(PT_STATUS_[r.status] || r.status) + '</span>')
      + (r.blacklisted && r.blacklistNote ? line('Sababu / Why', esc(r.blacklistNote)) : '')
      + paid
    + '</div>' + locked + next + btn);
}
function ptPay_(paid){
  var r = S.ptOpen, d = S.pts; if (!r || !d) return;
  var b = document.getElementById('ptPayBtn'); if (b) b.disabled = true;
  srv('pointsMarkPaid', { weekOf: d.weekOf, role: r.role, name: r.name, paid: paid })
    .then(function(){ toast(paid ? 'Imewekwa imelipwa. / Marked paid.' : 'Imebatilishwa. / Taken back.'); closeDrawer(); render({ force: true }); })
    .catch(function(e){ if (b) b.disabled = false; toast('Haikuhifadhiwa / NOT saved: ' + ptErr_(e), true); });
}
function ptKeep_(){
  var d = S.pts; if (!d) return;
  srv('pointsKeepCalls', { weekOf: d.weekOf })
    .then(function(r){ toast('Simu zimehifadhiwa: ' + r.kept + ' maafisa. / Calls kept: ' + r.kept + ' officers.'); render({ force: true }); })
    .catch(function(e){ toast('Hazikuhifadhiwa / NOT kept: ' + ptErr_(e), true); });
}

/* ---- the screen ---- */
VIEWS.pointsrep = function(){
  return modLoad_('bonus').then(function(){ return srv('pointsReport', { weekOf: S.args.weekOf || '' }); }).then(function(d){
    S.pts = d;
    S.args.weekOf = d.weekOf;                         // the arrows step from the week SHOWN, not from the blank that means "last full week"
    S.fit = 'words';
    var k = d.kpis, notes = '';
    if (d.future) {
      HEAD = ptBar_(d) + '<div class="note">' + esc(d.note || '') + '</div>';
      S.rows = []; S.cols = []; ONROW = null; S.foot = ''; S.tail = '';
      return;
    }
    var hasLadder = d.config && Object.keys(d.config.ladders || {}).length > 0;
    notes += ptSources_(d).map(function(t){ return '<div class="sub" style="margin-top:2px">' + t + '</div>'; }).join('');
    if (d.payoutsReady === false) notes = '<div class="note bad">⚠ ' + esc(d.note) + '</div>' + notes;
    if (!hasLadder) notes = '<div class="note">Hakuna ngazi iliyowekwa: pointi zinaonyeshwa, lakini hakuna anayepewa kiwango wala bonasi. Admin aweke ngazi chini ya ukurasa huu.'
      + ' / No ladder has been set: the points are shown, but nobody is given a level or a bonus. The admin sets one at the foot of this page.</div>' + notes;
    HEAD = ptBar_(d)
      + '<div class="kpis">'
        + kpi('Watu wenye pointi / People with points', money(k.people), 'kati ya ' + money(k.listed) + ' walioorodheshwa / of ' + money(k.listed) + ' listed')
        + kpi('Jumla ya pointi / Total points', money(k.points))
        + kpi('Wastani / Average', k.average == null ? '—' : String(k.average))
        + kpi('Gharama ya bonasi / Bonus cost', hasLadder ? 'TZS ' + money(k.cost.amount) : '—', hasLadder ? (k.cost.premium ? money(k.cost.premium) + ' wa PREMIUM kwa neno / ' + money(k.cost.premium) + ' in PREMIUM by word' : 'ikiwa wote wangelipwa / if everyone were paid') : 'hakuna ngazi / no ladder')
        + kpi('Wamewekwa imelipwa / Marked paid', money(k.paid), null, k.paid ? 'good' : '')
        + kpi('Waliozuiwa / Blacklisted', money(k.blacklisted))
      + '</div>' + notes + bonusTable_(d.amounts) + ptPilot_(d);
    /* Each figure is read by its own key: the core draws the total row from the same columns with an object of its own that has no `parts`, and a getter
       that reached into `r.parts` threw there (found in the first real-browser run). A part that was not measured is null, so a column nobody was measured in
       has a blank total and not a nought. The copy keeps every field of the row: the card and the payment read the row they are handed. */
    S.rows = (d.rows || []).map(function(r){
      var o = {}, p = r.parts || {}, k;
      for (k in r) if (Object.prototype.hasOwnProperty.call(r, k)) o[k] = r[k];
      o.pcalls = p.calls == null ? null : p.calls; o.pperf = p.performance == null ? null : p.performance;
      o.ptasks = p.checklist == null ? null : p.checklist; o.pfollow = p.followup == null ? null : p.followup;
      o.weak = r.weak > 0 ? r.weak : null;     // the weaknesses logged on the Recommendations tab (handbook Part 265): information, never part of a total
      return o;
    });
    /* The columns that only a ladder fills (level, bonus, word, paid) are drawn only once a ladder is set: before it, the screen is what the pilot is for (what each person
       earned and from what), not four empty columns. The status column is drawn only when some row needs a look. */
    var showStatus = S.rows.some(function(r){ return !!PT_STATUS_TABLE_[r.status]; });
    S.cols = [col('role', t('Role')), col('name', t('Name')),
      col('pcalls', t('Calls'), 'num'), col('pperf', t('Performance'), 'num'), col('ptasks', t('Tasks'), 'num'), col('pfollow', t('Follow-up'), 'num'),
      col('total', t('Total'), 'num')];
    /* THE WEAKNESSES LOGGED AGAINST A PERSON THAT WEEK, on the Recommendations tab (handbook Part 265; the owner's "feeds points"): a column of its own after the total, drawn only when
       somebody has one. It is information: it is in no source, no weight and no total, so no person's points, level or bonus moves by it until the owner gives it a number. */
    if (S.rows.some(function(r){ return r.weak > 0; })) S.cols.push(col('weak', t('Weaknesses'), 'num'));
    if (hasLadder) S.cols.push(
      { key: 'level', label: t('Level'), kind: 'chip', get: function(r){ return r.blacklisted ? '' : (r.level || ''); }, chip: function(r){ return r.locked && r.locked.length ? 'warn' : r.level ? 'ok' : 'mut'; } },
      col('amount', t('Bonus (TZS)'), 'money'),
      col('word', t('Word')));
    if (showStatus) S.cols.push(
      { key: 'status', label: t('Status'), kind: 'chip', get: function(r){ return PT_STATUS_TABLE_[r.status] ? t(PT_STATUS_TABLE_[r.status]) : ''; }, chip: function(r){ return ptStatusCls_(r.status); } });
    if (hasLadder) S.cols.push(
      { key: 'paidcol', label: t('Paid'), kind: 'chip', get: function(r){ return r.paid ? t('Yes') : ''; }, chip: function(r){ return r.paid ? 'ok' : 'mut'; } });
    // The list of a person's teams is the LAST column, whichever of the columns above are drawn (handbook Part 326: "anywhere else that sounds similar since some staff have 20 teams
    // and its so vast", the owner, 26 Dec 2026).
    S.cols.push(col('teams', t('Teams')));
    ONROW = ptRow_;
    // the role sorter on the list card's title line (bonus.js: one for the three lists)
    S.listHead = bonusRoleBox_(S.rows);
    S.foot = bonusT_('{n} listed', { n: money(S.rows.length) }) + ' · ' + t('tap a row for the details and to mark it paid') + ' · ' + t('blank = not measured');
    S.tail = ptTail_(d);
  });
};

/* =====================================================================================
   THE ADMIN'S THREE CARDS, under the table (S.tail, as accom.js and deduct.js draw theirs). Each is read fresh, saved whole, and
   told in words when it was refused; a row that cannot be read is said in red and is only started afresh when the admin agrees.
   ===================================================================================== */
function ptTail_(d){ return d && d.config && allowed('settings') ? ptWeightsCard_(d) + ptLadderCard_(d) + ptBlackCard_(d) : ''; }
function ptBroken_(src, what){
  return src === 'invalid'
    ? '<div class="note bad">Safu ya ' + what + ' kwenye Settings haisomeki: inaonekana kama haijawekwa hadi uhifadhi hapa (utaulizwa kwanza) au uirekebishe kwenye Settings.'
      + ' / The ' + what + ' row in Settings cannot be read: it reads as not set until you save here (you are asked first) or correct it in Settings.</div>' : '';
}
function ptSaved_(what){ S.ptDraft = {}; toast('Imehifadhiwa: ' + what + '. / Saved: ' + what + '.'); render({ force: true }); }
function ptRefused_(e){ toast('Haikuhifadhiwa / NOT saved: ' + ptErr_(e), true); }
function ptAsk_(invalid){ return !invalid || confirm('Safu hii haisomeki. Kuianza upya kutafuta kilichopo. Endelea? / This row cannot be read. Saving starts it afresh and writes over what is there. Go on?'); }

var PT_WLABELS_ = [['calls', 'Simu: pointi kwa kila mteja / Calls: points for each customer talked to'],
  ['performance', 'Utendaji: pointi kwa kila asilimia / Performance: points for each percentage point'],
  ['perfCap', 'Kikomo cha asilimia moja ya utendaji / The most one measure may count (%)'],
  ['checklist', 'Kazi kwa wakati / A daily task on time'], ['checklistLate', 'Kazi kwa kuchelewa / A daily task late'],
  ['followup', 'Mteja wa ziara ya ufuatiliaji wa imprest / An imprest follow-up customer visited'],
  ['followupPaid', 'Nyongeza: mteja aliyelipa baada ya ziara iliyohakikiwa / Extra: a verified visit whose customer then paid']];
function ptWeightsCard_(d){
  var w = d.config.weights || {}, def = d.config.defaults || {};
  return '<div class="card" id="ptWeightsCard"><div class="card-h">Uzito wa pointi / Point weights<span class="sub">admin pekee / admin only</span></div><div style="padding:12px 14px">'
    + ptBroken_(d.config.source && d.config.source.weights, 'uzito wa pointi / points weights')
    + '<div class="sub" style="margin:0 0 8px">Thamani za kuanzia ni zangu, si zako: jaribio ndilo linaloonyesha zipi zinafaa. / The starting values are mine, not yours: the pilot is what shows which fit.</div>'
    + '<div class="facts" style="max-width:640px">'
    + PT_WLABELS_.map(function(p){ return ptField_(p[1] + ' <span class="sub">(kuanzia / starting ' + esc(def[p[0]]) + ')</span>', ptIn_('ptW_' + p[0], w[p[0]], ' type="number" min="0" step="any"')); }).join('')
    + '</div><button class="btn" type="button" onclick="ptWeightsSave_()">Hifadhi / Save</button>'
    + (d.config.source && d.config.source.weights !== 'none' ? '<button class="btn ghost" type="button" style="margin-left:6px" onclick="ptWeightsClear_()">Rudisha thamani za kuanzia / Back to the starting values</button>' : '')
    + '</div></div>';
}
function ptWeightsSave_(){
  var d = S.pts, weights = {};
  PT_WLABELS_.forEach(function(p){ weights[p[0]] = ptBox_('ptW_' + p[0]); });
  var invalid = d.config.source && d.config.source.weights === 'invalid';
  if (!ptAsk_(invalid)) return;
  srv('pointsConfigSave', { what: 'weights', weights: weights, overwriteUnreadable: invalid ? true : undefined })
    .then(function(){ ptSaved_('uzito / the weights'); }).catch(ptRefused_);
}
function ptWeightsClear_(){
  if (!confirm('Rudisha uzito wote kwenye thamani za kuanzia? / Put every weight back to its starting value?')) return;
  var invalid = S.pts.config.source && S.pts.config.source.weights === 'invalid';
  srv('pointsConfigClear', { what: 'weights', overwriteUnreadable: invalid ? true : undefined })
    .then(function(){ ptSaved_('uzito wa kuanzia / the starting weights'); }).catch(ptRefused_);
}

function ptLadderRole_(){ return S.ptRole || '*'; }
function ptLadderCard_(d){
  var roles = d.roles || [], ladders = d.config.ladders || {}, role = ptLadderRole_();
  var by = {}; (ladders[role] || []).forEach(function(x){ by[x.level] = x; });
  var opts = '<option value="*"' + (role === '*' ? ' selected' : '') + '>Ngazi ya wote / The general ladder (every role with none of its own)' + (ladders['*'] ? ' · imewekwa / set' : '') + '</option>'
    + roles.map(function(r){ return '<option value="' + esc(r) + '"' + (role === r ? ' selected' : '') + '>' + esc(r) + (ladders[r] ? ' · ina ngazi yake / has its own' : '') + '</option>'; }).join('');
  var src = function(id, sel){
    return '<select id="' + id + '" onchange="ptD_(this)" aria-label="Sharti la shughuli / Activity condition"><option value="">—</option>'
      + ['calls', 'performance', 'checklist', 'followup'].map(function(s){ return '<option value="' + s + '"' + (sel === s ? ' selected' : '') + '>' + esc(PT_SRC_[s]) + '</option>'; }).join('') + '</select>';
  };
  var rows = PT_LEVELS_.map(function(L){
    var x = by[L] || {}, need = x.need || {};
    var pre = 'ptL_' + L + '_';
    return '<tr><td><b>' + L + '</b></td>'
      + '<td>' + ptIn_(pre + 'min', x.min, ' type="number" min="0" step="1" style="width:90px" aria-label="Pointi za kuanzia / Points it begins at"') + '</td>'
      + '<td>' + (L === 'PREMIUM' ? ptIn_(pre + 'word', x.word, ' maxlength="20" style="width:120px" placeholder="PREMIUM" aria-label="Neno / The word"') : ptIn_(pre + 'bonus', x.bonus, ' type="number" min="0" step="1" style="width:110px" aria-label="Bonasi (TZS) / Bonus (TZS)"')) + '</td>'
      + '<td>' + src(pre + 'src', ptV_(pre + 'src', need.source || '')) + ' ' + ptIn_(pre + 'nmin', need.min, ' type="number" min="1" step="1" style="width:80px" aria-label="Pointi za sharti / Points the condition asks for"') + '</td></tr>';
  }).join('');
  return '<div class="card" id="ptLadderCard"><div class="card-h">Ngazi za pointi / Level ladders<span class="sub">admin pekee / admin only</span></div><div style="padding:12px 14px">'
    + ptBroken_(d.config.source && d.config.source.ladders, 'ngazi za pointi / points ladders')
    + '<div class="fld" style="max-width:520px;margin:0 0 8px"><label for="ptLadderRole">Wadhifa / Role</label><select id="ptLadderRole" onchange="ptLadderPick_(this.value)" aria-label="Wadhifa / Role">' + opts + '</select></div>'
    + (ladders[role] ? '<div class="sub" style="margin:0 0 8px">Ngazi hii imewekwa. / This ladder is set.</div>'
                     : '<div class="note" style="margin:0 0 8px">' + (role === '*' ? 'Ngazi ya wote haijawekwa. ' : 'Wadhifa huu hauna ngazi yake: unatumia ngazi ya wote, kama ipo. ') + '/ ' + (role === '*' ? 'The general ladder is not set. ' : 'This role has no ladder of its own: it uses the general one, if there is one. ') + 'Jaza kiwango kimoja au zaidi kisha uhifadhi. / Fill in one or more levels, then save.</div>')
    + ((d.amounts || []).some(function(a){ return a.role === role && a.half; }) || role === '*'
        ? '<div class="note" style="margin:0 0 8px">Ofisi za PMO (Early Collection, PMO Collection, Recovery) hupata nusu ya kiasi cha ngazi ya wote; pointi zinahesabiwa vilevile. Ngazi ya wadhifa wenyewe hulipwa kama ilivyoandikwa. / The PMO office roles (Early Collection, PMO Collection, Recovery) get half the money of the general ladder; points are counted the same. A ladder typed for the role itself is paid as typed.</div>'
        : '')
    + '<div class="scroll"><table class="tbl"><thead><tr><th>Kiwango / Level</th><th>Pointi za kuanzia / Begins at</th><th>Bonasi (TZS) au neno / Bonus (TZS) or word</th><th>Sharti la shughuli (hiari) / Activity condition (optional)</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
    + '<div class="sub" style="margin:6px 0 8px">Kiwango kisichojazwa hakimo kwenye ngazi. PREMIUM hulipwa kwa neno, si kiasi. Sharti la shughuli: kiwango kimefungwa hadi chanzo kimoja kitoe angalau pointi hizo. / A level left empty is not in the ladder. PREMIUM is paid by a word, not an amount. An activity condition holds a level back until one source has given at least that many points.</div>'
    + '<button class="btn" type="button" onclick="ptLadderSave_()">Hifadhi / Save</button>'
    + (ladders[role] ? '<button class="btn ghost" type="button" style="margin-left:6px" onclick="ptLadderClear_()">Ondoa ngazi hii / Take this ladder off</button>' : '')
    + '</div></div>';
}
function ptLadderRedraw_(){ var c = document.getElementById('ptLadderCard'); if (c && S.pts && S.pts.config) { c.outerHTML = ptLadderCard_(S.pts); S.tail = ptTail_(S.pts); } }
function ptLadderPick_(role){
  S.ptRole = role || '*';
  var dr = ptDraft_(); Object.keys(dr).forEach(function(k){ if (k.indexOf('ptL_') === 0) delete dr[k]; });
  ptLadderRedraw_();
  var s = document.getElementById('ptLadderRole'); if (s) s.focus();
}
function ptUseSuggestion_(){
  var sug = S.pts && S.pts.suggest; if (!sug) return;
  var dr = ptDraft_(); Object.keys(dr).forEach(function(k){ if (k.indexOf('ptL_') === 0) delete dr[k]; });
  sug.forEach(function(x){ dr['ptL_' + x.level + '_min'] = String(x.min); });
  ptLadderRedraw_();
  var c = document.getElementById('ptLadderCard'); if (c && c.scrollIntoView) c.scrollIntoView();
  toast('Pointi za kuanzia zimejazwa kwenye ngazi ya ' + (ptLadderRole_() === '*' ? 'wote' : ptLadderRole_()) + ': ongeza bonasi kisha uhifadhi. / The starting points are filled into the ' + (ptLadderRole_() === '*' ? 'general' : ptLadderRole_()) + ' ladder: add the bonus, then save.');
}
function ptLadderSave_(){
  var d = S.pts, role = ptLadderRole_(), levels = [];
  PT_LEVELS_.forEach(function(L){
    var pre = 'ptL_' + L + '_';
    var min = ptBox_(pre + 'min'), bonus = L === 'PREMIUM' ? '' : ptBox_(pre + 'bonus'), word = L === 'PREMIUM' ? ptBox_(pre + 'word') : '';
    var nsrc = ptBox_(pre + 'src'), nmin = ptBox_(pre + 'nmin');
    if (min === '' && bonus === '' && word === '' && nsrc === '' && nmin === '') return;              // a level with nothing typed is not in this ladder
    levels.push({ level: L, min: min, bonus: bonus, word: word, needSource: nsrc, needMin: nmin });
  });
  var invalid = d.config.source && d.config.source.ladders === 'invalid';
  if (!ptAsk_(invalid)) return;
  srv('pointsConfigSave', { what: 'ladder', role: role, levels: levels, overwriteUnreadable: invalid ? true : undefined })
    .then(function(){ ptSaved_('ngazi ya ' + (role === '*' ? 'wote' : role) + ' / the ' + (role === '*' ? 'general' : role) + ' ladder'); }).catch(ptRefused_);
}
function ptLadderClear_(){
  var role = ptLadderRole_();
  if (!confirm('Ondoa ngazi ya ' + (role === '*' ? 'wote' : role) + '? Hakuna atakayepewa kiwango kwa ngazi hiyo. / Take off the ' + (role === '*' ? 'general' : role) + ' ladder? Nobody is given a level by it any more.')) return;
  srv('pointsConfigClear', { what: 'ladder', role: role })
    .then(function(){ ptSaved_('ngazi imeondolewa / the ladder is off'); }).catch(ptRefused_);
}

function ptBlackText_(d){ return (d.config.blacklist || []).map(function(e){ return e.name + (e.note ? ' | ' + e.note : ''); }).join('\n'); }
function ptBlackCard_(d){
  var list = d.config.blacklist || [];
  return '<div class="card" id="ptBlackCard"><div class="card-h">Orodha ya waliozuiwa / Blacklist<span class="sub">admin pekee / admin only</span></div><div style="padding:12px 14px">'
    + ptBroken_(d.config.source && d.config.source.blacklist, 'orodha ya waliozuiwa / blacklist')
    + '<div class="sub" style="margin:0 0 6px">Jina moja kwa kila mstari, na sababu hiari baada ya "|". Wanaonekana na pointi zao, bila kiwango wala bonasi. / One name on each line, and an optional reason after "|". They are shown with their points and are given no level and no bonus.</div>'
    + '<textarea id="ptBlackText" rows="6" style="width:100%;max-width:640px" oninput="ptD_(this)">' + esc(ptV_('ptBlackText', ptBlackText_(d))) + '</textarea>'
    + '<div style="margin-top:8px"><button class="btn" type="button" onclick="ptBlackSave_()">Hifadhi / Save</button>'
    + (list.length ? '<button class="btn ghost" type="button" style="margin-left:6px" onclick="ptBlackClear_()">Futa orodha / Empty the list</button>' : '') + '</div>'
    + '</div></div>';
}
function ptBlackSave_(){
  var d = S.pts, text = (document.getElementById('ptBlackText') || {}).value || '';
  var invalid = d.config.source && d.config.source.blacklist === 'invalid';
  if (!ptAsk_(invalid)) return;
  srv('pointsConfigSave', { what: 'blacklist', list: text, overwriteUnreadable: invalid ? true : undefined })
    .then(function(){ ptSaved_('orodha ya waliozuiwa / the blacklist'); }).catch(ptRefused_);
}
function ptBlackClear_(){
  if (!confirm('Futa orodha yote ya waliozuiwa? / Empty the whole blacklist?')) return;
  var invalid = S.pts.config.source && S.pts.config.source.blacklist === 'invalid';
  if (!ptAsk_(invalid)) return;
  srv('pointsConfigClear', { what: 'blacklist', overwriteUnreadable: invalid ? true : undefined })
    .then(function(){ ptSaved_('orodha imefutwa / the blacklist is empty'); }).catch(ptRefused_);
}
