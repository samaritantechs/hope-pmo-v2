/* hopeadmin -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it was inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/hopeadmin.js?v=BUILD. */

/* =====================================================================================
   HOPE ADMIN -- leadership onboarding (handbook Part 219). The owner, 12 Dec 2026, the tasking,
   item 10: "leadership onboarding: new managers/GMOs need an appointment-letter PDF + training
   confirmation via a NEW 'Hope Admin' tab (distinct from the existing system Admin: 'because
   its not system admin'), 2-Monday grace before it blocks Accommodation."

   ONE TAB, ONE LIST: every leader of every role Teams & Staff names (not only GMOs and
   managers -- the owner's own words name those two, but the server reads every role Weekly
   Accommodation can enrol, the same company-wide sweep accom.js's report already makes), their
   onboarding state (exempt / grace / blocked / complete, api/_lib/onboarding.js's own four),
   when they started in the role (team_holders, never typed here), and the two facts this tab
   alone can change: the appointment letter (a PDF, kept as text the way the write-off papers
   already are -- public/mod/extra.js's own xfPrepare_/xfOpenFile_ pattern, reused for one file
   instead of several) and the training confirmation. A leader in place before this shipped
   (ONBOARDING_STARTS, 14 Dec 2026) reads 'exempt' and is never asked for either.
   THE ONE CONSEQUENCE: a leader 'blocked' here reads met:false on BOTH of Part 218's
   Accommodation screens for the same week (api/_lib/portal-core.js's onboardingStatuses_,
   called from accommodationMine and accommodationRows_) -- this tab is where that is put right.
   Server side: hopeAdminList / hopeAdminLetterGet / hopeAdminUploadLetter / hopeAdminConfirmTraining
   in api/_lib/portal-core.js; the pure rule in api/_lib/onboarding.js. */

function hoaStateCls_(s){ return s === 'blocked' ? 'bad' : s === 'grace' ? 'warn' : s === 'complete' ? 'ok' : 'mut'; }
function hoaStateWord_(s){
  return s === 'blocked' ? 'Amezuiwa / Blocked' : s === 'grace' ? 'Bado kwenye neema / Still in grace'
    : s === 'complete' ? 'Kamili / Complete' : 'Hahitajiki / Not required';
}
function hoaBoolChip_(v, yes, no){ return '<span class="chip ' + (v ? 'ok' : 'mut') + '">' + (v ? yes : no) + '</span>'; }

VIEWS.hopeadmin = function(){
  // The staff-change requests (handbook Part 263) are read beside the onboarding list; if that one read fails, the list below it is still drawn
  // and the card says it could not be read.
  return Promise.all([srv('hopeAdminList', {}), srv('hopeAdminChanges', {}).catch(function(){ return null; })]).then(function(both){
    var d = both[0], ch = both[1];
    S.hoa = d; S.hoaCh = ch;
    var rows = d.rows || [];
    var blocked = rows.filter(function(r){ return r.state === 'blocked'; });
    var grace = rows.filter(function(r){ return r.state === 'grace'; });
    var complete = rows.filter(function(r){ return r.state === 'complete'; });
    HEAD = '<div class="kpis">'
      + kpi('Viongozi / Leaders', money(rows.length), 'tangu / since ' + esc(d.onboardingStarts))
      + kpi('Wamezuiwa / Blocked', money(blocked.length), 'malazi hayatolewi / Accommodation withheld', blocked.length ? 'bad' : '')
      + kpi('Bado kwenye neema / In grace', money(grace.length), 'wiki mbili za Jumatatu / two-Monday grace', grace.length ? 'warn' : '')
      + kpi('Wamekamilisha / Complete', money(complete.length), 'hati + mafunzo / letter + training')
      + hoaChKpi_(ch)
      + '</div>'
      + (d.ready === false ? '<div class="note bad">⚠ ' + esc(d.note) + '</div>' : '')
      + hoaChCard_(ch);
    S.rows = rows;
    /* THE TEAMS STAND LAST (handbook Part 326): "evrn the Orodha / List of teams at hope admin should go last as of user managerment for the same reson - and anywhere
       else that sounds similar since some staff have 20 teams and its so vast" -- the owner, 26 Dec 2026. The list of a leader's teams is the LAST column of this list,
       and of the Performance watch below, so that the state, the dates and the two papers are read without scrolling right. */
    S.cols = [col('role', 'Wadhifa / Role'), col('name', 'Jina / Name'),
      { key: 'state', label: 'Hali / State', kind: 'chip', get: function(r){ return hoaStateWord_(r.state); }, chip: function(r){ return hoaStateCls_(r.state); } },
      { key: 'startDay', label: 'Alianza / Started', get: function(r){ return r.startDay || '—'; } },
      { key: 'deadline', label: 'Mwisho wa neema / Grace ends', get: function(r){ return r.state === 'exempt' ? '—' : (r.deadline || '—'); } },
      { key: 'letterPresent', label: 'Hati / Letter', kind: 'chip', get: function(r){ return r.letterPresent ? 'Ndiyo / Yes' : 'Hapana / No'; }, chip: function(r){ return r.letterPresent ? 'ok' : 'mut'; } },
      { key: 'trained', label: 'Mafunzo / Training', kind: 'chip', get: function(r){ return r.trained ? 'Yamekamilika / Confirmed' : 'Hayajathibitishwa / Not yet'; }, chip: function(r){ return r.trained ? 'ok' : 'mut'; } },
      col('teams', 'Timu / Teams')];
    ONROW = hoaRow_;
    S.foot = money(rows.length) + ' viongozi / leaders · ' + money(blocked.length) + ' wamezuiwa / blocked'
      + ' · gusa safu kupakia hati au kuthibitisha mafunzo / tap a row to upload the letter or confirm training';
    // The leaderboard (item 20) under the onboarding list, starting on this week fresh every time the tab opens: drawn as
    // "loading" until hoaLbLoad_'s own fetch resolves and replaces it; its own ticket (bumped inside hoaLbLoad_) keeps a
    // stale fetch from an earlier visit to this tab from ever painting over this one.
    HOA_LB_.week = null; HOA_LB_.thisWeek = null; HOA_LB_.role = ''; HOA_LB_.roleLabel = '';      // every role, as the card always opened: a role chosen is for the visit
    // The performance watch (handbook Part 266) opens closed on every visit: nothing is read for it until its button is pressed. A late answer of an earlier visit
    // is dropped (its ticket is bumped here). The cards of the tail are KEPT in HOA_TAIL_, so a repaint (a search, a sort) draws them again as they are now.
    HOA_WATCH_.ticket++; HOA_WATCH_.data = null; HOA_WATCH_.busy = false; HOA_WATCH_.err = null; HOA_WATCH_.role = '';
    HOA_TAIL_.watch = hoaWatchCard_();
    // The promotion recommendations (handbook Part 267) are the same: closed on every visit, nothing read until the button, a late answer of an earlier visit dropped.
    HOA_PROMO_.ticket++; HOA_PROMO_.data = null; HOA_PROMO_.busy = false; HOA_PROMO_.err = null; HOA_PROMO_.picked = null;
    HOA_TAIL_.promo = hoaPromoCard_();
    HOA_TAIL_.lb = '<div class="card pad" id="hoaLbCard" style="margin-top:14px">' + hoaLbTitle_(null)
      + '<div class="note mut">Inapakia... / Loading...</div></div>';
    S.tail = hoaTail_();
    hoaLbLoad_(null);
  });
};

function hoaRow_(r){
  var canWrite = allowed('settings');
  drawer('<h3>' + esc(r.name) + '</h3><div class="sub">' + esc(r.role) + ' · ' + esc(r.teams || '—') + '</div>'
    + '<div class="facts">'
      + '<div class="frow"><span>Hali / State</span><span class="chip ' + hoaStateCls_(r.state) + '">' + esc(hoaStateWord_(r.state)) + '</span></div>'
      + (r.state !== 'exempt'
          ? '<div class="frow"><span>Alianza wadhifa / Started the role</span><b>' + esc(r.startDay || '—') + '</b></div>'
            + '<div class="frow"><span>Mwisho wa neema / Grace ends</span><b>' + esc(r.deadline || '—') + '</b></div>'
          : '<div class="note" style="margin:4px 0">Kiongozi huyu alikuwepo kabla ya uandikishaji huu kuanza (' + esc((S.hoa || {}).onboardingStarts || '') + '): hahitaji hati wala mafunzo.'
            + ' / This leader was already in place before onboarding began (' + esc((S.hoa || {}).onboardingStarts || '') + '): they need neither the letter nor training.</div>')
      + '<div class="frow"><span>Hati ya uteuzi / Appointment letter</span>' + hoaBoolChip_(r.letterPresent, 'Ndiyo / Yes', 'Hapana / No') + '</div>'
      + (r.letterUploadedAt ? '<div class="frow"><span>Ilipakiwa / Uploaded</span><b>' + esc(String(r.letterUploadedAt).replace('T', ' ').slice(0, 16)) + '</b></div>' : '')
      + '<div class="frow"><span>Mafunzo / Training</span>' + hoaBoolChip_(r.trained, 'Yamekamilika / Confirmed', 'Hayajathibitishwa / Not yet') + '</div>'
      + (r.trained ? '<div class="frow"><span>Ilithibitishwa / Confirmed</span><b>' + esc(String(r.trainedAt || '').replace('T', ' ').slice(0, 16)) + ' · ' + esc(r.trainedBy || '—') + '</b></div>' : '')
    + '</div>'
    + (r.letterPresent ? '<button class="btn sm ghost" type="button" id="hoaOpenLetter" style="margin-top:8px">Fungua hati / Open the letter</button>' : '')
    + (canWrite
        ? '<div class="fld" style="margin-top:12px"><label for="hoaLetterFile">Pakia hati ya uteuzi (PDF) / Upload appointment letter (PDF)</label>'
          + '<input type="file" id="hoaLetterFile" accept="application/pdf,.pdf"></div>'
          + '<button class="btn w' + (r.trained ? ' ghost danger' : '') + '" type="button" id="hoaTrainBtn" style="margin-top:8px">'
          + (r.trained ? 'Batilisha uthibitisho wa mafunzo / Take back the training confirmation' : 'Thibitisha mafunzo / Confirm training') + '</button>'
        : '<div class="note" style="margin-top:10px">Admin pekee ndiye anaweza kupakia hati au kuthibitisha mafunzo. / Only the admin may upload the letter or confirm training.</div>'));
  var open = document.getElementById('hoaOpenLetter');
  if (open) open.onclick = function(){ hoaOpenLetter_(r.role, r.name); };
  if (canWrite) {
    var file = document.getElementById('hoaLetterFile');
    if (file) file.onchange = function(){ if (file.files && file.files[0]) hoaUploadLetter_(r, file.files[0]); };
    var train = document.getElementById('hoaTrainBtn');
    if (train) train.onclick = function(){ hoaConfirmTraining_(r, !r.trained); };
  }
}

/** THE PAPER. One PDF, no larger than the write-off papers' own limit (decodePaper decides by
    the bytes, never by the name); the same FileReader-to-base64 step public/mod/extra.js's
    xfPrepare_ already does for a PDF, kept to one file here on purpose. */
function hoaPdfToDataUrl_(file){
  return new Promise(function(res, rej){
    if (!/pdf$/i.test(String(file.type || '')) && !/\.pdf$/i.test(String(file.name || ''))) { rej(new Error('Chagua faili la PDF pekee. / Choose a PDF file only.')); return; }
    var fr = new FileReader();
    fr.onerror = function(){ rej(new Error('Hati haikusomeka. / Could not read the letter.')); };
    fr.onload = function(){ res(String(fr.result).replace(/^data:[^;,]*;base64,/, 'data:application/pdf;base64,')); };
    fr.readAsDataURL(file);
  });
}
function hoaUploadLetter_(r, file){
  var input = document.getElementById('hoaLetterFile'); if (input) input.disabled = true;
  hoaPdfToDataUrl_(file).then(function(u){
    return srv('hopeAdminUploadLetter', { role: r.col, name: r.name, mime: 'application/pdf', data: u });
  }).then(function(){
    toast('Hati imepakiwa. / Letter uploaded.');
    closeDrawer(); render({ force: true });
  }).catch(function(e){
    if (input) input.disabled = false;
    toast('Haikupakiwa / NOT uploaded: ' + String((e && e.message) || e), true);
  });
}
/** OPEN A PAPER: asked only now, as public/mod/extra.js's own xfOpenFile_ does for the
    checklist's papers -- a base64 PDF never rides inside the list every leader is read into. */
function hoaOpenLetter_(role, name){
  return srv('hopeAdminLetterGet', { role: role, name: name }).then(function(f){
    var bin = atob(f.data), u8 = new Uint8Array(bin.length), i;
    for (i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    var url = URL.createObjectURL(new Blob([u8], { type: f.mime }));
    var w = window.open(url, '_blank');
    if (!w) { var a = document.createElement('a'); a.href = url; a.download = name + '.pdf'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); document.body.removeChild(a); }
    setTimeout(function(){ URL.revokeObjectURL(url); }, 5 * 60 * 1000);
  }).catch(function(e){ toast(String((e && e.message) || e), true); });
}
function hoaConfirmTraining_(r, confirmed){
  if (confirmed && !confirm('Thibitisha mafunzo ya ' + r.name + '? / Confirm ' + r.name + '’s training?')) return;
  srv('hopeAdminConfirmTraining', { role: r.col, name: r.name, confirmed: confirmed })
    .then(function(){
      toast(confirmed ? 'Mafunzo yamethibitishwa. / Training confirmed.' : 'Uthibitisho umebatilishwa. / Confirmation taken back.');
      closeDrawer(); render({ force: true });
    })
    .catch(function(e){ toast('Haikuhifadhiwa / NOT saved: ' + String((e && e.message) || e), true); });
}

/* =====================================================================================
   THE TOP-50 FIELD-OFFICER WEEKLY LEADERBOARD -- item 20 of the owner's 12 Dec 2026 tasking:
   "top-50 field-officer weekly leaderboard, reach across customer/guarantor/'ana namba
   nyingine', switchable week, feeds future-leader identification." Server side:
   hopeAdminLeaderboard (api/_lib/portal-core.js), which reads call_board_rollup company-wide
   (p_teams: null) and ranks the week's own rows by pfCalls -- the ONE definition "reach across
   customer/guarantor/ana namba nyingine" already is, everywhere else a portfolio call is
   counted. A card under the onboarding list (S.tail, the same hook the Accommodation and FO
   Feedbacks cards already use), with its own week arrows: stepping it re-reads only this card,
   never the whole screen's list. HOA_LB_ keeps a ticket so a late answer can never paint over
   a newer press (the week-bar lesson every such card here follows). */
var HOA_LB_ = { ticket: 0, week: null, role: '', roleLabel: '' };

function hoaLbLoad_(weekOf){
  var my = ++HOA_LB_.ticket;
  var show = function(d){
    if (my !== HOA_LB_.ticket) return;     // a newer press already asked for a different week
    HOA_LB_.week = d.weekOf || weekOf || null;
    HOA_LB_.thisWeek = d.thisWeek || HOA_LB_.thisWeek || null;
    BOARDS.hoaLbX = hoaLbBoard_(d);
    hoaTailSet_('lb', hoaLbCard_(d), 'hoaLbCard');
  };
  /* A week whose figures cannot be had is answered ok:false with the reason, which the page's caller turns into an error: the card is still drawn, with that reason (it was left out, with a bare "HTTP 200" error). */
  var ask = {};
  if (weekOf) ask.weekOf = weekOf;
  if (HOA_LB_.role) ask.role = HOA_LB_.role;           // the role sorter's choice goes with every week asked for (below)
  return srv('hopeAdminLeaderboard', ask).then(show, function(e){
    var b = e && e.body;
    var wk = weekOf || HOA_LB_.week || '';
    show(b && b.ok === false && b.weekOf ? b : { ok: false, rows: [], weekOf: wk, weekEnd: wk ? addDays(wk, 6) : '', note: 'Haikupatikana / Could not load: ' + String((e && e.message) || e) });
  });
}
/* THE TOP 50'S COLUMNS (handbook Part 327). "At hope admin - add 2 columns - 1. team column which shows team or role if leader and 2. zone + GMO name in the same
   column, the headers stay on single english language so that columns are not wide, so the role column has been modified" ... "at hope admin am talking of Top 50
   Maafisa wa Shambani / Top 50 Field Officers" (the owner, 26 Dec 2026). So: #, Name, Team (where Role stood: the team, or the role for a leader), Zone - GMO (one
   column), Reach, Dials, Portfolio talk -- every heading the English word alone. ONE list of headings (HOA_LB_HEADS_) draws the table on the screen and the Excel
   and CSV, so the file cannot fall behind the screen. The two cells are the SERVER's (teamOrRole, zoneGmo: lbWho_ in portal-core.js): the page prints them and
   decides nothing; a cell the server left empty is a dash. */
var HOA_LB_HEADS_ = { rank: '#', name: 'Name', team: 'Team', zone: 'Zone - GMO', reach: 'Reach', dials: 'Dials', talk: 'Portfolio talk' };
var HOA_LB_TIPS_ = { team: 'Timu; kwa kiongozi ni cheo chake / The team; for a leader, their role', zone: 'Zone na GMO wake / The zone and its GMO' };
function hoaLbCell_(v){ v = String(v == null ? '' : v).trim(); return v || '\u2014'; }
function hoaLbBoard_(d){
  var H = HOA_LB_HEADS_;
  var role = hoaLbRoleName_(d);
  return { title: 'Top 50 maafisa wa shambani — wiki ya / Top 50 field officers — week of ' + (d.weekOf || '') + ' hadi / to ' + (d.weekEnd || '')
      + (role ? ' \u2014 cheo / role: ' + role : ''),
    rows: (d.rows || []).map(function(r, i){ return { rank: i + 1, name: r.name, team: hoaLbCell_(r.teamOrRole), zone: hoaLbCell_(r.zoneGmo), reach: r.reach, dials: r.dials, talk: fmtDur(r.talk) }; }),
    cols: [col('rank', H.rank), col('name', H.name), col('team', H.team), col('zone', H.zone),
      { key: 'reach', label: H.reach, kind: 'money' }, { key: 'dials', label: H.dials, kind: 'money' },
      col('talk', H.talk)] };
}
/* "Reach" here is one number: a portfolio number (a customer's, a guarantor's, or one under "Ana namba nyingine") that officer
   spoke to for longer than the minimum seconds, counted once for the whole day however often it was rung -- added across the
   week's own days. Never raw dials, never every number merely rung. d.thisWeek is the server's own real current Monday (never
   the browser's clock), so the forward arrow and the "this week" chip never drift from what the database actually has. */
function hoaLbCard_(d){
  var cur = !d.thisWeek || !d.weekOf || d.weekOf === d.thisWeek;
  var canBack = d.ok !== false, canFwd = d.ok !== false && !cur;
  var arrow = function(n, glyph, ok, tip){
    return '<button type="button" class="btn sm ghost" title="' + tip + '" aria-label="' + tip + '"' + (ok ? '' : ' disabled')
      + ' onclick="return hoaLbStep_(' + n + ', event)">' + glyph + '</button>';
  };
  var head = '<div class="bar" style="margin-top:10px">' + arrow(-1, '◀', canBack, 'Wiki iliyopita / previous week')
    + '<b style="padding:0 8px">' + esc(d.weekOf || '') + ' → ' + esc(d.weekEnd || '') + '</b>'
    + arrow(1, '▶', canFwd, 'Wiki ijayo / next week')
    + (cur ? '<span class="chip mut" style="margin-left:8px">Wiki hii / this week</span>'
           : '<span class="chip warn" style="margin-left:8px">Wiki iliyopita / past week</span> <button class="btn sm ghost" type="button" onclick="return hoaLbStep_(0, event)">Rudi wiki hii / Back to this week</button>')
    + '<span style="flex:1"></span>'
    + '<button class="btn sm ghost" type="button" onclick="exportBoard(\'hoaLbX\',\'xls\')">Excel</button>'
    + '<button class="btn sm ghost" type="button" onclick="exportBoard(\'hoaLbX\',\'csv\')">CSV</button>'
    + '</div>';
  var body;
  if (d.ok === false) {
    body = '<div class="note' + (d.pf === false ? ' warn' : '') + '" style="margin-top:8px">⚠ ' + esc(d.note || '') + '</div>';
  } else if (!d.rows || !d.rows.length) {
    var none = hoaLbRoleName_(d);
    body = '<div class="note mut" style="margin-top:8px">' + (none
      ? 'Hakuna wa cheo ' + esc(none) + ' aliyefika kwa mteja wa portfolio wiki hiyo. / Nobody of the role ' + esc(none) + ' reached a portfolio customer that week.'
      : 'Hakuna afisa aliyefika kwa mteja wa portfolio wiki hiyo. / No officer reached a portfolio customer that week.') + '</div>';
  } else {
    var H = HOA_LB_HEADS_, T = HOA_LB_TIPS_;
    // The zone cell alone may fold onto a second line (a leader over several zones and GMOs), so that it never pushes the three figures off the screen.
    body = '<div class="scroll"><table class="tbl" id="hoaLbTable" style="margin-top:8px"><thead><tr><th>' + H.rank + '</th><th>' + H.name + '</th>'
      + '<th title="' + esc(T.team) + '">' + H.team + '</th><th title="' + esc(T.zone) + '">' + H.zone + '</th>'
      + '<th>' + H.reach + '</th><th>' + H.dials + '</th><th>' + H.talk + '</th></tr></thead><tbody>'
      + d.rows.map(function(r, i){
          return '<tr><td>' + (i + 1) + '</td><td>' + esc(r.name) + '</td><td>' + esc(hoaLbCell_(r.teamOrRole)) + '</td>'
            + '<td style="white-space:normal;min-width:11em">' + esc(hoaLbCell_(r.zoneGmo)) + '</td>'
            + '<td>' + money(r.reach) + '</td><td>' + money(r.dials) + '</td><td>' + esc(fmtDur(r.talk)) + '</td></tr>';
        }).join('') + '</tbody></table></div>'
      + (d.placeNote ? '<div class="note mut">' + esc(d.placeNote) + '</div>' : '')
      + (d.cut ? '<div class="note mut">Orodha imekatwa kwenye 50 ya kwanza, kati ya ' + money(d.total) + (hoaLbRoleName_(d) ? ' wa cheo hiki' : '') + ' walioonekana. / Cut to the top 50, out of ' + money(d.total)
          + (hoaLbRoleName_(d) ? ' of this role' : '') + ' seen.</div>' : '');
  }
  return '<div class="card pad" id="hoaLbCard" style="margin-top:14px">' + hoaLbTitle_(d) + head + body + '</div>';
}
/* THE ROLE SORTER, RIGHT AFTER THE CARD'S TITLE (handbook Part 330).
     "Role sorter infront of the phrase (Top 50 Maafisa wa Shambani / Top 50 Field Officers) please" -- the owner, 26 Dec 2026.
   One dropdown on the title's own line, after the words, where the two role sorters of User management stand after theirs (the owner's "infront of" is "after":
   "infront of the \u25B2 put the low opacity last week % e.g \u25B2 34%", 24 Nov). It opens on every role, the list the card always showed. A role chosen is ASKED
   OF THE SERVER, which answers the fifty of THAT role ranked among that role (portal-core.js, the sorter's own note): the page hides nothing and ranks nothing, so
   the table, the count under it and the Excel and CSV are all the role's. The choice goes with the week arrows, and is forgotten when the tab is opened again.
   The handler is inline, like the arrows', so a repaint cannot lose it; an answer that arrives late paints nothing (hoaLbLoad_'s ticket). A role nobody of the
   week carries stays in the list at nought, so the person can see what is chosen and go back; on a week that cannot be had it stays with no number (nothing is
   known of it). An answer with no list of roles and no role chosen (an older server, a week that cannot be had) draws no sorter. */
var HOA_LB_TITLE_ = 'Top 50 Maafisa wa Shambani / Top 50 Field Officers';
/** The words of the role the rows are for ('' = every role): the server's label for it, else the one the dropdown showed when it was chosen, else the key. */
function hoaLbRoleName_(d){
  var key = (d && d.role != null ? d.role : HOA_LB_.role) || '', i, list = (d && d.roles) || [];
  if (!key) return '';
  for (i = 0; i < list.length; i++) if (list[i].key === key) return String(list[i].label || key);
  return HOA_LB_.roleLabel || key;
}
/** The title line: the title, then the sorter. `d` null = still loading (the title alone). */
function hoaLbTitle_(d){
  var chosen = (d && d.role != null ? d.role : HOA_LB_.role) || '', roles = (d && d.roles) || null;
  // the card's own heading rule is for a heading that is the card's first child; on a line of its own it is given the same size here
  var line = '<div id="hoaLbHead" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin:0 0 8px">'
    + '<h3 style="margin:0;font-size:14px">' + HOA_LB_TITLE_ + '</h3>';
  if (d && (roles || chosen)) {
    var seen = false, opts = '<option value="" data-l="">Vyeo vyote / All roles' + (d.all != null ? ' (' + money(d.all) + ')' : '') + '</option>';
    (roles || []).forEach(function(o){
      if (o.key === chosen) seen = true;
      opts += '<option value="' + esc(o.key) + '" data-l="' + esc(o.label) + '"' + (o.key === chosen ? ' selected' : '') + '>' + esc(o.label) + ' (' + money(o.n) + ')</option>';
    });
    // chosen, and not among the week's roles: nobody of it that week (nought); with no list at all (a week that cannot be had) nothing is known, so no number is shown
    if (chosen && !seen) opts += '<option value="' + esc(chosen) + '" data-l="' + esc(hoaLbRoleName_(d)) + '" selected>' + esc(hoaLbRoleName_(d)) + (roles ? ' (0)' : '') + '</option>';
    line += '<span style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:var(--mut)"><label for="hoaLbRole">Cheo / Role</label>'
      + '<select id="hoaLbRole" onchange="return hoaLbRole_(this)" title="Chagua cheo kuona 50 bora wa cheo hicho tu / Choose a role to see the top 50 of that role only"'
      + ' style="max-width:260px;padding:4px 6px;border:1.5px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font:inherit">' + opts + '</select></span>';
  }
  return line + '</div>';
}
/** A role was chosen: keep it for the visit and ask the server for the same week again. */
function hoaLbRole_(sel){
  var o = sel && sel.options ? sel.options[sel.selectedIndex] : null;
  HOA_LB_.role = String((sel && sel.value) || '');
  HOA_LB_.roleLabel = HOA_LB_.role && o && o.getAttribute ? String(o.getAttribute('data-l') || '') : '';
  hoaLbLoad_(HOA_LB_.week);
  return false;
}
function hoaLbStep_(n, ev){
  if (ev) { ev.stopPropagation(); ev.preventDefault(); }
  if (n === 0) { hoaLbLoad_(null); return false; }         // back to this week: let the server say which Monday that is
  var thisMon = HOA_LB_.thisWeek, mon = HOA_LB_.week || thisMon;
  if (!mon) { hoaLbLoad_(null); return false; }
  var target = addDays(mon, 7 * n);
  if (n > 0 && thisMon && target >= thisMon) target = thisMon;    // this week is the last week there is to rank
  hoaLbLoad_(target);
  return false;
}

/* =====================================================================================
   THE PERFORMANCE WATCH -- items 19 and 29 of the owner's 12 Dec 2026 tasking (handbook Part 266):
     "underperformer warnings for managers/GMOs/OPMs by consistency/points, at Hope Admin"
     "field officers get points for portfolio calls and performance too, feeding a 'worst performers, recommended for termination' list at Hope Admin"
   A card under the onboarding list, closed until its button is pressed (nothing is read when the tab opens). The page works out nothing: it draws what hopeAdminWatch answers
   (api/_lib/portal-core.js; the rules are api/_lib/watch.js): for the last finished weeks, each GMO, OPM, manager and field officer with the points of each week as the Points report
   gives them, the average, the weeks under the bar typed in Settings (blank until typed: with none, nobody is flagged) and where that leaves them, the lowest first. It is a list to
   read: it warns, switches off and pays nobody. A flag on a field officer reads "Recommended: termination" and on a leader "Warning", both only a recommendation to a person.
   THE TAIL IS KEPT: the cards of the tail (this one, the promotion recommendations below it, the leaderboard) are held in HOA_TAIL_ and S.tail is rebuilt from them, so a repaint (a search in
   the list above, a sort) draws them again as they are now. */
var HOA_WATCH_ = { ticket: 0, data: null, busy: false, err: null, role: '' };
var HOA_TAIL_ = { watch: '', promo: '', lb: '' };
function hoaTail_(){ return HOA_TAIL_.watch + HOA_TAIL_.promo + HOA_TAIL_.lb; }
/** Replace one card of the tail: kept for the next repaint, and drawn now where its element is on the page. An answer that arrives after the person has gone to another
    screen is kept here but never written into THAT screen's tail (go() clears the tail on every switch, and the other screen's own cards are not ours to replace). */
function hoaTailSet_(part, html, id){
  HOA_TAIL_[part] = html;
  if (S.view === 'hopeadmin') S.tail = hoaTail_();
  var host = document.getElementById(id);
  if (host) host.outerHTML = html;
}
function hoaWatchDay_(iso){ return String(iso || '').slice(8, 10) + '/' + String(iso || '').slice(5, 7); }
function hoaWatchChip_(r){
  var fo = r.role === 'FIELD OFFICER';
  if (r.status === 'under') return '<span class="chip bad">' + (fo ? 'Apendekezwa kuachishwa kazi / Recommended: termination' : 'Onyo / Warning') + '</span>';
  if (r.status === 'some') return '<span class="chip warn">Chini ya kiwango wiki ' + r.below + ' kati ya ' + r.measured + ' / Under the bar ' + r.below + ' of ' + r.measured + ' weeks</span>';
  if (r.status === 'ok') return '<span class="chip ok">Sawa / Fine</span>';
  if (r.status === 'nobar') return '<span class="chip mut">Hakuna kiwango / No bar</span>';
  if (r.status === 'few') return '<span class="chip mut">Wiki chache mno / Too few weeks</span>';
  return '<span class="chip mut">Haijapimwa / Not measured</span>';
}
function hoaWatchStateWord_(s){
  return s === 'measured' ? 'Imepimwa / Measured' : s === 'unmeasured' ? 'Haikupimwa / Not measured' : s === 'before' ? 'Kabla ya kuanza wadhifa / Before they started' : 'Hayupo wiki hii / Not on that week';
}
function hoaWatchAvg_(r){ return r.avg == null ? '—' : String(r.avg); }
/** The rows on show: all, or one role's. */
function hoaWatchShown_(){
  var d = HOA_WATCH_.data; if (!d) return [];
  var role = HOA_WATCH_.role;
  return (d.rows || []).filter(function(r){ return !role || r.role === role; });
}
function hoaWatchCell_(r, x){
  if (x.s === 'measured') {
    var low = r.bar != null && x.t < r.bar;
    return '<td class="num"' + (low ? ' style="color:var(--bad,#c0392b);font-weight:600"' : '') + '>' + money(x.t) + '</td>';
  }
  if (x.s === 'before') return '<td class="mut" title="Kabla ya kuanza wadhifa / Before they started the role">·</td>';
  if (x.s === 'unmeasured') return '<td class="mut" title="Haikupimwa wiki hii / Not measured that week">—</td>';
  return '<td class="mut" title="Hayupo wiki hii / Not on that week">—</td>';
}
function hoaWatchBoard_(d, rows){
  var cols = [col('name', 'Jina / Name'), col('role', 'Wadhifa / Role')];
  (d.weeks || []).forEach(function(w, k){ cols.push({ key: 'w' + k, label: 'Wiki ya / Week of ' + w, kind: 'money' }); });
  cols.push(col('avg', 'Wastani / Average'), col('under', 'Chini ya kiwango / Under the bar'), col('state', 'Hali / State'), col('teams', 'Timu / Teams'));     // the teams last (Part 326)
  return { title: 'Ufuatiliaji wa utendaji / Performance watch ' + (d.weeks || [])[0] + ' - ' + (d.weekInfo || [])[(d.weekInfo || []).length - 1].end, xls: { blank: true }, cols: cols,
    rows: rows.map(function(r){
      var o = { name: r.name, role: r.role, teams: r.teams || '', avg: hoaWatchAvg_(r), under: r.bar != null && r.measured ? r.below + '/' + r.measured : '', state: hoaWatchStateText_(r) };
      r.w.forEach(function(x, k){ o['w' + k] = x.s === 'measured' ? x.t : null; });
      return o;
    }) };
}
function hoaWatchStateText_(r){
  var fo = r.role === 'FIELD OFFICER';
  return r.status === 'under' ? (fo ? 'Recommended: termination' : 'Warning') : r.status === 'some' ? 'Under the bar ' + r.below + ' of ' + r.measured
    : r.status === 'ok' ? 'Fine' : r.status === 'nobar' ? 'No bar' : r.status === 'few' ? 'Too few weeks' : 'Not measured';
}
function hoaWatchCard_(){
  var w = HOA_WATCH_, d = w.data;
  var head = '<h3>Ufuatiliaji wa utendaji / Performance watch</h3>';
  var intro = '<div class="note mut">Viongozi (GMO, OPM, meneja) na maafisa wa shambani wenye pointi chache zaidi katika wiki zilizoisha, kwa pointi zile zile za ripoti ya Pointi. '
    + 'Mfumo unapima na kupendekeza tu: hakuna anayeonywa, kutolewa kazini wala kulipwa tofauti kwa orodha hii; mtu ndiye anayeamua. '
    + '/ The leaders (GMO, OPM, manager) and field officers with the fewest points over the last finished weeks, by the very points the Points report gives. '
    + 'The system only measures and recommends: nobody is warned, switched off or paid differently by this list; a person decides.</div>';
  var open = function(inner){ return '<div class="card pad" id="hoaWatchCard" style="margin-top:14px">' + head + intro + inner + '</div>'; };
  if (w.busy) return open('<div class="note mut">Inapakia... / Loading...</div>');
  var go = function(label){ return '<button class="btn sm" type="button" onclick="return hoaWatchLoad_()">' + label + '</button>'; };
  if (w.err) return open('<div class="note bad">⚠ ' + esc(w.err) + '</div>' + go('Jaribu tena / Try again'));
  if (!d) return open(go('Angalia wiki zilizopita / Look at the last weeks'));
  var info = d.weekInfo || [], weeks = d.weeks || [];
  var rows = hoaWatchShown_();
  var bars = d.bars || {}, barText = [];
  (d.roles || []).forEach(function(r){ if (bars[r] != null) barText.push(r + ' ' + money(bars[r])); });
  var lines = '';
  lines += d.barsSource === 'none'
    ? '<div class="note mut">Hakuna kiwango kilichowekwa kwenye Settings (WATCH_BARS): orodha inaonyesha wenye pointi chache zaidi tu, na hakuna anayewekewa alama ya onyo. '
      + '/ No bar is typed in Settings (WATCH_BARS): the list only shows who has the fewest points, and nobody is flagged.</div>'
    : '<div class="note mut">Viwango vya pointi kwa wiki / The bars, points a week: ' + esc(barText.join(' · ') || '—')
      + '. Alama ya onyo: chini ya kiwango katika kila wiki iliyopimwa, na wiki mbili au zaidi. / Flagged: under the bar in every measured week, and at least two weeks.</div>';
  if ((d.barsIgnored || []).length) lines += '<div class="note warn">⚠ Sehemu zisizosomeka za WATCH_BARS / Parts of WATCH_BARS not read: ' + esc(d.barsIgnored.join(' ; ')) + '</div>';
  if (d.weeksSetting && d.weeksSetting.source === 'invalid') lines += '<div class="note warn">⚠ WATCH_WEEKS haisomeki: wiki ' + d.weeksSetting.weeks + ' zinatumika. / WATCH_WEEKS is not read: ' + d.weeksSetting.weeks + ' weeks are used.</div>';
  (d.notes || []).forEach(function(n){ lines += '<div class="note warn">⚠ ' + esc(n) + '</div>'; });
  var chips = '<div class="bar" style="margin-top:8px;gap:6px;flex-wrap:wrap">';
  var chip = function(role, label, n, under){
    var on = (w.role || '') === role;
    return '<button type="button" class="btn sm ' + (on ? '' : 'ghost') + '" onclick="return hoaWatchRole_(\'' + role + '\')">' + esc(label) + ' · ' + money(n)
      + (under ? ' · <b style="color:var(--bad,#c0392b)">' + money(under) + '</b>' : '') + '</button>';
  };
  var total = 0, flagged = 0;
  (d.roles || []).forEach(function(r){ var c = (d.counts && d.counts.byRole && d.counts.byRole[r]) || { people: 0, under: 0 }; total += c.people; flagged += c.under; });
  chips += chip('', 'Wote / All', total, flagged);
  (d.roles || []).forEach(function(r){ var c = (d.counts && d.counts.byRole && d.counts.byRole[r]) || { people: 0, under: 0 }; chips += chip(r, r, c.people, c.under); });
  chips += '<span style="flex:1"></span>'
    + '<button class="btn sm ghost" type="button" onclick="return hoaWatchLoad_()" title="Soma upya / Read again">↻</button>'
    + '<button class="btn sm ghost" type="button" onclick="exportBoard(\'hoaWatchX\',\'xls\')">Excel</button>'
    + '<button class="btn sm ghost" type="button" onclick="exportBoard(\'hoaWatchX\',\'csv\')">CSV</button></div>';
  var body;
  if (!rows.length) {
    body = '<div class="note mut" style="margin-top:8px">Hakuna mtu kwenye orodha hii. / Nobody is on this list.</div>';
  } else {
    body = '<div class="scroll"><table class="tbl" style="margin-top:8px"><thead><tr><th>#</th><th>Jina / Name</th><th>Wadhifa / Role</th>'
      + weeks.map(function(wk, k){
          var gone = info[k] && info[k].calls === 'gone';
          return '<th title="' + esc(wk + ' - ' + (info[k] ? info[k].end : '') + (gone ? ' · simu za wiki hii zimeondolewa / this week\'s calls are gone' : '')) + '">' + hoaWatchDay_(wk) + (gone ? ' *' : '') + '</th>';
        }).join('')
      + '<th>Wastani / Avg</th><th>Chini / Under</th><th>Hali / State</th><th>Timu / Teams</th></tr></thead><tbody>'
      + rows.map(function(r, i){
          var idx = d.rows.indexOf(r);
          return '<tr style="cursor:pointer" onclick="return hoaWatchOpen_(' + idx + ')"><td>' + (i + 1) + '</td><td>' + esc(r.name) + '</td><td>' + esc(r.role) + '</td>'
            + r.w.map(function(x){ return hoaWatchCell_(r, x); }).join('')
            + '<td class="num">' + esc(hoaWatchAvg_(r)) + '</td><td>' + (r.bar != null && r.measured ? r.below + '/' + r.measured : '—') + '</td><td>' + hoaWatchChip_(r) + '</td><td>' + esc(r.teams || '—') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
  }
  var foot = '<div class="note mut" style="margin-top:6px">Wiki (tarehe ya Jumatatu, siku/mwezi) / Weeks (the Monday, day/month): ' + weeks.map(hoaWatchDay_).join(' · ')
    + '. — = haikupimwa au hayupo / not measured or not on that week · · = kabla ya kuanza wadhifa/usajili. / before they took the role or registered. '
    + 'Wiki isiyopimwa haihesabiwi kuwa sifuri wala mbaya. / A week that was not measured is never counted as nought, nor as a bad week.</div>';
  var gone = info.filter(function(x){ return x.calls === 'gone'; }).map(function(x){ return hoaWatchDay_(x.week); });
  if (gone.length) foot += '<div class="note mut">* Simu za wiki ya ' + esc(gone.join(', ')) + ' zimeondolewa kwenye kumbukumbu: maafisa hawapimwi kwa wiki hizo. / The calls of the week of ' + esc(gone.join(', ')) + ' are deleted from the call log: officers are not measured for those weeks.</div>';
  var bad = info.filter(function(x){ return x.performance !== 'ok'; }).map(function(x){ return hoaWatchDay_(x.week); });
  if (bad.length) foot += '<div class="note warn">⚠ Matokeo ya timu ya wiki ya ' + esc(bad.join(', ')) + ' hayakusomeka: viongozi hawapimwi kwa wiki hizo. / The team results of the week of ' + esc(bad.join(', ')) + ' could not be read: leaders are not measured for those weeks.</div>';
  var cutKeys = Object.keys(d.cut || {});
  if (cutKeys.length) foot += '<div class="note mut">Orodha imekatwa kwenye ' + d.shownPerRole + ' wa chini zaidi kwa kila wadhifa: ' + esc(cutKeys.map(function(k){ return k + ' +' + d.cut[k]; }).join(', '))
    + '. / Cut to the lowest ' + d.shownPerRole + ' of each role: ' + esc(cutKeys.map(function(k){ return k + ' +' + d.cut[k]; }).join(', ')) + '.</div>';
  foot += '<div class="note mut">Gusa safu kuona kila wiki. Mtu aliye likizo, mgonjwa, mpya au ambaye simu yake haikutuma data anaweza kuonekana chini: soma wiki zake kabla ya kuamua. '
    + '/ Tap a row to see each week. Somebody on leave, sick, new, or whose phone did not send its data can read low: read their weeks before deciding.</div>';
  return open(lines + chips + body + foot);
}
function hoaWatchLoad_(){
  var my = ++HOA_WATCH_.ticket;
  HOA_WATCH_.busy = true; HOA_WATCH_.err = null;
  hoaTailSet_('watch', hoaWatchCard_(), 'hoaWatchCard');
  srv('hopeAdminWatch', {}).then(function(d){
    if (my !== HOA_WATCH_.ticket) return;          // another press, or another visit to this tab, has taken over
    HOA_WATCH_.busy = false; HOA_WATCH_.data = d;
    BOARDS.hoaWatchX = hoaWatchBoard_(d, hoaWatchShown_());
    hoaTailSet_('watch', hoaWatchCard_(), 'hoaWatchCard');
  }).catch(function(e){
    if (my !== HOA_WATCH_.ticket) return;
    HOA_WATCH_.busy = false; HOA_WATCH_.err = String((e && e.message) || e);
    hoaTailSet_('watch', hoaWatchCard_(), 'hoaWatchCard');
  });
  return false;
}
function hoaWatchRole_(role){
  HOA_WATCH_.role = role || '';
  if (HOA_WATCH_.data) BOARDS.hoaWatchX = hoaWatchBoard_(HOA_WATCH_.data, hoaWatchShown_());
  hoaTailSet_('watch', hoaWatchCard_(), 'hoaWatchCard');
  return false;
}
function hoaWatchOpen_(i){
  var d = HOA_WATCH_.data, r = d && d.rows ? d.rows[i] : null;
  if (!r) return false;
  var info = d.weekInfo || [];
  var fo = r.role === 'FIELD OFFICER';
  var lines = r.w.map(function(x, k){
    var wk = (d.weeks || [])[k];
    var pct = function(v){ return v == null ? '—' : String(Math.round(v * 10) / 10) + '%'; };
    var n = function(v){ return v == null ? '—' : money(v); };
    return '<tr><td>' + esc(hoaWatchDay_(wk)) + ' → ' + esc(hoaWatchDay_(info[k] ? info[k].end : '')) + '</td><td>' + esc(hoaWatchStateWord_(x.s)) + '</td>'
      + (x.s === 'measured'
          ? '<td class="num"><b>' + money(x.t) + '</b></td><td class="num">' + n(x.c) + '</td><td class="num">' + n(x.pp) + '</td><td class="num">' + n(x.ck) + '</td><td class="num">' + n(x.fu) + '</td>'
            + '<td>' + (fo ? '—' : pct(x.sa) + ' · ' + pct(x.co) + ' · ' + pct(x.re)) + '</td>'
          : '<td colspan="6" class="mut">—</td>')
      + '</tr>';
  }).join('');
  drawer('<h3>' + esc(r.name) + '</h3><div class="sub">' + esc(r.role) + ' · ' + esc(r.teams || '—') + '</div>'
    + '<div class="facts">'
      + '<div class="frow"><span>Hali / State</span>' + hoaWatchChip_(r) + '</div>'
      + '<div class="frow"><span>Kiwango cha wiki (Settings) / Weekly bar (Settings)</span><b>' + (r.bar != null ? money(r.bar) : 'Hakuna / None') + '</b></div>'
      + '<div class="frow"><span>Wiki zilizopimwa / Weeks measured</span><b>' + r.measured + ' / ' + r.w.length + '</b></div>'
      + '<div class="frow"><span>Wastani wa pointi / Average points</span><b>' + esc(hoaWatchAvg_(r)) + '</b></div>'
      + (r.bar != null && r.measured ? '<div class="frow"><span>Chini ya kiwango / Under the bar</span><b>' + r.below + ' / ' + r.measured + '</b></div>' : '')
    + '</div>'
    + '<div class="scroll"><table class="tbl" style="margin-top:10px"><thead><tr><th>Wiki / Week</th><th>Hali / State</th><th>Pointi / Points</th><th>Simu / Calls</th><th>Utendaji / Performance</th><th>Kazi / Tasks</th><th>Ufuatiliaji / Follow-up</th><th>'
    + (fo ? '' : 'Mauzo · Ukusanyaji · Urejeshaji / Sales · Collection · Recovery') + '</th></tr></thead><tbody>' + lines + '</tbody></table></div>'
    + '<div class="note" style="margin-top:8px">Pointi ni zile za ripoti ya Pointi (simu za portfolio, utendaji wa timu, kazi za kila siku, ufuatiliaji). '
    + 'Pendekezo hili halimwonyi, halimtoi kazini wala kubadilisha malipo ya mtu: aliyepewa mamlaka ndiye anayeamua. '
    + '/ The points are the Points report\'s (portfolio calls, team results, daily tasks, follow-up). This recommendation warns, switches off and pays nobody differently: the person with the authority decides.</div>');
  return false;
}

/* =====================================================================================
   PROMOTION RECOMMENDATIONS -- item 21 of the owner's 12 Dec 2026 tasking (handbook Part 267):
     "admin promotion-recommendation workflow: notifies chosen roles, comments, an average checkrate/scale result."
   A card under the performance watch, closed until its button is pressed (nothing is read when the tab opens). The page works out nothing: it draws what promoAdminList answers
   (api/_lib/portal-core.js; the rules are api/_lib/promotion.js; the tables are db/RUN-ME-129): the open cases first and the closed ones of the last half year, each with how many
   have rated and the average on the case's own scale. A tap on a case reads it in full (promoAdminDetail): who rated what, with their comments, and the mean of each role, and
   closes it with one of four words. "New case" puts one person from HR's registry forward and chooses the roles asked: those roles find an item on the bell and rate from there
   (public/mod/promo.js). It is a record of opinions: it promotes nobody and changes no role, pay, points or access; a role is changed on the access code in Settings, as before.
   THE CARD IS KEPT IN HOA_TAIL_ (as the watch is), and what a drawer wires is wired by id after the drawer is drawn. */
var HOA_PROMO_ = { ticket: 0, data: null, busy: false, err: null, picked: null, timer: null, find: 0, sid: '', det: 0, saving: false };

function hoaPromoSid_(){ return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
function hoaPromoAt_(v){ return v ? String(v).replace('T', ' ').slice(0, 16) : '—'; }
function hoaPromoOutcome_(o){
  return o === 'recommended' ? 'Inapendekezwa / Recommended' : o === 'not_yet' ? 'Bado / Not yet' : o === 'no' ? 'Hapana / No' : o === 'withdrawn' ? 'Imeondolewa / Withdrawn' : '—';
}
function hoaPromoChip_(c){
  if (c.status === 'open') return '<span class="chip warn">Wazi / Open</span>';
  return '<span class="chip ' + (c.outcome === 'recommended' ? 'ok' : c.outcome === 'no' ? 'bad' : 'mut') + '">' + esc(hoaPromoOutcome_(c.outcome)) + '</span>';
}
function hoaPromoAvg_(c){ return c.average == null ? '—' : String(c.average) + ' / ' + c.scaleMax; }

function hoaPromoCard_(){
  var p = HOA_PROMO_, d = p.data;
  var head = '<h3>Mapendekezo ya kupandishwa cheo / Promotion recommendations</h3>';
  var intro = '<div class="note mut">Weka mtu mbele, chagua vyeo vitakavyoulizwa maoni, kisha soma wastani wa viwango walivyotoa. '
    + 'Ni kumbukumbu ya maoni tu: haimpandishi mtu cheo wala kubadilisha malipo, pointi au ruhusa; cheo hubadilishwa kwenye msimbo wake kule Settings. '
    + '/ Put a person forward, choose the roles whose opinion is asked, and read the average of what they rate. '
    + 'It records opinions only: it promotes nobody and changes no pay, points or access; a role is changed on the access code in Settings.</div>';
  var open = function(inner){ return '<div class="card pad" id="hoaPromoCard" style="margin-top:14px">' + head + intro + inner + '</div>'; };
  var go = function(label){ return '<button class="btn sm" type="button" onclick="return hoaPromoLoad_()">' + label + '</button>'; };
  if (p.busy) return open('<div class="note mut">Inapakia... / Loading...</div>');
  if (p.err) return open('<div class="note bad">⚠ ' + esc(p.err) + '</div>' + go('Jaribu tena / Try again'));
  if (!d) return open(go('Fungua mapendekezo / Open the recommendations'));
  if (d.ready === false) return open('<div class="note bad">⚠ ' + esc(d.note) + '</div>' + go('Soma upya / Read again'));
  if (d.noZone) return open('<div class="note bad">⚠ ' + esc(d.note) + '</div>');
  var cases = d.cases || [];
  var bar = '<div class="bar" style="margin-top:8px;gap:6px;flex-wrap:wrap">'
    + (d.canWrite ? '<button class="btn sm" type="button" onclick="return hoaPromoNew_()">Kesi mpya / New case</button>' : '')
    + '<span style="flex:1"></span>'
    + '<button class="btn sm ghost" type="button" onclick="return hoaPromoLoad_()" title="Soma upya / Read again">↻</button></div>';
  var body;
  if (!cases.length) {
    body = '<div class="note mut" style="margin-top:8px">Hakuna kesi bado. / No case yet.</div>';
  } else {
    body = '<div class="scroll"><table class="tbl" style="margin-top:8px"><thead><tr><th>Jina / Name</th><th>Wadhifa / Role</th><th>Anapendekezwa / Proposed</th><th>Wanaoulizwa / Asked</th>'
      + '<th>Wamejibu / Rated</th><th>Wastani / Average</th><th>Hali / State</th></tr></thead><tbody>'
      + cases.map(function(c, i){
          return '<tr style="cursor:pointer" onclick="return hoaPromoOpen_(' + i + ')"><td>' + esc(c.name) + '</td><td>' + esc(c.role || '—') + '</td><td>' + esc(c.proposed || '—') + '</td>'
            + '<td>' + esc((c.roles || []).join(', ') || '—') + '</td><td class="num">' + money(c.count) + '</td><td class="num"><b>' + esc(hoaPromoAvg_(c)) + '</b></td><td>' + hoaPromoChip_(c) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
  }
  var foot = '<div class="note mut" style="margin-top:6px">Wazi / Open: ' + money(d.open || 0) + (d.cut ? ' · kesi ' + money(d.cut) + ' za zamani hazionyeshwi. / ' + money(d.cut) + ' older cases are not shown.' : '.')
    + ' Kila mwenye wadhifa uliochaguliwa anaona kipengee kwenye kengele (Taarifa) hadi kesi ifungwe, na anaweza kubadilisha kiwango chake hadi hapo. '
    + 'Wadhifa unaotumia programu ya HOPE Calls pekee haujulishwi: kengele ni ya tovuti. Kipimo ni safu ya Settings PROMOTION_SCALE (sasa 1 hadi ' + (d.scale ? d.scale.max : 5) + '). '
    + '/ Everybody who holds a chosen role finds an item on the bell (Notifications) until the case is closed, and may change their rating until then. '
    + 'A role that works only in the HOPE Calls app is not told: the bell is the portal\'s. The scale is the Settings row PROMOTION_SCALE (now 1 to ' + (d.scale ? d.scale.max : 5) + '). '
    + 'Hakuna bar: wastani ni taarifa kwa admin, ambaye ndiye anayeamua. / There is no bar: the average is information, and the admin decides.</div>';
  return open(bar + body + foot);
}
function hoaPromoLoad_(){
  var my = ++HOA_PROMO_.ticket;
  HOA_PROMO_.busy = true; HOA_PROMO_.err = null;
  hoaTailSet_('promo', hoaPromoCard_(), 'hoaPromoCard');
  srv('promoAdminList', {}).then(function(d){
    if (my !== HOA_PROMO_.ticket) return;          // another press, or another visit to this tab, has taken over
    HOA_PROMO_.busy = false; HOA_PROMO_.data = d;
    hoaTailSet_('promo', hoaPromoCard_(), 'hoaPromoCard');
  }).catch(function(e){
    if (my !== HOA_PROMO_.ticket) return;
    HOA_PROMO_.busy = false; HOA_PROMO_.err = String((e && e.message) || e);
    hoaTailSet_('promo', hoaPromoCard_(), 'hoaPromoCard');
  });
  return false;
}

/** THE PERSON SEARCH of the new-case form: HR's own (dedStaffFind), the same lookup the Recommendations form uses: a pause of three letters asks, a tap picks, a late answer never paints
    over a later one (a ticket). An Inactive person is not offered: the server refuses one. */
function hoaPromoFoundHtml_(r, rows){
  if (!r || r.on === false || r.noZone) return '<div class="note" style="margin:0">' + esc((r && r.note) || '') + '</div>';
  if (!rows.length) return '<div class="note" style="margin:0">Hakuna jina kama hili kwenye rejista ya HR. / No match in HR\'s registry.</div>';
  return rows.map(function(x, i){
    return '<button type="button" class="hoaPrPick" data-i="' + i + '" style="display:block;width:100%;text-align:left;padding:9px 12px;border:0;border-bottom:1px solid var(--line);background:transparent;color:var(--ink);font:inherit;cursor:pointer">'
      + '<b>' + esc(x.name) + '</b> <span style="color:var(--mut);font-size:12px">' + esc([x.role, x.zone].filter(Boolean).join(' · ')) + '</span></button>';
  }).join('') + (r.capped ? '<div class="sub" style="padding:6px 12px">Endelea kuandika ili kupunguza orodha. / Keep typing to narrow the list.</div>' : '');
}
function hoaPromoFindWire_(){
  var inp = document.getElementById('hoaPrFind'), box = document.getElementById('hoaPrFound'), got = document.getElementById('hoaPrPicked');
  if (!inp || !box) return;
  var shown = [];
  var hide = function(){ box.innerHTML = ''; box.style.display = 'none'; shown = []; };
  var pick = function(ev){
    var b = ev && ev.target;
    while (b && b !== box && !(b.getAttribute && b.getAttribute('data-i') != null)) b = b.parentNode;
    if (!b || b === box) return;
    var x = shown[Number(b.getAttribute('data-i'))];
    if (!x) return;
    if (ev.preventDefault) ev.preventDefault();
    HOA_PROMO_.picked = x; inp.value = ''; hide();
    got.style.display = 'block';
    got.innerHTML = 'Umemchagua / Chosen: <b>' + esc(x.name) + '</b> · ' + esc([x.role, x.zone].filter(Boolean).join(' · '));
  };
  box.onmousedown = pick; box.onclick = pick;
  inp.oninput = function(){
    if (HOA_PROMO_.timer) clearTimeout(HOA_PROMO_.timer);
    var v = String(inp.value || '').replace(/\s+/g, ' ').trim();
    var my = ++HOA_PROMO_.find;
    if (v.length < 3) { hide(); return; }
    HOA_PROMO_.timer = setTimeout(function(){
      srv('dedStaffFind', { q: v }).then(function(r){
        if (my !== HOA_PROMO_.find) return;
        shown = ((r && r.rows) || []).filter(function(x){ return x.active; });
        box.innerHTML = hoaPromoFoundHtml_(r, shown); box.style.display = 'block';
      }).catch(function(){
        if (my !== HOA_PROMO_.find) return;
        shown = [];
        box.innerHTML = '<div class="note" style="margin:0">Orodha ya HR haipatikani sasa. / HR\'s list is not available now.</div>';
        box.style.display = 'block';
      });
    }, 350);
  };
  inp.onkeydown = function(ev){ if (ev && (ev.key === 'Escape' || ev.keyCode === 27)) hide(); };
}

/** THE NEW-CASE FORM, in a drawer: one person from HR, the roles asked, the role proposed (optional) and a note (optional). One number (`sid`) is made when the form is opened and sent with
    every press, so a double tap is one case. */
function hoaPromoNew_(){
  var d = HOA_PROMO_.data;
  if (!d || !d.canWrite) return false;
  HOA_PROMO_.picked = null; HOA_PROMO_.sid = hoaPromoSid_(); HOA_PROMO_.find++; HOA_PROMO_.saving = false;
  var roles = d.roles || [];
  var asks = roles.map(function(r){
    return '<label style="display:flex;gap:8px;align-items:flex-start;margin:6px 0;cursor:pointer"><input type="checkbox" class="hoaPrRole" value="' + esc(r) + '" style="margin-top:3px"><span>' + esc(r) + '</span></label>';
  }).join('');
  var opts = '<option value="">— Hakuna / None —</option>' + roles.map(function(r){ return '<option value="' + esc(r) + '">' + esc(r) + '</option>'; }).join('');
  drawer('<h3>Kesi mpya ya kupandishwa cheo / New promotion case</h3>'
    + '<div class="fld"><label for="hoaPrFind">Tafuta mtu kwenye rejista ya HR / Find the person in HR\'s registry *</label>'
      + '<input id="hoaPrFind" type="text" autocomplete="off" placeholder="Andika herufi 3 au zaidi / Type 3 or more letters">'
      + '<div id="hoaPrFound" style="display:none;border:1px solid var(--line);border-radius:8px;margin-top:4px;max-height:220px;overflow:auto"></div>'
      + '<div id="hoaPrPicked" class="note" style="display:none;margin-top:6px"></div></div>'
    + '<div class="fld"><label for="hoaPrTo">Wadhifa anaopendekezwa kuupata (si lazima) / The role proposed (optional)</label><select id="hoaPrTo">' + opts + '</select></div>'
    + '<div class="fld"><label>Wadhifa utakaoulizwa maoni (wote wenye wadhifa huo wataona kwenye kengele) / The roles asked (everybody who holds one finds it on the bell) *</label>'
      + (asks || '<div class="note mut">Hakuna wadhifa. / No roles.</div>') + '</div>'
    + '<div class="fld"><label for="hoaPrNote">Kwa nini anapendekezwa / Why (optional)</label><textarea id="hoaPrNote" rows="3" maxlength="' + (d.noteMax || 400) + '" placeholder="Maneno machache / A few words"></textarea></div>'
    + '<button class="btn w" type="button" id="hoaPrSave">Fungua kesi / Open the case</button>'
    + '<div class="note" style="margin-top:8px">Kipimo cha viwango kitakuwa 1 hadi ' + (d.scale ? d.scale.max : 5) + ' (Settings, PROMOTION_SCALE) na kitabaki hivyo kwa kesi hii. Kesi hii haibadilishi cheo, malipo, pointi wala ruhusa. '
    + 'Mtu mmoja ana kesi moja iliyo wazi kwa wakati mmoja. '
    + '/ The rating scale will be 1 to ' + (d.scale ? d.scale.max : 5) + ' (Settings, PROMOTION_SCALE) and stays so for this case. The case changes no role, pay, points or access. '
    + 'A person has one open case at a time.</div>');
  hoaPromoFindWire_();
  document.getElementById('hoaPrSave').onclick = function(){
    var btn = this;
    if (HOA_PROMO_.saving) return;
    var key = HOA_PROMO_.picked ? String(HOA_PROMO_.picked.id) : '';
    if (!key) { toast('Chagua mtu kutoka kwenye orodha ya HR. / Choose a person from HR\'s list.', true); return; }
    var asked = [].slice.call(document.querySelectorAll('.hoaPrRole')).filter(function(c){ return c.checked; }).map(function(c){ return c.value; });
    if (!asked.length) { toast('Chagua angalau wadhifa mmoja wa kuuliza. / Choose at least one role to ask.', true); return; }
    HOA_PROMO_.saving = true; btn.disabled = true;
    srv('promoAdminOpen', { key: key, roles: asked, proposed: document.getElementById('hoaPrTo').value, note: document.getElementById('hoaPrNote').value, sid: HOA_PROMO_.sid })
      .then(function(r){
        HOA_PROMO_.saving = false;
        toast('Kesi imefunguliwa: ' + String((r && r.name) || '') + '. Wadhifa ' + String((r && r.roles) || asked.length) + ' wataona kwenye kengele. / Case opened. ' + String((r && r.roles) || asked.length) + ' role(s) will find it on the bell.');
        closeDrawer(); hoaPromoLoad_();
      })
      .catch(function(e){ HOA_PROMO_.saving = false; btn.disabled = false; toast('Haikuhifadhiwa / NOT saved: ' + String((e && e.message) || e), true); });
  };
  return false;
}

/** ONE CASE IN FULL, in a drawer: who it is about, the roles asked, every rating with the name and role of who gave it and the comment, the mean of each role, and (while it is open) the way to close it. */
function hoaPromoDetailHtml_(r, c){
  var cs = r.case || c;
  var byRole = (r.byRole || []).map(function(x){ return '<tr><td>' + esc(x.role) + '</td><td class="num">' + money(x.count) + '</td><td class="num">' + esc(String(x.average)) + '</td></tr>'; }).join('');
  var rows = (r.ratings || []).map(function(x){
    return '<tr><td>' + esc(x.name) + '</td><td>' + esc(x.role) + '</td><td class="num"><b>' + esc(String(x.rating)) + '</b></td><td>' + esc(x.comment || '—') + '</td><td>' + esc(hoaPromoAt_(x.at)) + '</td></tr>';
  }).join('');
  return '<div class="facts">'
    + '<div class="frow"><span>Wastani / Average</span><b>' + esc(hoaPromoAvg_(cs)) + '</b></div>'
    + '<div class="frow"><span>Wamejibu / Rated</span><b>' + money(cs.count) + (cs.count ? ' · chini / lowest ' + esc(String(cs.lowest)) + ' · juu / highest ' + esc(String(cs.highest)) : '') + '</b></div>'
    + '</div>'
    + (byRole ? '<div class="scroll"><table class="tbl" style="margin-top:10px"><thead><tr><th>Wadhifa / Role</th><th>Wamejibu / Rated</th><th>Wastani / Average</th></tr></thead><tbody>' + byRole + '</tbody></table></div>' : '')
    + (rows ? '<div class="scroll"><table class="tbl" style="margin-top:10px"><thead><tr><th>Jina / Name</th><th>Wadhifa / Role</th><th>Kiwango / Rating</th><th>Maoni / Comment</th><th>Lini / When</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      : '<div class="note mut" style="margin-top:10px">Hakuna aliyetoa kiwango bado. / Nobody has rated yet.</div>');
}
function hoaPromoOpen_(i){
  var d = HOA_PROMO_.data, c = d && d.cases ? d.cases[i] : null;
  if (!c) return false;
  var my = ++HOA_PROMO_.det;
  var closed = c.status !== 'open';
  drawer('<h3>' + esc(c.name) + '</h3><div class="sub">' + esc(c.role || '—') + ' · ' + esc(c.zone || '—') + '</div>'
    + '<div class="facts">'
      + '<div class="frow"><span>Hali / State</span>' + hoaPromoChip_(c) + '</div>'
      + '<div class="frow"><span>Anapendekezwa kuwa / Proposed role</span><b>' + esc(c.proposed || '—') + '</b></div>'
      + '<div class="frow"><span>Wadhifa walioulizwa / Roles asked</span><b>' + esc((c.roles || []).join(', ') || '—') + '</b></div>'
      + '<div class="frow"><span>Kipimo / Scale</span><b>1 hadi / to ' + esc(String(c.scaleMax)) + '</b></div>'
      + '<div class="frow"><span>Imefunguliwa na / Opened by</span><b>' + esc(c.by || '—') + ' · ' + esc(hoaPromoAt_(c.created_at)) + '</b></div>'
      + (closed ? '<div class="frow"><span>Imefungwa na / Closed by</span><b>' + esc(c.closedBy || '—') + ' · ' + esc(hoaPromoAt_(c.closedAt)) + '</b></div>' : '')
    + '</div>'
    + (c.note ? '<div class="note" style="margin-top:8px"><b>Maelezo / Why:</b> ' + esc(c.note) + '</div>' : '')
    + (closed && c.outcomeNote ? '<div class="note" style="margin-top:8px"><b>Maelezo ya kufunga / Closing note:</b> ' + esc(c.outcomeNote) + '</div>' : '')
    + '<div id="hoaPrDetail" style="margin-top:8px"><div class="note mut">Inapakia... / Loading...</div></div>'
    + (!closed && d.canWrite
      ? '<div class="fld" style="margin-top:14px"><label for="hoaPrHow">Funga kesi / Close the case</label><select id="hoaPrHow">'
        + '<option value="recommended">Inapendekezwa / Recommended</option><option value="not_yet">Bado / Not yet</option><option value="no">Hapana / No</option><option value="withdrawn">Imeondolewa / Withdrawn</option></select></div>'
        + '<div class="fld"><label for="hoaPrWhy">Maelezo ya kufunga (si lazima) / Closing note (optional)</label><textarea id="hoaPrWhy" rows="2" maxlength="' + (d.noteMax || 400) + '"></textarea></div>'
        + '<button class="btn w" type="button" id="hoaPrClose">Funga kesi / Close the case</button>'
        + '<div class="note" style="margin-top:8px">Kufunga hakubadilishi cheo wala malipo: cheo hubadilishwa kwenye msimbo wake kule Settings. Kiwango hakiwezi kutolewa tena baada ya kufunga. '
        + '/ Closing changes no role or pay: a role is changed on the access code in Settings. No rating can be given once it is closed.</div>'
      : ''));
  srv('promoAdminDetail', { key: c.id }).then(function(r){
    if (my !== HOA_PROMO_.det) return;
    var host = document.getElementById('hoaPrDetail');
    if (host) host.innerHTML = hoaPromoDetailHtml_(r, c);
  }).catch(function(e){
    if (my !== HOA_PROMO_.det) return;
    var host = document.getElementById('hoaPrDetail');
    if (host) host.innerHTML = '<div class="note bad">⚠ ' + esc(String((e && e.message) || e)) + '</div>';
  });
  var cb = document.getElementById('hoaPrClose');
  if (cb) cb.onclick = function(){
    if (HOA_PROMO_.saving) return;
    HOA_PROMO_.saving = true; cb.disabled = true;
    srv('promoAdminClose', { key: c.id, what: document.getElementById('hoaPrHow').value, note: document.getElementById('hoaPrWhy').value })
      .then(function(){ HOA_PROMO_.saving = false; toast('Kesi imefungwa. / The case is closed.'); closeDrawer(); hoaPromoLoad_(); })
      .catch(function(e){ HOA_PROMO_.saving = false; cb.disabled = false; toast('Haikufungwa / NOT closed: ' + String((e && e.message) || e), true); });
  };
  return false;
}

/* =====================================================================================
   STAFF CHANGES -- the HR shift and inactivation workflow (item 15 of the owner's 12 Dec 2026 tasking, handbook Part 263):
     "HR shift/inactivation workflow, settings-configurable per role (manager within own teams; GMO same or request-out-of-zone; routes to
      Hope Admin for approval; GMO-over-manager-equivalent roles likewise)."
   TWO SCREENS, ONE LIST OF REQUESTS. A leader opens the Staff changes tab (staffchg: granted by role on Roles & access), taps one of THEIR
   staff and asks: move to another team, or switch off. The request waits. Hope Admin (the card at the top of its tab, below) lists what waits,
   and an approver says yes or no; only a yes changes the HR registry, and only what the owner's own staff script already changes (a team and
   its zone, or Active/Inactive). How far a role reaches is two Settings rows (the group "Staff changes"); the server decides every one of them,
   the page works out nothing: it draws what staffChangeMine, hopeAdminChanges and the two writes answer.
   Server side: staffChangeMine / staffChangeAsk / staffChangeWithdraw / hopeAdminChanges / hopeAdminChangeDecide in api/_lib/portal-core.js;
   the pure rules in api/_lib/staff-change.js; the table is db/RUN-ME-126-staff-change-requests.sql. */
function schWord_(r){ return r.kind === 'off' ? 'Mtoe kazini / Switch off' : 'Hamisha kwenda / Move to ' + (r.to_team || '—'); }
function schStatusWord_(s){
  return s === 'approved' ? 'Imekubaliwa / Approved' : s === 'declined' ? 'Imekataliwa / Declined'
    : s === 'withdrawn' ? 'Imerudishwa / Taken back' : 'Inasubiri / Waiting';
}
function schStatusCls_(s){ return s === 'approved' ? 'ok' : s === 'declined' ? 'bad' : s === 'withdrawn' ? 'mut' : 'warn'; }
function schAt_(v){ return v ? String(v).replace('T', ' ').slice(0, 16) : '—'; }
function schOut_(r){ return r.out_of_zone ? ' <span class="chip warn">Nje ya zone / Out of zone</span>' : ''; }

VIEWS.staffchg = function(){
  return srv('staffChangeMine', {}).then(function(d){
    S.sch = d;
    var staff = d.staff || [];
    HEAD = '<div class="kpis">'
      + kpi('Wafanyakazi wako / Your staff', money(staff.length), d.level === 'zone' ? 'zone zako / your zones' : d.level === 'team' ? 'timu zako / your teams' : '—')
      + kpi('Maombi yanayosubiri / Waiting', money(d.waiting || 0), 'kwa Hope Admin / at Hope Admin', d.waiting ? 'warn' : '')
      + '</div>'
      + (d.note ? '<div class="note bad">⚠ ' + esc(d.note) + '</div>' : '')
      + (d.level
          ? '<div class="note">Gusa mfanyakazi kuomba ahamishwe timu au atolewe kazini. Hakuna kinachobadilika hadi Hope Admin akubali. '
            + (d.level === 'zone'
                ? 'Unaona wafanyakazi wote wa zone zako; unaweza pia kuomba mtu ahamie timu ya zone nyingine (Hope Admin ataiona kama ya nje ya zone). '
                : 'Unaona wafanyakazi wa timu zako tu (wale ambao kadi yao ya HR inataja timu). ')
            + '/ Tap a staff to ask that they be moved to another team or switched off. Nothing changes until Hope Admin says yes. '
            + (d.level === 'zone'
                ? 'You see every staff of your zones; you may also ask to move someone to a team of another zone (Hope Admin sees it as out of zone).'
                : 'You see the staff of your own teams only (those whose HR card names a team).')
            + '</div>' : '')
      + ((d.noZoneTeams || []).length
          ? '<div class="note mut">Timu zisizo na zone kwenye Teams & Staff (haziwezi kuchaguliwa): ' + esc(d.noZoneTeams.join(', '))
            + '. / Teams with no zone on Teams & Staff (cannot be chosen): ' + esc(d.noZoneTeams.join(', ')) + '.</div>' : '');
    S.rows = staff;
    S.cols = [col('name', 'Jina / Name'), col('role', 'Wadhifa / Role'), col('team', 'Timu / Team', 'text'), col('zone', 'Zone'),
      { key: 'waiting', label: 'Ombi / Request', kind: 'chip', get: function(r){ return r.waiting ? 'Inasubiri / Waiting' : '—'; }, chip: function(r){ return r.waiting ? 'warn' : 'mut'; } }];
    ONROW = d.level && d.canAsk && d.ready !== false ? schRow_ : null;
    S.foot = money(staff.length) + ' wafanyakazi / staff';
    S.tail = schMineCard_(d);
  });
};

function schRow_(r){
  var d = S.sch || {};
  var form = '';
  if (r.waiting) {
    form = '<div class="note warn">Ombi la mfanyakazi huyu tayari linasubiri Hope Admin'
      + (r.waitingMine ? ' (ni lako: lirudishe chini ya "Maombi yangu")' : '') + '. / A request for this staff is already waiting at Hope Admin'
      + (r.waitingMine ? ' (yours: take it back under "My requests")' : '') + '.</div>';
  } else {
    var opts = (d.teams || []).filter(function(t){ return !r.team || String(t.team).toUpperCase() !== String(r.team).toUpperCase(); }).map(function(t){
      return '<option value="' + esc(t.team) + '" data-out="' + (t.out ? '1' : '') + '">' + esc(t.team) + ' · ' + esc(t.zone)
        + (t.out ? ' — nje ya zone yako / outside your zone' : '') + '</option>';
    }).join('');
    form = '<div class="fld"><label for="schKind">Kitendo / Action</label><select id="schKind">'
        + '<option value="move">Hamisha kwenda timu nyingine / Move to another team</option>'
        + '<option value="off">Mtoe kazini (Inactive) / Switch off (Inactive)</option></select></div>'
      + '<div class="fld" id="schToBox"><label for="schTo">Timu mpya / New team</label><select id="schTo">' + opts + '</select>'
        + '<div class="fldnote" id="schToNote"></div></div>'
      + '<div class="fld"><label for="schWhy">Sababu / Reason *</label><textarea id="schWhy" rows="3" maxlength="300" placeholder="Maneno machache / A few words"></textarea></div>'
      + '<button class="btn w" type="button" id="schSend">Tuma ombi kwa Hope Admin / Send the request to Hope Admin</button>'
      + '<div class="note" style="margin-top:8px">Hakuna kinachobadilika hadi Hope Admin akubali. / Nothing changes until Hope Admin says yes.</div>';
  }
  drawer('<h3>' + esc(r.name) + '</h3><div class="sub">' + esc(r.role || '—') + ' · ' + esc(r.zone || '—') + '</div>' + form);
  var kind = document.getElementById('schKind');
  if (!kind) return;
  var sync = function(){
    var move = kind.value === 'move', to = document.getElementById('schTo'), note = document.getElementById('schToNote');
    document.getElementById('schToBox').style.display = move ? '' : 'none';
    var opt = to && to.options[to.selectedIndex];
    if (note) note.textContent = move && opt && opt.getAttribute('data-out')
      ? 'Timu hii iko nje ya zone yako: Hope Admin ataiona kama ombi la nje ya zone. / This team is outside your zone: Hope Admin will see this as an out-of-zone request.' : '';
  };
  kind.onchange = sync;
  document.getElementById('schTo').onchange = sync;
  sync();
  document.getElementById('schSend').onclick = function(){
    var btn = this, move = kind.value === 'move', why = document.getElementById('schWhy').value;
    if (move && !document.getElementById('schTo').value) { toast('Chagua timu mpya. / Choose the new team.', true); return; }
    if (!String(why).replace(/\s+/g, '').length) { toast('Andika sababu fupi. / Write a short reason.', true); return; }
    btn.disabled = true;
    srv('staffChangeAsk', { key: r.id, what: kind.value, team: move ? document.getElementById('schTo').value : '', reason: why })
      .then(function(){ toast('Ombi limetumwa kwa Hope Admin. / The request is sent to Hope Admin.'); closeDrawer(); render({ force: true }); })
      .catch(function(e){ btn.disabled = false; toast('Halikutumwa / NOT sent: ' + String((e && e.message) || e), true); });
  };
}

/** THE PERSON'S OWN REQUESTS, under the list: what they asked, how it stands, what Hope Admin said; a waiting one can be taken back. */
function schMineCard_(d){
  var mine = d.mine || [];
  var body = !mine.length
    ? '<div class="note mut" style="margin-top:8px">Bado hujaomba chochote. / You have not asked for anything yet.</div>'
    : '<div class="scroll"><table class="tbl" style="margin-top:8px"><thead><tr><th>Tarehe / Date</th><th>Mfanyakazi / Staff</th><th>Kitendo / Action</th><th>Hali / State</th><th>Jibu / Answer</th><th></th></tr></thead><tbody>'
      + mine.map(function(r){
          return '<tr><td>' + esc(schAt_(r.created_at)) + '</td><td>' + esc(r.staff_name || '—') + '</td><td>' + esc(schWord_(r)) + schOut_(r) + '</td>'
            + '<td><span class="chip ' + schStatusCls_(r.status) + '">' + esc(schStatusWord_(r.status)) + '</span></td>'
            + '<td>' + esc(r.decision_note || (r.status === 'approved' ? 'Imekubaliwa na ' + (r.decided_by || '—') : '—')) + '</td>'
            + '<td>' + (r.status === 'pending' && d.canAsk ? '<button class="btn sm ghost" type="button" onclick="return schWithdraw_(\'' + esc(r.id) + '\', event)">Rudisha / Take back</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
  return '<div class="card pad" id="schMineCard" style="margin-top:14px"><h3>Maombi yangu / My requests</h3>' + body + '</div>';
}
function schWithdraw_(id, ev){
  if (ev) { ev.stopPropagation(); ev.preventDefault(); }
  if (!confirm('Rudisha ombi hili? / Take this request back?')) return false;
  srv('staffChangeWithdraw', { key: id })
    .then(function(){ toast('Ombi limerudishwa. / The request is taken back.'); render({ force: true }); })
    .catch(function(e){ toast('Halikurudishwa / NOT taken back: ' + String((e && e.message) || e), true); });
  return false;
}

/* THE REQUESTS ON THE HOPE ADMIN TAB: what waits (the oldest first), and the last two months' decisions. Drawn into HEAD, above the onboarding list,
   because a request is a person waiting. A row opens the whole request and, for an approver, the two buttons. */
function hoaChKpi_(ch){
  return ch && ch.ready !== false
    ? kpi('Maombi ya wafanyakazi / Staff requests', money((ch.pending || []).length), 'yanasubiri uamuzi / waiting for a decision', (ch.pending || []).length ? 'warn' : '') : '';
}
function hoaChCard_(ch){
  if (!ch) return '<div class="note bad">⚠ Maombi ya mabadiliko ya wafanyakazi hayakusomeka. / The staff change requests could not be read.</div>';
  if (ch.ready === false) return '<div class="note bad">⚠ ' + esc(ch.note || '') + '</div>';
  var pend = ch.pending || [], done = ch.decided || [];
  var head = '<h3>Maombi ya mabadiliko ya wafanyakazi / Staff change requests</h3>';
  if (!pend.length && !done.length) return '<div class="card pad" id="hoaChCard">' + head + '<div class="note mut">Hakuna maombi bado. / No requests yet.</div></div>';
  var waiting = !pend.length ? '<div class="note mut" style="margin-top:8px">Hakuna ombi linalosubiri. / Nothing is waiting.</div>'
    : '<div class="scroll"><table class="tbl" style="margin-top:8px"><thead><tr><th>Tarehe / Date</th><th>Aliyeomba / Asked by</th><th>Mfanyakazi / Staff</th><th>Kitendo / Action</th><th>Sababu / Reason</th></tr></thead><tbody>'
      + pend.map(function(r){
          return '<tr style="cursor:pointer" onclick="return hoaChOpen_(\'' + esc(r.id) + '\')"><td>' + esc(schAt_(r.created_at)) + '</td>'
            + '<td>' + esc(r.asked_by || '—') + ' · ' + esc(r.asked_role || '—') + '</td>'
            + '<td>' + esc(r.staff_name || '—') + '<div style="font-size:11px;opacity:.7">' + esc(r.staff_role || '—') + '</div></td>'
            + '<td>' + esc(schWord_(r)) + schOut_(r) + '</td><td>' + esc(r.reason || '—') + '</td></tr>';
        }).join('') + '</tbody></table></div>'
      + '<div class="note mut">' + (ch.canDecide ? 'Gusa safu kuona ombi lote na kukubali au kukataa. / Tap a row to see the whole request and approve or decline.'
          : 'Admin au wadhifa uliotajwa kwenye Settings pekee ndio wanaweza kukubali au kukataa. / Only the admin, or a role named in Settings, may approve or decline.') + '</div>';
  var decided = !done.length ? ''
    : '<h4 style="margin:14px 0 4px">Maamuzi ya hivi karibuni / Recent decisions <span class="mut">(siku ' + esc(String(ch.keepDays || 60)) + ' / ' + esc(String(ch.keepDays || 60)) + ' days)</span></h4>'
      + '<div class="scroll"><table class="tbl"><thead><tr><th>Tarehe / Date</th><th>Mfanyakazi / Staff</th><th>Kitendo / Action</th><th>Hali / State</th><th>Na / By</th><th>Maelezo / Note</th></tr></thead><tbody>'
      + done.map(function(r){
          return '<tr><td>' + esc(schAt_(r.decided_at)) + '</td><td>' + esc(r.staff_name || '—') + '</td><td>' + esc(schWord_(r)) + schOut_(r) + '</td>'
            + '<td><span class="chip ' + schStatusCls_(r.status) + '">' + esc(schStatusWord_(r.status)) + '</span></td>'
            + '<td>' + esc(r.decided_by || '—') + '</td><td>' + esc(r.decision_note || '—') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
  return '<div class="card pad" id="hoaChCard" style="margin-bottom:14px">' + head + waiting + decided + '</div>';
}
function hoaChOpen_(id){
  var ch = S.hoaCh || {}, r = (ch.pending || []).filter(function(x){ return x.id === id; })[0];
  if (!r) return false;
  var can = !!ch.canDecide;
  drawer('<h3>Ombi la kubadilisha mfanyakazi / Staff change request</h3>'
    + '<div class="facts">'
      + '<div class="frow"><span>Mfanyakazi / Staff</span><b>' + esc(r.staff_name || '—') + ' (' + esc(r.staff_id) + ')</b></div>'
      + '<div class="frow"><span>Wadhifa na zone sasa / Role and zone now</span><b>' + esc(r.staff_role || '—') + ' · ' + esc(r.staff_zone || '—') + '</b></div>'
      + '<div class="frow"><span>Kitendo / Action</span><b>' + esc(schWord_(r)) + (r.kind === 'move' ? ' (' + esc(r.to_zone || '—') + ')' : '') + '</b></div>'
      + (r.out_of_zone ? '<div class="frow"><span>Zone</span><span class="chip warn">Nje ya zone ya aliyeomba / Out of the asker\'s zone</span></div>' : '')
      + '<div class="frow"><span>Aliyeomba / Asked by</span><b>' + esc(r.asked_by || '—') + ' · ' + esc(r.asked_role || '—') + '</b></div>'
      + '<div class="frow"><span>Tarehe / Date</span><b>' + esc(schAt_(r.created_at)) + '</b></div>'
      + '<div class="frow"><span>Sababu / Reason</span><b>' + esc(r.reason || '—') + '</b></div>'
    + '</div>'
    + (can
        ? '<div class="fld" style="margin-top:12px"><label for="hoaChNote">Maelezo (lazima ukikataa) / Note (needed to decline)</label>'
          + '<textarea id="hoaChNote" rows="3" maxlength="300"></textarea></div>'
          + '<div style="display:flex;gap:8px;margin-top:8px"><button class="btn w good" type="button" id="hoaChYes" style="flex:1">✓ Kubali / Approve</button>'
          + '<button class="btn w danger" type="button" id="hoaChNo" style="flex:1">✕ Kataa / Decline</button></div>'
          + '<div class="note" style="margin-top:8px">Ukikubali, rejista ya HR inabadilika mara moja: '
          + (r.kind === 'off' ? 'anakuwa Inactive.' : 'timu na zone ya cheo vinabadilika.')
          + ' Misimbo ya kuingia na timu za kamisheni hazibadilishwi. / If you approve, the HR registry changes at once: '
          + (r.kind === 'off' ? 'they become Inactive.' : 'the role\'s team and the zone change.')
          + ' Access codes and the commission teams are not touched.</div>'
        : '<div class="note" style="margin-top:10px">Admin au wadhifa uliotajwa kwenye Settings pekee ndio wanaweza kukubali au kukataa. / Only the admin, or a role named in Settings, may approve or decline.</div>'));
  if (can) {
    var decide = function(what){
      var note = document.getElementById('hoaChNote').value;
      if (what === 'decline' && !String(note).replace(/\s+/g, '').length) { toast('Andika sababu ya kukataa. / Write the reason for declining.', true); return; }
      if (what === 'approve' && !confirm('Kubali ombi hili? Rejista ya HR itabadilika mara moja. / Approve this request? The HR registry changes at once.')) return;
      var yes = document.getElementById('hoaChYes'), no = document.getElementById('hoaChNo'); yes.disabled = true; no.disabled = true;
      srv('hopeAdminChangeDecide', { key: id, what: what, note: note })
        .then(function(){
          toast(what === 'approve' ? 'Imekubaliwa: rejista imebadilika. / Approved: the registry is changed.' : 'Imekataliwa. / Declined.');
          closeDrawer(); render({ force: true });
        })
        .catch(function(e){ yes.disabled = false; no.disabled = false; toast('Haikuhifadhiwa / NOT saved: ' + String((e && e.message) || e), true); });
    };
    document.getElementById('hoaChYes').onclick = function(){ decide('approve'); };
    document.getElementById('hoaChNo').onclick = function(){ decide('decline'); };
  }
  return false;
}
