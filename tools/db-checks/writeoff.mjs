/* THE WRITE-OFF TABLES -- db/RUN-ME-094, run for real on a PostgreSQL.

     "I need a nav to list all defaulters who have their chronic date column more than last 18 months so that in the normal defaulter customer cards - people can
      choose/tick and add custom comments to - so as to collect report of writing off defaulters from there. Also one can add attachment." -- the owner, 29 Nov 2026
      (handbook Part 175)

   db/RUN-ME-094 makes the two tables the Write-off tab writes to (api/_lib/writeoff.js). It is pasted by hand into the live book's SQL editor, as ONE transaction. It passes
   only when:
     1. THE BOOK IS THE REAL ONE: the whole of db/schema.sql in a scratch database, and a plain role standing for the public API's own (hope_app: no BYPASSRLS).
     2. THE FILE RUNS as one transaction (psql -1, as the editor does) and answers ONE row: no case, no paper yet, the table is there.
     3. IT CAN BE RUN AGAIN: nothing is lost (a case written between the two runs is still there, and so is its paper), nothing fails.
     4. THE ROWS THE APP WRITES ARE ACCEPTED, inserted the way PostgREST inserts (json_populate_record from a JSON object), with the exact keys writeoff.js sends: a case
        with all seven reasons, with none, with a comment; a paper of each of the three kinds; a case that is confirmed.
     5. WHAT THE APP MUST NEVER STORE IS REFUSED BY THE TABLE ITSELF: a reason that is not 1 to 7, a comment of 4,001 characters, a kind of file that is not a JPEG, a PNG or a
        PDF, a paper of no bytes or of a megabyte, a paper with no name, a paper of a case that is not there.
     6. A CASE TAKES ITS PAPERS WITH IT: deleting the case deletes them (on delete cascade), and nothing else is touched.
     7. THE READS THE APP MAKES ARE SERVED BY AN INDEX: a team's cases (the scope), a case's papers.
     8. NOBODY BUT THE SERVER READS IT: row security is on, no policy exists, and the plain API role sees no row although it holds SELECT.
     9. THE UNDO LINE removes both.
    10. EVERY ONE of a list of deliberate breaks of the file makes a check fail.

       PGHOST=/var/run/postgresql PGUSER=postgres node tools/db-checks/writeoff.mjs

   It makes, uses and drops its own scratch databases and its role. NEVER point it at the live book. Exit code 0 = the file did what it says. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const FILE = rd('db/RUN-ME-094-write-off.sql');
const SCHEMA = rd('db/schema.sql');
const env = process.env;
const run = (sql, db, one = false) => execFileSync('psql', ['-X', '-q', '-At', '-F', ' | ', '-v', 'ON_ERROR_STOP=1', ...(one ? ['-1'] : []), '-d', db, '-f', '-'], { input: sql, env, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
const tryRun = (sql, db, one = true) => { try { return { out: run(sql, db, one) }; } catch (e) { return { err: String(e.stderr || e.message) }; } };
const had = run("select count(*) from pg_roles where rolname = 'hope_app'", 'postgres').trim() === '1';
if (!had) run('create role hope_app nologin', 'postgres');

/** The rows writeoff.js writes, as JSON: the keys the module sends, nothing else. */
const CASE = { ref: '4231948032', team: 'KONGOWE', full_name: 'MARY MWITA', contact: '0712000111', arrears: 15500, balance: 120000, chronic_date: '2025-03-02', reasons: [1, 3], comment: 'Amefariki, cheti kimeletwa.', marked_by: 'JUMA G', updated_by: 'JUMA G' };
const CASES = [
  CASE,
  { ...CASE, ref: '4231948033', reasons: [1, 2, 3, 4, 5, 6, 7] },
  { ...CASE, ref: '4231948034', reasons: [], comment: null },
  { ...CASE, ref: '4231948035', team: null, full_name: null, contact: null, arrears: null, balance: null, chronic_date: null },
  { ...CASE, ref: '4231948036', confirmed_at: '2026-11-30T09:00:00Z', confirmed_by: 'ADMIN', confirmed_arrears: 15500, confirmed_note: 'Imeidhinishwa na bodi.' },
];
const FILES = [
  { ref: '4231948032', name: 'cheti.jpg', mime: 'image/jpeg', bytes: 123456, data: '/9j/4AAQSkZJRg==', uploaded_by: 'JUMA G' },
  { ref: '4231948032', name: 'hukumu.png', mime: 'image/png', bytes: 2048, data: 'iVBORw0KGgo=', uploaded_by: 'JUMA G' },
  { ref: '4231948032', name: 'barua.pdf', mime: 'application/pdf', bytes: 999999, data: 'JVBERi0xLjQ=', uploaded_by: 'JUMA G' },
];
/** One row, as PostgREST inserts it: the columns named are the keys of the JSON object, every other column takes its default. */
const insertOne = (table, row) => { const cols = Object.keys(row).join(', ');
  return 'insert into public.' + table + ' (' + cols + ') select ' + cols + ' from json_populate_record(null::public.' + table + ", '" + JSON.stringify(row).replace(/'/g, "''") + "'::json);"; };

/** Runs every check against a book where `file` has been run; returns the names of the checks that FAILED. */
function checks(file, DB, say) {
  const failed = [];
  const check = (ok, what) => { if (!ok) failed.push(what); if (say) console.log((ok ? 'ok    ' : 'FAIL  ') + what); };
  run('drop database if exists ' + DB, 'postgres'); run('create database ' + DB, 'postgres');
  try {
    run(SCHEMA, DB);
    run('grant usage on schema public to hope_app;', DB);
    // 2. one transaction, one row
    const first = tryRun(file, DB);
    check(!first.err && first.out.trim() === '0 | 0 | t', 'run as one transaction the file answers one row: no case, no paper yet, the table is there' + (first.err ? ' [' + first.err.slice(0, 160).replace(/\s+/g, ' ') + ']' : ' [' + (first.out || '').trim() + ']'));
    if (first.err) return failed;
    const g = tryRun('grant select, insert, update, delete on public.writeoff_cases, public.writeoff_files to hope_app;', DB);
    check(!g.err, 'the two tables the app writes (writeoff_cases, writeoff_files) exist after the file');
    if (g.err) return failed;
    // 4. the rows the app writes
    const insC = tryRun(CASES.map(r => insertOne('writeoff_cases', r)).join('\n'), DB, false);
    check(!insC.err, 'the five cases the app writes (two reasons, all seven, none, a case with nothing known of the customer, a confirmed one) are accepted' + (insC.err ? ' [' + insC.err.slice(0, 200).replace(/\s+/g, ' ') + ']' : ''));
    if (insC.err) return failed;
    const insF = tryRun(FILES.map(r => insertOne('writeoff_files', r)).join('\n'), DB, false);
    check(!insF.err, 'a paper of each of the three kinds (a JPEG, a PNG, a PDF of 999,999 bytes) is accepted' + (insF.err ? ' [' + insF.err.slice(0, 200).replace(/\s+/g, ' ') + ']' : ''));
    if (insF.err) return failed;
    check(run('select count(*) from public.writeoff_cases', DB).trim() === '5' && run('select count(*) from public.writeoff_files', DB).trim() === '3', 'five cases and three papers are there');
    check(run("select reasons::text from public.writeoff_cases where ref = '4231948033'", DB).trim() === '{1,2,3,4,5,6,7}', 'the reasons come back as the numbers ticked, in order');
    check(run("select count(*) from public.writeoff_files where id is not null and uploaded_at is not null", DB).trim() === '3', 'every paper has its own id and its time');
    check(run("select count(*) from public.writeoff_cases where marked_at is not null and updated_at is not null and confirmed_at is null and ref <> '4231948036'", DB).trim() === '4', 'every case has the time it was marked, and only the confirmed one is confirmed');
    // 5. what the table itself refuses
    const refuse = (what, sql, re) => { const r = tryRun(sql, DB, false); check(!!r.err && re.test(r.err), what + (r.err ? '' : ' [it was ACCEPTED]')); };
    refuse('a reason that is not 1 to 7 is refused (8)', insertOne('writeoff_cases', { ...CASE, ref: 'x8', reasons: [8] }), /check constraint|violates/i);
    refuse('a reason that is not 1 to 7 is refused (0)', insertOne('writeoff_cases', { ...CASE, ref: 'x0', reasons: [0] }), /check constraint|violates/i);
    refuse('a comment of 4,001 characters is refused', insertOne('writeoff_cases', { ...CASE, ref: 'xc', comment: 'a'.repeat(4001) }), /check constraint|violates/i);
    check(!tryRun(insertOne('writeoff_cases', { ...CASE, ref: 'xd', comment: 'a'.repeat(4000) }), DB, false).err, 'a comment of exactly 4,000 characters is accepted');
    refuse('a case with no REF is refused', insertOne('writeoff_cases', { ...CASE, ref: null }), /null value|not-null/i);
    refuse('a case written twice for one REF is refused (the REF is the key)', insertOne('writeoff_cases', CASE), /duplicate key|unique/i);
    refuse('a paper that is a GIF is refused', insertOne('writeoff_files', { ...FILES[0], mime: 'image/gif' }), /check constraint|violates/i);
    refuse('a paper that is an executable is refused', insertOne('writeoff_files', { ...FILES[0], mime: 'application/x-msdownload' }), /check constraint|violates/i);
    refuse('a paper of no bytes is refused', insertOne('writeoff_files', { ...FILES[0], bytes: 0 }), /check constraint|violates/i);
    refuse('a paper of a megabyte and a byte is refused', insertOne('writeoff_files', { ...FILES[0], bytes: 1000001 }), /check constraint|violates/i);
    check(!tryRun(insertOne('writeoff_files', { ...FILES[0], bytes: 1000000 }), DB, false).err, 'a paper of exactly 1,000,000 bytes is accepted');
    refuse('a paper with no name is refused', insertOne('writeoff_files', { ...FILES[0], name: '' }), /check constraint|violates/i);
    refuse('a paper with no data is refused', insertOne('writeoff_files', { ...FILES[0], data: null }), /null value|not-null/i);
    refuse('a paper of a case that is not there is refused', insertOne('writeoff_files', { ...FILES[0], ref: 'nobody' }), /foreign key|violates/i);
    // 3. again
    const between = tryRun("insert into public.writeoff_cases (ref, team) values ('between', 'KONGOWE');", DB, false);
    check(!between.err, 'a case that names only its REF is accepted: the reasons, the times come from the table');
    check(run("select coalesce(reasons::text, 'NULL') from public.writeoff_cases where ref = 'between'", DB).trim() === '{}', 'and its reasons are {} (nothing ticked), never null');
    const n = run('select count(*) from public.writeoff_cases', DB).trim();
    const nf = run('select count(*) from public.writeoff_files', DB).trim();
    const again = tryRun(file, DB);
    check(!again.err && again.out.trim() === n + ' | ' + nf + ' | t', 'run again it fails nothing and loses nothing: ' + n + ' cases and ' + nf + ' papers, one case written between the two runs' + (again.err ? ' [' + again.err.slice(0, 120).replace(/\s+/g, ' ') + ']' : ' [' + (again.out || '').trim() + ']'));
    // 6. the cascade
    const del = tryRun("delete from public.writeoff_cases where ref = '4231948032';", DB);
    check(!del.err && run("select count(*) from public.writeoff_files where ref = '4231948032'", DB).trim() === '0', 'deleting a case deletes its papers' + (del.err ? ' [it was REFUSED: ' + del.err.slice(0, 100).replace(/\s+/g, ' ') + ']' : ''));
    check(run('select count(*) from public.writeoff_cases', DB).trim() === String(+n - (del.err ? 0 : 1)) && !del.err, 'and only that case');
    if (del.err) { run("delete from public.writeoff_files where ref = '4231948032'; delete from public.writeoff_cases where ref = '4231948032';", DB); }
    // 7. the reads the app makes
    run("insert into public.writeoff_files (ref, name, mime, bytes, data) values ('4231948033', 'a.pdf', 'application/pdf', 10, 'JVBERi0=');", DB);
    const plan = q => run('set enable_seqscan = off; explain (costs off) ' + q, DB);
    check(/idx_writeoff_cases_team/.test(plan("select ref from public.writeoff_cases where team in ('KONGOWE', 'MBAGALA')")), 'a team\'s cases (the scope the list is read with) are found by idx_writeoff_cases_team');
    check(/idx_writeoff_files_ref/.test(plan("select id from public.writeoff_files where ref in ('4231948033')")), 'a case\'s papers are found by idx_writeoff_files_ref');
    check(run("select count(*) from pg_index i join pg_class c on c.oid = i.indexrelid where i.indrelid in ('public.writeoff_cases'::regclass, 'public.writeoff_files'::regclass) and i.indisvalid and c.relname in ('idx_writeoff_cases_team', 'idx_writeoff_files_ref')", DB).trim() === '2', 'both indexes are valid');
    // 8. nobody but the server
    check(run("select count(*) from pg_class where oid in ('public.writeoff_cases'::regclass, 'public.writeoff_files'::regclass) and relrowsecurity", DB).trim() === '2', 'row security is on for both');
    check(run("select count(*) from pg_policies where tablename in ('writeoff_cases', 'writeoff_files')", DB).trim() === '0', 'and no policy exists');
    check(run('set role hope_app; select (select count(*) from public.writeoff_cases) + (select count(*) from public.writeoff_files);', DB).trim().split('\n').pop() === '0', 'the API\'s own role holds SELECT and sees no row of either');
    check(+run('select count(*) from public.writeoff_cases', DB).trim() > 0, 'while the server (the owner of the tables) sees them');
    // 9. the undo
    const undo = tryRun('drop table public.writeoff_files; drop table public.writeoff_cases;', DB);
    check(!undo.err && run("select to_regclass('public.writeoff_cases') is null and to_regclass('public.writeoff_files') is null", DB).trim() === 't', 'the undo line removes both');
  } finally {
    run('drop database if exists ' + DB, 'postgres');
  }
  return failed;
}

const real = checks(FILE, 'hope_writeoff', true);
let broken = 0, missed = 0;
const BREAKS = [
  ['row security off on the cases', f => f.replace('alter table public.writeoff_cases enable row level security;\n', '')],
  ['row security off on the papers', f => f.replace('alter table public.writeoff_files enable row level security;\n', '')],
  ['a policy that lets everybody read the papers', f => f.replace('alter table public.writeoff_files enable row level security;\n', 'alter table public.writeoff_files enable row level security;\ncreate policy open_read on public.writeoff_files for select using (true);\n')],
  ['reasons are not limited to 1 to 7', f => f.replace(" check (reasons <@ array[1,2,3,4,5,6,7]::smallint[])", '')],
  ['reasons may reach 8', f => f.replace('array[1,2,3,4,5,6,7]::smallint[]', 'array[1,2,3,4,5,6,7,8]::smallint[]')],
  ['the comment has no length limit', f => f.replace(' check (char_length(comment) <= 4000)', '')],
  ['the comment limit is 3,999', f => f.replace('char_length(comment) <= 4000', 'char_length(comment) <= 3999')],
  ['any kind of file is accepted', f => f.replace(" check (mime in ('image/jpeg', 'image/png', 'application/pdf'))", '')],
  ['a GIF is accepted too', f => f.replace("'application/pdf'))", "'application/pdf', 'image/gif'))")],
  ['a paper of no bytes is accepted', f => f.replace('bytes between 1 and 1000000', 'bytes between 0 and 1000000')],
  ['a paper of any size is accepted', f => f.replace(' check (bytes between 1 and 1000000)', '')],
  ['the paper limit is 999,999', f => f.replace('bytes between 1 and 1000000', 'bytes between 1 and 999999')],
  ['a paper may have no name', f => f.replace('name text not null check (char_length(name) between 1 and 160),', 'name text,')],
  ['a paper of a case that is not there is accepted', f => f.replace(' references public.writeoff_cases(ref) on delete cascade', '')],
  ['deleting a case leaves its papers (no cascade)', f => f.replace(' on delete cascade', '')],
  ['the REF is not the key', f => f.replace('ref text primary key,', 'ref text,')],
  ['the reasons may be empty of a default (null)', f => f.replace("reasons smallint[] not null default '{}'", 'reasons smallint[]')],
  ['the paper may have no data', f => f.replace('data text not null,', 'data text,')],
  ['no index by team', f => f.replace(/create index if not exists idx_writeoff_cases_team[^\n]*\n/, '')],
  ['no index by REF on the papers', f => f.replace(/create index if not exists idx_writeoff_files_ref[^\n]*\n/, '')],
  ['not safe to run again (cases)', f => f.replace('create table if not exists public.writeoff_cases', 'create table public.writeoff_cases')],
  ['not safe to run again (papers)', f => f.replace('create table if not exists public.writeoff_files', 'create table public.writeoff_files')],
  ['a column the app writes is missing (confirmed_arrears)', f => f.replace('confirmed_arrears numeric(14,2),\n', '')],
  ['a column the app writes is missing (comment)', f => f.replace(/comment text check[^\n]*\n/, '')],
  ['the table is named otherwise', f => f.replace(/public\.writeoff_cases/g, 'public.writeoff_case')],
  ['the proof answers nothing', f => f.replace(/select \(select count\(\*\) from public\.writeoff_cases\)[\s\S]*?table_exists;\n/, '')],
  ['the paper id is not generated', f => f.replace('id uuid primary key default gen_random_uuid(),', 'id uuid primary key,')],
  ['the tables are made for the wrong people to write', f => f.replace('alter table public.writeoff_cases enable row level security;\n', 'alter table public.writeoff_cases enable row level security;\ngrant all on public.writeoff_cases to public;\ncreate policy w on public.writeoff_cases for all using (true) with check (true);\n')],
];
for (const [name, edit] of BREAKS) {
  const text = edit(FILE);
  if (text === FILE) { console.log('FAIL  the break "' + name + '" changed nothing'); missed++; continue; }
  const failed = checks(text, 'hope_writeoff_b', false);
  broken++;
  if (failed.length) console.log('ok    break caught: ' + name + ' (' + failed.length + ' check' + (failed.length > 1 ? 's' : '') + ')');
  else { console.log('FAIL  break NOT caught: ' + name); missed++; }
}
if (!had) run('drop role if exists hope_app', 'postgres');
console.log(real.length + ' checks failed on the real file; ' + broken + ' breaks run, ' + missed + ' missed');
process.exit(real.length || missed ? 1 : 0);
