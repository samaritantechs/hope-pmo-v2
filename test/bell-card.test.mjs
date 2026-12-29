/* A TAP ON A NOTIFICATION OPENS THE CUSTOMER'S CARD (docs/HANDOFF.md Part 194).

     "Clicking a notification should open customer card" -- the owner, 2 Dec 2026

   The bell's items already carry the customer's REF and team (api/_lib/notify.js). What was missing was the tap. This file holds:

     1. the phone page's two functions RUN in a sandbox: where the phone looks for the row first (its own lists, an exact REF, a copy), when the server is asked (once, only
        when no list holds the customer, never twice for one item at once), what is opened (the row whose REF is exactly the item's, never a longer REF that came with it) and what
        is said when it cannot be (a toast, the bell staying open);
     2. the portal page's two functions RUN the same way (the click asks findCustomer once; a customer on no deck still gets a card, and a complaint's "who" is never taken for
        the customer's name);
     3. the page's structure: an item with a REF is a button, one without is only read; nothing is asked when the bell draws; the page asks the book from exactly two places
        (the search's pause and this tap);
     4. the SERVER through both real doors: the REF each notification carries finds its customer (the phone's search and the portal's Find), one row of exactly that REF, a
        customer who has left the defaulters file included, and a viewer of another team is not given the customer.

   Nothing here adds a read to /api/upload: the tap asks for what it needs (an Expected customer, whose card the search brings back with no arrears, is also looked for in the lists the search box
   loads), and the bell's own answer is the one it always was. The page in a real browser is
   tools/browser-checks/call-bell-card.mjs and tools/browser-checks/portal-bell-card.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callApi } = await import('../api/_lib/call-core.js');
const { portalApi } = await import('../api/_lib/portal-core.js');

const rd = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const CALL = rd('public/call.html'), APP = rd('public/app.html');
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const fnText = (src, name) => {
  const i = src.indexOf('function ' + name + '(');
  assert.ok(i >= 0, name + ' is on the page');
  const j = src.indexOf('\n}\n', i);
  assert.ok(j > i, name + ' ends where a function ends');
  return src.slice(i, j + 2);
};
const tick = () => new Promise(r => setImmediate(r));
const el = (attrs = {}) => {
  const c = new Set();
  return { classes: c, classList: { add: x => c.add(x), remove: x => c.delete(x), contains: x => c.has(x) }, getAttribute: k => (k in attrs ? attrs[k] : null) };
};
const deferred = () => { let res, rej; const p = new Promise((a, b) => { res = a; rej = b; }); return { p, res, rej }; };

/* ---------------------------------------------------------------------------------------------------- 1. the phone page's functions, RUN */
function phone(opts = {}) {
  const log = { srv: [], toast: [], open: [], lists: 0 };
  const sb = vm.createContext({
    ensureAllSources_: () => { log.lists++; return (opts.lists || (() => Promise.resolve()))(); },
    S: { rows: opts.rows || [], cache: opts.cache || {} }, DEV: 'dev-1',
    cloneRow_: r => Object.assign({}, r),
    srv: (...a) => { log.srv.push(a); return (opts.srv || (() => Promise.resolve({ ok: true, rows: [] })))(...a); },
    toast: (...a) => log.toast.push(a),
    openSheet: (...a) => log.open.push(a),
  });
  vm.runInContext('var BELL_OPEN = ' + (opts.open === false ? 'false' : 'true') + '; var BELL_ASKING_ = {};\n' + fnText(CALL, 'bellRowOf_') + '\n' + fnText(CALL, 'bellCard_'), sb);
  return { sb, log, bellOpen: () => vm.runInContext('BELL_OPEN', sb), setBellOpen: v => vm.runInContext('BELL_OPEN = ' + v, sb),
    asking: () => JSON.parse(vm.runInContext('JSON.stringify(BELL_ASKING_)', sb)),
    tap: (ref, e) => vm.runInContext('bellCard_', sb)(ref, e), look: ref => vm.runInContext('bellRowOf_', sb)(ref) };
}

test('PHONE: the row is looked for where the phone already holds it, by an EXACT REF, in the Def list first, and it is a copy', () => {
  const p = phone({
    cache: { defaulters: [{ ref: '600', name: 'DEF ROW' }, { ref: '12345', name: 'LONGER REF' }, { ref: '555', name: 'FROM DEF' }],
      today: [{ ref: '700', name: 'TODAY ROW' }, { ref: '555', name: 'FROM TODAY' }], tomorrow: [{ ref: '800', name: 'TOMORROW ROW' }], expdf: [{ ref: '950', name: 'EXPDEF ROW' }] },
    rows: [{ ref: '900', name: 'ON SCREEN' }, { ref: '555', name: 'FROM SCREEN' }],
  });
  assert.equal(p.look('600').name, 'DEF ROW');
  assert.equal(p.look('700').name, 'TODAY ROW'); assert.equal(p.look('800').name, 'TOMORROW ROW'); assert.equal(p.look('950').name, 'EXPDEF ROW');
  assert.equal(p.look('900').name, 'ON SCREEN', 'a row the list on screen holds (a search result among them)');
  assert.equal(p.look('555').name, 'FROM DEF', 'a customer in several lists: the Def list\'s row (the bell is about follow-ups), then the screen\'s, then the other lists');
  assert.equal(p.look('1234'), null, 'a part of a REF is not the REF');
  assert.equal(p.look('12345').name, 'LONGER REF'); assert.equal(p.look('123456'), null);
  assert.equal(p.look('nobody'), null);
  const got = p.look('600'); got.name = 'CHANGED';
  assert.equal(p.look('600').name, 'DEF ROW', 'a copy: opening the card never changes the list\'s own row');
  // numbers and text are the same REF
  assert.equal(phone({ cache: { defaulters: [{ ref: 600, name: 'NUMERIC' }] } }).look('600').name, 'NUMERIC');
});

test('PHONE: a customer the phone holds opens at once and asks the server NOTHING', async () => {
  const p = phone({ cache: { defaulters: [{ ref: '600', name: 'DEF ROW' }] } });
  const e = el();
  p.tap('600', e);
  await tick();
  assert.equal(p.log.srv.length, 0, 'no request at all');
  assert.equal(p.log.open.length, 1);
  assert.equal(p.log.open[0][0], '600'); assert.equal(p.log.open[0][1].name, 'DEF ROW', 'the sheet is opened ON the row the phone holds');
  assert.equal(p.bellOpen(), false, 'the bell is no longer the open sheet (it would redraw into the card)');
  assert.equal(e.classes.size, 0);
});

test('PHONE: a customer no list holds is asked for ONCE, the way the search asks, and the row of exactly that REF opens', async () => {
  const d = deferred();
  const p = phone({ srv: () => d.p });
  const e = el();
  p.tap('601', e); p.tap('601', e); p.tap(' 601 ', e);                    // three taps while the first is on its way
  assert.equal(p.log.srv.length, 1, 'one request, however many taps');
  assert.deepEqual(p.log.srv[0], ['api_callFind', 'dev-1', '601'], 'the search\'s own call, with the REF as the search');
  assert.equal(e.classes.has('busy'), true, 'the item shows it is being asked for');
  assert.deepEqual(p.asking(), { 601: true });
  d.res({ ok: true, rows: [{ ref: '6010', name: 'A LONGER REF THAT CAME WITH IT' }, { ref: '601', name: 'THE CUSTOMER', noBook: true }, { ref: '1601', name: 'ANOTHER' }] });
  await tick();
  assert.equal(p.log.open.length, 1);
  assert.equal(p.log.open[0][0], '601'); assert.equal(p.log.open[0][1].name, 'THE CUSTOMER', 'the row whose REF is exactly the item\'s, never a longer REF that matched the search');
  assert.equal(p.bellOpen(), false);
  assert.equal(e.classes.has('busy'), false, 'not busy any more');
  assert.deepEqual(p.asking(), {});
  assert.equal(p.log.toast.length, 0);
});

test('PHONE: a customer in none of the officer\'s books says so, and the bell stays open and can be tried again', async () => {
  const p = phone({ srv: () => Promise.resolve({ ok: true, rows: [{ ref: '6019', name: 'NOT THE SAME' }] }) });
  const e = el();
  p.tap('601', e);
  await tick();
  assert.equal(p.log.open.length, 0, 'nothing opens for somebody else\'s REF');
  assert.equal(p.log.toast.length, 1);
  assert.match(p.log.toast[0][0], /Mteja huyu hayupo kwenye vitabu vyako sasa\. \/ This customer is not in your books now\./);
  assert.equal(p.log.toast[0][1], true, 'said as an error');
  assert.equal(p.bellOpen(), true, 'the bell is still the open sheet');
  assert.equal(e.classes.has('busy'), false); assert.deepEqual(p.asking(), {});
  p.tap('601', e); await tick();
  assert.equal(p.log.srv.length, 2, 'a second try asks again: nothing was remembered as failed');
});

test('PHONE: a failed request, and an answer that is not ok, are said in words and clear the busy mark', async () => {
  const p = phone({ srv: () => Promise.reject(new Error('Imeshindikana kupakia. / Could not load.')) });
  const e = el();
  p.tap('601', e); await tick();
  assert.equal(p.log.toast.length, 1); assert.match(p.log.toast[0][0], /Could not load/); assert.equal(p.log.toast[0][1], true);
  assert.equal(e.classes.has('busy'), false); assert.deepEqual(p.asking(), {}); assert.equal(p.bellOpen(), true);
  const q = phone({ srv: () => Promise.resolve({ ok: false, error: 'DEVICE_NOT_REGISTERED' }) });
  q.tap('601', el()); await tick();
  assert.match(q.log.toast[0][0], /Simu hii haijasajiliwa\. \/ This handset is not registered\./);
  const r = phone({ srv: () => Promise.resolve({ ok: false }) });
  r.tap('601', el()); await tick();
  assert.match(r.log.toast[0][0], /Imeshindikana kupakia\. \/ Could not load\./);
  const s = phone({ srv: () => Promise.resolve(null) });
  s.tap('601', el()); await tick();
  assert.match(s.log.toast[0][0], /Could not load/, 'an empty answer is a failure too, never a card');
  assert.equal(s.log.open.length + r.log.open.length + q.log.open.length, 0);
});

test('PHONE: if the bell was closed while the card was being asked for, nothing opens under the officer, and nothing is said', async () => {
  const d = deferred();
  const p = phone({ srv: () => d.p });
  p.tap('601', el());
  p.setBellOpen(false);                       // the officer closed the sheet
  d.res({ ok: true, rows: [{ ref: '601', name: 'THE CUSTOMER' }] });
  await tick();
  assert.equal(p.log.open.length, 0); assert.equal(p.log.toast.length, 0); assert.deepEqual(p.asking(), {});
});

test('PHONE: an item with no REF does nothing; a REF with blanks around it is the REF', async () => {
  const p = phone({ cache: { defaulters: [{ ref: '600', name: 'DEF ROW' }] } });
  p.tap('', el()); p.tap(null, el()); p.tap(undefined, el()); p.tap('   ', el());
  await tick();
  assert.equal(p.log.srv.length + p.log.open.length + p.log.toast.length, 0);
  p.tap('  600  ', el()); await tick();
  assert.equal(p.log.open.length, 1);
});

test('PHONE: an Expected customer\'s card with no arrears on it is looked for in the officer\'s lists (the list\'s row has the guarantor) before it opens; any other card loads no list', async () => {
  const cache = {};
  const thin = { ref: '601', name: 'THIN', noBook: true, amt: null, src: 'EXP' };
  const p = phone({ cache, srv: () => Promise.resolve({ ok: true, rows: [thin] }),
    lists: () => { cache.today = [{ ref: '601', name: 'FROM TODAY', amt: 5000, gContact: '0715000601' }]; return Promise.resolve(); } });
  p.tap('601', el()); await tick();
  assert.equal(p.log.lists, 1, 'the lists are loaded once, the way the search box loads them');
  assert.equal(p.log.open.length, 1); assert.equal(p.log.open[0][1].name, 'FROM TODAY'); assert.equal(p.log.open[0][1].gContact, '0715000601');
  const q = phone({ srv: () => Promise.resolve({ ok: true, rows: [thin] }) });
  q.tap('601', el()); await tick();
  assert.equal(q.log.lists, 1); assert.equal(q.log.open[0][1].name, 'THIN', 'no list has the customer: the found card opens as it is');
  const r = phone({ srv: () => Promise.resolve({ ok: true, rows: [{ ref: '601', name: 'OWES', amt: 100, src: 'DEF' }] }) });
  r.tap('601', el()); await tick();
  assert.equal(r.log.lists, 0, 'a card that has its arrears needs no list'); assert.equal(r.log.open[0][1].name, 'OWES');
  const g = phone({ srv: () => Promise.resolve({ ok: true, rows: [{ ref: '601', name: 'LEFT THE FILE', noBook: true, amt: null, src: 'DEF' }] }) });
  g.tap('601', el()); await tick();
  assert.equal(g.log.lists, 0, 'a customer who has left the defaulters file is on no list: nothing is loaded'); assert.equal(g.log.open.length, 1);
  const n = phone({ srv: () => Promise.resolve({ ok: true, rows: [] }) });
  n.tap('601', el()); await tick();
  assert.equal(n.log.lists, 0); assert.equal(n.log.toast.length, 1);
  // while the lists are on their way the item stays busy and a second tap does nothing
  const d = deferred();
  const w = phone({ srv: () => Promise.resolve({ ok: true, rows: [thin] }), lists: () => d.p });
  const e = el();
  w.tap('601', e); await tick();
  assert.deepEqual(w.asking(), { 601: true }); assert.equal(e.classes.has('busy'), true);
  w.tap('601', e); await tick();
  assert.equal(w.log.srv.length, 1);
  d.res(); await tick();
  assert.equal(w.log.open.length, 1); assert.deepEqual(w.asking(), {}); assert.equal(e.classes.has('busy'), false);
});

/* ---------------------------------------------------------------------------------------------------- 2. the portal page's functions, RUN */
function portal(opts = {}) {
  const log = { srv: [], toast: [], open: [] };
  const sb = vm.createContext({
    srv: (...a) => { log.srv.push(a); return (opts.srv || (() => Promise.resolve({ decks: [], expected: [] })))(...a); },
    toast: (...a) => log.toast.push(a),
    openFollowup: r => log.open.push(r),
  });
  vm.runInContext('var BELL_CARD_BUSY_ = {};\n' + fnText(APP, 'bellCardRow_') + '\n' + fnText(APP, 'bellCard_'), sb);
  return { sb, log, busy: () => JSON.parse(vm.runInContext('JSON.stringify(BELL_CARD_BUSY_)', sb)), click: e => vm.runInContext('bellCard_', sb)(e),
    row: (d, ref, team, name) => JSON.parse(JSON.stringify(vm.runInContext('bellCardRow_', sb)(d, ref, team, name))) };
}

test('PORTAL: the row the card opens on is the latest deck row of exactly that REF, else the expected row, else the name and team the notification carried', () => {
  const p = portal();
  const deck = { where: 'Defaulter', date: '2026-07-24', team: 'KONGOWE', ref: '603', name: 'MDAIWA WA MBALI', contact: '0714000603', guarantor_name: 'MDHAMINI', guarantor_contact: '0715000603', status: 'Chronic', ds: '4-12', arrears: 48000, onToday: true };
  const exp = { where: 'Expected', date: '2026-07-24', team: 'KONGOWE', ref: '603', name: 'FROM THE SHEET', contact: '0714000603', status: 'UNPAID', ds: '4-12', arrears: 7000 };
  const d = { decks: [{ ref: '6031', name: 'A LONGER REF' }, deck], expected: [exp] };
  const r = p.row(d, '603', 'KONGOWE', 'NAME FROM THE NOTIFICATION');
  assert.equal(r.full_name, 'MDAIWA WA MBALI'); assert.equal(r.ref, '603'); assert.equal(r.arrears, 48000); assert.equal(r.contact, '0714000603');
  assert.equal(r.guarantor_name, 'MDHAMINI'); assert.equal(r.status, 'Chronic'); assert.equal(r.ds, '4-12'); assert.equal(r.team, 'KONGOWE');
  assert.equal(p.row({ decks: [], expected: [exp] }, '603', 'KONGOWE', '').full_name, 'FROM THE SHEET', 'no deck row: the expected sheet\'s');
  assert.equal(p.row({ decks: [{ ref: '6031', name: 'X' }], expected: [] }, '603', 'KONGOWE', 'MDAIWA').full_name, 'MDAIWA', 'a longer REF is not the customer');
  const none = p.row({ decks: [], expected: [] }, '603', 'KONGOWE', 'MDAIWA WA MBALI');
  assert.deepEqual([none.ref, none.team, none.full_name], ['603', 'KONGOWE', 'MDAIWA WA MBALI']);
  assert.match(none.status, /Si mdaiwa kwa sasa \/ Not on the current decks/, 'a customer on no deck says so instead of printing an arrears figure of nothing');
  assert.equal('arrears' in none, false, 'and no arrears figure is made up');
  assert.equal(p.row(null, '603', 'T', '').ref, '603', 'an empty answer is still a card');
});

test('PORTAL: a click asks findCustomer ONCE for the REF, opens the card, and a second click while it is on its way does nothing; a complaint\'s "who" is not the customer\'s name', async () => {
  const d = deferred();
  const p = portal({ srv: () => d.p });
  const e = el({ 'data-ref': ' 603 ', 'data-team': 'KONGOWE', 'data-kind': 'complaint', 'data-who': 'THE COMPLAINANT' });
  p.click(e); p.click(e);
  assert.equal(p.log.srv.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(p.log.srv[0])), ['findCustomer', { q: '603' }], 'the Find customer screen\'s own call, the REF as the search');
  assert.equal(e.classes.has('nbusy'), true); assert.deepEqual(p.busy(), { 603: true });
  d.res({ decks: [], expected: [] });
  await tick();
  assert.equal(p.log.open.length, 1);
  assert.equal(p.log.open[0].ref, '603'); assert.equal(p.log.open[0].team, 'KONGOWE');
  assert.equal(p.log.open[0].full_name, '', 'the complainant is not the customer: no name is made up (the card then shows the REF)');
  assert.equal(e.classes.has('nbusy'), false); assert.deepEqual(p.busy(), {});
  // a comment's or a promise's "who" IS the customer's name
  const q = portal({});
  q.click(el({ 'data-ref': '700', 'data-team': 'KONGOWE', 'data-kind': 'promise', 'data-who': 'MDAIWA WA SABA' })); await tick();
  assert.equal(q.log.open[0].full_name, 'MDAIWA WA SABA');
  const c = portal({});
  c.click(el({ 'data-ref': '701', 'data-team': 'KONGOWE', 'data-kind': 'comment', 'data-who': 'MDAIWA WA NANE' })); await tick();
  assert.equal(c.log.open[0].full_name, 'MDAIWA WA NANE');
});

test('PORTAL: a failed look-up is said and clears the busy mark; an item with no REF does nothing', async () => {
  const p = portal({ srv: () => Promise.reject(new Error('Imeshindikana kupakia. / Could not load.')) });
  const e = el({ 'data-ref': '603', 'data-team': 'T' });
  p.click(e); await tick();
  assert.equal(p.log.toast.length, 1); assert.match(p.log.toast[0][0], /Could not load/); assert.equal(p.log.toast[0][1], true);
  assert.equal(e.classes.has('nbusy'), false); assert.deepEqual(p.busy(), {}); assert.equal(p.log.open.length, 0);
  p.click(e); await tick();
  assert.equal(p.log.srv.length, 2, 'asks again on the next click');
  const n = portal({});
  n.click(el({})); n.click(el({ 'data-ref': '   ' })); await tick();
  assert.equal(n.log.srv.length, 0);
});

/* ---------------------------------------------------------------------------------------------------- 3. the pages' structure */
test('PAGES: an item with a REF is a button and one without is only read; nothing is asked when the bell draws; the book is asked from two places only', () => {
  const phoneDraw = noComments(fnText(CALL, 'bellDraw'));
  assert.match(phoneDraw, /var oref = String\(x\.ref == null \? '' : x\.ref\)\.trim\(\);/, 'the phone: the item\'s REF decides');
  assert.match(phoneDraw, /\(oref \? ' tap' \+ \(BELL_ASKING_\[oref\] \? ' busy' : ''\) : ''\)/);
  assert.match(phoneDraw, /\(oref \? ' data-ref="' \+ esc\(oref\) \+ '" role="button" tabindex="0"/);
  assert.match(phoneDraw, /role="button" tabindex="0" aria-label="Fungua kadi ya mteja \/ Open the customer card"'/, 'and it says what it opens, in both languages');
  assert.match(phoneDraw, /\.notifItem\.tap'\), function\(el\)\{/, 'wired at every draw');
  assert.match(phoneDraw, /el\.onclick = function\(\)\{ bellCard_\(el\.getAttribute\('data-ref'\), el\); \};/);
  assert.match(phoneDraw, /e\.key === 'Enter' \|\| e\.key === ' '/, 'and by keyboard');
  assert.equal((phoneDraw.match(/srv\(/g) || []).length, 1, 'the draw asks only for "Mark all read" (a tap on that button), never for a customer');
  assert.ok(/srv\('api_callNotifSeen'/.test(phoneDraw));
  assert.ok(!/api_callFind/.test(noComments(fnText(CALL, 'bellRefresh')) + noComments(fnText(CALL, 'bellOpen')) + phoneDraw), 'the bell\'s refresh, opening and drawing never ask the book');
  const portalOpen = noComments(fnText(APP, 'bellOpen'));
  assert.match(portalOpen, /var oref = String\(i\.ref == null \? '' : i\.ref\)\.trim\(\);/, 'the portal: the same');
  assert.match(portalOpen, /\(oref \? ' tap' \+ \(BELL_CARD_BUSY_\[oref\] \? ' nbusy' : ''\) : ''\)/);
  assert.match(portalOpen, /data-ref="' \+ esc\(oref\) \+ '" data-team="' \+ esc\(i\.team \|\| ''\) \+ '" data-kind="' \+ esc\(i\.kind \|\| ''\) \+ '" data-who="' \+ esc\(i\.who \|\| ''\)/);
  assert.match(portalOpen, /'" role="button" tabindex="0" aria-label="Fungua kadi ya mteja \/ Open the customer card"'/, 'a button for a screen reader and a tab stop');
  assert.match(portalOpen, /querySelectorAll\('#notifList \.nrow\.tap'\)/);
  assert.match(portalOpen, /el\.onclick = function\(\)\{ bellCard_\(el\); \};/);
  assert.ok(!/findCustomer/.test(portalOpen + noComments(fnText(APP, 'bellRefresh'))), 'the portal\'s bell never asks for a customer until a click');
  // the phone asks the book from two places and no more: the search's pause and this tap
  const callCode = noComments(CALL);
  assert.equal(callCode.split("'api_callFind'").length - 1, 2);
  // the portal asks findCustomer from the Find screen and from this click
  assert.equal(noComments(APP).split("srv('findCustomer'").length - 1, 2);
  // `openSheet` takes a row it is given, and every other caller still passes the REF alone
  const open = noComments(fnText(CALL, 'openSheet'));
  assert.match(open, /function openSheet\(ref, given\)\{/); assert.match(open, /var r = given \|\| null;/);
  assert.match(open, /if \(!r\) for \(var i=0;i<S\.rows\.length;i\+\+\)/);
  // the sheet's own look-ups do not depend on the row being in the list on screen
  assert.ok(!/S\.rows\[[^\]]+\]\.ref\s*===?\s*String\(S\.curRef\)/.test(callCode));
  // styles: the chevron, the busy state, and on the portal a name that does not collide with the page's progress bar (.busy)
  assert.match(CALL, /\.notifItem\.tap\{cursor:pointer;position:relative;padding-right:32px/);
  assert.match(CALL, /\.notifItem\.tap\.busy\{opacity:\.55\}/);
  assert.match(APP, /\.nrow\.tap\{cursor:pointer;position:relative;padding-right:30px\}/);
  assert.match(APP, /\.nrow\.tap\.nbusy\{opacity:\.55\}/);
  assert.ok(!/\.nrow\.tap\.busy/.test(APP), '.busy is the portal\'s progress bar');
  assert.doesNotMatch(portalOpen + phoneDraw, /write-?off|kufuta deni/i, 'no word of the write-off on a screen anybody can open');
});

/* ---------------------------------------------------------------------------------------------------- 4. the server, through both real doors */
const NOW = Date.parse('2026-07-24T09:00:00Z');                 // Friday noon EAT
const TODAY = '2026-07-24';
function book() {
  const snap = (ref, name, team, arrears, extra = {}) => ({ ref, full_name: name, team, contact: '07140' + ref, guarantor_name: 'MDHAMINI WA ' + ref, guarantor_contact: '07150' + ref,
    status: 'Chronic', ds: '4-12', arrears, snapshot_type: 'current', weekday: 'FRI', snapshot_date: TODAY, upload_batch: 'b1', created_at: TODAY + 'T05:00:00Z', ...extra });
  return {
    teams: [{ team: 'KONGOWE', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'KON123' },
      { team: 'MBAGALA', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'MBA456' }],
    access_codes: [], settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
    staff_registry: [{ id: 'ST001/2026', name: 'JUMA ISSA', phone: '0712999999', status: 'Active', role: 'Field Officer - KONGOWE' }],
    repayment_snapshots: [], loans: [], call_users: [], call_logs: [], received_payments: [], customer_locations: [],
    defaulter_snapshots: [snap('603', 'MDAIWA WA MBALI', 'KONGOWE', 48000), snap('555', 'MDAIWA WA KARIBU', 'KONGOWE', 900), snap('777', 'MDAIWA WA MBAGALA', 'MBAGALA', 5000)],
    complaints: [
      { id: 1, ref: '555', team: 'KONGOWE', complainant: 'MDAIWA WA KARIBU', details: 'anasema alilipa', category: 'Payment', created_at: TODAY + 'T05:30:00Z', logged_by: 'JUMA ISSA' },
      { id: 2, ref: '', team: 'KONGOWE', complainant: 'MTU MWINGINE', details: 'lalamiko bila REF', category: 'Service', created_at: TODAY + 'T05:40:00Z', logged_by: 'JUMA ISSA' }],
    followup_comments: [
      { id: 10, ref: '601', team: 'KONGOWE', full_name: 'ALIYEMALIZA DENI', comment: 'amelipa yote', fu_status: 'REJESHO LIMELIWA', created_by: 'JUMA ISSA', created_at: TODAY + 'T05:10:00Z' }],
    followup_status: [
      { ref: '555', team: 'KONGOWE', full_name: 'MDAIWA WA KARIBU', contact: '0714000555', guarantor_name: 'MDHAMINI WA 555', guarantor_contact: '0715000555', arrears: 900, rejesho: 100, status: 'Defaulter', fu_status: '', ds: '5-6', days_elapsed: 12, disb_date: '2026-01-09', updated_at: TODAY + 'T05:00:00Z' },
      { ref: '601', team: 'KONGOWE', full_name: 'ALIYEMALIZA DENI', contact: '0714000601', guarantor_name: 'MDHAMINI WA 601', guarantor_contact: '0715000601', arrears: null, rejesho: 200, status: null, fu_status: 'REJESHO LIMELIWA', ds: '11-12', days_elapsed: 80, updated_at: TODAY + 'T05:00:00Z' },
      { ref: '603', team: 'KONGOWE', full_name: 'MDAIWA WA MBALI', contact: '0714000603', guarantor_name: 'MDHAMINI WA 603', guarantor_contact: '0715000603', arrears: 48000, rejesho: 6000, status: 'Chronic', fu_status: 'AMETOA AHADI', ds: '4-12', days_elapsed: 140, disb_date: '2024-06-05', promise_date: TODAY, promise_amt: 5000, comment_by: 'JUMA ISSA', comment_at: TODAY + 'T04:00:00Z', updated_at: TODAY + 'T05:00:00Z' }],
  };
}

test('SERVER, the call door: the REF each notification carries finds its customer in the phone\'s search, as one row of exactly that REF, for all three kinds of item', async () => {
  const db = fakeDb(book());
  const warn = console.warn; console.warn = () => {};
  try {
    await callApi(db, 'api_callRegister', ['dF', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
    const bell = await callApi(db, 'api_callNotifications', ['dF'], NOW);
    assert.equal(bell.ok !== false, true, JSON.stringify(bell).slice(0, 200));
    const items = bell.items || [];
    assert.deepEqual([...new Set(items.map(i => i.kind))].sort(), ['comment', 'complaint', 'promise'], 'a comment, a complaint and a promise are on the bell');
    const withRef = items.filter(i => String(i.ref || '').trim());
    assert.equal(items.some(i => !String(i.ref || '').trim()), true, 'the complaint with no REF is on the bell too (and is only read)');
    assert.deepEqual(withRef.map(i => i.ref).sort(), ['555', '601', '603'], 'a complaint on 555, a comment on 601, a promise for 603');
    for (const it of withRef) {
      const f = await callApi(db, 'api_callFind', ['dF', it.ref], NOW);
      assert.equal(f.ok, true, it.kind + ' ' + it.ref);
      const hits = f.rows.filter(r => String(r.ref) === String(it.ref));
      assert.equal(hits.length, 1, 'exactly one row of REF ' + it.ref + ' (' + it.kind + '): ' + JSON.stringify(f.rows.map(r => r.ref)));
      assert.ok(hits[0].name, 'it carries the customer\'s name');
    }
    const owing = (await callApi(db, 'api_callFind', ['dF', '603'], NOW)).rows.find(r => r.ref === '603');
    assert.equal(owing.amt, 48000, 'the promise\'s customer arrives with the debt, as the Def tab draws it');
    const left = (await callApi(db, 'api_callFind', ['dF', '601'], NOW)).rows.find(r => r.ref === '601');
    assert.ok(left.noBook || /Si mdaiwa kwa sasa/.test(String(left.note || '')), 'a customer who has left the defaulters file is found, and says so');
    assert.match(String(left.note || ''), /Si mdaiwa kwa sasa/);
    assert.equal(left.amt == null || left.amt === 0, true, 'and no debt is printed for them');
    // the bell's own answer cost what it always did: the tap added nothing to it
    const again = await callApi(db, 'api_callNotifications', ['dF'], NOW);
    assert.deepEqual(again.items.map(i => i.id), items.map(i => i.id), 'the same bell');
  } finally { console.warn = warn; }
});

test('SERVER, the call door: a guarantor whose number the index keeps under someone else is still on the card the search builds, with its SMS in reach', async () => {
  const b = book();
  // a long REF, as real ones are; and another customer of the team has, as their OWN number, the number that is this one's guarantor: the index keeps one name per number (customers first), so it has no guarantor for this one
  const reg = (ref, name, contact, extra) => ({ ref, team: 'KONGOWE', full_name: name, contact, arrears: 3000, rejesho: 500, status: 'Chronic', fu_status: '', ds: '1-12', days_elapsed: 3, updated_at: TODAY + 'T05:00:00Z', ...extra });
  b.followup_status.push(reg('62100000901', 'MDAIWA WA REF NDEFU', '0714000901', { guarantor_name: 'MDHAMINI WA NDEFU', guarantor_contact: '0715000901' }), reg('62100000902', 'MTEJA MWINGINE', '0715000901', {}));
  const db = fakeDb(b);
  const warn = console.warn; console.warn = () => {};
  try {
    await callApi(db, 'api_callRegister', ['dF', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
    const row = (await callApi(db, 'api_callFind', ['dF', '62100000901'], NOW)).rows.find(r => r.ref === '62100000901');
    assert.equal(row.gName, 'MDHAMINI WA NDEFU'); assert.equal(row.gContact, '715000901', 'the index\'s own form of the number'); assert.equal(row.amt, 3000, 'and the arrears the SMS says');
  } finally { console.warn = warn; }
});

test('SERVER, the call door: a customer on today\'s Expected sheet comes back from the search thin (no arrears, marked EXP), and the list that the tap then loads has the arrears and the guarantor', async () => {
  const b = book();
  b.repayment_snapshots.push({ ref: '62100000905', full_name: 'MTEJA WA LEO', team: 'KONGOWE', contact: '0714000905', guarantor_name: 'MDHAMINI WA LEO', guarantor_contact: '0715000905',
    payment_expected: 7000, arrears: 2000, todays_status: 'UNPAID', due_summary: '1-12', snapshot_type: 'today', snapshot_date: TODAY, upload_batch: 't1', created_at: TODAY + 'T05:00:00Z' });
  const db = fakeDb(b);
  const warn = console.warn; console.warn = () => {};
  try {
    await callApi(db, 'api_callRegister', ['dF', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], NOW);
    const thin = (await callApi(db, 'api_callFind', ['dF', '62100000905'], NOW)).rows.find(r => r.ref === '62100000905');
    assert.equal(thin.src, 'EXP'); assert.equal(thin.amt, null, 'the search has no arrears for an Expected customer, which is why the tap looks in the lists');
    const row = (await callApi(db, 'api_callList', ['dF', 'today'], NOW)).rows.find(r => r.ref === '62100000905');
    assert.equal(row.amt, 2000); assert.equal(row.gContact, '0715000905'); assert.equal(row.gName, 'MDHAMINI WA LEO');
  } finally { console.warn = warn; }
});

test('SERVER, the portal door: findCustomer by the notification\'s REF gives the customer\'s deck row to a viewer of that team and nothing to a viewer of another team', async () => {
  const db = fakeDb(book());
  const mine = { code: 'L1', name: 'KONGOWE LEADER', role: 'LEADER', teams: ['KONGOWE'], tabs: [] };
  const other = { code: 'L2', name: 'MBAGALA LEADER', role: 'LEADER', teams: ['MBAGALA'], tabs: [] };
  const d = await portalApi(db, mine, 'findCustomer', { q: '603' }, NOW);
  assert.equal(d.decks.length, 1);
  assert.equal(d.decks[0].ref, '603'); assert.equal(d.decks[0].name, 'MDAIWA WA MBALI'); assert.equal(d.decks[0].arrears, 48000); assert.equal(d.decks[0].team, 'KONGOWE');
  const none = await portalApi(db, other, 'findCustomer', { q: '603' }, NOW);
  assert.equal(none.count, 0, 'scope is at the database: a viewer of another team is not given the customer');
  assert.equal(none.decks.length + none.expected.length, 0);
});

test('SERVER, the portal door: an Expected customer\'s row carries the guarantor, so the card the notification opens has the guarantor\'s call and SMS', async () => {
  const b = book();
  b.repayment_snapshots.push({ ref: '62100000905', full_name: 'MTEJA WA LEO', team: 'KONGOWE', contact: '0714000905', guarantor_name: 'MDHAMINI WA LEO', guarantor_contact: '0715000905',
    payment_expected: 7000, arrears: 2000, todays_status: 'UNPAID', due_summary: '1-12', snapshot_type: 'today', snapshot_date: TODAY, upload_batch: 't1', created_at: TODAY + 'T05:00:00Z' });
  const db = fakeDb(b);
  const mine = { code: 'L1', name: 'KONGOWE LEADER', role: 'LEADER', teams: ['KONGOWE'], tabs: [] };
  const d = await portalApi(db, mine, 'findCustomer', { q: '62100000905' }, NOW);
  assert.equal(d.expected.length, 1);
  assert.equal(d.expected[0].guarantor_name, 'MDHAMINI WA LEO'); assert.equal(d.expected[0].guarantor_contact, '0715000905'); assert.equal(d.expected[0].arrears, 2000);
  const p = portal();
  const r = p.row(d, '62100000905', 'KONGOWE', 'MTEJA WA LEO');
  assert.equal(r.guarantor_contact, '0715000905', 'the drawer is opened on a row that has the guarantor');
});
