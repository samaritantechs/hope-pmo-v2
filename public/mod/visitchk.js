/* visitchk -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it was inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/visitchk.js?v=BUILD. */

/* =====================================================================================
   VISIT CHECK (item 24 of the owner's 12 Dec 2026 tasking, handbook Part 275):
     "followup photo-verification points: a leader submits a defaulter-visit photo, a
      settings-configured role (e.g. PMO) ticks/verifies it for points, more points if the
      customer then pays."
   ONE TAB: the visits of the last four weeks in the viewer's teams (a visit is every photo one
   imprest follow-up trip holds of one customer). A tap on a row shows its details; a photo is
   fetched only when its button is pressed; whoever holds the tab verifies or rejects the visit,
   or undoes it, never their own.
   The page works out nothing and decides nothing: it draws what visitCheckList answers and
   sends what the person pressed. The server checks the person's teams, refuses their own visit
   and keeps who decided. Server side: api/_lib/visits.js; the table is
   db/RUN-ME-131-visit-checks.sql. */

var VKC_ = { ticket: 0, back: null };   // back: the imprest card a visit was opened from (null on the tab)
var VKC_STATUS_ = { waiting: 'Inasubiri / Waiting', verified: 'Imehakikiwa / Verified', rejected: 'Imekataliwa / Rejected' };

function vkcStatus_(s){ return VKC_STATUS_[s] || String(s || ''); }
function vkcPaid_(p){
  if (p && p.state === 'paid') return 'Amelipa / Paid TZS ' + money(p.amount) + ' (' + p.day + ')';
  if (p && p.state === 'open') return 'Bado / Not yet';
  if (p && p.state === 'no') return 'Hakulipa / No payment';
  if (p && p.state === 'unknown') return 'Malipo hayapo tena / Not kept';
  return '—';
}
function vkcShots_(r){
  var out = [];
  if (r.pc) out.push(r.pc + ' mteja / customer');
  if (r.pg) out.push(r.pg + ' mdhamini / guarantor');
  return out.join(' + ');
}

VIEWS.visitchk = function(){
  return srv('visitCheckList', {}).then(function(d){
    S.vkc = d;
    var t = d.totals || {}, days = d.windowDays || 28;
    var span = 'siku ' + days + ' / last ' + days + ' days';
    HEAD = '<div class="kpis">'
      + kpi('Zinasubiri / Waiting', money(t.waiting || 0), 'hazijaangaliwa / not checked yet')
      + kpi('Zilizohakikiwa / Verified', money(t.verified || 0), span)
      + kpi('Zilizokataliwa / Rejected', money(t.rejected || 0), span)
      + kpi('Waliolipa / Paid since', money(t.paid || 0), 'kati ya zilizohakikiwa / of the verified')
      + '</div>'
      + (d.note ? '<div class="note bad">⚠ ' + esc(d.note) + '</div>' : '')
      + (d.paidNote ? '<div class="note">' + esc(d.paidNote) + '</div>' : '')
      + bar('<select data-filter="status" aria-label="Hali / Status"><option value="">Zote / All</option><option value="WAITING">Zinasubiri / Waiting</option>'
        + '<option value="VERIFIED">Zilizohakikiwa / Verified</option><option value="REJECTED">Zilizokataliwa / Rejected</option></select>');
    // The waiting ones first (that is the work), each group newest first.
    S.rows = (d.rows || []).slice().sort(function(a, b){
      return (a.status === 'waiting' ? 0 : 1) - (b.status === 'waiting' ? 0 : 1) || (a.day < b.day ? 1 : a.day > b.day ? -1 : 0);
    });
    S.cols = [
      col('day', 'Siku / Day'),
      { key: 'name', label: 'Mteja / Customer', get: function(r){ return r.name || '—'; } },
      col('ref', 'REF'),
      { key: 'team', label: 'Timu / Team', get: function(r){ return r.team || '—'; } },
      { key: 'by', label: 'Aliyepiga picha / Photos by', get: function(r){ return r.by || '—'; } },
      { key: 'shots', label: 'Picha / Photos', get: vkcShots_ },
      { key: 'paid', label: 'Malipo baada ya ziara / Paid after', get: function(r){ return vkcPaid_(r.paid); } },
      { key: 'status', label: 'Hali / Status', get: function(r){ return vkcStatus_(r.status) + (r.own ? ' · yako / yours' : ''); } }];
    ONROW = d.ready === false ? null : function(r){ VKC_.back = null; return vkcRow_(r); };
    S.foot = money((d.rows || []).length) + ' ziara / visits · gusa safu kuona picha / tap a row to see the photos';
  });
};

/** From when the rule holds: the week of the first check anybody made (the server's word); before anybody has checked, what the first one will start. */
function vkcRule_(d){
  return d.since
    ? 'Kuanzia wiki ya ' + esc(d.since) + ', ziara iliyohakikiwa tu ndiyo inayohesabiwa kwenye pointi; iliyokataliwa haihesabiwi kamwe. / From the week of ' + esc(d.since) + ' only a verified visit counts for points; a rejected one never counts.'
    : 'Ukiamua ziara ya kwanza, kuanzia wiki hiyo ziara zilizohakikiwa tu ndizo zitahesabiwa kwenye pointi. / Once the first visit is decided, only verified visits count for points from that week on.';
}

/** ONE VISIT: who, when, what was decided, its photos (one fetched at a time, on a press) and, for a person who may check it, the note and the buttons. */
function vkcRow_(r){
  var d = S.vkc || {};
  S.vkcOpen = r; VKC_.ticket++;
  var line = function(label, value){ return '<div class="frow"><span>' + label + '</span><b>' + value + '</b></div>'; };
  var shots = (r.shots || []).map(function(s, i){
    return '<button type="button" class="btn sm ghost" style="margin:4px 6px 0 0" onclick="return vkcShow_(' + i + ')">'
      + (s.party === 'G' ? 'Mdhamini / Guarantor' : 'Mteja / Customer') + ' · ' + esc(eatDt_(s.at)) + '</button>';
  }).join('');
  var act = '';
  if (r.own) act = '<div class="note" style="margin-top:10px">Huwezi kuhakiki ziara yako mwenyewe. / You cannot check your own visit.</div>';
  else if (r.canDecide) {
    act = '<div class="fld" style="margin-top:12px"><label for="vkcNote">Maelezo (hiari) / Note (optional)</label><input id="vkcNote" type="text" maxlength="200" value="' + esc(r.note || '') + '"></div>'
      + (r.status !== 'verified' ? '<button type="button" class="btn w vkcBtn" onclick="return vkcDecide_(\'verified\')">Hakiki / Verify</button>' : '')
      + (r.status !== 'rejected' ? '<button type="button" class="btn w ghost danger vkcBtn" style="margin-top:8px" onclick="return vkcDecide_(\'rejected\')">Kataa / Reject</button>' : '')
      + (r.status !== 'waiting' ? '<button type="button" class="btn w ghost vkcBtn" style="margin-top:8px" onclick="return vkcDecide_(\'undo\')">Rudisha kusubiri / Undo</button>' : '')
      + '<div class="note" style="margin-top:8px">' + vkcRule_(d) + '</div>';
  } else if (d.checksReady === false) act = '<div class="note bad" style="margin-top:10px">' + esc(d.note || '') + '</div>';
  drawer((VKC_.back ? '<button type="button" class="btn sm ghost" style="margin-bottom:8px" onclick="return vkcBack_()">&larr; Rudi kwenye imprest / Back to the imprest</button>' : '')
    + '<h3>' + esc(r.name || r.ref) + '</h3><div class="sub">REF ' + esc(r.ref) + ' · ' + esc(r.team || '—') + ' · ' + esc(r.day) + '</div>'
    + '<div class="facts">'
      + line('Aliyepiga picha / Photos by', esc(r.by || '—'))
      + line('Malipo baada ya ziara / Paid after', esc(vkcPaid_(r.paid)))
      + line('Hali / Status', esc(vkcStatus_(r.status)))
      + (r.checkedBy ? line('Aliyeamua / Decided by', esc(r.checkedBy) + (r.checkedAt ? ' · ' + esc(eatDt_(r.checkedAt)) : '')) : '')
      + (r.note ? line('Maelezo / Note', esc(r.note)) : '')
    + '</div>'
    + '<div style="margin-top:10px">' + shots + '</div>'
    + '<div id="vkcView"></div>'
    + act);
  return false;
}

/** ONE PHOTO, on a press: asked for by its id, drawn only if it is a picture; a late answer never paints over a later press or another row. */
function vkcShow_(i){
  var r = S.vkcOpen; if (!r) return false;
  var shot = (r.shots || [])[i]; if (!shot) return false;
  var box = document.getElementById('vkcView'); if (!box) return false;
  var my = ++VKC_.ticket;
  box.innerHTML = '<div class="mut" style="margin-top:8px">Inapakia... / Loading...</div>';
  srv('visitCheckPhoto', { photoId: shot.id }).then(function(d){
    var w = document.getElementById('vkcView'); if (!w || my !== VKC_.ticket) return;
    var ok = /^data:image\/(jpeg|jpg|png);base64,/.test(String(d.photo || ''));
    w.innerHTML = '<div class="mut" style="margin:8px 0 4px;font-size:12px">' + (d.party === 'G' ? 'Mdhamini / Guarantor' : 'Mteja / Customer') + ' · ' + esc(d.by || '') + ' · ' + esc(eatDt_(d.at)) + '</div>'
      + (ok ? '<img alt="picha ya ziara / visit photo" src="' + esc(d.photo) + '" style="max-width:100%;border-radius:8px;border:1px solid var(--line)">'
            : '<div class="note bad">Picha haikupatikana. / The picture could not be loaded.</div>');
  }).catch(function(e){
    var w = document.getElementById('vkcView'); if (!w || my !== VKC_.ticket) return;
    w.innerHTML = '<div class="note bad">' + esc(String((e && e.message) || e)) + '</div>';
  });
  return false;
}

/** VERIFY, REJECT OR UNDO: the server refuses a visit that is not the person's to check; the list is read afresh after. */
function vkcDecide_(what){
  var r = S.vkcOpen; if (!r) return false;
  if (what === 'rejected' && !confirm('Kataa ziara hii? Haitahesabiwa kwenye pointi. / Reject this visit? It will count no points.')) return false;
  var btns = document.querySelectorAll('.vkcBtn');
  var lock = function(on){ Array.prototype.forEach.call(btns, function(b){ b.disabled = on; }); };
  var note = (document.getElementById('vkcNote') || {}).value || '';
  lock(true);
  srv('visitCheckDecide', { key: r.imprestId, ref: r.ref, what: what, note: note })
    .then(function(){
      toast(what === 'verified' ? 'Ziara imehakikiwa. / Visit verified.' : what === 'rejected' ? 'Ziara imekataliwa. / Visit rejected.' : 'Imerudishwa kusubiri. / Back to waiting.');
      if (VKC_.back) vkcBack_(); else { closeDrawer(); render({ force: true }); }
    })
    .catch(function(e){ lock(false); toast('Haikuhifadhiwa / NOT saved: ' + String((e && e.message) || e), true); });
  return false;
}

/* INSIDE THE IMPREST CARD (handbook Part 304). The card of a follow-up imprest lists THAT trip's visits (visitCheckList with the trip's id); each opens the tab's own
   visit card (photos, Verify, Reject), which goes back to the imprest when it is done. Who may check is unchanged (the Visit check tick), nobody checks their own, and
   only the same last weeks are listed. */
var VKC_TRIP_ = null;          // the server's last answer for the imprest card open
function vkcTripBox_(id){
  var all = document.querySelectorAll('#drawer .imp-vkc');
  for (var i = 0; i < all.length; i++) if (all[i].getAttribute('data-trip') === String(id)) return all[i];
  return null;
}
function vkcTripShow_(id, btn, back){   // back: coming back from a visit, so the list is brought into view
  var box = vkcTripBox_(id);
  if (!box) return;
  if (btn) btn.disabled = true;
  box.innerHTML = '<div class="mut">Inapakia... / Loading...</div>';
  srv('visitCheckList', { imprestId: id }).then(function(d){
    if (btn) btn.disabled = false;
    VKC_TRIP_ = d;
    var b = vkcTripBox_(id); if (b) { b.innerHTML = vkcTripHtml_(d); if (back && b.scrollIntoView) b.scrollIntoView({ block: 'nearest' }); }
  }).catch(function(e){
    if (btn) btn.disabled = false;
    var b = vkcTripBox_(id); if (b) b.innerHTML = '<div class="note bad" style="max-width:none">' + esc(String((e && e.message) || e)) + '</div>';
  });
}
function vkcTripHtml_(d){
  var note = d.note ? '<div class="note' + (d.ready === false ? ' bad' : '') + '" style="max-width:none">' + esc(d.note) + '</div>' : '';
  if (d.ready === false) return note;
  var rows = d.rows || [];
  if (!rows.length) return note + '<div class="mut" style="font-size:12px">Hakuna ziara yenye picha kwenye safari hii (siku ' + (d.windowDays || 28) + ' zilizopita). / No visit with pictures on this trip in the last ' + (d.windowDays || 28) + ' days.</div>';
  return note + '<div style="border-top:1px solid var(--line)">' + rows.map(function(r, i){
    return '<div class="imp-vkc-row" style="display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;padding:8px 0;border-bottom:1px solid var(--line)">'
      + '<div style="flex:1 1 170px;min-width:0"><div style="font-weight:600;overflow-wrap:anywhere">' + esc(r.name || r.ref) + '</div>'
      + '<div class="mut" style="font-size:11px;overflow-wrap:anywhere">' + [r.ref, vkcShots_(r), vkcPaid_(r.paid)].filter(Boolean).map(esc).join(' &middot; ') + '</div>'
      + '<div style="font-size:11px">' + esc(vkcStatus_(r.status) + (r.own ? ' · yako / yours' : '')) + '</div></div>'
      + '<button type="button" class="btn sm ghost imp-vkc-row-open" style="flex:0 0 auto;min-height:40px" onclick="return vkcTripOpen_(' + i + ')">Angalia / Check</button></div>';
  }).join('') + '</div>';
}
function vkcTripOpen_(i){
  var d = VKC_TRIP_, r = d && d.rows && d.rows[i];
  if (!r) return false;
  var redraw = IMP_FU_BACK_, trip = r.imprestId;
  S.vkc = d;
  VKC_.back = function(){ if (redraw) redraw(); vkcTripShow_(trip, document.querySelector('#drawer .imp-vkc-open'), true); };
  return vkcRow_(r);
}
function vkcBack_(){ var b = VKC_.back; VKC_.back = null; if (b) b(); return false; }
