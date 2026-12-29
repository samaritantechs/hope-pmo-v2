/* THE PROMOTION RECOMMENDATIONS, THE PAGES (handbook Part 267) -- the two modules public/mod/hopeadmin.js (the admin's card and drawers) and public/mod/promo.js (the asked person's
   rating drawer) are RUN here in an empty window against stand-ins for the core page's helpers, with the REAL answers of the real portal door (test/promotion.test.mjs holds the
   server's side, and the book both read is test/promotion-fixture.mjs). The core page's own bell (public/app.html) is run the same way, from its own text.

     "admin promotion-recommendation workflow: notifies chosen roles, comments, an average checkrate/scale result."  -- the owner, 12 Dec 2026, the tasking, item 21

   What is held:
     - both modules are plain ES5 (the Android app's older web views read them);
     - OPENING the Hope Admin tab reads nothing for promotion: the card is there, closed, between the watch and the Top 50, with ONE button wired inline (a repaint cannot lose it);
       pressing it asks the server once; THE TAIL IS KEPT, so a repaint draws the card as it is now; an answer of an earlier visit paints nothing, and one that arrives after the person
       has gone to another screen is never written into that screen's tail; a failed ask is said with a button to try again;
     - the table: open cases first, the average on the case's own scale, a dash where nobody has rated; "New case" only where the server says the person may write; a table that is
       not there, and a viewer with no zone, are told and handed no button;
     - the new-case form: HR's own search after a pause of three letters (a late answer never paints over a later one), nothing is sent without a person and a role, one number
       (`sid`) for each OPENING sent with every press, a double press is one press, a refusal is said and the button given back;
     - a case in full: every rating with who gave it, each role's mean, the way to close it only while it is open and only for a person who may write;
     - the asked person's drawer: the scale's buttons and nothing else, their own rating is the one chosen, nothing is sent without a choice, a case that is closed or not asked of them
       is said so, a view-only code can read and rate nothing;
     - the bell: a promotion item is its own kind of row (never a customer's), wired to open that drawer, fetched by the tap alone;
     - everything a name, a comment or a note says is drawn as TEXT; what the pages draw says what the workflow is not (it promotes nobody and changes no pay, points or access) and
       holds no word of the write-off.
   Every name below is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { findWords, STAFF_WORDS, STAFF_CHECKLIST } from './staff-words.mjs';
import { NOW, DAY, iso, ADMIN, GMO, VIEW, CREDIT, CREDIT2, MANAGER, NOZONER, DAUDI, kase, rated, mk, setting } from './promotion-fixture.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const HOA = rd('public/mod/hopeadmin.js'), PROMO = rd('public/mod/promo.js'), APP = rd('public/app.html'), ADMINJS = rd('public/mod/admin.js');
const require = createRequire(import.meta.url);
const J = x => JSON.parse(JSON.stringify(x === undefined ? null : x));
const settle = async () => { for (let i = 0; i < 14; i++) await Promise.resolve(); await new Promise(r => setImmediate(r)); };
const unesc = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const text = html => unesc(String(html).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
const deferred = () => { let res, rej; const p = new Promise((a, b) => { res = a; rej = b; }); return { p, res, rej }; };

const LIST = { ok: true, ready: true, onboardingStarts: '2026-12-14', rows: [
  { role: 'MANAGER', name: 'MUSA MANAGER', teams: 'KONGOWE', state: 'exempt', startDay: null, deadline: null, letterPresent: false, trained: false },
] };
const LB = (week, o = {}) => ({ ok: true, weekOf: week, weekEnd: '2026-12-20', thisWeek: '2026-12-21', rows: [{ name: 'ASHA OFFICER', role: 'FIELD OFFICER', teamOrRole: 'KONGOWE', zoneGmo: 'DAR SOUTH - GRACE GMO', reach: 130, dials: 140, talk: 3600 }], total: 1, cut: false, ...o });

/** A module run in an empty window, with stand-ins for what the core page gives it, small stand-ins for the elements of a drawer (made from the drawer's own html) and a clock the
    test turns by hand. `opts.answer(fn, args)` may say what the server answers (an Error rejects; undefined = the real door, as `user`). */
function load(src, db, user, opts) {
  opts = opts || {};
  const calls = [], toasts = [], drawers = [], renders = [], replaced = [], exported = [], timers = [], bells = [];
  const els = {};
  let ticks = [], rates = [];
  const S = { args: {}, filters: {}, view: 'hopeadmin', tail: '', rows: [], cols: [] };
  const made = html => {
    for (const k of Object.keys(els)) delete els[k];
    ticks = []; rates = [];
    for (const m of html.matchAll(/\bid="([A-Za-z0-9_]+)"/g)) {
      const id = m[1];
      const el = { id, value: '', style: {}, innerHTML: '', textContent: '', disabled: false, onclick: null, oninput: null, onkeydown: null, onmousedown: null, focus() {} };
      const at = html.indexOf('id="' + id + '"');
      const tag = html.slice(html.lastIndexOf('<', at), html.indexOf('>', at) + 1);
      if (/^<select/i.test(tag)) { const o = /<option value="([^"]*)"/.exec(html.slice(at)); el.value = o ? unesc(o[1]) : ''; }
      if (/^<textarea/i.test(tag)) { const t = html.slice(html.indexOf('>', at) + 1); el.value = unesc(t.slice(0, t.indexOf('</textarea>'))); }
      els[id] = el;
    }
    for (const m of html.matchAll(/class="hoaPrRole" value="([^"]*)"/g)) ticks.push({ checked: false, value: unesc(m[1]) });
    for (const m of html.matchAll(/class="btn sm pmRate( ghost)?" data-n="(\d+)" style="[^"]*"( disabled)?>/g)) {
      rates.push({ className: 'btn sm pmRate' + (m[1] || ''), n: m[2], disabled: !!m[3], onclick: null, getAttribute(k) { return k === 'data-n' ? this.n : null; } });
    }
  };
  const win = {
    S, VIEWS: {}, HEAD: '', ONROW: null, BOARDS: {},
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    money: n => (n == null || n === '' ? '' : String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')),
    col: (key, label, kind) => ({ key, label, kind }),
    kpi: (label, value, sub, cls) => '<kpi>' + label + '|' + value + '|' + (sub || '') + '|' + (cls || '') + '</kpi>',
    fmtDur: s => Math.round(s / 60) + 'm',
    addDays: (key, n) => { const d = new Date(key + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); },
    allowed: () => true,
    srv: (fn, args) => {
      calls.push([fn, J(args)]);
      if (opts.answer) { const a = opts.answer(fn, args); if (a !== undefined) return a instanceof Error ? Promise.reject(a) : (a && typeof a.then === 'function' ? a : Promise.resolve(a)); }
      if (fn === 'hopeAdminList') return Promise.resolve(LIST);
      if (fn === 'hopeAdminChanges') return Promise.resolve(null);
      if (fn === 'hopeAdminLeaderboard') return Promise.resolve(LB((args && args.weekOf) || '2026-12-21'));
      return portalApi(db, user, fn, args || {}, NOW);
    },
    toast: (m, bad) => toasts.push([m, !!bad]),
    drawer: h => { drawers.push(h); made(h); },
    closeDrawer: () => drawers.push('closed'),
    render: o => renders.push(o || {}),
    exportBoard: (id, kind) => exported.push([id, kind]),
    bellRefresh: () => bells.push(1),
    setTimeout: (fn, ms) => { timers.push({ fn, ms, live: true }); return timers.length; },
    clearTimeout: id => { if (timers[id - 1]) timers[id - 1].live = false; },
    // an element is on the page while it is in a drawer, or its id is in the tail as drawn now; replacing a card of the tail is recorded (the page does it in place, with no repaint)
    document: {
      getElementById: id => els[id] || (S.tail.indexOf('id="' + id + '"') >= 0 ? { set outerHTML(h) { replaced.push([id, h]); } } : null),
      querySelectorAll: sel => (sel === '.hoaPrRole' ? ticks : sel === '.pmRate' ? rates : []),
    },
  };
  vm.createContext(win);
  vm.runInContext(src, win);
  const run = code => vm.runInContext(code, win);
  /** Let the pause end: run every live timer. Then let the answers arrive. */
  const pause = async () => { for (const t of timers.splice(0)) if (t.live) t.fn(); await settle(); };
  return { win, S, db, calls, toasts, drawers, renders, replaced, exported, bells, timers, els, run, pause, ticks: () => ticks, rates: () => rates };
}
const loadAdmin = (db, user, opts) => load(HOA, db, user, opts);
const loadAsked = (db, user, opts) => load(PROMO, db, user, opts);
/** Open the Hope Admin tab. The tail is kept in S.tail, as the core page's own paintHeadOnly reads it. */
async function open(h) { await h.win.VIEWS.hopeadmin(); await settle(); }
const promoCalls = h => h.calls.filter(c => /^promo/.test(c[0]));
const lastDrawer = h => h.drawers.filter(d => d !== 'closed').pop();
const card = h => { const t = h.S.tail; const a = t.indexOf('id="hoaPromoCard"'); return a < 0 ? '' : t.slice(a, t.indexOf('id="hoaLbCard"')); };
const rowsOf = h => [...card(h).matchAll(/<tr style="cursor:pointer" onclick="return hoaPromoOpen_\((\d+)\)"><td>([^<]*)<\/td>/g)].map(m => unesc(m[2]));

/** The book most tests read: two open cases (one rated by three people) and one closed. */
function book() {
  const c1 = kase({ staff_id: 'S1', staff_name: 'ASHA ALI', proposed_role: 'MANAGER', roles: ['CREDIT ANALYST', 'MANAGER'], created_at: iso(NOW - DAY), note: 'Strong on recovery' });
  const c2 = kase({ staff_id: 'S2', staff_name: 'BAKARI JUMA', proposed_role: null, roles: ['GMO'], created_at: iso(NOW - 2 * DAY), note: '' });
  const c3 = kase({ staff_id: 'S3', staff_name: 'CHRISTINA MOSHI', zone: 'DAR WEST', status: 'closed', outcome: 'recommended', outcome_note: 'Fits the role', closed_by: 'THE ADMIN', closed_at: iso(NOW - DAY), created_at: iso(NOW - 6 * DAY) });
  const ratings = [rated(c1, CREDIT, 4, 'Reliable'), rated(c1, CREDIT2, 3, ''), rated(c1, MANAGER, 5, 'Knows the teams'), rated(c3, CREDIT, 3, ''), rated(c3, CREDIT2, 4, 'Good')];
  return { c1, c2, c3, over: { promotion_cases: [c1, c2, c3], promotion_ratings: ratings } };
}

/* ---------------------------------------------------------------------------------------------------- 1. the modules */
test('BOTH MODULES ARE PLAIN ES5 (the Android app\'s older web views read them) and define what the bell and the card call', () => {
  require('acorn').parse(HOA, { ecmaVersion: 5 });
  require('acorn').parse(PROMO, { ecmaVersion: 5 });
  require('acorn').parse(ADMINJS, { ecmaVersion: 5 });
  const a = loadAdmin(mk(), ADMIN);
  for (const f of ['hoaPromoCard_', 'hoaPromoLoad_', 'hoaPromoNew_', 'hoaPromoOpen_', 'hoaPromoFindWire_', 'hoaPromoFoundHtml_', 'hoaPromoDetailHtml_', 'hoaTailSet_', 'hoaTail_']) assert.equal(a.run('typeof ' + f), 'function', f);
  const p = loadAsked(mk(), CREDIT);
  for (const f of ['promoOpen_', 'promoDraw_']) assert.equal(p.run('typeof ' + f), 'function', f);
  assert.ok(!/^VIEWS\.[A-Za-z_]+ = function/m.test(PROMO), 'the asked side has no screen of its own: a role that is asked may hold no tab');
});

/* ---------------------------------------------------------------------------------------------------- 2. the admin's card */
test('OPENING THE TAB reads nothing for promotion: the card is there, closed, between the watch and the Top 50, with one button wired INLINE', async () => {
  const h = loadAdmin(mk(), ADMIN);
  await open(h);
  assert.deepEqual(promoCalls(h), [], 'nothing is asked for promotion until its button is pressed');
  assert.match(h.S.tail, /id="hoaPromoCard"/);
  assert.match(h.S.tail, /onclick="return hoaPromoLoad_\(\)"/, 'the button is wired inline, so a repaint cannot lose it');
  const at = k => h.S.tail.indexOf('id="' + k + '"');
  assert.ok(at('hoaWatchCard') >= 0 && at('hoaWatchCard') < at('hoaPromoCard') && at('hoaPromoCard') < at('hoaLbCard'), 'the watch, then the promotion card, then the Top 50');
  assert.ok(!/<table/.test(card(h)), 'no table before it is asked for');
  assert.match(text(card(h)), /Mapendekezo ya kupandishwa cheo \/ Promotion recommendations/);
});

test('THE PRESS asks the server once, says it is loading, then draws the table; the tail holds the card AS DRAWN, so a repaint does not lose it, in either order of arrival', async () => {
  const b = book();
  for (const order of ['promo-first', 'top-first']) {
    let release;
    const gate = new Promise(r => { release = r; });
    const h = loadAdmin(mk(b.over), ADMIN, order === 'promo-first' ? { answer: fn => (fn === 'hopeAdminLeaderboard' ? gate.then(() => LB('2026-12-21')) : undefined) } : {});
    await open(h);
    const p = h.run('hoaPromoLoad_()');
    assert.equal(p, false, 'the handler returns false: no link is followed');
    assert.match(card(h), /Inapakia/, 'loading is said at once');
    assert.deepEqual(promoCalls(h), [['promoAdminList', {}]], 'one request, no arguments');
    await settle();
    assert.equal(promoCalls(h).length, 1, 'and no other');
    assert.match(card(h), /<table class="tbl"/, order + ': the table is in the tail, so a repaint draws it again');
    assert.ok(!/Inapakia/.test(card(h)), 'the promotion card no longer says loading');
    assert.ok(h.replaced.some(r => r[0] === 'hoaPromoCard'), 'and it was drawn in place now');
    if (order === 'promo-first') { assert.match(h.S.tail, /id="hoaLbCard"[^]*Inapakia/, 'the Top 50 is still loading beside the finished card'); release(); await settle(); }
    assert.ok(!/id="hoaLbCard"[^]*Inapakia/.test(h.S.tail), order + ': the Top 50 is not back to loading');
    assert.equal((h.S.tail.match(/id="hoaPromoCard"/g) || []).length, 1); assert.equal((h.S.tail.match(/id="hoaWatchCard"/g) || []).length, 1); assert.equal((h.S.tail.match(/id="hoaLbCard"/g) || []).length, 1);
    assert.match(h.S.tail, /id="hoaPromoCard"[^]*ASHA ALI[^]*id="hoaLbCard"[^]*ASHA OFFICER/, order + ': both, as answered');
  }
});

test('AN ANSWER OF AN EARLIER VISIT PAINTS NOTHING; an answer that comes after the person has gone to another screen is kept but never written into that screen\'s tail', async () => {
  const b = book();
  let release;
  const gate = new Promise(r => { release = r; });
  const slow = loadAdmin(mk(b.over), ADMIN, { answer: fn => (fn === 'promoAdminList' ? gate.then(() => portalApi(mk(b.over), ADMIN, 'promoAdminList', {}, NOW)) : undefined) });
  await open(slow);
  slow.run('hoaPromoLoad_()');
  await open(slow);                                  // the tab is opened again before the answer
  release(); await settle();
  assert.ok(!/ASHA ALI/.test(card(slow)), 'the second visit starts closed, and the first visit\'s answer did not paint over it');
  assert.match(card(slow), /Fungua mapendekezo \/ Open the recommendations/, 'the button is back');
  let release2;
  const gate2 = new Promise(r => { release2 = r; });
  const away = loadAdmin(mk(b.over), ADMIN, { answer: fn => (fn === 'promoAdminList' ? gate2.then(() => portalApi(mk(b.over), ADMIN, 'promoAdminList', {}, NOW)) : undefined) });
  await open(away);
  away.run('hoaPromoLoad_()');
  away.S.view = 'dashboard'; away.S.tail = '<div id="other">the other screen\'s own tail</div>';
  const before = away.replaced.length;
  release2(); await settle();
  assert.equal(away.S.tail, '<div id="other">the other screen\'s own tail</div>', 'the other screen\'s tail is untouched');
  assert.equal(away.replaced.length, before, 'and nothing on the other screen was replaced');
  assert.match(away.run('HOA_TAIL_.promo'), /ASHA ALI/, 'the answer is kept for the next visit\'s repaint of this card, not lost');
});

test('A FAILED ASK is said on the card with a button to try again, and no table; the next press asks again', async () => {
  let n = 0;
  const b = book();
  const h = loadAdmin(mk(b.over), ADMIN, { answer: fn => (fn === 'promoAdminList' ? (++n === 1 ? new Error('Hakuna mawasiliano / the server did not answer') : undefined) : undefined) });
  await open(h);
  h.run('hoaPromoLoad_()'); await settle();
  assert.match(card(h), /Hakuna mawasiliano \/ the server did not answer/);
  assert.match(card(h), /Jaribu tena \/ Try again/);
  assert.ok(!/<table/.test(card(h)));
  h.run('hoaPromoLoad_()'); await settle();
  assert.equal(promoCalls(h).length, 2);
  assert.match(card(h), /ASHA ALI/, 'the second press drew the list');
});

test('THE TABLE: open cases first (newest first), then the closed; the average on the case\'s own scale, a dash where nobody has rated; the chips say the state', async () => {
  const b = book();
  const h = loadAdmin(mk(b.over), ADMIN);
  await open(h); h.run('hoaPromoLoad_()'); await settle();
  assert.deepEqual(rowsOf(h), ['ASHA ALI', 'BAKARI JUMA', 'CHRISTINA MOSHI']);
  const rows = [...card(h).matchAll(/<tr style="cursor:pointer"[^>]*>([^]*?)<\/tr>/g)].map(m => m[1]);
  assert.match(rows[0], /<td>Field Officer - KONGOWE<\/td><td>MANAGER<\/td><td>CREDIT ANALYST, MANAGER<\/td><td class="num">3<\/td><td class="num"><b>4 \/ 5<\/b><\/td><td><span class="chip warn">Wazi \/ Open<\/span><\/td>/);
  assert.match(rows[1], /<td>GMO<\/td><td class="num">0<\/td><td class="num"><b>—<\/b><\/td>/, 'a case nobody has rated: a dash, never a nought average');
  assert.ok(!/0 \/ 5/.test(rows[1]), 'no average of nought');
  assert.match(rows[2], /<td class="num"><b>3\.5 \/ 5<\/b><\/td><td><span class="chip ok">Inapendekezwa \/ Recommended<\/span><\/td>/);
  const head = text(card(h));
  assert.match(head, /Wazi \/ Open: 2/);
  assert.match(text(card(h)), /Kesi mpya \/ New case/, 'the admin is handed the button');
  assert.match(card(h), /onclick="return hoaPromoNew_\(\)"/, 'and it is wired inline');
  assert.match(card(h), /onclick="return hoaPromoOpen_\(0\)"/, 'a row is wired inline too');
});

test('THE CARD HOLDS NO MORE THAN THE SERVER SENT: sixty cases and a count of the older ones that are not shown', async () => {
  const many = [];
  for (let i = 0; i < 62; i++) many.push(kase({ staff_id: 'P' + i, staff_name: 'PERSON ' + String(i).padStart(2, '0'), created_at: iso(NOW - DAY - i * 1000) }));
  const h = loadAdmin(mk({ promotion_cases: many }), ADMIN);
  await open(h); h.run('hoaPromoLoad_()'); await settle();
  assert.equal(rowsOf(h).length, 60);
  assert.equal(rowsOf(h)[0], 'PERSON 00');
  assert.match(text(card(h)), /Wazi \/ Open: 62/);
  assert.match(text(card(h)), /kesi 2 za zamani hazionyeshwi\. \/ 2 older cases are not shown\./);
});

test('A VIEW-ONLY CODE reads the table and is handed no button; a book without the tables, and a viewer with no zone, are TOLD and handed none either', async () => {
  const b = book();
  const view = loadAdmin(mk(b.over), VIEW);
  await open(view); view.run('hoaPromoLoad_()'); await settle();
  assert.match(card(view), /ASHA ALI/);
  assert.ok(!/hoaPromoNew_/.test(card(view)), 'no New case button for a view-only code');
  assert.equal(view.run('hoaPromoNew_()'), false, 'and the form does not open if it is asked for');
  assert.equal(view.drawers.length, 0);
  const none = loadAdmin(mk({}, { missingTables: ['promotion_cases', 'promotion_ratings'] }), ADMIN);
  await open(none); none.run('hoaPromoLoad_()'); await settle();
  assert.match(text(card(none)), /RUN-ME-129-promotion-cases\.sql/, 'the file to run is named on the card');
  assert.ok(!/hoaPromoNew_/.test(card(none)), 'no button while the tables are not there');
  assert.match(card(none), /Soma upya \/ Read again/, 'but a way to read again once it is run');
  const nz = loadAdmin(mk(b.over), NOZONER);
  await open(nz); nz.run('hoaPromoLoad_()'); await settle();
  assert.match(text(card(nz)), /zone/i, 'a person whose teams carry no zone is told so');
  assert.ok(!/ASHA ALI|hoaPromoNew_/.test(card(nz)), 'and is handed no case and no button');
});

test('EVERY NAME, NOTE AND COMMENT IS DRAWN AS TEXT: markup on the card, in the case\'s drawer and in the form is escaped, never a tag', async () => {
  const evil = '<img src=x onerror=alert(1)>';
  const c = kase({ staff_id: 'S1', staff_name: evil + ' ASHA', note: evil + ' note', proposed_role: 'MANAGER', roles: ['MANAGER'], opened_by: evil + ' ADMIN', staff_role: evil + ' role' });
  const db = mk({ promotion_cases: [c], promotion_ratings: [rated(c, MANAGER, 4, evil + ' comment')] });
  const h = loadAdmin(db, ADMIN);
  await open(h); h.run('hoaPromoLoad_()'); await settle();
  assert.ok(h.S.tail.indexOf(evil) < 0, 'the markup is not on the card as a tag');
  assert.match(h.S.tail, /&lt;img src=x onerror=alert\(1\)&gt; ASHA/);
  h.run('hoaPromoOpen_(0)'); await settle();
  assert.ok(lastDrawer(h).indexOf(evil) < 0, 'nor in the drawer');
  assert.ok(h.els.hoaPrDetail.innerHTML.indexOf(evil) < 0, 'nor in the ratings');
  assert.match(h.els.hoaPrDetail.innerHTML, /&lt;img src=x onerror=alert\(1\)&gt; comment/);
});

/* ---------------------------------------------------------------------------------------------------- 3. the new-case form */
test('THE NEW-CASE FORM opens with HR\'s search, the roles to ask (one box each), the role proposed and a note; it asks nothing of the server by itself', async () => {
  const h = loadAdmin(mk(), ADMIN);
  await open(h); h.run('hoaPromoLoad_()'); await settle();
  const before = h.calls.length;
  assert.equal(h.run('hoaPromoNew_()'), false);
  const d = lastDrawer(h);
  for (const id of ['hoaPrFind', 'hoaPrFound', 'hoaPrPicked', 'hoaPrTo', 'hoaPrNote', 'hoaPrSave']) assert.ok(h.els[id], id + ' is in the form');
  assert.equal(h.calls.length, before, 'opening the form reads nothing');
  const values = h.ticks().map(t => t.value);
  for (const r of ['CREDIT ANALYST', 'MANAGER', 'GMO', 'HR', 'PMO']) assert.ok(values.includes(r), r + ' can be asked');
  assert.equal(new Set(values).size, values.length, 'one box for each role');
  assert.match(d, /<option value="">— Hakuna \/ None —<\/option>/, 'the role proposed is optional');
  assert.match(text(d), /1 hadi 5 \(Settings, PROMOTION_SCALE\)[^]*The rating scale will be 1 to 5/, 'the scale it will be rated on is said before the case is opened');
  assert.match(text(d), /Mtu mmoja ana kesi moja iliyo wazi kwa wakati mmoja[^]*A person has one open case at a time/);
  assert.match(text(d), /haibadilishi cheo, malipo, pointi wala ruhusa[^]*changes no role, pay, points or access/);
});

test('THE SCALE SAID IS THE SETTINGS ROW\'S: a row of 7 reads 1 to 7 in the form; a row that is not read says 5', async () => {
  const seven = loadAdmin(mk({ settings: [setting('PROMOTION_SCALE', '7')] }), ADMIN);
  await open(seven); seven.run('hoaPromoLoad_()'); await settle(); seven.run('hoaPromoNew_()');
  assert.match(text(lastDrawer(seven)), /1 hadi 7 \(Settings, PROMOTION_SCALE\)[^]*scale will be 1 to 7/);
  assert.match(text(card(seven)), /PROMOTION_SCALE \(sasa 1 hadi 7\)[^]*PROMOTION_SCALE \(now 1 to 7\)/);
  const odd = loadAdmin(mk({ settings: [setting('PROMOTION_SCALE', 'lots')] }), ADMIN);
  await open(odd); odd.run('hoaPromoLoad_()'); await settle(); odd.run('hoaPromoNew_()');
  assert.match(text(lastDrawer(odd)), /1 hadi 5 \(Settings, PROMOTION_SCALE\)/);
});

test('THE PERSON SEARCH asks HR\'s registry after a pause of three letters; a late answer never paints over a later one; a pick is shown; an Inactive person is not offered', async () => {
  const gates = {};
  const h = loadAdmin(mk(), ADMIN, { answer: (fn, args) => { if (fn === 'dedStaffFind') { gates[args.q] = deferred(); return gates[args.q].p; } return undefined; } });
  await open(h); h.run('hoaPromoLoad_()'); await settle(); h.run('hoaPromoNew_()');
  const inp = h.els.hoaPrFind;
  inp.value = 'as'; inp.oninput(); await h.pause();
  assert.equal(h.calls.filter(c => c[0] === 'dedStaffFind').length, 0, 'two letters ask nothing');
  inp.value = 'asha'; inp.oninput(); await h.pause();
  inp.value = 'bakari'; inp.oninput(); await h.pause();
  assert.deepEqual(h.calls.filter(c => c[0] === 'dedStaffFind').map(c => c[1].q), ['asha', 'bakari']);
  const find = q => portalApi(mk(), ADMIN, 'dedStaffFind', { q }, NOW);
  gates.bakari.res(await find('bakari')); await settle();
  assert.match(h.els.hoaPrFound.innerHTML, /BAKARI JUMA/);
  gates.asha.res(await find('asha')); await settle();
  assert.ok(!/ASHA ALI/.test(h.els.hoaPrFound.innerHTML), 'the late answer for "asha" did not paint over the later one for "bakari"');
  // an Inactive person is not offered
  const g2 = loadAdmin(mk(), ADMIN);
  await open(g2); g2.run('hoaPromoLoad_()'); await settle(); g2.run('hoaPromoNew_()');
  g2.els.hoaPrFind.value = 'eliza'; g2.els.hoaPrFind.oninput(); await g2.pause();
  assert.ok(!/ELIZA/.test(g2.els.hoaPrFound.innerHTML), 'a person who is Inactive is not offered');
  // a pick is shown and the box goes
  g2.els.hoaPrFind.value = 'asha'; g2.els.hoaPrFind.oninput(); await g2.pause();
  assert.match(g2.els.hoaPrFound.innerHTML, /ASHA ALI/);
  assert.equal(g2.els.hoaPrFound.style.display, 'block');
  g2.els.hoaPrFound.onmousedown({ target: { getAttribute: k => (k === 'data-i' ? '0' : null), parentNode: null }, preventDefault() {} });
  assert.match(g2.els.hoaPrPicked.innerHTML, /ASHA ALI/);
  assert.equal(g2.els.hoaPrFound.style.display, 'none');
  assert.equal(g2.run('HOA_PROMO_.picked.id'), 'S1');
});

test('A SAVE sends nothing without a person and a role; with both it sends the case ONCE with one number for the opening, says it, closes the form and reads the list again; the case is in the book', async () => {
  const db = mk();
  const h = loadAdmin(db, ADMIN);
  await open(h); h.run('hoaPromoLoad_()'); await settle(); h.run('hoaPromoNew_()');
  const sends = () => h.calls.filter(c => c[0] === 'promoAdminOpen');
  h.els.hoaPrSave.onclick();
  assert.deepEqual(h.toasts.pop(), ['Chagua mtu kutoka kwenye orodha ya HR. / Choose a person from HR\'s list.', true]);
  h.els.hoaPrFind.value = 'asha'; h.els.hoaPrFind.oninput(); await h.pause();
  h.els.hoaPrFound.onmousedown({ target: { getAttribute: k => (k === 'data-i' ? '0' : null), parentNode: null }, preventDefault() {} });
  h.els.hoaPrSave.onclick();
  assert.match(h.toasts.pop()[0], /Chagua angalau wadhifa mmoja/);
  assert.equal(sends().length, 0, 'nothing was sent without a person and a role');
  for (const t of h.ticks()) t.checked = ['CREDIT ANALYST', 'MANAGER'].includes(t.value);
  h.els.hoaPrTo.value = 'MANAGER'; h.els.hoaPrNote.value = 'Strong on recovery';
  const listBefore = h.calls.filter(c => c[0] === 'promoAdminList').length;
  h.els.hoaPrSave.onclick(); h.els.hoaPrSave.onclick();
  assert.equal(h.els.hoaPrSave.disabled, true, 'the button is off while it is saved');
  await settle();
  assert.equal(sends().length, 1, 'a second press while it was being saved sent nothing');
  const sent = sends()[0][1];
  assert.deepEqual({ ...sent, sid: undefined }, { key: 'S1', roles: ['CREDIT ANALYST', 'MANAGER'], proposed: 'MANAGER', note: 'Strong on recovery', sid: undefined });
  assert.match(sent.sid, /^p[a-z0-9]{8,}$/, 'one number made for the opening');
  assert.match(h.toasts.pop()[0], /Kesi imefunguliwa: ASHA ALI\. Wadhifa 2 wataona kwenye kengele\. \/ Case opened\. 2 role\(s\) will find it on the bell\./);
  assert.ok(h.drawers.includes('closed'), 'the form is closed');
  assert.equal(h.calls.filter(c => c[0] === 'promoAdminList').length, listBefore + 1, 'the list is read again');
  const kept = db._dump('promotion_cases');
  assert.equal(kept.length, 1);
  assert.equal(kept[0].staff_id, 'S1'); assert.deepEqual([...kept[0].roles], ['CREDIT ANALYST', 'MANAGER']); assert.equal(kept[0].proposed_role, 'MANAGER'); assert.equal(kept[0].status, 'open'); assert.equal(kept[0].scale_max, 5);
  assert.match(card(h), /ASHA ALI/, 'and the card shows it');
});

test('A REFUSAL is said and the button is given back; the next press carries the SAME number (a retry is one case); a new opening makes another', async () => {
  let n = 0;
  const db = mk();
  const h = loadAdmin(db, ADMIN, { answer: fn => (fn === 'promoAdminOpen' && ++n === 1 ? new Error('Mtu huyu ana kesi iliyo wazi. / This person already has an open case.') : undefined) });
  await open(h); h.run('hoaPromoLoad_()'); await settle(); h.run('hoaPromoNew_()');
  h.els.hoaPrFind.value = 'bakari'; h.els.hoaPrFind.oninput(); await h.pause();
  h.els.hoaPrFound.onmousedown({ target: { getAttribute: k => (k === 'data-i' ? '0' : null), parentNode: null }, preventDefault() {} });
  h.ticks()[0].checked = true;
  h.els.hoaPrSave.onclick(); await settle();
  assert.match(h.toasts.pop()[0], /^Haikuhifadhiwa \/ NOT saved: Mtu huyu ana kesi iliyo wazi\./);
  assert.equal(h.els.hoaPrSave.disabled, false, 'the button is given back');
  assert.ok(!h.drawers.includes('closed'), 'the form stays open');
  h.els.hoaPrSave.onclick(); await settle();
  const sends = h.calls.filter(c => c[0] === 'promoAdminOpen').map(c => c[1]);
  assert.equal(sends.length, 2);
  assert.equal(sends[0].sid, sends[1].sid, 'the retry carries the same number');
  assert.equal(db._dump('promotion_cases').length, 1);
  h.run('hoaPromoNew_()');
  assert.notEqual(h.run('HOA_PROMO_.sid'), sends[0].sid, 'a new opening makes a new number');
});

test('A PERSON THE ADMIN MAY NOT REACH, or ONE ALREADY OPEN, is refused by the server and said so on the form (the page decides nothing)', async () => {
  const b = book();
  const h = loadAdmin(mk(b.over), ADMIN);
  await open(h); h.run('hoaPromoLoad_()'); await settle(); h.run('hoaPromoNew_()');
  h.els.hoaPrFind.value = 'asha'; h.els.hoaPrFind.oninput(); await h.pause();
  h.els.hoaPrFound.onmousedown({ target: { getAttribute: k => (k === 'data-i' ? '0' : null), parentNode: null }, preventDefault() {} });
  h.ticks()[0].checked = true;
  h.els.hoaPrSave.onclick(); await settle();
  assert.match(h.toasts.pop()[0], /NOT saved: [^]*(open case|kesi)/i, 'ASHA ALI already has an open case');
  assert.equal(h.els.hoaPrSave.disabled, false);
});

/* ---------------------------------------------------------------------------------------------------- 4. a case in full, and closing it */
test('A CASE IN FULL: every rating with who gave it and the comment, the mean of each role, asked ONCE for that case; the way to close it only while it is open', async () => {
  const b = book();
  const h = loadAdmin(mk(b.over), ADMIN);
  await open(h); h.run('hoaPromoLoad_()'); await settle();
  h.run('hoaPromoOpen_(0)');
  assert.deepEqual(h.calls.filter(c => c[0] === 'promoAdminDetail'), [['promoAdminDetail', { key: b.c1.id }]], 'one request, for that case');
  assert.match(lastDrawer(h), /<h3>ASHA ALI<\/h3>/);
  assert.match(text(lastDrawer(h)), /CREDIT ANALYST, MANAGER/);
  assert.match(text(lastDrawer(h)), /Inapakia/, 'loading is said until the ratings arrive');
  await settle();
  const t = text(h.els.hoaPrDetail.innerHTML);
  assert.match(t, /Wastani \/ Average 4 \/ 5/);
  assert.match(t, /Wamejibu \/ Rated 3 · chini \/ lowest 3 · juu \/ highest 5/);
  assert.match(t, /CARA CREDIT CREDIT ANALYST 4 Reliable/); assert.match(t, /CHARLES CREDIT CREDIT ANALYST 3 —/); assert.match(t, /MUSA MANAGER MANAGER 5 Knows the teams/);
  assert.match(t, /CREDIT ANALYST 2 3\.5/); assert.match(t, /MANAGER 1 5/, 'the mean of each role');
  assert.ok(h.els.hoaPrClose && h.els.hoaPrHow && h.els.hoaPrWhy, 'an open case can be closed by a person who may write');
  assert.match(lastDrawer(h), /<option value="recommended">[^<]*<\/option><option value="not_yet">[^<]*<\/option><option value="no">[^<]*<\/option><option value="withdrawn">/, 'the four words, in this order');
  // the closed one: its outcome and its note, and no way to close it again
  h.run('hoaPromoOpen_(2)'); await settle();
  const d = text(lastDrawer(h));
  assert.match(d, /Inapendekezwa \/ Recommended/); assert.match(d, /Maelezo ya kufunga \/ Closing note: Fits the role/); assert.match(d, /Imefungwa na \/ Closed by THE ADMIN/);
  assert.ok(!h.els.hoaPrClose, 'a closed case has no close button');
  assert.equal(h.run('hoaPromoOpen_(99)'), false, 'a row that is not there opens nothing');
});

test('A CASE THAT NOBODY HAS RATED says so; a view-only code reads the ratings and is handed no way to close', async () => {
  const b = book();
  const h = loadAdmin(mk(b.over), VIEW);
  await open(h); h.run('hoaPromoLoad_()'); await settle();
  h.run('hoaPromoOpen_(1)'); await settle();
  assert.match(text(h.els.hoaPrDetail.innerHTML), /Hakuna aliyetoa kiwango bado\. \/ Nobody has rated yet\./);
  assert.ok(!h.els.hoaPrClose, 'a view-only code has no close button');
  h.run('hoaPromoOpen_(0)'); await settle();
  assert.match(text(h.els.hoaPrDetail.innerHTML), /CARA CREDIT/, 'it reads who rated what');
});

test('A DETAIL THAT CANNOT BE READ is said in the drawer, and a late answer of an earlier case never paints over the one open now', async () => {
  const b = book();
  const gates = {};
  const h = loadAdmin(mk(b.over), ADMIN, { answer: (fn, args) => { if (fn === 'promoAdminDetail') { gates[args.key] = deferred(); return gates[args.key].p; } return undefined; } });
  await open(h); h.run('hoaPromoLoad_()'); await settle();
  h.run('hoaPromoOpen_(0)'); h.run('hoaPromoOpen_(1)');
  gates[b.c2.id].rej(new Error('Kesi hii haipo. / That case is not there.')); await settle();
  assert.match(h.els.hoaPrDetail.innerHTML, /Kesi hii haipo\. \/ That case is not there\./);
  gates[b.c1.id].res(await portalApi(mk(b.over), ADMIN, 'promoAdminDetail', { key: b.c1.id }, NOW)); await settle();
  assert.ok(!/CARA CREDIT/.test(h.els.hoaPrDetail.innerHTML), 'the answer for the first case did not paint over the second\'s drawer');
});

test('CLOSING asks the server once with the word and the note, says it, closes the drawer and reads the list again; the case is closed in the book; a double press is one press', async () => {
  const b = book();
  const db = mk(b.over);
  const h = loadAdmin(db, ADMIN);
  await open(h); h.run('hoaPromoLoad_()'); await settle();
  h.run('hoaPromoOpen_(0)'); await settle();
  h.els.hoaPrHow.value = 'not_yet'; h.els.hoaPrWhy.value = 'Ask again in March';
  const listBefore = h.calls.filter(c => c[0] === 'promoAdminList').length;
  h.els.hoaPrClose.onclick(); h.els.hoaPrClose.onclick();
  assert.equal(h.els.hoaPrClose.disabled, true);
  await settle();
  assert.deepEqual(h.calls.filter(c => c[0] === 'promoAdminClose'), [['promoAdminClose', { key: b.c1.id, what: 'not_yet', note: 'Ask again in March' }]], 'one request');
  assert.deepEqual(h.toasts.pop(), ['Kesi imefungwa. / The case is closed.', false]);
  assert.ok(h.drawers.includes('closed'));
  assert.equal(h.calls.filter(c => c[0] === 'promoAdminList').length, listBefore + 1);
  const row = db._dump('promotion_cases').find(c => c.id === b.c1.id);
  assert.equal(row.status, 'closed'); assert.equal(row.outcome, 'not_yet'); assert.equal(row.outcome_note, 'Ask again in March'); assert.equal(row.closed_by, 'THE ADMIN');
  assert.match(card(h), /Hapana|Bado \/ Not yet/, 'the card shows the new state');
});

test('A CLOSE THAT IS REFUSED (the case was closed by somebody else) is said and the button is given back', async () => {
  const b = book();
  const h = loadAdmin(mk(b.over), ADMIN, { answer: fn => (fn === 'promoAdminClose' ? new Error('Kesi hii imefungwa tayari. / This case is already closed.') : undefined) });
  await open(h); h.run('hoaPromoLoad_()'); await settle();
  h.run('hoaPromoOpen_(0)'); await settle();
  h.els.hoaPrClose.onclick(); await settle();
  assert.match(h.toasts.pop()[0], /^Haikufungwa \/ NOT closed: Kesi hii imefungwa tayari\./);
  assert.equal(h.els.hoaPrClose.disabled, false);
  assert.ok(!h.drawers.includes('closed'));
});

/* ---------------------------------------------------------------------------------------------------- 5. what the card says it is not */
test('THE CARD SAYS WHAT IT IS NOT, in both languages, and the page names no word of the write-off or the audit\'s vocabulary', async () => {
  const b = book();
  const h = loadAdmin(mk(b.over), ADMIN);
  await open(h);
  const closed = text(card(h));
  assert.match(closed, /Ni kumbukumbu ya maoni tu: haimpandishi mtu cheo wala kubadilisha malipo, pointi au ruhusa; cheo hubadilishwa kwenye msimbo wake kule Settings/);
  assert.match(closed, /It records opinions only: it promotes nobody and changes no pay, points or access; a role is changed on the access code in Settings/);
  h.run('hoaPromoLoad_()'); await settle();
  const open_ = text(card(h));
  assert.match(open_, /Kila mwenye wadhifa uliochaguliwa anaona kipengee kwenye kengele/);
  assert.match(open_, /A role that works only in the HOPE Calls app is not told: the bell is the portal's/, 'who is NOT told is said plainly');
  assert.match(open_, /There is no bar: the average is information, and the admin decides/);
  assert.deepEqual(findWords(open_, STAFF_WORDS), [], 'the open card names the write-off');
  h.run('hoaPromoNew_()');
  assert.deepEqual(findWords(text(lastDrawer(h)), STAFF_WORDS), [], 'the form names the write-off');
  h.run('hoaPromoOpen_(0)'); await settle();
  assert.deepEqual(findWords(text(lastDrawer(h)) + ' ' + text(h.els.hoaPrDetail.innerHTML), STAFF_WORDS), [], 'the case\'s drawer names the write-off');
  const block = HOA.slice(HOA.indexOf('PROMOTION RECOMMENDATIONS --'), HOA.indexOf('STAFF CHANGES -- the HR shift'));
  assert.ok(block.length > 8000, 'the promotion block of the module was found');
  assert.deepEqual(findWords(block, STAFF_WORDS), [], 'the module\'s promotion code and words name the write-off');
});

test('THE SETTINGS GROUP: one row, PROMOTION_SCALE, a number, blank = 5, said in both languages, right after the Performance watch', () => {
  const at = ADMINJS.indexOf("id:'promotion'");
  assert.ok(at > ADMINJS.indexOf("id:'performanceWatch'") && at < ADMINJS.indexOf("id:'rotation'"), 'the group is between the watch and the rotation');
  const g = ADMINJS.slice(at, ADMINJS.indexOf("id:'rotation'", at));
  assert.match(g, /key:'PROMOTION_SCALE'/); assert.match(g, /type:'number'/); assert.match(g, /dflt:'5'/);
  assert.match(g, /namba nzima kuanza 2 hadi 10|kuanzia 2 hadi 10/); assert.match(g, /whole number from 2 to 10/);
  assert.match(g, /Wazi = 5/); assert.match(g, /Blank = 5/);
  assert.equal((g.match(/key:'/g) || []).length, 1, 'one row and no other');
  assert.deepEqual(findWords(g, STAFF_WORDS), []);
});

/* ---------------------------------------------------------------------------------------------------- 6. the asked person's drawer */
const openAsked = async (user, over, answer) => {
  const b = book();
  const h = loadAsked(mk(over || b.over), user, answer ? { answer } : {});
  return { h, b };
};

test('THE ASKED PERSON\'S DRAWER: asks the server once, draws the case with the scale\'s buttons and nothing of anybody else\'s rating; their own is the one chosen', async () => {
  const b = book();
  const { h } = await openAsked(CREDIT, b.over);
  const p = h.run('promoOpen_("' + b.c1.id + '")');
  await p;
  assert.deepEqual(h.calls, [['promoMine', {}]], 'one request');
  const d = lastDrawer(h);
  assert.match(d, /<div class="sub">ASHA ALI<\/div>/);
  const t = text(d);
  assert.match(t, /Wadhifa wake sasa \/ Role now Field Officer - KONGOWE/); assert.match(t, /Zone DAR EAST/); assert.match(t, /Anapendekezwa kuwa \/ Proposed role MANAGER/);
  assert.match(t, /Imefunguliwa na \/ Opened by THE ADMIN/); assert.match(t, /Kipimo \/ Scale 1 hadi \/ to 5/);
  assert.match(t, /Maelezo ya aliyefungua \/ Why it was put forward: Strong on recovery/);
  assert.deepEqual(h.rates().map(r => r.n), ['1', '2', '3', '4', '5'], 'one button for each number of the scale');
  assert.deepEqual(h.rates().map(r => r.className), ['btn sm pmRate ghost', 'btn sm pmRate ghost', 'btn sm pmRate ghost', 'btn sm pmRate', 'btn sm pmRate ghost'], 'only their own rating (4) is the filled one');
  assert.equal(h.els.pmWhy.value, '', 'the box for adding is empty');
  assert.match(d, /<div id="pmSaid"[^>]*>Reliable<\/div>/, 'and their own comment is there, to read');
  assert.match(text(h.els.pmPicked.innerHTML || d), /Umechagua \/ Chosen: 4 \/ 5/);
  for (const other of ['CHARLES CREDIT', 'MUSA MANAGER', 'Knows the teams']) assert.ok(d.indexOf(other) < 0, 'nobody else\'s rating or name is in the drawer: ' + other);
  assert.equal(h.els.pmSave && /Badilisha \/ Change/.test(d), true, 'a rating already given is changed, not saved again');
});

test('THE SCALE OF THE CASE IS THE CASE\'S: a case opened on 7 shows 1 to 7 however Settings reads now', async () => {
  const c = kase({ staff_id: 'S1', staff_name: 'ASHA ALI', roles: ['CREDIT ANALYST'], scale_max: 7 });
  const h = loadAsked(mk({ promotion_cases: [c], settings: [setting('PROMOTION_SCALE', '3')] }), CREDIT);
  await h.run('promoOpen_("' + c.id + '")');
  assert.deepEqual(h.rates().map(r => r.n), ['1', '2', '3', '4', '5', '6', '7']);
  assert.match(text(lastDrawer(h)), /Kipimo \/ Scale 1 hadi \/ to 7/);
});

test('A CHOICE AND A SAVE: nothing is sent without a number; a number is sent with the comment ONCE; it is said, the drawer closes and the bell is refreshed; the book keeps it under role and name', async () => {
  const b = book();
  const db = mk({ promotion_cases: [b.c1, b.c2], promotion_ratings: [] });
  const h = loadAsked(db, CREDIT);
  await h.run('promoOpen_("' + b.c1.id + '")');
  h.els.pmSave.onclick();
  assert.deepEqual(h.toasts.pop(), ['Chagua kiwango kwanza. / Choose a rating first.', true]);
  assert.equal(h.calls.filter(c => c[0] === 'promoRate').length, 0, 'nothing was sent without a choice');
  h.rates()[3].onclick();
  assert.equal(h.rates()[3].className, 'btn sm pmRate', 'the chosen one is the filled one'); assert.equal(h.rates()[0].className, 'btn sm pmRate ghost');
  assert.match(h.els.pmPicked.textContent, /Umechagua \/ Chosen: 4 \/ 5/);
  h.rates()[1].onclick();
  assert.equal(h.rates()[3].className, 'btn sm pmRate ghost', 'choosing another puts the first one back');
  h.rates()[3].onclick();
  h.els.pmWhy.value = 'Dependable';
  h.els.pmSave.onclick(); h.els.pmSave.onclick();
  assert.equal(h.els.pmSave.disabled, true);
  await settle();
  assert.deepEqual(h.calls.filter(c => c[0] === 'promoRate'), [['promoRate', { key: b.c1.id, rating: 4, add: 'Dependable' }]], 'one request');
  assert.deepEqual(h.toasts.pop(), ['Kiwango chako kimehifadhiwa. / Your rating is saved.', false]);
  assert.ok(h.drawers.includes('closed')); assert.equal(h.bells.length, 1, 'the bell is refreshed');
  const kept = db._dump('promotion_ratings');
  assert.equal(kept.length, 1); assert.equal(kept[0].rater_key, 'CREDIT ANALYST|CARA CREDIT'); assert.equal(kept[0].rating, 4); assert.equal(kept[0].comment, '2026-12-21: Dependable', 'what was typed, under the day');
  assert.ok(!JSON.stringify(kept).includes(CREDIT.code), 'the access code is nowhere in what is kept');
});

test('A SAVE THAT IS REFUSED is said and the button is given back; the person can try again', async () => {
  const b = book();
  const h = loadAsked(mk(b.over), CREDIT, { answer: fn => (fn === 'promoRate' ? new Error('Kesi hii imefungwa. / This case is closed.') : undefined) });
  await h.run('promoOpen_("' + b.c1.id + '")');
  h.rates()[2].onclick(); h.els.pmSave.onclick(); await settle();
  assert.match(h.toasts.pop()[0], /^Hakikuhifadhiwa \/ NOT saved: Kesi hii imefungwa\./);
  assert.equal(h.els.pmSave.disabled, false);
  assert.ok(!h.drawers.includes('closed'));
  assert.equal(h.bells.length, 0);
});

test('A CASE THAT IS CLOSED, OR NOT ASKED OF THIS PERSON, or about THEM, says so and opens no drawer; the bell is refreshed so the item goes', async () => {
  const b = book();
  // closed since the bell was drawn
  const gone = loadAsked(mk(b.over), CREDIT);
  await gone.run('promoOpen_("' + b.c3.id + '")');
  assert.equal(gone.drawers.length, 0);
  assert.deepEqual(gone.toasts.pop(), ['Kesi hii imefungwa au haikuombwa kwako. / This case is closed or was not asked of you.', true]);
  assert.equal(gone.bells.length, 1);
  // a case that asks another role
  const other = loadAsked(mk(b.over), MANAGER);
  await other.run('promoOpen_("' + b.c2.id + '")');
  assert.equal(other.drawers.length, 0, 'ASHA\'s case asks CREDIT ANALYST and MANAGER; BAKARI\'s asks GMO only');
  // about oneself (DAUDI is the candidate S4's own code)
  const self = loadAsked(mk({ promotion_cases: [kase({ staff_id: 'S4', staff_name: 'DAUDI KIMARO', roles: ['CREDIT ANALYST'] })] }), DAUDI);
  await self.run('promoOpen_("' + self.db._dump('promotion_cases')[0].id + '")');
  assert.equal(self.drawers.length, 0, 'a person is never asked about themselves');
  // the tables are not there
  const none = loadAsked(mk({}, { missingTables: ['promotion_cases', 'promotion_ratings'] }), CREDIT);
  await none.run('promoOpen_("' + b.c1.id + '")');
  assert.equal(none.drawers.length, 0);
  assert.match(none.toasts.pop()[0], /RUN-ME-129-promotion-cases\.sql/);
  // the read fails
  const bad = loadAsked(mk(b.over), CREDIT, { answer: fn => (fn === 'promoMine' ? new Error('Hakuna mawasiliano / the server did not answer') : undefined) });
  await bad.run('promoOpen_("' + b.c1.id + '")');
  assert.deepEqual(bad.toasts.pop(), ['Hakuna mawasiliano / the server did not answer', true]);
});

test('A VIEW-ONLY CODE that is asked can read the case and give no rating: the buttons are off and there is no Save', async () => {
  const b = book();
  const h = loadAsked(mk(b.over), { ...CREDIT, readOnly: true, code: 'ZQ-VW-0009', name: 'VIEW ONLY CREDIT' });
  await h.run('promoOpen_("' + b.c1.id + '")');
  assert.ok(lastDrawer(h), 'it can read the case');
  assert.ok(h.rates().length === 5 && h.rates().every(r => r.disabled), 'every button is off');
  assert.ok(!h.els.pmSave, 'no Save');
  assert.match(text(lastDrawer(h)), /Unaweza kusoma tu: huwezi kutoa kiwango\. \/ You can only read: you cannot give a rating\./);
});

test('THE ASKED PERSON\'S DRAWER SAYS WHAT IT IS NOT and what the others see, in both languages; every name and note is drawn as TEXT; no word of the write-off or of the audit is on it', async () => {
  const evil = '<img src=x onerror=alert(1)>';
  const c = kase({ staff_id: 'S1', staff_name: evil + ' ASHA', staff_role: evil + ' role', note: evil + ' note', opened_by: evil + ' ADMIN', roles: ['CREDIT ANALYST'], proposed_role: 'MANAGER' });
  const h = loadAsked(mk({ promotion_cases: [c], promotion_ratings: [rated(c, CREDIT, 4, evil + ' mine')] }), CREDIT);
  await h.run('promoOpen_("' + c.id + '")');
  const d = lastDrawer(h);
  assert.ok(d.indexOf(evil) < 0, 'no markup of a name or a note is a tag');
  assert.match(d, /&lt;img src=x onerror=alert\(1\)&gt; ASHA/);
  assert.equal(h.els.pmWhy.value, '', 'the box for adding is empty');
  assert.ok(d.indexOf('&lt;img src=x onerror=alert(1)&gt; mine</div>') >= 0, 'their own comment is shown as TEXT, not markup');
  const t = text(d);
  assert.match(t, /Unaweza kubadilisha kiwango chako hadi kesi ifungwe/); assert.match(t, /You can change your rating until the case is closed/);
  assert.match(t, /hakuna anayepandishwa cheo, na hakuna malipo, pointi wala ruhusa zinazobadilika kwa sababu ya kiwango chako/);
  assert.match(t, /nobody is promoted, and no pay, points or access change because of your rating/);
  assert.match(t, /Wengine wanaoulizwa hawaoni kiwango chako/); assert.match(t, /The other people asked do not see your rating/);
  assert.deepEqual(findWords(t, STAFF_CHECKLIST), [], 'staff read this drawer: not a word of the write-off or of the audit\'s vocabulary');
  assert.deepEqual(findWords(PROMO, STAFF_CHECKLIST), [], 'nor is one in the module\'s own source');
});

/* ---------------------------------------------------------------------------------------------------- 7. the core page's bell */
const noComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const fnText = (src, name) => {
  const i = src.indexOf('function ' + name + '(');
  assert.ok(i >= 0, name + ' is on the page');
  const j = src.indexOf('\n}\n', i);
  assert.ok(j > i, name + ' ends where a function ends');
  return src.slice(i, j + 2);
};

/** The portal's real bellOpen and bellPromo_, run with stand-ins: the rows it draws, what it wires, and what a tap fetches. */
function bell(items, opts) {
  opts = opts || {};
  const log = { drawn: [], srv: [], toasts: [], mods: [], opened: [] };
  const rows = [];
  const mkRow = (attrs) => { const c = new Set(); return { attrs, classes: c, onclick: null, onkeydown: null, classList: { add: x => c.add(x), remove: x => c.delete(x), contains: x => c.has(x) }, getAttribute: k => (k in attrs ? attrs[k] : null) }; };
  const sb = vm.createContext({
    S: { notif: { items, unseen: 0 } },
    drawer: h => {
      log.drawn.push(h); rows.length = 0;
      for (const m of h.matchAll(/<div class="nrow([^"]*)"([^>]*)>/g)) {
        const attrs = {}; for (const a of m[2].matchAll(/([a-z-]+)="([^"]*)"/g)) attrs[a[1]] = unesc(a[2]);
        const r = mkRow(attrs); r.cls = m[1]; rows.push(r);
      }
    },
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    eatDt_: s => String(s || '').slice(0, 16),
    pushOffer_: () => false, pushBlock_: () => '', pushState_: () => {},
    BELL_CARD_BUSY_: {},
    document: { querySelectorAll: sel => (sel === '#notifList .nrow.tap' ? rows.filter(r => /\btap\b/.test(r.cls)) : sel === '#notifList .nrow.promo' ? rows.filter(r => /\bpromo\b/.test(r.cls)) : []) },
    $: () => null,
    srv: (...a) => { log.srv.push(a); return Promise.resolve({}); },
    closeDrawer: () => {}, bellRefresh: () => {},
    toast: (...a) => log.toasts.push(a),
    modLoad_: name => { log.mods.push(name); return opts.modLoad ? opts.modLoad(name) : Promise.resolve(); },
    promoOpen_: id => { log.opened.push(id); return opts.open ? opts.open(id) : Promise.resolve(); },
    bellCard_: el => log.opened.push(['customer', el.getAttribute('data-ref')]),
  });
  vm.runInContext('var BELL_PROMO_BUSY_ = false;\n' + fnText(APP, 'bellOpen') + '\n' + fnText(APP, 'bellPromo_'), sb);
  return { sb, log, rows, open: () => vm.runInContext('bellOpen', sb)(), tap: r => vm.runInContext('bellPromo_', sb)(r), busy: () => vm.runInContext('BELL_PROMO_BUSY_', sb) };
}
const ITEMS = [
  { kind: 'promo', id: 'q00000000-0000-4000-8000-000000000001', ref: '', team: '', who: 'ASHA ALI', by: 'THE ADMIN', what: 'Toa au badilisha kiwango na maoni (kupandishwa kuwa MANAGER) / Give or change your rating and comment (to be promoted to MANAGER)', at: '2026-12-21T05:00:00.000Z', unseen: true },
  { kind: 'complaint', id: 'c1', ref: '600123', team: 'KONGOWE', who: 'A CUSTOMER', by: 'AN OFFICER', what: 'Late', at: '2026-12-21T04:00:00.000Z', unseen: false },
  { kind: 'comment', id: 'm1', ref: '', team: 'KONGOWE', who: 'ANOTHER', by: 'AN OFFICER', what: 'Visited', at: '2026-12-21T03:00:00.000Z', unseen: false },
];

test('THE BELL DRAWS A PROMOTION ITEM AS ITS OWN KIND: the label, the case id without its letter, a button for the keyboard, and no customer data; customer items are as they were', () => {
  const b = bell(ITEMS);
  b.open();
  assert.equal(b.rows.length, 3);
  const [promo, complaint, comment] = b.rows;
  assert.match(promo.cls, /\bnew\b/); assert.match(promo.cls, /\bpromo\b/); assert.ok(!/\btap\b/.test(promo.cls), 'it is not a customer\'s item');
  assert.equal(promo.attrs['data-case'], '00000000-0000-4000-8000-000000000001', 'the case id, without the letter that keeps it apart from a customer\'s id');
  assert.equal(promo.attrs['data-ref'], undefined, 'no REF: it names no customer'); assert.equal(promo.attrs.role, 'button'); assert.equal(promo.attrs.tabindex, '0');
  assert.match(promo.attrs['aria-label'], /Fungua pendekezo \/ Open the promotion recommendation/);
  const html = b.log.drawn[0];
  assert.match(text(html), /Pendekezo la kupandishwa cheo \/ Promotion recommendation — ASHA ALI Toa au badilisha kiwango na maoni \(kupandishwa kuwa MANAGER\)[^]*Imefunguliwa na \/ Opened by THE ADMIN · 2026-12-21T05:00/);
  assert.ok(!/Lalamiko \/ Complaint — ASHA/.test(text(html)), 'a promotion item is not drawn as a complaint');
  assert.match(complaint.cls, /\btap\b/); assert.ok(!/\bpromo\b/.test(complaint.cls)); assert.equal(complaint.attrs['data-ref'], '600123');
  assert.ok(!/\btap\b|\bpromo\b/.test(comment.cls), 'an item with no REF is only read');
  assert.match(text(html), /Lalamiko \/ Complaint — A CUSTOMER/); assert.match(text(html), /Maoni \/ Follow-up — ANOTHER/);
});

test('A TAP ON THE PROMOTION ITEM fetches the module and opens the drawer for THAT case, once; Enter and Space do the same; a second tap while it is being fetched does nothing; a failure is said and the item is free again', async () => {
  const d = deferred();
  const b = bell(ITEMS, { modLoad: () => d.p });
  b.open();
  const row = b.rows[0];
  assert.equal(typeof row.onclick, 'function', 'the item answers a click'); assert.equal(typeof row.onkeydown, 'function', 'and a key');
  assert.equal(typeof b.rows[1].onclick, 'function', 'a customer item is wired by the customer rule (it opens the customer card), as it always was');
  assert.deepEqual(b.log.mods, [], 'nothing is fetched when the bell draws');
  b.rows[1].onclick();
  assert.deepEqual(b.log.opened, [['customer', '600123']], 'a tap on a customer item opens the customer, as it always did');
  assert.deepEqual(b.log.mods, [], 'and fetches no promotion module'); b.log.opened.length = 0;
  row.onclick(); row.onclick(); row.onkeydown({ key: 'Enter', preventDefault() {} });
  assert.deepEqual(b.log.mods, ['promo'], 'the module is fetched by the first tap alone');
  assert.equal(row.classes.has('nbusy'), true, 'the item shows it is being fetched'); assert.equal(b.busy(), true);
  d.res(); await settle();
  assert.deepEqual(b.log.opened, ['00000000-0000-4000-8000-000000000001'], 'the drawer is asked for the case the item names, once');
  assert.equal(row.classes.has('nbusy'), false); assert.equal(b.busy(), false);
  let prevented = false;
  row.onkeydown({ key: ' ', preventDefault() { prevented = true; } }); await settle();
  assert.ok(prevented, 'Space does not scroll the list'); assert.equal(b.log.opened.length, 2);
  b.log.mods.length = 0;
  row.onkeydown({ key: 'a', preventDefault() { throw new Error('a letter is not a tap'); } }); await settle();
  assert.equal(b.log.mods.length, 0);
  // the module cannot be fetched
  const bad = bell(ITEMS, { modLoad: () => Promise.reject(new Error('Haikupakuliwa / could not be fetched')) });
  bad.open(); bad.rows[0].onclick(); await settle();
  assert.deepEqual(bad.log.toasts.pop(), ['Haikupakuliwa / could not be fetched', true]);
  assert.equal(bad.busy(), false, 'the item is free again');
  assert.equal(bad.log.opened.length, 0);
});

test('THE PAGE\'S CORE: the three reads are on the read list (a write wipes the page\'s answers), the three writes are not; the module has no tab; a promotion row is styled like a tappable one', () => {
  const reads = APP.match(/var READ_FNS = \{([^}]*)\}/)[1];
  for (const f of ['promoAdminList', 'promoAdminDetail', 'promoMine']) assert.match(reads, new RegExp('\\b' + f + ':1'), f + ' is a read');
  for (const f of ['promoAdminOpen', 'promoAdminClose', 'promoRate']) assert.ok(!new RegExp('\\b' + f + '\\b').test(reads), f + ' is a write: it wipes what the page remembers');
  assert.ok(!/MOD_OF[^;]*\bpromo\b/.test(APP.slice(APP.indexOf('var MOD_OF'), APP.indexOf('var MOD_OF') + 4000)), 'promo is a helper module with no tab: MOD_OF does not name it');
  for (const sel of ['.nrow.promo{cursor:pointer;position:relative;padding-right:30px}', '.nrow.promo::after{content:"\\203A"', '.nrow.promo:hover{background:var(--b50)}', '.nrow.promo:focus-visible{', '.nrow.promo.nbusy{opacity:.55}', '.nrow.new.promo{padding-right:46px}'])
    assert.ok(APP.indexOf(sel) >= 0, 'the stylesheet has ' + sel);
  const open = noComments(fnText(APP, 'bellPromo_'));
  assert.match(open, /modLoad_\('promo'\)\.then\(function\(\)\{ return promoOpen_\(id\); \}\)/, 'the tap fetches the module, then opens the drawer');
  assert.ok(!/srv\(/.test(open), 'and asks the server nothing itself');
  assert.ok(!/promoMine|promoRate/.test(noComments(fnText(APP, 'bellOpen')) + noComments(fnText(APP, 'bellRefresh'))), 'the bell\'s draw and refresh never ask for the promotion read');
});
