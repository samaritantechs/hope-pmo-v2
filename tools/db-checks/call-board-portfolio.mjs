/* THE HOPE CALLS SLIDE'S TWO PORTFOLIO FIGURES -- db/RUN-ME-092, run for real on a PostgreSQL (handbook Part 172).

     "At presentation – PMO called a manager and the portifolio talktime minutes raised! Calls count should count of portfolio calls with 5sec+ ONLY!
      (and distinctive per no of customers, calling 1x5 = 1 call). Now from then we sort busiest and least active by calls. Portfolio talk must be of
      customers 3 (customer no, guarantor no or "ana namba nyingine") ONLY! Dials should be total of portfolio dials ONLY!" -- the owner, 29 Nov 2026

   call_board_rollup (RUN-ME-078, replaced in place by RUN-ME-088) is replaced in place once more: every officer's row gains pfCalls (the portfolio NUMBERS
   spoken to, a number once a day however often it was rung, by the setting's minimum) and pfDials (every dial to a portfolio number), and the value says
   `pf: true`. The board is a set of figures people are judged on, so the file is not believed on a reading: it is held equal to the production definition,
   boardRowsFromLogs (api/_lib/call-core.js, which the board falls back to), on random books, EVERY figure of every line and in the same ORDER.

   THE BOOK IS THE REAL ONE: the whole of db/schema.sql in a scratch database, the three earlier files run first in the order the live book ran them
   (RUN-ME-042, 078, 088), then this one, with Supabase's default grants on the API roles. It passes only when:
     0. BEFORE THE FILE the board carries `min` and no `pf`, and its rows carry neither figure: the app tells the old answer from the new by that mark.
     1. THE ANSWER. On 160 random books, each counted under one of the settings of "Minimum seconds to count a call" (written every way a cell can be), the
        function's two lists equal boardRowsFromLogs(rows, from, to, min) EXACTLY and in order, for the admin (no team list), for a viewer with a team
        list, and for an empty window; the value is {"w", "t", "min", "pf": true}; and a worked example computed by hand (1x5 = 1 call) comes out as written.
     2. THE FILE AS A FILE. It is under 10,000 characters, flush-left, plain text, with its END line; it runs twice as one text; only service_role may call
        the board; run alone on a book without RUN-ME-088 it stops with an error and changes nothing; the undo (RUN-ME-088 again) puts the old answer back.
     3. THE COST, on a book of 800,000 call-log rows (forty days of 20,000, 300 officers, 40 teams) and a week of 140,000, in the layout calls really have
        and in the worst a table can have: the new function reads no more than a few per cent more pages than RUN-ME-088's, and takes about as long.
     4. EVERY ONE of a list of deliberate breaks of the file makes a check fail (an SQL error alone does not count as caught).

       PGHOST=/var/run/postgresql PGUSER=postgres node tools/db-checks/call-board-portfolio.mjs        (FAST=1 for fewer books, NOCOST=1, NOBREAKS=1)

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did what it says, and failed when broken. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { boardRowsFromLogs, callMinSecsOf } = await import('../../api/_lib/call-core.js');
const { teamMatchList } = await import('../../api/_lib/snapshots.js');
const FILE = fs.readFileSync(ROOT + '/db/RUN-ME-092-calls-are-portfolio-numbers-spoken-to.sql', 'utf8');
const F042 = fs.readFileSync(ROOT + '/db/RUN-ME-042-call-counting-rule.sql', 'utf8');
const F078 = fs.readFileSync(ROOT + '/db/RUN-ME-078-call-board-rollup.sql', 'utf8');
const F088 = fs.readFileSync(ROOT + '/db/RUN-ME-088-reached-is-a-conversation.sql', 'utf8');
const DB = 'hope_callpf';
const admin = process.env.PGDATABASE || 'postgres';
const env = process.env;
const psqlTo = (sql, db) => execFileSync('psql', ['-X', '-q', '-At', '-F', '\t', '-v', 'ON_ERROR_STOP=1', '-d', db, '-f', '-'], { input: sql, env, encoding: 'utf8', maxBuffer: 1 << 29, stdio: ['pipe', 'pipe', 'pipe'] });
const q = s => s === null || s === undefined ? 'null' : "'" + String(s).replace(/'/g, "''") + "'";
const FAST = !!process.env.FAST;
const errLine = e => String(e.stderr || e.message).split('\n').find(l => /ERROR/.test(l)) || String(e.stderr || e.message).split('\n')[0];

const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const D0 = '2026-11-16';                                    // a Monday: the window is D0 .. D0 + 6
const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
/* Every way the setting's cell can be written (undefined = no row at all). Each book is counted under one of them. */
const SETTINGS = [undefined, '5', '0', '10', ' 7s', 'abc', '', '3.5', '-4', '007', '60', '1', '4', '6', null];
const USERS = ['U1', 'U2', 'U3', 'U4', null];
const OFFICERS = ['Juma G', ' Juma G', 'juma g', 'Amina K', 'Steve', '', null, '(unknown)', '\u00a0Zed'];
const TEAMS = [null, 'T1', 'T2', 't1', 'T1 ', 'Tunduru'];
const PHONES = [null, '', '0712000001', '0712 000 001', '0712000002', '0788000003', '0788000004', 'x'];
const REFS = [null, '', 'R1', 'R2', 'R3'];
/* The lengths that decide the rule sit on both sides of every minimum the settings give (0, 1, 4, 5, 6, 7, 10, 60), with null, nought and a negative one. */
const DURS = [null, 0, 0, 1, 2, 4, 5, 5, 6, 7, 8, 10, 11, 30, 35, 60, 61, 600, -3];
const PORTS = [null, true, true, true, false];
const OUTS = [null, '', 'CONNECTED', 'CONNECTED', 'connected', 'MISSED', 'missed', ' blocked ', 'REJECTED', 'junk', 'BLOCKED'];
const CATS = [null, 'EXPECTED', 'DEFAULTER', 'expected', ' defaulter ', 'JUNK', ''];
const ID_CHARS = 'aAbBcC09_-zZ';
const makeBook = seed => {
  const rnd = mulberry32(seed * 7919); const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)); const pick = a => a[int(0, a.length - 1)];
  const rows = []; const n = int(10, 90); const phones = Array.from({ length: int(2, 5) }, () => pick(PHONES));
  for (let i = 0; i < n; i++) {
    const id = ID_CHARS[int(0, ID_CHARS.length - 1)] + ID_CHARS[int(0, ID_CHARS.length - 1)] + i.toString(36);
    rows.push({ id, user_id: pick(USERS), officer: pick(OFFICERS), team: pick(TEAMS), phone: pick(phones), ref: pick(REFS), duration: pick(DURS), portfolio: pick(PORTS),
      outcome: pick(OUTS), category: pick(CATS), call_date: addDays(D0, int(-1, 7)) });
  }
  return rows;
};
const insertSql = rows => 'truncate call_logs;\n' + (rows.length ? 'insert into call_logs (id, user_id, officer, team, phone, ref, duration, portfolio, outcome, category, call_date, direction) values\n'
  + rows.map(r => '(' + [q(r.id), q(r.user_id), q(r.officer), q(r.team), q(r.phone), q(r.ref), r.duration == null ? 'null' : r.duration, r.portfolio == null ? 'null' : r.portfolio,
    q(r.outcome), q(r.category), q(r.call_date), "'OUT'"].join(', ') + ')').join(',\n') + ';\n' : '');
const setSetting = v => "delete from settings where key = 'CALL_MIN_SECS';\n" + (v === undefined ? '' : `insert into settings (key, value) values ('CALL_MIN_SECS', ${q(v)});\n`);
const arr = a => a === null ? 'null' : 'array[' + a.map(q).join(', ') + ']::text[]';
const jsonOf = sql => JSON.parse('[' + psqlTo(`select coalesce(string_agg(row_to_json(t)::text, ','), '') from (${sql}) t`, DB) + ']');
const norm = rows => JSON.stringify(rows.map(r => Object.fromEntries(Object.keys(r).sort().map(k => [k, r[k]]))));
// the eight columns the board's own query selects, in id order, the team list matched exactly (the .in() the board sends)
const boardRef = teams => jsonOf(`select officer, team, duration, portfolio, ref, phone, outcome, call_date from call_logs${teams ? ' where team = any (' + arr(teams) + ')' : ''} order by id`);
const boardSql = (from, to, day, teams) => JSON.parse(psqlTo(`select call_board_rollup('${from}', '${to}', '${day}', ${arr(teams)})::text;`, DB).trim());

/* ---- 1. the answer ---- */
const answers = (seeds, fails, seen) => {
  const note = m => { if (fails.length < 14) fails.push(m); };
  for (const seed of seeds) {
    const rows = makeBook(seed), setting = SETTINGS[seed % SETTINGS.length], min = callMinSecsOf(setting === undefined ? null : setting);
    try { psqlTo(setSetting(setting) + insertSql(rows), DB); } catch (e) { note('seed ' + seed + ': the book would not load: ' + errLine(e)); continue; }
    const to = addDays(D0, 6);
    for (const [label, from, toD, day, teams] of [['admin', D0, to, addDays(D0, seed % 7), null], ['teams T1', D0, to, addDays(D0, (seed + 3) % 7), teamMatchList(['T1'])],
      ['empty window', '2030-01-01', '2030-01-07', '2030-01-02', null]]) {
      const tag = 'seed ' + seed + ' (minimum ' + min + ') ' + label;
      let b; try { b = boardSql(from, toD, day, teams); } catch (e) { note(tag + ': the board raised: ' + errLine(e)); continue; }
      if (!b || typeof b !== 'object' || JSON.stringify(Object.keys(b).sort()) !== '["min","pf","t","w"]') { note(tag + ': the board\'s value is not {"w", "t", "min", "pf"}: ' + JSON.stringify(Object.keys(b || {}))); continue; }
      if (b.pf !== true) note(tag + ': the board does not say pf: true (' + JSON.stringify(b.pf) + ')');
      if (b.min !== min) note(tag + ': the board says its minimum is ' + JSON.stringify(b.min) + ', the setting reads ' + min);
      const ref = boardRef(teams), js = { w: boardRowsFromLogs(ref, from, toD, min), t: boardRowsFromLogs(ref, day, day, min) };
      for (const k of ['w', 't']) {
        if (norm(b[k]) !== norm(js[k])) {
          const i = b[k].findIndex((x, j) => JSON.stringify(Object.fromEntries(Object.keys(x).sort().map(y => [y, x[y]]))) !== JSON.stringify(Object.fromEntries(Object.keys(js[k][j] || {}).sort().map(y => [y, js[k][j][y]]))));
          note(tag + ' board list ' + k + ': differs from boardRowsFromLogs (first difference at ' + i + ': ' + JSON.stringify(b[k][i]) + ' against ' + JSON.stringify(js[k][i]) + ')');
        }
        if (seen) for (const x of js[k]) {
          seen.lines++;
          if (x.pfCalls > 0) seen.withCalls++;
          if (x.pfDials > x.pfCalls) seen.moreDials++;
          if (x.pfCalls < x.calls) seen.fewerThanCalls++;
          if (x.pfDials < x.dials) seen.fewerThanDials++;
          if (x.pfDials > 0 && x.pfCalls === 0) seen.dialledInVain++;
        }
      }
    }
  }
};

/* THE OWNER'S EXAMPLE, WORKED BY HAND: "calling 1x5 = 1 call". One officer, one day, minimum 5 seconds (the setting's default). */
const workedExample = fails => {
  const note = m => { if (fails.length < 14) fails.push(m); };
  const R = (id, officer, phone, duration, portfolio, outcome, day = D0) => ({ id, user_id: 'U1', officer, team: 'T1', phone, ref: portfolio ? 'R' + phone : null, duration, portfolio, outcome, category: null, call_date: day });
  const rows = [
    R('w01', 'Wanda', '0712000001', 12, true, 'CONNECTED'), R('w02', 'Wanda', '0712000001', 12, true, 'CONNECTED'), R('w03', 'Wanda', '0712000001', 30, true, 'CONNECTED'),
    R('w04', 'Wanda', '0712000001', 0, true, 'MISSED'), R('w05', 'Wanda', '0712000001', 3, true, 'CONNECTED'),          // the same number five times: 1 call, 5 dials
    R('w06', 'Wanda', '0712000002', 4, true, 'CONNECTED'), R('w07', 'Wanda', '0712000002', 5, true, 'CONNECTED'),        // never longer than 5 s: a dial each, no call
    R('w08', 'Wanda', '0712000003', 600, false, 'CONNECTED'),                                                           // ten minutes to a manager: nothing portfolio at all
    R('w09', 'Wanda', '0712000004', 90, true, 'MISSED'),                                                                // a missed call that lasted: not spoken to
    R('w10', 'Wanda', '0712000001', 20, true, 'CONNECTED', addDays(D0, 1)),                                              // the same number the next day: another call, in the week only
    R('w11', 'Wanda', '0712000005', 8, true, 'CONNECTED', addDays(D0, 1)),
  ];
  try { psqlTo(setSetting('5') + insertSql(rows), DB); } catch (e) { note('the worked example would not load: ' + errLine(e)); return; }
  const b = boardSql(D0, addDays(D0, 6), D0, null);
  const w = b.w.find(x => x.name === 'Wanda'), t = b.t.find(x => x.name === 'Wanda');
  const want = { w: { pfCalls: 3, pfDials: 10, duration: 12 + 12 + 30 + 0 + 3 + 4 + 5 + 90 + 20 + 8, dials: 11, calls: 6, portfolio: 5 }, t: { pfCalls: 1, pfDials: 8, duration: 12 + 12 + 30 + 0 + 3 + 4 + 5 + 90, dials: 9, calls: 4, portfolio: 3 } };
  for (const [k, row] of [['w', w], ['t', t]]) for (const f of Object.keys(want[k])) if (!row || row[f] !== want[k][f]) note('worked example, ' + (k === 'w' ? 'the week' : 'today') + ': ' + f + ' is ' + (row ? row[f] : 'no row') + ', worked by hand ' + want[k][f]);
};

/* ---- 2. the file as a file ---- */
const canCall = r => psqlTo(`select has_function_privilege('${r}', 'call_board_rollup(date, date, date, text[])', 'execute')`, DB).trim();
const dropBoard = () => psqlTo('drop function if exists call_board_rollup(date, date, date, text[])', DB);
const asFile = fails => {
  const note = m => { if (fails.length < 14) fails.push(m); };
  if (!(FILE.length < 10000)) note('the file is ' + FILE.length + ' characters: over what one paste is trusted with');
  if (FILE.split('\n').some(l => /^\s/.test(l))) note('a line of the file starts with a blank');
  if (/[^\x09\x0A\x20-\x7E]/.test(FILE)) note('the file holds a character that is not plain text');
  if (!/^-- END OF RUN-ME-092$/.test(FILE.split('\n').filter(Boolean).pop())) note('the file does not end with its END line');
  let out; try { psqlTo(FILE, DB); out = psqlTo(FILE, DB).trim().split('\n'); } catch (e) { note('the file did not run twice as one text: ' + errLine(e)); return; }
  if (out.length !== 5) note('the answer is not five lines: ' + out.length);
  if (!/^the board answers the portfolio figures \(pf\)\ttrue$/.test(out[0] || '')) note('the first line of the answer does not say pf is true: ' + out[0]);
  for (const [i, re] of [[1, /^today: portfolio numbers spoken to \(the slide's Calls\)\t\d+$/], [2, /^today: dials on portfolio numbers \(the slide's Dials\)\t\d+$/]]) if (!re.test(out[i] || '')) note('line ' + (i + 1) + ' of the answer is not as written: ' + out[i]);
  // to be used by the slide it must be callable by the service role only, on a book where a new function is granted to the API roles by default
  dropBoard(); psqlTo(FILE, DB);
  if (canCall('service_role') !== 't') note('service_role cannot call the board');
  for (const r of ['anon', 'authenticated', 'public']) if (canCall(r) !== 'f') note(r + ' can call the board');
  // without RUN-ME-088 (no call_min_secs()) it stops with an error, and the board it found stays as it was
  try {
    psqlTo('drop function if exists call_board_rollup(date, date, date, text[]); drop function if exists call_report_rollup(date, date, text[]); drop function if exists call_min_secs();', DB);
    psqlTo(F042, DB); psqlTo(F078, DB);
    const before = psqlTo("select md5(prosrc) from pg_proc where proname = 'call_board_rollup'", DB).trim();
    let failed = false; try { psqlTo(FILE, DB); } catch { failed = true; }
    if (!failed) note('run on a book without RUN-ME-088 the file did not stop');
    if (psqlTo("select md5(prosrc) from pg_proc where proname = 'call_board_rollup'", DB).trim() !== before) note('run on a book without RUN-ME-088 the file changed the board it found');
    // the live order again: 088, then this file
    psqlTo(F088, DB); psqlTo(FILE, DB);
  } catch (e) { note('the check of the missing prerequisite failed: ' + errLine(e)); }
  // the undo: RUN-ME-088 again puts the old answer back (no pf), and the file again puts the figures back
  try {
    psqlTo(setSetting('5') + insertSql(makeBook(7)), DB);
    psqlTo(F088, DB);
    const b = boardSql(D0, addDays(D0, 6), D0, null);
    if ('pf' in b) note('after the undo the board still says pf');
    if (!('min' in b)) note('after the undo the board lost its minimum');
    if ([].concat(b.w, b.t).some(x => 'pfCalls' in x || 'pfDials' in x)) note('after the undo a row still carries the portfolio figures');
    psqlTo(FILE, DB);
    if (boardSql(D0, addDays(D0, 6), D0, null).pf !== true) note('the file run after the undo did not put the figures back');
  } catch (e) { note('the undo, or the file after it, failed: ' + errLine(e)); }
};

/* ---- 3. the cost ---- */
const buffersOf = text => { const m = text.match(/Buffers: shared ([^\n]*)/); if (!m) return null; const g = k => { const x = m[1].match(new RegExp(k + '=(\\d+)')); return x ? Number(x[1]) : 0; }; return g('hit') + g('read'); };
const timeOf = text => { const m = text.match(/Execution Time: ([0-9.]+) ms/); return m ? Number(m[1]) : null; };
const buildBigBook = layout => {
  psqlTo(`set jit = off;
truncate call_logs;
insert into call_logs (id, officer, team, phone, ref, duration, portfolio, outcome, category, call_date, call_time, direction)
select 'B' || d || '-' || i, 'Officer ' || (i % 300), 'TEAM' || (i % 40), '0' || (700000000 + (i * 37 + d) % 30000)::text, 'R' || (i % 5000),
       case when i % 3 = 0 then 0 when i % 3 = 1 then 3 else 20 + i % 200 end, i % 2 = 0,
       case when i % 7 = 0 then 'MISSED' else 'CONNECTED' end, case when i % 4 = 0 then 'EXPECTED' else 'DEFAULTER' end,
       date '2026-10-12' + d, time '06:00' + (i % 600) * interval '1 minute', 'OUT'
from generate_series(0, 39) d cross join generate_series(1, 20000) i
${layout === 'random' ? 'order by random()' : 'order by d, i'};
vacuum analyze call_logs;`, DB);
};
const one = sql => { const o = psqlTo('set jit = off;\nexplain (analyze, buffers, costs off, timing on) ' + sql + ';', DB); return { pages: buffersOf(o), ms: timeOf(o) }; };
const cost = (fails, report) => {
  const note = m => { if (fails.length < 14) fails.push(m); };
  const sql = "select call_board_rollup('2026-11-14', '2026-11-20', '2026-11-20', null)";
  for (const layout of ['by day', 'random']) {
    buildBigBook(layout === 'random' ? 'random' : 'day');
    psqlTo(F088, DB); one(sql); const a = one(sql), a2 = one(sql);                      // RUN-ME-088's function, run twice (the second is the warm one)
    psqlTo(FILE, DB); one(sql); const c = one(sql), c2 = one(sql);                      // this file's function, the same
    const am = Math.min(a.ms, a2.ms), cm = Math.min(c.ms, c2.ms);
    report.push(`${layout.padEnd(7)} RUN-ME-088: ${a2.pages} pages, ${am.toFixed(0)} ms | RUN-ME-092: ${c2.pages} pages, ${cm.toFixed(0)} ms (${(100 * (c2.pages / a2.pages - 1)).toFixed(1)}% pages, ${(cm / am).toFixed(2)}x the time)`);
    if (!(c2.pages <= a2.pages * 1.05)) note(layout + ': the new function reads more than 5% more pages than RUN-ME-088\'s: ' + c2.pages + ' against ' + a2.pages);
    if (!(cm <= am * 1.5 + 50)) note(layout + ': the new function takes much longer than RUN-ME-088\'s: ' + cm + ' ms against ' + am + ' ms');
  }
  const ref = boardRef(null);
  const b = boardSql('2026-11-14', '2026-11-20', '2026-11-20', null), js = { w: boardRowsFromLogs(ref, '2026-11-14', '2026-11-20', 5), t: boardRowsFromLogs(ref, '2026-11-20', '2026-11-20', 5) };
  if (norm(b.w) !== norm(js.w) || norm(b.t) !== norm(js.t)) note('on the big book the function and boardRowsFromLogs differ');
  report.push(`the big book: ${b.w.length} officers in the week, ${b.t.length} today, equal to boardRowsFromLogs`);
};

/* ---- 4. deliberate breaks ---- */
const once = (text, from, to) => { const n = text.split(from).length - 1; if (n !== 1) return null; return text.replace(from, () => to); };
const all = (s, from, to) => s.split(from).join(to);
const BREAKS = [
  ['the week: Calls counts every number spoken to, not the portfolio ones', "coalesce(sum(reached) filter (where portfolio), 0)::bigint as pf_calls", "sum(reached)::bigint as pf_calls"],
  ['today: Calls counts every number spoken to, not the portfolio ones', "sum(reached)::bigint,\ncoalesce(sum(reached) filter (where portfolio), 0)::bigint\nfrom dg", "sum(reached)::bigint,\nsum(reached)::bigint\nfrom dg"],
  ['the week: Calls counts the numbers rung, not the numbers spoken to', "coalesce(sum(reached) filter (where portfolio), 0)::bigint as pf_calls", "coalesce(sum(n) filter (where portfolio), 0)::bigint as pf_calls"],
  ['today: Calls counts the numbers rung, not the numbers spoken to', "sum(reached)::bigint,\ncoalesce(sum(reached) filter (where portfolio), 0)::bigint\nfrom dg", "sum(reached)::bigint,\ncoalesce(sum(n) filter (where portfolio), 0)::bigint\nfrom dg"],
  ['the week: Dials counts every dial, not the portfolio ones', "(count(*) filter (where portfolio))::bigint as pf_dials", "count(*)::bigint as pf_dials"],
  ['today: Dials counts every dial, not the portfolio ones', "(count(*) filter (where portfolio))::bigint\nfrom base\nwhere call_date = p_day", "count(*)::bigint\nfrom base\nwhere call_date = p_day"],
  ['the week: Dials counts the numbers, not the dials', "(count(*) filter (where portfolio))::bigint as pf_dials", "(count(distinct phone) filter (where portfolio))::bigint as pf_dials"],
  ['today: Dials counts the numbers, not the dials', "(count(*) filter (where portfolio))::bigint\nfrom base\nwhere call_date = p_day", "(count(distinct phone) filter (where portfolio))::bigint\nfrom base\nwhere call_date = p_day"],
  ['today\'s Dials are the whole window\'s', "(count(*) filter (where portfolio))::bigint\nfrom base\nwhere call_date = p_day\ngroup by officer", "(count(*) filter (where portfolio))::bigint\nfrom base\ngroup by officer"],
  ['today\'s Calls are the whole window\'s', "coalesce(sum(reached) filter (where portfolio), 0)::bigint\nfrom dg\nwhere call_date = p_day\ngroup by officer", "coalesce(sum(reached) filter (where portfolio), 0)::bigint\nfrom dg\ngroup by officer"],
  ['Calls and Dials swapped in the answer', "'pfDials', m.pf_dials, 'pfCalls', d.pf_calls", "'pfDials', d.pf_calls, 'pfCalls', m.pf_dials"],
  ['Calls is named another way', "'pfCalls', d.pf_calls", "'pfcalls', d.pf_calls"],
  ['Dials is named another way', "'pfDials', m.pf_dials", "'pf_dials', m.pf_dials"],
  ['the answer does not say pf', "'min', (select min from m), 'pf', true", "'min', (select min from m)"],
  ['the answer says pf is false', "'pf', true", "'pf', false"],
  ['the answer does not say its minimum', "'min', (select min from m), 'pf', true", "'pf', true"],
  ['a number is spoken to when ANY dial was not missed, however short', "upper(btrim(coalesce(c.outcome, ''), p.ws)) not in ('MISSED', 'REJECTED', 'BLOCKED') and coalesce(c.duration, 0) > m.min as connected", "upper(btrim(coalesce(c.outcome, ''), p.ws)) not in ('MISSED', 'REJECTED', 'BLOCKED') as connected"],
  ['a short dial of exactly the minimum is a conversation (>=)', "coalesce(c.duration, 0) > m.min", "coalesce(c.duration, 0) >= m.min"],
  ['a number is spoken to only if EVERY dial to it was', 'bool_or(connected)', 'bool_and(connected)'],
  ['a number is one call for every day it was rung (not once a day) ... counted by officer and number only', s => {
    const t = once(s, "select officer, call_date, team, portfolio, phone, sum(duration) as dur", "select officer, min(call_date) as call_date, team, portfolio, phone, sum(duration) as dur"); if (t === null) return null;
    return once(t, "group by officer, call_date, team, portfolio, phone\n)", "group by officer, team, portfolio, phone\n)");
  }],
  ['a null portfolio flag is a portfolio call', "coalesce(c.portfolio, false) as portfolio", "coalesce(c.portfolio, true) as portfolio"],
  ['an officer is not trimmed of every blank', 'btrim(c.officer, p.ws)', 'btrim(c.officer)'],
  ['the team list is ignored', 'and (p_teams is null or c.team = any (p_teams))', ''],
  ['anon may call the board', 'from public, anon, authenticated;', 'from public;'],
  ['service_role may not call the board', 'grant execute on function call_board_rollup(date, date, date, text[]) to service_role;', 'revoke execute on function call_board_rollup(date, date, date, text[]) from service_role;'],
];

const t0 = Date.now(); const report = []; const fails = [];
try { psqlTo('drop database if exists ' + DB, admin); } catch {}
psqlTo('create database ' + DB + " template template0 encoding 'UTF8'", admin);
psqlTo(fs.readFileSync(ROOT + '/db/schema.sql', 'utf8'), DB);
psqlTo(`do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
-- as Supabase sets up every project: a function made in public is granted to the three API roles by default, so the file's own revoke is what keeps anon out
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
create index if not exists idx_call_logs_date on call_logs(call_date); create index if not exists idx_call_logs_user on call_logs(user_id);
insert into call_users (user_id, name) values ('U1', 'One'), ('U2', 'Two'), ('U3', 'Three'), ('U4', 'Four');
-- the real table's two checks allow only what the phone's sync writes; the app reads the cells without regard to case or blanks, so the books
-- also hold the variants a table without those checks could: the two checks are dropped here on purpose, and nothing else is changed
alter table call_logs drop constraint if exists call_logs_outcome_check, drop constraint if exists call_logs_category_check;`, DB);
psqlTo(F042, DB); psqlTo(F078, DB); psqlTo(F088, DB);                                           // the live order: the three earlier files, then this one

/* ---- 0. before the file: the minimum and no portfolio figures, which is how the app tells ---- */
{
  psqlTo(setSetting('5') + insertSql(makeBook(3)), DB);
  const b = boardSql(D0, addDays(D0, 6), D0, null);
  if ('pf' in b) fails.push('before the file the board already says pf: the app could not tell the old answer from the new');
  if (!('min' in b)) fails.push('before the file the board does not carry its minimum (RUN-ME-088 did not run?)');
  if (![].concat(b.w, b.t).length) fails.push('the book of seed 3 has no officer: the check of the old answer saw nothing');
  if ([].concat(b.w, b.t).some(x => 'pfCalls' in x || 'pfDials' in x)) fails.push('before the file a row already carries a portfolio figure');
}
psqlTo(FILE, DB);
const seen = { lines: 0, withCalls: 0, moreDials: 0, fewerThanCalls: 0, fewerThanDials: 0, dialledInVain: 0 };
answers(Array.from({ length: FAST ? 32 : 160 }, (_, i) => 1 + i), fails, seen);
workedExample(fails);
const SC = FAST ? 0.2 : 1;                                   // the thresholds are for the full set of books
if (!(seen.withCalls > 200 * SC && seen.moreDials > 200 * SC && seen.fewerThanCalls > 100 * SC && seen.fewerThanDials > 100 * SC && seen.dialledInVain > 50 * SC)) fails.push('the books do not show the rule at work: ' + JSON.stringify(seen));
asFile(fails);
if (!process.env.NOCOST) cost(fails, report);
console.log(report.join('\n'));
console.log('the rule at work on the random books: ' + JSON.stringify(seen));
console.log(fails.length ? 'FAIL on the file as it is:\n  ' + fails.join('\n  ') : 'the file does what it says: the answer, the worked example, the file as a file, the cost.');
let bad = fails.length ? 1 : 0;

if (!process.env.NOBREAKS && !fails.length) {
  const broken = [];
  psqlTo(F088, DB);
  const install = text => { dropBoard(); psqlTo(text, DB); };                                  // each broken copy is made as a NEW function: its own grants, its own body
  for (const [name, a, b] of BREAKS) {
    let mutated; try { mutated = typeof a === 'function' ? a(FILE) : once(FILE, a, b); } catch { mutated = null; }
    if (mutated === null || mutated === FILE) { broken.push([name, 'BAD BREAK: its text is not in the file exactly once']); bad = 1; continue; }
    const f = [];
    try { install(mutated); } catch (e) { broken.push([name, 'NOT A BREAK: it does not run (' + errLine(e) + ')']); bad = 1; install(FILE); continue; }
    answers(Array.from({ length: 64 }, (_, i) => 1 + i), f, null);
    workedExample(f);
    if (canCall('service_role') !== 't') f.push('service_role cannot call the board');
    if (canCall('anon') !== 'f' || canCall('authenticated') !== 'f') f.push('anon or authenticated can call the board');
    install(FILE);
    broken.push([name, f.length ? 'caught' : 'NOT CAUGHT']); if (!f.length) bad = 1;
  }
  for (const [name, res] of broken) console.log('  break: ' + name.padEnd(86) + ' ' + res);
  console.log(`${broken.filter(b => b[1] === 'caught').length} of ${broken.length} deliberate breaks caught`);
}
try { psqlTo('drop database if exists ' + DB, admin); } catch {}
console.log('took ' + Math.round((Date.now() - t0) / 1000) + ' s');
process.exit(bad);
