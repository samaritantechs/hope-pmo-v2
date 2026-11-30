/* THE WRITE-OFF CELLS -- db/RUN-ME-095, run for real on a PostgreSQL.

     "Already written off customer's arreas shouldn't count to total arreas of a team like a team has 100m total def of 40 customers and 3 have 2m, so total arrea of the team
      should count 98m" -- the owner, 29 Nov 2026 (handbook Part 176)

   db/RUN-ME-095 adds ONE read-only function, writeoff_cells(from, to): for each day with a current defaulters deck, per team, what the CONFIRMED write-off customers owe on it and how many
   they are. The portal takes that amount off both the initial and the current total of the team. It is pasted by hand into the live book's SQL editor, so it is not believed on a reading.
   It passes only when:
     1. THE BOOK IS THE REAL ONE: the whole of db/schema.sql in a scratch database, RUN-ME-094 run on it first, and a plain role standing for the public API's own (hope_app).
     2. THE FILE RUNS as one transaction (psql -1, as the editor does), answers one row, runs again, and WITHOUT RUN-ME-094 it refuses, creating nothing.
     3. THE OWNER'S EXAMPLE: a team of 40 customers owing 100,000,000 where 3 are confirmed and owe 2,000,000 reads 2,000,000 and 3, so the portal's subtraction leaves 98,000,000 and 37.
     4. THE RULE, on hand-made books: only CONFIRMED cases count (a proposed one does not; confirming adds it, unconfirming takes it away); only the CURRENT deck (an initial row is never counted); the
        winning upload of the team and day (a customer a later upload no longer names is not counted, a customer the later upload carries counts at its figure; a tie in time goes to the larger upload id);
        the date's own weekday (a deck stamped another weekday is not the day's); the window (the days that have a current deck between the two dates, and the newest current deck on or before the end
        even when it is before the start; none after the end); two decks are two cells; a customer who moved teams is under the team that held them that day; a customer with no arrears figure
        counts as a customer owing nothing; a customer with no team is the team ''; a customer in two teams' winning uploads of one day counts once, under the newer one; nothing confirmed answers nothing.
     5. THE ANSWER EQUALS A MODEL written again in JavaScript on random books (a seeded generator: several teams, eight days, initial and current decks, one to three uploads for a team and day, ties
        in time, wrong weekdays, customers who move teams, rows that are not there, arrears that are not known), for six windows each.
     6. IT ONLY READS: the tables are the same after it, it is STABLE, and the API's own role cannot call it while the server's role can.
     7. THE COST IN PAGES (heap and indexes together, the number a cold disk is paid in): on 86,400 deck rows laid out the worst way (every row in a random place; 30 teams, 6 days, 150 confirmed customers)
        one call touches a small share of the table, and a book with nobody confirmed touches none.
     8. EVERY ONE of a list of deliberate breaks of the file makes a check fail (an SQL error alone does not count as caught).

       PGHOST=/var/run/postgresql PGUSER=postgres node tools/db-checks/writeoff-cells.mjs

   It makes, uses and drops its own scratch databases and its roles. NEVER point it at the live book. Exit code 0 = the file did what it says, and failed when broken. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { writeoffCellsModel, writeoffLatestModel } from '../../test/writeoff-model.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const F94 = rd('db/RUN-ME-094-write-off.sql');
const F95 = rd('db/RUN-ME-095-write-off-left-out-of-totals.sql');
const SCHEMA = rd('db/schema.sql');
const env = process.env;
const PIPES = ['pipe', 'pipe', 'pipe'];
const run = (sql, db, one = false) => execFileSync('psql', ['-X', '-q', '-At', '-F', ' | ', '-v', 'ON_ERROR_STOP=1', ...(one ? ['-1'] : []), '-d', db, '-f', '-'], { input: sql, env, encoding: 'utf8', maxBuffer: 1 << 28, stdio: PIPES });
const tryRun = (sql, db, one = true) => { try { return { out: run(sql, db, one) }; } catch (e) { return { err: String(e.stderr || e.message) }; } };
const roleHad = r => run("select count(*) from pg_roles where rolname = '" + r + "'", 'postgres').trim() === '1';
const hadApp = roleHad('hope_app'), hadSrv = roleHad('service_role');
if (!hadApp) run('create role hope_app nologin', 'postgres');
if (!hadSrv) run('create role service_role nologin', 'postgres');
const q = s => s === null || s === undefined ? 'null' : "'" + String(s).replace(/'/g, "''") + "'";

/* ---- a seeded generator and the model ---- */
const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const DY = d => ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(d + 'T12:00:00Z').getUTCDay()];
const uid = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const addDay = (d, n) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const model = writeoffCellsModel;
const norm = j => (j.cells || []).map(c => ({ team: c.team, date: c.date, arrears: Number(c.arrears), n: c.n })).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.team < b.team ? -1 : a.team > b.team ? 1 : 0);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const DAYS = ['2026-11-20', '2026-11-21', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28'];
const TEAMS = ['AAA', 'BBB', 'CCC'];
let batchSeq = 0;
/** A random book: decks for eight days and three teams, and which customers are confirmed. */
function makeBook(seed) {
  const rnd = mulberry32(seed), pick = a => a[Math.floor(rnd() * a.length)];
  const refs = Array.from({ length: 24 }, (_, i) => 'R' + String(i).padStart(2, '0'));
  const home = new Map();
  for (const ref of refs) { const base = refs.indexOf(ref) % 3; for (const d of DAYS) home.set(ref + '|' + d, TEAMS[rnd() < 0.15 ? (base + 1) % 3 : base]); }
  const rows = [];
  for (const d of DAYS) for (const type of ['initial', 'current']) for (const team of TEAMS) {
    if (rnd() < 0.15) continue;
    const nb = 1 + (rnd() < 0.35 ? 1 : 0) + (rnd() < 0.1 ? 1 : 0);
    const wd = rnd() < 0.9 ? DY(d) : pick(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']);
    let at = Date.parse(d + 'T08:00:00Z') + Math.floor(rnd() * 3600) * 1000;
    for (let b = 0; b < nb; b++) {
      const batch = uid(++batchSeq);
      if (b > 0 && rnd() > 0.1) at += (1 + Math.floor(rnd() * 5)) * 3600 * 1000;      // a later upload; sometimes the very same moment (the larger id wins)
      const created = new Date(at).toISOString();
      for (const ref of refs) {
        if (home.get(ref + '|' + d) !== team || rnd() < 0.25) continue;
        rows.push({ ref, team, arrears: rnd() < 0.08 ? null : Math.floor(rnd() * 900) * 1000 + 1000, snapshot_type: type, weekday: wd, snapshot_date: d, upload_batch: batch, created_at: created });
      }
    }
  }
  const confirmed = new Set(refs.filter(() => rnd() < 0.35));
  const proposed = refs.filter(r => !confirmed.has(r) && rnd() < 0.3);
  return { rows, confirmed, proposed };
}
const WINDOWS = [['2026-11-23', '2026-11-29'], ['2026-11-24', '2026-11-26'], ['2026-11-27', '2026-11-27'], ['2026-11-30', '2026-12-04'], ['2026-11-01', '2026-11-10'], ['2026-11-21', '2026-11-22']];

const insertDeck = (db, rows) => { if (!rows.length) return; for (let i = 0; i < rows.length; i += 4000) run("insert into public.defaulter_snapshots (ref, team, arrears, snapshot_type, weekday, snapshot_date, upload_batch, created_at) select ref, team, arrears, snapshot_type, weekday, snapshot_date, upload_batch, created_at from json_populate_recordset(null::public.defaulter_snapshots, $j$" + JSON.stringify(rows.slice(i, i + 4000)) + "$j$::json);", db); };
const setCases = (db, confirmed, proposed) => { run('delete from public.writeoff_cases;', db);
  const vals = [...[...confirmed].map(r => '(' + q(r) + ", null, now(), '{1}')"), ...proposed.map(r => '(' + q(r) + ", null, null, '{1}')")];
  if (vals.length) run('insert into public.writeoff_cases (ref, team, confirmed_at, reasons) values ' + vals.join(', ') + ';', db); };
const cellsOf = (db, from, to) => JSON.parse(run("select public.writeoff_cells('" + from + "', '" + to + "');", db).trim());
const freshDb = DB => { run('drop database if exists ' + DB, 'postgres'); run('create database ' + DB, 'postgres'); run(SCHEMA, DB); run('grant usage on schema public to hope_app;', DB);
  // the two date indexes the live book has (RUN-ME-011 / RUN-ME-012), which db/schema.sql does not make: the plan on the live book is the plan to check
  run('create index if not exists idx_def_snap_date on public.defaulter_snapshots (snapshot_date); create index if not exists idx_def_snap_date_type on public.defaulter_snapshots (snapshot_date, snapshot_type);', DB);
  run("insert into public.teams (team) values ('AAA'), ('BBB'), ('CCC'), ('DDD'), ('T-ONE'), ('T-TWO') on conflict do nothing;", DB); };

/** Runs every check against a book where `file` has been run; returns the names of the checks that FAILED. */
function checks(file, DB, say) {
  const failed = [];
  const check = (ok, what) => { if (!ok) failed.push(what); if (say) console.log((ok ? 'ok    ' : 'FAIL  ') + what); };
  try {
    freshDb(DB);
    // 2. WITHOUT RUN-ME-094 it refuses and creates nothing
    const no94 = tryRun(file, DB);
    check(!!no94.err && /writeoff_cases/.test(no94.err) && run("select to_regprocedure('public.writeoff_cells(date, date)') is null", DB).trim() === 't', 'without RUN-ME-094 the file refuses (it names the table) and creates nothing' + (no94.err ? '' : ' [it RAN]'));
    run(F94, DB, true);
    const first = tryRun(file, DB);
    check(!first.err && first.out.trim() === '0 | t | 0', 'run as one transaction the file answers one row: nothing confirmed, the function is there, no cells' + (first.err ? ' [' + first.err.slice(0, 200).replace(/\s+/g, ' ') + ']' : ' [' + (first.out || '').trim() + ']'));
    if (first.err) return failed;
    const again = tryRun(file, DB);
    check(!again.err && again.out.trim() === '0 | t | 0', 'it can be run again' + (again.err ? ' [' + again.err.slice(0, 160).replace(/\s+/g, ' ') + ']' : ''));
    check(run("select writeoff_cells('2026-11-23', '2026-11-29')::text", DB).trim() === '{"v": 2, "cases": 0, "cells": [], "latest": null}', 'with nothing confirmed it answers nothing: {"v": 2, "cases": 0, "cells": [], "latest": null}');
    // 3. the owner's example
    run("insert into public.teams (team) values ('KONGOWE') on conflict do nothing;", DB);
    const B = uid(9000), T0 = '2026-11-27T17:00:00Z';
    const ex = []; for (let i = 0; i < 36; i++) ex.push({ ref: 'X' + i, team: 'KONGOWE', arrears: 2700000 });
    ex.push({ ref: 'X36', team: 'KONGOWE', arrears: 800000 }, { ref: 'W1', team: 'KONGOWE', arrears: 1000000 }, { ref: 'W2', team: 'KONGOWE', arrears: 600000 }, { ref: 'W3', team: 'KONGOWE', arrears: 400000 });
    insertDeck(DB, ex.map(r => ({ ...r, snapshot_type: 'current', weekday: 'FRI', snapshot_date: '2026-11-27', upload_batch: B, created_at: T0 })));
    run("insert into public.writeoff_cases (ref, team, confirmed_at, reasons) values ('W1', 'KONGOWE', now(), '{1}'), ('W2', 'KONGOWE', now(), '{1}'), ('W3', 'KONGOWE', now(), '{2}');", DB);
    let c = cellsOf(DB, '2026-11-23', '2026-11-29');
    const deckTotal = ex.reduce((s, r) => s + r.arrears, 0);
    check(deckTotal === 100000000 && ex.length === 40 && same(norm(c), [{ team: 'KONGOWE', date: '2026-11-27', arrears: 2000000, n: 3 }]) && c.cases === 3, "the owner's example: 40 customers owing 100,000,000, three confirmed owing 2,000,000: the cell reads 2,000,000 and 3");
    const c0 = norm(c)[0] || { arrears: NaN, n: NaN };   // a broken function can answer no cell at all: that is a failed check, never a crash
    check(deckTotal - c0.arrears === 98000000 && ex.length - c0.n === 37, 'and the portal\'s subtraction leaves 98,000,000 over 37 customers');
    // 4. the rule
    run("insert into public.writeoff_cases (ref, team, reasons) values ('X0', 'KONGOWE', '{1}');", DB);
    check(same(norm(cellsOf(DB, '2026-11-23', '2026-11-29')), [{ team: 'KONGOWE', date: '2026-11-27', arrears: 2000000, n: 3 }]), 'a PROPOSED case (not confirmed) is not counted');
    run("update public.writeoff_cases set confirmed_at = now() where ref = 'X0';", DB);
    check(same(norm(cellsOf(DB, '2026-11-23', '2026-11-29')), [{ team: 'KONGOWE', date: '2026-11-27', arrears: 4700000, n: 4 }]), 'confirming it adds it at once (2,700,000, one more customer)');
    run("update public.writeoff_cases set confirmed_at = null where ref = 'X0';", DB);
    check(same(norm(cellsOf(DB, '2026-11-23', '2026-11-29')), [{ team: 'KONGOWE', date: '2026-11-27', arrears: 2000000, n: 3 }]), 'and unconfirming takes it away again');
    insertDeck(DB, [{ ref: 'W1', team: 'KONGOWE', arrears: 9999999, snapshot_type: 'initial', weekday: 'FRI', snapshot_date: '2026-11-27', upload_batch: uid(9001), created_at: '2026-11-27T05:00:00Z' }]);
    check(same(norm(cellsOf(DB, '2026-11-23', '2026-11-29')), [{ team: 'KONGOWE', date: '2026-11-27', arrears: 2000000, n: 3 }]), 'an INITIAL row is never counted (only the current deck)');
    insertDeck(DB, [{ ref: 'W2', team: 'KONGOWE', arrears: 777, snapshot_type: 'current', weekday: 'MON', snapshot_date: '2026-11-27', upload_batch: uid(9002), created_at: '2026-11-27T20:00:00Z' }]);
    check(same(norm(cellsOf(DB, '2026-11-23', '2026-11-29')), [{ team: 'KONGOWE', date: '2026-11-27', arrears: 2000000, n: 3 }]), 'a deck stamped another weekday than its date\'s own is not the day\'s');
    // and a ROW stamped another weekday inside the very upload that wins the day (the same batch) is not counted either: only the customer rows' own weekday rule can leave it out
    insertDeck(DB, [{ ref: 'W2', team: 'KONGOWE', arrears: 555, snapshot_type: 'current', weekday: 'MON', snapshot_date: '2026-11-27', upload_batch: B, created_at: T0 }]);
    check(same(norm(cellsOf(DB, '2026-11-23', '2026-11-29')), [{ team: 'KONGOWE', date: '2026-11-27', arrears: 2000000, n: 3 }]), 'a row stamped another weekday inside the winning upload is not counted');
    // the later upload: carries W1 at a new figure, W3 as well, but no longer names W2
    const B2 = uid(9003);
    insertDeck(DB, [{ ref: 'W1', arrears: 900000 }, { ref: 'W3', arrears: 400000 }, { ref: 'X1', arrears: 2700000 }].map(r => ({ ...r, team: 'KONGOWE', snapshot_type: 'current', weekday: 'FRI', snapshot_date: '2026-11-27', upload_batch: B2, created_at: '2026-11-27T19:00:00Z' })));
    check(same(norm(cellsOf(DB, '2026-11-23', '2026-11-29')), [{ team: 'KONGOWE', date: '2026-11-27', arrears: 1300000, n: 2 }]), 'a LATER upload of the team and day wins: a customer it carries counts at its figure (900,000), a customer it no longer names (W2) is not counted');
    // a tie in time between two uploads goes to the larger id
    run("delete from public.defaulter_snapshots where upload_batch = '" + B2 + "';", DB);
    const BT = uid(9999);
    insertDeck(DB, [{ ref: 'W1', arrears: 1 }].map(r => ({ ...r, team: 'KONGOWE', snapshot_type: 'current', weekday: 'FRI', snapshot_date: '2026-11-27', upload_batch: BT, created_at: T0 })));
    check(same(norm(cellsOf(DB, '2026-11-23', '2026-11-29')), [{ team: 'KONGOWE', date: '2026-11-27', arrears: 1, n: 1 }]), 'two uploads at the very same moment: the larger upload id wins (it holds one confirmed customer here, at 1)');
    run("delete from public.defaulter_snapshots where upload_batch = '" + BT + "';", DB);
    // windows
    check(same(norm(cellsOf(DB, '2026-12-01', '2026-12-05')), [{ team: 'KONGOWE', date: '2026-11-27', arrears: 2000000, n: 3 }]), 'a window AFTER the last deck still reads the newest current deck on or before its end (the stock)');
    check(norm(cellsOf(DB, '2026-11-01', '2026-11-26')).length === 0, 'a window that ends BEFORE the deck reads nothing');
    check(norm(cellsOf(DB, '2026-11-27', '2026-11-27')).length === 1 && norm(cellsOf(DB, '2026-11-28', '2026-11-28')).length === 1, 'the deck\'s own day, and the day after it (the newest deck on or before the end), both read it');
    // two decks, a customer who moved teams, null arrears, no team
    insertDeck(DB, [
      { ref: 'W1', team: 'T-ONE', arrears: 1100000, snapshot_date: '2026-11-26', weekday: 'THU' }, { ref: 'W2', team: 'T-ONE', arrears: null, snapshot_date: '2026-11-26', weekday: 'THU' },
      { ref: 'W3', team: null, arrears: 5, snapshot_date: '2026-11-26', weekday: 'THU' },
    ].map(r => ({ snapshot_type: 'current', upload_batch: uid(9010), created_at: '2026-11-26T17:00:00Z', ...r })));
    const two = norm(cellsOf(DB, '2026-11-23', '2026-11-29'));
    check(two.length === 3 && same(two.filter(x => x.date === '2026-11-26').sort((a, b) => a.team < b.team ? -1 : 1), [{ team: '', date: '2026-11-26', arrears: 5, n: 1 }, { team: 'T-ONE', date: '2026-11-26', arrears: 1100000, n: 2 }]) && two.some(x => x.date === '2026-11-27' && x.team === 'KONGOWE' && x.arrears === 2000000), 'two decks are two cells; a customer who moved is under the team that held them that day; a customer with no figure is a customer owing nothing; no team is the team \'\'');
    // a customer in two teams' winning uploads of the same day is in each team's own total, so it comes off each (the team's total counts every row of its winning upload)
    insertDeck(DB, [{ ref: 'W1', team: 'AAA', arrears: 3, snapshot_type: 'current', weekday: 'FRI', snapshot_date: '2026-11-27', upload_batch: uid(9020), created_at: '2026-11-27T21:00:00Z' }]);
    const moved = norm(cellsOf(DB, '2026-11-27', '2026-11-27'));
    check(same(moved, [{ team: 'AAA', date: '2026-11-27', arrears: 3, n: 1 }, { team: 'KONGOWE', date: '2026-11-27', arrears: 2000000, n: 3 }]), 'a customer listed under two teams on one day comes off each team\'s total: the team\'s own total counts its row');
    // a customer listed twice in ONE upload (a doubled row in the file): the team's total counts both rows, so both come off
    insertDeck(DB, [{ ref: 'W2', team: 'DDD', arrears: 5, snapshot_type: 'current', weekday: 'FRI', snapshot_date: '2026-11-27', upload_batch: uid(9021), created_at: '2026-11-27T21:00:00Z' },
      { ref: 'W2', team: 'DDD', arrears: 7, snapshot_type: 'current', weekday: 'FRI', snapshot_date: '2026-11-27', upload_batch: uid(9021), created_at: '2026-11-27T21:00:00Z' }]);
    check(same(norm(cellsOf(DB, '2026-11-27', '2026-11-27')).filter(x => x.team === 'DDD'), [{ team: 'DDD', date: '2026-11-27', arrears: 12, n: 2 }]), 'a customer listed twice by one upload comes off twice, as the team\'s total counts it twice (and it never depends on which row the database meets first)');
    run("delete from public.defaulter_snapshots where team in ('AAA', 'DDD') and snapshot_date = '2026-11-27';", DB);
    // THE NEWEST DECK: `latest` says it, even when the confirmed customers are not on it
    check(cellsOf(DB, '2026-11-23', '2026-11-29').latest === '2026-11-27' && cellsOf(DB, '2026-12-01', '2026-12-05').latest === '2026-11-27', 'the answer names the newest current deck on or before the end of the window');
    insertDeck(DB, [{ ref: 'Z9', team: 'KONGOWE', arrears: 4, snapshot_type: 'current', weekday: 'SAT', snapshot_date: '2026-11-28', upload_batch: uid(9022), created_at: '2026-11-28T17:00:00Z' }]);
    const sat = cellsOf(DB, '2026-11-28', '2026-11-28');
    check(sat.latest === '2026-11-28' && !norm(sat).some(x => x.date === '2026-11-28'), 'a newer deck that does not name the confirmed customers is the latest, and has no cell: nothing is left out of it');
    run("delete from public.defaulter_snapshots where upload_batch = '" + uid(9022) + "';", DB);
    // a customer whose figure is not known: the cell says 0 (a number), never null
    insertDeck(DB, [{ ref: 'Q1', team: 'T-TWO', arrears: null, snapshot_type: 'current', weekday: 'WED', snapshot_date: '2026-11-25', upload_batch: uid(9040), created_at: '2026-11-25T17:00:00Z' }]);
    run("insert into public.writeoff_cases (ref, team, confirmed_at, reasons) values ('Q1', 'T-TWO', now(), '{1}');", DB);
    const q1 = cellsOf(DB, '2026-11-25', '2026-11-25').cells.find(x => x.team === 'T-TWO');
    check(!!q1 && q1.arrears === 0 && q1.n === 1, 'a customer with no arrears figure is one customer owing nothing: the cell says 0 and 1, never null');
    // a window of the whole year reads the last sixty-two days and the newest deck, nothing older
    insertDeck(DB, [{ ref: 'W1', team: 'KONGOWE', arrears: 123, snapshot_type: 'current', weekday: 'MON', snapshot_date: '2026-01-05', upload_batch: uid(9050), created_at: '2026-01-05T17:00:00Z' }]);
    check(!cellsOf(DB, '2026-01-01', '2026-11-29').cells.some(x => x.date === '2026-01-05') && cellsOf(DB, '2026-01-01', '2026-01-31').cells.some(x => x.date === '2026-01-05'), 'a window of a whole year reads only its last sixty-two days (and the newest deck): January\'s deck is read when the window is January');
    // the rows with no team are one group, and its newest upload wins too (W3 above sits in an older one)
    insertDeck(DB, [{ ref: 'N1', team: null, arrears: 70, snapshot_type: 'current', weekday: 'THU', snapshot_date: '2026-11-26', upload_batch: uid(9030), created_at: '2026-11-26T10:00:00Z' },
      { ref: 'N2', team: null, arrears: 80, snapshot_type: 'current', weekday: 'THU', snapshot_date: '2026-11-26', upload_batch: uid(9031), created_at: '2026-11-26T19:00:00Z' }]);
    run("insert into public.writeoff_cases (ref, team, confirmed_at, reasons) values ('N1', null, now(), '{1}'), ('N2', null, now(), '{1}');", DB);
    check(same(norm(cellsOf(DB, '2026-11-26', '2026-11-26')), [{ team: '', date: '2026-11-26', arrears: 80, n: 1 }, { team: 'T-ONE', date: '2026-11-26', arrears: 1100000, n: 2 }]), 'the rows with no team are one group: its newest upload wins (80, not the older 70 or the older 5)');
    // 5. the answer equals the model
    let bad = 0, nBooks = 0, nCells = 0;
    const BOOKS = 40;
    for (let seed = 1; seed <= BOOKS; seed++) {
      const bk = makeBook(seed * 7919);
      run('delete from public.defaulter_snapshots; delete from public.writeoff_cases;', DB);
      insertDeck(DB, bk.rows); setCases(DB, bk.confirmed, bk.proposed);
      nBooks++;
      const out = tryRun(WINDOWS.map(([f, t]) => "select public.writeoff_cells('" + f + "', '" + t + "');").join('\n'), DB, false);
      if (out.err) { bad++; if (bad < 3 && say) console.log('      book ' + seed + ': ' + out.err.slice(0, 200).replace(/\s+/g, ' ')); continue; }
      const got = out.out.trim().split('\n').map(l => JSON.parse(l));
      WINDOWS.forEach(([f, t], i) => { const want = model(bk.rows, bk.confirmed, f, t); nCells += want.length; if (!same(norm(got[i]), want) || got[i].cases !== bk.confirmed.size || (got[i].latest || null) !== writeoffLatestModel(bk.rows, bk.confirmed, t)) { bad++; if (bad < 3 && say) console.log('      book ' + seed + ' window ' + f + '..' + t + ': got ' + JSON.stringify(norm(got[i])).slice(0, 220) + ' want ' + JSON.stringify(want).slice(0, 220)); } });
    }
    check(bad === 0 && nCells > 300, 'on ' + nBooks + ' random books the answer equals the model for six windows each, ' + nCells + ' cells in all' + (bad ? ' [' + bad + ' differ]' : ''));
    // 6. it only reads
    const before = run('select (select count(*) from public.defaulter_snapshots) || \'/\' || (select count(*) from public.writeoff_cases)', DB).trim();
    run("select public.writeoff_cells('2026-11-23', '2026-11-29');", DB);
    check(run('select (select count(*) from public.defaulter_snapshots) || \'/\' || (select count(*) from public.writeoff_cases)', DB).trim() === before, 'the tables are the same after a call');
    check(run("select provolatile from pg_proc where oid = to_regprocedure('public.writeoff_cells(date, date)')", DB).trim() === 's', 'the function is STABLE (read-only)');
    check(/statement_timeout=5s/.test(run("select proconfig::text from pg_proc where oid = to_regprocedure('public.writeoff_cells(date, date)')", DB)), 'it has a time limit of its own (5 seconds): a statement the app has stopped waiting for does not run on to the role\'s limit');
    check(run("select has_function_privilege('hope_app', 'public.writeoff_cells(date, date)', 'execute'), has_function_privilege('service_role', 'public.writeoff_cells(date, date)', 'execute')", DB).trim() === 'f | t', 'the API\'s own role cannot call it, the server\'s role can');
    // 7. the cost in pages, on a big book laid out the worst way
    run('delete from public.defaulter_snapshots; delete from public.writeoff_cases;', DB);
    run("insert into public.teams (team) select 'T' || lpad(i::text, 2, '0') from generate_series(1, 30) i on conflict do nothing;", DB);
    run("insert into public.defaulter_snapshots (ref, team, arrears, snapshot_type, weekday, snapshot_date, upload_batch, created_at) select 'R' || lpad(((t - 1) * 240 + c)::text, 5, '0'), 'T' || lpad(t::text, 2, '0'), 1000 + c, ty, to_char(d, 'DY'), d, ('00000000-0000-4000-8000-' || lpad((t * 1000 + extract(day from d)::int)::text, 12, '0'))::uuid, d + interval '17 hours' from generate_series(1, 30) t, generate_series(1, 240) c, generate_series('2026-11-23'::date, '2026-11-28'::date, interval '1 day') d, (values ('initial'), ('current')) v(ty) order by random();", DB);
    run("insert into public.writeoff_cases (ref, team, confirmed_at, reasons) select 'R' || lpad(((t - 1) * 240 + c)::text, 5, '0'), 'T' || lpad(t::text, 2, '0'), now(), '{1}' from generate_series(1, 30) t, generate_series(1, 5) c;", DB);
    run('analyze public.defaulter_snapshots; analyze public.writeoff_cases;', DB);
    const HEAP = "pg_stat_get_xact_blocks_fetched('public.defaulter_snapshots'::regclass) + (select coalesce(sum(pg_stat_get_xact_blocks_fetched(i.indexrelid)), 0) from pg_index i where i.indrelid = 'public.defaulter_snapshots'::regclass)";
    const pages = sql => +run('begin; ' + sql + "; select 'PAGES', " + HEAP + '; commit;', DB).split('\n').find(l => l.startsWith('PAGES')).split(' | ')[1];
    const tableBlocks = +run("select relpages from pg_class where oid = 'public.defaulter_snapshots'::regclass", DB).trim();
    const cold = pages("select public.writeoff_cells('2026-11-23', '2026-11-28')");
    const cells = JSON.parse(run("select public.writeoff_cells('2026-11-23', '2026-11-28')", DB).trim());
    check(cells.cases === 150 && norm(cells).length === 30 * 6 && norm(cells).every(x => x.n === 5), 'on the big book 150 confirmed customers read as 180 cells (30 teams, 6 days) of 5 customers each');
    const curRows = 30 * 240 * 6;                       // the current decks of the six days, every team
    if (say) console.log('      buffers touched by one call on a table of ' + tableBlocks + ' pages (' + (curRows * 2) + ' rows, 150 confirmed in 30 teams, 6 days): ' + cold);
    check(cold <= curRows * 0.5, 'confirmed customers in every team: one call touches a fraction of the current-deck rows of the six days (' + cold + ' buffers for ' + curRows + ' rows), not a buffer for each of them');
    /* THE COST DOES NOT GROW WITH HOW LONG A CUSTOMER HAS BEEN ON THE DECKS (the second reader's finding d-sql-2). A write-off candidate is chronic for eighteen months or more: it stands on EVERY deck since
       the book began (two rows a day), where the fixture's customers have twelve. The first form read each confirmed customer's whole history (about 220 rows each, 33,000 rows for 150 customers) to keep
       the rows of the window: 91,000 buffers for a week on a book of two million rows, a day of it 42,000. The second form asks for each customer and day by (ref, day). So: the same call, after the 150
       customers are given 105 more days of history (31,500 more rows, in a random place), touches about the same number of buffers. */
    const oneDay = () => pages("select public.writeoff_cells('2026-11-28', '2026-11-28')");
    const shortHistory = oneDay();
    run("insert into public.defaulter_snapshots (ref, team, arrears, snapshot_type, weekday, snapshot_date, upload_batch, created_at) select 'R' || lpad(((t - 1) * 240 + c)::text, 5, '0'), 'T' || lpad(t::text, 2, '0'), 1000 + c, ty, to_char(d, 'DY'), d, ('00000000-0000-4000-8000-' || lpad((900000 + t * 1000 + extract(doy from d)::int)::text, 12, '0'))::uuid, d + interval '17 hours' from generate_series(1, 30) t, generate_series(1, 5) c, generate_series('2026-08-10'::date, '2026-11-22'::date, interval '1 day') d, (values ('initial'), ('current')) v(ty) order by random();", DB);
    run('analyze public.defaulter_snapshots;', DB);
    const longHistory = oneDay();
    if (say) console.log('      one day, 150 confirmed customers: ' + shortHistory + ' buffers with six days of history, ' + longHistory + ' with 110');
    check(longHistory <= shortHistory * 1.3 + 300, 'the cost does not grow with how long the customers have stood on the decks (' + shortHistory + ' buffers with 6 days of history, ' + longHistory + ' with 110: it asks by customer and day)');
    /* And it does not DEPEND ON THE PLANNER'S MOOD: planned with no parameter values, a plain join of the customers to their rows was given a merge join over each customer's whole history on the live book
       (the second reader measured 91,000 buffers); on a fixture this small the planner happens to choose well. With nested loops forbidden a plain join has no good plan left, and a probe by customer and day
       (a lateral subquery) has no other. */
    const noNestLoop = pages("set local enable_nestloop = off; select public.writeoff_cells('2026-11-28', '2026-11-28')");
    check(noNestLoop <= shortHistory * 1.3 + 300, 'the probes by customer and day are the plan, not a lucky choice: with nested loops forbidden the same call costs ' + noNestLoop + ' buffers');
    run("delete from public.defaulter_snapshots where snapshot_date < '2026-11-23';", DB);
    run("delete from public.writeoff_cases where ref > 'R00005';", DB);
    const one = pages("select public.writeoff_cells('2026-11-23', '2026-11-28')");
    check(one <= cold && one <= curRows * 0.5, 'confirmed customers in ONE team: never more than the thirty teams cost, and bounded by the days asked for, not by the customers (' + one + ' buffers against ' + cold + ')');
    run('delete from public.writeoff_cases;', DB);
    const none = pages("select public.writeoff_cells('2026-11-23', '2026-11-28')");
    check(none <= 20, 'a book with nobody confirmed touches none of the deck (' + none + ' buffers)');
  } finally {
    run('drop database if exists ' + DB, 'postgres');
  }
  return failed;
}

const real = checks(F95, 'hope_wocells', true);
let broken = 0, missed = 0;
const BREAKS = [
  ['counts every case, not only the confirmed', f => f.replace('select w.ref from public.writeoff_cases w where w.confirmed_at is not null', 'select w.ref from public.writeoff_cases w')],
  ['the winning upload is looked for among the initial decks', f => f.replace("where s.snapshot_type = 'current' and s.snapshot_date = k.d and s.weekday", "where s.snapshot_type = 'initial' and s.snapshot_date = k.d and s.weekday")],
  ['no winning-upload rule', f => f.replace(' and w.batch is not distinct from c.upload_batch', '')],
  ['the oldest upload wins', f => f.replace('order by p.d, p.team, p.mc desc nulls last', 'order by p.d, p.team, p.mc asc nulls last')],
  ['the tie goes to the smaller id', f => f.replace('p.batch desc nulls last\n)', 'p.batch asc nulls last\n)')],
  ['no weekday rule on the customers rows', f => f.replace(" and s2.weekday = to_char(k.d, 'DY')", '')],
  ['no weekday rule on the winning upload', f => f.replace(" and s.weekday = to_char(k.d, 'DY')\ngroup by", "\ngroup by")],
  ['the newest deck before the window is forgotten', f => f.replace(/union\nselect case when exists \(select 1 from conf\) then \(select s\.snapshot_date[^\n]*\n/, '')],
  ['the window starts a day late', f => f.replace('generate_series(greatest(p_from, p_to - 62)', 'generate_series(greatest(p_from + 1, p_to - 62)')],
  ['decks after the end are read too', f => f.replace('s.snapshot_date <= p_to order by s.snapshot_date desc limit 1', 's.snapshot_date <= p_to + 30 order by s.snapshot_date desc limit 1')],
  ['a customer with no figure is not a customer', f => f.replace('coalesce(s.arrears, 0) as arrears', 's.arrears as arrears')],
  ['a customer listed twice by one upload counts once', f => f.replace('count(*)::int as n', 'count(distinct c.ref)::int as n')],
  ['a team with no name loses its customers', f => f.replace('w.team is not distinct from c.team', 'w.team = c.team')],
  ['the cases are counted from all the cases', f => f.replace("'cases', (select count(*) from conf)", "'cases', (select count(*) from public.writeoff_cases)")],
  ['the newest deck is not said', f => f.replace("'latest', (select max(x.d) from dts x)", "'latest', null")],
  ['the newest deck is the newest one that has a cell', f => f.replace("'latest', (select max(x.d) from dts x)", "'latest', (select max(x.d) from cand x)")],
  ['no time limit of its own', f => f.replace("set statement_timeout = '5s'\n", '')],
  ['the function writes (volatile)', f => f.replace('language sql\nstable', 'language sql\nvolatile')],
  ['everybody may call it', f => f.replace('grant execute on function public.writeoff_cells(date, date) to service_role;', 'grant execute on function public.writeoff_cells(date, date) to public;')],
  ['the API role may call it', f => f.replace('revoke execute on function public.writeoff_cells(date, date) from public, anon, authenticated;\n', '').replace('to service_role;', 'to service_role, public;')],
  ['the proof answers nothing', f => f.replace(/select \(select count\(\*\) from public\.writeoff_cases where confirmed_at is not null\) as confirmed_now,[\s\S]*?cells_this_week;\n/, '')],
  ['not safe to run again', f => f.replace('create or replace function', 'create function')],
  ['the window is not capped (a year is read)', f => f.replace('greatest(p_from, p_to - 62)', 'p_from')],
  ['the days are found by scanning the deck, not by asking the index day by day', f => f.replace(/select g::date as d from generate_series\(greatest[\s\S]*?\) is not null\n/, "select distinct s.snapshot_date as d from public.defaulter_snapshots s\nwhere exists (select 1 from conf) and s.snapshot_type = 'current' and s.snapshot_date between p_from and p_to\n")],
  ['each customer\'s whole history is read (no probe by customer and day)', f => f.replace(/cross join lateral \(\nselect s2\.team, s2\.arrears, s2\.upload_batch from public\.defaulter_snapshots s2\nwhere s2\.ref = c\.ref and s2\.snapshot_date = k\.d and s2\.snapshot_type = 'current' and s2\.weekday = to_char\(k\.d, 'DY'\) offset 0\n\) s\n/, "join public.defaulter_snapshots s on s.ref = c.ref and s.snapshot_type = 'current' and s.snapshot_date = k.d and s.weekday = to_char(k.d, 'DY')\n")],
  ['the winning upload is found by a pass over the whole table, not the days that matter', f => f.replace(/from \(select distinct x\.d from cand x\) k\ncross join lateral \(\n/, "from (select distinct x.d from cand x) k\njoin lateral (\n").replace("group by s.team, s.upload_batch\n) p\n", "group by s.team, s.upload_batch\n) p on true\n").replace("where s.snapshot_type = 'current' and s.snapshot_date = k.d and s.weekday = to_char(k.d, 'DY')\ngroup by", "where s.snapshot_type = 'current' and s.snapshot_date >= k.d and s.snapshot_date <= k.d and s.weekday = to_char(k.d, 'DY')\ngroup by")],
];
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY, 'i') : null;
for (const [name, edit] of BREAKS) {
  if (process.env.FAST || (ONLY && !ONLY.test(name))) continue;
  const text = edit(F95);
  if (text === F95) { console.log('FAIL  the break "' + name + '" changed nothing'); missed++; continue; }
  let failed;
  try { failed = checks(text, 'hope_wocells_b', false); }
  catch (e) { failed = ['the check itself threw on the broken file: ' + String((e && e.message) || e).slice(0, 100)]; }   // a break that makes the answer unreadable is caught, not a crash
  broken++;
  if (failed.length) console.log('ok    break caught: ' + name + ' (' + failed.length + ' check' + (failed.length > 1 ? 's' : '') + ')');
  else { console.log('FAIL  break NOT caught: ' + name); missed++; }
}
if (!hadApp) run('drop role if exists hope_app', 'postgres');
if (!hadSrv) run('drop role if exists service_role', 'postgres');
console.log(real.length + ' checks failed on the real file; ' + broken + ' breaks run, ' + missed + ' missed');
process.exit(real.length || missed ? 1 : 0);
