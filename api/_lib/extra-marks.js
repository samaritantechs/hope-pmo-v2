/* THE EXTRA-FOLLOWUP MARK -- a small mark beside the name of a customer who is in Extra followup (handbook Part 179: a circled 18 then; since Part 184 and its addendum 1
   the pages draw it as a small red + inside a circle like the d's, and the row's flag is still called x18).

     "add a 18 in a cycle icon so as to notice extra followeiup customers by just card / So a costomer could have even the two cycles behind of name if both are to be there"
                                                                                                                                          -- the owner, 30 Nov 2026

   WHO IS IN EXTRA FOLLOWUP is decided ONCE, by the Write-off module and the database function db/RUN-ME-096 (extra_followup_refs): a customer on the newest current defaulters deck whose
   chronic date is older than the line (api/_lib/old-line.js: the same day eighteen calendar months ago), or a customer who already has a checklist. This file does not decide it: it asks.
   The mark says only that the customer is in Extra followup; it never says why, and the words it uses are the staff's own ("Ufuatiliaji wa ziada / Extra followup").

   WHY A SET, AND WHY IT IS ASKED THIS WAY. The phone's rows carry no chronic date (the register has no such column), and a read of the deck for each list would be a heavy read on the call app
   (CLAUDE.md section 1). So the REFs of the customers in Extra followup are ONE answer of ONE database function, asked for once for the whole process and kept, exactly as the d's set is kept
   (notice-marks.js), and every list is marked from memory by a lookup in a Set for each row it already holds. The rules, counted:
     - warm: nothing is read; a list is marked from memory;
     - the half hour up (EXTRA_TTL_MS), with a good set under three hours old in hand: the SET IS SERVED AT ONCE and the refresh is read behind it (stale-while-revalidate), so in steady state
       no request ever waits for this read. The set changes only when a new current deck lands (once or twice a day) and when the line moves at midnight, so half an hour is long enough to ask a
       heavier function rarely and short enough that nobody is marked for a day on yesterday's file;
     - BUT A SET IS ONLY TRUSTED FOR THAT HALF HOUR ONCE IT IS SETTLED. A deck is uploaded in slices over a minute or two and the function answers whatever the newest current day holds at that instant, so
       the first read of a new day, a read made by a process that has no earlier one, and a read after the line moved can be a part of the deck. A set is SETTLED when the read that made it agrees with
       the one before it (the same line, the same deck day, the same size); until then it is served for two minutes only (EXTRA_UNSETTLED_TTL_MS) and the next read decides. Handbook Part 179, addendum 3;
     - cold (no set, or none under three hours old): one call of the function, started at the TOP of the request so that it runs while the list's own reads run, and awaited at the END for at
       most a short budget (the phone's 300 ms, the portal's 1.5 s); a request that cannot have it in time goes out without the marks, SAYS so (`xOk: false`) and the call goes on into the cache
       for the next;
     - many requests at once share the one call in flight;
     - a call that FAILS is not asked again for a minute (EXTRA_PAUSE_MS), and the last good set stands in while it is under three hours old (EXTRA_STALE_OK_MS): an older set is only missing
       the customers who became old since, which is the lesser lie;
     - WHERE THE FUNCTION IS NOT INSTALLED (db/RUN-ME-096 is run by hand) the answer is an empty set, said as `missing`, kept for five minutes and then asked again: no 18 is drawn anywhere, the
       lists are exactly as they were, and the Write-off tab says which file to run. Never a failed list, and never a half-marked one (a mark on only some of the customers would read as "the
       others are not in Extra followup").
   Nothing here is ever allowed to fail a list: every path answers, and an answer without marks is the list as it was (a clock that is not a time included: it answers "could not be had" and makes no call).

   `/api/upload` does not call any of it. The module imports four small modules (the line, the day, the error words, the REF's key) and nothing of the Write-off module, whose import graph and
   words the call app must not load: the line it needs lives in old-line.js for that reason. It does nothing at load (three WeakMaps and a few numbers). The sets are kept against the database
   CLIENT (a WeakMap), so a test book is its own world and the HOPE Loan sandbox never shares marks with the real book. */
import { todayKey } from './time.js';
import { cutoffKey } from './old-line.js';
import { errWords } from './supabase.js';
import { noticeKey } from './notice-marks.js';

/** The database function (db/RUN-ME-096), asked for by the argument it declares. */
export const EXTRA_FN = 'extra_followup_refs';
/** The file that installs it, named wherever the screen says the 18 is not on yet. */
export const EXTRA_FILE = 'db/RUN-ME-096-extra-followup-refs.sql';
/** How long a built set is served before it is read again: the set changes with the daily decks, not by the minute. */
export const EXTRA_TTL_MS = 30 * 60 * 1000;
/** A set that is not yet settled (see the header: the read that made it did not agree with the one before it) is read again after this long. */
export const EXTRA_UNSETTLED_TTL_MS = 2 * 60 * 1000;
/** How old a set may be and still stand in while a refresh runs or after a call failed. */
export const EXTRA_STALE_OK_MS = 3 * 60 * 60 * 1000;
/** After a call FAILED, the function is not asked again for this long. */
export const EXTRA_PAUSE_MS = 60 * 1000;
/** Where the function is not installed, it is asked again after this long (so the file, once run, takes effect within minutes). */
export const EXTRA_MISSING_TTL_MS = 5 * 60 * 1000;
/** The longest a PHONE request waits for the set once its own work is done (the call app never slows down). */
export const EXTRA_PHONE_WAIT_MS = 300;
/** The longest a PORTAL request waits for it (a screen the office reads, not a path that never slows). */
export const EXTRA_PORTAL_WAIT_MS = 1500;

const held = new WeakMap();       // db -> { at, cutoff, set, missing, day, settled }   the last good answer, the line it was asked with, whether the function was missing, the deck day it read and whether two reads agreed
const reading = new WeakMap();    // db -> Promise                         the call in flight, shared by every request that comes while it runs
const failed = new WeakMap();     // db -> { at }                          when the last call failed

/** The function is not installed (RUN-ME-096 not run). PostgREST says so as PGRST202 or "could not find the function"; Postgres itself as 42883. A missing TABLE or COLUMN is a different fault.
    The WORDS AND THE CODE are both read: PostgREST relays a Postgres 42883 as "function public.extra_followup_refs(p_cutoff => date) does not exist" with the code beside it, and the spaces
    inside that signature defeat the last words below, so a code that was read only when there was no message called the same fault an ordinary failure (a second read, 30 Nov; Part 179, addendum 4). */
const fnMissing_ = e => {
  // A failure value that String() cannot read (an object with no prototype, a toString that throws) is not "the function is missing" and must not escape from the catch below: it is an ordinary failure.
  try {
    const said = e && typeof e === 'object' ? String(e.message || '') + ' ' + String(e.code || '') : String(e || '');
    return /could not find the function|PGRST202|42883|function [^ ]+ does not exist/i.test(said);
  } catch (_) { return false; }
};

/** The line (the same day eighteen calendar months ago) for a clock, or null when the clock is not a time: todayKey throws a RangeError on NaN, on an infinity and on a value past the Date range, and
    the ask is made SYNCHRONOUSLY at the top of a phone list and of every portal screen that carries the mark, so a throw here would be a failed list. A request always carries Date.now(), so this is
    the same promise as everywhere else in this module and costs a try. (An absent clock is not refused: todayKey defaults it to now, as it always did.) */
function lineOf_(nowMs) {
  try { return cutoffKey(todayKey(nowMs)); } catch (e) { return null; }
}

/** The held set while it is younger than EXTRA_STALE_OK_MS (an older one is not trusted to stand in), else null. */
function standIn_(db, nowMs) {
  const h = held.get(db);
  return h && h.at <= nowMs && (nowMs - h.at) < EXTRA_STALE_OK_MS ? h.set : null;
}

/** One call of the function, shared: starts it, remembers it while it runs, builds the set and keeps it. NEVER rejects. `cutoff` is the line, worked out once by the caller (a day, never null). */
function readSet_(db, nowMs, cutoff) {
  const run = async () => {
    try {
      const { data, error } = await db.rpc(EXTRA_FN, { p_cutoff: cutoff });
      if (error) throw error;
      if (!data || !Array.isArray(data.refs)) throw new Error(EXTRA_FN + ' answered a shape it does not make');
      const set = new Set();
      for (const r of data.refs) { const k = noticeKey(r); if (k) set.add(k); }
      const day = data.day == null ? '' : String(data.day);
      const prev = held.get(db);
      // (a previous entry that said the function was missing carries no deck day, so it never agrees with a read: no clause for it)
      const settled = !!prev && prev.cutoff === cutoff && prev.day === day && prev.set.size === set.size;
      held.set(db, { at: nowMs, cutoff, set, missing: false, day, settled });
      failed.delete(db);
      return { set, ok: true };
    } catch (e) {
      if (fnMissing_(e)) { const set = new Set(); held.set(db, { at: nowMs, cutoff, set, missing: true }); failed.delete(db); return { set, ok: true, missing: true }; }
      failed.set(db, { at: nowMs });
      // Said once for each failure (the minute of pause asks nothing, so says nothing); no customer data can be in the database's own words about a call with one date for an argument.
      console.warn('[extra] the customers in Extra followup could not be read: ' + errWords(e)
        + ' -- lists go out without the Extra followup mark; the last good set, if it is under three hours old, stands in');
      const s = standIn_(db, nowMs);
      return s ? { set: s, ok: true } : { set: null, ok: false };
    }
  };
  // The entry is removed AFTER it was written (a callback runs a tick later even on a promise that is already settled), so a call that fails at once cannot leave a settled promise behind.
  const p = run().finally(() => { if (reading.get(db) === p) reading.delete(db); });
  reading.set(db, p);
  return p;
}

/** The set of REFs in Extra followup, as { set, ok } (and `missing: true` where the function is not installed). NEVER rejects. `ok: false` (and `set: null`) means the set could not be had; the
    caller then sends its list with no marks and says so. Start it EARLY and await it late: the call runs beside the caller's own reads.
      - a SETTLED set built today (by the line's day) and under half an hour old is served as it is, an unsettled one for two minutes;
      - an older one, or one built under yesterday's line, is served AT ONCE while it is under three hours old, and the refresh is read behind it (nobody waits for it);
      - no usable set: the call is what is returned (a call already in flight is joined), unless the last one failed less than a minute ago. */
export function extraRefsAsk(db, nowMs) {
  const cutoff = lineOf_(nowMs);
  if (cutoff === null) return Promise.resolve({ set: null, ok: false });     // a clock that is not a time: the set cannot be had, no call is made, the list goes out as it was
  const h = held.get(db);
  const ttl = h && h.missing ? EXTRA_MISSING_TTL_MS : (h && !h.settled ? EXTRA_UNSETTLED_TTL_MS : EXTRA_TTL_MS);
  if (h && h.cutoff === cutoff && h.at <= nowMs && (nowMs - h.at) < ttl) return Promise.resolve({ set: h.set, ok: true, ...(h.missing ? { missing: true } : {}) });
  const usable = standIn_(db, nowMs);
  const f = failed.get(db);
  const paused = !!f && f.at <= nowMs && (nowMs - f.at) < EXTRA_PAUSE_MS;
  let p = reading.get(db);
  if (!p && !paused) p = readSet_(db, nowMs, cutoff);
  if (usable) return Promise.resolve({ set: usable, ok: true, ...(h && h.missing ? { missing: true } : {}) });
  return p || Promise.resolve({ set: null, ok: false });
}

/** Wait for `ask` (from extraRefsAsk) for at most `ms`, counted from NOW. Past that: the held set if it is under three hours old, else { set: null, ok: false, late: true }.
    The call is not cancelled: it goes on and fills the cache for the next request. */
export async function extraSetWithin(ask, db, nowMs, ms) {
  let timer;
  const late = new Promise(res => { timer = setTimeout(() => res(null), Math.max(0, Number(ms) || 0)); });
  try {
    const got = await Promise.race([ask, late]);
    if (got) return got;
    const s = standIn_(db, nowMs);
    return s ? { set: s, ok: true } : { set: null, ok: false, late: true };
  } finally { clearTimeout(timer); }
}

/** Mark, IN PLACE, every row whose REF is in Extra followup (`x18: 1`). For rows the caller has just built for this one request. Returns how many were marked. */
export function markExtraInPlace(rows, set) {
  if (!set || !Array.isArray(rows)) return 0;
  let n = 0;
  for (const r of rows) if (r && typeof r === 'object' && set.has(noticeKey(r.ref))) { r.x18 = 1; n++; }
  return n;
}

/** The same, without touching what was passed: a marked row is a copy, every other row is the very object it was, and a list with nothing to mark is returned as it is.
    For an answer that may be held in a cache other people are served from. */
export function extraMarkedCopy(rows, set) {
  if (!set || !set.size || !Array.isArray(rows)) return rows;
  let any = false;
  const out = rows.map(r => {
    if (r && typeof r === 'object' && set.has(noticeKey(r.ref))) { any = true; return { ...r, x18: 1 }; }
    return r;
  });
  return any ? out : rows;
}
