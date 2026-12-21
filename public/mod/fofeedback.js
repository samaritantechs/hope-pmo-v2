/* fofeedback -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the
   first time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it was inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/fofeedback.js?v=BUILD. */

/* =====================================================================================
   FO FEEDBACKS -- the leadership side of the field officer's "Training and Feedback" screen
   (handbook Part 227, db/RUN-ME-110). The owner, 12 Dec 2026, the tasking, item 5:

     "new 'Training and Feedback' tab for FOs + a separate 'FO Feedbacks' tab."

   The FO-facing half (reading training notes, sending feedback back) was a tab of HOPE Calls
   until handbook Part 254: it is the Training tab of the system now (VIEWS.footrain, at the foot
   of this file), granted by role like every other screen -- a team code signs in as FIELD OFFICER
   and sees it when Roles & access ticks it there. THIS tab is leadership's: a team-scoped register
   of what officers sent back (foFeedbackReport, open to any holder of fofeedback), marking one
   read (foFeedbackMarkRead), and the training notes themselves -- posted ADMIN ONLY, because a
   note saved here reaches every field officer in the company the moment it is saved, which is a
   wider reach than the register's own.

   Server side: foFeedbackReport / foFeedbackMarkRead / foTrainingAdminList / foTrainingSave,
   all in api/_lib/portal-core.js; the fixed category words and the table-missing test in
   api/_lib/fo-feedback.js (the one shared definition neither door writes twice). */

function fofStatusCls_(s){ return s === 'Read' ? 'mut' : 'warn'; }
function fofStatusWord_(s){ return s === 'Read' ? 'Imesomwa / Read' : 'Mpya / New'; }

VIEWS.fofeedback = function(){
  var canWrite = allowed('settings');
  return Promise.all([srv('foFeedbackReport', {}), canWrite ? srv('foTrainingAdminList', {}) : Promise.resolve(null)]).then(function(res){
    var d = res[0], t = res[1];
    S.fof = d; S.fofTraining = t;
    var rows = d.rows || [];
    HEAD = '<div class="kpis">'
      + kpi('Maoni / Feedback', money(rows.length), d.from + ' → ' + d.to)
      + kpi('Mapya / New', money(d.unread), 'bado hayajasomwa / not read yet', d.unread ? 'warn' : '')
      + '</div>'
      + (d.switchedOn === false ? '<div class="note bad">⚠ ' + esc(d.note) + '</div>' : '');
    S.rows = rows;
    S.cols = [col('team', 'Timu / Team'), col('officer_name', 'Afisa / Officer'), col('category', 'Aina / Category'),
      { key: 'message', label: 'Ujumbe / Message', get: function(r){ return (r.message || '').length > 60 ? r.message.slice(0, 60) + '…' : (r.message || ''); } },
      { key: 'status', label: 'Hali / Status', kind: 'chip', get: function(r){ return fofStatusWord_(r.status); }, chip: function(r){ return fofStatusCls_(r.status); } },
      { key: 'created_at', label: 'Tarehe / Date', get: function(r){ return String(r.created_at || '').slice(0, 10); } }];
    ONROW = fofRow_;
    S.tail = canWrite ? fofTrainingPanel_(t) : '';
    S.foot = money(rows.length) + ' maoni / feedback · ' + money(d.unread) + ' mapya / new';
  });
};

function fofRow_(r){
  drawer('<h3>' + esc(r.officer_name) + '</h3><div class="sub">' + esc(r.team || '—') + ' · ' + esc(String(r.created_at || '').slice(0, 16).replace('T', ' ')) + '</div>'
    + '<div class="facts">'
      + '<div class="frow"><span>Aina / Category</span><b>' + esc(r.category || '—') + '</b></div>'
      + '<div class="frow"><span>Hali / Status</span><span class="chip ' + fofStatusCls_(r.status) + '">' + esc(fofStatusWord_(r.status)) + '</span></div>'
      + (r.status === 'Read' ? '<div class="frow"><span>Alisoma / Read by</span><b>' + esc(r.ack_by || '—') + '</b></div>' : '')
    + '</div>'
    + '<div class="fld" style="margin-top:10px"><label>Ujumbe / Message</label><div class="note" style="white-space:pre-wrap">' + esc(r.message || '') + '</div></div>'
    + (r.status !== 'Read' ? '<button class="btn w" type="button" id="fofMarkRead" style="margin-top:12px">Weka kama imesomwa / Mark as read</button>' : ''));
  var mr = document.getElementById('fofMarkRead');
  if (mr) mr.onclick = function(){ fofMarkRead_(r); };
}
function fofMarkRead_(r){
  srv('foFeedbackMarkRead', { id: r.id }).then(function(){
    toast('Imewekwa kama imesomwa. / Marked as read.');
    closeDrawer(); render({ force: true });
  }).catch(function(e){ toast('Haikuhifadhiwa / NOT saved: ' + String((e && e.message) || e), true); });
}

/* THE ADMIN'S OWN TRAINING-NOTE EDITOR, under the register (S.tail, the same hook dedRatesPanel_
   and accomBenchPanel_ already use for an admin-only card below a leadership list). */
function fofTrainingPanel_(t){
  if (!t) return '';
  var rows = t.rows || [];
  var body = rows.length
    ? '<div class="scroll"><table><thead><tr><th>Kichwa / Title</th><th>Hali / State</th><th></th></tr></thead><tbody>'
      + rows.map(function(n){
          return '<tr><td>' + esc(n.title) + '</td><td><span class="chip ' + (n.is_on ? 'ok' : 'mut') + '">' + (n.is_on ? 'Inaonekana / Visible' : 'Imefichwa / Hidden') + '</span></td>'
            + '<td><button class="btn sm ghost" type="button" data-fof-edit="' + esc(n.id) + '">Hariri / Edit</button></td></tr>';
        }).join('')
      + '</tbody></table></div>'
    : '<div class="sub">Hakuna somo la mafunzo bado. / No training notes yet.</div>';
  return '<div class="card" id="fofTrainingCard"><div class="card-h">Mafunzo ya maafisa / Officer training notes<span class="sub">admin pekee / admin only</span></div>'
    + '<div style="padding:12px 14px">'
    + (t.switchedOn === false ? '<div class="note bad">⚠ ' + esc(t.note) + '</div>' : '')
    + body
    + '<button class="btn" type="button" id="fofTrainingAdd" style="margin-top:10px">+ Ongeza somo / Add a note</button>'
    + '</div></div>';
}
function fofTrainingForm_(id){
  var n = id ? (((S.fofTraining || {}).rows || []).filter(function(r){ return String(r.id) === String(id); })[0] || {}) : {};
  drawer('<h3>' + (id ? 'Hariri somo / Edit the note' : 'Somo jipya la mafunzo / A new training note') + '</h3>'
    + '<div class="facts">'
      + '<div class="fld"><label>Kichwa / Title</label><input id="fofTitle" maxlength="160" value="' + esc(n.title || '') + '"></div>'
      + '<div class="fld"><label>Maelezo / Body</label><textarea id="fofBody" rows="6" maxlength="4000">' + esc(n.body || '') + '</textarea></div>'
      + '<label class="chk"><input id="fofOn" type="checkbox"' + (id && n.is_on === false ? '' : ' checked') + '> Inaonekana kwa maafisa / Visible to officers</label>'
    + '</div>'
    + '<button class="btn w" type="button" id="fofTrainingSave" style="margin-top:12px">Hifadhi / Save</button>');
  var sv = document.getElementById('fofTrainingSave');
  if (sv) sv.onclick = function(){ fofTrainingSave_(id); };
}
function fofTrainingSave_(id){
  var title = ($('#fofTitle') || {}).value, body = ($('#fofBody') || {}).value, isOn = !!($('#fofOn') || {}).checked;
  if (!String(title || '').trim() || !String(body || '').trim()) { toast('Kichwa na maelezo vinahitajika. / A title and a body are required.', true); return; }
  srv('foTrainingSave', { id: id || undefined, title: title, body: body, isOn: isOn }).then(function(){
    toast('Imehifadhiwa. / Saved.');
    closeDrawer(); render({ force: true });
  }).catch(function(e){ toast('Haikuhifadhiwa / NOT saved: ' + String((e && e.message) || e), true); });
}

/* =====================================================================================
   TRAINING -- the field officer's own screen, in the system (handbook Part 254).

     "The new mafunzo column at calls interface rename it to training, and infact its reducing
      work intensity - first just take it as navigation into the system not on the calling
      interface" -- the owner, 19 Dec 2026.

   Two things on one screen: the short training notes management has posted (foTraining, newest
   first), and a small form to send something back (foFeedbackSend: a fixed category, a message,
   and, where the officer tapped one, which note it was about). THIS CODE DECIDES NOTHING: the
   categories, the limits, who the sender is and what is refused all come from the server (the
   sender is the registered handset, never what is typed here), and every refusal is shown as it
   comes. Every button is an inline handler: a repaint of the screen cannot lose it. */
function ftnNoteHtml_(n){
  return '<div class="card" style="margin-bottom:10px"><div class="card-h" style="font-size:14px">' + esc(n.title) + '</div>'
    + '<div style="padding:10px 14px;white-space:pre-wrap;font-size:13.5px;line-height:1.4">' + esc(n.body) + '</div>'
    + '<div style="padding:0 14px 10px"><button type="button" class="btn sm ghost" onclick="ftnAbout_(' + esc(JSON.stringify(String(n.id))) + ')">Toa maoni kuhusu hili / Give feedback on this</button></div></div>';
}
function ftnFormHtml_(d){
  if (!d.canSend) {
    return '<div class="note">' + esc(d.sendNote || '') + '</div>';
  }
  var opts = (d.categories || []).map(function(c){ return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
  return '<div class="card" id="ftnFormCard"><div class="card-h" style="font-size:14px">Maoni yako / Your feedback'
    + (d.who ? '<span class="sub">' + esc(d.who.name) + (d.who.team ? ' · ' + esc(d.who.team) : '') + '</span>' : '') + '</div>'
    + '<div style="padding:10px 14px">'
    + '<div id="ftnAbout" class="hide" style="font-size:12.5px;color:var(--mut);margin-bottom:8px">Kuhusu / About: <b id="ftnAboutTitle"></b> <a href="#" onclick="ftnAbout_(null);return false">(ondoa / clear)</a></div>'
    + '<div class="fld"><label>Aina / Category</label><select id="ftnCategory">' + opts + '</select></div>'
    + '<div class="fld"><label>Ujumbe / Message</label><textarea id="ftnMessage" rows="4" maxlength="2000" placeholder="Andika hapa… / Type here…"></textarea></div>'
    + '<button type="button" class="btn w" id="ftnSend" onclick="ftnSend_()" style="min-height:46px">Tuma / Send</button>'
    + '</div></div>';
}
VIEWS.footrain = function(){
  // dev: the device id HOPE Calls registered (hcDevice_): the server reads WHO is sending off it and nothing else (handbook Part 254).
  return srv('foTraining', { dev: hcDevice_() }).then(function(d){
    S.ftn = { d: d, chosen: null };
    var rows = d.rows || [];
    HEAD = (d.switchedOn === false
        ? '<div class="note" style="margin-bottom:10px">Mafunzo bado hayajawekwa na ofisi. / Training has not been posted by the office yet.</div>'
          + (allowed('settings') && d.note ? '<div class="note bad" style="margin-bottom:10px">⚠ ' + esc(d.note) + '</div>' : '') : '')
      + (rows.length ? rows.map(ftnNoteHtml_).join('')
          : (d.switchedOn === false ? '' : '<div class="note" style="margin-bottom:10px">Hakuna somo la mafunzo kwa sasa. / No training notes right now.</div>'))
      + ftnFormHtml_(d);
    S.rows = []; S.cols = []; ONROW = null; S.tail = ''; S.foot = '';
  });
};
function ftnAbout_(id){
  S.ftn = S.ftn || { d: {}, chosen: null };
  var d = S.ftn.d || {}, n = null;
  if (id != null) n = (d.rows || []).filter(function(r){ return String(r.id) === String(id); })[0] || null;
  S.ftn.chosen = n ? { id: String(n.id), title: n.title } : null;
  var wrap = document.getElementById('ftnAbout'), t = document.getElementById('ftnAboutTitle');
  if (wrap && t) { t.textContent = S.ftn.chosen ? S.ftn.chosen.title : ''; wrap.classList.toggle('hide', !S.ftn.chosen); }
  var card = document.getElementById('ftnFormCard');
  if (n && card && card.scrollIntoView) card.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
function ftnSend_(){
  var m = document.getElementById('ftnMessage'), c = document.getElementById('ftnCategory'), b = document.getElementById('ftnSend');
  var msg = m ? m.value : '';
  if (!String(msg || '').trim()) { toast('Andika ujumbe. / Type a message.', true); return; }
  if (b) b.disabled = true;
  var ch = S.ftn && S.ftn.chosen;
  srv('foFeedbackSend', { dev: hcDevice_(), category: c ? c.value : '', message: msg, trainingId: ch ? ch.id : undefined }).then(function(r){
    if (b) b.disabled = false;
    if (r && r.pending === 'MIGRATION') { toast('Skrini hii bado haijawashwa kikamilifu. / This screen is not fully switched on yet.', true); return; }
    var mm = document.getElementById('ftnMessage'); if (mm) mm.value = '';
    ftnAbout_(null);
    toast('Asante, maoni yamepokelewa. / Thank you, your feedback was received.');
  }).catch(function(e){
    if (b) b.disabled = false;
    toast('Haikutumwa / NOT sent: ' + String((e && e.message) || e), true);
  });
}
