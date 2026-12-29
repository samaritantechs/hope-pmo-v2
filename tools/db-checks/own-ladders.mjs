/* FIVE ROLES, FIVE LADDERS OF THEIR OWN -- db/RUN-ME-139-own-ladders.sql (docs/HANDOFF.md Part 352, addendum 3).

   The file is handed to the owner to run on the live book. It passes here only when:

     1. THE BOOK IS THE REAL ONE: the whole of db/schema.sql in a scratch database, RUN-ME-138 and RUN-ME-134 run, and the file sent as ONE message,
        the way the SQL editor sends it, TWICE.
     2. LAST WEEK NOT LOCKED: it says NOT DONE and changes nothing.
     3. LOCKED: it says DONE, the five roles read the figures the owner pasted, the reader the portal uses takes all five, every other ladder and
        the other settings are as they were, and an activity condition on a level is kept.
     4. ITS ANSWER says what every role can earn: the points money, the accommodation, and the two together.
     5. THE UNDO LINE puts the old ladders back.

       PGHOST=/var/run/postgresql PGPORT=5432 PGUSER=postgres node tools/db-checks/own-ladders.mjs

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did what it says. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { pointsLaddersOf } from '../../api/_lib/points.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const FILE = process.env.LADDERS_FILE ? fs.readFileSync(process.env.LADDERS_FILE, 'utf8') : rd('db/RUN-ME-139-own-ladders.sql');   // LADDERS_FILE: a deliberately broken copy
const DB = 'hope_own_ladders_check';
const env = process.env;
const psql = (args, input) => execFileSync('psql', ['-X', '-q', '-At', '-F', '\t', ...args], { input, env, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'pipe'] });
const sh = (sql, db = DB) => psql(['-v', 'ON_ERROR_STOP=1', '-d', db, '-f', '-'], sql);
/** The file as the SQL editor sends it: the whole text in ONE message. Its answer is the last statement's rows. */
const asEditor = text => { try { return { out: psql(['-v', 'ON_ERROR_STOP=1', '-d', DB, '-c', text]).trim() }; } catch (e) { return { err: String(e.stderr || e.message || e) }; } };
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); };
const value = key => sh(`select value from public.settings where key = '${key}';`).replace(/\n$/, '');
const rows = out => (out || '').split('\n').map(l => l.split('\t'));
const money = levels => levels.map(l => [l.level, l.min, l.level === 'PREMIUM' ? l.word : l.bonus]);

const PASTED = {
  'CREDIT ANALYST': [325, 400, 500, 600, 700, 12500, 25000, 37500, 50000],
  'RECOVERY OFFICER': [325, 400, 500, 600, 700, 6250, 12500, 18750, 25000],
  'EXPECTED OFFICER': [300, 400, 450, 500, 550, 12500, 25000, 37500, 50000],
  'BIKE OFFICER': [325, 400, 500, 600, 700, 12500, 25000, 37500, 50000],
  'PMO COLLECTION': [280, 330, 380, 420, 500, 12500, 25000, 37500, 50000],
};
const LV = ['BRONZE', 'SILVER', 'GOLD', 'TITANIUM', 'PREMIUM'];
const want = r => LV.map((n, i) => [n, PASTED[r][i], n === 'PREMIUM' ? 'PREMIUM' : PASTED[r][5 + i]]);

sh(`drop database if exists ${DB};`, 'postgres'); sh(`create database ${DB};`, 'postgres');
sh(`do $$ begin
if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role bypassrls; end if;
if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
create schema storage; create table storage.buckets (id text primary key, name text, public boolean);`);
sh(rd('db/schema.sql'));
sh(rd('db/RUN-ME-138-bonus-week-lock.sql'));
sh(rd('db/RUN-ME-134-starting-targets-and-amounts.sql'));
// a condition the owner may have typed on the general ladder's SILVER, which the new ladders must keep
sh(`update public.settings set value = jsonb_set(value::jsonb, '{*,1,need}', '{"source":"calls","min":50}')::text where key = 'POINTS_LADDERS';`);
const before = value('POINTS_LADDERS'), others = sh("select key, value from public.settings where key <> 'POINTS_LADDERS' and key <> 'settings_before_139' order by key;");

const not = asEditor(FILE);
check(!not.err && /^NOT DONE/.test((rows(not.out)[0] || [])[0] || ''), 'with last week not locked it says NOT DONE (got ' + JSON.stringify(not).slice(0, 200) + ')');
check(value('POINTS_LADDERS') === before, 'and the ladders are untouched');

sh(`insert into public.bonus_weeks (week_start, kind, data) values (date_trunc('week', now() at time zone 'Africa/Nairobi')::date - 7, 'points', '{}');`);
const first = asEditor(FILE);
check(!first.err && (rows(first.out)[0] || [])[0] === 'DONE', 'with last week locked it says DONE (got ' + JSON.stringify(first).slice(0, 300) + ')');
const second = asEditor(FILE);
check(!second.err && second.out === first.out, 'run a second time it answers the same and fails nothing');

const now = pointsLaddersOf(value('POINTS_LADDERS')), was = pointsLaddersOf(before);
for (const r of Object.keys(PASTED)) check(JSON.stringify(money(now[r] || [])) === JSON.stringify(want(r)), r + ' reads the pasted ladder (got ' + JSON.stringify(money(now[r] || [])) + ')');
check(['CREDIT ANALYST', 'BIKE OFFICER', 'PMO COLLECTION'].every(r => JSON.stringify((now[r] || [])[1] && now[r][1].need) === JSON.stringify({ source: 'calls', min: 50 })), 'the activity condition of the general SILVER is kept on the new ladders');
check(Object.keys(was).every(k => PASTED[k] || JSON.stringify(now[k]) === JSON.stringify(was[k])), 'every other ladder is as it was (' + Object.keys(was).join(', ') + ')');
check(sh("select key, value from public.settings where key <> 'POINTS_LADDERS' order by key;") === others, 'no other setting changed');
const answer = Object.fromEntries(rows(first.out).slice(1).map(r => [r[0], r.slice(1)]));
check(JSON.stringify(answer.MANAGER) === JSON.stringify(['50000', '50000', '100000']), 'the answer says MANAGER: 50,000 from points, 50,000 accommodation, 100,000 together (got ' + JSON.stringify(answer.MANAGER) + ')');
check(JSON.stringify(answer['RECOVERY OFFICER']) === JSON.stringify(['25000', '0', '25000']), 'RECOVERY OFFICER: 25,000 from points and no accommodation (got ' + JSON.stringify(answer['RECOVERY OFFICER']) + ')');
check(Object.keys(answer).length === 10, 'ten roles are listed');

sh(FILE.split('\n').find(l => l.startsWith('-- UNDO')).replace(/^-- UNDO[^:]*: /, ''));
check(value('POINTS_LADDERS') === before, 'the UNDO line puts the old ladders back');

sh(`drop database ${DB};`, 'postgres');
console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASSED');
process.exit(failed ? 1 : 0);
