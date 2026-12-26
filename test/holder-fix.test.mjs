// THE LEADERS' HISTORY BROUGHT IN LINE WITH A LIST BY MONTH (26 Dec 2026, handbook Part 328; tools/holder-fix/build_blocks.py).
//   "crosscheck with these right lists - so that we may update the manager and gmo monthly appearance names" -- the owner.
// The six blocks themselves are run on a real PostgreSQL by tools/db-checks/holder-fix.mjs, on a made-up company in which every rule has
// a team of its own (tools/holder-fix/made-up.mjs). Held here, in npm test, with no database: that the builder stays what the handbook
// says it is, that the blocks it writes can be pasted, that the list's fingerprint is the one the block's own SQL computes, that the
// builder refuses what it must, that the made-up company holds made-up names only, and that the records say what was and was not done.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { typedPasteProblems } from '../tools/paste-checks/lint.mjs';
import * as MADE from '../tools/holder-fix/made-up.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { holderIndex, teamKey } = await import('../api/_lib/holders.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const TOOL = path.join(ROOT, 'tools/holder-fix/build_blocks.py');
const B = read('tools/holder-fix/build_blocks.py');
const CODE = B.slice(B.indexOf('"""', B.indexOf('"""') + 3) + 3);                 // the builder without its header: what it writes into blocks
const NAMES = ['1-list', '2-plan', '3-count', '4-apply', '5-undo', '6-clean-up'];
const py = (...args) => spawnSync('python3', ['-I', TOOL, ...args], { encoding: 'utf8' });
const hasPython = spawnSync('python3', ['-I', '-c', 'import json, hashlib'], { encoding: 'utf8' }).status === 0;

test('the builder holds no name, writes outside the repository, and refuses a block the owner cannot paste', () => {
  assert.ok(!/[^\x09\x0A\x20-\x7E]/.test(B), 'the tool is plain ASCII');
  assert.match(B, /root = os\.path\.dirname\(os\.path\.dirname\(os\.path\.dirname\(os\.path\.abspath\(__file__\)\)\)\)\nassert not \(os\.path\.abspath\(out\) \+ os\.sep\)\.startswith\(root \+ os\.sep\), 'the blocks carry leaders\\' names: write them outside the repository'/);
  assert.match(B, /assert len\(text\) < 10000 and not any\(l\[:1\] in \(' ', '\\t'\) for l in lines\) and all\(ord\(c\) < 127 for c in text\) and lines\[-1\]\.startswith\('-- END OF '\), 'a block the owner cannot paste: ' \+ name/);
  assert.match(B, /if "'" in v or any\(ord\(c\) < 32 or ord\(c\) > 126 for c in v\) or v != ' '\.join\(v\.split\(\)\) or v != v\.upper\(\): raise SystemExit\('a name the blocks cannot carry: ' \+ repr\(v\)\)/,
    'a team or a name with a quote, a character that is not plain, a doubled blank or a small letter stops the builder: the blocks compare text exactly');
  assert.match(B, /if not \(1 <= r\[3\] <= r\[4\] <= 12\): raise SystemExit\('months out of range: ' \+ repr\(r\)\)/);
  assert.match(B, /^YEAR = 2026\nLAST = 11 /m, 'built for 2026 with December running: the header and handbook Part 328 say what a later list needs');
  assert.match(B, /HEAD = \["set local lock_timeout = '5s';", "set local statement_timeout = '60s';", "set local jit = off;"\]/, 'no block waits on a lock or runs long');
  // every name of the made-up company is a word the builder's own text does not hold: a name in the builder would be somebody's
  for (const w of ['MADEUP', 'KWANZA', 'HAMSINI', 'KENDA']) assert.ok(!B.includes(w), 'the builder holds no name, not even a made-up one: ' + w);
});

test('the list is private and whole: the API\'s roles are shut out of the helper schema, and a fingerprint that no sort order of a book can move', () => {
  assert.match(B, /"create schema if not exists hfix;",\n\s+"revoke all on schema hfix from anon, authenticated;",/, 'the schema is shut the moment it is made');
  assert.match(B, /rows = sorted\(runs, key=lambda r: \(r\[0\], r\[1\], r\[3\]\)\)\nfp_src = '\|'\.join\('~'\.join\(\[r\[0\], r\[1\], r\[2\], str\(r\[3\]\), str\(r\[4\]\), str\(int\(bool\(r\[5\]\)\)\)\]\) for r in rows\)\nFP = hashlib\.md5\(fp_src\.encode\(\)\)\.hexdigest\(\)/);
  assert.match(B, /FP_SQL = "md5\(string_agg\(concat_ws\('~', role, team, name, m1::text, m2::text, hold::text\), '\|' order by role collate \\"C\\", team collate \\"C\\", m1\)\)"/,
    'the block sorts by the plain byte order, as Python does: the live book\'s own locale sorts a hyphen and a blank otherwise');
  assert.match(B, /LIST_OK = "\(select count\(\*\) = %d and %s = '%s' from hfix\.list\)" % \(len\(rows\), FP_SQL, FP\)/, 'whole = every line, unchanged');
});

test('the plan: only the months of the list, never the running month, and a month changes only when the people differ', () => {
  assert.match(B, /"with mm as \(select m, make_date\(%d, m, 1\) as ms, %s as me from generate_series\(1, %d\) m\)," % \(YEAR, MONTH_END, LAST\),/, 'months 1 to LAST of YEAR and no other');
  assert.match(B, /from team_holders where role in \(select role from hfix\.list\)\),"/, 'only the roles the list names are read');
  assert.match(B, /where h\.role = w\.role and h\.tk = w\.tk and h\.from_date <= w\.me and h\.to_date >= w\.me order by h\.from_date, h\.source limit 1\) hh on true\),/,
    'who the history names at a month\'s end is asked as api/_lib/holders.js asks it: the earliest stretch that covers the day');
  assert.match(B, /case when d\.named and d\.hold = 1 then 'HELD' when d\.named and d\.xn = '' then case when d\.has and d\.hn = '' then 'KEEP' else 'CHANGE' end when d\.named then case when d\.has and d\.hn <> '' and %s then 'KEEP' when d\.has and d\.hn <> '' and \(d\.hn = d\.xn or string_to_array\(d\.hn, ' '\) <@ string_to_array\(d\.dn, ' '\)\) then 'RENAME' else 'CHANGE' end when d\.becomes is not null and d\.dn <> d\.hn then 'RENAME' else 'KEEP' end as kind/,
    'HELD, KEEP, RENAME (the same person written in full) and CHANGE: one line decides, and an unlisted month is never a CHANGE');
  assert.match(B, /def SAME\(a, b\): return "\(string_to_array\(%s, ' '\) <@ string_to_array\(%s, ' '\) or %s\)" % \(a, b, NEAR\(a, b\)\)/, 'the same person: every word is in the other name, or one word a letter apart');
  assert.match(B, /position\(' ' in %\(a\)s\) = 0 and length\(%\(a\)s\) > 3 and exists/, 'a letter apart is asked only of a one-word name of four letters or more');
  assert.match(B, /case when v\.n = 1 and not v\.twice then v\.f end as full_name/, 'a short name is written in full only when exactly one name of the sheet fits it and no other list name points there');
  assert.match(B, /case when v\.wide > 1 then coalesce\(\(select max\(m\) \+ 1 from generate_series\(1, %d\) m where not exists \(select 1 from hfix\.list r where r\.role = l\.role and r\.xn = l\.xn and r\.m1 <= m and r\.m2 > m\)\), 1\) else 1 end as m_from/,
    'a first name that fits more than one person today is written in full only as far back as its months run unbroken to the running month');
  assert.match(B, /left join al b on not c\.named and c\.has and b\.role = c\.role and b\.xn = c\.hn and c\.m >= b\.m_from\)"/, 'a month the list does not name: only a name that is exactly one of the list\'s proven names, of the same role');
  assert.match(B, /"seg as \(select 0 as k, date '0001-01-01' as s, date '%d-12-31' as e union all select m, make_date\(%d, m, 1\), %s from generate_series\(1, %d\) m union all select %d, date '%d-%02d-01', date '9999-12-31'\)," % \(YEAR - 1, YEAR, MONTH_END, LAST, LAST \+ 1, YEAR, LAST \+ 1\),/,
    'what a replaced row held outside the changed months is kept in pieces: the earlier years, each month, and the running month on');
  assert.match(B, /"z as \(select 1 as pr, x\.role, %s as tk, upper\(btrim\(t\.team\)\) as team from teams t cross join \(select distinct role from ch\) x union all select 2, role, tk, team from o where source = 'app' union all select 3, role, tk, team from o union all select 4, role, tk, team_list from hfix\.months where team_list is not null\),"/,
    'a new row carries the team as Teams & Staff spells it, else as the app\'s rows, else as the history, else as the list');
  assert.match(B, /"insert into hfix\.state \(k, v\) select 'planned', '%s' where %s and %s and not %s and not %s;" % \(FP, LIST_OK, SEEDED, TWICE, CLASH\),/, 'a plan is marked only for a whole list, a loaded old record and rows that cannot clash');
  assert.match(B, /SEEDED = "exists \(select 1 from settings where key = 'ANNUAL_HOLDERS_LOADED' and coalesce\(value, ''\) <> ''\)"/, 'were the old record not loaded yet, the portal\'s own one-time load would write over the fix');
});

test('APPLY and UNDO change the history only when everything they stand on still stands, and say so when they do not', () => {
  assert.match(B, /"with st as \(select %s and exists \(select 1 from hfix\.state where k = 'planned' and v = '%s'\) and %s and %s and %s and not %s and not %s and exists \(select 1 from hfix\.comes\) as ok\)," % \(LIST_OK, FP, SEEDED, STILL, TOUCHING, TWICE, CLASH\),/,
    'APPLY asks all of it again for itself: the list, whose plan it is, the old record, every row the plan read, and no clash');
  assert.match(B, /STILL = "\(select count\(\*\) from hfix\.goes o join team_holders h on h\.team = o\.team and h\.role = o\.role and h\.from_date = o\.from_date and h\.name = o\.name and h\.to_date = o\.to_date\) = \(select count\(\*\) from hfix\.goes\)"/, 'every row the plan read still stands exactly');
  assert.match(B, /TOUCHING = "\(select count\(\*\) from team_holders h where exists \(select 1 from hfix\.months c where c\.kind in \('CHANGE', 'RENAME'\) and c\.role = h\.role and c\.tk = %s and h\.from_date <= c\.me and h\.to_date >= c\.ms\)\) = \(select count\(\*\) from hfix\.goes\)"/, 'and no new row has come into a month that changes');
  assert.match(B, /select rn\.run, 'old', o\.team, o\.role, o\.name, o\.from_date, o\.to_date, o\.source, o\.stamped_at from hfix\.goes o cross join rn where \(select ok from st\)/, 'every row is copied, stamp and all, before it is replaced');
  assert.match(B, /then 'APPLIED' else 'NOTHING WAS CHANGED' end as result/);
  assert.match(B, /"st as \(select exists \(select 1 from hfix\.state s, rn where s\.k = 'applied' and s\.v = rn\.run::text\) and not exists \(select 1 from hfix\.state where k = 'undone'\) and \(select count\(\*\) from nw join team_holders h on h\.team = nw\.team and h\.role = nw\.role and h\.from_date = nw\.from_date and h\.name = nw\.name and h\.to_date = nw\.to_date\) = \(select count\(\*\) from nw\) as ok\),"/,
    'UNDO: only the last applied run, once, and only while every row it wrote still stands');
  assert.match(B, /coalesce\(od\.stamped_at, now\(\)\) from od where \(select ok from st\) on conflict \(team, role, from_date\) do update set name = excluded\.name, to_date = excluded\.to_date, source = excluded\.source, stamped_at = excluded\.stamped_at returning 1\),/, 'a row comes back with its own stamp');
  assert.match(B, /then 'UNDONE' else 'NOTHING WAS UNDONE' end as result/);
  assert.match(B, /cln = \["drop schema if exists hfix cascade;",/);
  // only team_holders is ever written outside the helper schema, and only by APPLY and UNDO
  assert.ok(CODE.startsWith('\nimport sys, json, hashlib, os\n'), 'the header was told from the code');
  const writes = [...CODE.matchAll(/\b(insert into|delete from|drop table if exists|create table if not exists|create table|drop schema if exists|create schema if not exists|revoke all on schema) +([A-Za-z_.%]+)/g)].map(m => m[2]);
  assert.ok(writes.length >= 20, 'the statements that write were found: ' + writes.length);
  for (const w of writes) assert.ok(/^hfix(\.|$)/.test(w) || w === 'team_holders' || w === '%s', 'a block writes to its own schema or to team_holders, never to ' + w);
  assert.equal((CODE.match(/drop table if exists %s;" % ', '\.join\(TABLES\)/g) || []).length, 1, 'the one statement whose table is filled in drops the plan\'s own tables');
  assert.match(CODE, /TABLES = \['hfix\.sheet', 'hfix\.december', 'hfix\.names', 'hfix\.months', 'hfix\.goes', 'hfix\.comes'\]/);
  assert.ok(!/\bupdate +(?!set\b)[a-z_.]+ +set\b/.test(CODE), 'no block holds a bare UPDATE of a table: a row changes only through the two upserts of team_holders and the marks of hfix.state');
  assert.equal((CODE.match(/(insert into|delete from) team_holders\b/g) || []).length, 4, 'team_holders is written in four statements: APPLY\'s delete and insert, UNDO\'s delete and insert');
  assert.ok(!/performance_records|access_codes|\bstaff\b|call_/.test(CODE), 'no block reads or writes last week\'s saved figures, an access code, the staff registry or anything of the call app');
});

test('the builder run on the made-up list: six blocks that can be pasted, the fingerprint the block itself computes, the same bytes twice', t => {
  if (!hasPython) return t.skip('python3 is not installed here');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'holder-fix-'));
  try {
    const runs = path.join(tmp, 'runs.json'), out = path.join(tmp, 'out'), out2 = path.join(tmp, 'out2');
    fs.writeFileSync(runs, JSON.stringify(MADE.RUNS));
    const r = py(runs, out);
    assert.equal(r.status, 0, r.stderr);
    const rows = [...MADE.RUNS].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : a[3] - b[3]));
    const fp = createHash('md5').update(rows.map(x => [x[0], x[1], x[2], x[3], x[4], x[5] ? 1 : 0].join('~')).join('|')).digest('hex');
    assert.match(r.stdout, new RegExp('fingerprint ' + fp + ' rows ' + MADE.RUNS.length), 'the fingerprint is the md5 of the lines in the plain order');
    const blocks = Object.fromEntries(NAMES.map(n => [n, fs.readFileSync(path.join(out, 'holders-' + n + '.sql'), 'utf8')]));
    assert.deepEqual(fs.readdirSync(out).sort(), NAMES.map(n => 'holders-' + n + '.sql'), 'six files and nothing else');
    for (const n of NAMES) {
      assert.deepEqual(typedPasteProblems(blocks[n]), [], n + ' can be pasted as typing');
      assert.match(blocks[n].trimEnd().split('\n').pop(), new RegExp('^-- END OF HOLDERS-' + n.slice(2).toUpperCase() + '$'), n + ' ends with its own END line');
    }
    // the list block carries every line once, and is the only block that carries a name
    const q = s => "'" + s + "'";
    for (const x of rows) assert.ok(blocks['1-list'].includes('(' + [q(x[0]), q(x[1]), q(x[2]), x[3], x[4], x[5] ? 1 : 0].join(',') + ')'), 'the list block holds ' + x.slice(0, 5).join(' '));
    assert.equal((blocks['1-list'].match(/^\('/gm) || []).length, rows.length);
    const names = [...new Set(MADE.RUNS.flatMap(x => [x[1], x[2]]).filter(Boolean))];
    for (const n of NAMES.slice(1)) for (const w of names) assert.ok(!new RegExp("'" + w + "'").test(blocks[n]), 'the ' + n + ' block holds no name and no team (' + w + '): only the list block does');
    for (const n of ['1-list', '2-plan', '3-count', '4-apply']) assert.ok(blocks[n].includes("'" + fp + "'"), n + ' is built for this list and no other');
    for (const n of ['5-undo', '6-clean-up']) assert.ok(!blocks[n].includes(fp), n + ' does not depend on the list');
    assert.ok(blocks['1-list'].indexOf('revoke all on schema hfix from anon, authenticated;') < blocks['1-list'].indexOf('create table hfix.list'), 'the schema is shut before the list is in it');
    assert.ok(!/team_holders/.test(blocks['1-list']) && !/(insert into|delete from|update) +team_holders/.test(blocks['2-plan'] + blocks['3-count']), 'LIST, PLAN and COUNT hold no statement that writes the history');
    assert.ok(!/\b(insert|delete|update|create|drop|alter|truncate)\b/i.test(blocks['3-count'].replace(/^set local [^\n]*\n/gm, '')), 'COUNT only reads');
    // the same list gives the same bytes, in any order of its lines
    fs.writeFileSync(runs, JSON.stringify([...MADE.RUNS].reverse()));
    assert.equal(py(runs, out2).status, 0);
    for (const n of NAMES) assert.equal(fs.readFileSync(path.join(out2, 'holders-' + n + '.sql'), 'utf8'), blocks[n], n + ' is the same for the same list in another order');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('the builder refuses: a folder inside the repository, a name the blocks cannot carry, months that are not months, no arguments', t => {
  if (!hasPython) return t.skip('python3 is not installed here');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'holder-fix-'));
  try {
    const runs = path.join(tmp, 'runs.json'), out = path.join(tmp, 'out');
    const tryList = list => { fs.writeFileSync(runs, JSON.stringify(list)); fs.rmSync(out, { recursive: true, force: true }); return py(runs, out); };
    const good = [['gmo', 'ALPHA', 'KWANZA', 1, 12, 0]];
    assert.equal(tryList(good).status, 0, 'a good list is taken');
    const inside = path.join(ROOT, 'tools', 'holder-fix', 'never-written-here');
    fs.writeFileSync(runs, JSON.stringify(good));
    const r = py(runs, inside);
    assert.notEqual(r.status, 0); assert.match(r.stderr, /write them outside the repository/);
    assert.ok(!fs.existsSync(inside), 'and nothing was written there');
    for (const [what, list, said] of [
      ['an apostrophe in a team', [['gmo', "ETA NG'OMBE", 'KENDA', 1, 12, 0]], /a name the blocks cannot carry/],
      ['a small letter in a name', [['gmo', 'ALPHA', 'Kwanza', 1, 12, 0]], /a name the blocks cannot carry/],
      ['a doubled blank', [['gmo', 'ALPHA', 'KWANZA  MADEUP', 1, 12, 0]], /a name the blocks cannot carry/],
      ['a blank at the end', [['gmo', 'ALPHA ', 'KWANZA', 1, 12, 0]], /a name the blocks cannot carry/],
      ['a letter that is not plain', [['gmo', 'ALPHA', 'KWANZ\u00c1', 1, 12, 0]], /a name the blocks cannot carry/],
      ['a month 13', [['gmo', 'ALPHA', 'KWANZA', 1, 13, 0]], /months out of range/],
      ['a month 0', [['gmo', 'ALPHA', 'KWANZA', 0, 3, 0]], /months out of range/],
      ['a run that ends before it begins', [['gmo', 'ALPHA', 'KWANZA', 5, 4, 0]], /months out of range/],
    ]) {
      const x = tryList(list);
      assert.notEqual(x.status, 0, what + ' is refused'); assert.match(x.stderr, said, what);
      assert.ok(!fs.existsSync(out), what + ': no block is written');
    }
    const none = spawnSync('python3', ['-I', TOOL], { encoding: 'utf8' });
    assert.notEqual(none.status, 0); assert.match(none.stderr, /python3 -I tools\/holder-fix\/build_blocks\.py <runs\.json> <a folder OUTSIDE the repository>/, 'run with nothing, it says how it is run');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

/* ---- the reader of the owner's workbook (tools/holder-fix/read_year_workbook.py) ---- */
const READER = path.join(ROOT, 'tools/holder-fix/read_year_workbook.py');
const R = read('tools/holder-fix/read_year_workbook.py');
const hasOpenpyxl = spawnSync('python3', ['-I', '-c', 'import openpyxl'], { encoding: 'utf8' }).status === 0;
/* A made-up workbook in the layout of the GMOs' workbook of 26 Dec, written FROM a list: a sheet a month (JULY spelt out), the company's
   title lines, the sheet's own title, a heading row, then for each leader an empty row, the leader's row in bold and a row for each
   team, and a GRAND TOTAL row. It writes one team in small letters in one month, one with a doubled blank, one team row in bold, and a
   leader under a surname in one month: what the reader says it copes with. mode twice = a team under two leaders in one month;
   mode nomonth = no sheet for December. */
const GEN = `
import sys, json, openpyxl
from openpyxl.styles import Font
runs, out, mode = json.load(open(sys.argv[1])), sys.argv[2], sys.argv[3]
SHEETS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JULY', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
LONG = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER']
wb = openpyxl.Workbook(); wb.remove(wb.active)
for m, title in enumerate(SHEETS, 1):
    if mode == 'nomonth' and m == 12: continue
    ws = wb.create_sheet(title)
    ws.cell(1, 4, 'HOPE MICROCREDIT (A MADE-UP WORKBOOK)'); ws.cell(2, 4, 'PERFORMANCE MONITORING')
    ws.cell(4, 4, 'GMO %s PERFORMANCE' % LONG[m - 1])
    for c, h in enumerate([LONG[m - 1], 'SALES', 'COLLECTION', 'RECOVERY', 'GENERAL'], 4): ws.cell(5, c, h)
    by = {}
    for role, team, name, m1, m2, hold in runs:
        if not (m1 <= m <= m2): continue
        if team == 'DELTA' and m == 5: name = 'KUSINI'
        by.setdefault(name, []).append(team)
    if mode == 'twice' and m == 3: by.setdefault('NANE', []).append('ALPHA')
    r = 6
    for name in sorted(by):
        r += 1
        ws.cell(r, 4, name or 'NO GMO').font = Font(bold=True)
        for k in range(5, 9): ws.cell(r, k, 0.5)
        for team in by[name]:
            r += 1
            c = ws.cell(r, 4, team.lower().title() if (team == 'THETA' and m == 2) else team.replace(' ', '  ') if (team == 'ZETA- ONE' and m == 6) else team)
            if team == 'ALPHA' and m == 8: c.font = Font(bold=True)
            for k in range(5, 9): ws.cell(r, k, 0.25)
        r += 1
    r += m % 2                                             # the total stands right under the last team in the even months, a row apart in the odd
    ws.cell(r, 4, 'GRAND TOTAL')
    for k in range(5, 9): ws.cell(r, k, 0.4)
wb.save(out)
`;

test('the reader of the workbook holds no name, keeps everything outside the repository, and never chooses', () => {
  assert.ok(!/[^\x09\x0A\x20-\x7E]/.test(R), 'plain ASCII');
  assert.match(R, /for p in argv:\n\s+assert not \(os\.path\.abspath\(p\) \+ os\.sep\)\.startswith\(root \+ os\.sep\), 'the workbook, the list and the readings carry leaders\\' names: keep them outside the repository'/);
  assert.match(R, /assert \(team, m\) not in at, 'a team named twice in one month: %s, month %d' % \(team, m\)/, 'a team under two leaders in one month stops it');
  assert.match(R, /assert not unused, 'a reading that fits no cell of this workbook: ' \+ ', '\.join\(unused\)/, 'a reading for another list is never passed over');
  assert.match(R, /assert not missing, 'no sheet for: ' \+ ', '\.join\(missing\)/);
  for (const w of ['MADEUP', 'KWANZA', 'HAMSINI', 'KENDA']) assert.ok(!R.includes(w), 'the reader holds no name, not even a made-up one: ' + w);
  assert.ok(!/print\([^\n]*\b(name|b\['name'\]|team)\b[^\n]*\)$/m.test(R.replace(/'[^'\n]*'/g, "''")), 'it prints counts and places, never a name or a team');
});

test('the reader run on a made-up workbook gives back the list the workbook was written from, with the two kinds of reading', t => {
  if (!hasPython || !hasOpenpyxl) return t.skip('python3 with openpyxl is not installed here');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'holder-read-'));
  try {
    const src = path.join(tmp, 'src.json'), book = path.join(tmp, 'book', 'year.xlsx'), runs = path.join(tmp, 'out', 'runs.json'), readings = path.join(tmp, 'readings.json');
    fs.mkdirSync(path.dirname(book));
    fs.writeFileSync(src, JSON.stringify(MADE.RUNS));
    const gen = mode => spawnSync('python3', ['-I', '-c', GEN, src, book, mode], { encoding: 'utf8' });
    const rd = (...a) => spawnSync('python3', ['-I', READER, ...a], { encoding: 'utf8' });
    assert.equal(gen('good').status, 0, gen('good').stderr);
    fs.writeFileSync(readings, JSON.stringify({ same: [['Kusini', 'TATU', 5, 5]], hold: [['KENDANI', 9, 9]] }));
    const r = rd(book, runs, readings);
    assert.equal(r.status, 0, r.stderr);
    const key = x => JSON.stringify(x), got = JSON.parse(fs.readFileSync(runs, 'utf8'));
    assert.deepEqual(got.map(key).sort(), MADE.RUNS.map(key).sort(), 'the list comes back whole: the gaps, the months with nobody, the surname read as its person, the held month, the two spellings of a team');
    assert.match(r.stdout, /^24 runs, 139 team-months, 12 teams, 11 names, 10 team-months with nobody, 1 held$/m);
    assert.match(r.stdout, /^leader rows not in bold: 0$/m);
    assert.match(r.stdout, /^blocks with a team row in bold: 1 \(sheet and leader: AUG \d+\)$/m, 'a team row in bold is counted and placed, for a person to look at');
    for (const w of ['KWANZA', 'MADEUP', 'ALPHA', 'KENDANI']) assert.ok(!r.stdout.includes(w), 'the reader prints no name and no team');
    // without the readings: the surname is somebody else for a month, and nothing is held
    const plain = rd(book, runs);
    assert.equal(plain.status, 0, plain.stderr);
    const bare = JSON.parse(fs.readFileSync(runs, 'utf8'));
    assert.ok(bare.some(x => x[1] === 'DELTA' && x[2] === 'KUSINI' && x[3] === 5 && x[4] === 5) && bare.filter(x => x[1] === 'DELTA').length === 3, 'unread, the surname splits the run in three');
    assert.ok(bare.every(x => x[5] === 0), 'and nothing is held unless a reading says so');
    // a reading holds for its own months and no others, and a held month is a run of its own even inside one name's year
    fs.writeFileSync(readings, JSON.stringify({ same: [['KUSINI', 'TATU', 5, 5]], hold: [['KENDANI', 9, 9], ['SITA', 3, 4]] }));
    assert.equal(rd(book, runs, readings).status, 0);
    assert.deepEqual(JSON.parse(fs.readFileSync(runs, 'utf8')).filter(x => x[1] === 'LAMBDA'), [['gmo', 'LAMBDA', 'SITA', 1, 2, 0], ['gmo', 'LAMBDA', 'SITA', 3, 4, 1], ['gmo', 'LAMBDA', 'SITA', 5, 12, 0]]);
    for (const [what, bad] of [['same', { same: [['KUSINI', 'TATU', 6, 12]] }], ['hold', { hold: [['KENDANI', 1, 8]] }]]) {
      fs.writeFileSync(readings, JSON.stringify(bad));
      const x = rd(book, runs, readings);
      assert.notEqual(x.status, 0, 'a ' + what + ' reading for months the name is not written in is refused');
      assert.ok(new RegExp('a reading that fits no cell of this workbook: ' + what + ' 1').test(x.stderr), what);
    }
    fs.writeFileSync(readings, JSON.stringify({ same: [['Kusini', 'TATU', 5, 5]], hold: [['KENDANI', 9, 9]] }));
    // the role is the caller's to say
    assert.equal(rd(book, runs, readings, '--role', 'manager').status, 0);
    assert.ok(JSON.parse(fs.readFileSync(runs, 'utf8')).every(x => x[0] === 'manager'));
    assert.notEqual(rd(book, runs, '--role', 'recovery').status, 0, 'a role that Teams & Staff has no leader column for in the blocks is refused');
    // what it refuses
    const said = (x, re, what) => { assert.notEqual(x.status, 0, what); assert.ok(re.test(x.stderr), what + ': ' + x.stderr.trim().split('\n').pop()); };
    fs.writeFileSync(readings, JSON.stringify({ hold: [['NOBODY OF THIS NAME', 1, 12]] }));
    said(rd(book, runs, readings), /a reading that fits no cell of this workbook: hold 1/, 'a reading that fits nothing');
    fs.writeFileSync(readings, JSON.stringify({ rename: [] }));
    said(rd(book, runs, readings), /readings\.json holds "same" and "hold" and nothing else/, 'a readings file of another shape');
    said(rd(book, path.join(ROOT, 'tools', 'holder-fix', 'never-written.json')), /keep them outside the repository/, 'a list inside the repository');
    assert.ok(!fs.existsSync(path.join(ROOT, 'tools', 'holder-fix', 'never-written.json')));
    assert.equal(gen('twice').status, 0);
    said(rd(book, runs), /a team named twice in one month: ALPHA, month 3/, 'a team under two leaders in one month');
    assert.equal(gen('nomonth').status, 0);
    said(rd(book, runs), /no sheet for: DEC/, 'a workbook with a month missing');
    const none = spawnSync('python3', ['-I', READER], { encoding: 'utf8' });
    assert.notEqual(none.status, 0); assert.ok(/read_year_workbook\.py <workbook\.xlsx> <runs\.json>/.test(none.stderr), 'run with nothing, it says how it is run');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('the made-up company: made-up names only, a team for every rule, and a hand count that adds up', () => {
  const src = read('tools/holder-fix/made-up.mjs');
  assert.ok(!/[^\x09\x0A\x20-\x7E]/.test(src), 'plain ASCII');
  // a name is number words and compass words, with MADEUP in the middle of every full one: never a person's
  const WORDS = new Set(['KWANZA', 'PILI', 'TATU', 'SITA', 'SITIN', 'SITINI', 'SABA', 'NANE', 'TISA', 'KENDA', 'KENDANI', 'HAMSIN', 'HAMSINI', 'BONDE', 'MADEUP', 'PWANI', 'ZIWA', 'MLIMA', 'KUSINI', 'KATI', 'JUU', 'KALE',
    'MENEJA', 'MREJESHAJI', 'A', 'B', 'C', 'HAPANA', 'ORODHANI']);
  const rows = MADE.historyRows();
  const all = [...MADE.SHEET.flatMap(t => [t[1], t[2]]), ...MADE.RUNS.map(r => r[2]), ...rows.map(r => r.name)].filter(Boolean);
  for (const n of all) {
    for (const w of n.split(' ')) assert.ok(WORDS.has(w), 'a word of a made-up name that is not on the list of made-up words: ' + w);
    if (n.split(' ').length >= 3) assert.ok(n.split(' ')[1] === 'MADEUP', 'a full name says it is made up: ' + n);
  }
  const GREEK = /^(ALPHA|BETA|GAMMA|DELTA|EPSILON|ZETA- ?ONE|ETA NG'?OMBE|THETA|IOTA|ETA-KAPPA|LAMBDA|MU|NU)$/;
  for (const t of [...MADE.SHEET.map(x => x[0]), ...MADE.RUNS.map(x => x[1]), ...rows.map(x => x.team)]) assert.match(t, GREEK, 'a made-up team: ' + t);
  // the hand count adds up to the team-months the list names in the months that are written
  const E = MADE.EXPECT, named = MADE.RUNS.reduce((s, r) => s + Math.max(0, Math.min(r[4], MADE.LAST) - r[3] + 1), 0);
  assert.equal(named, E.named); assert.equal(E.keep + E.change + E.full + E.held, E.named, 'already right + to change + in full + held back = every team-month the list names');
  assert.equal(E.total, `${E.named} team-months on the list: ${E.keep} already right, ${E.change} to change, ${E.full} the same person to write in full, ${E.held} held back. Off the list: ${E.offList} more to write in full`);
  assert.equal(E.lines, MADE.RUNS.length);
  // a team for every rule the header of the builder states
  const run = (team, name) => MADE.RUNS.filter(r => teamKey(r[1]) === teamKey(team) && (name === undefined || r[2] === name));
  assert.equal(MADE.RUNS.filter(r => r[5]).length, 1, 'one line is held');
  assert.ok(run('EPSILON', '').length && run('THETA', '').length && run('MU', '').length, 'the list names nobody in three places');
  assert.ok(MADE.SHEET.filter(t => t[1].startsWith('SABA ')).length === 2, 'a first name that fits two people of the sheet today');
  assert.ok(MADE.RUNS.some(r => r[1] === 'LAMBDA') && !MADE.SHEET.some(t => t[0] === 'LAMBDA'), 'a team of the list that the sheet does not have');
  assert.ok(MADE.SHEET.some(t => t[0] === 'NU') && !MADE.RUNS.some(r => r[1] === 'NU'), 'a team of the sheet that the list never names');
  assert.ok(MADE.SHEET.some(t => t[0] === "ETA NG'OMBE") && run("ETA NG'OMBE").every(r => r[1] === 'ETA NGOMBE'), 'a team the sheet and the list spell differently');
  assert.ok(run('IOTA').length === 2 && run('IOTA')[0][4] + 1 < run('IOTA')[1][3], 'months of a team that the list does not name');
  assert.ok(rows.some(r => r.role === 'gmo' && r.from_date < '2026-01-01' && r.to_date >= '2026-01-01' && r.to_date < MADE.OPEN), 'a row of the old record that crosses the year');
  assert.ok(rows.some(r => r.role === 'manager' && MADE.RUNS.some(x => x[2] === r.name)), 'a manager who carries a GMO\'s short name: a list of GMOs must leave the row');
  assert.ok(rows.filter(r => r.role !== 'gmo').length >= 6 && MADE.RUNS.every(r => r[0] === 'gmo'), 'rows of other roles that a list of GMOs must not touch');
  // the history before the fix reads, through the system's own reader, as the header of the made-up company says it does
  const ix = holderIndex(rows);
  assert.equal(ix.holderAt('ALPHA', 'gmo', '2026-03-31'), 'PILI'); assert.equal(ix.holderAt('DELTA', 'gmo', '2026-01-31'), 'TATU');
  assert.equal(ix.holderAt('EPSILON', 'gmo', '2026-10-31'), undefined); assert.equal(ix.holderAt('EPSILON', 'gmo', '2026-09-30'), '');
  assert.equal(ix.holderAt('DELTA', 'gmo', '2026-10-31'), 'TATU', 'where two stretches cover a day the earliest is read');
  assert.equal(ix.holderAt('ZETA ONE', 'gmo', '2026-11-30'), 'HAMSINI MADEUP KATI', 'a team is found by its letters and digits');
  // and after it, by hand: what EXPECT.after says is what the list says at each of those month ends that it names
  for (const [team, day, name] of E.after) {
    const m = Number(day.slice(5, 7)), r = day.startsWith('2026-') && day === MADE.end(m) && m <= MADE.LAST ? run(team).find(x => x[3] <= m && m <= x[4]) : null;
    if (!r || r[5] || name === undefined) continue;
    if (r[2] === '') assert.equal(name, '', team + ' ' + day + ': the list says nobody');
    else assert.ok(name.split(' ').includes(r[2]) || name.split(' ').some(w => w.startsWith(r[2]) && w.length === r[2].length + 1) || MADE.SHEET.some(t => t[1] === name && run(t[0], r[2]).some(x => x[4] === 12)),
      team + ' ' + day + ': ' + name + ' is the list\'s ' + r[2]);
  }
});

test('the kept check runs the six blocks on the real schema, asks the system\'s own reader, and breaks what must refuse', () => {
  const k = read('tools/db-checks/holder-fix.mjs');
  assert.ok(!/[^\x09\x0A\x20-\x7E]/.test(k), 'plain ASCII');
  assert.match(k, /const SCHEMA = rd\('db\/schema\.sql'\), HOLDERS = rd\('db\/RUN-ME-050-team-holders\.sql'\);/, 'the whole schema and the real migration of the leaders\' history');
  assert.match(k, /const \{ teamKey, holderIndex, looseSame, cleanName, wordsOf, OPEN \} = await mod\('\/api\/_lib\/holders\.js'\);/, 'the reader is the system\'s own, not a copy');
  assert.match(k, /execFileSync\('python3', \['-I', ROOT \+ '\/tools\/holder-fix\/build_blocks\.py', RUNS_FILE, OUT\]/, 'the blocks it runs are the builder\'s');
  assert.match(k, /if \(\(OUT \+ path\.sep\)\.startsWith\(ROOT \+ path\.sep\)\) throw new Error\('BLOCKS must be a folder outside the repository/);
  assert.match(k, /psqlArgs = \(db, one\) => \['-X', '-q', '-At', '-F', ' \| ', '-v', 'ON_ERROR_STOP=1', \.\.\.\(one \? \['-1'\] : \[\]\), '-d', db, '-f', '-'\]/, 'a paste is ONE transaction, as the SQL editor sends it');
  assert.match(k, /alter default privileges grant usage on schemas to anon, authenticated;/, 'privacy is checked on a book that hands new schemas and tables to the API\'s roles');
  for (const s of [
    'LIST, PLAN and COUNT changed nothing in the history',
    'COUNT: the totals counted by hand: ',
    'the system\\\'s own reader names the list\\\'s person at every month end the list names, and nothing else moved',
    'APPLY again: nothing was changed, and it says so',
    'a fresh PLAN after it finds nothing to change',
    'UNDO: the history is byte for byte what it was before, every row\\\'s stamp too',
    'UNDO again: nothing was undone, and it says so',
    'the fix applies again after an undo, as run 2, to the same history',
    'CLEAN-UP: the helper schema is gone and the history is as applied',
    'a block cut at any statement does its whole work or leaves the history alone',
    'APPLY with no list and no plan is an error that changes nothing',
    'a list with one line gone',
    'a list with one name altered',
    'the old record never loaded (no setting)',
    ' after a good plan: APPLY changes nothing',
    'the history moved after the plan (a running stretch was closed): APPLY changes nothing',
    'the history moved after the plan (a new row inside a month that changes): APPLY changes nothing',
    'the history moved after the apply: UNDO changes nothing',
    'two rows that would cover the same days: no plan, COUNT says CLASH, APPLY changes nothing',
    'the helper tables are private: the API\\\'s roles are refused at the schema',
    'the list is whole on a book that sorts its teams in another order than the plain one',
  ]) assert.ok(k.includes(s), 'the kept check holds: ' + s);
  assert.match(k, /a row of ANOTHER ROLE was touched/); assert.match(k, /a day outside the months of the list moved: /); assert.match(k, /a changed month is not whole: /); assert.match(k, /a HELD month moved: /);
  assert.match(k, /const REAL = !!process\.env\.RUNS;/, 'and it takes a real list on a book of the caller\'s own making');
  assert.match(k, /locale_provider icu icu_locale 'en-US-u-ka-shifted'/, 'the other sort order is one that really differs: blanks and hyphens ignored');
  assert.match(k, /process\.exitCode = failed \? 1 : 0;/, 'a check that fails says so to whoever ran it');
});

test('the handbook, CHAT.md and the ledger record the tool, what the owner ran, and the lesson of the undo', () => {
  const h = read('docs/HANDOFF.md'), c = read('CHAT.md'), l = read('docs/LEDGER.md');
  const has = (text, re, what) => assert.ok(re.test(text), what);                    // never assert.match on a whole record: a failure would print all of it
  has(h, /^## Part 328 -- /m, 'the handbook has Part 328');
  has(h, /tools\/holder-fix\/build_blocks\.py/, 'the handbook names the builder'); has(h, /tools\/db-checks\/holder-fix\.mjs/, 'the handbook names the kept check');
  has(c, /Part 328/, 'CHAT.md names Part 328'); has(c, /tools\/holder-fix\/build_blocks\.py/, 'CHAT.md names the builder');
  has(c, /An UNDO block is never among the blocks to run/i, 'section 7 holds the lesson: the owner runs every block that is pasted, in the order it is pasted');
  const row = l.split('\n').find(x => x.startsWith('| A194 |')) || '';
  has(row, /\| (PARTLY|DONE)\b/, 'the ledger says where the order stands');
  has(row, /manager/i, 'and what is still open for the managers');
});
