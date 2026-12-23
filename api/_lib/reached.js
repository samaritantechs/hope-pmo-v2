/* WHEN A CALL REACHED SOMEBODY -- ONE definition, in a file of its own that imports nothing (handbook Parts 137, 172, 186 and 312).

     "At calls slide in presentation "REACHED %" Should be percentage of connected calls against calls not just dialled b/se some ring but
      dont get connected" -- the owner, 23 Nov 2026
     "yes change it, same as Ripoti or pmo calls in presentation / We count reachability bro" -- the owner, 23 Dec 2026

   A dial REACHED somebody when the call lasted LONGER than the setting "Minimum seconds to count a call" (CALL_MIN_SECS, five by default):
   the rule that ticks a customer "Amepigiwa leo". It is read by HOPE Calls' lists and reports, the call boards, the Presentation and, since
   23 December, the Expected Defaulters report. It lived in call-core.js until that report needed it: call-core imports expdf.js, so expdf
   asking call-core would have been an import loop. call-core hands all of it on, so whoever asked call-core for it still does.
   db/RUN-ME-088 is the same rule inside the two database functions, held to this one by tools/db-checks/reached-rule.mjs. */

export const CALL_MIN_SECS_DEFAULT = 5;
/** The setting "Minimum seconds to count a call" (CALL_MIN_SECS) as a number: the ONE reading of it in JavaScript. Digits only; nothing
    readable is the default; never above two thousand million, so that the number is the same one db/RUN-ME-088 reads from the same
    cell and fits the integer the database functions take. Used by the called-today tick and by what "reached" means (outcomeOf). */
export const CALL_MIN_SECS_MAX = 2000000000;
export function callMinSecsOf(v) {
  const raw = parseInt(String(v || '').replace(/[^0-9]/g, ''), 10);
  return (isNaN(raw) || raw < 0) ? CALL_MIN_SECS_DEFAULT : Math.min(raw, CALL_MIN_SECS_MAX);
}

/** What became of one dial: MISSED, REJECTED and BLOCKED are Android's words and are kept; anything else is CONNECTED only when it lasted
    longer than `min`, and NO ANSWER otherwise (it rang out, or was taken and dropped inside the minimum). */
export const NO_ANSWER = 'NO ANSWER';
const K = s => String(s == null ? '' : s).trim().toUpperCase();
const num = v => (typeof v === 'number' ? v : Number(v) || 0);
export const outcomeOf = (r, min) => {
  const o = K(r.outcome);
  return (o === 'MISSED' || o === 'REJECTED' || o === 'BLOCKED') ? o : (num(r.duration) > min ? 'CONNECTED' : NO_ANSWER);
};
