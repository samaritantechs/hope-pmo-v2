/* WHICH PORTFOLIO CALLS WENT TO A STAFF NUMBER: db/RUN-ME-093, read-only (handbook Part 172).

     "PMO called a manager and the portifolio talktime minutes raised!" -- the owner, 29 Nov 2026

   Portfolio talk is the talk on calls the phone stamped portfolio when it synced; nothing in the app leaves a staff number out of that. The file is the owner's way to see
   WHICH staff number a portfolio call went to, so that the owner can decide whether such numbers should be left out (a new rule, never made unasked). What the SQL does is held
   to a model on a real PostgreSQL by tools/db-checks/portfolio-to-staff.mjs (the answer, the 100-row limit, read-only as a role that can only read, 19 deliberate breaks). This
   file pins what the owner pastes and what the docs say. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const NAME = 'db/RUN-ME-093-portfolio-calls-to-staff-numbers-read-only.sql';
const F = read(NAME);
const code = F.split('\n').filter(l => !/^\s*--/.test(l)).join('\n');

test('RUN-ME-093 is a block the owner can paste: one read-only statement, small, flush-left, plain text, with its END line', () => {
  assert.ok(F.length < 10000, 'under what one paste is trusted with: ' + F.length);
  assert.ok(!F.split('\n').some(l => /^\s/.test(l)), 'no line starts with a blank');
  assert.ok(!/[^\x09\x0A\x20-\x7E]/.test(F), 'plain text only');
  assert.match(F.trimEnd().split('\n').pop(), /^-- END OF RUN-ME-093$/);
  assert.ok(F.split('\n').every(l => l.length <= 230), 'no line longer than the longest line of the files the owner has pasted before');
  assert.equal((code.match(/;/g) || []).length, 1, 'one statement: a script is sent to the editor as ONE statement, and a cut of it must not leave half');
  assert.ok(/^with s as materialized \(/m.test(code) && /\nselect r\.what, /.test(code), 'a WITH and a select');
  const bare = code.replace(/'(?:[^']|'')*'/g, "''");              // the words of the SQL itself, not what a label says
  assert.ok(!/\b(insert|update|delete|truncate|alter|drop|create|grant|revoke|vacuum|analyze|lock|set|call|do|copy)\b/i.test(bare), 'not one word of the file writes, locks or changes a setting');
});

test('RUN-ME-093 says why, what it lists, what it prints, what it costs, and prints no phone number and no customer name', () => {
  assert.match(F, /"PMO called a manager and the portifolio talktime minutes raised!" -- the owner, 29 Nov 2026\./);
  assert.match(F, /Changes nothing, takes no lock\./);
  assert.match(F, /Nothing in the app leaves a STAFF number out of that/);
  assert.match(F, /the last 14 days/);
  assert.match(F, /WHAT IT PRINTS: the officer as the phone logged them, which list the number is on, the staff ID \(or the team, or the handset's id\), the staff's role and zone,\n-- the customer REF\. No phone number and no customer's name\. At most 100 rows, the most talk first\./);
  assert.match(F, /WHAT IT COSTS: one read of the last 14 days of call_logs \(portfolio calls only\) and of the staff registry\. Nothing is written, nothing is locked\./);
  // the columns it selects: none is a phone, a name or a contact column
  assert.ok(!/\br\.name\b|\bu\.name\b|\bl\.customer\b|\bl\.phone\b[^\n]*as (what|staff)|\bs\.num\b[^\n]*as who/.test(code), 'no name column and no number printed');
  assert.ok(/\bs\.num = c\.phone and length\(s\.num\) >= 7/.test(code), 'a number too short to be a phone number never matches (the registry holds "12345" and the like)');
  assert.ok(/l\.call_date >= current_date - 13/.test(code) && /where l\.portfolio and/.test(code), 'fourteen days, portfolio calls only');
  assert.ok(/limit 100/.test(code), 'at most a hundred rows');
});

test('the four lists a staff number can be on are the ones the file reads, each by its own name', () => {
  for (const w of ["'HR registry: phone'", "'HR registry: second phone'", "'Teams & Staff: ' || e.key", "'an officer''s own handset'", 'public.staff_registry r', 'public.teams t cross join lateral jsonb_each_text(to_jsonb(t)) e', "e.key ~ '_no$'", 'public.call_users u'])
    assert.ok(code.includes(w), 'the file reads: ' + w);
  assert.ok(code.includes("to_jsonb(t)->>'zone'"), 'the teams table is read through to_jsonb, so the file still runs on a book where the phone columns were never added');
  // the same normalisation the phone's sync stores a number by (pnorm, call-core.js): digits only, no leading 255, no leading zeros, the last nine
  assert.ok(code.includes("regexp_replace(case when x.d like '255%' then substr(x.d, 4) else x.d end, '^0+', '')") && /right\(regexp_replace\(case when x\.d like '255%'/.test(code), 'the SQL normalises as pnorm does');
  const core = read('api/_lib/call-core.js');
  assert.match(core, /export function pnorm\(v\) \{\n {2}let d = String\(v == null \? '' : v\)\.replace\(\/\\D\/g, ''\);\n {2}if \(d\.indexOf\('255'\) === 0\) d = d\.slice\(3\);\n {2}d = d\.replace\(\/\^0\+\/, ''\);\n {2}return d\.slice\(-9\);\n\}/, 'and that is still what pnorm does');
});

test('the kept check holds the file to a model and breaks it on purpose; the docs say what it is for and what was not done', () => {
  const check = read('tools/db-checks/portfolio-to-staff.mjs');
  assert.match(check, /db\/RUN-ME-093-portfolio-calls-to-staff-numbers-read-only\.sql/);
  assert.match(check, /const \{ pnorm \} = await import\('\.\.\/\.\.\/api\/_lib\/call-core\.js'\);/, 'the model\'s normaliser is the production one, imported');
  assert.match(check, /set role ro_check;/, 'run as a role that can only read');
  assert.match(check, /db\/migrations\/2026-08-09-team-contacts\.sql/, 'with the teams table\'s phone columns, and without them');
  const m = check.match(/const BREAKS = \[([\s\S]*?)\n\];/);
  assert.ok(m && (m[1].match(/^  \[/gm) || []).length >= 19, 'deliberate breaks of the file: ' + (m ? (m[1].match(/^  \[/gm) || []).length : 0));
  const h = read('docs/HANDOFF.md'), c = read('CHAT.md');
  const part = h.slice(h.indexOf('## Part 172 '));
  for (const w of ['RUN-ME-093', 'staff number', 'a NEW rule', 'read-only']) assert.ok(part.includes(w), 'Part 172 says: ' + w);
  assert.match(c, /RUN-ME-093/);
});
