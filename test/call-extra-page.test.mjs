/* THE EXTRA FOLLOWUP CHECKLIST ON THE PHONE'S SHEET, THE PAGE (handbook Part 180) -- the card the phone's page draws and the module public/mod/callextra.js it fetches, RUN here against stand-ins.

     "Why 18+ has no extra followup" -- the owner, 30 Nov 2026, with the phone's sheet of a customer who wears the circled 18

   What is held (the server's side is test/call-extra.test.mjs, the real page in a real browser is tools/browser-checks/call-extra.mjs):
     - THE CARD IS THERE FROM THE FIRST MOMENT AND COSTS NOTHING UNTIL TAPPED: a sheet whose row wears the 18 carries the card between the facts and the history; a sheet whose row does not,
       carries none; nothing in the sheet's own code, or in the card's, asks the server for the checklist or even names its functions (only the module does, after a tap);
     - the module is fetched once, by `hxScript_`, on the first tap, with the build in its address, and a second tap while it loads fetches nothing more; a file that cannot be fetched is said and the
       button comes back; a tap on a card that is already drawn only folds it; a sheet that moved on is not drawn on;
     - the card draws the SERVER's answer: the seven reasons and the limits come from the answer, never from the module; a locked checklist is shown and cannot be edited; everything a person typed is
       drawn as TEXT; a new paper is named by an id made when it was chosen;
     - NOT ONE WORD OF WHAT STAFF MUST NOT READ is in the module, in the card's code, or in anything they draw, in any state (test/staff-words.mjs), comments included;
     - the module is plain ES5 (the Android app's older web views read it). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { findWords } from './staff-words.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(ROOT, 'public/mod/callextra.js'), 'utf8');
const CALL = fs.readFileSync(path.join(ROOT, 'public/call.html'), 'utf8');
const require = createRequire(import.meta.url);
const W = await import('../api/_lib/writeoff.js');

const REASONS = W.REASONS.map(r => ({ n: r.n, sw: r.sw, en: r.en }));
const LIMITS = { files: W.FILE_MAX, bytes: W.FILE_MAX_BYTES, comment: W.COMMENT_MAX };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const row = (over = {}) => ({ ref: '501', team: 'KONGOWE', full_name: 'MTEJA 501', chronic_date: '2025-05-29', months: 18, arrears: 30000, reasons: [], comment: '', marked_by: null, marked_at: null, updated_by: null, updated_at: null, ...over });
/** An answer of api_callExtraCase, in the shape the server gives staff (writeoff.js staffOf_). */
const ANS = (over = {}) => ({ on: true, note: null, ref: '501', today: '2026-11-30', date: '2026-11-30', candidate: true, onFile: true, case: false, locked: false, lockedNote: null, reasons: REASONS, limits: LIMITS,
  canEdit: true, files: [], row: row(), ...over });
const FILE = (id, name, over = {}) => ({ id, name, mime: 'image/jpeg', bytes: 2048, uploaded_by: 'JUMA ISSA', uploaded_at: '2026-11-30T08:00:00Z', ...over });

/** The module, run in an empty window. `extra` adds to the page's globals (srv, DEV, toast, S...). */
function loadModule(extra = {}) {
  const ctx = { esc, DEV: 'dev1', S: { curRef: '501' }, toast: () => {}, srv: () => Promise.reject(new Error('no server in this test')), console, Promise, setTimeout, clearTimeout, Uint8Array, Math, Number, String, Array, Object, JSON,
    ...extra };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: 'callextra.js' });
  return ctx;
}

/* ---------------------------------------------------------------------- the module's source */
test('THE MODULE IS PLAIN ES5 AND HAS NOT ONE WORD STAFF MUST NOT READ, COMMENTS INCLUDED', () => {
  const acorn = require('acorn');
  assert.doesNotThrow(() => acorn.parse(SRC, { ecmaVersion: 5 }), 'callextra.js is ES5: no arrow, no let, no const, no template text (the Android app\'s older web views read it)');
  assert.deepEqual(findWords(SRC), [], 'a word of the write-off or of the audit\'s own vocabulary is in the module\'s source (a comment is a place a person can read)');
  assert.ok(!/[^\x00-\x7F]/.test(SRC), 'plain ASCII: every other character is written as an escape, as the rest of the pages are');
  assert.ok(SRC.length < 24000, 'the module is small enough for a phone on mobile data (' + SRC.length + ' bytes)');
});

test('THE CARD\'S OWN CODE IN THE PHONE PAGE HAS NONE OF THOSE WORDS EITHER, AND NAMES NONE OF THE FIVE FUNCTIONS: only the module, after a tap, knows them', () => {
  const block = CALL.slice(CALL.indexOf('THE EXTRA FOLLOWUP CHECKLIST ON THE SHEET'), CALL.indexOf('function openSheet'));
  assert.ok(block.length > 800 && block.includes('function hxCard_') && block.includes('function hxOpen_'), 'the slice holds the card\'s code (' + block.length + ' bytes)');
  assert.deepEqual(findWords(block), [], 'a word staff must not read is in the card\'s code in the phone page');
  assert.ok(!/api_callExtra/.test(CALL), 'the page itself never names a checklist function: only public/mod/callextra.js does');
  assert.equal((CALL.match(/'\/mod\/callextra\.js\?v='/g) || []).length, 1, 'the module is fetched from one place, the one function that fetches it');
  assert.equal((CALL.match(/hxScript_\(\)\.then\(/g) || []).length, 1, 'and that function is called once, from the open handler');
  assert.equal((CALL.match(/hxOpen_\(\)/g) || []).length, 2, 'the open handler is the card\'s inline onclick and its own definition');
  assert.equal((CALL.match(/hxCard_\(/g) || []).length, 2, 'the card is built in one place and asked for in one: its definition and the sheet');
});

/* ---------------------------------------------------------------------- the card on the sheet */
function sheetPage() {
  const sheetSrc = CALL.slice(CALL.indexOf('function sheetSkeleton'), CALL.indexOf('function historyHtml'));
  const cardSrc = CALL.slice(CALL.indexOf('function hxCard_'), CALL.indexOf('function hxScript_'));
  assert.ok(sheetSrc.startsWith('function sheetSkeleton') && cardSrc.startsWith('function hxCard_'), 'the slices hold the sheet builder and the card');
  const helpers = CALL.slice(CALL.indexOf('function statusChip'), CALL.indexOf('/* ================= native bridge'));
  return new Function('esc', 'money', 'telHref', 'locIcons_', 'dnMark_', 'x18Mark_', 'S',
    helpers + '\n' + cardSrc + '\n' + sheetSrc + '\nreturn { sheetSkeleton, hxCard_ };')(esc, v => String(v), v => String(v), () => '', () => '', () => '', { boot: { fuStatuses: [] } });
}
const ROWX = { ref: '501', name: 'MTEJA 501', team: 'KONGOWE', contact: '0714000501', gName: 'G 501', gContact: '0715000501', amt: 30000, installment: 3000, custStatus: 'Chronic', fuStatus: '', ds: '3-12', disb: '2024-01-05' };

test('A SHEET WHOSE ROW WEARS THE 18 CARRIES THE CARD BETWEEN THE FACTS AND THE HISTORY, CLOSED, AND A SHEET WHOSE ROW DOES NOT CARRIES NONE', () => {
  const { sheetSkeleton, hxCard_ } = sheetPage();
  const withCard = sheetSkeleton({ ...ROWX, x18: 1 });
  assert.ok(withCard.includes('id="hxBox"') && withCard.includes('data-ref="501"') && withCard.includes('onclick="hxOpen_()"') && withCard.includes('id="hxBody"'), 'the card, its REF, its handler and its empty body');
  const at = s => withCard.indexOf(s);
  assert.ok(at('Mdhamini') >= 0 && at('id="hxBox"') > at('Mdhamini \u00B7') && at('id="hxBox"') < at('Historia / History'), 'it sits after the facts and the call buttons and before the history');
  assert.match(withCard, /id="hxBody"><\/div>/, 'its body is EMPTY: nothing is asked for, and nothing is drawn, until a tap');
  assert.ok(withCard.includes('Ufuatiliaji wa ziada / Extra followup') && withCard.includes('Fungua / Open'));
  for (const none of [{ ...ROWX }, { ...ROWX, x18: 0 }, { ...ROWX, x18: undefined }, { ...ROWX, dn: 1 }]) {
    const plain = sheetSkeleton(none);
    assert.ok(!plain.includes('hxBox') && !plain.includes('hxOpen_') && !plain.includes('Extra followup'), 'no card for a row without the 18: ' + JSON.stringify(none));
  }
  // the card names nothing but itself and its button; a REF with markup is text
  const odd = hxCard_({ ref: '5"><img src=x onerror=alert(1)>' });
  assert.ok(!odd.includes('<img') && odd.includes('&quot;&gt;&lt;img'), 'the REF is escaped');
  assert.deepEqual(findWords(withCard), [], 'nothing of the audit on the sheet');
});

test('THE SHEET\'S OWN CODE MAKES NO REQUEST FOR THE CHECKLIST: openSheet and sheetSkeleton never touch it; only the card\'s tap does', () => {
  const open = CALL.slice(CALL.indexOf('function openSheet'), CALL.indexOf('function sheetSkeleton'));
  const skel = CALL.slice(CALL.indexOf('function sheetSkeleton'), CALL.indexOf('function historyHtml'));
  assert.ok(open.length > 500 && skel.length > 500);
  assert.ok(!/\bHX\b|hxOpen_|hxScript_|Extra/.test(open), 'openSheet knows nothing of the checklist');
  assert.equal((skel.match(/hx[A-Z]\w*_?\(/g) || []).join(','), 'hxCard_(', 'the skeleton asks for the card and nothing else of it');
  const noComments = CALL.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\'"`])\/\/.*$/gm, '$1');
  assert.ok(!/callextra/.test(noComments.replace(/function hxScript_[\s\S]*?\n\}\n/, '')), 'only hxScript_ names the file (comments aside)');
  assert.equal((CALL.match(/HX\.open\(/g) || []).length, 1, 'and only the tap\'s handler reaches HX.open');
});

/* ---------------------------------------------------------------------- the tap: fetch the file once, then open */
function tapPage({ curRef = '501' } = {}) {
  const block = CALL.slice(CALL.indexOf('var HX_LOADING_ = null;'), CALL.indexOf('function openSheet'));
  const scripts = [], toasts = [];
  const box = { attrs: { 'data-ref': '501' }, getAttribute(k) { return this.attrs[k]; } };
  const tog = { disabled: false, textContent: 'Fungua / Open' };
  const ctx = {
    $: sel => (sel === '#hxBox' ? box : sel === '#hxTog' ? tog : null),
    document: { body: { contains: el => el === box }, head: { appendChild(sc) { scripts.push(sc); } }, createElement: () => ({}) },
    S: { curRef }, toast: (m, bad) => toasts.push({ m, bad }), CALL_BUILD: '2026-11-30-d', encodeURIComponent, HC_API_BASE: '',
  };
  ctx.window = ctx;                                        // the page's globals ARE window's, so a bare HX is window.HX
  vm.createContext(ctx);
  vm.runInContext(block, ctx, { filename: 'call.html (the checklist card)' });
  return { api: { hxOpen_: () => ctx.hxOpen_(), hxScript_: () => ctx.hxScript_() }, scripts, toasts, box, tog, win: ctx, S: ctx.S };
}
const tick = () => new Promise(r => setTimeout(r, 0));

test('THE FIRST TAP FETCHES THE MODULE ONCE, WITH THE BUILD IN ITS ADDRESS, THEN OPENS THE CARD FOR THAT CUSTOMER; A SECOND TAP WHILE IT LOADS FETCHES NOTHING MORE', async () => {
  const t = tapPage();
  const opened = [];
  t.api.hxOpen_();
  t.api.hxOpen_();                                                    // a second tap while it loads (the button is off, but a double-fired touch is the same thing)
  assert.equal(t.scripts.length, 1, 'one script tag');
  assert.equal(t.scripts[0].src, '/mod/callextra.js?v=2026-11-30-d', 'the module, with the page\'s build');
  assert.equal(t.tog.disabled, true); assert.match(t.tog.textContent, /Inapakia/, 'the button says it is loading');
  t.win.HX = { open: (box, ref) => { opened.push([box === t.box, ref]); return Promise.resolve(); }, drawn: () => false, toggle: () => assert.fail('nothing is drawn yet') };
  t.scripts[0].onload();
  await tick();
  assert.deepEqual(opened, [[true, '501']], 'the module is told which card and which customer, once');
  t.api.hxOpen_();                                                    // a later tap on a card that is not drawn yet asks the module again, never a second tag
  assert.equal(t.scripts.length, 1, 'the module is in: no second fetch');
});

test('A TAP ON A CARD THAT IS ALREADY DRAWN ONLY FOLDS IT: no fetch, no request', () => {
  const t = tapPage();
  const toggled = [];
  t.win.HX = { open: () => assert.fail('no request'), drawn: b => b === t.box, toggle: b => toggled.push(b === t.box) };
  t.api.hxOpen_();
  assert.deepEqual(toggled, [true]); assert.equal(t.scripts.length, 0);
  assert.equal(t.tog.disabled, false, 'the button is left alone');
});

test('A MODULE THAT CANNOT BE FETCHED IS SAID, IN WORDS, THE BUTTON COMES BACK, AND THE NEXT TAP TRIES AGAIN', async () => {
  const t = tapPage();
  t.api.hxOpen_();
  t.scripts[0].onerror();
  await tick();
  assert.equal(t.toasts.length, 1); assert.equal(t.toasts[0].bad, true);
  assert.match(t.toasts[0].m, /Imeshindikana kupakia sehemu hii/); assert.deepEqual(findWords(t.toasts[0].m), []);
  assert.equal(t.tog.disabled, false); assert.equal(t.tog.textContent, 'Fungua / Open');
  t.api.hxOpen_();
  assert.equal(t.scripts.length, 2, 'a failed fetch is not remembered: the next tap asks again');
  // a file that loads and does not define the module is the same
  t.scripts[1].onload();
  await tick();
  assert.equal(t.toasts.length, 2); assert.match(t.toasts[1].m, /Imeshindikana kufungua/);
});

test('A SHEET THAT MOVED ON WHILE THE MODULE LOADED IS NOT DRAWN ON', async () => {
  const t = tapPage();
  let opened = 0;
  t.api.hxOpen_();
  t.S.curRef = '999';                                                  // the officer opened another customer's sheet
  t.win.HX = { open: () => { opened++; return Promise.resolve(); }, drawn: () => false, toggle() {} };
  t.scripts[0].onload();
  await tick();
  assert.equal(opened, 0, 'the checklist is not opened for the old sheet');
});

/* ---------------------------------------------------------------------- what the module draws */
const ALL_STATES = () => [
  ['fresh', ANS()],
  ['ticked with a comment and a name', ANS({ case: true, row: row({ reasons: [1, 3], comment: 'Amefariki.', marked_by: 'JUMA ISSA', marked_at: '2026-11-29T08:00:00Z', updated_by: 'ASHA JUMA', updated_at: '2026-11-30T09:00:00Z' }) })],
  ['papers', ANS({ case: true, files: [FILE('a1', 'cheti.jpg'), FILE('b2', 'barua.pdf', { mime: 'application/pdf', bytes: 400000 })], row: row({ reasons: [2] }) })],
  ['locked', ANS({ case: true, locked: true, canEdit: false, lockedNote: W.LOCKED_STAFF, files: [FILE('a1', 'cheti.jpg')], row: row({ reasons: [1], comment: 'x' }) })],
  ['not allowed to edit', ANS({ case: true, canEdit: false, row: row({ reasons: [4] }) })],
  ['left the file', ANS({ case: true, onFile: false, row: row({ reasons: [7] }) })],
  ['other limits', ANS({ limits: { files: 3, bytes: 204800, comment: 100 } })],
];

test('THE SECTION DRAWS THE SERVER\'S SEVEN REASONS IN THE OWNER\'S ORDER AND WORDS, THE TICKS, THE COMMENT AND THE LIMITS OF THE ANSWER, AND NOTHING FROM THE MODULE ITSELF', () => {
  const { HX } = loadModule();
  const fresh = HX.sectionHtml(ANS());
  const nums = [...fresh.matchAll(/class="hxcb" data-n="(\d)"/g)].map(m => Number(m[1]));
  assert.deepEqual(nums, [1, 2, 3, 4, 5, 6, 7], 'seven boxes, in the owner\'s order');
  for (const r of REASONS) assert.ok(fresh.includes('<b>' + r.n + '</b> \u00B7 ' + r.sw + ' / ' + r.en), 'reason ' + r.n + ' in its Swahili and English: ' + r.sw);
  assert.ok(!/ checked/.test(fresh) && !/ disabled/.test(fresh.replace(/<textarea[^>]*>/, '')), 'a fresh checklist has nothing ticked and nothing disabled');
  assert.match(fresh, /id="hxSave"/); assert.match(fresh, /id="hxDirty"/); assert.match(fresh, /class="hxdirty hide"/, 'the unsaved mark is hidden until something changes');
  assert.match(fresh, /Hakuna faili bado\. \/ No papers yet\./);
  assert.match(fresh, /Hadi faili 5, 600 KB kila moja/);
  assert.match(fresh, /id="hxAdd"[^>]*>[^<]*<input type="file" id="hxFile" accept="image\/jpeg,image\/png,application\/pdf,image\/\*"/, 'a photo or a PDF; the phone offers its camera and its files');
  assert.match(fresh, /maxlength="4000"/);
  // the module owns no number: a different answer changes what is drawn
  const other = HX.sectionHtml(ANS({ limits: { files: 3, bytes: 204800, comment: 100 }, reasons: REASONS.slice(0, 2) }));
  assert.match(other, /Hadi faili 3, 200 KB kila moja/); assert.match(other, /maxlength="100"/);
  assert.deepEqual([...other.matchAll(/data-n="(\d)"/g)].map(m => Number(m[1])), [1, 2], 'only the reasons the server sent');
  const done = HX.sectionHtml(ANS({ case: true, row: row({ reasons: [1, 3], comment: 'Amefariki.', marked_by: 'JUMA ISSA', marked_at: '2026-11-29T08:00:00Z', updated_by: 'ASHA JUMA', updated_at: '2026-11-30T09:00:00Z' }) }));
  assert.deepEqual([...done.matchAll(/data-n="(\d)"( checked)?/g)].filter(m => m[2]).map(m => Number(m[1])), [1, 3], 'the ticks of the answer, and only those');
  assert.match(done, /<textarea[^>]*>Amefariki\.<\/textarea>/);
  assert.match(done, /Aliyeweka \/ Marked by JUMA ISSA \u00B7 2026-11-29 \u00B7 mwisho \/ last ASHA JUMA 2026-11-30/);
});

test('A LOCKED CHECKLIST IS SHOWN AND CANNOT BE EDITED: every box and the comment are off, no Save, no way to add or take off a paper, the words say to keep following the customer up; papers can still be opened', () => {
  const { HX } = loadModule();
  const lockedHtml = HX.sectionHtml(ANS({ case: true, locked: true, canEdit: false, lockedNote: W.LOCKED_STAFF, files: [FILE('a1', 'cheti.jpg')], row: row({ reasons: [1], comment: 'x' }) }));
  assert.equal((lockedHtml.match(/class="hxcb"[^>]*disabled/g) || []).length, 7, 'all seven boxes are off');
  assert.match(lockedHtml, /<textarea[^>]* disabled>/);
  assert.ok(!/id="hxSave"/.test(lockedHtml) && !/id="hxAdd"/.test(lockedHtml) && !/data-hx-drop/.test(lockedHtml), 'no Save, no add, no remove');
  assert.match(lockedHtml, /data-hx-open="a1"/);
  assert.match(lockedHtml, /endelea kumfuatilia mteja kama kawaida/);
  const noEdit = HX.sectionHtml(ANS({ case: true, canEdit: false, row: row({ reasons: [4] }) }));
  assert.ok(!/id="hxSave"/.test(noEdit) && !/id="hxAdd"/.test(noEdit) && (noEdit.match(/class="hxcb"[^>]*disabled/g) || []).length === 7, 'a person who may not edit sees the same, without the lock note');
  assert.ok(!/class="hxlock"/.test(noEdit));
  // a contradictory answer (the server never sends one): a locked checklist reads locked whatever canEdit says
  const both = HX.sectionHtml(ANS({ case: true, locked: true, canEdit: true, lockedNote: W.LOCKED_STAFF, files: [FILE('a1', 'cheti.jpg')], row: row({ reasons: [1], comment: 'x' }) }));
  assert.equal(both, lockedHtml, 'locked wins over canEdit: the card reads exactly as the locked one');
});

test('MAY THIS CHECKLIST BE CHANGED has one definition: the section and the paper refresh read the same rule, nothing else reads canEdit', () => {
  const code = SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/[^\n]*/g, '$1');
  assert.equal((code.match(/canEdit/g) || []).length, 1, 'canEdit is read in one place, the definition itself');
  assert.equal((code.match(/editable_\(/g) || []).length, 3, 'the definition is made once and asked twice (the section, the refresh of the papers)');
});

test('PAPERS: each has Open and (when editable) Remove, a size in KB with a floor of 1, who added it; the chip says when the customer has left the file', () => {
  const { HX } = loadModule();
  const html = HX.filesHtml([FILE('a1', 'cheti.jpg', { bytes: 10 }), FILE('b2', 'barua.pdf', { bytes: 400000, uploaded_by: null })], true);
  assert.match(html, /data-hx-open="a1"/); assert.match(html, /data-hx-drop="b2"/);
  assert.match(html, /cheti\.jpg <span[^>]*>\u00B7 1 KB \u00B7 JUMA ISSA/, 'a tiny paper reads 1 KB, never 0, and says who added it');
  assert.match(html, /barua\.pdf <span[^>]*>\u00B7 391 KB</);
  assert.ok(!/data-hx-drop/.test(HX.filesHtml([FILE('a1', 'x.jpg')], false)), 'no remove when it cannot be edited');
  assert.match(HX.sectionHtml(ANS({ onFile: false })), /AMEONDOKA KWENYE FAILI \/ LEFT THE FILE/);
  assert.ok(!/AMEONDOKA/.test(HX.sectionHtml(ANS())), 'and nothing of the kind while the customer is on the file');
});

test('EVERYTHING A PERSON TYPED IS DRAWN AS TEXT: a comment, a file name, who marked it, a reason\'s words and the lock note with markup in them', () => {
  const { HX } = loadModule();
  const EVIL = '<img src=x onerror=alert(1)>"\'&';
  const html = HX.sectionHtml(ANS({ case: true, locked: true, canEdit: false, lockedNote: EVIL, reasons: [{ n: 1, sw: EVIL, en: EVIL }], files: [FILE('a"1', EVIL, { uploaded_by: EVIL })],
    row: row({ reasons: [1], comment: EVIL, marked_by: EVIL, marked_at: EVIL, updated_by: EVIL, updated_at: EVIL }) }));
  assert.ok(!/<img/.test(html), 'no tag from a typed value ever reaches the page as a tag');
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;&quot;&#39;&amp;'), 'it is there, as text');
  assert.ok(!/data-hx-open="a"1"/.test(html), 'an id with a quote cannot break out of its attribute');
});

test('NOT ONE WORD STAFF MUST NOT READ IS IN ANYTHING THE MODULE DRAWS, IN ANY STATE', () => {
  const { HX } = loadModule();
  for (const [name, d] of ALL_STATES()) assert.deepEqual(findWords(HX.sectionHtml(d)), [], name + ' carries a word staff must not read');
  assert.deepEqual(findWords(HX.filesHtml([FILE('a1', 'cheti.jpg')], true)), []);
});

/* ---------------------------------------------------------------------- the papers' own helpers */
test('A PAPER IS NAMED BY AN ID MADE WHEN IT WAS CHOSEN: a UUID, never the same twice, with or without the browser\'s crypto', () => {
  const RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  const { HX } = loadModule({ crypto: { getRandomValues: a => { for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); return a; } } });
  const seen = new Set();
  for (let i = 0; i < 300; i++) { const id = HX.newId(); assert.match(id, RE); seen.add(id); }
  assert.equal(seen.size, 300);
  const bare = loadModule({ crypto: undefined });                      // no crypto at all: a UUID still
  for (let i = 0; i < 50; i++) assert.match(bare.HX.newId(), RE);
  const broken = loadModule({ crypto: { getRandomValues() { throw new Error('no'); } } });
  assert.match(broken.HX.newId(), RE, 'a crypto that throws is no reason not to have an id');
});

test('A CHOSEN FILE THAT IS NEITHER A PHOTO NOR A PDF, AND A PDF OVER THE LIMIT, ARE REFUSED IN WORDS BEFORE A BYTE IS READ; A PDF IS SENT AS IT IS', async () => {
  let reads = 0;
  class FR { readAsDataURL() { reads++; setTimeout(() => { this.result = 'data:application/octet-stream;base64,JVBERi0xLjQ='; this.onload(); }, 0); } }
  const { HX } = loadModule({ FileReader: FR });
  const refused = async (file, re) => { await assert.rejects(HX.prepare(file, 614400), e => re.test(e.message) && !findWords(e.message).length, JSON.stringify(file)); };
  await refused({ name: 'x.txt', type: 'text/plain', size: 10 }, /Aina ya faili hairuhusiwi/);
  await refused({ name: 'big.pdf', type: 'application/pdf', size: 614401 }, /PDF ni kubwa mno \(zaidi ya 600 KB\)/);
  await refused({ name: 'big.PDF', type: '', size: 700000 }, /PDF ni kubwa mno/);
  assert.equal(reads, 0, 'nothing was read for a refused file');
  const ok = await HX.prepare({ name: 'barua.pdf', type: 'application/pdf', size: 1000 }, 614400);
  assert.deepEqual(JSON.parse(JSON.stringify(ok)), { name: 'barua.pdf', mime: 'application/pdf', data: 'data:application/pdf;base64,JVBERi0xLjQ=' }, 'a PDF goes as it is, its kind written onto the data');
  assert.equal(reads, 1);
  const byName = await HX.prepare({ name: 'hati.pdf', type: '', size: 1000 }, 614400);
  assert.equal(byName.mime, 'application/pdf', 'a PDF a phone gives no kind for is known by its name');
});

test('A PHOTO IS SHRUNK BY STEPS, A SMALLER PICTURE THEN A LOWER QUALITY, UNTIL IT FITS; ONE THAT NEVER FITS IS REFUSED; A FILE THAT IS NOT A PICTURE IS SAID', async () => {
  const made = [];
  const U = { createObjectURL: () => 'blob:x', revokeObjectURL: u => made.push('revoked ' + u) };
  const mk = (bytesFor) => {
    class IMG { set src(v) { setTimeout(() => (this.fail ? this.onerror() : ((this.naturalWidth = 4000), (this.naturalHeight = 3000), this.onload())), 0); } }
    const canvases = [];
    const document = { createElement: () => { const c = { width: 0, height: 0, getContext: () => ({ fillRect() {}, drawImage() {}, set fillStyle(v) {} }), toDataURL: (t, q) => { c.q = q; canvases.push(c); return 'data:image/jpeg;base64,' + 'A'.repeat(bytesFor(c, q)); } }; return c; } };
    return { ctx: { Image: IMG, URL: U, document }, canvases, IMG };
  };
  // a photo that fits on the third step: the first two are too big
  const a = mk((c, q) => (q > 0.6 ? 900000 : 100));
  const { HX } = loadModule(a.ctx);
  const out = await HX.prepare({ name: 'IMG_1.heic', type: 'image/heic', size: 5e6 }, 614400);
  assert.equal(out.mime, 'image/jpeg'); assert.equal(out.name, 'IMG_1.jpg', 'it is a JPEG now, and its name says so');
  assert.deepEqual(a.canvases.map(c => [c.width, c.height, c.q]), [[1600, 1200, 0.8], [1600, 1200, 0.65], [1280, 960, 0.6]], 'steps, longest side first 1600, then 1280, with the quality going down');
  assert.ok(made.includes('revoked blob:x'), 'the object URL is let go');
  // one that never fits
  const never = mk(() => 5e6);
  await assert.rejects(loadModule(never.ctx).HX.prepare({ name: 'p.jpg', type: 'image/jpeg', size: 9e6 }, 614400), e => /kubwa mno hata baada ya kupunguzwa/.test(e.message));
  assert.equal(never.canvases.length, HX.steps.length, 'every step was tried');
  // a file that is not a picture
  const bad = mk(() => 1);
  bad.ctx.Image = class { set src(v) { setTimeout(() => this.onerror(), 0); } };
  await assert.rejects(loadModule(bad.ctx).HX.prepare({ name: 'p.jpg', type: 'image/jpeg', size: 10 }, 614400), e => /Faili si picha/.test(e.message));
  assert.deepEqual(findWords(out.name), []);
});
