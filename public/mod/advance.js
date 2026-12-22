/* advance -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it was inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/advance.js?v=BUILD. */

/* =====================================================================================
   SALARY ADVANCE -- the HOPE advance-request Google Sheet, moved in: "I found the this file
   looks suspicious warning on the google sheet for Hope advance requests. We need to shift
   that into the app too ... like how we moved the imprests and legal demands.. even the pmo
   system at large". Four tabs, each its own nav and its own tick on Roles & access: advreq
   (the ask), advappr (the GMO's desk), advrep (the report), advstaff (HR's registry).

   The server decides the ZONE from the sign-in -- a team code is the team's zone on Teams &
   Staff; a GMO's code is their teams' zones; HR and admins see every zone -- so a shared team
   screen lists only its own zone's names ("to keep privacy") and nothing else about anyone.
   ===================================================================================== */
function advApprCls_(r){ var a = String(r.approval||'').toUpperCase(); return a === 'APPROVED' ? 'good' : a === 'DISAPPROVED' ? 'bad' : a === 'EXPIRED' ? 'mut' : ''; }
/* EXPIRED: a request nobody decided before its month ended (the server's advStale_ / ADV_EXPIRED). It no longer reads Pending
   anywhere, it cannot be decided, and it does not stop its owner asking again this month. */
function advExpired_(r){ return String((r && r.approval) || '').toUpperCase() === 'EXPIRED'; }
var ADV_EXPIRED_NOTE = 'Muda umeisha: halikuamuliwa kabla ya mwezi wake kuisha, haliwezi kuamuliwa tena. Mhusika anaweza kuomba tena mwezi huu. / Expired: nobody decided it before its month ended, so it can no longer be decided. The staff can ask again this month.';

/* "Advance page must show user data on top when requesting since they are in their own profile already and even rows of their own past advances" -- the owner,
   19 Dec 2026 (handbook Part 255). A person the SERVER proved (d.mine: a handset HOPE Calls registered by staff ID, or a personal access code linked to an HR record) gets a
   locked name and their own details ABOVE the form: staff ID, role, zone, the bank and the account as its LAST FOUR DIGITS (the server never sends the whole number: d.mineData),
   and, when the registry holds no real account, a plain red line saying so before the request is made. Everything is drawn as text (esc). Nobody but the proved person is
   shown any of it, and the page decides nothing: who is proved is the server's answer. */
function advProfile_(d){
  var c = d.chosen || {}, m = d.mineData || {};
  var how = d.mineBy === 'code'
    ? 'Imetambuliwa kiotomatiki kutoka msimbo wako wa kuingia, ulioungwa na rekodi yako ya HR. / Identified automatically from your sign-in, which is linked to your HR record.'
    : 'Imetambuliwa kiotomatiki kutoka kifaa chako. / Identified automatically from your device.';
  return '<div class="facts" id="advProfile" style="margin:10px 14px 0">'
    + '<div class="frow"><span>Jina lako / Your name</span><b>✅ ' + esc(c.name || '') + '</b></div>'
    + '<div class="fldnote" style="margin:2px 0 8px;font-size:12px;color:var(--mut)">' + esc(how) + '</div>'
    + '<div class="frow"><span>Staff ID</span><b>' + esc(c.id || '—') + '</b></div>'
    + '<div class="frow"><span>Wadhifa / Role</span><span>' + esc(c.role || '—') + '</span></div>'
    + '<div class="frow"><span>Zone</span><span>' + esc(c.zone || '—') + '</span></div>'
    + '<div class="frow"><span>Benki / Bank</span><span>' + esc(m.bank || '—') + '</span></div>'
    + '<div class="frow"><span>Akaunti / Account</span><span>' + (m.hasAccount ? '**** ' + esc(m.accountLast4 || '') : '—') + '</span></div>'
    + (m.hasAccount === false
        ? '<div class="note bad" style="margin:8px 0 0">⚠ Hakuna akaunti kwenye rejista yako ya HR. Mwambie HR aiweke ili malipo yafanyike. / No account on your HR record. Ask HR to add it so the payment can be made.</div>'
        : '')
    + '</div>';
}
/* WHY YOU PICK YOUR NAME, when the server could not prove who is asking (d.mineWhy), and what to do about it: said under the picker, in words, so that a person who still has
   to choose a name is never left to guess why a colleague does not. Nothing is said when the server did not know (a book without the link column, an admin, customer service, a view-only code). */
function advWhyHint_(d){
  var w = d && d.mineWhy;
  if (!w) return '';                                  // drawn only inside the picker, which a proved person never gets
  var t = w === 'unlinked'
    ? 'Msimbo wako haujaunganishwa na rekodi yako ya HR. Andika Staff ID yako kwenye kadi ya "Staff ID yangu / My Staff ID" kwenye Dashboard (au mwambie PMO Data au Admin akuunganishe), kisha utatambuliwa kiotomatiki na hutachagua jina tena. / Your code is not linked to your HR record. Type your Staff ID on the "Staff ID yangu / My Staff ID" card on the Dashboard (or ask PMO Data or the Admin to link it) and you will be recognised automatically, with no name to pick.'
    : w === 'unusable'
    ? 'Rekodi ya HR iliyoungwa na msimbo wako haitumiki (imewekwa Inactive au haipo). Mwambie HR aikague. / The HR record linked to your code cannot be used (Inactive, or not there). Ask HR to look at it.'
    : w === 'roster'
    ? 'Rekodi ya HR iliyoungwa na msimbo wako ina wadhifa au zone tofauti na msimbo huu, kwa hiyo hukutambuliwa kiotomatiki. Mwambie HR aweke wadhifa na zone sahihi. / The HR record linked to your code has another role or zone than this code, so you were not recognised automatically. Ask HR to set the right role and zone.'
    : 'Hujatambuliwa kwa Staff ID. Fungua HOPE Calls kwenye simu yako, ingia kwa msimbo wa timu na Staff ID yako, kisha urudi hapa kwa kitufe cha kubadili mfumo; ndipo jina lako litaonekana kiotomatiki. / You are not recognised by Staff ID. Open HOPE Calls on your phone, sign in with your team code and your Staff ID, then come back here with the switch button, and your name appears automatically.';
  return '<div class="fldnote" style="color:var(--ink)">' + esc(t) + '</div>';
}

/* THE ASK. Pick your own name (your zone's list), the date, one of the amounts; the month's
   rule and the amounts come from the server (the amounts are the role's: handbook Part 206). The history of the role's requests sits below for approvers and report holders only. */
VIEWS.advreq = function(){
  var staffId = S.args.staffId || '', staffName = S.args.staffName || '';
  // THE NEWEST LOAD ONLY (handbook Part 298). load_ moves S.rid on before every load; an answer that comes after a newer one has started writes nothing, so
  // that what Submit sends (S.advReq) is what the screen shows.
  var rid = S.rid;
  // dev: the device id HOPE Calls already registered (hcDevice_, app.html -- the same key the
  // Legal calls' own letter lookup reads, never trusted as authority there either). A field
  // officer's shared team code can never pick a name off a list again: the server resolves
  // this device's own verified identity and the picker never even draws (handbook Part N).
  return srv('advRequestPage', { staffId: staffId, staffName: staffName, dev: hcDevice_() }).then(function(d){
    if (S.rid !== rid) return;
    S.advReq = d;
    var c = d.chosen;
    var manyZones = !(d.zones && d.zones.length === 1);
    /* CUSTOMER SERVICE: one shared code, so the names are the call-agents roster's (Settings)
       and are picked BY NAME; a name HR has not put on the registry is still offered, flagged. */
    var byName = !!d.csAgents;
    HEAD = (d.on === false ? '<div class="note">⚠ ' + esc(d.note || '') + '</div>' : '')
      + (d.noZoneTeams && d.noZoneTeams.length
          ? '<div class="note bad">Timu hizi hazina zone kwenye Teams & Staff, hivyo wafanyakazi wake hawaonekani hapa: ' + esc(d.noZoneTeams.join(', '))
            + '. / These teams carry no zone on Teams & Staff, so their staff cannot be listed here. Set the zone there and come back.</div>' : '')
      + '<div class="card"><div class="card-h">📝 Ombi la advance ya mshahara / Advance salary request'
        /* The names of YOUR role in your zone -- "credit can't be choosing names mixed with
           FOs" -- and the subtitle says which role and which zone that is. */
        + '<span class="sub">' + esc((d.role ? 'wadhifa / role: ' + d.role + ' · ' : 'wadhifa zote / every role · ')
          + (d.zones && d.zones.length ? 'zone: ' + d.zones.join(', ') : 'zone zote / every zone')) + '</span></div>'
      + (d.mine ? advProfile_(d) : '')
      + (d.roleNote ? '<div class="note bad" style="margin:10px 14px 0">⚠️ ' + esc(d.roleNote) + '</div>' : '')
      /* WHO WILL SEE IT, said before it is sent (advRouteOf_ on the server): the approver role
         in the zone, the named supervisor, or -- by name -- nobody but an admin, so a request
         that reaches no desk is never found out from silence. */
      + (d.route ? '<div class="note' + (d.route.kind === 'none' ? ' bad' : '') + '" style="margin:10px 14px 0">Ombi lako litaenda kwa / Your request goes to: <b>' + esc(d.route.label) + '</b></div>' : '')
      + (d.routingOn === false ? '<div class="note" style="margin:10px 14px 0">⚠ ' + esc(d.routingNote || '') + '</div>' : '')
      /* A FINALIZED MONTH takes no request -- "when finalize is clicked even requesting is closed for current month unless add a
         temp-reopen button": the form is not drawn at all; the finance manager's reopen (on the report) brings it back. */
      + (d.monthClosed
          ? '<div class="note bad" style="margin:10px 14px 14px">🔒 ' + esc(d.monthClosed.note || '') + (d.monthClosed.by ? ' (' + esc(d.monthClosed.by) + (d.monthClosed.at ? ', ' + eatDt_(d.monthClosed.at) + ' EAT' : '') + ')' : '') + '</div>'
          : '<div class="cleanbox">'
      /* "staff cant choose name they find their name" -- the owner. A person the server has PROVED (d.mine: a device it verified, advDeviceIdentity_, or a
         personal access code linked to an HR record, advLinkedIdentity_) has their details drawn at the top (advProfile_) and no select at all -- nothing the
         page does can change who the request is filed for. Everyone else (nothing proved: a leader's code not linked yet, an admin, customer service) keeps
         the picker exactly as before, with the reason under it (advWhyHint_). */
      + (d.mine
          ? ''
          : '<div class="fld"><label>Jina lako / Your name *</label>'
        + '<select data-arg="' + (byName ? 'staffName' : 'staffId') + '"><option value="">— chagua jina lako / pick your name —</option>'
        + (d.staff || []).map(function(s){
            var v = byName ? s.name : s.id, on = c && (byName ? c.name === s.name : c.id === s.id);
            return '<option value="' + esc(v) + '"' + (on ? ' selected' : '') + '>' + esc(s.name)
              + (s.onRegistry === false ? ' ⚠ si kwenye rejista ya HR / not on HR registry' : '')
              + (s.role && !byName ? ' · ' + esc(s.role) : '') + (manyZones && s.zone ? ' (' + esc(s.zone) + ')' : '') + '</option>'; }).join('')
        + '</select>'
        + advWhyHint_(d)
        + '<div class="fldnote">' + (byName
            ? 'Majina kutoka orodha ya mawakala wa simu (Settings → Call agents). Jina lisilo kwenye rejista ya HR bado linaweza kuomba; HR aliongeze ili akaunti ya benki ipatikane. / Names from the call-agents roster (Settings → Call agents). A name not on the HR registry can still ask; HR should add it so the bank account is there.'
            : 'Majina ya wadhifa wako katika zone yako tu; hakuna taarifa nyingine ya mtu inayoonyeshwa. / Only your role\'s names in your zone; nothing else about anyone is shown.') + '</div>'
        /* HOW TO REPORT A MISSING PERSON -- "how must they report a missing person so that when those staff login they must see
           themselves to request?": the exact list HR needs, said where the officer is looking. */
        + (byName ? '' : '<div class="fldnote">Jina lako halionekani? Mwambie GMO wako au HR atume: <b>JINA KAMILI (kama benki) · WADHIFA · TIMU · SIMU · BENKI + AKAUNTI · TIN</b>. '
          + 'Utaonekana baada ya HR kuweka wadhifa sahihi na zone ya timu yako. / Can\'t find your name? Ask your GMO or HR to send: <b>full name (as at the bank) · role · team · phone · bank + account · TIN</b>. '
          + 'You appear once HR has set your role and your team\'s zone.</div>') + '</div>')
      + (c
          ? (d.mine ? '' : '<div class="facts">'
              + '<div class="frow"><span>Staff ID</span><b>' + esc(c.id || '— (si kwenye rejista ya HR / not on HR registry)') + '</b></div>'
              + '<div class="frow"><span>Jina / Name</span><b>' + esc(c.name) + '</b></div>'
              + '<div class="frow"><span>Wadhifa / Role</span><span>' + esc(c.role || '—') + '</span></div>'
              + '<div class="frow"><span>Zone</span><span>' + esc(c.zone || '—') + '</span></div></div>')
            /* No amount, no decision, no history on this shared screen -- "Only approvers see
               that". Just the one fact the month's rule needs: a request already went in. */
            + (d.monthTaken
                ? '<div class="note bad">⚠️ Ombi la mwezi huu (' + esc(d.month) + ') tayari limetumwa tarehe ' + esc(String(d.monthTaken.submitted_at||'').slice(0,10))
                  + '. Ombi moja tu kwa mwezi; mwidhinishaji ndiye anayeliona. / A request for this month was already sent on ' + esc(String(d.monthTaken.submitted_at||'').slice(0,10))
                  + '. One request per month; the approver sees it.</div>'
                : '<div class="fld"><label>Tarehe ya maombi / Application date</label><input id="advDate" type="date" value="' + today() + '"></div>'
                  /* THE AMOUNTS ARE THE ROLE'S (handbook Part 206): the server sends the list of the role this request goes by and says whether it is the
                     role's own (amountsOwn); an admin, who picks any name, is also told when the name's role uses the general list. */
                  + '<div class="fld"><label>Kiasi (TZS) / Amount</label><select id="advAmount">'
                  + (d.amounts || []).map(function(a){ return '<option value="' + a + '">' + money(a) + '</option>'; }).join('') + '</select>'
                  + (d.amountsOwn && d.amountsRole
                      ? '<div class="fldnote" id="advAmountNote">' + esc('Viwango vya wadhifa ' + d.amountsRole + '. / The amounts set for role ' + d.amountsRole + '.') + '</div>'
                      : (d.role == null ? '<div class="fldnote" id="advAmountNote">Orodha ya jumla: wadhifa wa jina hili hauna orodha yake. / The general list: this name\'s role has no list of its own.</div>' : ''))
                  + '</div>'
                  + '<button class="btn w" id="advSubmit">Tuma ombi / Submit request</button>')
          : '<div class="sub">Chagua jina lako kuona fomu. / Pick your name to see the form.</div>')
      + '</div>')
      + '</div>';
    /* "for roles that login with their ID they can see their requests history too" -- the
       owner. A device-verified requester sees their OWN rows -- newest first, whether or not
       they hold the report or approval tab -- never anybody else's. This takes the place of
       the zone/role history below for exactly this case; it is a narrower disclosure than that
       one (one person's own rows, not a whole zone's), so it does not touch canHistory at all. */
    if (d.mine){
      S.rows = d.myHistory || [];
      S.cols = [col('submitted_at','Imetumwa / Submitted','dt'), col('app_date','Tarehe ya maombi / App date','date'),
        col('amount','Kiasi / Amount','money'), {key:'approval', label:'Idhini / Approval', cls:advApprCls_},
        col('comment','Maoni / Comment'), col('decided_by','Aliyeamua / Decided by'), col('decided_at','Uamuzi / Decided','dt')];
      ONROW = null;
      S.foot = 'Historia yako ya maombi / Your own request history: ' + money(S.rows.length) + ' · mapya juu / newest first';
      return;
    }
    /* THE HISTORY OF YOUR ROLE IN YOUR ZONE -- "allow users to see history of their requests
       so teams see history of their zone as FOs": a team code sees its zone's field officers'
       requests, a credit officer the zone's credit ones, newest first. */
    /* ...but only approvers and holders of the report see it -- "remove requests history to all
       users except approvers": anyone else gets the form alone, no list, no table. */
    if (d.canHistory === false){ S.rows = []; S.cols = []; ONROW = null; return; }
    S.rows = d.history || [];
    S.cols = [col('submitted_at','Imetumwa / Submitted','dt'), col('staff_name','Jina / Name'), col('zone','Zone'),
      col('app_date','Tarehe ya maombi / App date','date'), col('amount','Kiasi / Amount','money'),
      {key:'approval', label:'Idhini / Approval', cls:advApprCls_}, col('comment','Maoni / Comment'),
      col('decided_by','Aliyeamua / Decided by'), col('decided_at','Uamuzi / Decided','dt')];
    ONROW = null;
    S.foot = 'Historia ya maombi ya ' + (d.role ? 'wadhifa ' + d.role : 'wadhifa zote') + ' katika zone yako / History of ' + (d.role ? d.role : 'every role') + ' requests in your zone(s): ' + money(S.rows.length) + ' · mapya juu / newest first';
  });
};

function advSubmit(){
  var d = S.advReq || {}; var c = d.chosen; if (!c) return;
  var amount = $('#advAmount').value, date = $('#advDate').value;
  if (!date){ toast('Chagua tarehe ya maombi. / Pick the application date.', true); return; }
  if (!confirm('Tuma ombi la advance la TZS ' + money(amount) + ' kwa jina la ' + c.name + '? / Submit an advance request of TZS ' + money(amount) + ' for ' + c.name + '?')) return;
  // A roster name with no registry row goes by name (customer service); everyone else by ID.
  // dev rides along even when d.mine is already true -- advRequest re-checks the device itself
  // rather than trust that this page's own last read is still what the server would say now.
  srv('advRequest', { staffId: c.id || '', staffName: c.name, appDate: date, amount: amount, dev: hcDevice_() })
    .then(function(r){ toast('✅ Ombi limetumwa: TZS ' + money(r.amount) + (r.route ? ' → ' + r.route.label : '') + '. / Advance request submitted.'); render({ force:true }); })
    .catch(function(e){ toast(String(e.message||e), true); });
}

// advDeskLine_ moved to the core (app.html): leave.js now reads it too, and a tab opened
// before the other module has ever loaded must not come up short a helper.

/* THE APPROVAL DESK, in the app's own pattern -- "the advance approvals user interface is not aligning to our
   app standard yet": KPI cards; Pending / Decided pills; ONE standard table (sort, search, zone box, S/N, Excel and
   CSV like every other screen) with the ticks on the left for the bulk save, as the phone register has them; and a
   drawer for ONE request, as the imprest approvals have it. The old screen was a hand-built table with a select and a
   box on every row, wider than a phone, whose route text wrapped to eight lines.
   The route is a chip (who decides it), the age is a chip (red past a month: the imported ones), and a request the
   routing could not place is said on the screen in an admin's note, never in silence. */
function advAgeDays_(r){ var t = Date.parse(r.submitted_at); return isNaN(t) ? 0 : Math.max(0, Math.floor((Date.now() - t) / 86400000)); }
/* THE MONTH'S STATE, said the same way on the desk and the report (advMonthState_ on the server): finalized by Finance and closed,
   or reopened for a while. An open month says nothing -- that is the ordinary case. */
function advMonthNote_(month, ms){
  ms = ms || {};
  if (ms.reopenUntil) return '<div class="note">🔓 Mwezi ' + esc(month || '') + ' ulikamilishwa na ' + esc(ms.by || 'Fedha') + ' lakini umefunguliwa kwa muda' + (ms.reopenBy ? ' na ' + esc(ms.reopenBy) : '') + ' hadi <b>' + esc(eatDt_(ms.reopenUntil)) + ' EAT</b>: maombi na maamuzi yanaruhusiwa hadi hapo, kisha unafungwa wenyewe. / Finalized by ' + esc(ms.by || 'Finance') + ', reopened for a while until then: requests and decisions are allowed until that time, then it closes by itself.</div>';
  if (ms.closed) return '<div class="note bad">🔒 Mwezi ' + esc(month || '') + ' umekamilishwa na ' + esc(ms.by || 'Fedha') + (ms.at ? ' tarehe ' + esc(eatDt_(ms.at)) + ' EAT' : '') + ': maombi mapya na maamuzi yamefungwa hadi ufunguliwe tena. / This month was finalized by ' + esc(ms.by || 'Finance') + ': new requests and decisions are closed until it is reopened.</div>';
  return '';
}
function advApprChip_(r){ return String(r.approval||'').toUpperCase() === 'APPROVED' ? 'ok' : String(r.approval||'').toUpperCase() === 'DISAPPROVED' ? 'bad' : advExpired_(r) ? 'warn' : 'mut'; }
VIEWS.advappr = function(){
  var state = S.args.state === 'decided' ? 'decided' : S.args.state === 'closed' ? 'closed' : 'pending';
  return srv('advQueue', {}).then(function(d){
    S.advQ = d;
    var pend = d.pending || [], rec = d.recent || [];
    var monthStart = String(d.month || '') + '-01';
    pend.forEach(function(r){ r.age = advAgeDays_(r); });
    var closed = d.closed || [];
    closed.forEach(function(r){ r.age = advAgeDays_(r); });
    var older = closed.length;                      // read-only: expired (an earlier month), or this month's once Finance finalized it
    var expired = closed.filter(advExpired_).length, shut = older - expired;
    var mstate = d.monthState || {};
    /* WHAT THIS DESK IS (advRouteOf_ on the server): the roles routed to it and the people it supervises -- or, plainly,
       that nothing is routed to it yet and where that is set. An admin's desk shows every request and names the ones that
       reach nobody else. */
    var deskLine = advDeskLine_(d.desk || {});
    var unr = d.unrouted || [];
    HEAD = '<div class="kpis">'
      + kpi('Yanayosubiri / Pending', money(d.count), 'maombi / requests', d.count ? 'warnc' : 'good')
      + kpi('Kiasi kinachosubiri / Pending TZS', money(d.amount), null, d.amount ? 'warnc' : '')
      /* "must be expired so that they no longer read pending": the earlier months' undecided requests, under their own word. */
      + kpi('Zimeisha muda / Expired', money(expired), 'hayakuamuliwa kabla ya mwezi kuisha; mhusika anaweza kuomba tena / never decided before the month ended; the staff can ask again'
          + (shut ? ' · ' + money(shut) + ' zimefungwa na Fedha mwezi huu / closed by Finance this month' : ''), older ? 'bad' : 'good')
      + kpi('Yaliyoamuliwa mwezi huu / Decided this month', money(rec.length), esc(d.month || ''))
      + '</div>'
      + (d.on === false ? '<div class="note">⚠ ' + esc(d.note || '') + '</div>' : '')
      /* A FINALIZED MONTH is closed to decisions too -- until Finance reopens it for a while. */
      + advMonthNote_(d.month, mstate)
      + (d.routingOn === false
          ? '<div class="note">⚠ ' + esc(d.routingNote || '') + '</div>'
          : '<div class="note' + (deskLine ? '' : ' bad') + '">Dawati lako / Your desk: ' + (deskLine ? esc(deskLine)
              : '⚠️ hakuna wadhifa wala mtu aliyeelekezwa kwako bado — admin aweke mwidhinishaji kwenye Nafasi na ruhusa, au akuchague kama msimamizi kwenye msimbo. / nothing is routed to this desk yet: an admin sets the approver role on Roles & access, or names you as a supervisor on a code.') + '</div>')
      + (unr.length
          ? '<div class="note bad">⚠️ Maombi ' + unr.length + ' hayamfikii mtu isipokuwa admin / ' + unr.length + ' request(s) reach nobody but an admin: '
            + esc(unr.map(function(u){ return u.staff_name + ' (' + (u.req_role || '?') + (u.zone ? ' · ' + u.zone : '') + ' — ' + (u.why || '') + ')'; }).join('; '))
            + '. Weka mwidhinishaji au timu ya zone hiyo kwenye Nafasi na ruhusa / Misimbo. / Set an approver, or give a code of the approver role a team in that zone, on Roles & access / Access codes.</div>'
          : '')
      + (d.noZoneTeams && d.noZoneTeams.length
          ? '<div class="note bad">Timu bila zone kwenye Teams & Staff: ' + esc(d.noZoneTeams.join(', '))
            + '. / Teams with no zone on Teams & Staff: their officers\' requests cannot reach this desk until the zone is set.</div>' : '')
      + bar('<button class="btn sm' + (state === 'pending' ? '' : ' ghost') + '" data-arg="state" data-val="pending">Yanayosubiri / Pending (' + money(pend.length) + ')</button>'
          + '<button class="btn sm' + (state === 'decided' ? '' : ' ghost') + '" data-arg="state" data-val="decided" style="margin-left:6px">Yaliyoamuliwa / Decided (' + money(rec.length) + ')</button>'
          + '<button class="btn sm' + (state === 'closed' ? '' : ' ghost') + '" data-arg="state" data-val="closed" style="margin-left:6px">Zimeisha muda / Expired (' + money(closed.length) + ')</button>'
          + '<select data-filter="zone" style="margin-left:8px"><option value="">Zone zote / All zones</option>'
            + (d.zones || []).map(function(z){ return '<option' + (S.filters.zone === z ? ' selected' : '') + '>' + esc(z) + '</option>'; }).join('') + '</select>'
          + (state === 'pending' && pend.length
              ? '<input id="advBulkCom" placeholder="Maoni kwa zilizochaguliwa / Comment for the ticked" style="margin-left:8px;min-width:200px">'
                + '<button class="btn sm" id="advApproveMany" style="margin-left:6px">✅ Idhinisha zilizochaguliwa / Approve ticked</button>'
                + '<button class="btn sm bad" id="advRejectMany" style="margin-left:6px">✖ Kataa zilizochaguliwa / Disapprove ticked</button>'
                + '<span class="chip mut" data-pickcount="1" style="margin-left:8px">0</span><span class="mutl" style="font-size:12px">zimechaguliwa / ticked</span>'
                + '<button class="btn sm ghost" id="advPickNone" style="margin-left:6px">Ondoa chaguo / Clear</button>'
              : ''));
    if (state === 'pending') {
      S.pickKey = 'id';
      S.rows = pend;
      /* A TICK BELONGS TO A REQUEST THAT IS STILL PENDING. One decided since it was ticked -- by this desk a moment ago, or by
         another -- drops its tick here, so the count on the bar is what the next save will really send. */
      if (S.pick) { var live = {}; pend.forEach(function(r){ live[String(r.id)] = true; });
        Object.keys(S.pick).forEach(function(k){ if (!live[k]) delete S.pick[k]; }); }
      S.cols = [col('submitted_at','Imetumwa / Submitted','dt'), col('staff_name','Jina / Name'), col('staff_id','ID'),
        {key:'staff_role', label:'Wadhifa / Role', get:function(r){ return r.staff_role || r.req_role || ''; }},
        col('zone','Zone'), {key:'amount', label:'Kiasi / Amount', kind:'money'}, col('app_date','Tarehe ya ombi / App date','date'),
        {key:'age', label:'Umri / Age', kind:'chip', get:function(r){ return r.age == null ? '' : r.age + ' d'; }, chip:function(r){ return r.age > 31 ? 'bad' : r.age > 7 ? 'warn' : 'mut'; }},
        {key:'routeTo', label:'Kwa / To', kind:'chip', title:'Nani anaamua / who decides',
         get:function(r){ return r.routeTo || ''; }, chip:function(r){ return r.routeKind === 'none' ? 'bad' : /not recognised/.test(r.route || '') ? 'warn' : 'mut'; }}];
      ONROW = function(r){ advDecideDrawer_(r, true); };
      S.foot = 'Yanayosubiri / Pending: ' + money(pend.length) + ' · TZS ' + money(d.amount) + ' · gusa safu kwa uamuzi mmoja, tiki kwa wengi / tap a row for one decision, tick for many';
    } else if (state === 'closed') {
      // Read-only: never decided, and no longer decidable -- EXPIRED when its month is over, closed when it is this month's and Finance finalized it.
      S.pickKey = '';
      S.rows = closed;
      S.cols = [col('submitted_at','Imetumwa / Submitted','dt'), col('staff_name','Jina / Name'), col('staff_id','ID'),
        {key:'staff_role', label:'Wadhifa / Role', get:function(r){ return r.staff_role || r.req_role || ''; }},
        col('zone','Zone'), {key:'amount', label:'Kiasi / Amount', kind:'money'}, col('app_date','Tarehe ya ombi / App date','date'),
        {key:'approval', label:'Hali / Status', kind:'chip', get:function(r){ return !r.submitted_at ? '' : advExpired_(r) ? 'Muda umeisha / Expired' : 'Imefungwa na Fedha / Closed by Finance'; },   // '' on the total row
         chip:function(r){ return advExpired_(r) ? 'warn' : 'mut'; }},
        {key:'age', label:'Umri / Age', kind:'chip', get:function(r){ return r.age == null ? '' : r.age + ' d'; }, chip:function(){ return 'mut'; }}];
      ONROW = function(r){ advDecideDrawer_(r, false, advExpired_(r) ? ADV_EXPIRED_NOTE
        : 'Imefungwa: mwezi huu umekamilishwa na Fedha. / Closed: this month is finalized -- it cannot be decided unless Finance reopens the month.'); };
      S.foot = 'Zimeisha muda / Expired (hazikuamuliwa / never decided): ' + money(expired) + (shut ? ' · zimefungwa na Fedha / closed by Finance: ' + money(shut) : '')
        + ' · wahusika wanaweza kuomba tena mwezi huu / their owners can ask again this month';
    } else {
      S.pickKey = '';
      S.rows = rec;
      S.cols = [col('decided_at','Uamuzi / Decided','dt'), col('staff_name','Jina / Name'), col('staff_id','ID'), col('zone','Zone'),
        {key:'amount', label:'Kiasi / Amount', kind:'money'},
        {key:'approval', label:'Idhini / Approval', kind:'chip', get:function(r){ return r.approval || ''; }, chip:advApprChip_},
        col('comment','Maoni / Comment'), col('decided_by','Aliyeamua / Decided by'), col('submitted_at','Imetumwa / Submitted','dt')];
      ONROW = function(r){ advDecideDrawer_(r, false); };
      S.foot = 'Yaliyoamuliwa mwezi huu (' + esc(d.month || '') + ') / Decided this month: ' + money(rec.length) + ' · mapya juu / newest first';
    }
  });
};

/* ONE REQUEST, in a drawer: what it is, who decides it, then the comment and the two answers -- the imprest approvals'
   pattern. A decided request opens the same drawer without the buttons. A comment is required to disapprove. */
function advDecideDrawer_(r, decidable, closedNote){
  var row = function(k, v){ return '<div class="frow"><span>' + k + '</span><b>' + (v == null || v === '' ? '—' : esc(String(v))) + '</b></div>'; };
  drawer('<h3>' + esc(r.staff_name || '—') + '</h3>'
    + '<div class="sub">' + esc(r.staff_id || '') + ' · ' + esc(r.staff_role || r.req_role || '') + ' · ' + esc(r.zone || '') + '</div>'
    + '<div class="facts">'
      + row('Kiasi / Amount', 'TZS ' + money(r.amount)) + row('Tarehe ya ombi / App date', String(r.app_date || '').slice(0, 10))
      + row('Imetumwa / Submitted', String(r.submitted_at || '').replace('T', ' ').slice(0, 16))
      + row('Anayeamua / Who decides', r.route)
      + (advExpired_(r) ? row('Hali / Status', 'Muda umeisha / Expired')      // nobody decided it: no decider, no comment to show
          : r.approval && String(r.approval).toUpperCase() !== 'PENDING' ? row('Idhini / Approval', r.approval) + row('Aliyeamua / Decided by', r.decided_by) + row('Maoni / Comment', r.comment) : '')
    + '</div>'
    + (closedNote ? '<div class="note bad">' + esc(closedNote) + '</div>' : '')
    + (decidable
        ? '<div class="fld"><label>Maoni / Comment</label><textarea id="advdCmt" rows="3" placeholder="Lazima ukikataa. / Required when you disapprove."></textarea></div>'
          + '<button class="btn w" id="advdOk" style="margin-top:8px">Idhinisha / Approve</button>'
          + '<button class="btn w ghost danger" id="advdNo" style="margin-top:6px">Kataa / Disapprove</button>'
        : ''));
  if (!decidable) return;
  var send = function(approval){
    var com = ($('#advdCmt').value || '').trim();
    if (approval === 'Disapproved' && !com){ toast('Andika sababu ya kukataa. / A reason is needed to disapprove.', true); return; }
    var b = $('#advdOk'), n = $('#advdNo'); if (b) b.disabled = true; if (n) n.disabled = true;
    srv('advDecide', { updates: [{ id: r.id, approval: approval, comment: com }] })
      .then(function(x){
        /* WHAT THE SERVER SAID, NOT WHAT WAS PRESSED (Part 135). A refused save -- the month finalized by Finance, a request already
           decided, one that is not this desk's -- comes back as updated 0 with its reason in `skipped`, and this toast used to say
           "Approved" or "Disapproved" whatever the answer was: an approver was told a request was approved that the server had
           refused. "when finance manager closes advance request window - even approvals should be disabled" (the owner, 23 Nov 2026). */
        var saved = Number(x && x.updated) > 0, why = (x && x.skipped && x.skipped.length) ? x.skipped.join('; ') : '';
        if (!saved) toast('Haikuhifadhiwa / NOT saved: ' + (why || 'hakuna ombi lililobadilishwa / nothing was changed'), true);
        else toast((approval === 'Approved' ? 'Imeidhinishwa / Approved' : 'Imekataliwa / Disapproved') + (why ? ' · ' + why : ''));
        closeDrawer(); render({ force:true }); })
      .catch(function(e){ if (b) b.disabled = false; if (n) n.disabled = false; toast(String(e.message||e), true); });
  };
  $('#advdOk').onclick = function(){ send('Approved'); };
  $('#advdNo').onclick = function(){ send('Disapproved'); };
}

/* THE BULK SAVE: the ticked rows, one answer, one comment -- the sheet's bulkUpdateAdvances. The buttons live on the
   bar, which is rebuilt with every render, so they are wired after every paint (wireAdvDesk). */
function advBulk_(approval){
  var ids = pickList_();
  if (!ids.length){ toast('Tiki angalau ombi moja. / Tick at least one request.', true); return; }
  var com = (($('#advBulkCom') || {}).value || '').trim();
  if (approval === 'Disapproved' && !com){ toast('Andika sababu ya kukataa kwenye kisanduku cha maoni. / Write the reason in the comment box to disapprove.', true); return; }
  if (!confirm((approval === 'Approved' ? 'Idhinisha' : 'Kataa') + ' ' + ids.length + '? / ' + (approval === 'Approved' ? 'Approve' : 'Disapprove') + ' ' + ids.length + ' request(s)?')) return;
  /* ONE PRESS, ONE SAVE, AND THE SCREEN SAYS IT IS SAVING: "ticking multiple advance requests to approve at once fails unless
     one by one". A big tick used to take long enough to be pressed twice, and when it failed the list stayed as it was, so
     nobody could see that part of it HAD been saved. The buttons are off until the answer is back, and whatever the answer is
     the list is read again -- what is still Pending afterwards is what was not saved. */
  var btns = [document.getElementById('advApproveMany'), document.getElementById('advRejectMany')];
  btns.forEach(function(b){ if (b) b.disabled = true; });
  toast('Inahifadhi ' + ids.length + '… / Saving ' + ids.length + '…');
  srv('advDecide', { updates: ids.map(function(id){ return { id: id, approval: approval, comment: com }; }) })
    .then(function(r){
      var sk = r.skipped || [], none = !((r.approved || 0) + (r.disapproved || 0));     // nothing saved says so (Part 135), never "Saved: 0 approved"
      toast((none ? 'Haikuhifadhiwa / NOT saved: hakuna ombi lililobadilishwa / no request was changed' : 'Imehifadhiwa / Saved: ' + r.approved + ' approved, ' + r.disapproved + ' disapproved')
        + (sk.length ? ' · ' + sk.slice(0, 6).join('; ') + (sk.length > 6 ? ' … +' + (sk.length - 6) : '') : '') + '.', !!sk.length || none);
      pickClear_(); render({ force:true }); })
    .catch(function(e){
      toast(String(e.message||e) + ' — orodha imesomwa upya: yaliyobaki Pending hayakuhifadhiwa. / the list was read again: what is still Pending was not saved.', true);
      render({ force:true }); });
}
/* Wired by wireForms (app.html) after every paint, like the devices module: the bar is rebuilt with each render. */
function wireAdvDesk(){
  var a = document.getElementById('advApproveMany');
  if (a) a.onclick = function(){ advBulk_('Approved'); };
  var r = document.getElementById('advRejectMany');
  if (r) r.onclick = function(){ advBulk_('Disapproved'); };
  var n = document.getElementById('advPickNone');
  if (n) n.onclick = function(){ pickClear_(); paint(true); };
  var f = document.getElementById('advFinalizeBtn');
  if (f) f.onclick = advFinalize_;
  var o = document.getElementById('advReopenBtn');
  if (o) o.onclick = advReopen_;
  // THE AMOUNTS CARD (handbook Parts 204 and 206): drawn again from the draft after every paint, so a table search or a sort keeps what was typed and the role that was chosen.
  var ac = document.getElementById('advAmtCard');
  if (ac) { ac.innerHTML = advAmtBody_(); ac.onclick = advAmtClick_; ac.oninput = advAmtInput_; ac.onchange = advAmtChange_; }
}

/* THE SALARY-ADVANCE AMOUNTS, ON THE REPORT (handbook Parts 204 and 206). The owner, 8 Dec 2026: "i want to manage salary advance ranges at advance report
   tab where i can adjust and remover the 200,000 or add more to the list"; and 9 Dec 2026: "Viwango vya advance / Advance amounts / Should be per role so I
   choose role then set update".
   PER ROLE: the card has a role box. Its first choice is the general list (what every role with no list of its own is offered); every role of Roles & access
   follows, marked when it has a list of its own. Choose a role, set its amounts, press Update: from that save the role has its own list, and the
   request screen offers it to that role's staff. "Use the general list" takes a role's own list off again. The server sends every role with the list it has
   now (amountsRoles) and decides which list a request goes by; the page decides nothing about that.
   The finance manager (advfinal) and an admin change the lists; a holder of the report reads them. THE DRAFT LIVES IN S.advAmt: a table search or a sort
   rebuilds the screen from HEAD, and wireAdvDesk draws this card again from the draft, so what was typed (and the role that was chosen) is kept until it is
   saved or undone. The limits and the count come from the server (amountsRule), so the rule is said once, there. */
function advAmtFromReport_(d, prev){
  var roles = (d.amountsRoles || []).map(function(r){ return { role: String(r.role || ''), amounts: (r.amounts || []).map(function(v){ return String(v); }), own: !!r.own }; });
  var general = (d.amounts || []).map(function(v){ return String(v); });
  // the role that was chosen stays chosen across a fresh report, as long as Roles & access still has it
  var role = prev && prev.role && roles.some(function(r){ return r.role === prev.role; }) ? prev.role : '';
  // rolesSource: whether the roles' row in Settings can be read at all ('invalid' = edited by hand into something unreadable); busy: a save or a clear is on its way
  var a = { roles: roles, general: general, role: role, can: !!d.canAmounts, source: d.amountsSource || 'default', rule: d.amountsRule || {},
    rolesSource: d.amountsRolesSource || 'none', busy: !!(prev && prev.busy) };
  var same = !!prev && (prev.role || '') === role;
  var keep = same && !!prev.dirty;
  var b = advAmtBase_(a);
  a.base = b.list; a.own = b.own;
  a.list = keep ? prev.list : b.list.slice(); a.dirty = keep;
  // What was typed in the "New amount" box and not yet added stays with the role it was typed for, whether or not the list itself was changed: a fresh report
  // (the screen's own quiet refresh) used to empty the box under the person's fingers.
  a.neu = same ? (prev.neu || '') : '';
  return a;
}
/* The saved list of what is chosen: the general list, or the role's (its own; else the general list it uses, as the list to start changing from). */
function advAmtBase_(a){
  if (!a.role) return { list: (a.general || []).slice(), own: true };
  for (var i = 0; i < (a.roles || []).length; i++) if (a.roles[i].role === a.role) return { list: a.roles[i].amounts.slice(), own: !!a.roles[i].own };
  return { list: (a.general || []).slice(), own: false };
}
function advAmtShown_(list){
  return (list || []).map(function(v){ var x = Number(String(v).replace(/,/g, '').trim()); return isFinite(x) && x > 0 ? 'TZS ' + money(x) : String(v); }).join(', ');
}
function advAmtCard_(){ return '<div class="card" id="advAmtCard">' + advAmtBody_() + '</div>'; }
function advAmtBody_(){
  var a = S.advAmt || { list: [], base: [], roles: [], general: [], role: '', own: true, dirty: false, neu: '', can: false, source: 'default', rule: {} };
  var rule = a.rule || {}, can = !!a.can, n = a.list.length, roles = a.roles || [];
  var lo = rule.min || 1000, hi = rule.max || 10000000, most = rule.count || 12;
  var head = '<div class="card-h">Viwango vya advance / Advance amounts<span class="sub">kwa kila wadhifa: kiasi kinachoweza kuombwa / for each role: the amounts its staff may ask for</span></div>';
  var note = a.source === 'default' ? '<div class="note">Bado hakuna orodha ya jumla iliyohifadhiwa: kinatumika kiwango cha kawaida. / No general list saved yet: the standard list is in use.</div>'
    : a.source === 'invalid' ? '<div class="note bad">Thamani iliyo kwenye Settings haisomeki kama kiasi: kinatumika kiwango cha kawaida hadi uhifadhi hapa. / The value in Settings reads as no amount: the standard list is in use until you save here.</div>' : '';
  /* THE ROLES' ROW CANNOT BE READ (handbook Part 206, addendum 1): somebody edited it by hand in Settings into something that is not a list of roles. Every role is on
     the general list until it is put right, and the card says so instead of showing "no role has its own list" as if nothing were wrong. */
  var broken = a.rolesSource !== 'invalid' ? '' : '<div class="note bad" id="advAmtRolesBad">'
    + (can ? 'Safu ya viwango vya kila wadhifa kwenye Settings (ADVANCE_AMOUNTS_BY_ROLE) haisomeki: kila wadhifa unatumia orodha ya jumla. Ukihifadhi orodha ya wadhifa hapa, safu hiyo inaanzwa upya (utaulizwa kwanza); au irekebishe kwenye Settings. / '
        + 'The roles\' amounts row in Settings (ADVANCE_AMOUNTS_BY_ROLE) cannot be read: every role is on the general list. Saving a role\'s list here starts that row afresh (you are asked first); or correct it in Settings.'
      : 'Safu ya viwango vya kila wadhifa kwenye Settings haisomeki: kila wadhifa unatumia orodha ya jumla hadi admin airekebishe. / '
        + 'The roles\' amounts row in Settings cannot be read: every role is on the general list until an admin corrects it.') + '</div>';
  var limits = 'Kati ya TZS ' + money(lo) + ' na TZS ' + money(hi) + ', visizidi ' + esc(most) + '. Kubadilisha orodha hakubadilishi maombi yaliyokwisha kuwasilishwa. / '
    + 'Between TZS ' + money(lo) + ' and TZS ' + money(hi) + ', at most ' + esc(most) + '. Changing a list does not change requests already filed.';
  if (!can) {
    // A READER: the general list and every role that has a list of its own, as text; nothing to press.
    var owned = roles.filter(function(r){ return r.own; });
    return head + '<div style="padding:12px 14px">' + note + broken
      + '<div class="facts" style="margin:4px 0"><div class="frow"><span>Orodha ya jumla / General list</span><b>' + esc(advAmtShown_(a.general) || '—') + '</b></div>'
      + owned.map(function(r){ return '<div class="frow"><span>' + esc(r.role) + '</span><b>' + esc(advAmtShown_(r.amounts)) + '</b></div>'; }).join('') + '</div>'
      + '<div class="sub" style="margin-top:8px">' + (owned.length
          ? 'Wadhifa usiotajwa hapa unatumia orodha ya jumla. / A role not named here uses the general list.'
          : 'Hakuna wadhifa wenye orodha yake: kila wadhifa unatumia orodha ya jumla. / No role has a list of its own: every role uses the general list.') + '</div>'
      + '<div class="note">Viwango hivi vinabadilishwa na Meneja wa Fedha au admin. / Only Finance or an admin changes these amounts.</div></div>';
  }
  /* WHILE A SAVE OR A CLEAR IS ON ITS WAY NOTHING ON THE CARD CAN BE CHANGED OR PRESSED (handbook Part 206, addendum 1). The box, the amounts and the buttons are drawn
     off (a repaint in the middle draws them off again: the state is a.busy, not a button's own attribute), and a line says so. Before this, an amount typed during the
     save was thrown away by the answer with nothing said, a role changed meanwhile lost its edits the same way, and Update could be pressed twice. */
  var off = a.busy ? ' disabled' : '';
  var saving = a.busy ? '<div class="note" id="advAmtBusy">Inahifadhi... subiri. / Saving... please wait.</div>' : '';
  // THE ROLE BOX: the general list first, then every role; a role that has a list of its own says so.
  var pick = '<div class="fld" style="max-width:520px;margin:0 0 6px"><label for="advAmtRole">Wadhifa / Role</label><select id="advAmtRole" aria-label="Wadhifa / Role"' + off + '>'
    // SHORT LABELS: a phone's box cuts a long one. A role that has its own list is marked; a role with no mark uses the general list (the line under the box says it in full).
    + '<option value=""' + (a.role ? '' : ' selected') + '>Orodha ya jumla / General list</option>'
    + roles.map(function(r){ return '<option value="' + esc(r.role) + '"' + (a.role === r.role ? ' selected' : '') + '>' + esc(r.role)
        + (r.own ? ' · yake / own' : '') + '</option>'; }).join('')
    + '</select></div>';
  var state = !a.role ? '<div class="sub" style="margin:0 0 8px">Orodha hii inatolewa kwa kila wadhifa usio na orodha yake. / This list is offered to every role that has no list of its own.</div>'
    : a.own ? '<div class="sub" style="margin:0 0 8px">Wadhifa ' + esc(a.role) + ' una orodha yake. / Role ' + esc(a.role) + ' has a list of its own.</div>'
    : '<div class="note" style="margin:0 0 8px">Wadhifa ' + esc(a.role) + ' hauna orodha yake: unatumia orodha ya jumla (hapa chini). Badilisha kiasi kisha bonyeza Sasisha ili kuupa orodha yake. / '
      + 'Role ' + esc(a.role) + ' has no list of its own: it uses the general list (shown below). Change the amounts and press Update to give it its own.</div>';
  var rows = a.list.map(function(v, i){
    var x = Number(String(v).replace(/,/g, '').trim());
    var shown = isFinite(x) && x > 0 ? 'TZS ' + money(x) : '';
    return '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0">'
      + '<input type="number" inputmode="numeric" min="' + esc(lo) + '" max="' + esc(hi) + '" step="500" value="' + esc(v) + '" data-advamt-i="' + i + '" aria-label="' + esc('Kiasi ' + (i + 1) + ' / Amount ' + (i + 1)) + '" style="max-width:180px"' + off + '>'
      + '<span class="sub">' + esc(shown) + '</span>'
      + '<button class="btn sm ghost" type="button" data-advamt-del="' + i + '"' + off + '>Ondoa / Remove</button></div>';
  }).join('');
  var help = n + ' kati ya ' + esc(most) + ' viwango. / ' + n + ' of ' + esc(most) + ' amounts. ' + limits;
  var empty = '<div class="note bad">Hakuna kiasi kilichowekwa: weka angalau kimoja kabla ya kusasisha. / No amount is set: add at least one before you update.</div>';
  var add = '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px">'
    + '<input id="advAmtNew" type="number" inputmode="numeric" min="' + esc(lo) + '" max="' + esc(hi) + '" step="500" value="' + esc(a.neu || '') + '" placeholder="Kiasi kipya / New amount" aria-label="Kiasi kipya / New amount" style="max-width:180px"' + off + '>'
    + '<button class="btn sm" type="button" data-advamt-add="1"' + off + '>+ Ongeza / Add</button></div>';
  var acts = '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">'
    + '<button class="btn" type="button" id="advAmtSave" data-advamt-save="1"' + (a.dirty && !a.busy ? '' : ' disabled') + '>Sasisha / Update</button>'
    + '<button class="btn ghost" type="button" data-advamt-undo="1"' + (a.dirty && !a.busy ? '' : ' disabled') + '>Rudisha / Undo</button>'
    // a role's own list can be taken off again: the role then uses the general list
    + (a.role && a.own ? '<button class="btn ghost" type="button" data-advamt-clear="1"' + off + '>Tumia orodha ya jumla / Use the general list</button>' : '')
    + '</div>';
  return head + '<div style="padding:12px 14px">' + broken + pick + state + (a.role ? '' : note) + (rows || empty) + add + acts + saving + '<div class="sub" style="margin-top:8px">' + help + '</div></div>';
}
function advAmtRedraw_(){ var ac = document.getElementById('advAmtCard'); if (ac) ac.innerHTML = advAmtBody_(); }
function advAmtInput_(e){
  var t = e.target; if (!t || !t.getAttribute || !S.advAmt || S.advAmt.busy) return;
  if (t.id === 'advAmtNew') { S.advAmt.neu = t.value; return; }
  var i = t.getAttribute('data-advamt-i'); if (i == null) return;
  S.advAmt.list[Number(i)] = t.value; S.advAmt.dirty = true;
  var s = document.getElementById('advAmtSave'); if (s) s.disabled = false;
  var u = document.querySelector('[data-advamt-undo]'); if (u) u.disabled = false;
}
/* ANOTHER ROLE IS CHOSEN: the card shows that role's saved list. A draft that was not saved is not carried to another role: the person is asked first. */
function advAmtChange_(e){
  var t = e.target; if (!t || t.id !== 'advAmtRole' || !S.advAmt) return;
  var a = S.advAmt, next = String(t.value || '');
  if (a.busy) { t.value = a.role || ''; return; }          // a save is on its way: the role stays as it is until the answer has come
  if (next === (a.role || '')) return;
  if (a.dirty && !confirm('Mabadiliko ambayo hayajahifadhiwa yatapotea. Endelea? / The changes you have not saved will be lost. Go on?')) { t.value = a.role || ''; return; }
  a.role = next;
  var b = advAmtBase_(a);
  a.base = b.list; a.own = b.own; a.list = b.list.slice(); a.dirty = false; a.neu = '';
  advAmtRedraw_();
  var s = document.getElementById('advAmtRole'); if (s) s.focus();      // the box keeps the keyboard after the card is drawn again
}
function advAmtClick_(e){
  var b = e.target && e.target.closest ? e.target.closest('button') : null; if (!b || !S.advAmt || S.advAmt.busy) return;
  var a = S.advAmt, most = (a.rule && a.rule.count) || 12;
  if (b.hasAttribute('data-advamt-del')) { a.list.splice(Number(b.getAttribute('data-advamt-del')), 1); a.dirty = true; advAmtRedraw_(); return; }
  if (b.hasAttribute('data-advamt-add')) {
    var raw = String(a.neu == null ? '' : a.neu).replace(/,/g, '').trim();
    var x = Number(raw);
    if (!raw) { toast('Weka kiasi kipya. / Enter a new amount.', true); return; }
    if (!isFinite(x) || x <= 0 || Math.floor(x) !== x) { toast('Kiasi si sahihi. / Not a whole amount.', true); return; }
    if (a.list.some(function(v){ return Number(String(v).replace(/,/g, '').trim()) === x; })) { toast('Kiasi hicho kipo tayari kwenye orodha. / That amount is already on the list.', true); return; }
    if (a.list.length >= most) { toast('Viwango vimefika ' + most + '. / The list has ' + most + ' amounts.', true); return; }
    a.list.push(String(x)); a.neu = ''; a.dirty = true; advAmtRedraw_(); return;
  }
  if (b.hasAttribute('data-advamt-undo')) { a.list = a.base.slice(); a.dirty = false; advAmtRedraw_(); return; }
  if (b.hasAttribute('data-advamt-clear')) { advAmtClear_(b); return; }
  if (b.hasAttribute('data-advamt-save')) advAmtSave_(b);
}
/* What the card holds after the server has answered: the chosen role stays chosen, its saved list is the answer's, and a role that uses the general list
   follows a new general list. The report is read again straight after, and its answer replaces all of this. */
function advAmtAfter_(role, list, own){
  var a = S.advAmt; if (!a) return;
  if (!role) {
    a.general = list.slice(); a.source = 'saved';
    (a.roles || []).forEach(function(r){ if (!r.own) r.amounts = list.slice(); });
  } else {
    (a.roles || []).forEach(function(r){ if (r.role === role) { r.amounts = list.slice(); r.own = !!own; } });
  }
  var b = advAmtBase_(a);
  a.base = b.list; a.own = b.own; a.list = b.list.slice(); a.dirty = false;      // a.neu stays: an amount typed and not yet added was not part of the save
  a.busy = false;
  if (role) a.rolesSource = 'saved';         // a role's save writes the roles' row whole: it can be read again
  /* A REPORT THAT WAS ASKED FOR BEFORE THIS SAVE must not put the old lists back on the card when its answer arrives after the save's (VIEWS.advrep reads this number
     when it asks and again when the answer comes). */
  S.advAmtEpoch = (S.advAmtEpoch || 0) + 1;
}
/* A save or a clear that did not happen: the card is given back as it was (the draft kept), and the reason is said. */
function advAmtFailed_(words, e){
  var a = S.advAmt; if (a) { a.busy = false; advAmtRedraw_(); }
  toast(words + String((e && e.message) || e), true);
}
/* The server checks the list again and says why it refuses; the page only stops what it can see at once (an empty box). The role that is chosen goes with
   the list: no role is the general list. */
function advAmtSave_(b){
  var a = S.advAmt; if (!a || a.busy) return;
  var nums = a.list.map(function(v){ return String(v).replace(/,/g, '').trim(); });
  if (nums.some(function(v){ return v === ''; })) { toast('Jaza kila kiasi au ondoa kisicho na thamani. / Fill every amount, or remove the empty one.', true); return; }
  var role = a.role || '';
  var args = { role: role, amounts: nums };
  /* THE ROLES' ROW CANNOT BE READ (the report said so): a role's save would write that row afresh, with this role alone, so the person is asked first. The server refuses
     a save that was not asked (overwriteUnreadable), whatever this page does. The general list is another row and is not touched by any of this. */
  if (role && a.rolesSource === 'invalid') {
    if (!confirm('Safu ya viwango vya kila wadhifa kwenye Settings haisomeki. Ukihifadhi, safu hiyo inaanzwa upya ikiwa na orodha ya ' + role + ' pekee; chochote kilichokuwemo kinapotea. Endelea?'
      + '\n\nThe roles\' amounts row in Settings cannot be read. Saving starts that row afresh with the list of ' + role + ' alone; whatever it held is lost. Go on?')) return;
    args.overwriteUnreadable = true;
  }
  a.busy = true; advAmtRedraw_();
  srv('advAmountsSave', args)
    .then(function(r){
      var shown = (r.amounts || []).map(function(x){ return money(x); }).join(', ');
      var whose = role || 'orodha ya jumla / general list';
      toast('Imehifadhiwa (' + whose + '): ' + shown + '. / Saved (' + whose + '): ' + shown + '.');
      // The card holds what the server now keeps, at once; the report is read again below for the figures that depend on it.
      advAmtAfter_(role, (r.amounts || []).map(String), !!role);
      render({ force: true });
    })
    .catch(function(e){ advAmtFailed_('Haikuhifadhiwa / NOT saved: ', e); });
}
/* A ROLE GOES BACK TO THE GENERAL LIST: asked first, since the role's own amounts are taken off. */
function advAmtClear_(b){
  var a = S.advAmt; if (!a || !a.role || a.busy) return;
  var role = a.role;
  if (!confirm('Ondoa orodha ya wadhifa ' + role + '? Utatumia orodha ya jumla. / Remove the list of role ' + role + '? It will use the general list.')) return;
  a.busy = true; advAmtRedraw_();
  srv('advAmountsRoleClear', { role: role })
    .then(function(r){
      toast(role + ': sasa unatumia orodha ya jumla. / ' + role + ' now uses the general list.');
      advAmtAfter_(role, (r.amounts || []).map(String), false);
      render({ force: true });
    })
    .catch(function(e){ advAmtFailed_('Haikuondolewa / NOT removed: ', e); });
}

/* THE FINAL DECISION -- the finance manager's, on the report: "we have to put [finalized button at report for finance manager to
   finalize]". Finalize closes THIS month: the decisions made stand, nothing else in it is decided, and no new request is filed in
   it -- until Reopen opens it again for a while (ADV_REOPEN_HOURS on Settings, 24 by default), after which it closes by itself.
   Both say what they did back, in figures, so what was closed is never guessed. */
function advFinalize_(){
  var d = S.advRep || {}, ms = d.monthState || {};
  if (!confirm((ms.finalized ? 'Kamilisha tena mwezi ' : 'Kamilisha mwezi ') + d.month + '? Maamuzi ' + money(d.openDecided || 0) + ' yaliyofanywa yanakuwa ya mwisho; maombi mapya na maamuzi mengine ya mwezi huu yanafungwa hadi ufungue tena kwa muda.'
    + '\n\nFinalize ' + d.month + (ms.finalized ? ' again' : '') + '? The ' + money(d.openDecided || 0) + ' decision(s) made become final; new requests and further decisions for this month are closed until you reopen it temporarily.')) return;
  var b = document.getElementById('advFinalizeBtn'); if (b) b.disabled = true;
  srv('advFinalize', {})
    .then(function(r){
      toast('🔒 Mwezi ' + r.month + ' umekamilishwa: ' + money(r.approved) + ' approved, TZS ' + money(r.approvedAmount)
        + (r.pendingClosed ? ' · ' + money(r.pendingClosed) + ' yamefungwa bila uamuzi / closed undecided' : '') + '. / Month finalized.');
      render({ force:true }); })
    .catch(function(e){ if (b) b.disabled = false; toast(String(e.message||e), true); });
}
function advReopen_(){
  var d = S.advRep || {};
  if (!confirm('Fungua tena mwezi ' + d.month + ' kwa muda? Maombi na maamuzi yataruhusiwa tena kwa saa chache (ADV_REOPEN_HOURS kwenye Settings, 24 kama hazijawekwa), kisha mwezi unafungwa wenyewe.'
    + '\n\nReopen ' + d.month + ' temporarily? Requests and decisions are allowed again for a few hours (ADV_REOPEN_HOURS on Settings, 24 unless set), then the month closes by itself.')) return;
  var b = document.getElementById('advReopenBtn'); if (b) b.disabled = true;
  srv('advReopen', {})
    .then(function(r){ toast('🔓 Mwezi ' + r.month + ' umefunguliwa kwa saa ' + money(r.hours) + ', hadi ' + eatDt_(r.reopenUntil) + ' EAT. / Reopened for ' + money(r.hours) + ' h.'); render({ force:true }); })
    .catch(function(e){ if (b) b.disabled = false; toast(String(e.message||e), true); });
}

/* THE REPORT the sheet exported: a window, Approved by default, by zone, with the bank and
   account beside each line so payroll can pay off the board (its own Excel / CSV buttons).
   A desk's report is the desk's requests -- routed to it or decided by it -- and the screen
   says so; an admin's is every request. */
VIEWS.advrep = function(){
  var from = S.args.from || '', to = S.args.to || '', approval = S.args.approval || '';
  var asked = S.advAmtEpoch || 0;                // which save of the amounts this request was sent after (advAmtAfter_ counts them)
  return srv('advReport', { from: from, to: to, approval: approval }).then(function(d){
    S.advRep = d;
    // The amounts card's draft and its base (handbook Part 204). An answer that was asked for BEFORE the latest save of the amounts carries the lists as they were: it is
    // not laid over the card (the report read that the save itself starts is the one that brings them).
    if (!S.advAmt || asked === (S.advAmtEpoch || 0)) S.advAmt = advAmtFromReport_(d, S.advAmt);
    var desk = d.desk || {};
    var deskLine = advDeskLine_(desk);
    var ms = d.monthState || {};
    /* THE MONTH'S STATE as a card: open (with the decisions Finalize would make final), finalized and closed, or reopened for a
       while. The finance manager's buttons sit on the bar: Finalize while the month is open or reopened, Reopen while it is closed. */
    var mWord = ms.reopenUntil ? 'Umefunguliwa kwa muda / Reopened' : ms.closed ? 'Imekamilishwa / Finalized' : 'Wazi / Open';
    var mSub = ms.reopenUntil ? 'hadi / until ' + eatDt_(ms.reopenUntil) + ' EAT' : ms.closed ? (ms.by || '') + (ms.at ? ' · ' + eatDt_(ms.at) + ' EAT' : '')
      : money(d.openDecided || 0) + ' maamuzi yanasubiri kukamilishwa / decision(s) await Finalize';
    var fin = d.canFinalize
      ? (ms.closed
          ? '<button class="btn sm" id="advReopenBtn" style="margin-left:8px">🔓 Fungua tena kwa muda / Reopen temporarily</button>'
          : '<button class="btn sm" id="advFinalizeBtn" style="margin-left:8px">🔒 ' + (ms.finalized ? 'Kamilisha tena / Finalize again' : 'Kamilisha mwezi / Finalize ' + esc(d.month || '')) + '</button>')
      : '';
    HEAD = '<div class="kpis">'
      + kpi('Maombi / Requests', money(d.count), d.from + ' → ' + d.to + ' · ' + (d.approval === 'ALL' ? 'yote / all' : d.approval))
      + kpi('Jumla / Amount', money(d.amount), 'TZS')
      + kpi('Yaliyoidhinishwa / Approved', money(d.approved), null, 'good')
      + kpi('Kiasi kilichoidhinishwa / Approved TZS', money(d.approvedAmount), 'kwa payroll / for payroll', 'good')
      + kpi('Mwezi ' + esc(d.month || '') + ' / This month', mWord, mSub, ms.closed ? 'good' : 'warnc')
      + '</div>'
      + (d.on === false ? '<div class="note">⚠ ' + esc(d.note || '') + '</div>' : '')
      + advMonthNote_(d.month, ms)
      + (desk.finance ? '<div class="note">💼 Ripoti ya Meneja wa Fedha: maombi yote ya kila dawati; Kamilisha hufunga mwezi huu kwa maombi na maamuzi. / The finance manager\'s report: every desk\'s requests; Finalize closes this month to requests and decisions.</div>' : '')
      + (d.routingOn === false
          ? '<div class="note">⚠ ' + esc(d.routingNote || '') + '</div>'
          : '<div class="note' + (deskLine ? '' : ' bad') + '">Ripoti hii inaonyesha / This report shows: '
              + (desk.admin ? esc(deskLine)
                 : deskLine ? 'maombi yaliyoelekezwa kwako na uliyoyaamua / the requests routed to your desk and the ones you decided — ' + esc(deskLine)
                 : '⚠️ hakuna wadhifa wala mtu aliyeelekezwa kwako — utaona uliyoyaamua tu. / nothing is routed to your desk — you see only the ones you decided.')
              + '</div>')
      + bar('<input type="date" data-arg="from" value="' + esc(d.from) + '">'
        + '<input type="date" data-arg="to" value="' + esc(d.to) + '">'
        + '<select data-arg="approval">' + (d.approvals||[]).map(function(a){
            return '<option value="' + esc(a) + '"' + (String(d.approval).toUpperCase() === a.toUpperCase() ? ' selected' : '') + '>' + esc(a === 'ALL' ? 'Yote / All' : a) + '</option>'; }).join('') + '</select>'
        + '<select data-filter="zone"><option value="">Zone zote / All zones</option>'
        + (d.zones||[]).map(function(z){ return '<option' + (S.filters.zone===z?' selected':'') + '>' + esc(z) + '</option>'; }).join('') + '</select>'
        + fin)
      + board('advRepZones', 'Kwa zone / By zone', 'maombi na kiasi kwa kila zone / requests and amount per zone', d.summary || [],
          [col('zone','Zone'), col('requests','Maombi / Requests','num'), col('amount','Kiasi / Amount','money'),
           col('approved','Approved','num'), col('approvedAmount','Approved TZS','money')],
          sumRow(d.summary || [], ['requests','amount','approved','approvedAmount']))
      + advAmtCard_();
    S.rows = d.rows || [];
    S.cols = [col('submitted_at','Imetumwa / Submitted','dt'), col('staff_id','Staff ID'), col('staff_name','Staff'), col('staff_role','Wadhifa / Role'),
      col('zone','Zone'), col('app_date','Tarehe ya maombi / App date','date'), col('amount','Kiasi / Amount','money'),
      {key:'approval', label:'Idhini / Approval', cls:advApprCls_}, col('comment','Maoni / Comment'), col('decided_by','Aliyeamua / Decided by'),
      col('bank','Benki / Bank'), col('account','Akaunti / Account'),
      // Open until its month is over or Finance finalizes it; then final -- "closed [when its not current month ...]".
      {key:'finalState', label:'Hali ya mwisho / Final', kind:'chip', get:function(r){ return r.finalState === 'finalized' ? 'Imekamilishwa / Finalized' : r.finalState === 'closed' ? 'Imefungwa / Closed' : 'Wazi / Open'; },
       chip:function(r){ return r.finalState === 'open' ? 'warn' : 'ok'; }},
      // The last column is the approval date, in East Africa time like Submitted -- "remove kupitia/via ... replace with approval date".
      col('decided_at','Tarehe ya idhini / Approval date','dt')];
    ONROW = null;
    S.foot = money(d.count) + ' maombi / requests · TZS ' + money(d.amount) + ' · approved TZS ' + money(d.approvedAmount)
      + (d.expired ? ' · ' + money(d.expired) + ' zimeisha muda / expired (hazikuamuliwa / never decided)' : '');
  });
};

/** A zone as a person picks it: the zone, and the GMO of that zone when Teams & Staff names one ("NORTH - ASHA KIMARO"). The VALUE of the option is always the plain zone. */
function advZoneLabel_(d, z){
  var g = d && d.zoneGmos && Object.prototype.hasOwnProperty.call(d.zoneGmos, z) ? String(d.zoneGmos[z] || '') : '';
  return g ? z + ' - ' + g : z;
}
/** The team a person picked or typed, as the form's list has it ({ team, zone }: the name as Teams & Staff files it and its zone), or null. The list is the teams of the
    viewer's zones that the server sent with the registry (handbook Part 249): "Adding staff and choosing team should autofill zone". */
function advTeamPick_(d, text){
  var key = function(v){ return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toUpperCase(); };
  var k = key(text), list = (d && d.teamZones) || [];
  if (!k) return null;
  for (var i = 0; i < list.length; i++) if (key(list[i].team) === k) return list[i];
  return null;
}
/* THE NIDA MERGE PROMPT (handbook Part 252). "am adding the same nida then prompt to merge staff details into existing staff card - NIDA no cant be on more than one
   user" (the owner, 19 Dec). The server decides which boxes differ and which are ticked to begin with (advMergeBoxes_ in portal-core.js); the page only draws them,
   as text, and sends the ticked ones back. */
var ADV_BOX_LABELS_ = { name: 'Jina / Name', phone: 'Simu / Phone', phone2: 'Simu 2 / Phone 2', role: 'Wadhifa / Role', zone: 'Zone', residence: 'Makazi / Residence',
  bank: 'Benki / Bank', account: 'Akaunti / Account', birth_date: 'Kuzaliwa / Birth date', guarantor1: 'Mdhamini / Guarantor', guarantor1_phone: 'Simu ya mdhamini / Guarantor phone',
  guarantor2: 'Mdhamini 2 / Guarantor 2', guarantor2_phone: 'Simu ya mdhamini 2 / Guarantor 2 phone', tin: 'TIN', nssf: 'NSSF', reg_date: 'Start date', status: 'Status' };
function advMergeHtml_(r){
  var e = r.existing || {}, rows = '', same = 0, n = 0, dim = 'color:var(--mut)';
  (r.boxes || []).forEach(function(b){
    if (b.state === 'same') { same++; return; }
    if (b.state === 'none') return;
    n++;
    rows += '<label style="display:block;padding:8px 0;border-top:1px solid var(--line)"><input type="checkbox" class="asTake" data-k="' + esc(b.key) + '"' + (b.take ? ' checked' : '') + '> <b>' + esc(ADV_BOX_LABELS_[b.key] || b.key) + '</b>'
      + '<div style="margin-left:22px;font-size:12px"><span style="' + dim + '">Kwenye kadi / On the card:</span> ' + (b.was ? esc(b.was) : '<span style="' + dim + '">—</span>') + '</div>'
      + '<div style="margin-left:22px;font-size:12px"><span style="' + dim + '">Ulichoandika / You typed:</span> <b>' + esc(b.typed) + '</b></div></label>';
  });
  return '<div class="note"><b>NIDA-No hii tayari iko kwa ' + esc(e.name) + ' (' + esc(e.id) + ')</b> · ' + esc(e.role || '—') + ' · ' + esc(e.zone || '—') + ' · ' + esc(e.status || '')
    + '<br>Kumwongeza kungemweka mtu mmoja mara mbili. Unganisha ulichoandika kwenye kadi yake: chagua visanduku vya kuchukua. / This NIDA number is already on ' + esc(e.name) + ' (' + esc(e.id)
    + '). Adding would put one person on the register twice. Merge what you typed into that card: tick the boxes to take.</div>'
    + (n ? rows : '<div style="font-size:12px;' + dim + '">Kila ulichoandika kiko tayari kwenye kadi hiyo; hakuna cha kuchukua. / Everything you typed is already on that card; there is nothing to take.</div>')
    + (same ? '<div style="font-size:12px;margin:6px 0;' + dim + '">' + same + ' visanduku ni sawa na kadi. / ' + same + ' boxes are the same as on the card.</div>' : '')
    + (n ? '<button class="btn w" id="asMergeGo" type="button" style="margin-top:8px">Unganisha kwenye ' + esc(e.id) + ' / Merge into ' + esc(e.id) + '</button>' : '')
    + '<button class="btn w ghost" id="asMergeBack" type="button" style="margin:8px 0 14px">Rudi kwenye fomu / Back to the form</button>';
}
function advMergeAsk_(r, again){
  var box = $('#asMerge');
  if (!box) return;
  box.innerHTML = advMergeHtml_(r);
  try { box.scrollIntoView({ block: 'start' }); } catch (err) {}
  var back = $('#asMergeBack'); if (back) back.onclick = function(){ box.innerHTML = ''; };
  var goBtn = $('#asMergeGo');
  if (goBtn) goBtn.onclick = function(){
    var take = [];
    Array.prototype.forEach.call(box.querySelectorAll('.asTake'), function(c){ if (c.checked) take.push(c.getAttribute('data-k')); });
    if (!take.length){ toast('Chagua angalau kisanduku kimoja cha kuchukua. / Tick at least one box to take.', true); return; }
    goBtn.disabled = true;
    again({ mergeInto: (r.existing || {}).id, take: take }).then(function(){ goBtn.disabled = false; });
  };
}
/* HR'S REGISTRY: the sheet's DATABASE tab. Search is the card's own box; a row opens the form;
   New staff gets its ID generated (initials / running number / year) and its birth date read
   off the NIDA number. */
VIEWS.advstaff = function(){
  return srv('advStaff', {}).then(function(d){
    S.advStaffMeta = d;
    /* READ-ONLY FOR EVERYONE BUT MANAGEMENT AND AN ADMIN (advStaffCanEdit_ on the server) -- "grant gmos the staff db, so
       they see only staff of their zones/teams - this will help them always say what to update - they cant open staff
       card": the list of their zones, no New button, no card on a row, and the line that says what to send for a change. */
    var edit = d.canEdit !== false;
    /* ONE THING A READER MAY DO (handbook Part 274): "GMO should be able to deactivate field officer ... at hr and staff nav i gave them (GMO)" -- the owner, 22 Dec 2026.
       The server says who (d.canDeactivate) and which rows (canOff on the row): the list stays read-only, and a row of theirs opens the small card with the red button alone. */
    var off = !edit && d.canDeactivate === true;
    HEAD = '<div class="kpis">'
      + kpi('Wafanyakazi / Staff', money(d.total), money(d.active) + ' active')
      + kpi('Zone', money((d.zones||[]).length), (d.zones||[]).join(', '))
      + (edit ? kpi('ID inayofuata / Next serial', esc(String(d.nextSerial||'')), 'herufi za kwanza / ' + esc(String(d.nextSerial||'')).padStart(3, '0') + ' / ' + esc(String(d.year||''))) : '')
      + '</div>'
      + (edit ? '' : '<div class="note">🔒 Orodha ya kusoma tu ya wafanyakazi wa zone zako (' + esc((d.zones||[]).join(', ') || '—') + '). Ukiona jina linalokosekana, wadhifa, timu, simu au benki isiyo sahihi, tuma kwa HR / admin: '
          + '<b>JINA KAMILI (kama benki) · WADHIFA · TIMU · SIMU · BENKI + AKAUNTI · TIN</b>. Marekebisho hufanywa na ' + esc(d.editRoles || 'MANAGEMENT') + ' au admin.'
          + ' / Read-only list of your zones\' staff. A missing name or a wrong role, team, phone or bank: send HR / admin <b>full name (as at the bank) · role · team · phone · bank + account · TIN</b>. Changes are made by ' + esc(d.editRoles || 'MANAGEMENT') + ' or an admin.</div>')
      + (off ? '<div class="note"><b>Field Officer aliyeondoka kazini:</b> bofya jina lake kwenye orodha, kisha kitufe chekundu, kumtoa (Inactive). Ni Field Officer wa zone zako tu; kumrudisha ni kazi ya ' + esc(d.editRoles || 'MANAGEMENT') + ' au admin.'
          + ' / <b>A Field Officer who has left:</b> tap the name in the list, then the red button, to switch them off (Inactive). Only a Field Officer of your zones; bringing one back is for ' + esc(d.editRoles || 'MANAGEMENT') + ' or an admin.</div>' : '')
      + (d.on === false ? '<div class="note">⚠ ' + esc(d.note || '') + '</div>' : '')
      + (d.noZoneTeams && d.noZoneTeams.length
          ? '<div class="note bad">Timu bila zone kwenye Teams & Staff: ' + esc(d.noZoneTeams.join(', '))
            + '. / Teams with no zone on Teams & Staff: set it there so their officers find their names on the request tab.</div>' : '')
      /* THE ZONE LIST SAYS WHO THE GMO IS, THE TABLE DOES NOT (handbook Part 247). "show them like NORTH - [GMO name, left out here] so that i sort with either
         remembrance" (15 Dec) and, after the first reading put the name into the table's Zone cell: "I meant the select list to have zone and gmo not
         update in the data table. Since it's export should have everything" (20 Dec). The option's VALUE stays the plain zone, so the filter, the
         remembered choice and everything that compares a zone read exactly what they always read; only the words a person picks from carry the GMO. */
      + bar('<select data-filter="zone"><option value="">Zone zote / All zones</option>'
        + (d.zones||[]).map(function(z){ return '<option value="' + esc(z) + '"' + (S.filters.zone===z?' selected':'') + '>' + esc(advZoneLabel_(d, z)) + '</option>'; }).join('') + '</select>'
        + '<select data-filter="status"><option value="">Active + Inactive</option>'
          + '<option value="ACTIVE"' + (S.filters.status==='ACTIVE'?' selected':'') + '>Active</option>'
          + '<option value="INACTIVE"' + (S.filters.status==='INACTIVE'?' selected':'') + '>Inactive</option></select>'
        /* newAdvStaff, not newStaff: Teams & Staff's by-person card (removed on 24 Nov 2026) had a "+ Mpya / New" button that
           carried that id, and wireForms wires by id -- the later wiring won, and this button opened the wrong form. The name stays. */
        + (edit ? '<button class="btn sm" id="newAdvStaff">+ Staff mpya / New staff</button>' : '<span class="chip mut">kusoma tu / read-only</span>'));
    /* Eleven columns: on a laptop the list wraps to the card's width so Status (the last one) is in sight without a
       scroll right -- "the table should autofit width so that hr sees to status of active and inactive". */
    S.fit = true;
    // who drives for a team, on the rows that are still Active (handbook Part 277): the mark stays on a card that left, and is not shown for it
    S.rows = (d.rows || []).map(function(r){
      if (!r.driver_of || String(r.status||'').toUpperCase() === 'INACTIVE') return r;
      var o = {}; for (var k in r) o[k] = r[k]; o.drives = r.driver_of; return o;
    });
    S.cols = [col('id','ID'), col('name','Jina / Name'), col('role','Wadhifa / Role'),
      /* The Zone cell is the zone as the registry holds it, whoever the row is: the list is exported (Excel, JPG, CSV), and an export "should have
         everything", not a name worked out for the screen. The GMO's name is in the zone dropdown above (advZoneLabel_), where a zone is CHOSEN. */
      col('zone','Zone'),
      col('phone','Simu / Phone'),
      col('bank','Benki / Bank'), col('account','Akaunti / Account'), col('reg_date','Start date','date'),
      col('birth_date','Kuzaliwa / Birth date','date'),
      {key:'status', label:'Status', cls:function(r){ return String(r.status||'').toUpperCase()==='INACTIVE' ? 'bad' : 'good'; }}];
    // a column only once somebody drives: until then the eleven that fit a laptop stay as they are
    if (S.rows.some(function(r){ return r.drives; })) { S.cols.splice(4, 0, col('drives', 'Dereva / Driver')); S.fit = 'words'; }     // whole words only: a squeezed column must not cut NORTH in two
    ONROW = edit ? advStaffForm : off ? advStaffOff : null;
    S.foot = money(d.count) + ' staff · ' + money(d.active) + ' active' + (edit ? '' : ' · kusoma tu / read-only')
      + (off ? ' · bofya Field Officer aliyeondoka kumtoa / tap a Field Officer who left to switch them off' : '');
  });
};

function advStaffForm(x){
  var m = S.advStaffMeta || { zones: [] };
  var isNew = !x;
  var v = function(k){ return x && x[k] != null ? x[k] : ''; };
  var fld = function(id, label, val, type, extra){
    return '<div class="fld"><label>' + label + '</label><input id="' + id + '" type="' + (type||'text') + '" value="' + esc(String(val)) + '"' + (extra||'') + '></div>'; };
  drawer('<h3>' + (isNew ? 'Staff mpya / New staff' : esc(x.name)) + '</h3>'
    + '<div class="sub">' + (isNew
        ? 'ID itatengenezwa: herufi za kwanza za jina / namba ya mfululizo / mwaka (mf. JMM/001/2026). / The ID is generated: initials / running number / year.'
        : 'ID: <b>' + esc(x.id) + '</b> · ' + esc(x.status||'')) + '</div>'
    + '<div id="asMerge"></div><div id="asNote"></div>'
    + fld('asReg', 'START DATE', v('reg_date') ? String(v('reg_date')).slice(0,10) : today(), 'date')
    + fld('asId', 'ID (acha wazi itengenezwe / leave blank to generate)', v('id'), 'text', isNew ? '' : ' readonly')
    + fld('asName', 'STAFF NAME *', v('name'))
    + fld('asPhone', 'PHONE', v('phone'), 'tel') + fld('asPhone2', 'PHONE 2', v('phone2'), 'tel')
    /* ROLE as Roles & access spells it: the request tab lists a name only under its own role,
       so a role typed another way puts the person on nobody's list. Free text stays allowed. */
    + '<div class="fld"><label>ROLE (kama Nafasi na ruhusa inavyouita / as Roles &amp; access spells it)</label><input id="asRole" list="asRoles" value="' + esc(String(v('role'))) + '">'
      + '<datalist id="asRoles">' + (m.roleNames||[]).map(function(r){ return '<option value="' + esc(r) + '">'; }).join('') + '</datalist></div>'
    /* A TEAM OR A ZONE, AND A CHOSEN TEAM FILLS THE ZONE (handbook Part 249): "Adding staff and choosing team should autofill zone - so put both team and zone where
       one of them must be compulsory and not strictly which so a staff can be added with zone without team". The two stand together so that the zone is seen to fill. */
    + '<div class="fld"><label>TIMU / TEAM (hiari / optional)</label><input id="asTeam" list="asTeams" autocomplete="off" value="">'
      + '<datalist id="asTeams">' + (m.teamZones||[]).map(function(t){ return '<option value="' + esc(t.team) + '"' + (t.zone ? ' label="' + esc(t.zone) + '"' : '') + '>'; }).join('') + '</datalist>'
      + '<div class="fldnote" id="asTeamNote">Chagua timu, zone hujazwa yenyewe. Timu au zone: moja inatosha. Timu inaandikwa kwenye cheo (mf. Field Officer - JINA LA TIMU)'
        + (isNew ? '' : '; kwa aliyepo, chagua timu hapa ukitaka kuibadilisha tu') + '. / Pick a team and the zone fills in. A team or a zone: one is enough. The team is written into the role (e.g. Field Officer - TEAM NAME)'
        + (isNew ? '' : '; for someone already here, pick a team only to change it') + '.</div></div>'
    + '<div class="fld"><label>ZONE (chini ya GMO / under GMO)</label><input id="asZone" list="asZones" value="' + esc(v('zone')) + '">'
      + '<datalist id="asZones">' + (m.zones||[]).map(function(z){ var g = advZoneLabel_(m, z); return '<option value="' + esc(z) + '"' + (g !== z ? ' label="' + esc(g) + '"' : '') + '>'; }).join('') + '</datalist>'
      + '<div class="fldnote">Zone kama ilivyo kwenye Teams & Staff, ndiyo inayomfanya afisa aone jina lake. / The zone as Teams & Staff spells it: that is what lets an officer find this name.</div></div>'
    + fld('asRes', 'Residence', v('residence'))
    + fld('asBank', 'BANK NAME', v('bank')) + fld('asAcc', 'ACCOUNTS', v('account'))
    + fld('asNida', 'NIDA-No', v('nida'), 'text', ' inputmode="numeric"')
    + fld('asBirth', 'BIRTH DATE (kutoka NIDA / from the NIDA number)', v('birth_date') ? String(v('birth_date')).slice(0,10) : '', 'date')
    + fld('asG1', 'JINA LA MDHAMINI', v('guarantor1')) + fld('asG1P', 'SIMU YA MDHAMINI', v('guarantor1_phone'), 'tel')
    + fld('asG2', 'JINA LA MDHAMINI 2', v('guarantor2')) + fld('asG2P', 'SIMU YA MDHAMINI 2', v('guarantor2_phone'), 'tel')
    + fld('asTin', 'TIN-No', v('tin')) + fld('asNssf', 'NSSF-No', v('nssf'))
    + '<button class="btn w" id="asSave">Hifadhi / Save</button>'
    + (isNew ? '' : advStatusBtns_(x) + advDriverHtml_(x, m)));
  if (!isNew) advDriverWire_(x, m);
  // A team picked or typed fills the zone with the team's own zone (a zone typed afterwards stays: it wins); a team with no zone says so and leaves the zone alone.
  $('#asTeam').oninput = function(){
    var t = advTeamPick_(m, $('#asTeam').value), note = $('#asTeamNote');
    if (!t) return;
    if (t.zone) $('#asZone').value = t.zone;
    note.textContent = t.zone ? 'Zone imejazwa: ' + t.zone + '. / Zone filled in: ' + t.zone + '.'
      : 'Timu hii haina zone kwenye Teams & Staff: andika zone. / This team has no zone on Teams & Staff: type the zone.';
  };
  // The birth date follows the NIDA number as it is typed: its first eight digits, YYYYMMDD.
  $('#asNida').oninput = function(){
    var dg = String($('#asNida').value).replace(/\D/g, '');
    if (dg.length >= 8) $('#asBirth').value = dg.slice(0,4) + '-' + dg.slice(4,6) + '-' + dg.slice(6,8);
  };
  $('#asSave').onclick = function(){
    if (!$('#asName').value.trim()){ toast('Jina linahitajika. / The name is required.', true); return; }
    if (!$('#asZone').value.trim() && !$('#asTeam').value.trim()){ toast('Chagua timu au zone. / Pick a team or a zone.', true); return; }
    /* A NIDA already on another card is not added twice (handbook Part 252): the server answers needsMerge, the card and each box beside what was typed, and the person
       ticks what to take; the same body goes again with mergeInto and take. */
    var body = function(extra){
      var b = { id: $('#asId').value, regDate: $('#asReg').value, name: $('#asName').value, phone: $('#asPhone').value, phone2: $('#asPhone2').value,
        role: $('#asRole').value, team: $('#asTeam').value, residence: $('#asRes').value, bank: $('#asBank').value, account: $('#asAcc').value, zone: $('#asZone').value,
        nida: $('#asNida').value, birthDate: $('#asBirth').value, guarantor1: $('#asG1').value, guarantor1Phone: $('#asG1P').value,
        guarantor2: $('#asG2').value, guarantor2Phone: $('#asG2P').value, tin: $('#asTin').value, nssf: $('#asNssf').value,
        status: x ? x.status : 'Active' };
      for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) b[k] = extra[k];
      return b;
    };
    var done = function(r){
      toast((r.merged ? 'Imeunganishwa / Merged into: ' : r.created ? 'Imeongezwa / Added: ' : 'Imehifadhiwa / Saved: ') + r.id + (r.team ? ' · ' + r.role : '') + ' · ' + r.zone);
      closeDrawer(); render({ force:true });
    };
    /* A refusal is also written into the form, as text: a NIDA that is on several cards names each of them, and a person has to read, copy and act on those names, which a
       toast does not stay long enough for (handbook Part 253). */
    var fail = function(e){
      var msg = String((e && e.message) || e);
      toast(msg, true);
      var nt = $('#asNote');
      if (nt){ nt.innerHTML = '<div class="note bad">' + esc(msg) + '</div>'; try { nt.scrollIntoView({ block: 'start' }); } catch (err) {} }
    };
    var mg = $('#asMerge'), nt0 = $('#asNote'); if (mg) mg.innerHTML = ''; if (nt0) nt0.innerHTML = '';   // a new press starts from a clean form: no old prompt, no old refusal
    srv('advStaffSave', body())
      .then(function(r){
        if (r && r.needsMerge) advMergeAsk_(r, function(extra){ return srv('advStaffSave', body(extra)).then(done).catch(fail); });
        else done(r);
      })
      .catch(fail);
  };
  if (!isNew) {
    var setStatus = function(next){
      if (!confirm(next === 'Inactive'
          ? 'Mtoe ' + x.name + ' (Inactive)? Anatoka kwenye orodha za maombi; historia yake inabaki.\n\nSet ' + x.name + ' Inactive? Off every request list; their history is kept.'
          : 'Mrudishe ' + x.name + ' (Active)?\n\nSet ' + x.name + ' Active again?')) return;
      srv('advStaffStatus', { id: x.id, status: next })
        .then(function(){ toast(x.name + ' → ' + next); closeDrawer(); render({ force:true }); })
        .catch(function(e){ toast(String(e.message||e), true); });
    };
    $('#asActive').onclick = function(){ setStatus('Active'); };
    $('#asInactive').onclick = function(){ setStatus('Inactive'); };
  }
}
/* ACTIVE / INACTIVE AS TWO BUTTONS, green on the left and red on the right, the current state lit and dead -- "activate and
   deactivate are confusing madam hr, have it to left and right button green and red, not the single gray one" / "we need
   like deactivating these left staff". The live button is the action: red takes out someone who left. */
function advStatusBtns_(x){
  var inactive = String(x.status||'').toUpperCase() === 'INACTIVE';
  return '<div class="fld" style="margin-top:10px"><label>Hali / Status: <b>' + (inactive ? 'Inactive' : 'Active') + '</b></label>'
    + '<div style="display:flex;gap:8px">'
    + '<button class="btn w good" id="asActive" style="flex:1"' + (inactive ? '' : ' disabled') + '>✓ Active / Anafanya kazi</button>'
    + '<button class="btn w danger" id="asInactive" style="flex:1"' + (inactive ? ' disabled' : '') + '>✕ Inactive / Ameondoka</button>'
    + '</div><div class="fldnote">Bofya nyekundu kumtoa aliyeondoka: anatoka kwenye orodha za maombi, historia inabaki. Kijani humrudisha. / Tap red for someone who left: off every request list, history kept. Green brings them back.</div></div>';
}
/* A TEAM'S DRIVER AND THE CAR (handbook Part 277): "GMO assigns a driver per team (HR tab)" -- the owner, 12 Dec 2026. The server says who may choose (canDrive on the
   row, driverTeams of the viewer's zones, the car in use of each) and refuses everything else; this draws the choice and asks. One team, one driver: the answer says
   whose mark came off. */
var advTeamWord_ = function(t){ return String(t == null ? '' : t).trim().replace(/\s+/g, ' ').toUpperCase(); };
function advDriverHtml_(x, m){
  if (!x || (!x.canDrive && !x.driver_of)) return '';
  var box = '<div class="fld" style="margin-top:10px"><label>🚗 Dereva wa timu / Team driver</label>';
  if (m.driversReady === false) return box + '<div class="note">' + esc(m.driverNote || '') + '</div></div>';
  var mine = x.driver_of ? advTeamWord_(x.driver_of) : '', want = mine || advTeamWord_(x.roleTeam), picked = '';
  var opts = (m.driverTeams || []).map(function(t){
    var on = advTeamWord_(t) === want; if (on) picked = t;
    return '<option value="' + esc(t) + '"' + (on ? ' selected' : '') + '>' + esc(t) + '</option>';
  }).join('');
  var active = String(x.status||'').toUpperCase() !== 'INACTIVE';
  if (mine) box += '<div class="note">' + (active ? 'Sasa ni dereva wa <b>' + esc(x.driver_of) + '</b>' : 'Alikuwa dereva wa <b>' + esc(x.driver_of) + '</b>')
    + ((m.cars || {})[x.driver_of] ? ' · gari ' + esc(m.cars[x.driver_of]) : '') + (active ? '. / Drives for ' : '. / Drove for ') + esc(x.driver_of) + '.</div>';
  if (x.canDrive) box += '<select id="asDrvTeam"><option value="">— chagua timu / pick a team —</option>' + opts + '</select>'
    + '<input id="asDrvPlate" autocomplete="off" autocapitalize="characters" placeholder="Namba ya gari / Car plate (T123ABC)" value="' + esc((m.cars || {})[picked] || '') + '" style="margin-top:6px">'
    + '<button class="btn w" id="asDrvSet" type="button" style="margin-top:6px">🚗 ' + (mine ? 'Hifadhi dereva / Save driver' : 'Mfanye dereva / Make driver') + '</button>';
  if (mine) box += '<button class="btn w ghost" id="asDrvOff" type="button" style="margin-top:6px">Ondoa udereva / Remove as driver</button>';
  return box + '<div class="fldnote" style="font-size:12px;color:var(--mut);margin-top:6px">Timu moja, dereva mmoja: ukimchagua huyu, dereva wa awali wa timu hiyo anaondolewa. / One team, one driver: choosing this person takes the mark off the team\'s earlier driver.</div></div>';
}
function advDriverSaid_(x, r){
  var s = x.name + ' ni dereva wa ' + r.team + ' · ' + r.plate;
  if (r.replaced && r.replaced.length) s += '. Ameondolewa / Taken off: ' + r.replaced.join(', ');
  if (r.leftTeam) s += '. ' + r.leftTeam + ' haina dereva sasa / now has no driver';
  if (r.movedFrom && r.movedFrom !== r.leftTeam) s += '. Gari limetoka / Car moved from ' + r.movedFrom;
  return s + '.';
}
function advDriverWire_(x, m){
  var sel = $('#asDrvTeam'), plate = $('#asDrvPlate'), go = $('#asDrvSet'), off = $('#asDrvOff'), typed = false;
  if (plate) plate.oninput = function(){ typed = true; };
  if (sel) sel.onchange = function(){ if (!typed && plate) plate.value = (m.cars || {})[sel.value] || ''; };     // a team's own car fills itself in; a typed plate stays
  if (go) go.onclick = function(){
    if (!sel.value){ toast('Chagua timu. / Pick a team.', true); return; }
    if (!plate.value.trim()){ toast('Andika namba ya gari. / Type the car\'s plate.', true); return; }
    go.disabled = true;                              // one press, one ask
    srv('advDriverSet', { id: x.id, key: x.id, what: 'driver', team: sel.value, plate: plate.value })
      .then(function(r){ toast(advDriverSaid_(x, r)); closeDrawer(); render({ force:true }); })
      .catch(function(e){ go.disabled = false; toast(String(e.message||e), true); });
  };
  if (off) off.onclick = function(){
    if (!confirm('Ondoa udereva wa ' + x.name + '?\n\nRemove ' + x.name + ' as a team\'s driver?')) return;
    off.disabled = true;
    srv('advDriverSet', { id: x.id, key: x.id, what: 'driver-off', on: false })
      .then(function(){ toast(x.name + ': si dereva tena / no longer a driver'); closeDrawer(); render({ force:true }); })
      .catch(function(e){ off.disabled = false; toast(String(e.message||e), true); });
  };
}
/* A GMO'S ONE BUTTON ON THE HR STAFF LIST (handbook Part 274): "GMO should be able to deactivate field officer ... at hr and staff nav i gave them (GMO)" -- the owner,
   22 Dec 2026. The list stays read-only. A row the SERVER marked (x.canOff: an Active card whose role reads as Field Officer, in the viewer's own zones) opens this small
   card: the name, the ID, the role and the zone the list already shows, and the red button alone. Any other row says in a toast why it opens nothing. Nothing here decides
   who may: the server refuses everything else (advStaffStatus), and bringing somebody back stays with the people who change the registry. */
function advStaffOff(x){
  if (!x) return;
  if (!x.canOff){
    toast(String(x.status||'').toUpperCase() === 'INACTIVE'
      ? 'Tayari Inactive. Kumrudisha (Active) ni kazi ya HR / admin. / Already Inactive. Bringing them back (Active) is for HR / admin.'
      : 'Unaweza kumtoa Field Officer tu. Kwa mwingine yeyote tuma kwa HR / admin. / You may switch off a Field Officer only. For anyone else, send HR / admin.', true);
    return;
  }
  drawer('<h3>' + esc(x.name) + '</h3>'
    + '<div class="sub">ID: <b>' + esc(x.id) + '</b> · ' + esc(x.role||'') + ' · ' + esc(x.zone||'') + '</div>'
    + advDriverHtml_(x, S.advStaffMeta || {})
    + '<div class="note">Bofya nyekundu kama Field Officer huyu ameondoka kazini: anatoka kwenye orodha za maombi, na hawezi kuingia tena HOPE Calls kwa Staff ID hii; historia yake inabaki. Kumrudisha (Active) hufanywa na HR / admin.'
      + ' / Tap red if this Field Officer has left: off every request list, and a new sign-in to HOPE Calls with this staff ID is refused; their history is kept. Bringing them back (Active) is done by HR / admin.</div>'
    + '<button class="btn w danger" id="asOff">✕ Inactive / Ameondoka</button>');
  advDriverWire_(x, S.advStaffMeta || {});
  $('#asOff').onclick = function(){
    if (!confirm('Mtoe ' + x.name + ' (Inactive)? Anatoka kwenye orodha za maombi; historia yake inabaki. Kumrudisha ni kazi ya HR / admin.\n\nSet ' + x.name + ' Inactive? Off every request list; their history is kept. Bringing them back is for HR / admin.')) return;
    var b = $('#asOff'); b.disabled = true;                       // one tap, one ask
    srv('advStaffStatus', { id: x.id, status: 'Inactive' })
      .then(function(){ toast(x.name + ' → Inactive'); closeDrawer(); render({ force:true }); })
      .catch(function(e){ b.disabled = false; toast(String(e.message||e), true); });
  };
}

/* =====================================================================================
   THE MINUTES / MB REQUEST (item 22 of the owner's 12 Dec 2026 tasking, handbook Part 268):
     "Advance request also requests minutes/MB/both, routed to accountants' own Bundle Report tab ...
      the month's top-5 app MB usage; auto-rejects an MB request when the #1 app is
      Instagram/Telegram/Facebook/TikTok."
   A CARD UNDER THE ADVANCE FORM, for the same person the form is for (the server decides who it is, exactly as it does for an
   advance: bundleMine / bundleRequest in api/_lib/portal-core.js). Minutes, MB or both, a whole number each and a note. The
   request goes to the accountants' Bundle requests service under Fedha / Finance (bundle.js); a request for both is two requests there.
   THE ADVANCE FORM ITSELF IS NOT TOUCHED: VIEWS.advreq above is the one that has always been; this file ends by wrapping it,
   so the card is asked beside it and drawn under it, and a card that could not be read says so on itself and never in its way.
   WHAT THE APP ADDS. Inside the installed HOPE Calls app this page can read the month's MOBILE DATA of each app on the phone
   (window.HopeCalls.getAppUsage, behind Android's own "usage access" permission, which the person gives in the phone's settings).
   The top apps are shown to the person and sent WITH an MB request, so the accountants see what the data was spent on and the
   server can refuse a request whose biggest app is on the owner's list. In a browser, in an older app or before the permission
   is given there is nothing to read: the request is sent without it and says so. The page decides nothing: the server cleans
   what it is sent, applies the rule and says what became of each request.
   What a repaint must keep: the card is the LAST thing in HEAD (S.bnrBase is HEAD without it) and is drawn again from BNR_,
   which holds what was typed, so a repaint of the screen never loses it; every control is an inline handler, as the other
   screens' are. A late answer (the phone's reading, a request that comes back) touches the screen only while this screen is
   the one open. */
var BNR_ = { d: null, kind: 'minutes', minutes: '', mb: '', note: '', sid: '', busy: false, usage: null, usageState: '', result: null, probed: false };

function bnrSid_(){ return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
/** The phone bridge, only when this build of the app can read usage (an older app has the bridge and not these methods). */
function bnrBridge_(){
  var b = typeof androidBridge_ === 'function' ? androidBridge_() : null;
  return b && typeof b.getAppUsage === 'function' && typeof b.hasUsageAccess === 'function' ? b : null;
}
/** Read the month's usage from the phone: the first day of this month (East Africa time, 00:00) to now, the apps with the most first. */
function bnrRead_(){
  var b = bnrBridge_();
  if (!b) { BNR_.usageState = 'nobridge'; BNR_.usage = null; return; }
  var since = Date.parse(today().slice(0, 7) + '-01T00:00:00+03:00'), until = Date.now();
  try {
    var raw = JSON.parse(String(b.getAppUsage(since, until, 60)));
    if (raw && raw.error === 'permission') { BNR_.usageState = 'nopermission'; BNR_.usage = null; }
    else if (!raw || raw.error || Object.prototype.toString.call(raw.apps) !== '[object Array]') { BNR_.usageState = 'error'; BNR_.usage = null; }
    else { BNR_.usage = { since: since, until: until, apps: raw.apps }; BNR_.usageState = 'read'; }
  } catch (e) { BNR_.usageState = 'error'; BNR_.usage = null; }
}
/** Ask the phone whether the permission is given and, when it is, read. Never throws: a phone that cannot answer is the browser's case. */
function bnrProbe_(){
  var b = bnrBridge_();
  if (!b) { BNR_.usageState = 'nobridge'; BNR_.usage = null; return; }
  var ok = false;
  try { ok = !!b.hasUsageAccess(); } catch (e) { ok = false; }
  if (!ok) { BNR_.usageState = 'nopermission'; BNR_.usage = null; return; }
  bnrRead_();
}
/** The first look at the phone is taken a moment AFTER the screen is drawn (reading every app's data is not something to hold a paint for), and only when an MB request is being made. */
function bnrSoon_(){
  if (BNR_.probed || BNR_.kind === 'minutes' || !bnrBridge_()) return;
  BNR_.probed = true;
  BNR_.usageState = 'reading';
  setTimeout(function(){ bnrProbe_(); bnrRedraw_(true); }, 80);
}
/** Draw the card again where it stands, and in HEAD, so that a later repaint of the whole screen draws the same card. `onlyUsage` swaps just the phone's panel (a person may be typing in the boxes beside it). Nothing is touched when another screen is open: HEAD is that screen's then. */
function bnrRedraw_(onlyUsage){
  if (S.view !== 'advreq') return;
  if (typeof S.bnrBase === 'string') HEAD = S.bnrBase + bnrCard_();
  var u = document.getElementById('bnrUsage');
  if (onlyUsage && u && BNR_.d && BNR_.d.who) { u.outerHTML = bnrUsageHtml_(BNR_.d); return; }
  var h = document.getElementById('bnrHost');
  if (h) h.outerHTML = bnrCard_();
}
function bnrKind_(v){ BNR_.kind = v === 'mb' || v === 'both' ? v : 'minutes'; bnrSoon_(); bnrRedraw_(); return false; }
function bnrGrant_(){
  var b = bnrBridge_();
  if (b && typeof b.requestUsageAccess === 'function') { try { b.requestUsageAccess(); } catch (e) { toast('Haikufungua mipangilio. / Could not open the settings.', true); } }
  return false;
}
function bnrRecheck_(){ BNR_.probed = true; BNR_.usageState = 'reading'; bnrRedraw_(true); setTimeout(function(){ bnrProbe_(); bnrRedraw_(true); }, 80); return false; }

function bnrKindWord_(k){ return k === 'mb' ? 'MB' : 'dakika / minutes'; }
/** What the page can say of the phone's usage, in the person's own words. */
function bnrUsageHtml_(d){
  var st = BNR_.usageState || (bnrBridge_() ? 'reading' : 'nobridge');
  var social = (d.social || []).join(', ');
  var rule = social ? '<div class="fldnote">Ombi la MB linakataliwa kiotomatiki programu yako kubwa ikiwa ni mojawapo ya: <b>' + esc(social) + '</b>. '
    + '/ An MB request is refused automatically when your biggest app is one of: <b>' + esc(social) + '</b>.</div>' : '';
  var body;
  if (st === 'read') {
    var apps = (BNR_.usage && BNR_.usage.apps) || [];
    body = apps.length
      ? '<div class="scroll"><table class="tbl" style="margin-top:6px"><thead><tr><th>Programu / App</th><th>MB</th></tr></thead><tbody>'
        + apps.slice(0, 5).map(function(a){ return '<tr><td style="white-space:normal;overflow-wrap:anywhere">' + esc(a.app || a.pkg || '') + '</td><td>' + money(a.mb) + '</td></tr>'; }).join('')
        + '</tbody></table></div><div class="fldnote">Hizi ndizo programu 5 zilizotumia data nyingi zaidi kwenye simu hii mwezi huu. Majina na MB za programu zilizosomwa zinatumwa pamoja na ombi la MB; wahasibu wanaona 5 za juu. '
        + '/ These are the 5 apps that used the most data on this phone this month. The names and MB of the apps that were read are sent with an MB request; the accountants see the top 5.</div>'
      : '<div class="fldnote">Hakuna matumizi ya data ya simu yaliyosomwa mwezi huu. / No mobile data use was read this month.</div>';
  } else if (st === 'nopermission') {
    body = '<div class="note" style="margin:6px 0">Ruhusa ya kusoma matumizi ya data haijatolewa. Bila hiyo ombi la MB linatumwa bila data hii na wahasibu wataona hilo. '
      + '/ The permission to read data usage is not given. Without it an MB request goes without this data and the accountants see that.</div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" type="button" onclick="return bnrGrant_()">Toa ruhusa / Give permission</button>'
      + '<button class="btn sm ghost" type="button" onclick="return bnrRecheck_()">Nimetoa ruhusa / I have given it</button></div>'
      + '<div class="fldnote">Programu inasoma majina ya programu na MB zake za mwezi huu tu, hakuna kingine. / The app reads only the names of the apps and their MB this month, nothing else.</div>';
  } else if (st === 'error') {
    body = '<div class="note" style="margin:6px 0">Matumizi ya data hayakusomeka. Ombi litatumwa bila hayo. / The data usage could not be read. The request will go without it.</div>'
      + '<button class="btn sm ghost" type="button" onclick="return bnrRecheck_()">Jaribu tena / Try again</button>';
  } else if (st === 'reading') {
    body = '<div class="fldnote">Inasoma matumizi ya data ya mwezi huu… / Reading this month\'s data usage…</div>';
  } else {
    body = '<div class="note" style="margin:6px 0">Ombi hili litatumwa bila data ya matumizi ya simu (unatumia kivinjari au programu ya zamani). Wahasibu wataona kwamba haikusomwa. '
      + '/ This request will go without the phone\'s data usage (you are in a browser or an older app). The accountants will see that it was not read.</div>';
  }
  return '<div class="fld" id="bnrUsage"><label>Matumizi ya data ya simu mwezi huu / This month\'s data use on the phone</label>' + body + rule + '</div>';
}
/** What became of the last request, kept on the card until the next one (a toast is gone before it is read). */
function bnrResultHtml_(r){
  if (!r) return '';
  var lines = (r.requests || []).map(function(x){
    var amount = money(x.amount) + (x.kind === 'mb' ? ' MB' : ' dakika / min');
    return x.status === 'rejected'
      ? '<div class="note bad" style="margin:10px 14px 0">⛔ ' + esc(amount) + ': ' + esc(x.why || 'Imekataliwa. / Refused.') + '</div>'
      : '<div class="note" style="margin:10px 14px 0">✅ ' + esc(amount) + ': limetumwa kwa wahasibu. / sent to the accountants.</div>';
  }).join('');
  return lines
    + (r.again ? '<div class="note" style="margin:10px 14px 0">Ombi hili lilishatumwa. / This request was already sent.</div>' : '')
    + (r.usageNote ? '<div class="note" style="margin:10px 14px 0">' + esc(r.usageNote) + '</div>' : '');
}
/** The person's own latest requests, drawn only when the server proved who they are (it sends nobody else's). Two columns that wrap: as five columns of one line
    each, the status and the reason of a refusal were off the side of a phone, the reason some 2,500 pixels long (handbook Part 298). */
function bnrMineHtml_(d){
  var m = d.mine || [];
  if (!m.length) return '';
  var cell = '<td style="white-space:normal;vertical-align:top">';
  return '<div style="margin:14px 14px 0"><b>Maombi yako ya karibuni / Your latest requests</b></div>'
    + '<div class="scroll" style="margin:6px 14px 14px"><table class="tbl"><thead><tr><th>Ombi / Request</th><th>Hali / Status</th></tr></thead><tbody>'
    + m.map(function(x){
        return '<tr>' + cell + '<b>' + money(x.amount) + ' ' + esc(bnrKindWord_(x.kind)) + '</b><div class="fldnote">' + esc(eatDt_(x.at)) + '</div></td>'
          + cell + esc(x.statusText || x.status) + (x.why ? '<div class="fldnote">' + esc(x.why) + '</div>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
}
/** THE CARD: what the server said (bundleMine), what was typed (BNR_), what the phone gave. */
function bnrCard_(){
  var d = BNR_.d;
  var head = '<div class="card" id="bnrHost" style="margin-top:14px"><div class="card-h">📶 Omba dakika au MB / Ask for minutes or MB</div>';
  if (!d) return head + '<div class="note bad" style="margin:10px 14px 14px">Ombi la dakika au MB haliwezi kupakiwa sasa. Fungua ukurasa tena. / The minutes and MB request cannot be loaded now. Open the page again.</div></div>';
  if (d.ready === false) return head + '<div class="note bad" style="margin:10px 14px 14px">⚠ ' + esc(d.note || '') + '</div></div>';
  if (!d.who) {
    return head + '<div class="sub" style="margin:10px 14px 14px">'
      + (d.whyNote ? esc(d.whyNote) : 'Chagua jina lako juu ili kuomba dakika au MB. / Pick your name above to ask for minutes or MB.') + '</div></div>';
  }
  var kind = BNR_.kind, o = d.open || {};
  var lim = d.limits || {};
  var opt = function(v, w){ return '<option value="' + v + '"' + (kind === v ? ' selected' : '') + '>' + w + '</option>'; };
  var who = '<div class="facts"><div class="frow"><span>Kwa / For</span><b>' + esc(d.who.name) + '</b></div>'
    + '<div class="frow"><span>Wadhifa / Role</span><span>' + esc(d.who.role || '—') + '</span></div>'
    + '<div class="frow"><span>Zone</span><span>' + esc(d.who.zone || '—') + '</span></div></div>';
  var openNote = (o.minutes || o.mb)
    ? '<div class="note" style="margin:10px 14px 0">Una ombi ambalo halijahudumiwa: ' + (o.minutes ? 'dakika / minutes' : '') + (o.minutes && o.mb ? ' na / and ' : '') + (o.mb ? 'MB' : '')
      + '. Subiri lihudumiwe au likataliwe kabla ya kuomba tena aina hiyo. / You have a request that is not served yet. Wait until it is served or refused before asking for that kind again.</div>' : '';
  var form = d.canAsk === false
    ? '<div class="note" style="margin:10px 14px 14px">Msimbo wa kutazama tu hauwezi kuomba. / A view-only code cannot ask.</div>'
    : '<div class="cleanbox">'
      + '<div class="fld"><label for="bnrKind">Unaomba nini / What are you asking for</label><select id="bnrKind" onchange="return bnrKind_(this.value)">'
        + opt('minutes', 'Dakika / Minutes') + opt('mb', 'MB') + opt('both', 'Dakika na MB / Minutes and MB') + '</select></div>'
      + (kind !== 'mb' ? '<div class="fld"><label for="bnrMin">Dakika / Minutes (hadi / up to ' + money(lim.minutes || 0) + ')</label>'
        + '<input id="bnrMin" type="number" inputmode="numeric" min="1" step="1" value="' + esc(BNR_.minutes) + '" oninput="BNR_.minutes=this.value"></div>' : '')
      + (kind !== 'minutes' ? '<div class="fld"><label for="bnrMbIn">MB (hadi / up to ' + money(lim.mb || 0) + ')</label>'
        + '<input id="bnrMbIn" type="number" inputmode="numeric" min="1" step="1" value="' + esc(BNR_.mb) + '" oninput="BNR_.mb=this.value"></div>' + bnrUsageHtml_(d) : '')
      + '<div class="fld"><label for="bnrNote">Maelezo / Note (hiari / optional)</label>'
        + '<input id="bnrNote" type="text" maxlength="200" value="' + esc(BNR_.note) + '" oninput="BNR_.note=this.value"></div>'
      + '<button class="btn w" type="button" onclick="return bnrSend_()"' + (BNR_.busy ? ' disabled' : '') + '>' + (BNR_.busy ? 'Inatuma… / Sending…' : 'Tuma ombi / Send request') + '</button>'
      + '<div class="fldnote">Ombi la dakika na la MB ni maombi mawili kwa wahasibu: wanaweza kuhudumia moja na kukataa jingine. '
      + '/ A request for minutes and MB is two requests to the accountants: they can serve one and refuse the other.</div></div>';
  return head + who + bnrResultHtml_(BNR_.result) + openNote + form + bnrMineHtml_(d) + '</div>';
}

function bnrSend_(){
  var d = BNR_.d;
  if (!d || !d.who || BNR_.busy) return false;
  var kind = BNR_.kind;
  var mins = kind === 'mb' ? '' : String(BNR_.minutes || '').trim(), mb = kind === 'minutes' ? '' : String(BNR_.mb || '').trim();
  if (!mins && !mb) { toast('Andika dakika au MB. / Write the minutes or the MB.', true); return false; }
  if (!BNR_.sid) BNR_.sid = bnrSid_();
  // The phone is read again at the moment of sending, so that what goes is what it holds now.
  var usage = null;
  if (mb && bnrBridge_()) { bnrRead_(); usage = BNR_.usageState === 'read' ? BNR_.usage : null; }
  var what = (mins ? 'dakika ' + money(mins) : '') + (mins && mb ? ' na ' : '') + (mb ? 'MB ' + money(mb) : '');
  var whatEn = (mins ? money(mins) + ' minutes' : '') + (mins && mb ? ' and ' : '') + (mb ? money(mb) + ' MB' : '');
  if (!confirm('Tuma ombi la ' + what + ' kwa ' + d.who.name + '? / Send a request for ' + whatEn + ' for ' + d.who.name + '?')) return false;
  BNR_.busy = true; bnrRedraw_();
  var who = { staffId: S.args.staffId || '', staffName: S.args.staffName || '', dev: hcDevice_() };
  srv('bundleRequest', { staffId: d.who.id || who.staffId, staffName: d.who.name, dev: who.dev, minutes: mins, mb: mb, note: BNR_.note, sid: BNR_.sid, usage: usage })
    .then(function(r){
      BNR_.busy = false; BNR_.result = r; BNR_.minutes = ''; BNR_.mb = ''; BNR_.note = ''; BNR_.sid = bnrSid_();
      toast('✅ Ombi limetumwa. / The request is sent.');
      return srv('bundleMine', who).then(function(m){ BNR_.d = m; }).catch(function(){ /* the list is refreshed at the next open */ });
    })
    .then(function(){ bnrRedraw_(); })
    .catch(function(e){ BNR_.busy = false; bnrRedraw_(); toast(String((e && e.message) || e), true); });
  return false;
}

/** THE ADVANCE REQUEST SCREEN WITH ITS CARD. The screen above is wrapped, not changed: it is asked exactly as it was, and the card's own answer is asked beside it
    (one more call in the same wave, for the same person). A card that cannot be had is drawn as such and nothing else on the screen moves. */
var advReqBase_ = VIEWS.advreq;
VIEWS.advreq = function(){
  var who = { staffId: S.args.staffId || '', staffName: S.args.staffName || '', dev: hcDevice_() };
  var rid = S.rid;
  return Promise.all([
    /* The form is taken the moment it is built, and the card is SET beneath it. It was ADDED to whatever HEAD held when the card's answer came: a second load of
       this screen (a tap on the refresh button, or on the menu, while the first was still coming) had built the form again by then, and the card was drawn two
       and three times, only the first of them answering a tap (handbook Part 298). */
    advReqBase_().then(function(){ return HEAD; }),
    srv('bundleMine', who).catch(function(){ return null; })
  ]).then(function(both){
    if (S.rid !== rid) return;
    BNR_.d = both[1]; BNR_.probed = false; BNR_.usageState = '';
    S.bnrBase = both[0]; HEAD = both[0] + bnrCard_(); bnrSoon_();
  });
};
