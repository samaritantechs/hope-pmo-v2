/* HOPE PMO — the card of an approved application (handbook Part 287).
     "At loan applications tab, approved apps should be clickable for customer card with guarantor and followup comments allowed so that if the granted user leaves followup there..
      it lives into the expected because we already have both ref and docket no in the approved sheet"                                                   -- the owner, 22 Dec 2026

   A tap on an Approved row of Loan applications asks the server for that ONE application (appCard, portal-core.js) and opens the card every defaulter opens, with the loan's own facts
   in the place of the arrears. The comment is kept under the loan's REF and the customer's docket, so it is on the Expected and Defaulters cards once the loan is paid out.
   Fetched on the first tap, never with the screen. ES5, like the other helper modules: the installed app's web view reads it too. */
var APPR_TICK = 0;
function apprOpen_(o){
  var t = ++APPR_TICK;
  srv('appCard', { id: o.id }).then(function(c){
    if (t !== APPR_TICK || S.view !== 'apps') return;     // another tap, or another screen, since this one was asked
    openFollowup(c);
  }).catch(function(e){ toast(String((e && e.message) || e), true); });
}
/* The facts of an application: what the loan is, where the arrears of a defaulter would be. A guarantor with a number has the card's own row (and the call link); one with a name
   only is written here, so that the card never loses the name. */
function apprFacts_(r){
  var row = function(k, v){ return '<div class="frow"><span>' + k + '</span><span>' + v + '</span></div>'; };
  var out = row('Docket', esc(r.docket_no || '—'));
  if (r.product) out += row('Product', esc(r.product));
  if (r.principal_amt) out += row('Principal', 'TZS ' + money(r.principal_amt));
  if (r.loan_amt) out += row('Loan', 'TZS ' + money(r.loan_amt));
  if (r.approved_date) out += row('Approved', esc(r.approved_date));
  if (r.guarantor_name && !r.guarantor_contact) out += row('Guarantor', esc(r.guarantor_name));
  return out;
}
