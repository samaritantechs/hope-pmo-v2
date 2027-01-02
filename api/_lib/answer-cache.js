/** THE SAME QUESTION, ASKED ONCE.

    Two answers in this system cost more than everything else put together: the dashboard and
    the officer boards. Both are pure sums over a whole week of snapshots, both are the first
    thing anybody opens, and the figures behind them only move when somebody uploads a report --
    a few times a day. The Presentation deck asks for BOTH before it can draw a single slide,
    which is why it was the slowest screen in the system.

    So an answer is kept for a minute, per set of teams. The first person through pays for it;
    everyone else on the same teams, and the same person moving away and back, gets it at once.

    ONE MINUTE IS THE PROMISE, and it is deliberately short: an upload made on another server
    cannot reach in here to clear this, so a minute is the longest anybody waits to see their
    own upload reflected. Long enough to be worth having, short enough that nobody is left
    wondering whether the file went in.

    Held in the running process, which the platform reuses between requests and may discard at
    any moment. An empty cache just means doing the work -- which is what used to happen every
    single time. */

import { upperTeams } from './snapshots.js';
import { todayKey } from './time.js';

export const ANSWER_TTL_MS = 60000;

/* AN ANSWER WHOSE INPUTS ONLY MOVE BY UPLOAD IS KEPT UNTIL THE NEXT UPLOAD -- 2 Jan 2027 (handbook Part 375).
   The two heaviest readings the database does (recovery standing, and the Expected Defaulters recovery totals) were asked again
   every one or two minutes for the same teams, although the decks they are worked out from change only when a file is uploaded.
   api/upload.js stamps DATA_VERSION on the last slice of every upload, so a kept answer is good while that stamp is unchanged
   (the register, the write-offs and other corrections laid over it are applied after it, fresh, as before) and for at most
   STAMP_KEEP_MS, which covers what does not stamp (SQL run by hand, a history delete on another server). */
export const STAMP_KEEP_MS = 5 * 60 * 1000;
export const STAMP_READ_MS = 15000;
const PENDING_JOIN_MS = 60000;   // a kept reading still in flight this long has run past any request's life: nobody joins it (a paused host leaves such)
const stamps = new WeakMap();

/** The upload stamp (DATA_VERSION), read at most once in STAMP_READ_MS for each server process (one row by its key, and one read
    for askers that arrive together). null when it cannot be read, and the caller then keeps the one-minute rule. A caller that is
    reading settings anyway hands its own read to the kept readings instead (`stampOf`), so the question costs it nothing. */
export async function uploadStamp(db, nowMs) {   // nowMs: the real clock unless a test says otherwise
  const at = nowMs || Date.now();
  const hit = stamps.get(db);
  if (hit && at >= hit.at && at - hit.at < STAMP_READ_MS) return hit.v;
  const entry = { at, v: null };
  const forget = () => { if (stamps.get(db) === entry) stamps.delete(db); return null; };
  entry.v = (async () => {
    try {
      const { data, error } = await db.from('settings').select('value').eq('key', 'DATA_VERSION').maybeSingle();
      return error ? forget() : String((data && data.value) || '');
    } catch (e) { return forget(); }
  })();
  stamps.set(db, entry);
  return entry.v;
}

/* Kept against the DATABASE CLIENT, not in a single shared map. In production there is one
   long-lived client, so this behaves exactly as one map would. In a test there is a fresh fake
   per case -- and a shared map would have handed one test's figures to the next, which is a
   test suite that passes while the system is wrong. Weak, so a discarded client takes its
   cache with it. */
const caches = new WeakMap();

function bucketFor(db) {
  let m = caches.get(db);
  if (!m) { m = new Map(); caches.set(db, m); }
  return m;
}

/** The teams a person may see, plus the date -- everything that changes the answer. Somebody
    who sees everything gets 'ALL'; two officers on the same one team share a single answer.
    The date is in the key so an answer cannot survive midnight. */
export function scopeKey(user, nowMs) {
  const teams = (user && user.teams) ? upperTeams(user.teams).slice().sort().join(',') : 'ALL';
  return teams + '|' + todayKey(nowMs);
}

/* AND A WRITE THAT CHANGES THE ANSWER DROPS IT AT ONCE.
   =====================================================================================
   A minute is the right promise for an UPLOAD -- it lands on another server and cannot reach
   in here anyway, so a minute is the floor. It is the wrong promise for a person who has just
   typed something into THIS server and pressed Save: an admin who sets the commission payout
   note and is told "saved", then reads the same screen and sees the old note, has no way to
   tell a working system from a broken one. The same rule `settings` and `teams` already follow
   (noteSettingsWritten, noteTeamsWritten): remembered for the crowd, dropped for the author.

   The whole bucket goes, not one key. These answers overlap -- the commission board reads the
   rates, the weekly report stamps the records the history tab reads -- and working out exactly
   which of them a given write touches is the kind of bookkeeping that is right on the day it
   is written and wrong six months later. Throwing the lot away costs one recomputation on one
   request and cannot be subtly wrong. */
export function noteAnswersChanged(db) {
  if (!db) return;
  caches.delete(db);
  stamps.delete(db);
  /* THINGS THAT ARE KEPT BESIDE THE ANSWERS and go stale with them (the write-off cells, which have a deck day of their own the
     upload has just changed) register to be dropped here, so a write that drops the answers drops those too. In memory only: no read, no
     write, nothing for an upload to wait for. A hook that throws never stops the others, and never the write that called this. */
  for (const fn of dropHooks) { try { fn(db); } catch (_) { /* a memory drop that failed is a memory that stays; it expires on its own */ } }
}
const dropHooks = new Set();
/** Register `fn(db)` to be called by every noteAnswersChanged(db). Idempotent: the same function is registered once. */
export function onAnswersChanged(fn) { if (typeof fn === 'function') dropHooks.add(fn); }

/** Run `compute` unless the same question was already answered within the last minute.
    `name` separates one kind of answer from another in the shared map.
    `keep` (for an answer whose inputs only move by upload): { stamp, keepFor(value) -> ms, alone } -- a kept answer is handed out only
    while the stamp it was worked out under is still the stamp, and for as long as keepFor said; a null stamp is the one-minute rule.
    `alone` is for work done behind a response (the month strip's refresh, answerSlot below): it uses what is here, but never leaves a
    computation for others to wait on -- a paused host can leave one half made -- and hands over only its finished answer. */
export async function cachedAnswer(db, name, user, nowMs, compute, keep) {
  const bucket = bucketFor(db);
  const key = name + '::' + scopeKey(user, nowMs);
  const stamp = keep && keep.stamp != null ? keep.stamp : undefined;
  const hit = bucket.get(key);
  const same = !!hit && hit.stamp === stamp;
  // hit.at <= nowMs guards a clock that jumps backwards, which would otherwise make a stale
  // answer look brand new for as long as the clock stayed behind.
  if (same && hit.value !== undefined && hit.at <= nowMs && (nowMs - hit.at) < (hit.ms === undefined ? ANSWER_TTL_MS : hit.ms)) return hit.value;
  /* THE QUESTION IN FLIGHT IS SHARED TOO.

       "Seva haijibu ndani ya sekunde 45" -- and then again, and again, as people pressed the
       tab.

     Only a FINISHED answer was remembered, so on a slow morning every retry of the dashboard
     started a second full computation beside the first -- a dozen reads each -- against a
     database that was already the reason for the retry. The pile-up is the storm. Now the
     pending computation itself is handed to everyone who asks the same question while it
     runs: one computation per scope, however many people press the tab. A computation that
     fails is forgotten at once, so the next press asks afresh. */
  if (same && hit.pending && (!keep || nowMs - hit.at < PENDING_JOIN_MS)) return hit.pending;
  const done = value => {                     // how long this one is kept: what keepFor says, and never past the minute without a stamp
    let ms = keep && keep.keepFor ? keep.keepFor(value) : undefined;
    if (stamp === undefined && ms !== undefined) ms = Math.min(ms, ANSWER_TTL_MS);
    return { at: nowMs, value, stamp, ms };
  };
  if (keep && keep.alone) {
    return compute().then(value => {
      const cur = bucket.get(key);
      if (!cur || (cur.value !== undefined && cur.at < nowMs)) bucket.set(key, done(value));   // never over a computation in flight or a newer answer
      return value;
    });
  }
  const entry = { at: nowMs, stamp };
  const pending = compute().then(value => {
    // a newer upload's computation under this name is never written over by this one
    if (stamp !== undefined && bucket.get(key) !== entry) return value;
    bucket.set(key, done(value));
    return value;
  }, e => {
    if (bucket.get(key) && bucket.get(key).pending === pending) bucket.delete(key);
    throw e;
  });
  entry.pending = pending;
  bucket.set(key, entry);
  return pending;
}

/* WHAT IS ALREADY IN HAND FOR A QUESTION, AND A FINISHED ANSWER HANDED OVER -- for a caller that must never START a computation under this name.

   The phone strip's refresh (monthStrip, portal-core.js) runs BEHIND its response: the phone has been answered from an older reading and the new one is
   made afterwards, with nobody waiting. A host may pause a process between requests, and a computation started there can be left half made. cachedAnswer
   hands a computation in flight to everyone who asks the same question and never gives it up, so a refresh started that way under the dashboards' own name
   would be what the next dashboard is made to wait for (handbook Part 190, addendum 1). So the strip asks only what is ALREADY here: the answer a
   dashboard finished within the minute, or the computation a dashboard's own request is making right now (somebody is waiting on that one). Otherwise it
   works the answer out by itself, outside this cache, and hands the FINISHED answer over with share().

   The bucket is taken when the slot is made, as cachedAnswer takes it when a computation starts: an answer finished after a write dropped the answers goes
   into the dropped bucket, where nobody reads it, never into the new one. */
export function answerSlot(db, name, user, nowMs) {
  const bucket = bucketFor(db);
  const key = name + '::' + scopeKey(user, nowMs);
  return {
    /** The finished answer (under a minute old), else the computation in flight if it began less than `pendingMaxMs` ago, else undefined. Starts nothing. */
    inHand(pendingMaxMs) {
      const hit = bucket.get(key);
      if (!hit || !(hit.at <= nowMs)) return undefined;
      if (hit.value !== undefined) return (nowMs - hit.at) < ANSWER_TTL_MS ? hit.value : undefined;
      return hit.pending && (nowMs - hit.at) < pendingMaxMs ? hit.pending : undefined;
    },
    /** Keep a finished answer for everyone who asks this question within the minute. Never over a computation in flight or a newer answer. */
    share(value) {
      if (value === undefined) return;
      const hit = bucket.get(key);
      if (hit && (hit.pending || hit.at >= nowMs)) return;
      bucket.set(key, { at: nowMs, value });
    },
  };
}
