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
   nobody else's. */
VIEWS.accom = function(){
  return srv('accommodationMine', {}).then(function(d){
    S.accomMine = d;
    if (!d.enrolled) {
      HEAD = '<div class="card"><div class="card-h">🏠 Malazi / Accommodation</div>'
        + '<div style="padding:12px 14px">'
        + (d.role
            ? '<div class="note">Wadhifa wako (' + esc(d.role) + ') haujawekewa kiwango cha malazi na admin, kwa hiyo huingii kwenye malipo ya kila wiki.'
              + ' / Your role (' + esc(d.role) + ') has no accommodation benchmark set by the admin, so you are not enrolled in the weekly payout.</div>'
            : '<div class="note">Wadhifa wako hauingii kwenye malazi ya kila wiki.'
              + ' / Your role does not take part in weekly accommodation.</div>')
        + '</div></div>';
      return;
    }
    var b = d.bench, per = d.per || {};
    HEAD = '<div class="card"><div class="card-h">🏠 Malazi / Accommodation<span class="sub">' + esc(d.role) + ' · wiki ya / week of ' + esc(d.week) + '</span></div>'
      + '<div style="padding:12px 14px">'
      + '<div class="note' + (d.met === true ? '' : d.met === false ? ' bad' : '') + '">' + accomMetWord_(d.met)
        + (d.met === true ? ' — malazi ya TZS ' + money(b.amount) + ' yanatarajiwa Jumatatu. / accommodation of TZS ' + money(b.amount) + ' is expected Monday.' : '') + '</div>'
      + (d.weekNote ? '<div class="note bad" style="margin-top:8px">⚠ ' + esc(d.weekNote) + '</div>' : '')
      + '<div class="kpis" style="margin-top:10px">'
        + kpi('Mauzo / Sales', d.sales == null ? '—' : d.sales.toFixed(1) + '%', 'kiwango / target ' + b.sales + '%', accomMetCls_(per.sales) === 'ok' ? 'good' : accomMetCls_(per.sales) === 'bad' ? 'bad' : '')
        + kpi('Makusanyo / Collection', d.collection == null ? '—' : d.collection.toFixed(1) + '%', 'kiwango / target ' + b.collection + '%', accomMetCls_(per.collection) === 'ok' ? 'good' : accomMetCls_(per.collection) === 'bad' ? 'bad' : '')
        + kpi('Marejesho / Recovery', d.recovery == null ? '—' : d.recovery.toFixed(1) + '%', 'kiwango / target ' + b.recovery + '%', accomMetCls_(per.recovery) === 'ok' ? 'good' : accomMetCls_(per.recovery) === 'bad' ? 'bad' : '')
        + kpi('Malipo ya wiki / Weekly amount', 'TZS ' + money(b.amount), 'ikiwa yote yametimia / if all three are met')
      + '</div>'
      + (d.teams && d.teams.length ? '<div class="sub" style="margin-top:8px">Timu / Teams: ' + esc(d.teams.join(', ')) + '</div>' : '')
      + '</div></div>';
  });
};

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
    // The list of a leader's teams is the LAST column (handbook Part 326: "anywhere else that sounds similar since some staff have 20 teams and its so vast", the owner, 26 Dec 2026).
    S.cols = [col('role', 'Wadhifa / Role'), col('name', 'Jina / Name'),
      {key: 'sales', label: 'Mauzo / Sales', kind: 'num', total: false, get: function(r){ return r.sales == null ? '' : r.sales.toFixed(1); }},
      {key: 'collection', label: 'Makusanyo / Collection', kind: 'num', total: false, get: function(r){ return r.collection == null ? '' : r.collection.toFixed(1); }},
      {key: 'recovery', label: 'Marejesho / Recovery', kind: 'num', total: false, get: function(r){ return r.recovery == null ? '' : r.recovery.toFixed(1); }},
      {key: 'met', label: 'Hali / Status', kind: 'chip', get: function(r){ return !r.name ? '' : r.met === true ? 'Imefikiwa' : r.met === false ? 'Haijafikiwa' : 'Bado'; }, chip: function(r){ return accomMetCls_(r.met); }},
      col('amount', 'Kiasi / Amount', 'money'),
      {key: 'paid', label: 'Imelipwa / Paid', kind: 'chip', get: function(r){ return !r.name ? '' : r.paid ? 'Ndiyo / Yes' : 'Hapana / No'; }, chip: function(r){ return r.paid ? 'ok' : 'mut'; }},
      col('teams', 'Timu / Teams')];
    ONROW = accomRepRow_;
    S.foot = 'Wiki ' + d.weekOf + ' \u2192 ' + d.weekEnd + ' \u00b7 ' + money(rows.length) + ' wameandikishwa / enrolled \u00b7 ' + money(met.length) + ' wamefikia kiwango / met the benchmark'
      + ' \u00b7 gusa safu kuweka imelipwa au kubatilisha / tap a row to mark paid or take it back';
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
