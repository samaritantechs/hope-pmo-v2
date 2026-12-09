#!/usr/bin/env node
/* THE STAFF-CHANGES TEMPLATE, IN BLOCKS THE OWNER CAN PASTE (docs/HANDOFF.md Part 208).

     "so provide sql to add staff as we always did" -- the owner, 11 Nov 2026

   db/TEMPLATE-staff-changes-from-gmo.sql is one statement of about 26,000 characters once its comments are taken out, and a filled copy
   is longer. Since 17 Nov 2026 every block the owner pastes into the SQL editor stays under 10,000 characters, flush-left, with an END
   line (a paste of 23,615 characters reached the editor cut at exactly 20,000: CHAT.md section 7). So the template is not pasted any
   more. It is STORED, as text, in a private table, in parts, and one small block runs it:

     ENGINE PARTS   the template's own statement, word for word (comments out, lines flush-left, runs of blanks outside quotes made one),
                    with three marks where a batch's rows and the "done by" word go. Pasted ONCE: they hold no name, and they stay in the
                    database until the template changes (the run block knows the engine's fingerprint and says when to paste it again).
     ROWS PART(S)   one batch: the rows of the two lists (`ask`, `more`) as text. THEY CARRY STAFF NAMES, ACCOUNTS AND NUMBERS: pasted in
                    the chat, never committed, and deleted from the database by the run block.
     RUN BLOCK      puts the rows into the engine and executes it. One row comes back for each person, exactly as the template answers.

   EVERY PART CARRIES THE FINGERPRINT OF ITS OWN LINES (md5 of its lines, blanks at their ends and empty lines aside, joined by a newline):
   pasted with one character changed, or cut, it keeps nothing and says so. The run block carries the fingerprint of the whole engine and
   of the whole batch and runs nothing unless both are whole. The answer is a temporary table of the run block's own session: nothing of
   it is left behind. ONE statement of the run block both runs and answers, so a paste cut anywhere cannot change the registry without
   showing what it did.

     node tools/staff-changes/build-blocks.mjs <rows.json> <output folder OUTSIDE the repository>
     node tools/staff-changes/build-blocks.mjs --engine-only <output folder>

   rows.json: { "batch": "2026-12-09a", "by": "GMO LISTS 9 DEC (SQL)",
                "ask":  [ { "n": 1, "grp": "...", "act": "OFF|MOVE|PLACE|NEW|ASK", "name": "...", "role_word": null, "team_text": null,
                            "zone_teams": ["TEAM"], "zone_else": null, "zone_like": null, "account": null, "phone": null, "bank": null,
                            "nida": null, "tin": null, "nssf": null, "why": null }, ... ],
                "more": [ { "n": 1, "phone2": null, "residence": null, "started": "2026-12-01", "birth": null,
                            "kin1": null, "kin1_phone": null, "kin2": null, "kin2_phone": null }, ... ] }
   It also writes monolith.sql: the engine with the rows written into it, as ONE statement, for the check that the roads give the same
   answer (tools/db-checks/staff-changes-parts.mjs). The output folder is never inside the repository. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '../..');
export const TEMPLATE = path.join(ROOT, 'db/TEMPLATE-staff-changes-from-gmo.sql');
export const MAX_BLOCK = 9600;            // characters of one pasted block, its END line included (the rule is "under 10,000")
export const ENGINE = 'staff-engine';     // the script's name in public.sql_parts
export const ANSWER = 'staff_answer_v1';  // the run block's temporary table: the template's ten answer columns
export const ASK_COLS = ['n', 'grp', 'act', 'name', 'role_word', 'team_text', 'zone_teams', 'zone_else', 'zone_like', 'account', 'phone', 'bank', 'nida', 'tin', 'nssf', 'why'];
const ASK_TYPES = ['integer', 'text', 'text', 'text', 'text', 'text', 'text[]', 'text', 'text[]', 'text', 'text', 'text', 'text', 'text', 'text', 'text'];
export const MORE_COLS = ['n', 'phone2', 'residence', 'started', 'birth', 'kin1', 'kin1_phone', 'kin2', 'kin2_phone'];
const MORE_TYPES = ['integer', 'text', 'text', 'date', 'date', 'text', 'text', 'text', 'text'];
const ACTS = ['OFF', 'MOVE', 'PLACE', 'NEW', 'ASK'];

class BuildError extends Error {}
const die = msg => { throw new BuildError(msg); };

/* Take every `-- ...` out, never one that stands inside a quoted string (a doubled quote stays inside its string). */
export function stripComments(s) {
  let out = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      out += c;
      if (c === "'") { if (s[i + 1] === "'") { out += "'"; i++; } else q = false; }
      continue;
    }
    if (c === "'") { q = true; out += c; continue; }
    if (c === '-' && s[i + 1] === '-') { while (i < s.length && s[i] !== '\n') i++; i--; continue; }
    out += c;
  }
  if (q) die('the template ends inside a quoted string');
  return out;
}

/* Runs of blanks OUTSIDE quoted strings become one blank (the template aligns some lines with several): a paste that lost or gained a
   blank inside a line would otherwise be refused for nothing, and a copy typed by hand has nothing to miscount. */
export function oneSpace(line) {
  let out = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      out += c;
      if (c === "'") { if (line[i + 1] === "'") { out += "'"; i++; } else q = false; }
    } else if (c === "'") { q = true; out += c; }
    else if (c === ' ' || c === '\t') { if (!out.endsWith(' ')) out += ' '; }
    else out += c;
  }
  if (q) die('a quoted string runs past the end of a line of the template: ' + line.slice(0, 60));
  return out;
}

/* The lines as they are stored and fingerprinted: blanks at their ends dropped, runs of blanks outside quotes made one, empty lines dropped. */
export const flush = text => text.split('\n').map(x => oneSpace(x.replace(/^[ \t\r]+|[ \t\r]+$/g, ''))).filter(Boolean);
export const fingerprint = lines => crypto.createHash('md5').update(lines.join('\n'), 'utf8').digest('hex');

const once = (text, old, neu) => {
  const n = text.split(old).length - 1;
  if (n !== 1) die('expected exactly one ' + JSON.stringify(old.slice(0, 60)) + ' in the template, found ' + n);
  return text.replace(old, () => neu);
};
const listRe = head => new RegExp('(' + head.replace(/[()]/g, '\\$&') + ' as \\(values\\n)([\\s\\S]*?)(\\n\\),[ \\t]*\\n)');

/* The template's statement with the three marks, as stored. The statement itself is edited nowhere else. */
export function engineLines(templateText = fs.readFileSync(TEMPLATE, 'utf8')) {
  const a = templateText.indexOf('with cfg as (');
  if (a < 0) die('the template has no "with cfg as ("');
  let body = stripComments(templateText.slice(a));
  body = once(body, "select 'GMO ZONE NAME (SQL)'::text as done_by", 'select @@DONE_BY@@::text as done_by');
  for (const [head, mark] of [['ask(' + ASK_COLS.join(', ') + ')', '@@ASK_ROWS@@'], ['more(' + MORE_COLS.join(', ') + ')', '@@MORE_ROWS@@']]) {
    const m = listRe(head).exec(body);
    if (!m) die('the list ' + head.slice(0, 12) + '... was not found in the template');
    const at = m.index + m[1].length;
    body = body.slice(0, at) + mark + body.slice(at + m[2].length);
  }
  body = once(body, '\nselect a.n as "#", a.grp as list, a.act as asked, a.nkey as name,', '\ninsert into ' + ANSWER + '\nselect a.n as "#", a.grp as list, a.act as asked, a.nkey as name,');
  body = body.replace(/\s+$/, '');
  if (!body.endsWith('order by a.n;')) die('the template no longer ends with "order by a.n;"');
  const lines = flush(body.slice(0, -1));
  for (const mark of ['@@ASK_ROWS@@', '@@MORE_ROWS@@']) if (lines.filter(l => l === mark).length !== 1) die('the mark ' + mark + ' is not on a line of its own');
  if (lines.join('\n').split('@@DONE_BY@@').length !== 2) die('the done-by mark is not there once');
  if (lines.some(l => l.includes('$part$') || l.includes('$run$'))) die('the template holds a dollar tag the blocks use');
  return lines;
}

/* One value as SQL. With a type, the cast is written (the first row of a VALUES list says each column's type). */
function lit(v, typ) {
  let s;
  if (Array.isArray(v)) s = v.length ? 'array[' + v.map(x => "'" + String(x).replace(/'/g, "''") + "'").join(', ') + ']' : 'null';
  else if (v === null || v === undefined || v === '') s = 'null';
  else if (typeof v === 'boolean') die('a true/false value has no place in a row');
  else if (typeof v === 'number') { if (!Number.isInteger(v)) die('a number in a row is a whole number'); s = String(v); }
  else {
    const x = String(v);
    if (/[\n\r]/.test(x)) die('a value holds a line break: ' + x.slice(0, 40));
    s = "'" + x.replace(/'/g, "''") + "'";
  }
  return typ && typ !== 'integer' ? s + '::' + typ : s;
}
function rowSql(r, cols, types, first) {
  const extra = Object.keys(r).filter(k => !cols.includes(k));
  if (extra.length) die('a row has a field the template does not know: ' + extra.sort().join(', '));
  return '(' + cols.map((c, i) => lit(r[c], first ? types[i] : null)).join(', ') + ')';
}
export function checkRows(spec) {
  const ask = spec.ask || [], more = spec.more || [];
  if (!ask.length) die('no rows');
  const seen = new Set();
  for (const r of ask) {
    if (!Number.isInteger(r.n) || r.n < 1) die('every row needs its number n (1 and up): ' + r.name);
    if (seen.has(r.n)) die('the number ' + r.n + ' is on two rows');
    seen.add(r.n);
    if (!ACTS.includes(r.act)) die('row ' + r.n + ': act must be one of ' + ACTS.join(', '));
    if (!String(r.name || '').trim()) die('row ' + r.n + ' has no name');
    for (const k of ['zone_teams', 'zone_like']) if (r[k] != null && !Array.isArray(r[k])) die('row ' + r.n + ': ' + k + ' is a list of names');
    if (r.act === 'ASK' && !r.why) die('row ' + r.n + ': an ASK says what is missing (why)');
  }
  for (const d of more) {
    if (!seen.has(d.n)) die('the details list has a number (' + d.n + ') that is on no row');
    for (const k of ['started', 'birth']) if (d[k] && !/^\d{4}-\d{2}-\d{2}$/.test(String(d[k]))) die('details of row ' + d.n + ': ' + k + ' is written YYYY-MM-DD');
  }
  return [[...ask].sort((a, b) => a.n - b.n), [...more].sort((a, b) => a.n - b.n)];
}
export function rowsText(ask, more) {
  const a = ask.map((r, i) => rowSql(r, ASK_COLS, ASK_TYPES, i === 0) + (i < ask.length - 1 ? ',' : ''));
  const list = more.length ? more : [{ n: 0 }];               // the template's own "nobody came with a form" row
  const m = list.map((d, i) => rowSql(d, MORE_COLS, MORE_TYPES, i === 0) + (i < list.length - 1 ? ',' : ''));
  return [a, m];
}

/* Whole lines into the fewest parts of at most `room` characters each, of about the same size (no part sits at the limit while the last
   one is nearly empty). */
export function split(lines, room) {
  const size = l => l.length + 1, total = lines.reduce((t, l) => t + size(l), 0), longest = Math.max(...lines.map(size));
  if (longest > room) die('one line is longer than a block can hold (' + (longest - 1) + ' characters)');
  for (let n = Math.max(1, Math.ceil(total / room)); ; n++) {
    const target = Math.min(room, Math.ceil(total / n) + longest), parts = [];
    let cur = [], used = 0;
    for (const l of lines) {
      if (cur.length && used + size(l) > target) { parts.push(cur); cur = []; used = 0; }
      cur.push(l); used += size(l);
    }
    if (cur.length) parts.push(cur);
    if (parts.length <= n) return parts;
  }
}

/* ONE PART: the store (private), the part's lines between dollar quotes, its own fingerprint, and an answer that says whether it was kept. */
export function partBlock(script, what, k, n, lines) {
  if (lines.some(l => l.includes('$part$'))) die('a line holds the dollar tag of the blocks');
  const W = what.toUpperCase();
  return `create table if not exists public.sql_parts (
script text not null, part integer not null, of_parts integer not null, body text not null,
staged_at timestamptz not null default now(), primary key (script, part));
alter table public.sql_parts enable row level security;
revoke all on public.sql_parts from anon, authenticated;
with b as materialized (select $part$
${lines.join('\n')}
$part$::text as t),
ln as materialized (select btrim(replace(x.l, chr(13), ''), ' ' || chr(9)) as l, x.n from b, regexp_split_to_table(b.t, E'\\n') with ordinality as x(l, n)),
tx as materialized (select coalesce(string_agg(l, E'\\n' order by n), '') as body from ln where l <> ''),
ok as materialized (select md5((select body from tx)) = '${fingerprint(lines)}' as ok),
ins as (insert into public.sql_parts (script, part, of_parts, body)
select '${script}', ${k}, ${n}, (select body from tx) where (select ok from ok)
on conflict (script, part) do update set of_parts = excluded.of_parts, body = excluded.body, staged_at = now() returning part),
c as (select (select count(*) from public.sql_parts s where s.script = '${script}' and s.of_parts = ${n} and s.part <> ${k}) + (select count(*) from ins) as c)
select case when not (select ok from ok) then '${W} PART ${k} OF ${n} DID NOT ARRIVE WHOLE: NOTHING WAS KEPT. Paste it again, all of it, in a NEW tab'
else '${what} part ${k} of ${n}: OK' end as part, (select c from c) as parts_in_now, ${n} as parts_there_should_be;
-- END OF ${W} PART ${k} OF ${n}`;
}

/* THE RUN BLOCK. Its last statement runs the engine AND answers: a paste cut before it changes nothing, and it cannot be cut in two. */
export function runBlock({ engineParts, engineFp, rowsScript, rowsParts, rowsFp, by, people }) {
  return `set local lock_timeout = '5s';
set local statement_timeout = '60s';
set local jit = off;
create temp table if not exists ${ANSWER} ("#" integer, list text, asked text, name text, done text, staff_id text, name_in_registry text, zone text, role text, note text);
create or replace function pg_temp.staff_run_v1() returns setof ${ANSWER} language plpgsql as $run$
declare
v_engine text; v_rows text; v_n integer; v_cut integer;
begin
truncate ${ANSWER};
if to_regclass('public.sql_parts') is null then
insert into ${ANSWER} (done) values ('NOTHING WAS RUN: no part is in yet. Paste the engine parts and the rows part first, each in a NEW tab');
return query select * from ${ANSWER}; return;
end if;
select string_agg(body, E'\\n' order by part), count(*) into v_engine, v_n from public.sql_parts where script = '${ENGINE}' and of_parts = ${engineParts};
if v_n is distinct from ${engineParts} or md5(coalesce(v_engine, '')) <> '${engineFp}' then
insert into ${ANSWER} (done) values ('NOTHING WAS RUN: THE ENGINE IS NOT WHOLE (' || v_n || ' of ${engineParts} parts are in, or a part is of another version). Paste engine parts 1 to ${engineParts}, each in a NEW tab, then this block again');
return query select * from ${ANSWER}; return;
end if;
select string_agg(body, E'\\n' order by part), count(*) into v_rows, v_n from public.sql_parts where script = '${rowsScript}' and of_parts = ${rowsParts};
if v_n is distinct from ${rowsParts} or md5(coalesce(v_rows, '')) <> '${rowsFp}' then
insert into ${ANSWER} (done) values ('NOTHING WAS RUN: THE ROWS ARE NOT WHOLE (' || v_n || ' of ${rowsParts} rows parts are in; a run deletes them). Paste the rows part(s) again, each in a NEW tab, then this block again');
return query select * from ${ANSWER}; return;
end if;
v_cut := position(E'\\n@@MORE@@\\n' in v_rows);
if v_cut = 0 then
insert into ${ANSWER} (done) values ('NOTHING WAS RUN: the rows have no details mark. Ask for the blocks again');
return query select * from ${ANSWER}; return;
end if;
execute replace(replace(replace(v_engine, '@@ASK_ROWS@@', left(v_rows, v_cut - 1)), '@@MORE_ROWS@@', substr(v_rows, v_cut + 10)), '@@DONE_BY@@', quote_literal('${by}'));
delete from public.sql_parts where script like 'staff-rows-%';
return query select * from ${ANSWER} order by "#";
end
$run$;
select * from pg_temp.staff_run_v1() order by "#";
-- END OF THE RUN BLOCK (${people} people)`;
}

const partRoom = () => MAX_BLOCK - partBlock(ENGINE, 'engine', 9, 9, ['']).length - 40;

/* Everything for one batch (or, with no spec, the engine alone): [{ name, text }] and a report with no name in it. */
export function build(spec, templateText) {
  const eng = engineLines(templateText), room = partRoom(), eparts = split(eng, room), files = [];
  const report = ['engine: ' + eng.length + ' lines, ' + eng.join('\n').length + ' characters, fingerprint ' + fingerprint(eng) + ', ' + eparts.length + ' parts'];
  eparts.forEach((p, i) => files.push({ name: 'engine-part-' + (i + 1) + '-of-' + eparts.length + '.sql', text: partBlock(ENGINE, 'engine', i + 1, eparts.length, p) }));
  if (spec) {
    const batch = String(spec.batch || '').trim(), by = String(spec.by || '').trim();
    if (!/^[a-z0-9-]{4,24}$/.test(batch)) die('"batch" is a short tag of small letters, digits and dashes (2026-12-09a)');
    if (!by || by.includes("'")) die('"by" is the word written beside every row this touches, with no quote in it');
    const [ask, more] = checkRows(spec), [a, m] = rowsText(ask, more), rows = [...a, '@@MORE@@', ...m];
    const script = 'staff-rows-' + batch, rparts = split(rows, room);
    rparts.forEach((p, i) => files.push({ name: 'rows-part-' + (i + 1) + '-of-' + rparts.length + '.sql', text: partBlock(script, 'rows', i + 1, rparts.length, p) }));
    files.push({ name: 'run.sql', text: runBlock({ engineParts: eparts.length, engineFp: fingerprint(eng), rowsScript: script, rowsParts: rparts.length, rowsFp: fingerprint(rows), by, people: ask.length }) });
    // the engine with the rows written into it, as ONE statement: the old road, for the check
    const mono = eng.join('\n').replace('@@ASK_ROWS@@', () => a.join('\n')).replace('@@MORE_ROWS@@', () => m.join('\n')).replace('@@DONE_BY@@', () => "'" + by + "'")
      .replace('\ninsert into ' + ANSWER + '\nselect a.n as "#"', () => '\nselect a.n as "#"');
    files.push({ name: 'monolith.sql', text: "set local lock_timeout = '5s';\nset local statement_timeout = '60s';\nset local jit = off;\n" + mono + ';', check: false });
    report.push('rows: ' + ask.length + ' people, ' + more.length + ' with details, ' + rows.join('\n').length + ' characters, fingerprint ' + fingerprint(rows) + ', ' + rparts.length + ' part(s), batch ' + batch);
  }
  for (const f of files) {
    if (f.check === false) continue;
    const size = f.text.length + 1;
    if (size >= 10000) die(f.name + ' is ' + size + ' characters: over the limit');
    if (f.text.split('\n').some(l => /^[ \t]/.test(l))) die(f.name + ' has a line that does not start at the left edge');
    report.push(f.name.padEnd(26) + ' ' + String(size).padStart(5) + ' characters');
  }
  return { files, report, engineFingerprint: fingerprint(eng), engineParts: eparts.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2), engineOnly = args.includes('--engine-only'), rest = args.filter(a => a !== '--engine-only');
    if (rest.length !== (engineOnly ? 1 : 2)) die('usage: node tools/staff-changes/build-blocks.mjs <rows.json> <output folder outside the repository>   |   --engine-only <output folder>');
    const out = path.resolve(rest[rest.length - 1]);
    if (out === ROOT || out.startsWith(ROOT + path.sep)) die('the output folder is inside the repository: the blocks carry staff names and are never committed');
    const built = build(engineOnly ? null : JSON.parse(fs.readFileSync(rest[0], 'utf8')));
    fs.mkdirSync(out, { recursive: true });
    for (const f of built.files) fs.writeFileSync(path.join(out, f.name), f.text + '\n');
    fs.writeFileSync(path.join(out, 'report.txt'), built.report.join('\n') + '\n');
    console.log(built.report.join('\n'));
  } catch (e) {
    if (!(e instanceof BuildError)) throw e;
    console.error('build-blocks: ' + e.message); process.exit(2);
  }
}
