/* THE EXTRA FOLLOWUP CHECKLIST, THE PAGE (handbook Part 177) -- the module public/mod/extra.js is RUN here in an empty window against stand-ins for the core page's helpers, with the
   answers the server gives to a person who is NOT the audit (test/extra-staff.test.mjs holds that side). What is held:

     "Brother staff must not know of write off or kufuta deni. They just know it's extra followup of those customers ... that's why we never omit those customers from defaulters
      lists so that staff deal with them forever bro" · "Well just notify staff that wateja wote wa zamani wamewekewa (extra followup) checklist"      -- the owner, 30 Nov 2026

   The checklist is drawn for a customer who has one or is old enough to, and for nobody else; it is one read after the card is drawn; seven boxes in the owner's order, a comment and
   papers; a save, a paper added, opened and taken off; a locked checklist is shown and not edited; everything a person typed is drawn as TEXT; and NOT ONE WORD of what staff must not
   read is in the module's source or in anything it draws, in any state (test/staff-words.mjs). */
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
const SRC = fs.readFileSync(path.join(ROOT, 'public/mod/extra.js'), 'utf8');
const APP = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');
const require = createRequire(import.meta.url);
const W = await import('../api/_lib/writeoff.js');

const REASONS = W.REASONS.map(r => ({ n: r.n, sw: r.sw, en: r.en }));
const LIMITS = { files: 5, bytes: 614400, comment: 4000 };
const row = (ref, over = {}) => ({ ref, team: 'KONGOWE', full_name: 'CUSTOMER ' + ref, chronic_date: '2025-01-01', months: 22, arrears: 10000, reasons: [], comment: '', marked_by: null, marked_at: null, updated_by: null, updated_at: null, ...over });
/** An answer of extraCase, in the shape the server gives staff (writeoff.js staffOf_). */
const ANS = (over = {}) => ({ on: true, note: null, ref: '1004', today: '2026-11-30', date: '2026-11-30', candidate: true, onFile: true, case: false, locked: false, reasons: REASONS, limits: LIMITS,
  canEdit: true, files: [], row: row('1004'), ...over });

/** A small DOM: enough for the section's own wiring. The host's `innerHTML` is read for the boxes and buttons it holds. */
function makeDom(win) {
  const els = {};
  const mk = (id, props = {}) => (els[id] = { id, disabled: false, value: '', textContent: '', files: null, attrs: {}, getAttribute(k) { return this.attrs[k]; }, setAttribute(k, v) { this.attrs[k] = v; }, ...props });
  const host = {
    attrs: { 'data-ref': '1004' }, _html: '',
    getAttribute(k) { return this.attrs[k]; }, setAttribute(k, v) { this.attrs[k] = v; },
    get innerHTML() { return this._html; },
    set innerHTML(v) {
      this._html = String(v);
      for (const id of ['xfSave', 'xfComment', 'xfFile', 'xfFiles']) { if (new RegExp('id="' + id + '"').test(this._html)) { const c = /id="xfComment"[^>]*>([^<]*)</.exec(this._html); mk(id, id === 'xfComment' ? { value: c ? c[1] : '' } : {}); } else delete els[id]; }
    },
    querySelectorAll(sel) {
      if (sel === 'input.xfcb') return [...this._html.matchAll(/<input type="checkbox" class="xfcb" data-n="(\d)"( checked)?( disabled)?>/g)].map(m => ({ checked: !!m[2], disabled: !!m[3], attrs: { 'data-n': m[1] }, getAttribute(k) { return this.attrs[k]; } }));
      const attr = sel === '[data-xf-open]' ? 'data-xf-open' : sel === '[data-xf-drop]' ? 'data-xf-drop' : null;
      if (!attr) return [];
      return [...this._html.matchAll(new RegExp(attr + '="([^"]*)"', 'g'))].map(m => ({ attrs: { [attr]: m[1] }, getAttribute(k) { return this.attrs[k]; }, onclick: null }));
    },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
  };
  els.xfBox = host;
  win.document = {
    getElementById: id => els[id] || null,
    addEventListener: () => {},
    createElement: tag => ({ tag, style: {}, click() { win.__anchorClicks.push(this); }, setAttribute() {} }),
    body: { appendChild: () => {}, removeChild: () => {} },
  };
  return { els, host };
}

function load(srvAnswers = {}) {
  const calls = [], toasts = [], confirms = [], told = [];
  const win = {
    S: { args: {}, filters: {}, view: 'followup' }, __anchorClicks: [],
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    money: n => Math.round(Number(n) || 0).toLocaleString('en-US'),
    srv: (fn, args) => { calls.push([fn, args]); const a = srvAnswers[fn]; if (a instanceof Error) return Promise.reject(a); return Promise.resolve(typeof a === 'function' ? a(args) : a); },
    toast: (m, bad) => toasts.push([m, !!bad]),
    confirm: m => { confirms.push(m); return win.__confirm !== false; },
    window: null, URL: { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} }, setTimeout: () => 0,
    Blob: class { constructor(parts, o) { this.parts = parts; this.type = o && o.type; } },
    Uint8Array, atob: s => Buffer.from(s, 'base64').toString('latin1'),
  };
  win.window = { open: () => (win.__popupBlocked ? null : {}), xfAfterSave_: ref => told.push(ref) };
  const dom = makeDom(win);
  vm.createContext(win);
  vm.runInContext(SRC, win);
  return { win, calls, toasts, confirms, told, ...dom };
}
const J = x => JSON.parse(JSON.stringify(x === undefined ? null : x));
const deq = (a, b, m) => assert.deepEqual(J(a), J(b), m);
const noWords = (text, what) => assert.deepEqual(findWords(text), [], what + ' carries a word staff must not read');

test('THE MODULE IS PLAIN ES5 (the Android app\'s older web views read it), defines the checklist\'s functions, and carries NOT ONE WORD of what staff must not read', () => {
  require('acorn').parse(SRC, { ecmaVersion: 5 });
  const { win } = load();
  for (const fn of ['xfCard_', 'xfDraw_', 'xfSave_', 'xfAdd_', 'xfOpenFile_', 'xfDropFile_', 'xfSectionHtml_', 'xfUnsaved_']) assert.equal(typeof win[fn], 'function', fn);
  noWords(SRC, 'public/mod/extra.js (its source: a person can read what their browser is given)');
  const fns = [...SRC.matchAll(/srv\('(\w+)'/g)].map(m => m[1]);
  assert.deepEqual([...new Set(fns)].sort(), ['extraCase', 'extraFile', 'extraFileAdd', 'extraFileRemove', 'extraSave'], 'it asks the server for the staff\'s five functions and no other');
});

test('THE CHECKLIST: a customer old enough gets seven empty boxes in the owner\'s order, a comment box, a Save button, papers; its title is "Ufuatiliaji wa ziada / Extra followup" and it tells the person to keep following up', () => {
  const { win } = load();
  const html = win.xfSectionHtml_(ANS());
  assert.equal((html.match(/class="xfcb"/g) || []).length, 7);
  assert.equal((html.match(/ checked/g) || []).length, 0);
  assert.ok(/<b>1<\/b> · Kifo \/ Death/.test(html) && /<b>2<\/b> · Ulemavu wa kudumu \/ Permanent disability/.test(html) && /<b>7<\/b> · Hajulikani alipo \/ Disappeared/.test(html));
  assert.ok(html.indexOf('<b>1</b>') < html.indexOf('<b>4</b>') && html.indexOf('<b>4</b>') < html.indexOf('<b>7</b>'), 'in the owner\'s order');
  assert.match(html, /Ufuatiliaji wa ziada \/ Extra followup/);
  assert.match(html, /endelea kumfuatilia kama kawaida/, 'the instruction to keep following the customer up');
  assert.match(html, /Chronic 2025-01-01 · miezi \/ months 22 · deni \/ arrears TZS 10,000/);
  assert.match(html, /id="xfSave">Hifadhi \/ Save</);
  assert.match(html, /id="xfFile" accept="image\/jpeg,image\/png,application\/pdf,image\/\*"/);
  assert.match(html, /Hakuna faili bado/);
  noWords(html, 'the checklist of a customer with none yet');
});

test('THE CHECKLIST OF A CASE: ticks checked, the comment in the box, the papers named with Open and Remove, who marked it', () => {
  const { win } = load();
  const html = win.xfSectionHtml_(ANS({ case: true, row: row('1004', { reasons: [1, 3], comment: 'Amefariki.', marked_by: 'JUMA G', marked_at: '2026-11-28T08:00:00Z', updated_by: 'ASHA', updated_at: '2026-11-29T09:00:00Z' }),
    files: [{ id: 'f-1', name: 'cheti.jpg', mime: 'image/jpeg', bytes: 123456, uploaded_by: 'JUMA G', uploaded_at: '2026-11-28T08:05:00Z' }] }));
  assert.equal((html.match(/ checked/g) || []).length, 2);
  assert.match(html, /data-n="1" checked/);
  assert.match(html, /data-n="3" checked/);
  assert.match(html, /<div id="xfSaid"[^>]*>Amefariki\.<\/div>/, 'what is stored is shown to read');
  assert.match(html, /<textarea id="xfComment"[^>]*><\/textarea>/, 'and the box for adding starts empty');
  assert.match(html, /cheti\.jpg <span class="mut">· 121 KB · JUMA G<\/span>/);
  assert.match(html, /data-xf-open="f-1"/);
  assert.match(html, /data-xf-drop="f-1"/);
  assert.match(html, /Aliyeweka \/ Marked by JUMA G · 2026-11-28 · mwisho \/ last ASHA 2026-11-29/);
  noWords(html, 'the checklist of a case');
});

test('A LOCKED CHECKLIST IS SHOWN AND NOT EDITED, in the server\'s own words, and tells the person to keep following the customer up; a view-only code sees no button; neither says anything it must not', () => {
  const { win } = load();
  const locked = win.xfSectionHtml_(ANS({ case: true, locked: true, canEdit: false, lockedNote: W.LOCKED_STAFF, row: row('1004', { reasons: [1], comment: 'Amefariki.', marked_by: 'ME' }) }));
  assert.ok(!/id="xfSave"/.test(locked) && !/id="xfFile"/.test(locked) && !/data-xf-drop/.test(locked), 'no button of any kind');
  assert.equal((locked.match(/ disabled/g) || []).length, 7, 'the seven boxes are switched off');
  assert.ok(!/<textarea/.test(locked), 'there is no box to type in');
  assert.match(locked, /<div id="xfSaid"[^>]*>Amefariki\.<\/div>/, 'what was written is still read');
  assert.match(locked, /Alama zimefungwa kwa sasa; endelea kumfuatilia mteja kama kawaida\. \/ The ticks are locked for now; keep following the customer up as usual\./);
  noWords(locked, 'a locked checklist');
  const doubled = win.xfSectionHtml_(ANS({ case: true, locked: true, canEdit: true, row: row('1004', { reasons: [1] }) }));
  assert.ok(!/id="xfSave"/.test(doubled) && !/id="xfFile"/.test(doubled) && !/data-xf-drop/.test(doubled) && (doubled.match(/ disabled/g) || []).length === 7 && !/<textarea/.test(doubled), 'a locked checklist is never editable, whatever else the answer says (the page does not trust one flag)');
  const ro = win.xfSectionHtml_(ANS({ canEdit: false }));
  assert.ok(!/id="xfSave"/.test(ro) && !/id="xfFile"/.test(ro) && !/data-xf-drop/.test(ro), 'a view-only code sees no button');
  assert.equal((ro.match(/ disabled/g) || []).length, 7);
  noWords(ro, 'a view-only code\'s checklist');
  const left = win.xfSectionHtml_(ANS({ case: true, onFile: false, candidate: false, row: row('1004', { reasons: [2] }) }));
  assert.match(left, /AMEONDOKA KWENYE FAILI \/ LEFT THE FILE/);
  noWords(left, 'the checklist of a customer who left the file');
});

test('EVERYTHING A PERSON TYPED IS DRAWN AS TEXT: a comment, a name, a paper\'s name', () => {
  const { win } = load();
  const html = win.xfSectionHtml_(ANS({ case: true, row: row('1004', { comment: '</textarea><script>alert(1)</script>', marked_by: '<b>EVIL</b>', marked_at: '2026-11-28' }),
    files: [{ id: '"><img src=x>', name: '<img src=x onerror=alert(1)>.jpg', mime: 'image/jpeg', bytes: 10, uploaded_by: '<i>X</i>' }] }));
  assert.ok(!/<script/.test(html) && !/<img/.test(html) && !/<b>EVIL/.test(html) && !/<i>X/.test(html), 'no tag the person typed is a tag');
  assert.ok(html.includes('&lt;/textarea&gt;&lt;script&gt;'), 'it is on the screen as the characters they typed');
});

test('THE CHECKLIST IS DRAWN FOR A CUSTOMER WHO HAS ONE OR MAY HAVE ONE, AND FOR NOBODY ELSE: an ordinary customer\'s card is left exactly as it was, and a book without the table says nothing at all', () => {
  const { win, host } = load();
  host.innerHTML = 'old';
  win.xfDraw_(host, ANS({ candidate: false, onFile: true, case: false }));
  assert.equal(host.innerHTML, '', 'nothing: an ordinary customer\'s card has no checklist');
  win.xfDraw_(host, ANS());
  assert.match(host.innerHTML, /id="xfSec"/);
  win.xfDraw_(host, ANS({ candidate: false, case: true, row: row('1004', { reasons: [3] }) }));
  assert.match(host.innerHTML, /id="xfSec"/, 'a customer who has a checklist keeps it');
  win.xfDraw_(host, ANS({ on: false, note: W.NOTE_STAFF }));
  assert.equal(host.innerHTML, '', 'a book without the table says nothing: no note, no file to run, no word of why');
  win.xfDraw_(host, null);
  assert.equal(host.innerHTML, '');
});

test('THE CARD ASKS FOR ITS CUSTOMER ONCE AND ONLY DRAWS WHERE IT WAS ASKED: a card closed or replaced while the server answers draws nothing; a failure leaves the card exactly as it was', async () => {
  const a = load({ extraCase: ANS() });
  await a.win.xfCard_({ ref: '1004' });
  deq(a.calls, [['extraCase', { ref: '1004' }]]);
  assert.match(a.host.innerHTML, /id="xfSec"/);
  const b = load({ extraCase: () => { b.host.setAttribute('data-ref', 'OTHER'); return ANS(); } });
  b.host.innerHTML = 'untouched';
  await b.win.xfCard_({ ref: '1004' });
  assert.equal(b.host.innerHTML, 'untouched', 'another card opened meanwhile: this answer is not drawn on it');
  const c = load({ extraCase: new Error('boom') });
  c.host.innerHTML = 'untouched';
  await c.win.xfCard_({ ref: '1004' });
  assert.equal(c.host.innerHTML, 'untouched', 'a failure is silent: the checklist is never the reason a card does not open');
  assert.equal(c.toasts.length, 0);
  const none = load();
  none.els.xfBox = undefined;
  await none.win.xfCard_({ ref: '1004' });
  assert.equal(none.calls.length, 0, 'no box, no read');
});

test('SAVE: the ticks and the comment as they stand go to the server, the card is drawn again from what it answers, and whoever wants to know is told', async () => {
  const saved = ANS({ case: true, row: row('1004', { reasons: [1, 5], comment: 'Amefariki.', marked_by: 'ME' }) });
  const { win, calls, host, els, toasts, told } = load({ extraCase: ANS(), extraSave: saved });
  await win.xfCard_({ ref: '1004' });
  host.innerHTML = host.innerHTML.replace('data-n="1">', 'data-n="1" checked>').replace('data-n="5">', 'data-n="5" checked>');
  els.xfComment.value = 'Amefariki.';
  assert.equal(win.xfUnsaved_(), true, 'the ticks on the screen are not what was saved');
  await win.xfSave_(host, '1004');
  deq(calls[1], ['extraSave', { ref: '1004', reasons: [1, 5], add: 'Amefariki.' }]);
  assert.match(host.innerHTML, /data-n="1" checked/, 'drawn again from the server\'s answer');
  assert.deepEqual(J(toasts.pop()), ['Imehifadhiwa. / Saved.', false]);
  deq(told, ['1004'], 'the module that adds to this card is told');
  assert.equal(win.xfUnsaved_(), false, 'and what is on the screen is what was saved');
  const bad = load({ extraCase: ANS(), extraSave: new Error(W.NOT_LISTED_STAFF) });
  await bad.win.xfCard_({ ref: '1004' });
  await bad.win.xfSave_(bad.host, '1004');
  assert.deepEqual(J(bad.toasts.pop()), [W.NOT_LISTED_STAFF, true], 'the server\'s own words, as an error');
  assert.equal(bad.told.length, 0, 'nobody is told of a save that did not happen');
});

test('UNSAVED CHANGES ARE KNOWN: ticks or a comment that are not what was saved, and nothing when there is no checklist on the card', async () => {
  const { win, host, els } = load({ extraCase: ANS({ case: true, row: row('1004', { reasons: [3], comment: 'Notisi imetumwa.' }) }) });
  assert.equal(win.xfUnsaved_(), false, 'no checklist drawn yet');
  await win.xfCard_({ ref: '1004' });
  assert.equal(win.xfUnsaved_(), false, 'as saved');
  els.xfComment.value = 'Na kesi.';
  assert.equal(win.xfUnsaved_(), true, 'a comment typed and not saved');
  els.xfComment.value = '  ';
  assert.equal(win.xfUnsaved_(), false, 'blanks are nothing to add');
  host.innerHTML = host.innerHTML.replace('data-n="4">', 'data-n="4" checked>');
  assert.equal(win.xfUnsaved_(), true, 'a box ticked and not saved');
});

test('A PAPER: a card with no checklist is saved first, then the paper goes on; a PDF over the limit never reaches the server; a kind that is not allowed is refused in words; a server refusal is said', async () => {
  const pdf = { name: 'hukumu.pdf', type: 'application/pdf', size: 1000 };
  const readAs = (win, text) => { win.FileReader = class { readAsDataURL() { this.result = 'data:application/octet-stream;base64,' + Buffer.from(text).toString('base64'); setTimeout(() => this.onload(), 0); } }; win.setTimeout = (f) => { f(); return 0; }; };
  const saved = ANS({ case: true, row: row('1004', { reasons: [1] }) });
  const t = load({ extraCase: ANS(), extraSave: saved, extraFileAdd: { ref: '1004', files: [{ id: 'f-9', name: 'hukumu.pdf', mime: 'application/pdf', bytes: 1000, uploaded_by: 'ME' }] } });
  await t.win.xfCard_({ ref: '1004' });
  readAs(t.win, '%PDF-1.4 x');
  await t.win.xfAdd_(t.host, t.win.XF.card, pdf);
  deq(t.calls.map(c => c[0]), ['extraCase', 'extraSave', 'extraFileAdd'], 'no checklist yet: saved first, then the paper');
  assert.equal(t.calls[2][1].mime, 'application/pdf');
  assert.match(t.calls[2][1].data, /^data:application\/pdf;base64,/);
  assert.equal(t.calls[2][1].name, 'hukumu.pdf');
  assert.match(t.els.xfFiles.innerHTML, /data-xf-open="f-9"/, 'the paper is on the card');
  assert.deepEqual(J(t.toasts.pop()), ['Faili limeongezwa. / File added.', false]);
  deq(t.told, ['1004'], 'told once for the paper (the first save, drawn from the server, is part of it)');
  const u = load({ extraCase: saved, extraFileAdd: { ref: '1004', files: [] } });
  await u.win.xfCard_({ ref: '1004' });
  readAs(u.win, '%PDF-1.4 x');
  await u.win.xfAdd_(u.host, u.win.XF.card, pdf);
  deq(u.calls.map(c => c[0]), ['extraCase', 'extraFileAdd'], 'a checklist that exists is not saved again for a paper');
  const v = load({ extraCase: saved });
  await v.win.xfCard_({ ref: '1004' });
  await v.win.xfAdd_(v.host, v.win.XF.card, { name: 'big.pdf', type: 'application/pdf', size: 614401 });
  assert.match(v.toasts.pop()[0], /PDF ni kubwa mno/);
  await v.win.xfAdd_(v.host, v.win.XF.card, { name: 'x.exe', type: 'application/x-msdownload', size: 10 });
  assert.match(v.toasts.pop()[0], /not allowed/);
  deq(v.calls.map(c => c[0]), ['extraCase'], 'nothing went to the server');
  const w = load({ extraCase: saved, extraFileAdd: new Error('Faili 5 tu kwa kila mteja. / At most 5 files for a customer.') });
  await w.win.xfCard_({ ref: '1004' });
  readAs(w.win, '%PDF-1.4 x');
  await w.win.xfAdd_(w.host, w.win.XF.card, pdf);
  assert.deepEqual(J(w.toasts.pop()), ['Faili 5 tu kwa kila mteja. / At most 5 files for a customer.', true]);
});

test('OPEN AND TAKE OFF A PAPER: the contents are asked for only when it is opened; a blocked pop-up falls back to a download; removal asks first', async () => {
  const body = Buffer.from('%PDF-1.4 hello').toString('base64');
  const o = load({ extraFile: { id: 'f-1', name: 'barua.pdf', mime: 'application/pdf', bytes: 14, data: body } });
  await o.win.xfOpenFile_('f-1');
  deq(o.calls, [['extraFile', { id: 'f-1' }]]);
  assert.equal(o.win.__anchorClicks.length, 0, 'opened in a tab');
  o.win.__popupBlocked = true;
  await o.win.xfOpenFile_('f-1');
  assert.equal(o.win.__anchorClicks.length, 1, 'blocked: downloaded instead');
  const d = load({ extraCase: ANS({ case: true, files: [{ id: 'f-1', name: 'a.pdf', mime: 'application/pdf', bytes: 10 }] }), extraFileRemove: { ref: '1004', removed: 'f-1', files: [] } });
  await d.win.xfCard_({ ref: '1004' });
  d.win.__confirm = false;
  await d.win.xfDropFile_(d.host, '1004', 'f-1');
  assert.equal(d.confirms.length, 1);
  deq(d.calls.map(c => c[0]), ['extraCase'], 'refused at the question: nothing was removed');
  d.win.__confirm = true;
  await d.win.xfDropFile_(d.host, '1004', 'f-1');
  deq(d.calls[1], ['extraFileRemove', { id: 'f-1' }]);
  assert.match(d.els.xfFiles.innerHTML, /Hakuna faili bado/, 'the card shows what is left');
  assert.deepEqual(J(d.toasts.pop()), ['Faili limeondolewa. / File removed.', false]);
  deq(d.told, ['1004']);
});

test('NO WORD OF WHAT STAFF MUST NOT READ IN ANYTHING THE PAGE SAYS AROUND IT: every toast and every refusal the checklist can show, and the card\'s own box in app.html', async () => {
  const everything = [];
  const run = async (answers, fn) => { const t = load(answers); await t.win.xfCard_({ ref: '1004' }); await fn(t); everything.push(...t.toasts.map(x => x[0]), t.host.innerHTML, ...t.confirms); };
  await run({ extraCase: ANS() }, async () => {});
  await run({ extraCase: ANS({ case: true, locked: true, canEdit: false, lockedNote: W.LOCKED_STAFF }) }, async () => {});
  await run({ extraCase: ANS(), extraSave: new Error(W.LOCKED_STAFF) }, async t => { await t.win.xfSave_(t.host, '1004'); });
  await run({ extraCase: ANS(), extraSave: new Error(W.NOT_LISTED_STAFF) }, async t => { await t.win.xfSave_(t.host, '1004'); });
  await run({ extraCase: ANS(), extraSave: new Error(W.NOTE_STAFF) }, async t => { await t.win.xfSave_(t.host, '1004'); });
  noWords(everything.join('\n'), 'the checklist\'s screens and toasts');
  const fu = APP.slice(APP.indexOf('function openFollowup(r){'), APP.indexOf('function openComplaint(r){'));
  assert.ok(fu.includes('<div id="xfBox"></div>'), 'the card has the checklist\'s box');
  assert.ok(fu.indexOf('id="xfBox"') < fu.indexOf('id="woBox"') && fu.indexOf('id="woBox"') < fu.indexOf('id="hist"'), 'the checklist, then the other block\'s box, above the history');
  assert.ok(/modLoad_\('extra'\)\.then\(function\(\)\{ xfCard_\(r\); \}, function\(\)\{\}\);/.test(fu), 'EVERYBODY who opens the card is given the checklist, after the card is drawn, a failed module is silent');
  assert.ok(/if \(!r\.appr\) modLoad_\('extra'\)/.test(fu), 'the card of an approved application is not a defaulter card: it asks for no checklist (handbook Part 287)');
  assert.ok(/if \(!r\.appr && allowed\('writeoff'\)\) modLoad_\('writeoff'\)\.then\(function\(\)\{ woCard_\(r\); \}, function\(\)\{\}\);/.test(fu), 'the other block is asked for, and its module fetched, by a holder of the tab alone');
  assert.ok(!/writeoff/i.test(fu.slice(0, fu.indexOf("modLoad_('extra')"))) || /id="woBox"/.test(fu), 'nothing else of the other module before the checklist is asked for');
  assert.match(APP, /extraCase:1, extraFile:1,/, 'the two staff reads are reads, so a card opened does not clear the remembered screens');
  assert.ok(!/extraSave:1|extraFileAdd:1|extraFileRemove:1/.test(APP), 'and the three writes are not');
});
