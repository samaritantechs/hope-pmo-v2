// THE IMPREST RETIREMENT FORM AND THE SERVER'S GATE, HELD TOGETHER (handbook Part 241).
//
//   "Imprest retirement is telling people to fill actual expense and there is nowhere to do so, they
//    can't submit even after I checked them. (This is urgent - people have been stuck throughout the
//    week)" -- the owner, 19 Dec 2026.
//
// Part 230 made the server refuse a retirement without officer feedback and customer feedback, and
// never put the two boxes on the form: from the day db/RUN-ME-112 was run nobody could retire an
// imprest, and an unretired imprest closes the next request. Every test of Part 230 called the
// server WITH the two fields, so all of them passed. What this file holds, so that it cannot happen
// to this form again:
//   1. the page's retirement form is RUN (its own code, on stand-ins): it has the two boxes, refuses
//      an empty one itself with the server's own sentence, and sends both texts;
//   2. EVERY argument the server's imprestRetire reads is one the form sends (a field the server
//      asks for and the form has no way to give is exactly the fault);
//   3. the server tells the page whether the boxes are needed (imprestMine.feedbackRequired) by the
//      same test the retirement is refused by;
//   4. a book without the migration is never refused for the boxes, also on a server process that
//      has read no list (the memory is one process's and a minute old);
//   5. a page from before the fix (it sends neither field) is told to reload, not to "write".
// The walk from the real form to the real server, in a real browser, is
// tools/browser-checks/portal-imprest-retire.mjs.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');
const { NEED_OFFICER_FEEDBACK, NEED_CUSTOMER_FEEDBACK, RETIRE_FORM_OLD } = await import('../api/_lib/imprest.js');
const { SELF_TICKS } = await import('../api/_lib/imprest-record.js');

const read = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const MOD = read('../public/mod/imprest.js');
const SERVER = read('../api/_lib/imprest.js');

const NOW = Date.parse('2026-07-24T09:00:00Z');
const TODAY = '2026-07-24';
const GM = { code: 'GM1', name: 'THE GM', role: 'GM', teams: null, tabs: ['impappr'] };
const REP = { code: 'AC1', name: 'THE ACCOUNTANT', role: 'FINANCE', teams: null, tabs: ['imprep'] };
const STAFF = { code: 'S1', name: 'JOHN OFFICER', role: 'FIELD', teams: null, tabs: ['impreq'] };
const tables = () => ({
  access_codes: [{ code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] },
    { code: 'GM1', name: 'THE GM', role: 'GM', teams: null, tabs: ['impappr'] }],
  roles: [], settings: [],
  imprest_roles: [{ role: 'FIELD OFFICER', accommodation_per_day: 20000, updated_by: 'A', updated_at: TODAY + 'T00:00:00Z' }],
  imprest_requests: [], imprest_retirements: [], imprest_photos: [],
});
const NOT_MIGRATED = { missingColumns: { imprest_retirements: ['officer_feedback', 'customer_feedback'], imprest_requests: ['checked_at', 'checked_by', 'check_flagged', 'check_comment'] } };
const RECEIPT = 'data:image/jpeg;base64,' + '/9j/'.repeat(400);
const FEEDBACK = { officerFeedback: 'Trip went well, the roads were passable.', customerFeedback: 'Customer was satisfied with the visit.' };

/** A request approved and funded, ready to be retired. */
async function readyToRetire(db) {
  const r = await portalApi(db, STAFF, 'imprestRequest', { fullName: STAFF.name, email: 's@x.com',
    imprestRole: 'field officer', travelDate: TODAY, purpose: 'trip', accomDays: 1 }, NOW);
  await portalApi(db, GM, 'imprestDecide', { id: r.id, approve: true, approvedAmount: 20000 }, NOW);
  await portalApi(db, REP, 'imprestFund', { id: r.id, amount: 20000 }, NOW);
  return r.id;
}
/** The same book on a server process that has read NOTHING yet: a new database object carries no memory
    of which optional columns exist (the memory is kept against the client). */
function coldCopy(db, opts) {
  const t = tables();
  for (const name of ['imprest_requests', 'imprest_retirements', 'imprest_photos']) t[name] = db._dump(name).map(r => ({ ...r }));
  return fakeDb(t, opts || {});
}
/** Every question asked of one table, in order: ['select', 'insert', ...]. */
function watching(db, table) {
  const seen = [];
  const from = db.from.bind(db);
  db.from = name => {
    const q = from(name);
    if (name !== table) return q;
    for (const op of ['select', 'insert', 'update', 'delete', 'upsert']) {
      const f = q[op];
      if (typeof f === 'function') q[op] = (...a) => { seen.push(op); return f.apply(q, a); };
    }
    return q;
  };
  return seen;
}
const refusal = async p => { try { await p; return null; } catch (e) { return String((e && e.message) || e); } };

/* ================================================================ 1. THE FORM, RUN ON STAND-INS */
const FORM_SRC = (() => {
  const a = MOD.indexOf('var IMPREST_RETIRE_INFLIGHT = {};');
  const b = MOD.indexOf("/* ---------- THE OPM'S STEP");
  assert.ok(a > 0 && b > a, 'the retirement drawer was not found in public/mod/imprest.js');
  return MOD.slice(a, b);
})();
/** The page's retirement drawer in a sandbox: `drawer()` keeps the markup and makes a stand-in for every id in it. */
function formWorld(opts = {}) {
  const w = { els: {}, html: '', toasts: [], sent: [], confirms: [], closed: 0, rendered: 0, focus: [] };
  const mk = (id, value) => (w.els[id] = { id, value: value == null ? '' : value, style: {}, files: null, disabled: false, textContent: '', innerHTML: '',
    focus() { w.focus.push(id); } });
  const ctx = {
    $: sel => w.els[String(sel).replace(/^#/, '')] || null,
    drawer: html => { w.html = html; w.els = {};
      for (const m of html.matchAll(/<(\w+)\b([^>]*)\bid="(\w+)"([^>]*)>/g)) { const v = /\bvalue="([^"]*)"/.exec(m[2] + ' ' + m[4]); mk(m[3], v ? v[1] : ''); } },
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'),
    money: n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ','),
    toast: (m, bad) => w.toasts.push([m, !!bad]),
    srv: (fn, args) => { w.sent.push([fn, args]); return opts.srv ? opts.srv(fn, args) : Promise.resolve({ total: 20000, balance: 0 }); },
    confirm: msg => { w.confirms.push(msg); return opts.confirm !== false; },
    closeDrawer: () => { w.closed++; }, render: () => { w.rendered++; },
    imprestShrinkForReceipt_: () => Promise.resolve('data:image/jpeg;base64,AAAA'),
    imprestDataUrlBytes_: () => 4096,
    isFinite, Number, Math, String, Promise,
  };
  vm.createContext(ctx);
  vm.runInContext(FORM_SRC, ctx);
  if (opts.required === false) vm.runInContext('IMPREST_FEEDBACK_REQUIRED = false;', ctx);
  /* The five optional boxes of the quick self-assessment (item 16, handbook Part 264): the words the server hands the page (imprestMine -> selfTickList). */
  if (opts.ticks) vm.runInContext('IMPREST_SELF_TICKS = ' + JSON.stringify(opts.ticks) + ';', ctx);
  w.open = () => vm.runInContext('imprestRetireDrawer_', ctx)({ id: 'req-1', destination: 'MOROGORO', travelDate: TODAY, approved: 20000,
    fareAmount: 0, accomAmount: 20000, other1Amount: 0, other2Amount: 0, other3Amount: 0 });
  w.photo = async () => { w.els.irP1.files = [{ size: 900000 }]; w.els.irP1.onchange(); await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r)); };
  w.send = async () => { w.els.irSend.onclick.call(w.els.irSend); await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r)); };
  /** Type into a box of the form; a form without the box fails HERE, by name. */
  w.type = (id, v) => { assert.ok(w.els[id], 'the retirement form has no #' + id + ' to type into'); w.els[id].value = v; };
  return w;
}

test('the form has the two feedback boxes, each a required box of up to 1,000 characters, between the notes and the receipt photos', () => {
  const w = formWorld(); w.open();
  for (const id of ['irOfb', 'irCfb']) {
    assert.ok(w.els[id], 'no #' + id + ' on the retirement form: the server asks for it and the form cannot give it');
    assert.match(w.html, new RegExp('<textarea id="' + id + '" rows="3" maxlength="1000">'), '#' + id + ' is a textarea that takes what the server keeps');
  }
  assert.match(w.html, /Tathmini yako ya safari hii \/ Your own assessment of this trip \*/, 'the first box is labelled in both languages and marked required');
  assert.match(w.html, /Maoni ya mteja au mahali ulipotembelea \/ Feedback from the customer or place you visited \*/, 'so is the second');
  const at = id => w.html.indexOf('id="' + id + '"');
  assert.ok(at('irNotes') < at('irOfb') && at('irOfb') < at('irCfb') && at('irCfb') < at('irP1') && at('irP1') < at('irSend'), 'the order a person fills the form in');
  assert.ok(w.els.irWhy, 'there is a place under the Send button where a refusal stays');
  assert.match(w.html, /fill the two feedback boxes \(required\)/, 'and the line at the top of the form says they are required');
});

test('an empty box is refused by the page itself, with the server\'s own sentence, before the photos are asked about and before anything is sent', async () => {
  const w = formWorld(); w.open(); await w.photo();
  await w.send();
  assert.deepEqual(w.sent, [], 'nothing is sent with both boxes empty');
  assert.deepEqual(w.confirms, [], 'and the question about the photos is not asked first');
  assert.deepEqual(w.toasts.at(-1), [NEED_OFFICER_FEEDBACK, true], 'the first box is asked for in the server\'s own words');
  assert.equal(w.els.irWhy.textContent, NEED_OFFICER_FEEDBACK, 'and the reason stays on the form');
  assert.equal(w.els.irWhy.style.display, 'block');
  assert.equal(w.els.irOfb.style.borderColor, 'var(--bad)', 'the empty box is marked');
  assert.equal(w.focus.at(-1), 'irOfb', 'and given the cursor');

  w.els.irOfb.value = '  Went well.  '; w.els.irOfb.oninput();
  assert.equal(w.els.irOfb.style.borderColor, '', 'typing clears the mark');
  w.els.irCfb.value = '   \n ';
  await w.send();
  assert.deepEqual(w.sent, [], 'a box of blanks is an empty box: still nothing sent');
  assert.deepEqual(w.toasts.at(-1), [NEED_CUSTOMER_FEEDBACK, true], 'the second box is asked for in the server\'s own words');
  assert.equal(w.focus.at(-1), 'irCfb');
  assert.equal(w.els.irWhy.textContent, NEED_CUSTOMER_FEEDBACK);
});

test('with both boxes filled the form sends ONE retirement carrying both texts, and every argument the server reads', async () => {
  const w = formWorld(); w.open(); await w.photo();
  w.type('irOfb', '  Went well.  '); w.type('irCfb', 'The customer was satisfied.');
  w.type('irNotes', 'n');
  await w.send();
  assert.equal(w.confirms.length, 1, 'one photo of three: asked once');
  assert.equal(w.sent.length, 1);
  const [fn, args] = w.sent[0];
  assert.equal(fn, 'imprestRetire');
  assert.equal(args.officerFeedback, 'Went well.', 'the officer\'s text, trimmed');
  assert.equal(args.customerFeedback, 'The customer was satisfied.');
  assert.equal(w.els.irWhy.style.display, 'none', 'no reason is left standing on a form that was sent');
  assert.equal(w.closed, 1); assert.equal(w.rendered, 1);
  /* THE STRUCTURAL PIN: whatever imprestRetire reads off its arguments, the form sends. A field the server
     asks for that the form has no way to give is the fault this file exists for. */
  const a = SERVER.indexOf('export async function imprestRetire('), b = SERVER.indexOf('\n}\n', a);
  assert.ok(a > 0 && b > a);
  const reads = [...new Set([...SERVER.slice(a, b).matchAll(/\ba\.([A-Za-z_]\w*)/g)].map(m => m[1]))].sort();
  assert.ok(reads.includes('officerFeedback') && reads.includes('customerFeedback') && reads.includes('photos') && reads.length >= 10, 'the server\'s own reads were found: ' + reads.join(', '));
  /* The one argument the form sends only when it has something to say: the quick self-assessment (item 16), which is optional and never a reason to refuse
     a retirement. It is named here so that the list cannot quietly grow: any other argument the server reads must be one the form always sends. */
  const OPTIONAL = ['selfTicks'];
  assert.ok(reads.includes('selfTicks'), 'the server reads the optional boxes (the pin below would otherwise name a field nobody reads)');
  const missing = reads.filter(k => !(k in args) && !OPTIONAL.includes(k));
  assert.deepEqual(missing, [], 'the server reads these arguments and the retirement form does not send them: ' + missing.join(', '));
});

test('a refusal from the server stays on the form too, and the Send button comes back', async () => {
  const w = formWorld({ srv: () => Promise.reject(new Error('Retirement ya ombi hili inaendelea kuwasilishwa')) }); w.open(); await w.photo();
  w.type('irOfb', 'a'); w.type('irCfb', 'b');
  await w.send();
  assert.equal(w.sent.length, 1);
  assert.match(w.els.irWhy.textContent, /inaendelea kuwasilishwa/, 'the server\'s words are under the button, not only in a toast that is gone in three seconds');
  assert.equal(w.els.irWhy.style.display, 'block');
  assert.equal(w.els.irSend.disabled, false, 'the person can try again');
  assert.equal(w.closed, 0, 'and the form is still open with what they typed');
});

test('where the server says the boxes are not needed, the form draws none and sends NEITHER field', async () => {
  const w = formWorld({ required: false }); w.open(); await w.photo();
  assert.equal(w.els.irOfb, undefined); assert.equal(w.els.irCfb, undefined);
  assert.doesNotMatch(w.html, /feedback boxes/);
  await w.send();
  assert.equal(w.sent.length, 1, 'the retirement goes as it always did');
  assert.ok(!('officerFeedback' in w.sent[0][1]) && !('customerFeedback' in w.sent[0][1]), 'neither field: that is how the server tells a form with no box from a box left empty');
});

test('the quick self-assessment (item 16): five OPTIONAL boxes after the two feedback boxes; none ticked sends no selfTicks at all, ticked ones go as one character a box in order', async () => {
  const w = formWorld({ ticks: SELF_TICKS }); w.open(); await w.photo();
  assert.equal(SELF_TICKS.length, 5);
  for (let i = 0; i < SELF_TICKS.length; i++) assert.ok(w.els['irTk' + i], 'box ' + i + ' is on the form');
  assert.match(w.html, /Tathmini ya haraka \(si lazima\) \/ Quick self-assessment \(optional\)/, 'the block says in both languages that it is optional');
  for (const t of SELF_TICKS) assert.ok(w.html.includes(t.sw) && w.html.includes(t.en), 'the words the server holds are the words drawn: ' + t.id);
  const at = id => w.html.indexOf('id="' + id + '"');
  assert.ok(at('irCfb') < at('irTicks') && at('irTicks') < at('irP1') && at('irP1') < at('irSend'), 'after the two feedback boxes, before the receipts');
  w.type('irOfb', 'Went well.'); w.type('irCfb', 'Satisfied.');
  await w.send();
  assert.equal(w.sent.length, 1, 'nothing ticked is no reason to hold the retirement back');
  assert.ok(!('selfTicks' in w.sent[0][1]), 'and a form with no box ticked sends NO answer');

  const w2 = formWorld({ ticks: SELF_TICKS }); w2.open(); await w2.photo();
  w2.type('irOfb', 'Went well.'); w2.type('irCfb', 'Satisfied.');
  w2.els.irTk0.checked = true; w2.els.irTk2.checked = true; w2.els.irTk3.checked = true;
  await w2.send();
  assert.equal(w2.sent.length, 1);
  assert.equal(w2.sent[0][1].selfTicks, '10110', 'boxes one, three and four, in the order they stand on the form');
});

test('a server that keeps no boxes: the form draws none, sends none, and the retirement goes as it always did', async () => {
  const w = formWorld(); w.open(); await w.photo();
  assert.equal(w.els.irTicks, undefined); assert.equal(w.els.irTk0, undefined);
  assert.doesNotMatch(w.html, /self-assessment \(optional\)/);
  w.type('irOfb', 'a'); w.type('irCfb', 'b');
  await w.send();
  assert.equal(w.sent.length, 1);
  assert.ok(!('selfTicks' in w.sent[0][1]));
});

test('when the boxes could not be kept the filing says so, in the toast, and the retirement is still filed', async () => {
  const w = formWorld({ ticks: SELF_TICKS, srv: () => Promise.resolve({ total: 20000, balance: 0, selfTicks: 'not kept' }) }); w.open(); await w.photo();
  w.type('irOfb', 'a'); w.type('irCfb', 'b'); w.els.irTk1.checked = true;
  await w.send();
  assert.equal(w.closed, 1, 'filed');
  assert.match(w.toasts.at(-1)[0], /tathmini ya haraka haikuhifadhiwa \/ the quick self-assessment was not kept/);
  const ok = formWorld({ ticks: SELF_TICKS, srv: () => Promise.resolve({ total: 20000, balance: 0, selfTicks: 'kept' }) }); ok.open(); await ok.photo();
  ok.type('irOfb', 'a'); ok.type('irCfb', 'b'); ok.els.irTk1.checked = true;
  await ok.send();
  assert.doesNotMatch(ok.toasts.at(-1)[0], /haikuhifadhiwa/, 'nothing is said when they were kept');
});

test('with no photo the form still refuses, and that reason stays on the form as well', async () => {
  const w = formWorld(); w.open();
  w.type('irOfb', 'a'); w.type('irCfb', 'b');
  await w.send();
  assert.deepEqual(w.sent, []);
  assert.match(w.els.irWhy.textContent, /Attach at least one receipt photo/);
});

test('the page\'s two sentences are the server\'s, and the request screen hands the form the server\'s word on whether the boxes are needed', () => {
  const lit = name => { const m = new RegExp('var ' + name + " = '((?:[^'\\\\]|\\\\.)*)';").exec(MOD); assert.ok(m, name + ' not found in the module'); return m[1]; };
  assert.equal(lit('IMPREST_NEED_OFFICER_FEEDBACK'), NEED_OFFICER_FEEDBACK);
  assert.equal(lit('IMPREST_NEED_CUSTOMER_FEEDBACK'), NEED_CUSTOMER_FEEDBACK);
  assert.match(MOD, /var IMPREST_FEEDBACK_REQUIRED = true;/, 'a server that says nothing draws the boxes');
  const a = MOD.indexOf('VIEWS.impreq = function(){'), b = MOD.indexOf('VIEWS.impappr', a);
  assert.ok(a > 0 && b > a);
  assert.match(MOD.slice(a, b), /IMPREST_FEEDBACK_REQUIRED = d\.feedbackRequired !== false;/, 'the request screen keeps the server\'s word for the retirement form');
  /* Where the two texts are READ back (the report's own drawer of a request): as text, never as markup. The real
     browser check types a <b> into a box and looks for a bold word; this pin is the same promise inside npm test. */
  for (const k of ['officerFeedback', 'customerFeedback']) {
    assert.match(MOD, new RegExp("\\(t\\." + k + "\\?'<div[^\\n]*'\\+esc\\(t\\." + k + "\\)\\+'</div></div>':''\\)"), 'the details drawer escapes ' + k);
    assert.doesNotMatch(MOD.replace(new RegExp('esc\\(t\\.' + k + '\\)', 'g'), ''), new RegExp("'\\+\\s*t\\." + k + "\\s*\\+'"), k + ' is never joined into markup unescaped');
  }
  const check = read('../tools/browser-checks/portal-imprest-retire.mjs');
  assert.match(check, /portalApi\(db, ACTOR, fn, args \|\| \{\}, NOW\)/, 'the kept browser check answers the page with the real server code, not a stub');
});

/* ============================================================ 2. THE SERVER: ONE TEST, TWO ASKERS */
test('imprestMine says whether the boxes are needed, by the test the retirement is refused by', async () => {
  const db = fakeDb(tables());
  const id = await readyToRetire(db);
  const mine = await portalApi(db, STAFF, 'imprestMine', {}, NOW);
  assert.equal(mine.feedbackRequired, true, 'the check migration is in: the form must draw the boxes');
  assert.equal(await refusal(portalApi(db, STAFF, 'imprestRetire', { id, accomActual: 20000, photos: [RECEIPT], officerFeedback: '', customerFeedback: '' }, NOW)), NEED_OFFICER_FEEDBACK);

  const db2 = fakeDb(tables(), NOT_MIGRATED);
  const id2 = await readyToRetire(db2);
  const mine2 = await portalApi(db2, STAFF, 'imprestMine', {}, NOW);
  assert.equal(mine2.feedbackRequired, false, 'no migration: the form draws no box');
  const ret = await portalApi(db2, STAFF, 'imprestRetire', { id: id2, accomActual: 20000, photos: [RECEIPT] }, NOW);
  assert.equal(ret.total, 20000, 'and the retirement goes through without one');
});

test('a book WITHOUT the migration is never refused for the boxes, also on a process that has read no list: the database is asked once', async () => {
  const warm = fakeDb(tables(), NOT_MIGRATED);
  const id = await readyToRetire(warm);
  const cold = coldCopy(warm, NOT_MIGRATED);                  // a server process with no memory of the columns
  const seen = watching(cold, 'imprest_retirements');
  const ret = await portalApi(cold, STAFF, 'imprestRetire', { id, accomActual: 20000, photos: [RECEIPT] }, NOW);
  assert.equal(ret.total, 20000, 'the retirement is filed: nothing here is the reason a trip cannot be retired on a book that has not been migrated');
  assert.equal(seen.filter(op => op === 'select').length, 1, 'one small question on the way to what would have been a refusal: ' + seen.join(','));
  assert.equal(cold._dump('imprest_retirements').length, 1);
});

test('a retirement that carries both texts costs no read it did not cost before, on a cold process too', async () => {
  const warm = fakeDb(tables());
  const id = await readyToRetire(warm);
  const cold = coldCopy(warm);
  const seen = watching(cold, 'imprest_retirements');
  const ret = await portalApi(cold, STAFF, 'imprestRetire', { id, accomActual: 20000, photos: [RECEIPT], ...FEEDBACK }, NOW);
  assert.equal(ret.total, 20000);
  assert.deepEqual(seen, ['insert'], 'the retirement row is written and nothing of that table is read: ' + seen.join(','));
  const row = cold._dump('imprest_retirements')[0];
  assert.equal(row.officer_feedback, FEEDBACK.officerFeedback); assert.equal(row.customer_feedback, FEEDBACK.customerFeedback);
});

test('a page from before the fix sends NEITHER field: it is told to reload, in both languages, and nothing is filed', async () => {
  const db = fakeDb(tables());
  const id = await readyToRetire(db);
  const msg = await refusal(portalApi(db, STAFF, 'imprestRetire', { id, accomActual: 20000, photos: [RECEIPT] }, NOW));
  assert.equal(msg, RETIRE_FORM_OLD);
  assert.match(RETIRE_FORM_OLD, /Funga mfumo kisha ufungue tena/); assert.match(RETIRE_FORM_OLD, /Close the app and open it again \(or reload the page\)/);
  assert.match(RETIRE_FORM_OLD, /visanduku viwili vipya/); assert.match(RETIRE_FORM_OLD, /two new boxes/);
  assert.equal(db._dump('imprest_retirements').length, 0);
  assert.equal(db._dump('imprest_requests').find(r => r.id === id).retired_at ?? null, null, 'the request was not even claimed');
});

test('a box left empty is asked for by name: the officer\'s first, then the customer\'s; blanks are empty', async () => {
  const db = fakeDb(tables());
  const id = await readyToRetire(db);
  const go = extra => refusal(portalApi(db, STAFF, 'imprestRetire', { id, accomActual: 20000, photos: [RECEIPT], ...extra }, NOW));
  assert.equal(await go({ officerFeedback: '', customerFeedback: '' }), NEED_OFFICER_FEEDBACK);
  assert.equal(await go({ officerFeedback: '   ', customerFeedback: 'x' }), NEED_OFFICER_FEEDBACK);
  assert.equal(await go({ officerFeedback: 'x', customerFeedback: ' \n ' }), NEED_CUSTOMER_FEEDBACK);
  assert.equal(await go({ officerFeedback: 'x' }), NEED_CUSTOMER_FEEDBACK, 'one field sent, the other missing: the missing one is asked for (the form has boxes)');
  assert.equal(await go({ customerFeedback: 'x' }), NEED_OFFICER_FEEDBACK);
  assert.equal(db._dump('imprest_retirements').length, 0);
  const ret = await portalApi(db, STAFF, 'imprestRetire', { id, accomActual: 20000, photos: [RECEIPT], officerFeedback: ' a ', customerFeedback: ' b ' }, NOW);
  assert.equal(ret.total, 20000);
  assert.equal(db._dump('imprest_retirements')[0].officer_feedback, 'a', 'kept trimmed');
});

test('texts longer than 1,000 characters are cut to what the form allows, never refused', async () => {
  const db = fakeDb(tables());
  const id = await readyToRetire(db);
  await portalApi(db, STAFF, 'imprestRetire', { id, accomActual: 20000, photos: [RECEIPT], officerFeedback: 'a'.repeat(1500), customerFeedback: 'b'.repeat(1001) }, NOW);
  const row = db._dump('imprest_retirements')[0];
  assert.equal(row.officer_feedback.length, 1000); assert.equal(row.customer_feedback.length, 1000);
});
