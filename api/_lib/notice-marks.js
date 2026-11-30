/* THE DEMAND-NOTICE MARK -- a small circled d beside the REF of a defaulter who has a demand notice (handbook Part 173).

     "A ref no in defaults and has a demand notice, always have it labelled with a small cycle and a small letter d inside like this
      C inside o (c) like how unread message row of whatsapp has a number in cucle of message counts but here scuch customer cards
      carry a d" -- the owner, 29 Nov 2026

   ONE DEFINITION of who has a notice, ONE place that marks a list. A REF "has a demand notice" when `demand_notices` holds a row with
   that REF: any date, any source (the app's own letter, the register's upload, the 2025 import), cleared or not. The mark says only that
   a notice exists; it does not say whose, when or whether it is still owed (the Legal tab says that), and the owner did not ask it to.

   WHAT IT COSTS, AND WHERE (CLAUDE.md section 1). The set is ~1,500 REFs and one column, read as ONE small answer per server process and
   kept five minutes (NOTICE_TTL_MS), never one for each handset, each list or each upload slice:
     - warm: nothing is read; a list is marked from memory, by a lookup in a Set for each row it already holds;
     - the five minutes up, with a good set under ten minutes old in hand: the SET IS SERVED AT ONCE and the refresh is read behind it (stale-while-revalidate), so
       in steady state no request ever waits for this read; the next request finds the new set;
     - cold (no set, or none under ten minutes old): one read (two pages of a thousand rows), started at the TOP of the request so that it runs while the
       list's own reads run, and awaited at the END for at most a short budget (the phone's 300 ms, the portal's 1.5 s); a request that cannot have it in time
       goes out without the marks, SAYS so (`dnOk: false`) and the read goes on into the cache for the next;
     - many requests at once share the one read in flight;
     - a read that FAILS is not asked again for a minute (NOTICE_PAUSE_MS), and the last good set stands in while it is under ten minutes old
       (STALE_OK_MS, the same rule as the called-today numbers and the call boards): a notice is never deleted, so an older set is only
       missing the newest notices, which is the lesser lie;
     - a book with no `demand_notices` table has no notices: an empty set, not a failure.
   Nothing here is ever allowed to fail a list: every path answers, and an answer without marks is the list as it was.

   `/api/upload` does not call any of it (the module is loaded with call-core.js, which upload.js reaches through portal-core.js, and does
   nothing at load: three WeakMaps and four numbers). The sets are kept against the database CLIENT (a WeakMap), so a test book is its own
   world and the HOPE Loan sandbox never shares marks with the real book. */
import { fetchAll, STALE_OK_MS, errWords } from './supabase.js';

/** How long a built set is served before it is read again. */
export const NOTICE_TTL_MS = 5 * 60 * 1000;
/** After a read FAILED, the table is not asked again for this long. */
export const NOTICE_PAUSE_MS = 60 * 1000;
/** The longest a PHONE request waits for the set once its own work is done (the call app never slows down). */
export const NOTICE_PHONE_WAIT_MS = 300;
/** The longest a PORTAL request waits for it (a screen the office reads, not a path that never slows). */
export const NOTICE_PORTAL_WAIT_MS = 1500;

/** What two REFs are compared by: trimmed and upper-case. A REF is stored as the sheet or the deck wrote it (textOrNull), so this is the same trim the rest of the
    system joins a notice to a customer by; the case only ever matters for a REF that carries a letter. */
export function noticeKey(ref) { return String(ref == null ? '' : ref).trim().toUpperCase(); }

const held = new WeakMap();       // db -> { at, set }       the last good set and when it was built
const reading = new WeakMap();    // db -> Promise            the read in flight, shared by every request that comes while it runs
const failed = new WeakMap();     // db -> { at }             when the last read failed

/** A table that is not there has no notices: the sandbox schema, a book that never had the register. Not a failure. */
const noTable_ = e => {
  // A failure value that String() cannot read is an ordinary failure, not "the table is not there", and must not escape from the catch that asks (the 18's fnMissing_ has the same guard).
  try { return /does not exist|schema cache|42P01|PGRST205/i.test(String((e && (e.message || e.code)) || e || '')); } catch (_) { return false; }
};

/** The held set while it is younger than STALE_OK_MS (an older one is not trusted to stand in), else null. */
function standIn_(db, nowMs) {
  const h = held.get(db);
  return h && h.at <= nowMs && (nowMs - h.at) < STALE_OK_MS ? h.set : null;
}

/** One read of the table, shared: starts it, remembers it while it runs, builds the set and keeps it. NEVER rejects. */
function readSet_(db, nowMs) {
  const run = async () => {
    try {
      const rows = await fetchAll(() => db.from('demand_notices').select('ref'));
      const set = new Set();
      for (const r of rows) { const k = noticeKey(r && r.ref); if (k) set.add(k); }
      held.set(db, { at: nowMs, set });
      failed.delete(db);
      return { set, ok: true };
    } catch (e) {
      if (noTable_(e)) { const set = new Set(); held.set(db, { at: nowMs, set }); return { set, ok: true }; }
      failed.set(db, { at: nowMs });
      // Said once for each failure (the minute of pause asks nothing, so says nothing); no customer data can be in the database's own words about a one-column read.
      console.warn('[notices] the REFs that have a demand notice could not be read: ' + errWords(e)
        + ' -- lists go out without the d mark; the last good set, if it is under ten minutes old, stands in');
      const s = standIn_(db, nowMs);
      return s ? { set: s, ok: true } : { set: null, ok: false };
    }
  };
  // The entry is removed AFTER it was written (a callback runs a tick later even on a promise that is already settled), so a read that fails at once
  // cannot leave a settled promise behind for every later request to join.
  const p = run().finally(() => { if (reading.get(db) === p) reading.delete(db); });
  reading.set(db, p);
  return p;
}

/** The set of REFs that have a notice, as { set, ok }. NEVER rejects. `ok: false` (and `set: null`) means the set could not be had; the caller then sends
    its list with no marks and says so. Start it EARLY and await it late: the read runs beside the caller's own reads.
      - a set under five minutes old is served as it is;
      - a set between five and ten minutes old is served AT ONCE, and the refresh is read behind it (nobody waits for it);
      - no usable set: the read is what is returned (a read already in flight is joined), unless the last one failed less than a minute ago. */
export function noticeRefsAsk(db, nowMs) {
  const h = held.get(db);
  if (h && h.at <= nowMs && (nowMs - h.at) < NOTICE_TTL_MS) return Promise.resolve({ set: h.set, ok: true });
  const usable = standIn_(db, nowMs);
  const f = failed.get(db);
  const paused = !!f && f.at <= nowMs && (nowMs - f.at) < NOTICE_PAUSE_MS;
  let p = reading.get(db);
  if (!p && !paused) p = readSet_(db, nowMs);
  if (usable) return Promise.resolve({ set: usable, ok: true });
  return p || Promise.resolve({ set: null, ok: false });
}

/** Wait for `ask` (from noticeRefsAsk) for at most `ms`, counted from NOW. Past that: the held set if it is under ten minutes old, else { set: null, ok: false, late: true }.
    The read is not cancelled: it goes on and fills the cache for the next request. */
export async function noticeSetWithin(ask, db, nowMs, ms) {
  let timer;
  const late = new Promise(res => { timer = setTimeout(() => res(null), Math.max(0, Number(ms) || 0)); });
  try {
    const got = await Promise.race([ask, late]);
    if (got) return got;
    const s = standIn_(db, nowMs);
    return s ? { set: s, ok: true } : { set: null, ok: false, late: true };
  } finally { clearTimeout(timer); }
}

/** Mark, IN PLACE, every row whose REF has a notice (`dn: 1`). For rows the caller has just built for this one request. Returns how many were marked. */
export function markInPlace(rows, set) {
  if (!set || !Array.isArray(rows)) return 0;
  let n = 0;
  for (const r of rows) if (r && typeof r === 'object' && set.has(noticeKey(r.ref))) { r.dn = 1; n++; }
  return n;
}

/** The same, without touching what was passed: a marked row is a copy, every other row is the very object it was, and a list with nothing to mark is returned as it is.
    For an answer that may be held in a cache other people are served from. */
export function markedCopy(rows, set) {
  if (!set || !set.size || !Array.isArray(rows)) return rows;
  let any = false;
  const out = rows.map(r => {
    if (r && typeof r === 'object' && set.has(noticeKey(r.ref))) { any = true; return { ...r, dn: 1 }; }
    return r;
  });
  return any ? out : rows;
}
