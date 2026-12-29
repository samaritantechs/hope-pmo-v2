/* A STAFF ID BELONGS TO ONE PERSON (handbook Part 244; ledger A087, A125).

   A leader links their access code to their HR record by typing their own staff ID, at HOPE Calls' sign-in (call-core.js register()) or on
   the Dashboard card "My Staff ID" (portal-core.js leaderStaffIdSet). Both wrote the typed staff ID on the code for ANY Active staff ID, with
   nothing to say that another sign-in already carried it: on 20 Dec 2026 the owner's db/RUN-ME-120 answer showed two staff IDs that each sat
   on two sign-ins of DIFFERENT names (one of them a second manager's), and everything that finds "the one sign-in that carries this staff ID"
   (db/RUN-ME-119, the link a leader's registration is brought into line by) refuses when there are two. db/RUN-ME-121 takes the doubled ones
   off; this is the guard that stops a new one from being made.

   ONE DEFINITION of "another person's sign-in", the same one db/RUN-ME-121 counts by (test/staff-id-once.test.mjs holds the two together):
     - a sign-in of the SAME name (blanks run together, any case) is the same person's other code, not another person's;
     - a lost phone's sign-in (SIMU IMEPOTEA) and a sign-in with no name are not counted.

   WHOSE IT IS (handbook Part 314, 23 Dec 2026). A manager's staff ID sat on another manager's sign-in and the manager it belongs to was refused: "Solve it now And
   solve how we tackle such in the future too bro". A typed ID is now also read against the name HR holds for it:
     - it is written only on a sign-in that COULD BE that person: one word of the two names in common, a letter apart allowed (db/RUN-ME-121's test). Under a name
       with nothing in common it is refused in words. A sign-in that is nobody (VACANT, no name), an ADMIN's and a record with no name are not asked, and nor is a
       sign-in whose name HR has on no card at all (a nickname, a title): that cannot be judged, so it is written as before and User management marks it, so that a
       nickname never shuts anybody out of HOPE Calls (CLAUDE.md section 1);
     - it is TAKEN OFF the sign-ins that carry it only when this sign-in CLEARLY IS that person (every word of the shorter name is in the longer, db/RUN-ME-118's
       test) and NONE of them could be: a wrong link no longer stops its owner. Each one is kept in db/RUN-ME-121's log. Where it cannot be told apart, the person is
       refused as before, and User management takes a link off by hand.

   A CORRECT CODE WITH A STAFF ID HR HOLDS IS NEVER REFUSED (handbook Part 341, 28 Dec 2026). The owner, under a leader's sign-in that HOPE Calls had answered "that
   staff ID is under another name in the staff registry":
     "People are entering correct I'd and correct code and still can't login"
     "Some staff had different roles before so when they login with correct Code or code and staff ID, the role sitting in db should update. Since I already gave them
      the code to use"
   The code is what the person was handed to use and the staff ID says who they are. The NAMES on the two are not a proof (a code handed on keeps the last holder's name
   until the admin puts the new one on it; a person who changed roles has their ID sitting on the sign-in of the role they left), so from Part 341 on the two paragraphs
   above read as follows, and the refusals of Parts 244 and 314 are gone:
     - a typed ID that HR holds and has not switched off is ALWAYS written on the sign-in that types it;
     - a staff ID still sits on the sign-ins of ONE name only: where a sign-in of another name carries it, it is TAKEN OFF that one (and off the handsets signed in under
       that name, each kept in db/RUN-ME-121's log) and written on this one. The ID follows the person to the code they use today, whatever the two names say;
     - the names are still READ, and only shown: User management marks a sign-in whose name has nothing in common with its HR record (portal-core.js accessCodes), takes a
       link off by hand, and a code the admin gives to another name still drops the last holder's record (saveAccessCode). couldBe and clearlyIs below are theirs.
   WHAT IS GIVEN UP, on purpose: a person who types a colleague's ID is signed in under it, and the colleague's own sign-in loses the link until they next type it (it
   then moves back). Every move is in the log and a link under a strange name is red in User management: it is seen there, and nobody is kept out of HOPE Calls over it
   (CLAUDE.md section 1). An ID HR does not hold, or has switched off, is still refused by the two doors themselves.

   WHAT IT NEVER DOES: it never refuses anybody, and it never fails a request by itself: a read that cannot be answered (a database that has not run db/RUN-ME-114 has
   no staff_id column) is `null`, and the callers go on as they did before the guard.

   COST (CLAUDE.md section 1): ONE small read of the access codes by the staff ID, made only where the caller was about to WRITE a link for a staff
   ID the code did not already carry: a leader's first sign-in with a new staff ID, or the Dashboard card's own Save. A sign-in that types nothing,
   or the staff ID the code already carries, reads nothing more, and an officer's sign-in (the team code and the staff ID) never comes here. HR is no
   longer read to judge a name (Part 314 read one row for each word of the sign-in's name; Part 341 took that out), and only where a link is moved
   are there writes beyond the one: rare. */
import { isLostRole } from './lost-phone.js';
import { wordsOf } from './parse.js';

const nameKey = s => String(s == null ? '' : s).trim().toUpperCase().replace(/\s+/g, ' ');

/* The words two names are compared by: three letters or more (an initial says nothing). The same word, or one letter apart (changed, added or left out) where
   both have four or more, so that ABDALLAH and ABDALAH are one word. */
const nameWords = s => wordsOf(s).filter(w => w.length >= 3);
const sameWord = (a, b) => {
  if (a === b) return true;
  if (a.length < 4 || b.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1);
};
/* A short form, for the lenient reading ONLY: one word begins the other, four letters or more in both (ZAWA for ZAWADI). People sign in under one. */
const shortOf = (a, b) => a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a));
/** Could this sign-in be the person HR names? One word in common, or the short form of one. */
export function couldBe(signInName, hrName) {
  const theirs = nameWords(hrName);
  return nameWords(signInName).some(a => theirs.some(b => sameWord(a, b) || shortOf(a, b)));
}
/** Is this sign-in clearly that person? Every word of the shorter name is in the longer. */
export function clearlyIs(signInName, hrName) {
  const x = nameWords(signInName), y = nameWords(hrName);
  if (!x.length || !y.length) return false;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return short.every(a => long.some(b => sameWord(a, b)));
}

/* THE WORDS OF A SIGN-IN THAT ASKS FOR A STAFF ID (handbook Part 291; the rule of who is asked is call-core.js idRoleOf).
     "The managers - they should also use ID, so if field officer or managers inputs wrong id or nothing tell them to check their GMO" -- the owner, 22 Dec 2026 */
/** The words, Swahili first. Each sends the person to their GMO, who sees their card on HR staff data, or PMO Data (the owner, 29 Dec 2026: "those who fail to
    do do are told to check with their GMO or PMO Data"); PMO Data's first name is put in where a refusal is made (own-id.js namingPmoData). The second rule of a
    staff ID at the portal (Part 357) says the same words. These three are the whole list: since Part 341 an ID that HR holds and has not switched off is never
    refused, so "already linked to another person's sign-in" and "under another name" are said to nobody. */
const callIdWords = who => ({
  blank: 'Weka namba yako ya utambulisho (Staff ID). Ukiwa huijui, muulize GMO wako au ' + who + '. / Enter your staff ID. If you do not know it, check with your GMO or ' + who + '.',
  unknown: 'Staff ID haipo kwenye orodha ya wafanyakazi. Angalia na GMO wako au ' + who + '. / That staff ID is not in the registry. Check with your GMO or ' + who + '.',
  inactive: 'Staff ID hiyo imezimwa (si active). Angalia na GMO wako au ' + who + '. / That staff ID is marked inactive. Check with your GMO or ' + who + '.',
});
const CALL_ID_WORDS = callIdWords('PMO Data');
export const CALL_ID_BLANK = CALL_ID_WORDS.blank;
export const CALL_ID_UNKNOWN = CALL_ID_WORDS.unknown;
export const CALL_ID_INACTIVE = CALL_ID_WORDS.inactive;

/* The sign-ins of ANOTHER person that carry `staffId`: of another name, not a lost phone's, not nameless. null = not known (the read failed). */
export async function othersHolding(db, staffId, mine) {
  try {
    const { data, error } = await db.from('access_codes').select('code, name, role').eq('staff_id', staffId).neq('code', mine.code);
    if (error || !Array.isArray(data)) return null;
    const me = nameKey(mine.name);
    return data.filter(r => nameKey(r.name) !== '' && !isLostRole(r.role) && nameKey(r.name) !== me);
  } catch (e) {
    return null;
  }
}

/** WHAT A TYPED STAFF ID DOES ON THIS SIGN-IN. `hr` = { id }, the registry row the caller found and that is not switched off; `mine` = { code, name }.
 *    { ok: true }                 link it
 *    { ok: true, take: [rows] }   link it, after takeStaffId() has taken it off these sign-ins of another name (the ID follows the person: Part 341)
 *    null                         not known: the caller goes on as before the guard
 *  It never answers "refuse": the two doors refuse only an ID HR does not hold or has switched off, and they do that themselves. */
export async function staffIdClaim(db, hr, mine) {
  const others = await othersHolding(db, hr.id, mine);
  if (others === null) return null;
  return others.length ? { ok: true, take: others } : { ok: true };
}

/** Takes a staff ID off the sign-ins given ([{ code, name, role }]), off the handsets signed in under those names, and keeps each in db/RUN-ME-121's log.
 *  false = the sign-ins themselves could not be written, so nothing else was touched. The handsets' copy and the log never fail the caller. */
export async function takeStaffId(db, staffId, rows, keptOn) {
  try {
    const { error } = await db.from('access_codes').update({ staff_id: null }).in('code', rows.map(r => r.code));
    if (error) return false;
  } catch (e) {
    return false;
  }
  try { await db.from('call_users').update({ staff_id: null }).eq('staff_id', staffId).in('name', rows.map(r => r.name)); } catch (e) { /* the handset's copy */ }
  try {
    await db.from('staff_id_dedupe_log').insert(rows.map(r => ({ code_name: r.name, code_role: r.role, staff_id: staffId, kept_on: keptOn })));
  } catch (e) { /* the log */ }
  return true;
}
