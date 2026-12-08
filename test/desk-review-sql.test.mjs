/* db/RUN-ME-099-desk-review-read-only.sql -- the lines that make it safe to paste, pinned (docs/HANDOFF.md Part 205).

     "Always Use sql for anything you can't directly reach" -- the owner, 2 Dec 2026

   The file is pasted into the owner's SQL editor on the live book, so this test holds what must stay true of it: it is one read only
   transaction, it names no write, it fits in one paste (under 10,000 characters: section 7 of CHAT.md), it ends with its END line, and it
   answers the four questions the review of the desks needed (approval words, old pending and expired requests, shared access-code names,
   the session zone). What the answer IS is checked by tools/db-checks/desk-review-read-only.mjs, run by hand on a PostgreSQL made from the
   whole of db/schema.sql, with deliberate breaks of the file; this test is the guard that a later edit keeps those properties. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = readFileSync(path.join(ROOT, 'db/RUN-ME-099-desk-review-read-only.sql'), 'utf8');
const CHECK = readFileSync(path.join(ROOT, 'tools/db-checks/desk-review-read-only.mjs'), 'utf8');
// The text the owner runs: every line that is not a comment (a comment may say "insert" or "update" in words).
const CODE = FILE.split('\n').map(l => l.replace(/--.*$/, '')).join('\n');

test('the file is one read only transaction that ends with commit', () => {
  assert.match(FILE, /^\s*begin read only;/m);
  assert.match(FILE, /^\s*commit;\s*$/m);
  assert.ok(FILE.indexOf('begin read only;') < FILE.indexOf('commit;'));
});

test('the file names no write: no insert, update, delete, alter, drop, create, grant, revoke, truncate or vacuum', () => {
  assert.doesNotMatch(CODE, /\b(insert|update|delete|alter|drop|create|grant|revoke|truncate|vacuum|copy)\b/i);
});

test('the file fits in one paste (under 10,000 characters), is flush-left (no line starts with a blank), and ends with its END line', () => {
  assert.ok(FILE.length < 10000, 'the paste limit: ' + FILE.length);
  assert.doesNotMatch(FILE, /^[ \t]/m, 'a line that starts with a blank: an editor that indents pasted lines can cut the text (CHAT.md section 2)');
  assert.match(FILE.trimEnd().split('\n').pop(), /^-- END OF RUN-ME-099\b/);
});

test('the file answers the four questions of the review: approval words, old pending or expired, shared names, the session zone', () => {
  assert.match(CODE, /approval words/);
  assert.match(CODE, /old pending or expired, before this East Africa month/);
  assert.match(CODE, /access codes that share a name/);
  assert.match(CODE, /current_setting\('TIMEZONE'\)/);
  // the month boundary is the East Africa month, whatever the database's own zone (the desks' own rule, handbook Part 205)
  assert.match(CODE, /at time zone 'Africa\/Dar_es_Salaam'\)/);
});

test('the old-state filter is written the same way for both desks: Pending and Expired, in advance and in leave', () => {
  assert.match(CODE, /approval in \('Pending', 'Expired'\)/g);
  assert.ok((CODE.match(/approval in \('Pending', 'Expired'\)/g) || []).length === 2);
});

test('the checking script names this file and runs it whole', () => {
  assert.match(CHECK, /RUN-ME-099-desk-review-read-only\.sql/);
  assert.match(CHECK, /begin read only/);
});
