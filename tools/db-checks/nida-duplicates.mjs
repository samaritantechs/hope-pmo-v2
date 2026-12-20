/* THE NIDA NUMBERS THAT STAND ON MORE THAN ONE STAFF CARD -- db/RUN-ME-122 (docs/HANDOFF.md Part 252, 21 Dec 2026).

     "Nida no may act alternative primary key when adding staff it happens am adding the same nida then prompt to merge staff details into
     existing staff card - NIDA no cant be on more than one user - but not compulsory field to fill as it is" -- the owner, 19 Dec 2026

   From 21 Dec HR staff data does not let a NIDA number be added or edited onto a second card (api/_lib/portal-core.js, advStaffSave). What the
   live book already holds is not touched by that rule, and a chat has no database, so this file is handed to the owner to run: it lists every
   NIDA number that is on more than one card, one row for each card, with the number shown as its last four digits and how many digits it has,
   never whole.

   It passes here only when:
     1. THE BOOK IS THE REAL ONE: the whole of db/schema.sql in a scratch database.
     2. ITS ANSWER IS THE ONE WORKED OUT BY HAND (a model written again in JavaScript, row by row) for a registry with: a number on three cards,
        one of them written with dashes and one of them Inactive; a number on two cards, one with a trailing blank; a number on one card only; a
        number of zeros only, an empty one, a null one and a word with no digit ("nil") on several cards (none of them a NIDA); two numbers that
        differ only in a leading zero (two numbers); cards with no role and no zone (printed as empty, never as the word null).
     3. NO WHOLE NUMBER IS PRINTED: the answer holds no run of eight digits, and no NIDA of the fixture.
     4. IT CHANGES NOTHING: staff_registry keeps the same checksum afterwards, and a write spliced into the file is refused by its own
        begin read only.
     5. A BOOK WITH NO SHARED NIDA answers the one line that says so, and a book of 5,000 staff answers as the model says in well under a second.
     6. EVERY ONE of the deliberate breaks below changes the answer.

       sudo -u postgres env PGHOST=/var/run/postgresql PGPORT=5432 PGUSER=postgres node tools/db-checks/nida-duplicates.mjs

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did what it says. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const FILE = rd('db/RUN-ME-122-nida-on-more-than-one-staff-read-only.sql');
const DB = 'hope_nida_dupes_check';
const SEP = '\x1f';
const NUL = '\x02NULL\x02';
const sh = (sql, db) => execFileSync('psql', ['-X', '-q', '-At', '-F', SEP, '-P', 'null=' + NUL, '-v', 'ON_ERROR_STOP=1', '-d', db, '-f', '-'],
  { input: sql, env: process.env, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['pipe', 'pipe', 'pipe'] });
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); };

// id, name, zone, role, status, reg_date, nida   (every value typed for this check: nobody's)
const ROWS = [
  ['N001/2026', 'ALPHA ONE', 'ZONE A', 'Field Officer - TEAM A', 'Active', '2026-01-05', '11112222333344445555'],
  ['N002/2026', 'ALPHA ONE AGAIN', 'ZONE A', 'Field Officer - TEAM A', 'Active', '2026-02-06', '1111-2222-3333-4444-5555'],
  ['N000/2025', 'ALPHA ONE LEFT', 'ZONE B', 'Field Officer - TEAM B', 'Inactive', '2025-11-07', '11112222333344445555'],
  ['N004/2026', 'BETA TWO', 'ZONE A', 'Manager - TEAM A', 'Active', '2026-03-08', '22223333444455556666'],
  ['N005/2026', 'BETA TWO AGAIN', 'ZONE A', 'Manager - TEAM A', 'Active', '2026-03-09', '22223333444455556666 '],
  ['N006/2026', 'GAMMA SOLO', 'ZONE A', 'Field Officer - TEAM A', 'Active', '2026-03-10', '33334444555566667777'],
  ['N007/2026', 'ZERO ONE', 'ZONE A', 'Field Officer - TEAM A', 'Active', '2026-03-11', '00000000000000000000'],
  ['N008/2026', 'ZERO TWO', 'ZONE A', 'Field Officer - TEAM A', 'Active', '2026-03-12', '0000000000'],
  ['N009/2026', 'NIL ONE', 'ZONE A', 'Field Officer - TEAM A', 'Active', '2026-03-13', 'nil'],
  ['N010/2026', 'NIL TWO', 'ZONE A', 'Field Officer - TEAM A', 'Active', '2026-03-14', 'nil'],
  ['N011/2026', 'EMPTY ONE', 'ZONE A', 'Field Officer - TEAM A', 'Active', '2026-03-15', ''],
  ['N012/2026', 'NULL ONE', 'ZONE A', 'Field Officer - TEAM A', 'Active', '2026-03-16', null],
  ['N013/2026', 'NULL TWO', 'ZONE A', 'Field Officer - TEAM A', 'Active', '2026-03-17', null],
  ['N014/2026', 'DELTA', null, null, 'Active', null, '44445555666677778888'],
  ['N015/2026', 'DELTA TWIN', null, null, 'Active', null, '44445555666677778888'],
  ['N016/2026', 'LEADING ZERO', 'ZONE A', 'Field Officer - TEAM A', 'Active', '2026-03-18', '00123'],
  ['N017/2026', 'LEADING ZERO TWO', 'ZONE A', 'Field Officer - TEAM A', 'Active', '2026-03-19', '123'],
];
const q = v => v === null ? 'null' : "'" + String(v).replace(/'/g, "''") + "'";
const insertSql = rows => 'insert into staff_registry (id, name, zone, role, status, reg_date, nida) values\n' +
  rows.map(r => ' (' + [r[0], r[1], r[2], r[3], r[4], r[5], r[6]].map(q).join(', ') + ')').join(',\n') + ';';
const SUMS = `select md5((select coalesce(string_agg(concat_ws('|', s.id, s.name, s.zone, s.role, s.status, s.reg_date::text, s.nida), '#' order by s.id), '') from staff_registry s));`;

/* THE MODEL: the digits a number holds; a number with no digit but zeros is no number; groups of two cards or more, numbered in the order of their digits; Active cards first inside a group. */
function model(rows) {
  const dig = v => String(v == null ? '' : v).replace(/[^0-9]/g, '');
  const cards = rows.map(r => ({ id: r[0], name: r[1], zone: r[2] || '', role: r[3] || '', status: r[4] || '', started: r[5] || '', d: dig(r[6]) })).filter(c => /[1-9]/.test(c.d));
  const by = new Map();
  for (const c of cards) { if (!by.has(c.d)) by.set(c.d, []); by.get(c.d).push(c); }
  const keys = [...by.keys()].filter(k => by.get(k).length > 1).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const involved = keys.reduce((n, k) => n + by.get(k).length, 0);
  if (!keys.length) return [['0', '0', '-', 'NO NIDA NUMBER IS ON MORE THAN ONE CARD', '', '', '', '', '', '']];
  const out = [];
  keys.forEach((k, i) => {
    const g = by.get(k).slice().sort((a, b) => ((a.status.toUpperCase() === 'ACTIVE' ? 0 : 1) - (b.status.toUpperCase() === 'ACTIVE' ? 0 : 1)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    for (const c of g) out.push([String(keys.length), String(involved), String(i + 1), 'ends ' + k.slice(-4) + ', ' + k.length + ' digits', c.id, c.name, c.zone, c.role, c.status, c.started]);
  });
  return out;
}
const run = (sql, db) => sh(sql, db).split('\n').filter(l => l.length).map(l => l.split(SEP));
const sameRows = (a, b) => JSON.stringify(a) === JSON.stringify(b);

sh(`drop database if exists ${DB};`, 'postgres');
sh(`create database ${DB};`, 'postgres');
sh(rd('db/schema.sql'), DB);
sh(insertSql(ROWS), DB);
const before = sh(SUMS, DB).trim();

check(/^\s*begin read only;/m.test(FILE) && /^\s*commit;\s*$/m.test(FILE), 'the file is one read only transaction, begin read only ... commit');
check(!/\binsert\s+into\b|\bupdate\s+\w|\bdelete\s+from\b/i.test(FILE.split('\n').map(l => l.replace(/--.*$/, '')).join('\n')), 'the file has no insert, update or delete of its own');

const want = model(ROWS);
const got = run(FILE, DB);
check(want.length === 7 && want[0][0] === '3' && want[0][1] === '7', 'the model reads the fixture as three shared numbers on seven cards (' + want.length + ' rows)');
check(sameRows(got, want), 'the answer equals the model, row by row and in order');
for (const r of got) check(r.length === 10, 'ten columns: ' + r[4]);
const text = got.map(r => r.join(' | ')).join('\n');
check(!/\d{8,}/.test(text), 'no run of eight digits is printed: no NIDA, whole or in a big part, is in the answer');
for (const r of ROWS) if (r[6] && /\d{8,}/.test(String(r[6]).replace(/\D/g, ''))) check(!text.includes(String(r[6]).replace(/\D/g, '')), 'the whole number of ' + r[0] + ' is not printed');
check(!text.includes(NUL) && !/\bnull\b/.test(text), 'a card with no role and no zone is printed with empty cells, never a null');
check(got.filter(r => r[2] === '1').map(r => r[4]).join() === 'N001/2026,N002/2026,N000/2025', 'group 1: the Active cards first, the Inactive one last, the dashes written number read as the same');
check(got.filter(r => r[2] === '2').map(r => r[4]).join() === 'N004/2026,N005/2026', 'group 2: a trailing blank does not make two numbers');
check(got.filter(r => r[2] === '3').map(r => r[4]).join() === 'N014/2026,N015/2026', 'group 3: a card with no zone and no role is still listed');
check(!text.includes('N006/2026'), 'a number on one card only is not listed');
for (const id of ['N007/2026', 'N008/2026', 'N009/2026', 'N010/2026', 'N011/2026', 'N012/2026', 'N013/2026']) check(!text.includes(id), id + ' (zeros only, a word, empty or null) is never a NIDA');
check(!text.includes('N016/2026') && !text.includes('N017/2026'), 'two numbers that differ only in a leading zero are two numbers, as the portal reads them');
check(sh(SUMS, DB).trim() === before, 'the registry is unchanged afterwards');

// A write spliced in before the commit is refused by the transaction itself
let refused = false;
try { sh(FILE.replace(/commit;/, "update staff_registry set name = name;\ncommit;"), DB); } catch (e) { refused = /read-only transaction/i.test(String(e.stderr || e.message)); }
check(refused, 'a write spliced into the file is refused: cannot execute UPDATE in a read-only transaction');
check(sh(SUMS, DB).trim() === before, 'and nothing changed');

// A book where no number is shared: the one line that says so
const lone = ROWS.filter(r => !['N002/2026', 'N000/2025', 'N005/2026', 'N015/2026'].includes(r[0]));
sh('delete from staff_registry;', DB);
sh(insertSql(lone), DB);
const none = run(FILE, DB);
check(sameRows(none, model(lone)) && none.length === 1 && none[0][3] === 'NO NIDA NUMBER IS ON MORE THAN ONE CARD', 'a book with no shared number answers the one line that says so');

// The size of the real book: five thousand staff, fifty numbers shared
const big = [];
for (let i = 0; i < 5000; i++) {
  const n = i < 100 ? String(10000000000000000000n + BigInt(Math.floor(i / 2)) * 7n) : String(20000000000000000000n + BigInt(i) * 13n);
  big.push(['B' + String(i).padStart(5, '0') + '/2026', 'STAFF ' + i, 'ZONE ' + (i % 7), i % 3 ? 'Field Officer - TEAM ' + (i % 40) : null, i % 11 ? 'Active' : 'Inactive', '2026-01-' + String(1 + (i % 28)).padStart(2, '0'), n]);
}
sh('delete from staff_registry;', DB);
sh(insertSql(big), DB);
const t0 = Date.now();
const gotBig = run(FILE, DB);
const ms = Date.now() - t0;
check(sameRows(gotBig, model(big)), 'five thousand staff: the answer equals the model (' + gotBig.length + ' rows, fifty numbers on two cards each)');
check(gotBig.length === 100 && gotBig[0][0] === '50' && gotBig[0][1] === '100', 'fifty numbers shared, a hundred cards');
check(ms < 3000, 'and it answers in ' + ms + ' ms');

/* THE DELIBERATE BREAKS. Each must change the answer (on the fixture of seven cards, or on the book with none shared). */
sh('delete from staff_registry;', DB);
sh(insertSql(ROWS), DB);
const BREAKS = [
  ['a number on one card only is listed too (holders >= 1)', s => s.replace('where k.holders > 1', 'where k.holders >= 1')],
  ['zeros, an empty number and a word with no digit are numbers (the non-zero test is dropped)', s => s.replace(" where c.d ~ '[1-9]'", '')],
  ['the dashes are not taken off, so one number written two ways is two numbers', s => s.replace("regexp_replace(coalesce(s.nida, ''), '[^0-9]', '', 'g')", "coalesce(s.nida, '')")],
  ['only letters are taken off, so a trailing blank makes two numbers', s => s.replace("'[^0-9]'", "'[^0-9 ]'")],
  ['more of the number is printed (the last eight digits)', s => s.replace('right(d.d, 4)', 'right(d.d, 8)')],
  ['the number of digits is not printed', s => s.replace(" || ', ' || length(d.d) || ' digits'", '')],
  ['the Inactive cards are not listed', s => s.replace("from public.staff_registry s)", "from public.staff_registry s where upper(coalesce(s.status, '')) <> 'INACTIVE')")],
  ['the Active-first order is dropped', s => s.replace('f.o1, f.o2, f.staff_id', 'f.o1, f.staff_id')],
  ['the groups are numbered with gaps (rank, not dense_rank)', s => s.replace('dense_rank()', 'rank()')],
  ['the holders are counted by name, not by number', s => s.replace('partition by c.d', 'partition by c.name')],
  ['the count of shared numbers counts cards', s => s.replace('count(distinct dup.grp)', 'count(dup.grp)')],
  ['the count of cards involved is dropped to the number of numbers', s => s.replace('count(*) as cards_involved', 'count(distinct dup.grp) as cards_involved')],
  ['a missing zone is printed as the word null', s => s.replace("coalesce(d.zone, '')", 'd.zone::text')],
  ['a missing role is printed as the word null', s => s.replace("coalesce(d.role, '')", 'd.role::text')],
  ['the whole NIDA is printed', s => s.replace("'ends ' || right(d.d, 4) || ', ' || length(d.d) || ' digits'", 'd.d')],
  ['the line for a book with nothing shared is dropped (checked on that book)', s => s.replace('where not exists (select 1 from dup)', 'where false'), 'none'],
  ['a write is added to the file (the transaction refuses it)', s => s.replace(/commit;/, "update staff_registry set name = name;\ncommit;")],
];
for (const [what, cut, on] of BREAKS) {
  const broken = cut(FILE);
  if (broken === FILE) { failed++; console.log('FAIL  break could not be built: ' + what); continue; }
  let caught = false;
  const book = on === 'none' ? lone : ROWS;
  if (on === 'none') { sh('delete from staff_registry;', DB); sh(insertSql(lone), DB); }
  try {
    const out = run(broken, DB);
    caught = !sameRows(out, model(book));
  } catch (e) { caught = true; }
  if (on === 'none') { sh('delete from staff_registry;', DB); sh(insertSql(ROWS), DB); }
  check(caught, 'break caught: ' + what);
}
check(sh(SUMS, DB).trim() === before, 'after every break the registry is as it was');

sh(`drop database if exists ${DB};`, 'postgres');
console.log(failed ? `\n${failed} FAILED` : '\nall checks passed');
process.exit(failed ? 1 : 0);
