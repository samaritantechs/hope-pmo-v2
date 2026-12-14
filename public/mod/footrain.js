/* footrain -- the field officer's own "Mafunzo / Training and Feedback" screen inside HOPE Calls (handbook Part 227, db/RUN-ME-110). A
   plain ES5 script, no build step: fetched as /mod/footrain.js?v=CALL_BUILD the first time an officer opens the Mafunzo tab, and never
   before. Bump `var CALL_BUILD` in public/call.html whenever this file changes.

     "new 'Training and Feedback' tab for FOs + a separate 'FO Feedbacks' tab." -- the owner, 12 Dec 2026, the tasking, item 5.

   WHAT IT IS. Two things on one screen: the short training notes management has posted (api_callFoTraining, read-only, the newest first),
   and a small form to send something back (api_callFoFeedbackAdd: a fixed category, a message, and, where the officer tapped one, which
   training note it was about). THIS FILE decides nothing: the categories are the server's own answer (FO_FEEDBACK_CATEGORIES,
   api/_lib/fo-feedback.js), never typed here twice, and every refusal is shown as it comes.

   WHAT IT COSTS (CLAUDE.md section 1). Nothing on sync, boot, the bell or any list: both requests are made only when an officer opens
   this screen (the training read) or presses Send (the feedback write). A table not yet switched on (db/RUN-ME-110 not run) answers an
   empty list or { ok:true, stored:false, pending:'MIGRATION' }, never a thrown error -- the screen says so and the rest keeps working.

   The page this file runs in provides: srv, esc, toast, $ and document. It adds one global, window.FT. */
(function () {
  'use strict';
  var FT = window.FT = {};
  var ST = { cats: [], chosen: null };

  function noteHtml_(n) {
    return '<div class="card" style="margin-bottom:10px"><div class="card-h" style="font-size:14px">' + esc(n.title) + '</div>'
      + '<div style="padding:10px 14px;white-space:pre-wrap;font-size:13.5px;line-height:1.4">' + esc(n.body) + '</div>'
      + '<div style="padding:0 14px 10px"><button type="button" class="btn sm ghost" data-ft-about="' + esc(n.id) + '">Toa maoni kuhusu hili / Give feedback on this</button></div></div>';
  }
  function formHtml_(cats) {
    var opts = cats.map(function(c){ return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
    return '<div class="card" id="ftFormCard"><div class="card-h" style="font-size:14px">Maoni yako / Your feedback</div>'
      + '<div style="padding:10px 14px">'
      + '<div id="ftAboutNote" class="hide" style="font-size:12.5px;color:var(--mut);margin-bottom:8px">Kuhusu / About: <b id="ftAboutTitle"></b> <a href="#" id="ftAboutClear">(ondoa / clear)</a></div>'
      + '<div class="fld"><label>Aina / Category</label><select id="ftCategory">' + opts + '</select></div>'
      + '<div class="fld"><label>Ujumbe / Message</label><textarea id="ftMessage" rows="4" maxlength="2000" placeholder="Andika hapa… / Type here…"></textarea></div>'
      + '<button type="button" class="btn w" id="ftSend" style="min-height:46px">Tuma / Send</button>'
      + '</div></div>';
  }
  function wireForm_() {
    var clr = document.getElementById('ftAboutClear');
    if (clr) clr.onclick = function(e){ e.preventDefault(); ST.chosen = null; updateAbout_(); };
    var send = document.getElementById('ftSend');
    if (send) send.onclick = send_;
    var abouts = document.querySelectorAll('[data-ft-about]');
    for (var i = 0; i < abouts.length; i++) {
      (function(btn){ btn.onclick = function(){ chooseAbout_(btn.getAttribute('data-ft-about')); }; })(abouts[i]);
    }
  }
  function chooseAbout_(id) {
    ST.chosen = { id: id, title: (ST.rows.filter(function(r){ return String(r.id) === String(id); })[0] || {}).title || id };
    updateAbout_();
    var card = document.getElementById('ftFormCard');
    if (card && card.scrollIntoView) card.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  function updateAbout_() {
    var wrap = document.getElementById('ftAboutNote'), t = document.getElementById('ftAboutTitle');
    if (!wrap || !t) return;
    if (ST.chosen) { t.textContent = ST.chosen.title; wrap.classList.remove('hide'); } else { wrap.classList.add('hide'); }
  }
  function send_() {
    var msg = (document.getElementById('ftMessage') || {}).value;
    var cat = (document.getElementById('ftCategory') || {}).value;
    if (!String(msg || '').trim()) { toast('Andika ujumbe. / Type a message.', true); return; }
    var btn = document.getElementById('ftSend');
    if (btn) btn.disabled = true;
    srv('api_callFoFeedbackAdd', ST.dev, { category: cat, message: msg, trainingId: ST.chosen && ST.chosen.id }).then(function(d){
      if (btn) btn.disabled = false;
      if (d && d.pending === 'MIGRATION') { toast('Skrini hii bado haijawashwa kikamilifu. / This screen is not fully switched on yet.', true); return; }
      var m = document.getElementById('ftMessage'); if (m) m.value = '';
      ST.chosen = null; updateAbout_();
      toast('Asante, maoni yamepokelewa. / Thank you, your feedback was received.');
    }).catch(function(e){
      if (btn) btn.disabled = false;
      toast('Haikutumwa / NOT sent: ' + String((e && e.message) || e), true);
    });
  }

  /** FT.open(container, dev) -- draws the whole screen into `container` from one fetch of api_callFoTraining. */
  FT.open = function (container, dev) {
    ST.dev = dev;
    return srv('api_callFoTraining', dev).then(function (d) {
      ST.rows = d.rows || [];
      ST.cats = d.categories || [];
      var list = ST.rows.length ? ST.rows.map(noteHtml_).join('')
        : '<div class="note" style="margin-bottom:10px">Hakuna somo la mafunzo kwa sasa. / No training notes right now.</div>';
      var topNote = d.switchedOn === false
        ? '<div class="note" style="margin-bottom:10px">Mafunzo bado hayajawekwa na ofisi. / Training has not been posted by the office yet.</div>' : '';
      container.innerHTML = '<div style="padding:12px">' + topNote + list + formHtml_(ST.cats) + '</div>';
      wireForm_();
    });
  };
})();
