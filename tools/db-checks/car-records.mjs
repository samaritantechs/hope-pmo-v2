/* THE REST OF THE CAR RECORDS -- db/RUN-ME-135 (docs/HANDOFF.md Part 285).

   The file is handed to the owner to run on the live book. It passes here only when:

     1. THE BOOK IS THE REAL ONE: the whole of db/schema.sql in a scratch database, the three API roles as Supabase makes them, RUN-ME-132 (the cars) already run,
        and the file sent as ONE message, the way the SQL editor sends it, TWICE.
     2. IT ANSWERS ITS OWN ONE ROW: 5, true, true.
     3. WHAT WAS ALREADY THERE IS KEPT: every report row from before is unchanged but for its new columns, and reads status 'pending'.
     4. THE NEW KINDS ARE TAKEN AND NO OTHER, and the equipment check is once a day for a car.
     5. THE SUM OF A CARD IS THE CODE'S SUM: on random books (teams with and without a card, fills before and after the balance was set, other kinds, a null cost,
        a team filter) fleet_card_spend equals the plain count of the fuel reports after the card's balance_at.
     6. ONLY THE SERVER MAY CALL IT OR READ THE CARDS: service_role yes; anon and authenticated no.
     7. THE UNDO LINE takes off what it says.

       PGHOST=/var/run/postgresql PGPORT=5432 PGUSER=postgres node tools/db-checks/car-records.mjs

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did what it says. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const BEFORE = rd('db/RUN-ME-132-drivers-and-cars.sql');
const FILE = process.env.CAR_FILE ? fs.readFileSync(process.env.CAR_FILE, 'utf8') : rd('db/RUN-ME-135-car-records.sql');   // CAR_FILE: a deliberately broken copy, to see the checks fail
const DB = 'hope_car_records_check';
const env = process.env;
const psql = (args, input) => execFileSync('psql', ['-X', '-q', '-At', '-F', '\t', ...args], { input, env, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'pipe'] });
const sh = (sql, db = DB) => psql(['-v', 'ON_ERROR_STOP=1', '-d', db, '-f', '-'], sql);
/** The file as the SQL editor sends it: the whole text in ONE message. Its answer is the last statement's row. */
const asEditor = text => { try { return { out: psql(['-v', 'ON_ERROR_STOP=1', '-d', DB, '-c', text]).trim() }; } catch (e) { return { err: String(e.stderr || e.message || e) }; } };
const refused = sql => { try { sh(sql); return ''; } catch (e) { return String(e.stderr || e.message || e); } };
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); };
const q = s => (s === null || s === undefined ? 'null' : "'" + String(s).replace(/'/g, "''") + "'");
const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

sh(`drop database if exists ${DB};`, 'postgres'); sh(`create database ${DB};`, 'postgres');
sh(`do $$ begin
if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role bypassrls; end if;
if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
alter role service_role bypassrls;
grant usage on schema public to anon, authenticated, service_role;
-- as Supabase sets up every project: what is made in public is granted to the three API roles by default, so the file's own revoke and row security keep anon out
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
create schema storage; create table storage.buckets (id text primary key, name text, public boolean);`);
sh(rd('db/schema.sql'));
sh(BEFORE);

// reports written before the file: every kind the first file allowed
const day = '2026-12-20';
const uid = i => '00000000-0000-4000-8000-' + String(i).padStart(12, '0');
sh(['morning', 'evening', 'fuel', 'wash', 'fault'].map((k, i) => `insert into public.fleet_logs (id, report, kind, day, staff_id, plate, team, cost, note) values (${q(uid(i))}, ${q(uid(i))}, ${q(k)}, ${q(day)}, 'ST001/2026', 'T123ABC', 'ALPHA', ${1000 * (i + 1)}, 'Engine - kelele');`).join('\n'));
const beforeRows = sh('select id, kind, day, cost, note, team from public.fleet_logs order by id;');

const first = asEditor(FILE);
check(!first.err && first.out === '5|t|t'.replace(/\|/g, '\t'), 'the file runs and answers one row 5, true, true (got ' + JSON.stringify(first) + ')');
const second = asEditor(FILE);
check(!second.err && second.out === first.out, 'run a second time it answers the same and fails nothing (got ' + JSON.stringify(second) + ')');
check(sh('select id, kind, day, cost, note, team from public.fleet_logs order by id;') === beforeRows, 'the reports from before are as they were');
check(sh("select count(*), count(distinct message), bool_and(sw_message <> '') from public.hints where tab = 'fleet';").trim() === '2\t2\tt', 'run twice, the Magari screen has its two tips, each once and in both languages');
check(sh("select count(*) from pg_indexes where indexname = 'fleet_logs_licences';").trim() === '1', 'the licence lookup has its index');
check(sh("select string_agg(distinct coalesce(status, 'NULL'), ',') from public.fleet_logs;").trim() === 'pending', 'every report from before reads pending');

// the kinds
const put = (kind, i, extra = '') => `insert into public.fleet_logs (id, report, kind, day, staff_id, plate, team) values (${q(uid(100 + i))}, ${q(uid(100 + i))}, ${q(kind)}, ${q(day)}, 'ST001/2026', 'T123ABC', 'ALPHA'${extra});`;
check(['tyre', 'accident', 'equipment', 'licence'].every((k, i) => !refused(put(k, i))), 'a tyre, an accident, an equipment and a licence report are taken');
check(/fleet_logs_kind_check/.test(refused(put('parking', 10))), 'any other kind is refused by the kind check');
check(/fleet_logs_equipment_once/.test(refused(put('equipment', 11))), 'a second equipment check for the car on the day is refused');
check(!refused(put('tyre', 12)) && !refused(put('accident', 13)) && !refused(put('fault', 14)), 'a second tyre, accident or fault on the day is not');
check(sh(`select status from public.fleet_logs where id = ${q(uid(114))};`).trim() === 'pending', 'a new fault reads pending without being told');

// the sum of each card, against the plain count in this file
const TEAMS = ['ALPHA', 'BRAVO', 'CHARLIE', 'DELTA', "O'NEIL"];
let bad = 0, asked = 0;
for (let seed = 1; seed <= 40; seed++) {
  const rnd = mulberry32(seed), int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)];
  const at = () => new Date(Date.UTC(2026, 11, int(1, 9), int(0, 23), pick([0, 30]))).toISOString();
  const cards = TEAMS.filter(() => rnd() < 0.7).map(t => ({ team: t, at: at() }));
  const logs = [];
  const n = int(0, 30);
  for (let i = 0; i < n; i++) {
    const card = cards.length && rnd() < 0.3 ? pick(cards) : null;       // some fills land exactly on the moment a balance was set
    logs.push({ id: uid(1000 + i), kind: rnd() < 0.8 ? 'fuel' : pick(['wash', 'fault', 'morning']), team: card ? card.team : pick([...TEAMS, null]),
      at: card ? card.at : at(), cost: rnd() < 0.1 ? null : int(1, 200) * 500 });
  }
  sh('delete from public.fleet_fuel_cards; delete from public.fleet_logs;\n'
    + cards.map(c => `insert into public.fleet_fuel_cards (team, balance, balance_at) values (${q(c.team)}, 100000, ${q(c.at)});`).join('\n') + '\n'
    + logs.map((l, i) => `insert into public.fleet_logs (id, report, kind, day, at, staff_id, plate, team, cost) values (${q(l.id)}, ${q(l.id)}, ${q(l.kind)}, date '2026-12-01' + ${i}, ${q(l.at)}, 'ST001/2026', 'T${i}', ${q(l.team)}, ${l.cost === null ? 'null' : l.cost});`).join('\n'));
  for (const filter of [null, [TEAMS[int(0, 4)], TEAMS[int(0, 4)]], []]) {
    asked++;
    const want = cards.filter(c => !filter || filter.includes(c.team)).map(c => {
      const mine = logs.filter(l => l.kind === 'fuel' && l.team === c.team && l.at > c.at);
      return [c.team, mine.length, mine.reduce((s, l) => s + (l.cost || 0), 0)];
    }).sort((a, b) => a[0].localeCompare(b[0]));
    const arg = filter === null ? 'null::text[]' : 'array[' + filter.map(q).join(', ') + ']::text[]';
    const got = sh(`set role service_role;\nselect team, fills, spent from public.fleet_card_spend(${arg});`).split('\n').filter(Boolean)
      .map(l => { const [t, f, s] = l.split('\t'); return [t, Number(f), Number(s)]; }).sort((a, b) => a[0].localeCompare(b[0]));
    if (JSON.stringify(got) !== JSON.stringify(want)) { bad++; if (bad < 4) console.log('      seed ' + seed + ' filter ' + JSON.stringify(filter) + ': ' + JSON.stringify(got) + ' wanted ' + JSON.stringify(want)); }
  }
}
check(!bad, 'fleet_card_spend equals the plain count on ' + asked + ' asks of 40 random books (' + bad + ' differ)');
sh(`delete from public.fleet_fuel_cards; delete from public.fleet_logs; insert into public.fleet_fuel_cards (team, balance) values ('ALPHA', 5000);`);
check(sh(`set role service_role;\nselect team, fills, spent from public.fleet_card_spend(null);`).trim() === 'ALPHA\t0\t0', 'a card with nothing bought since reads 0 spent, not an empty box');

// who may
for (const role of ['anon', 'authenticated']) {
  check(/permission denied/.test(refused(`set role ${role};\nselect * from public.fleet_card_spend(null);`)), role + ' may not call the sum');
  check(sh(`set role ${role};\nselect count(*) from public.fleet_fuel_cards;`).trim() === '0', role + ' reads no card (row security)');
}
check(sh('set role service_role;\nselect count(*) >= 0 from public.fleet_fuel_cards;').trim() === 't', 'service_role reads the cards');
check(sh("select provolatile, proconfig::text from pg_proc where proname = 'fleet_card_spend';").trim() === 's\t{statement_timeout=3s}', 'the sum only reads (stable) and stops itself at three seconds');

// the undo line
const undo = (FILE.match(/^-- UNDO, alone, in a new tab: (.*?) The new columns can stay\.$/m) || [])[1] || '';
check(!!undo && !refused(undo) && sh("select to_regclass('public.fleet_fuel_cards') is null and to_regprocedure('public.fleet_card_spend(text[])') is null;").trim() === 't', 'the undo line takes off the card table and the sum');

sh(`drop database if exists ${DB};`, 'postgres');
console.log(failed ? failed + ' check(s) FAILED' : 'all checks passed');
process.exit(failed ? 1 : 0);
