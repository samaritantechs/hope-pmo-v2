/* fofeedback -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the
   first time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it was inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/fofeedback.js?v=BUILD. */

/* =====================================================================================
   FO FEEDBACKS -- the leadership side of the field officer's "Training and Feedback" screen
   (handbook Part 227, db/RUN-ME-110). The owner, 12 Dec 2026, the tasking, item 5:

     "new 'Training and Feedback' tab for FOs + a separate 'FO Feedbacks' tab."

   The FO-facing half (reading training notes, sending feedback back) lives inside HOPE Calls,
   under its own "Mafunzo / Training" tab there (public/mod/footrain.js) -- every field officer
   uses that app, never this one. THIS tab is leadership's: a team-scoped register of what
   officers sent back (foFeedbackReport, open to any holder of fofeedback), marking one read
   (foFeedbackMarkRead), and the training notes themselves -- posted ADMIN ONLY, because a note
   saved here reaches every field officer in the company the moment it is saved, which is a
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
