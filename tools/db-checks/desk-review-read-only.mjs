/* THE OWNER'S READ-ONLY CHECKS OF THE CLAUDIAN-PMO DESKS -- db/RUN-ME-099 (docs/HANDOFF.md Part 205).

     "Always Use sql for anything you can't directly reach" -- the owner, 2 Dec 2026

   The file is handed to the owner to run on the live book. It passes here only when:
     1. THE BOOK IS THE REAL ONE: the whole of db/schema.sql and db/RUN-ME-051 (leave_requests) in a scratch database.
     2. ITS ANSWER IS THE ONE WORKED OUT BY HAND for a book of messy rows: approval words the desk does not know and one with a space at
        its end; a request stamped one minute before the East Africa month and one at its first minute; a leave request older than the
        month; access codes that share a name in two spellings and one that is alone.
     3. IT CHANGES NOTHING: every table has the same checksum afterwards.
     4. IT IS A READ-ONLY TRANSACTION: a write added to the file is refused.
     5. EVERY ONE of the deliberate breaks below changes the answer, or is refused, or changes the book.

       PGHOST=/var/run/postgresql PGUSER=postgres node tools/db-checks/desk-review-read-only.mjs

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did what it says. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const FILE = rd('db/RUN-ME-099-desk-review-read-only.sql');
const DB = 'hope_desk_review_check';
const sh = (sql, db) => execFileSync('psql', ['-X', '-q', '-At', '-F', ' | ', '-v', 'ON_ERROR_STOP=1', '-d', db, '-f', '-'],
  { input: sql, env: process.env, encoding: 'utf8', maxBuffer: 1 << 24, stdio: ['pipe', 'pipe', 'pipe'] });
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); };

/* THE BOOK. Every row is made up; the staff names are the fixture's own. */
const FIXTURE = `
insert into advance_requests (submitted_at, staff_name, amount, approval, zone) values
 ('2026-11-10T08:00:00Z','FIX ONE',100000,'Pending','DAR CENTER'),
 ('2026-12-03T08:00:00Z','FIX TWO',100000,'Pending','DAR CENTER'),
 ('2026-11-30T20:59:59Z','FIX NOV30',100000,'Pending','DAR CENTER'),
 ('2026-11-30T21:00:00Z','FIX DEC1',100000,'Pending','DAR CENTER'),
 ('2026-10-20T08:00:00Z','FIX THREE',100000,'Expired','DAR CENTER'),
 ('2026-11-11T08:00:00Z','FIX FOUR',100000,'Approved','DAR CENTER'),
 ('2026-12-02T08:00:00Z','FIX FIVE',100000,'approved ','DAR CENTER'),
 ('2026-12-02T09:00:00Z','FIX SIX',100000,'Disapproved','DAR CENTER'),
 ('2026-12-02T10:00:00Z','FIX SEVEN',100000,'Cancelled','DAR CENTER');
insert into leave_requests (submitted_at, staff_name, start_date, end_date, days, reason, approval, zone) values
 ('2026-11-01T10:00:00Z','LV ONE','2026-11-02','2026-11-03',2,'x','Pending','DAR CENTER'),
 ('2026-10-01T10:00:00Z','LV TWO','2026-10-02','2026-10-03',2,'x','Expired','DAR CENTER'),
 ('2026-11-15T10:00:00Z','LV THREE','2026-11-16','2026-11-17',2,'x','Approved','DAR CENTER');
insert into access_codes (code, name, role) values ('C1','ANA MARIA','GMO'),('C2','Ana Maria','OPM'),('C3','JOEL','GMO'),('C4','Joel ','GMO'),('C5','CHRIS','MANAGER');
`;

/* THE ANSWER, WORKED OUT BY HAND (1 December 2026 East Africa time is 2026-11-30T21:00:00Z). */
const EXPECTED = [
  'a  approval words | advance | Approved | 1',
  'a  approval words | advance | Cancelled | 1',
  'a  approval words | advance | Disapproved | 1',
  'a  approval words | advance | Expired | 1',
  'a  approval words | advance | Pending | 4',
  'a  approval words | advance | approved  | 1',
  'a  approval words | leave | Approved | 1',
  'a  approval words | leave | Expired | 1',
  'a  approval words | leave | Pending | 1',
  'c  old pending or expired, before this East Africa month | advance | Expired | 1',
  'c  old pending or expired, before this East Africa month | advance | Pending | 2',
  'c  old pending or expired, before this East Africa month | leave | Expired | 1',
  'c  old pending or expired, before this East Africa month | leave | Pending | 1',
  'd  access codes that share a name | access_codes | ANA MARIA | 2',
  'd  access codes that share a name | access_codes | JOEL | 2',
  'e  time zone of this database | session | __TZ__ | 0',   // the session zone of the scratch database itself (read below)
];

const SUMS = `select (select md5(string_agg(t::text, '|' order by t::text)) from advance_requests t) || ' '
  || (select md5(string_agg(t::text, '|' order by t::text)) from leave_requests t) || ' '
  || (select md5(string_agg(t::text, '|' order by t::text)) from access_codes t);`;

/* THE FILE MUST BE A READ-ONLY TRANSACTION THAT ENDS WITH commit; (the text of the owner's paste). */
check(/^\s*begin read only;/m.test(FILE) && /^\s*commit;/m.test(FILE), 'the file is one read only transaction, begin read only ... commit');

sh(`drop database if exists ${DB};`, 'postgres');
sh(`create database ${DB};`, 'postgres');
sh(rd('db/schema.sql'), DB);
sh(rd('db/RUN-ME-051-leave-requests.sql'), DB);
sh(FIXTURE, DB);
const before = sh(SUMS, DB).trim();
const TZ = sh("select current_setting('TIMEZONE');", DB).trim();   // the one line that depends on the server: its own session zone
const EXP = EXPECTED.map(l => l.replace('__TZ__', TZ));

const out = sh(FILE, DB).trim().split('\n').filter(Boolean);
const same = (a, b) => a.length === b.length && a.every((l, i) => l === b[i]);
check(same(out, EXP), 'the answer is the one worked out by hand (' + EXP.length + ' lines)');
if (!same(out, EXP)) console.log('      expected:\n' + EXP.join('\n') + '\n      got:\n' + out.join('\n'));
check(sh(SUMS, DB).trim() === before, 'the book is unchanged afterwards (checksums of the three tables)');

/* THE DELIBERATE BREAKS. Each must change the answer, be refused by the database, or change the book. */
const BREAKS = [
  ['the leave words count as zero', s => s.replace("select 'a  approval words', 'leave', approval, count(*)", "select 'a  approval words', 'leave', approval, 0")],
  ['the access-code name is not trimmed', s => s.split('upper(trim(name))').join('upper(name)')],
  ['the old state drops Expired', s => s.split("where approval in ('Pending', 'Expired')").join("where approval in ('Pending')")],
  ['the month boundary is read in UTC', s => s.split("(date_trunc('month', now() at time zone 'Africa/Dar_es_Salaam') at time zone 'Africa/Dar_es_Salaam')").join("date_trunc('month', now())")],
  ['a write is added to the file', s => s.replace(/commit;/, "delete from access_codes where code = 'C5';\ncommit;")],
];
for (const [what, cut] of BREAKS) {
  const broken = cut(FILE);
  if (broken === FILE) { failed++; console.log('FAIL  break could not be built: ' + what); continue; }
  let caught = false;
  try {
    const got = sh(broken, DB).trim().split('\n').filter(Boolean);
    caught = !(got.length === EXPECTED.length && got.every((l, i) => l === EXPECTED[i]));
    if (!caught && sh(SUMS, DB).trim() !== before) caught = true;
  } catch (e) { caught = true; }
  check(caught, 'break caught: ' + what);
}

sh(`drop database if exists ${DB};`, 'postgres');
console.log(failed ? `\n${failed} FAILED` : '\nall checks passed');
process.exit(failed ? 1 : 0);
