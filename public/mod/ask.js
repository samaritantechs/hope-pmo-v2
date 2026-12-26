/* ask -- a part of HOPE PMO's portal, a helper module of the two request screens: fetched by modLoad_('ask') the first time the Advance request (mod/advance.js) or the
   Leave request (mod/leave.js) is opened, before either asks the server (see modLoad_ in app.html; mod/bonus.js is fetched the same way by the two screens that share it).
   Plain script, no build step: every function here is a global exactly as it would be inside app.html, and it may use any helper the core page defines (esc, render,
   staffIdSave_). Bump `var BUILD` in app.html whenever this file changes -- the loader fetches it as /mod/ask.js?v=BUILD. ES5 on purpose (the Android app's older web
   views read this file). It is a module and not a part of the core because the core page is what every person downloads on every open, and only the people who open a
   request screen need this.

   WHO IS ASKING, ON THE REQUEST SCREENS (handbook Part 332). "i think we agreed never to find (Chagua jina lako juu ili kuomba dakika au MB. / Pick your name above to
   ask for minutes or MB.) such in request since now everyone has their a/cs unless tell them to login with their id input if they didnt fill it" -- the owner,
   26 Dec 2026. The server decides (advAsker_, api/_lib/portal-core.js) and these only draw what it said; the advance request and the leave request draw the same thing,
   so it is written once, here.
     d.mine      the person is proved: nothing is asked of them (each screen draws their own details, with askHow_ under the name);
     d.pick      'admin' | 'cs' | 'old': the three kinds of sign-in that still choose a name, each told why it does (ASK_PICK_WHY);
     otherwise   NO list of names: the server's own words for why nobody is recognised (d.mineNote), the box to type a Staff ID in when a personal code carries
                 none (askIdSave_ presses staffIdSave_, the Dashboard card's own save, in the core), and how a person who has no Staff ID yet is given one. */
var ASK_PICK_WHY = {
  admin: 'Orodha hii ni ya admin tu: unamchagua mfanyakazi unayemwombea, au unayemtazama. Wafanyakazi wenyewe hawachagui jina: mfumo huwatambua kwa Staff ID yao. '
    + '/ This list is for an admin only: you pick the staff member you are asking for, or looking at. Staff themselves never pick a name: the system recognises them by their Staff ID.',
  cs: 'Msimbo huu ni mmoja kwa Customer Service wote, kwa hiyo hapa tu ndipo jina linachaguliwa, kwenye orodha ya mawakala wa simu (Settings \u2192 Call agents). '
    + '/ This one code is shared by all of Customer Service, so here alone a name is chosen, off the call-agents roster (Settings \u2192 Call agents).',
  old: 'Majina ya wadhifa wako katika zone yako tu; hakuna taarifa nyingine ya mtu inayoonyeshwa. / Only your role\'s names in your zone; nothing else about anyone is shown.'
};
/** How a proved person was recognised, said under their name on both request screens. 'own': a code that several people share, signed in with the person's own
    Staff ID (api/_lib/own-id.js, handbook Part 334); 'code': a personal code linked to an HR record; otherwise the handset HOPE Calls registered. */
function askHow_(d){
  return d.mineBy === 'own'
    ? 'Imetambuliwa kwa Staff ID uliyoingia nayo. / Identified by the Staff ID you signed in with.'
    : d.mineBy === 'code'
    ? 'Imetambuliwa kiotomatiki kutoka msimbo wako wa kuingia, ulioungwa na rekodi yako ya HR. / Identified automatically from your sign-in, which is linked to your HR record.'
    : 'Imetambuliwa kiotomatiki kutoka kifaa chako. / Identified automatically from your device.';
}
/** `extra`: a screen's own further line for a kind of picker ({ cs: html, old: html }), written by the screen and never by the server. */
function askWho_(d, c, extra){
  if (d.mine) return '';
  if (!d.pick) {
    var w = d.mineWhy;
    return '<div class="note' + (w === 'retry' ? '' : ' bad') + '" id="askIdNote" style="margin:0 0 10px">' + esc(d.mineNote || '') + '</div>'
      + (w === 'unlinked'
          ? '<div class="fld"><label for="askIdInput">Staff ID yako / Your Staff ID *</label>'
            + '<div style="display:flex;gap:8px;flex-wrap:wrap">'
            + '<input id="askIdInput" type="text" autocomplete="off" autocapitalize="characters" placeholder="Staff ID" style="flex:1;min-width:160px">'
            + '<button type="button" class="btn" onclick="return askIdSave_(this)">Hifadhi Staff ID / Save Staff ID</button></div>'
            + '<div class="fldnote">Inaandikwa mara moja tu: ni ile ile ya kadi ya "Staff ID yangu / My Staff ID" ya Dashboard. '
            + '/ Typed once only: it is the same one as the "Staff ID yangu / My Staff ID" card on the Dashboard.</div></div>'
          : '')
      /* HOW A PERSON WITH NO STAFF ID GETS ONE -- "how must they report a missing person so that when those staff login they must see themselves to request?":
         the exact list HR needs, said where the person is looking (it stood under the list of names until that list went). */
      + (w === 'unlinked' || w === 'device'
          ? '<div class="fldnote">Huna Staff ID bado? Mwambie GMO wako au HR atume: <b>JINA KAMILI (kama benki) &middot; WADHIFA &middot; TIMU &middot; SIMU &middot; BENKI + AKAUNTI &middot; TIN</b>. '
            + 'Utapewa Staff ID baada ya HR kukuweka kwenye rejista. / No Staff ID yet? Ask your GMO or HR to send: <b>full name (as at the bank) &middot; role &middot; team &middot; phone &middot; bank + account &middot; TIN</b>. '
            + 'You are given a Staff ID once HR has put you on the registry.</div>'
          : '');
  }
  var byName = !!d.csAgents, manyZones = !(d.zones && d.zones.length === 1), adm = d.pick === 'admin';
  return '<div class="fld"><label>' + (adm ? 'Mfanyakazi / Staff member *' : 'Jina lako / Your name *') + '</label>'
    + '<select data-arg="' + (byName ? 'staffName' : 'staffId') + '"><option value="">'
    + (adm ? '\u2014 chagua mfanyakazi / pick the staff member \u2014' : '\u2014 chagua jina lako / pick your name \u2014') + '</option>'
    + (d.staff || []).map(function(s){
        var v = byName ? s.name : s.id, on = c && (byName ? c.name === s.name : c.id === s.id);
        return '<option value="' + esc(v) + '"' + (on ? ' selected' : '') + '>' + esc(s.name)
          + (s.onRegistry === false ? ' \u26a0 si kwenye rejista ya HR / not on HR registry' : '')
          + (s.role && !byName ? ' \u00b7 ' + esc(s.role) : '') + (manyZones && s.zone ? ' (' + esc(s.zone) + ')' : '') + '</option>'; }).join('')
    + '</select>'
    + '<div class="fldnote" id="askPickWhy">' + esc(ASK_PICK_WHY[d.pick] || '') + '</div>'
    + (adm ? '<div class="fldnote">Mfanyakazi haonekani? Ataonekana baada ya HR kumweka kwenye rejista na wadhifa sahihi na zone ya timu yake. '
        + '/ Staff member not listed? They appear once HR has put them on the registry with the right role and their team\'s zone.</div>' : '')
    + (extra && extra[d.pick] ? '<div class="fldnote">' + extra[d.pick] + '</div>' : '')
    + '</div>';
}
/** What stands where the form would be while nobody is chosen: a word for a sign-in that chooses a name, nothing for a person told how to be recognised. */
function askNoForm_(d){
  if (!d.pick) return '';
  return '<div class="sub">' + (d.pick === 'admin' ? 'Chagua mfanyakazi kuona fomu. / Pick the staff member to see the form.'
    : 'Chagua jina lako kuona fomu. / Pick your name to see the form.') + '</div>';
}

/** The box's button (an inline handler: the screen is drawn again by every repaint, and this needs no wiring). It presses the ONE save of a person's own Staff ID
    (staffIdSave_ in the core: the Dashboard card's), and the request screen is then asked for again -- the person is recognised now. */
function askIdSave_(btn){
  staffIdSave_(document.getElementById('askIdInput'), btn, function(){ render({ force:true }); });
  return false;
}
