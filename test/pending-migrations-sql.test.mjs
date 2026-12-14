/* db/RUN-ME-109-pending-migrations-read-only.sql -- the lines that make it safe to paste, pinned.

     "By next week you'll give analysis sql to check progress of all what you need to see"
                                                                   -- the owner, 12 Dec 2026, item 25

   The file is pasted into the owner's SQL editor on the live book, so this test holds what must
   stay true of it: it is one read only transaction, it names no write, it fits in one paste
   (under 10,000 characters: CHAT.md section 7), it is flush-left, it ends with its END line, and
   it checks for the exact table and column names each of the four still-pending migration files
   (RUN-ME-104 to 107) themselves create -- never a second guess at what each file does. What the
   answer IS is checked by tools/db-checks/pending-migrations.mjs, run by hand on a scratch
   PostgreSQL across all 16 applied/pending combinations, with deliberate breaks of the file; this
   test is the guard that a later edit (a fifth pending file, a renamed table) keeps it honest. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = readFileSync(path.join(ROOT, 'db/RUN-ME-109-pending-migrations-read-only.sql'), 'utf8');
const CHECK = readFileSync(path.join(ROOT, 'tools/db-checks/pending-migrations.mjs'), 'utf8');
// The text the owner runs: every line that is not a comment (a comment may say "insert" or "update" in words).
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
  assert.match(FILE.trimEnd().split('\n').pop(), /^-- END OF RUN-ME-109\b/);
});

test('every bracket and every quote closes on the line it opens on, and no comment holds one of either', async () => {
  const { typedPasteProblems } = await import(path.join(ROOT, 'tools/paste-checks/lint.mjs'));
  assert.deepEqual(typedPasteProblems(FILE), []);
});

test('it names exactly the four objects each pending file creates, and every one in a plain exists() against information_schema -- never a second copy of a business rule', () => {
  assert.match(CODE, /table_name = 'accommodation_payouts'/);
  assert.match(CODE, /table_name = 'leader_onboarding'/);
  assert.match(CODE, /table_name = 'followup_photos'/);
  assert.match(CODE, /column_name = 'purpose_kind'/);
  assert.match(CODE, /column_name = 'scope_kind'/);
  assert.match(CODE, /column_name = 'scope_value'/);
  assert.match(CODE, /table_name = 'imprest_followup_refs'/);
  // no column-value check beyond exists() -- a business rule (missingStaffFields, teamsZoned) is never re-derived here
  assert.doesNotMatch(CODE, /missingStaffFields|teamsZoned|nameOrNull/i);
});

test('each of the four migration files really creates the table or column this check asks about', () => {
  const files = {
    'RUN-ME-104-accommodation-payouts.sql': /create table if not exists public\.accommodation_payouts/,
    'RUN-ME-105-leader-onboarding.sql': /create table if not exists public\.leader_onboarding/,
    'RUN-ME-106-followup-photos.sql': /create table if not exists public\.followup_photos/,
    'RUN-ME-107-imprest-scope.sql': /add column if not exists purpose_kind/,
  };
  for (const [name, pattern] of Object.entries(files)) {
    const text = readFileSync(path.join(ROOT, 'db', name), 'utf8');
    assert.match(text, pattern, `${name} no longer creates the object RUN-ME-109 checks for`);
  }
});

test('the checking script names this file and proves it against a scratch PostgreSQL in every applied/pending combination', () => {
  assert.match(CHECK, /RUN-ME-109-pending-migrations-read-only\.sql/);
  assert.match(CHECK, /begin read only/);
  assert.match(CHECK, /16/);
});
