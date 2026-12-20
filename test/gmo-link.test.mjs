// A GMO'S ACCESS CODE LINKED TO THE GMO'S HR RECORD, and the name a leader's phone is found by (handbook Part 242).
//
//   "the right names are from hr staff data"                                          -- the owner, 13 Dec 2026
//   "GMOs already have zones from access codes, just ask them thir missing pieces"    -- the owner, 15 Dec 2026
//
// Three SQL files for the owner and one line of the phone's sign-in:
//   db/RUN-ME-118  links each GMO code to the ONE Active HR record that fits and brings that record's zone or role into line
//                  with the code (it never chooses: tools/db-checks/gmo-link.mjs runs it on thirty-eight made-up cases);
//   db/RUN-ME-119  puts the access code's name back on a leader's phone registration (tools/db-checks/leader-reg-names.mjs);
//   db/RUN-ME-120  read-only: the leader registrations RUN-ME-119 left, one row each (the same check file, at its foot);
//   call-core.js   register(): a leader's registration keeps the access code's name, linked or not.
// A database check cannot run inside `npm test`; these pins hold what the two checks stand on, so that an edit of either file is
// seen here the same day.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { typedPasteProblems } from '../tools/paste-checks/lint.mjs';
import { LOST_ROLE } from '../api/_lib/lost-phone.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const F118 = rd('db/RUN-ME-118-link-gmo-codes-to-hr-records.sql');
const F119 = rd('db/RUN-ME-119-leader-registrations-keep-the-code-name.sql');
const noComments = sql => sql.split('\n').filter(l => !l.startsWith('--')).join('\n');
const F120 = rd('db/RUN-ME-120-leader-registrations-left-read-only.sql');
const S118 = noComments(F118), S119 = noComments(F119), S120 = noComments(F120);

test('RUN-ME-118 and RUN-ME-119 have the shape a paste must have, and say what they are', () => {
  for (const [name, text] of [['118', F118], ['119', F119]]) {
    assert.deepEqual(typedPasteProblems(text), [], 'RUN-ME-' + name + ': the typed-paste shape');
    assert.ok(text.length < 10000, 'RUN-ME-' + name + ' is under 10,000 characters: ' + text.length);
    assert.match(text, new RegExp('\\n-- END OF RUN-ME-' + name + '\\n$'), 'RUN-ME-' + name + ': the END line is the last line');
    assert.match(text, /^-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW SQL editor tab and press Run\./m, 'RUN-ME-' + name + ' says how it is run');
  }
  assert.match(F118, /^-- RUN-ME-118: links each GMO access code to the HR record of the GMO who holds it/, 'what 118 does, in its first line');
  assert.match(F118, /It prints NO access code\./, 'and that it prints no code');
  assert.match(F119, /^-- RUN-ME-119: the HOPE Calls registration of a leader carries the name on the access code of that leader again\./, 'what 119 does, in its first line');
});

test('neither file names the access code column: a code is reached by its row, its name, its role and its teams', () => {
  for (const [name, sql] of [['118', S118], ['119', S119]]) {
    assert.doesNotMatch(sql, /\b(?:access_codes|ac|c|a|o)\.code\b/i, 'RUN-ME-' + name + ': the code column is named nowhere');
    const noWords = sql.replace(/'(?:[^']|'')*'/g, "''");
    assert.doesNotMatch(noWords, /(?:^|[\s,(.])code\b(?!_)/im, 'RUN-ME-' + name + ': no column called code is read');
  }
  assert.match(S118, /select a\.ctid as rid, a\.name as code_name,/, '118 keeps the row, never the code');
  assert.match(S118, /update access_codes a set staff_id = d\.sid from d where a\.ctid = d\.rid and d\.ok_link returning 1/, 'and writes the link on that row');
  // the undo lines find a code by the name and the staff ID the log kept
  assert.match(F118, /^-- update access_codes a set staff_id = null from public\.gmo_link_log l where l\.link and a\.name = l\.code_name and a\.staff_id = l\.staff_id;$/m);
});

test('RUN-ME-118: who is linked, and what follows the code', () => {
  assert.match(S118, /from access_codes a where upper\(btrim\(a\.role\)\) like 'GMO%'\)/, 'GMO codes only');
  assert.match(S118, /case when ac\.linked is not null then ac\.linked when p\.n = 1 and count\(\*\) over \(partition by ac\.ckey\) = 1 then p\.id end as sid/,
    'a code that carries a staff ID keeps it; else the ONE record that fits, and only when no other GMO code carries the name');
  assert.match(S118, /join reg r on r\.live left join fit f on f\.rid = ac\.rid and f\.id = r\.id where case when r\.nkey = ac\.ckey then r\.is_gmo or \(coalesce\(az\.one_zone, false\) and r\.zkey = az\.zone\) else coalesce\(f\.all_fit, false\) and r\.is_gmo and coalesce\(az\.one_zone, false\) and r\.zkey = az\.zone end\)/,
    'an Active record fits by its exact name when it is a GMO record or in the zone; else only a GMO record of the zone that carries every word');
  assert.match(S118, /least\(length\(rw\.w\), length\(cw\.w\)\) >= 5 and abs\(length\(rw\.w\) - length\(cw\.w\)\) <= 1/, 'one letter apart counts only for words of five letters or more');
  assert.match(S118, /coalesce\(bool_and\(m\.ok\), false\) as all_fit/, 'every word of the name on the code has to be carried');
  assert.match(S118, /count\(\*\) > 0 and count\(t\.zone\) = count\(\*\) and count\(distinct t\.zone\) = 1 as one_zone/, 'the zone of a code is the ONE zone of all its teams, or none');
  assert.match(S118, /d2\.linked is null and d2\.sid is not null and d2\.found and d2\.claims = 1 and not d2\.elsewhere as ok_link/, 'no link when two names lead to one record, or the staff ID is on another sign-in');
  assert.match(S118, /d2\.sid is not null and d2\.found and d2\.live and d2\.claims = 1 and d2\.shares and d2\.one_zone and \(d2\.linked is not null or not d2\.elsewhere\) as ok_sync/, 'what has to hold before a record is brought into line');
  assert.match(S118, /case when d3\.ok_sync and d3\.is_gmo and d3\.zkey is distinct from d3\.czone then d3\.czone end as zone_new, case when d3\.ok_sync and not d3\.is_gmo and d3\.zkey = d3\.czone then d3\.crole end as role_new/,
    'a GMO record takes the zone; a record of the zone takes the role; a record that agrees on neither is left');
  assert.match(S118, /update staff_registry s set zone = coalesce\(d\.zone_new, s\.zone\), role = coalesce\(d\.role_new, s\.role\), updated_by = 'GMO LINK \(SQL\)'/, 'nothing but the zone or the role of a record is written, and it says who wrote it');
  // the two writes, whole: nothing of a code but the link, nothing of a record but its zone and role (never a name)
  const writes = [...S118.matchAll(/\b(update|insert into|delete from) ([a-z_.]+)( [a-z])? (set .*?|\(.*?) returning 1\)/g)].map(m => m[1] + ' ' + m[2] + ': ' + m[4].split(' from ')[0].split(' select ')[0]);
  assert.deepEqual(writes, [
    'update access_codes: set staff_id = d.sid',
    "update staff_registry: set zone = coalesce(d.zone_new, s.zone), role = coalesce(d.role_new, s.role), updated_by = 'GMO LINK (SQL)', updated_at = now()",
    'insert into public.gmo_link_log: (code_name, staff_id, link, zone_changed, zone_before, zone_after, role_changed, role_before, role_after)',
  ], 'the three writes of the file, and what each sets');
  // the zone of a team is read by the zone rule's own four lines, copied from RUN-ME-113, never rewritten
  const z113 = rd('db/RUN-ME-113-team-zone-lookup-read-only.sql').split('\n').slice(13, 17);
  assert.ok(z113[0].startsWith('with sp as (') && z113[3].startsWith('tz as ('), 'the four zone lines of RUN-ME-113 were found');
  const lines = F118.split('\n'), i = lines.findIndex(l => l.startsWith('with sp as ('));
  assert.deepEqual(lines.slice(i, i + 4), z113, 'the four zone lines are RUN-ME-113\'s own, byte for byte');
});

test('RUN-ME-118 keeps every change and carries its own way back', () => {
  assert.match(S118, /create table if not exists public\.gmo_link_log \(at timestamptz default now\(\), code_name text, staff_id text, link boolean, zone_changed boolean, zone_before text, zone_after text, role_changed boolean, role_before text, role_after text\);/);
  assert.match(S118, /alter table public\.gmo_link_log enable row level security;/, 'the log is not readable through the public API');
  assert.match(S118, /from d where d\.ok_link or d\.zone_new is not null or d\.role_new is not null returning 1\)/, 'a row is logged only for a code something was written for');
  const undo = F118.split('\n').filter(l => /^-- update /.test(l));
  assert.equal(undo.length, 3, 'three undo lines');
  assert.match(undo[1], /set zone = l\.zone_before from public\.gmo_link_log l where l\.zone_changed and s\.id = l\.staff_id and s\.zone = l\.zone_after;$/, 'the zone goes back only where it is still the one this file wrote');
  assert.match(undo[2], /set role = l\.role_before from public\.gmo_link_log l where l\.role_changed and s\.id = l\.staff_id and s\.role = l\.role_after;$/, 'and so does the role');
  // the kept check runs the file on the real schema and breaks it on purpose: every line a break cuts must still be in the file
  const check = rd('tools/db-checks/gmo-link.mjs');
  const anchors = [...check.matchAll(/rep\("((?:[^"\\]|\\.)*)",\s*"/g)].map(m => m[1].replace(/\\\\/g, '\\'));
  assert.ok(anchors.length >= 29, 'the check carries its deliberate breaks: ' + anchors.length);
  for (const a of anchors) assert.ok(F118.includes(a), 'the line a deliberate break cuts is in the file: ' + a.slice(0, 70));
});

test('RUN-ME-119 writes the code\'s name on a leader\'s registration and on the call logs synced under the registry\'s name, and on nothing else', () => {
  assert.equal((S119.match(/;/g) || []).length, 1, 'one statement');
  assert.match(S119, /from call_users u where u\.is_leader and nullif\(btrim\(coalesce\(u\.staff_id, ''\)\), ''\) is not null/, 'a leader\'s registration that carries a staff ID: never an officer\'s');
  assert.equal((S119.match(new RegExp("<> '" + LOST_ROLE + "'", 'g')) || []).length, 2, 'a lost phone, by lost-phone.js\'s own word: never its registration, never its code');
  assert.match(S119, /group by ac\.sid having count\(\*\) = 1\)/, 'only when exactly one code carries the staff ID');
  assert.match(S119, /nullif\(btrim\(coalesce\(a\.name, ''\)\), ''\) is not null/, 'a code with no name is no code to take a name from');
  assert.match(S119, /update call_users u set name = one\.code_name from lead join one on one\.sid = lead\.sid where u\.user_id = lead\.user_id and upper\(btrim\(coalesce\(u\.name, ''\)\)\) <> upper\(btrim\(one\.code_name\)\) returning u\.user_id\)/,
    'the name alone, and only where the phone\'s own test (trim, capitals) calls the two different');
  // the call logs: the leader's own registration, the window, and the registry's name of that staff ID as the witness; an officer never (lead is leaders)
  assert.match(S119, /logs as \(update call_logs l set officer = one\.code_name from lead join one on one\.sid = lead\.sid join hr on hr\.sid = lead\.sid where l\.user_id = lead\.user_id and l\.call_date >= date '2026-12-15' and upper\(btrim\(coalesce\(l\.officer, ''\)\)\) = hr\.hr_key and hr\.hr_key <> upper\(btrim\(one\.code_name\)\) returning 1\)/,
    'a call log: the same registrations, from 15 Dec 2026, carrying exactly the registry name of that staff ID, and only when the code name is another');
  assert.match(S119, /hr as \(select upper\(btrim\(s\.id\)\) as sid, upper\(btrim\(s\.name\)\) as hr_key from staff_registry s where nullif\(btrim\(coalesce\(s\.name, ''\)\), ''\) is not null\)/, 'the registry is only read, and a blank name is no witness');
  const writes119 = [...S119.matchAll(/\bupdate ([a-z_]+) [a-z] set ([a-z_]+) = /g)].map(m => m[1] + '.' + m[2]);
  assert.deepEqual(writes119, ['call_users.name', 'call_logs.officer'], 'the two writes of the file: a name on a registration, a name on a call log');
  assert.doesNotMatch(S119, /\b(insert|delete|alter|create|drop|truncate|grant)\b/i, 'it adds and removes nothing');
  assert.match(S119, /as leader_registrations_with_a_staff_id, .* as names_put_back, .* as left_no_single_code_carries_the_staff_id, \(select count\(\*\) from logs\) as call_logs_put_under_the_code_name;/, 'four counts, and no name');
  const checkAll = rd('tools/db-checks/leader-reg-names.mjs');
  const cut120 = checkAll.indexOf('const BREAKS120 = [');
  assert.ok(cut120 > 0, 'the check carries the breaks of RUN-ME-120 apart from those of RUN-ME-119');
  const check = checkAll.slice(0, cut120);
  const anchors = [...check.matchAll(/rep\("((?:[^"\\]|\\.)*)",\s*"/g)].map(m => m[1].replace(/\\\\/g, '\\'));
  assert.ok(anchors.length >= 16, 'the check carries its deliberate breaks: ' + anchors.length);
  for (const a of anchors) assert.ok(F119.includes(a), 'the line a deliberate break cuts is in the file: ' + a.slice(0, 70));
  // the check judges a break across two builds of the scratch database, so its dump for that may hold nothing the database stamps by itself
  const judge = (check.match(/const LOGSX = `([^`]*)`/) || [])[1] || '';
  assert.ok(judge && !/synced_at|created_at|updated_at|now\(\)/.test(judge), 'the dump the breaks are judged by carries no time stamp');
  assert.ok(/sh\(LOGSX, DB\)\) !== good\.all/.test(check) && !/sh\(LOGSQ, DB\)\) !== good\.all/.test(check), 'and it is the one the breaks are judged by');
  // the call log's own writer, so that the witness is what it says: a call log carries the registration's name at the sync
  assert.match(rd('api/_lib/call-core.js'), /id, user_id: cu\.user_id, officer: cu\.name, team: cu\.team/, 'a call log is stamped with the name on the registration when it is synced');
});

test('RUN-ME-120 only reads: the leader registrations RUN-ME-119 left, each by name, and no access code', () => {
  assert.deepEqual(typedPasteProblems(F120), [], 'the typed-paste shape');
  assert.ok(F120.length < 10000, 'under 10,000 characters: ' + F120.length);
  assert.match(F120, /\n-- END OF RUN-ME-120\n$/, 'the END line is the last line');
  assert.match(F120, /^-- RUN-ME-120: read-only\. The leader registrations of HOPE Calls that RUN-ME-119 left, one row each, and what each needs\./, 'what it is, in its first line');
  assert.match(F120, /^-- It changes NOTHING and prints NO access code: a sign-in is named by its name and its role\.$/m, 'and that it changes nothing and prints no code');
  assert.match(F120, /^-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW SQL editor tab and press Run\./m, 'how it is run');
  assert.equal((S120.match(/;/g) || []).length, 1, 'one statement');
  assert.match(S120, /^with ac as \(select /, 'and it is a select');
  assert.doesNotMatch(S120, /\b(insert|update|delete|alter|create|drop|truncate|grant)\b/i, 'it writes, adds and removes nothing');
  assert.doesNotMatch(S120, /\b[a-z]+\.code\b/, 'the code column of a sign-in is never read');
  // WHO IS "LEFT" is RUN-ME-119's own definition, word for word: a named sign-in that is not a lost phone's, a staff ID on exactly one
  // of them, a leader's registration that carries a staff ID and is not a lost phone's
  for (const [pat, what] of [
    [/from access_codes a where nullif\(btrim\(coalesce\(a\.name, ''\)\), ''\) is not null and upper\(btrim\(coalesce\(a\.role, ''\)\)\) <> 'SIMU IMEPOTEA'\)/, 'a named sign-in, never a lost phone\'s'],
    [/group by ac\.sid having count\(\*\) = 1\)/, 'a staff ID on exactly one of them is settled'],
    [/from call_users u where u\.is_leader and nullif\(btrim\(coalesce\(u\.staff_id, ''\)\), ''\) is not null and upper\(btrim\(coalesce\(u\.role, ''\)\)\) <> 'SIMU IMEPOTEA'\)/, 'a leader\'s registration that carries a staff ID, never a lost phone\'s'],
  ]) { assert.match(S120, pat, 'RUN-ME-120: ' + what); }
  assert.match(S119, /nullif\(btrim\(coalesce\(a\.name, ''\)\), ''\) is not null and upper\(btrim\(coalesce\(a\.role, ''\)\)\) <> 'SIMU IMEPOTEA'\)/, 'RUN-ME-119 reads a sign-in the same way');
  assert.match(S120, /lft as \(select lead\.\* from lead left join one on one\.sid = lead\.sid where one\.sid is null\)/, 'the ones no single sign-in carries the staff ID of: what RUN-ME-119 counts as left');
  assert.equal((S120.match(new RegExp("<> '" + LOST_ROLE + "'", 'g')) || []).length, 2, 'a lost phone, by lost-phone.js\'s own word: never its registration, never its code');
  // WHETHER THE PHONE FINDS ITS SIGN-IN is the phone's own test: every access code whose name, trimmed and in capitals, is the registration's
  assert.match(S120, /\(select count\(\*\) from access_codes a where upper\(btrim\(coalesce\(a\.name, ''\)\)\) = lft\.nkey\) as n_name/, 'the sign-ins of the name on the phone: every access code, compared trimmed and in capitals');
  assert.match(S120, /upper\(btrim\(coalesce\(u\.name, ''\)\)\) as nkey/, 'the name on the registration read the same way');
  const core = rd('api/_lib/call-core.js');
  assert.match(core, /^const K = s => String\(s == null \? '' : s\)\.trim\(\)\.toUpperCase\(\);$/m, 'the phone compares names trimmed and in capitals (K)');
  assert.match(core, /const mine = \(src\.codes \|\| \[\]\)\.filter\(c => K\(c\.name\) === K\(cu\.name\)\);\n  if \(mine\.length !== 1\) return cu\.leader_teams \|\| null;/, 'and uses a sign-in\'s live teams only when exactly ONE carries the name: what the three answers of the last column say');
  assert.match(S120, /case when x\.n_name = 1 then 'the phone finds its sign-in: nothing to do' when x\.n_name = 0 then 'the phone does NOT find its sign-in: the leader signs out of HOPE Calls and signs in again' else 'more than one sign-in carries this name: the phone uses the teams kept at its last sign-in' end as what_it_means/, 'the three answers');
  assert.match(S120, /to_char\(x\.last_sync at time zone 'Africa\/Dar_es_Salaam', 'DD Mon HH24:MI'\)/, 'the last sync in East Africa time');
  // the kept check runs it after RUN-ME-119, in a READ ONLY transaction, against rows worked out by hand, and breaks it on purpose
  const checkAll = rd('tools/db-checks/leader-reg-names.mjs');
  const part = checkAll.slice(checkAll.indexOf('const BREAKS120 = ['));
  const anchors = [...part.matchAll(/rep\("((?:[^"\\]|\\.)*)",\s*"/g)].map(m => m[1].replace(/\\\\/g, '\\'));
  assert.ok(anchors.length >= 13, 'the check carries the deliberate breaks of RUN-ME-120: ' + anchors.length);
  for (const a of anchors) assert.ok(F120.includes(a), 'the line a deliberate break cuts is in RUN-ME-120: ' + a.slice(0, 70));
  assert.match(checkAll, /sh\('begin read only;\\n' \+ LOOK \+ '\\ncommit;', DB\)/, 'the check runs it inside a READ ONLY transaction');
  assert.match(checkAll, /String\(got\.length\) === left119/, 'and holds its rows to the number RUN-ME-119 counts as left');
});

test('the phone\'s sign-in keeps the access code\'s name on a leader\'s registration, linked or not', () => {
  const src = rd('api/_lib/call-core.js');
  const i = src.indexOf('const typedStaffIdKey = K(staffId)'), j = src.indexOf('// A switched-off account must not be able to walk back in through the leader door.');
  assert.ok(i > 0 && j > i, 'the leader branch of register was found');
  const body = src.slice(i, j).split('\n').filter(l => !/^\s*(\/\/|\/\*|\*)/.test(l)).join('\n');
  assert.doesNotMatch(body, /\bname\s*=\s*leaderStaffRow/, 'the registry\'s spelling is never written over the name the phone is found by');
  assert.match(body, /staffIdResolved = leaderStaffRow\.id;/, 'the staff ID the sign-in proved is what is kept');
  assert.match(src, /THE NAME ON A LEADER'S REGISTRATION STAYS THE ACCESS CODE'S \(handbook Part 242/, 'and the reason stands beside it');
  // the places that find a leader's code by the name on the registration: if one of these stops comparing names, this note is out of date
  for (const pat of [/const mine = \(src\.codes \|\| \[\]\)\.filter\(c => K\(c\.name\) === K\(cu\.name\)\);\n  if \(mine\.length !== 1\) return cu\.leader_teams \|\| null;/,
    /const mine = \(data \|\| \[\]\)\.filter\(c => K\(c\.name\) === K\(cu\.name\)\);/]) assert.match(src, pat, 'the phone still finds a leader\'s code by the name on the registration');
});
