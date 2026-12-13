/* THE AVERAGE AN OFFICER IS MEASURED AGAINST -- db/RUN-ME-103 (docs/HANDOFF.md Part 216).

     "Wastani wa simu za maafisa performance should be against reached 5sec+ average of available ones of all portifolio not 300."
                                                                                                      -- the owner, 13 Dec 2026

   An officer's stars in the header of HOPE Calls are the customers they talked to today against the average of the officers who are calling today. The
   average is the same number for every handset, so the app asks the database for it once for a whole server process: officers_reach_today(day, min)
   answers two numbers. The file is handed to the owner to run on the live book. It passes here only when:

     1. THE BOOK IS THE REAL ONE: the whole of db/schema.sql in a scratch database, the three API roles as Supabase makes them, and the file sent as ONE
        message, the way the SQL editor sends it.
     2. THE ANSWER IS THE PHONE'S OWN COUNT: on random books (leaders, a lost phone, handsets with no role, redials, calls that only rang, missed and
        rejected calls, numbers written twice, calls with no number, no team, no list, a call on another day) the two numbers equal
          a) what the PRODUCTION code counts for an officer's own stars: callPortfolioFigures(callRollupRows(...)) over the four columns the
             start-up reads of its own day (phone, duration, portfolio, outcome: api/_lib/call-core.js boot), for each officer handset, and
          b) the stand-in the tests read (OFFICERS_REACH_RPC, test/snapshot-totals-rpc.mjs),
        for every day and every minimum asked.
     3. A WORKED EXAMPLE, by hand, so that the model is not the only witness.
     4. IT ONLY READS: stable, three seconds at most, every table has the same checksum afterwards, and it runs inside a read-only transaction.
     5. ONLY THE SERVER MAY CALL IT: service_role yes; anon and authenticated no.
     6. WHAT IT COSTS, in pages (a number the cache does not change), on a book of forty days of 20,000 calls, in the two layouts a table can have.
     7. EVERY ONE of the deliberate breaks below changes an answer, or is refused.

       PGHOST=/var/run/postgresql PGPORT=5432 PGUSER=postgres node tools/db-checks/officers-reach.mjs

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did what it says. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const FILE = rd('db/RUN-ME-103-officers-reach-today.sql');
const DB = 'hope_officers_reach_check';
const env = process.env;
const psql = (args, input) => execFileSync('psql', ['-X', '-q', '-At', '-F', '\t', ...args], { input, env, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'pipe'] });
const sh = (sql, db = DB) => psql(['-v', 'ON_ERROR_STOP=1', '-d', db, '-f', '-'], sql);
/** The file as the SQL editor sends it: the whole text in ONE message. Its answer is the last statement's row. */
const asEditor = (text, db = DB) => { try { return { out: psql(['-d', db, '-c', text]).trim() }; } catch (e) { return { err: String(e.stderr || e.message || e) }; } };
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); };
const FAST = !!process.env.FAST;

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callRollupRows, callPortfolioFigures } = await import(ROOT + '/api/_lib/call-core.js');
const { isLostRole, LOST_ROLE } = await import(ROOT + '/api/_lib/lost-phone.js');
const { OFFICERS_REACH_RPC } = await import(ROOT + '/test/snapshot-totals-rpc.mjs');
const { REACH_FN } = await import(ROOT + '/api/_lib/stars.js');

const q = s => (s === null || s === undefined ? 'null' : "'" + String(s).replace(/'/g, "''") + "'");
const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const DAYS = ['2026-12-11', '2026-12-12', '2026-12-13'];
const MINS = [0, 5, 20];
const DURS = [null, 0, 1, 5, 6, 20, 21, 90];
const OUTS = [null, null, null, 'CONNECTED', 'MISSED', 'REJECTED', 'BLOCKED'];
const CATS = [null, 'EXPECTED', 'DEFAULTER'];
const TEAMS = [null, 'T1', 'T2', 'T3'];
const PFS = [true, true, true, false, null];

/* THE HANDSETS of every book. [user id, is leader, role]. Made up. */
const USERS = [
  ['o1', false, 'OFFICER'], ['o2', false, 'OFFICER'], ['o3', false, null], ['o4', false, 'field officer'], ['o5', false, ''],
  ['L1', true, 'MANAGER'], ['L2', true, 'PMO COLLECTION'],
  ['x1', false, LOST_ROLE], ['x2', false, '  simu imepotea '],           // a lost phone, and one whose mark is typed small with blanks round it
];
const usersSql = 'truncate call_logs, call_users cascade;\ninsert into teams (team) values (\'T1\'), (\'T2\'), (\'T3\') on conflict do nothing;\n'
  + 'insert into call_users (user_id, name, phone, is_leader, role) values ' + USERS.map((u, i) => '(' + [q(u[0]), q('N ' + u[0]), q('07000000' + (10 + i)), u[1] ? 'true' : 'false', q(u[2])].join(', ') + ')').join(', ') + ';\n';

const makeBook = seed => {
  const rnd = mulberry32(seed); const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)); const pick = a => a[int(0, a.length - 1)];
  const rows = []; let id = seed * 100000;
  const n = int(15, 90);
  for (let i = 0; i < n; i++) {
    const r = rnd();
    const user = r < 0.05 ? null : pick(USERS)[0];
    const pr = rnd();
    const phone = pr < 0.05 ? null : pr < 0.09 ? '' : '0712' + String(100000 + int(1, 12));       // few numbers, so that redials and shared numbers happen
    rows.push({ id: 'C' + (++id), user_id: user, phone, call_date: pick(DAYS), duration: pick(DURS), portfolio: pick(PFS), outcome: pick(OUTS), category: pick(CATS), team: pick(TEAMS) });
    // A REDIAL: the same handset rings the same number again the same day, under the same team and list. One customer, however often.
    if (rnd() < 0.3) { const o = rows[int(0, rows.length - 1)]; rows.push({ ...o, id: 'C' + (++id), duration: pick(DURS), outcome: pick(OUTS) }); }
  }
  return rows;
};
const logsSql = rows => 'truncate call_logs;\n' + (rows.length ? 'insert into call_logs (id, user_id, phone, call_date, duration, portfolio, outcome, category, team, direction) values\n'
  + rows.map(r => '(' + [q(r.id), q(r.user_id), q(r.phone), q(r.call_date), r.duration == null ? 'null' : r.duration, r.portfolio == null ? 'null' : r.portfolio, q(r.outcome), q(r.category), q(r.team), "'OUT'"].join(', ') + ')').join(',\n') + ';\n' : '');

/** WHAT THE PRODUCTION CODE COUNTS: each officer handset's own day exactly as its start-up counts it (boot() in api/_lib/call-core.js reads four
    columns of the handset's own calls of the day and puts them through the phone's own two functions). The officer's OWN figure and the average it is
    measured against are therefore one definition: a number is one customer a day for an officer, whichever list or team the call was filed under. */
const byProduction = (rows, day, min) => {
  let officers = 0, reached = 0;
  for (const [uid, leader, role] of USERS) {
    if (leader === true || isLostRole(role)) continue;
    const mine = rows.filter(r => r.user_id === uid && r.call_date === day).map(r => ({ phone: r.phone, duration: r.duration, portfolio: r.portfolio, outcome: r.outcome }));
    const f = callPortfolioFigures(callRollupRows(mine, () => uid, min));
    if (f.pfDials > 0) { officers++; reached += f.pfCalls; }
  }
  return { officers, reached };
};
const store = rows => ({ call_logs: { rows }, call_users: { rows: USERS.map(u => ({ user_id: u[0], is_leader: u[1], role: u[2] })) } });

const fresh = () => {
  sh(`drop database if exists ${DB};`, 'postgres'); sh(`create database ${DB};`, 'postgres');
  sh(`do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
-- as Supabase sets up every project: a function made in public is granted to the three API roles by default, so the file's own revoke is what keeps anon out
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;`);
  sh(rd('db/schema.sql'));
};

/** Every (seed, day, minimum) of `seeds` through the function now installed; the differences from the two witnesses, as sentences. */
const differences = seeds => {
  const out = [];
  for (const seed of seeds) {
    const rows = makeBook(seed);
    let sql = logsSql(rows);
    const asks = [];
    for (const day of DAYS) for (const min of MINS) { asks.push([day, min]); sql += `select ${q(day)}, ${min}, public.${REACH_FN}(${q(day)}, ${min})::text;\n`; }
    sql += `select 'nobody', 0, public.${REACH_FN}('2030-01-01', 0)::text;\n`;
    let got; try { got = sh(sql).split('\n').filter(Boolean).map(l => l.split('\t')); } catch (e) { out.push('seed ' + seed + ': the function raised an error: ' + String(e.stderr || e.message).split('\n')[0]); continue; }
    for (const [day, minText, text] of got) {
      const min = Number(minText); let v;
      try { v = JSON.parse(text); } catch { out.push('seed ' + seed + ' ' + day + ' >' + min + ': not JSON: ' + String(text).slice(0, 60)); continue; }
      const tag = 'seed ' + seed + ' ' + day + ' >' + min;
      if (!v || typeof v !== 'object' || typeof v.officers !== 'number' || typeof v.reached !== 'number' || v.v !== 1) { out.push(tag + ': the value is not {v: 1, officers, reached} with two numbers: ' + String(text).slice(0, 80)); continue; }
      if (day === 'nobody') { if (v.officers !== 0 || v.reached !== 0) out.push('a day with no call answered ' + text); continue; }
      const p = byProduction(rows, day, min), m = OFFICERS_REACH_RPC[REACH_FN](store(rows), { p_day: day, p_min: min });
      if (v.officers !== p.officers || v.reached !== p.reached) out.push(tag + ': ' + v.officers + ' officers, ' + v.reached + ' reached; the phone\'s own count is ' + p.officers + ' and ' + p.reached);
      if (v.officers !== m.officers || v.reached !== m.reached) out.push(tag + ': the tests\' stand-in says ' + m.officers + ' and ' + m.reached + ', the function ' + v.officers + ' and ' + v.reached);
    }
  }
  return out;
};
const SEEDS = Array.from({ length: FAST ? 40 : 160 }, (_, i) => i + 1);

/* ---- 1. the file as the editor sends it ---- */
fresh();
sh(usersSql);
const first = asEditor(FILE);
check(!first.err, 'the file runs as ONE message, the way the SQL editor sends it' + (first.err ? ': ' + first.err.slice(0, 300) : ''));
check(first.out === '0\t0', 'on a book with no call today it answers 0 officers, 0 customers and no average (' + JSON.stringify(first.out) + ')');
const again = asEditor(FILE);
check(!again.err && again.out === first.out, 'a second run is harmless and answers the same');

/* ---- 2. the answer is the phone's own count ---- */
const diffs = differences(SEEDS);
check(diffs.length === 0, SEEDS.length + ' random books, ' + DAYS.length + ' days and ' + MINS.length + ' minimums each: the two numbers equal the production count and the tests\' stand-in'
  + (diffs.length ? ' -- ' + diffs.length + ' difference(s): ' + diffs.slice(0, 4).join(' ;; ') : ''));
// the books really hold the hard cases (a check that never draws them proves nothing)
{ const all = SEEDS.flatMap(makeBook);
  const has = f => all.some(f);
  check(has(r => r.phone === null && r.portfolio === true) && has(r => r.phone === '') && has(r => r.user_id === null) && has(r => r.team === null) && has(r => r.duration === null)
    && has(r => r.outcome === 'MISSED' && r.duration > 20) && has(r => r.user_id === 'L1' && r.portfolio === true) && has(r => r.user_id === 'x1' && r.portfolio === true) && has(r => r.user_id === 'x2' && r.portfolio === true)
    && has(r => r.portfolio === null) && has(r => r.portfolio === false && r.duration > 20)
    && SEEDS.some(seed => { const rows = makeBook(seed), seen = new Set(); return rows.some(r => { if (r.portfolio !== true || !(r.duration > 20) || r.outcome) return false; const k = [r.user_id, r.call_date, r.team, r.category, r.phone].join('|'); if (seen.has(k)) return true; seen.add(k); return false; }); })
    // and the case that tells "once a day for the officer" from "once for each list or team": one officer talks to one number twice in a day, filed under two lists or two teams
    && SEEDS.some(seed => { const rows = makeBook(seed), seen = new Map(); return rows.some(r => { if (r.portfolio !== true || !(r.duration > 20) || r.outcome || !/^o/.test(String(r.user_id))) return false; const k = [r.user_id, r.call_date, r.phone].join('|'), filed = String(r.category) + '/' + String(r.team); if (seen.has(k) && seen.get(k) !== filed) return true; seen.set(k, filed); return false; }); }),
  'the random books hold the hard cases: a call with no number, an empty number, no handset, no team, no length, a long missed call, a leader\'s and a lost phone\'s portfolio calls, a call that is not portfolio, a customer spoken to twice by one handset, and one officer talking to one number under two lists or teams in a day'); }

/* ---- 3. a worked example, by hand ---- */
{ const L = (id, user, phone, dur, extra = {}) => ({ id, user_id: user, phone, call_date: '2026-12-13', duration: dur, portfolio: true, outcome: null, category: 'DEFAULTER', team: 'T1', ...extra });
  const rows = [
    L('w1', 'o1', '0712000001', 30), L('w2', 'o1', '0712000001', 40),                      // one customer rung twice and spoken to twice: ONE
    L('w3', 'o1', '0712000002', 5),                                                         // exactly five seconds: a dial, not a conversation
    L('w4', 'o1', '0712000003', 6),                                                         // six seconds: a conversation
    L('w5', 'o1', '0712000004', 60, { outcome: 'MISSED' }),                                // a missed call is never a conversation, whatever its length says
    L('w6', 'o1', '0712000005', 50, { portfolio: false }),                                 // not a portfolio number: not counted, and not what makes him an officer of the day
    L('w7', 'o1', '0712000001', 30, { category: 'EXPECTED', team: 'T2' }),                 // the same number filed under the other list and another team: still ONE customer of his day
    L('w8', 'o2', '0712000001', 3),                                                         // o2 rang a portfolio number and reached nobody: an officer of the day, at nought
    L('w9', 'o3', '0712000009', 90, { portfolio: false }),                                 // o3 rang nobody of the portfolio: not one of the available officers
    L('w10', 'L1', '0712000010', 90),                                                       // a leader
    L('w11', 'x1', '0712000011', 90),                                                       // a lost phone
    L('w12', 'o4', '0712000012', 90, { call_date: '2026-12-12' }),                         // yesterday
    L('w13', null, '0712000013', 90),                                                       // a call that names no handset
  ];
  const out = sh(logsSql(rows) + `select public.${REACH_FN}('2026-12-13', 5)::text;`).trim();
  const v = JSON.parse(out);
  check(v.officers === 2 && v.reached === 2, 'the worked example: two officers rang the portfolio today (o1 and o2) and talked to two customers in all, so the average is 1.0 (' + out + ')');
  const row = asEditor(FILE.replace("(now() at time zone 'Africa/Dar_es_Salaam')::date", "date '2026-12-13'"));
  check(row.out === '2\t2\t1.0', 'and the file\'s own answer row says so: 2 officers, 2 customers, 1.0 on average (' + JSON.stringify(row.out || row.err) + ')'); }

/* ---- 4. it only reads ---- */
{ const SUMS = `select (select coalesce(md5(string_agg(md5(c::text), '|' order by id)), '') from call_logs c) || ' ' || (select coalesce(md5(string_agg(md5(u::text), '|' order by user_id)), '') from call_users u);`;
  const before = sh(SUMS).trim();
  const ro = (() => { try { return sh(`begin transaction read only; select public.${REACH_FN}('2026-12-13', 5)::text; commit;`).trim(); } catch (e) { return 'ERR ' + String(e.stderr || e.message).split('\n')[0]; } })();
  check(!/^ERR/.test(ro) && sh(SUMS).trim() === before, 'it runs inside a read-only transaction and every row of both tables is as it was (' + ro.slice(0, 60) + ')');
  const cfg = sh(`select provolatile, coalesce(array_to_string(proconfig, ','), ''), prosecdef from pg_proc where proname = '${REACH_FN}';`).trim().split('\t');
  check(cfg[0] === 's' && /statement_timeout=3s/.test(cfg[1]) && cfg[2] === 'f', 'the function is stable, carries its own three-second limit and runs as its caller (' + cfg.join(' / ') + ')');
  check(sh(`select count(*) from pg_proc where proname = '${REACH_FN}';`).trim() === '1', 'there is ONE function of that name (so the undo line, which names no arguments, drops exactly it)');
  sh(`drop function if exists public.${REACH_FN};`);
  check(sh(`select count(*) from pg_proc where proname = '${REACH_FN}';`).trim() === '0', 'and the undo line removes it');
  asEditor(FILE); }

/* ---- 5. only the server may call it ---- */
{ const can = r => sh(`select has_function_privilege('${r}', 'public.${REACH_FN}(date, integer)', 'execute');`).trim();
  check(can('service_role') === 't' && can('anon') === 'f' && can('authenticated') === 'f', 'service_role may call it; anon and authenticated may not'); }

/* ---- 6. what it costs ---- */
if (!FAST) {
  const buffersOf = text => { const m = text.match(/Buffers: shared ([^\n]*)/); if (!m) return null; const g = k => { const x = m[1].match(new RegExp(k + '=(\\d+)')); return x ? Number(x[1]) : 0; }; return g('hit') + g('read'); };
  const timeOf = text => { const m = text.match(/Execution Time: ([0-9.]+) ms/); return m ? Number(m[1]) : null; };
  const build = layout => {
    sh(`set jit = off;
truncate call_logs, call_users cascade;
insert into teams (team) select 'T' || g from generate_series(0, 39) g on conflict do nothing;
insert into call_users (user_id, name, phone, is_leader, role) select 'U' || g, 'N' || g, '07' || (10000000 + g)::text, g % 10 = 0, case when g % 10 = 0 then 'MANAGER' else 'OFFICER' end from generate_series(0, 299) g;
create temp table src as
select 'B' || d || '-' || i as id, 'U' || (i % 300) as user_id, '0' || (700000000 + (i * 37 + d) % 30000)::text as phone, date '2026-11-04' + d as call_date,
       case when i % 3 = 0 then 0 when i % 3 = 1 then 3 else 20 + i % 200 end as duration, i % 4 <> 0 as portfolio, case when i % 11 = 0 then 'MISSED' end as outcome,
       case when i % 5 = 0 then 'EXPECTED' when i % 5 = 1 then 'DEFAULTER' end as category, 'T' || (i % 40) as team
from generate_series(0, 39) d cross join generate_series(1, 20000) i;
insert into call_logs (id, user_id, phone, call_date, duration, portfolio, outcome, category, team, direction)
select id, user_id, phone, call_date, duration, portfolio, outcome, category, team, 'OUT' from src ${layout === 'random' ? 'order by md5(id)' : 'order by call_date, id'};
analyze call_logs; analyze call_users;`);
  };
  for (const layout of ['together', 'random']) {
    build(layout);
    const ex = sh(`set jit = off; explain (analyze, buffers) select public.${REACH_FN}('2026-12-13', 5);`);
    const ex2 = sh(`set jit = off; explain (analyze, buffers) select public.${REACH_FN}('2026-12-13', 5);`);
    const v = JSON.parse(sh(`select public.${REACH_FN}('2026-12-13', 5)::text;`).trim());
    const pages = buffersOf(ex2), ms = timeOf(ex2);
    console.log('      cost, 800,000 call rows, the day has 20,000, rows ' + (layout === 'random' ? 'in a random place (the worst layout)' : 'of a day together') + ': ' + pages + ' pages, ' + ms + ' ms (first call ' + timeOf(ex) + ' ms); ' + v.officers + ' officers, ' + v.reached + ' reached');
    // 300 handsets: 30 are leaders, and the 75 whose number divides by four rang nobody of the portfolio (15 are both): 300 - 30 - 75 + 15 = 210 officers of the day.
    check(pages != null && pages < 30000 && v.officers === 210, 'the cost on the big book (' + layout + ') is bounded: ' + pages + ' pages for one day of 20,000 calls; of 300 handsets the 30 leaders and the 75 that rang nobody of the portfolio are left out');
  }
  fresh(); sh(usersSql); asEditor(FILE);
}

/* ---- 7. the deliberate breaks ---- */
const one = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error('break not applicable (' + n + ' places): ' + a.slice(0, 60)); return s.split(a).join(b); };
const BREAKS = [
  ['a leader counts as an officer', s => one(s, ' and u.is_leader is not true', '')],
  ['a lost phone counts as an officer', s => one(s, " and upper(btrim(coalesce(u.role, ''))) <> 'SIMU IMEPOTEA'", '')],
  ['a lost phone\'s mark is compared as typed', s => one(s, "upper(btrim(coalesce(u.role, ''))) <> 'SIMU IMEPOTEA'", "coalesce(u.role, '') <> 'SIMU IMEPOTEA'")],
  ['a call that is not portfolio counts', s => one(s, ' and c.portfolio and ', ' and ')],
  ['exactly the minimum counts as a conversation', s => one(s, 'coalesce(c.duration, 0) > p_min', 'coalesce(c.duration, 0) >= p_min')],
  ['the minimum is not asked', s => one(s, ' and coalesce(c.duration, 0) > p_min', '')],
  ['a missed call counts as a conversation', s => one(s, "('MISSED', 'REJECTED', 'BLOCKED')", "('REJECTED', 'BLOCKED')")],
  ['a rejected call counts as a conversation', s => one(s, "('MISSED', 'REJECTED', 'BLOCKED')", "('MISSED', 'BLOCKED')")],
  ['a blocked call counts as a conversation', s => one(s, "('MISSED', 'REJECTED', 'BLOCKED')", "('MISSED', 'REJECTED')")],
  ['a customer spoken to twice counts twice', s => one(s, "count(distinct coalesce(c.phone, ''))", "count(coalesce(c.phone, ''))")],
  ['a call with no number is not a number', s => one(s, "count(distinct coalesce(c.phone, ''))", 'count(distinct c.phone)')],
  ['a number filed under two lists counts twice', s => one(one(s, "from (select c.user_id, count(distinct coalesce(c.phone, ''))", "from (select g.user_id, sum(g.reached) as reached from (select c.user_id, count(distinct coalesce(c.phone, ''))"), 'group by c.user_id) as o', 'group by c.user_id, c.category) as g group by g.user_id) as o')],
  ['a number filed under two teams counts twice', s => one(one(s, "from (select c.user_id, count(distinct coalesce(c.phone, ''))", "from (select g.user_id, sum(g.reached) as reached from (select c.user_id, count(distinct coalesce(c.phone, ''))"), 'group by c.user_id) as o', 'group by c.user_id, c.team) as g group by g.user_id) as o')],
  ['every earlier day is counted too', s => one(s, 'c.call_date = p_day', 'c.call_date <= p_day')],
  ['the officers are counted by team, not by handset', s => one(s, 'group by c.user_id) as o', 'group by c.user_id, c.team) as o')],
  ['an officer who reached nobody is not one of the officers', s => one(s, 'group by c.user_id) as o', "group by c.user_id having count(distinct coalesce(c.phone, '')) filter (where coalesce(c.outcome, '') not in ('MISSED', 'REJECTED', 'BLOCKED') and coalesce(c.duration, 0) > p_min) > 0) as o")],
  ['a day with nobody answers null, not nought', s => one(s, 'coalesce(sum(o.reached), 0)', 'sum(o.reached)')],
  ['a handset the registrations do not hold counts', s => one(s, 'from public.call_logs c join public.call_users u on u.user_id = c.user_id', 'from public.call_logs c left join public.call_users u on u.user_id = c.user_id')],
];
for (const [name, edit] of BREAKS) {
  let broken; try { broken = edit(FILE); } catch (e) { check(false, 'break could not be built: ' + name + ' (' + e.message + ')'); continue; }
  const r = asEditor(broken);
  const d = r.err ? ['refused'] : differences(SEEDS.slice(0, FAST ? 25 : 60));
  check(d.length > 0, 'break caught: ' + name + (d.length ? '' : ' -- NOT CAUGHT'));
}
asEditor(FILE);
/* and three breaks that only the catalogue can show */
{ fresh(); sh(usersSql);
  const r = asEditor(one(FILE, 'from public, anon, authenticated;', 'from public;'));
  check(!r.err && sh(`select has_function_privilege('anon', 'public.${REACH_FN}(date, integer)', 'execute');`).trim() === 't', 'break caught: anon may call it');
  fresh(); sh(usersSql);
  const r2 = asEditor(one(FILE, `grant execute on function public.${REACH_FN}(date, integer) to service_role;`, `revoke execute on function public.${REACH_FN}(date, integer) from service_role;`));
  check(!r2.err && sh(`select has_function_privilege('service_role', 'public.${REACH_FN}(date, integer)', 'execute');`).trim() === 'f', 'break caught: the server may not call it');
  fresh(); sh(usersSql);
  const r3 = asEditor(one(FILE, " set statement_timeout = '3s'", ''));
  check(!r3.err && !/statement_timeout/.test(sh(`select coalesce(array_to_string(proconfig, ','), '') from pg_proc where proname = '${REACH_FN}';`)), 'break caught: the function has no limit of its own'); }

sh(`drop database if exists ${DB};`, 'postgres');
console.log(failed ? '\n' + failed + ' check(s) FAILED' : '\nall checks passed');
process.exit(failed ? 1 : 0);
