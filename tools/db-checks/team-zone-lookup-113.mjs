/* THE OWNER'S READ-ONLY LOOKUP OF NINE TEAM-NAME READINGS -- db/RUN-ME-113 (docs/HANDOFF.md, Staff registry, 15 Dec 2026).

     "Please list me all staff you didn't add since 10th dec" and "why are you not adding staff with teams yet
      all teams in the db have zones already" -- the owner, 15 Dec 2026

   Eight new-hire forms against TEAM MASWA, TEAM BARIADI, TEAM SHINYANGA and TEAM MASUMBWE came back NOT ADDED;
   three more against TEAM MULEBA were about to be filed; and four from 14 Dec (TEAM BUNDA, TEAM TEMEKE, TEAM
   KIHONDA B, NYAMAGANA B) never had an answer (db/RUN-ME-108). This is the SAME engine as RUN-ME-108, copied
   not rewritten, with one column added -- the GMO name on the exact team, if any -- so that a team which has
   neither its own ZONE cell nor a usable GMO is told apart, in the answer itself, from a team that is simply
   not on the Teams & Staff sheet at all under this spelling. The two read as exactly the same failure from the
   outside ("no zone could be found"), and the owner's own belief that every team already carries a zone is only
   consistent with the SECOND of those two causes: a team genuinely missing from the sheet, not an unfilled cell.

   It passes here only when:
     1. THE BOOK IS THE REAL ONE: the whole of db/schema.sql plus the real zone migration
        (db/migrations/2026-08-09-team-contacts.sql) in a scratch database.
     2. ITS ANSWER IS THE ONE WORKED OUT BY HAND for a book with: a team that resolves via its own zone cell
        directly; a team that resolves via its GMO's shared zone; a team that EXISTS but has neither a zone nor
        a GMO at all; a team whose GMO is split across two zones (so neither its own candidate nor its sibling
        gets one); and four candidates that are not on the sheet under any spelling at all.
     3. IT CHANGES NOTHING: the teams table has the same checksum afterwards.
     4. IT IS READ ONLY: the query selects from the tables and inserts nowhere.
     5. EVERY ONE of the deliberate breaks below changes the answer.

       PGHOST=/var/run/postgresql PGPORT=5432 PGUSER=postgres node tools/db-checks/team-zone-lookup-113.mjs

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did what it says. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const FILE = rd('db/RUN-ME-113-team-zone-lookup-read-only.sql');
const DB = 'hope_team_zone_lookup_113_check';
const sh = (sql, db) => execFileSync('psql', ['-X', '-q', '-At', '-F', '\x1f', '-v', 'ON_ERROR_STOP=1', '-d', db, '-f', '-'],
  { input: sql, env: process.env, encoding: 'utf8', maxBuffer: 1 << 24, stdio: ['pipe', 'pipe', 'pipe'] });
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); };

/* THE BOOK. Every team and every GMO is made up: none of the five real place names (Maswa, Bariadi, Shinyanga,
   Masumbwe, Muleba) are given a real-shaped team here on purpose -- this proves the ENGINE, not the live answer,
   which only the owner's own run on the real book can give. TEAM MASWA's own GMO is spelt in two different cases
   across its two rows (a real cell could be typed either way), so the GMO fold is genuinely exercised; TEAM
   MASUMBWE SIBLING has six near-miss cousins, past the cap of five, so the cap is genuinely exercised too. */
const FIXTURE = `
insert into teams (team, gmo, zone) values
 ('TEAM MASWA', 'Test Gmo One', null),
 ('TEAM MASWA SIBLING', 'TEST GMO ONE', 'LAKE'),
 ('TEAM BARIADI', null, null),
 ('TEAM MASUMBWE', 'SPLIT GMO', null),
 ('TEAM MASUMBWE SIBLING A', 'SPLIT GMO', 'NORTH'),
 ('TEAM MASUMBWE SIBLING B', 'SPLIT GMO', 'SOUTH'),
 ('TEAM MASUMBWE SIBLING C', 'SPLIT GMO', 'SOUTH'),
 ('TEAM MASUMBWE SIBLING D', 'SPLIT GMO', 'SOUTH'),
 ('TEAM MASUMBWE SIBLING E', 'SPLIT GMO', 'SOUTH'),
 ('TEAM MASUMBWE SIBLING F', 'SPLIT GMO', 'SOUTH'),
 ('TEAM MASUMBWE SIBLING G', 'SPLIT GMO', 'SOUTH'),
 ('TEAM MULEBA', 'MULEBA GMO', 'KAGERA');
`;

const SUMS = `select md5(string_agg(t::text, '|' order by t::text)) from teams t;`;

sh(`drop database if exists ${DB};`, 'postgres');
sh(`create database ${DB};`, 'postgres');
sh(rd('db/schema.sql'), DB);
sh(rd('db/migrations/2026-08-09-team-contacts.sql'), DB);
sh(FIXTURE, DB);
const before = sh(SUMS, DB).trim();

check(/^\s*begin read only;/m.test(FILE) && /^\s*commit;\s*$/m.test(FILE), 'the file is one read only transaction, begin read only ... commit');
check(!/\binsert\s+into\b|\bupdate\s+\w|\bdelete\s+from\b/i.test(FILE), 'the file has no insert, update or delete of its own');

const out = sh(FILE, DB).trim().split('\n').filter(Boolean);
const byTyped = Object.fromEntries(out.map(l => { const c = l.split('\x1f'); return [c[0], c]; }));
// columns: [0] typed [1] typed_key [2] exact_team [3] exact_gmo [4] exact_zone [5] exact_how [6] exact_spread [7] near_misses

check(byTyped['TEAM MASWA'][2] === 'TEAM MASWA' && byTyped['TEAM MASWA'][4] === 'LAKE' && byTyped['TEAM MASWA'][5] === 'gmo',
  'TEAM MASWA resolves via its GMO shared zone');
check(byTyped['TEAM MULEBA'][2] === 'TEAM MULEBA' && byTyped['TEAM MULEBA'][4] === 'KAGERA' && byTyped['TEAM MULEBA'][5] === 'team',
  'TEAM MULEBA resolves via its own zone cell');
check(byTyped['TEAM BARIADI'][2] === 'TEAM BARIADI' && byTyped['TEAM BARIADI'][3] === '' && byTyped['TEAM BARIADI'][4] === '',
  'TEAM BARIADI exists on the sheet but has neither a zone nor a GMO -- told apart from not existing at all');
check(byTyped['TEAM MASUMBWE'][2] === 'TEAM MASUMBWE' && byTyped['TEAM MASUMBWE'][3] === 'SPLIT GMO' && byTyped['TEAM MASUMBWE'][4] === '',
  'TEAM MASUMBWE exists, names a GMO, but that GMO is split across two zones so neither is taken');
check(byTyped['TEAM MASUMBWE'][6].includes('NORTH') && byTyped['TEAM MASUMBWE'][6].includes('SOUTH'),
  'TEAM MASUMBWE own spread names both zones its GMO is split across');
check(byTyped['TEAM MASUMBWE'][7].split(' | ').length === 5,
  'TEAM MASUMBWE has seven near-miss siblings but the list is capped at five: ' + byTyped['TEAM MASUMBWE'][7]);
check(byTyped['TEAM MASWA'][5] === 'gmo',
  'TEAM MASWA still resolves via its GMO even though the two rows spell the GMO in different cases');
check(byTyped['TEAM SHINYANGA'][2] === '', 'TEAM SHINYANGA is not on the sheet under this spelling at all, in this fixture');
check(byTyped['TEAM BUNDA'][2] === '' && byTyped['TEAM TEMEKE'][2] === '' && byTyped['TEAM KIHONDA B'][2] === '' && byTyped['NYAMAGANA B'][2] === '',
  'the four still-outstanding 14 Dec candidates are read the same way, none fabricated by this fixture');
check(sh(SUMS, DB).trim() === before, 'the teams table is unchanged afterwards');

/* THE DELIBERATE BREAKS. Each must change the answer. */
const BREAKS = [
  ['the tkey keeps spaces, so an exact match never fires', s => s.replace("regexp_replace(upper(t.team), '[^A-Z0-9]', '', 'g') as tkey", "upper(t.team) as tkey")],
  ['the exact_gmo column is dropped from the select', s => s.replace('e.gmo as exact_gmo, ', '')],
  ['the near-miss cap of 5 is dropped, so it is unbounded', s => s.split('limit 5').join('limit 1000000')],
  ["a GMO's own name case is not folded, so a mixed-case GMO cell never groups", s => s.split('upper(regexp_replace(c.g,').join('(regexp_replace(c.g,')],
  ['a dash in a cell is read as a real name, not as nobody', s => s.replace(/sp\.nobody/g, "'^$'")],
  ['a write is added to the file', s => s.replace(/commit;/, "update teams set team = team where team = 'TEAM MULEBA';\ncommit;")],
];
for (const [what, cutFn] of BREAKS) {
  const broken = cutFn(FILE);
  if (broken === FILE) { failed++; console.log('FAIL  break could not be built: ' + what); continue; }
  let caught = false;
  try {
    const got = sh(broken, DB).trim().split('\n').filter(Boolean);
    const byT = Object.fromEntries(got.map(l => { const c = l.split('\x1f'); return [c[0], c]; }));
    caught = JSON.stringify(byT) !== JSON.stringify(byTyped);
    if (!caught && sh(SUMS, DB).trim() !== before) caught = true;
  } catch (e) { caught = true; }
  check(caught, 'break caught: ' + what);
}

sh(`drop database if exists ${DB};`, 'postgres');
console.log(failed ? `\n${failed} FAILED` : '\nall checks passed');
process.exit(failed ? 1 : 0);
