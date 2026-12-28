/* legal -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it was inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/legal.js?v=BUILD. */

/* THE FIRST CARD OF THE TAB -- "Combine these into single card (NOTICES ISSUED 1,485 / TOTAL DEMANDED 1,298,367,000 / FINES CHARGED
   103,548,000 late-payment penalties)" (the owner, 24 Nov 2026; Part 149). The three figures the register's own rows add up to
   (notices, what they demanded, the fines in them), one card, a line each: it had been three tiles of its own. */
function lgIssuedCard_(d){
  var line = function(label, val, cls, sub){
    return '<div class="m"><span class="ml">' + esc(label) + '</span><span class="mv' + (cls ? ' ' + cls : '') + '">' + val + '</span>'
      + (sub ? '<span class="ms">' + esc(sub) + '</span>' : '') + '</div>';
  };
  return '<div class="kpi multi" id="lgIssued">'
    + line('Notices issued', money(d.count))
    + line('Total demanded', money(d.demanded), 'bad')
    + line('Fines charged', money(d.fines), 'warnc', 'late-payment penalties')
    + '</div>';
}

VIEWS.legal = function(){
  // A fresh open of the tab (go() cleared S.args): whatever the week arrows remembered belongs to the screen before
  // it, and the card below is drawn on this week. A QUIET REFRESH of a remembered screen keeps S.args.lgWeek, so it
  // keeps the answers and the card stays on the week the reader chose (lgWeekKept_; the second reader of #775).
  lgWeekReset_();                                  // the arrows start afresh with the screen, unless a chosen week is being kept (Part 131, 133)
  return srv('demandNotices', { device: hcDevice_() }).then(function(d){
    var br = d.brand || {};
    var tick = function(ok){ return ok ? '✓' : '✗'; };
    var lk = function(id, label, val){
      return ' <a href="#" id="'+id+'" data-val="'+esc(val||'')+'">'+label+'</a>';
    };
    HEAD = '<div class="kpis">' + lgIssuedCard_(d)
      /* THE QUESTION THE REGISTER EXISTS TO ANSWER: does serving a notice bring money back?
         TWO READINGS, TWO CARDS, KEPT APART -- "all i needed is 1. recovery to have difference
         of arrears at notice and current and rec% and 2. recovered amount since notices":
         RECOVERY is the arrears drop (at notice − current) with its Rec % in front, over what
         the letters chased; RECOVERED is what the customers PAID since the letters (the
         ledger, db/RUN-ME-041), the reading the dashboard card and the slide carry. */
      + kpi('Urejeshaji / Recovery',
            (d.recoveryPct != null ? pct(d.recoveryPct) + ' · ' : '') + money(d.recovery),
            'madeni wakati wa notisi − sasa / arrears at notice − current'
              + (d.owed > 0 ? ' · ya / of TZS ' + money(d.owed) : '')
              + ' · ' + money(d.cleared) + ' wamemaliza / cleared' + (d.asOf ? ' · deki ya ' + esc(d.asOf) : ''),
            d.recovery > 0 ? 'good' : '')
      + (d.paymentsOn ? kpi('Imerejeshwa tangu notisi / Recovered since notice', money(d.paidSince),
            'malipo yaliyopokelewa baada ya notisi / payments received after the notice'
            + (d.paymentsKept ? ' · yamehifadhiwa daima / kept for good' : ''), d.paidSince > 0 ? 'good' : '') : '')
      /* RECOVERED LEO AND THIS WEEK -- "add recovered leo and recovered weekly cards at demand
         notice pannel, clickable to show list of the recoveries as the dashboard recovries are
         clickable". The dashboard legal card's own reading (payments recorded against notices,
         once per customer), with its Rec % in front; a tap opens the customers and payments
         behind the figure (legalRecoveriesDrawer_, wired below with the tab). */
      + (function(){ var lg = d.legal || {};
          var sub = function(n){ return lg.on === false ? (lg.note || 'db/RUN-ME-041 haijaendeshwa / not run yet')
            : n + ' · bofya kuona orodha / tap for the list'; };
          return kpi('Imerejeshwa leo / Recovered today', (lg.tPct != null ? pct(lg.tPct) + ' · ' : '') + money(lg.tRecovered || 0),
              sub('leo ' + esc(lg.today || '') + ' · ' + money(lg.customers || 0) + ' wenye notisi / noticed'), (lg.tRecovered || 0) > 0 ? 'good' : '', 'lgRecT')
            /* THE WEEK'S CARD CARRIES ITS OWN ARROWS -- "Legal recovery weekly report at the top right card should
               have foward and backward arrows so that we get last week(s) reports". Drawn by lgWeekCard_ (the
               core page) from the same reading every arrow press draws it from, between two markers so the
               copy inside HEAD can be replaced when the reader moves to another week. */
            + '<!--lgw-->' + lgWeekCard_((typeof lgWeekKept_ === 'function' && lgWeekKept_()) || lg) + '<!--/lgw-->'; })()
      + '</div>'
      + (d.paymentsOn ? '' : '<div class="note">⚠ Malipo baada ya notisi hayajasomwa bado: endesha db/RUN-ME-040, kisha RUN-ME-041a na 041b, kwenye SQL editor.'
          + ' / Payments made after a notice are not read yet: run db/RUN-ME-040, then RUN-ME-041a and 041b, in the SQL editor.'
          + ' Until then only Recovery (how far the arrears fell) shows.</div>')
      /* RUN-ME-040's reading is live off a book that is pruned to two weeks -- "remember
         received autodeletes so i dont know how we'll forever record notice recoverey" -- so a
         payment it showed last month reads as nothing this month, and it matches by a REF NO
         the book does not carry. RUN-ME-041 records each payment for good and matches by the
         customer's phone; until it is run, the tab says so rather than show a smaller figure
         as if it were the truth. */
      + (d.paymentsOn && d.paymentsKept === false ? '<div class="note">⚠ Malipo yanasomwa moja kwa moja kutoka kitabu cha wiki mbili, hayahifadhiwi bado wala hayatafutwi kwa simu: endesha db/RUN-ME-041a kisha 041b.'
          + ' / Payments are read live off the two-week book and are NOT kept yet, nor matched by phone: run db/RUN-ME-041a then 041b in the SQL editor.</div>' : '')
      + '<div class="note">Faini huanza wiki <b>2</b> baada ya rejesho la kwanza kukosekana · '
      + 'mikopo ya 2024 na kabla <b>2%</b>, baadaye <b>5%</b> kwa kila rejesho lililochelewa.'
      + ' / The fine starts two weeks after the first missed installment; 2% for loans disbursed'
      + ' in 2024 or earlier, 5% after that.</div>'
      /* THE NUMBER ON YOUR LETTERS -- "Legal phone is not from what i set but their login
         phone" / "the one used at current login". It is the printing officer's own: the HOPE
         Calls registration on the handset this is open on first, else the one under their
         code's name. Said per person WITH ITS SOURCE, so a lawyer printing from a computer that
         has never opened HOPE Calls, or registered under another name, finds out here. */
      + (br.mine
          ? '<div class="note">Simu yako kwenye barua / Your number on letters: <b>' + esc(br.mine) + '</b> ('
            + (br.mineFrom === 'device' ? 'HOPE Calls kwenye simu hii / on this handset' : 'HOPE Calls, kwa jina / by name')
            + (br.mineName ? ': ' + esc(br.mineName) : '') + ').</div>'
          : '<div class="note">⚠ Hakuna namba yako: simu hii haina usajili wa HOPE Calls, na hakuna usajili kwa jina <b>' + esc(br.me || '') + '</b>.'
            + ' Fungua mfumo kutoka simu uliyosajili HOPE Calls, au jisajili HOPE Calls kwa msimbo wako; hadi hapo barua zitaonyesha ' + esc(br.phone || '') + '.'
            + ' / No number of yours on file: this device has no HOPE Calls registration, and none is under the name <b>' + esc(br.me || '') + '</b>.'
            + ' Open the system from the phone you registered HOPE Calls on, or register HOPE Calls with your access code; until then letters show ' + esc(br.phone || '') + '.</div>')
      /* THE LETTERHEAD, SAID ON THE SCREEN. The letter prints the logo, the stamp twice and
         the signature from Settings, and one printed without its stamp is printed again in
         front of a customer. Everyone sees which are in place; an admin sets each from here. */
      + '<div class="note">Barua / Letter: nembo / logo ' + tick(br.logo) + ' · muhuri / stamp ' + tick(br.stamp)
      + ' · sahihi / signature ' + tick(br.sign)
      + ' · anayesaini / signs <b>' + esc(br.signatory || '') + '</b>, ' + esc(br.title || '')
      + ' · simu ikiwa afisa hana yake / phone when the officer has none: ' + esc(br.phone || '')
      + (S.me.role === 'ADMIN' ? ' —' + lk('lgLogo', 'weka nembo / set logo') + ' ·' + lk('lgStamp', 'muhuri / stamp')
          + ' ·' + lk('lgSign', 'sahihi / signature') + ' ·' + lk('lgWho', 'anayesaini / signatory', br.signatory)
          + ' ·' + lk('lgTitle', 'cheo / title', br.title) + ' ·' + lk('lgPhone', 'simu / phone', br.phone) : '')
      + '</div>'
      /* "haina muhuri wa kampuni": the letter prints whatever Settings hold, and a missing
         stamp is a ✗ in the line above that nobody reads. Said in its own line, by name. */
      + (br.logo && br.stamp && br.sign ? '' : '<div class="note">⚠ Barua itatoka BILA '
          + [br.logo ? '' : 'nembo / logo', br.stamp ? '' : 'muhuri wa kampuni / company stamp', br.sign ? '' : 'sahihi / signature'].filter(Boolean).join(', ')
          + '. Admin: weka kupitia viungo hapo juu. / The letter prints WITHOUT it until an admin sets it through the links above.</div>')
      + bar('<button class="btn sm" id="newNotice">+ Notisi mpya / New demand notice</button>'
        + '<span style="font-size:12px;color:var(--mut)">Bofya mstari kuona maelezo ya notisi na kupakua PDF yake. / Tap a row for the notice\'s details and to download its PDF.</span>');
    S.rows = d.rows;
    S.cols = [col('notice_id','Kumb.Na. / Ref'), col('notice_date','Notice date','date'),
      col('ref','REF#'), col('full_name','Customer'), col('branch','Branch'), col('team','Team'),
      {key:'contact', label:'Contact', kind:'tel'}, col('notice_days','Days','num'),
      col('paid_count','Paid','num'),
      // "At notice" rather than "Arrears": the point of the next columns is that this one is a
      // figure from the PAST, and a heading that does not say so invites somebody to read it
      // as what the customer owes today.
      col('arrears_at_notice','At notice','money'),
      col('arrears_now','Current','money'),
      // RECOVERY: at notice − current, and its Rec % -- the arrears reading, nothing blended in.
      {key:'arrears_down', label:'Recovery (at notice − current)', kind:'money', cls:function(r){ return r.arrears_down > 0 ? 'good' : ''; }},
      {key:'rec_pct', label:'Rec %', kind:'pct', from:['arrears_down','arrears_at_notice']},
      /* RECOVERED SINCE NOTICE: the payments book from the notice date forward -- how much, how
         many, the last one. A dash across the column means the function is not there yet
         (the note above). */
      {key:'paid_since', label:'Recovered since notice', kind:'money', cls:function(r){ return r.paid_since > 0 ? 'good' : ''; }},
      col('paid_n','Payments','num'),
      // How many of them the book could only tie to this customer by PHONE (RUN-ME-041): the
      // ordinary case, since the book's REF NO is not the deck's REF#. A dash until it is run.
      col('paid_n_phone','By phone','num'), col('last_paid','Last paid','date'),
      {key:'notice_state', label:'Status', kind:'chip', chip:function(r){
        var k = String(r.notice_state||'');
        return k.indexOf('Cleared')>=0 ? 'ok' : k.indexOf('Paying')>=0 ? 'ok' : k.indexOf('Reducing')>=0 ? 'warn'
             : k.indexOf('No movement')>=0 ? 'bad' : 'mut'; }},
      {key:'fine', label:'Fine', kind:'money', cls:function(){ return 'bad'; }},
      col('principal_remaining','Principal left','money'),
      {key:'total_demand', label:'Total demand', kind:'money', cls:function(){ return 'bad'; }},
      col('issued_by','Issued by')];
    /* "demand retrival": a row is the letter it was printed from -- the same one again, off
       the register (db/RUN-ME-040), with the company's current images. */
    /* A ROW IS A NOTICE, AND A TAP OPENS IT -- "When demand row clicked, shouldnt open the doc
       but put show details pane and print as an option". Everything the register knows about
       the notice first; the print is a button on the pane, so a touch on a phone no longer
       fires the print dialog before anybody has read what they tapped. */
    ONROW = function(r){ lgDetails(r); };
    S.foot = 'Demanded: TZS '+money(d.demanded)+' · of which fines: TZS '+money(d.fines)
      + (d.paymentsOn ? ' · paid since notice: TZS '+money(d.paidSince) : '');
  });
};

function lgIssue(){
  drawer('<h3>Notisi mpya / New demand notice</h3>'
    + '<div class="sub">Tafuta mteja kwa REF#, jina au namba ya simu. / Find the customer by REF#, name or phone number.</div>'
    + '<div class="fld"><label>REF#, jina au simu / REF#, name or phone</label><input id="lgQ" placeholder="mf. 2205489976 · ASHA JUMA · 0714..."></div>'
    + '<div class="fld"><label>Tarehe ya notisi / Notice date</label><input id="lgDate" type="date" value="'+today()+'"></div>'
    + '<button class="btn w" id="lgLoad">Tafuta / Search</button>'
    + '<div id="lgHits"></div>'
    + '<div id="lgPrev"></div>');
  var preview = function(ref){
    srv('legalPreview', { ref:ref, noticeDate:$('#lgDate').value }).then(function(e){
      if (!e.found){ toast('Hakuna mdaiwa mwenye REF# hiyo. / No defaulter with that REF#.', true); return; }
      /* ALREADY SERVED TODAY. The register showed one customer served six times on one day:
         the officer pressed Issue again each time the print did not appear. The reprint is
         offered first. (A customer who owes still cannot be served again: see below. Served
         today and cleared the same day is the one case left where a second letter is possible,
         and there it is a decision.) */
      /* NO SECOND NOTICE WHILE THE LAST ONE IS NOT CLEARED -- "Avoid duplicate demand notices - one
         cant create a second when the last one is not yet cleared". The server decides (openNotice:
         the notice that stands in the way; null when the customer has none or has cleared); the
         screen says which, withholds the button and offers that notice's reprint instead. */
      var openN = e.openNotice || null, dup = openN ? [] : (e.servedToday || []);
      var old = (e.served || []).filter(function(s){ return !openN || s.id !== openN.id; }).filter(function(s){ return dup.indexOf(s) < 0; });
      var can = e.eligible && !openN;
      $('#lgPrev').innerHTML =
        (openN ? '<div class="note bad">⛔ Mdaiwa huyu ana notisi <b>'+esc(openN.noticeId)+'</b> ('+esc(openN.date)+') ambayo bado haijamalizika — huwezi kutoa nyingine.'
            + ' / This customer\'s last notice <b>'+esc(openN.noticeId)+'</b> ('+esc(openN.date)+') is not cleared yet — a second cannot be issued.'
            + ' <a href="#" id="lgReprint">Pakua ile / Download that one</a></div>' : '')
        + (dup.length ? '<div class="note">⚠ Ameshapewa notisi leo: <b>'+esc(dup.map(function(s){ return s.noticeId; }).join(', '))+'</b>.'
            + ' Pakua ile ile badala ya kutoa nyingine. / Already served today — download that one rather than issue another.'
            + ' <a href="#" id="lgReprint">Pakua tena / Download again</a></div>' : '')
        + (old.length ? '<div class="sub">Notisi za awali / Earlier notices: '+esc(old.map(function(s){ return s.noticeId+' ('+s.date+')'; }).join(', '))+'</div>' : '')
        + '<div class="facts"><div class="frow"><span>Customer</span><b>'+esc(e.full_name||'')+'</b></div>'
        + '<div class="frow"><span>Team</span><span>'+esc(e.team||'')+'</span></div>'
        + '<div class="frow"><span>Simu / Phone</span><span>'+esc(e.contact||'—')+'</span></div>'
        + '<div class="frow"><span>Disbursed → expiry</span><span>'
          + esc(String(e.disb_date||'—').slice(0,10))+' → '+esc(String(e.expire_date||'—').slice(0,10))+'</span></div>'
        /* THE DC, AND WHETHER IT ALLOWS A LETTER -- "a demand notice cant be generated for an
           expected/defaulter not from 2 DC and above". The server (legalPreview) decides; the
           screen says it and withholds the button below LEGAL_MIN_DC. At D.S 11-12 the rule is not
           theirs ("there cant be two there"): the server says so (dcWaived) and the screen says why
           the button is there at DC 1. */
        + '<div class="frow"><span>DC (marejesho yaliyokosekana / missed)</span><b class="'+(e.eligible ? 'good' : 'bad')+'">'
          + esc(String(e.dc == null ? '—' : e.dc))+'</b></div></div>'
        + (e.eligible ? '' : '<div class="note bad">⛔ Notisi hutolewa kwa mdaiwa wa DC <b>'+esc(String(e.minDc))+'</b> na zaidi tu; huyu ana DC <b>'+esc(String(e.dc))+'</b>.'
            + ' / A demand notice is issued only to a customer at <b>'+esc(String(e.minDc))+'</b> DC and above — this one is at <b>'+esc(String(e.dc))+'</b>.</div>')
        + (e.dcWaived ? '<div class="note">✔ DS 11-12: sheria ya DC <b>'+esc(String(e.minDc))+'</b> haitumiki hapa — awamu moja tu inaweza kukosekana.'
            + ' / D.S 11-12: the <b>'+esc(String(e.minDc))+'</b> DC rule does not apply — only one installment can be missing.</div>' : '')
        + '<div class="kpis sm">'
        + kpi('DS (default summary)', esc(e.ds || '—'))
        + kpi('Wiki za faini / Weeks late', (e.weeks||0)+' ('+e.ratePct+'%)')
        + kpi('Faini / Fine', money(e.fine), null, e.fine?'bad':'good')
        + kpi('Deni la msingi', money(e.principalRemaining))
        + kpi('Jumla ya madai / Total demand', money(e.totalDemand), null, 'bad')
        + '</div>'
        + '<div class="fld"><label>Siku za notisi / Notice days</label><input id="lgDays" type="number" min="1" value="7"></div>'
        + '<div class="fld"><label>Mdhamini / Guarantor</label><input id="lgG" value="'+esc(e.guarantor||'')+'"></div>'
        + '<div class="fld"><label>Simu ya mdhamini / Guarantor phone</label><input id="lgGC" value="'+esc(e.guarantor_contact||'')+'"></div>'
        // No button below the DC: the letter cannot be generated, and the note above says why.
        /* "Button on demands notices must be download not print": the letter is made into a PDF
           file on this device (noticePdf_) and saved -- in the app to Downloads, in a browser as
           a download -- named after the customer. No print dialog anywhere. */
        + (can ? '<button class="btn w" id="lgGo">Toa notisi &amp; pakua PDF / Issue &amp; download PDF</button>'
        + '<div class="sub">Faili huitwa jina la mteja na kuhifadhiwa Downloads. / The file is named after the customer and saved to Downloads.</div>' : '');
      if (openN || dup.length) $('#lgReprint').onclick = function(ev){ ev.preventDefault(); lgDownload((openN || dup[0]).id); };
      if (can) $('#lgGo').onclick = function(){
        /* One press is one request: the register showed one customer served six times on one day,
           the officer pressing Issue again each time the print did not appear. The button is off
           from the press until the server has answered (it stays off for a notice that was
           issued; a refusal or a failed call turns it on again). */
        var go = $('#lgGo'); if (go.disabled) return; go.disabled = true;
        srv('addDemandNotice', { ref:e.ref, noticeDate:$('#lgDate').value, noticeDays:$('#lgDays').value,
          guarantorName:$('#lgG').value.trim(), guarantorContact:$('#lgGC').value.trim(), device: hcDevice_() })
          .then(function(r){
            toast('Notisi '+r.noticeId+' imetolewa. Inatengeneza PDF\u2026 / Issued. Making the PDF\u2026');
            noticePdf_(r.html);
            closeDrawer(); render();
          })
          .catch(function(err){ go.disabled = false; toast(String(err.message||err), true); });
      };
    }).catch(function(err){ toast(String(err.message||err), true); });
  };
  var search = function(){
    var q = $('#lgQ').value.trim();
    if (q.length < 3){ toast('Andika angalau herufi 3. / Type at least 3 characters.', true); return; }
    $('#lgPrev').innerHTML = ''; $('#lgHits').innerHTML = '';
    srv('legalFind', { q:q }).then(function(f){
      if (!f.rows.length){
        if (/^\d{6,}$/.test(q)) return preview(q);
        $('#lgHits').innerHTML = '<div class="note">Hakuna mdaiwa anayelingana. / No defaulter matches that — check the spelling, or whether their deck has been uploaded.</div>';
        return;
      }
      if (f.rows.length === 1) return preview(f.rows[0].ref);
      $('#lgHits').innerHTML = '<div class="sub">Chagua mteja / Pick the customer'
        + (f.capped ? ' (orodha imekatwa — andika zaidi / list cut short — type more)' : '') + '</div><div class="facts">'
        + f.rows.map(function(r, i){
          // The DC on every line, red where the rule (decided on the server, r.eligible: it waives itself at D.S 11-12) says no, so the officer sees who cannot be served before a tap.
          var low = !r.eligible;
          return '<div class="frow lgHit" data-i="'+i+'" style="cursor:pointer"><span><b>'+esc(r.name)+'</b><br>'
            + '<small>'+esc(r.ref)+(r.dn ? dnMark_() : '')+(r.x18 ? x18Mark_() : '')+' · '+esc(r.contact||'—')+' · '+esc(r.team)
            + ' · <b class="'+(low ? 'bad' : 'good')+'">DC '+esc(String(r.dc == null ? '—' : r.dc))+'</b></small></span><span>'+money(r.arrears)+'</span></div>';
        }).join('') + '</div>';
      Array.prototype.forEach.call(document.querySelectorAll('.lgHit'), function(el){
        el.onclick = function(){ $('#lgHits').innerHTML = ''; preview(f.rows[+el.getAttribute('data-i')].ref); };
      });
    }).catch(function(err){ toast(String(err.message||err), true); });
  };
  $('#lgLoad').onclick = search;
  $('#lgQ').onkeydown = function(ev){ if (ev.key === 'Enter') search(); };
}

/* "demand retrival": the SAME letter again, off the register row (db/RUN-ME-040), with the
   company's current images -- as a PDF file, never a print dialog. */
function lgDownload(id){
  return srv('demandNoticePrint', { id: id, device: hcDevice_() }).then(function(p){
    if (p.rebuilt) toast('Notisi ya zamani: barua imejengwa upya kutoka deki ya sasa. / Issued before letters were kept: rebuilt from today\'s deck.');
    return noticePdf_(p.html);
  }).catch(function(err){ toast(String(err.message||err), true); });
}

/* =====================================================================================
   THE LETTER AS A FILE -- "Button on demands notices must be download not print".

   The letter is ONE definition (demandNoticeHtml, portal-core.js): the HTML the legal officer
   has tuned to exactly two pages. A PDF of it is made HERE, on the device, from that same HTML:
   the letter is laid out in a hidden frame at its print width, each of its two pages is drawn to
   a bitmap (html2canvas) and placed on an A4 sheet inside the letter's own margins (jsPDF), and
   the file -- named after the customer, as the print dialog named it -- goes through download():
   into Downloads inside the HOPE Calls app, as a download in a browser. No print dialog, so a
   phone and a computer get the same file.

   The two libraries (about 550 KB together) are fetched from cdnjs the FIRST time a letter is
   downloaded in a session, the way the upload page fetches its spreadsheet reader -- never at
   portal open, never by anybody who does not press the button. No connection: said plainly.

   The first page is fitted the way the print fit (hopeFit) fits it: measured, and scaled down
   just enough to sit within the sheet, so the costs table never leaves page one. An image the
   browser could not read (a logo or stamp on a host that refuses cross-site reads) is left out
   and NAMED in the toast rather than silently missing from a letter with the company's name on
   it. The pages are pictures at twice screen resolution: crisp on paper, not searchable text.

   THE SERVING DATE IS REAL TEXT -- "can it be editable text not as picture? sometimes legal officer need to extend serving
   date at customer encounter by their own but i dont allow that inn the system since they could cheat uncollected ammounts at
   notice: remember not to change absolutely anything in the pdf view and content" (28 Dec 2026). The date at the head of page one
   is left out of page one's picture and written over it as ordinary text, at the same place, size and colour, so that a PDF
   editor can change it on the officer's own copy of the file. NOTHING IN THE SYSTEM CHANGES: the portal has no way to change a
   notice's date, the notice keeps the date it was issued with, and nothing new is asked of the server. Only the date: every
   amount, name and sentence is part of the picture, as it was. The face: the computer's own Verdana (the letter's face) by name
   where there is one, else the PDF reader's standard Helvetica Bold, which every reader has and every editor edits -- a phone has
   no Verdana, and no font file travels inside the letter. If the date cannot be told apart, the letter is made as it was before
   and the officer is told. */
var PDF_LIBS = {
  html2canvas: 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
  jspdf: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
};
var PDF_MM = { w: 210, h: 297, top: 15, side: 18, bottom: 18, firstMax: 243 };   // A4 and the letter's own @page margins; hopeFit's limit
function pdfLib_(key, test){
  if (test()) return Promise.resolve();
  return new Promise(function(res, rej){
    var sc = document.createElement('script');
    sc.src = PDF_LIBS[key]; sc.async = true;
    sc.onload = function(){ test() ? res() : rej(new Error(key)); };
    sc.onerror = function(){ if (sc.parentNode) sc.parentNode.removeChild(sc); rej(new Error(key)); };
    document.head.appendChild(sc);
  });
}
function pdfLibs_(){
  return Promise.all([
    pdfLib_('html2canvas', function(){ return typeof window.html2canvas === 'function'; }),
    pdfLib_('jspdf', function(){ return !!(window.jspdf && window.jspdf.jsPDF); })
  ]).catch(function(){
    throw new Error('Vifaa vya PDF havikupakia (cdnjs). Angalia mtandao kisha jaribu tena. / The PDF tools did not load (cdnjs). Check the connection and try again.');
  });
}
if (typeof words_ === 'function') words_({
  'The date could not be made editable text; the letter came out as before.': 'Tarehe haikuweza kufanywa maandishi ya kuhaririwa; barua imetoka kama kawaida.'
});
var NOTICE_DATE_RE = /^\d{1,2}\/\d{1,2}\/\d{4}$/;
var noticeDrawn_ = Promise.resolve();   // one letter is drawn at a time: the date's catch sits on the canvas every drawing uses
/* The drawing library writes each word of a page with fillText on its canvas. While page one is drawn, the words of the date
   (and only those, inside the date's own box) are noted instead of drawn. */
function noticeCatch_(win){
  var proto = win.CanvasRenderingContext2D.prototype, draw = proto.fillText;
  var got = { date: '', box: null, pieces: [] };
  got.onclone = function(doc, el){
    var d = el && el.querySelector('.header strong:last-of-type'), word = d ? d.textContent.trim() : '';
    if (!NOTICE_DATE_RE.test(word)) return;
    var r = d.getBoundingClientRect(), o = el.getBoundingClientRect();
    got.date = word;
    got.box = { x0: (r.left - o.left) * 2 - 4, y0: (r.top - o.top) * 2 - 4, x1: (r.right - o.left) * 2 + 4, y1: (r.bottom - o.top) * 2 + 4 };
  };
  proto.fillText = function(text, x, y){
    var s = String(text).trim(), b = got.box, size;
    if (b && s && got.date.indexOf(s) >= 0 && this.textBaseline === 'alphabetic' && /verdana/i.test(this.font) && (size = /(\d+(?:\.\d+)?)px/.exec(this.font))) {
      var m = this.getTransform(), X = m.a * x + m.c * y + m.e, Y = m.b * x + m.d * y + m.f;
      if (X >= b.x0 && X <= b.x1 && Y >= b.y0 && Y <= b.y1) {
        got.pieces.push({ s: s, x: X, y: Y, end: X + this.measureText(s).width * m.a, size: Number(size[1]) * m.a, colour: String(this.fillStyle) });
        return;
      }
    }
    return draw.apply(this, arguments);
  };
  got.stop = function(){ proto.fillText = draw; };
  return got;
}
/* The two pages as pictures (c1, c2); with catchDate, page one without its date and where the date stood (r.date). */
function noticePictures_(x, catchDate){
  var win = x.f.contentWindow.html2canvas ? x.f.contentWindow : window, h2c = win.html2canvas;
  var opts = { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false, windowWidth: 900 };
  var whole = function(){ return h2c(x.fp, opts).then(function(c){ return { c1: c, date: null }; }); };
  var first = whole;
  if (catchDate) first = function(){
    var got = noticeCatch_(win);
    var o = { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false, windowWidth: 900, onclone: got.onclone };
    return h2c(x.fp, o).then(function(c){ got.stop(); return c; }, function(e){ got.stop(); throw e; }).then(function(c){
      var p = got.pieces.sort(function(a, b){ return a.x - b.x; });
      if (!p.length || p.map(function(q){ return q.s; }).join('') !== got.date) return whole();   // not told apart: drawn whole, as before
      return { c1: c, date: { s: got.date, x: p[0].x, y: p[0].y, end: p[p.length - 1].end, size: p[0].size, colour: p[0].colour } };
    });
  };
  return first().then(function(r){ return h2c(x.p2, opts).then(function(c2){ r.c2 = c2; return r; }); });
}
/* Where a page's picture sits on the A4 sheet, in mm: inside the letter's own margins, the first page fitted as a scale. */
function noticePlace_(canvas, maxH){
  var wmm = PDF_MM.w - 2 * PDF_MM.side, hmm = canvas.height * wmm / canvas.width;
  if (hmm > maxH) { var s = maxH / hmm; hmm = maxH; wmm = wmm * s; }   // the first page's own fit, as a scale
  return { x: PDF_MM.side, y: PDF_MM.top, w: wmm, h: hmm };
}
/* The face the date is written in: the computer's own Verdana by name where it has a real one, else Helvetica Bold. A device that
   has no Verdana draws "Verdana, sans-serif" exactly as "sans-serif" (Android points the name at its own sans). */
function noticeFace_(date){
  var c = document.createElement('canvas').getContext('2d');
  var wide = function(font, s){ c.font = font; return c.measureText(s).width; };
  var probe = 'mmmwwwlli0123456789/';
  if (Math.abs(wide('bold 200px Verdana, sans-serif', probe) - wide('bold 200px sans-serif', probe)) <= 1) {
    var n = date.replace(/\//g, '').length;
    return { font: '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>', descriptor: '',
             natural: (n * 556 + (date.length - n) * 278) / 1000 };     // the reader's own widths: a digit 556, a slash 278
  }
  var widths = [], natural = 0, i;
  for (i = 32; i <= 126; i++) widths.push(Math.round(wide('bold 1000px Verdana', String.fromCharCode(i))));
  for (i = 0; i < date.length; i++) natural += widths[date.charCodeAt(i) - 32] / 1000;
  return { font: '<< /Type /Font /Subtype /TrueType /BaseFont /Verdana-Bold /Encoding /WinAnsiEncoding /FirstChar 32 /LastChar 126 /Widths [' + widths.join(' ') + '] /FontDescriptor ',
           descriptor: '<< /Type /FontDescriptor /FontName /Verdana-Bold /Flags 32 /FontBBox [-73 -210 1707 1006] /ItalicAngle 0 /Ascent 1006 /Descent -210 /CapHeight 727 /StemV 160 /FontWeight 700 >>',
           natural: natural };
}
function noticeText_(s){   // a PDF text string: plain ASCII in brackets, anything else as UTF-16 with its mark
  if (/^[\x20-\x7e]*$/.test(s)) return '(' + s.replace(/[\\()]/g, '\\$&') + ')';
  var h = 'FEFF';
  for (var i = 0; i < s.length; i++) h += ('000' + s.charCodeAt(i).toString(16).toUpperCase()).slice(-4);
  return '<' + h + '>';
}
function noticeRgb_(css){
  var m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(css);
  if (m) return [1, 2, 3].map(function(i){ return parseInt(m[i], 16) / 255; });
  m = /rgba?\((\d+)\D+(\d+)\D+(\d+)/.exec(css);
  return m ? [1, 2, 3].map(function(i){ return Number(m[i]) / 255; }) : [0, 0, 0];
}
/* The file with the date as text: the two pictures placed as before, and one line of text over page one. Written here rather than
   by jsPDF, which cannot name the computer's own Verdana without carrying it. */
function noticeFile_(title, r){
  var k = 72 / 25.4, H = 841.89, innerH = PDF_MM.h - PDF_MM.top - PDF_MM.bottom;
  var sheets = [[r.c1, noticePlace_(r.c1, Math.min(PDF_MM.firstMax, innerH))], [r.c2, noticePlace_(r.c2, innerH)]];
  var d = r.date, face = noticeFace_(d.s), mm = sheets[0][1].w / r.c1.width, size = d.size * mm * k;
  var out = [], len = 0, at = [];
  var put = function(x){
    if (typeof x === 'string') { var u = new Uint8Array(x.length); for (var i = 0; i < x.length; i++) u[i] = x.charCodeAt(i) & 255; x = u; }
    out.push(x); len += x.length;
  };
  var obj = function(id, dict, stream){
    at[id] = len; put(id + ' 0 obj\n' + dict);
    if (stream !== undefined) { put('\nstream\n'); put(stream); put('\nendstream'); }
    put('\nendobj\n');
  };
  var n = function(v){ return String(Math.round(v * 10000) / 10000); };
  var next = 5, descId = face.descriptor ? next++ : 0;
  var ids = sheets.map(function(){ var a = { page: next, content: next + 1, image: next + 2 }; next += 3; return a; });
  put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Count 2 /Kids [' + ids[0].page + ' 0 R ' + ids[1].page + ' 0 R] >>');
  obj(3, '<< /Title ' + noticeText_(title) + ' /Producer (HOPE PMO) >>');
  obj(4, descId ? face.font + descId + ' 0 R >>' : face.font);
  if (descId) obj(descId, face.descriptor);
  sheets.forEach(function(s, i){
    var canvas = s[0], b = s[1], id = ids[i];
    var raw = atob(canvas.toDataURL('image/jpeg', 0.9).split(',')[1]), jpg = new Uint8Array(raw.length);
    for (var j = 0; j < raw.length; j++) jpg[j] = raw.charCodeAt(j);
    var x = b.x * k, w = b.w * k, h = b.h * k, y = H - b.y * k - h;
    var page = 'q\n' + n(w) + ' 0 0 ' + n(h) + ' ' + n(x) + ' ' + n(y) + ' cm\n/P Do\nQ\n';
    if (i === 0) page += 'BT\n/F ' + n(size) + ' Tf\n' + n(100 * (d.end - d.x) * mm * k / (face.natural * size)) + ' Tz\n' + noticeRgb_(d.colour).map(n).join(' ')
      + ' rg\n1 0 0 1 ' + n(x + d.x * mm * k) + ' ' + n(H - (b.y + d.y * mm) * k) + ' Tm\n(' + d.s + ') Tj\nET\n';
    obj(id.page, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 ' + H + '] /Resources << /XObject << /P ' + id.image + ' 0 R >>'
      + (i === 0 ? ' /Font << /F 4 0 R >>' : '') + ' >> /Contents ' + id.content + ' 0 R >>');
    obj(id.content, '<< /Length ' + page.length + ' >>', page);
    obj(id.image, '<< /Type /XObject /Subtype /Image /Width ' + canvas.width + ' /Height ' + canvas.height
      + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>', jpg);
  });
  var xref = len;
  put('xref\n0 ' + next + '\n0000000000 65535 f \n');
  for (var i = 1; i < next; i++) put(('0000000000' + at[i]).slice(-10) + ' 00000 n \n');
  put('trailer\n<< /Size ' + next + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
  return new Blob(out, { type: 'application/pdf' });
}
function noticePdf_(html){
  var tm = /<title>([^<]*)<\/title>/i.exec(html || '');
  var title = (tm ? tm[1].replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').trim() : '') || 'notisi';
  var name = title.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() + '.pdf';
  var f = document.createElement('iframe');
  f.setAttribute('aria-hidden', 'true');
  // Off screen but laid out: a hidden (display:none) frame has no sizes to measure.
  f.style.cssText = 'position:fixed;left:-10000px;top:0;width:900px;height:1400px;border:0;opacity:0;pointer-events:none';
  document.body.appendChild(f);
  var done = function(){ if (f.parentNode) f.parentNode.removeChild(f); };
  return pdfLibs_().then(function(){
    var doc = f.contentWindow.document;
    doc.open(); doc.write(html); doc.close();
    return new Promise(function(res){ if (doc.readyState === 'complete') res(); else f.contentWindow.addEventListener('load', res); });
  }).then(function(){
    var doc = f.contentWindow.document;
    // Every image in, or given up on -- a letter drawn before its stamp arrived has no stamp.
    var imgs = Array.prototype.slice.call(doc.images);
    return Promise.all(imgs.map(function(im){
      im.setAttribute('crossorigin', 'anonymous');            // ask for a readable copy; the server's answer decides
      if (im.complete) return null;
      return new Promise(function(res){ im.onload = res; im.onerror = res; setTimeout(res, 8000); });
    })).then(function(){ return doc; });
  }).then(function(doc){
    var missing = Array.prototype.filter.call(doc.images, function(im){ return !(im.complete && im.naturalWidth > 0); })
      .map(function(im){ return im.getAttribute('alt') || 'picha / image'; });
    var fp = doc.querySelector('.first-page');
    var brk = doc.querySelector('.page-break-before');
    if (!fp || !brk) throw new Error('Barua haina kurasa mbili zinazotambulika. / The letter\'s two pages could not be found.');
    // The print fit scales the first page with CSS; here the bitmap is scaled instead, so undo it.
    fp.style.zoom = ''; fp.style.transform = ''; fp.style.height = '';
    // Page two is everything after the break, gathered into one box so it can be drawn as one.
    var p2 = doc.createElement('div'); p2.className = 'second-page';
    var n = brk.nextSibling;
    while (n) { var nx = n.nextSibling; if (n.nodeType === 1 && n.tagName === 'SCRIPT') { n = nx; continue; } p2.appendChild(n); n = nx; }
    brk.parentNode.insertBefore(p2, brk.nextSibling);
    var x = { f: f, fp: fp, p2: p2 };
    var make = function(catchDate){ return noticePictures_(x, catchDate).then(function(r){ return { r: r, file: r.date ? noticeFile_(title, r) : null }; }); };
    // Anything wrong on the date's own way: the letter still comes, as the picture it was.
    var turn = noticeDrawn_.then(function(){ return make(true).catch(function(){ return make(false); }); });
    noticeDrawn_ = turn.then(function(){}, function(){});
    return turn.then(function(o){ o.missing = missing; return o; });
  }).then(function(o){
    var r = o.r;
    if (o.file) download(o.file, name);
    else {                                                   // the date stayed in the picture: the file as it was made before
      var JsPDF = window.jspdf.jsPDF;
      var pdf = new JsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
      var innerH = PDF_MM.h - PDF_MM.top - PDF_MM.bottom;
      var place = function(canvas, maxH){
        var b = noticePlace_(canvas, maxH);
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', b.x, b.y, b.w, b.h);
      };
      place(r.c1, Math.min(PDF_MM.firstMax, innerH));
      pdf.addPage();
      place(r.c2, innerH);
      pdf.setProperties({ title: title });
      download(pdf.output('blob'), name);
    }
    var say = [];
    if (o.missing.length) say.push('⚠ Barua imetoka bila: ' + o.missing.join(', ') + '. / The letter came out without: ' + o.missing.join(', ') + '.');
    if (!o.file) say.push('⚠ ' + t('The date could not be made editable text; the letter came out as before.'));
    if (say.length) toast(say.join(' '), true);
    done();
    return name;
  }).catch(function(e){ done(); toast(String(e && e.message || e), true); throw e; });
}

/* THE DETAILS PANE -- "When demand row clicked, shouldnt open the doc but put show details pane
   and print as an option". Everything the register row carries, read in two columns: the
   notice as served (reference, dates, days, the demand and its parts) and what has happened
   since (arrears now, paid since, payments and how they were matched, recovered, status).
   Download PDF is the button at the bottom. */
function lgDetails(r){
  var row = function(k, v, strong){
    return '<div class="frow"><span>'+k+'</span>'+(strong ? '<b>'+v+'</b>' : '<span>'+v+'</span>')+'</div>'; };
  /* A timestamp on ITS OWN DAY (East Africa), not the UTC day: a notice issued at 00:30 or
     one imported at "midnight" read as the evening before ("Issued by ... 2026-07-12" for a
     7/13 row). A bare date (2026-07-13) is untouched by the shift. */
  var d = function(v){
    if (!v) return '—';
    var t = Date.parse(String(v));
    return isFinite(t) && /T|\s\d{1,2}:/.test(String(v)) ? esc(new Date(t + 3*3600*1000).toISOString().slice(0,10)) : esc(String(v).slice(0,10));
  };
  var m = function(v){ return v == null ? '—' : money(v); };
  var paidLine = r.paid_since == null ? '— (RUN-ME-041)'
    : money(r.paid_since)
      + (r.paid_n != null ? ' · malipo / payments ' + r.paid_n : '')
      + (r.paid_n_phone != null ? ' (kwa simu / by phone ' + r.paid_n_phone + ')' : '')
      + (r.last_paid ? ' · mwisho / last ' + d(r.last_paid) : '');
  drawer('<h3>'+esc(r.notice_id||'')+'</h3>'
    + '<div class="sub">'+esc(r.full_name||'')+' · REF# '+esc(r.ref||'')+' · '+esc(r.team||'')+(r.branch ? ' ('+esc(r.branch)+')' : '')+'</div>'
    + '<div class="facts">'
    + row('Simu / Contact', esc(r.contact||'—'))
    + row('Tarehe ya notisi / Notice date', d(r.notice_date) + ' · siku / days ' + esc(r.notice_days == null ? '—' : r.notice_days))
    /* DS (DEFAULT SUMMARY): the deck's own "paid of target" for this customer today, in place of
       the paid-of-12 count -- "Replace Marejesho / Paid (of 12) with DS (default summary)". */
    + row('DS (default summary)', esc(r.ds || '—'))
    + row('Faini / Fine', m(r.fine))
    + row('Deni la msingi / Principal left', m(r.principal_remaining))
    + row('Jumla ya madai / Total demand', m(r.total_demand), true)
    + row('Deni wakati wa notisi / At notice', m(r.arrears_at_notice))
    + row('Deni sasa / Current', m(r.arrears_now))
    + row('Limepungua / Arrears down', m(r.arrears_down))
    + row('Kimelipwa tangu notisi / Paid since', paidLine)
    + row('Urejeshaji / Recovery (at notice − current)', m(r.arrears_down) + (r.rec_pct != null ? ' · ' + pct(r.rec_pct) : ''), true)
    + row('Hali / Status', esc(r.notice_state||'—'))
    + row('Imetolewa na / Issued by', esc(r.issued_by||'—') + (r.created_at ? ' · ' + d(r.created_at) : ''))
    + row('Barua / Letter', r.letter_kept ? 'imehifadhiwa na rejista / kept with the register' : 'ya zamani — itajengwa upya kutoka deki ya sasa / old — rebuilt from today\'s deck')
    + '</div>'
    + '<button class="btn w" id="lgDoPrint">Pakua PDF / Download PDF</button>'
    + '<div class="sub">Faili huitwa jina la mteja na kuhifadhiwa Downloads. / The file is named after the customer and saved to Downloads.</div>');
  $('#lgDoPrint').onclick = function(){ var b = $('#lgDoPrint'); b.disabled = true; lgDownload(r.id).then(function(){ b.disabled = false; }, function(){ b.disabled = false; }); };
}
