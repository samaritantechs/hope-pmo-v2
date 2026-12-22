/* fleetdriver -- the driver's screen on the phone (handbook Part 278). A plain ES5 script, no build step: HOPE Calls fetches it as /mod/fleetdriver.js?v=CALL_BUILD the first time
   the car button in the header is pressed, and never before. Bump `var CALL_BUILD` in public/call.html whenever this file changes.

     "so the current switch cycle is of system now we add a car icon one that will only appear on driver roles"      -- the owner, 12 Dec 2026
     "So drivers are field officers - the difference with field officers marked as drivers is the access theyll be autogranted into the fleet mantainance
      build in the future"                                                                                             -- the owner, 22 Dec 2026

   WHAT IT IS. The car of the officer's team and what it has sent today, and one form for each report the old fleet app took: morning and evening kilometres, fuel,
   car wash and faults, each with three photos taken by the camera (public/mod/followupphoto.js, the one camera of the system). THIS FILE decides nothing about who
   may send what: the call door does (api_callFleetMine, api_callFleetSave), and every refusal is shown in the server's own words.

   FOR A HANDSET ON A SLOW LINE. A form keeps what was typed and photographed until it is sent, also when the sheet is closed or the phone's back button is pressed;
   each form carries one report id, so a second press or a lost answer never writes a report twice.

   The page this file runs in provides: srv, DEV, esc, toast, sheetShow, S, BELL_OPEN, CALL_BUILD, $ and document. It adds one global, window.FD. */
(function () {
  'use strict';
  var FD = window.FD = {};
  /* `mine` is the server's last answer, `form` the kind whose form is open (null: the car's page), `drafts` what was typed and photographed for each kind. */
  var ST = { mine: null, err: '', form: null, drafts: {}, tok: 0, sending: {} };
  var CAM_ = null;
  /* Smaller than a follow-up visit's picture: a driver sends several a day, and each is three. */
  var SHOT_ = { steps: [[1024, 0.6], [800, 0.55], [640, 0.5]], maxBytes: 180 * 1024 };
  var KINDS_ = {
    morning: { icon: '🌅', label: 'Kilomita za asubuhi / Morning kilometres', short: 'Asubuhi / Morning', once: true },
    evening: { icon: '🌙', label: 'Kilomita za jioni / Evening kilometres', short: 'Jioni / Evening', once: true },
    fuel:    { icon: '⛽', label: 'Mafuta / Fuel', short: 'Mafuta / Fuel', once: false },
    wash:    { icon: '🧽', label: 'Kuosha gari / Car wash', short: 'Kuosha / Car wash', once: true },
    fault:   { icon: '🔧', label: 'Hitilafu ya gari / Car fault', short: 'Hitilafu / Fault', once: false },
  };
  var ORDER_ = ['morning', 'evening', 'fuel', 'wash', 'fault'];
  var FAULTS_ = { Engine: 'Injini / Engine', Brakes: 'Breki / Brakes', Tyres: 'Matairi / Tyres', Battery: 'Betri / Battery', Lights: 'Taa na umeme / Lights', Body: 'Bodi / Body', Other: 'Nyingine / Other' };

  function say_(e) { return String((e && e.message) || e || ''); }
  function num_(v) { return Number(v || 0).toLocaleString('en-US'); }
  function time_(iso) { var d = new Date(iso); if (isNaN(d.getTime())) return ''; return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  /** One report id for one form, a v4 shape. */
  function uuid_() {
    var b = [], i, c = window.crypto || window.msCrypto;
    if (c && c.getRandomValues) { var a = new Uint8Array(16); c.getRandomValues(a); for (i = 0; i < 16; i++) b.push(a[i]); }
    else for (i = 0; i < 16; i++) b.push(Math.floor(Math.random() * 256));
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = ''; for (i = 0; i < 16; i++) h += (b[i] + 256).toString(16).slice(1);
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  function css_() {
    if (document.getElementById('fdCss')) return;
    var s = document.createElement('style');
    s.id = 'fdCss';
    s.appendChild(document.createTextNode(
      '#fdRoot .fdgrid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}' +
      '#fdRoot .fdgrid .btn{flex-direction:column;gap:4px;padding:14px 8px;min-height:74px;font-size:13px;line-height:1.3;background:var(--b50);color:var(--b800);border:1.5px solid var(--b300)}' +
      '#fdRoot .fdgrid .btn:disabled{background:var(--okbg);border-color:var(--okline);color:var(--ok)}' +
      '#fdRoot .fdgrid .fdico{font-size:22px}' +
      '#fdRoot .fdshots{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:6px}' +
      '#fdRoot .fdshot{position:relative;aspect-ratio:1/1;border:1.5px dashed var(--b300);border-radius:12px;background:var(--bg);color:var(--b800);font-size:12px;font-weight:700;cursor:pointer;overflow:hidden;padding:4px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px}' +
      '#fdRoot .fdshot img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}' +
      '#fdRoot .fdshot .fdagain{position:absolute;left:0;right:0;bottom:0;background:rgba(8,17,34,.62);color:#fff;font-size:11px;padding:3px 0;text-align:center}' +
      '#fdRoot .fdchk{display:flex;align-items:center;gap:12px;min-height:44px;border-bottom:1px solid var(--line);font-size:13.5px}' +
      '#fdRoot .fdchk input{width:22px;height:22px;flex:0 0 auto;margin:0}' +
      '#fdRoot textarea{display:block;width:100%;box-sizing:border-box;padding:12px 14px;border:1.5px solid var(--line);border-radius:13px;font:inherit;color:var(--ink);background:#fff}' +
      '#fdRoot .fdfault{border:1px solid var(--line);border-radius:12px;padding:0 10px 10px;margin-top:12px}' +
      '#fdRoot .fdback{margin-bottom:8px;min-height:36px}'
    ));
    document.head.appendChild(s);
  }
  /** Draws into the sheet, but only while the sheet is still this screen: an answer that comes after the sheet moved on to something else draws nothing. */
  function paint_(html) {
    var root = document.getElementById('fdRoot');
    if (!root) return false;
    root.innerHTML = html;
    wire_();
    return true;
  }
  function draw_() { return paint_(ST.form ? formHtml_(ST.form) : homeHtml_()); }

  /** Signing out: what one driver typed and saw is not the next person's. */
  FD.forget = function () { ST.tok++; ST.mine = null; ST.err = ''; ST.form = null; ST.drafts = {}; ST.sending = {}; };

  /** Opens the car's page in the sheet; a form that was not sent is shown again as it was left. */
  FD.open = function () {
    css_();
    BELL_OPEN = false;
    S.curRef = null;
    $('#sheetBody').innerHTML = '<div id="fdRoot"></div>';
    sheetShow();
    draw_();
    load_();
  };
  function load_() {
    var tok = ++ST.tok;
    ST.err = '';
    srv('api_callFleetMine', DEV).then(function (d) {
      if (tok !== ST.tok) return;
      if (!d || d.ok === false) throw new Error((d && d.error) || 'Haikufaulu / It did not work');
      ST.mine = d;
      if (!ST.form) draw_();
    }).catch(function (e) {
      if (tok !== ST.tok) return;
      ST.err = say_(e);
      if (!ST.form) draw_();
    });
  }

  /* ------------------------------------------------------------------ the car's page */
  function sentOf_(kind) { var out = [], rows = (ST.mine && ST.mine.sent) || []; for (var i = 0; i < rows.length; i++) if (rows[i].kind === kind) out.push(rows[i]); return out; }
  function line_(kind) {
    var rows = sentOf_(kind);
    if (!rows.length) return '<span style="color:var(--mut)">—</span>';
    if (kind === 'morning' || kind === 'evening') return '✓ ' + time_(rows[0].at) + ' · km ' + num_(rows[0].odometer);
    if (kind === 'wash') return '✓ ' + time_(rows[0].at) + ' · TZS ' + num_(rows[0].cost);
    if (kind === 'fuel') { var l = 0, c = 0; for (var i = 0; i < rows.length; i++) { l += rows[i].litres || 0; c += rows[i].cost || 0; } return rows.length + ' · ' + num_(l) + ' L · TZS ' + num_(c); }
    return String(rows.length);
  }
  function homeHtml_() {
    var m = ST.mine, head = '<div class="sheet-title">🚗 Gari / My car</div>';
    if (!m) {
      return head + (ST.err
        ? '<div class="err">' + esc(ST.err) + '</div><button type="button" class="btn btn-ghost hxtry" id="fdTry">Jaribu tena / Try again</button>'
        : '<div class="hxnote">Inapakia… / Loading…</div>');
    }
    if (!m.car) return head + '<div class="sheet-sub">Timu / Team ' + esc(m.team || '') + '</div><div class="hxnote">' + esc(m.note || '') + '</div>';
    var out = head + '<div class="sheet-sub">Timu / Team ' + esc(m.team) + ' · ' + esc(m.car.plate) + (m.car.odometer == null ? '' : ' · km ' + num_(m.car.odometer)) + '</div>'
      + (ST.err ? '<div class="err">' + esc(ST.err) + '</div>' : '')
      + '<div class="sheet-card" style="margin-top:12px"><div class="hxnote" style="margin:0 0 4px">Leo / Today</div>';
    for (var i = 0; i < ORDER_.length; i++) out += '<div class="factrow"><span>' + esc(KINDS_[ORDER_[i]].short) + '</span><span>' + line_(ORDER_[i]) + '</span></div>';
    out += '</div><div class="fdgrid">';
    for (var j = 0; j < ORDER_.length; j++) {
      var k = ORDER_[j], done = KINDS_[k].once && sentOf_(k).length > 0, draft = ST.drafts[k] && (ST.drafts[k].shots.filter(Boolean).length > 0);
      out += '<button type="button" class="btn" data-kind="' + k + '"' + (done ? ' disabled' : '') + '><span class="fdico">' + KINDS_[k].icon + '</span><span>' + esc(KINDS_[k].short) + '</span>'
        + (done ? '<span>✓ Imetumwa / Sent</span>' : draft ? '<span style="color:var(--warn)">Haijatumwa / Not sent yet</span>' : '') + '</button>';
    }
    return out + '</div>';
  }

  /* ------------------------------------------------------------------ the forms */
  function draft_(kind) {
    var d = ST.drafts[kind];
    if (!d) d = ST.drafts[kind] = { report: uuid_(), vals: {}, shots: [], faults: [{ type: 'Engine', description: '' }], err: '' };
    return d;
  }
  function field_(id, label, val, mode, note) {
    return '<div class="fld"><label for="' + id + '">' + label + '</label><input id="' + id + '" data-val="' + id + '" type="text" inputmode="' + mode + '" autocomplete="off" value="' + esc(val || '') + '">'
      + (note ? '<div class="note">' + note + '</div>' : '') + '</div>';
  }
  function shotsHtml_(d) {
    var out = '<div class="fld"><label>Picha 3 za kamera / 3 camera photos</label><div class="fdshots">';
    for (var i = 0; i < 3; i++) {
      out += '<button type="button" class="fdshot" data-shot="' + i + '">' + (d.shots[i]
        ? '<img alt="Picha / Photo ' + (i + 1) + '" src="' + esc(d.shots[i]) + '"><span class="fdagain">Piga tena / Retake</span>'
        : '<span style="font-size:22px">📷</span><span>Picha / Photo ' + (i + 1) + '</span>') + '</button>';
    }
    return out + '</div></div>';
  }
  function formHtml_(kind) {
    var d = draft_(kind), v = d.vals, m = ST.mine, car = m && m.car;
    var last = car && car.odometer != null ? 'Mwisho / Last: km ' + num_(car.odometer) : '';
    var out = '<button type="button" class="linkbtn fdback" id="fdBack">← Rudi / Back</button>'
      + '<div class="sheet-title">' + KINDS_[kind].icon + ' ' + esc(KINDS_[kind].label) + '</div>'
      + (car ? '<div class="sheet-sub">' + esc(car.plate) + '</div>' : '');
    if (kind === 'morning' || kind === 'evening') out += field_('fdKm', 'Kilomita kwenye gari / Kilometres on the car', v.fdKm, 'numeric', last);
    if (kind === 'morning') {
      var checks = [['fdOil', 'Mafuta ya injini sawa / Engine oil OK'], ['fdWater', 'Maji ya rejeta sawa / Coolant water OK'], ['fdTyres', 'Matairi sawa / Tyres OK']];
      out += '<div class="fld">';
      for (var i = 0; i < checks.length; i++) out += '<label class="fdchk"><input type="checkbox" data-val="' + checks[i][0] + '"' + (v[checks[i][0]] ? ' checked' : '') + '><span>' + esc(checks[i][1]) + '</span></label>';
      out += '</div>';
    }
    if (kind === 'fuel') out += field_('fdLitres', 'Lita / Litres', v.fdLitres, 'decimal', '') + field_('fdCost', 'Gharama / Cost (TZS)', v.fdCost, 'numeric', '');
    if (kind === 'wash') out += field_('fdCost', 'Gharama ya kuosha / Wash cost (TZS)', v.fdCost, 'numeric', '');
    if (kind === 'fault') {
      for (var f = 0; f < d.faults.length; f++) {
        out += '<div class="fdfault"><div class="fld"><label>Aina ya hitilafu / Kind of fault</label><select data-fault="' + f + '" data-key="type">';
        for (var key in FAULTS_) out += '<option value="' + key + '"' + (d.faults[f].type === key ? ' selected' : '') + '>' + esc(FAULTS_[key]) + '</option>';
        out += '</select></div><div class="fld"><label>Maelezo / Description</label><textarea rows="2" maxlength="300" data-fault="' + f + '" data-key="description">' + esc(d.faults[f].description) + '</textarea></div></div>';
      }
      if (d.faults.length < 5) out += '<button type="button" class="btn btn-ghost hxtry" id="fdMore">+ Ongeza hitilafu / Add a fault</button>';
    } else {
      out += '<div class="fld"><label for="fdNote">Maoni / Comments</label><textarea id="fdNote" rows="2" maxlength="300" data-val="fdNote">' + esc(v.fdNote || '') + '</textarea></div>';
    }
    out += shotsHtml_(d)
      + (d.err ? '<div class="err">' + esc(d.err) + '</div>' : '')
      + '<button type="button" class="btn btn-pri" id="fdSend" style="margin-top:14px"' + (ST.sending[kind] ? ' disabled' : '') + '>' + (ST.sending[kind] ? 'Inatuma… / Sending…' : 'Tuma / Send') + '</button>';
    return out;
  }

  /* ------------------------------------------------------------------ the camera */
  function camera_() {
    if (window.FP && window.FP.shoot) return Promise.resolve();
    if (CAM_) return CAM_;
    CAM_ = new Promise(function (res, rej) {
      var sc = document.createElement('script');
      sc.src = (window.HC_API_BASE || '') + '/mod/followupphoto.js?v=' + encodeURIComponent(CALL_BUILD);
      sc.onload = function () { if (window.FP && window.FP.shoot) res(); else { CAM_ = null; rej('Kamera haikufunguka / The camera did not open'); } };
      sc.onerror = function () { CAM_ = null; rej('Kamera haikupakiwa; angalia mtandao kisha jaribu tena. / The camera did not load: check the connection and try again.'); };
      document.head.appendChild(sc);
    });
    return CAM_;
  }
  function shoot_(kind, i) {
    camera_().then(function () {
      var car = ST.mine && ST.mine.car, who = (S.boot && S.boot.name) || '';
      window.FP.shoot({ who: who + (car ? ' · ' + car.plate : ''), steps: SHOT_.steps, maxBytes: SHOT_.maxBytes }, function (url) {
        var d = draft_(kind);
        d.shots[i] = url; d.err = '';
        if (ST.form === kind) draw_();
      });
    }).catch(function (e) { toast(say_(e), true); });
  }

  /* ------------------------------------------------------------------ sending */
  /** What the form says, as the server reads it; a sentence when something is missing (the server checks everything again). */
  function report_(kind) {
    var d = draft_(kind), v = d.vals;
    var digits = function (x) { return String(x == null ? '' : x).replace(/[,\s]/g, ''); };
    if ((kind === 'morning' || kind === 'evening') && !/^\d+$/.test(digits(v.fdKm))) return 'Andika kilomita za gari, namba tu. / Type the kilometres of the car, numbers only.';
    if (kind === 'fuel' && !(Number(digits(v.fdLitres)) > 0)) return 'Andika lita za mafuta. / Type the litres of fuel.';
    if (kind === 'fuel' && !(Number(digits(v.fdCost)) > 0)) return 'Andika gharama kwa TZS. / Type the cost in TZS.';
    if (kind === 'wash' && !/^\d+$/.test(digits(v.fdCost))) return 'Andika gharama kwa TZS. / Type the cost in TZS.';
    if (kind === 'fault') for (var f = 0; f < d.faults.length; f++) if (!String(d.faults[f].description || '').trim()) return 'Andika maelezo ya hitilafu. / Describe the fault.';
    if (d.shots.filter(Boolean).length < 3) return 'Piga picha 3 kwanza. / Take the 3 photos first.';
    var p = { report: d.report, kind: kind, photos: d.shots.slice(0, 3), note: v.fdNote || '' };
    if (kind === 'morning' || kind === 'evening') p.odometer = v.fdKm;
    if (kind === 'morning') { p.oilOk = v.fdOil === true; p.waterOk = v.fdWater === true; p.tyresOk = v.fdTyres === true; }
    if (kind === 'fuel') p.litres = v.fdLitres;
    if (kind === 'fuel' || kind === 'wash') p.cost = v.fdCost;
    if (kind === 'fault') { p.faults = d.faults.map(function (x) { return { type: x.type, description: x.description }; }); delete p.note; }
    return p;
  }
  function send_(kind) {
    if (ST.sending[kind]) return;
    var d = draft_(kind), p = report_(kind);
    if (typeof p === 'string') { d.err = p; draw_(); return; }
    d.err = '';
    ST.sending[kind] = true;
    draw_();
    srv('api_callFleetSave', DEV, p).then(function (out) {
      if (!out || out.ok === false) throw new Error((out && out.error) || 'Haikufaulu / It did not work');
      ST.sending[kind] = false;
      delete ST.drafts[kind];
      toast(out.already ? 'Ripoti hii ilikuwa imeshafika ✓ / This report had already arrived' : 'Imetumwa ✓ / Sent');
      if (ST.form === kind) ST.form = null;
      draw_();
      load_();
    }).catch(function (e) {
      ST.sending[kind] = false;
      d.err = say_(e);
      toast(say_(e), true);
      if (ST.form === kind) draw_();
    });
  }

  /* ------------------------------------------------------------------ the taps: wired at every draw, since every draw replaces what they were on */
  function wire_() {
    var root = document.getElementById('fdRoot');
    if (!root) return;
    var i, el, kind = ST.form;
    var t = document.getElementById('fdTry');
    if (t) t.onclick = function () { ST.mine = null; ST.err = ''; draw_(); load_(); };
    var tiles = root.querySelectorAll('[data-kind]');
    for (i = 0; i < tiles.length; i++) tiles[i].onclick = function () { ST.form = this.getAttribute('data-kind'); draw_(); };
    var back = document.getElementById('fdBack');
    if (back) back.onclick = function () { ST.form = null; draw_(); load_(); };
    var vals = root.querySelectorAll('[data-val]');
    for (i = 0; i < vals.length; i++) {
      el = vals[i];
      el.oninput = el.onchange = function () { draft_(kind).vals[this.getAttribute('data-val')] = this.type === 'checkbox' ? this.checked : this.value; };
    }
    var faults = root.querySelectorAll('[data-fault]');
    for (i = 0; i < faults.length; i++) faults[i].oninput = faults[i].onchange = function () { draft_(kind).faults[Number(this.getAttribute('data-fault'))][this.getAttribute('data-key')] = this.value; };
    var more = document.getElementById('fdMore');
    if (more) more.onclick = function () { draft_(kind).faults.push({ type: 'Engine', description: '' }); draw_(); };
    var shots = root.querySelectorAll('[data-shot]');
    for (i = 0; i < shots.length; i++) shots[i].onclick = function () { shoot_(kind, Number(this.getAttribute('data-shot'))); };
    var send = document.getElementById('fdSend');
    if (send) send.onclick = function () { send_(kind); };
  }
})();
