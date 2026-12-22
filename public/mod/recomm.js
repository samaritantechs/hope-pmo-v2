/* recomm -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it was inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/recomm.js?v=BUILD. */

/* =====================================================================================
   RECOMMENDATIONS (item 17 of the owner's 12 Dec 2026 tasking, handbook Part 265):
     "new 'Recommendations' tab: a designated staff picks a person/zone/team, logs weaknesses by
      checkbox+comment, feeds points and training needs."
   ONE TAB. A designated staff (whoever holds the tab: ticked on Roles & access, or on one access
   code) presses "New recommendation", picks ONE person from HR's registry, or a team, or a zone,
   ticks the weakness boxes seen and may write a comment. Above the list the Training needs card
   counts, for each weakness, the different people, teams and zones named in the last 90 days. The
   Points report shows, beside each person, the weaknesses logged that week: information only.
   It is a record and not a decision: nothing is approved, reduced, refused or paid by it.
   The page works out nothing and decides nothing: it draws what recommMine answers (the boxes
   on offer, the teams and zones that may be picked, the entries, the needs) and sends what the
   person ticked; the server checks every box against its own list, every subject against the
   person's reach, and makes one press of Save one entry (`sid`: one number for each opening of
   the form). A person is found with dedStaffFind, HR's own name search.
   Server side: recommMine / recommAdd / recommWithdraw in api/_lib/portal-core.js; the pure
   rules in api/_lib/recommendations.js; the table is db/RUN-ME-128-recommendations.sql. */

var RC_ = { picked: null, timer: null, ticket: 0, sid: '' };

function rcAt_(v){ return v ? String(v).replace('T', ' ').slice(0, 16) : '—'; }
function rcKindWord_(k){ return k === 'team' ? 'Timu / Team' : k === 'zone' ? 'Zone' : 'Mtu / Person'; }
function rcSid_(){ return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }

VIEWS.recomm = function(){
  return srv('recommMine', {}).then(function(d){
    S.rc = d;
    var t = d.totals || {}, days = d.windowDays || 90;
    HEAD = '<div class="kpis">'
      + kpi('Mapendekezo / Recommendations', money(t.entries || 0), 'siku ' + days + ' / last ' + days + ' days')
      + kpi('Watu / People', money(t.people || 0), 'waliotajwa / named')
      + kpi('Timu / Teams', money(t.teams || 0), 'zilizotajwa / named')
      + kpi('Zone / Zones', money(t.zones || 0), 'zilizotajwa / named')
      + '</div>'
      + (d.note ? '<div class="note bad">⚠ ' + esc(d.note) + '</div>' : '')
      + (d.canLog
          ? '<div style="margin:10px 0"><button class="btn" type="button" onclick="return rcNew_()">+ Pendekezo jipya / New recommendation</button></div>'
          : '')
      + rcNeedsCard_(d);
    S.rows = d.entries || [];
    S.cols = [
      { key: 'created_at', label: 'Tarehe / Date', get: function(r){ return rcAt_(r.created_at); } },
      col('name', 'Kuhusu / About'),
      { key: 'kind', label: 'Aina / Kind', get: function(r){ return rcKindWord_(r.kind); } },
      { key: 'role', label: 'Wadhifa / Role', get: function(r){ return r.role || r.team || '—'; } },
      { key: 'zone', label: 'Zone', get: function(r){ return r.zone || '—'; } },
      { key: 'weaknesses', label: 'Udhaifu / Weaknesses', get: function(r){ return (r.weaknesses || []).join('; '); } },
      { key: 'remarks', label: 'Maoni / Comment', get: function(r){ return r.remarks || '—'; } },
      { key: 'by', label: 'Aliyeandika / Logged by', get: function(r){ return r.by || '—'; } }];
    ONROW = d.ready === false ? null : rcRow_;
    S.foot = money((d.entries || []).length) + ' mapendekezo / recommendations'
      + ((t.entries || 0) > (d.entries || []).length ? ' (mapya ' + money((d.entries || []).length) + ' kati ya ' + money(t.entries) + ' / newest ' + money((d.entries || []).length) + ' of ' + money(t.entries) + ')' : '')
      + ' · gusa safu kuona maelezo / tap a row for the details';
  });
};

/** THE TRAINING NEEDS: for each weakness named in the window, how many different people, teams and zones were named for it. A card of its own above
    the list; the server counted it (needsOf), the page only draws it. */
function rcNeedsCard_(d){
  if (d.ready === false || d.noZone) return '';
  var n = d.needs || [], days = d.windowDays || 90;
  var head = '<h3>Mahitaji ya mafunzo / Training needs <span class="mut">(siku ' + days + ' / last ' + days + ' days)</span></h3>';
  if (!n.length) {
    return '<div class="card pad" id="rcNeeds" style="margin-bottom:14px">' + head
      + '<div class="note mut">Hakuna mapendekezo bado. / Nothing is logged yet.</div></div>';
  }
  return '<div class="card pad" id="rcNeeds" style="margin-bottom:14px">' + head
    + '<div class="scroll"><table class="tbl" style="margin-top:8px"><thead><tr><th>Udhaifu / Weakness</th><th>Watu / People</th><th>Timu / Teams</th><th>Zone</th><th>Mara / Entries</th><th>Wa mwisho / Last</th></tr></thead><tbody>'
    + n.map(function(x){
        return '<tr><td>' + esc(x.label) + '</td><td>' + money(x.people) + '</td><td>' + money(x.teams) + '</td><td>' + money(x.zones) + '</td><td>' + money(x.entries) + '</td><td>' + esc(rcAt_(x.last).slice(0, 10)) + '</td></tr>';
      }).join('') + '</tbody></table></div>'
    + '<div class="note mut">Kila mtu, timu au zone inahesabiwa mara moja kwa kila udhaifu. Haibadilishi pointi wala malipo. '
    + '/ Each person, team or zone counts once for each weakness. It changes no points and no pay.</div></div>';
}

/** ONE ENTRY: who it is about, the boxes, the comment, who logged it and when; the person who logged it (or the admin) may take it back. */
function rcRow_(r){
  var d = S.rc || {};
  drawer('<h3>' + esc(r.name) + '</h3><div class="sub">' + esc(rcKindWord_(r.kind)) + (r.role ? ' · ' + esc(r.role) : '') + (r.zone ? ' · ' + esc(r.zone) : '') + '</div>'
    + '<div class="facts">'
      + '<div class="frow"><span>Udhaifu / Weaknesses</span><b>' + (r.weaknesses || []).map(esc).join('<br>') + '</b></div>'
      + '<div class="frow"><span>Maoni / Comment</span><b>' + esc(r.remarks || '—') + '</b></div>'
      + '<div class="frow"><span>Aliyeandika / Logged by</span><b>' + esc(r.by || '—') + (r.byRole ? ' · ' + esc(r.byRole) : '') + '</b></div>'
      + '<div class="frow"><span>Tarehe / Date</span><b>' + esc(rcAt_(r.created_at)) + '</b></div>'
    + '</div>'
    + (r.canTakeBack && d.canLog !== false
        ? '<button class="btn w ghost danger" type="button" style="margin-top:12px" onclick="return rcTakeBack_(\'' + esc(r.id) + '\')">Rudisha pendekezo hili / Take this recommendation back</button>'
        : ''));
}
function rcTakeBack_(id){
  if (!confirm('Rudisha pendekezo hili? Halitahesabiwa tena. / Take this recommendation back? It will no longer count.')) return false;
  srv('recommWithdraw', { key: id })
    .then(function(){ toast('Pendekezo limerudishwa. / The recommendation is taken back.'); closeDrawer(); render({ force: true }); })
    .catch(function(e){ toast('Halikurudishwa / NOT taken back: ' + String((e && e.message) || e), true); });
  return false;
}

/** THE PERSON SEARCH: the same debounced lookup the deductions and imprest forms use (dedStaffFind: HR's registry, the person's own reach). A pause of three
    letters asks; a tap picks; a late answer never paints over a later one (a ticket). Only an active staff is offered: the server refuses an Inactive one. */
function rcFoundHtml_(r, rows){
  if (!r || r.on === false || r.noZone) return '<div class="note" style="margin:0">' + esc((r && r.note) || '') + '</div>';
  if (!rows.length) return '<div class="note" style="margin:0">Hakuna jina kama hili kwenye rejista ya HR. / No match in HR\'s registry.</div>';
  return rows.map(function(x, i){
    return '<button type="button" class="rcPick" data-i="' + i + '" style="display:block;width:100%;text-align:left;padding:9px 12px;border:0;border-bottom:1px solid var(--line);background:transparent;color:var(--ink);font:inherit;cursor:pointer">'
      + '<b>' + esc(x.name) + '</b> <span style="color:var(--mut);font-size:12px">' + esc([x.role, x.zone].filter(Boolean).join(' · ')) + '</span></button>';
  }).join('') + (r.capped ? '<div class="sub" style="padding:6px 12px">Endelea kuandika ili kupunguza orodha. / Keep typing to narrow the list.</div>' : '');
}
function rcFindWire_(){
  var inp = document.getElementById('rcFind'), box = document.getElementById('rcFound'), got = document.getElementById('rcPicked');
  if (!inp || !box) return;
  var shown = [];
  var hide = function(){ box.innerHTML = ''; box.style.display = 'none'; shown = []; };
  var pick = function(ev){
    var b = ev && ev.target;
    while (b && b !== box && !(b.getAttribute && b.getAttribute('data-i') != null)) b = b.parentNode;
    if (!b || b === box) return;
    var x = shown[Number(b.getAttribute('data-i'))];
    if (!x) return;
    if (ev.preventDefault) ev.preventDefault();
    RC_.picked = x; inp.value = ''; hide();
    got.style.display = 'block';
    got.innerHTML = 'Umemchagua / Chosen: <b>' + esc(x.name) + '</b> · ' + esc([x.role, x.zone].filter(Boolean).join(' · '));
  };
  box.onmousedown = pick; box.onclick = pick;
  inp.oninput = function(){
    if (RC_.timer) clearTimeout(RC_.timer);
    var v = String(inp.value || '').replace(/\s+/g, ' ').trim();
    var my = ++RC_.ticket;
    if (v.length < 3) { hide(); return; }
    RC_.timer = setTimeout(function(){
      srv('dedStaffFind', { q: v }).then(function(r){
        if (my !== RC_.ticket) return;
        shown = ((r && r.rows) || []).filter(function(x){ return x.active; });
        box.innerHTML = rcFoundHtml_(r, shown); box.style.display = 'block';
      }).catch(function(){
        if (my !== RC_.ticket) return;
        shown = [];
        box.innerHTML = '<div class="note" style="margin:0">Orodha ya HR haipatikani sasa. / HR\'s list is not available now.</div>';
        box.style.display = 'block';
      });
    }, 350);
  };
  inp.onkeydown = function(ev){ if (ev && (ev.key === 'Escape' || ev.keyCode === 27)) hide(); };
}

/** THE FORM, in a drawer: who it is about (a person, a team or a zone), the boxes, a comment. One number (`sid`) is made when the form is opened and sent with
    every press, so a double tap is one entry. */
function rcNew_(){
  var d = S.rc || {};
  if (!d.canLog) return false;
  RC_.picked = null; RC_.sid = rcSid_(); RC_.ticket++;
  var teams = (d.teams || []).map(function(t){ return '<option value="' + esc(t.team) + '">' + esc(t.team) + (t.zone ? ' · ' + esc(t.zone) : '') + '</option>'; }).join('');
  var zones = (d.zones || []).map(function(z){ return '<option value="' + esc(z) + '">' + esc(z) + '</option>'; }).join('');
  var boxes = (d.boxes || []).map(function(b){
    return '<label style="display:flex;gap:8px;align-items:flex-start;margin:6px 0;cursor:pointer"><input type="checkbox" class="rcTick" value="' + esc(b) + '" style="margin-top:3px"><span>' + esc(b) + '</span></label>';
  }).join('');
  drawer('<h3>Pendekezo jipya / New recommendation</h3>'
    + '<div class="fld"><label for="rcKind">Linamhusu nani / Who it is about</label><select id="rcKind">'
      + '<option value="person">Mtu / A person</option><option value="team">Timu / A team</option><option value="zone">Zone / A zone</option></select></div>'
    + '<div class="fld" id="rcPersonBox"><label for="rcFind">Tafuta mtu kwenye rejista ya HR / Find the person in HR\'s registry</label>'
      + '<input id="rcFind" type="text" autocomplete="off" placeholder="Andika herufi 3 au zaidi / Type 3 or more letters">'
      + '<div id="rcFound" style="display:none;border:1px solid var(--line);border-radius:8px;margin-top:4px;max-height:220px;overflow:auto"></div>'
      + '<div id="rcPicked" class="note" style="display:none;margin-top:6px"></div></div>'
    + '<div class="fld" id="rcTeamBox" style="display:none"><label for="rcTeam">Timu / Team</label>'
      + (teams ? '<select id="rcTeam">' + teams + '</select>' : '<div class="note mut">Hakuna timu unayoweza kuchagua. / There is no team you may pick.</div>') + '</div>'
    + '<div class="fld" id="rcZoneBox" style="display:none"><label for="rcZone">Zone</label>'
      + (zones ? '<select id="rcZone">' + zones + '</select>' : '<div class="note mut">Hakuna zone unayoweza kuchagua. / There is no zone you may pick.</div>') + '</div>'
    + '<div class="fld"><label>Udhaifu ulioonekana (weka alama) / Weaknesses seen (tick) *</label>' + boxes + '</div>'
    + '<div class="fld"><label for="rcWhy">Maoni / Comment</label><textarea id="rcWhy" rows="3" maxlength="300" placeholder="Maneno machache / A few words"></textarea></div>'
    + '<button class="btn w" type="button" id="rcSave">Hifadhi / Save</button>'
    + '<div class="note" style="margin-top:8px">Hii ni kumbukumbu tu: haibadilishi malipo wala pointi. Mahitaji ya mafunzo yanahesabiwa kutoka hapa. '
    + '/ This is a record only: it changes no pay and no points. The training needs are counted from it.</div>');
  var kind = document.getElementById('rcKind');
  var sync = function(){
    document.getElementById('rcPersonBox').style.display = kind.value === 'person' ? '' : 'none';
    document.getElementById('rcTeamBox').style.display = kind.value === 'team' ? '' : 'none';
    document.getElementById('rcZoneBox').style.display = kind.value === 'zone' ? '' : 'none';
  };
  kind.onchange = sync; sync();
  rcFindWire_();
  document.getElementById('rcSave').onclick = function(){
    var btn = this, k = kind.value, key = '';
    if (k === 'person') key = RC_.picked ? String(RC_.picked.id) : '';
    else if (k === 'team') key = (document.getElementById('rcTeam') || {}).value || '';
    else key = (document.getElementById('rcZone') || {}).value || '';
    if (!key) { toast(k === 'person' ? 'Chagua mtu kutoka kwenye orodha ya HR. / Choose a person from HR\'s list.' : k === 'team' ? 'Chagua timu. / Choose a team.' : 'Chagua zone. / Choose a zone.', true); return; }
    var ticked = [].slice.call(document.querySelectorAll('.rcTick')).filter(function(c){ return c.checked; }).map(function(c){ return c.value; });
    if (!ticked.length) { toast('Weka alama kwenye angalau kisanduku kimoja. / Tick at least one box.', true); return; }
    btn.disabled = true;
    srv('recommAdd', { kind: k, key: key, weaknesses: ticked, remarks: document.getElementById('rcWhy').value, sid: RC_.sid })
      .then(function(){ toast('Pendekezo limehifadhiwa. / The recommendation is saved.'); closeDrawer(); render({ force: true }); })
      .catch(function(e){ btn.disabled = false; toast('Halikuhifadhiwa / NOT saved: ' + String((e && e.message) || e), true); });
  };
  return false;
}
