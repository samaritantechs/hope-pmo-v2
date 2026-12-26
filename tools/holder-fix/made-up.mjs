/* A MADE-UP COMPANY FOR tools/holder-fix/build_blocks.py (docs/HANDOFF.md Part 328).

   Twelve teams a made-up list names, one more it never names, the year of who led them, and the history the system would hold of it.
   EVERY NAME IS MADE UP: number words and compass words with MADEUP in the middle, never a person's name. The kept check
   (tools/db-checks/holder-fix.mjs) runs the six blocks on this company on a real PostgreSQL, and test/holder-fix.test.mjs builds the
   blocks from it. Each team is there for one rule of the builder: the comment beside it says which. EXPECT is what the blocks must
   then say, counted by hand from the rules and not by the engine; a chat that changes a team changes EXPECT with it. */
export const YEAR = 2026;
export const LAST = 11;                                   // the last finished month: the builder's own LAST
export const OPEN = '9999-12-31';
export const end = m => new Date(Date.UTC(YEAR, m, 0)).toISOString().slice(0, 10);
const first = m => YEAR + '-' + String(m).padStart(2, '0') + '-01';

/* Teams & Staff today: the team as the sheet spells it, its GMO cell, its manager cell. */
export const SHEET = [
  ['ALPHA', 'KWANZA MADEUP PWANI', 'MENEJA MADEUP A'],
  ['BETA', 'PILI MADEUP ZIWA', 'MENEJA MADEUP B'],
  ['GAMMA', 'SABA MADEUP MLIMA', 'MENEJA MADEUP C'],   // one of TWO people whose first name is SABA today
  ['DELTA', 'TATU MADEUP KUSINI', ''],
  ['EPSILON', 'SABA MADEUP BONDE', ''],                // the other SABA: the list calls this one BONDE
  ['ZETA-ONE', 'HAMSINI MADEUP KATI', ''],             // the list and the old record write this team ZETA- ONE
  ["ETA NG'OMBE", 'KENDA MADEUP JUU', ''],             // the list and the old record write it ETA NGOMBE
  ['THETA', 'TISA MADEUP KALE', ''],                   // the sheet is behind: the list names somebody else here in December
  ['IOTA', 'PILI MADEUP ZIWA', ''],
  ['ETA-KAPPA', 'KWANZA MADEUP PWANI', ''],             // a book that ignores spaces and hyphens sorts it BEFORE ETA NGOMBE; the plain order, after
  ['MU', '', ''],                                      // nobody today, and the list says nobody too
  ['NU', 'KWANZA MADEUP PWANI', ''],                   // a team the list never names
];

/* THE LIST, as the builder takes it: [role, team, name, first month, last month, hold]. */
export const RUNS = [
  ['gmo', 'ALPHA', 'KWANZA', 1, 12, 0],        // the old record's March names somebody else (a slip): one month changes
  ['gmo', 'BETA', 'KWANZA', 1, 4, 0],          // the old record's March is a slip, and its May is a month behind the list
  ['gmo', 'BETA', 'PILI', 5, 12, 0],
  ['gmo', 'GAMMA', 'SABA', 1, 6, 0],           // SABA fits two people today: these months keep the list's own spelling
  ['gmo', 'GAMMA', 'TATU', 7, 7, 0],           // a month the old record gives to SABA
  ['gmo', 'GAMMA', 'SABA', 8, 12, 0],          // unbroken to December on a team whose sheet names ONE Saba: written in full from August
  ['gmo', 'DELTA', 'TATU', 1, 12, 0],          // a row of the old record that crosses the year, and an app row that overlaps October
  ['gmo', 'EPSILON', 'PILI', 1, 8, 0],
  ['gmo', 'EPSILON', '', 9, 10, 0],            // nobody: September says so already, October has nothing on file
  ['gmo', 'EPSILON', 'KWANZA', 11, 11, 0],     // the app recorded this one, and the change of December
  ['gmo', 'EPSILON', 'BONDE', 12, 12, 0],      // December only: evidence for a name, never written
  ['gmo', 'ZETA- ONE', 'HAMSIN', 1, 12, 0],    // a letter short of the sheet's HAMSINI: the same person
  ['gmo', 'ETA NGOMBE', 'KENDA', 1, 8, 0],
  ['gmo', 'ETA NGOMBE', 'KENDANI', 9, 9, 1],   // HELD: read as KENDA under another spelling, so nothing changes in September
  ['gmo', 'ETA NGOMBE', 'KENDA', 10, 12, 0],
  ['gmo', 'THETA', 'SITIN', 1, 3, 0],          // not on the sheet today, and a letter short of the old record's SITINI: left as it is
  ['gmo', 'THETA', '', 4, 4, 0],               // the list says nobody where the old record names somebody
  ['gmo', 'THETA', 'NANE', 5, 12, 0],          // the sheet names somebody else on this team: written as the list writes it
  ['gmo', 'IOTA', 'PILI', 1, 2, 0],            // March to May are not on the list: only written in full
  ['gmo', 'IOTA', 'PILI', 6, 12, 0],
  ['gmo', 'ETA-KAPPA', 'KWANZA', 3, 12, 0],    // a team that began in March
  ['gmo', 'LAMBDA', 'SITA', 1, 12, 0],         // a team Teams & Staff does not have: November has nothing on file
  ['gmo', 'MU', 'TATU', 1, 5, 0],
  ['gmo', 'MU', '', 6, 12, 0],                 // nobody from June; the old record says TATU in June
];

/* THE OLD RECORD, January to October, month by month as the workbooks' sheets said it: null = no row at all, '' = a row that says
   nobody. The team is spelt as the workbook spelt it. Consecutive months of one name are one row, closed at a month's end. */
const OLD = {
  'ALPHA': ['KWANZA', 'KWANZA', 'PILI', 'KWANZA', 'KWANZA', 'KWANZA', 'KWANZA', 'KWANZA', 'KWANZA', 'KWANZA'],
  'BETA': ['KWANZA', 'KWANZA', 'TATU', 'KWANZA', 'KWANZA', 'PILI', 'PILI', 'PILI', 'PILI', 'PILI'],
  'GAMMA': ['SABA', 'SABA', 'SABA', 'SABA', 'SABA', 'SABA', 'SABA', 'SABA', 'SABA', 'SABA'],
  'DELTA': [null, null, 'TATU', 'TATU', 'TATU', 'TATU', 'TATU', 'TATU', 'TATU', 'TATU'],          // January and February: the row that crosses the year
  'EPSILON': ['PILI', 'PILI', 'PILI', 'PILI', 'PILI', 'PILI', 'PILI', 'PILI', '', null],
  'ZETA- ONE': ['HAMSINI', 'HAMSINI', 'HAMSINI', 'HAMSINI', 'HAMSINI', 'HAMSINI', 'HAMSINI', 'HAMSINI', 'HAMSINI', 'HAMSINI'],
  'ETA NGOMBE': ['KENDA', 'KENDA', 'KENDA', 'KENDA', 'KENDA', 'KENDA', 'KENDA', 'KENDA', 'KENDA', 'KENDA'],
  'THETA': ['SITINI', 'SITINI', 'SITINI', 'SITINI', 'NANE', 'NANE', 'NANE', 'NANE', 'NANE', 'NANE'],
  'IOTA': ['PILI', 'PILI', 'PILI', 'PILI', 'PILI', 'PILI', 'PILI', 'PILI', 'PILI', 'PILI'],
  'ETA-KAPPA': [null, null, 'TATU', 'KWANZA', 'KWANZA', 'KWANZA', 'KWANZA', 'KWANZA', 'KWANZA', 'KWANZA'],
  'LAMBDA': ['SITA', 'SITA', 'SITA', 'SITA', 'SITA', 'SITA', 'SITA', 'SITA', 'SITA', 'SITA'],
  'MU': ['TATU', 'TATU', 'TATU', 'TATU', 'TATU', 'TATU', '', '', '', ''],
  'NU': ['KWANZA', 'KWANZA', 'KWANZA', 'KWANZA', 'HAPANA ORODHANI', 'HAPANA ORODHANI', 'HAPANA ORODHANI', 'HAPANA ORODHANI', 'HAPANA ORODHANI', 'HAPANA ORODHANI'],
};
/* Rows that are written out one by one: [team, role, name, from, to, source]. */
const ROWS = [
  // 2025, and the one row of the old record that crosses into 2026
  ['ALPHA', 'gmo', 'KWANZA', '2025-01-01', '2025-12-31', 'workbook'],
  ['BETA', 'gmo', 'KWANZA', '2025-01-01', '2025-12-31', 'workbook'],
  ['GAMMA', 'gmo', 'SABA', '2025-01-01', '2025-12-31', 'workbook'],
  ['DELTA', 'gmo', 'PILI', '2025-01-01', '2025-06-30', 'workbook'],
  ['DELTA', 'gmo', 'TATU', '2025-07-01', '2026-02-28', 'workbook'],
  // what the app recorded by itself from November on: the sheet's own names, under the sheet's own spelling of the team
  ['ALPHA', 'gmo', 'KWANZA MADEUP PWANI', '2026-11-12', OPEN, 'app'],
  ['BETA', 'gmo', 'PILI MADEUP ZIWA', '2026-11-12', OPEN, 'app'],
  ['GAMMA', 'gmo', 'SABA MADEUP MLIMA', '2026-11-12', OPEN, 'app'],
  ['DELTA', 'gmo', 'TATU MADEUP KUSINI', '2026-10-20', OPEN, 'app'],                  // it overlaps the old record's October
  ['EPSILON', 'gmo', 'KWANZA MADEUP PWANI', '2026-11-12', '2026-12-03', 'app'],       // a change of holder the app saw in December
  ['EPSILON', 'gmo', 'SABA MADEUP BONDE', '2026-12-04', OPEN, 'app'],
  ['ZETA-ONE', 'gmo', 'HAMSINI MADEUP KATI', '2026-11-12', OPEN, 'app'],
  ["ETA NG'OMBE", 'gmo', 'KENDA MADEUP JUU', '2026-11-12', OPEN, 'app'],
  ['THETA', 'gmo', 'TISA MADEUP KALE', '2026-11-12', OPEN, 'app'],
  ['IOTA', 'gmo', 'PILI MADEUP ZIWA', '2026-11-12', OPEN, 'app'],
  ['ETA-KAPPA', 'gmo', 'KWANZA MADEUP PWANI', '2026-11-12', OPEN, 'app'],
  ['NU', 'gmo', 'KWANZA MADEUP PWANI', '2026-11-12', OPEN, 'app'],
  // other roles: a list of GMOs must not touch one of these rows
  ['ALPHA', 'manager', 'MENEJA A', '2026-01-01', '2026-10-31', 'workbook'],
  ['ALPHA', 'manager', 'MENEJA MADEUP A', '2026-11-12', OPEN, 'app'],
  ['BETA', 'manager', 'MENEJA B', '2026-01-01', '2026-03-31', 'workbook'],
  ['BETA', 'manager', '', '2026-04-01', '2026-10-31', 'workbook'],
  ['BETA', 'manager', 'MENEJA MADEUP B', '2026-11-12', OPEN, 'app'],
  ['GAMMA', 'manager', 'MENEJA MADEUP C', '2026-11-12', OPEN, 'app'],
  ['GAMMA', 'manager', 'KWANZA', '2026-01-01', '2026-10-31', 'workbook'],        // a MANAGER whose name is a GMO's short name: a list of GMOs leaves it
  ['ALPHA', 'recovery', 'MREJESHAJI MADEUP', '2026-11-12', OPEN, 'app'],
];

/** Every row of team_holders before the fix. */
export function historyRows() {
  const rows = [];
  const add = (team, role, name, from, to, source) => rows.push({ team, role, name, from_date: from, to_date: to, source,
    stamped_at: source === 'app' ? '2026-11-12 09:00:00+00' : '2026-11-10 08:00:00+00' });
  for (const [team, months] of Object.entries(OLD)) {
    let i = 0;
    while (i < months.length) {
      if (months[i] == null) { i++; continue; }
      let j = i;
      while (j + 1 < months.length && months[j + 1] === months[i]) j++;
      add(team, 'gmo', months[i], first(i + 1), end(j + 1), 'workbook');
      i = j + 1;
    }
  }
  for (const r of ROWS) add(...r);
  return rows;
}

const q = s => "'" + String(s).replace(/'/g, "''") + "'";
/** The SQL that makes a scratch book this company: Teams & Staff, the history, and the mark that the old record was loaded. */
export function seedSql() {
  const h = historyRows();
  return ['delete from team_holders;', 'delete from teams;',
    'insert into teams (team, gmo, manager) values ' + SHEET.map(t => '(' + t.map(q).join(', ') + ')').join(', ') + ';',
    'insert into team_holders (team, role, name, from_date, to_date, source, stamped_at) values ' +
      h.map(r => '(' + [r.team, r.role, r.name, r.from_date, r.to_date, r.source, r.stamped_at].map(q).join(', ') + ')').join(', ') + ';',
    "insert into settings (key, value) values ('ANNUAL_HOLDERS_LOADED', '2026-11-10T08:00:00.000Z') on conflict (key) do update set value = excluded.value;",
  ].join('\n') + '\n';
}

/* WHAT THE BLOCKS MUST SAY OF THIS COMPANY. Counted by hand, team by team, for the months 1 to 11 the list names (K = already right,
   C = a different person, R = the same person written in full, H = held back):
     ALPHA    R 9, C 1 (March), K 1 (November: the app's own row)                    BETA     R 8, C 2 (March, May), K 1
     GAMMA    K 7 (January to June under the list's own spelling, and November), C 1 (July), R 3 (August to October)
     DELTA    R 10, K 1                                                              EPSILON  R 8, K 2 (September, November), C 1 (October)
     ZETA     R 10, K 1                                                              ETA      R 9, H 1 (September), K 1
     THETA    K 9, C 2 (April to nobody; November from the sheet's name to the list's)
     IOTA     R 7, K 1 of the 8 months it is named in                                ETA-KAPPA  C 1 (March), R 7, K 1 of 9
     LAMBDA   K 10, C 1 (November: nothing on file)                                  MU       R 5, C 2 (June, November), K 4
   and off the list, only written in full: IOTA March to May (3) and NU January to April (4). */
export const EXPECT = {
  lines: RUNS.length,
  named: 127, keep: 39, change: 11, full: 76, held: 1, offList: 7,
  total: '127 team-months on the list: 39 already right, 11 to change, 76 the same person to write in full, 1 held back. Off the list: 7 more to write in full',
  applied: /^APPLIED \| 11 team-months changed and 83 written in full: \d+ rows taken out, \d+ written, a copy kept as run 1 \|/,
  // who the system's own reader must name afterwards: [team as anybody may spell it, day, name]
  after: [
    ['ALPHA', '2026-03-31', 'KWANZA MADEUP PWANI'], ['ALPHA', '2025-06-30', 'KWANZA'],
    ['BETA', '2026-03-31', 'KWANZA MADEUP PWANI'], ['BETA', '2026-05-31', 'PILI MADEUP ZIWA'],
    ['GAMMA', '2026-06-30', 'SABA'], ['GAMMA', '2026-07-31', 'TATU MADEUP KUSINI'], ['GAMMA', '2026-08-31', 'SABA MADEUP MLIMA'], ['GAMMA', '2025-12-31', 'SABA'],
    ['DELTA', '2025-12-31', 'TATU'], ['DELTA', '2026-01-31', 'TATU MADEUP KUSINI'], ['DELTA', '2026-10-31', 'TATU MADEUP KUSINI'], ['DELTA', '2026-12-15', 'TATU MADEUP KUSINI'],
    ['EPSILON', '2026-09-30', ''], ['EPSILON', '2026-10-31', ''], ['EPSILON', '2026-11-30', 'KWANZA MADEUP PWANI'], ['EPSILON', '2026-12-15', 'SABA MADEUP BONDE'],
    ['ZETA ONE', '2026-02-28', 'HAMSINI MADEUP KATI'],
    ['ETA NGOMBE', '2026-08-31', 'KENDA MADEUP JUU'], ['ETA NGOMBE', '2026-09-30', 'KENDA'], ['ETA NGOMBE', '2026-10-31', 'KENDA MADEUP JUU'],
    ['THETA', '2026-03-31', 'SITINI'], ['THETA', '2026-04-30', ''], ['THETA', '2026-10-31', 'NANE'], ['THETA', '2026-11-30', 'NANE'], ['THETA', '2026-12-15', 'TISA MADEUP KALE'],
    ['IOTA', '2026-04-30', 'PILI MADEUP ZIWA'],
    ['ETA KAPPA', '2026-02-28', undefined], ['ETA KAPPA', '2026-03-31', 'KWANZA MADEUP PWANI'],
    ['LAMBDA', '2026-10-31', 'SITA'], ['LAMBDA', '2026-11-30', 'SITA'], ['LAMBDA', '2026-12-15', undefined],
    ['MU', '2026-05-31', 'TATU MADEUP KUSINI'], ['MU', '2026-06-30', ''], ['MU', '2026-11-30', ''],
    ['NU', '2026-02-28', 'KWANZA MADEUP PWANI'], ['NU', '2026-06-30', 'HAPANA ORODHANI'],
  ],
  // lines the COUNT block must hold: [what, a pattern over the whole line]
  count: [
    ['NAME', /\| NAME \| GMO \| from AUG \| SABA \| SABA MADEUP MLIMA \| written in full from that month on/],
    ['NAME', /\| NAME \| GMO \|  \| BONDE \| SABA MADEUP BONDE \| written in full: the same teams in December/],
    ['NAME', /\| NAME \| GMO \|  \| HAMSIN \| HAMSINI MADEUP KATI \| written in full: the same teams in December/],
    ['NAME', /\| NAME \| GMO \|  \| NANE \| NANE \| written as the list writes it: Teams and Staff names somebody else on its December teams today/],
    ['NAME', /\| NAME \| GMO \|  \| SITA \| SITA \| written as the list writes it: its December teams name nobody on Teams and Staff today/],
    ['HELD BACK', /\| HELD BACK \| ETA NG'OMBE \| SEP \| KENDA \| KENDANI \| not changed/],
    ['DECEMBER', /\| DECEMBER \| THETA \| DEC \| TISA MADEUP KALE \|  \| not written\. The list says NANE/],
    ['NOT ON TEAMS AND STAFF', /\| NOT ON TEAMS AND STAFF \| LAMBDA \|/],
    ['CHANGE', /\| CHANGE \| THETA \| APR \| SITINI \| nobody \| 1 team, GMO/],
    ['CHANGE', /\| CHANGE \| EPSILON \| OCT \| nothing on file \| nobody \| 1 team, GMO/],
    ['CHANGE', /\| CHANGE \| LAMBDA \| NOV \| nothing on file \| SITA \| 1 team, GMO/],
    ['CHANGE', /\| CHANGE \| THETA \| NOV \| TISA MADEUP KALE \| NANE \| 1 team, GMO/],
    ['CHANGE', /\| CHANGE \| GAMMA \| JUL \| SABA \| TATU MADEUP KUSINI \| 1 team, GMO/],
  ],
};
