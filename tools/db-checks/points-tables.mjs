/* THE POINTS TABLES AND THE NIGHTLY KEEP OF THE CALLS -- db/RUN-ME-123 and db/RUN-ME-124, run for real on a PostgreSQL (handbook Part 258).

     "we'll pilot earned points in the next week to determine what amount of bonus to set per points" ... "And points pilot must be complete
      since it's a week+ already" -- the owner, 12 and 21 Dec 2026

   RUN-ME-123 makes the two tables the Points report keeps: points_call_weeks (one row for each officer and week: the calls of a week, kept because the call
   log is deleted after about two weeks) and points_payouts (a row means that Finance marked a person's bonus for a week as paid). RUN-ME-124 keeps each
   finished week of calls BY ITSELF: a function that copies the call board's answer for a week into points_call_weeks, and a nightly job that runs it for
   the last finished week. The files are not believed on a reading: they are run here, as ONE text each, the way the SQL editor sends them.

   THE BOOK IS THE REAL ONE: the whole of db/schema.sql in a scratch database, the call board's four files run first in the order the live book ran them
   (RUN-ME-042, 078, 088, 092), with Supabase's default grants on the API roles. This machine has no pg_cron, so the schema `cron` is a stand-in with
   cron.schedule and cron.unschedule that write into cron.job (the job is read back and its command run, which is all the file needs; pg_cron itself is
   the owner's, and the recorder, RUN-ME-081, already runs on it). It passes only when:
     0. BEFORE: 124 run without 123 stops with an error and creates nothing.
     1. RUN-ME-123: both tables exist after it (the file says 2), with the primary keys the server writes by (week and name; week, role and name); a second
        run changes nothing; row level security is on; service_role may read and write them; anon and authenticated see nothing and write nothing.
     2. RUN-ME-124: runs as one text and again; ONE job named points-keep-calls with the schedule and the command it says; only service_role may call
        the two functions.
     3. THE KEEP: on a book of officers over three weeks, points_keep_calls(week) writes exactly one row for each officer name the board gives for THAT week
        (the name trimmed, a blank name and the board's unknown line left out, the team trimmed), the figures equal the board's own, the week before and the
        week after are not touched; the keep's own guards (two lines of one name added up, a padded name trimmed, empty figures read as nothing) are tried on a
        board made by hand, because the real board never answers two lines of one name; a worked example by hand (1x5 = 1 call) comes out as written; the same week again writes the same rows; calls that came
        late change the row; a NEW officer adds a row; a week the board answers nothing for REMOVES NOTHING and writes nothing; a board without the portfolio
        figures writes nothing; points_keep_last_week() keeps exactly the last finished week of East Africa.
     4. THE FILES AS FILES: under 10,000 characters, plain text, flush-left, with their END lines, and the shape the paste rule holds.
     5. EVERY ONE of a list of deliberate breaks makes a check fail (an SQL error alone does not count as caught).

       PGHOST=/var/run/postgresql PGUSER=postgres node tools/db-checks/points-tables.mjs        (NOBREAKS=1 for the checks alone)

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the files did what they say, and failed when broken. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const F123 = read('db/RUN-ME-123-points.sql');
const F124 = read('db/RUN-ME-124-points-keep-calls-nightly.sql');
const F042 = read('db/RUN-ME-042-call-counting-rule.sql'), F078 = read('db/RUN-ME-078-call-board-rollup.sql'), F088 = read('db/RUN-ME-088-reached-is-a-conversation.sql'), F092 = read('db/RUN-ME-092-calls-are-portfolio-numbers-spoken-to.sql');
const DB = 'hope_points_check';
const admin = process.env.PGDATABASE || 'postgres';
const env = process.env;
/** As the SQL editor sends a script: ONE text, one implicit transaction (-c), every result printed. */
const asEditor = (sql, db = DB) => execFileSync('psql', ['-X', '-q', '-At', '-F', '|', '-v', 'ON_ERROR_STOP=1', '-d', db, '-c', sql], { env, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'pipe'] });
const psql = (sql, db = DB) => execFileSync('psql', ['-X', '-q', '-At', '-F', '|', '-v', 'ON_ERROR_STOP=1', '-d', db, '-f', '-'], { input: sql, env, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'pipe'] });
const q = s => s === null || s === undefined ? 'null' : "'" + String(s).replace(/'/g, "''") + "'";
const errLine = e => String(e.stderr || e.message).split('\n').find(l => /ERROR/.test(l)) || String(e.stderr || e.message).split('\n')[0];
const rowsOf = out => out.trim() ? out.trim().split('\n').map(l => l.split('|')) : [];
const one = (sql, db) => rowsOf(psql(sql, db))[0] || [];
const jsonOf = sql => JSON.parse('[' + psql(`select coalesce(string_agg(row_to_json(t)::text, ','), '') from (${sql}) t`).trim() + ']');
const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

/* ---- the book: call logs over three weeks, made by hand so that the answer is known ---- */
let L;                                                                 // the last finished week's Monday, East Africa: worked out by the DATABASE, as the file does
const dayOf = n => addDays(L, n);
let seq = 0;
const call = (user, officer, team, phone, day, duration, o = {}) => ({ id: 'c' + (++seq), user, officer, team, phone, day, duration, portfolio: true, outcome: 'CONNECTED', ...o });
const book = () => {
  seq = 0;
  return [
    // Juma G: 2 calls (one number on one day is one call, and the same number the next day is another), 5 dials to portfolio numbers, one dial that is no portfolio number
    call('U1', 'Juma G', 'T1', '0712000001', dayOf(0), 30), call('U1', 'Juma G', 'T1', '0712000001', dayOf(0), 40), call('U1', 'Juma G', 'T1', '0712000001', dayOf(1), 20),
    call('U1', 'Juma G', 'T1', '0712000002', dayOf(2), 3), call('U1', 'Juma G', 'T1', '0712000003', dayOf(3), 0, { outcome: 'MISSED' }),
    call('U1', 'Juma G', 'T1', '0712000004', dayOf(4), 10, { portfolio: false }),
    // the same person registered a second time under the name with a blank in front: the board trims the name, so it gives ONE line for Juma G with both registrations in it
    call('U5', ' Juma G', 'T1', '0712000005', dayOf(2), 12),
    call('U2', 'Amina K', 'T2', '0712000006', dayOf(1), 25), call('U2', 'Amina K', 'T2', '0712000006', dayOf(5), 25),
    call('U3', ' Zed ', ' T3 ', '0712000007', dayOf(2), 9),
    call('U4', '', 'T4', '0712000008', dayOf(2), 9),                   // a blank name: the board calls it (unknown): nobody
    // the week before and the week after: never part of this week
    call('U1', 'Juma G', 'T1', '0712000009', dayOf(-7 + 1), 50), call('U6', 'Old Week', 'T1', '0712000010', dayOf(-7 + 2), 50),
    call('U1', 'Juma G', 'T1', '0712000011', dayOf(7 + 1), 50), call('U6', 'New Week', 'T1', '0712000012', dayOf(7 + 2), 50),
  ];
};
const insertSql = rows => 'truncate call_logs;\n' + (rows.length ? 'insert into call_logs (id, user_id, officer, team, phone, ref, duration, portfolio, outcome, category, call_date, direction) values\n'
  + rows.map(r => '(' + [q(r.id), q(r.user), q(r.officer), q(r.team), q(r.phone), 'null', r.duration, r.portfolio, q(r.outcome), 'null', q(r.day), "'OUT'"].join(', ') + ')').join(',\n') + ';\n' : '');
const board = (from, to) => JSON.parse(psql(`select call_board_rollup('${from}', '${to}', '${to}', null::text[])::text;`).trim());
/** What the keep must write for a week, worked out here from the board's own answer (never from the file's SQL). */
const expectedFrom = b => {
  const by = new Map();
  for (const r of (b && Array.isArray(b.w) ? b.w : [])) {
    const n = String(r.name || '').trim();
    if (!n || n.toLowerCase() === '(unknown)' || b.pf !== true) continue;
    const x = by.get(n) || { name: n, team: null, pf_calls: 0, pf_dials: 0, secs: 0 };
    x.pf_calls += r.pfCalls || 0; x.pf_dials += r.pfDials || 0; x.secs += r.duration || 0;
    const t = String(r.team == null ? '' : r.team).trim();
    if (t && (x.team == null || t > x.team)) x.team = t;
    by.set(n, x);
  }
  return [...by.values()].map(x => ({ name: x.name, team: x.team, pf_calls: x.pf_calls, pf_dials: x.pf_dials, talk_secs: Math.round(x.secs) })).sort((a, b) => (a.name < b.name ? -1 : 1));
};
const keptOf = week => jsonOf(`select name, team, pf_calls, pf_dials, talk_secs from public.points_call_weeks where week_start = '${week}' order by name`);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ---- the scratch book ---- */
const setup = () => {
  try { psql('drop database if exists ' + DB, admin); } catch {}
  psql('create database ' + DB + " template template0 encoding 'UTF8'", admin);
  psql(read('db/schema.sql'));
  psql(`do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
-- as Supabase sets up every project: a table or a function made in public is granted to the three API roles by default, so the files' own row level security and revoke are what keep anon out
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
-- service_role bypasses row level security and may read what the call board reads; a table made LATER is not granted to anybody by default here, so a file has to grant for itself
alter role service_role bypassrls;
grant usage on schema public to anon, authenticated, service_role;
grant select on all tables in schema public to service_role;
create index if not exists idx_call_logs_date on call_logs(call_date); create index if not exists idx_call_logs_user on call_logs(user_id);
insert into call_users (user_id, name) values ('U1', 'One'), ('U2', 'Two'), ('U3', 'Three'), ('U4', 'Four'), ('U5', 'Five'), ('U6', 'Six');
alter table call_logs drop constraint if exists call_logs_outcome_check, drop constraint if exists call_logs_category_check;
-- THIS MACHINE HAS NO pg_cron: a stand-in that keeps the jobs where the file reads them back (the same names as pg_cron has: cron.job, cron.schedule, cron.unschedule)
create schema if not exists cron;
create table if not exists cron.job (jobid bigserial primary key, jobname text unique, schedule text not null, command text not null);
create or replace function cron.schedule(job_name text, schedule text, command text) returns bigint language sql as $f$ insert into cron.job (jobname, schedule, command) values (job_name, schedule, command) on conflict (jobname) do update set schedule = excluded.schedule, command = excluded.command returning jobid $f$;
create or replace function cron.unschedule(job_name text) returns boolean language sql as $f$ with d as (delete from cron.job where jobname = job_name returning 1) select exists (select 1 from d) $f$;`);
  psql(F042); psql(F078); psql(F088); psql(F092);
  L = one("select ((date_trunc('week', now() at time zone 'Africa/Dar_es_Salaam'))::date - 7)::text")[0];
  psql(insertSql(book()));
};
const reset123 = () => { try { psql('drop function if exists public.points_keep_last_week(); drop function if exists public.points_keep_calls(date); drop table if exists public.points_call_weeks, public.points_payouts; delete from cron.job;'); } catch {} };
const canDo = (role, sql) => { try { asEditor(`begin; set local role ${role}; ${sql}; rollback;`); return true; } catch { return false; } };

/* ---- the checks, each pushing a line to `f` for anything wrong; used on the files and on every broken copy of them ---- */
const behaviour = (f, label = '') => {
  const note = m => { if (f.length < 14) f.push((label ? label + ': ' : '') + m); };
  const run = (name, sql) => { try { return { out: asEditor(sql), err: null }; } catch (e) { note(name + ' raised: ' + errLine(e)); return { out: '', err: e }; } };
  // THE KEEP, as the file defines it, for the week the book was made for
  const r1 = run('points_keep_calls(week)', `select public.points_keep_calls('${L}')`);
  if (r1.err) return;
  const b = board(L, addDays(L, 6));
  const want = expectedFrom(b);
  if (r1.out.trim() !== String(want.length)) note('the function says it kept ' + r1.out.trim() + ' rows, the board gives ' + want.length + ' officers');
  const got = keptOf(L);
  if (!same(got, want)) note('the kept rows differ from the board: got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want));
  // the worked example, by hand (never from the board): Juma G is 2 calls + 1 on the second registration, 5 + 1 dials; the blank name is nobody; the name is trimmed
  const hand = Object.fromEntries(got.map(r => [r.name, r]));
  if (!(hand['Juma G'] && hand['Juma G'].pf_calls === 3 && hand['Juma G'].pf_dials === 6)) note('worked example: Juma G should be 3 calls and 6 dials (2 + 1, 5 + 1), got ' + JSON.stringify(hand['Juma G']));
  if (!(hand['Amina K'] && hand['Amina K'].pf_calls === 2 && hand['Amina K'].pf_dials === 2)) note('worked example: Amina K should be 2 calls and 2 dials, got ' + JSON.stringify(hand['Amina K']));
  if (!(hand['Zed'] && hand['Zed'].pf_calls === 1 && hand['Zed'].team === 'T3')) note('worked example: the name and the team are trimmed (Zed, T3), got ' + JSON.stringify(hand['Zed']));
  if (got.some(r => !r.name || r.name !== r.name.trim())) note('a row has a blank or untrimmed name');
  if (got.length !== 3) note('the week should have 3 officers, got ' + got.length + ': ' + JSON.stringify(got.map(r => r.name)));
  if (jsonOf(`select 1 from public.points_call_weeks where week_start <> '${L}'`).length) note('a week other than the one asked was written');
  if (!(r1.out.trim() === '3')) note('the function should say 3');
  // the same week again: the same rows
  run('the same week again', `select public.points_keep_calls('${L}')`);
  if (!same(keptOf(L), want)) note('keeping the same week again changed the rows');
  // late calls change the row, a new officer adds one
  psql(insertSql(book().concat([call('U2', 'Amina K', 'T2', '0712000099', dayOf(6), 40), call('U6', 'Nia Late', 'T9', '0712000098', dayOf(6), 40)])));
  run('late calls', `select public.points_keep_calls('${L}')`);
  const late = Object.fromEntries(keptOf(L).map(r => [r.name, r]));
  if (!(late['Amina K'] && late['Amina K'].pf_calls === 3)) note('a call that came late did not change the row: ' + JSON.stringify(late['Amina K']));
  if (!late['Nia Late']) note('a new officer did not get a row');
  if (!same(keptOf(L), expectedFrom(board(L, addDays(L, 6))))) note('after the late calls the kept rows differ from the board');
  // a week the board answers nothing for REMOVES NOTHING and writes nothing
  const before = JSON.stringify(keptOf(L));
  psql('truncate call_logs;');
  const r2 = run('an empty week', `select public.points_keep_calls('${L}')`);
  if (r2.out.trim() !== '0') note('an empty week should say 0, got ' + r2.out.trim());
  if (JSON.stringify(keptOf(L)) !== before) note('an empty read removed or changed the kept rows');
  const r3 = run('a week with no calls at all', `select public.points_keep_calls('2030-01-07')`);
  if (r3.out.trim() !== '0' || keptOf('2030-01-07').length) note('a week with no calls wrote rows');
  psql(insertSql(book()));
  // a board that cannot say which calls are portfolio calls (RUN-ME-092 not run) writes nothing and removes nothing
  psql(F088);
  const r4 = run('a board without the portfolio figures', `select public.points_keep_calls('${L}')`);
  if (r4.out.trim() !== '0') note('a board without portfolio figures should write 0, wrote ' + r4.out.trim());
  if (JSON.stringify(keptOf(L)) !== before) note('a board without portfolio figures changed the kept rows');
  psql(F092);
  // the nightly function: exactly the last finished week of East Africa
  psql('delete from public.points_call_weeks;');
  const r5 = run('points_keep_last_week()', 'select public.points_keep_last_week()');
  if (!r5.err && r5.out.trim() !== '3') note('points_keep_last_week() should keep 3 officers for the last finished week, said ' + r5.out.trim());
  if (!same(keptOf(L), expectedFrom(board(L, addDays(L, 6))))) note('points_keep_last_week() did not keep the last finished week (' + L + ')');
  if (jsonOf(`select 1 from public.points_call_weeks where week_start <> '${L}'`).length) note('points_keep_last_week() wrote another week');
  // the keep's own guards, against a board that answers what the real one never does: two lines of one name, a padded name, a blank name and the unknown line,
  // a padded team, a null team, null figures. The expected rows are worked out by hand here.
  psql(`create or replace function public.call_board_rollup(p_from date, p_to date, p_day date, p_teams text[] default null) returns jsonb language sql stable as $f$ select '{"pf": true, "w": [{"name":"Dup","team":" Tx ","pfCalls":2,"pfDials":3,"duration":10.4},{"name":" Dup ","team":"","pfCalls":1,"pfDials":4,"duration":5.4},{"name":"   ","team":"T","pfCalls":9,"pfDials":9,"duration":9},{"name":"(Unknown)","team":"T","pfCalls":9,"pfDials":9,"duration":9},{"name":"Pad ","team":null,"pfCalls":null,"pfDials":1,"duration":null}]}'::jsonb $f$;`);
  psql('delete from public.points_call_weeks;');
  const r6 = run('a board made by hand', `select public.points_keep_calls('${L}')`);
  const gotHand = keptOf(L);
  const wantHand = [{ name: 'Dup', team: 'Tx', pf_calls: 3, pf_dials: 7, talk_secs: 16 }, { name: 'Pad', team: null, pf_calls: 0, pf_dials: 1, talk_secs: 0 }];
  if (!r6.err && r6.out.trim() !== '2') note('a board made by hand: the function should say 2 rows, said ' + r6.out.trim());
  if (!same(gotHand, wantHand)) note('a board made by hand: the guards did not hold, got ' + JSON.stringify(gotHand) + ' want ' + JSON.stringify(wantHand));
  psql(F092);                                                           // the real board again
  psql('delete from public.points_call_weeks;');
  // the two functions have the signature the job and the app expect
  const sig = one("select pg_get_function_arguments('public.points_keep_calls(date)'::regprocedure), pg_get_function_result('public.points_keep_calls(date)'::regprocedure), pg_get_function_result('public.points_keep_last_week()'::regprocedure)");
  if (sig.join('|') !== 'p_week date|integer|integer') note('the signatures are not (p_week date) returning integer, and () returning integer: ' + sig.join('|'));
  // who may call them: asked of the catalogue (a call as anon would be refused by the board it uses, whatever the function itself allows), and service_role really can
  for (const fn of ['public.points_keep_calls(date)', 'public.points_keep_last_week()']) {
    const may = r => one(`select has_function_privilege('${r}', '${fn}', 'execute')`)[0] === 't';
    if (!may('service_role')) note('service_role may not call ' + fn);
    if (may('anon') || may('authenticated')) note('anon or authenticated may call ' + fn);
  }
  if (!canDo('service_role', `select public.points_keep_calls('${L}')`)) note('service_role cannot run the keep with its own rights');
  // the job: one, with the schedule and the command the file says
  const job = jsonOf('select jobname, schedule, command from cron.job');
  if (!same(job, [{ jobname: 'points-keep-calls', schedule: '30 23 * * *', command: 'select public.points_keep_last_week()' }])) note('the nightly job is not as the file says: ' + JSON.stringify(job));
};

/* ---- the tables ---- */
const tables = f => {
  const note = m => { if (f.length < 14) f.push(m); };
  const cols = t => jsonOf(`select column_name, data_type, is_nullable, column_default is not null as has_default from information_schema.columns where table_schema = 'public' and table_name = '${t}' order by ordinal_position`);
  const pk = t => jsonOf(`select a.attname from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey) where i.indrelid = 'public.${t}'::regclass and i.indisprimary order by array_position(i.indkey::int2[], a.attnum)`).map(r => r.attname);
  if (!same(pk('points_call_weeks'), ['week_start', 'name'])) note('points_call_weeks is not keyed by (week_start, name): ' + JSON.stringify(pk('points_call_weeks')));
  if (!same(pk('points_payouts'), ['week_start', 'role', 'name'])) note('points_payouts is not keyed by (week_start, role, name): ' + JSON.stringify(pk('points_payouts')));
  const want = {
    points_call_weeks: ['week_start', 'name', 'team', 'pf_calls', 'pf_dials', 'talk_secs', 'kept_at'],
    points_payouts: ['week_start', 'role', 'name', 'level', 'points', 'amount', 'word', 'paid_at', 'paid_by'],
  };
  for (const t of Object.keys(want)) if (!same(cols(t).map(c => c.column_name), want[t])) note(t + ' has the columns ' + JSON.stringify(cols(t).map(c => c.column_name)) + ', the server writes ' + JSON.stringify(want[t]));
  const rls = jsonOf("select relname, relrowsecurity from pg_class where relname in ('points_call_weeks', 'points_payouts') order by relname");
  if (!rls.every(r => r.relrowsecurity === true) || rls.length !== 2) note('row level security is not on for both tables: ' + JSON.stringify(rls));
  // service_role reads and writes; anon and authenticated see nothing and write nothing (row level security with no policy)
  psql('grant all on table public.points_payouts, public.points_call_weeks to anon, authenticated;');                // as Supabase grants a new table to the two API roles by default: the file\'s row level security is what keeps them out
  psql("delete from public.points_payouts; delete from public.points_call_weeks; insert into public.points_payouts (week_start, role, name, level, points, amount) values ('2026-12-07', 'GMO', 'A', 'BRONZE', 10, 1000); insert into public.points_call_weeks (week_start, name, pf_calls) values ('2026-12-07', 'A', 1);");
  for (const t of ['points_payouts', 'points_call_weeks']) {
    if (!canDo('service_role', `select count(*) from public.${t}; delete from public.${t} where false`)) note('service_role cannot read or write ' + t);
    const seen = r => { try { return Number(asEditor(`begin; set local role ${r}; select count(*) from public.${t}; rollback;`).trim().split('\n').pop()); } catch { return 'refused'; } };
    for (const r of ['anon', 'authenticated']) if (seen(r) !== 0 && seen(r) !== 'refused') note(r + ' can see rows of ' + t + ': ' + seen(r));
    for (const r of ['anon', 'authenticated']) if (canDo(r, t === 'points_payouts' ? "insert into public.points_payouts (week_start, role, name) values ('2026-12-08', 'X', 'Y')" : "insert into public.points_call_weeks (week_start, name) values ('2026-12-08', 'Y')")) note(r + ' can write ' + t);
  }
  psql('delete from public.points_payouts; delete from public.points_call_weeks;');
};

const fileShape = f => {
  const note = m => { if (f.length < 14) f.push(m); };
  for (const [name, text, end] of [['RUN-ME-123', F123, '-- END OF RUN-ME-123'], ['RUN-ME-124', F124, '-- END OF RUN-ME-124']]) {
    if (text.length >= 10000) note(name + ' is ' + text.length + ' characters: a block the owner pastes stays under 10,000');
    if (/[^\x09\x0a\x20-\x7e]/.test(text)) note(name + ' holds a character outside plain text');
    if (text.split('\n').some(l => /^\s/.test(l))) note(name + ' has a line that does not start at the left edge');
    if (text.trimEnd().split('\n').pop() !== end) note(name + ' does not end with its END line');
  }
};

const t0 = Date.now(); const fails = []; const report = [];
setup();

/* ---- 0. before ---- */
{
  let ran = true; try { asEditor(F124); } catch { ran = false; }
  if (ran) fails.push('RUN-ME-124 ran in a database without RUN-ME-123: it should stop with an error');
  if (one("select count(*) from pg_proc where proname in ('points_keep_calls', 'points_keep_last_week')")[0] !== '0') fails.push('RUN-ME-124 left a function behind after it stopped');
  if (one('select count(*) from cron.job')[0] !== '0') fails.push('RUN-ME-124 made a job although it stopped');
  report.push('0. before: 124 without 123 stops and creates nothing');
}

/* ---- 1. RUN-ME-123 ---- */
{
  let out; try { out = asEditor(F123).trim().split('\n').pop(); } catch (e) { fails.push('RUN-ME-123 did not run: ' + errLine(e)); }
  if (out !== '2') fails.push('RUN-ME-123 should answer 2, answered ' + JSON.stringify(out));
  let again; try { again = asEditor(F123).trim().split('\n').pop(); } catch (e) { fails.push('RUN-ME-123 did not run twice: ' + errLine(e)); }
  if (again !== '2') fails.push('RUN-ME-123 run again should answer 2, answered ' + JSON.stringify(again));
  tables(fails);
  report.push('1. RUN-ME-123: both tables, the keys the server writes by, row level security, who may read and write: checked');
}

/* ---- 2 and 3. RUN-ME-124 and the keep ---- */
{
  let out; try { out = asEditor(F124); } catch (e) { fails.push('RUN-ME-124 did not run: ' + errLine(e)); }
  try { asEditor(F124); } catch (e) { fails.push('RUN-ME-124 did not run twice: ' + errLine(e)); }
  behaviour(fails);
  report.push('2 and 3. RUN-ME-124: the function, the job, who may call it, the keep on a book of three weeks, the empty read, the late calls, the last finished week: checked');
}

/* ---- 4. the files as files ---- */
fileShape(fails);
{
  let shape = ''; try { shape = execFileSync('node', ['tools/paste-checks/lint.mjs', 'db/RUN-ME-123-points.sql', 'db/RUN-ME-124-points-keep-calls-nightly.sql'], { cwd: ROOT, encoding: 'utf8' }); } catch (e) { shape = String(e.stdout || '') + String(e.stderr || ''); }
  if (!/RUN-ME-123-points.sql: shape OK/.test(shape) || !/RUN-ME-124-points-keep-calls-nightly.sql: shape OK/.test(shape)) fails.push('the paste shape rule: ' + shape.trim().split('\n').join(' / '));
  report.push('4. the files as files: size, plain text, flush-left, END lines, the paste shape rule');
}
console.log(report.join('\n'));
console.log(fails.length ? 'FAIL on the files as they are:\n  ' + fails.join('\n  ') : 'the files do what they say.');
let bad = fails.length ? 1 : 0;

/* ---- 5. every deliberate break must be caught ---- */
const once = (text, a, b) => {
  if (Array.isArray(a)) return a.reduce((t, x, k) => once(t, x, b[k]), text);                  // several places of one break: each exactly once
  const i = text.indexOf(a); if (i < 0 || text.indexOf(a, i + 1) >= 0) throw new Error('not exactly once: ' + a.slice(0, 60)); return text.slice(0, i) + b + text.slice(i + a.length);
};
const BREAKS_124 = [
  ['the week window is five days, not seven', 'p_week + 6, p_week + 6, null::text[]', 'p_week + 5, p_week + 5, null::text[]'],
  ['it writes whatever the board answers, with or without the portfolio marker', "(b.j->>'pf') = 'true' and ", ''],
  ['the name is not trimmed', ["btrim(e->>'name') as n,", "group by btrim(e->>'name')"], ["(e->>'name') as n,", "group by (e->>'name')"]],
  ['a call with no officer name is a person called unknown', " and lower(btrim(coalesce(e->>'name', ''))) not in ('', '(unknown)')", ''],
  ['the unknown line is not left out (only a blank name is)', "not in ('', '(unknown)')", "not in ('')"],
  ['two lines of one name are not added up (the calls)', "sum(coalesce((e->>'pfCalls')::integer, 0))::integer as c", "max(coalesce((e->>'pfCalls')::integer, 0))::integer as c"],
  ['two lines of one name are not added up (the dials)', "sum(coalesce((e->>'pfDials')::integer, 0))::integer as d", "max(coalesce((e->>'pfDials')::integer, 0))::integer as d"],
  ['the calls are read from the wrong field', "coalesce((e->>'pfCalls')::integer, 0)", "coalesce((e->>'calls')::integer, 0)"],
  ['the dials are read from the wrong field', "coalesce((e->>'pfDials')::integer, 0)", "coalesce((e->>'dials')::integer, 0)"],
  ['the talk seconds are read from the wrong field', "coalesce((e->>'duration')::numeric, 0)", "coalesce((e->>'otherDuration')::numeric, 0)"],
  ['the team is not trimmed', "nullif(btrim(coalesce(e->>'team', '')), '')", "nullif(coalesce(e->>'team', ''), '')"],
  ['a second keep does not change the row', ' do update set team = excluded.team, pf_calls = excluded.pf_calls, pf_dials = excluded.pf_dials, talk_secs = excluded.talk_secs, kept_at = now()', ' do nothing'],
  ['a second keep does not change the calls', 'pf_calls = excluded.pf_calls, ', ''],
  ['a second keep does not change the dials', 'pf_dials = excluded.pf_dials, ', ''],
  ['the last finished week is the week before that', "::date - 7));", "::date - 14));"],
  ['the nightly function keeps this week, not the last finished one', "::date - 7));", "::date - 0));"],
  ['anon may call the function that keeps a week', 'revoke execute on function public.points_keep_calls(date) from public, anon, authenticated;', ''],
  ['anon may call the nightly function', 'revoke execute on function public.points_keep_last_week() from public, anon, authenticated;', ''],
  ['service_role may not call the function that keeps a week', 'grant execute on function public.points_keep_calls(date) to service_role;', 'revoke execute on function public.points_keep_calls(date) from service_role;'],
  ['service_role may not call the nightly function', 'grant execute on function public.points_keep_last_week() to service_role;', 'revoke execute on function public.points_keep_last_week() from service_role;'],
  ['the job runs on Mondays only', "'30 23 * * *'", "'30 23 * * 1'"],
  ['the job has another name', "cron.schedule('points-keep-calls'", "cron.schedule('points-keep'"],
  ['the job runs the function that keeps a given week', "'select public.points_keep_last_week()'", "'select public.points_keep_calls(current_date)'"],
  ['an empty read removes the rows of the week', ' returning 1) select count(*)::integer from ins; end;', ' returning 1), del as (delete from public.points_call_weeks where week_start = p_week and not exists (select 1 from r) returning 1) select count(*)::integer from ins; end;'],
  ['the function answers another type than a whole number', 'points_keep_calls(p_week date) returns integer', 'points_keep_calls(p_week date) returns bigint'],
];
const BREAKS_123 = [
  ['no key by week and name', 'primary key (week_start, name)', 'unique (name)'],
  ['no key by week, role and name', 'primary key (week_start, role, name)', 'primary key (week_start, name)'],
  ['the calls table is open to everybody (no row level security)', 'alter table public.points_call_weeks enable row level security;\n', ''],
  ['the payouts table is open to everybody (no row level security)', 'alter table public.points_payouts enable row level security;\n', ''],
  ['service_role may not write the payouts', 'grant select, insert, update, delete on table public.points_payouts to service_role;\n', ''],
  ['service_role may not write the kept calls', 'grant select, insert, update, delete on table public.points_call_weeks to service_role;\n', ''],
  ['a column the server writes is missing (talk seconds)', ' talk_secs integer not null default 0,', ''],
  ['a column the server writes is missing (the word)', ' word text,', ''],
  ['the answer counts one table', "table_name in ('points_call_weeks', 'points_payouts')", "table_name in ('points_call_weeks')"],
];
if (!process.env.NOBREAKS && !fails.length) {
  const broken = [];
  for (const [name, a, b] of BREAKS_124.map(x => ['124: ' + x[0], x[1], x[2], 124]).concat(BREAKS_123.map(x => ['123: ' + x[0], x[1], x[2], 123]))) {
    const which = name.startsWith('124') ? 124 : 123;
    let mutated; try { mutated = which === 124 ? once(F124, a, b) : once(F123, a, b); } catch { mutated = null; }
    if (mutated === null || mutated === (which === 124 ? F124 : F123)) { broken.push([name, 'BAD BREAK: its text is not in the file exactly once']); bad = 1; continue; }
    const f = [];
    try { psql(F092); reset123(); asEditor(which === 123 ? mutated : F123); }
    catch (e) { broken.push([name, 'NOT A BREAK: it does not run (' + errLine(e) + ')']); bad = 1; continue; }
    try { asEditor(which === 124 ? mutated : F124); }
    catch (e) {
      /* RUN-ME-124 writes the columns of RUN-ME-123 and its body is checked when it is made, so a table that lacks one stops 124 itself: that is a catch */
      if (which === 123) { broken.push([name, 'caught: RUN-ME-124 stops (' + errLine(e) + ')']); reset123(); asEditor(F123); asEditor(F124); psql(insertSql(book())); continue; }
      broken.push([name, 'NOT A BREAK: it does not run (' + errLine(e) + ')']); bad = 1; continue; }
    psql(insertSql(book()));
    try { if (which === 123) { const ans = asEditor(mutated).trim().split('\n').pop(); if (ans !== '2') f.push('the file answers ' + JSON.stringify(ans) + ', not 2'); tables(f); } } catch (e) { f.push('the tables check raised: ' + errLine(e)); }
    try { behaviour(f); } catch (e) { f.push('the keep check raised: ' + errLine(e)); }
    broken.push([name, f.length ? 'caught' : 'NOT CAUGHT']); if (!f.length) bad = 1;
    reset123(); asEditor(F123); asEditor(F124); psql(insertSql(book()));
  }
  for (const [name, res] of broken) console.log('  break: ' + name.padEnd(86) + ' ' + res);
  console.log(`${broken.filter(b => /^caught/.test(b[1])).length} of ${broken.length} deliberate breaks caught`);
}
try { psql('drop database if exists ' + DB, admin); } catch {}
console.log('took ' + Math.round((Date.now() - t0) / 1000) + ' s');
process.exit(bad);
