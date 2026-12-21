/* db/RUN-ME-123-points.sql and db/RUN-ME-124-points-keep-calls-nightly.sql -- the lines that make them safe to paste, and the names they share with the server, pinned
   (docs/HANDOFF.md Part 258, 21 Dec 2026).

     "And points pilot must be complete since it's a week+ already" -- the owner, 21 Dec 2026

   The Points report keeps two things that the book did not hold before: the calls of each finished week, because the call log is deleted after about two weeks
   (points_call_weeks), and which bonus Finance marked as paid (points_payouts). RUN-ME-123 makes the two tables; RUN-ME-124 keeps each finished week of calls by itself,
   every night. They are pasted into the owner's SQL editor on the live book, so this test holds what must stay true of them: each fits in one paste (under 10,000
   characters), is flush-left, plain ASCII, ends with its END line and has the shape the paste rule holds; the tables have the columns and the keys the SERVER writes
   (read out of api/_lib/portal-core.js, so a column renamed on one side fails here); row level security is on and only service_role is granted; the nightly function
   asks the call board, the one function the dashboard already uses, and is granted to service_role alone; the job is one, with the name, the hour and the command the
   notes say; the line the board names unknown is left out in the SQL as in the JavaScript. What the files DO is checked by tools/db-checks/points-tables.mjs, run by
   hand on a PostgreSQL made from the whole of db/schema.sql, with a list of deliberate breaks of both files; this test is the guard that a later edit keeps those
   properties and keeps that check. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { typedPasteProblems } from '../tools/paste-checks/lint.mjs';
import { POINTS_NOBODY } from '../api/_lib/points.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const NAME_123 = 'db/RUN-ME-123-points.sql', NAME_124 = 'db/RUN-ME-124-points-keep-calls-nightly.sql';
const F123 = read(NAME_123), F124 = read(NAME_124);
const CORE = read('api/_lib/portal-core.js');
const CHECK = read('tools/db-checks/points-tables.mjs');
const codeOf = t => t.split('\n').map(l => l.replace(/--.*$/, '')).join('\n');          // what runs: no comment (a comment may say "insert" or "delete" in words)
const C123 = codeOf(F123), C124 = codeOf(F124);

test('both files have the shape that can be pasted: under 10,000 characters, flush-left, plain ASCII, an END line, no bracket or quote in a comment', () => {
  for (const [name, text, end] of [[NAME_123, F123, '-- END OF RUN-ME-123'], [NAME_124, F124, '-- END OF RUN-ME-124']]) {
    assert.deepEqual(typedPasteProblems(text), [], name + ' breaks the paste shape rule');
    assert.ok(text.length < 10000, name + ' is ' + text.length + ' characters');
    assert.doesNotMatch(text, /^[ \t]/m, name + ' has a line that does not start at the left edge');
    assert.doesNotMatch(text, /[^\x00-\x7F]/, name + ' is not plain ASCII');
    assert.equal(text.trimEnd().split('\n').pop(), end, name + ' does not end with its END line');
  }
});

test('RUN-ME-123 makes the two tables with exactly the columns and the keys the server writes (read out of the server code)', () => {
  const cols = (table, after) => {
    const m = new RegExp('create table if not exists public\\.' + table + ' \\(([^;]*?)\\);', 'i').exec(C123);
    assert.ok(m, 'the file does not create ' + table);
    return m[1];
  };
  const pays = cols('points_payouts'), weeks = cols('points_call_weeks');
  // every column the server writes into the payouts, and into the kept calls
  const writes = (table, fromMarker) => {
    const i = CORE.indexOf("db.from('" + table + "')." + fromMarker);
    assert.ok(i > 0, 'the server does not write ' + table + ' with ' + fromMarker);
    return CORE.slice(i, i + 600);
  };
  const payTxt = writes('points_payouts', 'upsert(');
  for (const c of ['week_start', 'role', 'name', 'level', 'points', 'amount', 'word', 'paid_at', 'paid_by']) {
    assert.match(payTxt, new RegExp('\\b' + c + '\\b'), 'the server does not write the payouts column ' + c);
    assert.match(pays, new RegExp('\\b' + c + '\\b'), 'RUN-ME-123 does not make the payouts column ' + c);
  }
  const weekTxt = CORE.slice(CORE.indexOf('async function pointsKeepCalls'), CORE.indexOf('async function pointsKeepCalls') + 3500);
  for (const c of ['week_start', 'name', 'team', 'pf_calls', 'pf_dials', 'talk_secs', 'kept_at']) {
    assert.match(weekTxt, new RegExp('\\b' + c + '\\b'), 'the server does not write the kept-calls column ' + c);
    assert.match(weeks, new RegExp('\\b' + c + '\\b'), 'RUN-ME-123 does not make the kept-calls column ' + c);
  }
  // the keys: the server upserts on them, so the table must carry exactly them as its primary key
  assert.match(pays, /primary key \(week_start, role, name\)/);
  assert.match(weeks, /primary key \(week_start, name\)/);
  assert.match(CORE, /onConflict: 'week_start,role,name'/);
  assert.match(CORE, /onConflict: 'week_start,name'/);
  // the server names this file when the tables are missing, and the file is where it says
  const m = /const POINTS_FILE = '([^']+)'/.exec(CORE);
  assert.ok(m && m[1] === NAME_123, 'the server names ' + (m && m[1]) + ' for the missing tables');
  assert.ok(existsSync(path.join(ROOT, NAME_123)));
});

test('RUN-ME-123 turns row level security on for both tables, grants service_role alone, answers how many of the two tables exist and says how to undo it', () => {
  assert.match(C123, /alter table public\.points_call_weeks enable row level security;/);
  assert.match(C123, /alter table public\.points_payouts enable row level security;/);
  assert.match(C123, /grant select, insert, update, delete on table public\.points_call_weeks to service_role;/);
  assert.match(C123, /grant select, insert, update, delete on table public\.points_payouts to service_role;/);
  assert.doesNotMatch(C123, /\bto\s+(anon|authenticated)\b/i, 'RUN-ME-123 must not grant anything to anon or authenticated');
  assert.doesNotMatch(C123, /\b(delete from|truncate|drop)\b/i, 'RUN-ME-123 must not delete or drop anything');
  assert.match(C123, /select count\(\*\) as points_tables_that_exist\b[\s\S]*points_call_weeks[\s\S]*points_payouts/);
  assert.match(F123, /^-- UNDO.*drop table if exists public\.points_call_weeks, public\.points_payouts;/m);
  assert.match(F123, /RUN-ME-124/, 'the file should say that RUN-ME-124 is the optional nightly keep');
});

test('RUN-ME-124 keeps a week from the call board: one function of a date, one nightly function, both for service_role alone, and it never deletes a kept row', () => {
  assert.match(C124, /create or replace function public\.points_keep_calls\(p_week date\) returns integer\b/);
  assert.match(C124, /create or replace function public\.points_keep_last_week\(\) returns integer\b/);
  assert.match(C124, /public\.call_board_rollup\(p_week, p_week \+ 6, p_week \+ 6, null::text\[\]\)/, 'the keep asks the call board for the seven days of the week');
  assert.match(C124, /\(b\.j->>'pf'\) = 'true'/, 'a board that cannot say which calls are portfolio calls writes nothing');
  assert.match(C124, /e->>'pfCalls'/); assert.match(C124, /e->>'pfDials'/); assert.match(C124, /e->>'duration'/);
  assert.match(C124, /Africa\/Dar_es_Salaam/, 'the last finished week is a week of East Africa');
  assert.match(C124, /on conflict \(week_start, name\) do update set/);
  for (const fn of ['points_keep_calls(date)', 'points_keep_last_week()']) {
    assert.ok(C124.includes('revoke execute on function public.' + fn + ' from public, anon, authenticated;'), 'no revoke for ' + fn);
    assert.ok(C124.includes('grant execute on function public.' + fn + ' to service_role;'), 'no grant for ' + fn);
  }
  assert.doesNotMatch(C124, /\bdelete\b/i, 'a kept row is never deleted by the nightly keep');
  assert.doesNotMatch(C124, /\b(truncate|drop)\b/i);
  assert.doesNotMatch(C124, /\b(call_logs|call_users|followup_|defaulter_|repayment_)/i, 'the keep reads the call board and writes the one table, and touches nothing else');
});

test('RUN-ME-124 makes ONE nightly job with the name, the hour and the command the notes say, and its notes say what it needs and how to undo it', () => {
  const m = /select cron\.schedule\('([^']+)', '([^']+)', '([^']+)'\);/.exec(C124);
  assert.ok(m, 'no cron.schedule');
  assert.deepEqual([m[1], m[2], m[3]], ['points-keep-calls', '30 23 * * *', 'select public.points_keep_last_week()']);
  assert.equal((C124.match(/cron\.schedule\(/g) || []).length, 1, 'one job only');
  assert.match(F124, /^-- NEEDS FIRST: RUN-ME-078 and RUN-ME-092[\s\S]*RUN-ME-123/m);
  assert.match(F124, /pg_cron/);
  assert.match(F124, /Safe to run again/);
  assert.match(F124, /^-- UNDO/m);
  assert.match(F124, /02:30 East Africa time/, '23:30 UTC is 02:30 in East Africa: the notes say the East Africa hour');
});

test('the line the board names unknown is nobody in the SQL as in the JavaScript, and a blank name is left out', () => {
  assert.equal(POINTS_NOBODY, '(unknown)');
  assert.match(C124, /lower\(btrim\(coalesce\(e->>'name', ''\)\)\) not in \('', '\(unknown\)'\)/);
  assert.match(CORE, /pointsIsNobody\(name\)/);
});

test('neither file names an access code, and the kept check is there with its deliberate breaks', () => {
  for (const t of [F123, F124]) assert.doesNotMatch(codeOf(t), /\baccess_codes\b|\bcode\b\s*(,|from)/i, 'a sign-in code must never be named by a file for the owner');
  assert.match(CHECK, /RUN-ME-123/); assert.match(CHECK, /RUN-ME-124/);
  const breaks = (CHECK.match(/^\s*\['[^']/gm) || []).length;
  assert.ok(breaks >= 30, 'the kept check should hold at least 30 deliberate breaks, it holds ' + breaks);
  assert.match(CHECK, /every one of a list of deliberate breaks makes a check fail|EVERY ONE of a list of deliberate breaks/i);
  assert.match(CHECK, /has_function_privilege/, 'who may call the functions is asked of the catalogue, not of a call that the call board would refuse');
});
