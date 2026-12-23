/* bundle -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it was inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/bundle.js?v=BUILD. */

/* =====================================================================================
   THE BUNDLE REPORT (item 22 of the owner's 12 Dec 2026 tasking, handbook Part 268):
     "Bundle Report: ... Advance request also requests minutes/MB/both, routed to accountants' own
      Bundle Report tab (served/not-served tick); shows minutes usage (as Ripoti does) and the
      month's top-5 app MB usage; auto-rejects an MB request when the #1 app is
      Instagram/Telegram/Facebook/TikTok."
   SPLIT ON 22 DEC 2026 (handbook Part 271). The owner: "at fedha or finance is where the accountants find to deal with bundle requests to pay off.. but at bundle pannel there is just both usage of
   minutes and mbs". This screen is the Finance service "Maombi ya vifurushi / Bundle requests" now (a button of Fedha / Finance: the same tab id `bundle`, the same gate and the same ticks as before); the
   usage (talk minutes and mobile data, nothing to tick) is the menu entry `bundlerep`, which rides on Call Reports' tab `calls` (no tick of its own), in bundlerep.js.
   ONE TAB, `bundle`, ticked on Roles & access for the accountants (the admin holds it). It lists what people
   asked for on the Advance request screen: a request for both minutes and MB is two rows, so the minutes can
   be served and the MB refused. The tick is the drawer's button, one tap on the row and one on the button.
   A request carries NO AMOUNT (the owner, 23 Dec 2026): the accountant reads the person's week and decides.
   Each row carries the person's talk minutes of today and of the last seven days, with the share of them spent on
   portfolio customers (the call board's own figures, a blank where the board does not hold the name), and what the
   request carried from the phone: the mobile data of the last seven days and the apps that used the most this month. A request from a browser, from an older app or before the permission was given carries
   none and says so. An MB request whose biggest app is on the owner's list is already refused by the system, with the
   reason in words; it can be opened again here.
   The page works out nothing and decides nothing: it draws what bundleList answers and sends the accountant's
   decision (bundleServe, bundleReject, bundleReopen); the server checks that the row is one of the viewer's zones
   and stands where the decision starts from. The request itself is made on the Advance request screen (advance.js).
   Server side: api/_lib/portal-core.js (the Bundle Report section); the rules are api/_lib/bundle.js; the table is
   db/RUN-ME-130-bundle-requests.sql. */

var BN_ = { f: 'open' };

function bnAt_(v){ return v ? eatDt_(v) : '—'; }
function bnKindWord_(k){ return k === 'mb' ? 'MB' : 'Dakika / Minutes'; }
/** Only an old request carries an amount (asked before 23 Dec 2026); a new one has none to say. */
function bnAmount_(r){ return r.amount > 0 ? money(r.amount) + (r.kind === 'mb' ? ' MB' : ' dakika / min') : ''; }
function bnPct_(v){ return v == null ? '—' : v + '%'; }
function bnMb_(v){ return v == null ? '—' : money(v) + ' MB'; }
/** The words of a status are the server's (statusWords in api/_lib/bundle.js), one definition for the report and the requester's own list. */
function bnStatusWord_(r){ return r.statusText || r.status || ''; }
function bnMin_(v){ return v == null ? '—' : money(v); }

/** The rows the pill chosen shows. The server sent them all; nothing is asked again when a pill is tapped. */
function bnRows_(){
  var d = S.bn || {}, f = BN_.f;
  return (d.rows || []).filter(function(r){ return f === 'all' || r.status === f; });
}
function bnPills_(d){
  var t = d.totals || {};
  function pill(k, label, n){
    return '<button class="btn sm' + (BN_.f === k ? '' : ' ghost') + '" type="button" onclick="return bnFilter_(\'' + k + '\')" style="margin-right:6px">' + label + ' (' + money(n) + ')</button>';
  }
  return '<div style="margin:10px 0">'
    + pill('open', 'Haijahudumiwa / Not served', t.open || 0) + pill('served', 'Imehudumiwa / Served', t.served || 0)
    + pill('rejected', 'Imekataliwa / Refused', t.rejected || 0) + pill('all', 'Zote / All', (t.open || 0) + (t.served || 0) + (t.rejected || 0)) + '</div>';
}

/** The whole screen from what bundleList answered and the pill chosen: the head, the table's rows and columns. Drawn again, with no new ask, when a pill is tapped. */
function bnDraw_(){
  var d = S.bn || {}, t = d.totals || {};
  var social = (d.social || []).join(', ') || '—';
  HEAD = '<div class="kpis">'
    + kpi('Haijahudumiwa / Not served', money(t.open || 0), 'maombi / requests')
    + kpi('Maombi ya dakika / Minute requests', money(t.openMinuteAsks || 0), 'bado hayajahudumiwa / not served yet')
    + kpi('Maombi ya MB / MB requests', money(t.openMbAsks || 0), 'bado hayajahudumiwa / not served yet')
    + kpi('Zimehudumiwa / Served', money(t.served || 0), 'siku ' + (d.windowDays || 45) + ' / last ' + (d.windowDays || 45) + ' days')
    + kpi('Zimekataliwa / Refused', money(t.rejected || 0), 'siku ' + (d.windowDays || 45) + ' / last ' + (d.windowDays || 45) + ' days')
    + '</div>'
    + (d.note ? '<div class="note bad">⚠ ' + esc(d.note) + '</div>' : '')
    + (d.ready !== false && d.talk && d.talk.ok === false
        ? '<div class="note">⚠ Dakika za maongezi hazipatikani sasa, kwa hiyo zinaonyeshwa tupu. / Talk minutes cannot be read right now, so they are left blank.</div>' : '')
    + (d.ready !== false ? bnPills_(d) : '')
    + (d.ready !== false
        ? '<div class="note mut">Programu zinazokataza ombi la MB / Apps that refuse an MB request: <b>' + esc(social) + '</b>'
          + (d.minMb ? ' · kuanzia MB ' + money(d.minMb) + ' / from ' + money(d.minMb) + ' MB' : '')
          + ' (Settings → Vifurushi / Bundles).</div>' : '');
  S.rows = bnRows_();
  S.cols = [
    { key: 'at', label: 'Imeombwa / Asked', kind: 'dt' },
    col('name', 'Jina / Name'),
    { key: 'kind', label: 'Aina / Kind', get: function(r){ return r.kind === 'mb' ? 'MB' : r.kind === 'minutes' ? 'Dakika / Minutes' : ''; } },
    // what the accountant weighs before granting comes first (the owner, 23 Dec 2026): the last seven days. None of these figures is added up: they are a PERSON'S, and a person
    // with a request of each kind is on two lines (total:false on every one, so the list carries no total row).
    { key: 'talkWeek', label: 'Dakika siku 7 / Min, 7 days', kind: 'money', total: false },
    { key: 'talkPfPct', label: 'Portfolio %', kind: 'pct', noAuto: true, total: false },
    { key: 'weekMb', label: 'MB siku 7 / MB, 7 days', kind: 'money', total: false },
    { key: 'status', label: 'Hali / Status', get: function(r){ return bnStatusWord_(r); } },
    { key: 'role', label: 'Wadhifa / Role', get: function(r){ return r.role || '—'; } },
    { key: 'zone', label: 'Zone', get: function(r){ return r.zone || '—'; } },
    { key: 'topApp', label: 'Programu kuu / Top app', get: function(r){ return r.topApp ? r.topApp + ' (' + money(r.topMb || 0) + ' MB)' : '—'; } },
    { key: 'monthMb', label: 'MB za mwezi / Month MB', kind: 'money', total: false },
    { key: 'talkToday', label: 'Dakika leo / Min today', kind: 'money', total: false },
    { key: 'note', label: 'Maelezo / Note', get: function(r){ return r.note || ''; } }];
  ONROW = d.ready === false ? null : bnRow_;
  S.foot = money((d.rows || []).length) + ' maombi / requests'
    + ' · gusa safu kuona maelezo na kuamua / tap a row for the details and to decide'
    + ' · seli tupu haijulikani / a blank cell is not known';
}

VIEWS.bundle = function(){
  return srv('bundleList', {}).then(function(d){
    S.bn = d;
    bnDraw_();
  });
};

/** A pill was tapped: the same answer, another filter. */
function bnFilter_(f){
  BN_.f = f;
  bnDraw_();
  paint(true);
  return false;
}

/** ONE REQUEST: who and what, the apps it carried, the talk minutes, and the decisions the accountant may make from where it stands. */
function bnRow_(r){
  var d = S.bn || {};
  var apps = r.apps && r.apps.length
    ? '<div class="scroll"><table class="tbl" style="margin-top:6px"><thead><tr><th>Programu / App</th><th>MB</th></tr></thead><tbody>'
      + r.apps.map(function(a){ return '<tr><td>' + esc(a.name) + '</td><td>' + money(a.mb) + '</td></tr>'; }).join('')
      + '</tbody></table></div>'
      + '<div class="sub" style="margin-top:4px">Jumla ya MB za programu zilizosomwa mwezi huu / Total MB of the apps read this month: <b>' + money(r.monthMb || 0) + ' MB</b>'
      + (r.readUntil ? ' · ilisomwa / read ' + esc(bnAt_(r.readUntil)) + ' EAT' : '') + '</div>'
    : '<div class="note mut">Hakuna data ya matumizi iliyosomwa kwenye simu wakati wa ombi (kivinjari, programu ya zamani, au ruhusa haijatolewa). '
      + '/ No data usage was read from the phone when the request was made (a browser, an older app, or the permission was not given).</div>';
  var acts = '';
  if (d.canAct) {
    if (r.status === 'open') {
      acts = '<button class="btn w" type="button" style="margin-top:12px" onclick="return bnServe_(\'' + esc(r.id) + '\', true)">✅ Weka alama ya imehudumiwa / Tick as served</button>'
        + '<div class="fld" style="margin-top:12px"><label for="bnWhy">Sababu ya kukataa / Reason for refusing</label>'
        + '<input id="bnWhy" type="text" maxlength="200" placeholder="Maneno machache / A few words"></div>'
        + '<button class="btn w ghost danger" type="button" onclick="return bnReject_(\'' + esc(r.id) + '\')">⛔ Kataa ombi / Refuse the request</button>';
    } else if (r.status === 'served') {
      acts = '<button class="btn w ghost" type="button" style="margin-top:12px" onclick="return bnServe_(\'' + esc(r.id) + '\', false)">Ondoa alama ya imehudumiwa / Take the tick off</button>';
    } else {
      acts = '<button class="btn w ghost" type="button" style="margin-top:12px" onclick="return bnReopen_(\'' + esc(r.id) + '\')">Fungua tena / Open it again</button>';
    }
  }
  drawer('<h3>' + esc(r.name) + '</h3><div class="sub">' + esc(bnKindWord_(r.kind)) + (bnAmount_(r) ? ' · ' + esc(bnAmount_(r)) : '') + '</div>'
    + '<div class="facts">'
      + '<div class="frow"><span>Hali / Status</span><b>' + esc(bnStatusWord_(r)) + '</b></div>'
      + (r.why ? '<div class="frow"><span>Sababu / Reason</span><b>' + esc(r.why) + '</b></div>' : '')
      + (r.decidedBy ? '<div class="frow"><span>Aliyeamua / Decided by</span><b>' + esc(r.decidedBy) + (r.decidedAt ? ' · ' + esc(bnAt_(r.decidedAt)) + ' EAT' : '') + '</b></div>' : '')
      + '<div class="frow"><span>Wadhifa / Role</span><b>' + esc(r.role || '—') + '</b></div>'
      + '<div class="frow"><span>Zone</span><b>' + esc(r.zone || '—') + (r.team ? ' · ' + esc(r.team) : '') + '</b></div>'
      + '<div class="frow"><span>Alimeomba / Asked by</span><b>' + esc(r.by || '—') + (r.byRole ? ' · ' + esc(r.byRole) : '') + '</b></div>'
      + '<div class="frow"><span>Tarehe / Date</span><b>' + esc(bnAt_(r.at)) + ' EAT</b></div>'
      + (r.note ? '<div class="frow"><span>Maelezo / Note</span><b>' + esc(r.note) + '</b></div>' : '')
    + '</div>'
    + '<h4 style="margin:14px 0 4px">Matumizi ya siku 7 zilizopita / Usage in the last 7 days</h4>'
    + '<div class="facts">'
      + '<div class="frow"><span>Dakika za maongezi / Talk minutes</span><b>' + esc(bnMin_(r.talkWeek)) + '</b></div>'
      + '<div class="frow"><span>Za wateja wa portfolio / To portfolio customers</span><b>' + esc(bnMin_(r.talkPfWeek)) + (r.talkPfPct == null ? '' : ' (' + esc(bnPct_(r.talkPfPct)) + ')') + '</b></div>'
      + '<div class="frow"><span>Data ya simu / Mobile data</span><b>' + esc(bnMb_(r.weekMb)) + '</b></div>'
      + '<div class="frow"><span>Dakika za leo / Minutes today</span><b>' + esc(bnMin_(r.talkToday)) + '</b></div>'
    + '</div>'
    + '<div class="sub">Dakika za mwezi hazipatikani: kumbukumbu za simu hukaa wiki mbili tu. / A month of minutes cannot be shown: call logs are kept about two weeks.</div>'
    + '<h4 style="margin:14px 0 4px">Programu zilizotumia data nyingi mwezi huu / Apps that used the most data this month</h4>'
    + apps + acts);
}

function bnDone_(r, words){
  toast(words);
  closeDrawer();
  render({ force: true });
}
function bnFail_(e){ toast('Haikuhifadhiwa / NOT saved: ' + String((e && e.message) || e), true); }
function bnServe_(id, on){
  srv('bundleServe', { key: id, served: !!on })
    .then(function(r){ bnDone_(r, on ? 'Imewekwa alama ya imehudumiwa. / Ticked as served.' : 'Alama imeondolewa. / The tick is off.'); })
    .catch(bnFail_);
  return false;
}
function bnReject_(id){
  var why = (document.getElementById('bnWhy') || {}).value || '';
  if (String(why).trim().length < 3) { toast('Andika sababu ya kukataa (angalau herufi 3). / Write the reason for refusing (at least 3 characters).', true); return false; }
  if (!confirm('Kataa ombi hili? Mtu ataona sababu. / Refuse this request? The person will see the reason.')) return false;
  srv('bundleReject', { key: id, reason: why })
    .then(function(r){ bnDone_(r, 'Ombi limekataliwa. / The request is refused.'); })
    .catch(bnFail_);
  return false;
}
function bnReopen_(id){
  srv('bundleReopen', { key: id })
    .then(function(r){ bnDone_(r, 'Ombi limefunguliwa tena. / The request is open again.'); })
    .catch(bnFail_);
  return false;
}
