/* =====================================================================================
   THE DOCKET -- the one number a customer keeps across every loan.
   =====================================================================================
   "comments and location should be docket based so that they travel all reference numbers /
    loan tracks"

   A customer is given a docket once (2-217-110984) and a REFERENCE per loan: the docket's digits
   with the loan's track appended. Verified against the live book: docket digits + track digit(s)
   = the reference number, on every one of 2,921 loans, and no two customers share a docket. So
   the docket is the key that follows a person from their first loan to their tenth, and it can
   be read off any reference the system already holds.

   THE KEY IS DIGITS ONLY. The reports write the docket with dashes (DOCKET#), the origination
   sandbox writes it 1-3-6, and a reference carries no dashes at all; comparing any two of those
   as text fails for no reason. Everything keyed on a docket in this system is keyed on its
   digits, through docketKeyOf, and nowhere else.

   ONLY TRACKS 1-10 ARE UNAMBIGUOUS FROM A BARE REFERENCE, and this is a known, open gap, not an
   oversight: "ending 0 is track 10" was confirmed, but a ref ending in 1-9 could be track 1-9
   OR the low digit of track 11-19 -- nothing in the digits says which. The decode takes the
   single digit, so a customer on their eleventh loan gets a key one digit longer than their real
   docket. That key cannot be another customer's (every real docket is shorter), so the failure
   is a history that does not merge with the earlier loans -- never two customers merged into
   one. Where a report carries the docket, that wins over the decode. The SQL backfill in
   db/RUN-ME-2026-10-19-docket-keys.sql mirrors this rule; change one, change both. */
export function refFor(docket, track) {
  const digits = String(docket || '').replace(/-/g, '');
  return digits + String(track);
}

/** THE REF OF A LOAN, ONE DEFINITION: the LOAN ID the approved report carries, else the docket's digits with the loan's track (refFor). Empty when the book says neither:
    nothing is guessed. The phone's search and the portal's card of an approved application both read it, so a comment left on either is kept where the Expected and
    Defaulters cards look for it. */
export function loanRefOf(l) {
  const id = String((l && l.loan_id) || '').trim();
  if (id) return id;
  return l && l.docket_no && l.track_no ? refFor(l.docket_no, l.track_no) : '';
}

/** The inverse, for the ONE report that carries a reference with no docket column at all --
    the expected report; every other report (defaulters, approved) carries DOCKET# outright and
    should be read from that column directly, never decoded. See the note above on tracks 11-19. */
export function docketFromRef(ref) {
  const s = String(ref || '');
  const track = s.slice(-1) === '0' ? s.slice(-2) : s.slice(-1);
  const digits = s.slice(0, s.length - track.length);
  return { docket: digits.slice(0, 1) + '-' + digits.slice(1, 4) + '-' + digits.slice(4), track: Number(track) };
}

/** The customer's key: the docket's digits. A known docket (off a report that carries one) is
    exact and wins; otherwise the reference is decoded. Empty when neither says anything -- a
    key must never be '' for one customer and '' for another and have them match. */
export function docketKeyOf(ref, docketNo) {
  const known = String(docketNo == null ? '' : docketNo).replace(/\D/g, '');
  if (known.length >= 3) return known;
  const digits = String(ref == null ? '' : ref).replace(/\D/g, '');
  if (digits.length < 3) return '';
  const trackLen = digits.slice(-1) === '0' ? 2 : 1;
  return digits.slice(0, digits.length - trackLen);
}

/* =====================================================================================
   A COMPLAINT GOES TO THE CUSTOMER'S CARD BY THE NUMBER TYPED ON IT (handbook Part 217).
   =====================================================================================
     "Compalaint register is not yet being serious so if it is filled with customer ref no or
      docket no - the complaint goes to customer card too."        -- the owner, 12 Dec 2026

   A complaint has ONE box for the customer's number, typed by hand at the customer-service desk.
   The card used to ask for the complaints whose box held EXACTLY the card's REF as text, so a
   complaint filed under the customer's docket (4-380-552761), under another loan of the same
   customer, or with a blank or a dash in the number, was on no card and nothing said so.

   TWO HALVES OF ONE RULE, both here and nowhere else:

   complaintRefClean -- what the box is STORED as. A number, however it was written (dashes,
     dots, slashes, blanks, a "REF#" or "Docket" in front), is stored as its digits: "THE KEY IS
     DIGITS ONLY" (the note at the top of this file). Anything else (a name, "N/A", two numbers
     in one box) is kept as typed, trimmed: nothing is guessed, and it attaches to no card.

   customerRefKeys -- every number a complaint about THIS card's customer may be stored under:
     the card's own REF, the customer's docket (its digits; and written with its dashes, for a
     complaint stored before this rule), and the REF of every other loan of the same customer
     (tracks 1 to 10, the range a bare reference says without ambiguity: the note above). The
     card asks for all of them in the ONE read it already made (`ref in (...)`, the same index).

   The history beside the complaints is the customer's, not the loan's (history.js); now the
   complaints are too. WHAT THIS CANNOT TELL APART is what the docket rule itself cannot: a
   number that is one customer's docket and, digit for digit, another customer's loan. Such a
   complaint shows on both cards, with the complainant's name on it. Never hidden, never guessed. */
const LABEL_WORDS = /\b(?:ref(?:erence)?|docket|dkt|kumb(?:ukumbu)?|namba|no|na|number)\b\.?/gi;
/** The digits of a complaint's number box when the box holds ONE number, else ''. A REF is at most a ten-digit docket and a two-digit track; more digits than that is two numbers in one box. */
export function complaintRefDigits(typed) {
  const s = String(typed == null ? '' : typed).replace(LABEL_WORDS, ' ').replace(/[#:]/g, ' ').trim();
  if (!s || !/^[\d\s.\-\/]+$/.test(s)) return '';
  const d = s.replace(/\D/g, '');
  return d.length >= 3 && d.length <= 13 ? d : '';
}
/** What a complaint's number box is stored as: the digits of a number, else what was typed (trimmed, blanks run together), else null. */
export function complaintRefClean(typed) {
  const s = String(typed == null ? '' : typed).replace(/\s+/g, ' ').trim();
  if (!s) return null;
  return complaintRefDigits(s) || s;
}
/** Every stored number under which a complaint about the customer of this REF may be filed. Never empty for a REF that says anything; [] for none (a card with no REF asks for nothing). */
export function customerRefKeys(ref) {
  const raw = String(ref == null ? '' : ref).trim();
  if (!raw) return [];
  const out = new Set([raw]);
  const k = docketKeyOf(raw);          // the digits of the REF less its track: a REF written with a dash or a blank is read by its digits here, so its plain-digit form comes back among the tracks below
  if (k) {
    out.add(k);
    if (k.length >= 5) out.add(k.slice(0, 1) + '-' + k.slice(1, 4) + '-' + k.slice(4));
    for (let t = 1; t <= 10; t++) out.add(refFor(k, t));
  }
  return [...out];
}
