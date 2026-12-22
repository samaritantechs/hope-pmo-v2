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

   WHAT IT NEVER DOES: it never decides who a staff ID really belongs to (that is HR's registry, and the owner's yes), it never clears or moves
   a link that is already there, and it never fails a request by itself: a read that cannot be answered (a database that has not run
   db/RUN-ME-114 has no staff_id column) is `null`, and the callers go on as they did before the guard.

   COST (CLAUDE.md section 1): ONE small read of the access codes by the staff ID, made only where the caller was about to WRITE a link for a staff
   ID the code did not already carry: a leader's first sign-in with a new staff ID, or the Dashboard card's own Save. A sign-in that types nothing,
   or the staff ID the code already carries, reads nothing more, and an officer's sign-in (the team code and the staff ID) never comes here. */
import { isLostRole } from './lost-phone.js';

const nameKey = s => String(s == null ? '' : s).trim().toUpperCase().replace(/\s+/g, ' ');

/** The words, Swahili first as everywhere on a screen. The phone's sign-in refuses with the way on (the box left empty); the card says whom to ask. */
export const STAFF_ID_TAKEN_PHONE = 'Staff ID hiyo tayari imeunganishwa na msimbo wa mtu mwingine. Iache wazi au weka yako mwenyewe, kisha bonyeza Endelea; uliza PMO Data au Admin. '
  + '/ That staff ID is already linked to another person\'s sign-in. Leave the box empty or type your own, then press Continue; ask PMO Data or the Admin.';
export const STAFF_ID_TAKEN_PORTAL = 'Staff ID hiyo tayari imeunganishwa na msimbo wa mtu mwingine. Uliza PMO Data au Admin. '
  + '/ That staff ID is already linked to another person\'s sign-in. Ask PMO Data or the Admin.';

/* THE WORDS OF A SIGN-IN THAT ASKS FOR A STAFF ID (handbook Part 291; the rule of who is asked is call-core.js idRoleOf).
     "The managers - they should also use ID, so if field officer or managers inputs wrong id or nothing tell them to check their GMO" -- the owner, 22 Dec 2026 */
/** The words, Swahili first. Each sends the person to their GMO, who sees their card on HR staff data. */
export const CALL_ID_BLANK = 'Weka namba yako ya utambulisho (Staff ID). Ukiwa huijui, muulize GMO wako. / Enter your staff ID. If you do not know it, check with your GMO.';
export const CALL_ID_UNKNOWN = 'Staff ID haipo kwenye orodha ya wafanyakazi. Angalia na GMO wako. / That staff ID is not in the registry. Check with your GMO.';
export const CALL_ID_INACTIVE = 'Staff ID hiyo imezimwa (si active). Angalia na GMO wako. / That staff ID is marked inactive. Check with your GMO.';
export const CALL_ID_TAKEN = 'Staff ID hiyo tayari imeunganishwa na msimbo wa mtu mwingine. Angalia na GMO wako. / That staff ID is already linked to another person\'s sign-in. Check with your GMO.';

/** true  = another sign-in under a DIFFERENT name already carries `staffId`; the caller does not link it.
 *  false = none does (the sign-ins that carry it, if any, are this person's own other codes).
 *  null  = not known (the read failed): the caller goes on exactly as it did before this guard existed.
 *  `mine` is { code, name }: the sign-in that is about to be linked, found by its own row's key and read by its name. */
export async function staffIdOnAnotherName(db, staffId, mine) {
  try {
    const { data, error } = await db.from('access_codes').select('name, role').eq('staff_id', staffId).neq('code', mine.code);
    if (error || !Array.isArray(data)) return null;
    const me = nameKey(mine.name);
    return data.some(r => nameKey(r.name) !== '' && !isLostRole(r.role) && nameKey(r.name) !== me);
  } catch (e) {
    return null;
  }
}
