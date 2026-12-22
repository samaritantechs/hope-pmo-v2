#!/usr/bin/env node
/* db/RUN-ME-133-followup-balance.sql ON A SCRATCH POSTGRESQL (docs/HANDOFF.md Part 284).

     "add guarantor's with pretext ... Deni lake la Sasa ni #arreas na mkopo uliobaki ni #balance." -- the owner, 22 Dec 2026

   The file is handed to the owner to run on the live book. It adds followup_status.balance and fills it for the customers on the list now from the
   newest Current defaulters file of the last seven days. It passes here only when:
     1. the column is added, and every customer on the list gets the balance of their NEWEST current row of the window (two uploads of one day: the
        later one), never an initial row's, never a row older than seven days, never for a customer who left the file, never a blank over a figure;
     2. it prints how many customers are on the list and how many carry a balance;
     3. running it again changes nothing;
     4. every one of the deliberate breaks below changes what it did.

       PGHOST=/var/run/postgresql PGPORT=5432 PGUSER=postgres node tools/db-checks/followup-balance.mjs

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did what it says. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = fs.readFileSync(ROOT + '/db/RUN-ME-133-followup-balance.sql', 'utf8');
const SCHEMA = fs.readFileSync(ROOT + '/db/schema.sql', 'utf8');
const DB = 'hope_followup_balance_check';
const HOST = process.env.PGHOST || '/var/run/postgresql';
const PORT = process.env.PGPORT || '5432';
const USER = process.env.PGUSER || 'postgres';
const sh = (sql, db) => execFileSync('psql', ['-X', '-q', '-h', HOST, '-p', PORT, '-U', USER, '-At', '-F', '|', '-v', 'ON_ERROR_STOP=1', '-d', db, '-c', sql],
  { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 24 });
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); };

/* The two tables exactly as db/schema.sql declares them, and the register WITHOUT the new column: that is the live book before the file. */
const block = name => {
  const start = SCHEMA.indexOf('create table if not exists ' + name + ' (');
  if (start < 0) throw new Error('no table ' + name + ' in db/schema.sql');
  return SCHEMA.slice(start, SCHEMA.indexOf('\n);', start) + 3);
};
const OLD_REGISTER = block('followup_status').replace(/\n {2}balance numeric\(14,2\),[^\n]*/, '');
if (OLD_REGISTER === block('followup_status')) throw new Error('the schema no longer declares balance on the register');
const day = n => `((current_date - ${n}))`;
const row = (ref, type, n, balance, at, team = 'T1') =>
  `('${ref}','${type}',${day(n)},${balance === null ? 'null' : balance},now() - interval '${at} minutes','${team}')`;
const SETUP = [
  'create table teams (team text primary key)', "insert into teams (team) values ('T1'), ('T2')",
  block('defaulter_snapshots').replace(/\n\)\s*;$/, '\n)'), OLD_REGISTER.replace(/\n\)\s*;$/, '\n)'),
  'create index idx_def_snap_date_type on defaulter_snapshots(snapshot_date, snapshot_type)',
  `insert into followup_status (ref, team, status, arrears) values
     ('A','T1','Defaulter',10000), ('B','T1','Defaulter',10000), ('C','T1',null,null), ('D','T1','Chronic',5000),
     ('E','T1','Defaulter',7000), ('F','T1','Defaulter',3000), ('G','T2','Expired',null), ('H','T1','Defaulter',1000)`,
  `insert into defaulter_snapshots (ref, snapshot_type, snapshot_date, balance, created_at, team) values
     ${[row('A', 'current', 0, 50000, 1), row('A', 'current', 1, 60000, 1500),
        row('B', 'current', 0, 30000, 300), row('B', 'current', 0, 31000, 5),
        row('C', 'current', 0, 80000, 1),
        row('D', 'initial', 0, 1, 1), row('D', 'current', 3, 40000, 4320),
        row('E', 'current', 10, 70000, 14400),
        row('F', 'current', 0, null, 1),
        row('G', 'current', 0, 90000, 1, 'T2'),
        row('H', 'current', 0, 1000, 1), row('H', 'current', 1, 9999, 1500),
        row('Z', 'current', 0, 5, 1)].join(', ')}`,
];
const WANT = { A: '50000.00', B: '31000.00', C: '', D: '40000.00', E: '', F: '', G: '90000.00', H: '1000.00' };
const fresh = () => {
  try { sh(`drop database if exists ${DB}`, 'postgres'); } catch (e) { /* none */ }
  sh(`create database ${DB}`, 'postgres');
  sh(SETUP.join(';\n') + ';', DB);
};
const run = text => sh(text, DB).split('\n').filter(Boolean);
const balances = () => Object.fromEntries(sh('select ref, coalesce(balance::text, \'\') from followup_status order by ref', DB).split('\n').filter(Boolean).map(l => l.split('|')));
const columns = () => sh("select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'followup_status' and column_name = 'balance'", DB).trim();
/** Run one text on a fresh book and say what it did: the column, every balance and the answer it printed. */
const outcome = text => {
  fresh();
  let printed, error = null;
  try { printed = run(text); } catch (e) { error = String(e.stderr || e.message).split('\n')[0]; return { error }; }
  return { column: columns(), balances: balances(), printed };
};
const good = o => !o.error && o.column === '1' && JSON.stringify(o.balances) === JSON.stringify(WANT) && JSON.stringify(o.printed) === JSON.stringify(['7|5']);

const first = outcome(FILE);
check(!first.error, 'the file runs' + (first.error ? ': ' + first.error : ''));
if (!first.error) {
  check(first.column === '1', 'the column is added');
  for (const ref of Object.keys(WANT)) check(first.balances[ref] === WANT[ref], `customer ${ref}: ${first.balances[ref] || '(blank)'} (expected ${WANT[ref] || '(blank)'})`);
  check(JSON.stringify(first.printed) === JSON.stringify(['7|5']), 'it prints seven on the list and five with a balance: ' + JSON.stringify(first.printed));
  const before = JSON.stringify(balances());
  const again = run(FILE);
  check(JSON.stringify(balances()) === before && JSON.stringify(again) === JSON.stringify(['7|5']), 'a second run changes nothing and prints the same');
}

/* THE BREAKS. Each is the file with one thing wrong; a book that reads the same as the good one means the break was not caught. */
const breaks = [
  ['an initial row is read too', s => s.replace("where snapshot_type = 'current' and ", 'where ')],
  ['rows older than the window are read', s => s.replace('current_date - 7', 'current_date - 30')],
  ['the older of two uploads of a day wins', s => s.replace('snapshot_date desc, created_at desc', 'snapshot_date desc, created_at asc')],
  ['the older day wins', s => s.replace('snapshot_date desc', 'snapshot_date asc')],
  ['a customer who left the file is filled', s => s.replace(' and (f.status is not null or f.arrears is not null)', '')],
  ['a blank balance overwrites', s => s.replace(' and s.balance is not null', '')],
  ['the column is not added', s => s.replace('alter table public.followup_status add column if not exists balance numeric(14,2);', '')],
  ['the count counts everybody', s => s.replace('from public.followup_status where status is not null or arrears is not null;', 'from public.followup_status;')],
  ['the count of balances is the count of customers', s => s.replace('count(balance) as with_a_balance', 'count(*) as with_a_balance')],
];
let built = 0, caught = 0;
for (const [name, broke] of breaks) {
  const text = broke(FILE);
  if (text === FILE) { check(false, 'a break did not apply: ' + name); continue; }
  built++;
  const o = outcome(text);
  /* A blank balance overwriting only shows on a book where a row already carries one, so that break is read on a second run over a filled book. */
  let good2 = good(o);
  if (name === 'a blank balance overwrites' && good2) {
    sh("update followup_status set balance = 123 where ref = 'F'", DB);
    run(text);
    good2 = balances().F === '123.00';
  }
  if (!good2) caught++;
  check(!good2, `break caught: ${name}${o.error ? ' (the database refused it)' : ''}`);
}
check(built === breaks.length && caught === built, `all ${breaks.length} breaks were built and caught`);
try { sh(`drop database if exists ${DB}`, 'postgres'); } catch (e) { /* leave it */ }
console.log(failed ? `\n${failed} check(s) FAILED` : '\nall checks passed');
process.exit(failed ? 1 : 0);
