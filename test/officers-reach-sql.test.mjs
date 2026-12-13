/* THE FILE THAT GIVES THE OFFICERS THEIR YARDSTICK (db/RUN-ME-103), held without a database (handbook Part 216).

     "Wastani wa simu za maafisa performance should be against reached 5sec+ average of available ones of all portifolio not 300."
                                                                                                      -- the owner, 13 Dec 2026

   An officer's stars in HOPE Calls are their own customers talked to today over the AVERAGE of the officers who are calling today. The officer's own
   figure is counted by the phone's start-up (callPortfolioFigures over the four columns it reads of its own day); the average is counted by ONE
   database function for everybody. The two must be one definition, or the percentage compares two different things: the first form of the function
   grouped by handset, team and list, so a number filed under two lists was two customers in the average and one in the officer's own figure.

   What is held here needs no database and no browser, so `npm test` holds it every day:
     1. the file has the shape that survives being TYPED into the SQL editor (tools/paste-checks/lint.mjs; handbook Part 215, section 6);
     2. the file is the file its kept check ran (tools/db-checks/officers-reach.mjs, on a PostgreSQL made from the whole schema): its sentences, its
        limit, who may call it, what it prints, and that it writes no row;
     3. the stand-in the tests read (OFFICERS_REACH_RPC) IS the production count: every officer handset's own day, counted exactly as its start-up
        counts it, added up -- on a worked example and on six hundred random books that are shown to hold the hard cases;
     4. the app asks for the function the file makes, and the kept check still holds what its header says. Made-up handsets only. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { typedPasteProblems } from '../tools/paste-checks/lint.mjs';
import { OFFICERS_REACH_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { callRollupRows, callPortfolioFigures } = await import('../api/_lib/call-core.js');
const { REACH_FN, REACH_FILE } = await import('../api/_lib/stars.js');
const { LOST_ROLE, isLostRole } = await import('../api/_lib/lost-phone.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const NAME = 'db/RUN-ME-103-officers-reach-today.sql';
const sql = rd(NAME);
const code = sql.split('\n').filter(l => !l.startsWith('--')).join('\n');
const stmts = code.split(';').map(s => s.trim()).filter(Boolean);

test('db/RUN-ME-103 has the shape that survives being typed into the SQL editor: flush-left, every bracket and quote closed on its own line, none in a comment, plain, short, and an END line', () => {
  assert.deepEqual(typedPasteProblems(sql), []);
  assert.match(sql, /^-- END OF RUN-ME-103\n?$/m);
  assert.ok(sql.length < 10000, String(sql.length));
  assert.ok(!sql.split('\n')[0].match(/[()\[\]{}'"]/), 'and its first line above all: a bracket left open on line 1 is what broke the four blocks of 12 Dec');
  assert.ok(!/\$\$/.test(sql) && !/\bas '/.test(code), 'the body is a SQL-standard one, not a quoted text: a quoted body doubles its quotes and the editor changes them');
});

test('db/RUN-ME-103 is the file its check ran: ONE read-only function with a three-second limit, for the server alone, and a closing line of three numbers', () => {
  assert.equal(stmts.length, 4, 'four statements: the function, who may not call it, who may, and the answer');
  const fn = stmts[0];
  assert.ok(fn.startsWith("create or replace function public." + REACH_FN + "(p_day date, p_min integer) returns jsonb language sql stable set statement_timeout = '3s' return (select "),
    'a stable SQL function with its own limit: a slow day is cut off by the database, never waited for by a phone');
  assert.ok(!/security definer/i.test(code), 'it runs as its caller');
  // WHO is an officer of the day: a handset that rang the portfolio, that the registrations hold, that is no leader and no lost phone
  assert.ok(fn.includes('from public.call_logs c join public.call_users u on u.user_id = c.user_id where c.call_date = p_day and c.portfolio and u.is_leader is not true and '
    + "upper(btrim(coalesce(u.role, ''))) <> '" + LOST_ROLE + "' group by c.user_id) as o)"), 'one day, portfolio calls, officers only, ONE line a handset');
  // WHAT is a customer talked to: a number, once a day for the officer, when a call to it was a conversation longer than the minimum
  assert.ok(fn.includes("count(distinct coalesce(c.phone, '')) filter (where coalesce(c.outcome, '') not in ('MISSED', 'REJECTED', 'BLOCKED') and coalesce(c.duration, 0) > p_min) as reached"),
    'a number once a day for the officer, whichever list or team the call was filed under');
  assert.ok(!/group by [^)]*(category|team)/.test(fn), 'never by list or team: that was the first form, and it counted a moved customer twice in the average only');
  assert.ok(fn.includes("jsonb_build_object('v', 1, 'officers', count(*), 'reached', coalesce(sum(o.reached), 0))"), 'two numbers back, and a day with nobody is nought, not null');
  // it writes nothing and prints nobody
  assert.ok(!/\b(insert|update|delete|truncate|alter|drop|copy)\b/i.test(code), 'no row is written, no table changed (the undo is a comment, for a person to run alone)');
  assert.equal(stmts[1], 'revoke execute on function public.' + REACH_FN + '(date, integer) from public, anon, authenticated');
  assert.equal(stmts[2], 'grant execute on function public.' + REACH_FN + '(date, integer) to service_role');
  const last = stmts[3];
  assert.deepEqual((last.match(/ as ([a-z_]+)(?=,| from)/g) || []).map(s => s.slice(4)), ['officers_calling_today', 'customers_talked_to_today', 'average_for_an_officer']);
  assert.ok(last.includes("public." + REACH_FN + "((now() at time zone 'Africa/Dar_es_Salaam')::date, 5)"), 'asked for the East Africa day, by the standard five seconds');
  assert.ok(!/\b(name|phone|officer\b|team)\b/.test(last.replace(/officers_calling_today|average_for_an_officer|'officers'/g, '')), 'three numbers and nothing of anybody');
  assert.match(sql, /^-- UNDO, alone, in a new tab: drop function if exists public\.officers_reach_today;$/m);
  assert.match(sql, /^-- UNTIL IT IS RUN no officer sees stars in the header of HOPE Calls, and nothing else changes\. Safe to run again\.$/m, 'and it says what the screens do before it is run');
});

/* ---- the stand-in against the production count ---- */
const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const DAYS = ['2026-12-11', '2026-12-12', '2026-12-13'], MINS = [0, 5, 20];
const DURS = [null, 0, 1, 5, 6, 20, 21, 90], OUTS = [null, null, null, 'CONNECTED', 'MISSED', 'REJECTED', 'BLOCKED'], CATS = [null, 'EXPECTED', 'DEFAULTER'], TEAMS = [null, 'T1', 'T2', 'T3'], PFS = [true, true, true, false, null];
// [handset, is a leader, role]
const USERS = [['o1', false, 'OFFICER'], ['o2', false, 'OFFICER'], ['o3', false, null], ['o4', false, 'field officer'], ['o5', false, ''], ['L1', true, 'MANAGER'], ['L2', true, 'PMO COLLECTION'],
  ['x1', false, LOST_ROLE], ['x2', false, '  ' + LOST_ROLE.toLowerCase() + ' ']];
const makeBook = seed => {
  const rnd = mulberry32(seed); const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)); const pick = a => a[int(0, a.length - 1)];
  const rows = []; const n = int(15, 90);
  for (let i = 0; i < n; i++) {
    const user = rnd() < 0.05 ? (rnd() < 0.5 ? null : 'nobody-registered') : pick(USERS)[0];
    const pr = rnd();
    const phone = pr < 0.05 ? null : pr < 0.09 ? '' : '0712' + String(100000 + int(1, 12));            // few numbers, so that redials and shared numbers happen
    rows.push({ user_id: user, phone, call_date: pick(DAYS), duration: pick(DURS), portfolio: pick(PFS), outcome: pick(OUTS), category: pick(CATS), team: pick(TEAMS) });
    if (rnd() < 0.3) { const o = rows[int(0, rows.length - 1)]; rows.push({ ...o, duration: pick(DURS), outcome: pick(OUTS) }); }                      // a redial
    if (rnd() < 0.15) { const o = rows[int(0, rows.length - 1)]; rows.push({ ...o, category: pick(CATS), team: pick(TEAMS), duration: pick(DURS) }); }  // the same number under another list or team
  }
  return rows;
};
const store = rows => ({ call_logs: { rows }, call_users: { rows: USERS.map(u => ({ user_id: u[0], is_leader: u[1], role: u[2] })) } });
/** WHAT THE PRODUCTION CODE COUNTS: each officer handset's own day exactly as its start-up counts it (boot() reads four columns of the handset's own
    calls of the day and puts them through the phone's own two functions), added up over the officers who rang the portfolio. */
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
const ask = (rows, day, min) => OFFICERS_REACH_RPC[REACH_FN](store(rows), { p_day: day, p_min: min });

test('THE STAND-IN, BY HAND: who is an officer of the day, what is a customer talked to, and that a number is ONE customer a day for an officer whichever list or team it was filed under', () => {
  const D = '2026-12-13', r = (user_id, phone, duration, x = {}) => ({ user_id, phone, call_date: D, duration, portfolio: true, outcome: null, category: 'EXPECTED', team: 'T1', ...x });
  const rows = [
    r('o1', '0712000001', 30), r('o1', '0712000001', 40),                                 // one customer, talked to twice
    r('o1', '0712000001', 50, { category: 'DEFAULTER' }), r('o1', '0712000001', 60, { team: 'T2', category: null }),   // the same one under another list, and under another team: still one
    r('o1', '0712000002', 5),                                                              // exactly the minimum: rung, not talked to
    r('o1', '0712000003', 90, { outcome: 'MISSED' }),                                      // a missed call is no conversation however long the phone says
    r('o1', '0712000004', 6),                                                              // one second past the minimum: a second customer
    r('o2', '0712000001', 2),                                                              // an officer who rang and reached nobody: one of the officers, at nought
    r('o3', '0712000009', 30, { portfolio: false }),                                       // rang only outside the portfolio: not an officer of the day
    r('o4', '0712000005', 30, { call_date: '2026-12-12' }),                                // yesterday
    r('L1', '0712000006', 30), r('x1', '0712000007', 30), r('x2', '0712000008', 30),       // a leader, and two lost phones
    r('nobody-registered', '0712000001', 30), r(null, '0712000002', 30),                   // a handset the registrations do not hold
  ];
  assert.deepEqual(ask(rows, D, 5), { v: 1, officers: 2, reached: 2 }, 'two officers rang the portfolio; one talked to two customers, the other to nobody: an average of one');
  assert.deepEqual(byProduction(rows, D, 5), { officers: 2, reached: 2 }, 'and it is what the two handsets\' own start-ups count');
  assert.deepEqual(ask(rows, D, 4), { v: 1, officers: 2, reached: 3 }, 'at a minimum of four seconds the five-second call is a conversation too');
  assert.deepEqual(ask(rows, D, 1), { v: 1, officers: 2, reached: 4 }, 'and at one second so is the two-second one: the minimum is asked, not built in');
  assert.deepEqual(ask(rows, '2026-12-12', 5), { v: 1, officers: 1, reached: 1 }, 'a day is one day');
  assert.deepEqual(ask(rows, '2030-01-01', 5), { v: 1, officers: 0, reached: 0 }, 'a day with nobody is nought and nought, never null');
  assert.deepEqual(ask([], D, 5), { v: 1, officers: 0, reached: 0 });
});

test('THE STAND-IN IS THE PRODUCTION COUNT: six hundred random books, three days and three minimums each -- the two numbers equal every officer handset\'s own start-up count, added up', () => {
  const seeds = Array.from({ length: 600 }, (_, i) => i + 1);
  let asked = 0;
  for (const seed of seeds) {
    const rows = makeBook(seed);
    for (const day of DAYS) for (const min of MINS) {
      const m = ask(rows, day, min), p = byProduction(rows, day, min);
      asked++;
      assert.deepEqual({ officers: m.officers, reached: m.reached }, p, 'seed ' + seed + ' ' + day + ' >' + min);
    }
  }
  assert.equal(asked, 5400);
  // the books really hold the hard cases: a check that never draws them proves nothing
  const all = seeds.flatMap(makeBook), has = f => all.some(f);
  assert.ok(has(r => r.phone === null && r.portfolio === true), 'a portfolio call with no number');
  assert.ok(has(r => r.phone === '' && r.portfolio === true), 'and one with an empty number');
  assert.ok(has(r => r.user_id === null) && has(r => r.user_id === 'nobody-registered'), 'a handset the registrations do not hold');
  assert.ok(has(r => r.duration === null && r.portfolio === true) && has(r => r.duration === 5 && r.portfolio === true) && has(r => r.duration === 20 && r.portfolio === true), 'no duration, and exactly a minimum');
  assert.ok(has(r => r.outcome === 'MISSED' && r.duration > 20 && r.portfolio === true), 'a long missed call');
  assert.ok(has(r => r.user_id === 'L1' && r.portfolio === true && r.duration > 20) && has(r => r.user_id === 'x1' && r.portfolio === true && r.duration > 20) && has(r => r.user_id === 'x2' && r.portfolio === true && r.duration > 20),
    'a leader\'s conversation, a lost phone\'s, and one whose mark is typed small with blanks round it');
  assert.ok(has(r => r.portfolio === null) && has(r => r.portfolio === false && r.duration > 20), 'calls outside the portfolio');
  // and the case that tells "once a day for the officer" from "once for each list or team": one officer talks to one number twice in a day, under two lists or two teams
  const twice = seeds.filter(seed => {
    const rows = makeBook(seed), seen = new Map();
    return rows.some(r => {
      if (r.portfolio !== true || !(r.duration > 20) || (r.outcome && r.outcome !== 'CONNECTED') || !['o1', 'o2', 'o3', 'o4', 'o5'].includes(r.user_id)) return false;
      const k = [r.user_id, r.call_date, r.phone].join('|'), tag = [r.category, r.team].join('|');
      if (seen.has(k) && seen.get(k) !== tag) return true;
      if (!seen.has(k)) seen.set(k, tag);
      return false;
    });
  });
  assert.ok(twice.length >= 20, 'at least twenty books hold a number talked to under two lists or teams by one officer in one day (' + twice.length + ')');
  // a count that splits by list or team is NOT this count on those books: the hard case is really hard
  const split = (rows, day, min) => {
    const per = new Map(), users = new Map(USERS.map(u => [u[0], u]));
    for (const r of rows) {
      if (r.call_date !== day || r.portfolio !== true) continue;
      const u = users.get(r.user_id); if (!u || u[1] === true || isLostRole(u[2])) continue;
      const k = [r.user_id, r.team, r.category].join('|'); let g = per.get(k); if (!g) per.set(k, g = new Set());
      const out = r.outcome == null ? '' : r.outcome;
      if (out !== 'MISSED' && out !== 'REJECTED' && out !== 'BLOCKED' && (r.duration == null ? 0 : r.duration) > min) g.add(r.phone == null ? '' : r.phone);
    }
    let reached = 0; for (const g of per.values()) reached += g.size; return reached;
  };
  const differ = twice.filter(seed => { const rows = makeBook(seed); return DAYS.some(day => split(rows, day, 20) !== ask(rows, day, 20).reached); });
  assert.ok(differ.length >= 10, 'and on at least ten of them the first form (a line for each list and team) answers a different number (' + differ.length + ')');
});

test('the app asks for the function this file makes, by the day and the minimum, and the kept database check still holds what its header says', () => {
  assert.equal(REACH_FILE, NAME, 'the one file the code, the report\'s note and the notes all name');
  assert.ok(fs.existsSync(path.join(ROOT, REACH_FILE)));
  assert.equal(REACH_FN, 'officers_reach_today');
  assert.ok(stmts[0].includes('function public.' + REACH_FN + '(p_day date, p_min integer)'), 'the two arguments the module sends by name');
  assert.ok(rd('api/_lib/stars.js').includes('db.rpc(REACH_FN, { p_day: day, p_min: min })'));
  const check = rd('tools/db-checks/officers-reach.mjs');
  assert.ok(check.includes("rd('" + NAME + "')") && check.includes("'-c', text"), 'the check runs THIS file as one message, the way the SQL editor sends it');
  assert.ok(check.includes('callPortfolioFigures(callRollupRows(mine, () => uid, min))') && check.includes('OFFICERS_REACH_RPC[REACH_FN]'), 'and holds the function to the production count and to this stand-in');
  assert.ok(check.includes("rd('db/schema.sql')"), 'on a database made from the whole real schema');
  assert.ok((check.match(/^  \['/gm) || []).length >= 18, 'and breaks the file at least eighteen ways');
  assert.ok(check.includes("order by md5(id)") && check.includes('has_function_privilege') && check.includes('statement_timeout'), 'the cost in the worst layout, who may call it, and its own limit');
});
