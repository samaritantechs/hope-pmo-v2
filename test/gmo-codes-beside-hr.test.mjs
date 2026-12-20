// db/RUN-ME-116: the GMO access codes that have no HR record under their exact name, each beside the HR
// records that could be that person (handbook Part 241, addendum 2; the owner, 15 Dec 2026: "GMOs say they
// cant see their own IDs at HR staff data yet they in their zones already", then "GMOs already have zones
// from access codes, just ask them thir missing pieces").
//
// RUN-ME-115's answer (20 Dec) showed why: 11 of the 16 GMO codes carry a name no HR record carries exactly
// (a first name, or two names of three), so nothing can say which record is theirs. This file is the list the
// owner settles them from. It is read-only, it is pasted as typing (so it has the typed-paste shape), and it
// prints no access code. These pins hold that; the answers themselves were checked by hand on a PostgreSQL
// made from db/schema.sql (a kept database check was not built: said in the Part).

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { typedPasteProblems } from '../tools/paste-checks/lint.mjs';

const DB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../db');
const text = fs.readFileSync(path.join(DB, 'RUN-ME-116-gmo-codes-beside-hr-records-read-only.sql'), 'utf8');
const noComments = sql => sql.split('\n').map(l => { const i = l.indexOf('--'); return i < 0 ? l : l.slice(0, i); }).join('\n');
const sql = noComments(text);

test('RUN-ME-116 is one read-only statement in the shape a paste must have', () => {
  assert.deepEqual(typedPasteProblems(text), [], 'the typed-paste shape');
  assert.ok(text.length < 10000, 'under 10,000 characters: ' + text.length);
  assert.equal((sql.match(/;/g) || []).length, 1, 'one statement');
  assert.match(sql.trim(), /^with\s/i, 'it begins with its first step');
  assert.doesNotMatch(sql, /\b(insert|update|delete|alter|create|drop|truncate|grant|revoke|copy|call|do)\b/i, 'no statement that could change anything');
  assert.match(text, /\n-- END OF the GMO codes beside the HR records that could be theirs\n$/, 'the END line is the last line');
  assert.match(text, /^-- GMO access codes that have no HR record under their exact name/, 'the header says what it lists');
  assert.match(text, /Read-only: it changes nothing\. It prints NO access code/, 'and that it prints no code');
});

test('RUN-ME-116 never names the access code column, and reads the staff ID link without needing its column', () => {
  assert.doesNotMatch(sql, /\b(?:access_codes|ac|c|a)\.code\b/i, 'the code column is named nowhere');
  // the words the answer prints may say "the code holds no team": a column is what must never be named
  const noWords = sql.replace(/'(?:[^']|'')*'/g, "''");
  assert.doesNotMatch(noWords, /(?:^|[\s,(.])code\b(?!_)/im, 'no column called code is read anywhere in the statement');
  assert.match(sql, /'the code holds no team'/, 'the one place the word stands is a sentence of the answer');
  assert.match(sql, /from access_codes a where upper\(a\.role\) like 'GMO%'/, 'the GMO codes, by role');
  assert.match(sql, /to_jsonb\(a\)->>'staff_id'/, 'the link is read through to_jsonb: the file runs on a book without RUN-ME-114 too');
  const cols = [...sql.matchAll(/\bas ([a-z_]+)(?=,| from miss m)/g)].map(m => m[1]);
  for (const c of ['name_on_gmo_code', 'zone_of_its_teams', 'staff_id_linked_on_code', 'records_that_fit', 'staff_id', 'name_in_registry', 'role', 'zone', 'status', 'words_shared', 'words_one_spelling_apart']) {
    assert.ok(cols.includes(c), 'the answer has the column ' + c);
  }
});

test('RUN-ME-116 lists only the codes with no exact-name record, the best six fits each, by the one zone rule', () => {
  assert.match(sql, /miss as \(select ac\.\* from ac where not exists \(select 1 from reg r where r\.nkey = ac\.ckey\)\)/, 'a code whose exact name is in the registry is not listed');
  assert.match(sql, /left join ranked r on r\.ckey = m\.ckey and r\.rk <= 6 order by m\.code_name, r\.rk;/, 'six records at most for a code, the best first');
  assert.match(sql, /length\(cw\.w\) >= 4 and cw\.w = any\(string_to_array\(r\.nkey, ' '\)\)/, 'a shared word has four letters or more');
  assert.match(sql, /length\(cw\.w\) >= 5 and cw\.w <> all\(string_to_array\(r\.nkey, ' '\)\)[^;]*left\(rw\.w, 5\) = left\(cw\.w, 5\)/, 'a spelling one step apart is a near fit: the first five letters of a word of five or more');
  assert.match(sql, /order by c\.shared desc, c\.near desc, \(upper\(coalesce\(c\.role, ''\)\) like 'GMO%'\) desc, \(c\.status = 'Active'\) desc, c\.name/, 'the order of the fits');
  assert.match(sql, /where c\.shared > 0 or c\.near > 0/, 'a record that shares nothing is never listed');
  // the zone of a code's teams is read by the zone rule's own lines, copied from RUN-ME-113, never rewritten
  const z113 = fs.readFileSync(path.join(DB, 'RUN-ME-113-team-zone-lookup-read-only.sql'), 'utf8').split('\n').slice(13, 17);
  assert.ok(z113[0].startsWith('with sp as (') && z113[3].startsWith('tz as ('), 'the four zone lines of RUN-ME-113 were found');
  assert.deepEqual(text.split('\n').slice(3, 7), z113, 'the four zone lines are RUN-ME-113\'s own, byte for byte');
});
