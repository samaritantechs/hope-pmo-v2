/* A STAFF ID ON THE SIGN-INS OF ONE NAME ONLY -- db/RUN-ME-121 (docs/HANDOFF.md Part 242, addendum 2).

     "the right names are from hr staff data"                                   -- the owner, 13 Dec 2026

   On 20 Dec db/RUN-ME-120 (read-only) showed two staff IDs that each sat on TWO sign-ins of DIFFERENT names: a manager's staff ID
   was also on another person's manager sign-in, in both cases. RUN-ME-121 takes a staff ID off the sign-ins whose name does not fit
   the name HR holds for it, when exactly ONE name fits and the record is Active. It decides whose a staff ID is, so it is held here
   to the one thing such a file must never do: choose when it cannot tell.

   It passes here only when:
     1. THE BOOK IS THE REAL ONE: the whole of db/schema.sql in a scratch database, and the file is run as ONE transaction, the way
        the SQL editor runs a script.
     2. EVERY ROW IT PRINTS, AND EVERY CELL IT LEAVES, IS THE ONE WORKED OUT BY HAND for nineteen made-up cases (the list is SC
        below: each says what it is for), and a book with nothing doubled prints the one line that says so.
     3. IT PRINTS NO ACCESS CODE: every code of the book is a marker word, and no marker is in what it prints or in the log.
     4. IT TOUCHES NOTHING ELSE: no name, no role and no team of any sign-in, and no HR record, is different afterwards.
     5. A SECOND RUN CHANGES NOTHING and writes no log row (the rows it cannot decide read LOOK again).
     6. THE UNDO AT ITS FOOT puts every staff ID back.
     7. EVERY ONE of the deliberate breaks below changes what it prints or what it leaves.

       sudo -u postgres env PGHOST=/var/run/postgresql PGPORT=5432 PGUSER=postgres node tools/db-checks/staff-id-once.mjs

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did what it says.
   Every name, staff ID and code below is made up for this check. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const FILE = rd('db/RUN-ME-121-staff-id-on-sign-ins-of-one-name-only.sql');
const DB = 'hope_staff_id_once_check';
const SEP = '\x1f';
const sh = (sql, db, one) => execFileSync('psql', ['-X', '-q', '-At', '-F', SEP, '-v', 'ON_ERROR_STOP=1', ...(one ? ['--single-transaction'] : []), '-d', db, '-f', '-'],
  { input: sql, env: process.env, encoding: 'utf8', maxBuffer: 1 << 24, stdio: ['pipe', 'pipe', 'pipe'] });
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); };
const q = v => v == null ? 'null' : "'" + String(v).replace(/'/g, "''") + "'";

const KEPT = 'KEPT: its name shares a word with the registry name';
const CLEARED = 'CLEARED: its name shares no word with the registry name';
const L_NOREG = 'LOOK: nothing changed, the staff ID is not in the registry';
const L_INACT = 'LOOK: nothing changed, the record is Inactive';
const L_NONE = 'LOOK: nothing changed, no sign-in name shares a word with the registry name';
const L_MANY = 'LOOK: nothing changed, more than one name shares a word with the registry name';
const NOTHING = 'NO STAFF ID IS ON SIGN-INS OF TWO DIFFERENT NAMES: nothing to do';

/* THE BOOK. `hr` are HR records [id, name, status]; `ins` are the sign-ins [name, role, staff ID typed on it]; `want` is what the file
   must print for the case, one [name_in_registry, sign_in, what] for each sign-in it names (the file prints them in C order of the
   staff ID and then of the sign-in, so the list is sorted here the same way); `after` is the staff ID each sign-in must carry afterwards,
   in the order of `ins` (null = none). */
const SC = [
  { w: 1, what: 'two names, one fits the registry: a second sign-in carries the manager staff ID',
    hr: [['AA/0101/2026', 'BARIKI JOSIA NTEBE', 'Active']],
    ins: [['BARIKI JOSIA NTEBE', 'MANAGER', 'AA/0101/2026'], ['VUMILIA ASELA PONDA', 'MANAGER', 'AA/0101/2026']],
    want: [['BARIKI JOSIA NTEBE', 'BARIKI JOSIA NTEBE / MANAGER', KEPT], ['BARIKI JOSIA NTEBE', 'VUMILIA ASELA PONDA / MANAGER', CLEARED]],
    after: ['AA/0101/2026', null], log: [['VUMILIA ASELA PONDA', 'MANAGER', 'AA/0101/2026', 'BARIKI JOSIA NTEBE']] },
  { w: 2, what: 'the sign-in that fits carries a first name only',
    hr: [['AA/0102/2026', 'TUNGAI NDIMBO MWENDA', 'Active']],
    ins: [['TUNGAI', 'MANAGER', 'AA/0102/2026'], ['ZAIDI CHOMBO', 'MANAGER', 'AA/0102/2026']],
    want: [['TUNGAI NDIMBO MWENDA', 'TUNGAI / MANAGER', KEPT], ['TUNGAI NDIMBO MWENDA', 'ZAIDI CHOMBO / MANAGER', CLEARED]],
    after: ['AA/0102/2026', null], log: [['ZAIDI CHOMBO', 'MANAGER', 'AA/0102/2026', 'TUNGAI']] },
  { w: 3, what: 'three sign-ins, one fits: the other two are cleared',
    hr: [['AA/0103/2026', 'ZAWADI MOSI KUNDI', 'Active']],
    ins: [['ZAWADI MOSI', 'GMO', 'AA/0103/2026'], ['TUMAINI ROBERT', 'MANAGER', 'AA/0103/2026'], ['DIANA PETRO', 'OPM', 'AA/0103/2026']],
    want: [['ZAWADI MOSI KUNDI', 'ZAWADI MOSI / GMO', KEPT], ['ZAWADI MOSI KUNDI', 'TUMAINI ROBERT / MANAGER', CLEARED], ['ZAWADI MOSI KUNDI', 'DIANA PETRO / OPM', CLEARED]],
    after: ['AA/0103/2026', null, null], log: [['TUMAINI ROBERT', 'MANAGER', 'AA/0103/2026', 'ZAWADI MOSI'], ['DIANA PETRO', 'OPM', 'AA/0103/2026', 'ZAWADI MOSI']] },
  { w: 4, what: 'two different names both share a word with the record (a namesake): nothing is chosen, nothing is changed',
    hr: [['AA/0104/2026', 'JOSEPH LAZARO MOSHI', 'Active']],
    ins: [['JOSEPH', 'MANAGER', 'AA/0104/2026'], ['JOSEPH KASSIM', 'MANAGER', 'AA/0104/2026'], ['ZUWENA TAIRO', 'MANAGER', 'AA/0104/2026']],
    want: [['JOSEPH LAZARO MOSHI', 'JOSEPH / MANAGER', L_MANY], ['JOSEPH LAZARO MOSHI', 'JOSEPH KASSIM / MANAGER', L_MANY], ['JOSEPH LAZARO MOSHI', 'ZUWENA TAIRO / MANAGER', L_MANY]],
    after: ['AA/0104/2026', 'AA/0104/2026', 'AA/0104/2026'] },
  { w: 5, what: 'no sign-in name shares a word with the record: nothing is changed',
    hr: [['AA/0105/2026', 'ELIYA SANGA MAKUNDI', 'Active']],
    ins: [['PIUS MBWANA', 'MANAGER', 'AA/0105/2026'], ['REHEMA ISAYA', 'MANAGER', 'AA/0105/2026']],
    want: [['ELIYA SANGA MAKUNDI', 'PIUS MBWANA / MANAGER', L_NONE], ['ELIYA SANGA MAKUNDI', 'REHEMA ISAYA / MANAGER', L_NONE]],
    after: ['AA/0105/2026', 'AA/0105/2026'] },
  { w: 6, what: 'the staff ID is not in the registry: nothing is changed',
    hr: [],
    ins: [['SIMON PAULO', 'MANAGER', 'AA/0106/2026'], ['BAKARI NASSORO', 'MANAGER', 'AA/0106/2026']],
    want: [['not in the registry', 'SIMON PAULO / MANAGER', L_NOREG], ['not in the registry', 'BAKARI NASSORO / MANAGER', L_NOREG]],
    after: ['AA/0106/2026', 'AA/0106/2026'] },
  { w: 7, what: 'the record is Inactive: nothing is changed',
    hr: [['AA/0107/2026', 'AMINA SAID BAKARI', 'Inactive']],
    ins: [['AMINA SAID', 'MANAGER', 'AA/0107/2026'], ['ZUBERI HOZA', 'MANAGER', 'AA/0107/2026']],
    want: [['AMINA SAID BAKARI', 'AMINA SAID / MANAGER', L_INACT], ['AMINA SAID BAKARI', 'ZUBERI HOZA / MANAGER', L_INACT]],
    after: ['AA/0107/2026', 'AA/0107/2026'] },
  { w: 8, what: 'one person with two codes of one name: not two names, not doubled, untouched',
    hr: [['AA/0108/2026', 'LUCAS MWITA MARWA', 'Active']],
    ins: [['LUCAS MWITA MARWA', 'MANAGER', 'AA/0108/2026'], ['LUCAS MWITA MARWA', 'LEGAL', 'AA/0108/2026']],
    want: [], after: ['AA/0108/2026', 'AA/0108/2026'] },
  { w: 9, what: 'a lost phone sign-in carries the staff ID beside the right one: it is not counted, nothing is changed',
    hr: [['AA/0109/2026', 'NEEMA ISAKA LUGOLA', 'Active']],
    ins: [['NEEMA ISAKA LUGOLA', 'MANAGER', 'AA/0109/2026'], ['RAJABU OMARI', 'SIMU IMEPOTEA', 'AA/0109/2026']],
    want: [], after: ['AA/0109/2026', 'AA/0109/2026'] },
  { w: 10, what: 'a sign-in with no name carries the staff ID beside the right one: it is not counted, nothing is changed',
    hr: [['AA/0110/2026', 'BENARD WILSON KAGOMA', 'Active']],
    ins: [['BENARD WILSON KAGOMA', 'MANAGER', 'AA/0110/2026'], ['   ', 'MANAGER', 'AA/0110/2026']],
    want: [], after: ['AA/0110/2026', 'AA/0110/2026'] },
  { w: 11, what: 'the staff ID typed with blanks and small letters on one sign-in is the same staff ID',
    hr: [['AA/0111/2026', 'ISACK NYAMHANGA CHACHA', 'Active']],
    ins: [['ISACK NYAMHANGA', 'MANAGER', ' aa/0111/2026 '], ['MWITA GHATI', 'MANAGER', 'AA/0111/2026']],
    want: [['ISACK NYAMHANGA CHACHA', 'ISACK NYAMHANGA / MANAGER', KEPT], ['ISACK NYAMHANGA CHACHA', 'MWITA GHATI / MANAGER', CLEARED]],
    after: [' aa/0111/2026 ', null], log: [['MWITA GHATI', 'MANAGER', 'AA/0111/2026', 'ISACK NYAMHANGA']] },
  { w: 12, what: 'only a word of two letters is shared: not a fit, nothing is changed',
    hr: [['AA/0112/2026', 'MO KAMBA SULLE', 'Active']],
    ins: [['MO RAMADHANI', 'MANAGER', 'AA/0112/2026'], ['ADOLF TARIMO', 'MANAGER', 'AA/0112/2026']],
    want: [['MO KAMBA SULLE', 'ADOLF TARIMO / MANAGER', L_NONE], ['MO KAMBA SULLE', 'MO RAMADHANI / MANAGER', L_NONE]],
    after: ['AA/0112/2026', 'AA/0112/2026'] },
  { w: 13, what: 'a longer word does not fit by its beginning: SAIDIA is not SAIDI',
    hr: [['AA/0113/2026', 'SAIDI HAMISI KANJU', 'Active']],
    ins: [['SAIDI', 'MANAGER', 'AA/0113/2026'], ['SAIDIA OMARI', 'MANAGER', 'AA/0113/2026']],
    want: [['SAIDI HAMISI KANJU', 'SAIDI / MANAGER', KEPT], ['SAIDI HAMISI KANJU', 'SAIDIA OMARI / MANAGER', CLEARED]],
    after: ['AA/0113/2026', null], log: [['SAIDIA OMARI', 'MANAGER', 'AA/0113/2026', 'SAIDI']] },
  { w: 14, what: 'a staff ID on one sign-in only is never doubled',
    hr: [['AA/0114/2026', 'GRACE PETER MKUDE', 'Active']],
    ins: [['GRACE PETER', 'MANAGER', 'AA/0114/2026']],
    want: [], after: ['AA/0114/2026'] },
  { w: 15, what: 'names typed in small letters and with runs of blanks are read by their letters',
    hr: [['AA/0115/2026', 'JUMA ABDALLA RUBAMBA', 'Active']],
    ins: [['  juma   abdalla ', 'MANAGER', 'AA/0115/2026'], ['ROSE KIMARO', 'MANAGER', 'AA/0115/2026']],
    want: [['JUMA ABDALLA RUBAMBA', '  juma   abdalla  / MANAGER', KEPT], ['JUMA ABDALLA RUBAMBA', 'ROSE KIMARO / MANAGER', CLEARED]],
    after: ['AA/0115/2026', null], log: [['ROSE KIMARO', 'MANAGER', 'AA/0115/2026', '  juma   abdalla ']] },
  { w: 16, what: 'the registry id is typed with a blank in front and the role in small letters: both are read by their letters',
    hr: [[' AA/0116/2026', 'PASCHAL GERVAS MTEI', 'Active']],
    ins: [['PASCHAL GERVAS', ' manager ', 'AA/0116/2026'], ['FELIX NJAU', ' manager ', 'AA/0116/2026']],
    want: [['PASCHAL GERVAS MTEI', 'FELIX NJAU / MANAGER', CLEARED], ['PASCHAL GERVAS MTEI', 'PASCHAL GERVAS / MANAGER', KEPT]],
    after: ['AA/0116/2026', null], log: [['FELIX NJAU', ' manager ', 'AA/0116/2026', 'PASCHAL GERVAS']] },
  { w: 17, what: 'a cleared name that has another sign-in with its own staff ID: only the sign-in that carried the doubled one is cleared',
    hr: [['AA/0117/2026', 'ZAINABU ALLY MBWANA', 'Active']],
    ins: [['ZAINABU ALLY', 'MANAGER', 'AA/0117/2026'], ['REHEMA ISAYA', 'MANAGER', 'AA/0117/2026'], ['REHEMA ISAYA', 'LEGAL', 'AA/0118/2026']],
    want: [['ZAINABU ALLY MBWANA', 'REHEMA ISAYA / MANAGER', CLEARED], ['ZAINABU ALLY MBWANA', 'ZAINABU ALLY / MANAGER', KEPT]],
    after: ['AA/0117/2026', null, 'AA/0118/2026'], log: [['REHEMA ISAYA', 'MANAGER', 'AA/0117/2026', 'ZAINABU ALLY']] },
  { w: 18, what: 'two registry records read as one staff ID and one of them is Inactive: not decided',
    hr: [['AA/0119/2026', 'LEAH MWITA', 'Active'], ['aa/0119/2026', 'LEAH MWITA MARWA', 'Inactive']],
    ins: [['LEAH MWITA', 'MANAGER', 'AA/0119/2026'], ['AGNES KIHWELE', 'MANAGER', 'AA/0119/2026']],
    want: [['LEAH MWITA', 'AGNES KIHWELE / MANAGER', L_INACT], ['LEAH MWITA', 'LEAH MWITA / MANAGER', L_INACT]],
    after: ['AA/0119/2026', 'AA/0119/2026'] },
  { w: 19, what: 'a name joined by a dash is read as two words',
    hr: [['AA/0120/2026', 'JUMA HASSANI SULTAN', 'Active']],
    ins: [['JUMA-HASSANI', 'MANAGER', 'AA/0120/2026'], ['KIJA PAULO', 'MANAGER', 'AA/0120/2026']],
    want: [['JUMA HASSANI SULTAN', 'JUMA-HASSANI / MANAGER', KEPT], ['JUMA HASSANI SULTAN', 'KIJA PAULO / MANAGER', CLEARED]],
    after: ['AA/0120/2026', null], log: [['KIJA PAULO', 'MANAGER', 'AA/0120/2026', 'JUMA-HASSANI']] },
];

let mark = 0;
const codes = [], regs = [];
for (const s of SC) {
  s.codes = s.ins.map(([name, role, sid]) => { const c = { code: 'CODEMARK' + (++mark), name, role, sid }; codes.push(c); return c; });
  for (const r of s.hr) regs.push(r);
}
const insertFor = (cs, rs) => [
  'insert into access_codes (code, name, role, teams, staff_id) values ' + cs.map(c => '(' + [c.code, c.name, c.role].map(q).join(', ') + ", array['TIMU X']::text[], " + q(c.sid) + ')').join(', ') + ';',
  rs.length ? 'insert into staff_registry (id, name, role, zone, status) values ' + rs.map(r => '(' + q(r[0]) + ', ' + q(r[1]) + ", 'Manager - TIMU X', 'ZONE X', " + q(r[2]) + ')').join(', ') + ';' : '',
].join('\n');
const FIXTURE = insertFor(codes, regs);

const CODES = `select code, name, role, coalesce(staff_id, '-') from access_codes order by code;`;
const REGS = `select id, name, coalesce(role, '-'), coalesce(zone, '-'), status from staff_registry order by id;`;
const LOGROWS = `select code_name, code_role, staff_id, kept_on from public.staff_id_dedupe_log order by code_name collate "C", code_role collate "C", staff_id collate "C";`;
const rows = out => out.split('\n').filter(Boolean).map(l => l.split(SEP));
const cOrder = (a, b) => a < b ? -1 : a > b ? 1 : 0;

function fresh(fixture) {
  sh(`drop database if exists ${DB};`, 'postgres');
  sh(`create database ${DB};`, 'postgres');
  sh(rd('db/schema.sql'), DB);
  sh(fixture, DB);
}
const LONE = (() => { const l = SC.find(x => x.w === 14); return insertFor(l.codes, l.hr); })();
/** Runs a text of the file on a fresh book and says everything that can be seen of it. */
function outcome(text, fixture) {
  fresh(fixture || FIXTURE);
  const printed = rows(sh(text, DB, true));
  let log = [], rls = '-';
  try { log = rows(sh(LOGROWS, DB)); rls = sh(`select relrowsecurity from pg_class where oid = 'public.staff_id_dedupe_log'::regclass;`, DB).trim(); } catch (e) { log = ['no log table']; }
  return { printed, codes: sh(CODES, DB), regs: sh(REGS, DB), log, rls };
}
/** The main book and the book with nothing doubled: a break is caught when either reads otherwise. */
const both = text => ({ main: outcome(text, FIXTURE), lone: outcome(text, LONE) });

fresh(FIXTURE);
const codes0 = sh(CODES, DB), regs0 = sh(REGS, DB);
const out1 = sh(FILE, DB, true);
const printed = rows(out1);

// 2. every printed row, by hand: staff ID, name in the registry, sign-in, what happens
const idOf = s => s.ins[0][2].trim().toUpperCase();
const expected = [];
for (const s of SC) for (const [hrName, signIn, what] of s.want) expected.push([idOf(s), hrName, signIn, what]);
expected.sort((a, b) => cOrder(a[0], b[0]) || cOrder(a[2], b[2]));
check(printed.length === expected.length, 'one row for each sign-in of each staff ID found on two names and for no other: ' + printed.length + ' rows, ' + expected.length + ' expected');
check(printed.every((r, i) => JSON.stringify(r) === JSON.stringify(expected[i])), 'every printed row is the one worked out by hand, in the order of the staff ID and then of the sign-in');
for (const s of SC) {
  const want = expected.filter(r => r[0] === idOf(s)), got = printed.filter(r => r[0] === idOf(s));
  check(JSON.stringify(got) === JSON.stringify(want), s.w + ': ' + s.what + (JSON.stringify(got) !== JSON.stringify(want) ? '\n        printed  ' + JSON.stringify(got) + '\n        expected ' + JSON.stringify(want) : ''));
}
check(!/CODEMARK/.test(out1), 'it prints no access code: no marker is in what it printed');

// 2b. every cell it leaves
const codeNow = new Map(rows(sh(CODES, DB)).map(r => [r[0], r]));
let cellsOk = true; const cellBad = [];
for (const s of SC) s.codes.forEach((c, i) => {
  const now = codeNow.get(c.code), want = s.after[i] == null ? '-' : s.after[i];
  if (!now || now[3] !== want || now[1] !== c.name || now[2] !== c.role) { cellsOk = false; cellBad.push(s.w + ' ' + c.name + ' has ' + (now && now[3]) + ', wanted ' + want); }
});
check(cellsOk, 'every sign-in carries the staff ID it should, and its name and role are as typed' + (cellBad.length ? ': ' + cellBad.join('; ') : ''));
check(sh(REGS, DB) === regs0, 'no HR record is different afterwards');
const cleared = SC.reduce((n, s) => n + s.want.filter(w => w[2] === CLEARED).length, 0);
const logRows = rows(sh(LOGROWS, DB));
check(logRows.length === cleared, 'the log holds one row for each sign-in cleared and for no other: ' + logRows.length + ' of ' + cleared);
const wantLog = SC.flatMap(x => x.log || []).sort((m, n) => cOrder(m[0], n[0]) || cOrder(m[1], n[1]) || cOrder(m[2], n[2]));
check(JSON.stringify(logRows) === JSON.stringify(wantLog), 'each log row names the sign-in that was cleared, its role, the staff ID and the name it was kept on' + (JSON.stringify(logRows) !== JSON.stringify(wantLog) ? '\n        logged   ' + JSON.stringify(logRows) + '\n        expected ' + JSON.stringify(wantLog) : ''));
check(!logRows.some(r => /CODEMARK/.test(r.join(' '))), 'the log holds no access code');
check(sh(`select relrowsecurity from pg_class where oid = 'public.staff_id_dedupe_log'::regclass;`, DB).trim() === 't', 'the log table has row level security on: it is not readable through the public API');

// 5. a second run changes nothing
const codes1 = sh(CODES, DB), log1 = sh(LOGROWS, DB);
const printed2 = rows(sh(FILE, DB, true));
check(sh(CODES, DB) === codes1 && sh(REGS, DB) === regs0, 'a second run changes no sign-in and no record');
check(sh(LOGROWS, DB) === log1, 'a second run writes no log row');
check(printed2.length > 0 && printed2.every(r => /^LOOK:/.test(r[3])) && printed2.length === expected.filter(r => /^LOOK:/.test(r[3])).length, 'on the second run only the rows that could not be decided are printed, and each reads LOOK again: ' + printed2.length);

// 6. the undo at the foot
const undo = FILE.split('\n').filter(l => /^-- update /.test(l)).map(l => l.replace(/^-- /, ''));
check(undo.length === 1, 'the file carries one undo line');
sh(undo.join('\n'), DB, true);
check(sh(CODES, DB) === codes0, 'the undo puts every staff ID back as it was');
check(sh(REGS, DB) === regs0, 'and no HR record is different');

// 2c. a book with nothing doubled prints the one line that says so
{
  const lone = SC.find(s => s.w === 14);
  fresh(insertFor(lone.codes, lone.hr));
  const p = rows(sh(FILE, DB, true));
  check(p.length === 1 && JSON.stringify(p[0]) === JSON.stringify(['-', '-', '-', NOTHING]), 'a book with nothing on two names prints the one line that says so');
  check(Number(sh('select count(*) from public.staff_id_dedupe_log;', DB).trim()) === 0, 'and writes nothing to the log');
}

// 7. THE DELIBERATE BREAKS. Each must change what the file prints or what it leaves.
const good = both(FILE);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
{
  const twin = both(FILE);
  check(same(twin, good),
    'two builds of the scratch database read the same after the file (so a break is caught by what it does, never by a time stamp)');
}
const rep = (a, b) => s => { if (!s.includes(a)) return s; return s.split(a).join(b); };
const BREAKS = [
  ['a word of two letters is enough to fit', rep('length(sw.w) >= 3', 'length(sw.w) >= 2')],
  ['a word is enough when it only contains the other', rep('on hw.w = sw.w where', 'on position(hw.w in sw.w) > 0 where')],
  ['a lost phone sign-in is counted', rep(" and upper(btrim(coalesce(a.role, ''))) <> 'SIMU IMEPOTEA'", '')],
  ['a sign-in with no name is counted', rep(" and nullif(btrim(coalesce(a.name, '')), '') is not null", '')],
  ['two codes of one name count as two names', rep('having count(distinct ac.nkey) > 1', 'having count(*) > 1')],
  ['names are read as typed, not by their letters', rep("regexp_replace(upper(btrim(a.name)), '\\s+', ' ', 'g') as nkey", 'a.name as nkey')],
  ['a staff ID on a sign-in is read as typed', rep('upper(btrim(a.staff_id)) as sid', 'a.staff_id as sid')],
  ['a registry id is read as typed', t => t.split('select upper(btrim(s.id)) as sid, min(s.name)').join('select s.id as sid, min(s.name)').split('group by upper(btrim(s.id))').join('group by s.id')],
  ['it chooses among several names that fit', rep('d2.nfit = 1 as decided', 'd2.nfit >= 1 as decided')],
  ['an Inactive record is decided', rep('d2.found and d2.live and d2.nfit = 1', 'd2.found and d2.nfit = 1')],
  ['two records of one staff ID, one Inactive, read as Active', rep('bool_and(upper(btrim(coalesce(s.status', 'bool_or(upper(btrim(coalesce(s.status')],
  ['the name HR holds is the last of two, not the first', rep('min(s.name) as hr_name', 'max(s.name) as hr_name')],
  ['the sign-in that fits is cleared too', rep('where a.ctid = d.rid and d.decided and not d.fits returning 1', 'where a.ctid = d.rid and d.decided returning 1')],
  ['the sign-ins are cleared by name, not by row', rep('where a.ctid = d.rid and d.decided and not d.fits returning 1', 'where a.name = d.code_name and d.decided and not d.fits returning 1')],
  ['nothing is ever cleared', rep('where a.ctid = d.rid and d.decided and not d.fits returning 1', 'where false returning 1')],
  ['the log is written for the kept sign-ins too', rep('from d where d.decided and not d.fits returning 1)', 'from d where d.decided returning 1)')],
  ['the log is never written', rep('from d where d.decided and not d.fits returning 1)', 'from d where false returning 1)')],
  ['the log names the sign-ins that did not fit instead of the one kept', rep('where x.sid = d2.sid and x.fits) as kept_names', 'where x.sid = d2.sid and not x.fits) as kept_names')],
  ['the log has no row level security', rep('alter table public.staff_id_dedupe_log enable row level security;', "comment on table public.staff_id_dedupe_log is 'no policy needed';")],
  ['the row does not say it is nothing to do when nothing is doubled', rep('where not exists (select 1 from dbl)', 'where false')],
  ['the sign-in is printed with its role as typed', rep("upper(btrim(coalesce(d.code_role, '')))", "coalesce(d.code_role, '')")],
  ['words are split on blanks only, not on every character that is not a letter', t => t.split("'[^A-Z]+') as sw(w)").join("'\\s+') as sw(w)").split("'[^A-Z]+') as hw(w)").join("'\\s+') as hw(w)")],
  ['the staff ID printed is the one typed on the first sign-in', rep('select d.sid as staff_id,', 'select d.rid::text as staff_id,')],
  ['the rows are printed in no fixed order', rep(' order by r.staff_id collate "C", r.sign_in collate "C";', ';')],
];
let caught = 0; const missed = [];
for (const [what, cut] of BREAKS) {
  const broken = cut(FILE);
  if (broken === FILE) { failed++; console.log('FAIL  break could not be built: ' + what); missed.push(what + ' (not built)'); continue; }
  let o;
  try { o = both(broken); } catch (e) { o = { error: String(e.message || e).slice(0, 80) }; }
  const differs = o.error || !same(o, good);
  if (differs) caught++; else { failed++; missed.push(what); console.log('FAIL  break not caught: ' + what); }
}
console.log((caught === BREAKS.length ? 'ok    ' : 'FAIL  ') + 'deliberate breaks: ' + caught + ' of ' + BREAKS.length + ' change what the file prints or leaves' + (missed.length ? ' (missed: ' + missed.join('; ') + ')' : ''));
if (caught !== BREAKS.length) failed++;

sh(`drop database if exists ${DB};`, 'postgres');
console.log(failed ? '\n' + failed + ' check(s) FAILED' : '\nall checks passed');
process.exit(failed ? 1 : 0);
