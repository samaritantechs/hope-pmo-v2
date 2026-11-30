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
     * the SECTION OF THE NORMAL DEFAULTER CARD (woCard_, called from openFollowup in the core page for a person who holds the tab): the seven boxes, the comment, the papers;
     * the rule, once more, for the card's live hint (woDirect_): the server answers it for every row of the list and for every save (api/_lib/writeoff.js: onDirectList);
       this copy only tells a person, while they tick, what the save will say, and test/writeoff-page.test.mjs holds the two equal over all 128 sets of ticks.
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
/** The direct list's rule for the card's live hint: reason 1 or 2, or three in all. The server's own answer for a saved case is the one that counts. */
function woDirect_(reasons, rule){
  var r = rule || (WO.d && WO.d.rule) || { direct: [1, 2], ticks: 3 }, any = false;
  for (var i = 0; i < reasons.length; i++) if ((r.direct || []).indexOf(reasons[i]) >= 0) any = true;
  return any || reasons.length >= r.ticks;
}
function woKb_(bytes){ return Math.max(1, Math.round((Number(bytes) || 0) / 1024)) + ' KB'; }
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
   THE SECTION OF THE DEFAULTER CARD -- called by openFollowup (public/app.html) for a person who holds the tab, once the card is drawn and never before it: the card is
   whole without it. It asks the server for this customer (writeoffCase: three small reads) and draws the seven boxes, the comment and the papers, or nothing at all for a
   customer who is not more than eighteen months past their chronic date and has no case.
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
function woTicksOf_(host){
  var out = [], boxes = host.querySelectorAll('input.wocb');
  for (var i = 0; i < boxes.length; i++) if (boxes[i].checked) out.push(Number(boxes[i].getAttribute('data-n')));
  return out;
}
function woHintText_(ticks, rule){
  var ru = rule || { direct: [1, 2], ticks: 3 };
  if (woDirect_(ticks, ru)) return 'Itaingia kwenye orodha ya kufuta moja kwa moja. / This goes on the direct write-off list.';
  return 'Bado: weka alama ' + (ru.direct || []).join(' au ') + ', au sababu ' + ru.ticks + ' (zilizowekwa ' + ticks.length + '). / Not yet: tick ' + (ru.direct || []).join(' or ') + ', or ' + ru.ticks + ' reasons (ticked ' + ticks.length + ').';
}
/** WHAT THE CARD SAYS ABOUT THE TEAM'S TOTAL, from what the server says the totals can do NOW (`leftOut`): "left out" is only true when the database function is there and answered. With
    RUN-ME-095 not run it used to say so anyway (the second reader's finding A5); now it says what is true, with the file's name or "look again". */
function woLeftSentence_(lo){
  if (lo && lo.on === false) return '<b>⚠ ' + esc(lo.note || '') + '</b>';
  return 'Deni lake limeondolewa kwenye jumla ya timu. / Their arrears are left out of the team\'s total.';
}
/** The section's HTML for one answer of writeoffCase: pure, so the page test can read it. */
function woSectionHtml_(d){
  var row = d.row || {}, edit = !!d.canEdit && d.on !== false && !row.confirmed;
  var have = row.reasons || [];
  var chips = '';
  if (row.confirmed) chips += '<span class="chip ok">IMETHIBITISHWA / CONFIRMED</span> ';
  if (row.direct) chips += '<span class="chip bad">ORODHA YA MOJA KWA MOJA / DIRECT LIST</span> ';
  if (!d.onFile) chips += '<span class="chip mut">AMEONDOKA KWENYE FAILI / LEFT THE FILE</span> ';
  else if (!d.candidate) chips += '<span class="chip mut">CHINI YA MIEZI ' + esc(d.months) + ' SASA / UNDER ' + esc(d.months) + ' MONTHS NOW</span> ';
  var head = '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><b style="font-size:13px">Kufuta deni / Write-off</b> ' + chips + '</div>'
    + '<div style="margin:4px 0 8px;'+WO_NOTE_+'">Chronic ' + esc(row.chronic_date || '—') + (row.months != null ? ' · miezi / months ' + esc(row.months) : '') + ' · deni / arrears TZS ' + money(row.arrears) + '</div>';
  if (d.on === false) return head + '<div class="note">⚠ ' + esc(d.note || '') + '</div>';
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
  var boxes = (d.reasons || []).map(function(rs){
    return '<label class="wolbl" style="display:flex;gap:8px;align-items:center;margin:4px 0;font-size:13px">'
      + '<input type="checkbox" class="wocb" data-n="' + rs.n + '"' + (have.indexOf(rs.n) >= 0 ? ' checked' : '') + (edit ? '' : ' disabled') + '> '
      + '<span><b>' + rs.n + '</b> · ' + esc(rs.sw) + ' / ' + esc(rs.en) + '</span></label>';
  }).join('');
  var files = woFilesHtml_(d.files, edit);
  var lim = d.limits || { files: 5, bytes: 600 * 1024 };
  return head + conf + boxes
    + '<div id="woHint" style="margin:6px 0;' + WO_NOTE_ + (woDirect_(have, d.rule) ? ';font-weight:700;color:var(--bad)' : '') + '">' + esc(woHintText_(have, d.rule)) + '</div>'
    + '<div class="fld"><label>Maoni ya kufuta deni / Write-off comment</label><textarea id="woComment" rows="3" maxlength="' + esc((d.limits && d.limits.comment) || 4000) + '"' + (edit ? '' : ' disabled') + '>' + esc(row.comment || '') + '</textarea></div>'
    + (edit ? '<button class="btn w" type="button" id="woSave">Hifadhi kufuta deni / Save write-off</button>' : '')
    + (ctl ? '<div style="margin-top:8px">' + ctl + '</div>' : '')
    + '<div style="margin-top:10px"><b style="font-size:12.5px">Viambatisho / Papers</b><div id="woFiles">' + files + '</div>'
    + (edit ? '<div style="' + WO_NOTE_ + '">Hadi faili ' + esc(lim.files) + ', ' + Math.round(lim.bytes / 1024) + ' KB kila moja (picha hupunguzwa zenyewe) / up to ' + esc(lim.files) + ' files, ' + Math.round(lim.bytes / 1024)
      + ' KB each (photos are shrunk for you)</div><input type="file" id="woFile" accept="image/jpeg,image/png,application/pdf,image/*">' : '')
    + '</div>'
    + (row.marked_by ? '<div style="margin-top:8px;' + WO_NOTE_ + '">Aliyeweka / Marked by ' + esc(row.marked_by) + (row.marked_at ? ' · ' + esc(String(row.marked_at).slice(0, 10)) : '')
      + (row.updated_by && row.updated_at ? ' · mwisho / last ' + esc(row.updated_by) + ' ' + esc(String(row.updated_at).slice(0, 10)) : '') + '</div>' : '');
}
function woDraw_(host, d){
  WO.card = d;
  if (!d || (!d.case && !d.candidate && d.on !== false) || (d.on === false && !d.candidate)){ host.innerHTML = ''; return; }
  host.innerHTML = '<div class="card" id="woSec" style="padding:12px;margin:10px 0;border-left:3px solid var(--bad)">' + woSectionHtml_(d) + '</div>';
  woWire_(host, d);
}
function woWire_(host, d){
  var ref = d.ref, boxes = host.querySelectorAll('input.wocb'), i;
  var hint = function(){
    var h = document.getElementById('woHint'); if (!h) return;
    var t = woTicksOf_(host), on = woDirect_(t, d.rule);
    h.textContent = woHintText_(t, d.rule);
    if (h.style){ h.style.fontWeight = on ? '700' : ''; h.style.color = on ? 'var(--bad)' : ''; }       // the line a person acts on is the one that stands out
  };
  for (i = 0; i < boxes.length; i++) boxes[i].onchange = hint;
  var save = document.getElementById('woSave');
  if (save) save.onclick = function(){ woSave_(host, ref); };
  var cf = document.getElementById('woConfirm'), uc = document.getElementById('woUnconfirm');
  if (cf) cf.onclick = function(){ return woConfirm_(host, d); };
  if (uc) uc.onclick = function(){ return woUnconfirm_(host, d); };
  var file = document.getElementById('woFile');
  if (file) file.onchange = function(){ if (file.files && file.files[0]) woAdd_(host, d, file.files[0]); file.value = ''; };
  var opens = host.querySelectorAll('[data-wo-open]'), drops = host.querySelectorAll('[data-wo-drop]');
  for (i = 0; i < opens.length; i++) opens[i].onclick = (function(id){ return function(){ woOpenFile_(id); }; })(opens[i].getAttribute('data-wo-open'));
  for (i = 0; i < drops.length; i++) drops[i].onclick = (function(id){ return function(){ woDropFile_(host, ref, id); }; })(drops[i].getAttribute('data-wo-drop'));
}
/** SAVE the ticks and the comment as they stand on the card; the card is drawn again from what the server answers. */
function woSave_(host, ref){
  var btn = document.getElementById('woSave'), box = document.getElementById('woComment');
  if (btn){ btn.disabled = true; btn.textContent = 'Inahifadhi… / Saving…'; }
  return srv('writeoffSave', { ref: ref, reasons: woTicksOf_(host), comment: box ? box.value : '' }).then(function(out){
    toast('Imehifadhiwa. / Saved.');
    woDraw_(host, out);
    if (typeof S !== 'undefined' && S.view === 'writeoff') render();            // the list behind the card follows
    return out;
  }).catch(function(e){
    if (btn){ btn.disabled = false; btn.textContent = 'Hifadhi kufuta deni / Save write-off'; }
    toast(String(e && e.message || e), true);
  });
}

/** CONFIRM (the admin's): asks first, says what leaves the team's total, and draws the card again from what the server answers. */
function woConfirm_(host, d){
  var row = d.row || {}, note = document.getElementById('woConfNote'), btn = document.getElementById('woConfirm');
  /* Confirm acts on the case as it was SAVED; a tick or a comment not saved yet would be thrown away when the card is drawn again and the case locked (the second reader's finding c-int-7). */
  var box = document.getElementById('woComment'), live = woTicksOf_(host).sort().join(','), saved = (row.reasons || []).slice().sort().join(',');
  if (live !== saved || (box && String(box.value) !== String(row.comment || ''))){
    toast('Hifadhi mabadiliko kwanza (Hifadhi kufuta deni), kisha thibitisha. / Save your changes first (Save write-off), then confirm: unsaved ticks or comment would be lost.', true);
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
    if (typeof S !== 'undefined' && S.view === 'writeoff') render();
    return out;
  }).catch(function(e){
    if (btn) btn.disabled = false;
    toast(String(e && e.message || e), true);
  });
}

/* THE PAPERS. A photo is shrunk in the browser to a JPEG that fits the server's limit (the server decides by the bytes, never by the name); a PDF goes as it is and is
   refused here, in words, when it is over the limit. */
function woDataBytes_(u){
  var i = String(u || '').indexOf(',');
  if (i < 0) return 0;
  var b = u.slice(i + 1), pad = b.slice(-2) === '==' ? 2 : b.slice(-1) === '=' ? 1 : 0;
  return Math.floor(b.length * 3 / 4) - pad;
}
function woShrink_(file, maxBytes){
  return new Promise(function(res, rej){
    var fr = new FileReader();
    fr.onerror = function(){ rej(new Error('Picha haikusomeka. / Could not read the photo.')); };
    fr.onload = function(){
      var img = new Image();
      img.onerror = function(){ rej(new Error('Faili si picha. / That file is not a photo.')); };
      img.onload = function(){
        try {
          var steps = [[1600, 0.8], [1600, 0.65], [1280, 0.6], [1024, 0.55], [800, 0.5], [640, 0.45]];
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          if (!w || !h) throw new Error('Faili si picha. / That file is not a photo.');
          for (var i = 0; i < steps.length; i++){
            var sc = Math.min(1, steps[i][0] / Math.max(w, h)), c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(w * sc)); c.height = Math.max(1, Math.round(h * sc));
            var ctx = c.getContext('2d');
            if (!ctx) throw new Error('Simu haina kumbukumbu ya kutosha kupunguza picha hii. / Not enough memory to shrink this photo.');
            ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);      // a transparent PNG must not turn black as a JPEG
            ctx.drawImage(img, 0, 0, c.width, c.height);
            var u = c.toDataURL('image/jpeg', steps[i][1]);
            if (woDataBytes_(u) <= maxBytes){ res(u); return; }
          }
          rej(new Error('Picha ni kubwa mno hata baada ya kupunguzwa. / The photo is too big even after shrinking.'));
        } catch (e) { rej(e); }
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
function woPrepare_(file, maxBytes){
  var type = String(file.type || '').toLowerCase(), name = String(file.name || '');
  if (type === 'application/pdf' || /\.pdf$/i.test(name)){
    if (file.size > maxBytes) return Promise.reject(new Error('PDF ni kubwa mno (zaidi ya ' + Math.round(maxBytes / 1024) + ' KB). Ipunguze au ipige picha. / The PDF is too big (over ' + Math.round(maxBytes / 1024) + ' KB): make it smaller or photograph it.'));
    return new Promise(function(res, rej){
      var fr = new FileReader();
      fr.onerror = function(){ rej(new Error('Faili halikusomeka. / Could not read the file.')); };
      fr.onload = function(){ res({ name: name, mime: 'application/pdf', data: String(fr.result).replace(/^data:[^;,]*;base64,/, 'data:application/pdf;base64,') }); };
      fr.readAsDataURL(file);
    });
  }
  if (type.indexOf('image/') !== 0 && !/\.(jpe?g|png|webp|heic)$/i.test(name)) return Promise.reject(new Error('Aina ya faili hairuhusiwi: picha au PDF tu. / That kind of file is not allowed: a photo or a PDF only.'));
  return woShrink_(file, maxBytes).then(function(u){ return { name: (name.replace(/\.[^.]*$/, '') || 'picha') + '.jpg', mime: 'image/jpeg', data: u }; });
}
function woFilesHtml_(files, edit){
  return (files || []).map(function(f){
    return '<div class="wofile" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:4px 0;font-size:12.5px">'
      + '<span style="flex:1;min-width:140px;word-break:break-all">' + esc(f.name) + ' <span class="mut">· ' + woKb_(f.bytes) + (f.uploaded_by ? ' · ' + esc(f.uploaded_by) : '') + '</span></span>'
      + '<button type="button" class="btn sm ghost" data-wo-open="' + esc(f.id) + '">Fungua / Open</button>'
      + (edit ? '<button type="button" class="btn sm ghost" data-wo-drop="' + esc(f.id) + '">Ondoa / Remove</button>' : '') + '</div>';
  }).join('') || '<div style="' + WO_NOTE_ + '">Hakuna faili bado. / No papers yet.</div>';
}
function woShowFiles_(host, d, files){
  var el = document.getElementById('woFiles');
  if (!el) return;
  d.files = files;
  el.innerHTML = woFilesHtml_(files, !!d.canEdit);
  woWire_(host, d);
}
/** ADD A PAPER. The case must exist first: a card with no case yet is saved as it stands, then the paper goes on. */
function woAdd_(host, d, file){
  var max = (d.limits && d.limits.bytes) || 600 * 1024, ref = d.ref;
  var note = document.getElementById('woFile');
  if (note) note.disabled = true;
  return woPrepare_(file, max).then(function(p){
    var first = d.case ? Promise.resolve(null)
      : srv('writeoffSave', { ref: ref, reasons: woTicksOf_(host), comment: (document.getElementById('woComment') || {}).value || '' });
    return first.then(function(saved){
      if (saved){ woDraw_(host, saved); d = saved; }
      return srv('writeoffFileAdd', { ref: ref, name: p.name, mime: p.mime, data: p.data });
    });
  }).then(function(out){
    toast('Faili limeongezwa. / File added.');
    woShowFiles_(host, WO.card || d, out.files);
    if (typeof S !== 'undefined' && S.view === 'writeoff') render();
  }).catch(function(e){
    toast(String(e && e.message || e), true);
  }).then(function(){ var f = document.getElementById('woFile'); if (f) f.disabled = false; });
}
/** OPEN A PAPER: asked only now, never with the list. It opens in a new tab; if the browser blocks that, it is downloaded. */
function woOpenFile_(id){
  return srv('writeoffFile', { id: id }).then(function(f){
    var bin = atob(f.data), u8 = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    var url = URL.createObjectURL(new Blob([u8], { type: f.mime }));
    var w = window.open(url, '_blank');
    if (!w){
      var a = document.createElement('a');
      a.href = url; a.download = f.name; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    }
    setTimeout(function(){ URL.revokeObjectURL(url); }, 5 * 60 * 1000);
  }).catch(function(e){ toast(String(e && e.message || e), true); });
}
function woDropFile_(host, ref, id){
  if (!confirm('Ondoa faili hili? / Remove this file?')) return Promise.resolve();
  return srv('writeoffFileRemove', { id: id }).then(function(out){
    toast('Faili limeondolewa. / File removed.');
    woShowFiles_(host, WO.card || { ref: ref, canEdit: true }, out.files);
    if (typeof S !== 'undefined' && S.view === 'writeoff') render();
  }).catch(function(e){ toast(String(e && e.message || e), true); });
}
