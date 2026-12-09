/* db/RUN-ME-101-access-codes-four-counts-read-only.sql -- the lines that make it safe to paste, pinned (docs/HANDOFF.md Part 207).

     "Always Use sql for anything you can't directly reach" -- the owner, 2 Dec 2026

   The file is pasted into the owner's SQL editor on the live book, so this test holds what must stay true of it: it is one read only
   transaction, it names no write, it fits in one paste (under 10,000 characters: section 7 of CHAT.md), it is flush-left, it ends with
   its END line, it prints COUNTS ONLY (a question about codes must never print one), and it reads a code's tabs as the sign-in does.
   What the answer IS is checked by tools/db-checks/access-codes-four-counts-read-only.mjs, run by hand on a PostgreSQL made from the
   whole of db/schema.sql, with deliberate breaks of the file; this test is the guard that a later edit keeps those properties. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = readFileSync(path.join(ROOT, 'db/RUN-ME-101-access-codes-four-counts-read-only.sql'), 'utf8');
const CHECK = readFileSync(path.join(ROOT, 'tools/db-checks/access-codes-four-counts-read-only.mjs'), 'utf8');
const AUTH = readFileSync(path.join(ROOT, 'api/_lib/auth.js'), 'utf8');
const LOST = readFileSync(path.join(ROOT, 'api/_lib/lost-phone.js'), 'utf8');
// The text the owner runs: every line that is not a comment (a comment may say "change" or "upload" in words).
const CODE = FILE.split('\n').map(l => l.replace(/--.*$/, '')).join('\n');

test('the file is one read only transaction that ends with commit', () => {
  assert.match(FILE, /^begin read only;/m);
  assert.match(FILE, /^commit;\s*$/m);
  assert.ok(FILE.indexOf('begin read only;') < FILE.indexOf('commit;'));
});

test('the file names no write: no insert, update, delete, alter, drop, create, grant, revoke, truncate, vacuum or copy', () => {
  assert.doesNotMatch(CODE, /\b(insert|update|delete|alter|drop|create|grant|revoke|truncate|vacuum|copy)\b/i);
});

test('the file fits in one paste (under 10,000 characters), is flush-left (no line starts with a blank), and ends with its END line', () => {
  assert.ok(FILE.length < 10000, 'the paste limit: ' + FILE.length);
  assert.doesNotMatch(FILE, /^[ \t]/m, 'a line that starts with a blank: an editor that indents pasted lines can cut the text (CHAT.md section 2)');
  assert.match(FILE.trimEnd().split('\n').pop(), /^-- END OF RUN-ME-101\b/);
  assert.ok(/^[\x00-\x7F]*$/.test(FILE), 'plain characters only: nothing a paste can mangle');
});

test('a question about codes prints no code and no name: every answer is a count', () => {
  // the only columns that leave are the line number, the fixed words and a count turned to text
  const selects = CODE.split(/\bunion all\b/);
  assert.equal(selects.length, 4, 'four lines');
  for (const sel of selects) assert.match(sel, /count\(\*\)/, 'each line is a count: ' + sel.trim().slice(0, 60));
  // (the fixed words between quotes aside: a label may say "name")
  const printed = CODE.slice(CODE.indexOf('select 1 as line')).replace(/'[^']*'/g, "''");
  assert.doesNotMatch(printed, /\b(code|name|supervisor|team_code)\b/, 'no column that holds a code or a name is read in what is printed');
  assert.deepEqual([...printed.matchAll(/\bnm\b[^,)]*/g)].map(m => m[0].trim()), ["nm = ''"], 'the name is only ever compared with nothing');
  assert.match(CODE, /btrim\(coalesce\(name, ''\)\) as nm/, 'a name of blanks only is no name');
});

test('it reads who is view-only, who is an admin and whose code is a lost phone\'s as the sign-in does', () => {
  // the four spellings of a view-only role (api/_lib/auth.js), each of them in the file
  const spell = /const READONLY_ROLES = new Set\(\[([^\]]+)\]\);/.exec(AUTH);
  assert.ok(spell, 'the sign-in\'s own list of view-only roles');
  const roles = spell[1].split(',').map(x => x.trim().replace(/^'|'$/g, ''));
  assert.deepEqual(roles, ['AUDITOR', 'READONLY', 'READ ONLY', 'READ-ONLY']);
  for (const r of roles) assert.equal(CODE.split("'" + r + "'").length - 1, 2, r + ' is named on line 3 and left out of line 4');
  assert.match(LOST, /export const LOST_ROLE = 'SIMU IMEPOTEA';/); assert.match(CODE, /'SIMU IMEPOTEA'/, 'a lost phone\'s code opens nothing');
  // a role is matched whatever its capitals and blanks (pickRoleTabs), and a code's tabs are its own and its role's together (resolveTabs)
  assert.match(AUTH, /const KROLE = s => String\(s == null \? '' : s\)\.trim\(\)\.toUpperCase\(\);/);
  assert.match(CODE, /where upper\(btrim\(r\.role\)\) = c\.role_key/);
  assert.match(AUTH, /return \[\.\.\.new Set\(\[\.\.\.\(user\.tabs \|\| \[\]\), \.\.\.\(roleTabs \|\| \[\]\)\]\)\];/);
  assert.match(CODE, /c\.own_tabs \|\| coalesce\(\(select array_agg\(x\) from public\.roles r, unnest\(coalesce\(r\.tabs, '\{\}'::text\[\]\)\) as x/);
  // an admin, to the rest of the system, is whoever holds Settings (isAdminUser): such a code is not counted on line 4
  assert.match(CODE, /'audit' = any\(all_tabs\) and not \('settings' = any\(all_tabs\)\)/);
});

test('the checking script names this file, builds the real schema and breaks the file on purpose', () => {
  assert.match(CHECK, /RUN-ME-101-access-codes-four-counts-read-only\.sql/);
  assert.match(CHECK, /sh\(rd\('db\/schema\.sql'\), DB\);/);
  assert.ok((CHECK.match(/^  \['[^\n]+', s => s\.replace\(/gm) || []).length >= 13, 'thirteen deliberate breaks');
  assert.match(CHECK, /resolveTabs, pickRoleTabs, isReadOnly/, 'and it asks the sign-in\'s own functions about every code of its book');
});
