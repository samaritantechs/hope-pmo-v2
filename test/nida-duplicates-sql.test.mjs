/* db/RUN-ME-122-nida-on-more-than-one-staff-read-only.sql -- the lines that make it safe to paste, pinned (docs/HANDOFF.md Part 252, 21 Dec 2026).

     "NIDA no cant be on more than one user" -- the owner, 19 Dec 2026

   From 21 Dec HR staff data does not let a NIDA number be added or edited onto a second card. What the live book already holds is not touched by that rule, so
   this file lists it for the owner. It is pasted into the owner's SQL editor on the live book, so this test holds what must stay true of it: it is one read only
   transaction, it names no write, it fits in one paste (under 10,000 characters: CHAT.md section 7), it is flush-left, it ends with its END line, it prints no whole
   NIDA number and no access code, and it reads a NIDA as the portal does (the digits it holds; a number with no digit but zeros is no number). What the answer IS is
   checked by tools/db-checks/nida-duplicates.mjs, run by hand on a PostgreSQL made from the whole of db/schema.sql, with deliberate breaks of the file; this test is
   the guard that a later edit keeps those properties. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = readFileSync(path.join(ROOT, 'db/RUN-ME-122-nida-on-more-than-one-staff-read-only.sql'), 'utf8');
const CHECK = readFileSync(path.join(ROOT, 'tools/db-checks/nida-duplicates.mjs'), 'utf8');
const CORE = readFileSync(path.join(ROOT, 'api/_lib/portal-core.js'), 'utf8');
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

test('the file fits in one paste (under 10,000 characters), is flush-left, is plain ASCII and ends with its END line', () => {
  assert.ok(FILE.length < 10000, 'the paste limit: ' + FILE.length);
  assert.doesNotMatch(FILE, /^[ \t]/m, 'a line that starts with a blank: an editor that indents pasted lines can cut the text (CHAT.md section 2)');
  assert.doesNotMatch(FILE, /[^\x00-\x7F]/, 'plain ASCII');
  assert.match(FILE.trimEnd().split('\n').pop(), /^-- END OF RUN-ME-122\b/);
});

test('every bracket and every quote closes on the line it opens on, and no comment holds one of either', async () => {
  const { typedPasteProblems } = await import(path.join(ROOT, 'tools/paste-checks/lint.mjs'));
  assert.deepEqual(typedPasteProblems(FILE), []);
});

test('it prints no whole NIDA number and no access code: the number is shown as its last four digits and its length, and only the registry is read', () => {
  assert.match(CODE, /'ends ' \|\| right\(d\.d, 4\) \|\| ', ' \|\| length\(d\.d\) \|\| ' digits'/, 'the masked form');
  // every use of the digits is inside the masked form: nothing else of the answer is the number itself
  assert.doesNotMatch(CODE.replace(/right\(d\.d, 4\)/g, '').replace(/length\(d\.d\)/g, ''), /\bd\.d\b/, 'the digits themselves are never a column of the answer');
  assert.doesNotMatch(CODE, /access_codes|\bcode\b/i, 'the file reads nothing about sign-in codes');
  assert.deepEqual([...CODE.matchAll(/\bpublic\.([a-z_]+)/gi)].map(m => m[1]), ['staff_registry'], 'the registry is the only table the file names');
});

test('a NIDA is read as the portal reads it: the digits it holds, and a number with no digit but zeros is no number', () => {
  assert.match(CODE, /regexp_replace\(coalesce\(s\.nida, ''\), '\[\^0-9\]', '', 'g'\)/, 'the digits it holds (digitsCell, api/_lib/parse.js, strips every non-digit)');
  assert.match(CODE, /where c\.d ~ '\[1-9\]'/, 'a number with no non-zero digit never counts (nidaKey_, api/_lib/portal-core.js)');
  assert.match(CORE, /const nidaKey_ = v => \{ const d = digitsCell\(v\); return d && \/\[1-9\]\/\.test\(d\) \? d : null; \};/, 'and that is the portal\'s own rule, word for word');
  assert.match(CODE, /where k\.holders > 1/, 'only a number on more than one card is listed');
});

test('Inactive cards are listed too, after the Active ones of their group, and a book with nothing shared says so in one line', () => {
  assert.doesNotMatch(CODE, /staff_registry s\s+where/i, 'no filter on the registry: an Inactive card is listed too');
  assert.match(CODE, /case when upper\(coalesce\(d\.status, ''\)\) = 'ACTIVE' then 0 else 1 end as o2/, 'the Active cards first inside a group');
  assert.match(CODE, /NO NIDA NUMBER IS ON MORE THAN ONE CARD/);
  assert.match(CODE, /where not exists \(select 1 from dup\)/);
});

test('the checking script names this file and proves it against a scratch PostgreSQL made from the whole schema', () => {
  assert.match(CHECK, /RUN-ME-122-nida-on-more-than-one-staff-read-only\.sql/);
  assert.match(CHECK, /db\/schema\.sql/);
  assert.match(CHECK, /begin read only/);
  assert.match(CHECK, /read-only transaction/);
});
