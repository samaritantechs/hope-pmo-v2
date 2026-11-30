/* THE RULE OF db/RUN-ME-095 (writeoff_cells), WRITTEN AGAIN IN JAVASCRIPT -- the one copy both the tests' stand-in for the database function
   (test/snapshot-totals-rpc.mjs: WRITEOFF_CELLS_RPC) and the kept PostgreSQL check (tools/db-checks/writeoff-cells.mjs) read.

   For each day with a CURRENT defaulters deck in [from, to] -- and the newest current deck on or before `to`, even when it is before `from` --
   per team: what the CONFIRMED write-off customers owe on that deck, and how many they are. Clause for clause with the SQL:
     * only confirmed cases (confirmed_at set);
     * only the current deck, only rows stamped with the date's OWN weekday (a deck of that date filed under another weekday is not the day's);
     * the winning upload of each team and day: the newest by time, a tie going to the larger upload id (the rule recovery_standing and the
       RUN-ME-089 stamp use, and snapshots.js pickLatestBatch);
     * EVERY row of a confirmed customer in the winning upload counts, under the team that row says (the team's own total counts every row of its winning upload, so what comes off
       it is the same rows: a customer listed under two teams comes off each, a customer listed twice by one upload comes off twice); a figure that is not known counts as nothing, the customer
       still counts;
     * a customer with no team is the team '';
     * the answer also says the newest current deck on or before the end (`latest`), whatever teams it holds, when anybody is confirmed.
   The test that holds this to the SQL is the kept check, on random books. */
const DY = d => ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(d + 'T12:00:00Z').getUTCDay()];
const day10 = v => String(v == null ? '' : v).slice(0, 10);
const keyOf = t => (t == null ? '\u0000' : String(t));
const time = v => String(v == null ? '' : v);

/** [{ team, date, arrears, n }] sorted by date, then team. `rows` are deck rows; `confirmed` a Set (or array) of the REFs of the confirmed cases. */
export function writeoffCellsModel(rows, confirmed, from, to) {
  const want = confirmed instanceof Set ? confirmed : new Set(confirmed || []);
  if (!want.size) return [];
  const cur = (rows || []).filter(r => r.snapshot_type === 'current').map(r => ({ ...r, snapshot_date: day10(r.snapshot_date) }));
  const dates = new Set(cur.filter(r => r.snapshot_date >= from && r.snapshot_date <= to).map(r => r.snapshot_date));
  const before = cur.filter(r => r.snapshot_date <= to).map(r => r.snapshot_date).sort().pop();
  if (before) dates.add(before);
  const cells = new Map();
  for (const d of dates) {
    const day = cur.filter(r => r.snapshot_date === d && r.weekday === DY(d));
    const win = new Map();
    for (const r of day) {
      const k = keyOf(r.team), w = win.get(k);
      if (!w || time(r.created_at) > time(w.created_at) || (time(r.created_at) === time(w.created_at) && String(r.upload_batch) > String(w.upload_batch))) win.set(k, r);
    }
    for (const r of day) {
      if (!want.has(r.ref)) continue;
      if (String(r.upload_batch) !== String(win.get(keyOf(r.team)).upload_batch)) continue;
      const team = r.team == null ? '' : String(r.team), k = d + '|' + team;
      const c = cells.get(k) || cells.set(k, { team, date: d, arrears: 0, n: 0 }).get(k);
      c.arrears += r.arrears == null ? 0 : Number(r.arrears); c.n++;
    }
  }
  return [...cells.values()].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.team < b.team ? -1 : a.team > b.team ? 1 : 0);
}

/** The newest current deck on or before `to` (a date), or null: what the function says as `latest` when anybody is confirmed. */
export function writeoffLatestModel(rows, confirmed, to) {
  const want = confirmed instanceof Set ? confirmed : new Set(confirmed || []);
  if (!want.size) return null;
  const d = (rows || []).filter(r => r.snapshot_type === 'current').map(r => day10(r.snapshot_date)).filter(x => x <= to).sort().pop();
  return d || null;
}
