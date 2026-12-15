/* THE STAFF-CHANGES TEMPLATE IN PASTED PARTS: the pins that need no database (docs/HANDOFF.md Part 208).

   The owner pastes every block into the SQL editor by hand, and every block stays under 10,000 characters, flush-left, with an END
   line (CHAT.md section 7, 17 Nov 2026). The staff template is one statement of about 26,000 characters, so it is stored in the
   database as text, in parts that check themselves, and a small block runs it (tools/staff-changes/build-blocks.mjs).

   What these pins hold, with made-up people only:
     - THE ENGINE IS THE TEMPLATE'S OWN STATEMENT: put the template's sample rows back where the three marks stand and it is the
       template again, line for line. Nothing of the rule is written a second time.
     - THE ENGINE'S FINGERPRINT. The parts the owner pasted on 9 Dec 2026 are the engine of this fingerprint. A change to the template
       changes it: the run block then refuses ("THE ENGINE IS NOT WHOLE ... of another version") until the new parts are pasted, so
       the chat that changes the template hands the owner the engine parts again with the next batch, and brings this pin up.
     - every block: under 10,000 characters, flush-left, an END line last, the fingerprint of its own lines;
     - a part keeps nothing unless its fingerprint fits; the store is private;
     - the run block checks the engine and the rows before it runs anything, deletes the rows after, and ONE statement both runs and
       answers;
     - a row is written safely (a quote doubled, a line break refused, an unknown field refused);
     - the tool never writes inside the repository, and nothing but the two tools is in its folder;
     - THE LOOK BEFORE A PUSH (scan-before-push.mjs) finds a name word and a number of a batch in a text, the number also when it is
       written with other separators, and passes over a role or a place. On 9 Dec 2026 two real values of that day's forms were
       copied into a check's made-up rows and pushed before anything looked.

   What needs a PostgreSQL is in tools/db-checks/staff-changes-parts.mjs: the template as committed, the stored engine as one statement
   and the pasted parts give the same answer and the same registry; damaged, cut and mangled pastes. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  ROOT, TEMPLATE, MAX_BLOCK, ENGINE, ANSWER, ASK_COLS, MORE_COLS,
  stripComments, oneSpace, flush, fingerprint, engineLines, checkRows, rowsText, split, partBlock, runBlock, build,
} from '../tools/staff-changes/build-blocks.mjs';
import { wordsOf, hitsIn, GENERIC } from '../tools/staff-changes/scan-before-push.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const md5 = s => crypto.createHash('md5').update(s, 'utf8').digest('hex');
const TEMPLATE_TEXT = fs.readFileSync(TEMPLATE, 'utf8');

/* The engine the owner holds since 9 Dec 2026 (four parts). SEE THE HEADER before changing either number. */
const ENGINE_FINGERPRINT = '37fe848cd112f01a7bcec47b3f1f1e8f';   // 15 Dec 2026: a new staff's id now takes their start date's year, not the day the script is run
const ENGINE_PARTS = 4;

/* Made-up people. Every act, a name with a quote in it, a details row. */
const person = (n, over = {}) => ({ n, grp: 'TEST ZONE', act: 'MOVE', name: 'ZQ PERSON ' + n, role_word: 'Field Officer', team_text: 'ZQTEAM',
  zone_teams: ['ZQTEAM'], zone_else: 'ZQ ZONE', zone_like: null, account: null, phone: null, bank: null, nida: null, tin: null, nssf: null, why: null, ...over });
const SPEC = () => ({
  batch: '2026-01-01a', by: 'PINS (SQL)',
  ask: [
    person(1),
    person(2, { act: 'OFF', role_word: null, team_text: null, zone_teams: null, zone_else: null }),
    person(3, { act: 'PLACE', account: '0150000000001', bank: 'CRDB' }),
    person(4, { act: 'NEW', name: "ZQ N'GOMA O'TEST", phone: '0700000004', nida: '19900101000000000001' }),
    person(5, { act: 'ASK', why: 'no team was given' }),
  ],
  more: [{ n: 4, phone2: null, residence: 'ZQ STREET', started: '2026-01-01', birth: '1990-01-01', kin1: 'ZQ KIN', kin1_phone: '0700000009', kin2: null, kin2_phone: null }],
});
const MIDDLE_DOT = String.fromCharCode(0xB7);   // built here, never typed: the template joins its notes with it
const fileOf = (built, name) => built.files.find(f => f.name === name).text;
const partLines = block => { const m = /\$part\$\n([\s\S]*?)\n\$part\$::text as t\)/.exec(block); assert.ok(m, 'the block has its lines between the dollar tags'); return m[1].split('\n'); };

test('STAFF PARTS: THE ENGINE IS THE TEMPLATE\'S OWN STATEMENT, line for line, with three marks and one line for the answer', () => {
  const eng = engineLines();
  // the template's statement as the tool reads it: from "with cfg as (", comments out, flush-left
  const tpl = flush(stripComments(TEMPLATE_TEXT.slice(TEMPLATE_TEXT.indexOf('with cfg as ('))));
  assert.equal(tpl[tpl.length - 1].endsWith('order by a.n;'), true, 'the template ends with its answer');
  // put the template's own sample rows back where the marks stand
  const rowsOf = head => {
    const i = tpl.findIndex(l => l.startsWith(head)), out = [];
    assert.ok(i >= 0, 'the template has the list ' + head);
    for (let k = i + 1; !/^\),?$/.test(tpl[k]); k++) out.push(tpl[k]);
    assert.ok(out.length >= 1, 'the template shows sample rows for ' + head);
    return out;
  };
  const back = [];
  for (const l of eng) {
    if (l === '@@ASK_ROWS@@') back.push(...rowsOf('ask(' + ASK_COLS.join(', ') + ') as (values'));
    else if (l === '@@MORE_ROWS@@') back.push(...rowsOf('more(' + MORE_COLS.join(', ') + ') as (values'));
    else if (l === 'insert into ' + ANSWER) continue;                      // the one line the engine adds: where the answer goes
    else back.push(l.replace('@@DONE_BY@@', "'GMO ZONE NAME (SQL)'"));
  }
  back[back.length - 1] += ';';
  assert.deepEqual(back, tpl, 'the engine with the template\'s rows put back IS the template');
  // the three marks, each once, the two lists on lines of their own
  const text = eng.join('\n');
  for (const mark of ['@@ASK_ROWS@@', '@@MORE_ROWS@@', '@@DONE_BY@@']) assert.equal(text.split(mark).length - 1, 1, mark + ' stands once');
  assert.equal(eng.filter(l => l === 'insert into ' + ANSWER).length, 1, 'the answer goes into the run block\'s table, once');
  assert.equal(/--/.test(eng.filter(l => !l.includes("'")).join('\n')), false, 'no comment is left in the engine');
  assert.equal(eng.some(l => /^\s|\s$/.test(l) || l === ''), false, 'every line is flush and none is empty');
});

test('STAFF PARTS: THE ENGINE\'S FINGERPRINT is the one the owner holds; a change to the template is a new engine to paste', () => {
  const built = build(null);
  assert.equal(built.engineFingerprint, ENGINE_FINGERPRINT,
    'db/TEMPLATE-staff-changes-from-gmo.sql changed, so the engine stored in the live database is of another version: the run block ' +
    'will refuse until the owner pastes the new engine parts. Hand them over with the next batch (node tools/staff-changes/build-blocks.mjs ' +
    '--engine-only <folder>), say so in CHAT.md, and bring this pin up to the new fingerprint.');
  assert.equal(built.engineParts, ENGINE_PARTS, 'the engine is pasted in this many parts');
  assert.equal(fingerprint(engineLines()), md5(engineLines().join('\n')), 'the fingerprint is the md5 of the lines joined by a newline');
  // the engine alone carries no batch: no rows part, no run block
  assert.deepEqual(built.files.map(f => f.name), [1, 2, 3, 4].map(k => 'engine-part-' + k + '-of-4.sql'));
});

test('STAFF PARTS: EVERY BLOCK is under 10,000 characters, flush-left, ends with its END line and carries the fingerprint of its own lines', () => {
  // a small batch, and one big enough to need several rows parts
  const big = SPEC();
  for (let n = 6; n <= 260; n++) big.ask.push(person(n, { account: '01500000' + String(n).padStart(5, '0'), phone: '07' + String(n).padStart(8, '0'), bank: 'CRDB' }));
  for (const spec of [SPEC(), big]) {
    const built = build(spec);
    const blocks = built.files.filter(f => f.name !== 'monolith.sql');
    const rowsParts = blocks.filter(f => /^rows-part-/.test(f.name));
    if (spec === big) assert.ok(rowsParts.length >= 3, 'the big batch needs several rows parts (' + rowsParts.length + ')');
    else assert.equal(rowsParts.length, 1);
    assert.equal(blocks.filter(f => f.name === 'run.sql').length, 1);
    for (const f of blocks) {
      const lines = f.text.split('\n');
      assert.ok(f.text.length + 1 < 10000, f.name + ' is under 10,000 characters (' + (f.text.length + 1) + ')');
      assert.ok(f.text.length + 1 <= MAX_BLOCK, f.name + ' is inside the tool\'s own room');
      assert.equal(lines.some(l => /^[ \t]/.test(l)), false, f.name + ' has no line that starts with a blank');
      assert.equal(lines.some(l => /\r/.test(l)), false);
      assert.match(lines[lines.length - 1], /^-- END OF /, f.name + ' ends with its END line');
      // plain characters only, but for the template's own separator (a middle dot, inside two quoted strings of the engine)
      const odd = [...new Set(f.text.replace(/[\x00-\x7F]/g, ''))];
      assert.deepEqual(odd, /^engine-part-/.test(f.name) && odd.length ? [MIDDLE_DOT] : [], f.name + ': no character outside plain text but the template\'s own');
      if (f.name === 'run.sql') continue;
      const own = partLines(f.text), fp = /= '([0-9a-f]{32})' as ok\)/.exec(f.text);
      assert.ok(fp, f.name + ' carries a fingerprint');
      assert.equal(fp[1], md5(own.join('\n')), f.name + ': the fingerprint is the md5 of the lines it carries');
      assert.deepEqual(flush(own.join('\n')), own, f.name + ': the lines are stored as the database will read them (flush, one blank)');
    }
    // the parts put together are the whole: the engine, and the rows with the details mark between the two lists
    const eng = blocks.filter(f => /^engine-part-/.test(f.name)).flatMap(f => partLines(f.text));
    assert.deepEqual(eng, engineLines(), 'the engine parts in order are the engine');
    const [ask, more] = checkRows(spec), [a, m] = rowsText(ask, more);
    assert.deepEqual(rowsParts.flatMap(f => partLines(f.text)), [...a, '@@MORE@@', ...m], 'the rows parts in order are the rows, the mark, the details');
    // the run block knows both fingerprints and how many parts there are
    const run = fileOf(built, 'run.sql');
    assert.ok(run.includes("<> '" + ENGINE_FINGERPRINT + "'"), 'the run block holds the engine\'s fingerprint');
    assert.ok(run.includes("<> '" + md5([...a, '@@MORE@@', ...m].join('\n')) + "'"), 'the run block holds the rows\' fingerprint');
    assert.ok(run.includes("script = 'staff-rows-2026-01-01a' and of_parts = " + rowsParts.length));
    assert.ok(run.includes("script = '" + ENGINE + "' and of_parts = " + ENGINE_PARTS));
    assert.match(run, new RegExp('-- END OF THE RUN BLOCK \\(' + spec.ask.length + ' people\\)$'));
  }
});

test('STAFF PARTS: A PART KEEPS NOTHING UNLESS ITS FINGERPRINT FITS, says so, and the store is private', () => {
  const lines = ['select 1', "select 'two  blanks stay'"];
  const b = partBlock('zq-script', 'engine', 2, 3, lines);
  const stmts = b.split(';\n');
  assert.match(stmts[0], /^create table if not exists public\.sql_parts \(/);
  assert.equal(stmts[1], 'alter table public.sql_parts enable row level security', 'row security is on');
  assert.equal(stmts[2], 'revoke all on public.sql_parts from anon, authenticated', 'the API\'s roles cannot read it');
  // one statement does the rest: read the lines, fingerprint them, keep them only when they fit, and answer
  assert.equal(stmts.length, 5, 'four statements and the END line');
  const main = stmts[3];
  assert.match(main, /^with b as materialized \(select \$part\$\n/);
  assert.ok(main.includes("btrim(replace(x.l, chr(13), ''), ' ' || chr(9))"), 'blanks at the ends and Windows line ends are dropped before the fingerprint');
  assert.ok(main.includes("from ln where l <> ''"), 'an empty line is no line');
  assert.ok(main.includes("md5((select body from tx)) = '" + md5(lines.join('\n')) + "' as ok"));
  assert.ok(/insert into public\.sql_parts \(script, part, of_parts, body\)\nselect 'zq-script', 2, 3, \(select body from tx\) where \(select ok from ok\)\n/.test(main), 'kept only when the fingerprint fits');
  assert.equal(main.split('insert into').length - 1, 1, 'one insert, and it is the guarded one');
  assert.ok(main.includes('on conflict (script, part) do update set of_parts = excluded.of_parts, body = excluded.body, staged_at = now() returning part'), 'a part pasted again replaces itself');
  assert.equal(/\b(delete|update|drop|truncate)\b/i.test(main.replace(/do update set/, '')), false, 'nothing else is written');
  // the answer says OK only when the fingerprint fitted: the two sentences AND the condition between them
  assert.ok(main.endsWith("\nselect case when not (select ok from ok) then 'ENGINE PART 2 OF 3 DID NOT ARRIVE WHOLE: NOTHING WAS KEPT. Paste it again, all of it, in a NEW tab'\n" +
    "else 'engine part 2 of 3: OK' end as part, (select c from c) as parts_in_now, 3 as parts_there_should_be"), 'the answer follows the fingerprint');
  assert.equal(stmts[4], '-- END OF ENGINE PART 2 OF 3');
  // a line that holds the blocks' own dollar tag would end the quoted text early: refused
  assert.throws(() => partBlock('zq', 'rows', 1, 1, ['a $part$ b']), /dollar tag/);
});

test('STAFF PARTS: THE RUN BLOCK checks the engine and the rows before it runs anything, deletes the rows after, and one statement runs and answers', () => {
  const run = runBlock({ engineParts: 4, engineFp: 'e'.repeat(32), rowsScript: 'staff-rows-zq', rowsParts: 2, rowsFp: 'f'.repeat(32), by: 'ZQ (SQL)', people: 7 });
  const at = s => { const i = run.indexOf(s); assert.ok(i >= 0, 'the run block has: ' + s); return i; };
  // the order of the function's body: no store, the engine, the rows, the mark, THEN the one execute, THEN the delete
  const order = [
    "if to_regclass('public.sql_parts') is null then",
    "md5(coalesce(v_engine, '')) <> '" + 'e'.repeat(32) + "'",
    "md5(coalesce(v_rows, '')) <> '" + 'f'.repeat(32) + "'",
    'if v_cut = 0 then',
    'execute replace(replace(replace(v_engine,',
    "delete from public.sql_parts where script like 'staff-rows-%';",
    'return query select * from ' + ANSWER + ' order by "#";',
  ].map(at);
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'checked first, run once, the rows deleted after');
  assert.equal(run.split('execute ').length - 1, 1, 'the engine is executed in one place');
  // an editor may send a second press down the same connection, where the answer's temporary table is still there: emptied first
  assert.ok(run.includes('$run$\ndeclare\nv_engine text; v_rows text; v_n integer; v_cut integer;\nbegin\ntruncate ' + ANSWER + ';\n'), 'the answer table is emptied before anything else');
  // each refusal returns before the execute
  const body = run.slice(at('$run$') + 5, run.lastIndexOf('$run$'));
  const before = body.slice(0, body.indexOf('execute replace('));
  assert.equal(before.split('return query select * from ' + ANSWER + '; return;').length - 1, 4, 'four refusals, each returns at once');
  assert.equal(before.split('NOTHING WAS RUN').length - 1, 4);
  assert.equal(/\b(update|delete|drop)\b/i.test(before), false, 'nothing is written before the checks have passed');
  assert.ok(before.includes('v_n is distinct from 4 or md5('), 'every engine part must be in');
  assert.ok(before.includes('v_n is distinct from 2 or md5('), 'every rows part must be in');
  // the rows go where the two marks stand (the details begin after the mark's own line: ten characters), and the "done by" word is
  // written as a quoted value, never as SQL
  assert.ok(run.includes("v_cut := position(E'\\n@@MORE@@\\n' in v_rows);"));
  assert.ok(run.includes("\nexecute replace(replace(replace(v_engine, '@@ASK_ROWS@@', left(v_rows, v_cut - 1)), '@@MORE_ROWS@@', substr(v_rows, v_cut + 10)), '@@DONE_BY@@', quote_literal('ZQ (SQL)'));\n"));
  // the engine is kept for the next batch: the delete names the rows only
  assert.equal(/delete from public\.sql_parts where script (=|like) 'staff-engine/.test(run), false);
  // ONE statement runs and answers, and it is the last: a paste cut before it changes nothing, and it cannot be cut in two
  const tail = run.slice(run.lastIndexOf('$run$;') + 7).split('\n');
  assert.deepEqual(tail, ['select * from pg_temp.staff_run_v1() order by "#";', '-- END OF THE RUN BLOCK (7 people)']);
  const head = run.slice(0, run.indexOf('create or replace function pg_temp.staff_run_v1()')).trim().split('\n');
  assert.deepEqual(head.slice(0, 3), ["set local lock_timeout = '5s';", "set local statement_timeout = '60s';", 'set local jit = off;']);
  assert.match(head[3], /^create temp table if not exists staff_answer_v1 \("#" integer, list text, asked text, name text, done text, staff_id text, name_in_registry text, zone text, role text, note text\);$/);
  assert.equal(head.length, 4, 'before the function: three limits and the answer\'s own temporary table, nothing that touches the registry');
});

test('STAFF PARTS: A ROW IS WRITTEN SAFELY, and a row the template cannot read is refused before anything is made', () => {
  const [ask, more] = checkRows(SPEC()), [a, m] = rowsText(ask, more);
  // the first row of each list carries the casts, the others do not
  assert.equal(a[0], "(1, 'TEST ZONE'::text, 'MOVE'::text, 'ZQ PERSON 1'::text, 'Field Officer'::text, 'ZQTEAM'::text, array['ZQTEAM']::text[], 'ZQ ZONE'::text, null::text[], null::text, null::text, null::text, null::text, null::text, null::text, null::text),");
  assert.equal(a[3], "(4, 'TEST ZONE', 'NEW', 'ZQ N''GOMA O''TEST', 'Field Officer', 'ZQTEAM', array['ZQTEAM'], 'ZQ ZONE', null, null, '0700000004', null, '19900101000000000001', null, null, null),", 'a quote in a name is doubled');
  assert.equal(a[4].endsWith(','), false, 'the last row has no comma');
  assert.equal(m.length, 1);
  assert.equal(m[0], "(4, null::text, 'ZQ STREET'::text, '2026-01-01'::date, '1990-01-01'::date, 'ZQ KIN'::text, '0700000009'::text, null::text, null::text)");
  // nobody came with a form: the template's own empty row
  assert.deepEqual(rowsText(ask, [])[1], ['(0, null::text, null::text, null::date, null::date, null::text, null::text, null::text, null::text)']);
  // a quote in a team's name is doubled too, and an empty value is no value
  const odd = SPEC(); odd.ask[1].zone_teams = ["ZQ O'TEAM", 'ZQ B']; odd.ask[1].account = '';
  assert.equal(rowsText(...checkRows(odd))[0][1], "(2, 'TEST ZONE', 'OFF', 'ZQ PERSON 2', null, null, array['ZQ O''TEAM', 'ZQ B'], null, null, null, null, null, null, null, null, null),");
  // rows are written in the order of their numbers, whatever order they came in
  const mixed = SPEC(); mixed.ask.reverse();
  assert.deepEqual(rowsText(...checkRows(mixed))[0], a);
  // refused, each for its own reason
  const bad = (change, re) => { const s = SPEC(); change(s); assert.throws(() => build(s), re); };
  bad(s => { s.ask[0].name = 'ZQ\nSECOND LINE'; }, /line break/);
  bad(s => { s.ask[0].nickname = 'x'; }, /a field the template does not know: nickname/);
  bad(s => { s.more[0].email = 'x'; }, /a field the template does not know: email/);
  bad(s => { s.ask[1].n = 1; }, /on two rows/);
  bad(s => { s.ask[0].n = 0; }, /needs its number/);
  bad(s => { s.ask[0].act = 'DELETE'; }, /act must be one of OFF, MOVE, PLACE, NEW, ASK/);
  bad(s => { s.ask[0].name = '  '; }, /has no name/);
  bad(s => { s.ask[4].why = null; }, /an ASK says what is missing/);
  bad(s => { s.ask[0].zone_teams = 'ZQTEAM'; }, /zone_teams is a list of names/);
  bad(s => { s.more[0].n = 99; }, /on no row/);
  bad(s => { s.more[0].started = '01/01/2026'; }, /YYYY-MM-DD/);
  bad(s => { s.ask[0].n = 1.5; }, /needs its number/);
  bad(s => { s.ask[0].account = true; }, /true\/false/);
  bad(s => { s.ask = []; }, /no rows/);
  bad(s => { s.batch = 'Has Capitals'; }, /"batch" is a short tag/);
  bad(s => { s.by = "O'BRIEN (SQL)"; }, /"by" is the word/);
  bad(s => { s.by = ''; }, /"by" is the word/);
});

test('STAFF PARTS: the small tools: comments out and blanks made one never inside a quoted string; whole lines, even parts', () => {
  assert.equal(stripComments("select 'a -- not a comment', 1 -- a comment\nfrom t -- another\n"), "select 'a -- not a comment', 1 \nfrom t \n");
  assert.equal(stripComments("select 'it''s -- still inside' -- out\n"), "select 'it''s -- still inside' \n");
  assert.throws(() => stripComments("select 'never closed"), /inside a quoted string/);
  assert.equal(oneSpace("a   =  'two  blanks   stay'   ,\tb"), "a = 'two  blanks   stay' , b");
  assert.equal(oneSpace("x = 'it''s  here'  and  y"), "x = 'it''s  here' and y");
  assert.throws(() => oneSpace("x = 'open"), /quoted string runs past the end/);
  assert.deepEqual(flush('  a   b  \r\n\n\t\tc\n   \n'), ['a b', 'c']);
  // split: whole lines, in order, every part inside the room, none nearly empty beside a full one
  const lines = Array.from({ length: 300 }, (_, i) => 'line ' + i + ' ' + 'x'.repeat(i % 37));
  const parts = split(lines, 1200);
  assert.deepEqual(parts.flat(), lines);
  const sizes = parts.map(p => p.reduce((t, l) => t + l.length + 1, 0));
  assert.ok(Math.max(...sizes) <= 1200, 'no part is over the room');
  assert.ok(Math.min(...sizes) >= Math.max(...sizes) / 3, 'the parts are of about one size (' + sizes.join(', ') + ')');
  assert.throws(() => split(['x'.repeat(50)], 40), /longer than a block can hold/);
  assert.deepEqual(split(['a', 'b'], 100), [['a', 'b']]);
});

test('STAFF PARTS: the tool never writes inside the repository, nothing but the tool is in its folder, and the kept check reads the template as committed', () => {
  // the folder: the tool alone (a batch's rows and blocks carry names and are never committed)
  assert.deepEqual(fs.readdirSync(path.join(ROOT, 'tools/staff-changes')).sort(), ['build-blocks.mjs', 'scan-before-push.mjs']);
  // the CLI refuses an output folder inside the repository, for a batch and for the engine alone, and writes nothing
  const tool = path.join(ROOT, 'tools/staff-changes/build-blocks.mjs');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'staff-pins-'));
  try {
    const rows = path.join(tmp, 'rows.json');
    fs.writeFileSync(rows, JSON.stringify(SPEC()));
    const inside = path.join(ROOT, 'tools/staff-changes/zq-out');
    for (const args of [[rows, inside], ['--engine-only', inside], [rows, ROOT]]) {
      const r = spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8' });
      assert.equal(r.status, 2, 'refused: ' + args.join(' '));
      assert.match(r.stderr, /the output folder is inside the repository/);
    }
    assert.equal(fs.existsSync(inside), false, 'nothing was written');
    // outside the repository it writes the blocks, the one-statement form and a report that names nobody
    const out = path.join(tmp, 'out');
    const r = spawnSync(process.execPath, [tool, rows, out], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(fs.readdirSync(out).sort(), ['engine-part-1-of-4.sql', 'engine-part-2-of-4.sql', 'engine-part-3-of-4.sql', 'engine-part-4-of-4.sql', 'monolith.sql', 'report.txt', 'rows-part-1-of-1.sql', 'run.sql']);
    const report = fs.readFileSync(path.join(out, 'report.txt'), 'utf8');
    assert.equal(/ZQ PERSON|GOMA/.test(report), false, 'the report carries no name');
    assert.ok(report.includes('fingerprint ' + ENGINE_FINGERPRINT));
    // a rows file the tool cannot read is said in words, with the same exit code
    fs.writeFileSync(rows, JSON.stringify({ ...SPEC(), batch: '' }));
    const r2 = spawnSync(process.execPath, [tool, rows, out], { encoding: 'utf8' });
    assert.equal(r2.status, 2);
    assert.match(r2.stderr, /^build-blocks: "batch" is a short tag/);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  // the one-statement form is the engine with the rows written in and the answer selected, not stored
  const built = build(SPEC()), mono = fileOf(built, 'monolith.sql');
  assert.equal(mono.includes('@@'), false, 'no mark is left in the one-statement form');
  assert.equal(mono.includes('insert into ' + ANSWER), false);
  assert.ok(mono.includes("select 'PINS (SQL)'::text as done_by"));
  // the kept check: the template AS COMMITTED is one of its three roads, and it makes the blocks with this tool
  const check = fs.readFileSync(path.join(ROOT, 'tools/db-checks/staff-changes-parts.mjs'), 'utf8');
  assert.ok(check.includes("tools/staff-changes/build-blocks.mjs'"), 'the check builds with the tool');
  assert.ok(check.includes("rd('db/TEMPLATE-staff-changes-from-gmo.sql')"), 'the check reads the template itself');
  assert.ok(check.includes('THE TEMPLATE AS COMMITTED and the pasted parts give THE SAME ANSWER'));
  assert.ok(check.includes('THE REGISTRY IS THE SAME afterwards on all three roads'));
  assert.equal(/python/.test(check), false, 'no second builder');
  assert.equal(path.resolve(HERE, '..'), ROOT);
});

test('STAFF PARTS: THE LOOK BEFORE A PUSH finds a name word and a number of a batch, the number however it is written, and passes over a role or a place', () => {
  const spec = SPEC();
  spec.ask[0].name = 'ZQALPHA ZQBETA MANAGER';                       // MANAGER is a role, not a person
  spec.ask[2].nida = '19900101-11111-00001-21'; spec.ask[2].tin = '123-456-789';
  spec.more[0].kin1 = 'ZQGAMMA (MAMA)'; spec.more[0].kin1_phone = '071200033'; spec.more[0].residence = 'ZQDELTA, MKOA';
  const words = wordsOf(spec);
  for (const w of ['ZQALPHA', 'ZQBETA', 'MANAGER', '19900101-11111-00001-21', '19900101111110000121', '123-456-789', '123456789', '0150000000001', '0700000004', 'ZQGAMMA', 'ZQDELTA', '071200033'])
    assert.ok(words.has(w), 'looked for: ' + w);
  assert.equal(words.has('ZQ'), false, 'a word of two letters is not looked for');
  assert.equal(words.has('MAMA'), false, 'a kin word of four letters is not looked for (five and up)');
  const find = text => hitsIn(words, text);
  assert.deepEqual(find('nothing of the batch here: a manager moved to a team in MKOA'), [], 'a role and a place are passed over');
  assert.deepEqual(find("put('S/001', 'zqalpha other name')"), ['ZQALPHA'], 'a name word, whatever its capitals');
  assert.deepEqual(find('XZQALPHAX and ZQALPHA1'), [], 'only as a whole word');
  assert.deepEqual(find("nida: '19900101-11111-00001-21'"), ['19900101-11111-00001-21', '19900101111110000121'], 'a number as the form wrote it');
  assert.deepEqual(find("nida: '19900101 11111 00001 21'"), ['19900101111110000121'], 'and written with other separators');
  assert.deepEqual(find("nida: '1990-0101-1111-1000-0121'"), ['19900101111110000121']);
  assert.deepEqual(find("kin1_phone: '071200033', tin 123456789"), ['071200033', '123456789']);
  assert.deepEqual(find('ZQGAMMA lives at ZQDELTA'), ['ZQDELTA', 'ZQGAMMA']);
  assert.deepEqual(hitsIn(words, 'ZQALPHA and ZQBETA', ['zqalpha']), ['ZQBETA'], 'a word allowed by hand is passed over');
  assert.ok(GENERIC.includes('MANAGER') && GENERIC.includes('MDHAMINI') && !GENERIC.some(w => /^ZQ/.test(w)));
  // the made-up rows of the kept check and of these pins hold nothing of the shapes a real batch would be found by, once allowed for: the
  // check's own source is scanned against its own made-up batch and finds only what it wrote itself
  const src = fs.readFileSync(path.join(ROOT, 'tools/staff-changes/scan-before-push.mjs'), 'utf8');
  assert.ok(src.includes("git(['diff', '-U0', base])") && src.includes("git(['ls-files', '--others', '--exclude-standard'])"), 'it reads what differs from the base, and the files git does not track yet');
  assert.ok(src.includes('process.exit(hits.length ? 1 : 0)'), 'a find is a failed exit');
});
