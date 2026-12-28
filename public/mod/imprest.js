/* imprest -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it was inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/imprest.js?v=BUILD. */

/* =====================================================================================
   IMPREST -- ask, decide, fund, retire, review.
   =====================================================================================
     "our office and field staff always make imprest requests as implemented in Hoop ...
      implement request, approval and report and i'll grant the navs to those responsible ...
      so these people see their history and everything but gm gets email that has the
      details and two links (single tap approval and disapproval or read) ... so we use the
      new way but the accountant infos are no longer there for requesting but they will just
      update funded amount in imprest report tab"
     "so we'll have dashboards of applications per signed in user, and overall in reports"

   Three panes sharing one costed-trip shape: Omba Imprest (impreq, a personal dashboard over
   the requester's OWN history plus the form), Idhini ya Imprest (impappr, the GM's queue and
   the accommodation-rate table), Ripoti ya Imprest (imprep, the whole-company dashboard, and
   where the accountant writes what was actually funded). The GM can also decide straight from
   the emailed one-tap link -- see api/imprest-action.js -- without ever opening this page;
   both paths write through the same imprestDecide on the server. */
function imprestNotReady_(){
  return '<div class="note bad">Jedwali la imprest halijatengenezwa bado. Endesha '
    + '<b>db/RUN-ME-031-imprest.sql</b> kwenye Supabase, kisha rudi hapa. '
    + '/ The imprest tables have not been created yet — run that migration, then come back.</div>';
}

/* ONE VOCABULARY FOR THE STATE, everywhere a status is shown -- the request pane's history,
   the GM's queue, the report. A retired trip is still "approved" in status; retirement is a
   second fact shown beside it. */
function imprestChipCls_(r){
  if (r.status==='approved') return r.retiredAt ? 'ok' : 'warn';
  if (r.status==='rejected') return 'bad';
  return r.stage==='opm' ? 'warn' : 'mut';
}

function imprestChipText_(r){
  /* WAITING FOR THE OPM is its own state, not "pending": the GM has not seen it yet, and the person who asked should
     be told whose desk it is on. A request the OPM has confirmed is pending with the GM, and says so. */
  if (r.status==='pending' && r.stage==='opm') return 'Inasubiri OPM / Waiting for OPM' + (r.routedNames ? ' · ' + r.routedNames : '');
  var s = r.status==='approved' ? 'Imeidhinishwa / Approved' + (r.approved!=null && r.approved!==r.total ? ' · ' + money(r.approved) : '')
    : r.status==='rejected' ? 'Imekataliwa / Rejected'
    : (r.opmBy ? 'Inasubiri GM / With the GM' : 'Inasubiri / Pending');
  if (r.retiredAt) s += ' · retired';
  else if (r.status==='approved') s += ' · bila retirement';
  return s;
}

/* WHAT THE OPM DID, OR WHY THERE WAS NO OPM -- one block, shown in every drawer a request opens in. */
function imprestOpmHtml_(r){
  if (!r.routedVia && !r.opmBy && !r.routedNote) return '';
  var h = '<h4 style="margin:12px 0 4px">Hatua ya OPM / OPM step</h4>';
  if (r.opmBy) {
    h += '<div><b>' + esc(r.opmBy) + '</b> alithibitisha / confirmed <b>' + money(r.opmAmount!=null ? r.opmAmount : r.total) + '</b>'
      + (r.opmAmount!=null && r.opmAmount!==r.total ? ' <span class="mut">(ilioombwa / asked ' + money(r.total) + ')</span>' : '')
      + (r.opmAt ? '<div class="mut" style="font-size:11px">' + esc(new Date(r.opmAt).toISOString().slice(0,16).replace('T',' ')) + '</div>' : '')
      + (r.opmComment ? '<div style="white-space:pre-wrap">' + esc(r.opmComment) + '</div>' : '') + '</div>';
  } else if (r.stage==='opm' && r.status==='pending') {
    h += '<div>Inasubiri / Waiting for <b>' + esc(r.routedNames || r.routedVia) + '</b> (' + esc(r.routedVia) + ')</div>';
  }
  if (r.routedNote) h += '<div class="mut" style="font-size:11.5px;margin-top:4px">' + esc(r.routedNote) + '</div>';
  return h;
}

/* THE BALANCE HAS A DIRECTION. Positive means the traveller brings change back; negative means
   the company owes them -- a bare signed number on a cash sheet gets read both ways. */
function imprestBalanceCls_(r){ return r.retireBalance==null ? 'mut' : r.retireBalance>0 ? 'ok' : r.retireBalance<0 ? 'bad' : 'mut'; }

function imprestBalanceText_(r){
  if (r.retireBalance==null) return '—';
  var b = Number(r.retireBalance)||0;
  if (b>0) return money(b) + ' arudishe / to refund';
  if (b<0) return money(-b) + ' alipwe / to reimburse';
  return money(0);
}

function imprestCostingHtml_(r){
  var line = function(k,calc,v){ return '<tr><td>'+k+'</td><td class="mut" style="font-size:11px">'+calc+'</td>'
    + '<td class="r">'+money(v)+'</td></tr>'; };
  var others = [1,2,3].map(function(i){ return { d:r['other'+i+'Desc'], a:r['other'+i+'Amount'] }; })
    .filter(function(o){ return o.a>0 || o.d; });
  return '<table style="width:100%"><tbody>'
    + line('Nauli / Fare', money(r.fareTrips)+' × '+money(r.farePerTrip), r.fareAmount)
    + line('Malazi / Accommodation', money(r.accomDays)+' siku × '+money(r.accomRate)+' ('+esc(r.imprestRole||'')+')', r.accomAmount)
    + others.map(function(o){ return line(esc(o.d||'Nyingine / Other'), '', o.a); }).join('')
    + '<tr><td><b>JUMLA / TOTAL</b></td><td></td><td class="r"><b>'+money(r.total)+'</b></td></tr>'
    + '</tbody></table>';
}

/* THE PHOTOS ARE SHRUNK ON THE PHONE, before they ever reach the server -- a camera shot is
   3-8MB and three of those per trip would fill the table in a month. Redrawn on a canvas at a
   long side of 1024px and saved as JPEG at 0.6 (usually 60-120KB); if that is still over the
   server's 200KB ceiling it is shrunk again, smaller, until it fits. Decoded ONCE regardless of
   how many sizes are tried -- a phone photo is 3000x4000px, and re-decoding it per attempt is
   how a WebView on a 1GB handset gets killed mid-shrink and the typed actuals with it. */
var IMPREST_PHOTO_MAX = 200*1024;

function imprestDataUrlBytes_(u){
  var i = String(u||'').indexOf(',');
  if (i<0) return 0;
  var b64 = u.slice(i+1), pad = b64.slice(-2)==='=='?2:b64.slice(-1)==='='?1:0;
  return Math.floor(b64.length*3/4) - pad;
}

function imprestLoadImage_(file){
  return new Promise(function(res, rej){
    var fr = new FileReader();
    fr.onerror = function(){ rej(new Error('Picha haikusomeka. / Could not read the photo.')); };
    fr.onload = function(){
      var img = new Image();
      img.onerror = function(){ rej(new Error('Faili si picha. / That file is not an image.')); };
      img.onload = function(){ res(img); };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

/* Does this browser turn a photo the right way up by itself? An Android System WebView older
   than Chromium 81 draws the camera's raw pixels sideways and, once re-encoded here, they stay
   sideways for every reader after -- so only a browser that fails this test pays to read the
   EXIF orientation tag itself, below. */
function imprestAutoOrients_(){ try { return !!(window.CSS && CSS.supports && CSS.supports('image-orientation','from-image')); } catch(e){ return false; } }

function imprestPhotoOrientation_(file){
  return new Promise(function(res){
    var jpeg = /jpe?g/i.test((file&&file.type)||'') || /\.jpe?g$/i.test((file&&file.name)||'');
    if (imprestAutoOrients_() || !file || !jpeg) { res(1); return; }
    var fr = new FileReader();
    fr.onerror = function(){ res(1); };
    fr.onload = function(){
      try {
        var v = new DataView(fr.result), n = v.byteLength, o = 2;
        if (n<4 || v.getUint16(0)!==0xFFD8) { res(1); return; }
        while (o+4<=n) {
          var marker = v.getUint16(o); o+=2;
          if (marker===0xFFE1) {
            var start = o+2;
            if (start+6<=n && v.getUint32(start)===0x45786966) {
              var tiff = start+6, little = v.getUint16(tiff)===0x4949;
              var ifd = tiff+v.getUint32(tiff+4, little), count = v.getUint16(ifd, little);
              for (var i=0;i<count;i++){
                var e = ifd+2+i*12; if (e+12>n) break;
                if (v.getUint16(e, little)===0x0112){ var t=v.getUint16(e+8, little); res(t>=1&&t<=8?t:1); return; }
              }
            }
            res(1); return;
          }
          if ((marker&0xFF00)!==0xFF00 || marker===0xFFDA) { res(1); return; }
          o += v.getUint16(o);
        }
      } catch(e) {}
      res(1);
    };
    fr.readAsArrayBuffer(file.slice(0,65536));
  });
}

function imprestDrawScaled_(img, maxPx, q, orient){
  var w = img.naturalWidth||img.width, h = img.naturalHeight||img.height;
  if (!w || !h) throw new Error('Faili si picha. / That file is not an image.');
  var sc = Math.min(1, maxPx/Math.max(w,h,1));
  var cw = Math.max(1,Math.round(w*sc)), ch = Math.max(1,Math.round(h*sc));
  var swap = orient>=5 && orient<=8;
  var c = document.createElement('canvas'); c.width = swap?ch:cw; c.height = swap?cw:ch;
  var ctx = c.getContext('2d');
  if (!ctx) throw new Error('Simu haina kumbukumbu ya kutosha kupunguza picha hii. / The phone ran out of memory shrinking this photo.');
  ctx.fillStyle = '#fff'; ctx.fillRect(0,0,c.width,c.height);  // a transparent PNG receipt must not turn black as JPEG
  switch(orient){
    case 2: ctx.transform(-1,0,0,1,cw,0); break;
    case 3: ctx.transform(-1,0,0,-1,cw,ch); break;
    case 4: ctx.transform(1,0,0,-1,0,ch); break;
    case 5: ctx.transform(0,1,1,0,0,0); break;
    case 6: ctx.transform(0,1,-1,0,ch,0); break;
    case 7: ctx.transform(0,-1,-1,0,ch,cw); break;
    case 8: ctx.transform(0,-1,1,0,0,cw); break;
  }
  ctx.drawImage(img,0,0,cw,ch);
  return c.toDataURL('image/jpeg', q);
}

function imprestShrinkForReceipt_(file){
  var steps = [[1024,0.6],[800,0.5],[640,0.42],[480,0.35]];
  return Promise.all([imprestLoadImage_(file), imprestPhotoOrientation_(file)]).then(function(r){
    for (var i=0;i<steps.length;i++){
      var u = imprestDrawScaled_(r[0], steps[i][0], steps[i][1], r[1]);
      if (imprestDataUrlBytes_(u) <= IMPREST_PHOTO_MAX) return u;
    }
    throw new Error('Picha ni kubwa mno hata baada ya kupunguzwa. / The photo is too large even after shrinking.');
  });
}

var IMPREST_PAY_MODES = ['MPESA','CRDB','CASH','NMB','AIRTEL MONEY','TIGO PESA','HALOPESA'];

/* THE RECEIPTS, fetched only when somebody asks to see them -- never dragged along with a list. */
function imprestPhotosDrawer_(id){
  drawer('<h3>Picha za risiti / Receipt photos</h3><div class="sk"></div>');
  srv('imprestPhotos', { id: id }).then(function(d){
    var ps = (d.photos||[]).filter(function(p){ return /^data:image\/(jpeg|jpg|png|webp);base64,/.test(String(p.data||'')); });
    drawer('<h3>Picha za risiti / Receipt photos</h3>'
      + (ps.length ? ps.map(function(p){
          return '<div style="margin:8px 0"><img src="'+esc(p.data)+'" alt="risiti '+p.seq+'" '
            + 'style="max-width:100%;border-radius:8px;border:1px solid var(--line)">'
            + '<div class="mut" style="font-size:10px">#'+p.seq+' · '+Math.round((p.bytes||0)/1024)+'KB</div></div>';
        }).join('')
        : '<div class="mut">Hakuna picha. / No photos.</div>'));
  }).catch(function(e){ drawer('<div class="msg bad">'+esc(String(e.message||e))+'</div>'); });
}

/* EVERYTHING ABOUT ONE REQUEST, the way the paper form would read it -- opened by tapping a
   row on any of the three panes. `opts.canRetire` (the requester's own approved, unretired
   trip) and `opts.canFund` (an accountant holding imprep, on an approved row) each add one
   more control at the bottom; neither assumes the other. */
/* THE PURPOSE/SCOPE LINE AND THE FROZEN FOLLOW-UP LIST, on a request's own detail drawer
   (handbook Part 222). Nothing on an old request, or one that named no purpose. A FOLLOWUP
   request's scope opens a small panel below, fetched once on the tap (imprestFollowupRefs):
   never on the drawer's own open, which every drawer already costs nothing extra to show. */
function imprestPurposeLabel_(k){ return k === 'TRAINING' ? 'Mafunzo / Training' : k === 'BOOSTING' ? 'Kuchochea / Boosting' : k === 'FOLLOWUP' ? 'Ufuatiliaji wa wateja / Customer followup' : ''; }
/** Has this request a frozen follow-up list to open. */
function imprestHasFuList_(r){ return r.purposeKind === 'FOLLOWUP' && !!r.scopeKind; }
/** The purpose and the scope, in words. */
function imprestScopeWords_(r){
  var bits = [];
  if (r.purposeKind) bits.push(imprestPurposeLabel_(r.purposeKind));
  if (r.scopeKind) bits.push((IMP_SCOPE_LABELS[r.scopeKind] || r.scopeKind) + ': ' + esc(r.scopeValue || '—'));
  return bits.join(' · ');
}
/** The button that fetches the frozen list on a tap, and the box the list is drawn into (named by its request: data-fu). The pair is never wider than
    the screen, and its words wrap: a table cell of the portal does not wrap by itself (td is nowrap), which made a card with an open list 900 px wide. */
function imprestFuListHtml_(r){
  return '<div style="margin-top:4px;white-space:normal;max-width:calc(100vw - 32px)">'
    + '<button class="btn sm ghost imp-fu-open" onclick="imprestFollowupShow_(\'' + esc(r.id) + '\', this)">Orodha ya ufuatiliaji / Follow-up list &rarr;</button>'
    + '<div class="imp-fu-list" data-fu="' + esc(r.id) + '" style="margin-top:6px"></div></div>';
}
/** The purpose/scope words and, for a FOLLOWUP request, the button and the box of its frozen list. */
function imprestScopeInnerHtml_(r){
  return imprestScopeWords_(r) + (imprestHasFuList_(r) ? imprestFuListHtml_(r) : '');
}
/** For the table-row drawer (imprestDetailsDrawer_'s own kv()). Nothing on an old request, or one naming no purpose. The follow-up list has a row of
    its own, the whole width of the card: inside the value column it does not fit a phone. */
function imprestScopeLine_(r){
  if (!r.purposeKind && !r.scopeKind) return '';
  return '<tr><td class="mut" style="font-size:11px;white-space:nowrap">Madhumuni na upeo / Purpose and scope</td><td style="white-space:normal">' + imprestScopeWords_(r) + '</td></tr>'
    + (imprestHasFuList_(r) ? '<tr><td colspan="2" style="padding:0">' + imprestFuListHtml_(r) + '</td></tr>' : '');
}
/* THE VISIT CHECK ON THE TRIP'S OWN CARD (handbook Part 304). "Shouldnt visit check be inside imprest card?" -- the owner, 23 Dec 2026.
   For whoever holds Visit check, on the card of a follow-up imprest: a button lists that trip's visits (public/mod/visitchk.js). Nothing is asked until it is pressed. */
function imprestVisitHtml_(r){
  if (!imprestHasFuList_(r) || r.status === 'pending' || r.status === 'rejected' || !(typeof allowed === 'function' && allowed('visitchk'))) return '';
  return '<h4 style="margin:12px 0 4px">Ukaguzi wa ziara / Visit check</h4>'
    + '<div style="white-space:normal;max-width:calc(100vw - 32px)">'
    + '<button type="button" class="btn sm ghost imp-vkc-open" onclick="imprestVisits_(\'' + esc(r.id) + '\', this)">Onyesha ziara za safari hii / Show this trip\'s visits</button>'
    + '<div class="imp-vkc" data-trip="' + esc(r.id) + '" style="margin-top:6px"></div></div>';
}
function imprestVisits_(id, btn){
  if (btn) btn.disabled = true;
  modLoad_('visitchk').then(function(){ vkcTripShow_(id, btn); }, function(e){ if (btn) btn.disabled = false; toast(String((e && e.message) || e), true); });
}
/** For the two div-style drawers (imprestConfirmDrawer_, imprestDecideDrawer_). */
function imprestScopeDivHtml_(r){
  if (!r.purposeKind && !r.scopeKind) return '';
  return '<div style="margin:8px 0"><b>Madhumuni na upeo / Purpose and scope:</b> ' + imprestScopeInnerHtml_(r) + '</div>';
}
/* A CUSTOMER OF A FOLLOW-UP IMPREST OPENS THEIR CARD FROM THIS LIST, AND A CARD OPENED FROM HERE IS THE ONE THAT CARRIES THE CAMERA (handbook Part 243).
     "Photos capturing in customer cards shouldn't be there unless the card has been opened from / during imprest filling" -- the owner, 19 Dec 2026
     "So on assigned customers one must followup and submit pictures and comments where the pictures of customer and guarantor will be taken by opening
      system camera" -- the owner, 12 Dec 2026
   Each row says how many pictures this imprest holds of the customer and of their guarantor and has an "open card" button. The card is the portal's own
   customer card (openFollowup, in the core page): history, the follow-up form, everything it has from any other list -- and, because the row it is opened
   with carries `imp`, the imprest's picture box (impFuBox_ below). A card opened from any other list carries no `imp`, so it draws no box and no camera.
   WHO MAY TAKE A PICTURE is the server's word (canShoot on the list's answer: the requester's own imprest, approved and not yet retired); the page draws
   the two buttons on it and never decides it. The rows are kept here by request id and a button names its row by NUMBER, never by a REF or a name written
   into the markup: both are free text off a file. */
var IMP_FU_LISTS_ = {};          // request id -> the list the server last answered for it
var IMP_FU_BACK_ = null;         // redraws the imprest drawer the list was opened in
/** "Mteja 1 - Mdhamini 0" for one row, or a dash where the pictures are not switched on. */
function imprestFuCount_(x){
  if (x.pc == null && x.pg == null) return '&mdash;';
  return 'Mteja ' + (Number(x.pc) || 0) + ' &middot; Mdhamini ' + (Number(x.pg) || 0);
}
function imprestFollowupListHtml_(d, id){
  if (d && d.notReady) return '<div class="note">Jedwali halijatengenezwa bado -- endesha db/RUN-ME-107-imprest-scope.sql. / Not set up yet -- run that migration.</div>';
  var rows = (d && d.rows) || [];
  if (!rows.length) return '<div class="note">Hakuna wateja walioambatanishwa (au orodha ilikuwa tupu wakati huo). / No customers attached (or the list was empty at the time).</div>';
  var ready = d.photosReady !== false;
  var withPic = rows.filter(function(x){ return (Number(x.pc) || 0) + (Number(x.pg) || 0) > 0; }).length;
  var head = !ready
    ? '<div class="note" style="max-width:none">' + esc(d.photosNote || 'Picha za ufuatiliaji bado hazijawashwa. / Follow-up pictures are not switched on yet.') + '</div>'
    : '<div class="mut imp-fu-sum" style="font-size:11px;margin-bottom:4px">Picha: wateja ' + withPic + ' kati ya ' + rows.length + ' wana picha. Gusa &laquo;Fungua kadi&raquo; ya mteja'
      + (d.canShoot ? ' kupiga picha zake' : ' kuona picha zake') + '. / Pictures: ' + withPic + ' of ' + rows.length + ' customers have one. Open a customer\'s card to '
      + (d.canShoot ? 'take' : 'see') + ' their pictures.</div>';
  /* ONE BLOCK A CUSTOMER, NOT A TABLE: the card this list sits in is at most 560 px wide and a phone's is 360, and the traveller who takes the pictures
     is standing in the field with a phone. A six-column table pushed the Open card button off the screen (seen in the first picture of this screen). */
  return head + '<div class="imp-fu-rows" style="border-top:1px solid var(--line)">'
    + rows.map(function(x, i){
        var sub = [esc(x.ref), esc(x.team || ''), x.leader ? 'Kiongozi / Leader: ' + esc(x.leader) : ''].filter(Boolean).join(' &middot; ');
        return '<div class="imp-fu-row" style="display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;padding:8px 0;border-bottom:1px solid var(--line)">'
          + '<div style="flex:1 1 170px;min-width:0">'
          + '<div class="imp-fu-name" style="font-weight:600;overflow-wrap:anywhere">' + esc(x.name || '—') + '</div>'
          + '<div class="mut imp-fu-sub" style="font-size:11px;overflow-wrap:anywhere">' + sub + '</div>'
          + '<div class="mut imp-fu-n" style="font-size:11px">Picha / Pictures: ' + (ready ? imprestFuCount_(x) : '&mdash;') + '</div></div>'
          + (id ? '<button type="button" class="btn sm ghost imp-fu-card" style="flex:0 0 auto;min-height:40px" onclick="imprestFuCard_(\'' + esc(id) + '\',' + i + ',this)">Fungua kadi / Open card</button>' : '')
          + '</div>';
      }).join('')
    + '</div><div class="mut" style="font-size:10.5px;margin-top:4px">Orodha hii ni ya siku ombi lilipotumwa: haibadiliki tena. / This list is from the day the request was filed; it never changes afterward.</div>';
}
/** The list box of request `id` in the open drawer (it is named by the request, so it may sit anywhere in the card). */
function imprestFuBoxOf_(id){
  var all = document.querySelectorAll('#drawer .imp-fu-list');
  for (var i = 0; i < all.length; i++) if (all[i].getAttribute('data-fu') === String(id)) return all[i];
  return null;
}
function imprestFollowupShow_(id, btn){
  var box = imprestFuBoxOf_(id);
  if (!box) return;
  btn.disabled = true;
  box.innerHTML = '<div class="mut">Inapakia... / Loading...</div>';
  srv('imprestFollowupRefs', { id: id }).then(function(d){ btn.disabled = false; IMP_FU_LISTS_[id] = d; box.innerHTML = imprestFollowupListHtml_(d, id); })
    .catch(function(e){ btn.disabled = false; box.innerHTML = '<div class="note bad">' + esc(String((e && e.message) || e)) + '</div>'; });
}
/** OPENS THE CARD OF ROW `i` OF REQUEST `id`'S LIST. The customer is looked for the way the bell looks for one (findCustomer: team-scoped at the database,
    one read on the tap); a customer it does not return (on no current file, or of a team the person's code does not hold) still gets a card, from what
    the list itself holds, because the pictures are the imprest's and the list is what says whose customers they are. */
function imprestFuCard_(id, i, btn){
  var d = IMP_FU_LISTS_[id], x = d && d.rows && d.rows[i];
  if (!x) return;
  var ref = String(x.ref == null ? '' : x.ref);
  if (btn) btn.disabled = true;
  var open = function(found){
    var hit = null;
    [].concat((found && found.decks) || [], (found && found.expected) || []).forEach(function(r){ if (!hit && String(r.ref) === ref) hit = r; });
    var row = hit ? bellCardRow_(found, ref, x.team || '', x.name || '') : { team: x.team || '', ref: ref, full_name: x.name || '' };
    row.imp = { id: id, canShoot: !!d.canShoot, photosReady: d.photosReady !== false, photosNote: d.photosNote || '' };
    openFollowup(row);
  };
  srv('findCustomer', { q: ref }).then(open, function(){ open(null); });
}
/** One line of the box's own list: whose picture, who took it, when, how big, and a button that opens it. */
function impFuItemsHtml_(m, items){
  if (!items || !items.length) return '<div class="mut" style="font-size:12px">Hakuna picha bado. / No pictures yet.</div>';
  return items.map(function(p){
    var kb = Math.max(1, Math.round((Number(p.bytes) || 0) / 1024));
    return '<div class="hist" style="display:flex;align-items:center;justify-content:space-between;gap:8px"><span>&#128247; '
      + (p.party === 'G' ? 'Mdhamini / Guarantor' : 'Mteja / Customer') + ' &middot; ' + esc(p.by || '') + ' &middot; ' + esc(eatDt_(p.at)) + ' &middot; ' + kb + ' KB</span>'
      + '<button type="button" class="btn sm ghost" onclick="impFuView_(\'' + esc(m.id) + '\',\'' + esc(p.id) + '\')">Ona / View</button></div>';
  }).join('');
}
/** Reads the pictures this imprest holds of the card's customer and draws them in the box. A card that has been closed or replaced meanwhile is left alone. */
function impFuList_(r){
  var m = r.imp, box = document.getElementById('ifList');
  if (!box || !m) return;
  srv('imprestFollowupPhotos', { id: m.id, ref: r.ref }).then(function(d){
    var b = document.getElementById('ifList');
    if (!b || b.getAttribute('data-ref') !== String(r.ref)) return;
    b.innerHTML = d && d.photosReady === false ? '<div class="note" style="max-width:none">' + esc(d.photosNote || '') + '</div>' : impFuItemsHtml_(m, (d && d.items) || []);
  }).catch(function(e){
    var b = document.getElementById('ifList');
    if (b && b.getAttribute('data-ref') === String(r.ref)) b.innerHTML = '<div class="note bad" style="max-width:none">' + esc(String((e && e.message) || e)) + '</div>';
  });
}
/** Opens ONE picture under the list, on a tap: it is asked for by its id AND the imprest's, and drawn only if it is a picture. */
function impFuView_(id, photoId){
  var v = document.getElementById('ifView'); if (!v) return;
  v.innerHTML = '<div class="mut" style="font-size:12px;margin-top:6px">Inapakia... / Loading...</div>';
  srv('imprestFollowupPhoto', { id: id, photoId: photoId }).then(function(d){
    var w = document.getElementById('ifView'); if (!w) return;
    var ok = /^data:image\/(jpeg|jpg|png);base64,/.test(String(d.photo || ''));
    w.innerHTML = '<div class="mut" style="font-size:11.5px;margin-top:8px">' + (d.party === 'G' ? 'Mdhamini / Guarantor' : 'Mteja / Customer') + ' &middot; ' + esc(d.by || '') + ' &middot; ' + esc(eatDt_(d.at)) + '</div>'
      + (ok ? '<img alt="picha" src="' + esc(d.photo) + '" style="max-width:100%;border-radius:8px;border:1px solid var(--line);margin-top:4px">'
            : '<div class="note bad" style="max-width:none">Picha haikupatikana. / The picture could not be loaded.</div>')
      + '<div><button type="button" class="btn sm ghost" id="ifViewClose" style="margin-top:6px">Funga picha / Close the picture</button></div>';
    var c = document.getElementById('ifViewClose'); if (c) c.onclick = function(){ w.innerHTML = ''; };
  }).catch(function(e){
    var w = document.getElementById('ifView');
    if (w) w.innerHTML = '<div class="note bad" style="max-width:none">' + esc(String((e && e.message) || e)) + '</div>';
  });
}
/** A press of one of the two camera buttons: the camera module is fetched on the first press and never before, the shot is sent at once, and the answer
    is said under the buttons -- a refusal in the server's own words, never as a success. */
function impFuShoot_(r, party){
  var say = function(t, badly){ var st = document.getElementById('ifStatus'); if (st) { st.textContent = t; st.style.color = badly ? 'var(--bad)' : ''; } };
  var lock = function(on){ ['ifBtnC', 'ifBtnG'].forEach(function(k){ var b = document.getElementById(k); if (b) b.disabled = on; }); };
  say('Inapakia kamera... / Loading the camera...');
  modLoad_('followupphoto').then(function(){
    say('');
    FP.shoot({ who: (S.me && S.me.name) || '' }, function(dataUrl, cameraLabel){
      say('Inatumwa... / Sending...'); lock(true);
      srv('imprestFollowupPhotoAdd', { id: r.imp.id, ref: r.ref, party: party, photo: dataUrl, cameraLabel: cameraLabel }).then(function(a){
        lock(false);
        if (a && a.stored === false) { say(a.note || 'Haikuhifadhiwa. / NOT saved.', true); return; }
        say('Imehifadhiwa / Saved'); toast('Picha imehifadhiwa / Photo saved');
        impFuList_(r);
      }).catch(function(e){ lock(false); say('Haikuhifadhiwa / NOT saved: ' + String((e && e.message) || e), true); });
    });
  }).catch(function(e){ say(String((e && e.message) || e), true); });
}
/** THE IMPREST'S PICTURE BOX, on a customer card that was opened from the imprest's list (openFollowup calls this when the row carries `imp`, and only
    then). The two camera buttons are drawn only where the server said the person may take a picture now. */
function impFuBox_(r){
  var box = document.getElementById('ifBox'), m = r && r.imp;
  if (!box || !m) return;
  box.innerHTML = '<div class="card" style="padding:12px;margin:8px 0">'
    + '<b style="font-size:13px">Picha za ufuatiliaji wa imprest / Imprest follow-up pictures</b>'
    + (m.photosReady === false
      ? '<div class="note" style="max-width:none;margin-top:6px">' + esc(m.photosNote || 'Picha za ufuatiliaji bado hazijawashwa. / Follow-up pictures are not switched on yet.') + '</div>'
      : (m.canShoot
          ? '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">'
            + '<button type="button" class="btn ghost" id="ifBtnC" style="flex:1 1 150px;min-height:44px">&#128247; Picha ya mteja / Customer photo</button>'
            + '<button type="button" class="btn ghost" id="ifBtnG" style="flex:1 1 150px;min-height:44px">&#128247; Picha ya mdhamini / Guarantor photo</button></div>'
          : '<div class="mut" id="ifWhy" style="font-size:11.5px;margin-top:6px">Picha hupigwa na aliyeomba imprest hii, safari ikiwa wazi (imeidhinishwa, bado haijafanyiwa retirement). '
            + '/ Pictures are taken by the person whose imprest this is, while the trip is open (approved, not yet retired).</div>')
        + '<div id="ifStatus" class="mut" style="font-size:11.5px;margin-top:4px" aria-live="polite"></div>'
        + '<div id="ifList" data-ref="' + esc(String(r.ref)) + '" style="margin-top:6px"><div class="mut" style="font-size:12px">Inapakia... / Loading...</div></div><div id="ifView"></div>')
    + '<div><button type="button" class="btn sm ghost" id="ifBack" style="margin-top:8px">&larr; Rudi kwenye imprest / Back to the imprest</button></div>'
    + '</div>';
  var bc = document.getElementById('ifBtnC'), bg = document.getElementById('ifBtnG'), bk = document.getElementById('ifBack');
  if (bc) bc.onclick = function(){ impFuShoot_(r, 'C'); };
  if (bg) bg.onclick = function(){ impFuShoot_(r, 'G'); };
  if (bk) bk.onclick = function(){
    if (typeof IMP_FU_BACK_ !== 'function') { closeDrawer(); return; }
    IMP_FU_BACK_();
    var b = document.querySelector('#drawer .imp-fu-open');
    if (b) imprestFollowupShow_(m.id, b);
  };
  if (m.photosReady !== false) impFuList_(r);
}

function imprestDetailsDrawer_(r, opts){
  opts = opts || {};
  IMP_FU_BACK_ = function(){ imprestDetailsDrawer_(r, opts); };
  var kv = function(k,v){ return '<tr><td class="mut" style="font-size:11px;white-space:nowrap">'+k+'</td><td>'+v+'</td></tr>'; };
  var t = r.retirement;
  drawer('<h3>Imprest — '+esc(r.fullName||r.staffName||'')+'</h3>'
    + '<div class="sub"><span class="chip '+imprestChipCls_(r)+'">'+esc(imprestChipText_(r))+'</span></div>'
    + '<table style="width:100%;margin-top:8px"><tbody>'
    + kv('Aliyeomba / Requested by', esc(r.staffName||'—')+' <span class="mut">'+esc(r.staffRole||'')+'</span>')
    + kv('Simu / Mobile', esc(r.mobile||'—'))
    + kv('Jina la akaunti / Recipient', esc(r.recipientName||r.fullName||'—'))
    + kv('Barua pepe / Email', esc(r.email||'—'))
    + kv('Wadhifa / Role', esc(r.imprestRole||'—'))
    + kv('Malipo / Pay mode', esc(r.payMode||'—')+' · '+esc(r.accountNo||'—'))
    + kv('Safari / Travel', esc(r.travelDate||'—')+' · '+esc(r.destination||'—'))
    + kv('Madhumuni / Purpose', '<div style="white-space:pre-wrap">'+esc(r.purpose||'—')+'</div>')
    + imprestScopeLine_(r)
    + '</tbody></table>'
    + '<h4 style="margin:12px 0 4px">Gharama / Costing</h4>'+imprestCostingHtml_(r)
    + imprestOpmHtml_(r)
    + (r.status!=='pending'
      ? '<h4 style="margin:12px 0 4px">Uamuzi wa GM / GM decision</h4><div>'
        + (r.approved!=null?'<b>'+money(r.approved)+'</b> · ':'')+esc(imprestChipText_(r))
        + '<div class="mut" style="font-size:11px">'+esc(r.decidedBy||'')
        + (r.decidedViaEmail?' (barua pepe / by email)':'')+'</div>'
        + (r.comment?'<div style="white-space:pre-wrap">'+esc(r.comment)+'</div>':'')+'</div>'
      : '')
    + (r.status==='approved'
      ? '<h4 style="margin:12px 0 4px">Kilicholipwa / Funded</h4><div>'
        + (r.fundedAmount!=null ? '<b>'+money(r.fundedAmount)+'</b> · '+esc(r.fundedBy||'') : '<span class="mut">bado / not yet</span>')+'</div>'
      : '')
    + (r.retiredAt
      ? '<h4 style="margin:12px 0 4px">Retirement</h4>'
        + (t ? '<table style="width:100%"><tbody>'
            + '<tr><td>Nauli / Fare</td><td class="r">'+money(t.fare)+'</td></tr>'
            + '<tr><td>Malazi / Accommodation</td><td class="r">'+money(t.accom)+'</td></tr>'
            + '<tr><td>'+esc(r.other1Desc||'Nyingine 1')+'</td><td class="r">'+money(t.other1)+'</td></tr>'
            + '<tr><td>'+esc(r.other2Desc||'Nyingine 2')+'</td><td class="r">'+money(t.other2)+'</td></tr>'
            + '<tr><td>'+esc(r.other3Desc||'Nyingine 3')+'</td><td class="r">'+money(t.other3)+'</td></tr>'
            + '<tr><td><b>JUMLA HALISI / ACTUAL</b></td><td class="r"><b>'+money(t.total)+'</b></td></tr>'
            + '</tbody></table>'
            + (t.notes?'<div style="white-space:pre-wrap;font-size:12px">'+esc(t.notes)+'</div>':'')
            + (t.officerFeedback?'<div style="font-size:12px;margin-top:6px"><b>Tathmini ya afisa / Officer\'s own assessment</b><div style="white-space:pre-wrap">'+esc(t.officerFeedback)+'</div></div>':'')
            + (t.customerFeedback?'<div style="font-size:12px;margin-top:6px"><b>Maoni ya mteja au mahali / Customer or place feedback</b><div style="white-space:pre-wrap">'+esc(t.customerFeedback)+'</div></div>':'')
          : '<div>Halisi / Actual: <b>'+money(r.retireTotal||0)+'</b></div>')
        + '<div>Salio / Balance: <span class="chip '+imprestBalanceCls_(r)+'">'+esc(imprestBalanceText_(r))+'</span></div>'
        + '<button class="btn sm ghost" style="margin-top:6px" data-impp="'+esc(r.id)+'">Picha za risiti / Receipt photos</button>'
      : (opts.canRetire && r.mine && r.status==='approved'
          /* FUNDED BEFORE RETIRED -- "someone shouldn't be able to make retirement unless the
             imprest was funded". The server refuses (imprestRetire, imprest.js); the button is
             not drawn, and the server's own sentence -- how many are unfunded, and whom to see --
             stands where it would have been. */
          ? (r.fundedAmount==null
              ? '<div class="note bad" style="margin-top:10px;display:block">⛔ <b>Retirement imefungwa / Retirement is closed.</b> '
                + esc(opts.unfundedNote || 'Imprest hii haijarekodiwa kuwa imelipwa. Wasiliana na uhasibu irekodiwe kuwa imelipwa, kisha jaza retirement. / This imprest is not recorded as funded yet: check with Accounts to record it as funded before you file the retirement.')
                + '</div>'
              : '<button class="btn w" style="margin-top:10px" id="imRetireBtn" data-imr-id="'+esc(r.id)+'">Jaza retirement / File retirement</button>')
          : ''))
    + imprestVisitHtml_(r)
    + (opts.waiting && r.stage==='opm' && r.status==='pending'
      ? '<div class="note" style="margin-top:12px;display:block">Ombi hili liko kwa <b>' + esc(r.routedNames || r.routedVia || 'OPM') + '</b>, bado halijafika kwako. '
        + '/ This request is with <b>' + esc(r.routedNames || r.routedVia || 'the OPM') + '</b> and has not reached you yet.</div>'
        + '<button class="btn w ghost" style="margin-top:8px" id="imRelease" data-imrel-id="' + esc(r.id) + '">Lichukue sasa (acha OPM) / Take it now (skip the OPM)</button>'
      : '')
    + (opts.canFund && r.status==='approved'
      ? '<h4 style="margin:12px 0 4px">Weka kilicholipwa / Record what was funded</h4>'
        + '<div class="fld"><label>Kiasi kilicholipwa (TZS) / Funded amount</label>'
        + '<input type="number" id="imfAmt" min="0" step="1" value="'+(r.fundedAmount!=null?r.fundedAmount:'')+'"></div>'
        + '<button class="btn sm" id="imfSave" data-imf-id="'+esc(r.id)+'">Hifadhi / Save</button>'
      : ''));
  var pb = $('#drawer [data-impp]'); if (pb) pb.onclick = function(){ imprestPhotosDrawer_(r.id); };
  var fs = $('#imfSave');
  if (fs) fs.onclick = function(){
    var b = fs; b.disabled = true;
    srv('imprestFund', { id: fs.getAttribute('data-imf-id'), amount: $('#imfAmt').value })
      .then(function(d){
        toast('Kimehifadhiwa / Saved' + (d && d.pushed ? ' · simu ya mwombaji imearifiwa / requester\'s phone buzzed' : '')
          + (d && d.pushNote ? ' · arifa ya simu: ' + d.pushNote : ''));
        closeDrawer(); render({ force:true });
      })
      .catch(function(e){ b.disabled = false; toast(String(e.message||e), true); });
  };
  var rb = $('#imRetireBtn'); if (rb) rb.onclick = function(){ imprestRetireDrawer_(r); };
  var rl = $('#imRelease');
  if (rl) rl.onclick = function(){
    if (!confirm('Lichukue ombi hili bila OPM kuthibitisha? / Take this request without the OPM confirming it?')) return;
    rl.disabled = true;
    srv('imprestRelease', { id: rl.getAttribute('data-imrel-id') }).then(function(d){
      toast('Limekuja kwako / Released to you' + (d && d.emailed ? ' · email imetumwa / emailed' : ''));
      closeDrawer(); render({ force:true });
    }).catch(function(e){ rl.disabled = false; toast(String(e.message || e), true); });
  };
}

/* THE RETIREMENT DRAWER. Actuals start at what was asked for -- most trips cost about what
   they were costed at, and the traveller edits the lines that differed. Photos are shrunk AS
   they are chosen, so the size is known before Send rather than discovered by a slow upload.

   THE TWO FEEDBACK BOXES (19 Dec 2026).
     "Imprest retirement is telling people to fill actual expense and there is nowhere to do so,
      they can't submit even after I checked them. (This is urgent - people have been stuck
      throughout the week)" -- the owner.
   The server has refused a retirement with no officer feedback and no customer feedback since
   db/RUN-ME-112 was run (imprestRetire, Part 230), and this form was never given the boxes: every
   Send was refused for something nobody could type, and an unretired imprest closes the next
   request. The boxes are here now, drawn exactly when the server says a retirement needs them
   (imprestMine -> feedbackRequired, kept in IMPREST_FEEDBACK_REQUIRED by the request screen; a
   server that says nothing draws them: a box nobody needed costs a sentence, a missing one cost a
   week). An empty box is refused HERE, in the server's own two sentences (held equal to the
   server's by test/imprest-retire-form.test.mjs), before anything is sent and before the question
   about the photos. And a refusal, the page's or the server's, STAYS under the Send button
   (#irWhy): a toast is gone in three seconds, which is how a person ends up saying the form told
   them something and they do not know what.
   tools/browser-checks/portal-imprest-retire.mjs walks this form against the real server. */
var IMPREST_RETIRE_INFLIGHT = {};
var IMPREST_FEEDBACK_REQUIRED = true;
/* THE IMPREST RECORD AND THE SELF-ASSESSMENT BOXES (handbook Part 264, item 16 of the 12 Dec order). The server works the record out (imprestRecord, api/_lib/imprest.js: the plain
   average of the latest five scored retired trips; a trip is scored from the five boxes the traveller ticked on the retirement form and from the admin's check) and holds the words
   of the boxes (imprestMine -> selfTickList), so this page has no second copy of either. The record is a NOTE for the requester and a RECOMMENDATION beside the decision for the
   approver: nothing here approves, reduces or refuses anything. The boxes are OPTIONAL and never hold a retirement back. IMPREST_SELF_TICKS is empty when the book does not keep
   them yet, and the form then shows no block. */
var IMPREST_SELF_TICKS = [];
function imprestSelfTicksHtml_(list){
  if (!list || !list.length) return '';
  return '<div class="fld" id="irTicks"><label>Tathmini ya haraka (si lazima) / Quick self-assessment (optional)</label>'
    + list.map(function(t, i){
        return '<label style="display:flex;gap:8px;align-items:flex-start;font-size:12.5px;margin:5px 0;font-weight:normal">'
          + '<input type="checkbox" id="irTk'+i+'" style="margin-top:3px"> <span>'+esc(t.sw)+' <span class="mut">/ '+esc(t.en)+'</span></span></label>';
      }).join('')
    + '<div class="mut" style="font-size:11px;margin-top:3px">Si lazima, na haizuii retirement. Wastani wa safari zako unaonekana kwa mwidhinishaji. '
    + '/ Optional, and it never holds a retirement back. The average of your trips is seen by the approver.</div></div>';
}
/** One character a box in the order they are drawn, 1 ticked and 0 not; '' when none is ticked (nothing is sent then). */
function imprestSelfTicksRead_(list){
  if (!list || !list.length) return '';
  var s = '', any = false;
  list.forEach(function(t, i){ var el = $('#irTk'+i), on = !!(el && el.checked); if (on) any = true; s += on ? '1' : '0'; });
  return any ? s : '';
}
/** The requester's own note above the request form: their average, and that funding may be reduced when it is low. Nothing when they have no scored trip yet. */
function imprestRecordNote_(rec){
  if (!rec || !rec.ok || !rec.n || rec.avg == null) return '';
  return '<div class="note" id="imqRecord" style="margin:8px 0;display:block"><b>Rekodi yako ya imprest / Your imprest record: '+esc(String(rec.avg))+'%</b> '
    + '<span style="font-size:12px">&mdash; wastani wa safari zako '+esc(String(rec.n))+' za mwisho zilizopimwa. Ufadhili wa ombi lako lijalo unaweza kupunguzwa ikiwa wastani huu ni mdogo. '
    + '/ the average of your last '+esc(String(rec.n))+' scored trips. Funding for your next request may be reduced if this average is low.</span></div>';
}
/** The record of whoever asked, beside the approver's decision: the facts, trip by trip, and the owner's line only when the owner typed one in Settings. */
function imprestRecordCard_(d){
  if (!d || !d.ok || d.notReady) return '';
  var own = d.who === 'own';
  var h = '<div class="note" id="imdRecordCard" style="margin:8px 0;display:block;max-width:none"><b>Rekodi ya imprest ya '+(own ? 'yako mwenyewe' : 'mwombaji')
    + ' / '+(own ? 'Your own' : 'The requester\'s')+' imprest record</b>';
  if (!d.n || d.avg == null) {
    return h + '<div style="font-size:12px;margin-top:3px">Hakuna safari iliyopimwa bado (retirement iliyokaguliwa, au yenye tathmini ya mhusika). '
      + '/ No scored trip yet (a retirement that was checked, or that carries the traveller\'s own assessment).</div></div>';
  }
  h += ': <b>'+esc(String(d.avg))+'%</b> <span class="mut" style="font-size:11.5px">katika safari '+esc(String(d.n))+' za mwisho zilizopimwa / over the last '+esc(String(d.n))+' scored trips</span>'
    + '<div style="font-size:11.5px;margin-top:4px">' + (d.trips || []).map(function(t){
        return '<div>'+esc(t.travelDate || '—')+' · '+esc(t.destination || '—')
          + ' — kujitathmini / own '+(t.own == null ? '—' : esc(String(t.own))+'%')
          + ' · ukaguzi / check '+(t.check == null ? '—' : esc(String(t.check))+'%')
          + ' → <b>'+esc(String(t.score))+'%</b></div>';
      }).join('') + '</div>';
  if (d.ticksOn === false) {
    h += '<div class="mut" style="font-size:11px;margin-top:4px">Tathmini za wasafiri (visanduku vya kujitathmini) bado hazihifadhiwi kwenye mfumo huu; rekodi hii ni ya ukaguzi wa admin pekee. '
      + '/ Travellers\' self-assessments are not kept in this system yet; this record is the admin\'s check alone.</div>';
  }
  h += '</div>';
  if (d.verdict === 'below') {
    h += '<div class="note bad" style="margin:0 0 8px;display:block;max-width:none">Wastani ('+esc(String(d.avg))+'%) uko chini ya mstari wa '+esc(String(d.low))+'% uliowekwa kwenye Settings &mdash; fikiria kuidhinisha kiasi kidogo kuliko kilichoombwa. '
      + 'Huu ni ushauri tu; uamuzi ni wako. / The average ('+esc(String(d.avg))+'%) is under the '+esc(String(d.low))+'% line set in Settings &mdash; consider approving less than was asked. '
      + 'This is advice only; the decision is yours.</div>';
  } else if (d.verdict === 'ok') {
    h += '<div class="note" style="margin:0 0 8px;display:block;max-width:none">Wastani ('+esc(String(d.avg))+'%) uko sawa au juu ya mstari wa '+esc(String(d.low))+'%: rekodi haitoi sababu ya kupunguza. '
      + '/ The average ('+esc(String(d.avg))+'%) is on or over the '+esc(String(d.low))+'% line: the record gives no reason to approve less.</div>';
  }
  return h;
}
var IMPREST_NEED_OFFICER_FEEDBACK = 'Andika tathmini yako mwenyewe ya safari hii. / Write your own assessment of this trip.';
var IMPREST_NEED_CUSTOMER_FEEDBACK = 'Andika maoni ya mteja au mahali ulipotembelea. / Write feedback from the customer or place you visited.';

function imprestRetireDrawer_(r){
  if (IMPREST_RETIRE_INFLIGHT[r.id]) { toast('Retirement ya safari hii inatumwa bado — subiri ijibiwe. / This retirement is still being sent; wait for the answer.', true); return; }
  var photos = [null,null,null], seq = [0,0,0], pending = 0, invalid = false;
  var fb = IMPREST_FEEDBACK_REQUIRED !== false;
  drawer('<h3>Retirement — '+esc(r.destination||r.travelDate||'')+'</h3>'
    + '<div class="sub">Imeidhinishwa <b>'+money(r.approved||0)+'</b> · safari '+esc(r.travelDate||'')+'</div>'
    + '<div class="mut" style="font-size:11px;margin:4px 0 8px">Andika gharama HALISI ulizotumia, '
    + (fb ? 'jaza visanduku viwili vya tathmini (lazima), ' : '') + 'kisha weka picha za risiti (hadi 3). '
    + '/ Enter what you ACTUALLY spent, ' + (fb ? 'fill the two feedback boxes (required), ' : '') + 'then attach receipt photos (up to 3).</div>'
    /* A follow-up imprest's pictures close with its retirement (the server's own rule: imprestFollowupPhotoAdd), so the form says so BEFORE it is sent (Part 243). */
    + (r.purposeKind === 'FOLLOWUP'
      ? '<div class="note" id="irFuHint" style="max-width:none">Picha za wateja hupigwa KABLA ya retirement: fungua ombi lako, &laquo;Orodha ya ufuatiliaji&raquo;, kisha &laquo;Fungua kadi&raquo; ya mteja. '
        + 'Ukishatuma retirement, picha zinafungwa. / Take the customers\' pictures BEFORE the retirement: open your request, the Follow-up list, then a customer\'s card. '
        + 'Once the retirement is sent, the pictures are closed.</div>'
      : '')
    + '<div class="row" style="display:flex;gap:8px;flex-wrap:wrap">'
    + '<div style="flex:1;min-width:120px" class="fld"><label>Nauli / Fare (iliombwa '+money(r.fareAmount)+')</label><input id="irFare" type="number" min="0" step="1" value="'+(r.fareAmount||0)+'"></div>'
    + '<div style="flex:1;min-width:120px" class="fld"><label>Malazi / Accommodation (iliombwa '+money(r.accomAmount)+')</label><input id="irAccom" type="number" min="0" step="1" value="'+(r.accomAmount||0)+'"></div>'
    + '</div>'
    + [1,2,3].map(function(i){
        var dsc = r['other'+i+'Desc'], a = r['other'+i+'Amount']||0;
        return '<div class="fld"><label>'+esc(dsc||('Nyingine '+i+' / Other '+i))+' (iliombwa '+money(a)+')</label>'
          + '<input id="irO'+i+'" type="number" min="0" step="1" value="'+a+'"></div>';
      }).join('')
    + '<div style="display:flex;justify-content:space-between;margin:8px 0 2px"><b>JUMLA HALISI / ACTUAL</b><b id="irTotal">0</b></div>'
    + '<div style="display:flex;justify-content:space-between;margin:0 0 8px"><span>Salio / Balance</span><span id="irBal">—</span></div>'
    + '<div class="fld"><label>Maelezo / Notes</label><textarea id="irNotes" rows="2"></textarea></div>'
    + (fb
      ? '<div class="fld"><label>Tathmini yako ya safari hii / Your own assessment of this trip *</label>'
        + '<textarea id="irOfb" rows="3" maxlength="1000"></textarea>'
        + '<div class="mut" style="font-size:11px;margin-top:3px">Ulifanya nini, nini kilifanikiwa, nini hakikwenda sawa. / What you did, what worked, what did not.</div></div>'
        + '<div class="fld"><label>Maoni ya mteja au mahali ulipotembelea / Feedback from the customer or place you visited *</label>'
        + '<textarea id="irCfb" rows="3" maxlength="1000"></textarea>'
        + '<div class="mut" style="font-size:11px;margin-top:3px">Mteja au wenyeji walisema nini. / What the customer or the people there said.</div></div>'
      : '')
    + imprestSelfTicksHtml_(IMPREST_SELF_TICKS)
    + [1,2,3].map(function(i){
        return '<div class="fld"><label>Picha ya risiti '+i+' / Receipt photo '+i+(i===1?' *':'')+'</label>'
          + '<input id="irP'+i+'" type="file" accept="image/*">'
          + '<div id="irV'+i+'" class="mut" style="font-size:11px;margin:-4px 0 6px"></div></div>';
      }).join('')
    + '<button class="btn w" id="irSend" style="margin-top:10px">Wasilisha retirement / File retirement</button>'
    + '<div id="irWhy" class="note bad" role="alert" style="display:none;margin-top:8px"></div>');
  var num = function(id){ var el=$(id), v=el?el.value:''; if (v===''||v==null) return 0; var n=Number(v);
    if (!isFinite(n)||Math.floor(n)!==n||n<0){ invalid=true; if (el) el.style.borderColor='var(--bad)'; return 0; }
    if (el) el.style.borderColor=''; return n; };
  var gate = function(){ var b=$('#irSend'); if (b) b.disabled = pending>0||invalid; };
  /* WHY NOT: the reason a Send did nothing, kept on the form until the next try (and toasted, as every
     refusal here always was). `el` is the box to put right: marked, and given the cursor. */
  var why = function(msg, el){
    var w = $('#irWhy'); if (w) { w.textContent = msg || ''; w.style.display = msg ? 'block' : 'none'; }
    if (msg) toast(msg, true);
    if (el) { el.style.borderColor = 'var(--bad)'; try { el.focus(); } catch (e) {} }
  };
  var recalc = function(){
    invalid = false;
    var t = num('#irFare')+num('#irAccom')+num('#irO1')+num('#irO2')+num('#irO3');
    $('#irTotal').textContent = invalid?'—':money(t);
    var bal = (r.approved||0)-t;
    $('#irBal').innerHTML = invalid?'—':('<span class="chip '+(bal>0?'ok':bal<0?'bad':'mut')+'">'
      +money(bal>0?bal:-bal)+(bal>0?' arudishe / refund':bal<0?' alipwe / reimburse':'')+'</span>');
    gate();
  };
  ['#irFare','#irAccom','#irO1','#irO2','#irO3'].forEach(function(id){ var el=$(id); if (el) el.oninput=recalc; });
  ['#irOfb','#irCfb'].forEach(function(id){ var el=$(id); if (el) el.oninput=function(){ el.style.borderColor=''; }; });
  recalc();
  [1,2,3].forEach(function(i){
    var inp = $('#irP'+i), v = $('#irV'+i);
    inp.onchange = function(){
      var f = inp.files && inp.files[0];
      var my = ++seq[i-1];
      photos[i-1] = null;
      if (!f) { v.innerHTML=''; gate(); return; }
      pending++; gate();
      v.textContent = 'inapunguzwa… / shrinking…';
      imprestShrinkForReceipt_(f).then(function(u){
        if (my!==seq[i-1]) return;
        photos[i-1] = u;
        v.innerHTML = '<img src="'+esc(u)+'" style="max-height:80px;border-radius:6px;border:1px solid var(--line);margin-top:4px"> '
          + Math.round(imprestDataUrlBytes_(u)/1024)+'KB (ilikuwa '+Math.round(f.size/1024)+'KB)';
      }, function(e){
        if (my!==seq[i-1]) return;
        v.textContent = String(e.message||e); inp.value='';
      }).then(function(){ pending--; gate(); });
    };
  });
  $('#irSend').onclick = function(){
    var b = this;
    why('');
    /* The two boxes, in the order they stand on the form and before the photos are asked about: an
       empty one is refused here, with the server's own sentence, and nothing is sent. */
    var ofb = $('#irOfb'), cfb = $('#irCfb');
    var ofbText = ofb ? String(ofb.value||'').trim() : '', cfbText = cfb ? String(cfb.value||'').trim() : '';
    if (ofb && !ofbText) { why(IMPREST_NEED_OFFICER_FEEDBACK, ofb); return; }
    if (cfb && !cfbText) { why(IMPREST_NEED_CUSTOMER_FEEDBACK, cfb); return; }
    var got = photos.filter(Boolean);
    if (!got.length) { why('Weka angalau picha moja ya risiti. / Attach at least one receipt photo.'); return; }
    if (got.length<3 && !confirm('Umeweka picha '+got.length+' kati ya 3. Wasilisha hivyo? / Only '+got.length+' of 3 photos. File anyway?')) return;
    b.disabled = true; IMPREST_RETIRE_INFLIGHT[r.id] = true;
    var send = { id:r.id, fareActual:$('#irFare').value, accomActual:$('#irAccom').value,
      other1Actual:$('#irO1').value, other2Actual:$('#irO2').value, other3Actual:$('#irO3').value,
      notes:$('#irNotes').value, photos:got };
    /* Sent only when the boxes are on the form: a form without them sends NEITHER field, which is how
       the server tells a page that has no box (it says to reload) from a box left empty. */
    if (ofb || cfb) { send.officerFeedback = ofbText; send.customerFeedback = cfbText; }
    /* The optional quick self-assessment (Part 264): sent only when at least one box is ticked, and nothing about it ever stops the filing. */
    var tk = imprestSelfTicksRead_(IMPREST_SELF_TICKS); if (tk) send.selfTicks = tk;
    srv('imprestRetire', send).then(function(d){
        delete IMPREST_RETIRE_INFLIGHT[r.id];
        toast('Retirement imewasilishwa · halisi '+money(d.total)+' · salio '+money(d.balance)
          + (d.selfTicks === 'not kept' ? ' · tathmini ya haraka haikuhifadhiwa / the quick self-assessment was not kept' : '')
          + (d.pushed ? ' · simu ' + d.pushed + ' imearifiwa / phone(s) buzzed' : '')
          + (d.pushNote ? ' · arifa ya simu: ' + d.pushNote : ''));
        closeDrawer(); render({ force:true });
      }, function(e){ delete IMPREST_RETIRE_INFLIGHT[r.id]; b.disabled=false; why(String(e.message||e)); });
  };
}

/* ---------- THE OPM'S STEP: requests waiting for this person to confirm ----------
     "their respective OPM finds their requests in the request tab, OPM confirms the request {may adjust
     amount with comment} - then it proceeds to the approval tab / GM". The server hands over only the rows this
     code may confirm (imprestMine -> confirm); this draws them and the one drawer that confirms. */
var IMPREST_CONFIRM_ROWS = [];

function imprestConfirmCard_(rows){
  if (!rows || !rows.length) return '';
  return '<div class="card" style="padding:12px;margin:0 0 10px;border-left:3px solid var(--warn,#c97a00)">'
    + '<div class="card-h">Yanasubiri uthibitisho wako / Waiting for your confirmation (' + rows.length + ')'
    + '<span class="sub">maombi ya timu zako: thibitisha, au punguza kiasi ukiandika sababu, kisha yanakwenda kwa GM / requests from your teams: confirm, or lower the amount with a reason, and they go on to the GM</span></div>'
    + '<div class="scroll"><table><thead><tr><th>Jina / Name</th><th>Wadhifa / Role</th><th>Safari / Travel</th><th>Mahali / Destination</th><th class="r">Jumla / Total</th><th class="noxl"></th></tr></thead><tbody>'
    + rows.map(function(r){
        return '<tr><td>' + esc(r.fullName || r.staffName || '') + '</td><td>' + esc(r.staffRole || r.imprestRole || '') + '</td>'
          + '<td>' + esc(r.travelDate || '') + '</td><td>' + esc(r.destination || '') + '</td><td class="r">' + money(r.total) + '</td>'
          + '<td class="r noxl"><button class="btn sm" onclick="imprestConfirmDrawer_(' + "'" + esc(r.id) + "'" + ')">Thibitisha / Confirm</button></td></tr>';
      }).join('')
    + '</tbody></table></div></div>';
}

function imprestConfirmDrawer_(id){
  var r = (IMPREST_CONFIRM_ROWS || []).filter(function(x){ return String(x.id) === String(id); })[0];
  if (!r) { toast('Ombi halionekani tena — huenda limethibitishwa. / That request is no longer waiting — it may already be confirmed.', true); return; }
  IMP_FU_BACK_ = function(){ imprestConfirmDrawer_(id); };
  drawer('<h3>Thibitisha ombi la ' + esc(r.fullName || r.staffName || '—') + ' / Confirm request</h3>'
    + '<div class="sub">' + esc(r.staffName || '') + ' · ' + esc(r.staffRole || r.imprestRole || '') + ' · safari ' + esc(r.travelDate || '—') + ' · ' + esc(r.destination || '') + '</div>'
    + '<div style="margin:8px 0"><b>Madhumuni / Purpose:</b><div style="white-space:pre-wrap;font-size:12.5px">' + esc(r.purpose || '—') + '</div></div>'
    + imprestScopeDivHtml_(r)
    + imprestCostingHtml_(r)
    + '<div class="fld"><label>Kiasi cha kuthibitisha / Amount you confirm (≤ ' + money(r.total) + ')</label>'
    + '<input id="imcAmt" type="number" min="1" max="' + (r.total || 0) + '" step="1" value="' + (r.total || 0) + '"></div>'
    + '<div class="fld"><label>Maoni / Comment <span class="mut" style="font-size:10.5px">(lazima ukipunguza kiasi / required when you lower the amount)</span></label>'
    + '<textarea id="imcCmt" rows="3"></textarea></div>'
    + '<div class="mut" style="font-size:11px;margin:4px 0">Hakuna kuongeza: huwezi kuthibitisha zaidi ya kilichoombwa. GM ataona kiasi chako na maoni yako. '
    + '/ You cannot confirm more than was asked. The GM sees your amount and your comment.</div>'
    + '<button class="btn w" id="imcOk" style="margin-top:8px">Thibitisha na tuma kwa GM / Confirm and send to the GM</button>');
  $('#imcOk').onclick = function(){
    var amt = $('#imcAmt').value, cmt = $('#imcCmt').value, b = $('#imcOk');
    if (amt === '' || !(Number(amt) > 0)) { toast('Andika kiasi. / Enter the amount.', true); return; }
    if (Number(amt) > Number(r.total)) { toast('Huwezi kuthibitisha zaidi ya ' + money(r.total) + '. / You cannot confirm more than ' + money(r.total) + '.', true); return; }
    if (Number(amt) !== Number(r.total) && !String(cmt).trim()) { toast('Andika sababu ya kubadilisha kiasi. / A comment is required when the amount is changed.', true); $('#imcCmt').focus(); return; }
    b.disabled = true;
    srv('imprestConfirm', { id: r.id, amount: amt, comment: cmt }).then(function(d){
      toast('Imethibitishwa, imekwenda kwa GM / Confirmed, now with the GM'
        + (d && d.adjusted ? ' · ' + money(d.amount) + ' (ilioombwa ' + money(d.asked) + ')' : '')
        + (d && d.emailed ? ' · GM ameambiwa kwa email / GM was emailed' : ' · ⚠️ GM HAKUAMBIWA kwa email: ' + ((d && d.emailNote) || ''))
        + (d && d.pushNote ? ' · arifa ya simu: ' + d.pushNote : ''), !(d && d.emailed));
      closeDrawer(); render({ force:true });
    }).catch(function(e){ b.disabled = false; toast(String(e.message || e), true); });
  };
}

/* ---------- OMBA IMPREST: the requester's own dashboard, the form, then their history ---------- */
/* ---------------------------------------------------- PURPOSE AND SCOPE (handbook Part 222)
     "Imprest overhaul: mark purpose (training/boosting/followup), auto-assigned never-shrinking
      followup customer lists, destination from ANY zone/team/single-staff, training scope
      whole-zone/team/single." -- the owner, 12 Dec 2026.
   ONE scope (ZONE/TEAM/STAFF), read twice over because the owner names the same three words
   for two things: who/where the trip is for in general, and who is trained when it is a
   training trip. Neither purpose nor scope is required -- the form opens exactly as it always
   has, and only the purpose box being set to Training or Followup opens the scope row at all.
   The zone/team options are fetched ONCE, on first need, and kept for the rest of the visit
   (IMPREST_SCOPE_OPTS); the STAFF box is the existing HR search (dedStaffFind), wired here the
   same way deduct.js already wires it for the accused-staff box -- one implementation, read
   twice, never a second definition of "find a person by name". Inline handlers throughout, like
   every other live bit of this screen's own HEAD: a table search below repaints the whole
   screen from HEAD and would drop anything wireForms attached instead. */
var IMPREST_SCOPE_OPTS = null, IMPREST_SCOPE_OPTS_ASKED = false;
var IMP_SCOPE_LABELS = { ZONE: 'Zone nzima / Whole zone', TEAM: 'Timu / Team', STAFF: 'Mfanyakazi mmoja / Single staff' };
function imprestScopeValueBoxHtml_(kind, value){
  if (kind === 'ZONE' || kind === 'TEAM') {
    var opts = (IMPREST_SCOPE_OPTS && IMPREST_SCOPE_OPTS[kind === 'ZONE' ? 'zones' : 'teams']) || [];
    return '<select id="imqScopeValue">'
      + '<option value="">— chagua / choose —</option>'
      + opts.map(function(x){ return '<option value="' + esc(x) + '"' + (x === value ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('')
      + '</select>'
      + (opts.length ? '' : '<div class="mut" style="font-size:10.5px;margin-top:3px">Haijapatikana bado — subiri kidogo au jaribu tena. / Not loaded yet — wait a moment or try again.</div>');
  }
  if (kind === 'STAFF') {
    return '<input id="imqScopeValue" placeholder="Andika jina / Type a name" autocomplete="off" value="' + esc(value || '') + '">'
      + '<div id="imqScopeStaffList" style="display:none;border:1px solid var(--line);border-radius:10px;background:var(--card);margin-top:4px;max-height:220px;overflow:auto"></div>';
  }
  return '<div class="mut" style="font-size:11px">Chagua upeo kwanza. / Choose a scope first.</div>';
}
function imprestScopeRowHtml_(){
  return '<div class="row" style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end">'
    + '<div style="flex:1;min-width:150px" class="fld"><label>Upeo / Scope</label>'
    + '<select id="imqScopeKind" onchange="imprestScopeKindChange_(this.value)">'
    + '<option value="">— chagua / choose —</option>'
    + ['ZONE', 'TEAM', 'STAFF'].map(function(k){ return '<option value="' + k + '">' + IMP_SCOPE_LABELS[k] + '</option>'; }).join('')
    + '</select></div>'
    + '<div style="flex:2;min-width:220px" class="fld" id="imqScopeValueBox"><label>&nbsp;</label>'
    + imprestScopeValueBoxHtml_('', '') + '</div></div>'
    + '<div id="imqFollowupNote" class="mut" style="font-size:10.5px;display:none;margin:-2px 0 6px">Orodha ya wateja wa ufuatiliaji wa huu upeo, ya LEO, itaambatanishwa na ombi hili mara litakapotumwa -- orodha hiyo haitapungua baadaye hata wateja wakibadilika. / Today\'s follow-up customer list for this scope will be attached to the request when it is sent -- that list will not shrink later even as customers change.</div>';
}
/** The purpose box flips the scope row open (Training, Followup) or shut (blank, Boosting). */
function imprestPurposeKindChange_(v){
  var box = document.getElementById('imqScopeBox'), note = document.getElementById('imqFollowupNote');
  var show = v === 'TRAINING' || v === 'FOLLOWUP';
  if (box) box.style.display = show ? 'block' : 'none';
  if (note) note.style.display = v === 'FOLLOWUP' ? 'block' : 'none';
  if (show && !IMPREST_SCOPE_OPTS_ASKED) imprestScopeOptsAsk_();
}
function imprestScopeOptsAsk_(){
  IMPREST_SCOPE_OPTS_ASKED = true;
  srv('imprestScopeOptions', {}).then(function(d){ IMPREST_SCOPE_OPTS = d; imprestScopeKindChange_(imprestCurScopeKind_()); })
    .catch(function(){ IMPREST_SCOPE_OPTS = { zones: [], teams: [] }; });
}
function imprestCurScopeKind_(){ var sel = document.getElementById('imqScopeKind'); return sel ? sel.value : ''; }
/** The scope kind box redraws the value box beneath it: a zone/team select from IMPREST_SCOPE_OPTS (asking for it
    the first time it is needed, same as the Followup note above), or the HR name search for a single staff. */
function imprestScopeKindChange_(kind){
  var sel = document.getElementById('imqScopeKind');
  if (sel && kind != null && sel.value !== kind) sel.value = kind;
  var holder = document.getElementById('imqScopeValueBox');
  if (!holder) return;
  var k = kind == null ? imprestCurScopeKind_() : kind;
  if ((k === 'ZONE' || k === 'TEAM') && !IMPREST_SCOPE_OPTS) { imprestScopeOptsAsk_(); return; }    // the ask redraws once it answers
  holder.innerHTML = '<label>&nbsp;</label>' + imprestScopeValueBoxHtml_(k, '');
  if (k === 'STAFF') imprestScopeStaffWire_();
}
/* THE STAFF SEARCH -- the same debounced lookup deduct.js wires for its accused-staff box (dedStaffFind, widened
   to this tab in FN_TAB), adapted to this form's one single box rather than a repeatable row. A pause of three
   characters or more asks; a tap fills the name exactly as HR spells it; a late answer never paints over a
   later one (a ticket); a name the registry does not hold can still be typed by hand, same as deduct.js's own. */
var IMPREST_STAFF_TIMER = null, IMPREST_STAFF_TICKET = 0;
function imprestScopeStaffHtml_(r, rows){
  if (!r || r.on === false || r.noZone) return '<div class="note" style="margin:0">' + esc((r && r.note) || '') + '</div>';
  if (!rows.length) return '<div class="note" style="margin:0">Hakuna jina kama hili kwenye rejista ya HR — unaweza kuliandika kwa mkono. / No match in HR\'s registry — you can still type the name by hand.</div>';
  return rows.map(function(x, i){
    return '<button type="button" class="impStaffPick" data-i="' + i + '" style="display:block;width:100%;text-align:left;padding:9px 12px;border:0;border-bottom:1px solid var(--line);background:transparent;color:var(--ink);font:inherit;cursor:pointer">'
      + '<b>' + esc(x.name) + '</b> <span style="color:var(--mut);font-size:12px">' + esc([x.role, x.zone].filter(Boolean).join(' · ')) + (x.active ? '' : ' · Inactive') + '</span></button>';
  }).join('') + (r.capped ? '<div class="sub" style="padding:6px 12px">Endelea kuandika ili kupunguza orodha. / Keep typing to narrow the list.</div>' : '');
}
function imprestScopeStaffWire_(){
  var inp = document.getElementById('imqScopeValue'), box = document.getElementById('imqScopeStaffList');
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
    inp.value = x.name; hide();
  };
  box.onmousedown = pick; box.onclick = pick;
  inp.oninput = function(){
    if (IMPREST_STAFF_TIMER) clearTimeout(IMPREST_STAFF_TIMER);
    var v = String(inp.value || '').replace(/\s+/g, ' ').trim();
    var my = ++IMPREST_STAFF_TICKET;
    if (v.length < 3) { hide(); return; }
    IMPREST_STAFF_TIMER = setTimeout(function(){
      srv('dedStaffFind', { q: v }).then(function(r){
        if (my !== IMPREST_STAFF_TICKET) return;
        shown = (r && r.rows) || [];
        box.innerHTML = imprestScopeStaffHtml_(r, shown); box.style.display = 'block';
      }).catch(function(){
        if (my !== IMPREST_STAFF_TICKET) return;
        shown = [];
        box.innerHTML = '<div class="note" style="margin:0">Orodha ya HR haipatikani sasa — andika jina kwa mkono. / HR\'s list is not available now — type the name by hand.</div>';
        box.style.display = 'block';
      });
    }, 350);
  };
  inp.onkeydown = function(ev){ if (ev && (ev.key === 'Escape' || ev.keyCode === 27)) hide(); };
}

VIEWS.impreq = function(){
  /* The record is asked in the same wave as the page and is only a note: a failure of it (an older server, a gate) leaves the note out and never the page. */
  return Promise.all([srv('imprestMine', {}), srv('imprestRecord', {}).catch(function(){ return null; })]).then(function(both){
    var d = both[0], rec = both[1];
    if (d.notReady) { HEAD = imprestNotReady_(); S.rows=[]; S.cols=[]; ONROW=null; return; }
    var rows = d.rows||[], roles = d.roles||[];
    /* The signed-in code's own role, and whether the approver has priced it. It is on the box
       either way (below); only the nights wait on a rate. canPrice: the viewer holds the pane
       the rate is set on, so the way out is one tap, not a message to somebody else. */
    var myRole = String(S.me.role||'').trim().toUpperCase();
    var myRow = roles.filter(function(r){ return String(r.role||'').trim().toUpperCase() === myRole; })[0] || null;
    var canPrice = S.me.role === 'ADMIN' || (S.me.tabs||[]).indexOf('impappr') >= 0;
    var appr = rows.filter(function(r){ return r.status==='approved'; });
    var toRetire = appr.filter(function(r){ return !r.retiredAt; });
    var spent = appr.reduce(function(s,r){ return s+(r.retiredAt?(r.retireTotal||0):0); }, 0);
    var toRefund = appr.reduce(function(s,r){ return s+(r.retireBalance!=null&&r.retireBalance>0?r.retireBalance:0); }, 0);
    var blocked = !!(d.unretired && d.unretired.length);
    var unfunded = d.unfunded || [];
    /* Every unretired one is also unfunded: "tap → Retire" would send them to a closed door. */
    var retireClosed = blocked && d.unretired.every(function(id){ return unfunded.indexOf(id) >= 0; });
    var flash = S.imqFlash || null; S.imqFlash = null;
    /* THE PERSONAL DASHBOARD -- "dashboards of applications per signed in user". Built here,
       from the same rows the history table below already holds: no second read for it. */
    IMPREST_CONFIRM_ROWS = d.confirm || [];
    /* Whether a retirement needs its two feedback boxes: the server's word (imprestMine), kept for the
       retirement form, which is opened from this screen's rows and from an e-mail's deep link alike. */
    IMPREST_FEEDBACK_REQUIRED = d.feedbackRequired !== false;
    IMPREST_SELF_TICKS = d.selfTicks ? (d.selfTickList || []) : [];
    HEAD = imprestConfirmCard_(IMPREST_CONFIRM_ROWS)
      + '<div class="kpis">'
      + kpi('Maombi yangu / My requests', money(rows.length))
      + kpi('Yanasubiri / Pending', money(rows.filter(function(r){ return r.status==='pending'; }).length), '', rows.some(function(r){ return r.status==='pending'; })?'warn':'')
      + kpi('Yameidhinishwa / Approved', money(appr.length), money(appr.reduce(function(s,r){ return s+(r.approved||0); },0))+' TZS', 'good')
      + kpi('Bila retirement / Not retired', money(toRetire.length), '', toRetire.length?'warn':'')
      + kpi('Nimetumia / Spent (retired)', money(spent))
      + kpi('Ya kurejeshwa / To refund', money(toRefund), '', toRefund?'good':'')
      + '</div>'
      + (roles.length ? '' : '<div class="note" style="margin:8px 0">Hakuna viwango vya malazi bado: safari bila siku za malazi (nauli, mafuta, chakula) inaombeka sasa; siku za malazi zinasubiri mwidhinishaji aweke kiwango cha wadhifa wako kwenye Idhini ya imprest → Viwango. '
        + '/ No nightly rates yet: a trip without nights (fares, fuel, meals) can be requested now; nights wait for the approver to set your role\'s rate under Imprest approval → Rates.</div>')
      /* ONE IMPREST AT A TIME -- "if one requests and got unretired imprest, tell them to retire
         previous approved imprests first!" The server refuses the request (imprestRequest,
         imprest.js); this says so up front, in the server's own words, and closes the button
         so nobody fills the whole form to be told at the end. The list below is where they
         retire: tap the row, then Retire. */
      + (blocked ? '<div class="note bad" style="margin:8px 0;display:block">⛔ <b>Ombi jipya limefungwa / New requests are closed.</b> '
        + esc(d.unretiredNote || '') + '<br><span style="font-size:11.5px">'
        + (retireClosed
            ? 'Retirement imefungwa hadi uhasibu warekodi malipo — tazama hapa chini. / Retirement is closed until Accounts records the funding; see below.'
            : 'Bofya ombi hilo kwenye orodha hapa chini &rarr; Retire. / Tap that request in the list below &rarr; Retire.')
        + '</span></div>' : '')
      /* FUNDED BEFORE RETIRED -- "hit them with 'you have 3 unfunded imprests, check the account
         to record them funded before you make the retirement!'" The server's own sentence
         (imprestMine → unfundedNote, the one imprestRetire refuses with), said up front. */
      + (unfunded.length ? '<div class="note bad" style="margin:8px 0;display:block">⛔ <b>Retirement imefungwa / Retirement is closed.</b> '
        + esc(d.unfundedNote || '') + '</div>' : '')
      + imprestRecordNote_(rec)
      + '<div class="card"><div class="card-h">Ombi jipya / New imprest request'
        + '<span class="sub">chanya = gharama halisi / positive costs, seva inahesabu upya kwa kiwango cha wadhifa / the server recomputes at the role\'s own rate</span></div>'
        + '<div class="cleanbox">'
        + '<div class="row" style="display:flex;gap:8px;flex-wrap:wrap">'
        + '<div style="flex:1;min-width:200px" class="fld"><label>Jina kamili / Full name *</label><input id="imqName" value="'+esc(S.me.name||'')+'"></div>'
        + '<div style="flex:1;min-width:160px" class="fld"><label>Simu / Mobile</label><input id="imqMobile" placeholder="07…"></div>'
        + '</div><div class="row" style="display:flex;gap:8px;flex-wrap:wrap">'
        + '<div style="flex:1;min-width:200px" class="fld"><label>Jina la akaunti (kama ni tofauti) / Recipient account name</label><input id="imqRecip"></div>'
        + '<div style="flex:1;min-width:200px" class="fld"><label>Barua pepe yako / Your email *</label><input id="imqEmail" type="email"></div>'
        + '</div><div class="row" style="display:flex;gap:8px;flex-wrap:wrap">'
        + '<div style="flex:1;min-width:160px" class="fld"><label>Wadhifa / Role *</label><select id="imqRole">'
          + '<option value="">— chagua / choose —</option>'
          /* "It must be of existing and of user logged in": the box always carries the signed-in
             code's own role, first and selected, whether or not the approver has priced it. Priced,
             the nightly rate fills from it at once; unpriced, it says so on the option and the
             nights (only the nights) wait on the approver -- the server accepts the requester's
             own role for a trip without nights (imprestRequest, api/_lib/imprest.js). The other
             priced roles follow and can still be picked. */
          + (myRole && !myRow
              ? '<option value="'+esc(myRole)+'" data-rate="0" selected>'+esc(myRole)+' · hakuna kiwango cha malazi bado / no nightly rate yet (wadhifa wako / your role)</option>' : '')
          + roles.map(function(r){ var mine = String(r.role||'').trim().toUpperCase() === myRole;
              return '<option value="'+esc(r.role)+'" data-rate="'+r.rate+'"'+(mine?' selected':'')+'>'+esc(r.role)+' · malazi '+money(r.rate)+'/siku'+(mine?' (wadhifa wako / your role)':'')+'</option>'; }).join('')
          + '</select>'
          /* "am not seeing role here" / "I fill the days for Accommodation, jumla doesn't count":
             an unpriced role multiplies nights by nothing. Say so under the box, with the way out
             -- one tap to the Rates table for a viewer who holds it, a message for the rest. */
          + (myRole && (!myRow || !(Number(myRow.rate) > 0))
            ? '<div class="mut" style="font-size:10.5px;margin-top:4px">Wadhifa wako (' + esc(myRole) + ') hauna kiwango cha malazi bado: nauli na gharama nyingine zinaombeka, siku za malazi zinasubiri kiwango. '
              + '/ Your role (' + esc(myRole) + ') has no nightly rate yet: fares and other costs can be requested, nights wait for the rate. '
              /* "Totals and submission not yet": a viewer who holds the Rates table sets the rate
                 HERE, on the form -- the same server function and table the approval pane uses
                 (imprestRoleSave; wired in app.html) -- and the form redraws priced. */
              + (canPrice
                  ? '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:5px">'
                    + '<input id="imqSetRate" type="number" min="1" step="1" placeholder="TZS kwa siku / per night" style="width:150px;font-size:12px">'
                    + '<button class="btn sm good" id="imqSetRateBtn" data-role="' + esc(myRole) + '">Weka kiwango sasa / Set the rate now</button>'
                    + '<a href="#" onclick="go(\'impappr\');return false" style="font-size:10.5px">viwango vyote / all rates &rarr;</a></div>'
                  : 'Muombe mwidhinishaji akiweke kwenye Idhini ya imprest → Viwango. / Ask the approver to set it under Imprest approval → Rates.')
              + '</div>' : '')
          + (!myRole ? '<div class="mut" style="font-size:10.5px;margin-top:4px">Kodi yako haina wadhifa — chagua wadhifa uliopo. / Your code has no role — pick a listed role.</div>' : '')
          + '</div>'
        + '<div style="flex:1;min-width:140px" class="fld"><label>Njia ya malipo / Payment mode</label><select id="imqPay">'
          + IMPREST_PAY_MODES.map(function(p){ return '<option>'+esc(p)+'</option>'; }).join('')+'</select></div>'
        + '<div style="flex:1;min-width:160px" class="fld"><label>Namba ya akaunti / Account No or MOMO</label><input id="imqAcct"></div>'
        + '</div><div class="row" style="display:flex;gap:8px;flex-wrap:wrap">'
        + '<div style="flex:1;min-width:140px" class="fld"><label>Tarehe ya safari / Travel date *</label><input id="imqDate" type="date" value="'+esc(today())+'"></div>'
        + '<div style="flex:2;min-width:200px" class="fld"><label>Mahali / Destination</label><input id="imqDest"></div>'
        + '</div><div class="row" style="display:flex;gap:8px;flex-wrap:wrap">'
        + '<div style="flex:1;min-width:180px" class="fld"><label>Madhumuni / Purpose</label><select id="imqPurposeKind" onchange="imprestPurposeKindChange_(this.value)">'
          + '<option value="">— jumla / general —</option>'
          + '<option value="TRAINING">Mafunzo / Training</option>'
          + '<option value="BOOSTING">Kuchochea / Boosting</option>'
          + '<option value="FOLLOWUP">Ufuatiliaji wa wateja / Customer followup</option>'
          + '</select></div>'
        + '</div><div id="imqScopeBox" style="display:none">' + imprestScopeRowHtml_() + '</div>'
        + '<h4 style="margin:10px 0 4px">Gharama / Expense items</h4>'
        + '<div class="row" style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end">'
        + '<div style="flex:1;min-width:110px" class="fld"><label>Nauli: idadi ya safari / Fare trips</label><input id="imqTrips" type="number" min="0" step="1" value="0"></div>'
        + '<div style="flex:1;min-width:130px" class="fld"><label>Gharama ya safari moja / Cost per trip</label><input id="imqTrip" type="number" min="0" step="1" value="0"></div>'
        + '<div style="flex:1;min-width:110px" class="fld"><label>= Nauli / Fare</label><input id="imqFare" readonly value="0"></div>'
        + '</div><div class="row" style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end">'
        + '<div style="flex:1;min-width:110px" class="fld"><label>Malazi: siku / Nights</label><input id="imqDays" type="number" min="0" step="1" value="0"></div>'
        + '<div style="flex:1;min-width:130px" class="fld"><label>Kiwango kwa siku / Rate per day</label><input id="imqRate" readonly value="0"></div>'
        + '<div style="flex:1;min-width:110px" class="fld"><label>= Malazi / Accommodation</label><input id="imqAccom" readonly value="0"></div>'
        + '</div>'
        + [1,2,3].map(function(i){
            return '<div class="row" style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end">'
              + '<div style="flex:2;min-width:180px" class="fld"><label>Nyingine '+i+' / Other '+i+' — maelezo</label><input id="imqO'+i+'d" placeholder="mf. chakula, mafuta…"></div>'
              + '<div style="flex:1;min-width:110px" class="fld"><label>Kiasi / Amount</label><input id="imqO'+i+'a" type="number" min="0" step="1" value="0"></div>'
              + '</div>';
          }).join('')
        + '<div style="display:flex;justify-content:space-between;align-items:center;margin:10px 0 4px;font-size:15px"><b>JUMLA / TOTAL</b><b id="imqTotal">0</b></div>'
        + '<div class="fld"><label>Madhumuni ya safari / Objectives — purpose of trip *</label><textarea id="imqPurpose" rows="3"></textarea></div>'
        /* WHY THE BUTTON IS CLOSED travels on the button itself (data-closed) for the gate, and
           the core's wiring (wireForms, app.html) writes the one line under it -- for the gate,
           for a figure that is not a whole number, for no role, for nights on a role with no
           rate, and for a request with no costs on it. An empty rate table no longer closes the
           form: the requester's own role is on the box and a trip without nights goes through.
           data-blocked stays for a core older than this module. */
        + '<button class="btn w" id="imqSend" style="margin-top:6px"'+(blocked?' disabled':'')
          + (blocked ? ' data-blocked="1" data-closed="blocked"' : '') + '>'
          + (blocked ? 'Retire imprest ya awali kwanza / Retire the previous imprest first' : 'Tuma ombi / Submit request') + '</button>'
        + '<div id="imqWhy" class="note bad" style="display:none;margin-top:6px"></div>'
        /* The last submit's confirmation, carried across the redraw that follows it (S.imqFlash, set
           by the core's Send handler) -- shown once, on this draw, then forgotten. */
        + '<div id="imqOut" class="note' + (flash && flash.bad ? ' bad' : '') + '" style="' + (flash ? 'display:block' : 'display:none') + ';margin-top:8px">' + (flash ? flash.html : '') + '</div>'
        + '</div></div>';
    S.rows = rows;
    S.cols = [col('at','Tarehe / Timestamp','dt'), col('travelDate','Safari / Travel','date'), col('destination','Mahali / Destination'),
      {key:'total', label:'Jumla / Total', kind:'money'},
      {key:'status', label:'Hali / Status', kind:'chip', chip:imprestChipCls_, get:imprestChipText_},
      {key:'approved', label:'Imeidhinishwa / Approved', kind:'money'},
      {key:'retireTotal', label:'Halisi / Actual', kind:'money'},
      col('comment','Maoni / Comment')];
    ONROW = function(r){ imprestDetailsDrawer_(r, { canRetire:true, unfundedNote: d.unfundedNote || '' }); };
  });
};

/* ---------- IDHINI YA IMPREST: the GM's queue, the rate table, and the decision ---------- */
var IMPQ_STATE = 'pending';

/* WHO HEARS THE IMPREST PHONE ALERTS -- "Imprest push notifications to roles I choose only.
   There is a privacy concern." Two broadcast topics, each either open to every holder of its
   pane (the default) or narrowed to the roles ticked; the server keeps the list in settings and
   applies it where a phone subscribes, where the app polls, and when the alert is sent
   (push.js). A requester's own steps are not a broadcast and are not on this card. The Save
   button is wired in app.html. */
var IMPREST_PUSH_TOPICS = [
  { key: 'IMPREST', label: 'Ombi jipya na retirement / New request and retirement', pane: 'Idhini ya imprest / Imprest approval' },
  { key: 'IMPREST_FUND', label: 'Imeidhinishwa, inasubiri malipo / Approved, awaiting payment', pane: 'Ripoti ya imprest / Imprest report' },
  { key: 'IMPREST_CHECK', label: 'Retirement inasubiri kukaguliwa / Retirement waiting to be checked', pane: 'Ukaguzi wa imprest / Imprest check' },
];
function imprestPushPolicyCard_(pp, allRoles, roles){
  if (!pp || !pp.policy) return '';   // a server without the policy yet: nothing to offer, nothing to break
  var policy = pp.policy;
  var names = allRoles.slice();
  roles.forEach(function(r){ if (names.indexOf(r.role) < 0) names.push(r.role); });
  IMPREST_PUSH_TOPICS.forEach(function(t){ (policy[t.key] || []).forEach(function(r){ if (names.indexOf(r) < 0) names.push(r); }); });
  if (names.indexOf('ADMIN') < 0) names.push('ADMIN');
  names.sort();
  return '<div class="card" style="padding:12px;margin:10px 0"><div class="card-h">Arifa za simu za imprest: nani anapokea / Imprest phone alerts: who receives'
    + '<span class="sub">taarifa ya ombi (jina, kiasi, mahali) iende kwa wadhifa uliochagua tu / a request\'s details (name, amounts, destination) reach only the roles you choose</span></div>'
    + IMPREST_PUSH_TOPICS.map(function(t){
        var only = policy[t.key], narrowed = Array.isArray(only);
        return '<div style="margin:8px 0 10px"><b>' + esc(t.label) + '</b> <span class="mut" style="font-size:10.5px">(' + esc(t.pane) + ')</span>'
          + '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:4px;font-size:12px">'
          + '<label><input type="radio" name="pp_' + t.key + '" value="all"' + (narrowed ? '' : ' checked') + '> Wote wenye ukurasa huo / everyone holding that pane</label>'
          + '<label><input type="radio" name="pp_' + t.key + '" value="only"' + (narrowed ? ' checked' : '') + '> Wadhifa hizi tu / these roles only</label></div>'
          + '<div data-pp="' + t.key + '" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;font-size:12px;opacity:' + (narrowed ? '1' : '0.45') + '">'
          + names.map(function(n){ return '<label style="white-space:nowrap"><input type="checkbox" data-ppr="' + t.key + '" value="' + esc(n) + '"' + (narrowed && only.indexOf(n) >= 0 ? ' checked' : '') + '> ' + esc(n) + '</label>'; }).join('')
          + '</div></div>';
      }).join('')
    + '<button class="btn sm" id="ppSave">Hifadhi / Save</button>'
    + '<div class="mut" style="font-size:10.5px;margin-top:6px">Wadhifa lazima pia uwe na ukurasa huo kwenye Nafasi na ruhusa; ADMIN pia huachwa nje asipochaguliwa; orodha tupu inanyamazisha arifa hiyo. Inatumika mara moja, hata kwa simu zilizosajiliwa zamani. Hatua za ombi la mtu mwenyewe humfikia mwombaji tu. '
    + '/ A role must also hold that pane under Roles & access; ADMIN too is left out unless ticked; an empty list silences that alert. Applies at once, even to phones registered long ago. A requester\'s own steps reach the requester only.</div>'
    + '</div>';
}

/* WHICH ROLES PASS THROUGH WHICH -- "I have to select which roles pass through which to get to GM at the imprest
   approvals tab, so I select those two and choose the OPM role". Each route is: the roles ticked, and the one role
   they go through. Saved through imprestRoutesSave (it refuses a role that routes to itself, a role in two routes,
   and a via role that is itself routed); the card redraws itself from a draft held here, so ticking does not
   reload the page. */
var IMPREST_ROUTE_DRAFT = [], IMPREST_ROUTE_ROLES = [], IMPREST_ROUTE_READY = true;

function imprestRouteCard_(rt){
  if (!rt || rt.ok === false) return '';          // a server without routing: nothing to offer, nothing to break
  IMPREST_ROUTE_ROLES = (rt.roles || []).slice();
  (rt.routes || []).forEach(function(x){
    (x.from || []).concat([x.via]).forEach(function(n){ if (n && IMPREST_ROUTE_ROLES.indexOf(n) < 0) IMPREST_ROUTE_ROLES.push(n); });
  });
  IMPREST_ROUTE_ROLES.sort();
  IMPREST_ROUTE_DRAFT = (rt.routes || []).map(function(x){ return { from: (x.from || []).slice(), via: x.via || '' }; });
  IMPREST_ROUTE_READY = rt.ready !== false;
  return '<div class="card" style="padding:12px;margin:10px 0"><div class="card-h">Maombi yanapitia nani kabla ya GM / Who requests pass through before the GM'
    + '<span class="sub">chagua wadhifa unaopitia OPM wake kwanza: OPM anathibitisha (anaweza kupunguza kiasi akiandika sababu), kisha ombi linakuja hapa / tick the roles whose requests go to their OPM first: the OPM confirms (may lower the amount with a comment), and only then does it reach you here</span></div>'
    + '<div id="imrtBox">' + imprestRouteBody_() + '</div></div>';
}

function imprestRouteBody_(){
  var roles = IMPREST_ROUTE_ROLES, draft = IMPREST_ROUTE_DRAFT;
  return (IMPREST_ROUTE_READY ? '' : '<div class="note bad" style="margin:0 0 8px;display:block">⚠️ <b>Hatua ya OPM haijawashwa kwenye hifadhidata. / The OPM step is not switched on in the database yet.</b> '
      + 'Endesha <b>db/RUN-ME-2026-11-05-imprest-opm-step.sql</b> kwenye Supabase. Hadi hapo, maombi yote yanakuja kwako moja kwa moja. '
      + '/ Run that file in Supabase. Until then every request still comes straight to you.</div>')
    + (draft.length ? '' : '<div class="mut" style="margin:0 0 8px">Hakuna njia bado: kila ombi linakuja kwako moja kwa moja. / No routes yet: every request comes straight to you.</div>')
    + draft.map(function(x, i){
        return '<div style="border:1px solid var(--line,#ddd);border-radius:8px;padding:8px;margin:0 0 8px">'
          + '<div class="mut" style="font-size:11px;margin-bottom:4px">Njia ' + (i + 1) + ' · wadhifa wanaopitia / roles that pass through</div>'
          + '<div style="display:flex;gap:10px;flex-wrap:wrap;font-size:12.5px">'
          + roles.map(function(n){
              return '<label style="white-space:nowrap"><input type="checkbox" value="' + esc(n) + '"' + (x.from.indexOf(n) >= 0 ? ' checked' : '')
                + ' onchange="imprestRouteTick_(' + i + ',this)"> ' + esc(n) + '</label>';
            }).join('')
          + '</div>'
          + '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px">'
          + '<span>kupitia / goes through</span>'
          + '<select onchange="imprestRouteVia_(' + i + ',this.value)" style="min-width:140px"><option value="">— chagua / choose —</option>'
          + roles.map(function(n){ return '<option value="' + esc(n) + '"' + (x.via === n ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('')
          + '</select>'
          + '<button class="btn sm ghost danger" onclick="imprestRouteDel_(' + i + ')">Ondoa / Remove</button></div></div>';
      }).join('')
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">'
    + '<button class="btn sm ghost" onclick="imprestRouteAdd_()">+ Njia nyingine / Add a route</button>'
    + '<button class="btn sm" onclick="imprestRouteSave_(this)">Hifadhi / Save</button></div>'
    + '<div class="mut" style="font-size:10.5px;margin-top:6px">OPM wa mwombaji ni yule aliyeandikwa kwenye timu zake kwenye Timu na Wafanyakazi (GMO, Meneja, Credit). '
    + 'Asipopatikana OPM, ombi linakuja kwako moja kwa moja na lina maelezo. Unaweza pia kuliachilia ombi linalosubiri (OPM yuko likizo). '
    + '/ The requester\'s OPM is the one named on their teams under Teams & Staff (GMO, Manager, Credit). If none can be found the request comes straight to you with a note on it. '
    + 'You can also release a waiting request yourself (the OPM is away). Changing a route never moves a request already waiting; if you remove one, the requests still waiting for it stay under "With the OPM" for you to release.</div>';
}

function imprestRouteRedraw_(){ var b = document.getElementById('imrtBox'); if (b) b.innerHTML = imprestRouteBody_(); }
function imprestRouteTick_(i, el){
  var x = IMPREST_ROUTE_DRAFT[i]; if (!x) return;
  var at = x.from.indexOf(el.value);
  if (el.checked && at < 0) x.from.push(el.value);
  if (!el.checked && at >= 0) x.from.splice(at, 1);
}
function imprestRouteVia_(i, v){ if (IMPREST_ROUTE_DRAFT[i]) IMPREST_ROUTE_DRAFT[i].via = v; }
function imprestRouteAdd_(){ IMPREST_ROUTE_DRAFT.push({ from: [], via: '' }); imprestRouteRedraw_(); }
function imprestRouteDel_(i){ IMPREST_ROUTE_DRAFT.splice(i, 1); imprestRouteRedraw_(); }
function imprestRouteSave_(btn){
  if (btn) btn.disabled = true;
  srv('imprestRoutesSave', { routes: IMPREST_ROUTE_DRAFT }).then(function(d){
    var n = (d && d.routes ? d.routes.length : 0), st = (d && d.stranded) || 0;
    toast((n ? 'Imehifadhiwa: maombi ya ' + d.routes.map(function(x){ return x.from.join(' + ') + ' → ' + x.via; }).join('; ') + ' / Saved'
      : 'Imehifadhiwa: hakuna njia, maombi yote yanakuja kwa GM / Saved: no routes, every request goes to the GM')
      + (st ? ' · ⚠️ maombi ' + st + ' bado yako kwa OPM ambaye njia yake imeondolewa: yaachilie kwenye "Kwa OPM" / ' + st + ' request(s) still wait for an OPM whose route you removed: release them under "With the OPM"' : ''), !!st);
    render({ force:true });
  }).catch(function(e){ if (btn) btn.disabled = false; toast(String(e.message || e), true); });
}

VIEWS.impappr = function(){
  return Promise.all([srv('imprestQueue', { state: IMPQ_STATE }), srv('imprestRoles', {}),
      srv('pushPolicy', {}).catch(function(){ return null; }),
      srv('imprestRoutes', {}).catch(function(){ return null; })]).then(function(a){
    var d = a[0], roles = (a[1].roles||[]), allRoles = (a[1].all||[]), pp = a[2], rt = a[3];
    if (d.notReady) { HEAD = imprestNotReady_(); S.rows=[]; S.cols=[]; ONROW=null; return; }
    var rows = d.rows||[], c = d.counts||{};
    var pick = function(k){ return 'go(\'impappr\')'; };
    HEAD = '<div class="kpis">'
      + kpi('Yanasubiri / Pending', money(c.pending||0), '', c.pending?'bad':'')
      + (d.routed || c.waiting ? kpi('Kwa OPM / With the OPM', money(c.waiting||0), 'bado hayajafika kwako / not with you yet', c.waiting?'warn':'') : '')
      + kpi('Yameidhinishwa / Approved', money(c.approved||0), '', 'good')
      + kpi('Yamekataliwa / Rejected', money(c.rejected||0))
      + kpi('Bila retirement / Not retired', money(c.toRetire||0), '', c.toRetire?'warn':'')
      + '</div>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">'
      + (d.routed || c.waiting ? ['', 'pending', 'waiting', 'decided', 'toRetire'] : ['', 'pending', 'decided', 'toRetire']).map(function(k){
          var label = k===''?'Yote / All':k==='pending'?'Yanasubiri / Pending':k==='waiting'?'Kwa OPM / With the OPM':k==='decided'?'Yaliyoamuliwa / Decided':'Bila retirement / Not retired';
          return '<button class="btn sm'+(IMPQ_STATE===k?'':' ghost')+'" data-impq="'+k+'">'+label+'</button>';
        }).join('')
      + '</div>'
      + '<div class="card" style="padding:12px;margin:10px 0"><div class="card-h">Viwango vya malazi / Accommodation rates'
      + '<span class="sub">kiwango kwa siku kwa kila wadhifa / a nightly rate per role — mwombaji anachagua, seva inazidisha / the requester picks it, the server multiplies</span></div>'
      + (roles.length
        ? '<div class="scroll"><table><thead><tr><th>Wadhifa / Role</th><th class="r">TZS / siku</th><th class="noxl"></th></tr></thead><tbody>'
          + roles.map(function(r){ return '<tr><td>'+esc(r.role)+'</td><td class="r">'+money(r.rate)+'</td>'
            + '<td class="r noxl" style="white-space:nowrap"><button class="btn sm ghost" data-rle="'+esc(r.role)+'" data-rate="'+r.rate+'">Badili</button> '
            + '<button class="btn sm ghost danger" data-rld="'+esc(r.role)+'">Futa</button></td></tr>'; }).join('')
          + '</tbody></table></div>' : '<div class="mut">Hakuna wadhifa bado. / No roles yet.</div>')
      + (function(){
          var opts = allRoles.slice();
          roles.forEach(function(r){ if (opts.indexOf(r.role)<0) opts.push(r.role); });
          opts.sort();
          return '<div class="row" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">'
            + '<select id="rlRole" style="flex:2;min-width:160px"><option value="">Chagua wadhifa / choose a role</option>'
            + opts.map(function(x){ return '<option value="'+esc(x)+'">'+esc(x)+'</option>'; }).join('')+'</select>'
            + '<input id="rlRate" style="flex:1;min-width:110px" type="number" min="0" step="1" placeholder="TZS kwa siku">'
            + '<button class="btn sm" id="rlAdd">Hifadhi / Save</button></div>'
            + '<div class="mut" style="font-size:10.5px;margin-top:4px">Wadhifa haupo? Muongeze kwenye Misimbo/Nafasi kisha rudi hapa. '
            + '/ Role not listed? Add it under Teams & Staff / Access codes first, then come back.</div>';
        })()
      + '</div>'
      + imprestRouteCard_(rt)
      + imprestPushPolicyCard_(pp, allRoles, roles);
    S.rows = rows;
    S.cols = [col('at','Tarehe / Timestamp','dt'), col('fullName','Jina / Name'), col('imprestRole','Wadhifa / Role'),
      col('travelDate','Safari / Travel','date'), col('destination','Mahali / Destination'),
      {key:'total', label:'Jumla / Total', kind:'money'},
      {key:'status', label:'Hali / Status', kind:'chip', chip:imprestChipCls_, get:imprestChipText_},
      col('comment','Maoni / Comment')];
    ONROW = function(r){
      /* WITH THE OPM: the GM may read it and take it, not decide it (the server refuses a decision while it waits). */
      if (r.status==='pending' && r.stage==='opm') { imprestDetailsDrawer_(r, { waiting:true }); return; }
      if (r.status==='pending') { imprestDecideDrawer_(r); return; }
      imprestDetailsDrawer_(r, {});
    };
  }).catch(function(e){ HEAD = '<div class="msg bad">'+esc(String(e.message||e))+'</div>'; S.rows=[]; S.cols=[]; });
};

/* ONE DRAWER, BOTH ANSWERS -- capped at what was asked; a comment is required to reject. The
   same imprestDecide the emailed one-tap link calls. */
function imprestDecideDrawer_(r){
  IMP_FU_BACK_ = function(){ imprestDecideDrawer_(r); };
  drawer('<h3>Ombi la '+esc(r.fullName||r.staffName||'—')+'</h3>'
    + '<div class="sub">'+esc(r.staffName||'')+' · '+esc(r.imprestRole||'')+' · safari '+esc(r.travelDate||'—')+' · '+esc(r.destination||'')+'</div>'
    + (r.mine ? '<div class="mut" style="font-size:11.5px;margin:6px 0 2px">Hili ni ombi lako mwenyewe. / This is your own request.</div>' : '')
    + '<div style="margin:8px 0"><b>Madhumuni / Purpose:</b><div style="white-space:pre-wrap;font-size:12.5px">'+esc(r.purpose||'—')+'</div></div>'
    + imprestScopeDivHtml_(r)
    + imprestCostingHtml_(r)
    + imprestOpmHtml_(r)
    + '<div id="imdRec" data-id="'+esc(r.id)+'"></div>'
    + '<div class="mut" style="font-size:11px">Malipo: '+esc(r.payMode||'—')+' · '+esc(r.accountNo||'—')+' · '+esc(r.recipientName||r.fullName||'')+'</div>'
    /* The box starts at what the OPM confirmed, which may be less than was asked; the ceiling is still what was asked. */
    + '<div class="fld"><label>Kiasi cha kuidhinisha / Amount to approve (≤ '+money(r.total)+')'+(r.opmAmount!=null && r.opmAmount!==r.total ? ' · OPM: '+money(r.opmAmount) : '')+'</label>'
    + '<input id="imdAmt" type="number" min="1" max="'+(r.total||0)+'" step="1" value="'+(r.opmAmount!=null?r.opmAmount:(r.total||0))+'"></div>'
    + '<div class="fld"><label>Maoni / Comment</label><textarea id="imdCmt" rows="3" placeholder="Lazima ukikataa. / Required when rejecting."></textarea></div>'
    + '<button class="btn w" id="imdOk" style="margin-top:8px">Idhinisha / Approve</button>'
    + '<button class="btn w ghost danger" id="imdNo" style="margin-top:6px">Kataa / Reject</button>');
  /* The requester's record, beside the decision (Part 264): asked once the drawer is up, never holding it back; an answer that comes after another request's drawer
     replaced this one is dropped (the slot carries the request it was made for). */
  srv('imprestRecord', { id: r.id }).then(function(d){
    var box = $('#imdRec'); if (box && box.getAttribute('data-id') === String(r.id)) box.innerHTML = imprestRecordCard_(d);
  }, function(){});
  var send = function(approve){
    if (approve){ var amt=$('#imdAmt').value; if (amt===''||!(Number(amt)>0)){ toast('Andika kiasi cha kuidhinisha. / Enter the amount to approve.', true); return; } }
    var b=$('#imdOk'), n=$('#imdNo'); if (b) b.disabled=true; if (n) n.disabled=true;
    srv('imprestDecide', { id:r.id, approve:approve, approvedAmount: approve?$('#imdAmt').value:null, comment:$('#imdCmt').value })
      .then(function(d){
        /* SAY WHETHER THE REQUESTER WAS ACTUALLY TOLD -- "he's gonna request again now, i hope
           when gm approves he gets one". This used to celebrate the DECISION and stay quiet
           about the email, so a send that failed (most often EMAIL_FROM unset -- see Settings)
           looked exactly like one that worked, and nobody knew to check until the requester
           asked why nothing arrived. Same rule the request form's own confirmation already
           follows a few screens over. */
        var base = approve ? 'Imeidhinishwa / Approved' : 'Imekataliwa / Rejected';
        toast(base + (d && d.emailed && d.emailed.requester
          ? ' · mwombaji ameambiwa kwa email / requester was emailed'
          : ' · ⚠️ mwombaji HAKUAMBIWA kwa email: ' + ((d && d.emailNote) || ''))
          /* The phones that buzzed -- the requester's, and the accountant's on an approval (api/_lib/push.js). */
          + (d && d.pushed ? ' · simu ' + d.pushed + ' imearifiwa / phone(s) buzzed' : '')
          + (d && d.pushNote ? ' · arifa ya simu: ' + d.pushNote : ''), !(d && d.emailed && d.emailed.requester));
        closeDrawer(); render({ force:true });
      })
      .catch(function(e){ if (b) b.disabled=false; if (n) n.disabled=false; toast(String(e.message||e), true); });
  };
  $('#imdOk').onclick = function(){ send(true); };
  $('#imdNo').onclick = function(){ send(false); };
}

/* ---------- RIPOTI YA IMPREST: the whole-company dashboard, and where funding is recorded ---------- */
VIEWS.imprep = function(){
  var q = { from: S.args.from||'', to: S.args.to||'', status: S.args.status||'' };
  return srv('imprestReport', q).then(function(d){
    if (d.notReady) { HEAD = imprestNotReady_(); S.rows=[]; S.cols=[]; ONROW=null; return; }
    var rows = d.rows||[], t = d.totals||{};
    /* THE OVERALL DASHBOARD -- "and overall in reports". Server-computed over the WHOLE
       period, not just what the filter below is narrowing the table to. */
    HEAD = '<div class="kpis">'
      + kpi('Maombi / Requests', money(t.count||0), 'kwenye kipindi hiki / in this period')
      + kpi('Yanasubiri / Pending', money(t.pending||0), '', t.pending?'bad':'')
      + kpi('Yameidhinishwa / Approved', money(t.approvedAmount||0), money(t.approved||0)+' maombi / requests', 'good')
      + kpi('Kimelipwa / Funded', money(t.fundedAmount||0), money(t.funded||0)+' maombi / requests')
      + kpi('Bado / Not funded', money(t.toFund||0), '', t.toFund?'warn':'')
      + kpi('Bila retirement / Not retired', money(t.toRetire||0), '', t.toRetire?'warn':'')
      + kpi('Kimetumika / Spent', money(t.spent||0), money(t.retired||0)+' retirement')
      + kpi('Ya kurejeshwa / To refund', money(t.toRefund||0), '', t.toRefund?'good':'')
      + kpi('Ya kulipwa / To reimburse', money(t.toReimburse||0), '', t.toReimburse?'bad':'')
      + '</div>'
      + bar('<input type="date" data-arg="from" value="'+esc(q.from)+'">'
          + '<input type="date" data-arg="to" value="'+esc(q.to)+'">'
          + '<select data-arg="status"><option value="">Hali zote / All statuses</option>'
          + [['pending','Yanasubiri / Pending'],['approved','Yameidhinishwa / Approved'],['rejected','Yamekataliwa / Rejected'],
             ['toFund','Bado kulipwa / Not funded'],['toRetire','Bila retirement / Not retired'],['retired','Zenye retirement / Retired']]
            .map(function(k){ return '<option value="'+k[0]+'"'+(q.status===k[0]?' selected':'')+'>'+k[1]+'</option>'; }).join('')
          + '</select>');
    S.rows = rows;
    S.cols = [col('at','Tarehe / Timestamp','dt'), col('fullName','Jina / Name'), col('imprestRole','Wadhifa / Role'),
      col('travelDate','Safari / Travel','date'), col('destination','Mahali / Destination'),
      {key:'total', label:'Jumla / Requested', kind:'money'},
      {key:'status', label:'Hali / Status', kind:'chip', chip:imprestChipCls_, get:imprestChipText_},
      {key:'approved', label:'Imeidhinishwa / Approved', kind:'money'},
      {key:'fundedAmount', label:'Kimelipwa / Funded', kind:'money'},
      {key:'retireTotal', label:'Halisi / Actual', kind:'money'},
      {key:'retireBalance', label:'Salio / Balance', kind:'chip', chip:imprestBalanceCls_, get:imprestBalanceText_},
      col('decidedBy','Aliyeamua / Decided by'), col('comment','Maoni / Comment')];
    ONROW = function(r){ imprestDetailsDrawer_(r, { canFund:true }); };
  });
};

/* ========================================================================== THE IMPREST CHECK
   Item 7 of the owner's 12 Dec 2026 standing order: every retirement is gated on two feedback
   boxes (the retirement drawer above, once db/RUN-ME-112 is run), and then sits here until a
   holder of this tab marks it checked or flags it with a comment. A clean worklist by default
   (IMPCK_STATE 'toCheck'); the two chips page to the review history. */
var IMPCK_STATE = 'toCheck';
function imprestCheckChipCls_(r){ return r.checkFlagged ? 'bad' : r.checkedAt ? 'ok' : 'warn'; }
function imprestCheckChipText_(r){ return r.checkFlagged ? 'Ina alama / Flagged' : r.checkedAt ? 'Imekaguliwa / Checked' : 'Inasubiri / To check'; }

VIEWS.impchk = function(){
  return srv('imprestCheckQueue', { state: IMPCK_STATE }).then(function(d){
    if (d.notReady) { HEAD = imprestNotReady_().replace('db/RUN-ME-031-imprest.sql', 'db/RUN-ME-112-imprest-check.sql'); S.rows=[]; S.cols=[]; ONROW=null; return; }
    var rows = d.rows||[], c = d.counts||{};
    HEAD = '<div class="kpis">'
      + kpi('Kukaguliwa / To check', money(c.toCheck||0), '', c.toCheck?'warn':'')
      + kpi('Imekaguliwa / Checked', money(c.checked||0), '', 'good')
      + kpi('Ina alama / Flagged', money(c.flagged||0), '', c.flagged?'bad':'')
      + '</div>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">'
      + ['toCheck','checked','flagged'].map(function(k){
          var label = k==='toCheck'?'Kukaguliwa / To check':k==='checked'?'Imekaguliwa / Checked':'Ina alama / Flagged';
          return '<button class="btn sm'+(IMPCK_STATE===k?'':' ghost')+'" data-impck="'+k+'">'+label+'</button>';
        }).join('')
      + '</div>'
      + '<div class="mut" style="font-size:11px;margin-bottom:4px">Retirement haikaguliwi kiatomatiki inapowasilishwa: safari ya mwombaji inayofuata bado inafunguliwa na retirement iliyowasilishwa, kabla ya ukaguzi -- ukaguzi ni wa ziada, si kizuizi. '
        + '/ A retirement does not check itself on filing: the travellers own next request is already unlocked by a FILED retirement, before any check -- this is an extra review, not a lock.</div>';
    S.rows = rows;
    S.cols = [col('retiredAt','Retirement','dt'), col('fullName','Jina / Name'), col('imprestRole','Wadhifa / Role'),
      col('travelDate','Safari / Travel','date'), col('destination','Mahali / Destination'),
      {key:'retireTotal', label:'Halisi / Actual', kind:'money'},
      {key:'status', label:'Hali / Status', kind:'chip', chip:imprestCheckChipCls_, get:imprestCheckChipText_}];
    ONROW = function(r){ imprestCheckDrawer_(r); };
  }).catch(function(e){ HEAD = '<div class="msg bad">'+esc(String(e.message||e))+'</div>'; S.rows=[]; S.cols=[]; });
};

function imprestCheckDrawer_(r){
  var kv = function(k,v){ return '<tr><td class="mut" style="font-size:11px;white-space:nowrap">'+k+'</td><td>'+v+'</td></tr>'; };
  /* A follow-up imprest shows its own customer list here too (Part 243): the pictures taken under it are looked at where it is checked. */
  IMP_FU_BACK_ = function(){ imprestCheckDrawer_(r); };
  drawer('<h3>Ukaguzi — '+esc(r.fullName||r.staffName||'')+'</h3>'
    + '<div class="sub"><span class="chip '+imprestCheckChipCls_(r)+'">'+esc(imprestCheckChipText_(r))+'</span></div>'
    + '<table style="width:100%;margin-top:8px"><tbody>'
    + kv('Aliyeomba / Requested by', esc(r.staffName||'—')+' <span class="mut">'+esc(r.imprestRole||'')+'</span>')
    + kv('Safari / Travel', esc(r.travelDate||'—')+' · '+esc(r.destination||'—'))
    + kv('Halisi / Actual', money(r.retireTotal||0))
    + kv('Salio / Balance', '<span class="chip '+(r.retireBalance>0?'ok':r.retireBalance<0?'bad':'mut')+'">'+money(r.retireBalance>0?r.retireBalance:-r.retireBalance)+(r.retireBalance>0?' arudishe / refund':r.retireBalance<0?' alipwe / reimburse':'')+'</span>')
    + kv('Aliyewasilisha / Filed by', esc(r.filedBy||'—'))
    + '</tbody></table>'
    + '<h4 style="margin:12px 0 4px">Tathmini ya afisa / Officer assessment</h4>'
    + '<div style="white-space:pre-wrap;font-size:12.5px">'+esc(r.officerFeedback||'—')+'</div>'
    + '<h4 style="margin:12px 0 4px">Maoni ya mteja / Customer feedback</h4>'
    + '<div style="white-space:pre-wrap;font-size:12.5px">'+esc(r.customerFeedback||'—')+'</div>'
    + imprestScopeDivHtml_(r)
    + '<button class="btn sm ghost" style="margin-top:8px" data-impp="'+esc(r.id)+'">Picha za risiti / Receipt photos</button>'
    + imprestVisitHtml_(r)
    + (r.checkedAt
      ? '<div class="note'+(r.checkFlagged?' bad':' good')+'" style="margin-top:10px;display:block">'
        + esc(r.checkFlagged ? 'Ina alama / Flagged' : 'Imekaguliwa / Checked') + ' na / by ' + esc(r.checkedBy||'')
        + (r.checkComment ? '<div style="white-space:pre-wrap;margin-top:4px">'+esc(r.checkComment)+'</div>' : '') + '</div>'
      : '<div class="fld" style="margin-top:10px"><label>Maoni / Comment</label>'
        + '<textarea id="ickCmt" rows="2" placeholder="Lazima ukiweka alama. / Required when flagging."></textarea></div>'
        + '<button class="btn w" id="ickOk" style="margin-top:6px">Weka alama ya kukaguliwa / Mark as checked</button>'
        + '<button class="btn w ghost danger" id="ickFlag" style="margin-top:6px">Weka alama / Flag</button>'));
  var pb = $('#drawer [data-impp]'); if (pb) pb.onclick = function(){ imprestPhotosDrawer_(r.id); };
  var send = function(flag){
    if (flag && !$('#ickCmt').value.trim()) { toast('Andika sababu ya kuweka alama. / Enter the reason for flagging.', true); return; }
    var ok=$('#ickOk'), fl=$('#ickFlag'); if (ok) ok.disabled=true; if (fl) fl.disabled=true;
    srv('imprestCheck', { id:r.id, flag:flag, comment:$('#ickCmt').value })
      .then(function(d){
        toast((flag?'Imewekewa alama / Flagged':'Imekaguliwa / Checked')
          + (d && d.pushed ? ' · simu ya mwombaji imearifiwa / requester\'s phone buzzed' : '')
          + (d && d.pushNote ? ' · arifa ya simu: ' + d.pushNote : ''));
        closeDrawer(); render({ force:true });
      })
      .catch(function(e){ if (ok) ok.disabled=false; if (fl) fl.disabled=false; toast(String(e.message||e), true); });
  };
  var ok = $('#ickOk'); if (ok) ok.onclick = function(){ send(false); };
  var fl = $('#ickFlag'); if (fl) fl.onclick = function(){ send(true); };
}
