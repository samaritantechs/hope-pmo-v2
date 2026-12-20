/* A LEADER'S PHONE REGISTRATION CARRIES THE NAME ON THE LEADER'S ACCESS CODE -- db/RUN-ME-119 (docs/HANDOFF.md Part 242).

   From 15 to 20 Dec 2026 a leader who signed in to HOPE Calls with a staff ID had HR's spelling of the name written on the
   registration (call_users.name), and that name is the key the phone finds a leader by. The server no longer writes it
   (call-core.js register); RUN-ME-119 puts the access code's name back on the registrations that already carry the other one,
   and on the call logs those phones synced under HR's spelling in the meantime (a call log carries the name its registration had
   when it was synced, and the call boards add a person up by that name).

   It passes here only when, on a scratch database made from the whole of db/schema.sql:
     1. a leader's registration whose staff ID is on exactly ONE access code gets that code's name, and nothing else of the row moves;
     2. a registration that already carries the code's name (in any case, with other blanks around it) is not written;
     3. an officer's registration, a lost phone's, a leader's with no staff ID, and one whose staff ID is on two codes or on none
        are left exactly as they are, and the three counts it prints are the ones worked out by hand;
     4. a lost phone's CODE never lends its name, and it prints no name and no access code;
     5. a call log gets the code's name only when it belongs to such a registration, is dated 15 Dec 2026 or later AND carries exactly
        the registry's name of that registration's staff ID: an officer's logs (which carry the registry's name by design), a lost
        phone's, another name's, an earlier day's and a staff ID the registry does not hold are left; nothing but the name moves;
     6. a second run changes nothing;
     7. every one of the deliberate breaks below changes what it prints or what it leaves.

       sudo -u postgres env PGHOST=/var/run/postgresql PGPORT=5432 PGUSER=postgres node tools/db-checks/leader-reg-names.mjs

   db/RUN-ME-120 (read-only: the registrations RUN-ME-119 left, one row each) is checked at the foot of this file, on the same book.

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Every name, ID and code below is made up. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const FILE = rd('db/RUN-ME-119-leader-registrations-keep-the-code-name.sql');
const DB = 'hope_leader_reg_names_check';
const SEP = '\x1f';
const sh = (sql, db, one) => execFileSync('psql', ['-X', '-q', '-At', '-F', SEP, '-v', 'ON_ERROR_STOP=1', ...(one ? ['--single-transaction'] : []), '-d', db, '-f', '-'],
  { input: sql, env: process.env, encoding: 'utf8', maxBuffer: 1 << 24, stdio: ['pipe', 'pipe', 'pipe'] });
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); };

/* [user_id, name, role, is_leader, staff_id]  ->  the name it must carry afterwards */
const REGS = [
  ['U01', 'ZAINABU HAMISI MWINYI', 'GMO', true, 'ZH/8001/2026', 'ZAINABU'],                 // HR's spelling on it: the code's name comes back
  ['U02', 'ZAINABU HAMISI MWINYI', 'GMO', true, ' zh/8001/2026 ', 'ZAINABU'],              // her second handset, the ID typed in small letters
  ['U03', 'KASSIM JUMA', 'MANAGER', true, 'KJ/8002/2026', 'KASSIM JUMA'],                   // already the code's name: not written
  ['U04', ' kassim  juma', 'MANAGER', true, 'KJ/8002/2026', 'KASSIM JUMA'],                // two blanks INSIDE the name: the phone's own test (trim, capitals) calls that another name, so it is put back
  ['U05', 'kassim juma ', 'MANAGER', true, 'KJ/8002/2026', 'kassim juma '],                // the same name in small letters with a blank after it: not written
  ['U06', 'OFISA WA TIMU', 'OFFICER', false, 'OT/8003/2026', 'OFISA WA TIMU'],              // an officer: never touched, even though a code carries the ID
  ['U07', 'MTU WA SIMU (SIMU IMEPOTEA)', 'SIMU IMEPOTEA', true, 'ZH/8001/2026', 'MTU WA SIMU (SIMU IMEPOTEA)'],   // a lost phone: never touched
  ['U08', 'HALIMA SAIDI OMARI', 'GMO', true, 'HS/8004/2026', 'HALIMA SAIDI OMARI'],         // the staff ID is on TWO codes: left, and counted
  ['U09', 'NURU ISSA BAKARI', 'OPM', true, 'NI/8005/2026', 'NURU ISSA BAKARI'],             // the staff ID is on no code: left, and counted
  ['U10', 'KIONGOZI BILA ID', 'GMO', true, null, 'KIONGOZI BILA ID'],                       // a leader with no staff ID: not counted
  ['U11', 'SALMA RASHIDI KOMBO', 'GMO', true, 'SR/8006/2026', 'SALMA RASHIDI KOMBO'],       // the only code with her ID is a LOST phone's: left, and counted
  ['U12', 'YUSUFU ALLY MSUYA', 'GMO', true, 'YA/8007/2026', 'YUSUFU ALLY MSUYA'],           // the one code with his ID has an EMPTY name: no code to take a name from: left, and counted
  ['U13', 'BAKARI OMARI SELEMANI', 'GMO', true, 'BO/8008/2026', 'BAKARI'],                  // one named code carries his ID, the REGISTRY does not hold it: the name comes back, his logs are left
  ['U14', 'JINA LA ZAMANI', 'GMO', true, 'XX/8009/2026', 'MWENYE JINA'],                    // the registry holds his ID with a BLANK name: the name comes back, a log with no name is left
];
/* the registry: [id, name]. KASSIM's registry name IS his code's name; BO/8008/2026 is in no record; one record has a blank name */
const STAFF = [
  ['ZH/8001/2026', 'ZAINABU HAMISI MWINYI'], ['KJ/8002/2026', 'KASSIM JUMA'], ['OT/8003/2026', 'OFISA WA TIMU'],
  ['HS/8004/2026', 'HALIMA SAIDI OMARI'], ['NI/8005/2026', 'NURU ISSA BAKARI'], ['SR/8006/2026', 'SALMA RASHIDI KOMBO'],
  ['YA/8007/2026', 'YUSUFU ALLY MSUYA'], ['XX/8009/2026', '   '],
];
/* the call logs: [id, user_id, officer, call_date]  ->  the officer name it must carry afterwards */
const LOGS = [
  ['L01', 'U01', 'ZAINABU HAMISI MWINYI', '2026-12-18', 'ZAINABU'],                 // synced under the registry's name: the code's name
  ['L02', 'U01', ' zainabu hamisi mwinyi ', '2026-12-19', 'ZAINABU'],              // the same name in small letters with blanks around it
  ['L03', 'U01', 'ZAINABU', '2026-12-19', 'ZAINABU'],                               // already the code's name: not written, not counted
  ['L04', 'U01', 'ZAINABU HAMISI MWINYI', '2026-12-14', 'ZAINABU HAMISI MWINYI'],   // the day before the window: left
  ['L05', 'U01', 'MTU MWINGINE', '2026-12-18', 'MTU MWINGINE'],                     // another name on her registration: left
  ['L06', 'U02', 'ZAINABU HAMISI MWINYI', '2026-12-15', 'ZAINABU'],                 // her second handset, the first day of the window
  ['L07', 'U03', 'KASSIM JUMA', '2026-12-18', 'KASSIM JUMA'],                       // the registry's name IS the code's: not written, not counted
  ['L08', 'U06', 'OFISA WA TIMU', '2026-12-18', 'OFISA WA TIMU'],                   // an OFFICER's log carries the registry's name by design: left
  ['L09', 'U07', 'ZAINABU HAMISI MWINYI', '2026-12-18', 'ZAINABU HAMISI MWINYI'],   // a lost phone's log, even under her registry name: left
  ['L10', 'U08', 'HALIMA SAIDI OMARI', '2026-12-18', 'HALIMA SAIDI OMARI'],         // her staff ID is on two codes: left
  ['L11', 'U09', 'NURU ISSA BAKARI', '2026-12-18', 'NURU ISSA BAKARI'],             // on no code: left
  ['L12', 'U11', 'SALMA RASHIDI KOMBO', '2026-12-18', 'SALMA RASHIDI KOMBO'],       // only a lost phone's code: left
  ['L13', 'U12', 'YUSUFU ALLY MSUYA', '2026-12-18', 'YUSUFU ALLY MSUYA'],           // a code with no name: left
  ['L14', 'U13', 'BAKARI OMARI SELEMANI', '2026-12-18', 'BAKARI OMARI SELEMANI'],   // no registry record says this is the registry's name of his ID: left
  ['L15', 'U10', 'KIONGOZI BILA ID', '2026-12-18', 'KIONGOZI BILA ID'],             // a leader with no staff ID: left
  ['L16', 'U14', '', '2026-12-18', ''],                                             // a log with NO officer name, and a registry record with no name: a blank is no witness: left
];
/* [code, name, role, staff_id] */
const CODES = [
  ['CODEMARK1', 'ZAINABU', 'GMO', 'ZH/8001/2026'],
  ['CODEMARK2', 'KASSIM JUMA', 'MANAGER', 'kj/8002/2026'],
  ['CODEMARK3', 'MENEJA WA OFISA', 'MANAGER', 'OT/8003/2026'],
  ['CODEMARK4', 'HALIMA', 'GMO', 'HS/8004/2026'], ['CODEMARK5', 'HALIMA S', 'ADMIN', 'HS/8004/2026'],
  ['CODEMARK6', 'SALMA (SIMU IMEPOTEA)', 'SIMU IMEPOTEA', 'SR/8006/2026'],
  ['CODEMARK7', '   ', 'GMO', 'YA/8007/2026'],
  ['CODEMARK8', 'ASIYE NA ID', 'GMO', null],
  ['CODEMARK9', 'BAKARI', 'GMO', 'BO/8008/2026'],
  ['CODEMARK10', 'MWENYE JINA', 'GMO', 'XX/8009/2026'],
];
const q = v => v == null ? 'null' : "'" + String(v).replace(/'/g, "''") + "'";
const FIXTURE = [
  'insert into access_codes (code, name, role, staff_id) values ' + CODES.map(c => '(' + c.map(q).join(', ') + ')').join(', ') + ';',
  'insert into call_users (user_id, name, role, is_leader, staff_id, phone, device_id) values ' + REGS.map((r, i) => '(' + [q(r[0]), q(r[1]), q(r[2]), r[3], q(r[4]), q('07' + (10000000 + i)), q('DEV' + i)].join(', ') + ')').join(', ') + ';',
  'insert into staff_registry (id, name, role, zone, status) values ' + STAFF.map(r => '(' + [q(r[0]), q(r[1]), q('GMO'), q('PWANI'), q('Active')].join(', ') + ')').join(', ') + ';',
  'insert into call_logs (id, user_id, officer, team, phone, direction, call_date, duration, portfolio, outcome) values ' + LOGS.map((r, i) => '(' + [q(r[0]), q(r[1]), q(r[2]), q('KONGOWE'), q('07' + (20000000 + i)), q('OUT'), q(r[3]), 40 + i, 'true', q('CONNECTED')].join(', ') + ')').join(', ') + ';',
].join('\n');
const ALL = `select user_id, name, role, is_leader, coalesce(staff_id, '-'), phone, device_id from call_users order by user_id;`;
const CODESQ = `select md5(string_agg(a::text, '|' order by a.code)) from access_codes a;`;
const STAFFQ = `select md5(string_agg(s::text, '|' order by s.id)) from staff_registry s;`;
const LOGSQ = `select id, user_id, officer, team, phone, direction, call_date, duration, portfolio, outcome, synced_at from call_logs order by id;`;
/* ACROSS two builds of the scratch database nothing the database stamps by itself may be compared (synced_at is now() at the insert: with
   it in, every break below reads as caught whatever it does). This is the dump the breaks are judged by. */
const LOGSX = `select id, user_id, officer, team, phone, direction, call_date, duration, portfolio, outcome from call_logs order by id;`;
function fresh() {
  sh(`drop database if exists ${DB};`, 'postgres'); sh(`create database ${DB};`, 'postgres');
  sh(rd('db/schema.sql'), DB); sh(FIXTURE, DB);
}
const names = () => sh(`select user_id, name from call_users order by user_id;`, DB).split('\n').filter(Boolean).map(l => l.split(SEP));
const officers = () => sh(`select id, officer from call_logs order by id;`, DB).split('\n').filter(Boolean).map(l => l.split(SEP));

fresh();
const before = sh(ALL, DB), codes0 = sh(CODESQ, DB), staff0 = sh(STAFFQ, DB), logs0 = sh(LOGSQ, DB);
const out = sh(FILE, DB, true);
// eleven leader registrations carry a staff ID (U01-U05, U08, U09, U11-U14: not the officer, the lost phone or the leader with no ID);
// five names are put back (U01, U02, U04, U13, U14); four have no single named code (U08 two codes, U09 none, U11 a lost phone's code only, U12 a code with no name);
// three call logs get the code's name (L01, L02, L06)
const WANT = ['11', '5', '4', '3'].join(SEP);
check(out.trim() === WANT, 'the four counts are the ones worked out by hand (11 leader registrations with a staff ID, 5 names put back, 4 with no single named code, 3 call logs): ' + JSON.stringify(out.trim().split(SEP)));
const now = names();
let ok = true; const bad = [];
for (const r of REGS) { const n = now.find(x => x[0] === r[0]); if (!n || n[1] !== r[5]) { ok = false; bad.push(r[0] + ' is ' + JSON.stringify(n && n[1]) + ', wanted ' + JSON.stringify(r[5])); } }
check(ok, 'every registration carries the name it should' + (bad.length ? ': ' + bad.join('; ') : ''));
const strip = t => t.split('\n').map(l => { const c = l.split(SEP); c.splice(1, 1); return c.join(SEP); }).join('\n');
check(strip(sh(ALL, DB)) === strip(before), 'nothing but a name moved on any registration');
check(sh(CODESQ, DB) === codes0, 'no access code was changed');
check(sh(STAFFQ, DB) === staff0, 'no registry record was changed');
const offNow = officers();
let okL = true; const badL = [];
for (const r of LOGS) { const n = offNow.find(x => x[0] === r[0]); if (!n || n[1] !== r[4]) { okL = false; badL.push(r[0] + ' is ' + JSON.stringify(n && n[1]) + ', wanted ' + JSON.stringify(r[4])); } }
check(okL, 'every call log carries the officer name it should' + (badL.length ? ': ' + badL.join('; ') : ''));
const stripL = t => t.split('\n').map(l => { const c = l.split(SEP); c.splice(2, 1); return c.join(SEP); }).join('\n');
check(stripL(sh(LOGSQ, DB)) === stripL(logs0), 'nothing but the officer name moved on any call log');
check(!/CODEMARK|ZAINABU|KASSIM|HALIMA|BAKARI|MWENYE/.test(out), 'it prints no access code and no name');
const again = sh(FILE, DB, true), after1 = sh(ALL, DB), afterL = sh(LOGSQ, DB);
check(again.trim() === ['11', '0', '4', '0'].join(SEP), 'a second run puts nothing back: ' + JSON.stringify(again.trim().split(SEP)));
check(sh(ALL, DB) === after1 && sh(LOGSQ, DB) === afterL, 'and changes nothing');
// a leader who signed in again after the fix (the name already the code's) still has the earlier logs put right
{
  fresh();
  sh(`update call_users set name = 'ZAINABU' where user_id in ('U01', 'U02');`, DB);
  const o = sh(FILE, DB, true);
  check(o.trim() === ['11', '3', '4', '3'].join(SEP), 'a leader whose name is already back still has the logs of the days between put under it: ' + JSON.stringify(o.trim().split(SEP)));
  const off = officers();
  check(['L01', 'L02', 'L06'].every(id => (off.find(x => x[0] === id) || [])[1] === 'ZAINABU'), 'and those three logs carry the code name');
}
/* the judge of the breaks must itself hold still: two builds of the scratch database, the file run on each, must read the same */
{
  fresh(); const o1 = sh(FILE, DB, true), d1 = sh(ALL, DB) + '\n#\n' + sh(LOGSX, DB);
  fresh(); const o2 = sh(FILE, DB, true), d2 = sh(ALL, DB) + '\n#\n' + sh(LOGSX, DB);
  check(o1 === o2 && d1 === d2, 'two builds of the scratch database read the same after the file (so a break is caught by what it does, never by a time stamp)');
}

const good = (() => { fresh(); const o = sh(FILE, DB, true); return { o, all: sh(ALL, DB) + '\n#\n' + sh(LOGSX, DB) }; })();
const rep = (a, b) => s => s.includes(a) ? s.split(a).join(b) : s;
const BREAKS = [
  ['an officer is renamed too', rep("from call_users u where u.is_leader and nullif", "from call_users u where nullif")],
  ['a lost phone is renamed', rep(" and upper(btrim(coalesce(u.role, ''))) <> 'SIMU IMEPOTEA'),", "),")],
  ['a lost phone code lends its name', rep(" and upper(btrim(coalesce(a.role, ''))) <> 'SIMU IMEPOTEA'),", "),")],
  ['a staff ID on two codes takes one of the two names', rep("group by ac.sid having count(*) = 1)", "group by ac.sid)")],
  ['a code with no name lends it', rep(" and nullif(btrim(coalesce(a.name, '')), '') is not null and upper(btrim(coalesce(a.role", " and upper(btrim(coalesce(a.role")],
  ['a name that only differs in case is rewritten', rep("upper(btrim(coalesce(u.name, ''))) <> upper(btrim(one.code_name))", "coalesce(u.name, '') <> one.code_name")],
  ['the staff ID is compared as typed', rep("select u.user_id, upper(btrim(u.staff_id)) as sid", "select u.user_id, u.staff_id as sid")],
  ['nothing is written', rep("where u.user_id = lead.user_id and", "where false and u.user_id = lead.user_id and")],
  ['a log of an earlier day is renamed', rep(" and l.call_date >= date '2026-12-15'", "")],
  ['a log under any name is renamed', rep(" and upper(btrim(coalesce(l.officer, ''))) = hr.hr_key", "")],
  ['a log is renamed whoever synced it', rep("where l.user_id = lead.user_id and l.call_date", "where l.call_date")],
  ['a log already under the code name is written again', rep(" and hr.hr_key <> upper(btrim(one.code_name)) returning 1)", " returning 1)")],
  ['the registry name is compared as typed', rep("upper(btrim(coalesce(l.officer, ''))) = hr.hr_key", "coalesce(l.officer, '') = hr.hr_key")],
  ['a registry record with no name lends its blank', rep(" from staff_registry s where nullif(btrim(coalesce(s.name, '')), '') is not null)", " from staff_registry s)")],
  ['no call log is written', rep("where l.user_id = lead.user_id and", "where false and l.user_id = lead.user_id and")],
  ['the count of call logs is not printed', rep(", (select count(*) from logs) as call_logs_put_under_the_code_name", "")],
];
for (const [what, cut] of BREAKS) {
  const broken = cut(FILE);
  if (broken === FILE) { failed++; console.log('FAIL  break could not be built: ' + what); continue; }
  let caught = false;
  try { fresh(); const o = sh(broken, DB, true); caught = o !== good.o || (sh(ALL, DB) + '\n#\n' + sh(LOGSX, DB)) !== good.all; } catch (e) { caught = true; }
  check(caught, 'break caught: ' + what);
}
/* ---------------------------------------------------------------- db/RUN-ME-120: the read-only look at what RUN-ME-119 left
   On 20 Dec 2026 the owner's run of RUN-ME-119 answered 36 | 20 | 4 | 8062: four leader registrations carry a staff ID that no
   single named sign-in carries. RUN-ME-120 lists such registrations and says, for each, whether the phone still finds its sign-in
   by the name on the registration (leaderTeamsLive_ in call-core.js: exactly ONE access code of that name, trimmed, in capitals).
   It passes here only when every row it prints is the one worked out by hand, it changes nothing (it runs inside a READ ONLY
   transaction), it prints no access code, it lists exactly the registrations RUN-ME-119 counts as left, and every break below
   changes what it prints. */
{
  const LOOK = rd('db/RUN-ME-120-leader-registrations-left-read-only.sql');
  /* five more rows, for the answers the four left registrations of the fixture cannot give:
       U15  his staff ID is on no sign-in, but ONE sign-in carries his name (typed in small letters, a blank in front): the phone finds it
       U16  her staff ID is on two sign-ins and two sign-ins carry her name: the phone uses the teams kept at its last sign-in
       U17  an OFFICER whose staff ID is on no sign-in: an officer is never listed
       U18  a LOST phone whose staff ID is on two sign-ins: a lost phone is never listed */
  const EXTRA = [
    `insert into access_codes (code, name, role, staff_id) values ('CODEMARK11', 'REHEMA JUMA', 'MANAGER', null), ('CODEMARK12', 'PACHA MMOJA', 'GMO', 'PM/8011/2026'), ('CODEMARK13', 'pacha mmoja ', 'OPM', 'PM/8011/2026');`,
    `insert into call_users (user_id, name, role, is_leader, staff_id, phone, device_id, last_sync) values ('U15', ' rehema juma', 'MANAGER', true, 'RJ/8010/2026', '0719999915', 'DEV15', '2026-12-19 06:05:00+00'), ('U16', 'PACHA MMOJA', 'GMO', true, 'PM/8011/2026', '0719999916', 'DEV16', null), ('U17', 'OFISA MWINGINE', 'OFFICER', false, 'OM/8012/2026', '0719999917', 'DEV17', null), ('U18', 'MTU WA PILI (SIMU IMEPOTEA)', 'SIMU IMEPOTEA', true, 'HS/8004/2026', '0719999918', 'DEV18', null);`,
  ].join('\n');
  const build = () => { fresh(); sh(EXTRA, DB); return sh(FILE, DB, true); };   // RUN-ME-119 first, as on the owner's book
  const left119 = build().trim().split(SEP)[2];
  const dump = () => sh(ALL, DB) + '\n#\n' + sh(CODESQ, DB) + '\n#\n' + sh(STAFFQ, DB) + '\n#\n' + sh(LOGSQ, DB);
  const before120 = dump();
  const out120 = sh(LOOK, DB, true);
  const got = out120.split('\n').filter(Boolean).map(l => l.split(SEP));
  const NOT = 'the phone does NOT find its sign-in: the leader signs out of HOPE Calls and signs in again';
  const WANT120 = [
    [' rehema juma', 'MANAGER', 'RJ/8010/2026', 'not in the registry', '19 Dec 09:05', 'none', '1', 'the phone finds its sign-in: nothing to do'],
    ['HALIMA SAIDI OMARI', 'GMO', 'HS/8004/2026', 'HALIMA SAIDI OMARI', 'never', '2: HALIMA / GMO, HALIMA S / ADMIN', '0', NOT],
    ['NURU ISSA BAKARI', 'OPM', 'NI/8005/2026', 'NURU ISSA BAKARI', 'never', 'none', '0', NOT],
    ['PACHA MMOJA', 'GMO', 'PM/8011/2026', 'not in the registry', 'never', '2: PACHA MMOJA / GMO, pacha mmoja  / OPM', '2', 'more than one sign-in carries this name: the phone uses the teams kept at its last sign-in'],
    ['SALMA RASHIDI KOMBO', 'GMO', 'SR/8006/2026', 'SALMA RASHIDI KOMBO', 'never', 'none', '0', NOT],
    ['YUSUFU ALLY MSUYA', 'GMO', 'YA/8007/2026', 'YUSUFU ALLY MSUYA', 'never', 'none', '0', NOT],
  ];
  check(JSON.stringify(got) === JSON.stringify(WANT120), 'RUN-ME-120: every row it prints is the one worked out by hand' + (JSON.stringify(got) === JSON.stringify(WANT120) ? '' : '\n        printed ' + JSON.stringify(got) + '\n        wanted  ' + JSON.stringify(WANT120)));
  check(String(got.length) === left119, 'RUN-ME-120 lists exactly the registrations RUN-ME-119 counts as left: ' + got.length + ' rows, ' + left119 + ' counted');
  check(dump() === before120, 'RUN-ME-120 changes nothing: every registration, access code, registry record and call log is the same afterwards');
  let ro = true, roErr = '';
  try { sh('begin read only;\n' + LOOK + '\ncommit;', DB); } catch (e) { ro = false; roErr = String(e.stderr || e.message).split('\n')[0]; }
  check(ro, 'RUN-ME-120 runs inside a READ ONLY transaction' + (roErr ? ': ' + roErr : ''));
  check(!/CODEMARK/.test(out120), 'RUN-ME-120 prints no access code');
  check((() => { build(); return sh(LOOK, DB, true) === out120; })(), 'two builds of the scratch database print the same (the judge of its breaks holds still)');
  const BREAKS120 = [
    ['an officer is listed', rep("from call_users u where u.is_leader and nullif", "from call_users u where nullif")],
    ['a lost phone is listed', rep(" and upper(btrim(coalesce(u.role, ''))) <> 'SIMU IMEPOTEA'),", "),")],
    ['a lost phone code counts as a sign-in', rep(" and upper(btrim(coalesce(a.role, ''))) <> 'SIMU IMEPOTEA'),", "),")],
    ['a code with no name counts as a sign-in', rep(" where nullif(btrim(coalesce(a.name, '')), '') is not null and upper", " where upper")],
    ['the registrations RUN-ME-119 settled are listed too', rep(" where one.sid is null),", "),")],
    ['a staff ID on two sign-ins is called settled', rep("group by ac.sid having count(*) = 1)", "group by ac.sid)")],
    ['the name on the phone is compared as typed', rep("upper(btrim(coalesce(a.name, ''))) = lft.nkey", "coalesce(a.name, '') = lft.nkey")],
    ['the staff ID is compared as typed', rep("upper(btrim(u.staff_id)) as sid", "u.staff_id as sid")],
    ['two sign-ins of one name are called one', rep("case when x.n_name = 1 then", "case when x.n_name >= 1 then")],
    ['no sign-in of the name is called found', rep("when x.n_name = 0 then 'the phone does NOT find", "when x.n_name < 0 then 'the phone does NOT find")],
    ['the time is not East Africa time', rep(" at time zone 'Africa/Dar_es_Salaam'", " at time zone 'UTC'")],
    ['the sign-ins that carry the staff ID are not named', rep("else x.n_sid || ': ' || x.sid_names end", "else x.n_sid || '' end")],
    ['the registry name is not printed', rep("coalesce(nullif(btrim(x.hr_name), ''), 'not in the registry')", "'not in the registry'")],
  ];
  for (const [what, cut] of BREAKS120) {
    const broken = cut(LOOK);
    if (broken === LOOK) { failed++; console.log('FAIL  break could not be built: ' + what); continue; }
    let caught = false;
    try { build(); caught = sh(broken, DB, true) !== out120; } catch (e) { caught = true; }
    check(caught, 'RUN-ME-120 break caught: ' + what);
  }
}
sh(`drop database if exists ${DB};`, 'postgres');
console.log(failed ? `\n${failed} FAILED` : '\nall checks passed');
process.exit(failed ? 1 : 0);
