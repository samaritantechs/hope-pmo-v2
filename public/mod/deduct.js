/* deduct -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it was inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/deduct.js?v=BUILD. */

/* PMO DEDUCTION -- the Portfolio Monitoring form and its register, in from Google Sheets:
   "i also want to build the pmo deduction pannel shift from google sheets into the pmo
   portal". The register for a date window (this month by default), the cards the sheet's
   report opened with, the form (one case, many accused staff), HR's column on a tapped row,
   and the three-section report the sheet emailed, drawn on screen. */
/* THE CARDS ARE THE LIST'S FILTERS -- "the salio remaining card should be clickable to open its list, all cards exactly -
   add all card neccesary". A tap on a card narrows the Orodha below to the lines behind its figure (data-arg="show", wired by
   the bar exactly like a pill); the Cases card is the whole window again. Two cards open OTHER lists -- the balances still
   outstanding from before the window (per staff) and the reporters' earnings -- which are the report's sections 3 and 2,
   so neither needs the report button. The list follows the chosen dates on its own and opens newest first. */
var DED_SHOW_ = {
  all:       { label: 'Kesi / Cases',                       keep: function(){ return true; } },
  taken:     { label: 'Alichokula / Taken',                 keep: function(r){ return (+r.amount_taken || 0) > 0; } },
  topay:     { label: 'Cha kulipiwa mteja / To pay',        keep: function(r){ return (+r.to_pay || 0) > 0; } },
  proposed:  { label: 'Makato yaliyopendekezwa / Proposed', keep: function(r){ return (+r.deduction || 0) > 0; } },
  deducted:  { label: 'Imekatwa (HR) / Deducted',           keep: function(r){ return (+r.deducted || 0) > 0; } },
  remaining: { label: 'Salio / Remaining',                  keep: function(r){ return (+r.remaining || 0) > 0; } },
  nohr:      { label: 'HR hajaandika / Awaiting HR',        keep: function(r){ return !r.hr_at && !((+r.deducted || 0) > 0); } },
  prev:      { label: 'Salio la kabla / Outstanding before' }
};
/* A card that is also a pill: kpi() with the bar's own data-arg/data-val on it, lit when it is the one chosen. */
function dedCard_(key, on, label, value, sub, cls){
  return kpi(label, value, sub, cls).replace('<div class="kpi">',
    '<div class="kpi tap' + (on ? ' on' : '') + '" data-arg="show" data-val="' + key + '" role="button" tabindex="0" title="Bofya kuona orodha / Tap for the list">');
}
// Enter or Space on a focused card taps it, like the legal tab's recovery cards.
document.addEventListener('keydown', function(e){
  var t = e.target;
  if (t && t.classList && t.classList.contains('tap') && t.hasAttribute('data-arg') && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); t.click(); }
});
VIEWS.deduct = function(){
  var from = S.args.from || '', to = S.args.to || '';
  var show = DED_SHOW_[S.args.show] ? S.args.show : 'all';
  return srv('deductions', {from:from, to:to}).then(function(d){
    S.dedMeta = d;
    var rows = d.rows || [], prev = d.prevBalances || [], reps = d.reporters || [];
    var cnt = function(k){ return rows.filter(DED_SHOW_[k].keep).length; };
    var prevSum = prev.reduce(function(s, p){ return s + (+p.remaining || 0); }, 0);
    var card = function(key, value, sub, cls){ return dedCard_(key, key === show, DED_SHOW_[key].label, value, sub, cls); };
    HEAD = '<div class="kpis">'
      + card('all', money(d.cases), d.from+' → '+d.to+' · '+money(d.entries)+' staff entries')
      + card('taken', money(d.amountTaken), money(cnt('taken')) + ' staff lines', d.amountTaken ? 'bad' : '')
      + card('topay', money(d.toPay), 'mara moja kwa kesi / once per case · ' + money(cnt('topay')) + ' lines', d.toPay ? 'bad' : '')
      + card('proposed', money(d.deduction), 'kwa kila staff / per staff line · ' + money(cnt('proposed')) + ' lines')
      + card('deducted', money(d.deducted), money(cnt('deducted')) + ' lines · HR', d.deducted ? 'good' : '')
      + card('remaining', money(d.remaining), 'cha kulipiwa − imekatwa / to pay − deducted · ' + money(cnt('remaining')) + ' lines', d.remaining ? 'warnc' : 'good')
      + card('nohr', money(cnt('nohr')), 'staff lines bila makato ya HR bado / lines with no HR entry yet', cnt('nohr') ? 'warnc' : 'good')
      + card('prev', money(prevSum), 'kabla ya ' + d.from + ' / before ' + d.from + ' · ' + money(prev.length) + ' staff', prevSum ? 'warnc' : 'good')
      + '</div>'
      + '<div class="note">👆 Bofya kadi kuona orodha yake hapa chini; <b>Kesi</b> hurudisha zote. Orodha inafuata tarehe ulizochagua, mpya juu — bila kubofya Ripoti.'
        + ' / Tap a card for its list below; <b>Cases</b> brings everything back. The list follows the dates you pick, newest first — no need for the Report button.</div>'
      + (d.on === false ? '<div class="note">⚠ ' + esc(d.note || '') + '</div>' : '')
      + bar('<input type="date" data-arg="from" value="'+esc(d.from)+'">'
        + '<input type="date" data-arg="to" value="'+esc(d.to)+'">'
        + '<select data-filter="team"><option value="">All teams</option>'
        + (d.teams||[]).map(function(s){ return '<option'+(S.filters.team===s?' selected':'')+'>'+esc(s)+'</option>'; }).join('') + '</select>'
        + '<select data-filter="staff"><option value="">Staff wote / All staff</option>'
        + (d.staffList||[]).map(function(s){ return '<option'+(S.filters.staff===s?' selected':'')+'>'+esc(s)+'</option>'; }).join('') + '</select>'
        + '<button class="btn sm" id="newDeduction">+ Kesi mpya / New case</button>'
        + '<button class="btn sm" id="dedReport">Ripoti / Report</button>'
        + (d.canHr ? '<span class="chip ok">HR: unaandika makato / you record deductions</span>'
                   : '<span class="chip mut">Makato huandikwa na HR / HR records deductions</span>'));
    // Newest first, said by the arrow on the Date column -- "latest to oldest". Only on the tab's first paint (go() leaves
    // S.sort null); a column the person sorted by afterwards stays theirs.
    /* UNDER THE MAKATO TABLE: THE EARNERS' TABLE, AND THE ADMIN'S COMMISSION SETTINGS (Part 152) -- "the bluedot at Makato ya PMO /
       PMO Deduction opens commisions, it just kills the meaning - remove it there but under the makato table add the earner's table and
       as admin could have copmmission settings alone, i need to set earners amount there". The Walioripoti card that swapped the
       cases list for the earnings list is gone; the earners are always here, under the list, whichever card is lit. */
    S.tail = dedEarnBoard_(d, reps) + (d.canRates ? dedRatesPanel_(d) : '');
    if (S.sort == null){ S.sort = 'submitted_at'; S.asc = false; }
    if (show === 'prev') {
      S.rows = prev;
      S.cols = [col('staff','Staff'), col('remaining','Salio / Remaining','money')];
      ONROW = null;
      S.foot = 'Salio la kabla ya ' + d.from + ' / Outstanding before ' + d.from + ': ' + money(prev.length) + ' staff · TZS ' + money(prevSum)
        + ' · rudisha tarehe ya kuanzia nyuma kuona kesi zao / move the from-date back to see their cases';
    } else {
      S.rows = rows.filter(DED_SHOW_[show].keep);
      S.cols = [col('submitted_at','Tarehe / Date','dt'), col('reporter','Aliyeripoti / Reporter'), col('dept','Dept'),
        /* "At Makato ya PMO / PMO Deduction Orodha / List, remove branch column" (the owner, 24 Nov 2026; handbook Part 143):
           the list, and so its Excel, JPG and CSV, goes from Team straight to the customer. The server still answers the
           branch with each row; nothing reads it here. */
        col('team','Team'), col('customer','Mteja / Customer'), col('ref','REF NO'),
        col('staff','Staff mtuhumiwa / Accused staff'), col('amount_taken','Alichokula / Taken','money'),
        col('received_date','Aliyopokea / Received','date'), col('discovery_date','Ugunduzi / Discovered','date'),
        col('deduction','Makato / Deduction','money'), col('to_pay','Cha kulipiwa / To pay','money'),
        {key:'deducted', label:'Imekatwa (HR) / Deducted', kind:'money', cls:function(r){ return r.deducted>0?'good':''; }},
        {key:'remaining', label:'Salio / Remaining', kind:'money', cls:function(r){ return r.remaining>0?'bad':''; }},
        col('hr_notes','HR notes'), col('decision','Maamuzi / Decision')];
      ONROW = openDeduction;
      S.foot = (show === 'all' ? '' : DED_SHOW_[show].label + ': ' + money(S.rows.length) + ' / ' + money(rows.length) + ' lines · ')
        + money(d.cases)+' kesi / cases · to pay TZS '+money(d.toPay)+' · deducted TZS '+money(d.deducted)+' · remaining TZS '+money(d.remaining)+' · mpya juu / newest first';
    }
  });
};

/* THE AMOUNTS THE EARNERS WERE PAID AT, IN WORDS: one amount for the whole window, or each amount with the day it began. The report's
   section 2 says it the same way. */
function dedRateNote_(d){
  var st = d.rateSteps || [];
  if (!st.length) return 'TZS ' + money(d.rate) + ' kwa kila kesi / per unique case';
  if (st.length === 1) return 'TZS ' + money(st[0].tzs) + ' kwa kila kesi / per unique case';
  return st.map(function(x){ return 'TZS ' + money(x.tzs) + ' kuanzia / from ' + x.from; }).join(' · ') + ' kwa kila kesi / per unique case';
}
/* THE EARNERS' COLUMNS, ONE LIST for the table under the cases and for the report's section 2 (they are the same rows). Between the reporter
   and the cases sits ROLE.ZONE ("In pmo deductions at Wapataji wa malipo / Earners ... add branch and role column between aliyereport and
   kesi e.g PMO.HQ, Manager.Mwanza Credit.HQ GMO.Dar Center e t c", then "Sorry it's zone not branch" · "For the role.zone", the owner, 25 Nov 2026;
   handbook Part 154): the server works it out (`who`); nothing here decides it. */
function dedEarnCols_(){
  return [col('reporter','Aliyeripoti / Reporter'), col('who','Cheo.Zone / Role.Zone'), col('team','Timu / Team'), col('cases','Kesi / Unique cases','num'), col('earnings','Malipo / Earnings','money')];
}
/* THE EARNERS' TABLE: who reported the cases of the window, how many unique cases, and what that earned at the amount in force on the day
   each case was reported. The same rows as the report's section 2, with their own Excel, JPG and CSV. */
function dedEarnBoard_(d, reps){
  if (d.on === false) return '';
  if (!reps.length) return '<div class="note">Hakuna kesi katika kipindi hiki, kwa hiyo hakuna malipo ya walioripoti. / No cases in this window, so no reporter earnings.</div>';
  return board('dedEarn', 'Wapataji wa malipo / Earners — malipo ya walioripoti / reporter earnings · ' + d.from + ' → ' + d.to, dedRateNote_(d), reps,
    dedEarnCols_(), sumRow(reps, ['cases','earnings']));
}
/* THE COMMISSION SETTINGS, FOR THE ADMIN ALONE: the earners' amount per case, from a date. A case earns the amount in force on the day it
   was reported, so raising it to boost follow-up never rewrites what earlier cases earned; a PAST date does, and the form says so. The base
   (before the first dated amount) is the Settings row DEDUCTION_REPORTER_TZS, as it always was. */
function dedRatesPanel_(d){
  var rates = d.rates || [];
  var rows = rates.map(function(r){
    return '<tr><td>' + esc(r.from) + '</td><td class="r">' + money(r.tzs) + '</td>'
      + '<td><button class="btn sm ghost" type="button" data-dedrate-del="' + esc(r.from) + '">Ondoa / Remove</button></td></tr>';
  }).join('');
  return '<div class="card" id="dedRates"><div class="card-h">Kamisheni / Commission settings<span class="sub">admin pekee / admin only</span></div>'
    + '<div style="padding:12px 14px">'
    + '<div class="sub">Kiasi cha sasa kwa kila kesi ya kipekee / Amount per unique case now: <b>TZS ' + money(d.rate) + '</b>'
      + ' · msingi / base TZS ' + money(d.rateBase) + ' (Settings: DEDUCTION_REPORTER_TZS)</div>'
    + '<div class="facts" style="margin-top:8px;max-width:520px">'
      + '<div class="fld"><label>Kiasi kipya kwa kila kesi (TZS) / New amount per case</label><input id="dedRateTzs" type="number" min="0" step="1" inputmode="numeric" placeholder="' + esc(String(d.rate || 0)) + '"></div>'
      + '<div class="fld"><label>Kuanzia tarehe / From date</label><input id="dedRateFrom" type="date" value="' + esc(today()) + '"></div>'
    + '</div>'
    + '<button class="btn" type="button" id="dedRateSave">Hifadhi kiasi / Save amount</button>'
    + '<div class="note" style="margin-top:8px">Kesi zilizoripotiwa tarehe hiyo na baada yake zinalipwa kiasi kipya; za kabla zinabaki na kiasi walichopata. Tarehe ya zamani hubadilisha malipo ya kesi zilizoripotiwa tangu tarehe hiyo.'
      + ' / Cases reported on that date and after earn the new amount; earlier cases keep what they earned. A PAST date changes what cases reported since then earn.</div>'
    + (rows
      ? '<div class="scroll"><table><thead><tr><th>Kuanzia / From</th><th class="r">TZS kwa kesi / per case</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      : '<div class="sub">Hakuna mabadiliko yenye tarehe bado: kiasi cha msingi kinatumika kwa kesi zote. / No dated changes yet: the base amount applies to every case.</div>')
    + '</div></div>';
}
function dedRateSave_(){
  var tzs = ($('#dedRateTzs') || {}).value, from = ($('#dedRateFrom') || {}).value;
  if (String(tzs == null ? '' : tzs).trim() === '' || isNaN(Number(tzs)) || Number(tzs) < 0){ toast('Weka kiasi cha kila kesi. / Enter the amount per case.', true); return; }
  srv('dedRateSet', { tzs: tzs, from: from || today() })
    .then(function(r){ toast('Imehifadhiwa: TZS ' + money(r.saved.tzs) + ' kuanzia ' + r.saved.from + '. / Saved: TZS ' + money(r.saved.tzs) + ' from ' + r.saved.from + '.'); render({ force:true }); })
    .catch(function(e){ toast('Haikuhifadhiwa / NOT saved: ' + String((e && e.message) || e), true); });
}
function dedRateDel_(from){
  srv('dedRateDelete', { from: from })
    .then(function(r){ toast(r.removed ? 'Imeondolewa. / Removed.' : 'Hakuna kiasi cha tarehe hiyo. / No amount on that date.'); render({ force:true }); })
    .catch(function(e){ toast('Haikuondolewa / NOT removed: ' + String((e && e.message) || e), true); });
}

/* THE ACCUSED STAFF'S NAME, SUGGESTED FROM HR'S REGISTRY (handbook Part 171).
     "When filling deductions – staff names can be searched directly from HR DB too." -- the owner, 29 Nov 2026
   As the person pauses typing (three characters or more) the server's own `dedStaffFind` is asked and the matches are listed under the box: a name,
   the role and the zone, and "Inactive" for somebody who has left. A tap fills the name EXACTLY as HR spells it and moves on to the amounts. A name
   the registry does not hold can still be typed: the form never refuses one, and the box says so. When the lookup cannot be made the box SAYS SO
   (silence would read as "nobody matches"). Staff of the team picked on the form are listed first. What the server sends is a name, a role, a zone and
   a flag: this draws exactly that. A late answer never paints over a later one (a ticket), and one pause makes one request. */
var DED_SUG_PAUSE_MS_ = 350;
function dedSugRank_(rows, team){
  var t = String(team || '').trim().toUpperCase(), a = [], b = [];
  (rows || []).forEach(function(r){ ((t && String(r.role || '').toUpperCase().indexOf(t) >= 0) ? a : b).push(r); });
  return a.concat(b);
}
function dedSugHtml_(r, rows){
  if (!r || r.on === false || r.noZone) return '<div class="note" style="margin:0">' + esc((r && r.note) || '') + '</div>';
  if (!rows.length) return '<div class="note" style="margin:0">Hakuna jina kama hili kwenye rejista ya HR — unaweza kuliandika kwa mkono. / No match in HR\'s registry — you can still type the name by hand.</div>';
  return rows.map(function(x, i){
    return '<button type="button" class="dsPick" data-i="' + i + '" style="display:block;width:100%;text-align:left;padding:9px 12px;border:0;border-bottom:1px solid var(--line);background:transparent;color:var(--ink);font:inherit;cursor:pointer">'
      + '<b>' + esc(x.name) + '</b> <span style="color:var(--mut);font-size:12px">' + esc([x.role, x.zone].filter(Boolean).join(' · ')) + (x.active ? '' : ' · Inactive') + '</span></button>';
  }).join('') + (r.capped ? '<div class="sub" style="padding:6px 12px">Endelea kuandika ili kupunguza orodha. / Keep typing to narrow the list.</div>' : '');
}
function dedSuggest_(row, teamOf){
  var inp = row.querySelector('.dsName'), box = row.querySelector('.ded-sug'), timer = null, ticket = 0, shown = [];
  if (!inp || !box) return;
  var hide = function(){ box.innerHTML = ''; box.style.display = 'none'; shown = []; };
  var pick = function(ev){
    var b = ev && ev.target;
    while (b && b !== box && !(b.getAttribute && b.getAttribute('data-i') != null)) b = b.parentNode;
    if (!b || b === box) return;
    var x = shown[Number(b.getAttribute('data-i'))];
    if (!x) return;
    if (ev.preventDefault) ev.preventDefault();
    inp.value = x.name; hide();
    var next = row.querySelector('.dsTaken'); if (next && next.focus) next.focus();
  };
  box.onmousedown = pick; box.onclick = pick;
  inp.oninput = function(){
    if (timer) clearTimeout(timer);
    var v = String(inp.value || '').replace(/\s+/g, ' ').trim();
    var my = ++ticket;
    if (v.length < 3){ hide(); return; }
    timer = setTimeout(function(){
      srv('dedStaffFind', { q: v })
        .then(function(r){
          if (my !== ticket) return;
          shown = dedSugRank_(r && r.rows, teamOf ? teamOf() : '');
          box.innerHTML = dedSugHtml_(r, shown); box.style.display = 'block';
        })
        .catch(function(){
          if (my !== ticket) return;
          shown = [];
          box.innerHTML = '<div class="note" style="margin:0">Orodha ya HR haipatikani sasa — andika jina kwa mkono. / HR\'s list is not available now — type the name by hand.</div>';
          box.style.display = 'block';
        });
    }, DED_SUG_PAUSE_MS_);
  };
  inp.onkeydown = function(ev){ if (ev && (ev.key === 'Escape' || ev.keyCode === 27)) hide(); };
}

/* THE FORM: one case, as many customers and as many accused staff as it takes ("Ongeza wote waliohusika"). The reporter is the signed-in
   person; every amount is recomputed on the server.
     "at filling deductions case, we can add another customer & ref no in the same case as we add multi officers" ... "[a reporter] pressed
      multiple times at submitting deduction case and deductions went so many (16) ... prevent such an issue in the future"
                                                                                                  -- the owner, 25 Nov 2026 (handbook Part 164)
   CUSTOMERS are rows exactly like the staff rows: a name and a REF NO, "+ Ongeza mteja mwingine" for the next, "✕ Ondoa" to take one off.
   ONE PRESS, ONE CASE: the Save button is switched off the instant it is pressed and says it is saving, and a press while the first is on
   its way does nothing; if the answer is slow the person sees it working, and if it fails the button comes back with the reason and the form
   keeps what was typed. The server is the second wall: the same submission is the same case however many times it arrives (addDeduction). */
var DED_SAVE_LABEL_ = 'Hifadhi kesi / Save case';
function dedNew(){
  var m = S.dedMeta || { teams: [] };
  S.dedSaving = false;
  var staffRow = function(i){
    return '<div class="facts ded-staff" data-i="'+i+'" style="margin-bottom:8px">'
      + '<div class="fld"><label>Jina la staff mtuhumiwa / Accused staff * <span style="font-weight:400">(tafuta kwenye HR / search HR)</span></label><input class="dsName" placeholder="Andika jina / Type a name" autocomplete="off">'
        + '<div class="ded-sug" style="display:none;border:1px solid var(--line);border-radius:10px;background:var(--card);margin-top:4px;max-height:240px;overflow:auto"></div></div>'
      + '<div class="fld"><label>Kiasi alichokula / Amount taken</label><input class="dsTaken" type="number" min="0" step="0.01" placeholder="0"></div>'
      + '<div class="fld"><label>Makato (kiasi) / Deduction</label><input class="dsDed" type="number" min="0" step="0.01" placeholder="0"></div>'
      + '<a href="#" class="dsRm" style="font-size:12px;color:var(--bad)">✕ Ondoa huyu / Remove</a></div>';
  };
  var custRow = function(i){
    return '<div class="facts ded-cust" data-i="'+i+'" style="margin-bottom:8px">'
      + '<div class="fld"><label>Jina la mteja / Customer *</label><input class="dcName" placeholder="Customer name"></div>'
      + '<div class="fld"><label>REF NO ya mteja / Customer REF NO *</label><input class="dcRef" inputmode="numeric" placeholder="REF NO"></div>'
      + '<a href="#" class="dcRm" style="font-size:12px;color:var(--bad)">✕ Ondoa huyu / Remove</a></div>';
  };
  drawer('<h3>Kesi mpya ya makato / New PMO deduction case</h3>'
    + '<div class="sub">Aliyeripoti / Reporter: <b>'+esc((S.me && S.me.name) || '')+'</b> · '+esc((S.me && S.me.role) || '')+'</div>'
    + '<div class="fld"><label>Timu / Team *</label><select id="ddTeam"><option value="">— chagua / pick —</option>'
      + (m.teams||[]).map(function(t){ return '<option>'+esc(t)+'</option>'; }).join('') + '</select></div>'
    + '<h4 style="margin:10px 0 6px">Wateja / Customers (ongeza wote waliohusika)</h4>'
    + '<div id="ddCusts">' + custRow(0) + '</div>'
    + '<button class="btn ghost w" id="ddAddCust" type="button">+ Ongeza mteja mwingine / Add another customer</button>'
    + '<div class="fld" style="margin-top:10px"><label>Tarehe aliyopokea / Date received</label><input id="ddRecv" type="date"></div>'
    + '<div class="fld"><label>Tarehe ya ugunduzi / kikao / Date discovered (meeting)</label><input id="ddDisc" type="date" value="'+today()+'"></div>'
    + '<div class="fld"><label>Maamuzi (maelezo) / Decision (details) *</label><textarea id="ddDec" rows="3"></textarea></div>'
    + '<div class="fld"><label>Cha kulipiwa mteja / Amount to be paid to the customer</label><input id="ddPay" type="number" min="0" step="0.01" placeholder="0"></div>'
    + '<h4 style="margin:10px 0 6px">Staff watuhumiwa / Accused staff (ongeza wote waliohusika)</h4>'
    + '<div id="ddStaff">' + staffRow(0) + '</div>'
    + '<button class="btn ghost w" id="ddAdd" type="button">+ Ongeza mwingine / Add another</button>'
    + '<button class="btn w" id="ddSave" type="button" style="margin-top:10px">' + DED_SAVE_LABEL_ + '</button>');
  var staffHost = $('#ddStaff'), custHost = $('#ddCusts'), nStaff = 1, nCust = 1;
  // A row's own "remove" link, for either list: at least one row stays.
  var wireRm = function(host, rowCls, rmCls, none){
    Array.prototype.forEach.call(host.querySelectorAll('.' + rmCls), function(a){
      a.onclick = function(ev){ ev.preventDefault();
        if (host.querySelectorAll('.' + rowCls).length <= 1){ toast(none, true); return; }
        a.parentNode.parentNode.removeChild(a.parentNode); };
    });
  };
  var wireStaff = function(){ wireRm(staffHost, 'ded-staff', 'dsRm', 'Angalau staff mmoja. / At least one staff.'); };
  var wireCust = function(){ wireRm(custHost, 'ded-cust', 'dcRm', 'Angalau mteja mmoja. / At least one customer.'); };
  var teamOf = function(){ return ($('#ddTeam') || {}).value || ''; };
  var wireSug = function(){
    Array.prototype.forEach.call(staffHost.querySelectorAll('.ded-staff'), function(el){
      if (!el.getAttribute('data-sug')){ el.setAttribute('data-sug', '1'); dedSuggest_(el, teamOf); }
    });
  };
  wireStaff(); wireCust(); wireSug();
  $('#ddAdd').onclick = function(){ staffHost.insertAdjacentHTML('beforeend', staffRow(nStaff++)); wireStaff(); wireSug(); };
  $('#ddAddCust').onclick = function(){
    custHost.insertAdjacentHTML('beforeend', custRow(nCust++)); wireCust();
    var rows = custHost.querySelectorAll('.dcName'); if (rows.length) rows[rows.length - 1].focus();
  };
  $('#ddSave').onclick = function(){
    var btn = this;
    if (S.dedSaving) return;                                   // ONE PRESS, ONE CASE: a press while the first is on its way does nothing
    var staff = Array.prototype.map.call(staffHost.querySelectorAll('.ded-staff'), function(el){
      return { name: el.querySelector('.dsName').value.trim(), amountTaken: el.querySelector('.dsTaken').value, deduction: el.querySelector('.dsDed').value };
    }).filter(function(s){ return s.name; });
    // A customer row left empty is no customer; one with only a name or only a REF NO is said, so it is not lost silently.
    var customers = [], half = false;
    Array.prototype.forEach.call(custHost.querySelectorAll('.ded-cust'), function(el){
      var nm = el.querySelector('.dcName').value.trim(), rf = el.querySelector('.dcRef').value.trim();
      if (!nm && !rf) return;
      if (!nm || !rf) { half = true; return; }
      customers.push({ name: nm, ref: rf });
    });
    if (!$('#ddTeam').value){ toast('Chagua timu. / Pick the team.', true); return; }
    if (half || !customers.length){ toast('Kila mteja anahitaji jina na REF NO. / Every customer needs a name and a REF NO.', true); return; }
    if (!$('#ddDec').value.trim()){ toast('Andika maamuzi / maelezo. / Write the decision.', true); return; }
    if (!staff.length){ toast('Ongeza angalau staff mmoja mtuhumiwa. / Add at least one accused staff.', true); return; }
    S.dedSaving = true; btn.disabled = true; btn.textContent = 'Inahifadhi… / Saving…';
    srv('addDeduction', { team:$('#ddTeam').value, customers:customers,
      receivedDate:$('#ddRecv').value, discoveryDate:$('#ddDisc').value, decision:$('#ddDec').value.trim(),
      toPay:$('#ddPay').value, staff:staff })
      .then(function(r){
        S.dedSaving = false;
        toast(r && r.duplicate
          ? 'Kesi hii ilikwisha hifadhiwa — haikurudiwa. / This case was already saved — not repeated.'
          : 'Kesi imehifadhiwa: '+r.rows+' staff'+(r.customers > 1 ? ', wateja '+r.customers : '')+'. / Case saved: '+r.rows+' staff line(s)'+(r.customers > 1 ? ', '+r.customers+' customers' : '')+'.');
        closeDrawer(); render({ force:true });
      })
      .catch(function(e){
        S.dedSaving = false; btn.disabled = false; btn.textContent = DED_SAVE_LABEL_;
        toast('Haikuhifadhiwa / NOT saved: ' + String((e && e.message) || e), true);
      });
  };
}

/* A ROW IS ONE STAFF LINE OF A CASE. Everything the register holds, then HR's column -- notes
   and the amount actually deducted; remaining follows on the server (to pay − deducted). */
function openDeduction(r){
  var m = S.dedMeta || {};
  var row = function(k, v, strong){ return '<div class="frow"><span>'+k+'</span>'+(strong ? '<b>'+v+'</b>' : '<span>'+v+'</span>')+'</div>'; };
  var dd = function(v){ return v ? esc(String(v).slice(0,10)) : '—'; };
  var mm = function(v){ return v == null ? '—' : money(v); };
  drawer('<h3>'+esc(r.customer||'')+' · '+esc(r.staff||'')+'</h3>'
    + '<div class="sub">'+esc(String(r.submitted_at||'').replace('T',' ').slice(0,16))+' · '+esc(r.reporter||'')+' ('+esc(r.dept||'')+') · '+esc(r.team||'')+'</div>'
    + '<div class="facts">'
    + row('REF NO', esc(r.ref||'—'), true)
    + row('Staff mtuhumiwa / Accused staff', esc(r.staff||'—'), true)
    + row('Alichokula / Taken', mm(r.amount_taken))
    + row('Tarehe aliyopokea / Received', dd(r.received_date))
    + row('Ugunduzi / kikao / Discovered', dd(r.discovery_date))
    + row('Makato yaliyopendekezwa / Proposed deduction', mm(r.deduction))
    + row('Cha kulipiwa mteja / To pay', mm(r.to_pay), true)
    + row('Imekatwa (HR) / Deducted', mm(r.deducted), true)
    + row('Salio / Remaining', mm(r.remaining), true)
    + (r.hr_by ? row('HR', esc(r.hr_by)+' · '+dd(r.hr_at)) : '')
    + '</div>'
    + '<div class="fld"><label>Maamuzi (maelezo) / Decision</label><div class="note">'+esc(r.decision||'—')+'</div></div>'
    + (m.canHr
        ? '<h4 style="margin:10px 0 6px">HR</h4>'
          + '<div class="fld"><label>HR notes</label><textarea id="dhNotes" rows="2">'+esc(r.hr_notes||'')+'</textarea></div>'
          + '<div class="fld"><label>Kiasi kilichokatwa / Amount deducted</label><input id="dhDed" type="number" min="0" step="0.01" value="'+esc(r.deducted==null?'':r.deducted)+'"></div>'
          + '<div class="sub">Salio litahesabiwa: cha kulipiwa − kilichokatwa. / Remaining is worked out: to pay − deducted.</div>'
          + '<button class="btn w" id="dhSave">Hifadhi makato / Save deduction</button>'
        : '<div class="sub">HR notes: '+esc(r.hr_notes||'—')+' · makato huandikwa na HR / deductions are recorded by HR ('+esc(m.hrRoles||'HR')+').</div>'));
  if (m.canHr) $('#dhSave').onclick = function(){
    srv('hrDeduction', { id:r.id, hrNotes:$('#dhNotes').value.trim(), deducted:$('#dhDed').value })
      .then(function(x){ toast('Imehifadhiwa. Salio: TZS '+money(x.remaining||0)+'. / Saved. Remaining: TZS '+money(x.remaining||0)+'.'); closeDrawer(); render({ force:true }); })
      .catch(function(e){ toast(String(e.message||e), true); });
  };
}

/* THE MONTHLY REPORT THE SHEET EMAILED, on screen for the chosen window: the cases by team,
   the reporters' earnings per unique case, and the balances still outstanding from before. */
function dedReport(){
  var d = S.dedMeta; if (!d) return;
  var when = d.from + ' → ' + d.to;
  drawer('<h3>Ripoti ya makato / PMO deduction report · ' + esc(when) + '</h3>'
    + '<div class="kpis sm">' + kpi('Kesi / Cases', money(d.cases)) + kpi('Staff entries', money(d.entries))
      + kpi('To pay', money(d.toPay), null, 'bad') + kpi('Deducted', money(d.deducted), null, 'good') + kpi('Remaining', money(d.remaining), null, d.remaining?'warnc':'') + '</div>'
    + '<div id="dedRep1"></div><div id="dedRep2"></div><div id="dedRep3"></div>', { wide: true });
  $('#dedRep1').innerHTML = board('dedSum', '1. Kesi kwa timu / Cases by team', 'cha kulipiwa mara moja kwa kesi / to pay once per case', d.summary || [],
    [col('team','Timu / Team'), col('cases','Kesi / Cases','num'), col('entries','Staff entries','num'),
     col('amountTaken','Alichokula / Taken','money'), col('deduction','Makato / Proposed','money'),
     col('toPay','To pay','money'), col('deducted','Deducted','money'), col('remaining','Remaining','money')],
    sumRow(d.summary || [], ['cases','entries','amountTaken','deduction','toPay','deducted','remaining']));
  $('#dedRep2').innerHTML = board('dedRep', '2. Malipo ya walioripoti / Reporter earnings', dedRateNote_(d), d.reporters || [],
    dedEarnCols_(), sumRow(d.reporters || [], ['cases','earnings']));
  $('#dedRep3').innerHTML = (d.prevBalances && d.prevBalances.length)
    ? board('dedPrev', '3. Salio la kabla ya ' + esc(d.from) + ' / Balances outstanding before ' + esc(d.from), 'kwa staff / per staff, remaining > 0', d.prevBalances,
        [col('staff','Staff'), col('remaining','Salio / Remaining','money')], sumRow(d.prevBalances, ['remaining']))
    : '<div class="note">3. Hakuna salio la kabla ya ' + esc(d.from) + '. / No outstanding balances before ' + esc(d.from) + '.</div>';
  var root = document.getElementById('drawer');
  Array.prototype.forEach.call(root.querySelectorAll('[data-jpg]'), function(el){ el.onclick = function(e){ e.stopPropagation(); saveJpg(document.getElementById(el.getAttribute('data-jpg'))); }; });
  Array.prototype.forEach.call(root.querySelectorAll('[data-xls]'), function(el){ el.onclick = function(e){ e.stopPropagation(); exportBoard(el.getAttribute('data-xls'), 'xls'); }; });
  Array.prototype.forEach.call(root.querySelectorAll('[data-csv]'), function(el){ el.onclick = function(e){ e.stopPropagation(); exportBoard(el.getAttribute('data-csv'), 'csv'); }; });
}
