/* db/RUN-ME-097-defaulter-uploads-and-their-sizes-read-only.sql -- the lines that make it safe and true, pinned (docs/HANDOFF.md Part 192).

     "Always Use sql for anything you can't directly reach" -- the owner, 2 Dec 2026

   Until 2 Dec the Upload page could send one PART of a defaulters deck as the whole deck. Whether that ever happened on the live book
   cannot be seen from a chat, so the owner is handed a read-only query: one row for every upload the book holds since a day, with its
   size, whether it is the newest of its day and kind, and LOOK where it looks like a part sent alone. Node cannot run SQL: the check
   that does (tools/db-checks/deck-upload-sizes.mjs, run by hand on a PostgreSQL made from the whole of db/schema.sql) is the proof.
   This is the guard that a later edit does not quietly make it write, drop its window, compare a uuid with a text again (the fault
   of RUN-ME-061's first run), or stop being a text the owner can paste whole. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const rd = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const FILE = rd('db/RUN-ME-097-defaulter-uploads-and-their-sizes-read-only.sql');
const SCHEMA = rd('db/schema.sql');
const CHECK = rd('tools/db-checks/deck-upload-sizes.mjs');
const CODE = FILE.split('\n').filter(l => !/^\s*--/.test(l)).map(l => l.replace(/--.*$/, '')).join('\n');

test('RUN-ME-097 is read-only: not one statement that writes, creates, drops or grants', () => {
  assert.doesNotMatch(CODE, /\b(insert|update|delete|drop|truncate|alter|create|grant|revoke|vacuum|copy|call|do)\b/i, 'a read-only list contains no statement that changes anything');
  assert.match(FILE, /READ-ONLY: changes nothing/);
  assert.match(CODE, /^set local jit = off;/m, 'the compiler is off (a long statement once spent eight seconds compiling in the SQL editor)');
  assert.equal((CODE.match(/;/g) || []).length, 2, 'two statements: the setting and the one select');
  assert.match(CODE, /from public\.defaulter_snapshots s\b/, 'it reads the decks table and names its schema');
  assert.doesNotMatch(CODE, /\bfull_name\b|\bcontact\b|\barrears\b/, 'it reads no name, number or amount of a customer');
});

test('RUN-ME-097 can be pasted whole: under 10,000 characters, every line at the left edge, plain text, its END line last', () => {
  assert.ok(FILE.length < 10000, 'a block the owner pastes stays under 10,000 characters (' + FILE.length + ')');
  for (const l of FILE.split('\n')) assert.doesNotMatch(l, /^\s+\S/, 'no line starts with a blank: ' + l.slice(0, 60));
  assert.doesNotMatch(FILE, /[^\x00-\x7F]/, 'plain ASCII');
  assert.match(FILE.trim().split('\n').pop(), /^-- END OF RUN-ME-097\b/, 'the last line is the END line the owner looks for');
});

test('RUN-ME-097 has a window, reads the batch as the uuid it is, and judges the newest upload by its LAST row', () => {
  assert.match(CODE, /select date '\d{4}-\d{2}-\d{2}' as from_day/, 'the first day is one literal, on the line marked CHANGE');
  assert.match(FILE, /as from_day\s+-- CHANGE: the first day to look at/);
  assert.match(CODE, /where s\.snapshot_date >= win\.from_day/, 'the decks are read through the snapshot_date index, never end to end');
  assert.equal((CODE.match(/coalesce\(s\.upload_batch::text, 'no batch id'\)/g) || []).length, 2, 'upload_batch is a uuid: it is read as text wherever it meets a text, in the select and in the group by');
  assert.doesNotMatch(CODE, /coalesce\(s\.upload_batch,/, 'never compared with a text as a uuid');
  assert.match(CODE, /row_number\(\) over \(partition by u\.day, u\.kind order by u\.last_row desc, u\.upload desc\) as newest_first/, 'the newest of a day and kind is the upload whose last row is the newest (the batch rule every screen reads by)');
  assert.match(CODE, /max\(u\.rows_n\) over \(partition by u\.kind\) as largest/, 'an upload is measured against the largest of ITS kind');
  assert.match(CODE, /when v\.rows_n = 10000 then 'LOOK: exactly 10,000 rows/, 'exactly the loan system\'s limit of one file is said');
  assert.match(CODE, /when v\.rows_n < 0\.6 \* v\.largest then 'LOOK: far fewer rows/, 'and so is a small upload');
  assert.match(CODE, /at time zone 'Africa\/Dar_es_Salaam'/, 'the time printed is East Africa\'s');
});

test('every column RUN-ME-097 reads is in the real table, with the type the query takes it for; the kept check builds its book from the whole schema', () => {
  const block = (SCHEMA.match(/create table if not exists defaulter_snapshots \(([\s\S]*?)\n\);/) || [])[1] || '';
  assert.ok(block.length > 200, 'the decks table is in db/schema.sql');
  const want = { ref: /^\s*ref text not null/m, team: /^\s*team text\b/m, snapshot_type: /^\s*snapshot_type text not null/m, snapshot_date: /^\s*snapshot_date date not null/m,
    upload_batch: /^\s*upload_batch uuid\b/m, created_at: /^\s*created_at timestamptz not null/m };
  for (const [col, re] of Object.entries(want)) {
    assert.match(block, re, col + ' has the type the query takes it for');
    assert.match(CODE, new RegExp('\\bs\\.' + col + '\\b'), 'and the query reads it');
  }
  const read = [...new Set([...CODE.matchAll(/\bs\.([a-z_]+)\b/g)].map(m => m[1]))].sort();
  assert.deepEqual(read, Object.keys(want).sort(), 'it reads these six columns and no other');
  assert.match(CHECK, /sh\(rd\('db\/schema\.sql'\), DB\);/, 'the kept check makes its scratch book from the whole of db/schema.sql (real types by construction)');
  assert.match(CHECK, /begin transaction read only;/, 'and runs the file inside a READ ONLY transaction');
  assert.match(CHECK, /const BREAKS = \[/, 'and breaks it on purpose');
});
