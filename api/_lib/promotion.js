/* PROMOTION RECOMMENDATIONS -- an admin puts one person forward, asks chosen roles what they think, and reads the average (handbook Part 267).

     "admin promotion-recommendation workflow: notifies chosen roles, comments, an average checkrate/scale result."
                                                  -- the owner, 12 Dec 2026, the tasking, item 21 (their own words are not kept; this line is)

   READ AS (each one the owner's to change, in one place):
     - It is a RECORD OF WHAT PEOPLE SAID. It promotes nobody and changes no role, pay, points or access: a person is promoted by the owner changing the role on
       the access code in Settings, as before (15 Dec: "that action alone is the promotion"). The average is information for the admin, who decides: no bar is
       typed anywhere, and nothing is decided by a number.
     - WHO STARTS A CASE: whoever holds the Hope Admin tab, the admin included; a view-only code reads and starts nothing. ONE person (found in HR's registry,
       not Inactive), the roles to ask (each one a role Roles & access knows, at most PROMO_ROLES_MAX), the role proposed (optional, a known role) and a note on
       why (optional, PROMO_NOTE_MAX characters). A person who already has an open case has no second one until the first is closed.
     - "NOTIFIES CHOSEN ROLES": while a case is open, EVERY signed-in holder of a chosen role finds an item for it on the bell (the portal's Taarifa) and may
       open it, give a rating and a comment. Nothing is sent to a phone, a mailbox or a person's own screen but the bell. A candidate is never asked about
       themselves (the name on the access code against the name in HR's registry).
     - "AN AVERAGE CHECKRATE/SCALE RESULT": each asked person gives ONE rating, a whole number from 1 (not recommended) up to the case's scale (strongly
       recommended): five by default, two to ten in the Settings row PROMOTION_SCALE, and the scale is fixed on the case when it is opened so a later change
       never moves an old average. The average is the plain mean of the ratings given, to one decimal, with how many gave one, the lowest, the highest and
       the mean of each role. A person may change their rating until the case is closed.
     - WHO SEES WHAT: each asked person sees only their own rating and comment; the admin side sees every rating and comment with the name and role of who
       gave it, and the average. A closed case is read by the admin side only, and says how the admin closed it (recommended, not yet, no, or withdrawn).
     - A case stays open until the admin closes it: no clock closes it and nothing reminds anybody.
   Pure rules only, no imports (the same shape as recommendations.js): the functions that read the book and the registry are in portal-core.js. */

/** The migration that makes the two tables. Until it is run nothing can be opened or rated, and the screens say so and name it. */
export const PROMO_FILE = 'db/RUN-ME-129-promotion-cases.sql';

/** The Settings row that holds the scale a new case is rated on. Blank: five. */
export const PROMO_SCALE_KEY = 'PROMOTION_SCALE';
export const PROMO_SCALE_DEFAULT = 5;
export const PROMO_SCALE_MIN = 2;
export const PROMO_SCALE_MAX = 10;

/** The most roles one case may ask, and the most characters of a note or a comment: a few words, not an essay. */
export const PROMO_ROLES_MAX = 12;
export const PROMO_NOTE_MAX = 400;
export const PROMO_COMMENT_MAX = 400;

/** The most cases the card lists (the open ones first, then the closed ones of the last PROMO_KEEP_DAYS days, the newest first). */
export const PROMO_SHOWN = 60;
export const PROMO_KEEP_DAYS = 180;

/** How the admin closes a case. `withdrawn` is for a case opened by mistake or no longer wanted. */
export const PROMO_OUTCOMES = ['recommended', 'not_yet', 'no', 'withdrawn'];

/** The most promotion items one person's bell lists at once (the newest cases asked of them), and the bell's own limit of items. */
export const PROMO_BELL_MAX = 10;
export const PROMO_BELL_LIMIT = 60;

/** What a holder of the tab whose teams carry no zone is told: the advance desk's own reach rule, the same words as the Recommendations tab's, for cases. */
export const PROMO_NOZONE = 'Timu zako hazina zone kwenye Teams & Staff, kwa hiyo huwezi kumweka mtu mbele wala kuona kesi: muulize admin aweke zone. '
  + '/ Your teams carry no zone on Teams & Staff, so you can neither put a person forward nor see the cases: ask the admin to set a zone.';

const K = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toUpperCase();

/** A line of free text kept as one line, cut at the limit. */
export function promoText(v, max = PROMO_NOTE_MAX) {
  return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
}

/** THE SCALE A NEW CASE IS RATED ON, from the Settings row: a whole number from PROMO_SCALE_MIN to PROMO_SCALE_MAX. Blank is the default; anything else that
    is not read is said (`source: 'invalid'`) and the default is used. Never throws. */
export function promoScaleOf(stored) {
  const t = String(stored == null ? '' : stored).trim();
  if (!t) return { max: PROMO_SCALE_DEFAULT, source: 'default' };
  const n = /^\d{1,3}$/.test(t) ? Number(t) : NaN;
  if (Number.isInteger(n) && n >= PROMO_SCALE_MIN && n <= PROMO_SCALE_MAX) return { max: n, source: 'saved' };
  return { max: PROMO_SCALE_DEFAULT, source: 'invalid' };
}

/** THE ROLES A CASE ASKS, checked against the roles the book knows (Roles & access): each one named must be one of them, a role named twice is one, at least
    one is needed and at most PROMO_ROLES_MAX. The known spelling is what is kept (upper case, as every role is). { roles } or { why } (both languages). */
export function promoRolesChosen(asked, known) {
  const have = new Map((Array.isArray(known) ? known : []).map(r => [K(r), K(r)]).filter(x => x[0]));
  const out = [];
  for (const r of Array.isArray(asked) ? asked : []) {
    const k = K(r);
    if (!k) continue;
    if (!have.has(k)) return { why: 'Wadhifa "' + promoText(r, 40) + '" haupo tena kwenye Nafasi na ruhusa: fungua kadi upya. / The role "' + promoText(r, 40) + '" is no longer on Roles & access: open the card again.' };
    if (!out.includes(k)) out.push(k);
  }
  if (!out.length) return { why: 'Chagua angalau wadhifa mmoja wa kuuliza. / Choose at least one role to ask.' };
  if (out.length > PROMO_ROLES_MAX) return { why: 'Wadhifa mwingi mno: ' + PROMO_ROLES_MAX + ' au chini. / Too many roles: ' + PROMO_ROLES_MAX + ' or fewer.' };
  return { roles: out };
}

/** What is wrong with the shape of a case before the book is read, or null. */
export function promoOpenProblem({ key }) {
  if (!String(key == null ? '' : key).trim()) return 'Chagua mtu kutoka kwenye orodha ya HR. / Choose a person from HR\'s list.';
  return null;
}

/** A rating is a whole number from 1 up to the case's scale. { rating } or { why }. */
export function promoRatingOf(v, scaleMax) {
  const t = String(v == null ? '' : v).trim();
  const n = /^\d{1,3}$/.test(t) ? Number(t) : NaN;
  if (!Number.isInteger(n) || n < 1 || n > scaleMax) {
    return { why: 'Kiwango ni namba nzima kuanzia 1 hadi ' + scaleMax + '. / The rating is a whole number from 1 to ' + scaleMax + '.' };
  }
  return { rating: n };
}

/** How a case is closed: one of PROMO_OUTCOMES, or '' when it is none of them. */
export function promoOutcomeOf(v) {
  const t = String(v == null ? '' : v).trim().toLowerCase();
  return PROMO_OUTCOMES.includes(t) ? t : '';
}

/** Two names are the same person's when they read the same blanks and case aside. The name on an access code and the name in HR's registry are one
    spelling for a leader linked to their HR record (the portal shows the name as HR spells it), and may differ for one who is not: a limit, said. */
export function promoSameName(a, b) {
  const x = K(a), y = K(b);
  return !!x && x === y;
}

/** Who a rating is kept under: the role and the name on the access code, never the code. */
export function promoRaterKey(user) {
  return K(user && user.role) + '|' + K(user && user.name);
}

/** DOES THIS CASE NAME THIS PERSON'S ROLE? (a role is read blanks and case aside, as every role is.) */
export function promoRoleAsked(c, user) {
  if (!c || !user) return false;
  const roles = Array.isArray(c.roles) ? c.roles : [];
  const mine = K(user.role);
  return !!mine && roles.map(K).includes(mine);
}

/** IS THIS OPEN CASE ASKED OF THIS PERSON? It is open, it names the person's role, and the person is not the one it is about (by the name; the staff ID linked to
    an access code is the server's second look, in portal-core.js). */
export function promoAskedOf(c, user) {
  if (!c || !user || String(c.status || 'open') !== 'open') return false;
  return promoRoleAsked(c, user) && !promoSameName(c.staff_name, user.name);
}

const round1 = x => Math.round(x * 10) / 10;

/** THE RESULT OF A CASE, from the ratings given (each { rater_role, rating }): how many gave one, the plain mean to one decimal (null when nobody has), the
    lowest and the highest, and the mean of each role asked (by role, a role nobody of has rated is not on the list). Never throws. */
export function promoSummarise(ratings) {
  const rows = (Array.isArray(ratings) ? ratings : []).filter(r => r && Number.isFinite(Number(r.rating)));
  if (!rows.length) return { count: 0, average: null, lowest: null, highest: null, byRole: [] };
  const all = rows.map(r => Number(r.rating));
  const by = new Map();
  for (const r of rows) {
    const k = K(r.rater_role) || '-';
    const x = by.get(k) || { role: k, sum: 0, count: 0 };
    x.sum += Number(r.rating); x.count += 1;
    by.set(k, x);
  }
  return {
    count: all.length,
    average: round1(all.reduce((a, b) => a + b, 0) / all.length),
    lowest: Math.min(...all), highest: Math.max(...all),
    byRole: [...by.values()].map(x => ({ role: x.role, count: x.count, average: round1(x.sum / x.count) }))
      .sort((a, b) => (a.role < b.role ? -1 : a.role > b.role ? 1 : 0)),
  };
}

/** THE ITEM A CASE IS ON THE BELL of a person it is asked of (the portal's Taarifa): who it is about, what is asked and when it was opened. It names no customer (the bell's
    own REF tap is for customers), so its `ref` is blank and the page opens the rating drawer by the case's id, which rides after the letter q. */
export function promoBellItem(c) {
  const to = c && c.proposed_role ? String(c.proposed_role) : '';
  return {
    kind: 'promo', id: 'q' + String((c && c.id) || ''), ref: '', team: '',
    who: String((c && c.staff_name) || ''), by: String((c && c.opened_by) || ''),
    what: 'Toa au badilisha kiwango na maoni' + (to ? ' (kupandishwa kuwa ' + to + ')' : '') + ' / Give or change your rating and comment' + (to ? ' (to be promoted to ' + to + ')' : ''),
    at: String((c && c.created_at) || ''),
  };
}

/** THE BELL WITH THE PROMOTION ITEMS IN IT: the bell's own items (newest first, already cut to its limit) and the promotion items asked of this person (newest first).
    The promotion items are never cut by the older ones (a case that waits for a rating must not be pushed off the list by sixty comments), at most PROMO_BELL_MAX of
    them; the rest of the list is the bell's own, newest first, up to `limit` in all; `unseen` is read against the person's own seen stamp as the bell reads it. With no
    promotion item the bell's answer is returned as it is, untouched. */
export function promoBellMerge(bell, promo, limit = PROMO_BELL_LIMIT) {
  if (!Array.isArray(promo) || !promo.length) return bell;
  const seenAt = (bell && bell.seenAt) || '';
  const chosen = promo.slice(0, PROMO_BELL_MAX);
  const rest = (bell && Array.isArray(bell.items) ? bell.items : []).slice(0, Math.max(0, limit - chosen.length));
  const items = [...chosen, ...rest].filter(x => x && x.at).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, limit)
    .map(x => ({ ...x, unseen: !seenAt || String(x.at) > String(seenAt) }));
  return { ...bell, items, unseen: items.filter(x => x.unseen).length };
}
