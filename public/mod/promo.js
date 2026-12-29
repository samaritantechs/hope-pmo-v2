/* promo -- the asked person's side of the promotion recommendations (handbook Part 267), a helper module of HOPE PMO's portal: fetched by modLoad_('promo') the first time
   somebody taps a promotion item on the bell (public/app.html, bellPromo_), never on the way in. Plain script, no build step, and no screen of its own (no VIEWS entry, no tab):
   a role that is asked may hold no tab at all. Bump `var BUILD` in app.html whenever this file changes: the loader fetches it as /mod/promo.js?v=BUILD.

   WHAT IT DOES: asks the server what is asked of this person (promoMine: only the open cases that name their role and are not about them, each with THEIR OWN rating if they have
   given one, and nobody else's), draws one case in a drawer, takes a whole number from 1 to the case's scale and a few words, and sends them (promoRate). The page works out nothing:
   the scale, who is asked and what is kept are the server's. A rating may be changed until the case is closed. It changes no role, no pay and no points, and the other people asked
   never see it: only the person who put the case forward reads every rating. The admin's side of the same workflow is the card of the Hope Admin tab (hopeadmin.js). */

var PROMO_ = { busy: false };

function promoAt_(v){ return v ? String(v).replace('T', ' ').slice(0, 16) : '—'; }

/** ONE CASE IN A DRAWER. `c` is the case as promoMine answers it; `canRate` is false for a view-only code, which reads and rates nothing. */
function promoDraw_(c, canRate){
  var n = Math.max(2, Math.min(10, Number(c.scaleMax) || 5));
  var chosen = c.mine ? Number(c.mine.rating) : 0;
  var btns = '';
  for (var k = 1; k <= n; k++) {
    btns += '<button type="button" class="btn sm pmRate' + (k === chosen ? '' : ' ghost') + '" data-n="' + k + '" style="min-width:42px;margin:0 6px 6px 0"' + (canRate ? '' : ' disabled') + '>' + k + '</button>';
  }
  var facts = '<div class="facts">'
    + (c.role ? '<div class="frow"><span>Wadhifa wake sasa / Role now</span><b>' + esc(c.role) + '</b></div>' : '')
    + (c.zone ? '<div class="frow"><span>Zone</span><b>' + esc(c.zone) + '</b></div>' : '')
    + (c.proposed ? '<div class="frow"><span>Anapendekezwa kuwa / Proposed role</span><b>' + esc(c.proposed) + '</b></div>' : '')
    + '<div class="frow"><span>Imefunguliwa na / Opened by</span><b>' + esc(c.by || '—') + ' · ' + esc(promoAt_(c.at)) + '</b></div>'
    + '<div class="frow"><span>Kipimo / Scale</span><b>1 hadi / to ' + n + '</b></div>'
    + '</div>';
  drawer('<h3>Pendekezo la kupandishwa cheo / Promotion recommendation</h3><div class="sub">' + esc(c.name || '—') + '</div>'
    + facts
    + (c.note ? '<div class="note" style="margin-top:8px"><b>Maelezo ya aliyefungua / Why it was put forward:</b> ' + esc(c.note) + '</div>' : '')
    + '<div class="fld" style="margin-top:12px"><label>Kiwango chako: 1 = hapana kabisa, ' + n + ' = ndiyo kabisa / Your rating: 1 = not at all, ' + n + ' = strongly yes' + (canRate ? ' *' : '') + '</label>'
    + '<div id="pmBtns">' + btns + '</div>'
    + '<div id="pmPicked" class="note mut" style="margin:0">' + (chosen ? 'Umechagua / Chosen: ' + chosen + ' / ' + n : 'Bado hujachagua. / Not chosen yet.') + '</div></div>'
    + (c.mine && c.mine.comment ? '<div class="fld"><label>Maoni yako yaliyopo / Your comment so far</label><div id="pmSaid" style="white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px;padding:8px 10px;border:1px solid var(--line);border-radius:8px">' + esc(c.mine.comment) + '</div></div>' : '')
    + (canRate ? '<div class="fld"><label for="pmWhy">Ongeza maoni / Add a comment</label>'
      + '<textarea id="pmWhy" rows="3" maxlength="400" placeholder="Maneno machache / A few words"></textarea></div>' : '')
    + (canRate ? '<button class="btn w" type="button" id="pmSave">' + (c.mine ? 'Badilisha / Change' : 'Hifadhi / Save') + '</button>'
      : '<div class="note bad">Unaweza kusoma tu: huwezi kutoa kiwango. / You can only read: you cannot give a rating.</div>')
    + '<div class="note" style="margin-top:8px">Unaweza kubadilisha kiwango chako hadi kesi ifungwe. Ni maoni tu: hakuna anayepandishwa cheo, na hakuna malipo, pointi wala ruhusa zinazobadilika kwa sababu ya kiwango chako. '
    + 'Wengine wanaoulizwa hawaoni kiwango chako. '
    + '/ You can change your rating until the case is closed. It is an opinion only: nobody is promoted, and no pay, points or access change because of your rating. '
    + 'The other people asked do not see your rating.</div>');
  if (!canRate) return;
  var sel = chosen;
  var btnEls = [].slice.call(document.querySelectorAll('.pmRate'));
  btnEls.forEach(function(b){
    b.onclick = function(){
      sel = Number(b.getAttribute('data-n'));
      btnEls.forEach(function(x){ x.className = 'btn sm pmRate' + (Number(x.getAttribute('data-n')) === sel ? '' : ' ghost'); });
      var out = document.getElementById('pmPicked');
      if (out) out.textContent = 'Umechagua / Chosen: ' + sel + ' / ' + n;
    };
  });
  var save = document.getElementById('pmSave');
  if (save) save.onclick = function(){
    if (!sel) { toast('Chagua kiwango kwanza. / Choose a rating first.', true); return; }
    if (PROMO_.busy) return;
    PROMO_.busy = true; save.disabled = true;
    srv('promoRate', { key: c.id, rating: sel, add: document.getElementById('pmWhy').value })
      .then(function(){ PROMO_.busy = false; toast('Kiwango chako kimehifadhiwa. / Your rating is saved.'); closeDrawer(); bellRefresh(); })
      .catch(function(e){ PROMO_.busy = false; save.disabled = false; toast('Hakikuhifadhiwa / NOT saved: ' + String((e && e.message) || e), true); });
  };
}

/** THE TAP ON THE BELL'S ITEM: ask what is asked of this person and draw the one case the item is about. A case that is closed since, or was never asked of this person, says so. */
function promoOpen_(id){
  return srv('promoMine', {}).then(function(d){
    if (d && d.ready === false) { toast(String(d.note || 'Mapendekezo hayapatikani sasa. / The recommendations are not available now.'), true); return; }
    var c = null;
    ((d && d.cases) || []).forEach(function(x){ if (!c && String(x.id) === String(id)) c = x; });
    if (!c) { toast('Kesi hii imefungwa au haikuombwa kwako. / This case is closed or was not asked of you.', true); bellRefresh(); return; }
    promoDraw_(c, !d || d.canRate !== false);
  }).catch(function(e){ toast(String((e && e.message) || e), true); });
}
