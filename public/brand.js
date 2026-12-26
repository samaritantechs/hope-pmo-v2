/* THE BRAND, IN ONE PLACE.
   The launcher, the dashboard sign-in and the upload page all show the company before anyone
   has identified themselves, and each had the name hard-coded and no logo at all -- so
   changing the logo meant editing three files and shipping a deploy.

   They now read the same CALL_LOGO_URL / CALL_BRAND settings the phone app reads, through the
   public api_brand endpoint. Upload the logo once and every surface carries it -- including
   the BROWSER TAB and the icon Android puts on the home screen when a page is added from the
   browser, which no page had at all: every one of them showed a blank default.

   (The icon on the APK's own home-screen entry is a different thing again. Android resolves
   that from inside the installed package, so it needs a build -- nothing served from here can
   reach it.)

   Until a logo is uploaded, the drawn HOPE mark stands in. Nothing here ever renders an <img>
   with an empty or failed src, because that is a broken-image icon, which looks worse than no
   logo at all.

   Deliberately ES5-plain and dependency-free: the Android WebView on the oldest handset in
   the field loads these pages.

   A page that fetches the brand itself (call.html does, inside boot) sets
   window.HOPE_NO_BRAND_FETCH = true and calls HOPEBrand.icon(url) from there, so the phone
   never makes the same round trip twice. */
(function () {
  var MARK = '<svg viewBox="0 0 64 64" aria-hidden="true">'
    + '<text x="32" y="33" text-anchor="middle" font-size="21" font-weight="800"'
    + ' letter-spacing="-1.4" fill="#3B30E6">HOPE</text>'
    + '<path d="M18 38 A 14 14 0 0 0 46 38" fill="none" stroke="#3B30E6" stroke-width="5"'
    + ' stroke-linecap="round"/></svg>';
  // The same mark as a standalone file, for the tab icon before anything is uploaded.
  var MARK_ICON = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
    + '<rect width="64" height="64" rx="14" fill="#fff"/>'
    + '<text x="32" y="33" text-anchor="middle" font-size="21" font-weight="800"'
    + ' letter-spacing="-1.4" fill="#3B30E6" font-family="Arial,Helvetica,sans-serif">HOPE</text>'
    + '<path d="M18 38 A 14 14 0 0 0 46 38" fill="none" stroke="#3B30E6" stroke-width="5"'
    + ' stroke-linecap="round"/></svg>');

  /** Points the tab icon, and the icon a browser uses for "add to home screen", at a URL. */
  function icon(url) {
    if (!url) return;
    var rels = ['icon', 'shortcut icon', 'apple-touch-icon'];
    for (var i = 0; i < rels.length; i++) {
      var links = document.querySelectorAll('link[rel="' + rels[i] + '"]');
      for (var j = 0; j < links.length; j++) links[j].parentNode.removeChild(links[j]);
      var l = document.createElement('link');
      l.rel = rels[i]; l.href = url;
      document.head.appendChild(l);
    }
  }
  window.HOPEBrand = { icon: icon, mark: MARK, markIcon: MARK_ICON };
  icon(MARK_ICON);                       // never a blank tab, even before an upload

  var css = document.createElement('style');
  css.textContent = '.brandmark{width:64px;height:64px;border-radius:16px;background:#fff;'
    + 'margin:0 0 12px;padding:4px;display:block;box-sizing:border-box;'
    + 'box-shadow:0 1px 3px rgba(16,24,40,.10)}'
    + '.brandmark svg,.brandmark img{width:100%;height:100%;display:block;object-fit:contain}';
  document.head.appendChild(css);

  function paint(url, brandName) {
    icon(url);
    for (var k = 0; k < spots.length; k++) {
      var c = spots[k]; c.innerHTML = '';
      var el = new Image(); el.src = url; el.alt = brandName || '';
      c.appendChild(el);
    }
  }

  var spots = document.querySelectorAll('[data-brandmark]');
  for (var i = 0; i < spots.length; i++) {
    spots[i].className = (spots[i].className ? spots[i].className + ' ' : '') + 'brandmark';
    spots[i].innerHTML = MARK;
  }

  // Painted from the device first, so a returning visitor never watches the stand-in swap for
  // the real logo a second later. The network still refreshes it below; this only decides what
  // is on screen in the meantime.
  var seen = null, seenName = null, seenAt = 0;
  try {
    seen = localStorage.getItem('hopeLogo');
    seenName = localStorage.getItem('hopeBrandName');
    seenAt = Number(localStorage.getItem('hopeBrandAt')) || 0;
  } catch (e) {}
  if (seen) paint(seen, seenName);
  if (seenName) {
    var kept = document.querySelectorAll('[data-brandname]');
    for (var q = 0; q < kept.length; q++) kept[q].textContent = seenName;
  }
  if (window.HOPE_NO_BRAND_FETCH) return;
  /* ONCE IN SIX HOURS PER DEVICE, NOT ONCE PER PAGE OPEN. This is a request to /api/call -- the
     door three hundred officers work behind -- made by every portal, upload and launcher page
     on every open, for a logo and a name that change about never. With both already on the
     device and fresh enough, the page is drawn from them and the call app is left alone. */
  var BRAND_FRESH_MS = 6 * 3600 * 1000;
  if (seen && seenName && Date.now() - seenAt < BRAND_FRESH_MS) return;

  try {
    fetch('/api/call', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fn: 'api_brand', args: [] })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) return;
      if (d.brand) {
        var names = document.querySelectorAll('[data-brandname]');
        for (var j = 0; j < names.length; j++) names[j].textContent = d.brand;
        try { localStorage.setItem('hopeBrandName', d.brand); } catch (e) {}
      }
      try { localStorage.setItem('hopeBrandAt', String(Date.now())); } catch (e) {}
      if (!d.logo) return;
      if (d.logo === seen) return;                 // already on screen from the device
      // The mark is only replaced by an image that has actually LOADED.
      var im = new Image();
      im.onload = function () {
        paint(d.logo, d.brand);
        try { localStorage.setItem('hopeLogo', d.logo); } catch (e) {}
      };
      im.src = d.logo;
    }).catch(function () { /* offline or the API is down -- the drawn mark stands */ });
  } catch (e) { /* no fetch on a very old WebView -- the drawn mark stands */ }
})();

/* =====================================================================================
   AN ACCESS CODE TYPED IN PUBLIC IS AN ACCESS CODE SOMEBODY BEHIND YOU HAS READ.
   =====================================================================================
   "writing password during login should show dots not display while typing"

   Every door in this system is opened by a short code typed into a plain text box, on a phone,
   in an office or a bank hall, in front of whoever happens to be standing there. A leader's
   code is their whole authority -- it decides which teams they see and what they may change --
   and it was on screen in full while they typed it.

   So: dots, and an eye to check what was typed. The eye matters as much as the dots do. These
   codes are six characters of unpredictable letters and digits, entered on a phone keyboard by
   somebody who may be outdoors; a masked field with no way to look is a field people get
   locked out of, and locked-out people write the code on the desk.

   `data-upper` keeps the uppercasing that autocapitalize="characters" used to do, because a
   password field turns the browser's own autocapitalize off. Only the boxes that already had
   it get it, so nothing that accepted a lower-case code stops accepting one -- and the server
   now matches case-insensitively as a second line of defence.

   Written the same way as the rest of this file: no framework, no CSS file to load, nothing
   that a five-year-old WebView will not run. */
(function () {
  function attach(inp) {
    if (inp.getAttribute('data-secret-on')) return;      // idempotent: pages re-render
    inp.setAttribute('data-secret-on', '1');
    inp.type = 'password';
    inp.setAttribute('autocomplete', 'off');
    inp.setAttribute('autocorrect', 'off');
    inp.setAttribute('spellcheck', 'false');

    if (inp.hasAttribute('data-upper')) {
      inp.addEventListener('input', function () {
        var v = inp.value.toUpperCase();
        if (v === inp.value) return;
        // Keep the caret where the typist left it, or editing the middle of a code throws you
        // to the end on every keystroke.
        var a = inp.selectionStart, b = inp.selectionEnd;
        inp.value = v;
        try { inp.setSelectionRange(a, b); } catch (e) {}
      });
    }

    /* The input is wrapped rather than restyled: every page here has its own CSS for inputs and
       a shared stylesheet would be one more thing to load. A relative wrapper and an absolutely
       positioned button need nothing from the page at all. */
    var wrap = document.createElement('span');
    wrap.style.cssText = 'position:relative;display:block';
    inp.parentNode.insertBefore(wrap, inp);
    wrap.appendChild(inp);
    inp.style.paddingRight = '44px';

    var eye = document.createElement('button');
    eye.type = 'button';
    eye.setAttribute('aria-label', 'Onyesha / Show');
    eye.style.cssText = 'position:absolute;right:6px;top:50%;transform:translateY(-50%);'
      + 'width:32px;height:28px;line-height:1;padding:0;border:0;background:transparent;'
      + 'cursor:pointer;font-size:15px;opacity:.65';
    eye.innerHTML = '&#128065;';                      // an eye, which needs no translating
    eye.onclick = function () {
      var hidden = inp.type === 'password';
      inp.type = hidden ? 'text' : 'password';
      eye.style.opacity = hidden ? '1' : '.65';
      eye.setAttribute('aria-label', hidden ? 'Ficha / Hide' : 'Onyesha / Show');
      inp.focus();
    };
    wrap.appendChild(eye);
  }

  /** Called again after any screen that re-renders its sign-in form. Safe to call as often as
      you like -- a box that is already masked is left alone. */
  window.hopeSecrets = function (root) {
    var list = (root || document).querySelectorAll('input[data-secret]');
    for (var i = 0; i < list.length; i++) attach(list[i]);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { window.hopeSecrets(); });
  } else {
    window.hopeSecrets();
  }
})();

/* HOPESession:begin
   ONE SIGN-OUT FOR THE PORTAL, THE LAUNCHER AND HOPE CALLS.

     "Logging out inside the system should directly logout to calls too.. since we enabled single
      login but the logouts are still multiple"

   They share one origin and so one localStorage. The portal and the launcher sign in from
   `hopeCode`; HOPE Calls remembers who the handset is (hcBoot_v1, and what it last showed under
   the other hc* keys) and lets the handset straight back in unless hcLoggedOut is set. Signing out
   of the portal cleared `hopeCode` and nothing else, so Calls stayed open -- and signing out of
   Calls cleared its own keys and left the portal signed in. Both directions now clear both, here,
   once: the pages call this rather than each keeping its own list of keys. The native bridge is
   told too, because the officer's location service runs for whoever is signed in. ES5-plain. */
(function () {
  var CALLS_KEYS = ['hcListCache_v1', 'hcBoot_v1', 'hcDaySummary_v1', 'hcUi_v1'];
  // Claudian-PMO keeps each person's conversation in this browser so that it is found again (public/mod/claudian.js, handbook Part 167): whoever signs out, the next person does not meet it.
  var HELPER_KEYS = ['claudianChat.portal', 'claudianChat.call'];
  function rm(k) { try { localStorage.removeItem(k); } catch (e) {} }
  var api = {
    // The portal's side: the code every portal page signs in from, and the native copy of it, and the helper's kept conversations (every sign-out goes through here).
    clearPortal: function () {
      rm('hopeCode');
      api.clearHelper();
      try { if (window.HopeCalls && window.HopeCalls.setOfficerCode) window.HopeCalls.setOfficerCode(''); } catch (e) {}
    },
    // The helper's kept conversations alone: a handset that is de-registered or signed in again as another officer (HOPE Calls) is not a sign-out of the portal, but the next officer must not meet the last one's questions.
    clearHelper: function () { for (var j = 0; j < HELPER_KEYS.length; j++) rm(HELPER_KEYS[j]); },
    // Calls' side: signed out, with what it remembered about this handset's officer dropped.
    clearCalls: function () {
      try { localStorage.setItem('hcLoggedOut', '1'); } catch (e) {}
      for (var i = 0; i < CALLS_KEYS.length; i++) rm(CALLS_KEYS[i]);
    },
    signOutAll: function () { api.clearPortal(); api.clearCalls(); }
  };
  window.HOPESession = api;
})();
/* HOPESession:end */

/* HOPEId:begin
   A CODE THAT SEVERAL PEOPLE SHARE IS SIGNED IN WITH EACH PERSON'S OWN STAFF ID (api/_lib/own-id.js, handbook Part 334).

     "so then ill give cs agents thier IDs and prevent their sign in without ID"                 -- the owner, 26 Dec 2026

   Customer service is one access code for all its agents. Once the admin has named such a role in Settings, the server lets nobody in with the code alone: it answers the
   sign-in with its words and the flag `needId`, and the person types their own staff ID in the box this draws under the code box. The page then sends ONE text where the
   code always went: the code, the mark "~" and the staff ID (join and split: the twins of joinCred and splitCred in own-id.js, held equal by test/own-id.test.mjs). The
   page keeps that pair where it kept the code, so every later request carries it and nothing else on a page changes.

   A page marks its sign-in box `data-own-id` and calls four things: read() for what to send; ask(body) with a refusal; kept(sent, body) with the answer of a sign-in
   that went through, for what to keep; and out(body) with the refusal of a page that was already open, for the words to draw. The box is drawn only when the server asked
   for it, or at once on a device where a sign-in by staff ID went through last time or a page was put out for want of one (a shared office computer: the mark
   `hopeIdAsk`); a device where nobody needs it never sees it. Nobody's staff ID is ever filled in for them: it is typed at each sign-in.
   THIS FILE LOADS AFTER A PAGE'S OWN SCRIPT, so a refusal can arrive before it has: the page then leaves the refusal in `window.hopeIdBody`, and ready() below draws the
   box for it the moment this file runs. A person is never told to enter a staff ID with no box to enter it in.
   ES5-plain, like the rest of this file. */
(function () {
  var SEP = '~', FLAG = 'hopeIdAsk';
  var NOTE = 'Staff ID yako mwenyewe. Inahitajika kwa msimbo unaotumiwa na watu wengi tu (mfano Customer Service); msimbo ukiwa wako peke yako, acha wazi. '
    + '/ Your own staff ID. Needed only for a code that several people share (for example Customer Service); if the code is yours alone, leave this empty.';
  function idKey(v) { return String(v == null ? '' : v).trim().toUpperCase().replace(/\s+/g, ''); }
  function join(code, id) { var c = String(code == null ? '' : code).trim(), k = idKey(id); return c && k ? c + SEP + k : c; }
  function split(text) {
    if (typeof text !== 'string') return { code: text, id: '' };
    var at = text.lastIndexOf(SEP);
    if (at < 1) return { code: text, id: '' };
    var code = text.slice(0, at).trim(), id = idKey(text.slice(at + 1));
    return code && id ? { code: code, id: id } : { code: text, id: '' };
  }
  function mark(on) { try { if (on) localStorage.setItem(FLAG, '1'); else localStorage.removeItem(FLAG); } catch (e) {} }
  function marked() { try { return localStorage.getItem(FLAG) === '1'; } catch (e) { return false; } }
  /* The page's sign-in box (the one it marked), and where a box under it goes: after the wrapper the masking put round it (hopeSecrets, above), or after the box itself. */
  function codeBox() { return document.querySelector('input[data-own-id]'); }
  function spot(inp) { return inp.getAttribute('data-secret-on') ? inp.parentNode : inp; }
  function idBox(inp) {
    var next = inp && inp.parentNode ? spot(inp).nextSibling : null;
    return next && next.getAttribute && next.getAttribute('data-own-id-box') ? next.firstChild : null;
  }
  function show(inp) {
    if (!inp || !inp.parentNode) return null;
    var have = idBox(inp);
    if (have) return have;
    var box = document.createElement('div');
    box.setAttribute('data-own-id-box', '1');
    var id = document.createElement('input');
    id.type = 'text';
    id.className = inp.className;                       // the page's own look for its code box
    id.placeholder = 'Staff ID';
    id.setAttribute('aria-label', 'Staff ID');
    id.setAttribute('autocomplete', 'off');
    id.setAttribute('autocorrect', 'off');
    id.setAttribute('autocapitalize', 'characters');
    id.setAttribute('spellcheck', 'false');
    id.oninput = function () {
      var v = id.value.toUpperCase();
      if (v === id.value) return;
      var a = id.selectionStart, b = id.selectionEnd;
      id.value = v;
      try { id.setSelectionRange(a, b); } catch (e) {}
    };
    // Enter in this box does what Enter in the code box does, by the page's own handler.
    id.onkeydown = function (e) { if ((e.key === 'Enter' || e.keyCode === 13) && inp.onkeydown) inp.onkeydown(e); };
    var note = document.createElement('div');
    note.style.cssText = 'font-size:12px;line-height:1.4;opacity:.75;text-align:left;margin:0 0 12px';
    note.textContent = NOTE;
    box.appendChild(id);
    box.appendChild(note);
    // Where the page leaves no gap under its code box (the launcher: the portal's own sign-in leaves 12px), this box brings its own, so the two never touch.
    var bare = false;
    try { bare = !(parseFloat(window.getComputedStyle(inp).marginBottom) > 0); } catch (e) {}
    if (bare) { box.style.marginTop = '10px'; id.style.marginBottom = '8px'; }
    var at = spot(inp);
    at.parentNode.insertBefore(box, at.nextSibling);
    return id;
  }
  var last = null;                                      // what read() last handed the page: the code box's own text, and the staff ID beside it
  var api = {
    join: join,
    split: split,
    /* What the sign-in sends: the code box's text exactly as the page always read it (trimmed), and the staff ID after it when its box is on screen and filled. */
    read: function () {
      var inp = codeBox(), id = inp ? idBox(inp) : null;
      last = { code: String(inp ? inp.value : '').trim(), id: idKey(id ? id.value : '') };
      return join(last.code, last.id);
    },
    /* A sign-in the server refused. When it asks for the staff ID (needId) the box is drawn, and waits for it. */
    ask: function (body) {
      if (!body || body.needId !== true) return;
      var id = show(codeBox());
      if (id) { try { id.focus(); } catch (e) {} }
    },
    /* A sign-in the server accepted: what the page keeps. The pair, when the server says this sign-in is by the person's own staff ID (ownId); otherwise the code
       box's own text and nothing after it, so that a device whose code needs no staff ID keeps exactly what it always kept, whatever was typed in the other box. The
       device remembers which it was, for the next sign-in, and the staff ID does not stay in its box. */
    kept: function (sent, body) {
      var own = !!(body && body.ownId === true);
      mark(own);
      var inp = codeBox(), id = inp ? idBox(inp) : null;
      if (id) id.value = '';
      return own || !last || join(last.code, last.id) !== sent ? sent : last.code;
    },
    /* A page that was ALREADY OPEN when its code began to need a staff ID (a later request of it is refused with needId): the server's words, safe to draw as HTML, and
       the device remembers to draw the box at its next sign-in, so the person is not asked for a staff ID twice. Empty for every other refusal: the page then says
       what it always said. */
    out: function (body) {
      if (!body || body.needId !== true) return '';
      mark(true);
      return String(body.error || '').replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; });
    },
    /* Draws the box at once on a device where the last sign-in was by staff ID, and for a refusal that came before this file had loaded (window.hopeIdBody: taken
       once). A page that redraws its sign-in form calls it again; a drawn box is left alone. */
    ready: function () {
      var late = window.hopeIdBody;
      if (late) { window.hopeIdBody = null; api.ask(late); }
      if (marked()) show(codeBox());
    }
  };
  window.HOPEId = api;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', api.ready);
  api.ready();
})();
/* HOPEId:end */
