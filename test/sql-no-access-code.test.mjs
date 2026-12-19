// A QUERY FOR THE OWNER NEVER PRINTS AN ACCESS CODE (CLAUDE.md section 2: "a sign-in code never leaves the
// server"; CHAT.md section 7, 13 Dec 2026: a code is named by its name, its role and its teams).
//
// db/RUN-ME-115, written two days after that rule, selected `ac.code as access_code` for every GMO and said
// in its own header that it printed no code (handbook Part 241, addendum 1). Nothing looked. This file looks:
// every SQL file handed to the owner since the rule (RUN-ME-102 on) that reads the access codes table is
// read with its comments taken out, and fails if the code column is named in it at all -- the rule is
// "never", so there is no list of allowed places. A file that must JOIN on the code names the reason here
// first. The corrected RUN-ME-115 is also held to the shape a paste must have (tools/paste-checks/lint.mjs)
// and to what it promises to print.
//
// THE SHAPE CHECK CAN SAY NO FROM THE COMMAND LINE. Until 19 Dec 2026 tools/paste-checks/lint.mjs had no
// command line: `node tools/paste-checks/lint.mjs <file>` did nothing and exited 0, and "lint-clean" was
// written of files it had never read (the first form of the corrected RUN-ME-115 was indented, and one
// staff script had a bracket in a comment). The last test runs the file as a program.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { typedPasteProblems } from '../tools/paste-checks/lint.mjs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

const DB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../db');
const noComments = sql => sql.split('\n').map(l => { const i = l.indexOf('--'); return i < 0 ? l : l.slice(0, i); }).join('\n');
const numbered = fs.readdirSync(DB).map(f => ({ f, n: (/^RUN-ME-(\d{3})-/.exec(f) || [])[1] })).filter(x => x.n).map(x => ({ f: x.f, n: Number(x.n) }));
/** The code column of access_codes, however the table is called in the statement. */
const NAMES_CODE = /\b(?:access_codes|ac|c|a)\.code\b|\bselect\b[^;]*?(?:^|[\s,(])code\b[^;]*?\bfrom\s+(?:public\.)?access_codes\b/is;

test('no SQL file handed to the owner since 13 Dec names the access code column of the codes table', () => {
  const since = numbered.filter(x => x.n >= 102);
  assert.ok(since.length >= 14, 'the files since the rule were found: ' + since.length);
  let read = 0;
  for (const { f } of since) {
    const sql = noComments(fs.readFileSync(path.join(DB, f), 'utf8'));
    if (!/access_codes/i.test(sql)) continue;
    read++;
    assert.doesNotMatch(sql, NAMES_CODE, f + ' names the access code column: a query for the owner names a code by its name, role and teams');
  }
  assert.ok(read >= 2, 'at least RUN-ME-114 and RUN-ME-115 read the codes table: ' + read);
});

test('the test can see the fault: the first form of RUN-ME-115 and three other ways of printing a code are caught', () => {
  const caught = sql => NAMES_CODE.test(noComments(sql));
  assert.ok(caught('select\n  ac.code as access_code,\n  ac.name\nfrom access_codes ac;'), 'the first form of RUN-ME-115');
  assert.ok(caught('select code, name from public.access_codes;'));
  assert.ok(caught('select name, code from access_codes order by 1;'));
  assert.ok(caught('select access_codes.code from access_codes;'));
  assert.ok(!caught('select ac.name, ac.role, ac.teams from access_codes ac;'), 'a query that names no code passes');
  assert.ok(!caught('select count(*) from public.access_codes where staff_id is not null;'), 'so does a count');
  assert.ok(!caught('-- select ac.code from access_codes ac\nselect ac.name from access_codes ac;'), 'a comment is not a statement');
  assert.ok(!caught('select r.staff_code from imprest_requests r join access_codes ac on ac.name = r.staff_name;'), 'another table\'s column whose name ends in code is not the codes table\'s code');
});

test('RUN-ME-115 as corrected: no code, the holder named by name, role and teams, and the shape a paste must have', () => {
  const text = fs.readFileSync(path.join(DB, 'RUN-ME-115-gmo-staff-visibility-read-only.sql'), 'utf8');
  const sql = noComments(text);
  assert.doesNotMatch(sql, /\bcode\b/i, 'the word code is in no statement of the file');
  for (const col of ['ac.name as gmo_name', 'ac.role as gmo_role', 'ac.teams as gmo_teams', 'as role_has_advstaff_tab', 'sr.zone as staff_registry_zone', 'as finding']) assert.ok(sql.includes(col), 'prints ' + col);
  assert.doesNotMatch(sql, /\b(insert|update|delete|alter|drop|create|truncate|grant)\b/i, 'read-only');
  assert.deepEqual(typedPasteProblems(text), [], 'the shape a paste must have (flush-left, brackets and quotes closed on their line, no bracket or quote in a comment, an END line)');
  assert.match(text, /It prints NO access code/);
  assert.match(text, /Do not paste or forward the table the first form printed/);
  assert.match(text.trimEnd().split('\n').pop(), /^-- END OF gmo-staff-visibility$/);
});

test('the shape check has a command line that can say no: clean is 0, a problem is 1, no file or an unreadable one is 2, and importing it runs nothing', () => {
  const ROOT = path.resolve(DB, '..');
  const LINT = path.join(ROOT, 'tools/paste-checks/lint.mjs');
  const run = args => spawnSync(process.execPath, [LINT, ...args], { cwd: ROOT, encoding: 'utf8' });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'paste-lint-'));
  const bad = path.join(tmp, 'bad.sql'), good = path.join(tmp, 'good.sql'), indented = path.join(tmp, 'indented.sql'), inComment = path.join(tmp, 'comment.sql');
  fs.writeFileSync(good, 'select 1;\n-- END OF good\n');
  fs.writeFileSync(bad, 'select (\n1);\n-- END OF bad\n');
  fs.writeFileSync(indented, 'select\n  1;\n-- END OF indented\n');
  fs.writeFileSync(inComment, 'select 1;\n-- a note (with a bracket)\n-- END OF comment\n');
  try {
    const clean = run([path.join(DB, 'RUN-ME-115-gmo-staff-visibility-read-only.sql'), good]);
    assert.equal(clean.status, 0, 'two clean files: ' + clean.stdout + clean.stderr);
    assert.equal((clean.stdout.match(/: shape OK$/gm) || []).length, 2, 'one line a file, each says shape OK');
    const open = run([bad]);
    assert.equal(open.status, 1, 'a bracket left open across lines is exit 1');
    assert.match(open.stdout, /line 1: a bracket is left open at the end of the line/);
    const ind = run([indented]);
    assert.equal(ind.status, 1, 'an indented line is exit 1: this is what the first corrected RUN-ME-115 was');
    assert.match(ind.stdout, /line 2: does not start at the left edge/);
    const com = run([inComment]);
    assert.equal(com.status, 1, 'a bracket inside a comment is exit 1: this is what one staff script was');
    assert.match(com.stdout, /line 2: a bracket or a quote inside a comment/);
    const mixed = run([good, bad]);
    assert.equal(mixed.status, 1, 'one bad file among good ones is still exit 1');
    assert.match(mixed.stdout, /good\.sql: shape OK/);
    assert.equal(run([]).status, 2, 'no file named is exit 2, never a silent 0');
    assert.equal(run([path.join(tmp, 'not-there.sql')]).status, 2, 'a file that cannot be read is exit 2');
    const imported = spawnSync(process.execPath, ['--input-type=module', '-e', "const m = await import('./tools/paste-checks/lint.mjs'); if (typeof m.typedPasteProblems !== 'function') process.exit(3);", 'some-argument.sql'], { cwd: ROOT, encoding: 'utf8' });
    assert.equal(imported.status, 0, 'importing the module is not running it: ' + imported.stderr);
    assert.equal(imported.stdout, '', 'and it prints nothing when imported');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
