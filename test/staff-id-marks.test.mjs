/* THE FILE THAT MARKS WHO ALREADY SIGNED IN BY STAFF ID (db/RUN-ME-102), AND THE SHAPE A BLOCK FOR THE OWNER MUST HAVE (handbook Part 215).

     "Or those who login already by ID - those are the right ones to appear"   -- the owner, 13 Dec 2026
     "I don't think you checked right . You can use sql if needed"             -- the owner, 13 Dec 2026

   Two things are held here that need no database and no browser, so that `npm test` holds them every day:

     1. The file is the file its kept check ran (tools/db-checks/staff-id-marks.mjs, on a PostgreSQL made from the whole schema): one statement that marks,
        its two-second limit, the column added when it is missing, a number read exactly as the sign-in reads one, and nothing in it that deletes.
     2. It has the shape that survives being TYPED into the SQL editor. Four blocks that ran clean on a database failed three times in the owner's editor
        because a paste reached it as typing and the editor closed a bracket by itself. The shape is one rule file (tools/paste-checks/lint.mjs); the proof
        is the editor harness beside it, which needs a browser and is run by hand before a block is handed over. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { typedPasteProblems } from '../tools/paste-checks/lint.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { pnorm, STAFF_ID_COLUMN_FILE } = await import('../api/_lib/call-core.js');
const { LOST_ROLE } = await import('../api/_lib/lost-phone.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const NAME = 'db/RUN-ME-102-mark-staff-id-sign-ins.sql';
const sql = rd(NAME);
const code = sql.split('\n').filter(l => !l.startsWith('--')).join('\n');

test('THE SHAPE THAT SURVIVES BEING TYPED: the rule file finds each thing the editor would change, and nothing in a block that is safe', () => {
  const ok = '-- a note with no bracket and no quote\nselect f(a, g(b)) as x, \'it(\' as y from t where c in (1, 2);\nupdate t set a = \'[\' where b = "c d";\n-- END OF THE BLOCK';
  assert.deepEqual(typedPasteProblems(ok), []);
  const has = (text, re) => assert.ok(typedPasteProblems(text).some(p => re.test(p)), JSON.stringify(text).slice(0, 60) + ' -> ' + JSON.stringify(typedPasteProblems(text)));
  // THE FOUR BLOCKS THAT FAILED began exactly so: a bracket still open when the first line ends
  has('create table if not exists public.t (\na int);\n-- END', /line 1: a bracket is left open at the end of the line/);
  has('create table if not exists public.t (\na int);\n-- END', /line 2: closes a bracket that was opened on another line/);
  has('select coalesce(\nnull, 1) as t;\n-- END', /line 1: a bracket is left open/);
  has('select array[\n1] as t;\n-- END', /line 1: a bracket is left open/);
  has('-- a note (see the other file)\nselect 1;\n-- END', /line 1: a bracket or a quote inside a comment/);
  has('-- the owner\'s words\nselect 1;\n-- END', /line 1: a bracket or a quote inside a comment/);
  has('select 1; -- and "this" too\n-- END', /line 1: a bracket or a quote inside a comment/);
  has('select \'a\nb\' as t;\n-- END', /line 1: a quote is left open at the end of the line/);
  has('select 1\n  from t;\n-- END', /line 2: does not start at the left edge/);
  has('do $$ begin null; end $$;\n-- END', /dollar quoting/);
  has('select 1;', /the last line does not say END/);
  has('select \'caf' + String.fromCharCode(233) + '\';\n-- END', /not plain ASCII/);
  has('select\t1;\n-- END', /not plain ASCII \(or a tab/);
  has('select 1;\n' + '-- x\n'.repeat(2500) + '-- END', /10000 or more/);
  // a bracket inside a quote is text, and a comment marker inside a quote is not a comment
  assert.deepEqual(typedPasteProblems('select \'(\' as a, \'-- not a comment (\' as b;\n-- END'), []);
  assert.deepEqual(typedPasteProblems(null).length > 0, true);
});

test('db/RUN-ME-102 has that shape: flush-left, every bracket and quote closed on its own line, no bracket or quote in a comment, plain, short, and an END line', () => {
  assert.deepEqual(typedPasteProblems(sql), []);
  assert.match(sql, /^-- END OF RUN-ME-102\n?$/m);
  assert.ok(sql.length < 10000, String(sql.length));
  assert.ok(!sql.split('\n')[0].match(/[()\[\]{}]/), 'and its first line above all: a bracket open on line 1 is what broke the four blocks');
});

test('db/RUN-ME-102 is the file its check ran: it adds the column, gives way inside two seconds, marks with one update, and deletes nothing', () => {
  const stmts = code.split(';').map(s => s.trim()).filter(Boolean);
  assert.equal(stmts.length, 3, 'three statements: the limit, the column, the marking');
  assert.equal(stmts[0], "set local lock_timeout = '2s'", 'first of all: it never makes a handset wait behind it for longer');
  assert.equal(stmts[1], 'alter table public.call_users add column if not exists staff_id text');
  assert.match(stmts[2], /^with hr as \(/); assert.match(stmts[2], /\bdone as \(update public\.call_users u set staff_id = p\.id from pick p where p\.id is not null and u\.user_id = p\.user_id and btrim\(coalesce\(u\.staff_id, ''\)\) = '' returning 1\)/);
  assert.equal((code.match(/\bupdate\b/gi) || []).length, 1, 'one update');
  assert.ok(!/\b(delete|truncate|drop|insert|grant|revoke|create)\b/i.test(code), 'and nothing else that writes');
  assert.ok(!/set staff_id = null/i.test(code), 'it never takes a staff ID off (the way back is a comment, for a person to run alone)');
  // who is never marked
  assert.ok(code.includes('u.is_leader is not true'), 'a leader');
  assert.ok(code.includes("upper(btrim(coalesce(u.role, ''))) <> '" + LOST_ROLE + "'"), 'a lost phone, by the system\'s own word for one');
  assert.ok(code.includes("where btrim(coalesce(u.staff_id, '')) = ''"), 'a registration that already carries a staff ID');
  assert.ok(code.includes('case when n_act = 1 then id_act when n_act = 0 and n_off = 1 then id_off end'), 'and a registration that fits two records is never chosen for');
  assert.ok(code.includes('hr.nm = upper(btrim(u.name))'), 'the name is HR\'s exactly, capitals and outer blanks aside');
  // its answer: four numbers under four names, and no name or number of anybody
  const last = stmts[2].slice(stmts[2].lastIndexOf('\nselect '));
  assert.deepEqual((last.match(/\) as ([a-z_]+)/g) || []).map(s => s.slice(5)), ['marked_now', 'already_marked_before', 'fits_two_hr_records_left', 'officers_still_without']);
  assert.match(last, / - \(select count\(\*\) from done\) as officers_still_without$/, 'those still without are counted after the marking');
  assert.equal((last.match(/count\(\*\)/g) || []).length, 5, 'five counts make the four numbers');
  assert.ok(!/\b(name|phone|account|nida)\b/.test(last.replace(/btrim\(coalesce\(role[^)]*\)\)/g, '')), 'and nothing of anybody is printed');
});

test('db/RUN-ME-102 reads a number as the sign-in reads one: its expression, written again in JavaScript, is pnorm for every way a number is typed', () => {
  const expr = side => "right(regexp_replace(regexp_replace(regexp_replace(coalesce(" + side + ", ''), '[^0-9]', '', 'g'), '^255', ''), '^0+', ''), 9)";
  assert.ok(code.includes(expr('h.ph')), 'HR\'s two numbers');
  assert.ok(code.includes(expr('u.phone')), 'and the registration\'s own, by the same expression');
  const asSql = v => String(v == null ? '' : v).replace(/[^0-9]/g, '').replace(/^255/, '').replace(/^0+/, '').slice(-9);
  const fixed = ['0711000001', '+255 711 000 002', '255711000003', '0711-000-020', '25571100023', '071100024', '00255711000025', '', null, undefined, 'N/A', '0', '000', '255', '2550', '255255711000001',
    '711000001', ' 0711 000 001 ', '(0711) 000001', '07110000012345', '+255(0)711000001', '0255711000001'];
  for (const v of fixed) assert.equal(asSql(v), pnorm(v), JSON.stringify(v));
  let seed = 12345; const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  const bits = ['0', '0', '255', '+255', '7', '71', '1', '2', '5', '00', ' ', '-', '(', ')', '9', '3', '', 'x'];
  for (let i = 0; i < 4000; i++) { let v = ''; const k = 1 + rnd(9); for (let j = 0; j < k; j++) v += bits[rnd(bits.length)]; assert.equal(asSql(v), pnorm(v), JSON.stringify(v)); }
});

test('the report names this file when the staff ID column is missing, and the kept checks name it too', () => {
  assert.equal(STAFF_ID_COLUMN_FILE, NAME, 'ONE file for the owner: it installs the column and marks who had already signed in');
  const check = rd('tools/db-checks/staff-id-marks.mjs');
  assert.ok(check.includes("rd('" + NAME + "')") && check.includes('staffOfRow') && check.includes("'-c', text"), 'the database check runs this file as ONE message and holds its marks to the report\'s own resolver');
  assert.ok((check.match(/^  \['/gm) || []).length >= 21, 'and breaks it twenty-one ways');
  assert.ok(check.includes('lock table call_users in access exclusive mode'), 'and holds the table against it, to see it give way');
  const harness = rd('tools/paste-checks/typed-paste.mjs');
  assert.ok(harness.includes("'typed in one burst'") && harness.includes('THE HARNESS DOES NOT REPRODUCE THE FAULT'), 'the editor harness proves itself before it judges a block');
  assert.match(harness, /for \(let i = 0; i < 100; i\+\+\) \{\s*proof\.burst = /, 'and asks its proof again until the editor has loaded its language (its first form judged too early)');
});
