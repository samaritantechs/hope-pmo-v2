/* admin -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it was inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/admin.js?v=BUILD. */

/* Teams & Staff is the supervisory distribution -- the assignment rotation and every leader
   report read these columns, so a reassignment has to be editable here, not re-uploaded. */
// "recovery officers and collection officers names aint reflecting in abnormal payments ...
// pmo column" -- the PMO column on Abnormal Payments names whoever the customer's stage maps
// to (RECOVERY -> teams.recovery, COLLECTION -> teams.collection -- see ABN_STAGE server-side)
// but 'collection' was never on this list, so there was never a box on this screen to type a
// Collection officer's name into at all. The column itself already exists once
// db/migrations/2026-08-09-team-contacts.sql has been run (it is additive/optional -- saveTeam
// silently drops the field until then); this is the other half, the form to fill it from.
var TEAM_ROLES = ['opm','recovery','gmo','manager','credit','expected','bike','collection','legal'];

/* THERE IS NO CREDIT ID ANY MORE. An analyst used to be carried by the number they appear under
   in the sale-approvals report, and every report then had to translate that number back into a
   person. Now the approvals report is read by NAME against the CREDIT column below, so there is
   nothing left to type in and nothing left to keep in step. */
/* THE OFFLINE SHEET, TYPED IN HERE INSTEAD OF KEPT IN A SPREADSHEET.
   region · zone · a phone number beside every role that has a name · the legal officer · the
   collection officer. Optional columns: until 2026-08-09-team-contacts.sql is run, saveTeam
   drops them rather than sending them, so the form saves everything else exactly as before. */
var TEAM_EXTRA = [
  ['region', 'REGION'], ['zone', 'ZONE'], ['branch', 'BRANCH'],
  ['opm_no', 'OPM No'],
  ['recovery_no', 'RECOVERY No'], ['recovery_id', 'RECOVERY ID'],
  ['gmo_no', 'GMO No'], ['gmo_id', 'GMO ID'],
  ['manager_no', 'MANAGER No'], ['manager_id', 'MANAGER ID'],
  ['credit_no', 'C. ANALYST No'], ['credit_id', 'C. ANALYST ID'],
  // "my final thought of the teams and staff table" renamed EXPECTED to EARLY COL on the
  // sheet -- the field is still expected/expected_no underneath, so nothing else has to change.
  ['expected_no', 'EARLY COL No'], ['early_col_id', 'EARLY COL ID'],
  ['bike_no', 'BIKE No'], ['bike_id', 'BIKE ID'],
  ['legal', 'LEGAL'], ['legal_no', 'LEGAL No'], ['legal_id', 'LEGAL ID'],
  ['collection', 'COLLECTION'], ['collection_no', 'COL No'], ['collection_id', 'COL ID'],
];

/* NAME AND NUMBER, ONE COLUMN, RED WHEN THE NUMBER IS MISSING. "I need to see the full table
   of detailed teams and staff in the web so that I know what misses when am there too -- b/se
   its still unlike the export, there I see as before" -- the main table used to show only the
   name half of every role, so a team with nobody to call for its Bulk SMS export looked exactly
   like one that did. Every role column now carries its number too, and turns the same `bad` red
   the Msimbo/Code column already uses for "field officers cannot sign in" -- so a gap is visible
   by scanning the table, not only by running an export and reading its prompt. */
function roleCol(nameKey, phoneKey, label){
  return { key: nameKey, label: label,
    cls: function(r){ return r[phoneKey] ? '' : 'bad'; },
    get: function(r){
      var nm = String(r[nameKey] || '').trim(), ph = String(r[phoneKey] || '').trim();
      if (!nm && !ph) return '—';
      if (nm && ph) return nm + ' · ' + ph;
      return nm ? (nm + ' — no number') : ('(' + ph + ')');
    } };
}

/* THE LEADERS ON THIS SCREEN FOLLOW THE ACCESS CODES, AND THEY ARE CURRENT THE MOMENT IT OPENS.

     "The access codes hold the latest staff / leader per team, so unless not there, will be set at
      teams and staff but teams and staff ... must always update the leaders as from settings
      (Misimbo ya kuingia / Access codes)" ... "and that should affect all the current teams and staff
      nav data right away" -- the owner, 20 Nov 2026

   Asked of the server BEFORE the list is read, by an admin who may change things (a view-only code is
   not asked: the server would refuse it and write that refusal in the audit log every time the tab
   opened). What it answers is shown in the card at the top: how many leaders it brought into line,
   which cells it could not decide (two codes naming two people) and which it left alone, and the way
   back. A failure is not allowed to stop the screen: it opens with the data as it is. */
VIEWS.teams = function(){
  /* CHECK FIRST, WRITE ONLY IF SOMETHING DIFFERS: leadersCheck is a read (open to a view-only admin too, never in the audit log
     or the history of who held what); leadersSync, the write, is asked only by a code that may change things and only when
     the check found a cell out of line. A book that agrees costs two small reads on open and leaves no trace. */
  var sync = S.me.can.admin
    ? srv('leadersCheck').then(function(c){
        if (!(c && c.changed && !S.me.readOnly)) return c;
        return srv('leadersSync').then(function(r){ S.teamsCache = null; return r; });
      }).catch(function(e){ return { error: String((e && e.message) || e || 'error') }; })   // said on the card: a failure never stops the list, and is never silent
    : Promise.resolve(null);
  return sync.then(function(sr){ S.leadersSync = sr; return teamsView_(); });
};
function teamsView_(){
  return Promise.all([srvTeams_(), srv('callAgents').catch(function(){ return null; })]).then(function(rr){
    var d = rr[0]; S.csAgents = rr[1];
    // Every team name, for the merge picker in the drawer -- so the destination is CHOSEN from
    // what exists rather than typed, which is how the wrong spelling got created in the first
    // place. Kept on S because the drawer is opened from a row, not re-fetched.
    S.teamNames = d.rows.map(function(r){ return r.team; }).filter(Boolean).sort();
    var staffed = {};
    d.rows.forEach(function(r){ TEAM_ROLES.forEach(function(c){ if (r[c]) staffed[r[c]] = 1; }); });
    S.roleMeta = d;
    var noCode = d.rows.filter(function(r){ return !r.team_code; }).length;
    HEAD = '<div class="kpis">' + kpi('Teams', money(d.rows.length))
      + kpi('Supervisors named', money(Object.keys(staffed).length), 'across ' + TEAM_ROLES.length + ' roles')
      + kpi('Roles', money((d.roles||[]).length), 'tab permissions per role')
      + kpi('Bila msimbo / No code', money(noCode), 'officers cannot sign in', noCode?'bad':'good') + '</div>'
      + leadersCard_(S.leadersSync)
      + '<div class="note">Msimbo wa timu ndio maafisa wanaingia nao. Ukibadilisha, simu zote za timu hiyo zinakatwa mara moja.'
      + ' / The team code is what field officers sign in with. Changing it cuts every handset on that team immediately —'
      + ' that is how you lock out someone who has left. To cut <b>one</b> person only, switch their account off in Settings.</div>'
      /* THE "WAFANYAKAZI / STAFF -- BY PERSON" CARD WAS REMOVED HERE (the owner, 24 Nov 2026: "remove the wafanyakazi / staff by
         person at teams and staff"), with its form (staffForm), its Excel of all numbers (wireStaffExcel) and the read behind it
         (staffRoster) that this screen made on every open. A person's teams are changed in the table below (a team's row) and,
         for collection and legal officers, on their access code under Settings. The server functions staffRoster, saveStaffTeams
         and staffExport remain for the API (and their tests): putting the card back is a change to this page only. */
      /* The roles table used to sit here. It moved to SETTINGS, immediately above the access
         codes it governs -- "I need a new role assign table before access codes" -- because
         that is the screen where somebody decides who may see what, and a role's tabs are
         only meaningful next to the codes that inherit them. */
      // The agent ids come from the application reports; the humans behind them are named
      // here. One id can cover two people who share a desk and a login.
      + (S.me.can.admin && S.csAgents
          ? '<div class="card" id="agentsCard"><div class="card-h">Call agents (application reports)'
            + '<span class="sub"><button class="btn sm" id="newAgent">+ Agent</button></span></div>'
            + ((S.csAgents.unnamed||[]).length
                ? '<div class="note bad" style="margin:10px 14px"><b>'+money(S.csAgents.unnamed.length)
                  + '</b> agent id(s) appear on applications but have no name yet: '
                  + esc(S.csAgents.unnamed.join(', ')) + '</div>' : '')
            + '<div class="scroll"><table><thead><tr><th class="sn">S/N</th><th>Agent ID</th><th>Who</th><th></th></tr></thead><tbody>'
            + (S.csAgents.agents||[]).map(function(a, i){
                return '<tr class="clickrow" data-agent="'+esc(a.user_id)+'"><td class="sn">'+(i+1)+'</td>'
                  + '<td><b>'+esc(a.user_id)+'</b></td><td>'+esc(a.names||'—')+'</td>'
                  + '<td class="r"><button class="btn sm ghost" data-agent="'+esc(a.user_id)+'">Badili / Edit</button></td></tr>';
              }).join('') + '</tbody></table></div></div>'
          : '')
      /* DOWNLOAD, EDIT, UPLOAD. Forty rows of twenty columns is not something anybody should
         retype, and the file that comes out is in exactly the shape the importer reads -- so
         it goes straight back in through Upload Reports > Teams after a few cells change. */
      + (S.me.can.admin ? bar('<button class="btn sm" id="newTeam">+ Timu mpya / New team</button>'
          + '<button class="btn sm ghost" id="teamsDl" style="margin-left:8px">\u2b07 Pakua orodha / Download leaders sheet</button>'
          + '<a class="btn sm ghost" href="/upload?admin=1" style="margin-left:8px">\u2b06 Pakia iliyohaririwa / Upload the edited one</a>'
          + '<span style="font-size:12px;color:var(--mut);margin-left:8px">Bofya mstari kubadili wasimamizi. / Tap a row to edit its supervisors.</span>') : '');
    S.rows = d.rows;
    S.cols = [col('branch','Branch'), col('region','Region'), col('zone','Zone'), col('team','Team'),
      // The code field officers sign in with. Shown in clear on purpose: the PMO reads it out
      // over the phone, and changes it the moment it leaks.
      {key:'team_code', label:'Msimbo / Code', cls:function(r){ return r.team_code?'':'bad'; },
       get:function(r){ return r.team_code || 'HAKUNA / NONE'; }},
      roleCol('opm', 'opm_no', 'OPM'), roleCol('recovery', 'recovery_no', 'Recovery'),
      roleCol('gmo', 'gmo_no', 'GMO'), roleCol('manager', 'manager_no', 'Manager'),
      roleCol('credit', 'credit_no', 'Credit'), roleCol('expected', 'expected_no', 'Early col'),
      roleCol('bike', 'bike_no', 'Bike'), roleCol('legal', 'legal_no', 'Legal'),
      roleCol('collection', 'collection_no', 'Collection')];
    ONROW = S.me.can.admin ? function(r){ teamForm(r); } : null;
  });
}

/* THE CARD: what the sync did as this screen opened, said in words, with the way back. Drawn as TEXT
   throughout (esc): a leader's name is typed by people. */
var LEADER_ROLE_LABEL_ = { opm: 'OPM', recovery: 'Recovery', gmo: 'GMO', manager: 'Manager', credit: 'Credit', expected: 'Early col', bike: 'Bike' };
function leadersCard_(sr){
  if (!sr || !S.me.can.admin) return '';
  var role = function(c){ return LEADER_ROLE_LABEL_[c] || c; };
  if (sr.error) {
    // The check or the sync failed: say so (a screen that says nothing reads as "all agrees") and let the list open as it is.
    return '<div class="card" id="leadersCard"><div class="card-h">Viongozi kutoka kwenye misimbo / Leaders from the access codes'
      + '<span class="sub">' + (S.me.readOnly ? '' : '<button class="btn sm ghost" id="leadersNow">Jaribu tena / Try again</button>') + '</span></div>'
      + '<div class="note bad" style="margin:10px 14px"><b>Viongozi hawakuweza kulinganishwa na misimbo ya kuingia. / The leaders could not be checked against the access codes.</b> '
      + esc(sr.error) + ' — orodha iliyo hapa chini ni data kama ilivyo. / the list below is the data as it is.</div></div>';
  }
  var ch = sr.changes || [], kp = sr.kept || [], cf = sr.conflicts || [], off = sr.offCode || [], un = sr.unmapped || [], hd = sr.held || [];
  var head = ch.length
    ? (sr.preview   // a view-only code is shown what differs and changes nothing
        ? '<b>' + money(ch.length) + '</b> viongozi hawalingani na misimbo ya kuingia — msimbo unaoweza kubadilisha utawasasisha. / <b>' + money(ch.length)
          + '</b> leaders differ from the access codes — a code that may change things brings them into line.'
        : '<b>' + money(ch.length) + '</b> viongozi wamesasishwa kutoka kwenye misimbo ya kuingia. / <b>' + money(ch.length)
          + '</b> leaders were brought into line with the access codes.')
    : 'Viongozi wote wanalingana na misimbo ya kuingia. / Every leader agrees with the access codes.';
  if (hd.length) head += ' <b>' + money(hd.length) + '</b> zimeshikwa kwa sababu ulizirudisha. / held back because you undid them.';
  var rows = ch.map(function(c){
    return '<tr><td>' + esc(c.team) + '</td><td>' + esc(role(c.col)) + '</td><td>' + esc(c.was || '—') + '</td><td><b>' + esc(c.now) + '</b></td></tr>';
  }).join('');
  var table = function(h, body){ return '<div class="scroll"><table><thead><tr>' + h + '</tr></thead><tbody>' + body + '</tbody></table></div>'; };
  var details = '';
  if (ch.length) details += '<div class="note" style="margin:6px 0 2px">Zilibadilika / Changed</div>'
    + table('<th>Timu / Team</th><th>Wadhifa / Role</th><th>Awali / Was</th><th>Sasa / Now</th>', rows);
  if (hd.length) details += '<div class="note" style="margin:10px 0 2px"><b>' + money(hd.length) + '</b> seli zimeshikwa: ulizirudisha, na msimbo bado unataja mtu yule yule. Zitabadilika msimbo ukibadilika au ukibonyeza "Sasisha sasa". '
    + '/ cells held back: you undid them and the code still names the same person there. They change when the code does, or when you press Sync now.</div>'
    + '<ul class="plain">' + hd.map(function(c){ return '<li>' + esc(c.team) + ' · ' + esc(role(c.col)) + ': ' + esc(c.was || '—') + ' (' + esc(c.now) + ')</li>'; }).join('') + '</ul>';
  if (cf.length) details += '<div class="note bad" style="margin:10px 0 2px"><b>' + money(cf.length) + '</b> seli zina misimbo miwili inayotaja watu tofauti — hakuna kilichobadilishwa; msimbo mmoja ufutwe au ubadilishwe. '
    + '/ cells where two access codes name different people — nothing was changed; one of the codes has to go or change.</div>'
    + '<ul class="plain">' + cf.map(function(c){ return '<li>' + esc(c.team) + ' · ' + esc(role(c.col)) + ': ' + esc((c.names || []).join(' / ')) + '</li>'; }).join('') + '</ul>';
  if (kp.length) details += '<div class="note" style="margin:10px 0 2px"><b>' + money(kp.length) + '</b> majina marefu kwenye jedwali yamebaki (msimbo una jina fupi zaidi): badilisha jina kwenye msimbo liwe kamili. '
    + '/ longer names on the sheet were kept (the code spells it shorter): make the code\'s name the full one.</div>'
    + '<ul class="plain">' + kp.map(function(c){ return '<li>' + esc(c.team) + ' · ' + esc(role(c.col)) + ': ' + esc(c.sheet) + ' (' + esc(c.code) + ')</li>'; }).join('') + '</ul>';
  if (off.length) details += '<div class="note" style="margin:10px 0 2px"><b>' + money(off.length) + '</b> viongozi wapo kwenye timu ambazo msimbo wao hauzishikilii — hakuna kilichobadilishwa. '
    + '/ leaders the sheet puts on teams their own access code does not hold — nothing was changed.</div>'
    + '<ul class="plain">' + off.map(function(o){ return '<li>' + esc(o.name) + ' · ' + esc(role(o.col)) + ': ' + esc((o.teams || []).join(', ')) + '</li>'; }).join('') + '</ul>';
  if (un.length || sr.allTeamsCodes) details += '<div class="note" style="margin:10px 0 2px">Misimbo isiyotaja kiongozi wa timu: '
    + esc(un.map(function(u){ return u.role + ' ×' + u.codes; }).join(', ') || '—')
    + (sr.allTeamsCodes ? ' · timu zote / all-teams: ' + money(sr.allTeamsCodes) : '')
    + ' / Codes that name no team leader (their role is not a leader column, or they hold every team).</div>';
  var last = sr.last;
  if (last && last.changes && last.changes.length && !sr.applied) details += '<div class="note" style="margin:10px 0 2px">Usasishaji wa mwisho (Rudisha huirudisha) / The last sync (what Undo puts back)</div>'
    + table('<th>Timu / Team</th><th>Wadhifa / Role</th><th>Awali / Was</th><th>Sasa / Now</th>', last.changes.map(function(c){
        return '<tr><td>' + esc(c.team) + '</td><td>' + esc(role(c.col)) + '</td><td>' + esc(c.was || '—') + '</td><td><b>' + esc(c.now) + '</b></td></tr>'; }).join(''));
  return '<div class="card" id="leadersCard"><div class="card-h">Viongozi kutoka kwenye misimbo / Leaders from the access codes'
    + '<span class="sub">' + (S.me.readOnly ? '' : '<button class="btn sm ghost" id="leadersNow">Sasisha sasa / Sync now</button>')
    + (!S.me.readOnly && last && last.n ? ' <button class="btn sm ghost" id="leadersUndo" style="color:var(--bad);border-color:var(--badline)">Rudisha / Undo the last sync (' + money(last.n) + ')</button>' : '')
    + '</span></div><div class="note" style="margin:10px 14px">' + head
    + ' Msimbo unaoshikilia timu ndio kiongozi wake; timu isiyotajwa na msimbo wowote inabaki kama ilivyoandikwa hapa.'
    + ' / The access code that holds a team names its leader; a team no code names keeps what is written here.'
    + (last && last.at ? ' <span class="sub">Usasishaji wa mwisho / Last change: ' + esc(String(last.at).slice(0, 16).replace('T', ' ')) + (last.by ? ' — ' + esc(last.by) : '') + '</span>' : '')
    + '</div>'
    + (details ? '<details style="margin:0 14px 12px"><summary>Maelezo / Details</summary>' + details + '</details>' : '')
    + '</div>';
}
/* Sync now runs it again; Undo puts back every cell the last sync changed that still holds what it wrote. */
function wireLeadersSync_(){
  var now = document.getElementById('leadersNow'), undo = document.getElementById('leadersUndo');
  if (now) now.onclick = function(){
    var holdN = S.leadersSync && S.leadersSync.held ? S.leadersSync.held.length : 0;
    if (holdN && !confirm(holdN + ' seli ulizirudisha zitaandikwa tena kutoka kwenye misimbo. Endelea?\n\n' + holdN + ' cells you undid will be written again from the access codes. Continue?')) return;
    now.disabled = true;
    srv('leadersSync', { releaseHolds: true }).then(function(r){
      S.teamsCache = null;
      toast(r && r.changed ? (money(r.changed) + ' viongozi wamesasishwa. / ' + r.changed + ' leaders brought into line.')
                           : 'Hakuna kilichobadilika. / Nothing needed changing.');
      render();
    }).catch(function(e){ now.disabled = false; toast(String(e.message || e), true); });
  };
  if (undo) undo.onclick = function(){
    if (!confirm('Rudisha usasishaji wa mwisho? Kila seli iliyobadilishwa na bado ina jina jipya itarudi kama ilivyokuwa; zilizobadilishwa tangu hapo hazibadilishwi.'
      + '\n\nUndo the last sync? Every cell it changed that still holds what it wrote goes back as it was; a cell changed since is left alone.')) return;
    undo.disabled = true;
    srv('leadersSyncUndo').then(function(r){
      S.teamsCache = null;
      toast(money(r.restored) + ' zimerudishwa / restored' + (r.skipped ? ', ' + r.skipped + ' zimeachwa / left (changed since)' : '')
        + (r.held ? ' — zinashikwa hadi msimbo ubadilike au ubonyeze Sasisha sasa / held until the code changes or you press Sync now' : ''));
      render();
    }).catch(function(e){ undo.disabled = false; toast(String(e.message || e), true); });
  };
}

/* The sheet's half of a save or a delete of an access code, said in words: it is a change to a screen the admin is not looking at. */
function leadersTold_(L){
  if (!L) return { text: '', warn: false };
  if (L.error) return { text: ' ⚠️ Viongozi wa timu zingine hawakusasishwa / The other leaders were not brought into line: ' + L.error, warn: true };
  var t = '';
  if (L.changed) t += ' Viongozi ' + L.changed + ' kwenye Timu na Wafanyakazi wamesasishwa kutoka kwenye misimbo. / ' + L.changed + ' leaders on Teams & Staff brought into line with the codes.';
  if (L.conflicts) t += ' ⚠️ Seli ' + L.conflicts + ' zina misimbo miwili inayotaja watu tofauti. / ' + L.conflicts + ' cells have two codes naming different people.';
  if (L.held) t += ' ' + L.held + ' zimeshikwa (ulizirudisha). / ' + L.held + ' held back (you undid them).';
  return { text: t, warn: !!L.conflicts };
}

/* A GMO's code also sets the GMO's zone in HR staff data (handbook Part 250): the zone of the teams the code holds, on the record the code is linked to.
   It is a change to a screen the admin is not looking at, so the save says what it did, or why it did not (the server's own words). */
function registryTold_(G){
  if (!G) return { text: '', warn: false };
  if (G.ok) return { text: G.changed
      ? ' Zone ya mhusika kwenye HR staff data imewekwa: ' + (G.from || '-') + ' → ' + G.zone + '. / The HR staff data zone is set: ' + (G.from || '-') + ' → ' + G.zone + '.'
      : ' Zone ya mhusika kwenye HR staff data tayari ni ' + G.zone + '. / The HR staff data zone is already ' + G.zone + '.', warn: false };
  return { text: G.note ? ' ' + (G.warn ? '⚠️ ' : '') + G.note : '', warn: !!G.warn };
}

function agentForm(x){
  var isNew = !x;
  drawer('<h3>'+(isNew?'Call agent mpya / New agent':esc(x.user_id))+'</h3>'
    + '<div class="sub">Agent ID lazima ilingane na CREATED BY kwenye ripoti ya maombi. / The id must match CREATED BY on the application report.</div>'
    + '<div class="fld"><label>Agent ID</label><input id="agId" value="'+esc(x?x.user_id:'')+'"'+(isNew?'':' readonly')+'></div>'
    + '<div class="fld"><label>Majina / Who (comma-separated)</label><input id="agNames" value="'+esc(x&&x.names?x.names:'')+'"></div>'
    + '<button class="btn w" id="agSave">Hifadhi / Save</button>'
    + (isNew ? '' : '<button class="btn ghost w" style="margin-top:8px;color:var(--bad);border-color:var(--badline)" id="agDel">Ondoa / Remove</button>'));
  $('#agSave').onclick = function(){
    srv('saveCallAgent', { userId: $('#agId').value.trim(), names: $('#agNames').value.trim() })
      .then(function(){ toast('Imehifadhiwa. / Saved.'); closeDrawer(); render(); })
      .catch(function(e){ toast(String(e.message||e), true); });
  };
  if (!isNew) $('#agDel').onclick = function(){
    if (!confirm('Ondoa "'+x.user_id+'"? / Remove this agent from the roster?')) return;
    srv('saveCallAgent', { userId: x.user_id, remove: true })
      .then(function(){ toast('Imeondolewa. / Removed.'); closeDrawer(); render(); })
      .catch(function(e){ toast(String(e.message||e), true); });
  };
}

/* Which tick words belong to HOPE Loan -- read off NAV_LOAN itself, so the list the admin
   ticks and the gate each screen checks are one definition. */
function loanTabSet_(){
  var out = {};
  NAV_LOAN.forEach(function(n){
    (Array.isArray(n.tab) ? n.tab : (n.tab ? [n.tab] : [])).forEach(function(t){ out[t] = true; });
  });
  return out;
}

function isLoanTab_(t){ return !!loanTabSet_()[t]; }
/* Which tick words belong to HOPE Management -- read off NAV's own div flags (isMgmtId_ in
   the core), so the third list here and the third division of the sidebar are one definition. */
function isMgmtTab_(t){ return !isLoanTab_(t) && (isMgmtId_(t) || t === 'advfinal' || !!FLEET_TICK_WORDS_[t]); }   // advfinal and the cars' parts have no nav of their own: with the management ticks

/* The screens a tick word opens, named beside the word, so "gmo" reads as "GMO Review" and
   not as whatever the admin assumed. */
function tabScreens_(t){
  var names = [];
  if (isLoanTab_(t)) {
    NAV_LOAN.forEach(function(n){
      var need = Array.isArray(n.tab) ? n.tab : (n.tab ? [n.tab] : []);
      if (need.indexOf(t) >= 0 && !n.hidden) names.push(n.label);
    });
  } else {
    NAV.forEach(function(n){
      if (n.hidden || !(n.tabs ? n.tabs.indexOf(t) >= 0 : n.tab ? n.tab === t : n.id === t)) return;     // `tabs`: a screen that either of two ticks opens
      var top = n; while (top.pane) top = NAV.filter(function(g){ return g.id === top.pane; })[0];      // the menu entry it is under (a group may sit in a group)
      names.push(n.label + (top === n ? '' : ' [' + top.label + ']'));      // a service of Funds or Finance says which tab it is in
    });
    if (t === 'upload') names.push('Upload Reports');
    /* A permission with no screen of its own: the finance manager's Finalize / Reopen buttons on the Advance report, and the
       whole book there (so give advrep with it). */
    if (t === 'advfinal') names.push('Kamilisha mwezi kwenye Ripoti ya advance (Meneja wa Fedha; pamoja na advrep) / Finalize the month on the Advance report (finance manager; with advrep)');
    // the car screen for somebody who does not drive (handbook Part 281): on the phone, to look at, for the teams the person holds
    if (t === 'fleet') names.push('Magari YOTE, kuangalia tu: kwenye mfumo na HOPE Calls (timu zake); au tiki sehemu moja moja hapa chini / EVERY part of the cars, to look at: on the portal and in HOPE Calls (their own teams); or tick the parts one by one below');
    if (FLEET_TICK_WORDS_[t]) names.push(FLEET_TICK_WORDS_[t]);
  }
  return names;
}

/* THE CARS, PART BY PART (handbook Part 290): "as the widgets or navs in magari - ill allow different roles per access". One tick each, in the words of the menus they open, on the phone and on the
   computer; the faults not repaired and the fuel cards are on the computer only. The server's list of them is fleet.js's FLEET_PARTS (a test holds them equal). */
var FLEET_TICK_WORDS_ = {
  fleet_cars: 'Magari: orodha ya magari na madereva / Cars: the list of cars and drivers', fleet_km: 'Magari: kilomita / Cars: kilometres', fleet_fuel: 'Magari: mafuta / Cars: fuel',
  fleet_wash: 'Magari: kuosha gari / Cars: car wash', fleet_fault: 'Magari: hitilafu / Cars: faults', fleet_open: 'Magari: hazijarekebishwa (kompyuta) / Cars: not repaired (computer)',
  fleet_cards: 'Magari: kadi za mafuta (kompyuta) / Cars: fuel cards (computer)', fleet_tyre: 'Magari: matairi / Cars: tyres', fleet_accident: 'Magari: ajali / Cars: accidents',
  fleet_equipment: 'Magari: vifaa / Cars: equipment', fleet_licence: 'Magari: leseni / Cars: licences' };
function tabTick_(t, have){
  var screens = tabScreens_(t);
  return '<label><input type="checkbox" class="rTab" value="'+esc(t)+'"'
    + (have.indexOf(t)>=0?' checked':'')+'> '+esc(t)
    + (screens.length ? ' <span style="color:var(--mut);font-size:11px">— '+esc(screens.join(' · '))+'</span>' : '')
    + '</label>';
}

function roleForm(x){
  var isNew = !x;
  var all = (S.roleMeta && S.roleMeta.allTabs) || [];
  var have = (x && x.tabs) || [];
  /* WHAT THIS ROLE APPROVES (RUN-ME-045), asked from the approver's side -- "granting someone
     approval tab I choose which roles they can approve ... Simplest solving. If I choose same
     role then I select user". The list shows under the advappr tick and follows it live; a
     role ticked here gets THIS role as its approver (one approver per role, so one already
     pointing elsewhere says so and moves). The same role ticked means each of its codes then
     names a supervisor on the code form. */
  var roleRows = (S.roleMeta && S.roleMeta.roles) || [];
  var me = x ? String(x.role || '').toUpperCase() : '';
  /* ONE SUPERVISOR FOR THE WHOLE ROLE (RUN-ME-046) -- "choose role user as supervisor of the
     whole dept not assigning every user to the same person": one code, by name and role; a
     read-only admin's list carries no codes, so the picker shows disabled. */
  var codeRows = (S.acRows || []).slice().sort(function(a, b){ return (String(a.role||'') + ' ' + String(a.name||'')).localeCompare(String(b.role||'') + ' ' + String(b.name||'')); });
  var codesMasked = codeRows.some(function(c){ return c.code === '••••'; });
  var supCode = String((x && x.approver_code) || '');
  /* THE APPROVER OF THIS ROLE, AS A ROLE -- "At field officer role ... I expected to choose
     gmo role not a single person user ... Not just field officer, and the rest": the same
     fact as the list above read from the requester's side (FIELD OFFICER → GMO), on every
     role's form. This role's own line is here, not in the list above. */
  var curAppr = String((x && x.approver_role) || '').toUpperCase();
  var roleKnown = roleRows.some(function(r){ return String(r.role||'').toUpperCase() === curAppr; });
  drawer('<h3>'+(isNew?'Wadhifa mpya / New role':esc(x.role))+'</h3>'
    + '<div class="sub">Msimbo wenye orodha tupu ya tabs hurithi hii. / A code with a blank tab list inherits this one.</div>'
    + '<div class="fld"><label>Wadhifa / Role</label><input id="rName" value="'+esc(x?x.role:'')+'"'+(isNew?'':' readonly')+'></div>'
    /* TWO LISTS, EACH UNDER ITS OWN NAME. One flat run of words put `gmo`, `manager`, `team`,
       `finance`, `gm` and `customer_service` beside `dashboard` and `followup` with nothing
       to say the first six open HOPE LOAN -- so a role called GMO got `gmo` ticked, a manager
       got `manager`, and each found a second system in their sidebar. Every box now says
       which system it opens and which screens. */
    /* THREE LISTS NOW, one per division of the sidebar: HOPE PMO's working screens, HOPE
       Management's company screens, HOPE Loan's origination screens. */
    + '<div class="fld"><label>Tabs — HOPE PMO</label><div class="checks">'
    + all.filter(function(t){ return !isLoanTab_(t) && !isMgmtTab_(t); }).map(function(t){ return tabTick_(t, have); }).join('')
    + '</div></div>'
    + '<div class="fld"><label>Tabs — HOPE Management</label>'
    + '<div class="fldnote">Watu, fedha, simu, rekodi na Settings — si ufuatiliaji wa portfolio. / People, money, phones, records and Settings — not portfolio follow-up.</div>'
    + '<div class="checks">'
    + all.filter(isMgmtTab_).map(function(t){ return tabTick_(t, have); }).join('')
    + '</div></div>'
    /* "if I choose approver then approver gets the approval tab automatic" -- so the list is
       always open, and ticking a role in it ticks advappr above by itself (the server adds the
       tab too, whatever the box says). */
    + '<div class="fld" id="rApprovesWrap">'
      + '<label>Huidhinisha maombi ya advance ya wadhifa / Approves advance requests from roles</label><div class="checks">'
      + roleRows.filter(function(r){ return String(r.role||'').toUpperCase() !== me; }).map(function(r){
          var ap = String(r.approver_role||'').toUpperCase();
          var mine = !!me && ap === me;
          return '<label><input type="checkbox" class="rApp" value="'+esc(r.role)+'"'+(mine ? ' checked' : '')+'> '+esc(r.role)
            + (ap && !mine ? ' <span style="color:var(--mut);font-size:11px">(sasa / now: '+esc(r.approver_role)+')</span>' : '')
            + '</label>'; }).join('')
      + '</div><div class="fldnote">Ukitiki wadhifa hapa, wadhifa huu unapata tab ya <b>advappr</b> wenyewe, na maombi ya advance ya wadhifa huo huja kwenye dawati lake, ndani ya zone zake. Wadhifa una mwidhinishaji mmoja tu: ukiutiki hapa, unaondoka kwa yule wa awali.'
        + ' / Tick a role here and this role gets the <b>advappr</b> tab by itself; that role\'s advance requests then come to this desk, within its zones. A role has ONE approver: ticking it here takes it off the one it had.'
        + (S.routingOn === false ? '<br>⚠️ ' + esc(S.routingNote || '') : '') + '</div></div>'
    + '<div class="fld"><label>Mwidhinishaji wa wadhifa huu — wadhifa / Approver of this role — a role</label>'
      + '<select id="rApproverRole"><option value="">— hakuna / none —</option>'
      + roleRows.map(function(r){ var rr = String(r.role||'').toUpperCase();
          return '<option value="'+esc(r.role)+'"'+(rr === curAppr ? ' selected' : '')+'>'+esc(r.role)
            + (rr === me ? ' — wadhifa uleule: msimamizi kwa msimbo / same role: a supervisor per code' : '')+'</option>'; }).join('')
      + (curAppr && !roleKnown ? '<option value="'+esc(curAppr)+'" selected>'+esc(curAppr)+'</option>' : '')
      + '</select>'
      + '<div class="fldnote">Kila mwenye wadhifa huo huona na kuamua maombi ya advance ya wadhifa huu, ndani ya zone zake — FIELD OFFICER → GMO, MANAGER → GMO, PMO COLLECTION → PMO MANAGER — na anapata tab ya <b>advappr</b> wenyewe. Ukichagua wadhifa huu wenyewe (CREDIT → CREDIT), taja msimamizi mmoja hapa chini, au kwenye kila msimbo — tab ya <b>advappr</b> inakwenda kwa mtu huyo tu, si kwa wenye wadhifa wote. Mtu mmoja (hapa chini, au kwenye msimbo) anashinda wadhifa.'
        + ' / Every holder of that role sees and decides this role\'s advance requests, within their zones — FIELD OFFICER → GMO, MANAGER → GMO, PMO COLLECTION → PMO MANAGER — and gets the <b>advappr</b> tab by itself. Pick this role itself (credit → credit) and name one supervisor below, or on each code — the <b>advappr</b> tab goes to that person only, not to every holder of the role. A named person (below, or on a code) wins over the role.</div></div>'
    + '<div class="fld"><label>Msimamizi wa wadhifa huu — mtu mmoja / One supervisor for this whole role</label>'
      + '<select id="rSupCode"'+(codesMasked ? ' disabled' : '')+'><option value="">— hakuna / none —</option>'
      + codeRows.map(function(c){ return '<option value="'+esc(c.code)+'"'+(c.code === supCode ? ' selected' : '')+'>'+esc(c.name||'')+' · '+esc(c.role||'')+'</option>'; }).join('')
      + '</select>'
      + '<div class="fldnote">Maombi yote ya advance ya wadhifa huu huenda kwa mtu huyu, zone yoyote, bila kumchagua kwenye kila msimbo. Msimamizi aliyechaguliwa kwenye msimbo wenyewe anashinda.'
        + ' / Every advance request of this role goes to this person, whatever the zone, with nothing to set on each code. A supervisor named on a code itself wins over this.</div></div>'
    + '<div class="fld"><label>Tabs — HOPE Loan</label>'
    + '<div class="fldnote">Hizi hufungua HOPE LOAN, si skrini za HOPE PMO. / These open HOPE LOAN screens, not HOPE PMO ones.</div>'
    + '<div class="checks">'
    + all.filter(isLoanTab_).map(function(t){ return tabTick_(t, have); }).join('')
    + '</div></div>'
    + '<button class="btn w" id="rSave">Hifadhi / Save</button>'
    + (isNew ? '' : '<button class="btn ghost w" style="margin-top:8px;color:var(--bad);border-color:var(--badline)" id="rDel">Futa / Delete role</button>'));
  // Ticking a role to approve ticks the approval tab by itself: one decision, not two.
  var apprTick = document.querySelector('.rTab[value="advappr"]');
  Array.prototype.forEach.call(document.querySelectorAll('.rApp'), function(c){
    c.onchange = function(){ if (c.checked && apprTick) apprTick.checked = true; };
  });
  $('#rSave').onclick = function(){
    var tabs = Array.prototype.filter.call(document.querySelectorAll('.rTab'), function(c){ return c.checked; })
      .map(function(c){ return c.value; }).join(',');
    var approves = Array.prototype.filter.call(document.querySelectorAll('.rApp'), function(c){ return c.checked; })
      .map(function(c){ return c.value; }).join(',');
    var supSel = document.getElementById('rSupCode');
    srv('saveRole', { role: $('#rName').value.trim(), tabs: tabs, approves: approves,
      // This role's own approver, as the select shows it: blank clears it.
      approverRole: $('#rApproverRole').value,
      // A disabled picker (codes masked) says nothing, and nothing said is nothing changed.
      approverCode: supSel && !supSel.disabled ? supSel.value : undefined })
      // The tabs save on any database; the approvals only with RUN-ME-045, and the answer says.
      .then(function(r){ toast(r && r.note ? '⚠️ Tabs zimehifadhiwa; uidhinishaji haujahifadhiwa. / Tabs saved; the approvals were not: ' + r.note : 'Imehifadhiwa. / Saved.', !!(r && r.note)); closeDrawer(); render(); })
      .catch(function(e){ toast(String(e.message||e), true); });
  };
  if (!isNew) $('#rDel').onclick = function(){
    if (!confirm('Futa wadhifa "'+x.role+'"? / Delete this role?')) return;
    srv('deleteRole', { role: x.role })
      .then(function(){ toast('Imefutwa. / Deleted.'); closeDrawer(); render(); })
      .catch(function(e){ toast(String(e.message||e), true); });
  };
}

function teamForm(x){
  var isNew = !x;
  drawer('<h3>'+(isNew?'Timu mpya / New team':esc(x.team))+'</h3>'
    + '<div class="sub">Wasimamizi hapa ndio wanaotumika kwenye ugawaji na ripoti zote. / These names drive assignment and every leader report.</div>'
    + '<div class="fld"><label>Timu / Team</label><input id="tTeam" value="'+esc(x?x.team:'')+'"'+(isNew?'':' readonly')+'></div>'
    + '<div class="fld"><label>Msimbo wa timu / Team code</label>'
      + '<div style="display:flex;gap:8px"><input id="tCode" style="flex:1" value="'+esc(x&&x.team_code?x.team_code:'')+'">'
      + '<button class="btn sm ghost" id="tGen" style="width:auto">Tengeneza / Generate</button></div>'
      + '<div class="fldnote">Maafisa wa timu hii wanaingia nao. Ukiubadilisha, simu zao zote zinakatwa. / Field officers on this team sign in with this. Changing it releases every one of their handsets.</div></div>'
    + TEAM_ROLES.map(function(c){
        // "my final thought of the teams and staff table" renamed EXPECTED to EARLY COL --
        // the column is still `expected`, only the label people see changes.
        var label = c === 'expected' ? 'EARLY COL' : c.toUpperCase();
        return '<div class="fld"><label>'+label+'</label><input id="t_'+c+'" value="'+esc(x&&x[c]?x[c]:'')+'"></div>';
      }).join('')
    + TEAM_EXTRA.map(function(e){
        return '<div class="fld"><label>'+esc(e[1])+'</label><input id="t_'+e[0]+'" value="'+esc(x&&x[e[0]]?x[e[0]]:'')+'"></div>';
      }).join('')
    + '<button class="btn w" id="tSave">Hifadhi / Save</button>'
    /* MERGE IS A FIRST-CLASS CHOICE, NOT A CONSOLATION AFTER A FAILED DELETE.

         "Am not seeing the merge team option (provide opt to the new merged team name)"
         "and of course its the better option"

       It WAS only offered when a delete was refused, which meant it existed exactly where
       nobody would look for it -- behind an error. And it is the better option for the case
       that actually happens: a misspelling holding real work. So it sits above Delete, with
       every other team to choose from by name, and it says plainly what will happen. */
    + (isNew ? '' :
        '<div class="fld" style="margin-top:14px"><label>Unganisha na timu nyingine / Merge into another team</label>'
        + '<select id="tMergeTo"><option value="">— chagua timu sahihi / choose the correct team —</option>'
        /* EXACT comparison, not upper-cased. `teams.team` is the primary key and Postgres
           compares it exactly, so TUNDURU and Tunduru are two separate rows -- which is how a
           duplicate comes to exist at all. Excluding case-insensitively hid the very team
           somebody was trying to merge into, which was reported as "Tunduru is not appearing".
           Only the row you are standing on is left out. */
        + (S.teamNames || []).filter(function(n){ return String(n) !== String(x.team); })
            .map(function(n){ return '<option>' + esc(n) + '</option>'; }).join('')
        + '</select>'
        + '<div class="fldnote">Kumbukumbu zote za <b>' + esc(x.team) + '</b> zitahamia kwenye timu'
        + ' uliyochagua, kisha jina hili litaondolewa. Hakuna kinachofutwa isipokuwa jina.'
        + ' / Every record filed under <b>' + esc(x.team) + '</b> moves to the team you pick —'
        + ' snapshots, decks, follow-ups, loans, payments, complaints, call logs, handsets and'
        + ' the team lists on access codes. Then this name is removed.'
        + ' <b>Nothing is deleted except the name.</b></div></div>'
        + '<button class="btn ghost w" id="tMerge">\u21c4 Unganisha / Merge this team</button>')
    + (isNew ? '' : '<button class="btn ghost w" style="margin-top:8px;color:var(--bad);border-color:var(--badline)" id="tDel">Futa timu / Delete team</button>'));
  // Generate fills the box so the code is visible BEFORE saving -- an admin has to be able to
  // write it down or read it out, and a code that only appears after the drawer closes gets
  // lost. Nothing is committed until Save.
  document.getElementById('tGen').onclick = function(){
    var A = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', out = '';
    var b = new Uint8Array(6);
    (window.crypto || window.msCrypto).getRandomValues(b);
    for (var i = 0; i < 6; i++) out += A[b[i] % A.length];
    document.getElementById('tCode').value = out;
  };
  document.getElementById('tSave').onclick = function(){
    var p = { team: document.getElementById('tTeam').value.trim(),
              teamCode: document.getElementById('tCode').value.trim() };
    TEAM_ROLES.forEach(function(c){ p[c] = document.getElementById('t_'+c).value.trim(); });
    TEAM_EXTRA.forEach(function(e){ p[e[0]] = document.getElementById('t_'+e[0]).value.trim(); });
    srv('saveTeam', p).then(function(r){
      toast(r.rotated
        ? ('Msimbo umebadilishwa — simu ' + money(r.released) + ' zimekatwa. / Code changed, ' + money(r.released) + ' handset(s) released.')
        : 'Imehifadhiwa. / Saved.');
      closeDrawer(); render();
    }).catch(function(e){ toast(String(e.message||e), true); });
  };
  /* A MISSPELLED TEAM HOLDS REAL WORK.

       "Team TUNDURU should be deleted because the correct one is Tunduru. it fails saying it
        has expected snapshots"

     Refusing the delete is right -- removing a team that still holds records would orphan
     them. But the admin's intention was never "throw the snapshots away"; it was "these belong
     to the other spelling". So when the server refuses, the screen offers the merge instead of
     leaving them at a dead end with an error they cannot act on. */
  var mrg = document.getElementById('tMerge');
  if (mrg) mrg.onclick = function(){
    var sel = document.getElementById('tMergeTo');
    var into = sel ? sel.value.trim() : '';
    if (!into){ toast('Chagua timu sahihi kwanza. / Choose the correct team first.', true); return; }
    if (!confirm('Hamisha kumbukumbu ZOTE za ' + x.team + ' kwenda ' + into + ', kisha uondoe '
        + x.team + '?\n\nMove EVERY record from ' + x.team + ' to ' + into
        + ', then remove ' + x.team + '?\n\nNothing is deleted except the name. This cannot be undone.')) return;
    srv('deleteTeam', { team:x.team, moveTo:into }).then(function(r){
      var what = Object.keys(r.moved||{}).map(function(k){ return money(r.moved[k])+' '+k; });
      toast('Imeunganishwa na ' + r.mergedInto + '. / Merged into ' + r.mergedInto
        + (what.length ? ' — ' + what.join(', ') + '.' : ' — nothing needed moving.'));
      closeDrawer(); render();
    }).catch(function(e){ toast(String(e.message||e), true); });
  };
  var del = document.getElementById('tDel');
  if (del) del.onclick = function(){
    if (!confirm('Futa timu '+x.team+'?\n\nDelete this team?')) return;
    var done = function(r){
      toast(r && r.mergedInto
        ? (function(moved){ return 'Imehamishwa kwenda ' + r.mergedInto + (moved ? ' — ' + moved : '') + '. / Merged into ' + r.mergedInto + ' — '
           + (moved || 'nothing to move') + '.'; })(Object.keys(r.moved||{}).map(function(k){ return money(r.moved[k])+' '+k; }).join(', '))
        : (r && r.released
            ? ('Imefutwa \u2014 simu ' + r.released + ' zimekatwa. / Deleted, ' + r.released + ' handset(s) released.')
            : 'Imefutwa. / Deleted.'));
      closeDrawer(); render();
    };
    srv('deleteTeam', { team:x.team }).then(done).catch(function(e){
      var msg = String(e.message||e);
      // Only the "still holds records" refusal has a merge as its answer.
      if (!/still holds|bado ina kumbukumbu/i.test(msg)) { toast(msg, true); return; }
      var into = prompt(msg + '\n\n— — —\nAndika jina la timu sahihi ya kuihamishia,'
        + ' au bonyeza Cancel.\nType the CORRECT team to merge ' + x.team
        + ' into, or press Cancel:', '');
      if (!into || !into.trim()) return;
      if (!confirm('Hamisha kumbukumbu zote za ' + x.team + ' kwenda ' + into.trim().toUpperCase()
          + ', kisha futa ' + x.team + '?\n\nMove EVERY record from ' + x.team + ' to '
          + into.trim().toUpperCase() + ', then remove ' + x.team + '? Nothing is deleted except the name.')) return;
      srv('deleteTeam', { team:x.team, moveTo:into.trim() }).then(done)
        .catch(function(e2){ toast(String(e2.message||e2), true); });
    });
  };
}

/* EVERY report that grows, not just the big five. This list used to stop at Call Logs, which
   left an admin able to clean five things and stuck with the rest.
   `kept` marks the registers people ALSO type into from inside the app. Cleaning a date there
   takes only what arrived in an upload -- a complaint logged at the desk is somebody's work, not
   a report, and must not vanish in a tidy-up.
   COMMENTS ARE NEVER REMOVED (owner, 29 Dec 2026): the Comments Log is shown in the board by date
   (`never`) and has no box to tick, and a customer who has a comment stays on the follow-up list. */
var CLEAN_TYPES = [
  { key:'expected',       label:'Expected Repayment' },
  { key:'defaulters',     label:'Defaulters (initial + current)' },
  { key:'received',       label:'Received Payments' },
  { key:'abnormal',       label:'Abnormal Payments' },
  { key:'calls',          label:'Call Logs' },
  { key:'loans',          label:'Loan Pipeline (all stages)' },
  { key:'comments',       label:'Comments Log', never:1 },
  { key:'complaints',     label:'Complaints', kept:1 },
  { key:'restructures',   label:'Loan Restructuring', kept:1 },
  { key:'demand_notices', label:'Demand Notices', kept:1 },
  /* The one register that grew with no way to clean it: a customer who leaves the deck keeps
     their row on purpose, so nothing ever removed one. It is last in the list and marked,
     because a customer with a comment is never taken from it. */
  { key:'followup',       label:'Follow-up list (customers with no comment)', keeps:1 },
];

/* The storage half of the Settings screen, drawn twice: once as a placeholder so the tab can
   PAINT, and again when the counting comes back. It was part of the blocking Promise.all, and
   on the night the database was struggling that meant the whole Settings tab sat on a spinner
   waiting for the slowest, least urgent number on the page. The switch an admin comes here for
   in an emergency -- open/close the system -- must never queue behind a row count. */
function sgKpis_(sg){
  return kpi('Stored rows', sg ? money(sg.totalRows) : '…',
      sg ? ((sg.oldest||'—')+' → '+(sg.newest||'—')) : 'inahesabu / counting…', null, 'sgRowsK')
    + kpi('Database used', sg ? mb(sg.bytes) : '…',
      sg ? (mb(sg.perMonth)+' / month at this rate') : 'inahesabu / counting…', null, 'sgBytesK');
}

function sgPlanNote_(sg){
  if (!sg) return 'Nafasi inahesabiwa nyuma ya pazia — ukurasa huu uko tayari.'
    + ' / Storage is being counted in the background — the rest of this page is ready now.';
  return 'Supabase Free ni <b>500 MB</b>, Pro ni <b>8 GB</b>.'
    + ' / Free tier holds 500 MB, Pro holds 8 GB. Kwa kasi ya sasa (' + mb(sg.perDay) + ' kwa siku),'
    + ' 8 GB inatosha takriban <b>' + (sg.perMonth>0 ? Math.floor(8*1024*1024*1024/sg.perMonth) : '∞')
    + ' miezi</b> bila kusafisha. / at the current rate, 8 GB lasts about that many months with no cleanup.'
    + ' Ukisafisha tarehe za zamani hapa chini, haitajaa kamwe. / Clean old dates below and it never fills.'
    /* The server says when the day-by-day board is partial (the counting function is not in
       the database yet) -- said here, or the board below quietly shows fewer dates than the
       totals imply and somebody "cleans" guessing at what is there. */
    + (sg.undated && sg.undated.length
        ? '<br><b>Angalizo / Note:</b> mgawanyo kwa tarehe haupo kwa: ' + esc(sg.undated.join(', '))
          + '. Endesha db/RUN-ME-012 (DOSE 1) kuurudisha. / The day-by-day split is missing for those'
          + ' reports until db/RUN-ME-012 DOSE 1 is run — totals above are still exact.'
        : '');
}

function sgDatesBoard_(sg){
  var dates = sg ? sg.dates : [];
  return board('sgDates','Kilichohifadhiwa kwa tarehe / What is stored, by date',
      sg ? 'row counts per report type — delete a date and that day’s history goes with it'
         : 'inahesabu nyuma ya pazia / still counting in the background',
      dates, [col('date','Date','date')].concat(CLEAN_TYPES.map(function(t){
        return col(t.key, t.label, 'num'); })).concat([col('total','Total','num')]),
      sumRow(dates, CLEAN_TYPES.map(function(t){ return t.key; }).concat(['total'])));
}

function sgFill_(sg){
  // The person may have moved on while this counted; a patch must never paint another tab.
  if (S.view !== 'settings' || !$('#sgRowsK')) return;
  $('#sgRowsK').innerHTML = money(sg.totalRows);
  var s1 = $('#sgRowsKS'); if (s1) s1.textContent = (sg.oldest||'—')+' → '+(sg.newest||'—');
  $('#sgBytesK').innerHTML = mb(sg.bytes);
  var s2 = $('#sgBytesKS'); if (s2) s2.textContent = mb(sg.perMonth)+' / month at this rate';
  var pn = $('#sgPlanNote'); if (pn) pn.innerHTML = sgPlanNote_(sg);
  var dt = $('#clDate'); if (dt && !dt.value) dt.value = sg.oldest || '';
  var b = $('#sgDates');
  if (b){
    var tmp = document.createElement('div');
    tmp.innerHTML = sgDatesBoard_(sg);
    b.parentNode.replaceChild(tmp.firstChild, b);
  }
}

/* THE ROLES THAT SIGN IN THROUGH THE APP ONLY (handbook Part 182; the rule is api/_lib/link-gate.js).

     "Now I need in settings to select roles that can access system only through app. As you know all field officers are intended to use app only
      for calls supervision. But office staff use both app and web interfaces. Now everyone must access system even officers the problem is
      accessing from where."
     "I want to choose roles that cant access the sytem nor app through link - so detect that at login"            -- the owner, 30 Nov 2026

   A tick for every role that exists (the list Roles & access draws). A ticked role cannot open the system or HOPE Calls through the web link:
   at login it is told to use the installed app. A role that can open Settings is shown and cannot be ticked (whoever can undo this is never the
   one it stops). The card draws the SERVER'S answer and decides nothing; Save is wired by wireForms() on every paint. */
function linkRolesCard_(lr){
  var head = '<div class="card" id="lrCard"><div class="card-h">Vyeo vinavyoingia kwa app tu / Roles that sign in through the app only'
    + '<span class="sub">Si kwa kiungo cha wavuti / not through the web link</span></div><div class="cleanbox">';
  if (!lr || lr.failed || !lr.roles) {
    return head + '<div class="note" style="color:var(--bad)">Orodha ya vyeo haikupatikana kwa sasa / the list of roles could not be read for now'
      + (lr && lr.failed ? ' \u2014 ' + esc(lr.failed) : '') + '</div></div></div>';
  }
  var n = 0, rows = lr.roles.map(function(r){
    if (r.picked) n++;
    var why = r.never ? ' <span style="color:var(--mut)">\u00B7 kinaweza kufungua Mipangilio, hakizuiwi / can open Settings, never kept out</span>'
      : (r.teamCodes ? ' <span style="color:var(--mut)">\u00B7 misimbo yote ya timu / every team code</span>'
        : (r.codes ? ' <span style="color:var(--mut)">\u00B7 misimbo ' + esc(r.codes) + ' / ' + esc(r.codes) + (r.codes === 1 ? ' code' : ' codes') + '</span>' : ''));
    return '<label style="display:flex;align-items:center;gap:10px;padding:7px 2px;border-bottom:1px solid var(--line);font-size:13px">'
      + '<input type="checkbox" class="lrcb" value="' + esc(r.role) + '"' + (r.picked ? ' checked' : '') + (r.never ? ' disabled' : '') + '>'
      + '<span><b>' + esc(r.role) + '</b>' + why + '</span></label>';
  }).join('');
  return head
    + '<div class="note" style="margin-bottom:8px">Cheo kilichowekewa alama hakiwezi kufungua mfumo wala HOPE Calls kwa kiungo cha wavuti (kivinjari):'
      + ' kinaambiwa wakati wa kuingia kitumie app ya HOPE Calls iliyosakinishwa. Ndani ya app kinaingia kama kawaida. Vyeo visivyo na alama vinaingia popote.'
      + ' / A ticked role cannot open the system or HOPE Calls through the web link (a browser): at login it is told to use the installed HOPE Calls app.'
      + ' Inside the app it signs in as usual. Roles with no tick sign in from anywhere.</div>'
    + '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:6px">'
    + '<span class="chip ' + (n ? 'warn' : 'ok') + '" id="lrState">' + (n ? ('VYEO ' + n + ' KWA APP TU / ' + n + (n === 1 ? ' ROLE' : ' ROLES') + ' APP ONLY')
        : 'HAKUNA KILICHOCHAGULIWA / NOTHING PICKED') + '</span>'
    + '<button class="btn sm" id="lrSave">Hifadhi / Save</button></div>'
    + '<div>' + rows + '</div>'
    + (lr.stale && lr.stale.length ? '<div class="note" style="margin-top:8px">Majina haya yapo kwenye orodha lakini si vyeo tena; yataondoka ukihifadhi / these names are on the list but are no longer roles; they go when you save: '
        + esc(lr.stale.join(', ')) + '</div>' : '')
    + '<div class="note" style="margin-top:8px">Kivinjari kilichokwisha ingia nacho kinatolewa: mfumo kwenye bofyo linalofuata, HOPE Calls ndani ya dakika chache.'
      + ' TV inayoonyesha Presentation kwa msimbo wa cheo chenye alama nayo ni kivinjari: itumie msimbo wa cheo kisicho na alama.'
      + ' / A browser that is already in is put out too: the portal at its next click, HOPE Calls within a few minutes.'
      + ' A TV that shows the Presentation with a ticked role\'s code is a browser as well: give it a code of a role with no tick.</div>'
    + '<div class="note" style="margin-top:8px">Hii inamzuia anayefungua kiungo kwenye kivinjari. Haimzuii mtu anayetengeneza ombi la uongo linalojifanya app kwa makusudi: hilo linahitaji toleo jipya la app.'
      + ' / This stops whoever opens the link in a browser. It does not stop a person who deliberately forges a request to look like the app: that needs a new build of the app.</div>'
    + '</div></div>';
}

/* THE ROLE SORTER ON THE ACCESS CODES CARD (handbook Part 191)
     "ROLE SORTER AT (Misimbo ya kuingia / Access codes) please." -- the owner, 1 Dec 2026.
   ONE dropdown in the card's head, read both ways the word can be meant: choose ONE role and only its codes show (as "team sort" on
   the Defaulters Followup tab was a choice of teams, 29 Nov), or keep every code and have them stand role by role. The list arrives
   in name order and that is still how it opens.

   NOTHING IS READ AND NOTHING IS REBUILT. The rows are the ones the card drew: a choice hides the rows of the other roles and, for
   "by role", moves the same rows into role order, so every Edit button keeps the handler wireForms() gave it. The choice lives in
   S.acRole for the visit. acApply_() puts it back on a card that was drawn again (a code saved, a repaint): wireAcRole_() is run by
   wireForms() at every paint and is safe to repeat (it assigns one handler and applies the choice to rows that are on the page now:
   no timer, no request, no listener, no focus).

   A role is compared as Roles & access compares it (blanks aside, any case). A lost phone's code (the server says `lost`) stands
   under the words its chip prints, never under its mark: its key is lower-case, which no role's key can be.

   THE SAME SORTER ON THE FIELD OFFICER ACCOUNTS CARD (handbook Part 280)
     "I want role sorter at Akaunti za maafisa / Field officer accounts too / In user management tab" -- the owner, 22 Dec 2026.
   One set of functions draws both dropdowns and applies both (RSORT_CARDS says which card is which); only the choice each card
   keeps for the visit is its own (S.acRole, S.ofRole). wireAcRole_() wires whichever of the two cards is on the page. */
var AC_ALL = '', AC_BY_ROLE = '*', AC_LOST = 'lost';
/* The two cards that carry a role sorter: the dropdown, the count beside it, the body of rows, the two attributes each row
   carries (its place as the list arrived, and its role key) and where the visit's choice is kept in S. */
var RSORT_CARDS = [
  { sel: 'acRole', shown: 'acShown', body: 'acBody', i: 'data-aci', r: 'data-acr', keep: 'acRole',
    tip: 'Chagua cheo kuona misimbo yake tu, au panga yote kwa cheo / Choose a role to see its codes only, or stand them all by role' },
  { sel: 'ofRole', shown: 'ofShown', body: 'ofBody', i: 'data-ofi', r: 'data-ofr', keep: 'ofRole', sn: true,
    tip: 'Chagua cheo kuona akaunti zake tu, au panga zote kwa cheo / Choose a role to see its accounts only, or stand them all by role' },
];
function acRoleKey_(x){ return x && x.lost ? AC_LOST : String(x && x.role != null ? x.role : '').replace(/\s+/g, ' ').trim().toUpperCase(); }
function acRoleLabel_(x){
  return x && x.lost ? 'Simu imepotea / Lost phone'
    : (String(x && x.role != null ? x.role : '').replace(/\s+/g, ' ').trim() || '(hakuna cheo / no role)');
}
/** The roles the codes carry, A to Z (the lost phones last: they are not a role), each with how many codes: [{ key, label, n }]. */
function acRoleOpts_(rows){
  var by = {}, out = [];
  (rows || []).forEach(function(x){
    var k = 'k' + acRoleKey_(x);
    if (!Object.prototype.hasOwnProperty.call(by, k)){ by[k] = { key: acRoleKey_(x), label: acRoleLabel_(x), n: 0 }; out.push(by[k]); }
    by[k].n++;
  });
  return out.sort(function(a, b){
    var la = a.label.toUpperCase(), lb = b.label.toUpperCase();
    return ((a.key === AC_LOST) - (b.key === AC_LOST)) || (la < lb ? -1 : la > lb ? 1 : 0);
  });
}
/** What the dropdown should stand on: the visit's choice while it is still one of the card's options, else every role by name. */
function acWant_(sel, choice){
  var want = choice, has = false, i;                   // anything that is not one of the options' own values is not a choice
  for (i = 0; i < sel.options.length; i++) if (sel.options[i].value === want) has = true;
  return has ? want : AC_ALL;
}
/** The dropdown in a card's head: the two ways to see every role first, then each role the card's rows carry with its count. */
function acSortSelect_(card, rows){
  var opts = acRoleOpts_(rows);
  return '<label for="' + card.sel + '">Cheo / Role</label> '
    + '<select id="' + card.sel + '" style="max-width:260px;padding:4px 6px;border:1.5px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font:inherit"'
      + ' title="' + card.tip + '">'
      + '<option value="' + AC_ALL + '">Vyeo vyote, kwa jina / All roles, by name (' + money(rows.length) + ')</option>'
      + '<option value="' + AC_BY_ROLE + '">Vyeo vyote, kwa cheo / All roles, by role (' + money(rows.length) + ')</option>'
      + opts.map(function(o){ return '<option value="R:' + esc(o.key) + '">' + esc(o.label) + ' (' + money(o.n) + ')</option>'; }).join('')
    + '</select>'
    + ' <span id="' + card.shown + '"></span>';
}
/* WHOSE HR RECORD A SIGN-IN CARRIES (handbook Part 314), under its name; the red chip says HR's name for it has nothing in common with the sign-in's. */
function acHrLine_(x){
  if (!x || !x.hr) return '';
  return '<div class="fldnote">HR: ' + esc(x.hr.name || '—') + ' · ' + esc(x.hr.id)
    + (x.hr.odd ? ' <span class="chip bad">jina haliendani / name does not match</span>' : '') + '</div>';
}
/* THE TEAMS COLUMN STANDS LAST, AFTER THE EDIT BUTTON (handbook Part 326)
     "I hustle alot to scroll right the (Misimbo ya kuingia / Access codes) table list, please take the teams column list last after
      edit button" -- the owner, 26 Dec 2026.
   A code can hold twenty teams, and the list pushed the supervisor, the code and Edit off the right edge of the screen. Only the place
   of the column changed: the cells, the role sorter (it finds rows by their attributes, never by a cell's place) and Edit are as they were.
   The same day the owner gave it as a rule for every table that prints a list of teams: that column is the last one. */
function acCard_(ac){
  var rows = (ac && ac.rows) || [];
  return '<div class="card"><div class="card-h">Misimbo ya kuingia / Access codes'
      + '<span class="sub">'
        + acSortSelect_(RSORT_CARDS[0], rows)
        + ' <button class="btn sm" id="newCode" style="margin-left:8px">+ Msimbo mpya / New code</button>'
        + ' <a href="/upload?admin=1" style="margin-left:8px">Pakia orodha / Upload a list &rarr;</a></span></div>'
      + '<div class="scroll"><table><thead><tr><th>Name</th><th>Role</th><th>Msimamizi / Supervisor</th><th>Code</th><th></th><th>Teams</th></tr></thead><tbody id="acBody">'
      + rows.map(function(x, i){
          return '<tr data-aci="' + i + '" data-acr="' + esc(acRoleKey_(x)) + '"><td>'+esc(x.name)+(x.vacant ? ' <span class="chip mut">nafasi wazi / vacant</span>' : '')+acHrLine_(x)+'</td><td>'+(x.lost ? '<span class="chip bad">Simu imepotea / Lost phone</span>' : esc(x.role))+'</td>'
            // The supervisor as a NAME -- the code it is stored as is a password.
            + '<td>'+(x.supervisorName ? esc(x.supervisorName) : (x.supervisor ? '<span class="chip bad">msimbo haupo / code gone</span>' : '—'))+'</td>'
            + '<td><code>'+esc(x.code)+'</code></td>'
            + '<td class="r"><button class="btn sm ghost" data-code="'+esc(x.code)+'">Badili / Edit</button></td>'
            // LAST (see above). A code with no team list, or an EMPTY one, holds every team (auth.js reads both that way): the cell says ALL for both, never a blank.
            + '<td>'+(x.lost ? '&mdash;' : esc(x.teams && x.teams.length ? x.teams.join(', ') : 'ALL'))+'</td></tr>';
        }).join('') + '</tbody></table></div></div>';
}
/** Put the visit's choice on ONE card that is on the page now: the dropdown's value, which rows show, their order, their S/N where
    the card has one, and how many show. Rows are hidden and moved, never rebuilt; a card already in that state is left untouched. */
function acApplyOne_(card){
  var body = document.getElementById(card.body), sel = document.getElementById(card.sel);
  if (!body || !sel) return;
  var want = acWant_(sel, S[card.keep]);
  if (sel.value !== want) sel.value = want;
  var one = want.indexOf('R:') === 0 ? want.slice(2) : null, byRole = want === AC_BY_ROLE;
  var trs = Array.prototype.slice.call(body.querySelectorAll('tr[' + card.i + ']'));
  var idx = function(tr){ return Number(tr.getAttribute(card.i)) || 0; };
  var lost = function(tr){ return (tr.getAttribute(card.r) || '') === AC_LOST ? 1 : 0; };
  var order = trs.slice().sort(function(a, b){
    if (byRole){
      if (lost(a) !== lost(b)) return lost(a) - lost(b);                  // the lost phones last: they are not a role
      var ka = a.getAttribute(card.r) || '', kb = b.getAttribute(card.r) || '';
      if (ka !== kb) return ka < kb ? -1 : 1;
    }
    return idx(a) - idx(b);
  });
  var moved = false, shown = 0, i;
  for (i = 0; i < order.length; i++) if (order[i] !== trs[i]) moved = true;
  if (moved) order.forEach(function(tr){ body.appendChild(tr); });
  order.forEach(function(tr){
    var ok = one == null || (tr.getAttribute(card.r) || '') === one, disp = ok ? '' : 'none';
    if (tr.style.display !== disp) tr.style.display = disp;
    if (!ok) return;
    shown++;
    /* A card with an S/N column (the officers') numbers the rows as they stand now: a list filtered or re-ordered still reads 1, 2, 3. */
    if (card.sn){ var cell = tr.querySelector('td.sn'); if (cell && cell.textContent !== String(shown)) cell.textContent = String(shown); }
  });
  var out = document.getElementById(card.shown);
  var txt = one == null ? '' : 'inaonyesha / showing ' + money(shown) + ' / ' + money(order.length);
  if (out && out.textContent !== txt) out.textContent = txt;
}
function acApply_(){ RSORT_CARDS.forEach(acApplyOne_); }
function wireAcRole_(){
  RSORT_CARDS.forEach(function(card){
    var sel = document.getElementById(card.sel);
    if (sel) sel.onchange = function(){ S[card.keep] = sel.value; acApplyOne_(card); };
  });
  acApply_();
}

/** The Field officer accounts card: its role sorter (the same one as the access codes card), the note about accounts that have no
    passcode, and a row for each account. */
function ofCard_(cu){
  var rows = (cu && cu.rows) || [];
  return '<div class="card"><div class="card-h">Akaunti za maafisa / Field officer accounts'
      + '<span class="sub">'
        + acSortSelect_(RSORT_CARDS[1], rows)
        + ' <button class="btn sm" id="newOfficer" style="margin-left:8px">+ Afisa mpya / New officer</button></span></div>'
    + (cu && cu.withoutPasscode
        ? '<div class="note bad" style="margin:10px 14px"><b>'+money(cu.withoutPasscode)+'</b> akaunti bado zinatumia usajili wa zamani bila nenosiri.'
          + ' / accounts are still signed in from the old passcode-free registration.'
          + ' Issue each one a passcode to close it.</div>'
        : '')
    + '<div class="scroll"><table><thead><tr><th class="sn">S/N</th><th>Name</th><th>Team</th><th>Phone</th><th>Role</th>'
      + '<th>Passcode</th><th>Status</th><th class="r">Calls</th><th></th></tr></thead><tbody id="ofBody">'
    + (rows.length ? rows.map(function(u, i){
        return '<tr data-ofi="' + i + '" data-ofr="' + esc(acRoleKey_(u)) + '"><td class="sn">'+(i+1)+'</td><td><b>'+esc(u.name||'')+'</b></td><td>'+esc(u.team||'')+'</td>'
          + '<td>'+esc(u.phone||'')+'</td>'
          + '<td>'+esc(u.role||'')+(u.is_leader?' <span class="chip">leader</span>':'')+'</td>'
          + '<td>'+(u.hasPasscode?'<span class="chip ok">set</span>':'<span class="chip bad">none</span>')+'</td>'
          + '<td>'+(!u.active ? '<span class="chip bad">off</span>'
                    : u.signedIn ? '<span class="chip ok">signed in</span>'
                    : '<span class="chip mut">not signed in</span>')+'</td>'
          + '<td class="r">'+money(u.calls)+'</td>'
          + '<td class="r"><button class="btn sm ghost" data-user="'+esc(u.user_id)+'">Simamia / Manage</button></td></tr>';
      }).join('') : '<tr><td colspan="9" style="text-align:center;color:var(--mut);padding:20px">Hakuna akaunti bado. / No accounts yet.</td></tr>')
    + '</tbody></table></div></div>';
}

VIEWS.settings = function(){
  /* accessCodes and officerAccounts moved to VIEWS.usermgmt (above): this screen no longer fetches either. THE TEAM COUNT STAYS HERE (handbook Part 251): it is what the
     sales-target line under the weekly target multiplies by, so it is read with this screen, whichever screen the session opened first (the one list the page remembers
     for a while, srvTeams_). A list that cannot be read is no reason for Settings not to open: the line then counts one team. */
  return Promise.all([srv('settings'), srv('systemOpenGet'),
      // The roles that sign in through the app only (handbook Part 182). Its failure is drawn on its own card: it never takes Settings down.
      srv('linkRolesGet').catch(function(e){ return { failed: String((e && e.message) || e) }; }),
      srvTeams_().catch(function(){ return null; })]).then(function(r){
    var st=r[0], so=r[1], lr=r[2], tm=r[3];
    if (tm && tm.rows) S.teamCount = tm.rows.length;
    var sg = S.storage || null;
    if (!sg){
      /* Fired, not awaited: the tab paints now and this fills the storage panel when it
         lands. A failure writes itself into the note instead of taking the tab down --
         storage arithmetic is the one part of Settings worth having late or not at all. */
      srv('storageUsage').then(function(d){ S.storage = d; sgFill_(d); })
        .catch(function(e){
          var pn = $('#sgPlanNote');
          if (pn && S.view === 'settings') pn.innerHTML =
            'Hesabu ya nafasi imeshindikana kwa sasa / storage count failed for now — '
            + esc(String((e && e.message) || e));
        });
    }
    // The HOPE LOAN visibility switch, read off the settings rows already in hand. Unset
    // means SHOWN -- the switch is newer than every deployment that lacks the row.
    var hlOn = !/^(no|off|0|false|hapana)$/i.test(String(settingVal(st.rows, 'HOPELOAN_VISIBLE', 'YES') || '').trim());
    /* CLAUDIAN-PMO'S CARD (handbook Part 156): its state is the SERVER'S reading of its own settings (one definition of what the switch and the limits mean),
       asked for here without waiting for it, so the screen opens as fast as before and the card fills when the answer lands. */
    S.claudian = null; S.cpTest = null;
    srv('claudianStatus').then(function(d){ S.claudian = d; cpPaint_(); })
      .catch(function(e){ S.claudian = { error: String((e && e.message) || e) }; cpPaint_(); });
    // Access codes, roles & access and officer-account state now live in VIEWS.usermgmt,
    // which sets it when that tab opens. The edit drawers that read it (codeForm, roleForm,
    // officerForm) are unmoved below -- they are not tied to which view painted.
    HEAD = '<div class="kpis">' + kpi('Settings', money(st.rows.length))
        + sgKpis_(sg)
        + '</div>'
        + '<div class="note" id="sgPlanNote">' + sgPlanNote_(sg) + '</div>'
      /* The master open/close switch, the officer-locations button and the HOPE LOAN
         presentation switch used to open this page; by the owner's choice they now sit lower
         down, between Field officer accounts and the Announcement -- see there. */
      /* Uploads append rather than overwrite -- that is what makes trends and "recovery since
         Monday" possible -- so the tables only grow. Nothing breaks when they do (Postgres has
         no cell ceiling), but the plan's disk is finite, so this is where old dates get let go. */
      + '<div class="card"><div class="card-h">Kusafisha ripoti za zamani / Clean old reports'
        + '<span class="sub">chagua tarehe na aina za ripoti / pick a date and the report types</span></div>'
        + '<div class="cleanbox">'
        + '<div class="fld"><label>Tarehe / Date</label><input type="date" id="clDate" value="'+esc((sg && sg.oldest)||'')+'"></div>'
        + '<div class="fld"><label>Aina za ripoti / Report types</label><div class="checks">'
        + CLEAN_TYPES.filter(function(t){ return !t.never; }).map(function(t){
            return '<label><input type="checkbox" class="clType" value="'+t.key+'"> '+esc(t.label)
              // Say it on the box itself, not only in the result. Somebody ticking "Complaints"
              // deserves to know before they press Clean that desk-logged ones are staying.
              + (t.kept ? ' <span style="color:var(--mut);font-size:11px">(zilizopakiwa tu / uploaded only)</span>' : '')
              + (t.keeps ? ' <span style="color:var(--mut);font-size:11px">(wenye maoni wanabaki / customers with a comment stay)</span>' : '')
              + '</label>'; }).join('')
        + '<div style="margin-top:6px"><button type="button" class="btn sm ghost" id="clAll">Chagua zote / Select all</button>'
          + ' <button type="button" class="btn sm ghost" id="clNone">Ondoa zote / Clear</button></div>'
        + '</div></div>'
        + '<label class="chk"><input type="checkbox" id="clThrough"> Na zote za kabla yake / and everything on or before that date</label>'
        + '<div class="clact"><button class="btn sm ghost" id="clCheck">Angalia / Check first</button>'
        + ' <button class="btn sm danger" id="clRun">Futa / Clean</button></div>'
        + '<div id="clOut" class="note" style="display:none"></div>'
        + '</div></div>'
      + fold_('sgdates', 'Kilichohifadhiwa kwa tarehe / What is stored, by date',
              'bofya kufungua / tap to open', sgDatesBoard_(sg))


      /* THE FOLLOW-UP STATUS LIST. Editable, one per line. The BEHAVIOURS are not editable and
         the note says so: the built-in words are the ones other screens know by name -- the
         promise date feeds the Promise to Pay tab and now the bell, the replacement number
         feeds the phone index -- and a new word that silently acquired a promise date would
         start writing rows no report knows how to read. */
      + '<div class="card"><div class="card-h">Hali za ufuatiliaji / Follow-up statuses'
        + '<span class="sub">moja kwa kila mstari / one per line</span></div>'
        + '<div class="cleanbox">'
        + '<div class="note" style="display:block">Unaweza kuhariri au kuongeza. Mpya zote ni '
        + '<b>maoni tu</b> &mdash; hazina kalenda wala kisanduku cha namba mpya.'
        + '<br><i>Edit or add freely. Anything new is a <b>plain comment</b>: no calendar, no '
        + 'new-number box. Those belong to the built-in words below, which other screens know by '
        + 'name &mdash; remove one and its behaviour goes with it.</i></div>'
        + '<div class="fld"><label>Orodha / The list</label>'
          + '<textarea id="fuList" rows="12" style="width:100%;padding:10px 12px;border:1.5px solid var(--line);border-radius:11px;font-family:inherit">'
          + esc((S.fuMeta && S.fuMeta.fuStatuses ? S.fuMeta.fuStatuses : FU_STATUSES).join('\n'))
          + '</textarea></div>'
        + '<div class="fldnote">Zenye kalenda / with a calendar: <b>'
          + esc(((S.fuMeta && S.fuMeta.fuNeedDate) || FU_NEED_DATE).join(', ') || '\u2014') + '</b>'
          + ' &middot; zenye namba mpya / with a new-number box: <b>'
          + esc(((S.fuMeta && S.fuMeta.fuNeedNumber) || FU_NEED_NUMBER).join(', ') || '\u2014') + '</b></div>'
        + '<div class="clact"><button class="btn sm" id="fuListSave">Hifadhi / Save</button></div>'
        + '<div id="fuListOut" class="note" style="display:none"></div>'
        + '</div></div>'

      /* TIPS TIMING. "Am not seeing were to set tips timelapse in settings" -- there was
         nowhere to see, because the two numbers the lightbulb runs on (how often a tip changes,
         how long each one stays up) were a hard-coded fallback nothing could ever override. Two
         plain settings now, read straight out of the same list this screen already has below --
         no extra call to find the current values. */
      + '<div class="card"><div class="card-h">Muda wa vidokezo / Tips timing'
        + '<span class="sub">kitufe cha 💡 juu ya skrini / the 💡 button at the top of the screen</span></div>'
        + '<div class="cleanbox">'
        + '<div class="fld"><label>Kila sekunde ngapi hubadilika / Rotates every (seconds)</label>'
          + '<input type="number" min="30" id="hintEvery" value="'+esc(settingVal(st.rows,'HINT_EVERY_SEC','240'))+'"></div>'
        + '<div class="fld"><label>Hubaki sekunde ngapi / Stays visible for (seconds)</label>'
          + '<input type="number" min="3" id="hintHold" value="'+esc(settingVal(st.rows,'HINT_HOLD_SEC','7'))+'"></div>'
        + '<div class="clact"><button class="btn sm" id="hintTimingSave">Hifadhi / Save</button></div>'
        + '<div id="hintTimingOut" class="note" style="display:none"></div>'
        + '</div></div>'

      /* THE SETTINGS THAT RUN THE BUSINESS -- see SETTINGS_GROUPS above. */
      + SETTINGS_GROUPS.map(function(g){ return settingsGroupCard_(g, st.rows); }).join('')

      /* YOUR OWN CODE. The access code IS the password here, and changing it used to mean
         editing your own row in a list of everybody else's -- a screen for administering other
         people, not for changing your own secret. */
      + '<div class="card"><div class="card-h">Badilisha msimbo wangu / Change my code'
        + '<span class="sub">' + esc(S.me && S.me.name ? S.me.name : '') + '</span></div>'
        + '<div class="cleanbox">'
        + '<div class="fld"><label>Msimbo wa sasa / Current code</label>'
          + '<input id="pwOld" data-secret data-upper autocomplete="off"></div>'
        + '<div class="fld"><label>Msimbo mpya / New code</label>'
          + '<input id="pwNew" data-secret data-upper autocomplete="off"></div>'
        + '<div class="fld"><label>Rudia mpya / Repeat new code</label>'
          + '<input id="pwNew2" data-secret data-upper autocomplete="off"></div>'
        + '<div class="fldnote">Herufi 6 au zaidi, herufi na namba pekee. Utahitaji kuingia upya. '
          + '/ Six characters or more, letters and numbers only. You will be signed out and back in.</div>'
        + '<div class="clact"><button class="btn sm" id="pwSave">Hifadhi / Save</button></div>'
        + '<div id="pwOut" class="note" style="display:none"></div>'
        + '</div></div>'
      /* THE MASTER SWITCH -- the one that decides whether anybody else can see any of the rest.
         Closed, the whole company has HOPE Calls and nothing else: no portal, and no button
         offering it. The admin is never shut out by it -- otherwise there would
         be no way back. Placed here, right after Change my code, by the owner's choice --
         access codes, roles & access and field officer accounts moved to usermgmt (above). */
      + '<div class="card"><div class="card-h">Mfumo kwa watumiaji wote / The system, for everybody'
        + '<span class="sub">HOPE Calls haiathiriki kamwe / HOPE Calls is never affected</span></div>'
        + '<div class="cleanbox">'
        + '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">'
        + '<span class="chip ' + (so.open ? 'ok' : 'bad') + '" id="soState">'
          + (so.open ? 'IMEFUNGULIWA / OPEN' : 'IMEFUNGWA / CLOSED') + '</span>'
        + '<button class="btn sm' + (so.open ? ' danger' : '') + '" id="soToggle">'
          + (so.open ? 'Funga mfumo / Close the system' : 'Fungua mfumo / Open the system') + '</button>'
        + '</div>'
        + '<div class="note" style="margin-top:10px">'
        + (so.open
            ? 'Kila mwenye msimbo anaweza kufungua mfumo.'
              + ' / Everyone with a code can open the portal.'
            : 'Watumiaji wanaona HOPE Calls pekee. Kitufe cha kubadili kimefichwa,'
              + ' na seva inakataa hata mtu akijaribu anwani moja kwa moja.'
              + ' / Users see HOPE Calls only. The switch button is hidden, and the'
              + ' server refuses the portal\'s addresses even if somebody types them in directly.')
        + '</div></div></div>'
      + linkRolesCard_(lr)
      /* "can we track were they are by the devices without lockapp ... officers have become
         many and managing them has been like kids ... some even dare escape with our phones
         and fraud demands of customer installments" -- a live-location link per officer, for
         whoever has the ordinary HOPE Calls app open with location allowed, lock app or not.
         See officerBeat/officerLocationsList. A button here rather than a row of numbers on
         this already-busy screen; the list itself is its own page. */
      + '<div class="card"><div class="card-h">Mahali walipo maafisa / Officer locations'
        + '<span class="sub">Hakuna lockapp inayohitajika / No lock app required</span></div>'
        + '<button class="btn sm" id="sgOfficerLoc">Fungua orodha / Open the list</button></div>'
      /* THE PRESENTATION SWITCH. HOPE LOAN is being perfected inside this portal before the
         company has formally received it, so the owner must be able to present HOPE PMO with
         no trace of it in the sidebar -- and put it back with one press afterwards. Hidden
         means hidden for every sign-in, this admin's included; nothing is deleted and no data
         moves either way. The server side of the same rule lives in canSwitchWorkspace(). */
      + '<div class="card"><div class="card-h">HOPE LOAN kwenye menyu / HOPE LOAN in the sidebar'
        + '<span class="sub">kuficha hakufuti chochote / hiding deletes nothing</span></div>'
        + '<div class="cleanbox">'
        + '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">'
        + '<span class="chip ' + (hlOn ? 'ok' : 'bad') + '" id="hlState">'
          + (hlOn ? 'INAONEKANA / SHOWN' : 'IMEFICHWA / HIDDEN') + '</span>'
        + '<button class="btn sm" id="hlToggle">'
          + (hlOn ? 'Ficha HOPE LOAN / Hide HOPE LOAN' : 'Onyesha HOPE LOAN / Show HOPE LOAN') + '</button>'
        + '</div>'
        + '<div class="note" style="margin-top:10px">'
        + (hlOn
            ? 'Ukificha: navs zote za HOPE LOAN zinatoweka kwenye menyu kwa kila mtumiaji, admin pia.'
              + ' Takwimu na skrini zake zinabaki salama — bonyeza tena kuzirudisha.'
              + ' / Hidden, every HOPE LOAN nav disappears from the sidebar for every sign-in, admin'
              + ' included. Its data and screens stay exactly as they are — press again to bring them back.'
            : 'HOPE LOAN imefichwa: hakuna nav yake inayoonekana kwa yeyote sasa.'
              + ' Hakuna kilichofutwa — bonyeza kuonyesha tena.'
              + ' / HOPE LOAN is hidden: none of its navs are visible to anybody right now.'
              + ' Nothing was deleted — press to show it again.')
        + '</div></div></div>'
      + cpCard_(S.claudian)
      + '<div class="card"><div class="card-h">Tangazo / Announcement'
        + '<span class="sub">huonekana kwenye kila skrini ya portal baada ya kuingia; si kwenye HOPE Calls / shows on every portal screen after sign-in; not in HOPE Calls</span></div>'
        + '<div class="fld"><label>Maandishi / Text (max 500)</label>'
          + '<textarea id="annText" rows="3" maxlength="500" style="width:100%"></textarea></div>'
        + '<div class="fld"><label>Picha / Picture (optional, under about 450 KB)</label>'
          + '<input type="file" id="annFile" accept="image/*"></div>'
        + '<div id="annPrev" style="margin:8px 0"></div>'
        + '<div style="display:flex;gap:8px">'
          + '<button class="btn sm" id="annPost" style="flex:1">Tangaza / Post</button>'
          + '<button class="btn sm ghost" id="annOff">Ondoa / Take it down</button></div>'
        + '<div class="note">Kila aliyeingia kwenye portal ataliona (akifungua au akirudi kwenye ukurasa), na litabaki hadi kila mmoja alifunge.'
          + ' Skrini ya kuingia na HOPE Calls hazilionyeshi. Halifichwi — mtu yeyote anayefika kwenye tovuti anaweza kulisoma.'
          + ' / Everyone signed in to the portal sees it (on opening it or coming back to the tab) and it stays until each person closes it.'
          + ' The sign-in screen and HOPE Calls do not show it. It is NOT private: anyone who can reach the site can read it.</div>'
        + '</div>'
      /* THE RAW KEY/VALUE LIST, FOLDED. It used to be the tab's main table, permanently open
         below everything else -- a hundred-odd rows of internals that made the whole screen
         scroll forever, when the honest use of it is "find one key, change it". Same rows,
         same tap-a-row-to-edit, behind a chip like its two long neighbours. */
      + fold_('setvals', 'Orodha ya thamani / Settings values',
              st.rows.length + ' &middot; bofya mstari kubadili / tap a row to edit',
        '<div class="card">'
        + bar('<button class="btn sm" id="newSetting">+ Badili thamani / Set a value</button>')
        + '<div class="scroll"><table><thead><tr><th>Key</th><th>Value</th></tr></thead><tbody>'
        + st.rows.map(function(r){
            return '<tr data-skey="'+esc(r.key)+'" style="cursor:pointer"><td><code>'+esc(r.key)+'</code></td>'
              + '<td>'+esc(r.value == null ? '' : String(r.value))+'</td></tr>'; }).join('')
        + '</tbody></table></div></div>');
    S.setRows = st.rows;
    S.rows = []; S.cols = null;
    ONROW = null;
  });
};

/* ACCESS CODES, ROLES & ACCESS AND FIELD OFFICER ACCOUNTS -- carved out of Settings onto
   their own tab (handbook Part 212): "settings is getting larger". Same three cards, same
   drawers (codeForm, roleForm, officerForm, below) and the same admin.js module Settings
   and Teams & Staff already load -- opening whichever of the three is opened first is what
   fetches it, so no screen pays twice. Server-side, accessCodes/officerAccounts/saveRole/
   deleteRole/saveAccessCode/deleteAccessCode/saveOfficerAccount/
   deleteOfficerAccount/removeCallUser/phoneLost/phoneLostRow moved from requireAdmin to
   requireUserMgmt (portal-core.js): everyone who already holds Settings keeps every one of
   these exactly as before; a role ticked for usermgmt alone now ALSO reaches them, without
   being handed the business settings, the system switch or the AI configuration too. */
VIEWS.usermgmt = function(){
  /* TWO READS, BOTH ITS OWN (handbook Part 251). The screen also asked for the Teams list, only to count the teams for Settings' sales-target line, and that list answers to
     Teams, Settings and Adjust: a person who holds User management and nothing else was refused it and never saw the screen. The count is Settings' business (below). */
  return Promise.all([srv('accessCodes'), srv('officerAccounts')]).then(function(r){
    var ac=r[0], cu=r[1];
    S.officers = cu;
    S.roles = ac.roles || [];
    // The roles card and its drawer read S.roleMeta, as they did on Settings.
    S.roleMeta = { roles: ac.roles || [], allTabs: ac.allTabs || [] };
    // The code form's supervisor picker reads the codes list, and both forms say when the
    // routing columns (RUN-ME-045) are not in yet.
    S.acRows = ac.rows || []; S.routingOn = ac.routingOn; S.routingNote = ac.routingNote || '';
    // Feeds codeForm's tab checkboxes -- HOPE PMO and HOPE Loan together, same list roleForm
    // already draws from, so "Extra tabs" stops being a box where a typo grants nothing.
    S.allTabs = ac.allTabs || [];
    // Two registers live here because they answer the same question -- who may use this
    // system: an access code is a PORTAL login, a call user is a PHONE registration.
    HEAD = '<div class="kpis">' + kpi('Misimbo / Access codes', money(ac.count))
        + kpi('Akaunti za maafisa / Officer accounts', money(cu.count))
        + '</div>'
      /* WHO MAY SEE WHAT IS DECIDED ONCE, BY ROLE.
           "remove the tabs column from access codes, I need a new role assign table before
            access codes so it always list all existing roles and i click role - it opens all
            existing tabs and I choose what that role while access, so now we decide easy for
            all users"
         Every role in the system, every time -- click one and its tabs open as a tick list.
         A code no longer carries tabs of its own, so there is exactly one place a permission
         is decided and no code can quietly hold a set nobody remembers granting. */
      + '<div class="card" id="rolesCard"><div class="card-h">Nafasi na ruhusa / Roles &amp; access'
        + '<span class="sub">'
        /* Only New role: "remove that start over and clearing access ... we can't bear that accident" (the owner, 23 Dec 2026). */
        + '<button class="btn sm" id="newRole">+ Wadhifa mpya / New role</button></span></div>'
        + '<div class="note" style="margin:10px 14px">Bofya wadhifa kuchagua tabs zake. Kila msimbo wenye wadhifa huu hurithi orodha hii.'
        + ' / Tap a role to tick its tabs. Every access code with that role inherits this list.'
        /* WHO APPROVES WHOSE ADVANCE, set here and on the code form (RUN-ME-045): "choose role
           credit choose supervisor from role credit ... choose role pmo collection choose their
           approver as role pmo manager ... this also sounds neat for me to setup not you in bg".
           The sheet routed by department zone codes with approver codes; the portal routes on
           the role that asks (this column) and, where named, the code's own supervisor. */
        + '<br><b>Uidhinishaji wa advance</b>: unapompa wadhifa tab ya <b>advappr</b>, tiki wadhifa anazoidhinisha (GMO: F.O, MANAGER, BIKE; PMO MANAGER: PMO COLLECTION). Ukitiki wadhifa uleule (CREDIT → CREDIT), kila msimbo huchaguliwa msimamizi wake kwenye fomu ya msimbo.'
        + ' / <b>Advance approvals</b>: when you grant a role the <b>advappr</b> tab, tick the roles it approves (GMO: F.O, MANAGER, BIKE; PMO MANAGER: PMO COLLECTION). Tick the SAME role (credit → credit) and each code then names its supervisor on the code form.'
        + (ac.routingOn === false ? '<br>⚠️ ' + esc(ac.routingNote || '') : '')
        + '</div>'
        + '<div class="scroll"><table><thead><tr><th class="sn">S/N</th><th>Wadhifa / Role</th>'
        /* "At roles what is idadi ... I thought it's number of assigned users by role, I have
           single pmo manager and am seeing 23!" -- it was the tab count, and the users were the
           column after it. Both now say what they count. */
        + '<th>Tabs</th><th class="r">Idadi ya tabs / Tabs count</th><th>Mwidhinishaji wa advance / Advance approver</th><th class="r">Watumiaji / Users (codes)</th><th></th></tr></thead><tbody>'
        + (ac.roles||[]).map(function(r, i){
            var n = (ac.rows||[]).filter(function(x){ return String(x.role||'').toUpperCase() === String(r.role||'').toUpperCase(); }).length;
            var ap = String(r.approver_role || '');
            var apRow = ap ? (ac.roles||[]).filter(function(x){ return String(x.role||'').toUpperCase() === ap.toUpperCase(); })[0] : null;
            var approves = (ac.roles||[]).filter(function(x){ return x.approver_role && String(x.approver_role).toUpperCase() === String(r.role||'').toUpperCase(); })
              .map(function(x){ return x.role; });
            return '<tr class="clickrow" data-role="'+esc(r.role)+'"><td class="sn">'+(i+1)+'</td>'
              /* "I Need to see team / F.O (Field officer) at Nafasi na ruhusa / Roles & access":
                 the row every team code signs in under -- tick it, and every field officer on
                 a team code holds those tabs. */
              + '<td><b>'+esc(r.role)+'</b>'+(r.teamCodes ? ' <span class="chip mut">F.O · misimbo ya timu / team codes</span>' : '')+'</td>'
              /* A role that has never been given a row reads differently from one deliberately
                 emptied, and on a screen being filled in from scratch that difference is the
                 whole point -- it says "this one is still waiting for you". */
              + '<td style="white-space:normal">'+((r.tabs||[]).length ? esc(r.tabs.join(', '))
                  : (r.unset ? '<span class="chip mut">haijawekwa / not set yet</span>' : '—'))+'</td>'
              + '<td class="r">'+((r.tabs||[]).length)+'</td>'
              /* The approver, with the two things worth a warning beside it: the same role (so
                 every code needs a named supervisor) and an approver role that does not hold
                 the approval tab (so nobody would see the requests). And the other direction --
                 which roles this one approves -- since that is how a GMO reads it. */
              + '<td style="white-space:normal">'
                + (ap ? esc(ap)
                    + (ap.toUpperCase() === String(r.role||'').toUpperCase() && !r.approverName ? ' <span class="chip mut">msimamizi kwa msimbo / supervisor per code</span>' : '')
                    + (apRow && (apRow.tabs||[]).indexOf('advappr') < 0 ? ' <span class="chip bad">hana tab advappr / approver lacks the advappr tab</span>' : '')
                  : (r.approverName ? '' : '<span class="chip mut">—</span>'))
                // The one person who supervises the whole role (RUN-ME-046), by name.
                + (r.approverName ? (ap ? ' · ' : '') + '<span class="chip ok">msimamizi / supervisor: ' + esc(r.approverName) + '</span>' : '')
                + (approves.length ? '<div style="color:var(--mut);font-size:11px">huidhinisha / approves: '+esc(approves.join(', '))+'</div>' : '')
              + '</td>'
              + '<td class="r">'+money(n)+'</td>'
              + '<td class="r"><button class="btn sm ghost" data-role="'+esc(r.role)+'">Badili / Edit</button></td></tr>';
          }).join('') + '</tbody></table></div></div>'

      + acCard_(ac)
      /* Field officers cannot create their own accounts any more. An admin issues one against
         the officer's phone number with a passcode, and can switch it off or re-issue the
         passcode at any moment -- both of which release the handset immediately. */
      + fold_('officers', 'Akaunti za maafisa / Field officer accounts',
              cu.count + ' akaunti / accounts', ofCard_(cu));
    S.acRows = ac.rows; S.cuRows = cu.rows;
    S.rows = []; S.cols = null;
    ONROW = null;
  });
};

/* A field officer account. The phone number IS the login name -- it is also what keys their
   call history, so it stays fixed once set. The passcode is shown exactly once, when it is
   generated: it is stored only as a hash, so nobody, including an admin, can read it back. */
function officerForm(x){
  var isNew = !x;
  var teams = (S.officers && S.officers.teams) || [];
  drawer('<h3>'+(isNew?'Afisa mpya / New field officer':esc(x.name||''))+'</h3>'
    + '<div class="sub">Afisa hawezi kujisajili mwenyewe. / An officer cannot register themselves — you issue the account.</div>'
    + '<div class="fld"><label>Jina / Name</label><input id="oName" value="'+esc(x?x.name:'')+'"></div>'
    + '<div class="fld"><label>Simu / Phone (ndio anaingia nayo / this is the login)</label>'
      + '<input id="oPhone" inputmode="tel" value="'+esc(x?x.phone:'')+'"'+(isNew?'':' readonly')+'></div>'
    + '<div class="fld"><label>Timu / Team</label><select id="oTeam"><option value="">— none —</option>'
      + teams.map(function(t){ return '<option'+(x&&x.team===t?' selected':'')+'>'+esc(t)+'</option>'; }).join('')
      + '</select></div>'
    + '<div class="fld"><label>Wadhifa / Role</label><input id="oRole" value="'+esc(x&&x.role?x.role:'OFFICER')+'"></div>'
    + '<label class="chk"><input id="oLeader" type="checkbox"'+(x&&x.is_leader?' checked':'')+'> Kiongozi / Leader (sees reports)</label>'
    /* The scope a leader reads reports over. This existed in the database and NOT on the form,
       so the form could never send it -- and a save that does not mention it used to erase it,
       which is how a multi-team leader kept collapsing to a single team. */
    + '<div class="fld" id="oLtWrap" style="'+(x&&x.is_leader?'':'display:none')+'"><label>Timu anazoziona kiongozi / Leader\'s teams (orodha, au ALL)</label>'
      + '<input id="oLeaderTeams" value="'+esc(x&&x.leader_teams?x.leader_teams.join(', '):'')+'" placeholder="ALL">'
      + '<div class="fldnote">Tupu au ALL = timu zote. / Blank or ALL = every team.</div></div>'
    + '<label class="chk"><input id="oActive" type="checkbox"'+(!x||x.active?' checked':'')+'> Inatumika / Active</label>'
    + '<div class="fldnote">Ukiizima, simu yake inakatwa mara moja. / Switching this off cuts their handset immediately.</div>'
    + '<label class="chk"><input id="oIssue" type="checkbox"'+(isNew?' checked disabled':'')+'> '
      + (isNew ? 'Tengeneza nenosiri / Issue a passcode' : 'Badilisha nenosiri / Issue a NEW passcode')+'</label>'
    + (isNew ? '' : '<div class="fldnote">Nenosiri jipya linakata simu iliyokuwa na la zamani. / A new passcode releases the handset that had the old one.</div>')
    + '<div id="oOut"></div>'
    + '<button class="btn w" id="oSave">Hifadhi / Save</button>'
    /* The middle action between "save" and "delete": release the handset, keep everything
       else. This existed once, in a form nothing could reach any more -- an admin whose
       officer registered with the wrong name or team had no button for the commonest fix. */
    + (x && x.signedIn ? '<button class="btn ghost w" style="margin-top:8px" id="oFree">Ondoa kwenye simu / Sign the phone out</button>'
        + '<div class="fldnote">Historia na akaunti vinabaki; ataingia tena kwa nenosiri lake. / Keeps the account and its history — they simply sign in again.</div>' : '')
    // Switching off keeps their call history and is right for someone who left. Deleting is
    // for accounts that should never have existed -- a test, a typo, a duplicate -- so it is
    // separate, and it says plainly that the call history goes with it.
    + (isNew ? '' : '<button class="btn ghost w" style="margin-top:8px;color:var(--bad);border-color:var(--badline)" id="oDel">Futa kabisa / Delete account</button>'
        + '<div class="fldnote">Kufuta kunaondoa na historia ya simu zake. Kuzima tu kunaihifadhi. / Deleting also removes their call history; switching off keeps it.</div>'));
  var lch = $('#oLeader');
  if (lch) lch.onchange = function(){ var w = $('#oLtWrap'); if (w) w.style.display = lch.checked ? '' : 'none'; };
  var fr = document.getElementById('oFree');
  if (fr) fr.onclick = function(){
    srv('removeCallUser', { userId: x.user_id, mode: 'unregister' })
      .then(function(){ toast('Simu imeondolewa. / The phone is signed out.'); closeDrawer(); render(); })
      .catch(function(e){ toast(String(e.message||e), true); });
  };
  if (!isNew) $('#oDel').onclick = function(){
    if (!confirm('Futa akaunti ya "' + (x.name||'') + '" na historia yake yote ya simu?\n\n'
      + 'Kwa mtu aliyeondoka, ni bora kuizima badala yake. / Delete this account AND all of its call history? '
      + 'For someone who has left, switching it off is usually better.')) return;
    srv('deleteOfficerAccount', { userId: x.user_id })
      .then(function(){ toast('Imefutwa. / Deleted.'); closeDrawer(); render(); })
      .catch(function(e){ toast(String(e.message||e), true); });
  };
  $('#oSave').onclick = function(){
    srv('saveOfficerAccount', { name:$('#oName').value.trim(), phone:$('#oPhone').value.trim(),
      team:$('#oTeam').value, role:$('#oRole').value.trim(),
      isLeader:$('#oLeader').checked, leaderTeams:$('#oLeaderTeams').value.trim(),
      active:$('#oActive').checked,
      issuePasscode: isNew || $('#oIssue').checked })
      .then(function(r){
        if (r.passcode){
          // Shown once, and only here. There is no screen anywhere that can show it again.
          $('#oOut').innerHTML = '<div class="passout"><div class="pl">Nenosiri / Passcode — '
            + 'andika sasa, halitaonekana tena / write it down now, it is never shown again</div>'
            + '<div class="pv">'+esc(r.passcode)+'</div></div>';
          $('#oSave').textContent = 'Nimeandika / Done';
          $('#oSave').onclick = function(){ closeDrawer(); render(); };
          toast('Imehifadhiwa. / Saved.');
        } else { toast('Imehifadhiwa. / Saved.'); closeDrawer(); render(); }
      })
      .catch(function(e){ toast(String(e.message||e), true); });
  };
}

/** Add or edit a portal login. Editing keeps the code itself fixed -- changing it would
    silently orphan whoever is already using it. */
function codeForm(x){
  if (x && x.lost) return lostCodeForm_(x);          // a lost phone's code is not edited (lost-phone.js): it is watched, and ended by deleting it
  var isNew = !x;
  var roles = (S.roles||[]).map(function(r){ return r.role; });
  if (x && roles.indexOf(x.role) < 0) roles.push(x.role);
  /* THE ADVANCE SUPERVISOR OF THIS CODE (RUN-ME-045): one other code, offered by NAME and
     role -- "even select codeuser as the supervisor ... At their code I have to choose one
     credit as supervisor". A read-only admin's list carries no codes (they are masked), so
     the picker is shown disabled rather than offering a choice that cannot be saved. */
  var others = (S.acRows||[]).filter(function(c){ return (!x || c.code !== x.code) && (!c.vacant || c.code === (x && x.supervisor)); })   // nobody approves from an empty seat
    .sort(function(a, b){ return (String(a.role||'') + ' ' + String(a.name||'')).localeCompare(String(b.role||'') + ' ' + String(b.name||'')); });
  var masked = others.some(function(c){ return c.code === '••••'; });
  var sup = String((x && x.supervisor) || '');
  drawer('<h3>'+(isNew?'Msimbo mpya / New access code':'Badili / Edit '+esc(x.name))+'</h3>'
    + '<div class="sub">Msimbo ndio nywila -- usiushirikishe. / The code is the password.</div>'
    + '<div class="fld"><label>Msimbo / Code</label><input id="kCode" value="'+esc(x?x.code:'')+'">'
      + (isNew ? '' : '<div class="fldnote">Unaweza kuubadilisha — mtumiaji ataingia na mpya. / You can change this; the holder signs in with the new one from that moment.'
          + '<br><b>Simu imepotea au imeibiwa? USIBADILISHE msimbo:</b> simu inaripoti mahali ilipo kwa msimbo huu. Bonyeza <b>Simu imepotea</b> hapo chini.'
          + ' / <b>Phone lost or stolen? Do NOT change the code:</b> the phone reports where it is with this code. Press <b>Phone lost</b> below.</div>')
      + '</div>'
    /* THE NAME COMES FROM THE HR REGISTRY, NOT FROM TYPING -- and not from the Teams & Staff roster either.
       "the access code of any leader should be created without inputing another name but by setting only the code for
        that role and they find their names roles and codes ready so that we solve name mismatches too", then "should
        allow picking with search from hr db not teams and staff table, so that we take the really right one".
       The registry row carries the ID, role and zone, so two people sharing a first name are told apart before the code
       is made. Type two letters, pick a hit (codeFindWire_): the name and the role fill from the registry -- the role as
       Roles & access spells it when the registry's first words agree -- and the teams from the roster where that exact
       name already sits. All three stay editable for the rare code that is not a registry person. (The old "Pick from
       Teams & Staff" select was drawn and never filled: a box that did nothing.) */
    + '<div class="fld"><label>Tafuta kwenye rejista ya HR / Search the HR staff registry</label>'
      + '<input id="kFind" placeholder="jina, ID, simu au wadhifa / name, ID, phone or role" autocomplete="off">'
      + '<div id="kHits"></div>'
      + '<div class="fldnote" id="kPicked">Andika herufi 2+: majina na ID kutoka Wafanyakazi (HR). Jina na wadhifa vinajazwa; ID na zone vinaonekana ili uchukue mtu sahihi. / Type 2+ letters: names and IDs from HR staff data. Name and role fill in; the ID and zone show so you take the right one.</div></div>'
    + '<div class="fld"><label>Jina / Name</label><input id="kName" value="'+esc(x?x.name:'')+'"'+(x && x.vacant ? ' disabled' : '')+'>'
      /* A VACANT SEAT (handbook Part 308): "sometimes the role is vacant I need that opt". The tick writes VACANT, which the one rule of a seat cell reads as nobody. */
      + '<label class="chk" style="margin-top:6px"><input type="checkbox" id="kVacant"'+(x && x.vacant ? ' checked' : '')+'> Nafasi iko wazi, hakuna mtu / Vacant: nobody holds this seat</label>'
      + '<div class="fldnote">Hahesabiwi kama kiongozi popote; jina la aliyeondoka linaondoka kwenye Timu na Wafanyakazi. Msimbo bado unafungua mfumo: ubadilishe kama aliyeondoka anaujua.'
        + ' / Counted as nobody anywhere; the last holder\'s name comes off Teams &amp; Staff. The code still opens the system: change it if the person who left knows it.</div></div>'
    + (x && x.hr ? '<div class="fld"><label>Rekodi ya HR / HR record</label>' + acHrLine_(x)
      + (x.code === '••••' ? '' : '<button class="btn sm ghost" id="kUnlink" style="margin-top:6px">Ondoa Staff ID / Remove Staff ID</button>'
        + '<div class="fldnote">Ondoa ikiwa si ya mtu huyu: ataweka yake mwenyewe akiingia tena. / Remove it if it is not this person\'s: they type their own at their next sign-in.</div>')
      + '</div>' : '')
    + '<div class="fld"><label>Wadhifa / Role</label><input id="kRole" list="roleList" value="'+esc(x?x.role:'')+'">'
      + '<datalist id="roleList">'+roles.map(function(r){ return '<option value="'+esc(r)+'">'; }).join('')+'</datalist></div>'
    + '<div class="fld"><label>Timu / Teams (ALL au orodha)</label><input id="kTeams" value="'+esc(x&&x.teams?x.teams.join(', '):'ALL')+'">'
      + '<div class="fldnote">Kwa wadhifa wenye safu kwenye jedwali la timu (OPM, RECOVERY, GMO, MANAGER, CREDIT, EXPECTED, BIKE), orodha hii pia inamweka mtu huyu kwenye Timu na Wafanyakazi. ALL haimpi mtu timu zote — inafungua tu kuona.'
      + '<br>For a role that has a column in the teams table, this list also files the person into Teams &amp; Staff. ALL only opens the view; it never makes somebody the officer of every team.</div>'
      + '</div>'
    + '<div class="fld"><label>Msimamizi wa advance / Advance supervisor (anayeidhinisha maombi ya msimbo huu / who approves this code\'s requests)</label>'
      + '<select id="kSup"'+(masked ? ' disabled' : '')+'><option value="">— hakuna: wadhifa wa kuidhinisha ndio unaamua / none: the approver role decides —</option>'
      + others.map(function(c){ return '<option value="'+esc(c.code)+'"'+(c.code === sup ? ' selected' : '')+'>'+esc(c.name||'')+' · '+esc(c.role||'')+'</option>'; }).join('')
      + '</select>'
      /* "At codes I choose role user as supervisor of the whole dept not assigning every user
         to the same person": one tick writes the chosen person on this code's ROLE instead. */
      + '<label class="chk" style="margin-top:6px"><input type="checkbox" id="kSupRole"> Mfanye msimamizi wa wadhifa wote wa <b id="kSupRoleName">'+esc(x ? x.role : '')+'</b> — si msimbo huu tu / Make them the supervisor of every <b>'+esc(x ? x.role : '')+'</b> code, not this code only</label>'
      + '<div class="fldnote">Akichaguliwa, yeye pekee ndiye anayeona maombi ya advance ya msimbo huu, zone yoyote. Ukitiki "wadhifa wote", anaandikwa mara moja kwenye wadhifa na msimbo huu unaachwa wazi.'
        + ' / When set, only this person sees this code\'s advance requests, whatever the zone. Tick "every code" and they are written once on the role, with this code left blank.'
        + (function(){ var rr = (S.roles||[]).filter(function(r){ return x && String(r.role||'').toUpperCase() === String(x.role||'').toUpperCase(); })[0];
            return rr && rr.approverName ? '<br>Msimamizi wa wadhifa huu sasa / this role\'s supervisor now: <b>' + esc(rr.approverName) + '</b>' : ''; })()
        + (S.routingOn === false ? '<br>⚠️ ' + esc(S.routingNote || '') : '') + '</div></div>'
    /* NO TAB LIST HERE ANY MORE. "remove the tabs column from access codes, I need a new role
       assign table before access codes ... so now we decide easy for all users". A code used
       to be able to carry extra tabs of its own, which meant a permission could be granted in
       two places and audited in neither. Access is decided once, on the ROLE, in the card
       directly above this list -- and saving a code clears whatever extras it was carrying,
       which is the point of moving the decision rather than duplicating it. */
    + '<div class="fldnote" style="margin-bottom:11px">Ruhusa zinatoka kwenye wadhifa &mdash; badilisha kwenye jedwali la <b>Nafasi na ruhusa</b> juu ya orodha hii.'
      + ' / Access comes from the ROLE. Set it in the <b>Roles &amp; access</b> table above this list; saving here clears any extra tabs this code still carried.</div>'
    + '<button class="btn w" id="kSave">Hifadhi / Save</button>'
    /* A PHONE IS LOST OR STOLEN -- one press (phoneLost, handbook Part 181). Not offered to a view-only code (it sees the codes masked and can change nothing). */
    + (isNew || masked || x.code === '••••' ? '' : '<button class="btn ghost w" style="margin-top:8px;color:var(--bad);border-color:var(--badline)" id="kLost">Simu imepotea au imeibiwa / Phone lost or stolen</button>'
        + '<div class="fldnote">Msimbo huu hautafungua chochote tena, lakini simu itaendelea kuripoti mahali ilipo. Mhusika anapewa msimbo mpya. / This code will open nothing any more, and the phone goes on reporting where it is. The person gets a new code.</div>')
    + (isNew ? '' : '<button class="btn ghost w" style="margin-top:8px;color:var(--bad);border-color:var(--badline)" id="kDel">Futa msimbo / Delete code</button>'));
  codeFindWire_(roles);
  var vac = document.getElementById('kVacant'), find = document.getElementById('kFind');
  if (vac) {
    if (find) find.disabled = vac.checked;
    vac.onchange = function(){
      var name = document.getElementById('kName');
      name.value = vac.checked ? 'VACANT' : (x && !x.vacant ? x.name : ''); name.disabled = vac.checked;
      if (find) { find.disabled = vac.checked; if (vac.checked) find.value = ''; }
      var hits = document.getElementById('kHits'); if (hits && vac.checked) hits.innerHTML = '';
    };
  }
  var lostBtn = document.getElementById('kLost');
  if (lostBtn) lostBtn.onclick = function(){ lostAskForm_(x); };
  document.getElementById('kSave').onclick = function(){
    var tabs = Array.prototype.filter.call(document.querySelectorAll('.kTab'), function(c){ return c.checked; })
      .map(function(c){ return c.value; }).join(',');
    var supSel = document.getElementById('kSup');
    srv('saveAccessCode', { code:document.getElementById('kCode').value.trim(), oldCode:(x?x.code:''), name:document.getElementById('kName').value.trim(),
      role:document.getElementById('kRole').value.trim(), teams:document.getElementById('kTeams').value.trim(),
      tabs:tabs,
      // A disabled picker (codes masked) says nothing, and nothing said is nothing changed.
      supervisor: supSel && !supSel.disabled ? supSel.value : undefined,
      roleSupervisor: !!(document.getElementById('kSupRole') && document.getElementById('kSupRole').checked) })
      /* THE ROSTER FOLLOWED, SO SAY SO. Saving a code now also re-files that person in the
         teams table, and a change to a screen the admin is not looking at has to be reported
         or it is indistinguishable from nothing happening. */
      .then(function(r){
        var s = r && r.staff, msg = 'Imehifadhiwa.';
        if (s) {
          var bits = [];
          if (s.renamedOn) bits.push('jina limebadilishwa kwenye timu ' + s.renamedOn + ' / renamed on ' + s.renamedOn);
          if (s.added) bits.push('ameongezwa kwenye timu ' + s.added + ' / added to ' + s.added);
          if (s.cleared) bits.push('ameondolewa kwenye timu ' + s.cleared + ' / removed from ' + s.cleared);
          if (bits.length) msg += ' Timu na Wafanyakazi: ' + bits.join('; ') + ' (' + s.role.toUpperCase() + ').';
        }
        if (r && r.roleSupervisor && r.roleSupervisor.saved) msg += ' Msimamizi wa wadhifa wote wa ' + r.roleSupervisor.role + ' ameandikwa. / Written as the supervisor of every ' + r.roleSupervisor.role + ' code.';
        // The code saves on any database; the supervisors only with RUN-ME-045/046, and the answer says.
        if (r && r.note) msg += ' ⚠️ Msimamizi hajahifadhiwa / the supervisor was not saved: ' + r.note;
        var told = leadersTold_(r && r.leaders);          // and what the save did to every other team's leader (handbook Part 122)
        msg += told.text;
        var zoned = registryTold_(r && r.registry);       // and, for a GMO's code, to the GMO's zone in HR staff data (handbook Part 250)
        msg += zoned.text;
        if (r && r.vacant) msg += ' Nafasi iko wazi: hahesabiwi kama mtu. / Vacant seat: counted as nobody.';
        if (r && r.linkRemoved) msg += ' Staff ID ya mwenye msimbo wa zamani imeondolewa: jina jipya si la mtu huyo. / The last holder\'s Staff ID was removed: the new name is not that person.';
        toast(msg, !!(r && r.note) || !!(r && r.linkRemoved) || told.warn || zoned.warn); closeDrawer(); render();
      })
      .catch(function(e){ toast(String(e.message||e), true); });
  };
  var un = document.getElementById('kUnlink');
  if (un) un.onclick = function(){
    if (!confirm('Ondoa Staff ID ' + x.hr.id + ' kwenye msimbo wa ' + x.name + '?\n\nRemove staff ID ' + x.hr.id + ' from this sign-in? The code stays.')) return;
    srv('unlinkStaffId', { code:x.code, name:x.name })
      .then(function(){ toast('Staff ID imeondolewa. / Staff ID removed.'); closeDrawer(); render(); })
      .catch(function(e){ toast(String(e.message||e), true); });
  };
  var del = document.getElementById('kDel');
  if (del) del.onclick = function(){
    if (!confirm('Futa msimbo wa '+(x.name)+'? Hataweza kuingia tena.\n\nDelete this code? They will no longer be able to sign in.')) return;
    srv('deleteAccessCode', { code:x.code })
      .then(function(r){ var told = leadersTold_(r && r.leaders); toast('Imefutwa.' + told.text, told.warn); closeDrawer(); render(); })
      .catch(function(e){ toast(String(e.message||e), true); });
  };
}

/* A PHONE IS LOST OR STOLEN (phoneLost; api/_lib/lost-phone.js; handbook Part 181).
     "now am going to change his access code.. but I want to still receive update of that user whenever it pings /reads" -- the owner, 30 Nov 2026
   Changing the code used to END the trail (the phone reports where it is WITH its code). This asks for the person's new code and does the rest in
   one press: the old code opens nothing and keeps listening, the person's HOPE Calls handset sees no customer and keeps reporting, and Officer
   locations shows the phone first. What the server did is said in the toast; nothing is decided on this page. */
function lostAskForm_(x){
  drawer('<h3>Simu imepotea au imeibiwa / Phone lost or stolen</h3>'
    + '<div class="sub">' + esc(x.name || '') + ' &middot; ' + esc(x.role || '') + '</div>'
    + '<div class="note bad" style="margin:10px 0">'
      + '<b>Usibadilishe wala kufuta msimbo wa zamani.</b> Simu inaripoti mahali ilipo kwa msimbo huo. Ukibonyeza hapa chini:'
      + '<br>1. Msimbo wa zamani hautafungua ukurasa wowote, lakini utaendelea kupokea mahali simu ilipo na kila inapouliza kitu.'
      + '<br>2. Simu yake ya HOPE Calls haitaona mteja yeyote, na itaendelea kuripoti.'
      + '<br>3. Mhusika anapata msimbo mpya wenye wadhifa na timu zake zile zile.'
      + '<br><br><b>Do not change or delete the old code.</b> The phone reports where it is with that code. Pressing below:'
      + '<br>1. The old code opens no screen, and goes on receiving where the phone is and every time it asks for anything.'
      + '<br>2. Their HOPE Calls handset sees no customer, and goes on reporting.'
      + '<br>3. The person gets a new code with the same role and teams.</div>'
    + '<div class="fld"><label>Msimbo mpya wa mhusika / The person\'s new code</label>'
      + '<input id="lpNew" autocomplete="off" autocapitalize="characters" placeholder="herufi au namba 6+ / 6+ letters or digits">'
      + '<div class="fldnote">Mpe mhusika msimbo huu kwa simu yake mpya. Ukiuacha wazi, msimbo wa zamani unazimwa tu na utampa msimbo mpya baadaye kwa &quot;Msimbo mpya&quot;.'
      + ' / Give the person this code for their new phone. Left empty, the old code is only shut and you make the person a new code later with &quot;New code&quot;.</div></div>'
    + '<button class="btn w" id="lpGo" style="background:var(--bad);border-color:var(--bad)">Thibitisha: simu imepotea / Confirm: the phone is lost</button>'
    + '<button class="btn ghost w" style="margin-top:8px" id="lpBack">Rudi / Back</button>');
  document.getElementById('lpBack').onclick = function(){ codeForm(x); };
  var go = document.getElementById('lpGo');
  go.onclick = function(){
    if (go.disabled) return;
    var nw = document.getElementById('lpNew').value.trim();
    go.disabled = true; go.textContent = 'Inahifadhi\u2026 / Saving\u2026';
    srv('phoneLost', { code: x.code, newCode: nw })
      .then(function(r){
        var msg = 'Imewekwa: msimbo wa zamani haufungui chochote na unaendelea kusikilizwa. / Done: the old code opens nothing and is still listened to.';
        if (r && r.newCode) msg += ' Msimbo mpya wa ' + (r.name || '') + ': ' + r.newCode + '.';
        var hs = (r && r.handsets) || [];
        msg += hs.length ? ' Simu ' + hs.length + ' ya HOPE Calls haioni mteja tena. / ' + hs.length + ' HOPE Calls handset(s) see no customer now.'
                         : ' Hakuna simu ya HOPE Calls iliyoingia kwa jina hilo. / No HOPE Calls handset was signed in under that name.';
        if (r && r.handsetsNote) msg += ' \u26A0\uFE0F ' + r.handsetsNote;
        msg += ' Angalia: Mahali walipo maafisa. / See: Officer locations.';
        toast(msg, !!(r && r.handsetsNote)); closeDrawer(); render();
      })
      .catch(function(e){ go.disabled = false; go.textContent = 'Thibitisha: simu imepotea / Confirm: the phone is lost'; toast(String(e.message||e), true); });
  };
}
/* The row of a code that IS a lost phone's: nothing to edit (the server refuses it), where to watch it, and how the watch ends. */
function lostCodeForm_(x){
  drawer('<h3>' + esc(x.name || '') + '</h3>'
    + '<div class="sub"><span class="chip bad">Simu imepotea / Lost phone</span></div>'
    + '<div class="note" style="margin:10px 0">Msimbo huu haufungui ukurasa wowote. Simu inaendelea kuripoti mahali ilipo kwa msimbo huu, na kila inapouliza kitu kinaandikwa.'
      + ' Haubadilishwi: ukibadilishwa, simu inaacha kuripoti.'
      + '<br><br>This code opens no screen. The phone goes on reporting where it is with it, and every time it asks for anything is written down.'
      + ' It is not edited: change it and the phone stops reporting.</div>'
    + '<button class="btn w" id="lcLoc">Mahali walipo maafisa / Officer locations</button>'
    + (x.code === '••••' ? '' : '<button class="btn ghost w" style="margin-top:8px;color:var(--bad);border-color:var(--badline)" id="lcEnd">Simu imepatikana au haihitajiki tena: futa msimbo / Phone found or no longer needed: delete the code</button>'
        + '<div class="fldnote">Kufuta kunamaliza ufuatiliaji: msimbo unakuwa batili na simu ya HOPE Calls inatolewa. / Deleting ends the watch: the code stops working and the HOPE Calls handset is signed out.</div>'));
  document.getElementById('lcLoc').onclick = function(){ closeDrawer(); go('officerloc'); };
  var end = document.getElementById('lcEnd');
  if (end) end.onclick = function(){
    if (!confirm('Maliza ufuatiliaji wa simu hii na ufute msimbo?\n\nEnd the watch on this phone and delete the code? Its position will no longer be received.')) return;
    srv('deleteAccessCode', { code: x.code })
      .then(function(r){ toast('Ufuatiliaji umekwisha; msimbo umefutwa. / The watch has ended; the code is deleted.'); closeDrawer(); render(); })
      .catch(function(e){ toast(String(e.message||e), true); });
  };
}

/* THE REGISTRY SEARCH BEHIND THE CODE FORM (codeForm). The typed text goes to advStaff -- the server's own search over
   name, ID, phone, role, zone and bank, every zone for an admin -- the hits are listed with their ID, role and zone, and a
   tap fills the form. The teams come from the roster (srvTeams_) where that exact name already sits in a role column
   (TEAM_ROLES, the one list of those columns). */
function codeFindWire_(roles){
  var inp = document.getElementById('kFind'), hits = document.getElementById('kHits'), note = document.getElementById('kPicked');
  if (!inp || !hits || !note) return;
  var timer = null, last = '';
  var words = function(v){ return String(v || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim(); };
  // The registry's "Field Officer - Kimara" as Roles & access spells it: the longest role whose words open the registry's.
  var roleAs = function(reg){
    var w = words(reg), best = '';
    (roles || []).forEach(function(r){ var k = words(r); if (k && (w === k || w.indexOf(k + ' ') === 0) && k.length > words(best).length) best = r; });
    return best || String(reg || '');
  };
  var pick = function(r){
    document.getElementById('kName').value = r.name || '';
    document.getElementById('kRole').value = roleAs(r.role);
    hits.innerHTML = ''; inp.value = r.name || '';
    note.innerHTML = '✅ ' + esc(r.name || '') + ' · ID <b>' + esc(r.id || '') + '</b> · ' + esc(r.role || '—') + ' · zone ' + esc(r.zone || '—')
      + (String(r.status || '').toUpperCase() === 'INACTIVE' ? ' · <span class="chip bad">Inactive</span>' : '');
    srvTeams_().then(function(d){
      var name = words(r.name);
      var mine = (d.rows || []).filter(function(t){ return TEAM_ROLES.some(function(c){ return words(t[c]) === name; }); }).map(function(t){ return t.team; });
      if (mine.length) { document.getElementById('kTeams').value = mine.join(', '); note.innerHTML += ' · timu / teams: ' + esc(mine.join(', ')); }
      else note.innerHTML += ' · hayupo kwenye Timu na Wafanyakazi bado: andika timu zake / not on Teams & Staff yet: type the teams';
    }).catch(function(){});
  };
  inp.oninput = function(){
    var q = inp.value.trim();
    clearTimeout(timer);
    if (q.length < 2) { hits.innerHTML = ''; return; }
    timer = setTimeout(function(){
      last = q;
      srv('advStaff', { q: q }).then(function(d){
        if (q !== last) return;                         // a later keystroke owns the box
        var rows = (d.rows || []).slice(0, 15);
        hits.innerHTML = rows.length
          ? rows.map(function(r, i){ return '<button type="button" class="btn sm ghost" data-i="' + i + '" style="margin:4px 4px 0 0">' + esc(r.name || '')
              + ' <span class="mutl">· ' + esc(r.role || '—') + ' · ' + esc(r.zone || '—') + ' · ' + esc(r.id || '') + (String(r.status || '').toUpperCase() === 'INACTIVE' ? ' · INACTIVE' : '') + '</span></button>'; }).join('')
            + ((d.count || 0) > 15 ? '<div class="fldnote">' + money(d.count) + ' wanalingana — andika zaidi / match — type more</div>' : '')
          : '<div class="fldnote">Hakuna jina kama hilo kwenye rejista ya HR — mwongeze kwenye Wafanyakazi (HR) kwanza, au andika jina hapa chini. / No such name on the HR registry — add them on HR staff data first, or type the name below.</div>';
        Array.prototype.forEach.call(hits.querySelectorAll('button[data-i]'), function(b){ b.onclick = function(){ pick(rows[+b.getAttribute('data-i')]); }; });
      }).catch(function(e){ hits.innerHTML = '<div class="fldnote">' + esc(String(e.message || e)) + '</div>'; });
    }, 300);
  };
}

function settingForm(key, value){
  /* Any setting that holds a picture -- the app logo above all -- used to need a URL hosted
     somewhere else, which is a deploy and a hosting decision for what is really just "here is
     our logo". Pick the file and it is stored inline, downscaled to 512px first so a 2MB
     export does not travel to every handset on every boot while still being sharp enough for
     the largest screen that shows it. */
  drawer('<h3>Badili thamani / Set a value</h3><div class="sub">Mfano: COMMISSION_RATE = 5</div>'
    + '<div class="fld"><label>Key</label><input id="sKey" value="'+esc(key)+'"'+(key?' readonly':'')+'></div>'
    + '<div class="fld"><label>Value</label><input id="sVal" value="'+esc(value)+'"></div>'
    + '<div class="fld"><label>Au chagua picha / Or choose an image (logo)</label>'
      + '<input type="file" id="sImg" accept="image/*"></div>'
    + '<div id="sPrev" style="margin:0 0 10px"></div>'
    + '<button class="btn w" id="sSave">Hifadhi / Save</button>'
    // Every other register here can lose a row. A key typed wrongly once used to stay forever,
    // and a switch left behind by an old build kept quietly applying.
    + (key ? '<button class="btn w ghost danger" id="sDel" style="margin-top:8px">Futa / Delete this setting</button>' : ''));
  if (/^data:image\//.test(String(value||''))) document.getElementById('sPrev').innerHTML =
    '<img src="'+esc(value)+'" style="width:64px;height:64px;object-fit:contain;border-radius:10px;background:#fff">';
  document.getElementById('sImg').onchange = function(){
    var f = this.files && this.files[0];
    if (!f) return;
    var rd = new FileReader();
    rd.onload = function(){
      var im = new Image();
      im.onload = function(){
        var n = 512, s = Math.min(n / im.width, n / im.height, 1);
        var cv = document.createElement('canvas');
        cv.width = Math.round(im.width * s); cv.height = Math.round(im.height * s);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        var url = cv.toDataURL('image/png');
        document.getElementById('sVal').value = url;
        document.getElementById('sPrev').innerHTML =
          '<img src="'+esc(url)+'" style="width:64px;height:64px;object-fit:contain;border-radius:10px;background:#fff">';
        toast('Picha imesomwa — bonyeza Hifadhi. / Image read — now press Save.');
      };
      im.onerror = function(){ toast('Faili hii si picha inayosomeka. / That file is not a readable image.', true); };
      im.src = rd.result;
    };
    rd.readAsDataURL(f);
  };
  document.getElementById('sSave').onclick = function(){
    srv('settingSet', { key:document.getElementById('sKey').value.trim(), value:document.getElementById('sVal').value })
      .then(function(){ toast('Imehifadhiwa.'); closeDrawer(); render({ force:true }); })
      .catch(function(e){ toast(String(e.message||e), true); });
  };
  var sd = document.getElementById('sDel');
  if (sd) sd.onclick = function(){
    if (!confirm('Futa "'+key+'"? Mfumo utarudi kwenye thamani ya kawaida.\n\n'
      + 'Delete this setting? The system falls back to its built-in default.')) return;
    srv('settingDelete', { key: key })
      .then(function(){ toast('Imefutwa.'); closeDrawer(); render({ force:true }); })
      .catch(function(e){ toast(String(e.message||e), true); });
  };
}

// Read one key out of the settings rows the page already has, rather than a call of its own.
/* CLAUDIAN-PMO'S CARD, on Settings (handbook Part 156).

     "In settings- give a switch button to switch it on or off, when I switch the agen off, it shifts to FAQs only that are choices and
      answers a role could ask and get answers but when the agent is on - it answers with Hope and System knowledge as Ai."
                                                                                                      -- the owner, 25 Nov 2026

   One card: whether the AI is ON (and the one button that flips it), whether the host holds a key (never the key), the limits, what was
   asked today and the last thing that went wrong. It draws what the SERVER says (claudianStatus): nothing here decides what ON means. The
   card sits in HEAD between markers so that a repaint (a table search) keeps what has arrived; its two buttons are wired by wireClaudian_(),
   which the core's wireForms() calls on every paint. */
function cpNote_(c){
  if (!c) return 'Inasoma hali ya msaidizi… / Reading the helper’s state…';
  if (c.error) return 'Hali haikusomeka: ' + esc(c.error) + ' / The state could not be read.';
  var t = c.targets || {};
  return (c.keyPresent
      ? 'Ufunguo wa mtoa huduma upo kwenye seva. / The provider key is set on the server.'
      : '<b>Ufunguo haupo.</b> Weka <code>ANTHROPIC_API_KEY</code> kwenye mipangilio ya seva (Vercel au seva yetu); bila hiyo msaidizi anajibu maswali ya kawaida tu. '
        + '/ <b>No key.</b> Set <code>ANTHROPIC_API_KEY</code> in the host’s settings (Vercel or our server); until then the helper answers the ready questions only.')
    + '<br>Modeli / Model: <b>' + esc(c.model || '') + '</b> &mdash; ndogo zaidi, mtu hawezi kuibadilisha / the smallest, nobody can change it.'
    + '<br>Maswali ya AI leo / AI questions today: <b>' + money(c.today || 0) + '</b> (kikomo cha kampuni / company limit ' + money(c.allDaily || 0) + ')'
    + '<br>Malengo yanayotumika (kila timu) / Targets in use (each team): mauzo / sales ' + esc(String(t.salesCustomers)) + '+ &middot; TZS ' + money(t.salesAmount || 0) + '+ kwa siku / a day &middot; Early Col ' + esc(String(t.ecolPct))
      + '% &middot; Col ' + esc(String(t.colPct)) + '% &middot; Rec ' + esc(String(t.recPct)) + '% / TZS ' + money(t.recAmount || 0) + '+ &middot; simu / calls ' + esc(String(t.callsDay)) + '+ kwa siku / a day'
    + (c.lastProblem && c.lastProblem.text ? '<br><span style="color:var(--bad)">Tatizo la mwisho / Last problem: ' + esc(c.lastProblem.text) + '</span>' : '');
}
/** WHAT THE TEST BUTTON FOUND, in words (TEMPORARY, owner 26 Nov 2026: "i think i need a temporary test button"; handbook Part 162, addendum 2). The server sends one
    real request through the helper's own path and answers either with the answer and its cost or with the stage it stopped at and the provider's own words, and
    always which host answered. Everything that came from the server or the provider is drawn as text. To remove the button: this function, the button and the
    result box in cpCard_, the handler in wireClaudian_ and S.cpTest (here and in the Settings screen). */
function cpTestHtml_(t){
  if (!t) return '';
  var head = function(ok, text){ return '<span class="chip ' + (ok ? 'ok' : 'bad') + '">' + (ok ? '&#10004; ' : '&#10008; ') + text + '</span>'; };
  var wrap = function(h, rest){ return '<div class="note" id="cpTestBox" style="display:block">' + h + (rest ? '<br>' + rest : '') + '</div>'; };
  if (t.busy) return wrap('Inajaribu… / Testing…', '');
  if (t.error) return wrap(head(false, 'Jaribio halikuweza kuendeshwa / The test could not run'), esc(String(t.error)));
  var h = t.host || {};
  var hostLine = 'Seva iliyojibu / Host that answered: ' + (h.host === 'vercel'
    ? '<b>Vercel</b>' + (h.env ? ' (' + esc(h.env) + ')' : '') + (h.commit ? ' &middot; commit ' + esc(h.commit) : '') + (h.region ? ' &middot; ' + esc(h.region) : '')
    : '<b>si Vercel / not Vercel</b> (seva yetu au nyingine / our own server or another)');
  if (t.ok) {
    return wrap(head(true, 'AI inajibu / The AI answers'),
      'Modeli / Model: <b>' + esc(t.model || '') + '</b>' + (t.served && t.served !== t.model ? ' (' + esc(t.served) + ')' : '') + ' &middot; ' + esc(String(t.ms | 0)) + ' ms &middot; tokeni / tokens: '
      + esc(String(t.tokensIn | 0)) + ' ndani / in, ' + esc(String(t.tokensOut | 0)) + ' nje / out' + (t.cacheRead ? ' &middot; cache ' + esc(String(t.cacheRead | 0)) : '')
      + '<br>Jibu / Answer: &ldquo;' + esc(t.answer || '') + '&rdquo;' + (t.stop && t.stop !== 'end_turn' ? ' (' + esc(t.stop) + ')' : '')
      + '<br>' + hostLine);
  }
  if (t.stage === 'pace') return wrap(head(false, 'Subiri sekunde 5 kisha bonyeza tena / Wait 5 seconds and press again'), '');
  if (t.stage === 'key') {
    return wrap(head(false, 'Seva hii haina ufunguo / This host has no ANTHROPIC_API_KEY') + ' Hakuna ombi lililotumwa. / Nothing was sent.',
      hostLine + '<br>Weka kwenye mipangilio ya seva hii (Vercel: Environment Variables, Production na Preview), kisha Redeploy. '
      + '/ Set it in this host&rsquo;s settings (Vercel: Environment Variables, Production and Preview), then Redeploy.');
  }
  if (t.stage === 'sdk') return wrap(head(false, 'Maktaba ya Anthropic haipo kwenye seva hii / The Anthropic library is not installed on this host'), hostLine);
  var why = t.kind === 'key' ? 'Mtoa huduma amekataa ufunguo / The provider refused the key'
    : t.kind === 'limit' ? 'Kikomo au mkopo / Limit or credit (angalia Billing kwenye Console / check Billing in the Console)'
    : t.kind === 'request' ? 'Mtoa huduma hakubali ombi letu / The provider rejects our request'
    : 'Mtoa huduma hakujibu / The provider did not answer';
  return wrap(head(false, why),
    'Hali / Status: ' + esc(t.status == null ? '—' : String(t.status)) + (t.type ? ' &middot; ' + esc(t.type) : '') + ' &middot; ' + esc(String(t.ms | 0)) + ' ms' + (t.requestId ? ' &middot; ' + esc(t.requestId) : '')
    + (t.words ? '<br>Maneno yake / Its words: &ldquo;' + esc(t.words) + '&rdquo;' : '') + '<br>' + hostLine);
}
function cpCard_(c){
  var ready = !!(c && !c.error), on = ready && !!c.on, noKey = ready && on && !c.keyPresent, testing = !!(S.cpTest && S.cpTest.busy);
  return '<!--cpc--><div class="card" id="cpCard"><div class="card-h">Claudian-PMO &mdash; msaidizi wa AI / the AI helper'
    + '<span class="sub">kimbo kwenye kona ya skrini / the bubble in the corner of every screen</span></div>'
    + '<div class="cleanbox">'
    + '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">'
    + '<span class="chip ' + (!ready ? 'mut' : noKey ? 'warn' : on ? 'ok' : 'mut') + '" id="cpState">'
      + (!ready ? '…' : noKey ? 'AI IMEWASHWA, HAKUNA UFUNGUO / AI ON, NO KEY' : on ? 'AI IMEWASHWA / AI ON' : 'MASWALI YA KAWAIDA TU / READY QUESTIONS ONLY') + '</span>'
    + '<button class="btn sm" id="cpToggle"' + (ready ? '' : ' disabled') + '>' + (on ? 'Zima AI / Turn the AI OFF' : 'Washa AI / Turn the AI ON') + '</button>'
    + '<button class="btn sm ghost" id="cpTest"' + (ready && !testing ? '' : ' disabled') + '>' + (testing ? 'Inajaribu… / Testing…' : 'Jaribu AI (ya muda) / Test the AI (temporary)') + '</button>'
    + '</div>'
    + '<div id="cpTestOut" style="margin-top:10px">' + cpTestHtml_(S.cpTest) + '</div>'
    + '<div class="note" id="cpNote" style="margin-top:10px;display:block">' + cpNote_(c) + '</div>'
    + '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px;align-items:flex-end">'
    + '<div class="fld" style="margin:0"><label>Maswali kwa mtu kwa siku / Questions per person per day (1-200)</label>'
      + '<input type="number" id="cpUser" min="1" max="200" step="1" style="width:120px" value="' + (ready ? esc(String(c.userDaily)) : '') + '"' + (ready ? '' : ' disabled') + '></div>'
    + '<div class="fld" style="margin:0"><label>Maswali ya kampuni kwa siku / Questions for everybody per day (10-50000)</label>'
      + '<input type="number" id="cpAll" min="10" max="50000" step="1" style="width:140px" value="' + (ready ? esc(String(c.allDaily)) : '') + '"' + (ready ? '' : ' disabled') + '></div>'
    + '<button class="btn sm ghost" id="cpSave"' + (ready ? '' : ' disabled') + '>Hifadhi vikomo / Save the limits</button>'
    + '</div>'
    + '<div class="note" style="margin-top:10px;display:block">Msaidizi anajibu kwa kifupi, hawezi kubadilisha chochote kwenye mfumo, na anajibu tu kulingana na cheo na skrini za mtu. '
      + 'Kikomo kikifika mtu anapata ushauri wa kujaribu tena baadaye. '
      + '/ It answers briefly, cannot change anything in the system, and answers only from the person’s role and screens. A person who reaches a limit is told to try again later, with advice.</div>'
    + '</div></div><!--/cpc-->';
}
/** Redraws the card where it stands and in HEAD (so a repaint keeps it), then wires it again. */
function cpPaint_(){
  var html = cpCard_(S.claudian);
  if (typeof HEAD === 'string' && HEAD.indexOf('<!--cpc-->') >= 0) HEAD = HEAD.replace(/<!--cpc-->[\s\S]*?<!--\/cpc-->/, function(){ return html; });
  var card = document.getElementById('cpCard');
  if (card && S.view === 'settings') { var t = document.createElement('div'); t.innerHTML = html; if (t.firstElementChild) card.parentNode.replaceChild(t.firstElementChild, card); wireClaudian_(); }
}
function cpSave_(body, btn, said){
  if (btn) btn.disabled = true;
  srv('claudianSet', body).then(function(r){
    S.claudian = r.state; cpPaint_(); toast(said);
  }).catch(function(e){ if (btn) btn.disabled = false; toast(String((e && e.message) || e), true); });
}
/** Safe to run on every paint: it only assigns handlers by id. */
function wireClaudian_(){
  var tg = document.getElementById('cpToggle');
  if (tg) tg.onclick = function(){
    var on = !!(S.claudian && S.claudian.on);
    cpSave_({ on: !on }, tg, on ? 'AI imezimwa: maswali ya kawaida tu. / The AI is off: ready questions only.' : 'AI imewashwa. / The AI is on.');
  };
  var ts = document.getElementById('cpTest');
  if (ts) ts.onclick = function(){
    if (S.cpTest && S.cpTest.busy) return;
    S.cpTest = { busy: true }; cpPaint_();
    srv('claudianTest').then(function(r){
      if (r && r.state) S.claudian = r.state;
      S.cpTest = (r && r.test) || { error: 'Hakuna jibu / No answer' }; cpPaint_();
    }).catch(function(e){ S.cpTest = { error: String((e && e.message) || e) }; cpPaint_(); });
  };
  var sv = document.getElementById('cpSave');
  if (sv) sv.onclick = function(){
    cpSave_({ userDaily: (document.getElementById('cpUser') || {}).value, allDaily: (document.getElementById('cpAll') || {}).value }, sv, 'Vikomo vimehifadhiwa. / The limits are saved.');
  };
}

function settingVal(rows, key, dflt){
  var r = (rows||[]).find(function(x){ return x.key === key; });
  return r ? r.value : dflt;
}

/* THE SETTINGS THAT RUN THE BUSINESS, NAMED, NOT HIDDEN.
     "i needed these settings at seetings from the fresh start as i did in version one"
   Every one of these already worked as a setting -- readable through the generic key/value
   box if you already knew the exact key to type. That is not the same as being IN Settings:
   the sales-target mismatch (1.58B shown, ~370m expected) was exactly this -- a setting nobody
   knew existed, quietly running on its built-in fallback. These are the same keys the server
   has always read (see settingNum/settingGet call sites in portal-core.js and call-core.js),
   given a label, a current value and a Save button, grouped the way a person filling them in
   from scratch would think about them. Nothing new is invented; everything here already had a
   fallback default, which is why leaving a field exactly as shown changes nothing. */
var SETTINGS_GROUPS = [
  { id:'salesTarget', title:'Malengo ya mauzo / Sales targets', sub:'kila timu / per team',
    preview:true, fields:[
      { key:'SALES_TARGET_WEEKLY', label:'Kwa wiki (siku 5 za kazi) / Per week (5 working days), TZS',
        type:'number', dflt:'25000000',
        note:'Dashibodi na ripoti ya wiki: hii ÷ 5 × idadi ya timu = lengo la kampuni kwa siku. / The Dashboard and weekly report divide this by 5 and multiply by the number of teams for the whole-company daily figure.' },
      { key:'SALES_TARGET_MONTHLY', label:'Kwa mwezi / Per month, TZS', type:'number', dflt:'100000000',
        note:'HOPE Calls scorecard pekee. / HOPE Calls scorecard only -- a separate board from the two above.' },
      /* THE THREE PERCENTAGE TARGETS. Every table on every screen -- the Orodha, the officer
         boards, the deck on the wall -- turns a percentage GREEN once it reaches its target and
         RED when it is under the JUMLA line; a blank target means nothing turns green. */
      { key:'TARGET_EARLY_COL_PCT', label:'Lengo la Early Col % / Early collection % target', type:'number', dflt:'',
        note:'Asilimia ya karatasi ya awali (initial). Wazi = hakuna kijani (Claudian-PMO anasema 90). / Initial-sheet collection %. Blank = nothing turns green (Claudian-PMO says 90).' },
      { key:'TARGET_COL_PCT', label:'Lengo la Col % / Collection % target', type:'number', dflt:'',
        note:'Ukusanyaji wa siku na wa PMO Collection. Wazi: Claudian-PMO anasema 100. / Day collection and PMO Collection %. Blank: Claudian-PMO says 100.' },
      { key:'TARGET_REC_PCT', label:'Lengo la Rec % / Recovery % target', type:'number', dflt:'',
        note:'Kilichorejeshwa ÷ kisichokusanywa. Mauzo: 100% ya lengo ni kijani. Wazi: Claudian-PMO anasema 120. / Recovered ÷ uncollected. Sales: 100% of target is green. Blank: Claudian-PMO says 120.' },
      /* THE OWNER'S OTHER FOUR TARGETS PER TEAM (25 Nov 2026, handbook Part 157): "Sales 7+ customers per day amount of 5m+ per day" ...
         "Recovery 120% with amounts from 700k+" ... "Portifolio calls 300+ per day". Nothing but Claudian-PMO reads them: it quotes them to every
         team and pushes the ones who are behind. The dashboard's own sales figure still divides by the weekly target above. */
      { key:'TARGET_SALES_CUSTOMERS_DAILY', label:'Lengo la wateja wa mauzo kwa siku / Customers sold to per day', type:'number', dflt:'7',
        note:'Kila timu: wateja 7 au zaidi kwa siku. Claudian-PMO pekee. / Each team: 7 or more customers a day. Claudian-PMO only.' },
      { key:'TARGET_SALES_AMOUNT_DAILY', label:'Lengo la mauzo kwa siku / Sales per day, TZS', type:'number', dflt:'5000000',
        note:'Kila timu: TZS 5,000,000 au zaidi kwa siku. Claudian-PMO pekee; Dashibodi bado inagawanya kwa lengo la wiki hapo juu. / Each team: TZS 5,000,000 or more a day. Claudian-PMO only; the Dashboard still divides by the weekly target above.' },
      { key:'TARGET_REC_AMOUNT', label:'Lengo la kiasi cha urejeshaji / Recovery amount, TZS', type:'number', dflt:'700000',
        note:'Urejeshaji 120% pamoja na kiasi cha TZS 700,000 au zaidi. Claudian-PMO pekee. / Recovery 120% with TZS 700,000 or more. Claudian-PMO only.' },
      { key:'TARGET_CALLS_DAILY', label:'Lengo la simu za portfolio kwa siku / Portfolio calls per day', type:'number', dflt:'300',
        note:'Simu 300 au zaidi kwa siku. Claudian-PMO pekee. / 300 or more a day. Claudian-PMO only.' },
    ] },
  /* THE MONTH'S RECOVERY TARGET (handbook Part 282): the Settings row the Audit report has always read, given a box so that it can be typed and changed. */
  { id:'recoveryTarget', title:'Lengo la urejeshaji la mwezi / Monthly recovery target', sub:'kampuni nzima / the whole company',
    fields:[
      { key:'RECOVERY_TARGET_MONTHLY', label:'Kwa mwezi / Per month, TZS', type:'number', dflt:'',
        note:'Ripoti ya ukaguzi inalinganisha urejeshaji wa mwezi na lengo hili. Wazi = hakuna lengo. / The Audit report compares the month\'s recovery with this. Blank = no target.' },
    ] },
  /* WHOM CLAUDIAN-PMO SENDS A PERSON TO FOR A CODE (handbook Part 174). "If one needs a team or leader code - tell them to check PMO Data or Admin" (the owner, 29 Nov 2026).
     Two FIRST NAMES, typed here and nowhere else: they are in no file of the repository. A row left blank leaves the name out of the answer ("PMO Data or the Admin"); the helper
     reads both with its other settings, so a change shows within about twenty seconds. Letters only: a digit typed here is dropped before the helper hands it on. */
  { id:'claudianContacts', title:'Claudian-PMO: nani wa kuuliza msimbo / Whom to ask for a code', sub:'majina ya kwanza tu / first names only',
    fields:[
      { key:'CLAUDIAN_CONTACT_PMO_DATA', label:'PMO Data (jina la kwanza) / PMO Data (first name)', type:'text', dflt:'',
        note:'Mtu anayeulizwa msimbo wa timu au wa kiongozi. Wazi = jina halitajwi. / The person people are sent to for a team or leader code. Blank = no name is given.' },
      { key:'CLAUDIAN_CONTACT_ADMIN', label:'Admin (jina la kwanza) / Admin (first name)', type:'text', dflt:'',
        note:'Admin anayeulizwa msimbo. Wazi = jina halitajwi. / The admin people are sent to for a code. Blank = no name is given.' },
    ] },
  /* WHO MAY ASK FOR A STAFF CHANGE, AND WHO MAY SAY YES (handbook Part 263). "HR shift/inactivation workflow, settings-configurable per role (manager within own teams; GMO same or
     request-out-of-zone; routes to Hope Admin for approval; GMO-over-manager-equivalent roles likewise)" (the owner, 12 Dec 2026, item 15). Three lists of roles, each a comma list matched
     whole like the advance desk's: the roles that reach the staff of their own TEAMS, the roles that reach the staff of their whole ZONE (and may ask to move one out of it), and the roles
     besides the admin that may approve (they must also hold the Hope Admin tab). A role in none of the first two cannot ask, whatever tabs it holds. A blank box is the default shown. */
  { id:'staffChanges', title:'Mabadiliko ya wafanyakazi / Staff changes', sub:'nani anaomba, nani anakubali / who may ask, who may approve',
    fields:[
      { key:'STAFF_CHANGE_TEAM_ROLES', label:'Wadhifa unaoomba kwa timu zake / Roles that ask within their own teams', type:'text', dflt:'MANAGER',
        note:'Wadhifa (tenganisha kwa mkato) wanaoweza kuomba mfanyakazi wa timu zao ahamishwe kati ya timu zao au atolewe kazini. Kila ombi linasubiri Hope Admin. / Roles (comma list) that may ask that a staff of their own teams be moved between their own teams or switched off. Every request waits for Hope Admin.' },
      { key:'STAFF_CHANGE_ZONE_ROLES', label:'Wadhifa unaoomba kwa zone yake / Roles that ask across their whole zone', type:'text', dflt:'GMO',
        note:'Wadhifa wanaoona wafanyakazi wote wa zone zao na wanaweza pia kuomba mtu ahamie timu ya zone nyingine (Hope Admin ataiona kama ombi la nje ya zone). / Roles that reach every staff of their zone and may also ask to move one into a team of another zone (Hope Admin sees it as an out-of-zone request).' },
      { key:'STAFF_CHANGE_APPROVER_ROLES', label:'Wadhifa wanaokubali (mbali na admin) / Roles that approve (besides the admin)', type:'text', dflt:'',
        note:'Wadhifa wanaoweza kukubali au kukataa maombi kwenye Hope Admin, mbali na admin; lazima pia wawe na tabo ya Hope Admin kwenye Roles & access. Wazi = admin pekee. / Roles that may approve or decline at Hope Admin besides the admin; they must also hold the Hope Admin tab in Roles & access. Blank = the admin alone.' },
      /* THE ONE CHANGE THAT WAITS FOR NOBODY (handbook Part 274): "GMO should be able to deactivate field officer ... at hr and staff nav i gave them (GMO)" (the owner, 22 Dec 2026). The roles named
         here switch a Field Officer of their own zones to Inactive on HR staff data itself; everything else on that screen stays with the roles that change the registry. */
      { key:'ADV_STAFF_DEACTIVATE_ROLES', label:'Wadhifa wanaomtoa Field Officer wenyewe / Roles that switch off a Field Officer themselves', type:'text', dflt:'GMO',
        note:'Wadhifa (tenganisha kwa mkato) wanaoweza kumtoa (Inactive) Field Officer wa zone zao moja kwa moja kwenye Wafanyakazi (HR), bila kusubiri Hope Admin. Hawawezi kumrudisha mtu wala kubadilisha kadi: hayo yanabaki kwa MANAGEMENT na admin. Wazi = GMO; kistari (-) = hakuna. / Roles (comma list) that may switch off (Inactive) a Field Officer of their own zones directly on HR staff data, without waiting for Hope Admin. They cannot bring anyone back or change a card: that stays with MANAGEMENT and the admin. Blank = GMO; a dash (-) = nobody.' },
    ] },
  /* WHO SIGNS IN TO HOPE CALLS WITH THEIR STAFF ID (handbook Part 291). "The managers - they should also use ID, so if field officer or managers inputs wrong id or nothing tell them to
     check their GMO" (the owner, 22 Dec 2026). Field officers always did; this row names the leaders who must too. The phone's form names the managers, so a role added here is told by the
     refusal and not by the form.
     AND WHO SHARES ONE CODE (handbook Part 334; api/_lib/own-id.js). "so then ill give cs agents thier IDs and prevent their sign in without ID" (the owner, 26 Dec 2026). The second row
     names the roles whose people all use one access code (customer service): once a role is typed there, nobody of it signs in with the code alone, in HOPE Calls or in the system. It is
     EMPTY until the admin types a role, so nobody is kept out before their staff IDs are given; the server refuses a name that is no role, so a typing slip is never a silent nothing.
     AND EVERYBODY (handbook Part 357; "from now on everyone uses their staff ID and those who fail to do do are told to check with their GMO or PMO Data": the owner, 29 Dec 2026). The third box
     is a plain Yes or No, No until the admin chooses Yes: then every sign-in to HOPE Calls and the system, the admin's own aside, carries a staff ID HR holds and has not switched off. */
  { id:'callStaffId', title:'HOPE Calls: nani anaingia na Staff ID / Who signs in with a staff ID', sub:'maafisa wa field huingia nayo daima / field officers always do',
    fields:[
      { key:'CALL_ID_ROLES', label:'Wadhifa wa viongozi wanaolazimika kuweka Staff ID / Leader roles that must type their staff ID', type:'text', dflt:'MANAGER, BRANCH MANAGER',
        note:'Wadhifa (tenganisha kwa mkato) wanaotakiwa kuingia HOPE Calls na Staff ID yao iliyo kwenye Wafanyakazi (HR). Wakiandika isiyo sahihi, au wasiandike wakati HR ina kadi yenye jina lao, wanaambiwa waangalie na GMO wao. Asiye na kadi ya jina lake anaingia kama zamani. Wazi = MANAGER, BRANCH MANAGER; dashi (-) = hakuna mtu. / Roles (comma list) asked to sign in to HOPE Calls with the staff ID HR staff data holds. A wrong ID, or none while HR holds a card under their name, is told to check with their GMO. With no card under their name they sign in as before. Blank = MANAGER, BRANCH MANAGER; a dash (-) = nobody.' },
      { key:'OWN_ID_ROLES', label:'Wadhifa wenye msimbo mmoja wa pamoja: kila mtu huingia na Staff ID yake / Roles that share one code: each person signs in with their own staff ID', type:'text', dflt:'',
        note:'Wadhifa (tenganisha kwa mkato) ambao watu wake wote hutumia msimbo mmoja, mfano CUSTOMER SERVICE. Ukiuandika hapa, hakuna wa wadhifa huo anayeingia kwa msimbo peke yake: kila mmoja huandika msimbo NA Staff ID yake iliyo kwenye Wafanyakazi (HR), kwenye HOPE Calls na kwenye mfumo. Asiye na Staff ID, au mwenye isiyo sahihi au iliyozimwa, haingii: huambiwa aipate kwa HR. Uandike BAADA ya kuwapa Staff ID zao, na kama Nafasi na ruhusa inavyouita wadhifa; jina lisilo la wadhifa hukataliwa. Wazi = hakuna mtu, kama ilivyokuwa. Mwenye ruhusa ya Mipangilio haulizwi kamwe. / Roles (comma list) whose people all use one access code, for example CUSTOMER SERVICE. Once a role is typed here, nobody of that role signs in with the code alone: each person types the code AND their own staff ID from HR staff data, in HOPE Calls and in the system. With no staff ID, a wrong one, or one HR has switched off, they are not let in: they are told to get it from HR. Type it AFTER you have given them their staff IDs, and as Roles & access spells the role; a name that is no role is refused. Blank = nobody, as it was. Whoever can open Settings is never asked.' },
      { key:'STAFF_ID_EVERYONE', label:'Kila mtu aingie na Staff ID yake / Everyone signs in with their own staff ID', type:'select', dflt:'',
        options:[['', 'Hapana / No'], ['YES', 'Ndiyo / Yes']],
        note:'Ndiyo: hakuna anayeingia HOPE Calls wala kwenye mfumo bila Staff ID iliyo kwenye Wafanyakazi (HR) na isiyozimwa, awe na msimbo wake, wa timu au wa pamoja; asiye nayo anaambiwa aulize GMO wake au PMO Data. Andika kwanza jina la PMO Data kwenye kadi "Claudian-PMO: nani wa kuuliza msimbo". Anayefungua Settings haulizwi kamwe. / Yes: nobody signs in to HOPE Calls or the system without a staff ID that is on HR staff data and not switched off, whether their code is their own, a team\'s or a shared one; anyone without it is told to ask their GMO or PMO Data. First type PMO Data\'s name in the card "Claudian-PMO: Whom to ask for a code". Whoever opens Settings is never asked.' },
    ] },
  /* THE RECOMMENDATIONS' BOXES (handbook Part 265, item 17 of the 12 Dec order): the weakness boxes the Recommendations tab offers. One line, boxes separated by a semicolon; blank = the twelve
     built-in boxes. The words of a box are kept on each entry as they were shown, so a box renamed here is a new box and earlier entries keep their words. */
  { id:'recommendations', title:'Mapendekezo / Recommendations', sub:'visanduku vya udhaifu / the weakness boxes',
    fields:[
      { key:'RECOMMENDATION_WEAKNESSES', label:'Visanduku vya udhaifu (tenganisha kwa ;) / Weakness boxes (separate with ;)', type:'text', dflt:'',
        note:'Visanduku vinavyotolewa kwenye tabo ya Mapendekezo, vimetenganishwa kwa alama ya ; (hadi 30, kila kimoja hadi herufi 80). Wazi = visanduku 12 vilivyojengwa. Kisanduku kikibadilishwa jina kinahesabiwa kama kipya; mapendekezo ya zamani yanabaki na maneno yake. / The boxes the Recommendations tab offers, separated by ; (up to 30, each up to 80 characters). Blank = the 12 built-in boxes. A box you rename counts as a new box; earlier entries keep their words.' },
    ] },
  /* THE IMPREST RECORD'S LINE (handbook Part 264, item 16 of the 12 Dec order): the one number the owner types. The approver is shown the requester's record beside every request; below this
     average the screen also says "consider approving less", above it "no reason to approve less"; blank = the record is shown with no verdict. It approves, reduces and refuses nothing. */
  { id:'imprestRecord', title:'Rekodi ya imprest / Imprest record', sub:'wastani wa safari za mwombaji / the requester\'s average over past trips',
    fields:[
      { key:'IMPREST_RECORD_LOW_PCT', label:'Mstari wa chini wa wastani (%) / Lowest average line (%)', type:'number', dflt:'',
        note:'Mwidhinishaji anaona rekodi ya mwombaji kando ya ombi. Wastani ukiwa chini ya namba hii (1 hadi 100) skrini inasema "fikiria kuidhinisha kidogo"; juu yake inasema hakuna sababu ya kupunguza. Wazi = rekodi inaonyeshwa bila ushauri. Haidhinishi wala kupunguza chochote yenyewe. '
          + '/ The approver sees the requester\'s record beside the request. Below this average (1 to 100) the screen says "consider approving less"; on or above it, that the record gives no reason to approve less. Blank = the record is shown with no advice. It approves and reduces nothing by itself.' },
    ] },
  /* THE PERFORMANCE WATCH'S TWO ROWS (handbook Part 266, items 19 and 29 of the 12 Dec order: "underperformer warnings for managers/GMOs/OPMs by consistency/points" and "field officers get
     points for portfolio calls and performance too, feeding a 'worst performers, recommended for termination' list", both at Hope Admin). The bar, in points a week, of each role, and how many
     finished weeks the list looks at. With no bar typed the list only ranks the lowest averages and flags nobody: no number is invented here. A person is flagged only when EVERY week that was
     measured was under the bar and at least two were. The list warns, switches off and pays nobody: a person decides. */
  { id:'performanceWatch', title:'Ufuatiliaji wa utendaji / Performance watch', sub:'kiwango cha pointi na wiki zinazotazamwa / the points bar and the weeks looked at',
    fields:[
      { key:'WATCH_BARS', label:'Viwango vya pointi kwa wiki / Weekly points bars', type:'text', dflt:'',
        note:'Kiwango cha pointi kwa wiki cha kila wadhifa (GMO, OPM, MANAGER, FIELD OFFICER), kikiandikwa ROLE=pointi na kutenganishwa kwa ; (namba ni zako, hakuna iliyopendekezwa). Mtu anawekewa alama tu akiwa chini ya kiwango katika kila wiki iliyopimwa, na wiki mbili au zaidi. Wadhifa usio na kiwango hauwekewi alama. Wazi = hakuna anayewekewa alama; orodha inaonyesha wenye pointi chache tu. Haionyi, haitoi kazini wala kubadilisha malipo ya mtu. '
          + '/ The points a week that each role should reach (GMO, OPM, MANAGER, FIELD OFFICER), written ROLE=points and separated by ; (the numbers are yours: none is suggested). Somebody is flagged only when under the bar in every week that was measured, and at least two. A role with no bar is never flagged. Blank = nobody is flagged; the list only shows who has the fewest points. It warns, switches off and pays nobody.' },
      { key:'WATCH_WEEKS', label:'Wiki zinazotazamwa / Weeks looked at', type:'number', dflt:'4',
        note:'Idadi ya wiki zilizoisha zinazotazamwa kwenye orodha: kuanzia 2 hadi 8. Wazi = 4. Kila wiki ya ziada inasomwa mara moja kwa dakika moja inapobonyezwa kitufe kwenye Hope Admin. '
          + '/ How many finished weeks the list looks at: from 2 to 8. Blank = 4. Each extra week is read once a minute when the button on Hope Admin is pressed.' },
    ] },
  { id:'promotion', title:'Mapendekezo ya kupandishwa cheo / Promotion recommendations', sub:'kipimo cha viwango / the rating scale',
    fields:[
      { key:'PROMOTION_SCALE', label:'Kipimo cha juu cha kiwango / Highest rating', type:'number', dflt:'5',
        note:'Kiwango cha juu ambacho mtu aliyeulizwa anaweza kutoa kwenye kesi ya kupandishwa cheo: namba nzima kuanzia 2 hadi 10. Wazi = 5. Kila kesi inaweka kipimo cha wakati ilipofunguliwa na kinabaki nacho, kwa hiyo kubadilisha hapa hakubadilishi wastani wa kesi za zamani. '
          + '/ The highest rating somebody who is asked can give on a promotion case: a whole number from 2 to 10. Blank = 5. Each case keeps the scale of the day it was opened, so changing it here never moves the average of an older case.' },
    ] },
  { id:'rotation', title:'Mzunguko wa kufuatilia wadaiwa / Recycling rotation',
    sub:'nani anamiliki mdaiwa wiki hii / who owns a defaulter this week', fields:[
      { key:'ASSIGN_ACTIVE', label:'Hai / Active -- mfululizo, ukitenganisha kwa mkato',
        type:'text', dflt:'BIKE,MANAGER,GMO' },
      { key:'ASSIGN_CHRONIC', label:'Sugu / Chronic', type:'text', dflt:'BIKE,GMO,MANAGER' },
      { key:'ASSIGN_EXPIRED', label:'Muda umepita / Expired', type:'text', dflt:'MANAGER,GMO' },
      { key:'ASSIGN_GRACE_WEEKS', label:'Wiki za neema kabla ya kuwa sugu / Grace weeks before chronic',
        type:'number', dflt:'2' },
      { key:'ASSIGN_BUCKET_DAYS', label:'Siku kabla ya kuzunguka (Hai) / Days before rotating (Active)',
        type:'number', dflt:'2' },
    ] },
  { id:'bundle', title:'Vifurushi: dakika na MB / Bundle Report', sub:'ombi la dakika na MB / minutes and MB requests',
    fields:[
      { key:'BUNDLE_SOCIAL_APPS', label:'Programu zinazokataza ombi la MB / Apps that refuse an MB request', type:'text', dflt:'',
        note:'Majina ya programu, yakitenganishwa kwa mkato. Ombi la MB linakataliwa kiotomatiki ikiwa programu iliyotumia data nyingi zaidi kwenye simu ya mwombaji mwezi huu inaanza na jina mojawapo kati ya haya. Wazi = Instagram, Telegram, Facebook, TikTok. Andika kistari (-) kuzima sheria hii. '
          + '/ App names, separated by commas. An MB request is refused automatically when the app that used the most data on the requester\'s phone this month starts with one of these names. Blank = Instagram, Telegram, Facebook, TikTok. Type a dash (-) to switch the rule off.' },
      { key:'BUNDLE_AUTO_REJECT_MIN_MB', label:'MB za chini kabla ya kukataa / Minimum MB before refusing', type:'number', dflt:'',
        note:'Programu ya orodha ikitumia MB chache kuliko hizi, ombi halikataliwi kiotomatiki; wahasibu wanaliamua. Wazi = hakuna kiwango cha chini. '
          + '/ When the listed app used fewer MB than this, the request is not refused automatically; the accountants decide it. Blank = no minimum.' },
    ] },
  { id:'restructure', title:'Marekebisho ya mikopo / Loan restructuring', sub:'sifa na masharti / eligibility and terms',
    fields:[
      { key:'RESTRUCTURE_MIN_DC', label:'Malipo ya chini yaliyokosekana kustahili / Min missed installments (DC) to qualify',
        type:'number', dflt:'4' },
      { key:'RESTRUCTURE_MAX_MONTHS', label:'Miezi ya juu ya malipo mapya / Max new repayment months',
        type:'number', dflt:'4' },
      { key:'RESTRUCTURE_INTEREST_PCT', label:'Riba mpya kwa kilichobaki (%) / New interest on the remaining (%)',
        type:'number', dflt:'12' },
    ] },
  /* WHO SEES WHOSE LINE ON THE PHONE'S RIPOTI (the owner, 12 Dec 2026: "Ripoti visibility hierarchy by role, settings-configurable (manager: self+FOs; GMO: self+managers+FOs+bike; no
     cross-level visibility without an explicit grant)"; handbook Part 272). One row, read by the leader-only report of HOPE Calls (api/_lib/ripoti-view.js says the rule); a part that
     cannot be read is refused when it is saved (settingSet), by name, and nothing is saved. */
  { id:'ripotiView', title:'Ripoti: nani anaona nani / Who sees whom on Report', sub:'vyeo vinavyoonekana kwenye Ripoti ya simu / the roles each role may see on the phone\'s Report',
    fields:[
      { key:'RIPOTI_VISIBILITY', label:'Nani anaona nani / Who sees whom', type:'text', dflt:'',
        note:'Kila sehemu ni "cheo: vyeo anavyoona", ikitenganishwa kwa ; mfano Manager: Officer; GMO: Manager, Officer, Bike. Vyeo vya Ripoti ni Manager, OPM, GMO, Credit, Recovery, Expected, Bike na Officer (afisa wa kawaida). Kila mtu anajiona mwenyewe daima. Cheo kisichoandikwa hapa wala kwenye chaguo-msingi hakina kikomo: kinaona vyeo vyote vya timu zake. Neno all linakipa cheo hicho kuona vyeo vyote. Wazi = Manager anaona Officer; GMO anaona Manager, Officer na Bike. Andika kistari (-) kuzima sheria yote. Anayeweza kufungua Settings hapunguzwi kamwe. Inahusu Ripoti ya simu tu, na inaanza kufanya kazi ndani ya dakika moja. '
          + '/ Each part is "role: the roles it sees", separated by ; for example Manager: Officer; GMO: Manager, Officer, Bike. The roles the Report knows are Manager, OPM, GMO, Credit, Recovery, Expected, Bike and Officer (an ordinary field officer). Everybody always sees themselves. A role that is neither written here nor in the default has no limit: it sees every role of its teams. The word all lets that role see every role. Blank = Manager sees Officer; GMO sees Manager, Officer and Bike. Type a dash (-) to switch the whole rule off. Anyone who can open Settings is never limited by it. It applies to the phone\'s Ripoti only, and takes effect within a minute.' },
    ] },
  { id:'thresholds', title:'Vigezo vingine / Other thresholds', sub:null, fields:[
      { key:'ABNORMAL_STEP', label:'Kizidisho cha malipo ya kawaida (TZS) / Normal payment multiple, TZS',
        type:'number', dflt:'500',
        note:'Malipo yasiyo kizidisho cha hii huonekana Abnormal Payments. / A payment that is not a multiple of this is flagged there.' },
      { key:'CALL_MIN_SECS', label:'Sekunde za chini kuhesabu simu / Minimum seconds to count a call',
        type:'number', dflt:'5' },
      { key:'CALL_EARLY_MAX_BEHIND', label:'Kesho: nyuma siku ngapi bado zaonekana / Tomorrow tab: max days behind still shown',
        type:'number', dflt:'1' },
      { key:'CALL_CREDIT_MAX_PAID', label:'1-6: kiwango cha juu cha malipo / Count 1-6: upper paid limit',
        type:'number', dflt:'5' },
    ] },
  /* THE LOCKED PHONE'S OWN SCREEN.
     -------------------------------------------------------------------------------------
       "I cant see where to edit this 'Simu hii ni mali ya hope...' at locking"

     Every word on that screen has always come from settings -- and not one of them could be
     found. Settings lists only rows that EXIST, so a key never written has nothing to click,
     and the only way in was the key/value drawer, which needs the exact string typed from
     memory. A setting nobody can find is a setting nobody has. So the five that compose the
     screen are written out here with their real defaults, exactly like every other group.

     The timing numbers (DEVICE_BEAT_SECONDS, DEVICE_OFFLINE_GRACE_HOURS and the rest) are
     deliberately NOT here: this card is what a locked handset says, and those are how often
     it speaks. They remain key/value rows -- docs/DEVICE-LOCKING.md section 6 lists them. */
  { id:'lockscreen', title:'Skrini ya simu iliyofungwa / The locked phone\'s screen',
    sub:'maneno yanatoka hapa, si kwenye app / the words come from here, not the app',
    preview:true, fields:[
      { key:'DEVICE_LOCK_BRAND', label:'Jina la kampuni juu / Company name across the top',
        type:'text', dflt:'HOPE MICROCREDIT',
        note:'Pia hujaza {brand} hapo chini. / Also fills {brand} below.' },
      { key:'DEVICE_LOCK_MESSAGE', label:'Ujumbe / The message', type:'text', dflt:'',
        note:'Wazi = ujumbe wa kawaida. Tumia {brand} na {namba}. / Blank uses the built-in sentence. '
          + 'Write {brand} and {namba} where those belong — the server fills them in.' },
      { key:'DEVICE_HELP_PHONE', label:'Namba ya kupiga / The number to call', type:'text', dflt:'',
        note:'Hujaza {namba}. Ikiwa wazi, ujumbe wa kawaida hauahidi namba yoyote badala ya kuahidi tupu. '
          + '/ Fills {namba}. Left blank, the built-in sentence promises no number rather than a blank one.' },
      { key:'DEVICE_LOCK_LOGO', label:'Alama / The mark', type:'text', dflt:'',
        note:'Wazi = alama ya HOPE (/lock-logo.png). Andika <b>none</b> kuiondoa kabisa. '
          + '/ Blank means HOPE\'s mark. Write <b>none</b> for no mark at all — see docs/DEVICE-LOCKING.md §6a.' },
    ] },
  /* THE BENCH COMMANDS THEMSELVES -- what app, and from where.
     -------------------------------------------------------------------------------------
       "if there should be installation or anything then it must be included in the token
        copy" / "should be inclusive in code if important"
     INCLUDED BY DEFAULT, not opt-in: blank DEVICE_LOCK_APK_PATH uses the real path already in
     use on this bench (apkPathFor_, portal-core.js), so the install step rides on every bench
     command unless an operator deliberately writes <b>none</b> to leave it out. A bench
     command that assumes the APK is already on the phone is exactly the trap that read
     result=0 as success while nothing was ever installed. */
  { id:'deviceBench', title:'Amri za benchi / The bench commands', sub:'app gani, na kutoka wapi / which app, and from where',
    fields:[
      { key:'DEVICE_LOCK_PACKAGE', label:'Package ya app / The app\'s package', type:'text', dflt:'',
        note:'Wazi = com.samaritantechs.hooploanlock (app iliyopo tayari). Badilisha tu ukiwa na build yako '
          + 'mwenyewe. / Blank = com.samaritantechs.hooploanlock (the app that already exists). Change this '
          + 'only if you build and sign your own.' },
      { key:'DEVICE_LOCK_APK_PATH', label:'Njia ya APK kwenye kompyuta ya benchi / The APK\'s path on the bench computer', type:'text', dflt:'',
        note:'Wazi = %USERPROFILE%\\Downloads\\HOOPLOAN-Lock.apk (njia inayotumika tayari) -- hatua ya '
          + '"Sakinisha" inakuwa sehemu ya kila amri ya benchi kiotomatiki. Andika <b>none</b> kuiacha nje. '
          + '/ Blank = %USERPROFILE%\\Downloads\\HOOPLOAN-Lock.apk (the path already in use) -- the "Install" '
          + 'step rides on every bench command automatically. Write <b>none</b> to leave it out.' },
    ] },
  /* WHERE SHIFT SENDS A PHONE BY DEFAULT.
     -------------------------------------------------------------------------------------
       "I dont need to fill anything during shifting from one to other"

     One APK, two companies -- so "the other office" is not a choice anybody makes each
     time a phone moves, it is a fact of the deployment. The Hamisha / Shift drawer opens
     with this address already in the field; nobody types it unless it changes. */
  { id:'deviceShift', title:'Kuhamisha simu kati ya makampuni / Shifting phones between companies',
    sub:'anwani ya ofisi nyingine, kwa Hamisha / the other office\'s address, for Shift', fields:[
      { key:'DEVICE_SHIFT_PARTNER', label:'Anwani ya HOOP / HOOP\'s address', type:'text',
        dflt:'https://hoop-pmo.vercel.app',
        note:'Hii ndiyo simu inayohamishwa inakoenda. Badilisha tu kama anwani yao imebadilika. '
          + '/ This is where a shifted phone goes. Change it only if their address itself changes.' },
    ] },
  /* THE IMPREST GM AND THE ADDRESS ITS EMAIL LINKS POINT TO -- "i'll set GM email in
     settings". A blank IMPREST_GM_EMAIL means no notice is sent at all; the request, approval
     and report panes still work either way, exactly the same "courtesy, never the
     dependency" rule the weekly report's ADMIN_EMAIL already follows. APP_BASE_URL is this
     deployment's own web address; without it the notice is still sent, only without its two
     links (Decide now, Open in the portal) -- see api/_lib/imprest.js. */
  { id:'imprest', title:'Imprest -- GM na anwani ya email / GM and the email address',
    sub:'nani anaidhinisha, na kiungo cha email kinaenda wapi / who decides, and where the email links point',
    fields:[
      { key:'IMPREST_GM_EMAIL', label:'Barua pepe ya GM / GM\'s email', type:'text', dflt:'',
        note:'GM lazima awe na msimbo wake wa kuingia na tab ya Idhini ya imprest ikiwa imetikwa; '
          + 'hii ni email tu ya kutuma taarifa. / The GM still needs their own access code with '
          + 'Imprest approval ticked -- this only says where the notice email goes. Blank = no email sent.' },
      { key:'APP_BASE_URL', label:'Anwani ya mfumo huu / This deployment\'s own web address', type:'text', dflt:'',
        note:'Mfano https://hope-pmo-v2.vercel.app -- bila hii, viungo vya "Amua sasa" na "Fungua '
          + 'kwenye portal" haviwekwi kwenye email. / e.g. https://hope-pmo-v2.vercel.app -- without '
          + 'it, the email is still sent but without its Decide-now or Open-in-portal links.' },
      /* "he's gonna request again now, i hope when gm approves he gets one" -- and the reason
         he did not is almost always this field, blank. A blank EMAIL_FROM falls back to
         Resend's own onboarding sender, which Resend will only deliver to the address of the
         Resend ACCOUNT ITSELF -- enough to see the GM's own notice arrive (if the GM signed up
         for the Resend account) and nothing else. A requester's personal Gmail is a different
         address, so Resend silently refuses it -- the request still saves, the GM's own notice
         still lands, and only the requester's decision email goes missing, which is exactly
         the shape of the bug reported here. Same key the weekly report's ADMIN_EMAIL email
         already uses (api/_lib/portal-core.js), shared rather than a second copy. */
      { key:'EMAIL_FROM', label:'Mtumaji wa email / Email sender address', type:'text', dflt:'',
        note:'Mfano HOPE PMO &lt;imprest@hopemicrocredit.co.tz&gt; -- lazima iwe kwenye domain '
          + 'iliyothibitishwa Resend. Ikiachwa wazi, taarifa za GM zinaweza kufika lakini email za '
          + 'maamuzi kwa waombaji HAZITAFIKA. / e.g. HOPE PMO &lt;imprest@hopemicrocredit.co.tz&gt; '
          + '-- must be on a domain verified in Resend. Left blank, the GM\'s own notice may still '
          + 'arrive but decision emails to REQUESTERS will silently fail to deliver.' },
    ] },
];

/* A YES-OR-NO BOX OF A SETTINGS CARD: a stored ON, TRUE or 1 reads as Yes, a stored NO, OFF, FALSE, 0 or blank as No (own-id.js readsAsEveryone reads it the same way). */
function settingsSelect_(f, stored){
  var cur = String(stored == null ? '' : stored).trim().toUpperCase();
  if (/^(ON|TRUE|1)$/.test(cur)) cur = 'YES';
  if (/^(NO|OFF|FALSE|0)$/.test(cur)) cur = '';
  return '<select id="cfg_' + f.key + '">' + f.options.map(function(o){
    return '<option value="' + o[0] + '"' + (o[0] === cur ? ' selected' : '') + '>' + o[1] + '</option>';
  }).join('') + '</select>';
}

function settingsGroupCard_(g, rows){
  var html = '<div class="card"><div class="card-h">' + esc(g.title)
    + (g.sub ? '<span class="sub">' + esc(g.sub) + '</span>' : '') + '</div><div class="cleanbox">'
    + g.fields.map(function(f){
        var box = f.type === 'select' ? settingsSelect_(f, settingVal(rows, f.key, f.dflt))
          : '<input type="' + (f.type||'text') + '" id="cfg_' + f.key + '" value="' + esc(settingVal(rows, f.key, f.dflt)) + '">';
        return '<div class="fld"><label>' + f.label + '</label>' + box
          + (f.note ? '<div class="fldnote">' + f.note + '</div>' : '') + '</div>';
      }).join('')
    + (g.preview ? '<div class="fldnote" id="cfgPreview_' + g.id + '"></div>' : '')
    + '<div class="clact"><button class="btn sm" id="cfgSave_' + g.id + '">Hifadhi / Save</button></div>'
    + '<div id="cfgOut_' + g.id + '" class="note" style="display:none"></div>'
    + '</div></div>';
  return html;
}

/* THE PREVIEW THAT WOULD HAVE CAUGHT THIS BEFORE IT SHIPPED.
   "i doubt it uses a monthly target or what am not sure for i have 70+ teams so i expected
    target to be around 370m+" -- the mismatch was never visible until it showed up on the
    Dashboard, divided among teams and days by then. Sales Target now shows what it actually
    produces, live, as you type -- so a number that is off by 4x is caught here instead. */
function wireSettingsPreview_(){
  wireLockPreview_();
  var w = document.getElementById('cfg_SALES_TARGET_WEEKLY'), out = document.getElementById('cfgPreview_salesTarget');
  if (!w || !out) return;
  var n = Math.max(1, S.teamCount || 1);
  var upd = function(){
    var weekly = Number(w.value) || 0;
    var daily = Math.round(weekly * n / 5);
    out.textContent = 'Timu ' + n + ': TZS ' + money(weekly) + '/wiki kila moja → lengo la kampuni TZS '
      + money(daily) + '/siku. / ' + n + ' teams: TZS ' + money(weekly) + '/week each → company target TZS '
      + money(daily) + '/day.';
  };
  w.oninput = upd; upd();
}

/* SEPARATE FROM wireClean ON PURPOSE. wireClean returns early when the Settings cards are not
   on screen -- which is every screen except Settings, including the Weekly report this button
   lives on. Wired here it is reached wherever it is drawn, and does nothing where it is not. */
/* The leaders sheet, out as a CSV in the importer's own shape. Built from what the SERVER says
   the columns are rather than from a list here, so the round trip cannot drift: if the importer
   learns a column, the download carries it without this file being touched. */
function wireTeamsDownload(){
  var b = document.getElementById('teamsDl');
  if (!b) return;
  b.onclick = function(){
    b.disabled = true;
    srv('teamsExport').then(function(d){
      var q = function(v){ return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
      var lines = [d.headers.map(q).join(',')];
      (d.rows || []).forEach(function(r){ lines.push(r.map(q).join(',')); });
      download(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' }),
        'leaders-' + today() + '.csv');
      toast(money(d.count) + ' timu zimepakuliwa. / ' + d.count + ' teams downloaded.');
      b.disabled = false;
    }).catch(function(e){ b.disabled = false; toast(String(e.message || e), true); });
  };
}

/* THREE SETTINGS CARDS USED TO BE WIRED HERE: "Rejista ya ufuatiliaji" (followupClean),
   "Rebuild register" (rebuildFollowup) and the duplicate-upload sweep (purgeSuperseded). They
   were removed from Settings on purpose -- the register repairs itself on every upload and the
   sweep runs as upload housekeeping (see the note in api/upload.js beside purgeSuperseded) --
   but their click wiring stayed behind, looking up ids no screen draws. Gone now; the server
   functions remain for the API. */
/* Cleaning old reports deletes a DAY OF HISTORY, so the flow is deliberately two-step: Check
   counts the rows without touching anything, Clean asks once more and names the number. */
function wireClean(){
  var run = document.getElementById('clRun'), chk = document.getElementById('clCheck');
  if (!run && !chk) return;
  var chosen = function(){
    return Array.prototype.filter.call(document.querySelectorAll('.clType'), function(c){ return c.checked; })
      .map(function(c){ return c.value; });
  };
  var out = document.getElementById('clOut');
  var say = function(html, bad){ out.style.display='block'; out.className = 'note'+(bad?' bad':''); out.innerHTML = html; };
  // Ten report types is too many to tick one by one when the answer is usually "all of them".
  var setAll = function(on){
    Array.prototype.forEach.call(document.querySelectorAll('.clType'), function(c){ c.checked = on; });
  };
  var all = document.getElementById('clAll'), none = document.getElementById('clNone');
  if (all) all.onclick = function(){ setAll(true); };
  if (none) none.onclick = function(){ setAll(false); };
  var call = function(dryRun){
    var types = chosen();
    if (!types.length){ say('Chagua angalau aina moja ya ripoti. / Choose at least one report type.', true); return; }
    var date = document.getElementById('clDate').value;
    var through = document.getElementById('clThrough').checked;
    srv('purgeSnapshots', { date: date, types: types, through: through, dryRun: dryRun })
      .then(function(r){
        // Only name the reports that actually had something. A line listing eight zeroes buries
        // the one number that mattered.
        var hits = Object.keys(r.deleted).filter(function(k){ return r.deleted[k] > 0; });
        var detail = hits.length
          ? hits.map(function(k){ return k+': '+money(r.deleted[k]); }).join(' · ')
          : 'hakuna kitu kwa tarehe hiyo / nothing stored for that date';
        var kept = r.protectedRows
          ? '<br><span style="color:var(--mut)">' + money(r.protectedRows)
            + ' iliyoandikwa ndani ya mfumo imeachwa / typed inside the app, left alone</span>'
          : '';
        /* COMMENTS ARE NEVER REMOVED: say what was left because of them, and, in red, how many of the rows that do go are still live defaulters. */
        var extra = '';
        if (r.keptForComments) extra += '<br><span style="color:var(--mut)"><b>' + money(r.keptForComments)
          + '</b> wenye maoni wameachwa / customers with a comment are left alone</span>';
        if (r.stillDefaulters) extra += '<br><span style="color:var(--bad)"><b>' + money(r.stillDefaulters)
          + '</b> kati ya hawa bado ni wadaiwa hai / of these are still live defaulters</span>';
        if (r.neverRemoved) extra += '<br><span style="color:var(--mut)">' + esc(r.neverRemoved.join(', '))
          + ': maoni hayafutwi kamwe / comments are never removed</span>';
        if (dryRun){
          say('<b>'+money(r.total)+'</b> rows would be deleted for <b>'+esc(r.date)+'</b>'
            + (r.through?' and everything before it':'') + '.<br>'+esc(detail) + kept + extra);
        } else {
          say('<b>'+money(r.total)+'</b> rows deleted. '+esc(detail) + kept + extra);
          S.storage = null; render({ force:true });
        }
      })
      .catch(function(e){ say(esc(String(e.message || e)), true); });
  };
  if (chk) chk.onclick = function(){ call(true); };
  if (run) run.onclick = function(){
    var types = chosen(), date = document.getElementById('clDate').value;
    var through = document.getElementById('clThrough').checked;
    if (!types.length){ say('Chagua angalau aina moja ya ripoti. / Choose at least one report type.', true); return; }
    if (!confirm('Futa ' + types.join(', ') + ' ya ' + date
      + (through ? ' na zote za kabla yake' : '') + '?\n\nHistoria ya siku hiyo itapotea. Maoni hayafutwi. / That day’s history will be gone. Comments are never removed.')) return;
    call(false);
  };

  var fuListSave = document.getElementById('fuListSave'), fuListOut = document.getElementById('fuListOut');
  if (fuListSave) fuListSave.onclick = function(){
    fuListOut.style.display = 'block'; fuListOut.className = 'note';
    fuListOut.textContent = 'Inahifadhi\u2026';
    srv('fuStatusesSave', { list: document.getElementById('fuList').value })
      .then(function(f){
        FU_STATUSES = f.fuStatuses; FU_NEED_DATE = f.fuNeedDate || [];
        FU_NEED_NUMBER = f.fuNeedNumber || []; S.fuMeta = f;
        fuListOut.innerHTML = '<b>' + f.fuStatuses.length + '</b> hali zimehifadhiwa. / statuses saved.'
          + ' Simu zitapata orodha hii mara moja. / The phones get this list at once.';
        toast('Imehifadhiwa. / Saved.');
      })
      .catch(function(e){ fuListOut.className = 'note bad'; fuListOut.textContent = String(e.message || e); });
  };

  var hintTimingSave = document.getElementById('hintTimingSave'), hintTimingOut = document.getElementById('hintTimingOut');
  if (hintTimingSave) hintTimingSave.onclick = function(){
    var every = Math.max(30, parseInt(document.getElementById('hintEvery').value, 10) || 240);
    var hold = Math.max(3, parseInt(document.getElementById('hintHold').value, 10) || 7);
    hintTimingOut.style.display = 'block'; hintTimingOut.className = 'note';
    hintTimingOut.textContent = 'Inahifadhi…';
    Promise.all([
      srv('settingSet', { key: 'HINT_EVERY_SEC', value: String(every) }),
      srv('settingSet', { key: 'HINT_HOLD_SEC', value: String(hold) }),
    ]).then(function(){
      hintTimingOut.innerHTML = 'Imehifadhiwa. Simu zitapata muda huu mara moja.'
        + ' / Saved. Every screen picks this up on its next tip load.';
      toast('Imehifadhiwa. / Saved.');
    }).catch(function(e){ hintTimingOut.className = 'note bad'; hintTimingOut.textContent = String(e.message || e); });
  };

  wireSettingsPreview_();
  SETTINGS_GROUPS.forEach(function(g){
    var btn = document.getElementById('cfgSave_' + g.id), out = document.getElementById('cfgOut_' + g.id);
    if (!btn) return;
    btn.onclick = function(){
      out.style.display = 'block'; out.className = 'note'; out.textContent = 'Inahifadhi…';
      Promise.all(g.fields.map(function(f){
        return srv('settingSet', { key: f.key, value: document.getElementById('cfg_' + f.key).value.trim() });
      })).then(function(){
        out.textContent = 'Imehifadhiwa. / Saved.';
        toast('Imehifadhiwa. / Saved.');
      }).catch(function(e){ out.className = 'note bad'; out.textContent = String(e.message || e); });
    };
  });

  /* CHANGING YOUR OWN CODE. It signs you back in with the new one straight away -- the browser
     is holding the old code, and a save that quietly left it holding a dead one would look
     exactly like the change having failed. */
  var pwSave = document.getElementById('pwSave'), pwOut = document.getElementById('pwOut');
  if (pwSave) pwSave.onclick = function(){
    var oldC = document.getElementById('pwOld').value.trim();
    var newC = document.getElementById('pwNew').value.trim();
    var newC2 = document.getElementById('pwNew2').value.trim();
    pwOut.style.display = 'block'; pwOut.className = 'note'; pwOut.textContent = 'Inahifadhi\u2026';
    srv('changeMyCode', { oldCode: oldC, newCode: newC, confirmCode: newC2 })
      .then(function(r){
        // A code that several people share is kept WITH the person's own Staff ID after it (brand.js HOPEId; handbook Part 334): the Staff ID stays with the new code,
        // or the very next request would be turned away for having none. Every other sign-in keeps exactly the new code, as before.
        var kept = window.HOPEId ? HOPEId.join(r.code, HOPEId.split(S.code).id) : r.code;
        store('hopeCode', kept);
        S.code = kept;
        pushOfficerCode_(kept);
        pwOut.className = 'note';
        pwOut.innerHTML = 'Msimbo umebadilishwa. / Code changed. '
          + '<b>Uandike mahali salama.</b> / <b>Write it down somewhere safe.</b>';
        document.getElementById('pwOld').value = '';
        document.getElementById('pwNew').value = '';
        document.getElementById('pwNew2').value = '';
        toast('Msimbo umebadilishwa. / Code changed.');
      })
      .catch(function(e){ pwOut.className = 'note bad'; pwOut.textContent = String(e.message || e); });
  };
}
