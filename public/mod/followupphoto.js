/* followupphoto -- the call app's own live camera, for a follow-up visit's photo evidence (handbook Part 221). A plain ES5 script, no build step: HOPE Calls
   fetches it as /mod/followupphoto.js?v=CALL_BUILD the first time either camera button on a sheet is pressed, and never before (listing and viewing an already-
   captured photo cost nothing of this: that is done by call.html itself, which needs no camera code at all). Bump `var CALL_BUILD` in public/call.html whenever
   this file changes.

     "(6) followup photo capture (customer + guarantor, reusing HOPE Loan's own camera code) plus comments." -- the owner, 12 Dec 2026, the tasking, item 6.

   THE CAMERA ITSELF is the same technique public/mod/loan.js's own openCameraOverlay_/stampPhoto_ already use for HOPE Loan's KYC captures -- a LIVE camera feed,
   never a gallery picker (a file input's capture="environment" is only a hint some browsers ignore, and any hint still leaves a chooser an old photo could be
   picked from; getUserMedia opens the camera directly, with no picker step to substitute one at), a date/officer/GPS stamp burned into the picture itself (so it
   survives the picture being pulled out of this system entirely), and the Android back button handled with a pushed history entry so it closes the overlay
   instead of leaving the whole app. Read in full and adapted here, not imported: loan.js is the PORTAL's own module and this one is the call app's -- two
   different pages with no shared JavaScript runtime -- and copying rather than refactoring loan.js keeps that battle-tested, money-adjacent screen untouched by
   a feature that has nothing to do with it.

   WHAT IT IS. ONE function, FP.capture(ref, team, party, statusEl): opens the overlay, shoots one frame, shrinks and stamps it on the phone, uploads it at once
   through its own door (api_callFollowupPhotoAdd) -- never bundled with the comment/status save and never read by a list, the sync or the boot -- and on success
   asks call.html's own fpRefresh_ to redraw the small photo list (this module carries no list or view code of its own).

   The page this file runs in provides: srv, DEV, esc, toast, S (S.boot.name), fpRefresh_ and document. It adds one global, window.FP. */
(function () {
  'use strict';
  var FP = window.FP = {};

  function say_(e) { return String((e && e.message) || e || ''); }
  FP.MAX_BYTES = 350 * 1024;
  FP.bytes_ = function (u) { var i = String(u || '').indexOf(','); if (i < 0) return 0; var b = u.slice(i + 1), p = b.slice(-2) === '==' ? 2 : b.slice(-1) === '=' ? 1 : 0; return Math.floor(b.length * 3 / 4) - p; };

  function stamp_(ctx, w, h, geo) {
    var now = new Date();
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var when = pad(now.getDate()) + '/' + pad(now.getMonth() + 1) + '/' + now.getFullYear() + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes());
    var who = (S.boot && S.boot.name) ? String(S.boot.name) : '';
    var where = geo ? (geo.lat.toFixed(5) + ', ' + geo.lng.toFixed(5)) : '';
    var line = [when, who, where].filter(Boolean).join(' · ');
    var fontSize = Math.max(13, Math.round(h * 0.022));
    var barH = Math.round(fontSize * 1.9);
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, h - barH, w, barH);
    ctx.fillStyle = '#fff'; ctx.font = fontSize + 'px sans-serif'; ctx.textBaseline = 'middle';
    ctx.fillText(line, 10, h - barH / 2, w - 20);
  }
  function openOverlay_(onCapture) {
    var overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:999;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center';
    var video = document.createElement('video');
    video.autoplay = true; video.playsInline = true; video.muted = true;
    video.style.cssText = 'width:100%;max-height:80vh;object-fit:contain;background:#000';
    var bar = document.createElement('div'); bar.style.cssText = 'display:flex;gap:12px;padding:16px;width:100%;max-width:420px';
    var shotBtn = document.createElement('button'); shotBtn.type = 'button'; shotBtn.className = 'btn btn-pri'; shotBtn.style.flex = '1'; shotBtn.textContent = '📷 Piga / Capture';
    var cancelBtn = document.createElement('button'); cancelBtn.type = 'button'; cancelBtn.className = 'btn btn-ghost'; cancelBtn.style.flex = '1'; cancelBtn.textContent = 'Ghairi / Cancel';
    bar.appendChild(shotBtn); bar.appendChild(cancelBtn);
    overlay.appendChild(video); overlay.appendChild(bar);
    document.body.appendChild(overlay);

    var stream = null, stopped = false, poppedBack = false, geo = null;
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(function (pos) { geo = { lat: pos.coords.latitude, lng: pos.coords.longitude }; }, function () {}, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
    }
    /* THE ANDROID BACK BUTTON -- same reason and same cure as loan.js's own: this overlay is a DOM element, not a real page, so onBackPressed's web.canGoBack()
       knows nothing about it, and without a pushed history entry the hardware back button would skip the overlay and navigate the whole call app away, dropping
       the officer's open customer sheet underneath it. */
    history.pushState({ hopeCam: 1 }, '', location.href);
    function onPop() { poppedBack = true; stop(); }
    window.addEventListener('popstate', onPop);
    function stop() {
      if (stopped) return; stopped = true;
      window.removeEventListener('popstate', onPop);
      if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
      if (overlay.parentNode) document.body.removeChild(overlay);
      if (!poppedBack) { poppedBack = true; history.back(); }
    }
    cancelBtn.onclick = stop;
    shotBtn.disabled = true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      stop(); toast('Kamera haipatikani kwenye kivinjari hiki. / Camera is not available in this browser.', true); return;
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }).then(function (s) {
      if (stopped) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
      stream = s; video.srcObject = s; shotBtn.disabled = false;
    }).catch(function (e) { stop(); toast('Imeshindikana kufungua kamera / could not open camera: ' + say_(e), true); });
    shotBtn.onclick = function () {
      /* ONE SHOT AT THE SAME DIMENSION HOPE LOAN'S OWN CAPTURE USES (1280px long side, JPEG 0.7): a controlled capture dimension needs no iterative shrink-and-
         retry loop the way an arbitrary already-existing file would -- it is the live frame itself drawn straight onto a canvas of that size. A step-down is
         kept only as a backstop (never seen at this dimension in practice) in case one device's encoder makes an unusually large frame. */
      var steps = [[1280, 0.7], [960, 0.6], [720, 0.5]];
      var vw = video.videoWidth || 1280, vh = video.videoHeight || 1280;
      var out = null;
      for (var i = 0; i < steps.length; i++) {
        var maxDim = steps[i][0], scale = Math.min(1, maxDim / Math.max(vw, vh, 1));
        var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(vw * scale)); c.height = Math.max(1, Math.round(vh * scale));
        var ctx = c.getContext('2d'); ctx.drawImage(video, 0, 0, c.width, c.height); stamp_(ctx, c.width, c.height, geo);
        var u = c.toDataURL('image/jpeg', steps[i][1]);
        if (FP.bytes_(u) <= FP.MAX_BYTES) { out = u; break; }
      }
      if (!out) { toast('Picha ni kubwa mno. / The photo is too large.', true); return; }
      var track = stream && stream.getVideoTracks && stream.getVideoTracks()[0];
      var cameraLabel = track && track.label || '';
      stop();
      onCapture(out, cameraLabel);
    };
  }
  /** Opens the camera, shrinks and stamps the shot, uploads it, and refreshes the sheet's own small photo list on success. `statusEl` (may be null) gets the
      small progress/outcome words a press already shows elsewhere in this app (checklist.js's own CAPTURE_PENDING_/CAPTURE_SAVED_ wording, in spirit). */
  FP.capture = function (ref, team, party, statusEl) {
    openOverlay_(function (dataUrl, cameraLabel) {
      if (statusEl) { statusEl.textContent = 'Inatumwa… / Sending…'; statusEl.style.color = ''; }
      srv('api_callFollowupPhotoAdd', DEV, { ref: ref, team: team, party: party, photo: dataUrl, cameraLabel: cameraLabel, docket: S.curDocket || null }).then(function (r) {
        if (r && r.pending === 'MIGRATION') { if (statusEl) { statusEl.textContent = 'Bado haijawashwa. / Not switched on yet.'; statusEl.style.color = 'var(--mut)'; } return; }
        toast('Picha imehifadhiwa / Photo saved');
        if (statusEl) { statusEl.textContent = '✓ Imehifadhiwa / Saved'; statusEl.style.color = 'var(--ok)'; }
        if (typeof window.fpRefresh_ === 'function') window.fpRefresh_(ref);
      }).catch(function (e) {
        if (statusEl) { statusEl.textContent = say_(e); statusEl.style.color = 'var(--bad)'; }
        toast(say_(e), true);
      });
    });
  };
})();
