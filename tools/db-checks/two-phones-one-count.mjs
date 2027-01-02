/* ONE PERSON'S TWO PHONES, ONE COUNT -- db/RUN-ME-140, run for real on a PostgreSQL.

     "yes combine them in ripoti and call reports too"   -- the owner, 2 Jan 2027 (handbook Part 371)

   The file adds call_report_rollup_people(): call_report_rollup (db/RUN-ME-088) with one change, p_same = {"a sign-in": "the sign-in it is
   counted under"}. A report is made from its rows, so the SQL is held to the ONE definition in JavaScript (callRollupRows with the same
   mapping) on random books, in a scratch database made from db/schema.sql with RUN-ME-042, RUN-ME-078 and RUN-ME-088 run first, as the
   live book has them. It passes only when:
     1. With no mapping ({} or null) the new function's rows are the old function's rows, as a set.
     2. With a mapping its rows are callRollupRows over the same calls with the sign-ins mapped, so a customer rung from two of one person's
        phones is ONE number that day and one customer in the window.
     3. The file runs twice as one text; only service_role may call the function; its answer is three lines, the first "yes"; it ends with its
        END line; it is plain text under 10,000 characters and flush-left.
     4. A deliberate break of the file (the mapping ignored) makes a check fail.

       PGHOST=/var/run/postgresql PGUSER=postgres node tools/db-checks/two-phones-one-count.mjs

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did what it says. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callRollupRows, callMinSecsOf } = await import('../../api/_lib/call-core.js');
const { teamMatchList } = await import('../../api/_lib/snapshots.js');
const read = f => fs.readFileSync(ROOT + '/db/' + f, 'utf8');
const FILE = read('RUN-ME-140-one-persons-two-phones-count-once.sql');
const DB = 'hope_two_phones';
const admin = process.env.PGDATABASE || 'postgres';
const psqlTo = (sql, db) => execFileSync('psql', ['-X', '-q', '-At', '-F', '\t', '-v', 'ON_ERROR_STOP=1', '-d', db, '-f', '-'], { input: sql, env: process.env, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'pipe'] });
const q = s => s === null || s === undefined ? 'null' : "'" + String(s).replace(/'/g, "''") + "'";
const errLine = e => String(e.stderr || e.message).split('\n').find(l => /ERROR/.test(l)) || String(e.stderr || e.message).split('\n')[0];
const arr = a => a === null ? 'null' : 'array[' + a.map(q).join(', ') + ']::text[]';
const jsonOf = sql => JSON.parse('[' + psqlTo(`select coalesce(string_agg(row_to_json(t)::text, ','), '') from (${sql}) t`, DB) + ']');

const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const D0 = '2026-11-16';
const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const USERS = ['U1', 'U2', 'U3', 'U4', 'U5'];
const TEAMS = ['T1', 'T2', 't1', 'Tunduru'];
const PHONES = ['0712000001', '0712000002', '0788000003', '0788000004', '', 'x'];
const REFS = [null, '', 'R1', 'R2'];
const DURS = [null, 0, 2, 5, 6, 30, 60, 600];
const PORTS = [true, true, false, null];
const OUTS = ['CONNECTED', 'CONNECTED', null, 'MISSED', 'REJECTED', 'junk'];
const CATS = [null, 'EXPECTED', 'DEFAULTER', 'JUNK'];
const makeBook = seed => {
  const rnd = mulberry32(seed); const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)); const pick = a => a[int(0, a.length - 1)];
  const rows = []; const n = int(20, 90);
  for (let i = 0; i < n; i++) rows.push({ id: 'C' + seed + '-' + i, user_id: pick(USERS.concat([null])), officer: 'O', team: pick(TEAMS), phone: pick(PHONES), ref: pick(REFS),
    duration: pick(DURS), portfolio: pick(PORTS), outcome: pick(OUTS), category: pick(CATS), call_date: addDays(D0, int(-1, 7)) });
  /* A mapping as linesOf_ makes it: some sign-ins counted under a lower one, never a chain (a counted-under sign-in is never itself mapped). */
  const same = {};
  for (const u of USERS.slice(1)) if (rnd() < 0.5) { const under = pick(USERS.slice(0, USERS.indexOf(u)).filter(x => !(x in same))); if (under) same[u] = under; }
  return { rows, same };
};
const insertSql = rows => 'truncate call_logs;\n' + (rows.length ? 'insert into call_logs (id, user_id, officer, team, phone, ref, duration, portfolio, outcome, category, call_date, direction) values\n'
  + rows.map(r => '(' + [q(r.id), q(r.user_id), q(r.officer), q(r.team), q(r.phone), q(r.ref), r.duration == null ? 'null' : r.duration, r.portfolio == null ? 'null' : r.portfolio,
    q(r.outcome), q(r.category), q(r.call_date), "'OUT'"].join(', ') + ')').join(',\n') + ';\n' : '');
const rowKey = r => JSON.stringify(['kind', 'day', 'user_id', 'team', 'category', 'outcome', 'portfolio', 'calls', 'dur', 'uniq'].map(k => (r[k] === undefined ? null : r[k])));
const asSet = rows => rows.map(rowKey).sort().join('\n');
const sqlRows = (fn, from, to, teams, extra = '') => jsonOf(`select * from ${fn}('${from}', '${to}', ${arr(teams)}${extra})`);
const reportRef = (from, to, teams) => jsonOf(`select user_id, team, officer, call_date, duration, portfolio, category, outcome, ref, phone from call_logs where call_date >= '${from}' and call_date <= '${to}'`
  + (teams ? ` and upper(team) = any (select upper(t) from unnest(${arr(teams)}) t)` : ''));

const answers = (seeds, fails, seen) => {
  const note = m => { if (fails.length < 14) fails.push(m); };
  for (const seed of seeds) {
    const { rows, same } = makeBook(seed);
    try { psqlTo(insertSql(rows), DB); } catch (e) { note('seed ' + seed + ': the book would not load: ' + errLine(e)); continue; }
    const to = addDays(D0, 6), min = callMinSecsOf(null);
    for (const [label, from, toD, teams] of [['admin', D0, to, null], ['team T1', D0, to, teamMatchList(['T1'])], ['empty window', '2030-01-01', '2030-01-07', null]]) {
      const tag = 'seed ' + seed + ' ' + label;
      try {
        const old = sqlRows('call_report_rollup', from, toD, teams);
        for (const [what, extra] of [['{}', ", '{}'::jsonb"], ['null', ', null'], ['no fourth argument', '']]) {
          if (asSet(sqlRows('call_report_rollup_people', from, toD, teams, extra)) !== asSet(old)) note(tag + ': with ' + what + ' the new function does not count what call_report_rollup counts');
        }
        const got = sqlRows('call_report_rollup_people', from, toD, teams, `, ${q(JSON.stringify(same))}::jsonb`);
        const want = callRollupRows(reportRef(from, toD, teams), r => (r.user_id != null && same[r.user_id]) || r.user_id, min);
        if (asSet(got) !== asSet(want)) {
          const A = new Set(got.map(rowKey)), B = new Set(want.map(rowKey));
          note(tag + ': with ' + JSON.stringify(same) + ' the database differs from JavaScript (only in the database: ' + ([...A].find(x => !B.has(x)) || 'none') + '; only in JavaScript: ' + ([...B].find(x => !A.has(x)) || 'none') + ')');
        }
        if (seen && asSet(got) !== asSet(old)) seen.merged++;
      } catch (e) { note(tag + ': raised: ' + errLine(e)); }
    }
  }
};

const canCall = r => psqlTo(`select has_function_privilege('${r}', 'call_report_rollup_people(date, date, text[], jsonb)', 'execute')`, DB).trim();
const asFile = fails => {
  const note = m => { if (fails.length < 14) fails.push(m); };
  if (!(FILE.length < 10000)) note('the file is ' + FILE.length + ' characters: over what one paste is trusted with');
  if (FILE.split('\n').some(l => /^\s/.test(l))) note('a line of the file starts with a blank');
  if (/[^\x09\x0A\x20-\x7E]/.test(FILE)) note('the file holds a character that is not plain text');
  if (!/^-- END OF RUN-ME-140$/.test(FILE.split('\n').filter(Boolean).pop())) note('the file does not end with its END line');
  let out; try { psqlTo(FILE, DB); out = psqlTo(FILE, DB).trim().split('\n'); } catch (e) { note('the file did not run twice as one text: ' + errLine(e)); return; }
  if (out.length !== 3) note('the answer is not three lines: ' + JSON.stringify(out));
  if (out[0] !== 'counts the same with no second phone\tyes') note('the first line of the answer is not yes: ' + out[0]);
  if (canCall('service_role') !== 't') note('service_role cannot call the function');
  for (const r of ['anon', 'authenticated', 'public']) if (canCall(r) !== 'f') note(r + ' can call the function');
};

const setUp = () => {
  try { psqlTo(`drop database if exists ${DB};`, admin); } catch {}
  psqlTo(`create database ${DB} template template0 encoding 'UTF8';`, admin);
  psqlTo(read('schema.sql'), DB);
  // as Supabase sets up every project: a function made in public is granted to the three API roles by default, so the file's own revoke is what keeps anon out.
  // The real table's two checks allow only what the phone's sync writes; the books also hold the variants a table without them could, as reached-rule.mjs does.
  psqlTo(`do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter table call_logs drop constraint if exists call_logs_outcome_check, drop constraint if exists call_logs_category_check;`, DB);
  // the sign-ins the calls belong to (call_logs.user_id is a link to them), two of them one leader's phones, for the file's own counts
  psqlTo("insert into call_users (user_id, name, is_leader, role, staff_id) values ('U1','A LEADER',true,'Recovery Officer',null), ('U2','A LEADER',true,'Recovery Officer',null), ('U3','O',false,'OFFICER','X1'), ('U4','O',false,'OFFICER','X1'), ('U5','P',false,'OFFICER','X2');", DB);
  psqlTo(read('RUN-ME-042-call-counting-rule.sql'), DB);
  psqlTo(read('RUN-ME-078-call-board-rollup.sql'), DB);
  psqlTo(read('RUN-ME-088-reached-is-a-conversation.sql'), DB);
};

let code = 0;
try {
  setUp();
  const fails = [], seen = { merged: 0 };
  asFile(fails);
  answers(Array.from({ length: 30 }, (_, i) => i + 1), fails, seen);
  if (!seen.merged) fails.push('no random book showed the mapping doing anything: the check does not test it');
  const from = "coalesce(p_same ->> (user_id::text), user_id::text) as user_id", toText = 'user_id::text as user_id';
  if (FILE.split(from).length !== 2) fails.push('the break does not apply: the mapping is not written as expected');
  else {
    psqlTo(FILE.replace(from, () => toText), DB);
    const broken = [];
    answers([1, 2, 3, 4, 5, 6], broken);
    if (!broken.length) fails.push('with the mapping ignored every book still agreed: the check does not test it');
    psqlTo(FILE, DB);
  }
  if (fails.length) { code = 1; console.log('FAILED:\n' + fails.join('\n')); }
  else console.log('OK: 30 random books, the file run twice, its grants, and the break caught. Books where the mapping changed the answer: ' + seen.merged + ' of 90.');
} finally {
  try { psqlTo(`drop database if exists ${DB};`, admin); } catch (e) { console.log('could not drop ' + DB); }
}
process.exit(code);
