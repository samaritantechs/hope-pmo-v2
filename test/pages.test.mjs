/* THE PAGES MUST PARSE.
 *
 * This file exists because of one afternoon: a comment was pasted over the closing brace of an
 * `if` block in public/app.html, `npm test` stayed green -- every test here exercises the API,
 * and nothing had ever read the front end -- and the portal went out with a page whose script
 * could not be parsed at all. Not a wrong figure on one tab: NOTHING ran. The sign-in box
 * spun forever, and from the outside that looks exactly like a database that has stopped
 * answering, which is where the search went first while the fault sat in a file that had just
 * been deployed.
 *
 * There is no build step in this system -- public/*.html is served exactly as written -- so
 * nothing between the edit and two hundred people stood in the way. This is that missing step,
 * and it is deliberately the cheapest possible one: every inline <script> in every page is
 * handed to the same parser the browser uses, and a page that will not parse fails the suite.
 *
 * It proves only that the page PARSES. It cannot tell you the screen is right. That is worth
 * saying plainly, because the failure it catches is the one that makes every other test's
 * greenness meaningless.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';
import { STAFF_WORDS, findWords } from './staff-words.mjs';

const PUBLIC = new URL('../public/', import.meta.url).pathname;
/* THE PORTAL IS THE CORE PAGE PLUS ITS TAB-OPENED MODULES (public/mod/*.js, fetched by modLoad_
   in app.html the first time one of their tabs opens). appSrc() is the two read as one text,
   core first, so every slice that starts and ends inside one module still works; a slice that
   starts in a module and ends in the core bounds itself with page('name') instead. */
const appCore = () => readFileSync(join(PUBLIC, 'app.html'), 'utf-8');
const MODS = ['deduct', 'advance', 'leave', 'accom', 'bonus', 'hopeadmin', 'fofeedback', 'finance', 'legal', 'adjust', 'imprest', 'devices', 'admin', 'bonusplan', 'present', 'loan', 'reports', 'fraud', 'checklist', 'annual', 'hopeai', 'writeoff', 'points', 'recomm', 'visitchk', 'bundle', 'bundlerep', 'fleet'];
const page = name => readFileSync(join(PUBLIC, 'mod', name + '.js'), 'utf-8');
const appSrc = () => appCore() + '\n' + MODS.map(page).join('\n');
const scratch = mkdtempSync(join(tmpdir(), 'pages-'));

/** Inline scripts only. A <script src=...> is somebody else's file, and a JSON or template
    block is not JavaScript -- feeding either to the parser would fail for the wrong reason. */
function inlineScripts(html) {
  const out = [];
  const re = /<script([^>]*)>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    const attrs = m[1] || '';
    if (/\bsrc\s*=/i.test(attrs)) continue;
    const type = (attrs.match(/\btype\s*=\s*["']?([^"'\s>]+)/i) || [])[1];
    if (type && !/^(text\/javascript|application\/javascript|module)$/i.test(type)) continue;
    out.push({ code: m[2], module: /^module$/i.test(type || '') });
  }
  return out;
}

const pages = readdirSync(PUBLIC).filter(f => f.endsWith('.html')).sort();
assert.ok(pages.length, 'there are pages to check');

for (const page of pages) {
  test(`public/${page}: every inline script parses`, () => {
    const html = readFileSync(join(PUBLIC, page), 'utf8');
    const blocks = inlineScripts(html);
    assert.ok(blocks.length, `${page} has at least one inline script`);
    blocks.forEach((b, i) => {
      const file = join(scratch, `${page}.${i}.${b.module ? 'mjs' : 'js'}`);
      writeFileSync(file, b.code);
      try {
        execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
      } catch (e) {
        const why = String((e.stderr && e.stderr.toString()) || e.message)
          .split('\n').slice(0, 6).join('\n');
        assert.fail(`public/${page} script #${i} will not parse -- the whole page is dead in a `
          + `browser, not just this feature:\n${why}`);
      }
    });
  });
}

/* The service worker is served to every phone and decides what they see when offline. A syntax
   error there does not break the page outright, which is worse: it fails silently and the
   caching everybody depends on quietly stops happening. */
test('public/sw.js parses', () => {
  execFileSync(process.execPath, ['--check', join(PUBLIC, 'sw.js')], { stdio: 'pipe' });
});

/* =====================================================================================
   AND TWO RULES OF THE PAGE, RUN RATHER THAN GREPPED FOR.
   =====================================================================================
   Parsing is the cheapest possible guard and it says nothing about behaviour. These two rules
   are worth more than a regex because both are easy to break silently:

     the red line on a count column  -- "those below average in grand total row marked red".
                                       On a percentage column the total row IS the line; on a
                                       column of COUNTS it cannot be, because every team is
                                       below the sum of all teams and the whole table would go
                                       red. The line has to be the average team.
     a board's sortable headers      -- "column headers sortable". The main list has sorted on
                                       its headers since the beginning and the chipped boards
                                       never did.

   The functions are pure -- no DOM, no network -- so they are lifted out of the page and run
   as themselves, against the same stubs the page gives them. */
function liftFromApp(names) {
  const src = appSrc();
  const grab = re => {
    const m = src.match(re);
    assert.ok(m, 'app.html no longer contains ' + re + ' -- the extractor needs updating');
    return m[0];
  };
  const code = [
    'var BOARDS = {}; var S = { targets:{}, cols:[], rows:[] };',
    'function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g, function(c){'
      + ' return {"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;"}[c]; }); }',
    'function isNum(c){ return c.kind==="num"||c.kind==="money"||c.kind==="pct"||c.kind==="dur"; }',
    'function cellHtml(r,c){ var v = c.get?c.get(r):r[c.key]; return esc(v==null?"":v); }',
    'var NAME_KEYS = {}; var AVG_KEYS = ["avgPct"];',
    'function targetOf_(){ return null; }',
    grab(/function colourCtx_\(cols, tot, rows\)\{[\s\S]*?\n\}/),
    grab(/function pctClass_\(r, c, ctx\)\{[\s\S]*?\n\}/),
    grab(/function cellCls_\(r, c, ctx\)\{[\s\S]*?\n\}/),
    grab(/function tableSimple\(rows, cols, totalRow, boardId\)\{[\s\S]*?\n\}/),
    'return {' + names.map(n => n + ': ' + n).join(', ') + ', BOARDS: BOARDS };',
  ].join('\n');
  return new Function(code)();
}

/* The REAL colour rule, with the REAL NAME_KEYS/AVG_KEYS/targetOf_ -- liftFromApp() above
   stubs all three out (NAME_KEYS = {}, targetOf_ => null) to isolate colourCtx_/cellCls_ from
   the rest of the page, which is wrong for proving that a NAME column actually reddens: that
   depends on NAME_KEYS really holding the key, and on targetOf_ really resolving a target. */
function liftColourRule() {
  const src = appSrc();
  const grab = re => {
    const m = src.match(re);
    assert.ok(m, 'app.html no longer contains ' + re + ' -- the extractor needs updating');
    return m[0];
  };
  const code = [
    'var S = { targets: { col: 90, rec: 120, ecol: 95 } };',
    grab(/var NAME_KEYS = \{[\s\S]*?\};/),
    grab(/var AVG_KEYS = \[[\s\S]*?\];/),
    grab(/function targetOf_\(c\)\{[\s\S]*?\n\}/),
    grab(/function colourCtx_\(cols, tot, rows\)\{[\s\S]*?\n\}/),
    grab(/function pctClass_\(r, c, ctx\)\{[\s\S]*?\n\}/),
    grab(/function cellCls_\(r, c, ctx\)\{[\s\S]*?\n\}/),
    'return { colourCtx_: colourCtx_, pctClass_: pctClass_, cellCls_: cellCls_, targetOf_: targetOf_, NAME_KEYS: NAME_KEYS };',
  ].join('\n');
  return new Function(code)();
}

/* weeklyLeaderBoards(d), lifted with board() stubbed to CAPTURE its arguments rather than
   render HTML -- the real col()/money()/pct() so the figures in a captured board are the
   real ones, never a stand-in that happens to pass. The builders live in their own module
   (public/mod/wkroles.js, handbook Part 260), which is RUN whole on those helpers. */
function liftWeeklyLeaderBoards() {
  const src = appSrc();
  const grab = re => {
    const m = src.match(re);
    assert.ok(m, 'app.html no longer contains ' + re + ' -- the extractor needs updating');
    return m[0];
  };
  const code = [
    'var BOARDS_CAPTURED = [];',
    'function board(id, title, sub, rows, cols, totalRow){ BOARDS_CAPTURED.push({id:id, title:title, sub:sub, rows:rows, cols:cols, totalRow:totalRow}); return ""; }',
    // One line, with a nested object literal of its own -- [^\n]*\}, greedy, backtracks to
    // the LAST brace on the line (the function's true close), not the first one it meets.
    grab(/function col\(key, label, kind\)\{[^\n]*\}/),
    grab(/function money\(n\)\{[\s\S]*?\}/),
    grab(/function pct\(v\)\{[\s\S]*?\n\}/),
    page('wkroles'),
    'return { weeklyLeaderBoards: weeklyLeaderBoards, weeklyCreditMonthly: weeklyCreditMonthly,'
      + ' captured: function(){ return BOARDS_CAPTURED; } };',
  ].join('\n');
  return new Function(code)();
}

test('a count column goes red below the AVERAGE TEAM, never below the grand total', () => {
  const M = liftFromApp(['colourCtx_', 'cellCls_']);
  // 6, 3 and 0 applications: the average team brought in three.
  const rows = [{ team: 'BUSY', total: 6 }, { team: 'MIDDLE', total: 3 }, { team: 'QUIET', total: 0 }];
  const cols = [{ key: 'team', label: 'Team' },
    { key: 'total', label: 'Total', kind: 'num', meanFloor: true }];
  const ctx = M.colourCtx_(cols, { team: '', total: 9 }, rows);
  assert.equal(ctx.floors.total, 3, 'the line is the mean across the rows, not the 9 in the total row');
  assert.equal(M.cellCls_(rows[0], cols[1], ctx), '', 'above the average team: not red');
  assert.equal(M.cellCls_(rows[1], cols[1], ctx), '', 'exactly on the line: "below" is strict');
  assert.equal(M.cellCls_(rows[2], cols[1], ctx), 'bad', 'below it: red');
});

test('a chipped board draws sortable headers, and the total row is never painted red', () => {
  const M = liftFromApp(['tableSimple']);
  const rows = [{ team: 'BUSY', total: 6 }, { team: 'QUIET', total: 0 }];
  const cols = [{ key: 'team', label: 'Team' },
    { key: 'total', label: 'Total', kind: 'num', meanFloor: true }];
  M.BOARDS.b1 = { rows, cols, sort: 'total', asc: false };
  const html = M.tableSimple(rows, cols, { team: '', total: 6 }, 'b1');
  assert.ok(/data-bsort="team"/.test(html) && /data-bsort="total"/.test(html),
    'every column header must be clickable to sort');
  assert.ok(/data-bid="b1"/.test(html), 'and must say which board it belongs to');
  assert.ok(/>Total ↓</.test(html), 'the sorted column shows its direction');
  // Without a board id nothing is sortable -- boards that never opted in are unchanged.
  assert.equal(/data-bsort/.test(M.tableSimple(rows, cols, null)), false);
  /* THE TOTAL ROW IS NOT A TEAM. Painting it against its own average would put a red figure
     under a column and mean nothing at all. */
  const totrow = html.slice(html.indexOf('totrow'));
  assert.equal(/ bad/.test(totrow), false, 'the JUMLA row carries no red');
});

/* =====================================================================================
   THE UPLOAD SLICES ITSELF DOWN WHEN THE DATABASE IS SLOW.
   =====================================================================================
     "Uploading is running out of time server error so were not obeying the rule"

   Two thousand rows a request was chosen when the database answered normally. It does not:
   the same instance now takes SIXTEEN SECONDS to add three million integers with no table
   behind it. The upload clock on the server can stand the housekeeping down; it cannot make
   the WRITE smaller, because the write is the upload. Only the page can send less.

   Run, not grepped for -- the three properties that matter are all silent when broken:
   every row arrives exactly once, a timed-out slice is re-sent rather than lost or doubled,
   and every slice keeps ONE batch id (twelve batches would be read as a twelfth of the file,
   with every figure quietly too low). */
function liftSlicer() {
  const src = readFileSync(join(PUBLIC, 'upload.html'), 'utf8');
  const grab = re => {
    const m = src.match(re);
    assert.ok(m, 'upload.html no longer contains ' + re + ' -- the extractor needs updating');
    return m[0];
  };
  const code = [
    grab(/var UPLOAD_SLICE_ROWS = \d+;/), grab(/var SLICE_MIN_ROWS = \d+;/),
    grab(/var SLICE_SLOW_MS = \d+;/), grab(/function sliceTimedOut_\(e\)\{[\s\S]*?\n\}/),
    grab(/function sendInSlices_\([\s\S]*?\n\}\n(?=\n)/),
    'return sendInSlices_;',
  ].join('\n');

  /** Drive the slicer against a fake network whose speed and failures we choose. */
  return (rowCount, behave) => {
    const calls = [];
    let now = 0;
    const clock = { now: () => now };
    const fetch = async (url, opt) => {
      const body = JSON.parse(opt.body);
      const n = body.rows.length - 1;                       // every slice carries the header
      const t = behave(n, calls.length);
      now += t.ms;
      calls.push({ n, part: body.part, ok: t.ok });
      return t.ok
        ? { r: { status: 200, body: { ok: true, inserted: n } } }
        : { r: { status: 500, body: { ok: false,
            error: t.error || 'Seva imechukua muda mrefu mno — HTTP 504' } } };
    };
    const send = new Function('fetch', 'readJson_', 'uuid_', 'Date', code)(
      fetch, x => Promise.resolve(x.r), () => 'one-batch-id', clock);
    const rows = [['A', 'B']].concat(Array.from({ length: rowCount }, (_, i) => ['r' + i, i]));
    return send('', 'CODE', 'defaulters-current', {}, rows, null)
      .then(res => ({ calls, body: res.r ? res.r.body : res.body }));
  };
}

test('a healthy database keeps the full slice, and the last part is flagged last', async () => {
  const drive = liftSlicer();
  const { calls, body } = await drive(9000, () => ({ ms: 5000, ok: true }));
  assert.deepEqual(calls.map(c => c.n), [2000, 2000, 2000, 2000, 1000]);
  assert.equal(body.inserted, 9000, 'every row, counted once');
  const last = calls[calls.length - 1].part;
  assert.ok(last.index >= last.total - 1,
    'the server decides isLast from index >= total - 1; a resized plan must still land on it, '
    + 'or the register is never rebuilt and the phones never get the new data stamp');
  assert.equal(new Set(calls.map(c => c.part.id)).size, 1, 'one batch, not five');
});

test('a slow database is answered with smaller slices, and still delivers every row', async () => {
  const drive = liftSlicer();
  const { calls, body } = await drive(9000, () => ({ ms: 32000, ok: true }));
  assert.deepEqual(calls.slice(0, 4).map(c => c.n), [2000, 1000, 500, 250],
    'halving as it goes, rather than after it has already failed');
  assert.equal(calls[calls.length - 1].n <= 250, true, 'and it does not grow back mid-file');
  assert.equal(body.inserted, 9000);
  assert.equal(new Set(calls.map(c => c.part.id)).size, 1);
});

test('a slice that ran out of time is re-sent smaller -- never lost, never doubled', async () => {
  /* A cancelled statement is rolled back whole and a killed function wrote nothing it had not
     already committed, so the rows that slice was carrying are not in the database. Re-sending
     them cannot double anything, and NOT re-sending them would leave a hole in the deck that
     nothing on any screen would ever say was there. */
  const drive = liftSlicer();
  let failures = 0;
  const { calls, body } = await drive(6000,
    (n, i) => (i === 1 && failures++ < 1 ? { ms: 60000, ok: false } : { ms: 5000, ok: true }));
  assert.equal(calls.filter(c => !c.ok).length, 1, 'one slice failed');
  assert.equal(body.inserted, 6000, 'and all six thousand rows still arrived, exactly once');
  assert.equal(new Set(calls.map(c => c.part.id)).size, 1);
});

test('a file small enough for one request is still sent whole, unsliced', async () => {
  const drive = liftSlicer();
  const { calls } = await drive(1500, () => ({ ms: 1000, ok: true }));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].part, undefined, 'no part block at all -- the ordinary case is unchanged');
});

test('only a TIMEOUT buys a smaller slice; a bad file fails at once and says why', async () => {
  /* A missing column or a rejected date fails identically at every size. Halving four times
     over would take four times as long to tell somebody what is actually wrong with the file. */
  const drive = liftSlicer();
  let calls = 0;
  await assert.rejects(
    () => drive(6000, () => {
      calls++;
      return { ms: 1000, ok: false, error: 'column "REF#" could not be read in this file' };
    }),
    e => /REF#/.test(String(e.message)));
  assert.equal(calls, 1, 'it did not sit there halving a file the database will never accept');
});

/* =====================================================================================
   TICKING ROWS -- "no bulk tick/selct checkboxes on the left".
   =====================================================================================
   The whole risk in this change is ALIGNMENT. Three separate places grew a cell -- the
   header, every body row, and the JUMLA row -- and if any one of them is missed the table
   skews by a column and every figure sits under the wrong heading. That is a bug somebody
   would act on, so it is pinned here rather than left to be noticed on screen.

   The picking itself is a set of row KEYS, not row positions, which is what lets a tick
   survive a sort or a search. */
function liftTable(names, state) {
  const src = appSrc();
  const grab = re => {
    const m = src.match(re);
    assert.ok(m, 'app.html no longer contains ' + re + ' -- the extractor needs updating');
    return m[0];
  };
  const code = [
    'var S = ' + JSON.stringify(state) + ';',
    'function esc(s){ return String(s==null?"":s).replace(/[&<>"]/g, function(c){'
      + ' return {"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;"}[c]; }); }',
    'function isNum(c){ return c.kind==="num"||c.kind==="money"||c.kind==="pct"; }',
    'function cellHtml(r,c){ var v = c.get?c.get(r):r[c.key]; return esc(v==null?"":v); }',
    'function autoTotals(){ return null; }',
    'function colourCtx_(){ return { floors:{}, avgCol:null }; }',
    'function cellCls_(){ return ""; }',
    'function pickPaintCount_(){}',
    grab(/function pickOn_\(\)\{[\s\S]*?\n\}/),
    grab(/function pickKeyOf_\(r\)\{[\s\S]*?\n\}/),
    grab(/function pickHas_\(r\)\{[\s\S]*?\n\}/),
    grab(/function tableHtml\(rows, cols, onRow\)\{[\s\S]*?\n\}/),
    'return {' + names.map(n => n + ': ' + n).join(', ') + '};',
  ].join('\n');
  return new Function(code)();
}

const countTag = (html, tag) => (html.match(new RegExp('<' + tag + '[ >]', 'g')) || []).length;

test('a table without ticks is exactly the table it always was', () => {
  const M = liftTable(['tableHtml'], { pickKey: null, pick: {}, sort: '', asc: false });
  const html = M.tableHtml([{ imei: '1', v: 2 }], [{ key: 'imei', label: 'IMEI' }, { key: 'v', label: 'V' }], null);
  assert.equal(countTag(html, 'th'), 3, 'S/N and the two columns, and no tick column');
  assert.ok(!/data-pick/.test(html), 'nothing about picking reaches a tab that did not ask for it');
});

test('ticking adds ONE cell to the header and to every row, and keeps them level', () => {
  const M = liftTable(['tableHtml'], { pickKey: 'imei', pick: { '351388334583296': true }, sort: '', asc: false });
  const rows = [{ imei: '351388334583295', v: 1 }, { imei: '351388334583296', v: 2 }];
  const cols = [{ key: 'imei', label: 'IMEI' }, { key: 'v', label: 'V' }];
  const html = M.tableHtml(rows, cols, function () {});

  assert.equal(countTag(html, 'th'), 4, 'the tick column, S/N and the two columns');
  const bodyRows = html.split('<tr').filter(x => /data-i=/.test(x));
  assert.equal(bodyRows.length, 2);
  for (const tr of bodyRows) {
    assert.equal(countTag('<tr' + tr.split('</tr>')[0], 'td'), 4, 'every row matches the header, cell for cell');
  }
  // The tick is checked from S, so it survives a re-render after a sort or a search.
  assert.ok(/data-pick="351388334583296"[^>]*checked/.test(html), 'a ticked row comes back ticked');
  assert.ok(/data-pick="351388334583295"(?![^>]*checked)/.test(html), 'and an unticked one does not');
  assert.ok(/data-pickall/.test(html), 'with a master tick in the header');
});

/* ONE COMMAND PER COPY BOX, and the bench cost that says why.
   -------------------------------------------------------------------------------------
   The single-handset token drawer used to hand over two adb commands in one textarea with
   "run them in this order" written above it. A terminal does not read notes. Pasted into
   cmd, the first line runs and the second lands in the type-ahead buffer, where its echo
   interleaves with the first command's output and it never executes:

     ... -e token 1ea6d5bf...com.samaritantechs.hooploanlock/.LockAdmin was already an admin

   No "Broadcasting:", no "Broadcast completed:", no result code -- nothing enrolled, and
   nothing on screen saying so. The operator reads the first command's answer as the answer
   to both. So each command gets its own box and its own button. */
test('the bench is never handed two adb commands in one copy box', () => {
  const src = appSrc();
  assert.ok(!/\\n'\s*\+\s*'adb /.test(src),
    'a copied block that starts a second adb command on a new line');
  assert.ok(!/adb [^'"\n]*\\n\s*adb /.test(src),
    'two adb commands inside one string literal');
});

/* AND EVERY ENROL BROADCAST CARRIES --include-stopped-packages.
   A freshly installed app sits in Android's STOPPED state and receives no broadcast at all
   without it. `am` then prints "Broadcast completed: result=0" -- no result code, no
   message, nothing in logcat -- which reads exactly like success while nothing happened. */
test('every enrol broadcast the portal writes carries --include-stopped-packages', () => {
  const src = appSrc();
  const casts = src.match(/adb shell am broadcast[^;]*/g) || [];
  assert.ok(casts.length >= 2, 'the batch command and the single-handset one');
  for (const c of casts) {
    assert.ok(c.includes('--include-stopped-packages'),
      'a broadcast without it answers result=0, which reads as success: ' + c.slice(0, 60));
  }
});

/* A SETTING NOBODY CAN FIND IS A SETTING NOBODY HAS.
   -------------------------------------------------------------------------------------
     "I cant see where to edit this 'Simu hii ni mali ya hope...' at locking"

   Every word on the locked screen came from `settings` and always had -- and not one of them
   could be reached. The Settings page lists the rows that EXIST, so a key never written has
   nothing to click, and the only way in was the key/value drawer, which needs the exact
   string typed from memory. The server read five keys the portal never offered.

   So: every key the beat reads for that screen must appear in SETTINGS_GROUPS. Hoop learned
   the same lesson on 27 Aug 2026 and pinned it the same way. */
test('every setting the locked screen reads can be found on the Settings page', () => {
  const core = readFileSync(new URL('../api/_lib/device-core.js', import.meta.url).pathname, 'utf8');
  const app = appSrc();

  const block = core.match(/const LOCK_SETTINGS = \[([\s\S]*?)\];/);
  assert.ok(block, 'LOCK_SETTINGS should still be a literal array in device-core.js');
  const keys = [...block[1].matchAll(/'([A-Z0-9_]+)'/g)].map(m => m[1]);
  // 4, since DEVICE_LOCK_REASON was dropped: "DROP THE REASON FILLING AND ITS DATA SINCE
  // THE MESSAGE IS ENOUGH" -- a self-lock's reason line is blank now, on purpose.
  assert.ok(keys.length >= 4, 'expected the lock screen to read several settings, got ' + keys.length);

  const groups = app.slice(app.indexOf('var SETTINGS_GROUPS'), app.indexOf('function settingsGroupCard_'));
  for (const k of keys) {
    assert.ok(groups.includes("key:'" + k + "'"),
      k + ' is read on every beat but cannot be edited anywhere on the Settings page');
  }
});

/* SAME RULE, ONE MORE SETTING: DEVICE_SHIFT_PARTNER.
   Not a LOCK_SETTINGS key -- deviceList reads it, not the beat -- so the guard above never
   sees it. Written by hand rather than folding it into that scanner, because this is the
   only setting of its kind so far and a second scanner earns its keep once there are two. */
test('the shift partner address can be edited on the Settings page', () => {
  const core = readFileSync(new URL('../api/_lib/portal-core.js', import.meta.url).pathname, 'utf8');
  const app = appSrc();
  assert.ok(core.includes("'DEVICE_SHIFT_PARTNER'"), 'deviceList should still read this setting');
  const groups = app.slice(app.indexOf('var SETTINGS_GROUPS'), app.indexOf('function settingsGroupCard_'));
  assert.ok(groups.includes("key:'DEVICE_SHIFT_PARTNER'"),
    'DEVICE_SHIFT_PARTNER is read by the server but cannot be edited anywhere on the Settings page');
});

/* THE OWNER'S TARGETS FOR EACH TEAM CAN BE EDITED ON THE SETTINGS PAGE (handbook Part 157) -- "Targets per team" · "Sales 7+ customers per day amount of
   5m+ per day" · "Early col 90%+ per day" · "Collection 100%" · "Recovery 120% with amounts from 700k+" · "Portifolio calls 300+ per day" (the owner,
   25 Nov 2026). Claudian-PMO reads seven rows; every one of them is a field of the sales-targets group, so nobody has to type a key from memory,
   and the four rows of the owner's own show their numbers as the value to start from. */
test('the targets Claudian-PMO quotes can all be found on the Settings page, the four of the owner\'s own with their numbers', () => {
  const app = appSrc();
  const groups = app.slice(app.indexOf('var SETTINGS_GROUPS'), app.indexOf('function settingsGroupCard_'));
  for (const k of ['TARGET_EARLY_COL_PCT', 'TARGET_COL_PCT', 'TARGET_REC_PCT']) assert.ok(groups.includes("key:'" + k + "'"), k + ' is on the Settings page');
  for (const [k, d] of [['TARGET_SALES_CUSTOMERS_DAILY', '7'], ['TARGET_SALES_AMOUNT_DAILY', '5000000'], ['TARGET_REC_AMOUNT', '700000'], ['TARGET_CALLS_DAILY', '300']]) {
    const m = groups.match(new RegExp("key:'" + k + "',[^}]*?dflt:'(\\d*)'"));
    assert.ok(m, k + ' is a field of the sales-targets group');
    assert.equal(m[1], d, k + ' starts at the owner\'s number');
  }
  assert.match(app, /Malengo yanayotumika \(kila timu\) \/ Targets in use \(each team\)/, 'the Claudian-PMO card says which targets it is using');
});

/* THE ILIYONASIA PICKER MAY ONLY OFFER WHAT THE SERVER WILL ACCEPT.
   -----------------------------------------------------------------------------------
   Reported from the desk with a payment already typed in: report date, team, 500,000,
   a ref and a reason, Hifadhi -- and only then "Chagua aina ya ripoti. / target must be
   one of: expected-initial, expected-current". The two arrears books had retired and the
   server stopped accepting them, but both selects still drew every key of
   ADJ_TARGET_LABELS, so a retired book sat in the list looking live.

   All four books are accepted again, so today the two lists happen to agree -- which is
   exactly when a guard like this stops being checked and starts rotting. It stays because
   the DIRECTION of the dependency is the point: the picker reads the server's `targets`,
   and the list in the page is a fallback for an old server, not a second opinion. Whoever
   withdraws or adds a book next changes ADJ_TARGETS and this test tells them where the
   page's copy of it lives. */
test('the adjustments picker is built from the server\'s live targets, not from the labels', () => {
  const app = appSrc();
  const view = page('adjust');

  assert.ok(view.includes('d.targets'),
    'the picker should take its options from the server\'s `targets`');
  assert.ok(!/<select id="adjTarget">'\s*\+\s*Object\.keys\(ADJ_TARGET_LABELS\)/.test(view),
    'the NEW adjustment picker must draw the server\'s targets, not every label');
  assert.ok(!/<select id="adjEditTarget">'\s*\+\s*Object\.keys\(ADJ_TARGET_LABELS\)/.test(view),
    'the EDIT picker must not draw every label either');

  /* Every book the server accepts has to be nameable on a row, whatever the picker offers. */
  const labels = app.slice(app.indexOf('var ADJ_TARGET_LABELS'), app.indexOf('var ADJ_COUNT_LABELS'));
  for (const k of ['expected-initial', 'expected-current', 'defaulter-initial', 'defaulter-current']) {
    assert.ok(labels.includes("'" + k + "'"), k + ' must be nameable on a row');
  }

  /* THE SERVER'S LIST AND THE PAGE'S FALLBACK, SIDE BY SIDE. Read ADJ_TARGETS out of
     portal-core.js and require the page to fall back to exactly those keys -- so a book
     added or withdrawn on the server can never leave an old-server fallback naming a
     different set. */
  const core = readFileSync(new URL('../api/_lib/portal-core.js', import.meta.url).pathname, 'utf8');
  const decl = core.match(/const ADJ_TARGETS = \[([^\]]*)\]/);
  assert.ok(decl, 'ADJ_TARGETS should still be a literal list in portal-core.js');
  const served = decl[1].split(',').map(s => s.trim().replace(/^'|'$/g, '')).filter(Boolean);
  assert.deepStrictEqual(served,
    ['expected-initial', 'expected-current', 'defaulter-initial', 'defaulter-current'],
    'all four books are accepted -- update the page fallback in the same commit as this list');
  assert.ok(view.includes('[' + served.map(k => "'" + k + "'").join(', ') + ']'),
    'the page should fall back to the same books when an older server sends no targets');
});

/* THE REF FIELD MUST NEVER BE LABELLED OPTIONAL.
   -----------------------------------------------------------------------------------
     "REF no on iliyonasia is not optional. remove (hiari / optional)"
   A row with no ref cannot be attributed to a commission customer -- the register's own
   "no-ref" countState exists to flag exactly that outcome -- so a label reading "hiari /
   optional" told the person typing the opposite of what the register does the moment they
   save without one. This does not reach for the Team field beside it, which is genuinely
   optional (a blank team applies the row to the whole book) and stays labelled that way. */
test('the REF field on the new-adjustment form is never labelled optional', () => {
  const app = appSrc();
  const view = page('adjust');
  assert.ok(!/id="adjRef"[^>]*>[\s\S]{0,2}<\/div>[\s\S]{0,400}hiari \/ optional/.test(view) &&
    !/REF[^<]*\(hiari \/ optional\)/.test(view),
    'the REF label must not read "hiari / optional" anywhere on the new-adjustment form');
  assert.ok(/id="adjRef"/.test(view), 'the ref input should still exist');
  // The Team field's own "optional" label is untouched by this -- it says a real thing.
  assert.ok(/Timu \/ Team \(hiari \/ optional\)/.test(view),
    'Team stays labelled optional -- a blank team applies the row to the whole book');
});

/* THE RECOVERY-BY-OFFICER SLIDE'S HEADER MUST NAME THE DAY THE FIGURE BESIDE IT ACTUALLY IS.
   -----------------------------------------------------------------------------------
     "am seeing the header saying yesterday on screen here so am confused b/se i know we using
      todays"
   b.recToday (officerBoards, portal-core.js) divides by TODAY's uncollected on every weekday
   and the WEEK's at the weekend -- "everywhere uses jana except only where there is recovery
   officers ... presentation by rec officer". This slide's own label logic was never moved when
   that rule was fixed, so Tuesday through Friday it kept captioning today's own figure
   "Uncollected (yesterday)". There is no "yesterday" case left in it at all now. */
test('the Recovery-by-officer presentation slide never labels today\'s figure "yesterday"', () => {
  const app = appSrc();
  const view = app.slice(app.indexOf('function presSlides'), app.indexOf('function presApply'));
  assert.ok(/recBasis = d\.weekday === 'SAT' \|\| d\.weekday === 'SUN' \? 'week' : 'today'/.test(view),
    'Mon-Fri all read "today", weekend reads "week" -- matching recToday\'s own basis exactly');
  assert.ok(!/recUncolLabel = recBasis === 'week' \? 'Uncollected \(week\)'\s*\n?\s*: recBasis === 'today'/.test(view),
    'no three-way label branch left -- there is no jana case for this slide to fall into');
  assert.equal((view.match(/'Uncollected \(yesterday\)'/g) || []).length, 0,
    'no weekday on this slide reads a jana denominator -- recToday is today\'s, every weekday');
});

/* AND AUTOSORT THAT SLIDE BY WEEKLY REC %, NOT THE AMOUNT.
   -----------------------------------------------------------------------------------
   recBoard (officerBoards, portal-core.js) orders b.recWeek by recovered TZS, right for a
   board someone is paid on -- but on a wall the sum favours whoever holds the biggest book,
   not whoever is doing best at shrinking it. The presentation slide re-sorts its OWN copy of
   the rows by `pct` (the week's Rec %) before slicing to twelve, so the officers a room
   actually wants to see -- the best percentages -- are the ones that survive the cut. */
test('the Recovery-by-officer presentation slide is ranked by weekly Rec %, not the amount', () => {
  const app = appSrc();
  const view = app.slice(app.indexOf('function presSlides'), app.indexOf('function presApply'));
  const recBlock = view.slice(view.indexOf('var recRows ='), view.indexOf('slides.push({ id:\'recovery\''));
  assert.ok(/\.sort\(function\(a, b2\)\{ return \(b2\.pct == null \? -1 : b2\.pct\) - \(a\.pct == null \? -1 : a\.pct\)/.test(recBlock),
    'recRows is sorted descending on .pct (the week\'s Rec %) before the slide slices to 12');
  // recRows.slice(0,12) must run AFTER the sort, not before it -- a sort applied to the
  // already-cut twelve would still be amount-ranked underneath.
  assert.ok(/\.sort\([\s\S]*?\);\s*\n\s*slides\.push/.test(view.slice(view.indexOf('var recRows ='))),
    'the sort must land before the slide is pushed, so the cut to 12 happens on the sorted list');
});

/* THE UNASSIGNED-TEAMS CAPTION, EACH UNIT'S LINE UNDER ITS OWN SLIDE -- "add a caption below
   of unassigned teams, ill need to always notice them from there" put all three lines under
   the collection slide; "take the unassigned lists text beneath to their respective 3 slides
   not all in collection, col in col, rec in rec and early col in early col" moves each line
   under the slide it is about. */
test('each unit slide carries its own unassigned-teams line, drawn under its total', () => {
  const app = appSrc();
  const view = app.slice(app.indexOf('function presSlides'), app.indexOf('function presApply'));
  /* Six captions on the deck: the three unit slides' (the early and collection ones also
     carrying their Count 1 note -- a step not done is said on the screen that expected it), the
     legal recovery slide's source line, the legal officers' calls slide's (Part 141: what
     recovery by phone is, who waits for the later file, how many legal phones are silent) and,
     since 29 Nov (Part 172), the HOPE Calls slide's, which says what its five figures count.
     One "Unassigned:" heading, in uaCap, used thrice. */
  assert.equal((view.match(/caption:/g) || []).length, 6, 'six slides with a caption');
  assert.equal((view.match(/Unassigned:/g) || []).length, 1, 'one heading, in uaCap');
  assert.equal((view.match(/caption: uaCap\(/g) || []).length, 3, 'under three slides');
  const rec = view.slice(view.indexOf("id:'recovery'"), view.indexOf("id:'early'"));
  const early = view.slice(view.indexOf("id:'early'"), view.indexOf("id:'pmo'"));
  const pmo = view.slice(view.indexOf("id:'pmo'"), view.indexOf("id:'dayprog'"));
  assert.ok(/caption: uaCap\('Rec', ua\.rec\)/.test(rec), 'rec in rec');
  assert.ok(/caption: uaCap\('Early col', ua\.early\)\s*\n\s*\+ \(function\(\)\{\s*\n\s*var n = count1Note_\(/.test(early), 'early col in early col, its Count 1 note beneath');
  assert.ok(/caption: uaCap\('Col', ua\.col\)\s*\n/.test(pmo) && /count1Note_\(/.test(pmo), 'col in col, its Count 1 note beneath');
  assert.ok(!/ua\.early|ua\.rec/.test(pmo) && !/ua\.col|ua\.rec/.test(early) && !/ua\.early|ua\.col/.test(rec), 'no slide carries another unit\'s line');
  /* "between Teams and J3 columns on the PMO Collection (Todays collection) table at
     presentation, add count 1 column too (always the count 1 left of the current day)" */
  /* "Add Tt Count (total count) column after count 1 column just rename the columns into C1 LEO and TC LEO, for space purposes" (25 Nov 2026,
     Part 164, addendum 4): the Count 1 is C1 LEO and the total count TC LEO, in that order, still between Teams and J3. */
  // (the code only: a comment that tells the story names the old header, and a pin that a comment can satisfy or trip is no pin)
  const pmoCode = pmo.replace(/\/\*[\s\S]*?\*\//g, ''), earlyCode = early.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(/col\('teams','Teams','num'\), col\('count1','C1 LEO','num'\), col\('customers','TC LEO','num'\),\s*\n?\s*\{key:'ccPct', label:'CC% LEO', kind:'pct', from:\['paidOver','customers'\]\},\s*\n?\s*\{key:'pctJ3', label:'J3'/.test(pmoCode),
    'C1 LEO, TC LEO and CC% LEO sit between Teams and J3 on the PMO collection slide');
  assert.ok(!/Count 1 \(NC 1 leo\)/.test(pmoCode), 'the long name is gone from the slide');
  // and the caption says what the three short names are
  assert.ok(/C1 LEO = wateja wa N\.C 1 wanaodaiwa leo · TC LEO = jumla ya wateja wa leo \(total count\) · CC% LEO = wateja waliolipa \(wamelipa \+ wamezidisha\) kati ya jumla/.test(pmoCode)
    && /C1 LEO = today\\'s N\.C 1 customers still owing · TC LEO = all of today\\'s customers \(total count\) · CC% LEO = customers who have paid \(paid \+ overpaid\) among the total/.test(pmoCode),
    'the caption says what C1 LEO, TC LEO and CC% LEO are');
  // CC% is a headcount ratio with no colour target (nobody has set one): it is never banded green or red
  assert.ok(!/key:'ccPct'[^}]*target:/.test(pmoCode) && !/key:'ccPct'[^}]*target:/.test(earlyCode), 'CC% carries no colour target');
  assert.ok(/b\.unassignedTeams/.test(view), 'fed by officerBoards');
  const draw = app.slice(app.indexOf('function presDraw'), app.indexOf('function presProgGroup_'));
  assert.ok(/<\/tbody><\/table><\/div>';\s*\n\s*\/\/[^\n]*\n\s*if \(s\.caption\) body \+= '<div class="pcap">'/.test(draw),
    'drawn after the table and its total row');
});

/* THE JPG'S SCALE IS A SLOPE, NOT A CLIFF -- "The image quality has suddenly decreased into
   blurred.. I got a list of approximately 100 teams". saveJpg used to fall from 2x straight
   to 1x when the drawing would not fit at 2x; it now takes the largest scale the canvas budget
   allows, so a picture that cannot have 2x still gets 1.7x rather than 1x. */
test('the JPG export takes the largest scale the canvas budget allows, never a cliff to 1x', () => {
  const app = appSrc();
  const fn = app.slice(app.indexOf('function inkBox_'), app.indexOf("img.src = 'data:image/svg+xml"));
  assert.ok(/var sc = Math\.max\(1, Math\.min\(JPG_SCALE, 8000 \/ GW, 20000 \/ GH\)\);/.test(fn),
    'the scale is the budget divided by the drawing, capped at JPG_SCALE and floored at 1');
  assert.ok(!/\? JPG_SCALE : 1;/.test(fn), 'the two-value cliff is gone');
  // The arithmetic itself, as the browser will run it: a drawing that fits 2x gets 2x; one
  // that is 1.2x too wide for 2x gets ~1.66x, not 1x; one that is far too big gets exactly 1x.
  const scaleFor = (GW, GH) => { let sc = Math.max(1, Math.min(2, 8000 / GW, 20000 / GH)); return Math.floor(sc * 100) / 100; };
  assert.equal(scaleFor(3000, 6000), 2);
  assert.equal(scaleFor(4800, 6000), 1.66);
  assert.equal(scaleFor(3000, 30000), 1);
});

/* THE DASHBOARD ORODHA OPENS WITH THE OPM -- "add OPM column between S/N and team name". The
   S/N is the table engine's own first column, so OPM is the first declared one, then Team. */
test('the dashboard Orodha names the OPM before the team', () => {
  const app = appSrc();
  const dash = app.slice(app.indexOf('VIEWS.dashboard = function'), app.indexOf('THE MONTH REPORT --'));
  assert.ok(/S\.cols = \[[\s\S]*?byMonth\(ttl\(col\('opm','OPM'\)[^\n]*\)\),\s*\n\s*byMonth\(col\('team','Team'\)\),/.test(dash),
    'OPM is the first declared column, Team the second');
  assert.ok(/NAME_KEYS = \{[^}]*\bopm:1/.test(app), 'and OPM is a name cell, so it reddens with the team under the line');
});

/* THE THREE UNIT SLIDES SAY WHO IS LEFT, HOW MANY TEAMS, AND EVERY OFFICER'S CALLS.
   "put nos of remaining ... between teams and uncollected", "No of teams between officer and
   initial on recovery slide", "list all officers in the 3 units and format red the least actives". */
test('the early, recovery and calls slides carry the remaining count, the team count and every officer', () => {
  const app = appSrc();
  const view = app.slice(app.indexOf('function presSlides'), app.indexOf('function presApply'));
  const early = view.slice(view.indexOf("id:'early'"), view.indexOf("id:'pmo'"));
  /* And Count 1 between the two -- "Btn remaining and customers columns in early collection pmo
     slide add Count1 (to show the remaining count DS 1 among the all left ones)". */
  /* "having the columns short in both early and today col slides, we can add CC% (Count collection) to see percentage of paid customers (paid among
     total)" (25 Nov 2026, Part 164, addendum 4): the early slide's two counts are C1 KESHO and TC KESHO now (its list is tomorrow's), and CC% KESHO
     follows them, worked out in the total row from its own two parts. (Code only: the comment above them tells the old names.) */
  const earlyCode = early.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(/col\('teams','Teams','num'\),\s*\n?\s*col\('remaining','Wamebaki \/ Left','num'\), col\('count1','C1 KESHO','num'\), col\('customers','TC KESHO','num'\),\s*\n?\s*\{key:'ccPct', label:'CC% KESHO', kind:'pct', from:\['paidOver','customers'\]\},\s*\n?\s*col\('uncollected','Uncollected \(kesho\)','money'\)/.test(earlyCode),
    'remaining, C1 KESHO, TC KESHO and CC% KESHO sit between Teams and Uncollected on the early slide');
  assert.ok(!/Count 1 \(NC 1\)|Wateja \/ Customers/.test(earlyCode), 'the long names are gone from the early slide');
  assert.ok(/C1 KESHO = wateja wa N\.C 1 wanaodaiwa kwenye orodha ya kesho · TC KESHO = jumla ya wateja wa orodha hiyo · CC% KESHO = wateja waliolipa \(wamelipa \+ wamezidisha\) kati ya jumla/.test(earlyCode)
    && /C1 KESHO = N\.C 1 customers still owing on the next list · TC KESHO = all customers on it \(total count\) · CC% KESHO = customers who have paid \(paid \+ overpaid\) among the total/.test(earlyCode),
    'the early slide\'s caption says what its three short names are');
  assert.ok(/x\.count1 == null/.test(early) && /RUN-ME-039/.test(early),
    'a slide with no Count 1 figure says which file to run, rather than printing nought');
  const rec = view.slice(view.indexOf("id:'recovery'"), view.indexOf("id:'early'"));
  /* "The two columns are misbehaving": the pair before the today group is today's own deck
     pair, which Recovered today is the difference of -- never Monday's deck against today's
     (the wrong way round after a week of new defaulters) and never a five-day sum (billions). */
  assert.ok(/col\('officer','Officer'\), col\('teams','Teams','num'\),\s*\n?\s*col\('tInitial','Initial \(today\)','money'\), col\('tCurrent','Current \(today\)','money'\),\s*\n?\s*col\('tUncollected', recUncolLabel, 'money'\)/.test(rec),
    'the team count sits between Officer and Initial on the recovery slide, and the two decks drawn are today\'s own');
  // The pair is lifted off b.recToday onto the row (recRows, just above the slide).
  assert.ok(/tInitial: t\.initial, tCurrent: t\.current/.test(view), 'fed from recToday, the day\'s own pair');
  const calls = view.slice(view.indexOf('var callRows'), view.indexOf("id:'credit'"));
  const code_ = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');     // the code of a slice, a comment may name what was taken out
  assert.ok(/rows: callRows,/.test(calls), 'the calls slide lists every officer of the pool, not six at each end');
  assert.ok(!/callTop\.concat\(callLow\)/.test(view), 'the old twelve-row cut is gone');
  /* "Now from then we sort busiest and least active by calls" (the owner, 29 Nov 2026; Part 172, which takes back the rank of 25 Nov, Part 164 addendum 7): the rank
     is the server's, made of the portfolio numbers spoken to (test/present-calls-talk-order.test.mjs holds it end to end), so the mark for nobody-at-all follows the
     same key, and, where the database is not yet db/RUN-ME-092 (no such figure), the talk time the server then ranks by. */
  assert.ok(/i >= callPool\.length - 6 \|\| !\(Number\(pfOn \? x\.pfCalls : x\.duration\) \|\| 0\)/.test(calls), 'least active = bottom six or no portfolio call (no portfolio talk where the figure is not known)');
  assert.ok(!/x\.calls/.test(code_(calls).slice(0, code_(calls).indexOf('slides.push'))), 'and the mark no longer asks how many numbers were rung: the key is the portfolio calls');
  assert.ok(/r\.end==='Least active' \? 'bad'/.test(calls), 'and they are the ones in red');
  // the page reads the server's order down and never sorts the pool again: a second sort is a second answer to who is busiest
  const pool = code_(view.slice(view.indexOf('var PMO_UNITS'), view.indexOf("id:'credit'")));
  assert.ok(pool.includes('callPool') && !/\.sort\(/.test(pool), 'no sort between the server\'s list and the slide');
  assert.ok(/'HOPE Calls — busiest first by calls: portfolio numbers spoken to\{min\}, once each, today'/.test(calls) && /wait for db\/RUN-ME-092/.test(calls), 'the slide\'s title says what the rank is, and which file the figures wait for');
});

/* A DECK LEFT PLAYING RELOADS ITSELF FOR A NEW VERSION AND COMES BACK ON THE SAME SLIDE.
   "am not seeing the early col slide auto update column on current presentation": the build
   check ran once, at sign-in, so a television on the deck since the morning never learnt a
   column had shipped. */
test('a playing presentation checks the build on every refetch and resumes after the reload', () => {
  const app = appSrc();
  const refetch = app.slice(app.indexOf('function presRefetch'), app.indexOf('function presSlides'));
  assert.ok(/presCheckBuild_\(\);/.test(refetch), 'every refetch asks which version the server has');
  const check = app.slice(app.indexOf('function presCheckBuild_'), app.indexOf('function presResumeTake_'));
  assert.ok(/fetch\('\/api\/me\?code=' \+ encodeURIComponent\(S\.code\) \+ '&via=' \+ hopeVia_\(\)\)/.test(check), 'off /api/me, the cheapest read there is (it says where the page runs: handbook Part 182)');
  assert.ok(/me\.build === BUILD\) return;/.test(check), 'nothing happens while the page is current');
  assert.ok(/sessionStorage\.setItem\(PRES_RESUME_KEY, JSON\.stringify\(presResumeNote_\(\)\)\)/.test(check)
    && /freshEnough_\(me\);/.test(check), 'behind: write down where the deck was, then reload past the cache by the one guarded path');
  const note = app.slice(app.indexOf('function presResumeNote_'), app.indexOf('function presCheckBuild_'));
  assert.ok(/i: S\.presI \|\| 0, secs: S\.presSecs \|\| PRES_SECS_DEFAULT, weekOf:/.test(note), 'the slide, the seconds and the week');
  const start = app.slice(app.indexOf('function start(me)'), app.indexOf('/* ----------------------------------------------------------- table engine'));
  assert.ok(/var resume = presResumeTake_\(\);\s*\n\s*if \(resume && allowed\('present'\)\)/.test(start), 'start() picks the note up');
  assert.ok(/go\('present', resume\.weekOf \? \{ weekOf: resume\.weekOf \} : \{\}\);/.test(start), 'opens the present tab on the same week');
  assert.ok(/presStart\(Math\.min\(Number\(resume\.i\) \|\| 0, S\.slides\.length - 1\)\);/.test(start), 'and presses Play on the same slide once the figures are in');
  assert.ok(/else go\(impTab \|\| lastView_\(\) \|\| firstAllowed_\(\) \|\| 'noaccess'\);/.test(start), 'everybody else lands on their last tab, else where they always did');
  // The note is read ONCE: a reload that does not resume must not resume on the next sign-in.
  const take = app.slice(app.indexOf('function presResumeTake_'), app.indexOf('function presRefetch'));
  assert.ok(/sessionStorage\.removeItem\(PRES_RESUME_KEY\);/.test(take));
});

/* AND THE PORTAL ITSELF -- "all autofix at interfaces with no need to refresh nor logout". */
/* ...BUT NEVER UNDER SOMEBODY'S EYES -- "The system is like autorefreshing the current page so constant that it bores ...
   shifting windows or apps autorefreshes immediately - better sync data but dont do so or do so like timely 15mins": the
   check is every fifteen minutes, a new version is NOTED, and the reload waits for the tab to be hidden or for a tab switch. */
test('an open portal tab checks the build every fifteen minutes and reloads itself only at a quiet moment, onto the same tab', () => {
  const app = appSrc();
  const watch = app.slice(app.indexOf('function buildWatch_'), app.indexOf('function viewResumeTake_'));
  assert.ok(/if \(!S\.code \|\| !S\.me\) return;/.test(watch), 'signed in, or nothing is asked');
  // (the tick's one request also carries the week's question when the week has turned: handbook Part 335, test/week-turn.test.mjs)
  assert.ok(/fetch\('\/api\/me\?code=' \+ encodeURIComponent\(S\.code\) \+ '&via=' \+ hopeVia_\(\) \+ \(turned \? '&wk=1' : ''\)\)/.test(watch));
  assert.equal(watch.slice(0, watch.indexOf('function buildApply_')).split('fetch(').length, 2, 'and it is still ONE request a tick');
  assert.ok(/S\.buildBehind = me;\s*\/\/ noted/.test(watch) && /function buildApply_\(to\)/.test(watch), 'a new version is noted, not applied on the spot');
  assert.ok(/if \(!S\.buildBehind \|\| pageBusy_\(\)\) return false;/.test(watch), 'never under somebody\'s fingers');
  assert.ok(/if \(!to && \(S\.buildGone \|\| !document\.hidden\)\) return false;/.test(watch), 'visible and reading: it waits (and a page already leaving writes nothing more)');
  assert.ok(/sessionStorage\.setItem\(VIEW_RESUME_KEY, JSON\.stringify\(\{ view: n\.view, args: n\.args \|\| \{\} \}\)\)/.test(watch)
    && /var reloading = S\.buildGone = !freshEnough_\(S\.buildBehind\);/.test(watch), 'notes the tab, reloads by the one guarded path');
  const busy = app.slice(app.indexOf('function pageBusy_'), app.indexOf('function buildWatch_'));
  assert.ok(/\/\^\(INPUT\|TEXTAREA\|SELECT\)\$\/\.test\(a\.tagName\)/.test(busy), 'a field in focus');
  assert.ok(/bg\.style\.display === 'flex'/.test(busy), 'a drawer open');
  assert.ok(/pres\.style\.display === 'block'/.test(busy), 'the deck playing -- it has its own check');
  assert.ok(/el\.value \|\| ''\) !== \(el\.defaultValue \|\| ''\)/.test(busy), 'a form changed from how it was drawn');
  const start = app.slice(app.indexOf('function start(me)'), app.indexOf('/* ----------------------------------------------------------- table engine'));
  assert.ok(/setInterval\(buildWatch_, BUILD_WATCH_MS\);/.test(start), 'on a timer');
  assert.ok(/if \(document\.hidden\) buildApply_\(\); \}\);/.test(start), 'applied the moment the tab goes out of view');
  assert.ok(/if \(!document\.hidden\)\{ annCheck\(\); bellRefresh\(\); \}/.test(start) && !/bellRefresh\(\); buildWatch_\(\);/.test(start), 'coming back syncs the bell and the notice -- no version check, no reload');
  assert.ok(/var vres = viewResumeTake_\(\);\s*\n\s*if \(!impTab && vres && allowed\(vres\.view\)\) go\(vres\.view, vres\.args \|\| \{\}\);/.test(start),
    'start() opens the tab the reload was taken from');
  const go = app.slice(app.indexOf('function go(view, args){'), app.indexOf('function go(view, args){') + 400);
  assert.ok(/if \(S\.buildBehind && view !== 'upload' && buildApply_\(\{ view: view, args: args \|\| \{\} \}\)\) return;/.test(go), 'or at the next tab switch, landing on the tab asked for');
  assert.ok(/var BUILD_WATCH_MS = 15 \* 60 \* 1000;/.test(app), 'every fifteen minutes: one tiny read per open tab');
});

/* THE RELOAD AT A TAB SWITCH COMES BACK ON THE TAB THAT WAS ASKED FOR (handbook Part 339). The page writes down the screen to come back on and reloads; a page that is
   LEAVING is "hidden" to the browser, which says so to the page (the same event a tab gets when it goes out of view), and the listener for that event applied the
   reload a second time: it started nothing, but it wrote the note again, with the screen the person was still ON. So a person who pressed Complaints on a page that
   was behind came back on the Dashboard and had to press again. Nothing but a real browser sends that event, and no test had one: the kept check of the reload
   (tools/browser-checks/portal-quiet-reload.mjs) found it on 28 Dec 2026, the first time the reload was watched from a press to the page that came back. The two
   functions themselves are run here, with what a browser does at each step. */
test('a reload at a tab switch comes back on the tab asked for: the page leaving for its own reload does not write the note again', () => {
  const app = appSrc();
  const src = app.slice(app.indexOf('function freshEnough_(me){'), app.indexOf('/* THE PORTAL ITSELF KEEPS UP'))
    + app.slice(app.indexOf('function buildApply_(to){'), app.indexOf('function viewResumeTake_'));
  const world = (over = {}) => {
    const kept = { ...(over.kept || {}) }, navs = [];
    const w = {
      BUILD: 'old', VIEW_RESUME_KEY: 'note', busy: false, navs, kept,
      S: { buildBehind: { build: 'new' }, view: 'dashboard', args: { teams: [] }, ...(over.S || {}) },
      document: { hidden: false },
      sessionStorage: { getItem: k => (k in kept ? kept[k] : null), setItem: (k, v) => { kept[k] = String(v); }, removeItem: k => { delete kept[k]; } },
      location: { pathname: '/portal', replace: url => navs.push(url) },
    };
    w.apply = new Function('w', 'var BUILD = w.BUILD, VIEW_RESUME_KEY = w.VIEW_RESUME_KEY, S = w.S, document = w.document, sessionStorage = w.sessionStorage, location = w.location;'
      + 'function pageBusy_(){ return w.busy; }\n' + src + '\nreturn buildApply_;')(w);
    w.note = () => (kept.note ? JSON.parse(kept.note).view : null);
    return w;
  };
  // 1. THE FAULT: a press on Complaints while behind; then the page leaves, and the browser tells it that it is hidden
  let w = world();
  assert.equal(w.apply({ view: 'complaints', args: {} }), true, 'the tab switch starts the reload');
  assert.deepEqual([w.navs, w.note()], [['/portal?v=new'], 'complaints']);
  w.document.hidden = true;
  assert.equal(w.apply(), false, 'the page leaving starts nothing');
  assert.equal(w.note(), 'complaints', 'AND THE NOTE STILL NAMES THE TAB THAT WAS ASKED FOR');
  assert.equal(w.navs.length, 1);
  // 2. a slow reload, and a second press before the page has gone: that tab opens as usual, and it is the one come back on
  w = world();
  w.apply({ view: 'complaints', args: {} });
  assert.equal(w.apply({ view: 'expected', args: {} }), false, 'no second reload: the tab changes as usual');
  assert.deepEqual([w.navs.length, w.note(), w.S.buildBehind], [1, 'expected', null]);
  w.document.hidden = true;
  w.apply();
  assert.equal(w.note(), 'expected', 'the last tab asked for');
  // 3. a tab that goes out of view: it reloads, and comes back on the screen it was on
  w = world({ S: { view: 'promises', args: { weekOf: '2026-12-21' } } });
  assert.equal(w.apply(), false, 'being looked at, with no tab switch: it waits');
  assert.deepEqual([w.navs.length, w.note()], [0, null]);
  w.document.hidden = true;
  assert.equal(w.apply(), true);
  assert.deepEqual([w.navs, JSON.parse(w.kept.note)], [['/portal?v=new'], { view: 'promises', args: { weekOf: '2026-12-21' } }]);
  w.S.view = 'dashboard';
  assert.equal(w.apply(), false, 'and a second word from the browser changes nothing');
  assert.deepEqual([w.navs.length, w.note()], [1, 'promises']);
  // 4. ONCE for a version: a page that reloaded and is still behind does not reload again, and stops asking until the next look
  w = world({ kept: { hopeBuildTried: 'new' } });
  assert.equal(w.apply({ view: 'complaints', args: {} }), false);
  assert.deepEqual([w.navs.length, w.S.buildBehind], [0, null]);
  // 5. a reload that never came (stopped by hand), and a NEWER version later: it is still taken, once, at a tab switch
  w = world();
  w.apply({ view: 'complaints', args: {} });
  w.S.buildBehind = { build: 'newer' };
  assert.equal(w.apply(), false, 'not while the page is looked at');
  assert.equal(w.apply({ view: 'promises', args: {} }), true);
  assert.deepEqual([w.navs, w.note()], [['/portal?v=new', '/portal?v=newer'], 'promises']);
  // 6. and never under somebody's fingers
  w = world();
  w.busy = true;
  assert.equal(w.apply({ view: 'complaints', args: {} }), false);
  w.document.hidden = true;
  assert.equal(w.apply(), false);
  assert.deepEqual([w.navs.length, w.note(), w.S.buildBehind.build], [0, null, 'new'], 'nothing is written and the version stays noted');
});

/* A CODE THAT WAS TYPED DOES NOT KEEP THE TAB "BUSY" FOR THE WHOLE VISIT (handbook Part 339). Nothing empties the sign-in box after a person is in, and pageBusy_
   looked at every field of the page for a value that differs from what it was drawn with. So for anybody who had TYPED their code the answer was "busy" from
   sign-in to sign-out, and the reload to a new version never came for that tab: it kept the code it was opened with until somebody reloaded it by hand. Found in a
   real browser on 28 Dec 2026 while the language switch was built (Part 338); the unit tests of the day set the code directly and never typed one. The sign-in
   panel is hidden once a person is in, and a reload brings them back signed in: nothing in it is lost by a reload. The function itself is run here. */
test('the quiet-moment test does not count the sign-in box: a typed code, or the focus left in it, is not "somebody typing"; every other field still is', () => {
  const app = appSrc();
  const src = app.slice(app.indexOf('function pageBusy_'), app.indexOf('function buildWatch_'));
  const field = (o = {}) => ({ tagName: 'INPUT', type: 'text', value: '', defaultValue: '', checked: false, defaultChecked: false, ...o });
  const busy = ({ fields = [], inSignin = [], active = null, drawer = false, deck = false }) => {
    const signin = { contains: el => inSignin.includes(el) };
    const document = {
      activeElement: active,
      getElementById: id => id === 'drawerBg' ? { style: { display: drawer ? 'flex' : 'none' } } : id === 'pres' ? { style: { display: deck ? 'block' : 'none' } } : null,
      querySelectorAll: sel => { assert.equal(sel, 'input, textarea'); return fields; },
    };
    const $ = sel => { assert.equal(sel, '#signin'); return signin; };
    return new Function('document', '$', src + '\nreturn pageBusy_();')(document, $);
  };
  const code = field({ value: 'ABCD' });                       // the sign-in box after a code was typed
  const staffId = field();
  assert.equal(busy({ fields: [code, staffId], inSignin: [code, staffId] }), false, 'a typed code alone is not typing');
  assert.equal(busy({ fields: [code, staffId], inSignin: [code, staffId], active: code }), false, 'nor is the focus left in the hidden box (a browser that does not move it)');
  const tickIn = field({ type: 'checkbox', checked: true });
  assert.equal(busy({ fields: [tickIn], inSignin: [tickIn] }), false, 'nor anything else the sign-in panel holds');
  // ...and everything the test was written for still counts, with the typed code beside it
  const search = field({ value: 'kon' });
  assert.equal(busy({ fields: [code, search], inSignin: [code] }), true, 'a field of the screen that holds typing');
  const focused = field();
  assert.equal(busy({ fields: [code, focused], inSignin: [code], active: focused }), true, 'a field of the screen in focus');
  assert.equal(busy({ fields: [code, field({ type: 'checkbox', checked: true })], inSignin: [code] }), true, 'a tick that was changed');
  assert.equal(busy({ fields: [code, field({ tagName: 'TEXTAREA', type: 'textarea', value: 'a note' })], inSignin: [code] }), true, 'a note being written');
  assert.equal(busy({ fields: [code], inSignin: [code], drawer: true }), true, 'a drawer open');
  assert.equal(busy({ fields: [code], inSignin: [code], deck: true }), true, 'the deck playing');
  assert.equal(busy({ fields: [field({ type: 'hidden', value: 'x' }), field({ value: 'same', defaultValue: 'same' }), field({ type: 'checkbox' })] }), false,
    'a hidden field, a field as it was drawn and an untouched tick are not typing');
  // the reload itself asks this one test and no other
  assert.ok(/if \(!S\.buildBehind \|\| pageBusy_\(\)\) return false;/.test(app));
});

/* IN THE DARK THEME THE TOP BAR IS DARK (handbook Part 339). The bar's colour was written as white, with no rule for the dark theme, while the screen's name in it
   takes the theme's ink: in the dark theme that is a pale ink on white, 1.2 to 1, which nobody can read. The bar takes the card's colour there, as the cards do. */
test('in the dark theme the top bar takes the card\'s colour, and the screen\'s name can be read on it', () => {
  const app = appSrc();
  assert.ok(/\n\s*\.top\{background:#fff;/.test(app), 'the light bar is white');
  const rule = app.match(/((?:body\.dark [^{},]+,)*body\.dark \.top(?:,body\.dark [^{},]+)*)\{background:var\(--card\)\}/);
  assert.ok(rule, 'the dark theme gives the bar the card\'s colour');
  assert.ok(!/\.top h1\{[^}]*color:/.test(app), 'the name takes the theme\'s ink (it has no colour of its own)');
  const dark = app.match(/\n\s*body\.dark\{(--zebra:[^}]*)\}/);
  assert.ok(dark, 'the dark theme\'s colours');
  const hex = name => { const m = dark[1].match(new RegExp('--' + name + ':(#[0-9A-Fa-f]{6})')); assert.ok(m, '--' + name); return m[1]; };
  const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  assert.ok(contrast(hex('card'), hex('ink')) >= 7, 'the name on the dark bar: ' + contrast(hex('card'), hex('ink')).toFixed(1) + ' to 1');
  assert.ok(contrast('#ffffff', hex('ink')) < 1.5, 'and on white that same ink could not be read, which is what the bar was');
});

/* THE RED BUTTON IS `btn danger`, THE GREEN ONE `btn good` (handbook Part 339). `bad`, `good` and `warnc` are the classes that colour WORDS red, green and amber. The
   two coloured buttons have rules of their own beside each other in the page's styles; a button written with a word colour that has no such rule keeps the plain
   blue button under coloured words. Four were: "Lock many" and "Lock" on the device-lock screen and "Disapprove ticked" on the Advance and the Leave desks were
   `btn ... bad`, red words on blue at 1.02 to 1 in both themes (found on 28 Dec 2026 by a look at every screen for texts that cannot be read). A white (`ghost`)
   button may carry a word colour: its words are then that colour on white. */
test('no button carries a word-colour class that has no button rule behind it: the red button is `btn danger`, the green one `btn good`', () => {
  const core = appCore();
  const ruled = c => new RegExp('\\.btn\\.' + c + '\\{[^}]*background:').test(core);
  assert.ok(ruled('danger') && ruled('good'), 'the red and the green button have their rules');
  const WORD_COLOURS = ['bad', 'good', 'warnc'].filter(c => new RegExp('\\.' + c + '\\{color:').test(core));
  assert.deepEqual(WORD_COLOURS, ['bad', 'good', 'warnc'], 'the three classes that colour words');
  const bare = WORD_COLOURS.filter(c => !ruled(c));
  assert.deepEqual(bare, ['bad', 'warnc'], 'the word colours with no button rule (a chat that writes one says so here)');
  const files = [['app.html', core], ...readdirSync(join(PUBLIC, 'mod')).filter(f => f.endsWith('.js')).sort().map(f => ['mod/' + f, readFileSync(join(PUBLIC, 'mod', f), 'utf-8')])];
  let seen = 0;
  const wrong = [];
  for (const [name, src] of files) {
    // every class list that begins with `btn`, to the quote that closes it: a list built in pieces ('btn sm' + (x ? ' ghost' : '') + '"') is read with its pieces
    for (const m of src.matchAll(/class=\\?"(btn\b[^"\n]*)"/g)) {
      seen++;
      const words = m[1].split(/[^A-Za-z0-9_-]+/).filter(Boolean);
      if (words.includes('ghost')) continue;
      if (bare.some(c => words.includes(c))) wrong.push(name + ': class="' + m[1].slice(0, 80) + '"');
    }
  }
  assert.ok(seen > 250, 'the page and every module were read (' + seen + ' buttons)');
  assert.deepEqual(wrong, [], 'red or amber WORDS on the plain blue button: the red button is written `danger`');
});

/* CLICKING A SECOND HEADER KEEPS THE FIRST SORT AS "THEN BY", LIKE EXCEL.
   "When i sort table headers at dashboard orodha like by collection then by OPM, I expect that
    to behave as excel: every opm will have descending collection ... its zigzag collection at
    each opm". The header click threw the first sort away. */
test('a header click demotes the sort you had to the second level instead of discarding it', () => {
  const app = appSrc();
  const wire = app.slice(app.indexOf('function wireTable'), app.indexOf('function wireTable') + 2500);
  assert.ok(/if \(S\.sort===k\) S\.asc = !S\.asc;\s*\n\s*else \{ if \(S\.sort\) \{ S\.sort2 = S\.sort; S\.asc2 = S\.asc; \} S\.sort=k; S\.asc=false; \}/.test(wire),
    'same header: turn it round; another header: the old sort and its direction become "then by"');
  // The arithmetic, as the browser runs it: sorted by collection descending, then OPM clicked.
  const S = { sort: 'collPct', asc: false, sort2: null, asc2: false,
    cols: [{ key: 'opm', label: 'OPM', kind: 'text' }, { key: 'collPct', label: 'Col', kind: 'pct' }] };
  const click = new Function('S', 'k', "if (S.sort===k) S.asc = !S.asc; else { if (S.sort) { S.sort2 = S.sort; S.asc2 = S.asc; } S.sort=k; S.asc=false; }");
  click(S, 'opm');
  assert.deepEqual([S.sort, S.asc, S.sort2, S.asc2], ['opm', false, 'collPct', false]);
  const rows = [{ opm: 'A', collPct: 50 }, { opm: 'B', collPct: 90 }, { opm: 'A', collPct: 80 }, { opm: 'B', collPct: 60 }];
  const cmp = (c, a, b, asc) => c.kind === 'pct' ? (asc ? a[c.key] - b[c.key] : b[c.key] - a[c.key])
    : (asc ? (a[c.key] < b[c.key] ? -1 : a[c.key] > b[c.key] ? 1 : 0) : (a[c.key] > b[c.key] ? -1 : a[c.key] < b[c.key] ? 1 : 0));
  const c1 = S.cols.find(c => c.key === S.sort), c2 = S.cols.find(c => c.key === S.sort2);
  rows.sort((a, b) => cmp(c1, a, b, S.asc) || cmp(c2, a, b, S.asc2));
  assert.deepEqual(rows.map(r => r.opm + r.collPct), ['B90', 'B60', 'A80', 'A50'], 'inside each OPM, collection still descends');
});

/* THE DAY-PROGRESS SLIDE: the three office units from the day's first upload to its latest,
   on ONE slide, ranked on points gained -- "who pushed more percentages and who is the most
   stuck guy behind". Its own kind, because a table cannot fit sixteen officers with a bar each. */
test('the presentation carries a day-progress slide for the three office units', () => {
  const app = appSrc();
  const view = app.slice(app.indexOf('function presSlides'), app.indexOf('function presApply'));
  assert.ok(/slides\.push\(\{ id:'dayprog', kind:'progress'/.test(view), 'the slide exists, with its own kind');
  assert.ok(/b\.dayProgress/.test(view), 'and it reads officerBoards\' dayProgress');
  for (const unit of ['early', 'col', 'rec']) assert.ok(new RegExp("key:'" + unit + "'").test(view), unit + ' is on it');
  const draw = app.slice(app.indexOf('function presDraw'), app.indexOf('function presBlank'));
  assert.ok(/s\.kind === 'progress'/.test(draw), 'presDraw has a branch for it');
  assert.ok(/function presProgGroup_\(/.test(app), 'drawn by its own helper');
  for (const k of ['earlyTotal', 'colTotal', 'recTotal', 'earlyAvg', 'colAvg', 'recAvg']) {
    assert.ok(new RegExp('dp\\.' + k + '\\b').test(view), k + ' reaches the slide');
  }
  assert.ok(/u\.total \? \[\{ \.\.\.u\.total, isTotal: true \}\]/.test(app) && /u\.avg \? \[\{ \.\.\.u\.avg, isTotal: true, isAvg: true \}\]/.test(app),
    'the total and the average are drawn as rows of the same column');
  // The deck list's row count must not assume every non-KPI slide is a table.
  assert.ok(/rows: sl\.rows \? sl\.rows\.length : sl\.items\.length/.test(app));
});

/* THE PRESENTATION LOADS IN TWO STEPS AND SURVIVES EITHER ONE FAILING.
     "server not responding in time - presentation page aint loading"
   It used to Promise.all the dashboard and the officer boards -- the two heaviest reads, side by
   side, and one failure took the page. The dashboard tab already loads its boards after its
   core and fails them in their own place; this is the same rule brought to the deck. */
test('the presentation asks for the dashboard first, the boards after, and plays without the boards', () => {
  const app = appSrc();
  const view = app.slice(app.indexOf('VIEWS.present = function'), app.indexOf('var PRES_REFRESH_MS'));
  assert.ok(!/Promise\.all\(\[srv/.test(view), 'the two heaviest reads are never fired side by side');
  assert.ok(/srv\('dashboardFull', wk\)\.then\(function\(d\)\{/.test(view), 'the dashboard comes first');
  assert.ok(/presRender\(\);\s*(?:\/\/[^\n]*\n\s*)?presBoards_\(wk\)\.then\(function\(\)\{ return presDed_\(wk\); \}\);/.test(view),
    'the page is drawn from it, then the boards are asked for, then (the third and smallest) the week\'s deduction cases (addendum 6)');
  assert.ok(/srv\('officerBoards', wk\)\.then\(function\(b\)\{ mine\.b = b; mine\.bWhy = ''; \},\s*function\(e\)\{ mine\.bWhy = String/.test(view),
    'a boards failure is kept with its reason instead of thrown');
  assert.ok(/if \(S\.presData !== mine \|\| S\.view !== 'present'\) return;/.test(view), 'nothing is drawn over a tab the person has left');
  const slides = app.slice(app.indexOf('function presSlides'), app.indexOf('function presApply'));
  assert.ok(/if \(!b\)\{\s*slides\.push\(\{ id:'boards', kind:'note'/.test(slides), 'without the boards the deck carries a note slide in their place');
  assert.ok(/S\.presData\.bWhy/.test(slides), 'and the note says why');
  assert.ok((slides.match(/slides\.push\(coltrend\)/g) || []).length === 2, 'the collection trend plays either way');
  const refetch = app.slice(app.indexOf('function presRefetch'), app.indexOf('function presSlides'));
  assert.ok(!/Promise\.all\(\[srv/.test(refetch), 'the three-minute refresh follows the same order');
  assert.ok(/return srv\('officerBoards', wk\)\.then\(function\(b\)\{ mine\.b = b; mine\.bWhy = ''; \}, function\(\)\{\}\)\s*\.then\(function\(\)\{ return presDedAgain_\(wk, mine\); \}\);/.test(refetch),
    'a missed boards refresh keeps the last boards, and the week\'s deduction cases are asked for after them (never beside them)');
  const draw = app.slice(app.indexOf('function presDraw'), app.indexOf('function presProgGroup_'));
  assert.ok(/s\.kind === 'note'/.test(draw), 'presDraw draws the note');
  assert.ok(/id="presBoardsRetry"/.test(app) && /getElementById\('presBoardsRetry'\)/.test(app), 'the page offers a retry, and it is wired');
  assert.ok(/\(S\.view === 'dashboard' \|\| S\.view === 'present'\) && \/45\|sekunde/.test(app),
    'a dashboard timeout on the presentation runs the same self-diagnosis as the dashboard tab');
});

/* THE IMPREST GATE ON THE PAGE -- the server refuses a request while an approved imprest is
   unretired (imprestRequest); the page says so up front, in the server's words, and closes the
   button so the form is not filled for nothing. */
test('the imprest request page closes the form while an approved imprest is unretired', () => {
  const app = appSrc();
  const view = app.slice(app.indexOf('VIEWS.impreq = function'), app.indexOf('VIEWS.impappr = function'));
  assert.ok(/var blocked = !!\(d\.unretired && d\.unretired\.length\);/.test(view), 'the gate is the server\'s list, not a client guess');
  assert.ok(/esc\(d\.unretiredNote \|\| ''\)/.test(view), 'and the sentence is the server\'s own');
  assert.ok(/\(blocked\?' disabled':''\)/.test(view) && /data-blocked="1"/.test(view), 'the button is closed and marked');
  assert.ok(/send\.getAttribute\('data-blocked'\) === '1'/.test(app), 'the live-preview recalculation cannot reopen it');
});

/* THE RECOVERY CUSTOMERS DRAWER IS A TABLE, SO IT TAKES THE SCREEN'S WIDTH -- "widen the
   recovery card that opens when i click the day recovery widget, its so thick for the content".
   Opt-in per drawer; a form drawer that opens next drops the class. */
test('the recovery customers drawer opens wide, and a normal drawer takes the width back', () => {
  const app = appSrc();
  assert.ok(/\.drawer\.wide\{max-width:100%;border-radius:0\}/.test(app), "the wide rule fills the device, whatever its width");
  assert.ok(/function drawer\(html, opts\)\{\s*\$\('#drawer'\)\.classList\.toggle\('wide', !!\(opts && opts\.wide\)\);/.test(app),
    'drawer() toggles the class from the option -- on for wide, off for everything else');
  const fn = app.slice(app.indexOf('function recoveryCustomersDrawer_'), app.indexOf('function weekdayOf_'));
  const calls = fn.match(/drawer\([\s\S]*?\{ wide: true \}\)/g) || [];
  assert.equal(calls.length, 3, 'loading, loaded and failed: all three states of this drawer are wide');
});

/* A "dt" COLUMN WHOSE VALUE IS ALREADY A NUMBER MUST NOT BE RE-PARSED AS A STRING.
   -----------------------------------------------------------------------------------
     "time stamp is reading as 1789799553103"
   impRow (api/_lib/imprest.js) hands every Imprest timestamp across the wire as epoch-ms --
   already Date.parse()'d server-side, a NUMBER -- so the client can compare them (retiredAt,
   the retirement claim lock) without re-parsing a string on every read. cellText's 'dt' branch
   called Date.parse(v) unconditionally; handed a number, Date.parse stringifies it first and
   fails to read a 13-digit epoch as a date string, so isFinite(t) was false and the raw
   milliseconds printed as-is. Proven by actually running cellText, not just matching source. */
test('a "dt" column already holding a number is read as the timestamp it is, not re-parsed', () => {
  const app = appSrc();
  const start = app.indexOf('function cellText(r, c){');
  const end = app.indexOf('\nfunction telHref_');
  const src = app.slice(start, end);
  const cellText = new Function('r', 'c', src + '\nreturn cellText(r, c);');

  // A real Imprest requested_at, already converted server-side the way impRow does it.
  const ms = Date.parse('2026-09-19T05:52:33.103Z');
  const out = cellText({ at: ms }, { key: 'at', kind: 'dt' });
  assert.doesNotMatch(out, /^\d{10,}$/, 'never the raw epoch milliseconds on screen');
  assert.equal(out, '2026-09-19 08:52', 'shifted +3h into EAT, exactly like a parsed ISO string would be');

  // The existing string path (comments, complaints, ...) must still work unchanged.
  const strOut = cellText({ at: '2026-09-19T05:52:33Z' }, { key: 'at', kind: 'dt' });
  assert.equal(strOut, out, 'a string and the equivalent already-parsed number read identically');
});

/* THE GM'S DECIDE DRAWER MUST SAY WHETHER THE REQUESTER WAS ACTUALLY EMAILED.
   -----------------------------------------------------------------------------------
     "he's gonna request again now, i hope when gm approves he gets one"
   imprestDecide (api/_lib/imprest.js) already resolves { emailed: { requester }, emailNote }
   -- the same shape the request form's own confirmation already reads (imqSend, further down
   this file) to say "GM ameambiwa kwa email" or the reason it failed. The decide drawer threw
   that answer away and celebrated the DECISION only, so a send that silently failed (most
   often EMAIL_FROM unset in Settings -- see settingsGroupCard_) looked identical to one that
   worked, and the only way anybody found out was the requester asking why nothing arrived. */
test('the GM decide drawer reports whether the requester was actually emailed, not just the decision', () => {
  const app = appSrc();
  const view = app.slice(app.indexOf('function imprestDecideDrawer_'), app.indexOf('/* ---------- RIPOTI YA IMPREST'));
  assert.ok(/srv\('imprestDecide',/.test(view), 'sanity: this is the right function');
  assert.ok(/\.then\(function\(d\)\{/.test(view),
    'the decide response must be captured (d), not discarded, to read d.emailed off it');
  assert.ok(/d\.emailed\s*&&\s*d\.emailed\.requester/.test(view),
    'the toast must actually branch on whether the requester was emailed');
  assert.ok(/d\.emailNote/.test(view), 'and show the reason when it was not');
});

/* AND THE FIELD MOST LIKELY TO BE THE ACTUAL CAUSE IS NOW SOMEWHERE TO SET IT.
   EMAIL_FROM (api/_lib/mail.js) had no Settings field at all -- only the generic "+ Badili
   thamani" raw key editor could touch it -- so the one setting that silently breaks delivery
   to anyone but the Resend account's own address was invisible on the screen that lists every
   other Imprest knob. */
test('EMAIL_FROM has a real Settings field now, explaining the Resend onboarding-sender trap', () => {
  const app = appSrc();
  const view = app.slice(app.indexOf("id:'imprest',"), app.indexOf('function settingsGroupCard_'));
  assert.ok(/key:'EMAIL_FROM'/.test(view), 'EMAIL_FROM is a labelled field in the Imprest settings group');
  assert.ok(/Resend/.test(view), 'the note explains the Resend onboarding-sender restriction, not just the syntax');
});

/* THE ALL-IN-ONE BENCH COMMAND, CHAINED CORRECTLY ON ONE LINE.
   -----------------------------------------------------------------------------------
     "make sure singe cmd works everything"
   `&&` between install and ownership -- no point granting Device Owner to an app that never
   installed. Plain `&`, deliberately NOT `&&`, between ownership and enrol: set-device-owner
   answering "already set" is the SUCCESS case (see the note a few lines above each of these
   in app.html) and can exit non-zero for it, so `&&` there would stop the chain on exactly
   the run that needed nothing more done. Checked in both drawers -- the batch one and the
   single-phone token one build this the same way. */
test('the all-in-one bench command chains install/&&/ownership/&/enrol, in both drawers', () => {
  const app = appSrc();
  const batch = app.slice(app.indexOf('function devEnrolDrawer_'), app.indexOf('/** THE SHARED VIEW.'));
  const single = app.slice(app.indexOf("$('#devToken').onclick"), app.indexOf("$('#devLock').onclick"));
  for (const [name, view] of [['batch', batch], ['single-phone', single]]) {
    assert.ok(/var all = \([\w.]+ \? install \+ ' && ' : ''\) \+ '\(' \+ own \+ ' & ' \+ run \+ '\)'/.test(view),
      name + ' drawer: && before ownership, plain & before enrol');
    assert.ok(/devCmdBox_\('A', 'Amri moja \/ All-in-one', all,/.test(view),
      name + ' drawer: the all-in-one box is actually offered');
  }
});

/* WHICH CAMERA ANSWERED, CARRIED ALL THE WAY THROUGH.
   -----------------------------------------------------------------------------------
     "We now have a setback officers are using Ai photos so this comes as ronaldo"
   A genuine handset and a virtual-camera app (fed a still image instead of a live feed) both
   satisfy getUserMedia() the same way -- nothing in the page can tell them apart. The one
   thing the browser does hand back is the track's own label, so every capture logs it: the
   overlay reads it off the live stream, and it rides the same path every capture already
   takes (openCameraOverlay_ -> wirePhotoCapture_ -> kycUpload_ -> the server) rather than a
   second one bolted on beside it. */
test('the camera device label is captured and carried through to the upload call', () => {
  const app = appSrc();
  const overlay = app.slice(app.indexOf('function openCameraOverlay_'), app.indexOf('function wirePhotoCapture_'));
  assert.ok(/stream(?:\s*&&\s*stream\.getVideoTracks)?.*getVideoTracks\(\)\[0\]/.test(overlay),
    'the overlay reads the label off its own live stream, not a fresh getUserMedia call');
  assert.ok(/onCapture\(dataUrl,\s*cameraLabel\)/.test(overlay), 'the label travels out with the capture');

  const wire = app.slice(app.indexOf('function wirePhotoCapture_'), app.indexOf('function wireGpsCapture_'));
  assert.ok(/function\(dataUrl,\s*cameraLabel\)/.test(wire), 'wirePhotoCapture_ receives the label openCameraOverlay_ hands back');
  assert.ok(/kycUpload_\(loanId,\s*kind,\s*dataUrl,\s*cameraLabel\)/.test(wire), 'and passes it on to the upload call');

  const upload = app.slice(app.indexOf('function kycUpload_'), app.indexOf('/* THE SAME CAPTURE FOR BOTH SIGNATURE AND THUMBPRINT'));
  assert.ok(/camera_label:\s*cameraLabel/.test(upload), 'kycUpload_ sends the label to the server');
});

/* THE ANDROID BACK BUTTON MUST CLOSE THE OVERLAY, NOT THE WHOLE APP.
   -----------------------------------------------------------------------------------
     "clicking back from camera goes to hopecalls instead of recovering current customer card"
   The camera overlay is a <div>, not a real page -- MainActivity.onBackPressed only ever asks
   the WebView "is there a previous PAGE" (web.canGoBack()), which knows nothing about a div
   sitting on top of one. Without a history entry of its own, the hardware back button skips
   the overlay entirely and unwinds the WebView's real navigation history instead, dropping
   the customer card underneath. Pushing one entry when the overlay opens, and popping it again
   however the overlay closes, is what gives the back button something of its own to consume
   first. */
test('the camera overlay pushes a history entry so the Android back button closes it, not the app', () => {
  const app = appSrc();
  const overlay = app.slice(app.indexOf('function openCameraOverlay_'), app.indexOf('function wirePhotoCapture_'));
  assert.ok(/history\.pushState\(/.test(overlay), 'a history entry is pushed when the overlay opens');
  assert.ok(/addEventListener\('popstate',\s*onPop\)/.test(overlay), 'a popstate handler is wired to close the overlay');
  assert.ok(/function onPop\(\)\{[^}]*stop\(\)/.test(overlay), 'popstate actually calls stop(), not just flags something');
  assert.ok(/if \(!poppedBack\)[^]*history\.back\(\)/.test(overlay),
    'closing any other way (Cancel/Capture/error) consumes the pushed entry itself, exactly once');
});

/* FINGERPRINT CAPTURE IS GONE; THE OFFICER'S OWN NAME AND SIGNATURE REPLACE IT AT
   RECOMMENDATION. "Remove the fingerprint capture, only remain with signature and at field
   officer name filling and signature at recommendation." */
test('thumbprint/fingerprint capture no longer exists anywhere in the KYC flow', () => {
  const app = appSrc();
  assert.ok(!/lnThumbPad|lnGThumbPad|lnThumbClear|lnGThumbClear/.test(app), 'no thumbprint pad IDs remain');
  assert.ok(!/mode === 'stamp'/.test(app), 'the stamp (thumbprint) drawing mode is gone, not just unused');
  assert.ok(!/Alama ya kidole gumba/.test(app), 'the Swahili thumbprint label is gone');
});

test('the recommendation section captures the officer\'s own name and signature', () => {
  const app = appSrc();
  const view = app.slice(app.indexOf('card-h">5. Team recommendation'), app.indexOf("$('#lnSaveRec').onclick"));
  assert.ok(/id="lnOfficerName"/.test(view), 'an officer name field is offered');
  assert.ok(/captureRowPad_\('Sahihi ya afisa/.test(view), 'an officer signature pad is offered');
  const wire = app.slice(app.indexOf("$('#lnSaveRec').onclick"), app.indexOf("$('#lnSaveGuar').onclick"));
  assert.ok(/officerSigPad/.test(wire), 'the officer signature pad is actually saved');
  assert.ok(/officer_name:\s*\$\('#lnOfficerName'\)\.value\.trim\(\)/.test(wire), 'the officer name field is sent to the server');
  assert.ok(/officer_signature_url:/.test(wire), 'the officer signature path is sent to the server');
});

/* THE CONSENT FORM, WHEN THE MONEY GOES TO SOMEONE ELSE'S NUMBER.
   "The assessments always have a nida form filled for customers who receive money with nos
   that ain't under their registration so there our camera has to take 2 photos, of the doc
   and the 2nd the customer holding it." */
test('personal details offers the two-photo consent form capture for a receiving number that is not the customer\'s own', () => {
  const app = appSrc();
  const card = app.slice(app.indexOf('card-h">1. Personal details'), app.indexOf('lnSavePersonal'));
  assert.ok(/captureRowPhoto_\('Fomu ya idhini/.test(card), 'the consent-form-document capture is offered');
  assert.ok(/captureRowPhoto_\('Mteja akishikilia fomu/.test(card), 'the customer-holding-the-form capture is offered');
  const wire = app.slice(app.indexOf('var PATHS = {'), app.indexOf("$('#lnSaveRec').onclick"));
  assert.ok(/'other-number-form'/.test(wire), 'the document photo is uploaded as its own kind');
  assert.ok(/'other-number-form-holder'/.test(wire), 'the holder photo is uploaded as its own kind');
  assert.ok(/other_number_form_url:/.test(wire) && /other_number_form_holder_url:/.test(wire),
    'both paths are sent to the server on save');
});

/* "our system photos should have timestamp too" / "our timestamp could capture location and
   user who took it too" -- burned into the picture itself, not left as metadata that does not
   survive the picture leaving this system. GPS is requested the moment the overlay opens (the
   whole time the officer spends framing the shot to resolve in), and must never hold up the
   shutter if it doesn't land in time. */
test('every KYC photo is stamped with the date/time, the officer, and a GPS fix when one lands in time', () => {
  const app = appSrc();
  const stamp = app.slice(app.indexOf('function stampPhoto_'), app.indexOf('function openCameraOverlay_'));
  assert.ok(/S\.me\s*&&\s*S\.me\.name/.test(stamp), 'the signed-in officer is read into the stamp');
  assert.ok(/geoCoords\s*\?/.test(stamp), 'a GPS fix is included when one is available');
  assert.ok(/fillRect|fillText/.test(stamp), 'the stamp is actually drawn onto the canvas');

  const overlay = app.slice(app.indexOf('function openCameraOverlay_'), app.indexOf('function wirePhotoCapture_'));
  assert.ok(/navigator\.geolocation\.getCurrentPosition\(/.test(overlay), 'a GPS reading is requested when the overlay opens');
  assert.ok(/stampPhoto_\(ctx,\s*c\.width,\s*c\.height,\s*geoCoords\)/.test(overlay),
    'the capture handler actually stamps the frame before it is encoded');
  const shot = overlay.slice(overlay.indexOf('shotBtn.onclick'));
  assert.ok(shot.indexOf('stampPhoto_(') < shot.indexOf('toDataURL('),
    'stamping happens before the image is turned into the data URL that gets uploaded');
});

/* THE NEIGHBOUR'S NUMBER -- WHO TO ASK IF WE CAN'T REACH THE CUSTOMER.
   "add neighbor no at customer service, they ask them who is near when we can't reach you,
   and not the guarantor, so we have alt no and neighbor no" */
test('customer service registration asks for a neighbour\'s phone, distinct from the guarantor', () => {
  const app = appSrc();
  const form = app.slice(app.indexOf('function lnCsRegisterForm_'), app.indexOf('/* ---------- Manager: assignment'));
  assert.ok(/id="lnNeighborNo"/.test(form), 'a neighbour-phone field is offered at customer service');
  assert.ok(/neighbor_no:\s*\$\('#lnNeighborNo'\)\.value\.trim\(\)/.test(form), 'it is sent to csRegister on submit');
});

/* "the 5 extra guarantors, 3 are (*) compulsory to fill" */
test('the first 3 of the 5 extra guarantor contacts are required before the guarantor section saves', () => {
  const app = appSrc();
  const card = app.slice(app.indexOf('Wadhamini wa ziada'), app.indexOf("$('#lnSaveGuar').onclick"));
  assert.ok(/req\s*=\s*i\s*<\s*3/.test(card), 'the first 3 of the 5 are marked as the required ones');
  const guarStart = app.indexOf("$('#lnSaveGuar').onclick");
  const wire = app.slice(guarStart, app.indexOf('Promise.all([', guarStart));
  assert.ok(/reqI\s*<\s*3/.test(wire), 'the save handler checks exactly the first 3');
  assert.ok(/return;/.test(wire), 'the save is actually blocked when one of the 3 is missing, not just warned about');
});

/* "For the officers with no hopelock app but allowed location, gm asked, can we track were
   they are by the devices without lockapp ... put their live location link on their rows in
   settings nav system view not call view" */
test('Settings offers a button to the officer-locations screen, with a real maps link per row', () => {
  const app = appSrc();
  assert.ok(/id:'officerloc'/.test(app), 'a nav entry exists for the screen (hidden, reached from a button)');
  const settingsView = page('admin').slice(page('admin').indexOf('VIEWS.settings = function'));
  assert.ok(/id="sgOfficerLoc"/.test(settingsView), 'Settings offers a button into it');
  const wire = app.slice(app.indexOf("var sgOfficerLoc = document.getElementById"), app.indexOf("var so = document.getElementById('soToggle')"));
  assert.ok(/go\('officerloc'\)/.test(wire), 'the button actually navigates to the new screen');

  const view = page('reports').slice(page('reports').indexOf('VIEWS.officerloc = function'));
  assert.ok(/srv\('officerLocationsList'\)/.test(view), 'the screen reads the new server function');
  assert.ok(/https:\/\/www\.google\.com\/maps\?q=/.test(view), 'each row gets a real Google Maps link');
  assert.ok(/target="_blank"/.test(view), 'opened as a real link (now safe -- see onCreateWindow in MainActivity.java)');
});

/* RUN-ME-011: business grows from 1 photo to 3 named ones, residence from 1 to 4 each. */
test('business verification offers all three named photos and saves all three', () => {
  const app = appSrc();
  const card = app.slice(app.indexOf('card-h">2. Business verification'), app.indexOf("$('#lnSaveGuar').onclick"));
  assert.ok(/lnBizPhotoBtn/.test(card) && /lnBizPhoto2Btn/.test(card) && /lnBizPhoto3Btn/.test(card),
    'three distinct capture buttons are offered');
  const wire = app.slice(app.indexOf("$('#lnSaveBusiness').onclick"), app.indexOf("$('#lnSubmitRec').onclick"));
  assert.ok(/business_verify_photo_url:\s*PATHS\.bizPhoto,/.test(wire), 'the first photo is sent');
  assert.ok(/business_verify_photo2_url:\s*PATHS\.bizPhoto2/.test(wire), 'the second photo is sent');
  assert.ok(/business_verify_photo3_url:\s*PATHS\.bizPhoto3/.test(wire), 'the third photo is sent');
});

test('customer and guarantor residence verification each offer and save four photos', () => {
  const app = appSrc();
  const custCard = app.slice(app.indexOf('card-h">3. Customer residence verification'), app.indexOf('card-h">4. Guarantor'));
  for (const id of ['lnCustResPhotoBtn', 'lnCustResPhoto2Btn', 'lnCustResPhoto3Btn', 'lnCustResPhoto4Btn']) {
    assert.ok(custCard.includes(id), 'customer residence offers ' + id);
  }
  const guarCard = app.slice(app.indexOf('card-h">4. Guarantor'), app.indexOf('Wadhamini wa ziada'));
  for (const id of ['lnGResPhotoBtn', 'lnGResPhoto2Btn', 'lnGResPhoto3Btn', 'lnGResPhoto4Btn']) {
    assert.ok(guarCard.includes(id), 'guarantor residence offers ' + id);
  }
  const resWire = app.slice(app.indexOf("$('#lnSaveResidence').onclick"), app.indexOf("$('#lnSaveBusiness').onclick"));
  for (const key of ['residence_verify_photo_url', 'residence_verify_photo2_url', 'residence_verify_photo3_url', 'residence_verify_photo4_url']) {
    assert.ok(resWire.includes(key + ':'), 'residence save sends ' + key);
  }
  const guarWire = app.slice(app.indexOf("$('#lnSaveGuar').onclick"), app.indexOf("$('#lnSaveResidence').onclick"));
  for (const key of ['residence_verify_photo_url', 'residence_verify_photo2_url', 'residence_verify_photo3_url', 'residence_verify_photo4_url']) {
    assert.ok(guarWire.includes(key + ':'), 'guarantor save sends ' + key);
  }
});

/* "10-photo contract capture + WhatsApp share with autogenerated caption" (RUN-ME-011) */
test('the recommendation stage offers a 10-page contract capture and a WhatsApp share button', () => {
  const app = appSrc();
  const panel = app.slice(app.indexOf('card-h">5. Team recommendation'), app.indexOf('/* ---------- ID type'));
  assert.ok(/id="lnContractAddBtn"/.test(panel), 'a page-add button is offered');
  assert.ok(/id="lnContractWaBtn"/.test(panel), 'a WhatsApp share button is offered');
  assert.ok(/id="lnContractCount"/.test(panel), 'a running count out of 10 is shown');

  assert.ok(/kycUpload_\(loan\.id,\s*'contract'/.test(app.slice(app.indexOf("$('#lnContractAddBtn').onclick"), app.indexOf("$('#lnContractWaBtn').onclick"))),
    'each captured page uploads with kind contract');
  const waStart = app.indexOf("$('#lnContractWaBtn').onclick");
  const waWire = app.slice(waStart, app.indexOf("$('#lnSavePersonal').onclick", waStart));
  // "Share on WhatsApp button must go with the existing images in their order, the 1st
  // picture with the whole KYC text automatic" -- the button hands the captured pages, in
  // capture order, and the KYC caption to the browser's own share sheet, through the one
  // shareOnWhatsApp_ helper both this button and the plan's own share button call.
  assert.ok(/shareOnWhatsApp_\(\$\('#lnContractWaBtn'\), function\(\)\{ return srv\('contractPhotosForShare', \{ loan_id: loan\.id \}\)/.test(waWire),
    'it asks the server for the captured pages, in order');
  const helper = app.slice(app.indexOf('function openWaTextOnly_('), app.indexOf('function mapLink_('));
  assert.ok(/navigator\.share\(/.test(helper), 'and shares them (with the images) through the share sheet');
  assert.ok(/buildKycText_\(\)/.test(helper), 'the whole KYC text rides as the share\'s caption');
  assert.ok(/wa\.me\/\?text=/.test(helper), 'a browser that cannot share files at all still gets the text-only fallback');
  assert.ok(/window\.open\(/.test(helper), 'the fallback actually opens the link (window.open, now safe -- see onCreateWindow)');
});

/* "horizontal (not vertical) assessment stage switcher with business as 2nd stage" and
   "sticky customer card header while scrolling" */
test('the assessment drawer has a sticky horizontal stage switcher, business as the 2nd stage', () => {
  const app = appSrc();
  const drawerCall = app.slice(app.indexOf('function lnTeamAssessForm_'), app.indexOf('// ---- ID type'));
  assert.ok(/class="ln-sticky"/.test(drawerCall), 'the header + switcher are in the sticky box');
  assert.ok(/class="ln-stagebar"/.test(drawerCall), 'a horizontal stage bar is rendered');
  const order = ['personal', 'business', 'residence', 'guarantor', 'recommendation']
    .map(s => drawerCall.indexOf("data-stage=\"" + s + "\""));
  for (let i = 1; i < order.length; i++) assert.ok(order[i - 1] < order[i], 'stages render personal, business, residence, guarantor, recommendation in order');
  assert.equal(order.indexOf(order[1]), 1, 'business is the 2nd stage');

  const css = app.slice(app.indexOf('/* THE ASSESSMENT DRAWER'), app.indexOf('.ln-dots{'));
  assert.ok(/position:sticky/.test(css), 'the header is actually pinned with position:sticky, not just styled to look like it');

  const wire = app.slice(app.indexOf("querySelectorAll('.ln-stage-btn')"), app.indexOf('// ---- NIDA/phone'));
  assert.ok(/classList\.toggle\('on'/.test(wire), 'clicking a stage tab actually shows its panel');
});

/* "NIDA/phone number progress-dot input" -- digits shown as a count, never masked. */
test('NIDA and phone fields in the assessment drawer show a digit-progress-dot row', () => {
  const app = appSrc();
  const dotsFn = app.slice(app.indexOf('function wireDigitDots_'), app.indexOf('function lnReasonPrompt_'));
  assert.ok(/\.match\(\/\\d\/g\)/.test(dotsFn), 'only digits are counted, not every character typed');
  assert.ok(!/type\s*=\s*.password/.test(dotsFn), 'the input itself is never masked -- it only reports a count');

  const wire = app.slice(app.indexOf('function lnTeamAssessForm_'), app.indexOf('function lnSeniorView_'));
  assert.ok(/wireDigitDots_\('lnIdNo'/.test(wire), 'the NIDA field is wired');
  assert.ok(/wireDigitDots_\('lnGPhone'/.test(wire), 'the guarantor phone field is wired');
  assert.ok(/wireDigitDots_\('lnMobileAlt'/.test(wire), 'the alternate phone field is wired');
});

/* "call verification tick at approval tied to min-seconds threshold from the approver's own
   call-sync login" */
test('the credit approval drawer shows a call-verification tick read from the server, not a checkbox', () => {
  const app = appSrc();
  const fn = app.slice(app.indexOf('function lnCreditForm_'), app.indexOf('function lnDisburseForm_'));
  assert.ok(/id="lnCallVerify"/.test(fn), 'a place to show the result is offered');
  assert.ok(/srv\('creditCallCheck'/.test(fn), 'it reads the server-side check');
  assert.ok(/r\.verified/.test(fn), 'the result actually drives what is shown');
  assert.ok(!/type="checkbox"[^>]*lnCallVerify|id="lnCallVerify"[^>]*type="checkbox"/.test(fn),
    'it is not a box anyone could just tick');
});

/* "a new Assessment Plan nav, team-pivoted, only future dates editable, autodelete after 30
   days, autodelete once a matching approved loan appears, dropdown stale-reason comments, an
   ED/elapsed-days column" */
test('the Assessment Plan screen is a real nav entry that reads and writes the new server functions', () => {
  const app = appSrc();
  assert.ok(/id:'ln_assess_plan'/.test(app), 'a NAV_LOAN entry exists');

  const view = app.slice(app.indexOf('VIEWS.ln_assess_plan = function'), app.indexOf('function todayKey_'));
  assert.ok(/srv\('assessmentPlanList'/.test(view), 'the list reads the new server function');
  assert.ok(/elapsedDays/.test(view), 'the ED column is shown');
  assert.ok(/min="'\s*\+\s*esc\(todayKey_\(\)\)/.test(view), 'the add form\'s own date input refuses a past date');

  const addWire = app.slice(app.indexOf('function wireLnAssessPlan_'), app.indexOf('function lnAssessPlanForm_'));
  assert.ok(/assessmentPlanSave/.test(addWire), 'adding a plan calls assessmentPlanSave');

  const form = page('loan').slice(page('loan').indexOf('function lnAssessPlanForm_'));
  assert.ok(/locked\s*=\s*row\.planned_date\s*<\s*todayKey_\(\)/.test(form), 'past-dated rows are locked client-side too');
  assert.ok(/lnPlanEditReason/.test(form), 'the stale-reason dropdown is offered');
  assert.ok(/assessmentPlanDelete/.test(form), 'a plan can be deleted from the drawer');
});

/* "Users with multiple teams should also be able to create assessment plan ... they get their
   granted teams at access codes as we always pivot" */
test('the Assessment Plan screen pivots by granted team and lets a multi-team code pick one on add and edit', () => {
  const app = appSrc();
  const view = app.slice(app.indexOf('VIEWS.ln_assess_plan = function'), app.indexOf('function todayKey_'));
  assert.ok(/srv\('assessmentPlanList',\s*\{\s*team:\s*S\.args\.team/.test(view), 'the list is asked for the pivoted team');
  assert.ok(/<select data-arg="team">/.test(view), 'the bar carries the team pivot (auto-wired like every other data-arg)');
  assert.ok(/id="lnPlanTeam"/.test(view), 'the add form offers a team picker');
  assert.ok(/LN_PLAN_TEAMS_\.length\s*>\s*1/.test(view), 'both appear only when there is more than one team to choose from');
  const addWire = app.slice(app.indexOf('function wireLnAssessPlan_'), app.indexOf('function lnAssessPlanForm_'));
  assert.ok(/team:\s*teamSel\s*\?\s*teamSel\.value/.test(addWire), 'the picked team is sent on add');
  const form = page('loan').slice(page('loan').indexOf('function lnAssessPlanForm_'));
  assert.ok(/id="lnPlanEditTeam"/.test(form), 'the edit drawer offers the team picker on a future-dated plan');
  assert.ok(/fields\.team\s*=\s*editTeam\s*\?\s*editTeam\.value\s*:\s*row\.team/.test(form), 'and sends it, falling back to the row\'s own team');
});

/* "Importing payment at finance always require transaction ID too" */
test('the finance payment import asks for TRANS_NO and stops on a line without one before sending', () => {
  const app = appSrc();
  const form = app.slice(app.indexOf('function lnImportPaymentsForm_'), app.indexOf("lnAct('financeImportPayments'"));
  assert.ok(/REF, AMOUNT, TRANS_NO, PAID_BY/.test(form), 'the paste format names the transaction column');
  assert.ok(/trans_no:\s*p\[2\]/.test(form), 'the third column is sent as trans_no');
  assert.ok(/if \(p\[0\] && !p\[2\]\) missing\.push/.test(form), 'a line with a ref but no transaction ID is collected');
  assert.ok(/if \(missing\.length\)[\s\S]*return;/.test(form), 'and the import is stopped, not sent with the gap');
});

/* A BUTTON THAT DOES NOTHING IS WORSE THAN NO BUTTON.

   "+ New team" on Teams & Staff was drawn for every admin and wired to nothing -- the drawer
   knew how to make a team, no click ever opened it that way, and nobody could tell from the
   screen. Nothing here read the front end for that shape, so it sat there through many
   releases. This is the check: every <button id="x"> the page can draw has to be looked up by
   that id somewhere in the same file. A handler that is never attached is the exact failure
   mode "the button does nothing" describes, and it is the cheapest thing in the world to test.
   (Buttons without an id are wired by class or data-attribute and are not this test's job.) */
test('every button app.html draws with an id is looked up by that id somewhere in the file', () => {
  const app = appSrc();
  const drawn = new Set([...app.matchAll(/<button[^>]*\bid="([A-Za-z0-9_-]+)"/g)].map(m => m[1]));
  assert.ok(drawn.size > 100, 'the page draws its buttons with ids (' + drawn.size + ' found)');
  const unwired = [...drawn].filter(id => {
    const looked = new RegExp("getElementById\\(\\s*'" + id + "'\\s*\\)|\\$\\(\\s*'#" + id + "'\\s*\\)|querySelector\\(\\s*'#" + id + "\\b");
    return !looked.test(app);
  });
  assert.deepEqual(unwired, [], 'buttons drawn with an id nothing ever wires: ' + unwired.join(', '));
});

/* And the mirror: wiring left behind after its card was removed. The follow-up clean, rebuild
   register and duplicate-sweep cards were taken out of Settings on purpose (see api/upload.js)
   and their click handlers stayed for months, looking up ids no screen draws. Harmless to the
   user, but every dead lookup is one more place a reader has to check before trusting that a
   feature exists. Dynamic ids (built with + at render time) are excused by prefix. */
test('every id app.html looks up with getElementById is one some screen can draw', () => {
  const app = appSrc();
  const rendered = new Set([...app.matchAll(/\bid=(?:"|'|\\")?([A-Za-z0-9_-]+)/g)].map(m => m[1]));
  const dynPrefix = [...app.matchAll(/id="([A-Za-z0-9_-]+)'\s*\+/g)].map(m => m[1]);
  const looked = new Set([...app.matchAll(/getElementById\(\s*'([A-Za-z0-9_-]+)'\s*\)/g)].map(m => m[1]));
  /* An id handed to a helper (kpi(..., 'presCount') draws id="presCount" and id="presCountS")
     or assigned in code (f.id = 'printFrame') is drawable too: it appears as a quoted string
     somewhere OTHER than the lookup itself. */
  const quotedElsewhere = id => {
    const all = app.split("'" + id + "'").length - 1;
    const asLookup = (app.match(new RegExp("getElementById\\(\\s*'" + id + "'\\s*\\)", 'g')) || []).length;
    return all > asLookup;
  };
  const orphan = [...looked].filter(id => !rendered.has(id)
    && !dynPrefix.some(p => id.startsWith(p))
    && !quotedElsewhere(id) && !(id.endsWith('S') && quotedElsewhere(id.slice(0, -1))));
  assert.deepEqual(orphan, [], 'ids looked up that no screen draws: ' + orphan.join(', '));
});

/* Reversals is three parties, and the screen only offers each of them their own half.
   Credit files the request (the server gates reversalRequest on `credit`); finance and the GM
   sign. Drawn for finance and gm only, a credit analyst could not reach the screen at all, and
   a finance user who chose "request one" was refused by the server after typing the reason. */
test('the Reversals nav admits credit, and the screen offers each tab only its own half', () => {
  const app = appSrc();
  assert.ok(/id:'ln_reversals',[^\n]*tab:\['finance','gm','loan_credit'\]/.test(app), 'loan_credit is on the nav gate');
  const view = app.slice(app.indexOf('VIEWS.ln_reversals'), app.indexOf('/* ---------- GM: carriers'));
  assert.ok(/var canAsk = lnHolds_\('loan_credit'\)/.test(view), 'the request scope hinges on holding loan_credit');
  assert.ok(/\(canAsk \? '<option value="eligible"/.test(view), 'and the "request one" option is only drawn for them');
  assert.ok(/var financePending = finTurn && lnHolds_\('finance'\)/.test(view), 'finance buttons need the finance tab');
  assert.ok(/var gmTurn = gmChain && lnHolds_\('gm'\)/.test(view), 'GM buttons need the gm tab');
  assert.ok(/Waiting for finance to sign|Waiting for the GM to sign/.test(view), 'everyone else is told whose signature it waits for');
});

/* "Hope loan tabs are misbehaving, appearing to roles i havent ticked for."
   Two leaks, both closed here. (1) `credit` was one word for HOPE PMO's Credit Analysts and
   HOPE Loan's Credit · Approval, so a PMO credit role was handed the HOPE Loan section. No
   HOPE Loan tab word may equal a HOPE PMO nav id or tab. (2) The role editor listed the
   HOPE Loan words in one flat run with the PMO ones, so `gmo` or `manager` got ticked for a
   role by that name. The editor now draws HOPE Loan's under their own heading. */
test('no HOPE Loan tab word is also a HOPE PMO tab, and the role editor keeps the two apart', () => {
  const app = appSrc();
  const navBlock = app.slice(app.indexOf('var NAV = ['), app.indexOf('var NAV_LOAN = ['));
  const loanBlock = app.slice(app.indexOf('var NAV_LOAN = ['), app.indexOf('];', app.indexOf('var NAV_LOAN = [')));
  const pmoWords = new Set([...navBlock.matchAll(/\bid:'([a-z_]+)'/g)].map(m => m[1])
    .concat([...navBlock.matchAll(/\btab:'([a-z_]+)'/g)].map(m => m[1])));
  const loanWords = new Set([...loanBlock.matchAll(/'([a-z_]+)'/g)].map(m => m[1]).filter(w => !w.startsWith('ln_')));
  const shared = [...loanWords].filter(w => pmoWords.has(w));
  assert.deepEqual(shared, [], 'a word that opens both systems: ' + shared.join(', '));
  assert.ok(loanWords.has('loan_credit') && !loanWords.has('credit'), 'HOPE Loan credit is loan_credit');
  const form = app.slice(app.indexOf('function roleForm('), app.indexOf('function teamForm('));
  assert.ok(/Tabs — HOPE PMO/.test(form) && /Tabs — HOPE Management/.test(form) && /Tabs — HOPE Loan/.test(form), 'three headed lists');
  assert.ok(/all\.filter\(function\(t\)\{ return !isLoanTab_\(t\) && !isMgmtTab_\(t\); \}\)/.test(form), 'PMO words in the first');
  assert.ok(/all\.filter\(isMgmtTab_\)/.test(form), 'HOPE Management words in the second');
  assert.ok(/all\.filter\(isLoanTab_\)/.test(form), 'HOPE Loan words in the third');
});

/* THE THIRD DIVISION -- "App is becoming bigger as we had hopeloan and hope pmo divisions in the
   left nav we now have to have 3 by adding hope management ... since there are many tabs not
   associated with portfolio followups". The company screens carry div:'mgmt' on their NAV
   entry, are drawn under their own heading in MGMT_ORDER, and tick in their own list on Roles
   & access; the sidebar's headings appear only when more than one division is drawn. */
test('the sidebar has three divisions: HOPE Loan, HOPE PMO and HOPE Management, one definition each', async () => {
  const vm = await import('node:vm');
  const core = appCore();
  const navSrc = core.match(/var NAV = \[[\s\S]*?\n\];/)[0];
  const orderSrc = core.match(/var MGMT_ORDER = \[[\s\S]*?\];/)[0];
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(navSrc + '\n' + orderSrc, ctx);
  // Out of the vm realm (its Array is not this realm's Array, and strict deepEqual minds).
  const nav = JSON.parse(JSON.stringify(ctx.NAV)), order = JSON.parse(JSON.stringify(ctx.MGMT_ORDER));
  const mgmt = nav.filter(n => n.div === 'mgmt').map(n => n.id);
  // Part 256 (21 Dec): Funds and Finance are ONE entry each (grp_funds, grp_finance); the nine services they hold are tabs of their own, reached by a bar of buttons
  // at the top of each, and carry pane: instead of a place in this order.
  // Part 263 (21 Dec): the Staff changes tab (the HR shift and inactivation workflow) sits right after the advance desk's staff register.
  // Part 271 (22 Dec): the Bundle Reports tab (usage only) stands where the request tab stood; the requests are a service of Finance (a pane: no place of its own in this order).
  // Part 275 (22 Dec): the Visit check tab (a leader's follow-up visit photos, verified or rejected) sits right after Recommendations.
  // Part 283 (22 Dec): the Cars tab (the drivers' reports, to look at) sits right after it.
  const expected = ['teams', 'advstaff', 'staffchg', 'recomm', 'visitchk', 'fleet', 'bundlerep', 'grp_funds', 'grp_finance',
    'leavereq', 'leaveappr', 'leaverep', 'hopeadmin', 'footrain', 'fofeedback', 'deduct',
    'commission', 'bonusplan', 'checklist', 'devlock', 'devunlock', 'perf', 'audit', 'hopeai', 'usermgmt', 'settings'];
  assert.deepEqual(order, expected, 'the management division, in its own order');
  for (const id of expected) assert.ok(mgmt.includes(id), id + ' is flagged div:mgmt');
  for (const id of mgmt) assert.ok(order.includes(id) || nav.find(n => n.id === id).hidden || nav.find(n => n.id === id).pane, id + ' is flagged but not placed (hidden ones ride on their screen, a service of Funds or Finance rides in its group)');
  for (const id of ['dashboard', 'apps', 'followup', 'expected', 'weekly', 'legal', 'calls', 'upload', 'present', 'credit', 'par', 'reports']) {
    assert.ok(!mgmt.includes(id), id + ' stays HOPE PMO: it is portfolio work');
  }
  assert.ok(/function isMgmtId_\(id\)/.test(core), 'one helper names the division');
  const build = core.slice(core.indexOf('function buildNav(){'), core.indexOf('/* ====', core.indexOf('function buildNav(){')));
  assert.ok(/label: 'HOPE Loan'/.test(build) && /label: 'HOPE PMO'/.test(build) && /label: 'HOPE Management'/.test(build), 'three sections');
  assert.ok(/n\.div !== 'mgmt' && allowed\(n\.id\) && !n\.hidden/.test(build), 'HOPE PMO is everything not flagged');
  assert.ok(/MGMT_ORDER\.map\(/.test(build) && /if \(sections\.length > 1\)/.test(build), 'drawn in MGMT_ORDER, headings only when more than one division shows');
  assert.ok(/function isMgmtTab_\(t\)\{ return !isLoanTab_\(t\) && \(isMgmtId_\(t\) \|\| t === 'advfinal' \|\| !!FLEET_TICK_WORDS_\[t\]\); \}/.test(page('admin')), 'Roles & access reads the same flag (advfinal and the cars\' parts, permissions with no nav of their own, sit with the management ticks)');
});

/* "Leader Reports folds into this tab (as leader reports are the same thing as weekly then
   just combine)" (12 Dec 2026) ... "The new leader reports should have two content types in
   it. Today's performance and weekly." (15 Dec 2026) -- the owner (handbook Part 231).
   Leader Reports is unchanged (it already had both: `sections`, today's performance by role,
   and the Orodha, the week by leader) -- folding it in means it is reached FROM Weekly Report
   instead of from its own sidebar tile, the same mechanism teamtrend's dot already uses. */
test('Leader Reports has no sidebar tile of its own; Weekly Report reaches it and it reaches back', async () => {
  const vm = await import('node:vm');
  const core = appCore();
  const navSrc = core.match(/var NAV = \[[\s\S]*?\n\];/)[0];
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(navSrc, ctx);
  const nav = JSON.parse(JSON.stringify(ctx.NAV));
  const reports = nav.find(n => n.id === 'reports');
  assert.ok(reports && reports.hidden === true, 'reports is hidden: no sidebar tile of its own');
  assert.equal(reports.label, 'Leader Reports', 'go() and the title bar still know it when it is open');
  assert.equal(reports.div, undefined, 'still HOPE PMO, not moved into HOPE Management by this');

  const weekly = core.slice(core.indexOf('VIEWS.weekly = function'), core.indexOf('VIEWS.complaints = function'));
  assert.ok(/data-go="reports" data-carry="weekOf"/.test(weekly),
    "Weekly Report has a button to today's performance, carrying the chosen week across");

  const rep = page('reports');
  const view = rep.slice(rep.indexOf('VIEWS.reports = function'), rep.indexOf('VIEWS.commission = function'));
  assert.ok(/data-go="weekly" data-carry="weekOf"/.test(view),
    'Leader Reports has a button back to the weekly report, carrying the chosen week across');
});

/* "switchable week (current/previous/next, Mon-Sun, no date picker)" -- item 13 of the 12 Dec
   2026 standing order (handbook Part 232). The step arrows and the back-to-this-week jump
   already serve current/previous/next (weekBar); this is the one piece of item 13 that is
   purely about the week BAR itself and needed no new data: the free-typed native date field is
   dropped for Weekly Report alone, an opt-in on the one shared weekBar() every other screen
   (Dashboard, Commission, the Expected tab, Leader Reports, the Presentation) still calls with
   no third argument. */
test('Weekly Report\'s week bar drops the date picker; every other screen\'s keeps it', () => {
  const core = appCore();
  const barFn = core.slice(core.indexOf('function weekBar(d, extra, opts){'), core.indexOf('function wireWeekBar(){'));
  assert.ok(barFn.length > 200, 'the function is found whole');
  assert.ok(/var noPicker = !!\(opts && opts\.noDatePicker\);/.test(barFn), 'one flag, read off the third argument');
  assert.ok(/noPicker\s*\n\s*\? '<span class="chip" style="font-weight:600">' \+ esc\(shown\) \+ '<\/span>'\s*\n\s*: '<input type="date" data-week="1" value="' \+ esc\(shown\) \+ '">'/.test(barFn),
    'the input is replaced by the same week, as plain escaped text, never dropped silently');

  // RUN it both ways: the markup itself, not only the source, differs exactly where it should.
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const bar = html => '<div class="bar">' + html + '</div>';
  const weekBar = new Function('esc', 'bar', barFn + '\nreturn weekBar;')(esc, bar);
  const d = { weekOf: '2026-12-14', weekRequested: '', pastWeek: false, weekFuture: false };
  const withPicker = weekBar(d, '', {});
  assert.ok(/<input type="date" data-week="1" value="2026-12-14">/.test(withPicker), 'with no option (or an empty one), the input is exactly as it always was');
  assert.ok(!/<span class="chip" style="font-weight:600">/.test(withPicker), 'and the plain-text stand-in is not drawn alongside it');
  const noPicker = weekBar(d, '', { noDatePicker: true });
  assert.ok(!/<input type="date"/.test(noPicker), 'asked for, the native date field is gone');
  assert.ok(/<span class="chip" style="font-weight:600">2026-12-14<\/span>/.test(noPicker), 'and the chosen Monday still shows, as text, where it stood');
  assert.ok(/data-week-step="-1"/.test(noPicker) && /data-week-step="1"/.test(noPicker), 'the previous/next arrows stay (current/previous/next does not depend on the input)');
  const onPast = weekBar({ ...d, pastWeek: true, weekEnd: '2026-12-11', asOfDate: '2026-12-15' }, '', { noDatePicker: true });
  assert.ok(/Rudi wiki hii \/ Back to this week/.test(onPast), 'and "back to this week" -- the third word of current/previous/next -- is unaffected');

  // THE ONE CALLER: Weekly Report passes the option; it is the only screen that does.
  const weekly = core.slice(core.indexOf('VIEWS.weekly = function'), core.indexOf('VIEWS.complaints = function'));
  assert.ok(/weekBar\(d, '<button class="syncdot"[\s\S]*?\{ noDatePicker: true \}\)/.test(weekly), 'Weekly Report\'s own weekBar call carries the option');
  assert.equal((core.match(/noDatePicker/g) || []).length, 2, 'the word appears exactly twice in app.html: where weekBar reads it, and where Weekly Report alone sets it');

  // EVERY OTHER SCREEN: untouched, by a plain count across the files that also print a week bar.
  const presentJs = page('present'), reportsJs = page('reports');
  assert.equal((presentJs.match(/noDatePicker/g) || []).length, 0, 'the Presentation never asks for it');
  assert.equal((reportsJs.match(/noDatePicker/g) || []).length, 0, 'neither Commission nor Leader Reports (both in reports.js) ask for it');
  assert.equal((core.match(/weekBar\(/g) || []).length, 4, 'the shared function has exactly these callers in app.html: the def itself, Dashboard, the Expected tab, Weekly Report');
});

/* "red cells below average" -- item 13 of the 12 Dec 2026 standing order (handbook Part 233).
   RESEARCHED FIRST, not guessed: the generic colour rule (colourCtx_/pctClass_/cellCls_,
   quoted at app.html:2494-2520 in the owner's own earlier words -- "those below average are
   red ... team names column or officers names column below gen average should be on red ...
   current settings to apply everywhere") was ALREADY wired into every board() table, Weekly
   Report's percentage columns among them, the moment a kind:'pct' column and a total row
   exist. It was never missing a RULE here -- it was missing the one thing that makes a NAME
   go red alongside its own figure (avgKey, the same mechanism the dashboard's Orodha already
   uses), and a sentence on screen saying so. Both are added; nothing new is computed.

   SCOPED ON PURPOSE, and said on screen: the floor is d.teamTotals, the teams THIS viewer can
   see, never the whole company's -- the costlier, company-wide reading Orodha was built for
   on a LATER, separate order would need its own cached, unrestricted re-run, and nobody has
   asked for that on Weekly Report. */
test('Weekly Report: the Team name goes red beside its own board\'s red percentage, and says so', () => {
  const core = appCore();
  const weekly = core.slice(core.indexOf('VIEWS.weekly = function'), core.indexOf('VIEWS.complaints = function'));

  // SOURCE PINS: one wrapper, applied to exactly the four target-based boards, each answering
  // to its OWN percentage; Branch and wDebt (its own fell/rose rule) are deliberately untouched.
  assert.ok(/var byAvg_ = function\(key\)\{ return function\(c\)\{ c\.avgKey = key; return c; \}; \};/.test(weekly),
    'one small wrapper, defined once, the same shape as the dashboard\'s own byMonth helper');
  assert.ok(/\[col\('branch','Branch'\), byAvg_\('salesPct'\)\(col\('team','Team'\)\)/.test(weekly), 'wSales: Team answers to salesPct');
  assert.ok(/\[col\('branch','Branch'\), byAvg_\('success'\)\(col\('team','Team'\)\)/.test(weekly), 'wC16: Team answers to Success %');
  assert.ok(/\[col\('branch','Branch'\), byAvg_\('collPct'\)\(col\('team','Team'\)\)/.test(weekly), 'wColl: Team answers to Collection %');
  assert.ok(/\[col\('branch','Branch'\), byAvg_\('recPct'\)\(col\('team','Team'\)\)/.test(weekly), 'wRec: Team answers to Recovery %');
  const wDebt = weekly.slice(weekly.indexOf("board('wDebt'"));
  assert.ok(/\[col\('branch','Branch'\), col\('team','Team'\), col\('mondayDebt'/.test(wDebt),
    'wDebt keeps its own fell/rose rule, untouched -- no avgKey, on purpose');
  assert.equal((weekly.match(/byAvg_\(/g) || []).length, 4, 'exactly the four target-based boards opt in, none twice');

  // THE LEGEND: what red/green/black mean is said on screen now, in both languages, and says
  // plainly that the line is this viewer's own teams -- never the whole company's.
  assert.ok(/Rangi \/ Colours: jina la Timu linakuwa nyekundu pamoja na asilimia ya bodi hiyo/.test(weekly));
  assert.ok(weekly.includes('The Team name turns red along with that board’s own percentage'));
  assert.ok(/not the whole company/.test(weekly), 'and says it is scoped, never the costlier company-wide reading');
  // The Swahili sentence runs across two adjacent string literals in the source (joined by +
  // at the JS level, so the two glue into one sentence only once the page actually runs) --
  // matched here as the two fragments the source really holds, not as one continuous run.
  assert.ok(weekly.includes('Success % (Count 1–6)\''), 'the Swahili sentence names Count 1–6\'s own percentage');
  assert.ok(weekly.includes('haina lengo lililowekwa Settings, kwa hiyo haiwezi kuwa kijani'),
    'and says it can only stay black or go red, in Swahili');
  assert.ok(weekly.includes('Success % (Count 1–6) has no target set'),
    'and names the one board whose percentage can only ever be black or red, never green, in English (one contiguous string literal)');

  // RUN the real rule end to end (NAME_KEYS and targetOf_ for real, not stubbed) on a
  // wSales-shaped table -- the floor is this one answer's own total row.
  const M = liftColourRule();
  assert.equal(M.NAME_KEYS.team, 1, '\'team\' is in the shared list the rule may redden');
  assert.equal(M.NAME_KEYS.branch, undefined,
    '\'branch\' is deliberately not -- widening that shared, global list for a reddening nobody asked to extend company-wide is a bigger change than this one');
  const cols = [{ key: 'branch', label: 'Branch' }, { key: 'team', label: 'Team', avgKey: 'salesPct' },
    { key: 'sales', label: 'Sales', kind: 'money' }, { key: 'salesPct', label: '% of target', kind: 'pct' }];
  const rows = [{ branch: 'A', team: 'STRONG', sales: 20000000, salesPct: 133 },
    { branch: 'B', team: 'WEAK', sales: 3000000, salesPct: 20 }];
  const tot = { team: '', sales: 23000000, salesPct: 100 };   // the JUMLA: this week's own ratio-of-sums, nothing company-wide
  const ctx = M.colourCtx_(cols, tot, rows);
  assert.equal(ctx.floors.salesPct, 100, 'the floor is this one answer\'s own total row, never a separate company read');
  assert.equal(M.cellCls_(rows[0], cols[3], ctx), 'good', 'at or over the 100% sales target: green');
  assert.equal(M.cellCls_(rows[0], cols[1], ctx), '', 'a name is never painted green for being above the line -- only WHO is below it is marked');
  assert.equal(M.cellCls_(rows[1], cols[3], ctx), 'bad', 'below the JUMLA of these two teams: red');
  assert.equal(M.cellCls_(rows[1], cols[1], ctx), 'bad',
    'and the Team name goes red WITH it -- the owner\'s own words ("team names column ... should be on red"), run rather than taken on faith');
  assert.equal(M.cellCls_(rows[1], cols[0], ctx), '', 'Branch stays uncoloured either way, matching NAME_KEYS');

  // Success % (Count 1-6): no target matches it (targetOf_ only recognises sales/ecol/col/rec
  // in a key), so it can only ever be black or red, never green -- exactly what the legend
  // above says, proved here rather than asserted on faith.
  assert.equal(M.targetOf_({ key: 'success' }), null, 'Count 1-6\'s own percentage column has no target');
  const successCols = [{ key: 'team', label: 'Team', avgKey: 'success' }, { key: 'success', label: 'Success %', kind: 'pct' }];
  const successCtx = M.colourCtx_(successCols, { team: '', success: 80 }, [{ team: 'X', success: 95 }]);
  assert.equal(M.cellCls_({ team: 'X', success: 95 }, successCols[1], successCtx), '',
    '95% is well above every real target this app has, but Success % has none, so still no green');
  assert.equal(M.cellCls_({ team: 'Y', success: 50 }, successCols[1], successCtx), 'bad',
    'a genuinely low value still goes red against the floor, so the board is not silently colourless');
});

/* PMO COLLECTION OFFICERS JOIN THE SEVEN -- handbook Part 234, the "eight sub-reports" clause
   of item 13: weeklyCompute_ now lands a plain `collection` string on each teamRow (resolved
   the same way Teams & Staff resolves it, portfolioByTeam_), and the client needed no new case
   for it -- it is read by weeklyLeaderBoards exactly as any other role column would be. */
test('weeklyLeaderBoards: PMO collection officers get an eighth board, labelled plainly, and every board carries a mean-of-named-rows average', () => {
  const mod = page('wkroles');
  const fn = mod.slice(mod.indexOf('function weeklyLeaderBoards'), mod.indexOf('/* CREDIT ANALYSTS'));
  // leadCols' OWN fallback default (used only if the server ever sends nothing) now lists all
  // eight, so a caller with no d.leadCols still gets the new board, not seven of eight.
  assert.ok(/var colKeys = d\.leadCols \|\| \[.*'collection'\]/.test(fn), 'the fallback default also names collection');

  const d = {
    teamRows: [
      { team: 'KONGOWE', opm: 'AN OPM', collection: 'HAPPY PMO' },
      { team: 'MBAGALA', opm: 'AN OPM', collection: 'OTHER COLLECTOR' },
      { team: 'LUGUMI', opm: '', collection: '' },             // nobody named -- falls under (hakuna)
    ],
    teams: [
      { team: 'KONGOWE', sales: 1000, expected: 10000, collected: 9000, uncollected: 1000, recovered: 400 },
      { team: 'MBAGALA', sales: 2000, expected: 20000, collected: 10000, uncollected: 10000, recovered: 1000 },
      { team: 'LUGUMI', sales: 0, expected: 5000, collected: 0, uncollected: 5000, recovered: 0 },
    ],
    leadCols: ['opm', 'collection'],
  };
  const M = liftWeeklyLeaderBoards();
  M.weeklyLeaderBoards(d);
  const byId = Object.fromEntries(M.captured().map(b => [b.id, b]));
  assert.ok(byId.wl_collection, 'an eighth board is built for the new role');
  assert.equal(byId.wl_collection.title, 'Kwa PMO COL / By PMO COL', 'labelled plainly, not the bare key "COLLECTION"');
  assert.equal(byId.wl_collection.cols[0].label, 'PMO COL', 'the leader column itself carries the same label');
  // The two named PMO officers: 90% and 50% collected-of-expected. Their mean is 70%, never the
  // ratio-of-sums (9000+10000)/(10000+20000) = 63.3%, which the grand total row answers instead.
  assert.ok(/avg of those named: Col 70%/.test(byId.wl_collection.sub),
    'the subtitle states the MEAN of the two named officers\' own percentages, not a company ratio');
  // The grand total row sums ALL THREE teams (LUGUMI's included, under its own "(hakuna)" row)
  // -- 19000 collected of 35000 expected -- untouched by this change, still a ratio of sums.
  assert.equal(byId.wl_collection.totalRow.collPct, Math.round(1000 * 19000 / 35000) / 10);
  // Three rows, not two: LUGUMI names no PMO collection officer, which buckets it under
  // "(hakuna / nobody named)" -- the existing, unchanged rule for any blank role column, not
  // a team silently dropped from the board.
  assert.equal(byId.wl_collection.rows.length, 3);
  assert.ok(byId.wl_collection.rows.some(r => r.leader === '(hakuna / nobody named)' && r.teamList === 'LUGUMI'),
    'an un-PMO\'d team is named under the prompt-to-fill-it-in bucket, never quietly missing');

  // The other role in this data (opm) has its OWN measures since handbook Part 260 (test/weekly-role-boards.test.mjs reads them), but keeps
  // the same label rule as before (bare uppercase, no override) and the same average clause, its own percentages first.
  assert.equal(byId.wl_opm.title, 'Kwa OPM / By OPM', 'an ordinary role keeps its plain bare-key header');
  assert.ok(/avg of those named: Sales /.test(byId.wl_opm.sub), 'every board gets the same average clause, not only the new one');
});

/* "the credit analyst with its own monthly progress table" -- item 13's own words, the piece
   that followed the PMO collection officers' board in the same session. One row an analyst,
   one money column a week, Total and Total % -- the latter honestly summed from the real
   per-row target fields, never averaged across analysts who can each hold a different
   number of teams (handbook Part 235). */
test('weeklyCreditMonthly: one money column a week, and a grand total summed HONESTLY, not averaged', () => {
  const M = liftWeeklyLeaderBoards();
  const d = {
    creditMonthly: {
      monthStart: '2026-07-01', weeks: ['2026-06-29', '2026-07-06', '2026-07-13', '2026-07-20'],
      rows: [
        // One team: a weekly target of 100.
        { analyst: 'ANALYST A', teams: 1, weekTarget: 100, monthTarget: 400,
          w0: 0, w1: 50, w2: 0, w3: 30, total: 80, totalPct: 20 },
        // THREE teams: a weekly target three times the first's -- so a naive mean of the two
        // rows' own percentages would read a different number from the ratio of the sums.
        { analyst: '(unassigned)', teams: 3, weekTarget: 300, monthTarget: 1200,
          w0: 0, w1: 0, w2: 0, w3: 60, total: 60, totalPct: 5 },
      ],
    },
  };
  M.weeklyCreditMonthly(d);
  const byId = Object.fromEntries(M.captured().map(b => [b.id, b]));
  assert.ok(byId.wCreditMonth, 'the board is registered under its own id');
  const b = byId.wCreditMonth;
  assert.ok(/Credit analysts/.test(b.title) && /monthly progress/.test(b.title));
  // The week columns are labelled by their own Monday -- the server already stopped at the
  // shown week, so there is nothing for the client to trim or choose between.
  assert.deepEqual(b.cols.filter(c => /^w\d+$/.test(c.key)).map(c => c.label),
    ['2026-06-29', '2026-07-06', '2026-07-13', '2026-07-20']);
  const teamsCol = b.cols.find(c => c.key === 'teams');
  assert.equal(teamsCol.total, false,
    'Teams is a property of each analyst\'s own load, never summed across them -- the same ' +
    'rule CMS_TEAMS_COL already states for the identical count on the Month Commission page');
  const pctCol = b.cols.find(c => c.key === 'totalPct');
  assert.deepEqual(pctCol.from, ['total', 'monthTarget'],
    'the grand total\'s own % column names its two real parts, so fillPctTotals sums them ' +
    'rather than averaging the two rows\' own percentages (20% and 5%, which would read 12.5% ' +
    'or 13% -- not the honest 140/1600 = 8.75%, which rounds to 9%)');
  assert.equal(b.rows.length, 2, 'both rows pass through untouched -- no second filter here');
  assert.deepEqual(b.rows.map(r => r.analyst), ['ANALYST A', '(unassigned)'],
    'the server\'s own sort order (best first) is kept, not re-sorted on the client');

  assert.equal(M.weeklyCreditMonthly({ creditMonthly: { rows: [] } }), '',
    'no board at all when nobody has a loan this month, rather than an empty card');
  assert.equal(M.weeklyCreditMonthly({}), '', 'and the same when the server sent nothing to show');
});

/* "allow the pre-fillable info of loan recommendation at assessment plan and saving only -
   submitting will only happen at recommendation ... if assigned no = assessment plan number,
   merge both for the single customer into recommendation" -- the ONE recommendation form
   serves both owners; a plan drafts on itself, photos land under the plan, and Assign says
   what became of a matching plan. */
test('the recommendation form drafts on an Assessment Plan, and the plan drawer opens it', () => {
  const app = appSrc();
  const form = app.slice(app.indexOf('function lnTeamAssessForm_(loanRow, planRow)'), app.indexOf('/* ---------- GMO / OPM senior review'));
  assert.ok(form.length > 1000, 'the form takes a plan row as its second owner');
  assert.ok(/lnActKeep_\('assessmentPlanDraftSave', \{ id: planRow\.id, section: section, fields: fields \}/.test(form), 'plan mode saves the draft on the plan');
  assert.ok(/lnActKeep_\('teamAssessmentSave', \{ loan_id: loan\.id, section: section, fields: fields \}/.test(form), 'loan mode saves the recommendation as before');
  assert.equal((form.match(/saveSection_\('(personal|business|residence|guarantor|recommendation)'/g) || []).length, 5, 'all five sections go through the one router');
  assert.ok(!/lnActKeep_\('teamAssessmentSave', \{ loan_id: loan\.id, section: '/.test(form), 'no section save bypasses it');
  assert.ok(/if \(!planMode\) \{\s*\n\s*\$\('#lnSubmitRec'\)/.test(form), 'submit and reject are never wired on a plan');
  // "my system will be used for assessment pictures ... they get the kyc and Whatsapp share
  // buttons at assessment plan" -- everything but the signed contract itself is now offered
  // on a plan too (there is no loan yet to sign one for).
  assert.ok(/planMode[^]*?\?\s*'<div class="card">[^]*?id="lnPlanWaBtn"/.test(form), 'a plan gets its own WhatsApp share button');
  assert.ok(/planMode[^]*?id="lnCopyKyc" disabled/.test(form.slice(0, form.indexOf('lnContractCount'))), 'and the Copy KYC button, before the contract-only branch');
  assert.ok(/Mkataba na kuwasilisha vinapatikana kwenye Team/.test(form), 'only the contract and Submit are said to live at Team &middot; Recommendation');
  assert.ok(/if \(planMode\) \{\s*\n\s*\$\('#lnPlanWaBtn'\)\.onclick = function\(\)\{\s*\n\s*shareOnWhatsApp_\(\$\('#lnPlanWaBtn'\), function\(\)\{ return srv\('planPhotosForShare', \{ plan_id: planRow\.id \}\)/.test(form),
    'the plan share button asks for the plan\'s own photos, not a loan\'s');
  const up = app.slice(app.indexOf('function kycUpload_('), app.indexOf('function wireCanvasPad_('));
  assert.ok(/\^plan:\(\.\+\)\$/.test(up) && /plan_id: pm\[1\]/.test(up), 'a plan: id in the loan slot uploads under the plan');
  const planForm = page('loan').slice(page('loan').indexOf('function lnAssessPlanForm_('));
  assert.ok(/id="lnPlanFillBtn"/.test(planForm) && /lnTeamAssessForm_\(null, row\)/.test(planForm), 'the plan drawer opens the form in plan mode');
  assert.ok(/row\.assignedRef/.test(planForm) && /Team &middot; Recommendation/.test(planForm), 'an already-assigned customer is pointed at the recommendation instead');
  const view = app.slice(app.indexOf('VIEWS.ln_assess_plan'), app.indexOf('function todayKey_'));
  assert.ok(/draftSections/.test(view) && /assignedRef/.test(view), 'the list shows draft progress and assignment');
  const assign = app.slice(app.indexOf("lnAct('managerAssign'"), app.indexOf("lnAct('managerAssign'") + 900);
  assert.ok(/r\.planMerged/.test(assign) && /bad: true/.test(assign), 'Assign reports the merge, and a failed merge in red');
});

/* "When a picture is captured show captured label to know it's temporary there.. if in a saved
   section show saved ✓" -- a capture uploads at once but only lands on the record when its
   section is saved, so the label says which of the two it is. */
test('a fresh capture reads "not saved yet" and turns to "Saved ✓" only when its section save succeeds', () => {
  const app = appSrc();
  const photo = app.slice(app.indexOf('function wirePhotoCapture_('), app.indexOf('function wireGpsCapture_('));
  assert.ok(/CAPTURE_PENDING_ = '[^']*bado haijahifadhiwa[^']*not saved yet'/.test(app), 'the pending wording says it is temporary');
  assert.ok(/CAPTURE_SAVED_ = '✓ Imehifadhiwa \/ Saved'/.test(app), 'the saved wording carries the tick');
  assert.ok(/onPath\(r\.path\); markCapturePending_\(status\)/.test(photo), 'a successful upload marks the capture pending, not saved');
  assert.ok(/setStatus\(!!existingPath\)/.test(photo) && /has \? CAPTURE_SAVED_ : ''/.test(photo), 'a capture already on the record opens as Saved');
  const gps = app.slice(app.indexOf('function wireGpsCapture_('), app.indexOf('function captureRowPhoto_('));
  assert.ok(/markCapturePending_\(status\)/.test(gps), 'a fresh pinpoint is pending the same way');
  const form = app.slice(app.indexOf('function lnTeamAssessForm_(loanRow, planRow)'), app.indexOf('/* ---------- GMO / OPM senior review'));
  assert.ok(/return p\.then\(function\(r\)\{ markSectionSaved_\(section\); return r; \}\)/.test(form), 'the section router flips them to Saved only after the server said yes');
  assert.ok(/function markSectionSaved_\(section\)\{\s*document\.querySelectorAll\('\.ln-stage-panel\[data-stage="' \+ section \+ '"\] \[data-capture-pending\]'\)/.test(app), 'and only the captures inside that section\'s panel');
});

/* "Clicking back at customer card in loan recommendation goes to hope calls instead of returning
   to tab as close does., treat that and any card that behaves so too in the system interface"
   The WebView's Back only knows pages; every layer drawn on top of one has to give it an entry
   to pop. One helper, used by the drawer, the presentation and the phone menu (the camera
   overlay had its own already). */
test('the drawer, the presentation and the phone menu each give the Back button an entry to pop, and close on it', () => {
  const app = appSrc();
  const helper = app.slice(app.indexOf('var BACK_LAYERS_ = []'), app.indexOf('function drawer(html'));
  assert.ok(/history\.pushState\(\{ hopeLayer: name \}/.test(helper), 'opening a layer pushes one tagged entry');
  assert.ok(/if \(BACK_LAYERS_\.indexOf\(name\) >= 0\) return;/.test(helper), 'once, however often the layer redraws while open');
  assert.ok(/if \(!BACK_POPPING_\) \{ try \{ history\.back\(\); \}/.test(helper), 'closing by button consumes the entry it pushed');
  assert.ok(/addEventListener\('popstate'/.test(helper) && /BACK_CLOSERS_\[top\]\(\)/.test(helper), 'Back closes the top layer');
  assert.ok(/e\.state\.hopeLayer === top \|\| e\.state\.hopeCam/.test(helper), 'a pop that lands on our own entry (the camera above us closing) is left alone');
  const drawer = app.slice(app.indexOf('function drawer(html'), app.indexOf("$('#drawerBg').onclick"));
  assert.ok(/backLayerOpen_\('drawer'\)/.test(drawer) && /backLayerClose_\('drawer'\)/.test(drawer), 'the drawer is a layer');
  const pres = app.slice(app.indexOf('function presStart('), app.indexOf('function presDraw('));
  assert.ok(/backLayerOpen_\('pres'\)/.test(pres) && /backLayerClose_\('pres'\)/.test(pres), 'the presentation is a layer');
  assert.ok(/function navOpen_\(\)\{[^}]*backLayerOpen_\('nav'\)/.test(app) && /function navClose_\(\)\{[^}]*backLayerClose_\('nav'\)/.test(app), 'the phone menu is a layer');
  const direct = (app.match(/classList\.(remove|toggle|add)\('navopen'\)/g) || []).length;
  assert.equal(direct, 2, 'the navopen class is touched only inside navOpen_/navClose_ -- nowhere else, or an entry is left behind');
});

/* "I need a team selector after the blue blinker on dashboard that filters the current dashboard
   data into chosen/selected team(s) among those owned by the current user." */
/* "I requested it as a drop down where multiple teams can be ticked and press okay to load the
   new dashboard not just every team selection initiating load." */
test('the dashboard draws a team pick after the dot, sends it, remembers it, and carries it to the month report', () => {
  const app = appSrc();
  const dash = app.slice(app.indexOf('function teamPick_('), app.indexOf("kpi('Current arrears'"));
  assert.ok(/srv\('dashboardFull', \{ weekOf: S\.args\.weekOf \|\| '', teams: teamPickLoad_\(\) \}\)/.test(dash), 'the pick is sent');
  assert.ok(/data-carry="weekOf,teams"><\/button>' \+ teamPick_\(d\)/.test(dash), 'drawn right after the dot, and carried by it');
  assert.ok(/if \(opts\.length <= 1\) return '';/.test(dash), 'nothing to choose for a one-team code');
  assert.ok(/id="teamPickBtn"/.test(dash) && /id="teamPickMenu" hidden/.test(dash), 'one button, a menu closed under it');
  assert.ok(/type="checkbox" data-teamopt=""/.test(dash) && /type="checkbox" data-teamopt="' \+ esc\(t\)/.test(dash), 'an All tick box and one per team');
  assert.ok(/id="teamPickOk"/.test(dash) && /id="teamPickCancel"/.test(dash), 'OK and Cancel');
  const wire = app.slice(app.indexOf("var tpBtn = document.getElementById('teamPickBtn')"), app.indexOf('var fcGo = document.getElementById'));
  assert.ok(/getElementById\('teamPickOk'\)\.onclick[\s\S]*store\(teamPickKey_\(\), cur\.length \? JSON\.stringify\(cur\) : null\);[\s\S]*?delete VC\.store\[S\.view \+ '\|'\];\s*render\(\{ force: true \}\)/.test(wire), 'applied, remembered per code, the screen\'s remembered snapshot (taken with the pick it was first opened with) dropped, and loaded on OK (Part 171)');
  assert.equal((wire.match(/render\(/g) || []).length, 1, 'OK is the ONLY thing that loads -- a tick never does');
  assert.ok(/b\.onchange = function\(\)\{ tpAll\.checked = /.test(wire), 'a tick only moves the All box');
  assert.ok(/getElementById\('teamPickCancel'\)\.onclick[\s\S]{0,60}tpOpen\(false\)/.test(wire) && /e\.key === 'Escape'/.test(wire), 'Cancel and Escape close without loading');
  const mStart = app.indexOf('VIEWS.monthreport = function');
  const month = app.slice(mStart, app.indexOf('VIEWS.', mStart + 10));
  assert.ok(/teams: teamPickLoad_\(\)/.test(month) && /teamPick_\(d\)/.test(month), 'the month report takes and shows the same pick');
});

/* "weekly Recovery cards at dashboard / widgets should be clickable to open list of those
   respective customers showing their initial arrears, current arrears and recovered, with grand
   totals." */
test('every measured recovery tile is pressable and opens the customers behind it with a grand total', () => {
  const app = appSrc();
  const grid = app.slice(app.indexOf("trendGrid('Weekly recovery trend (Mon–Sun)'"), app.indexOf("Loan pipeline</div>"));
  assert.equal((grid.match(/, '', press, trendArrow\(x\.dRec, lwPct_\(x\.lwRec\)\)\)/g) || []).length, 2, 'weekday tiles (weekend and Mon-Fri shapes) carry the press and their own day arrow');
  assert.ok(/'tot', recTileAttrs_\('week'\)\)/.test(grid), 'the TOTAL tile opens the week');
  assert.ok(/var press = recTileAttrs_\(x\.date\)/.test(grid), 'each tile carries its own date');
  assert.ok(/data-reccust="' \+ esc\(date \|\| ''\)/.test(app), 'the attribute names the date');
  const drawerFn = app.slice(app.indexOf('function recoveryCustomersDrawer_('), app.indexOf('function weekdayOf_('));
  /* "i want recovery to be real, choosing nothing" -- the drawer used to open on 'present' (the
     export's reading, whatever today's decks happen to be) with a toggle to the card's own
     reading, so a figure tapped off the dashboard could disagree with the very list meant to
     explain it until somebody found and pressed that toggle. There is now exactly one reading:
     the card's own, always. */
  assert.ok(/srv\('recoveryCustomers', \{ weekOf: S\.args\.weekOf \|\| '', teams: teamPickLoad_\(\), date: week \? '' : date, mode: 'day' \}\)/.test(drawerFn), 'asks for the card\'s own reading, always');
  assert.ok(!/data-recmode/.test(drawerFn), 'no toggle -- there is nothing to choose between');
  for (const k of ['initial', 'current', 'recovered']) assert.ok(new RegExp("key:'" + k + "'").test(drawerFn), k + ' column');
  assert.ok(/sumRow\(rows, \['initial', 'current', 'recovered'\]\)/.test(drawerFn), 'a grand total row, over the rows on screen');
  assert.ok(/root\.querySelectorAll\('\[data-xls\]'\)/.test(drawerFn), 'exports are wired inside the drawer');
  // "grind more": search, a status filter, and the decks the system paired.
  assert.ok(/id="recCustQ"/.test(drawerFn) && /id="recCustStatus"/.test(drawerFn), 'a search box and a status filter');
  assert.ok(/key:'status'/.test(drawerFn), 'a status column');
  assert.ok(/fold_\('recDecks'/.test(drawerFn) && /Imepakiwa \/ Uploaded at/.test(drawerFn), 'the decks read, with their dates and upload times');
  assert.ok(!/Superseded/.test(drawerFn), 'one reading, so nothing is "superseded" -- the decks named are the ones read');
  assert.ok(/querySelectorAll\('\[data-reccust\]'\)[\s\S]{0,200}recoveryCustomersDrawer_\(el\.getAttribute\('data-reccust'\)\)/.test(app), 'pressing a tile opens the drawer');
});

/* "dashboard speed is falling (Imeshindikana / Could not load. Failed to fetch) we could load
   that data after click" -- the officer boards (thirty-odd reads) no longer fire with the
   dashboard; they wait behind a button. And a read whose connection dropped is asked once more. */
test('the dashboard paints its core alone; the officer boards load on a tap; a dropped read is retried once', () => {
  const app = appSrc();
  const start = app.indexOf('VIEWS.dashboard = function');
  const view = app.slice(start, app.indexOf('/* =====', start));
  assert.ok(/DASH_LOAD_BOARDS_ = function\(\)\{[\s\S]*srv\('officerBoards'\)/.test(view), 'the boards wave lives inside the loader');
  const beforeLoader = view.slice(0, view.indexOf('DASH_LOAD_BOARDS_ = function'));
  assert.ok(!/srv\('officerBoards'\)|srv\('callAgents'|srv\('recoveryByCredit'/.test(beforeLoader), 'and nowhere else in the view');
  assert.ok(/id="dashBoardsLoad"/.test(view), 'a button offers them');
  assert.ok(/getElementById\('dashBoardsLoad'\)[\s\S]{0,120}DASH_LOAD_BOARDS_\(\)/.test(app), 'pressing it runs the wave');
  const srv = app.slice(app.indexOf('function srv(fn, args)'), app.indexOf('function srv(fn, args)') + 3000);
  assert.ok(/n < 1 && READ_FNS\[fn\] && \(!e \|\| !e\.status\)/.test(srv), 'a read with no HTTP answer at all is retried once; a write never');
  assert.ok(/setTimeout\(res, 1500\)/.test(srv), 'after a short pause');
});

/* THE ABNORMAL TAB HAS TWO CALENDARS (29 Nov 2026, handbook Part 171): "just put 2 start and end date calendars with default date of start from
   yesterday to todays date". It was a day strip -- a day either side, a typed day, the latest day, the whole fortnight (Part 164) -- and that is gone. */
test('the abnormal payments tab has two calendars, from and to, and no day strip; the server picks the default and the page says what was cut (Part 171)', () => {
  const app = appSrc();
  const at = app.indexOf('VIEWS.abnormal = function');
  const view = app.slice(at, app.indexOf("S.foot = 'Total flagged: TZS ' + money(amt);", at));       // the view alone: other screens follow it in the file
  assert.ok(view.length > 1500 && view.length < 9000, 'the slice is the abnormal view and nothing else: ' + view.length);
  const code = view.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(/srv\('abnormal', \{ range: true, from: S\.args\.from \|\| '', to: S\.args\.to \|\| '' \}\)/.test(code), 'the two dates travel, blank when nothing was chosen, and the SERVER owns yesterday-to-today');
  assert.ok(!/new Date|today\(\)|addDays\(/.test(code), 'the page works no date out of its own clock');
  for (const h of ['id="abnFrom" data-arg="from"', 'id="abnTo" data-arg="to"', 'Kuanzia / From', 'Hadi / To']) assert.ok(code.includes(h), h + ' is on the bar');
  assert.equal((code.match(/type="date"/g) || []).length, 2, 'two calendars and no more');
  for (const gone of ['data-abn-step', 'data-abn-set', 'id="abnDate"', 'Jana / Day before', 'Kesho / Day after', 'Siku ya mwisho / Latest day', 'Wiki 2 zote / Whole fortnight', "date: S.args.date"]) {
    assert.ok(!code.includes(gone), gone + ' is gone with the day strip');
  }
  // the calendars are the core's own data-arg inputs, so nothing is wired here and the old handlers are gone from the core
  assert.ok(/<input type="date" id="abnFrom" data-arg="from" value="' \+ esc\(d\.from \|\| ''\)/.test(code), 'the calendars show the days the SERVER read');
  assert.ok(!/data-abn-step|data-abn-set|abnDate/.test(app.replace(/\/\*[\s\S]*?\*\//g, '')), 'no handler of the old strip is left in the core');
  // what was put right or cut is SAID, in both languages, and a window the book cannot fill says so
  assert.ok(/d\.prunedNote \? '<div class="note bad">' \+ esc\(d\.prunedNote\)/.test(code), 'a short answer says why (the payment book keeps two weeks)');
  assert.ok(/d\.swapped \?[\s\S]*?swapped/.test(code) && /d\.capped \?[\s\S]*?60 days/.test(code), 'a swapped pair and a window cut at sixty days are said');
});

/* THE FOLLOW-UP TAB'S TEAM CHOICE (29 Nov 2026, handbook Part 171): "Add team sort, at defaulter followup nav so that I can choose team(s)". It is the
   dashboard's own dropdown (tick teams, Sawa / OK), and the choice is asked of the SERVER. */
test('Defaulters Followup carries the dashboard\'s team pick, asked of the server and remembered on its own key; the dashboard\'s saved pick is untouched (Part 171)', () => {
  const app = appSrc();
  const at = app.indexOf('VIEWS.followup = function');
  const view = app.slice(at, app.indexOf('VIEWS.promises = function', at));
  const code = view.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(/srv\('followup', \{ teams: teamPickLoad_\(\) \}\)/.test(code), 'the ticked teams travel to the server (the narrowing is at the database)');
  assert.ok(/<div class="pills">'\s*\+ teamPick_\(d\)/.test(code), 'the dropdown is the first thing in the filter row, drawn from the answer\'s own teamOptions / teamsApplied');
  assert.ok(!/\.filter\(function\(r\)\{[^}]*team/.test(code), 'and nothing filters the rows by team in the browser: a filter applied after the rows arrive is a download');
  // THE KEY, RUN: the follow-up tab has its own; the dashboard (and the month report that follows it) keep the one they have always had
  const m = /function teamPickKey_\(\)\{[^\n]*\}/.exec(app);
  assert.ok(m, 'teamPickKey_ is on the page');
  const keyOf = (view, me) => new Function('S', m[0] + '\nreturn teamPickKey_();')({ view, me });
  assert.equal(keyOf('dashboard', { code: 'AB1' }), 'hopeDashTeams_AB1', 'the dashboard\'s saved pick keeps its key: nobody loses theirs');
  assert.equal(keyOf('monthreport', { code: 'AB1' }), 'hopeDashTeams_AB1', 'and so does the month report, which follows the dashboard\'s pick');
  assert.equal(keyOf('followup', { code: 'AB1' }), 'hopeTeams_followup_AB1', 'the follow-up tab has its own');
  assert.notEqual(keyOf('followup', { code: 'AB1' }), keyOf('dashboard', { code: 'AB1' }), 'so the teams a person works the follow-up for are not the teams their dashboard is narrowed to');
  assert.equal(keyOf('followup', null), 'hopeTeams_followup_', 'no signed-in person does not throw');
  assert.equal(keyOf('followup', { code: 'AB1' }) !== keyOf('followup', { code: 'XY2' }), true, 'one key for each code: a shared handset keeps nobody\'s pick for another');
  // the dropdown itself is the dashboard's, wired once for every screen that draws it
  assert.ok(/getElementById\('teamPickBtn'\)/.test(app) && /store\(teamPickKey_\(\)/.test(app), 'the one wiring stores the pick under the screen\'s own key');
});

/* A GRAND PERCENTAGE IS A RATIO OF THE TOTALS, NEVER THE MEAN OF THE ROWS.
     "I need each cell on grand total of recovery to be the percentage of recovered vs
      uncollected not average of the above percentages ... Do the same to any other grand
      total averages on col/rec that behaves so"
   A column may name its own two parts (`from`) for the keys made up as a board is drawn; the
   rows carry the parts; the bottom line divides their sums. Run for real, not just matched. */
test('a percentage column with `from` totals as a ratio of the parts, and the boards declare them', () => {
  const app = appSrc();
  const src = app.slice(app.indexOf('var PCT_FROM = {'), app.indexOf('function autoTotals(rows, cols)'));
  const fillPctTotals = new Function(src + '\nreturn fillPctTotals;')();
  const rows = [
    { officer: 'A', recW1: 100, baseW1: 100, pctW1: 100 },     // a tiny book at 100%
    { officer: 'B', recW1: 1000, baseW1: 10000, pctW1: 10 },   // a big book at 10%
  ];
  const cols = [{ key: 'officer' }, { key: 'pctW1', kind: 'pct', from: ['recW1', 'baseW1'] }, { key: 'recW1', kind: 'money' }];
  const t = {};
  fillPctTotals(t, rows, cols);
  assert.equal(t.pctW1, 10.9, '1,100 of 10,100 -- not the ~55% mean of 100% and 10%');
  const t2 = {};
  fillPctTotals(t2, rows, [{ key: 'pctW1', kind: 'pct' }]);
  assert.equal(t2.pctW1, '~55%', 'without the parts named it can only average, and says so with ~');
  // The boards that were averaging: every recovery and collection grand cell now names its parts.
  const wk = app.slice(app.indexOf("board('cmRecWeek'"), app.indexOf("board('cmColWeek'"));
  assert.ok(/from:\['rec'\+k, 'base'\+k\]/.test(wk), 'recovery week: each record over its base');
  const mo = app.slice(app.indexOf("board('cmMRec'"), app.indexOf("S.rows = d.week || [];"));
  assert.ok(/from:\['rec'\+w\.key, 'base'\+w\.key\]/.test(mo) && /from:\['weekRecovered', 'weekBase'\]/.test(mo), 'recovery month: each week and the month');
  assert.ok((mo.match(/from:\['col'\+w\.key, 'exp'\+w\.key\]/g) || []).length === 2, 'early col and PMO months: each week collected over expected');
  const dash = app.slice(app.indexOf("board('bRecT'"), app.indexOf("creditRecoveryBoard(creditRec"));
  assert.ok((dash.match(/from:\['recovered','uncollected'\]/g) || []).length === 2, 'the dashboard\'s two recovery boards');
  const pres = app.slice(app.indexOf("slides.push({ id:'recovery'"), app.indexOf("slides.push({ id:'early'"));
  assert.ok(/from:\['recovered','uncollected'\]/.test(pres), 'and the recovery slide\'s week column');
  assert.ok(/wCollected: w\.collected, wExpected: w\.expected/.test(app), 'the early slide carries the week\'s parts for PCT_FROM.wPct');
});

/* THE MONTH'S FOUR WIDGETS -- "for rec, early col and col widgets remove the total since its
   on the first company widget, leave the officers and add the percentage performance ... on the
   company widget add pmo performance avrg (erly col, col, rec)". */
test('the commission month widgets read each unit\'s ratio, and the company widget their average', () => {
  const app = appSrc();
  const view = app.slice(app.indexOf('VIEWS.cmmonth = function'), app.indexOf("board('cmMRec'"));
  assert.ok(/var MW = picked \? 'tarehe' : 'mwezi'/.test(view), 'the widgets say the month, or the dates when dates are chosen');
  assert.ok(/rPct = ratio\(rRec, rUncol\)/.test(view), 'recovery: recovered over uncollected');
  assert.ok(/ePct = ratio\(eCol, eExp\)/.test(view) && /pPct = ratio\(pCol, pExp\)/.test(view), 'early col and PMO: collected over expected');
  assert.ok(/kpi\('Recovery — ' \+ MW, pc\(rPct\)/.test(view), 'the recovery widget shows the percentage, not the money');
  assert.ok(/kpi\('Early Collection — ' \+ MW, pc\(ePct\)/.test(view) && /money\(eN\) \+ '\/' \+ money\(eCust\)/.test(view), 'early col: the percentage and a/b of all expected');
  assert.ok(/kpi\('PMO Collection — ' \+ MW, pc\(pPct\)/.test(view), 'PMO: the percentage');
  assert.ok(!/kpi\('Recovery — ' \+ MW, money\(sp\.recWeek/.test(view), 'the unit money totals are gone from the unit widgets');
  assert.ok(/var units = \[ePct, pPct, rPct\]/.test(view) && /PMO performance ' \+ pc\(perf\)/.test(view), 'the company widget carries the average of the three');
  assert.ok(/money\(\(d\.recBoard\|\|\[\]\)\.length\) \+ ' officer\(s\)'/.test(view), 'and the officer counts stay');
});

/* THE EARLY COLLECTION SWITCH ON THE RATES CARD -- "i need a switch at viwango/rates where i
   can change early collection commission mode to performance or back to counts". */
test('the Rates card carries the early collection mode switch, its ladder and its bonus, all wired to Save', () => {
  const app = appSrc();
  const card = app.slice(app.indexOf('Viwango / Rates</div><div class="cmsrates">'), app.indexOf("board('cmRecWeek'"));
  assert.ok(/id="cmEarlyMode"/.test(card) && /value="counts"/.test(card) && /value="performance"/.test(card), 'the switch, two positions');
  assert.ok(/class="cmEarlyBand" data-floor="/.test(card), 'the plan\'s ladder, one box per band');
  assert.ok(/id="cmEarlyBonus"/.test(card) && /id="cmEarlyBonusOn"/.test(card), 'the bonus amount and its switch');
  assert.ok(/d\.earlyBands\|\|\[\]/.test(card), 'the bands are drawn from the server\'s ladder, never retyped here');
  const save = app.slice(app.indexOf("srv('commissionSave', { paidTzs"), app.indexOf('var cmEarlyBandsReset'));
  for (const k of ['earlyMode:', 'earlyBands:', 'earlyWeeklyBonus:', 'earlyBonusEnabled:']) {
    assert.ok(save.includes(k), k + ' travels on Save');
  }
  assert.ok(/resetEarlyBands: true/.test(app) && /clearEarlyWeeklyBonus: true/.test(app), 'reset and delete are wired');
  const week = app.slice(app.indexOf("board('cmColWeek'"), app.indexOf("PMO COLLECTION. Paid on the percentage"));
  assert.ok(/d\.earlyMode === 'performance'/.test(week) && /col\('bonus','Bonus','money'\)/.test(week), 'the week board shows the bonus column in performance mode');
});

/* THE DAILY BONUS PLAN IS A PREVIEW: IT READS NOTHING, SAVES NOTHING, AND ITS MATHS IS REAL.
     "GM needs an idea to breakdown - Bonuses by day ... create a new tab and fill your buildup
      idea so that I get a picture"
   Two promises are pinned. First, the tab never asks the server for anything (CLAUDE.md rule
   one: nothing is added to the upload or call paths, and a preview must not add a read to
   anything else either). Second, the functions that turn a month of percentages into shillings
   are executed here, so the plan the GM is looking at is the plan that would be built. */
test('the daily bonus plan tab is wired, admin-grantable, and makes no server call', async () => {
  const app = appSrc();
  assert.ok(/\{ id:'bonusplan',\s+div:'mgmt', label:'Bonasi ya Kila Siku \/ Daily Bonus Plan'/.test(app), 'the nav entry, in HOPE Management');
  assert.ok(/VIEWS\.bonusplan = function/.test(app), 'the screen exists');
  assert.ok(/VC_SKIP = \{[^}]*bonusplan:1/.test(app), 'its boxes are never replayed from the view cache');
  assert.ok(/else paintHeadOnly\(\);\s*\n\s*if \(window\.bpWire_\) bpWire_\(\);/.test(app), 'drawView_ wires the preview after every paint, once its module is in');
  /* THE PREVIEW still reads nothing and saves nothing. What sits above it on the same tab now
     is the Daily Checklist's task editor (mod/checklist.js, loaded on the spot), which does
     read its plan -- so the promise is pinned on the preview's own code, which ends where the
     view function begins. */
  const bp = page('bonusplan');
  const code = bp.slice(bp.indexOf('BONASI YA KILA SIKU / DAILY BONUS PLAN'), bp.indexOf('VIEWS.bonusplan = function'));
  assert.ok(code.length > 5000, 'the extractor found the preview');
  assert.ok(!/\bsrv\(|\bfetch\(|XMLHttpRequest|localStorage|sessionStorage/.test(code),
    'the preview reads nothing and saves nothing');
  const view = bp.slice(bp.indexOf('VIEWS.bonusplan = function'));
  assert.ok(/modLoad_\('checklist'\)[\s\S]*ckPlanLoad_\(\)/.test(view), 'the tab opens the Daily Checklist task editor (its module) above the preview');
  assert.ok(!/\bsrv\(|\bfetch\(/.test(view), 'the view itself still calls nothing; the editor module does the one read');
  assert.ok(/RASIMU \/ DRAFT/.test(code) && /EXAMPLE FIGURES ONLY/.test(code), 'and it says plainly that the figures are examples');
  // Grantable like `audit`: admins hold it, nobody else until it is ticked on their role.
  process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
  const { USER_TABS, ADMIN_TABS, EXTRA_TABS, ALL_TABS } = await import('../api/_lib/auth.js');
  assert.ok(ADMIN_TABS.includes('bonusplan') && EXTRA_TABS.includes('bonusplan') && ALL_TABS.includes('bonusplan'));
  assert.ok(!USER_TABS.includes('bonusplan'), 'not handed to every code');
});

/* THE WORD ON THE BOXES IS POINTS (handbook Part 329). "at daily bonus: does (Uzito: Collection / weight) mean points? if so please rename since weight is
   making it tough" -- the owner, 26 Dec 2026. It does: a gate that is hit earns the share of the day's slice that its points make of all the points (bpDay_, run for
   real in the maths test below: collection 40 and sales 30 of 100 is 0.7). So the screen says points and never weight, in either language, and the leaders' box says
   what its number is (the share of the day the checklist carries). The boxes still feed w.col, w.sales, w.rec and lw: no sum changed. */
test('the daily bonus tab says points and never weight: the three boxes, the leaders\' box and every sentence the screen draws', () => {
  const bp = page('bonusplan');
  assert.ok(bp.length > 15000 && /function bpHtml_\(\)/.test(bp) && /function bpLeaderCfg_\(\)/.test(bp), 'the module was read');
  // The whole module with its block comments taken out (one of them quotes the owner's question) and the style word font-weight aside:
  // what is left is every string the screen draws and every name in the code.
  const code = bp.replace(/\/\*[\s\S]*?\*\//g, '').replace(/font-weight/g, '');
  assert.ok(code.length > 12000, 'the code was kept');
  assert.ok(!/weight/i.test(code), 'no "weight" on the screen or in the code');
  assert.ok(!/uzito/i.test(code), 'and no "uzito"');
  for (const [label, path] of [['Pointi: Collection / points', 'w.col'], ['Pointi: Sales / points', 'w.sales'], ['Pointi: Recovery / points', 'w.rec']])
    assert.ok(code.includes("bpFld_('" + label + "', '" + path + "'"), label + ' feeds ' + path);
  assert.ok(code.includes("bpFld_('Checklist: % ya siku / Checklist: % of the day', 'lw'"), 'the leaders\' box says what its number is');
  assert.ok(/id="bpPtsNote"/.test(code) && /70 points of 100 = 70%/.test(code) && /pointi 70 kati ya 100 = 70%/.test(code), 'and the line under the boxes says what points do, with the example the maths test holds');
});

/* THE DAILY CHECKLIST -- "MONDAY | ACTIVITY | CHECKBOX CutOff 00:00 HRS | CAMERA (icon) & View
   Button ... for leaders at a tab 'Daily Checklist' ... manage tasks per role at my bonasi tab".
   The window is the leader's own day; the tasks are set per role on the bonus tab; every stamp
   is the server's. */
test('the daily checklist tab is wired, grantable, worked in the app, and stamped by the server', async () => {
  const app = appSrc();
  assert.ok(/\{ id:'checklist',\s+div:'mgmt', label:'Daily Checklist \/ Orodha ya Kazi za Siku'/.test(app), 'the nav entry, in HOPE Management');
  assert.ok(/MOD_OF = \{[\s\S]*?checklist:'checklist'/.test(app), 'its screen lives in its own module');
  assert.ok(/VC_SKIP = \{[^}]*checklist:1/.test(app), 'its live boxes are never replayed from the view cache');
  const src = page('checklist');
  assert.ok(/VIEWS\.checklist = function/.test(src), 'the screen exists');
  for (const fn of ['checklist', 'checklistTick', 'checklistPhoto', 'checklistPhotoGet', 'checklistPlan', 'checklistPlanSave']) {
    assert.ok(src.includes("srv('" + fn + "'"), 'the screen calls ' + fn);
  }
  // The window the GM drew: the weekday as heading, ACTIVITY, CHECKBOX with its cut-off, CAMERA & VIEW.
  assert.ok(/ACTIVITY \/ KAZI/.test(src) && /CHECKBOX/.test(src) && /CAMERA &amp; VIEW/.test(src), 'the three columns');
  assert.ok(/'CutOff ' \+ c \+ ' HRS'/.test(src), 'the cut-off beside the checkbox, as drawn');
  assert.ok(/MONDAY/.test(src) && /JUMATATU/i.test(src), 'the weekday heading, in both languages');
  // The camera opens inside the app, and the photo is shrunk on the phone before it is sent.
  assert.ok(/accept="image\/\*" capture="environment"/.test(src), 'the camera input is in-app capture');
  assert.ok(/toDataURL\('image\/jpeg'/.test(src) && /CK_PHOTO_MAX = 200\*1024/.test(src), 'shrunk on the phone to the server\'s 200KB ceiling');
  // NO STAMP IS MADE ON THE PHONE: the page never writes a time of its own into a tick or a photo.
  assert.ok(!/toISOString|Date\.now\(|new Date\(\)/.test(src), 'the screen stamps nothing -- the server does');
  // The editor is per role and per weekday, saved whole.
  assert.ok(/checklistPlanSave', \{ role: CK\.role, days: ckDays_\(\) \}/.test(src), 'one role\'s week is saved together');
  assert.ok(/00:00 = siku nzima/.test(src), 'the editor says what 00:00 means');
  // Grantable like `audit`: admins hold it, nobody else until it is ticked on their role.
  process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
  process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
  const { USER_TABS, ADMIN_TABS, EXTRA_TABS, ALL_TABS } = await import('../api/_lib/auth.js');
  assert.ok(ADMIN_TABS.includes('checklist') && EXTRA_TABS.includes('checklist') && ALL_TABS.includes('checklist'));
  assert.ok(!USER_TABS.includes('checklist'), 'not handed to every code');
  const { AUDITED } = await import('../api/_lib/audit.js');
  for (const fn of ['checklistPlanSave', 'checklistTick', 'checklistPhoto']) assert.ok(AUDITED.has(fn), fn + ' is audited');
});

/* THE CARD BEHIND A LEADER'S NAME ON THE EXP.DEF REPORT -- "tapping a name of gmo, manager or
   bike should open card to show how many portfolio calls they made among the expected defaulters
   and added comments and recovery earned". The name is a tappable cell on all three boards; the
   card is one read, on the tap, for the week the report shows. */
test('the exp.def report: a leader\'s name opens their card of calls, comments and recovery', () => {
  const app = appCore();
  const view = app.slice(app.indexOf('VIEWS.expdfrep = function'), app.indexOf('VIEWS.defexp = function'));
  assert.ok(/key:'leader', label:sec\.role, kind:'tap', tap:'xdLeader_'/.test(view), 'the leader column is tappable on every role board');
  assert.ok(/r\.leader!=='\(unassigned\)' \? \{ role: sec\.role, leader: r\.leader \} : null/.test(view), 'an unassigned row opens nothing');
  assert.ok(/function xdLeader_\(el\)/.test(view), 'the card function sits with the report');
  assert.ok(/srv\('expdfLeader', \{ role: role, leader: leader, period: S\.args\.period \|\| 'day', weekOf: weekOf \|\| '' \}\)/.test(view) && /xdLeaderOpen_\(role, leader, S\.args\.weekOf \|\| '', null\)/.test(view), 'one read, the report\'s own period and week');
  for (const label of ['Portfolio calls', 'Comments', 'Recovered']) assert.ok(view.includes(label), 'the card shows ' + label);
  assert.ok(/Nobody in HOPE Calls matches/.test(view) && /Put the leader’s number on Teams &amp; Staff/.test(view), 'it says when nobody in HOPE Calls matches, and what to do about it');
  // The tappable cell kind exports as text and never carries data for a null row.
  const cell = app.slice(app.indexOf('function cellHtml('), app.indexOf('function isNum('));
  assert.ok(/c\.kind==='tap'/.test(cell) && /if \(!dt\) return esc\(txt\);/.test(cell));
  /* ITS VALUES RIDE UNDER A PREFIX OF THEIR OWN. wireForms() wires every [data-role] and [data-agent]
     element to the Teams & Staff editors after each paint (and, until 24 Nov 2026, every [data-staff] one); a leader's name
     that carried data-role="MANAGER" had its tap replaced by the role editor's -- blue and
     dead on the live report. The prefix keeps the tap out of every other wiring's selector. */
  assert.ok(/' data-tap-'\+k\+'="'/.test(cell), 'tap values are data-tap-<key>, never bare data-<key>');
  assert.ok(/getAttribute\('data-tap-role'\)/.test(view) && /getAttribute\('data-tap-leader'\)/.test(view), 'the card reads the prefixed attributes');
  const wired = [...app.matchAll(/querySelectorAll\('\[(data-[a-z]+)\]'\)/g)].map(m => m[1]);
  assert.ok(wired.includes('data-role'), 'the role wiring this guards against is still there');
  assert.ok(!wired.some(a => a.startsWith('data-tap-')), 'nothing else wires data-tap-* elements');
  // THE WHOLE ROW opens the card on a board with a tap column -- "rows ain't yet clickable".
  const ts = app.slice(app.indexOf('function tableSimple('), app.indexOf('function sumRow('));
  assert.ok(/tapRows\?' class="taprow"':''/.test(ts), 'rows of a board with a tap column are marked');
  assert.ok(/closest\('tr\.taprow'\)/.test(app) && /a\[data-tap-fn\]/.test(app), 'one delegated row handler reaches the name\'s own function');
  assert.ok(/data-tap-fn="'\+esc\(c\.tap\)\+'"/.test(cell), 'the anchor names its function for the row handler');
  assert.ok(/tr\.taprow td\{cursor:pointer\}/.test(app), 'the row shows it can be tapped');
});

/* "At Exp.Def Report: Have sort headers of By OPM, Add columns of No of calls + duration (calls
   among the assigned expected customer, guarantor & ana namba nyingine in them), and no of
   comments : Between customers and initial columns" */
test('the Exp.Def Report boards carry Calls, Majaribio, Talk and Comments between Customers and Initial, and a By OPM board', () => {
  const app = appSrc();
  const view = app.slice(app.indexOf('VIEWS.expdfrep = function'), app.indexOf('VIEWS.defexp = function'));
  const cols = view.slice(view.indexOf("col('teams','Teams','num')"), view.indexOf("col('pct','Rec %','pct')"));
  const at = s => cols.indexOf(s);
  assert.ok(at("col('customers','Customers','num')") >= 0 && at("key:'calls', label:'Calls', kind:'num'") >= 0 && at("key:'talk', label:'Talk', kind:'dur'") >= 0
    && at("key:'comments', label:'Comments', kind:'num'") >= 0 && at("col('initial','Initial','money')") >= 0, 'the five columns exist');
  assert.ok(at("col('customers','Customers','num')") < at("key:'calls'") && at("key:'calls'") < at("key:'talk'") && at("key:'talk'") < at("key:'comments'")
    && at("key:'comments'") < at("col('initial','Initial','money')"), 'in that order: Customers, Calls, Talk, Comments, Initial');
  assert.ok(/calls:sec\.totals\.calls, dials:sec\.totals\.dials, talk:sec\.totals\.talk, comments:sec\.totals\.comments/.test(view), 'the total row carries the four');
  // 23 Dec 2026: "You may put portifolio dials as majaribio / Reached is the no of calls" -- every try stands beside Calls.
  assert.ok(at("key:'dials', label:'Majaribio', kind:'num'") > at("key:'calls'") && at("key:'dials', label:'Majaribio'") < at("key:'talk'"), 'Majaribio between Calls and Talk');
  assert.ok(/r\.inCalls===false \? 'mut'/.test(view), 'a name not registered in HOPE Calls reads grey');
  assert.ok(/ANA NAMBA NYINGINE/.test(cols), 'the Calls header says what a call is, replacement numbers included');
  // Three boards, drawn by board(), so their headers sort. The By OPM board was tried and dropped: "Drop - Kwa OPM / By OPM".
  assert.ok(/return board\('xd_'\+sec\.role/.test(view), 'drawn by board(), so the headers sort');
  assert.ok(!/sec\.role === 'OPM'/.test(view) && !/the whole assigned book of their teams/.test(view), 'no By OPM board, no OPM-board subtitle');
  const expdfSrc = readFileSync(join(PUBLIC, '..', 'api', '_lib', 'expdf.js'), 'utf-8');
  assert.ok(!/REPORT_ROLES/.test(expdfSrc) && /const built = RECYCLE_ROLES\.map\(role =>/.test(expdfSrc), 'the server builds the three role boards and no OPM one');
  // "all the three tables should start with opm name column before gmo/manager/bike": OPM first, then the name that opens the card.
  assert.ok(/\[\{key:'opm', label:'OPM', kind:'text'/.test(view), 'the OPM column opens the column list');
  assert.ok(view.indexOf("key:'opm', label:'OPM'") < view.indexOf("key:'leader', label:sec.role, kind:'tap'"), 'before the leader\'s name');
  assert.ok(/\{opm:'', leader:'', teams:''/.test(view), 'blank on the total row');
  assert.ok(!/var BUILD = '2026-11-02-g'/.test(app), 'BUILD moved again');
  // "All the names became blue yet underperforming rows should turn red": the row's verdict beats the link's blue.
  assert.ok(/td\.bad a\.tel\{color:var\(--bad\)\}/.test(app) && /td\.good a\.tel\{color:var\(--ok\)\}/.test(app), 'a tappable name takes the cell\'s red or green');
  assert.ok(app.indexOf('td.bad a.tel{') > app.indexOf('a.tel{color:var(--b600)'), 'declared after the link rule, so it wins at equal weight too');
  assert.ok(/key:'leader', label:sec\.role, kind:'tap', tap:'xdLeader_', nameCol:true/.test(view), 'the leader column is a name column under the colour rule (its key is not in NAME_KEYS)');
  assert.ok(/\(NAME_KEYS\[c\.key\] \|\| c\.nameCol\) && ctx\.avgCol/.test(app), 'which cellCls_ honours');
  assert.ok(!/var BUILD = '2026-11-02-h'/.test(app), 'BUILD moved once more');
  // "The expdef user card has close down but should also have (x) on top right for close": every drawer, pinned while it scrolls.
  const drawer = app.slice(app.indexOf('function drawer(html'), app.indexOf("$('#drawerBg').onclick"));
  assert.ok(/'<div class="dxbar">' \+ xls \+ '<button class="dx" type="button" onclick="closeDrawer\(\)"/.test(drawer), 'the (x) goes in first, after the optional Excel button');
  assert.ok(/Funga \/ Close<\/button>'/.test(drawer), 'the bottom Funga / Close stays');
  assert.ok(/\.drawer \.dxbar\{position:sticky;top:0;height:0;text-align:right;z-index:3\}/.test(app), 'a zero-height sticky bar keeps it top-right as the card scrolls');
  assert.ok(/\.drawer h3\{[^}]*padding-right:30px/.test(app), 'the title leaves it room');
  assert.ok(!/var BUILD = '2026-11-02-i'/.test(app), 'BUILD moved yet again');
  // "add excel button before it": a card whose table is a registered board gets Excel beside the (x), through the one exporter.
  assert.ok(/var xls = opts && opts\.xls && BOARDS\[opts\.xls\]/.test(drawer) && /onclick="exportBoard\(\\'' \+ esc\(opts\.xls\) \+ '\\',\\'xls\\'\)">Excel<\/button>'/.test(drawer), 'the drawer takes xls: the board to export');
  assert.ok(/'<div class="dxbar">' \+ xls \+ '<button class="dx"/.test(drawer), 'Excel comes before the (x)');
  const leaderCard = app.slice(app.indexOf('function xdLeader_(el)'), app.indexOf('VIEWS.defexp = function'));
  assert.ok(/BOARDS\.xd_leader = \{ title: d\.leader \+ ' · ' \+ d\.role/.test(leaderCard) && /rows: d\.rows \|\| \[\], cols: cols \}/.test(leaderCard), 'the leader card registers its customers as a board');
  assert.ok(/drawer\(head \+ xdTabs_\(d, 'week'\) \+ '<div id="xdCardBody">' \+ html \+ '<\/div>', \{ wide: true, xls: 'xd_leader' \}\)/.test(leaderCard), 'and asks for the Excel button (the heading, the day tabs, then the body)');
  assert.ok(!/var BUILD = '2026-11-03-a'/.test(app), 'BUILD moved for the Excel button');
  /* "Exp.Def Report should be daily . . put a weekly and monthly on buttons in front of calendar
     date picker there": three pills before the date, day by default, the arrows step by the
     period, and the card asks for the same period as the report. */
  assert.ok(/var period = S\.args\.period \|\| 'day';/.test(view) && /srv\('expdfReport', \{ period: period, weekOf: S\.args\.weekOf \|\| '' \}\)/.test(view), 'daily by default, the period sent with the pick');
  const barFn = app.slice(app.indexOf('function xdBar_('), app.indexOf('VIEWS.expdfrep = function'));
  assert.ok(/\['day','week','month'\]\.map\(function\(p\)/.test(barFn) && /data-arg="period" data-val="'\+p\+'"/.test(barFn), 'three period pills');
  assert.ok(barFn.indexOf("data-arg=\"period\"") < barFn.indexOf('<input type="date" data-arg="weekOf"'), 'in front of the calendar date picker');
  assert.ok(/onclick="xdStep_\(-1\)"/.test(barFn) && /onclick="xdStep_\(1\)"/.test(barFn), 'the arrows');
  const step = app.slice(app.indexOf('function xdStep_('), app.indexOf('VIEWS.expdfrep = function'));
  assert.ok(/if \(p === 'day'\) dt\.setUTCDate\(dt\.getUTCDate\(\) \+ n\);/.test(step) && /else if \(p === 'week'\) dt\.setUTCDate\(dt\.getUTCDate\(\) \+ 7 \* n\);/.test(step) && /dt\.setUTCMonth\(dt\.getUTCMonth\(\) \+ n\)/.test(step), 'stepping by a day, a week or a month');
  assert.ok(/srv\('expdfLeader', \{ role: role, leader: leader, period: S\.args\.period \|\| 'day', weekOf: weekOf \|\| '' \}\)/.test(view) && /xdLeaderOpen_\(role, leader, S\.args\.weekOf \|\| '', null\)/.test(view), 'the card reads the same period and week as the report');
  assert.ok(!/weekBar\(d,/.test(view), 'the week-only bar is gone from this screen');
  const expdfSrc2 = readFileSync(join(PUBLIC, '..', 'api', '_lib', 'expdf.js'), 'utf-8');
  assert.equal(expdfSrc2.split('export function expdfPeriod(').length - 1, 1, 'one resolver of the period, for the report and the card');
  const pc = readFileSync(join(PUBLIC, '..', 'api', '_lib', 'portal-core.js'), 'utf-8');
  assert.equal((pc.match(/expdfPeriod\(nowMs, args \|\| \{\}\)/g) || []).length, 2, 'the report and the card both resolve through it');
  assert.ok(!/var BUILD = '2026-11-03-b'/.test(app), 'BUILD moved for the period bar');
  const expdf = readFileSync(join(PUBLIC, '..', 'api', '_lib', 'expdf.js'), 'utf-8');
  assert.equal(expdf.split('export async function weekWork(').length - 1, 1, 'one definition of the week\'s work, read by the report and the card');
  assert.ok(/\['GMO','MANAGER','BIKE'\]\.map\(function\(role\)/.test(view), 'the three weekly recovered cards stay three: an OPM card would count the same customers twice');
  assert.ok(!/var BUILD = '2026-11-02-f'/.test(app), 'BUILD moved');
});

/* "In orodha/list at par, drop branch column replace with opm name". */
test('the PAR Orodha / List opens with the OPM where the Branch column was', () => {
  const rep = page('reports');
  const par = rep.slice(rep.indexOf('VIEWS.par = function'), rep.indexOf('VIEWS.auditrep = function'));
  assert.ok(/S\.cols = \[col\('opm','OPM'\), col\('team','Team'\), col\('customers','Defaulters','num'\)/.test(par), 'OPM first, then the team');
  assert.ok(!/col\('branch','Branch'\)/.test(par), 'no Branch column on this screen');
  const core = readFileSync(join(PUBLIC, '..', 'api', '_lib', 'portal-core.js'), 'utf-8');
  assert.ok(/opm: tr\.opm \|\| '\(unassigned\)'/.test(core), 'the row carries the team\'s OPM, (unassigned) where none is named');
  assert.ok(!/var BUILD = '2026-11-03-d'/.test(appSrc()), 'BUILD moved (a module changed)');
});

/* "System SW/EN popups can be swiped away please! because they hinder operation, one has to wait
   until it disappears." The tip (Vidokezo, in the chosen language) ignored the pointer. */
test('the tip and the toast close on a tap or a swipe, not only on their own clock', () => {
  const app = appSrc();
  assert.ok(/#tip\.show\{opacity:1;transform:none;pointer-events:auto;cursor:pointer;touch-action:none\}/.test(app), 'a shown tip takes the pointer, and a flick on it does not scroll the page');
  assert.ok(/#tip\{[^}]*pointer-events:none/.test(app), 'a hidden tip still lets the pointer through to the page');
  const w = app.slice(app.indexOf('/* A POPUP YOU CAN FLICK AWAY'), app.indexOf("$('#menuBtn').onclick"));
  assert.ok(/el\.addEventListener\('click', hide\)/.test(w) && /addEventListener\('touchmove'/.test(w) && /> 24/.test(w), 'a tap and a 24px flick both close it');
  assert.ok(/flickAway\(\$\('#tip'\)/.test(w) && /clearTimeout\(S\.tipHide\)/.test(w), 'the tip, with its clock cleared so a stale timer cannot cut the next tip short');
  assert.ok(/flickAway\(\$\('#toast'\)/.test(w) && /clearTimeout\(toast\._t\)/.test(w), 'the toast closes the same way');
  assert.ok(!/var BUILD = '2026-11-02-e'/.test(app), 'BUILD moved');
});

test('the daily bonus maths: a day is worth its gates, a perfect month is exactly the pot, and the rules hold', async () => {
  const app = appSrc();
  const src = app.slice(app.indexOf('var BP = null;'), app.indexOf('function bpState_()'));
  const m = new Function(src + '\nreturn { bpWhole_, bpDay_, bpMonth_, bpChecklist_, bpLeaderDay_, BP_PICK, BP_LEADERS };')();
  const cfg = () => ({ pot: 100000, w: { col: 40, sales: 30, rec: 30 }, g: { col: 96, sales: 80, rec: 120 },
    streak: false, sFrom: 3, sPct: 25, cap: 125, lw: 40, latePct: 50, lose: true, results: 3, lpot: 100000 });

  // ONE ROUNDING RULE with the commission ladders: the page's reading equals the server's.
  const { wholePct } = await import('../api/_lib/recovery.js');
  for (const v of [89.5, 89.4, 95.6, 79.6, 119.5, 49.49999999999999, 0, 100, 137.4, null, '', 'x'])
    assert.equal(m.bpWhole_(v), wholePct(v === '' || v === 'x' ? null : v), 'same answer for ' + v);
  assert.equal(m.bpWhole_(''), null);

  // A day's gates, read at the whole percentage the board shows.
  const d1 = m.bpDay_([95.6, 79.6, 119.4], cfg());
  assert.deepEqual([d1.col, d1.sales, d1.rec], [true, true, false], '95.6 reads as 96 and 79.6 as 80; 119.4 is 119');
  assert.equal(d1.share, 0.7, 'collection 40 + sales 30 of 100');
  assert.equal(m.bpDay_([96, 80, 120], cfg()).perfect, true);
  assert.equal(m.bpDay_([0, 0, 0], cfg()).share, 0);

  // A PERFECT MONTH PAYS EXACTLY THE POT -- rounding is done on the running total, so 22 slices of
  // 4,545.45 do not come to 99,990.
  const perfect = Array.from({ length: 22 }, () => [96, 80, 120]);
  const pm = m.bpMonth_(perfect, 22, cfg());
  assert.equal(pm.earned, 100000);
  assert.equal(pm.perfectDays, 22);
  assert.equal(pm.maxSoFar, 100000);
  assert.equal(pm.days.reduce((s, d) => s + d.earn, 0), 100000, 'and the days add up to the running total');

  // Days that have not happened earn nothing and are not misses.
  const part = m.bpMonth_(perfect, 10, cfg());
  assert.equal(part.days[10].ahead, true);
  assert.equal(part.earned, Math.round(100000 * 10 / 22));
  assert.equal(part.pace, 100000, 'ten perfect days of twenty-two paces to the whole pot');

  // THE EXAMPLE MONTH: stricter than today's rule on the same averages -- the finding the page tells the GM.
  const ex = m.bpMonth_(m.BP_PICK, 22, cfg());
  assert.equal(ex.oldRule, 100000, "today's rule pays on the month's averages");
  assert.ok(ex.earned < 100000 && ex.earned > 70000, 'the daily meter pays less to an inconsistent month: ' + ex.earned);

  // STREAK BOOST: off by default; on, perfect days after the third in a row earn extra, never past the cap.
  const on = Object.assign(cfg(), { streak: true });
  const boosted = m.bpMonth_(perfect, 22, on);
  assert.equal(boosted.earned, 122727, 'twenty boosted days add 20 x 25% of a slice: 100,000 + 22,727, under the 125% cap');
  assert.equal(m.bpMonth_(perfect, 22, Object.assign(cfg(), { streak: true, cap: 110 })).earned, 110000, 'and a 110% cap holds it there');
  assert.equal(m.bpMonth_(perfect, 3, on).days[2].boost, true, 'the third perfect day in a row is boosted');
  assert.equal(m.bpMonth_(perfect, 2, on).days[1].boost, false, 'the second is not');
  const broken = perfect.map(r => r.slice()); broken[2] = [80, 50, 50];
  assert.equal(m.bpMonth_(broken, 5, on).days[3].boost, false, 'a miss resets the streak');

  // THE LEADER'S CHECKLIST.
  const AM = m.BP_LEADERS[0];
  assert.equal(AM.items.length, 10);
  assert.ok(AM.items.every(i => /^\d\d:\d\d$/.test(i.due) && ['photo', 'screen', 'auto', 'tick'].includes(i.ev)), 'every item has a time and a proof');
  assert.ok(m.BP_LEADERS.every(L => L.items.some(i => i.must) && L.gates.length === 3), 'every role has mandatory items and three result gates');
  const ids = m.BP_LEADERS.flatMap(L => L.items.map(i => i.id));
  assert.equal(new Set(ids).size, ids.length, 'item ids are unique across roles, so one status map serves all');
  const full = m.bpLeaderDay_(AM.items, {}, cfg(), 22);
  assert.equal(full.c.score, 1);
  assert.equal(full.earn, Math.round(100000 / 22), 'everything on time and 3 of 3 gates = the whole slice');
  // Late is half points; missed is nothing.
  const t = m.bpChecklist_([{ id: 'a', pts: 2 }, { id: 'b', pts: 2 }], { a: 'late', b: 'ok' }, cfg());
  assert.equal(t.score, 0.75);
  // A mandatory item missed loses the checklist; nothing filled loses the day.
  const must = m.bpLeaderDay_(AM.items, { am2: 'miss' }, cfg(), 22);
  assert.equal(must.c.mustMissed, true); assert.equal(must.c.score, 0);
  assert.equal(must.share, 0.6, 'only the results share is left: (100 - 40)% of 3 gates out of 3');
  const none = Object.fromEntries(AM.items.map(i => [i.id, 'miss']));
  assert.equal(m.bpLeaderDay_(AM.items, none, cfg(), 22).earn, 0, 'an unfilled day is lost even with 3 of 3 gates');
  assert.ok(m.bpLeaderDay_(AM.items, none, Object.assign(cfg(), { lose: false }), 22).earn > 0, 'unless that rule is switched off');
});

/* A TABLE SLIDE FITS THE SCREEN TOP TO BOTTOM.
     "Hope calls slide height should autofit since we cant keep scrolling to see the last
      pmo's data"
   The HOPE Calls slide is the one table with no row cap -- every officer of the three units --
   so it is the one that ran off the bottom. presFit_ measures the drawn table against the
   space under the heading and shrinks the type to the ratio, floor 8px, after every draw and
   on resize. The clamp() width rule is untouched: a table that fits is left as it was. */
test('the presentation fits every slide to the screen after every draw and on resize', () => {
  const app = appSrc();
  const draw = app.slice(app.indexOf('function presDraw'), app.indexOf('function presProgGroup_'));
  assert.ok(/presSetHtml_\(/.test(draw), 'presDraw hands its HTML to the setter that fits it');
  const fit = app.slice(app.indexOf('function presFit_'), app.indexOf('function presProgGroup_'));
  assert.ok(/classList\.remove\('pfit'\)/.test(fit) && /style\.fontSize = ''/.test(fit), 'every fit starts from the clamp() size, so a slide that fits is never shrunk');
  assert.ok(/need <= tAvail\) return;/.test(fit), 'and only a table taller than the space is touched');
  assert.ok(/Math\.max\(8,/.test(fit), 'with an 8px floor, below which the box scrolls as before');
  assert.ok(/window\.addEventListener\('resize'[^]*presFit_\(\)/.test(app), 'a projector plugged in mid-meeting re-fits the slide that is up');
  // "all the slides": a body that is not a table is zoomed as a whole, floor 0.5, with a transform fallback.
  assert.ok(/body\.style\.zoom = r;/.test(fit) && /Math\.max\(0\.5,/.test(fit), 'KPI, progress and note slides are zoomed to fit, floor 0.5');
  assert.ok(/CSS\.supports\('zoom', '0\.5'\)/.test(fit) && /transform = 'scale\(' \+ r \+ '\)'/.test(fit), 'with a transform fallback where zoom is unsupported');
  assert.ok(/if \(h <= avail\) return;/.test(fit), 'and a body that fits is never zoomed');
  assert.ok(/#pres \.ptable\.pfit td\{padding:\.3em \.5em\}/.test(app), 'a fitted table pads in em so the rows shrink with the type');
  // The HOPE Calls slide is still uncapped: the fix is to fit it, not to cut officers off it.
  const slides = app.slice(app.indexOf("slides.push({ id:'calls'"), app.indexOf("slides.push({ id:'credit'"));
  assert.ok(/rows: callRows,/.test(slides) && !/callRows\.slice/.test(slides), 'every officer of the three units stays on the slide');
});

/* THE DEMAND NOTICE'S NUMBER AND ITS PAGE COUNT, FROM THE PORTAL'S SIDE.
   "the legal phone number should be the one used at current login": the three Legal calls
   carry the HOPE Calls device id found beside the page (the app's bridge, or the call app's
   hcDev in the same browser), and nothing else does. "Some demands still put the maelezo
   table on second page": the print frame fits the letter right before the dialog opens.

   SINCE handbook Part N, the Advance request screen (public/mod/advance.js) sends it too, on
   its two own calls -- but never as authority there either: the server (advDeviceIdentity_)
   looks the device up and verifies it fresh (call_users -> staff_registry, Active) before
   trusting anything about who it names; the device id is a lookup key, exactly as it always
   was for the Legal calls, the owner's own words at the top of this test. */
test('the Legal calls send the handset id, and the print frame fits the letter before printing', () => {
  const app = appSrc();
  assert.ok(/function hcDevice_\(\)\{[\s\S]*?localStorage\.getItem\('hcDev'\)/.test(app), 'the call app\'s own key, same origin');
  assert.ok(/srv\('demandNotices', \{ device: hcDevice_\(\) \}\)/.test(app));
  assert.ok(/srv\('demandNoticePrint', \{ id: id, device: hcDevice_\(\) \}\)/.test(app));
  assert.ok(/srv\('addDemandNotice', \{[^}]*device: hcDevice_\(\) \}\)/.test(app));
  assert.ok(/srv\('advRequestPage', \{ staffId: staffId, staffName: staffName, dev: hcDevice_\(\) \}\)/.test(app), 'the request screen asks the server to resolve the device, never asserts its own identity');
  assert.ok(/srv\('advRequest', \{ staffId: c\.id \|\| '', staffName: c\.name, appDate: date, amount: amount, dev: hcDevice_\(\) \}\)/.test(app));
  assert.ok(/srv\('leaveRequestPage', \{ staffId: staffId, staffName: staffName, dev: hcDevice_\(\) \}\)/.test(app) && /coverName: \$\('#lvCover'\)\.value, notes: \$\('#lvNotes'\)\.value, dev: hcDevice_\(\) \}\)/.test(app), 'the leave request asks the same way, and sends it with the request (handbook Part 332)');
  assert.equal((app.match(/hcDevice_\(\)/g) || []).length, 12, 'its definition, the three Legal calls, the Advance request screen\'s two and the Training screen\'s two (handbook Part 254), the minutes and MB card\'s two (handbook Part 268: the one asked beside the screen, the one sent with a request) and, since handbook Part 332, the Leave request screen\'s two (its page and its request: nobody picks their name there any more, so a team code\'s officer is recognised by the handset HOPE Calls registered, as on the Advance request; ten became twelve for that reason alone) -- never trusted as authority anywhere, only ever a lookup key the server re-verifies');
  const print = app.slice(app.indexOf('function printHtml'), app.indexOf('/* ILIYONASIA -- the manual'));
  assert.ok(/if \(f\.contentWindow\.hopeFit\) f\.contentWindow\.hopeFit\(\);/.test(print), 'fitted with every image in, right before print()');
  assert.ok(print.indexOf('hopeFit') < print.indexOf('f.contentWindow.print()'), 'and before, not after');
  /* "Saving demand notice pdf name should generate with Customer Names.PDF": Save-as-PDF names
     the file after the TOP page's title, so the printed document's <title> (the customer's
     name on a notice) is lent to this page while the dialog is open, and given back after. */
  assert.ok(/\/<title>\(\[\^<\]\*\)<\\\/title>\/i\.exec\(html\)/.test(print), 'the name comes from the document being printed');
  assert.ok(/lent = true; document\.title = docTitle;/.test(print), 'lent to the page before print()');
  assert.ok(print.indexOf('document.title = docTitle') < print.indexOf('f.contentWindow.print()'));
  assert.ok(/addEventListener\('afterprint', restore\)/.test(print) && /setTimeout\(restore, 120000\)/.test(print), 'and given back on afterprint, or after two minutes');
  assert.ok(/document\.title = ownTitle/.test(print), 'back to the portal\'s own title');
});

/* THE LEGAL RECOVERY SLIDE -- "add legal recovery slide at presentation, todays and weekly
   recovery columns as pmo recovery does": after PMO Collection, per legal officer, today and
   the week side by side, the JUMLA percentages worked out from the totals, and the caption
   saying where the money comes from and when RUN-ME-041 is missing. */
test('the presentation carries a legal recovery slide with today and the week per legal officer', () => {
  const app = appSrc();
  assert.ok(app.indexOf("slides.push({ id:'pmo'") < app.indexOf("slides.push({ id:'legal'"), 'after PMO Collection');
  const legal = app.slice(app.indexOf("slides.push({ id:'legal'"), app.indexOf("slides.push({ id:'dayprog'"));
  assert.ok(/rows:\(b\.legal\|\|\[\]\)\.slice\(0,12\)/.test(legal), 'fed by officerBoards\' legal rows');
  assert.ok(/col\('tRecovered','Recovered today','money'\)/.test(legal) && /col\('recovered','Recovered \(week\)','money'\)/.test(legal), 'today, then the week');
  assert.ok(/key:'tPct'[^}]*from:\['tRecovered','owed'\]/.test(legal) && /key:'pct'[^}]*from:\['recovered','owed'\]/.test(legal),
    'the JUMLA percentages are the totals\' ratio, from the columns named on the slide');
  assert.ok(/col\('owed','Owed at notice','money'\)/.test(legal), 'against what the letters demanded');
  const cap = app.slice(app.indexOf('var lgCap ='), app.indexOf("slides.push({ id:'legal'"));
  assert.ok(/b\.legalOn === false && b\.legalNote/.test(cap), 'a database without the ledger is said, not shown as a quiet week');
  assert.ok(/b\.legalAll/.test(cap) && /b\.legalUnheld/.test(cap), 'the lawyers holding every team, and the teams nobody holds, are named');
});

/* LEGAL RECOVERY ON THE DASHBOARD -- "Add legal recovery to dashboard boards by officer too and
   the single card on top too": a card on the headline row fed by dashboardFull's own fold, and
   two boards (today, the week) per legal officer fed by officerBoards' legal rows, after the
   recovery boards, with the JUMLA percentages worked out from the totals. */
/* "add recovered leo and recovered weekly cards at demand notice pannel, clickable to show list
   of the recoveries as the dashboard recovries are clickable to show list." Two cards on the
   Legal tab, fed by demandNotices' legal reading, each opening legalRecoveriesDrawer_. */
test('the Legal tab carries tappable recovered-today and recovered-this-week cards', () => {
  const app = appSrc();
  const view = app.slice(app.indexOf('VIEWS.legal = function'), app.indexOf('VIEWS.legal = function') + 9000);
  assert.ok(/kpi\('Imerejeshwa leo \/ Recovered today',[^;]*'lgRecT'\)/.test(view), 'today\'s card, with its id');
  // The week's card is drawn by lgWeekCard_ (23 Nov: it carries its own week arrows), between two markers
  // so the copy inside HEAD can be replaced when the reader moves to another week.
  assert.ok(/'<!--lgw-->' \+ lgWeekCard_\(\(typeof lgWeekKept_ === 'function' && lgWeekKept_\(\)\) \|\| lg\) \+ '<!--\/lgw-->'/.test(view), 'the week\'s card, drawn by lgWeekCard_ between its markers, on the week a quiet refresh kept else this week');
  assert.ok(/id="lgRecW"/.test(app) && /id="lgRecWS"/.test(app), 'with the ids it always had');
  assert.ok(/Imerejeshwa wiki hii \/ Recovered this week/.test(app), 'and the words it always had');
  assert.ok(/var lg = d\.legal \|\| \{\}/.test(view), 'fed by demandNotices\' legal reading');
  assert.ok(/lg\.on === false \? \(lg\.note/.test(view), 'a database without the ledger says so on today\'s card');
  assert.ok(/function legalRecoveriesDrawer_\(period, weekOf, focusArrow, kind\)/.test(app) && /srv\('legalRecoveries', \{ period: 'today' \}\)/.test(app), 'the drawer asks the server for the list');
  assert.ok(/srv\('legalRecoveries', \{ period: 'week', weekOf: key \}\)/.test(app), 'for any week, through the one place that keeps the answers');
  assert.ok(/sumRow\(rows, \['owed', 'paid', 'payments'\]\)/.test(app), 'with a grand total');
  // Today's card is wired by wireForms; the week's wires itself, inline, so a table repaint cannot leave it dead.
  assert.ok(/\[\['lgRecT', 'today'\]\]\.forEach/.test(app) && /legalRecoveriesDrawer_\(p\[1\]\)/.test(app), 'the whole of today\'s card is the button');
  assert.ok(!/\['lgRecW', 'week'\]/.test(app), 'the week\'s card is NOT also wired there (it would open this week whatever the card shows)');
  assert.ok(/legalRecoveries:1/.test(app), 'cached like the other reads');
});

/* "Legal recovery weekly report at the top right card should have foward and backward arrows so that we get
   last week(s) reports" (23 Nov 2026). The weekly card carries a week arrow either side and the list behind it
   carries them too. What the page DOES is run in a real browser by tools/browser-checks/portal-legal-week.mjs
   (by hand: it needs one); these pins hold the shapes that check and the server rely on, and the two tests
   below run the card builder and the stepper themselves. */
test('the weekly Legal card carries week arrows: inline, bounded, in step with HEAD, and the list behind it carries them too', () => {
  const app = appSrc();
  const card = /function lgWeekCard_\(lg\)\{[\s\S]*?\n\}\n/.exec(app);
  assert.ok(card, 'lgWeekCard_ is where it was put');
  const c = card[0];
  assert.ok(/data-lgwk="' \+ n \+ '"/.test(c) && /onclick="return lgWeekStep_\(' \+ n \+ ', event\)"/.test(c), 'two buttons that step the card; inline, so a repaint from HEAD cannot strip them');
  assert.ok(/onkeydown="event\.stopPropagation\(\)"/.test(c), 'a key on an arrow never opens the list');
  assert.ok(/onclick="lgWeekOpen_\(\)" onkeydown="lgWeekKey_\(event\)"/.test(c) && /role="button" tabindex="0"/.test(c), 'the card itself is still the button that opens the list');
  assert.ok(/canBack = !off && !!mon && \(!lg\.since \|\| mon > lg\.since\)/.test(c), 'the backward arrow stops at the week of the earliest notice');
  assert.ok(/canFwd = !off && !cur/.test(c), 'the forward arrow stops at this week: nobody has paid in a week that has not begun');
  assert.ok(/data-mon="' \+ esc\(mon\)/.test(c) && /data-this="/.test(c) && /data-since="/.test(c), 'the week, its ceiling and its floor are written on the card: the card is its own state');
  assert.ok(/esc\(lg\.note/.test(c), 'a note from the server is text, never markup');
  // Painting: the card on screen AND the copy in HEAD, or a repaint from HEAD (a table search) brings back this week.
  const paint = /function lgWeekPaint_\(lg\)\{[\s\S]*?\n\}\n/.exec(app);
  assert.ok(paint && /HEAD = String\(HEAD \|\| ''\)\.replace\(\/<!--lgw-->\[\\s\\S\]\*\?<!--\\\/lgw-->\//.test(paint[0]) && /old\.outerHTML = html/.test(paint[0]), 'HEAD and the screen are both given the reading');
  // A later press wins, a failed read is said and never kept.
  const go = /function lgWeekGo_\(target, mon\)\{[\s\S]*?\n\}\n/.exec(app);
  assert.ok(go && /LGW_\.want = want; LGW_\.wantMon = mon \|\| ''; LGW_\.busy = true/.test(go[0]) && /if \(LGW_\.want !== want\) return/.test(go[0]), 'an answer that comes back after the reader moved on is dropped');
  assert.ok(/var mon = \(LGW_\.busy && LGW_\.wantMon\) \? LGW_\.wantMon : \(card\.getAttribute\('data-mon'\) \|\| ''\);/.test(app), 'a press made while an answer is on its way steps from THAT week: two quick presses are two weeks');
  assert.ok(/toast\('Imeshindikana \/ Could not load: '/.test(go[0]), 'a failure is said');
  assert.ok(/p\.then\(function\(d\)\{ entry\.d = d; \}, function\(\)\{ if \(LGW_\.c\[key\] === entry\) delete LGW_\.c\[key\]; \}\)/.test(app), 'a read that failed is not kept; a good one is kept with its answer');
  assert.ok(/Date\.now\(\) - hit\.at < 120000/.test(app), 'answers are kept two minutes: stepping back and forth asks the server once');
  // The list: the same arrows, a way home, the week in the downloads' title, the card behind kept in step.
  const dr = /function legalRecoveriesDrawer_\(period, weekOf, focusArrow, kind\)\{[\s\S]*?\n\}\n/.exec(app);
  assert.ok(dr, 'the drawer takes a week');
  assert.ok(/\(week \? lgWeekAsk_\(wantKey\) : srv\('legalRecoveries', \{ period: 'today' \}\)\)/.test(dr[0]), 'this week\'s list and any other week\'s are one code path');
  assert.ok(/lgWeekPaint_\(d\.legal\)/.test(dr[0]), 'the card behind the list says the week the list is on');
  assert.ok(/\(week \? lgWeekBar_\(d\) : ''\)/.test(dr[0]) && /data-lgwd/.test(dr[0]) && /legalRecoveriesDrawer_\('week', n === 0 \? '' : addDays\(d\.weekOf, 7 \* n\), el\.getAttribute\('data-lgwd'\)\)/.test(dr[0]), 'arrows on the list, each keeping the focus it was pressed with');
  assert.ok(/\(week \? ' · ' \+ d\.from \+ ' → ' \+ d\.to : ''\)/.test(dr[0]), 'the week is in the title of the Excel, JPG and CSV of the list');
  assert.ok(/function lgWeekOpen_\(\)\{[\s\S]*?legalRecoveriesDrawer_\('week', card \? card\.getAttribute\('data-mon'\) \|\| '' : ''\);/.test(app), 'a tap on the card opens the list of the week the card is ON, not always this one');
  // The module resets what the arrows remember each time the tab reads the register afresh.
  const view = app.slice(app.indexOf('VIEWS.legal = function'), app.indexOf('VIEWS.legal = function') + 9000);
  assert.ok(/lgWeekReset_\(\);/.test(view), 'a fresh open of the tab forgets the answers of the screen before; a quiet refresh (S.args.lgWeek kept) does not: one helper, in the core');
  assert.ok(/function lgWeekReset_\(\)\{\n  if \(typeof LGW_ !== 'object' \|\| \(S\.args && S\.args\.lgWeek\)\) return;\n  LGW_\.c = \{\}; LGW_\.want = ''; LGW_\.wantMon = ''; LGW_\.busy = false; LGW_\.lastList = null;\n\}/.test(app), 'the helper keeps a chosen week and forgets everything else');
  assert.ok(/lgWeekCard_\(\(typeof lgWeekKept_ === 'function' && lgWeekKept_\(\)\) \|\| lg\)/.test(view), 'and the card is drawn on the week the reader chose when the refresh is quiet');
  assert.ok(/--lgw-->/.test(view) && !/lgwk/.test(view), 'the module only places the card; its behaviour lives in the core');
  assert.ok(/\.kpi\.lgwk\{position:relative\}/.test(app) && /\.lgwkNav\{position:absolute/.test(app) && /\.lgwkb:disabled\{opacity:\.35/.test(app), 'the arrows sit in the card\'s corner and show when they are off');
});
test('lgWeekCard_ draws the card of ONE week: arrows on or off by its bounds, lit and with a way home when it is not this week', () => {
  const app = appSrc();
  const src = /function lgWeekCard_\(lg\)\{[\s\S]*?\n\}\n/.exec(app)[0];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = n => Math.round(Number(n) || 0).toLocaleString('en-US');
  const pct = v => v == null ? '' : Math.round(v) + '%';
  const card = new Function('esc', 'money', 'pct', src + '\nreturn lgWeekCard_;')(esc, money, pct);
  const disabled = (html, n) => new RegExp('data-lgwk="' + n + '"[^>]*\\sdisabled').test(html);
  const base = { on: true, customers: 3, owed: 800, recovered: 450, pct: 56.3, tRecovered: 50, today: '2026-07-24', thisWeek: '2026-07-20', since: '2026-06-29' };
  // THIS week: the forward arrow is off (there is no later week to read), the backward one is on.
  const now = card({ ...base, mon: '2026-07-20', sun: '2026-07-26' });
  assert.ok(disabled(now, 1) && !disabled(now, -1), 'this week: forward off, backward on');
  assert.ok(/Imerejeshwa wiki hii \/ Recovered this week/.test(now) && !/tap on|kpi tap lgwk on/.test(now) && !/Rudi wiki hii/.test(now), 'this week says so and has nowhere to go back to');
  assert.ok(/2026-07-20 → 2026-07-26 · walidaiwa \/ owed TZS 800/.test(now) && />56% · 450</.test(now), 'the figures of the week it is on');
  // A past week: both arrows on, the card lit, a way home, and it does not say "this week".
  const past = card({ ...base, mon: '2026-07-13', sun: '2026-07-19', recovered: 999, pct: 124.9 });
  assert.ok(!disabled(past, 1) && !disabled(past, -1), 'a past week: both arrows on');
  assert.ok(/kpi tap lgwk on/.test(past) && /Rudi wiki hii \/ Back to this week/.test(past) && !/Recovered this week/.test(past) && /Recovered, past week/.test(past), 'lit, a way home, and its own name');
  assert.ok(/data-mon="2026-07-13"/.test(past) && /data-this="2026-07-20"/.test(past) && /data-since="2026-06-29"/.test(past), 'the card carries its own state');
  // The earliest week with a notice: the backward arrow is off.
  const first = card({ ...base, mon: '2026-06-29', sun: '2026-07-05' });
  assert.ok(disabled(first, -1) && !disabled(first, 1), 'the first week there is anything to read: backward off');
  // Without the ledger both arrows are off and the card says why (as text).
  const off = card({ on: false, note: 'run <b>RUN-ME-041a</b>', mon: '2026-07-20', sun: '2026-07-26', thisWeek: '2026-07-20' });
  assert.ok(disabled(off, -1) && disabled(off, 1), 'no ledger: nothing to step through');
  assert.ok(/run &lt;b&gt;RUN-ME-041a&lt;\/b&gt;/.test(off) && !/<b>RUN-ME-041a/.test(off), 'the server\'s note is escaped, once');
  // An answer from an older server (no bounds at all) still draws: this week, forward off, backward unbounded.
  const old = card({ on: true, mon: '2026-07-20', sun: '2026-07-26', owed: 1, recovered: 0 });
  assert.ok(disabled(old, 1) && !disabled(old, -1) && /Recovered this week/.test(old), 'no bounds: unbounded backward, this week');
});
test('lgWeekStep_ steps by whole weeks inside the card\'s own bounds and a late answer never paints over a later choice', async () => {
  const app = appSrc();
  const grab = n => new RegExp('function ' + n + '\\([^)]*\\)\\{[\\s\\S]*?\\n\\}\\n').exec(app)[0];
  const attrs = { 'data-mon': '2026-07-13', 'data-this': '2026-07-20', 'data-since': '2026-06-29' };
  const card = { getAttribute: k => attrs[k] || '', style: {}, contains: () => false };
  const asked = [];                                                       // [weekOf] in the order lgWeekAsk_ was called
  const pending = {};                                                     // weekOf -> resolve
  const painted = [];
  const toasts = [];
  const document = { getElementById: id => (id === 'lgWkCard' ? card : null), activeElement: null };
  const addDays = (k, n) => { const d = new Date(k + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const mk = new Function('document', 'addDays', 'toast', 'lgWeekAsk_', 'lgWeekPaint_', 'LGW_', 'S',
    grab('lgWeekGo_') + grab('lgWeekStep_') + '\nreturn { lgWeekGo_, lgWeekStep_ };');
  const LGW_ = { c: {}, want: '', wantMon: '', busy: false };
  const S = { args: {} };
  const fns = mk(document, addDays, (m, bad) => toasts.push([m, !!bad]),
    w => { asked.push(w); return new Promise((res, rej) => { pending[w] = { res, rej }; }); },
    lg => painted.push(lg.mon), LGW_, S);
  const ev = { stopPropagation() { this.stopped = true; }, preventDefault() { this.prevented = true; } };
  const settle = async w => { pending[w].res({ legal: { mon: w || '2026-07-20' } }); await new Promise(r => setTimeout(r, 5)); };
  // one week back from the 13th: the 6th; the event never reaches the card behind the arrow
  assert.equal(fns.lgWeekStep_(-1, ev), false); assert.ok(ev.stopped && ev.prevented, 'an arrow press is not a card tap');
  assert.deepEqual(asked, ['2026-07-06']); await settle('2026-07-06');
  assert.equal(S.args.lgWeek, '2026-07-06', 'the chosen week rides with the screen, so a quiet refresh keeps it');
  // forward from the 13th: the 20th is THIS week, asked as '' (this week), never as a date the server would clamp
  fns.lgWeekStep_(1, ev); assert.equal(asked[1], '', 'forward onto this week asks for this week'); await settle('');
  // the way home asks for this week too
  fns.lgWeekStep_(0, ev); assert.equal(asked[2], ''); await settle('');
  // the floor: from 2026-06-29 (the first week with a notice) there is no week back
  attrs['data-mon'] = '2026-06-29';
  const before = asked.length; fns.lgWeekStep_(-1, ev); assert.equal(asked.length, before, 'nothing is asked of a week before the first notice');
  // A LATER CHOICE WINS: ask for the 6th, then (before it answers) forward again: the 13th. The 6th's answer comes back
  // after the reader has moved on and must not paint over their choice.
  attrs['data-mon'] = '2026-07-13'; painted.length = 0;
  fns.lgWeekStep_(-1, ev);                                               // want '2026-07-06'
  fns.lgWeekStep_(1, ev);                                                // steps from the week on its way: want '2026-07-13'
  assert.equal(asked[asked.length - 1], '2026-07-13');
  pending['2026-07-06'].res({ legal: { mon: '2026-07-06' } });
  pending['2026-07-13'].res({ legal: { mon: '2026-07-13' } });
  await new Promise(r => setTimeout(r, 10));
  assert.ok(!painted.includes('2026-07-06'), 'the late answer for the week the reader left is dropped');
  assert.ok(painted.includes('2026-07-13'), 'the week they chose is painted');
  // A failed read is said, and the card is let go of
  fns.lgWeekStep_(-1, ev);
  pending['2026-07-06'].rej(new Error('boom'));
  await new Promise(r => setTimeout(r, 10));
  assert.ok(toasts.some(t => /Could not load: boom/.test(t[0]) && t[1] === true), 'a failure is said, as an error');
  assert.equal(card.style.opacity, '', 'and the card stops dimming');
  // TWO QUICK PRESSES ARE TWO WEEKS: the second steps from the week still on its way, not from the one on the screen.
  attrs['data-mon'] = '2026-07-20';
  const n0 = asked.length; painted.length = 0;
  fns.lgWeekStep_(-1, ev); fns.lgWeekStep_(-1, ev);
  assert.deepEqual(asked.slice(n0), ['2026-07-13', '2026-07-06'], 'before any answer the second press goes one more week back');
  pending['2026-07-13'].res({ legal: { mon: '2026-07-13' } });
  pending['2026-07-06'].res({ legal: { mon: '2026-07-06' } });
  await new Promise(r => setTimeout(r, 10));
  assert.deepEqual(painted, ['2026-07-06'], 'only the week the reader ended on is painted');
  // ... and once it is painted, the next press steps from what is on the screen again
  attrs['data-mon'] = '2026-07-06';
  const n1 = asked.length; fns.lgWeekStep_(-1, ev);
  assert.equal(asked[n1], '2026-06-29', 'the floor week itself is a week there is');
  pending['2026-06-29'].res({ legal: { mon: '2026-06-29' } });
  await new Promise(r => setTimeout(r, 10));
  attrs['data-mon'] = '2026-06-29';
  const n2 = asked.length; fns.lgWeekStep_(-1, ev); assert.equal(asked.length, n2, 'and no week before it');
  // forward from two weeks back, twice at once: the first lands on last week, the second on THIS week, asked as ''
  attrs['data-mon'] = '2026-07-06';
  const n3 = asked.length; fns.lgWeekStep_(1, ev); fns.lgWeekStep_(1, ev);
  assert.deepEqual(asked.slice(n3), ['2026-07-13', ''], 'quick forward presses end on this week');
});

/* "fix the handlers lost after table search" (the owner, 23 Nov 2026). paint() rebuilds #view whole and a search
   keystroke, a sort or a filter calls paint(true) alone, so everything wireForms() had wired in the head was a fresh,
   unwired element afterwards. wireForms() now runs with every paint (paintNow_ and paintHeadOnly), beside wireBar(),
   and drawView_ no longer calls it a second time. What the page DOES is run in a real browser by
   tools/browser-checks/portal-legal-week.mjs (point 3: today's card and + New demand notice after a search and a sort)
   and portal-leaders-real.mjs (+ New team after a search). */
test('every paint wires the whole screen: wireForms runs from paintNow_ and paintHeadOnly, once, not from drawView_', () => {
  const app = appSrc();
  const paintNow = /function paintNow_\(\)\{[\s\S]*?\n\}\n/.exec(app);
  assert.ok(paintNow, 'paintNow_ is where it was');
  assert.match(paintNow[0], /wireTable\(rows, ONROW\);\s*\n\s*wireTableSearch\(\);\s*\n\s*wireBar\(\);\s*\n\s*wireOfficerFind\(\);\s*\n\s*wireForms\(\);/, 'the table repaint wires the head too, after the bar');
  assert.match(app, /function paintHeadOnly\(\)\{ \$\('#view'\)\.innerHTML = groupBar_\(\) \+ HEAD \+ \(S\.tail \|\| ''\); wireBar\(\); wireForms\(\); \}/, 'a screen with no table too (what a screen draws under its list, Part 152, and the buttons of a group it is a service of, Part 256)');
  const draw = /function drawView_\(\)\{[\s\S]*?\n\}\n/.exec(app);
  assert.ok(draw && !/wireForms/.test(draw[0]), 'drawView_ does not wire a second time (paint already did)');
  assert.match(draw[0], /if \(S\.cols && S\.cols\.length\) paint\(\); else paintHeadOnly\(\);\s*\n\s*if \(window\.bpWire_\) bpWire_\(\);[^\n]*\n\s*imprestOpenDeepLink_\(\);/, 'and keeps the two once-only hooks after the paint');
  // wireForms must stay safe to run on every keystroke: handlers are ASSIGNED (a second run replaces, never doubles),
  // nothing is added with addEventListener, no timer is started and nothing is focused by the wiring itself.
  const wf = /function wireForms\(\)\{[\s\S]*?\n\}\n\n\/\* -{10,}/.exec(app);
  assert.ok(wf, 'wireForms is where it was');
  assert.ok(!/addEventListener\(/.test(wf[0]), 'no addEventListener inside wireForms: a second run would double a listener');
  assert.ok(!/setInterval\(|setTimeout\(/.test(wf[0]), 'no timer started by the wiring');
  assert.ok(!/^\s*[a-zA-Z_$.()'"\[\]]+\.focus\(\);/m.test(wf[0].replace(/onclick = function\(\)\{[\s\S]*?\};/g, '')), 'nothing focused by the wiring itself (only inside a handler)');
  assert.ok(/Calling it again is free: a box already masked is left alone/.test(wf[0]), 'hopeSecrets is the one call that is not an assignment, and it says it is safe to repeat');
});

/* THE SECOND READER OF #775 (Part 131): seven things it reproduced on the real page, each held here by its shape; what the
   page DOES is run by tools/browser-checks/portal-legal-week.mjs (section 11). */
test('the Legal week card and list after the second reader: a way home that works from the keyboard and reads in the dark, a floor for a scope with no notice, a list that never paints over a later choice, focus kept, a failed step that keeps its bar', () => {
  const app = appSrc();
  const card = /function lgWeekCard_\(lg\)\{[\s\S]*?\n\}\n/.exec(app)[0];
  assert.match(card, /<button type="button" class="lgwkhome" onclick="return lgWeekStep_\(0, event\)" onkeydown="event\.stopPropagation\(\)">Rudi wiki hii \/ Back to this week<\/button>/, 'the way home is a button: Enter and Space go home, and never reach the card (which would open the list)');
  assert.ok(!/<a href="#" onclick="return lgWeekStep_\(0, event\)"/.test(card), 'and no longer a bare link');
  assert.match(app, /\.lgwkhome\{background:none;border:0;padding:0;margin:0;font:inherit;color:var\(--b700\)/, 'coloured by the theme');
  assert.match(app, /body\.dark \.lgwkhome\{color:var\(--b300\)\}/, 'and readable on the lit card in the dark theme');
  const dr = /function legalRecoveriesDrawer_\(period, weekOf, focusArrow, kind\)\{[\s\S]*?\n\}\n/.exec(app)[0];
  assert.match(dr, /var my = \+\+LGW_\.listSeq, wantKey = weekOf \|\| '';/, 'every list asked for has a ticket');
  assert.match(dr, /var stale = function\(\)\{ return my !== LGW_\.listSeq \|\| \(week && LGW_\.want !== wantKey\) \|\| \$\('#drawerBg'\)\.style\.display === 'none'; \};/, 'an answer is stale when a later list was asked for, the card was moved elsewhere, or the list was closed');
  assert.ok(/\.then\(function\(d\)\{\n    if \(stale\(\)\) return;/.test(dr) && /\.catch\(function\(e\)\{\n    if \(stale\(\)\) return;/.test(dr), 'and a stale answer, good or bad, paints nothing: it never re-opens a closed list nor paints over a later choice');
  assert.match(dr, /if \(focusArrow\) \{ var fa = document\.querySelector\('#drawer \[data-lgwd="' \+ focusArrow \+ '"\]'\); if \(fa && !fa\.disabled\) fa\.focus\(\);/, 'the arrow pressed in the list keeps the focus across the redraw');
  assert.match(dr, /var bar_ = week && LGW_\.lastList \? lgWeekBar_\(LGW_\.lastList, ph\) : '';/, 'a failed step keeps the last good list\'s week bar');
  assert.match(app, /function lgWeekKept_\(\)\{/, 'a quiet refresh of a remembered screen keeps the week the reader chose');
  const core = readFileSync(new URL('../api/_lib/portal-core.js', import.meta.url), 'utf8');
  assert.match(core, /since: legalSince_\(notices\) \|\| thisWeek \};/, 'a scope with no notice has this week as its floor: the backward arrow is off, never endless');
});

/* "add 'Legal Officer' name between s/n and customer name in the legal weekly recovery customer list table" (the
   owner, 23 Nov 2026). The on-screen table draws S/N itself (tableSimple), so the lawyer is the first column of the
   list and the customer the second, in the Excel / JPG / CSV too (the board's cols are what they export), and the
   list's search box finds a lawyer's name. */
test('the list behind the Legal recovery cards names the lawyer first, before the customer, and its search finds them', () => {
  const app = appSrc();
  const dr = /function legalRecoveriesDrawer_\(period, weekOf, focusArrow, kind\)\{[\s\S]*?\n\}\n/.exec(app);
  assert.ok(dr, 'the drawer is where it was');
  assert.match(dr[0], /var cols = \[col\('officer', 'Afisa wa sheria \/ Legal officer'\), col\('full_name', 'Mteja \/ Customer'\), col\('ref', 'REF#'\)/, 'Legal officer, then Customer, then REF#');
  assert.match(dr[0], /return \[r\.officer, r\.full_name, r\.ref, r\.team, r\.contact, r\.notice_id\]\.some\(/, 'the search box reads the lawyer too');
  assert.match(app, /<th class="sn">S\/N<\/th>'\+cols\.map\(/, 'S/N is drawn by the table itself, ahead of the first column');
});

/* "i need expected defaulters report to have the weekly forward and backward buttons there
   too" / "add weekly recovered 3 cards (GMO, Manager, Bike) so that weeks shift shows weekly
   recovery total on the cards" -- and since then "Exp.Def Report should be daily . . put a
   weekly and monthly on buttons in front of calendar date picker there": the Exp.Def Report
   carries its own period bar (three pills, the date, the arrows), asks the server for the
   chosen period and pick only, and shows the period's
   recovered total per recycling category. */
test('the Exp.Def Report carries the period bar with its arrows and the three recovered cards, and no email-the-weekly-report button', () => {
  const app = appSrc();
  const view = app.slice(app.indexOf('VIEWS.expdfrep = function'), app.indexOf('VIEWS.defexp = function'));
  assert.ok(/srv\('expdfReport', \{ period: period, weekOf: S\.args\.weekOf \|\| '' \}\)/.test(view), 'the chosen period and pick go to the server, nothing else');
  assert.ok(/HEAD = xdBar_\(d\)/.test(view), 'the report\'s own period bar, with nothing added to it');
  const words = app.slice(app.indexOf('var XD_WORDS = '), app.indexOf('function xdSpan_('));
  assert.ok(/pill: 'Leo \/ Daily'/.test(words) && /pill: 'Wiki \/ Weekly'/.test(words) && /pill: 'Mwezi \/ Monthly'/.test(words), 'the three pills');
  // "Remove the Tuma weekly report kwa admin button at expected defaulters": the bar is the period pills, the date and the arrows only.
  assert.ok(!/mailWeekly|Tuma wiki kwa admin|emailWeeklyExpdf/.test(app), 'the email-the-weekly-report button and its handler are gone from the page');
  // "The weekly expected def report ain't summing right by officer": the week is its days added, and the screen says so and names the days.
  assert.ok(/week:  \{[^}]*base: 'jumla ya siku \/ the sum of the days'/.test(words), 'the week\'s baseline wording is the sum of the days, not Monday\'s deck');
  assert.ok(!/Monday’s deck/.test(words), 'no Monday baseline left in the period words');
  assert.ok(/\+ xdDaysNote_\(d\)/.test(view), 'the note naming the days added sits under the cards');
  const note = app.slice(app.indexOf('function xdDaysNote_(d){'), app.indexOf('function xdBar_(d, extra){'));
  assert.ok(/d\.period !== 'week'/.test(note) && /Days added/.test(note) && /Not filed \(nothing added\)/.test(note), 'a week names the days added and the days not filed');
  // "Show recovery by day in the weekly tab. We need proof": a column per day before Recovered, on the three boards, their total rows, and the card.
  const dayCols = app.slice(app.indexOf('function xdDayCols_(d){'), app.indexOf('function xdDaysNote_(d){'));
  assert.ok(/d\.period !== 'week'/.test(dayCols) && /key: 'd_' \+ dt/.test(dayCols) && /get: function\(r\)\{ return x\.measured \? \(\(\(r\.byDay/.test(dayCols), 'a column per day, read from the officer\'s byDay, blank where the day was not filed');
  assert.ok(/\.concat\(xdDayCols_\(d\)\)\.concat\(\[\s*\{key:'recovered'/.test(view), 'the three boards carry the days just before Recovered');
  assert.ok(/xdDayTotals_\(d, sec\.totals, \{opm:/.test(view), 'and on each board\'s total row');
  const dayTot = app.slice(app.indexOf('function xdDayTotals_('), app.indexOf('function xdDaysNote_(d){'));
  assert.ok(/row\.byDay = \(totals \|\| \{\}\)\.byDay/.test(dayTot), 'a total row carries byDay, because the day columns\' getter reads r.byDay (keys like d_<date> read as 0 across the whole row)');
  const lead = app.slice(app.indexOf('function xdLeader_(el){'), app.indexOf('function xdLeaderList_(rows){'));
  assert.ok(/\.concat\(xdDayCols_\(d\)\)/.test(lead) && /xdDayTotals_\(d, t, \{full_name:/.test(lead), 'the leader\'s card carries them too, and its Excel exports them');
  // "For the weekly tab only ... after opening officer card have day tabs within, as the expected days tabs": Week | Mon 20 | ... inside the card.
  assert.ok(/XD_CARD_ = \{ d: d, weekBody: html, weekBoard: BOARDS\.xd_leader, tab: 'week', role: role, leader: leader \};/.test(lead) && /xdTabs_\(d, 'week'\) \+ '<div id="xdCardBody">'/.test(lead), 'the card opens on the Week with the day tabs above one body');
  const tabs = app.slice(app.indexOf('function xdTabs_(d, tab){'), app.indexOf('function xdDayBody_(d, x){'));
  assert.ok(/!d\.dayTabs \|\| !d\.dayTabs\.length\) return ''/.test(tabs), 'a day or a month card has no tabs');
  assert.ok(/data-xdtab="week"/.test(tabs) && /d\.dayTabs\.map\(function\(x\)/.test(tabs) && /haikupakiwa \/ not filed/.test(tabs), 'Week first, then a tab per day (Sunday included), the unfiled ones marked');
  assert.ok(!/xdShowDay_/.test(app), 'Sunday is an ordinary day of the rotation now -- no special-case filter hides its tab or column');
  assert.ok(/body\.innerHTML = day\.html; BOARDS\.xd_leader = day\.board;/.test(tabs) && /body\.innerHTML = c\.weekBody; BOARDS\.xd_leader = c\.weekBoard;/.test(tabs), 'a tab swaps the body and the Excel table, and asks the server for nothing');
  assert.ok(!/srv\(/.test(tabs.slice(tabs.indexOf('function xdLeaderTab_'), tabs.indexOf('function xdDayBody_'))) , 'switching tabs makes no request');
  const dayBody = app.slice(app.indexOf('function xdDayBody_(d, x){'), app.indexOf('/* THE PERSON LIST FOLLOWS THE OTHER FILTERS'));
  assert.ok(/if \(!x\.measured\)/.test(dayBody) && /not filed/.test(dayBody), 'a day nobody filed says so');
  assert.ok(/daily card for/.test(dayBody) && /Work done on another day counts in the Week tab/.test(dayBody), 'the tab says it is the daily card and where the rest of the work is');
  assert.ok(/col\('status','Status'\)/.test(dayBody) && /Recovered/.test(dayBody) && /Maoni ya siku \/ Comments of the day/.test(dayBody), 'the day\'s customers, their status, calls, comments and recovery');
  // "We can swap the forward and backward weeks in the cards": the weekly card steps a week at a time, without closing, keeping the weekday it was on.
  const stepSrc = app.slice(app.indexOf('function xdLeader_(el){'), app.indexOf('function xdTabs_(d, tab){'));
  assert.ok(/d\.period === 'week' \? xdWeekStep_\(d\)/.test(stepSrc), 'only a weekly card carries the arrows');
  assert.ok(/xdLeaderStep_\(-1\)/.test(stepSrc) && /xdLeaderStep_\(1\)/.test(stepSrc) && /xdLeaderStep_\(0\)/.test(stepSrc) && /Back to this week/.test(stepSrc), 'back, forward, and back to this week');
  assert.ok(/xdLeaderOpen_\(c\.role, c\.leader, key\(mon\), want\)/.test(stepSrc) && /srv\('expdfLeader', \{ role: role, leader: leader, period: S\.args\.period \|\| 'day', weekOf: weekOf \|\| '' \}\)/.test(stepSrc),
    'a step is the same one read as opening the card, for the week asked by its Monday');
  assert.ok(/if \(seq !== XD_SEQ_\) return;/.test(stepSrc), 'a slow answer to an older tap never paints over the newest card');
  assert.ok(/xdLeaderTab_\(wantDay\)/.test(stepSrc), 'the weekday you were on is kept when the week changes');
  // Sunday is an ordinary day now (xdShowDay_'s Sunday-only-if-measured suppression is gone,
  // checked above): an unfiled Sunday still gets its column and its tab, same as Mon-Sat.
  assert.ok(/d\.days\.map\(function\(x\)/.test(dayCols), 'the day columns are never filtered -- an unfiled Sunday keeps its column');
  assert.ok(/d\.dayTabs\.map\(function\(x\)/.test(tabs), 'the day tabs are never filtered -- an unfiled Sunday keeps its tab');
  assert.ok(/Marejesho kwa siku \/ Recovered by day/.test(note) && /equals the week/.test(note), 'a by-day line under the cards says the days equal the week');
  assert.ok(/kpi\('Wateja \/ Customers', money\(t\.customers\), xdSpan_\(d\)\)/.test(view), 'the customers card names the period');
  assert.ok(/\['GMO','MANAGER','BIKE'\]\.map\(function\(role\)/.test(view) && /kpi\(w\.rec \+ ' · ' \+ role/.test(view)
    && /money\(s\.recovered \|\| 0\)/.test(view) && /'xdRec_' \+ role/.test(view), 'one recovered card per recycling category, the period\'s total');
});

/* PMO DEDUCTION -- "i also want to build the pmo deduction pannel shift from google sheets into
   the pmo portal" / "Am not yet seeing 'pmo deduction' nav under abnormal in the left pannel".
   The nav item sits directly under Abnormal Payments; the tab carries the form, HR's column and
   the report; the upload page takes the Google Sheets register once. */
test('the PMO Deduction tab sits under Abnormal Payments, with its form, HR column, report and register upload', () => {
  const app = appSrc();
  const nav = app.slice(app.indexOf("{ id:'abnormal',"), app.indexOf("{ id:'legal',"));
  // Its NAV entry still sits under Abnormal Payments in the list; drawn, it is HOPE Management's (div:'mgmt', MGMT_ORDER).
  assert.ok(/\{ id:'deduct',\s+div:'mgmt', label:'Makato ya PMO \/ PMO Deduction'/.test(nav), 'directly under Abnormal Payments in NAV, flagged for HOPE Management');
  assert.ok(/VIEWS\.deduct = function\(\)/.test(app) && /srv\('deductions', \{from:from, to:to\}\)/.test(app), 'the tab reads a date window');
  assert.ok(/deductions:1/.test(app), 'cached like the other reads');
  const view = page('deduct');
  assert.ok(/label: 'Kesi \/ Cases'/.test(view) && /label: 'Cha kulipiwa mteja \/ To pay'/.test(view) && /label: 'Salio \/ Remaining'/.test(view), 'the sheet\'s report cards');
  /* THE CARDS ARE THE LIST'S FILTERS -- "the salio remaining card should be clickable to open its list, all cards exactly - add
     all card neccesary": every card is a pill (data-arg="show"), lit when chosen; Taken, Awaiting HR, Outstanding-before and
     Reporters are the added ones; the list follows the dates and opens newest first, without the report button. */
  assert.ok(/function dedCard_\(key, on, label, value, sub, cls\)/.test(view) && /data-arg="show" data-val="' \+ key \+ '" role="button" tabindex="0"/.test(view), 'a card is a pill of the bar');
  // THE REPORTERS CARD IS GONE (Part 152): it swapped the cases list for the earners' list, which is now under the list, always.
  for (const k of ['all', 'taken', 'topay', 'proposed', 'deducted', 'remaining', 'nohr', 'prev']) assert.ok(new RegExp("card\\('" + k + "', ").test(view), 'card ' + k);
  assert.ok(!/card\('reporters'/.test(view) && !/reporters:\s*\{ label/.test(view) && !/show === 'reporters'/.test(view), 'no Walioripoti card, no list it opens');
  assert.ok(/S\.rows = rows\.filter\(DED_SHOW_\[show\]\.keep\);/.test(view) && /show === 'prev'/.test(view), 'each card opens its own list');
  /* "At Makato ya PMO / PMO Deduction Orodha / List, remove branch column" (the owner, 24 Nov 2026; Part 143): the list goes from
     Team straight to the customer, and no column of any of the tab's three lists is the branch. */
  assert.ok(view.includes("col('dept','Dept'),") && view.includes("col('team','Team'), col('customer','Mteja / Customer'), col('ref','REF NO'),"), 'Dept, Team, then the customer');
  assert.doesNotMatch(view, /col\('branch'/, 'no Branch column on the deductions tab');
  assert.equal((view.match(/S\.cols = \[/g) || []).length, 2, 'its two lists: the cases and the balances before (the earners are a board under them)');
  assert.ok(/if \(S\.sort == null\)\{ S\.sort = 'submitted_at'; S\.asc = false; \}/.test(view), 'newest first on the tab\'s first paint');
  assert.ok(/The list follows the dates you pick, newest first/.test(view), 'said on the screen');
  assert.ok(/\.kpi\.tap\{cursor:pointer/.test(app) && /\.kpi\.tap\.on\{border-color:var\(--b500\)/.test(app), 'the tappable card style, lit when chosen');
  assert.ok(/id="newDeduction"/.test(view) && /id="dedReport"/.test(view), 'the form and the report buttons');
  assert.ok(/function dedNew\(\)/.test(view) && /srv\('addDeduction'/.test(view) && /id="ddAdd"/.test(view), 'one case, many staff');
  assert.ok(/function openDeduction\(r\)/.test(view) && /m\.canHr/.test(view) && /srv\('hrDeduction'/.test(view), 'HR\'s column on a tapped row, only for HR');
  assert.ok(/function dedReport\(\)/.test(view) && /Reporter earnings/.test(view) && /Balances outstanding before/.test(view), 'the three-section report');
  assert.ok(/d\.on === false \? '<div class="note">⚠ ' \+ esc\(d\.note/.test(view), 'a database without RUN-ME-043 says so');
  assert.ok(/getElementById\('newDeduction'\)/.test(app) && /getElementById\('dedReport'\)/.test(app), 'wired with the tab');
  const up = readFileSync(join(PUBLIC, 'upload.html'), 'utf8');
  assert.ok(/<option value="pmo-deductions">/.test(up) && /'pmo-deductions': \[\]/.test(up) && /'pmo-deductions':1/.test(up) && /'pmo-deductions': 'register'/.test(up), 'the register upload kind');
  assert.ok(/type === 'pmo-deductions'\)\s+return find\(\/deduct\/, \/portfolio\/, \/\^sheet1\$\/\)/.test(up), 'the workbook\'s Sheet1 is the register');
});

/* "a demand notice cant be generated for an expected/defaulter not from 2 DC and above". The
   New-notice drawer says the DC, and draws the Issue button only when the server's preview
   says the customer is at the rule; the pick list carries the DC on every line. */
test('the New-notice drawer withholds Issue below the DC rule and says why', () => {
  const app = appSrc();
  // The Legal module's own drawer: the slice used to run from lgIssue to the end of EVERY module (lgPrint no longer exists), so another module's text could satisfy a pin.
  const lgSrc = page('legal'); const fn = lgSrc.slice(lgSrc.indexOf('function lgIssue()'));
  assert.ok(lgSrc.indexOf('function lgIssue()') > 0 && !fn.includes('function devices'), 'the slice is the Legal module and only it');
  assert.ok(/can \? '<button class="btn w" id="lgGo">/.test(fn) && /var can = e\.eligible && !openN;/.test(fn), 'the button only when eligible AND nothing stands in the way');
  assert.ok(/if \(can\) \$\('#lgGo'\)\.onclick/.test(fn), 'and its handler likewise');
  /* "Avoid duplicate demand notices - one cant create a second when the last one is not yet cleared": the
     server says which notice stands in the way (openNotice); the drawer names it, withholds the button and
     offers that notice's reprint; and one press is one request. */
  assert.ok(/var openN = e\.openNotice \|\| null/.test(fn) && /openN \? '<div class="note bad">⛔/.test(fn) && /is not cleared yet — a second cannot be issued/.test(fn), 'the notice that stands in the way is named, on the screen');
  assert.ok(/id="lgReprint">Pakua ile \/ Download that one/.test(fn) && /lgDownload\(\(openN \|\| dup\[0\]\)\.id\)/.test(fn), 'and its reprint is offered instead of a second letter');
  assert.ok(/var go = \$\('#lgGo'\); if \(go\.disabled\) return; go\.disabled = true;/.test(fn) && /go\.disabled = false; toast\(/.test(fn), 'one press is one request: the button is off until the server has answered, and back on after a refusal');
  assert.ok(/e\.eligible \? '' : '<div class="note bad">/.test(fn) && /e\.minDc/.test(fn), 'the rule and the figure, said on the screen');
  assert.ok(/DC \(marejesho yaliyokosekana \/ missed\)/.test(fn), 'the DC as a fact row');
  assert.ok(/var low = !r\.eligible;/.test(fn) && !/r\.dc < f\.minDc/.test(fn), 'the pick list marks who the SERVER says cannot be served (r.eligible), it does not decide the rule itself');
  /* "The rule of 2 installments shouldnt apply for DS 11-12 because there cant be two there": the
     server says so (dcWaived) and the drawer says why the button is there at DC 1. */
  assert.ok(/e\.dcWaived \? '<div class="note">/.test(fn) && /DS 11-12/.test(fn) && /does not apply/.test(fn), 'the drawer says why the rule is not applied at D.S 11-12');
});

/* "Recovered since notice card, in demands - add % figure infront of amount in the same
   card." The Legal tab's card reads "48% · 1,100", the percentage from the server (of what the
   letters chased), and names the owed figure underneath. */
test('the Legal tab\'s Recovery card carries the Rec % in front of the arrears drop, apart from Recovered since notice', () => {
  const app = appSrc();
  const view = page('legal').slice(0, page('legal').indexOf('function lgIssue('));
  /* "all i needed is 1. recovery to have difference of arrears at notice and current and rec%
     and 2. recovered amount since notices": two cards, two readings, never blended. */
  assert.ok(/kpi\('Urejeshaji \/ Recovery',\s*\(d\.recoveryPct != null \? pct\(d\.recoveryPct\) \+ ' · ' : ''\) \+ money\(d\.recovery\)/.test(view),
    'Recovery: the percentage first, then the arrears drop, in the one card');
  assert.ok(/arrears at notice − current/.test(view) && /d\.owed > 0 \? ' · ya \/ of TZS ' \+ money\(d\.owed\)/.test(view), 'said as at notice − current, over what was owed');
  assert.ok(/kpi\('Imerejeshwa tangu notisi \/ Recovered since notice', money\(d\.paidSince\)/.test(view), 'Recovered since notice is the payments reading');
  assert.ok(!/recoveredSince|recovered_since/.test(view), 'the blended figure is gone from the tab');
  assert.ok(/key:'rec_pct', label:'Rec %', kind:'pct', from:\['arrears_down','arrears_at_notice'\]/.test(view), 'and each row carries its own Rec %');
});

test('the dashboard carries a legal recovery card on top and today/week boards by legal officer', () => {
  const app = appSrc();
  const view = app.slice(app.indexOf('VIEWS.dashboard = function'), app.indexOf('DASH_LOAD_BOARDS_ = function'));
  assert.ok(/'<!--lgw-->' \+ lgWeekCard_\(\(typeof lgWeekKept_ === 'function' && lgWeekKept_\(\)\) \|\| d\.legal\) \+ '<!--\/lgw-->'/.test(view), 'the card is drawn by the Legal tab\'s own builder, inside the markers that keep HEAD in step (Part 134)');
  assert.ok(/lgWeekReset_\(\);/.test(view), 'and the arrows start afresh with the screen');
  assert.ok(!/kpi\('Legal recovery'/.test(view), 'the old one-figure card is gone');
  // The card's words live in the one builder now (Part 134): pct() rounds the figure as sent (36.2 -> "36%"); pct(lg.pct / 100)
  // was printing "(0%)"; a database without the ledger says so on the card; it is fed by dashboardFull, not by the boards wave.
  const builder = /function lgWeekCard_\(lg\)\{[\s\S]*?\n\}\n/.exec(app)[0];
  assert.ok(/wkPct = gt \? gt\.pct : lg\.pct/.test(builder) && /pct\(wkPct\)/.test(builder) && !/pct\(wkPct \/ 100\)/.test(builder) && !/pct\(lg\.pct \/ 100\)/.test(builder), 'the week\'s share is not divided by a hundred first');
  assert.ok(/off \? esc\(lg\.note \|\| 'db\/RUN-ME-041 haijaendeshwa \/ not run yet'\)/.test(builder), 'a database without the ledger says so on the card');
  assert.ok(/\|\| d\.legal\)/.test(view), 'fed by dashboardFull, not by the boards wave');
  assert.ok(view.indexOf("kpi('Abnormal payments'") < view.indexOf("'<!--lgw-->'"), 'on the headline row, after the abnormal payments card');
  const boards = app.slice(app.indexOf('DASH_LOAD_BOARDS_ = function'), app.indexOf('creditRecoveryBoard(creditRec'));
  assert.ok(/board\('bLegalT','Legal recovery — today'/.test(boards) && /board\('bLegalW','Legal recovery — this week'/.test(boards), 'two boards, today and the week');
  assert.ok(boards.indexOf("board('bRecW'") < boards.indexOf("board('bLegalT'"), 'after the recovery boards');
  assert.ok(/key:'tPct'[^}]*from:\['tRecovered','owed'\]/.test(boards) && /key:'pct'[^}]*from:\['recovered','owed'\]/.test(boards), 'JUMLA percentages from the totals');
  assert.ok(/b\.legalOn === false && b\.legalNote/.test(boards), 'and the missing ledger is said above them');
});

/* THE WEEK'S LEGAL REPORT -- "Add a button [Report] before the 3 Excel JPG CSV which exports the
   whole week report with Legal, Team, Customer etc columns". The week board's own button, drawn
   before the three, fetching the customer rows on the tap and writing them through the one
   Excel writer every board uses. */
test('the legal week board carries a Report button before Excel that exports the customer rows behind the sums', () => {
  const app = appSrc();
  const boards = app.slice(app.indexOf('DASH_LOAD_BOARDS_ = function'), app.indexOf('creditRecoveryBoard(creditRec'));
  assert.ok(/board\('bLegalW','Legal recovery — this week'[\s\S]*?\{ buttons: '<button class="btn sm ghost" id="legalWeekReport"/.test(boards), 'the week board\'s own button');
  assert.ok(!/board\('bLegalT'[\s\S]*?id="legalWeekReport"[\s\S]*?board\('bLegalW'/.test(boards), 'not on the today board');
  const fn = app.slice(app.indexOf('function board(id, title, sub, rows, cols, totalRow, opts)'), app.indexOf('function boardPair('));
  assert.ok(fn.indexOf("((opts && opts.buttons) || '')") > 0 && fn.indexOf("((opts && opts.buttons) || '')") < fn.indexOf('data-xls="\'+id+\'">Excel'), 'drawn before Excel / JPG / CSV');
  const wire = app.slice(app.indexOf('DASH_LOAD_BOARDS_ = function'), app.indexOf('HEAD += \'<div id="boards">'));
  assert.ok(/lwr\.onclick = function\(e\)\{ e\.stopPropagation\(\); legalWeekReport_\(lwr\); \}/.test(wire), 'wired when the boards land');
  const cols = app.slice(app.indexOf('var LEGAL_REPORT_COLS'), app.indexOf('function legalWeekReport_('));
  for (const k of ['officer', 'team', 'full_name', 'ref', 'contact', 'notice_id', 'notice_date', 'owed', 'paid_today', 'paid', 'payments', 'days']) {
    assert.ok(new RegExp("col\\('" + k + "'").test(cols), k + ' is a column of the report');
  }
  assert.ok(/key:'pct', label:'Rec %', kind:'pct'/.test(cols));
  const rep = app.slice(app.indexOf('function legalWeekReport_('), app.indexOf('function loading()'));
  assert.ok(/srv\('legalWeekReport', \{ weekOf: S\.args\.weekOf \|\| '' \}\)/.test(rep), 'fetched on the tap, for the chosen week');
  assert.ok(/exportBoard\(id, 'xls'\)/.test(rep), 'written by the board Excel writer');
  assert.ok(/r\.on === false && r\.note/.test(rep), 'a database without the ledger is told on the screen');
});

/* THE CREDIT ANALYSTS' TARGET PER TEAM HELD -- "they are judged by no of teams they have so if
   its 25,000,000 week target and has 5 teams then its 125m": the boards and the deck's slide
   carry the teams and the target the sales % divides by. */
test('the credit analysts boards and slide show the teams held and the target the sales % divides by', () => {
  const app = appSrc();
  const boards = app.slice(app.indexOf("boardPair('bCrdT'"), app.indexOf("board('bCS'"));
  assert.ok(/col\('analyst','Analyst'\), col\('teams','Teams','num'\), col\('apps','Apps','num'\), col\('amount','Amt','money'\), col\('target','Target','money'\),/.test(boards), 'Teams and Target before the percentages');
  assert.ok(/\['teams','apps','amount','target'\]\)/.test(boards), 'and both are totalled');
  assert.ok(/target = weekly target × teams/.test(boards), 'the caption says what the percentage divides by');
  const pres = page('present');
  const at = pres.indexOf("slides.push({ id:'credit'");
  const slide = pres.slice(at, pres.indexOf('slides.push(coltrend)', at));
  assert.ok(/col\('teams','Teams','num'\)/.test(slide) && /col\('target','Target','money'\)/.test(slide), 'the deck\'s credit slide carries them too');
});

/* THE ORODHA'S RED NAMES FOLLOW THE MONTH -- "Orodha / List at dashboard conditional formatting
   red rows should be on the teams with less than monthly average - only. is it so?" It was
   not: the name rule took the first average column (T.Avg). The two name columns now name
   M.Avg as their line, and colourCtx_ honours a column's own avgKey over the default order. */
test('the dashboard Orodha paints a team name red on the month\'s average, not today\'s', () => {
  const app = appSrc();
  const view = app.slice(app.indexOf('VIEWS.dashboard = function'), app.indexOf('/* =====================================================================================\n   THE MONTH REPORT'));
  assert.ok(/var byMonth = function\(c\)\{ c\.avgKey = 'mAvg'; return c; \};/.test(view), 'the line is M.Avg');
  assert.ok(/byMonth\(ttl\(col\('opm','OPM'\)/.test(view) && /byMonth\(col\('team','Team'\)\)/.test(view), 'on both name cells, the OPM and the team');
  assert.ok(/pc\('mAvg','M\.Avg'/.test(view), 'and M.Avg is on the table to be read');
  const ctx = app.slice(app.indexOf('function colourCtx_'), app.indexOf('function pctClass_'));
  assert.ok(/var named = \(cols \|\| \[\]\)\.filter\(function\(c\)\{ return c\.avgKey; \}\)\[0\];/.test(ctx), 'a column\'s own avgKey wins over the default order');
});

/* SALARY ADVANCE -- "We need to shift that into the app too". Four navs after PMO Deduction,
   each its own tick; the FIELD OFFICER row on Roles & access is marked as the team codes'
   row; the upload page takes the workbook's two tabs. */
test('the salary-advance navs, screens, F.O row and uploads are wired', () => {
  const app = appSrc();
  const nav = app.slice(app.indexOf("{ id:'deduct',"), app.indexOf("{ id:'legal',"));
  for (const id of ['advreq', 'advappr', 'advrep', 'advstaff']) assert.ok(new RegExp("\\{ id:'" + id + "',").test(nav), id + ' sits after PMO Deduction');
  assert.ok(/advStaff:1, advRequestPage:1, advQueue:1, advReport:1/.test(app), 'cached like the other reads');
  const view = page('advance');
  // WHO IS ASKING is drawn by the helper module the two request screens share (mod/ask.js, handbook Part 332: "never to find (pick your name) such in request", the owner,
  // 26 Dec 2026): nothing is asked of a person the server recognises, a person it cannot recognise is told how to be and is sent no list, and a list of names is drawn
  // only for the three kinds of sign-in that still choose one (an admin, customer service's shared code, a book that has no Staff ID column yet).
  const ask = page('ask');
  assert.ok(/modLoad_\('ask'\)\.then\(function\(\)\{ return srv\('advRequestPage', \{ staffId: staffId, staffName: staffName, dev: hcDevice_\(\) \}\); \}\)/.test(view) && /askWho_\(d, c, \{/.test(view) && /id="advSubmit"/.test(view) && /srv\('advRequest'/.test(view), 'the ask: the shared block is fetched first, then the page; who is asking is drawn by it; submit');
  assert.ok(/if \(d\.mine\) return '';/.test(ask) && /if \(!d\.pick\) \{/.test(ask) && /data-arg="' \+ \(byName \? 'staffName' : 'staffId'\) \+ '"/.test(ask), 'no picker for a proved person or for one told how to be recognised; the picker (by ID, or by name for customer service) only for a sign-in that still chooses a name');
  assert.equal(/data-arg="[^"]*staff(Id|Name)/.test(view) || /data-arg="[^"]*staff(Id|Name)/.test(page('leave')), false, 'neither request screen draws a list of names of its own');
  // Customer service: one shared code, the names off the call-agents roster, picked by name.
  assert.ok(/var byName = !!d\.csAgents/.test(ask) && /not on HR registry/.test(ask) && /staffId: c\.id \|\| '', staffName: c\.name/.test(view), 'a roster name with no registry row still asks, by name');
  // The switch from Calls carries the sign-in across: the code typed at registration is kept,
  // and a handset registered before that asks for its code on the press.
  const call = readFileSync(join(PUBLIC, 'call.html'), 'utf8');
  assert.ok(/localStorage\.setItem\('hopeCode', regRole === 'officer' \? pass : code\)/.test(call), 'registration keeps the code where the portal signs in from');
  assert.ok(/\$\('#swapBtn'\)\.onclick = function\(ev\)/.test(call) && /srv\('api_portalCode', DEV\)/.test(call) && /location\.href = '\/dashboard'/.test(call), 'the switch asks for the code it registered with, then goes');
  assert.ok(/monthTaken/.test(view) && /One request per month; the approver sees it/.test(view), 'the month rule is said on the form -- the date alone, the rest is the approver\'s');
  /* THE APPROVAL DESK IS IN THE APP'S OWN PATTERN -- "the advance approvals user interface is not aligning to our app standard yet":
     KPI cards, pills, the standard table with the standard ticks (S.pickKey), a drawer for one request, bulk buttons on the bar. */
  const desk = view.slice(view.indexOf('VIEWS.advappr'), view.indexOf('VIEWS.advrep'));
  assert.ok(/VIEWS\.advappr = function/.test(desk) && /srv\('advQueue'/.test(desk) && /S\.pickKey = 'id'/.test(desk) && /ONROW = function\(r\)\{ advDecideDrawer_\(r, true\); \}/.test(desk), 'the desk: standard table, ticks, a drawer per request');
  assert.ok(/id="advApproveMany"/.test(desk) && /id="advRejectMany"/.test(desk) && /srv\('advDecide', \{ updates: ids\.map/.test(desk) && /kind:'chip'/.test(desk), 'the bulk buttons, and chips for age and route');
  assert.ok(!/<input type="checkbox" class="advChk"|class="advSel"|class="advCom"/.test(desk), 'no hand-built table with a select and a box on every row');
  assert.ok(/A reason is needed to disapprove/.test(desk) && /d\.unrouted/.test(desk) && /u\.why/.test(desk), 'a reason to disapprove; the unrouted are named with why');
  assert.ok(/VIEWS\.advrep = function/.test(view) && /srv\('advReport'/.test(view) && /col\('account','Akaunti \/ Account'\)/.test(view) && /board\('advRepZones'/.test(view), 'the report with the accounts, by zone');
  assert.ok(/VIEWS\.advstaff = function/.test(view) && /srv\('advStaff'/.test(view) && /id="newAdvStaff"/.test(view) && /function advStaffForm\(x\)/.test(view) && /srv\('advStaffSave'/.test(view) && /srv\('advStaffStatus'/.test(view), 'HR\'s registry, form and switch');
  assert.ok(/\$\('#asNida'\)\.oninput/.test(view) && /dg\.slice\(0,4\)/.test(view), 'the birth date follows the NIDA number as it is typed');
  assert.ok(/d\.on === false \? '<div class="note">⚠ ' \+ esc\(d\.note/.test(view), 'a database without RUN-ME-044 says so');
  assert.ok(/getElementById\('advSubmit'\)/.test(app) && /getElementById\('newAdvStaff'\)/.test(app), 'wired with the tabs');
  assert.ok(/r\.teamCodes \? ' <span class="chip mut">F\.O · misimbo ya timu \/ team codes<\/span>'/.test(app), 'Roles & access marks the team codes\' row');
  const up = readFileSync(join(PUBLIC, 'upload.html'), 'utf8');
  assert.ok(/<option value="staff-registry">/.test(up) && /<option value="advance-requests">/.test(up), 'the two upload kinds');
  assert.ok(/'staff-registry': \[\], 'advance-requests': \[\]/.test(up) && /'staff-registry':1, 'advance-requests':1/.test(up) && /'staff-registry': 'register', 'advance-requests': 'register'/.test(up));
  assert.ok(/type === 'staff-registry'\)\s+return find\(\/\^database\$\/, \/staff\/, \/registry\/\)/.test(up) && /type === 'advance-requests'\)\s+return find\(\/\^advance requests\?\$\/, \/advance\//.test(up), 'the workbook\'s own tab names');
});

/* WHAT A SECOND UPLOAD DOES, SAID FROM THE KEY. "Uploading the same file twice would store it
   twice" stayed on the page and in the result after the registers were keyed; it sent people
   to Replace all -- which takes the whole date -- for a correction append already makes. The
   page's hint per kind now matches what the server does: the demand-notice register is replaced
   by REF NO or Kumb.Na., the Google Sheets registers are updated on their own facts, the
   payment books keep the copy already in, and only the un-keyed registers still append. */
/* "i do not upload disbursment sheet, remove it in uploads. i only upload approved/
   proceseessed, use it everywhere necesary for loan approvals and disb dates". */
test('the loan-stage picker no longer offers Pending Disbursement or Disbursed Loans', () => {
  const up = readFileSync(join(PUBLIC, 'upload.html'), 'utf8');
  assert.ok(!/Pending Disbursement/.test(up) && !/Disbursed Loans/.test(up), 'the two removed options are still on the page');
  assert.ok(!/value="pending_disb"/.test(up) && !/value="disbursed"/.test(up), 'the two removed stage values are still selectable');
  for (const opt of ['Unassigned Applications', 'Assigned Applications', 'Unassessed Applications',
    'Assessed Applications', 'Pending Approval', 'Approved (Processed)']) {
    assert.ok(up.includes(opt), opt + ' -- a genuinely used stage went missing too');
  }
});

/* A CSV IS READ AS THE TEXT IT IS (handbook Part 89). "just study the dates if the position of month
   starts then day or vice versa ... pass through how you cumpute uploaded dates" -- the owner, 16 Nov
   2026. Left to itself the browser's spreadsheet reader turned every CSV cell that looks like a date into
   a real date by JavaScript's rule (month first) and every cell that looks like a number into a number:
   in a day-first CSV `9/7/2026` became the seventh of September while `16/11/2026` stayed text, `3/6` in
   D.S became the sixth of March 2001, an account lost its leading zero. This is the source-level pin;
   the real reader is exercised in a browser by tools/browser-checks/upload-csv-dates.mjs. */
test('the Upload page reads a CSV as text, so the server alone decides which way round its dates go', () => {
  const up = readFileSync(join(PUBLIC, 'upload.html'), 'utf8');
  const read = up.match(/function readWorkbook\(file\)\{[\s\S]*?\n\}/);
  assert.ok(read, 'readWorkbook moved -- update the extractor');
  assert.ok(/XLSX\.read\(new Uint8Array\(buf\), \{ type: 'array', cellDates: true, raw: \/\\\.csv\$\/i\.test\(/.test(read[0]),
    'a CSV is read raw: its cells go to the server as the text the file holds');
  assert.ok(/cellDates: true/.test(read[0]), 'an Excel file still reads its date cells as dates (they go as ISO)');
  assert.equal([...up.matchAll(/XLSX\.read\(/g)].length, 1, 'a second spreadsheet read appeared on the page: it needs the same treatment');
});

test('the upload page says what a re-upload does per kind, from the key the server writes on', () => {
  const up = readFileSync(join(PUBLIC, 'upload.html'), 'utf8');
  const map = up.match(/var TYPE_BEHAVIOUR = \{([\s\S]*?)\};/);
  assert.ok(map, 'TYPE_BEHAVIOUR moved -- update the extractor');
  const kinds = Object.fromEntries([...map[1].matchAll(/'([\w-]+)': '(\w+)'/g)].map(m => [m[1], m[2]]));
  assert.equal(kinds['demand-notices'], 'notices');
  for (const k of ['pmo-deductions', 'staff-registry', 'advance-requests']) assert.equal(kinds[k], 'register', k);
  for (const k of ['received', 'abnormal']) assert.equal(kinds[k], 'payments', k);
  for (const k of ['complaints', 'restructures']) assert.equal(kinds[k], 'append', k + ' has no key and genuinely appends');
  const hints = up.match(/var BEHAVIOUR = \{([\s\S]*?)\n\};/);
  assert.ok(hints);
  for (const key of ['register', 'notices', 'payments']) assert.ok(new RegExp('^  ' + key + ':', 'm').test(hints[1]), 'a hint for ' + key);
  assert.ok(/REF NO or Kumb\.Na\. is REPLACED by the file\\'s row/.test(hints[1]) && /Notices issued in the app are never touched/.test(hints[1]));
  assert.ok(!/store it twice/.test(up), 'the page no longer says any re-upload stores a file twice');
  // The self-dated reports' own hint (setMode_) says it too, and the stamped kinds' hint is read
  // per kind rather than overwritten with the generic "each upload ADDS".
  assert.ok(/A row already in is matched on its own identity and not stored twice/.test(up));
  assert.ok(/: \(BEHAVIOUR\[TYPE_BEHAVIOUR\[\$\('type'\)\.value\]\] \|\| BEHAVIOUR\.append \|\| ''\)/.test(up));
});

/* WHO APPROVES WHOSE ADVANCE -- "choose role credit choose supervisor from role credit and
   select their approver ... choose role pmo collection choose their approver as role pmo
   manager ... this also sounds neat for me to setup not you in bg". Set up on the two screens
   the admin already uses: the approver role on Roles & access, the supervisor on the code
   form; the ask says where the request goes, the desk says what it is. */
test('advance routing: Roles & access takes the approver role, the code form the supervisor, the ask and the desk say where a request goes', () => {
  const admin = page('admin'), adv = page('advance');
  // From the approver's side: the list under the advappr tick, following it live.
  assert.ok(/id="rApprovesWrap"/.test(admin) && /class="rApp"/.test(admin) && /approves: approves/.test(admin), 'the role form sends the roles this role approves');
  assert.ok(/querySelector\('\.rTab\[value="advappr"\]'\)/.test(admin) && /if \(c\.checked && apprTick\) apprTick\.checked = true;/.test(admin), 'ticking a role to approve ticks the approval tab by itself');
  assert.ok(!/style="display:none"/.test(admin.slice(admin.indexOf('id="rApprovesWrap"'), admin.indexOf('id="rApprovesWrap"') + 80)), 'the list is always open');
  assert.ok(/sasa \/ now: '\+esc\(r\.approver_role\)/.test(admin), 'a role already pointing elsewhere says so');
  // Only New role on the card since 23 Dec 2026 ("we can't bear that accident"): no Start empty, no Clear approvals, no Undo of either, in the page or its module.
  for (const src of [admin, readFileSync(join(PUBLIC, 'app.html'), 'utf-8')]) assert.ok(!/resetRoles|undoRoles|resetApprovals|undoApprovals|resetRoleTabs|wireApprovalsReset_|Clear approvals<|Start empty<\/button>/.test(src), 'the two clean slates and their undo are gone from the page');
  const head = admin.slice(admin.indexOf('<div class="card" id="rolesCard">'), admin.indexOf('<div class="note"', admin.indexOf('<div class="card" id="rolesCard">')));
  assert.deepEqual([...head.matchAll(/<button[^>]*id="([A-Za-z]+)"/g)].map(m => m[1]), ['newRole'], 'the card\'s header holds New role alone');
  // "I expected to choose gmo role not a single person user ... Not just field officer, and
  // the rest": the role's own approver, as a role, on every role's form -- and sent on save.
  assert.ok(/id="rApproverRole"/.test(admin) && /approverRole: \$\('#rApproverRole'\)\.value/.test(admin), 'the role form names its own approver as a role, and sends it');
  // One supervisor for a whole role (RUN-ME-046): on the role form, or from a code's form with one tick.
  assert.ok(/id="rSupCode"/.test(admin) && /approverCode: supSel && !supSel\.disabled \? supSel\.value : undefined/.test(admin), 'the role form names one supervisor for the whole role');
  assert.ok(/id="kSupRole"/.test(admin) && /roleSupervisor: !!\(document\.getElementById\('kSupRole'\)/.test(admin), 'the code form can write them on the role instead');
  assert.ok(/r\.approverName/.test(admin) && /msimamizi \/ supervisor: ' \+ esc\(r\.approverName\)/.test(admin), 'the roles table names the role\'s supervisor, never the code');
  // advDeskLine_ (desk.deptRoles, "supervisor of every code of: ") lives in the core now
  // (app.html), not this module: leave.js reads it too, and a tab opened before advance.js has
  // ever loaded must not come up short a helper (see the leave module tests for the same read).
  assert.ok(/desk\.deptRoles/.test(appCore()) && /supervisor of every code of: /.test(appCore()), 'the desk says which roles it supervises whole');
  const sql46 = readFileSync(join(PUBLIC, '..', 'db', 'RUN-ME-046-role-supervisor.sql'), 'utf8');
  assert.ok(sql46.includes('alter table public.roles add column if not exists approver_code text;') && sql46.split('\n').length < 100, 'RUN-ME-046, under 100 lines');
  // The request screen is the viewer's ROLE in their zone: the names, the history, the month's rule with a date alone.
  assert.ok(/S\.rows = d\.history \|\| \[\];/.test(adv) && /col\('staff_name','Jina \/ Name'\)/.test(adv), 'the history of the role in the zone, with names');
  // Since handbook Part N: a field officer the device resolves sees their OWN rows instead --
  // "for roles that login with their ID they can see their requests history too" -- never the
  // whole zone's, and it does not touch canHistory (a narrower disclosure, not a wider one).
  assert.ok(/if \(d\.mine\)\{/.test(adv) && /S\.rows = d\.myHistory \|\| \[\];/.test(adv) && /Historia yako ya maombi/.test(adv), 'a device-verified requester sees their own history, not the zone\'s');
  assert.ok(/d\.canHistory === false\)\{ S\.rows = \[\]; S\.cols = \[\];/.test(adv), 'a requester who is not an approver gets the form and no list');
  /* THE REPORT'S LAST COLUMN IS THE APPROVAL DATE -- "at adv report, remove kupitia/via last column replace with approval date". */
  const repView = adv.slice(adv.indexOf('VIEWS.advrep'), adv.indexOf('VIEWS.advstaff'));
  assert.ok(/col\('decided_at','Tarehe ya idhini \/ Approval date','dt'\)\];/.test(repView), 'the report ends with the approval date');
  assert.ok(!/Kupitia|col\('code'/.test(repView), 'and no longer shows the Via column');
  assert.ok(/wadhifa \/ role: ' \+ d\.role/.test(adv) && /d\.roleNote \? '<div class="note bad"/.test(adv), 'the subtitle names the role; a registry spelled otherwise is said');
  assert.ok(/d\.monthTaken\.submitted_at/.test(adv) && !/monthTaken\.amount/.test(adv), 'the month\'s rule with a date alone');
  assert.ok(/list="asRoles"/.test(adv) && /m\.roleNames/.test(adv), 'HR picks ROLE from Roles & access spellings');
  assert.ok(/Decided this month/.test(adv) && /newest first/.test(adv), 'the desk says its default and its order');
  assert.ok(/id="kSup"/.test(admin) && /supervisor: supSel && !supSel\.disabled \? supSel\.value : undefined/.test(admin), 'the code form sends the supervisor, or nothing when the picker is masked');
  /* THE CODE FORM PICKS THE PERSON FROM THE HR REGISTRY, BY SEARCH -- "should allow picking with search from hr db not teams
     and staff table, so that we take the really right one". The old "Pick from Teams & Staff" select was never filled. */
  assert.ok(/id="kFind"/.test(admin) && /id="kHits"/.test(admin) && !/id="kPick"/.test(admin) && !/Pick from Teams &amp; Staff/.test(admin), 'a search box in place of the empty select');
  const find = admin.slice(admin.indexOf('function codeFindWire_(roles)'), admin.indexOf('function settingForm(key, value)'));
  assert.ok(/srv\('advStaff', \{ q: q \}\)/.test(find) && /if \(q !== last\) return;/.test(find), 'asks the registry\'s own search, the last keystroke owns the box');
  assert.ok(/esc\(r\.role \|\| '—'\) \+ ' · ' \+ esc\(r\.zone \|\| '—'\) \+ ' · ' \+ esc\(r\.id \|\| ''\)/.test(find), 'each hit shows role, zone and ID -- the right one is told apart');
  assert.ok(/document\.getElementById\('kName'\)\.value = r\.name \|\| '';/.test(find) && /document\.getElementById\('kRole'\)\.value = roleAs\(r\.role\);/.test(find), 'a tap fills the name and the role as Roles & access spells it');
  assert.ok(/srvTeams_\(\)\.then\(function\(d\)\{/.test(find) && /document\.getElementById\('kTeams'\)\.value = mine\.join\(', '\);/.test(find), 'the teams from the roster where that exact name sits');
  assert.ok(/codeFindWire_\(roles\);/.test(admin), 'wired with the form');
  assert.ok(/Mwidhinishaji wa advance \/ Advance approver/.test(admin) && /<th>Msimamizi \/ Supervisor<\/th>/.test(admin), 'both tables carry the column');
  assert.ok(/x\.supervisorName \? esc\(x\.supervisorName\)/.test(admin), 'the codes table names the supervisor, never the code');
  assert.ok(/hana tab advappr \/ approver lacks the advappr tab/.test(admin) && /msimamizi kwa msimbo \/ supervisor per code/.test(admin), 'the two warnings beside an approver');
  assert.ok(/S\.acRows = ac\.rows \|\| \[\]; S\.routingOn = ac\.routingOn/.test(admin), 'the settings screen hands the picker its list and the RUN-ME-045 state');
  assert.ok((admin.match(/RUN-ME-045|routingNote/g) || []).length >= 3, 'both forms say when the routing columns are not in');
  assert.ok(/Ombi lako litaenda kwa \/ Your request goes to: <b>' \+ esc\(d\.route\.label\)/.test(adv), 'the ask says who will see it');
  assert.ok(/d\.route\.kind === 'none' \? ' bad'/.test(adv), 'and says "nobody" in red');
  // desk.supervisees is advDeskLine_'s own text, in the core now (see the earlier note); the rest is still this module's.
  assert.ok(/Dawati lako \/ Your desk: /.test(adv) && /d\.unrouted/.test(adv) && /desk\.supervisees/.test(appCore()), 'the desk says what it is and names the unrouted');
  assert.ok(/key:'routeTo', label:'Kwa \/ To'/.test(adv) && /r\.route/.test(adv), 'each row says where it went (a chip; the full wording is in the drawer)');
  /* HOW TO REPORT A MISSING PERSON, said on the request tab -- "how must they report a missing person so that when those staff login they must see themselves". */
  assert.ok(/Jina lako halionekani\? Mwambie GMO wako au HR atume/.test(adv) && /full name \(as at the bank\) · role · team · phone · bank \+ account · TIN/.test(adv), 'the request tab says what to send HR when a name is missing');
  assert.ok(/window\.wireAdvDesk/.test(appSrc()) && /function wireAdvDesk\(\)/.test(adv), 'the desk\'s bar buttons are wired after every paint');
  /* CLOSED MONTHS, FINALIZE AND THE TEMPORARY REOPEN -- "GMO cant decide twice, cant decide on final decision (we have to put
     [finalized button at report for finance manager to finalize]) / closed [when its not current month ...]" and "when finalize is
     clicked even requesting is closed for current month unless add a temp-reopen button". */
  const deskV = adv.slice(adv.indexOf('VIEWS.advappr'), adv.indexOf('VIEWS.advrep'));
  /* EXPIRED -- "All salary advances that were not approved and past current month must be expired so that they no longer read pending
     and those users can request current month": the read-only pane is the Expired one. An earlier month's undecided request says
     Expired on its row and in its drawer, with the word that its owner can ask again; this month's, once Finance finalized it, says
     closed by Finance. Neither can be decided. */
  assert.ok(/data-val="closed"[^>]*>Zimeisha muda \/ Expired \(/.test(deskV) && /S\.rows = closed;/.test(deskV), 'the desk has an Expired pill: read-only rows');
  assert.ok(!/Zimefungwa \/ Closed \(/.test(deskV), 'no pane calls an expired request merely closed');
  assert.ok(/kpi\('Zimeisha muda \/ Expired', money\(expired\)/.test(deskV) && /var expired = closed\.filter\(advExpired_\)\.length, shut = older - expired;/.test(deskV), 'the card counts the expired, and says how many Finance closed this month');
  assert.ok(/key:'approval', label:'Hali \/ Status', kind:'chip', get:function\(r\)\{ return !r\.submitted_at \? '' : advExpired_\(r\) \? 'Muda umeisha \/ Expired' : 'Imefungwa na Fedha \/ Closed by Finance'; \}/.test(deskV), 'each read-only row says which it is, and the total row says nothing');
  assert.ok(!/get:function\(r\)\{ return r\.age \+ ' d'; \}/.test(deskV), 'the total row no longer reads "undefined d" under Age');
  assert.ok(/advDecideDrawer_\(r, false, advExpired_\(r\) \? ADV_EXPIRED_NOTE/.test(deskV) && /The staff can ask again this month/.test(adv), 'the drawer says it expired and that the staff can ask again');
  assert.ok(/function advExpired_\(r\)\{ return String\(\(r && r\.approval\) \|\| ''\)\.toUpperCase\(\) === 'EXPIRED'; \}/.test(adv), 'one test for an expired row on the screen');
  assert.ok(/a === 'EXPIRED' \? 'mut'/.test(adv) && /advExpired_\(r\) \? 'warn' : 'mut'/.test(adv), 'Expired has its own look in the history, the report and the chips');
  assert.ok(/advExpired_\(r\) \? row\('Hali \/ Status', 'Muda umeisha \/ Expired'\)/.test(adv), 'an expired request shows no decider: nobody decided it');
  assert.ok(/d\.expired \? ' · ' \+ money\(d\.expired\) \+ ' zimeisha muda \/ expired/.test(repView), 'the report\'s foot counts the expired on screen');
  assert.ok(/advMonthNote_\(d\.month, mstate\)/.test(deskV) && /advMonthNote_\(d\.month, ms\)/.test(repView) && /function advMonthNote_\(month, ms\)/.test(adv), 'one note for the month\'s state on the desk and the report');
  assert.ok(/id="advFinalizeBtn"/.test(repView) && /id="advReopenBtn"/.test(repView) && /d\.canFinalize\s*\?/.test(repView), 'Finalize and Reopen buttons on the report, for the advfinal holder only');
  assert.ok(/ms\.closed\s*\?\s*'<button class="btn sm" id="advReopenBtn"/.test(repView) && /ms\.finalized \? 'Kamilisha tena \/ Finalize again'/.test(repView), 'Reopen while closed; Finalize (again) while open or reopened');
  assert.ok(/key:'finalState', label:'Hali ya mwisho \/ Final', kind:'chip'/.test(repView), 'each report row says Open / Finalized / Closed');
  assert.ok(/getElementById\('advFinalizeBtn'\)/.test(adv) && /getElementById\('advReopenBtn'\)/.test(adv) && /srv\('advFinalize', \{\}\)/.test(adv) && /srv\('advReopen', \{\}\)/.test(adv), 'wired by id after every paint; the two calls');
  assert.ok(/closed undecided/.test(adv) && /Reopened for ' \+ money\(r\.hours\) \+ ' h/.test(adv), 'both say back what they did, in figures');
  const reqV = adv.slice(adv.indexOf('VIEWS.advreq'), adv.indexOf('function advSubmit'));
  assert.ok(/d\.monthClosed\s*\?\s*'<div class="note bad"/.test(reqV) && /: '<div class="cleanbox">'/.test(reqV), 'a finalized month shows the closed note instead of the form');
  assert.ok(/eatDt_\(/.test(adv), 'the month\'s times are shown in East Africa time');
  assert.ok(/t === 'advfinal'/.test(admin) && /Finalize the month on the Advance report/.test(admin), 'the advfinal tick says what it opens');
  /* HR'S LIST FITS THE SCREEN -- "the table should autofit width so that hr sees to status of active and inactive without
     scrolling right": a tab sets S.fit, the main list wraps to the card's width on a laptop, and the flag dies with the tab. */
  const staffV = adv.slice(adv.indexOf('VIEWS.advstaff'), adv.indexOf('function advStaffForm'));
  assert.ok(/S\.fit = true;/.test(staffV), 'HR staff data asks for the fitted list');
  /* "show them like NORTH - [GMO name, left out here] so that i sort with either remembrance" (15 Dec) -- and, after the first reading put the GMO's name into the
     TABLE's Zone cell, "I meant the select list to have zone and gmo not update in the data table. Since it's export should have everything" (20 Dec;
     handbook Part 247). So: the zone DROPDOWN and the form's zone list carry "ZONE - GMO" (their option VALUE stays the plain zone), and the table's Zone
     cell is the plain column again. The helper and the option builders are pulled out of the real file and RUN, not only pattern-matched. */
  {
    assert.ok(/col\('zone','Zone'\),/.test(staffV), 'the table\'s Zone column is the plain column: the list is exported and carries everything as the registry holds it');
    assert.ok(!/key:\s*'zone'\s*,\s*label:\s*'Zone'\s*,\s*get/.test(staffV) && !/\^GMO/.test(staffV), 'no worked-out Zone cell (no ZONE - NAME in the table) is left in the HR staff view');
    assert.ok(/kpi\('Zone', money\(\(d\.zones\|\|\[\]\)\.length\), \(d\.zones\|\|\[\]\)\.join\(', '\)\)/.test(staffV), 'the Zone tile and the read-only note list the plain zones: the GMO\'s name is in the dropdowns that choose a zone, nowhere else');
    const lab = adv.match(/function advZoneLabel_\(d, z\)\{([\s\S]*?)\n\}/);
    assert.ok(lab, 'one helper makes the words a zone is picked by');
    const label = new Function('d', 'z', lab[1]);
    assert.equal(label({ zoneGmos: { NORTH: 'ASHA KIMARO' } }, 'NORTH'), 'NORTH - ASHA KIMARO', 'a zone with a GMO reads ZONE - GMO');
    assert.equal(label({ zoneGmos: { NORTH: 'A / B +1' } }, 'NORTH'), 'NORTH - A / B +1', 'several GMOs are said as the server sent them');
    assert.equal(label({ zoneGmos: { NORTH: 'ASHA KIMARO' } }, 'LAKE COAST'), 'LAKE COAST', 'a zone with no GMO reads bare');
    assert.equal(label({ zoneGmos: { NORTH: '' } }, 'NORTH'), 'NORTH', 'an empty name is no name');
    assert.equal(label({}, 'NORTH'), 'NORTH', 'an older answer with no map reads bare');
    assert.equal(label(null, 'NORTH'), 'NORTH', 'no answer at all does not throw');
    assert.equal(label({ zoneGmos: {} }, 'constructor'), 'constructor', 'a zone named like an object property is not looked up on the prototype');
    // the dropdown's options: the VALUE is the plain zone (the filter compares it), the text says the GMO, and the chosen one is selected
    const sel = staffV.match(/<select data-filter="zone"><option value="">Zone zote \/ All zones<\/option>'\s*\+ \(d\.zones\|\|\[\]\)\.map\(function\(z\)\{([\s\S]*?)\}\)\.join\(''\) \+ '<\/select>'/);
    assert.ok(sel, 'the zone dropdown is built from d.zones, one option each');
    const options = (d, S) => new Function('d', 'S', 'esc', 'advZoneLabel_', 'return (d.zones||[]).map(function(z){' + sel[1] + '}).join("");')(d, S,
      s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), (d2, z) => label(d2, z));
    const d0 = { zones: ['LAKE COAST', 'NORTH', 'A"B'], zoneGmos: { NORTH: 'ASHA KIMARO' } };
    assert.equal(options(d0, { filters: {} }),
      '<option value="LAKE COAST">LAKE COAST</option><option value="NORTH">NORTH - ASHA KIMARO</option><option value="A&quot;B">A&quot;B</option>',
      'each option: value = the plain zone, text = ZONE - GMO where there is one; a quote in a zone cannot break the markup');
    assert.ok(/<option value="NORTH" selected>NORTH - ASHA KIMARO<\/option>/.test(options(d0, { filters: { zone: 'NORTH' } })), 'the zone chosen before stays selected, by its plain value');
    // the form's own zone list (a datalist): value = the plain zone, label = ZONE - GMO only where there is a GMO
    const dl = adv.match(/<datalist id="asZones">' \+ \(m\.zones\|\|\[\]\)\.map\(function\(z\)\{([\s\S]*?)\}\)\.join\(''\) \+ '<\/datalist>'/);
    assert.ok(dl, 'the form offers the zones as a datalist');
    const list = m => new Function('m', 'esc', 'advZoneLabel_', 'return (m.zones||[]).map(function(z){' + dl[1] + '}).join("");')(m,
      s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), (m2, z) => label(m2, z));
    assert.equal(list({ zones: ['LAKE COAST', 'NORTH'], zoneGmos: { NORTH: 'ASHA KIMARO' } }),
      '<option value="LAKE COAST"><option value="NORTH" label="NORTH - ASHA KIMARO">', 'the typed or chosen value is the plain zone; the label says the GMO');
  }
  /* READ-ONLY FOR A GMO -- "grant gmos the staff db, so they see only staff of their zones/teams ... they cant open staff card =
     read only list ... only role MANAGEMENT and I can make the alterations": no New button, no card on a row, the what-to-send line. */
  assert.ok(/var edit = d\.canEdit !== false;/.test(staffV) && /ONROW = edit \? advStaffForm : off \? advStaffOff : null;/.test(staffV), 'a row opens the card only for an editor');
  /* ... AND ONE THING SINCE 22 DEC 2026 (handbook Part 274): "GMO should be able to deactivate field officer ... at hr and staff nav i gave them (GMO)". A reader the SERVER
     names (d.canDeactivate, the word true and nothing else) is handed the small card with the red button alone, never the form; everybody else still gets nothing on a row.
     test/staff-deactivate.test.mjs runs that card. */
  assert.ok(/var off = !edit && d\.canDeactivate === true;/.test(staffV), 'the switch-off card only on the server\'s word, and never for an editor');
  assert.ok(!/advStaffForm/.test(adv.slice(adv.indexOf('function advStaffOff(x)'), adv.indexOf('THE MINUTES / MB REQUEST'))), 'the small card never opens the form');
  assert.ok(/edit \? '<button class="btn sm" id="newAdvStaff">/.test(staffV) && /kusoma tu \/ read-only<\/span>/.test(staffV), 'no New button for a reader');
  /* ACTIVE / INACTIVE AS TWO BUTTONS, green left, red right, the current one dead -- "activate and deactivate are confusing madam
     hr, have it to left and right button green and red, not the single gray one". */
  const form = adv.slice(adv.indexOf('function advStaffForm(x)'), adv.indexOf('function advStatusBtns_(x)') + 1200);
  assert.ok(/<button class="btn w good" id="asActive" style="flex:1"' \+ \(inactive \? '' : ' disabled'\)/.test(form) && /<button class="btn w danger" id="asInactive" style="flex:1"' \+ \(inactive \? ' disabled' : ''\)/.test(form), 'green Active on the left, red Inactive on the right, the current state dead');
  assert.ok(!/id="asStatus"/.test(adv) && !/Set Inactive/.test(adv), 'the single grey toggle is gone');
  assert.ok(/\$\('#asActive'\)\.onclick = function\(\)\{ setStatus\('Active'\); \}/.test(form) && /\$\('#asInactive'\)\.onclick = function\(\)\{ setStatus\('Inactive'\); \}/.test(form) && /srv\('advStaffStatus', \{ id: x\.id, status: next \}\)/.test(form), 'each button sets its own state, after a confirm');
  assert.ok(/\.btn\.good\{background:var\(--ok\)/.test(appSrc()), 'the green button style');
  assert.ok(/Read-only list of your zones\\' staff/.test(staffV) && /full name \(as at the bank\) · role · team · phone · bank \+ account · TIN/.test(staffV), 'a reader is told what to send for a change');
  assert.ok(/S\.foldDot=''; S\.tail=''; S\.listHead=''; S\.fit=false;/.test(appSrc()), 'go() clears it (and what a screen draws under its list, Part 152, and on its list\'s title line, Part 338), so no other tab inherits the wrap');
  assert.ok(/'<div class="scroll'\+\(S\.fit\?' fit':''\)\+\(S\.fit==='words'\?' fitw':''\)\+'"><table>/.test(appSrc()), 'the main list carries the class, and fitw only for S.fit = words (the Hope Ai list, Part 158: a true S.fit is exactly what it was)');
  assert.ok(/\.scroll\.fit\.fitw th,\.scroll\.fit\.fitw td\{overflow-wrap:break-word\}/.test(appSrc()), 'fitw breaks at spaces only; every other fit list keeps `anywhere`');
  assert.ok(/@media \(min-width:900px\)\{\s*\.scroll\.fit th,\.scroll\.fit td\{white-space:normal;overflow-wrap:anywhere/.test(appSrc()), 'cells wrap on a laptop; a phone keeps the sideways scroll');
  const sql = readFileSync(join(PUBLIC, '..', 'db', 'RUN-ME-045-advance-approvers.sql'), 'utf8');
  for (const col of ['roles            add column if not exists approver_role', 'access_codes     add column if not exists supervisor', 'add column if not exists req_role', 'add column if not exists req_code']) {
    assert.ok(sql.includes(col), 'RUN-ME-045 adds ' + col);
  }
  assert.ok(sql.split('\n').length < 100, 'under 100 lines');
});

/* ADD STAFF: A TEAM OR A ZONE, AND A CHOSEN TEAM FILLS THE ZONE -- "Adding staff and choosing team should autofill zone - so put both team and zone where one of them must be
   compulsory and not strictly which so a staff can be added with zone without team" (the owner, 19 Dec; handbook Part 249). The helper and the form's own handler are pulled
   out of the real module and RUN on stand-ins; the real page does the same in a real browser (tools/browser-checks/portal-hr-staff-add-team.mjs). */
test('HR staff form: a team beside the zone, the team fills the zone, one of the two is enough (Part 249)', () => {
  const adv = page('advance');
  const pick = adv.match(/function advTeamPick_\(d, text\)\{([\s\S]*?)\n\}/);
  assert.ok(pick, 'one helper finds the team the person typed or picked');
  const find = new Function('d', 'text', pick[1]);
  const d = { teamZones: [{ team: 'KONGOWE', zone: 'DAR EAST' }, { team: 'S IN DAR', zone: 'DAR EAST' }, { team: 'NOZONE', zone: '' }] };
  assert.deepEqual(find(d, 'KONGOWE'), { team: 'KONGOWE', zone: 'DAR EAST' }, 'the team and its zone, as the server sent them');
  assert.equal(find(d, ' kongowe ').team, 'KONGOWE', 'any case and blanks round it');
  assert.equal(find(d, 's   in dar').team, 'S IN DAR', 'runs of blanks inside a name are one');
  assert.equal(find(d, 'NOZONE').zone, '', 'a team with no zone is found, and says so by its empty zone');
  assert.equal(find(d, 'KONG'), null, 'a part of a name is no team: the form does not guess');
  assert.equal(find(d, ''), null); assert.equal(find(d, '   '), null); assert.equal(find(d, null), null); assert.equal(find(d, undefined), null);
  assert.equal(find({}, 'KONGOWE'), null, 'an older answer with no list finds nothing'); assert.equal(find(null, 'KONGOWE'), null, 'no answer at all does not throw');
  assert.equal(find(d, 'constructor'), null, 'a word that is an object property is not a team');

  const form = adv.slice(adv.indexOf('function advStaffForm(x)'), adv.indexOf('function advStatusBtns_(x)'));
  assert.ok(/id="asTeam" list="asTeams"/.test(form), 'a Team box with a list of the teams');
  assert.ok(/<datalist id="asTeams">' \+ \(m\.teamZones\|\|\[\]\)\.map\(function\(t\)\{ return '<option value="' \+ esc\(t\.team\) \+ '"' \+ \(t\.zone \? ' label="' \+ esc\(t\.zone\) \+ '"' : ''\) \+ '>'; \}\)\.join\(''\) \+ '<\/datalist>'/.test(form), 'each team is an option, its zone the label, escaped');
  assert.ok(form.indexOf('id="asRole"') < form.indexOf('id="asTeam"') && form.indexOf('id="asTeam"') < form.indexOf('id="asZone"') && form.indexOf('id="asZone"') < form.indexOf("fld('asRes'"),
    'Role, then Team, then Zone, then the rest: the zone is seen to fill in under the team');
  assert.ok(/<label>ZONE \(chini ya GMO \/ under GMO\)<\/label>/.test(form) && !/under GMO\) \*/.test(form), 'the zone is no longer marked required on its own: a team is enough');
  assert.ok(/<label>TIMU \/ TEAM \(hiari \/ optional\)<\/label>/.test(form), 'the team is said to be optional');
  assert.ok(/if \(!\$\('#asZone'\)\.value\.trim\(\) && !\$\('#asTeam'\)\.value\.trim\(\)\)\{ toast\('Chagua timu au zone\. \/ Pick a team or a zone\.', true\); return; \}/.test(form), 'one of the two is needed, and either is enough');
  assert.ok(/role: \$\('#asRole'\)\.value, team: \$\('#asTeam'\)\.value, /.test(form), 'the team goes to the server with the role');
  assert.ok(/\(r\.team \? ' \u00B7 ' \+ r\.role : ''\) \+ ' \u00B7 ' \+ r\.zone/.test(form), 'the toast says what was written: the role with its team, and the zone');

  // THE FORM'S OWN HANDLER, run on stand-ins: a team with a zone fills the zone; a team with none says so and leaves the zone; text that is no team changes nothing
  const h = form.match(/\$\('#asTeam'\)\.oninput = function\(\)\{([\s\S]*?)\n  \};/);
  assert.ok(h, 'the Team box fills the zone as it is typed or picked');
  const run = (teamText, zoneBefore) => {
    const els = { '#asTeam': { value: teamText }, '#asZone': { value: zoneBefore }, '#asTeamNote': { textContent: 'ORIGINAL NOTE' } };
    new Function('m', '$', 'advTeamPick_', h[1])(d, sel => els[sel], find);
    return els;
  };
  let r = run('kongowe', '');
  assert.equal(r['#asZone'].value, 'DAR EAST', 'the zone fills in'); assert.match(r['#asTeamNote'].textContent, /Zone imejazwa: DAR EAST\. \/ Zone filled in: DAR EAST\./);
  r = run('KONGOWE', 'MARA');
  assert.equal(r['#asZone'].value, 'DAR EAST', 'a team picked after a zone was typed brings its own zone');
  r = run('NOZONE', 'MARA');
  assert.equal(r['#asZone'].value, 'MARA', 'a team with no zone leaves the zone alone'); assert.match(r['#asTeamNote'].textContent, /haina zone .* type the zone/);
  r = run('KONG', 'MARA');
  assert.equal(r['#asZone'].value, 'MARA', 'half a name changes nothing'); assert.equal(r['#asTeamNote'].textContent, 'ORIGINAL NOTE', 'and says nothing');
  r = run('', 'DAR EAST');
  assert.equal(r['#asZone'].value, 'DAR EAST', 'an emptied Team box leaves the zone as it was'); assert.equal(r['#asTeamNote'].textContent, 'ORIGINAL NOTE');
});

/* LEAVE / HOLIDAY -- "the tunnels and approvals must be the same to advances when people
   request leaves / holidays". Added right after the owner reported "am not seeing the new
   tabs": they were wired into NAV, MGMT_ORDER, MOD_OF and portal-core.js's FN / FN_TAB, but
   not into auth.js's ADMIN_TABS / EXTRA_TABS -- the one list that actually puts a tab on a
   signed-in person's own user.tabs, admin included. The same gap advance's own tabs do not
   have a dedicated test pinning either; this one exists so the NEXT new tab does not repeat
   it unnoticed. */
test('leavereq / leaveappr / leaverep: granted like advance\'s own tabs -- admin from the start, a role when ticked', async () => {
  const { ADMIN_TABS, EXTRA_TABS, USER_TABS } = await import('../api/_lib/auth.js');
  for (const id of ['leavereq', 'leaveappr', 'leaverep']) {
    assert.ok(ADMIN_TABS.includes(id), id + ' is not in ADMIN_TABS -- an admin would not see it either');
    assert.ok(EXTRA_TABS.includes(id), id + ' is not in EXTRA_TABS -- the role editor could not offer it');
    assert.ok(!USER_TABS.includes(id), id + ' should start admin-only, ticked onto a role like advreq');
  }
  const app = appSrc();
  const nav = app.slice(app.indexOf("{ id:'advstaff',"), app.indexOf("{ id:'legal',"));
  for (const id of ['leavereq', 'leaveappr', 'leaverep']) assert.ok(new RegExp("\\{ id:'" + id + "',").test(nav), id + ' sits in the advance-to-legal block (its own physical place in NAV is untouched by the Part 220 reorder below)');
  assert.ok(/leavereq:'leave', leaveappr:'leave', leaverep:'leave'/.test(app.match(/var MOD_OF = \{([\s\S]*?)\};/)[1]), 'all three map to the one leave module');
  // Part 220 (14 Dec) moved the SIDEBAR order (MGMT_ORDER) so advance/accom/imprest sit contiguously -- leave renders after them, before hopeadmin, rather than
  // between advance and accom. NAV's own physical declaration order (the slice above) is untouched; only this rendering order moved. Part 227 (14 Dec) then
  // placed fofeedback right after hopeadmin, and Part 254 (21 Dec) placed the Training tab, footrain, between them. Part 256 (21 Dec) then made Funds and
  // Finance ONE entry each (grp_funds, grp_finance), so leave renders right after the two.
  assert.ok(/'grp_funds', 'grp_finance',\s*'leavereq', 'leaveappr', 'leaverep', 'hopeadmin', 'footrain', 'fofeedback', 'deduct'/.test(app.match(/var MGMT_ORDER = \[[\s\S]*?\];/)[0]), 'placed in the sidebar order right after Funds and Finance, before hopeadmin, Training and deduct');
  // FN (the dispatch map) and FN_TAB (the permission gate) are both in portal-core.js, not app.html.
  const pc = readFileSync(join(PUBLIC, '..', 'api', '_lib', 'portal-core.js'), 'utf8');
  const fnMap = pc.slice(pc.indexOf('const FN = {'), pc.indexOf('const FN = {') + 2000);
  for (const fn of ['leaveRequestPage', 'leaveRequest', 'leaveQueue', 'leaveDecide', 'leaveReport', 'leaveSetAnnualDays']) {
    assert.ok(new RegExp('\\b' + fn + '\\b').test(fnMap), fn + ' is not in the FN dispatch map');
  }
  assert.ok(/leaveRequestPage: \['leavereq'\], leaveRequest: \['leavereq'\]/.test(pc), 'the ask is gated on its own tab');
  assert.ok(/leaveQueue: \['leaveappr'\], leaveDecide: \['leaveappr'\]/.test(pc), 'the desk is gated on its own tab');
  assert.ok(/leaveReport: \['leaverep'\], leaveSetAnnualDays: \['leaverep'\]/.test(pc), 'the report and its one setting are gated on the report tab');
  // leaveappr is hidden from an idle holder exactly the way advappr's own is -- one routing, read twice.
  const meSrc = readFileSync(join(PUBLIC, '..', 'api', 'me.js'), 'utf8');
  assert.ok(/withoutIdleApprovalTab\(supabase, user,\s*\n\s*await withoutIdleApprovalTab\(supabase, user, user\.tabs\), 'leaveappr'\)/.test(meSrc),
    'leaveappr goes through the same idle-approver check advappr does, not a second copy of the rule');
});

/* WEEKLY ACCOMMODATION (handbook Part 218) -- the same gap the leave test above exists to catch, checked again for the tab that came after it:
   a tab wired into NAV, MGMT_ORDER, MOD_OF and portal-core.js's FN / FN_TAB is still invisible to everyone, admin included, until it is also in
   auth.js's ADMIN_TABS / EXTRA_TABS. */
test('accom / accomrep: granted like leave\'s own tabs -- admin from the start, a role when ticked; the benchmark card stays settings-only', async () => {
  const { ADMIN_TABS, EXTRA_TABS, USER_TABS } = await import('../api/_lib/auth.js');
  for (const id of ['accom', 'accomrep']) {
    assert.ok(ADMIN_TABS.includes(id), id + ' is not in ADMIN_TABS -- an admin would not see it either');
    assert.ok(EXTRA_TABS.includes(id), id + ' is not in EXTRA_TABS -- the role editor could not offer it');
    assert.ok(!USER_TABS.includes(id), id + ' should start admin-only, ticked onto a role like leavereq');
  }
  const app = appSrc();
  const nav = app.slice(app.indexOf("{ id:'leavereq',"), app.indexOf("{ id:'impreq',"));
  for (const id of ['accom', 'accomrep']) assert.ok(new RegExp("\\{ id:'" + id + "',").test(nav), id + ' sits directly after the leave block, before imprest');
  assert.ok(/accom:'accom', accomrep:'accom'/.test(app.match(/var MOD_OF = \{([\s\S]*?)\};/)[1]), 'both map to the one accom module');
  const pc = readFileSync(join(PUBLIC, '..', 'api', '_lib', 'portal-core.js'), 'utf8');
  const fnMap = pc.slice(pc.indexOf('const FN = {'), pc.indexOf('const FN = {') + 2200);
  for (const fn of ['accommodationMine', 'accommodationReport', 'accommodationMarkPaid', 'accommodationBenchGet', 'accommodationBenchSave', 'accommodationBenchClear']) {
    assert.ok(new RegExp('\\b' + fn + '\\b').test(fnMap), fn + ' is not in the FN dispatch map');
  }
  assert.ok(/accommodationMine: \['accom'\], accommodationReport: \['accomrep', 'pointsrep'\], accommodationMarkPaid: \['accomrep', 'pointsrep'\],/.test(pc),
    'the leader\'s own tab is its own; the weekly bonus\'s list and its mark-as-paid are open to either tick of the two (Part 322)');
  assert.ok(/accommodationBenchGet: \['accomrep', 'pointsrep', 'settings'\], accommodationBenchSave: \['settings'\], accommodationBenchClear: \['settings'\],/.test(pc),
    'Finance may READ the benchmark (to see who is enrolled); only Settings may SAVE or CLEAR it');
  assert.ok(/bonusReport: \['accomrep', 'pointsrep'\],/.test(pc), 'the earners\' list is read by either tick');
});

/* HOPE ADMIN (handbook Part 219) -- the same gap again, checked for the tab that came right after accom/accomrep: leadership onboarding,
   distinct from the system's own Settings/usermgmt admin screens (the owner's own words, 12 Dec 2026). */
test('hopeadmin: granted like accom\'s own tab -- admin from the start, a role when ticked; both writes are admin-only and audited', async () => {
  const { ADMIN_TABS, EXTRA_TABS, USER_TABS } = await import('../api/_lib/auth.js');
  assert.ok(ADMIN_TABS.includes('hopeadmin'), 'hopeadmin is not in ADMIN_TABS -- an admin would not see it either');
  assert.ok(EXTRA_TABS.includes('hopeadmin'), 'hopeadmin is not in EXTRA_TABS -- the role editor could not offer it');
  assert.ok(!USER_TABS.includes('hopeadmin'), 'hopeadmin should start admin-only, ticked onto a role like accomrep');
  const app = appSrc();
  const nav = app.slice(app.indexOf("{ id:'accomrep',"), app.indexOf("{ id:'legal',"));
  assert.ok(/\{ id:'hopeadmin',/.test(nav), 'hopeadmin sits directly after accomrep, before legal');
  assert.ok(/hopeadmin:'hopeadmin'/.test(app.match(/var MOD_OF = \{([\s\S]*?)\};/)[1]), 'maps to its own module, not accom\'s');
  const pc = readFileSync(join(PUBLIC, '..', 'api', '_lib', 'portal-core.js'), 'utf8');
  // Part 227 (14 Dec) added the four FO Feedbacks functions right before hopeAdminList's own line in the FN map, pushing everything
  // after them further along it -- the slice is widened rather than narrowed, so the NEXT such insertion does not have to repeat this.
  const fnMap = pc.slice(pc.indexOf('const FN = {'), pc.indexOf('const FN = {') + 2600);   // 2 Jan (Part 375): the dashboard line grew by its upload-stamp option
  for (const fn of ['hopeAdminList', 'hopeAdminLetterGet', 'hopeAdminUploadLetter', 'hopeAdminConfirmTraining']) {
    assert.ok(new RegExp('\\b' + fn + '\\b').test(fnMap), fn + ' is not in the FN dispatch map');
  }
  assert.ok(/hopeAdminList: \['hopeadmin'\], hopeAdminLetterGet: \['hopeadmin'\], hopeAdminUploadLetter: \['hopeadmin'\], hopeAdminConfirmTraining: \['hopeadmin'\],/.test(pc),
    'the list, the letter read and both writes are each gated on the one tab');
  const auditSrc = readFileSync(join(PUBLIC, '..', 'api', '_lib', 'audit.js'), 'utf8');
  for (const fn of ['hopeAdminUploadLetter', 'hopeAdminConfirmTraining']) {
    assert.ok(new RegExp("'" + fn + "'").test(auditSrc), fn + ' is not in AUDITED -- a view-only code could write it');
  }
  for (const fn of ['hopeAdminList', 'hopeAdminLetterGet']) {
    assert.ok(!new RegExp("'" + fn + "'").test(auditSrc), fn + ' is a read and must not be in AUDITED (the two writes above are)');
  }
});

/* "clicking name on omba likizo - Imeshindikana / Could not load. Cannot set properties of null
   (setting 'onchange')" -- the owner. VIEWS.leavereq's own promise used to wire lvReason/lvStart/
   lvEnd/lvSubmit in the same breath as setting HEAD, before drawView_() ever painted HEAD into
   the page -- so the FIRST time a name was picked (the moment those elements are drawn at all),
   the wiring reached into a DOM that did not have them yet and threw, and the whole render
   aborted before painting (portal-leave-ask.mjs reproduces this directly in a real browser).
   Fixed by moving all four into wireLeaveDesk(), called from the core's wireBar() AFTER that
   paint -- the same fix HOPE Loan's own HEAD buttons needed (the note beside wireLnCs_ in
   app.html), checked here the way that fix is: by source, for the shape of the bug, not just
   that these four ids exist somewhere. */
test('the leave ask form\'s own fields are wired after the paint, not inside VIEWS.leavereq itself', () => {
  const leaveSrc = readFileSync(join(PUBLIC, 'mod', 'leave.js'), 'utf8');
  const askView = leaveSrc.slice(leaveSrc.indexOf('VIEWS.leavereq = function'), leaveSrc.indexOf('function leaveSubmit_'));
  for (const id of ['lvReason', 'lvStart', 'lvEnd', 'lvSubmit']) {
    assert.ok(!new RegExp("\\$\\('#" + id + "'\\)\\.(onchange|oninput|onclick)\\s*=").test(askView),
      '#' + id + ' must not be wired inside VIEWS.leavereq\'s own promise -- drawView_() has not painted HEAD yet there');
  }
  const deskFn = leaveSrc.slice(leaveSrc.indexOf('function wireLeaveDesk'), leaveSrc.indexOf('VIEWS.leaverep = function'));
  assert.ok(/getElementById\('lvReason'\)/.test(deskFn) && /\.onchange\s*=/.test(deskFn), 'lvReason is wired from wireLeaveDesk, called post-paint');
  assert.ok(/getElementById\('lvStart'\)/.test(deskFn) && /getElementById\('lvEnd'\)/.test(deskFn) && /\.oninput\s*=/.test(deskFn), 'lvStart/lvEnd are wired from wireLeaveDesk');
  assert.ok(/getElementById\('lvSubmit'\)/.test(deskFn) && /\.onclick\s*=\s*leaveSubmit_/.test(deskFn), 'lvSubmit is wired from wireLeaveDesk, calling the argument-free leaveSubmit_');
  // leaveSubmit_ reads its own chosen staff from S.leaveReq, the way advSubmit reads S.advReq --
  // no closure argument, so a post-paint hook can wire it with no name to capture.
  assert.ok(/function leaveSubmit_\(\)\{/.test(leaveSrc) && /var c = \(S\.leaveReq \|\| \{\}\)\.chosen/.test(leaveSrc),
    'leaveSubmit_ takes no argument and reads S.leaveReq.chosen itself');
  // wireLeaveDesk runs on EVERY tab's paint, not only leavereq's -- an unguarded element would
  // throw null.onchange on leaveappr/leaverep, where these ids do not exist at all.
  assert.ok(/if \(lvReason\)/.test(deskFn) && /if \(lvStart && lvEnd/.test(deskFn) && /if \(lvSubmit\)/.test(deskFn),
    'each new lookup is null-guarded before it is used, the way every other button in this function already is');
});

/* "always auto default grant all tabs to admin role. i dont have to go manually grant all new
   tabs i create" -- the owner, 12 November 2026. Admin's own access was never gated by
   ADMIN_TABS to begin with (allowed() in app.html and tabGate_ in portal-core.js both
   short-circuit on role === 'ADMIN' before either ever looks at a tabs list); what ADMIN_TABS
   and EXTRA_TABS fed was the Roles & access screen's own checkbox list for granting a tab to a
   DIFFERENT role. They used to be two separately-typed copies of the same "extra" list, which
   is exactly how leave's own tabs ended up missing from one of them. Now there is one list
   (EXTRA_TABS) and ADMIN_TABS is computed from it, so they cannot drift apart again. */
test('ADMIN_TABS is computed from EXTRA_TABS, not a second hand-typed copy of it -- so a new tab named once cannot be forgotten in the other', async () => {
  const { USER_TABS, ADMIN_TABS, EXTRA_TABS } = await import('../api/_lib/auth.js');
  assert.deepEqual(ADMIN_TABS, USER_TABS.concat(EXTRA_TABS), 'ADMIN_TABS is exactly USER_TABS + EXTRA_TABS');
  const src = readFileSync(join(PUBLIC, '..', 'api', '_lib', 'auth.js'), 'utf8');
  assert.ok(/ADMIN_TABS = USER_TABS\.concat\(EXTRA_TABS\)/.test(src), 'derived, not a literal array of its own');
  assert.equal((src.match(/'leavereq', 'leaveappr', 'leaverep'/g) || []).length, 1, 'leave\'s own tabs are named once in this file, not once per list');
});

/* THE FRAUD DETECTOR -- "I need a new nav 'Fraud Detector' where every approved loan with a
   number or name among customer, guarantor or receiver that still exists in an another approved
   of the three columns or in the current defaults sheet, auto list the case list that will open
   card details containing previous involved loan details vs current. Autosorted newest to oldest".
   The rule is on the server (api/_lib/fraud.js, tested in test/fraud.test.mjs); here: the tab
   exists, is granted like audit, maps to its module, and the module draws the list and the card. */
test('the Fraud Detector: a nav under Legal, admin-granted, its module lists cases newest first and opens the side-by-side card', async () => {
  const core = appCore();
  assert.ok(/\{ id:'fraud',\s+label:'Fraud Detector'/.test(core), 'the nav entry');
  assert.ok(core.indexOf("{ id:'legal',") < core.indexOf("{ id:'fraud',"), 'directly under Legal');
  assert.ok(/fraud:'fraud'/.test(core.match(/var MOD_OF = \{([\s\S]*?)\};/)[1]), 'mapped to its module');
  assert.ok(/fraudCases:1/.test(core), 'a read, so the client cache survives it');
  const { ADMIN_TABS, EXTRA_TABS, USER_TABS } = await import('../api/_lib/auth.js');
  assert.ok(ADMIN_TABS.includes('fraud') && EXTRA_TABS.includes('fraud') && !USER_TABS.includes('fraud'), 'admins from the start, roles when ticked');
  const mod = page('fraud');
  assert.ok(/^VIEWS\.fraud = function/m.test(mod) && /srv\('fraudCases', \{\}\)/.test(mod), 'one call');
  assert.ok(/col\('approvedDate', 'Imeidhinishwa \/ Approved', 'date'\)/.test(mod) && /ONROW = function\(r\)\{ frCard_\(r\._case\); \}/.test(mod), 'the list, a tap opens the card');
  /* "have the sorts on top by team by type etc": the controls repaint the loaded cases, no second read */
  assert.ok(/function frSet_\(k, v\)\{ FR\[k\] = v; frDraw_\(\); paint\(true\); \}/.test(mod), 'a pick is a repaint, not a request');
  for (const key of ['team', 'officer', 'strength', 'kind', 'sort']) assert.ok(mod.includes("frSelect_('" + key + "'"), 'a control for ' + key);
  assert.ok(/FR\.kind === 'own' && !c\.ownDefault/.test(mod) && /FR\.sort === 'links'/.test(mod) && /FR\.sort === 'team'/.test(mod), 'filtered by link kind, sorted by team or links');
  assert.ok((mod.match(/srv\('fraudCases'/g) || []).length === 1, 'still one call');
  /* "the search in here will help credit analysts to search a number among the list before approval - but return
     active customer even if not in the list": the look-up asks the whole book, and says when nothing carries it */
  assert.ok(/<input id="frQ"/.test(mod) && /srv\('fraudFind', \{ q: q \}\)/.test(mod) && /function frFindDrawer_\(d\)/.test(mod), 'the look-up box asks the whole book');
  assert.ok(/Haipo kwenye kitabu/.test(mod) && /Mikopo iliyoidhinishwa \/ Approved loans \(/.test(mod) && /Defaults sheet \(/.test(mod), 'a clean answer, or the loans and the sheet rows');
  assert.ok(/LATEST APPEARANCE IN APPROVED LOANS/.test(mod) && /ALREADY HOLDS A CASE/.test(mod) && /NO CASE YET/.test(mod), 'the latest appearance leads, case or no case');
  assert.ok(/fraudFind:1/.test(core), 'a read');
  assert.ok(/Mkopo huu \/ This loan/.test(mod) && /Mkopo mwingine \/ Other loan/.test(mod) && /drawer\(html, \{ wide: true \}\)/.test(mod), 'this loan beside the linked one, wide');
  assert.ok(/MKOPO WAKE WA AWALI \/ OWN EARLIER LOAN/.test(mod) && /KWA NAMBA \/ BY NUMBER/.test(mod) && /KWA JINA \/ BY NAME/.test(mod), 'the link kinds are said');
  /* "add default so we see defaulted amount of each of the two in case in defaulters": a Default row, both columns */
  assert.ok(/Deni \/ Default \(defaults sheet\)<\/td>' \+ frDefCell_\(c\.def\) \+ frDefCell_\(isLoan \? w\.def : w\)/.test(mod) && /THIS LOAN IS ON THE DEFAULTS SHEET/.test(mod), 'each of the two loans\' own row of the sheet, side by side');
  const sql = readFileSync(join(PUBLIC, '..', 'api', '_lib', 'fraud.js'), 'utf-8');
  assert.ok(/cachedAnswer\(db, 'fraud', user, nowMs/.test(sql) && /\.in\('team', teamMatchList\(teams\)\)/.test(sql) && /teams, columns: DEF_COLS/.test(sql), 'cached a minute per scope, both reads team-scoped at the database');
});

/* SCREENS THAT LOAD WHEN THEIR TAB OPENS -- "We can't load everything from there, these
   imprests, advances demands etc that don't pivot results can be loaded when retrieved or at
   tab open" / "Do everything to recover smoothness". The page had grown to 977 KB parsed whole
   at every opening. Each of those screens is a module now (public/mod/*.js) fetched by
   modLoad_ the first time one of its tabs opens: every module parses on its own, every view a
   module defines is mapped to it (MOD_OF, or the ln_ rule for HOPE Loan) and defined nowhere
   else, the loader fetches by BUILD, the core's early calls into module code are guarded, the
   files are served un-cached like the page, and the core stays well under what it was. */
test('the portal modules: each parses, each view is mapped once, the core guards its calls and stays small', async () => {
  const vm = await import('node:vm');
  const core = appCore();
  const modOfSrc = core.match(/var MOD_OF = \{([\s\S]*?)\};/);
  assert.ok(modOfSrc, 'MOD_OF moved -- update the extractor');
  const modOf = Object.fromEntries([...modOfSrc[1].matchAll(/(\w+):'(\w+)'/g)].map(m => [m[1], m[2]]));
  // A helper module is not a screen: it is loaded by a script of its own (Claudian-PMO's bubble, handbook Part 156), has no VIEWS and no tab
  // to map. It must still parse; test/claudian-ui.test.mjs reads what it does.
  // The extra followup checklist (extra.js, handbook Part 177) is the same kind of module: fetched by modLoad_('extra') when a defaulter card opens, no VIEWS, no tab.
  // The checklist on the PHONE's sheet (callextra.js, handbook Part 180) is a helper module of the call page, fetched by hxScript_ in public/call.html on an officer's tap: no VIEWS, no tab. test/call-extra-page.test.mjs reads it.
  // The follow-up camera (followupphoto.js, handbook Parts 221 and 243) is a helper module of the PORTAL since Part 243: fetched by modLoad_('followupphoto') from mod/imprest.js the first time a camera button is pressed on a customer card that was opened from a follow-up imprest. The camera alone: no VIEWS, no tab, no request of its own. test/imprest-followup-photos.test.mjs reads it.
  // (Training's own module, footrain.js, was a helper module of the call page too until handbook Part 254: the screen is a tab of the portal now, VIEWS.footrain in mod/fofeedback.js, and the file is gone.)
  // The Weekly Report's boards by leader role (wkroles.js, handbook Part 260) are a helper module of the PORTAL too: fetched by modLoad_('wkroles') beside the weekly answer (VIEWS.weekly stays in the core), no VIEWS, no tab. test/weekly-role-boards.test.mjs reads what it does.
  // The driver's screen on the PHONE (fleetdriver.js, handbook Part 279) is a helper module of the call page too, fetched when the car button is pressed: no VIEWS, no tab.
  // The guarantor's reminder by SMS on a customer card (gsms.js, handbook Part 284) is a helper module of the portal: fetched by modLoad_('gsms') when a card opens on a phone, no VIEWS, no tab. test/guarantor-sms.test.mjs reads it.
  // Who is asking, on the two request screens (ask.js, handbook Part 332), is a helper module of the PORTAL: fetched by modLoad_('ask') from mod/advance.js and mod/leave.js before either asks the server (the two screens draw the same block, and the core page is not where it grows), no VIEWS, no tab. test/advance-own-profile.test.mjs and test/leave-page.test.mjs run it.
  // One language at a time on every screen (lang.js, handbook Part 343) is a helper module of the PORTAL too, and the one that is not fetched by modLoad_: a script tag of its own in the page's head, by BUILD, so that a text is cut to the switch's language before it is first painted. No VIEWS, no tab. test/language-cut.test.mjs reads what it does.
  const HELPER_MODS = ['claudian', 'hopeai-report', 'extra', 'callextra', 'followupphoto', 'wkroles', 'promo', 'fleetdriver', 'gsms', 'apprcard', 'ask', 'lang'];
  const onDisk = readdirSync(join(PUBLIC, 'mod')).map(f => f.replace(/\.js$/, '')).filter(m => !HELPER_MODS.includes(m)).sort();
  assert.deepEqual(onDisk, MODS.slice().sort(), 'the modules on disk are the ones the tests read');
  for (const h of HELPER_MODS) assert.doesNotThrow(() => new vm.Script(page(h), { filename: h + '.js' }), h + '.js does not parse');
  for (const v of Object.values(modOf)) assert.ok(onDisk.includes(v), 'MOD_OF names a module that is not on disk: ' + v);
  const coreViews = new Set([...core.matchAll(/^VIEWS\.([A-Za-z_]+) = function/gm)].map(m => m[1]));
  for (const name of MODS) {
    const src = page(name);
    assert.doesNotThrow(() => new vm.Script(src, { filename: name + '.js' }), name + '.js does not parse');
    const views = [...src.matchAll(/^VIEWS\.([A-Za-z_]+) = function/gm)].map(m => m[1]);
    assert.ok(views.length >= 1, name + '.js defines no screen');
    for (const v of views) {
      const mapped = modOf[v] || (v.startsWith('ln_') ? 'loan' : null);
      assert.equal(mapped, name, 'VIEWS.' + v + ' lives in ' + name + '.js but render() would fetch ' + mapped);
      assert.ok(!coreViews.has(v), 'VIEWS.' + v + ' is defined in the core AND in ' + name + '.js');
    }
    assert.ok(/^\/\* [a-z]+ -- a screen of HOPE PMO's portal/.test(src), name + '.js lost its header');
  }
  for (const v of Object.keys(modOf)) assert.ok(!coreViews.has(v), 'VIEWS.' + v + ' is mapped to a module but still defined in the core');
  assert.ok(/s\.src = '\/mod\/' \+ name \+ '\.js\?v=' \+ encodeURIComponent\(BUILD\)/.test(core), 'the loader fetches by BUILD');
  assert.ok(/if \(mod && !MOD_READY_\[mod\]\) \{/.test(core) && /modLoad_\(mod\)\.then\(function\(\)\{ if \(S\.view === want\) render\(opts\); \}/.test(core), 'render() fetches the module first');
  assert.ok(/if \(window\.wireDevices\) wireDevices\(\);/.test(core) && /if \(window\.bpWire_\) bpWire_\(\);/.test(core) && /pres: function\(\)\{ if \(window\.presStop\) presStop\(\); \}/.test(core)
    && /S\.workspace === 'hopeloan' && window\.wireLnCs_/.test(core), 'the core\'s early calls into module code are guarded');
  assert.ok(/go\(impTab \|\| lastView_\(\) \|\| firstAllowed_\(\) \|\| 'noaccess'\)/.test(core) && /store\('hopeLastView', view\)/.test(core), 'opening lands on the last tab');
  assert.ok(/setTimeout\(function\(\)\{ tipsStart\(\); annCheck\(\); bellRefresh\(\); pushAsk_\(\); \}, 2500\)/.test(core), 'the tips, announcement, bell and the imprest-alerts ask follow the first screen, not race it');
  const vercel = JSON.parse(readFileSync(join(PUBLIC, '..', 'vercel.json'), 'utf-8'));
  assert.ok(vercel.headers.some(h => h.source === '/mod/(.*)' && h.headers.some(x => x.key === 'Cache-Control' && /no-cache/.test(x.value))), 'modules are served like the page: revalidated, never stale');
  // The whole point. 977 KB before; the core must not grow back to that without somebody noticing.
  // 620,000 -> 625,000 on 2 Jan 2027 (handbook Part 373): the working screens' own table drawing, which answers before a long list is whole.
  assert.ok(core.length < 625000, 'the core page is ' + core.length + ' bytes -- a screen that does not pivot results belongs in a module');
});

/* "Everywhere, upload page inclusive .. don't lose functionality efficiency". The upload page
   loaded a near-megabyte spreadsheet library in a render-blocking tag before it would draw a
   field; it is deferred now, the read waits for it, and the exports say so instead of
   throwing if it is not in. The brand script asked /api/call for the logo on every page open
   of every page; it asks once in six hours per device. Settings' and Teams & Staff's own
   wiring left the core for the admin module, behind a guard; the Weekly report's stamp
   button stayed. */
test('the upload page defers its spreadsheet library and waits for it; the brand fetch is throttled; settings wiring left the core', () => {
  const up = readFileSync(join(PUBLIC, 'upload.html'), 'utf-8');
  assert.ok(/<script defer id="xlsxLib" src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/xlsx\/0\.18\.5\/xlsx\.full\.min\.js"><\/script>/.test(up), 'the library tag is deferred');
  assert.ok(!/<script src="https:\/\/cdnjs/.test(up), 'no render-blocking library tag is left');
  assert.ok(/function xlsxReady_\(\)\{\s*\n\s*if \(window\.XLSX\) return Promise\.resolve\(\);/.test(up), 'xlsxReady_ answers at once when the library is in');
  assert.ok(/function readWorkbook\(file\)\{\s*\n\s*return xlsxReady_\(\)\.then/.test(up), 'every workbook read waits for it');
  assert.ok(/The spreadsheet reader has not loaded \(cdnjs\)/.test(up), 'and says so in words when it never comes');
  assert.equal((up.match(/if \(!window\.XLSX\)\{ alert\(/g) || []).length, 2, 'the two xlsx exports refuse politely while it loads');
  assert.ok(/XLSX\.read\(new Uint8Array\(buf\)/.test(up), 'the read itself is unchanged');
  const brand = readFileSync(join(PUBLIC, 'brand.js'), 'utf-8');
  assert.ok(/var BRAND_FRESH_MS = 6 \* 3600 \* 1000;/.test(brand) && /if \(seen && seenName && Date\.now\(\) - seenAt < BRAND_FRESH_MS\) return;/.test(brand), 'once in six hours per device');
  assert.ok(/localStorage\.setItem\('hopeBrandAt', String\(Date\.now\(\)\)\)/.test(brand) && /localStorage\.setItem\('hopeBrandName', d\.brand\)/.test(brand), 'the name and the time are kept on the device');
  assert.ok(/if \(window\.HOPE_NO_BRAND_FETCH\) return;/.test(brand), 'the call app still opts out entirely');
  const core = appCore();
  assert.ok(/wireStampWeek\(\);\s*\/\/ the Weekly report's own button: core/.test(core), 'the Weekly report\'s stamp button is wired from the core');
  assert.ok(/if \(window\.wireClean\) \{ wireClean\(\); wireTeamsDownload\(\); if \(window\.wireLeadersSync_\) wireLeadersSync_\(\); \}/.test(core), 'Settings and Teams & Staff wiring waits for the admin module (the leaders card\'s two buttons too)');
  for (const n of ['function wireClean(', 'var SETTINGS_GROUPS', 'function settingsGroupCard_(', 'function wireTeamsDownload(', 'function wireLeadersSync_(']) {
    assert.ok(!core.includes(n), n + ' is still in the core');
    assert.ok(page('admin').includes(n), n + ' is not in the admin module');
  }
  assert.ok(core.includes('function wireStampWeek('), 'wireStampWeek stays in the core');
});

/* ONE SIGN-OUT FOR THE PORTAL, THE LAUNCHER AND HOPE CALLS -- "Logging out inside the system should directly logout to calls
   too.. since we enabled single login but the logouts are still multiple". The one definition is HOPESession in brand.js; the
   pages call it, and each reacts when the other signed out while it was open. */
test('one sign-out for the system and HOPE Calls: either side signs out both', () => {
  const brand = readFileSync(join(PUBLIC, 'brand.js'), 'utf-8');
  const block = brand.slice(brand.indexOf('/* HOPESession:begin'), brand.indexOf('/* HOPESession:end */'));
  assert.ok(block.length > 200, 'HOPESession is in brand.js');
  const store = new Map([['hopeCode', 'KON 123'], ['hcBoot_v1', '{}'], ['hcListCache_v1', 'x'], ['hcDaySummary_v1', 'x'], ['hcUi_v1', 'x'], ['hcLogo', 'keep'], ['other', 'keep'], ['claudianChat.portal', '{}'], ['claudianChat.call', '{}'], ['claudianPos.portal', '{"fx":1,"fy":1}']]);
  const native = [];
  const win = { HopeCalls: { setOfficerCode: c => native.push(c) } };
  const ls = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
  new Function('window', 'localStorage', block)(win, ls);
  // The portal's sign-out takes Calls with it...
  win.HOPESession.signOutAll();
  assert.equal(store.has('hopeCode'), false, 'the portal code is gone'); assert.equal(store.get('hcLoggedOut'), '1', 'Calls is signed out');
  for (const k of ['hcBoot_v1', 'hcListCache_v1', 'hcDaySummary_v1', 'hcUi_v1']) assert.equal(store.has(k), false, k + ' is dropped');
  assert.equal(store.get('hcLogo'), 'keep'); assert.equal(store.get('other'), 'keep'); assert.deepEqual(native, [''], 'the native location service is told');
  // ...and Claudian-PMO's kept conversations (handbook Part 167) go with the person: a computer and a handset are shared. The bubble's place is nobody's secret and stays.
  assert.equal(store.has('claudianChat.portal'), false, 'the portal\'s kept conversation is gone'); assert.equal(store.has('claudianChat.call'), false, 'and the call app\'s');
  assert.equal(store.get('claudianPos.portal'), '{"fx":1,"fy":1}', 'the bubble\'s place stays');
  // ...and Calls' own sign-out takes the portal's code (and nothing else of Calls', which doLogout clears itself).
  store.set('hopeCode', 'KON 123'); store.delete('hcLoggedOut'); store.set('hcBoot_v1', '{}'); store.set('claudianChat.call', '{}');
  win.HOPESession.clearPortal();
  assert.equal(store.has('hopeCode'), false); assert.equal(store.get('hcBoot_v1'), '{}', 'clearPortal leaves Calls\' own keys to Calls');
  // the helper's conversations alone (a handset de-registered, or signed in again as another officer, is not a sign-out of the portal): both pages' keys, and nothing else
  store.set('hopeCode', 'KON 123'); store.set('claudianChat.portal', '{}'); store.set('claudianChat.call', '{}');
  win.HOPESession.clearHelper();
  assert.equal(store.has('claudianChat.portal'), false); assert.equal(store.has('claudianChat.call'), false, 'clearHelper takes both conversations');
  assert.equal(store.get('hopeCode'), 'KON 123', 'and leaves the portal\'s sign-in alone'); assert.equal(store.get('claudianPos.portal'), '{"fx":1,"fy":1}', 'and the bubble\'s place');
  assert.equal(store.has('claudianChat.call'), false, 'Calls\' sign-out goes through clearPortal, so the helper\'s conversation is forgotten there too, even if the module never loaded');
  const app = appSrc(), call = readFileSync(join(PUBLIC, 'call.html'), 'utf-8'), home = readFileSync(join(PUBLIC, 'home.html'), 'utf-8');
  assert.ok(/\$\('#outBtn'\)\.onclick = function\(\)\{[^}]*HOPESession\.signOutAll\(\)/.test(app), 'the portal\'s Toka signs out of both');
  assert.ok(/\$\('out'\)\.onclick = function\(\)\{ if \(window\.HOPESession\) HOPESession\.signOutAll\(\)/.test(home), 'the launcher\'s too');
  assert.ok(/function doLogout\(\)\{[^]*?HOPESession\.clearPortal\(\)/.test(call), 'Calls\' sign-out takes the portal\'s code');
  assert.ok(/function signedOutElsewhere_\(\)\{[^}]*S\.code && !load\('hopeCode'\)/.test(app) && /addEventListener\('visibilitychange'/.test(app) && /addEventListener\('pageshow'/.test(app), 'the portal follows a sign-out made elsewhere');
  /* NO FLASH OF THE SIGN-IN BOX ON A SIGNED-IN DEVICE -- "Remove the single second flash image of the login page during switching
     between callapp and systemapp views": with a stored code the box is not painted while /api/me is asked; refused or unanswered, it is. */
  const boot = app.slice(app.indexOf('/* ----------------------------------------------------------- boot */'));
  assert.ok(/if \(!saved\) return;[^]*?S\.code = saved;[^]*?\$\('#signin'\)\.classList\.add\('booting'\);\s*\n\s*fetch\('\/api\/me\?code='/.test(boot), 'the box is hidden before the server is asked');
  assert.ok(/\$\('#code'\)\.value=''; \$\('#signin'\)\.classList\.remove\('booting'\); \}/.test(boot) && /\.catch\(function\(\)\{ \$\('#signin'\)\.classList\.remove\('booting'\); \}\)/.test(boot), 'and shown again when the code is refused or nothing answers');
  assert.ok(/#signin\.booting \.box\{display:none\}/.test(app) && /#signin\.booting::after\{content:'Inafungua/.test(app), 'the brand ground and a word stay in its place');
  /* THE RED LINE IS THE COMPANY'S, JUDGED ON THE SERVER -- "the red conditional format from the whole company is what they see
     ... ONLY THE FORMAT" / "They can't see company wide data": a row's own verdict wins over the table's JUMLA, and the foot
     says which line the red is on. */
  assert.ok(/if \(r && r\.red && typeof r\.red\[c\.key\] === 'boolean'\) return r\.red\[c\.key\] \? 'bad' : '';\s*\n\s*if \(ctx\.judge\) return '';/.test(app), 'a server verdict colours the cell; while one is on its way, no red on the own line');
  assert.ok(/ctx\.judge = !!S\.judging;/.test(app) && /S\.fit=false; S\.judging=false;/.test(app), 'the wait is the main list\'s alone and dies with the tab');
  assert.ok(/S\.judging = d\.floorsScope === 'company' && S\.rows\.some\(function\(r\)\{ return !r\.red; \}\);/.test(app) && /if \(S\.judging\) orodhaJudge_\(\);/.test(app), 'the dashboard asks for the verdict when its rows have none');
  assert.ok(/srv\('orodhaJudge', \{ weekOf: S\.args\.weekOf \|\| '', rows: sent \}\)/.test(app) && /orodhaJudge:1/.test(app), 'team and the ten percentages are sent, as a read');
  assert.ok(/prevRed\[r\.team\]/.test(app), 'a verdict already held is kept across a quiet re-read');
  assert.ok(/ORODHA_LINE_COMPANY = ' . nyekundu = chini ya wastani wa kampuni nzima/.test(app) && /company line not available just now/.test(app) && /red awaits the company line/.test(app), 'the foot names the line: company, waiting, or the own-line fallback');
  /* THE WORD ON THE CARDS IS MIAMALA -- "Rename rekebisho/adj into miamala it's the vocabulary all the staff are used to". */
  assert.ok(/\(miamala '\+\(n>0\?'\+':''\)\+money\(n\)\+'\)/.test(app) && !/rekebisho \/ adj/.test(app), 'the dashboard tag says miamala');
  assert.ok(/kpi\('Miamala \/ Adjustments'/.test(page('adjust')) && !/[Rr]ekebisho/.test(page('adjust')), 'and so does the adjustments screen');
  assert.ok(/function signedOutElsewhere_\(\)\{[^]*?hcLoggedOut[^]*?if \(out && S\.entered\) doLogout\(\)/.test(call) && /addEventListener\('storage'/.test(call), 'Calls follows a sign-out made elsewhere');
});

/* PHONE NOTIFICATIONS -- "GM needs phone notifications whenever there is an imprest even if he logs in via browser". */
test('phone notifications: the bell offers the switch to the approval pane, the push worker draws and opens, nothing is cached', () => {
  const app = appSrc();
  const sw = readFileSync(join(PUBLIC, 'push-sw.js'), 'utf-8');
  const vercel = JSON.parse(readFileSync(join(PUBLIC, '..', 'vercel.json'), 'utf-8'));
  assert.ok(/function pushOffer_\(\)\{\s*return !!\(window\.PushManager && navigator\.serviceWorker && S\.me && impTab_\(\)\);/.test(app)
    && /function impTab_\(\)\{ return allowed\('impappr'\) \? 'impappr' : allowed\('imprep'\) \? 'imprep' : allowed\('impreq'\) \? 'impreq' : allowed\('impchk'\) \? 'impchk' : null; \}/.test(app),
    'offered only where it can work, to whoever holds an imprest pane (impchk added, item 7 of the 12 Dec standing order)');
  assert.ok(/navigator\.serviceWorker\.register\('\/push-sw\.js', \{ scope: PUSH_SCOPE \}\)/.test(app) && /var PUSH_SCOPE = '\/push\/';/.test(app), 'its own scope, never the crisis worker\'s');
  assert.ok(/\+ \(pushOffer_\(\) \? pushBlock_\(undefined, ''\) : ''\)/.test(app) && /if \(pushOffer_\(\)\) pushState_\(\);/.test(app), 'in the bell, the state read from the phone itself');
  assert.ok(/Notification\.requestPermission\(\)/.test(app) && /userVisibleOnly: true, applicationServerKey: b64uToBytes_\(k\.publicKey\)/.test(app)
    && /srv\('pushSubscribe', \{ sub: sub\.toJSON\(\), ua:/.test(app), 'asks the phone, subscribes with the server\'s key and files it -- no topics chosen on the phone, the tabs decide');
  assert.ok(/srv\('pushUnsubscribe', \{ endpoint: ep \}\)/.test(app) && /srv\('pushTest', \{\}\)/.test(app), 'off, and a test to prove it');
  assert.ok(/iPhone: weka portal kwenye Home Screen kwanza/.test(app), 'an iPhone is told Safari\'s rule instead of a dead switch');
  assert.ok(/d\.type !== 'hope-open'/.test(app) && /var tab = impTab_\(\);\s*\n\s*if \(id && tab\) \{ IMPREST_DEEPLINK_ID = id; go\(tab\); \}/.test(app), 'a tap while the portal is open goes to the request, on the pane this code holds');
  assert.ok(/addEventListener\('push'/.test(sw) && /showNotification\(d\.title \|\| 'HOPE PMO'/.test(sw) && /addEventListener\('notificationclick'/.test(sw)
    && /clients\.openWindow\(url\)/.test(sw) && /postMessage\(\{ type: 'hope-open', url: url \}\)/.test(sw), 'the worker draws the push and opens the item');
  assert.ok(!/addEventListener\('fetch'/.test(sw) && !/caches\./.test(sw), 'and caches nothing -- the crisis worker owns that');
  assert.ok(vercel.headers.some(h => h.source === '/push-sw.js' && h.headers.some(x => x.key === 'Cache-Control' && /no-cache/.test(x.value))), 'the worker file is never served stale');
  new Function(sw);
});

/* ASKED AT EVERY OPENING -- "Web browser visitation and app should all ask to allow notifications so that we sure to push
   imprest notifications". The bell's switch waited to be found; the bar under the title asks until the phone is on. */
test('imprest alerts are asked for at every opening of the portal, until this phone is on', () => {
  const app = appSrc();
  assert.ok(/<div class="pushBar" id="pushBar" role="status"><\/div>/.test(app), 'a bar under the title, not only the bell');
  assert.ok(/pushBarHide_\(\);\s*\/\/[^\n]*\n\s*setTimeout\(function\(\)\{ tipsStart\(\); annCheck\(\); bellRefresh\(\); pushAsk_\(\); \}, 2500\);/.test(app),
    'asked with the bell, a breath after the first screen -- never a request that screen waits for');
  const ask = app.slice(app.indexOf('function pushAsk_'), app.indexOf('function pushBarDraw_'));
  assert.ok(/if \(!S\.me \|\| !impTab_\(\)\) \{ pushBarHide_\(\); return; \}/.test(ask), 'only a code holding an imprest pane is asked');
  assert.ok(/if \(pushLater_\(\)\) return;/.test(ask) && /if \(inApk_\(\)\) \{ pushApkRegister_\(\); return; \}/.test(ask), 'Later is honoured; inside the APK the phone registers itself');
  /* "I thought we allow notification even from app too": the app is a subscription of its own kind, polled natively. */
  const apk = app.slice(app.indexOf('function pushApkRegister_'), app.indexOf('function pushBarDraw_'));
  assert.ok(/srv\('pushSubscribe', \{ sub: \{ endpoint: 'apk:' \+ id \}, ua:/.test(apk), 'registered under apk:<device id>, the id the device register knows');
  assert.ok(/sessionStorage\.getItem\(PUSH_APK_KEY\) === id/.test(apk) && /if \(!id\) \{ pushBarDraw_\('apk', ''\); return; \}/.test(apk),
    'once per sitting; an app too old to carry a device id is shown the Chrome way instead');
  const java = readFileSync(join(PUBLIC, '..', 'android', 'app', 'src', 'main', 'java', 'com', 'samaritantechs', 'hopecalls', 'AlertPoller.java'), 'utf-8');
  assert.ok(/body\.put\("fn", "pushPending"\)/.test(java) && /"alertSince"/.test(java) && /IMPORTANCE_HIGH/.test(java), 'the app polls pushPending, remembers the newest `at`, and draws loudly');
  const hint = page('imprest');
  assert.ok(/hauna kiwango cha malazi bado/.test(hint) && /var myRole = String\(S\.me\.role\|\|''\)\.trim\(\)\.toUpperCase\(\);/.test(hint), 'a role the approver has not priced is explained under the box');
  /* "It must be of existing and of user logged in": the box opens on the signed-in code's own
     role when the approver has priced it, and the core's recalc() at wire time reads that
     option's data-rate into the rate field without a change event. */
  assert.ok(/\(mine\?' selected':''\)/.test(hint) && /wadhifa wako \/ your role/.test(hint), 'the signed-in role is preselected and labelled as theirs');
  const wire = readFileSync(join(PUBLIC, 'app.html'), 'utf-8');
  assert.ok(/\['imqRole','imqTrips','imqTrip','imqDays','imqO1a','imqO2a','imqO3a'\]\.forEach[^]*?\n\s*recalc\(\);/.test(wire), 'the rate preview is computed once on draw, so the preselected role fills the rate without a tap');
  /* "I fill the days for Accommodation, jumla doesn't count and submit button doesn't work": an
     unpriced own role is still on the box, first and selected; nights on it, no costs and no
     role close the button with the server's reason before the tap; an empty rate table no
     longer closes the form. */
  assert.ok(/myRole && !myRow\s*\?\s*'<option value="'\+esc\(myRole\)\+'" data-rate="0" selected>/.test(hint), 'an unpriced own role is on the box, first and selected');
  assert.ok(/Weka kiwango sasa \/ Set the rate now/.test(hint) && /go\(\\'impappr\\'\)/.test(hint), 'a viewer who holds the Rates table is one tap from setting the rate');
  /* "Totals and submission not yet": the rate is set on the form itself by a viewer who may --
     one input, one button, the approval pane's own server function -- and the form redraws. */
  assert.ok(/<input id="imqSetRate" type="number" min="1" step="1"/.test(hint) && /id="imqSetRateBtn" data-role="' \+ esc\(myRole\) \+ '"/.test(hint), 'the figure box and the button carry the signed-in role');
  assert.ok(/getElementById\('imqSetRateBtn'\)[^]*?srv\('imprestRoleSave', \{ role: role, rate: rate \}\)[^]*?render\(\{ force:true \}\)/.test(wire), 'the core saves it through imprestRoleSave and redraws the form priced');
  /* "Imprest push notifications to roles I choose only. There is a privacy concern." */
  assert.ok(/srv\('pushPolicy', \{\}\)\.catch/.test(hint) && /function imprestPushPolicyCard_\(/.test(hint) && /data-ppr="' \+ t\.key \+ '"/.test(hint),
    'the approval pane carries the who-hears card: a radio pair and a role list per broadcast topic');
  assert.ok(/getElementById\('ppSave'\)[^]*?srv\('pushPolicySave', \{ policy: policy \}\)/.test(wire), 'saved through pushPolicySave');
  assert.ok(/if \(k && Array\.isArray\(k\.topics\) && !k\.topics\.length\) \{ pushBarHide_\(\); return; \}/.test(ask), 'a role the approver left out is not asked to allow alerts');
  assert.ok(/if \(r\.ok \|\| r\.none\) pushBarHide_\(\);/.test(ask) && /Hakuna arifa\|No notification topic/.test(apk), 'nor told anything when the permission was already given, in a browser or in the app');
  assert.ok(!/data-closed="rates"/.test(hint), 'an empty rate table no longer closes the form');
  assert.ok(/if \(!roleName\) closed = 'role';\s*else if \(days > 0 && !rate\) closed = 'norate';\s*else if \(total <= 0\) closed = 'nocost';/.test(wire), 'no role, nights with no rate, and no costs close the button before the tap');
  assert.ok(/closed === 'norate' \? 'Wadhifa huu \(' \+ roleName \+ '\) hauna kiwango cha malazi bado/.test(wire), 'the nights-with-no-rate reason names the role and the way out');
  assert.ok(/if \(perm === 'granted'\) \{[^]*?if \(sub\) \{ pushBarHide_\(\); return; \}[^]*?return pushEnable_\(\)\.then/.test(ask),
    'permission already given: subscribed quietly, no bar');
  assert.ok(/pushBarDraw_\(perm === 'denied' \? 'denied' : 'ask', ''\);/.test(ask), 'not yet asked: the bar; refused: the bar with the way back');
  assert.ok(/if \(ios\) pushBarDraw_\('ios', ''\); else pushBarHide_\(\);/.test(ask), 'an iPhone off the Home Screen is told Safari\'s rule; a browser that cannot push is not nagged');
  assert.ok(/sessionStorage\.setItem\(PUSH_LATER_KEY, '1'\)/.test(app) && /sessionStorage\.getItem\(PUSH_LATER_KEY\) === '1'/.test(app)
    && !/localStorage\.[gs]etItem\(PUSH_LATER_KEY/.test(app) && !/store\(PUSH_LATER_KEY/.test(app), 'Later lasts one sitting: the next opening asks again');
  assert.ok(/get\('push'\) === '1'/.test(app) && /return !pushWantsAsk_\(\) && sessionStorage/.test(app), '?push=1 asks at once, however many Laters came before');
  assert.ok(/window\.open\(location\.origin \+ '\/dashboard\?push=1', '_blank'\)/.test(app), 'the Chrome hand-off carries the ask with it');
  assert.ok(/Site settings \\u2192 Notifications/.test(app) && /Jaribu tena \/ Try again/.test(app), 'a refusal says where to allow it and offers a retry');
  assert.equal(app.split('Notification.requestPermission()').length - 1, 1, 'one place asks the browser (pushEnable_), shared by the bell and the bar');
  assert.ok(/function pushOn_\(\)\{[^]*?pushEnable_\(\)\.then\(function\(r\)\{[^]*?pushBarHide_\(\);/.test(app), 'the bell\'s switch uses it too, and clears the bar when it succeeds');
  assert.ok(/function inApk_\(\)\{ return !!\(window\.HopeCalls \|\| \/HopeCalls\/i\.test\(navigator\.userAgent \|\| ''\)\); \}/.test(app), 'the APK is recognised the way canPrintHere already does');
});

/* WHERE THE OFFICER IS -- "A field officer has run with 567k today ... no any field officer appearing there in 300+ company
   handsets" / "Not using lock app but callapp". The call app reports a cheap, throttled, silent position; the screen lists them. */
test('the call app reports the officer\'s position slowly, silently, on its own request -- never inside sync or boot', () => {
  const call = readFileSync(join(PUBLIC, 'call.html'), 'utf-8');
  assert.ok(/var LOC_EVERY_MS = 5 \* 60 \* 1000, LOC_MIN_MOVE_M = 50, LOC_FORCE_MS = 15 \* 60 \* 1000;/.test(call), 'five minutes, fifty metres, fifteen when still');
  assert.ok(/enableHighAccuracy: false, maximumAge: 120000, timeout: 20000/.test(call), 'a cheap fix: no GPS wake-up');
  assert.ok(/document\.hidden\) return;/.test(call.slice(call.indexOf('function locLook_'))) && /S\.locOn === false/.test(call), 'not while the phone is off screen, and not when the admin switched it off');
  assert.ok(/if \(err && err\.code === 1\) LOC\.stop = true;/.test(call), 'a refused permission is not asked again this session');
  assert.ok(/fn: 'api_callBeat', workspace: 'hopepmo', code: ''/.test(call), 'its own request, to the real book whatever the HOPE Loan switch says');
  assert.equal(call.split("'api_callBeat'").length - 1, 1, 'one sender, nowhere else');
  const sync = call.slice(call.indexOf('function startSyncLoop'), call.indexOf('function startSyncLoop') + 3000);
  assert.ok(!/locLook_|locSend_|api_callBeat/.test(sync), 'nothing is added to the sync loop');
  assert.ok(/S\.locOn = d\.locReport !== false;/.test(call) && /startSyncLoop\(\);\s*\n\s*locInit_\(\);/.test(call), 'the switch rides boot; the reporter starts after the sync loop');
  assert.ok(/\.catch\(function\(\)\{ clearTimeout\(timer\); \}\)/.test(call) && /if \(b && \(b\.ok === false \|\| b\.pending\)\) LOC\.stop = true;/.test(call), 'every failure is silent and stops the reporting');
  assert.ok(/Ofisi inaona mahali ulipo \(eneo la simu\) wakati HOPE Calls imefunguliwa/.test(call) && /hcLocNote/.test(call), 'the officer is told, on the permission sheet and once on screen');
});

test('Officer locations lists both sources with a search box, says what it cannot see, and the migration is only four columns', () => {
  const rep = page('reports');
  assert.ok(/kpi\('HOPE Calls zenye mahali \/ Call-app officers located'/.test(rep) && /d\.callUsers7d != null/.test(rep), 'it counts the call-app officers it can and cannot see');
  assert.ok(/d\.callsReady === false/.test(rep) && /RUN-ME-2026-10-17-call-locations\.sql/.test(rep), 'and says when the migration has not run');
  assert.ok(/<th>Chanzo \/ Source<\/th>/.test(rep) && /r\.source === 'calls' \? 'HOPE Calls' : 'HOPE PMO'/.test(rep) && /<th>Simu \/ Phone<\/th>/.test(rep) && /Ilisawazisha \/ Last sync/.test(rep), 'each row says where it came from, the phone number and the last sync');
  assert.ok(/id="olQ"[^>]*oninput="olFilter_\(this\.value\)"/.test(rep) && /function olFilter_\(q\)/.test(rep), 'three hundred rows have a search box');
  const sql = readFileSync(join(PUBLIC, '..', 'db', 'RUN-ME-2026-10-17-call-locations.sql'), 'utf-8');
  assert.ok(sql.split('\n').length < 100, 'under a hundred lines');
  assert.equal((sql.match(/^alter table call_users add column if not exists last_(lat|lng|loc_acc|loc_at) /gm) || []).length, 4, 'four idempotent columns');
  assert.ok(!/\b(drop|delete|truncate|update)\b/i.test(sql.replace(/--.*$/gm, '')), 'nothing destructive');
});

/* WHERE THE CUSTOMER AND THE GUARANTOR ARE -- "We need to add two buttons in customer cards: Location and Map. An officer
   can pinpoint coordinates of the customer during visitation, and pressing map later will open maps app in phone or browser."
   / "Add them as two icons on the right side of name and team+refno ... two rows map icons for both customer and guarantor.
   All tied to ref no." */
test('the customer card has Location and Map icons beside the name and a second pair on the guarantor\'s row, all on the one REF NO', () => {
  const call = readFileSync(join(PUBLIC, 'call.html'), 'utf-8');
  const card = call.slice(call.indexOf('function sheetSkeleton'), call.indexOf('function historyHtml'));
  assert.ok(/<div class="sheet-head"><div class="sheet-headtxt">/.test(card) && /esc\(r\.team\) \+ ' \\u00B7 <span class="refunit">REF ' \+ esc\(r\.ref\)(?: \+ \(r\.dn \? ' ' \+ dnMark_\(\) : ''\))?(?: \+ \(r\.x18 \? ' ' \+ x18Mark_\(\) : ''\))? \+ '<\/span><\/div><\/div>'\s*\n\s*\+ locIcons_\('C'\) \+ '<\/div>'/.test(card),
    'the customer\'s pair sits at the right of the name and the team + REF lines, which stay together on the left');
  assert.ok(/<div class="partyrow"><div class="ptxt">[^\n]*locIcons_\('G'\) \+ '<\/div>'/.test(card) && /id="locNote_G"/.test(card) && /id="locNote_C"/.test(card),
    'the guarantor has a row of their own with a second pair, and each pair has its own note line');
  assert.ok(/var hasG = !!\(String\(r\.gName/.test(card) && /: '<div class="factrow"><span>Mdhamini \/ Guarantor<\/span><span>\\u2014<\/span><\/div>'/.test(card), 'a loan with no guarantor has no second pair');
  assert.ok(!/id="locPin"|id="locMap"|btn btn-ghost" id="loc/.test(card), 'the old wide buttons are gone');
  assert.ok(/'" id="locPin_' \+ party|id="locPin_' \+ party \+ '"/.test(call) && /id="locMap_' \+ party \+ '"/.test(call), 'one pair per party, ids carry the party');
  assert.ok(/LOCPIN_ICON = '\\uD83D\\uDCCD', LOCMAP_ICON = '\\uD83D\\uDDFA\\uFE0F'/.test(call), 'a pin and a map');
  assert.ok(/enableHighAccuracy: true, maximumAge: 0, timeout: LOCPIN_WAIT_MS/.test(call) && /watchPosition/.test(call), 'a fresh, high-accuracy reading, the best of twenty seconds');
  assert.ok(/LOCPIN_GOOD_M = 25, LOCPIN_OK_M = 100, LOCPIN_WAIT_MS = 20000/.test(call) && /best\.accuracy > LOCPIN_OK_M/.test(call), 'stops early at 25 m; a reading worse than 100 m is not saved without a question');
  assert.ok(/srv\('api_callCustPin', DEV, \{ ref: r\.ref, party: party, team: r\.team, name: party === 'G' \? r\.gName : r\.name,/.test(call),
    'saved through the ordinary call transport with the card\'s own ref and team, the party, and that person\'s own name');
  assert.ok(/d\.exists/.test(call) && /locSave_\(r, party, fix, true\)/.test(call), 'an existing point is replaced only when the officer says yes');
  assert.ok(/d\.pending/.test(call) && /Ofisi bado haijawasha huduma ya eneo\./.test(call), 'before the migration the officer is told, not left guessing');
  assert.ok(/function locOpenMap_\(lat, lng, party\)\{\s*\n\s*var url = 'https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=' \+ lat \+ ',' \+ lng/.test(call) && /window\.open\(url, '_blank'\)/.test(call), 'Map opens directions to the point in the Maps app or the browser');
  assert.ok(/function custLocKey_\(ref, party\)\{ return party === 'G' \? String\(ref\) \+ '\|G' : String\(ref\); \}/.test(call), 'the customer keeps the key the first release stored; the guarantor is ref|G');
  assert.ok(/localStorage\.setItem\(CUSTLOC_LS/.test(call) && /localStorage\.removeItem\(CUSTLOC_LS\)/.test(call), 'the points are kept on the phone for no-signal use, and forgotten at sign-out');
  assert.ok(/custLocPut_\(r\.ref, 'C', d\.loc \|\| null\); custLocPut_\(r\.ref, 'G', d\.gloc \|\| null\);/.test(call) && call.split("'api_callCustPin'").length - 1 === 1,
    'both points arrive with the history; the only sender of a pin is the Location icon');
  assert.ok(/S\.locBusy/.test(call), 'one reading at a time, so the two pairs cannot fight over the GPS');
  const sync = call.slice(call.indexOf('function startSyncLoop'), call.indexOf('function startSyncLoop') + 3000);
  assert.ok(!/custLoc|locPin_|api_callCustPin/.test(sync), 'nothing is added to the sync loop');
  const src = readFileSync(join(PUBLIC, 'app.html'), 'latin1');
  assert.ok(!/var BUILD = '2026-10-18-a'/.test(src), 'the front end was changed again, so BUILD moved again');
});

test('the customer-location migrations are small, idempotent and non-destructive; the second widens the key to (ref, party) only while it is still one column', () => {
  const dbDir = join(PUBLIC, '..', 'db');
  const first = readFileSync(join(dbDir, 'RUN-ME-2026-10-18-customer-locations.sql'), 'utf-8');
  assert.ok(first.split('\n').length < 100 && /ref\s+text primary key/.test(first), 'the first file, as it shipped: one table keyed by ref');
  const sql = readFileSync(join(dbDir, 'RUN-ME-2026-10-18b-location-party.sql'), 'utf-8');
  const code = sql.replace(/--.*$/gm, '');
  assert.ok(sql.split('\n').length < 100, 'under a hundred lines');
  assert.equal((code.match(/create table if not exists public\.customer_locations \(/g) || []).length, 1, 'works when the table is not there yet');
  assert.ok(/party\s+text not null default 'C' check \(party in \('C', 'G'\)\)/.test(code) && /primary key \(ref, party\)/.test(code), 'party is C or G; a loan\'s ref carries both');
  assert.ok(/add column if not exists party text not null default 'C'/.test(code), 'works when the first file already ran: every point already pinned becomes the customer\'s');
  assert.ok(/i\.indisprimary and i\.indnatts = 1/.test(code), 'the key is only touched while it is still the one-column key, so a re-run changes nothing');
  assert.equal((code.match(/\bdrop\b/gi) || []).length, 1, 'the only drop is that guarded key');
  assert.ok(!/\b(delete|truncate|update)\b/i.test(code), 'no row is deleted or rewritten');
  const schema = readFileSync(join(dbDir, 'schema.sql'), 'utf-8');
  assert.ok(/create table if not exists customer_locations \([\s\S]*?party text not null default 'C' check \(party in \('C', 'G'\)\)/.test(schema), 'schema.sql carries the party for a fresh database');
});

/* LOCATION HISTORY -- "Someone fraudulent could update real location into fake, so if there is more than one location,
   open location history once the button is clicked." */
test('Map opens the location history when a person has more than one location, and goes straight to Maps when there is one', () => {
  const call = readFileSync(join(PUBLIC, 'call.html'), 'utf-8');
  const map = call.slice(call.indexOf('function locMap_(r, party)'), call.indexOf('function locOpenMap_'));
  assert.ok(/if \(loc\.hist && loc\.hist\.length\)\{ locHistory_\(r\.ref, party\); return; \}\s*\n\s*locOpenMap_\(loc\.lat, loc\.lng, party\);/.test(map),
    'more than one location: the history; one: straight to Maps');
  const hist = call.slice(call.indexOf('function locHistory_'), call.indexOf('function locPin_'));
  assert.ok(/\.concat\(\(loc\.hist \|\| \[\]\)\.slice\(\)\.reverse\(\)\)/.test(hist) && /cur: true/.test(hist), 'the point in force now, then each earlier one, newest first');
  assert.ok(/locMeters_\(loc\.lat, loc\.lng, e\.lat, e\.lng\)/.test(hist) && /spread >= LOCHIST_WARN_M/.test(hist) && /LOCHIST_WARN_M = 100/.test(call), 'how far each is from the current one, and a warning from 100 m');
  assert.ok(/esc\(e\.by \|\| /.test(hist) && /esc\(e\.at \|\| ''\)/.test(hist) && /e\.acc != null/.test(hist), 'who pinned it, when, how accurate');
  assert.ok(/locOpenMap_\(e\.lat, e\.lng, party\)/.test(hist), 'every entry has its own Map icon, to its own coordinates');
  assert.ok(/id="locHist_' \+ party \+ '">angalia historia \/ view history/.test(call) && /hb\.onclick = function\(\)\{ locHistory_\(ref, party\); \}/.test(call), 'a "view history" line under the icons whenever there is one');
  assert.ok(/id="locHistClose"/.test(hist) && /locPaint_\(ref, party\)/.test(hist), 'and a way back');
  const src = readFileSync(join(PUBLIC, 'app.html'), 'latin1');
  assert.ok(!/var BUILD = '2026-10-18-b'/.test(src), 'BUILD moved again');
});

test('the location-history migration is one metadata-only column, idempotent, non-destructive, and schema.sql declares it', () => {
  const dbDir = join(PUBLIC, '..', 'db');
  const sql = readFileSync(join(dbDir, 'RUN-ME-2026-10-18c-location-history.sql'), 'utf-8');
  const code = sql.replace(/--.*$/gm, '');
  assert.ok(sql.split('\n').length < 100, 'under a hundred lines');
  assert.equal((code.match(/add column if not exists hist jsonb not null default '\[\]'::jsonb/g) || []).length, 1, 'one idempotent column with a constant default');
  assert.ok(!/\b(drop|delete|truncate|update|insert|create)\b/i.test(code), 'nothing destructive, nothing else touched');
  const schema = readFileSync(join(dbDir, 'schema.sql'), 'utf-8');
  assert.ok(/hist jsonb not null default '\[\]'::jsonb,\s*\n\s*primary key \(docket_key, party\)/.test(schema), 'schema.sql carries it for a fresh database');
});

/* T.DEF -- "Add total default after recovery on the call app summary line. In figures e.g. T.Def 34.6m or 378k or 3.2b" */
test('the call app summary strip ends with T.Def after Rec, in figures: 34.6m, 378k, 3.2b', () => {
  const call = readFileSync(join(PUBLIC, 'call.html'), 'utf-8');
  const strip = call.slice(call.indexOf('<div class="daystrip hide" id="dayStrip">'), call.indexOf('<!-- SANDBOX BANNER.'));
  assert.ok(strip.indexOf('id="dsRec"') > 0 && strip.indexOf('id="dsRecTodayWrap"') > strip.indexOf('id="dsRec"') && strip.indexOf('id="dsDef"') > strip.indexOf('id="dsRecTodayWrap"'),
    'T.Def comes after Rec, and after Rec leo so the two recovery figures stay together');
  assert.ok(/<span id="dsDefWrap">T\.Def <b id="dsDef">&mdash;<\/b><\/span>/.test(strip), 'labelled T.Def, a dash until the figure arrives');
  assert.ok(/\$\('#dsDef'\)\.textContent = td \? mc_\(td\.num, true\) : '\\u2014';/.test(call), 'drawn with the fine formatter; no deck is a dash, an empty book is a real 0');
  assert.ok(/'#dsRecToday','#dsDef'\]/.test(call), 'signing out blanks it with the rest of the strip');
  const fn = call.slice(call.indexOf('function mc_(n, fine)'), call.indexOf('function loadDaySummary'));
  const mc = new Function(fn + '; return mc_;')();
  assert.equal(mc(34600000, true), '34.6m'); assert.equal(mc(378000, true), '378k'); assert.equal(mc(3200000000, true), '3.2b');
  assert.equal(mc(34000000, true), '34m', 'a round figure carries no trailing .0');
  assert.equal(mc(999999, true), '1m', 'and 999,999 is not "1000k"'); assert.equal(mc(0, true), '0');
  // The plain form every other figure on the strip uses is untouched, except that billions now read as billions.
  assert.equal(mc(1400000), '1.4m'); assert.equal(mc(34600000), '35m'); assert.equal(mc(210000), '210k'); assert.equal(mc(1500000000), '1.5b');
  const src = readFileSync(join(PUBLIC, 'app.html'), 'latin1');
  assert.ok(!/var BUILD = '2026-10-18-c'/.test(src), 'BUILD moved');
});

/* THE DOCKET UNDER EVERY NOTE AND POINT -- "comments and location should be docket based so that they travel all
   reference numbers / loan tracks" (db/RUN-ME-2026-10-19-docket-keys.sql). */
test('the docket-key migration mirrors docketKeyOf, backfills once, rekeys the points without losing one, and says it is slow', () => {
  const dbDir = join(PUBLIC, '..', 'db');
  const sql = readFileSync(join(dbDir, 'RUN-ME-2026-10-19-docket-keys.sql'), 'utf-8');
  const code = sql.replace(/--.*$/gm, '');
  assert.ok(sql.split('\n').length < 100, 'under a hundred lines');
  assert.ok(/create or replace function public\.docket_key_of\(p_ref text, p_docket text\)/.test(code), 'the rule in SQL, named as the one in docket.js');
  assert.ok(/when right\(regexp_replace\(p_ref, '\\D', '', 'g'\), 1\) = '0' then 2 else 1 end/.test(code), 'a ref ending in 0 is track 10: the same decode as docketKeyOf');
  assert.ok(/add column if not exists docket_key text/.test(code) && /where docket_key is null/.test(code), 'idempotent: the key is added and filled only where empty');
  assert.ok(/idx_fu_comments_docket on public\.followup_comments \(docket_key, created_at desc\)/.test(code), 'its own index, so the card\'s one read stays one indexed read');
  assert.ok(/set hist = w\.hist \|\|/.test(code) && /delete from public\.customer_locations a using public\.customer_locations b/.test(code), 'two refs of one customer: the older point is folded into the newer one\'s history before the duplicate goes');
  assert.ok(/add primary key \(docket_key, party\)/.test(code) && /a\.attname = 'ref'/.test(code), 'the key moves to (docket, party) only while it is still on the ref');
  assert.ok(/RUN IT IN THE EVENING/.test(sql) && /SLOW/.test(sql), 'the slow statement is named and the file says when to run it');
  assert.ok(!/\btruncate\b/i.test(code), 'nothing is emptied');
  const schema = readFileSync(join(dbDir, 'schema.sql'), 'utf-8');
  assert.ok(/docket_key text\n\);\s*\ncreate index if not exists idx_fu_comments_ref/.test(schema) && /idx_fu_comments_docket/.test(schema), 'schema.sql carries the comment key and index');
  assert.ok(/create table if not exists customer_locations \(\s*\n\s*docket_key text not null,/.test(schema), 'and the points keyed on the docket');
  const call = readFileSync(join(PUBLIC, 'call.html'), 'utf-8');
  assert.ok(/String\(c\.ref\) !== String\(S\.curRef\)/.test(call) && /Mkopo REF ' \+ esc\(c\.ref\)/.test(call), 'a note from another loan of the customer is marked with its REF on the card');
  const src = readFileSync(join(PUBLIC, 'app.html'), 'latin1');
  assert.ok(!/var BUILD = '2026-10-18-d'/.test(src), 'BUILD moved');
});

/* SEARCH REACHES THE BOOK -- "searching through call app can bring a customer card from the latest expected or default or
   approved ... Search can check from loan applications too.. some want to pin location during assessments". */
test('the phone\'s search asks the book once per pause, for three letters or more, and a found customer with no figures says what they are', () => {
  const call = readFileSync(join(PUBLIC, 'call.html'), 'utf-8');
  assert.ok(/var FIND_MIN = 3, FIND_WAIT_MS = 450, FIND_KEEP_MS = 2 \* 60 \* 1000;/.test(call), 'three letters, a 450 ms pause, kept two minutes');
  assert.ok(/S\.rows = globalSearchRows_\(S\.q\);\s*\n\s*drawList\(\);\s*\n\s*findInBook_\(S\.q\);/.test(call), 'the phone\'s own lists answer first, then the book');
  /* ONE request per pause from the search (findInBook_), and ONE more place that asks the book: a TAP on a notification whose customer no list holds (bellCard_, handbook Part 194:
     a tap, never a keystroke, never the bell's own draw). Nothing else on the page asks. */
  const fnText = name => { const i = call.indexOf('function ' + name + '('); return call.slice(i, call.indexOf('\n}\n', i)); };
  assert.ok(/clearTimeout\(FIND\.timer\)/.test(call) && /FIND\.timer = setTimeout\(/.test(call)
    && (fnText('findInBook_').split("'api_callFind'").length - 1) === 1 && (fnText('bellCard_').split("'api_callFind'").length - 1) === 1
    && call.split("'api_callFind'").length - 1 === 2, 'one request per pause from the search, one from a tap on a notification: two places and no more');
  assert.ok(/if \(\$\('#listQ'\)\.value\.trim\(\)\.toUpperCase\(\) !== key\) return;/.test(call), 'an answer to a question no longer being asked is dropped');
  assert.ok(/var add = rows\.filter\(function\(r\)\{ return r\.ref && !have\[String\(r\.ref\)\]; \}\);/.test(call), 'whoever the phone already found is not listed twice');
  assert.ok(/\.catch\(function\(\)\{\}\);\s*\/\/ the phone's own results stand/.test(call), 'a failed book search is silent: the lists still answer');
  assert.ok(/r\.noBook\s*\n?\s*\? \[esc\(r\.team\), esc\(r\.note \|\| ''\)\]/.test(call) && /<span>Hali \/ Status<\/span><b>' \+ esc\(r\.note/.test(call), 'a row and a card from the book show the stage, never "Deni TZS 0"');
  const sync = call.slice(call.indexOf('function startSyncLoop'), call.indexOf('function startSyncLoop') + 3000);
  assert.ok(!/findInBook_|api_callFind/.test(sync), 'nothing is added to the sync loop');
  const src = readFileSync(join(PUBLIC, 'app.html'), 'latin1');
  assert.ok(!/var BUILD = '2026-10-19-a'/.test(src), 'BUILD moved');
});

/* THE IMPREST SUBMIT BUTTON -- "GMO is saying he can't submit imprest request that the button ain't working".
   In a clean browser the button is wired and sends (tools/browser-checks/portal-imprest.mjs); what it did NOT do was say
   why it was closed, keep its confirmation past the redraw, or stay closed when there is no rate table. */
/* THE OPM STEP, on the screens: the OPM finds what waits for them on the Requests tab; the GM picks which roles pass
   through which on the Approvals tab and sees what is still with the OPM; the person who asked is told whose desk it is on. */
test('the OPM step: confirm card on Requests, routing card and With-the-OPM on Approvals, and the core says whose desk it is on', () => {
  const mod = page('imprest'), app = appSrc();
  assert.ok(/HEAD = imprestConfirmCard_\(IMPREST_CONFIRM_ROWS\)/.test(mod) && /srv\('imprestConfirm', \{ id: r\.id, amount: amt, comment: cmt \}\)/.test(mod), 'the OPM confirms from the Requests tab');
  assert.ok(/A comment is required when the amount is changed/.test(mod) && /You cannot confirm more than/.test(mod), 'lower with a reason, never higher -- said before the server has to');
  assert.ok(/srv\('imprestRoutes', \{\}\)\.catch/.test(mod) && /srv\('imprestRoutesSave', \{ routes: IMPREST_ROUTE_DRAFT \}\)/.test(mod), 'the routes are read and saved from the Approvals tab');
  assert.ok(/data-impq/.test(mod) && /'waiting'/.test(mod) && /srv\('imprestRelease'/.test(mod), 'the GM can list what is with the OPM and release it');
  assert.ok(/IMPREST_ROUTE_READY \? '' : '<div class="note bad"/.test(mod) && /RUN-ME-2026-11-05-imprest-opm-step\.sql/.test(mod), 'a database without the columns is said on the card, not hidden');
  assert.ok(/r\.stage==='opm'/.test(mod) && /Waiting for OPM/.test(mod) && /With the GM/.test(mod), 'one vocabulary for the state: waiting for the OPM, then with the GM');
  assert.ok(/opmAmount!=null\?r\.opmAmount:\(r\.total\|\|0\)/.test(mod), 'the GM\'s box starts at what the OPM confirmed');
  assert.ok(/imprestRoutes:1/.test(app), 'the routes read is a read');
  assert.ok(/var waits = !!\(d\.routed && d\.routed\.stage === 'opm'\);/.test(app) && /d\.routingNote/.test(app), 'the request form says it went to the OPM, or why it did not');
  assert.ok(/IMPREST_CONFIRM_ROWS\.some/.test(app) && /imprestConfirmDrawer_\(cid\)/.test(app), 'the OPM\'s phone tap opens the request waiting for them');
});

test('the imprest form: every closed state says why under the button, the confirmation survives the redraw, Sending is visible', () => {
  const app = appSrc();
  const wire = app.slice(app.indexOf("var send = document.getElementById('imqSend');"), app.indexOf('/* IDHINI YA IMPREST: the state filter'));
  assert.ok(/var closed = send\.getAttribute\('data-closed'\) \|\| \(send\.getAttribute\('data-blocked'\) === '1' \? 'blocked' : ''\);/.test(wire), 'the closed state is read off the button, old attribute included');
  assert.ok(/send\.disabled = invalid \|\| !!closed;/.test(wire), 'a missing rate table keeps it closed -- recalc no longer re-opens it');
  assert.ok(/Namba nzima tu \(bila nukta au koma\)/.test(wire) && /Retire imprest ya awali kwanza: bofya ombi hilo/.test(wire) && /hajaweka viwango vya wadhifa/.test(wire), 'three reasons, in words');
  assert.ok(/why\.textContent = reason; why\.className = 'note' \+ \(closed === 'nocost' \? '' : ' bad'\); why\.style\.display = reason \? 'block' : 'none';/.test(wire), 'written under the button, hidden when there is none; the empty-form state said quietly');
  assert.ok(/b\.textContent = 'Inatuma\\u2026 \/ Sending\\u2026';/.test(wire) && /b\.textContent = label;/.test(wire), 'the button says Sending while the request is out, and gets its label back on failure');
  assert.ok(/S\.imqFlash = \{ html: html, bad: flashBad \};/.test(wire) && /toast\('Ombi limetumwa/.test(wire) && /render\(\{ force:true \}\);/.test(wire), 'the confirmation is handed to the next draw and said as a toast');
  const mod = page('imprest');
  /* The 'rates' closure left with the own-role fallback (a trip without nights goes through on
     an empty rate table); the core computes the live reasons instead -- pinned further down. */
  assert.ok(/data-closed="blocked"/.test(mod) && /data-blocked="1"/.test(mod), 'the module marks why the button is closed, old attribute kept for an older core');
  assert.ok(/<div id="imqWhy" class="note bad" style="display:none;margin-top:6px"><\/div>/.test(mod), 'and gives the reason its line');
  assert.ok(/var flash = S\.imqFlash \|\| null; S\.imqFlash = null;/.test(mod) && /\(flash \? flash\.html : ''\)/.test(mod), 'the flash is drawn once and forgotten');
  const src = readFileSync(join(PUBLIC, 'app.html'), 'latin1');
  assert.ok(!/var BUILD = '2026-10-19-b'/.test(src), 'BUILD moved');
});

/* THE BIKE OFFICER'S FOUR LISTS -- "Our bike users are the most illiterate sorry to say that, for that only specific role - they
   should find only 4 default lists in call app view. 1 - the bike expected defaulters list of today (gmo and manager excluded)
   2 - the second is from defaulters to expired but let them find their customers at visit". Asked which four: Exp.Def, Def, Exp, Chr;
   and whose book: all customers of their teams. The server says who is a bike officer; the phone hides the rest. */
test('the call app gives a bike officer four lists: their own Exp.Def of today first, then Def, Exp and Chr -- no Leo, no Kesho, no pills', () => {
  const call = readFileSync(join(PUBLIC, 'call.html'), 'utf-8');
  const core = readFileSync(join(PUBLIC, '..', 'api', '_lib', 'call-core.js'), 'utf-8');
  // The server decides, off the teams rows the boot already reads.
  // Part 350: the rule is one exported function, asked by the boot and by the helper's top bar view.
  assert.ok(/const bikeView = isBikeView\(cu\.name, cu\.role, teamRows\);/.test(core) && /return !holds_\('gmo'\) && !holds_\('manager'\) && \(holds_\('bike'\) \|\| hasWord\(normRole\(role\), \['BIKE'\]\)\);/.test(core), 'a bike officer and no GMO or manager; or a role that says BIKE');
  assert.ok(/const holds_ = col => !!me && teamRows\.some\(t => K\(t\[col\]\) === me\);/.test(core) && /\n    bikeView,\n/.test(core), 'off the boot\'s own teams read, and sent with the boot');
  // The phone: one place for each decision.
  assert.ok(/function homeView_\(\)\{ return S\.bike \? 'expdf' : 'today'; \}/.test(call), 'a bike officer\'s phone opens on Exp.Def');
  assert.ok(/function xdRole_\(\)\{ return S\.bike \? 'BIKE' : \(S\.expdfRole \|\| ''\); \}/.test(call), 'Exp.Def is the bike customers only: the GMO\'s and the manager\'s are left out');
  // Everybody else's Exp.Def opens on the whole team (the owner, 22 Dec 2026); a bike officer's stays their own ('auto').
  assert.ok(/function xdScope_\(\)\{ return S\.bike \? 'auto' : \(S\.expdfScope === 'mine' \? 'mine' : 'team'\); \}/.test(call), 'and always their own list');
  assert.ok(/function searchSources_\(\)\{ return S\.bike \? \['defaulters'\] : \['today','tomorrow','defaulters'\]; \}/.test(call), 'the search looks through the defaulter book; Leo and Kesho are never fetched for them');
  const mode = call.slice(call.indexOf('function bikeMode_(on){'), call.indexOf('/** Monday 00:00 of the current week'));
  assert.ok(/S\.bike = on === true;/.test(mode) && /\['today','tomorrow'\]\.forEach/.test(mode) && /b\.classList\.toggle\('hide', S\.bike\)/.test(mode) && /t\.classList\.toggle\('bike', S\.bike\)/.test(mode),
    'Leo and Kesho are hidden and shown again both ways round, like the other tabs');
  assert.ok(/\.tabs\.bike #tabExpdf\{order:-1\}/.test(call), 'Exp.Def is the first tab for them');
  assert.ok(/bikeMode_\(d\.bikeView === true\);/.test(call), 'set from the boot');
  // Every path that used to assume Leo, the pills or the three sources goes through those helpers.
  assert.ok(/var v0 = homeView_\(\);/.test(call) && /setView\(homeView_\(\)\)/.test(call) && /else if \(S\.bike && \(S\.view === 'today' \|\| S\.view === 'tomorrow'\)\) setView\('expdf'\);/.test(call), 'no path lands a bike officer on a hidden list');
  assert.ok(/if \(v === 'expdf'\) \{ var role = xdRole_\(\); return role/.test(call) && /var rShown = xdRole_\(\) \? filterForView_/.test(call), 'the list and the summary above it are narrowed by the same role');
  assert.ok(/\(S\.expdf\.canSwitch && !S\.bike\)/.test(call) && /\+ \(S\.bike \? '' : '<div class="xrole">'/.test(call), 'no "Timu yote" switch and no GMO / Manager pills to press by mistake');
  assert.ok(/src === 'expdf' \? xdScope_\(\) : ''/.test(call) && /srv\('api_callList', DEV, 'expdf', xdScope_\(\)\)/.test(call), 'every Exp.Def fetch asks for the same scope');
  assert.ok(/var need = searchSources_\(\)\.filter/.test(call) && /searchSources_\(\)\.forEach\(function\(src\)\{/.test(call) && /var jobs = searchSources_\(\)\.map/.test(call), 'the search, its loading and the offline pack use one list of sources');
  assert.ok(!/\['today',\s*'tomorrow',\s*'defaulters'\]\.(map|filter|forEach)/.test(call), 'no path still walks the three sources on its own');
  assert.ok(/if \(S\.bike\) return 'Hakuna mteja wako wa leo\. Wateja wote wa timu zako wapo kwenye Def, Exp na Chr/.test(call), 'an empty list tells a bike officer where to look, not to press a switch they do not have');
  // The summary a bike officer opens on can be read: it is a white card inside the navy header.
  assert.ok(/\.expdfstrip\{[^}]*background:var\(--card\);color:var\(--ink\);/.test(call), 'the Exp.Def summary has its own text colour (it was white on white)');
  assert.ok(!/var CALL_BUILD = '2026-10-19-c'/.test(call), 'CALL_BUILD moved, so handsets pick the change up');
});

/* THE BIKE OFFICER'S TOP BAR -- "for bike on the top bar report just show them their summary, they have how many customers, amount,
   recovered amt and recovery%". Four figures of their own list of today, added up from the rows the Exp.Def tab shows, in place of
   the team's Col leo / Kesho / Wiki / Sales; and no daily-summary request from a bike handset at all. */
test('the call app\'s top bar shows a bike officer their own summary -- customers, debt, recovered, recovery % -- and asks the server for nothing more', () => {
  const call = readFileSync(join(PUBLIC, 'call.html'), 'utf-8');
  // One bar, two sets of figures, never both.
  assert.ok(/\.daystrip\.bike > :not\(\.bk\)\{display:none\}/.test(call) && /\.daystrip:not\(\.bike\) > \.bk\{display:none\}/.test(call), 'a bike officer sees only their figures; everybody else never sees them');
  for (const id of ['bkTag', 'bkCust', 'bkDeni', 'bkRec', 'bkPct']) assert.ok(new RegExp('class="[^"]*\\bbk\\b[^"]*" id="' + id + '"|class="bk">(<span>)?[A-Za-z ]+(</span>)? ?<b id="' + id + '"').test(call), id + ' is on the bar');
  // each Swahili word stands in an element of its own, so it is read by itself and follows EN / SW (handbook Part 345)
  assert.ok(/<span class="bk"><span>Wateja<\/span> <b id="bkCust">/.test(call) && /<span class="bk"><span>Deni<\/span> <b id="bkDeni">/.test(call) && /<span class="bk"><span>Marejesho<\/span> <b id="bkRec">/.test(call) && /<span class="bk">Rec <b id="bkPct">/.test(call),
    'customers, debt, recovered and recovery %, in the summary\'s own words');
  const draw = call.slice(call.indexOf('function drawBikeStrip_(){'), call.indexOf('function bikeStripLoad_(force){'));
  assert.ok(/var rows = S\.cache\.expdf \? filterForView_\(S\.cache\.expdf, 'expdf'\) : null;/.test(draw) && /var t = rows \? xdSum_\(rows\) : null;/.test(draw), 'added up from the very rows the Exp.Def tab shows, by the summary\'s own sum');
  assert.ok(/\$\('#bkCust'\)\.textContent = t \? String\(t\.customers\) : '\\u2014';/.test(draw) && /\$\('#bkPct'\)\.textContent = \(t && !morning && t\.pct != null\) \? Math\.round\(t\.pct\) \+ '%' : '\\u2014';/.test(draw), 'dashes until the list has arrived (and while the day\'s later file is not in, Part 140), never a guess');
  assert.ok(/var old = !!\(deck && deck !== todayKeyLocal_\(\)\);/.test(draw) && /el\.classList\.toggle\('stale', old\);/.test(draw), 'a deck that is not today\'s says which day, in red');
  // Nothing is asked of the server for it beyond the list the phone holds anyway.
  assert.ok(/if \(S\.bike\)\{ bikeStripLoad_\(force\); return; \}/.test(call), 'no daily-summary request from a bike handset');
  assert.ok(/loadDaySummary\(!S\.bike\);/.test(call) && /if \(S\.bike\) drawBikeStrip_\(\); else restoreSummary_\(\);/.test(call), 'on entry the bar is drawn from the list on the phone');
  const load = call.slice(call.indexOf('function bikeStripLoad_(force){'), call.indexOf('/** Monday 00:00 of the current week'));
  assert.ok(/if \(!force && sourceFresh_\('expdf'\)\) return;/.test(load) && /if \(S\.xdBusy \|\| S\.fetching\.expdf\) return;/.test(load), 'a fresh list is not asked for again, and never twice at once');
  assert.ok(/if \(src === 'expdf'\)\{ S\.xdBusy = true; var free = function\(\)\{ S\.xdBusy = false; \}; asked\.then\(free, free\); \}/.test(call), 'the list\'s own fetch marks itself on the wire');
  assert.ok(/if \(src === 'expdf'\) drawBikeStrip_\(\);/.test(call), 'every arrival of the list redraws the bar');
  assert.ok(/if \(S\.bike\) bikeStripLoad_\(false\);/.test(call) && /function summaryVersionCheck_\(ver\)\{\n  if \(S\.bike\) return;/.test(call), 'an upload brings the bar back through the list, not through the summary');
  // The same four figures are not printed twice: the card keeps only a warning the bar cannot carry.
  assert.ok(/if \(S\.bike\)\{ el\.classList\.remove\('shut'\); el\.classList\.toggle\('hide', !notes\); el\.innerHTML = notes; return; \}/.test(call), 'the Muhtasari card is gone for a bike officer unless it has a warning to give');
  assert.ok(/bikeMode_\(false\);/.test(call) && /\['#bkCust','#bkDeni','#bkRec','#bkPct'\]\.forEach/.test(call), 'signing out puts the bar back for whoever signs in next');
  assert.ok(!/var CALL_BUILD = '2026-11-11-a'/.test(call), 'CALL_BUILD moved again');
});

/* THE CALL APP KEEPS UP -- "some people can't do things due updates; remember we force updates and permissions at every
   app start / launch for those who haven't". The page never reloaded itself; now it does, past every cache, at a quiet
   moment, once per build. The APK's Later now holds until the next launch, not a day. */
test('the call app carries its own build, hears the server\'s on boot, and reloads itself past every cache only when put away', () => {
  const call = readFileSync(join(PUBLIC, 'call.html'), 'utf-8');
  const m = /var CALL_BUILD = '([^']{1,40})';/.exec(call);
  assert.ok(m, 'CALL_BUILD is declared');
  const core = readFileSync(join(PUBLIC, '..', 'api', '_lib', 'call-core.js'), 'utf-8');
  assert.ok(/callBuild: callBuild_\(\),/.test(core) && /var CALL_BUILD = '\(\[\^'\]\{1,40\}\)'/.test(core), 'boot reports it, read off this very file');
  assert.equal(call.split('buildNote_(d.callBuild);').length - 1, 2, 'the boot answer is handed to the note on BOTH paths: the cold start and the warm start\'s fresh answer');
  assert.ok(/if \(!b \|\| b === CALL_BUILD\) return;/.test(call) && /if \(tried === b\) return;/.test(call), 'the same build, or one already tried, is never reloaded for');
  assert.ok(/if \(!BUILD_BEHIND \|\| !document\.hidden\) return;/.test(call) && /if \(\$\('#sheet'\)\.style\.display === 'flex'\) return;/.test(call), 'only while the app is put away, never with a card open');
  assert.ok(/localStorage\.setItem\('hcBuildTried', b\)/.test(call), 'once per build');
  assert.ok(/caches\.open\('hope-crisis-v1'\)\.then\(function\(c\)\{ return c\.delete\('\/call'\); \}\)/.test(call) && /location\.replace\('\/call\?v=' \+ encodeURIComponent\(b\)\)/.test(call), 'past the crisis worker\'s copy and past the HTTP cache');
  assert.ok(/if \(document\.hidden\) setTimeout\(buildApply_, 2000\);/.test(call), 'two seconds after being put away, not the instant the screen changes');
  const sync = call.slice(call.indexOf('function startSyncLoop'), call.indexOf('function startSyncLoop') + 3000);
  assert.ok(!/buildApply_|buildNote_/.test(sync), 'nothing is added to the sync loop');
  const upd = readFileSync(join(PUBLIC, '..', 'android', 'app', 'src', 'main', 'java', 'com', 'samaritantechs', 'hopecalls', 'Updater.java'), 'utf-8');
  assert.ok(/private static final long SKIP_FOR_MS = 0L;/.test(upd) && /SKIP_FOR_MS > 0 &&/.test(upd), 'the APK asks again at the very next launch after a Later');
});

/* THE DEMAND NOTICE IS DOWNLOADED, NOT PRINTED -- "Button on demands notices must be download not print". */
test('the legal screen makes a PDF file of the letter on the device and never opens a print dialog', () => {
  const lg = page('legal');
  assert.equal(lg.split('printHtml(').length - 1, 0, 'no call into the print path from the legal screen');
  assert.ok(/id="lgGo">Toa notisi &amp; pakua PDF \/ Issue &amp; download PDF/.test(lg) && /id="lgDoPrint">Pakua PDF \/ Download PDF/.test(lg) && /id="lgReprint">Pakua tena \/ Download again/.test(lg), 'all three buttons say download');
  assert.ok(!/Save as PDF/.test(lg) && !/dirisha la kuchapisha/.test(lg), 'the "use the print dialog on a computer" notes are gone');
  assert.ok(/noticePdf_\(r\.html\)/.test(lg) && /return noticePdf_\(p\.html\)/.test(lg), 'issue and retrieve both go to the PDF maker');
  assert.ok(/html2canvas: 'https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/html2canvas\/1\.4\.1\/html2canvas\.min\.js'/.test(lg)
    && /jspdf: 'https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/jspdf\/2\.5\.1\/jspdf\.umd\.min\.js'/.test(lg), 'two pinned libraries, from the host the upload page already uses');
  assert.ok(/return pdfLibs_\(\)\.then\(/.test(lg) && lg.indexOf('return pdfLibs_().then(') > lg.indexOf('function noticePdf_') && !/pdfLibs_\(\)/.test(lg.slice(0, lg.indexOf('function pdfLib_'))), 'fetched the first time a letter is downloaded, not at portal open');
  assert.ok(/var PDF_MM = \{ w: 210, h: 297, top: 15, side: 18, bottom: 18, firstMax: 243 \};/.test(lg), 'A4, the letter\'s own @page margins (15/18/18/18), and hopeFit\'s 243 mm first-page limit');
  assert.ok(/fp\.style\.zoom = ''; fp\.style\.transform = ''; fp\.style\.height = '';/.test(lg) && /if \(hmm > maxH\) \{ var s = maxH \/ hmm;/.test(lg), 'the first page is fitted as a scale of the bitmap, the print fit undone first');
  assert.ok(/doc\.querySelector\('\.first-page'\)/.test(lg) && /doc\.querySelector\('\.page-break-before'\)/.test(lg) && /pdf\.addPage\(\);/.test(lg), 'two pages: the first-page box and everything after the break');
  assert.ok(/useCORS: true/.test(lg) && /Barua imetoka bila: /.test(lg), 'an image the browser could not read is named, never silently missing');
  assert.ok(/download\(pdf\.output\('blob'\), name\);/.test(lg) && /\.replace\(\/\[\\\\\/:\*\?"<>\|\]\+\/g, ' '\)/.test(lg), 'saved through the one download path (app bridge or browser), named after the customer');
  assert.ok(/pdf\.setProperties\(\{ title: title \}\);/.test(lg));
  const src = readFileSync(join(PUBLIC, 'app.html'), 'latin1');
  assert.ok(!/var BUILD = '2026-10-19-c'/.test(src), 'BUILD moved');
});

/* DS IN PLACE OF THE PAID-OF-12 COUNT -- "Replace Marejesho / Paid (of 12) with DS (default summary)". */
test('the legal screen shows the deck\'s DS (default summary) where it showed a paid-of-12 count', () => {
  const lg = page('legal');
  assert.ok(!/'Marejesho \/ Paid/.test(lg) && !/\+' \/ 12'\)/.test(lg), 'the paid-of-12 label and figure are gone');
  assert.ok(/row\('DS \(default summary\)', esc\(r\.ds \|\| '[^']+'\)\)/.test(lg), 'the details pane row');
  assert.ok(/kpi\('DS \(default summary\)', esc\(e\.ds \|\| '[^']+'\)\)/.test(lg), 'the preview card before issuing');
  const core = readFileSync(join(PUBLIC, '..', 'api', '_lib', 'portal-core.js'), 'utf-8');
  assert.ok(/ds: known \? dsBy\[key\] : null,/.test(core), 'the register row carries the current deck\'s D.S, off the deck already read for arrears_now');
  assert.ok(/paidCount: f\.paidCount, ds: dsOf\(d\), weeks: f\.weeks/.test(core), 'and so does the preview');
  assert.equal(core.split('function dsOf(').length - 1, 1, 'one reading of D.S');
  const src = readFileSync(join(PUBLIC, 'app.html'), 'latin1');
  assert.ok(!/var BUILD = '2026-10-19-d'/.test(src), 'BUILD moved');
});

/* "At Expected defaulters, after choosing a role I expect choosing the person to list the people of the chosen role too, not stuck on all." */
function xdFns_() {
  const app = appSrc();
  const src = app.slice(app.indexOf('function xdLeaderList_(rows)'), app.indexOf('VIEWS.defexp = function'));
  const sel = { value: '', innerHTML: '' };
  const painted = [];
  const ctx = { S: { view: 'defexp', filters: {}, rows: [] }, esc: x => String(x), paint: a => painted.push(a),
    document: { querySelector: q => (q === 'select[data-filter="leader"]' ? sel : null) } };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  return { ctx, sel, painted };
}
const XD_ROWS = [
  { team: 'KONGOWE', role: 'GMO', leader: 'ALI', status: 'DEFAULTER' }, { team: 'MBAGALA', role: 'GMO', leader: 'BETTY', status: 'CHRONIC' },
  { team: 'KONGOWE', role: 'MANAGER', leader: 'CHUMA', status: 'DEFAULTER' }, { team: 'MBAGALA', role: 'MANAGER', leader: 'DAVID', status: 'EXPIRED' },
  { team: 'KONGOWE', role: 'BIKE', leader: 'EZRA', status: 'CHRONIC' }, { team: 'MBAGALA', role: 'GMO', leader: '(unassigned)', status: 'DEFAULTER' },
  { team: 'KONGOWE', role: 'GMO', leader: 'ALI', status: 'CHRONIC' }, { team: 'KONGOWE', role: 'GMO', leader: '', status: 'DEFAULTER' },
];
test('Expected defaulters: the person list is the people of the chosen role, team and status -- not everybody', () => {
  const { ctx } = xdFns_();
  const list = f => { ctx.S.filters = f; return JSON.parse(JSON.stringify(ctx.xdLeaderList_(XD_ROWS))); };
  assert.deepEqual(list({}), ['(unassigned)', 'ALI', 'BETTY', 'CHUMA', 'DAVID', 'EZRA'], 'no box chosen: every leader with customers, once each, none blank');
  assert.deepEqual(list({ role: 'GMO' }), ['(unassigned)', 'ALI', 'BETTY'], 'a role: only its people');
  assert.deepEqual(list({ role: 'MANAGER' }), ['CHUMA', 'DAVID']);
  assert.deepEqual(list({ role: 'BIKE' }), ['EZRA']);
  assert.deepEqual(list({ role: 'GMO', team: 'KONGOWE' }), ['ALI'], 'the role and the team boxes together');
  assert.deepEqual(list({ team: 'MBAGALA' }), ['(unassigned)', 'BETTY', 'DAVID']);
  assert.deepEqual(list({ status: 'CHRONIC' }), ['BETTY', 'EZRA', 'ALI'].sort(), 'the status box too');
  assert.deepEqual(list({ role: 'GMO', status: 'CHRONIC' }), ['ALI', 'BETTY']);
  assert.deepEqual(list({ role: 'GMO', leader: 'ALI' }), ['(unassigned)', 'ALI', 'BETTY'], 'the person box itself never narrows its own list');
  assert.deepEqual(list({ role: 'NOBODY' }), [], 'a role with no customers that day offers nobody');
});
test('Expected defaulters: picking a role rebuilds the person box and clears a person who is no longer on it', () => {
  const { ctx, sel, painted } = xdFns_();
  ctx.S.rows = XD_ROWS;
  // Ali is chosen, then the role becomes MANAGER: Ali is not a manager, so the box goes back to "Every leader" and the table is redrawn
  ctx.S.filters = { leader: 'ALI', role: 'MANAGER' };
  ctx.xdSyncLeaders_(true);
  assert.equal(ctx.S.filters.leader, '', 'no longer on the list: cleared, not left over an empty table');
  assert.equal(sel.value, '');
  assert.deepEqual(painted, [true], 'and the table is drawn again');
  assert.ok(sel.innerHTML.startsWith('<option value="">Kila mtu / Every leader</option>') && /<option>CHUMA<\/option>/.test(sel.innerHTML) && /<option>DAVID<\/option>/.test(sel.innerHTML)
    && !/ALI|BETTY|EZRA/.test(sel.innerHTML), 'the box lists the managers only: ' + sel.innerHTML);
  // a person who is still on the list stays chosen and marked
  painted.length = 0; ctx.S.filters = { leader: 'CHUMA', role: 'MANAGER' };
  ctx.xdSyncLeaders_(true);
  assert.equal(ctx.S.filters.leader, 'CHUMA'); assert.equal(sel.value, 'CHUMA'); assert.deepEqual(painted, [], 'nothing to redraw');
  assert.ok(/<option selected>CHUMA<\/option>/.test(sel.innerHTML), 'the chosen person is the selected option');
  // the role is cleared again: everybody is back
  ctx.S.filters = { leader: 'CHUMA' }; ctx.xdSyncLeaders_(true);
  assert.ok(/ALI/.test(sel.innerHTML) && /EZRA/.test(sel.innerHTML) && /DAVID/.test(sel.innerHTML), 'every leader again');
  // the handler path does not repaint by itself (the handler paints once, after)
  painted.length = 0; ctx.S.filters = { leader: 'ALI', role: 'BIKE' }; ctx.xdSyncLeaders_();
  assert.deepEqual(painted, []); assert.equal(ctx.S.filters.leader, '');
  // not this screen, or no box on it: nothing happens
  ctx.S.view = 'other'; ctx.S.filters = { leader: 'ALI', role: 'BIKE' }; ctx.xdSyncLeaders_(true); assert.equal(ctx.S.filters.leader, 'ALI');
});
test('Expected defaulters: the person box is built by that list, refreshed when a filter changes, and again on every draw (including a remembered screen)', () => {
  const app = appSrc();
  const view = app.slice(app.indexOf('VIEWS.defexp = function'), app.indexOf('VIEWS.assignments = function'));
  assert.ok(/'<select data-filter="leader">' \+ xdLeaderOptions_\(onDay\) \+ '<\/select>'/.test(view), 'built from the same list the refresh uses');
  assert.ok(!/Kila mtu \/ Every leader<\/option>'\s*\+ Object\.keys\(onDay/.test(view), 'no longer every leader of the day');
  assert.ok(/if \(which !== 'leader' && S\.view === 'defexp' && typeof xdSyncLeaders_ === 'function'\) xdSyncLeaders_\(\);/.test(app), 'picking a team, status or role refreshes the person box');
  assert.ok(/if \(S\.view === 'defexp' && typeof xdSyncLeaders_ === 'function'\) xdSyncLeaders_\(true\);/.test(app), 'and so does every draw, so a remembered screen comes back consistent');
  assert.ok(!/var BUILD = '2026-11-05-e'/.test(app), 'BUILD moved');
});

/* "PAR all time should include one decimal place" -- the one percentage the screens show to a decimal; every other stays whole, as decided before. */
test('PAR all-time shows one decimal on the KPI, the table column, its Excel export and the footer; every other percentage stays whole', () => {
  const app = appSrc();
  const src = app.slice(app.indexOf('function pct(v){'), app.indexOf('/* What a percentage column exports as'))
    + app.slice(app.indexOf('/* What a percentage column exports as'), app.indexOf('function pctRound_') + 200).replace(/\n\}[\s\S]*$/, '\n}');
  const ctx = {}; vm.createContext(ctx); vm.runInContext(src, ctx);
  // the whole-number rule is untouched
  assert.equal(ctx.pct(96.7), '97%'); assert.equal(ctx.pct(6.2), '6%'); assert.equal(ctx.pct('~56.7%'), '~57%'); assert.equal(ctx.pct(null), '\u2014');
  // one decimal, always: 6 reads 6.0%, so a column of them lines up
  assert.equal(ctx.pct1(6.2), '6.2%'); assert.equal(ctx.pct1(6), '6.0%'); assert.equal(ctx.pct1(9.4), '9.4%'); assert.equal(ctx.pct1(0), '0.0%');
  assert.equal(ctx.pct1(5.96), '6.0%'); assert.equal(ctx.pct1('12.34'), '12.3%'); assert.equal(ctx.pct1('~56.7%'), '~56.7%');
  assert.equal(ctx.pct1(null), '\u2014'); assert.equal(ctx.pct1(undefined), '\u2014'); assert.equal(ctx.pct1(''), '\u2014'); assert.equal(ctx.pct1('x'), '\u2014');
  // what the export writes is what the screen shows
  assert.equal(ctx.pctRound_({ dec: 1 }, 6.24), 6.2); assert.equal(ctx.pctRound_({ dec: 1 }, 6.26), 6.3); assert.equal(ctx.pctRound_({}, 6.4), 6); assert.equal(ctx.pctRound_({}, 6.5), 7);
  assert.equal(ctx.pctRound_({ dec: 1 }, null), 0);
  // the wiring: a column opts in with dec, the cell and both exports honour it
  assert.ok(/if \(c\.kind==='pct'\) return c\.dec \? pct1\(v\) : pct\(v\);/.test(app), 'a pct column with dec shows its decimal');
  assert.equal((app.match(/c\.kind==='pct' \? pctRound_\(c, raw\)/g) || []).length, 2, 'the main table and a board both export what the screen shows');
  assert.ok(!/c\.kind==='pct' \? Math\.round\(Number\(raw\)\|\|0\)/.test(app), 'no export still rounds a percentage blindly');
  const par = page('reports');
  assert.ok(/kpi\('PAR all-time', t\.parAll == null \? '\u2014' : pct1\(t\.parAll\),/.test(par), 'the KPI');
  assert.ok(/\{key:'parAll', label:'PAR all-time %', kind:'pct', dec:1, lowGood:true/.test(par), 'the team column');
  assert.ok(/PAR all-time: '\+\(t\.parAll == null \? '\u2014' : pct1\(t\.parAll\)\)/.test(par), 'the footer');
  assert.ok(/kpi\('Portfolio at risk', pct\(t\.par\)/.test(par) && /\{key:'par', label:'PAR %', kind:'pct', lowGood:true\}/.test(par), 'the ordinary PAR stays a whole number');
  assert.ok(!/var BUILD = '2026-11-05-f'/.test(app), 'BUILD moved');
});

/* ONE MIAMALA, BOTH EXPECTED BOOKS (23 Nov 2026, handbook Part 132): the Iliyonasia form's hint says, for an entry against
   either expected book, that today's collected AND early collection move together -- the old one-book words promised less
   than the register now does. */
test('the Iliyonasia form says that an entry against either expected book moves today\'s collected AND early collection', () => {
  const src = readFileSync(new URL('../public/app.html', import.meta.url), 'utf8');
  const fn = /var adjHint = function\(\)\{[\s\S]*?\n  \};/.exec(src);
  assert.ok(fn, 'adjHint is there');
  assert.match(fn[0], /\(t === 'expected-current' \|\| t === 'expected-initial'\)/, 'one branch for both expected books');
  assert.match(fn[0], /Makusanyo ya leo NA early col yataongezeka \/ today\\u2019s collected AND early collection go UP/);
  assert.match(fn[0], /Makusanyo ya leo NA early col yatapungua \/ today\\u2019s collected AND early collection go DOWN/);
  assert.ok(!/Early col itaongezeka/.test(fn[0]) && !/today\\u2019s collected goes UP/.test(fn[0]), 'the old one-book words are gone');
  // and the Iliyonasia tab's two expected tiles say that each book's net counts in both
  const mod = readFileSync(new URL('../public/mod/adjust.js', import.meta.url), 'utf8');
  const tiles = mod.match(/kpi\('Expected — (?:Initial|Current)'[^\n]*/g) || [];
  assert.equal(tiles.length, 2, 'the two expected tiles');
  for (const t of tiles) assert.match(t, /inahesabika kwenye vitabu vyote viwili \/ counts in both expected books/);
});

/* THE DASHBOARD'S LEGAL CARD OPENS AND STEPS LIKE THE LEGAL TAB'S (23 Nov 2026, handbook Part 134): "the legal recovery card at
   dashboard should be able to openup too - with the backward and foward arrows as usual". One builder draws both cards; on the
   dashboard it keeps the card's old name and, on this week, today's figure first; the week bar resets the card's own week. */
test('the dashboard\'s Legal card is the Legal tab\'s card under its own name: today\'s figure first on this week, the week\'s on another, and the week bar resets it', () => {
  const app = appSrc();
  const src = /function lgWeekCard_\(lg\)\{[\s\S]*?\n\}\n/.exec(app)[0];
  assert.match(src, /var dash = typeof S === 'object' && !!S && S\.view === 'dashboard';/, 'the flavour is the screen the card is on');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = n => Math.round(Number(n) || 0).toLocaleString('en-US');
  const pct = v => v == null ? '' : Math.round(v) + '%';
  const card = new Function('esc', 'money', 'pct', 'S', src + '\nreturn lgWeekCard_;');
  const onDash = card(esc, money, pct, { view: 'dashboard' }), onLegal = card(esc, money, pct, { view: 'legal' });
  const base = { on: true, customers: 3, owed: 800, recovered: 450, pct: 56.3, tRecovered: 50, today: '2026-07-24', thisWeek: '2026-07-20', since: '2026-06-29' };
  const now = onDash({ ...base, mon: '2026-07-20', sun: '2026-07-26' });
  assert.ok(/<div class="l">Legal recovery<\/div>/.test(now), 'its own name on the dashboard');
  assert.ok(/id="lgRecW">50</.test(now), "this week: today's figure first, as the dashboard always read it");
  assert.ok(/wiki \/ week TZS 450 \(56%\) · 3 wenye notisi \/ noticed · walidaiwa \/ owed TZS 800 · bofya kuona orodha \/ tap for the list/.test(now), 'the week, the noticed customers and the owed beneath, and the tap');
  assert.ok(/data-lgwk="-1"/.test(now) && /data-lgwk="1"[^>]*\sdisabled/.test(now) && /onclick="lgWeekOpen_\(\)"/.test(now), 'the arrows and the tap are the Legal tab\'s own');
  const past = onDash({ ...base, mon: '2026-07-13', sun: '2026-07-19', recovered: 999, pct: 124.9 });
  assert.ok(/Legal recovery — wiki iliyopita \/ past week/.test(past) && /id="lgRecW">125% · 999</.test(past), 'another week: the week\'s figure is the headline (today is no day of it)');
  assert.ok(/2026-07-13 → 2026-07-19 · 3 wenye notisi \/ noticed · walidaiwa \/ owed TZS 800/.test(past) && /Rudi wiki hii \/ Back to this week/.test(past), 'its range, the noticed customers, and a way home');
  const legal = onLegal({ ...base, mon: '2026-07-20', sun: '2026-07-26' });
  assert.ok(/Recovered this week/.test(legal) && /id="lgRecW">56% · 450</.test(legal) && !/wenye notisi/.test(legal), 'the Legal tab\'s card is as it was');
  // The week bar moves the whole screen and resets the card's own week.
  const bar = /function wireWeekBar\(\)\{[\s\S]*?data-week-set[\s\S]*?\n  \}\);/.exec(app)[0];
  assert.equal((bar.match(/delete S\.args\.lgWeek;/g) || []).length, 3, 'the typed date, the two steps and the way home all reset the card');
  // The dashboard view calls the one reset helper and draws the card on the kept week when the refresh is quiet.
  const view = app.slice(app.indexOf('VIEWS.dashboard = function'), app.indexOf('VIEWS.dashboard = function') + 4000);
  assert.ok(/lgWeekReset_\(\);/.test(view) && /lgWeekKept_\(\)\) \|\| d\.legal\)/.test(view));
});

/* THE REMEMBERED SCREEN LEARNS THE CARD'S WEEK (Part 134): the kept reading rides in S.args and the remembered snapshot is told at
   once, so coming back to a tab inside the window finds the chosen week by design, not by the luck of a refresh in flight; and
   the two screens' shared cache can start afresh without undoing each other's remembered week. */
test('the Legal card\'s chosen week rides in the screen\'s own args and its remembered snapshot, not in the shared cache', () => {
  const app = appSrc();
  const kept = /function lgWeekKept_\(\)\{[\s\S]*?\n\}\n/.exec(app)[0];
  assert.match(kept, /var w = \(S\.args && S\.args\.lgWeek\) \|\| '', k = S\.args && S\.args\.lgLegal;/);
  assert.match(kept, /return w && k && k\.mon === w && Date\.now\(\) - \(Number\(S\.args\.lgAt\) \|\| 0\) < 120000 \? k : null;/);
  assert.ok(!/LGW_\.c/.test(kept), 'the kept week never reads the shared cache');
  const paint = /function lgWeekPaint_\(lg\)\{[\s\S]*?\n\}\n/.exec(app)[0];
  assert.match(paint, /if \(S\.args\) \{ S\.args\.lgLegal = lg; S\.args\.lgAt = Date\.now\(\); \}/);
  assert.match(paint, /var snap = \(typeof VC === 'object' && VC && VC\.store\) \? VC\.store\[VC\.key\] : null;\n  if \(snap\) \{ snap\.head = HEAD; snap\.args = JSON\.parse\(JSON\.stringify\(S\.args \|\| \{\}\)\); \}/);
  // RUN: a paint tells the live args and the remembered snapshot; a kept week is served from the args alone.
  const S = { args: { lgWeek: '2026-07-13' } }, VC = { key: 'dashboard|', store: { 'dashboard|': { head: 'old', args: {} } } };
  const doc = { getElementById: () => null, activeElement: null, querySelector: () => null };
  const run = new Function('S', 'VC', 'document', 'esc', 'money', 'pct', 'LGW_', 'HEAD',
    /function lgWeekCard_\(lg\)\{[\s\S]*?\n\}\n/.exec(app)[0] + kept + paint
    + '\nlgWeekPaint_({ on: true, mon: "2026-07-13", sun: "2026-07-19", thisWeek: "2026-07-20", recovered: 7, owed: 10, pct: 70 });'
    + '\nreturn { kept: lgWeekKept_(), snapHead: VC.store["dashboard|"].head, snapArgs: VC.store["dashboard|"].args };');
  const out = run(S, VC, doc, s => String(s), n => String(n), v => v + '%', { c: {} }, '<!--lgw-->x<!--/lgw-->');
  assert.equal(out.kept && out.kept.mon, '2026-07-13', 'the kept reading is the one just painted');
  assert.equal(out.snapArgs.lgWeek, '2026-07-13'); assert.equal(out.snapArgs.lgLegal.recovered, 7, 'the snapshot carries the reading');
  assert.ok(/data-mon="2026-07-13"/.test(out.snapHead), 'and the patched HEAD');
  S.args.lgWeek = '2026-07-06';
  assert.equal(run(S, VC, doc, s => String(s), n => String(n), v => v + '%', { c: {} }, 'x').kept, null, 'a reading of another week is not served as the kept one');
});

/* WHAT THE SERVER SAID, NOT WHAT WAS PRESSED (23 Nov 2026, handbook Part 135): "From next time, when finance manager closes advance request
   window - even approvals should be disabled so that people cant approve when he's already proceeding with already approved requests in
   time" -- the owner. The server already refused a decision in a finalized month, but the advance desk's drawer, and the leave desk's,
   told the approver "Approved" or "Disapproved" whatever the answer was: a refused save comes back as updated 0 with its reason in
   `skipped`, and the toast ignored it. The real drawers and the real bulk saves are RUN here. */
test('the advance and leave drawers and bulk saves say NOT saved when the server saved nothing -- a refusal is never "Approved" or "Disapproved" (Part 135)', async () => {
  const flush = () => new Promise(r => setTimeout(r, 0));
  for (const [file, drawerFn, bulkFn, ids] of [
    ['advance.js', 'advDecideDrawer_', 'advBulk_', { ok: 'advdOk', no: 'advdNo', cmt: 'advdCmt', bulkCom: 'advBulkCom', many: ['advApproveMany', 'advRejectMany'] }],
    ['leave.js', 'leaveDecideDrawer_', 'leaveBulk_', { ok: 'lvdOk', no: 'lvdNo', cmt: 'lvdCmt', bulkCom: 'lvBulkCom', many: ['lvApproveMany', 'lvRejectMany'] }]]) {
    const mod = readFileSync(join(PUBLIC, 'mod', file), 'utf-8');
    const drawerSrc = new RegExp('function ' + drawerFn + '\\(r, decidable, closedNote\\)\\{[\\s\\S]*?\\n\\}\\n').exec(mod)[0];
    const bulkSrc = new RegExp('function ' + bulkFn + '\\(approval\\)\\{[\\s\\S]*?\\n\\}\\n').exec(mod)[0];
    const refused = { updated: 0, approved: 0, disapproved: 0, skipped: ['BEN: closed -- this month is finalized'] };
    // ONE REQUEST, in the drawer.
    const one = async (answer, which) => {
      const toasts = [], els = {}, calls = [], after = [];
      const el = id => (els[id] = els[id] || { value: id === ids.cmt ? 'sawa' : '', disabled: false });
      const f = new Function('esc', 'drawer', '$', 'srv', 'toast', 'closeDrawer', 'render', 'advExpired_', 'leaveExpired_', 'money', drawerSrc + '\nreturn ' + drawerFn + ';')(
        s => String(s == null ? '' : s), () => {}, sel => el(String(sel).replace('#', '')),
        (name, args) => { calls.push([name, args]); return Promise.resolve(answer); },
        (msg, bad) => toasts.push([String(msg), !!bad]), () => after.push('closed'), () => after.push('rendered'), () => false, () => false, n => String(n));
      f({ id: 'r1', staff_name: 'BEN', approval: 'Pending' }, true);
      el(which === 'Approved' ? ids.ok : ids.no).onclick();
      await flush();
      return { toasts, calls, after };
    };
    for (const which of ['Approved', 'Disapproved']) {
      const r = await one(refused, which);
      assert.equal(r.calls.length, 1, file + ' ' + which + ': one call');
      assert.deepEqual(r.toasts, [['Haikuhifadhiwa / NOT saved: BEN: closed -- this month is finalized', true]], file + ' ' + which + ': a refusal says NOT saved, why, and as an error');
      assert.deepEqual(r.after, ['closed', 'rendered'], file + ': the drawer closes and the screen is read again, so the closed month shows');
    }
    assert.deepEqual((await one({ updated: 1, approved: 1, disapproved: 0, skipped: [] }, 'Approved')).toasts, [['Imeidhinishwa / Approved', false]]);
    assert.deepEqual((await one({ updated: 1, approved: 0, disapproved: 1, skipped: [] }, 'Disapproved')).toasts, [['Imekataliwa / Disapproved', false]]);
    assert.deepEqual((await one({ updated: 1, approved: 1, disapproved: 0, skipped: ['x'] }, 'Approved')).toasts, [['Imeidhinishwa / Approved · x', false]], 'a save with a side note keeps both');
    assert.match((await one({}, 'Approved')).toasts[0][0], /^Haikuhifadhiwa \/ NOT saved: hakuna ombi lililobadilishwa \/ nothing was changed$/, 'an answer that says nothing saved is never taken for a save');
    // MANY TICKS, one save.
    const many = async answer => {
      const toasts = [], els = {};
      const el = id => (els[id] = els[id] || { value: '', disabled: false });
      const f = new Function('pickList_', 'toast', '$', 'confirm', 'document', 'srv', 'pickClear_', 'render', bulkSrc + '\nreturn ' + bulkFn + ';')(
        () => ['r1', 'r2'], (msg, bad) => toasts.push([String(msg), !!bad]), sel => el(String(sel).replace('#', '')), () => true,
        { getElementById: id => el(id) }, () => Promise.resolve(answer), () => {}, () => {});
      f('Approved'); await flush();
      return toasts.filter(t => !/^Inahifadhi/.test(t[0]));
    };
    assert.deepEqual(await many(refused), [['Haikuhifadhiwa / NOT saved: hakuna ombi lililobadilishwa / no request was changed · BEN: closed -- this month is finalized.', true]], file + ': nothing saved says so');
    assert.deepEqual(await many({ updated: 2, approved: 2, disapproved: 0, skipped: [] }), [['Imehifadhiwa / Saved: 2 approved, 0 disapproved.', false]], file + ': a save is as it was');
  }
});

/* THE MONTH'S FINALIZED STATE IS READ FRESH BY EVERYTHING THAT DECIDES OR FILES OR WRITES IT (Part 135): a settings memo lives 20 seconds on every
   server instance and a write drops only the writer's own, so a decision or a request that read the memo could be saved after the finance
   manager had closed the month. The four functions below read settingFresh_ and none of them reads the key through the memo. */
test('advance: decisions, new requests, Finalize and Reopen read the month state fresh (settingFresh_), never through the 20-second settings memo (Part 135)', () => {
  const core = readFileSync(new URL('../api/_lib/portal-core.js', import.meta.url).pathname, 'utf8');
  const strip = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');
  const body = name => { const at = core.indexOf('async function ' + name + '('); assert.ok(at > 0, name + ' exists'); return strip(core.slice(at, core.indexOf('\n}\n', at))); };
  for (const fn of ['advDecide', 'advRequest', 'advFinalize', 'advReopen']) {
    const b = body(fn);
    // advRequest reads the month with its two amounts settings in ONE fresh query since Part 206 (settingsFresh_, three keys); the others read the one key
    const fresh = fn === 'advRequest' ? /settingsFresh_\(db, \[ADV_AMOUNTS_KEY, ADV_AMOUNTS_ROLES_KEY, ADV_MONTHS_KEY\]\)/.test(b) && /const monthsRaw = fresh\[ADV_MONTHS_KEY\];/.test(b)
      : /settingFresh_\(db, ADV_MONTHS_KEY\)/.test(b);
    assert.ok(fresh, fn + ' reads the month state fresh');
    assert.ok(!/settingGet\(db, ADV_MONTHS_KEY\)/.test(b) && !/cfg\.get\(ADV_MONTHS_KEY/.test(b) && !/settingsMemo_\(/.test(b), fn + ' does not read it through the memo');
    // a failed read is no reason to refuse a decision (Part 135): none of these four ever asks for strict
    assert.ok(!/\{ strict: true \}/.test(b), fn + ' does not ask for strict');
  }
  // settingsFresh_ (Part 206): the keys asked for, in one query straight from the database; the memo is told; a failed read falls back to the memo
  const many = strip(core.slice(core.indexOf('async function settingsFresh_('), core.indexOf('\n}\n', core.indexOf('async function settingsFresh_('))));
  assert.ok(/db\.from\('settings'\)\.select\('key, value'\)\.in\('key', want\)/.test(many), 'several rows by their keys, straight from the database, in one query');
  // (Part 206, addendum 1: a WRITE that stands on the read asks for `strict`, and then a failed read is a failure said in words; every other reader falls back as before)
  assert.ok(/settingsCachePut_\(db, k, v\)/.test(many) && /catch \(e\)\s*\{\s*if \(strict\) throw settingsUnread_\(\);\s*return settingsMemo_\(db, want\);/.test(many), 'the memo is told what was read, and a failed read falls back to it');
  const fresh = strip(core.slice(core.indexOf('async function settingFresh_('), core.indexOf('\n}\n', core.indexOf('async function settingFresh_('))));
  assert.ok(/db\.from\('settings'\)\.select\('value'\)\.eq\('key', String\(key\)\)\.limit\(1\)/.test(fresh), 'one row by its key, straight from the database');
  assert.ok(/settingsCachePut_\(db, key, v\)/.test(fresh) && /catch \(e\)\s*\{\s*if \(strict\) throw settingsUnread_\(\);\s*return settingGet\(db, key\);/.test(fresh), 'the memo is told what was read, and a failed read falls back to it (never a refused decision)');
  // only a WRITE that is itself written back whole asks for strict (Part 206, addendum 1): the advance amounts' own save and clear, scoped to their own bodies so an
  // unrelated feature's later, equally legitimate use of the same pattern (the accommodation benchmark, Part 218) can never make this assertion drift.
  for (const fn of ['advAmountsSave', 'advAmountsRoleClear']) {
    assert.equal((body(fn).match(/\{ strict: true \}/g) || []).length, 1, fn + ' asks for strict exactly once');
  }
});

/* ===================================================================================================================
   WHAT wireForms() MAY DO NOW THAT EVERY PAINT RUNS IT (handbook Part 133; tools/browser-checks/portal-repaint-wiring.mjs is the same
   thing in a real browser, on every screen that loads).

     #776 (Part 129) moved wireForms() -- the head's own buttons and boxes: Teams & Staff, Legal, PMO deductions, Complaints,
     Restructuring, HR staff, Adjust, the Imprest request form and approval -- into paintNow_() and paintHeadOnly(), so a table
     search, a sort, a filter and the hints answer that repaints the list three seconds after sign-in (tipsStart) no longer leave
     those elements new and unwired. It is now run once per keystroke, so what it may do is held here: it ATTACHES, and it starts
     nothing. The pin of the two draw functions is #776's own test above; these RUN them. */
const stripComments_ = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');
const topFn_ = (src, name) => { const m = new RegExp('function ' + name + '\\([^)]*\\)\\{[\\s\\S]*?\\n\\}\\n').exec(src); assert.ok(m, 'function ' + name + ' is where it was'); return m[0]; };

test('RUN: a full draw and a repaint each wire the screen exactly once, in the order the first draw always had', () => {
  const app = appCore();
  const src = ['paint', 'paintNow_', 'drawView_'].map(n => topFn_(app, n)).join('\n') + '\n' + /function paintHeadOnly\(\)\{[^\n]*\}\n/.exec(app)[0];
  const log = [];
  const rec = n => () => { log.push(n); };
  const ctx = {
    S: { cols: [{ key: 'a' }], rows: [{ a: 1 }], foldMain: '', foot: '' }, HEAD: '<p>head</p>', ONROW: null,
    $: () => ({ set innerHTML(v) { log.push('innerHTML'); } }), sorted: r => r, filtered: () => [{ a: 1 }], tableSearchHtml_: () => '', tableHtml: () => '', fold_: () => '', esc: String, t: k => k,
    wireTable: rec('wireTable'), wireTableSearch: rec('wireTableSearch'), wireBar: rec('wireBar'), wireOfficerFind: rec('wireOfficerFind'), wireForms: rec('wireForms'),
    groupBar_: () => { log.push('groupBar_'); return ''; },
    bpWire_: rec('bpWire_'), imprestOpenDeepLink_: rec('imprestOpenDeepLink_'),
    document: { querySelector: () => null }, window: { bpWire_: true, scrollY: 0, scrollTo() {} },
  };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  const LIST = ['groupBar_', 'innerHTML', 'wireTable', 'wireTableSearch', 'wireBar', 'wireOfficerFind', 'wireForms'];   // the bar of a group (Part 256) is asked for once per paint, before the screen is written
  const seq = f => { log.length = 0; f(); return log.slice(); };
  assert.deepEqual(seq(() => ctx.paint(true)), LIST, 'a repaint (a keystroke in the table search, a sort, the hints) wires the whole screen again, forms last');
  assert.deepEqual(seq(() => ctx.paint()), LIST, 'and so does a paint that keeps no scroll position');
  assert.deepEqual(seq(() => ctx.drawView_()), LIST.concat(['bpWire_', 'imprestOpenDeepLink_']), 'a full draw of a screen with a table wires once and then runs what it always ran');
  ctx.S.cols = [];
  assert.deepEqual(seq(() => ctx.drawView_()), ['groupBar_', 'innerHTML', 'wireBar', 'wireForms', 'bpWire_', 'imprestOpenDeepLink_'], 'a full draw of a screen with no table: the head, the bar, the forms');
});

/* wireForms() on a stand-in page, built from what the function itself looks up. The calls that START something (a timer, a request, a
   redraw, a drawer, a confirm box, a focus) are recorded rather than defined away; every other name a handler uses is left undefined, so a
   call of those at wiring time is a ReferenceError and fails the run. */
function wireFormsStandIn_() {
  const code = stripComments_(topFn_(appCore(), 'wireForms'));
  // an id is looked up by its literal, or by the first of a pair in a list the function walks (the letterhead links, today's recovery card: [['lgRecT', 'today']])
  const ids = [...new Set([...code.matchAll(/getElementById\('([A-Za-z0-9_]+)'\)/g), ...code.matchAll(/\[\s*'([A-Za-z][A-Za-z0-9_]*)'\s*,\s*'[^']*'\s*\]/g)].map(m => m[1]))];
  const sels = [...new Set([...code.matchAll(/querySelectorAll\('([^']+)'\)/g)].map(m => m[1]))];
  const started = [];
  class El {
    constructor(attrs) { this.attrs = { ...attrs }; this.style = {}; this.value = ''; this.textContent = ''; this.title = ''; this.disabled = false; this.checked = false; this.selectedOptions = []; this.card = null; }
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    hasAttribute(k) { return k in this.attrs; }
    closest() { return this.card; }
    querySelectorAll() { return []; }
    focus() { started.push('focus'); }
  }
  const makePage = () => {
    const byId = {}, bySel = {}, all = [];
    ids.forEach(id => { const e = new El({ id }); byId[id] = e; all.push(e); });
    if (byId.lgRecT) { byId.lgRecT.card = new El({}); all.push(byId.lgRecT.card); }
    sels.forEach(s => { const attr = (/\[([a-z-]+)/.exec(s) || [])[1] || 'x'; bySel[s] = [0, 1].map(i => { const e = new El({ [attr]: attr === 'name' ? 'pp_IMPREST' : 'v' + i }); all.push(e); return e; }); });
    return { all, byId, bySel, document: { getElementById: id => byId[id] || null, querySelectorAll: s => bySel[s] || [], querySelector: () => null } };
  };
  const ctx = { S: { workspace: 'hopepmo' }, window: { hopeSecrets: () => started.push('hopeSecrets') }, money: n => String(n) };
  ['setTimeout', 'setInterval', 'fetch', 'srv', 'render', 'go', 'paint', 'drawer', 'toast', 'confirm'].forEach(n => { ctx[n] = () => { started.push(n); return { then() { return this; }, catch() { return this; } }; }; });
  vm.createContext(ctx);
  const run = pg => { started.length = 0; ctx.document = pg.document; vm.runInContext(code + '\nwireForms();', ctx); return started.slice(); };
  const signature = pg => pg.all.map((e, i) => i + ':' + (e.attrs.id || Object.values(e.attrs).join('/')) + ':' + Object.keys(e).filter(k => /^on/.test(k) && typeof e[k] === 'function').sort().join('+')
    + ':' + (e.attrs.role || '') + '/' + (e.attrs.tabindex || '') + '/' + (e.style.cursor || '') + '/' + e.title).join('\n');
  return { ids, sels, ctx, makePage, run, signature, started };
}

test('RUN: wireForms() attaches every head button and box, attaches them again the same on a rebuilt page, and starts nothing (Part 133)', () => {
  const w = wireFormsStandIn_();
  const clickable = ['newAgent', 'newRole', 'newTeam', 'newComplaint', 'newDeduction', 'dedReport', 'advSubmit', 'newAdvStaff', 'newRestructure',
    'newNotice', 'lgLogo', 'lgStamp', 'lgSign', 'lgWho', 'lgTitle', 'lgPhone', 'sgOfficerLoc', 'soToggle', 'hlToggle', 'newSetting', 'newCode', 'adjSave', 'newOfficer', 'imqSend', 'imqSetRateBtn', 'rlAdd', 'ppSave'];
  for (const id of clickable) assert.ok(w.ids.includes(id), id + ' is still looked up by wireForms()');
  assert.ok(w.sels.length >= 9, 'and so are its attribute selectors (the agent, role, code, officer and setting rows; the imprest chips and rates)');
  const page1 = w.makePage();
  const started1 = w.run(page1);
  assert.deepEqual(started1.filter(x => x !== 'hopeSecrets'), [], 'wiring a screen starts nothing -- no timer, request, redraw, drawer, confirm box or focus: it is run once per keystroke in a table search');
  assert.ok(started1.includes('hopeSecrets'), 'an access-code box drawn by the screen is masked');
  for (const id of clickable) assert.equal(typeof page1.byId[id].onclick, 'function', id + ' answers a click');
  assert.ok(page1.bySel['[data-agent]'].every(e => typeof e.onclick === 'function') && page1.bySel['[data-impq]'].every(e => typeof e.onclick === 'function'), 'every row and chip the selectors reach answers a click');
  assert.ok(!('[data-staff]' in page1.bySel) && !w.ids.includes('newStaff'), 'the staff-by-person card is gone: nothing looks up its button or its rows (the owner, 24 Nov 2026)');
  const card = page1.byId.lgRecT.card;
  assert.ok(card.attrs.role === 'button' && card.attrs.tabindex === '0' && card.style.cursor === 'pointer' && /Tap for the list/.test(card.title) && typeof card.onclick === 'function' && typeof card.onkeydown === 'function',
    'today\'s recovery card is dressed (a button, a tab stop, the pointer, its title) and answers a click and a key');
  const sig1 = w.signature(page1);
  // the page is rebuilt (a repaint) and wired again: the same, and still nothing started
  const page2 = w.makePage();
  const started2 = w.run(page2);
  assert.deepEqual(started2, started1, 'a second wiring does what the first did and nothing more');
  assert.equal(w.signature(page2), sig1, 'on a rebuilt page every element has what it had the first time');
  // the same page wired a third time (an element that is still there when a repaint comes): the same again, nothing piled up
  assert.deepEqual(w.run(page2), started1, 'and a third wiring of the same page starts nothing either');
  assert.equal(w.signature(page2), sig1, 'and leaves it as it was');
});

test('wireForms() is a list of attachments that may be run once per keystroke: what it calls by name, and what it may not use, are pinned, and nothing else calls it (Part 133)', () => {
  const code = stripComments_(topFn_(appCore(), 'wireForms'));
  // one definition and two callers, in the page and in every module: a screen's wiring is never done by hand somewhere new
  assert.equal((stripComments_(appSrc()).match(/\bwireForms\(\)/g) || []).length, 3, 'wireForms() is the definition and the two draw functions, and nothing else');
  assert.ok(!/\baddEventListener\b/.test(code), 'no listener on the document or the window: one would be added again at every repaint (wireBar guards its own with window.__teamPickDoc)');
  assert.ok(!/\b(setInterval|requestAnimationFrame|MutationObserver|IntersectionObserver|sendBeacon|XMLHttpRequest)\b/.test(code), 'nothing that keeps running after the wiring');
  // The calls it makes by name, once each per wiring. A new one is welcome -- when it is safe to run at every repaint: say so by adding it here.
  const called = [...new Set([...code.matchAll(/\b(wire[A-Za-z_]*|hopeSecrets|adjHint|recalc)\(/g)].map(m => m[1]))].filter(n => n !== 'wireForms').sort();
  assert.deepEqual(called, ['adjHint', 'hopeSecrets', 'recalc', 'wireAcRole_', 'wireAccomBench_', 'wireClaudian_', 'wireLnAssessPlan_', 'wireLnCs_', 'wireLnFinance_', 'wireLnGm_', 'wireLnReversals_'],
    'wireForms() calls ' + called.join(', ') + ': each of them must be safe to run at every repaint (an assignment to elements that are on the page now, a write that reads the page), '
    + 'not a timer, a request, a listener or a focus -- then add the name to this list');
});

test('a letterhead link on the Legal tab loads the admin module its form lives in, and says so if it cannot (Part 133)', async () => {
  const w = wireFormsStandIn_();
  const page = w.makePage();
  w.run(page);
  const ev = { preventDefault() { ev.prevented = true; } };
  const asked = [], told = [];
  page.byId.lgWho.attrs['data-val'] = 'RHOBI';
  // the module loads: settingForm is asked for the setting this link is for, with the value the link carries
  w.ctx.modLoad_ = n => { asked.push('load ' + n); return Promise.resolve(); };
  w.ctx.settingForm = (k, v) => asked.push('form ' + k + ' ' + v);
  w.ctx.toast = (m, bad) => told.push([m, !!bad]);
  page.byId.lgWho.onclick(ev); await new Promise(r => setImmediate(r));
  assert.ok(ev.prevented, 'the link does not navigate');
  assert.deepEqual(asked, ['load admin', 'form LEGAL_SIGNATORY RHOBI'], 'the module is asked for first, and the form after it');
  // the module cannot be fetched: the loader's own words are said, and no form is opened on a function that is not there
  asked.length = 0;
  w.ctx.modLoad_ = () => Promise.reject(new Error('This screen did not load (admin).'));
  page.byId.lgLogo.onclick(ev); await new Promise(r => setImmediate(r));
  assert.deepEqual(asked, [], 'nothing is opened');
  assert.deepEqual(told, [['This screen did not load (admin).', true]], 'and the failure is said, as an error');
  // pinned in the source: no letterhead link calls settingForm bare
  const app = appCore();
  const at = app.indexOf("[['lgLogo','BRAND_LOGO']");
  const block = stripComments_(app.slice(at, app.indexOf('/* Closing the system turns', at)));
  assert.ok(/modLoad_\('admin'\)\.then\(function\(\)\{ settingForm\(p\[1\], val\); \}/.test(block) && !/ev\.preventDefault\(\); settingForm\(/.test(block), 'the handler loads the admin module before it calls settingForm');
  assert.ok(!/var BUILD = '2026-11-23-e'/.test(app), 'BUILD moved');
});

/* LEGAL RECOVERY BY PHONE, ON THE PAGE (24 Nov 2026, handbook Part 139; the server side is test/legal-phone.test.mjs).
     "Legal officers should be added another card of legal recovery by phone" ... "that card will be able to go forward and backward as
      usual, so that we always get legal recovery of both demand notices and call recovery -- and find a way to include recovery by phone
      of legal recovery in the sdame legal recovery slide at presentation" -- the owner, 23 Nov 2026.
   The second card is the notices card's twin: one reading, one week, the same arrows; a tap opens its own list. The builders are RUN. */
const lgEsc_ = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const lgMoney_ = n => Math.round(Number(n) || 0).toLocaleString('en-US');
const lgPct_ = v => v == null ? '' : Math.round(v) + '%';
const lgFn_ = (app, name, args) => { const m = new RegExp('function ' + name + '\\(' + args + '\\)\\{[\\s\\S]*?\\n\\}\\n').exec(app); assert.ok(m, name + ' is on the page'); return m[0]; };
const LG_PHONE = { on: true, note: null, recovered: 55000, owed: 350000, pct: 15.7, tRecovered: 45000, tOwed: 170000, tPct: 26.5, spoken: 5, customers: 4, paid: 3,
  tSpoken: 3, tPaid: 2, waiting: 1, noticed: 1, noticedRecovered: 40000, stampedAt: '2026-07-24T08:55:00Z', first: '2026-07-15' };
const LG_BASE = { on: true, customers: 3, owed: 800, recovered: 450, pct: 56.3, tRecovered: 50, today: '2026-07-24', thisWeek: '2026-07-20', since: '2026-07-13' };

test('the Legal tab carries a second card, recovery by phone: drawn with the notices card from one reading, the same week arrows, its own tap, and no figure until db/RUN-ME-089 is run (Part 139)', () => {
  const app = appSrc();
  const src = lgFn_(app, 'lgWeekCard_', 'lg') + lgFn_(app, 'lgPhoneCard_', 'lg');
  const mk = view => new Function('esc', 'money', 'pct', 'S', src + '\nreturn lgWeekCard_;')(lgEsc_, lgMoney_, lgPct_, { view });
  const onLegal = mk('legal'), onDash = mk('dashboard');
  const two = html => html.split(/(?=<div class="kpi tap lgwk)/);
  const disabled = (html, n) => new RegExp('data-lgwk="' + n + '"[^>]*\\sdisabled').test(html);
  // THIS WEEK: two cards, one of each, the notices card first and as it was.
  const now = onLegal({ ...LG_BASE, mon: '2026-07-20', sun: '2026-07-26', phone: LG_PHONE });
  const [wk, ph] = two(now);
  assert.equal(two(now).length, 2); assert.ok(/id="lgWkCard"/.test(wk) && !/lgPhCard/.test(wk) && /id="lgPhCard"/.test(ph) && !/lgWkCard/.test(ph), 'the notices card, then the phone card');
  assert.equal(wk, mk('legal')({ ...LG_BASE, mon: '2026-07-20', sun: '2026-07-26' }), 'the notices card is drawn exactly as it is without the phone reading');
  assert.match(ph, /<div class="l">Kwa simu wiki hii \/ Recovered by phone this week<\/div>/);
  assert.match(ph, /<div class="v good" id="lgPhV">16% · 55,000<\/div>/, 'the week\'s share and figure');
  assert.match(ph, /2026-07-20 → 2026-07-26 · 4 wateja wa DC 2\+ waliozungumzwa \/ customers at DC 2\+ spoken to · 3 walilipa \/ paid · walidaiwa \/ owed TZS 350,000 · leo \/ today TZS 45,000 · 1 wanasubiri faili la jioni \/ waiting for the later file · bofya kuona orodha \/ tap for the list/);
  assert.ok(/onclick="lgPhoneOpen_\(\)"/.test(ph) && /onkeydown="lgPhoneKey_\(event\)"/.test(ph) && /role="button" tabindex="0"/.test(ph), 'a tap, Enter or Space opens ITS list');
  assert.ok(/onclick="return lgWeekStep_\(-1, event\)"/.test(ph) && /onclick="return lgWeekStep_\(1, event\)"/.test(ph), 'its arrows are the notices card\'s own stepper: one week for both');
  assert.ok(!disabled(ph, -1) && disabled(ph, 1), 'this week: back on (the phone table reaches last week), forward off');
  assert.ok(!/kpi tap lgwk on/.test(ph) && !/Rudi wiki hii/.test(ph));
  // A PAST WEEK: lit, a way home, no "today"; the floor stops the backward arrow.
  const [, past] = two(onLegal({ ...LG_BASE, mon: '2026-07-13', sun: '2026-07-19', phone: { ...LG_PHONE, recovered: 7000, owed: 120000, pct: 5.8, customers: 1, paid: 1, waiting: 0, tRecovered: 0 } }));
  assert.ok(/kpi tap lgwk on" id="lgPhCard"/.test(past) && /Kwa simu wiki iliyopita \/ Recovered by phone, past week/.test(past) && /id="lgPhV">6% · 7,000</.test(past));
  assert.ok(/class="lgwkhome" onclick="return lgWeekStep_\(0, event\)"/.test(past) && !/leo \/ today/.test(past) && !/wanasubiri/.test(past), 'a way home, and no "today" on a week today is not in');
  assert.ok(disabled(past, -1) && !disabled(past, 1), 'the first week there is anything to read: backward off, forward on');
  // A week BEFORE the table's first day, and a table that holds nothing yet: said, never a row of noughts read as "nobody paid".
  const [, before] = two(onLegal({ ...LG_BASE, since: '2026-06-29', mon: '2026-07-06', sun: '2026-07-12', phone: { ...LG_PHONE, recovered: 0, owed: 0, pct: null, customers: 0, paid: 0, waiting: 0 } }));
  assert.match(before, /2026-07-06 → 2026-07-12 · hakuna rekodi kabla ya \/ nothing recorded before 2026-07-15 · bofya/); assert.match(before, /id="lgPhV">0</);
  const [, empty] = two(onLegal({ ...LG_BASE, mon: '2026-07-20', sun: '2026-07-26', phone: { on: true, recovered: 0, owed: 0, pct: null, customers: 0, paid: 0, first: null } }));
  assert.match(empty, /bado hakuna rekodi \/ nothing recorded yet/);
  // NOT RUN YET: the server's words (as text), no figure, no arrows on this card; the notices card keeps its own.
  const offHtml = onLegal({ ...LG_BASE, mon: '2026-07-20', sun: '2026-07-26', phone: { on: false, note: 'run <b>db/RUN-ME-089</b> in the SQL editor' } });
  const [wkOff, off] = two(offHtml);
  assert.match(off, /id="lgPhS">run &lt;b&gt;db\/RUN-ME-089&lt;\/b&gt; in the SQL editor<\/div>/, 'the note is drawn as text');
  assert.match(off, /<div class="v" id="lgPhV">—<\/div>/, 'a dash: never a nought');
  assert.ok(disabled(off, -1) && disabled(off, 1) && !disabled(wkOff, -1), 'nothing to step through here; the notices card still steps');
  const [, failed] = two(onLegal({ ...LG_BASE, mon: '2026-07-20', sun: '2026-07-26', phone: { on: null, note: 'could not be read just now; try again' } }));
  assert.ok(/could not be read just now/.test(failed) && /id="lgPhV">—</.test(failed) && disabled(failed, -1));
  // The dashboard keeps ONE card, and a reading with no phone part (an older answer) draws one card.
  assert.ok(!/lgPhCard/.test(onDash({ ...LG_BASE, mon: '2026-07-20', sun: '2026-07-26', phone: LG_PHONE })), 'the dashboard\'s flavour stays one card');
  assert.ok(!/lgPhCard/.test(onLegal({ ...LG_BASE, mon: '2026-07-20', sun: '2026-07-26' })));
  // The tap opens the phone list of the week the cards are on.
  assert.match(app, /function lgPhoneOpen_\(\)\{\n  var card = document\.getElementById\('lgWkCard'\);\n  legalRecoveriesDrawer_\('week', card \? card\.getAttribute\('data-mon'\) \|\| '' : '', null, 'phone'\);\n\}/);
});

test('an arrow press replaces BOTH Legal cards together, in the page and in HEAD, leaves no second copy, and gives the focus back to the same arrow of the same card (Part 139)', () => {
  const app = appSrc();
  const src = lgFn_(app, 'lgWeekCard_', 'lg') + lgFn_(app, 'lgPhoneCard_', 'lg') + lgFn_(app, 'lgWeekPaint_', 'lg');
  const run = (focusIn, focusOn, lg, withTwin = true) => {
    const page = { html: null, removed: [], focused: null };
    const el = id => ({ id, contains: x => !!x && x.owner === id, parentNode: { removeChild: e => page.removed.push(e.id) },
      set outerHTML(v) { page.html = v; }, focus() { page.focused = id; },
      querySelector: sel => { const n = /data-lgwk="(-?\d)"/.exec(sel)[1]; const part = page.html.split(/(?=<div class="kpi tap lgwk)/).find(h => h.includes('id="' + id + '"')) || '';
        return { disabled: new RegExp('data-lgwk="' + n + '"[^>]*\\sdisabled').test(part), focus() { page.focused = id + ':' + n; } }; } });
    const document = { activeElement: focusIn ? { owner: focusIn, getAttribute: () => focusOn } : null,
      getElementById: id => (page.html === null ? (id === 'lgWkCard' || (id === 'lgPhCard' && withTwin) ? el(id) : null) : (page.html.includes('id="' + id + '"') ? el(id) : null)) };
    const S = { view: 'legal', args: {} };
    const out = new Function('S', 'VC', 'document', 'esc', 'money', 'pct', 'HEAD', src + '\nlgWeekPaint_(LG);\nreturn HEAD;'.replace('LG', JSON.stringify(lg)))(S, null, document, lgEsc_, lgMoney_, lgPct_, '<div class="kpis">a<!--lgw-->OLD PAIR<!--/lgw--></div>');
    return { page, head: out, S };
  };
  const lg = { ...LG_BASE, mon: '2026-07-13', sun: '2026-07-19', phone: { ...LG_PHONE, recovered: 7000 } };
  // The reader pressed the PHONE card's backward arrow: the old twin goes, the pair comes back, the focus returns to that arrow.
  const a = run('lgPhCard', '-1', { ...lg, since: '2026-06-29' });
  assert.deepEqual(a.page.removed, ['lgPhCard'], 'the old phone card is taken out before the pair is put back: never two of them');
  assert.equal((a.page.html.match(/id="lgWkCard"/g) || []).length, 1); assert.equal((a.page.html.match(/id="lgPhCard"/g) || []).length, 1);
  assert.equal(a.page.focused, 'lgPhCard:-1', 'the focus is back on the phone card\'s backward arrow');
  assert.ok(/<!--lgw-->[\s\S]*id="lgWkCard"[\s\S]*id="lgPhCard"[\s\S]*<!--\/lgw-->/.test(a.head) && !/OLD PAIR/.test(a.head), 'HEAD holds both cards between the markers, so a table repaint brings the same week back');
  assert.equal(a.S.args.lgLegal.phone.recovered, 7000, 'and the reading the remembered screen keeps has the phone part');
  // The arrow that was pressed is now off (the floor): the focus goes to its card, not to nowhere.
  assert.equal(run('lgPhCard', '-1', lg).page.focused, 'lgPhCard');
  // The notices card's arrow keeps its own focus, as before.
  assert.equal(run('lgWkCard', '1', lg).page.focused, 'lgWkCard:1');
  // A page that had no phone card yet (the first paint after the file was run) gains it without removing anything.
  const c = run('lgWkCard', 'card', lg, false);
  assert.deepEqual(c.page.removed, []); assert.equal((c.page.html.match(/id="lgPhCard"/g) || []).length, 1); assert.equal(c.page.focused, 'lgWkCard');
  // Both cards dim while an answer is on its way.
  const go = lgFn_(app, 'lgWeekGo_', 'target, mon');
  assert.match(go, /var dim = function\(v\)\{ \['lgWkCard', 'lgPhCard', 'lgGrand'\]\.forEach\(function\(id\)\{ var c = document\.getElementById\(id\); if \(c\) c\.style\.opacity = v; \}\); \};/, 'all the week\'s cards dim together (the third, the grand card, since Part 149)');
  assert.equal((go.match(/dim\(''\);/g) || []).length, 2, 'and both come back, on an answer and on a failure');
});

test('the list behind the phone card: the same drawer on a second kind, the same week bar, who spoke on whose number, and the file\'s name until it is run (Part 139)', () => {
  const app = appSrc();
  const dr = lgFn_(app, 'legalRecoveriesDrawer_', 'period, weekOf, focusArrow, kind');
  assert.match(dr, /var week = period === 'week', ph = week && kind === 'phone';/);
  assert.match(dr, /if \(ph\) return lgPhoneList_\(d, title, when, focusArrow\);/, 'the phone list is drawn from the SAME answer and after the same checks (a stale answer paints nothing, the cards are painted first)');
  assert.ok(dr.indexOf('lgWeekPaint_(d.legal);') < dr.indexOf('if (ph) return lgPhoneList_') && dr.indexOf('if (stale()) return;') < dr.indexOf('if (ph) return lgPhoneList_'));
  assert.match(dr, /legalRecoveriesDrawer_\('week', n === 0 \? '' : addDays\(LGW_\.lastList\.weekOf, 7 \* n\), el\.getAttribute\('data-lgwd'\), kind\);/, 'a failed step of the phone list steps the phone list again');
  const bar = lgFn_(app, 'lgWeekBar_', 'd, ph');
  assert.match(bar, /var off = ph \? !\(lg\.phone && lg\.phone\.on === true\) : d\.on === false;/, 'the phone list\'s arrows work whenever the phone card does');
  // RUN the list.
  const src = lgFn_(app, 'lgPhoneList_', 'd, title, when, focusArrow') + lgFn_(app, 'lgPhoneRows_', 'd') + lgFn_(app, 'lgPhoneCols_', '') + lgFn_(app, 'lgPhoneSub_', 'd, rows, all') + lgFn_(app, 'lgPhoneBoardTitle_', 'd') + lgFn_(app, 'lgPhoneHit_', 'r, q');
  const draw = d => {
    const out = { html: '', boards: [], opened: [], inputs: {} };
    const node = () => ({ innerHTML: '', querySelectorAll: () => [], set oninput(f) { out.oninput = f; } });
    const arrows = [-1, 0, 1].map(n => ({ getAttribute: () => String(n), disabled: false, focus() { out.focused = n; }, set onclick(f) { out['press' + n] = f; } }));
    const document = { querySelectorAll: sel => (/data-lgwd/.test(sel) ? arrows : []), querySelector: sel => arrows.find(a => sel.includes('"' + a.getAttribute() + '"')) || null, getElementById: () => node() };
    new Function('drawer', 'document', '$', 'board', 'sumRow', 'lgWeekBar_', 'col', 'money', 'esc', 'addDays', 'legalRecoveriesDrawer_', 'saveJpg', 'exportBoard', src + '\nlgPhoneList_(D, "T", "2026-07-20 → 2026-07-26", "-1");'.replace('D', JSON.stringify(d)))(
      html => { out.html = html; }, document, () => ({ value: '', set oninput(f) { out.oninput = f; } }),
      (id, title, sub, rows, cols, totals) => { out.boards.push({ id, title, sub, rows, cols, totals }); return ''; },
      (rows, fields) => ({ fields, n: rows.length }), (dd, ph) => '<bar ph=' + ph + '>', (key, label, kind) => ({ key, label, kind: kind || 'text' }), lgMoney_, lgEsc_,
      (k, n) => new Date(Date.parse(k + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10), (...a) => out.opened.push(a), () => {}, () => {});
    return out;
  };
  const rows = [
    { day: '2026-07-24', ref: '100', team: 'KONGOWE', full_name: 'C <b>100</b>', dc: 3, ds: '8-12', initial: 100000, current: 60000, recovered: 40000, paired: true, calls: 3, secs: 430, noticed: true, officer: 'WAKILI TWO', phone: '255755000100', who: 'Mdhamini / Guarantor', others: ['WAKILI ONE'] },
    { day: '2026-07-23', ref: '600', team: 'MBAGALA', full_name: 'C 600', dc: 5, ds: '6-12', initial: 70000, current: null, recovered: 0, paired: false, calls: 2, secs: 80, noticed: false, officer: 'WAKILI TWO', phone: '0712000600', who: 'Mteja / Customer', others: [] }];
  const on = draw({ weekOf: '2026-07-20', from: '2026-07-20', to: '2026-07-26', legal: { ...LG_BASE, mon: '2026-07-20', phone: LG_PHONE }, phoneRows: rows });
  assert.match(on.html, /^<h3>T · 2026-07-20 → 2026-07-26<\/h3><bar ph=true>/, 'the title, the week, the same bar');
  assert.ok(/DC 2 and above/.test(on.html) && /counts them once, under notices/.test(on.html) && /id="lgPhQ"/.test(on.html) && /id="lgPhBoard"/.test(on.html), 'the rule in words, a search box, the board');
  assert.equal(on.boards.length, 1);
  const b = on.boards[0];
  assert.equal(b.id, 'lgPh'); assert.match(b.title, /Recovery by phone, customers at DC 2 and above · 2026-07-20 → 2026-07-26/, 'the week is in the title a download carries');
  assert.deepEqual(b.cols.map(c => c.key), ['day', 'officer', 'full_name', 'ref', 'team', 'dc', 'ds', 'who', 'phone', 'calls', 'secs', 'initial', 'currentTxt', 'recovered', 'pct', 'noticeTxt', 'othersTxt']);
  assert.equal(b.cols.find(c => c.key === 'officer').label, 'Afisa wa sheria / Legal officer'); assert.equal(b.cols.find(c => c.key === 'secs').kind, 'dur');
  assert.deepEqual(b.cols.find(c => c.key === 'pct').from, ['recovered', 'initial'], 'the total\'s share is the totals\' ratio');
  assert.deepEqual(b.totals, { fields: ['calls', 'secs', 'initial', 'recovered'], n: 2 });
  assert.deepEqual(b.rows.map(r => [r.pct, r.noticeTxt, r.othersTxt, r.currentTxt]), [[40, 'Ana notisi / Noticed', 'WAKILI ONE', '60,000'], [0, '', '', 'faili la jioni bado / later file not in']],
    'the share, the notice, the other lawyer, and a day whose later file is not in says so instead of a figure');
  assert.match(b.sub, /5 mazungumzo \/ conversations · 4 wateja \/ customers · 3 walilipa \/ paid/, 'the card\'s own counts');
  assert.equal(on.focused, -1, 'the arrow pressed keeps the focus');
  on['press-1'](); on.press1(); on.press0();
  assert.deepEqual(on.opened, [['week', '2026-07-13', '-1', 'phone'], ['week', '2026-07-27', '1', 'phone'], ['week', '', '0', 'phone']], 'its arrows open the PHONE list of the other week, and the way home goes to this week');
  // No customer that week; not run; a failed read.
  const none = draw({ weekOf: '2026-07-20', from: '2026-07-20', to: '2026-07-26', legal: { ...LG_BASE, phone: { ...LG_PHONE, spoken: 0, customers: 0, paid: 0 } }, phoneRows: [] });
  assert.ok(/No customer at DC 2 and above was spoken to from a lawyer's phone in this week\. Rekodi zinaanzia \/ Records begin 2026-07-15\./.test(none.html) && !none.boards.length);
  const off = draw({ weekOf: '2026-07-20', from: '2026-07-20', to: '2026-07-26', legal: { ...LG_BASE, phone: { on: false, note: 'run db/RUN-ME-089 <now>' } }, phoneRows: [] });
  assert.ok(/<div class="note">⚠ run db\/RUN-ME-089 &lt;now&gt;<\/div>/.test(off.html) && !off.boards.length && !/lgPhQ/.test(off.html), 'not run: the file\'s name, as text, and no table');
  const bad = draw({ weekOf: '2026-07-20', from: '2026-07-20', to: '2026-07-26', legal: { ...LG_BASE, phone: { on: null, note: 'could not be read just now' } } });
  assert.match(bad.html, /<div class="note bad">⚠ could not be read just now<\/div>/);
  assert.match(src, /return !q \|\| \[r\.officer, r\.full_name, r\.ref, r\.team, r\.phone, r\.who, r\.othersTxt, r\.day\]\.some\(/, 'the search reads the lawyer, the customer, the number and the day');
  assert.match(src, /all\.filter\(function\(r\)\{ return lgPhoneHit_\(r, q\); \}\)/, 'and the phone list asks the one search (the dashboard\'s list asks it too)');
});

test('recovery by phone beside each lawyer on the dashboard\'s boards and on the Presentation\'s legal calls slide, with one line that says the week or names the file (Parts 139 and 141)', () => {
  const app = appSrc();
  const note = new Function('esc', 'money', lgFn_(app, 'lgPhoneNote_', 'p, plain') + '\nreturn lgPhoneNote_;')(lgEsc_, lgMoney_);
  assert.equal(note(null), ''); assert.equal(note(undefined, true), '', 'an answer from before the change says nothing');
  assert.equal(note({ on: false, note: 'run db/RUN-ME-089 <now>' }), '<div class="note">⚠ run db/RUN-ME-089 &lt;now&gt;</div>');
  assert.equal(note({ on: null, note: 'try again' }, true), '<div>⚠ try again</div>', 'plain for a slide\'s caption');
  const on = note({ ...LG_PHONE, others: [{ officer: 'WAKILI <ALL>', tRecovered: 5000, recovered: 5000, spoken: 1 }, { officer: 'NOBODY', tRecovered: 0, recovered: 0, spoken: 0 }] });
  assert.match(on, /^<div class="note">Kwa simu \/ By phone: /);
  assert.match(on, /wiki \/ week TZS 55,000 \(4 wateja \/ customers\) · leo \/ today TZS 45,000 · wasio na mstari \/ with no row here: WAKILI &lt;ALL&gt; TZS 5,000 · haijumlishwi na ya notisi \/ never added to the notices figure<\/div>$/);
  assert.ok(!/NOBODY/.test(on), 'a lawyer with nothing is not listed');
  assert.ok(!/with no row here/.test(note({ ...LG_PHONE, others: [] })));
  // The dashboard's two boards: the line above them, and a column on each with its total.
  const dash = app.slice(app.indexOf("board('bLegalT'") - 1200, app.indexOf("board('bLegalW'") + 1400);
  assert.match(dash, /\+ lgPhoneNote_\(b\.legalPhone\)\n\s+\+ board\('bLegalT'/, 'the line sits above the two boards');
  assert.match(dash, /\{key:'phToday', label:'Kwa simu \/ By phone', kind:'money', cls:function\(r\)\{ return r\.phToday>0\?'good':''; \}\}\], sumRow\(b\.legal \|\| \[\], \['teams','customers','owed','tRecovered','phToday'\]\)\)/);
  assert.match(dash, /\{key:'phWeek', label:'Kwa simu \/ By phone', kind:'money', cls:function\(r\)\{ return r\.phWeek>0\?'good':''; \}\}\], sumRow\(b\.legal \|\| \[\], \['teams','customers','owed','recovered','phWeek'\]\),/);
  assert.ok(dash.indexOf("{key:'tPct', label:'Rec %', kind:'pct', target:'rec', from:['tRecovered','owed']}") > 0 && dash.indexOf("{key:'pct', label:'Rec %', kind:'pct', target:'rec', from:['recovered','owed']}") > 0, 'the Rec % stay the notices\' own ratio');
  /* The Presentation: recovery by phone sat on the Legal (demand notices) slide for a day; the owner moved it to the legal officers'
     own calls slide -- "i need their calls slide too, that is the one that should include calls recovery daily and weeekly. leaving
     the demand recovery slide as it was" (24 Nov 2026, Part 141; test/legal-calls-slide.test.mjs holds that slide). */
  const pres = readFileSync(join(PUBLIC, 'mod', 'present.js'), 'utf-8');
  const slide = pres.slice(pres.indexOf('var lgCap ='), pres.indexOf("slides.push({ id:'legal'") + 900);
  assert.match(slide, /title:'Legal recovery — notisi za madai \/ demand notices · leo \/ today, then the week'/, 'the demand-recovery slide\'s title is as it was');
  assert.match(slide, /\{key:'pct', label:'Rec % \(week\)', kind:'pct', target:'rec', from:\['recovered','owed'\]\}\] \}\);/, 'and it ends at the week\'s Rec %: no phone column');
  const calls = pres.slice(pres.indexOf('var lcRows ='), pres.indexOf("slides.push({ id:'legalcalls'") + 1400);
  assert.match(calls, /lgPhoneNote_\(\{ \.\.\.lcPh, others: \[\] \}, true\)/, 'the line is in the legal calls slide\'s caption');
  assert.match(calls, /col\('phToday','By phone today','money'\), col\('phWeek','By phone week','money'\)\] \}\);/, 'and the two columns are its last two');
});

/* THE STAFF-BY-PERSON CARD IS GONE FROM TEAMS & STAFF (handbook Part 148).

     "remove the wafanyakazi / staff by person at teams and staff" -- the owner, 24 Nov 2026

   The card (Wafanyakazi / Staff -- by person), its "+ Mpya / New" form (staffForm), its "Excel -- namba zote / all numbers" (wireStaffExcel)
   and the read behind it (staffRoster, asked on every open of the screen) are taken off the PAGE. The three server functions stay: the API
   answers them and test/portal.test.mjs holds them. That wireForms() looks nothing of it up is held by the RUN test above ("RUN: wireForms()
   attaches every head button ..."); the real page in a real browser, by tools/browser-checks/portal-repaint-wiring.mjs and
   portal-leaders-real.mjs (no card, no button, no row, and no staffRoster request). */
test('Teams & Staff no longer draws the staff-by-person card, its form, its Excel or the roster read behind it; the server keeps its three functions (Part 148)', () => {
  const strip = src => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');          // a comment may name what was taken out
  const core = strip(appCore()), admin = strip(page('admin'));
  const gone = ['staffForm', 'wireStaffExcel', 'staffCard', 'staffXl', 'newStaff', 'data-staff', 'sfName', 'sfRole', 'sfTeam', 'sfSave', 'staffRoster', 'saveStaffTeams', 'staffExport', 'S.staff', 'by person'];
  for (const [name, src] of [['public/app.html', core], ['public/mod/admin.js', admin]]) for (const w of gone) assert.ok(!src.includes(w), name + ' still carries ' + w);
  // the screen asks for the teams and the call agents and nothing more
  const at = admin.indexOf('function teamsView_(){');
  assert.ok(at > 0 && /^function teamsView_\(\)\{\s*return Promise\.all\(\[srvTeams_\(\), srv\('callAgents'\)\.catch\(function\(\)\{ return null; \}\)\]\)\.then\(function\(rr\)\{\s*var d = rr\[0\]; S\.csAgents = rr\[1\];/.test(admin.slice(at, at + 400)),
    'Teams & Staff reads the teams and the call agents: no roster');
  // what is NOT taken away: the other cards and buttons of the screen
  for (const kept of ['id="newTeam"', 'id="newAgent"', 'id="leadersCard"', 'function wireTeamsDownload(']) assert.ok(admin.includes(kept), kept + ' is still on the screen');
  assert.ok(core.includes('wireTeamsDownload();') && core.includes('wireLeadersSync_();'), 'and still wired from the core');
  // the server keeps its three functions and still answers them
  const server = readFileSync(new URL('../api/_lib/portal-core.js', import.meta.url).pathname, 'utf8');
  for (const fn of ['staffRoster', 'saveStaffTeams', 'staffExport']) assert.ok(new RegExp('\\bfunction ' + fn + '\\(').test(server), 'the server still has ' + fn);
  assert.ok(/\n\s+staffRoster, saveStaffTeams,/.test(server) && /\bteamsExport, staffExport\b/.test(server), 'and still answers them');
});

/* THE LEGAL TAB'S FIRST CARD AND ITS LAST (24 Nov 2026, handbook Part 149; the server side is test/legal-grand.test.mjs).
     "At legal: Combine these into single card (NOTICES ISSUED 1,485 TOTAL DEMANDED 1,298,367,000 FINES CHARGED 103,548,000
      late-payment penalties )" ... "Then add a total recovery card at the end that shows each leagl's grand recovery (Notice+Calls
      by amount and %)" -- the owner, 24 Nov 2026.
   The two builders are RUN with the page's own helpers. */
const LG_GRAND = { on: true, nOn: true, pOn: true, nNote: null, pNote: null, shared: false, overlap: { customers: 1, recovered: 40000 },
  rows: [{ officer: 'WAKILI <ONE>', nOwed: 100000, nRec: 40000, nPct: 40, cOwed: 110000, cRec: 10000, cPct: 9.1, owed: 210000, recovered: 50000, pct: 23.8 },
    { officer: 'WAKILI TWO', nOwed: 0, nRec: 0, nPct: null, cOwed: 120000, cRec: 0, cPct: 0, owed: 120000, recovered: 0, pct: 0 }],
  total: { nOwed: 100000, nRec: 40000, nPct: 40, cOwed: 230000, cRec: 10000, cPct: 4.3, owed: 330000, recovered: 50000, pct: 15.2 } };

test('the Legal tab\'s first card holds the three figures in one: a line each, in the owner\'s order, the fines with their note (Part 149)', () => {
  const app = appSrc();
  const card = new Function('esc', 'money', lgFn_(app, 'lgIssuedCard_', 'd') + '\nreturn lgIssuedCard_;')(lgEsc_, lgMoney_);
  const html = card({ count: 1485, demanded: 1298367000, fines: 103548000 });
  assert.equal((html.match(/<div class="kpi /g) || []).length, 1, 'ONE card');
  const lines = [...html.matchAll(/<span class="ml">([^<]*)<\/span><span class="mv([^"]*)">([^<]*)<\/span>(?:<span class="ms">([^<]*)<\/span>)?/g)].map(m => m.slice(1));
  assert.deepEqual(lines, [['Notices issued', '', '1,485', undefined], ['Total demanded', ' bad', '1,298,367,000', undefined], ['Fines charged', ' warnc', '103,548,000', 'late-payment penalties']],
    'notices, what they demanded, the fines in them: the three figures of the tiles it replaces, with the colours they had');
  assert.match(html, /^<div class="kpi multi" id="lgIssued">/);
  assert.deepEqual([...card({ count: 0, demanded: null, fines: undefined }).matchAll(/<span class="mv([^"]*)">([^<]*)</g)].map(m => [m[1], m[2]]), [['', '0'], [' bad', '0'], [' warnc', '0']], 'a register with nothing in it reads nought on each line');
  // The tab's head starts with it, and the three tiles are gone.
  const legal = page('legal');
  const head = legal.slice(legal.indexOf("HEAD = '<div class=\"kpis\">'"), legal.indexOf("kpi('Urejeshaji / Recovery'"));
  assert.ok(/^HEAD = '<div class="kpis">' \+ lgIssuedCard_\(d\)\s*$/m.test(head.replace(/\/\*[\s\S]*?\*\//g, '')), 'the head opens with the one card');
  assert.ok(!/kpi\('Notices issued'|kpi\('Total demanded'|kpi\('Fines charged'/.test(legal), 'and the three tiles are gone');
  assert.ok(legal.indexOf('function lgIssuedCard_(d)') > 0 && legal.indexOf('function lgIssuedCard_(d)') < legal.indexOf('VIEWS.legal = function(){'), 'it is defined in the module, before the view that draws it');
});

/* The grand card is RUN with the page's own helpers: its builder, the sentences it and the download share, and the board it registers
   for the one board exporter (Part 150). `col` is the page's own one-liner (pinned below), `BOARDS` the registry the card writes to. */
const lgCol_ = (key, label, kind) => ({ key: key, label: label, kind: kind || 'text' });
const lgGrandFns_ = app => lgFn_(app, 'lgGrandCard_', 'lg') + lgFn_(app, 'lgGrandNotes_', 'g') + lgFn_(app, 'lgGrandBoard_', 'lg');
const lgCardOf_ = app => { const BOARDS = {}; return { BOARDS, card: new Function('esc', 'money', 'pct', 'BOARDS', 'col', lgGrandFns_(app) + '\nreturn lgGrandCard_;')(lgEsc_, lgMoney_, lgPct_, BOARDS, lgCol_) }; };

test('the grand recovery card: a row for each lawyer (notices, calls, the two together, each with its percentage), a total row, the same arrows, and the words a missing side needs (Part 149)', () => {
  const app = appSrc();
  const { card } = lgCardOf_(app);
  const base = { ...LG_BASE, mon: '2026-07-20', sun: '2026-07-26', grand: LG_GRAND };
  assert.equal(card({ ...base, grand: null }), '', 'a reading with no grand part (an older answer, the dashboard\'s) draws nothing');
  const html = card(base);
  assert.match(html, /^<div class="kpi lgwk lggrand" id="lgGrand">/);
  assert.match(html, /<div class="l">Jumla ya urejeshaji wa mawakili \/ Legal officers' grand recovery · notisi \+ simu \/ notices \+ calls<\/div>/);
  assert.match(html, /<div class="s">2026-07-20 → 2026-07-26<\/div>/, 'the week the cards above are on');
  const rows = [...html.matchAll(/<tr( class="tot")?><td class="n">([^<]*)<\/td>((?:<td[^>]*>[^<]*<\/td>)+)<\/tr>/g)]
    .map(m => [m[1] ? 'tot' : '', m[2], [...m[3].matchAll(/<td class="([^"]*)">([^<]*)<\/td>/g)].map(x => x[2])]);
  assert.deepEqual(rows, [['', 'WAKILI &lt;ONE&gt;', ['40,000', '40%', '10,000', '9%', '50,000', '24%']], ['', 'WAKILI TWO', ['0', '', '0', '0%', '0', '0%']], ['tot', 'Jumla / Total', ['40,000', '40%', '10,000', '4%', '50,000', '15%']]],
    'a name is drawn as text; a lawyer a row, then the total; notices, calls, grand, each an amount and a percentage (none where nothing was owed)');
  assert.ok(/<td class="r g good">50,000<\/td>/.test(html) && /<td class="r g">0<\/td>/.test(html), 'the grand figure is green when something was recovered, and plain at nought');
  assert.match(html, /<th class="n">Wakili \/ Legal officer<\/th><th colspan="2">Notisi \/ Notices<\/th><th colspan="2">Simu \/ Calls<\/th><th colspan="2">Jumla \/ Grand<\/th>/);
  // The arrows are the notices card's stepper: this week forward is off, the first week of anything backward is.
  const off = (h, n) => new RegExp('data-lgwk="' + n + '"[^>]*\\sdisabled').test(h);
  assert.ok(/onclick="return lgWeekStep_\(-1, event\)"/.test(html) && /onclick="return lgWeekStep_\(1, event\)"/.test(html));
  assert.ok(!off(html, -1) && off(html, 1) && !/Rudi wiki hii/.test(html) && !/wiki iliyopita/.test(html), 'this week: back on, forward off, no way home');
  const past = card({ ...base, mon: '2026-07-13', sun: '2026-07-19', since: '2026-07-13' });
  assert.ok(off(past, -1) && !off(past, 1) && /class="lgwkhome" onclick="return lgWeekStep_\(0, event\)"/.test(past) && /wiki iliyopita \/ past week/.test(past), 'a past week at the floor: back off, forward on, a way home');
  // What the card says under the table.
  assert.match(html, /Calls = customers at DC 2\+ spoken to who had no notice yet; one already served a notice is counted under notices only \(TZS 40,000 left out, 1 customer-days\)\./);
  assert.match(html, /Simu = wateja wa DC 2\+ waliozungumzwa ambao hawakuwa na notisi bado; aliyekwisha pewa notisi huhesabiwa kwenye notisi tu \(TZS 40,000 haikuhesabiwa mara ya pili\)/);
  assert.ok(!/Timu inayoshikiliwa/.test(html) && !/⚠/.test(html), 'no "shared team" line, and no warning, when nothing needs one');
  const none = card({ ...base, grand: { ...LG_GRAND, overlap: { customers: 0, recovered: 0 } } });
  assert.ok(!/left out/.test(none) && /Calls = customers at DC 2\+ spoken to who had no notice yet; one already served a notice is counted under notices only\./.test(none), 'nothing is said to be left out when nothing was');
  assert.match(card({ ...base, grand: { ...LG_GRAND, shared: true } }), /A team held by two lawyers counts under each of them; the Total row counts each customer once\./);
  // A SIDE THAT CANNOT BE READ: dashes, never noughts, and the server's words as text.
  const calls = card({ ...base, grand: { ...LG_GRAND, on: false, pOn: false, pNote: 'run <b>db/RUN-ME-089</b>',
    rows: LG_GRAND.rows.map(r => ({ ...r, cOwed: null, cRec: null, cPct: null, owed: null, recovered: null, pct: null })), total: { ...LG_GRAND.total, cOwed: null, cRec: null, cPct: null, owed: null, recovered: null, pct: null } } });
  assert.ok(/<td class="r">—<\/td><td class="r p"><\/td><td class="r g">—<\/td><td class="r p"><\/td><\/tr>/.test(calls), 'the calls and the grand figures are dashes where the file is not run');
  assert.match(calls, /<div class="s">⚠ run &lt;b&gt;db\/RUN-ME-089&lt;\/b&gt;<\/div>/, 'the file is named, as text');
  assert.ok(/<td class="r">40,000<\/td><td class="r p">40%<\/td><td class="r">—/.test(calls), 'and the notices side is still read');
  const notices = card({ ...base, grand: { ...LG_GRAND, on: false, nOn: false, nNote: 'run 041a', rows: LG_GRAND.rows.map(r => ({ ...r, nOwed: null, nRec: null, nPct: null, owed: null, recovered: null, pct: null })) } });
  assert.match(notices, /<div class="s">⚠ run 041a<\/div>/);
  assert.match(notices, /<td class="n">WAKILI TWO<\/td><td class="r">—<\/td><td class="r p"><\/td><td class="r">0<\/td>/);
});

test('the grand card rides with the other two: last on the Legal tab, never on the dashboard, replaced with them on an arrow press, with the focus kept (Part 149)', () => {
  const app = appSrc();
  const src = lgFn_(app, 'lgWeekCard_', 'lg') + lgFn_(app, 'lgPhoneCard_', 'lg') + lgGrandFns_(app);
  const mk = view => new Function('esc', 'money', 'pct', 'S', 'BOARDS', 'col', src + '\nreturn lgWeekCard_;')(lgEsc_, lgMoney_, lgPct_, { view }, {}, lgCol_);
  const lg = { ...LG_BASE, mon: '2026-07-20', sun: '2026-07-26', phone: LG_PHONE, grand: LG_GRAND };
  const legal = mk('legal')(lg);
  const at = id => legal.indexOf('id="' + id + '"');
  assert.ok(at('lgWkCard') >= 0 && at('lgWkCard') < at('lgPhCard') && at('lgPhCard') < at('lgGrand'), 'the notices card, the phone card, then the grand card: the last of the row');
  assert.ok(!/lgGrand/.test(mk('dashboard')(lg)), 'the dashboard\'s flavour stays one card');
  assert.ok(!/lgGrand/.test(mk('legal')({ ...lg, grand: undefined })), 'and an answer without the grand reading draws no card');
  // The paint: the old twins go, the trio is put back in one piece, HEAD keeps all three between the markers, the focus returns.
  const paint = lgFn_(app, 'lgWeekPaint_', 'lg');
  const run = (focusIn, focusOn, withOld = true) => {
    const page = { html: null, removed: [], focused: null };
    const el = id => ({ id, contains: x => !!x && x.owner === id, parentNode: { removeChild: e => page.removed.push(e.id) },
      set outerHTML(v) { page.html = v; }, focus() { page.focused = id; },
      querySelector: sel => { const n = /data-lgwk="(-?\d)"/.exec(sel)[1]; const part = page.html.split(/(?=<div class="kpi (?:tap )?lgwk)/).find(h => h.includes('id="' + id + '"')) || '';
        return { disabled: new RegExp('data-lgwk="' + n + '"[^>]*\\sdisabled').test(part), focus() { page.focused = id + ':' + n; } }; } });
    const document = { activeElement: focusIn ? { owner: focusIn, getAttribute: () => focusOn } : null,
      getElementById: id => (page.html === null ? (id === 'lgWkCard' || (withOld && (id === 'lgPhCard' || id === 'lgGrand')) ? el(id) : null) : (page.html.includes('id="' + id + '"') ? el(id) : null)) };
    const S = { view: 'legal', args: {} };
    const head = new Function('S', 'VC', 'document', 'esc', 'money', 'pct', 'HEAD', 'BOARDS', 'col', src + paint + '\nlgWeekPaint_(' + JSON.stringify({ ...lg, mon: '2026-07-13', sun: '2026-07-19', since: '2026-06-29' }) + ');\nreturn HEAD;')(
      S, null, document, lgEsc_, lgMoney_, lgPct_, '<div class="kpis">a<!--lgw-->OLD TRIO<!--/lgw--></div>', {}, lgCol_);
    return { page, head, S };
  };
  const a = run('lgGrand', '-1');
  assert.deepEqual(a.page.removed, ['lgPhCard', 'lgGrand'], 'both old twins are taken out before the trio is put back: never two of either');
  for (const id of ['lgWkCard', 'lgPhCard', 'lgGrand']) assert.equal((a.page.html.match(new RegExp('id="' + id + '"', 'g')) || []).length, 1, id + ' once');
  assert.equal(a.page.focused, 'lgGrand:-1', 'the focus is back on the grand card\'s backward arrow');
  assert.ok(/<!--lgw-->[\s\S]*id="lgWkCard"[\s\S]*id="lgPhCard"[\s\S]*id="lgGrand"[\s\S]*<!--\/lgw-->/.test(a.head) && !/OLD TRIO/.test(a.head), 'HEAD holds all three, so a table repaint brings the same week back');
  assert.ok(a.S.args.lgLegal.grand && a.S.args.lgLegal.grand.rows.length === 2, 'and the reading the remembered screen keeps has the grand part');
  // An arrow pressed on a card that is now at its floor: the focus goes to the card, not nowhere.
  assert.equal(run('lgGrand', '-1').page.focused, 'lgGrand:-1');
  assert.equal(run('lgPhCard', '-1').page.focused, 'lgPhCard:-1', 'the phone card\'s arrow keeps its focus, as in Part 139');
  assert.equal(run('lgWkCard', '1').page.focused, 'lgWkCard:1');
  // A page that had no grand card yet gains it without removing anything.
  const c = run(null, null, false);
  assert.deepEqual(c.page.removed, []); assert.equal((c.page.html.match(/id="lgGrand"/g) || []).length, 1);
});

/* THE GRAND CARD'S DOWNLOADS (24 Nov 2026, handbook Part 150).
     "add excel and jpg button at weekly grand recovery of legal teams so that we could always download it" -- the owner.
   The card, the board it registers and the page's ONE board exporter (exportBoard) are RUN with the page's own helpers; an ordinary
   board's file is pinned byte for byte, so the extension cannot change any other board's Excel. */
const lgCellText_ = (r, c) => { const v = c.get ? c.get(r) : r[c.key]; if (v == null || v === '') return ''; if (c.kind === 'money') return lgMoney_(v); if (c.kind === 'pct') return lgPct_(v); return String(v); };
const lgIsNum_ = c => ['money', 'num', 'pct', 'dur'].includes(c.kind);
const lgPctRound_ = (c, v) => Math.round(Number(v) || 0);
// exportBoard on one board; the file it hands to download() is read back (its first three bytes are the byte-order mark Excel needs)
const lgExport_ = async (app, board, kind) => {
  const got = {};
  const fn = new Function('BOARDS', 'toast', 't', 'today', 'esc', 'cellText', 'isNum', 'pctRound_', 'download', 'Blob', lgFn_(app, 'exportBoard', 'id, kind') + '\nreturn exportBoard;')(
    { b: board }, m => { got.toast = m; }, k => k, () => '2026-11-24', lgEsc_, lgCellText_, lgIsNum_, lgPctRound_, (blob, name) => { got.blob = blob; got.name = name; }, Blob);
  fn('b', kind || 'xls');
  if (got.blob) { const buf = Buffer.from(await got.blob.arrayBuffer()); got.bom = buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF; got.text = buf.subarray(3).toString('utf8'); got.type = got.blob.type; }
  return got;
};
const lgCells_ = (text) => [...text.matchAll(/<tr><td>([^<]*)<\/td>((?:<td[^>]*>[^<]*<\/td>)+)<\/tr>/g)]
  .map(m => [m[1], [...m[2].matchAll(/<td( x:num)?>([^<]*)<\/td>/g)].map(c => (c[1] ? '#' : '') + c[2])]);

test('the grand card has an Excel button and a JPG button, inline like its arrows, with the way home beside them on a past week; the board Excel writes is the card now drawn (Part 150)', () => {
  const app = appSrc();
  const { card, BOARDS } = lgCardOf_(app);
  const base = { ...LG_BASE, mon: '2026-07-20', sun: '2026-07-26', grand: LG_GRAND };
  const html = card(base);
  const row = /<div class="lgGact">([\s\S]*?)<\/span><\/div>/.exec(html);
  assert.ok(row, 'the card has its row of buttons');
  const btns = [...row[1].matchAll(/<button type="button" class="btn sm ghost" title="([^"]*)" onclick="return lgGrandSave_\('(xls|jpg)', event\)" onkeydown="event\.stopPropagation\(\)">([^<]*)<\/button>/g)].map(m => [m[2], m[3], m[1]]);
  assert.deepEqual(btns, [['xls', 'Excel', 'Pakua Excel / Download Excel'], ['jpg', 'JPG', 'Pakua picha / Download the picture']],
    'Excel then JPG, inline handlers (the card is replaced whole on every press and repainted from HEAD by a search: nothing wired once would last)');
  assert.ok(!/lgwkhome/.test(html), 'this week: no way home');
  // The picture drops every button (saveJpg), so the row must hold nothing but buttons for it to be empty there.
  assert.equal(html.replace(/<button[\s\S]*?<\/button>/g, '').match(/<div class="lgGact">[\s\S]*?<\/div>/)[0], '<div class="lgGact"><span class="lgGdl"></span></div>', 'with the buttons taken out of it, as the picture does, the row is empty');
  assert.match(app, /clone\.querySelectorAll\('button, \.tblsearch, \.nojpg'\)/, 'and saveJpg does take every button out of the picture (and a screen\'s own control on the list\'s title line: Part 338)');
  // The board registered by the draw.
  const b = BOARDS.lgGrandX;
  assert.equal(b.title, 'Legal grand recovery — week of 2026-07-20 to 2026-07-26');
  assert.deepEqual(b.cols.map(c => [c.key, c.label, c.kind]), [['officer', 'Wakili / Legal officer', 'text'], ['nRec', 'Notisi TZS / Notices TZS', 'money'], ['nPct', 'Notisi % / Notices %', 'pct'],
    ['cRec', 'Simu TZS / Calls TZS', 'money'], ['cPct', 'Simu % / Calls %', 'pct'], ['recovered', 'Jumla TZS / Grand TZS', 'money'], ['pct', 'Jumla % / Grand %', 'pct']],
    'the card\'s seven columns, each header carrying its group, the amounts as money and the percentages as percentages');
  assert.strictEqual(b.rows, LG_GRAND.rows, 'the lawyers\' rows are the card\'s own, not a copy that could drift');
  assert.strictEqual(b.xls.total, LG_GRAND.total); assert.equal(b.xls.blank, true);
  const said = [...html.matchAll(/<div class="s">([^<]*)<\/div>/g)].map(m => m[1]).slice(1);
  assert.ok(said.length >= 1 && JSON.stringify(said) === JSON.stringify(b.xls.foot.map(lgEsc_)), 'the sentences under the table and under the sheet are ONE list: ' + JSON.stringify(said).slice(0, 120));
  // A past week: the way home leads the row and the week line ends on words (nothing for the picture to leave hanging); the board follows the card.
  const past = card({ ...base, mon: '2026-07-13', sun: '2026-07-19', since: '2026-07-13' });
  assert.ok(/<div class="lgGact"><button type="button" class="lgwkhome" onclick="return lgWeekStep_\(0, event\)"[^>]*>Rudi wiki hii \/ Back to this week<\/button><span class="lgGdl">/.test(past), 'the way home leads the row');
  assert.match(past, /<div class="s">2026-07-13 → 2026-07-19 · wiki iliyopita \/ past week<\/div><div class="lgGact">/);
  assert.equal(BOARDS.lgGrandX.title, 'Legal grand recovery — week of 2026-07-13 to 2026-07-19', 'the board is re-registered by each draw: Excel always writes the week on the screen');
  // The two lines that wire it.
  assert.match(app, /\.lgGact\{display:flex;flex-wrap:wrap;/); assert.match(app, /\.lgGdl\{margin-left:auto;display:flex;/);
  assert.ok(/function col\(key, label, kind\)\{ return \{ key:key, label:label, kind:kind\|\|'text' \}; \}/.test(app), 'the stand-in col() is the page\'s own');
  // A reading with no grand part draws nothing and registers nothing.
  const none = lgCardOf_(app);
  assert.equal(none.card({ ...base, grand: null }), ''); assert.deepEqual(none.BOARDS, {});
});

test('the grand card\'s Excel: the card as drawn with its total row and its sentences, a figure not known an empty cell, and every other board written byte for byte as before (Part 150)', async () => {
  const app = appSrc();
  const { card, BOARDS } = lgCardOf_(app);
  const base = { ...LG_BASE, mon: '2026-07-20', sun: '2026-07-26', grand: LG_GRAND };
  card(base);
  const x = await lgExport_(app, BOARDS.lgGrandX);
  assert.equal(x.name, 'Legal-grand-recovery-week-of-2026-07-20-to-2026-07-26-2026-11-24.xls', 'the file names the week');
  assert.ok(x.bom && /^application\/vnd\.ms-excel/.test(x.type));
  assert.match(x.text, /<h3>Legal grand recovery — week of 2026-07-20 to 2026-07-26<\/h3>/);
  assert.match(x.text, /<tr><th>S\/N<\/th><th>Wakili \/ Legal officer<\/th><th>Notisi TZS \/ Notices TZS<\/th><th>Notisi % \/ Notices %<\/th><th>Simu TZS \/ Calls TZS<\/th><th>Simu % \/ Calls %<\/th><th>Jumla TZS \/ Grand TZS<\/th><th>Jumla % \/ Grand %<\/th><\/tr>/);
  assert.deepEqual(lgCells_(x.text), [
    ['1', ['WAKILI &lt;ONE&gt;', '#40000', '#40', '#10000', '#9', '#50000', '#24']],
    ['2', ['WAKILI TWO', '#0', '', '#0', '#0', '#0', '#0']],
    ['', ['JUMLA / TOTAL', '#40000', '#40', '#10000', '#4', '#50000', '#15']]],
    'a lawyer a row, then the total; amounts as numbers, percentages whole as the card shows them; the one lawyer with nothing owed on notices has an EMPTY cell there, not a nought');
  const foot = [...x.text.matchAll(/<p>([^<]*)<\/p>/g)].map(m => m[1]);
  assert.deepEqual(foot, BOARDS.lgGrandX.xls.foot.map(lgEsc_), 'the card\'s sentences are under the sheet');
  assert.ok(foot.some(l => /Calls = customers at DC 2\+ spoken to who had no notice yet/.test(l)), 'including what Calls counts');
  // A side that cannot be read: empty cells, never noughts, and the warning in the foot.
  const off = { ...LG_GRAND, on: false, pOn: false, pNote: 'run db/RUN-ME-089',
    rows: LG_GRAND.rows.map(r => ({ ...r, cOwed: null, cRec: null, cPct: null, owed: null, recovered: null, pct: null })), total: { ...LG_GRAND.total, cOwed: null, cRec: null, cPct: null, owed: null, recovered: null, pct: null } };
  card({ ...base, grand: off });
  const y = await lgExport_(app, BOARDS.lgGrandX);
  assert.deepEqual(lgCells_(y.text).map(r => r[1]), [['WAKILI &lt;ONE&gt;', '#40000', '#40', '', '', '', ''], ['WAKILI TWO', '#0', '', '', '', '', ''], ['JUMLA / TOTAL', '#40000', '#40', '', '', '', '']],
    'the calls and grand cells are empty where the file is not run');
  assert.ok([...y.text.matchAll(/<p>([^<]*)<\/p>/g)].some(m => m[1] === '⚠ run db/RUN-ME-089'), 'and the sheet says why');
  // The CSV path carries the total too, for any board that asks (no CSV button is offered on this card).
  const csv = await lgExport_(app, BOARDS.lgGrandX, 'csv');
  assert.match(csv.text.split('\r\n').pop(), /^"","JUMLA \/ TOTAL","40,000","40%",""/);
  // Nothing to write says so and writes nothing.
  const e = await lgExport_(app, { title: 'x', rows: [], cols: [], xls: { total: LG_GRAND.total } });
  assert.equal(e.toast, 'nothing'); assert.equal(e.blob, undefined);
  // EVERY OTHER BOARD IS WRITTEN EXACTLY AS BEFORE: a plain board's files, byte for byte (a not-known figure is still a nought there: see Part 150).
  const plain = { title: 'T & U', rows: [{ n: 'A<B', amt: 1234, p: 33.4, miss: null }, { n: 'C', amt: null, p: 0, miss: 7 }],
    cols: [{ key: 'n', label: 'Name', kind: 'text' }, { key: 'amt', label: 'Amt', kind: 'money' }, { key: 'p', label: 'Pct', kind: 'pct' }, { key: 'miss', label: 'M<1', kind: 'num' }] };
  const px = await lgExport_(app, plain), pc = await lgExport_(app, plain, 'csv');
  assert.equal(px.name, 'T-U-2026-11-24.xls');
  assert.equal(px.text, '<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"><style>th{background:#0B2A6B;color:#fff}td,th{border:1px solid #ccc;padding:4px 6px}</style></head><body><h3>T &amp; U</h3><table><thead><tr><th>S/N</th><th>Name</th><th>Amt</th><th>Pct</th><th>M&lt;1</th></tr></thead><tbody><tr><td>1</td><td>A&lt;B</td><td x:num>1234</td><td x:num>33</td><td x:num>0</td></tr><tr><td>2</td><td>C</td><td x:num>0</td><td x:num>0</td><td x:num>7</td></tr></tbody></table></body></html>');
  assert.equal(pc.text, '"S/N","Name","Amt","Pct","M<1"\r\n"1","A<B","1,234","33%",""\r\n"2","C","","0%","7"');
  // asking for only one of the three changes only that one
  const only = await lgExport_(app, { ...plain, xls: { blank: true } });
  assert.ok(/<td><\/td><\/tr>/.test(only.text) && !/JUMLA/.test(only.text) && !/<p>/.test(only.text), 'blank alone: empty cells, no total, no foot');
  const tot = await lgExport_(app, { ...plain, xls: { total: { n: 'z', amt: 5, p: 50, miss: 1 } } });
  assert.ok(/<tr><td><\/td><td>JUMLA \/ TOTAL<\/td><td x:num>5<\/td><td x:num>50<\/td><td x:num>1<\/td><\/tr><\/tbody>/.test(tot.text) && /<td x:num>0<\/td><\/tr><tr><td>2/.test(tot.text), 'total alone: the row, and the nought for a missing figure stays a nought without `blank`');
});

test('the grand card\'s two buttons: Excel writes the board the card registered, JPG takes the card itself, and neither lets the press through (Part 150)', () => {
  const app = appSrc();
  const calls = [];
  const fn = new Function('saveJpg', 'exportBoard', 'document', lgFn_(app, 'lgGrandSave_', 'kind, ev') + '\nreturn lgGrandSave_;')(
    el => calls.push(['jpg', el && el.id]), (id, kind) => calls.push(['xls', id, kind]), { getElementById: id => ({ id }) });
  const ev = () => { const e = { stopped: 0, prevented: 0, stopPropagation() { e.stopped++; }, preventDefault() { e.prevented++; } }; return e; };
  const e1 = ev(), e2 = ev();
  assert.equal(fn('xls', e1), false); assert.equal(fn('jpg', e2), false);
  assert.deepEqual(calls, [['xls', 'lgGrandX', 'xls'], ['jpg', 'lgGrand']]);
  assert.deepEqual([e1.stopped, e1.prevented, e2.stopped, e2.prevented], [1, 1, 1, 1]);
  assert.doesNotThrow(() => fn('xls'), 'and it works with no event (a call from code)');
});

/* THE DASHBOARD'S LEGAL WIDGET INCLUDES CALL RECOVERY (24 Nov 2026, handbook Part 151).
     "in summary and in the data rows of Legal Recovery widget (Imerejeshwa wiki hii / Recovered this week) at dashboard tab, should
      include call recovery" -- the owner.
   The card's words (the summary) and the list behind it (its summary and its data rows) are RUN with the page's own helpers; the server's
   figures are test/legal-grand.test.mjs. The Legal TAB's own cards and lists are not changed: a test below holds that too. */
const LG_DASH_GRAND = { on: true, nOn: true, pOn: true, nNote: null, pNote: null, shared: false, overlap: { customers: 1, recovered: 40 }, rows: [],
  total: { nOwed: 800, nRec: 450, nPct: 56.3, cOwed: 500, cRec: 150, cPct: 30, owed: 1300, recovered: 600, pct: 46.2, tRecovered: 80 } };
const lgDashCard_ = (app, view, lg) => new Function('esc', 'money', 'pct', 'S', 'BOARDS', 'col', lgFn_(app, 'lgWeekCard_', 'lg') + lgFn_(app, 'lgPhoneCard_', 'lg') + lgGrandFns_(app) + '\nreturn lgWeekCard_;')(
  lgEsc_, lgMoney_, lgPct_, { view }, {}, lgCol_)(lg);
const lgCardFacts_ = html => ({ title: (/<div class="l">([^<]*)<\/div>/.exec(html) || [])[1], headline: (/id="lgRecW">([^<]*)<\/div>/.exec(html) || [])[1], sub: (/id="lgRecWS">([\s\S]*?)<\/div>/.exec(html) || [])[1] });

test('the dashboard\'s Legal card includes call recovery: today\'s and the week\'s figure are notices + calls, the week says its two parts, and a side not read is said, never hidden (Part 151)', () => {
  const app = appSrc();
  const base = { ...LG_BASE, mon: '2026-07-20', sun: '2026-07-26', phone: LG_PHONE, grand: LG_DASH_GRAND };
  // this week, both sides read: the headline is today's notices + calls, the week beneath with its parts
  const a = lgCardFacts_(lgDashCard_(app, 'dashboard', base));
  assert.equal(a.title, 'Legal recovery · notisi + simu / notices + calls');
  assert.equal(a.headline, '80', 'today: the grand total\'s tRecovered (the server\'s sum), not the notices\' 50');
  assert.equal(a.sub, 'wiki / week TZS 600 (46%) · notisi / notices 450 + simu / calls 150 · 3 wenye notisi / noticed · walidaiwa / owed TZS 1,300 · bofya kuona orodha / tap for the list');
  assert.ok(/class="v good"/.test(lgDashCard_(app, 'dashboard', base)), 'green when something was recovered');
  // the calls are not read (the file not run, a read that failed or was late): the notices alone, as before, and it SAYS so
  const off = lgCardFacts_(lgDashCard_(app, 'dashboard', { ...base, grand: { ...LG_DASH_GRAND, on: false, pOn: false, pNote: 'x', total: { ...LG_DASH_GRAND.total, cRec: null, recovered: null, pct: null, tRecovered: null } } }));
  assert.equal(off.title, 'Legal recovery'); assert.equal(off.headline, '50');
  assert.equal(off.sub, 'wiki / week TZS 450 (56%) · 3 wenye notisi / noticed · walidaiwa / owed TZS 800 · ⚠ simu hazijajumuishwa / calls not included · bofya kuona orodha / tap for the list');
  // the notices not read: the card says what it always said
  assert.match(lgCardFacts_(lgDashCard_(app, 'dashboard', { ...base, on: false, note: 'run 041a', grand: { ...LG_DASH_GRAND, on: false, nOn: false } })).sub, /^run 041a/);
  // a past week (its own arrows or the dashboard's week bar): the week's figure is the headline, with its parts
  const past = lgCardFacts_(lgDashCard_(app, 'dashboard', { ...base, mon: '2026-07-13', sun: '2026-07-19' }));
  assert.equal(past.title, 'Legal recovery — wiki iliyopita / past week · notisi + simu / notices + calls');
  assert.equal(past.headline, '46% · 600');
  assert.match(past.sub, /^2026-07-13 → 2026-07-19 · notisi \/ notices 450 \+ simu \/ calls 150 · 3 wenye notisi \/ noticed · walidaiwa \/ owed TZS 1,300 · bofya kuona orodha \/ tap for the list · <button/);
  // an answer with no grand part (an older one): exactly the card it was
  const old = lgCardFacts_(lgDashCard_(app, 'dashboard', { ...LG_BASE, mon: '2026-07-20', sun: '2026-07-26' }));
  assert.deepEqual([old.title, old.headline, old.sub], ['Legal recovery', '50', 'wiki / week TZS 450 (56%) · 3 wenye notisi / noticed · walidaiwa / owed TZS 800 · bofya kuona orodha / tap for the list']);
  // a zero total with both sides read is a real nought, not a dash
  const zero = lgCardFacts_(lgDashCard_(app, 'dashboard', { ...base, grand: { ...LG_DASH_GRAND, total: { ...LG_DASH_GRAND.total, tRecovered: 0 } } }));
  assert.equal(zero.headline, '0');
  // THE LEGAL TAB'S CARD IS NOT CHANGED: it ignores the grand part, as it did
  const tab = lgCardFacts_(lgDashCard_(app, 'legal', base));
  assert.equal(tab.title, 'Imerejeshwa wiki hii / Recovered this week'); assert.equal(tab.headline, '56% · 450');
  assert.ok(!/notices \+ calls|notisi \/ notices/.test(lgDashCard_(app, 'legal', base).split('id="lgPhCard"')[0]), 'no mix on the tab\'s notices card');
});

test('the list behind the dashboard\'s Legal card: a summary of notices, calls and the two together, the sentences that say how, and the data rows of recovery by phone under the payments (Part 151)', () => {
  const app = appSrc();
  const fns = lgFn_(app, 'lgDashList_', 'd') + lgGrandFns_(app).replace(lgFn_(app, 'lgGrandCard_', 'lg'), '') + lgFn_(app, 'lgPhoneRows_', 'd') + lgFn_(app, 'lgPhoneCols_', '');
  const kpi = (l, v, s, cls) => '<K ' + l + '|' + v + '|' + s + '|' + (cls || '') + '>';
  const list = new Function('esc', 'money', 'pct', 'kpi', 'BOARDS', 'col', fns + '\nreturn lgDashList_;')(lgEsc_, lgMoney_, lgPct_, kpi, {}, lgCol_);
  const rows = [{ day: '2026-07-24', ref: '500', team: 'TANDIKA', full_name: 'C 500', dc: 2, ds: '9-12', initial: 20000, current: 15000, recovered: 5000, paired: true, calls: 1, secs: 33, noticed: false, officer: 'WAKILI ALL', phone: '0712000500', who: 'Mteja / Customer', others: [] }];
  const d = { legal: { grand: LG_DASH_GRAND, phone: { on: true } }, phoneRows: rows };
  const l = list(d);
  assert.deepEqual([...l.sum.matchAll(/<K ([^|]*)\|([^|]*)\|([^|]*)\|([^>]*)>/g)].map(m => m.slice(1)), [['Notisi / Notices', '450', '56% ya / of 800', ''], ['Simu / Calls', '150', '30% ya / of 500', ''], ['Jumla / Grand', '600', '46% ya / of 1,300', 'good']],
    'three figures, each with its percentage of what it was owed');
  assert.match(l.sum, /^<div class="kpis">/);
  assert.match(l.sum, /<div class="note">Simu = wateja wa DC 2\+ waliozungumzwa ambao hawakuwa na notisi bado;[^<]*\(TZS 40 haikuhesabiwa mara ya pili\) \/ Calls = customers at DC 2\+ spoken to who had no notice yet;[^<]*\(TZS 40 left out, 1 customer-days\)\.<\/div>/, 'the sentences of the grand card, so the two lists say the same thing');
  assert.ok(!/Timu inayoshikiliwa/.test(list({ ...d, legal: { grand: { ...LG_DASH_GRAND, shared: true }, phone: { on: true } } }).sum), 'the shared-team sentence is about rows this list does not draw');
  assert.equal(l.phone.all.length, 1); assert.equal(l.phone.all[0].noticeTxt, ''); assert.deepEqual(l.phone.cols.map(c => c.key).slice(0, 3), ['day', 'officer', 'full_name'], 'the phone list\'s own rows and columns');
  // no phone rows, or the phone not read: the summary only, and the notes say why
  assert.equal(list({ ...d, phoneRows: [] }).phone, null);
  assert.equal(list({ ...d, legal: { grand: LG_DASH_GRAND, phone: { on: false } } }).phone, null, 'lines with the phone not read are not drawn (the server sends none then; the page does not rely on it)');
  const off = list({ legal: { grand: { ...LG_DASH_GRAND, on: false, pOn: false, pNote: 'run db/RUN-ME-089', total: { ...LG_DASH_GRAND.total, cRec: null, cPct: null, cOwed: null, recovered: null, pct: null, owed: null } }, phone: { on: false } }, phoneRows: [] });
  assert.equal(off.phone, null); assert.ok(/<K Simu \/ Calls\|—\|\|>/.test(off.sum) && /<K Jumla \/ Grand\|—\|\|>/.test(off.sum), 'dashes, never noughts');
  assert.ok(/<div class="note">⚠ run db\/RUN-ME-089<\/div>/.test(off.sum));
  assert.equal(list({ legal: {} }), null, 'an answer with no grand part (older) draws the list as it was');
  // the drawer: only the DASHBOARD's list uses it, and the boards are the ones the Legal tab has
  const dr = lgFn_(app, 'legalRecoveriesDrawer_', 'period, weekOf, focusArrow, kind');
  assert.match(dr, /var dl = week && S\.view === 'dashboard' \? lgDashList_\(d\) : null;/, 'only on the dashboard');
  assert.match(dr, /var hasBoard = all\.length \|\| !!\(dl && dl\.phone\);/);
  assert.match(dr, /\(week \? lgWeekBar_\(d\) : ''\) \+ \(dl \? dl\.sum : ''\)/, 'the summary under the week bar');
  assert.match(dr, /if \(d\.on === false \|\| !hasBoard\) return;/);
  assert.match(dr, /phHtml = board\('lgPh', lgPhoneBoardTitle_\(d\), lgPhoneSub_\(d, prow, dl\.phone\.all\), prow, dl\.phone\.cols, sumRow\(prow, \['calls', 'secs', 'initial', 'recovered'\]\)\);/, 'the phone board is the Legal tab\'s own, one search for both');
  assert.match(dr, /var prow = dl\.phone\.all\.filter\(function\(r\)\{ return lgPhoneHit_\(r, q\); \}\);/, 'the one search reaches the phone board too');
  assert.match(dr, /host\.innerHTML = \(all\.length\s*\? board\('lgRec'/, 'the payments board is first');
});

/* THE PMO DEDUCTION TAB'S EARNERS' TABLE AND THE ADMIN'S COMMISSION SETTINGS (handbook Part 152) -- "the bluedot at Makato ya PMO / PMO
   Deduction opens commisions, it just kills the meaning - remove it there but under the makato table add the earner's table and as admin
   could have copmmission settings alone, i need to set earners amount there - b/se like now its 10,000 per case sometimes the amount
   changes to boost followup" (the owner, 24 Nov 2026). The builders and the two handlers are RUN, not read. */
const dedStand_ = () => ({
  col: (key, label, kind) => ({ key, label, kind }),
  sumRow: (rows, fields) => ({ sum: fields.map(f => rows.reduce((s, r) => s + (+r[f] || 0), 0)) }),
  board: (id, title, sub, rows, cols, total) => '[board ' + JSON.stringify({ id, title, sub, rows: rows.length, cols: cols.map(c => c.label), total }) + ']',
});
const dedBuilders_ = () => {
  const src = [['dedRateNote_', 'd'], ['dedEarnCols_', ''], ['dedEarnBoard_', 'd, reps'], ['dedRatesPanel_', 'd']].map(([n, a]) => lgFn_(page('deduct'), n, a)).join('\n');
  const s = dedStand_();
  return new Function('esc', 'money', 'board', 'col', 'sumRow', 'today', src + '\nreturn { dedRateNote_, dedEarnCols_, dedEarnBoard_, dedRatesPanel_ };')(lgEsc_, lgMoney_, s.board, s.col, s.sumRow, () => '2026-07-24');
};

test('the earners\' table and the commission settings are drawn from the server\'s answer: a board under the cases, and for the admin a card with the form and the dated amounts (Part 152)', () => {
  const m = dedBuilders_();
  // The amount in words: one amount for the whole window, or each amount with the day it began.
  assert.equal(m.dedRateNote_({ rate: 10000 }), 'TZS 10,000 kwa kila kesi / per unique case', 'no steps: the amount in force');
  assert.equal(m.dedRateNote_({ rate: 15000, rateSteps: [{ from: '2026-07-01', tzs: 15000 }] }), 'TZS 15,000 kwa kila kesi / per unique case', 'one amount all window');
  assert.equal(m.dedRateNote_({ rate: 15000, rateSteps: [{ from: '2026-07-01', tzs: 10000 }, { from: '2026-07-17', tzs: 15000 }] }),
    'TZS 10,000 kuanzia / from 2026-07-01 · TZS 15,000 kuanzia / from 2026-07-17 kwa kila kesi / per unique case', 'two amounts: each with the day it began');
  // The board: its id, the window in its title, the amount note, one row for each reporter, the three columns, a total row.
  const d = { on: true, from: '2026-07-01', to: '2026-07-24', rate: 15000, rateSteps: [{ from: '2026-07-01', tzs: 15000 }] };
  const reps = [{ reporter: 'R ONE', who: 'PMO.HQ', cases: 3, earnings: 35000 }, { reporter: 'R TWO', who: 'Manager.Mwanza', cases: 1, earnings: 15000 }];
  const html = m.dedEarnBoard_(d, reps), b = JSON.parse(html.slice('[board '.length, -1));
  assert.equal(b.id, 'dedEarn'); assert.ok(b.title.includes('Wapataji wa malipo / Earners') && b.title.includes('2026-07-01') && b.title.includes('2026-07-24'));
  assert.equal(b.sub, m.dedRateNote_(d)); assert.equal(b.rows, 2);
  // Part 154: ROLE.ZONE sits between the reporter and the cases ("add branch and role column between aliyereport and kesi", then "it's zone not branch").
  // Part 171: TEAM (the team or teams the reporter's cases were about) sits between ROLE.ZONE and the cases ("add team column ... between role.zone and case/unique cases").
  assert.deepEqual(b.cols, ['Aliyeripoti / Reporter', 'Cheo.Zone / Role.Zone', 'Timu / Team', 'Kesi / Unique cases', 'Malipo / Earnings']);
  assert.doesNotMatch(page('deduct'), /Role\.Branch|Cheo\.Tawi/, 'the column is ROLE.ZONE: its first name is nowhere in the module');
  assert.deepEqual(m.dedEarnCols_().map(c => [c.key, c.kind]), [['reporter', undefined], ['who', undefined], ['team', undefined], ['cases', 'num'], ['earnings', 'money']], 'the columns, by their answer\'s own keys: the page never works the role, the zone or the team out; the team sits between role.zone and the cases (Part 171)');
  assert.deepEqual(b.total.sum, [4, 50000], 'the total row adds the cases and the earnings');
  assert.equal(m.dedEarnBoard_({ ...d, on: false }, reps), '', 'the deductions table is not there (RUN-ME-043): nothing drawn');
  assert.match(m.dedEarnBoard_(d, []), /Hakuna kesi katika kipindi hiki[\s\S]*No cases in this window/, 'no cases: said, not an empty table');
  // The settings card: the amount now and the base, the form (an amount, a from date that starts on today, Save), the dated amounts with a way out of each.
  const panel = m.dedRatesPanel_({ rate: 15000, rateBase: 10000, rates: [{ from: '2026-07-17', tzs: 15000 }, { from: '2026-07-24', tzs: 13000 }] });
  assert.ok(/id="dedRates"/.test(panel) && /admin pekee \/ admin only/.test(panel), 'its own card, said to be the admin\'s');
  assert.ok(panel.includes('Amount per unique case now: <b>TZS 15,000</b>') && panel.includes('base TZS 10,000') && panel.includes('DEDUCTION_REPORTER_TZS'), 'the amount in force and the base');
  assert.ok(/id="dedRateTzs"/.test(panel) && /id="dedRateFrom" type="date" value="2026-07-24"/.test(panel) && /id="dedRateSave"/.test(panel), 'the form');
  assert.deepEqual([...panel.matchAll(/data-dedrate-del="([^"]+)"/g)].map(x => x[1]), ['2026-07-17', '2026-07-24'], 'a way to take each entry out');
  assert.ok(panel.includes('<td>2026-07-17</td><td class="r">15,000</td>') && panel.includes('<td>2026-07-24</td><td class="r">13,000</td>'), 'the dated amounts, in order');
  assert.ok(/A PAST date changes what cases reported since then earn/.test(panel) && /earlier cases keep what they earned/.test(panel), 'what a date does, said on the card');
  const none = m.dedRatesPanel_({ rate: 10000, rateBase: 10000, rates: [] });
  assert.ok(/No dated changes yet/.test(none) && !/data-dedrate-del/.test(none) && !/<table/.test(none), 'no dated amount: said, no empty table');
  // A date that came from a hand-edited setting is text, never markup.
  const bad = m.dedRatesPanel_({ rate: 1, rateBase: 1, rates: [{ from: '<img src=x onerror=1>', tzs: 5 }] });
  assert.ok(!/<img src=x/.test(bad) && /&lt;img src=x/.test(bad), 'escaped');
});

test('saving an earners\' amount: the page refuses a blank or negative amount itself, sends the amount and the date, says NOT saved when the server refuses, and reads the screen again when it saved (Part 152)', async () => {
  const src = lgFn_(page('deduct'), 'dedRateSave_', '');
  const run = async (fields, impl) => {
    const toasts = [], sent = [], renders = [];
    const $ = sel => (fields[sel] === undefined ? null : { value: fields[sel] });
    new Function('$', 'srv', 'toast', 'render', 'money', 'today', src + '\ndedRateSave_();')($, (fn, args) => { sent.push([fn, args]); return impl(fn, args); },
      (t, bad) => toasts.push([t, !!bad]), o => renders.push(o), lgMoney_, () => '2026-07-24');
    await new Promise(r => setTimeout(r, 0));
    return { toasts, sent, renders };
  };
  const ok = (fn, args) => Promise.resolve({ saved: { from: args.from, tzs: Number(args.tzs) } });
  for (const v of ['', '   ', 'abc', '-5']) {
    const r = await run({ '#dedRateTzs': v, '#dedRateFrom': '2026-07-24' }, ok);
    assert.equal(r.sent.length, 0, JSON.stringify(v) + ' is not sent');
    assert.deepEqual(r.toasts, [['Weka kiasi cha kila kesi. / Enter the amount per case.', true]], JSON.stringify(v) + ' is refused on the page, as an error');
  }
  const good = await run({ '#dedRateTzs': '15000', '#dedRateFrom': '2026-07-17' }, ok);
  assert.deepEqual(good.sent, [['dedRateSet', { tzs: '15000', from: '2026-07-17' }]]);
  assert.equal(good.toasts.length, 1); assert.equal(good.toasts[0][1], false);
  assert.equal(good.toasts[0][0], 'Imehifadhiwa: TZS 15,000 kuanzia 2026-07-17. / Saved: TZS 15,000 from 2026-07-17.');
  assert.deepEqual(good.renders, [{ force: true }], 'the screen is read again, past the memory');
  const nd = await run({ '#dedRateTzs': '0', '#dedRateFrom': '' }, ok);
  assert.deepEqual(nd.sent, [['dedRateSet', { tzs: '0', from: '2026-07-24' }]], 'zero is an amount, and a blank date is today');
  const no = await run({ '#dedRateTzs': '5', '#dedRateFrom': '2026-07-24' }, () => Promise.reject(new Error('Kubadilisha kiasi cha malipo ni kwa admin.')));
  assert.equal(no.toasts.length, 1); assert.equal(no.toasts[0][1], true);
  assert.match(no.toasts[0][0], /^Haikuhifadhiwa \/ NOT saved: Kubadilisha/, 'a refusal is never read as a save');
  assert.deepEqual(no.renders, [], 'and the screen is not re-read as if something had changed');
});

test('taking an earners\' amount out: the page asks for that date, says what happened, and a refusal is said as NOT removed (Part 152)', async () => {
  const src = lgFn_(page('deduct'), 'dedRateDel_', 'from');
  const run = async (impl) => {
    const toasts = [], sent = [], renders = [];
    new Function('srv', 'toast', 'render', src + '\ndedRateDel_("2026-07-17");')((fn, args) => { sent.push([fn, args]); return impl(); },
      (t, bad) => toasts.push([t, !!bad]), o => renders.push(o));
    await new Promise(r => setTimeout(r, 0));
    return { toasts, sent, renders };
  };
  const a = await run(() => Promise.resolve({ removed: true }));
  assert.deepEqual(a.sent, [['dedRateDelete', { from: '2026-07-17' }]]); assert.deepEqual(a.toasts, [['Imeondolewa. / Removed.', false]]); assert.deepEqual(a.renders, [{ force: true }]);
  const b = await run(() => Promise.resolve({ removed: false }));
  assert.match(b.toasts[0][0], /No amount on that date/); assert.deepEqual(b.renders, [{ force: true }], 'read again either way');
  const c = await run(() => Promise.reject(new Error('refused')));
  assert.deepEqual(c.toasts, [['Haikuondolewa / NOT removed: refused', true]]); assert.deepEqual(c.renders, []);
});

test('the earners\' table is drawn under the list by BOTH painters and kept with a remembered screen; its settings are the admin\'s and are wired on every paint (Part 152)', () => {
  const app = appCore(), view = page('deduct');
  assert.match(app, /S\.args = args \|\| \{\}; S\.filters=\{\}; S\.foot=''; S\.foldMain=''; S\.foldLabel=''; S\.foldDot=''; S\.tail='';/, 'go() starts every tab with nothing under its list');
  assert.match(app, /\? fold_\(S\.foldMain[\s\S]{0,160}: main\) \+ \(S\.tail \|\| ''\);/, 'the table painter draws it under the list');
  assert.match(app, /function paintHeadOnly\(\)\{ \$\('#view'\)\.innerHTML = groupBar_\(\) \+ HEAD \+ \(S\.tail \|\| ''\);/, 'and the head-only painter too');
  assert.match(app, /foldDot:S\.foldDot \|\| '', tail:S\.tail \|\| ''/, 'a remembered screen keeps it');
  assert.match(app, /S\.foldDot = s\.foldDot \|\| ''; S\.tail = s\.tail \|\| '';/, 'and brings it back');
  assert.match(app, /var drs = document\.getElementById\('dedRateSave'\);\s*\n\s*if \(drs\) drs\.onclick = function\(\)\{ dedRateSave_\(\); \};/, 'Save is wired by wireForms, which every paint runs');
  assert.match(app, /querySelectorAll\('\[data-dedrate-del\]'\)[\s\S]{0,140}el\.onclick = function\(\)\{ dedRateDel_\(el\.getAttribute\('data-dedrate-del'\)\); \};/, 'and each way out of a dated amount');
  assert.match(view, /S\.tail = dedEarnBoard_\(d, reps\) \+ \(d\.canRates \? dedRatesPanel_\(d\) : ''\);/, 'the board always; the settings card only where the server says the person is the admin');
  assert.match(view, /board\('dedRep', '2\. Malipo ya walioripoti \/ Reporter earnings', dedRateNote_\(d\)/, 'the report\'s section 2 says the amount the same way');
  assert.match(view, /dedRateNote_\(d\), d\.reporters \|\| \[\],\s*dedEarnCols_\(\), sumRow\(d\.reporters \|\| \[\], \['cases','earnings'\]\)\);/, 'and has the same columns as the table under the cases: ONE list (dedEarnCols_), role and branch included');
  assert.equal((view.match(/col\('who'/g) || []).length, 1, 'the ROLE.ZONE column is defined once');
  assert.doesNotMatch(view, /TZS ' \+ money\(d\.rate\) \+ ' kwa kila kesi \/ per unique case \(DEDUCTION_REPORTER_TZS\)/, 'no amount typed into a title: the one note says it');
  assert.equal((app.match(/dedRateSave_\(\)/g) || []).length, 1, 'wired once, in wireForms, never inline');
});

/* =====================================================================================
   THE DEMAND-NOTICE MARK ON THE TWO PAGES (handbook Part 173)

     "A ref no in defaults and has a demand notice, always have it labelled with a small cycle and a small letter d inside" -- the owner, 29 Nov 2026

   The server says which rows carry `dn`; the pages only draw it. These RUN the pages' own functions on stand-ins (the way the Legal card's builder is run above): the one cell
   renderer of the portal, the phone's row, the mark and the once-in-five-minutes note, and pin the places that wire them.
   ===================================================================================== */
const callPage_ = () => readFileSync(join(PUBLIC, 'call.html'), 'utf-8');
const esc_ = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

test('PORTAL: a column named ref draws the circled d after the REF of a row that says dn, in every table, and nothing else does', () => {
  const app = appCore();
  const src = app.slice(app.indexOf('function dnMark_()'), app.indexOf('function isNum('));
  assert.ok(src.includes('function cellHtml(r, c)'), 'the mark and the cell renderer sit together');
  const cellHtml = new Function('esc', 'cellText', 'telHref_', 'toast', src + '\nreturn cellHtml;')(esc_, (r, c) => String(r[c.key] == null ? '' : r[c.key]), v => '+255' + v, () => {});
  const mark = new Function(src.slice(0, src.indexOf('var DN_NOTE_AT')) + '\nreturn dnMark_;')();
  const ref = { key: 'ref', label: 'REF', kind: 'text' };
  assert.equal(cellHtml({ ref: '4231948032', dn: 1 }, ref), '4231948032' + mark(), 'the REF, then the circle');
  assert.equal(cellHtml({ ref: '4231948032' }, ref), '4231948032', 'no dn, no circle');
  assert.equal(cellHtml({ ref: '4231948032', dn: 0 }, ref), '4231948032', 'dn 0 is no notice');
  assert.equal(cellHtml({ ref: '1', dn: 1, team: 'T' }, { key: 'team', label: 'Team', kind: 'text' }), 'T', 'another column of a marked row is as it was');
  assert.equal(cellHtml({ contact: '0712', dn: 1 }, { key: 'contact', kind: 'tel' }), '<a class="tel" href="tel:+2550712" onclick="event.stopPropagation()">0712</a>');
  assert.equal(cellHtml({ ref: '<b>x</b>', dn: 1 }, ref), '&lt;b&gt;x&lt;/b&gt;' + mark(), 'the REF is still escaped; the mark is the page\'s own markup, never a row\'s value');
  assert.match(mark(), /^<span class="dn" role="img" title="Notisi ya madai \/ Demand notice" aria-label="Notisi ya madai \/ Demand notice">d<\/span>$/);
  // every table path draws a cell through cellHtml (a path that did not would draw no circle)
  assert.equal((app.match(/cellHtml\(/g) || []).length >= 5, true);
  // the on-screen tables draw through cellHtml; the Excel / CSV exporter draws the cell's TEXT and carries no circle (the owner asked for a mark on the screen)
  const exporter = app.slice(app.indexOf('function exportBoard(id, kind){'), app.indexOf('function exportBoard(id, kind){') + 3500);
  assert.ok(exporter.includes("return '<td>'+esc(cellText(r,c))+'</td>';") && !/dnMark_|\.dn\b/.test(exporter), 'a table\'s Excel and CSV are as they were');
});

test('PORTAL: the follow-up drawer (the portal\'s customer card) draws the circle beside the REF, and srv() says it when the server could not have the set', () => {
  const app = appCore();
  const drawer = app.slice(app.indexOf('function openFollowup(r){'), app.indexOf('function openFollowup(r){') + 700);
  assert.ok(/REF '\+esc\(r\.ref\)\+\(r\.dn \? dnMark_\(\) : ''\)\+\(r\.x18 \? x18Mark_\(\) : ''\)\+'<\/span><\/div>'/.test(drawer), 'the sub line carries the mark, and the 18 after it, inside the REF unit');
  const srv = app.slice(app.indexOf('function srv(fn, args){'), app.indexOf('function srvTeams_()'));
  assert.ok(/marksNote_\(x\.body\); return x\.body;/.test(srv), 'every answer passes the check, in the one wrapper');
  const legal = readFileSync(join(PUBLIC, 'mod', 'legal.js'), 'utf-8');
  assert.ok(/'<small>'\+esc\(r\.ref\)\+\(r\.dn \? dnMark_\(\) : ''\)\+\(r\.x18 \? x18Mark_\(\) : ''\)\+' · '/.test(legal), 'the Legal tab\'s pick list shows who has been served already, and who is in Extra followup');
  assert.match(app, /\.dn\{display:inline-flex;[^}]*border:1\.5px solid var\(--bad\);border-radius:50%;/, 'a circle in the arrears\' red');
});

test('THE NOTE IS SAID AT MOST ONCE IN FIVE MINUTES on both pages, in both languages, and never as an error', () => {
  for (const [name, src] of [['portal', appCore()], ['phone', callPage_()]]) {
    const body = src.slice(src.indexOf('var DN_NOTE_AT = 0;'), src.indexOf('var DN_NOTE_AT = 0;') + 420);
    assert.ok(body.includes('function dnNote_(){'), name + ': the function sits with the throttle');
    const run = clock => { const said = []; const dn = new Function('Date', 'toast', body.slice(0, body.indexOf('}\n', body.indexOf('function dnNote_')) + 2) + '\nreturn dnNote_;')({ now: () => clock.t }, (m, bad) => said.push([m, bad])); return { dn, said }; };
    const clock = { t: 1e12 };
    const { dn, said } = run(clock);
    dn(); dn(); clock.t += 4 * 60 * 1000; dn();
    assert.equal(said.length, 1, name + ': three calls inside five minutes say it once');
    clock.t += 61 * 1000; dn();
    assert.equal(said.length, 2, name + ': and again after five minutes');
    assert.match(said[0][0], /Alama ya d \(notisi ya madai\) haipatikani sasa \/ The d mark \(demand notice\) is not available right now/);
    assert.equal(said[0][1], undefined, name + ': not shown as an error');
  }
});

test('PHONE: a defaulter\'s row wears the circle FIRST on the name line (a long name never pushes it off), the sheet wears it beside the REF, and a row without dn is as it was', () => {
  const call = callPage_();
  const src = call.slice(call.indexOf('function dnMark_()'), call.indexOf('/* ================= bottom sheet'));
  const make = new Function('esc', 'telHref', 'money', 'statusChip', src + '\nreturn { rowHtml, dnMark_ };')(esc_, v => '+255' + v, v => String(v), s => '<i>' + s + '</i>');
  const { rowHtml, dnMark_ } = make;
  const base = { ref: '501', name: 'MDAIWA <A>', contact: '0714', team: 'KONGOWE', amt: 90000, installment: 9000, custStatus: 'Chronic', fuStatus: '', ds: '3-12' };
  const marked = rowHtml({ ...base, dn: 1 }, false), plain = rowHtml(base, false);
  assert.ok(marked.includes('<div class="crow-name">' + dnMark_() + 'MDAIWA &lt;A&gt;'), 'the circle first, then the escaped name');
  assert.equal(marked.replace(dnMark_(), ''), plain, 'a marked row is the plain row plus the circle, nothing else');
  assert.ok(!plain.includes('class="dn"'));
  assert.ok(!rowHtml({ ...base, dn: 1, called: true }, false).includes('class="dn"><'), 'and the tick still follows the name');
  assert.ok(rowHtml({ ...base, dn: 1, called: true }, false).includes('MDAIWA &lt;A&gt; <span class="tick">'), 'the called-today tick is where it was');
  const sheet = call.slice(call.indexOf('function sheetSkeleton'), call.indexOf('function historyHtml'));
  assert.ok(sheet.includes(`<span class="refunit">REF ' + esc(r.ref) + (r.dn ? ' ' + dnMark_() : '')`), 'the sheet\'s REF line carries it, inside the REF unit that never breaks (a no-break space does not hold before an inline-flex box)');
  assert.match(call, /\.dn\{display:inline-flex;[^}]*border:1\.5px solid var\(--bad\);border-radius:50%;[^}]*flex:0 0 auto\}/, 'a circle that does not shrink');
});

test('PHONE: the list says it when the server could not have the set (one bit of the one line), and a search says it once; the cache of an older build is read as "had"', () => {
  const call = callPage_();
  assert.ok(call.includes("S.asOf[src] = { date: d.asOf || null, stale: !!d.stale, dnOk: d.dnOk !== false, xOk: d.xOk !== false };"), 'the list answer is kept with whether the marks (the d and the 18) were had');
  assert.ok(call.includes("if (a && a.dnOk === false) bits.push('alama ya d haipatikani sasa');") && call.includes("if (a && a.xOk === false) bits.push('alama ya + haipatikani sasa');"), 'the one line above the list says so, for each mark');
  assert.ok(/marksNote_\(d\);\s*\n\s*var rows = \(d && d\.ok !== false && d\.rows\) \|\| \[\];/.test(call), 'the search says it');
  // a list kept on the device by an older build has no dnOk: undefined is not false, so it says nothing
  const note = call.slice(call.indexOf('function listNote_()'), call.indexOf('function emptyWhy_'));
  assert.ok(/a\.dnOk === false/.test(note) && /a\.xOk === false/.test(note) && !/!a\.dnOk/.test(note) && !/!a\.xOk/.test(note), 'only an explicit false says it');
  assert.equal((note.match(/return '<div style=/g) || []).length, 1, 'still ONE line above the list, never two');
});

/* =====================================================================================
   THE CIRCLED 18 ON THE TWO PAGES (handbook Part 179)

     "add a 18 in a cycle icon so as to notice extra followeiup customers by just card / So a costomer could have even the two cycles behind of name if both are to be there"
                                                                                                                                       -- the owner, 30 Nov 2026

   The server says which rows carry `x18`; the pages only draw it, AFTER the d where a customer has both. These RUN the pages' own functions on stand-ins, as the d's tests above do.
   ===================================================================================== */
// A SMALL RED + INSIDE A CIRCLE since Part 184's addendum 1 ("That cross you made is too bigger it outshines the d ... please reduce it" ... "Put it in a cycle", the owner, 1 Dec 2026). It was a bare
// cross that filled the 15 pixels (Part 184: "a + red cross that's equal in all 4 dimensions same size": the arms are still equal) and a circled 18 before that (Part 179). The flag is still `x18`.
const X18_PATH = 'M4 0h2v4h4v2H6v4H4V6H0V4h4z';
const X18_BOX = 10;                                                       // the path's own box (the svg's viewBox), drawn 8 pixels wide inside the 15-pixel circle
const X18_MARK = '<span class="x18" role="img" title="Ufuatiliaji wa ziada / Extra followup" aria-label="Ufuatiliaji wa ziada / Extra followup"><svg viewBox="0 0 10 10" aria-hidden="true" focusable="false"><path d="' + X18_PATH + '"/></svg></span>';

test('THE MARK IS A SMALL + IN THE d\'S OWN CIRCLE: the shape both pages draw is the same under a quarter turn (four equal arms), is drawn 8 pixels wide inside a 15-pixel ring like the d\'s, and holds no text (nothing reads as a number, nothing is copied with a REF)', () => {
  // The path, walked: absolute M/H/V and relative h/v only (that is all it uses; anything else fails here on purpose).
  const pts = []; let x = 0, y = 0;
  for (const m of X18_PATH.matchAll(/([MHVhvz])(-?\d*\.?\d+)?(?:[ ,](-?\d*\.?\d+))?/g)) {
    const c = m[1], a = Number(m[2]), b = Number(m[3]);
    if (c === 'M') { x = a; y = b; } else if (c === 'h') x += a; else if (c === 'v') y += a; else if (c === 'H') x = a; else if (c === 'V') y = a; else if (c === 'z') continue;
    pts.push([x, y]);
  }
  assert.equal(pts.length, 12, 'a plus has twelve corners');
  assert.equal(X18_PATH.replace(/[MHVhvz0-9 .,-]/g, ''), '', 'the path uses nothing this walk does not read');
  const key = q => q.map(([a, b]) => a + ',' + b).sort().join(' ');
  const turn = ([a, b]) => [X18_BOX - b, a];                              // a quarter turn about the middle of the shape's own box
  assert.equal(key(pts.map(turn)), key(pts), 'turned a quarter, the corners are the same corners: the four arms are equal ("equal in all 4 dimensions same size")');
  assert.deepEqual([Math.min(...pts.map(q => q[0])), Math.max(...pts.map(q => q[0])), Math.min(...pts.map(q => q[1])), Math.max(...pts.map(q => q[1]))], [0, X18_BOX, 0, X18_BOX], 'it reaches every edge of its own box, so the 8 pixels it is drawn at are all shape');
  const xs = [...new Set(pts.map(q => q[0]))].sort((a, b) => a - b);
  assert.deepEqual(xs, [0, 4, 6, 10], 'each arm is 4 long and 2 thick of 10: a thin +, no heavier than the letter d beside it (the bare cross was 5 thick of 15)');
  assert.equal(X18_MARK.replace(/<[^>]*>/g, ''), '', 'no text inside the mark');
  for (const [name, src] of [['portal', appCore()], ['phone', callPage_()]]) {
    assert.ok(src.includes(X18_MARK), name + ': draws exactly this');
    const rule = src.match(/\.x18\{display:inline-flex;[^}]*\}/), dn = src.match(/\.dn\{display:inline-flex;[^}]*\}/);
    assert.ok(rule && dn, name + ': both rules are there');
    assert.ok(/width:15px;height:15px;/.test(rule[0]) && /color:var\(--bad\)/.test(rule[0]), name + ': fifteen pixels square, in the red of the arrears');
    // "Put it in a cycle": the d's own ring, word for word, so the two circles can never drift apart in size, weight or colour
    const ringOf = r => (r.match(/border:[^;]*;border-radius:[^;]*;/) || [''])[0];
    assert.equal(ringOf(rule[0]), 'border:1.5px solid var(--bad);border-radius:50%;', name + ': a ring, fully rounded');
    assert.equal(ringOf(rule[0]), ringOf(dn[0]), name + ': and it is the d\'s ring exactly');
    assert.ok(/width:15px;height:15px;/.test(dn[0]) && /box-sizing:border-box/.test(rule[0]) && /box-sizing:border-box/.test(dn[0]), name + ': the two circles are the same size, ring included');
    // "please reduce it": the shape is 8 of the 15 pixels (it was all 15), whole pixels so that it sits in the middle of the 12 the ring leaves
    assert.match(src, /\.x18 svg\{display:block;width:8px;height:8px;fill:currentColor\}/, name + ': the shape is 8 pixels and takes the span\'s colour');
    assert.ok(!/\.x18 svg\{[^}]*(?:width|height):1[0-9]px/.test(src), name + ': never the 15-pixel shape again');
    assert.ok(!src.includes('M5 0h5v5h5v5h-5v5H5v-5H0V5h5z'), name + ': the bare cross is gone');
    assert.ok(!/>18<\/span>/.test(src), name + ': the circled 18 is gone');
  }
});

test('PORTAL: a column named ref draws the circled 18 after the REF (and after the d) of a row that says x18, in every table, and nothing else does', () => {
  const app = appCore();
  const src = app.slice(app.indexOf('function dnMark_()'), app.indexOf('function isNum('));
  const cellHtml = new Function('esc', 'cellText', 'telHref_', 'toast', src + '\nreturn cellHtml;')(esc_, (r, c) => String(r[c.key] == null ? '' : r[c.key]), v => '+255' + v, () => {});
  const dn = new Function(src.slice(0, src.indexOf('var DN_NOTE_AT')) + '\nreturn dnMark_;')()();
  const ref = { key: 'ref', label: 'REF', kind: 'text' };
  assert.equal(cellHtml({ ref: '4231948032', x18: 1 }, ref), '4231948032' + X18_MARK, 'the REF, then the circled 18');
  assert.equal(cellHtml({ ref: '4231948032', dn: 1, x18: 1 }, ref), '4231948032' + dn + X18_MARK, 'a customer with BOTH wears both, the d first: "the two cycles behind of name"');
  assert.equal(cellHtml({ ref: '4231948032', dn: 1 }, ref), '4231948032' + dn, 'the d alone is as it was');
  assert.equal(cellHtml({ ref: '4231948032' }, ref), '4231948032', 'neither: no circle');
  assert.equal(cellHtml({ ref: '4231948032', x18: 0 }, ref), '4231948032', 'x18 0 is not in Extra followup');
  assert.equal(cellHtml({ ref: '1', x18: 1, team: 'T' }, { key: 'team', label: 'Team', kind: 'text' }), 'T', 'another column of a marked row is as it was');
  assert.equal(cellHtml({ ref: '<b>x</b>', x18: 1 }, ref), '&lt;b&gt;x&lt;/b&gt;' + X18_MARK, 'the REF is still escaped; the mark is the page\'s own markup, never a row\'s value');
  const exporter = app.slice(app.indexOf('function exportBoard(id, kind){'), app.indexOf('function exportBoard(id, kind){') + 3500);
  assert.ok(!/x18Mark_|\.x18\b/.test(exporter), 'a table\'s Excel, JPG and CSV read the cell\'s text and carry no circle');
  assert.match(app, /\.x18\{display:inline-flex;[^}]*color:var\(--bad\);/, 'the circled + in the d\'s own red: it is told from the d by what is inside the ring');
});

test('PORTAL DARK MODE: the circled d and the circled 18 are lighter tints under body.dark, each read at least 4.5 to 1 on every dark background it can sit on, and the light theme is untouched (handbook Part 179, addendum 1)', () => {
  const app = appCore();
  // The dark theme's own backgrounds are READ from its rule, never typed here, so a change of the palette is judged too.
  const block = app.match(/body\.dark\{(--zebra:[^}]*)\}/);
  assert.ok(block, 'the dark theme\'s variables are where they were');
  const vars = Object.fromEntries([...block[1].matchAll(/--([\w-]+):(#[0-9A-Fa-f]{6})/g)].map(m => [m[1], m[2]]));
  const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const lum = h => { const n = parseInt(h.slice(1), 16); return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // every dark background a mark can sit on: the card, the zebra row, the total and footer rows (--b50), the page itself
  const grounds = ['card', 'zebra', 'b50', 'bg'].map(k => { assert.ok(vars[k], 'the dark theme defines --' + k); return [k, vars[k]]; });
  const tints = {};
  for (const cls of ['dn', 'x18']) {
    // both have a ring since Part 184's addendum 1 (a border in the same tint as what is inside it)
    const m = app.match(new RegExp('body\\.dark \\.' + cls + '\\{color:(#[0-9A-Fa-f]{6});border-color:(#[0-9A-Fa-f]{6})\\}'));
    assert.ok(m, 'body.dark .' + cls + ' has a colour of its own, ring included: --bad is chosen for a white page and body.dark does not redefine it');
    assert.equal(m[1].toLowerCase(), m[2].toLowerCase(), 'the ring of .' + cls + ' is the colour of what is inside it');
    for (const [k, bg] of grounds) assert.ok(ratio(m[1], bg) >= 4.5, '.' + cls + ' ' + m[1] + ' on the dark ' + k + ' ' + bg + ' reads ' + ratio(m[1], bg).toFixed(2) + ' to 1, under 4.5');
    // the light theme: the mark is still drawn in the page's own variable for it, not in a colour typed into the rule
    assert.match(app, new RegExp('\\.' + cls + '\\{display:inline-flex;[^}]*color:var\\(--bad\\)'), 'the light theme still draws .' + cls + ' in var(--bad)');
    tints[cls] = m[1].toLowerCase();
  }
  assert.equal(tints.dn, tints.x18, 'in the dark the d and the circled + are the same lighter red, as they are the same red in the light: what is inside the ring tells them apart');
});

test('PHONE: a defaulter\'s row wears the 18 right after the d and before the name, the sheet wears both beside the REF, and a row without x18 is as it was', () => {
  const call = callPage_();
  const src = call.slice(call.indexOf('function dnMark_()'), call.indexOf('/* ================= bottom sheet'));
  const { rowHtml, dnMark_, x18Mark_ } = new Function('esc', 'telHref', 'money', 'statusChip', src + '\nreturn { rowHtml, dnMark_, x18Mark_ };')(esc_, v => '+255' + v, v => String(v), s => '<i>' + s + '</i>');
  assert.equal(x18Mark_(), X18_MARK, 'the same circle on both pages');
  const base = { ref: '501', name: 'MDAIWA <A>', contact: '0714', team: 'KONGOWE', amt: 90000, installment: 9000, custStatus: 'Chronic', fuStatus: '', ds: '3-12' };
  const plain = rowHtml(base, false);
  const x = rowHtml({ ...base, x18: 1 }, false);
  assert.ok(x.includes('<div class="crow-name">' + X18_MARK + 'MDAIWA &lt;A&gt;'), 'the 18 first, then the escaped name');
  assert.equal(x.replace(X18_MARK, ''), plain, 'a marked row is the plain row plus the circle, nothing else');
  const both = rowHtml({ ...base, dn: 1, x18: 1 }, false);
  assert.ok(both.includes('<div class="crow-name">' + dnMark_() + X18_MARK + 'MDAIWA &lt;A&gt;'), 'both: the d, then the 18, then the name');
  assert.ok(rowHtml({ ...base, x18: 1, called: true }, false).includes('MDAIWA &lt;A&gt; <span class="tick">'), 'the called-today tick is where it was');
  assert.ok(!plain.includes('class="x18"'));
  const sheet = call.slice(call.indexOf('function sheetSkeleton'), call.indexOf('function historyHtml'));
  assert.ok(sheet.includes(`<span class="refunit">REF ' + esc(r.ref) + (r.dn ? ' ' + dnMark_() : '') + (r.x18 ? ' ' + x18Mark_() : '') + '</span>`), 'the sheet\'s REF line carries the d and then the 18 inside the REF unit: the 18 never drops alone onto a second line');
  /* THE RULE IS READ AS CSS, NOT AS TEXT: a pattern also matches the rule inside a comment or a dead @media block, and a second read commented the portal's rule out with every check green
     (the browser check now measures the drawer too: x18-mark.mjs, section 16). So the style blocks are taken out of the page, their comments are dropped, and the rule must sit at the top level. */
  const liveRule = (src, rule) => {
    const css = [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
    for (let at = css.indexOf(rule); at >= 0; at = css.indexOf(rule, at + 1)) {
      let depth = 0;
      for (let i = 0; i < at; i++) { if (css[i] === '{') depth++; else if (css[i] === '}') depth--; }
      if (depth === 0) return true;
    }
    return false;
  };
  assert.ok(liveRule(call, '.refunit{white-space:nowrap}'), 'the unit does not break (the phone page): a live rule at the top level of the style block, not a comment or a dead @media block');
  assert.ok(/<div class="sub">'\+esc\(r\.team\|\|''\)\+' · <span class="refunit">REF '\+esc\(r\.ref\)\+\(r\.dn \? dnMark_\(\) : ''\)\+\(r\.x18 \? x18Mark_\(\) : ''\)\+'<\/span><\/div>'/.test(appCore()), 'the portal\'s drawer line is the same unit');
  assert.ok(liveRule(appCore(), '.refunit{white-space:nowrap}'), 'and its rule is in the portal page too, live');
  assert.match(call, /\.x18\{display:inline-flex;[^}]*color:var\(--bad\);[^}]*flex:0 0 auto\}/, 'a mark that does not shrink');
});

test('BOTH PAGES: one note, once in five minutes, in ONE toast: the d\'s alone, the 18\'s alone, or both named together (a toast replaces the one before it)', () => {
  for (const [name, src] of [['portal', appCore()], ['phone', callPage_()]]) {
    const a = src.indexOf('var DN_NOTE_AT = 0;');
    const b = src.indexOf('function marksNote_(');
    assert.ok(a > 0 && b > a, name + ': the notes sit together');
    const body = src.slice(a, src.indexOf('\n}\n', b) + 3);
    const run = () => {
      const clock = { t: 1e12 }, said = [];
      const f = new Function('Date', 'toast', body + '\nreturn { marksNote_, dnNote_, x18Note_ };')({ now: () => clock.t }, (m, bad) => said.push([m, bad]));
      return { ...f, clock, said };
    };
    let r = run();
    r.marksNote_({ dnOk: false }); r.marksNote_({ dnOk: false });
    assert.equal(r.said.length, 1, name + ': the d alone is said once');
    assert.match(r.said[0][0], /Alama ya d \(notisi ya madai\) haipatikani sasa/);
    r = run();
    r.marksNote_({ xOk: false }); r.marksNote_({ xOk: false }); r.clock.t += 4 * 60 * 1000; r.marksNote_({ xOk: false });
    assert.equal(r.said.length, 1, name + ': the 18 alone is said once in five minutes');
    assert.match(r.said[0][0], /Alama ya \+ \(ufuatiliaji wa ziada\) haipatikani sasa \/ The \+ mark \(extra followup\) is not available right now/);
    assert.equal(r.said[0][1], undefined, name + ': not shown as an error');
    r.clock.t += 61 * 1000; r.marksNote_({ xOk: false });
    assert.equal(r.said.length, 2, name + ': and again after five minutes');
    r = run();
    r.marksNote_({ dnOk: false, xOk: false }); r.marksNote_({ dnOk: false, xOk: false });
    assert.equal(r.said.length, 1, name + ': both missing is ONE toast, said once');
    assert.match(r.said[0][0], /Alama za d na \+ hazipatikani sasa \/ The d and \+ marks are not available right now/);
    r.marksNote_({ xOk: false });
    assert.equal(r.said.length, 1, name + ': and the 18 is not said again alone straight after: the combined toast stamped both');
    // the d alone is said; a minute later the 18 is missing too: the 18 has NOT been said, so the combined line is (the d's five minutes must not silence it), and the mirror
    r = run();
    r.marksNote_({ dnOk: false }); r.clock.t += 60 * 1000; r.marksNote_({ dnOk: false, xOk: false });
    assert.equal(r.said.length, 2, name + ': the d alone, then both a minute later: the 18 is not silenced by the d\'s five minutes');
    assert.match(r.said[1][0], /Alama za d na \+ hazipatikani sasa/);
    r = run();
    r.marksNote_({ xOk: false }); r.clock.t += 60 * 1000; r.marksNote_({ dnOk: false, xOk: false });
    assert.equal(r.said.length, 2, name + ': the 18 alone, then both a minute later: the d is not silenced by the 18\'s five minutes');
    assert.match(r.said[1][0], /Alama za d na \+ hazipatikani sasa/);
    r = run();
    r.marksNote_({}); r.marksNote_(null); r.marksNote_({ dnOk: true, xOk: true }); r.marksNote_({ rows: [] });
    assert.equal(r.said.length, 0, name + ': an answer that had both says nothing');
  }
});

test('BOTH PAGES: the 18 is drawn by one function each and says only "Extra followup" -- no word of the write-off in its markup, its notes or its tooltip', () => {
  for (const [name, src] of [['portal', appCore()], ['phone', callPage_()]]) {
    const a = src.indexOf('function x18Mark_()');
    const code = src.slice(a, src.indexOf('\n}\n', src.indexOf('function marksNote_(')) + 3).replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(code.includes(X18_MARK.replace(/"/g, '"')), name + ': the markup is the one the tests hold');
    assert.ok(!/write.?off|written off|kufuta|futa deni/i.test(code), name + ': no write-off word in the code of the 18 and its notes');
    assert.equal((src.match(/function x18Mark_\(\)/g) || []).length, 1, name + ': defined once');
  }
});

test('THE PHONE PAGE HAS NO WORD OF THE WRITE-OFF, comments included (handbook Part 177): every officer fetches public/call.html, and a comment is a place a person can read', () => {
  const call = callPage_();
  assert.deepEqual(findWords(call, STAFF_WORDS), [], 'public/call.html names the write-off somewhere (view-source shows it to staff): reword it. NOTE the list also bans the everyday Swahili for "delete" (kufuta, imefutwa: the write-off is called that in Swahili): a legitimate delete label is worded another way ("ondoa" = remove), or the list in test/staff-words.mjs is narrowed on purpose, with the owner\'s word');
});

test('THE PORTAL PAGE\'S CODE OF THE TWO MARKS HAS NO WORD OF THE WRITE-OFF either, comments included: from the d\'s comment to the end of the marks block', () => {
  const app = appCore();
  // the script's own block: the d's comment to the end of marksNote_ (cellHtml, which follows, is the table cell's renderer, not the marks'); and the two style rules with their comments
  const a = app.indexOf('/* THE DEMAND-NOTICE MARK --'), b = app.indexOf('function cellHtml(r, c){');
  const c = app.indexOf('/* THE DEMAND-NOTICE MARK (Part 173)'), d = app.indexOf('/* "All the names became blue');
  assert.ok(a > 0 && b > a && c > 0 && d > c, 'the marks\' blocks are found');
  const block = app.slice(a, b), css = app.slice(c, d);
  assert.ok(block.length > 2000 && block.includes('function x18Mark_()') && block.includes('function marksNote_('), 'the script block is the whole of both marks and their notes');
  assert.ok(css.includes('.x18{') && css.includes('.dn{'), 'the style block holds both circles');
  assert.deepEqual(findWords(block, STAFF_WORDS), [], 'the marks\' code and its comments in public/app.html name the write-off: reword it');
  assert.deepEqual(findWords(css, STAFF_WORDS), [], 'the marks\' style rules and their comments in public/app.html name the write-off: reword them');
});

test('A COPIED REF IS THE REF ALONE: the d and the 18 are not selectable text on either page, so a REF copied out of a list or a sheet does not carry "d" or "18" with it', () => {
  for (const [name, src] of [['portal', appCore()], ['phone', callPage_()]]) {
    for (const cls of ['dn', 'x18']) {
      const m = src.match(new RegExp('\\.' + cls + '\\{display:inline-flex;[^}]*\\}'));
      assert.ok(m, name + ': the .' + cls + ' rule is there');
      // the standard property must be there ON ITS OWN: /user-select:none/ also matches inside -webkit-user-select:none, and Chromium honours the prefixed form alone, so neither this test nor the browser check saw a rule that lacked it (a second read, 30 Nov)
      assert.ok(/(^|[^-\w])user-select:none/.test(m[0]), name + ': .' + cls + ' carries the standard user-select:none');
      assert.ok(/-webkit-user-select:none/.test(m[0]), name + ': .' + cls + ' carries the prefixed form the older web views need');
    }
  }
});

test('A FACTS ROW MUTES ITS OWN LABEL ONLY: the rule is a child selector, so a mark inside the Legal pick list\'s first span keeps its own colour (the descendant form beat it: handbook Part 178 had the same bug in .factrow)', () => {
  const app = appCore();
  assert.match(app, /\.frow>span:first-child\{color:var\(--mut\)\}/, 'the label of a facts row is its direct first span');
  assert.ok(!/\.frow span:first-child/.test(app), 'and the descendant form is gone');
  const legal = readFileSync(join(PUBLIC, 'mod', 'legal.js'), 'utf-8');
  assert.match(legal, /<small>'\+esc\(r\.ref\)\+\(r\.dn \? dnMark_\(\) : ''\)\+\(r\.x18 \? x18Mark_\(\) : ''\)/, 'the marks of the pick list are still inside the row\'s first span (the case the rule must not reach)');
});

test('THE WRITE-OFF TAB (the audit\'s own module) says whether the 18 can be drawn yet: nothing when it is on, the server\'s note when it is not', () => {
  const mod = readFileSync(join(PUBLIC, 'mod', 'writeoff.js'), 'utf-8');
  const a = mod.indexOf('function woMarkNote_(m){');
  assert.ok(a > 0, 'the function is in the module');
  const woMarkNote_ = new Function('esc', mod.slice(a, mod.indexOf('\n}\n', a) + 3) + '\nreturn woMarkNote_;')(esc_);
  assert.equal(woMarkNote_(null), '');
  assert.equal(woMarkNote_({ on: true, customers: 12 }), '', 'on: nothing to say');
  assert.equal(woMarkNote_({ on: false, why: 'missing', note: 'run <b>db/RUN-ME-096</b>' }), '<div class="note">⚠ run &lt;b&gt;db/RUN-ME-096&lt;/b&gt;</div>', 'the server\'s own words, escaped');
  assert.ok(/\+ woMarkNote_\(d\.extraMark\)/.test(mod), 'drawn on the tab, beside the note about the totals');
});

/* =====================================================================================
   THE DISBURSEMENT DATE ON THE CUSTOMER'S SHEET -- "Status / Disb" (30 Nov 2026, handbook Part 178)
   =====================================================================================
   "At customer card / Row of hali ya mteja / customer status just name it short into: Status / Disb
    [e.g Chronic 5 Jun 24] / For us to notice dib date of customer right there since the disb date is
    already in the def file columns" -- the owner

   These RUN the page's own code (the helpers and the sheet builder, cut out of call.html) on stand-ins.
*/
function disbPage_() {
  const call = callPage_();
  // the page's own statusChip comes with the helpers (it sits right before them), so the chip is the real one
  const helpers = call.slice(call.indexOf('function statusChip'), call.indexOf('/* ================= native bridge'));
  const sheetSrc = call.slice(call.indexOf('function sheetSkeleton'), call.indexOf('function historyHtml'));
  assert.ok(helpers.includes('function disbShort_') && helpers.includes('function disbHtml_') && helpers.startsWith('function statusChip'), 'the slice holds the chip and both helpers');
  assert.ok(sheetSrc.startsWith('function sheetSkeleton') && sheetSrc.includes('Status / Disb'), 'the slice holds the sheet builder');
  const fns = new Function('esc', 'money', 'telHref', 'locIcons_', 'dnMark_', 'S',
    helpers + '\n' + sheetSrc + '\nreturn { disbShort_, disbHtml_, sheetSkeleton };')(
    esc_, v => String(v), v => String(v), () => '', () => '', { boot: { fuStatuses: [] } });
  return { call, ...fns };
}

test('PHONE: the date is made short as the owner wrote it ("5 Jun 24"), by splitting the stored day, and a day that does not exist is no day', () => {
  const { disbShort_ } = disbPage_();
  assert.equal(disbShort_('2024-06-05'), '5 Jun 24', 'the owner\'s own example');
  ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].forEach((m, i) =>
    assert.equal(disbShort_('2026-' + String(i + 1).padStart(2, '0') + '-11'), '11 ' + m + ' 26', 'month ' + (i + 1)));
  assert.equal(disbShort_('2026-01-09'), '9 Jan 26', 'no zero before the day');
  assert.equal(disbShort_('2025-12-31'), '31 Dec 25', 'the last day of the year, and no shifting by a time zone');
  assert.equal(disbShort_('2024-02-29'), '29 Feb 24', 'a leap day exists');
  for (const bad of ['', null, undefined, 'x', '2023-02-29', '2024-02-31', '2024-13-01', '2024-00-10', '2024-06-00', '0024-06-05',
    '05/06/2024', '2024-6-5', '2024-06-05T00:00:00', '2024-06-055', 20240605, {}]) {
    assert.equal(disbShort_(bad), '', 'not a day: ' + JSON.stringify(bad));
  }
});

test('PHONE: a row with the field and no date says so with a dash; a row from before the field was carried says nothing about it', () => {
  const { disbHtml_ } = disbPage_();
  assert.equal(disbHtml_({ disb: '2024-06-05' }), '<span class="dt">5 Jun 24</span>');
  for (const none of ['', null, '2024-02-31', 'garbage']) {
    assert.equal(disbHtml_({ disb: none }), '<span class="dt none">\u2014</span>', 'the list was asked and the row holds no date: the dash says so (' + JSON.stringify(none) + ')');
  }
  assert.equal(disbHtml_({}), '', 'an older cached row never carried the field: nothing, because a dash would claim there is no date');
});

test('PHONE: the sheet\'s status row is "Status / Disb": the chip, then the short date, in one value; the old label is gone; no status, no row', () => {
  const { call, sheetSkeleton } = disbPage_();
  const base = { ref: '501', name: 'MDAIWA', team: 'KONGOWE', contact: '0714', amt: 90000, installment: 9000, custStatus: 'Chronic', fuStatus: '', ds: '3-12', disb: '2024-06-05' };
  const html = sheetSkeleton(base);
  assert.ok(html.includes('<div class="factrow"><span>Status / Disb</span><span class="fv"><span class="chip mut">Chronic</span> <span class="dt">5 Jun 24</span></span></div>'),
    '"Chronic 5 Jun 24", the owner\'s own example, as one value after the label');
  assert.ok(!/Hali ya mteja|Customer status/.test(html) && !/Hali ya mteja \/ Customer status/.test(call), 'the old label is gone, from the sheet and from the page');
  assert.ok(sheetSkeleton({ ...base, disb: '' }).includes('<span class="fv"><span class="chip mut">Chronic</span> <span class="dt none">\u2014</span></span>'), 'no date on file: a dash');
  const old = { ...base }; delete old.disb;
  assert.ok(sheetSkeleton(old).includes('<span class="fv"><span class="chip mut">Chronic</span> </span>'), 'an older cached row: the chip alone');
  assert.ok(!sheetSkeleton({ ...base, custStatus: '' }).includes('Status / Disb'), 'a customer with no status has no row (a search hit that is not in a book)');
  // every other row of the sheet is where it was, in the order it was
  const labels = [...html.matchAll(/<div class="factrow"><span>([^<]*)<\/span>/g)].map(m => m[1]);
  assert.deepEqual(labels, ['Deni / Arrears', 'Rejesho', 'Status / Disb', 'D.S', 'Mdhamini / Guarantor']);
  // the page's own text goes through esc(): a hostile status or date never becomes markup
  const hostile = sheetSkeleton({ ...base, custStatus: '<b>x</b>', disb: '<i>2024-06-05</i>' });
  assert.ok(!hostile.includes('<b>x</b>') && hostile.includes('&lt;b&gt;x&lt;/b&gt;'), 'the status is escaped by the chip builder');
  assert.ok(hostile.includes('<span class="dt none">\u2014</span>') && !hostile.includes('<i>2024-06-05</i>'), 'a date that is not a stored day is a dash, never markup');
});

test('PHONE: the label\'s muted colour is for the label only (a chip inside the value must keep its own colour), and CALL_BUILD moved', () => {
  const call = callPage_();
  const css = call.slice(call.indexOf('<style'), call.indexOf('</style>')).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(/\.factrow>span:first-child\{color:var\(--mut\)\}/.test(css), 'a direct child only');
  assert.ok(!/\.factrow span:first-child/.test(css), 'the descendant form is gone: as a descendant selector it reached the first span of a wrapper, and a chip is a span, so the chip would have turned grey (it is more specific than .chip.ok)');
  assert.ok(/\.factrow \.fv\{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;/.test(css), 'the value is a wrapping row, pushed to the right like every other value');
  assert.ok(/\.factrow \.fv \.dt\{font-weight:600;white-space:nowrap\}/.test(css) && /\.factrow \.fv \.dt\.none\{color:var\(--mut\);font-weight:400\}/.test(css),
    'the date is plain text colour and only the dash is muted (a date in the label\'s grey reads as the label)');
  assert.ok(!/var CALL_BUILD = '2026-11-29-a'/.test(call), 'CALL_BUILD moved, so every handset picks the sheet up');
});

/* THE LOST BUTTON ON THE OFFICER LOCATIONS LIST (handbook Part 183): "this list of locations should be the one to have a lost button".
   The page's own code is RUN here on stand-ins: which rows get a button, what the form says for each kind of row, what a press sends, and what
   it does with the answer. The page decides nothing about who may press: it draws what the server sent. */
test('Officer locations: a row the server says may be pressed has a lost button, the form fits the kind of row, a press sends the row\'s id and name (never a code), and the answer is told', async () => {
  const rep = page('reports');
  const a = rep.indexOf('var OL_ROWS_ = [], OL_CAN_LOST_ = false;'), b = rep.indexOf('/* The lost phones\' card.');
  assert.ok(a > 0 && b > a, 'the button\'s code is where it is expected');
  const code = rep.slice(a, b);
  assert.ok(/OL_ROWS_ = located; OL_CAN_LOST_ = d\.canLost === true;/.test(rep), 'the view keeps the rows it drew and what the server said about pressing');
  assert.ok(/located\.map\(function\(r, i\)\{/.test(rep) && /esc\(r\.name\) \+ '<\/a>' \+ olLostBtn_\(r, i\) \+ '<\/td>'/.test(rep), 'the button stands beside the name, in the first column (the one that is on screen at any width)');
  const calls = [], toasts = [], st = { drawer: null, closed: 0, rendered: 0, els: {} };
  const el = () => ({ value: '', disabled: false, textContent: '', onclick: null });
  let answer = () => Promise.resolve({ ok: true, via: 'code', name: 'ZED M', newCode: 'ZEDNEW7', handsets: [{ name: 'ZED M' }] });
  const ctx = {
    esc: s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    drawer: html => { st.drawer = html; st.els = {}; for (const m of html.matchAll(/id="([A-Za-z0-9_]+)"/g)) st.els[m[1]] = el(); },
    closeDrawer: () => { st.closed += 1; st.drawer = null; }, render: () => { st.rendered += 1; },
    toast: (m, bad) => toasts.push({ m, bad: !!bad }), srv: (fn, args) => { calls.push({ fn, args }); return answer(); },
    document: { getElementById: id => st.els[id] || null },
  };
  vm.createContext(ctx); vm.runInContext(code + '\nthis.set = function(rows, can){ OL_ROWS_ = rows; OL_CAN_LOST_ = can; };', ctx);
  const rows = [
    { name: 'ZED M', role: 'OPM', source: 'portal', rid: 'ab12'.repeat(6) },
    { name: 'ASHA <img src=x onerror=alert(1)>', role: 'OFFICER', source: 'calls', id: 'Uoff', leader: false },
    { name: 'A LEADER', role: 'MANAGER', source: 'calls', id: 'Ulead', leader: true },
    { name: 'ZED M (SIMU IMEPOTEA)', role: 'SIMU IMEPOTEA', source: 'portal', lost: true, rid: 'cd34'.repeat(6) },   // the server never sends an id for a lost row: the page must not need that to be so
    { name: 'THE ADMIN', role: 'ADMIN', source: 'portal' },          // the viewer's own code: the server sent no id
    { name: 'WAITING FOR A PHONE', role: 'OPM', source: 'calls', id: 'Ufree' },   // no phone signed in on the row: the server sent no `leader`
  ];
  // WHO GETS A BUTTON: only a row that carries what a press sends back, only when the server said this viewer may press.
  ctx.set(rows, true);
  const btns = rows.map((r, i) => ctx.olLostBtn_(r, i));
  assert.deepEqual(btns.map(x => x !== ''), [true, true, true, false, false, false]);
  assert.match(btns[1], /onclick="olLost_\(1\)"/, 'a button names its row by its place in the list');
  for (const h of btns) { assert.equal(h.includes('ab12'), false, 'no id is written into the markup'); assert.equal(h.includes('Uoff'), false); }
  ctx.set(rows, false);
  assert.deepEqual(rows.map((r, i) => ctx.olLostBtn_(r, i)), ['', '', '', '', '', ''], 'a view-only code (canLost false) is drawn no button at all');
  ctx.set(rows, true); ctx.olLost_(5); assert.equal(st.drawer, null, 'a row with no phone on it opens no form even if the function is reached'); ctx.set(rows, false);
  ctx.olLost_(0); assert.equal(st.drawer, null, 'and a press that reaches the function anyway opens nothing');
  // A CODE'S ROW: the warning not to change the code, the three things that happen, and a box for the person's new code.
  ctx.set(rows, true);
  ctx.olLost_(0);
  assert.match(st.drawer, /Do not change or delete the old code/); assert.match(st.drawer, /id="olNew"/); assert.match(st.drawer, /ZED M &middot; OPM &middot; HOPE PMO/);
  st.els.olNew.value = '  ZEDNEW7 ';
  st.els.olGo.onclick();
  assert.equal(st.els.olGo.disabled, true, 'one press: the button is off while the server works');
  st.els.olGo.onclick();
  assert.equal(calls.length, 1, 'a second tap while it is saving sends nothing');
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0])), { fn: 'phoneLostRow', args: { source: 'portal', rid: 'ab12'.repeat(6), name: 'ZED M', newCode: 'ZEDNEW7' } });
  await new Promise(r => setImmediate(r));
  assert.equal(st.closed, 1); assert.equal(st.rendered, 1, 'the list is read again: the phone is now in the lost card, first');
  assert.match(toasts[0].m, /the old code opens nothing and is still listened to/); assert.match(toasts[0].m, /ZEDNEW7/); assert.match(toasts[0].m, /1 HOPE Calls handset/); assert.equal(toasts[0].bad, false);
  // AN OFFICER'S HANDSET: no code behind it, so no new-code box and no word about a code; the name is drawn as text.
  ctx.olLost_(1);
  assert.equal(/id="olNew"/.test(st.drawer), false); assert.equal(/Do not change or delete/.test(st.drawer), false);
  assert.match(st.drawer, /registers on their next phone as usual/); assert.equal(st.drawer.includes('<img'), false, 'a name is text, never markup'); assert.match(st.drawer, /&lt;img/);
  answer = () => Promise.resolve({ ok: true, via: 'handset', name: 'ASHA', handsets: [{ name: 'ASHA' }] });
  st.els.olGo.onclick();
  assert.deepEqual(JSON.parse(JSON.stringify(calls[1].args)), { source: 'calls', id: 'Uoff', name: rows[1].name, newCode: '' });
  await new Promise(r => setImmediate(r));
  assert.match(toasts[1].m, /the HOPE Calls handset of ASHA sees no customer now and goes on reporting/);
  // A LEADER'S HANDSET: a code may be behind it, so the box is offered; what the server could not decide is said as a warning.
  ctx.olLost_(2);
  assert.match(st.drawer, /id="olNew"/); assert.match(st.drawer, /when exactly one code carries this name/);
  answer = () => Promise.resolve({ ok: true, via: 'handset', name: 'A LEADER', handsets: [{}], codeNote: '2 access codes carry this name, so none was chosen' });
  st.els.olGo.onclick(); await new Promise(r => setImmediate(r));
  assert.match(toasts[2].m, /2 access codes carry this name/); assert.equal(toasts[2].bad, true, 'a press that did only part is not told as a plain success');
  // A REFUSAL: the form stays, the button comes back, the server's own words are shown.
  ctx.olLost_(0);
  answer = () => Promise.reject(new Error('That row is no longer on the list.'));
  const closedBefore = st.closed;
  st.els.olGo.onclick(); await new Promise(r => setImmediate(r));
  assert.equal(st.els.olGo.disabled, false); assert.match(st.els.olGo.textContent, /Confirm: the phone is lost/); assert.equal(st.closed, closedBefore, 'the form is still there');
  assert.deepEqual(JSON.parse(JSON.stringify(toasts[3])), { m: 'That row is no longer on the list.', bad: true });
  st.els.olBack.onclick(); assert.equal(st.closed, closedBefore + 1, 'Back closes the form and changes nothing');
  // WHAT IS TOLD, for each answer the server can give.
  assert.match(ctx.olLostTold_({ already: true }), /already a lost phone/);
  assert.match(ctx.olLostTold_({ via: 'code', handsets: [] }), /No HOPE Calls handset was signed in under that name/);
  assert.match(ctx.olLostTold_({ via: 'code', handsets: [], handsetsNote: 'the handsets were not moved' }), /the handsets were not moved/);
  assert.match(ctx.olLostTold_({ via: 'handset', name: 'X', handsets: [{}] }), /at the top of this list now/);
  assert.equal(typeof ctx.olLostTold_(null), 'string');
});
