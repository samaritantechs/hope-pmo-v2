/* THE PERFORMANCE WATCH, THE PAGE (handbook Part 266) -- the module public/mod/hopeadmin.js is RUN here in an empty window against stand-ins for the core page's helpers, with the
   REAL answers of the real portal door for the watch (test/watch.test.mjs holds the server's side, and the book both read is test/watch-fixture.mjs).

     "underperformer warnings for managers/GMOs/OPMs by consistency/points, at Hope Admin"
     "field officers get points for portfolio calls and performance too, feeding a 'worst performers, recommended for termination' list at Hope Admin"
                                                                                          -- the owner, 12 Dec 2026, the tasking, items 19 and 29

   What is held:
     - the module is plain ES5 (the Android app's older web views read it);
     - OPENING the tab reads nothing for the watch: the card is there, closed, with ONE button wired inline (so a repaint cannot lose it); pressing it asks the server once;
     - THE TAIL IS KEPT: whatever the watch and the Top-50 card show now is what S.tail holds, so a repaint (a search, a sort) draws them again as they are, not as "Loading...";
       an answer that arrives after the person has gone to another screen is never written into that screen's tail; an answer of an earlier visit paints nothing;
     - the table: the weeks oldest first with the day and the month of each Monday, the lowest first, a flag only where the server flagged, a week that was not measured is a dash
       (never a nought), the role chips filter and count, a row opens the person's weeks, the Excel and CSV rows are the card's rows with an empty cell for a week not measured;
     - a failed ask is said on the card with a button to try again; every name a book holds is drawn as TEXT;
     - the card says what it is not: nobody is warned, switched off or paid differently by it; and no word of the write-off is in anything it draws.
   Every name below is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { findWords, STAFF_WORDS } from './staff-words.mjs';
import { NOW, W1, W2, W3, W4, book, mk, ADMIN } from './watch-fixture.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(ROOT, 'public/mod/hopeadmin.js'), 'utf8');
const require = createRequire(import.meta.url);
const J = x => JSON.parse(JSON.stringify(x === undefined ? null : x));
const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); await new Promise(r => setImmediate(r)); };

const LIST = { ok: true, ready: true, onboardingStarts: '2026-12-14', rows: [
  { role: 'MANAGER', name: 'MUSA MANAGER', teams: 'KONGOWE', state: 'exempt', startDay: null, deadline: null, letterPresent: false, trained: false },
] };
const LB = (week, o = {}) => ({ ok: true, weekOf: week, weekEnd: '2026-12-20', thisWeek: '2026-12-21', rows: [{ name: 'ASHA OFFICER', role: 'FIELD OFFICER', teamOrRole: 'KONGOWE', zoneGmo: 'DAR SOUTH - GRACE GMO', reach: 130, dials: 140, talk: 3600 }], total: 1, cut: false, ...o });

/** The module run in an empty window, with stand-ins for what the core page gives it. The watch is answered by the REAL door (as `user`) unless `opts.answer` says otherwise;
    the other three reads of the tab are small stand-ins. `S.view` is the open screen, which the test turns by hand. */
function load(db, user, opts) {
  opts = opts || {};
  const calls = [], toasts = [], drawers = [], renders = [], replaced = [], exported = [];
  const S = { args: {}, filters: {}, view: 'hopeadmin', tail: '', rows: [], cols: [] };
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
    drawer: h => drawers.push(h),
    closeDrawer: () => drawers.push('closed'),
    render: o => renders.push(o || {}),
    exportBoard: (id, kind) => exported.push([id, kind]),
    // an element is on the page while its id is in the tail as drawn now; replacing it is recorded (the page does it in place, with no repaint)
    document: { getElementById: id => (S.tail.indexOf('id="' + id + '"') >= 0 ? { set outerHTML(h) { replaced.push([id, h]); } } : null) },
  };
  vm.createContext(win);
  vm.runInContext(SRC, win);
  const run = code => vm.runInContext(code, win);
  return { win, S, calls, toasts, drawers, renders, replaced, exported, run, settle };
}
/** Open the tab. The tail is kept in S.tail, as the core page's own paintHeadOnly reads it. */
async function open(h) { await h.win.VIEWS.hopeadmin(); await settle(); }
const watchCalls = h => h.calls.filter(c => c[0] === 'hopeAdminWatch');
const text = html => String(html).replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ');

test('THE MODULE IS PLAIN ES5 (the Android app\'s older web views read it) and defines the watch\'s functions', () => {
  require('acorn').parse(SRC, { ecmaVersion: 5 });
  const h = load(mk(), ADMIN);
  for (const f of ['hoaWatchCard_', 'hoaWatchLoad_', 'hoaWatchRole_', 'hoaWatchOpen_', 'hoaWatchBoard_', 'hoaTailSet_', 'hoaTail_']) assert.equal(h.run('typeof ' + f), 'function', f);
});

test('OPENING THE TAB reads nothing for the watch: the card is there, closed, with one button wired INLINE; the Top-50 card is still its own', async () => {
  const h = load(mk(), ADMIN);
  await open(h);
  assert.deepEqual(watchCalls(h), [], 'nothing is asked for the watch until its button is pressed');
  assert.match(h.S.tail, /id="hoaWatchCard"/);
  assert.match(h.S.tail, /onclick="return hoaWatchLoad_\(\)"/, 'the button is wired inline, so a repaint cannot lose it');
  assert.ok(h.S.tail.indexOf('hoaWatchCard') < h.S.tail.indexOf('hoaLbCard'), 'the watch is above the Top 50');
  assert.match(h.S.tail, /id="hoaLbCard"/);
  assert.ok(!/<table/.test(h.S.tail.split('id="hoaLbCard"')[0]), 'no table before it is asked for');
});

test('THE PRESS asks the server once, says it is loading, then draws the table; the tail holds the card AS DRAWN, so a repaint does not lose it', async () => {
  const h = load(mk(), ADMIN);
  await open(h);
  const p = h.run('hoaWatchLoad_()');
  assert.equal(p, false, 'the handler returns false: no link is followed');
  assert.match(h.S.tail, /Inapakia/, 'loading is said at once');
  assert.deepEqual(watchCalls(h), [['hopeAdminWatch', {}]], 'one request, no arguments');
  await settle();
  assert.equal(watchCalls(h).length, 1, 'and no other');
  assert.match(h.S.tail, /<table class="tbl"/, 'the table is in the tail: a repaint draws it again');
  assert.ok(!/id="hoaWatchCard"[^]*Inapakia[^]*id="hoaLbCard"/.test(h.S.tail), 'the watch card no longer says loading');
  assert.ok(h.replaced.some(r => r[0] === 'hoaWatchCard'), 'and it was drawn in place now');
  const html = h.S.tail;
  const names = [...html.matchAll(/<tr style="cursor:pointer"[^>]*><td>\d+<\/td><td>([^<]*)<\/td>/g)].map(m => m[1]);
  assert.deepEqual(names, ['MUSA MANAGER', 'FARAJA OFFICER', 'BAKARI OFFICER', 'MARY MANAGER', 'GRACE GMO', 'OLGA OPM', 'ASHA OFFICER', 'PETRO MANAGER', 'WANDA GMO', 'CHARLES OFFICER'], 'the server\'s order, lowest first');
  const head = html.match(/<thead>[^]*?<\/thead>/)[0];
  const days = [...head.matchAll(/<th title="[^"]*">(\d\d\/\d\d)[^<]*<\/th>/g)].map(m => m[1]);
  assert.deepEqual(days, ['23/11', '30/11', '07/12', '14/12'], 'the weeks oldest first, by their Mondays');
  assert.match(head, /14\/12<\/th>/); assert.match(head, /23\/11 \*<\/th>/, 'the week whose calls are gone is starred');
});

test('A REPAINT (a search, a sort) draws the watch AND the Top-50 card as they are now: the tail is built from what is kept, in either order of arrival', async () => {
  for (const order of ['watch-first', 'top-first']) {
    let release;
    const gate = new Promise(r => { release = r; });
    const h = load(mk(), ADMIN, order === 'top-first' ? {} : { answer: fn => (fn === 'hopeAdminLeaderboard' ? gate.then(() => LB('2026-12-21')) : undefined) });
    await open(h);
    if (order === 'watch-first') { h.run('hoaWatchLoad_()'); await settle(); assert.match(h.S.tail, /<table class="tbl"[^]*Top 50[^]*Inapakia/, 'the Top 50 is still loading beside the finished watch'); release(); await settle(); }
    else { h.run('hoaWatchLoad_()'); await settle(); }
    const tail = h.S.tail;
    assert.match(tail, /id="hoaWatchCard"[^]*MUSA MANAGER[^]*id="hoaLbCard"[^]*ASHA OFFICER/, order + ': both cards, as answered');
    assert.ok(!/id="hoaLbCard"[^]*Inapakia/.test(tail), order + ': the Top 50 is not back to "Loading..." (the latent fault of the card as first built)');
    assert.equal((tail.match(/id="hoaWatchCard"/g) || []).length, 1); assert.equal((tail.match(/id="hoaLbCard"/g) || []).length, 1);
  }
});

test('AN ANSWER OF AN EARLIER VISIT PAINTS NOTHING; an answer that comes after the person has gone to another screen is kept but never written into that screen\'s tail', async () => {
  // (a) a press, then the tab opened again before the answer: the old answer is dropped
  let release;
  const gate = new Promise(r => { release = r; });
  const slow = load(mk(), ADMIN, { answer: fn => (fn === 'hopeAdminWatch' ? gate.then(() => portalApi(mk(), ADMIN, 'hopeAdminWatch', {}, NOW)) : undefined) });
  await open(slow);
  slow.run('hoaWatchLoad_()');
  await open(slow);
  release(); await settle();
  assert.ok(!/<table class="tbl"[^]*MUSA/.test(slow.S.tail.split('id="hoaLbCard"')[0]), 'the second visit starts closed, and the first visit\'s answer did not paint over it');
  assert.match(slow.S.tail, /Angalia wiki zilizopita/, 'the button is back');
  // (b) the person goes to another screen while the answer is on its way
  let release2;
  const gate2 = new Promise(r => { release2 = r; });
  const away = load(mk(), ADMIN, { answer: fn => (fn === 'hopeAdminWatch' ? gate2.then(() => portalApi(mk(), ADMIN, 'hopeAdminWatch', {}, NOW)) : undefined) });
  await open(away);
  away.run('hoaWatchLoad_()');
  away.S.view = 'dashboard'; away.S.tail = '<div id="other">the other screen\'s own tail</div>';
  const before = away.replaced.length;
  release2(); await settle();
  assert.equal(away.S.tail, '<div id="other">the other screen\'s own tail</div>', 'the other screen\'s tail is untouched');
  assert.equal(away.replaced.length, before, 'and nothing on the other screen was replaced');
  assert.match(away.run('HOA_TAIL_.watch'), /<table class="tbl"/, 'the answer is kept for the next visit\'s repaint of this card, not lost');
});

test('A FAILED ASK is said on the card with a button to try again, and no table; the next press asks again', async () => {
  let n = 0;
  const h = load(mk(), ADMIN, { answer: fn => (fn === 'hopeAdminWatch' ? (++n === 1 ? new Error('Hakuna mawasiliano / the server did not answer') : undefined) : undefined) });
  await open(h);
  h.run('hoaWatchLoad_()'); await settle();
  assert.match(h.S.tail, /Hakuna mawasiliano \/ the server did not answer/);
  assert.match(h.S.tail, /Jaribu tena \/ Try again/);
  assert.ok(!/<table class="tbl"[^]*MUSA/.test(h.S.tail.split('id="hoaLbCard"')[0]));
  h.run('hoaWatchLoad_()'); await settle();
  assert.equal(watchCalls(h).length, 2);
  assert.match(h.S.tail, /MUSA MANAGER/, 'the second press drew the list');
});

test('THE FLAGS ARE THE SERVER\'S: a leader under the bar reads "Warning", an officer "Recommended: termination", the ones with some weeks under read "K of M", no bar reads "No bar"; nothing else carries a flag word', async () => {
  const h = load(mk(), ADMIN);
  await open(h); h.run('hoaWatchLoad_()'); await settle();
  const rows = [...h.S.tail.matchAll(/<tr style="cursor:pointer"[^>]*>([^]*?)<\/tr>/g)].map(m => m[1]);
  const byName = n => rows.find(r => r.indexOf('<td>' + n + '</td>') >= 0);
  assert.match(byName('MUSA MANAGER'), /chip bad">Onyo \/ Warning</);
  assert.match(byName('MARY MANAGER'), /chip bad">Onyo \/ Warning</);
  assert.match(byName('FARAJA OFFICER'), /chip bad">Apendekezwa kuachishwa kazi \/ Recommended: termination</);
  assert.match(byName('BAKARI OFFICER'), /chip bad">Apendekezwa kuachishwa kazi \/ Recommended: termination</);
  assert.match(byName('GRACE GMO'), /chip warn">[^<]*2 kati ya 4[^<]*Under the bar 2 of 4/);
  assert.match(byName('OLGA OPM'), /chip mut">Hakuna kiwango \/ No bar</);
  assert.match(byName('ASHA OFFICER'), /chip ok">Sawa \/ Fine</);
  assert.match(byName('CHARLES OFFICER'), /chip mut">Wiki chache mno \/ Too few weeks</);
  for (const n of ['GRACE GMO', 'OLGA OPM', 'ASHA OFFICER', 'PETRO MANAGER', 'WANDA GMO', 'CHARLES OFFICER']) assert.ok(!/Recommended: termination|Onyo \/ Warning/.test(byName(n)), n + ' carries a flag word');
  assert.ok(!/Recommended: termination/.test(byName('MUSA MANAGER') + byName('MARY MANAGER')), 'a leader is warned, never "recommended for termination"');
  // the cells: the figure, a dash where it was not measured, a dot before they started; under the bar in red
  assert.match(byName('MARY MANAGER'), /<td class="mut" title="Kabla[^>]*">·<\/td><td class="mut" title="Kabla[^>]*">·<\/td><td class="num" style="[^"]*">60<\/td><td class="num" style="[^"]*">90<\/td>/);
  assert.match(byName('PETRO MANAGER'), /<td class="num">300<\/td><td class="mut" title="Haikupimwa[^>]*">—<\/td><td class="num">300<\/td><td class="num">300<\/td>/, 'a week not measured is a dash, never a nought');
  assert.ok(!/<td class="num"[^>]*>0<\/td>/.test(byName('PETRO MANAGER')));
  assert.match(byName('FARAJA OFFICER'), /<td class="mut"[^>]*>—<\/td><td class="num" style="[^"]*">0<\/td><td class="num" style="[^"]*">0<\/td><td class="num" style="[^"]*">0<\/td>/, 'a registered officer who rang nobody is a measured nought, and the week the calls are gone is a dash');
});

test('THE ROLE CHIPS count and filter, the rows follow, the Excel and CSV are the card\'s rows with an empty cell where a week was not measured', async () => {
  const h = load(mk(), ADMIN);
  await open(h); h.run('hoaWatchLoad_()'); await settle();
  const chips = [...h.S.tail.matchAll(/onclick="return hoaWatchRole_\('([^']*)'\)">([^<]*)(?:<b[^>]*>([^<]*)<\/b>)?/g)].map(m => [m[1], m[2].replace(/\s+/g, ' ').trim(), m[3] || '']);
  assert.deepEqual(chips, [['', 'Wote / All · 10 ·', '4'], ['GMO', 'GMO · 2', ''], ['OPM', 'OPM · 1', ''], ['MANAGER', 'MANAGER · 3 ·', '2'], ['FIELD OFFICER', 'FIELD OFFICER · 4 ·', '2']],
    'the chips: all, then each role with how many are on it and (in red) how many are flagged');
});

/* "evrn the Orodha / List of teams at hope admin should go last as of user managerment for the same reson - and anywhere else that sounds similar since some
    staff have 20 teams and its so vast" -- the owner, 26 Dec 2026 (handbook Part 326). */
test('THE TEAMS ARE THE LAST COLUMN: of HOPE Admin\'s own list, and of the watch\'s table on the screen (the head and every row), after the state', async () => {
  const h = load(mk(), ADMIN);
  await open(h);
  const keys = Array.from(h.S.cols.map(c => c.key));
  assert.deepEqual(keys, ['role', 'name', 'state', 'startDay', 'deadline', 'letterPresent', 'trained', 'teams'], 'the list: the state, the dates and the two papers first, the teams last');
  assert.equal(h.S.cols[h.S.cols.length - 1].label, 'Timu / Teams');
  h.run('hoaWatchLoad_()'); await settle();
  const heads = [.../<thead><tr>([^]*?)<\/tr><\/thead>/.exec(h.S.tail)[1].matchAll(/<th[^>]*>([^<]*)/g)].map(m => m[1]);
  assert.deepEqual(heads.slice(0, 3), ['#', 'Jina / Name', 'Wadhifa / Role']);
  assert.deepEqual(heads.slice(-4), ['Wastani / Avg', 'Chini / Under', 'Hali / State', 'Timu / Teams'], 'the watch: weeks, average, under and state, then the teams');
  const rows = [...h.S.tail.matchAll(/<tr style="cursor:pointer"[^>]*>([^]*?)<\/tr>/g)].map(m => [...m[1].matchAll(/<td[^>]*>([^]*?)<\/td>/g)].map(c => c[1]));
  assert.equal(rows.length, 10);
  const board = h.win.BOARDS.hoaWatchX;
  for (const cells of rows) {
    assert.equal(cells.length, heads.length, 'a cell for every heading');
    const r = board.rows.find(x => x.name === cells[1]);
    assert.ok(r, 'the row is one of the board\'s');
    assert.equal(cells[cells.length - 1], r.teams || '\u2014', 'the last cell is the person\'s teams');
    assert.match(cells[cells.length - 2], /chip|^$|\u2014|No bar|Sawa|Fine|\d of \d|\d\/\d/, 'the state stands before it');
  }
});

test('AN EXPORT: the board holds the rows on show, each week a number or an empty cell', async () => {
  const h = load(mk(), ADMIN);
  await open(h); h.run('hoaWatchLoad_()'); await settle();
  let b = h.win.BOARDS.hoaWatchX;
  assert.equal(b.xls.blank, true, 'a week not measured goes out as an empty cell, never as a nought');
  assert.equal(b.rows.length, 10);
  assert.deepEqual(J(b.cols.map(c => c.label)), ['Jina / Name', 'Wadhifa / Role', 'Wiki ya / Week of 2026-11-23', 'Wiki ya / Week of 2026-11-30', 'Wiki ya / Week of 2026-12-07', 'Wiki ya / Week of 2026-12-14', 'Wastani / Average', 'Chini ya kiwango / Under the bar', 'Hali / State', 'Timu / Teams'],
    'the teams are the LAST column since 26 Dec 2026 (handbook Part 326)');
  const petro = b.rows.find(r => r.name === 'PETRO MANAGER');
  assert.deepEqual([petro.w0, petro.w1, petro.w2, petro.w3], [300, null, 300, 300]);
  assert.equal(petro.state, 'Fine');
  assert.equal(b.rows.find(r => r.name === 'FARAJA OFFICER').state, 'Recommended: termination');
  assert.equal(b.rows.find(r => r.name === 'MUSA MANAGER').state, 'Warning');
  assert.equal(b.rows.find(r => r.name === 'MUSA MANAGER').under, '4/4');
  // one role: the card and its board are one list
  h.run('hoaWatchRole_("FIELD OFFICER")');
  b = h.win.BOARDS.hoaWatchX;
  assert.deepEqual(b.rows.map(r => r.name), ['FARAJA OFFICER', 'BAKARI OFFICER', 'ASHA OFFICER', 'CHARLES OFFICER']);
  const shown = [...h.S.tail.matchAll(/<tr style="cursor:pointer"[^>]*><td>\d+<\/td><td>([^<]*)<\/td>/g)].map(m => m[1]);
  assert.deepEqual(shown, ['FARAJA OFFICER', 'BAKARI OFFICER', 'ASHA OFFICER', 'CHARLES OFFICER']);
  assert.match(h.S.tail, /<button type="button" class="btn sm " onclick="return hoaWatchRole_\('FIELD OFFICER'\)">/, 'the chosen chip is the filled one');
  assert.equal(watchCalls(h).length, 1, 'choosing a role reads nothing');
  h.run('hoaWatchRole_("")');
  assert.equal(h.win.BOARDS.hoaWatchX.rows.length, 10);
});

test('A ROW OPENS THE PERSON\'S WEEKS: the points of each week and what they were made of; a leader\'s percentages, an officer\'s none', async () => {
  const h = load(mk(), ADMIN);
  await open(h); h.run('hoaWatchLoad_()'); await settle();
  const d = h.run('HOA_WATCH_.data');
  const i = d.rows.findIndex(r => r.name === 'GRACE GMO');
  h.run('hoaWatchOpen_(' + i + ')');
  const dr = h.drawers.filter(x => x !== 'closed').pop();
  assert.match(dr, /GRACE GMO/); assert.match(dr, /KONGOWE, MBEZI/);
  assert.match(dr, /Wastani wa pointi[^]*175\.5/);
  assert.match(dr, /Chini ya kiwango \/ Under the bar<\/span><b>2 \/ 4<\/b>/);
  const t = text(dr);
  assert.match(t, /14\/12 → 20\/12/); assert.match(t, /Imepimwa \/ Measured/);
  assert.match(dr, /<b>162<\/b>/, 'the last week\'s total');
  assert.match(t, /50% · 50% · 50%/, 'her teams\' percentages of target that week');
  const j = d.rows.findIndex(r => r.name === 'ASHA OFFICER');
  h.run('hoaWatchOpen_(' + j + ')');
  const dr2 = h.drawers.filter(x => x !== 'closed').pop();
  assert.match(dr2, /ASHA OFFICER/); assert.match(text(dr2), /Hayupo wiki hii \/ Not on that week/, 'the week the calls are gone');
  assert.ok(!/%/.test(text(dr2).replace(/50% · 50%/g, '')), 'an officer has no percentages of team targets in it');
  const k = d.rows.findIndex(r => r.name === 'MARY MANAGER');
  h.run('hoaWatchOpen_(' + k + ')');
  assert.match(text(h.drawers.filter(x => x !== 'closed').pop()), /Kabla ya kuanza wadhifa \/ Before they started/);
  assert.equal(h.run('hoaWatchOpen_(999)'), false, 'a row that is not there opens nothing');
});

test('EVERY NAME IS DRAWN AS TEXT: a name or a team with markup in it is escaped on the card, in the drawer and is not a tag in the sheet', async () => {
  const evil = '<img src=x onerror=alert(1)>';
  const b = book();
  b.teams.push({ team: 'KIGAMBONI', zone: 'DAR EAST', team_code: 'KIG 1', gmo: null, manager: evil + ' MGR', opm: null, recovery: null, credit: null, expected: null, bike: null });
  b.performance_records.push(...['sales', 'collection', 'recovery'].flatMap(metric => [W3, W4].map(w => ({ period: 'week', period_start: w, metric, scope: 'team', name: 'KIGAMBONI', value: 5, basis: 100, pct: null }))));
  const { fakeDb } = await import('./fake-db.mjs');
  const db = fakeDb(b, { rpc: { call_board_rollup: () => ({ w: [], t: [], min: 5, pf: true }) } });
  const h = load(db, ADMIN);
  await open(h); h.run('hoaWatchLoad_()'); await settle();
  assert.ok(h.S.tail.indexOf(evil) < 0, 'the markup is not in the page as a tag');
  assert.match(h.S.tail, /&lt;img src=x onerror=alert\(1\)&gt; MGR/);
  const d = h.run('HOA_WATCH_.data');
  h.run('hoaWatchOpen_(' + d.rows.findIndex(r => r.name.indexOf('MGR') >= 0) + ')');
  assert.ok(h.drawers.filter(x => x !== 'closed').pop().indexOf(evil) < 0, 'nor in the drawer');
});

test('THE CARD SAYS WHAT IT IS NOT, in both languages, and no word of the write-off is in anything it draws; a person who is not told of it reads nothing of it', async () => {
  const h = load(mk(), ADMIN);
  await open(h);
  const closed = h.S.tail.split('id="hoaLbCard"')[0];
  assert.match(text(closed), /Mfumo unapima na kupendekeza tu: hakuna anayeonywa, kutolewa kazini wala kulipwa tofauti/);
  assert.match(text(closed), /The system only measures and recommends: nobody is warned, switched off or paid differently by this list; a person decides/);
  h.run('hoaWatchLoad_()'); await settle();
  const open_ = h.S.tail.split('id="hoaLbCard"')[0];
  assert.deepEqual(findWords(text(open_), STAFF_WORDS), [], 'the open card names the write-off');
  assert.match(text(open_), /somebody on leave, sick, new, or whose phone did not send its data can read low|Somebody on leave, sick, new, or whose phone did not send its data can read low/);
  assert.match(text(open_), /A week that was not measured is never counted as nought, nor as a bad week/);
  const d = h.run('HOA_WATCH_.data');
  for (const r of d.rows) { h.run('hoaWatchOpen_(' + d.rows.indexOf(r) + ')'); assert.deepEqual(findWords(text(h.drawers.filter(x => x !== 'closed').pop()), STAFF_WORDS), [], r.name + '\'s drawer names the write-off'); }
  // the module's own source (everything the page can ever draw) holds none
  const block = SRC.slice(SRC.indexOf('THE PERFORMANCE WATCH --'), SRC.indexOf('STAFF CHANGES -- the HR shift'));
  assert.ok(block.length > 5000);
  assert.deepEqual(findWords(block, STAFF_WORDS), [], 'the watch\'s own code and words name the write-off');
});

test('NO BAR TYPED: the card says so and nobody wears a flag; a part of the bars that was not read, and a weeks setting that was not read, are said on the card', async () => {
  const none = load(mk({ settings: [] }), ADMIN);
  await open(none); none.run('hoaWatchLoad_()'); await settle();
  assert.match(text(none.S.tail), /Hakuna kiwango kilichowekwa kwenye Settings \(WATCH_BARS\)/);
  assert.ok(!/chip bad/.test(none.S.tail.split('id="hoaLbCard"')[0]), 'no flag with no bar');
  const odd = load(mk({ settings: [{ key: 'WATCH_BARS', value: 'MANAGER=250; PILOT=3' }, { key: 'WATCH_WEEKS', value: '12' }] }), ADMIN);
  await open(odd); odd.run('hoaWatchLoad_()'); await settle();
  assert.match(text(odd.S.tail), /Sehemu zisizosomeka za WATCH_BARS \/ Parts of WATCH_BARS not read: PILOT=3/);
  assert.match(text(odd.S.tail), /WATCH_WEEKS haisomeki: wiki 4 zinatumika\. \/ WATCH_WEEKS is not read: 4 weeks are used/);
});

test('WHAT COULD NOT BE READ is said under the table: a week whose calls are gone, a week whose team results could not be read, a register that could not be read', async () => {
  const gone = load(mk(), ADMIN);
  await open(gone); gone.run('hoaWatchLoad_()'); await settle();
  assert.match(text(gone.S.tail), /\* Simu za wiki ya 23\/11 zimeondolewa kwenye kumbukumbu[^]*are deleted from the call log: officers are not measured for those weeks/);
  const noPerf = load(mk({}, { missingTables: ['performance_records'] }), ADMIN);
  await open(noPerf); noPerf.run('hoaWatchLoad_()'); await settle();
  assert.match(text(noPerf.S.tail), /Matokeo ya timu ya wiki ya 23\/11, 30\/11, 07\/12, 14\/12 hayakusomeka/);
  const noReg = load(mk({}, { missingTables: ['call_users'] }), ADMIN);
  await open(noReg); noReg.run('hoaWatchLoad_()'); await settle();
  assert.match(text(noReg.S.tail), /⚠ [^⚠]*(waliosajiliwa|registered officers)/);
});

test('THE WATCH IS ASKED FOR ONLY BY ITS OWN BUTTONS: opening, a role chip and a drawer never ask; the refresh button asks again', async () => {
  const h = load(mk(), ADMIN);
  await open(h);
  assert.equal(watchCalls(h).length, 0);
  h.run('hoaWatchLoad_()'); await settle();
  h.run('hoaWatchRole_("GMO")'); h.run('hoaWatchOpen_(0)'); h.run('hoaWatchRole_("")');
  assert.equal(watchCalls(h).length, 1);
  assert.match(h.S.tail, /onclick="return hoaWatchLoad_\(\)" title="Soma upya/);
  h.run('hoaWatchLoad_()'); await settle();
  assert.equal(watchCalls(h).length, 2);
  assert.match(h.S.tail, /onclick="exportBoard\('hoaWatchX','xls'\)"/); assert.match(h.S.tail, /onclick="exportBoard\('hoaWatchX','csv'\)"/);
});

test('THE TOP-50 SAYS WHY IT IS EMPTY: an answer of ok:false (the call figures cannot be had) reaches the page as an error, and the card is still drawn with the server\'s reason, never a bare HTTP number', async () => {
  const APP = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');
  assert.match(APP, /x\.body\.error \|\| x\.body\.note/, 'the page\'s caller puts the server\'s reason on the error');
  assert.match(APP, /throw Object\.assign\(new Error\(.*\), \{ body: x\.body \}\)/, 'and hands the whole answer on');
  const withheld = { ok: false, pf: false, rows: [], weekOf: '2026-12-21', weekEnd: '2026-12-27', thisWeek: '2026-12-21', note: 'MADE-UP REASON: the call figures are not there yet.' };
  const h = load(mk(), ADMIN, { answer: fn => (fn === 'hopeAdminLeaderboard' ? Object.assign(new Error(withheld.note), { body: withheld }) : undefined) });
  await open(h);
  await settle();
  const card = h.S.tail.slice(h.S.tail.indexOf('id="hoaLbCard"'));
  assert.match(card, /MADE-UP REASON: the call figures are not there yet\./, 'the server\'s own words are on the card');
  assert.match(card, /2026-12-21 → 2026-12-27/, 'with the week they are about');
  assert.ok(!/HTTP \d/.test(h.S.tail) && !/Inapakia/.test(card), 'no bare HTTP number and no card left loading');

  const down = load(mk(), ADMIN, { answer: fn => (fn === 'hopeAdminLeaderboard' ? new Error('the server did not answer') : undefined) });
  await open(down);
  await settle();
  const c2 = down.S.tail.slice(down.S.tail.indexOf('id="hoaLbCard"'));
  assert.match(c2, /Could not load: the server did not answer/, 'a plain failure is said on the card too');
});

/* THE TOP 50'S COLUMNS (handbook Part 327). "At hope admin - add 2 columns - 1. team column which shows team or role if leader and 2. zone + GMO name in the same
   column, the headers stay on single english language so that columns are not wide, so the role column has been modified" ... "at hope admin am talking of Top 50
   Maafisa wa Shambani / Top 50 Field Officers" (the owner, 26 Dec 2026). */
const lbCard = h => h.S.tail.slice(h.S.tail.indexOf('id="hoaLbCard"'));
const lbHeads = card => { const head = /<thead><tr>([^]*?)<\/tr><\/thead>/.exec(card); return head ? [...head[1].matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map(m => m[1]) : null; };
const lbRows = card => { const body = /<tbody>([^]*?)<\/tbody>/.exec(card); return body ? [...body[1].matchAll(/<tr>([^]*?)<\/tr>/g)].map(tr => [...tr[1].matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map(m => m[1])) : []; };
const LB_ROWS = [
  { name: 'ASHA OFFICER', role: 'FIELD OFFICER', teamOrRole: 'KONGOWE', zoneGmo: 'DAR SOUTH - GRACE GMO', reach: 130, dials: 140, talk: 3600 },
  { name: 'MUSA MANAGER', role: 'MANAGER', teamOrRole: 'MANAGER', zoneGmo: 'DAR SOUTH, LAKE - GRACE GMO / PAUL GMO', reach: 90, dials: 95, talk: 1800 },
  { name: 'HELEN HQ', role: 'PMO DATA', teamOrRole: 'PMO DATA', zoneGmo: 'HQ', reach: 40, dials: 41, talk: 600 },
  { name: 'NOBODY KNOWN', role: null, teamOrRole: '', zoneGmo: '', reach: 3, dials: 3, talk: 60 },
];

test('THE TOP 50 HAS SEVEN COLUMNS WITH ENGLISH-ONLY HEADINGS: #, Name, Team (where Role stood), Zone - GMO, Reach, Dials, Portfolio talk; and no Role column', async () => {
  const h = load(mk(), ADMIN, { answer: fn => (fn === 'hopeAdminLeaderboard' ? LB('2026-12-21', { rows: LB_ROWS, total: 4 }) : undefined) });
  await open(h);
  await settle();
  const card = lbCard(h);
  assert.deepEqual(lbHeads(card), ['#', 'Name', 'Team', 'Zone - GMO', 'Reach', 'Dials', 'Portfolio talk']);
  assert.ok(!/Wadhifa|Role<|Jina \/ Name|Waliofikiwa|Simu zote|Muda wa maongezi/.test(card.slice(card.indexOf('<table'))), 'no Swahili half and no Role heading is left on the table');
  const rows = lbRows(card);
  assert.equal(rows.length, 4);
  for (const r of rows) assert.equal(r.length, 7, 'a cell for every heading');
  assert.deepEqual(rows[0].slice(0, 4), ['1', 'ASHA OFFICER', 'KONGOWE', 'DAR SOUTH - GRACE GMO'], 'an officer: the team, then the zone and its GMO in ONE cell');
  assert.deepEqual(rows[1].slice(0, 4), ['2', 'MUSA MANAGER', 'MANAGER', 'DAR SOUTH, LAKE - GRACE GMO / PAUL GMO'], 'a leader: the role stands where the team would');
  assert.deepEqual(rows[2].slice(0, 4), ['3', 'HELEN HQ', 'PMO DATA', 'HQ']);
  assert.deepEqual(rows[3].slice(0, 4), ['4', 'NOBODY KNOWN', '\u2014', '\u2014'], 'what the server does not know is a dash, never a blank cell');
  assert.match(card, /<th title="[^"]*for a leader, their role[^"]*">Team<\/th>/, 'the Team heading says on hover that a leader shows the role');
  assert.match(card, /<td style="white-space:normal;min-width:11em">DAR SOUTH, LAKE - GRACE GMO \/ PAUL GMO<\/td>/, 'the zone cell alone may fold, so a long one never pushes the figures off the screen');
});

test('THE TOP 50\'S EXCEL AND CSV ARE THE SCREEN: the same seven headings in the same order, the same two cells, a dash where the screen has one', async () => {
  const h = load(mk(), ADMIN, { answer: fn => (fn === 'hopeAdminLeaderboard' ? LB('2026-12-21', { rows: LB_ROWS, total: 4 }) : undefined) });
  await open(h);
  await settle();
  const b = h.win.BOARDS.hoaLbX;
  // Array.from: the board was made inside the module's own window, and an array of that window is not deep-equal to one of this file's
  assert.deepEqual(Array.from(b.cols, c => c.label), lbHeads(lbCard(h)), 'one list of headings draws both');
  assert.deepEqual(Array.from(b.cols, c => c.key), ['rank', 'name', 'team', 'zone', 'reach', 'dials', 'talk']);
  assert.deepEqual(Array.from(b.rows, r => [r.rank, r.name, r.team, r.zone]), [[1, 'ASHA OFFICER', 'KONGOWE', 'DAR SOUTH - GRACE GMO'], [2, 'MUSA MANAGER', 'MANAGER', 'DAR SOUTH, LAKE - GRACE GMO / PAUL GMO'],
    [3, 'HELEN HQ', 'PMO DATA', 'HQ'], [4, 'NOBODY KNOWN', '\u2014', '\u2014']]);
  assert.ok(Array.from(b.rows).every(r => !('role' in r)), 'no Role column in the file either');
  assert.deepEqual(Array.from(b.rows, r => [r.reach, r.dials]), [[130, 140], [90, 95], [40, 41], [3, 3]], 'the figures are as they were');
});

test('THE TOP 50 SAYS IT WHEN THE ZONE COULD NOT BE READ: the server\'s note is under the table, and absent when there is nothing to say', async () => {
  const note = 'MADE-UP NOTE: the zone and the GMO could not be read just now.';
  const h = load(mk(), ADMIN, { answer: fn => (fn === 'hopeAdminLeaderboard' ? LB('2026-12-21', { rows: LB_ROWS.map(r => ({ ...r, zoneGmo: '' })), placeNote: note }) : undefined) });
  await open(h);
  await settle();
  assert.match(lbCard(h), /<\/table><\/div><div class="note mut">MADE-UP NOTE: the zone and the GMO could not be read just now\.<\/div>/);
  assert.ok(lbRows(lbCard(h)).every(r => r[3] === '\u2014'));
  const plain = load(mk(), ADMIN, { answer: fn => (fn === 'hopeAdminLeaderboard' ? LB('2026-12-21', { rows: LB_ROWS }) : undefined) });
  await open(plain);
  await settle();
  assert.ok(!/class="note mut"/.test(lbCard(plain)), 'no note when the answer carries none (the list is not cut either)');
});

/* ------------------------------------------------------------------------------------------------------------------------------------------------
   THE TOP 50'S ROLE SORTER, THE PAGE (handbook Part 330).

     "Role sorter infront of the phrase (Top 50 Maafisa wa Shambani / Top 50 Field Officers) please"                              -- the owner, 26 Dec 2026

   The server ranks and cuts (test/hopeadmin-leaderboard.test.mjs): the page asks, draws what comes back and decides nothing. A stand-in server answers each
   role with rows of its own, so that what is drawn can only be what was asked for. */
const SORT_ROLES = [{ key: 'FIELD OFFICER', label: 'FIELD OFFICER', n: 2 }, { key: 'MANAGER', label: 'MANAGER', n: 1 }, { key: 'PMO DATA', label: 'PMO DATA', n: 1 }];
/** The stand-in: everybody, or the rows of the role asked for (the role a made-up row was given), for the week asked for. */
const sortAnswer = (over) => (fn, args) => {
  if (fn !== 'hopeAdminLeaderboard') return undefined;
  const role = (args && args.role) || '', week = (args && args.weekOf) || '2026-12-21';
  const rows = LB_ROWS.filter(r => !role || r.role === role);
  return LB(week, { rows, total: rows.length, all: 4, role, roles: SORT_ROLES, ...(over ? over(args || {}, rows) : {}) });
};
const lbAsks = h => h.calls.filter(c => c[0] === 'hopeAdminLeaderboard').map(c => c[1]);
const lbOptions = card => [...card.matchAll(/<option value="([^"]*)" data-l="([^"]*)"( selected)?>([^<]*)<\/option>/g)].map(m => ({ value: m[1], label: m[2], on: !!m[3], text: m[4] }));
/** What the browser hands the handler: the dropdown itself, standing on one of its options. */
const pick = (h, value, label) => h.run('hoaLbRole_({ value: ' + JSON.stringify(value) + ', selectedIndex: 0, options: [{ getAttribute: function(){ return ' + JSON.stringify(label == null ? value : label) + '; } }] })');

test('THE ROLE SORTER STANDS RIGHT AFTER THE TITLE, on the title\'s own line and above the week bar: every role of the week with its count, opening on every role', async () => {
  const h = load(mk(), ADMIN, { answer: sortAnswer() });
  await open(h); await settle();
  const card = lbCard(h);
  assert.match(card, /^id="hoaLbCard" style="margin-top:14px"><div id="hoaLbHead"[^>]*><h3[^>]*>Top 50 Maafisa wa Shambani \/ Top 50 Field Officers<\/h3><span[^>]*><label for="hoaLbRole">Cheo \/ Role<\/label><select id="hoaLbRole" onchange="return hoaLbRole_\(this\)"/,
    'the title, then the sorter, wired inline so that a repaint cannot lose it');
  assert.ok(card.indexOf('id="hoaLbRole"') < card.indexOf('class="bar"'), 'the sorter is on the title\'s line, before the week bar');
  assert.equal((card.match(/id="hoaLbRole"/g) || []).length, 1);
  assert.deepEqual(lbOptions(card), [
    { value: '', label: '', on: false, text: 'Vyeo vyote / All roles (4)' },
    { value: 'FIELD OFFICER', label: 'FIELD OFFICER', on: false, text: 'FIELD OFFICER (2)' },
    { value: 'MANAGER', label: 'MANAGER', on: false, text: 'MANAGER (1)' },
    { value: 'PMO DATA', label: 'PMO DATA', on: false, text: 'PMO DATA (1)' },
  ], 'nothing is marked chosen: the browser stands on the first, every role');
  assert.deepEqual(lbAsks(h), [{}], 'opening the tab asks once, for this week and no role');
  assert.equal(lbRows(card).length, 4, 'and the list is everybody, as it always was');
  assert.equal(h.win.BOARDS.hoaLbX.title, 'Top 50 maafisa wa shambani \u2014 wiki ya / Top 50 field officers \u2014 week of 2026-12-21 hadi / to 2026-12-20', 'the file\'s title is as it was while no role is chosen');
});

test('WHILE THE CARD IS LOADING it has its title on the same line and no sorter yet', async () => {
  let release; const gate = new Promise(r => { release = r; });
  const h = load(mk(), ADMIN, { answer: fn => (fn === 'hopeAdminLeaderboard' ? gate.then(() => sortAnswer()('hopeAdminLeaderboard', {})) : undefined) });
  await open(h);
  const card = lbCard(h);
  assert.match(card, /<div id="hoaLbHead"[^>]*><h3[^>]*>Top 50 Maafisa wa Shambani \/ Top 50 Field Officers<\/h3><\/div><div class="note mut">Inapakia/);
  assert.ok(!/hoaLbRole/.test(card), 'nothing to choose from before the answer');
  release(); await settle();
  assert.match(lbCard(h), /id="hoaLbRole"/);
});

test('CHOOSING A ROLE asks the server for that role of the SAME week, once; what comes back is the role\'s: the dropdown stands on it, the table is its rows numbered from 1, and the Excel is named for it', async () => {
  const h = load(mk(), ADMIN, { answer: sortAnswer() });
  await open(h); await settle();
  assert.equal(pick(h, 'MANAGER'), false, 'the handler returns false');
  assert.deepEqual(lbAsks(h), [{}, { weekOf: '2026-12-21', role: 'MANAGER' }], 'one more request: the week on the card, and the role');
  await settle();
  assert.equal(lbAsks(h).length, 2, 'and no other');
  const card = lbCard(h);
  assert.deepEqual(lbOptions(card).filter(o => o.on), [{ value: 'MANAGER', label: 'MANAGER', on: true, text: 'MANAGER (1)' }], 'the dropdown stands on the role');
  assert.deepEqual(lbRows(card).map(r => r.slice(0, 3)), [['1', 'MUSA MANAGER', 'MANAGER']], 'the server\'s rows for the role, numbered from 1');
  assert.equal(h.win.BOARDS.hoaLbX.title, 'Top 50 maafisa wa shambani \u2014 wiki ya / Top 50 field officers \u2014 week of 2026-12-21 hadi / to 2026-12-20 \u2014 cheo / role: MANAGER');
  assert.deepEqual(Array.from(h.win.BOARDS.hoaLbX.rows, r => [r.rank, r.name]), [[1, 'MUSA MANAGER']], 'the Excel and the CSV are the role\'s rows');
  assert.ok(h.replaced.some(r => r[0] === 'hoaLbCard' && /MANAGER \(1\)<\/option>/.test(r[1])), 'drawn in place, with no repaint of the screen');
  assert.match(h.S.tail, /<option value="MANAGER" data-l="MANAGER" selected>/, 'and kept in the tail, so a repaint (a search, a sort) draws the card with the role still chosen');
});

test('THE WEEK ARROWS KEEP THE ROLE, and so does "back to this week"; choosing every role again asks with no role', async () => {
  const h = load(mk(), ADMIN, { answer: sortAnswer() });
  await open(h); await settle();
  pick(h, 'FIELD OFFICER'); await settle();
  h.run('hoaLbStep_(-1)'); await settle();
  h.run('hoaLbStep_(-1)'); await settle();
  h.run('hoaLbStep_(0)'); await settle();
  pick(h, ''); await settle();
  h.run('hoaLbStep_(-1)'); await settle();
  assert.deepEqual(lbAsks(h), [{}, { weekOf: '2026-12-21', role: 'FIELD OFFICER' }, { weekOf: '2026-12-14', role: 'FIELD OFFICER' }, { weekOf: '2026-12-07', role: 'FIELD OFFICER' }, { role: 'FIELD OFFICER' },
    { weekOf: '2026-12-21' }, { weekOf: '2026-12-14' }]);
  assert.deepEqual(lbOptions(lbCard(h)).filter(o => o.on), [], 'back on every role');
  assert.equal(lbRows(lbCard(h)).length, 4);
});

test('A NEW VISIT TO THE TAB STARTS ON EVERY ROLE: the role chosen was for the visit', async () => {
  const h = load(mk(), ADMIN, { answer: sortAnswer() });
  await open(h); await settle();
  pick(h, 'MANAGER'); await settle();
  await open(h); await settle();
  assert.deepEqual(lbAsks(h).slice(-1), [{}], 'the tab opened again asks for this week and no role');
  assert.deepEqual(lbOptions(lbCard(h)).filter(o => o.on), []);
  assert.equal(lbRows(lbCard(h)).length, 4);
});

test('A ROLE NOBODY OF THE WEEK CARRIES stays in the dropdown at nought, chosen, with the words it was chosen by; the card says nobody of that role reached anybody; every role is one choice away', async () => {
  const roles13 = [{ key: 'FIELD OFFICER', label: 'FIELD OFFICER', n: 1 }];
  const h = load(mk(), ADMIN, { answer: sortAnswer((args, rows) => (args.weekOf === '2026-12-14' ? { rows: args.role === 'PMO DATA' ? [] : rows.slice(0, 1), total: args.role === 'PMO DATA' ? 0 : 1, all: 1, roles: roles13 } : {})) });
  await open(h); await settle();
  pick(h, 'PMO DATA', 'PMO DATA'); await settle();
  h.run('hoaLbStep_(-1)'); await settle();
  const card = lbCard(h);
  assert.deepEqual(lbOptions(card), [{ value: '', label: '', on: false, text: 'Vyeo vyote / All roles (1)' }, { value: 'FIELD OFFICER', label: 'FIELD OFFICER', on: false, text: 'FIELD OFFICER (1)' },
    { value: 'PMO DATA', label: 'PMO DATA', on: true, text: 'PMO DATA (0)' }]);
  assert.match(card, /Hakuna wa cheo PMO DATA aliyefika kwa mteja wa portfolio wiki hiyo\. \/ Nobody of the role PMO DATA reached a portfolio customer that week\./);
  assert.ok(!/<table/.test(card), 'no empty table');
  assert.match(card, /hoaLbStep_\(1, event\)/, 'the arrows are still there');
});

test('THE CUT IS SAID FOR THE ROLE: "of this role" when a role is chosen, and as it always read for everybody', async () => {
  const h = load(mk(), ADMIN, { answer: sortAnswer((args) => ({ cut: true, total: args.role ? 73 : 212 })) });
  await open(h); await settle();
  assert.match(lbCard(h), /Cut to the top 50, out of 212 seen\./);
  assert.match(lbCard(h), /kati ya 212 walioonekana\./);
  pick(h, 'FIELD OFFICER'); await settle();
  assert.match(lbCard(h), /Cut to the top 50, out of 73 of this role seen\./);
  assert.match(lbCard(h), /kati ya 73 wa cheo hiki walioonekana\./);
});

test('AN ANSWER THAT ARRIVES LATE PAINTS NOTHING: a role chosen and then every role again, the first answer coming last, leaves the card on every role', async () => {
  let release; const gate = new Promise(r => { release = r; });
  const base = sortAnswer();
  const h = load(mk(), ADMIN, { answer: (fn, args) => (fn === 'hopeAdminLeaderboard' && args && args.role === 'MANAGER' ? gate.then(() => base(fn, args)) : base(fn, args)) });
  await open(h); await settle();
  pick(h, 'MANAGER');                 // held back
  pick(h, ''); await settle();        // answered at once
  release(); await settle();
  assert.deepEqual(lbOptions(lbCard(h)).filter(o => o.on), [], 'every role');
  assert.equal(lbRows(lbCard(h)).length, 4, 'the manager\'s late answer did not paint over it');
  assert.ok(!/cheo \/ role:/.test(h.win.BOARDS.hoaLbX.title), 'and the file is everybody\'s too');
});

test('A WEEK THAT CANNOT BE HAD WHILE A ROLE IS CHOSEN says why and KEEPS THE SORTER, standing on the role, so that every role is one choice away; with no role chosen there is nothing to sort and no sorter', async () => {
  const withheld = { ok: false, pf: false, rows: [], weekOf: '2026-12-14', weekEnd: '2026-12-20', thisWeek: '2026-12-21', note: 'MADE-UP NOTE: that week cannot be ranked.' };
  const base = sortAnswer();
  const h = load(mk(), ADMIN, { answer: (fn, args) => (fn === 'hopeAdminLeaderboard' && args && args.weekOf === '2026-12-14' ? Object.assign(new Error(withheld.note), { body: withheld }) : base(fn, args)) });
  await open(h); await settle();
  pick(h, 'MANAGER'); await settle();
  h.run('hoaLbStep_(-1)'); await settle();
  let card = lbCard(h);
  assert.match(card, /MADE-UP NOTE: that week cannot be ranked\./);
  assert.deepEqual(lbOptions(card), [{ value: '', label: '', on: false, text: 'Vyeo vyote / All roles' }, { value: 'MANAGER', label: 'MANAGER', on: true, text: 'MANAGER' }],
    'no number beside either: nothing is known of a week that cannot be had (a nought would be a claim)');
  const plain = load(mk(), ADMIN, { answer: (fn) => (fn === 'hopeAdminLeaderboard' ? Object.assign(new Error(withheld.note), { body: withheld }) : undefined) });
  await open(plain); await settle();
  card = lbCard(plain);
  assert.match(card, /MADE-UP NOTE/); assert.ok(!/hoaLbRole/.test(card));
});

test('AN ANSWER WITH NO LIST OF ROLES (a server from before the sorter) draws the card as it was, with no sorter', async () => {
  const h = load(mk(), ADMIN, { answer: fn => (fn === 'hopeAdminLeaderboard' ? LB('2026-12-21', { rows: LB_ROWS, total: 4 }) : undefined) });
  await open(h); await settle();
  const card = lbCard(h);
  assert.ok(!/hoaLbRole/.test(card)); assert.equal(lbRows(card).length, 4);
  assert.match(card, /<h3[^>]*>Top 50 Maafisa wa Shambani \/ Top 50 Field Officers<\/h3><\/div><div class="bar"/);
});

test('A ROLE\'S NAME IS DRAWN AS TEXT, in the dropdown, in the note and wherever else the card prints it', async () => {
  const evil = '<img src=x onerror=alert(1)>"\'';
  const roles = [{ key: evil.toUpperCase(), label: evil, n: 1 }];
  const h = load(mk(), ADMIN, { answer: (fn, args) => (fn === 'hopeAdminLeaderboard' ? LB('2026-12-21', { rows: [], total: 0, all: 1, role: (args && args.role) || '', roles }) : undefined) });
  await open(h); await settle();
  pick(h, evil.toUpperCase(), evil); await settle();
  const card = lbCard(h);
  assert.ok(!/<img/i.test(card), 'never as markup');
  assert.match(card, /&lt;img src=x onerror=alert\(1\)&gt;&quot;&#39; \(1\)<\/option>/);
  assert.match(card, /Nobody of the role &lt;img src=x onerror=alert\(1\)&gt;&quot;&#39; reached/);
});

test('THE SORTER\'S WORDS tell staff nothing of the write-off, and the module is still plain ES5 with the sorter\'s functions in it', async () => {
  require('acorn').parse(SRC, { ecmaVersion: 5 });
  const h = load(mk(), ADMIN, { answer: sortAnswer() });
  for (const f of ['hoaLbTitle_', 'hoaLbRole_', 'hoaLbRoleName_']) assert.equal(h.run('typeof ' + f), 'function', f);
  await open(h); await settle();
  pick(h, 'MANAGER'); await settle();
  assert.deepEqual(findWords(text(lbCard(h)), STAFF_WORDS), []);
});
