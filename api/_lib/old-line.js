/* THE LINE BETWEEN AN OLD CUSTOMER AND THE REST -- ONE definition, in a file the call app can load (handbook Parts 175 and 179).

     "I need a nav to list all defaulters who have their chronic date column more than last 18 months" -- the owner, 29 Nov 2026

   Two readers need the SAME line: the Write-off module (api/_lib/writeoff.js: the tab, the card's checklist, who is a candidate) and the Extra-followup mark (api/_lib/extra-marks.js: the
   small circled 18 on the lists, which the call app loads). The line is "the same day eighteen calendar months ago"; a chronic date BEFORE it is more than eighteen months old, and the day
   itself is not over it. It lives in a file of its own because writeoff.js must not be reachable from /api/call (it is loaded only when one of its functions is called, and it knows the
   audit's words, which the call app must not): this file imports nothing and does nothing at load. */

/** "more than last 18 months": the chronic date is older than the same day eighteen calendar months ago. */
export const OLD_MONTHS = 18;

/** A date key, n calendar months later (n may be negative); the day is kept, or cut to the last day of a shorter month (31 Aug less 6 months is 28 Feb). Null for a non-date. */
export function addMonthsKey(key, n) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(key == null ? '' : key));
  if (!m) return null;
  const total = (+m[1]) * 12 + (+m[2] - 1) + n;
  const y = Math.floor(total / 12), mo = ((total % 12) + 12) % 12;
  const last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  return String(y).padStart(4, '0') + '-' + String(mo + 1).padStart(2, '0') + '-' + String(Math.min(+m[3], last)).padStart(2, '0');
}

/** The line: a chronic date BEFORE this day is more than eighteen months old. */
export const cutoffKey = today => addMonthsKey(today, -OLD_MONTHS);
