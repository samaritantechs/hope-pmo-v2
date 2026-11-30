/* THE EXTRA FOLLOWUP SET -- db/RUN-ME-096, run for real on a PostgreSQL.

     "add a 18 in a cycle icon so as to notice extra followeiup customers by just card" -- the owner, 30 Nov 2026 (handbook Part 179)

   db/RUN-ME-096 adds ONE read-only function, extra_followup_refs(p_cutoff): the REFs of every customer in Extra followup (on the newest current defaulters deck with a chronic date older than the
   line the app hands in, or with a checklist in writeoff_cases) as ONE jsonb value. The call app asks for it once for the whole process and marks the lists from memory (api/_lib/extra-marks.js).
   It is pasted by hand into the live book's SQL editor, so it is not believed on a reading. It passes only when:
     1. THE BOOK IS THE REAL ONE: the whole of db/schema.sql in a scratch database, RUN-ME-094 run on it (the checklist table), and a plain role standing for the public API's own (hope_app).
     2. THE FILE RUNS as one transaction (psql -1, as the editor does), answers one row, runs again, and runs with every line indented (an editor that adds indentation answers the same).
     3. THE RULE, on hand-made books: the line itself is not old, the day before it is; a missing chronic date is never old; only the NEWEST CURRENT day counts (an initial row never does, an older
        day never does, a day that has only initial rows is not the newest current day); a REF is trimmed and in capitals and a blank one is nobody; a customer on two weekdays' decks is once; a
        customer a corrected re-upload dropped is still in the set (by date, not batch: said in the file); a checklist customer is in the set whether or not they are old or on a deck, and once;
        a NULL line leaves only the checklists; a book with no current deck answers {"day": null, "refs": []}; refs is always an array.
     4. THE ANSWER EQUALS A MODEL (test/extra-followup-model.mjs, written out separately and shared with the fake database the app's tests read) on random books and three lines each, with the
        checklist table and without it (a book where RUN-ME-094 was never run: the cases are simply none).
     5. IT ONLY READS: the tables are the same after it, it is STABLE, it carries a time limit of its own (5 seconds), and the API's own role cannot call it while the server's role can.
     6. THE COST IN PAGES (heap and indexes together, the number a cold disk is paid in), on a book of 800,000 deck rows (forty days of 20,400): with a day's rows written in a block, the layout
        uploads really have, one call touches a small share of the table; with every row in a random place (the worst) it never touches more than the table once.
     7. EVERY ONE of a list of deliberate breaks of the file makes a check fail (an SQL error alone does not count as caught). One break is NOT in the list on purpose: this cluster only has the C
        locale, so taking `collate "C"` out cannot change an answer here; the file says it, and a test pins the words.

       PGHOST=/var/run/postgresql PGUSER=postgres node tools/db-checks/extra-followup-refs.mjs

   FAST=1 runs the real file only; ONLY=<words> runs the breaks whose name matches. It makes, uses and drops its own scratch databases and its roles. NEVER point it at the live book.
   Exit code 0 = the file did what it says, and failed when broken. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { extraFollowupModel } from '../../test/extra-followup-model.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const F96 = rd('db/RUN-ME-096-extra-followup-refs.sql');
const F94 = rd('db/RUN-ME-094-write-off.sql');
const SCHEMA = rd('db/schema.sql');
const env = process.env;
const PIPES = ['pipe', 'pipe', 'pipe'];
const run = (sql, db, one = false) => execFileSync('psql', ['-X', '-q', '-At', '-F', ' | ', '-v', 'ON_ERROR_STOP=1', ...(one ? ['-1'] : []), '-d', db, '-f', '-'], { input: sql, env, encoding: 'utf8', maxBuffer: 1 << 28, stdio: PIPES });
const tryRun = (sql, db, one = true) => { try { return { out: run(sql, db, one) }; } catch (e) { return { err: String(e.stderr || e.message) }; } };
const roleHad = r => run("select count(*) from pg_roles where rolname = '" + r + "'", 'postgres').trim() === '1';
const ROLES = ['hope_app', 'service_role', 'anon', 'authenticated'];
const had = Object.fromEntries(ROLES.map(r => [r, roleHad(r)]));
for (const r of ROLES) if (!had[r]) run('create role ' + r + ' nologin', 'postgres');
const q = s => s === null || s === undefined ? 'null' : "'" + String(s).replace(/'/g, "''") + "'";
// jsonb keeps an object's keys in its own order (shortest first), so two answers are compared by their keys sorted, never by the order they were printed in
const canon = o => (o && typeof o === 'object' && !Array.isArray(o)) ? JSON.stringify(o, Object.keys(o).sort()) : JSON.stringify(o);
const same = (a, b) => canon(a) === canon(b);

const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const DY = d => ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(d + 'T12:00:00Z').getUTCDay()];
const addDay = (d, n) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const uid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');

/** A scratch database from the real schema, with the two date indexes the live book has (RUN-ME-011 / 012, which db/schema.sql does not make) and, when asked, RUN-ME-094's checklist table. */
const freshDb = (DB, withCases = true) => {
  run('drop database if exists ' + DB, 'postgres'); run('create database ' + DB, 'postgres'); run(SCHEMA, DB);
  run('grant usage on schema public to hope_app;', DB);
  run('create index if not exists idx_def_snap_date on public.defaulter_snapshots (snapshot_date); create index if not exists idx_def_snap_date_type on public.defaulter_snapshots (snapshot_date, snapshot_type);', DB);
  run("insert into public.teams (team) values ('AAA'), ('BBB') on conflict do nothing;", DB);
  if (withCases) run(F94, DB);
};
let seq = 0;
/** rows: [{ ref, type, date, chronic, wd?, batch? }] */
const putDeck = (db, rows) => {
  run('delete from public.defaulter_snapshots;', db);
  if (!rows.length) return;
  run('insert into public.defaulter_snapshots (ref, team, snapshot_type, weekday, snapshot_date, chronic_date, upload_batch, created_at) values\n' + rows.map(r =>
    '(' + [q(r.ref), "'AAA'", q(r.type), q(r.wd || DY(r.date)), q(r.date), q(r.chronic === undefined ? null : r.chronic), q(uid(r.batch || ++seq)), "now()"].join(', ') + ')').join(',\n') + ';', db);
};
const putCases = (db, refs) => {
  run('delete from public.writeoff_cases;', db);
  if (refs.length) run('insert into public.writeoff_cases (ref, team, reasons) values ' + refs.map(r => '(' + q(r) + ", 'AAA', '{1}')").join(', ') + ';', db);
};
const askAll = (db, cutoffs) => run(cutoffs.map(c => 'select public.extra_followup_refs(' + (c == null ? 'null::date' : q(c) + '::date') + ');').join('\n'), db).trim().split('\n').map(l => JSON.parse(l));
const ask = (db, cutoff) => askAll(db, [cutoff])[0];
const modelOf = (rows, cases, cutoff) => extraFollowupModel({ deck: rows.map(r => ({ ref: r.ref, snapshot_type: r.type, snapshot_date: r.date, chronic_date: r.chronic === undefined ? null : r.chronic })), cases: cases == null ? null : cases.map(ref => ({ ref })), cutoff });

const CUT = '2025-06-01';
/** Runs every check against a database where `file` has been run; returns the names of the checks that FAILED. `full` also times the big book. */
function checks(file, DB, full, say) {
  const failed = [];
  const check = (ok, what) => { if (!ok) failed.push(what); if (say) console.log((ok ? 'ok    ' : 'FAIL  ') + what); };
  freshDb(DB, true);
  try {
    // 2. the file as a file
    const first = tryRun(file, DB, true);
    check(!!first.out && /^\s*\|\s*0\s*\|\s*0\s*$/.test(first.out), 'the file runs as ONE transaction and its last select answers one row (no deck yet: no day, no customers, no checklists)');
    check(!!tryRun(file, DB, true).out, 'it runs a second time (create or replace)');
    if (!first.out) return failed;                                    // nothing below can be asked of a function that is not there
    const ind = tryRun(file.split('\n').map(l => '    ' + l).join('\n'), DB, true);
    check(!!ind.out && /\|\s*0\s*\|\s*0/.test(ind.out), 'the same text with every line indented runs and answers the same (an editor that adds indentation does no harm)');
    // 3. the rule, by hand
    const day1 = '2026-11-27', day0 = '2026-11-26';
    const book = (rows, cases, cutoff, expect, what) => {
      putDeck(DB, rows); if (cases) putCases(DB, cases); else putCases(DB, []);
      const got = ask(DB, cutoff);
      check(same(got.refs, expect), what + ' (got ' + JSON.stringify(got.refs) + ')');
      check(same(got, modelOf(rows, cases || [], cutoff)), '... and the whole answer equals the model: ' + what);
      return got;
    };
    check(same(ask(DB, CUT), { day: null, cutoff: CUT, refs: [], cases: 0 }), 'a book with no deck answers {"day": null, "refs": []}: refs is an array, never null');
    book([
      { ref: 'A1', type: 'current', date: day1, chronic: '2025-05-31' },                       // the day before the line: old
      { ref: 'A2', type: 'current', date: day1, chronic: '2025-06-01' },                       // the line itself: NOT over it
      { ref: 'A3', type: 'current', date: day1, chronic: '2025-06-02' },
      { ref: 'A4', type: 'current', date: day1, chronic: null },                               // no chronic date is never old
      { ref: 'A5', type: 'current', date: day1, chronic: '2020-01-01', wd: 'FRI' },
      { ref: 'A5', type: 'current', date: day1, chronic: '2020-01-01', wd: 'THU' },            // on two weekdays' decks: once
      { ref: '  a6 ', type: 'current', date: day1, chronic: '2024-01-01' },                   // trimmed and in capitals
      { ref: '', type: 'current', date: day1, chronic: '2020-01-01' },                         // blank: nobody
      { ref: '   ', type: 'current', date: day1, chronic: '2020-01-01' },
      { ref: 'a7', type: 'current', date: day1, chronic: '2020-01-01' },
      { ref: 'B1', type: 'initial', date: day1, chronic: '2020-01-01' },                       // an initial row never counts
      { ref: 'C1', type: 'current', date: day0, chronic: '2020-01-01' },                       // an older day never counts
    ], [], CUT, ['A1', 'A5', 'A6', 'A7'], 'the line, the types, the day, the REF and the weekdays');
    const g2 = book([
      { ref: 'D1', type: 'current', date: day0, chronic: '2020-01-01' },
      { ref: 'D2', type: 'initial', date: day1, chronic: '2020-01-01' },                       // the newest day has only initial rows
    ], [], CUT, ['D1'], 'a day that has only initial rows is not the newest CURRENT day');
    check(g2.day === day0, 'the answer says which day it read (' + g2.day + ')');
    const g3 = book([{ ref: 'E0', type: 'current', date: day1, chronic: '2020-01-01' }], ['E1', ' a1 ', 'e0'], CUT, ['A1', 'E0', 'E1'], 'a checklist customer is in the set, on a deck or not, once');
    check(g3.cases === 3, 'cases counts the checklist customers (' + g3.cases + ')');
    book([{ ref: 'F1', type: 'current', date: day1, chronic: '2020-01-01' }], ['G1'], null, ['G1'], 'a NULL line leaves only the checklists');
    book([{ ref: 'H1', type: 'initial', date: day1, chronic: '2020-01-01' }], ['G2'], CUT, ['G2'], 'with no current deck at all only the checklists are left');
    putCases(DB, []);
    putDeck(DB, [{ ref: 'U1', type: 'current', date: day1, chronic: '2020-01-01', batch: 700 }, { ref: 'U2', type: 'current', date: day1, chronic: '2020-01-01', batch: 700 },
      { ref: 'U2', type: 'current', date: day1, chronic: '2020-01-01', batch: 701 }]);                 // a corrected re-upload of the same day dropped U1
    check(same(ask(DB, CUT).refs, ['U1', 'U2']), 'a customer a corrected same-day re-upload dropped is still in the set: it is by date, not by batch (no list holds such a customer)');
    // 4. the answer equals the model on random books, with the checklist table and without it
    const POOL = ['R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R08', 'R09', 'R10', 'R11', 'R12', 'A-1', 'A1', 'A_1', 'a2', 'Z9'];
    const VARIANT = [r => r, r => r, r => ' ' + r + ' ', r => r.toLowerCase(), r => r + ' '];
    const makeBook = seed => {
      const rnd = mulberry32(seed), pick = a => a[Math.floor(rnd() * a.length)];
      const DAYS = ['2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'];
      const rows = [];
      for (const d of DAYS) for (const type of ['initial', 'current']) {
        if (rnd() < 0.2) continue;
        for (const ref of POOL) {
          if (rnd() < 0.35) continue;
          const c = rnd();
          const chronic = c < 0.15 ? null : addDay(CUT, Math.floor(rnd() * 9) - 4);               // around the line, both sides, and the line itself
          rows.push({ ref: pick(VARIANT)(ref), type, date: d, chronic, wd: rnd() < 0.8 ? DY(d) : pick(['MON', 'TUE', 'WED', 'THU', 'FRI']), batch: 1000 + Math.floor(rnd() * 4) });
        }
        if (rnd() < 0.3) rows.push({ ref: pick(['', ' ', '  ']), type, date: d, chronic: '2020-01-01' });
      }
      const cases = POOL.filter(() => rnd() < 0.25).map(pick(VARIANT).bind(null)).concat(rnd() < 0.2 ? [''] : []);
      return { rows, cases };
    };
    const seeds = full ? 90 : 25;
    let bad = 0, firstBad = null;
    for (let s = 1; s <= seeds; s++) {
      const { rows, cases } = makeBook(s);
      putDeck(DB, rows); putCases(DB, cases.filter(Boolean));
      const cutoffs = [CUT, addDay(CUT, -3), null];
      const got = askAll(DB, cutoffs);
      cutoffs.forEach((c, i) => { if (!same(got[i], modelOf(rows, cases.filter(Boolean), c))) { bad++; firstBad = firstBad || ('seed ' + s + ' line ' + c); } });
    }
    check(bad === 0, 'the answer equals the model on ' + seeds + ' random books and three lines each' + (bad ? ' (' + bad + ' differ; first: ' + firstBad + ')' : ''));
    // the same file on a book where RUN-ME-094 was never run
    const DBn = DB + '_n';
    freshDb(DBn, false);
    const noTable = tryRun(file, DBn, true);
    check(!!noTable.out, 'on a book where RUN-ME-094 was never run the file still runs (the checklist table is not required)');
    if (noTable.out) {
      let badN = 0;
      for (let s = 1; s <= (full ? 30 : 10); s++) {
        const { rows } = makeBook(s + 500);
        putDeck(DBn, rows);
        const got = askAll(DBn, [CUT, null]);
        [CUT, null].forEach((c, i) => { if (!same(got[i], modelOf(rows, null, c))) badN++; });
      }
      check(badN === 0, 'and without the checklist table it answers exactly the old customers, cases 0');
    }
    run('drop database if exists ' + DBn, 'postgres');
    // 5. it only reads
    putDeck(DB, [{ ref: 'K1', type: 'current', date: day1, chronic: '2020-01-01' }]); putCases(DB, ['K2']);
    const before = run('select (select count(*) from public.defaulter_snapshots) || \'/\' || (select count(*) from public.writeoff_cases)', DB).trim();
    ask(DB, CUT);
    check(run('select (select count(*) from public.defaulter_snapshots) || \'/\' || (select count(*) from public.writeoff_cases)', DB).trim() === before, 'the tables are the same after a call');
    check(run("select provolatile from pg_proc where oid = to_regprocedure('public.extra_followup_refs(date)')", DB).trim() === 's', 'the function is STABLE (read-only)');
    check(/statement_timeout=5s/.test(run("select proconfig::text from pg_proc where oid = to_regprocedure('public.extra_followup_refs(date)')", DB)), 'it has a time limit of its own (5 seconds): a statement the app has stopped waiting for does not run on to the role\'s limit');
    check(run("select has_function_privilege('hope_app', 'public.extra_followup_refs(date)', 'execute'), has_function_privilege('service_role', 'public.extra_followup_refs(date)', 'execute'), has_function_privilege('anon', 'public.extra_followup_refs(date)', 'execute')", DB).trim() === 'f | t | f',
      'the API\'s own roles cannot call it (it lists customers\' REFs), the server\'s role can');
    // 6. the cost in pages
    if (full) {
      const HEAP = "pg_stat_get_xact_blocks_fetched('public.defaulter_snapshots'::regclass) + (select coalesce(sum(pg_stat_get_xact_blocks_fetched(i.indexrelid)), 0) from pg_index i where i.indrelid = 'public.defaulter_snapshots'::regclass)";
      const pages = sql => +run('begin; ' + sql + "; select 'PAGES', " + HEAP + '; commit;', DB).split('\n').find(l => l.startsWith('PAGES')).split(' | ')[1];
      const load = ordered => {
        run('truncate public.defaulter_snapshots; delete from public.writeoff_cases;', DB);
        run("insert into public.teams (team) select 'T' || lpad(i::text, 2, '0') from generate_series(1, 30) i on conflict do nothing;", DB);
        const body = "select 'R' || lpad(((t - 1) * 340 + c)::text, 5, '0') as ref, 'T' || lpad(t::text, 2, '0') as team, ty as snapshot_type, to_char(d, 'DY') as weekday, d as snapshot_date, "
          + "(date '2024-01-01' + ((c * 7 + t) % 900)) as chronic_date, ('00000000-0000-4000-8000-' || lpad((t * 1000 + extract(doy from d)::int)::text, 12, '0'))::uuid as upload_batch, "
          + "(d + time '08:00' + (ty = 'current')::int * interval '12 hours') as created_at from generate_series(date '2026-10-19', date '2026-11-27', interval '1 day') d, generate_series(1, 30) t, generate_series(1, 340) c, (values ('initial'), ('current')) v(ty)";
        run('insert into public.defaulter_snapshots (ref, team, snapshot_type, weekday, snapshot_date, chronic_date, upload_batch, created_at) '
          + (ordered ? body + ' order by d, t, c, ty' : 'select * from (' + body + ') z order by md5(ref || snapshot_date::text || snapshot_type)') + ';', DB);
        run('analyze public.defaulter_snapshots;', DB);
      };
      load(true);
      const tableBlocks = +run("select relpages from pg_class where oid = 'public.defaulter_snapshots'::regclass", DB).trim();
      const rowsToday = 30 * 340;
      const t0 = Date.now(); const blockPages = pages("select public.extra_followup_refs('" + CUT + "')"); const ms = Date.now() - t0;
      const got = ask(DB, CUT);
      const wantN = extraFollowupModel({ deck: [{ ref: 'x', snapshot_type: 'current', snapshot_date: '2026-11-27', chronic_date: '2020-01-01' }], cutoff: CUT }).refs.length;     // the model is exercised on its own book above
      check(got.day === '2026-11-27' && Array.isArray(got.refs) && got.refs.length > 3000 && wantN === 1, 'on the big book the newest current day is read and thousands of customers come back (' + got.refs.length + ' refs, ' + JSON.stringify(got).length + ' bytes)');
      if (say) console.log('      buffers touched by one call on ' + tableBlocks + ' table pages, rows written in blocks (the layout uploads have): ' + blockPages + ' (about ' + ms + ' ms including psql start)');
      check(blockPages <= tableBlocks * 0.2, 'with a day\'s rows written in a block, one call touches a small share of the table (' + blockPages + ' buffers of ' + tableBlocks + ' table pages), not the whole of it: the day is read through its index');
      load(false);
      const tableBlocksR = +run("select relpages from pg_class where oid = 'public.defaulter_snapshots'::regclass", DB).trim();
      const randPages = pages("select public.extra_followup_refs('" + CUT + "')");
      if (say) console.log('      the worst layout (every row in a random place), ' + tableBlocksR + ' table pages, ' + rowsToday * 2 + ' rows on the newest day: ' + randPages + ' buffers');
      check(randPages <= tableBlocksR * 1.25 + 200, 'with every row in a random place one call never touches more than the table once (' + randPages + ' buffers of ' + tableBlocksR + ' pages)');
      const none = pages("select public.extra_followup_refs('1999-01-01')");
      check(none <= randPages + 50, 'a line before every chronic date finds nobody and costs no more than the other (' + none + ' buffers)');
    }
  } finally {
    run('drop database if exists ' + DB, 'postgres');
  }
  return failed;
}

const real = checks(F96, 'hope_x96r', !process.env.FAST, true);
let broken = 0, missed = 0;
const BREAKS = [
  ['the line itself is old', f => f.replace('and s.chronic_date < p_cutoff', 'and s.chronic_date <= p_cutoff')],
  ['initial decks count', f => f.replace("where s.snapshot_type = 'current'\nand s.snapshot_date = v_day", 'where true\nand s.snapshot_date = v_day')],
  ['every day counts, not the newest', f => f.replace('and s.snapshot_date = v_day\n', '')],
  ['the newest day is the newest of any deck', f => f.replace("select max(snapshot_date) into v_day from defaulter_snapshots where snapshot_type = 'current';", 'select max(snapshot_date) into v_day from defaulter_snapshots;')],
  ['a REF is not trimmed', f => f.replace('select distinct upper(btrim(s.ref)) as ref', 'select distinct upper(s.ref) as ref')],
  ['a REF is not put in capitals', f => f.replace('select distinct upper(btrim(s.ref)) as ref', 'select distinct btrim(s.ref) as ref')],
  ['a blank REF is a customer', f => f.replace("and btrim(s.ref) <> ''\n) x;", ') x;')],
  ['the checklists are ignored', f => f.replace("if to_regclass('public.writeoff_cases') is not null then", 'if false then')],
  ['a customer with a checklist and an old chronic date is twice in the answer', f => f.replace('from (select distinct e from jsonb_array_elements_text(v_old || v_cases) e) u', 'from (select e from jsonb_array_elements_text(v_old || v_cases) e) u')],
  ['the checklist table is assumed to be there', f => f.replace("if to_regclass('public.writeoff_cases') is not null then", 'if true then')],
  ['a blank checklist REF is a customer', f => f.replace("from public.writeoff_cases where btrim(ref) <> '''''", 'from public.writeoff_cases')],
  ['the cases are not counted', f => f.replace("'cases', jsonb_array_length(v_cases));", "'cases', 0);")],
  ['an empty book answers null refs', f => f.replace("coalesce((select jsonb_agg(e order by e collate \"C\") from (select distinct e from jsonb_array_elements_text(v_old || v_cases) e) u), '[]'::jsonb),", 'coalesce((select jsonb_agg(e order by e collate "C") from (select distinct e from jsonb_array_elements_text(v_old || v_cases) e) u), null),')],
  ['the line is not said', f => f.replace("'cutoff', p_cutoff,\n", '')],
  ['the day is not said', f => f.replace("'day', v_day,", "'day', null,")],
  ['no time limit of its own', f => f.replace("set statement_timeout = '5s'\n", '')],
  ['the function writes (volatile)', f => f.replace('language plpgsql\nstable', 'language plpgsql\nvolatile')],
  ['everybody may call it', f => f.replace('revoke execute on function extra_followup_refs(date) from public, anon, authenticated;\n', '')],
  ['the API role may call it', f => f.replace('to service_role;', 'to service_role, hope_app;')],
  ['not safe to run again', f => f.replace('create or replace function', 'create function')],
  ['the proof answers nothing', f => f.replace(/select r->>'day' as latest_current_deck[^\n]*\n/, '')],
];
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY, 'i') : null;
for (const [name, edit] of BREAKS) {
  if (process.env.FAST || (ONLY && !ONLY.test(name))) continue;
  const text = edit(F96);
  if (text === F96) { console.log('FAIL  the break "' + name + '" changed nothing'); missed++; continue; }
  let failed;
  try { failed = checks(text, 'hope_x96b', false, false); }
  catch (e) { failed = ['the check itself threw on the broken file: ' + String((e && e.message) || e).slice(0, 100)]; }
  broken++;
  if (failed.length) console.log('ok    break caught: ' + name + ' (' + failed.length + ' check' + (failed.length > 1 ? 's' : '') + ')');
  else { console.log('FAIL  break NOT caught: ' + name); missed++; }
}
for (const r of ROLES) if (!had[r]) run('drop role if exists ' + r, 'postgres');
console.log(real.length + ' checks failed on the real file; ' + broken + ' breaks run, ' + missed + ' missed');
process.exit(real.length || missed ? 1 : 0);
