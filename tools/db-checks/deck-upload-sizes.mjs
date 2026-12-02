/* EVERY DEFAULTERS UPLOAD THE BOOK HOLDS, AND ITS SIZE -- db/RUN-ME-097, run for real on a PostgreSQL (docs/HANDOFF.md Part 192).

     "Always Use sql for anything you can't directly reach" -- the owner, 2 Dec 2026

   Until 2 Dec the Upload page could send ONE PART of a deck as the whole deck. Whether that ever happened on the live book cannot be
   seen from a chat, so the owner is handed a read-only query. It passes here only when:
     1. THE BOOK IS THE REAL ONE: the whole of db/schema.sql in a scratch database (upload_batch is a uuid there, created_at a
        timestamptz: the first run of RUN-ME-061 failed on the live book because its fixture had declared a text).
     2. IT RUNS WHOLE AS ONE TEXT, inside a READ ONLY transaction, and every line it prints equals a line worked out again in
        JavaScript from the list of uploads the fixture was made from (the day, the East Africa time, rows, customers, teams,
        the share of the largest, newest or replaced, the LOOK words, the first eight characters of the batch).
     3. THE CASES ARE IN THE BOOK: a whole deck in six slices; an upload of exactly 10,000 rows; a small remainder alone; a
        replaced upload and the newer one of the same day and kind; rows with no batch id; an upload that repeats customers;
        an upload on the first day of the window and one the day before it (not listed); a time that crosses midnight in
        East Africa and not in UTC; an upload begun later and finished earlier than the one that stands.
     4. IT CHANGES NOTHING: the table has the same rows and the same checksum afterwards.
     5. EVERY ONE of a list of deliberate breaks of the file changes the answer or makes it fail.

       PGHOST=/var/run/postgresql PGUSER=postgres node tools/db-checks/deck-upload-sizes.mjs

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did what it says. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const FILE = rd('db/RUN-ME-097-defaulter-uploads-and-their-sizes-read-only.sql');
const DB = 'hope_uploadsizes';
const sh = (sql, db) => execFileSync('psql', ['-X', '-q', '-At', '-F', ' | ', '-v', 'ON_ERROR_STOP=1', '-d', db, '-f', '-'],
  { input: sql, env: process.env, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['pipe', 'pipe', 'pipe'] });
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); };
const lines = out => out.trim().split('\n').filter(Boolean);

/* THE UPLOADS OF THE FIXTURE. at = the first slice's time (UTC); a slice is 2,000 rows and the next one lands 70 seconds later, so a
   whole deck's first and last rows are minutes apart (the query takes the FIRST for "uploaded" and the LAST for "newest"). */
const SLICE = 2000, GAP_S = 70;
const UP = [
  { day: '2026-11-23', kind: 'initial', id: '00000000-0000-4000-8000-000000000001', n: 10400, at: '2026-11-23T02:05:00Z', teams: 6 },   // the day before the window: never listed
  { day: '2026-11-24', kind: 'initial', id: '11111111-0000-4000-8000-000000000002', n: 10450, at: '2026-11-24T02:10:00Z', teams: 6 },   // the first day of the window
  { day: '2026-11-24', kind: 'current', id: '22222222-0000-4000-8000-000000000003', n: 9900, at: '2026-11-24T17:02:00Z', teams: 6 },
  { day: '2026-11-25', kind: 'initial', id: '33333333-0000-4000-8000-000000000004', n: 10000, at: '2026-11-25T02:20:00Z', teams: 6 },   // exactly the loan system's limit
  { day: '2026-11-25', kind: 'current', id: '44444444-0000-4000-8000-000000000005', n: 450, at: '2026-11-25T16:40:00Z', teams: 2 },     // a remainder alone, then replaced
  { day: '2026-11-25', kind: 'current', id: '55555555-0000-4000-8000-000000000006', n: 9800, at: '2026-11-25T17:15:00Z', teams: 6 },
  { day: '2026-11-26', kind: 'initial', id: null, n: 10300, at: '2026-11-26T02:00:00Z', teams: 6 },                                    // rows with no batch id
  { day: '2026-11-26', kind: 'current', id: '66666666-0000-4000-8000-000000000007', n: 5000, at: '2026-11-26T21:30:00Z', teams: 3 },    // half a deck; 00:30 on the 27th in East Africa
  { day: '2026-11-27', kind: 'initial', id: '77777777-0000-4000-8000-000000000008', n: 10200, at: '2026-11-27T02:00:00Z', teams: 6, dup: 37 },   // 37 rows repeat a customer
  { day: '2026-11-27', kind: 'current', id: '88888888-0000-4000-8000-000000000009', n: 9650, at: '2026-11-27T12:00:00Z', teams: 6 },    // five slices: its LAST row lands at 12:04:40
  { day: '2026-11-27', kind: 'current', id: '99999999-0000-4000-8000-00000000000a', n: 1900, at: '2026-11-27T12:02:00Z', teams: 6 },    // one slice, begun later and finished earlier: NOT the newest
];
const WINDOW_FROM = '2026-11-24';

const insertOf = (u, i) => {
  const dup = u.dup || 0;
  // ref: the row number, except the last `dup` rows, which repeat the first ones
  return `insert into defaulter_snapshots(ref, full_name, team, snapshot_type, snapshot_date, upload_batch, created_at)
select (${(i + 1) * 100000} + case when g > ${u.n - dup} then g - ${u.n - dup} else g end)::text, 'NAME ' || g, 'T' || (1 + g % ${u.teams}), '${u.kind}', date '${u.day}', ${u.id ? `'${u.id}'::uuid` : 'null'},
       timestamptz '${u.at}' + ((g - 1) / ${SLICE}) * interval '${GAP_S} seconds'
from generate_series(1, ${u.n}) g;`;
};

// the answer, worked out again here
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const p2 = n => String(n).padStart(2, '0');
function model(ups, from) {
  const inWin = ups.filter(u => u.day >= from).map(u => {
    const first = Date.parse(u.at), last = first + Math.floor((u.n - 1) / SLICE) * GAP_S * 1000;
    return { ...u, first, last, upload: u.id || 'no batch id', customers: u.n - (u.dup || 0) };
  });
  const largest = {};
  for (const u of inWin) largest[u.kind] = Math.max(largest[u.kind] || 0, u.n);
  for (const u of inWin) {
    const same = inWin.filter(x => x.day === u.day && x.kind === u.kind).sort((a, b) => b.last - a.last || (a.upload < b.upload ? 1 : -1));
    u.standing = same[0] === u ? 'newest' : 'replaced';
    const L = largest[u.kind];
    u.look = u.n === 10000 ? 'LOOK: exactly 10,000 rows, the limit of one file of the loan system: probably the first part alone'
      : u.n < 0.6 * L ? 'LOOK: far fewer rows than the largest ' + u.kind + ' upload: probably a part alone'
      : u.customers < u.n ? 'LOOK: ' + (u.n - u.customers) + ' rows repeat a customer' : '';
    u.pct = Math.round(100 * u.n / L) + '%';
  }
  inWin.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0) || ((a.kind === 'initial' ? 0 : 1) - (b.kind === 'initial' ? 0 : 1)) || a.first - b.first || (a.upload < b.upload ? -1 : 1));
  return inWin.map(u => {
    const d = new Date(u.day + 'T00:00:00Z'), e = new Date(u.first + 3 * 3600 * 1000);   // East Africa is UTC+3, no summer time
    return [u.day + ' ' + DOW[d.getUTCDay()], u.kind, p2(e.getUTCDate()) + ' ' + MON[e.getUTCMonth()] + ' ' + p2(e.getUTCHours()) + ':' + p2(e.getUTCMinutes()),
      u.n, u.customers, u.teams, u.pct, u.standing, u.look, u.upload.slice(0, 8)].join(' | ');
  });
}

const runFile = (text, db) => lines(sh('begin transaction read only;\n' + text + '\ncommit;', db));
const sum = db => sh("select count(*) || ' ' || coalesce(md5(string_agg(id::text || ref || coalesce(upload_batch::text, '') || created_at::text, ',' order by id)), '') from defaulter_snapshots", db).trim();

sh('drop database if exists ' + DB, 'postgres'); sh('create database ' + DB, 'postgres');
try {
  sh(rd('db/schema.sql'), DB);
  sh(`insert into teams(team) select 'T' || g from generate_series(1, 6) g on conflict do nothing;\n` + UP.map(insertOf).join('\n') + '\nanalyze;', DB);
  const types = lines(sh("select column_name || ':' || data_type from information_schema.columns where table_schema = 'public' and table_name = 'defaulter_snapshots' and column_name in ('upload_batch', 'created_at', 'snapshot_date', 'snapshot_type', 'ref', 'team') order by 1", DB));
  check(types.join(',') === 'created_at:timestamp with time zone,ref:text,snapshot_date:date,snapshot_type:text,team:text,upload_batch:uuid', 'the table is the real schema\'s: upload_batch is a uuid, created_at a timestamptz');

  const before = sum(DB);
  const want = model(UP, WINDOW_FROM);
  const got = runFile(FILE, DB);
  check(got.length === want.length && want.length === UP.length - 1, `one row for every upload in the window (${got.length} of ${want.length}); the day before the window is not listed`);
  let same = got.length === want.length;
  for (let i = 0; i < want.length; i++) if (got[i] !== want[i]) { same = false; console.log('      got:  ' + got[i] + '\n      want: ' + want[i]); }
  check(same, 'every printed line equals the line worked out again from the fixture\'s list of uploads');
  const by = re => got.filter(l => re.test(l));
  check(by(/\| 10000 \| 10000 \|.*\| newest \| LOOK: exactly 10,000 rows/).length === 1, 'an upload of exactly 10,000 rows says so, and that it is the newest of its day');
  check(by(/current \| .* \| 450 \| 450 \| 2 \| 5% \| replaced \| LOOK: far fewer rows/).length === 1, 'a small remainder alone says LOOK, and "replaced" once a whole upload followed it');
  check(by(/current \| 27 Nov 00:30 \| 5000 \|.*\| newest \| LOOK: far fewer rows/).length === 1, 'half a deck as the newest of its day says LOOK; its time is East Africa\'s (00:30 on the 27th, for a 26 Nov deck)');
  check(by(/initial \| .* \| 10300 \| 10300 \| 6 \| 99% \| newest \|  \| no batch$/).length === 1, 'rows with no batch id are one upload, named so (the uuid is read as text)');
  check(by(/\| 10200 \| 10163 \|.*LOOK: 37 rows repeat a customer/).length === 1, 'an upload that repeats customers says how many rows repeat');
  check(by(/2026-11-27 Fri \| current \| 27 Nov 15:00 \| 9650 .*\| newest \|/).length === 1 && by(/2026-11-27 Fri \| current \| 27 Nov 15:02 \| 1900 .*\| replaced \| LOOK: far fewer/).length === 1,
    'of two uploads of one day and kind, the one whose LAST row is newer is the newest (the batch rule), whichever began later');
  check(by(/\| 9900 \| 9900 \| 6 \| 100% \| newest \|  \|/).length === 1 && by(/\| 10450 \| 10450 \| 6 \| 100% \| newest \|  \|/).length === 1, 'each kind is measured against the largest upload of ITS kind');
  check(runFile(FILE, DB).join('\n') === got.join('\n'), 'a second run prints the same');
  check(sum(DB) === before, 'the table is unchanged: the same rows, the same checksum');
  check(FILE.length < 10000 && /-- END OF RUN-ME-097/.test(FILE.trim().split('\n').pop()), 'the file is under 10,000 characters and ends with its END line');

  // DELIBERATE BREAKS: each one must change the answer or make the file fail
  const BREAKS = [
    ['the batch is compared as a uuid with a text (the fault of RUN-ME-061)', /coalesce\(s\.upload_batch::text, 'no batch id'\) as upload/, "coalesce(s.upload_batch, 'no batch id') as upload"],
    ['the first day of the window is left out', 'where s.snapshot_date >= win.from_day', 'where s.snapshot_date > win.from_day'],
    ['the window is gone', 'where s.snapshot_date >= win.from_day', 'where true'],
    ['the limit of one file is 1,000', 'when v.rows_n = 10000 then', 'when v.rows_n = 1000 then'],
    ['a part alone is under 6% of the largest', 'when v.rows_n < 0.6 * v.largest then', 'when v.rows_n < 0.06 * v.largest then'],
    ['the largest is of every kind together', 'max(u.rows_n) over (partition by u.kind) as largest', 'max(u.rows_n) over () as largest'],
    ['the OLDEST upload of a day is called the newest', 'order by u.last_row desc, u.upload desc) as newest_first', 'order by u.last_row asc, u.upload desc) as newest_first'],
    ['the newest is judged by an upload\'s FIRST row', 'order by u.last_row desc, u.upload desc) as newest_first', 'order by u.first_row desc, u.upload desc) as newest_first'],
    ['the newest is judged across both kinds of a day', 'row_number() over (partition by u.day, u.kind order by', 'row_number() over (partition by u.day order by'],
    ['customers are not counted distinctly', 'count(distinct s.ref) as customers', 'count(s.ref) as customers'],
    ['teams are not counted distinctly', 'count(distinct s.team) as teams', 'count(s.team) as teams'],
    ['the time is UTC, not East Africa\'s', "at time zone 'Africa/Dar_es_Salaam'", "at time zone 'UTC'"],
    ['the time printed is the LAST row\'s', "to_char(v.first_row at time zone", "to_char(v.last_row at time zone"],
    ['the kinds are not kept apart', "group by s.snapshot_date, s.snapshot_type, coalesce(s.upload_batch::text, 'no batch id')", "group by s.snapshot_date, coalesce(s.upload_batch::text, 'no batch id')"],
    ['uploads of one day are run together', "select s.snapshot_date as day, s.snapshot_type as kind, coalesce(s.upload_batch::text, 'no batch id') as upload,", "select s.snapshot_date as day, s.snapshot_type as kind, 'all'::text as upload,"],
    ['the repeats are never said', "when v.customers < v.rows_n then", "when false then"],
    ['current is listed before initial', "case v.kind when 'initial' then 0 else 1 end", "case v.kind when 'initial' then 1 else 0 end"],
    ['it writes', "set local jit = off;", "set local jit = off;\ndelete from public.defaulter_snapshots where false;"],
  ];
  let caught = 0;
  for (const [name, from, to] of BREAKS) {
    const broken = FILE.replace(from, to);
    if (broken === FILE) { check(false, 'break could not be built: ' + name); continue; }
    let out = null, err = false;
    try { out = runFile(broken, DB).join('\n'); } catch (e) { err = true; }
    const ok = err || out !== got.join('\n');
    if (ok) caught++; else console.log('      NOT CAUGHT: ' + name);
  }
  check(caught === BREAKS.length, `${caught} of ${BREAKS.length} deliberate breaks of the file change the answer or make it fail`);
  check(sum(DB) === before, 'after the breaks the table is still unchanged');
} finally {
  sh('drop database if exists ' + DB, 'postgres');
}
console.log(failed ? `\n${failed} CHECK(S) FAILED` : '\nALL GOOD: the file lists every upload in the window, says which is the newest, and names a part sent alone');
process.exit(failed ? 1 : 0);
