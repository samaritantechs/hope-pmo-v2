/* fleetdriver -- the car screens on the phone (handbook Parts 279, 281 and 286). A plain ES5 script, no build step: HOPE Calls fetches it as /mod/fleetdriver.js?v=CALL_BUILD the first
   time the car button in the header is pressed, and never before. Bump `var CALL_BUILD` in public/call.html whenever this file changes.

     "so the current switch cycle is of system now we add a car icon one that will only appear on driver roles"      -- the owner, 12 Dec 2026
     "So drivers are field officers - the difference with field officers marked as drivers is the access theyll be autogranted into the fleet mantainance
      build in the future"                                                                                             -- the owner, 22 Dec 2026

   WHERE IT STANDS (Part 289; the owner, 22 Dec 2026: "Magari icon should  go into like its inide system with left navs as the system switch does"). The car button opens the cars as a screen of their
   own, the whole height of the phone, with a menu down the left as the computer system has it: the driver's reports, and for somebody who looks after the cars the day's reports by kind. On a narrow
   screen the menu slides in from the ☰ button; the phone's back button closes the menu first, then the screen. It is the sheet made full height, so the sheet's own back, camera and reload
   rules hold.

   WHAT IT IS. The car of the officer's team and what it has sent today, and one form for each report the old fleet app took: morning and evening kilometres, fuel,
   car wash and faults, each with three photos taken by the camera (public/mod/followupphoto.js, the one camera of the system); and (Part 286, once db/RUN-ME-135 is
   run) a tyre exchange (3 invoice photos), an accident (3 to 6 photos), the equipment check (once a day) and the licence, the last two without photos. THIS FILE
   decides nothing about who may send what: the call door does (api_callFleetMine, api_callFleetSave), and every refusal is shown in the server's own words.

   FOR A HANDSET ON A SLOW LINE. A form keeps what was typed and photographed until it is sent, also when the sheet is closed or the phone's back button is pressed;
   each form carries one report id, so a second press or a lost answer never writes a report twice.

   FOR SOMEBODY WHO LOOKS AFTER THE CARS AND DRIVES NONE (the owner, 22 Dec 2026: "as admin I should see that gateway too.. or we should have it at role access ... For supervisory purposes"):
   FD.watch(), the admin's and a Fleet tick's page: every car of their teams, who drives it, what it sent on a day (arrows go back up to 30 days) and a report's photos when asked
   for. It reads only (api_callFleetWatch, api_callFleetPhoto).

   The page this file runs in provides: srv, DEV, esc, toast, sheetShow, sheetHide, S, BELL_OPEN, CALL_BUILD, $ and document. It adds one global, window.FD. */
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
    /* the old app's other reports: offered only when the server says it can keep them (`more`, db/RUN-ME-135) */
    tyre:      { icon: '🔄', label: 'Ununuzi wa tairi / Tyre exchange', short: 'Tairi / Tyre', once: false, more: true },
    accident:  { icon: '💥', label: 'Ripoti ya ajali / Accident report', short: 'Ajali / Accident', once: false, more: true },
    equipment: { icon: '🧰', label: 'Vifaa vya gari / Equipment check', short: 'Vifaa / Equipment', once: true, more: true },
    licence:   { icon: '📄', label: 'Taarifa za leseni / Licence', short: 'Leseni / Licence', once: false, more: true },
  };
  var ORDER_ = ['morning', 'evening', 'fuel', 'wash', 'fault', 'tyre', 'accident', 'equipment', 'licence'];
  var FAULTS_ = { Engine: 'Injini / Engine', Brakes: 'Breki / Brakes', Tyres: 'Matairi / Tyres', Battery: 'Betri / Battery', Lights: 'Taa na umeme / Lights', Body: 'Bodi / Body', Other: 'Nyingine / Other' };
  /* the server's words (api/_lib/fleet.js: a test holds them equal) */
  var TYRES_ = { FL: 'Mbele kushoto / Front left', FR: 'Mbele kulia / Front right', RL: 'Nyuma kushoto / Rear left', RR: 'Nyuma kulia / Rear right' };
  var ITEMS_ = { spareTyre: 'Spare tyre ipo / Spare tyre', wheelSpanner: 'Spana ya gurudumu / Wheel spanner', triangle: 'Triangle', fireExtinguisher: 'Kizima moto / Fire extinguisher' };
  var LICENCE_ = { valid: 'Halali / Valid', expiring: 'Inakaribia kuisha / Expiring', expired: 'Imeisha / Expired' };
  var PHOTOLESS_ = { equipment: true, licence: true };
  var SLOTS_MOST = 6;      // the most photos a report takes: an accident's

  function say_(e) { return String((e && e.message) || e || ''); }
  function num_(v) { return Number(v || 0).toLocaleString('en-US'); }
  function time_(iso) { var d = new Date(iso); if (isNaN(d.getTime())) return ''; return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  /** A day key ("2027-06-05") as words, the year said. */
  function date_(key) { var p = String(key || '').split('-'); return p.length === 3 ? Number(p[2]) + ' ' + MONTHS_[Number(p[1]) - 1] + ' ' + p[0] : ''; }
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
      '#fdRoot .fdback{margin-bottom:8px;min-height:36px}' +
      '#fwRoot .fwday{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px;font-size:14px}' +
      '#fwRoot .fwday .btn{width:auto;flex:0 0 auto;min-width:56px;min-height:44px;margin:0;padding:6px 14px}' +
      '#fwRoot .fwcar{margin-top:12px}' +
      '#fwRoot .fwhead{font-weight:800;font-size:14.5px}' +
      '#fwRoot .fwwho{font-size:12.5px;color:var(--mut);margin:2px 0 4px}' +
      '#fwRoot .fwrep{border-top:1px solid var(--line);padding:4px 0 6px}' +
      '#fwRoot .fwsub{font-size:12px;color:var(--mut)}' +
      '#fwRoot .fwnote{font-size:13px;margin:2px 0;overflow-wrap:anywhere}' +
      '#fwRoot .fwrep .linkbtn{min-height:36px}' +
      '#fwRoot .fwpics img{display:block;width:100%;border-radius:10px;margin-top:8px}' +
      /* the cars as a screen of their own: the sheet made full height, the menu down the left (the computer system's own dark bar), a top bar with the page's name */
      '.sheet-panel.fdfull{position:relative;height:100%;max-height:100%;border-radius:0;padding:0;overflow:hidden;display:flex;flex-direction:column}' +
      '.sheet-panel.fdfull .sheet-handle{display:none}' +
      '.sheet-panel.fdfull .close-sheet{top:calc(11px + env(safe-area-inset-top,0px));right:12px;z-index:1}' +
      '.sheet-panel.fdfull #sheetBody{flex:1 1 auto;min-height:0;display:flex}' +
      '#fdShell{position:relative;flex:1 1 auto;min-width:0;display:flex;min-height:0}' +
      '#fdShell .fdside{width:244px;flex:0 0 auto;box-sizing:border-box;background:var(--b900);color:#cfe0ff;display:flex;flex-direction:column;' +
        'padding:calc(16px + env(safe-area-inset-top,0px)) 12px calc(14px + env(safe-area-inset-bottom,0px))}' +
      '#fdShell .fdbrand{color:#fff;font-weight:800;font-size:14px;line-height:1.35}' +
      '#fdShell .fdbrand small{display:block;color:var(--b300);font-weight:500;font-size:11px;margin-top:2px}' +
      '#fdShell .fdnav{margin-top:12px;display:flex;flex-direction:column;gap:2px;flex:1 1 auto;overflow-y:auto;min-height:0}' +
      '#fdShell .fdnav button{display:flex;align-items:center;gap:9px;width:100%;box-sizing:border-box;min-height:44px;flex:0 0 auto;text-align:left;background:transparent;border:0;color:#cfe0ff;' +
        'padding:8px 11px;border-radius:9px;font:inherit;font-size:13px;font-weight:600;cursor:pointer}' +
      '#fdShell .fdnav button.on{background:#fff;color:var(--b800)}' +
      '#fdShell .fdi{flex:0 0 20px;text-align:center}' +
      '#fdShell .fdw{flex:1 1 auto;min-width:0}' +
      '#fdShell .fdtick{color:#4ADE80;font-weight:800}' +
      '#fdShell .fddraft{color:#FBBF24;font-size:11px}' +
      '#fdShell .fdn{min-width:19px;padding:0 5px;border-radius:99px;background:rgba(255,255,255,.16);color:#fff;font-size:11px;line-height:19px;text-align:center}' +
      '#fdShell .fdnav button.on .fdtick{color:var(--ok)}' +
      '#fdShell .fdnav button.on .fdn{background:var(--b50);color:var(--b800)}' +
      '#fdShell .fdgroup{padding:14px 11px 4px;font-size:10px;font-weight:700;letter-spacing:.06em;color:var(--b300);text-transform:uppercase}' +
      '#fdShell .fdfoot{border-top:1px solid rgba(255,255,255,.12);padding-top:11px;margin-top:10px}' +
      '#fdShell .fdfoot b{display:block;color:#fff;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '#fdShell .fdfoot span{display:block;font-size:11px;color:var(--b300)}' +
      '#fdShell .fdfoot button{display:block;width:100%;min-height:44px;margin-top:8px;border:0;border-radius:9px;background:rgba(255,255,255,.1);color:#fff;font:inherit;font-size:13px;font-weight:700;cursor:pointer}' +
      '#fdShell .fdscrim{display:none;position:absolute;inset:0;background:rgba(8,17,34,.45);z-index:2}' +
      '#fdShell .fdmain{flex:1 1 auto;min-width:0;display:flex;flex-direction:column}' +
      '#fdShell .fdtop{display:flex;align-items:center;gap:10px;background:var(--card);border-bottom:1px solid var(--line);padding:calc(8px + env(safe-area-inset-top,0px)) 54px 8px 10px}' +
      '#fdShell .fdtop h1{flex:1 1 auto;min-width:0;margin:0;font-size:15.5px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '#fdShell .fdmenu{display:none;flex:0 0 auto;width:44px;height:44px;padding:0;border-radius:10px;border:1.5px solid var(--line);background:#fff;color:var(--ink);font-size:19px;line-height:1;cursor:pointer;align-items:center;justify-content:center}' +
      '#fdShell .fdbody{flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:12px 16px calc(28px + env(safe-area-inset-bottom,0px))}' +
      '#fdShell .fdbody>div{max-width:560px;margin:0 auto}' +
      '@media (max-width:820px){' +
        '#fdShell .fdside{position:absolute;left:0;top:0;bottom:0;z-index:3;transform:translateX(-101%);visibility:hidden;transition:transform .2s ease,visibility 0s .2s;box-shadow:0 0 40px rgba(0,0,0,.35)}' +
        '#fdShell.fdnavopen .fdside{transform:none;visibility:visible;transition:transform .2s ease}' +
        '#fdShell.fdnavopen .fdscrim{display:block}' +
        '#fdShell .fdmenu{display:flex}' +
      '}'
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
  function pageHtml_() {
    // a form before the car's page has arrived shows the loading line (or the fault and its retry), and is drawn when the car is known
    if (!ST.form || !ST.mine) return homeHtml_();
    if (KINDS_[ST.form].once && sentOf_(ST.form).length && !ST.sending[ST.form]) return doneHtml_(ST.form);
    return formHtml_(ST.form);
  }
  function draw_() { return paint_(pageHtml_()); }
  /** A once-a-day report already sent today: said, not asked again (the server would refuse it). */
  function doneHtml_(kind) {
    return '<button type="button" class="linkbtn fdback" id="fdBack">← Rudi / Back</button><div class="sheet-card"><div class="sheet-title">' + KINDS_[kind].icon + ' ' + esc(KINDS_[kind].label) + '</div>'
      + '<div class="hxnote">✓ Imetumwa leo / Sent today · ' + line_(kind) + '</div></div>';
  }

  /* ------------------------------------------------------------------ the cars' own screen and its menu (handbook Part 289) */
  /* `page` is what is shown: 'today', a report kind, or 'watch' (the teams' cars); `menu` the side menu slid in (narrow screens); `watched` the teams' cars have been asked for in this visit. */
  var SH = { page: '', menu: false, watched: false };
  /* the teams' cars by kind of report, for somebody who looks after them: the same day's answer, drawn by kind (nothing more is asked of the server) */
  var WNAV_ = [['', '🚗', 'Magari yote / All cars'], ['km', '🛣️', 'Kilomita / Kilometres'], ['fuel', '⛽', 'Mafuta / Fuel'], ['wash', '🧽', 'Kuosha / Car wash'],
    ['fault', '🔧', 'Hitilafu / Faults'], ['tyre', '🔄', 'Tairi / Tyres'], ['accident', '💥', 'Ajali / Accidents'], ['equipment', '🧰', 'Vifaa / Equipment'], ['licence', '📄', 'Leseni / Licences']];
  function driver_() { return !!(S.boot && S.boot.driverOf); }
  function watcher_() { return !!(S.boot && S.boot.carWatch); }
  /* The menus of the teams' cars a person holds (handbook Part 290: Roles & access ticks them one by one): the start-up's carParts, and the answer's own parts once it has come. */
  function partsHeld_() { return (WT.data && WT.data.parts) || (S.boot && S.boot.carParts) || null; }
  function watchNav_() {
    var held = partsHeld_();
    if (!held) return WNAV_;
    return WNAV_.filter(function (n) { return held.indexOf(n[0] || 'cars') >= 0; });
  }
  function watchFirst_() { var w = watchNav_(); return 'watch:' + (w.length ? w[0][0] : ''); }
  function shellHtml_() {
    var b = S.boot || {};
    var who = driver_() ? 'Dereva / Driver · ' + b.driverOf : (b.role || '');
    return '<div id="fdShell"><aside class="fdside"><div class="fdbrand">HOPE MICROCREDIT<small>Fleet Maintenance</small></div><nav class="fdnav" id="fdNav"></nav>'
      + '<div class="fdfoot"><b>' + esc(b.name || '') + '</b><span>' + esc(who) + '</span><button type="button" id="fdCalls">📞 Simu / Calls</button></div></aside>'
      + '<div class="fdscrim" id="fdScrim"></div>'
      + '<div class="fdmain"><div class="fdtop"><button type="button" class="fdmenu" id="fdMenu" title="Menyu / Menu" aria-label="Menyu / Menu">☰</button><h1 id="fdTitle"></h1></div>'
      + '<div class="fdbody" id="fdBody"></div></div></div>';
  }
  function navItem_(go, icon, words, on, mark) {
    return '<button type="button" data-go="' + go + '"' + (on ? ' class="on" aria-current="page"' : '') + '><span class="fdi">' + icon + '</span><span class="fdw">' + esc(words) + '</span>' + mark + '</button>';
  }
  function navDraw_() {
    var nav = document.getElementById('fdNav');
    if (!nav) return;
    var out = '', i, k;
    if (driver_() || !watcher_()) {
      out += '<div class="fdgroup">Gari langu / My car</div>' + navItem_('today', '🚗', 'Leo / Today', SH.page === 'today', '');
      for (i = 0; (!ST.mine || ST.mine.car) && i < ORDER_.length; i++) {
        k = ORDER_[i];
        if (!offered_(k)) continue;
        var draft = ST.drafts[k] && ST.drafts[k].shots.filter(Boolean).length > 0;
        out += navItem_(k, KINDS_[k].icon, KINDS_[k].short, SH.page === k,
          sentOf_(k).length ? '<span class="fdtick" title="Imetumwa / Sent">✓</span>' : draft ? '<span class="fddraft" title="Haijatumwa / Not sent yet">●</span>' : '');
      }
    }
    if (watcher_()) {
      out += '<div class="fdgroup">Magari ya timu / Teams’ cars</div>';
      var mine = watchNav_();
      for (i = 0; i < mine.length; i++) {
        var n = countOf_(mine[i][0]);
        out += navItem_('watch:' + mine[i][0], mine[i][1], mine[i][2], SH.page === 'watch' && WT.kind === mine[i][0], n ? '<span class="fdn">' + n + '</span>' : '');
      }
    }
    nav.innerHTML = out;
    var taps = nav.querySelectorAll('[data-go]');
    for (i = 0; i < taps.length; i++) taps[i].onclick = function () { menuShut_(); go_(this.getAttribute('data-go')); };
  }
  function titleDraw_() {
    var h = document.getElementById('fdTitle'), i, words = '';
    if (!h) return;
    if (SH.page === 'today') words = 'Gari / My car';
    else if (SH.page === 'watch') { for (i = 0; i < WNAV_.length; i++) if (WNAV_[i][0] === WT.kind) words = WT.kind ? WNAV_[i][2] : 'Magari / Cars'; }
    else if (KINDS_[SH.page]) words = KINDS_[SH.page].short;
    h.textContent = words;
  }
  /** One page of the cars' screen: 'today', a report kind, or 'watch:<kind>' (the teams' cars, all or one kind). */
  function go_(page) {
    var body = document.getElementById('fdBody');
    if (!body) return;
    if (page.indexOf('watch') === 0) {
      SH.page = 'watch'; ST.form = null; WT.kind = page.split(':')[1] || '';
      body.innerHTML = '<div id="fwRoot"></div>';
      titleDraw_(); navDraw_();
      if (SH.watched) watchDraw_(); else { SH.watched = true; watchLoad_(); }
    } else {
      SH.page = page; ST.form = page === 'today' ? null : page;
      body.innerHTML = '<div id="fdRoot"></div>';
      titleDraw_(); navDraw_();
      draw_();
      if (page === 'today' || !ST.mine) load_();
    }
    body.scrollTop = 0;
  }
  /* The menu slides in over the page on a narrow screen. Its own history entry (still marked as the sheet's) lets the phone's back button close it first. */
  function menuOpen_() {
    var sh = document.getElementById('fdShell');
    if (!sh || SH.menu) return;
    SH.menu = true;
    sh.classList.add('fdnavopen');
    try { history.pushState({ hopeSheet: 1, fdMenu: 1 }, ''); } catch (e) {}
  }
  function menuHide_() {
    SH.menu = false;
    var sh = document.getElementById('fdShell');
    if (sh) sh.classList.remove('fdnavopen');
  }
  /** Closed by a tap: the history entry the menu added is taken away again. */
  function menuShut_() {
    if (!SH.menu) return;
    menuHide_();
    try { history.back(); } catch (e) {}
  }
  window.addEventListener('popstate', function (e) { if (SH.menu && !(e && e.state && e.state.fdMenu)) menuHide_(); });
  /** Back to the calls: the whole screen closes, with the menu's history entry and the sheet's own. */
  function leave_() {
    if (!SH.menu) { sheetHide(); return; }
    menuHide_();
    sheetHide(true);
    try { history.go(-2); } catch (e) {}
  }
  function enter_(page) {
    css_();
    BELL_OPEN = false;
    S.curRef = null;
    SH.page = ''; SH.menu = false; SH.watched = false;
    // a new visit looks at the teams' cars of today again (a photo already fetched stays fetched); an answer still on its way from the last visit is dropped
    WT.tok++; WT.day = ''; WT.data = null; WT.err = ''; WT.loading = false; WT.kind = '';
    $('#sheetBody').innerHTML = shellHtml_();
    sheetShow(true);
    document.getElementById('fdMenu').onclick = menuOpen_;
    document.getElementById('fdScrim').onclick = menuShut_;
    document.getElementById('fdCalls').onclick = leave_;
    go_(page);
  }

  /** Signing out: what one driver typed and saw is not the next person's, nor the cars a supervisor looked at. */
  FD.forget = function () { ST.tok++; ST.mine = null; ST.err = ''; ST.form = null; ST.drafts = {}; ST.sending = {}; SH.page = ''; SH.menu = false; SH.watched = false; WT.tok++; WT.data = null; WT.err = ''; WT.day = ''; WT.kind = ''; WT.loading = false; WT.shown = {}; WT.pics = {}; };

  /** Opens the driver's car screen; a form that was not sent is shown again as it was left. */
  FD.open = function () {
    var page = ST.form || 'today';
    enter_(page);
    if (page !== 'today' && ST.mine) load_();
  };
  function load_() {
    var tok = ++ST.tok;
    ST.err = '';
    srv('api_callFleetMine', DEV).then(function (d) {
      if (tok !== ST.tok) return;
      if (!d || d.ok === false) throw new Error((d && d.error) || 'Haikufaulu / It did not work');
      var first = !ST.mine;
      ST.mine = d;
      if (!ST.form || first) draw_();
      navDraw_();
    }).catch(function (e) {
      if (tok !== ST.tok) return;
      ST.err = say_(e);
      if (!ST.form || !ST.mine) draw_();
    });
  }

  /* ------------------------------------------------------------------ the car's page */
  function sentOf_(kind) { var out = [], rows = (ST.mine && ST.mine.sent) || []; for (var i = 0; i < rows.length; i++) if (rows[i].kind === kind) out.push(rows[i]); return out; }
  function offered_(kind) { return !KINDS_[kind].more || !!(ST.mine && ST.mine.more); }
  function line_(kind) {
    var rows = sentOf_(kind);
    if (!rows.length) return '<span style="color:var(--mut)">—</span>';
    if (kind === 'tyre') { var t = 0; for (var k = 0; k < rows.length; k++) t += rows[k].cost || 0; return rows.length + ' · TZS ' + num_(t); }
    if (kind === 'accident' || kind === 'equipment' || kind === 'licence') return '✓ ' + time_(rows[rows.length - 1].at) + (rows.length > 1 ? ' · ' + rows.length : '');
    if (kind === 'morning' || kind === 'evening') return '✓ ' + time_(rows[0].at) + ' · km ' + num_(rows[0].odometer);
    if (kind === 'wash') return '✓ ' + time_(rows[0].at) + ' · TZS ' + num_(rows[0].cost);
    if (kind === 'fuel') { var l = 0, c = 0; for (var i = 0; i < rows.length; i++) { l += rows[i].litres || 0; c += rows[i].cost || 0; } return rows.length + ' · ' + num_(l) + ' L · TZS ' + num_(c); }
    return String(rows.length);
  }
  function homeHtml_() {
    var m = ST.mine, head = '';
    if (!m) {
      return head + (ST.err
        ? '<div class="err">' + esc(ST.err) + '</div><button type="button" class="btn btn-ghost hxtry" id="fdTry">Jaribu tena / Try again</button>'
        : '<div class="hxnote">Inapakia… / Loading…</div>');
    }
    if (!m.car) return head + '<div class="sheet-sub">Timu / Team ' + esc(m.team || '') + '</div><div class="hxnote">' + esc(m.note || '') + '</div>';
    var out = head + '<div class="sheet-sub">Timu / Team ' + esc(m.team) + ' · ' + esc(m.car.plate) + (m.car.odometer == null ? '' : ' · km ' + num_(m.car.odometer)) + '</div>'
      + (ST.err ? '<div class="err">' + esc(ST.err) + '</div>' : '')
      + '<div class="sheet-card" style="margin-top:12px"><div class="hxnote" style="margin:0 0 4px">Leo / Today</div>';
    for (var i = 0; i < ORDER_.length; i++) {
      var kk = ORDER_[i];
      // the daily ones are always listed; a tyre, an accident or a licence only when one was sent today
      if (!offered_(kk) || ((kk === 'tyre' || kk === 'accident' || kk === 'licence') && !sentOf_(kk).length)) continue;
      out += '<div class="factrow"><span>' + esc(KINDS_[kk].short) + '</span><span>' + line_(kk) + '</span></div>';
    }
    out += '</div><div class="fdgrid">';
    for (var j = 0; j < ORDER_.length; j++) {
      var k = ORDER_[j];
      if (!offered_(k)) continue;
      var done = KINDS_[k].once && sentOf_(k).length > 0, draft = ST.drafts[k] && (ST.drafts[k].shots.filter(Boolean).length > 0);
      out += '<button type="button" class="btn" data-kind="' + k + '"' + (done ? ' disabled' : '') + '><span class="fdico">' + KINDS_[k].icon + '</span><span>' + esc(KINDS_[k].short) + '</span>'
        + (done ? '<span>✓ Imetumwa / Sent</span>' : draft ? '<span style="color:var(--warn)">Haijatumwa / Not sent yet</span>' : '') + '</button>';
    }
    return out + '</div>';
  }

  /* ------------------------------------------------------------------ the forms */
  function draft_(kind) {
    var d = ST.drafts[kind];
    if (!d) d = ST.drafts[kind] = { report: uuid_(), vals: kind === 'accident' ? { fdDate: (ST.mine && ST.mine.day) || '' } : {}, shots: [], faults: [{ type: 'Engine', description: '' }], err: '', slots: 3 };
    return d;
  }
  function field_(id, label, val, mode, note) {
    return '<div class="fld"><label for="' + id + '">' + label + '</label><input id="' + id + '" data-val="' + id + '" type="text" inputmode="' + mode + '" autocomplete="off" value="' + esc(val || '') + '">'
      + (note ? '<div class="note">' + note + '</div>' : '') + '</div>';
  }
  function typed_(id, label, val, type) {
    return '<div class="fld"><label for="' + id + '">' + label + '</label><input id="' + id + '" data-val="' + id + '" type="' + type + '" value="' + esc(val || '') + '"></div>';
  }
  function area_(id, label, val, max) {
    return '<div class="fld"><label for="' + id + '">' + label + '</label><textarea id="' + id + '" rows="2" maxlength="' + max + '" data-val="' + id + '">' + esc(val || '') + '</textarea></div>';
  }
  function choose_(id, label, words, val) {
    var out = '<div class="fld"><label for="' + id + '">' + label + '</label><select id="' + id + '" data-val="' + id + '"><option value="">Chagua / Choose</option>';
    for (var k in words) out += '<option value="' + k + '"' + (val === k ? ' selected' : '') + '>' + esc(words[k]) + '</option>';
    return out + '</select></div>';
  }
  function ticks_(list, v) {
    var out = '<div class="fld">';
    for (var i = 0; i < list.length; i++) out += '<label class="fdchk"><input type="checkbox" data-val="' + list[i][0] + '"' + (v[list[i][0]] ? ' checked' : '') + '><span>' + esc(list[i][1]) + '</span></label>';
    return out + '</div>';
  }
  function shotsHtml_(kind, d) {
    if (PHOTOLESS_[kind]) return '';
    var n = kind === 'accident' ? d.slots : 3;
    var say = kind === 'accident' ? 'Picha 3 hadi 6 za ajali / 3 to 6 photos of the accident' : kind === 'tyre' ? 'Picha 3 za ankara ya tairi / 3 photos of the tyre invoice' : 'Picha 3 za kamera / 3 camera photos';
    var out = '<div class="fld"><label>' + say + '</label><div class="fdshots">';
    for (var i = 0; i < n; i++) {
      out += '<button type="button" class="fdshot" data-shot="' + i + '">' + (d.shots[i]
        ? '<img alt="Picha / Photo ' + (i + 1) + '" src="' + esc(d.shots[i]) + '"><span class="fdagain">Piga tena / Retake</span>'
        : '<span style="font-size:22px">📷</span><span>Picha / Photo ' + (i + 1) + '</span>') + '</button>';
    }
    out += '</div></div>';
    if (kind === 'accident' && n < SLOTS_MOST) out += '<button type="button" class="btn btn-ghost hxtry" id="fdMoreShot">+ Ongeza picha / Add a photo</button>';
    return out;
  }
  function formHtml_(kind) {
    var d = draft_(kind), v = d.vals, m = ST.mine, car = m && m.car;
    var last = car && car.odometer != null ? 'Mwisho / Last: km ' + num_(car.odometer) : '';
    var out = '<button type="button" class="linkbtn fdback" id="fdBack">← Rudi / Back</button>'
      + '<div class="sheet-title">' + KINDS_[kind].icon + ' ' + esc(KINDS_[kind].label) + '</div>'
      + (car ? '<div class="sheet-sub">' + esc(car.plate) + '</div>' : '');
    if (kind === 'morning' || kind === 'evening') out += field_('fdKm', 'Kilomita kwenye gari / Kilometres on the car', v.fdKm, 'numeric', last);
    if (kind === 'morning') out += ticks_([['fdOil', 'Mafuta ya injini sawa / Engine oil OK'], ['fdWater', 'Maji ya rejeta sawa / Coolant water OK'], ['fdTyres', 'Matairi sawa / Tyres OK']], v);
    if (kind === 'tyre') out += choose_('fdSide', 'Tairi lipi / Which tyre', TYRES_, v.fdSide) + field_('fdCost', 'Gharama ya tairi / Tyre cost (TZS)', v.fdCost, 'numeric', '');
    if (kind === 'accident') {
      // the old app asked who reports and their position: the driver, as signed in
      out += '<div class="hxnote">Dereva / Driver: ' + esc((S.boot && S.boot.name) || '') + '</div>'
        + typed_('fdDate', 'Tarehe ya ajali / Date of the accident', v.fdDate, 'date') + typed_('fdTime', 'Saa ya ajali / Time of the accident', v.fdTime, 'time')
        + field_('fdPlace', 'Mahali pa ajali / Place', v.fdPlace, 'text', '') + field_('fdActivity', 'Ulikuwa unafanya nini / What you were doing', v.fdActivity, 'text', '')
        + field_('fdType', 'Aina ya ajali / Kind of accident', v.fdType, 'text', '') + area_('fdStory', 'Kilichotokea / What happened', v.fdStory, 1000)
        + area_('fdCause', 'Chanzo cha ajali / Cause', v.fdCause, 300) + area_('fdDamage', 'Majeraha au uharibifu / Injury or damage', v.fdDamage, 300)
        + ticks_([['fdMedical', 'Matibabu yametolewa / Medical treatment given'], ['fdPolice', 'Polisi wamearifiwa / Police told']], v)
        + area_('fdWitness', 'Mashahidi / Witnesses', v.fdWitness, 300);
    }
    if (kind === 'equipment') { var items = []; for (var e in ITEMS_) items.push(['fd_' + e, ITEMS_[e]]); out += ticks_(items, v); }
    if (kind === 'licence') {
      var lic = m && m.licence;
      if (lic) out += '<div class="hxnote">Iliyoandikwa / On file: ' + esc(lic.number) + ' · ' + esc(date_(lic.expiry)) + ' · ' + esc(LICENCE_[lic.status] || '') + '</div>';
      out += field_('fdLic', 'Namba ya leseni / Licence number', v.fdLic, 'text', '') + typed_('fdExpiry', 'Tarehe ya mwisho / Expiry date', v.fdExpiry, 'date')
        + choose_('fdStatus', 'Hali ya leseni / Licence status', LICENCE_, v.fdStatus);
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
    } else if (kind !== 'accident' && kind !== 'licence') {
      out += area_('fdNote', 'Maoni / Comments', v.fdNote, 300);
    }
    out += shotsHtml_(kind, d)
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
    var said = function (x) { return !!String(x == null ? '' : x).trim(); };
    if (kind === 'tyre') {
      if (!said(v.fdSide)) return 'Chagua tairi lililobadilishwa. / Choose the tyre that was changed.';
      if (!(Number(digits(v.fdCost)) > 0)) return 'Andika gharama kwa TZS. / Type the cost in TZS.';
    }
    if (kind === 'accident') {
      if (!said(v.fdDate)) return 'Weka tarehe ya ajali. / Enter the date of the accident.';
      if (!said(v.fdTime)) return 'Weka saa ya ajali. / Enter the time of the accident.';
      if (!said(v.fdPlace)) return 'Andika mahali pa ajali. / Say where the accident happened.';
      if (!said(v.fdActivity)) return 'Andika ulikuwa unafanya nini. / Say what you were doing.';
      if (!said(v.fdType)) return 'Andika aina ya ajali. / Say what kind of accident it was.';
      if (!said(v.fdStory)) return 'Eleza kilichotokea. / Describe what happened.';
    }
    if (kind === 'licence') {
      if (!said(v.fdLic)) return 'Andika namba ya leseni. / Type the licence number.';
      if (!said(v.fdExpiry)) return 'Weka tarehe ya mwisho ya leseni. / Enter the date the licence expires.';
      if (!said(v.fdStatus)) return 'Chagua hali ya leseni. / Choose the licence status.';
    }
    var shots = d.shots.filter(Boolean);
    if (!PHOTOLESS_[kind] && shots.length < 3) return 'Piga picha 3 kwanza. / Take the 3 photos first.';
    var p = { report: d.report, kind: kind, note: v.fdNote || '' };
    if (!PHOTOLESS_[kind]) p.photos = shots.slice(0, kind === 'accident' ? SLOTS_MOST : 3);
    if (kind === 'tyre') { p.side = v.fdSide; p.cost = v.fdCost; }
    if (kind === 'equipment') for (var e in ITEMS_) p[e] = v['fd_' + e] === true;
    if (kind === 'licence') { p.number = v.fdLic; p.expiry = v.fdExpiry; p.status = v.fdStatus; delete p.note; }
    if (kind === 'accident') {
      p.date = v.fdDate; p.time = v.fdTime; p.location = v.fdPlace; p.activity = v.fdActivity; p.type = v.fdType; p.note = v.fdStory;
      p.cause = v.fdCause; p.damage = v.fdDamage; p.witnesses = v.fdWitness; p.medical = v.fdMedical === true; p.police = v.fdPolice === true;
    }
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
      if (ST.form === kind) { go_('today'); return; }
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
    for (i = 0; i < tiles.length; i++) tiles[i].onclick = function () { go_(this.getAttribute('data-kind')); };
    var back = document.getElementById('fdBack');
    if (back) back.onclick = function () { go_('today'); };
    var vals = root.querySelectorAll('[data-val]');
    for (i = 0; i < vals.length; i++) {
      el = vals[i];
      el.oninput = el.onchange = function () { draft_(kind).vals[this.getAttribute('data-val')] = this.type === 'checkbox' ? this.checked : this.value; };
    }
    var faults = root.querySelectorAll('[data-fault]');
    for (i = 0; i < faults.length; i++) faults[i].oninput = faults[i].onchange = function () { draft_(kind).faults[Number(this.getAttribute('data-fault'))][this.getAttribute('data-key')] = this.value; };
    var more = document.getElementById('fdMore');
    if (more) more.onclick = function () { draft_(kind).faults.push({ type: 'Engine', description: '' }); draw_(); };
    var moreShot = document.getElementById('fdMoreShot');
    if (moreShot) moreShot.onclick = function () { var x = draft_(kind); if (x.slots < SLOTS_MOST) x.slots++; draw_(); };
    var shots = root.querySelectorAll('[data-shot]');
    for (i = 0; i < shots.length; i++) shots[i].onclick = function () { shoot_(kind, Number(this.getAttribute('data-shot'))); };
    var send = document.getElementById('fdSend');
    if (send) send.onclick = function () { send_(kind); };
  }

  /* ------------------------------------------------------------------ the teams' cars, to look at (handbook Part 281) */
  /* `data` is the server's last answer, `day` the day asked for ('' is today), `shown` the reports whose photos are open and `pics` what has been fetched of them. A day's cars are drawn
     only under that day's own date: while another day is being fetched, or when it could not be, the last day's cars are not shown under the new one. */
  var WT = { data: null, err: '', day: '', kind: '', tok: 0, loading: false, shown: {}, pics: {} };
  var MONTHS_ = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  FD.watch = function () { enter_(watchFirst_()); };
  function kindsOf_(f) { if (!f) return null; var o = {}; if (f === 'km') { o.morning = 1; o.evening = 1; } else o[f] = 1; return o; }
  /** How many reports of a kind the day on screen holds (the menu's little number). */
  function countOf_(f) {
    var want = kindsOf_(f), d = WT.data, n = 0, i, j;
    if (!want || !d || WT.loading || d.day !== (WT.day || d.day)) return 0;
    for (i = 0; i < (d.cars || []).length; i++) for (j = 0; j < d.cars[i].sent.length; j++) if (want[d.cars[i].sent[j].kind]) n++;
    return n;
  }
  function watchDraw_() {
    var root = document.getElementById('fwRoot');
    if (!root) return;
    root.innerHTML = watchHtml_();
    watchWire_();
  }
  function watchLoad_() {
    var tok = ++WT.tok;
    WT.err = ''; WT.loading = true;
    watchDraw_();
    navDraw_();
    srv('api_callFleetWatch', DEV, WT.day ? { day: WT.day } : {}).then(function (d) {
      if (tok !== WT.tok) return;
      if (!d || d.ok === false) throw new Error((d && d.error) || 'Haikufaulu / It did not work');
      WT.data = d; WT.day = d.day; WT.loading = false;
      // a tick taken off since the start: the menu shown is one the person still holds
      var held = watchNav_();
      if (held.length && !held.some(function (n) { return n[0] === WT.kind; })) WT.kind = held[0][0];
      titleDraw_();
      watchDraw_();
      navDraw_();
    }).catch(function (e) {
      if (tok !== WT.tok) return;
      WT.err = say_(e); WT.loading = false;
      watchDraw_();
    });
  }
  function dayAdd_(key, n) { var p = String(key).split('-'); return new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2]) + n)).toISOString().slice(0, 10); }
  function dayWords_(key, today) {
    var p = String(key).split('-'), s = Number(p[2]) + ' ' + MONTHS_[Number(p[1]) - 1];
    return key === today ? 'Leo / Today · ' + s : key === dayAdd_(today, -1) ? 'Jana / Yesterday · ' + s : s;
  }
  /** A fault note reads "Tyres - ..." as the server keeps it: the kind is shown in both languages, as the driver chose it. */
  function faultWords_(note) {
    var at = String(note).indexOf(' - '), key = at > 0 ? String(note).slice(0, at) : '';
    return FAULTS_[key] ? FAULTS_[key] + ': ' + String(note).slice(at + 3) : String(note);
  }
  function picsHtml_(r) {
    var p = WT.pics[r.report], open = WT.shown[r.report];
    if (!r.photos) return '';
    if (!open) return '<button type="button" class="linkbtn" data-pics="' + esc(r.report) + '" data-n="' + r.photos + '">📷 Picha / Photos (' + r.photos + ')</button>';
    var out = '<div class="fwpics">';
    for (var i = 0; p && i < p.urls.length; i++) out += '<img alt="Picha / Photo ' + (i + 1) + '" src="' + esc(p.urls[i]) + '">';
    if (p && p.loading) out += '<div class="hxnote">Inapakia picha… / Loading the photos…</div>';
    if (p && p.err) out += '<div class="err">' + esc(p.err) + '</div><button type="button" class="linkbtn" data-pics="' + esc(r.report) + '" data-n="' + r.photos + '">Jaribu tena / Try again</button>';
    return out + '<button type="button" class="linkbtn" data-shut="' + esc(r.report) + '">Funga picha / Close the photos</button></div>';
  }
  /** What a tyre, accident, equipment or licence report said, in lines. */
  function moreHtml_(r) {
    var x = r.details, out = '', line = function (words) { if (words) out += '<div class="fwnote">' + esc(words) + '</div>'; };
    if (!x) return '';
    if (r.kind === 'accident') {
      line([x.type, x.location].filter(Boolean).join(' · '));
      line(x.activity && 'Alikuwa / Was: ' + x.activity);
      line(x.cause && 'Chanzo / Cause: ' + x.cause);
      line(x.damage && 'Majeraha au uharibifu / Injury or damage: ' + x.damage);
      line('Matibabu / Medical ' + (x.medical ? '✓' : '—') + ' · Polisi / Police ' + (x.police ? '✓' : '—'));
      line(x.witnesses && 'Mashahidi / Witnesses: ' + x.witnesses);
    }
    if (r.kind === 'equipment') { var all = []; for (var e in ITEMS_) all.push(ITEMS_[e] + (x[e] ? ' ✓' : ' ✗')); line(all.join(' · ')); }
    if (r.kind === 'licence') line([x.number, date_(x.expiry), LICENCE_[x.status] || ''].filter(Boolean).join(' · '));
    return out;
  }
  function reportHtml_(r, car) {
    var k = KINDS_[r.kind] || { icon: '•', short: r.kind };
    var x = r.details || {};
    var fig = r.kind === 'morning' || r.kind === 'evening' ? 'km ' + num_(r.odometer)
      : r.kind === 'fuel' ? num_(r.litres) + ' L · TZS ' + num_(r.cost)
        : r.kind === 'wash' ? 'TZS ' + num_(r.cost)
          : r.kind === 'tyre' ? esc(TYRES_[x.side] || '') + ' · TZS ' + num_(r.cost)
            : r.kind === 'accident' ? esc(date_(x.date) + ' ' + (x.time || '')) : '';
    var out = '<div class="fwrep"><div class="factrow"><span>' + k.icon + ' ' + esc(k.short) + ' · ' + time_(r.at) + '</span><span>' + fig + '</span></div>';
    if (r.checks) out += '<div class="fwsub">Mafuta ya injini / Oil ' + (r.checks.oil ? '✓' : '—') + ' · Maji / Water ' + (r.checks.water ? '✓' : '—') + ' · Matairi / Tyres ' + (r.checks.tyres ? '✓' : '—') + '</div>';
    out += moreHtml_(r);
    for (var i = 0; i < (r.notes || []).length; i++) out += '<div class="fwnote">' + esc(r.kind === 'fault' ? faultWords_(r.notes[i]) : r.notes[i]) + '</div>';
    if (r.by && r.by !== car.driver) out += '<div class="fwsub">' + esc(r.by) + '</div>';
    return out + picsHtml_(r) + '</div>';
  }
  /* true when the person holds at least one kind of report (not only the list of cars) */
  function reads_() { var held = partsHeld_(); return !held || held.some(function (p) { return p !== 'cars'; }); }
  function watchHtml_() {
    var d = WT.data, head = '';
    var err = WT.err ? '<div class="err">' + esc(WT.err) + '</div><button type="button" class="btn btn-ghost hxtry" id="fwTry">Jaribu tena / Try again</button>' : '';
    if (!d) return head + (err || '<div class="hxnote">Inapakia… / Loading…</div>');
    var day = WT.day || d.day, first = dayAdd_(d.today, 1 - d.days);
    var out = head + '<div class="fwday"><button type="button" class="btn btn-ghost" id="fwPrev" aria-label="Siku iliyotangulia / Day before"' + (day <= first ? ' disabled' : '') + '>◀</button>'
      + '<b>' + esc(dayWords_(day, d.today)) + '</b>'
      + '<button type="button" class="btn btn-ghost" id="fwNext" aria-label="Siku inayofuata / Day after"' + (day >= d.today ? ' disabled' : '') + '>▶</button></div>' + err;
    if (WT.loading) return out + '<div class="hxnote">Inapakia… / Loading…</div>';
    if (d.day !== day) return out;
    var cars = d.cars || [];
    if (!cars.length) return out + '<div class="hxnote">Hakuna gari lililowekwa kwa timu zako bado. / No car has been set for your teams yet.</div>';
    var want = kindsOf_(WT.kind);
    if (want) {
      var kept = [], n = 0;
      for (var a = 0; a < cars.length; a++) {
        var some = [], only = {}, key;
        for (var b = 0; b < cars[a].sent.length; b++) if (want[cars[a].sent[b].kind]) some.push(cars[a].sent[b]);
        if (!some.length) continue;
        for (key in cars[a]) only[key] = cars[a][key];
        only.sent = some;
        kept.push(only); n += some.length;
      }
      if (!kept.length) return out + '<div class="hxnote">Hakuna ripoti ya aina hii siku hii. / No report of this kind on this day.</div>';
      out += '<div class="hxnote">Magari / Cars: ' + kept.length + ' · Ripoti / Reports: ' + n + '</div>';
      cars = kept;
    } else {
      var sent = 0;
      for (var s = 0; s < cars.length; s++) if (cars[s].sent.length) sent++;
      out += '<div class="hxnote">Magari / Cars: ' + cars.length + (reads_() ? ' · Yaliyotuma / Sent: ' + sent : '') + '</div>';
    }
    for (var c = 0; c < cars.length; c++) {
      var car = cars[c];
      out += '<div class="sheet-card fwcar"><div class="fwhead"><span>' + esc(car.team) + ' · ' + esc(car.plate) + '</span></div>'
        + '<div class="fwwho">' + (car.earlier ? 'Gari la awali / An earlier car' : car.driver ? 'Dereva / Driver: ' + esc(car.driver) : 'Hakuna dereva / No driver chosen')
        // the car's own kilometres follow its evening reports: said as the last known figure, never as today's
        + (car.odometer == null ? '' : ' · Mwisho / Last km ' + num_(car.odometer)) + '</div>';
      if (!car.sent.length && reads_()) out += '<div class="fwsub">Hakuna kilichotumwa / Nothing sent</div>';
      for (var r = 0; r < car.sent.length; r++) out += reportHtml_(car.sent[r], car);
      out += '</div>';
    }
    return out;
  }
  /** One report's photos, one request each, in order; a failure keeps what came and offers another try. */
  function picsLoad_(report, n) {
    var p = WT.pics[report];
    WT.shown[report] = true;
    if (p && !p.err) { watchDraw_(); return; }
    p = WT.pics[report] = { urls: p ? p.urls : [], loading: true, err: '' };
    watchDraw_();
    (function next() {
      if (p.urls.length >= n) { p.loading = false; watchDraw_(); return; }
      srv('api_callFleetPhoto', DEV, { report: report, n: p.urls.length + 1 }).then(function (d) {
        if (WT.pics[report] !== p) return;
        if (!d || d.ok === false) throw new Error((d && d.error) || 'Haikufaulu / It did not work');
        p.urls.push(d.dataUrl);
        watchDraw_();
        next();
      }).catch(function (e) {
        if (WT.pics[report] !== p) return;
        p.loading = false; p.err = say_(e);
        watchDraw_();
      });
    })();
  }
  function watchWire_() {
    var root = document.getElementById('fwRoot'), i, el;
    if (!root) return;
    var again = document.getElementById('fwTry');
    if (again) again.onclick = watchLoad_;
    var move = function (n) { return function () { if (!WT.data) return; WT.day = dayAdd_(WT.day || WT.data.day, n); watchLoad_(); }; };
    el = document.getElementById('fwPrev'); if (el) el.onclick = move(-1);
    el = document.getElementById('fwNext'); if (el) el.onclick = move(1);
    var pics = root.querySelectorAll('[data-pics]');
    for (i = 0; i < pics.length; i++) pics[i].onclick = function () { picsLoad_(this.getAttribute('data-pics'), Number(this.getAttribute('data-n'))); };
    var shut = root.querySelectorAll('[data-shut]');
    for (i = 0; i < shut.length; i++) shut[i].onclick = function () { WT.shown[this.getAttribute('data-shut')] = false; watchDraw_(); };
  }
})();
