/* THE GMO CODES LINKED TO THEIR HR RECORDS -- db/RUN-ME-118 (docs/HANDOFF.md Part 242).

     "the right names are from hr staff data"                                   -- the owner, 13 Dec 2026
     "GMOs already have zones from access codes, just ask them thir missing pieces"   -- the owner, 15 Dec 2026

   On 20 Dec the owner ran db/RUN-ME-116 (read-only): of the sixteen GMO access codes five carry the exact name of
   an HR record, four had been linked by the GMOs themselves (the staff ID typed on the Dashboard card), and seven
   carry a first name, or two names of three, that only ONE GMO record of the code's own zone fits. RUN-ME-118 is
   the block that writes those links and then brings the HR record into line with the code. It decides who a person
   IS, so it is held here to the one thing such a file must never do: choose.

   It passes here only when:
     1. THE BOOK IS THE REAL ONE: the whole of db/schema.sql plus the real zone migration, in a scratch database,
        and the file is run as ONE transaction, the way the SQL editor runs a script.
     2. EVERY ROW IT PRINTS, AND EVERY CELL IT LEAVES, IS THE ONE WORKED OUT BY HAND for thirty-eight made-up cases,
        one for each state a code and a record can be in (the list is SC below: each says what it is for).
     3. IT PRINTS NO ACCESS CODE: every code of the book is a marker word, and no marker is in what it prints.
     4. IT TOUCHES NOTHING ELSE: a code that is not a GMO's, the teams table and every staff record it did not
        name are the same afterwards, column for column.
     5. A SECOND RUN CHANGES NOTHING and writes no log row.
     6. THE UNDO AT ITS FOOT puts every code and every record back.
     7. EVERY ONE of the deliberate breaks below changes what it prints or what it leaves.

       sudo -u postgres env PGHOST=/var/run/postgresql PGPORT=5432 PGUSER=postgres node tools/db-checks/gmo-link.mjs

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did
   what it says. Every name, staff ID and code below is made up for this check. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = p => fs.readFileSync(ROOT + '/' + p, 'utf8');
const FILE = rd('db/RUN-ME-118-link-gmo-codes-to-hr-records.sql');
const DB = 'hope_gmo_link_check';
const SEP = '\x1f';
const sh = (sql, db, one) => execFileSync('psql', ['-X', '-q', '-At', '-F', SEP, '-v', 'ON_ERROR_STOP=1', ...(one ? ['--single-transaction'] : []), '-d', db, '-f', '-'],
  { input: sql, env: process.env, encoding: 'utf8', maxBuffer: 1 << 24, stdio: ['pipe', 'pipe', 'pipe'] });
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('FAIL  ' + what); } else console.log('ok    ' + what); };
const q = v => v == null ? 'null' : "'" + String(v).replace(/'/g, "''") + "'";

/* THE BOOK. One zone and one team for each case (ZONE <WORD>, TIMU <WORD>), so that "the only GMO record of the
   zone" is judged inside the case and nowhere else. `code` is the GMO's access code (its `sid` is a staff ID the
   GMO typed already); `regs` are HR records [id, name, role, zone, status]; `want` is the row the file must print
   [staff_id, name_in_registry, link, registry, note]; `after` is what must be on the code and on each record. */
const Z = w => 'ZONE ' + w, T = w => 'TIMU ' + w;
const L_EXACT = 'LINKED NOW: exact name', L_RULE = 'LINKED NOW: the only GMO record of the zone with this name', L_HAD = 'ALREADY LINKED';
const AS_IS = 'role and zone as on the sign-in', LEFT = 'left as it is';
const SC = [
  { w: 'AJABU', what: 'linked already, the record is a GMO of the zone: nothing to do',
    code: { name: 'KIPENZI MALAIKA', sid: 'KM/9001/2026' }, regs: [['KM/9001/2026', 'KIPENZI JUMBE MALAIKA', 'GMO', Z('AJABU'), 'Active']],
    want: ['KM/9001/2026', 'KIPENZI JUMBE MALAIKA', L_HAD, AS_IS, ''], after: { sid: 'KM/9001/2026', regs: { 'KM/9001/2026': ['GMO', Z('AJABU')] } } },
  { w: 'BUSARA', what: 'linked already, a GMO record filed under an old zone: the zone follows the code',
    code: { name: 'TUMAINI REHANI', sid: 'TR/9002/2026' }, regs: [['TR/9002/2026', 'TUMAINI REHANI KISIMA', 'GMO - KUUKUU', 'ZONE YA ZAMANI', 'Active']],
    want: ['TR/9002/2026', 'TUMAINI REHANI KISIMA', L_HAD, 'ZONE NOW ZONE BUSARA, was ZONE YA ZAMANI', ''], after: { sid: 'TR/9002/2026', regs: { 'TR/9002/2026': ['GMO - KUUKUU', Z('BUSARA')] } } },
  { w: 'CHANZO', what: 'linked already, a record of the zone still filed as a manager: the role follows the code',
    code: { name: 'SHABANI MTEMI', sid: 'SM/9003/2026' }, regs: [['SM/9003/2026', 'SHABANI MTEMI KAZIMOTO', 'Manager - CHANZO', Z('CHANZO'), 'Active']],
    want: ['SM/9003/2026', 'SHABANI MTEMI KAZIMOTO', L_HAD, 'ROLE NOW GMO, was Manager - CHANZO', ''], after: { sid: 'SM/9003/2026', regs: { 'SM/9003/2026': ['GMO', Z('CHANZO')] } } },
  { w: 'DARAJA', what: 'linked already, the record agrees on neither the role nor the zone: nothing is changed on it, and the row says LOOK',
    code: { name: 'MWANAISHA KITWANGA', sid: 'MK/9004/2026' }, regs: [['MK/9004/2026', 'MWANAISHA KITWANGA', 'Field Officer - PENGINE', 'ZONE PENGINE', 'Active']],
    want: ['MK/9004/2026', 'MWANAISHA KITWANGA', L_HAD, LEFT, 'LOOK: the record is Field Officer - PENGINE in ZONE PENGINE, nothing changed on it'], after: { sid: 'MK/9004/2026', regs: { 'MK/9004/2026': ['Field Officer - PENGINE', 'ZONE PENGINE'] } } },
  { w: 'ELIMU', what: 'linked already to a staff ID the registry does not hold',
    code: { name: 'RAMADHANI KIBWANA', sid: 'XX/9999/2026' }, regs: [],
    want: ['XX/9999/2026', '-', 'LOOK: the staff ID on it is not in the registry', '-', ''], after: { sid: 'XX/9999/2026', regs: {} } },
  { w: 'FAHARI', what: 'linked already to a record that shares no name with the code: nothing is changed on it',
    code: { name: 'BAHATI MKOMBOZI', sid: 'ZZ/9006/2026' }, regs: [['ZZ/9006/2026', 'SHUJAA WEMA NDOTO', 'GMO', 'ZONE NYINGINE', 'Active']],
    want: ['ZZ/9006/2026', 'SHUJAA WEMA NDOTO', L_HAD, LEFT, 'LOOK: the linked record shares no name with this one'], after: { sid: 'ZZ/9006/2026', regs: { 'ZZ/9006/2026': ['GMO', 'ZONE NYINGINE'] } } },
  { w: 'GHALA', what: 'the exact name (typed with other blanks and small letters), a GMO record of the zone',
    code: { name: '  neema   Jumanne KIPARA ' }, regs: [['NJK/9007/2026', 'NEEMA JUMANNE KIPARA', 'GMO', Z('GHALA'), 'Active']],
    want: ['NJK/9007/2026', 'NEEMA JUMANNE KIPARA', L_EXACT, AS_IS, ''], after: { sid: 'NJK/9007/2026', regs: { 'NJK/9007/2026': ['GMO', Z('GHALA')] } } },
  { w: 'HEKIMA', what: 'the exact name, a GMO record filed under another zone: linked, and the zone follows the code',
    code: { name: 'GODLOVE SANGA MBILINYI' }, regs: [['GSM/9008/2026', 'GODLOVE SANGA MBILINYI', 'GMO', 'ZONE MBALI', 'Active']],
    want: ['GSM/9008/2026', 'GODLOVE SANGA MBILINYI', L_EXACT, 'ZONE NOW ZONE HEKIMA, was ZONE MBALI', ''], after: { sid: 'GSM/9008/2026', regs: { 'GSM/9008/2026': ['GMO', Z('HEKIMA')] } } },
  { w: 'IMARA', what: 'the exact name, a record of the zone still filed as a manager: linked, and the role follows the code',
    code: { name: 'ELIZABETI MAPUNDA', role: ' gmo ' }, regs: [['EM/9009/2026', 'ELIZABETI MAPUNDA', 'Manager - IMARA', Z('IMARA'), 'Active']],
    want: ['EM/9009/2026', 'ELIZABETI MAPUNDA', L_EXACT, 'ROLE NOW GMO, was Manager - IMARA', ''], after: { sid: 'EM/9009/2026', regs: { 'EM/9009/2026': ['GMO', Z('IMARA')] } } },
  { w: 'JASIRI', what: 'the exact name is a field officer of another zone, a namesake: NOT linked, nothing changed',
    code: { name: 'YOHANA MASSAWE' }, regs: [['YM/9010/2026', 'YOHANA MASSAWE', 'Field Officer - KULE', 'ZONE KULE', 'Active']],
    want: ['-', '-', 'NOT LINKED: 1 of exactly this name, none a GMO record or in the zone', '-', ''], after: { sid: null, regs: { 'YM/9010/2026': ['Field Officer - KULE', 'ZONE KULE'] } } },
  { w: 'KARAMU', what: 'a first name alone, and ONE GMO record of the zone carries it',
    code: { name: 'FURAHISHA' }, regs: [['FPK/9011/2026', 'FURAHISHA PETRO KILELE', 'GMO', Z('KARAMU'), 'Active'], ['FXX/9111/2026', 'FURAHISHA DAUDI MLAY', 'Field Officer - KARAMU', Z('KARAMU'), 'Active']],
    want: ['FPK/9011/2026', 'FURAHISHA PETRO KILELE', L_RULE, AS_IS, ''], after: { sid: 'FPK/9011/2026', regs: { 'FPK/9011/2026': ['GMO', Z('KARAMU')], 'FXX/9111/2026': ['Field Officer - KARAMU', Z('KARAMU')] } } },
  { w: 'LULU', what: 'two names, each one letter apart from the record (one letter more, one letter other)',
    code: { name: 'BARNABASI KITUNDA' }, regs: [['BKW/9012/2026', 'BARNABAS KITUNDU WAZIRI', 'GMO', Z('LULU'), 'Active']],
    want: ['BKW/9012/2026', 'BARNABAS KITUNDU WAZIRI', L_RULE, AS_IS, ''], after: { sid: 'BKW/9012/2026', regs: { 'BKW/9012/2026': ['GMO', Z('LULU')] } } },
  { w: 'MWANGA', what: 'a first name alone that TWO GMO records of the zone carry: the rule never chooses',
    code: { name: 'NEEMATI' }, regs: [['NJS/9013/2026', 'NEEMATI JOHARI SIMBA', 'GMO', Z('MWANGA'), 'Active'], ['NKT/9113/2026', 'NEEMATI KASSIM TEMBO', 'GMO', Z('MWANGA'), 'Active']],
    want: ['-', '-', 'NOT LINKED: 2 records fit', '-', ''], after: { sid: null, regs: { 'NJS/9013/2026': ['GMO', Z('MWANGA')], 'NKT/9113/2026': ['GMO', Z('MWANGA')] } } },
  { w: 'NURU', what: 'a GMO record carries the name but is filed under another zone',
    code: { name: 'ZUBERI' }, regs: [['ZHK/9014/2026', 'ZUBERI HAMADI KONDO', 'GMO', 'ZONE KWINGINE', 'Active']],
    want: ['-', '-', 'NOT LINKED: no Active GMO record of the zone fits', '-', ''], after: { sid: null, regs: { 'ZHK/9014/2026': ['GMO', 'ZONE KWINGINE'] } } },
  { w: 'ONGEZI', what: 'the only GMO record of the zone that carries the name is Inactive',
    code: { name: 'MARIETHA' }, regs: [['MPN/9015/2026', 'MARIETHA PAULO NGONYANI', 'GMO', Z('ONGEZI'), 'Inactive']],
    want: ['-', '-', 'NOT LINKED: no Active GMO record of the zone fits', '-', ''], after: { sid: null, regs: { 'MPN/9015/2026': ['GMO', Z('ONGEZI')] } } },
  { w: 'PAMOJA', what: 'two GMO codes carry one name: neither is linked', twin: true,
    code: { name: 'REHEMA SULTANI' }, regs: [['RS/9016/2026', 'REHEMA SULTANI', 'GMO', Z('PAMOJA'), 'Active']],
    want: ['-', '-', 'NOT LINKED: 2 GMO sign-ins carry this name', '-', ''], after: { sid: null, regs: { 'RS/9016/2026': ['GMO', Z('PAMOJA')] } } },
  { w: 'RAHISI', what: 'the teams on the code are in two zones: the exact GMO record is linked, the zone is not written',
    code: { name: 'ABDULKARIMU NGASA', teams: [T('RAHISI'), T('RAHISI PILI')] }, extraTeams: [[T('RAHISI PILI'), Z('RAHISI PILI'), null]],
    regs: [['AN/9017/2026', 'ABDULKARIMU NGASA', 'GMO', Z('RAHISI'), 'Active']], zones: 'ZONE RAHISI, ZONE RAHISI PILI',
    want: ['AN/9017/2026', 'ABDULKARIMU NGASA', L_EXACT, LEFT, 'its teams give no single zone: ZONE RAHISI, ZONE RAHISI PILI'], after: { sid: 'AN/9017/2026', regs: { 'AN/9017/2026': ['GMO', Z('RAHISI')] } } },
  { w: 'SIRI', what: 'a code with no team list holds every team: the exact GMO record is linked, no zone is written',
    code: { name: 'WARIDI MAUA', teams: null }, regs: [['WM/9018/2026', 'WARIDI MAUA', 'GMO', 'ZONE YOYOTE', 'Active']], zones: 'it holds every team',
    want: ['WM/9018/2026', 'WARIDI MAUA', L_EXACT, LEFT, 'its teams give no single zone: it holds every team'], after: { sid: 'WM/9018/2026', regs: { 'WM/9018/2026': ['GMO', 'ZONE YOYOTE'] } } },
  { w: 'SALAMA', what: 'the record that fits has its staff ID on another sign-in already',
    code: { name: 'LATIFU SHABANI' }, regs: [['LOS/9019/2026', 'LATIFU OMARI SHABANI', 'GMO', Z('SALAMA'), 'Active']], other: [{ name: 'MENEJA WA SALAMA', role: 'MANAGER', teams: [T('SALAMA')], sid: 'LOS/9019/2026' }],
    want: ['LOS/9019/2026', 'LATIFU OMARI SHABANI', 'NOT LINKED: that staff ID is on another sign-in', AS_IS, ''], after: { sid: null, regs: { 'LOS/9019/2026': ['GMO', Z('SALAMA')] } } },
  { w: 'TULIVU', what: 'two GMO codes of different names both fit one record: neither is linked', pair: 'PETRONI',
    code: { name: 'PETRONI MAGESA' }, regs: [['PML/9020/2026', 'PETRONI MAGESA LUKUMAI', 'GMO', Z('TULIVU'), 'Active']],
    want: ['PML/9020/2026', 'PETRONI MAGESA LUKUMAI', 'NOT LINKED: two names lead to one record', AS_IS, ''], after: { sid: null, regs: { 'PML/9020/2026': ['GMO', Z('TULIVU')] } } },
  { w: 'UPEPO', what: 'the exact name is a GMO of another zone AND another GMO record of this zone carries the name: two fit',
    code: { name: 'SAMWELI KOMBA' }, regs: [['SK/9021/2026', 'SAMWELI KOMBA', 'GMO', 'ZONE NYUMA', 'Active'], ['SKN/9121/2026', 'SAMWELI KOMBA NYERERE', 'GMO', Z('UPEPO'), 'Active']],
    want: ['-', '-', 'NOT LINKED: 2 records fit', '-', ''], after: { sid: null, regs: { 'SK/9021/2026': ['GMO', 'ZONE NYUMA'], 'SKN/9121/2026': ['GMO', Z('UPEPO')] } } },
  { w: 'VUMILIA', what: 'the exact name is a namesake (a field officer elsewhere), and ONE GMO record of the zone carries the name: that one',
    code: { name: 'DAUDI MSUYA' }, regs: [['DM/9022/2026', 'DAUDI MSUYA', 'Field Officer - HUKO', 'ZONE HUKO', 'Active'], ['DMK/9122/2026', 'DAUDI MSUYA KAPINGA', 'GMO', Z('VUMILIA'), 'Active']],
    want: ['DMK/9122/2026', 'DAUDI MSUYA KAPINGA', L_RULE, AS_IS, ''], after: { sid: 'DMK/9122/2026', regs: { 'DM/9022/2026': ['Field Officer - HUKO', 'ZONE HUKO'], 'DMK/9122/2026': ['GMO', Z('VUMILIA')] } } },
  { w: 'WEPESI', what: 'one team on the code is not on Teams and Staff: the exact GMO record is linked, no zone is written',
    code: { name: 'JOSEFINA LYIMO', teams: [T('WEPESI'), 'TIMU HAIPO'] }, regs: [['JL/9023/2026', 'JOSEFINA LYIMO', 'GMO', 'ZONE LA KALE', 'Active']], zones: 'NO ZONE for TIMU HAIPO, ZONE WEPESI',
    want: ['JL/9023/2026', 'JOSEFINA LYIMO', L_EXACT, LEFT, 'its teams give no single zone: NO ZONE for TIMU HAIPO, ZONE WEPESI'], after: { sid: 'JL/9023/2026', regs: { 'JL/9023/2026': ['GMO', 'ZONE LA KALE'] } } },
  { w: 'XAVERI', what: 'one team on the code is not on Teams and Staff and the name is a first name alone: the zone is not known, so nobody fits',
    code: { name: 'HALFANI', teams: [T('XAVERI'), 'TIMU HAIPO PIA'] }, regs: [['HJK/9024/2026', 'HALFANI JUMA KOBA', 'GMO', Z('XAVERI'), 'Active']], zones: 'NO ZONE for TIMU HAIPO PIA, ZONE XAVERI',
    want: ['-', '-', 'NOT LINKED: no Active GMO record of the zone fits', '-', ''], after: { sid: null, regs: { 'HJK/9024/2026': ['GMO', Z('XAVERI')] } } },
  { w: 'YAKINI', what: 'an exact name of short words only',
    code: { name: 'ALI ISA' }, regs: [['AI/9025/2026', 'ALI ISA', 'GMO', Z('YAKINI'), 'Active']],
    want: ['AI/9025/2026', 'ALI ISA', L_EXACT, AS_IS, ''], after: { sid: 'AI/9025/2026', regs: { 'AI/9025/2026': ['GMO', Z('YAKINI')] } } },
  { w: 'ZAWADI', what: 'the team has no ZONE cell of its own: its zone is its GMO one zone (the portal one zone rule)', gmoZone: true,
    code: { name: 'KHADIJA MRISHO' }, regs: [['KMT/9026/2026', 'KHADIJA MRISHO TAMBWE', 'GMO', Z('ZAWADI'), 'Active']],
    want: ['KMT/9026/2026', 'KHADIJA MRISHO TAMBWE', L_RULE, AS_IS, ''], after: { sid: 'KMT/9026/2026', regs: { 'KMT/9026/2026': ['GMO', Z('ZAWADI')] } } },
  { w: 'KESHO', what: 'linked already, the zone on the record is typed with other blanks and small letters: the same zone, nothing written',
    code: { name: 'OMBENI SHAURI', sid: 'OS/9027/2026' }, regs: [['OS/9027/2026', 'OMBENI SHAURI', 'GMO', 'zone   kesho', 'Active']],
    want: ['OS/9027/2026', 'OMBENI SHAURI', L_HAD, AS_IS, ''], after: { sid: 'OS/9027/2026', regs: { 'OS/9027/2026': ['GMO', 'zone   kesho'] } } },
  { w: 'BARAKA', what: 'linked already, and the same staff ID is on another sign-in too: said, nothing changed',
    code: { name: 'HUSNA BAKARI', sid: 'HB/9028/2026' }, regs: [['HB/9028/2026', 'HUSNA BAKARI', 'GMO', Z('BARAKA'), 'Active']], other: [{ name: 'HUSNA WA PILI', role: 'MANAGER', teams: [T('BARAKA')], sid: 'HB/9028/2026' }],
    want: ['HB/9028/2026', 'HUSNA BAKARI', L_HAD, AS_IS, 'LOOK: another sign-in leads to the same staff ID'], after: { sid: 'HB/9028/2026', regs: { 'HB/9028/2026': ['GMO', Z('BARAKA')] } } },
  { w: 'TAUSI', what: 'a first name alone, and the record of the zone that carries it is a manager, not a GMO',
    code: { name: 'MWAJUMA' }, regs: [['MSP/9029/2026', 'MWAJUMA SAID PONDA', 'Manager - TAUSI', Z('TAUSI'), 'Active']],
    want: ['-', '-', 'NOT LINKED: no Active GMO record of the zone fits', '-', ''], after: { sid: null, regs: { 'MSP/9029/2026': ['Manager - TAUSI', Z('TAUSI')] } } },
  { w: 'NYOTA', what: 'a four-letter word one letter apart does not count: only words of five letters or more may differ by a letter',
    code: { name: 'JUMA KITWANA' }, regs: [['JKH/9030/2026', 'JOMA KITWANA HAJI', 'GMO', Z('NYOTA'), 'Active']],
    want: ['-', '-', 'NOT LINKED: no Active GMO record of the zone fits', '-', ''], after: { sid: null, regs: { 'JKH/9030/2026': ['GMO', Z('NYOTA')] } } },
  { w: 'PWANI', what: 'a word TWO letters apart does not count',
    code: { name: 'MWANAHAWA' }, regs: [['MMD/9031/2026', 'MWANAHERA MUSSA DIBWE', 'GMO', Z('PWANI'), 'Active']],
    want: ['-', '-', 'NOT LINKED: no Active GMO record of the zone fits', '-', ''], after: { sid: null, regs: { 'MMD/9031/2026': ['GMO', Z('PWANI')] } } },
  { w: 'QADIRI', what: 'EVERY word of the name on the code has to be carried: one of two is not enough',
    code: { name: 'ASHURA MAKAME' }, regs: [['APK/9032/2026', 'ASHURA PONGWE KISANGA', 'GMO', Z('QADIRI'), 'Active']],
    want: ['-', '-', 'NOT LINKED: no Active GMO record of the zone fits', '-', ''], after: { sid: null, regs: { 'APK/9032/2026': ['GMO', Z('QADIRI')] } } },
  { w: 'RIZIKI', what: 'two Active records carry exactly the name and both are GMO records: two fit',
    code: { name: 'FATUMA KIONDO' }, regs: [['FK/9033/2026', 'FATUMA KIONDO', 'GMO', Z('RIZIKI'), 'Active'], ['FK/9133/2026', 'FATUMA KIONDO', 'GMO', 'ZONE LINGINE', 'Active']],
    want: ['-', '-', 'NOT LINKED: 2 records fit', '-', ''], after: { sid: null, regs: { 'FK/9033/2026': ['GMO', Z('RIZIKI')], 'FK/9133/2026': ['GMO', 'ZONE LINGINE'] } } },
  { w: 'SUBIRA', what: 'the exact name has an Inactive twin record: the Active one is the only one that fits',
    code: { name: 'GASPARI MROSSO' }, regs: [['GM/9034/2026', 'GASPARI MROSSO', 'GMO', Z('SUBIRA'), 'Active'], ['GM/9134/2026', 'GASPARI MROSSO', 'GMO', Z('SUBIRA'), 'Inactive']],
    want: ['GM/9034/2026', 'GASPARI MROSSO', L_EXACT, AS_IS, ''], after: { sid: 'GM/9034/2026', regs: { 'GM/9034/2026': ['GMO', Z('SUBIRA')], 'GM/9134/2026': ['GMO', Z('SUBIRA')] } } },
  { w: 'TEGEMEO', what: 'a name with an apostrophe and a dash is read by its letters',
    code: { name: "NG'WANAKILALA MASANJA-KULWA" }, regs: [['NMK/9035/2026', 'NGWANAKILALA MASANJA KULWA SHIJA', 'GMO', Z('TEGEMEO'), 'Active']],
    want: ['-', '-', 'NOT LINKED: no Active GMO record of the zone fits', '-', ''], after: { sid: null, regs: { 'NMK/9035/2026': ['GMO', Z('TEGEMEO')] } } },
  { w: 'UHURU', what: 'linked already to an Inactive record: nothing is changed on it',
    code: { name: 'STEPHANO MALLYA', sid: 'STM/9036/2026' }, regs: [['STM/9036/2026', 'STEPHANO MALLYA', 'GMO', 'ZONE LA NYUMA', 'Inactive']],
    want: ['STM/9036/2026', 'STEPHANO MALLYA', L_HAD, LEFT, ''], after: { sid: 'STM/9036/2026', regs: { 'STM/9036/2026': ['GMO', 'ZONE LA NYUMA'] } } },
  { w: 'VIGEZO', what: 'the exact name, a GMO record with NO zone at all: linked, and the zone of the code is written',
    code: { name: 'PENDO MAGANGA' }, regs: [['PM/9037/2026', 'PENDO MAGANGA', 'GMO', null, 'Active']],
    want: ['PM/9037/2026', 'PENDO MAGANGA', L_EXACT, 'ZONE NOW ZONE VIGEZO, was none', ''], after: { sid: 'PM/9037/2026', regs: { 'PM/9037/2026': ['GMO', Z('VIGEZO')] } } },
  { w: 'WINGI', what: 'linked already, and ANOTHER GMO code of another zone fits the same record: the record is not brought into line, and the row says LOOK',
    code: { name: 'LEONIDA MWAKYUSA', sid: 'LMN/9038/2026' }, regs: [['LMN/9038/2026', 'LEONIDA MWAKYUSA NGOWI', 'GMO', Z('WINGI PILI'), 'Active']],
    extraTeams: [[T('WINGI PILI'), Z('WINGI PILI'), null]],
    more: [{ name: 'NGOWI', teams: [T('WINGI PILI')], zones: Z('WINGI PILI'), want: ['LMN/9038/2026', 'LEONIDA MWAKYUSA NGOWI', 'NOT LINKED: two names lead to one record', AS_IS, ''] }],
    want: ['LMN/9038/2026', 'LEONIDA MWAKYUSA NGOWI', L_HAD, LEFT, 'LOOK: another sign-in leads to the same staff ID'], after: { sid: 'LMN/9038/2026', regs: { 'LMN/9038/2026': ['GMO', Z('WINGI PILI')] } } },
];

/* The fixture, built from the list. Every code is a marker word: CODEMARK and a number. */
let mark = 0;
const codes = [], teams = [], regs = [];
for (const s of SC) {
  if (s.gmoZone) { teams.push([T(s.w), null, 'GMO WA ' + s.w]); teams.push([T(s.w + ' PILI'), Z(s.w), 'GMO WA ' + s.w]); }
  else teams.push([T(s.w), Z(s.w), null]);
  for (const t of (s.extraTeams || [])) teams.push(t);
  const cteams = 'teams' in s.code ? s.code.teams : [T(s.w)];
  codes.push({ code: 'CODEMARK' + (++mark), name: s.code.name, role: s.code.role || 'GMO', teams: cteams, sid: s.code.sid || null, sc: s });
  if (s.twin) codes.push({ code: 'CODEMARK' + (++mark), name: s.code.name, role: 'GMO', teams: cteams, sid: null, sc: s });
  if (s.pair) codes.push({ code: 'CODEMARK' + (++mark), name: s.pair, role: 'GMO', teams: cteams, sid: null, sc: s, pair: true });
  for (const m of (s.more || [])) codes.push({ code: 'CODEMARK' + (++mark), name: m.name, role: 'GMO', teams: m.teams, sid: null, sc: s, pair: true });
  for (const o of (s.other || [])) codes.push({ code: 'CODEMARK' + (++mark), name: o.name, role: o.role, teams: o.teams, sid: o.sid, other: true });
  for (const r of s.regs) regs.push(r);
}
// a manager whose code carries the exact name of an HR record: never a GMO matter, never listed, never touched
codes.push({ code: 'CODEMARK' + (++mark), name: 'MENEJA MMOJA TU', role: 'MANAGER', teams: [T('AJABU')], sid: null, other: true });
regs.push(['MMT/9900/2026', 'MENEJA MMOJA TU', 'Manager - AJABU', Z('AJABU'), 'Active']);
// a staff member nobody names
regs.push(['WWW/9901/2026', 'MTU ASIYEHUSIKA KABISA', 'Field Officer - AJABU', Z('AJABU'), 'Active']);
const arr = a => a == null ? 'null' : 'array[' + a.map(q).join(', ') + ']::text[]';
const FIXTURE = [
  'insert into teams (team, zone, gmo) values ' + teams.map(t => '(' + q(t[0]) + ', ' + q(t[1]) + ', ' + q(t[2]) + ')').join(', ') + ';',
  'insert into access_codes (code, name, role, teams, staff_id) values ' + codes.map(c => '(' + q(c.code) + ', ' + q(c.name) + ', ' + q(c.role) + ', ' + arr(c.teams) + ', ' + q(c.sid) + ')').join(', ') + ';',
  'insert into staff_registry (id, name, role, zone, status) values ' + regs.map(r => '(' + r.map(q).join(', ') + ')').join(', ') + ';',
].join('\n');

const CODES = `select code, name, role, coalesce(staff_id, '-') from access_codes order by code;`;
const REGS = `select id, name, coalesce(role, '-'), coalesce(zone, '-'), status from staff_registry order by id;`;
const TEAMS = `select md5(string_agg(t::text, '|' order by t::text)) from teams t;`;
const LOG = `select count(*) from public.gmo_link_log;`;
const rows = out => out.split('\n').filter(Boolean).map(l => l.split(SEP));

function fresh() {
  sh(`drop database if exists ${DB};`, 'postgres');
  sh(`create database ${DB};`, 'postgres');
  sh(rd('db/schema.sql'), DB);
  sh(rd('db/migrations/2026-08-09-team-contacts.sql'), DB);
  sh(FIXTURE, DB);
}
/** Runs a text of the file on a fresh book and says everything that can be seen of it. */
function outcome(text) {
  fresh();
  const printed = rows(sh(text, DB, true));
  return { printed, codes: sh(CODES, DB), regs: sh(REGS, DB), teams: sh(TEAMS, DB).trim(), log: Number(sh(LOG, DB).trim()) };
}

fresh();
const codes0 = sh(CODES, DB), regs0 = sh(REGS, DB), teams0 = sh(TEAMS, DB).trim();
const out1 = sh(FILE, DB, true);
const printed = rows(out1);

// 2. every printed row, by hand
const gmoCodes = codes.filter(c => !c.other);
check(printed.length === gmoCodes.length, 'one row for each GMO code and for no other code: ' + printed.length + ' rows, ' + gmoCodes.length + ' GMO codes');
const byName = new Map();
for (const r of printed) { const k = r[0]; if (!byName.has(k)) byName.set(k, []); byName.get(k).push(r); }
for (const s of SC) {
  const zones = s.zones || Z(s.w);
  const expect = [s.code.name, zones, ...s.want];
  const got = byName.get(s.code.name) || [];
  check(got.length === (s.twin ? 2 : 1) && got.every(g => JSON.stringify(g) === JSON.stringify(expect)), s.w + ': ' + s.what + (got.length && JSON.stringify(got[0]) !== JSON.stringify(expect) ? '\n        printed ' + JSON.stringify(got[0]) + '\n        wanted  ' + JSON.stringify(expect) : ''));
  if (s.pair) {
    const g2 = byName.get(s.pair) || [];
    check(g2.length === 1 && g2[0][4] === 'NOT LINKED: two names lead to one record' && g2[0][2] === s.want[0], s.w + ': the other code that leads to the same record is not linked either');
  }
  for (const m of (s.more || [])) {
    const g3 = byName.get(m.name) || [], e3 = [m.name, m.zones, ...m.want];
    check(g3.length === 1 && JSON.stringify(g3[0]) === JSON.stringify(e3), s.w + ': the other GMO code of the case' + (g3.length && JSON.stringify(g3[0]) !== JSON.stringify(e3) ? '\n        printed ' + JSON.stringify(g3[0]) + '\n        wanted  ' + JSON.stringify(e3) : ''));
  }
}
check(!/CODEMARK/.test(out1), 'it prints no access code: no marker is in what it printed');

// 2b. every cell it leaves
const codeNow = new Map(rows(sh(CODES, DB)).map(r => [r[0], r]));
const regNow = new Map(rows(sh(REGS, DB)).map(r => [r[0], r]));
let cellsOk = true; const cellBad = [];
for (const c of codes) {
  const now = codeNow.get(c.code);
  const want = c.other ? (c.sid || '-') : (c.pair ? '-' : (c.sc.after.sid || '-'));
  if (!now || now[3] !== want || now[1] !== c.name || now[2] !== c.role) { cellsOk = false; cellBad.push(c.name + ' has ' + (now && now[3]) + ', wanted ' + want); }
}
check(cellsOk, 'every code carries the staff ID it should, and its name and role are as typed' + (cellBad.length ? ': ' + cellBad.join('; ') : ''));
let regsOk = true; const regBad = [];
for (const s of SC) for (const [id, [role, zone]] of Object.entries(s.after.regs)) {
  const now = regNow.get(id);
  if (!now || now[2] !== role || now[3] !== zone) { regsOk = false; regBad.push(id + ' is ' + (now && now[2]) + ' / ' + (now && now[3]) + ', wanted ' + role + ' / ' + zone); }
}
check(regsOk, 'every HR record has the role and the zone it should' + (regBad.length ? ': ' + regBad.join('; ') : ''));
check(regNow.get('MMT/9900/2026')[2] === 'Manager - AJABU' && codeNow.get(codes.find(c => c.name === 'MENEJA MMOJA TU').code)[3] === '-', 'a manager whose code carries the exact name of an HR record is not a GMO matter: not listed, not linked, not changed');
check(regNow.get('WWW/9901/2026').join('|') === 'WWW/9901/2026|MTU ASIYEHUSIKA KABISA|Field Officer - AJABU|ZONE AJABU|Active', 'a staff member nobody names is untouched');
check(sh(TEAMS, DB).trim() === teams0, 'the teams table is unchanged');
const names0 = rows(regs0).map(r => r[0] + '|' + r[1] + '|' + r[4]).join('\n'), names1 = [...regNow.values()].map(r => r[0] + '|' + r[1] + '|' + r[4]).join('\n');
check(names0 === names1, 'no name and no status of any HR record changed');
const logRows = rows(sh(`select code_name, staff_id, coalesce(link::text, '-'), coalesce(zone_changed::text, '-'), coalesce(zone_before, '-'), coalesce(zone_after, '-'), coalesce(role_changed::text, '-'), coalesce(role_before, '-'), coalesce(role_after, '-') from public.gmo_link_log order by code_name;`, DB));
const wantLog = SC.filter(s => /^LINKED NOW|NOW /.test(s.want[2] + ' ' + s.want[3])).length;
check(logRows.length === wantLog, 'the log holds one row for each code something was written for, and none for the others: ' + logRows.length + ' of ' + wantLog);
check(!logRows.some(r => /CODEMARK/.test(r.join(' '))), 'the log holds no access code');
const rls = sh(`select relrowsecurity from pg_class where oid = 'public.gmo_link_log'::regclass;`, DB).trim();
check(rls === 't', 'the log table has row level security on: it is not readable through the public API');

// 5. a second run changes nothing
const codes1 = sh(CODES, DB), regs1 = sh(REGS, DB), log1 = Number(sh(LOG, DB).trim());
const printed2 = rows(sh(FILE, DB, true));
check(sh(CODES, DB) === codes1 && sh(REGS, DB) === regs1, 'a second run changes no code and no record');
check(Number(sh(LOG, DB).trim()) === log1, 'a second run writes no log row');
const linkedNow = new Set(SC.filter(s => /^LINKED NOW/.test(s.want[2])).map(s => s.code.name));
check(printed2.length === printed.length && printed2.every(r => !/^LINKED NOW|NOW /.test(r[4] + ' ' + r[5])) && printed2.filter(r => linkedNow.has(r[0])).every(r => r[4] === 'ALREADY LINKED'),
  'on the second run every code linked by the first reads ALREADY LINKED and nothing reads NOW');

// 6. the undo at the foot
const undo = FILE.split('\n').filter(l => /^-- update /.test(l)).map(l => l.replace(/^-- /, ''));
check(undo.length === 3, 'the file carries three undo lines');
sh(undo.join('\n'), DB, true);
check(sh(CODES, DB) === codes0, 'the undo puts every access code back as it was');
check(sh(REGS, DB) === regs0, 'the undo puts every HR record back as it was');

// 7. THE DELIBERATE BREAKS. Each must change what the file prints or what it leaves.
const good = outcome(FILE);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/* THE JUDGE OF THE BREAKS MUST ITSELF HOLD STILL. A break is caught when a fresh book reads otherwise after the broken file than after the
   file; so two fresh books must read the SAME after the file itself, or a break is "caught" by something the database stamps (a time) and
   proves nothing. The dumps above (CODES, REGS, the count of the log) carry no such column; this holds them to it. */
{
  const twin = outcome(FILE);
  check(same(twin.printed.map(r => r.join('|')).sort(), good.printed.map(r => r.join('|')).sort()) && twin.codes === good.codes && twin.regs === good.regs && twin.log === good.log,
    'two builds of the scratch database read the same after the file (so a break is caught by what it does, never by a time stamp)');
}
const rep = (a, b) => s => { if (!s.includes(a)) return s; return s.split(a).join(b); };
const BREAKS = [
  ['a record of another zone counts for the rule', rep("else coalesce(f.all_fit, false) and r.is_gmo and coalesce(az.one_zone, false) and r.zkey = az.zone end", "else coalesce(f.all_fit, false) and r.is_gmo end")],
  ['a record that is not a GMO record counts for the rule', rep("else coalesce(f.all_fit, false) and r.is_gmo and coalesce(az.one_zone, false) and r.zkey = az.zone end", "else coalesce(f.all_fit, false) and coalesce(az.one_zone, false) and r.zkey = az.zone end")],
  ['an exact name is enough by itself', rep("when r.nkey = ac.ckey then r.is_gmo or (coalesce(az.one_zone, false) and r.zkey = az.zone)", "when r.nkey = ac.ckey then true")],
  ['an Inactive record may be linked', rep("join reg r on r.live left join fit f", "join reg r on true left join fit f")],
  ['two codes of one name are both linked', rep("when p.n = 1 and count(*) over (partition by ac.ckey) = 1 then p.id end as sid", "when p.n = 1 then p.id end as sid")],
  ['two names that lead to one record are both linked', rep("d2.found and d2.claims = 1 and not d2.elsewhere as ok_link", "d2.found and not d2.elsewhere as ok_link")],
  ['a staff ID that is on another sign-in is linked again', rep("d2.claims = 1 and not d2.elsewhere as ok_link", "d2.claims = 1 as ok_link")],
  ['a linked record that another GMO code also fits is brought into line all the same', rep("d2.found and d2.live and d2.claims = 1 and d2.shares", "d2.found and d2.live and d2.shares")],
  ['the row does not say LOOK when another GMO code leads to the same record', rep("(d.elsewhere or d.claims > 1) then 'LOOK: another sign-in", "d.elsewhere then 'LOOK: another sign-in")],
  ['a GMO record takes the zone although the code gives no single zone', rep("d2.shares and d2.one_zone and (d2.linked", "d2.shares and (d2.linked")],
  ['the zone is written on a record that is not a GMO record', rep("when d3.ok_sync and d3.is_gmo and d3.zkey is distinct from d3.czone then d3.czone end", "when d3.ok_sync and d3.zkey is distinct from d3.czone then d3.czone end")],
  ['the role is written on a record that is not of the zone', rep("when d3.ok_sync and not d3.is_gmo and d3.zkey = d3.czone then d3.crole end", "when d3.ok_sync and not d3.is_gmo then d3.crole end")],
  ['a four-letter word one letter apart counts', rep("least(length(rw.w), length(cw.w)) >= 5 and", "least(length(rw.w), length(cw.w)) >= 4 and")],
  ['a word two letters apart counts', rep(">= greatest(length(rw.w), length(cw.w)) - 1)", ">= greatest(length(rw.w), length(cw.w)) - 2)")],
  ['one word of the name is enough', rep("coalesce(bool_and(m.ok), false) as all_fit", "coalesce(bool_or(m.ok), false) as all_fit")],
  ['a team that is not on Teams and Staff is passed over', rep("count(*) > 0 and count(t.zone) = count(*) and count(distinct t.zone) = 1 as one_zone", "count(*) > 0 and count(distinct t.zone) = 1 as one_zone")],
  ['the zone is compared as typed, not by its letters', rep("d3.is_gmo and d3.zkey is distinct from d3.czone then", "d3.is_gmo and d3.rzone is distinct from d3.czone then")],
  ['a code that is not a GMO code is taken too', rep("from access_codes a where upper(btrim(a.role)) like 'GMO%'),", "from access_codes a where upper(btrim(a.role)) like '%'),")],
  ['a linked record that shares no name is still brought into line', rep("d2.claims = 1 and d2.shares and d2.one_zone", "d2.claims = 1 and d2.one_zone")],
  ['the name on the code is compared as typed', rep("a.name as code_name, regexp_replace(upper(btrim(a.name)), '\\s+', ' ', 'g') as ckey", "a.name as code_name, a.name as ckey")],
  ['a team takes no zone from its GMO', rep("coalesce(m.own, gz.zone) as zone", "m.own as zone")],
  ['a code that carries a staff ID is matched again', rep("case when ac.linked is not null then ac.linked when p.n = 1", "case when p.n = 1")],
  ['an Inactive linked record is brought into line', rep("d2.found and d2.live and d2.claims = 1 and d2.shares", "d2.found and d2.claims = 1 and d2.shares")],
  ['the log is written for every code', rep("from d where d.ok_link or d.zone_new is not null or d.role_new is not null returning 1)", "from d returning 1)")],
  ['the link is not logged, so the undo cannot find it', rep("select d.code_name, d.sid, d.ok_link, d.zone_new is not null,", "select d.code_name, d.sid, false, d.zone_new is not null,")],
  ['the link is never written', rep("where a.ctid = d.rid and d.ok_link returning 1)", "where a.ctid = d.rid and false returning 1)")],
  ['the record is never brought into line', rep("where s.id = d.sid and (d.zone_new is not null or d.role_new is not null) returning 1)", "where s.id = d.sid and false returning 1)")],
  ['the row does not say LOOK for a record that agrees on neither', rep("case when d.sid is not null and d.found and d.one_zone and not d.is_gmo and d.zkey is distinct from d.czone then 'LOOK: the record is '", "case when false then 'LOOK: the record is '")],
  ['the staff ID of a record that was not linked is not shown', rep("coalesce(d.sid, '-') as staff_id", "case when d.linked is not null or d.ok_link then d.sid else '-' end as staff_id")],
];
for (const [what, cut] of BREAKS) {
  const broken = cut(FILE);
  if (broken === FILE) { failed++; console.log('FAIL  break could not be built: ' + what); continue; }
  let caught = false, how = '';
  try {
    const got = outcome(broken);
    if (!same(got.printed.map(r => r.join('|')).sort(), good.printed.map(r => r.join('|')).sort())) { caught = true; how = 'prints other rows'; }
    else if (got.codes !== good.codes) { caught = true; how = 'leaves other codes'; }
    else if (got.regs !== good.regs) { caught = true; how = 'leaves other records'; }
    else if (got.log !== good.log) { caught = true; how = 'writes another log'; }
    else {
      // the log may differ in what it says: the undo then fails to put the book back
      sh(undo.join('\n'), DB, true);
      if (sh(CODES, DB) !== codes0 || sh(REGS, DB) !== regs0) { caught = true; how = 'the undo no longer puts the book back'; }
    }
  } catch (e) { caught = true; how = 'it no longer runs'; }
  check(caught, 'break caught (' + how + '): ' + what);
}

sh(`drop database if exists ${DB};`, 'postgres');
console.log(failed ? `\n${failed} FAILED` : '\nall checks passed');
process.exit(failed ? 1 : 0);
