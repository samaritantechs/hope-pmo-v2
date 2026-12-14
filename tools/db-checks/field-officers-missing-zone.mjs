/* THE OWNER'S WHATSAPP BULLET LIST OF FIELD OFFICERS MISSING A ZONE -- db/RUN-ME-111
   (docs/HANDOFF.md, 14 Dec 2026).

     "the important one so that gmo gives them IDs is zone so any staff with missing zones
     for field officers?" -- the owner, 14 Dec 2026, asked the message right after this same
     day's team-mismatch login fix was confirmed live.

   Since the same fix, an officer whose team resolves a zone (its own cell, or the one zone
   every one of its GMO's other zoned teams shares -- api/_lib/zone.js teamsZoned, "a team's
   zone is its GMO's") heals on their own next sign-in: nothing to ask. This file is handed to
   the owner to run on the live book and says, per row, which of the three states each blank-
   zone Field Officer is actually in, so only the genuinely stuck rows go into the WhatsApp
   message, never the ones that are about to fix themselves.

   It passes here only when:
     1. THE BOOK IS THE REAL ONE: the whole of db/schema.sql plus the real zone migration
        (db/migrations/2026-08-09-team-contacts.sql) in a scratch database.
     2. ITS ANSWER IS THE ONE WORKED OUT BY HAND for a book with: a team zoned on its own cell;
        a team with no own zone whose GMO's only other zoned team supplies one; a team under a
        GMO split across two zones (never a guess); a Field Officer with NO team word on the
        role at all; an officer already correct in both team and zone (must not appear); an
        Inactive officer (must not appear); and a Manager whose role is not Field Officer at
        all (must not appear, even sharing a team with a real gap).
     3. IT CHANGES NOTHING: staff_registry and teams keep the same checksum afterwards.
     4. IT IS READ ONLY: the query selects from the tables and writes nowhere.
     5. EVERY ONE of the deliberate breaks below changes the answer.

       PGHOST=/var/run/postgresql PGPORT=5432 PGUSER=postgres node tools/db-checks/field-officers-missing-zone.mjs

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did what it says. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const FILE = rd('db/RUN-ME-111-field-officers-missing-zone-read-only.sql');
const DB = 'hope_fo_missing_zone_check';
const sh = (sql, db) => execFileSync('psql', ['-X', '-q', '-At', '-F', '\x1f', '-v', 'ON_ERROR_STOP=1', '-d', db, '-f', '-'],
  { input: sql, env: process.env, encoding: 'utf8', maxBuffer: 1 << 24, stdio: ['pipe', 'pipe', 'pipe'] });
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); };

const FIXTURE = `
insert into teams (team, gmo, zone) values
 ('ZONED TEAM', 'GMO ONE', 'KNOWN ZONE'),
 ('FALLBACK TEAM A', 'GMO TWO', 'FALLBACK ZONE'),
 ('FALLBACK TEAM B', 'GMO TWO', null),
 ('SPLIT GMO TEAM A', 'GMO THREE', 'ZONE X'),
 ('SPLIT GMO TEAM B', 'GMO THREE', 'ZONE Y'),
 ('SPLIT GMO TEAM C', 'GMO THREE', null);
insert into staff_registry (id, name, role, status, zone) values
 ('FO001/2026', 'OFFICER ON ZONED TEAM', 'Field Officer - ZONED TEAM', 'Active', null),
 ('FO002/2026', 'OFFICER ON FALLBACK TEAM', 'Field Officer - FALLBACK TEAM B', 'Active', ''),
 ('FO003/2026', 'OFFICER ON SPLIT GMO TEAM', 'Field Officer - SPLIT GMO TEAM C', 'Active', 'N/A'),
 ('FO004/2026', 'BARE OFFICER NO TEAM', 'Field Officer', 'Active', null),
 ('FO005/2026', 'ALREADY RIGHT OFFICER', 'Field Officer - ZONED TEAM', 'Active', 'KNOWN ZONE'),
 ('FO006/2026', 'INACTIVE OFFICER IGNORED', 'Field Officer - FALLBACK TEAM B', 'Inactive', null),
 ('MGR001/2026', 'A MANAGER NOT A FIELD OFFICER', 'Manager - ZONED TEAM', 'Active', null);
`;

const SUMS = `select md5((select string_agg(t::text, '|' order by t::text) from teams t) || '|' ||
  (select string_agg(s::text, '|' order by s::text) from staff_registry s));`;

sh(`drop database if exists ${DB};`, 'postgres');
sh(`create database ${DB};`, 'postgres');
sh(rd('db/schema.sql'), DB);
sh(rd('db/migrations/2026-08-09-team-contacts.sql'), DB);
sh(FIXTURE, DB);
const before = sh(SUMS, DB).trim();

check(/^\s*begin read only;/m.test(FILE) && /^\s*commit;\s*$/m.test(FILE), 'the file is one read only transaction, begin read only ... commit');
check(!/\binsert\s+into\b|\bupdate\s+\w|\bdelete\s+from\b/i.test(FILE), 'the file has no insert, update or delete of its own');

const out = sh(FILE, DB).trim().split('\n').filter(Boolean);
const byName = Object.fromEntries(out.map(l => { const c = l.split('\x1f'); return [c[0], c]; }));
// columns: 0 name, 1 team, 2 team_would_resolve_to, 3 what_it_needs, 4 still_stuck

check(Object.keys(byName).length === 4, 'exactly the four genuinely blank, Active Field Officer rows -- not the already-right one, not the inactive one, not the manager');
check(byName['BARE OFFICER NO TEAM'] && byName['BARE OFFICER NO TEAM'][1] === '(no team on file)' && byName['BARE OFFICER NO TEAM'][4] === 't',
  'a Field Officer with no team word at all is NO TEAM ON FILE, stuck');
check(byName['OFFICER ON SPLIT GMO TEAM'] && byName['OFFICER ON SPLIT GMO TEAM'][2] === '' && byName['OFFICER ON SPLIT GMO TEAM'][4] === 't',
  "a team under a GMO split across two zones resolves nothing -- the rule never chooses -- and is genuinely stuck");
check(byName['OFFICER ON FALLBACK TEAM'] && byName['OFFICER ON FALLBACK TEAM'][2] === 'FALLBACK ZONE' && byName['OFFICER ON FALLBACK TEAM'][4] === 'f',
  "a team with no own zone, whose GMO's only other zoned team supplies one, reads as will-self-heal, not stuck");
check(byName['OFFICER ON ZONED TEAM'] && byName['OFFICER ON ZONED TEAM'][2] === 'KNOWN ZONE' && byName['OFFICER ON ZONED TEAM'][4] === 'f',
  'a team zoned on its own cell reads as will-self-heal too');
check(!byName['ALREADY RIGHT OFFICER'], 'an officer already correct in both team and zone never appears');
check(!byName['INACTIVE OFFICER IGNORED'], 'an Inactive officer never appears, blank zone or not');
check(!byName['A MANAGER NOT A FIELD OFFICER'], 'a role whose first word is not Field Officer never appears, even sharing a team with a real gap');
check(sh(SUMS, DB).trim() === before, 'both tables are unchanged afterwards');

/* THE DELIBERATE BREAKS. Each must change the answer. */
const BREAKS = [
  ['the Field Officer role-word test is dropped, so a Manager leaks in', s => s.replace(
    "upper(trim(split_part(s.role, ' - ', 1))) = 'FIELD OFFICER' and upper(coalesce(s.status, '')) = 'ACTIVE'",
    "upper(coalesce(s.status, '')) = 'ACTIVE'")],
  ['the Active-only test is dropped, so an Inactive officer leaks in', s => s.replace(
    "upper(trim(split_part(s.role, ' - ', 1))) = 'FIELD OFFICER' and upper(coalesce(s.status, '')) = 'ACTIVE'",
    "upper(trim(split_part(s.role, ' - ', 1))) = 'FIELD OFFICER'")],
  ["the nobody pattern is not asked, so a stored 'N/A' zone is read as a real one and the row is lost", s =>
    s.replace("coalesce(f.registry_zone, '') = '' or f.registry_zone ~* sp.nobody", "coalesce(f.registry_zone, '') = ''")],
  ['an already-filled zone is treated as blank too, so an already-right officer leaks in', s =>
    s.replace("coalesce(f.registry_zone, '') = '' or f.registry_zone ~* sp.nobody", "true")],
  ["the GMO fallback is dropped (own zone only), so a fallback-resolvable team reads STUCK", s =>
    s.replace('coalesce(m.own, gz.zone) as zone', 'm.own as zone')],
  ['a write is added to the file', s => s.replace(/commit;/, "update teams set team = team where team = 'ZONED TEAM';\ncommit;")],
];
for (const [what, cut] of BREAKS) {
  const broken = cut(FILE);
  if (broken === FILE) { failed++; console.log('FAIL  break could not be built: ' + what); continue; }
  let caught = false;
  try {
    const got = sh(broken, DB).trim().split('\n').filter(Boolean);
    const byN = Object.fromEntries(got.map(l => { const c = l.split('\x1f'); return [c[0], c]; }));
    caught = JSON.stringify(byN) !== JSON.stringify(byName);
    if (!caught && sh(SUMS, DB).trim() !== before) caught = true;
  } catch (e) { caught = true; }
  check(caught, 'break caught: ' + what);
}

sh(`drop database if exists ${DB};`, 'postgres');
console.log(failed ? `\n${failed} FAILED` : '\nall checks passed');
process.exit(failed ? 1 : 0);
