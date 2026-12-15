/* db/RUN-ME-113-team-zone-lookup-read-only.sql -- the lines that make it safe to paste, pinned (docs/HANDOFF.md, Staff registry, 15 Dec 2026).

     "Please list me all staff you didn't add since 10th dec" -- the owner, 15 Dec 2026

   The file is pasted into the owner's SQL editor on the live book, so this test holds what must stay true of it: it is one read only
   transaction, it names no write, it fits in one paste (under 10,000 characters: CHAT.md section 7), it is flush-left, it ends with its
   END line, and it reads the same zone rule api/_lib/zone.js own teamsZoned reads (a team's own ZONE cell, else the one zone every one
   of its GMO's other zoned teams shares -- never a tie-break). It is db/RUN-ME-108's own engine, copied not rewritten, with one column
   added (the GMO name on the exact team) and a new candidate list. What the answer IS is checked by
   tools/db-checks/team-zone-lookup-113.mjs, run by hand on a PostgreSQL made from the whole of db/schema.sql plus the real zone
   migration, with deliberate breaks of the file; this test is the guard that a later edit keeps those properties. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = readFileSync(path.join(ROOT, 'db/RUN-ME-113-team-zone-lookup-read-only.sql'), 'utf8');
const CHECK = readFileSync(path.join(ROOT, 'tools/db-checks/team-zone-lookup-113.mjs'), 'utf8');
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
  assert.match(FILE.trimEnd().split('\n').pop(), /^-- END OF RUN-ME-113\b/);
});

test('every bracket and every quote closes on the line it opens on, and no comment holds one of either', async () => {
  const { typedPasteProblems } = await import(path.join(ROOT, 'tools/paste-checks/lint.mjs'));
  assert.deepEqual(typedPasteProblems(FILE), []);
});

test('the whole file is plain ASCII: no \\uXXXX escape was ever allowed to become the raw character it names', () => {
  // A  -  RANGE written as three raw characters (an en quad, a literal hyphen, a hair space) would silently
  // stop being a range at all -- this is the exact corruption the \uXXXX-becomes-the-character pitfall causes, and it
  // changes what the regex matches, not just how the file looks.
  assert.doesNotMatch(FILE, /[^\x00-\x7F]/, 'a character outside the ASCII range exists in the file');
});

test('the rule it reads is the same one api/_lib/zone.js teamsZoned reads: a team own zone cell, else the one zone all of its GMO other zoned teams share', () => {
  assert.match(CODE, /coalesce\(m\.own, gz\.zone\) as zone/, "the team's own zone wins; its GMO's only stands in when it has none");
  assert.match(CODE, /case when count\(\*\) = 1 then min\(g\.zone\) end as zone/, 'a GMO is given a zone only when every one of its zoned teams agrees -- never a tie-break');
});

test('the near-miss list is capped and the exact match is case- and punctuation-insensitive', () => {
  assert.match(CODE, /limit 5/);
  assert.match(CODE, /regexp_replace\(upper\(t\.team\), '\[\^A-Z0-9\]', '', 'g'\) as tkey/);
});

test('the GMO column is selected on the exact match -- the one addition over RUN-ME-108, so a zoneless, GMO-less team is told apart from a team not on the sheet at all', () => {
  assert.match(CODE, /e\.gmo as exact_gmo/);
});

test('the candidate list carries all nine outstanding team names: the new batch, Team Muleba, and the four from 14 Dec', () => {
  for (const name of ['TEAM MASWA', 'TEAM BARIADI', 'TEAM SHINYANGA', 'TEAM MASUMBWE', 'TEAM MULEBA',
                       'TEAM BUNDA', 'TEAM TEMEKE', 'TEAM KIHONDA B', 'NYAMAGANA B']) {
    assert.ok(CODE.includes("('" + name + "')"), 'missing candidate: ' + name);
  }
});

test('the checking script names this file and proves it against a scratch PostgreSQL with the real zone migration', () => {
  assert.match(CHECK, /RUN-ME-113-team-zone-lookup-read-only\.sql/);
  assert.match(CHECK, /2026-08-09-team-contacts\.sql/);
  assert.match(CHECK, /begin read only/);
});
