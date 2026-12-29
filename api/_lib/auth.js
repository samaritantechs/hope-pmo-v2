import { supabase, runQuery, friendlyDbError } from './supabase.js';
import { requireSystemOpen } from './system-gate.js';
import { isLostRole, lostWall, LOST_TEAM } from './lost-phone.js';
import { requireLinkAllowed } from './link-gate.js';
import { splitCred, requireOwnId, ownIdRoles, ownIdAsked } from './own-id.js';

/** Same shape and job as auth_() in Code.gs: resolve an access code to
    {code, name, role, teams, tabs}. Throws on an invalid code -- callers don't need to
    re-check, same as before. */
/* `db` defaults to the real client. It exists so the door can be tested -- who gets in and who
   does not is the single most consequential rule in this system, and it was the one rule with
   no test at all, because the client was reached for directly instead of passed in. Every
   caller still calls authCode(code) and nothing about them changes. */
export async function authCode(code, db = supabase) {
  if (!code) throw new AuthError('Access code required.');
  /* A CODE WITH A STAFF ID TYPED AFTER IT (own-id.js, handbook Part 334): "CODE~ID", the one text a page sends for a code that several people share.
     Told by the mark alone, before anything is read: a text with no ID after a mark takes the path below, which is exactly the path it always took. */
  const two = splitCred(code);
  if (two.id) return codeWithId_(code, two, db);
  // Sign-in is the one request EVERYTHING else waits behind, so it is the one that most needs
  // to survive a momentary blip rather than turn the whole company away at the door.
  const { data: exact, error } = await runQuery(() =>
    db.from('access_codes').select('code, name, role, teams, tabs').eq('code', code).maybeSingle());
  if (error) throw new AuthError(friendlyDbError(error));
  /* CASE IS NOT PART OF THE SECRET.
     The sign-in box used to carry autocapitalize="characters", so on a phone the code was
     upper-cased before it ever got here and an exact match was enough. Masking the box takes
     that away -- a password field turns the browser's own autocapitalize off -- so somebody
     typing their code in lower case would suddenly be told it was invalid, with the box showing
     dots and nothing to check it against.

     The exact match still runs first and still wins, so nothing about an existing code changes.
     This is only a second look for the same code typed in a different case. `code` is escaped
     for LIKE first: `%` and `_` are wildcards there, and a code containing one would otherwise
     match more rows than itself. */
  const data = exact || await caseInsensitiveCode(code, db);
  if (!data) throw new AuthError('Invalid access code.');
  return userOfRow_(data);
}
/** The row of a code, as the user every door hands on. */
function userOfRow_(data) {
  /* A LOST PHONE'S CODE (lost-phone.js): it still signs in, so the page never drops it and the app goes on reporting where the phone is, and it
     holds NOTHING -- one team that no team is called, and no tab -- whatever its row says. Decided here, on the row this request already read. */
  if (isLostRole(data.role)) return { code: data.code, name: data.name, role: data.role, teams: [LOST_TEAM], tabs: [], lost: true };
  return {
    code: data.code,
    name: data.name,
    role: data.role,
    teams: data.teams && data.teams.length ? data.teams : null,   // null = ALL teams, matching Code.gs's convention
    tabs: data.tabs || [],
  };
}
/** "CODE~ID" (own-id.js). ONE read answers both readings of what was typed, so a sign-in with a staff ID costs the read a sign-in always cost:
      - the WHOLE text is a code: that code, with no ID. A code that itself holds the mark signs in exactly as it did before this existed, whatever
        other code its beginning happens to spell;
      - else the part before the mark is a code: that code, and `typedId` is the staff ID after it (in capitals, no blanks). The ID is checked by the
        doors that ask the rule (requireOwnId), never here: /api/upload and the app's background requests pass this way and read nothing more.
    A miss takes the same two readings without regard to case, in the same order (a code typed in another case, as below). A lost phone's code holds
    nothing and carries no ID, whatever was typed after it. */
async function codeWithId_(code, two, db) {
  const { data, error } = await runQuery(() =>
    db.from('access_codes').select('code, name, role, teams, tabs').in('code', [code, two.code]).limit(2));
  if (error) throw new AuthError(friendlyDbError(error));
  const rows = data || [];
  const whole = rows.find(r => r.code === code) || (rows.some(r => r.code === two.code) ? null : await caseInsensitiveCode(code, db));
  if (whole) return userOfRow_(whole);
  const part = rows.find(r => r.code === two.code) || await caseInsensitiveCode(two.code, db);
  if (!part) throw new AuthError('Invalid access code.');
  const user = userOfRow_(part);
  if (!user.lost) user.typedId = two.id;
  return user;
}

/** The same code, matched without regard to case. Returns a row only when EXACTLY ONE code
    matches: two codes differing only in case are a real (if unlikely) possibility, and guessing
    between them would hand somebody another person's teams. Better to refuse and be told the
    code is invalid than to sign the wrong person in. */
async function caseInsensitiveCode(code, db) {
  const pattern = String(code).replace(/([\\%_])/g, '\\$1');
  const { data, error } = await runQuery(() =>
    db.from('access_codes').select('code, name, role, teams, tabs').ilike('code', pattern).limit(2));
  if (error) throw new AuthError(friendlyDbError(error));
  return (data && data.length === 1) ? data[0] : null;
}

/** "Leaders (GMOs and managers) signing in by Staff ID, their names taken from HR" -- the
    owner's own next-in-order report, 15 Dec 2026 (ledger A087, 13 Dec 2026: "the right names
    are from hr staff data"). The HR name linked to this access code (db/RUN-ME-114's
    access_codes.staff_id, set by a signed-in leader typing their OWN staff id --
    leaderStaffIdSet in portal-core.js, or HOPE Calls' own register() -- or, for a GMO's code,
    by the owner's own block db/RUN-ME-118 (handbook Part 242), which links a code only to the
    ONE live HR record its rule proves and says every other code and why; never a guessed
    match of a code's name against the whole registry).

    THE NAME THIS RETURNS IS FOR SHOWING, NEVER FOR FINDING (Part 242). The access code's own
    name stays the key everything joins by -- Teams & Staff's leader cells, the rotation, the
    call boards, a leader's HOPE Calls registration -- so nothing may write this name where a
    screen or the phone looks a leader up by the code's name.

    Deliberately TOTALLY ISOLATED from authCode()'s own identity select, which asks for none of
    this: a database that has not run RUN-ME-114 signs every code in exactly as before, and
    this one extra read -- asked only at the real sign-in moment (api/me.js, behind the same
    ?zone=1 the dashboard's own zone and stars already ride, never the page's frequent version
    poll) -- fails soft to null on ANYTHING: the column missing, the table missing, no link set,
    the linked record gone or Inactive. A leader's sign-in must never be slowed or blocked by
    this; at worst, the access code's own name keeps showing, exactly as it always has. */
export async function linkedStaffName(code, db = supabase, seen = null) {
  try {
    const { data: link, error: e1 } = await db.from('access_codes').select('staff_id').eq('code', code).maybeSingle();
    if (e1 || !link || !link.staff_id) return null;
    // id, role and zone ride the row this has always read (no read added): `seen` is handed the live card, for the rule that makes the card follow the code
    // (card-follows-code.js, handbook Part 342). The name returned is still for showing only.
    const { data: row, error: e2 } = await db.from('staff_registry').select('id, name, status, role, zone').eq('id', link.staff_id).maybeSingle();
    if (e2 || !row) return null;
    if (String(row.status || '').trim().toUpperCase() === 'INACTIVE') return null;
    if (typeof seen === 'function') { try { seen(row); } catch (e) { /* showing the name never depends on it */ } }
    return row.name || null;
  } catch (e) { return null; }
}

/** Same as teamAllowed_() -- null teams (ALL access) always passes. */
export function teamAllowed(user, team) {
  if (!user.teams) return true;
  return user.teams.some(t => String(t).trim().toUpperCase() === String(team || '').trim().toUpperCase());
}

/** ADMIN always holds every tab -- that is the rule the live system's auth_() uses
    (isAdmin -> ADMIN_TABS), and it is why Upload/Settings can go missing here: an ADMIN
    row whose TABS cell happens to be blank ends up with nothing granted. Resolving tabs in
    ONE place keeps /api/me (which draws the UI) and /api/portal (which enforces) agreeing. */
export const USER_TABS = ['dashboard', 'apps', 'followup', 'assignments', 'promises', 'fureport',
  'complaints', 'restructure', 'legal', 'expected', 'defexp', 'expdfrep', 'credit', 'abnormal', 'reports',
  'weekly', 'par', 'present', 'teams', 'commission', 'calls', 'perf',
  /* THE COMPANY PHONE REGISTER, AS TWO SEPARATE TICKS ON PURPOSE.
       "GM has ordered to implement those two nav panes for locking and unlocking"
     Locking a leaver's handset and giving a handset back are two different authorities, and
     the whole reason the GM asked for two panes is that they should be grantable to two
     different people. Both are ordinary tabs, ticked like every other: nobody holds either
     until an admin says so, and an admin holds both from the start. */
  'devlock', 'devunlock',
  /* IMPREST -- three panes, three authorities, granted like every other tab: nobody by default.
       "our office and field staff always make imprest requests ... implement request, approval
        and report and i'll grant the navs to those responsible"
     impreq asks (and sees their own history); impappr is the GM's desk (decide, and the
     accommodation-rate table); imprep is the review copy, and now also where the accountant
     writes the funded amount -- "they will just update funded amount in imprest report tab". */
  'impreq', 'impappr', 'imprep'];
/* IMPREST CHECK is NOT here, unlike its three siblings above: the owner's own words call it
   "a new 'Imprest check' ADMIN-APPROVAL tab" (item 7 of the 12 Dec 2026 standing order), so it
   starts admin-only and is ticked onto a role the ordinary way, in EXTRA_TABS below -- the same
   mechanism leavereq/leaveappr/leaverep, accom/accomrep and hopeadmin already use, not USER_TABS'
   own "every role gets this by default". Every retirement is gated on two feedback boxes
   (imprestRetire, once db/RUN-ME-112 is run); impchk is where a holder marks a filed retirement
   checked, or flags it with a comment. */
/* `audit` is deliberately NOT in USER_TABS: it starts admin-only, and is opened to a role the
   ordinary way -- tick it on that role in Teams & Staff and both the nav item and the function
   follow. One mechanism, the same one every other tab uses. */
/* `adjust` (Iliyonasia -- the manual, signed, attributable adjustment) is granted the same
   way `audit` is: admins hold it from the start, and the PMO-Data person gets it when the
   tab is ticked on their role or code. It writes numbers that reports will one day lean on,
   which is exactly the kind of tab that must never be assumed. */
/* `deduct` (PMO Deduction -- the Portfolio Monitoring form and its register, moved in from
   Google Sheets) is granted the same way `audit` is: admins hold it from the start, and the
   recovery officers who report cases, and HR who records the deductions, get it when the tab
   is ticked on their role or code. */
/* SALARY ADVANCE -- four panes, four authorities, granted like `audit`: admins hold them from
   the start, and a role gets one when it is ticked. advreq is the ask (a field officer, on
   their team's code, picking their own name from their zone's list); advappr is the GMO's
   desk; advrep is the report with the bank accounts; advstaff is HR's staff registry.
   advfinal is the finance manager's: the Finalize button on the report, and the whole book on it.
     "I decide what navs are to be accessed by team codes there" */
/* LEAVE / HOLIDAY -- three panes, to fit the pattern advance's own four set: admins hold them
   from the start, and a role gets one when it is ticked. `leavereq` is the ask; `leaveappr` is
   the desk, hidden from an idle holder by the same rule advappr's own is (withoutIdleApprovalTab,
   api/me.js, api/_lib/adv-approver.js -- one routing, read twice, not copied); `leaverep` is the
   report. Reuses advance's own routing (api/_lib/portal-core.js), not a tab of its own for that;
   no fourth, HR-registry pane -- advance's own staff registry (advstaff) is reused as it is. */
/* `annual` (the Annual Report -- the GM's annual workbook read off the system, every team's year
   month by month) is granted the same way `auditrep` is: admins from the start, a role when the
   tab is ticked. It reads the whole year's sales and collection for every team in scope. */
/* `checklist` (the Daily Checklist -- a leader's own day: the tasks the GM set for their ROLE on
   this weekday, each ticked against a cut-off and proved with a photo taken in the app) is
   granted the same way: admins from the start, then whichever roles the GM ticks it for. The
   tasks are managed per role on the Daily Bonus Plan tab (`bonusplan`), which is also what lets
   somebody see everybody's day. */
/* `fraud` (the Fraud Detector -- every approved loan's parties against every other's and the
   current defaults sheet, api/_lib/fraud.js) is granted the same way: admins from the start,
   a role when ticked. It reads the whole approved book, which is not a screen every code
   should carry. */
/* `bonusplan` (the daily bonus plan preview) follows `audit`: admins hold it from the start and it
   is opened to a role by ticking it. It reads nothing from the server -- it is a page of example
   figures and boxes -- so there is no function behind it to gate, only the tab. */
/* `auditrep` (the audit report panel) is granted the same way: admins from the start, PMO Data
   when it is ticked on their role. It reads the whole book as at a month end, which is not a
   screen every code should carry.
/* `fleet` (Magari / Fleet): who LOOKS at the teams' cars without driving one -- "as admin I should see that gateway too.. or we should have it at role access so that I allow those who aren't
   drivers who can have it. For supervisory purposes" (the owner, 22 Dec 2026). No screen of the portal yet: its holders get the car button in HOPE Calls (call-core.js callFleetWatch_).
   Admins from the start, a role or a code when ticked. It reads; only a driver sends.
   Since Part 290 `fleet` is EVERY part of the cars and `fleet_cars`, `fleet_km`, ... are one part each ("as the widgets or navs in magari - ill allow different roles per access"): the parts and
   what each reads are fleet.js's (FLEET_PARTS), which a test holds equal to the words below. */
/* Tabs an admin holds that are not in USER_TABS, so a role-editing screen can offer them
   without inventing its own list -- and the ONE place a brand-new tab is named, now that
   ADMIN_TABS is computed from this rather than carrying a second, separately-typed copy of it.
     "always auto default grant all tabs to admin role. i dont have to go manually grant all
      new tabs i create" -- the owner, 12 November 2026.
   Admin's own ACCESS to a screen was never gated by this list in the first place: allowed() in
   app.html and tabGate_ in portal-core.js both short-circuit to true the moment a sign-in's
   role reads ADMIN, tabs never consulted. What this list actually feeds is the Roles & access
   screen's own checkbox for granting a tab to a DIFFERENT role -- without a tab named here,
   the owner could set up Leave's approval for a GMO's role at all, admin or not. Keeping it ONE
   list (ADMIN_TABS derived from this, not duplicated beside it) is what stops the two drifting
   apart the way they did until this same change: a tab added to one and not the other. */
export const EXTRA_TABS = ['upload', 'settings', 'usermgmt', 'audit', 'adjust', 'bonusplan', 'auditrep', 'deduct',
  'advreq', 'advappr', 'advrep', 'advstaff', 'advfinal', 'leavereq', 'leaveappr', 'leaverep', 'fraud', 'checklist', 'annual', 'hopeai', 'writeoff', 'accom', 'accomrep', 'hopeadmin', 'finsum', 'fofeedback', 'footrain', 'impchk', 'pointsrep', 'staffchg', 'recomm', 'visitchk', 'bundle', 'fleet', 'fleet_cars', 'fleet_km', 'fleet_fuel', 'fleet_wash', 'fleet_fault', 'fleet_open', 'fleet_cards', 'fleet_tyre', 'fleet_accident', 'fleet_equipment', 'fleet_licence'];
export const ADMIN_TABS = USER_TABS.concat(EXTRA_TABS);

/* HOPE LOAN'S OWN SEVEN, alongside HOPE PMO's -- named here, once, rather than typed by hand
   into an "Extra tabs" box on every access code. "i'll then need to from now on set
   accesscodes by ticking the nav pannels from all existing whatever the future stage am on
   because writing could error" -- a free-text tabs field is exactly that risk (one typo and a
   grant silently does nothing), and it existed for access codes even though the Roles screen
   had already solved it for roles with a checkbox list. Both now tick from the SAME list.
   NO WORD IS SHARED WITH HOPE PMO. 'credit' used to be one permission for both the PMO
   Credit Analysts board and HOPE Loan's Credit · Approval, on the reasoning that it is the
   same kind of work. It is not the same DOOR: ticking Credit Analysts for a PMO role quietly
   opened HOPE Loan's section (Pipeline, Credit · Approval, Reversals) for that role --
     "Hope loan tabs are misbehaving, appearing to roles i havent ticked for"
   -- and a permission that grants a second system as a side effect is not a permission the
   admin ticked. HOPE Loan's credit desk is `loan_credit`; `credit` is HOPE PMO's alone. The
   other six have no HOPE PMO namesake (Teams & Staff is `teams`, not `team`), and the roles
   editor now draws all seven under their own HOPE Loan heading so they cannot be mistaken
   for the PMO screen a role's name suggests. */
export const LOAN_TABS = ['customer_service', 'manager', 'team', 'gmo', 'loan_credit', 'finance', 'gm'];
/* Everything tickable, PMO and Loan together, deduplicated -- what a Roles or Access Code
   checkbox list draws from so neither has to be told about a tab twice. */
export const ALL_TABS = [...new Set([...ADMIN_TABS, ...LOAN_TABS])];

/* =======================================================================================
   THE READ-ONLY ADMIN -- SUPERVISION THAT CANNOT LEAVE FINGERPRINTS.

     "I need to create an admin with [read only] user characteristics to view and try
      everything without changing nothing for the purpose of internal and external company
      supervision of the system -- their team that do so could also use ai to login and
      check whats what -- but read only"

   Give an access code the role AUDITOR (READONLY / READ ONLY / READ-ONLY are accepted
   spellings) and it sees what an admin sees -- every tab, the settings screens, the audit
   log -- while every function that CHANGES anything is refused at the one door all writes
   pass through (portalApi). Enforced at the server, not the screen: an AI, a curl, or a
   person poking buttons all hit the same wall.

   Three deliberate narrowings, each of which is the point rather than a limitation:

     upload      not granted at all -- the upload page is a pure write tool, and showing a
                 door that only ever says no is worse than not showing it
     secrets     the access-code and team-code VALUES are masked on every screen and export
                 a read-only viewer sees; a supervisor checks the system, they do not
                 collect its keys
     calls app   a view-only code does not register a handset -- the portal is the
                 supervision surface, and a phone session exists to write follow-ups
   ======================================================================================= */
const READONLY_ROLES = new Set(['AUDITOR', 'READONLY', 'READ ONLY', 'READ-ONLY']);
export function isReadOnly(user) {
  return READONLY_ROLES.has(String((user && user.role) || '').trim().toUpperCase());
}

export function resolveTabs(user, roleTabs) {
  // A lost phone's code opens nothing, whatever is ticked on its row or on a role somebody later names the same (lost-phone.js).
  if (isLostRole(user.role)) return [];
  if (String(user.role || '').trim().toUpperCase() === 'ADMIN') return ADMIN_TABS.slice();
  // Everything an admin can SEE, none of what an admin can DO -- upload is a write tool.
  if (isReadOnly(user)) return USER_TABS.concat(['settings', 'usermgmt', 'audit']);
  /* EMPTY MEANS EMPTY.
       "so if empty in the system show none: the custom ticking aint working"
     This used to fall back to USER_TABS -- twenty-two screens -- whenever the merged list came
     out empty, which meant a role with nothing ticked was granted almost everything, and the
     clean slate emptied the table while changing nothing anybody could see. A fallback that
     GRANTS is the wrong direction for a permission: the safe answer to "we do not know what
     this role may see" is nothing, and the admin ticks it. */
  return [...new Set([...(user.tabs || []), ...(roleTabs || [])])];
}

/* WHICH ROW OF `roles` BELONGS TO THIS PERSON -- MATCHED THE WAY A HUMAN SPELLS A ROLE.
 *
 * Both callers below used `.eq('role', user.role)`, an EXACT string comparison. Every role
 * name in this system is typed by hand -- once on the access code, again in the roles table --
 * and `saveRole` uppercases what it stores while an access code keeps whatever was typed. So
 * a code reading "Pmo Collection" beside a row reading "PMO COLLECTION" is two spellings of
 * one role, and the exact comparison finds NOTHING: the person is granted no tabs at all, the
 * roles screen shows a full tick list beside their role, and nothing anywhere says why.
 *
 * That is the same fault as the Tunduru blackout -- an exact-case comparison standing between
 * a person and their own data -- and it is far more dangerous while access is being set from
 * an empty slate, because "this role has nothing yet" and "this role's row cannot be found"
 * look identical on screen.
 *
 * ONE READ EITHER WAY. The roles table is one row per role -- a handful on the largest
 * deployment -- so reading it whole and matching in here costs exactly what asking for one row
 * cost, and cannot be defeated by a capital letter. Deliberately not `ilike`: a role name is
 * free text and `%` or `_` in one would quietly become a wildcard over everybody's
 * permissions, which is the wrong kind of forgiving.
 *
 * Returns null for "no such role", which is not the same as [] -- "a role with no tabs". */
const KROLE = s => String(s == null ? '' : s).trim().toUpperCase();
/** The matching rule on its own, so it can be held to a test without a database. */
export function pickRoleTabs(rows, role) {
  const want = KROLE(role);
  if (!want) return null;
  const hit = (rows || []).find(r => KROLE(r.role) === want);
  return hit ? (hit.tabs || []) : null;
}
async function roleTabsOf(role) {
  if (!KROLE(role)) return null;
  const { data } = await supabase.from('roles').select('role, tabs');
  return pickRoleTabs(data, role);
}

/** Same as can_() -- checks the role's tab permissions. Extend ROLE_TABS as roles are migrated. */
export async function can(user, tab) {
  // ADMIN holds every tab, same as resolveTabs and the live system's auth_(). Without this an
  // ADMIN whose TABS cell is blank was refused by /api/upload ("Upload permission is required
  // for your access code") even though the portal UI showed the tab -- the UI and the
  // enforcement have to read the SAME rule, and this is the third caller of it.
  if (isLostRole(user.role)) return false;                // a lost phone's code holds no tab: no read is made to find that out
  if (String(user.role || '').trim().toUpperCase() === 'ADMIN') return true;
  // A read-only code never holds upload, whatever its row or role says -- see resolveTabs.
  if (isReadOnly(user) && tab === 'upload') return false;
  if (user.tabs && user.tabs.includes(tab)) return true;
  const tabs = await roleTabsOf(user.role);
  return !!(tabs && tabs.includes(tab));
}

/** authCode, then the role's tabs merged in -- the SAME two steps /api/me and /api/portal each
    used to spell out for themselves. It is the resolved list that every permission check reads
    (an ADMIN row with a blank TABS cell still holds every tab), so any route that asks "may
    this person?" has to start here rather than from the raw row. */
export async function authCodeResolved(code) {
  const user = await authCode(code);
  user.tabs = resolveTabs(user, await roleTabsOf(user.role));
  // Carried on the user object so every enforcement point reads ONE fact, resolved once.
  user.readOnly = isReadOnly(user);
  return user;
}

/* =======================================================================================
   A TEAM CODE OPENS THE PORTAL AS A FIELD OFFICER.

     "as we already allow officers to see the portal view I Need to see team / F.O (Field
      officer) at Nafasi na ruhusa / Roles & access so that we grant the switch for all the
      users and I decide what navs are to be accessed by team codes there"

   Three hundred officers sign HOPE Calls in with their TEAM'S code (teams.team_code), and
   none of them holds an access code of their own. The portal door now accepts that same code
   when no access code matches it: the person is signed in as the team, in the FIELD OFFICER
   role, holding that one team -- and the tabs they may open are whatever Roles & access has
   ticked on FIELD OFFICER, one row for every team code at once. Nothing ticked, nothing
   opened: the same empty-means-empty rule every role lives by.

   ONLY THE PORTAL'S DOORS DO THIS (gatedUser, and /api/me which draws the launcher). The
   calls door (api/call.js) keeps calling authCodeResolved, which still refuses a team code,
   because its own registration reads team codes itself and hands the officer their NAME and
   their team -- a team code resolving to "the team" there would register a handset as the
   team instead of the person. The code typed is matched the way HOPE Calls matches it: letters
   and digits only, case blind. One extra read, on a miss only, never on an access code. */
export const FIELD_OFFICER_ROLE = 'FIELD OFFICER';
export async function teamCodeUser(code, db = supabase) {
  const squash = v => String(v || '').trim().toUpperCase().replace(/[^0-9A-Z]/g, '');
  const key = squash(code);
  if (!key) return null;
  const { data, error } = await runQuery(() => db.from('teams').select('team, team_code'));
  if (error || !data) return null;
  const find = k => (k ? data.find(t => squash(t.team_code) === k) : null);
  /* The whole text first, then, where it holds the mark, the part before it: a team's code with a staff ID typed after it (own-id.js, the sign-in's
     second box; asked of everybody once the admin switches it on, handbook Part 357). Both off the one read. */
  let hit = find(key), typedId = '';
  if (!hit) {
    const two = splitCred(code);
    if (two.id) { hit = find(squash(two.code)); typedId = two.id; }
  }
  if (!hit) return null;
  return { code: hit.team_code, name: hit.team + ' · F.O', role: FIELD_OFFICER_ROLE, teams: [hit.team], tabs: [], teamCode: true, ...(typedId ? { typedId } : {}) };
}
/** authCodeResolved for the PORTAL: an access code first, exactly as before; a team code only
    when no access code matches. The AuthError for an unknown code is the same one. */
export async function authCodeResolvedPortal(code) {
  let user;
  try { user = await authCode(code); }
  catch (e) {
    if (!(e instanceof AuthError) || !/Invalid access code/.test(e.message)) throw e;
    user = await teamCodeUser(code);                 // a team's code, with or without a staff ID after it
    if (!user) throw e;
  }
  user.tabs = resolveTabs(user, await roleTabsOf(user.role));
  user.readOnly = isReadOnly(user);
  return user;
}

/** Every door into the system side of this deployment: identity, then the admin's open/closed
    switch. Calls has its own door (api/call.js) and is deliberately NOT behind this one -- the
    whole point of closing the system is that field officers carry on working. */
export async function gatedUser(code, opts) {
  const user = await authCodeResolvedPortal(code);
  /* A LOST PHONE'S CODE (lost-phone.js) passes ONE door, the portal's (`lostOk`), where it may report its position and nothing else. Every other
     door answers it with the outage words -- never a 401, which would sign the page out and stop the phone reporting. It is not asked the
     open/closed switch either: it can open nothing, and a closed system must not end the trail. */
  if (user.lost) { if (opts && opts.lostOk) return user; throw lostWall(); }
  await requireSystemOpen(supabase, user);
  return user;
}

/** gatedUser, AND WHERE THE REQUEST COMES FROM (link-gate.js, handbook Part 182).

      "I want to choose roles that cant access the sytem nor app through link - so detect that at login"      -- the owner, 30 Nov 2026

    Every door of the system side that a PERSON opens asks this one: the portal, the old dashboard, the helper and the four small
    read routes. A role the admin picked in Settings is turned away here when the request comes through the web link (`ev`: evidenceOf(req)), with
    words that say to use the installed app; inside the app the same code is let in as before. Asked BEFORE the open/closed switch: a picked role
    in a browser is told the truth about its own door whether the system is open or closed.

    /api/upload DOES NOT ASK THIS, on purpose: it keeps calling gatedUser above, so not one read and not one line is added to an upload
    (CLAUDE.md section 1). The upload PAGE signs in through the portal's door, which does ask. */
export async function gatedUserVia(code, ev, opts) {
  const user = await authCodeResolvedPortal(code);
  /* A LOST PHONE'S CODE FIRST (lost-phone.js), exactly as in gatedUser above: it is answered the outage words at every door but the one that says
     `lostOk`, and it is NEVER asked where it comes from. The link rule's refusal says "use the installed app" and puts a browser out; a lost
     phone is told nothing, wherever it asks from, and reads nothing of the rule's row. */
  if (user.lost) { if (opts && opts.lostOk) return user; throw lostWall(); }
  /* A CODE THAT SEVERAL PEOPLE SHARE IS SIGNED IN WITH EACH PERSON'S OWN STAFF ID (own-id.js, handbook Part 334): asked here, of every door a person
     opens, after the link rule (a role that uses the app only is told that first) and before the open/closed switch. Its settings row is asked for
     beside the link rule's, not after it, so a server that has just started is not a round trip slower; nobody named, nothing more is read. */
  const named = ownIdAsked(user) ? ownIdRoles(supabase) : null;
  await requireLinkAllowed(supabase, user, ev);
  await named;
  await requireOwnId(supabase, user);
  await requireSystemOpen(supabase, user);
  return user;
}

export class AuthError extends Error {
  constructor(message) { super(message); this.name = 'AuthError'; this.status = 401; }
}

/** Wraps a Vercel API handler so AuthError/any thrown error becomes a clean JSON error
    response instead of a raw 500 -- every route below uses this. */
export function withApi(handler) {
  return async (req, res) => {
    // These endpoints are deliberately callable from another origin: the upload page carries an
    // "API endpoint" field so one deployment can feed another, and a phone that saved a
    // different site URL still has to reach this API. Without these headers the browser
    // refuses the POST before it is ever sent and the page can only report "Failed to fetch".
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    if (req.method === 'OPTIONS') { res.status(204).end(); return; }
    try {
      const result = await handler(req, res);
      if (result !== undefined) res.status(200).json({ ok: true, ...result });
    } catch (e) {
      const status = (e && e.status) || 500;
      /* A DATABASE REFUSAL CAN ARRIVE WITH NO WORDS: a head request has no body, so postgrest-js hands back a plain
         `{ message: '' }`, and String() of that is "[object Object]" -- which is what a screen showed. Say what it is. */
      const said = e && e.message ? e.message
        : (e && typeof e === 'object'
          ? 'Hifadhidata imekataa ombi bila kutoa sababu' + (e.code ? ' (' + e.code + ')' : '') + '. / The database refused the request and gave no reason' + (e.code ? ' (' + e.code + ')' : '') + '.'
          : String(e));
      /* `appOnly` rides with the refusal of link-gate.js (a picked role coming through the web link), so that a page can tell it from a wrong code and
         from a closed system without reading the words; `needId` with the refusal of own-id.js (a shared code with no staff ID, or a wrong one), so
         that a sign-in box can show the box for it. Nothing else is ever added to an error. */
      res.status(status).json(e && e.appOnly === true ? { ok: false, error: said, appOnly: true }
        : e && e.needId === true ? { ok: false, error: said, needId: true } : { ok: false, error: said });
    }
  };
}
