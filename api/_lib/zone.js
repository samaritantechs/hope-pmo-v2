/* =====================================================================================
   WHOSE ZONE -- the zone a signed-in person sees beside their name.
   =====================================================================================
     "GMOs must see ther zone names infront of their name in login e.g
        MARK II - "LAKE ZONE"
        GMO · All teams · 2026-11-10-a"
     "in short after switching in system everyone must see their zone"
     "so team name with zone infront of it, manager gmo opm etc as such too"
                                                        -- the owner, 11 November 2026

   A zone is a column of Teams & Staff (teams.zone, db/migrations/2026-08-09-team-contacts.sql).
   Nothing stores a zone against a person, and the owner's own example is why a code's team
   list cannot answer alone: that GMO holds ALL teams and still has one zone.

   A TEAM'S ZONE IS ITS GMO'S (teamsZoned, below).
     "If an officer has team - zone is automatic of the GMO's" ... "to the respective team's gmo"
     "So even manager - must have gmo of one of his team and auto match gmo and zone"
                                                        -- the owner, 11 November 2026
   A zone is the teams under one GMO: the staff form has always called it "ZONE (under GMO)".
   So a team whose own ZONE cell is empty is not a team without a zone while Teams & Staff
   names its GMO: it sits in the zone that GMO's other teams carry. Nobody has to fill the cell
   for an officer of that team to be in a zone, and a manager over several teams is in the zone
   of the GMO of any one of them. What is typed in a team's own ZONE cell always stands; the
   GMO's zone is read only where the cell is empty.

   THE RULE DOES NOT GUESS. A GMO's zone is read only when ALL of that GMO's teams that carry
   a zone carry the SAME one. Its first form took the zone MOST of them carried, a tie going A
   to Z; then the live Teams & Staff showed one GMO named on teams of four zones (two, two, one
   and one), and the tie had filed an officer under a zone by alphabet. A GMO named on teams of
   more than one zone has no one zone to give: the team reads NO ZONE SET, which is the cue to
   type its ZONE, exactly as for a team with no GMO at all (docs/HANDOFF.md Part 52). A cell that holds a dash, N/A or "NO GMO"
   names nobody (nameOrNull in parse.js), in the GMO column and in the ZONE column alike.
   Everything below reads the teams THROUGH teamsZoned, and so does the advance desk
   (advZones_), so the name line, the staff a code may list and the staff-change scripts (tz in
   db/TEMPLATE-staff-changes-from-gmo.sql, the same rule in SQL) give a team one zone between
   them. tools/db-checks/gmo-zone-parity.mjs reads random team tables both ways to keep the
   JavaScript and the SQL alike.

   THE RULE, in one place:
     0. ONLY THE TEAMS THE CODE MAY SEE ARE LOOKED AT. A code with a team list is looked for
        among its own teams and nowhere else: every screen it opens is scoped to those teams, so
        a zone from outside them would contradict the rest of the page -- and a namesake on
        another team would hand somebody a stranger's zone. A code that holds every team is
        looked for on every team.
     1. THE TEAMS THAT NAME THE PERSON. Teams & Staff names people in its role columns (OPM,
        Recovery, GMO, Manager, Credit, Expected, Bike, Legal, Collection). The zones of the
        teams that name this sign-in are theirs. A name is matched the way the portal already
        matches a leader to the teams table: trimmed, in capitals (iAmLeader in portal-core.js).
        A team code is signed in as the team ("VWAWA · F.O"), is nobody's name, and skips this.
     2. ELSE THE TEAMS THE CODE HOLDS. A code with a team list shows the zones of those teams:
        the advance desk's rule (advZones_ in portal-core.js), which calls zonesOfTeams below.
        So the name line never shows a zone the advance desk would not give the same code; it
        shows fewer only when the person is named on some of their teams and not the others.
        A team code holds its one team, so it shows that team's zone.
     3. ELSE IT IS SAID, NOT LEFT BLANK -- "am not seeing my zone yet" (an ADMIN over all teams,
        named on no team, looking at a name with nothing beside it and no way to tell a rule
        from a fault). A code that holds every team and is named nowhere holds every zone, which
        is how the advance desk has always read it: ALL ZONES. A person whose teams are known
        and carry no zone on Teams & Staff -- no ZONE cell of their own and no GMO whose other
        teams all carry one zone -- reads NO ZONE SET, which is the admin's cue to fill the
        ZONE column or name the GMO. The page writes the words; this module says which case it is
        (zoneAll, zoneUnset). Only a read that failed or ran out of time leaves the name bare.

   A zone is compared and shown in capitals, as the advance desk has always read it. Several
   zones are listed in alphabetical order; past ZONE_SHOWN of them the rest are counted.

   COST. One read of the teams table (one row a team, eleven columns), and ONLY when the
   sign-in asks for it (/api/me?zone=1). The GMO's zone is worked out from those same rows (the
   GMO column was already among the eleven): no read was added for it, here or on the advance
   desk, whose teams were already read. The page's fifteen-minute version check and the
   deck's three-minute one call /api/me without it and read exactly what they read before.
   Nothing on /api/upload, nothing on /api/call. A database without the zone column, a read
   that fails, or one that has not answered inside ZONE_BUDGET_MS answers "no zone": the name
   is drawn as it always was, and the sign-in is never kept waiting on its decoration. */
import { teamAllowed } from './auth.js';
import { leaderCell } from './parse.js';

const K = s => String(s == null ? '' : s).trim().toUpperCase();

/** The columns of Teams & Staff that hold a person's name. */
export const ZONE_ROLE_COLS = ['opm', 'recovery', 'gmo', 'manager', 'credit', 'expected', 'bike', 'legal', 'collection'];
/** How many zones are written out beside a name before the rest are counted. */
export const ZONE_SHOWN = 2;
/** How long the sign-in waits for the zone before it answers without one. The read runs beside
    the sign-in's other reads, so this is a ceiling on a slow teams table, not a wait. */
export const ZONE_BUDGET_MS = 1500;
const ZONE_READ = ['team', 'zone'].concat(ZONE_ROLE_COLS).join(', ');

/* A DASH IS NOT A PERSON, AND NOT A ZONE. The GMO and ZONE cells are read through the repository's one definition of
   "nobody named" (nameOrNull in parse.js: blank, dashes, N/A, NONE, NIL, HAKUNA, a bare 0), plus the two ways a sheet
   says it in words, which the annual deck already reads so ("NO GMO", "(unassigned)"). Without this, every team whose
   GMO cell holds a dash would be "the teams of one GMO", and a team with no zone would take the zone of a stranger's. */
const cell = leaderCell;          // the one reading of what a cell names: parse.js, beside nameOrNull (it was written here until 1 Dec 2026)
/** A role cell of Teams & Staff as the rule reads it: the person's name, or '' when it names nobody (a dash, N/A, "NO GMO", "(unassigned)"). Exported for the helper's who-is-who (claudian-people.js, handbook Part 174): ONE reading of what a cell names. */
export { leaderCell };
/** A GMO's name as it is compared from one team to the next: trimmed, in capitals, runs of blanks as one. '' for nobody. */
const G = s => cell(s).toUpperCase().replace(/\s+/g, ' ');
/** A team's own ZONE cell as the rule reads it: trimmed, in capitals, runs of blanks as one, exactly as a GMO's name is
    compared. '' when the cell names no zone. (Compared only trimmed, a doubled space inside ONE ZONE cell made its GMO "a
    GMO over two zones", and under the rule that never chooses every empty team of that GMO lost its zone. Found by review.) */
const Z = s => cell(s).toUpperCase().replace(/\s+/g, ' ');

/** A TEAM'S ZONE IS ITS GMO'S. The rows of Teams & Staff, each with its zone: the team's own
    ZONE cell where it has one; else the zone its GMO's other teams carry, WHEN THEY ALL CARRY
    THE SAME ONE (so the answer cannot depend on the order of the rows, and is never a choice).
    A team with no ZONE cell and no GMO, or whose GMO has no team with a zone, or whose GMO is
    named on teams of more than one zone, stays without one (and a cell that only holds a dash
    comes back as the empty cell it is). Takes ALL the rows -- a GMO's
    other teams can lie outside the teams a code holds -- and is asked BEFORE any filter by
    team. The rows given are not changed; a row that took its GMO's zone is a copy marked
    zoneFromGmo. */
export function teamsZoned(teamRows) {
  const rows = teamRows || [];
  const carried = new Map();                     // GMO -> the zones their teams carry
  for (const t of rows) {
    const g = t ? G(t.gmo) : '', z = t ? Z(t.zone) : '';
    if (!g || !z) continue;
    if (!carried.has(g)) carried.set(g, new Set());
    carried.get(g).add(z);
  }
  return rows.map(t => {
    if (!t || Z(t.zone)) return t;                // what is typed in the team's own cell stands
    const of = carried.get(G(t.gmo));
    // ONE zone, or none: a GMO named on teams of two zones has no one zone to give, and taking one would be a guess
    if (of && of.size === 1) return { ...t, zone: of.values().next().value, zoneFromGmo: true };
    // no zone from anywhere. A cell that holds a dash is handed on as the empty cell it is, so that the team reads
    // NO ZONE SET and is named on the advance desk, rather than sitting in a zone called "-".
    return K(t.zone) ? { ...t, zone: '' } : t;
  });
}

/** The distinct zones of some teams, in capitals, runs of blanks as one, and in order: one zone is listed once however
    its cells were spaced. Reads the rows as given: pass them through teamsZoned first (before any filter by team). */
export function zonesOfTeams(teamRows) {
  return [...new Set((teamRows || []).map(t => K(t && t.zone).replace(/\s+/g, ' ')).filter(Boolean))].sort();
}

/** THE ONE ZONE A LIST OF TEAMS CARRIES, or why there is none. `held` are team names as an access code spells them; the rows are ALL of Teams & Staff
    (a GMO's other teams can lie outside the ones a code holds). It is the reading a GMO's code has given its HR record since handbook Part 250
    (registryZoneFromCode_, portal-core.js), kept here since Part 342 because the sign-in's card rule (card-follows-code.js) asks it too.
    NEVER A CHOICE: no team held (a code over every team) is no one zone; a team with no zone, by the rule above, could be anybody's, so the list has none;
    teams of two zones have none. Answers { zone, why, without, zones }: `zone` in capitals with runs of blanks as one, or null with `why`
    ('all-teams', 'no-zone', 'many-zones'), `without` the teams that have no zone and `zones` the distinct zones found. */
export function teamsOneZone(teamRows, held) {
  const names = (Array.isArray(held) ? held : []).map(t => String(t == null ? '' : t).trim()).filter(Boolean);
  if (!names.length) return { zone: null, why: 'all-teams', without: [], zones: [] };
  const zoneOf = new Map(teamsZoned(teamRows).filter(t => t && String(t.team || '').trim()).map(t => [K(t.team), K(t.zone).replace(/\s+/g, ' ') || null]));
  const without = names.filter(t => !zoneOf.get(K(t)));
  if (without.length) return { zone: null, why: 'no-zone', without, zones: [] };
  const zones = [...new Set(names.map(t => zoneOf.get(K(t))))].sort();
  return zones.length === 1 ? { zone: zones[0], why: null, without, zones } : { zone: null, why: 'many-zones', without, zones };
}

/* THE GMO BESIDE A ZONE, FOR THE LISTS A ZONE IS PICKED FROM: the HR staff screens (handbook Part 247) and the phone's Ripoti (Part 306).
     "those of GMO show them like NORTH - [GMO name, left out here] so that i sort with either remembrance" (15 Dec) and, said again on 20 Dec after the first reading put
     the name into the table's Zone cell: "I meant the select list to have zone and gmo not update in the data table. Since it's export should have everything";
     and on 23 Dec: "Zone sorter at report should include gmo name like we did to the sorter in hr" ... "At ripoti of calls I mean".
   So the name belongs in the lists that CHOOSE a zone, and the value chosen (and any table or export) keeps the plain zone. Worked out from team rows the screen has
   already read (no read is added): a team with an empty ZONE cell is counted in its GMO's zone (teamsZoned), a cell that names nobody (leaderCell: a dash, "NO GMO")
   names nobody, and only the zones asked for get an entry, so a GMO of another zone is never told to a viewer who does not hold that zone. The GMO with the most
   teams in a zone comes first (then A to Z), up to ZONE_GMOS_SHOWN of them, the rest counted ("+2"). The key is the zone exactly as the list holds it. */
export const ZONE_GMOS_SHOWN = 3;
export function zoneGmos(teamRows, zoneList) {
  const per = new Map();                                    // zone (blanks as one) -> GMO name in capitals -> { name, teams }
  for (const t of teamsZoned(teamRows)) {
    const z = K(t && t.zone).replace(/\s+/g, ' '), g = G(t && t.gmo);
    if (!z || !g) continue;
    if (!per.has(z)) per.set(z, new Map());
    const m = per.get(z);
    m.set(g, { name: g, teams: (m.has(g) ? m.get(g).teams : 0) + 1 });
  }
  const out = {};
  for (const zone of zoneList) {
    const m = per.get(zone.replace(/\s+/g, ' '));
    if (!m) continue;
    const names = [...m.values()].sort((a, b) => b.teams - a.teams || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)).map(x => x.name);
    out[zone] = names.slice(0, ZONE_GMOS_SHOWN).join(' / ') + (names.length > ZONE_GMOS_SHOWN ? ' +' + (names.length - ZONE_GMOS_SHOWN) : '');
  }
  return out;
}

/** The rule above, over rows already read. */
export function zonesOfUser(user, teamRows) { return zonesOver_(user, teamsZoned(teamRows)); }
/** THE TEAMS A PERSON'S ZONE IS READ FROM (steps 0 to 2 of the rule), over rows that already carry their GMO's zone: the teams that name the person when those
    carry a zone, else the teams the code holds; none for a code over every team that is named nowhere. Written apart from zonesOver_ on 26 Dec 2026 (handbook
    Part 327) so that the GMO beside a person's zone (zoneGmoOf, below) is read off THE SAME TEAMS as the zone, by one choice of teams and never a second one. */
function zoneTeamsOver_(user, zoned) {
  if (!user) return [];
  const rows = (zoned || []).filter(t => t && teamAllowed(user, t.team));   // step 0: all of them for an all-teams code
  const me = user.teamCode ? '' : K(user.name);
  if (me) {
    const mine = rows.filter(t => ZONE_ROLE_COLS.some(c => K(t[c]) === me));
    if (zonesOfTeams(mine).length) return mine;
  }
  return user.teams ? rows : [];
}
/** ... over rows that already carry their GMO's zone. */
function zonesOver_(user, zoned) { return zonesOfTeams(zoneTeamsOver_(user, zoned)); }

/** THE ZONE AND THE GMO OF ONE PERSON, AS ONE CELL OF A TABLE (handbook Part 327).
      "zone + GMO name in the same column"                                                                  -- the owner, 26 Dec 2026
    The zone is the rule above. The GMO is read off the same teams (zoneTeamsOver_): the GMO cell of each (a cell that names nobody names nobody), the one named
    on most of them first, then A to Z, the first ZONE_GMOS_SHOWN written out and the rest counted, exactly as zoneGmos writes the GMOs of a zone. A person named
    on teams that carry no zone at all still has those teams' GMO. `text` is what the cell prints, the words a zone is picked by in the lists (zone, a dash,
    GMO): "NORTH - ASHA KIMARO"; the zone alone where no GMO is named; a long dash for the zone where only the GMO is known; '' where neither is. zoneAll is
    zoneAnswer's: a code over every team that no team names holds every zone and has no one GMO; the caller says how that reads (HQ on the tables that print a
    person's zone). Takes ALL the rows, as zoneAnswer does. No read. */
export function zoneGmoOf(user, teamRows) {
  const zoned = teamsZoned(teamRows);
  let from = zoneTeamsOver_(user, zoned);
  const zones = zonesOfTeams(from);
  const me = user && !user.teamCode ? K(user.name) : '';
  // named on teams of which none carries a zone (their GMO is named on teams of several zones): no zone to give, and the GMO of those teams is still theirs
  if (!from.length && me) from = zoned.filter(t => t && teamAllowed(user, t.team) && ZONE_ROLE_COLS.some(c => K(t[c]) === me));
  const per = new Map();                                    // GMO name in capitals -> how many of the person's teams name them
  for (const t of from) { const g = G(t.gmo); if (g) per.set(g, (per.get(g) || 0) + 1); }
  const gmos = [...per.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map(e => e[0]);
  const zone = zoneLabel(zones);
  const gmo = gmos.slice(0, ZONE_GMOS_SHOWN).join(' / ') + (gmos.length > ZONE_GMOS_SHOWN ? ' +' + (gmos.length - ZONE_GMOS_SHOWN) : '');
  const all = !!user && !user.teams && !from.length;
  return { zone, zones, gmo, gmos, text: gmo ? (zone || '\u2014') + ' - ' + gmo : zone, ...(all ? { zoneAll: true } : {}) };
}

/** The sign-in's answer over rows already read: the zones and their label, or which kind of
    "no zone" this is. zoneAll: holds every team and is named nowhere, so every zone. zoneUnset:
    the person's teams are known and none of them carries a zone on Teams & Staff, its GMO's included. */
export function zoneAnswer(user, teamRows) {
  const zones = zonesOver_(user, teamsZoned(teamRows));
  if (zones.length || !user) return { zone: zoneLabel(zones), zones };
  const me = user.teamCode ? '' : K(user.name);
  const named = !!me && (teamRows || []).some(t => t && teamAllowed(user, t.team) && ZONE_ROLE_COLS.some(c => K(t[c]) === me));
  return !user.teams && !named ? { zone: '', zones, zoneAll: true } : { zone: '', zones, zoneUnset: true };
}

/** What is written beside the name: '' for no zone, the zones while they are few, a count past that. */
export function zoneLabel(zones) {
  const z = zones || [];
  if (z.length <= ZONE_SHOWN) return z.join(', ');
  return z.slice(0, ZONE_SHOWN).join(', ') + ' +' + (z.length - ZONE_SHOWN);
}

/** The sign-in's answer. One read; a failure or a slow answer is "no zone", never a failed or a
    held sign-in. `budgetMs` is for the tests; the route uses ZONE_BUDGET_MS. `seen`, when given,
    is handed the team rows this one read answered with, inside its budget and only then (since
    handbook Part 342: the rule that makes an HR card follow its code needs the teams' zones at
    the same sign-in, and must not read them a second time). A `seen` that throws changes nothing. */
export async function zoneOfSignIn(db, user, budgetMs = ZONE_BUDGET_MS, seen = null) {
  const none = { zone: '', zones: [] };
  let timer;
  try {
    const late = new Promise(resolve => { timer = setTimeout(() => resolve(null), budgetMs); });
    const read = Promise.resolve(db.from('teams').select(ZONE_READ)).catch(() => null);
    const res = await Promise.race([read, late]);
    if (!res || res.error || !res.data) return none;
    if (typeof seen === 'function') { try { seen(res.data); } catch (e) { /* the zone is answered all the same */ } }
    return zoneAnswer(user, res.data);
  } catch (e) {
    return none;
  } finally {
    clearTimeout(timer);
  }
}
