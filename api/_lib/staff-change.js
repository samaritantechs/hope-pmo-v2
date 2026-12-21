/* =======================================================================================
   STAFF CHANGES -- the HR shift and inactivation workflow (handbook Part 263).

     "HR shift/inactivation workflow, settings-configurable per role (manager within own teams; GMO same or
      request-out-of-zone; routes to Hope Admin for approval; GMO-over-manager-equivalent roles likewise)."
                                                  -- the owner, 12 Dec 2026, the tasking, item 15

   READ AS (each one the owner's to change, in one place):
     - SHIFT is moving one person to another team; INACTIVATION is switching one person off. They are the two things the owner's own staff
       script already does (db/TEMPLATE-staff-changes-from-gmo.sql: MOVE and OFF), and like it they touch the HR registry only: a person's
       access code, and the teams that decide commission, are never touched.
     - A leader ASKS and Hope Admin DECIDES. Nothing changes in the registry until the request is approved, whoever asked.
     - How far a role reaches is two Settings rows, each a list of role names matched whole (the way ADV_STAFF_EDIT_ROLES is):
         STAFF_CHANGE_TEAM_ROLES  -- roles that reach the staff of their OWN TEAMS (a manager), and may move them between those teams or switch them off;
         STAFF_CHANGE_ZONE_ROLES  -- roles that reach the staff of their whole ZONE (a GMO) and may also ask to move one OUT of the zone, to any team.
       "GMO-over-manager-equivalent roles likewise" is read as: any role the owner names in the second row is treated as a GMO, any role named
       in the first as a manager. A role named in neither cannot ask, even when it holds the tab. The admin reaches every zone.
     - Who may decide, besides the admin, is a third row: STAFF_CHANGE_APPROVER_ROLES (blank until the owner types a role). The decider must
       also hold the Hope Admin tab, where the requests are.
   Pure rules only, no imports (the same shape as onboarding.js): the functions that read the book and the register are in portal-core.js. */

export const STAFF_CHANGE_TEAM_KEY = 'STAFF_CHANGE_TEAM_ROLES';
export const STAFF_CHANGE_TEAM_DEFAULT = 'MANAGER';
export const STAFF_CHANGE_ZONE_KEY = 'STAFF_CHANGE_ZONE_ROLES';
export const STAFF_CHANGE_ZONE_DEFAULT = 'GMO';
export const STAFF_CHANGE_APPROVER_KEY = 'STAFF_CHANGE_APPROVER_ROLES';
export const STAFF_CHANGE_APPROVER_DEFAULT = '';
export const STAFF_CHANGE_KEYS = [STAFF_CHANGE_TEAM_KEY, STAFF_CHANGE_ZONE_KEY, STAFF_CHANGE_APPROVER_KEY];

/** The migration that makes the table the requests are kept in. Until it is run nothing can be asked, and the screens say so and name it. */
export const STAFF_CHANGE_FILE = 'db/RUN-ME-126-staff-change-requests.sql';

export const STAFF_CHANGE_KINDS = ['off', 'move'];
export const STAFF_CHANGE_STATUSES = ['pending', 'approved', 'declined', 'withdrawn'];

/** A reason is a few words, not an essay; a decision note the same. */
export const STAFF_CHANGE_REASON_MIN = 3;
export const STAFF_CHANGE_TEXT_MAX = 300;

/** How long a decided request stays in Hope Admin's list. A waiting one stays until it is decided or taken back. */
export const STAFF_CHANGE_KEEP_DAYS = 60;
/** The most decided requests Hope Admin is shown (the newest), and the most of a person's own. */
export const STAFF_CHANGE_DECIDED_SHOWN = 100;
export const STAFF_CHANGE_MINE_SHOWN = 100;

/** A role as a Settings row and a sign-in both spell it, reduced to words: "Field Officer", "FIELD-OFFICER" and "field officer" are one. */
const word = v => String(v == null ? '' : v).trim().toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();

/** The role names in a Settings row (comma separated), each reduced to words, none blank. */
export function roleWords(text) {
  return String(text == null ? '' : text).split(',').map(word).filter(Boolean);
}

/** How far a person's role reaches: 'zone' (the staff of their whole zone, and a team of any zone to move one to), 'team' (the staff of their own
    teams, and only their own teams to move one to) or null (cannot ask). The admin reaches every zone, so reads as 'zone'; a role named in both
    rows reads as the wider. */
export function levelOf({ role, admin, zoneRoles, teamRoles }) {
  if (admin) return 'zone';
  const r = word(role);
  if (!r) return null;
  if (roleWords(zoneRoles).includes(r)) return 'zone';
  if (roleWords(teamRoles).includes(r)) return 'team';
  return null;
}

/** Whether a person may decide a request at Hope Admin: the admin, or a role the third row names. (The tab gate comes before this, at the door.) */
export function canDecide({ role, admin, approverRoles }) {
  if (admin) return true;
  const r = word(role);
  return !!r && roleWords(approverRoles).includes(r);
}

/** The team written into a registry role. The registry spells a role "ROLE - TEAM" ("Field Officer - KONGOWE"); a role with no " - " names no team, and
    a person with no team on their card is in nobody's TEAMS: only a role that reaches a whole zone can reach them. */
export function teamOfRole(role) {
  const m = /\s+-\s+(.+)$/.exec(String(role == null ? '' : role));
  const t = m ? m[1].replace(/\s+/g, ' ').trim() : '';
  return t || null;
}

/** A line of free text kept as one line, cut at the limit. */
export function cleanText(v, max = STAFF_CHANGE_TEXT_MAX) {
  return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
}

/** What is wrong with the shape of a request before the book is read, or null. Words in both languages, as every refusal here. */
export function askProblem({ kind, reason }) {
  if (!STAFF_CHANGE_KINDS.includes(kind)) {
    return 'Chagua kitendo: kuhamisha timu au kumtoa kazini. / Choose the action: move to another team, or switch off.';
  }
  if (cleanText(reason).length < STAFF_CHANGE_REASON_MIN) {
    return 'Andika sababu fupi ya ombi hili. / Write a short reason for this request.';
  }
  return null;
}

/** The three words a request can be asked in, for a toast or a line: 'off' reads as switching off, 'move' as moving to the named team. */
export function kindWords(kind, toTeam) {
  return kind === 'off'
    ? 'Mtoe kazini (Inactive) / Switch off (Inactive)'
    : 'Hamisha kwenda / Move to ' + (toTeam || '—');
}

/** The Settings rows' words, as the screens say them to a person whose role is in none of them. */
export const STAFF_CHANGE_NOLEVEL = 'Wadhifa wako haujaruhusiwa kuomba mabadiliko ya wafanyakazi: muulize admin ataje wadhifa huo kwenye Settings. '
  + '/ Your role is not set to ask for staff changes: ask the admin to name it in Settings.';
export const STAFF_CHANGE_DECIDE_WHO = 'Admin au wadhifa uliotajwa kwenye Settings pekee ndio wanaweza kukubali au kukataa. '
  + '/ Only the admin, or a role named in Settings, may approve or decline.';
