/* gsms -- a part of HOPE PMO's portal, split out of public/app.html and fetched the first time a customer card is opened on a phone (see modLoad_ in app.html; extra.js is
   fetched the same way). Plain script, no build step: every function here is a global exactly as it would be inside app.html, and it may use any helper the core page defines
   (esc, money, paySmsTo_). Bump `var BUILD` in app.html whenever this file changes -- the loader fetches it as /mod/gsms.js?v=BUILD. ES5 on purpose (the Android app's older
   web views read this file).

   THE GUARANTOR'S REMINDER (handbook Part 284). "In customer cards- We need sms button to be two, the customer's is already okay - add guarantor's with pretext "Habari #G.name,
   unakumbushwa kufuatilia marejesho ya #Customername. Deni lake la Sasa ni #arreas na mkopo uliobaki ni #balance. (Since both expected and defaulters sheets got both areass and
   balance columns)" -- the owner, 22 Dec 2026. The words are the owner's own, filled in; a figure sent in a message is rounded up to the next 500, as every such figure is ("all
   amounts sent in the messages must be capped 500", the owner, August 2026). It is a link that the phone's SMS app opens with the message ready: nothing is sent until the person
   presses send, and the server is asked for nothing. The call app's card says the same words (GSMS_TEXT in public/call.html: test/guarantor-sms.test.mjs holds the two equal).
   The card draws this only where there is an SMS app that reads the link (smsCan_ in app.html: the installed app, or an Android phone's browser). */
var GSMS_TEXT = 'Habari {g}, unakumbushwa kufuatilia marejesho ya {c}. Deni lake la Sasa ni {a} na mkopo uliobaki ni {b}.';
var GSMS_TITLE = 'Mtumie mdhamini ukumbusho kwa SMS / Send the guarantor a reminder by SMS';

function up500_(v){ var n = Number(v) || 0; return n > 0 ? Math.ceil(n / 500) * 500 : 0; }

/* The names go in as TEXT, in one pass, so a name that holds a placeholder is printed and never filled. With no guarantor name the greeting stands alone; with no loan
   balance on the row the sentence about it is left out, never written as nought. */
function gSmsText_(gName, cName, arrears, balance){
  var tidy = function(x){ return String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); }, g = tidy(gName), b = up500_(balance);
  var v = { g: g, c: tidy(cName), a: money(up500_(arrears)), b: money(b) };
  return GSMS_TEXT.replace(' {g}', g ? ' {g}' : '').replace(' na mkopo uliobaki ni {b}', b > 0 ? ' na mkopo uliobaki ni {b}' : '')
    .replace(/\{([gcab])\}/g, function(m, k){ return v[k]; });
}

/* No link without ONE +255 number of nine digits, a customer's name, a figure that is known, and something owed or something left to pay. */
function gSmsHref_(contact, gName, cName, arrears, balance){
  var to = paySmsTo_(contact), c = String(cName == null ? '' : cName).trim();
  if (!to || !c || arrears == null || arrears === '' || !(up500_(arrears) > 0 || up500_(balance) > 0)) return '';
  try { return 'sms:' + to + '?body=' + encodeURIComponent(gSmsText_(gName, cName, arrears, balance)); } catch (e) { return ''; }   // a lone surrogate is the one input that throws
}

/* The card's row: the row the card was opened from says what it knows, and the follow-up register (`g`, the `reg` of the card's own comments answer) fills what it lacks. */
function gSmsRow_(r, g){
  g = g || {};
  var f = function(a, b){ return a == null || a === '' ? b : a; };
  var h = gSmsHref_(f(r.guarantor_contact, g.gContact), f(r.guarantor_name, g.gName), f(r.full_name, g.name), f(r.arrears, g.arrears), f(r.balance, g.balance));
  return h ? '<div class="frow smsrow"><span>Ukumbusho kwa mdhamini / Guarantor reminder</span><a class="smslink" href="' + esc(h) + '" title="' + esc(GSMS_TITLE) + '" aria-label="' + esc(GSMS_TITLE) + '">\uD83D\uDCAC SMS</a></div>' : '';
}
