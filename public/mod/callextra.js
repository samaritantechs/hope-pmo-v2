/* callextra -- the Extra followup checklist on the phone's customer sheet (handbook Part 180 and its addendum 1). A plain ES5 script, no build step: HOPE Calls fetches it as
   /mod/callextra.js?v=CALL_BUILD, the first time a sheet whose row wears the circled 18 is opened, a moment after that sheet is drawn, and never before (nothing in the app waits for it, and a
   phone that cannot fetch it says so on the card, with a button to try again). Bump `var CALL_BUILD` in public/call.html whenever this file changes.

     "Why 18+ has no extra followup" -- the owner, 30 Nov 2026, with the phone's sheet of a customer who wears the circled 18
     "We shouldnt have the funga and fungua for extra followup checklist : just drop it auto" -- the owner, the same day

   COMMENTS ARE ONLY ADDED TO (29 Dec 2026): stored words are shown to read; the box sends `add`.

   WHAT IT IS. The same checklist the portal's defaulter card gives everybody (public/mod/extra.js): seven things that may be true of the customer, in the owner's order and words, a comment, and up
   to five papers. The customer stays on every list and is followed up as before: the checklist is a place to write down what is found out. THIS FILE decides nothing. It asks the call door for the
   checklist (api_callExtraCase), saves it (api_callExtraSave), adds a paper (api_callExtraFileAdd), opens one (api_callExtraFile) and takes one off (api_callExtraFileRemove), and draws what they answer:
   the seven reasons and the limits come FROM THE ANSWER (never typed here), whether the customer has a checklist and whether it is locked is the server's word, and so is every refusal, which is
   shown as it comes. Everything a person typed is drawn as TEXT.

   FOR A HANDSET. A tap target is at least 44 pixels high; the card fills in by itself and the sheet's own follow-up form stays where it was; a photo is shrunk in the page to a JPEG that fits the
   limit (the server decides by the bytes, never by the name); a paper that was sent and whose answer was lost is sent again with the SAME id, so it is saved once; a photo opens on the sheet itself
   and a PDF is handed to the Downloads folder by the app (HopeCalls.saveBase64) or downloaded by the browser; taking a paper off is two taps (a WebView may not show a question box at all).
   Whatever the officer is doing, an answer that arrives after the sheet has moved on to another customer is dropped.

   The page this file runs in provides: srv, DEV, esc, toast, S (S.curRef: the customer whose sheet is open), $ and document. It adds one global, window.HX. */
(function () {
  'use strict';
  var HX = window.HX = {};
  var ST = { box: null, ref: null, d: null, busy: false, arm: null, armTimer: null, tok: 0 };
  var NOTE_ = 'font-size:12px;color:var(--mut);line-height:1.45';
  var FIRST_OPEN_FAIL_ = 'Imeshindikana kufungua sehemu hii. / Could not open this section.';

  function say_(e) { return String((e && e.message) || e || ''); }
  function kb_(bytes) { return Math.max(1, Math.round((Number(bytes) || 0) / 1024)) + ' KB'; }

  /* ------------------------------------------------------------------ the styles: this card's own, added once, with the first card */
  function css_() {
    if (document.getElementById('hxCss')) return;
    var s = document.createElement('style');
    s.id = 'hxCss';
    s.appendChild(document.createTextNode(
      '#hxBox .hxrow{display:flex;align-items:center;gap:12px;min-height:44px;padding:6px 2px;border-bottom:1px solid var(--line);font-size:13.5px;line-height:1.35}' +
      '#hxBox .hxrow input{width:22px;height:22px;flex:0 0 auto;margin:0}' +
      '#hxBox .hxrow:last-of-type{border-bottom:0}' +
      '#hxBox .hxcm{display:block;width:100%;box-sizing:border-box;padding:12px 14px;border:1.5px solid var(--line);border-radius:11px;font:inherit;color:var(--ink);background:#fff}' +
      '#hxBox .hxcm:focus{outline:none;border-color:var(--b500);box-shadow:0 0 0 3px var(--b100)}' +
      '#hxBox .hxsaid{white-space:pre-wrap;overflow-wrap:anywhere;padding:10px;border:1.5px solid var(--line);border-radius:11px;background:var(--bg)}' +
      '#hxBox .hxsave{display:flex;align-items:center;gap:10px;margin-top:10px;flex-wrap:wrap}' +
      '#hxBox .hxsave .btn{width:auto;padding:12px 22px;min-height:46px}' +
      '#hxBox .hxdirty{font-size:12px;font-weight:700;color:var(--warn)}' +
      '#hxBox .hxfile{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:8px 0;border-bottom:1px solid var(--line);font-size:12.5px}' +
      '#hxBox .hxfile .hxname{flex:1 1 140px;min-width:0;overflow-wrap:anywhere}' +
      '#hxBox .hxbtn{width:auto;padding:9px 12px;font-size:13px;min-height:44px}' +
      '#hxBox .hxbtn.hxarmed{background:var(--badbg);color:var(--bad);border-color:var(--badline)}' +
      '#hxBox .hxadd{margin-top:8px;width:100%;box-sizing:border-box;cursor:pointer}' +
      '#hxBox .hxadd.off{opacity:.55;pointer-events:none}' +
      '#hxBox .hxview{margin-top:8px}' +
      '#hxBox .hxview img{display:block;max-width:100%;height:auto;border-radius:10px;border:1px solid var(--line)}' +
      '#hxBox .hxlock{margin:8px 0;padding:8px 10px;border-radius:10px;background:var(--warnbg);border:1px solid var(--warnline);color:var(--warn);font-size:12.5px;line-height:1.45}'
    ));
    document.head.appendChild(s);
  }

  /* ------------------------------------------------------------------ the pieces (pure: a string from an answer, so a test can read them) */
  function filesHtml_(files, edit) {
    var out = '';
    for (var i = 0; i < (files || []).length; i++) {
      var f = files[i];
      out += '<div class="hxfile"><span class="hxname">' + esc(f.name) + ' <span style="color:var(--mut)">\u00B7 ' + kb_(f.bytes) + (f.uploaded_by ? ' \u00B7 ' + esc(f.uploaded_by) : '') + '</span></span>' +
        '<button type="button" class="btn btn-ghost hxbtn" data-hx-open="' + esc(f.id) + '">Fungua / Open</button>' +
        (edit ? '<button type="button" class="btn btn-ghost hxbtn" data-hx-drop="' + esc(f.id) + '">Ondoa / Remove</button>' : '') + '</div>';
    }
    return out || '<div style="' + NOTE_ + ';padding:6px 0">Hakuna faili bado. / No papers yet.</div>';
  }
  /** ONE definition of whether this checklist may be changed: the server says canEdit, and a locked one is never editable whatever else the answer says (a contradictory answer must still read locked). */
  function editable_(d) { return !!(d && d.canEdit) && !d.locked; }
  /** The body of the card for one answer of api_callExtraCase / api_callExtraSave. */
  function sectionHtml_(d) {
    var row = d.row || {}, edit = editable_(d), have = row.reasons || [], lim = d.limits || { files: 5, bytes: 614400, comment: 4000 };
    var i, rows = '';
    for (i = 0; i < (d.reasons || []).length; i++) {
      var rs = d.reasons[i];
      rows += '<label class="hxrow"><input type="checkbox" class="hxcb" data-n="' + esc(rs.n) + '"' + (have.indexOf(rs.n) >= 0 ? ' checked' : '') + (edit ? '' : ' disabled') + '> ' +
        '<span><b>' + esc(rs.n) + '</b> \u00B7 ' + esc(rs.sw) + ' / ' + esc(rs.en) + '</span></label>';
    }
    var said = String(row.comment || '');
    return (d.onFile === false ? '<div style="margin-top:6px"><span class="chip mut">AMEONDOKA KWENYE FAILI / LEFT THE FILE</span></div>' : '') +
      (d.locked ? '<div class="hxlock">' + esc(d.lockedNote || 'Alama zimefungwa kwa sasa; endelea kumfuatilia mteja kama kawaida. / The ticks are locked for now; keep following the customer up as usual.') + '</div>' : '') +
      '<div style="margin-top:6px">' + rows + '</div>' +
      (said ? '<div class="fld" style="margin-top:12px"><label>Maoni yaliyopo / Comments so far</label><div id="hxSaid" class="hxsaid">' + esc(said) + '</div></div>' : '') +
      (edit ? '<div class="fld" style="margin-top:12px"><label>Ongeza maoni / Add a comment</label>' +
        '<textarea id="hxComment" class="hxcm" rows="3" maxlength="' + esc(lim.comment || 4000) + '"></textarea>' +
        '<div style="' + NOTE_ + ';margin-top:4px">Maoni hayafutwi: unaongeza tu. / Comments are never removed: you only add.</div></div>' : '') +
      (edit ? '<div class="hxsave"><button type="button" class="btn btn-pri" id="hxSave">Hifadhi / Save</button><span class="hxdirty hide" id="hxDirty">Bado hujahifadhi / Not saved yet</span></div>' : '') +
      '<div style="margin-top:14px"><b style="font-size:13px">Viambatisho / Papers</b><div id="hxFiles">' + filesHtml_(d.files, edit) + '</div>' +
      (edit ? '<div style="' + NOTE_ + ';margin-top:4px">Hadi faili ' + esc(lim.files) + ', ' + Math.round((lim.bytes || 614400) / 1024) + ' KB kila moja (picha hupunguzwa zenyewe) / up to ' + esc(lim.files) + ' files, ' +
        Math.round((lim.bytes || 614400) / 1024) + ' KB each (photos are shrunk for you)</div>' +
        '<label class="btn btn-ghost hxadd" id="hxAdd">+ Ongeza picha au PDF / Add a photo or PDF<input type="file" id="hxFile" accept="image/jpeg,image/png,application/pdf,image/*" style="display:none"></label>' : '') +
      '<div id="hxView"></div></div>' +
      (row.marked_by ? '<div style="margin-top:10px;' + NOTE_ + '">Aliyeweka / Marked by ' + esc(row.marked_by) + (row.marked_at ? ' \u00B7 ' + esc(String(row.marked_at).slice(0, 10)) : '') +
        (row.updated_by && row.updated_at ? ' \u00B7 mwisho / last ' + esc(row.updated_by) + ' ' + esc(String(row.updated_at).slice(0, 10)) : '') + '</div>' : '');
  }
  HX.sectionHtml = sectionHtml_;
  HX.filesHtml = filesHtml_;

  /* ------------------------------------------------------------------ the open card */
  function live_() { return !!(ST.box && document.body && document.body.contains(ST.box) && ST.ref && String(S.curRef) === String(ST.ref)); }
  /** The card a request was made for is still the card on screen (a new open of the card, for this customer or another, takes a new token; an answer for an older one is dropped whole). */
  function mine_(tok) { return tok === ST.tok && live_(); }
  function body_() { return ST.box ? ST.box.querySelector('#hxBody') : null; }
  function ticks_() {
    var out = [], b = body_(), boxes = b ? b.querySelectorAll('input.hxcb') : [], i;
    for (i = 0; i < boxes.length; i++) if (boxes[i].checked) out.push(Number(boxes[i].getAttribute('data-n')));
    return out;
  }
  function comment_() { var el = document.getElementById('hxComment'); return el ? String(el.value) : ''; }
  /** True when the ticks on the card are not what was saved, or something is typed in the box for adding. */
  function dirty_() {
    var row = (ST.d && ST.d.row) || {};
    return ticks_().sort().join(',') !== (row.reasons || []).slice().sort().join(',') || comment_().trim() !== '';
  }
  function showDirty_() { var el = document.getElementById('hxDirty'); if (el) el.className = 'hxdirty' + (dirty_() ? '' : ' hide'); }
  /** What the card says when the checklist cannot be shown. `retry` adds a Try again button: for a request that FAILED, never for a state the server stated. */
  function problem_(msg, retry) {
    var b = body_();
    if (!b) return;
    b.innerHTML = '<div class="hxlock" style="background:var(--badbg);border-color:var(--badline);color:var(--bad)">' + esc(msg) + '</div>' +
      (retry ? '<button type="button" class="btn btn-ghost hxbtn" id="hxRetry" style="margin-top:6px">Jaribu tena / Try again</button>' : '');
    var r = document.getElementById('hxRetry');
    if (r) r.onclick = function () { if (ST.box && ST.ref) HX.open(ST.box, ST.ref); };
  }
  /** Draw an answer on the card. A customer with no checklist who is not old enough to have one, a switched-off section and a handset that must sign in again are SAID, in the staff's own words. */
  function draw_(d) {
    var b = body_();
    if (!b) return;
    if (!d || d.ok === false) {
      if (d && d.error === 'DEVICE_NOT_REGISTERED') problem_('Ingia tena kwenye app. / Sign in to the app again.');
      else problem_(FIRST_OPEN_FAIL_, true);
      return;
    }
    ST.d = d;
    if (d.on === false) { problem_(d.note || FIRST_OPEN_FAIL_); return; }
    if (!d.case && !d.candidate) { problem_('Mteja huyu hana orodha ya ufuatiliaji wa ziada. / This customer has no extra followup checklist.'); return; }
    b.innerHTML = sectionHtml_(d);
    wire_(b, d);
  }
  function wire_(b, d) {
    var i, boxes = b.querySelectorAll('input.hxcb'), save = document.getElementById('hxSave'), cm = document.getElementById('hxComment'), file = document.getElementById('hxFile');
    for (i = 0; i < boxes.length; i++) boxes[i].onchange = showDirty_;
    if (cm) cm.oninput = showDirty_;
    if (save) save.onclick = function () { save_(); };
    if (file) file.onchange = function () { var f = file.files && file.files[0]; if (f) add_(f); file.value = ''; };
    wireFiles_(b);
  }
  function wireFiles_(b) {
    var opens = b.querySelectorAll('[data-hx-open]'), drops = b.querySelectorAll('[data-hx-drop]'), i;
    for (i = 0; i < opens.length; i++) opens[i].onclick = (function (id) { return function () { open_(id); }; })(opens[i].getAttribute('data-hx-open'));
    for (i = 0; i < drops.length; i++) drops[i].onclick = (function (btn, id) { return function () { drop_(btn, id); }; })(drops[i], drops[i].getAttribute('data-hx-drop'));
  }

  /* ------------------------------------------------------------------ open, save */
  /** Fill the card for `ref`: one request (the checklist of this customer). The page calls it once for each drawing of the card; the card's own Try again, after a request that failed. */
  HX.open = function (box, ref) {
    css_();
    var tok = ++ST.tok;
    ST.box = box; ST.ref = String(ref); ST.d = null; ST.busy = false; ST.arm = null;
    var b = body_();
    if (b) b.innerHTML = '<div class="center" style="padding:14px"><div class="sk"></div></div>';
    return srv('api_callExtraCase', DEV, { ref: ST.ref }).then(function (d) {
      if (!mine_(tok)) return;                                        // the sheet moved on to another customer while we asked
      draw_(d);
    }).catch(function (e) {
      if (!mine_(tok)) return;
      problem_(say_(e) || FIRST_OPEN_FAIL_, true);
    });
  };

  function save_() {
    var ref = ST.ref, tok = ST.tok, btn = document.getElementById('hxSave');
    if (!ST.d || ST.busy) return Promise.resolve();
    ST.busy = true;
    if (btn) { btn.disabled = true; btn.textContent = 'Inahifadhi\u2026 / Saving\u2026'; }
    return srv('api_callExtraSave', DEV, { ref: ref, reasons: ticks_(), add: comment_() }).then(function (out) {
      if (tok !== ST.tok) return;
      ST.busy = false;
      if (!live_()) return;
      toast('Imehifadhiwa. / Saved.');
      draw_(out);
    }).catch(function (e) {
      if (tok !== ST.tok) return;
      ST.busy = false;
      var b2 = document.getElementById('hxSave');
      if (b2) { b2.disabled = false; b2.textContent = 'Hifadhi / Save'; }
      toast(say_(e), true);
    });
  }

  /* ------------------------------------------------------------------ papers */
  /** A new id for a paper, made once when it is chosen: the server saves a paper with an id it has seen already as ONE paper, so a handset on a poor line that sends it again changes nothing. */
  function newId_() {
    var h = '', i, b = new Array(16), c = window.crypto || window.msCrypto;
    try { var u = new Uint8Array(16); c.getRandomValues(u); for (i = 0; i < 16; i++) b[i] = u[i]; }
    catch (e) { for (i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256); }
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    for (i = 0; i < 16; i++) h += (b[i] < 16 ? '0' : '') + b[i].toString(16);
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  HX.newId = newId_;
  function dataBytes_(u) {
    var i = String(u || '').indexOf(',');
    if (i < 0) return 0;
    var b = u.slice(i + 1), pad = b.slice(-2) === '==' ? 2 : b.slice(-1) === '=' ? 1 : 0;
    return Math.floor(b.length * 3 / 4) - pad;
  }
  /** A photo shrunk to a JPEG under `maxBytes`, by steps (a smaller picture, then a lower quality). It is read off an object URL, not a long text, so that a twelve-megapixel photo costs the
      handset as little memory as it can. A file that is not a picture, and a picture too big even at the smallest step, are refused in words. */
  var STEPS_ = [[1600, 0.8], [1600, 0.65], [1280, 0.6], [1024, 0.55], [800, 0.5], [640, 0.45]];
  HX.steps = STEPS_;
  function shrink_(file, maxBytes) {
    return new Promise(function (res, rej) {
      var URLX = window.URL || window.webkitURL, url, img = new Image();
      try { url = URLX.createObjectURL(file); } catch (e) { rej(new Error('Picha haikusomeka. / Could not read the photo.')); return; }
      function done_() { try { URLX.revokeObjectURL(url); } catch (e) {} }
      img.onerror = function () { done_(); rej(new Error('Faili si picha. / That file is not a photo.')); };
      img.onload = function () {
        try {
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, i;
          if (!w || !h) throw new Error('Faili si picha. / That file is not a photo.');
          for (i = 0; i < STEPS_.length; i++) {
            var sc = Math.min(1, STEPS_[i][0] / Math.max(w, h)), c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(w * sc)); c.height = Math.max(1, Math.round(h * sc));
            var ctx = c.getContext('2d');
            if (!ctx) throw new Error('Simu haina kumbukumbu ya kutosha kupunguza picha hii. / Not enough memory to shrink this photo.');
            ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);       // a transparent PNG must not turn black as a JPEG
            ctx.drawImage(img, 0, 0, c.width, c.height);
            var u = c.toDataURL('image/jpeg', STEPS_[i][1]);
            if (dataBytes_(u) <= maxBytes) { done_(); res(u); return; }
          }
          throw new Error('Picha ni kubwa mno hata baada ya kupunguzwa. / The photo is too big even after shrinking.');
        } catch (e) { done_(); rej(e); }
      };
      img.src = url;
    });
  }
  /** A chosen file as { name, mime, data } ready to send, or a refusal in words. A PDF goes as it is; anything that is neither a photo nor a PDF is refused here, before a byte is read. */
  function prepare_(file, maxBytes) {
    var type = String(file.type || '').toLowerCase(), name = String(file.name || '');
    if (type === 'application/pdf' || /\.pdf$/i.test(name)) {
      if (file.size > maxBytes) return Promise.reject(new Error('PDF ni kubwa mno (zaidi ya ' + Math.round(maxBytes / 1024) + ' KB). Ipunguze au ipige picha. / The PDF is too big (over ' + Math.round(maxBytes / 1024) + ' KB): make it smaller or photograph it.'));
      return new Promise(function (res, rej) {
        var fr = new FileReader();
        fr.onerror = function () { rej(new Error('Faili halikusomeka. / Could not read the file.')); };
        fr.onload = function () { res({ name: name || 'hati.pdf', mime: 'application/pdf', data: String(fr.result).replace(/^data:[^;,]*;base64,/, 'data:application/pdf;base64,') }); };
        fr.readAsDataURL(file);
      });
    }
    if (type.indexOf('image/') !== 0 && !/\.(jpe?g|png|webp|heic)$/i.test(name)) return Promise.reject(new Error('Aina ya faili hairuhusiwi: picha au PDF tu. / That kind of file is not allowed: a photo or a PDF only.'));
    return shrink_(file, maxBytes).then(function (u) { return { name: (name.replace(/\.[^.]*$/, '') || 'picha') + '.jpg', mime: 'image/jpeg', data: u }; });
  }
  HX.prepare = prepare_;
  function setBusyAdd_(on) { var a = document.getElementById('hxAdd'), f = document.getElementById('hxFile'); if (a) a.className = 'btn btn-ghost hxadd' + (on ? ' off' : ''); if (f) f.disabled = !!on; }
  function showFiles_(files) {
    var el = document.getElementById('hxFiles');
    if (!el || !ST.d) return;
    ST.d.files = files;
    el.innerHTML = filesHtml_(files, editable_(ST.d));
    wireFiles_(el);
  }
  /** ADD A PAPER. A checklist that has none yet is saved as it stands first (the server wants the checklist before a paper), then the paper goes on. */
  function add_(file) {
    var d = ST.d, ref = ST.ref, tok = ST.tok;
    if (!d || ST.busy || !file) return Promise.resolve();
    ST.busy = true; setBusyAdd_(true);
    var max = (d.limits && d.limits.bytes) || 614400, id = newId_();
    return prepare_(file, max).then(function (p) {
      var first = d.case ? Promise.resolve(null) : srv('api_callExtraSave', DEV, { ref: ref, reasons: ticks_(), add: comment_() });
      return first.then(function (saved) {
        if (saved && mine_(tok)) { draw_(saved); setBusyAdd_(true); }
        return srv('api_callExtraFileAdd', DEV, { ref: ref, id: id, name: p.name, mime: p.mime, data: p.data });
      });
    }).then(function (out) {
      if (tok !== ST.tok) return;
      ST.busy = false;
      if (!live_()) return;
      setBusyAdd_(false);
      showFiles_(out.files);
      toast('Faili limeongezwa. / File added.');
    }).catch(function (e) {
      if (tok !== ST.tok) return;
      ST.busy = false;
      if (live_()) setBusyAdd_(false);
      toast(say_(e), true);
    });
  }
  function b64Blob_(b64, mime) {
    var bin = atob(b64), u8 = new Uint8Array(bin.length), i;
    for (i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return new Blob([u8], { type: mime });
  }
  /** Hand a PDF to the phone: inside the app the bytes go to the Downloads folder through the app's own bridge (a blob: download in a WebView closes the app); in a browser it is downloaded. */
  function savePdf_(f) {
    var nb = window.HopeCalls;
    if (nb && nb.getDeviceId) {
      if (!nb.saveBase64) { toast('Pakua kwa Chrome \u2014 toleo hili la app haliwezi kuhifadhi. / This app build cannot save; open it in Chrome.', true); return; }
      try {
        var msg = nb.saveBase64(f.name, f.mime, f.data), ok = msg && String(msg).indexOf('OK') === 0;
        toast(ok ? 'Imehifadhiwa Downloads. / Saved to Downloads.' : 'Imeshindikana kuhifadhi. / Could not save. ' + (msg || ''), !ok);
      } catch (e) { toast('Imeshindikana kuhifadhi. / Could not save. ' + say_(e), true); }
      return;
    }
    var a = document.createElement('a'), url = (window.URL || window.webkitURL).createObjectURL(b64Blob_(f.data, f.mime));
    a.href = url; a.download = f.name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { (window.URL || window.webkitURL).revokeObjectURL(url); }, 60000);
  }
  /** OPEN A PAPER: asked only now, never with the card. A photo is shown on the sheet; a PDF is handed to the phone. */
  function open_(id) {
    var tok = ST.tok;
    return srv('api_callExtraFile', DEV, { id: id }).then(function (f) {
      if (!mine_(tok)) return;
      if (/^image\//.test(String(f.mime || ''))) {
        var v = document.getElementById('hxView');
        if (v) {
          v.innerHTML = '<div class="hxview"><div style="' + NOTE_ + ';margin-bottom:4px">' + esc(f.name) + '</div><img alt="" src="data:' + esc(f.mime) + ';base64,' + esc(f.data) + '">' +
            '<button type="button" class="btn btn-ghost hxbtn" id="hxViewClose" style="margin-top:6px">Funga picha / Close the photo</button></div>';
          var c = document.getElementById('hxViewClose');
          if (c) c.onclick = function () { v.innerHTML = ''; };
          if (v.scrollIntoView) v.scrollIntoView({ block: 'nearest' });
        }
      } else savePdf_(f);
    }).catch(function (e) { toast(say_(e), true); });
  }
  /** TAKE A PAPER OFF, in two taps: the first only asks (the button turns red and says so for four seconds), the second does it. */
  function drop_(btn, id) {
    var tok = ST.tok;
    if (ST.arm !== id) {
      ST.arm = id;
      btn.className = 'btn btn-ghost hxbtn hxarmed'; btn.textContent = 'Gusa tena kuondoa / Tap again to remove';
      clearTimeout(ST.armTimer);
      ST.armTimer = setTimeout(function () { ST.arm = null; if (btn && btn.parentNode) { btn.className = 'btn btn-ghost hxbtn'; btn.textContent = 'Ondoa / Remove'; } }, 4000);
      return Promise.resolve();
    }
    clearTimeout(ST.armTimer); ST.arm = null;
    btn.disabled = true;
    return srv('api_callExtraFileRemove', DEV, { id: id }).then(function (out) {
      if (!mine_(tok)) return;
      showFiles_(out.files);
      toast('Faili limeondolewa. / File removed.');
    }).catch(function (e) { if (btn) btn.disabled = false; toast(say_(e), true); });
  }
})();
