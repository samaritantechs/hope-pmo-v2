/* db/RUN-ME-111-field-officers-missing-zone-read-only.sql -- the lines that make it safe to paste, pinned (docs/HANDOFF.md, 14 Dec 2026).

     "the important one so that gmo gives them IDs is zone so any staff with missing zones for field officers?" -- the owner, 14 Dec 2026

   The file is pasted into the owner's SQL editor on the live book, so this test holds what must stay true of it: it is one read only
   transaction, it names no write, it fits in one paste (under 10,000 characters: CHAT.md section 7), it is flush-left, it ends with its
   END line, and it reads the same zone rule api/_lib/zone.js own teamsZoned reads (a team's own zone cell, else the one zone every one
   of its GMO's other zoned teams shares -- never a tie-break), the same way db/RUN-ME-108 does. What the answer IS is checked by
   tools/db-checks/field-officers-missing-zone.mjs, run by hand on a PostgreSQL made from the whole of db/schema.sql plus the real zone
   migration, with deliberate breaks of the file; this test is the guard that a later edit keeps those properties. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = readFileSync(path.join(ROOT, 'db/RUN-ME-111-field-officers-missing-zone-read-only.sql'), 'utf8');
const CHECK = readFileSync(path.join(ROOT, 'tools/db-checks/field-officers-missing-zone.mjs'), 'utf8');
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
  assert.match(FILE.trimEnd().split('\n').pop(), /^-- END OF RUN-ME-111\b/);
});

test('every bracket and every quote closes on the line it opens on, and no comment holds one of either', async () => {
  const { typedPasteProblems } = await import(path.join(ROOT, 'tools/paste-checks/lint.mjs'));
  assert.deepEqual(typedPasteProblems(FILE), []);
});

test('it is scoped to ACTIVE Field Officers only -- the role word is checked, not just "has a team suffix"', () => {
  assert.match(CODE, /upper\(trim\(split_part\(s\.role, ' - ', 1\)\)\) = 'FIELD OFFICER'/);
  assert.match(CODE, /upper\(coalesce\(s\.status, ''\)\) = 'ACTIVE'/);
});

test('a blank zone is read the same wide way the rest of the system reads "nobody" -- not only an empty string', () => {
  assert.match(CODE, /coalesce\(f\.registry_zone, ''\) = '' or f\.registry_zone ~\* sp\.nobody/);
});

test('the rule it reads is the same one api/_lib/zone.js teamsZoned reads: a team own zone cell, else the one zone all of its GMO other zoned teams share', () => {
  assert.match(CODE, /coalesce\(m\.own, gz\.zone\) as zone/, "the team's own zone wins; its GMO's only stands in when it has none");
  assert.match(CODE, /case when count\(\*\) = 1 then min\(g\.zone\) end as zone/, 'a GMO is given a zone only when every one of its zoned teams agrees -- never a tie-break');
});

test('a Field Officer with no team word at all is told apart from one whose team simply has no zone', () => {
  assert.match(CODE, /NO TEAM ON FILE/);
  assert.match(CODE, /will self-heal to/);
  assert.match(CODE, /STUCK:/);
});

test('the checking script names this file and proves it against a scratch PostgreSQL with the real zone migration', () => {
  assert.match(CHECK, /RUN-ME-111-field-officers-missing-zone-read-only\.sql/);
  assert.match(CHECK, /2026-08-09-team-contacts\.sql/);
  assert.match(CHECK, /begin read only/);
});
