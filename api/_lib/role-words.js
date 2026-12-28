/* =======================================================================================
   A ROLE, AS THE BOOK SPELLS IT -- one reading for the portal and for the phone's sign-in
   (moved here from portal-core.js on 28 Dec 2026, handbook Part 342, word for word).

   The HR registry, Roles & access and the access codes each spell a role by hand. These are the
   two readings every screen already used, kept in ONE place so that the phone's sign-in (which
   must not load the portal's whole server file to ask them) and the portal read the same rule:

     roleSame      -- are two role texts the same role? (the request screens, the HR lists)
     roleColumnOf  -- which column of Teams & Staff does a code's role write to? (the leaders'
                      sync, a GMO's zone)

   Pure rules only, no imports: nothing here reads the book.
   ======================================================================================= */

const K = s => String(s == null ? '' : s).trim().toUpperCase();

/** A role as the registry and Roles & access may each spell it -- "Field Officer", "FIELD
    OFFICER", "F.O", the sheet's "TEAM", "LOAN OFFICER" -- reduced to words, so a credit
    officer's list is credit names only and a team code's is the zone's field officers.
    THE REGISTRY WRITES "ROLE - TEAM" (the sheet's TEAM/ROLE column: "Field Officer - Kimara",
    "LOAN OFFICER - MBEZI", "Manager - Bukoba", "GMO KAGERA", "Bike Recovery - Dar North"),
    and 135 of its 409 rows did on 2026-10-14 -- an exact key hid every one of those names
    from their own role's picker. So two roles are the same when the words of one open the
    other: GMO and GMO KAGERA, PMO COLLECTION and PMO, CREDIT and CREDIT ANALYST, BIKE and
    BIKE RECOVERY -- never MANAGER and PMO MANAGER, never GM and GMO, never a blank. */
export const ROLE_ALIAS = { 'FO': 'FIELD OFFICER', 'F O': 'FIELD OFFICER', 'TEAM': 'FIELD OFFICER', 'TEAMS': 'FIELD OFFICER',
  'LOAN OFFICER': 'FIELD OFFICER', 'OFFICER': 'FIELD OFFICER',
  'CALL AGENT': 'CUSTOMER SERVICE' };           // the registry spells customer service staff CALL AGENT; the code's role is CUSTOMER SERVICE
export function roleWords(v) {
  const words = K(v).split(/[^A-Z0-9]+/).filter(Boolean);
  for (const n of [2, 1]) {
    const alias = ROLE_ALIAS[words.slice(0, n).join(' ')];
    if (alias) return alias.split(' ').concat(words.slice(n));
  }
  return words;
}
export function roleSame(a, b) {
  const x = roleWords(a), y = roleWords(b);
  if (!x.length || !y.length) return false;
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return false;
  return true;
}

/** The role the registry writes for a person on a team: the role word as it was typed (anything
    after " - " is the old team and goes), " - ", the team. Null when there is no role word to
    write a team into: the caller says so in its own words. */
export function roleWithTeam(roleText, team) {
  const word = String(roleText == null ? '' : roleText).replace(/\s+-\s+.*$/, '').trim();
  return word ? `${word} - ${team}` : null;
}

/** The supervisory roles a weekly report can be grouped by -- the teams table's own columns. */
export const TEAM_ROLE_COLS = ['opm', 'recovery', 'gmo', 'manager', 'credit', 'expected', 'bike'];

/** The teams-table column a code's role writes to, or null if that role has no column. */
export function roleColumnOf(role) {
  const r = String(role == null ? '' : role).trim().toUpperCase();
  if (!r) return null;
  const alias = {
    'C. ANALYST': 'credit', 'CREDIT ANALYST': 'credit', 'ANALYST': 'credit',
    'EXPECTED OFFICER': 'expected', 'BIKE OFFICER': 'bike', 'RECOVERY OFFICER': 'recovery',
    'BRANCH MANAGER': 'manager', 'OPERATIONS MANAGER': 'opm',
  };
  if (alias[r]) return alias[r];
  const col = r.toLowerCase();
  return TEAM_ROLE_COLS.includes(col) ? col : null;
}
