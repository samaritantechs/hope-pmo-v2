#!/usr/bin/env node
/* Kept check for db/RUN-ME-109-pending-migrations-read-only.sql (handbook Part 25-item check).
   Builds a scratch database, applies each of the four pending migrations' defining objects in
   every one of the 16 on/off combinations, runs RUN-ME-109 against each, and checks its answer
   against a model built straight from the owner's own words -- never from the file's own SQL.
   Usage: PGHOST=/var/run/postgresql PGPORT=5432 PGUSER=postgres node tools/db-checks/pending-migrations.mjs */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const DB = 'hope_pending_migrations_check';
const PGHOST = process.env.PGHOST || '/var/run/postgresql';
const PGPORT = process.env.PGPORT || '5432';
const PGUSER = process.env.PGUSER || 'postgres';

function sh(sql, db) {
  return execFileSync('psql', ['-X', '-q', '-h', PGHOST, '-p', PGPORT, '-U', PGUSER, '-At', '-F', '\x1f', '-v', 'ON_ERROR_STOP=1', ...(db ? ['-d', db] : []), '-c', sql], { encoding: 'utf8' });
}

const FILES = [
  { file: 'RUN-ME-104-accommodation-payouts.sql', obj: 'create table accommodation_payouts (id int);' },
  { file: 'RUN-ME-105-leader-onboarding.sql', obj: 'create table leader_onboarding (id int);' },
  { file: 'RUN-ME-106-followup-photos.sql', obj: 'create table followup_photos (id int);' },
  { file: 'RUN-ME-107-imprest-scope.sql', obj: "create table imprest_requests (id int); alter table imprest_requests add column purpose_kind text; alter table imprest_requests add column scope_kind text; alter table imprest_requests add column scope_value text; create table imprest_followup_refs (id int);" },
];

let failures = 0;
function assertEq(label, got, want) {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    console.error(`FAIL ${label}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
    failures++;
  } else {
    console.log(`ok   ${label}`);
  }
}

sh(`drop database if exists ${DB};`);
sh(`create database ${DB};`);
const sqlText = readFileSync('db/RUN-ME-109-pending-migrations-read-only.sql', 'utf8');

// the file must be one read-only transaction and must write nothing
if (!/begin read only;/.test(sqlText)) { console.error('FAIL: not wrapped in begin read only'); failures++; }
if (/\b(insert|update|delete|drop|alter|truncate)\b/i.test(sqlText.replace(/--[^\n]*/g, ''))) {
  console.error('FAIL: a write verb appears outside a comment'); failures++;
}

for (let mask = 0; mask < 16; mask++) {
  sh(`drop database if exists ${DB};`);
  sh(`create database ${DB};`);
  const applied = [];
  for (let i = 0; i < 4; i++) {
    if (mask & (1 << i)) { sh(FILES[i].obj, DB); applied.push(i); }
  }
  const out = sh(sqlText, DB).trim();
  const rows = out ? out.split('\n').map(l => l.split('\x1f')) : [];
  assertEq(`mask ${mask.toString(2).padStart(4, '0')}: row count`, rows.length, 4);
  for (let i = 0; i < 4; i++) {
    const row = rows.find(r => r[0] === FILES[i].file);
    const want = applied.includes(i) ? 'APPLIED' : 'STILL PENDING: run this file';
    assertEq(`mask ${mask.toString(2).padStart(4, '0')}: ${FILES[i].file}`, row ? row[2] : '(missing row)', want);
  }
}

// a deliberate write injected after the final select must be refused by the read-only wrapper itself
sh(`drop database if exists ${DB};`);
sh(`create database ${DB};`);
let refused = false;
try {
  sh(sqlText.replace('commit;', "create table should_not_exist(id int);\ncommit;"), DB);
} catch (e) {
  refused = /read-only transaction/i.test(String(e.stderr || e.message || e));
}
assertEq('a write spliced in before commit is refused by begin read only', refused, true);

sh(`drop database if exists ${DB};`);
console.log(failures === 0 ? `\nALL ${16 + 1} CHECKS PASS` : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
