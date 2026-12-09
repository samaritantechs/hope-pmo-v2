/* THE OWNER'S READ-ONLY COUNTS ABOUT ACCESS CODES -- db/RUN-ME-101 (docs/HANDOFF.md Part 207).

     "Always Use sql for anything you can't directly reach" -- the owner, 2 Dec 2026

   The file is handed to the owner to run on the live book. It passes here only when:
     1. THE BOOK IS THE REAL ONE: the whole of db/schema.sql in a scratch database.
     2. ITS ANSWER IS THE ONE WORKED OUT BY HAND for a book of awkward codes: a role spelt in another case and with blanks, a name that is
        empty and one that is blanks only, the Audit tab on the code itself and through the role, a holder of Settings (an admin by the
        system's rule), two view-only spellings, a lost phone's code, and two rows of the roles table that differ only in their capitals.
     3. IT AGREES WITH THE SIGN-IN'S OWN RULE: for every code of the book, "can open the Audit log without being an admin" is worked out
        again with resolveTabs and pickRoleTabs from api/_lib/auth.js, and the count is the file's line 4.
     4. IT CHANGES NOTHING: the two tables have the same checksum afterwards.
     5. IT IS A READ-ONLY TRANSACTION: a write added to the file is refused.
     6. EVERY ONE of the deliberate breaks below changes the answer, or is refused.

       PGHOST=/var/run/postgresql PGPORT=5440 PGUSER=postgres node tools/db-checks/access-codes-four-counts-read-only.mjs

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did what it says. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const FILE = rd('db/RUN-ME-101-access-codes-four-counts-read-only.sql');
const DB = 'hope_codes_counts_check';
const sh = (sql, db) => execFileSync('psql', ['-X', '-q', '-At', '-F', ' | ', '-v', 'ON_ERROR_STOP=1', '-d', db, '-f', '-'],
  { input: sql, env: process.env, encoding: 'utf8', maxBuffer: 1 << 24, stdio: ['pipe', 'pipe', 'pipe'] });
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); };

/* THE BOOK. Every row is made up. */
const ROLES = [['GMO', ['dashboard', 'advappr']], ['Audit Committee', ['audit', 'dashboard']], ['AUDIT COMMITTEE ', ['dashboard']], ['PMO DATA', ['settings', 'audit']],
  ['MANAGER', ['dashboard']], ['AUDITOR', []]];
const CODES = [
  ['A1', 'THE ADMIN', 'ADMIN', []],
  ['A2', 'SECOND ADMIN', ' admin ', null],
  ['G1', 'G ONE', 'GMO', []],
  ['G2', '', 'gmo', null],                                 // no name
  ['G3', '   ', 'GMO', ['audit']],                         // blanks only: no name; the Audit tab on the code itself
  ['C1', 'COMMITTEE ONE', 'AUDIT COMMITTEE', []],          // the Audit tab through the role, spelt in another case (two roles rows differ only in capitals: both are read)
  ['C2', 'COMMITTEE TWO', 'Audit Committee', ['dashboard']],
  ['P1', 'PMO DATA', 'PMO DATA', []],                      // the Audit tab AND Settings: an admin by the system's rule
  ['V1', 'AUD ONE', 'AUDITOR', []],                        // view-only
  ['V2', 'AUD TWO', 'read only', ['audit']],               // view-only, another spelling
  ['L1', 'LOST (SIMU IMEPOTEA)', 'SIMU IMEPOTEA', ['audit']],   // a lost phone's code opens nothing
  ['M1', 'MGR ONE', 'MANAGER', ['audit', 'settings']],     // Settings on the code itself
  ['M2', 'MGR TWO', 'MANAGER', ['Audit']],                 // a tab spelt with a capital is not the tab (the sign-in compares it as typed)
];
const q = s => "'" + String(s).replace(/'/g, "''") + "'";
const arr = a => (a == null ? 'null' : "'{" + a.map(x => '"' + x + '"').join(',') + "}'");
const FIXTURE = 'insert into roles (role, tabs) values ' + ROLES.map(([r, t]) => '(' + q(r) + ', ' + arr(t) + ')').join(', ') + ';\n'
  + 'insert into access_codes (code, name, role, teams, tabs) values ' + CODES.map(([c, n, r, t]) => '(' + q(c) + ', ' + q(n) + ', ' + q(r) + ', null, ' + arr(t) + ')').join(', ') + ';\n';

/* THE ANSWER, WORKED OUT BY HAND: 13 codes; G2 and G3 have no name; V1 and V2 are view-only; G3, C1 and C2 can open the Audit log and are not admins
   (P1 and M1 hold Settings; V2 is view-only; L1 is a lost phone; M2's tab is spelt another way). */
const EXPECTED = ['1 | access codes in the book | 13', '2 | access codes with NO name | 2', '3 | view-only codes (role AUDITOR, READONLY, READ ONLY or READ-ONLY) | 2',
  '4 | codes that can open the Audit log and are neither an admin nor view-only (the Audit tab, without Settings) | 3'];
const SUMS = `select (select md5(string_agg(t::text, '|' order by t::text)) from access_codes t) || ' ' || (select md5(string_agg(t::text, '|' order by t::text)) from roles t);`;

check(/^begin read only;/m.test(FILE) && /^commit;/m.test(FILE), 'the file is one read only transaction, begin read only ... commit');
sh(`drop database if exists ${DB};`, 'postgres');
sh(`create database ${DB};`, 'postgres');
sh(rd('db/schema.sql'), DB);
sh(FIXTURE, DB);
const before = sh(SUMS, DB).trim();
const out = sh(FILE, DB).trim().split('\n').filter(Boolean);
const same = (a, b) => a.length === b.length && a.every((l, i) => l === b[i]);
check(same(out, EXPECTED), 'the answer is the one worked out by hand, in order (' + EXPECTED.length + ' lines)');
if (!same(out, EXPECTED)) console.log('      expected:\n' + EXPECTED.join('\n') + '\n      got:\n' + out.join('\n'));
check(sh(SUMS, DB).trim() === before, 'the book is unchanged afterwards (checksums of the two tables)');

/* THE SIGN-IN'S OWN RULE, asked of every code of the book: its tabs by resolveTabs and pickRoleTabs; an admin is whoever holds Settings. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { resolveTabs, pickRoleTabs, isReadOnly } = await import(ROOT + '/api/_lib/auth.js');
const roleRows = ROLES.map(([role, tabs]) => ({ role, tabs }));
const KR = v => String(v == null ? '' : v).trim().toUpperCase();
// Two rows that differ only in capitals: the sign-in takes the first the database hands it, which no order fixes. The file takes the tabs of both (the widest
// reading: who COULD open the log). For a role with ONE row the two are the same, and that is asserted for each such code below.
const widest = role => roleRows.filter(r => KR(r.role) === KR(role)).flatMap(r => r.tabs || []);
let n4 = 0, n3 = 0, single = 0;
for (const [code, name, role, tabs] of CODES) {
  const user = { code, name, role, tabs: tabs || [] };
  const all = resolveTabs(user, widest(role));
  if (roleRows.filter(r => KR(r.role) === KR(role)).length <= 1) {
    single++;
    const own = resolveTabs(user, pickRoleTabs(roleRows, role));
    if (JSON.stringify([...own].sort()) !== JSON.stringify([...all].sort())) { failed++; console.log('FAIL  the widest reading differs from the sign-in\'s for a role with one row: ' + code); }
  }
  if (isReadOnly(user)) { n3++; continue; }
  if (String(role).trim().toUpperCase() === 'ADMIN') continue;
  if (all.includes('audit') && !all.includes('settings')) n4++;
}
check(String(n3) === out[2].split(' | ')[2] && String(n4) === out[3].split(' | ')[2] && single >= 9, 'lines 3 and 4 are what the sign-in\'s own rule gives for every code of the book (' + n3 + ', ' + n4 + '; ' + single + ' codes whose role has one row)');

/* THE DELIBERATE BREAKS. Each must change the answer or be refused by the database. */
const BREAKS = [
  ['a name of blanks only counts as a name', s => s.replace("btrim(coalesce(name, '')) as nm", "coalesce(name, '') as nm")],
  ['the role is compared as typed', s => s.replace("select upper(btrim(coalesce(role, ''))) as role_key", "select coalesce(role, '') as role_key")],
  ['the role row is matched as typed', s => s.replace('where upper(btrim(r.role)) = c.role_key', 'where r.role = c.role_key')],
  ['the role\'s tabs are left out', s => s.replace("c.own_tabs || coalesce((select array_agg(x) from public.roles r, unnest(coalesce(r.tabs, '{}'::text[])) as x where upper(btrim(r.role)) = c.role_key), '{}'::text[]) as all_tabs", 'c.own_tabs as all_tabs')],
  ['the code\'s own tabs are left out', s => s.replace('c.own_tabs || coalesce((select', 'coalesce((select')],
  ['a holder of Settings is counted in line 4', s => s.replace(" and not ('settings' = any(all_tabs))", '')],
  ['a view-only code is counted in line 4', s => s.replace("where role_key not in ('ADMIN', 'SIMU IMEPOTEA', 'AUDITOR', 'READONLY', 'READ ONLY', 'READ-ONLY')", "where role_key not in ('ADMIN', 'SIMU IMEPOTEA')")],
  ['a lost phone\'s code is counted in line 4', s => s.replace("where role_key not in ('ADMIN', 'SIMU IMEPOTEA', 'AUDITOR'", "where role_key not in ('ADMIN', 'AUDITOR'")],
  ['one spelling of view-only is missed in line 3', s => s.replace("(count(*) filter (where role_key in ('AUDITOR', 'READONLY', 'READ ONLY', 'READ-ONLY')))::text", "(count(*) filter (where role_key in ('AUDITOR', 'READONLY', 'READ-ONLY')))::text")],
  ['line 2 counts the codes that HAVE a name', s => s.replace("(count(*) filter (where nm = ''))::text", "(count(*) filter (where nm <> ''))::text")],
  ['the lines are not in order', s => s.replace('order by line;', 'order by line desc;')],
  ['only one of two role rows that differ in capitals is read', s => s.replace("(select array_agg(x) from public.roles r, unnest(coalesce(r.tabs, '{}'::text[])) as x where upper(btrim(r.role)) = c.role_key)", "(select r.tabs from public.roles r where upper(btrim(r.role)) = c.role_key order by r.role limit 1)")],
  ['a write is added to the file', s => s.replace(/^commit;/m, "update access_codes set name = name where code = 'A1';\ncommit;")],
];
for (const [what, cut] of BREAKS) {
  const broken = cut(FILE);
  if (broken === FILE) { failed++; console.log('FAIL  break could not be built: ' + what); continue; }
  let caught = false;
  try {
    const got = sh(broken, DB).trim().split('\n').filter(Boolean);
    caught = !same(got, EXPECTED);
    if (!caught && sh(SUMS, DB).trim() !== before) caught = true;
  } catch (e) { caught = true; }
  check(caught, 'break caught: ' + what);
}

sh(`drop database if exists ${DB};`, 'postgres');
console.log(failed ? `\n${failed} FAILED` : '\nall checks passed');
process.exit(failed ? 1 : 0);
