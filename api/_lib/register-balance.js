/* THE REGISTER'S BALANCE COLUMN ARRIVES IN A FILE RUN BY HAND (db/RUN-ME-133): followup_status.balance, beside arrears, for the
   guarantor's SMS. ONE place for "that column is not there yet": what the database says when it is not, the five-minute memory of
   it (per database client), and the read that asks for it and, refused, asks again without it. The call app's lists and search,
   the portal's customer card and the register repair buttons read through here; the upload's writes remember here that they had
   to leave it out. Nothing may fail for want of this column. */
import { errWords } from './supabase.js';

export const BALANCE_RETRY_MS = 5 * 60 * 1000;

export const balanceColMissing = e => {
  const m = errWords(e);
  return /\bbalance\b/i.test(m) && /does not exist|could not find|schema cache/i.test(m);
};

const gone_ = new WeakMap();                       // db client -> ms until which the column is known absent
export const balanceKnownGone = (db, nowMs) => (gone_.get(db) || 0) > nowMs;
export const noteBalanceGone = (db, nowMs) => { gone_.set(db, nowMs + BALANCE_RETRY_MS); };

/** run(true) asks for the column, run(false) does not. A failure that is handed back (runQuery) and one that is thrown (fetchAll)
    are both read; anything that is not about this column is passed on as it came. */
export async function withBalance(db, nowMs, run) {
  const on = !balanceKnownGone(db, nowMs);
  let res;
  try {
    res = await run(on);
  } catch (e) {
    if (!on || !balanceColMissing(e)) throw e;
    noteBalanceGone(db, nowMs);
    return run(false);
  }
  if (on && res && res.error && balanceColMissing(res.error)) {
    noteBalanceGone(db, nowMs);
    return run(false);
  }
  return res;
}
