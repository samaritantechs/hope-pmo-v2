/* db/RUN-ME-100-desk-decided-dates-and-zones-read-only.sql -- the lines that make it safe to paste, pinned (docs/HANDOFF.md Part 205, addendum 2).

     "Always Use sql for anything you can't directly reach" -- the owner, 2 Dec 2026

   The file is pasted into the owner's SQL editor on the live book, so this test holds what must stay true of it: it is one read only
   transaction, it names no write, it fits in one paste (under 10,000 characters: section 7 of CHAT.md), it is flush-left, it ends with
   its END line, and it counts the two things the owner's decisions wait on (Q4: approvals with no decided date; Q2: zones as typed).
   What the answer IS is checked by tools/db-checks/desk-decided-zones-read-only.mjs, run by hand on a PostgreSQL made from the whole of
   db/schema.sql, with deliberate breaks of the file; this test is the guard that a later edit keeps those properties. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = readFileSync(path.join(ROOT, 'db/RUN-ME-100-desk-decided-dates-and-zones-read-only.sql'), 'utf8');
const CHECK = readFileSync(path.join(ROOT, 'tools/db-checks/desk-decided-zones-read-only.mjs'), 'utf8');
// The text the owner runs: every line that is not a comment (a comment may say "update" or "copy" in words).
const CODE = FILE.split('\n').map(l => l.replace(/--.*$/, '')).join('\n');

test('the file is one read only transaction that ends with commit', () => {
  assert.match(FILE, /^\s*begin read only;/m);
  assert.match(FILE, /^\s*commit;\s*$/m);
  assert.ok(FILE.indexOf('begin read only;') < FILE.indexOf('commit;'));
});

test('the file names no write: no insert, update, delete, alter, drop, create, grant, revoke, truncate, vacuum or copy', () => {
  assert.doesNotMatch(CODE, /\b(insert|update|delete|alter|drop|create|grant|revoke|truncate|vacuum|copy)\b/i);
});

test('the file fits in one paste (under 10,000 characters), is flush-left (no line starts with a blank), and ends with its END line', () => {
  assert.ok(FILE.length < 10000, 'the paste limit: ' + FILE.length);
  assert.doesNotMatch(FILE, /^[ \t]/m, 'a line that starts with a blank: an editor that indents pasted lines can cut the text (CHAT.md section 2)');
  assert.match(FILE.trimEnd().split('\n').pop(), /^-- END OF RUN-ME-100\b/);
});

test('the file counts the two things the open questions wait on: approvals with no decided date (Q4) and zones as typed (Q2)', () => {
  assert.match(CODE, /decided_at is null/);
  assert.match(CODE, /from staff_registry/);
  assert.match(CODE, /upper\(trim\(coalesce\(zone, ''\)\)\)/, 'the key the desks compare by: upper case, the ends trimmed');
  // the dates are the East Africa days, whatever the database's own zone (the desks' own rule, handbook Part 205)
  assert.match(CODE, /at time zone 'Africa\/Dar_es_Salaam'/);
});

test('the checking script names this file and runs it whole', () => {
  assert.match(CHECK, /RUN-ME-100-desk-decided-dates-and-zones-read-only\.sql/);
  assert.match(CHECK, /begin read only/);
});
