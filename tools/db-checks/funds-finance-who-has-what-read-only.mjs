/* THE OWNER'S READ-ONLY LIST OF WHO HOLDS WHICH FUNDS AND FINANCE SERVICE -- db/RUN-ME-125 (docs/HANDOFF.md Part 259).

     "So here use sql to see who has what so that do directly channel the existing granted access into the new tabs that replace the many old
      existing ones" -- the owner, 12 Dec 2026, the tasking, item 11

   The file is handed to the owner to run on the live book. It passes here only when:
     1. THE BOOK IS THE REAL ONE: the whole of db/schema.sql in a scratch database, and the team codes migration (db/migrations/2026-07-26-team-codes.sql)
        for the one column the file reads by name and the base schema does not have.
     2. ITS ANSWER IS THE ONE WORKED OUT BY HAND, line by line, for a book of awkward people: a role spelt in another case and with blanks, two rows of
        Roles and access that differ only in their capitals, a role with no row, a blank role, a name that is empty and one that is blanks only, a tab
        spelt with a capital, the three kinds of rule (an admin, four spellings of view-only, a lost phone spelt with two blanks), the power to finalize,
        team codes (three of four teams have one) -- and a second, small book with no roles at all and no FIELD OFFICER row.
     3. IT AGREES WITH THE SIGN-IN'S OWN RULE: every number of Part 1, every role's two lists of Part 2 and every person of Part 3 is worked out again with
        resolveTabs from api/_lib/auth.js (and isLostRole behind it), the way the portal works out what a person is let into.
     4. IT NEVER PRINTS A CODE: every access code and team code of the book is a marker that is searched for in the whole answer.
     5. IT CHANGES NOTHING: the three tables have the same checksum afterwards, and a write added to the file is refused (a read only transaction).
     6. EVERY ONE of the deliberate breaks below changes the answer of one of the two books, or is refused.

       PGHOST=/var/run/postgresql PGPORT=5432 PGUSER=postgres node tools/db-checks/funds-finance-who-has-what-read-only.mjs

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did what it says. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const FILE = rd('db/RUN-ME-125-funds-and-finance-who-has-what-read-only.sql');
const DB = 'hope_funds_who_check';
const sh = (sql, db) => execFileSync('psql', ['-X', '-q', '-At', '-F', ' | ', '-v', 'ON_ERROR_STOP=1', '-d', db, '-f', '-'],
  { input: sql, env: process.env, encoding: 'utf8', maxBuffer: 1 << 24, stdio: ['pipe', 'pipe', 'pipe'] });
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); };
const same = (a, b) => a.length === b.length && a.every((l, i) => l === b[i]);
/** The answer as lines, a line's empty last columns taken off (the file ends rows of three columns with four empty ones). */
const lines = out => out.split('\n').filter(Boolean).map(l => l.replace(/[ |]+$/, ''));

/* THE SERVICES, in the order of the two groups' own `panes` in public/app.html (test/funds-finance-who-has-what-sql.test.mjs holds the file to them). */
const SERVICES = [['advreq', 'Funds', 'Advance request'], ['impreq', 'Funds', 'Imprest request'], ['accom', 'Funds', 'Accommodation'],
  ['finsum', 'Finance', 'Finance summary'], ['advappr', 'Finance', 'Advance approval'], ['advrep', 'Finance', 'Advance report'], ['impappr', 'Finance', 'Imprest approval'],
  ['imprep', 'Finance', 'Imprest report'], ['impchk', 'Finance', 'Imprest check'], ['accomrep', 'Finance', 'Accommodation report'], ['pointsrep', 'Finance', 'Points report'],
  ['bundle', 'Finance', 'Bundle requests'], ['advfinal', 'Power', 'Finalize an advance month']];

const q = s => "'" + String(s).replace(/'/g, "''") + "'";
const arr = a => (a == null ? 'null' : "'{" + a.map(x => '"' + x + '"').join(',') + "}'");
const fixture = (roles, codes, teams, noCode) => 'truncate access_codes, roles, teams cascade;\n'
  + (roles.length ? 'insert into roles (role, tabs) values ' + roles.map(([r, t]) => '(' + q(r) + ', ' + arr(t) + ')').join(', ') + ';\n' : '')
  + 'insert into access_codes (code, name, role, teams, tabs) values ' + codes.map(([c, n, r, t]) => '(' + q(c) + ', ' + q(n) + ', ' + q(r) + ', null, ' + arr(t) + ')').join(', ') + ';\n'
  + 'insert into teams (team) values ' + teams.map(t => '(' + q(t) + ')').join(', ') + ';\n'
  + "update teams set team_code = 'XQ-TEAM-' || team" + (noCode.length ? ' where team not in (' + noCode.map(q).join(', ') + ')' : '') + ';\n';

/* BOOK A. Every row is made up. The access codes and team codes are markers (XQ-...) that must be found nowhere in the answer. */
const ROLES_A = [['GMO', ['advreq', 'advappr', 'dashboard']],
  ['Finance Manager', ['finsum', 'advrep', 'advfinal', 'impappr', 'imprep', 'impchk', 'accom', 'accomrep', 'pointsrep']],
  ['FIELD OFFICER', ['advreq', 'impreq', 'calls']],
  ['Audit Committee', ['advrep', 'audit']], ['AUDIT COMMITTEE ', ['impchk']],   // two rows that differ only in capitals and a blank: the tabs of both are read
  ['ADMIN', null],                                                              // an admin's row holds nothing and does not matter
  ['AUDITOR', ['advreq', 'advrep']],                                            // a view-only role's row is overruled: it holds three services by rule
  ['SIMU IMEPOTEA', ['advreq', 'advrep']],                                      // a lost phone's row is overruled: it holds nothing
  ['MANAGER', ['dashboard']],
  ['PMO COLLECTION', ['Advreq', 'dashboard']]];                                 // a tab spelt with a capital is not the tab
const CODES_A = [
  ['XQ-A1', 'THE ADMIN', 'ADMIN', []],
  ['XQ-A2', 'SECOND ADMIN', ' admin ', ['advreq']],                // an admin by the rule, spelt another way: its own tick does not matter
  ['XQ-G1', 'G ONE', 'GMO', null],                                 // nothing on the code, null tabs
  ['XQ-G2', '', 'gmo', ['impreq']],                                // no name; one service on the code beside the role's two
  ['XQ-G3', 'G THREE', 'GMO', ['pointsrep', 'advfinal']],          // the power to finalize, on the code
  ['XQ-F1', 'FIN ONE', 'Finance Manager', []],
  ['XQ-F2', 'FIN TWO', 'FINANCE MANAGER', ['advreq']],
  ['XQ-C1', 'COMMITTEE ONE', 'AUDIT COMMITTEE', []],
  ['XQ-C2', 'COMMITTEE TWO', 'Audit Committee', ['Accom']],        // a capitalised tab is not the tab
  ['XQ-V1', 'AUD ONE', 'AUDITOR', ['advreq']],                     // view-only: its tick does not matter
  ['XQ-V2', 'AUD TWO', 'read only', null],                         // view-only, another spelling, and a role with no row
  ['XQ-L1', 'LOST ONE', 'SIMU IMEPOTEA', ['advreq']],              // a lost phone holds nothing
  ['XQ-L2', 'LOST TWO', 'simu  imepotea', ['impreq']],             // spelt with two blanks and a lost phone all the same (the sign-in folds blank runs)
  ['XQ-M1', 'MGR ONE', 'MANAGER', ['accom', 'accomrep']],
  ['XQ-X1', 'NO ROW ONE', 'LEGAL', ['impchk']],                    // a role with no row in Roles and access
  ['XQ-X2', '   ', '', ['finsum']],                                // a name of blanks only and no role
  ['XQ-P1', 'PMO ONE', 'PMO COLLECTION', []],
];
const TEAMS_A = ['T1', 'T2', 'T3', 'T4'];                          // T4 has no team code: three of four
/* BOOK B: no role rows at all, no FIELD OFFICER role, two teams with a code. */
const ROLES_B = [];
const CODES_B = [['XQ-B1', 'ONLY ADMIN', 'ADMIN', []], ['XQ-B2', 'SOLO', 'OPM', ['advreq', 'impreq']]];
const TEAMS_B = ['T1', 'T2'];

const FIN_ALL = 'Finance summary, Advance approval, Advance report, Imprest approval, Imprest report, Imprest check, Accommodation report, Points report, Bundle requests';
const FIN_FM = 'Finance summary, Advance report, Imprest approval, Imprest report, Imprest check, Accommodation report, Points report';
const P1_HEAD = '1 | SERVICE | TAB | ROLES THAT HOLD IT | ACCESS CODES THAT HOLD IT | OF THOSE, TICKED ON THEIR OWN ROW | TEAM CODES THAT HOLD IT';
const P2_HEAD = '2 | ROLE | FUNDS SERVICES | FINANCE SERVICES | ACCESS CODES | TEAM CODES | NOTE';
const P3_HEAD = '3 | NAME | ROLE | TICKED ON THEIR OWN ROW | FUNDS SERVICES IN ALL | FINANCE SERVICES IN ALL | NOTE';

/* THE ANSWER FOR BOOK A, WORKED OUT BY HAND. 17 codes, 10 role rows, 3 team codes, 2 ticks spelt with a capital (Accom on a code, Advreq on a role).
   Who holds what: the two admins hold all thirteen (Bundle requests, the last button of Finance, is nobody's but theirs: no role and no code of this book ticks it); G1 holds Advance request and Advance approval, G2 and G3 those and what they tick; F1 the Finance Manager's nine
   (F2 and Advance request besides); C1 and C2 Advance report and Imprest check (both rows of the two that differ in capitals); V1 and V2 the three of the rule;
   L1 and L2 nothing; M1 its two ticks; X1 Imprest check; X2 Finance summary; P1 nothing. */
const EXPECTED_A = [
  '0 | SUMMARY | COUNT', '0 | access codes in the book | 17', '0 | roles in Roles and access | 10', '0 | team codes of field officers | 3',
  '0 | ticks that read like one of these tabs but are not spelt exactly | 2',
  P1_HEAD,
  '1 | Funds / Advance request | advreq | FIELD OFFICER, GMO, ADMIN by rule | 6 | 1 | 3',
  '1 | Funds / Imprest request | impreq | FIELD OFFICER, ADMIN by rule, view-only roles by rule | 5 | 1 | 3',
  '1 | Funds / Accommodation | accom | Finance Manager, ADMIN by rule | 5 | 1 | 0',
  '1 | Finance / Finance summary | finsum | Finance Manager, ADMIN by rule | 5 | 1 | 0',
  '1 | Finance / Advance approval | advappr | GMO, ADMIN by rule | 5 | 0 | 0',
  '1 | Finance / Advance report | advrep | AUDIT COMMITTEE, Finance Manager, ADMIN by rule | 6 | 0 | 0',
  '1 | Finance / Imprest approval | impappr | Finance Manager, ADMIN by rule, view-only roles by rule | 6 | 0 | 0',
  '1 | Finance / Imprest report | imprep | Finance Manager, ADMIN by rule, view-only roles by rule | 6 | 0 | 0',
  '1 | Finance / Imprest check | impchk | AUDIT COMMITTEE, Finance Manager, ADMIN by rule | 7 | 1 | 0',
  '1 | Finance / Accommodation report | accomrep | Finance Manager, ADMIN by rule | 5 | 1 | 0',
  '1 | Finance / Points report | pointsrep | Finance Manager, ADMIN by rule | 5 | 1 | 0',
  '1 | Finance / Bundle requests | bundle | ADMIN by rule | 2 | 0 | 0',
  '1 | Power / Finalize an advance month | advfinal | Finance Manager, ADMIN by rule | 5 | 1 | 0',
  P2_HEAD,
  '2 | (no role) | - | - | 1 | 0 | no row in Roles and access',
  '2 | ADMIN | Advance request, Imprest request, Accommodation | ' + FIN_ALL + ' | 2 | 0 | holds everything by rule; can finalize an advance month',
  '2 | AUDIT COMMITTEE | - | Advance report, Imprest check | 2 | 0 | rows that differ only in capitals: all are read',
  '2 | AUDITOR | Imprest request | Imprest approval, Imprest report | 1 | 0 | view-only: what the rule gives',
  '2 | FIELD OFFICER | Advance request, Imprest request | - | 0 | 3',
  '2 | Finance Manager | Accommodation | ' + FIN_FM + ' | 2 | 0 | can finalize an advance month',
  '2 | GMO | Advance request | Advance approval | 3 | 0',
  '2 | LEGAL | - | - | 1 | 0 | no row in Roles and access',
  '2 | MANAGER | - | - | 1 | 0',
  '2 | PMO COLLECTION | - | - | 1 | 0',
  '2 | SIMU IMEPOTEA | - | - | 1 | 0 | lost phone: holds nothing',
  '2 | read only | Imprest request | Imprest approval, Imprest report | 1 | 0 | view-only: what the rule gives; no row in Roles and access',
  '2 | simu  imepotea | - | - | 1 | 0 | lost phone: holds nothing; no row in Roles and access',
  P3_HEAD,
  '3 | (no name) | (no role) | Finance summary | - | Finance summary',
  '3 | FIN TWO | FINANCE MANAGER | Advance request | Advance request, Accommodation | ' + FIN_FM + ' | can finalize an advance month',
  '3 | (no name) | gmo | Imprest request | Advance request, Imprest request | Advance approval',
  '3 | G THREE | GMO | Points report, Finalize an advance month | Advance request | Advance approval, Points report | can finalize an advance month',
  '3 | NO ROW ONE | LEGAL | Imprest check | - | Imprest check',
  '3 | MGR ONE | MANAGER | Accommodation, Accommodation report | Accommodation | Accommodation report',
];
/* THE ANSWER FOR BOOK B: an admin and one person of a role with no row, two team codes and no FIELD OFFICER row (the file names that role itself). */
const EXPECTED_B = [
  '0 | SUMMARY | COUNT', '0 | access codes in the book | 2', '0 | roles in Roles and access | 0', '0 | team codes of field officers | 2',
  '0 | ticks that read like one of these tabs but are not spelt exactly | 0',
  P1_HEAD,
  '1 | Funds / Advance request | advreq | ADMIN by rule | 2 | 1 | 0',
  '1 | Funds / Imprest request | impreq | ADMIN by rule, view-only roles by rule | 2 | 1 | 0',
  '1 | Funds / Accommodation | accom | ADMIN by rule | 1 | 0 | 0',
  '1 | Finance / Finance summary | finsum | ADMIN by rule | 1 | 0 | 0',
  '1 | Finance / Advance approval | advappr | ADMIN by rule | 1 | 0 | 0',
  '1 | Finance / Advance report | advrep | ADMIN by rule | 1 | 0 | 0',
  '1 | Finance / Imprest approval | impappr | ADMIN by rule, view-only roles by rule | 1 | 0 | 0',
  '1 | Finance / Imprest report | imprep | ADMIN by rule, view-only roles by rule | 1 | 0 | 0',
  '1 | Finance / Imprest check | impchk | ADMIN by rule | 1 | 0 | 0',
  '1 | Finance / Accommodation report | accomrep | ADMIN by rule | 1 | 0 | 0',
  '1 | Finance / Points report | pointsrep | ADMIN by rule | 1 | 0 | 0',
  '1 | Finance / Bundle requests | bundle | ADMIN by rule | 1 | 0 | 0',
  '1 | Power / Finalize an advance month | advfinal | ADMIN by rule | 1 | 0 | 0',
  P2_HEAD,
  '2 | ADMIN | Advance request, Imprest request, Accommodation | ' + FIN_ALL + ' | 1 | 0 | holds everything by rule; no row in Roles and access; can finalize an advance month',
  '2 | FIELD OFFICER | - | - | 0 | 2 | no row in Roles and access',
  '2 | OPM | - | - | 1 | 0 | no row in Roles and access',
  P3_HEAD,
  '3 | SOLO | OPM | Advance request, Imprest request | Advance request, Imprest request | -',
];

const SUMS = `select (select md5(string_agg(t::text, '|' order by t::text)) from access_codes t) || ' ' || (select md5(string_agg(t::text, '|' order by t::text)) from roles t) || ' ' || (select md5(string_agg(t::text, '|' order by t::text)) from teams t);`;
const BOOKS = { A: fixture(ROLES_A, CODES_A, TEAMS_A, ['T4']), B: fixture(ROLES_B, CODES_B, TEAMS_B, []) };
const loadBook = which => sh(BOOKS[which], DB);
const answer = (sql) => sh(sql, DB);

check(/^begin read only;/m.test(FILE) && /^commit;/m.test(FILE) && /^-- END OF RUN-ME-125$/m.test(FILE), 'the file is one read only transaction, begin read only ... commit, with its END line');
sh(`drop database if exists ${DB};`, 'postgres');
sh(`create database ${DB};`, 'postgres');
sh(rd('db/schema.sql'), DB);
sh(rd('db/migrations/2026-07-26-team-codes.sql'), DB);
loadBook('A');
const before = sh(SUMS, DB).trim();
const outA = answer(FILE);
const gotA = lines(outA);
check(same(gotA, EXPECTED_A), 'book A: the answer is the one worked out by hand, in order (' + EXPECTED_A.length + ' lines)');
if (!same(gotA, EXPECTED_A)) {
  console.log('      expected | got, the lines that differ:');
  for (let i = 0; i < Math.max(gotA.length, EXPECTED_A.length); i++) if (gotA[i] !== EXPECTED_A[i]) console.log('      ' + i + ' E ' + EXPECTED_A[i] + '\n      ' + i + ' G ' + gotA[i]);
}
check(!/XQ-/i.test(outA), 'book A: no access code and no team code is anywhere in the answer');
check(sh(SUMS, DB).trim() === before, 'book A: the book is unchanged afterwards (checksums of the three tables)');

/* THE SIGN-IN'S OWN RULE, asked of every person of the book: what resolveTabs lets them into (isLostRole, the admin rule and the view-only rule behind it). */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { resolveTabs, isReadOnly } = await import(ROOT + '/api/_lib/auth.js');
const { isLostRole } = await import(ROOT + '/api/_lib/lost-phone.js');
const KR = v => String(v == null ? '' : v).trim().toUpperCase();
const roleRows = ROLES_A.map(([role, tabs]) => ({ role, tabs: tabs || [] }));
// Two rows that differ only in capitals: the sign-in takes the first row the database hands it, which no order fixes; the file takes the tabs of all (the widest reading).
const widest = role => roleRows.filter(r => KR(r.role) === KR(role)).flatMap(r => r.tabs);
const tabsOf = (role, own) => resolveTabs({ role, tabs: own || [] }, widest(role));
const labelsOf = (tabs, grp) => SERVICES.filter(([id, g]) => g === grp && tabs.includes(id)).map(x => x[2]).join(', ') || '-';
const part = (n) => gotA.filter(l => l.startsWith(n + ' | ')).slice(1).map(l => l.split(' | '));
const p1 = part(1), p2 = part(2), p3 = part(3);
let agreed = 0, bad = 0;
for (const [id] of SERVICES) {
  const row = p1.find(r => r[2] === id);
  const holders = CODES_A.filter(([, , role, own]) => tabsOf(role, own).includes(id)).length;
  const plainTicked = CODES_A.filter(([, , role, own]) => !isLostRole(role) && KR(role) !== 'ADMIN' && !isReadOnly({ role }) && (own || []).includes(id)).length;
  if (!row || row[4] !== String(holders) || row[5] !== String(plainTicked)) { bad++; console.log('FAIL  Part 1 disagrees with the sign-in for ' + id + ': file ' + (row && row.slice(4, 6)) + ', sign-in ' + [holders, plainTicked]); }
  agreed++;
}
check(bad === 0, 'Part 1: for every one of the ' + agreed + ' services the codes that hold it, and those that tick it on the code, are what the sign-in rule gives');
bad = 0; agreed = 0;
for (const row of p2) {
  const role = row[1] === '(no role)' ? '' : row[1];
  const tabs = tabsOf(role, []);
  if (row[2] !== labelsOf(tabs, 'Funds') || row[3] !== labelsOf(tabs, 'Finance') || (row[6] || '').includes('can finalize') !== tabs.includes('advfinal')) { bad++; console.log('FAIL  Part 2 disagrees with the sign-in for the role "' + row[1] + '"'); }
  agreed++;
}
check(bad === 0 && agreed === 13, 'Part 2: for every one of the ' + agreed + ' roles the two lists are what the sign-in rule gives a person of that role with nothing ticked on the code');
bad = 0; agreed = 0;
for (const [, name, role, own] of CODES_A) {
  const exact = (own || []).filter(t => SERVICES.some(s => s[0] === t));
  if (isLostRole(role) || KR(role) === 'ADMIN' || isReadOnly({ role }) || !exact.length) continue;
  const tabs = tabsOf(role, own);
  const row = p3.find(r => r[1] === (name.trim() || '(no name)') && r[2] === (role.trim() || '(no role)'));
  if (!row || row[4] !== labelsOf(tabs, 'Funds') || row[5] !== labelsOf(tabs, 'Finance')) { bad++; console.log('FAIL  Part 3 disagrees with the sign-in for ' + JSON.stringify(name)); }
  agreed++;
}
check(bad === 0 && agreed === p3.length, 'Part 3: each of the ' + agreed + ' people who tick a service on their own code is listed, with what the sign-in rule lets them into (' + p3.length + ' rows)');

loadBook('B');
const beforeB = sh(SUMS, DB).trim();
const outB = answer(FILE);
const gotB = lines(outB);
check(same(gotB, EXPECTED_B), 'book B: no role rows at all and no FIELD OFFICER row: the answer is the one worked out by hand (' + EXPECTED_B.length + ' lines)');
if (!same(gotB, EXPECTED_B)) {
  console.log('      expected | got, the lines that differ:');
  for (let i = 0; i < Math.max(gotB.length, EXPECTED_B.length); i++) if (gotB[i] !== EXPECTED_B[i]) console.log('      ' + i + ' E ' + EXPECTED_B[i] + '\n      ' + i + ' G ' + gotB[i]);
}
check(!/XQ-/i.test(outB) && sh(SUMS, DB).trim() === beforeB, 'book B: no code in the answer and the book is unchanged');

/* THE DELIBERATE BREAKS. Each must change the answer of one of the two books, or be refused by the database. */
const all = (s, a, b) => s.split(a).join(b);
const BREAKS = [
  ['the role of a code is compared as typed', s => s.replace("upper(btrim(coalesce(a.role, ''))) as rk", "coalesce(a.role, '') as rk")],
  ['the role rows are matched as typed', s => all(s, 'upper(btrim(ro.role))', 'ro.role')],
  ['a name of blanks only counts as a name', s => s.replace("btrim(coalesce(a.name, '')) as nm", "coalesce(a.name, '') as nm")],
  ['a lost phone spelt with two blanks is not a lost phone', s => s.replace("regexp_replace(x.rk, '\\s+', ' ', 'g') = 'SIMU IMEPOTEA'", "x.rk = 'SIMU IMEPOTEA'")],
  ['a lost phone holds what its role row ticks', s => s.replace("when 'lost' then false", "when 'lost' then s.id = any(k.tabs)")],
  ['a lost phone and a view-only code keep their own ticks', s => s.replace("case when rr.kind = 'plain' then array(select s.id from svc s where s.id = any(c.own)", "case when rr.kind <> 'admin' then array(select s.id from svc s where s.id = any(c.own)")],
  ['an admin holds only what its role row ticks', s => s.replace("when 'admin' then true", "when 'admin' then s.id = any(k.tabs)")],
  ['a view-only code holds everything', s => s.replace("when 'view' then s.id in ('impreq', 'impappr', 'imprep')", "when 'view' then true")],
  ['one spelling of view-only is missed', s => s.replace("'AUDITOR', 'READONLY', 'READ ONLY', 'READ-ONLY') then 'view'", "'AUDITOR', 'READONLY', 'READ-ONLY') then 'view'")],
  ['the ticks on the code itself are left out', s => s.replace("case when rr.kind = 'plain' then array(select s.id from svc s where s.id = any(c.own) order by s.ord) else '{}'::text[] end as own_eff", "'{}'::text[] as own_eff")],
  ['the ticks of the role are left out', s => s.replace('else s.id = any(k.tabs) end order by s.ord) as got', 'else false end order by s.ord) as got')],
  ['only one of two role rows that differ in capitals is read', s => s.replace('from public.roles ro left join lateral', 'from (select distinct on (upper(btrim(role))) * from public.roles order by upper(btrim(role)), role) ro left join lateral')],
  ['a Funds service is listed under Finance', s => s.replace("where s.grp = 'Finance' and s.id = any(rr.got)", "where s.grp <> 'Power' and s.id = any(rr.got)")],
  ['the services of a role are listed in another order', s => s.replace("string_agg(s.label, ', ' order by s.ord) from svc s where s.grp = 'Funds' and s.id = any(rr.got)", "string_agg(s.label, ', ' order by s.label) from svc s where s.grp = 'Funds' and s.id = any(rr.got)")],
  ['the power to finalize is listed as a Finance service', s => s.replace("(13, 'Power', 'advfinal'", "(13, 'Finance', 'advfinal'")],
  ['the bundle requests are left out of the list', s => s.replace("(12, 'Finance', 'bundle', 'Bundle requests'), ", '')],
  ['the bundle requests are listed under Funds', s => s.replace("(12, 'Finance', 'bundle'", "(12, 'Funds', 'bundle'")],
  ['a service id is spelt wrong', s => s.replace("'accomrep', 'Accommodation report'", "'accomrp', 'Accommodation report'")],
  ['team codes are counted for services the field officers do not hold', s => s.replace("(case when exists (select 1 from rr where rr.rk = 'FIELD OFFICER' and s.id = any(rr.got)) then (select n from tc) else 0 end)::text from svc s", '(select n from tc)::text from svc s')],
  ['a team with no team code is counted', s => s.replace(" where btrim(coalesce(to_jsonb(t) ->> 'team_code', '')) <> ''", '')],
  ['the field officers are left out when nothing names them', s => s.replace(' union select \'FIELD OFFICER\')', ')')],
  ['Part 3 lists every code', s => s.replace('from h where cardinality(h.own_eff) > 0', 'from h')],
  ['a tick spelt with a capital is not counted', s => s.replace('where lower(btrim(t.x)) = s.id and t.x <> s.id', 'where t.x = s.id and t.x <> s.id')],
  ['the codes of a role are the codes of the book', s => s.replace('(select count(*) from c where c.rk = rr.rk)::text', '(select count(*) from c)::text')],
  ['rows that differ only in capitals are not said', s => s.replace('case when rr.rows_n > 1 then', 'case when rr.rows_n > 2 then')],
  ['a role with no row is not said', s => s.replace("case when rr.rows_n is null then 'no row in Roles and access' end", "case when false then 'no row in Roles and access' end")],
  ['the view-only rule is not said in Part 1', s => s.replace("case when s.id in ('impreq', 'impappr', 'imprep') then 'view-only roles by rule' end", 'null')],
  ['the lines are not in order', s => s.replace('order by f.o1, f.o2,', 'order by f.o1 desc, f.o2,')],
  ['an access code is printed in place of a name', s => s.replace("btrim(coalesce(a.name, '')) as nm", "btrim(coalesce(a.code, '')) as nm")],
  ['a write is added to the file', s => s.replace(/^commit;/m, "update access_codes set name = name where name = 'THE ADMIN';\ncommit;")],
];
let mutated = 0;
for (const [what, cut] of BREAKS) {
  const broken = cut(FILE);
  if (broken === FILE) { failed++; console.log('FAIL  break could not be built: ' + what); continue; }
  let caught = false, how = '';
  for (const which of ['A', 'B']) {
    if (caught) break;
    try {
      loadBook(which);
      const sums = sh(SUMS, DB).trim();
      const got = lines(answer(broken));
      caught = !same(got, which === 'A' ? EXPECTED_A : EXPECTED_B) || sh(SUMS, DB).trim() !== sums;
      if (caught) how = 'the answer of book ' + which + ' changed';
    } catch (e) { caught = true; how = 'the database refused it: ' + String((e.stderr || e.message || '')).split('\n')[0].slice(0, 90); }
  }
  mutated++;
  check(caught, 'break caught (' + how + '): ' + what);
}
check(mutated === BREAKS.length, 'all ' + BREAKS.length + ' breaks were built and run');

sh(`drop database if exists ${DB};`, 'postgres');
console.log(failed ? `\n${failed} FAILED` : '\nall checks passed');
process.exit(failed ? 1 : 0);
