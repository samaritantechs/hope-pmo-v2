// A STAFF ID BELONGS TO ONE PERSON: it may sit on the sign-ins of ONE name only (handbook Part 242, addendum 2).
//
//   "the right names are from hr staff data"                                       -- the owner, 13 Dec 2026
//   "GMOs already have zones from access codes, just ask them thir missing pieces" -- the owner, 15 Dec 2026
//
// db/RUN-ME-121 finds a staff ID that sits on sign-ins of two or more different names (the owner's own RUN-ME-120 answer showed two such
// staff IDs, each with a second sign-in under another person's name), reads the name HR holds for it, and, only when the record is Active and
// exactly ONE sign-in name shares a whole word of three letters or more with it, takes the staff ID off the others. It never chooses
// between names, never writes a staff ID anywhere and prints no access code. tools/db-checks/staff-id-once.mjs runs it on nineteen
// hand-worked cases and breaks it on purpose; a database check cannot run inside `npm test`, so these pins hold what the check stands on.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { typedPasteProblems } from '../tools/paste-checks/lint.mjs';
import { LOST_ROLE } from '../api/_lib/lost-phone.js';
import * as LINK from '../api/_lib/staff-id-link.js';
const { othersHolding } = LINK;
import { fakeDb } from './fake-db.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const FILE = rd('db/RUN-ME-121-staff-id-on-sign-ins-of-one-name-only.sql');
const SQL = FILE.split('\n').filter(l => !l.startsWith('--')).join('\n');
const CHECK = rd('tools/db-checks/staff-id-once.mjs');

test('RUN-ME-121 has the shape a paste must have, and says what it is', () => {
  assert.deepEqual(typedPasteProblems(FILE), [], 'the typed-paste shape');
  assert.ok(FILE.length < 10000, 'under 10,000 characters: ' + FILE.length);
  assert.match(FILE, /\n-- END OF RUN-ME-121\n$/, 'the END line is the last line');
  assert.match(FILE, /^-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW SQL editor tab and press Run\./m, 'it says how it is run');
  assert.match(FILE, /^-- RUN-ME-121: a staff ID belongs to one person, so it may sit on the sign-ins of ONE name only\./, 'what it is, in its first line');
  assert.match(FILE, /^-- It never writes a staff ID anywhere and it prints NO access code: a sign-in is named by its name and its role\.$/m, 'and that it writes no staff ID and prints no code');
  assert.match(FILE, /^-- Else nothing is changed and the row says LOOK\./m, 'and that it says LOOK where it does not decide');
  assert.match(FILE, /^-- UNDO, alone, in a new tab, this one line:$/m, 'the undo says it goes alone');
});

test('RUN-ME-121 names no access code column: a sign-in is reached by its row, its name and its role', () => {
  assert.doesNotMatch(SQL, /\b(?:access_codes|ac|c|a|o)\.code\b/i, 'the code column is named nowhere');
  const noWords = SQL.replace(/'(?:[^']|'')*'/g, "''");
  assert.doesNotMatch(noWords, /(?:^|[\s,(.])code\b(?!_)/im, 'no column called code is read');
  assert.match(SQL, /with ac as \(select a\.ctid as rid, a\.name as code_name, a\.role as code_role,/, 'the row (ctid), the name and the role: never the code');
  assert.match(SQL, /where a\.ctid = d\.rid and d\.decided and not d\.fits returning 1\)/, 'and a sign-in is cleared by its own row, never by its name alone');
});

test('RUN-ME-121: which sign-ins count, and what makes a name fit', () => {
  assert.equal(LOST_ROLE, 'SIMU IMEPOTEA', 'the lost phone role is the one the file names');
  assert.match(SQL, new RegExp("upper\\(btrim\\(coalesce\\(a\\.role, ''\\)\\)\\) <> '" + LOST_ROLE + "'\\)"), 'a lost phone sign-in is never counted, by lost-phone.js\'s own word');
  assert.match(SQL, /nullif\(btrim\(coalesce\(a\.staff_id, ''\)\), ''\) is not null and nullif\(btrim\(coalesce\(a\.name, ''\)\), ''\) is not null/, 'a sign-in with no staff ID, or with no name, is never counted');
  assert.match(SQL, /regexp_replace\(upper\(btrim\(a\.name\)\), '\\s\+', ' ', 'g'\) as nkey/, 'a name is read by its letters: trimmed, in capitals, runs of blanks as one');
  assert.match(SQL, /upper\(btrim\(a\.staff_id\)\) as sid/, 'and a staff ID the same way');
  assert.match(SQL, /dbl as \(select ac\.sid from ac group by ac\.sid having count\(distinct ac\.nkey\) > 1\)/, 'doubled = two or more DIFFERENT names (one person with two codes of one name is not doubled)');
  assert.match(SQL, /hr as \(select upper\(btrim\(s\.id\)\) as sid, min\(s\.name\) as hr_name, regexp_replace\(upper\(btrim\(min\(s\.name\)\)\), '\\s\+', ' ', 'g'\) as hkey, bool_and\(upper\(btrim\(coalesce\(s\.status, ''\)\)\) <> 'INACTIVE'\) as live from staff_registry s group by upper\(btrim\(s\.id\)\)\)/,
    'the registry is read by the staff ID as the sign-in reads it, and a record is live only when every record of that ID is Active');
  assert.match(SQL, /exists \(select 1 from regexp_split_to_table\(ac\.nkey, '\[\^A-Z\]\+'\) as sw\(w\) join regexp_split_to_table\(coalesce\(h\.hkey, ''\), '\[\^A-Z\]\+'\) as hw\(w\) on hw\.w = sw\.w where length\(sw\.w\) >= 3\) as fits/,
    'a name fits when it shares a WHOLE word of three letters or more (equal, never contained; split on every character that is not a letter)');
  assert.match(SQL, /d2 as \(select d1\.\*, \(select count\(distinct x\.nkey\) from d1 x where x\.sid = d1\.sid and x\.fits\) as nfit from d1\)/, 'how many different names fit is counted for each staff ID');
});

test('RUN-ME-121 decides only when it is certain, and says LOOK where it is not', () => {
  assert.match(SQL, /d2\.found and d2\.live and d2\.nfit = 1 as decided/, 'found in the registry, live (every record Active) and exactly ONE name fits: nothing else is decided');
  const looks = [...SQL.matchAll(/when (not d\.found|not d\.live|d\.nfit = 0|d\.nfit > 1) then '(LOOK[^']*)'/g)].map(m => m[1] + ' => ' + m[2]);
  assert.deepEqual(looks, [
    'not d.found => LOOK: nothing changed, the staff ID is not in the registry',
    'not d.live => LOOK: nothing changed, the record is Inactive',
    'd.nfit = 0 => LOOK: nothing changed, no sign-in name shares a word with the registry name',
    'd.nfit > 1 => LOOK: nothing changed, more than one name shares a word with the registry name',
  ], 'the four reasons it leaves a staff ID as it is, each in words');
  assert.match(SQL, /when d\.fits then 'KEPT: its name shares a word with the registry name' else 'CLEARED: its name shares no word with the registry name' end as what_happens/, 'and the two things it does say what they are');
  assert.match(SQL, /select '-', '-', '-', 'NO STAFF ID IS ON SIGN-INS OF TWO DIFFERENT NAMES: nothing to do' where not exists \(select 1 from dbl\)/, 'a book with nothing doubled says so in one row (the editor shows only the last statement\'s result)');
  assert.match(SQL, /order by r\.staff_id collate "C", r\.sign_in collate "C";$/m, 'the rows come in one fixed order, whatever the database collation');
});

test('RUN-ME-121 writes one thing to a sign-in (it takes a staff ID off) and keeps every change, with its own way back', () => {
  assert.equal((SQL.match(/;/g) || []).length, 3, 'three statements: the log table, its row level security, and the one statement that does the work');
  const writes = [...SQL.matchAll(/\b(update|insert into|delete from) ([a-z_.]+)( [a-z])? (set .*? where|\(.*? select)/g)].map(m => m[1] + ' ' + m[2] + ': ' + m[4].replace(/ (where|select)$/, ''));
  assert.deepEqual(writes, [
    'update access_codes: set staff_id = null from d',
    'insert into public.staff_id_dedupe_log: (code_name, code_role, staff_id, kept_on)',
  ], 'the two writes: a staff ID taken off a sign-in, and the log row of it');
  assert.doesNotMatch(SQL, /\b(delete|truncate|drop|grant)\b/i, 'it deletes and drops nothing');
  assert.doesNotMatch(SQL.replace(/set staff_id = null/g, ''), /staff_id\s*=\s*(?!l\b)[^=]/, 'a staff ID is written nowhere but to null');
  assert.match(SQL, /create table if not exists public\.staff_id_dedupe_log \(at timestamptz default now\(\), code_name text, code_role text, staff_id text, kept_on text\);/);
  assert.match(SQL, /alter table public\.staff_id_dedupe_log enable row level security;/, 'the log is not readable through the public API');
  assert.match(SQL, /select d\.code_name, d\.code_role, d\.sid, d\.kept_names from d where d\.decided and not d\.fits returning 1\)/, 'a row is logged for a sign-in cleared and for no other, with the name it was kept on');
  assert.match(SQL, /\(select string_agg\(distinct x\.code_name, ' \/ '\) from d2 x where x\.sid = d2\.sid and x\.fits\) as kept_names/, 'the log names the sign-in kept (never the one cleared)');
  const undo = FILE.split('\n').filter(l => /^-- update /.test(l));
  assert.deepEqual(undo, ['-- update access_codes a set staff_id = l.staff_id from public.staff_id_dedupe_log l where a.name = l.code_name and a.role = l.code_role and a.staff_id is null;'],
    'one undo line: the staff ID goes back only to a sign-in that carries none now');
});

test('the kept check runs the file on the real schema, against rows worked out by hand, and breaks it on purpose', () => {
  assert.match(CHECK, /nineteen|19 hand-worked|SC = \[/, 'the check carries its cases');
  const cases = [...CHECK.matchAll(/^\s*\{ w: (\d+),/gm)].map(m => Number(m[1]));
  assert.deepEqual(cases, Array.from({ length: 19 }, (_, i) => i + 1), 'nineteen cases, numbered 1 to 19');
  // every line a deliberate break cuts must still be in the file, or the break is silently a no-op
  const anchors = [
    ...[...CHECK.matchAll(/\brep\((['"])((?:\\.|(?!\1)[^\\])*)\1,/g)].map(m => m[2]),
    ...[...CHECK.matchAll(/\bt\.split\((['"])((?:\\.|(?!\1)[^\\])*)\1\)/g)].map(m => m[2]),
  ].map(a => a.replace(/\\(['"\\])/g, '$1'));
  assert.ok(anchors.length >= 24, 'the check carries its deliberate breaks: ' + anchors.length);
  for (const a of anchors) assert.ok(FILE.includes(a), 'the line a deliberate break cuts is in the file: ' + a.slice(0, 70));
  assert.match(CHECK, /deliberate breaks: ' \+ caught \+ ' of ' \+ BREAKS\.length/, 'and it counts the breaks it catches');
  assert.match(CHECK, /break could not be built: /, 'a break that changes nothing in the file is a failure, never a pass');
  assert.match(CHECK, /no marker is in what it printed/, 'it holds that no access code is printed');
  assert.match(CHECK, /a second run changes no sign-in and no record/, 'and that a second run changes nothing');
  assert.match(CHECK, /the undo puts every staff ID back as it was/, 'and that the undo restores the book');
  assert.match(CHECK, /two builds of the scratch database read the same after the file/, 'a break is judged by what it does, never by a time stamp');
});

/* THE GUARD (handbook Part 244): a typed staff ID that another sign-in under another name carries is never left on both. From 20 to 28 Dec the sign-in
   REFUSED it; since Part 341 it TAKES IT OFF the other name's sign-in and writes it on the one that types it (the owner, 28 Dec 2026: a correct code with a
   staff ID HR holds is never refused). It counts "another person's sign-in" the way RUN-ME-121 counts a doubled staff ID, so that what the file cleans up
   is exactly what the guard stops making. */
// the old reading, "does another person's sign-in carry it", over the one read the guard makes now (handbook Part 314)
const staffIdOnAnotherName = async (db, id, mine) => { const o = await othersHolding(db, id, mine); return o === null ? null : o.length > 0; };

test('the guard counts another person\'s sign-in the way RUN-ME-121 does, case by case', async () => {
  const GUARD = rd('api/_lib/staff-id-link.js');
  // the two readings of a name, written once in each language: trimmed, in capitals, runs of blanks as one
  assert.match(GUARD, /const nameKey = s => String\(s == null \? '' : s\)\.trim\(\)\.toUpperCase\(\)\.replace\(\/\\s\+\/g, ' '\);/, 'the guard reads a name by its letters');
  assert.match(SQL, /regexp_replace\(upper\(btrim\(a\.name\)\), '\\s\+', ' ', 'g'\) as nkey/, 'and so does the file');
  assert.match(GUARD, /import \{ isLostRole \} from '\.\/lost-phone\.js';/, 'a lost phone is told by lost-phone.js\'s own word, as the file tells it by LOST_ROLE');
  // the cases of the kept check, one for each way a second sign-in can carry a staff ID, asked of the guard on a made-up book
  const book = rows => { const db = fakeDb({ access_codes: [{ code: 'MINE', name: 'ASHA JUMA', role: 'GMO', staff_id: null }, ...rows.map((r, i) => ({ code: 'X' + i, teams: [], tabs: [], staff_id: 'AA/1/2026', ...r }))] }); return db; };
  const asked = async rows => staffIdOnAnotherName(book(rows), 'AA/1/2026', { code: 'MINE', name: 'ASHA JUMA' });
  const CASES = [
    ['nobody carries it', [], false],
    ['another name carries it', [{ name: 'BETA LEADER', role: 'MANAGER' }], true],
    ['the same name, another role: one person with two codes', [{ name: 'ASHA JUMA', role: 'LEGAL' }], false],
    ['the same name typed in small letters with runs of blanks', [{ name: '  asha   juma ', role: 'LEGAL' }], false],
    ['a name that only begins like it is another name', [{ name: 'ASHA JUMAA', role: 'MANAGER' }], true],
    ['a lost phone\'s sign-in is not counted', [{ name: 'BETA LEADER', role: LOST_ROLE }], false],
    ['a lost phone\'s sign-in in small letters is not counted either', [{ name: 'BETA LEADER', role: ' simu imepotea ' }], false],
    ['a sign-in with no name is not counted', [{ name: '   ', role: 'MANAGER' }], false],
    ['one other name among the same person\'s codes is enough', [{ name: 'ASHA JUMA', role: 'LEGAL' }, { name: 'BETA LEADER', role: 'MANAGER' }], true],
  ];
  for (const [what, rows, want] of CASES) assert.equal(await asked(rows), want, what);
  assert.equal(await staffIdOnAnotherName(fakeDb({ access_codes: [{ code: 'MINE', name: 'ASHA JUMA', role: 'GMO', staff_id: 'AA/1/2026' }] }), 'AA/1/2026', { code: 'MINE', name: 'ASHA JUMA' }), false, 'a staff ID this sign-in\'s own row carries is its own');
  // a read that cannot be answered is "not known", never a refusal: a book that has not run db/RUN-ME-114 has no staff_id column to take
  const noColumn = fakeDb({ access_codes: [{ code: 'MINE', name: 'ASHA JUMA', role: 'GMO' }] }, { missingColumns: { access_codes: ['staff_id'] } });
  assert.equal(await staffIdOnAnotherName(noColumn, 'AA/1/2026', { code: 'MINE', name: 'ASHA JUMA' }), null, 'not known');
  assert.equal(await staffIdOnAnotherName({ from() { throw new Error('down'); } }, 'AA/1/2026', { code: 'MINE', name: 'ASHA JUMA' }), null, 'and a thrown fault is not known either');
});

test('the guard is written in the two places a typed staff ID is written, once: the link is written only after the other name\'s sign-in is cleared, and nobody is refused', () => {
  const call = rd('api/_lib/call-core.js'), portal = rd('api/_lib/portal-core.js');
  assert.match(call, /const claim = await staffIdClaim\(db, leaderStaffRow, \{ code, name: u\.name, role: u\.role \}\);\n(?:\s*\/\/.*\n){0,4}\s+if \(!claim \|\| !claim\.take \|\| await takeStaffId\(db, leaderStaffRow\.id, claim\.take, u\.name\)\) await db\.from\('access_codes'\)\.update\(\{ staff_id: leaderStaffRow\.id \}\)\.eq\('code', code\);/,
    'the phone: asked just before the one write of the link; the write waits for the take, and nothing is thrown');
  assert.match(portal, /await staffIdClaim\(db, staffRow, \{ code: user\.code, name: user\.name, role: user\.role \}\);\n\s+if \(claim && claim\.take && !\(await takeStaffId\(db, staffRow\.id, claim\.take, user\.name\)\)\) \{\n.*\n\s+\}\n\s+const \{ error: e2 \} = await db\.from\('access_codes'\)\.update\(\{ staff_id: staffRow\.id \}\)\.eq\('code', user\.code\);/,
    'the card: asked just before its one write; only a move that could not be written stops the save');
  assert.equal((call.match(/staffIdClaim\(/g) || []).length, 1, 'one use on the call door');
  assert.equal((portal.match(/staffIdClaim\(/g) || []).length, 1, 'one use on the portal door');
  // the rule answers "link it" or "link it after taking it off these", and never "refuse": the six sentences of the two refusals are gone from the module and
  // from both doors (handbook Part 341)
  const RULE = rd('api/_lib/staff-id-link.js');
  assert.match(RULE, /export async function staffIdClaim\(db, hr, mine\) \{\n  const others = await othersHolding\(db, hr\.id, mine\);\n  if \(others === null\) return null;\n  return others\.length \? \{ ok: true, take: others \} : \{ ok: true \};\n\}/, 'the whole rule');
  for (const gone of ['STAFF_ID_TAKEN_PHONE', 'STAFF_ID_TAKEN_PORTAL', 'CALL_ID_TAKEN', 'STAFF_ID_NAME_PHONE', 'STAFF_ID_NAME_PORTAL', 'CALL_ID_NAME']) {
    assert.equal(LINK[gone], undefined, gone + ' is not exported');
    for (const [what, src] of [['the call door', call], ['the portal door', portal]]) assert.ok(!src.includes(gone), what + ' names no ' + gone);
  }
  for (const [what, src] of [['the rule', RULE.replace(/\/\*[\s\S]*?\*\//g, '')], ['the call door', call.replace(/\/\*[\s\S]*?\*\//g, '')], ['the portal door', portal.replace(/\/\*[\s\S]*?\*\//g, '')]]) {
    assert.doesNotMatch(src, /imeunganishwa na msimbo wa mtu mwingine|already linked to another person's sign-in|ni ya jina lingine kwenye orodha|under another name in the staff registry/, what + ' says neither refusal to anybody');
  }
  assert.ok(!/ok: false/.test(RULE), 'the rule has no answer that refuses');
  // nothing on the upload's request path: neither the upload function nor what it imports reads it by name
  assert.doesNotMatch(rd('api/upload.js'), /staff-id-link/, 'the upload names nothing of it');
});
