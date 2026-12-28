/* =======================================================================================
   THE HR CARD FOLLOWS THE CODE A PERSON SIGNS IN WITH (handbook Part 342, 28 Dec 2026)

     "Some staff had different roles before so when they login with correct Code or code and
      staff ID, the role sitting in db should update. Since I already gave them the code to use"
                                                                -- the owner, 28 Dec 2026

   A person who was promoted or moved is given a code of the new seat, and their record in HR
   staff data went on naming the seat they left until somebody edited it by hand: the request
   screens then told them "your HR record has another role or zone than this sign-in", and
   every list by role filed them under the old one. The code is what the owner gave them to
   use, so the code is right and the card follows it, at the moment the person signs in.

   WHOSE CARD. The record whose staff ID the sign-in PROVES: typed at the door, or carried by
   the code already (the link of Parts 238, 244 and 341). Never a record found by a name.

   WHAT IS WRITTEN, and nothing else (never the name, the status or any other box):
     1. THE ROLE, when the card names ANOTHER role than the code's (roleSame, role-words.js:
        the request screens' own reading, so "GMO KAGERA" is a GMO's card and "CALL AGENT" a
        customer service one). The code's role as the code spells it; for a field officer's or
        a manager's code that holds exactly ONE team the team is written into it, the way the
        registry spells a role ("ROLE - TEAM", roleWithTeam).
     2. THE TEAM in a role that is already right, for a MANAGER's code of exactly one team
        whose card names another team or none: the card's own role word is kept. (An officer's
        team has followed their team's code since 12 Dec, in the phone's officer door, and
        that rule stays where it is.)
     3. THE ZONE, only for the three roles the owner has already said take their zone from
        their teams (an officer: 12 and 14 Dec; a manager: "must have gmo of one of his team
        and auto match gmo and zone", 11 Nov; a GMO: "Filling GMO in access codes should
        automatically fill ... their zone column in database too", 19 Dec), only when EVERY
        team the code holds carries the same zone by the one zone rule (teamsOneZone, zone.js)
        and only when it differs. An officer's zone moves here only together with the role.

   NEVER A GUESS. A code over every team, or over teams of two zones, gives no zone; a code of
   several teams gives no team; any other role (OPM, the PMO units, recovery, credit, legal, HR,
   finance, a custom role) has its role written and its zone left to HR.

   WHO NEVER REWRITES A CARD: the ADMIN role (an access level, not a job), a lost phone's code
   and a view-only code. And A CODE THAT SEVERAL PEOPLE KNOW (a team's code at the officers'
   door, a code several people share: own-id.js) does not rewrite the card of a person whose
   staff ID a sign-in of their OWN carries: a leader who comes through the officers' door by
   habit is not made a field officer by it (the guard of 14 Dec, handbook Part 210, kept for
   them). A sign-in of their own is an access code that is neither a lost phone's nor itself
   one that several people share.

   IT CAN BE SEEN AND PUT BACK. Each rewrite stamps the card (updated_by, updated_at) and writes
   one line on the audit record (CARD_ACTION): who signed in, which staff ID, the role and the
   zone before and after. A card rewritten because somebody typed a colleague's staff ID is
   found there. To change a person's role for good, change their CODE in User management: a
   card edited by hand to another role is written again at the person's next sign-in.

   COST (CLAUDE.md section 1). A sign-in that changes nothing READS NOTHING for this: the card
   is already read by the door, the teams are the door's own (the phone's kept copy; at the
   portal's sign-in the rows its zone read answered with), and the rule is plain
   arithmetic. Where something is about to be written (a person whose role or place changed,
   once): one UPDATE by the primary key and one fire-and-forget line on the audit record; at a
   leader's sign-in first the one settings row that says whether the code is one several
   people share (own-id.js's half-minute memo); and for a code several people know one small
   read of the access codes by the staff ID. Nothing here can fail or hold a sign-in: every
   failure writes nothing and says nothing (cardFollowsCode never throws). Nothing on
   /api/upload.
   ======================================================================================= */
import { roleSame, roleWithTeam, roleColumnOf } from './role-words.js';
import { teamOfRole } from './staff-change.js';
import { teamsOneZone } from './zone.js';
import { isLostRole } from './lost-phone.js';
import { isReadOnly } from './auth.js';
import { ownIdRoles, ownIdRole } from './own-id.js';
import { auditWrite } from './audit.js';

/** The name of the line on the audit record. */
export const CARD_ACTION = 'cardFollowsCode';
/** What stands in for an access code on the audit record at the officers' door: a team's code is not an access code, and one is never invented for it
    (call-extra.js's own pattern, EXTRA_PHONE_ACTOR). */
export const CARD_PHONE_ACTOR = 'HOPE CALLS';
/** Who the card says changed it last, by the door the sign-in came through. */
export const CARD_STAMPS = Object.freeze({ leader: 'HOPE Calls', officer: 'HOPE Calls', card: 'HOPE PMO', portal: 'HOPE PMO' });

const K = s => String(s == null ? '' : s).trim().toUpperCase();
const wordKey = v => K(v).replace(/\s+/g, ' ');
const heldOf = teams => (Array.isArray(teams) ? teams.map(t => String(t == null ? '' : t).trim()).filter(Boolean) : []);

/** The three roles whose card names a PLACE the code is sure of: 'officer', 'manager', 'gmo'; null for every other role. */
export function placeKind(role) {
  if (roleSame(role, 'FIELD OFFICER')) return 'officer';
  const col = roleColumnOf(role);
  return col === 'manager' || col === 'gmo' ? col : null;
}

/** May a sign-in with a code of this role rewrite a card at all? Never the ADMIN role, a lost phone's code, a view-only code or a blank. */
export function codeRewritesCards(role) {
  const r = K(role);
  return !!r && r !== 'ADMIN' && !isLostRole(role) && !isReadOnly({ role });
}

/** THE RULE, with nothing read: what the card must become to follow the code, as { role?, zone? }, or null when it already does.
    `card` is { role, zone, status }, `code` is { role, teams } (teams: the names the code holds; none means every team), `teamRows` ALL of Teams & Staff
    (without them no zone is worked out: the portal's sign-in has them from the read that gives the zone beside the name, and only where that read gave none
    does it ask first without, and read them once where the role itself is about to be written). */
export function cardPatch(card, code, teamRows) {
  if (!card || !code || !codeRewritesCards(code.role) || K(card.status) === 'INACTIVE') return null;
  const want = String(code.role).replace(/\s+/g, ' ').trim();
  const held = heldOf(code.teams);
  const one = held.length === 1 ? held[0] : null;
  const kind = placeKind(want);
  const patch = {};
  if (!roleSame(card.role, want)) {
    patch.role = ((kind === 'officer' || kind === 'manager') && one && roleWithTeam(want, one)) || want;
  } else if (kind === 'manager' && one && wordKey(teamOfRole(card.role)) !== wordKey(one)) {
    patch.role = roleWithTeam(card.role, one);
  }
  // the zone: a manager's and a GMO's whenever it is certain and differs; an officer's only together with the role (the officers' door keeps its own rule for a card already theirs)
  if (teamRows && (kind === 'manager' || kind === 'gmo' || (kind === 'officer' && patch.role))) {
    const { zone } = teamsOneZone(teamRows, held);
    if (zone && wordKey(card.zone) !== zone) patch.zone = zone;
  }
  return Object.keys(patch).length ? patch : null;
}

/** Does a sign-in of a person's OWN carry this staff ID? One small read of the access codes by the staff ID, made only for a code several people know and only
    where a card is about to be written. A lost phone's code is nobody's sign-in, and neither is a code several people share (the roles named in Settings, through
    own-id.js's half-minute memo: a link left on one from before that rule names no one). A read that cannot be answered is "yes": nothing is written on a doubt. */
async function heldByOwnCode_(db, staffId, nowMs) {
  try {
    const { data, error } = await db.from('access_codes').select('code, role').eq('staff_id', staffId);
    if (error) return true;
    const rows = (data || []).filter(r => !isLostRole(r.role));
    if (!rows.length) return false;
    const shared = await ownIdRoles(db, nowMs);
    return rows.some(r => !ownIdRole(shared, r.role));
  } catch (e) { return true; }
}

const short = v => (v == null ? '' : String(v).replace(/\s+/g, ' ').trim());
/** The line's subject: the staff ID, and each box that changed as "was > now". No name, no code. */
export function cardSubject(card, patch) {
  const bits = ['staff=' + short(card.id)];
  if (patch.role != null) bits.push('role=' + (short(card.role) || '-') + ' > ' + short(patch.role));
  if (patch.zone != null) bits.push('zone=' + (short(card.zone) || '-') + ' > ' + short(patch.zone));
  return bits.join(' ').slice(0, 240);
}

/** THE WRITE. `ask` is { card, code, door, teamRows, readTeams, known }:
      card      the HR record the sign-in proves: { id, name, role, zone, status }
      code      what was signed in with: { code, name, role, teams } (at the officers' door: no code, the person's own name, the role FIELD OFFICER, the one team)
      door      'leader' | 'officer' (the phone) | 'card' (the Dashboard card) | 'portal' (the portal's sign-in)
      teamRows  ALL of Teams & Staff when the door already holds them; else readTeams, a function that reads them, called only where the role is about to be written
      known     true for a code several people know (a team's code, a shared code); or a function that answers it, asked only where a card is about to be written
    Answers what was written ({ role?, zone?, from }) or null. NEVER THROWS: a sign-in is never failed or held by this. */
export async function cardFollowsCode(db, ask, nowMs = Date.now()) {
  try {
    const { card, code, door, readTeams, known } = ask || {};
    if (!card || !card.id || !code) return null;
    let rows = (ask && ask.teamRows) || null;
    let patch = cardPatch(card, code, rows);
    if (patch && !rows && readTeams && placeKind(code.role)) {
      try { rows = await readTeams(); } catch (e) { rows = null; }
      if (rows) patch = cardPatch(card, code, rows);
    }
    if (!patch) return null;
    let several = known;
    if (typeof known === 'function') { try { several = await known(); } catch (e) { several = true; } }      // a doubt is "several people know it": the guard is asked
    if (several && await heldByOwnCode_(db, card.id, nowMs)) return null;
    const { error } = await db.from('staff_registry')
      .update({ ...patch, updated_by: CARD_STAMPS[door] || CARD_STAMPS.leader, updated_at: new Date(nowMs).toISOString() })
      .eq('id', card.id);
    if (error) return null;
    const held = heldOf(code.teams);
    auditWrite(db, {
      actor_code: door === 'officer' ? CARD_PHONE_ACTOR : (short(code.code) || CARD_PHONE_ACTOR),
      actor_name: short(code.name).slice(0, 240) || null,
      actor_role: short(code.role).slice(0, 240) || null,
      action: CARD_ACTION,
      ref: null,
      team: held.length === 1 ? held[0] : null,
      subject: cardSubject(card, patch),
      ok: true, error: null, ms: 0,
    });
    return { ...patch, from: { role: card.role == null ? null : card.role, zone: card.zone == null ? null : card.zone } };
  } catch (e) {
    return null;
  }
}
