/* THE STAFF-CHANGES TEMPLATE IN PASTED PARTS -- tools/staff-changes/build-blocks.mjs (docs/HANDOFF.md Part 208).

     "so provide sql to add staff as we always did" -- the owner, 11 Nov 2026

   The template is one statement of about 27,000 characters, and every block the owner pastes stays under 10,000 (CHAT.md section 7).
   The builder stores the statement as text, in parts that prove themselves, and a small run block executes it. This check passes only when:
     1. THE THREE ROADS GIVE THE SAME BOOK AND THE SAME ANSWER, on three copies of one scratch book made from the whole of db/schema.sql
        and the real migration that gives Teams & Staff its ZONE: (a) THE TEMPLATE AS IT IS COMMITTED, comments and spacing and all,
        with the rows written into it the old way; (b) the stored engine with the rows written into it, as one statement; (c) the parts
        pasted one by one and run. Every column of every staff (but the moment of the change) and every line of the answer.
     2. A PART THAT DID NOT ARRIVE WHOLE KEEPS NOTHING AND SAYS SO: one character changed, a line dropped, the text cut.
     3. THE SAME PART INDENTED, with Windows line ends and empty lines between its lines, is the same part.
     4. THE RUN BLOCK RUNS NOTHING unless the engine and the rows are whole: no part at all, an engine part missing, an engine part of
        another version, the rows missing; and it says which.
     5. A RUN DELETES THE ROWS (they carry names), keeps the engine, and a second press of Run changes nothing and says so (also when
        the editor sends it down the SAME connection, where the answer's temporary table is still there: the first answer is never
        shown again); the rows pasted again and run again change nothing, as the template promises.
     6. NOTHING IS LEFT BEHIND but the engine's own text: no table of answers, no rows.
     7. EVERY BLOCK is under 10,000 characters, flush-left, and ends with its END line; a block cut at any line either fails whole or
        changes no staff.
     8. THE STORE IS PRIVATE: row security on, nothing granted to the API's roles.
     9. A NEW STAFF'S ID TAKES THE YEAR OF THEIR OWN START DATE, NOT THE DAY THE SCRIPT IS RUN (handbook Part 239; the owner, 15 Dec
        2026: "i think changed start date should recalculate ID - set that autorefresh IDs by start dates"). Read as the narrow, safe
        half of that order: a hire filed in January about somebody who started the December before now reads that December's year in
        their id, the same fallback reg_date already used. An ALREADY-FILED staff's own id is NOT touched by a later correction to
        their start date -- that is the other half, and it is not built here: section 8 asks the owner which is meant before a
        staff_registry id, once made, is ever changed again (three tables keep a plain-text copy of it that a change would orphan).

       PGHOST=/var/run/postgresql PGPORT=5440 PGUSER=postgres node tools/db-checks/staff-changes-parts.mjs
       ROWS=<rows.json> SEED=<seed.sql> BLOCKS=<folder outside the repository> ... node tools/db-checks/staff-changes-parts.mjs
                                (a real batch, on a book of your own: points 1 and 5 to 7, and the blocks to paste are written to BLOCKS)

   It makes, uses and drops its own scratch databases. NEVER point it at the live book. Every name in it is made up. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const BASE = 'hope_staff_parts_check';
const psql = (sql, db, one) => execFileSync('psql', ['-X', '-q', '-At', '-F', ' | ', '-v', 'ON_ERROR_STOP=1', ...(one ? ['-1'] : []), '-d', db, '-f', '-'],
  { input: sql, env: process.env, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['pipe', 'pipe', 'pipe'] });
const paste = (sql, db) => psql(sql, db, true);          // the SQL editor: the whole text as one transaction
const tryPaste = (sql, db) => { try { return { out: paste(sql, db) }; } catch (e) { return { err: String(e.stderr || e.message) }; } };
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); };
const VERBOSE = !!process.env.SHOW;
const BACKDATED_YEAR = new Date().getFullYear() - 1;   // whatever year the check happens to run in, a year earlier is never "now"
const BACKDATED_START = BACKDATED_YEAR + '-10-15';

/* ---------- the book: every row is made up ---------- */
const q = s => (s == null ? 'null' : "'" + String(s).replace(/'/g, "''") + "'");
function madeUpSeed() {
  const teams = [['ALPHA', 'LAKE', 'GMO ONE'], ['BETA', '', 'GMO ONE'], ['GAMMA', 'LAKE', 'GMO ONE'], ['DELTA', 'COAST', 'GMO TWO'], ['EPSILON', '', '-'],
    ['ZETA A', 'HILLS', 'GMO THREE'], ['ZETA B', 'HILLS', 'GMO THREE'], ['ETA', '', 'GMO FOUR'], ['THETA', 'COAST', 'GMO FOUR'], ['IOTA', 'HILLS', 'GMO FOUR']];
  let sql = 'insert into teams (team, zone, gmo) values ' + teams.map(t => '(' + t.map(q).join(', ') + ')').join(', ') + ';\n';
  const staff = [];
  const A = ['ASHA', 'BAKARI', 'CHAUSIKU', 'DAMAS', 'ELIYA', 'FARIDA', 'GASPARI', 'HAMISI', 'IMANI', 'JABIRI', 'KHADIJA', 'LUKA', 'MWAJUMA', 'NURU', 'OMARI', 'PILI'];
  const B = ['ABDI', 'BONIFASI', 'CHANDE', 'DOTTO', 'EZEKIA', 'FARAJI', 'GODLOVE', 'HASSANI', 'IDRISA', 'JAFARI'];
  const C = ['MADUHU', 'NGOWI', 'OLOMI', 'PALLANGYO', 'QAMARA', 'RUTTA', 'SANGA', 'TEMBA', 'URASSA', 'VUMILIA', 'WAZIRI', 'YONA', 'ZUBERI'];
  let k = 0;
  for (let i = 0; i < 1500; i++) {
    const nm = A[i % A.length] + ' ' + B[(i * 7) % B.length] + ' ' + C[(i * 11) % C.length] + (i % 9 === 0 ? '' : ' ' + 'N' + i);
    const t = teams[i % teams.length];
    staff.push(['N' + (++k), nm, '07' + String(10000000 + i * 37).slice(0, 8), 'Field Officer - ' + t[0], t[1] || 'LAKE', '9' + String(1000000000 + i * 91), i % 13 === 0 ? 'Inactive' : 'Active']);
  }
  const put = (id, name, role, zone, status, o = {}) => staff.push([id, name, o.phone || null, role, zone, o.account || null, status, o]);
  put('S/001/2026', 'MOVED ONE PERSON', 'Field Officer - DELTA', 'COAST', 'Active');                 // MOVE: to ALPHA (zone of the team)
  put('S/002/2026', 'ALREADY THERE PERSON', 'Manager - ALPHA', 'LAKE', 'Active');                    // MOVE: nothing to change
  put('S/003/2026', 'LETTER APART PERSSON', 'Field Officer - GAMMA', 'LAKE', 'Active');              // MOVE: found one letter apart
  put('S/004/2026', 'SHORT FORM EXTRA PERSON', 'Field Officer - DELTA', 'COAST', 'Active');          // OFF: found by the shorter form
  put('S/005/2026', 'SWITCHED OFF PERSON', 'Field Officer - ALPHA', 'LAKE', 'Inactive');             // MOVE: switched back on
  put('S/006/2026', 'TWIN NAME PERSON', 'Field Officer - ALPHA', 'LAKE', 'Active');                  // several could be meant
  put('S/007/2026', 'TWIN NAME PERSON', 'Field Officer - DELTA', 'COAST', 'Active');
  put('S/008/2026', 'LEAVING NOW PERSON', 'Field Officer - GAMMA', 'LAKE', 'Active');                // OFF
  put('S/009/2026', 'LEFT BEFORE PERSON', 'Field Officer - GAMMA', 'LAKE', 'Inactive');              // OFF: already inactive
  put('S/010/2026', 'BY ACCOUNT SPELT OTHERWISE', 'Field Officer', 'COAST', 'Active', { account: '0440055566677' });   // PLACE: found by the account
  put('S/011/2026', 'PLACE ME PERSON', 'Bike Recovery - DELTA', 'COAST', 'Active');                  // PLACE: role word given, details filled
  put('S/012/2026', 'KEEPS ROLE WORD', 'Bike Recovery - GAMMA', 'LAKE', 'Active');                   // MOVE with no role word: the word is kept
  put('S/013/2026', 'GMO ZONE PERSON', 'Field Officer - DELTA', 'COAST', 'Active');                  // MOVE to BETA: zone is its GMO's
  put('S/014/2026', 'NO ZONE TEAM PERSON', 'Field Officer - DELTA', 'COAST', 'Active');              // MOVE to EPSILON: no ZONE, no GMO: zone left
  put('S/015/2026', 'SPREAD GMO PERSON', 'Field Officer - DELTA', 'COAST', 'Active');                // MOVE to ETA: its GMO is over two zones
  put('S/016/2026', 'PREFIX TEAM PERSON', 'Field Officer - DELTA', 'COAST', 'Active');               // MOVE to ZETA: the teams that begin with it
  put('S/017/2026', 'ALREADY FILED PERSON', 'Field Officer - THETA', 'COAST', 'Active', { phone: '0744000111' });   // NEW: already in the registry
  put('S/018/2026', 'LOOKED FOR PERSON', 'Manager - IOTA', 'HILLS', 'Inactive');                     // NEW with no zone: only looked for
  put('S/019/2026', 'NO WORD TEAM PERSON', 'Field Officer - DELTA', 'COAST', 'Active');              // MOVE to a team that is not there, a zone word that is not filed
  sql += 'insert into staff_registry (id, name, phone, role, zone, account, status, bank, nida, guarantor1, guarantor1_phone) values\n'
    + staff.map(s => { const o = s[7] || {}; return '(' + [s[0], s[1], s[2], s[3], s[4], s[5], s[6], o.bank || null, o.nida || null, o.g1 || null, o.g1p || null].map(q).join(', ') + ')'; }).join(',\n') + ';\n';
  return sql;
}
function madeUpRows() {
  const ask = []; const more = [];
  const add = (act, name, o = {}) => { const n = ask.length + 1; ask.push({ n, grp: o.grp || 'LAKE', act, name, role_word: o.role ?? null, team_text: o.team ?? null,
    zone_teams: o.team ? [o.team] : null, zone_else: o.zone_else ?? null, zone_like: o.like ?? null, account: o.account ?? null, phone: o.phone ?? null, bank: o.bank ?? null,
    nida: o.nida ?? null, tin: o.tin ?? null, nssf: o.nssf ?? null, why: o.why ?? null }); return n; };
  add('MOVE', 'MOVED ONE PERSON', { role: 'Field Officer', team: 'ALPHA' });
  add('MOVE', 'ALREADY THERE PERSON', { role: 'Manager', team: 'ALPHA' });
  add('MOVE', 'LETTER APART PERSON', { role: 'Field Officer', team: 'GAMMA' });
  add('OFF', 'SHORT FORM PERSON');
  add('MOVE', 'SWITCHED OFF PERSON', { role: 'Field Officer', team: 'ALPHA' });
  add('OFF', 'TWIN NAME PERSON');
  add('OFF', 'LEAVING NOW PERSON');
  add('OFF', 'LEFT BEFORE PERSON');
  add('OFF', 'NOBODY CARRIES THISNAME');
  add('PLACE', 'BY ACCOUNT SPELLED OTHERWISE', { role: 'Field Officer', team: 'DELTA', account: '0440055566677', phone: '0711222333', bank: 'CRDB' });
  add('PLACE', 'PLACE ME PERSON', { role: 'Field Officer', team: 'DELTA', account: '30710070344', phone: '+255 712 345 678', bank: "NMB O'BANK", nida: '19900101-11111-00001-21', tin: '123-456-789' });
  add('MOVE', 'KEEPS ROLE WORD', { team: 'ALPHA' });
  add('MOVE', 'GMO ZONE PERSON', { role: 'Field Officer', team: 'BETA' });
  add('MOVE', 'NO ZONE TEAM PERSON', { role: 'Field Officer', team: 'EPSILON', zone_else: 'COAST' });
  add('MOVE', 'SPREAD GMO PERSON', { role: 'Field Officer', team: 'ETA' });
  add('MOVE', 'PREFIX TEAM PERSON', { role: 'Field Officer', team: 'ZETA' });
  add('NEW', 'ALREADY FILED PERSON', { role: 'Field Officer', team: 'THETA', phone: '0744000111' });
  add('NEW', 'LOOKED FOR PERSON');                                                    // no team, no zone: nobody is added by such a row
  add('NEW', 'NOT THERE AT ALL');                                                     // the same, for somebody the registry does not hold
  add('MOVE', 'NO WORD TEAM PERSON', { role: 'Field Officer', team: 'OMEGA', zone_else: 'LAKE HQ' });
  const a = add('NEW', "BRAND NEW O'PERSON", { role: 'Field Officer', team: 'GAMMA', account: '0152000000001', phone: '0713000111', bank: 'CRDB', nida: '19980707-11111-00002-19', tin: '178000111' });
  more.push({ n: a, phone2: '0655000222', residence: 'MKOA, WILAYA, KATA', started: '2026-12-01', birth: '1998-07-07', kin1: 'KIN ONE (MDHAMINI)', kin1_phone: '071200033', kin2: 'KIN TWO (MAMA)', kin2_phone: '0712000333' });
  const b = add('NEW', 'SECOND NEW PERSON', { role: 'Manager', team: 'BETA', zone_else: 'LAKE', phone: '0714000222', nida: '1999123112345000012' });
  more.push({ n: b, residence: 'KIJIJI', started: '2026-11-09', birth: '1999-12-30' });
  const c = add('NEW', 'BACKDATED NEW PERSON', { role: 'Field Officer', team: 'DELTA', phone: '0715000333' });
  more.push({ n: c, residence: 'MKOA', started: BACKDATED_START, birth: '2000-01-01' });   // a start date a year before whenever this check is run
  add('NEW', 'HEAD OFFICE PERSON', { role: 'PMO RECOVERY', zone_else: 'LAKE', account: '11122233344' });
  add('PLACE', 'PLACED AND NEW PERSON', { role: 'Field Officer', team: 'IOTA', account: '22233344455' });
  add('ASK', 'ASKED ABOUT PERSON', { why: 'which team?' });
  add('OFF', 'LEAVING NOW PERSON');                                                   // listed twice
  return { batch: 'made-up-01', by: 'CHECK (SQL)', ask, more };
}

/* ---------- build the blocks ---------- */
const { build, checkRows, rowsText, ASK_COLS, MORE_COLS } = await import(path.join(ROOT, 'tools/staff-changes/build-blocks.mjs'));
const spec = process.env.ROWS ? JSON.parse(fs.readFileSync(process.env.ROWS, 'utf8')) : madeUpRows();
const seed = process.env.SEED ? fs.readFileSync(process.env.SEED, 'utf8') : madeUpSeed();
const built = build(spec);
console.log(built.report.join('\n'));
const textOf = re => built.files.filter(f => re.test(f.name)).map(f => f.text + '\n');
const engineParts = textOf(/^engine-part-/), rowsParts = textOf(/^rows-part-/);
const RUN = textOf(/^run\.sql$/)[0], MONO = textOf(/^monolith\.sql$/)[0];
const people = spec.ask.length;
if (process.env.BLOCKS) {                 // a real batch: the blocks to paste, written OUTSIDE the repository (they carry names)
  const out = path.resolve(process.env.BLOCKS);
  if (out === ROOT || out.startsWith(ROOT + path.sep)) throw new Error('BLOCKS is inside the repository: the blocks carry staff names and are never committed');
  fs.mkdirSync(out, { recursive: true });
  for (const f of built.files) fs.writeFileSync(path.join(out, f.name), f.text + '\n');
}
/* THE TEMPLATE AS IT IS COMMITTED, filled the old way: its own text, comments and spacing and all, with the rows put where its sample rows stand. */
const CLASSIC = (() => {
  let t = rd('db/TEMPLATE-staff-changes-from-gmo.sql');
  const [ask, more] = checkRows(spec), [a, m] = rowsText(ask, more);
  const put = (head, rows) => {
    const re = new RegExp('(' + head.replace(/[()]/g, '\\$&') + ' as \\(values\\n)([\\s\\S]*?)(\\n\\),\\n)');
    if (!re.test(t)) throw new Error('the template has no list ' + head);
    t = t.replace(re, (all, p1, p2, p3) => p1 + rows.join('\n') + p3);
  };
  put('ask(' + ASK_COLS.join(', ') + ')', a); put('more(' + MORE_COLS.join(', ') + ')', m);
  if (t.split("'GMO ZONE NAME (SQL)'::text as done_by").length !== 2) throw new Error('the template has no done-by line');
  return t.replace("'GMO ZONE NAME (SQL)'::text as done_by", () => "'" + spec.by + "'::text as done_by");
})();

/* 7. every block: small, flush-left, with its END line */
for (const [name, b] of [...engineParts.map((b, i) => ['engine part ' + (i + 1), b]), ...rowsParts.map((b, i) => ['rows part ' + (i + 1), b]), ['the run block', RUN]]) {
  const lines = b.trimEnd().split('\n');
  check(b.length < 10000 && lines.every(l => !/^[ \t]/.test(l)) && /^-- END OF /.test(lines[lines.length - 1]), name + ': under 10,000 characters (' + b.length + '), flush-left, ends with its END line');
}

/* ---------- the book ---------- */
const mk = (name, from) => { psql(`drop database if exists ${name};`, 'postgres'); psql(`create database ${name}${from ? ' template ' + from : ''};`, 'postgres'); };
// the live book's API roles, and its habit of handing every new table of the public schema to them (so that the store's `revoke` is really asked)
psql(`do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
end $$;`, 'postgres');
mk(BASE);
psql(`alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`, BASE);
psql(rd('db/schema.sql'), BASE);
psql(rd('db/migrations/2026-08-09-team-contacts.sql'), BASE);      // the ZONE and the leaders' numbers on Teams & Staff: the real migration
psql(seed, BASE);
const DUMP = `select md5(string_agg(t.line, E'\\n' order by t.line)) || ' ' || count(*) from (select (to_jsonb(s) - 'updated_at' - 'created_at')::text as line from staff_registry s) t;`;
const ROWSOF = `select (to_jsonb(s) - 'updated_at' - 'created_at')::text from staff_registry s order by id;`;
const before = psql(DUMP, BASE).trim();

/* 1. the three roads */
mk(BASE + '_a', BASE); mk(BASE + '_b', BASE); mk(BASE + '_t', BASE);
const ansT = paste(CLASSIC, BASE + '_t').trim().split('\n');
const t0 = Date.now();
const ansA = paste(MONO, BASE + '_a').trim().split('\n');
const tMono = Date.now() - t0;
const partAnswers = [];
for (const b of [...engineParts, ...rowsParts]) partAnswers.push(paste(b, BASE + '_b').trim());
check(partAnswers.every((a, i) => new RegExp('^(engine|rows) part \\d+ of \\d+: OK \\| ' + (i < engineParts.length ? i + 1 : i - engineParts.length + 1) + ' \\| ').test(a)), 'every part answers OK and counts itself in (' + partAnswers.length + ' parts)');
const t1 = Date.now();
const ansB = paste(RUN, BASE + '_b').trim().split('\n');
const tRun = Date.now() - t1;
if (VERBOSE) console.log(ansB.join('\n'));
check(ansT.length === people && ansA.length === people && ansB.length === people, 'one line of answer for each person on all three roads (' + people + ')');
check(ansT.join('\n') === ansB.join('\n'), 'THE TEMPLATE AS COMMITTED and the pasted parts give THE SAME ANSWER, line for line');
if (ansT.join('\n') !== ansB.join('\n')) for (let i = 0; i < Math.max(ansT.length, ansB.length); i++) if (ansT[i] !== ansB[i]) { console.log('   the template: ' + ansT[i] + '\n   the parts:    ' + ansB[i]); break; }
check(ansA.join('\n') === ansB.join('\n'), 'the stored engine as one statement gives the same answer too');
if (ansA.join('\n') !== ansB.join('\n')) for (let i = 0; i < Math.max(ansA.length, ansB.length); i++) if (ansA[i] !== ansB[i]) { console.log('   one statement: ' + ansA[i] + '\n   the parts:     ' + ansB[i]); break; }
const bookA = psql(ROWSOF, BASE + '_a'), bookB = psql(ROWSOF, BASE + '_b'), bookT = psql(ROWSOF, BASE + '_t');
check(bookT === bookB && bookA === bookB, 'THE REGISTRY IS THE SAME afterwards on all three roads, every column of every staff');
check(psql(DUMP, BASE + '_a').trim() !== before, 'and the batch did change the book (the comparison is not of two untouched books)');
console.log('      one statement: ' + tMono + ' ms; the run block: ' + tRun + ' ms');

/* 9. a new staff's id takes the start date's own year */
if (!process.env.ROWS) {
  const backdatedId = psql(`select id from staff_registry where name = 'BACKDATED NEW PERSON';`, BASE + '_b').trim();
  check(new RegExp('/' + BACKDATED_YEAR + '$').test(backdatedId),
    "a new staff's id takes the START DATE's year (" + BACKDATED_START + "), not the day the script is run: " + backdatedId + ' (expected it to end /' + BACKDATED_YEAR + ')');
}

/* 5. and 6. after a run */
const left = psql(`select script, count(*) from public.sql_parts group by 1 order by 1;`, BASE + '_b').trim();
check(left === 'staff-engine | ' + engineParts.length, 'a run deletes the rows and keeps the engine (left: ' + left.replace(/\n/g, '; ') + ')');
check(psql(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relname like 'staff_answer%' and n.nspname = 'public';`, BASE + '_b').trim() === '0', 'no table of answers is left in the book');
const again = paste(RUN, BASE + '_b').trim();
check(/^[ |]*NOTHING WAS RUN: THE ROWS ARE NOT WHOLE \(0 of /.test(again) && again.split('\n').length === 1 && psql(ROWSOF, BASE + '_b') === bookB, 'a second press of Run runs nothing and says the rows are gone');
for (const b of rowsParts) paste(b, BASE + '_b');
/* Run pressed twice down ONE connection (an editor may keep its connection): each press is its own transaction; the temporary table of the
   first press is still there for the second, which must answer its own one line and never the first answer again. */
const twice = psql('begin;\n' + RUN + 'commit;\n\\echo ====SECOND PRESS====\nbegin;\n' + RUN + 'commit;\n', BASE + '_b').split('====SECOND PRESS====');
const ansC = twice[0].trim().split('\n'), second = (twice[1] || '').trim();
check(twice.length === 2 && /^[ |]*NOTHING WAS RUN: THE ROWS ARE NOT WHOLE \(0 of /.test(second) && second.split('\n').length === 1,
  'Run pressed twice down one connection: the second press answers its own one line, never the first answer again' + (second.split('\n').length === 1 ? '' : '  [' + second.split('\n').length + ' lines]'));
check(psql(ROWSOF, BASE + '_b') === bookB, 'the rows pasted again and run again: the book does not change');
check(ansC.length === people && !ansC.some(l => / \| (MADE INACTIVE|MOVED|ADDED|SWITCHED BACK ON AND MOVED|ALREADY THERE: details filled in) \| /.test(l)), 'and the second answer says nothing was done to anybody');

if (!process.env.ROWS) {
  /* 2. a part that did not arrive whole */
  mk(BASE + '_c', BASE);
  const p1 = engineParts[0];
  const body = p1.slice(p1.indexOf('$part$\n') + 7, p1.lastIndexOf('\n$part$'));
  const bl = body.split('\n');
  const withBody = nb => p1.replace(body, () => nb);          // a function: a `$` in the text is not a replacement pattern
  const tamper = { 'one character changed': withBody(body.replace('upper(', () => 'lower(')), 'a line dropped': withBody(bl.slice(0, 5).concat(bl.slice(6)).join('\n')),
    'two lines exchanged': withBody([bl[1], bl[0]].concat(bl.slice(2)).join('\n')), 'a line added': withBody(body + '\nselect 1') };
  check(Object.values(tamper).every(t => t !== p1 && t.length > p1.length - 400), 'the four damaged copies of part 1 are really other texts');
  const cut = tryPaste(p1.slice(0, Math.floor(p1.length / 2)), BASE + '_c');          // first, on a book that has no store yet
  check(!!cut.err && psql(`select to_regclass('public.sql_parts') is null;`, BASE + '_c').trim() === 't', 'a part cut in the middle is an error and leaves nothing, not even the store');
  for (const [what, sql] of Object.entries(tamper)) {
    const r = tryPaste(sql, BASE + '_c');
    check(r.out && /^ENGINE PART 1 OF \d+ DID NOT ARRIVE WHOLE: NOTHING WAS KEPT/.test(r.out.trim()) && psql('select count(*) from public.sql_parts;', BASE + '_c').trim() === '0', 'a part with ' + what + ' keeps nothing and says so');
  }
  /* 3. the same part, mangled by an editor */
  const mangled = p1.split('\n').map((l, i) => (i % 3 === 0 ? '\t  ' : '    ') + l + (i % 2 ? '  ' : '') + '\r').join('\n\n');
  check(/^engine part 1 of \d+: OK \| 1 \| /.test(paste(mangled, BASE + '_c').trim()), 'the same part indented, with Windows line ends and empty lines between its lines, is the same part');
  check(psql(`select md5(body) from public.sql_parts where script = 'staff-engine' and part = 1;`, BASE + '_c').trim() === psql(`select md5(body) from public.sql_parts where script = 'staff-engine' and part = 1;`, BASE + '_b').trim(), 'and what is stored is the same text');

  /* 4. the run block refuses */
  mk(BASE + '_d', BASE);
  const sees = (db, re, what) => { const o = paste(RUN, db).trim(); check(re.test(o) && psql(DUMP, db).trim() === before, what + (re.test(o) ? '' : '  [said: ' + o.slice(0, 120) + ']')); };
  sees(BASE + '_d', /NOTHING WAS RUN: no part is in yet/, 'the run block with no part in at all runs nothing and says so');
  for (const b of engineParts.slice(0, -1)) paste(b, BASE + '_d');
  for (const b of rowsParts) paste(b, BASE + '_d');
  sees(BASE + '_d', new RegExp('NOTHING WAS RUN: THE ENGINE IS NOT WHOLE \\(' + (engineParts.length - 1) + ' of ' + engineParts.length), 'with an engine part missing it runs nothing and says how many are in');
  paste(engineParts[engineParts.length - 1], BASE + '_d');
  psql(`update public.sql_parts set body = replace(body, 'Inactive', 'Inactivf') where script = 'staff-engine' and part = (select part from public.sql_parts where script = 'staff-engine' and body like '%Inactive%' order by part limit 1);`, BASE + '_d');
  sees(BASE + '_d', /NOTHING WAS RUN: THE ENGINE IS NOT WHOLE/, 'with an engine part of another version it runs nothing');
  for (const b of engineParts) paste(b, BASE + '_d');
  psql(`update public.sql_parts set body = body || ' ' where script like 'staff-rows-%' and part = 1;`, BASE + '_d');
  sees(BASE + '_d', /NOTHING WAS RUN: THE ROWS ARE NOT WHOLE/, 'with the rows changed it runs nothing');
  for (const b of rowsParts) paste(b, BASE + '_d');
  check(paste(RUN, BASE + '_d').trim() === ansA.join('\n') && psql(ROWSOF, BASE + '_d') === bookA, 'and with everything pasted again it runs, and gives the same answer and the same book');

  /* 7. a block cut at any line */
  mk(BASE + '_e', BASE);
  for (const b of [...engineParts, ...rowsParts]) paste(b, BASE + '_e');
  const runLines = RUN.trimEnd().split('\n'); let partial = 0, ran = 0;
  for (let i = 1; i < runLines.length; i++) {
    mk(BASE + '_f', BASE + '_e');
    const r = tryPaste(runLines.slice(0, i).join('\n'), BASE + '_f');
    const changed = psql(DUMP, BASE + '_f').trim() !== before;
    if (changed && !(r.out && r.out.trim().split('\n').length === people)) partial++;
    if (changed) ran++;
  }
  check(partial === 0 && ran <= 1, 'the run block cut after any of its lines never changes the book without giving the answer (' + (runLines.length - 1) + ' cuts; ' + ran + ' of them is the whole block but its END line)');
  psql(`drop database if exists ${BASE}_f;`, 'postgres');

  /* 8. the store is private */
  const priv = psql(`select c.relrowsecurity::text || ' ' || (select count(*) from pg_policies p where p.tablename = 'sql_parts')
     || ' ' || coalesce((select string_agg(grantee, ',' order by grantee) from information_schema.role_table_grants g where g.table_name = 'sql_parts' and g.grantee in ('anon', 'authenticated', 'PUBLIC')), 'none')
     from pg_class c where c.oid = 'public.sql_parts'::regclass;`, BASE + '_b').trim();
  check(priv === 'true 0 none', 'the store has row security on, no policy, and nothing granted to anon, authenticated or PUBLIC (' + priv + ')');
}
for (const s of ['', '_a', '_b', '_c', '_d', '_e', '_f', '_t']) psql(`drop database if exists ${BASE}${s};`, 'postgres');
console.log(failed ? '\n' + failed + ' CHECK(S) FAILED' : '\nall checks passed');
process.exit(failed ? 1 : 0);
