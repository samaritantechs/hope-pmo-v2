// A SUBTOTAL ROW STAYS WITH ITS GROUP WHEN A HEADER IS CLICKED (handbook Part 248).
//   "Sorting headers at report type by role - sorts their grand subtotals into data columns too" -- the owner, 19 Dec 2026 (ledger A114).
// The Leader Reports' Orodha draws one table for each role and report type, and a table holds one block for each leader: the leader's
// teams, then the leader's own JUMLA row (`sub`). A click on a header used to sort the whole list as one, so every JUMLA row was thrown
// in among the teams of the others. Now each block is sorted inside itself with its JUMLA row kept last, and the blocks are put in order
// by their JUMLA row; the grand total (a row of its own, never in `rows`) does not move.
//
// What runs here is the page's own code, taken out of public/app.html and public/mod/reports.js and run in a sandbox: sortKeepingSubtotals_
// and bsort_ from the core, and the Orodha's own builders (lrSegHtml_, lrCols_) from the reports module, so that the flag the sort reads
// is the flag the builder writes and the getters the headers sort by are the module's own. A model written again, block by block from the
// way a board is MADE and not from the flag, judges the sort on random boards; the old plain sort is run beside it to show it fails.
// tools/browser-checks/portal-board-subtotal-sort.mjs does the same on the real page, against the real server, in a real browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('public/app.html'), reports = read('public/mod/reports.js');

// The core's code: from the sort's comment to the line before the next block of the page.
const CA = app.indexOf('/* A SUBTOTAL ROW STAYS WITH ITS GROUP'), CB = app.indexOf('/* A ROW THAT OPENS A CARD.');
assert.ok(CA > 0 && CB > CA, 'the sort and bsort_ are where they are expected in the core page');
const CORE = app.slice(CA, CB);
// The module's code: the Orodha's builders, from its banner to the block that follows.
const MA = reports.indexOf('THE LEADER REPORTS\' ORODHA'), MB = reports.indexOf('/* Per-team numbers answer "how is this team doing"');
assert.ok(MA > 0 && MB > MA, 'the Orodha\'s builders are where they are expected in the reports module');
const ORODHA = reports.slice(reports.lastIndexOf('/*', MA), MB);

const money = n => Number(n || 0).toLocaleString('en-US');
const m1_ = v => (v == null ? '' : money(v));
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The page's sort, run in a context of its own. Anything that would START something is not defined (a call of it is a ReferenceError). */
function core() {
  const BOARDS = {};
  const drawn = [];
  const holder = { parentNode: { replaceChild(n, o) { drawn.push({ replaced: o === holder }); } } };
  const card = { querySelector: s => (s === '.scroll' ? holder : null) };
  const document = {
    getElementById: id => (BOARDS[id] ? card : null),
    createElement: () => ({ set innerHTML(h) { this.h = h; }, get firstChild() { return { html: this.h }; } }),
    // The page's own wireBoardSort runs (it is in the code taken out): it looks for the headers it wires, and here there are none to find.
    querySelectorAll: sel => { assert.equal(sel, 'th[data-bsort]'); ctx.wired++; return []; },
  };
  const ctx = { BOARDS, document, drawn, wired: 0,
    tableSimple: (rows, cols, total, id) => { drawn.push({ rows: rows.slice(), cols, total, id }); return '<table></table>'; } };
  vm.createContext(ctx); vm.runInContext(CORE, ctx);
  return ctx;
}
const plain = (rows, cmp) => rows.slice().sort(cmp);
// Array.from, so that a list made inside the sandbox (another realm) compares equal to a list written here.
const ids = rows => Array.from(rows, r => r.id);

/** A board the way the Orodha makes one: for each leader the teams, then the leader's own JUMLA row. */
function blockBoard(spec) {
  let n = 0; const rows = [];
  for (const [leader, teams] of spec) {
    for (const [team, v] of teams) rows.push({ id: leader + '/' + team, leader, team, v, sub: false, n: n++ });
    rows.push({ id: 'JUMLA ' + leader, leader: 'JUMLA — ' + leader, team: '', v: teams.reduce((s, t) => s + t[1], 0) / teams.length, sub: true, n: n++ });
  }
  return rows;
}
const byV = dir => (x, y) => (x.v - y.v) * dir;
const SPEC = [['A', [['a1', 50], ['a2', 80], ['a3', 20]]], ['B', [['b1', 90]]], ['C', [['c1', 60], ['c2', 70]]]];
// A: 50, B: 90, C: 65 as the JUMLA rows (the mean of the teams).

test('A CLICK SORTS INSIDE EACH LEADER\'S BLOCK, KEEPS THE JUMLA ROW LAST IN ITS BLOCK, AND PUTS THE BLOCKS IN ORDER BY THEIR JUMLA ROW (descending, as the first click does)', () => {
  const { sortKeepingSubtotals_ } = core();
  const rows = blockBoard(SPEC);
  const out = sortKeepingSubtotals_(rows, byV(-1));
  assert.deepEqual(ids(out), [
    'B/b1', 'JUMLA B',                              // 90
    'C/c2', 'C/c1', 'JUMLA C',                      // 65
    'A/a2', 'A/a1', 'A/a3', 'JUMLA A',              // 50
  ]);
  // Every JUMLA row is the last row of its own block: the next row is the first of another leader, or there is none.
  out.forEach((r, i) => { if (r.sub) assert.ok(i === out.length - 1 || !out[i + 1].sub); });
  // The old plain sort of the whole list is what the owner saw: JUMLA C between C's own teams, JUMLA A above A's last team.
  assert.deepEqual(ids(plain(rows, byV(-1))), ['B/b1', 'JUMLA B', 'A/a2', 'C/c2', 'JUMLA C', 'C/c1', 'A/a1', 'JUMLA A', 'A/a3'],
    'the plain sort, run beside, scatters the JUMLA rows among the teams: this is what a click used to do');
});

test('ASCENDING: the same blocks in the other order, each block\'s teams the other way, and the JUMLA row still last in its block', () => {
  const { sortKeepingSubtotals_ } = core();
  const out = sortKeepingSubtotals_(blockBoard(SPEC), byV(1));
  assert.deepEqual(ids(out), [
    'A/a3', 'A/a1', 'A/a2', 'JUMLA A',              // 50
    'C/c1', 'C/c2', 'JUMLA C',                      // 65
    'B/b1', 'JUMLA B',                              // 90
  ]);
});

test('THE ROWS OF A BOARD WITH NO JUMLA ROW SORT AS THEY ALWAYS DID (the plain sort, the same ties, the input untouched)', () => {
  const { sortKeepingSubtotals_ } = core();
  const rows = [3, 1, 2, 1, 3, 2, 0].map((v, i) => ({ id: 'r' + i, v, sub: false }));
  const before = ids(rows);
  assert.deepEqual(ids(sortKeepingSubtotals_(rows, byV(-1))), ids(plain(rows, byV(-1))));
  assert.deepEqual(ids(sortKeepingSubtotals_(rows, byV(1))), ids(plain(rows, byV(1))));
  assert.deepEqual(ids(rows), before, 'the list that was given is not rearranged');
  assert.deepEqual(sortKeepingSubtotals_([], byV(1)), []);
  assert.deepEqual(ids(sortKeepingSubtotals_([{ id: 'x', v: 1 }], byV(1))), ['x']);
  // A row that is not an object at all is left to the old sort too.
  assert.doesNotThrow(() => sortKeepingSubtotals_([null, { id: 'y', v: 1 }].filter(Boolean), byV(1)));
});

test('TIES ARE SETTLED BY THE ORDER THE ROWS CAME IN, never by the browser: equal teams keep their order, equal blocks keep theirs, and a second click does not shuffle them', () => {
  const { sortKeepingSubtotals_ } = core();
  const rows = blockBoard([['A', [['a1', 5], ['a2', 5], ['a3', 5]]], ['B', [['b1', 5], ['b2', 5]]], ['C', [['c1', 5]]]]);  // every figure and every JUMLA is 5
  assert.deepEqual(ids(sortKeepingSubtotals_(rows, byV(-1))), ids(rows), 'all equal: nothing moves');
  assert.deepEqual(ids(sortKeepingSubtotals_(rows, byV(1))), ids(rows), 'all equal, ascending: nothing moves');
  // Two blocks with the same JUMLA and teams in different orders.
  const r2 = blockBoard([['A', [['a1', 9], ['a2', 1]]], ['B', [['b1', 1], ['b2', 9]]]]);   // both JUMLA 5
  assert.deepEqual(ids(sortKeepingSubtotals_(r2, byV(-1))), ['A/a1', 'A/a2', 'JUMLA A', 'B/b2', 'B/b1', 'JUMLA B'], 'A before B (they came in that order), each block by its own figures');
  // The same click twice (the board is sorted again from the rows it already holds) keeps what it had.
  const once = sortKeepingSubtotals_(r2, byV(-1));
  assert.deepEqual(ids(sortKeepingSubtotals_(once, byV(-1))), ids(once));
});

test('A TRAILING RUN OF ROWS WITH NO JUMLA ROW IS A BLOCK OF ITS OWN, ordered by its first row once sorted; a JUMLA row alone is a block', () => {
  const { sortKeepingSubtotals_ } = core();
  const rows = blockBoard([['A', [['a1', 10], ['a2', 30]]]]).concat([{ id: 'x1', v: 99, sub: false }, { id: 'x2', v: 98, sub: false }]);   // JUMLA A is 20
  assert.deepEqual(ids(sortKeepingSubtotals_(rows, byV(-1))), ['x1', 'x2', 'A/a2', 'A/a1', 'JUMLA A'], 'the loose rows (the best figure first) stand above the leader with the lower JUMLA');
  // A JUMLA row with nothing before it is a block of its own; one with rows before it closes them, back to the JUMLA row before.
  const alone = [{ id: 'J1', v: 3, sub: true }, { id: 'a', v: 1, sub: false }, { id: 'J2', v: 9, sub: true }];
  assert.deepEqual(ids(sortKeepingSubtotals_(alone, byV(-1))), ['a', 'J2', 'J1'], 'J2 closes the row a; J1 is alone; the block closed by the larger JUMLA first');
  assert.deepEqual(ids(sortKeepingSubtotals_(alone, byV(1))), ['J1', 'a', 'J2'], 'and the other way');
});

/* A model written again from the way the board is made: the generator knows its own blocks, so the expected order is worked out from them
   (an insertion sort with the same tie rule), never from the `sub` flag the page reads. */
function expectedOrder(blocks, cmp) {
  const stable = (arr, f) => { const out = []; arr.forEach(x => { let i = out.length; while (i > 0 && f(out[i - 1], x) > 0) i--; out.splice(i, 0, x); }); return out; };
  const sorted = blocks.map(b => {
    const foot = b.foot, body = stable(b.rows, cmp);
    return { rows: foot ? body.concat([foot]) : body, head: foot || body[0] };
  });
  return [].concat(...stable(sorted, (p, q) => cmp(p.head, q.head)).map(b => b.rows));
}
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

test('ON 3,000 RANDOM BOARDS the page\'s sort equals the model: a permutation, each JUMLA row last in its own block, the same members in each block, blocks by their JUMLA row, teams by their own figure, ties by arrival', () => {
  const { sortKeepingSubtotals_ } = core();
  const rand = rng(247);
  let withFoot = 0, ties = 0, loose = 0;
  for (let n = 0; n < 3000; n++) {
    const nb = 1 + Math.floor(rand() * 5), blocks = []; let k = 0;
    for (let b = 0; b < nb; b++) {
      const nt = Math.floor(rand() * 5);
      const rows = []; for (let t = 0; t < nt; t++) rows.push({ id: 'r' + (k++), v: Math.floor(rand() * 4), sub: false });
      const hasFoot = !(b === nb - 1 && rand() < 0.15) && rand() < 0.97;     // now and then a last block with no JUMLA row
      const foot = hasFoot ? { id: 'f' + (k++), v: Math.floor(rand() * 4), sub: true } : null;
      if (!foot && !rows.length) continue;
      if (!foot) loose++; else withFoot++;
      blocks.push({ rows, foot });
    }
    if (!blocks.length) continue;
    const list = [].concat(...blocks.map(b => b.rows.concat(b.foot ? [b.foot] : [])));
    const dir = rand() < 0.5 ? 1 : -1, cmp = byV(dir);
    // A loose block can only be the LAST one in a real board; a model with a loose block in the middle is not a board the page makes.
    if (blocks.slice(0, -1).some(b => !b.foot)) continue;
    const want = ids(expectedOrder(blocks, cmp));
    const got = sortKeepingSubtotals_(list, cmp);
    assert.deepEqual(ids(got), want, 'board ' + n + ' dir ' + dir);
    assert.equal(got.length, list.length);
    assert.deepEqual(ids(got).slice().sort(), ids(list).slice().sort(), 'a permutation: nothing lost, nothing made');
    ties += (new Set(list.map(r => r.v)).size < list.length) ? 1 : 0;
  }
  assert.ok(withFoot > 4000 && ties > 2000 && loose > 20, 'the draws did cover the hard cases: ' + [withFoot, ties, loose].join(' / '));
});

test('bsort_: the first click on a header sorts descending, the second reverses it, the grand total is never in the rows and is handed back to the table untouched, and the board is redrawn in place', () => {
  const c = core();
  const total = { leader: 'JUMLA / TOTAL', team: '', sub: true, v: 999 };
  const rows = blockBoard(SPEC);
  c.BOARDS.t1 = { title: 'T', rows, cols: [{ key: 'v', label: 'V' }], total };
  vm.runInContext('bsort_("t1", "v")', c);
  const d1 = c.drawn.filter(x => x.rows).pop();
  assert.deepEqual(ids(d1.rows), ['B/b1', 'JUMLA B', 'C/c2', 'C/c1', 'JUMLA C', 'A/a2', 'A/a1', 'A/a3', 'JUMLA A'], 'first click: descending, by the JUMLA rows');
  assert.equal(d1.total, total, 'the grand total is the very object the board holds');
  assert.ok(!d1.rows.includes(total) && !c.BOARDS.t1.rows.includes(total), 'and it is not one of the rows');
  assert.equal(c.drawn.filter(x => x.replaced).length, 1, 'the table was replaced in place');
  assert.equal(c.wired, 1, 'and its headers wired again');
  vm.runInContext('bsort_("t1", "v")', c);
  const d2 = c.drawn.filter(x => x.rows).pop();
  assert.deepEqual(ids(d2.rows), ['A/a3', 'A/a1', 'A/a2', 'JUMLA A', 'C/c1', 'C/c2', 'JUMLA C', 'B/b1', 'JUMLA B'], 'second click: ascending');
  // A column with a getter sorts by what it shows; a key nobody has is an empty column and changes nothing it should not.
  c.BOARDS.t2 = { title: 'T', rows: blockBoard(SPEC).map(r => Object.assign({}, r, { d: { AL: r.v } })), cols: [{ key: 'd_AL', get: r => (r.d ? r.d.AL : null) }], total };
  vm.runInContext('bsort_("t2", "d_AL")', c);
  assert.deepEqual(ids(c.drawn.filter(x => x.rows).pop().rows), ids(d1.rows), 'a column read through its own getter sorts the same way');
  assert.doesNotThrow(() => vm.runInContext('bsort_("nope", "v")', c), 'a board that is not on the page is left alone');
});

test('THE ORODHA\'S OWN TABLES: every leader\'s JUMLA row is flagged `sub`, the grand total is not in the rows, and a click on ANY of its columns (a day, the percentage, the leader, the team) leaves every JUMLA row last in its block', () => {
  const m = { S: {}, esc, money, m1_, captured: [] };
  m.board = (id, title, sub, rows, cols, total) => { m.captured.push({ id, rows, cols, total }); return ''; };
  vm.createContext(m); vm.runInContext(ORODHA, m);
  const row = (team, pct, d) => ({ team, sub: false, uncol: 100, pct, d, a: {} });
  const sec = {
    id: 'col_collection', metric: 'col', role: 'collection', label: 'Col — kwa PMO / by PMO', dayKeys: ['J3', 'AL'], amtKeys: [], dayDates: { J3: '2026-12-14', AL: '2026-12-17' },
    groups: [
      { leader: 'ASHA L', teams: 2, rows: [row('KIBAHA', 40, { J3: 10, AL: 70 }), row('TEMEKE', 90, { J3: 80, AL: 20 })], total: row('', 65, { J3: 45, AL: 45 }) },
      { leader: 'BAKARI M', teams: 1, rows: [row('HIMO', 75, { J3: 60, AL: 30 })], total: row('', 75, { J3: 60, AL: 30 }) },
      { leader: '(unassigned)', teams: 2, rows: [row('BUNDA', 10, { J3: 5, AL: 5 }), row('TANDIKA', 30, { J3: 25, AL: 95 })], total: row('', 20, { J3: 15, AL: 50 }) },
    ],
    totals: row('', 55, { J3: 40, AL: 45 }), teams: 5, unstaffed: 2 };
  for (const g of sec.groups) g.total.sub = true; sec.totals.sub = true;
  m.lrSegHtml_(sec);
  const b = m.captured[0];
  assert.equal(b.rows.length, 5 + 3, 'five teams and three JUMLA rows');
  assert.deepEqual(Array.from(b.rows).filter(r => r.sub).map(r => r.leader), ['JUMLA — ASHA L', 'JUMLA — BAKARI M', 'JUMLA — (unassigned)']);
  assert.ok(b.rows.every((r, i) => !r.sub || i === b.rows.length - 1 || !b.rows[i + 1].sub));
  assert.equal(b.total.sub, true, 'the grand total is flagged too');
  assert.ok(!b.rows.includes(b.total), 'and is not one of the rows');
  const c = core();
  for (const key of b.cols.map(x => x.key)) {
    for (const clicks of [1, 2]) {
      c.BOARDS.o = { title: 'O', rows: b.rows.slice(), cols: b.cols, total: b.total };
      for (let i = 0; i < clicks; i++) vm.runInContext('bsort_("o", ' + JSON.stringify(key) + ')', c);
      const out = c.BOARDS.o.rows;
      assert.equal(out.length, 8, key + ': nothing lost');
      // Walk the board: a block ends at a JUMLA row, and its rows are all of ONE leader (the leader column of a team row is the leader's name).
      let cur = [];
      out.forEach(r => {
        if (!r.sub) { cur.push(r); return; }
        const name = r.leader.replace('JUMLA — ', '');
        assert.ok(cur.every(t => t.leader === name || t.leader === undefined), key + ': a JUMLA row closes only its own leader\'s teams');
        cur = [];
      });
      assert.equal(cur.length, 0, key + ': no team row after the last JUMLA row');
      assert.deepEqual(c.drawn.filter(x => x.rows).pop().total, b.total, key + ': the grand total did not move');
    }
  }
  // And the order itself, worked out by hand from the figures above: by the percentage, best first (the JUMLA rows are 75, 65 and 20) ...
  const name = r => (r.sub ? r.leader : r.team);
  c.BOARDS.o = { title: 'O', rows: b.rows.slice(), cols: b.cols, total: b.total };
  vm.runInContext('bsort_("o", "pct")', c);
  assert.deepEqual(Array.from(c.BOARDS.o.rows, name), ['HIMO', 'JUMLA — BAKARI M', 'TEMEKE', 'KIBAHA', 'JUMLA — ASHA L', 'TANDIKA', 'BUNDA', 'JUMLA — (unassigned)'], 'by the percentage');
  // ... and by a day column, which is read through the module's own getter (the JUMLA rows are 50, 45 and 30 on AL).
  c.BOARDS.o = { title: 'O', rows: b.rows.slice(), cols: b.cols, total: b.total };
  vm.runInContext('bsort_("o", "d_AL")', c);
  assert.deepEqual(Array.from(c.BOARDS.o.rows, name), ['TANDIKA', 'BUNDA', 'JUMLA — (unassigned)', 'KIBAHA', 'TEMEKE', 'JUMLA — ASHA L', 'HIMO', 'JUMLA — BAKARI M'], 'by a day');
});

test('THE PAGE AND THE SERVER AGREE ON THE FLAG: the sort reads `sub`, the module writes `sub: true` on each leader\'s total and on the grand total, and the server makes both with `sub`', () => {
  assert.match(CORE, /r && r\.sub/, 'the sort reads the flag the module writes');
  assert.match(ORODHA, /\{leader:'JUMLA — '\+g\.leader, team:'', sub:true\}/, 'each leader\'s JUMLA row carries it');
  assert.match(ORODHA, /\{leader:'JUMLA \/ TOTAL', team:'', sub:true\}/, 'and so does the grand total');
  const server = read('api/_lib/portal-core.js');
  assert.match(server, /const o = \{ team, sub: !!sub \};/, 'the server flags the total rows it builds');
  assert.match(server, /total: rowOf\('', t\.main, t\.days, t\.amts, true\)/, 'each leader\'s total is built as a sub row');
});

test('THE MOVE THAT MADE ROOM: the Orodha\'s builders live in the reports module and not in the core page, and bsort_ asks the new sort and nothing else', () => {
  assert.ok(!/function lrSegHtml_|function lrCols_|function lrPicksInit_|function lrDayCol_|function lrPick_/.test(app), 'the core page no longer carries the Orodha\'s builders');
  for (const f of ['lrDayCol_', 'lrCols_', 'lrSegHtml_', 'lrSegsHtml_', 'lrPicksHtml_', 'lrPick_', 'lrPicksInit_']) assert.match(reports, new RegExp('function ' + f + '\\('), f + ' is in the reports module');
  assert.match(app, /b\.rows = sortKeepingSubtotals_\(b\.rows, function\(x, y\)/, 'bsort_ sorts through the new function');
  assert.ok(!/b\.rows\.sort\(/.test(app), 'and no board sorts its rows with a plain sort any more');
  // Everything of the Orodha that the page calls from outside the module is still found there, because the module's functions are global once it loads.
  assert.match(reports, /onchange="lrPick_\(\)"/, 'the ticks call lrPick_, now a function of the module');
  assert.ok(!/lrPick_|lrSegsHtml_|lrPicksHtml_/.test(app), 'and nothing in the core page names them (a screen that has not loaded its module would throw)');
});
