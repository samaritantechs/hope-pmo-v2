/* THE HOPE CALLS SLIDE IS RANKED BY CALLS -- THE PORTFOLIO NUMBERS SPOKEN TO (handbook Part 172; before that Part 164, addendum 7).

     "At presentation – PMO called a manager and the portifolio talktime minutes raised! Calls count should count of portfolio calls with 5sec+ ONLY!
      (and distinctive per no of customers, calling 1x5 = 1 call). Now from then we sort busiest and least active by calls. Portfolio talk must be of
      customers 3 (customer no, guarantor no or "ana namba nyingine") ONLY! Dials should be total of portfolio dials ONLY! (Here is were we could get
      unsuccessful, low duration or double call count per same no but count all as per 3 portifolio call types criteria)" -- the owner, 29 Nov 2026

   (This file keeps the name it was given on 25 Nov, when the same slide was ranked by portfolio talk time: "Sort busiest and least active officers slide by
   portifolio talk time brother not calls". The 29 Nov order takes the rank back to calls, on a new definition of a call, so the tests below are that order's.)

   The Presentation's HOPE Calls slide lists every officer of the three PMO units, the busiest at the top and the least active at the bottom, the first six
   marked Busiest (green) and the last six Least active (red). What is held here:

     * the rank is made in ONE place, the server's call board (callBoard in officerBoards, api/_lib/portal-core.js): the officer's CALLS first -- the portfolio
       numbers spoken to for longer than the minimum seconds, a number once a day -- then portfolio talk time, then portfolio dials; a tie in all three keeps the
       order the officers first appear in, as ties always did. Today's board, the week's and the week's other way up (callWeekWorst) all follow it, and no other
       figure of any line changed;
     * the page reads that order DOWN and never sorts it again (a second sort is a second answer to who is busiest), marks the first six and the last six, and an
       officer who spoke to no portfolio number at all is red however long the list and however many numbers they rang: the mark follows the key;
     * where the database is not yet db/RUN-ME-092 the two figures are not known: the rank is the 25 Nov one (portfolio talk time), the Calls and Dials cells are
       blank (never the old figures under the new names) and the title names the file;
     * the slide says what it is ranked by, its nine columns are the owner's five figures on portfolio numbers only, and the payload doc says the order.

   The slide in a real browser, from the real server's answer, at five sizes, with its picture: tools/browser-checks/portal-present-calls-talk-order.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakeDb } from './fake-db.mjs';
import { CALL_BOARD_RPC, CALL_BOARD_088_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const code = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');      // the code of a slice: a comment may name what was taken out
const norm = s => s.replace(/\s+/g, ' ').trim();
const PRESENT = read('public/mod/present.js');
const PORTAL = read('api/_lib/portal-core.js');
const NOW = Date.parse('2026-07-24T09:00:00Z');                    // Friday noon in East Africa
const TODAY = '2026-07-24', MON = '2026-07-20';
const ADMIN = { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['present', 'dashboard'] };

/* THE BOOK. Eight officers, made so that the order by portfolio calls, the order by portfolio talk time and the order by numbers rung are as different as
   they can be:

     NOBODY N     no unit     7 portfolio numbers, 100 s each (700 s)   the most calls and the most talk of all, and not one of the three units: on the board, not on the slide
     ALPHA A      expected    6 portfolio numbers, 10 s each (60 s)     (Monday: two more numbers, 300 s each: the week only)
     FOXTROT F    expected    3 portfolio numbers, 20 s each (60 s)     ties ALPHA in talk time and has fewer calls
     BRAVO B      expected    2 portfolio numbers, 250 s each (500 s)   the fewest calls of the three and the most talk: second by talk time, fourth by calls
     HOTEL H      recovery    4 portfolio numbers rung, nobody answered ties DELTA in all three keys; appears first (its ids come first), the alphabet says otherwise
     DELTA D      recovery    4 portfolio numbers rung, nobody answered
     CHARLIE C    recovery    9 numbers rung, 900 s of talk, NONE of it a portfolio number   the most numbers rung of anybody and nothing portfolio at all
     GOLF G       expected    registered, has not rung anybody                              */
const L = (id, officer, team, n, secs, { portfolio = true, day = TODAY } = {}) => ({ id, user_id: 'u-' + officer, officer, team, phone: '07' + String(10000000 + n), call_date: day,
  duration: secs, portfolio, ref: portfolio ? 'R' + n : null, category: portfolio ? 'EXPECTED' : null, outcome: secs > 5 ? 'CONNECTED' : 'MISSED' });
const CALLS = ({ deltaFirst = false } = {}) => {
  let n = 0;
  const rows = (prefix, officer, team, count, secs, opts) => Array.from({ length: count }, (_, i) => L(prefix + i, officer, team, n++, secs, opts));
  return [
    ...rows(deltaFirst ? 'b1-' : 'a1-', 'HOTEL H', 'T3', 4, 0),
    ...rows(deltaFirst ? 'a1-' : 'b1-', 'DELTA D', 'T2', 4, 0),
    ...rows('c1-', 'ALPHA A', 'T2', 6, 10),
    ...rows('d1-', 'FOXTROT F', 'T3', 3, 20),
    ...rows('e1-', 'BRAVO B', 'T1', 2, 250),
    ...rows('f1-', 'CHARLIE C', 'T1', 9, 100, { portfolio: false }),
    ...rows('g1-', 'NOBODY N', 'T1', 7, 100),
    ...rows('h1-', 'ALPHA A', 'T2', 2, 300, { day: MON }),
  ];
};
const tables = (extra = {}) => ({
  teams: [{ team: 'T1', team_code: 'C1', expected: 'BRAVO B', recovery: 'CHARLIE C' }, { team: 'T2', team_code: 'C2', expected: 'ALPHA A', recovery: 'DELTA D' },
    { team: 'T3', team_code: 'C3', expected: 'FOXTROT F', recovery: 'HOTEL H' }, { team: 'T4', team_code: 'C4', expected: 'GOLF G' }],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }], access_codes: [{ code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: [] }],
  call_users: [{ user_id: 'u-golf', name: 'GOLF G', team: 'T4', role: 'OFFICER' }], call_logs: CALLS(), roles: [], audit_log: [], ...extra,
});
const boards = (db = fakeDb(tables())) => portalApi(db, ADMIN, 'officerBoards', {}, NOW);
const names = list => list.map(r => r.agent);

test('THE BOARD IS RANKED BY CALLS, the portfolio numbers spoken to: the most first, talk time then portfolio dials where they tie, and the officers who spoke to nobody last, today and for the week', async () => {
  const b = await boards();
  assert.deepEqual(names(b.callToday), ['NOBODY N', 'ALPHA A', 'FOXTROT F', 'BRAVO B', 'HOTEL H', 'DELTA D', 'CHARLIE C', 'GOLF G'],
    'today: 7, 6, 3 and 2 numbers spoken to, then the four who spoke to nobody: HOTEL and DELTA rang four portfolio numbers each (so they come before CHARLIE, who rang nine numbers and no portfolio number at all, and before GOLF, who rang nobody)');
  // the other orders it could have been ranked by are other orders altogether
  assert.deepEqual(b.callToday.slice().sort((a, c) => (c.duration || 0) - (a.duration || 0) || c.calls - a.calls).map(r => r.agent).slice(0, 4), ['NOBODY N', 'BRAVO B', 'ALPHA A', 'FOXTROT F'], 'the fixture really does rank differently by portfolio talk time (BRAVO second)');
  assert.deepEqual(b.callToday.slice().sort((a, c) => c.calls - a.calls).map(r => r.agent).slice(0, 2), ['CHARLIE C', 'NOBODY N'], 'and by numbers rung (CHARLIE first)');
  assert.deepEqual(names(b.callWeek), ['ALPHA A', 'NOBODY N', 'FOXTROT F', 'BRAVO B', 'HOTEL H', 'DELTA D', 'CHARLIE C', 'GOLF G'],
    'the week by the same rule: ALPHA\'s Monday (two more numbers spoken to) puts her ahead of NOBODY: 8 numbers to 7');
  // the figures themselves: the owner's two, and every figure the line always had
  const by = n => b.callToday.find(r => r.agent === n);
  const pf = n => [by(n).pfCalls, by(n).pfDials, by(n).duration];
  assert.deepEqual(pf('NOBODY N'), [7, 7, 700]);
  assert.deepEqual(pf('ALPHA A'), [6, 6, 60]);
  assert.deepEqual(pf('FOXTROT F'), [3, 3, 60]);
  assert.deepEqual(pf('BRAVO B'), [2, 2, 500]);
  assert.deepEqual(pf('HOTEL H'), [0, 4, 0], 'four portfolio numbers rung and nobody answered: four dials, no call, no talk');
  assert.deepEqual(pf('CHARLIE C'), [0, 0, 0], 'nine numbers rung and 900 s on the phone, none of it a portfolio number: nought on every portfolio figure');
  assert.deepEqual([by('CHARLIE C').calls, by('CHARLIE C').dials, by('CHARLIE C').otherDuration], [9, 9, 900], 'and the figures of every kind are as they always were');
  assert.deepEqual(pf('GOLF G'), [0, 0, 0]);
  assert.equal(by('ALPHA A').pfPct, 100, 'Reached % of the slide: the portfolio numbers spoken to out of the portfolio numbers rung');
  assert.equal(by('HOTEL H').pfPct, 0);
  assert.equal(by('GOLF G').pfPct, null, 'no portfolio number rung: no percentage, never a nought');
  assert.equal(b.callToday.length, 8, 'nobody was dropped or added');
  assert.equal(by('BRAVO B').unit, 'EXPECTED'); assert.equal(by('CHARLIE C').unit, 'RECOVERY'); assert.equal(by('NOBODY N').unit, null);
  assert.equal(b.callsPfNote, undefined, 'the answer carries no note when the figures are known');
});

test('a call is a portfolio NUMBER spoken to, once a day: five dials of one number are one call, a short dial is none, and a call to a number that is no customer\'s adds nothing', async () => {
  const t = tables(); const d = (id, secs, extra = {}) => L(id, 'ECHO E', 'T1', extra.n == null ? 1 : extra.n, secs, extra);
  t.call_logs = [
    d('e1', 12), d('e2', 12), d('e3', 30), d('e4', 0), d('e5', 3),              // one number, five dials: one call (the dials are all counted as dials)
    d('e6', 4, { n: 2 }), d('e7', 5, { n: 2 }),                               // another number, every dial inside the minimum (4 s and exactly 5 s): not spoken to
    d('e8', 600, { n: 3, portfolio: false }),                                 // ten minutes to a manager: no call, no dial, no talk
    d('e9', 20, { n: 1, day: MON }),                                          // the same number on Monday: another day, another call, in the week only
  ];
  const b = await boards(fakeDb(t));
  const e = b.callToday.find(r => r.agent === 'ECHO E'), w = b.callWeek.find(r => r.agent === 'ECHO E');
  assert.deepEqual([e.pfCalls, e.pfDials, e.duration], [1, 7, 12 + 12 + 30 + 0 + 3 + 4 + 5], '1x5 = 1 call; every dial to a portfolio number is a dial; the talk is the portfolio talk');
  assert.deepEqual([e.dials, e.otherDuration], [8, 600], 'the manager\'s ten minutes are other talk, apart');
  assert.deepEqual([w.pfCalls, w.pfDials], [2, 8], 'the week: the number spoken to today and the one spoken to on Monday');
});

test('officers that tie in ALL THREE keys keep the order they first appear in, whatever the alphabet says; the week\'s other end is this list the other way up', async () => {
  const b = await boards();
  assert.deepEqual(names(b.callToday).filter(n => n === 'HOTEL H' || n === 'DELTA D'), ['HOTEL H', 'DELTA D'], 'HOTEL\'s calls come first in the book (its ids), so HOTEL ranks first: the tie is not settled by name');
  assert.deepEqual(b.callWeekWorst, b.callWeek.slice().reverse(), 'one list, two directions: never a second calculation');
  assert.equal(b.callWeekWorst[0].agent, 'GOLF G', 'the officer who rang nobody at all is the worst');
  // the same book with DELTA's calls first: the two swap places, and nobody else moves (only a tie of ALL THREE keys follows the book)
  const swapped = tables(); swapped.call_logs = CALLS({ deltaFirst: true });
  const r = await boards(fakeDb(swapped));
  assert.deepEqual(names(r.callToday).filter(n => n === 'HOTEL H' || n === 'DELTA D'), ['DELTA D', 'HOTEL H'], 'DELTA\'s calls come first in this book, so DELTA ranks first');
  assert.deepEqual(names(r.callToday).filter(n => n !== 'HOTEL H' && n !== 'DELTA D'), names(b.callToday).filter(n => n !== 'HOTEL H' && n !== 'DELTA D'), 'and every officer the keys tell apart ranks where they did');
});

test('an officer who dialled all day and spoke to no portfolio number ranks with the officers who spoke to the fewest, below one who spoke to three; one who rang portfolio numbers in vain ranks above one who rang none', async () => {
  const b = await boards();
  const at = n => names(b.callToday).indexOf(n);
  assert.ok(at('CHARLIE C') > at('BRAVO B'), 'nine numbers rung and 900 s on the phone, none of it a portfolio number: after the officer with two portfolio numbers spoken to');
  assert.ok(at('ALPHA A') < at('FOXTROT F') && at('FOXTROT F') < at('BRAVO B'), 'more numbers spoken to first, whatever the talk time: BRAVO has the most talk of the three units and the fewest calls');
  assert.ok(at('HOTEL H') < at('CHARLIE C') && at('CHARLIE C') < at('GOLF G'), 'portfolio dials settle the tie of nought: rang four portfolio numbers, then nine numbers that are nobody\'s book, then nobody');
});

test('the one sort lives in the call board and nowhere else on the way to the slide', () => {
  const core = norm(code(PORTAL));
  assert.ok(core.includes('const callBoardOrder = pfKnown ? (a, b) => (Number(b.pfCalls) || 0) - (Number(a.pfCalls) || 0) || (Number(b.duration) || 0) - (Number(a.duration) || 0) || (Number(b.pfDials) || 0) - (Number(a.pfDials) || 0) : (a, b) => (Number(b.duration) || 0) - (Number(a.duration) || 0) || (Number(b.calls) || 0) - (Number(a.calls) || 0);'),
    'portfolio calls, then talk time, then portfolio dials; and, where the database is not yet db/RUN-ME-092, the 25 Nov rank (talk time, then calls)');
  assert.equal((core.match(/\}\)\.sort\(callBoardOrder\);/g) || []).length, 1, 'the board\'s own list is sorted by it, once');
  const start = core.indexOf('function callBoard(rows)'), end = core.indexOf('const callToday = callBoard(callSrc.t);');
  assert.ok(start > 0 && end > start);
  assert.ok(!/b\.calls - a\.calls/.test(core.slice(start, end)), 'the board no longer sorts by numbers rung');
  assert.ok(/const callWeekWorst = callWeek\.slice\(\)\.reverse\(\);/.test(core), 'the worst end is derived from the same list');
});

test('WHERE THE DATABASE IS NOT YET db/RUN-ME-092 the two figures are not known: null, never the old Calls and Dials; the rank is the 25 Nov one and the answer names the file', async () => {
  const old = await boards(fakeDb(tables(), { rpc: CALL_BOARD_088_RPC }));
  const pfNull = r => r.pfCalls === null && r.pfDials === null && r.pfPct === null;
  assert.ok(old.callToday.every(pfNull) && old.callWeek.every(pfNull), 'every line says the two figures are not known');
  assert.match(old.callsPfNote, /db\/RUN-ME-092-calls-are-portfolio-numbers-spoken-to\.sql/, 'and the answer names the file');
  assert.deepEqual(names(old.callToday), ['NOBODY N', 'BRAVO B', 'ALPHA A', 'FOXTROT F', 'CHARLIE C', 'HOTEL H', 'DELTA D', 'GOLF G'], 'the list is ranked by portfolio talk time as it was on 25 Nov, never by a figure it does not hold');
  assert.ok(old.callToday.every(r => Number.isFinite(r.calls) && Number.isFinite(r.dials) && Number.isFinite(r.duration)), 'every other figure of the line is as it always was');
  // the function as it stands now, and the old read of the rows, both know them
  for (const [label, opts] of [['the function', { rpc: CALL_BOARD_RPC }], ['the rows', {}]]) {
    const r = await boards(fakeDb(tables(), opts));
    assert.equal(r.callsPfNote, undefined, label + ': no note');
    assert.deepEqual(names(r.callToday), ['NOBODY N', 'ALPHA A', 'FOXTROT F', 'BRAVO B', 'HOTEL H', 'DELTA D', 'CHARLIE C', 'GOLF G'], label + ': ranked by calls');
  }
  // a function that says pf but whose rows lack the figures is not trusted either
  const half = { call_board_rollup: async (store, a) => { const x = await CALL_BOARD_RPC.call_board_rollup(store, a); return { ...x, w: x.w.map(({ pfCalls, ...r }) => r) }; } };
  const h = await boards(fakeDb(tables(), { rpc: half }));
  assert.ok(h.callToday.every(pfNull), 'a row without its figures makes them all unknown');
  assert.ok(h.callsPfNote);
});

/* ---- THE PAGE ---- */
// the slide's title is written through the page's t(): English as it stands, Swahili from the table present.js registers with words_
const SLIDE_SW = (() => { const from = PRESENT.indexOf('words_({'), to = PRESENT.indexOf('});', from); assert.ok(from > 0 && to > from, 'the slide\'s words are where they were'); return new Function('return ' + PRESENT.slice(from + 'words_('.length, to + 1))(); })();
// the slide's own code, run for real: from the three units to the line after its push (the credit slide's comment), with the page's own col() and its t()
const callsSlide = (b, lang = 'en') => {
  const from = PRESENT.indexOf('var PMO_UNITS = {');
  const to = PRESENT.indexOf('// Sales % is against the weekly target times the teams held');
  assert.ok(from > 0 && to > from, 'the calls slide\'s code is where it was');
  const slides = [];
  new Function('b', 'slides', 'col', 't', PRESENT.slice(from, to))(b, slides, (key, label, kind) => ({ key, label, kind: kind || 'text' }), s => (lang === 'sw' ? SLIDE_SW[s] || s : s));
  assert.equal(slides.length, 1, 'it builds one slide');
  assert.equal(slides[0].id, 'calls');
  return slides[0];
};
// a board line as the server sends it: the two portfolio figures (null where they are not known), and every figure the line always had
const officer = (agent, unit, pfCalls, duration, pfDials = pfCalls) => ({ agent, team: 'T', unit, calls: (pfCalls || 0) + 1, dials: (pfDials || 0) + 1, duration, otherDuration: 0, portfolio: pfCalls == null ? 0 : pfCalls + 1,
  nonPortfolio: 0, connected: null, customers: 0, connectPct: null, portfolioPct: null, pfCalls, pfDials: pfCalls == null ? null : pfDials, pfPct: pfCalls == null ? null : (pfCalls ? 50 : 0) });
const marks = s => s.rows.map(r => r.end);
const UNITS = ['EXPECTED', 'COLLECTION', 'RECOVERY'];
// n officers of the three units in the order the server hands them over: the most portfolio calls first, the talk time going up and down on its own
const inCallsOrder = n => Array.from({ length: n }, (_, i) => officer('O' + String(i + 1).padStart(2, '0'), UNITS[i % 3], (n - i) * 2, 60 + (i * 7) % 13 * 40));

test('THE SLIDE READS THE SERVER\'S ORDER DOWN: the rows are in the order they arrive, the first six are Busiest, the last six Least active, the ones between are not marked', () => {
  const s = callsSlide({ callToday: inCallsOrder(14) });
  assert.deepEqual(s.rows.map(r => r.agent), inCallsOrder(14).map(r => r.agent), 'every officer, in the order the server sent');
  assert.deepEqual(marks(s), ['Busiest', 'Busiest', 'Busiest', 'Busiest', 'Busiest', 'Busiest', '', '', 'Least active', 'Least active', 'Least active', 'Least active', 'Least active', 'Least active']);
  assert.ok(s.rows.every((r, i, a) => !i || a[i - 1].pfCalls >= r.pfCalls), 'the Calls column descends from the first row to the last: the S/N reads as one ranking');
  assert.ok(!s.rows.every((r, i, a) => !i || a[i - 1].duration >= r.duration), 'and the Portfolio talk beside it need not: it is the calls that are ranked');
});

test('the page never sorts again: a list handed over in the other order is drawn in the other order (so the rank has one author, the server)', () => {
  const asc = inCallsOrder(10).reverse();
  const s = callsSlide({ callToday: asc });
  assert.deepEqual(s.rows.map(r => r.agent), asc.map(r => r.agent), 'the page did not sort it');
  assert.ok(!/\.sort\(/.test(code(PRESENT.slice(PRESENT.indexOf('var PMO_UNITS = {'), PRESENT.indexOf('// Sales % is against the weekly target times the teams held')))), 'there is no sort in the slide\'s code');
});

test('NOBODY WHO SPOKE TO NO PORTFOLIO NUMBER IS EVER LEFT UNMARKED: red above the bottom six too, whether or not they rang anybody; one who spoke to somebody is not red because of how little they talked', () => {
  // twenty officers; the last nine spoke to no portfolio number, one of them rang fifty portfolio numbers and was not answered, the last rang nobody
  const list = inCallsOrder(20).map((r, i) => (i >= 11 ? { ...r, pfCalls: 0, pfDials: i === 12 ? 50 : (i === 19 ? 0 : r.pfDials) } : r));
  list[10] = { ...list[10], pfCalls: 1, duration: 5 };              // one call and five seconds of talk, ten places from the bottom: not red
  const s = callsSlide({ callToday: list });
  const red = marks(s).map((m, i) => (m === 'Least active' ? i : -1)).filter(i => i >= 0);
  assert.deepEqual(red, [11, 12, 13, 14, 15, 16, 17, 18, 19], 'the nine who spoke to nobody, among them the one who rang fifty numbers (rows 11 to 13 are above the bottom six: only the key marks them)');
  assert.equal(marks(s)[12], 'Least active', 'fifty dials and no call is the quietest there is on this slide');
  assert.equal(marks(s)[10], '', 'one call and a few seconds of talk is not');
  assert.deepEqual(marks(s).slice(0, 6), Array(6).fill('Busiest'));
  // and a list where every officer spoke to somebody: only the bottom six are red
  assert.equal(marks(callsSlide({ callToday: inCallsOrder(20) })).filter(m => m === 'Least active').length, 6);
  // an officer in the first six who spoke to nobody is not "Busiest", even with a long talk on the books
  const lean = callsSlide({ callToday: [officer('A', 'EXPECTED', 0, 900, 3), officer('B', 'RECOVERY', 0, 0, 0)] });
  assert.deepEqual(marks(lean), ['Least active', 'Least active']);
});

test('only the three units are on the slide, in the server\'s order; a book where nobody holds a unit falls back to the whole list rather than going blank', () => {
  const mixed = [officer('NOUNIT A', null, 40, 900), officer('E', 'EXPECTED', 5, 300), officer('NOUNIT B', null, 2, 200), officer('R', 'RECOVERY', 9, 100)];
  assert.deepEqual(callsSlide({ callToday: mixed }).rows.map(r => r.agent), ['E', 'R'], 'the officer with the most calls of all is not one of the three units');
  const none = callsSlide({ callToday: mixed.filter(r => !r.unit) });
  assert.deepEqual(none.rows.map(r => r.agent), ['NOUNIT A', 'NOUNIT B']);
  assert.match(none.title, /vitengo havijawekwa \/ units not set/);
});

test('THE SLIDE\'S WORDS ABOUT ITSELF: its title says what it is ranked by and the minimum, its nine columns are the five figures on portfolio numbers only, and its caption defines each', () => {
  const s = callsSlide({ callToday: inCallsOrder(8), callsReachMin: 5 });
  assert.equal(s.title, 'HOPE Calls — busiest first by calls: portfolio numbers spoken to for over 5 s, once each, today · Expected · Collection · Recovery');
  assert.equal(callsSlide({ callToday: inCallsOrder(8), callsReachMin: 5 }, 'sw').title, 'HOPE Calls — namba za portfolio zilizoongewa zaidi ya sek 5, mara moja kila moja, leo · Expected · Collection · Recovery', 'the switch at Swahili: the slide\'s own Swahili words');
  assert.deepEqual(s.cols.map(c => c.key), ['end', 'agent', 'unit', 'team', 'pfCalls', 'pfDials', 'duration', 'portfolio', 'pfPct'], 'Calls and Dials read the two portfolio figures, never calls and dials of every kind');
  assert.deepEqual(s.cols.map(c => c.label).slice(1), ['Officer', 'Unit', 'Team', 'Calls', 'Dials', 'Portfolio talk', 'Portfolio', 'Reached %']);
  assert.equal(s.cols.find(c => c.key === 'duration').kind, 'dur', 'the talk time is printed as minutes and seconds, as before');
  assert.equal(s.cols.find(c => c.key === 'pfPct').kind, 'pct');
  for (const w of ['Calls = ', 'Dials = ', 'Portfolio talk = ', 'Portfolio = ', 'Reached % = Calls ÷ Portfolio', 'once each']) assert.ok(s.caption.includes(w), 'the caption defines: ' + w);
  assert.ok(!/db\/RUN-ME-092/.test(s.caption + s.title), 'nothing says a file is waiting when the figures are known');
  // WHERE THE DATABASE IS NOT YET db/RUN-ME-092 the slide says so, in the title and the caption, and the cells are blank
  const waiting = callsSlide({ callToday: inCallsOrder(8).map(r => ({ ...r, pfCalls: null, pfDials: null, pfPct: null })), callsPfNote: 'x' });
  assert.equal(waiting.title, 'HOPE Calls — busiest first by time talking to customers (portfolio talk) · the portfolio Calls and Dials wait for db/RUN-ME-092 · Expected · Collection · Recovery');
  assert.equal(callsSlide({ callToday: inCallsOrder(8).map(r => ({ ...r, pfCalls: null, pfDials: null, pfPct: null })), callsPfNote: 'x' }, 'sw').title, 'HOPE Calls — muda wa maongezi na wateja · Calls na Dials za portfolio zinasubiri db/RUN-ME-092 · Expected · Collection · Recovery');
  assert.match(waiting.caption, /Calls, Dials na Reached % zinasubiri db\/RUN-ME-092/);
  assert.ok(waiting.rows.every(r => r.pfCalls === null && r.pfDials === null), 'the Calls and Dials cells are blank: the rows carry null, never the old figures');
});

test('WHERE THE FIGURES ARE NOT KNOWN the mark follows the talk time as it did; where they are known it follows the calls', () => {
  // known: an officer in the first six who spoke to nobody is red, whatever the talk time on the books
  const known = inCallsOrder(14).map((r, i) => (i === 2 ? { ...r, pfCalls: 0, duration: 900 } : r));
  assert.equal(marks(callsSlide({ callToday: known }))[2], 'Least active', 'no call: red, with 900 s of talk');
  // not known: the slide ranks by talk time, so the mark does too: 900 s of talk is busy, no talk at all is red
  const unknown = inCallsOrder(14).map((r, i) => ({ ...r, pfCalls: null, pfDials: null, pfPct: null, duration: i === 2 ? 900 : i === 3 ? 0 : r.duration }));
  const s = callsSlide({ callToday: unknown, callsPfNote: 'x' });
  assert.equal(marks(s)[2], 'Busiest', 'talk time, as before');
  assert.equal(marks(s)[3], 'Least active', 'no talk at all');
});

test('the slide is built from the SERVER\'S OWN ANSWER, end to end: the officers of the three units, the busiest in calls first, the one who rang nine numbers and spoke to nobody about the portfolio near the bottom', async () => {
  const b = await boards();
  const s = callsSlide(b);
  assert.deepEqual(s.rows.map(r => r.agent), ['ALPHA A', 'FOXTROT F', 'BRAVO B', 'HOTEL H', 'DELTA D', 'CHARLIE C', 'GOLF G'], 'NOBODY N spoke to the most and is not one of the three units: he is on the board and not on the slide');
  assert.equal(s.rows[0].end, 'Busiest');
  assert.deepEqual(s.rows.filter(r => !r.pfCalls).map(r => r.end), ['Least active', 'Least active', 'Least active', 'Least active'], 'every officer who spoke to no portfolio number is red');
  assert.deepEqual(s.rows.map(r => [r.pfCalls, r.pfDials]), [[6, 6], [3, 3], [2, 2], [0, 4], [0, 4], [0, 0], [0, 0]], 'the cells the slide draws are the two portfolio figures');
  // today's board only, as the owner ordered on 22 Nov: the week's order (ALPHA ahead of NOBODY, 8 to 7) is not what the slide shows
  assert.ok(s.rows.findIndex(r => r.agent === 'ALPHA A') < s.rows.findIndex(r => r.agent === 'BRAVO B'));
});

test('the payload doc says the order, and the handbook and CHAT.md carry the owner\'s words', () => {
  const doc = read('docs/REPORT-PAYLOADS.md');
  assert.match(doc, /`callToday\[\{agent, team, calls, dials, duration, portfolio, customers, unit, connectPct, portfolioPct, pfCalls, pfDials, pfPct\}\]`[^\n]*ranked by calls/i, 'callToday is documented as ranked by calls (the portfolio numbers spoken to)');
  assert.match(doc, /pfCalls/); assert.match(doc, /callsPfNote/);
  for (const f of ['docs/HANDOFF.md', 'CHAT.md']) {
    assert.ok(/Calls count should count of portfolio calls with 5sec\+ ONLY/.test(read(f)), f + ' has the owner\'s 29 Nov words');
    assert.ok(/Sort busiest and least active officers slide by portifolio talk time brother not calls/.test(read(f)), f + ' keeps the 25 Nov order this one supersedes');
  }
  assert.ok(/A025/.test(read('docs/LEDGER.md')) && /A033/.test(read('docs/LEDGER.md')), 'the ledger has both orders');
});
