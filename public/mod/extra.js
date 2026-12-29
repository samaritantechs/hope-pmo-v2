/* extra -- a part of HOPE PMO's portal, split out of public/app.html and fetched the first time a defaulter card is opened (see modLoad_ in app.html). Plain script, no build
   step: every function here is a global exactly as it would be inside app.html, and it may use any helper the core page defines. Bump `var BUILD` in app.html whenever this
   file changes -- the loader fetches it as /mod/extra.js?v=BUILD. ES5 on purpose (the Android app's older web views read this file).

   COMMENTS ARE ADDED TO, NEVER TAKEN AWAY (owner, 29 Dec 2026): what is stored is shown to read, the box starts empty, and what is typed in it is sent as `add`.

   THE EXTRA FOLLOWUP CHECKLIST (handbook Part 177) -- on the normal defaulter card of an OLD customer, everybody who opens the card is given a checklist: seven things that may be
   true of the customer (death, permanent disability, a demand notice, a debt collector, a court case, bankruptcy, disappeared), a comment and up to five papers. "Wateja wote wa
   zamani wamewekewa (extra followup) checklist" -- the owner, 30 Nov 2026. The customer stays on every defaulter list and is followed up as before: the checklist is a place to
   write down what is found out. What the owner's other people do with it is theirs and is not here: this file asks the server for the staff's functions (extraCase, extraSave,
   extraFileAdd, extraFile, extraFileRemove) and draws what they answer, and nothing else.
   Nothing here decides who is old or what a tick means: the server answers whether the customer has a checklist (`candidate`, `case`) and whether it is `locked`. Everything a person
   typed is drawn as TEXT. A module that is loaded may set window.xfAfterSave_(ref) to be told when a checklist was saved, a paper added or a paper taken off. */

var XF = { card: null };
var XF_NOTE_ = 'font-size:12px;color:var(--mut)';             // the card's small print: .fldnote has no style of its own outside a form field

function xfKb_(bytes){ return Math.max(1, Math.round((Number(bytes) || 0) / 1024)) + ' KB'; }
function xfAfter_(ref){ try { if (typeof window.xfAfterSave_ === 'function') window.xfAfterSave_(ref); } catch (e) {} }
function xfTicksOf_(host){
  var out = [], boxes = host.querySelectorAll('input.xfcb');
  for (var i = 0; i < boxes.length; i++) if (boxes[i].checked) out.push(Number(boxes[i].getAttribute('data-n')));
  return out;
}

/* =====================================================================================
   THE CARD'S SECTION. Asked for when a defaulter card is opened (one read, after the card is drawn, silent on failure); drawn for a customer who has a checklist or is old enough to
   have one, and nothing at all for any other customer.
   ===================================================================================== */
function xfCard_(r){
  var host = document.getElementById('xfBox');
  if (!host || !r || !r.ref) return Promise.resolve();
  host.setAttribute('data-ref', String(r.ref));
  return srv('extraCase', { ref: String(r.ref) }).then(function(d){
    var h = document.getElementById('xfBox');
    if (!h || h.getAttribute('data-ref') !== String(r.ref)) return;             // the card was closed, or another one opened, while we asked
    xfDraw_(h, d);
  }).catch(function(){ /* the checklist is never the reason a card does not open */ });
}
/** The section's HTML for one answer of extraCase: pure, so the page test can read it. */
function xfSectionHtml_(d){
  var row = d.row || {}, edit = !!d.canEdit && !d.locked;
  var have = row.reasons || [];
  var chips = !d.onFile ? '<span class="chip mut">AMEONDOKA KWENYE FAILI / LEFT THE FILE</span> ' : '';
  var head = '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><b style="font-size:13px">Ufuatiliaji wa ziada / Extra followup</b> ' + chips + '</div>'
    + '<div style="margin:4px 0 6px;' + XF_NOTE_ + '">Chronic ' + esc(row.chronic_date || '—') + (row.months != null ? ' · miezi / months ' + esc(row.months) : '') + ' · deni / arrears TZS ' + money(row.arrears) + '</div>'
    + '<div style="margin:0 0 8px;' + XF_NOTE_ + '">Mteja wa zamani: endelea kumfuatilia kama kawaida, na weka alama kwa kinachomhusu. / An old customer: keep following them up as usual, and tick what applies to them.</div>';
  var lock = d.locked ? '<div class="note" style="margin:6px 0">' + esc(d.lockedNote || 'Alama zimefungwa kwa sasa; endelea kumfuatilia mteja kama kawaida. / The ticks are locked for now; keep following the customer up as usual.') + '</div>' : '';
  var boxes = (d.reasons || []).map(function(rs){
    return '<label class="xflbl" style="display:flex;gap:8px;align-items:center;margin:4px 0;font-size:13px">'
      + '<input type="checkbox" class="xfcb" data-n="' + rs.n + '"' + (have.indexOf(rs.n) >= 0 ? ' checked' : '') + (edit ? '' : ' disabled') + '> '
      + '<span><b>' + rs.n + '</b> · ' + esc(rs.sw) + ' / ' + esc(rs.en) + '</span></label>';
  }).join('');
  var lim = d.limits || { files: 5, bytes: 600 * 1024, comment: 4000 };
  var said = String(row.comment || '');
  return head + lock + boxes
    + (said ? '<div class="fld" style="margin-top:8px"><label>Maoni yaliyopo / Comments so far</label><div id="xfSaid" style="white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px;padding:8px 10px;border:1px solid var(--line);border-radius:8px">' + esc(said) + '</div></div>' : '')
    + (edit ? '<div class="fld" style="margin-top:8px"><label>Ongeza maoni / Add a comment</label><textarea id="xfComment" rows="3" maxlength="' + esc(lim.comment || 4000) + '"></textarea>'
      + '<div style="' + XF_NOTE_ + '">Maoni hayafutwi: unaongeza tu. / Comments are never removed: you only add.</div></div>' : '')
    + (edit ? '<button class="btn w" type="button" id="xfSave">Hifadhi / Save</button>' : '')
    + '<div style="margin-top:10px"><b style="font-size:12.5px">Viambatisho / Papers</b><div id="xfFiles">' + xfFilesHtml_(d.files, edit) + '</div>'
    + (edit ? '<div style="' + XF_NOTE_ + '">Hadi faili ' + esc(lim.files) + ', ' + Math.round(lim.bytes / 1024) + ' KB kila moja (picha hupunguzwa zenyewe) / up to ' + esc(lim.files) + ' files, ' + Math.round(lim.bytes / 1024)
      + ' KB each (photos are shrunk for you)</div><input type="file" id="xfFile" accept="image/jpeg,image/png,application/pdf,image/*">' : '')
    + '</div>'
    + (row.marked_by ? '<div style="margin-top:8px;' + XF_NOTE_ + '">Aliyeweka / Marked by ' + esc(row.marked_by) + (row.marked_at ? ' · ' + esc(String(row.marked_at).slice(0, 10)) : '')
      + (row.updated_by && row.updated_at ? ' · mwisho / last ' + esc(row.updated_by) + ' ' + esc(String(row.updated_at).slice(0, 10)) : '') + '</div>' : '');
}
/** True when the ticks or the comment on the open card are not what was saved: something a person must save before anything acts on the SAVED checklist. */
function xfUnsaved_(){
  var d = XF.card, host = document.getElementById('xfBox');
  if (!d || !host || !host.querySelector('input.xfcb')) return false;
  var row = d.row || {}, box = document.getElementById('xfComment');
  var live = xfTicksOf_(host).sort().join(','), saved = (row.reasons || []).slice().sort().join(',');
  return live !== saved || (!!box && String(box.value).trim() !== '');
}
function xfDraw_(host, d){
  XF.card = d;
  if (!d || d.on === false || (!d.case && !d.candidate)){ host.innerHTML = ''; return; }
  host.innerHTML = '<div class="card" id="xfSec" style="padding:12px;margin:10px 0;border-left:3px solid var(--warn)">' + xfSectionHtml_(d) + '</div>';
  xfWire_(host, d);
}
function xfWire_(host, d){
  var ref = d.ref, i;
  var save = document.getElementById('xfSave');
  if (save) save.onclick = function(){ xfSave_(host, ref); };
  var file = document.getElementById('xfFile');
  if (file) file.onchange = function(){ if (file.files && file.files[0]) xfAdd_(host, d, file.files[0]); file.value = ''; };
  var opens = host.querySelectorAll('[data-xf-open]'), drops = host.querySelectorAll('[data-xf-drop]');
  for (i = 0; i < opens.length; i++) opens[i].onclick = (function(id){ return function(){ xfOpenFile_(id); }; })(opens[i].getAttribute('data-xf-open'));
  for (i = 0; i < drops.length; i++) drops[i].onclick = (function(id){ return function(){ xfDropFile_(host, ref, id); }; })(drops[i].getAttribute('data-xf-drop'));
}
/** SAVE the ticks and the comment as they stand on the card; the card is drawn again from what the server answers. */
function xfSave_(host, ref){
  var btn = document.getElementById('xfSave'), box = document.getElementById('xfComment');
  if (btn){ btn.disabled = true; btn.textContent = 'Inahifadhi… / Saving…'; }
  return srv('extraSave', { ref: ref, reasons: xfTicksOf_(host), add: box ? box.value : '' }).then(function(out){
    toast('Imehifadhiwa. / Saved.');
    xfDraw_(host, out);
    xfAfter_(ref);
    return out;
  }).catch(function(e){
    if (btn){ btn.disabled = false; btn.textContent = 'Hifadhi / Save'; }
    toast(String(e && e.message || e), true);
  });
}

/* THE PAPERS. A photo is shrunk in the browser to a JPEG that fits the server's limit (the server decides by the bytes, never by the name); a PDF goes as it is and is
   refused here, in words, when it is over the limit. */
function xfDataBytes_(u){
  var i = String(u || '').indexOf(',');
  if (i < 0) return 0;
  var b = u.slice(i + 1), pad = b.slice(-2) === '==' ? 2 : b.slice(-1) === '=' ? 1 : 0;
  return Math.floor(b.length * 3 / 4) - pad;
}
function xfShrink_(file, maxBytes){
  return new Promise(function(res, rej){
    var fr = new FileReader();
    fr.onerror = function(){ rej(new Error('Picha haikusomeka. / Could not read the photo.')); };
    fr.onload = function(){
      var img = new Image();
      img.onerror = function(){ rej(new Error('Faili si picha. / That file is not a photo.')); };
      img.onload = function(){
        try {
          var steps = [[1600, 0.8], [1600, 0.65], [1280, 0.6], [1024, 0.55], [800, 0.5], [640, 0.45]];
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          if (!w || !h) throw new Error('Faili si picha. / That file is not a photo.');
          for (var i = 0; i < steps.length; i++){
            var sc = Math.min(1, steps[i][0] / Math.max(w, h)), c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(w * sc)); c.height = Math.max(1, Math.round(h * sc));
            var ctx = c.getContext('2d');
            if (!ctx) throw new Error('Simu haina kumbukumbu ya kutosha kupunguza picha hii. / Not enough memory to shrink this photo.');
            ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);      // a transparent PNG must not turn black as a JPEG
            ctx.drawImage(img, 0, 0, c.width, c.height);
            var u = c.toDataURL('image/jpeg', steps[i][1]);
            if (xfDataBytes_(u) <= maxBytes){ res(u); return; }
          }
          rej(new Error('Picha ni kubwa mno hata baada ya kupunguzwa. / The photo is too big even after shrinking.'));
        } catch (e) { rej(e); }
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
function xfPrepare_(file, maxBytes){
  var type = String(file.type || '').toLowerCase(), name = String(file.name || '');
  if (type === 'application/pdf' || /\.pdf$/i.test(name)){
    if (file.size > maxBytes) return Promise.reject(new Error('PDF ni kubwa mno (zaidi ya ' + Math.round(maxBytes / 1024) + ' KB). Ipunguze au ipige picha. / The PDF is too big (over ' + Math.round(maxBytes / 1024) + ' KB): make it smaller or photograph it.'));
    return new Promise(function(res, rej){
      var fr = new FileReader();
      fr.onerror = function(){ rej(new Error('Faili halikusomeka. / Could not read the file.')); };
      fr.onload = function(){ res({ name: name, mime: 'application/pdf', data: String(fr.result).replace(/^data:[^;,]*;base64,/, 'data:application/pdf;base64,') }); };
      fr.readAsDataURL(file);
    });
  }
  if (type.indexOf('image/') !== 0 && !/\.(jpe?g|png|webp|heic)$/i.test(name)) return Promise.reject(new Error('Aina ya faili hairuhusiwi: picha au PDF tu. / That kind of file is not allowed: a photo or a PDF only.'));
  return xfShrink_(file, maxBytes).then(function(u){ return { name: (name.replace(/\.[^.]*$/, '') || 'picha') + '.jpg', mime: 'image/jpeg', data: u }; });
}
function xfFilesHtml_(files, edit){
  return (files || []).map(function(f){
    return '<div class="xffile" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:4px 0;font-size:12.5px">'
      + '<span style="flex:1;min-width:140px;word-break:break-all">' + esc(f.name) + ' <span class="mut">· ' + xfKb_(f.bytes) + (f.uploaded_by ? ' · ' + esc(f.uploaded_by) : '') + '</span></span>'
      + '<button type="button" class="btn sm ghost" data-xf-open="' + esc(f.id) + '">Fungua / Open</button>'
      + (edit ? '<button type="button" class="btn sm ghost" data-xf-drop="' + esc(f.id) + '">Ondoa / Remove</button>' : '') + '</div>';
  }).join('') || '<div style="' + XF_NOTE_ + '">Hakuna faili bado. / No papers yet.</div>';
}
function xfShowFiles_(host, d, files){
  var el = document.getElementById('xfFiles');
  if (!el) return;
  d.files = files;
  el.innerHTML = xfFilesHtml_(files, !!d.canEdit && !d.locked);
  xfWire_(host, d);
}
/** ADD A PAPER. The checklist must exist first: a card with none yet is saved as it stands, then the paper goes on. */
function xfAdd_(host, d, file){
  var max = (d.limits && d.limits.bytes) || 600 * 1024, ref = d.ref;
  var note = document.getElementById('xfFile');
  if (note) note.disabled = true;
  return xfPrepare_(file, max).then(function(p){
    var first = d.case ? Promise.resolve(null)
      : srv('extraSave', { ref: ref, reasons: xfTicksOf_(host), add: (document.getElementById('xfComment') || {}).value || '' });
    return first.then(function(saved){
      if (saved){ xfDraw_(host, saved); d = saved; }
      return srv('extraFileAdd', { ref: ref, name: p.name, mime: p.mime, data: p.data });
    });
  }).then(function(out){
    toast('Faili limeongezwa. / File added.');
    xfShowFiles_(host, XF.card || d, out.files);
    xfAfter_(ref);
  }).catch(function(e){
    toast(String(e && e.message || e), true);
  }).then(function(){ var f = document.getElementById('xfFile'); if (f) f.disabled = false; });
}
/** OPEN A PAPER: asked only now, never with the card. It opens in a new tab; if the browser blocks that, it is downloaded. */
function xfOpenFile_(id){
  return srv('extraFile', { id: id }).then(function(f){
    var bin = atob(f.data), u8 = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    var url = URL.createObjectURL(new Blob([u8], { type: f.mime }));
    var w = window.open(url, '_blank');
    if (!w){
      var a = document.createElement('a');
      a.href = url; a.download = f.name; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    }
    setTimeout(function(){ URL.revokeObjectURL(url); }, 5 * 60 * 1000);
  }).catch(function(e){ toast(String(e && e.message || e), true); });
}
function xfDropFile_(host, ref, id){
  if (!confirm('Ondoa faili hili? / Remove this file?')) return Promise.resolve();
  return srv('extraFileRemove', { id: id }).then(function(out){
    toast('Faili limeondolewa. / File removed.');
    xfShowFiles_(host, XF.card || { ref: ref, canEdit: true }, out.files);
    xfAfter_(ref);
  }).catch(function(e){ toast(String(e && e.message || e), true); });
}
