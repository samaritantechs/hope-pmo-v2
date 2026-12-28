/* WHOSE ZONE -- the zone a signed-in person sees beside their name (api/_lib/zone.js).
 *
 *   "GMOs must see ther zone names infront of their name in login e.g
 *      MARK II - "LAKE ZONE"
 *      GMO · All teams · 2026-11-10-a"
 *   "in short after switching in system everyone must see their zone"
 *   "so team name with zone infront of it, manager gmo opm etc as such too"
 *   "If an officer has team - zone is automatic of the GMO's" ... "to the respective team's gmo"
 *   "So even manager - must have gmo of one of his team and auto match gmo and zone"
 *
 * Three things are held here: the rule itself, what it costs (one read, and only when the
 * sign-in asks), and that the page draws it on the name line without touching the version
 * checks that call the same route every few minutes. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';

const { zonesOfTeams, zonesOfUser, zoneLabel, zoneAnswer, zoneOfSignIn, teamsZoned, zoneGmoOf, ZONE_ROLE_COLS, ZONE_SHOWN, ZONE_GMOS_SHOWN, ZONE_BUDGET_MS } = await import('../api/_lib/zone.js');
const { fakeDb } = await import('./fake-db.mjs');
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

const TEAMS = [
  { team: 'MWANZA', zone: 'Lake Zone', gmo: 'Mark II', manager: 'ANNA', opm: 'OTTO', bike: 'BAKARI' },
  { team: 'GEITA', zone: 'LAKE ZONE ', gmo: 'MARK II', manager: 'BEN', opm: 'OTTO', collection: 'CHAUSIKU' },
  { team: 'VWAWA', zone: 'Southern Highlands', gmo: 'JUMA', manager: 'ANNA', legal: 'LEAH' },
  { team: 'TUNDURU', zone: 'South', gmo: 'JUMA', manager: 'DAUDI', credit: 'CAROL' },
  { team: 'KIGOMA', zone: 'West', gmo: 'WEMA', manager: 'DAUDI', credit: 'CAROL' },
  { team: 'HQ', zone: '', gmo: null, manager: 'HQ ONLY' },
];
const label = u => zoneLabel(zonesOfUser(u, TEAMS));

test('the owner\'s example: a GMO who holds ALL teams still sees the one zone they run', () => {
  assert.equal(label({ name: 'MARK II', role: 'GMO', teams: null }), 'LAKE ZONE');
});

test('a name is matched the way the portal matches a leader: trimmed, in capitals, in any role column', () => {
  assert.equal(label({ name: '  mark ii ', role: 'GMO', teams: null }), 'LAKE ZONE', 'case and spaces do not matter');
  for (const [name, col, want] of [['OTTO', 'opm', 'LAKE ZONE'], ['BAKARI', 'bike', 'LAKE ZONE'], ['CHAUSIKU', 'collection', 'LAKE ZONE'],
    ['LEAH', 'legal', 'SOUTHERN HIGHLANDS'], ['CAROL', 'credit', 'SOUTH, WEST']]) {
    assert.ok(ZONE_ROLE_COLS.includes(col));
    assert.equal(label({ name, role: 'X', teams: null }), want, name + ' is named under ' + col);
  }
  assert.equal(label({ name: 'MARK', role: 'GMO', teams: null }), '', 'half a name is somebody else');
});

test('a manager over two zones sees both, in order; past ' + ZONE_SHOWN + ' the rest are counted', () => {
  assert.equal(label({ name: 'ANNA', role: 'MANAGER', teams: null }), 'LAKE ZONE, SOUTHERN HIGHLANDS');
  assert.equal(zoneLabel(['A', 'B', 'C', 'D']), 'A, B +2');
  assert.equal(zoneLabel(['A', 'B']), 'A, B');
  assert.equal(zoneLabel([]), '');
  assert.equal(zoneLabel(null), '');
});

test('a team code is the team: it shows the team\'s zone and is never matched as a name', () => {
  assert.equal(label({ name: 'VWAWA · F.O', role: 'FIELD OFFICER', teams: ['VWAWA'], teamCode: true }), 'SOUTHERN HIGHLANDS');
  // a team whose name is also somebody's name on another team must not borrow that person's zone
  const rows = TEAMS.concat([{ team: 'ANNA', zone: 'Coast', gmo: 'X' }]);
  assert.equal(zoneLabel(zonesOfUser({ name: 'ANNA', role: 'FIELD OFFICER', teams: ['ANNA'], teamCode: true }, rows)), 'COAST');
});

test('named nowhere: the zones of the teams the code holds, exactly as the advance desk reads them', () => {
  assert.equal(label({ name: 'NOBODY', role: 'OPM', teams: ['geita', 'HQ'] }), 'LAKE ZONE', 'team names match whatever the case');
  assert.equal(label({ name: 'NOBODY', role: 'OPM', teams: ['TUNDURU', 'KIGOMA', 'VWAWA'] }), 'SOUTH, SOUTHERN HIGHLANDS +1');
  assert.equal(label({ name: 'NOBODY', role: 'OPM', teams: ['HQ'] }), '', 'a team with no zone gives none');
  assert.deepEqual(zonesOfTeams(TEAMS), ['LAKE ZONE', 'SOUTH', 'SOUTHERN HIGHLANDS', 'WEST'], 'one spelling a zone, in capitals, in order');
  const core = read('api/_lib/portal-core.js');
  // (the window grew from 260 with the comment that says why the teams are read through teamsZoned)
  assert.ok(/function advZones_\(user, teamRows\) \{[\s\S]{0,620}zonesOfTeams\(mine\)/.test(core),
    'advZones_ no longer reads zonesOfTeams: the advance desk and the name line are two definitions of a zone again');
});

test('a code with a team list is looked for among its own teams and nowhere else', () => {
  // CAROL is the credit analyst of TUNDURU (South) and KIGOMA (West) on Teams & Staff.
  assert.equal(label({ name: 'CAROL', role: 'CREDIT', teams: null }), 'SOUTH, WEST', 'holding every team: wherever she is named');
  assert.equal(label({ name: 'CAROL', role: 'CREDIT', teams: ['TUNDURU', 'MWANZA'] }), 'SOUTH',
    'named on one of her two teams: that team\'s zone, not both');
  assert.equal(label({ name: 'CAROL', role: 'CREDIT', teams: ['MWANZA'] }), 'LAKE ZONE',
    'a namesake on a team outside the code\'s own must not lend its zone: every screen she opens is MWANZA\'s');
  // never a zone the advance desk would not give the same code
  for (const u of [{ name: 'CAROL', teams: ['MWANZA'] }, { name: 'ANNA', teams: ['GEITA', 'KIGOMA'] }, { name: 'MARK II', teams: ['VWAWA'] }]) {
    const held = zonesOfTeams(TEAMS.filter(t => u.teams.includes(t.team)));
    for (const z of zonesOfUser(u, TEAMS)) assert.ok(held.includes(z), u.name + ' is shown ' + z + ', which is not a zone of the teams the code holds');
  }
});

test('named on teams that have no zone: the code\'s own teams answer instead', () => {
  assert.equal(label({ name: 'HQ ONLY', role: 'MANAGER', teams: ['KIGOMA'] }), 'WEST');
  assert.equal(label({ name: 'HQ ONLY', role: 'MANAGER', teams: null }), '');
});

test('an admin, or anybody holding every team and named nowhere, has no zone and none is invented', () => {
  assert.equal(label({ name: 'ADMIN', role: 'ADMIN', teams: null }), '');
  assert.deepEqual(zonesOfUser(null, TEAMS), []);
  assert.deepEqual(zonesOfUser({ name: '', role: 'X', teams: null }, TEAMS), [], 'a blank name matches no blank cell');
  assert.deepEqual(zonesOfUser({ name: 'MARK II', teams: null }, null), []);
});

test('no zone is said, not left blank: ALL ZONES for a code over every team, NO ZONE SET for teams without one', () => {
  // "am not seeing my zone yet" -- an ADMIN over all teams, named on no team
  assert.deepEqual(zoneAnswer({ name: 'MARK II', role: 'ADMIN', teams: null }, TEAMS.map(t => ({ ...t, gmo: 'SOMEBODY ELSE' }))),
    { zone: '', zones: [], zoneAll: true }, 'holds every team and is named nowhere: every zone, as the advance desk reads it');
  assert.deepEqual(zoneAnswer({ name: 'ADMIN', role: 'ADMIN', teams: null }, []), { zone: '', zones: [], zoneAll: true }, 'an empty Teams & Staff');
  // named, and the teams that name them have an empty ZONE cell: that is a gap on Teams & Staff, not "every zone"
  assert.deepEqual(zoneAnswer({ name: 'HQ ONLY', role: 'MANAGER', teams: null }, TEAMS), { zone: '', zones: [], zoneUnset: true });
  assert.deepEqual(zoneAnswer({ name: 'NOBODY', role: 'OPM', teams: ['HQ'] }, TEAMS), { zone: '', zones: [], zoneUnset: true }, 'a team list whose teams have no zone');
  assert.deepEqual(zoneAnswer({ name: 'HQ · F.O', role: 'FIELD OFFICER', teams: ['HQ'], teamCode: true }, TEAMS), { zone: '', zones: [], zoneUnset: true }, 'a team code on such a team');
  assert.deepEqual(zoneAnswer({ name: 'NOBODY', role: 'OPM', teams: ['NOT A TEAM'] }, TEAMS), { zone: '', zones: [], zoneUnset: true }, 'a team list naming no team of Teams & Staff');
  // a zone that IS known is never dressed as one of the two
  assert.deepEqual(zoneAnswer({ name: 'MARK II', role: 'GMO', teams: null }, TEAMS), { zone: 'LAKE ZONE', zones: ['LAKE ZONE'] });
  assert.deepEqual(zoneAnswer({ name: 'VWAWA · F.O', role: 'FIELD OFFICER', teams: ['VWAWA'], teamCode: true }, TEAMS), { zone: 'SOUTHERN HIGHLANDS', zones: ['SOUTHERN HIGHLANDS'] });
  assert.deepEqual(zoneAnswer(null, TEAMS), { zone: '', zones: [] }, 'nobody signed in: neither');
});

/* A TEAM'S ZONE IS ITS GMO'S.
     "If an officer has team - zone is automatic of the GMO's" ... "to the respective team's gmo"
     "So even manager - must have gmo of one of his team and auto match gmo and zone"
   Three officers were moved to teams whose ZONE cell on Teams & Staff was empty, and stayed filed under the zone
   they had left until somebody filled a cell. The owner's answer was the rule: nobody fills anything, the team is
   in its GMO's zone. */
const GMO_TEAMS = TEAMS.concat([
  { team: 'SENGEREMA', zone: '', gmo: ' mark   ii ', manager: 'NEEMA' },   // Mark II's other teams are LAKE ZONE
  { team: 'NEWALA', zone: null, gmo: 'Juma', manager: 'NEEMA' },           // JUMA's carry SOUTHERN HIGHLANDS and SOUTH: two zones, so none
  { team: 'LINDI', zone: '  ', gmo: 'NEW GMO', manager: 'OMAR' },          // a GMO none of whose teams has a zone
  { team: 'RUANGWA', zone: '', gmo: 'New Gmo' },
  { team: 'MASASI', zone: 'South', gmo: 'PILI' },                          // PILI: two teams in SOUTH, one in COAST: two zones, so none
  { team: 'MTWARA', zone: 'SOUTH', gmo: 'PILI' },
  { team: 'KILWA', zone: 'Coast', gmo: 'PILI' },
  { team: 'NACHINGWEA', gmo: 'pili' },                                     // no zone key at all
]);
// The rows are the memoised read every screen shares: a write into one must fail whichever test runs first. (GMO_TEAMS is
// TEAMS and more, so those are frozen too; a test file is a module, so a write into a frozen row throws.)
GMO_TEAMS.forEach(Object.freeze);
const zonedTeam = (rows, name) => teamsZoned(rows).find(t => t.team === name);

test('a team\'s zone is its GMO\'s: an empty ZONE cell takes the zone that GMO\'s other teams carry, when they all carry one', () => {
  const sengerema = zonedTeam(GMO_TEAMS, 'SENGEREMA');
  assert.equal(sengerema.zone, 'LAKE ZONE', 'the GMO is matched trimmed, in capitals, with runs of spaces as one');
  assert.equal(sengerema.zoneFromGmo, true);
  assert.equal(zonedTeam(GMO_TEAMS.slice().reverse(), 'SENGEREMA').zone, 'LAKE ZONE', 'whatever the order of the rows');
  // nothing is invented: no GMO, or a GMO with no team that carries a zone, is still no zone
  for (const name of ['HQ', 'LINDI', 'RUANGWA']) {
    const t = zonedTeam(GMO_TEAMS, name);
    assert.equal(String(t.zone == null ? '' : t.zone).trim(), '', name + ' was given a zone nobody typed and no GMO carries');
    assert.ok(!t.zoneFromGmo);
  }
});

/* THE RULE DOES NOT GUESS (docs/HANDOFF.md Part 52). Its first form took the zone MOST of the GMO's teams carried, a tie
   going A to Z. The live Teams & Staff then showed one GMO named on teams of four zones -- two, two, one and one -- and
   the tie had filed an officer under a zone by alphabet. A GMO named on teams of more than one zone has no one zone to
   give. */
test('the rule does not guess: a GMO named on teams of more than one zone gives no zone', () => {
  // PILI: two teams in SOUTH and one in COAST. "Most" would say SOUTH; it is not PILI's one zone.
  for (const rows of [GMO_TEAMS, GMO_TEAMS.slice().reverse()]) {
    const t = zonedTeam(rows, 'NACHINGWEA');
    assert.equal(t.zone || '', '', 'a team took the zone MOST of its GMO\'s teams carry: that is a choice, and the rule makes none');
    assert.ok(!t.zoneFromGmo);
  }
  // JUMA: one team in SOUTHERN HIGHLANDS and one in SOUTH. A tie went A to Z once.
  assert.equal(zonedTeam(GMO_TEAMS, 'NEWALA').zone || '', '', 'a tie between two zones was settled by alphabet');
  // the live case: a GMO named on teams of four zones, two, two, one and one
  const live = [
    { team: 'T1', zone: 'ZONE M', gmo: 'STAND IN' }, { team: 'T2', zone: 'ZONE M', gmo: 'STAND IN' },
    { team: 'T3', zone: 'ZONE T', gmo: 'STAND IN' }, { team: 'T4', zone: 'ZONE T', gmo: 'STAND IN' },
    { team: 'T5', zone: 'ZONE W', gmo: 'STAND IN' }, { team: 'T6', zone: 'ZONE N', gmo: 'STAND IN' },
    { team: 'T7', zone: '', gmo: 'Stand  In' },
  ];
  assert.equal(zonedTeam(live, 'T7').zone, '');
  assert.deepEqual(zoneAnswer({ name: 'T7 · F.O', role: 'FIELD OFFICER', teams: ['T7'], teamCode: true }, live), { zone: '', zones: [], zoneUnset: true },
    'said, as for a team with no GMO: NO ZONE SET is the cue to type its ZONE');
  // one ZONE typed on the team settles it, whatever its GMO's other teams carry
  assert.equal(zonedTeam(live.map(t => (t.team === 'T7' ? { ...t, zone: 'Zone N' } : t)), 'T7').zone, 'Zone N');
  // a GMO whose teams all carry ONE zone still gives it, however many teams that is
  const one = zonedTeam(live.filter(t => !/ZONE [TWN]/.test(t.zone)), 'T7');
  assert.equal(one.zone, 'ZONE M'); assert.equal(one.zoneFromGmo, true);
  // the GMO himself, named on those teams, sees all his zones as before
  assert.equal(zoneLabel(zonesOfUser({ name: 'STAND IN', role: 'GMO', teams: null }, live)), 'ZONE M, ZONE N +2');
});

/* ONE ZONE, HOWEVER ITS CELLS WERE SPACED. A zone was compared trimmed and in capitals, and a GMO's name with runs of
   blanks as one. Under the rule that never chooses that difference bites: "DAR  EAST" typed with two spaces on one team
   and "DAR EAST" on another made their GMO "a GMO over two zones", and every empty team of that GMO lost its zone. Found
   by review. A zone is now compared exactly as a GMO's name is. */
test('one zone is one zone however its cells were spaced: a doubled or pasted blank inside a ZONE cell does not split a GMO', () => {
  const rows = [
    { team: 'B1', zone: 'DAR  EAST', gmo: 'GMO B' },                 // two spaces
    { team: 'B2', zone: 'Dar East', gmo: 'GMO B' },
    { team: 'B3', zone: 'DAR' + String.fromCharCode(160) + 'EAST ', gmo: 'GMO B' },   // a no-break space, pasted
    { team: 'B4', zone: '', gmo: 'gmo  b' },
    { team: 'C1', zone: 'DAR EAST', gmo: 'GMO C' }, { team: 'C2', zone: 'DAR-EAST', gmo: 'GMO C' }, { team: 'C3', zone: '', gmo: 'GMO C' },
  ];
  const zoned = teamsZoned(rows);
  assert.equal(zoned[3].zone, 'DAR EAST', 'three spacings of one zone made their GMO a GMO over several zones');
  assert.equal(zoned[3].zoneFromGmo, true);
  assert.deepEqual(zonesOfTeams(zoned.slice(0, 4)), ['DAR EAST'], 'the same zone was listed more than once');
  assert.deepEqual(zoneAnswer({ name: 'GMO B', role: 'GMO', teams: null }, rows), { zone: 'DAR EAST', zones: ['DAR EAST'] });
  // a mark is not a blank: DAR-EAST is another spelling, the GMO is over two zones, and none is taken
  assert.equal(zoned[6].zone, '');
  assert.equal(zoned[0], rows[0], 'a team with its own zone is the very row, as typed');
});

test('what is typed in a team\'s own ZONE cell always stands, and the rows given are not changed', () => {
  // A FRESH copy, frozen through and through. The first form of this test took its "before" picture of the shared fixture
  // after an earlier test had already passed it through teamsZoned, so a teamsZoned that wrote into its rows had done its
  // writing before the picture was taken, and the test passed. A frozen row cannot be written into at all: it throws.
  const fresh = Object.freeze(JSON.parse(JSON.stringify(GMO_TEAMS)).map(Object.freeze));
  const before = JSON.stringify(fresh);
  assert.doesNotThrow(() => teamsZoned(fresh), 'teamsZoned wrote into the rows it was given: they are the memoised read every screen shares');
  assert.equal(JSON.stringify(fresh), before);
  for (const t of teamsZoned(fresh)) if (t.zoneFromGmo) assert.ok(!fresh.includes(t), t.team + ' took its GMO\'s zone in the very row it was given, not in a copy');
  const zoned = teamsZoned(GMO_TEAMS);
  assert.equal(zoned.length, GMO_TEAMS.length);
  for (let i = 0; i < GMO_TEAMS.length; i++) {
    const was = GMO_TEAMS[i], is = zoned[i];
    assert.equal(is.team, was.team, 'the rows come back in the order they were given');
    if (String(was.zone == null ? '' : was.zone).trim()) assert.equal(is, was, was.team + ' has its own ZONE and must come back untouched, the very row');
  }
  // KILWA is typed Coast although its GMO's other teams are SOUTH: what is typed on the team stands
  assert.equal(zonedTeam(GMO_TEAMS, 'KILWA').zone, 'Coast');
  assert.deepEqual(teamsZoned(null), []);
  assert.deepEqual(teamsZoned([]), []);
  assert.deepEqual(teamsZoned([null, { team: 'X' }]), [null, { team: 'X' }], 'a hole in the rows is passed over');
});

/* A DASH IS NOT A PERSON, AND NOT A ZONE. The repository has one definition of "nobody named" (nameOrNull in parse.js).
   A GMO cell that holds a dash was read as a GMO called "-", so every team with a dash there was "one GMO's teams" and a
   team with no zone took a stranger's: its code then listed that zone's staff on the advance desk. Found by review. */
test('a dash is not a person, and not a zone: a cell that names nobody gives and takes no zone', () => {
  const rows = [
    { team: 'D1', zone: 'LAKE ZONE', gmo: '-' }, { team: 'D2', zone: '', gmo: '-' },                 // the same dash: not one GMO's teams
    { team: 'W1', zone: 'RZ W', gmo: 'NO GMO' }, { team: 'W2', zone: null, gmo: 'no gmo' },          // nor the same words
    { team: 'N1', zone: 'COAST', gmo: 'N/A' }, { team: 'N2', zone: '', gmo: 'n/a' },
    { team: 'U1', zone: 'COAST', gmo: '(unassigned)' }, { team: 'U2', zone: '', gmo: '(Unassigned)' },
    { team: 'Z1', zone: '\u2014', gmo: 'PILI' }, { team: 'Z2', zone: 'South', gmo: 'pili' },          // a dash in ZONE is an empty cell: it takes PILI's
    { team: 'Z3', zone: 'N/A', gmo: 'ALONE' },                                                       // ... and with no GMO's zone it is handed on empty
    { team: 'Z4', zone: 'None', gmo: 'PILI' },                                                       // "None" is not a zone PILI's teams carry
    { team: 'R1', zone: 'NORTH WEST', gmo: 'NOEL NOBODY' }, { team: 'R2', zone: '', gmo: 'noel  nobody' },   // real names that only begin like one
    { team: 'R3', zone: 'NONE SUCH', gmo: 'NORA' }, { team: 'R4', zone: ' ', gmo: 'Nora' },
  ];
  const before = JSON.stringify(rows);
  const z = name => teamsZoned(rows).find(t => t.team === name);
  for (const name of ['D2', 'W2', 'N2', 'U2']) {
    assert.equal(z(name).zone || '', '', name + ' took a zone from a team that merely has the same placeholder in its GMO cell');
    assert.ok(!z(name).zoneFromGmo);
  }
  assert.equal(z('Z1').zone, 'SOUTH'); assert.equal(z('Z1').zoneFromGmo, true);
  assert.equal(z('Z4').zone, 'SOUTH', 'a placeholder in a ZONE cell is not counted among the zones a GMO\'s teams carry');
  assert.equal(z('Z3').zone, '', 'a ZONE cell that names no zone is handed on as the empty cell it is');
  assert.equal(z('R2').zone, 'NORTH WEST'); assert.equal(z('R4').zone, 'NONE SUCH', 'a real name or zone that begins like a placeholder is a name');
  assert.equal(JSON.stringify(rows), before, 'the rows given are not changed');
  // what a person then sees: said, never a zone called "-" or "N/A", and never a stranger's
  assert.deepEqual(zoneAnswer({ name: 'D2 \u00b7 F.O', role: 'FIELD OFFICER', teams: ['D2'], teamCode: true }, rows), { zone: '', zones: [], zoneUnset: true });
  assert.deepEqual(zoneAnswer({ name: 'Z3 \u00b7 F.O', role: 'FIELD OFFICER', teams: ['Z3'], teamCode: true }, rows), { zone: '', zones: [], zoneUnset: true });
  assert.deepEqual(zoneAnswer({ name: 'Z1 \u00b7 F.O', role: 'FIELD OFFICER', teams: ['Z1'], teamCode: true }, rows), { zone: 'SOUTH', zones: ['SOUTH'] });
  // the definition is the repository's, not a second one: the same cells the importer stores as NULL
  const zone = read('api/_lib/zone.js');
  // (the reading itself lives in parse.js beside nameOrNull since 1 Dec 2026, so that the call app can ask it without importing this file: handbook Part 186)
  assert.ok(/import \{ leaderCell \} from '\.\/parse\.js';/.test(zone) && /\nconst cell = leaderCell;/.test(zone),
    'zone.js no longer asks the one reading of who is nobody: it tests a cell for emptiness again');
  assert.ok(/export function leaderCell\(v\) \{ const s = nameOrNull\(v\); return s === null \|\| NO_ONE\.test\(s\) \? '' : s; \}/.test(read('api/_lib/parse.js')), 'and that reading asks nameOrNull who is nobody');
});

test('a cell pasted from Excel or WhatsApp: a no-break space, a tab or a line break is a blank', () => {
  const rows = [
    { team: 'P1', zone: 'RZ A\n', gmo: 'GMO\u00A0ONE' },         // a no-break space inside the GMO's name
    { team: 'P2', zone: '\t', gmo: ' gmo   one\u00A0' },          // a ZONE cell holding only a tab is empty
    { team: 'P3', zone: '\u00A0', gmo: 'GMO\tONE' },
  ];
  const zoned = teamsZoned(rows);
  assert.equal(zoned[1].zone, 'RZ A'); assert.equal(zoned[2].zone, 'RZ A');
  assert.equal(zoned[0], rows[0], 'the team with its own zone is the very row');
});

test('the name line follows it: the team\'s officers, its manager and its GMO see the GMO\'s zone, not NO ZONE SET', () => {
  // a team code: "If an officer has team - zone is automatic of the GMO's"
  assert.deepEqual(zoneAnswer({ name: 'SENGEREMA · F.O', role: 'FIELD OFFICER', teams: ['SENGEREMA'], teamCode: true }, GMO_TEAMS),
    { zone: 'LAKE ZONE', zones: ['LAKE ZONE'] }, 'the GMO\'s other teams lie outside the code\'s own team and still decide its zone');
  // "So even manager - must have gmo of one of his team": NEEMA manages SENGEREMA and NEWALA, neither with a ZONE of its
  // own. SENGEREMA's GMO has one zone and NEWALA's is over two: one of his teams is enough to put him in a zone.
  assert.equal(zoneLabel(zonesOfUser({ name: 'NEEMA', role: 'MANAGER', teams: null }, GMO_TEAMS)), 'LAKE ZONE');
  assert.equal(zoneLabel(zonesOfUser({ name: 'NEEMA', role: 'MANAGER', teams: ['SENGEREMA'] }, GMO_TEAMS)), 'LAKE ZONE');
  // a code that only holds a team whose GMO is over two zones: no zone is taken, and that is said
  assert.deepEqual(zoneAnswer({ name: 'NOBODY', role: 'OPM', teams: ['NACHINGWEA', 'HQ'] }, GMO_TEAMS), { zone: '', zones: [], zoneUnset: true });
  // the GMO himself is unchanged by it: his zones were already his teams'
  assert.deepEqual(zoneAnswer({ name: 'MARK II', role: 'GMO', teams: null }, GMO_TEAMS), { zone: 'LAKE ZONE', zones: ['LAKE ZONE'] });
  // and where the GMO has no zone either, it is still said, not left blank
  assert.deepEqual(zoneAnswer({ name: 'LINDI · F.O', role: 'FIELD OFFICER', teams: ['LINDI'], teamCode: true }, GMO_TEAMS), { zone: '', zones: [], zoneUnset: true });
  assert.deepEqual(zoneAnswer({ name: 'OMAR', role: 'MANAGER', teams: null }, GMO_TEAMS), { zone: '', zones: [], zoneUnset: true });
});

test('the advance desk reads the teams through the same rule, before it filters by team, and it costs no read', async () => {
  const core = read('api/_lib/portal-core.js');
  // (Part 154 imports zoneAnswer and zoneLabel beside them, for the earners' ROLE.BRANCH column: the same rule, never a second one.)
  // (and zoneGmos since Part 306: the GMO beside a zone moved into zone.js, so that the calls report names it by the same rule)
  // (and zoneGmoOf since Part 327: the zone and the GMO of one person in one cell, for HOPE Admin's Top 50: the zone by this rule, the GMO off the same teams)
  assert.ok(/import \{ zonesOfTeams, teamsZoned(, zoneAnswer, zoneLabel)?(, zoneGmos)?(, zoneGmoOf)? \} from '\.\/zone\.js';/.test(core));
  assert.ok(/function advZones_\(user, teamRows\) \{[\s\S]{0,560}const mine = teamsZoned\(teamRows\)\.filter\(t => teamAllowed\(user, t\.team\)\);\s*\n\s*const zones = zonesOfTeams\(mine\);/.test(core),
    'advZones_ no longer reads the teams through teamsZoned BEFORE filtering by team: a team with an empty ZONE cell would hold no zone on the '
    + 'advance desk while the name line shows its GMO\'s, and its officers could not find their own names');
  // the sign-in still makes ONE read, of the same eleven columns: the GMO column was already among them
  const db0 = fakeDb({ teams: GMO_TEAMS });
  const asked = [];
  const db = { from(n) { const q = db0.from(n); return { select(cols) { asked.push(n + ': ' + cols); return q.select(cols); } }; } };
  assert.deepEqual(await zoneOfSignIn(db, { name: 'SENGEREMA · F.O', role: 'FIELD OFFICER', teams: ['SENGEREMA'], teamCode: true }), { zone: 'LAKE ZONE', zones: ['LAKE ZONE'] });
  assert.deepEqual(asked, ['teams: team, zone, ' + ZONE_ROLE_COLS.join(', ')], 'the zone of a team\'s GMO is worked out from the rows already read');
  assert.ok(ZONE_ROLE_COLS.includes('gmo'));
});

test('a zone that could not be read is neither: the name stays bare rather than say ALL ZONES of a book that did not answer', async () => {
  const errors = { from() { return { select: async () => ({ data: null, error: { message: 'timeout' } }) }; } };
  const got = await zoneOfSignIn(errors, { name: 'ADMIN', role: 'ADMIN', teams: null });
  assert.deepEqual(got, { zone: '', zones: [] });
  assert.ok(!('zoneAll' in got) && !('zoneUnset' in got));
  const ok = await zoneOfSignIn(fakeDb({ teams: TEAMS }), { name: 'ADMIN', role: 'ADMIN', teams: null });
  assert.deepEqual(ok, { zone: '', zones: [], zoneAll: true }, 'read, and it is every zone');
});

test('the sign-in\'s answer costs ONE read of the teams table', async () => {
  const db0 = fakeDb({ teams: TEAMS });
  let trips = 0; const tables = [];
  // the counter test/speed.test.mjs uses: a request is counted where it is answered, however it was chained
  const wrap = q => new Proxy(q, { get(o, p) {
    if (p === 'then') return (res, rej) => o.then(r => { trips++; return res(r); }, rej);
    const v = o[p];
    return typeof v === 'function' ? (...a) => { const out = v.apply(o, a); return out === o ? wrap(o) : out; } : v;
  } });
  const db = { from(n) { tables.push(n); return wrap(db0.from(n)); } };
  const out = await zoneOfSignIn(db, { name: 'MARK II', role: 'GMO', teams: null });
  assert.deepEqual(out, { zone: 'LAKE ZONE', zones: ['LAKE ZONE'] });
  assert.equal(trips, 1, 'one round trip');
  assert.deepEqual(tables, ['teams'], 'and nothing but the teams table');
});

test('a database without the zone column, or a read that fails, is "no zone" and never a failed sign-in', async () => {
  const none = { zone: '', zones: [] };
  // The rows still carry a zone: only a refused read, honoured, can make this "no zone".
  const noColumn = fakeDb({ teams: TEAMS }, { missingColumns: { teams: ['zone', 'legal', 'collection'] } });
  assert.deepEqual(await zoneOfSignIn(noColumn, { name: 'MARK II', teams: null }), none, 'the migration has not been run');
  const errorWithRows = { from() { return { select: async () => ({ data: TEAMS, error: { code: '42703', message: 'column teams.zone does not exist' } }) }; } };
  assert.deepEqual(await zoneOfSignIn(errorWithRows, { name: 'MARK II', teams: null }), none, 'an error is an error, whatever came with it');
  const rejects = { from() { return { select: () => Promise.reject(new Error('socket hang up')) }; } };
  assert.deepEqual(await zoneOfSignIn(rejects, { name: 'MARK II', teams: null }), none);
  const throws = { from() { throw new Error('the database is not answering'); } };
  assert.deepEqual(await zoneOfSignIn(throws, { name: 'MARK II', teams: null }), none);
  const errors = { from() { return { select: async () => ({ data: null, error: { message: 'timeout' } }) }; } };
  assert.deepEqual(await zoneOfSignIn(errors, { name: 'MARK II', teams: null }), none);
  assert.deepEqual(await zoneOfSignIn(fakeDb({ teams: [] }), { name: 'MARK II', teams: null }), { zone: '', zones: [], zoneAll: true },
    'an empty teams table was READ: a code over every team holds every zone of it');
});

test('a slow teams table does not hold the sign-in: past the budget the answer is "no zone"', async () => {
  const none = { zone: '', zones: [] };
  assert.ok(ZONE_BUDGET_MS > 0 && ZONE_BUDGET_MS <= 2000, 'the budget is a ceiling on a decoration, not a wait: ' + ZONE_BUDGET_MS);
  const after = ms => ({ from() { return { select: () => new Promise(r => setTimeout(() => r({ data: TEAMS, error: null }), ms)) }; } });
  let t0 = Date.now();
  assert.deepEqual(await zoneOfSignIn(after(400), { name: 'MARK II', teams: null }, 25), none, 'the read was still out when the budget ended');
  assert.ok(Date.now() - t0 < 300, 'and the sign-in was not kept for the read: ' + (Date.now() - t0) + ' ms');
  const never = { from() { return { select: () => new Promise(() => {}) }; } };
  t0 = Date.now();
  assert.deepEqual(await zoneOfSignIn(never, { name: 'MARK II', teams: null }, 25), none, 'a read that never answers');
  assert.ok(Date.now() - t0 < 300);
  assert.deepEqual(await zoneOfSignIn(after(5), { name: 'MARK II', teams: null }, 500), { zone: 'LAKE ZONE', zones: ['LAKE ZONE'] }, 'inside the budget it is read');
});

test('/api/me reads the zone only when the sign-in asks, and beside its other reads', () => {
  const me = read('api/me.js');
  // Declared WITHOUT an await: the read is started here and collected at the end, beside the others.
  // Since handbook Part 342 the same read hands on the team rows it answered with (its fourth argument), for the rule that makes the HR card follow the code:
  // the gate, the budget and the one read are unchanged, and the rule reads the teams no second time.
  const decl = "const zoneAsked = String(req.query.zone || '') === '1' ? zoneOfSignIn(supabase, user, ZONE_BUDGET_MS, rows => { teamRowsSeen = rows; }) : null;";
  assert.ok(me.includes(decl),
    'the zone is no longer started by ?zone=1 alone and left running: either every version check pays a read for it, or the sign-in waits on it');
  assert.ok(/\.\.\.\(zoneAsked \? await zoneAsked : \{\}\)/.test(me), 'the answer is not on the reply');
  const at = me.indexOf(decl), firstOther = me.indexOf('withoutIdleApprovalTab(supabase, user, user.tabs)');
  assert.ok(at >= 0 && firstOther >= 0 && at < firstOther,
    'the zone read is started after the other reads: the sign-in is a round trip slower for it');
  assert.ok(me.indexOf('await zoneAsked') > me.indexOf('await isSystemOpen(supabase)'), 'and collected after them');
});

test('the sign-in\'s zone read hands on the rows it answered with, inside its budget and only then; a listener that throws changes nothing', async () => {
  const user = { name: 'MARK II', role: 'GMO', teams: null };
  let got = null;
  const db = fakeDb({ teams: TEAMS });
  const out = await zoneOfSignIn(db, user, 500, rows => { got = rows; });
  assert.deepEqual(out, await zoneOfSignIn(db, user), 'the answer is the same with or without a listener');
  assert.equal(Array.isArray(got) && got.length, TEAMS.length, 'every team row of the one read');
  assert.ok(got.every(r => 'team' in r && 'zone' in r && 'gmo' in r), 'with what the zone rule reads');
  // a listener that throws: the zone is answered all the same
  assert.deepEqual(await zoneOfSignIn(db, user, 500, () => { throw new Error('boom'); }), out);
  // a read that failed, and one that outlived its budget: no rows are handed on (a half-known book is never taken for the whole one)
  let late = 'untouched';
  const errors = { from: () => ({ select: () => Promise.resolve({ data: null, error: { message: 'down' } }) }) };
  assert.deepEqual(await zoneOfSignIn(errors, user, 500, rows => { late = rows; }), { zone: '', zones: [] });
  const slow = { from: () => ({ select: () => new Promise(resolve => setTimeout(() => resolve({ data: TEAMS, error: null }), 200)) }) };
  assert.deepEqual(await zoneOfSignIn(slow, user, 20, rows => { late = rows; }), { zone: '', zones: [] });
  await new Promise(resolve => setTimeout(resolve, 260));
  assert.equal(late, 'untouched', 'nothing is handed on after the budget has ended');
});

// "Leaders (GMOs and managers) signing in by Staff ID, their names taken from HR" (15 Dec 2026):
// linkedStaffName (auth.js) rides the SAME ?zone=1 gate as zoneAsked and starsAsked above --
// the real sign-in moment, never the page's frequent version poll -- mirroring that test exactly.
test('/api/me reads the HR-linked staff name only when the sign-in asks, beside the zone and the stars', () => {
  const me = read('api/me.js');
  // Since handbook Part 342 the same read hands the live card on (its third argument), for the rule that makes the HR card follow the code: the gate is unchanged.
  const decl = "const staffNameAsked = String(req.query.zone || '') === '1' ? linkedStaffName(user.code, supabase, card => { linkedCard = card; }) : null;";
  assert.ok(me.includes(decl), 'started only behind ?zone=1, same as zoneAsked and starsAsked');
  assert.ok(me.includes('import { authCodeResolvedPortal, linkedStaffName, withApi } from \'./_lib/auth.js\';'), 'imported from auth.js, not a second definition');
  assert.ok(/const linkedName = staffNameAsked \? await staffNameAsked : null;/.test(me), 'collected once, not re-awaited twice');
  assert.ok(/name: linkedName \|\| user\.name,/.test(me), 'the linked name wins, but the access code\'s own name is the fallback, never blank');
  const at = me.indexOf(decl), firstOther = me.indexOf('withoutIdleApprovalTab(supabase, user, user.tabs)');
  assert.ok(at >= 0 && firstOther >= 0 && at < firstOther, 'started after the other reads, beside the zone and the stars');
});

test('the page asks for the zone at sign-in only, and writes it beside the name as text', () => {
  const app = read('public/app.html');
  const asks = app.match(/fetch\('\/api\/me\?code='[^)]*\)[^)]*\)/g) || [];
  const withZone = asks.filter(a => a.includes("'&zone=1&via='") || a.includes(" '&zone=1&via=' "));   // the sign-ins also say where the page runs (handbook Part 182)
  // Three, not two, since leaderStaffIdSet's own Save (15 Dec 2026): the typed sign-in, the
  // stored-code sign-in, and a leader's own link-then-refresh -- the SAME real identity moment
  // as the other two (it asks for the zone so a changed name never drops the zone already shown
  // beside it), never the frequent, zone-less version checks `plain` below counts.
  assert.equal(withZone.length, 3, 'the typed sign-in, the stored-code sign-in and the staff-ID link refresh ask for the zone: ' + JSON.stringify(asks));
  assert.ok(withZone.some(a => a.includes('encodeURIComponent(code)')) && withZone.some(a => a.includes('encodeURIComponent(saved)'))
    && withZone.some(a => a.includes('encodeURIComponent(S.code)')));
  // the version checks (every fifteen minutes; every deck refetch) and the HOPE LOAN switch ask for the build alone
  const plain = asks.filter(a => a.includes('encodeURIComponent(S.code)') && !a.includes('zone=1'));
  assert.ok(plain.length >= 3 && plain.every(a => !a.includes('zone')), 'a version check now pays for the zone read: ' + JSON.stringify(plain));
  assert.ok(app.includes(`var zoneText = me.zone || (me.zoneAll ? 'ALL ZONES' : (me.zoneUnset ? 'NO ZONE SET' : ''));`),
    'no zone is no longer said: a name with nothing beside it cannot be told from a fault');
  assert.ok(app.includes(`$('#meName').textContent = me.name + (zoneText ? ' - "' + zoneText + '"' : '');`),
    'the name line is not  NAME - "ZONE"  any more, or it stopped being written as text');
  assert.ok(!/#meName'\)\.innerHTML/.test(app), 'a name or a zone typed on Teams & Staff must never be drawn as markup');
  // the HOPE LOAN switch asks /api/me again without the zone and replaces S.me: the zone already held is kept
  // (Part 213 adds stars/starsPct to the same merge-back, on the same line, for the same reason: see test/stars.test.mjs.)
  assert.ok(/if \(S\.me && x\.body\.zone === undefined\) \{ x\.body\.zone = S\.me\.zone; x\.body\.zones = S\.me\.zones; x\.body\.zoneAll = S\.me\.zoneAll; x\.body\.zoneUnset = S\.me\.zoneUnset;[^}]*\}\s*\n\s*S\.me = x\.body;/.test(app),
    'replacing S.me drops the zone the sign-in paid for');
});

test('neither the upload nor the call app reads a zone for anybody\'s name', () => {
  // zoneOfSignIn is the PER-REQUEST zone lookup of Part 46 ("everyone sees their zone beside
  // their name"): it makes its own read of the teams table on every sign-in it is asked for,
  // and neither sacred path may ever pay that (CLAUDE.md section 1). call-core.js is exempt
  // from the broader "no zone.js at all" rule as of 14 Dec 2026: its one import is teamsZoned,
  // a pure function with no read of its own, called only on teamRows -- the exact array
  // register() already fetches unconditionally for the team-code match a line above (fetchAll
  // over teams, read whether or not this correction ever fires) -- to resolve a Field Officer's
  // zone by the GMO-fallback rule instead of trusting a team's own, often-blank cell. The next
  // test pins that this import costs the sacred path nothing.
  // zoneGmos (Part 306, the owner's order of 23 Dec: the GMO's name in the report's zone list) is the second: pure as well, and called
  // only on the teamRows the leader's report has already read.
  // zonesOfUser and zoneLabel (Part 311, the owner's order of 23 Dec: a GMO's line on Ripoti names their zone) are the third and fourth: pure too, and called only in the leader's report on those
  // same teamRows, once a GMO line.
  for (const f of ['api/upload.js', 'api/call.js']) {
    assert.ok(!/zone\.js|zoneOfSignIn/.test(read(f)), f + ' now reads the sign-in zone: count the read (CLAUDE.md section 1)');
  }
  const core = read('api/_lib/call-core.js');
  assert.ok(!/zoneOfSignIn/.test(core), 'call-core.js now reads the sign-in zone: count the read (CLAUDE.md section 1)');
  assert.ok(/import \{ teamsZoned, zoneGmos, zonesOfUser, zoneLabel \} from '\.\/zone\.js';/.test(core), 'call-core.js\'s only zone.js import must stay exactly these four, pure functions');
  // That the fold costs no read of its own is pinned functionally, by counting table reads
  // through a real register() call: test/call.test.mjs, "a team mismatch resolves the zone...".
});

/* THE ZONE AND THE GMO OF ONE PERSON, IN ONE CELL (zoneGmoOf; handbook Part 327) -- "zone + GMO name in the same column" (the owner, 26 Dec 2026). The zone is the
   rule above and nothing else; the GMO is read off the same teams. */
const ZG_TEAMS = [
  { team: 'A1', zone: 'NORTH', gmo: 'Asha  K', manager: 'MGR M', opm: 'OTTO' },
  { team: 'A2', zone: '', gmo: 'ASHA K', manager: 'MGR M', opm: 'OTTO' },                 // no ZONE cell: its GMO's (NORTH)
  { team: 'A3', zone: 'NORTH', gmo: 'BETA G', manager: 'NURU', opm: 'OTTO' },             // a second GMO in the same zone
  { team: 'B1', zone: 'SOUTH', gmo: 'CHIKU', manager: 'NURU', opm: 'OTTO' },
  { team: 'C1', zone: 'EAST', gmo: 'DAUDI', opm: 'OTTO' },
  { team: 'D1', zone: 'WEST', gmo: 'ELIYA', opm: 'OTTO' },
  { team: 'E1', zone: '', gmo: '-', manager: 'PENDO' },                                   // nobody and nothing
  { team: 'W1', zone: 'LAKE', gmo: 'WIDE' }, { team: 'W2', zone: 'COAST', gmo: 'WIDE' },
  { team: 'W3', zone: '', gmo: 'WIDE', manager: 'RAMA' },                                 // its GMO is on teams of two zones: no one zone to give
];
const ZG_USERS = [
  { name: 'MGR M', teams: ['A1', 'A2'] }, { name: 'MGR M', teams: null }, { name: 'NURU', teams: null }, { name: 'NURU', teams: ['B1'] }, { name: 'OTTO', teams: null },
  { name: 'ASHA K', teams: null }, { name: 'PENDO', teams: ['E1'] }, { name: 'PENDO', teams: null }, { name: 'RAMA', teams: null }, { name: 'RAMA', teams: ['W3', 'A1'] },
  { name: 'NOBODY', teams: null }, { name: 'NOBODY', teams: ['A3', 'B1'] }, { name: 'NOBODY', teams: [] }, { name: '', teamCode: true, teams: ['A2'] },
  { name: 'A2 \u00b7 F.O', teamCode: true, teams: ['A2'] }, { name: '', teamCode: true, teams: ['E1'] }, { name: '', teamCode: true, teams: ['W3'] },
  { name: '', teamCode: true, teams: ['NOT A TEAM'] }, { name: '', teamCode: true, teams: [] },
];

test('zoneGmoOf: THE ZONE IS zoneAnswer\'s, for every kind of person on two sets of teams, and so is "holds every zone"', () => {
  for (const teams of [ZG_TEAMS, TEAMS]) for (const u of ZG_USERS.concat([{ name: 'MARK II', teams: null }, { name: 'ANNA', teams: ['VWAWA'] }, { name: 'HQ ONLY', teams: null }])) {
    const a = zoneAnswer(u, teams), g = zoneGmoOf(u, teams);
    assert.deepEqual(g.zones, a.zones, JSON.stringify(u));
    assert.equal(g.zone, a.zone, JSON.stringify(u));
    assert.equal(!!g.zoneAll, !!a.zoneAll, JSON.stringify(u));
  }
});

test('zoneGmoOf: THE GMO IS READ OFF THE SAME TEAMS as the zone, and the cell reads "ZONE - GMO"', () => {
  const t = u => zoneGmoOf(u, ZG_TEAMS).text;
  assert.equal(t({ name: '', teamCode: true, teams: ['A1'] }), 'NORTH - ASHA K', 'an officer by the team: its zone and its own GMO, blanks in the name as one');
  assert.equal(t({ name: '', teamCode: true, teams: ['A2'] }), 'NORTH - ASHA K', 'a team with no ZONE cell is in its GMO\'s zone');
  assert.equal(t({ name: '', teamCode: true, teams: ['A3'] }), 'NORTH - BETA G', 'the team\'s own GMO, not every GMO of the zone');
  assert.equal(t({ name: 'MGR M', teams: null }), 'NORTH - ASHA K', 'a manager by the teams that name them');
  assert.equal(t({ name: 'NURU', teams: null }), 'NORTH, SOUTH - BETA G / CHIKU', 'two zones, two GMOs: one team each, so A to Z');
  assert.equal(t({ name: 'NURU', teams: ['B1'] }), 'SOUTH - CHIKU', 'only the teams the code may see are looked at');
  assert.equal(t({ name: 'ASHA K', teams: null }), 'NORTH - ASHA K', 'a GMO\'s own cell carries the zone\'s own words');
  assert.equal(t({ name: 'NOBODY', teams: ['A3', 'B1'] }), 'NORTH, SOUTH - BETA G / CHIKU', 'named nowhere: the teams the code holds');
});

test('zoneGmoOf: the GMO named on MOST of the person\'s teams comes first, three are written out and the rest are counted, as a zone\'s GMOs are', () => {
  const g = zoneGmoOf({ name: 'OTTO', teams: null }, ZG_TEAMS);
  assert.deepEqual(g.gmos, ['ASHA K', 'BETA G', 'CHIKU', 'DAUDI', 'ELIYA'], 'ASHA K is on two of the six teams; the others on one each, A to Z');
  assert.equal(ZONE_GMOS_SHOWN, 3);
  assert.equal(g.gmo, 'ASHA K / BETA G / CHIKU +2');
  assert.equal(g.zone, zoneLabel(['EAST', 'NORTH', 'SOUTH', 'WEST']));
  assert.equal(g.text, 'EAST, NORTH +2 - ASHA K / BETA G / CHIKU +2');
});

test('zoneGmoOf: NOTHING IS GUESSED: a dash names nobody, a GMO over two zones gives no zone (and is still the GMO), a code over every team that no team names is said, not filled in', () => {
  assert.deepEqual(zoneGmoOf({ name: '', teamCode: true, teams: ['E1'] }, ZG_TEAMS), { zone: '', zones: [], gmo: '', gmos: [], text: '' });
  assert.deepEqual(zoneGmoOf({ name: 'PENDO', teams: null }, ZG_TEAMS), { zone: '', zones: [], gmo: '', gmos: [], text: '' }, 'named on a team with nobody and nothing: not the head office either');
  assert.equal(zoneGmoOf({ name: '', teamCode: true, teams: ['W3'] }, ZG_TEAMS).text, '\u2014 - WIDE', 'the zone is a dash and the GMO stands');
  assert.equal(zoneGmoOf({ name: 'RAMA', teams: null }, ZG_TEAMS).text, '\u2014 - WIDE', 'a leader named only on a team with no zone still has that team\'s GMO');
  assert.deepEqual(zoneGmoOf({ name: 'NOBODY', teams: null }, ZG_TEAMS), { zone: '', zones: [], gmo: '', gmos: [], text: '', zoneAll: true });
  assert.deepEqual(zoneGmoOf({ name: '', teamCode: true, teams: [] }, ZG_TEAMS), { zone: '', zones: [], gmo: '', gmos: [], text: '' }, 'no team at all');
  assert.deepEqual(zoneGmoOf(null, ZG_TEAMS), { zone: '', zones: [], gmo: '', gmos: [], text: '' });
  assert.deepEqual(zoneGmoOf({ name: 'MGR M', teams: null }, null), { zone: '', zones: [], gmo: '', gmos: [], text: '', zoneAll: true }, 'no rows at all: nothing, and no crash');
});

test('zoneGmoOf changes nothing it is given, and reads nothing', () => {
  const before = JSON.stringify(ZG_TEAMS);
  for (const u of ZG_USERS) zoneGmoOf(u, ZG_TEAMS);
  assert.equal(JSON.stringify(ZG_TEAMS), before);
  const src = read('api/_lib/zone.js');
  const fn = src.slice(src.indexOf('export function zoneGmoOf'), src.indexOf('/** The sign-in\'s answer over rows already read'));
  assert.ok(fn.length > 200 && !/\bdb\b|await|from\(/.test(fn), 'it is worked out from the rows it is handed');
});

test('THE RULE AS IT WAS BEFORE IT WAS REARRANGED (Part 327): a person named only on teams that carry no zone is read by the teams the code holds, zone and GMO alike; one named on a zoned team is read by that team alone', () => {
  // RAMA is the manager of W3 only. W3 has no ZONE cell and its GMO is on teams of two zones, so it carries none: the teams the code holds decide (W3 and A1: NORTH).
  const rama = { name: 'RAMA', teams: ['W3', 'A1'] };
  assert.deepEqual(zonesOfUser(rama, ZG_TEAMS), ['NORTH']);
  assert.deepEqual(zoneAnswer(rama, ZG_TEAMS), { zone: 'NORTH', zones: ['NORTH'] });
  assert.equal(zoneGmoOf(rama, ZG_TEAMS).text, 'NORTH - ASHA K / WIDE', 'the GMOs of the same two teams, one team each, A to Z');
  // MGR M is the manager of A1 and A2 and the code holds B1 too: the teams that name the person carry a zone, so B1 adds neither its zone nor its GMO
  const mgr = { name: 'MGR M', teams: ['A1', 'A2', 'B1'] };
  assert.deepEqual(zonesOfUser(mgr, ZG_TEAMS), ['NORTH']);
  assert.equal(zoneGmoOf(mgr, ZG_TEAMS).text, 'NORTH - ASHA K');
  // and a code over every team whose person is named only on such a team holds no zone, and is told so (it is not "all zones": the person IS named)
  assert.deepEqual(zoneAnswer({ name: 'RAMA', teams: null }, ZG_TEAMS), { zone: '', zones: [], zoneUnset: true });
  assert.ok(!zoneGmoOf({ name: 'RAMA', teams: null }, ZG_TEAMS).zoneAll);
});
