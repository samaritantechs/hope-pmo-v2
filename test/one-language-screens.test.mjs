/* EVERYTHING THE THREE WEEKLY BONUS SCREENS SAY, ONE LANGUAGE AT A TIME (handbook Part 340).

   The owner, 28 Dec 2026: "Have the headers in English only and I fact build the Sw and English tables so someone who needs sw the top switch should work" ...
   "The language issue is a whole system issue.. so going foward we really have a two language standard that's not mixed but my loan vocabs in English shouldn't change".

   Part 338 brought the three LISTS over (their headings, cells, the line under them, the role sorter). This holds the rest of what the Points report, the Bonus
   earners and the two Accommodation screens say: the week bar, the counters, the notes, the folds, the card a row opens, the admin's cards, every message and
   every question a button asks. public/mod/bonus.js, points.js and accom.js run here in an empty window against stand-ins for the core page's helpers, with the
   REAL answers of the real portal door, and EVERY VISIT IS MADE TWICE, once with the page in English and once in Swahili, on a book of its own. The two visits'
   words are handed to test/one-language.mjs, which holds that they differ by the tables and by nothing else: no piece joins two languages, a phrase of the tables
   reads as its Swahili after the switch, anything else is data and reads the same.

   Three things are held on top of that:
     - a refusal is SAID: every reason the server gave in a visit must stand in a message of that visit (it is the one text let through in two languages, because
       the server still writes its reasons in two: the next step of the owner's order);
     - EVERY PHRASE of the three files' tables is drawn by one visit or another (the last test but one): a phrase nobody draws here is a phrase whose Swahili
       nobody compared, so a new phrase comes with the visit that reaches it;
     - the four notes the server also writes onto these screens are the page's own sentences, half for half (the last test): the page says them from the FACT the
       server sends beside each, and the two cannot drift apart.

   Every name below is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { fakeDb } from './fake-db.mjs';
import { htmlWords, textWords, listWords, oneLanguage, phrasesIn } from './one-language.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi, lockDueWeeks } = await import('../api/_lib/portal-core.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILES = ['public/mod/bonus.js', 'public/mod/points.js', 'public/mod/accom.js'];
const SRC = FILES.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8'));

const NOW = Date.parse('2026-12-16T09:00:00Z');       // a Wednesday: the last full week is 7-13 Dec
const WEEK = '2026-12-07', WEEK_END = '2026-12-13', OLDER = '2026-11-30', RUNNING = '2026-12-14', AHEAD = '2026-12-28';
const LATER = Date.parse('2027-01-05T09:00:00Z');     // a Tuesday past the paperwork's deadline of a leader who began on 15 Dec: the last full week is 28 Dec - 3 Jan
const T = (team, o = {}) => ({ team, zone: 'DAR EAST', team_code: team.slice(0, 3) + ' 1', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, ...o });
const PM = (metric, name, value, basis = 100, week = WEEK, at = '2026-12-14T07:00:00.000Z') => ({ period: 'week', period_start: week, metric, scope: 'team', name, value, basis, pct: null, recorded_at: at });
const line = (team, s, c, r, week, at) => [PM('sales', team, s, 100, week, at), PM('collection', team, c, 100, week, at), PM('recovery', team, r, 100, week, at)];
// accommodation locks only from the Monday the owner names (handbook Part 367): the visits of a locked week are of after it
const ACCOM_FINAL = { key: 'ACCOM_LOCK_FROM', value: '2026-11-30' };
const BENCH = { key: 'ACCOMMODATION_BENCHMARKS', value: JSON.stringify({ GMO: { sales: 100, collection: 95, recovery: 110, amount: 50000 }, MANAGER: { sales: 90, collection: 90, recovery: 100, amount: 40000 } }) };
/* FIRST GMO meets her benchmark over her two teams and so does FIRST MANAGER; SECOND MANAGER misses on sales. The older week was saved on its Wednesday, so it is
   read as it was saved and the screens say so. */
const FIGURES = [...line('KONGOWE', 100, 95, 120), ...line('MBEZI', 100, 95, 100), ...line('TEGETA', 50, 95, 110),
  ...line('KONGOWE', 10, 10, 10, OLDER, '2026-12-02T10:00:00.000Z'), ...line('MBEZI', 10, 10, 10, OLDER, '2026-12-02T10:00:00.000Z')];
const BR = (name, team, o = {}) => ({ name, team, dials: 10, calls: 5, duration: 600, otherDuration: 0, portfolio: 8, nonPortfolio: 2, connected: 5, customers: 5, pfDials: 9, pfCalls: 5, ...o });
const BOARD = [BR('FIRST GMO', 'KONGOWE', { pfCalls: 12 }), BR('OFFICER ONE', 'KONGOWE', { pfCalls: 40, pfDials: 55, duration: 1200 }), BR('OFFICER TWO', 'MBEZI', { pfCalls: 0, pfDials: 6, duration: 30 })];
const book = (over = {}) => ({
  settings: [BENCH], accommodation_payouts: [], points_payouts: [], points_call_weeks: [], team_holders: [], leader_onboarding: [],
  teams: [T('KONGOWE', { gmo: 'FIRST GMO', manager: 'FIRST MANAGER' }), T('MBEZI', { gmo: 'FIRST GMO', manager: 'FIRST MANAGER' }), T('TEGETA', { manager: 'SECOND MANAGER' })],
  access_codes: [], staff_registry: [], call_agents: [], audit_log: [], advance_requests: [], leave_requests: [], checklist_entries: [], followup_photos: [],
  call_users: [{ name: 'OFFICER ONE', role: 'FIELD OFFICER' }, { name: 'OFFICER TWO', role: 'FIELD OFFICER' }],
  /* two weaknesses were logged against one officer in the week: the Points list has its Weaknesses column only when somebody has one */
  recommendations: [{ subject_kind: 'person', subject_name: 'OFFICER ONE', weaknesses: ['a weakness', 'another'], status: 'active', created_at: '2026-12-09T10:00:00.000Z' }],
  performance_records: FIGURES, ...over,
});
const mkdb = (over, dbOpts = {}) => fakeDb(book(over), { rpc: { call_board_rollup: () => ({ w: BOARD, t: [], min: 5, pf: true }) }, ...dbOpts });
/* The general ladder: GOLD is held back until the daily tasks have given 20 points, and PREMIUM is paid by a word. */
const LADDER = [
  { level: 'BRONZE', min: 50, bonus: 5000 }, { level: 'SILVER', min: 100, bonus: 9000 }, { level: 'GOLD', min: 150, bonus: 12000, needSource: 'checklist', needMin: 20 },
  { level: 'TITANIUM', min: 200, bonus: 20000 }, { level: 'PREMIUM', min: 240, word: 'Legend' },
];

const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'accomrep', 'pointsrep'], allTabs: true };
const GMO = { code: 'GD', name: 'FIRST GMO', role: 'GMO', teams: ['KONGOWE', 'MBEZI'], tabs: ['accom'] };
const MANAGER = { code: 'MM', name: 'FIRST MANAGER', role: 'MANAGER', teams: ['KONGOWE', 'MBEZI'], tabs: ['accom'] };
const MANAGER2 = { code: 'PM', name: 'SECOND MANAGER', role: 'MANAGER', teams: ['TEGETA'], tabs: ['accom'] };
const HR = { code: 'HR', name: 'THE HR', role: 'HR', teams: null, tabs: ['accom'] };                       // not enrolled, and Finance's list is not theirs
const OPM = { code: 'OP', name: 'THE OPM', role: 'OPM', teams: ['KONGOWE'], tabs: ['accom'] };             // a leader's role with no benchmark

const J = x => JSON.parse(JSON.stringify(x === undefined ? null : x));
const SEEN = new Set();          // every phrase of the tables that a visit below compared in both languages
const BROKEN = [];               // the visits that failed: what they would have drawn was never counted

/** The three modules in one empty window, as on the page, with stand-ins for what the core gives them (the ones the screens' own tests use). The door is the real one,
    asked as `who`. `h.answer(fn, args, real)` may answer for the server (an Error refuses; undefined lets the real door answer); `h.holds` is what the person's code
    is ticked for (everything when not set); `h.agree = false` says No to a question. `h.words` is what the visit drew and said, in order. */
function load(db, who, opts = {}) {
  const calls = [], toasts = [], drawers = [], confirms = [], exported = [], refused = [], pending = [], words = [], els = {};
  const cur = { d: 0, t: 0, c: 0 };
  const h = { calls, toasts, drawers, confirms, exported, refused, words, els, answer: opts.answer || null, holds: opts.holds || null, agree: true, now: opts.now || NOW };
  const real = (fn, args) => portalApi(db, who, fn, args || {}, h.now);
  const win = {
    S: { args: {}, filters: {}, view: '' }, VIEWS: {}, HEAD: '', ONROW: null, BOARDS: {},
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    money: n => (n == null || n === '' ? '' : String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')),
    eatDt_: v => new Date(Date.parse(v) + 3 * 3600 * 1000).toISOString().replace('T', ' ').slice(0, 16),   // the core's own: stored UTC, shown East Africa time
    col: (key, label, kind) => ({ key, label, kind }),
    STR: { sw: {}, en: {} }, t: k => (win.S.lang === 'sw' && Object.prototype.hasOwnProperty.call(win.STR.sw, k) ? win.STR.sw[k] : k), words_: o => { for (const k of Object.keys(o)) win.STR.sw[k] = o[k]; },
    kpi: (label, value, sub, cls) => '<kpi>' + label + '|' + value + '|' + (sub || '') + '|' + (cls || '') + '</kpi>',
    bar: x => '<bar>' + x + '</bar>',
    fold_: (id, title, sub, inner) => '<fold id="' + id + '">' + title + '|' + sub + '|' + inner + '</fold>',
    fmtDur: s => s + 's',
    allowed: tab => (h.holds ? h.holds.indexOf(tab) >= 0 : true),
    srv: (fn, args) => {
      calls.push([fn, J(args)]);
      const a = h.answer ? h.answer(fn, args || {}, () => real(fn, args)) : undefined;
      const p = (a === undefined ? real(fn, args) : a instanceof Error ? Promise.reject(a) : Promise.resolve(a))
        .catch(e => { refused.push(String((e && e.message) || e)); throw e; });
      pending.push(p.catch(() => {}));
      return p;
    },
    exportBoard: (id, kind) => exported.push([id, kind]),
    toast: (m, bad) => toasts.push([m, !!bad]),
    drawer: html => drawers.push(html), closeDrawer: () => {}, render: () => {}, go: () => {},
    confirm: m => { confirms.push(m); return h.agree; },
    modLoad_: () => Promise.resolve(),
    document: { getElementById: id => els[id] || null },
  };
  vm.createContext(win);
  for (const src of SRC) vm.runInContext(src, win);
  h.win = win;
  h.door = (fn, args) => portalApi(db, ADMIN, fn, args || {}, h.now);       // the book is prepared by the admin, through the real door, outside what the page asked
  h.box = (id, value) => { els[id] = { id, value, disabled: false, focus() {}, scrollIntoView() {} }; return els[id]; };
  /** Wait for everything the page asked the server and for what the page does with each answer. */
  h.settle = async () => { let n; do { n = pending.length; await Promise.allSettled(pending); await new Promise(r => setImmediate(r)); } while (pending.length !== n); };
  /** What a card, a message or a question said since the last time. */
  h.said = what => {
    while (cur.d < drawers.length) words.push(htmlWords(what + ': a card', drawers[cur.d++]));
    while (cur.t < toasts.length) words.push(textWords(what + ': a message', toasts[cur.t++][0]));
    while (cur.c < confirms.length) words.push(textWords(what + ': a question', confirms[cur.c++]));
  };
  /** The screen as it stands: above the list, the list (with rows made up to reach every word a cell can say), under the list; and what was said. */
  h.take = (what, extra) => {
    words.push(htmlWords(what + ': above the list', win.HEAD));
    for (const w of listWords(win.S, extra || [])) words.push({ what: what + ': ' + w.what, text: w.text });
    words.push(htmlWords(what + ': under the list', win.S.tail));
    h.said(what);
  };
  h.draw = (what, html) => words.push(htmlWords(what, html));
  h.say = (what, text) => words.push(textWords(what, text));
  /** A file the page hands the board exporter: its headings and the lines written under the sheet. (Its title is not compared: the file's name is English, and said so in the handbook.) */
  h.board = (what, b) => {
    for (const c of b.cols) words.push({ what: what + ': the heading of "' + c.key + '"', text: c.label });
    for (const x of b.xls.foot) words.push(textWords(what + ': a line under the sheet', x));
  };
  return h;
}

/** One visit made twice, in English and in Swahili, each on a book of its own; the two are held to differing by the tables alone. Answers the two visits and
    how many pieces the switch really changed. */
async function both(label, who, visit, opts = {}) {
  const run = async lang => {
    const db = (opts.db || mkdb)();
    const h = load(db, who, opts);
    h.win.S.lang = lang;
    await visit(h, db);
    await h.settle();
    h.said('at the end');
    return h;
  };
  try {
    const en = await run('en'), sw = await run('sw');
    assert.deepEqual(sw.refused, en.refused, label + ': the server gave the same reasons in both visits');
    const changed = oneLanguage(en.words, sw.words, label, { server: [...new Set(en.refused)], seen: SEEN });
    return { en, sw, changed };
  } catch (e) { BROKEN.push(label); throw e; }
}
const messages = h => h.toasts.map(x => x[0]);

/* ------------------------------------------------------------------ the earners ------------------------------------------------------------------ */

test('BONUS EARNERS, EVERY WEEK AND EVERY CARD: the bar, the counters, the notes, the amounts by role, a row\'s card before and after it is paid, the messages of a payment, the Excel', async () => {
  const r = await both('Bonus earners', ADMIN, async h => {
    const { win } = h;
    await h.door('pointsConfigSave', { what: 'ladder', role: '*', levels: LADDER });
    await h.door('pointsConfigSave', { what: 'ladder', role: 'MANAGER', levels: [{ level: 'BRONZE', min: 10, bonus: 7000 }] });     // a role with a ladder of its own
    await win.VIEWS.bonusearn();
    h.take('the last full week', [{ name: 'X', paidState: 'paid' }, { name: 'Y', paidState: 'part' }, { name: 'Z', paidState: '' }]);
    assert.ok(win.S.rows.length >= 2, 'there are earners to open');
    for (const row of win.S.rows) win.bonusRow_(row);
    h.said('each earner\'s card');
    win.bonusRow_(win.S.rows[0]);
    await win.bonusPay_(true);
    h.said('paying');
    await win.VIEWS.bonusearn();
    h.take('after the payment');
    assert.equal(win.S.rows[0].paidState, 'paid');
    win.bonusRow_(win.S.rows[0]);
    h.said('the card of a paid earner');
    await win.bonusPay_(false);
    h.said('taking it back');
    // the Excel of the week: its headings and the lines under the sheet
    await win.bonusExport_({});
    assert.deepEqual(J(h.exported), [['bonusX', 'xls']]);
    h.said('preparing the Excel');
    h.board('the weekly bonus Excel', win.BOARDS.bonusX);
    h.board('the Excel of a week that is not over', win.bonusBoard_({ ...win.S.bonus, current: true }));
    // the other weeks: the one that is running (a card there cannot be paid), an earlier one (as it was saved), one that has not begun
    win.S.args.weekOf = RUNNING;
    await win.VIEWS.bonusearn();
    h.take('the running week');
    win.bonusRow_({ name: 'X', role: 'GMO', place: '', accom: [{ role: 'GMO', name: 'X', amount: 1, paid: null }], points: null, total: 1, sales: null, collection: null, recovery: null });
    h.said('a card of the running week');
    win.S.args.weekOf = OLDER;
    await win.VIEWS.bonusearn();
    h.take('an earlier week');
    win.S.args.weekOf = AHEAD;
    await win.VIEWS.bonusearn();
    h.take('a week that has not begun');
    // a card whose points have no level's name, and one with nothing known of the person
    win.bonusRow_({ name: 'Y', role: '', place: '', accom: [], points: { role: 'GMO', name: 'Y', level: null, amount: 3000, paid: true }, total: 3000, sales: 91.26, collection: null, recovery: 80 });
    h.said('a card with points and no level');
  });
  assert.ok(r.changed >= 60, 'the switch really changed the screen: ' + r.changed + ' pieces');
  assert.deepEqual(messages(r.en).slice(0, 3), ['Marked paid.', 'Taken back.', 'Preparing the weekly bonus report\u2026']);
  assert.deepEqual(messages(r.sw).slice(0, 3), ['Imewekwa imelipwa.', 'Imebatilishwa.', 'Inatayarisha ripoti ya bonasi\u2026']);
});

test('BONUS EARNERS, WHAT CAN GO WRONG IS SAID IN THE LANGUAGE SHOWN: nobody earned, the file did not load, a payment refused whole or in part, a table that is not installed', async () => {
  const nobody = await both('Bonus earners, a week nobody earned', ADMIN, async h => {
    await h.win.VIEWS.bonusearn();
    h.take('nobody earned');
    await h.win.bonusExport_({});
  }, { db: () => mkdb({ settings: [], performance_records: [] }) });
  assert.deepEqual(messages(nobody.sw), ['Inatayarisha ripoti ya bonasi\u2026', 'Hakuna aliyepata bonasi wiki hiyo.']);

  const down = await both('Bonus earners, the file did not load', ADMIN, async h => {
    await h.win.VIEWS.bonusearn();
    h.answer = fn => (fn === 'bonusReport' ? new Error('Seva haikujibu. / The server did not answer.') : undefined);
    await h.win.bonusExport_({});
  });
  assert.deepEqual(messages(down.en).slice(-1), ['Did not load: Seva haikujibu. / The server did not answer.'], 'the server\'s reason is passed on as it came');
  assert.deepEqual(messages(down.sw).slice(-1), ['Haikupatikana: Seva haikujibu. / The server did not answer.']);

  /* The table that records an accommodation payment is not installed: the screen says so itself (from the file the server names), a card cannot be paid and says why,
     and a payment pressed anyway is refused by the server in ITS words, which the page passes on. */
  const noAccom = await both('Bonus earners, no accommodation payments table', ADMIN, async h => {
    const { win } = h;
    await h.door('pointsConfigSave', { what: 'ladder', role: '*', levels: LADDER });
    await win.VIEWS.bonusearn();
    h.take('no accommodation payments table');
    win.bonusRow_(win.S.rows[0]);
    h.said('a card that cannot be paid');
    await win.bonusPay_(true);
  }, { db: () => mkdb({}, { missingTables: ['accommodation_payouts'] }) });
  assert.equal(noAccom.en.refused.length, 1);
  assert.match(messages(noAccom.en).slice(-1)[0], /^NOT saved: Hali ya "imelipwa" bado hairekodiwi: .* \/ Whether a payout was marked paid is not recorded yet: /);
  assert.match(messages(noAccom.sw).slice(-1)[0], /^Haikuhifadhiwa: Hali ya "imelipwa" bado hairekodiwi: /);
  assert.ok(noAccom.en.win.HEAD.includes('>Whether a payout was marked paid is not recorded yet: the table is not in the database (db/RUN-ME-104-accommodation-payouts.sql). The benchmark and the week itself still read correctly.<'),
    'the note above the list is the page\'s own sentence, in English alone');
  assert.ok(noAccom.sw.win.HEAD.includes('>Hali ya &quot;imelipwa&quot; bado hairekodiwi: jedwali halijawekwa kwenye hifadhidata (db/RUN-ME-104-accommodation-payouts.sql). Kiwango na uhai wa wiki bado vinaonekana sahihi.<'),
    'and in Swahili alone after the switch');

  /* The points tables are not installed: the accommodation part of an earner is paid and the points part is refused, and the message says that only part was saved. */
  const noPoints = await both('Bonus earners, no points tables', ADMIN, async h => {
    const { win } = h;
    await h.door('pointsConfigSave', { what: 'ladder', role: '*', levels: LADDER });
    await win.VIEWS.bonusearn();
    h.take('no points tables');
    const row = win.S.rows.find(x => x.accom.length && x.points);
    assert.ok(row, 'an earner with both an accommodation and a points bonus');
    win.bonusRow_(row);
    h.said('a card that cannot be paid');
    await win.bonusPay_(true);
  }, { db: () => mkdb({}, { missingTables: ['points_payouts'] }) });
  assert.match(messages(noPoints.en).slice(-1)[0], /^Only part was saved: Majedwali ya pointi bado hayapo /);
  assert.match(messages(noPoints.sw).slice(-1)[0], /^Sehemu tu imehifadhiwa: Majedwali ya pointi bado hayapo /);
});

test('WHAT THE WEEK WAS MADE OF, EVERY STATE OF EVERY SOURCE; the notes about a week; what each role can earn with every chip', async () => {
  const d = (sources, more) => ({ callsKeptUntil: '2026-12-20', file: 'db/RUN-ME-123-points.sql', config: { weights: { followupPaid: 3 } },
    sources: { calls: { state: 'kept', keptRows: 3 }, performance: { state: 'ok' }, checklist: { state: 'ok' }, people: { state: 'ok' },
      followup: { state: 'ok', ready: true, verified: true, since: WEEK, paid: 'ok', file: 'db/RUN-ME-131-visit-checks.sql' }, ...sources }, ...more });
  const follow = o => ({ followup: { state: 'ok', ready: true, verified: true, since: WEEK, paid: 'ok', file: 'db/RUN-ME-131-visit-checks.sql', ...o } });
  const STATES = [
    d({}), d({ calls: { state: 'live' } }), d({ calls: { state: 'late' } }), d({ calls: { state: 'nopf' } }), d({ calls: { state: 'gone' } }), d({ calls: { state: 'live', tableReady: false } }),
    d({ calls: { state: 'record', at: '2026-12-14T01:05:00Z' } }, { pointsOpen: true }),
    d({ performance: { state: 'missing' }, checklist: { state: 'missing' }, followup: { state: 'missing' }, people: { state: 'missing' } }),
    d({ performance: { state: 'failed' }, checklist: { state: 'failed' }, followup: { state: 'failed' }, people: { state: 'failed' } }),
    d(follow({ ready: false })), d(follow({ since: null })), d(follow({ verified: false })), d(follow({ paid: 'gone' })), d(follow({ paid: 'failed' })),
  ];
  const AMOUNTS = [
    { role: 'GMO', accommodation: { amount: 50000, sales: 100, collection: 95, recovery: 110 }, half: false, own: false,
      levels: [{ level: 'BRONZE', min: 50, bonus: 5000, word: null }, { level: 'PREMIUM', min: 240, bonus: null, word: 'Legend' }] },
    { role: 'RECOVERY OFFICER', accommodation: null, half: true, own: false, levels: [{ level: 'BRONZE', min: 50, bonus: 2500, word: null }, { level: 'PREMIUM', min: 240, bonus: null, word: null }] },
    { role: 'MANAGER', accommodation: null, half: false, own: true, levels: [] },
  ];
  const r = await both('what the week was made of', ADMIN, async h => {
    const { win } = h;
    STATES.forEach((s, i) => win.ptSources_(s).forEach(x => h.say('the sources, state ' + (i + 1), x)));
    // the earners' own notes: each of the two tables that may not be there, and each thing the server may say of a week's percentages
    for (const [i, o] of [{ payoutsReady: false, accomNote: 'x', accomFile: 'db/RUN-ME-104-accommodation-payouts.sql', accomWeekState: 'saved' },
      { payoutsReady: false, pointsNote: 'x', file: 'db/RUN-ME-123-points.sql', accomWeekState: 'late' }].entries()) {
      win.bonusNotes_({ ...d({}), ...o }).forEach(x => h.say('the earners\' notes, state ' + (i + 1), x));
    }
    h.draw('what each role can earn', win.bonusTable_(AMOUNTS));
    h.draw('what each role can earn, with an early minimum set', win.bonusTable_([{ ...AMOUNTS[0], accommodation: { ...AMOUNTS[0].accommodation, early: 80 } }]));
    // the role sorter of the three lists, with a row whose role nobody knows
    h.draw('the role sorter', win.bonusRoleBox_([{ role: 'GMO' }, { role: '' }, { role: 'GMO' }]));
  });
  assert.ok(r.changed >= 30, 'the switch really changed the lines: ' + r.changed);
  // an answer from before the facts were sent carries the server's note alone: it is drawn as it comes, and nothing is ever left unsaid
  const { win } = load(mkdb(), ADMIN);
  assert.deepEqual([win.bonusAccomTableNote_(null, 'A / B'), win.bonusPointsTableNote_(undefined, 'C / D'), win.bonusWeekNote_(null, 'E / F'), win.bonusWeekNote_(undefined, null)], ['A / B', 'C / D', 'E / F', '']);
  assert.equal(win.bonusNoTableNote_({}), '');
});

/* ------------------------------------------------------------------ the points report ------------------------------------------------------------------ */

const POINT_CELLS = [{ status: 'below' }, { status: 'locked' }, { status: 'unmeasured' }, { status: 'blacklisted' }, { status: 'ok', paid: { at: 'x' } }, { blacklisted: true, level: 'GOLD' }];
const CARD = { name: 'X', role: 'MANAGER', teams: 'KONGOWE', facts: {}, parts: {}, total: 10, ladder: '*', level: null, amount: null, word: null, locked: [], next: null, status: 'below', blacklisted: false, paid: null, weak: 0 };
const WHEN = { at: '2026-12-15T08:30:00Z', by: 'THE ADMIN' };
/* Every way a row's card can read (the server sends such rows; these are made up so that each sentence is reached whatever the book holds). */
const CARDS = [
  { facts: { calls: 12, dials: 30, talkSecs: 600, perf: { sales: 90, collection: 80, recovery: null }, onTime: 3, late: 1, followup: 4, followupPaid: 2, followupWaiting: 1 },
    parts: { calls: 12, performance: 230, checklist: 14, followup: 40 }, weak: 2, total: 296, level: 'GOLD', amount: 12000, status: 'ok', ladder: 'GMO',
    next: { level: 'TITANIUM', min: 300, gap: 4, need: { source: 'checklist', min: 20 } } },
  { ladder: '*half', level: 'SILVER', amount: 4500, status: 'locked', locked: [{ level: 'GOLD', need: { source: 'followup', min: 30 } }, { level: 'TITANIUM', need: { source: 'calls', min: 5 } },
    { level: 'PREMIUM', need: { source: 'performance', min: 9 } }, { level: 'BRONZE' }], next: { level: 'GOLD', min: 150, gap: 5, need: null } },
  { ladder: null, status: 'noladder', total: null, facts: { calls: null, onTime: null, late: 2 } },
  { status: 'unmeasured', total: null },
  { status: 'below', next: { level: 'BRONZE', min: 50, gap: 40, need: null } },
  { status: 'a state the page does not know', next: { level: 'BRONZE', min: 50, gap: 40, need: { source: 'a source the page does not know', min: 1 } } },
  { blacklisted: true, blacklistNote: 'away for the week', status: 'blacklisted', level: 'GOLD', amount: 12000, next: { level: 'TITANIUM', min: 200, gap: 1, need: null } },
  { blacklisted: true, status: 'blacklisted' },
  { level: 'PREMIUM', word: 'Legend', status: 'ok', paid: { ...WHEN, level: 'PREMIUM', points: 242, word: 'Legend' } },
  { level: 'GOLD', amount: 12000, status: 'ok', paid: { ...WHEN, by: null, level: 'SILVER', points: null, amount: 9000 } },
].map(o => ({ ...CARD, ...o }));

test('THE POINTS REPORT WITH NO LADDER, THEN WITH ONE: the bar, the counters, the notes, the pilot, every row\'s card, a payment and its taking back, the three cards under the list', async () => {
  const r = await both('the Points report', ADMIN, async h => {
    const { win } = h;
    win.S.view = 'pointsrep';
    await win.VIEWS.pointsrep();
    h.take('with no ladder', POINT_CELLS);
    for (const row of win.S.rows) win.ptRow_(row);
    h.said('each card, with no ladder');
    await h.door('pointsConfigSave', { what: 'ladder', role: '*', levels: LADDER });
    await h.door('pointsConfigSave', { what: 'ladder', role: 'MANAGER', levels: [{ level: 'BRONZE', min: 10, bonus: 7000 }] });
    await h.door('pointsConfigSave', { what: 'blacklist', list: 'OFFICER TWO | away for the week' });
    await h.door('pointsConfigSave', { what: 'weights', weights: { calls: 2, performance: 1, perfCap: 150, checklist: 4, checklistLate: 2, followup: 10, followupPaid: 3 } });
    await win.VIEWS.pointsrep();
    h.take('with a ladder', POINT_CELLS);
    for (const row of win.S.rows) win.ptRow_(row);
    h.said('each card, with a ladder');
    // a payment, the card of the person paid, and taking it back
    const who = () => win.S.rows.find(x => x.level && !x.blacklisted && x.level !== 'PREMIUM');
    assert.ok(who(), 'somebody with a level to pay');
    win.S.ptOpen = who();
    win.ptPay_(true);
    await h.settle();
    h.said('paying');
    await win.VIEWS.pointsrep();
    h.take('after the payment', POINT_CELLS);
    const paid = win.S.rows.find(x => x.paid);
    assert.ok(paid, 'the payment is on the row');
    win.ptRow_(paid);
    h.said('the card of a person paid');
    win.S.ptOpen = paid;
    win.ptPay_(false);
    await h.settle();
    h.said('taking it back');
    // every way a card can read, on a finished week, on the running one, and with the points tables not installed
    await win.VIEWS.pointsrep();
    const d = win.S.pts;
    for (const c of CARDS) win.ptRow_(c);
    h.said('every card');
    win.S.pts = { ...d, current: true };
    win.ptRow_(CARDS[0]);
    h.said('a card of the running week');
    win.S.pts = { ...d, payoutsReady: false };
    win.ptRow_(CARDS[0]);
    h.said('a card with no points tables');
    win.S.pts = d;
    // the other weeks
    for (const w of [RUNNING, OLDER, AHEAD]) { win.S.args.weekOf = w; await win.VIEWS.pointsrep(); h.take('the week of ' + w, POINT_CELLS); }
  }, { db: () => mkdb({}, { missingTables: ['bonus_weeks'] }) });      // the levels are set step by step here, so the Monday lock is left out (it has its own visit below)
  assert.ok(r.changed >= 150, 'the switch really changed the screen: ' + r.changed + ' pieces');
  assert.deepEqual(messages(r.en), ['Marked paid.', 'Taken back.']);
  assert.deepEqual(messages(r.sw), ['Imewekwa imelipwa.', 'Imebatilishwa.']);
});

test('THE POINTS REPORT\'S BAR AND PILOT IN EVERY STATE, and the three admin cards when a row cannot be read, for a role with a ladder of its own, one without, and an office role', async () => {
  const dist = { count: 5, min: 0, median: 150, average: 132.4, max: 242 };
  const r = await both('the Points report, every state of the bar, the pilot and the cards', ADMIN, async h => {
    const { win } = h;
    win.S.view = 'pointsrep';
    await h.door('pointsConfigSave', { what: 'ladder', role: '*', levels: LADDER });
    await h.door('pointsConfigSave', { what: 'ladder', role: 'GMO', levels: [{ level: 'BRONZE', min: 10, bonus: 7000 }] });
    await h.door('pointsConfigSave', { what: 'blacklist', list: 'OFFICER TWO | away for the week\nOFFICER ONE' });
    await h.door('pointsConfigSave', { what: 'weights', weights: { calls: 2, performance: 1, perfCap: 150, checklist: 4, checklistLate: 2, followup: 10, followupPaid: 3 } });
    await win.VIEWS.pointsrep();
    const d = win.S.pts;
    // the bar: a finished week whose calls are read live has the button that keeps them
    h.draw('the bar of a finished week read live', win.ptBar_({ ...d, sources: { calls: { state: 'live', tableReady: true } } }));
    // the pilot: a suggestion the admin can use, the same for a person who cannot, the cost of the ladder with and without PREMIUM and a held-back level
    // (the server files the people whose role nobody knows under "(none)": the page says it in the words of the role sorter)
    const pilot = (o, cost) => win.ptPilot_({ ...d, distribution: { ALL: dist, GMO: dist, '(none)': dist }, ...o, kpis: { ...d.kpis, cost } });
    const SUGGEST = [{ level: 'BRONZE', min: 60 }, { level: 'SILVER', min: 80 }];
    h.draw('the pilot with a suggestion', pilot({ suggest: SUGGEST }, { amount: 29000, people: 3, premium: 1, locked: 1 }));
    h.holds = ['pointsrep'];
    h.draw('the pilot of a person who may not change settings', pilot({ suggest: SUGGEST }, { amount: 29000, people: 3, premium: 0, locked: 0 }));
    h.holds = null;
    h.draw('the pilot with no suggestion and no ladder', pilot({ suggest: null, config: { ...d.config, ladders: {} } }, {}));
    // the three finished weeks side by side: the button pressed for real, then the two states this book cannot reach (nobody, and a week whose calls are gone)
    const box = h.box('ptAvg3');
    win.ptAvg3_({});
    h.draw('the averages while they are worked out', box.innerHTML);
    await h.settle();
    h.draw('the averages', box.innerHTML);
    h.draw('the averages with nobody', win.ptAvg3Html_({ weeks: [], rows: [] }));
    h.draw('the averages with a week whose calls are gone', win.ptAvg3Html_({ weeks: [{ weekOf: '2026-12-07', calls: 'gone' }, { weekOf: '2026-12-14', calls: 'kept' }],
      rows: [{ role: 'ALL', byWeek: [{ people: 3, average: 12.5 }, null], average: 12.5 }, { role: '', byWeek: [null, { people: 1, average: 2 }], average: null }] }));
    assert.equal(win.ptPilot_({ ...d, distribution: {} }), '', 'nobody measured: no pilot card');
    const noRole = pilot({ suggest: null }, {});
    assert.ok(noRole.includes('<td>' + (win.S.lang === 'sw' ? '(wadhifa haujulikani)' : '(role not known)') + '</td>') && !noRole.includes('(none)'), 'the people with no role are named in the language shown, never by the server\'s own key');
    // the three cards: as saved; with each row unreadable; with the role box on a role that has its own ladder, one that has none, an office role
    h.draw('the cards as saved', win.ptTail_(d));
    h.draw('the cards when no row can be read', win.ptTail_({ ...d, config: { ...d.config, source: { weights: 'invalid', ladders: 'invalid', blacklist: 'invalid' } } }));
    h.draw('the cards with nothing saved', win.ptTail_({ ...d, config: { ...d.config, ladders: {}, blacklist: [], source: { weights: 'none', ladders: 'none', blacklist: 'none' } } }));
    // the role picker of the weights card: general, a role with its own weights, roles on their starting values, and the row that cannot be read
    const own = { ...d, config: { ...d.config, roleWeights: { GMO: d.config.roleStarts.GMO }, source: { ...d.config.source, roleWeights: 'saved' } } };
    for (const role of ['*', 'GMO', 'CREDIT ANALYST', 'EXPECTED OFFICER']) { win.S.ptWRole = role; h.draw('the weights card of ' + role, win.ptWeightsCard_(own)); }
    win.S.ptWRole = 'GMO';
    h.draw('the weights card when the role weights row cannot be read', win.ptWeightsCard_({ ...own, config: { ...own.config, source: { ...own.config.source, roleWeights: 'invalid' } } }));
    win.S.ptWRole = '';
    // a person counted by the early sheet alone: the drawer names that measure and no other
    const one = win.S.rows.find(x => x.level) || win.S.rows[0];
    win.ptRow_({ ...one, counts: ['early'], facts: { ...one.facts, perf: { sales: 80, collection: 90, recovery: 70, early: 95 } } });
    h.said('the drawer of an early collection officer');
    for (const role of ['GMO', 'OPM', 'RECOVERY OFFICER']) { win.S.ptRole = role; h.draw('the ladder card of ' + role, win.ptLadderCard_(d)); }
    win.S.ptRole = '*';
    assert.ok(d.amounts.some(a => a.role === 'RECOVERY OFFICER' && a.half), 'an office role is on the general ladder at half the money');
    h.holds = ['pointsrep'];
    assert.equal(win.ptTail_(d), '', 'a person who may not change settings has no cards');
  });
  assert.ok(r.changed >= 100, 'the switch really changed the drawings: ' + r.changed + ' pieces');
});

test('EVERY SAVE, CLEAR AND QUESTION OF THE POINTS REPORT, and every refusal: said in the language shown, with the server\'s own reason passed on as it came', async () => {
  const fill = h => {
    for (const [k, v] of [['calls', '2'], ['performance', '1'], ['perfCap', '120'], ['checklist', '5'], ['checklistLate', '2'], ['followup', '10'], ['followupPaid', '3']]) h.box('ptW_' + k, v);
    for (const L of ['BRONZE', 'SILVER', 'GOLD', 'TITANIUM', 'PREMIUM']) for (const f of ['min', 'bonus', 'word', 'src', 'nmin']) h.box('ptL_' + L + '_' + f, L === 'BRONZE' && f === 'min' ? '50' : L === 'BRONZE' && f === 'bonus' ? '5000' : '');
    h.box('ptBlackText', 'OFFICER TWO | away for the week');
    h.box('ptLadderCard', '');
  };
  const saved = await both('the Points report, saving', ADMIN, async h => {
    const { win } = h;
    win.S.view = 'pointsrep';
    await win.VIEWS.pointsrep();
    win.S.ptWRole = '*';
    fill(h);
    const press = async (what, run) => { run(); await h.settle(); h.said(what); };
    await press('the weights saved', () => win.ptWeightsSave_());
    await press('the weights put back', () => win.ptWeightsClear_());
    await press('the general ladder saved', () => win.ptLadderSave_());
    win.S.ptRole = 'GMO';
    await press('a role\'s ladder saved', () => win.ptLadderSave_());
    await press('a role\'s ladder taken off', () => win.ptLadderClear_());
    win.S.ptRole = '*';
    await press('the general ladder taken off', () => win.ptLadderClear_());
    await press('the blacklist saved', () => win.ptBlackSave_());
    await press('the blacklist emptied', () => win.ptBlackClear_());
    // a row that cannot be read asks before it is written over; No sends nothing
    win.S.pts.config.source = { weights: 'invalid', ladders: 'invalid', blacklist: 'invalid' };
    const before = h.calls.length;
    h.agree = false;
    await press('a question answered No', () => { win.ptWeightsSave_(); win.ptLadderSave_(); win.ptBlackSave_(); win.ptBlackClear_(); win.ptWeightsClear_(); win.ptLadderClear_(); });
    assert.equal(h.calls.length, before, 'No: nothing was sent');
    h.agree = true;
    // the calls of a finished week kept, and the suggestion used for the general ladder and for a role's
    await press('the calls kept', () => win.ptKeep_());
    win.S.pts.suggest = [{ level: 'BRONZE', min: 60 }, { level: 'SILVER', min: 80 }];
    await press('the suggestion used', () => win.ptUseSuggestion_());
    win.S.ptRole = 'GMO';
    await press('the suggestion used for a role', () => win.ptUseSuggestion_());
    // the weights of one role, saved and put back
    win.S.ptWRole = 'GMO';
    for (const [k, v] of [['calls', '2'], ['sales', '1'], ['collection', '1'], ['recovery', '1'], ['early', '0'], ['perfCap', '150'], ['checklist', '4'], ['checklistLate', '2'], ['followup', '10'], ['followupPaid', '0']]) h.box('ptR_' + k, v);
    await press('a role\'s weights saved', () => win.ptWeightsSave_());
    await press('a role\'s weights put back', () => win.ptWeightsClear_());
  });
  assert.deepEqual(messages(saved.en), ['Saved: the weights.', 'Saved: the starting weights.', 'Saved: the general ladder.', 'Saved: the GMO ladder.', 'Saved: the ladder is off.', 'Saved: the ladder is off.',
    'Saved: the blacklist.', 'Saved: the blacklist is empty.', 'Calls kept: 3 officers.',
    'The starting points are filled into the general ladder: add the bonus, then save.', 'The starting points are filled into the GMO ladder: add the bonus, then save.',
    'Saved: the weights of GMO.', 'Saved: the weights of GMO.']);
  assert.deepEqual(messages(saved.sw), ['Imehifadhiwa: uzito.', 'Imehifadhiwa: uzito wa kuanzia.', 'Imehifadhiwa: ngazi ya wote.', 'Imehifadhiwa: ngazi ya GMO.', 'Imehifadhiwa: ngazi imeondolewa.', 'Imehifadhiwa: ngazi imeondolewa.',
    'Imehifadhiwa: orodha ya waliozuiwa.', 'Imehifadhiwa: orodha imefutwa.', 'Simu zimehifadhiwa: 3 maafisa.',
    'Pointi za kuanzia zimejazwa kwenye ngazi ya wote: ongeza bonasi kisha uhifadhi.', 'Pointi za kuanzia zimejazwa kwenye ngazi ya GMO: ongeza bonasi kisha uhifadhi.',
    'Imehifadhiwa: uzito wa GMO.', 'Imehifadhiwa: uzito wa GMO.']);
  assert.deepEqual(saved.en.confirms, ['Put every weight back to its starting value?', 'Take off the GMO ladder? Nobody is given a level by it any more.', 'Take off the general ladder? Nobody is given a level by it any more.',
    'Empty the whole blacklist?', 'This row cannot be read. Saving starts it afresh and writes over what is there. Go on?', 'This row cannot be read. Saving starts it afresh and writes over what is there. Go on?',
    'This row cannot be read. Saving starts it afresh and writes over what is there. Go on?', 'Empty the whole blacklist?', 'Put every weight back to its starting value?', 'Take off the general ladder? Nobody is given a level by it any more.',
    'Put the weights of GMO back to their starting values?']);
  assert.equal(saved.sw.confirms[4], 'Safu hii haisomeki. Kuianza upya kutafuta kilichopo. Endelea?');

  /* EVERY ACTION REFUSED BY THE SERVER, each with a reason of its own. */
  const refused = await both('the Points report, every action refused', ADMIN, async h => {
    const { win } = h;
    win.S.view = 'pointsrep';
    await win.VIEWS.pointsrep();
    win.S.ptWRole = '*';
    fill(h);
    win.S.ptOpen = { role: 'GMO', name: 'FIRST GMO' };
    let n = 0;
    h.answer = fn => (fn === 'pointsReport' ? undefined : new Error('Sababu ya ' + (++n) + '. / Reason ' + n + '.'));
    for (const run of [() => win.ptWeightsSave_(), () => win.ptWeightsClear_(), () => win.ptLadderSave_(), () => win.ptLadderClear_(), () => win.ptBlackSave_(), () => win.ptBlackClear_(), () => win.ptPay_(true), () => win.ptKeep_()]) {
      run();
      await h.settle();
    }
  });
  assert.deepEqual(messages(refused.en), [1, 2, 3, 4, 5, 6, 7].map(n => 'NOT saved: Sababu ya ' + n + '. / Reason ' + n + '.').concat('NOT kept: Sababu ya 8. / Reason 8.'));
  assert.deepEqual(messages(refused.sw), [1, 2, 3, 4, 5, 6, 7].map(n => 'Haikuhifadhiwa: Sababu ya ' + n + '. / Reason ' + n + '.').concat('Hazikuhifadhiwa: Sababu ya 8. / Reason 8.'));
  assert.ok(refused.en.toasts.every(x => x[1] === true), 'each in red');

  /* THE POINTS TABLES NOT INSTALLED: the screen says so itself, nothing can be kept, and a payment pressed anyway is refused in the server's own words. */
  const none = await both('the Points report, no points tables', ADMIN, async h => {
    const { win } = h;
    win.S.view = 'pointsrep';
    await h.door('pointsConfigSave', { what: 'ladder', role: '*', levels: LADDER.slice(0, 4) });       // no PREMIUM level: the cost is a sum of money alone
    await win.VIEWS.pointsrep();
    h.take('no points tables', POINT_CELLS);
    const row = win.S.rows.find(x => x.level);
    win.ptRow_(row);
    h.said('a card that cannot be paid');
    win.S.ptOpen = row;
    win.ptPay_(true);
    await h.settle();
  }, { db: () => mkdb({}, { missingTables: ['points_payouts', 'points_call_weeks'] }) });
  assert.match(messages(none.en)[0], /^NOT saved: Majedwali ya pointi bado hayapo \(db\/RUN-ME-123-points\.sql\): .* \/ The points tables are not in the database yet /);
  assert.ok(none.en.win.HEAD.includes('<div class="note bad">\u26a0 The points tables are not in the database yet (db/RUN-ME-123-points.sql): the points are worked out live, but nothing is kept and nothing can be marked paid.</div>'));
  assert.ok(none.sw.win.HEAD.includes('<div class="note bad">\u26a0 Majedwali ya pointi bado hayapo (db/RUN-ME-123-points.sql): pointi zinahesabiwa moja kwa moja lakini hakuna kinachohifadhiwa wala kuwekwa &quot;imelipwa&quot;.</div>'));
});

/* ------------------------------------------------------------------ accommodation ------------------------------------------------------------------ */

const ACCOM_CELLS = [{ name: 'A', met: true, paid: true }, { name: 'B', met: false, paid: false }, { name: 'C', met: null, paid: false }];

test('A LEADER\'S OWN ACCOMMODATION TAB IN EVERY STATE: met, not met, not measured, withheld by the paperwork, a week that could not be worked out; and the two lines of a person who is not enrolled', async () => {
  let changed = 0;
  for (const [what, who, opts] of [['met', GMO], ['met by a manager', MANAGER], ['not met', MANAGER2], ['not measured', GMO, { db: () => mkdb({ performance_records: [] }) }],
    ['a role that is never enrolled', HR], ['a role with no benchmark', OPM]]) {
    changed += (await both('a leader\'s own Accommodation tab, ' + what, who, async h => { await h.win.VIEWS.accom(); h.take(what); }, { holds: ['accom'], ...opts })).changed;
  }
  // withheld by the leadership paperwork once its grace has ended (a leader who began on 15 Dec, read on 5 Jan)
  const seed = {
    settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: JSON.stringify({ GMO: { sales: 100, collection: 95, recovery: 110, amount: 50000 } }) }, ACCOM_FINAL],
    team_holders: [{ team: 'KONGOWE', role: 'gmo', name: 'FIRST GMO', from_date: '2026-12-15', to_date: '9999-12-31' }],
    performance_records: ['KONGOWE', 'MBEZI'].flatMap(t => line(t, 110, 100, 120, AHEAD, '2027-01-04T07:00:00.000Z')),
  };
  const held = await both('a leader\'s own Accommodation tab, withheld', GMO, async h => { await h.win.VIEWS.accom(); h.take('withheld'); }, { holds: ['accom'], now: LATER, db: () => mkdb(seed) });
  assert.ok(held.en.win.HEAD.includes('Accommodation is withheld: the appointment letter and the training confirmation are not both in on Hope Admin (the grace ended 2026-12-28).'), 'the withheld week is really the one drawn');
  // the same week LOCKED: withheld says it was so when it was locked, and a leader who is not in the locked week is told so (handbook Part 352, addendum 2)
  const lockedHeld = await both('a leader\'s own Accommodation tab, a locked week withheld', GMO, async (h, db) => { await lockDueWeeks(db, LATER); await h.win.VIEWS.accom(); h.take('locked and withheld'); }, { holds: ['accom'], now: LATER, db: () => mkdb(seed) });
  assert.ok(lockedHeld.en.win.HEAD.includes('were not both in when this week was locked.'), 'the locked week is really the one drawn');
  const STRANGER = { code: 'ST', name: 'SOMEBODY NEW', role: 'MANAGER', teams: null, tabs: ['accom'] };
  const outside = await both('a leader\'s own Accommodation tab, not in the locked week', STRANGER, async (h, db) => { await lockDueWeeks(db, NOW); await h.win.VIEWS.accom(); h.take('not in the locked week'); }, { holds: ['accom'], db: () => mkdb({ settings: [BENCH, ACCOM_FINAL] }) });
  assert.ok(outside.en.win.HEAD.includes('This week is locked and you are not on its list.'), 'a person outside the locked week is told so, never worked out live');
  // what no book of this file reaches: a withheld week with no day known, and each thing the server may say of the week
  const rest = await both('a leader\'s card, the remaining states', GMO, async h => {
    const { win } = h;
    h.draw('withheld, no day known', win.accomBlockedNote_({ state: 'blocked', deadline: null }));
    for (const state of ['late', 'saved']) h.draw('the card of a week ' + state, win.accomCardBody_({ bench: { sales: 100, collection: 95, recovery: 110, amount: 50000 }, met: null, per: {}, weekState: state, sales: null, collection: null, recovery: null, teams: ['KONGOWE'] }));
    h.draw('the card of a role with an early minimum', win.accomCardBody_({ bench: { sales: 100, early: 80, collection: 95, recovery: 110, amount: 50000 }, met: true, per: { sales: true, early: true, collection: true, recovery: true }, sales: 101, early: 85, collection: 96, recovery: 112, teams: ['KONGOWE'] }));
  });
  assert.ok(changed + held.changed + rest.changed >= 40, 'the switch really changed the cards');
});

test('THE SUPERVISING VIEW IN EVERY STATE: the head, each role\'s benchmark, the list, the card a row opens (paid or not), nobody enrolled, a row that cannot be read, a week withheld, both notes of the server', async () => {
  const r = await both('the supervising view of Accommodation', ADMIN, async h => {
    const { win } = h;
    await win.VIEWS.accom();
    h.take('everybody\'s week', ACCOM_CELLS);
    for (const row of win.S.rows) win.ONROW(row);
    h.said('each leader\'s card');
    // the same list as the server may send it: a leader paid, one withheld, the "paid" table not installed, and each thing it may say of the week
    const rep = await h.door('accommodationReport', {}), bench = await h.door('accommodationBenchGet', {}), mine = win.S.accomMine;
    const rows = J(rep.rows);
    rows[0] = { ...rows[0], paid: true, paidAt: '2026-12-15T06:00:00Z', paidBy: 'THE ADMIN' };
    rows[1] = { ...rows[1], met: false, onboarding: { state: 'blocked', deadline: '2026-12-28' } };
    for (const state of ['saved', 'late']) {
      win.accomWatchDraw_(mine, { ...rep, rows, weekState: state, payoutsReady: false, payoutsFile: 'db/RUN-ME-104-accommodation-payouts.sql' }, bench);
      h.take('a week ' + state, ACCOM_CELLS);
      for (const row of win.S.rows) win.ONROW(row);
      h.said('each leader\'s card, a week ' + state);
    }
    win.accomWatchDraw_({ role: 'OPM' }, { ...rep, rows: [] }, { ...bench, bench: {}, source: 'invalid' });
    h.take('nobody enrolled, the benchmarks unreadable');
  });
  assert.ok(r.changed >= 80, 'the switch really changed the view: ' + r.changed + ' pieces');
});

test('FINANCE\'S ACCOMMODATION LIST IN EVERY STATE: every week, every row\'s card, a payment and its taking back, the benchmark card (enrolled, not enrolled, unreadable), its save, its removal and every refusal', async () => {
  const boxes = (h, o) => { for (const [k, v] of Object.entries({ accomBenchRole: 'OPM', accomBenchSales: '90', accomBenchCollection: '90', accomBenchRecovery: '100', accomBenchAmount: '30000', ...o })) h.box(k, v); };
  const r = await both('Finance\'s Accommodation list', ADMIN, async h => {
    const { win } = h;
    win.S.view = 'accomrep';
    await win.VIEWS.accomrep();
    h.take('the last full week', ACCOM_CELLS);
    for (const row of win.S.rows) win.accomRepRow_(row);
    h.said('each row\'s card');
    const first = () => win.S.rows.find(x => x.met === true);
    win.accomMarkPaid_(first(), true);
    await h.settle();
    h.said('paying');
    await win.VIEWS.accomrep();
    h.take('after the payment', ACCOM_CELLS);
    assert.equal(first().paid, true);
    win.accomRepRow_(first());
    h.said('the card of a leader paid');
    win.accomMarkPaid_(first(), false);
    await h.settle();
    h.said('taking it back');
    // the benchmark card: a role that is enrolled, one that is not, the save that enrols it, the question and the message of its removal
    await win.VIEWS.accomrep();
    boxes(h);
    win.accomBenchChange_({ target: { id: 'accomBenchRole', value: 'OPM' } });
    h.draw('the benchmark card of a role that is not enrolled', win.S.tail);
    win.accomBenchSave_();
    await h.settle();
    h.said('a benchmark saved');
    h.draw('the benchmark card after the save', win.S.tail);
    win.accomBenchClear_();
    await h.settle();
    h.said('a benchmark removed');
    h.agree = false;
    const before = h.calls.length;
    win.accomBenchClear_();
    await h.settle();
    h.said('the question answered No');
    assert.equal(h.calls.length, before, 'No: nothing was sent');
    h.agree = true;
    // a role with no column on Teams & Staff says how its people are judged (Part 367)
    win.accomBenchChange_({ target: { id: 'accomBenchRole', value: 'FIELD OFFICER' } });
    h.draw('the benchmark card of a role judged by its people\'s phones', win.S.tail);
    win.accomBenchChange_({ target: { id: 'accomBenchRole', value: 'OPM' } });
    h.draw('the benchmark card when the row cannot be read', win.accomBenchPanel_({ ...win.S.accomBench, source: 'invalid' }));
    // the other weeks: the running one (its card cannot be paid), an earlier one (as it was saved), one that has not begun
    win.S.args.weekOf = RUNNING;
    await win.VIEWS.accomrep();
    h.take('the running week', ACCOM_CELLS);
    win.accomRepRow_({ name: 'X', role: 'GMO', teams: '', sales: null, collection: 91.2, recovery: 80, per: { sales: null, collection: true, recovery: false }, met: null, amount: 50000, paid: false });
    h.said('a card of the running week');
    win.S.args.weekOf = OLDER;
    await win.VIEWS.accomrep();
    h.take('an earlier week', ACCOM_CELLS);
    win.S.args.weekOf = AHEAD;
    await win.VIEWS.accomrep();
    h.take('a week that has not begun', ACCOM_CELLS);
    // a person who may not change settings has no card under the list
    h.holds = ['accomrep'];
    win.S.args.weekOf = WEEK;
    await win.VIEWS.accomrep();
    h.take('for a person who may not change settings', ACCOM_CELLS);
    // a card with nothing known of the person's teams, withheld
    win.accomRepRow_({ name: 'Y', role: 'GMO', teams: null, sales: 100, collection: 100, recovery: 120, per: { sales: true, collection: true, recovery: true }, met: false, amount: 50000, paid: false, onboarding: { state: 'blocked', deadline: null } });
    h.said('a card of a week withheld');
  });
  assert.ok(r.changed >= 120, 'the switch really changed the screen: ' + r.changed + ' pieces');
  assert.deepEqual(messages(r.en), ['Marked paid.', 'Taken back.', 'Saved: OPM.', 'OPM: removed.']);
  assert.deepEqual(messages(r.sw), ['Imewekwa imelipwa.', 'Imebatilishwa.', 'Imehifadhiwa: OPM.', 'OPM: ameondolewa.']);
  assert.deepEqual([r.en.confirms[0], r.sw.confirms[0]], ['Remove OPM from accommodation? They are not enrolled again until a new benchmark is set.', 'Ondoa OPM kwenye malazi? Hataandikishwa tena hadi kiwango kipya kiwekwe.']);

  /* EVERY ACTION REFUSED BY THE SERVER, each with a reason of its own. */
  const refused = await both('Finance\'s Accommodation list, every action refused', ADMIN, async h => {
    const { win } = h;
    win.S.view = 'accomrep';
    await win.VIEWS.accomrep();
    boxes(h, { accomBenchRole: 'GMO' });
    let n = 0;
    h.answer = fn => (fn === 'accommodationReport' || fn === 'accommodationBenchGet' ? undefined : new Error('Sababu ya ' + (++n) + '. / Reason ' + n + '.'));
    for (const run of [() => win.accomMarkPaid_(win.S.rows[0], true), () => win.accomBenchSave_(), () => win.accomBenchClear_()]) { run(); await h.settle(); }
  });
  assert.deepEqual(messages(refused.en), ['NOT saved: Sababu ya 1. / Reason 1.', 'NOT saved: Sababu ya 2. / Reason 2.', 'NOT removed: Sababu ya 3. / Reason 3.']);
  assert.deepEqual(messages(refused.sw), ['Haikuhifadhiwa: Sababu ya 1. / Reason 1.', 'Haikuhifadhiwa: Sababu ya 2. / Reason 2.', 'Haikuondolewa: Sababu ya 3. / Reason 3.']);
  assert.ok(refused.en.toasts.every(x => x[1] === true), 'each in red');

  /* THE TABLE THAT RECORDS A PAYMENT NOT INSTALLED: the list says so itself above the list and on a row's card, and a payment pressed anyway is refused in the server's own words. */
  const none = await both('Finance\'s Accommodation list, no payments table', ADMIN, async h => {
    const { win } = h;
    win.S.view = 'accomrep';
    await win.VIEWS.accomrep();
    h.take('no payments table', ACCOM_CELLS);
    win.accomRepRow_(win.S.rows[0]);
    h.said('a card that cannot be paid');
    win.accomMarkPaid_(win.S.rows[0], true);
    await h.settle();
  }, { db: () => mkdb({}, { missingTables: ['accommodation_payouts'] }) });
  assert.match(messages(none.en)[0], /^NOT saved: Hali ya "imelipwa" bado hairekodiwi: /);
  assert.ok(none.sw.drawers[0].includes('<div class="note bad" style="margin-top:8px">Hali ya &quot;imelipwa&quot; bado hairekodiwi: jedwali halijawekwa kwenye hifadhidata (db/RUN-ME-104-accommodation-payouts.sql). Kiwango na uhai wa wiki bado vinaonekana sahihi.</div>'));
});

/* ------------------------------------------------------------------ the Monday lock ------------------------------------------------------------------ */

test('THE MONDAY LOCK IN EVERY STATE (handbook Part 352): the chip on the week bar of the three screens, the line on a locked week, "Lock again", its question and what it answers', async () => {
  const LOCKS = [{ state: 'locked', at: '2026-12-14T06:00:00.000Z', by: 'auto' }, { state: 'locked', at: '2026-12-14T06:00:00.000Z', by: 'THE ADMIN' },
    { state: 'waiting' }, { state: 'due' }, { state: 'unready', file: 'db/RUN-ME-138-bonus-week-lock.sql' }];
  const r = await both('the Monday lock', ADMIN, async h => {
    const { win } = h;
    for (const lock of LOCKS) {
      h.answer = (fn, args, real) => (/Report$/.test(fn) ? real().then(d => ({ ...d, lock })) : undefined);
      for (const view of ['bonusearn', 'pointsrep', 'accomrep']) { win.S.view = view; await win.VIEWS[view](); h.take(view + ' when the week is ' + lock.state + ' ' + (lock.by || '')); }
    }
    // a week older than the two that are locked: judged by today's levels and benchmarks, and said so
    h.answer = (fn, args, real) => (/Report$/.test(fn) ? real().then(d => ({ ...d, lock: { state: 'open' } })) : undefined);
    for (const view of ['bonusearn', 'pointsrep', 'accomrep']) { win.S.view = view; win.S.args.weekOf = OLDER; await win.VIEWS[view](); h.take(view + ' for an earlier week that is not locked'); }
    win.S.args.weekOf = '';
    h.answer = null;
    const button = { disabled: false, getAttribute: () => WEEK };
    h.agree = false;
    win.bonusLockAgain_(button);                                   // the question asked, and "no" answered
    h.agree = true;
    win.bonusLockAgain_(button);
    await h.settle();
    h.said('locking again');
    h.answer = fn => (fn === 'bonusLockAgain' ? new Error('Ni wiki iliyopita tu inayoweza kufungwa upya. / Only last week can be locked again.') : undefined);
    win.bonusLockAgain_(button);
    await h.settle();
    h.said('a refusal');
  }, { db: () => mkdb({ settings: [BENCH, ACCOM_FINAL] }) });
  assert.ok(r.changed >= 30, 'the switch really changed the screen: ' + r.changed + ' pieces');
  assert.deepEqual(messages(r.en).slice(0, 1), ['Locked again.']);
  assert.deepEqual(messages(r.sw).slice(0, 1), ['Imefungwa upya.']);
  assert.equal(r.en.confirms.length, 3);
});

/* ------------------------------------------------------------------ nothing left out ------------------------------------------------------------------ */

test('EVERY PHRASE OF THE THREE FILES\' TABLES WAS DRAWN IN BOTH LANGUAGES BY A VISIT ABOVE: a phrase no visit reaches is a phrase whose Swahili nobody compared', () => {
  assert.deepEqual(BROKEN, [], 'a visit above failed: mend that one first (what it would have drawn is counted here as never drawn)');
  const all = phrasesIn(FILES);
  assert.ok(all.length >= 250, 'the three tables are read: ' + all.length + ' phrases');
  const never = all.filter(p => !SEEN.has(p));
  assert.deepEqual(never, [], never.length + ' phrase(s) of the tables were drawn by no visit of this file: add the state that draws each to a visit above');
});

/* ------------------------------------------------------------------ the server's own notes ------------------------------------------------------------------ */

test('THE FOUR NOTES THE SERVER STILL WRITES ARE THE PAGE\'S OWN SENTENCES, HALF FOR HALF, and each travels with the fact the page says it from', async () => {
  const page = lang => { const h = load(mkdb(), ADMIN); h.win.S.lang = lang; return h.win; };
  const en = page('en'), sw = page('sw');
  const two = say => say(sw) + ' / ' + say(en);                // the server writes the Swahili first, then the English, with " / " between
  const FINANCE = { code: 'FIN', name: 'THE FINANCE MANAGER', role: 'MANAGEMENT', teams: null, tabs: ['accomrep', 'pointsrep'] };

  // 1. the table that records an accommodation payment is not installed
  const noAccom = mkdb({}, { missingTables: ['accommodation_payouts'] });
  const rep = await portalApi(noAccom, FINANCE, 'accommodationReport', {}, NOW);
  assert.deepEqual([rep.payoutsReady, rep.payoutsFile], [false, 'db/RUN-ME-104-accommodation-payouts.sql'], 'the fact: which file makes the table');
  assert.equal(rep.note, two(w => w.bonusAccomTableNote_(rep.payoutsFile, null)), 'the server\'s sentence is the page\'s, half for half');
  const earn = await portalApi(noAccom, FINANCE, 'bonusReport', {}, NOW);
  assert.deepEqual([earn.payoutsReady, earn.accomFile, earn.accomNote], [false, rep.payoutsFile, rep.note], 'the earners\' answer carries the same fact and the same sentence');
  await assert.rejects(portalApi(noAccom, ADMIN, 'accommodationMarkPaid', { periodStart: WEEK, role: 'GMO', name: 'FIRST GMO', paid: true }, NOW), e => e.message === rep.note, 'and a payment is refused in that sentence');
  const whole = await portalApi(mkdb(), FINANCE, 'accommodationReport', {}, NOW);
  assert.deepEqual([whole.payoutsReady, whole.payoutsFile, whole.note, whole.weekState, whole.weekNote], [true, null, null, null, null], 'with the table there and the week whole, no fact and no note');

  // 2. an older week, read as it was saved before it ended
  const old = await portalApi(mkdb(), FINANCE, 'accommodationReport', { weekOf: OLDER }, NOW);
  assert.equal(old.weekState, 'saved');
  assert.equal(old.weekNote, two(w => w.bonusWeekNote_('saved', null)));
  const oldEarn = await portalApi(mkdb(), FINANCE, 'bonusReport', { weekOf: OLDER }, NOW);
  assert.deepEqual([oldEarn.accomWeekState, oldEarn.accomWeekNote], ['saved', old.weekNote]);

  // 3. last week's figures could not be worked out in full (the records were saved in the middle of the week and the sales book cannot be read)
  const midweek = ['KONGOWE', 'MBEZI'].map(t => PM('sales', t, 10, 100, WEEK, '2026-12-09T10:00:00.000Z'));
  const late = () => mkdb({ settings: [BENCH, { key: 'SALES_TARGET_WEEKLY', value: '100' }], performance_records: midweek }, { missingTables: ['loans'] });
  const lateRep = await portalApi(late(), FINANCE, 'accommodationReport', {}, NOW);
  assert.equal(lateRep.weekState, 'late');
  assert.equal(lateRep.weekNote, two(w => w.bonusWeekNote_('late', null)));
  const mine = await portalApi(late(), GMO, 'accommodationMine', {}, NOW);
  assert.deepEqual([mine.weekState, mine.weekNote], ['late', lateRep.weekNote], 'a leader\'s own tab is told the same');
  const fine = await portalApi(mkdb(), GMO, 'accommodationMine', {}, NOW);
  assert.deepEqual([fine.weekState, fine.weekNote], [null, null]);

  // 4. the points tables are not installed
  const noPoints = mkdb({}, { missingTables: ['points_payouts'] });
  const pts = await portalApi(noPoints, FINANCE, 'pointsReport', {}, NOW);
  assert.deepEqual([pts.payoutsReady, pts.file], [false, 'db/RUN-ME-123-points.sql']);
  assert.equal(pts.note, two(w => w.bonusPointsTableNote_(pts.file, null)));
  const ptsEarn = await portalApi(noPoints, FINANCE, 'bonusReport', {}, NOW);
  assert.deepEqual([ptsEarn.payoutsReady, ptsEarn.file, ptsEarn.pointsNote, ptsEarn.accomNote], [false, pts.file, pts.note, null]);

  // and a week that has not begun: the page says it itself on all three screens, in the server's words
  const ahead = await portalApi(mkdb(), FINANCE, 'accommodationReport', { weekOf: AHEAD }, NOW);
  const aheadPts = await portalApi(mkdb(), FINANCE, 'pointsReport', { weekOf: AHEAD }, NOW);
  const notBegun = two(w => w.t('That week has not begun yet.'));
  assert.deepEqual([ahead.future, ahead.futureNote, aheadPts.future, aheadPts.note], [true, notBegun, true, notBegun]);
  assert.equal(WEEK_END, whole.weekEnd);
});
