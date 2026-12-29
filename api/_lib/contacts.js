/** THE TWO PEOPLE STAFF ARE SENT TO (handbook Parts 174 and 357): PMO Data and the Admin, whose FIRST NAMES the owner types in Settings (they are in no
    file of the repository). Kept on their own, with no imports, so that the sign-in (own-id.js, which auth.js imports) can name PMO Data without pulling in
    the helper, whose own module reads Teams & Staff and would close a circle. claudian-people.js hands the same three on, as before. */

/** The Settings rows that hold the two names a person is sent to. */
export const CONTACT_KEYS = { pmoData: 'CLAUDIAN_CONTACT_PMO_DATA', admin: 'CLAUDIAN_CONTACT_ADMIN' };

/** A contact's name as typed in Settings, made safe to hand on: letters, spaces, a dot, an apostrophe and a hyphen only (a first name; no digit, so no number can ride in it), forty characters at most. */
export function contactName(v) {
  return String(v == null ? '' : v).normalize('NFKC').replace(/<[^>]*>/g, ' ').replace(/[^\p{L}\p{M}\s.'-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
}
/** The two names from the settings rows as read: { pmoData, admin } ('' where none is typed). */
export function contactsOf(by) {
  const b = by || {};
  return { pmoData: contactName(b[CONTACT_KEYS.pmoData]), admin: contactName(b[CONTACT_KEYS.admin]) };
}
