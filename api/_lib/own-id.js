/** A CODE THAT SEVERAL PEOPLE SHARE IS SIGNED IN WITH EACH PERSON'S OWN STAFF ID (handbook Part 334), AND, ONCE THE ADMIN SWITCHES IT ON, SO IS EVERYBODY (Part 357).

      "so then ill give cs agents thier IDs and prevent their sign in without ID"                                  -- the owner, 26 Dec 2026
      "from now on everyone uses their staff ID and those who fail to do do are told to check with their GMO or PMO Data"  -- the owner, 29 Dec 2026

    THE SECOND RULE (Part 357). The row STAFF_ID_EVERYONE, a switch on the same card, blank until the admin turns it on. On, EVERY sign-in that is not one of those
    below carries a staff ID that HR holds and has not switched off: a person's own code, a team's code, a role's shared code. Those who fail are told to check with
    their GMO or PMO Data (PMO Data's first name is the owner's to type in Settings, on the Claudian card). It changes WHO MUST TYPE AN ID and nothing else: a
    personal code still means that person, a team's code still finds its officer by their handset for a request, and nothing is written by the portal's doors.

    WHAT IT IS. Customer service is ONE access code for all its agents (the owner's own arrangement: portal-core.js advCustomerService_), so a sign-in
    with that code says which ROLE is in and never which PERSON. The admin names such a role in Settings (the row OWN_ID_ROLES, on the card "who signs in
    with a staff ID"), and from then on nobody of that role signs in with the code alone: they type the code AND their own staff ID, the ID is looked up
    on HR staff data (found, and not Inactive), and the sign-in then knows the person. Without an ID, or with one HR does not hold or has switched off,
    they are told so in words and are not let in: at HOPE Calls' sign-in (call-core.js register), at the portal's (api/me.js) and at every door of the
    system side that a person opens with a code (auth.js gatedUserVia).

    THE DEFAULT IS NOBODY. The row is empty until the admin types a role, and until then every line here answers "not asked" having read one small
    settings row (kept half a minute): nothing changes for anybody. That is the owner's own order of things ("ill give cs agents thier IDs AND prevent"):
    the IDs first, the rule after. A settings table that will not answer reads as "nobody is asked", and a staff registry that will not answer lets the
    person in without a name: this rule is never the reason somebody cannot work because a table had a bad moment.

    HOW THE ID TRAVELS. The page sends ONE text in the place the code always went: the code, the mark "~", the staff ID ("CODE~ID": splitCred and joinCred
    below, and their twins in public/brand.js, held equal by test/own-id.test.mjs). So every door that takes a code takes the pair with no change to any
    request, the page keeps the pair where it kept the code, and a person who crosses from HOPE Calls to the portal is not asked a second time. A code
    that itself holds the mark still signs in exactly as before (auth.js reads the whole text as a code first).

    WHO IS NEVER ASKED: whoever can open Settings (whoever can undo the rule is never the one it stops, as in link-gate.js); a lost phone's code
    (lost-phone.js: it is answered before this rule, and its mark is never a role here). And, while the second rule is off, a team's code (a field officer is
    known by the handset HOPE Calls registered with their staff ID, since Part 210).

    WHAT IT DOES NOT DO. It links nothing: a shared code never carries one person's staff ID (access_codes.staff_id is a personal code's link, Part 244),
    so nothing is written anywhere by the portal's doors, and HOPE Calls keeps the ID on the HANDSET's own row only. It does not test the name or the role
    HR holds against the code's (a shared code's name is nobody's); the request screens do that where it matters (portal-core.js advAsker_). And a staff
    ID is not a secret: this says WHO signed in by their own word, checked against HR's list. A person who knows a colleague's ID can type it.

    COST (CLAUDE.md section 1). Nothing on /api/upload: api/upload.js keeps calling gatedUser, which does not ask this (the pair is split there with no
    read). The installed app's three background requests are not asked either (the same door). On /api/call: nothing on sync, the bell or any list, and on
    boot only one more key in the one settings query it already makes (the second rule's row, to say the page should keep the pair).
    A LEADER's sign-in asks the settings row in two places only (call-core.js sharedCode_ counts them): where the sign-in is about to fail the staff ID
    test anyway (the row rides the one settings query that place already makes: nothing added), and where a personal link is about to be written, the
    first time a code and a staff ID meet (one small row through the half-minute memo); a leader whose code already carries the ID they type reads
    nothing, as before. The switch to the system asks the memo beside the read it already makes, only for a handset that carries a staff ID. On the
    portal's doors: one small settings read every half minute for each server process (the rule's rows and PMO Data's name in one), and for a person who is asked
    one registry row by its key, kept half a minute. A refusal reads nothing more. */

import { isAdminUser } from './system-gate.js';
import { isLostRole } from './lost-phone.js';
import { parseLinkRoles, rolePicked } from './link-gate.js';
import { contactName, CONTACT_KEYS } from './contacts.js';
import { CALL_ID_BLANK, CALL_ID_UNKNOWN, CALL_ID_INACTIVE } from './staff-id-link.js';

/** The settings row: the roles whose people share one code, as Roles & access spells them, separated by a comma. Empty = nobody. */
export const OWN_ID_KEY = 'OWN_ID_ROLES';
/** The settings row that switches the rule on for EVERYBODY (Part 357). Blank, the default, or anything but a plain yes: only the roles named above. */
export const EVERYONE_KEY = 'STAFF_ID_EVERYONE';
export function readsAsEveryone(value) {
  const v = String(value == null ? '' : value).trim().toUpperCase();
  return v === 'YES' || v === 'ON' || v === 'TRUE' || v === '1';
}
/** The mark between a code and the staff ID typed after it. It is not a letter of any staff ID, and a URL carries it as it is. */
export const OWN_ID_SEP = '~';

/** A staff ID as the registry keys it: in capitals, with no blanks (the form every sign-in already reads one in: call-core.js register). */
export const idKey = v => String(v == null ? '' : v).trim().toUpperCase().replace(/\s+/g, '');

/** What was typed in the place of a code, as { code, id }. `id` is '' for everything that is not "something, the mark, a staff ID": then `code` is the
    text exactly as it came (not even trimmed), so that a caller who finds no ID goes on with what it was handed. The LAST mark divides: a staff ID never
    holds one. Never throws, whatever it is handed. */
export function splitCred(text) {
  if (typeof text !== 'string') return { code: text, id: '' };
  const at = text.lastIndexOf(OWN_ID_SEP);
  if (at < 1) return { code: text, id: '' };
  const code = text.slice(0, at).trim(), id = idKey(text.slice(at + 1));
  return code && id ? { code, id } : { code: text, id: '' };
}
/** The one text a page keeps and sends for a code and a staff ID: the code alone when there is no ID. */
export function joinCred(code, id) {
  const c = String(code == null ? '' : code).trim(), k = idKey(id);
  return c && k ? c + OWN_ID_SEP + k : c;
}

/** The roles off the settings row: the web-link rule's own reading of a list of roles (link-gate.js parseLinkRoles: a comma list or a JSON array, one
    for each role whatever its case, never the mark of a lost phone), less anything with no letter in it (a dash means nobody, as on every such row). */
export function parseOwnIdRoles(value) {
  return parseLinkRoles(value).filter(name => /[A-Za-z]/.test(name));
}
/** Is `role` one of the roles named? (link-gate.js rolePicked: trimmed, in any case.) */
export const ownIdRole = (roles, role) => rolePicked(roles, role);

/* The words a person of a SHARED code is told, Swahili first as everywhere on a screen. Each says what to do, and sends them to their GMO or PMO Data (the
   owner, 29 Dec 2026), whose first name is put in where the refusal is made (namingPmoData). Everybody else asked by the second rule is told the words of
   HOPE Calls' sign-in (staff-id-link.js), which say nothing about a shared code. */
const ownWords = who => ({
  blank: 'Msimbo huu unatumiwa na watu wengi, kwa hiyo kila mtu huingia na Staff ID yake mwenyewe. Weka Staff ID yako. Ukiwa huijui, muulize GMO wako au ' + who + '. '
    + '/ This code is shared by several people, so each person signs in with their own staff ID. Enter your staff ID. If you do not know it, check with your GMO or ' + who + '.',
  unknown: 'Staff ID hiyo haipo kwenye orodha ya wafanyakazi ya HR. Iangalie tena; ukiwa huijui, muulize GMO wako au ' + who + '. '
    + '/ That staff ID is not in HR\'s staff registry. Check it again; if you do not know it, check with your GMO or ' + who + '.',
  inactive: 'Staff ID hiyo imezimwa (si active) kwenye orodha ya wafanyakazi ya HR. Angalia na GMO wako au ' + who + '. '
    + '/ That staff ID is marked inactive in HR\'s staff registry. Check with your GMO or ' + who + '.',
});
export const OWN_ID_WORDS = ownWords('PMO Data');
export const OWN_ID_BLANK = OWN_ID_WORDS.blank;
export const OWN_ID_UNKNOWN = OWN_ID_WORDS.unknown;
export const OWN_ID_INACTIVE = OWN_ID_WORDS.inactive;
const EVERYONE_WORDS = { blank: CALL_ID_BLANK, unknown: CALL_ID_UNKNOWN, inactive: CALL_ID_INACTIVE };

/** A refusal's words with PMO Data's first name in them, as the owner typed it in Settings: "PMO Data (…)". A blank name names nobody and the words stand. */
export function withPmoName(words, name) {
  const n = contactName(name);
  return n ? String(words).split('PMO Data').join('PMO Data (' + n + ')') : words;
}
/** The same, the name read by the rules' own memo (below): at a door that is refusing somebody, never on any other path. */
export async function namingPmoData(db, words, nowMs = Date.now()) {
  return withPmoName(words, (await ownIdRules(db, nowMs)).pmo);
}

/** The refusal. 401, as a code that is no longer current is: a portal page that is already open signs itself out at its next request (app.html srv),
    and the sign-in the person is sent to says these words. `needId` rides with it (auth.js withApi) so that a sign-in box can show the staff ID box
    without reading the words. */
export class OwnIdError extends Error {
  constructor(why, words) {
    super(words || OWN_ID_WORDS[why] || OWN_ID_BLANK);
    this.name = 'OwnIdError';
    this.status = 401;
    this.needId = true;
    this.why = OWN_ID_WORDS[why] ? why : 'blank';
  }
}

/* Read once, then trusted for half a minute, against the DATABASE CLIENT (the same shape and the same reasons as link-gate.js). The setter drops both
   memos, so the admin who named a role sees the effect at once on the server that saved it; the others follow within the half minute. */
const TTL_MS = 30000;
const rolesCache = new WeakMap();               // db -> { at, roles }
const peopleCache = new WeakMap();              // db -> Map(staff ID -> { at, row })
const PEOPLE_MAX = 500;
export function clearOwnIdCache(db) { if (db) { rolesCache.delete(db); peopleCache.delete(db); } }

/** THE ROWS through the half-minute memo, one query: { roles (the shared codes' roles), everyone (the second rule), pmo (the first name a refusal gives) }. A read
    that fails is NOBODY NAMED, the switch OFF and no name (and is kept the half minute like any answer). */
export async function ownIdRules(db, nowMs = Date.now()) {
  const hit = rolesCache.get(db);
  if (hit && hit.at <= nowMs && (nowMs - hit.at) < TTL_MS) return hit;
  let roles = [], everyone = false, pmo = '';
  try {
    const { data, error } = await db.from('settings').select('key, value').in('key', [OWN_ID_KEY, EVERYONE_KEY, CONTACT_KEYS.pmoData]);
    for (const r of (error ? [] : data || [])) {
      if (r.key === OWN_ID_KEY) roles = parseOwnIdRoles(r.value);
      else if (r.key === EVERYONE_KEY) everyone = readsAsEveryone(r.value);
      else if (r.key === CONTACT_KEYS.pmoData) pmo = contactName(r.value);
    }
  } catch (e) {
    roles = []; everyone = false; pmo = '';
  }
  const got = { at: nowMs, roles, everyone, pmo };
  rolesCache.set(db, got);
  return got;
}
/** The named roles alone (the shared codes' rule). */
export async function ownIdRoles(db, nowMs = Date.now()) {
  return (await ownIdRules(db, nowMs)).roles;
}
/** The rows as a caller has JUST read them, among other rows of one settings query: kept as if this module had asked (the same half minute), so the caller's
    next question reads nothing. For a place that may not add a read (call-core.js idRulesAtFault_). Each value is the row's value, null when there is no row. */
export function ownIdRulesKnown(db, rolesValue, everyoneValue, pmoValue, nowMs = Date.now()) {
  const got = { at: nowMs, roles: parseOwnIdRoles(rolesValue), everyone: readsAsEveryone(everyoneValue), pmo: contactName(pmoValue) };
  rolesCache.set(db, got);
  return got;
}

/** WHOSE STAFF ID IS THIS, ON HR STAFF DATA? { state: 'ok', row: { id, name } } (found, and not Inactive), { state: 'unknown' } (HR holds no such ID),
    { state: 'inactive' }, or null: NOT KNOWN just now (the read failed, or the table is not there). A read that failed is never "unknown". One row by
    its key; a found person is kept half a minute, a refusal is asked again every time (HR may have just put it right). Never throws. */
export async function ownIdPerson(db, id, nowMs = Date.now()) {
  const key = idKey(id);
  if (!key) return { state: 'unknown' };
  let kept = peopleCache.get(db);
  const hit = kept && kept.get(key);
  if (hit && hit.at <= nowMs && (nowMs - hit.at) < TTL_MS) return { state: 'ok', row: hit.row };
  try {
    const { data, error } = await db.from('staff_registry').select('id, name, status').eq('id', key).maybeSingle();
    if (error) return null;
    if (!data) return { state: 'unknown' };
    if (String(data.status == null ? '' : data.status).trim().toUpperCase() === 'INACTIVE') return { state: 'inactive' };
    const row = { id: data.id, name: data.name || '' };
    if (!kept || kept.size >= PEOPLE_MAX) { kept = new Map(); peopleCache.set(db, kept); }
    kept.set(key, { at: nowMs, row });
    return { state: 'ok', row };
  } catch (e) {
    return null;
  }
}

/** Is this sign-in one a staff ID rule can be asked of at all? Decided on what the door already holds, before anything is read. A team's code is one: the second
    rule asks it (requireOwnId), the first never does. */
export function ownIdAsked(user) {
  return !!user && !user.lost && !isLostRole(user.role) && !isAdminUser(user);
}

/** THE RULES, AT A DOOR. `user` is what the door resolved (auth.js authCode: `typedId` is the staff ID that came after the code, if one did).
    Throws OwnIdError when the sign-in is asked (its role shares one code, or the second rule is on) and no ID was typed, or one HR does not hold, or one HR has
    switched off. Otherwise answers the same `user`, marked with `person` ({ id, name } as HR holds them, when it could be read) and with
      - `ownId` for a role that shares one code (Part 334): the ID is then WHO ASKS on the request screens;
      - `staffId` for everybody else the second rule asks: WHO SIGNED IN, shown beside the sign-in and, for a team's code, written in the record of what they
        change. Nothing else changes for them: a personal code is still that person, and a team's code still finds its officer by their handset for a request.
    Nobody named and the switch off, or a sign-in that is never asked: nothing is marked and nothing but the settings memo is read. */
export async function requireOwnId(db, user, nowMs = Date.now()) {
  if (!ownIdAsked(user)) return user;
  const rules = await ownIdRules(db, nowMs);
  const shared = !user.teamCode && ownIdRole(rules.roles, user.role);
  if (!shared && !rules.everyone) return user;
  const id = idKey(user.typedId);
  const got = id ? await ownIdPerson(db, id, nowMs) : null;
  const why = !id ? 'blank' : got && got.state !== 'ok' ? got.state : '';
  if (why) throw new OwnIdError(why, withPmoName((shared ? OWN_ID_WORDS : EVERYONE_WORDS)[why], rules.pmo));
  if (got) user.person = got.row;
  if (shared) user.ownId = got ? got.row.id : id;
  else user.staffId = got ? got.row.id : id;
  return user;
}
