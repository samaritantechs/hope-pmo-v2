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
  return srv('hopeAdminList', {}).then(function(d){
    S.hoa = d;
    var rows = d.rows || [];
    var blocked = rows.filter(function(r){ return r.state === 'blocked'; });
    var grace = rows.filter(function(r){ return r.state === 'grace'; });
    var complete = rows.filter(function(r){ return r.state === 'complete'; });
    HEAD = '<div class="kpis">'
      + kpi('Viongozi / Leaders', money(rows.length), 'tangu / since ' + esc(d.onboardingStarts))
      + kpi('Wamezuiwa / Blocked', money(blocked.length), 'malazi hayatolewi / Accommodation withheld', blocked.length ? 'bad' : '')
      + kpi('Bado kwenye neema / In grace', money(grace.length), 'wiki mbili za Jumatatu / two-Monday grace', grace.length ? 'warn' : '')
      + kpi('Wamekamilisha / Complete', money(complete.length), 'hati + mafunzo / letter + training')
      + '</div>'
      + (d.ready === false ? '<div class="note bad">⚠ ' + esc(d.note) + '</div>' : '');
    S.rows = rows;
    S.cols = [col('role', 'Wadhifa / Role'), col('name', 'Jina / Name'), col('teams', 'Timu / Teams'),
      { key: 'state', label: 'Hali / State', kind: 'chip', get: function(r){ return hoaStateWord_(r.state); }, chip: function(r){ return hoaStateCls_(r.state); } },
      { key: 'startDay', label: 'Alianza / Started', get: function(r){ return r.startDay || '—'; } },
      { key: 'deadline', label: 'Mwisho wa neema / Grace ends', get: function(r){ return r.state === 'exempt' ? '—' : (r.deadline || '—'); } },
      { key: 'letterPresent', label: 'Hati / Letter', kind: 'chip', get: function(r){ return r.letterPresent ? 'Ndiyo / Yes' : 'Hapana / No'; }, chip: function(r){ return r.letterPresent ? 'ok' : 'mut'; } },
      { key: 'trained', label: 'Mafunzo / Training', kind: 'chip', get: function(r){ return r.trained ? 'Yamekamilika / Confirmed' : 'Hayajathibitishwa / Not yet'; }, chip: function(r){ return r.trained ? 'ok' : 'mut'; } }];
    ONROW = hoaRow_;
    S.foot = money(rows.length) + ' viongozi / leaders · ' + money(blocked.length) + ' wamezuiwa / blocked'
      + ' · gusa safu kupakia hati au kuthibitisha mafunzo / tap a row to upload the letter or confirm training';
    // The leaderboard (item 20) under the onboarding list, starting on this week fresh every time the tab opens: drawn as
    // "loading" until hoaLbLoad_'s own fetch resolves and replaces it; its own ticket (bumped inside hoaLbLoad_) keeps a
    // stale fetch from an earlier visit to this tab from ever painting over this one.
    HOA_LB_.week = null; HOA_LB_.thisWeek = null;
    S.tail = '<div class="card" id="hoaLbCard" style="margin-top:14px"><h3>Top 50 Maafisa wa Shambani / Top 50 Field Officers</h3>'
      + '<div class="note mut">Inapakia... / Loading...</div></div>';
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
var HOA_LB_ = { ticket: 0, week: null };

function hoaLbLoad_(weekOf){
  var my = ++HOA_LB_.ticket;
  return srv('hopeAdminLeaderboard', weekOf ? { weekOf: weekOf } : {}).then(function(d){
    if (my !== HOA_LB_.ticket) return;     // a newer press already asked for a different week
    HOA_LB_.week = d.weekOf || weekOf || null;
    HOA_LB_.thisWeek = d.thisWeek || null;
    BOARDS.hoaLbX = hoaLbBoard_(d);
    var host = document.getElementById('hoaLbCard');
    if (host) host.outerHTML = hoaLbCard_(d);
  });
}
function hoaLbBoard_(d){
  return { title: 'Top 50 maafisa wa shambani — wiki ya / Top 50 field officers — week of ' + (d.weekOf || '') + ' hadi / to ' + (d.weekEnd || ''),
    rows: (d.rows || []).map(function(r, i){ return { rank: i + 1, name: r.name, role: r.role || '—', reach: r.reach, dials: r.dials, talk: fmtDur(r.talk) }; }),
    cols: [col('rank', '#'), col('name', 'Jina / Name'), col('role', 'Wadhifa / Role'),
      { key: 'reach', label: 'Waliofikiwa / Reach', kind: 'money' }, { key: 'dials', label: 'Simu zote / Dials', kind: 'money' },
      col('talk', 'Muda wa maongezi / Portfolio talk')] };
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
    body = '<div class="note mut" style="margin-top:8px">Hakuna afisa aliyefika kwa mteja wa portfolio wiki hiyo. / No officer reached a portfolio customer that week.</div>';
  } else {
    body = '<table class="tbl" style="margin-top:8px"><thead><tr><th>#</th><th>Jina / Name</th><th>Wadhifa / Role</th>'
      + '<th>Waliofikiwa / Reach</th><th>Simu zote / Dials</th><th>Muda wa maongezi / Portfolio talk</th></tr></thead><tbody>'
      + d.rows.map(function(r, i){
          return '<tr><td>' + (i + 1) + '</td><td>' + esc(r.name) + '</td><td>' + esc(r.role || '—') + '</td>'
            + '<td>' + money(r.reach) + '</td><td>' + money(r.dials) + '</td><td>' + esc(fmtDur(r.talk)) + '</td></tr>';
        }).join('') + '</tbody></table>'
      + (d.cut ? '<div class="note mut">Orodha imekatwa kwenye 50 ya kwanza, kati ya ' + money(d.total) + ' walioonekana. / Cut to the top 50, out of ' + money(d.total) + ' seen.</div>' : '');
  }
  return '<div class="card" id="hoaLbCard" style="margin-top:14px"><h3>Top 50 Maafisa wa Shambani / Top 50 Field Officers</h3>' + head + body + '</div>';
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
