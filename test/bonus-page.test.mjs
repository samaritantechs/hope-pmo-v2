/* THE WEEKLY BONUS, THE PAGE (handbook Part 322): public/mod/bonus.js and public/mod/accom.js run here in an empty window against stand-ins for the core page's helpers, with the REAL answers of the real portal door
   (test/bonus.test.mjs holds the server's side). The owner, 24 Dec 2026:
     "First of all each week must have its own report" ... "at both views there is still the export weekly bonus report (that combines both and provides of earners only ..."
     ... "setting (Kiwango cha malazi / Accommodation benchmark) doesnt recover the data saved for the roles after rechoosing another role"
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
const read = f => fs.readFileSync(path.join(ROOT, 'public/mod', f), 'utf8');
const BONUS_SRC = read('bonus.js'), ACCOM_SRC = read('accom.js');
const require = createRequire(import.meta.url);

const NOW = Date.parse('2026-12-16T09:00:00Z');       // a Wednesday: the last full week is 7-13 Dec
const WEEK = '2026-12-07';
const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'accomrep'], allTabs: true };
const T = (team, o = {}) => ({ team, zone: 'DAR EAST', team_code: team.slice(0, 3) + ' 1', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, ...o });
const PM = (metric, name, value, basis = 100) => ({ period: 'week', period_start: WEEK, metric, scope: 'team', name, value, basis, pct: null, recorded_at: '2026-12-14T07:00:00.000Z' });
const good = team => [PM('sales', team, 90), PM('collection', team, 90), PM('recovery', team, 90)];
const BENCH = JSON.stringify({ GMO: { sales: 90, collection: 90, recovery: 90, amount: 50000 } });
const book = (over = {}) => ({
  settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: BENCH }], accommodation_payouts: [], points_payouts: [], points_call_weeks: [],
  teams: [T('KONGOWE', { gmo: 'GRACE GMO' }), T('MBEZI', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' })],
  access_codes: [], staff_registry: [], audit_log: [], checklist_entries: [], followup_photos: [], call_users: [], performance_records: [...good('KONGOWE'), ...good('MBEZI')], ...over,
});
const mkdb = over => fakeDb(book(over), { rpc: { call_board_rollup: () => ({ w: [], t: [], min: 5, pf: true }) } });
const LADDER = [{ level: 'BRONZE', min: 50, bonus: 5000 }, { level: 'PREMIUM', min: 500, word: 'Legend' }];
const saveLadder = db => portalApi(db, ADMIN, 'pointsConfigSave', { what: 'ladder', role: '*', levels: LADDER }, NOW);

/** Both modules in one empty window. `holds` is what the person may see; `confirm` answers the browser's question. */
function load(db, opts = {}) {
  const calls = [], toasts = [], drawers = [], renders = [], exported = [], loads = [], els = {};
  const win = {
    S: { args: {}, filters: {}, view: 'bonusearn' }, VIEWS: {}, HEAD: '', ONROW: 'unset', BOARDS: {},
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    money: n => (n == null || n === '' ? '' : String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')),
    eatDt_: v => new Date(Date.parse(v) + 3 * 3600 * 1000).toISOString().replace('T', ' ').slice(0, 16),   // the core's own: stored UTC, shown East Africa time
    col: (key, label, kind) => ({ key, label, kind }),
    // the core's language helper (handbook Part 338): the English a screen writes, or its Swahili from the table the screen's file adds when S.lang is 'sw'
    STR: { sw: {}, en: {} }, t: k => (win.S.lang === 'sw' && Object.prototype.hasOwnProperty.call(win.STR.sw, k) ? win.STR.sw[k] : k), words_: o => { for (const k of Object.keys(o)) win.STR.sw[k] = o[k]; },
    kpi: (label, value, sub, cls) => '<kpi>' + label + '|' + value + '|' + (sub || '') + '|' + (cls || '') + '</kpi>',
    bar: h => '<bar>' + h + '</bar>',
    fold_: (id, title, sub, inner) => '<fold id="' + id + '">' + title + '|' + sub + '|' + inner + '</fold>',
    allowed: t => (opts.holds ? opts.holds.indexOf(t) >= 0 : true),
    srv: (fn, args) => { calls.push([fn, JSON.parse(JSON.stringify(args || {}))]); return portalApi(db, ADMIN, fn, args || {}, NOW); },
    exportBoard: (id, kind) => exported.push([id, kind]),
    toast: (m, bad) => toasts.push([m, !!bad]),
    drawer: h => drawers.push(h),
    closeDrawer: () => drawers.push('closed'),
    render: o => renders.push(o || {}),
    confirm: () => true,
    modLoad_: name => { loads.push(name); return Promise.resolve(); },
    document: { getElementById: id => els[id] || null },
  };
  vm.createContext(win);
  vm.runInContext(BONUS_SRC, win);
  vm.runInContext(ACCOM_SRC, win);
  const box = id => { els[id] = { id, focus() {} }; return els[id]; };
  return { win, calls, toasts, drawers, renders, exported, loads, els, box };
}
const J = x => JSON.parse(JSON.stringify(x === undefined ? null : x));
const tick = () => new Promise(r => setTimeout(r, 0));

test('THE MODULES ARE PLAIN ES5 (the Android app\'s older web views read them)', () => {
  require('acorn').parse(BONUS_SRC, { ecmaVersion: 5 });
  require('acorn').parse(ACCOM_SRC, { ecmaVersion: 5 });
  assert.match(BONUS_SRC, /^\/\* bonus -- a screen of HOPE PMO's portal/);
});

test('THE EARNERS SCREEN asks once, steps from the week shown, and draws the totals, the amounts by role and the earners only', async () => {
  const db = mkdb();
  await saveLadder(db);
  const { win, calls } = load(db);
  await win.VIEWS.bonusearn();
  assert.deepEqual(calls, [['bonusReport', { weekOf: '' }]]);
  assert.equal(win.S.args.weekOf, WEEK);
  assert.deepEqual(J(win.S.rows.map(r => r.name)), ['GRACE GMO', 'MUSA MANAGER']);
  assert.match(win.HEAD, /<span class="chip ok">Last full week<\/span>/);
  assert.match(win.HEAD, /onclick="bonusExport_\(this\)">[^<]*Weekly bonus report \(Excel\)</);
  assert.match(win.HEAD, /<fold id="bonusAmounts">[^|]*What each role can earn\|/);
  assert.match(win.HEAD, /<tr><td><b>EXPECTED OFFICER<\/b> <span class="chip warn">half<\/span>/);
  assert.match(win.HEAD, /<kpi>Earners\|2\|/);
  assert.equal(win.S.tail, '');
  assert.equal(typeof win.ONROW, 'function');
  assert.ok(!/ \/ /.test(win.HEAD), 'nowhere are two languages joined (handbook Part 340)');
  // one language at a time: the same head in Swahili once the top switch says so
  win.S.lang = 'sw';
  await win.VIEWS.bonusearn();
  assert.match(win.HEAD, /<span class="chip ok">Wiki iliyopita kamili<\/span>/);
  assert.match(win.HEAD, /<tr><td><b>EXPECTED OFFICER<\/b> <span class="chip warn">nusu<\/span>/);
  assert.match(win.HEAD, /<kpi>Waliopata bonasi\|2\|/);
  assert.ok(!/ \/ /.test(win.HEAD) && !/Last full week|>half<|<kpi>Earners/.test(win.HEAD));
});

test('THE BAR OF A WEEK: the arrows, a way back from an earlier one, no export for a week that has not begun', async () => {
  const { win } = load(mkdb());
  const d = o => ({ weekOf: WEEK, weekEnd: '2026-12-13', lastFull: WEEK, thisWeek: '2026-12-14', future: false, current: false, ...o });
  assert.ok(!/data-week-set/.test(win.bonusWeekBar_(d({}))), 'the last full week is where "back" leads');
  assert.match(win.bonusWeekBar_(d({ weekOf: '2026-11-30' })), /data-week-set="">/);
  assert.ok(!/bonusExport_/.test(win.bonusWeekBar_(d({ future: true, weekOf: '2026-12-28' }))));
  assert.match(win.bonusWeekBar_(d({ current: true, weekOf: '2026-12-14' })), /This week: not over yet/);
});

test('THE WEEKLY BONUS EXCEL: the week shown, only the earners, the columns the owner listed, a total row, and the PREMIUM word column only when somebody has the word', async () => {
  const db = mkdb();
  await saveLadder(db);
  const { win, calls, exported, toasts } = load(db);
  win.S.args.weekOf = WEEK;
  await win.bonusExport_({});
  assert.deepEqual(calls, [['bonusReport', { weekOf: WEEK }]], 'the week shown');
  assert.deepEqual(exported, [['bonusX', 'xls']]);
  const b = win.BOARDS.bonusX;
  assert.equal(b.xls.blank, true, 'a figure not measured goes out as an empty cell, never a nought');
  // the place (a leader's teams, which can be twenty) is the LAST column since 26 Dec 2026 (handbook Part 326); on 24 Dec it stood third
  assert.deepEqual(J(b.cols.map(c => c.key)), ['name', 'role', 'sales', 'collection', 'recovery', 'accomAmount', 'pointsCalls', 'pointsOther', 'pointsAmount', 'total', 'place']);
  assert.deepEqual(J(b.rows.map(r => r.name)), ['GRACE GMO', 'MUSA MANAGER']);
  assert.deepEqual(J([b.xls.total.accomAmount, b.xls.total.pointsAmount, b.xls.total.total]), [50000, 10000, 60000]);
  assert.match(b.title, /^Weekly bonus 2026-12-07 to 2026-12-13$/);
  assert.match(b.xls.foot.join(' | '), /Earners only/);
  // nobody earned: said, nothing is downloaded
  const empty = load(mkdb({ performance_records: [] }));
  await empty.win.bonusExport_({});
  assert.deepEqual(empty.exported, []);
  assert.match(empty.toasts[empty.toasts.length - 1][0], /Nobody earned/);
  assert.equal(toasts.filter(t => t[1]).length, 0);
});

/* "anywhere else that sounds similar since some staff have 20 teams and its so vast" -- the owner, 26 Dec 2026 (handbook Part 326). */
test('THE PLACE AND THE TEAMS STAND LAST: on the earners\' screen after the Paid chip, on the accommodation report after Paid, in the Excel after the total', async () => {
  const db = mkdb();
  await saveLadder(db);
  const { win } = load(db);
  await win.VIEWS.bonusearn();
  const earn = Array.from(win.S.cols.map(c => c.key));
  assert.deepEqual(earn.slice(-3), ['total', 'paidState', 'place'], 'the screen: the total, the Paid chip, then the place');
  assert.deepEqual(earn.slice(0, 2), ['name', 'role']);
  assert.equal(earn.filter(k => k === 'place').length, 1, 'the place is drawn once');
  // the role sorter on the list card's title line (handbook Part 338; test/language-standard.test.mjs holds the sorter itself): one entry for each role the list holds, and every row carries what the core's filter narrows on
  assert.match(win.S.listHead, /^<span class="nojpg" [^>]*><label for="bnRole">Role<\/label><select id="bnRole" data-filter="rolef" /);
  assert.equal([...win.S.listHead.matchAll(/<option /g)].length - 1, new Set(win.S.rows.map(r => r.rolef)).size);
  for (const row of win.S.rows) assert.equal(row.rolef, String(row.role == null ? '' : row.role).trim() || '-');
  const withWord = Array.from(win.bonusCols_([{ word: 'Legend' }]).map(c => c.key));
  assert.deepEqual(withWord.slice(-3), ['word', 'total', 'place'], 'with the PREMIUM word column drawn the place is still last');
  win.S.args.weekOf = WEEK;
  await win.VIEWS.accomrep();
  const accom = Array.from(win.S.cols.map(c => c.key));
  assert.deepEqual(accom, ['role', 'name', 'sales', 'early', 'collection', 'recovery', 'met', 'amount', 'paid', 'teams'], 'the accommodation report: the teams after Paid');
  // the role sorter on the list card's title line (handbook Part 338; test/language-standard.test.mjs holds the sorter itself): one entry for each role the list holds, and every row carries what the core's filter narrows on
  assert.match(win.S.listHead, /^<span class="nojpg" [^>]*><label for="bnRole">Role<\/label><select id="bnRole" data-filter="rolef" /);
  assert.equal([...win.S.listHead.matchAll(/<option /g)].length - 1, new Set(win.S.rows.map(r => r.rolef)).size);
  for (const row of win.S.rows) assert.equal(row.rolef, String(row.role == null ? '' : row.role).trim() || '-');
});

test('THE EARNERS LIST AND FINANCE\'S ACCOMMODATION LIST DRAW ONE LANGUAGE AT A TIME: every heading, every word a cell can say, the line under the list and the role box read in English, and in Swahili after the switch, and differ by the tables alone', async () => {
  const db = mkdb();
  await saveLadder(db);
  const { win } = load(db);
  const both = async (view, every) => {
    win.S.lang = 'en'; await win.VIEWS[view](); const en = listWords(win.S, every);
    win.S.lang = 'sw'; await win.VIEWS[view](); const sw = listWords(win.S, every);
    win.S.lang = 'en';
    return { en, sw, said: k => en.filter(w => w.what.indexOf('"' + k + '" cell') >= 0).map(w => w.text) };
  };
  // rows made up to reach every word a cell can say, whoever the fixture's people happen to be
  const earn = await both('bonusearn', [{ name: 'A', paidState: 'paid' }, { name: 'B', paidState: 'part' }, { name: 'C', paidState: '' }]);
  const e = oneLanguage(earn.en, earn.sw, 'the Earners list');
  assert.ok(e >= 12, 'the switch really changed the Earners list: ' + e + ' pieces');
  assert.deepEqual(earn.said('paidState').slice(-3), ['Yes', 'Partly', ''], 'the three things the Paid chip can say were among the cells compared');
  const acc = await both('accomrep', [{ name: 'A', met: true, paid: true }, { name: 'B', met: false, paid: false }, { name: 'C', met: null, paid: false }]);
  const a = oneLanguage(acc.en, acc.sw, 'Finance\'s Accommodation list');
  assert.ok(a >= 12, 'the switch really changed the Accommodation list: ' + a + ' pieces');
  assert.deepEqual([acc.said('met').slice(-3), acc.said('paid').slice(-3)], [['Met', 'Not met', 'Not yet'], ['Yes', 'No', 'No']]);
});

test('THE EARNER\'S CARD pays every unpaid piece at once and takes it back the same way; a week that is not over has no button', async () => {
  const db = mkdb();
  await saveLadder(db);
  const { win, calls, drawers, renders } = load(db);
  await win.VIEWS.bonusearn();
  win.bonusRow_(win.S.rows[0]);
  assert.match(drawers[drawers.length - 1], /id="bnPayBtn"[^>]*onclick="bonusPay_\(true\)">Mark as paid \(TZS 55,000\)<\/button>/);
  // one language at a time (handbook Part 340): the Swahili button carried the amount and the English one did not; both do now. The page escapes the word's quote marks.
  win.S.lang = 'sw';
  win.bonusRow_(win.S.rows[0]);
  assert.match(drawers[drawers.length - 1], /onclick="bonusPay_\(true\)">Weka &quot;imelipwa&quot; \(TZS 55,000\)<\/button>/);
  win.S.lang = 'en';
  calls.length = 0;
  await win.bonusPay_(true);
  assert.deepEqual(calls.map(c => [c[0], c[1].periodStart || c[1].weekOf, c[1].role, c[1].name, c[1].paid]), [['accommodationMarkPaid', WEEK, 'GMO', 'GRACE GMO', true], ['pointsMarkPaid', WEEK, 'GMO', 'GRACE GMO', true]]);
  assert.ok(renders.some(r => r.force), 'and the screen is read again');
  await win.VIEWS.bonusearn();
  assert.equal(win.S.rows[0].paidState, 'paid');
  win.bonusRow_(win.S.rows[0]);
  assert.ok(!/id="bnPayBtn"/.test(drawers[drawers.length - 1]) && /onclick="bonusPay_\(false\)"/.test(drawers[drawers.length - 1]));
  calls.length = 0;
  await win.bonusPay_(false);
  assert.deepEqual(calls.map(c => [c[0], c[1].paid]), [['accommodationMarkPaid', false], ['pointsMarkPaid', false]]);
  const running = load(mkdb({ performance_records: [] }));
  running.win.S.args.weekOf = '2026-12-14';
  await running.win.VIEWS.bonusearn();
  assert.match(running.win.HEAD, /The week is not over/);
  running.win.bonusRow_({ name: 'X', role: 'GMO', place: '', accom: [{ role: 'GMO', name: 'X', amount: 1, paid: null }], points: null, total: 1, sales: null, collection: null, recovery: null });
  assert.ok(!/id="bnPayBtn"/.test(running.drawers[running.drawers.length - 1]));
});

test('THE ACCOMMODATION REPORT chooses its week, loads the shared file first, and draws the amounts by role above its list', async () => {
  const db = mkdb();
  const { win, calls, loads, drawers } = load(db);
  await win.VIEWS.accomrep();
  assert.deepEqual(loads, ['bonus']);
  assert.deepEqual(calls[0], ['accommodationReport', { weekOf: '' }]);
  assert.equal(win.S.args.weekOf, WEEK);
  assert.match(win.HEAD, /data-week-step="-1"/);
  assert.match(win.HEAD, /<fold id="bonusAmounts">/);
  win.S.args.weekOf = '2026-12-28';
  await win.VIEWS.accomrep();
  assert.deepEqual([win.S.rows.length, win.S.cols.length, win.ONROW, win.S.tail], [0, 0, null, '']);
  assert.match(win.HEAD, /has not begun/);
  win.S.args.weekOf = '2026-12-14';
  await win.VIEWS.accomrep();
  assert.ok(win.S.rows.length, 'the running week lists the enrolled leader');
  const chip = k => win.S.cols.find(c => c.key === k).get;
  assert.deepEqual([chip('met')({ amount: 90000 }), chip('paid')({ amount: 90000 })], ['', ''], 'the JUMLA row is no person: neither chip column says anything on it');
  assert.equal(chip('paid')(win.S.rows[0]), 'No');
  win.S.lang = 'sw';
  assert.equal(chip('paid')(win.S.rows[0]), 'Hapana', 'one language at a time (handbook Part 338)');
  win.S.lang = 'en';
  win.accomRepRow_(win.S.rows[0]);
  const d = drawers[drawers.length - 1];
  assert.ok(!/id="accomPayBtn"/.test(d) && /The week is not over/.test(d), 'the running week cannot be marked paid');
});

test('THE BENCHMARK CARD keeps working after another role is chosen: the card drawn again is wired again, and S.tail holds the role now chosen', async () => {
  const bench = JSON.stringify({ GMO: { sales: 90, collection: 90, recovery: 90, amount: 50000 }, MANAGER: { sales: 80, collection: 85, recovery: 100, amount: 40000 } });
  const { win, drawers, box, els } = load(mkdb({ settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: bench }] }), { holds: ['settings', 'accomrep'] });
  await win.VIEWS.accomrep();
  let html = '';
  const card = box('accomBenchCard');
  Object.defineProperty(card, 'outerHTML', { set: v => { html = v; box('accomBenchRole'); box('accomBenchSave'); box('accomBenchClear'); }, get: () => html });
  box('accomBenchRole'); box('accomBenchSave'); box('accomBenchClear');
  const figures = () => ['Sales', 'Collection', 'Recovery', 'Amount'].map(k => new RegExp('id="accomBench' + k + '" [^>]*value="([^"]*)"').exec(win.S.tail)[1]);
  win.accomBenchChange_({ target: { id: 'accomBenchRole', value: 'MANAGER' } });
  assert.deepEqual(figures(), ['80', '85', '100', '40000']);
  assert.equal(typeof els.accomBenchRole.onchange, 'function', 'the drop-down of the card drawn again is wired: a second choice works');
  assert.equal(typeof els.accomBenchSave.onclick, 'function');
  assert.equal(typeof els.accomBenchClear.onclick, 'function');
  els.accomBenchRole.onchange({ target: { id: 'accomBenchRole', value: 'GMO' } });
  await tick();
  assert.deepEqual(figures(), ['90', '90', '90', '50000'], 'the first role\'s saved figures come back');
});
