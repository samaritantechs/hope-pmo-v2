/* THE PAYMENT STEPS BY SMS, FROM THE CUSTOMER'S CARD -- the pages' own code RUN here against stand-ins (the real pages in a real browser are tools/browser-checks/pay-sms.mjs).

     "All customer cards should have messege icon button to send them payment steps whenever needed - so if pressed it should open messege inbox of android phone with ready
      message to the custyomer inbox carrying the kumbkumbu no / ref no already - ive limited the text to keep characters few

      JINSI YA KUJILIPIA KUPITIA YAS / Piga *150*01# Chagua 4: Lipa Bili / Ingiza Namba Ya Kampuni: 373337 / Kumb No. [Ref Number] / Weka Kiasi, Hakiki Jina Lako /
      Weka Namba Ya Siri" -- the owner, 3 Dec 2026 (handbook Part 201; ledger A072)

   What is held:
     - the six lines are the owner's, word for word, written HERE a second time on purpose (the test compares the pages with what was ordered, not with their own constant), and the
       customer's REF stands in the Kumb No. line, whatever characters it has;
     - the button is a LINK, sms:<number>?body=<text>, that reads the same however an SMS app reads it: the number in the form the call button dials, the text percent-encoded once (the # of
       *150*01# included: a bare one would cut the message there);
     - it is on the customer's sheet only, in the customer's own call row right after the call button; the guarantor's row (which since 22 Dec has a reminder button of its own, handbook
       Part 284, test/guarantor-sms.test.mjs), the rows of the list, a customer with no number, a customer with no REF and a search result that is only a loan (src LOAN) have no
       payment-steps button;
     - the portal's customer card has the same row where there is an SMS app that reads that link (the installed app, an Android phone's browser), and not on a computer or an iPhone;
     - both pages carry the same six lines and build the same link;
     - the installed app hands an sms: link to the phone's SMS app (MainActivity), in every version, so no new app is needed;
     - nothing is asked of any server for any of it, and nothing of it is on the upload's or the call app's server files (CLAUDE.md section 1). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = p => readFileSync(path.join(ROOT, p), 'utf8');
const CALL = rd('public/call.html'), APP = rd('public/app.html');
const SPEECH = String.fromCodePoint(0x1F4AC);        // the speech bubble on the button

/* The owner's six lines, as he wrote them ({ref} is where the Kumb No. goes). */
const OWNER_LINES = ['JINSI YA KUJILIPIA KUPITIA YAS', 'Piga *150*01# Chagua 4: Lipa Bili', 'Ingiza Namba Ya Kampuni: 373337', 'Kumb No. {ref}', 'Weka Kiasi, Hakiki Jina Lako', 'Weka Namba Ya Siri'];
const textFor = ref => OWNER_LINES.join('\n').replace('{ref}', () => ref);       // a function, so that a $ in a REF is nothing special here either
const TITLE = 'Mtumie mteja hatua za malipo kwa SMS / Send the customer the payment steps by SMS';

const grab = (src, re, what) => { const m = re.exec(src); assert.ok(m, what + ' is where it has always been'); return m[0]; };

/* ---------------------------------------------------------------------------- the call page's own code */
const CALL_ESC = grab(CALL, /function esc\(s\)\{[^\n]*\n/, 'the call page\'s esc');
const CALL_DIGITS = grab(CALL, /function digits_\(v\)\{[^\n]*\}\n/, 'digits_');
const CALL_TEL = grab(CALL, /function telHref\(v\)\{[^\n]*\}\n/, 'telHref');
function callPage() {
  const helpers = CALL.slice(CALL.indexOf('function statusChip'), CALL.indexOf('/* ================= native bridge'));
  const sheet = CALL.slice(CALL.indexOf('function sheetSkeleton'), CALL.indexOf('function historyHtml'));
  assert.ok(helpers.includes('function paySmsHref_') && helpers.includes('var PAY_SMS_LINES'), 'the helpers slice holds the payment-steps code');
  assert.ok(sheet.startsWith('function sheetSkeleton'), 'the slice holds the sheet builder');
  return new Function('S', 'money', 'locIcons_', 'dnMark_', 'x18Mark_',
    CALL_ESC + CALL_DIGITS + CALL_TEL + helpers + '\n' + sheet + '\nreturn { esc, telHref, sheetSkeleton, paySmsText_, paySmsHref_, paySmsBtn_, PAY_SMS_LINES, PAY_SMS_TITLE };')(
    { boot: { fuStatuses: [] } }, v => String(v), () => '', () => '', () => '');
}
const P = callPage();
const ROW = (over = {}) => ({ ref: '501', name: 'MTEJA 501', team: 'KONGOWE', contact: '0714000501', gName: 'G 501', gContact: '0715000501', amt: 30000, installment: 3000, custStatus: 'Chronic', fuStatus: '', ds: '3-12', disb: '2024-01-05', ...over });
const callRows = html => html.split('<div class="callrow">').slice(1).map(x => x.slice(0, x.indexOf('</div>')));
const smsAnchors = html => html.match(/<a class="btn smsbtn"[^>]*>/g) || [];
const unesc = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/* ---------------------------------------------------------------------------- the portal page's own code */
function portalPage(win) {
  const portalEsc = grab(APP, /function esc\(s\)\{[^\n]*\n[^\n]*\n/, 'the portal\'s esc');
  const tel = APP.slice(APP.indexOf('function telHref_(v){'), APP.indexOf('/* THE PAYMENT STEPS, BY SMS, FROM THE CUSTOMER\'S CARD'));
  const pay = APP.slice(APP.indexOf('var PAY_SMS_LINES'), APP.indexOf('/* THE DEMAND-NOTICE MARK -- ', APP.indexOf('var PAY_SMS_LINES')));
  const via = grab(APP, /function hopeVia_\(\)\{[^\n]*\}/, 'hopeVia_');
  assert.ok(tel.startsWith('function telHref_') && pay.includes('function paySmsRow_') && pay.includes('function smsCan_'), 'the slices hold the portal\'s payment-steps code');
  return new Function('window', portalEsc + tel + '\n' + via + '\n' + pay + '\nreturn { paySmsRow_, paySmsHref_, paySmsText_, smsCan_, PAY_SMS_LINES, PAY_SMS_TITLE };')(win);
}
const UA = {
  desktop: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  android: 'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
};
const win = (ua, bridge) => ({ navigator: { userAgent: ua }, ...(bridge ? { HopeCalls: bridge } : {}) });

/* ---------------------------------------------------------------------------- the message */
test('THE MESSAGE IS THE OWNER\'S SIX LINES, WORD FOR WORD, WITH THE CUSTOMER\'S REF AS THE KUMB NO., WHATEVER THE REF HOLDS', () => {
  assert.deepEqual(P.PAY_SMS_LINES, OWNER_LINES, 'the page\'s six lines are the ones the owner wrote');
  assert.equal(P.PAY_SMS_TITLE, TITLE, 'the button says what it does in both languages');
  assert.equal(P.paySmsText_('1234567890'), textFor('1234567890'));
  assert.equal(P.paySmsText_('1234567890').split('\n').length, 6, 'six lines');
  assert.equal(P.paySmsText_('  501 '), textFor('501'), 'a REF with blanks round it is trimmed');
  // a REF is data: nothing in it is a pattern, and the placeholder is replaced once, never inside what was put in
  assert.equal(P.paySmsText_('A$&B$1'), textFor('A$&B$1'), 'a $ in a REF is a $');
  assert.equal(P.paySmsText_('{ref}'), textFor('{ref}'), 'a REF that looks like the placeholder is put in as it is');
  assert.equal(P.paySmsText_(null), textFor(''), 'no REF reads as an empty one here (the button is not drawn for it: see below)');
});

/* ---------------------------------------------------------------------------- the link */
test('THE LINK IS sms:<NUMBER>?body=<TEXT>, READ THE SAME WAY BY ANY SMS APP: THE NUMBER AS THE CALL BUTTON DIALS IT, THE TEXT PERCENT-ENCODED ONCE, THE # OF *150*01# INCLUDED', () => {
  const href = P.paySmsHref_({ contact: '0714000501', ref: '501' });
  assert.match(href, /^sms:\+255714000501\?body=/);
  const u = new URL(href);                                                  // the way a browser's own parser takes the link apart
  assert.equal(u.protocol, 'sms:');
  assert.equal(u.pathname, '+255714000501');
  assert.equal(u.searchParams.get('body'), textFor('501'), 'the body, decoded once, is the owner\'s message');
  assert.equal(decodeURIComponent(href.slice(href.indexOf('?body=') + 6)), textFor('501'), 'and read by hand, decoded once, the same');
  assert.ok(!/[#\s&"<>]/.test(href), 'nothing in the link can end it, split it or break the attribute that holds it');
  assert.ok(/\*150\*01%23%20Chagua/.test(href), 'the # of *150*01# is %23: a bare one would cut the message there');
  assert.equal((href.match(/%0A/g) || []).length, 5, 'five line breaks, as %0A');
  // the number, however it was stored, is the one the call button dials
  for (const stored of ['0714000501', '714000501', '255714000501', '+255714000501', '+255 714 000 501', '0714-000-501', ' 0714 000 501 ']) {
    assert.equal(P.paySmsHref_({ contact: stored, ref: '501' }), href, 'a number stored as ' + JSON.stringify(stored));
    assert.equal('sms:' + P.telHref(stored), href.slice(0, href.indexOf('?')), 'is the number the call button dials');
  }
  // a REF with characters that mean something in a link survives it
  const odd = P.paySmsHref_({ contact: '0714000501', ref: 'A&B?C#D%E F' });
  assert.equal(new URL(odd).searchParams.get('body'), textFor('A&B?C#D%E F'));
  assert.ok(!/[#\s&]/.test(odd.slice(4)), 'and cannot end the link early');
  // a row from any list, or from the search, can have it; only these cannot
  for (const src of ['DEF', 'EXP', '', undefined]) assert.ok(P.paySmsHref_({ contact: '0714000501', ref: '501', src }).startsWith('sms:'), 'a row of source ' + String(src));
});

test('NO LINK WITHOUT A NUMBER, WITHOUT A REF, OR FOR A SEARCH RESULT THAT IS ONLY A LOAN', () => {
  for (const contact of ['', '   ', null, undefined, 'N/A', '---', 'hakuna']) assert.equal(P.paySmsHref_({ contact, ref: '501' }), '', 'no number: ' + JSON.stringify(contact));
  for (const ref of ['', '   ', null, undefined]) assert.equal(P.paySmsHref_({ contact: '0714000501', ref }), '', 'no REF: ' + JSON.stringify(ref));
  assert.equal(P.paySmsHref_({ contact: '0714000501', ref: '501', src: 'LOAN' }), '', 'a loan of the search with no stage has none');
  assert.equal(P.paySmsHref_(null), '');
  assert.equal(P.paySmsHref_(undefined), '');
  assert.equal(P.paySmsBtn_({ contact: '', ref: '501' }), '');
});

/* THE SECOND READER'S FINDINGS (3 Dec, handbook Part 201 addendum 1), each reproduced by hand before it was believed. */
test('A NUMBER THAT IS NOT ONE MOBILE OR LANDLINE NUMBER HAS NO MESSAGE BUTTON: TWO NUMBERS IN ONE CELL, A LONG, SHORT OR ZERO CELL (THE LINK WOULD NAME A RECIPIENT NOBODY CAN VOUCH FOR)', () => {
  // the reader's cells: two numbers glued by a slash made sms:+2557140005010765111222 (the call button dials the same mixture: not this change's to fix)
  for (const contact of ['0714000501/0765111222', '0714000501 / 0765111222', '0714000501,0765111222', '07140005010765111222', '0', '000000000', '255', '+255', '71400050', '71400050123', '0714 0005', '12345678901234567890123']) {
    assert.equal(P.paySmsHref_({ contact, ref: '501' }), '', 'no link for the cell ' + JSON.stringify(contact));
    assert.equal(smsAnchors(P.sheetSkeleton(ROW({ contact }))).length, 0, 'and no button on the sheet for ' + JSON.stringify(contact));
  }
  // the call button beside it is the page's own and is as it was, whatever the cell holds
  assert.ok(/href="tel:\+2557140005010765111222"/.test(P.sheetSkeleton(ROW({ contact: '0714000501/0765111222' }))), 'the call button is not touched by this change');
  // every shape of ONE number still gets it (a landline too: +255 and nine digits)
  for (const contact of ['0714000501', '714000501', '255714000501', '+255 714 000 501', '0222123456', '022 2123456', 'tel: 0714-000-501']) assert.ok(P.paySmsHref_({ contact, ref: '501' }).startsWith('sms:+255'), 'a number stored as ' + JSON.stringify(contact));
  // the portal's row follows the same rule
  const phone = portalPage(win(UA.android));
  for (const contact of ['0714000501/0765111222', '0', '000000000', '255', '07140005010765111222']) assert.equal(phone.paySmsRow_({ contact, ref: '501' }), '', 'portal: no row for ' + JSON.stringify(contact));
  assert.ok(phone.paySmsRow_({ contact: '0714000501', ref: '501' }).includes('class="smslink"'));
});

test('A LOAN FOUND BY THE SEARCH HAS THE BUTTON ONLY WHEN IT IS RUNNING (DISBURSED OR FUNDED: A CUSTOMER WHO PAYS, WHOSE REF IS THE LOAN\'S NUMBER); AN APPLICATION, AN APPROVED LOAN OR A CLOSED ONE HAS NONE', () => {
  for (const stage of ['disbursed', 'funded']) {
    assert.ok(P.paySmsHref_({ contact: '0714000501', ref: '501', src: 'LOAN', stage }).startsWith('sms:+255714000501?body='), 'a ' + stage + ' loan has the link');
    assert.equal(smsAnchors(P.sheetSkeleton(ROW({ src: 'LOAN', noBook: true, stage }))).length, 1, 'and the button on its sheet: ' + stage);
  }
  for (const stage of ['unassigned', 'assigned', 'unassessed', 'assessed', 'pending_approval', 'approved', 'pending_disb', 'closed', '', undefined]) {
    assert.equal(P.paySmsHref_({ contact: '0714000501', ref: '501', src: 'LOAN', stage }), '', 'a loan at stage ' + JSON.stringify(stage) + ' has none: nothing to pay yet, or no longer');
    assert.equal(smsAnchors(P.sheetSkeleton(ROW({ src: 'LOAN', noBook: true, stage }))).length, 0, 'no button on its sheet: ' + JSON.stringify(stage));
  }
  // and the search builds exactly those stages (the page's rule is held to the server's own table of stages: a stage the server can send is one of these)
  const core = rd('api/_lib/call-core.js');
  const seg = /const STAGE_SEG = \{([^}]*)\}/.exec(core);
  assert.ok(seg, 'the search\'s table of stages is where it has always been');
  const stages = [...seg[1].matchAll(/(\w+):\s*'/g)].map(m => m[1]).sort();
  assert.deepEqual(stages, ['approved', 'assessed', 'assigned', 'closed', 'disbursed', 'funded', 'pending_approval', 'pending_disb', 'unassessed', 'unassigned'], 'the ten stages the page reasons about are the ten the server can send');
});

test('A REF THAT CANNOT BE PERCENT-ENCODED (A LONE SURROGATE) NEVER THROWS INTO THE SHEET: THE LINK IS SIMPLY NOT THERE', () => {
  assert.doesNotThrow(() => P.paySmsHref_({ contact: '0714000501', ref: '\uD800' }));
  assert.equal(P.paySmsHref_({ contact: '0714000501', ref: '\uD800' }), '');
  assert.doesNotThrow(() => P.sheetSkeleton(ROW({ ref: 'A\uDC00B' })));
  assert.equal(smsAnchors(P.sheetSkeleton(ROW({ ref: 'A\uDC00B' }))).length, 0);
  assert.doesNotThrow(() => portalPage(win(UA.android)).paySmsRow_({ contact: '0714000501', ref: '\uD800' }));
  assert.equal(portalPage(win(UA.android)).paySmsRow_({ contact: '0714000501', ref: '\uD800' }), '');
});

/* ---------------------------------------------------------------------------- the sheet */
test('ON THE SHEET THE BUTTON IS IN THE CUSTOMER\'S OWN CALL ROW, RIGHT AFTER THE CALL BUTTON, AND ONLY THERE', () => {
  const html = P.sheetSkeleton(ROW());
  const rows = callRows(html);
  assert.equal(rows.length, 2, 'the customer\'s call row and the guarantor\'s');
  assert.equal(smsAnchors(html).length, 1, 'ONE message link on the whole sheet');
  const tel = rows[0].indexOf('href="tel:+255714000501"'), sms = rows[0].indexOf('<a class="btn smsbtn"');
  assert.ok(tel >= 0 && sms > tel, 'the customer\'s row: the call button, then the message button');
  assert.ok(rows[0].includes(SPEECH + ' SMS</a>'), 'it reads SMS, with the speech bubble');
  assert.ok(rows[1].includes('href="tel:+255715000501"'), 'the guarantor\'s row has the call button');
  // the guarantor's own reminder (handbook Part 284) stands in their own row: it is a different message, never the customer's payment steps
  assert.ok(rows[1].includes('class="btn smsbtn gsms"') && !rows[1].includes('373337') && !rows[1].includes('JINSI'), 'and the reminder button, never the payment steps');
  const a = /<a class="btn smsbtn" href="([^"]*)" title="([^"]*)" aria-label="([^"]*)">/.exec(html);
  assert.ok(a, 'the anchor has its link, its title and its aria-label');
  assert.equal(unesc(a[1]), P.paySmsHref_(ROW()), 'the link is the one the page builds');
  assert.equal(unesc(a[2]), TITLE);
  assert.equal(unesc(a[3]), TITLE, 'a screen reader is told what the button does');
  assert.ok(/hatua za malipo/.test(a[2]) && /payment steps/.test(a[2]), 'in both languages');
});

test('A CUSTOMER WITH NO NUMBER, NO REF, OR ONLY A LOAN HAS NO MESSAGE BUTTON, AND THE CALL BUTTONS ARE AS THEY WERE', () => {
  const none = P.sheetSkeleton(ROW({ contact: '' }));
  assert.equal(smsAnchors(none).length, 0);
  assert.ok(none.includes('Hana namba') && /href="tel:\+255715000501"/.test(none), 'the sheet says there is no number and still offers the guarantor');
  assert.equal(smsAnchors(P.sheetSkeleton(ROW({ ref: '' }))).length, 0, 'no REF, no button');
  assert.equal(smsAnchors(P.sheetSkeleton(ROW({ src: 'LOAN', noBook: true }))).length, 0, 'a loan from the search has none');
  assert.equal(smsAnchors(P.sheetSkeleton(ROW({ src: 'DEF', noBook: false }))).length, 1, 'a defaulter the search found has it');
  assert.equal(smsAnchors(P.sheetSkeleton(ROW({ gName: '', gContact: '' }))).length, 1, 'a loan with no guarantor still has it');
  // markup in a REF stays text
  const hostile = P.sheetSkeleton(ROW({ ref: '5"01<b>&' }));
  const m = /<a class="btn smsbtn" href="([^"]*)"/.exec(hostile);
  assert.ok(m && !/[<>"]/.test(m[1]), 'a quote or a tag in a REF cannot break out of the link\'s attribute');
  assert.equal(new URL(unesc(m[1])).searchParams.get('body'), textFor('5"01<b>&'));
});

test('THE ROWS OF THE LIST ARE AS THEY WERE (ONE CALL BUTTON, NO MESSAGE BUTTON) AND THE GUARANTOR\'S LINE HAS NO PAYMENT STEPS', () => {
  const list = CALL.slice(CALL.indexOf('function rowHtml'), CALL.indexOf('/* ================= bottom sheet'));
  assert.ok(list.startsWith('function rowHtml') && list.includes('class="callbtn"'), 'the slice holds the list row\'s builder');
  assert.ok(!/sms|paySms/i.test(list), 'a row of a list carries no message button (a second button would cut the name and the "Amepigiwa leo" tick)');
  const sheet = CALL.slice(CALL.indexOf('function sheetSkeleton'), CALL.indexOf('function historyHtml'));
  assert.equal(sheet.split('paySmsBtn_(r)').length - 1, 1, 'the sheet\'s builder places the button once');
  const guarantor = sheet.slice(sheet.indexOf('(gHref!==\'#\''));
  assert.ok(!/paySms/.test(guarantor.slice(0, guarantor.indexOf('+ \'</div>\''))), 'and not on the guarantor\'s row');
});

/* ---------------------------------------------------------------------------- the portal */
test('THE PORTAL\'S CUSTOMER CARD HAS THE SAME ROW WHERE AN SMS APP READS THE LINK (THE INSTALLED APP, AN ANDROID PHONE\'S BROWSER), AND NOT ON A COMPUTER OR AN IPHONE', () => {
  const r = { contact: '0714000501', ref: '501' };
  const row = portalPage(win(UA.android)).paySmsRow_(r);
  assert.ok(row.startsWith('<div class="frow smsrow"><span>Hatua za malipo / Payment steps</span><a class="smslink" href="sms:+255714000501?body='), row.slice(0, 160));
  assert.ok(row.includes(SPEECH + ' SMS</a>') && row.includes('title="' + TITLE + '"') && row.includes('aria-label="' + TITLE + '"'));
  assert.equal(portalPage(win(UA.desktop)).paySmsRow_(r), '', 'a computer has no SMS app: no row, not a button that does nothing');
  assert.equal(portalPage(win(UA.iphone)).paySmsRow_(r), '', 'an iPhone reads the message of such a link another way: no link that would open an empty message');
  assert.ok(portalPage(win(UA.desktop, { getDeviceId() {} })).paySmsRow_(r).includes('class="smslink"'), 'inside the installed app (its bridge is in the window) whatever the browser calls itself');
  assert.ok(portalPage(win(UA.iphone, { getDeviceId() {} })).paySmsRow_(r).includes('class="smslink"'), 'the installed app is Android: the bridge decides');
  assert.equal(portalPage(win(UA.desktop, {})).paySmsRow_(r), '', 'a bridge without the device call is not the app');
  const phone = portalPage(win(UA.android));
  assert.equal(phone.paySmsRow_({ contact: '', ref: '501' }), '', 'no number, no row');
  assert.equal(phone.paySmsRow_({ contact: '0714000501', ref: '' }), '', 'no REF, no row');
  assert.equal(phone.paySmsRow_(null), '');
  assert.equal(phone.smsCan_(), true);
  assert.equal(portalPage(win(UA.desktop)).smsCan_(), false);
});

test('THE ROW STANDS RIGHT UNDER THE CUSTOMER\'S NUMBER IN THE PORTAL\'S CARD, BEFORE THE GUARANTOR', () => {
  const card = APP.slice(APP.indexOf('function openFollowup(r){'));
  const contact = card.indexOf('<span>Contact</span>'), pay = card.indexOf('paySmsRow_(r)'), guar = card.indexOf('<span>Guarantor</span>');
  assert.ok(contact > 0 && pay > contact && guar > pay, 'Contact, then the payment steps, then the Guarantor');
  assert.equal(card.slice(0, card.indexOf('\nfunction ', 20)).split('paySmsRow_(r)').length - 1, 1, 'once');
});

/* ---------------------------------------------------------------------------- the two pages say the same */
test('BOTH PAGES CARRY THE SAME SIX LINES AND THE SAME TITLE, AND BUILD THE SAME LINK', () => {
  const lit = src => grab(src, /var PAY_SMS_LINES = \[[^\]]*\];/, 'PAY_SMS_LINES');
  assert.equal(lit(CALL), lit(APP), 'the six lines are written the same on both pages');
  assert.deepEqual(new Function('return ' + lit(CALL).slice('var PAY_SMS_LINES = '.length, -1))(), OWNER_LINES);
  const title = src => grab(src, /var PAY_SMS_TITLE = '[^']*';/, 'PAY_SMS_TITLE');
  assert.equal(title(CALL), title(APP));
  const portal = portalPage(win(UA.android));
  for (const [contact, ref] of [['0714000501', '501'], ['255714000503', '4231948032'], ['+255 714 000 501', 'A$&B'], ['0714-000-501', ' 77 '], ['', '1'], ['0714000501', ''], ['N/A', '9']]) {
    assert.equal(portal.paySmsHref_(contact, ref), P.paySmsHref_({ contact, ref }), 'the same link for ' + JSON.stringify([contact, ref]));
  }
});

/* ---------------------------------------------------------------------------- the installed app */
test('THE INSTALLED APP HANDS AN sms: LINK TO THE PHONE\'S SMS APP, IN EVERY VERSION, BEFORE IT JUDGES WHICH HOST A LINK GOES TO: NO NEW APP IS NEEDED', () => {
  const java = rd('android/app/src/main/java/com/samaritantechs/hopecalls/MainActivity.java');
  const at = java.indexOf('public boolean shouldOverrideUrlLoading');
  assert.ok(at > 0, 'the app\'s link handler is where it has always been');
  const body = java.slice(at, java.indexOf('ONLY OUR OWN SERVER', at));
  assert.ok(/"tel"\.equals\(scheme\)/.test(body), 'the call button\'s scheme is handled here too');
  const sms = body.slice(body.indexOf('"sms".equals(scheme)'));
  assert.ok(body.includes('"sms".equals(scheme)'), 'the message scheme is handed on');
  assert.ok(/startActivity\(new Intent\(Intent\.ACTION_VIEW, u\)\);\s*return true;/.test(sms), 'as it is, by an ACTION_VIEW intent, and the page is not navigated');
});

/* ---------------------------------------------------------------------------- what it costs */
test('NOTHING IS ASKED OF ANY SERVER FOR THE BUTTON, AND NOTHING OF IT IS ON THE UPLOAD\'S OR THE CALL APP\'S SERVER FILES', () => {
  const callBlock = CALL.slice(CALL.indexOf('var PAY_SMS_LINES'), CALL.indexOf('/* ================= native bridge'));
  const portalBlock = APP.slice(APP.indexOf('var PAY_SMS_LINES'), APP.indexOf('/* THE DEMAND-NOTICE MARK -- ', APP.indexOf('var PAY_SMS_LINES')));
  for (const [name, src] of [['the call page\'s block', callBlock], ['the portal\'s block', portalBlock]]) {
    assert.ok(src.includes('function paySmsHref_'), name + ' is what it should be');
    assert.ok(!/\bsrv\(|fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|setTimeout|setInterval|addEventListener/.test(src), name + ' asks for nothing, stores nothing and starts nothing: the number and the REF are on the row already');
  }
  for (const f of ['api/upload.js', 'api/call.js', 'api/_lib/call-core.js']) {
    assert.ok(!/PAY_SMS|paySms|373337|\*150\*01/.test(rd(f)), f + ' knows nothing of the payment-steps message (CLAUDE.md section 1)');
  }
  assert.equal(CALL.split('373337').length - 1, 1, 'the company number is written once in the call page');
  assert.equal(APP.split('373337').length - 1, 1, 'and once in the portal page');
});

/* ---------------------------------------------------------------------------- what the helper says about it */
test('THE HELPER STATES THE SAME STEPS AS THE BUTTON WRITES: THE CODE AND THE COMPANY NUMBER IT QUOTES ARE THE PAGE\'S, IN THE CARD AND IN BOTH LANGUAGES OF THE READY ANSWER', async () => {
  process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
  const K = await import('../api/_lib/claudian-cards.js');
  const F = await import('../api/_lib/claudian-faq.js');
  const ussd = OWNER_LINES[1].match(/\*\d+\*\d+#/)[0];            // the code the customer dials
  const company = OWNER_LINES[2].match(/\d+$/)[0];                 // the number they pay to
  const card = K.CARDS.find(c => c.id === 'calls-payment-steps-sms'), entry = F.FAQ.find(e => e.id === 'payment-steps-sms');
  assert.ok(card && entry, 'the card and the ready answer exist (a change to what staff see teaches the helper in the same commit)');
  // what each text says of the Kumb No.: the REF of the customer (a bare /REF/ is also in the card's last sentence, "No button without a number or REF": a break that dropped this claim passed it)
  const kumbSays = [['the card', card.text, /Kumb No\. is the customer's REF/], ['the Swahili answer', entry.sw.a, /Kumb No\. ikiwa REF ya mteja/], ['the English answer', entry.en.a, /Kumb No\. being the customer's REF/]];
  for (const [name, text, kumb] of kumbSays) {
    assert.ok(text.includes(ussd), name + ' quotes the code the page writes (' + ussd + ')');
    assert.ok(text.includes(company), name + ' quotes the company number the page writes (' + company + ')');
    assert.ok(/Lipa Bili/.test(text), name + ' says the Lipa Bili steps');
    assert.ok(kumb.test(text), name + ' says that the Kumb No. is the customer\'s REF (' + kumb + ')');
    assert.deepEqual(text.match(/\d{5,}/g), [company], name + ' carries no long number but the company\'s (no phone, no account, no customer)');
  }
  assert.ok(/sends nothing/.test(card.text) && /sends nothing/.test(entry.en.a) && /haututumii/.test(entry.sw.a), 'each of the three says the officer presses send and the system sends nothing');
  // the dial code and the company number are the company's, and the demand letter's closing note says the same two things (the first form of this Part said they were in nothing else: they are in two places, held equal here)
  const letter = rd('api/_lib/portal-core.js');
  assert.ok(letter.includes(ussd) && letter.includes(company), 'the demand letter carries the same dial code (' + ussd + ') and company number (' + company + ') as the SMS: one company, one number, two documents');
  // WHO IS TOLD. The knowledge card is for everybody (how the phone app works is nothing restricted). The READY ANSWER is the PHONE'S ALONE: a ready answer is shown word for word, and the words
  // "SMS button", "how to pay", "Kumb No." mean other things in the portal (the Upload page's SMS file, the demand message's SMS button, a salary advance, a demand notice's number): the first form,
  // offered to everybody, answered all of those with the customer-card steps (the second reader's finding, reproduced by hand)
  const phone = { source: 'call', leader: false, allTabs: false, tabs: [] }, phoneLeader = { source: 'call', leader: true, allTabs: false, tabs: [] };
  const PORTAL = { clerk: { source: 'portal', leader: false, allTabs: false, tabs: ['advreq'] }, admin: { source: 'portal', leader: false, allTabs: true, tabs: [] }, uploader: { source: 'portal', leader: false, allTabs: false, tabs: ['upload'] },
    legal: { source: 'portal', leader: false, allTabs: false, tabs: ['legal'] }, finance: { source: 'portal', leader: false, allTabs: false, tabs: ['advrep', 'advappr', 'advreq'] } };
  for (const who of [phone, phoneLeader, ...Object.values(PORTAL)]) assert.equal(K.cardAllowed(card, who), true, 'the card reaches ' + JSON.stringify(who));
  for (const who of [phone, phoneLeader]) assert.equal(F.faqAllowed(entry, who), true, 'the ready answer is offered to ' + JSON.stringify(who));
  for (const [name, who] of Object.entries(PORTAL)) assert.equal(F.faqAllowed(entry, who), false, 'the ready answer is never offered to a person in the portal (' + name + ')');
  assert.equal(entry.call, 'any'); assert.ok(!entry.any && !entry.tabs, 'a phone entry: for every phone person, for no screen');
  // and it is found from the questions people plainly ask, in both languages, by the real picker and the real matcher
  const M = await import('../api/_lib/claudian-match.js');
  // the card's own triggers, one question each that no other key of the card carries: the plain Swahili "kitufe cha sms" (a bare question about the button, with no "kadi" in it) and the English one
  // (found by the break run: with the key kitufe_cha_sms taken out of the card no question of any list asked it, and nothing noticed)
  for (const q of ['Nitumieje mteja hatua za malipo?', 'How do I send a customer the payment steps by SMS?', 'kitufe cha sms kwenye kadi ya mteja kinafanya nini', 'what does the sms button on the customer card do',
    'kitufe cha sms ni cha nini', 'what is the sms button for', 'bonyeza sms kwenye kadi ya mteja kunatuma ujumbe wenyewe?']) {
    assert.ok(K.pickCards(phone, q).some(c => c.id === card.id), 'the card is sent for: ' + q);
  }
  // ALL TWELVE of the card's own questions (the fixture's), for a phone person and for the admin: the retrieval test's floors let one or two go, and the break run took the key payment_sms
  // out of the card and nothing noticed
  const ownQs = JSON.parse(rd('test/fixtures/claudian-cards-questions.json')).own[card.id];
  assert.equal(ownQs.length, 12, 'the card has its twelve questions in the fixture');
  for (const q of ownQs) for (const who of [phone, PORTAL.admin]) assert.ok(K.pickCards(who, q).some(c => c.id === card.id), 'the card is sent for its own question: ' + q);
  // the five strangers' questions (written by me while the keys were chosen: not independent) that each of the keys added in the second round exists for: sms_ya_malipo (two),
  // maelekezo_ya_kulipa, steps_to_pay, kitufe_cha_kutuma_sms: a key nobody's question needs is not kept (seven of that kind were taken out), and each one kept is held by its question here
  const STRANGERS = ['nitumie vipi sms ya malipo kwa mteja', 'sms ya malipo inatoka kwa simu ya nani', 'nataka kumtumia mteja maelekezo ya kulipa, nifanyeje', 'how can I give the customer the steps to pay through YAS', 'kuna kitufe cha kutuma sms kwa mteja?'];
  for (const q of [entry.sw.q, entry.en.q, 'which paybill do customers use to pay their repayments', ...STRANGERS]) {
    assert.equal(M.faqMatch(phone, q).best && M.faqMatch(phone, q).best.id, entry.id, 'the ready answer answers: ' + q);
  }
  // the plain questions about the BUTTON. One that also says "customer card" touches the search answer's own key (kadi / customer_card), so the two tied at 1.00 and the person got a list of two
  // (a deliberate break that took one key out left the SEARCH answer the clear winner and nothing noticed): each of the entry's two phrase keys for the button (sms_kwenye_kadi, sms_button_on,
  // beside kitufe_cha_sms and sms_button) is what lifts it above the search answer, and the question about the button is answered by the entry alone
  for (const q of ['kitufe cha sms kwenye kadi ya mteja kinafanya nini', 'kitufe cha sms kwenye kadi ya mteja ni cha nini', 'what does the sms button on the customer card do',
    'where is the sms button on a customer card', 'kwa nini kitufe cha sms hakipo kwa mteja mmoja']) {
    const r = M.faqMatch(phone, q);
    assert.equal(r.best && r.best.id, entry.id, 'the ready answer is the clear answer for the button question: ' + q + ' (got ' + JSON.stringify(r.best) + ', near ' + JSON.stringify(r.near) + ')');
  }
  // THE SECOND READER'S NEIGHBOURS (3 Dec): questions about OTHER SMS buttons, payments and Kumb Nos in the portal. Before, each was answered with these steps (and two of them took the clear win from the
  // legal answer, one more tied with it): the ready answer reaches none of these people now, and the matcher never names it for any of them
  const M2 = M;
  const READER = [['admin', 'Where is the SMS button on the upload page'], ['uploader', 'Where is the SMS button on the upload page'], ['uploader', 'kitufe cha sms cha upload kiko wapi'], ['legal', 'What does the SMS button on the demand message do?'],
    ['legal', 'kitufe cha ujumbe wa kudai kinafanya nini'], ['finance', 'ujumbe wa malipo ya advance umefika'], ['finance', 'how to pay the staff'], ['legal', 'Kumb No ya notisi ya kudai'], ['legal', 'how to pay legal fees'],
    ['finance', 'hatua za malipo ya advance ni zipi'], ['finance', 'payment steps for the salary advance'], ['clerk', 'kumb no ya imprest iko wapi'], ['legal', 'jinsi ya kulipa faini ya notisi'], ['admin', 'where is the sms button in settings'],
    ['uploader', 'does the sms button on the upload page send the file'], ['admin', 'ujumbe wa malipo ya mshahara unatumwaje'], ['legal', 'sms button for the legal letter'], ['admin', 'how do customers pay their loan at the bank'],
    ['legal', 'how do I send the customer a demand notice'], ['legal', 'text the customer the notice number'], ['admin', 'send the customer the loan agreement'], ['legal', 'kumb no kwenye notisi ya kudai ni ipi']];
  for (const [who, q] of READER) {
    const r = M2.faqMatch(PORTAL[who], q);
    assert.ok(!(r.best && r.best.id === entry.id) && !r.near.some(n => n.id === entry.id), 'the payment-steps answer is not given or offered to ' + who + ' for: ' + q + ' (' + JSON.stringify(r) + ')');
  }
  // and the legal answer keeps the clear win it had for the questions that are its own
  assert.equal(M2.faqMatch(PORTAL.legal, 'What does the SMS button on the demand message do?').best && M2.faqMatch(PORTAL.legal, 'What does the SMS button on the demand message do?').best.id, 'legal-notice');
  assert.equal(M2.faqMatch(PORTAL.legal, 'Kumb No ya notisi ya kudai').best && M2.faqMatch(PORTAL.legal, 'Kumb No ya notisi ya kudai').best.id, 'legal-notice');
  assert.equal(M2.faqMatch(PORTAL.legal, 'how to pay legal fees').best && M2.faqMatch(PORTAL.legal, 'how to pay legal fees').best.id, 'legal-notice');
  // on the phone, where the entry IS offered: questions about other things (a demand message, a reminder to write, a report to send, the marks beside a name) are not answered with the payment steps
  for (const q of ['kitufe cha ujumbe wa kudai kinafanya nini', 'nimetuma sms kwa mteja haijafika', 'nitumie vipi ripoti kwa kiongozi', 'how do I send my location to the office', 'andika ujumbe kwa mteja wa kumkumbusha deni',
    'write a reminder sms for a customer', 'nitumie vipi ujumbe wa kukumbusha mteja', 'draft a message to a defaulter', 'tuma ujumbe kwa kiongozi wangu', 'how do I text my leader', 'nimtumie mteja ujumbe gani akichelewa',
    'what do I say to a customer who has not paid', 'ujumbe wa kumshukuru mteja aliyelipa', 'alama ya d kwenye mteja ni nini', 'nini maana ya alama ya + nyekundu', 'amepigiwa leo haitoki', 'how do I search for a customer by phone number']) {
    const r = M2.faqMatch(phone, q);
    assert.ok(!(r.best && r.best.id === entry.id), 'the payment steps are not the answer to a phone person\'s question about something else: ' + q + ' (' + JSON.stringify(r.best) + ')');
  }
  // and it does not take a question about the SMS FILE of the Upload page, or about a demand notice's message, from the answers that are theirs
  const admin = { source: 'portal', leader: false, allTabs: true, tabs: [] };
  for (const q of ['faili la sms lina nini ndani yake', 'what columns are in the sms file', 'how is the staff chosen in the bulk sms export', 'does the download sms file button include the expected customers']) {
    const best = M.faqMatch(admin, q).best;
    assert.ok(!best || best.id !== entry.id, 'a question about the SMS file is not answered with the payment steps: ' + q);
    assert.ok(!K.pickCards(admin, q).some(c => c.id === card.id), 'and the payment-steps card is not sent for it: ' + q);
  }
});
