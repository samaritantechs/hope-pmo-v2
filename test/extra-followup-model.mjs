/* WHO IS AN EXTRA FOLLOWUP CUSTOMER -- the model db/RUN-ME-096's function is held to (handbook Part 179).

   Written out separately from the SQL, in plain JavaScript, and shared by TWO readers so that neither can drift from the other:
     - tools/db-checks/extra-followup-refs.mjs runs the real function on a real PostgreSQL and compares its answer with this, on hand-made and random books;
     - test/snapshot-totals-rpc.mjs (EXTRA_FOLLOWUP_RPC) is the fake database's stand-in for the function, so the app's tests read the very same rule.

   THE RULE (api/_lib/writeoff.js, Parts 175 and 177): a customer is in Extra followup when they are on the LATEST CURRENT defaulters deck and their chronic date is OLDER than the line
   (strictly: the line is the same day eighteen calendar months ago and is not itself "over" it; a missing chronic date is never old), or when they already have a checklist (a row of
   writeoff_cases). The line is worked out by the app (cutoffKey) and handed in; the model never does month arithmetic. A REF is compared trimmed and in capitals, a blank REF is nobody,
   and the answer is sorted in plain character order, which is what `collate "C"` is for ASCII.
   The set is by DATE, not by upload batch: a customer a corrected same-day re-upload dropped is still in it (no list holds such a customer). */
const key = v => String(v == null ? '' : v).trim().toUpperCase();
const day = v => (v == null ? null : String(v).slice(0, 10));

/** deck: [{ ref, snapshot_type, snapshot_date, chronic_date }]; cases: [{ ref }] or null when the table is not there; cutoff: 'YYYY-MM-DD' or null. */
export function extraFollowupModel({ deck = [], cases = null, cutoff = null } = {}) {
  const cur = deck.filter(r => r && r.snapshot_type === 'current' && day(r.snapshot_date));
  let latest = null;
  for (const r of cur) { const d = day(r.snapshot_date); if (latest === null || d > latest) latest = d; }
  const old = new Set();
  if (latest !== null) {
    for (const r of cur) {
      if (day(r.snapshot_date) !== latest) continue;
      const k = key(r.ref); if (!k) continue;
      const c = day(r.chronic_date);
      if (cutoff != null && c !== null && c < cutoff) old.add(k);
    }
  }
  const kept = new Set();
  for (const c of cases || []) { const k = key(c && c.ref); if (k) kept.add(k); }
  const refs = [...new Set([...old, ...kept])].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return { day: latest, cutoff: cutoff == null ? null : cutoff, refs, cases: kept.size };
}
