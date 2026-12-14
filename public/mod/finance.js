/* finance -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it would be inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/finance.js?v=BUILD. */

/* =====================================================================================
   FINANCE (handbook Part 220). The owner, 12 Dec 2026, the tasking, item 11: "consolidate
   Advances/Imprests/Accommodations under 'Funds', a separate 'Finance' tab". One landing
   card, no table: this month's advances, this month's imprest and this week's accommodation,
   each figure the server already read from its own screen's own report function (advReport,
   imprestReport, accommodationReport) -- nothing here works out a figure of its own.
   Server side: financeSummary, api/_lib/portal-core.js. */

VIEWS.finsum = function(){
  return srv('financeSummary', {}).then(function(d){
    S.finance = d;
    var adv = d.advances, imp = d.imprest, acc = d.accommodation;
    HEAD = '<div class="card"><div class="card-h">💰 Fedha / Finance<span class="sub">mwezi / month ' + esc(d.month) + ' · wiki ya malazi / accommodation week ' + esc(acc.week || '—') + '</span></div>'
      + '<div style="padding:12px 14px">'

      + '<div class="sub" style="margin:4px 0 6px;font-weight:700">Advance</div>'
      + (adv.note ? '<div class="note" style="margin-bottom:8px">⚠ ' + esc(adv.note) + '</div>' : '')
      + '<div class="kpis">'
        + kpi('Maombi / Requests', money(adv.count), 'kiasi kilichoombwa / amount asked TZS ' + money(adv.amount))
        + kpi('Yameidhinishwa / Approved', money(adv.approved), 'TZS ' + money(adv.approvedAmount), adv.approved ? 'good' : '')
      + '</div>'

      + '<div class="sub" style="margin:14px 0 6px;font-weight:700">Imprest</div>'
      + (imp.notReady ? '<div class="note" style="margin-bottom:8px">Jedwali la imprest halipo bado. / The imprest table is not there yet.</div>' : '')
      + '<div class="kpis">'
        + kpi('Maombi / Requests', money(imp.count))
        + kpi('Yameidhinishwa / Approved', money(imp.approved), 'TZS ' + money(imp.approvedAmount), imp.approved ? 'good' : '')
        + kpi('Yamefadhiliwa / Funded', money(imp.funded), 'TZS ' + money(imp.fundedAmount))
        + kpi('Kusubiri ufadhili / To fund', money(imp.toFund), null, imp.toFund ? 'warnc' : '')
      + '</div>'

      + '<div class="sub" style="margin:14px 0 6px;font-weight:700">Malazi / Accommodation</div>'
      + (acc.note ? '<div class="note' + (acc.payoutsReady === false ? ' bad' : '') + '" style="margin-bottom:8px">' + esc(acc.note) + '</div>' : '')
      + '<div class="kpis">'
        + kpi('Wameandikishwa / Enrolled', money(acc.enrolled))
        + kpi('Wamefikia kiwango / Met the benchmark', money(acc.met), 'TZS ' + money(acc.owed), acc.met ? 'good' : '')
        + kpi('Imelipwa / Paid', money(acc.paid))
      + '</div>'

      + '</div></div>';
  });
};
