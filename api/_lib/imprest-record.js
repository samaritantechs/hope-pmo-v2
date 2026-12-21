/* THE IMPREST RECORD -- how a person's past imprest trips went, worked out from what the book already holds, shown where the money is asked for and decided on.
   (docs/HANDOFF.md Part 264)

     "(16) imprest performance tied to points: weekly ticks, self-assessment checkboxes, customer-performance factoring, admin's approval-time recommendation,
      an average shown to the requester as a note that funding may be reduced." -- the owner, 12 Dec 2026, item 16 of the tasking (the owner's own words are
      not stored in the repository, only the one line a chat wrote down; CHAT.md section 2).

   READ AS, each part one line to change, and the owner's to correct:
     - A trip is scored from the parts it HAS, each a percentage, and the score is the plain average of them. A part that was not measured is left out and is never
       counted as a nought (a trip with no part has no score and is not in the average).
         OWN ASSESSMENT  the share of the five self-assessment boxes the officer ticked on the retirement form (SELF_TICKS). The boxes are optional: a form with
                         none ticked is not an answer, so nothing is kept, and a retirement is never refused for them.
         ADMIN CHECK     the Imprest check tab's own verdict on the retirement: checked 100, flagged 0, not yet looked at left out.
     - The RECORD of a person is the average of their latest RECORD_TRIPS scored trips, with each trip beside it.
     - It is a NOTE and a RECOMMENDATION and nothing more: it shows to the requester ("funding may be reduced") and to whoever approves, beside the request. It
       approves, reduces and refuses nothing by itself. A line below which the approver is told to consider approving less is a Settings row the owner types
       (IMPREST_RECORD_LOW_PCT); blank = no line, and the approver is shown the record and no verdict.
     - NOT BUILT, said plainly: whether the customers visited then PAID (customer-performance factoring: it needs one definition of "then pays" shared with the
       photo-verification points, item 24), the weekly ticks (nobody has said who ticks, or what), and the record feeding the Points report (a points weight is the
       owner's number, as the ladder's bonus is).

   Pure rules: no import, no read, nothing here touches the book. The reading is api/_lib/imprest.js (imprestRecord). */

/** How many of a person's latest SCORED retired trips make their record. */
export const RECORD_TRIPS = 5;

/** The five self-assessment boxes of the retirement form, in the order they are drawn. The ids are for the code, the words are the owner's to change by a word. */
export const SELF_TICKS = [
  { id: 'purpose', sw: 'Nilifanya kazi ambayo safari hii iliombewa.', en: 'I did what this trip was asked for.' },
  { id: 'customers', sw: 'Niliwafikia wateja niliopanga kuwafikia.', en: 'I reached the customers I planned to.' },
  { id: 'amount', sw: 'Nilitumia ndani ya kiasi kilichoidhinishwa.', en: 'I stayed within the amount approved.' },
  { id: 'receipts', sw: 'Kila gharama niliyoandika ina risiti.', en: 'Every cost I wrote has a receipt.' },
  { id: 'results', sw: 'Safari hii ilileta matokeo ninayoweza kuyaonyesha.', en: 'The trip brought results I can point to.' },
];
const TICKS_RE = new RegExp('^[01]{' + SELF_TICKS.length + '}$');

/** The stored form of a set of ticks: one character a box in order, 1 ticked and 0 left empty. A page sends the string, or the ids that are ticked. Anything else,
    and a set with no box ticked (that is not an answer), is null: nothing is kept and nothing is refused. */
export function ticksOf(v) {
  let s = null;
  if (typeof v === 'string') s = TICKS_RE.test(v) ? v : null;
  else if (Array.isArray(v)) { const on = new Set(v.map(String)); s = SELF_TICKS.map(t => (on.has(t.id) ? '1' : '0')).join(''); }
  return s && s.indexOf('1') >= 0 ? s : null;
}

/** The share of the boxes that were ticked, 0 to 100, or null when no set was kept. */
export function ownPct(ticks) {
  if (typeof ticks !== 'string' || !TICKS_RE.test(ticks)) return null;
  return Math.round(100 * ticks.split('').filter(c => c === '1').length / ticks.length);
}

/** The Imprest check's verdict on a retirement: flagged 0, checked 100, not looked at null. `row` is an imprest row as the screens read it (checkedAt, checkFlagged). */
export function checkPct(row) {
  if (!row) return null;
  if (row.checkFlagged) return 0;
  return row.checkedAt ? 100 : null;
}

/** The plain average of the parts that exist, rounded; null when none does. */
export function scoreOf(parts) {
  const got = (parts || []).filter(p => typeof p === 'number' && isFinite(p));
  return got.length ? Math.round(got.reduce((s, p) => s + p, 0) / got.length) : null;
}

/** The record of a person. `trips` are their RETIRED imprest rows, as the screens read them (id, travelDate, destination, checkedAt, checkFlagged) and `ticks` a map from
    a trip's id to its stored ticks. The latest scored trips come first: by travel date, newest first, the id breaking a tie so the order never depends on how the rows came. */
export function recordOf(trips, ticks, limit) {
  const have = ticks || {};
  const scored = (trips || []).map(r => {
    const own = ownPct(have[r.id]);
    const check = checkPct(r);
    return { id: r.id, travelDate: r.travelDate || '', destination: r.destination || '', own, check, score: scoreOf([own, check]) };
  }).filter(t => t.score !== null)
    .sort((x, y) => (x.travelDate < y.travelDate ? 1 : x.travelDate > y.travelDate ? -1 : (x.id < y.id ? 1 : x.id > y.id ? -1 : 0)))
    .slice(0, limit || RECORD_TRIPS);
  return { n: scored.length, avg: scoreOf(scored.map(t => t.score)), trips: scored };
}

/** The line the owner types in Settings, 1 to 100, or null for a blank or anything else. */
export function lowOf(raw) {
  const s = String(raw == null ? '' : raw).trim();
  if (!/^\d{1,3}(\.\d+)?$/.test(s)) return null;
  const n = Math.round(Number(s));
  return n >= 1 && n <= 100 ? n : null;
}

/** 'below' when the average is under the owner's line, 'ok' when it is on or over it, null when there is no average or no line. */
export function verdictOf(avg, low) {
  if (typeof avg !== 'number' || low == null) return null;
  return avg < low ? 'below' : 'ok';
}
