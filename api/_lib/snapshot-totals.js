/** TEAM-DAY TOTALS -- the sums, worked out by the database instead of in this process.
 *
 *  THE PROBLEM THIS SOLVES. The Dashboard, the Weekly report and the Presentation are pure
 *  arithmetic: money and headcounts grouped by team and by day. Not one customer's name, phone
 *  or balance appears on any of them. Yet each of those screens fetched EVERY SNAPSHOT ROW of
 *  the week -- about 161,000 on this book -- parsed them all into JavaScript objects, held them
 *  in memory at once, added them up and threw them away. That is the HTTP 504s, and it is what
 *  was eating three-quarters of the hosting plan's memory allowance. At 100% the project is
 *  paused.
 *
 *  The database is 150 MB, indexed and analysed. It can add up a column without sending it
 *  anywhere. `db/migrations/2026-08-05-snapshot-totals.sql` gives it two functions that return
 *  ONE ROW PER (day, type, weekday, team, upload batch) with the figures already summed --
 *  roughly two hundred rows for a week instead of a hundred and sixty thousand.
 *
 *  THE SHAPE, which every caller in this system now reads instead of raw rows:
 *
 *    expected   { snapshot_date, snapshot_type, team, upload_batch, created_at,
 *                 customers, expected_amt, collected_amt, uncollected_amt, paid_n, over_n }
 *    defaulter  { snapshot_date, snapshot_type, weekday, team, upload_batch, created_at,
 *                 customers, arrears_amt }
 *
 *  WHY upload_batch AND created_at ARE STILL ON EVERY ROW. Resolving which upload wins -- the
 *  latest date, then the latest batch within it -- is the rule that stops a corrected re-upload
 *  being counted twice, and four screens apply it at four subtly different groupings. It stays
 *  in JavaScript, in ONE place (snapshots.js), and it now runs over these summed rows exactly
 *  as it used to run over the raw ones: same function, same comparison, a thousand times fewer
 *  rows to compare. A second copy of that rule inside SQL could drift, and a drift there
 *  silently doubles a figure.
 *
 *  AND IT FALLS BACK. The migration is run by hand in the Supabase SQL editor, so between a
 *  deploy and that happening the functions do not exist. When they are missing, the rows are
 *  read and folded here instead -- the same shape out, produced the old expensive way. Nothing
 *  breaks by the migration being late; it is only slow, exactly as it always was.
 *
 *  test/snapshot-totals.test.mjs computes every screen BOTH ways over the same book and fails
 *  if any figure differs by so much as a shilling.
 */

import { runQuery, fetchAll , rpcAll } from './supabase.js';
import { latestSnapshot, latestSnapshotDate, snapshotsInRange, upperTeams, pickLatestBatch, teamMatchList } from './snapshots.js';
import { todayKey, addDaysKey } from './time.js';
import { collectedOf, num } from './recovery.js';
import { withAdjDef_ } from './adjustments.js';
import { noteReadFailed, tableNotThere } from './read-failures.js';
import { cachedAnswer, uploadStamp, STAMP_KEEP_MS, ANSWER_TTL_MS } from './answer-cache.js';

export const EXPECTED_TOTALS_FN = 'expected_snapshot_totals';
export const DEFAULTER_TOTALS_FN = 'defaulter_snapshot_totals';

/* THE COLUMNS THE FALLBACK READS -- exactly what the fold below looks at, and nothing else.
   These are not the shared snapshot column lists and must not be pointed at them: those serve
   the phone's customer lists too, which need names and numbers. Anything the fold starts
   reading has to be added here, and the tests' fake database returns only what is asked for,
   so an omission fails a test rather than quietly reporting zero. */
const EXP_FOLD_COLS = 'team, payment_expected, arrears, todays_status, snapshot_date, snapshot_type';
const DEF_FOLD_COLS = 'team, arrears, snapshot_date, snapshot_type, weekday';

/* "COUNT 1" -- THE SHEET'S OWN N.C COLUMN, AT 1. The early-collection and PMO collection slides
   carry, per officer, how many customers on their teams' lists are at N.C 1 and still owing --
   "sum of nc 1 of underpaid and unpaid per pmo" (nc1_owing_n): UNDERPAID or UNPAID, those two
   statuses and no other.

   IT IS NOT THE FIRST NUMBER OF DUE SUMMARY. The first cut read it there -- "1-12" -- and the
   slide said 14 on a sheet whose N.C column had 171 at 1: those 171 read 4-5, 11-12, 7-8
   under DUE SUMMARY. N.C is imported as its own column (api/_lib/importers.js, db/RUN-ME-039a).
   An upload made before that column existed has no N.C on any row, and its Count 1 is NULL --
   unknown, said on the slide -- never nought. The SQL in db/RUN-ME-039a counts the identical
   rule, and test/snapshot-totals-rpc.mjs transcribes it, so the three cannot disagree. */
const EXP_FOLD_NC = 'nc';

/* THE FOLD'S READ, WITH N.C WHEN THE TABLE HAS IT. `nc` arrived with db/RUN-ME-039a, and
   migrations here are run by hand: PostgREST refuses the WHOLE read for one unknown column, so
   a fallback that simply asked for it would stop answering on a database where the SQL was not
   pasted yet -- the slow path breaking on the very deployment that needs it. So the column is
   asked for, and when the table refuses it the read is made again without it and the refusal
   remembered for a few minutes per database (MISSING_TTL_MS), the same way the cache read
   remembers its optional columns. Count 1 then reads null, which the slide says. */
const foldNcMissing = new WeakMap();                        // db -> when `nc` was refused
async function expFoldRead(db, read) {
  const at = foldNcMissing.get(db);
  if (at && (Date.now() - at) < MISSING_TTL_MS) return read(EXP_FOLD_COLS);
  try { return await read(EXP_FOLD_COLS + ', ' + EXP_FOLD_NC); }
  catch (e) {
    if (!colRefused_(e, EXP_FOLD_NC)) throw e;
    foldNcMissing.set(db, Date.now());
    return read(EXP_FOLD_COLS);
  }
}
/** Did PostgREST refuse this read for the column named? Either wording it uses. */
function colRefused_(e, col) {
  const msg = String((e && e.message) || e || '');
  return new RegExp('column\\s+\\S*\\b' + col + '\\b.*does not exist', 'i').test(msg)
    || new RegExp("Could not find the '" + col + "' column", 'i').test(msg);
}

/* ---------------------------------------------------------------- the fold (fallback path) */

/** One grouping key from several nullable parts. A character no team name can contain marks
    NULL, and another separates the parts -- so a team named "null", a team named nothing and a
    team genuinely absent stay three separate groups, and no pair of parts can run together into
    the same key. Postgres's GROUP BY treats NULL as one group; this matches it. */
const NUL = '\u0000', SEP = '\u0001';
function groupKey(parts) {
  return parts.map(p => (p == null ? NUL : String(p))).join(SEP);
}

/** Raw repayment_snapshots rows -> the expected totals shape. The arithmetic is collectedOf()
    and the same per-row clamp the Uncollected KPI has always used, so the fallback cannot
    disagree with the definition it is a fallback for -- it calls it. */
export function foldExpected(rows) {
  const out = new Map();
  for (const r of (rows || [])) {
    const k = groupKey([r.snapshot_date, r.snapshot_type, r.team, r.upload_batch]);
    let b = out.get(k);
    if (!b) {
      b = { snapshot_date: r.snapshot_date == null ? null : r.snapshot_date,
        snapshot_type: r.snapshot_type == null ? null : r.snapshot_type,
        team: r.team == null ? null : r.team,
        upload_batch: r.upload_batch == null ? null : r.upload_batch,
        created_at: null,
        customers: 0, expected_amt: 0, collected_amt: 0, uncollected_amt: 0, paid_n: 0, over_n: 0,
        nc1_owing_n: null };
      out.set(k, b);
    }
    const e = num(r.payment_expected), c = collectedOf(r);
    b.customers += 1;
    b.expected_amt += e;
    b.collected_amt += c;
    b.uncollected_amt += Math.max(0, e - c);
    const st = String(r.todays_status == null ? '' : r.todays_status).trim().toUpperCase();
    if (st === 'PAID') b.paid_n += 1;
    else if (st === 'OVERPAID') b.over_n += 1;
    /* COUNT 1: N.C = 1 and still owing (UNDERPAID or UNPAID). Null until a row of the group
       carries N.C at all -- the SQL's bool_or(nc is not null) -- so an upload from before the
       column reads "unknown", not "nobody". */
    if (r.nc != null) {
      b.nc1_owing_n = (b.nc1_owing_n || 0)
        + ((Number(r.nc) === 1 && (st === 'UNDERPAID' || st === 'UNPAID')) ? 1 : 0);
    }
    // The newest moment inside the group -- what pickLatestBatch compares to decide which
    // upload won. max(created_at) is what the SQL returns for the same group.
    if (String(r.created_at || '') > String(b.created_at || '')) b.created_at = r.created_at;
  }
  return [...out.values()];
}

/** Raw defaulter_snapshots rows -> the defaulter totals shape. */
export function foldDefaulter(rows) {
  const out = new Map();
  for (const r of (rows || [])) {
    const k = groupKey([r.snapshot_date, r.snapshot_type, r.weekday, r.team, r.upload_batch]);
    let b = out.get(k);
    if (!b) {
      b = { snapshot_date: r.snapshot_date == null ? null : r.snapshot_date,
        snapshot_type: r.snapshot_type == null ? null : r.snapshot_type,
        weekday: r.weekday == null ? null : r.weekday,
        team: r.team == null ? null : r.team,
        upload_batch: r.upload_batch == null ? null : r.upload_batch,
        created_at: null, customers: 0, arrears_amt: 0 };
      out.set(k, b);
    }
    b.customers += 1;
    b.arrears_amt += num(r.arrears);
    if (String(r.created_at || '') > String(b.created_at || '')) b.created_at = r.created_at;
  }
  return [...out.values()];
}

/* ------------------------------------------------------------------- calling the functions */

/* IS THE MIGRATION RUN YET? Asking the database and being told "no such function" costs a
   round trip, and the Presentation makes four of these reads -- so on a deployment where the
   SQL has not been pasted in yet, that is four wasted journeys on every single request.
   Remembered per database client, and only for a few minutes, so that running the migration is
   picked up by itself rather than needing a re-deploy. Weak, so a discarded client takes its
   note with it. */
const missingFns = new WeakMap();
const MISSING_TTL_MS = 5 * 60 * 1000;

function noteMissing(db, fn) {
  let m = missingFns.get(db);
  if (!m) { m = new Map(); missingFns.set(db, m); }
  m.set(fn, Date.now());
}
function knownMissing(db, fn) {
  const m = missingFns.get(db);
  const at = m && m.get(fn);
  return !!at && (Date.now() - at) < MISSING_TTL_MS;
}

/* =====================================================================================
   ADDED UP ONCE, WHEN THE DECK IS UPLOADED.
   =====================================================================================
     "The cure is to add them up ONCE -- when the deck is uploaded -- (THEN DO IT)"

   THE MEASUREMENT THAT SETTLED IT, from the live instance:

     select sum(i) from generate_series(1,3000000) i;      ->  10,535 ms

   That touches no table, no index, no lock and no disk. It is pure arithmetic, and a healthy
   small instance does it in well under a second. So the diagnosis card showing the 84-row
   `teams` table and the EMPTY `abnormal_payments` table both past four seconds is not a missing
   index and not a badly written query -- the CPU is throttled, and the ONLY lever left is asking
   the database to do less.

   The plan for one week of defaulter totals: 109,603 rows read from memory, 878 rows out, half
   a second finding them and 2.8 seconds ADDING them. That addition is identical every time and
   is done again on every dashboard load, every weekly report, every presentation, every phone's
   performance strip. It is the same answer, recomputed, for ever.

   So `deck_totals` holds it: one row per team per day per batch, written when the deck lands.
   878 rows read out of a small table instead of 109,603 aggregated.

   THE FOUR THINGS THAT MAKE THIS SAFE TO PUT IN FRONT OF EVERY FIGURE IN THE SYSTEM:

     1. IT IS NOT A SECOND IMPLEMENTATION. The build calls expected_snapshot_totals and
        defaulter_snapshot_totals -- the very functions this file calls -- so a cached total and
        a live total cannot disagree about the arithmetic. There is still one definition.
     2. "BUILT" IS RECORDED SEPARATELY, in deck_totals_days. A day that is not in there is read
        live, automatically. That is what stops "built and genuinely empty" being confused with
        "not built yet", which would report a real day as zero.
     3. ALL OR NOTHING, PER RANGE. The cache answers only when EVERY day of the asked-for range
        is built. A partly built range falls through to the live path whole, so a week can never
        come back with three days' figures in it and no sign that four are missing.
     4. AN UPLOAD UNMARKS THE DAY BEFORE IT REBUILDS IT. A corrected re-upload therefore makes
        its day read live from that moment, whatever happens to the rebuild afterwards -- so the
        worst case of a rebuild that does not run is a slow day, never a stale figure.

   And if the tables are not there at all, every read here returns null and the system behaves
   EXACTLY as it did before. `drop table deck_totals, deck_totals_days` is the whole undo.
   See db/RUN-ME-022-deck-totals.sql. */
export const DECK_TOTALS_TABLE = 'deck_totals';
export const DECK_TOTALS_DAYS = 'deck_totals_days';
export const DECK_BUILD_FN = 'build_deck_totals';
export const DECK_RECENT_FN = 'build_deck_totals_recent';

const DECK_KIND = { [EXPECTED_TOTALS_FN]: 'expected', [DEFAULTER_TOTALS_FN]: 'defaulter' };

/* EXACTLY THE COLUMNS THE FUNCTIONS RETURN, and not the ones they do not. `kind` is how the two
   sets of rows share a table; it is never sent to a caller, because a caller that started
   reading it would be reading something the live path does not have. */
const DECK_COLS = {
  expected: 'snapshot_date, snapshot_type, team, upload_batch, created_at, '
    + 'customers, expected_amt, collected_amt, uncollected_amt, paid_n, over_n',
  defaulter: 'snapshot_date, snapshot_type, weekday, team, upload_batch, created_at, '
    + 'customers, arrears_amt',
};
/* COLUMNS A MIGRATION ADDED LATER, read when the table has them and left out when it has not.
   `nc1_owing_n` arrived with db/RUN-ME-039b. PostgREST refuses the WHOLE read for one unknown
   column, and a refused cache read sends every screen to the live aggregate -- the slow path
   this cache exists to avoid -- for as long as the SQL is not run. So a read that is refused
   for one of these is asked again without it, and the omission is remembered for a few
   minutes per database rather than paid for on every read. The figure built on it (Count 1
   on the early slide) then reads null, which the slide says, instead of the screens reading
   slow. */
const DECK_OPTIONAL_COLS = { expected: ['nc1_owing_n'], defaulter: [] };
const deckColsMissing = new WeakMap();                       // db -> { at, cols: Set }
function deckColsFor(db, kind) {
  const hit = deckColsMissing.get(db);
  const gone = hit && (Date.now() - hit.at) < MISSING_TTL_MS ? hit.cols : null;
  const extra = DECK_OPTIONAL_COLS[kind].filter(c => !(gone && gone.has(c)));
  return DECK_COLS[kind] + extra.map(c => ', ' + c).join('');
}
/** The column PostgREST named in a "does not exist" refusal, if it is one of the optional ones. */
function optionalColRefused(e, kind) {
  const msg = String((e && e.message) || e || '');
  return DECK_OPTIONAL_COLS[kind].find(c => new RegExp('column\\s+\\S*\\b' + c + '\\b.*does not exist', 'i').test(msg)) || null;
}

/* WHICH DAYS ARE BUILT -- ASKED ONCE A MINUTE FOR THE WHOLE PROCESS, NOT ONCE PER READ.
   A dashboard asks several totals questions at once and the phone's strip asks four, so a probe
   per question would put a round trip in front of every one of them and hand back most of what
   this is here to save. One small read of both kinds' built days covers all of them, and the
   IN-FLIGHT PROMISE is what is remembered, so questions asked together share one journey rather
   than each starting their own.

   THE MINUTE IS THE SAME FRESHNESS PROMISE THE ANSWER CACHE ALREADY MAKES. It can only ever
   make a day look built for up to a minute after an upload unmarked it -- and the upload has
   already replaced that day's rows by then in the ordinary case. */
const builtDaysCache = new WeakMap();
const BUILT_DAYS_TTL_MS = 60000;
/* Thirteen months, the same window the summary lookup uses: enough for any report this system
   draws, bounded so the read cannot grow with the age of the book. */
const BUILT_LOOKBACK_DAYS = 400;
/* A range longer than this is not worth walking day by day to check, and nothing in the system
   asks for one. Beyond it the live path answers, as it always did. */
const BUILT_MAX_SPAN = 400;

function builtDays(db, nowMs = Date.now()) {
  const hit = builtDaysCache.get(db);
  if (hit && hit.at <= nowMs && (nowMs - hit.at) < BUILT_DAYS_TTL_MS) return hit.p;
  const p = (async () => {
    try {
      const earliest = addDaysKey(todayKey(nowMs), -BUILT_LOOKBACK_DAYS);
      const rows = await fetchAll(() => db.from(DECK_TOTALS_DAYS)
        .select('kind, snapshot_date').gte('snapshot_date', earliest));
      const out = { expected: new Set(), defaulter: new Set() };
      for (const r of (rows || [])) {
        const s = out[String(r.kind)];
        if (s) s.add(String(r.snapshot_date).slice(0, 10));
      }
      return out;
    } catch (e) {
      return null;                              // tables not created yet -- read everything live
    }
  })();
  builtDaysCache.set(db, { at: nowMs, p });
  p.catch(() => builtDaysCache.delete(db));
  return p;
}

/** Called after a build or an unmark, so this process does not spend the rest of the minute
    believing something it has just changed. */
export function noteDeckTotalsChanged(db) { builtDaysCache.delete(db); }

/** THE DAYS A DEFAULTERS DECK HAS BEEN UPLOADED AND BUILT FOR -- the system's own calendar of
    uploaded days (deck_totals_days), the very read the dashboard already makes, kept a minute per
    process. A Set of 'YYYY-MM-DD', or null when the table is not there (RUN-ME-022 not run). The
    Legal tab asks it to tell a customer who has CLEARED since their last notice from one who has
    stood on every deck since: a day with no deck is not a day they could have cleared on. */
export async function defaulterDeckDays(db, nowMs = Date.now()) {
  const b = await builtDays(db, nowMs);
  return b ? b.defaulter : null;
}

/** Which kind of totals a snapshot table's uploads feed, or null for a table that feeds none. */
export function deckKindOfTable(table) {
  if (table === 'repayment_snapshots') return 'expected';
  if (table === 'defaulter_snapshots') return 'defaulter';
  return null;
}

/* THE TWO HALVES OF WHAT AN UPLOAD OWES THE CACHE, AND WHY THEY ARE SEPARATE.

     unmark   one delete by primary key. Costs nothing, is done first, and ALWAYS.
     build    the aggregate for that one day. Costs a second or two, is done last, and only if
              the upload has time left for it.

   Separating them is the whole safety argument. Once the day is unmarked, every screen reads it
   live -- so the figures are right from that instant, whether or not the rebuild happens, gets
   abandoned on the clock, or fails outright. The rebuild is then a pure optimisation: it makes
   that day fast again, and the worst case of it not running is a slow day, never a wrong one.

   Doing them the other way round -- rebuild, and unmark only if it fails -- would leave a
   window where a corrected upload's day was still marked built with the OLD deck's totals in
   it, and a stale figure that looks authoritative is the failure this system can least afford.

   Neither ever throws. An upload that WORKED must not be reported as failed because a cache
   did not keep up; the day simply reads live, exactly as it did before this existed. */
export async function unmarkDeckTotals(db, kind, date) {
  if (!kind || !date) return false;
  try {
    const { error } = await db.from(DECK_TOTALS_DAYS).delete()
      .eq('kind', kind).eq('snapshot_date', String(date).slice(0, 10));
    noteDeckTotalsChanged(db);
    return !error;
  } catch (e) {
    return false;                               // tables not created yet
  }
}

/* THE WINDOW HAS TO KEEP MOVING, OR ALL OF THIS QUIETLY UNDOES ITSELF.

   The backfill builds fourteen days ahead so the dashboard's Monday-to-Sunday week is complete
   -- every day of a range must be built or the cache refuses it. But "fourteen days ahead" is
   measured from the day the backfill RAN. Two weeks later the far end of that window is in the
   past, the week contains unbuilt days again, and every screen falls back to the live aggregate
   with nothing anywhere to say so. The work would come undone on its own, silently, and the
   first sign would be somebody saying the dashboard is slow again a fortnight from now.

   So the upload tops the window up. It is the right place: a deck lands most days, this runs
   last, on the same clock as the rest of the housekeeping, and the days it builds are in the
   FUTURE -- no decks, empty index range, a few milliseconds each. A bounded call, so a slow
   morning spends nothing on it and the next upload carries on where this one stopped.

   Returns quietly on a database that has not built the tables, like everything else here. */
export async function topUpDeckTotals(db, budgetMs = 3000) {
  if (!db || typeof db.rpc !== 'function') return false;
  try {
    const { error } = await db.rpc(DECK_RECENT_FN, { p_budget_ms: Math.max(500, budgetMs) });
    noteDeckTotalsChanged(db);
    return !error;
  } catch (e) {
    return false;
  }
}

export async function buildDeckTotals(db, kind, date) {
  if (!kind || !date || !db || typeof db.rpc !== 'function') return false;
  const d = String(date).slice(0, 10);
  try {
    const { error } = await db.rpc(DECK_BUILD_FN, { p_kind: kind, p_from: d, p_to: d });
    noteDeckTotalsChanged(db);
    return !error;
  } catch (e) {
    return false;                               // function not created yet
  }
}

/** The cached answer to one totals question, or null for "ask the database". Null is not a
    failure -- it is the ordinary answer on a database without the tables, on a range that is
    not fully built, and on any error at all. */
/* HOW MANY SEPARATE GAPS ARE WORTH FILLING ONE BY ONE. Beyond this the cache is not really
   helping and one whole-range call is cheaper than several. In practice there is exactly one
   gap -- today, until the upload builds it. */
const DECK_MAX_GAPS = 3;

/* WHAT ONE MISSING DAY USED TO COST, AND WHY THAT WAS WRONG.
   =====================================================================================
   The rule was all-or-nothing: every day of the range built, or the whole range answered live.
   It was written for safety -- a range returned SHORT is a figure that is quietly too small,
   which is worse than a slow one -- and the safety is right. The all-or-nothing part was not.

   ON 5 SEPTEMBER IT TOOK THE SYSTEM DOWN. One day was missing from the cache: that morning's
   DEFAULTER deck, three hundred and sixteen rows. Every other day of the hundred and thirty-six
   was built. But every screen asks for a range that INCLUDES TODAY -- this week, this month --
   so every one of them failed the test and fell through to the live aggregate over 1.4 million
   rows. Thirty-one of those were running side by side when we looked; nothing was blocked and
   nothing was stuck, the database was simply doing the same enormous sum thirty-one times.
   Uploading and the call app were queueing behind it, which is rule 1 broken by a cache that
   was working perfectly for a hundred and thirty-five days out of a hundred and thirty-six.

   SO THE RANGE IS SPLIT. The built days come from the cache and the GAPS -- usually just today
   -- are asked of the live function on their own. A missing day now costs one small aggregate
   over one day instead of one enormous aggregate over four months. Nothing is ever returned
   short: a gap that cannot be filled sends the whole question back to the live path exactly as
   it always did.

   Returns null when the cache cannot help at all, or { rows, missing } where `missing` is the
   list of [from, to] stretches the caller still has to ask for. */
async function deckTotalsRead(db, fn, args) {
  const kind = DECK_KIND[fn];
  if (!kind) return null;
  const from = String((args && args.p_from) || '').slice(0, 10);
  const to = String((args && args.p_to) || '').slice(0, 10);
  if (!from || !to || to < from) return null;

  const built = await builtDays(db);
  if (!built) return null;
  const days = built[kind];
  if (!days || !days.size) return null;

  /* Walk the range once, collecting the unbuilt days into contiguous stretches. A span longer
     than the window is not worth checking day by day and nothing in the system asks for one. */
  const missing = [];
  let n = 0, open = null, anyBuilt = false;
  for (let d = from; d <= to; d = addDaysKey(d, 1)) {
    if (++n > BUILT_MAX_SPAN) return null;
    if (days.has(d)) {
      anyBuilt = true;
      if (open) { missing.push([open, prevDay_(d)]); open = null; }
    } else if (!open) {
      open = d;
    }
  }
  if (open) missing.push([open, to]);
  // Nothing built in this range at all, or too fragmented to be worth stitching: live, as before.
  if (!anyBuilt || missing.length > DECK_MAX_GAPS) return null;

  try {
    const read = cols => fetchAll(() => {
      let q = db.from(DECK_TOTALS_TABLE).select(cols)
        .eq('kind', kind).gte('snapshot_date', from).lte('snapshot_date', to);
      if (args.p_type) q = q.eq('snapshot_type', args.p_type);
      if (args.p_weekday) q = q.eq('weekday', args.p_weekday);
      /* The SAME team list the function is given -- both spellings, because this comparison is
         exact-case on either side. See teamMatchList for the Tunduru blackout that taught it. */
      if (Array.isArray(args.p_teams) && args.p_teams.length) q = q.in('team', args.p_teams);
      return q;
    });
    let rows;
    /* Refused for a column the migration has not added yet: note it, ask again without it --
       once per optional column at most, so a table that lacks both of them is asked three
       times and not for ever. */
    for (let tries = 0; ; tries++) {
      try {
        rows = await read(deckColsFor(db, kind));
        break;
      } catch (e) {
        const col = optionalColRefused(e, kind);
        if (!col || tries >= DECK_OPTIONAL_COLS[kind].length) throw e;
        const hit = deckColsMissing.get(db);
        const cols = hit && (Date.now() - hit.at) < MISSING_TTL_MS ? hit.cols : new Set();
        cols.add(col);
        deckColsMissing.set(db, { at: Date.now(), cols });
      }
    }
    /* THE STALE ROWS OF AN UNBUILT DAY ARE DROPPED, and this is the line the whole split turns
       on. unmarkDeckTotals deletes the day from deck_totals_days ONLY -- the rows in
       deck_totals stay until the rebuild replaces them, which is what makes an interrupted
       build safe rather than destructive. But it means a plain read of the whole range hands
       back yesterday's figures for that day, and the gap call is about to return today's: the
       same day, counted twice, in a system whose entire batch rule exists to stop exactly that.
       So a row inside a missing stretch is not the cache's to give. */
    const inGap = d => missing.some(([f, t]) => d >= f && d <= t);
    const kept = (rows || []).filter(r => !inGap(String(r.snapshot_date).slice(0, 10)));
    return { rows: kept, missing };
  } catch (e) {
    return null;                                // anything at all goes back to the live path
  }
}
const prevDay_ = d => addDaysKey(d, -1);

/** Calls one of the totals functions. Returns the rows, or null when the function is not there
    -- which is the caller's signal to read the rows and fold them instead. A momentary database
    failure is retried by runQuery first and then falls back too: a slow answer beats none. */
async function callTotals(db, fn, args) {
  if (!db || typeof db.rpc !== 'function') return null;
  /* THE CACHE IS ASKED FIRST, ahead of even the "is the function installed" note, because when
     it answers nothing else needs to happen at all -- and when it does not, it has cost one
     small read a minute for the whole process. */
  const cached = await deckTotalsRead(db, fn, args);
  if (cached && !cached.missing.length) return cached.rows;
  /* THE FUNCTION IS NOT INSTALLED, so the gaps cannot be filled -- and a partial answer is not
     an answer. The whole question goes back to the fold-it-here path, which is correct at any
     date, rather than being handed back short. */
  if (knownMissing(db, fn)) return null;
  if (cached) {
    /* THE GAPS, ONE SMALL CALL EACH -- usually one, for today. Sequential on purpose: a wave of
       concurrent requests is the shape that took this system down (see supabase.js), and it is
       what the whole-range fallback was doing thirty-one times over on the morning this was
       written. */
    const out = cached.rows.slice();
    for (const [f, t] of cached.missing) {
      const { data, error } = await rpcAll(db, fn, { ...args, p_from: f, p_to: t });
      if (error) { noteMissing(db, fn); return null; }   // short is never an answer
      if (Array.isArray(data)) out.push(...data);
    }
    return out;
  }
  /* PAGED. PostgREST caps a function that returns a set exactly as it caps a table read, and
     a week of defaulter decks is nearly four thousand summary rows -- of which a thousand used
     to come back, silently. */
  const { data, error } = await rpcAll(db, fn, args);
  if (error) {
    // PGRST202 is PostgREST's "could not find the function". Anything else -- a permission,
    // a bad argument -- is worth not hammering either, and the fallback still answers.
    noteMissing(db, fn);
    return null;
  }
  return Array.isArray(data) ? data : [];
}

/** `p_teams` is the whole point of doing this at the database. An officer scoped to one team
    must not be handed forty. null means "sees everything", matching the access-code convention
    everywhere else in the system. */
function teamsArg(teams) {
  /* Both spellings, because the SQL side compares `team = any(p_teams)` EXACTLY -- see
     teamMatchList in snapshots.js for the Tunduru blackout this ended. */
  const t = teamMatchList(teams);
  return t.length ? t : null;
}

/* =====================================================================================
   SUMMARY UPLOADS: MORE ROWS OF THE SAME ANSWER.
   =====================================================================================
   A day can be uploaded as the company's summary sheet instead of the full customer export --
   money per team, no names. See db/migrations/2026-08-09b-snapshot-summaries.sql.

   The table is deliberately shaped like what these functions already return, so a summary is
   not a second kind of answer needing a merge rule. It is simply MORE ROWS, carrying their own
   upload_batch and created_at, handed to the batch rule that has always decided which upload
   wins. Upload a summary after a list and the summary is newer, so it wins; upload the list
   again and the list wins. "The latest list/summary uploaded is the one used for reports" is
   the rule this system already had, applied across one more source.

   `is_summary` rides along so a screen can say where a figure came from. Nothing depends on it
   for arithmetic.

   IF THE TABLE IS NOT THERE, this reads as no summaries at all -- every screen behaves exactly
   as it does today. The migration is run by hand like all of them, and a deployment between a
   deploy and somebody opening the SQL editor has to keep working. */
const SUMMARY_TABLE = 'snapshot_summaries';
const SUMMARY_COLS = 'snapshot_date, snapshot_type, weekday, team, upload_batch, created_at, '
  + 'customers, expected_amt, collected_amt, uncollected_amt, arrears_amt';

/* DOES THIS DATABASE USE SUMMARIES AT ALL?
   Most do not, and most never will -- the summary upload exists for the mornings the full
   export was missed. Asking for summary rows on every totals call would put a round trip on
   every screen of every deployment to be told "none", and the phone's performance strip alone
   makes several of those calls.

   So it is asked ONCE per database per minute, with a count that sends no rows at all -- the
   cheapest read there is -- and the answer is remembered. A deployment with no summaries pays
   one count a minute for the whole company; a deployment that uses them pays the reads it
   actually needs. The minute is short enough that a summary uploaded now is used almost at
   once, which is the same promise the answer cache makes about an upload. */
const usesSummaries = new WeakMap();
const SUMMARY_PROBE_TTL_MS = 60000;

function anySummaries(db, nowMs = Date.now()) {
  const hit = usesSummaries.get(db);
  /* THE IN-FLIGHT PROMISE IS WHAT IS REMEMBERED, not just the answer.
     Every screen asks several totals questions AT ONCE -- the phone's strip alone asks four --
     so caching only the resolved value meant all four probed before any of them had finished,
     and the "asked once" promise cost four round trips instead of one. Handing the same pending
     promise to everyone makes concurrent callers share the single request they are waiting on. */
  if (hit && hit.at <= nowMs && (nowMs - hit.at) < SUMMARY_PROBE_TTL_MS) { if (hit.failed) noteReadFailed(db, SUMMARY_TABLE); return hit.p; }
  const entry = { at: nowMs, p: null, failed: false };
  const p = (async () => {
    let res;
    try { res = await runQuery(() => db.from(SUMMARY_TABLE).select('id', { count: 'exact', head: true })); }
    catch (e) { res = { error: e }; }
    /* A probe that failed for another reason than "no such table" answers no, as it did, and is noted so that nothing is locked from it (read-failures.js). */
    if (res.error && !tableNotThere(res.error)) { entry.failed = true; noteReadFailed(db, SUMMARY_TABLE, res.error); }
    return !res.error && !!res.count;
  })();
  entry.p = p;
  usesSummaries.set(db, entry);
  // A probe that FAILS must not be remembered as an answer for a minute.
  p.catch(() => usesSummaries.delete(db));
  return p;
}

/** Called after a summary is written, so the next read does not wait out the minute to notice
    the very upload somebody just made. */
export function noteSummaryWritten(db) { usesSummaries.delete(db); }

async function summaryRows(db, kind, { from, to, type = null, weekday = null, teams = null }) {
  if (!(await anySummaries(db))) return [];
  try {
    const rows = await fetchAll(() => {
      let q = db.from(SUMMARY_TABLE).select(SUMMARY_COLS).eq('kind', kind)
        .gte('snapshot_date', from).lte('snapshot_date', to);
      if (type) q = q.eq('snapshot_type', type);
      if (weekday) q = q.eq('weekday', weekday);
      const t = teamMatchList(teams);           // as stored, and in capitals -- see teamMatchList
      if (t.length) q = q.in('team', t);        // team scoping at the database, like every read
      return q;
    });
    return rows.map(r => ({ ...r, is_summary: true }));
  } catch (e) {
    if (!tableNotThere(e)) noteReadFailed(db, SUMMARY_TABLE, e);
    return [];                                  // table not created yet -- see the note above
  }
}

/** The newest date a summary exists for. Read alongside the snapshot table's own latest date,
    because a day uploaded ONLY as a summary is still the latest day -- and resolving the date
    off the customer lists alone would skip straight past it to an older, fuller one. */
/** THE SUMMARY SIDE OF "WHICH DAY IS THE LATEST", IN ONE TRIP RATHER THAN TWO.

    Asking for the newest summary date and then for that date's rows is two journeys to answer
    one question. Instead this asks for every summary from the list's own latest date onwards --
    anything older cannot win, because the list already beats it -- and JavaScript takes the
    newest date that came back. On a book with no summaries it returns nothing and the caller
    carries on exactly as before.

    `floor` is the date the customer lists resolved to, or null when there are none at all -- in
    which case any summary is a candidate, but only back to SUMMARY_LOOKBACK_DAYS.

    THAT BOUND IS NOT DECORATION. This read used to start at the year 0001 and end at 9999, and
    the identical mistake in the duplicate sweep is what made its button appear to do nothing on
    a real book: an unbounded range is instant on a fixture and does not come back on a live
    database. It is harmless here only while nobody uses summaries -- the probe short-circuits an
    empty table -- so it would have started biting at exactly the moment somebody came to rely
    on the feature, which is the worst time for a read to discover it is unbounded.

    Thirteen months, because a summary older than a year is not "the latest" by any reading, and
    because it leaves a full year of history reachable. */
const SUMMARY_LOOKBACK_DAYS = 400;

async function summariesFrom(db, kind, { floor, type = null, weekday = null, notAfter = null, teams = null }) {
  /* The ceiling is the caller's own cap where it has one. Callers pass today; Date.now() is the
     last resort rather than the normal path, and it only ever widens the window by hours. */
  const ceiling = notAfter || todayKey(Date.now());
  const earliest = addDaysKey(ceiling, -SUMMARY_LOOKBACK_DAYS);
  const rows = await summaryRows(db, kind, {
    // The later of the two: a floor from the customer lists already excludes anything older.
    from: (floor && String(floor) > earliest) ? floor : earliest,
    to: ceiling, type, weekday, teams,
  });
  if (!rows.length) return { date: null, rows: [] };
  let newest = null;
  for (const r of rows) if (!newest || String(r.snapshot_date) > String(newest)) newest = r.snapshot_date;
  return { date: newest, rows: rows.filter(r => String(r.snapshot_date) === String(newest)) };
}

/** The later of the two dates, either of which may be missing. */
const laterDate = (a, b) => (!a ? b : !b ? a : (String(a) > String(b) ? a : b));

/* ------------------------------------------------------------------------- expected totals */

/** Every day in [from, to] of one Expected type, summed per team and per upload batch. */
export async function expectedTotalsInRange(db, { type = null, from, to, teams = null } = {}) {
  const [lists, sums] = await Promise.all([
    (async () => {
      const agg = await callTotals(db, EXPECTED_TOTALS_FN,
        { p_from: from, p_to: to, p_type: type, p_teams: teamsArg(teams) });
      if (agg) return agg;
      const raw = await expFoldRead(db, cols => snapshotsInRange(db, 'repayment_snapshots',
        type ? { snapshot_type: type } : {}, from, to, teams, cols));
      return foldExpected(raw);
    })(),
    summaryRows(db, 'expected', { from, to, type, teams }),
  ]);
  return sums.length ? lists.concat(sums) : lists;
}

/* --------------------------------------------------- agg-only totals for the dashboard's month */
/* THE READ THAT TOOK THE DASHBOARD PAST 45 SECONDS, TWICE, AND WHAT IT TAUGHT.
   The month cards first widened the plain range reads -- and where the totals function is
   missing, the fallback read a MONTH of raw customer rows: the read that does not come back.
   The "fix" then offered the wide window only to the aggregating function -- and the dashboard
   STILL timed out, because a month-wide aggregate over a big enough book is slow on a small
   database instance even when the database does the summing.

   So the month is now a strictly AGG-ONLY question: no raw fallback exists on this path at
   all (null where the function is not installed), and the dashboard holds these reads to a
   time budget besides -- see MONTH_BUDGET_MS in dashboardFull. Whatever is slow about a given
   deployment's month, the dashboard answers on time and the month cards stand down. */
/* THE MONTH, ASKED IN WEEK-SIZED SLICES -- "these should auto average the monthly dates".
   The whole-month aggregate did not answer inside the budget on the live instance even with
   the database doing the summing. But week-sized questions demonstrably do: the weekly reads
   answer one on every single dashboard load. So the month walks itself in sequential <=7-day
   slices of the same aggregate (sequential on purpose -- a wave of concurrent requests is the
   shape that once took this system down; see the note in supabase.js), sums the answers in
   hand, and gives up cleanly the moment a slice finds the function missing or the deadline
   passed. Summaries ride in one whole-month read each: that table holds a handful of rows per
   upload, never the book. Returns { exp, def } in the same row shape the range totals speak,
   or null -- and null must always mean "the cards stand down", never an error. */
export async function totalsAggSlice(db, { from, to } = {}) {
  const [all, f] = await Promise.all([
    /* EVERY TYPE IN ONE CALL, split here. The dashboard's Orodha carries a month-to-date
       early col % per team beside the day's, and that month is nothing but the INITIAL
       sheets of the month summed. The function groups by type anyway, so asking for today
       and initial together is one trip where two would be -- and two trips per slice, over
       the four or five slices of a cold month, is the difference the speed guard measures. */
    callTotals(db, EXPECTED_TOTALS_FN,
      { p_from: from, p_to: to, p_type: null, p_teams: null }),
    callTotals(db, DEFAULTER_TOTALS_FN,
      { p_from: from, p_to: to, p_type: null, p_teams: null, p_weekday: null }),
  ]);
  if (!all || !f) return null;               // the totals functions are not installed here
  return {
    exp: all.filter(r => String(r.snapshot_type) === 'today'),
    def: f,
    ini: all.filter(r => String(r.snapshot_type) === 'initial'),
  };
}
/** The summary uploads over a range, both kinds -- a handful of rows per upload, never the
    book, in the same row shape the totals speak. */
export function monthSummaryRows(db, kind, { from, to } = {}) {
  return summaryRows(db, kind, { from, to, type: kind === 'expected' ? 'today' : null });
}

/** The latest Expected snapshot of one type, batch-resolved -- the totals twin of
    latestSnapshot, and the same { rows, date, batch } answer so callers can still say exactly
    which snapshot a figure came from. */
export async function expectedTotalsLatest(db, { type = null, teams = null, onDate = null,
  notAfter = null, notBefore = null } = {}) {
  const filters = type ? { snapshot_type: type } : {};
  /* WHICH DAY IS THE LATEST, over BOTH sources. A day uploaded only as a summary is still the
     latest day; resolving off the customer lists alone would step straight past it to an older,
     fuller one and report last week's money as today's. */
  const listDate = onDate || await latestSnapshotDate(db, 'repayment_snapshots', filters, { notAfter, notBefore });
  const summ = onDate
    ? { date: onDate, rows: await summaryRows(db, 'expected', { from: onDate, to: onDate, type, teams }) }
    : await summariesFrom(db, 'expected', { floor: listDate, type, notAfter, teams });
  const date = onDate || laterDate(listDate, summ.date);
  if (!date) return { rows: [], date: null, batch: null };
  // A summary from an older day than the winning one cannot count -- the list beat it.
  const sums = summ.rows.filter(r => String(r.snapshot_date) === String(date));

  if (knownMissing(db, EXPECTED_TOTALS_FN)) {
    const snap = await expFoldRead(db, cols => latestSnapshot(db, 'repayment_snapshots', filters,
      { onDate: date, teams, columns: cols }));
    return resolved(foldExpected(snap.rows).concat(sums), date);
  }
  const agg = await callTotals(db, EXPECTED_TOTALS_FN,
    { p_from: date, p_to: date, p_type: type, p_teams: teamsArg(teams) });
  if (!agg) {
    const snap = await expFoldRead(db, cols => latestSnapshot(db, 'repayment_snapshots', filters,
      { onDate: date, teams, columns: cols }));
    return resolved(foldExpected(snap.rows).concat(sums), date);
  }
  return resolved(agg.concat(sums), date);
}

/* ------------------------------------------------------------------------ defaulter totals */

/** Every deck in [from, to], summed per team, per weekday and per upload batch. */
export async function defaulterTotalsInRange(db, { type = null, weekday = null, from, to, teams = null } = {}) {
  const [lists, sums] = await Promise.all([
    (async () => {
      const agg = await callTotals(db, DEFAULTER_TOTALS_FN,
        { p_from: from, p_to: to, p_type: type, p_teams: teamsArg(teams), p_weekday: weekday });
      if (agg) return agg;
      const filters = {};
      if (type) filters.snapshot_type = type;
      if (weekday) filters.weekday = weekday;
      const raw = await snapshotsInRange(db, 'defaulter_snapshots', filters, from, to, teams, DEF_FOLD_COLS);
      return foldDefaulter(raw);
    })(),
    summaryRows(db, 'defaulter', { from, to, type, weekday, teams }),
  ]);
  return sums.length ? lists.concat(sums) : lists;
}

/** The latest deck matching type/weekday, batch-resolved. */
export async function defaulterTotalsLatest(db, { type = null, weekday = null, teams = null,
  onDate = null, notAfter = null, notBefore = null } = {}) {
  const filters = {};
  if (type) filters.snapshot_type = type;
  if (weekday) filters.weekday = weekday;
  // Both sources decide the latest date -- see the note in expectedTotalsLatest.
  const listDate = onDate || await latestSnapshotDate(db, 'defaulter_snapshots', filters, { notAfter, notBefore });
  const summ = onDate
    ? { date: onDate, rows: await summaryRows(db, 'defaulter', { from: onDate, to: onDate, type, weekday, teams }) }
    : await summariesFrom(db, 'defaulter', { floor: listDate, type, weekday, notAfter, teams });
  const date = onDate || laterDate(listDate, summ.date);
  if (!date) return { rows: [], date: null, batch: null };
  const sums = summ.rows.filter(r => String(r.snapshot_date) === String(date));

  if (knownMissing(db, DEFAULTER_TOTALS_FN)) {
    const snap = await latestSnapshot(db, 'defaulter_snapshots', filters,
      { onDate: date, teams, columns: DEF_FOLD_COLS });
    return resolved(foldDefaulter(snap.rows).concat(sums), date);
  }
  const agg = await callTotals(db, DEFAULTER_TOTALS_FN,
    { p_from: date, p_to: date, p_type: type, p_teams: teamsArg(teams), p_weekday: weekday });
  if (!agg) {
    const snap = await latestSnapshot(db, 'defaulter_snapshots', filters,
      { onDate: date, teams, columns: DEF_FOLD_COLS });
    return resolved(foldDefaulter(snap.rows).concat(sums), date);
  }
  return resolved(agg.concat(sums), date);
}

/** The latest upload of one day wins, whole-batch -- the same rule, run over summed rows.
    An empty answer reports date null, exactly as latestSnapshot does, so a screen can tell
    "no snapshot" from "a snapshot with nothing in it". */
function resolved(agg, date) {
  const rows = pickLatestBatch(agg);
  if (!rows.length) return { rows: [], date: null, batch: null };
  return { rows, date, batch: rows[0].upload_batch || 'legacy' };
}

/* =====================================================================================
   THE DASHBOARD'S OWN "EXPECTED DEFAULTERS RECOVERY" CARDS -- team-wide, day by day, EACH
   DAY'S OWN LIST AND NOBODY ELSE.

     "Remove the Loan pipeline widget at dashboard replace with expected defaulters recovery
      cards Monday to Sunday with rising and falling arrows as usual" ... "Am talking of the
      days performance Monday to Sunday like the cards showing summary of sales and collection
      per day" -- the owner, 14 Nov 2026, confirming these are team-wide day tiles, not a
      per-officer breakdown.

   WHO IS AN EXPECTED DEFAULTER OF A DAY has had one definition here all along: "Every
   defaulter is visited twice a week and the two days are derived from the loan itself: the
   weekday it was disbursed on (Day 1) and three days later (Day 2)" -- expectedDefaulters in
   portal-core.js (the Mon..Sun pills of the Expected Defaulters tab) and the daily list of the
   Exp.Def Report (periodRows_ in expdf.js: "on a daily reading, the customers whose cycle day
   it is"). The first function behind these cards (db/RUN-ME-056, expdf_recovery_totals) ported
   the report's test for "is this customer in the file" and LEFT OUT the test for "is today
   their day" -- so each tile summed the whole defaulter book, the population "Weekly recovery
   trend" reads two cards up, and the two cards showed the same money day after day:

     "i dont think all the amount we recover per day is of expected defaulters only"
     "whole company recovery being equal to expected defaulters recovery is abnormal"
     "recovered amounts of full cant equal of owed expected defs" -- the owner, 14-15 Nov 2026,
      who was told the first time that it was by design. It was not: the rule existed, and the
      card did not follow it.

   db/RUN-ME-058 (expdf_team_day_recovery_totals; RUN-ME-057 was its first cut, see below) is
   the same read with the missing test. Of a
   day's own INITIAL file -- "i want the weekly cycle to be facts of the no of defaulters we
   really had, not who remained so the lists per day must come from initial files" -- it keeps
   the customers whose Day 1 or Day 2 is that weekday, by the one formula buildRows_ and
   expectedDefaulters share. What each recovered is unchanged from RUN-ME-056: initial less the
   SAME day's current, per customer, never negative (buildRows_'s own `Math.max(0, initial -
   arrears)`, a sum of clamped differences and not the deck-total subtraction recoveryByTeam
   uses), a customer the current file no longer names recovered in full (#697's reading of an
   absence), a customer the initial file never named not counted at all. A customer with no
   disbursement date has no day and is counted ONCE in the dates one call asks for, on the last
   that carried them -- the Exp.Def week's own rule (handbook Part 54), never once per day.
   And A DAY COUNTS WHEN THE COMPANY HOLDS A CURRENT DECK FOR IT. A current deck that does not
   exist yet says nothing about anybody (the week's rule, expdfWeekCompute_) -- the morning a
   day's initial deck is in and its current one is not, the day answers no row and the tile
   reads "not uploaded yet", where RUN-ME-056's function read the whole day as recovered in
   full. A current deck that DOES exist is the whole book ("one file, all weekdays together,
   every time"): a customer it does not name has cleared, and so has a whole TEAM it does not
   name -- "a team missing from it owes nothing on it, full stop", the trade made after "i
   bulked paid clients, many of them brother!" (recovery_standing below, RUN-ME-032 v8;
   defaulterBook in portal-core.js). So "is there a current deck for this day" is asked of the
   company and never of the caller's teams, as recovery_standing asks it ("not narrowed by
   team"): RUN-ME-057 asked the caller's teams, and an admin and a one-team viewer read the
   same team two ways. A SECOND READER PROPOSED THE OPPOSITE of that trade for this card -- a
   team missing from the current deck as "not measured" -- and it was built and then taken out
   before it shipped, once RUN-ME-032's header had been read: a card does not get a recovery
   rule of its own (CLAUDE.md, "one definition of a rule"), and the owner had already chosen.
   The SQL file's header has the rest, what that trade costs when a file arrives without a
   team, and the measured cost.

   STILL NEVER THE PER-OFFICER FIGURE THE EXP.DEF REPORT SHOWS, and never a second copy of the
   rotation that decides WHO owns which customer (assign.js's assignFor, configurable live from
   the settings table): which GMO, Manager or Bike officer holds a customer is not this card's
   question. The cycle DAY is not the rotation -- it is two lines of arithmetic on the
   disbursement date, the same in every screen that has it.

   EXACT DATE-AND-WEEKDAY PAIRING, never "the latest upload on or before" -- the day-pairing
   rule recoveryByTeam (below) and recTrend use, for the reason recoveryByTeam's own note gives.

   A NEW FUNCTION NAME EVERY TIME THE FUNCTION IS CORRECTED, ON PURPOSE. A database where the
   current file has not been run answers null here and the cards say so ("no answer yet" on
   every day, and which file to run) -- they do not go on showing an older answer off an
   older function (056's whole book; 057's one team read two ways, and its plan that could
   run for minutes), both of which RUN-ME-058 drops. Never a failed request, and never the raw-row read this exists to
   avoid (about thirteen more round trips: db/RUN-ME-056's own costing).

   A FUNCTION THAT IS THERE BUT FAILED IS NOT A FUNCTION THAT IS MISSING -- recoveryStanding's
   own lesson, below, which the first two cuts of this read did not follow: they remembered ANY
   error as "not installed" for five minutes. The dashboard asks twice a load (this week, and
   last week for the arrows), so one timeout of last week's read blanked this week's card on
   every load for five minutes, under a note telling the person to run a file they had run.
   Now only "there is no such function" is remembered (noteMissing, the five minutes every
   function here shares); any other failure is forgotten at once -- the next load asks again --
   and its own words are handed back through `status`, so the card can say what failed.

   `status`, when the caller hands one in, is filled before the answer comes back:
     status.why  'missing'  the function is not installed (run the file; up to five minutes
                            after it is run before a server that remembered asks again)
                 'failed'   it is installed and did not answer; status.msg has the database's
                            own words
                 undefined  it answered (rows, or [] for nothing uploaded).
   A caller whose own budget runs out first sees `why` still unset and knows it was slow. */
export const EXPDF_RECOVERY_TOTALS_FN = 'expdf_team_day_recovery_totals';
export const EXPDF_RECOVERY_FILE = 'db/RUN-ME-058-expdf-team-day-recovery-totals.sql';
export async function expdfRecoveryTotals(db, { dates, weekdays, teams = null, status = null } = {}) {
  if (!db || typeof db.rpc !== 'function' || !dates || !dates.length) { if (status) status.why = 'missing'; return null; }
  if (knownMissing(db, EXPDF_RECOVERY_TOTALS_FN)) { if (status) status.why = 'missing'; return null; }
  let res;
  try {
    res = await rpcAll(db, EXPDF_RECOVERY_TOTALS_FN, { p_dates: dates, p_weekdays: weekdays, p_teams: teamsArg(teams) });
  } catch (e) { res = { data: null, error: e }; }
  const { data, error } = res;
  if (error) {
    if (isMissingFn_(error)) { noteMissing(db, EXPDF_RECOVERY_TOTALS_FN); if (status) status.why = 'missing'; }
    else if (status) { status.why = 'failed'; status.msg = String((error && error.message) || error).slice(0, 200); }
    return null;
  }
  return Array.isArray(data) ? data : [];
}

/** expdfRecoveryTotals for the dashboard, KEPT UNTIL THE NEXT UPLOAD (answer-cache.js): the totals are worked out from the
    uploaded decks alone, so they are asked again only after an upload, or after STAMP_KEEP_MS. A failed read is not kept.
    `status` is filled exactly as expdfRecoveryTotals fills it, for every asker of one shared computation. */
export async function expdfRecoveryTotalsKept(db, user, { dates, weekdays, status = null }, nowMs, { stampOf = uploadStamp, alone = false } = {}) {
  const stamp = await stampOf(db);   // the real clock: nowMs may be a finished week's pinned Friday
  const got = await cachedAnswer(db, 'edrTotals|' + (dates || []).join(','), user, nowMs, async () => {
    const s = {};
    const rows = await expdfRecoveryTotals(db, { dates, weekdays, teams: user.teams, status: s });
    return { rows, why: s.why, msg: s.msg };
  }, { stamp, alone, keepFor: v => (v.rows === null ? 0 : STAMP_KEEP_MS) });
  if (status && got.rows === null) { status.why = got.why; status.msg = got.msg; }
  return got.rows;
}

/* ------------------------------------------------------------------------------ the adders

   Named so that a figure reads as what it is. Every screen's sums go through these, so
   "which field is the money" is answered once rather than in each of five places. */

export const tCustomers   = rows => rows.reduce((s, r) => s + num(r.customers), 0);
export const tExpected    = rows => rows.reduce((s, r) => s + num(r.expected_amt), 0);
export const tCollected   = rows => rows.reduce((s, r) => s + num(r.collected_amt), 0);
export const tUncollected = rows => rows.reduce((s, r) => s + num(r.uncollected_amt), 0);
export const tArrears     = rows => rows.reduce((s, r) => s + num(r.arrears_amt), 0);
export const tPaidOver    = rows => rows.reduce((s, r) => s + num(r.paid_n) + num(r.over_n), 0);


/* =====================================================================================
   RECOVERY ON A DAY, PER TEAM -- THE ONE DEFINITION.
   =====================================================================================
     "see the total rec reading at dashboards and the one at commissions which is not okay.
      because I distributed teams without repetition in access code and I expect an exact total"

   Recovery on a day is what the day's INITIAL deck carried minus what the same day's CURRENT
   deck still carries: start of day against end of day, per team, per weekday. The dashboard's
   trend tiles have drawn that since v1, the Orodha and the leader reports pair the same way,
   and recovery.js names it in its header. The commission screen had its own rule -- every
   CUSTOMER walked against the same weekday's deck from the week before -- and on a book where
   every deck carries the whole team that counted a week of drops on every day of the week:
   272 million on that board against 72 on the dashboard for the same seven days. Two
   definitions of one figure, and the figure was pay.

   So there is one, here, and every screen that says "recovered" reads it.

     "what we did in dashboard is the correct way"

   IT IS THE DASHBOARD'S ARITHMETIC, TO THE SHILLING, split by team -- not a stricter cousin of
   it. The dashboard pairs a DAY: when that date-and-weekday has an initial deck and a current
   deck anywhere on the book, the day is measured, and recovery is the initial total minus the
   current total. Split per team that is: each team's initial minus each team's current, a
   missing one counting as nought. Added back up over the teams it is the dashboard's figure
   exactly, which is what lets the commission board's total BE the dashboard's total rather
   than a second number that usually agrees. A day with decks of only one type is not
   measured at all -- an empty map, never a row of zeros -- the same as the tile reads it.

   THE COST OF MATCHING EXACTLY, stated so nobody rediscovers it: on a measured day a team that
   uploaded its initial and not its current reads its whole initial as recovered, and one that
   uploaded only a current reads negative. That is what the dashboard has always summed; it is
   kept here on purpose, because the owner's instruction was that the dashboard is right, and
   a rule that agrees with it on most days is worse than one that agrees on all of them. If
   that ever changes it changes HERE, once, and both screens follow.

   `rows` are DEFAULTER TOTALS rows -- one per team per upload batch, either type -- over any
   range; `date` and `weekday` pick the deck. The winning batch per team is decided by
   pickLatestBatch, the rule every reader uses. Weekday and team compare through K(), so a
   deck stamped 'Mon' pairs with one stamped 'MON' -- the exact-case comparison belongs to the
   database filters, never to arithmetic (see teamMatchList).

   Returns a Map of team key -> { team, initial, current, recovered, paired }, one entry per
   team that had either deck on a measured day. `recovered` is not clamped: a team whose
   arrears grew reads negative, exactly as the tile it feeds always has. */
const K_ = v => String(v == null ? '' : v).trim().toUpperCase();

/* `adj` IS OPTIONAL AND ITS ABSENCE MEANS "no register", not "no correction" -- a caller that
   does not hold one (a test, a screen that has not fetched it) gets the decks exactly as they
   were uploaded. Passed, the Iliyonasia correction is folded into BOTH decks before either is
   summed: recovery is initial minus current, so correcting one alone would report the register
   itself as recovery. This is the same withAdjDef_ every other recovery path applies -- one
   definition of the rule, in one place. */
export function recoveryByTeam(rows, date, weekday, adj = null) {
  const d = String(date == null ? '' : date).slice(0, 10), wd = K_(weekday);
  const deck = type => withAdjDef_(
    pickLatestBatch((rows || []).filter(r => String(r.snapshot_date).slice(0, 10) === d
      && r.snapshot_type === type && K_(r.weekday) === wd)),
    adj, 'defaulter-' + type, d);
  const sumBy = list => {
    const m = new Map();
    for (const r of list) {
      const k = K_(r.team);
      const e = m.get(k) || m.set(k, { team: r.team, amt: 0 }).get(k);
      e.amt += num(r.arrears_amt);
    }
    return m;
  };
  const ini = sumBy(deck('initial')), cur = sumBy(deck('current'));
  const out = new Map();
  if (!ini.size || !cur.size) return out;             // the day is not measured
  for (const [k, a] of ini) out.set(k, { team: a.team, initial: a.amt, current: 0, recovered: a.amt, paired: false });
  for (const [k, b] of cur) {
    const e = out.get(k) || out.set(k, { team: b.team, initial: 0, current: 0, recovered: 0, paired: false }).get(k);
    e.current = b.amt;
    e.recovered = e.initial - b.amt;
    e.paired = ini.has(k);
  }
  return out;
}

/* =====================================================================================
   RECOVERY, THE ONE RULE: OVER A PERIOD, THE INITIAL DECK AT ITS START LESS THE CURRENT DECK
   AT ITS END.
   =====================================================================================
     "recovery is initial and current only from latest uploads - everywhere"
     "The rule must be the latest uploaded file on type of report ... latest file by date picked"

   The whole book goes up as the INITIAL file every morning -- it is the previous evening's
   CURRENT file -- and the CURRENT file goes up every evening (db/RUN-ME-032 has the measured
   shape). So for a period (from, to): per team, the latest initial deck dated on or before
   `from` (within RECOVERY_LOOKBACK_DAYS, latest upload on it), one row per customer, less the
   latest current deck the company holds on or before `to` (a customer not on it owes nothing,
   a team missing from it owes nothing). A day's card is (d, d): the morning file against the
   evening's. The week is (Monday, its end); the month (the 1st, today). It is what every
   screen that says "recovered" reads: the dashboard's cards and trend, the commission board,
   the weekly and leader reports, the month record, the presentation and the phone's summary.

   ANSWERED BY THE DATABASE (db/RUN-ME-032-recovery-latest-uploads.sql) -- a per-customer
   question over up to 45 days of decks is not one to ask the web server row by row on every
   screen -- and cached per scope for a minute by the callers. Until that file is run this
   returns null, every screen keeps the day-pairing it had, and says which file to run. */
export const RECOVERY_STANDING_FN = 'recovery_standing';
export const RECOVERY_LOOKBACK_DAYS = 45;
export const RECOVERY_RULE_NOTE = 'Urejeshaji unasomwa kwa kuoanisha deki za siku moja; endesha db/RUN-ME-032 ili usome deki za mwisho zilizopakiwa. '
  + '/ Recovery is read by same-day deck pairing; run db/RUN-ME-032 to read the latest uploaded decks.';
/* A FUNCTION THAT IS THERE BUT FAILED IS NOT A FUNCTION THAT IS MISSING.
     "I ran it still getting 'run db/RUN-ME-032'"
   The first cut read every error as "not installed" and told the person to run a file they
   had just run. A timeout, a permissions slip or a bad plan on the live book is a different
   fault, so the database's own words are kept per connection and put on the screen instead:
   what failed and what it said, so the next step is the right one. */
const standingErr = new WeakMap();
const isMissingFn_ = e => /could not find the function|does not exist|PGRST202|42883|in the schema cache/i.test(String((e && e.message) || e || ''));
/** The note a screen carries when the one rule could not be read: which file to run, or
    what the installed function said when it failed. Null when it answered. */
export function recoveryRuleNote(db) {
  const e = db ? standingErr.get(db) : null;
  if (e && (Date.now() - e.at) < 5 * 60 * 1000) {
    return 'recovery_standing (db/RUN-ME-032) ilishindwa, urejeshaji unasomwa kwa kuoanisha deki za siku moja: ' + e.msg
      + ' / recovery_standing (db/RUN-ME-032) failed, recovery is read by same-day deck pairing: ' + e.msg;
  }
  return RECOVERY_RULE_NOTE;
}
/** A period's key in the standing map: `from|to`. A single day is (d, d). */
export const standingKey = (from, to) => String(from || '').slice(0, 10) + '|' + String(to || '').slice(0, 10);
/** Periods as the callers write them -- a date string (one day) or { from, to } -- made
    uniform, deduplicated, sorted. */
export function standingPeriods(periods) {
  const seen = new Map();
  for (const x of (periods || [])) {
    if (!x) continue;
    const from = typeof x === 'string' ? x : x.from, to = typeof x === 'string' ? x : x.to;
    const f = String(from || '').slice(0, 10), t = String(to || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f) || !/^\d{4}-\d{2}-\d{2}$/.test(t) || f > t) continue;
    seen.set(f + '|' + t, { from: f, to: t });
  }
  return [...seen.values()].sort((a, b) => (a.from + a.to).localeCompare(b.from + b.to));
}
/** Map standingKey(from, to) -> Map teamKey -> { team, initial, current, recovered,
    initialCustomers, currentCustomers, cleared, initialDates, currentDeck }. initialDates is
    the initial deck date(s) read at the period's start, one per team-and-weekday picked
    (v1-v3's own rule) -- a team can carry more than one when its decks land on different
    weekdays. A period whose end has no current deck yet is absent (not measured). null when
    the function is not installed or failed (see recoveryRuleNote). */
export async function recoveryStanding(db, { periods, teams = null, status = null } = {}) {
  const want = standingPeriods(periods);
  if (!want.length) return new Map();
  if (!db || typeof db.rpc !== 'function') return null;
  if (knownMissing(db, RECOVERY_STANDING_FN)) return null;
  let res;
  try {
    res = await rpcAll(db, RECOVERY_STANDING_FN,
      { p_from: want.map(x => x.from), p_to: want.map(x => x.to), p_teams: teamsArg(teams), p_lookback: RECOVERY_LOOKBACK_DAYS });
  } catch (e) { res = { data: null, error: e }; }
  const { data, error } = res;
  if (error) {
    if (isMissingFn_(error)) { noteMissing(db, RECOVERY_STANDING_FN); standingErr.delete(db); }
    else { standingErr.set(db, { at: Date.now(), msg: String((error && error.message) || error).slice(0, 200) }); if (status) status.failed = true; noteReadFailed(db, RECOVERY_STANDING_FN, error); }
    return null;
  }
  standingErr.delete(db);
  const out = new Map();
  for (const r of (Array.isArray(data) ? data : [])) {
    const k = standingKey(r.from_date, r.as_of);
    if (k === '|') continue;
    const m = out.get(k) || out.set(k, new Map()).get(k);
    m.set(K_(r.team), { team: r.team || '', initial: num(r.initial), current: num(r.current), recovered: num(r.recovered),
      initialCustomers: num(r.initial_customers), currentCustomers: num(r.current_customers), cleared: num(r.cleared),
      initialDates: String(r.initial_dates || '').split(', ').filter(Boolean),
      currentDeck: r.current_deck ? String(r.current_deck).slice(0, 10) : null });
  }
  return out;
}

/** recoveryStanding KEPT UNTIL THE NEXT UPLOAD (answer-cache.js): the answer is worked out from the uploaded decks alone, and
    the register and the confirmed write-offs are laid over it by the caller afterwards, fresh, as before. Returns what
    recoveryStanding returns; a failed read is kept for the one minute only, as every answer here was before. */
const STANDING_FAILED_ = Object.freeze({ failed: true });
export async function recoveryStandingKept(db, user, periods, nowMs, { stampOf = uploadStamp, alone = false } = {}) {
  const want = standingPeriods(periods);
  if (!want.length) return new Map();
  const stamp = await stampOf(db);   // the real clock: nowMs may be a finished week's pinned Friday
  const st = await cachedAnswer(db, 'recStanding|' + want.map(p => p.from + '~' + p.to).join(','), user, nowMs, async () => {
    const status = {};
    const r = await recoveryStanding(db, { periods: want, teams: user.teams, status });
    return status.failed ? STANDING_FAILED_ : r;
  }, { stamp, alone, keepFor: v => (v === STANDING_FAILED_ || v === null ? ANSWER_TTL_MS : STAMP_KEEP_MS) });
  if (st === STANDING_FAILED_) { noteReadFailed(db, RECOVERY_STANDING_FN); return null; }   // noted again: nothing is locked from a kept failure either
  return st;
}
/** The Iliyonasia register laid over a standing: a cell for defaulter-initial on one of the
    team's initial deck dates moves initial; a cell for defaulter-current on the current deck's
    date moves current -- the same direction withAdjDef_ moves a deck row. */
export function standingWithAdj(perTeam, adj) {
  if (!adj || !perTeam) return perTeam;
  const out = new Map();
  for (const [k, e] of perTeam) out.set(k, { ...e });
  const touch = (team, f) => {
    const k = K_(team);
    const e = out.get(k) || out.set(k, { team, initial: 0, current: 0, recovered: 0, initialCustomers: 0, currentCustomers: 0, cleared: 0, initialDates: [], currentDeck: null }).get(k);
    f(e);
  };
  for (const c of adj.cells('defaulter-initial')) {
    const e = out.get(K_(c.team));
    if (!e || !e.initialDates.includes(String(c.date).slice(0, 10))) continue;
    touch(c.team, x => { x.initial += c.amount; x.recovered = x.initial - x.current; });
  }
  for (const c of adj.cells('defaulter-current')) {
    const e = out.get(K_(c.team));
    if (!e || e.currentDeck !== String(c.date).slice(0, 10)) continue;
    touch(c.team, x => { x.current += c.amount; x.recovered = x.initial - x.current; });
  }
  /* THE CONFIRMED WRITE-OFFS, LEFT OUT OF BOTH TOTALS BY THE SAME AMOUNT -- what they owe on the team's
     current deck (its date is `currentDeck`), so recovery, initial less current, is exactly what it was
     and the stock (the team's arrears and customers) reads without them. adjustments.js has the why. */
  if (typeof adj.woOf === 'function') {
    for (const e of out.values()) {
      const w = e.currentDeck ? adj.woOf(e.team, e.currentDeck) : null;
      if (!w) continue;
      e.initial -= w.amount; e.current -= w.amount;
      e.initialCustomers -= w.n; e.currentCustomers -= w.n;
      e.writtenOff = w.amount; e.writtenOffN = w.n;
    }
  }
  return out;
}
/** Sum over a standing's teams. */
export function standingSum(perTeam) {
  const t = { initial: 0, current: 0, recovered: 0, initialCustomers: 0, currentCustomers: 0, cleared: 0 };
  for (const e of (perTeam ? perTeam.values() : [])) {
    t.initial += e.initial; t.current += e.current; t.recovered += e.recovered;
    t.initialCustomers += e.initialCustomers; t.currentCustomers += e.currentCustomers; t.cleared += e.cleared;
  }
  return t;
}

/* deckDatesPerTeam and defaulterInitialRows (RUN-ME-033) used to learn, then resolve, each
   customer's own latest INITIAL row within a 45-day lookback -- built to answer "how much does
   the company currently owe", not the question defaulterBook actually answers ("what did the
   latest upload say"). Reaching back attributed clearings from days or weeks ago to whichever
   single day happened to ask, which is why a Monday tile that should have read about 107
   million read 3.59 billion, and a company that has always recovered 7-18 million a day read
   90-107 million for as long as the reach-back was in either query. See RUN-ME-032's own note
   for the full story. defaulterBook now reads 'initial' exactly the way it already read
   'current' -- the single latest whole-company deck, no lookback -- through
   latestDeckAnyWeekday in snapshots.js, so this pair of functions has no caller left. */
