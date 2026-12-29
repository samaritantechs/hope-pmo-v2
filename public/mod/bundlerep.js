/* bundlerep -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it was inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/bundlerep.js?v=BUILD. */

/* =====================================================================================
   THE BUNDLE REPORTS TAB (22 Dec 2026, handbook Part 271):
     "Then I wanted the tab to be "bundle reports" Inside have both calls and mbs reports."
     "... at bundle pannel there is just both usage of minutes and mbs"
     "Call ripoti and repori ya vifurushi are the same thing but one is for minutes another one for internet usage. ...
      Use call report granted access for the bundle reports new tab"                    -- the owner
   USAGE ONLY, in two parts that a pair of buttons chooses between. IT OPENS FOR WHOEVER MAY OPEN CALL REPORTS (the menu entry rides on that tab: no tick of its own) and shows the teams the code holds, as
   Call Reports does. The requests (the list, the tick, the refusal) are a service of Fedha / Finance (bundle.js, the tab `bundle`) and are not here.
     TALK MINUTES  -- the call board's own rollup, a row for each person of the viewer's teams: minutes
                      today and this week (the portfolio part of the week beside, and the rest), and the
                      dials. A blank cell is not known, never a nought.
     MOBILE DATA   -- what the phones sent this month, by themselves once a day where auto updates are
                      allowed (handbook Part 316) or with a request: one reading a person, the latest, with
                      the apps that used the most data, and the whole list's apps added up. A browser, an
                      iPhone or an older app has none; the screen says so.
   The page works out nothing and decides nothing: it draws what bundleUsage answered, and choosing a
   part asks the server nothing again. Server side: api/_lib/portal-core.js (bundleUsage, in the Bundle
   Report section); the rules are api/_lib/bundle.js (dataReadings). */
var BR_ = { part: 'calls' };

function brMin_(v){ return v == null ? '\u2014' : money(v); }

function brPills_(){
  function pill(k, label){
    return '<button class="btn sm' + (BR_.part === k ? '' : ' ghost') + '" type="button" onclick="return brPart_(\'' + k + '\')" style="margin-right:6px">' + label + '</button>';
  }
  return '<div style="margin:10px 0">' + pill('calls', 'Dakika za maongezi / Talk minutes') + pill('data', 'Data ya simu / Mobile data (MB)') + '</div>';
}

/** The phones that have not sent a reading this month, and why: each says so itself once a day (handbook Part 316). Under the list, so the people who have one stay first. A board like
    the others: its headers sort and it has Excel, JPG and CSV (the owner, 29 Dec 2026: "i need sortable headers here ... and excel export, so that i can send those names i need people to update their apps"). */
function brWaiting_(w){
  if (!w || !w.length) return '';
  var why = { wait: 'Hajaruhusu auto updates bado / Auto updates not allowed yet', old: 'Programu ya zamani, asasishe / Old app, needs the update', cannot: 'Simu haiwezi kusoma (Android ya zamani) / This phone cannot be read (old Android)' };
  var rows = w.map(function(p){ return { name: p.name, role: p.role || '\u2014', zone: p.zone || '\u2014', team: p.team || '\u2014', why: why[p.why] || p.why }; });
  return board('brWaiting', 'Simu ambazo hazijatuma bado / Phones that have not sent yet (' + money(w.length) + ')', '', rows,
    [col('name', 'Jina / Name'), col('role', 'Wadhifa / Role'), col('zone', 'Zone'), col('team', 'Timu / Team'), col('why', 'Kwa nini / Why')], false);
}

/** TALK MINUTES: the figures, the people. */
function brCalls_(d){
  var c = d.calls || {}, t = c.totals || {};
  S.tail = '';
  HEAD = '<div class="kpis">'
    + kpi('Watu / People', money(t.people || 0), 'waliopiga simu wiki hii / who made calls this week')
    + kpi('Dakika leo / Minutes today', brMin_(t.today), 'maongezi yote / all talk')
    + kpi('Dakika wiki / Minutes this week', brMin_(t.week), (d.from || '') + ' \u2192 ' + (d.to || ''))
    + kpi('Za portfolio / Portfolio', brMin_(t.pfWeek), 'wiki hii / this week')
    + kpi('Majaribio / Dials', money(t.dials || 0), 'wiki hii / this week')
    + '</div>'
    + (d.note ? '<div class="note bad">\u26A0 ' + esc(d.note) + '</div>' : '')
    + (!d.noTeam && c.ok === false
        ? '<div class="note bad">\u26A0 Dakika za maongezi hazipatikani sasa, kwa hiyo hakuna safu. / Talk minutes cannot be read right now, so there are no rows.</div>' : '')
    + brPills_();
  S.rows = c.rows || [];
  S.cols = [
    col('name', 'Jina / Name'),
    { key: 'team', label: 'Timu / Team', get: function(r){ return r.team || '\u2014'; } },
    { key: 'today', label: 'Dakika leo / Min today', kind: 'money' },
    { key: 'week', label: 'Dakika wiki / Min week', kind: 'money' },
    { key: 'pfWeek', label: 'Za portfolio / Portfolio', kind: 'money' },
    { key: 'otherWeek', label: 'Nyingine / Other', kind: 'money' },
    { key: 'dials', label: 'Majaribio / Dials', kind: 'money' }];
  ONROW = null;
  S.foot = money((c.rows || []).length) + ' watu / people'
    + ' \u00B7 dakika ni muda wa maongezi / minutes are talk time'
    + ' \u00B7 seli tupu haijulikani / a blank cell is not known';
}

/** MOBILE DATA: the figures, the apps of the whole list, the people. */
function brApps_(apps){
  if (!apps || !apps.length) return '';
  return '<div class="card pad" style="margin:10px 0"><h4>Programu zilizotumia data nyingi / Apps that used the most data</h4>'
    + '<div class="scroll"><table class="tbl"><thead><tr><th>Programu / App</th><th>MB</th><th>Watu / People</th></tr></thead><tbody>'
    + apps.map(function(a){ return '<tr><td>' + esc(a.name) + '</td><td>' + money(a.mb) + '</td><td>' + money(a.people) + '</td></tr>'; }).join('')
    + '</tbody></table></div></div>';
}
function brData_(d){
  var m = d.data || {}, t = m.totals || {}, top = t.top || null, waiting = m.waiting || [];
  S.tail = m.ready === false ? '' : brWaiting_(waiting);
  HEAD = '<div class="kpis">'
    + kpi('Watu / People', money(t.people || 0), 'waliosomwa mwezi huu / with a reading this month')
    + kpi('MB zote / Total MB', money(t.totalMb || 0), 'mwezi ' + esc(d.month || '') + ' / month ' + esc(d.month || ''))
    + kpi('Wastani kwa mtu / Average a person', t.avgMb == null ? '\u2014' : money(t.avgMb), 'MB')
    + kpi('Programu kuu / Top app', top ? esc(top.name) : '\u2014', top ? money(top.mb) + ' MB' : '')
    + '</div>'
    + (d.note ? '<div class="note bad">\u26A0 ' + esc(d.note) + '</div>' : '')
    + (m.note ? '<div class="note bad">\u26A0 ' + esc(m.note) + '</div>' : '')
    + (waiting.length && m.ready !== false ? '<div class="note bad">' + money(waiting.length) + ' simu hazijatuma bado, orodha iko chini. / ' + money(waiting.length) + ' phones have not sent yet, listed below.</div>' : '')
    + (m.ready !== false && !d.noTeam
        ? '<div class="note mut">' + (m.auto === false
            ? 'Kwa sasa ni simu zilizotuma usomaji pamoja na ombi tu. Ili kila simu itume yenyewe, endesha db/RUN-ME-137-phone-data-use.sql. '
              + '/ For now only phones that sent a reading with a request are here. For every phone to send its own, run db/RUN-ME-137-phone-data-use.sql. '
            : 'Simu iliyoruhusu auto updates hutuma usomaji wake yenyewe mara moja kwa siku, na ombi la dakika au MB hubeba usomaji pia. Usiyemwona bado hajaruhusu, ana programu ya zamani au simu isiyoweza kusoma (huorodheshwa chini simu ikishasema), au anatumia kivinjari au iPhone. '
              + '/ A phone with auto updates allowed sends its own reading once a day, and a request for minutes or MB carries one too. Somebody who is not here has not allowed auto updates yet, or has an old app or a phone that cannot be read (listed below once the phone has said so), or uses a browser or an iPhone. ')
          + 'Ombi lililotumwa kwa msimbo wa kiongozi mwenyewe halina timu, kwa hiyo linaonekana kwa anayeona timu zote tu; vivyo hivyo simu ya mtu asiye na timu moja. '
          + '/ A request filed under a leader\'s own code carries no team, so only someone who reaches every team sees it; so does the phone of somebody with no single team.</div>' : '')
    + brPills_()
    + (m.ready !== false ? brApps_(m.apps) : '');
  S.rows = m.people || [];
  S.cols = [
    col('name', 'Jina / Name'),
    { key: 'role', label: 'Wadhifa / Role', get: function(r){ return r.role || '\u2014'; } },
    { key: 'zone', label: 'Zone', get: function(r){ return r.zone || '\u2014'; } },
    { key: 'team', label: 'Timu / Team', get: function(r){ return r.team || '\u2014'; } },
    { key: 'monthMb', label: 'MB za mwezi / Month MB', kind: 'money' },
    { key: 'topApp', label: 'Programu kuu / Top app', get: function(r){ return r.topApp ? r.topApp + ' (' + money(r.topMb || 0) + ' MB)' : '\u2014'; } },
    { key: 'readUntil', label: 'Ilisomwa / Read', kind: 'dt' }];
  ONROW = m.ready === false ? null : brRow_;
  S.foot = money((m.people || []).length) + ' watu / people'
    + ' \u00B7 gusa safu kuona programu / tap a row for the apps'
    + ' \u00B7 seli tupu haijulikani / a blank cell is not known';
}

/** The screen from what bundleUsage answered and the part chosen. Drawn again, with no new ask, when the other part is tapped. */
function brDraw_(){
  var d = S.br || {};
  if (BR_.part === 'data') brData_(d); else brCalls_(d);
}

VIEWS.bundlerep = function(){
  return srv('bundleUsage', {}).then(function(d){
    S.br = d;
    brDraw_();
  });
};

/** A part was tapped: the same answer, the other part. */
function brPart_(k){
  BR_.part = (k === 'data') ? 'data' : 'calls';
  brDraw_();
  paint(true);
  return false;
}

/** ONE PERSON'S READING: who, when it was read, the month's MB and the apps that used the most. */
function brRow_(r){
  var apps = r.apps && r.apps.length
    ? '<div class="scroll"><table class="tbl" style="margin-top:6px"><thead><tr><th>Programu / App</th><th>MB</th></tr></thead><tbody>'
      + r.apps.map(function(a){ return '<tr><td>' + esc(a.name) + '</td><td>' + money(a.mb) + '</td></tr>'; }).join('')
      + '</tbody></table></div>'
    : '<div class="note mut">Hakuna programu iliyosomwa. / No app was read.</div>';
  drawer('<h3>' + esc(r.name) + '</h3><div class="sub">' + esc(money(r.monthMb || 0)) + ' MB \u00B7 mwezi huu / this month</div>'
    + '<div class="facts">'
      + '<div class="frow"><span>Wadhifa / Role</span><b>' + esc(r.role || '\u2014') + '</b></div>'
      + '<div class="frow"><span>Zone</span><b>' + esc(r.zone || '\u2014') + (r.team ? ' \u00B7 ' + esc(r.team) : '') + '</b></div>'
      + '<div class="frow"><span>Ilisomwa / Read</span><b>' + esc(r.readUntil ? eatDt_(r.readUntil) + ' EAT' : '\u2014') + '</b></div>'
    + '</div>'
    + '<h4 style="margin:14px 0 4px">Programu zilizotumia data nyingi / Apps that used the most data</h4>'
    + apps
    + '<div class="sub" style="margin-top:8px">Usomaji ni wa mwezi hadi ombi la mwisho la mtu huyu. / The reading is the month up to this person\'s latest request.</div>');
}
