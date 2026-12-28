/* accom -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it was inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/accom.js?v=BUILD. */

/* =====================================================================================
   WEEKLY ACCOMMODATION (handbook Part 218). The owner, 12 Dec 2026:

     "Managers request weekly accommodation but that must be on performance conditions
      benchmark so when a role marked for weekly accommodation user, they'll always see their
      progress and can automatically go to weekly accommodation report if they meet set
      targets unless they don't -- so finance manager will be granted accommodation tab and
      only get weekly list there that is automated like from gmos and managers who achieved
      the last week benchmark set for accommodation -- they pay that every Monday using last
      week report."

   TWO TABS. `accom` is a leader's own progress against their role's benchmark -- last FULL
   week's sales, collection and recovery for their own teams, against whatever the admin has
   set for their role (nothing, if the role is not enrolled). `accomrep` is Finance's
   automated weekly list of everyone enrolled, company-wide, with Mark as paid; for the admin
   it also carries the benchmark settings card, under the board (S.tail, the same hook
   deduct.js's commission settings card uses). `accomrep` is one of the three screens of the
   weekly bonus (bonus.js): every week has its own list, chosen by the week bar (handbook Part 322).
   Server side: api/_lib/portal-core.js's accommodationMine / accommodationReport /
   accommodationMarkPaid / accommodationBenchGet / accommodationBenchSave /
   accommodationBenchClear; the pure rule in api/_lib/accommodation.js.
   ===================================================================================== */

/** true / false / null -> a chip class, the same three-state reading accomMet uses: a real
    pass is good, a real miss is bad, "not measured yet" is a plain chip, never a false pass. */
function accomMetCls_(v){ return v === true ? 'ok' : v === false ? 'bad' : 'mut'; }
function accomMetWord_(v){ return v === true ? 'Imefikiwa / Met' : v === false ? 'Haijafikiwa / Not met' : 'Bado haijapimwa / Not measured yet'; }
function accomPctChip_(v, pass){ return v == null ? '<span class="chip mut">—</span>' : '<span class="chip ' + (pass === true ? 'ok' : pass === false ? 'bad' : 'mut') + '">' + esc(v.toFixed(1)) + '%</span>'; }

/* THE LEADER'S OWN TAB: not enrolled (their role has no benchmark, or their role is not one of
   the seven that can be), or this week so far against last full week's benchmark. One person,
   one week -- no table, the same shape My Commission's own screen has for a figure that is
   nobody else's.

   AND THE SUPERVISING VIEW OF THIS TAB (handbook Part 331). The owner, 26 Dec 2026:
     "am the admin and i cant supervise / crosscheck (Malazi / Accommodation: Wadhifa wako hauingii kwenye malazi ya kila wiki. /
      Your role does not take part in weekly accommodation.)"
   A person whose own role is not enrolled was shown that one line and nothing else, so the admin, who answers for the whole scheme, could not see what any leader's
   tab says. Now a person who is not enrolled AND may open Finance's list (the admin always; a role ticked for the Accommodation report or the Points report: the
   server's own gate on accommodationReport, nothing new) is shown EVERY enrolled leader here:
     * the last full week, the one each leader's own card judges, by Finance's list's own rows (accommodationReport with no week asked for: ONE working out, kept for
       the minute, so this list and Finance's cannot differ, and a leader's own card is worked out the same way);
     * each role's benchmark as the admin's card holds it (accommodationBenchGet), the roles with none named as not enrolled;
     * a tap on a row opens THAT leader's card, drawn by the builder their own tab uses (accomCardBody_).
   Nothing is worked out here and nothing is written: marking paid, the other weeks and the benchmarks stay on the Accommodation report, one button away. Anybody else
   who is not enrolled reads the line they always read. A read that fails is the screen's ordinary failure (the core keeps a good screen up and says so otherwise). */

/** WHY A LEADER WHOSE FIGURES PASS READS "NOT MET": the leadership paperwork (Hope Admin: the appointment letter and the training confirmation) withholds the week once
    its grace has ended. The server has always sent the state beside the verdict (onboarding, handbook Part 219) and no screen said it. '' when that is not the reason. */
function accomBlockedNote_(o){
  if (!o || o.state !== 'blocked') return '';
  return '<div class="note bad" style="margin-top:8px">Malazi hayatolewi: hati ya uteuzi na uthibitisho wa mafunzo havijakamilika kwenye Hope Admin'
    + (o.deadline ? ' (neema iliisha ' + esc(o.deadline) + ')' : '') + '. Vikikamilika, wiki huhukumiwa kwa takwimu zake.'
    + ' / Accommodation is withheld: the appointment letter and the training confirmation are not both in on Hope Admin'
    + (o.deadline ? ' (the grace ended ' + esc(o.deadline) + ')' : '') + '. Once both are in, the week is judged on its figures.</div>';
}
/** THE LEADER'S CARD, ONE BUILDER: the verdict, why it is withheld if the paperwork withholds it, the three figures against the role's benchmark, the amount, the teams.
    `d` is accommodationMine's answer on the leader's own tab, and the same fields taken from the leader's row of Finance's list in the supervising drawer. */
function accomCardBody_(d){
  var b = d.bench || {}, per = d.per || {};
  var tone = function(v){ return accomMetCls_(v) === 'ok' ? 'good' : accomMetCls_(v) === 'bad' ? 'bad' : ''; };
  var pct = function(v){ return v == null ? '\u2014' : v.toFixed(1) + '%'; };
  var bar_ = function(v){ return v == null ? null : 'kiwango / target ' + v + '%'; };
  var teams = d.teams && d.teams.join ? d.teams.join(', ') : String(d.teams || '');
  return '<div class="note' + (d.met === true ? '' : d.met === false ? ' bad' : '') + '">' + accomMetWord_(d.met)
      + (d.met === true ? ' — malazi ya TZS ' + money(b.amount) + ' yanatarajiwa Jumatatu. / accommodation of TZS ' + money(b.amount) + ' is expected Monday.' : '') + '</div>'
    + accomBlockedNote_(d.onboarding)
    + (d.weekNote ? '<div class="note bad" style="margin-top:8px">⚠ ' + esc(d.weekNote) + '</div>' : '')
    + '<div class="kpis" style="margin-top:10px">'
      + kpi('Mauzo / Sales', pct(d.sales), bar_(b.sales), tone(per.sales))
      + kpi('Makusanyo / Collection', pct(d.collection), bar_(b.collection), tone(per.collection))
      + kpi('Marejesho / Recovery', pct(d.recovery), bar_(b.recovery), tone(per.recovery))
      + kpi('Malipo ya wiki / Weekly amount', 'TZS ' + money(b.amount), 'ikiwa yote yametimia / if all three are met')
    + '</div>'
    + (teams ? '<div class="sub" style="margin-top:8px">Timu / Teams: ' + esc(teams) + '</div>' : '');
}
/** What the tab says of the person's OWN role when it is not enrolled: the two lines it always had. */
function accomOwnWords_(d){
  return d.role
    ? 'Wadhifa wako (' + esc(d.role) + ') haujawekewa kiwango cha malazi na admin, kwa hiyo huingii kwenye malipo ya kila wiki.'
      + ' / Your role (' + esc(d.role) + ') has no accommodation benchmark set by the admin, so you are not enrolled in the weekly payout.'
    : 'Wadhifa wako hauingii kwenye malazi ya kila wiki.'
      + ' / Your role does not take part in weekly accommodation.';
}
function accomOwnNote_(d){ return '<div class="note">' + accomOwnWords_(d) + '</div>'; }
/** A tab of cards only: no list, no row handler, nothing under it (a visit that drew the supervising list before must not leave it behind). */
function accomNoList_(){ S.rows = []; S.cols = []; ONROW = null; S.foot = ''; S.tail = ''; }
VIEWS.accom = function(){
  return srv('accommodationMine', {}).then(function(d){
    S.accomMine = d;
    if (d.enrolled) {
      accomNoList_();
      HEAD = '<div class="card"><div class="card-h">🏠 Malazi / Accommodation<span class="sub">' + esc(d.role) + ' · wiki ya / week of ' + esc(d.week) + '</span></div>'
        + '<div style="padding:12px 14px">' + accomCardBody_(d) + '</div></div>';
      return;
    }
    if (!allowed('accomrep')) {                    // nobody else's accommodation is theirs to read: the line the tab always showed
      accomNoList_();
      HEAD = '<div class="card"><div class="card-h">🏠 Malazi / Accommodation</div>'
        + '<div style="padding:12px 14px">' + accomOwnNote_(d) + '</div></div>';
      return;
    }
    return modLoad_('bonus').then(function(){ return Promise.all([srv('accommodationReport', {}), srv('accommodationBenchGet', {})]); }).then(function(a){ accomWatchDraw_(d, a[0] || {}, a[1] || {}); });
  });
};

/* ---- the supervising view: everybody's week on the leaders' own tab (the note above VIEWS.accom) ---- */
/** The columns of a list of enrolled leaders: Finance's report and the supervising view draw the same ones.
    The list of a leader's teams is the LAST column (handbook Part 326: "anywhere else that sounds similar since some staff have 20 teams and its so vast", the owner, 26 Dec 2026). */
function accomCols_(){
  return [col('role', t('Role')), col('name', t('Name')),
    {key: 'sales', label: t('Sales'), kind: 'num', total: false, get: function(r){ return r.sales == null ? '' : r.sales.toFixed(1); }},
    {key: 'collection', label: t('Collection'), kind: 'num', total: false, get: function(r){ return r.collection == null ? '' : r.collection.toFixed(1); }},
    {key: 'recovery', label: t('Recovery'), kind: 'num', total: false, get: function(r){ return r.recovery == null ? '' : r.recovery.toFixed(1); }},
    {key: 'met', label: t('Status'), kind: 'chip', get: function(r){ return !r.name ? '' : r.met === true ? t('Met') : r.met === false ? t('Not met') : t('Not yet'); }, chip: function(r){ return accomMetCls_(r.met); }},
    col('amount', t('Amount'), 'money'),
    {key: 'paid', label: t('Paid'), kind: 'chip', get: function(r){ return !r.name ? '' : r.paid ? t('Yes') : t('No'); }, chip: function(r){ return r.paid ? 'ok' : 'mut'; }},
    col('teams', t('Teams'))];
}
/* THE TWO LISTS' OWN WORDS IN SWAHILI (the lists speak one language at a time: handbook Part 338, the note in bonus.js), word for word from the two-language labels
   they replace; the words the three lists share (Role, Name, Status, Paid, Yes, No, Teams, Not yet, Sales, Collection, Recovery, the week, the sorter's) are in
   bonus.js, which both lists load before they draw. */
if (typeof words_ === 'function') words_({
  'Amount': 'Kiasi', 'Met': 'Imefikiwa', 'Not met': 'Haijafikiwa', '{n} enrolled': '{n} wameandikishwa', '{n} met the benchmark': '{n} wamefikia kiwango',
  'tap a row to see the leader\'s card': 'gusa safu kuona kadi ya kiongozi', 'tap a row to mark paid or take it back': 'gusa safu kuweka imelipwa au kubatilisha'
});
/** The line under either list: the week, how many are enrolled, how many met the benchmark, and what a tap does (`tap`: the words, already in the language shown). */
function accomFoot_(from, to, n, met, tap){
  return bonusT_('Week {a} \u2192 {b}', { a: from, b: to }) + ' \u00b7 ' + bonusT_('{n} enrolled', { n: money(n) }) + ' \u00b7 ' + bonusT_('{n} met the benchmark', { n: money(met) }) + ' \u00b7 ' + tap;
}
/** Each role and the bar it is judged by, as the admin's card holds them; a role with none is not enrolled. `n` = how many of the list each role has. */
function accomBenchLines_(b, n){
  var bench = b.bench || {}, on = [], off = [];
  (b.roles || []).forEach(function(r){ (bench[r] ? on : off).push(r); });
  var rows = on.map(function(r){
    var x = bench[r];
    return '<tr><td><b>' + esc(r) + '</b></td><td class="r">' + esc(x.sales) + '%</td><td class="r">' + esc(x.collection) + '%</td><td class="r">' + esc(x.recovery) + '%</td>'
      + '<td class="r">' + money(x.amount) + '</td><td class="r">' + money(n[r] || 0) + '</td></tr>';
  }).join('');
  return (on.length
      ? '<div class="scroll" style="margin-top:10px"><table class="tbl" id="accomWatchBench"><thead><tr><th>Wadhifa / Role</th><th class="r">Mauzo / Sales</th><th class="r">Makusanyo / Collection</th>'
        + '<th class="r">Marejesho / Recovery</th><th class="r">Malipo ya wiki TZS / Weekly amount</th><th class="r">Viongozi / Leaders</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      : '')
    + (off.length ? '<div id="accomWatchOff" style="margin-top:8px;font-size:12px;line-height:1.45;color:var(--mut)">Hawajaandikishwa, hawana kiwango / Not enrolled, no benchmark: ' + esc(off.join(', ')) + '</div>' : '');
}
function accomWatchDraw_(mine, rep, b){
  var rows = rep.rows || [], met = 0, miss = 0, wait = 0, held = 0, owed = 0, n = {}, withBench = 0;
  (b.roles || []).forEach(function(r){ if ((b.bench || {})[r]) withBench++; });
  rows.forEach(function(r){
    if (r.met === true) { met++; owed += r.amount || 0; } else if (r.met === false) miss++; else wait++;
    if (r.onboarding && r.onboarding.state === 'blocked') held++;
    n[r.role] = (n[r.role] || 0) + 1;
  });
  // what a row's drawer needs of this answer goes WITH the row handler: the core remembers a screen by its rows and its handler, and a list drawn again from memory
  // must open the card of the week it shows
  var ctx = { week: rep.weekOf, bench: b.bench || {}, weekNote: rep.weekNote || null };
  HEAD = '<div class="card" id="accomWatchCard"><div class="card-h">\ud83c\udfe0 Malazi / Accommodation<span class="sub">usimamizi / supervising \u00b7 wiki ya / week of '
      + esc(rep.weekOf) + ' \u2192 ' + esc(rep.weekEnd) + '</span></div>'
    + '<div style="padding:12px 14px">'
    + '<div class="note">Unasimamia: hapa kuna kila kiongozi aliyeandikishwa, kwa wiki iliyopita kamili (ile ile ya kadi zao), kwa takwimu zile zile za orodha ya Fedha. Gusa safu kuona kadi ya kiongozi.'
      + ' / You supervise: here is every enrolled leader, for the last full week (the same one their own cards show), by the same figures as Finance\'s list. Tap a row to see the leader\'s card.</div>'
    + '<div id="accomWatchOwn" style="margin-top:6px;font-size:12px;line-height:1.45;color:var(--mut)">' + accomOwnWords_(mine) + '</div>'
    + (b.source === 'invalid' ? '<div class="note bad" style="margin-top:8px">Safu ya viwango vya malazi kwenye Settings haisomeki: kila wadhifa unaonekana bila kiwango.'
      + ' / The accommodation benchmarks row in Settings cannot be read: every role shows with no benchmark.</div>' : '')
    + (rep.weekNote ? '<div class="note bad" style="margin-top:8px">\u26a0 ' + esc(rep.weekNote) + '</div>' : '')
    + (rep.payoutsReady === false ? '<div class="note bad" style="margin-top:8px">\u26a0 ' + esc(rep.note) + '</div>' : '')
    + '<div class="kpis" style="margin-top:10px">'
      + kpi('Wameandikishwa / Enrolled', money(rows.length), 'nyadhifa zenye kiwango / roles with a benchmark: ' + money(withBench))
      + kpi('Wamefikia kiwango / Met the benchmark', money(met), 'TZS ' + money(owed) + ' Jumatatu / on Monday', met ? 'good' : '')
      + kpi('Hawajafikia / Not met', money(miss), held ? money(held) + ' kati yao wamezuiwa na Hope Admin / of them withheld by Hope Admin' : null, miss ? 'bad' : '')
      + kpi('Bado haijapimwa / Not measured yet', money(wait), null)
    + '</div>'
    + accomBenchLines_(b, n)
    + (rows.length ? '' : '<div class="note" style="margin-top:10px">Hakuna kiongozi aliyeandikishwa wiki hiyo: hakuna wadhifa wenye kiwango, au hakuna timu inayomtaja kiongozi wa wadhifa wenye kiwango.'
      + ' / No leader is enrolled for that week: no role has a benchmark, or no team names a leader of a role that has one.</div>')
    + '<div style="margin-top:10px"><button class="btn sm ghost" type="button" onclick="return accomWatchReport_()">'
      + 'Ripoti ya malazi: wiki nyingine, kulipa na viwango / Accommodation report: other weeks, paying and the benchmarks</button></div>'
    + '</div></div>';
  S.tail = '';
  if (!rows.length) { S.rows = []; S.cols = []; ONROW = null; S.foot = ''; return; }
  S.rows = rows;
  S.cols = accomCols_();
  ONROW = function(r){ accomWatchRow_(r, ctx); };
  S.listHead = bonusRoleBox_(rows);          // the role sorter of the three lists (bonus.js)
  S.foot = accomFoot_(rep.weekOf, rep.weekEnd, rows.length, met, t('tap a row to see the leader\'s card'));
}
function accomWatchReport_(){ go('accomrep'); return false; }
/** One leader of the supervising list: their own card (the builder of their own tab), and under it what only a supervisor is shown: whether Finance has marked the week paid. */
function accomWatchRow_(r, w){
  w = w || {};
  drawer('<h3>' + esc(r.name) + '</h3><div class="sub">' + esc(r.role) + ' \u00b7 wiki ya / week of ' + esc(w.week || '') + '</div>'
    + '<div style="margin-top:10px">' + accomCardBody_({ bench: (w.bench || {})[r.role] || { amount: r.amount }, met: r.met, per: r.per, onboarding: r.onboarding, weekNote: w.weekNote,
        sales: r.sales, collection: r.collection, recovery: r.recovery, teams: r.teams }) + '</div>'
    + '<div class="facts" style="margin-top:10px"><div class="frow"><span>Imelipwa / Paid</span>'
      + (r.paid ? '<b>' + esc((r.paidAt || '').replace('T', ' ').slice(0, 16)) + ' \u00b7 ' + esc(r.paidBy || '\u2014') + '</b>' : '<span class="chip mut">Hapana / No</span>') + '</div></div>'
    + '<div class="sub" style="margin-top:8px">Hii ndiyo kadi anayoiona kiongozi huyu kwenye Malazi yake. Kulipa hufanyika kwenye Ripoti ya malazi. / This is the card this leader reads on their own Accommodation tab. Paying is done on the Accommodation report.</div>');
}

/* FINANCE'S AUTOMATED WEEKLY LIST: every enrolled leader, company-wide; tap a row to mark
   it paid or take that back; the admin's own benchmark card sits under the board. */
function accomRepRow_(r){
  drawer('<h3>' + esc(r.name) + '</h3><div class="sub">' + esc(r.role) + ' · ' + esc(r.teams || '—') + '</div>'
    + '<div class="facts">'
      + '<div class="frow"><span>Mauzo / Sales</span>' + accomPctChip_(r.sales, r.per ? r.per.sales : null) + '</div>'
      + '<div class="frow"><span>Makusanyo / Collection</span>' + accomPctChip_(r.collection, r.per ? r.per.collection : null) + '</div>'
      + '<div class="frow"><span>Marejesho / Recovery</span>' + accomPctChip_(r.recovery, r.per ? r.per.recovery : null) + '</div>'
      + '<div class="frow"><span>Hali / Status</span><span class="chip ' + accomMetCls_(r.met) + '">' + esc(accomMetWord_(r.met)) + '</span></div>'
      + '<div class="frow"><span>Kiasi / Amount</span><b>TZS ' + money(r.amount) + '</b></div>'
      + (r.paid ? '<div class="frow"><span>Imelipwa / Paid</span><b>' + esc((r.paidAt || '').replace('T', ' ').slice(0, 16)) + ' · ' + esc(r.paidBy || '—') + '</b></div>' : '')
    + '</div>'
    + accomBlockedNote_(r.onboarding)
    + (S.accomRep && S.accomRep.payoutsReady === false
        ? '<div class="note bad" style="margin-top:8px">' + esc(S.accomRep.note) + '</div>'
        : S.accomRep && S.accomRep.current && !r.paid
        ? '<div class="note" style="margin-top:8px">Wiki bado haijaisha: haiwezi kuwekwa "imelipwa". / The week is not over: it cannot be marked paid yet.</div>'
        : '<button class="btn w' + (r.paid ? ' ghost danger' : '') + '" id="accomPayBtn" style="margin-top:10px">'
          + (r.paid ? 'Batilisha "imelipwa" / Take back "paid"' : 'Weka "imelipwa" / Mark as paid') + '</button>'));
  if (!(S.accomRep && S.accomRep.payoutsReady === false)) {
    var btn = document.getElementById('accomPayBtn');
    if (btn) btn.onclick = function(){ accomMarkPaid_(r, !r.paid); };
  }
}
function accomMarkPaid_(r, paid){
  var week = (S.accomRep || {}).week;
  srv('accommodationMarkPaid', { periodStart: week, role: r.role, name: r.name, paid: paid })
    .then(function(){ toast(paid ? 'Imewekwa imelipwa. / Marked paid.' : 'Imebatilishwa. / Taken back.'); closeDrawer(); render({ force: true }); })
    .catch(function(e){ toast('Haikuhifadhiwa / NOT saved: ' + String((e && e.message) || e), true); });
}
VIEWS.accomrep = function(){
  return modLoad_('bonus').then(function(){ return srv('accommodationReport', { weekOf: S.args.weekOf || '' }); }).then(function(d){
    S.accomRep = d;
    S.args.weekOf = d.weekOf;                     // the arrows step from the week shown, not from the blank that means "last full week"
    if (d.future) {
      HEAD = bonusWeekBar_(d) + '<div class="note">' + esc(d.futureNote || '') + '</div>';
      S.rows = []; S.cols = []; ONROW = null; S.foot = ''; S.tail = '';
      return;
    }
    var rows = d.rows || [];
    var met = rows.filter(function(r){ return r.met === true; });
    var owed = met.reduce(function(s, r){ return s + (r.amount || 0); }, 0);
    var soFar = d.current ? 'hadi sasa / so far' : null;
    HEAD = bonusWeekBar_(d)
      + '<div class="kpis">'
      + kpi('Wameandikishwa / Enrolled', money(rows.length), 'wiki ya / week of ' + d.weekOf)
      + kpi('Wamefikia kiwango / Met the benchmark', money(met.length), soFar, met.length ? 'good' : '')
      + kpi('Kiasi cha wiki hiyo / Payout for the week', 'TZS ' + money(owed), soFar || 'ikiwa wote waliofikia wamelipwa / if everyone who met it is paid')
      + kpi('Imelipwa / Marked paid', money(rows.filter(function(r){ return r.paid; }).length), null)
      + '</div>'
      + (d.current ? '<div class="note bad">Wiki bado haijaisha: hii ni hadi sasa, hakuna cha kulipa bado. / The week is not over: this is so far, nothing is paid yet.</div>' : '')
      + (d.weekOf < d.lastFull ? '<div class="note">Wiki ya zamani: viwango vya malazi ni vya leo. / An earlier week: judged by the benchmarks set today.</div>' : '')
      + (d.payoutsReady === false ? '<div class="note bad">\u26a0 ' + esc(d.note) + '</div>' : '')
      + (d.weekNote ? '<div class="note bad">\u26a0 ' + esc(d.weekNote) + '</div>' : '')
      + bonusTable_(d.amounts);
    S.rows = rows;
    S.cols = accomCols_();
    ONROW = accomRepRow_;
    S.listHead = bonusRoleBox_(rows);        // the role sorter of the three lists (bonus.js)
    S.foot = accomFoot_(d.weekOf, d.weekEnd, rows.length, met.length, t('tap a row to mark paid or take it back'));
    if (allowed('settings')) {
      return srv('accommodationBenchGet', {}).then(function(b){ S.accomBench = b; S.tail = accomBenchPanel_(b); });
    }
    S.tail = '';
  });
};

/* THE ADMIN'S BENCHMARK CARD, under the board -- one role at a time, the same shape
   deduct.js's own commission-settings card (dedRatesPanel_) uses for a fixed set of fields.
   A role with no benchmark reads "not enrolled"; saving fills the four boxes in, and the
   role is enrolled from that save. */
function accomBenchPanel_(b){
  var roles = b.roles || [], bench = b.bench || {};
  var chosen = S.accomBenchRole || roles[0] || '';
  var cur = bench[chosen] || null;
  var broken = b.source === 'invalid'
    ? '<div class="note bad">Safu ya viwango vya malazi kwenye Settings haisomeki: kila wadhifa unaonekana bila kiwango hadi uhifadhi hapa au uirekebishe kwenye Settings.'
      + ' / The accommodation benchmarks row in Settings cannot be read: every role shows with no benchmark until you save here or correct it in Settings.</div>'
    : '';
  var pick = '<div class="fld" style="max-width:420px;margin:0 0 6px"><label for="accomBenchRole">Wadhifa / Role</label><select id="accomBenchRole" aria-label="Wadhifa / Role">'
    + roles.map(function(r){ return '<option value="' + esc(r) + '"' + (chosen === r ? ' selected' : '') + '>' + esc(r) + (bench[r] ? ' · ina kiwango / has a benchmark' : '') + '</option>'; }).join('')
    + '</select></div>';
  var fld = function(id, label, val){ return '<div class="fld"><label>' + label + '</label><input id="' + id + '" type="number" min="0" step="1" value="' + esc(val == null ? '' : val) + '"></div>'; };
  return '<div class="card" id="accomBenchCard"><div class="card-h">Kiwango cha malazi / Accommodation benchmark<span class="sub">admin pekee / admin only</span></div>'
    + '<div style="padding:12px 14px">' + broken + pick
    + (cur ? '<div class="sub" style="margin:0 0 8px">Wadhifa ' + esc(chosen) + ' ameandikishwa. / Role ' + esc(chosen) + ' is enrolled.</div>'
           : '<div class="note" style="margin:0 0 8px">Wadhifa ' + esc(chosen) + ' hajaandikishwa: jaza na uhifadhi ili aandikishwe. / Role ' + esc(chosen) + ' is not enrolled: fill in and save to enrol.</div>')
    + '<div class="facts" style="max-width:520px">'
      + fld('accomBenchSales', 'Mauzo (%) / Sales target (%)', cur && cur.sales)
      + fld('accomBenchCollection', 'Makusanyo (%) / Collection target (%)', cur && cur.collection)
      + fld('accomBenchRecovery', 'Marejesho (%) / Recovery target (%)', cur && cur.recovery)
      + fld('accomBenchAmount', 'Malipo ya wiki (TZS) / Weekly amount (TZS)', cur && cur.amount)
    + '</div>'
    + '<button class="btn" type="button" id="accomBenchSave">Hifadhi / Save</button>'
    + (cur ? '<button class="btn ghost" type="button" id="accomBenchClear" style="margin-left:6px">Ondoa kwenye malazi / Remove from accommodation</button>' : '')
    + '</div></div>';
}
/* THE CARD'S HANDLERS: at every paint (wireForms, the core's), and again when the card is drawn anew on the page. Assignments only: safe to repeat. */
function wireAccomBench_(){
  var role = document.getElementById('accomBenchRole');
  if (role) role.onchange = function(e){ accomBenchChange_(e); };
  var save = document.getElementById('accomBenchSave');
  if (save) save.onclick = function(){ accomBenchSave_(); };
  var clear = document.getElementById('accomBenchClear');
  if (clear) clear.onclick = function(){ accomBenchClear_(); };
}
/* THE CARD IS DRAWN AGAIN WHEN ANOTHER ROLE IS CHOSEN, AND IT MUST BE WIRED AGAIN (the owner, 24 Dec 2026: the setting "doesnt recover the data saved for the roles after rechoosing another role": the card replaced on the page
   had boxes that did nothing, so a second choice left the first role's figures in them). S.tail is made again too, so that a repaint draws the role now chosen. */
function accomBenchRedraw_(){
  var html = accomBenchPanel_(S.accomBench || {});
  S.tail = html;
  var c = document.getElementById('accomBenchCard'); if (c) { c.outerHTML = html; wireAccomBench_(); }
}
function accomBenchChange_(e){
  var t = e.target; if (!t || t.id !== 'accomBenchRole') return;
  S.accomBenchRole = t.value; accomBenchRedraw_();
  var s = document.getElementById('accomBenchRole'); if (s) s.focus();
}
function accomBenchSave_(){
  var role = (document.getElementById('accomBenchRole') || {}).value;
  var bench = { sales: (document.getElementById('accomBenchSales') || {}).value, collection: (document.getElementById('accomBenchCollection') || {}).value,
    recovery: (document.getElementById('accomBenchRecovery') || {}).value, amount: (document.getElementById('accomBenchAmount') || {}).value };
  srv('accommodationBenchSave', { role: role, bench: bench })
    .then(function(r){ toast('Imehifadhiwa: ' + role + '. / Saved: ' + role + '.'); S.accomBench.bench[role] = r.bench; accomBenchRedraw_(); render({ force: true }); })
    .catch(function(e){ toast('Haikuhifadhiwa / NOT saved: ' + String((e && e.message) || e), true); });
}
function accomBenchClear_(){
  var role = (document.getElementById('accomBenchRole') || {}).value;
  if (!confirm('Ondoa ' + role + ' kwenye malazi? Hataandikishwa tena hadi kiwango kipya kiwekwe. / Remove ' + role + ' from accommodation? They are not enrolled again until a new benchmark is set.')) return;
  srv('accommodationBenchClear', { role: role })
    .then(function(){ toast(role + ': ameondolewa. / removed.'); delete S.accomBench.bench[role]; accomBenchRedraw_(); render({ force: true }); })
    .catch(function(e){ toast('Haikuondolewa / NOT removed: ' + String((e && e.message) || e), true); });
}
