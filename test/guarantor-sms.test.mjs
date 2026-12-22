/* THE GUARANTOR'S REMINDER, BY SMS (handbook Part 284).

     "In customer cards- We need sms button to be two, the customer's is already okay - add guarantor's with pretext "Habari #G.name, unakumbushwa kufuatilia marejesho ya
      #Customername. Deni lake la Sasa ni #arreas na mkopo uliobaki ni #balance. (Since both expected and defaulters sheets got both areass and balance columns)"
      -- the owner, 22 Dec 2026

   Two pages draw the button (the sheet of HOPE Calls; the portal's customer card, in a module it fetches when a card opens) and the server carries the loan balance to both. These
   tests run the two pages' OWN code, the real call door, the real portal door and the upload's register writers: the words, the figures, when there is no button, a slow answer of
   one card never landing on the next, and every road working on a book that has not had db/RUN-ME-133 run.
*/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeDb } from './fake-db.mjs';
import { num } from '../api/_lib/parse.js';

process.env.SUPABASE_URL ||= 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-key';
const { callApi, _clearWidgetCache } = await import('../api/_lib/call-core.js');
const { portalApi } = await import('../api/_lib/portal-core.js');
const { writeFollowupFromDeck, retireFollowupAfterDeck } = await import('../api/upload.js');
const { balanceColMissing } = await import('../api/_lib/register-balance.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const CALL = rd('public/call.html'), APP = rd('public/app.html'), GSMS = rd('public/mod/gsms.js');
const grab = (src, re, what) => { const m = src.match(re); assert.ok(m, what + ' was not found'); return m[0]; };
const unesc = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/* What the SMS app would open with: the body of the link, undone the way a phone undoes it. */
const bodyOf = href => decodeURIComponent(unesc(href).split('?body=')[1]);

/* ------------------------------------------------------------------------------- the two pages' own code */
function callPage() {
  const helpers = CALL.slice(CALL.indexOf('function statusChip'), CALL.indexOf('/* ================= native bridge'));
  const sheet = CALL.slice(CALL.indexOf('function sheetSkeleton'), CALL.indexOf('function historyHtml'));
  return new Function('S', 'locIcons_', 'dnMark_', 'x18Mark_',
    grab(CALL, /function esc\(s\)\{[^\n]*\n/, 'the phone\'s esc') + grab(CALL, /function money\(n\)\{[^\n]*\}\n/, 'the phone\'s money')
    + grab(CALL, /function digits_\(v\)\{[^\n]*\}\n/, 'digits_') + grab(CALL, /function telHref\(v\)\{[^\n]*\}\n/, 'telHref')
    + helpers + '\n' + sheet + '\nreturn { GSMS_TEXT, GSMS_TITLE, up500_, gSmsText_, gSmsHref_, gSmsBtn_, sheetSkeleton };')(
    { boot: { fuStatuses: [] } }, () => '', () => '', () => '');
}
function portalGsms() {
  const tel = APP.slice(APP.indexOf('function telHref_(v){'), APP.indexOf('/* THE PAYMENT STEPS, BY SMS, FROM THE CUSTOMER\'S CARD'));
  return new Function(grab(APP, /function esc\(s\)\{[^\n]*\n[^\n]*\n/, 'the portal\'s esc') + grab(APP, /function money\(n\)\{[^\n]*\}\n/, 'the portal\'s money') + tel + '\n'
    + grab(APP, /function paySmsTo_\(v\)\{[^\n]*\}\n/, 'the portal\'s paySmsTo_') + GSMS + '\nreturn { GSMS_TEXT, GSMS_TITLE, up500_, gSmsText_, gSmsHref_, gSmsRow_ };')();
}
const P = callPage(), W = portalGsms();
const roundUp500 = new Function('num', grab(rd('api/_lib/portal-core.js'), /function roundUp500\(v\) \{[^\n]*\}/, 'the server\'s roundUp500') + '\nreturn roundUp500;')(num);

/* ----------------------------------------------------------------------------------------- the words */
test('the words are the owner\'s own, on both pages, with their four blanks', () => {
  const OWNERS = 'Habari #G.name, unakumbushwa kufuatilia marejesho ya #Customername. Deni lake la Sasa ni #arreas na mkopo uliobaki ni #balance.';
  const want = OWNERS.replace('#G.name', '{g}').replace('#Customername', '{c}').replace('#arreas', '{a}').replace('#balance', '{b}');
  assert.equal(P.GSMS_TEXT, want, 'the phone');
  assert.equal(W.GSMS_TEXT, want, 'the portal');
  assert.equal(P.GSMS_TITLE, W.GSMS_TITLE);
});

test('a figure in the message is rounded up to the next 500, the way every other message rounds, on both pages', () => {
  for (const v of [1, 499, 500, 501, 999, 1000, 29999.5, 30000, 30001, 1234567, '2500.5']) {
    assert.equal(P.up500_(v), W.up500_(v), 'the two pages at ' + v);
    assert.equal(P.up500_(v), roundUp500(v), 'the server\'s own rule at ' + v);
  }
  assert.equal(P.up500_(30001), 30500);
  for (const v of [0, -1, -600, '', null, undefined, 'abc', NaN]) {
    assert.equal(P.up500_(v), 0, 'the phone at ' + String(v));
    assert.equal(W.up500_(v), 0, 'the portal at ' + String(v));
  }
});

test('the message is the owner\'s sentence filled from the row, and leaves out only what is not there', () => {
  assert.equal(W.gSmsText_('Mdhamini Juma', 'Amina Hamisi', 30001, 450000),
    'Habari Mdhamini Juma, unakumbushwa kufuatilia marejesho ya Amina Hamisi. Deni lake la Sasa ni 30,500 na mkopo uliobaki ni 450,000.');
  // no guarantor name: the greeting stands alone
  assert.equal(W.gSmsText_('', 'Amina Hamisi', 1000, 2000), 'Habari, unakumbushwa kufuatilia marejesho ya Amina Hamisi. Deni lake la Sasa ni 1,000 na mkopo uliobaki ni 2,000.');
  // no loan balance on the row: the sentence about it is left out, never written as nought
  for (const none of [null, undefined, '', 0, -5]) {
    assert.equal(W.gSmsText_('G', 'C', 1000, none), 'Habari G, unakumbushwa kufuatilia marejesho ya C. Deni lake la Sasa ni 1,000.', 'balance ' + String(none));
  }
  // nothing owed today but something left to pay: the debt is said as 0
  assert.equal(W.gSmsText_('G', 'C', 0, 5000), 'Habari G, unakumbushwa kufuatilia marejesho ya C. Deni lake la Sasa ni 0 na mkopo uliobaki ni 5,000.');
  // a name is printed as it is written, even when it holds a placeholder or a dollar sign; blanks are run together
  assert.equal(W.gSmsText_('{c} {a}', '$& {b} $1', 700, 900), 'Habari {c} {a}, unakumbushwa kufuatilia marejesho ya $& {b} $1. Deni lake la Sasa ni 1,000 na mkopo uliobaki ni 1,000.');
  assert.equal(W.gSmsText_('  JUMA   B \n', ' AMINA  H ', 500, 0), 'Habari JUMA B, unakumbushwa kufuatilia marejesho ya AMINA H. Deni lake la Sasa ni 500.');
  for (const c of [['Mdhamini Juma', 'Amina Hamisi', 30001, 450000], ['', 'A', 1, null], ['{g}', 'x', 0, 1], [' a  b ', ' c ', '2500.5', '1000']]) {
    assert.equal(P.gSmsText_(...c), W.gSmsText_(...c), 'the two pages say the same: ' + JSON.stringify(c));
  }
});

/* ----------------------------------------------------------------------------- when there is a link at all */
const R = { name: 'AMINA H', gName: 'G ONE', gContact: '0713000001', amt: 30001, bal: 450000 };

test('the link opens the SMS app on the guarantor\'s number with that message, and nothing else', () => {
  const h = P.gSmsHref_(R);
  assert.ok(h.startsWith('sms:+255713000001?body='), h);
  assert.equal(bodyOf(h), P.gSmsText_(R.gName, R.name, R.amt, R.bal));
  assert.equal(W.gSmsHref_(R.gContact, R.gName, R.name, R.amt, R.bal), h, 'the portal builds the same link from the same figures');
  const btn = P.gSmsBtn_(R);
  assert.match(btn, /^<a class="btn smsbtn gsms" href="sms:\+255713000001\?body=/);
  assert.ok(btn.includes('title="' + P.GSMS_TITLE + '"') && btn.includes('aria-label="' + P.GSMS_TITLE + '"'), 'the button says what it does');
});

test('no link without one number of the guarantor, a customer\'s name, a known figure and something owed or left', () => {
  const bad = [{ gContact: '' }, { gContact: null }, { gContact: '0713' }, { gContact: '0713000001/0765111222' }, { name: '' }, { name: '   ' },
    { amt: null }, { amt: '' }, { amt: undefined }, { amt: 0, bal: 0 }, { amt: 0, bal: null }, { amt: -10, bal: -5 }];
  for (const b of bad) {
    const r = { ...R, ...b };
    assert.equal(P.gSmsHref_(r), '', 'the phone: ' + JSON.stringify(b));
    assert.equal(P.gSmsBtn_(r), '', 'the phone draws nothing: ' + JSON.stringify(b));
    assert.equal(W.gSmsHref_(r.gContact, r.gName, r.name, r.amt, r.bal), '', 'the portal: ' + JSON.stringify(b));
  }
  // a loan found by the search that is not yet running has no arrears figure: no button, whatever its stage
  for (const stage of ['application', 'approved', 'disbursed', 'closed']) {
    assert.equal(P.gSmsHref_({ src: 'LOAN', stage, name: 'A', gContact: '0713000001', amt: null }), '', stage);
  }
  assert.equal(P.gSmsHref_(null), '');
  // nothing owed today but money left on the loan: there is still a reminder to send
  assert.notEqual(P.gSmsHref_({ ...R, amt: 0 }), '');
  // the one input that makes encodeURIComponent throw (half of a character pair) draws no button rather than breaking the card
  const broken = { ...R, gName: 'X' + String.fromCharCode(0xD800) };
  assert.doesNotThrow(() => P.gSmsBtn_(broken));
  assert.equal(P.gSmsHref_(broken), '');
  assert.equal(W.gSmsHref_(broken.gContact, broken.gName, broken.name, broken.amt, broken.bal), '');
});

/* ------------------------------------------------------------------------------------- the phone's sheet */
const sheetRow = (over = {}) => ({ ref: '501', name: 'MTEJA 501', team: 'KONGOWE', contact: '0714000501', gName: 'G 501', gContact: '0715000501', amt: 30001, bal: 450000,
  installment: 3000, custStatus: 'Chronic', fuStatus: '', ds: '3-12', disb: '2024-01-05', ...over });
const callRows = html => html.split('<div class="callrow">').slice(1).map(x => x.slice(0, x.indexOf('</div>')));

test('on the phone\'s sheet the reminder sits beside the guarantor\'s own call button', () => {
  const rows = callRows(P.sheetSkeleton(sheetRow()));
  assert.equal(rows.length, 2, 'the customer\'s row and the guarantor\'s');
  assert.ok(!rows[0].includes('gsms'), 'the customer\'s row keeps its own SMS button only');
  const m = rows[1].match(/Mdhamini · 0715000501<\/a><a class="btn smsbtn gsms" href="([^"]*)"/);
  assert.ok(m, rows[1]);
  assert.ok(m[1].startsWith('sms:+255715000501?body='), m[1]);
  assert.equal(bodyOf(m[1]), P.gSmsText_('G 501', 'MTEJA 501', 30001, 450000));
  assert.ok(!P.sheetSkeleton(sheetRow({ gContact: '' })).includes('gsms'), 'no guarantor, no button');
  const two = P.sheetSkeleton(sheetRow({ gContact: '0715000501 / 0765111222' }));
  assert.ok(two.includes('Mdhamini') && !two.includes('gsms'), 'two numbers in the cell keep the call button and draw no message button');
  const odd = P.sheetSkeleton(sheetRow({ name: '"><script>x</script>', gName: '\'<b>"' }));
  assert.ok(!odd.includes('<script>x') && !odd.includes('<b>"'), 'what is written in a box is shown, never run');
  const om = odd.match(/<a class="btn smsbtn gsms" href="([^"]*)"/);
  assert.ok(om, 'the button is still drawn');
  assert.equal(bodyOf(om[1]), P.gSmsText_('\'<b>"', '"><script>x</script>', 30001, 450000), 'and the message carries the names as written');
});

/* ------------------------------------------------------------------------------------- the portal's card */
const SMS_ROW = /^<div class="frow smsrow"><span>Ukumbusho kwa mdhamini \/ Guarantor reminder<\/span><a class="smslink" href="([^"]*)"/;
const rowText = html => { const m = html.match(SMS_ROW); assert.ok(m, 'a reminder row: ' + html.slice(0, 80)); return bodyOf(m[1]); };

test('the portal\'s card takes each figure from its row and fills only what the row does not carry from the register', () => {
  const full = { full_name: 'AMINA H', guarantor_name: 'G ONE', guarantor_contact: '0713000001', arrears: 30001, balance: 450000 };
  assert.equal(rowText(W.gSmsRow_(full, null)), W.gSmsText_('G ONE', 'AMINA H', 30001, 450000));
  assert.ok(W.gSmsRow_(full, null).includes('href="sms:+255713000001?body='));
  const reg = { name: 'OTHER NAME', gName: 'REG G', gContact: '0715000009', arrears: 9000, balance: 12000 };
  assert.equal(rowText(W.gSmsRow_({ full_name: 'AMINA H', arrears: 500 }, reg)), W.gSmsText_('REG G', 'AMINA H', 500, 12000), 'the row wins; the register fills the rest');
  assert.equal(rowText(W.gSmsRow_({ full_name: 'A', guarantor_contact: '0713000001', arrears: 0 }, { arrears: 9000, balance: 4000 })), W.gSmsText_('', 'A', 0, 4000), 'a nought on the row is a figure, not a hole');
  assert.equal(rowText(W.gSmsRow_({ full_name: '', guarantor_contact: '', arrears: null, balance: '' }, reg)), W.gSmsText_('REG G', 'OTHER NAME', 9000, 12000), 'an empty box is a hole');
  assert.equal(W.gSmsRow_({ full_name: 'A', arrears: 100 }, null), '', 'no guarantor, no row');
  assert.equal(W.gSmsRow_({ full_name: 'A', arrears: 100 }), '');
});

/* A card, opened on a stand-in page: drawer() makes new nodes for every card, as the real one does, and the server's answers are held until the test gives them. */
function cardPage({ phone = true } = {}) {
  let nodes = {};
  const node = () => ({ innerHTML: '', textContent: '', disabled: false, value: '', onclick: null, onchange: null, classList: { toggle() {} } });
  const drawer = html => { nodes = {}; for (const m of String(html).matchAll(/\bid="([^"]+)"/g)) nodes[m[1]] = node(); };
  const byId = id => nodes[id] || null;
  const calls = [], loaded = [];
  const srv = (fn, args) => new Promise((res, rej) => calls.push({ fn, args, res, rej }));
  const src = APP.slice(APP.indexOf('function openFollowup(r){'), APP.indexOf('/* THE NUMBER BOX PUTS THE COMPLAINT'));
  const openFollowup = new Function('drawer', 'document', '$', 'srv', 'modLoad_', 'gSmsRow_', 'smsCan_', 'esc', 'money', 'telHref_', 'dnMark_', 'x18Mark_', 'paySmsRow_',
    'FU_STATUSES', 'FU_NEED_DATE', 'FU_NEED_NUMBER', 'chipFor', 'allowed', 'window', 'location', 'closeDrawer', 'render', 'toast', 'xfCard_', 'woCard_', 'impFuBox_',
    src + '\nreturn openFollowup;')(
    drawer, { getElementById: byId }, s => byId(String(s).replace(/^#/, '')), srv, name => { loaded.push(name); return Promise.resolve(); }, W.gSmsRow_, () => phone,
    s => String(s == null ? '' : s), n => String(Number(n) || 0), v => String(v), () => '', () => '', () => '',
    [], [], [], () => '', () => false, {}, {}, () => {}, () => {}, () => {}, () => {}, () => {}, () => {});
  return { openFollowup, byId, calls, loaded, flush: () => new Promise(r => setImmediate(r)) };
}
const REG = { name: 'CUSTOMER A', gName: 'GUARANTOR A', gContact: '0715000001', arrears: 900, balance: 12000 };
const openFor = (page, fn) => page.calls.filter(c => c.fn === fn);

test('a card whose row has no guarantor draws the reminder when the register answers', async () => {
  const page = cardPage();
  page.openFollowup({ ref: 'A1', team: 'KONGOWE', full_name: 'CUSTOMER A', arrears: 900 });
  await page.flush();
  assert.equal(page.byId('gsmsBox').innerHTML, '', 'nothing to show yet');
  openFor(page, 'comments')[0].res({ rows: [], complaints: [], reg: REG });
  await page.flush(); await page.flush();
  assert.equal(rowText(page.byId('gsmsBox').innerHTML), W.gSmsText_('GUARANTOR A', 'CUSTOMER A', 900, 12000));
  assert.ok(page.loaded.includes('gsms'), 'the card\'s own module was asked for');
});

test('a card with a guarantor on its row draws the reminder before the server answers', async () => {
  const page = cardPage();
  page.openFollowup({ ref: 'A2', team: 'KONGOWE', full_name: 'ROW NAME', guarantor_name: 'ROW G', guarantor_contact: '0715000002', arrears: 500 });
  await page.flush();
  assert.equal(rowText(page.byId('gsmsBox').innerHTML), W.gSmsText_('ROW G', 'ROW NAME', 500, null));
  openFor(page, 'comments')[0].res({ rows: [], complaints: [], reg: REG });
  await page.flush(); await page.flush();
  assert.equal(rowText(page.byId('gsmsBox').innerHTML), W.gSmsText_('ROW G', 'ROW NAME', 500, 12000), 'and the balance the row did not carry arrives from the register');
});

test('a slow answer of one card never writes into the card opened after it', async () => {
  const page = cardPage();
  page.openFollowup({ ref: 'A1', team: 'KONGOWE', full_name: 'FIRST CUSTOMER', arrears: 100 });
  const slowHistory = openFor(page, 'comments')[0], slowDemand = openFor(page, 'demandMessage')[0];
  page.openFollowup({ ref: 'B1', team: 'KONGOWE', full_name: 'SECOND CUSTOMER', arrears: 200 });
  await page.flush();
  const box = page.byId('gsmsBox'), hist = page.byId('hist'), note = page.byId('dmNote'), wa = page.byId('dmWa');
  slowHistory.res({ rows: [{ created_by: 'X', comment: 'of the first customer' }], complaints: [], reg: REG });
  slowDemand.res({ whatsapp: 'w', sms: 's', phone: '0700000000', phoneSource: 'team' });
  await page.flush(); await page.flush();
  assert.equal(box.innerHTML, '', 'no reminder of the first customer on the second card');
  assert.equal(hist.innerHTML, '', 'no history of the first customer on the second card');
  assert.equal(note.textContent, '', 'no demand note of the first customer');
  assert.equal(wa.onclick, null, 'no button of the second card wired to the first customer\'s message');
  openFor(page, 'comments')[1].res({ rows: [], complaints: [], reg: { ...REG, name: 'SECOND CUSTOMER', arrears: 200 } });
  openFor(page, 'demandMessage')[1].res({ whatsapp: 'w2', sms: 's2', phone: '0711111111', phoneSource: 'team' });
  await page.flush(); await page.flush();
  assert.equal(rowText(box.innerHTML), W.gSmsText_('GUARANTOR A', 'SECOND CUSTOMER', 200, 12000), 'the second card gets its own');
  assert.match(note.textContent, /0711111111/);
});

test('on a computer the card neither draws the reminder nor fetches the module for it', async () => {
  const page = cardPage({ phone: false });
  page.openFollowup({ ref: 'A1', team: 'KONGOWE', full_name: 'C', guarantor_contact: '0715000002', arrears: 500 });
  openFor(page, 'comments')[0].res({ rows: [], complaints: [], reg: REG });
  await page.flush(); await page.flush();
  assert.equal(page.byId('gsmsBox').innerHTML, '');
  assert.ok(!page.loaded.includes('gsms'), page.loaded.join(','));
});

/* ----------------------------------------------------------------------------------- the server: the upload */
const TODAY = '2026-07-24';                       // a Friday
const NOW = Date.parse('2026-07-24T09:00:00Z');
const ADMIN = { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] };
const noBalance = { missingColumns: { followup_status: ['balance'] } };
const DECK = () => [
  { ref: 'D1', team: 'KONGOWE', full_name: 'ONE', contact: '0712000001', guarantor_name: 'G1', guarantor_contact: '0713000001', status: 'Defaulter', ds: '3/6', dc: 3,
    days_elapsed: 40, other_inst: 40000, arrears: 700, balance: 5000 },
  { ref: 'D2', team: 'KONGOWE', full_name: 'TWO', contact: '0712000002', status: 'Chronic', ds: '1/6', dc: 1, days_elapsed: 120, other_inst: 30000, arrears: 1500, balance: 9000 },
];
/* Every upsert sent to the register, as the column names it carried. */
function watchUpserts(db) {
  const sent = [];
  const from = db.from.bind(db);
  db.from = name => {
    const q = from(name);
    if (name === 'followup_status') { const up = q.upsert.bind(q); q.upsert = (rows, opts) => { sent.push([...new Set(rows.flatMap(r => Object.keys(r)))]); return up(rows, opts); }; }
    return q;
  };
  return sent;
}

test('the upload writes each customer\'s loan balance into the follow-up register', async () => {
  const db = fakeDb({ followup_status: [] });
  assert.equal(await writeFollowupFromDeck(db, DECK(), TODAY), 2);
  const by = Object.fromEntries(db._dump('followup_status').map(r => [r.ref, r]));
  assert.equal(by.D1.balance, 5000);
  assert.equal(by.D2.balance, 9000);
});

test('before the column exists the upload writes the register all the same, and stops sending it', async () => {
  for (const missing of [['balance'], ['balance', 'deck_date'], ['deck_date', 'balance']]) {
    const db = fakeDb({ followup_status: [] }, { missingColumns: { followup_status: missing } });
    const sent = watchUpserts(db);
    assert.equal(await writeFollowupFromDeck(db, DECK(), TODAY), 2, missing.join('+'));
    assert.equal(db._dump('followup_status').length, 2);
    assert.ok(!sent[sent.length - 1].includes('balance'), 'the write that landed: ' + sent[sent.length - 1].join(','));
    const before = sent.length;
    await writeFollowupFromDeck(db, DECK(), TODAY);
    assert.ok(sent.slice(before).every(cols => !cols.includes('balance')), 'the next slice does not offer a column the book has refused: ' + missing.join('+'));
  }
});

test('a book that lacks only the deck stamp still gets the balance: only the balance column is ever taken for the balance', async () => {
  const db = fakeDb({ followup_status: [] }, { missingColumns: { followup_status: ['deck_date'] } });
  const sent = watchUpserts(db);
  assert.equal(await writeFollowupFromDeck(db, DECK(), TODAY), 2);
  assert.ok(sent[sent.length - 1].includes('balance'), 'the write that landed: ' + sent[sent.length - 1].join(','));
  assert.equal(db._dump('followup_status').find(r => r.ref === 'D1').balance, 5000);
  assert.equal(balanceColMissing({ message: 'column followup_status.deck_date does not exist' }), false);
  assert.equal(balanceColMissing({ message: "Could not find the 'balance' column of 'followup_status' in the schema cache" }), true);
});

function retireBook(opts) {
  return fakeDb({
    followup_status: [
      { ref: 'D1', team: 'KONGOWE', full_name: 'ONE', status: 'Defaulter', arrears: 700, balance: 5000 },
      { ref: 'GONE', team: 'KONGOWE', full_name: 'LEFT', status: 'Defaulter', arrears: 400, balance: 2000, last_comment: 'kept' },
    ],
    defaulter_snapshots: [{ id: 'n1', ref: 'D1', team: 'KONGOWE', snapshot_type: 'current', weekday: 'MON', snapshot_date: TODAY, upload_batch: 'new', created_at: TODAY + 'T06:00:00Z' }],
  }, opts);
}

test('a customer who leaves the file keeps neither arrears nor balance, with or without the column', async () => {
  for (const opts of [undefined, noBalance]) {
    const db = retireBook(opts);
    const r = await retireFollowupAfterDeck(db, 'MON', 'new', TODAY);
    assert.equal(r.retired, 1);
    const gone = db._dump('followup_status').find(x => x.ref === 'GONE');
    assert.equal(gone.arrears, null);
    assert.equal(gone.status, null);
    assert.equal(gone.last_comment, 'kept');
    assert.equal(gone.balance, opts ? 2000 : null, opts ? 'a column that is not there is not written' : 'the balance goes with the debt');
  }
});

function rebuildBook(opts) {
  const deckRow = (ref, more) => ({ id: 'r' + ref, ref, team: 'KONGOWE', full_name: 'C ' + ref, contact: '071200000' + ref.slice(-1), status: 'Defaulter', ds: '2/6', dc: 2,
    days_elapsed: 30, other_inst: 1000, arrears: 700, balance: 8000, snapshot_type: 'current', weekday: 'FRI', snapshot_date: TODAY, upload_batch: 'b', created_at: TODAY + 'T06:00:00Z', ...more });
  return fakeDb({
    teams: [{ team: 'KONGOWE' }],
    defaulter_snapshots: [deckRow('M1'), deckRow('B2', { balance: 6000 })],
    followup_status: [{ ref: 'B2', team: 'KONGOWE', status: null, arrears: null, last_comment: 'kept' }],
    settings: [],
  }, opts);
}

test('the admin\'s restore of the register brings the balance back with the debt, with or without the column', async () => {
  for (const opts of [undefined, noBalance]) {
    const db = rebuildBook(opts);
    const r = await portalApi(db, ADMIN, 'rebuildFollowup', {}, NOW);
    assert.equal(r.added + r.restored, 2, JSON.stringify(r));
    const by = Object.fromEntries(db._dump('followup_status').map(x => [x.ref, x]));
    assert.equal(by.M1.arrears, 700);
    assert.equal(by.B2.arrears, 700);
    assert.equal(by.M1.balance, opts ? undefined : 8000);
    assert.equal(by.B2.balance, opts ? undefined : 6000);
  }
});

test('clearing the stale register blanks the balance too, with or without the column', async () => {
  for (const opts of [undefined, noBalance]) {
    const db = fakeDb({ teams: [{ team: 'KONGOWE' }], settings: [], followup_status: [
      { ref: 'OLD1', team: 'KONGOWE', full_name: 'X', status: 'Defaulter', arrears: 100, balance: 5000, deck_date: '2026-06-01', updated_at: '2026-06-01T05:00:00Z' },
      { ref: 'NEW1', team: 'KONGOWE', full_name: 'Y', status: 'Defaulter', arrears: 100, balance: 5000, deck_date: TODAY, updated_at: TODAY + 'T05:00:00Z' },
    ] }, opts);
    const preview = await portalApi(db, ADMIN, 'followupClean', {}, NOW);
    assert.equal(preview.stale, 1, JSON.stringify(preview));
    const done = await portalApi(db, ADMIN, 'followupClean', { confirm: true }, NOW);
    assert.equal(done.applied, true);
    const by = Object.fromEntries(db._dump('followup_status').map(x => [x.ref, x]));
    assert.equal(by.OLD1.arrears, null);
    assert.equal(by.OLD1.balance, opts ? 5000 : null);
    assert.equal(by.NEW1.balance, 5000);
  }
});

/* --------------------------------------------------------------------------- the server: the portal's card */
function cardBook(opts) {
  return fakeDb({
    teams: [{ team: 'KONGOWE' }, { team: 'MBAGALA' }],
    settings: [],
    followup_status: [
      { ref: '555', team: 'KONGOWE', full_name: 'DEF GUY', guarantor_name: 'G DEF', guarantor_contact: '0715000001', arrears: 900, balance: 12000, status: 'Defaulter' },
      { ref: '556', team: 'KONGOWE', full_name: 'NO GUARANTOR', arrears: 900, balance: 12000, status: 'Defaulter' },
    ],
    followup_comments: [], complaints: [],
  }, opts);
}

test('the card\'s history answers with what the register holds of the guarantor and the balance', async () => {
  const d = await portalApi(cardBook(), ADMIN, 'comments', { ref: '555' }, NOW);
  assert.deepEqual(d.reg, { name: 'DEF GUY', gName: 'G DEF', gContact: '0715000001', arrears: 900, balance: 12000 });
  assert.equal((await portalApi(cardBook(), ADMIN, 'comments', { ref: '556' }, NOW)).reg, null, 'no guarantor, nothing to add');
  const before = await portalApi(cardBook(noBalance), ADMIN, 'comments', { ref: '555' }, NOW);
  assert.deepEqual(before.reg, { name: 'DEF GUY', gName: 'G DEF', gContact: '0715000001', arrears: 900, balance: null }, 'a book without the column still answers');
});

test('a person who holds other teams is refused the card, with or without the column', async () => {
  const other = { code: 'B', name: 'X', role: 'MANAGER', teams: ['MBAGALA'], tabs: ['followup'] };
  for (const opts of [undefined, noBalance]) {
    await assert.rejects(() => portalApi(cardBook(opts), other, 'comments', { ref: '555' }, NOW), e => /do not have access to team/i.test(e.message));
  }
});

test('when the register read for the reminder fails for another reason, the wall is still read by the team alone', async () => {
  const broken = { missingColumns: { followup_status: ['guarantor_contact'] } };
  const other = { code: 'B', name: 'X', role: 'MANAGER', teams: ['MBAGALA'], tabs: ['followup'] };
  await assert.rejects(() => portalApi(cardBook(broken), other, 'comments', { ref: '555' }, NOW), e => /do not have access to team/i.test(e.message));
  const mine = { code: 'C', name: 'Y', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['followup'] };
  const d = await portalApi(cardBook(broken), mine, 'comments', { ref: '555' }, NOW);
  assert.equal(d.reg, null, 'the card comes, without the reminder\'s details');
});

/* ------------------------------------------------------------------------------ the server: the call app */
function phoneBook(opts, extra = {}) {
  const deck = (ref, type, more) => ({ id: type[0] + ref, ref, full_name: 'C ' + ref, contact: '0714000' + ref.slice(-3), team: 'KONGOWE', arrears: 1000, status: 'Defaulter',
    ds: '2/6', dc: 2, days_elapsed: 1, disb_date: '2026-07-21', snapshot_type: type, weekday: 'FRI', snapshot_date: TODAY, upload_batch: 'b' + type, created_at: TODAY + 'T04:00:00Z', ...more });
  return fakeDb({
    teams: [{ team: 'KONGOWE', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: 'ASHA JUMA', team_code: 'KON123' }],
    access_codes: [{ code: 'LEAD1', name: 'ASHA JUMA', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: [] }, { code: 'EARLY1', name: 'JUMA ISSA', role: 'EARLY COLLECTION', teams: ['KONGOWE'], tabs: [] }],
    settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'ASSIGN_ACTIVE', value: 'BIKE,MANAGER,GMO' }, { key: 'ASSIGN_BUCKET_DAYS', value: '2' }],
    repayment_snapshots: [{ ref: '111', full_name: 'AMINA H', contact: '0712000001', guarantor_name: 'G ONE', guarantor_contact: '0713000001', team: 'KONGOWE', payment_expected: 1000,
      arrears: 0, balance: 77000, todays_status: 'UNPAID', due_summary: '2/6', snapshot_type: 'today', snapshot_date: TODAY, upload_batch: 'e1', created_at: TODAY + 'T04:00:00Z' }],
    defaulter_snapshots: [
      deck('901', 'initial', { balance: 40000 }), deck('901', 'current', { arrears: 600, balance: 44000 }),
      deck('902', 'initial', { balance: 30000 }), deck('902', 'current', { arrears: 1000 }),
      deck('903', 'initial', { balance: 9000 }),                      // not on the later file: cleared
    ],
    followup_status: [
      { ref: '555', team: 'KONGOWE', full_name: 'DEF GUY', contact: '0714000001', guarantor_name: 'G DEF', guarantor_contact: '0715000001', arrears: 900, rejesho: 100, balance: 33000,
        status: 'Defaulter', fu_status: '', ds: '3-6', days_elapsed: 12 },
      { ref: '556', team: 'KONGOWE', full_name: 'NO BALANCE', contact: '0714000002', arrears: 800, rejesho: 100, status: 'Defaulter', fu_status: '', ds: '3-6', days_elapsed: 12 },
      { ref: 'S1', team: 'KONGOWE', full_name: 'NEAR WIN', contact: '0712000777', arrears: 900, rejesho: 100, balance: 21000, status: 'Defaulter', ds: '5-6' },
    ],
    followup_comments: [], loans: [], call_users: [], call_logs: [], received_payments: [],
    staff_registry: [{ id: 'ST001/2026', name: 'JUMA ISSA', phone: '0712999999', status: 'Active', role: 'Field Officer - KONGOWE' }],
    ...extra,
  }, opts);
}
async function register(db, who) {
  _clearWidgetCache();
  const args = who === 'officer' ? ['d1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026']
    : who === 'early' ? ['d1', '', '', 'EARLY1', '0712999999'] : ['d1', '', '', 'LEAD1', '0788111222'];
  await callApi(db, 'api_callRegister', args, NOW);
}
const byRef = d => Object.fromEntries((d.rows || []).map(r => [r.ref, r]));

test('the call app\'s lists, search and near-wins carry the balance to the sheet, and only when there is one', async () => {
  let db = phoneBook();
  await register(db, 'officer');
  const def = byRef(await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW));
  assert.equal(def['555'].bal, 33000);
  assert.equal(def['555'].gContact, '0715000001');
  assert.ok(!('bal' in def['556']), 'no balance, no figure');
  const today = byRef(await callApi(db, 'api_callList', ['d1', 'today'], NOW));
  assert.equal(today['111'].bal, 77000);
  const found = byRef(await callApi(db, 'api_callFind', ['d1', 'DEF GUY'], NOW));
  assert.equal(found['555'].bal, 33000);
  db = phoneBook();
  await register(db, 'early');
  const early = await callApi(db, 'api_callList', ['d1', 'today'], NOW);
  assert.equal(byRef(early)['S1'].bal, 21000, JSON.stringify(early.singles));
});

test('the Expected defaulter list carries the later file\'s balance, and a cleared customer none', async () => {
  const db = phoneBook();
  await register(db, 'leader');
  const d = await callApi(db, 'api_callList', ['d1', 'expdf', 'team'], NOW);
  const rows = byRef(d);
  assert.equal(rows['901'].bal, 44000, JSON.stringify(Object.keys(rows)));
  assert.ok(rows['903'], 'the cleared customer is still on the day\'s list');
  assert.ok(!('bal' in rows['903']), 'with no balance: the morning\'s is not today\'s');
});

test('on a book that has not had the column added, every list still comes and asks for it once', async () => {
  const db = phoneBook(noBalance);
  await register(db, 'officer');
  const asked = [];
  const from = db.from.bind(db);
  db.from = name => {
    const q = from(name);
    if (name === 'followup_status') { const sel = q.select.bind(q); q.select = (cols, o) => { asked.push(String(cols)); return sel(cols, o); }; }
    return q;
  };
  const def = byRef(await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW));
  assert.equal(def['555'].gContact, '0715000001', 'the list is whole');
  assert.ok(!('bal' in def['555']));
  const found = byRef(await callApi(db, 'api_callFind', ['d1', 'DEF GUY'], NOW));
  assert.ok(found['555'], 'the search answers too');
  assert.equal(byRef(await callApi(db, 'api_callList', ['d1', 'today'], NOW))['111'].bal, 77000, 'the sheet\'s own balance does not need the register');
  await callApi(db, 'api_callList', ['d1', 'defaulters'], NOW);
  const naming = asked.filter(c => /\bbalance\b/.test(c));
  // the paging reader tries a refused read once more without its sort, so the first list asks twice; nothing after it asks again for five minutes
  assert.equal(naming.length, 2, 'asked for on the first list only: ' + JSON.stringify(asked));
  assert.deepEqual(asked.slice(0, 2), naming, 'and those are the first two reads');
});
