/* writeoff -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it would be inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/writeoff.js?v=BUILD. */

/* THE WRITE-OFF TAB (handbook Part 175) -- "I need a nav to list all defaulters who have their chronic date column more than last 18 months so that in the normal
   defaulter customer cards - people can choose/tick and add custom comments to - so as to collect report of writing off defaulters from there. Also one can add
   attachment. Options by checkbox (1-2 goes to direct writoff list report, the rest if a customer has 3+ tick checkbock goes to direct list report) ... report of such
   customers and analysis is at our WriteOff Navigation panel." (the owner, 29 Nov 2026)

   Three things live here:
     * the TAB: every customer on the latest current defaulters deck whose chronic date is more than eighteen months old, with the cases laid over them; seven cards that are
       also the list's filters (the Confirmed one, added with part 2, among them); the DIRECT WRITE-OFF LIST as a report of its own (Excel, JPG, CSV) and the analysis (by reason, by team) under the list;
     * the AUDIT'S BLOCK ON THE NORMAL DEFAULTER CARD (woCard_, called from openFollowup in the core page for a person who holds the tab): where the customer stands against the direct list, what was
       confirmed and what that leaves out of the totals. The checklist itself (the seven boxes, the comment, the papers) is public/mod/extra.js, drawn for EVERYBODY under the staff's
       words (handbook Part 177): this module is fetched by the people who hold the tab and nobody else, and no rule of the direct list is worked out on the page: the server answers it;
     * (Part 176) the ADMIN'S CONFIRMATION: a card for what is confirmed and what it leaves out of the teams' totals, a board of the confirmed ones by team, and on the defaulter card the
       Confirm and Take-back buttons for the admin only (the server decides who may: `canConfirm`). What leaves a total, and how, is the server's (api/_lib/adjustments.js).
   Nothing here decides who is a candidate or who is on the direct list for a row it drew from the server. Everything a person typed is drawn as TEXT. ES5 on purpose (the
   Android app's older web views read this file). */

var WO = { d: null, card: null };
var WO_NOTE_ = 'font-size:12px;color:var(--mut)';             // the card's small print: .fldnote has no rule of its own outside a form field
var WO_SHOWS_ = {
  cand:   { label: 'Zaidi ya miezi 18 / Over 18 months',                       keep: function(r){ return r.candidate; } },
  none:   { label: 'Hawajaangaliwa / Not looked at yet',                        keep: function(r){ return r.candidate && !r.marked; } },
  watch:  { label: 'Wamewekewa alama, bado / Marked, not yet on the direct list', keep: function(r){ return r.onFile && r.marked && !r.direct; } },
  direct: { label: 'Orodha ya moja kwa moja / Direct write-off list',           keep: function(r){ return r.onFile && r.direct; } },
  conf:   { label: 'Zimethibitishwa / Confirmed write-offs',                       keep: function(r){ return r.confirmed; } },
  gone:   { label: 'Wameondoka kwenye faili / Left the file',                    keep: function(r){ return !r.onFile; } },
  all:    { label: 'Wote / All',                                                 keep: function(r){ return true; } }
};
/** The reasons as the server sent them ({ n, sw, en }), by number. */
function woReason_(n){
  var list = (WO.d && WO.d.reasons) || [];
  for (var i = 0; i < list.length; i++) if (list[i].n === n) return list[i];
  return { n: n, sw: String(n), en: String(n) };
}
function woReasonText_(n){ var r = woReason_(n); return r.sw + ' / ' + r.en; }
function woReasonsText_(list){ return (list || []).map(woReasonText_).join('; '); }
function woSum_(rows, f){ var s = 0; for (var i = 0; i < rows.length; i++) s += Number(rows[i][f]) || 0; return s; }

/** One row of the list, with the words the table and its exports print. A copy: what the server sent is not written to. */
function woRow_(r){
  var o = {}, k;
  for (k in r) if (Object.prototype.hasOwnProperty.call(r, k)) o[k] = r[k];
  o.rs = (r.reasons || []).join(', ');
  o.reasonsText = woReasonsText_(r.reasons);
  o.directTxt = r.onFile && r.direct ? 'NDIO / YES' : '';
  o.confirmedDay = r.confirmed_at ? String(r.confirmed_at).slice(0, 10) : '';
  o.stateTxt = !r.onFile ? 'Ameondoka kwenye faili / Left the file' : r.confirmed ? 'Imethibitishwa / Confirmed' : !r.candidate ? 'Chini ya miezi 18 / Under 18 months' : r.direct ? 'Moja kwa moja / Direct' : r.marked ? 'Imewekewa alama / Marked' : 'Haijaangaliwa / Not looked at';
  return o;
}

/* THE CARDS ARE THE LIST'S FILTERS (the Makato ya PMO tab's own idea): a tap on a card narrows the list below to the customers behind its figure. */
function woCardTile_(key, on, label, value, sub, cls){
  return kpi(label, value, sub, cls).replace('<div class="kpi">',
    '<div class="kpi tap' + (on ? ' on' : '') + '" data-arg="show" data-val="' + key + '" role="button" tabindex="0" title="Bofya kuona orodha / Tap for the list">');
}
document.addEventListener('keydown', function(e){
  var t = e.target;
  if (t && t.classList && t.classList.contains('tap') && t.hasAttribute('data-arg') && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); t.click(); }
});

VIEWS.writeoff = function(){
  var show = WO_SHOWS_[S.args.show] ? S.args.show : 'cand';
  return srv('writeoffList', {}).then(function(d){
    WO.d = d;
    var all = (d.rows || []).map(woRow_);
    var cnt = function(k){ return all.filter(WO_SHOWS_[k].keep).length; };
    var arr = function(k){ return woSum_(all.filter(WO_SHOWS_[k].keep).filter(function(r){ return r.onFile; }), 'arrears'); };
    var tile = function(k, value, sub, cls){ return woCardTile_(k, k === show, WO_SHOWS_[k].label, value, sub, cls); };
    var teams = [], seen = {};
    all.forEach(function(r){ var t = r.team || ''; if (t && !seen[t]){ seen[t] = 1; teams.push(t); } });
    teams.sort();
    HEAD = '<div class="kpis">'
      + tile('cand', money(cnt('cand')), 'deni / arrears TZS ' + money(arr('cand')) + ' · chronic kabla ya / before ' + d.cutoff, cnt('cand') ? 'bad' : 'good')
      + tile('none', money(cnt('none')), 'bado hakuna alama wala maoni / no tick or comment yet', cnt('none') ? 'warnc' : 'good')
      + tile('watch', money(cnt('watch')), 'deni / arrears TZS ' + money(arr('watch')) + ' · sababu hazitoshi / not enough reasons yet', cnt('watch') ? 'warnc' : '')
      + tile('direct', money(cnt('direct')), 'deni / arrears TZS ' + money(arr('direct')) + ' · kifo, ulemavu, au sababu 3+ / death, disability or 3+ reasons', cnt('direct') ? 'bad' : '')
      + tile('conf', money(cnt('conf')), woConfSub_(d, cnt('conf')), d.leftOut && d.leftOut.on === false ? 'warnc' : '')
      + tile('gone', money(cnt('gone')), 'wana kesi, hawako kwenye faili la sasa / have a case, not on the current file', '')
      + tile('all', money(cnt('all')), 'wateja wote kwenye orodha / everyone on the list', '')
      + '</div>'
      + '<div class="note">👆 Bofya kadi kuona orodha yake hapa chini. Bofya mteja kufungua kadi yake ya kawaida ya defaulter: weka alama kwenye sababu, andika maoni na ongeza faili. '
      + 'Tap a card for its list below. Tap a customer to open their normal defaulter card: tick the reasons, write a comment and attach papers.<br>'
      + 'Faili la / From the file of <b>' + esc(d.date || '—') + '</b> · chronic kabla ya / before <b>' + esc(d.cutoff) + '</b> (miezi / months ' + esc(d.months) + ' kabla ya / before ' + esc(d.today) + ')</div>'
      + (d.on === false ? '<div class="note">⚠ ' + esc(d.note || '') + '</div>' : '')
      + woLeftOutNote_(d.leftOut)
      + woMarkNote_(d.extraMark)
      + bar('<select data-filter="team"><option value="">Timu zote / All teams</option>'
        + teams.map(function(s){ return '<option' + (S.filters.team === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select>'
        + (d.canEdit ? '' : '<span class="chip mut">Kuangalia tu / View only</span>'));
    if (S.sort == null){ S.sort = 'chronic_date'; S.asc = true; }
    S.rows = all.filter(WO_SHOWS_[show].keep);
    S.cols = [col('ref', 'REF'), col('full_name', 'Mteja / Customer'), col('team', 'Timu / Team'), col('chronic_date', 'Chronic', 'date'), col('months', 'Miezi / Months'),
      col('arrears', 'Deni / Arrears', 'money'), col('balance', 'Salio / Balance', 'money'), col('ds', 'D.S'), col('dc', 'D.C'),
      col('rs', 'Sababu / Reasons'), col('ticks', 'Alama / Ticks', 'num'),
      { key: 'directTxt', label: 'Moja kwa moja / Direct', kind: 'chip', chip: function(){ return 'bad'; } },
      col('files', 'Faili / Papers', 'num'), col('comment', 'Maoni / Comment'), col('marked_by', 'Aliyeweka / Marked by'), col('stateTxt', 'Hali / State'),
      col('confirmed_arrears', 'Deni alipothibitishwa / Owed when confirmed', 'money'), col('paidSince', 'Amelipa tangu / Paid since', 'money')];
    /* Who confirmed and on which day are on the card and in the direct list report below (woDirectCols_), NOT here: this list is already wider than a laptop's screen
       (it scrolls), and two more columns for a handful of rows would make every screen of it wider. */
    ONROW = woOpen_;
    S.fit = 'words';
    S.foot = WO_SHOWS_[show].label + ': ' + money(S.rows.length) + ' / ' + money(all.length) + ' · TZS ' + money(woSum_(S.rows.filter(function(r){ return r.onFile; }), 'arrears')) + ' · '
      + (d.reasons || []).map(function(r){ return r.n + ' ' + r.sw + ' / ' + r.en; }).join(' · ');
    S.tail = woBoards_(all, d);
  });
};

/** A row of the list opens the NORMAL defaulter card (openFollowup, in the core page): that card carries this tab's section for a person who holds the tab. */
function woOpen_(r){ openFollowup(r); }

/** The Confirmed card's small print: what the confirmed write-offs are taking out of the teams' totals right now (the server asked the very reader the dashboard asks), or, plainly, that nothing is yet. */
function woConfSub_(d, n){
  var lo = d && d.leftOut;
  if (!n && !lo) return 'bado hakuna / none yet';
  if (lo && lo.on === false) return lo.why === 'failed'
    ? '⚠ hifadhidata haikujibu sasa hivi: angalia tena baada ya dakika / the database did not answer just now: look again in a minute'
    : '⚠ bado haijaondolewa kwenye jumla za timu: db/RUN-ME-095 / nothing left out of the totals yet: run db/RUN-ME-095';
  if (lo && !(lo.customers > 0)) return 'hakuna kwenye faili la ' + (lo.date || '—') + ': waliothibitishwa hawako juu yake / nothing left out of the deck of ' + (lo.date || '—') + ': the confirmed customers are not on it';
  if (lo) return 'TZS ' + money(lo.arrears) + ' (wateja ' + money(lo.customers) + ') yameondolewa kwenye jumla za timu (faili la ' + (lo.date || '—') + ') / left out of the teams\' totals (deck of ' + (lo.date || '—') + ')';
  return 'wanasubiri kuhesabiwa / waiting to be counted';
}
/** The Extra followup mark's own state, said to the audit (the tab's holders alone fetch this module): the mark is drawn from ONE database function, and until db/RUN-ME-096 is run no mark is drawn anywhere. */
function woMarkNote_(m){
  if (!m || m.on !== false) return '';
  return '<div class="note">\u26A0 ' + esc(m.note || '') + '</div>';
}
function woLeftOutNote_(lo){
  if (!lo) return '';
  if (lo.on === false) return '<div class="note">⚠ ' + esc(lo.note || '') + '</div>';
  if (!(lo.customers > 0)) return '<div class="note">Hakuna kilichoondolewa kwenye faili la / Nothing is left out of the deck of <b>' + esc(lo.date || '—') + '</b>: wateja waliothibitishwa hawako juu yake. / the confirmed customers are not on it.</div>';
  var teams = (lo.teams || []).map(function(t){ return esc(t.team || '—') + ' TZS ' + money(t.arrears) + ' (' + money(t.customers) + ')'; }).join(' · ');
  return '<div class="note">Imeondolewa kwenye jumla za timu / Left out of the teams\' totals (faili la / deck of <b>' + esc(lo.date || '—') + '</b>): <b>TZS ' + money(lo.arrears) + '</b>, wateja / customers <b>' + money(lo.customers) + '</b>'
    + (teams ? '<br>' + teams : '') + '<br>Kiasi hicho hutolewa kwenye deni la mwanzo na la mwisho la timu kwa pamoja, hivyo urejeshaji hauathiriki: kinacholipwa na waliothibitishwa bado kinahesabiwa kama urejeshaji. '
    + '/ It comes off the team\'s initial AND current arrears by the same amount, so recovery is not touched: what a confirmed customer pays still counts as recovery.</div>';
}

/* THE REPORT AND THE ANALYSIS, under the list: the direct write-off list as a board of its own (customers still owing whose case is on the direct list), then the analysis
   by reason and by team. Each has its Excel, JPG and CSV. They are worked out from the rows the list drew, so the two cannot disagree. */
function woBoards_(all, d){
  var onFile = all.filter(function(r){ return r.onFile; });
  var direct = onFile.filter(function(r){ return r.direct; });
  var html = '';
  html += woDirectBoard_(direct, d);
  html += woConfirmedBoard_(all, d);
  html += woReasonBoard_(onFile, d);
  html += woTeamBoard_(onFile.filter(function(r){ return r.candidate || r.marked; }), d);
  return html;
}
function woDirectCols_(){
  return [col('ref', 'REF'), col('full_name', 'Mteja / Customer'), col('team', 'Timu / Team'), col('contact', 'Simu / Phone'), col('chronic_date', 'Chronic', 'date'), col('months', 'Miezi / Months'),
    col('arrears', 'Deni / Arrears', 'money'), col('balance', 'Salio / Balance', 'money'), col('reasonsText', 'Sababu / Reasons'), col('comment', 'Maoni / Comment'),
    col('files', 'Faili / Papers', 'num'), col('marked_by', 'Aliyeweka / Marked by'), col('marked_at', 'Tarehe / Marked on', 'date'),
    col('stateTxt', 'Hali / State'), col('confirmed_arrears', 'Deni alipothibitishwa / Owed when confirmed', 'money'), col('confirmed_by', 'Alithibitisha / Confirmed by'), col('confirmedDay', 'Siku ya kuthibitisha / Confirmed on', 'date')];
}
/** THE CONFIRMED WRITE-OFFS BY TEAM: how many customers, what they owed when confirmed, what the latest deck says they owe now, and what they have paid since. The ones who have left the file are counted
    apart and have no "owed now" and no "paid since": the deck cannot say whether they paid or were taken off. */
function woConfirmedRows_(all){
  var by = {}, order = [];
  all.filter(function(r){ return r.confirmed; }).forEach(function(r){
    var t = r.team || '—';
    if (!by[t]){ by[t] = { team: t, customers: 0, left: 0, owedThen: 0, owedNow: 0, paid: 0 }; order.push(t); }
    var b = by[t];
    b.customers++; b.owedThen += Number(r.confirmed_arrears) || 0;
    if (r.onFile){ b.owedNow += Number(r.arrears) || 0; b.paid += Number(r.paidSince) || 0; } else b.left++;
  });
  order.sort();
  return order.map(function(t){ return by[t]; });
}
function woConfirmedBoard_(all, d){
  var rows = woConfirmedRows_(all);
  if (!rows.length) return '';
  return board('woConfirmed', 'Zilizothibitishwa kufutwa / Confirmed write-offs', 'zimeondolewa kwenye jumla za timu / left out of the teams\' totals · wateja / customers ' + money(woSum_(rows, 'customers')),
    rows, [col('team', 'Timu / Team'), col('customers', 'Wateja / Customers', 'num'), col('left', 'Wameondoka kwenye faili / Left the file', 'num'), col('owedThen', 'Deni walipothibitishwa / Owed when confirmed', 'money'),
      col('owedNow', 'Deni sasa / Owed now', 'money'), col('paid', 'Wamelipa tangu / Paid since', 'money')],
    sumRow(rows, ['customers', 'left', 'owedThen', 'owedNow', 'paid']));
}
function woDirectBoard_(direct, d){
  if (!direct.length) return '<div class="note">Hakuna mteja kwenye orodha ya kufuta moja kwa moja bado. / Nobody is on the direct write-off list yet.</div>';
  return board('woDirect', 'Ripoti ya kufuta madeni moja kwa moja / Direct write-off list report',
    'chronic kabla ya / before ' + d.cutoff + ' · ' + money(direct.length) + ' wateja / customers', direct, woDirectCols_(), sumRow(direct, ['arrears', 'balance', 'files']));
}
/** By reason: for each of the seven, how many customers (still owing) carry it, their arrears, and how many of them are on the direct list. A customer with three reasons is in
    three rows, so the total row counts DISTINCT customers, not the rows added up. */
function woReasonRows_(onFile, d){
  var rows = (d.reasons || []).map(function(rs){
    var mine = onFile.filter(function(r){ return (r.reasons || []).indexOf(rs.n) >= 0; });
    return { reason: rs.n + ' · ' + rs.sw + ' / ' + rs.en, customers: mine.length, arrears: woSum_(mine, 'arrears'), direct: mine.filter(function(r){ return r.direct; }).length };
  });
  var marked = onFile.filter(function(r){ return (r.reasons || []).length > 0; });
  return { rows: rows, total: { reason: 'JUMLA (wateja tofauti) / TOTAL (distinct customers)', customers: marked.length, arrears: woSum_(marked, 'arrears'), direct: marked.filter(function(r){ return r.direct; }).length } };
}
function woReasonBoard_(onFile, d){
  var g = woReasonRows_(onFile, d);
  return board('woReason', 'Uchambuzi kwa sababu / Analysis by reason', 'wateja bado wanadaiwa / customers still owing',
    g.rows, [col('reason', 'Sababu / Reason'), col('customers', 'Wateja / Customers', 'num'), col('arrears', 'Deni / Arrears', 'money'), col('direct', 'Moja kwa moja / Direct', 'num')], g.total);
}
function woTeamRows_(shown){
  var by = {}, order = [];
  shown.forEach(function(r){
    var t = r.team || '—';
    if (!by[t]){ by[t] = { team: t, candidates: 0, arrears: 0, marked: 0, direct: 0, directArrears: 0 }; order.push(t); }
    var b = by[t];
    if (r.candidate){ b.candidates++; b.arrears += Number(r.arrears) || 0; }
    if (r.marked) b.marked++;
    if (r.direct){ b.direct++; b.directArrears += Number(r.arrears) || 0; }
  });
  order.sort();
  return order.map(function(t){ return by[t]; });
}
function woTeamBoard_(shown, d){
  var rows = woTeamRows_(shown);
  if (!rows.length) return '';
  return board('woTeam', 'Uchambuzi kwa timu / Analysis by team', 'miezi ' + d.months + '+ · wateja bado wanadaiwa / customers still owing',
    rows, [col('team', 'Timu / Team'), col('candidates', 'Zaidi ya miezi 18 / Over 18 months', 'num'), col('arrears', 'Deni lao / Their arrears', 'money'), col('marked', 'Wenye alama / Marked', 'num'),
      col('direct', 'Moja kwa moja / Direct', 'num'), col('directArrears', 'Deni la moja kwa moja / Direct arrears', 'money')],
    sumRow(rows, ['candidates', 'arrears', 'marked', 'direct', 'directArrears']));
}

/* =====================================================================================
   THE AUDIT'S BLOCK ON THE DEFAULTER CARD -- called by openFollowup (public/app.html) for a person who holds the tab, once the card is drawn and never before it: the card is whole
   without it. The CHECKLIST itself (the seven boxes, the comment, the papers) is drawn for everybody by public/mod/extra.js under another name (handbook Part 177: the staff are given
   "extra followup" and nothing more); this block is what only the tab's holders add under it: whether the customer is on the direct list and why, what the admin confirmed and what that
   leaves out of the teams' totals, and the admin's two buttons. It asks the server for this customer (writeoffCase: three small reads) and draws nothing for a customer who has no
   checklist yet. When the checklist is saved or a paper changes, extra.js tells this block (window.xfAfterSave_) and it is drawn again from what the server says.
   ===================================================================================== */
function woCard_(r){
  var host = document.getElementById('woBox');
  if (!host || !r || !r.ref) return Promise.resolve();
  host.setAttribute('data-ref', String(r.ref));
  return srv('writeoffCase', { ref: String(r.ref) }).then(function(d){
    var h = document.getElementById('woBox');
    if (!h || h.getAttribute('data-ref') !== String(r.ref)) return;             // the card was closed, or another one opened, while we asked
    woDraw_(h, d);
  }).catch(function(){
    var h = document.getElementById('woBox');
    if (h && h.getAttribute('data-ref') === String(r.ref)) h.innerHTML = '<div style="' + WO_NOTE_ + '">Sehemu ya kufuta deni haikupakia. / The write-off section did not load.</div>';
  });
}
/** The saved ticks in words, from the card's own answer (the list's `WO.d` may not have been loaded: the card can be opened from any screen). */
function woCardReasons_(d, nums){
  var list = d.reasons || [], out = [];
  for (var i = 0; i < (nums || []).length; i++){
    var rs = null;
    for (var j = 0; j < list.length; j++) if (list[j].n === nums[i]) rs = list[j];
    out.push(rs ? nums[i] + ' ' + rs.sw + ' / ' + rs.en : String(nums[i]));
  }
  return out.join('; ');
}
/** WHERE THE CASE STANDS AGAINST THE DIRECT LIST, from the server's own answer for the SAVED checklist (`row.direct`; the rule's numbers come with the answer): a customer who is not on it yet is told what would put them there. */
function woHintText_(d){
  var row = d.row || {}, ru = d.rule || { direct: [1, 2], ticks: 3 };
  if (row.direct) return 'Yuko kwenye orodha ya kufuta moja kwa moja. / On the direct write-off list.';
  return 'Bado: sababu ' + (ru.direct || []).join(' au ') + ', au sababu ' + ru.ticks + ' (zilizowekwa ' + (row.reasons || []).length + '). / Not yet: reason ' + (ru.direct || []).join(' or ') + ', or ' + ru.ticks + ' reasons (ticked ' + (row.reasons || []).length + ').';
}
/** WHAT THE BLOCK SAYS ABOUT THE TEAM'S TOTAL, from what the server says the totals can do NOW (`leftOut`): "left out" is only true when the database function is there and answered. With
    RUN-ME-095 not run it used to say so anyway (the second reader's finding A5); now it says what is true, with the file's name or "look again". */
function woLeftSentence_(lo){
  if (lo && lo.on === false) return '<b>⚠ ' + esc(lo.note || '') + '</b>';
  return 'Deni lake limeondolewa kwenye jumla ya timu. / Their arrears are left out of the team\'s total.';
}
/** The block's HTML for one answer of writeoffCase: pure, so the page test can read it. */
function woSectionHtml_(d){
  var row = d.row || {};
  var chips = '';
  if (row.confirmed) chips += '<span class="chip ok">IMETHIBITISHWA / CONFIRMED</span> ';
  if (row.direct) chips += '<span class="chip bad">ORODHA YA MOJA KWA MOJA / DIRECT LIST</span> ';
  if (!d.onFile) chips += '<span class="chip mut">AMEONDOKA KWENYE FAILI / LEFT THE FILE</span> ';
  else if (!d.candidate) chips += '<span class="chip mut">CHINI YA MIEZI ' + esc(d.months) + ' SASA / UNDER ' + esc(d.months) + ' MONTHS NOW</span> ';
  var head = '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><b style="font-size:13px">Kufuta deni / Write-off</b> ' + chips + '</div>'
    + '<div style="margin:4px 0 8px;'+WO_NOTE_+'">Chronic ' + esc(row.chronic_date || '—') + (row.months != null ? ' · miezi / months ' + esc(row.months) : '') + ' · deni / arrears TZS ' + money(row.arrears) + '</div>';
  if (d.on === false) return head + '<div class="note">⚠ ' + esc(d.note || '') + '</div>';
  var reasons = '<div style="margin:6px 0;' + WO_NOTE_ + '">Sababu zilizowekwa / Reasons ticked: ' + (woCardReasons_(d, row.reasons) ? esc(woCardReasons_(d, row.reasons)) : '—') + '</div>'
    + '<div id="woHint" style="margin:6px 0;' + WO_NOTE_ + (row.direct ? ';font-weight:700;color:var(--bad)' : '') + '">' + esc(woHintText_(d)) + '</div>';
  /* WHAT THE ADMIN CONFIRMED, in words, and the admin's two buttons (the server decides who may: `canConfirm`; a person who may not is told who does). */
  var conf = '';
  if (row.confirmed){
    conf = '<div class="note" style="margin:6px 0"><b>Imethibitishwa / Confirmed</b> na / by ' + esc(row.confirmed_by || '—') + ' · ' + esc(String(row.confirmed_at || '').slice(0, 10))
      + '<br>Deni alipothibitishwa / Owed when confirmed: TZS ' + money(row.confirmed_arrears)
      + (row.leftFile ? '<br>Hayuko tena kwenye faili la sasa. / No longer on the current file.' : row.paidSince > 0 ? '<br>Amelipa tangu / Paid since: TZS ' + money(row.paidSince) : '')
      + '<br>' + woLeftSentence_(d.leftOut)
      + (row.confirmed_note ? '<br>' + esc(row.confirmed_note) : '') + '</div>';
  }
  var ctl = '';
  if (d.canConfirm){
    if (row.confirmed) ctl = '<button class="btn ghost" type="button" id="woUnconfirm">Batilisha uthibitisho / Take the confirmation back</button>';
    else if (row.direct && d.candidate && d.onFile && Number(row.arrears) > 0)
      ctl = '<div class="fld"><label>Maelezo ya uthibitisho (hiari) / Confirmation note (optional)</label><textarea id="woConfNote" rows="2" maxlength="1000"></textarea></div>'
        + '<button class="btn w" type="button" id="woConfirm">Thibitisha kufuta deni / Confirm write-off</button>'
        + '<div style="margin-top:4px;' + WO_NOTE_ + '">' + (d.leftOut && d.leftOut.on === false
          ? '⚠ ' + esc(d.leftOut.note || '') + ' Ticks na faili zitafungwa. / The ticks and papers are locked.'
          : 'Deni la TZS ' + money(row.arrears) + ' litaondolewa kwenye jumla ya timu; ticks na faili zitafungwa. / TZS ' + money(row.arrears) + ' leaves the team\'s total; the ticks and papers are locked.') + '</div>';
  } else if (!row.confirmed && row.direct){
    ctl = '<div style="' + WO_NOTE_ + '">Msimamizi (admin) ndiye anayethibitisha kufuta deni. / The admin confirms a write-off.</div>';
  }
  return head + reasons + conf + (ctl ? '<div style="margin-top:8px">' + ctl + '</div>' : '');
}
function woDraw_(host, d){
  WO.card = d;
  /* Nothing for a customer with no checklist yet (the people who work the customer start it); and for a book where the table is not there, the note, for a customer who would have one. */
  if (!d || (d.on !== false && !d.case) || (d.on === false && !d.candidate)){ host.innerHTML = ''; return; }
  host.innerHTML = '<div class="card" id="woSec" style="padding:12px;margin:10px 0;border-left:3px solid var(--bad)">' + woSectionHtml_(d) + '</div>';
  woWire_(host, d);
}
function woWire_(host, d){
  var cf = document.getElementById('woConfirm'), uc = document.getElementById('woUnconfirm');
  if (cf) cf.onclick = function(){ return woConfirm_(host, d); };
  if (uc) uc.onclick = function(){ return woUnconfirm_(host, d); };
}
/** The checklist above the block follows the block: a confirmation locks it and taking the confirmation back opens it (extra.js draws it; this block only asks). */
function woChecklistAgain_(ref){ if (typeof xfCard_ === 'function') xfCard_({ ref: ref }); }
/** What extra.js tells this block when the checklist was saved, a paper added or a paper taken off: the block is drawn again from what the server says, and the list behind it follows. */
window.xfAfterSave_ = function(ref){
  if (document.getElementById('woBox')) woCard_({ ref: ref });
  if (typeof S !== 'undefined' && S.view === 'writeoff') render();
};

/** CONFIRM (the admin's): asks first, says what leaves the team's total, and draws the card again from what the server answers. */
function woConfirm_(host, d){
  var row = d.row || {}, note = document.getElementById('woConfNote'), btn = document.getElementById('woConfirm');
  /* Confirm acts on the case as it was SAVED; a tick or a comment not saved yet on the checklist would be thrown away when the card is drawn again and the case locked (the second reader's finding c-int-7). */
  if (typeof xfUnsaved_ === 'function' && xfUnsaved_()){
    toast('Hifadhi mabadiliko ya orodha kwanza (Hifadhi), kisha thibitisha. / Save the checklist changes first (Save), then confirm: unsaved ticks or comment would be lost.', true);
    return Promise.resolve();
  }
  var lo = d.leftOut;
  if (!confirm('Thibitisha kufuta deni la TZS ' + money(row.arrears) + '? ' + (lo && lo.on === false
    ? lo.note
    : 'Litaondolewa kwenye jumla ya timu. / Confirm this write-off? TZS ' + money(row.arrears) + ' will be left out of the team\'s total.'))) return Promise.resolve();
  if (btn) btn.disabled = true;
  return srv('writeoffConfirm', { ref: d.ref, note: note ? note.value : '' }).then(function(out){
    // "Confirmed" is true either way; whether the totals have changed is not, and the toast says which (the second reader's finding A5).
    // (the card says the rest, in full: this is a few words for a few seconds)
    if (out && out.leftOut && out.leftOut.on === false) toast(out.leftOut.why === 'failed'
      ? 'Imethibitishwa; hifadhidata haikujibu sasa hivi: jumla zitabadilika itakapojibu. / Confirmed; the database did not answer just now: the totals change once it does.'
      : 'Imethibitishwa, lakini jumla hazijabadilika: endesha db/RUN-ME-095. / Confirmed, but no total has changed: run db/RUN-ME-095.', true);
    else toast('Imethibitishwa. / Confirmed.');
    woDraw_(host, out);
    woChecklistAgain_(d.ref);
    if (typeof S !== 'undefined' && S.view === 'writeoff') render();
    return out;
  }).catch(function(e){
    if (btn) btn.disabled = false;
    toast(String(e && e.message || e), true);
  });
}
/** TAKE A CONFIRMATION BACK (the admin's): the customer's arrears count in the team's total again, and the case can be ticked again. */
function woUnconfirm_(host, d){
  var btn = document.getElementById('woUnconfirm');
  if (!confirm('Batilisha uthibitisho? Deni litarudi kwenye jumla ya timu. / Take the confirmation back? The arrears count in the team\'s total again.')) return Promise.resolve();
  if (btn) btn.disabled = true;
  return srv('writeoffUnconfirm', { ref: d.ref }).then(function(out){
    toast('Uthibitisho umebatilishwa. / Confirmation taken back.');
    woDraw_(host, out);
    woChecklistAgain_(d.ref);
    if (typeof S !== 'undefined' && S.view === 'writeoff') render();
    return out;
  }).catch(function(e){
    if (btn) btn.disabled = false;
    toast(String(e && e.message || e), true);
  });
}
