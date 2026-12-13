/* THE REGISTRATIONS THAT ALREADY SIGNED IN BY STAFF ID ARE MARKED -- db/RUN-ME-102 (docs/HANDOFF.md Part 215).

     "Or those who login already by ID - those are the right ones to appear"   -- the owner, 13 Dec 2026
     "You can use sql if needed"                                               -- the owner, 13 Dec 2026

   Ripoti lists an officer only when their registration carries the staff ID its sign-in proved (call_users.staff_id). A sign-in made before that column
   existed could not write it down, so the file writes it for the registrations a sign-in by staff ID leaves behind: the name exactly HR's, and the number a
   number HR holds for that same staff member. It is handed to the owner to run on the live book, on the table every handset reads. It passes here only when:

     1. THE BOOK IS THE REAL ONE: the whole of db/schema.sql in a scratch database, and the file sent as ONE message, the way the SQL editor sends it.
     2. EVERY REGISTRATION ends with the staff ID a model written again in JavaScript gives it (the number read by the sign-in's own pnorm), and the answer's
        four numbers are the model's. The cases are listed beside the made-up people below.
     3. NOTHING ELSE CHANGED: every other column of every registration, and the whole registry, have the same checksum afterwards.
     4. A SECOND RUN marks nothing and says so.
     5. A BOOK WITHOUT THE COLUMN gets the column and the same marks.
     6. IT GIVES WAY TO THE CALL APP: with the table locked by somebody else it gives up inside its two seconds and changes nothing.
     7. WHAT IT MARKED IS WHO THE REPORT THEN NAMES: staffOfRow (api/_lib/call-core.js) finds each marked registration's staff member, and the name is the
        registration's own.
     8. EVERY ONE of the deliberate breaks below changes the outcome, or is refused.

       PGHOST=/var/run/postgresql PGPORT=5432 PGUSER=postgres node tools/db-checks/staff-id-marks.mjs

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did what it says. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const FILE = rd('db/RUN-ME-102-mark-staff-id-sign-ins.sql');
const DB = 'hope_staff_id_marks_check';
const psql = (args, input) => execFileSync('psql', ['-X', '-q', '-At', '-F', ' | ', ...args], { input, env: process.env, encoding: 'utf8', maxBuffer: 1 << 24, stdio: ['pipe', 'pipe', 'pipe'] });
const sh = (sql, db = DB) => psql(['-v', 'ON_ERROR_STOP=1', '-d', db, '-f', '-'], sql);
/** The file as the SQL editor sends it: the whole text in ONE message. Its answer is the last statement's row. */
const asEditor = (text, db = DB) => { try { return { out: psql(['-d', db, '-c', text]).trim() }; } catch (e) { return { err: String(e.stderr || e.message || e) }; } };
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); };

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { pnorm, staffIndex, staffOfRow } = await import(ROOT + '/api/_lib/call-core.js');
const { LOST_ROLE } = await import(ROOT + '/api/_lib/lost-phone.js');
const K = v => String(v == null ? '' : v).trim().toUpperCase();

/* THE BOOK. Every name and number is made up. [staff ID, name, phone, phone2, status] */
const REG = [
  ['S01/2026', 'AMBELE KITWANA', '0711000001', null, 'Active'],
  ['S02/2026', 'BARAKA JOHN', '+255 711 000 002', '0755 000 002', 'Active'],       // two numbers, written two ways
  ['S03/2026', 'CHAUSIKU PETER', '255711000003', null, 'Inactive'],                // left since: still herself
  ['S04/2026', 'DAUDI ALLY', '0711000004', null, 'Active'],                        // filed twice, both Active:
  ['S05/2026', 'DAUDI ALLY', '0711000004', null, 'Active'],                        //   never chosen between
  ['S06/2026', 'ESTER MUSA', '0711000006', null, 'Active'],                        // filed twice, one switched off:
  ['S07/2026', 'ESTER MUSA', null, '0711000006', 'Inactive'],                      //   the Active one signs in
  ['S08/2026', 'FATUMA SAID', '0711000008', null, 'Inactive'],                     // filed twice, both switched off:
  ['S09/2026', 'FATUMA SAID', '0711000008', null, 'inactive'],                     //   never chosen between
  ['S10/2026', 'GODFREY LEO', '0711000010', null, 'Active'],                       // his number is registered under another name
  ['S11/2026', 'HALIMA OMARI', '0711000011', null, 'Active'],                      // her name is registered under another number
  ['S12/2026', 'ISSA JUMA', '0711000012', null, 'Active'],                         // a LEADER's registration carries his name and number
  ['S13/2026', 'JOYCE PAUL', '0711000013', null, 'Active'],                        // her registration already carries a staff ID
  ['S14/2026', 'KHAMIS ALI', '0711000014', null, 'Active'],                        // typed in small letters with blanks round it: the same name
  ['S15/2026', 'LUCY MOSHI', '0711000015', null, 'Active'],                        // typed with two blanks inside: NOT the same name
  ['S16/2026', 'MUSA BAKARI', '', null, 'Active'],                                 // HR holds no number for him
  ['S17/2026', 'NEEMA DAUDI', '0711000017', null, 'Active'],                       // her number is on a LOST PHONE's handset
  ['S18/2026', 'OMARI SAID', '0711000018', null, 'Active'],                        // his registration carries an EMPTY staff ID
  ['S19/2026', '   ', '0711000019', null, 'Active'],                               // a record with no name is nobody
  ['S20/2026', 'PENDO ELIAS', '0711-000-020', null, 'ACTIVE '],                    // dashes in the number, the status in capitals
  ['S21/2026', 'RAJABU ISSA', '0711000021', null, 'Inactive'],                     // the only record, switched off since he signed in
  ['S22/2026', 'SALMA JOHN', '0711000022', '+255711000022', 'Active'],             // the same number in both boxes: still one person
  ['S23/2026', 'TATU SHORT', '25571100023', null, 'Active'],                       // a short number behind 255
  ['S24/2026', 'UPENDO SHORT', '071100024', null, 'Active'],                       // a short number behind a zero
  ['S25/2026', 'VICTOR LONG', '00255711000025', null, 'Active'],                   // zeros in front of the country code
];
/* [user id, name, phone as stored, staff ID, is leader, role] */
const USERS = [
  ['u01', 'AMBELE KITWANA', pnorm('0711000001'), null, false, 'OFFICER'],
  ['u02a', 'BARAKA JOHN', pnorm('0711000002'), null, false, 'OFFICER'],
  ['u02b', 'BARAKA JOHN', pnorm('0755000002'), null, false, 'OFFICER'],
  ['u03', 'CHAUSIKU PETER', pnorm('0711000003'), null, false, 'OFFICER'],
  ['u04', 'DAUDI ALLY', pnorm('0711000004'), null, false, 'OFFICER'],
  ['u06', 'ESTER MUSA', pnorm('0711000006'), null, false, 'OFFICER'],
  ['u08', 'FATUMA SAID', pnorm('0711000008'), null, false, 'OFFICER'],
  ['u10', 'BABA GODI', pnorm('0711000010'), null, false, 'OFFICER'],
  ['u11', 'HALIMA OMARI', pnorm('0799000011'), null, false, 'OFFICER'],
  ['u12', 'ISSA JUMA', pnorm('0711000012'), null, true, 'MANAGER'],
  ['u13', 'JOYCE PAUL', pnorm('0711000013'), 'OTHER/1', false, 'OFFICER'],
  ['u14', '  khamis ali ', '0711000014', null, false, 'OFFICER'],                  // and its number stored as it was typed
  ['u15', 'LUCY  MOSHI', pnorm('0711000015'), null, false, 'OFFICER'],
  ['u16', 'MUSA BAKARI', '', null, false, 'OFFICER'],
  ['u17', 'NEEMA DAUDI', pnorm('0711000017'), null, false, LOST_ROLE],
  ['u18', 'OMARI SAID', pnorm('0711000018'), '', false, 'OFFICER'],
  ['u19', '', pnorm('0711000019'), null, false, 'OFFICER'],
  ['u20', 'PENDO ELIAS', pnorm('0711000020'), null, false, null],
  ['u21', 'RAJABU ISSA', pnorm('0711000021'), null, false, 'OFFICER'],
  ['u22', 'SALMA JOHN', pnorm('0711000022'), null, false, 'OFFICER'],
  ['u23', 'TATU SHORT', pnorm('25571100023'), null, false, 'OFFICER'],
  ['u24', 'UPENDO SHORT', pnorm('071100024'), null, false, 'OFFICER'],
  ['u25', 'VICTOR LONG', pnorm('00255711000025'), null, false, 'OFFICER'],
  ['u99', 'TYPED NAME', pnorm('0799000099'), null, false, 'OFFICER'],
];
const q = s => (s == null ? 'null' : "'" + String(s).replace(/'/g, "''") + "'");
const FIXTURE = 'insert into staff_registry (id, name, phone, phone2, status) values ' + REG.map(r => '(' + r.map(q).join(', ') + ')').join(', ') + ';\n'
  + 'insert into call_users (user_id, name, phone, staff_id, is_leader, role) values ' + USERS.map(u => '(' + [q(u[0]), q(u[1]), q(u[2]), q(u[3]), u[4] ? 'true' : 'false', q(u[5])].join(', ') + ')').join(', ') + ';\n';

/* THE MODEL: the file's rule written again, with the sign-in's own reading of a number. */
function model() {
  const hr = [];
  for (const [id, name, phone, phone2, status] of REG) {
    if (!String(id || '').trim() || !String(name || '').trim()) continue;
    for (const ph of [phone, phone2]) { const p = pnorm(ph); if (p) hr.push({ id, nm: K(name), act: K(status) !== 'INACTIVE', ph: p }); }
  }
  const marks = {}; let two = 0, without = 0, already = 0;
  for (const [uid, name, phone, staffId, leader, role] of USERS) {
    const has = String(staffId == null ? '' : staffId).trim() !== '';
    if (has) { already++; marks[uid] = staffId; continue; }
    const officer = leader !== true && K(role) !== K(LOST_ROLE);
    marks[uid] = staffId;
    if (!officer) continue;
    without++;
    const fits = hr.filter(h => h.ph === pnorm(phone) && h.nm === K(name));
    if (!fits.length) continue;
    const act = [...new Set(fits.filter(h => h.act).map(h => h.id))], off = [...new Set(fits.filter(h => !h.act).map(h => h.id))];
    const id = act.length === 1 ? act[0] : (act.length === 0 && off.length === 1 ? off[0] : null);
    if (id) marks[uid] = id; else two++;
  }
  const marked = USERS.filter(u => marks[u[0]] !== u[3]).length;
  return { marks, answer: [marked, already, two, without - marked].join(' | ') };
}
const M = model();
/* THE SAME, WORKED OUT BY HAND, so that the model is not the only witness: who is marked with what, and the four numbers. */
const BY_HAND = { u01: 'S01/2026', u02a: 'S02/2026', u02b: 'S02/2026', u03: 'S03/2026', u06: 'S06/2026', u14: 'S14/2026', u18: 'S18/2026', u20: 'S20/2026', u21: 'S21/2026',
  u22: 'S22/2026', u23: 'S23/2026', u24: 'S24/2026', u25: 'S25/2026' };
const marksOfModel = Object.fromEntries(USERS.filter(u => M.marks[u[0]] !== u[3]).map(u => [u[0], M.marks[u[0]]]));
check(JSON.stringify(marksOfModel) === JSON.stringify(BY_HAND), 'the model marks the thirteen registrations worked out by hand, each with the staff ID worked out by hand');
check(M.answer === '13 | 1 | 2 | 8', 'and its four numbers are the ones worked out by hand: 13 marked, 1 already marked, 2 that fit two HR records, 8 officers still without (' + M.answer + ')');

const ROWS = `select coalesce(json_agg(json_build_object('u', user_id, 's', staff_id) order by user_id), '[]') from call_users;`;
const SUMS = `select (select md5(string_agg(md5((to_jsonb(u) - 'staff_id')::text), '|' order by user_id)) from call_users u) || ' ' || (select md5(string_agg(t::text, '|' order by id)) from staff_registry t);`;
const fresh = (dropCol) => {
  sh(`drop database if exists ${DB};`, 'postgres'); sh(`create database ${DB};`, 'postgres');
  sh(rd('db/schema.sql')); sh(FIXTURE);
  if (dropCol) sh('alter table call_users drop column staff_id;');
};
const marksNow = () => Object.fromEntries(JSON.parse(sh(ROWS).trim()).map(r => [r.u, r.s]));
const sameMarks = (a, b) => USERS.every(u => (a[u[0]] == null ? null : a[u[0]]) === (b[u[0]] == null ? null : b[u[0]]));

/* 1 to 4: the run, and the run again */
fresh(false);
const sumsBefore = sh(SUMS).trim();
const first = asEditor(FILE);
check(!first.err, 'the file runs as ONE message, the way the SQL editor sends it' + (first.err ? ': ' + first.err.slice(0, 300) : ''));
check(first.out === M.answer, 'its answer is the model\'s: marked now, already marked before, fits two HR records and left, officers still without (' + first.out + ')');
check(sameMarks(marksNow(), M.marks), 'every registration ends with the staff ID the model gives it, and no other');
check(sh(SUMS).trim() === sumsBefore, 'nothing else changed: every other column of every registration, and the whole registry, are as they were');
const second = asEditor(FILE);
check(second.out === ['0', String(13 + 1), '2', '8'].join(' | '), 'a second run marks nothing and says so (' + second.out + ')');
check(sameMarks(marksNow(), M.marks) && sh(SUMS).trim() === sumsBefore, 'and changes nothing');

/* 7: what was marked is who the report names */
const ix = staffIndex(REG.map(([id, name, phone, phone2, status]) => ({ id, name, phone, phone2, status })));
const after = marksNow();
check(USERS.filter(u => marksOfModel[u[0]]).every(u => { const s = staffOfRow(ix, { staff_id: after[u[0]], name: u[1] }); return s && K(s.name) === K(u[1]); }),
  'each marked registration is found by the report\'s own resolver, and the staff member\'s name is the registration\'s own');

/* 5: a book that never had the column */
fresh(true);
const noCol = asEditor(FILE);
const expectNoCol = { ...M.marks, u13: 'S13/2026' };   // with no column nobody carried an ID: JOYCE is marked like anybody (her name and number are HR's)
check(!noCol.err && noCol.out === '14 | 0 | 2 | 8', 'a book without the staff ID column gets the column and the marks (' + (noCol.out || noCol.err.slice(0, 200)) + ')');
check(sameMarks(marksNow(), expectNoCol), 'and every registration there ends as the rule says');

/* 6: it gives way. Somebody else holds the table for six seconds; the file must give up inside its two and change nothing. */
fresh(false);
const sumsFree = sh(SUMS).trim();          // of THIS scratch book: a fresh one stamps its rows with its own clock
const holder = spawn('psql', ['-X', '-q', '-d', DB, '-c', 'begin; lock table call_users in access exclusive mode; select pg_sleep(6); commit;'], { env: process.env, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 1200));
const t0 = Date.now();
const blocked = asEditor(FILE);
const waited = Date.now() - t0;
check(!!blocked.err && /lock timeout/i.test(blocked.err) && waited < 4500, 'with the table held by somebody else it gives up inside its two seconds (' + waited + ' ms): ' + String(blocked.err || blocked.out).trim().split('\n')[0].slice(0, 120));
await new Promise(r => holder.on('exit', r));
check(sameMarks(marksNow(), Object.fromEntries(USERS.map(u => [u[0], u[3]]))) && sh(SUMS).trim() === sumsFree, 'and it changed nothing: no mark, no column of any registration');
check(asEditor(FILE).out === M.answer, 'run again once the table is free, it does its work');

/* 8: THE DELIBERATE BREAKS. Each is one edit of the file; the outcome (the answer and every registration's staff ID) must differ from the right one, or the run must be refused. */
const one = (s, a, b) => { const n = s.split(a).length - 1; if (n < 1) throw new Error('break not applicable: ' + a.slice(0, 60)); return s.split(a).join(b); };
const PN_HR = "right(regexp_replace(regexp_replace(regexp_replace(coalesce(h.ph, ''), '[^0-9]', '', 'g'), '^255', ''), '^0+', ''), 9)";
const PN_U = "right(regexp_replace(regexp_replace(regexp_replace(coalesce(u.phone, ''), '[^0-9]', '', 'g'), '^255', ''), '^0+', ''), 9)";
const BREAKS = [
  ['the name is not compared', s => one(s, ' and hr.nm = upper(btrim(u.name))', '')],
  ['the number is not compared', s => one(s, "hr.ph = " + PN_U + ' and ', '')],
  ['a leader is marked', s => one(s, ' and u.is_leader is not true and upper', ' and upper')],
  ['a lost phone is marked', s => one(s, " and upper(btrim(coalesce(u.role, ''))) <> 'SIMU IMEPOTEA' group by", ' group by')],
  ['a registration that already carries a staff ID is written over', s => one(one(s, "where btrim(coalesce(u.staff_id, '')) = '' and u.is_leader", 'where u.is_leader'), " and btrim(coalesce(u.staff_id, '')) = '' returning 1", ' returning 1')],
  ['an empty staff ID is taken for a staff ID', s => one(one(s, "where btrim(coalesce(u.staff_id, '')) = '' and u.is_leader", 'where u.staff_id is null and u.is_leader'), " and btrim(coalesce(u.staff_id, '')) = '' returning 1", ' and u.staff_id is null returning 1')],
  ['two Active records: one of them is chosen', s => one(s, 'case when n_act = 1 then id_act', 'case when n_act >= 1 then id_act')],
  ['two Inactive records: one of them is chosen', s => one(s, 'when n_act = 0 and n_off = 1 then id_off', 'when n_act = 0 and n_off >= 1 then id_off')],
  ['an Inactive record is taken though an Active one fits', s => one(s, 'case when n_act = 1 then id_act when n_act = 0 and n_off = 1 then id_off end', 'case when n_off = 1 then id_off when n_off = 0 and n_act = 1 then id_act end')],
  ['a single Inactive record is never taken', s => one(s, ' when n_act = 0 and n_off = 1 then id_off end', ' end')],
  ['the second number HR holds is not read', s => one(s, '(values (s.phone), (s.phone2)) as h(ph)', '(values (s.phone)) as h(ph)')],
  ['HR\'s number keeps what is not a digit', s => one(s, PN_HR, one(PN_HR, "'[^0-9]', '', 'g'", "'[^0-9+ -]', '', 'g'"))],
  ['HR\'s number keeps its 255', s => one(s, PN_HR, one(PN_HR, "'^255', ''", "'^999', ''"))],
  ['HR\'s number keeps its leading zeros', s => one(s, PN_HR, one(PN_HR, "'^0+', ''", "'^9+', ''"))],
  ['HR\'s number is not cut to its last nine digits', s => one(s, PN_HR, PN_HR.replace(/^right\(/, '(').replace(/, 9\)$/, ')'))],
  ['the registration\'s number is not read as the sign-in reads it', s => one(s, PN_U, "coalesce(u.phone, '')")],
  ['a record with no name is somebody', s => one(s, " and btrim(coalesce(s.name, '')) <> '')", ')')],
  ['a number that is no number fits', s => one(s, "join hr on hr.ph <> '' and ", 'join hr on ')],
  ['the name is compared as typed, capitals and all', s => one(s, 'hr.nm = upper(btrim(u.name))', 'hr.nm = u.name')],
  ['the count of those still without forgets who was just marked', s => one(s, ' - (select count(*) from done) as officers_still_without', ' as officers_still_without')],
  ['the registrations that fit two records are not counted', s => one(s, '(select count(*) from pick where id is null) as fits_two_hr_records_left', '(select 0) as fits_two_hr_records_left')],
];
const right = { out: M.answer, marks: JSON.stringify(USERS.map(u => M.marks[u[0]] == null ? null : M.marks[u[0]])) };
for (const [name, edit] of BREAKS) {
  let broken; try { broken = edit(FILE); } catch (e) { check(false, 'break could not be built: ' + name + ' (' + e.message + ')'); continue; }
  fresh(false);
  const r = asEditor(broken);
  const now = r.err ? null : JSON.stringify(USERS.map(u => { const v = marksNow()[u[0]]; return v == null ? null : v; }));
  check(!!r.err || r.out !== right.out || now !== right.marks, 'break caught: ' + name);
}
/* and two breaks that only another state of the book can show */
{ fresh(true); const r = asEditor(one(FILE, 'alter table public.call_users add column if not exists staff_id text;\n', ''));
  check(!!r.err, 'break caught: the column is not added (a book without it is refused: ' + String(r.err || '').trim().split('\n')[0].slice(0, 90) + ')'); }
{ fresh(false);
  const h2 = spawn('psql', ['-X', '-q', '-d', DB, '-c', 'begin; lock table call_users in access exclusive mode; select pg_sleep(5); commit;'], { env: process.env, stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 1200));
  const t1 = Date.now(); const r = asEditor(one(FILE, "set local lock_timeout = '2s';\n", '')); const w = Date.now() - t1;
  await new Promise(r2 => h2.on('exit', r2));
  check(!r.err && w > 3000, 'break caught: without its two-second limit it waits behind the lock for as long as it is held (' + w + ' ms), with every handset queued behind it'); }

sh(`drop database if exists ${DB};`, 'postgres');
console.log(failed ? '\n' + failed + ' check(s) FAILED' : '\nall checks passed');
process.exit(failed ? 1 : 0);
