/* The visit check on the card of its imprest (handbook Part 304): "Shouldnt visit check be inside imprest card?" (the owner, 23 Dec 2026). The page's own code from
   public/mod/imprest.js and public/mod/visitchk.js, run on a stand-in. Made-up names only. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const IMP = read('public/mod/imprest.js'), VKC = read('public/mod/visitchk.js'), APP = read('public/app.html');
const esc = /^function esc\(s\)\{[\s\S]*?\n?\}\);? ?\}|^function esc\(s\)\{[\s\S]*?\}\); \}/m.exec(APP);

function imprestWorld(holds) {
  const i = IMP.indexOf('function imprestPurposeLabel_('), j = IMP.indexOf('/** For the two div-style drawers', i);
  assert.ok(i > 0 && j > i);
  const sb = vm.createContext({ IMP_SCOPE_LABELS: {}, allowed: id => holds && id === 'visitchk', esc: s => String(s == null ? '' : s) });
  vm.runInContext(IMP.slice(i, j), sb, { filename: 'imprest.js (visits)' });
  return r => vm.runInContext('imprestVisitHtml_', sb)(r);
}
const TRIP = { id: '11111111-1111-4111-8111-111111111111', purposeKind: 'FOLLOWUP', scopeKind: 'TEAM', scopeValue: 'KONGOWE', status: 'approved' };

test('the button is on a follow-up imprest\'s card, for a holder of Visit check, and nowhere else', () => {
  const holder = imprestWorld(true);
  assert.match(holder(TRIP), /Ukaguzi wa ziara \/ Visit check[\s\S]*onclick="imprestVisits_\('11111111-1111-4111-8111-111111111111', this\)"[\s\S]*data-trip="11111111/);
  assert.match(holder({ ...TRIP, status: undefined }), /Visit check/, 'the check list\'s rows carry no status: they are all approved');
  assert.equal(holder({ ...TRIP, status: 'pending' }), ''); assert.equal(holder({ ...TRIP, status: 'rejected' }), '');
  assert.equal(holder({ ...TRIP, purposeKind: 'TRAINING' }), ''); assert.equal(holder({ ...TRIP, scopeKind: null }), '');
  assert.equal(imprestWorld(false)(TRIP), '', 'no Visit check tick, no button');
});

test('the card of an imprest draws it, both the details card and the check card', () => {
  for (const fn of ['function imprestDetailsDrawer_(r, opts){', 'function imprestCheckDrawer_(r){']) {
    const a = IMP.indexOf(fn), b = IMP.indexOf('\nfunction ', a + 10);
    assert.ok(a > 0 && IMP.slice(a, b).includes('+ imprestVisitHtml_(r)'), fn);
  }
  assert.ok(IMP.includes("modLoad_('visitchk').then(function(){ vkcTripShow_(id, btn); }"), 'the visit check is fetched on the press');
});

function visitWorld() {
  const asked = [], waiting = [], drawn = [];
  const els = {};
  const trip = { attrs: { 'data-trip': TRIP.id }, innerHTML: '', getAttribute(k) { return this.attrs[k]; } };
  const btn = { disabled: false };
  const sb = vm.createContext({ VIEWS: {}, S: {}, esc: s => String(s == null ? '' : s).replace(/</g, '&lt;'), money: n => String(n), eatDt_: v => String(v),
    drawer: h => drawn.push(h), toast: () => {}, confirm: () => true, closeDrawer: () => { drawn.push('closed'); }, render: () => { drawn.push('rendered'); },
    srv: (fn, args) => { asked.push([fn, args]); return new Promise((res, rej) => waiting.push({ res, rej })); },
    IMP_FU_BACK_: () => { drawn.push('imprest card'); trip.innerHTML = ''; },
    document: { querySelectorAll: s => (s === '#drawer .imp-vkc' ? [trip] : []), querySelector: s => (s === '#drawer .imp-vkc-open' ? btn : null), getElementById: id => els[id] || null } });
  vm.runInContext(VKC, sb, { filename: 'visitchk.js' });
  const run = s => vm.runInContext(s, sb);
  const tick = () => new Promise(r => setImmediate(r));
  const plain = x => JSON.parse(JSON.stringify(x));      // made in the page's own realm, compared in the test's
  return { sb, run, tick, plain, asked, waiting, drawn, trip, btn };
}
const ROW = { key: TRIP.id + '|R1', imprestId: TRIP.id, ref: 'R1', name: 'CUSTOMER <ONE>', team: 'KONGOWE', by: 'ASHA', day: '2026-12-21', pc: 1, pg: 1, shots: [], status: 'waiting',
  note: '', checkedBy: '', checkedAt: null, paid: { state: 'open' }, own: false, canDecide: true };

test('the trip\'s visits are listed on the card, one opens the visit\'s own card, and it goes back to the imprest', async () => {
  const w = visitWorld();
  w.run('vkcTripShow_')(TRIP.id, w.btn);
  assert.deepEqual(w.plain(w.asked), [['visitCheckList', { imprestId: TRIP.id }]]);
  assert.ok(w.btn.disabled && w.trip.innerHTML.includes('Loading'));
  w.waiting[0].res({ ready: true, windowDays: 28, rows: [ROW], note: null }); await w.tick();
  assert.ok(!w.btn.disabled);
  assert.ok(w.trip.innerHTML.includes('CUSTOMER &lt;ONE>') && w.trip.innerHTML.includes('R1 &middot; 1 mteja / customer + 1 mdhamini / guarantor &middot; Bado / Not yet'), w.trip.innerHTML);
  assert.ok(w.trip.innerHTML.includes('Inasubiri / Waiting') && w.trip.innerHTML.includes('onclick="return vkcTripOpen_(0)"'));
  w.run('vkcTripOpen_')(0);
  const card = w.drawn[w.drawn.length - 1];
  assert.match(card, /Back to the imprest/); assert.match(card, /Hakiki \/ Verify/);
  w.run('vkcDecide_')('verified');
  assert.deepEqual(w.asked[1][0], 'visitCheckDecide');
  w.waiting[1].res({ status: 'verified' }); await w.tick();
  assert.equal(w.drawn[w.drawn.length - 1], 'imprest card', 'back to the imprest, not the list behind it');
  assert.ok(!w.drawn.includes('closed') && !w.drawn.includes('rendered'));
  assert.deepEqual(w.plain(w.asked[2]), ['visitCheckList', { imprestId: TRIP.id }], 'and its visits are read again');
});

test('a visit opened from the Visit check tab has no way back to an imprest, even after one was opened from a card', () => {
  const w = visitWorld();
  w.run('VKC_.back = function(){}');
  w.run('var tabRow = function(r){ VKC_.back = null; return vkcRow_(r); }');
  assert.ok(VKC.includes('ONROW = d.ready === false ? null : function(r){ VKC_.back = null; return vkcRow_(r); };'), 'the tab opens with no way back');
  w.sb.S.vkc = { ready: true, checksReady: true };
  w.run('tabRow')(ROW);
  assert.ok(!w.drawn[w.drawn.length - 1].includes('Back to the imprest'));
});
