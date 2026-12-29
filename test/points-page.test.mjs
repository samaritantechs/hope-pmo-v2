/* THE POINTS REPORT, THE PAGE (handbook Part 258) -- the module public/mod/points.js is RUN here in an empty window against stand-ins for the core
   page's helpers, with the REAL answers of the real portal door (test/points-report.test.mjs holds the server's side; the real-browser check
   tools/browser-checks/portal-points.mjs holds the whole screen and is outside `npm test`, so what it found is held here too).

     "And points pilot must be complete since it's a week+ already"                                          -- the owner, 21 Dec 2026

   What is held, each one a fault the real browser found in the first build or a rule the owner's screen stands on:
     - every column of the table is read by its OWN KEY and no getter reaches into the row's parts: the core draws the total row from an object keyed
       by the columns' keys, and a getter that read `r.parts.calls` threw there ("Could not load" for the whole screen);
     - a part that was not measured is null in the row (a blank cell and a blank total, never a nought);
     - the columns only a ladder fills (level, bonus, word, paid) are drawn only once a ladder is set, and the status column only when some row needs a look;
     - what the admin typed into a card and has not saved survives a repaint (a keystroke in the table's own search box draws S.tail again);
     - a week that has not begun draws its note and nothing else; "keep this week's calls" is offered only for a finished week read live;
     - everything a person's name, role or reason says is drawn as TEXT; a save sends what the server expects and a refusal is said, not swallowed;
     - the module is plain ES5 (the Android app's older web views read it).
   Every name below is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { fakeDb } from './fake-db.mjs';
import { listWords, oneLanguage } from './one-language.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(ROOT, 'public/mod/points.js'), 'utf8');
const BONUS_SRC = fs.readFileSync(path.join(ROOT, 'public/mod/bonus.js'), 'utf8');   // the week bar, the amounts table and the weekly bonus Excel the points screen loads first (Part 322)
const require = createRequire(import.meta.url);

const NOW = Date.parse('2026-12-16T09:00:00Z');       // a Wednesday: the LAST FULL week is 7-13 Dec
const WEEK = '2026-12-07';
const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'pointsrep'], allTabs: true };

const T = (team, o = {}) => ({ team, zone: 'DAR EAST', team_code: team.slice(0, 3) + ' 1', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, ...o });
const PM = (metric, name, value, basis, week = WEEK) => ({ period: 'week', period_start: week, metric, scope: 'team', name, value, basis, pct: null });
const BR = (name, team, o = {}) => ({ name, team, dials: 10, calls: 5, duration: 600, otherDuration: 0, portfolio: 8, nonPortfolio: 2, connected: 5, customers: 5, pfDials: 9, pfCalls: 5, ...o });
/* GRACE GMO 242 (12 calls + 230 performance), MUSA MANAGER 230, PILI PMO 150 (a capped metric), ASHA OFFICER 40 calls + tasks, BAKARI OFFICER 0 (rang, spoke to nobody). */
const book = () => ({
  settings: [], points_payouts: [], points_call_weeks: [],
  teams: [T('KONGOWE', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' }), T('MBEZI', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' }), T('TEGETA', { manager: 'PILI PMO' })],
  access_codes: [], staff_registry: [], audit_log: [],
  performance_records: [PM('sales', 'KONGOWE', 80, 100), PM('sales', 'MBEZI', 100, 100), PM('collection', 'KONGOWE', 90, 100), PM('collection', 'MBEZI', 70, 100), PM('recovery', 'KONGOWE', 60, 100), PM('sales', 'TEGETA', 200, 100)],
  call_users: [{ name: 'ASHA OFFICER', role: 'FIELD OFFICER' }, { name: 'BAKARI OFFICER', role: 'FIELD OFFICER' }],
  checklist_entries: [], followup_photos: [],
});
const BOARD = [BR('GRACE GMO', 'KONGOWE', { pfCalls: 12 }), BR('ASHA OFFICER', 'KONGOWE', { pfCalls: 40, pfDials: 55, duration: 1200 }), BR('BAKARI OFFICER', 'MBEZI', { pfCalls: 0, pfDials: 6, duration: 30 })];
const mkdb = () => fakeDb(book(), { rpc: { call_board_rollup: () => ({ w: BOARD, t: [], min: 5, pf: true }) } });
const LADDER = [
  { level: 'BRONZE', min: 50, bonus: 5000 }, { level: 'SILVER', min: 100, bonus: 9000 }, { level: 'GOLD', min: 150, bonus: 12000, needSource: 'checklist', needMin: 20 },
  { level: 'TITANIUM', min: 200, bonus: 20000 }, { level: 'PREMIUM', min: 240, word: 'Legend' },
];
const saveLadder = (db, levels, role = '*') => portalApi(db, ADMIN, 'pointsConfigSave', { what: 'ladder', role, levels }, NOW);

/** The module run in an empty window, with stand-ins for what the core page gives it. `answer(fn, args)` says what the server answers (default: the real door). */
function load(db, opts) {
  opts = opts || {};
  const calls = [], toasts = [], drawers = [], renders = [], confirms = [];
  const els = {};
  const win = {
    S: { args: {}, filters: {}, view: 'pointsrep' }, VIEWS: {}, HEAD: '', ONROW: 'unset',
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    money: n => (n == null || n === '' ? '' : String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')),
    eatDt_: v => new Date(Date.parse(v) + 3 * 3600 * 1000).toISOString().replace('T', ' ').slice(0, 16),   // the core's own: stored UTC, shown East Africa time
    col: (key, label, kind) => ({ key, label, kind }),
    // the core's language helper (handbook Part 338): the English a screen writes, or its Swahili from the table the screen's file adds when S.lang is 'sw'
    STR: { sw: {}, en: {} }, t: k => (win.S.lang === 'sw' && Object.prototype.hasOwnProperty.call(win.STR.sw, k) ? win.STR.sw[k] : k), words_: o => { for (const k of Object.keys(o)) win.STR.sw[k] = o[k]; },
    kpi: (label, value, sub, cls) => '<kpi>' + label + '|' + value + '|' + (sub || '') + '|' + (cls || '') + '</kpi>',
    bar: h => '<bar>' + h + '</bar>',
    fold_: (id, title, sub, inner) => '<fold id="' + id + '">' + title + '|' + sub + '|' + inner + '</fold>',
    fmtDur: s => s + 's',
    allowed: t => !!(opts.holds ? opts.holds.indexOf(t) >= 0 : true),
    srv: (fn, args) => {
      calls.push([fn, JSON.parse(JSON.stringify(args === undefined ? null : args))]);
      if (opts.answer) { const a = opts.answer(fn, args); if (a !== undefined) return a instanceof Error ? Promise.reject(a) : Promise.resolve(a); }
      return portalApi(db, ADMIN, fn, args || {}, NOW);
    },
    toast: (m, bad) => toasts.push([m, !!bad]),
    drawer: h => drawers.push(h),
    closeDrawer: () => drawers.push('closed'),
    render: o => renders.push(o || {}),
    confirm: m => { confirms.push(m); return opts.confirm === undefined ? true : opts.confirm; },
    document: { getElementById: id => els[id] || null },
    modLoad_: () => Promise.resolve(),
  };
  vm.createContext(win);
  vm.runInContext(BONUS_SRC, win);
  vm.runInContext(SRC, win);
  const box = (id, value) => { els[id] = { id, value, focus() {}, scrollIntoView() {} }; return els[id]; };
  return { win, calls, toasts, drawers, renders, confirms, els, box };
}
const J = x => JSON.parse(JSON.stringify(x === undefined ? null : x));
const BASE_KEYS = ['role', 'name', 'pcalls', 'pperf', 'ptasks', 'pfollow', 'total'];
const TEAMS_LAST = ['teams'];        // the person's teams are the LAST column, whichever others are drawn (26 Dec 2026, handbook Part 326)
const keysOf = win => Array.from(win.S.cols.map(c => c.key));    // arrays made inside the window have another prototype: compare copies made here
const rowOf = (win, name) => win.S.rows.find(r => r.name === name);
/** The core draws the total row from an object keyed by the columns' keys, not from a row: this is what a column's getter is handed there. */
const TOTALS_LIKE = { pcalls: 52, pperf: 610, ptasks: 14, pfollow: 20, total: 696, amount: 34000 };

test('THE MODULE IS PLAIN ES5 (the Android app\'s older web views read it) and defines the screen', () => {
  require('acorn').parse(SRC, { ecmaVersion: 5 });
  const { win } = load(mkdb());
  assert.equal(typeof win.VIEWS.pointsrep, 'function');
});

test('OPENING THE SCREEN asks the server ONCE (the report), steps from the week SHOWN, and keeps every field of each row for the card', async () => {
  const db = mkdb();
  const { win, calls } = load(db);
  await win.VIEWS.pointsrep();
  assert.deepEqual(calls.map(c => c[0]), ['pointsReport'], 'one request, and no other function of the points');
  assert.deepEqual(calls[0][1], { weekOf: '' }, 'a blank week means the last full week');
  assert.equal(win.S.args.weekOf, WEEK, 'the arrows step from the week shown, not from the blank');
  assert.equal(win.S.fit, 'words', 'a list that breaks at spaces only');
  assert.equal(win.S.rows.length, 5);
  const real = await portalApi(db, ADMIN, 'pointsReport', { weekOf: '' }, NOW);
  const g = rowOf(win, 'GRACE GMO'), rg = real.rows.find(r => r.name === 'GRACE GMO');
  assert.deepEqual(J(g.parts), J(rg.parts), 'the card reads the row it is handed: the parts are kept');
  assert.deepEqual(J(g.facts), J(rg.facts), 'and the facts');
  assert.equal(g.status, rg.status);
});

test('EVERY COLUMN IS READ BY ITS OWN KEY: a figure not measured is null, a measured nought is 0, and no getter throws on the total row\'s object or on an empty one', async () => {
  const { win } = load(mkdb());
  await win.VIEWS.pointsrep();
  const g = rowOf(win, 'GRACE GMO'), b = rowOf(win, 'BAKARI OFFICER'), a = rowOf(win, 'ASHA OFFICER');
  assert.deepEqual([g.pcalls, g.pperf, g.ptasks, g.pfollow, g.total], [12, 230, null, null, 242], 'GRACE: calls and performance measured, tasks and follow-up not');
  assert.deepEqual([b.pcalls, b.pperf, b.ptasks, b.pfollow, b.total], [0, null, null, null, 0], 'BAKARI rang and spoke to nobody: a measured nought for calls, nothing else measured');
  assert.equal(a.pcalls, 40);
  // the role sorter on the list card's title line (handbook Part 338; test/language-standard.test.mjs holds the sorter itself): one entry for each role the list holds, and every row carries what the core's filter narrows on
  assert.match(win.S.listHead, /^<span class="nojpg" [^>]*><label for="bnRole">Role<\/label><select id="bnRole" data-filter="rolef" /);
  assert.equal([...win.S.listHead.matchAll(/<option /g)].length - 1, new Set(win.S.rows.map(r => r.rolef)).size);
  for (const row of win.S.rows) assert.equal(row.rolef, String(row.role == null ? '' : row.role).trim() || '-');
  const mu = rowOf(win, 'MUSA MANAGER');
  assert.deepEqual([mu.pcalls, mu.pperf, mu.ptasks, mu.pfollow, mu.total], [null, 230, null, null, 230], 'MUSA is on no call board: calls are NOT measured for them, which is not a nought');
  for (const row of win.S.rows) for (const c of win.S.cols) {
    if (typeof c.get === 'function') for (const probe of [row, TOTALS_LIKE, {}]) assert.doesNotThrow(() => c.get(probe), 'the "' + c.key + '" column\'s getter is safe on ' + JSON.stringify(Object.keys(probe).slice(0, 3)));
    else assert.ok(Object.prototype.hasOwnProperty.call(row, c.key), 'the row carries the key "' + c.key + '" the core reads it by');
  }
  // the page's own source must not read the parts inside a getter (the exact fault of the first build)
  assert.ok(!/get:\s*function\(r\)\{[^}]*\.parts/.test(SRC), 'no column getter reaches into r.parts');
});

test('WITH NO LADDER the table is what the pilot is for: only what each person earned, no level, bonus, word, status or paid column; the page says so and the cost reads a dash', async () => {
  const { win } = load(mkdb());
  await win.VIEWS.pointsrep();
  assert.deepEqual(keysOf(win), [...BASE_KEYS, ...TEAMS_LAST]);
  assert.ok(/<div class="note">No ladder has been set: [^<]+<\/div>/.test(win.HEAD) && !/Hakuna ngazi/.test(win.HEAD), 'the amber note says nobody is given a level');
  assert.ok(/<kpi>Bonus cost\|—\|no ladder\|/.test(win.HEAD), 'the bonus cost is a dash, not nought');
  assert.equal(typeof win.ONROW, 'function', 'a row opens its card');
  assert.ok(/tap a row for the details/.test(win.S.foot));
  // one language at a time (handbook Part 340): the same note and counter in Swahili once the top switch says so, never the two together
  win.S.lang = 'sw';
  await win.VIEWS.pointsrep();
  assert.ok(/<div class="note">Hakuna ngazi iliyowekwa: [^<]+<\/div>/.test(win.HEAD) && !/No ladder has been set/.test(win.HEAD));
  assert.ok(/<kpi>Gharama ya bonasi\|—\|hakuna ngazi\|/.test(win.HEAD));
});

test('A LADDER ADDS THE LEVEL, BONUS AND WORD COLUMNS and the PAID column after them (the teams stay last); the status column appears only because some row needs a look (a lock, a person below the first level)', async () => {
  const db = mkdb();
  await saveLadder(db, LADDER);
  const { win } = load(db);
  await win.VIEWS.pointsrep();
  assert.deepEqual(keysOf(win), [...BASE_KEYS, 'level', 'amount', 'word', 'status', 'paidcol', ...TEAMS_LAST]);
  const st = win.S.cols.find(c => c.key === 'status');
  assert.equal(st.get(rowOf(win, 'PILI PMO')), 'Locked', 'PILI reached GOLD by points and her task condition holds her at SILVER');
  const nought = win.S.rows.filter(r => r.total === 0);   // the one person of the fixture below the first level: rang, and spoke to nobody
  assert.equal(nought.length, 1);
  assert.equal(st.get(nought[0]), 'Not yet', 'a person below the first level');
  // one language at a time (handbook Part 338): the same cells in Swahili once the top switch says so, never the two together
  win.S.lang = 'sw';
  assert.deepEqual([st.get(rowOf(win, 'PILI PMO')), st.get(nought[0])], ['Kimefungwa', 'Bado']);
  win.S.lang = 'en';
  assert.equal(st.get(rowOf(win, 'GRACE GMO')), '', 'a person with a level needs no status: the level chip says it');
  const lv = win.S.cols.find(c => c.key === 'level');
  assert.equal(lv.get(rowOf(win, 'GRACE GMO')), 'PREMIUM');
  assert.equal(rowOf(win, 'GRACE GMO').word, 'Legend', 'PREMIUM is a WORD, in its own column');
  assert.equal(rowOf(win, 'GRACE GMO').amount, null, 'and has no amount');
  assert.equal(rowOf(win, 'MUSA MANAGER').amount, 20000);
  assert.deepEqual(['PILI PMO', 'GRACE GMO', 'BAKARI OFFICER'].map(n => lv.chip(rowOf(win, n))), ['warn', 'ok', 'mut'], 'the level chip: amber for a level held back, green for a level, grey for none');
});

test('THE POINTS LIST DRAWS ONE LANGUAGE AT A TIME: every heading, every word a cell can say, the line under the list and the role box read in English, and in Swahili after the switch, and differ by the tables alone', async () => {
  const db = mkdb();
  await saveLadder(db, LADDER);
  const { win } = load(db);
  // rows made up to reach every word a cell can say, whoever the fixture's people happen to be
  const every = [{ status: 'below' }, { status: 'locked' }, { status: 'unmeasured' }, { status: 'blacklisted', blacklisted: true }, { paid: true }, { paid: false }];
  win.S.lang = 'en'; await win.VIEWS.pointsrep(); const en = listWords(win.S, every);
  win.S.lang = 'sw'; await win.VIEWS.pointsrep(); const sw = listWords(win.S, every);
  win.S.lang = 'en';
  const changed = oneLanguage(en, sw, 'the Points list');
  assert.ok(changed >= 20, 'and the switch really changed the list: ' + changed + ' pieces');
  const said = k => en.filter(w => w.what.indexOf('"' + k + '" cell') >= 0).map(w => w.text);
  for (const word of ['Not yet', 'Locked', 'Not measured', 'Blacklisted']) assert.ok(said('status').includes(word), 'the status ' + word + ' was among the cells compared');
  assert.ok(said('paidcol').includes('Yes'), 'and the Paid chip');
});

test('THE STATUS COLUMN is left out when nobody needs a look; each status that does is short in the table and a chip of its own colour; the drawer keeps the whole sentence', async () => {
  const db = mkdb();
  await saveLadder(db, [{ level: 'BRONZE', min: 0, bonus: 1000 }]);           // everybody has a level, so nobody needs a look
  const { win } = load(db);
  await win.VIEWS.pointsrep();
  assert.deepEqual(keysOf(win), [...BASE_KEYS, 'level', 'amount', 'word', 'paidcol', ...TEAMS_LAST], 'no status column: nothing to say');
  const T = win.PT_STATUS_TABLE_;
  assert.deepEqual(J(T), { below: 'Not yet', locked: 'Locked', unmeasured: 'Not measured', blacklisted: 'Blacklisted' }, 'only the four that need a look, in short (the English the language helper is asked with)');
  assert.deepEqual(Object.keys(T).map(k => win.STR.sw[T[k]]), ['Bado', 'Kimefungwa', 'Haijapimwa', 'Amezuiwa'], 'and each has its Swahili, the word the two-language chip carried');
  assert.equal(T.ok, undefined); assert.equal(T.noladder, undefined);
  assert.deepEqual(['ok', 'locked', 'blacklisted', 'below', 'unmeasured', 'noladder'].map(s => win.ptStatusCls_(s)), ['ok', 'warn', 'bad', 'mut', 'mut', 'mut']);
  assert.equal(win.PT_STATUS_.below, 'No level yet', 'the drawer says it as the star card does: no level is held yet (29 Dec)');
  assert.equal(win.STR.sw[win.PT_STATUS_.below], 'Bado hana kiwango', 'and has its Swahili (handbook Part 340: the list holds the English the language helper is asked with)');
});

test('A ROW\'S CARD says the status in full, the ladder used and the reason there is nothing to pay; with no ladder there is no payment button', async () => {
  const none = load(mkdb());
  await none.win.VIEWS.pointsrep();
  none.win.ptRow_(rowOf(none.win, 'GRACE GMO'));
  const d1 = none.drawers[none.drawers.length - 1];
  assert.ok(/<span class="chip mut">No ladder<\/span>/.test(d1), 'the status in full');
  assert.ok(/<div class="note" style="margin-top:10px">No level this week: there is nothing to pay\.<\/div>/.test(d1) && !/id="ptPayBtn"/.test(d1), 'no level this week: nothing to pay and no button');
  const db = mkdb();
  await saveLadder(db, LADDER);
  const withL = load(db);
  await withL.win.VIEWS.pointsrep();
  withL.win.ptRow_(rowOf(withL.win, 'BAKARI OFFICER'));
  assert.ok(/<span class="chip mut">No level yet<\/span>/.test(withL.drawers.pop()), 'below the first level reads "No level yet", in full');
  withL.win.ptRow_(rowOf(withL.win, 'MUSA MANAGER'));
  const d3 = withL.drawers.pop();
  assert.ok(/id="ptPayBtn"[^>]*onclick="ptPay_\(true\)">Mark as paid<\/button>/.test(d3), 'a person with a level may be marked paid');
  // one language at a time (handbook Part 340): the same card in Swahili once the top switch says so; what the page escaped is the quote marks of the word
  withL.win.S.lang = 'sw';
  withL.win.ptRow_(rowOf(withL.win, 'MUSA MANAGER'));
  assert.ok(/onclick="ptPay_\(true\)">Weka &quot;imelipwa&quot;<\/button>/.test(withL.drawers.pop()) && !/Mark as paid/.test(withL.drawers.join('')));
  withL.win.S.lang = 'en';
  withL.win.ptRow_(rowOf(withL.win, 'GRACE GMO'));
  const d4 = withL.drawers.pop();
  assert.ok(/PREMIUM · Legend/.test(d4) && !/PREMIUM[^<]{0,40}TZS/.test(d4), 'PREMIUM is a word, never an amount');
});

test('WHAT THE ADMIN TYPED INTO A CARD SURVIVES A REPAINT: S.tail is made again from the drafts; a person who may not change settings has no cards; another screen\'s tail is never touched', async () => {
  const admin = load(mkdb(), { holds: ['settings', 'pointsrep'] });
  await admin.win.VIEWS.pointsrep();
  for (const id of ['ptWeightsCard', 'ptLadderCard', 'ptBlackCard']) assert.ok(admin.win.S.tail.indexOf('id="' + id + '"') >= 0, id + ' stands under the table');
  assert.ok(/<select id="ptWeightsRole"[^>]*><option value="\*">General[^<]*<\/option><option value="GMO" selected>/.test(admin.win.S.tail), 'the weights card opens on the first role, like the accommodation card, with the general weights one choice above it');
  assert.ok(/id="ptR_sales" value="1"/.test(admin.win.S.tail) && /id="ptR_early" value="0"/.test(admin.win.S.tail), 'a role\'s boxes already hold its starting values (the owner: "but put the initials there")');
  admin.win.ptD_({ id: 'ptR_calls', value: '3' });
  assert.ok(/id="ptR_calls" value="3"/.test(admin.win.S.tail), 'what was typed for a role is drawn again by the next repaint');
  admin.win.S.ptWRole = '*';
  admin.win.ptD_({ id: 'ptW_calls', value: '7' });
  assert.ok(/id="ptW_calls" value="7"/.test(admin.win.S.tail), 'the typed 7 is drawn again by the next repaint');
  admin.win.ptD_({ id: 'ptBlackText', value: 'GRACE GMO | <b>reason</b>' });
  assert.ok(admin.win.S.tail.indexOf('GRACE GMO | &lt;b&gt;reason&lt;/b&gt;') >= 0, 'a typed blacklist is drawn again, as text');
  admin.win.S.view = 'somewhere'; admin.win.S.tail = 'OTHER';
  admin.win.ptD_({ id: 'ptW_calls', value: '9' });
  assert.equal(admin.win.S.tail, 'OTHER', 'a typing event from this screen never writes another screen\'s tail');
  admin.win.S.view = 'pointsrep';
  admin.win.ptSaved_('x');
  assert.deepEqual(J(admin.win.S.ptDraft), {}, 'a save empties the drafts');
  assert.ok(admin.renders.some(r => r.force), 'and the screen is read again');
  assert.equal(admin.toasts[0][0], 'Saved: x.');
  const clerk = load(mkdb(), { holds: ['pointsrep'] });
  await clerk.win.VIEWS.pointsrep();
  assert.equal(clerk.win.S.tail, '', 'a Finance clerk who may not change settings has no cards');
  clerk.win.ptD_({ id: 'ptW_calls', value: '3' });
  assert.equal(clerk.win.S.tail, '');
});

test('A WEEK THAT HAS NOT BEGUN draws its note and nothing else (no rows, no columns, no cards)', async () => {
  const { win } = load(mkdb(), { holds: ['settings', 'pointsrep'] });
  win.S.args.weekOf = '2026-12-28';
  await win.VIEWS.pointsrep();
  assert.deepEqual([win.S.rows.length, win.S.cols.length, win.ONROW, win.S.foot, win.S.tail], [0, 0, null, '', '']);
  assert.ok(/<span class="chip warn">Not begun<\/span>/.test(win.HEAD) && /data-week-step="-1"/.test(win.HEAD), 'the bar is there to step back');
  assert.ok(/<div class="note">That week has not begun yet\.<\/div>/.test(win.HEAD), 'and the note, which the page says itself in the language shown (the server\'s own is still in two: handbook Part 340)');
  win.S.lang = 'sw';
  await win.VIEWS.pointsrep();
  assert.ok(/<span class="chip warn">Wiki bado haijaanza<\/span>/.test(win.HEAD) && /<div class="note">Wiki hiyo bado haijaanza\.<\/div>/.test(win.HEAD));
});

test('"KEEP THIS WEEK\'S CALLS" is offered only for a finished week whose calls are read live and whose table is there', () => {
  const { win } = load(mkdb());
  const d = (o) => ({ weekOf: WEEK, weekEnd: '2026-12-13', lastFull: WEEK, thisWeek: '2026-12-14', future: false, current: false, sources: { calls: { state: 'live', tableReady: true } }, ...o });
  assert.ok(/ptKeep_\(\)/.test(win.ptBar_(d({}))), 'a finished week read live: offered');
  assert.ok(!/ptKeep_\(\)/.test(win.ptBar_(d({ current: true, weekOf: '2026-12-14', weekEnd: '2026-12-20' }))), 'the running week is not over');
  assert.ok(!/ptKeep_\(\)/.test(win.ptBar_(d({ future: true }))), 'a week not begun');
  assert.ok(!/ptKeep_\(\)/.test(win.ptBar_(d({ sources: { calls: { state: 'live', tableReady: false } } }))), 'the file that makes the table is not run');
  assert.ok(!/ptKeep_\(\)/.test(win.ptBar_(d({ sources: { calls: { state: 'kept', keptRows: 3 } } }))), 'already kept');
  assert.ok(/<span class="chip ok">Last full week<\/span>/.test(win.ptBar_(d({}))) && /<span class="chip mut">An earlier week<\/span>/.test(win.ptBar_(d({ weekOf: '2026-11-30', weekEnd: '2026-12-06' }))));
  assert.ok(/title="The call log is deleted after about two weeks">Keep this week&#39;s calls<\/button>/.test(win.ptBar_(d({}))), 'the button and its tip, in the language shown');
  win.S.lang = 'sw';
  assert.ok(/<span class="chip ok">Wiki iliyopita kamili<\/span>/.test(win.ptBar_(d({}))) && /<span class="chip mut">Wiki ya zamani<\/span>/.test(win.ptBar_(d({ weekOf: '2026-11-30', weekEnd: '2026-12-06' }))));
  assert.ok(/title="Simu zinafutwa kwenye kumbukumbu baada ya wiki mbili">Hifadhi simu za wiki hii<\/button>/.test(win.ptBar_(d({}))));
  win.S.lang = 'en';
  assert.ok(/data-week-set=""/.test(win.ptBar_(d({ weekOf: '2026-11-30', weekEnd: '2026-12-06' }))), 'a way back to the last full week from an earlier one');
  assert.ok(/data-week-step="1" title="[^"]*" disabled/.test(win.ptBar_(d({ current: true, weekOf: '2026-12-14', thisWeek: '2026-12-14', weekEnd: '2026-12-20' }))), 'the forward arrow stops at this week');
});

test('WHAT A NAME, A ROLE OR A REASON SAYS IS DRAWN AS TEXT, in the card and in the cards under the table', async () => {
  const hostile = '<img src=x onerror=alert(1)>';
  const db = mkdb();
  await saveLadder(db, LADDER);
  await portalApi(db, ADMIN, 'pointsConfigSave', { what: 'blacklist', list: 'MUSA MANAGER | <script>x</script> because' }, NOW);
  const { win, drawers } = load(db, { holds: ['settings', 'pointsrep'], answer: (fn, a) => {
    if (fn !== 'pointsReport') return undefined;
    return portalApi(db, ADMIN, fn, a, NOW).then(r => { r.rows[0].name = hostile; r.rows[0].role = '<b>ROLE</b>'; r.rows[0].teams = hostile; return r; });
  } });
  await win.VIEWS.pointsrep();
  win.ptRow_(win.S.rows[0]);
  const h = drawers[drawers.length - 1];
  assert.ok(h.indexOf('&lt;img src=x onerror=alert(1)&gt;') >= 0 && h.indexOf('<img') < 0, 'a hostile name is text in the card');
  assert.ok(h.indexOf('&lt;b&gt;ROLE&lt;/b&gt;') >= 0 && h.indexOf('<b>ROLE') < 0, 'and a hostile role');
  const musa = win.S.rows.find(r => r.blacklisted);
  assert.ok(musa, 'the listed person is in the table');
  win.ptRow_(musa);
  const h2 = drawers[drawers.length - 1];
  assert.ok(h2.indexOf('&lt;script&gt;x&lt;/script&gt; because') >= 0 && h2.indexOf('<script>') < 0, 'a blacklist reason is text');
  assert.ok(win.S.tail.indexOf('<script>') < 0 && win.S.tail.indexOf('&lt;script&gt;x&lt;/script&gt; because') >= 0, 'and in the blacklist card under the table');
});

test('EVERY SAVE SENDS WHAT THE SERVER EXPECTS, a refusal is said (never swallowed) and a row that cannot be read asks before it is written over', async () => {
  const sent = [];
  const answer = (fn, a) => { if (fn === 'pointsReport') return undefined; sent.push([fn, a]); return opts.reply; };
  const opts = { reply: { ok: true } };
  const db = mkdb();
  const m = load(db, { holds: ['settings', 'pointsrep'], answer });
  await m.win.VIEWS.pointsrep();
  m.win.S.ptWRole = '*';
  // the weights: the seven boxes, in the server's keys
  for (const [k, v] of [['calls', '2'], ['performance', '1'], ['perfCap', '120'], ['checklist', '5'], ['checklistLate', '2'], ['followup', '10'], ['followupPaid', '3']]) m.box('ptW_' + k, v);
  m.win.ptWeightsSave_();
  await new Promise(r => setImmediate(r));
  assert.deepEqual(J(sent[0]), ['pointsConfigSave', { what: 'weights', weights: { calls: '2', performance: '1', perfCap: '120', checklist: '5', checklistLate: '2', followup: '10', followupPaid: '3' } }]);
  assert.equal(m.toasts[m.toasts.length - 1][0], 'Saved: the weights.');
  // the ladder: only a level with something typed is sent; PREMIUM sends the word and no bonus
  for (const [L, min, bonus] of [['BRONZE', '50', '5000'], ['SILVER', '', ''], ['GOLD', '', ''], ['TITANIUM', '', '']]) { m.box('ptL_' + L + '_min', min); m.box('ptL_' + L + '_bonus', bonus); m.box('ptL_' + L + '_src', ''); m.box('ptL_' + L + '_nmin', ''); }
  m.box('ptL_PREMIUM_min', '240'); m.box('ptL_PREMIUM_word', 'Legend'); m.box('ptL_PREMIUM_src', ''); m.box('ptL_PREMIUM_nmin', '');
  m.win.ptLadderSave_();
  await new Promise(r => setImmediate(r));
  assert.deepEqual(J(sent[1]), ['pointsConfigSave', { what: 'ladder', role: '*', levels: [
    { level: 'BRONZE', min: '50', bonus: '5000', word: '', needSource: '', needMin: '' },
    { level: 'PREMIUM', min: '240', bonus: '', word: 'Legend', needSource: '', needMin: '' }] }]);
  // the blacklist
  m.box('ptBlackText', 'ASHA OFFICER | away');
  m.win.ptBlackSave_();
  await new Promise(r => setImmediate(r));
  assert.deepEqual(J(sent[2]), ['pointsConfigSave', { what: 'blacklist', list: 'ASHA OFFICER | away' }]);
  // keep calls and mark paid ask with the week shown and the row open
  m.win.ptKeep_();
  await new Promise(r => setImmediate(r));
  assert.deepEqual(J(sent[3]), ['pointsKeepCalls', { weekOf: WEEK }]);
  m.win.S.ptOpen = { role: 'GMO', name: 'GRACE GMO' };
  m.win.ptPay_(true);
  await new Promise(r => setImmediate(r));
  assert.deepEqual(J(sent[4]), ['pointsMarkPaid', { weekOf: WEEK, role: 'GMO', name: 'GRACE GMO', paid: true }]);
  // the weights of one role: the ten boxes, sent with the role's name, and put back to its starting values
  m.win.S.ptWRole = 'CREDIT ANALYST';
  const role = { calls: '2', sales: '3', collection: '0', recovery: '0', early: '0', perfCap: '150', checklist: '4', checklistLate: '2', followup: '10', followupPaid: '0' };
  for (const [k, v] of Object.entries(role)) m.box('ptR_' + k, v);
  m.win.ptWeightsSave_();
  await new Promise(r => setImmediate(r));
  assert.deepEqual(J(sent[5]), ['pointsConfigSave', { what: 'roleWeights', role: 'CREDIT ANALYST', weights: role }]);
  assert.equal(m.toasts[m.toasts.length - 1][0], 'Saved: the weights of CREDIT ANALYST.');
  m.win.ptWeightsClear_();
  await new Promise(r => setImmediate(r));
  assert.deepEqual(J(sent[6]), ['pointsConfigClear', { what: 'roleWeights', role: 'CREDIT ANALYST' }]);
  m.win.S.ptWRole = '*';
  // a refusal is said in words and keeps what was typed
  const refused = load(db, { holds: ['settings', 'pointsrep'], answer: (fn) => fn === 'pointsReport' ? undefined : new Error('a level needs points') });
  await refused.win.VIEWS.pointsrep();
  refused.box('ptBlackText', 'x');
  refused.win.ptBlackSave_();
  await new Promise(r => setImmediate(r));
  assert.deepEqual(J(refused.toasts[refused.toasts.length - 1]), ['NOT saved: a level needs points', true]);
  assert.ok(!refused.renders.some(r => r.force), 'nothing is read again after a refusal: the typing stays');
  // a row that cannot be read asks first; refused, nothing is sent; agreed, it says so
  const bad = load(db, { holds: ['settings', 'pointsrep'], confirm: false, answer: (fn, a) => { if (fn === 'pointsReport') return portalApi(db, ADMIN, fn, a, NOW).then(r => { r.config.source = { ...r.config.source, weights: 'invalid' }; return r; }); sent.push([fn, a]); return { ok: true }; } });
  await bad.win.VIEWS.pointsrep();
  bad.win.S.ptWRole = '*';
  const before = sent.length;
  for (const k of ['calls', 'performance', 'perfCap', 'checklist', 'checklistLate', 'followup', 'followupPaid']) bad.box('ptW_' + k, '1');
  bad.win.ptWeightsSave_();
  assert.equal(sent.length, before, 'refused to start the row afresh: nothing was sent');
  assert.equal(bad.confirms.length, 1);
  assert.ok(/<div class="note bad">The points weights row in Settings cannot be read: [^<]+<\/div>/.test(bad.win.S.tail), 'the card says in red that the row cannot be read');
  assert.equal(bad.confirms[0], 'This row cannot be read. Saving starts it afresh and writes over what is there. Go on?');
  const agree = load(db, { holds: ['settings', 'pointsrep'], confirm: true, answer: (fn, a) => { if (fn === 'pointsReport') return portalApi(db, ADMIN, fn, a, NOW).then(r => { r.config.source = { ...r.config.source, weights: 'invalid' }; return r; }); sent.push([fn, a]); return { ok: true }; } });
  await agree.win.VIEWS.pointsrep();
  agree.win.S.ptWRole = '*';
  for (const k of ['calls', 'performance', 'perfCap', 'checklist', 'checklistLate', 'followup', 'followupPaid']) agree.box('ptW_' + k, '1');
  agree.win.ptWeightsSave_();
  await new Promise(r => setImmediate(r));
  assert.equal(sent[sent.length - 1][1].overwriteUnreadable, true, 'agreed: the server is told it may start the row afresh');
});

test('A REFUSAL IS SAID, NEVER SWALLOWED, BY EVERY ACTION OF THE SCREEN: the three saves, the three clears, mark paid and keep the calls (red, in words, and nothing is read again so what was typed stays)', async () => {
  const refusal = 'the server says no';
  const m = load(mkdb(), { holds: ['settings', 'pointsrep'], answer: (fn) => (fn === 'pointsReport' ? undefined : new Error(refusal)) });
  await m.win.VIEWS.pointsrep();
  for (const k of ['calls', 'performance', 'perfCap', 'checklist', 'checklistLate', 'followup', 'followupPaid']) m.box('ptW_' + k, '1');
  for (const L of ['BRONZE', 'SILVER', 'GOLD', 'TITANIUM', 'PREMIUM']) for (const f of ['min', 'bonus', 'word', 'src', 'nmin']) m.box('ptL_' + L + '_' + f, L === 'BRONZE' && f === 'min' ? '50' : L === 'BRONZE' && f === 'bonus' ? '5000' : '');
  m.box('ptBlackText', 'x');
  m.win.S.ptOpen = { role: 'GMO', name: 'GRACE GMO' };
  const actions = [
    ['the weights save', () => m.win.ptWeightsSave_(), /NOT saved/], ['the weights clear', () => m.win.ptWeightsClear_(), /NOT saved/],
    ['the ladder save', () => m.win.ptLadderSave_(), /NOT saved/], ['the ladder clear', () => m.win.ptLadderClear_(), /NOT saved/],
    ['the blacklist save', () => m.win.ptBlackSave_(), /NOT saved/], ['the blacklist clear', () => m.win.ptBlackClear_(), /NOT saved/],
    ['mark paid', () => m.win.ptPay_(true), /NOT saved/], ['keep the calls', () => m.win.ptKeep_(), /NOT kept/],
  ];
  for (const [what, run, words] of actions) {
    const n = m.toasts.length;
    run();
    await new Promise(r => setImmediate(r));
    assert.equal(m.toasts.length, n + 1, what + ' said something');
    const [msg, bad] = m.toasts[m.toasts.length - 1];
    assert.ok(words.test(msg) && msg.includes(refusal) && bad === true, what + ': a refusal is told in words and in red, got: ' + msg);
  }
  assert.ok(!m.renders.some(r => r.force), 'nothing is read again after a refusal: what was typed stays');
});

test('"USE THE SUGGESTION" fills where each level begins and NEVER a bonus (the amounts are the owner\'s); only the admin is offered it', async () => {
  const suggestion = [{ level: 'BRONZE', min: 60 }, { level: 'SILVER', min: 80 }, { level: 'GOLD', min: 230 }, { level: 'TITANIUM', min: 242 }, { level: 'PREMIUM', min: 243 }];
  const withSuggestion = (holds) => load(mkdb(), { holds, answer: (fn, a) => fn === 'pointsReport' ? portalApi(mkdb(), ADMIN, fn, a, NOW).then(r => { r.suggest = suggestion; return r; }) : undefined });
  const admin = withSuggestion(['settings', 'pointsrep']);
  await admin.win.VIEWS.pointsrep();
  assert.ok(/ptUseSuggestion_\(\)/.test(admin.win.HEAD), 'the admin is offered the suggestion');
  assert.ok(/BRONZE 60 · SILVER 80 · GOLD 230 · TITANIUM 242 · PREMIUM 243/.test(admin.win.HEAD), 'and it says what it suggests');
  const clerk = withSuggestion(['pointsrep']);
  await clerk.win.VIEWS.pointsrep();
  assert.ok(!/ptUseSuggestion_\(\)/.test(clerk.win.HEAD) && /Pendekezo la ngazi|Suggested starting points/.test(clerk.win.HEAD), 'a Finance clerk reads the suggestion and has no button to use it');
  const card = admin.box('ptLadderCard', '');
  admin.win.ptD_({ id: 'ptL_BRONZE_bonus', value: '777' });         // a bonus typed before: the suggestion replaces the ladder drafts
  admin.win.ptUseSuggestion_();
  const dr = J(admin.win.S.ptDraft);
  assert.deepEqual(Object.keys(dr).sort(), ['ptL_BRONZE_min', 'ptL_GOLD_min', 'ptL_PREMIUM_min', 'ptL_SILVER_min', 'ptL_TITANIUM_min'], 'only the starting points: no bonus, no word, no condition');
  assert.equal(dr.ptL_GOLD_min, '230');
  assert.ok(/id="ptL_GOLD_min" value="230"/.test(card.outerHTML) && /id="ptL_GOLD_bonus" value=""/.test(card.outerHTML), 'the card is drawn again with the points in and the bonus boxes empty');
  assert.ok(admin.toasts.length === 1 && /ongeza bonasi|add the bonus/i.test(admin.toasts[0][0]), 'it says the bonus is still to be set');
});

test('A PAYMENT IS TAKEN BACK for the person whose card is open and the week shown; and choosing another role\'s ladder drops only the ladder drafts', async () => {
  const sent = [];
  const m = load(mkdb(), { holds: ['settings', 'pointsrep'], answer: (fn, a) => { if (fn === 'pointsReport') return undefined; sent.push([fn, a]); return { ok: true }; } });
  await m.win.VIEWS.pointsrep();
  m.win.S.ptOpen = { role: 'GMO', name: 'GRACE GMO' };
  m.win.ptPay_(false);
  await new Promise(r => setImmediate(r));
  assert.deepEqual(J(sent[0]), ['pointsMarkPaid', { weekOf: WEEK, role: 'GMO', name: 'GRACE GMO', paid: false }]);
  assert.equal(m.toasts[m.toasts.length - 1][0], 'Taken back.', 'taking it back is said');
  assert.ok(m.drawers.includes('closed') && m.renders.some(r => r.force), 'the card closes and the screen is read again');
  m.box('ptLadderCard', '');
  m.box('ptLadderRole', '');
  m.win.ptD_({ id: 'ptW_calls', value: '9' });
  m.win.ptD_({ id: 'ptL_BRONZE_min', value: '1' });
  m.win.ptLadderPick_('GMO');
  assert.equal(m.win.S.ptRole, 'GMO');
  assert.deepEqual(J(m.win.S.ptDraft), { ptW_calls: '9' }, 'the weights typed stay; the ladder drafts of the other role are dropped');
  m.win.ptLadderPick_('');
  assert.equal(m.win.ptLadderRole_(), '*', 'no role means the general ladder');
});

test('THE PAGE KNOWS THE SCREEN: its module, its read, its place under Finance and its menu entry (a read missing from READ_FNS would throw away every remembered screen at each use)', () => {
  const app = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');
  assert.ok(/var READ_FNS = \{[^}]*\bpointsReport:1/.test(app), 'pointsReport is a read the page may remember');
  assert.ok(!/READ_FNS = \{[^}]*\bpointsMarkPaid\b|READ_FNS = \{[^}]*\bpointsKeepCalls\b|READ_FNS = \{[^}]*\bpointsConfig/.test(app), 'and no write of the points is');
  assert.ok(/pointsrep:'points'/.test(app), 'the tab loads its module');
  assert.ok(/id:'grp_finance'[^\n]*'grp_bonus'(?:, '[a-z]+')*\]/.test(app), 'the weekly bonus stands among the Finance services (others may follow it)');
  assert.ok(/id:'grp_bonus'[^\n]*panes:\['accomrep', 'pointsrep', 'bonusearn'\]/.test(app), 'and holds it, between the accommodation report and the earners');
  assert.ok(/id:'pointsrep',\s+div:'mgmt', pane:'grp_bonus', tabs:\['accomrep', 'pointsrep'\], short:'Pointi \/ Points', label:'Ripoti ya pointi \/ Points report'/.test(app), 'its own name, opened by either bonus tick');
});

