/* THE OWNER'S READ-ONLY CHECK OF TWO OPEN QUESTIONS ON THE CLAUDIAN-PMO DESKS -- db/RUN-ME-100 (docs/HANDOFF.md Part 205, addendum 2).

     "Always Use sql for anything you can't directly reach" -- the owner, 2 Dec 2026

   The file is handed to the owner to run on the live book. It passes here only when:
     1. THE BOOK IS THE REAL ONE: the whole of db/schema.sql and db/RUN-ME-051 (leave_requests) in a scratch database.
     2. ITS ANSWER IS THE ONE WORKED OUT BY HAND for a book of messy rows: approved and disapproved requests with and without a
        decided date, a pending and an expired request, zones with a trailing space, in lower case, blank and missing; a request
        filed at 22:30 UTC, which is the next day in East Africa.
     3. IT CHANGES NOTHING: the three tables have the same checksum afterwards.
     4. IT IS A READ-ONLY TRANSACTION: a write added to the file is refused.
     5. EVERY ONE of the deliberate breaks below changes the answer, or is refused, or changes the book.

       PGHOST=/var/run/postgresql PGPORT=5440 PGUSER=postgres node tools/db-checks/desk-decided-zones-read-only.mjs

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did what it says. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const FILE = rd('db/RUN-ME-100-desk-decided-dates-and-zones-read-only.sql');
const DB = 'hope_desk_zones_check';
const sh = (sql, db) => execFileSync('psql', ['-X', '-q', '-At', '-F', ' | ', '-v', 'ON_ERROR_STOP=1', '-d', db, '-f', '-'],
  { input: sql, env: process.env, encoding: 'utf8', maxBuffer: 1 << 24, stdio: ['pipe', 'pipe', 'pipe'] });
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); };

/* THE BOOK. Every row is made up. */
const FIXTURE = `
insert into advance_requests (submitted_at, staff_name, amount, approval, zone, decided_at) values
 ('2026-10-05T08:00:00Z','FIX A1',100000,'Approved','DAR CENTER',null),
 ('2026-11-20T08:00:00Z','FIX A2',100000,'Approved','DAR CENTER','2026-11-21T08:00:00Z'),
 ('2026-12-02T08:00:00Z','FIX A3',100000,'Approved','MWANZA',null),
 ('2026-12-02T22:30:00Z','FIX A8',100000,'Approved','MWANZA',null),
 ('2026-12-03T08:00:00Z','FIX A4',100000,'Disapproved','MWANZA',null),
 ('2026-12-03T09:00:00Z','FIX A5',100000,'Disapproved','DAR CENTER','2026-12-03T10:00:00Z'),
 ('2026-12-04T08:00:00Z','FIX A6',100000,'Pending','MWANZA',null),
 ('2026-10-10T08:00:00Z','FIX A7',100000,'Expired','MWANZA',null);
insert into leave_requests (submitted_at, staff_name, start_date, end_date, days, reason, approval, zone, decided_at) values
 ('2026-11-01T10:00:00Z','LV A1','2026-11-02','2026-11-03',2,'x','Approved','MWANZA',null),
 ('2026-11-15T10:00:00Z','LV A2','2026-11-16','2026-11-17',2,'x','Approved','DAR CENTER','2026-11-15T12:00:00Z'),
 ('2026-12-01T10:00:00Z','LV A3','2026-12-10','2026-12-12',3,'x','Disapproved','DAR CENTER','2026-12-02T10:00:00Z'),
 ('2026-12-05T10:00:00Z','LV A4','2026-12-20','2026-12-21',2,'x','Pending','MWANZA ',null);
insert into staff_registry (id, name, zone, status) values
 ('R1','NAME ONE','DAR CENTER','Active'),
 ('R2','NAME TWO','DAR CENTER ','Active'),
 ('R3','NAME THREE','dar center','Active'),
 ('R4','NAME FOUR',null,'Active'),
 ('R5','NAME FIVE','','Active'),
 ('R6','NAME SIX','MWANZA','Inactive');
`;

/* THE ANSWER, WORKED OUT BY HAND (a request filed at 2026-12-02T22:30Z is 3 December in East Africa). The order of the lines
   is the database's own; the two are compared sorted. */
const EXPECTED = [
  'Q4 no decided date | advance | Approved | 3 | of 4 in all; filed 2026-10-05 to 2026-12-03',
  'Q4 no decided date | advance | Disapproved | 1 | of 2 in all; filed 2026-12-03 to 2026-12-03',
  'Q4 no decided date | leave | Approved | 1 | of 2 in all; filed 2026-11-01 to 2026-11-01',
  'Q4 no decided date | leave | Disapproved | 0 | of 1 in all; filed - to -',
  'Q2 zone as typed | advance | [DAR CENTER] | 3 | key DAR CENTER',
  'Q2 zone as typed | advance | [MWANZA] | 5 | key MWANZA',
  'Q2 zone as typed | leave | [DAR CENTER] | 2 | key DAR CENTER',
  'Q2 zone as typed | leave | [MWANZA] | 1 | key MWANZA',
  'Q2 zone as typed | leave | [MWANZA ] | 1 | key MWANZA',
  'Q2 zone as typed | registry | [] | 1 | key ',   // the blank zone (null)
  'Q2 zone as typed | registry | [] | 1 | key ',   // the empty zone ('')
  'Q2 zone as typed | registry | [DAR CENTER] | 1 | key DAR CENTER',
  'Q2 zone as typed | registry | [DAR CENTER ] | 1 | key DAR CENTER',
  'Q2 zone as typed | registry | [dar center] | 1 | key DAR CENTER',
  'Q2 zone as typed | registry | [MWANZA] | 1 | key MWANZA',
];

const SUMS = `select (select md5(string_agg(t::text, '|' order by t::text)) from advance_requests t) || ' '
  || (select md5(string_agg(t::text, '|' order by t::text)) from leave_requests t) || ' '
  || (select md5(string_agg(t::text, '|' order by t::text)) from staff_registry t);`;

/* THE FILE MUST BE A READ-ONLY TRANSACTION THAT ENDS WITH commit; */
check(/^\s*begin read only;/m.test(FILE) && /^\s*commit;/m.test(FILE), 'the file is one read only transaction, begin read only ... commit');

sh(`drop database if exists ${DB};`, 'postgres');
sh(`create database ${DB};`, 'postgres');
sh(rd('db/schema.sql'), DB);
sh(rd('db/RUN-ME-051-leave-requests.sql'), DB);
sh(FIXTURE, DB);
const before = sh(SUMS, DB).trim();

const out = sh(FILE, DB).trim().split('\n').filter(Boolean);
const sorted = a => [...a].sort();
const same = (a, b) => a.length === b.length && sorted(a).every((l, i) => l === sorted(b)[i]);
check(same(out, EXPECTED), 'the answer is the one worked out by hand (' + EXPECTED.length + ' lines)');
if (!same(out, EXPECTED)) console.log('      expected:\n' + sorted(EXPECTED).join('\n') + '\n      got:\n' + sorted(out).join('\n'));
check(sh(SUMS, DB).trim() === before, 'the book is unchanged afterwards (checksums of the three tables)');

/* THE DELIBERATE BREAKS. Each must change the answer, be refused by the database, or change the book. */
const BREAKS = [
  ['the Q4 count takes every approved request, decided or not', s => s.replace('count(a.id) filter (where a.decided_at is null),', 'count(a.id),')],
  ['the zone key is not upper-cased', s => s.split("upper(trim(coalesce(zone, '')))").join("trim(coalesce(zone, ''))")],
  ['the zone is printed without brackets', s => s.split("'[' || coalesce(zone, '') || ']'").join("coalesce(zone, '')")],
  ['the dates are read in UTC, not in East Africa', s => s.split("at time zone 'Africa/Dar_es_Salaam'").join('')],
  ['the Pending requests are counted as well', s => s.replace("('Disapproved')) as v(approval)\nleft join advance_requests", "('Disapproved'), ('Pending')) as v(approval)\nleft join advance_requests")],
  ['the last filing day is read as the first', s => s.split('max(a.submitted_at) filter').join('min(a.submitted_at) filter')],
  ['a write is added to the file', s => s.replace(/commit;/, "update staff_registry set zone = zone where id = 'R1';\ncommit;")],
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
