/* db/RUN-ME-109-pending-migrations-read-only.sql -- the lines that keep it honest, pinned (docs/HANDOFF.md Parts 226 and 261).

     "By next week you'll give analysis sql to check progress of all what you need to see"
                                                                   -- the owner, 12 Dec 2026, item 25

   The file is pasted into the owner's SQL editor on the live book, and it answers one row for each migration file since
   RUN-ME-104 that changes the book: run, not run, or only partly run. So this test holds what must stay true of it, and of the list it is read
   against (tools/db-checks/pending-migrations-model.mjs):
     - it is one read only transaction, it names no write, it fits in one paste (under 10,000 characters: CHAT.md section 7), it is flush-left,
       every bracket and quote closes on its own line, and it ends with its END line;
     - the objects and the files it names are EXACTLY the model's, in the model's order, and each row's words name what that file adds;
     - every object in the model is really made by its migration file (never a second guess at what a file does), and the base tables the files
       add columns to are really in the base schema;
     - EVERY migration file from RUN-ME-104 up is either a row of the file or one that only reads, so that the next RUN-ME file cannot be
       written and left out of the owner's progress list: this test fails until its row, or its read only mark, is added;
     - every order of its rows is in code-unit order (the C collation), which the owner's database language cannot change;
     - the kept check (tools/db-checks/pending-migrations.mjs) names it and holds the books and the breaks that prove its answer.
   What the answer IS is checked by that kept check, run by hand on a scratch PostgreSQL. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL, BASE_TABLES, FILES, READ_ONLY, WORDS, bare, closure, creates, expand, expectedRows, kindOf, needs, restOf } from '../tools/db-checks/pending-migrations-model.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DB = path.join(ROOT, 'db');
const FILE = readFileSync(path.join(DB, 'RUN-ME-109-pending-migrations-read-only.sql'), 'utf8');
const CHECK = readFileSync(path.join(ROOT, 'tools/db-checks/pending-migrations.mjs'), 'utf8');
const noComments = sql => sql.split('\n').map(l => { const i = l.indexOf('--'); return i < 0 ? l : l.slice(0, i); }).join('\n');
// The text the owner runs: every line that is not a comment (a comment may say "insert" or "update" in words).
const CODE = noComments(FILE);
const WRITES = /\b(insert|update|delete|alter|drop|create|grant|revoke|truncate|vacuum|copy)\b/i;
const line = start => FILE.split('\n').find(l => l.startsWith(start));

test('the file is one read only transaction that ends with commit', () => {
  assert.match(FILE, /^\s*begin read only;/m);
  assert.match(FILE, /^\s*commit;\s*$/m);
  assert.ok(FILE.indexOf('begin read only;') < FILE.indexOf('commit;'));
});

test('the file names no write: no insert, update, delete, alter, drop, create, grant, revoke, truncate, vacuum or copy', () => {
  assert.doesNotMatch(CODE, WRITES);
});

test('the file fits in one paste (under 10,000 characters), is flush-left (no line starts with a blank), and ends with its END line', () => {
  assert.ok(FILE.length < 10000, 'the paste limit: ' + FILE.length);
  assert.doesNotMatch(FILE, /^[ \t]/m, 'a line that starts with a blank: an editor that indents pasted lines can cut the text (CHAT.md section 2)');
  assert.match(FILE.trimEnd().split('\n').pop(), /^-- END OF RUN-ME-109\b/);
});

test('every bracket and every quote closes on the line it opens on, and no comment holds one of either', async () => {
  const { typedPasteProblems } = await import(path.join(ROOT, 'tools/paste-checks/lint.mjs'));
  assert.deepEqual(typedPasteProblems(FILE), []);
});

test('the objects it looks for are exactly the model\'s, file by file and in the model\'s order', () => {
  const w = line('w(file, name) as (values ');
  assert.ok(w, 'the list of objects (w) is one line of the file');
  const got = [...w.matchAll(/\('(\d{3})', '([^']+)'\)/g)].map(m => [m[1], m[2]]);
  const want = FILES.flatMap(f => f.makes.map(n => [f.n, n]));
  assert.deepEqual(got, want);
  assert.equal(want.length, 47, 'forty seven objects are looked for (RUN-ME-142 adds one, Part 375; RUN-ME-140 adds one, Part 371; RUN-ME-139 adds one and RUN-ME-138 one, Part 352; RUN-ME-137 adds one, Part 316; RUN-ME-135 adds seven, Part 285; RUN-ME-119 has none; RUN-ME-126, RUN-ME-127 and RUN-ME-128 add one each, Parts 263, 264 and 265; RUN-ME-129 adds two, Part 267; RUN-ME-130 adds one, Part 268; RUN-ME-131 adds one, Part 275; RUN-ME-132 adds three, Part 277; RUN-ME-133 adds one, Part 284)');
  assert.equal(new Set(got.map(g => g[1])).size, got.length, 'no object is named twice');
});

test('the rows it prints are the model\'s twenty-eight files in order, and each row\'s words name what the file adds', () => {
  const d = line('d(file, name, adds) as (values ');
  assert.ok(d, 'the list of rows (d) is one line of the file');
  const got = [...d.matchAll(/\('(\d{3})', '(RUN-ME-[^']+\.sql)', '([^']+)'\)/g)].map(m => ({ n: m[1], file: m[2], adds: m[3] }));
  assert.deepEqual(got.map(g => [g.n, g.file]), FILES.map(f => [f.n, f.file]));
  for (const f of FILES) {
    const row = got.find(g => g.n === f.n);
    if (f.makes.length === 0) assert.match(row.adds, /^only rows/, f.file + ': the file that leaves nothing behind says so');
    else for (const n of f.makes) assert.ok(row.adds.includes(bare(n)), `${f.file}: its words do not name ${bare(n)}`);
  }
});

test('the four words of the answer are the model\'s, each in the file once as a plain string', () => {
  for (const [key, word] of Object.entries(WORDS)) {
    const count = FILE.split("'" + word + "'").length - 1;
    assert.equal(count, 1, `${key}: '${word}' occurs ${count} times as a whole string`);
  }
});

test('each migration file really makes every object the model names for it, and the base tables are in the base schema', () => {
  for (const f of FILES) {
    const p = path.join(DB, f.file);
    assert.ok(existsSync(p), f.file + ' is not in db/');
    const text = readFileSync(p, 'utf8');
    for (const n of f.makes) assert.match(text, creates(n), `${f.file} no longer makes the object RUN-ME-109 looks for: ${n}`);
  }
  const schema = readFileSync(path.join(DB, 'schema.sql'), 'utf8');
  for (const t of BASE_TABLES) assert.match(schema, new RegExp('create table if not exists ' + t + '\\b', 'i'), t + ' is not in the base schema');
});

test('every migration file from RUN-ME-104 up is a row of the file or one that only reads: a new file cannot be left out of the progress list', () => {
  const rows = new Map(FILES.map(f => [f.n, f.file]));
  const reads = new Set(READ_ONLY);
  const found = readdirSync(DB).map(f => /^RUN-ME-(\d{3})-.*\.sql$/.exec(f)).filter(Boolean).filter(m => Number(m[1]) >= 104);
  assert.ok(found.length >= 23, 'the files since RUN-ME-104 were found: ' + found.length);
  for (const [name, n] of found.map(m => [m[0], m[1]])) {
    const text = noComments(readFileSync(path.join(DB, name), 'utf8'));
    if (rows.has(n)) {
      assert.equal(rows.get(n), name, `RUN-ME-${n} is named in the model as another file`);
      assert.match(text, WRITES, `${name} has a row but writes nothing: it belongs in READ_ONLY`);
      assert.doesNotMatch(text, /begin\s+read\s+only/i, `${name} has a row but is a read only file`);
    } else if (reads.has(n)) {
      assert.ok(/begin\s+read\s+only/i.test(text) || !WRITES.test(text), `${name} is listed as read only but writes`);
    } else assert.fail(`${name} is in neither list. If it changes the book, add its row to db/RUN-ME-109 (the lists w and d) and to FILES in tools/db-checks/pending-migrations-model.mjs (the kept check builds its books from that list); if it only reads, add its number to READ_ONLY in the model.`);
  }
  for (const n of [...rows.keys(), ...reads]) assert.ok(found.some(m => m[1] === n), 'the model names RUN-ME-' + n + ' and there is no such file');
});

test('every order by of the file names the C collation: the order of its rows and of what is missing is the same in any database language', () => {
  assert.match(CODE, /order by o\.name collate "C"/);
  assert.match(CODE, /order by d\.name collate "C"/);
  const orders = CODE.match(/\border by [^)]*?(?=\)|;)/g) || [];
  assert.ok(orders.length >= 2);
  for (const o of orders) assert.match(o, /collate "C"/, 'an order by with no collation: ' + o);
});

test('it reads names off the database catalog and never a second copy of a business rule', () => {
  assert.match(CODE, /information_schema\.tables/);
  assert.match(CODE, /information_schema\.columns/);
  assert.match(CODE, /pg_proc/);
  assert.match(CODE, /table_schema = 'public'/g);
  assert.match(CODE, /s\.nspname = 'public'/);
  assert.doesNotMatch(CODE, /missingStaffFields|teamsZoned|nameOrNull/i);
  // it never reads a row of a table of the book: no from or join of one of the base tables, and no from of any table of the migrations
  assert.doesNotMatch(CODE, new RegExp('\\b(from|join)\\s+(public\\.)?(' + [...BASE_TABLES, ...ALL.filter(n => kindOf(n) === 'table').map(restOf)].join('|') + ')\\b', 'i'));
});

test('the model: a column needs its table, a closure drops what hangs on a missing table, an expansion adds it, and the answer follows from what is there', () => {
  assert.equal(needs('column followup_photos.imprest_id'), 'table followup_photos');
  assert.equal(needs('column imprest_requests.purpose_kind'), null, 'a base table is always there');
  assert.deepEqual([...closure(new Set(['column followup_photos.imprest_id']))], []);
  assert.deepEqual([...expand(new Set(['column followup_photos.imprest_id']))].sort(), ['column followup_photos.imprest_id', 'table followup_photos']);
  const none = expectedRows(new Set());
  const all = expectedRows(new Set(ALL));
  assert.equal(none.length, 28);
  assert.deepEqual(none.map(r => r.state).filter((s, i) => FILES[i].makes.length > 0), Array(26).fill(WORDS.pending));
  assert.deepEqual(all.map(r => r.state).filter((s, i) => FILES[i].makes.length > 0), Array(26).fill(WORDS.applied));
  assert.equal(none.find(r => r.n === '119').state, WORDS.cannot);
  assert.equal(all.find(r => r.n === '119').state, WORDS.cannot, 'RUN-ME-119 leaves nothing to read, whatever else the book holds');
  assert.equal(all.find(r => r.n === '134').state, WORDS.cannot, 'RUN-ME-134 writes settings rows and leaves no table behind');
  const half = expectedRows(new Set(['table fo_training']));
  assert.deepEqual(half.find(r => r.n === '110'), { n: '110', file: 'RUN-ME-110-fo-training-and-feedback.sql', state: WORDS.partly, missing: 'table fo_feedback' });
});

test('the checking script names this file and the model, and proves the answer on a scratch PostgreSQL with books and breaks', () => {
  assert.match(CHECK, /RUN-ME-109-pending-migrations-read-only\.sql/);
  assert.match(CHECK, /pending-migrations-model\.mjs/);
  assert.match(CHECK, /begin read only/);
  assert.match(CHECK, /hand-worked mixed book/);
  assert.match(CHECK, /hand-worked empty book/);
  assert.match(CHECK, /every name in a second schema/);
  assert.match(CHECK, /for \(let i = 1; i <= 30; i\+\+\)/, 'thirty books drawn at random');
  assert.match(CHECK, /XQ-/, 'a sign-in code and a name are put in the book as markers');
  const breaks = (CHECK.match(/^  \['[^\n]*s => sub\(/gm) || []).length;
  assert.ok(breaks >= 30, 'the deliberate breaks of the file: ' + breaks);
});
