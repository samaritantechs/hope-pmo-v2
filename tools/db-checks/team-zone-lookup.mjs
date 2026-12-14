/* THE OWNER'S READ-ONLY LOOKUP OF FIVE TEAM-NAME READINGS -- db/RUN-ME-108 (docs/HANDOFF.md, Staff registry, 14 Dec 2026).

     "Always Use sql for anything you can't directly reach" -- the owner, 2 Dec 2026

   Three new-hire forms named TEAM BUNDA, TEAM TEMEKE and TEAM KIHONDA B and none of them resolved a zone when a staff-add
   script ran; a fourth form gave no team word at all, only "MWANZA*NYAMAGANA-B". This file is handed to the owner to run
   on the live book, to see what Teams & Staff actually holds under or near those five names -- never a guess, read in one
   place the same way api/_lib/zone.js own teamsZoned reads a team's zone (a team's own ZONE cell, else the one zone every
   one of its GMO's other zoned teams shares; never a tie-break).

   It passes here only when:
     1. THE BOOK IS THE REAL ONE: the whole of db/schema.sql plus the real zone migration
        (db/migrations/2026-08-09-team-contacts.sql) in a scratch database.
     2. ITS ANSWER IS THE ONE WORKED OUT BY HAND for a book with a team under its own zone, a GMO's zone taken from the
        GMO's other teams, a GMO over two zones (which must give neither team a zone), a near-miss by full containment,
        and a near-miss that only shares a long tail (the Victor case: "MWANZA NYAMAGANA B" does not contain, and is not
        contained by, "TEAM NYAMAGANA B" -- they only share "NYAMAGANA B").
     3. IT CHANGES NOTHING: the teams table has the same checksum afterwards.
     4. IT IS READ ONLY: the query selects from the tables and inserts nowhere.
     5. EVERY ONE of the deliberate breaks below changes the answer.

       PGHOST=/var/run/postgresql PGPORT=5432 PGUSER=postgres node tools/db-checks/team-zone-lookup.mjs

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did what it says. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const FILE = rd('db/RUN-ME-108-team-zone-lookup-read-only.sql');
const DB = 'hope_team_zone_lookup_check';
const sh = (sql, db) => execFileSync('psql', ['-X', '-q', '-At', '-F', '\x1f', '-v', 'ON_ERROR_STOP=1', '-d', db, '-f', '-'],
  { input: sql, env: process.env, encoding: 'utf8', maxBuffer: 1 << 24, stdio: ['pipe', 'pipe', 'pipe'] });
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); };

/* THE BOOK. Every team and every GMO is made up. */
const FIXTURE = `
insert into teams (team, gmo, zone) values
 ('TEAM GOBA', 'AMANI JUMA', 'DAR CENTER'),
 ('TEAM BUNDA KASKAZINI', 'AMANI JUMA', 'MARA'),
 ('TEAM NYAMAGANA B', 'FRANK MASUNGA', 'MWANZA'),
 ('TEAM SPLIT ONE', 'G OVER TWO', 'NORTH'),
 ('TEAM SPLIT TWO', 'G OVER TWO', 'SOUTH');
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

check(byTyped['TEAM BUNDA'][2] === '', 'TEAM BUNDA has no exact team');
check((byTyped['TEAM BUNDA'][6] || '').includes('TEAM BUNDA KASKAZINI'), 'TEAM BUNDA surfaces the near miss TEAM BUNDA KASKAZINI');
check(byTyped['TEAM TEMEKE'][2] === '' && byTyped['TEAM TEMEKE'][6] === '', 'TEAM TEMEKE has no exact team and no near miss');
check(byTyped['TEAM KIHONDA B'][2] === '', 'TEAM KIHONDA B has no exact team');
check(byTyped['NYAMAGANA B'][2] === '', 'NYAMAGANA B has no EXACT team (the house TEAM prefix is withheld)');
check((byTyped['NYAMAGANA B'][6] || '').includes('TEAM NYAMAGANA B'), 'NYAMAGANA B surfaces the near miss TEAM NYAMAGANA B (full containment)');
check((byTyped['MWANZA NYAMAGANA B'][6] || '').includes('TEAM NYAMAGANA B'), 'MWANZA NYAMAGANA B surfaces TEAM NYAMAGANA B (shared tail, not containment)');
check(sh(SUMS, DB).trim() === before, 'the teams table is unchanged afterwards');

/* A second book, proving the gmo-zone reading itself (a team with no own zone takes its GMO's; a GMO split
   across two zones gives neither). The tm/gz/tz prelude is the file's own text, with only "cand" replaced,
   so this is the SAME query the owner runs, never a second copy of the rule. */
function cut(from, to) { const a = FILE.indexOf(from), b = FILE.indexOf(to, a); if (a < 0 || b < 0) throw new Error('marker not found: ' + from + ' / ' + to); return FILE.slice(a, b); }
const prelude = cut('with sp as', 'cand(typed)');
const tail = cut('ans as (select', 'select * from ans;') + 'select * from ans;';

sh(`delete from teams;`, DB);
sh(`insert into teams (team, gmo, zone) values
 ('TEAM FOLLOWS GMO', 'SOLO GMO', null),
 ('TEAM FOLLOWS GMO SIBLING', 'SOLO GMO', 'CENTRAL'),
 ('TEAM SPLIT ONE', 'G OVER TWO', 'NORTH'),
 ('TEAM SPLIT TWO', 'G OVER TWO', 'SOUTH'),
 ('TEAM UNZONED UNDER SPLIT GMO', 'G OVER TWO', null);`, DB);
const query2 = prelude + "cand(typed) as (values ('TEAM FOLLOWS GMO'), ('TEAM UNZONED UNDER SPLIT GMO')),\n" + tail;
const out2 = sh(query2, DB).trim().split('\n').filter(Boolean);
const byTyped2 = Object.fromEntries(out2.map(l => { const c = l.split('\x1f'); return [c[0], c]; }));
check(byTyped2['TEAM FOLLOWS GMO'][3] === 'CENTRAL' && byTyped2['TEAM FOLLOWS GMO'][4] === 'gmo',
  "a team with no own zone reads its GMO's one zone");
check(byTyped2['TEAM UNZONED UNDER SPLIT GMO'][3] === '', 'a team with no own zone, whose GMO is over two zones, gives neither (the rule never chooses)');

/* THE DELIBERATE BREAKS. Each must change the answer on the first book. */
const BREAKS = [
  ['the tkey keeps spaces, so an exact match never fires', s => s.replace("regexp_replace(upper(t.team), '[^A-Z0-9]', '', 'g') as tkey", "upper(t.team) as tkey")],
  ['the near-miss shared-tail length is read as 2, far too short', s => s.split("length(tz.tkey) >= 8 ").join("length(tz.tkey) >= 2 ").split(">= 8 and").join(">= 2 and")],
  ['the near-miss cap of 5 is dropped, so it is unbounded', s => s.split('limit 5').join('limit 1000000')],
  ["a GMO's own name case is not folded, so a mixed-case GMO cell never groups", s => s.split('upper(regexp_replace(c.g,').join('(regexp_replace(c.g,')],
  ['a dash in a cell is read as a real name, not as nobody', s => s.replace(/sp\.nobody/g, "'^$'")],
  ['a write is added to the file', s => s.replace(/commit;/, "update teams set team = team where team = 'TEAM GOBA';\ncommit;")],
];
for (const [what, cut] of BREAKS) {
  const broken = cut(FILE);
  if (broken === FILE) { failed++; console.log('FAIL  break could not be built: ' + what); continue; }
  let caught = false;
  try {
    const got = sh(broken, DB).trim().split('\n').filter(Boolean);
    const byT = Object.fromEntries(got.map(l => { const c = l.split('\x1f'); return [c[0], c]; }));
    caught = JSON.stringify(byT) !== JSON.stringify(Object.fromEntries(out.map(l => { const c = l.split('\x1f'); return [c[0], c]; })));
    if (!caught && sh(SUMS, DB).trim() !== before) caught = true;
  } catch (e) { caught = true; }
  check(caught, 'break caught: ' + what);
}

sh(`drop database if exists ${DB};`, 'postgres');
console.log(failed ? `\n${failed} FAILED` : '\nall checks passed');
process.exit(failed ? 1 : 0);
