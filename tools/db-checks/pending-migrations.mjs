#!/usr/bin/env node
/* THE OWNER'S LIST OF WHICH MIGRATION FILES ARE ALREADY RUN -- db/RUN-ME-109-pending-migrations-read-only.sql (docs/HANDOFF.md Parts 226 and 261).

     "By next week you'll give analysis sql to check progress of all what you need to see" -- the owner, 12 Dec 2026, item 25

   The file is handed to the owner to run on the live book, and it answers one row for each of the twenty-six migration files since RUN-ME-104 that
   change the book: APPLIED, STILL PENDING, PARTLY or CANNOT TELL, and what is missing. It passes here only when:
     1. ITS ANSWER IS THE MODEL'S, in a hand-worked book and an empty one (both written out below, line by line) and in more than a hundred books of a
        scratch database in all: nothing made, everything made, each file made alone, each object left out of an otherwise finished book (and the
        columns that hang on it), the nightly job under six states of the job table (no job table, an empty one, only other jobs, the job, the job
        twice, the job spelt in another case), a second schema that holds every one of the names and must not count, and thirty books of objects
        drawn at random. The model is tools/db-checks/pending-migrations-model.mjs: written from the migration files, never from this file's SQL.
     2. WHAT EACH ROW SAYS IT ADDS names every object the model checks for that file, and the file that leaves nothing behind says so.
     3. IT NEVER PRINTS A CODE OR A NAME: the book holds a sign-in code and a name as markers (XQ-...) that are searched for in every answer.
     4. IT CHANGES NOTHING: the book's catalog has the same fingerprint after every run, and a write spliced in before the commit is refused.
     5. EVERY ONE of the deliberate breaks below changes the answer of one of the books, or is refused by the database, or (the one that takes the
        read only wrapper off) lets the spliced write through.

       PGHOST=/var/run/postgresql PGPORT=5432 PGUSER=postgres node tools/db-checks/pending-migrations.mjs

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did what it says. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { ALL, BASE_TABLES, FILES, JOB, bare, closure, expand, expectedRows, kindOf, restOf } from './pending-migrations-model.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = fs.readFileSync(ROOT + '/db/RUN-ME-109-pending-migrations-read-only.sql', 'utf8');
const DB = 'hope_pending_migrations_check';
const HOST = process.env.PGHOST || '/var/run/postgresql';
const PORT = process.env.PGPORT || '5432';
const USER = process.env.PGUSER || 'postgres';
const sh = (sql, db) => execFileSync('psql', ['-X', '-q', '-h', HOST, '-p', PORT, '-U', USER, '-At', '-F', '\x1f', '-v', 'ON_ERROR_STOP=1', '-d', db, '-c', sql],
  { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 24 });
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); };

/* THE STATES OF THE JOB TABLE. pg_cron keeps its jobs in cron.job; a plain table of the same name and the three columns the file reads stands in for it. */
const CRONS = ['none', 'empty', 'other', 'job', 'job2', 'case'];
const jobIsThere = cron => cron === 'job' || cron === 'job2';
const CRON_SQL = {
  none: '',
  empty: 'create schema cron; create table cron.job (jobid int, jobname text, schedule text);',
  other: "create schema cron; create table cron.job (jobid int, jobname text, schedule text); insert into cron.job values (1, 'nightly-vacuum', '0 3 * * *'), (2, null, '0 4 * * *');",
  job: "create schema cron; create table cron.job (jobid int, jobname text, schedule text); insert into cron.job values (1, 'nightly-vacuum', '0 3 * * *'), (2, 'points-keep-calls', '30 23 * * *');",
  job2: "create schema cron; create table cron.job (jobid int, jobname text, schedule text); insert into cron.job values (1, 'points-keep-calls', '30 23 * * *'), (2, 'points-keep-calls', '30 23 * * *');",
  case: "create schema cron; create table cron.job (jobid int, jobname text, schedule text); insert into cron.job values (1, 'Points-Keep-Calls', '30 23 * * *'), (2, 'points-keep-calls ', '30 23 * * *');",
};

/* A BOOK: the objects of the model that it holds, the state of its job table, and whether a second schema holds a copy of every name. */
const book = (name, names, cron, { decoy = false, literal = null } = {}) => {
  const present = closure(new Set(names));
  if (jobIsThere(cron)) present.add(JOB); else present.delete(JOB);
  return { name, present, cron, decoy, literal };
};
const setupSql = c => {
  const out = ['drop schema if exists public cascade', 'create schema public', 'drop schema if exists cron cascade', 'drop schema if exists decoy cascade',
    'create table public.access_codes (code text, name text)', "insert into public.access_codes (code, name) values ('XQ-CODE-1', 'XQ-NAME-1')",
    'create table public.imprest_requests (id int)', 'create table public.imprest_retirements (id int)', 'create table public.staff_registry (id int)', 'create table public.followup_status (id int)'];
  const objs = [...c.present];
  for (const n of objs) if (kindOf(n) === 'table') out.push(`create table public.${restOf(n)} (id int)`);
  for (const n of objs) if (kindOf(n) === 'column') { const [t, col] = restOf(n).split('.'); out.push(`alter table public.${t} add column ${col} text`); }
  for (const n of objs) if (kindOf(n) === 'function') out.push(`create function public.${restOf(n)}() returns int language sql as 'select 1'`);
  if (CRON_SQL[c.cron]) out.push(CRON_SQL[c.cron].replace(/;\s*$/, ''));
  if (c.decoy) {
    out.push('create schema decoy');
    const cols = {};
    for (const t of BASE_TABLES) cols[t] = [];
    for (const n of ALL) if (kindOf(n) === 'table') cols[restOf(n)] = cols[restOf(n)] || [];
    for (const n of ALL) if (kindOf(n) === 'column') { const [t, col] = restOf(n).split('.'); (cols[t] = cols[t] || []).push(col); }
    for (const [t, cs] of Object.entries(cols)) out.push(`create table decoy.${t} (${['id int', ...cs.map(x => x + ' text')].join(', ')})`);
    for (const n of ALL) if (kindOf(n) === 'function') out.push(`create function decoy.${restOf(n)}() returns int language sql as 'select 1'`);
  }
  return out.join(';\n') + ';';
};
/** A fingerprint of the book's catalog (every table, column and function outside the system schemas, and every job): the same before and after a read. */
const SUMS = cron => `select md5(string_agg(x, '|' order by x)) from (
select 'class ' || n.nspname || '.' || c.relname || ' ' || c.relkind::text as x from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname not in ('pg_catalog', 'information_schema', 'pg_toast')
union all select 'column ' || n.nspname || '.' || c.relname || '.' || a.attname from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname not in ('pg_catalog', 'information_schema', 'pg_toast') and a.attnum > 0 and not a.attisdropped
union all select 'function ' || n.nspname || '.' || p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname not in ('pg_catalog', 'information_schema')
${cron !== 'none' ? "union all select 'job ' || coalesce(jobname, '-') || ' ' || jobid from cron.job" : ''}
) t;`;
const parse = out => out.split('\n').filter(Boolean).map(l => { const [file, adds, state, missing] = l.split('\x1f'); return { file, adds, state, missing }; });
const first = e => String((e && (e.stderr || e.message)) || e).split('\n').filter(Boolean)[0].slice(0, 110);

/** What is wrong with an answer, against the answer the model (or the hand) gives for the book: empty when there is nothing. */
function problems(rows, want) {
  const bad = [];
  if (rows.length !== want.length) bad.push(`${rows.length} rows, expected ${want.length}`);
  want.forEach((w, i) => {
    const r = rows[i];
    if (!r) return;
    if (r.file !== w.file) bad.push(`row ${i + 1}: file ${r.file}, expected ${w.file}`);
    if (r.state !== w.state) bad.push(`${w.n}: state "${r.state}", expected "${w.state}"`);
    if (r.missing !== w.missing) bad.push(`${w.n}: missing "${r.missing}", expected "${w.missing}"`);
    const says = FILES[i].makes.length === 0 ? /^only rows/.test(r.adds || '') : FILES[i].makes.every(n => (r.adds || '').includes(bare(n)));
    if (!says) bad.push(`${w.n}: what the row says it adds does not name what the model checks: "${r.adds}"`);
  });
  return bad;
}

/* TWO ANSWERS WORKED OUT BY HAND, line by line, from the migration files: they hold the model itself to account, since the books below are read
   by the model. The first book is mixed (each of the four states, a file with one of two objects, a column that is there on a table that is not
   finished, the job table with only other jobs); the second is an empty book, where every list of what is missing is in full and in order. */
const HAND_NAMES = ['table accommodation_payouts', 'table followup_photos', 'column imprest_requests.purpose_kind', 'column imprest_requests.scope_kind', 'table imprest_followup_refs',
  'table fo_training', 'column imprest_retirements.officer_feedback', 'column imprest_retirements.customer_feedback', 'column imprest_requests.checked_at',
  'column imprest_requests.checked_by', 'column imprest_requests.check_comment', 'table gmo_link_log', 'table points_call_weeks', 'function points_keep_calls', 'function points_keep_last_week', 'table fleet_fuel_cards'];
const PENDING = 'STILL PENDING: run this file', PARTLY = 'PARTLY: run this file again', CANNOT = 'CANNOT TELL: it only changes rows, safe to run again';
const HAND_WANT = [
  ['104', 'APPLIED', '-'],
  ['105', PENDING, 'table leader_onboarding'],
  ['106', 'APPLIED', '-'],
  ['107', PARTLY, 'column imprest_requests.scope_value'],
  ['110', PARTLY, 'table fo_feedback'],
  ['112', PARTLY, 'column imprest_requests.check_flagged'],
  ['114', PENDING, 'column access_codes.staff_id'],
  ['117', PENDING, 'column followup_photos.imprest_id'],        // the table is there and the column is not: RUN-ME-106's work is done and RUN-ME-117's is not
  ['118', 'APPLIED', '-'],
  ['119', CANNOT, '-'],
  ['121', PENDING, 'table staff_id_dedupe_log'],
  ['123', PARTLY, 'table points_payouts'],
  ['124', PARTLY, 'job points-keep-calls'],                       // both functions are there and the job table holds only other jobs
  ['126', PENDING, 'table staff_change_requests'],
  ['127', PENDING, 'table imprest_self_ticks'],
  ['128', PENDING, 'table recommendations'],
  ['129', PENDING, 'table promotion_cases, table promotion_ratings'],
  ['130', PENDING, 'table bundle_requests'],
  ['131', PENDING, 'table followup_visit_checks'],
  ['132', PENDING, 'column staff_registry.driver_of, table fleet_logs, table fleet_vehicles'],
  ['133', PENDING, 'column followup_status.balance'],
  ['134', CANNOT, '-'],
  ['135', PARTLY, 'column fleet_logs.closed_at, column fleet_logs.closed_by, column fleet_logs.details, column fleet_logs.repair_cost, column fleet_logs.status, function fleet_card_spend'],
  ['137', PENDING, 'table phone_data_use'],
  ['138', PENDING, 'table bonus_weeks'],
  ['139', PENDING, 'table settings_before_139'],
  ['140', PENDING, 'function call_report_rollup_people'],
  ['142', PENDING, 'function call_board_rollup_142'],
];
const EMPTY_WANT = [
  ['104', PENDING, 'table accommodation_payouts'],
  ['105', PENDING, 'table leader_onboarding'],
  ['106', PENDING, 'table followup_photos'],
  ['107', PENDING, 'column imprest_requests.purpose_kind, column imprest_requests.scope_kind, column imprest_requests.scope_value, table imprest_followup_refs'],
  ['110', PENDING, 'table fo_feedback, table fo_training'],
  ['112', PENDING, 'column imprest_requests.check_comment, column imprest_requests.check_flagged, column imprest_requests.checked_at, column imprest_requests.checked_by, column imprest_retirements.customer_feedback, column imprest_retirements.officer_feedback'],
  ['114', PENDING, 'column access_codes.staff_id'],
  ['117', PENDING, 'column followup_photos.imprest_id'],
  ['118', PENDING, 'table gmo_link_log'],
  ['119', CANNOT, '-'],
  ['121', PENDING, 'table staff_id_dedupe_log'],
  ['123', PENDING, 'table points_call_weeks, table points_payouts'],
  ['124', PENDING, 'function points_keep_calls, function points_keep_last_week, job points-keep-calls'],
  ['126', PENDING, 'table staff_change_requests'],
  ['127', PENDING, 'table imprest_self_ticks'],
  ['128', PENDING, 'table recommendations'],
  ['129', PENDING, 'table promotion_cases, table promotion_ratings'],
  ['130', PENDING, 'table bundle_requests'],
  ['131', PENDING, 'table followup_visit_checks'],
  ['132', PENDING, 'column staff_registry.driver_of, table fleet_logs, table fleet_vehicles'],
  ['133', PENDING, 'column followup_status.balance'],
  ['134', CANNOT, '-'],
  ['135', PENDING, 'column fleet_logs.closed_at, column fleet_logs.closed_by, column fleet_logs.details, column fleet_logs.repair_cost, column fleet_logs.status, function fleet_card_spend, table fleet_fuel_cards'],
  ['137', PENDING, 'table phone_data_use'],
  ['138', PENDING, 'table bonus_weeks'],
  ['139', PENDING, 'table settings_before_139'],
  ['140', PENDING, 'function call_report_rollup_people'],
  ['142', PENDING, 'function call_board_rollup_142'],
];
const literal = list => list.map(([n, state, missing], i) => ({ n, file: FILES[i].file, state, missing }));

/* THE BOOKS. The hand-worked ones first, then the ones that tell the most (a second schema, the job table's states), so that a break is caught early. */
const COMBOS = [];
COMBOS.push(book('hand-worked mixed book', HAND_NAMES, 'other', { literal: literal(HAND_WANT) }));
COMBOS.push(book('hand-worked empty book', [], 'none', { literal: literal(EMPTY_WANT) }));
COMBOS.push(book('every name in a second schema, none in public', [], 'none', { decoy: true }));
COMBOS.push(book('a second schema holds the functions, public holds the rest', ALL.filter(n => kindOf(n) !== 'function'), 'job', { decoy: true }));
const noJob = ALL.filter(n => n !== JOB);
for (const cron of ['none', 'empty', 'other', 'case']) COMBOS.push(book(`everything but the job, job table: ${cron}`, noJob, cron));
for (const cron of ['job', 'job2']) COMBOS.push(book(`everything, job table: ${cron}`, ALL, cron));
for (const f of FILES) COMBOS.push({ ...book(`only ${f.n} run`, expand(new Set(f.makes)), f.makes.includes(JOB) ? 'job' : 'none'), present: expand(new Set(f.makes)) });
for (const x of ALL) COMBOS.push(book(`everything but ${x}`, ALL.filter(n => n !== x), x === JOB ? 'other' : 'job'));
const rng = (s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(109);
for (let i = 1; i <= 30; i++) COMBOS.push(book(`drawn at random, no. ${i}`, ALL.filter(() => rng() < 0.5), CRONS[Math.floor(rng() * CRONS.length)], { decoy: rng() < 0.3 }));

/* THE DELIBERATE BREAKS. Each cuts the file in exactly one place (the text it cuts must occur once), and must change the answer of one of the books,
   or be refused by the database; `via: 'splice'` is the one that takes the read only wrapper off, which only the spliced write can show. */
const sub = (s, a, b) => { const parts = s.split(a); if (parts.length !== 2) throw new Error('the text to cut occurs ' + (parts.length - 1) + ' times, not once: ' + a.slice(0, 70)); return parts.join(b); };
const BREAKS = [
  ['a table of another schema counts', s => sub(s, "from information_schema.tables where table_schema = 'public'", 'from information_schema.tables where true')],
  ['a column of another schema counts', s => sub(s, "from information_schema.columns where table_schema = 'public'", 'from information_schema.columns where true')],
  ['a function of another schema counts', s => sub(s, "where s.nspname = 'public'", 'where true')],
  ['the tables are not read', s => sub(s, "select 'table ' || table_name as n from information_schema.tables where table_schema = 'public' union all ", "select 'x' as n where false union all ")],
  ['the columns are not read', s => sub(s, "select 'column ' || table_name || '.' || column_name from information_schema.columns where table_schema = 'public' union all ", '')],
  ['the functions are not read', s => sub(s, "select 'function ' || p.proname from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' union all ", '')],
  ['the job is not read', s => sub(s, " union all select 'job points-keep-calls' where (select n from j) > 0", '')],
  ['the job is always there', s => sub(s, 'where (select n from j) > 0', 'where true')],
  ['one row of the job is not enough', s => sub(s, 'where (select n from j) > 0', 'where (select n from j) > 1')],
  ['the job is looked for under another name', s => sub(s, "%L', 'points-keep-calls')", "%L', 'points-keep-call')")],
  ['the job table is looked for under another name', s => sub(s, "to_regclass('cron.job') is null", "to_regclass('cron.jobs') is null")],
  ['the job is looked for when there is no job table', s => sub(s, "case when to_regclass('cron.job') is null then 0 else (", 'case when false then 0 else (')],
  ['the job name is matched in any case', s => sub(s, 'where jobname = %L', 'where lower(jobname) = lower(%L)')],
  ['an object is filed under another file', s => sub(s, "('107', 'table imprest_followup_refs')", "('110', 'table imprest_followup_refs')")],
  ['an object is spelt wrong', s => sub(s, "('110', 'table fo_training')", "('110', 'table fo_trainings')")],
  ['an object is left out of its file', s => sub(s, ", ('112', 'column imprest_requests.check_comment')", '')],
  ['the nightly job is no part of its file', s => sub(s, ", ('124', 'job points-keep-calls')", '')],
  ['a column is looked for without its table', s => sub(s, "select 'column ' || table_name || '.' || column_name from", "select 'column ' || column_name from")],
  ['what is there is read as missing', s => sub(s, 'w.name in (select n from h) as ok', 'w.name not in (select n from h) as ok')],
  ['PARTLY reads as APPLIED', s => sub(s, "else 'PARTLY: run this file again' end", "else 'APPLIED' end")],
  ['one object of several is enough to read APPLIED', s => sub(s, 'when count(*) filter (where o.ok) = count(o.file) then', 'when count(*) filter (where o.ok) >= 1 then')],
  ['one object of several reads as nothing there', s => sub(s, 'when count(*) filter (where o.ok) = 0 then', 'when count(*) filter (where o.ok) <= 1 then')],
  ['a file that leaves nothing behind reads as applied', s => sub(s, "case when count(o.file) = 0 then 'CANNOT TELL: it only changes rows, safe to run again' when", 'case when')],
  ['a word of the answer is another word', s => sub(s, "then 'APPLIED' when", "then 'DONE' when")],
  ['a file with nothing to read has no row', s => sub(s, 'from d left join o on', 'from d join o on')],
  ['a row is filed under a number that is not its own', s => sub(s, "('112', 'RUN-ME-112-imprest-check.sql'", "('113', 'RUN-ME-112-imprest-check.sql'")],
  ['the words of a row do not say what the file adds', s => sub(s, "'table accommodation_payouts: weekly accommodation, marked paid or not'", "'weekly accommodation, marked paid or not'")],
  ['the files are not in order', s => sub(s, 'order by d.name collate "C";', 'order by d.name collate "C" desc;')],
  ['what is missing is not in order', s => sub(s, 'order by o.name collate "C") filter', 'order by o.name collate "C" desc) filter')],
  ['what is missing lists what is there', s => sub(s, 'filter (where not o.ok)', 'filter (where o.ok)')],
  ['nothing missing reads another word', s => sub(s, "'-') as missing", "'none') as missing")],
  ['a column of the group by is left out', s => sub(s, 'group by d.name, d.adds order by', 'group by d.name order by')],
  ['the read only wrapper is taken off', s => sub(s, 'begin read only;', 'begin;'), 'splice'],
].map(([what, cut, via]) => ({ what, cut, via: via || 'answer' }));
for (const b of BREAKS) { b.text = b.cut(FILE); if (b.text === FILE) { failed++; console.log('FAIL  break could not be built: ' + b.what); } }

/** A write spliced in before the commit: the database must refuse it (a read only transaction). True when it is refused. */
const spliceRefused = text => {
  try { sh(text.replace(/^commit;/m, 'create table public.should_not_exist (id int);\ncommit;'), DB); return false; } catch (e) { return /read-only transaction/i.test(String(e.stderr || e.message || e)); }
};

sh(`drop database if exists ${DB};`, 'postgres');
sh(`create database ${DB};`, 'postgres');

/* THE MODEL, held to the two hand-worked answers. */
for (const c of COMBOS.filter(x => x.literal)) {
  const m = expectedRows(c.present);
  check(JSON.stringify(m) === JSON.stringify(c.literal), `the model gives the answer worked out by hand: ${c.name}`);
  if (JSON.stringify(m) !== JSON.stringify(c.literal)) m.forEach((r, i) => { if (JSON.stringify(r) !== JSON.stringify(c.literal[i])) console.log('      model ' + JSON.stringify(r) + '\n      hand  ' + JSON.stringify(c.literal[i])); });
}

/* EVERY BOOK: the file's answer is the model's, the book is unchanged, and no marker is in the answer. Each break is run on the book as well, until one
   of the books catches it. */
const caught = new Map();
let said = '', unchanged = 0, wrongBooks = 0;
for (const c of COMBOS) {
  sh(setupSql(c), DB);
  const sums = sh(SUMS(c.cron), DB);
  const want = c.literal || expectedRows(c.present);
  let rows = [], bad;
  try { const out = sh(FILE, DB); said += out; rows = parse(out); bad = problems(rows, want); } catch (e) { bad = ['the database refused it: ' + first(e)]; }
  if (bad.length) { wrongBooks++; check(false, `book "${c.name}"`); bad.slice(0, 4).forEach(l => console.log('      ' + l)); }
  if (sh(SUMS(c.cron), DB) === sums) unchanged++; else check(false, `book "${c.name}" was changed by the file`);
  if (bad.length) continue;   // a break is read against a book the real file answered cleanly: else a fault of the real file would "catch" every break
  for (const b of BREAKS) {
    if (caught.has(b.what) || b.via !== 'answer' || b.text === FILE) continue;
    try { const p = problems(parse(sh(b.text, DB)), want); if (p.length) caught.set(b.what, `the answer for "${c.name}" changed: ${p[0].slice(0, 80)}`); } catch (e) { caught.set(b.what, 'the database refused it: ' + first(e)); }
  }
}
check(wrongBooks === 0, `the answer is the model's in all ${COMBOS.length} books (${COMBOS.length * FILES.length} rows), each of the ${FILES.length} files in order, and what each row says it adds names what is checked`);
check(unchanged === COMBOS.length, `the catalog of the book has the same fingerprint after the file in all ${COMBOS.length} books`);
check(!/XQ-/.test(said), 'no sign-in code and no name of the book is in any answer');
const saidLines = said.split('\n').filter(Boolean);
check(saidLines.length === COMBOS.length * FILES.length && saidLines.every(l => l.split('\x1f').length === 4), `every answer is ${FILES.length} rows of four columns`);

/* THE WALL: a write spliced in before the commit is refused. */
sh(setupSql(COMBOS[0]), DB);
check(spliceRefused(FILE), 'a write spliced in before the commit is refused by begin read only');

/* THE BREAKS. */
let built = 0;
for (const b of BREAKS) {
  if (b.text === FILE) continue;
  let how = caught.get(b.what);
  if (b.via === 'splice') { sh(setupSql(COMBOS[0]), DB); if (!spliceRefused(b.text)) how = 'the spliced write got through'; }
  built++;
  check(!!how, `break caught (${how || 'NOT CAUGHT'}): ${b.what}`);
}
check(built === BREAKS.length, `all ${BREAKS.length} breaks were built and run`);

sh(`drop database if exists ${DB};`, 'postgres');
console.log(failed ? `\n${failed} FAILED` : '\nall checks passed');
process.exit(failed ? 1 : 0);
