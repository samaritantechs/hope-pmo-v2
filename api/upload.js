import { randomUUID } from 'node:crypto';
import { supabase, fetchAll, runQuery, isTransient } from './_lib/supabase.js';
import { gatedUser, can, withApi } from './_lib/auth.js';
/* The upload page calls the SAME functions the Settings cards call, rather than a second copy
   of the sweep and the retire rule. Two implementations of "which uploads are superseded" is
   two answers that can disagree, and the disagreement would only ever show up as a figure
   nobody can account for. */
import { portalApi, isAbnormalAmount } from './_lib/portal-core.js';
import { deckKindOfTable, unmarkDeckTotals, buildDeckTotals, topUpDeckTotals } from './_lib/snapshot-totals.js';
/* AN UPLOAD ON THIS SERVER CLEARS THIS SERVER'S ANSWERS AT ONCE.
   answer-cache.js keeps a screen's answer for a minute and says why: an upload landing on
   ANOTHER instance cannot reach in, so a minute is the floor for everybody. But an upload
   landing HERE can, and the person who just pressed Upload is the one person most likely to
   open the dashboard next and least able to tell a stale figure from a lost file. One line,
   no read, no write -- it throws away a map. */
import { noteAnswersChanged } from './_lib/answer-cache.js';
import { balanceColMissing, balanceKnownGone, noteBalanceGone } from './_lib/register-balance.js';
import { noteDeviceSettingsWritten } from './_lib/device-core.js';
import { weekdayOfKey } from './_lib/time.js';
import {
  importDefaulters, defaultersDateOrder, importExpected, expectedDateOrder, importExpectedSummary, importDefaulterSummary,
  importFollowup, followupDateOrder, importComments, commentsDateOrder,
  importLoans, loansDateOrder, importTeams, importReceivedPayments, paymentsDateOrder,
  importAccessCodes, importUserRoles,
  importAbnormal, importComplaints, importRestructures, importDemandNotices, importDeductions,
  importStaffRegistry, importAdvances,
  importCallUsers, importCallLogs, importSettings, importHints, unreadableDatesOf,
  REF_HEADERS,
} from './_lib/importers.js';

/* ONE FILE IS NOT ONE REQUEST.
 *
 * A defaulter deck is tens of thousands of customers with twenty-five columns each. Writing it
 * in a single call meant building one JSON body of tens of megabytes in this process's memory
 * and pushing all of it at Supabase at once -- and a current-defaulter upload does that TWICE,
 * once for the deck and once for the officers' working list it rebuilds, while also holding
 * the whole existing list in memory to merge against.
 *
 * That is what "Failed: Unexpected token 'A', "An error o"..." was: not a bug in the page, and
 * not bad data. The hosting platform killed the function for running out of memory and answered
 * the browser with its own HTML error page, which the page then tried to read as JSON. Expected
 * files went in because they are narrower and do not rebuild the working list; the defaulter
 * deck is the one that tips it over.
 *
 * A thousand rows a request costs a few extra round trips and a fraction of the memory. It is
 * the same trade the READ side already makes for the same reason (see api/_lib/supabase.js):
 * fewer, bigger journeys rather than one impossible one -- and never several at a time, which
 * was tried once and took the whole system down.
 *
 * NOT ONE TRANSACTION ANY MORE, and that is worth saying plainly. If the fifth chunk fails, the
 * first four are already written. For the snapshot tables that is harmless -- every row of an
 * upload carries one batch stamp, and a re-upload supersedes the whole batch -- and for the
 * keyed tables a re-upload corrects in place. Both were already true of a second upload; this
 * only makes a FAILED one land in the same place. The error says how many rows were in when it
 * stopped, so "upload it again" is an instruction somebody can act on rather than a hope. */
/* HOW BIG A CHUNK -- AND WHY IT IS NOT A FIXED NUMBER.
 *
 * Two different failures sit on either side of this one setting, and a fixed size can only
 * ever avoid one of them:
 *
 *   TOO BIG   "canceling statement due to statement timeout" -- Postgres cancelling ONE
 *             statement that ran too long. Happens the moment the disk is slower than usual.
 *   TOO SMALL a thirty-thousand row file becomes hundreds of round trips, and the HOSTING
 *             platform cuts the whole function off at sixty seconds. HTTP 504, nothing saved.
 *
 * I moved it to a flat 250 to solve the first and walked straight into the second: a big deck
 * went from thirty journeys to a hundred and twenty, each with its own fixed overhead.
 *
 * So it adapts. It starts big, and HALVES only when the database says that statement was too
 * long -- down to a hundred rows. A healthy database therefore pays thirty journeys as before,
 * and a struggling one finds a size it can actually finish instead of failing at both ends.
 *
 * A cancelled statement is rolled back WHOLE, so the chunk that timed out wrote nothing and
 * re-sending its rows in smaller pieces cannot double them. That is what makes this safe on a
 * plain insert and not only on an upsert.
 *
 * NOT ONE TRANSACTION, and that is worth saying plainly. If the fifth chunk fails, the first
 * four are already written. For the snapshot tables that is harmless -- every row of an upload
 * carries one batch stamp and a re-upload supersedes the whole batch -- and the keyed tables
 * correct in place. Both were already true of a SECOND upload; this only makes a FAILED one
 * land in the same place. The error says how many rows were in when it stopped, so "upload it
 * again" is an instruction rather than a hope. */
const WRITE_CHUNK_MAX = 1000;
const WRITE_CHUNK_MIN = 100;

/** A database column's name as the sheet writes it, for a message a person reads. */
const sheetColName_ = c => (c === 'nc' ? 'N.C' : String(c).toUpperCase().replace(/_/g, ' '));

/** Does this error mean "that one statement took too long", as opposed to anything else?
    Only this failure is worth answering with a smaller chunk; a bad column or a constraint
    would fail identically at every size, and halving four times over would just be slower. */
function isStatementTimeout(err) {
  return /canceling statement|statement timeout/i.test(String((err && err.message) || err));
}

/** Insert or upsert `records`, a chunk at a time, shrinking the chunk if the database says the
    statement was too long. `onConflict` null means a plain insert.

    `ignoreDuplicates`: a row whose key is already stored is LEFT AS IT IS rather than written
    over (ON CONFLICT DO NOTHING), and the database says back which rows it actually took --
    so the count returned is rows NEW to the table, not rows sent. Same number of trips: the
    rows come back on the write itself. This is how received payments are stored once. */
/** The column PostgREST refused a WRITE for, in either of the two wordings it uses -- its own
    schema-cache message (PGRST204, "Could not find the 'nc' column of ...") or Postgres's
    ("column repayment_snapshots.nc does not exist"). Null for any other error. */
function colRefusedOnWrite(err) {
  const msg = String((err && err.message) || err || '');
  const m = msg.match(/Could not find the '([^']+)' column/i)
    || msg.match(/column\s+(?:"?\w+"?\.)?"?(\w+)"?\s+does not exist/i);
  return m ? m[1] : null;
}

/* `dropped`, when the caller passes an array: A COLUMN THE DATABASE HAS NOT GOT YET IS TAKEN
   OUT AND THE WRITE SENT AGAIN, rather than failing the file. Migrations here are run by hand,
   and PostgREST refuses a whole insert for one unknown column -- so a deck carrying a column
   added by the newest migration (N.C, db/RUN-ME-039a) would otherwise fail every upload on a
   database where that SQL had not been pasted yet, with an error naming a column nobody asked
   about. Uploading NEVER goes down for that. The name of what was left out is pushed onto
   `dropped` and said out loud in the upload's own message, because a column thrown away in
   silence is the worst kind of success. Costs nothing on a migrated database: the first write
   simply succeeds. The teams and received-payments uploads guard the same thing by probing
   first; this guards it by trying, which is one trip cheaper on the path that matters. */
async function writeInChunks(db, table, records, onConflict, ignoreDuplicates, dropped = null) {
  let rows = records;
  let size = WRITE_CHUNK_MAX;
  let written = 0;
  let i = 0;
  while (i < rows.length) {
    const slice = rows.slice(i, i + size);
    // tries: 2 -- one immediate retry for a blip. Anything more belongs to the halving below,
    // which is a better answer than the same too-large statement a third time.
    const { data, error } = await runQuery(() => (onConflict
      ? (ignoreDuplicates
          ? db.from(table).upsert(slice, { onConflict, ignoreDuplicates: true }).select('id')
          : db.from(table).upsert(slice, { onConflict }))
      : db.from(table).insert(slice)), 2);
    if (error) {
      if (isStatementTimeout(error) && size > WRITE_CHUNK_MIN) {
        size = Math.max(WRITE_CHUNK_MIN, Math.floor(size / 2));
        continue;                                    // same rows, smaller bite
      }
      const col = colRefusedOnWrite(error);
      if (col && dropped && !dropped.includes(col) && slice.some(r => r && r[col] !== undefined)) {
        dropped.push(col);
        rows = rows.map(r => { if (!r || r[col] === undefined) return r; const o = { ...r }; delete o[col]; return o; });
        continue;                                    // same rows, one column fewer
      }
      throw new Error(error.message
        + (isStatementTimeout(error)
          ? ` -- the database could not write even ${WRITE_CHUNK_MIN} rows in the time it allows, which means it is badly overloaded rather than that this file is wrong`
          : '')
        + (written ? ` (${written.toLocaleString('en-US')} row(s) of ${rows.length.toLocaleString('en-US')} were already written before this stopped -- uploading the file again is safe and will finish the job)` : ''));
    }
    i += slice.length;
    written += ignoreDuplicates ? (Array.isArray(data) ? data.length : 0) : slice.length;
  }
  return written;
}

/* =====================================================================================
   THE FILE IS IN. THE TIDYING AFTER IT MUST NEVER BE THE THING THAT FAILS THE UPLOAD.
   =====================================================================================
     "uploading (Failed: Error: Seva imechukua muda mrefu mno / the server took too long
      — HTTP 504)"

   That is the second time this shape has been reported, and the first fix -- moving the
   register rebuild out of the request -- treated the symptom that was in front of me rather
   than the shape of the failure. The shape is this:

     write the deck        the upload. Must happen, must be waited for.
     everything after it   the register retirement, the superseded-batch sweep. Housekeeping,
                           already wrapped so a failure is not fatal -- but NOT BOUNDED, so it
                           can spend fifty seconds and let the PLATFORM cut the function off
                           at sixty. The browser then gets a 504 and says the upload failed.

   And the deck is already written by then. So a 504 here does not mean "nothing landed"; it
   means "everything landed and the answer was lost", which is worse than either -- the person
   at the keyboard uploads the same file again, and again, chasing a failure that is not there.

   A try/catch cannot catch a platform timeout. Only a clock can. So the housekeeping now runs
   against a DEADLINE measured from the start of the request: each step is skipped if there is
   not enough time left to be worth starting, and abandoned if it overruns. What was abandoned
   is SAID, in the upload's own result, so nothing is quietly not done.

   NOTHING IS LOST BY ABANDONING EITHER STEP. The retirement is re-run in full by the next
   current-defaulter upload, and the sweep by the next upload of any deck or by the Settings
   card -- both are idempotent and both work from the table, not from this request. Abandoning
   them costs a day of staleness at the very worst; the 504 costs the upload.

   45 seconds of the platform's 60, so there is always room to send the answer back. */
const UPLOAD_BUDGET_MS = 45000;
const uploadBudget = () => Number(process.env.UPLOAD_BUDGET_MS) || UPLOAD_BUDGET_MS;

/** How long a housekeeping step must have in front of it before it is worth starting at all.
    Starting one with two seconds left buys nothing and risks the clock. */
const UPLOAD_STEP_MIN_MS = 4000;

/** RETENTION SLICES: how big a bite the trim takes, and how many bites one upload may take.
    The size is a bite the database finishes in well under a second. The COUNT is what makes the
    trim keep up, and it is sized against a measured day, not a guessed one -- see the trim
    itself, below the write, for the arithmetic and for why one slice was not enough. */
const PRUNE_SLICE_ROWS = 20000;
const PRUNE_MAX_SLICES = 5;

/** THE RETENTION TRIM, once, for whichever table.
    `call(limit)` makes one bounded delete and answers `{ data, error }` -- data being how many
    rows went, which is how the caller knows whether to come back for more.

    WHY THIS IS ONE FUNCTION AND NOT TWO COPIES. Both tables trim on identical terms, and two
    copies of "how far may an upload chase this" are two answers that can drift apart -- one
    raised for a busy table, the other left behind, and nobody able to say what the rule is.

    IT STOPS FOR FOUR REASONS AND SAYS WHICH:
      done    a slice came back SHORT, so there is nothing left older than the cut.
      capped  maxSlices spent. Ordinary on the Monday the cut advances and a week's rows fall
              in at once; the next upload takes the rest.
      no-time the clock will not hold another slice AND the step after it. Always yields.
      error   the RPC failed, or is not installed because the migration has not been run.
    None is a failure of the upload: the deck is written long before this runs, every slice is
    its own committed statement, and whatever is left is taken by the next upload. */
export async function pruneInSlices(call, clock, opts = {}) {
  const limit = opts.limit || PRUNE_SLICE_ROWS;
  const maxSlices = opts.maxSlices || PRUNE_MAX_SLICES;
  const sliceMs = opts.sliceMs || 3000;
  const reserveMs = opts.reserveMs || 7000;
  let deleted = 0, slices = 0, stopped = 'done';
  while (slices < maxSlices) {
    let r = null;
    try { r = await beforeDeadline(call(limit), Math.min(sliceMs, clock.left()), null); }
    catch (e) { r = null; }
    slices++;
    /* No answer means the deadline took it or the call threw; either way stop asking. */
    if (!r || r.error) { stopped = 'error'; break; }
    const n = Number(r.data);
    if (!Number.isFinite(n)) { stopped = 'error'; break; }
    deleted += n;
    if (n < limit) break;                                  // short slice: the table is trimmed
    if (slices >= maxSlices) { stopped = 'capped'; break; }
    if (!clock.worth(reserveMs)) { stopped = 'no-time'; break; }
  }
  return { deleted, slices, stopped };
}

/** Run `p`, but give up on it after `ms` and answer `fallback` instead. The abandoned work is
    NOT cancelled -- it carries on against the database for as long as the platform lets it, and
    since every step here writes in chunks, whatever it finished stands. */
export function beforeDeadline(p, ms, fallback) {
  let t = null;
  const late = new Promise(res => { t = setTimeout(() => res(fallback), ms); if (t.unref) t.unref(); });
  return Promise.race([
    p.then(v => { clearTimeout(t); return v; }, () => { clearTimeout(t); return fallback; }),
    late,
  ]);
}

/** The clock for one upload request. `left()` is what remains of the budget; `worth()` says
    whether a step has room to start. Pure arithmetic over a start time, so a test can drive it
    with a tiny budget instead of waiting forty-five seconds. */
export function uploadClock(startedAt, budgetMs = uploadBudget(), nowFn = Date.now) {
  const left = () => Math.max(0, budgetMs - (nowFn() - startedAt));
  return { left, worth: (min = UPLOAD_STEP_MIN_MS) => left() >= min };
}

// POST /api/upload   { code, type, meta, rows }
//   rows: the parsed sheet as an array-of-arrays, header row included -- the SAME shape
//         csv-parse produces for the CLI migration scripts, just coming from the
//         browser's SheetJS parse instead of a file on disk. Same importer functions,
//         same column-name mapping, same D.S/D.C text protection either way -- this
//         endpoint is not a second implementation of the import logic, it's the same one.
//   meta: { weekday, date } for defaulters/expected snapshots, { stage } for loans, else {}
/** THE UPLOAD STAMP: which report a row belongs to, and what a second upload of that same
    report does.

    The snapshot tables answer this already through snapshot_date + batch. The tables that
    ACCUMULATE could not: their rows only carried the dates INSIDE the file, and those are a
    different thing entirely -- a loan applications report pulled on 27 July legitimately
    contains applications dated in June. So the person uploading names the report's date, and
    says whether this file adds to that date or replaces it.

    Pure, so the decision is testable without a database: the route only carries it out. */
export const STAMPED_TABLES = new Set(['loans', 'received_payments', 'abnormal_payments',
  'complaints', 'restructures', 'demand_notices', 'followup_comments', 'pmo_deductions',
  'staff_registry', 'advance_requests']);

/* Four of the stamped tables are ALSO written by people inside the app -- an officer's
   follow-up comment, a complaint logged at the desk, a restructure request, a demand notice
   issued from the Legal screen. Those rows are somebody's work, not part of any upload, and
   "replace the 27th's report" must never take them.

   They are told apart by upload_batch: a row that arrived in an upload has one, a row typed in
   the app does not. Rows that predate the stamp do not have one either, which is the safe way
   round -- they survive.

   The other three are only ever uploaded, so replacing a date there can take everything
   carrying that stamp, including rows backfilled when the stamp was introduced. */
export const APP_WRITABLE_TABLES = new Set(['complaints', 'restructures', 'demand_notices',
  'followup_comments', 'pmo_deductions', 'staff_registry', 'advance_requests']);

/* TWO REPORTS CARRY THEIR OWN DATES, AND THOSE DATES ARE THE TRUTH.
   A loan approvals report says when each loan was approved. A received payments report says
   when each payment came in. Every figure in the system already reads those columns and always
   has -- sales, the weekly boards, commission, the officer boards. The upload stamp has never
   been part of any number.

   Where the stamp DID still rule was Replace, and that was wrong for these two. Re-pull the
   approvals report for 27 July, upload it as a correction, and "Replace" would have removed
   whatever was uploaded under today's stamp instead of the 27 July approvals you meant to
   correct. So for these two, Replace now works off the dates in the file.

   Deliberately the EXACT SET of dates found in the file, never the span between the earliest
   and the latest. One mistyped year in one cell would otherwise turn "redo 27 July" into
   "delete everything between 1970 and now". With a set, a stray date can only ever clear that
   stray date -- almost always nothing at all.

   Every other report keeps the stamp, because a loan APPLICATIONS report pulled on 27 July
   legitimately contains applications dated in June: the dates inside cannot say which report a
   row belongs to, so the person uploading has to. */
export const DATA_DATED = {
  received_payments: { col: 'paid_at' },
  loans: { byStage: { approved: 'approved_date', disbursed: 'disb_date' } },
};
export function dataDateColumn(table, stage) {
  const d = DATA_DATED[table];
  if (!d) return null;
  if (d.col) return d.col;
  return (d.byStage && d.byStage[String(stage || '')]) || null;
}
/* "i do not upload disbursment sheet, remove it in uploads. i only upload approved/
   proceseessed, use it everywhere necesary for loan approvals and disb dates" -- dropped from
   the Upload page's stage picker (public/upload.html); refused here too, in case an old saved
   link still names one. The IN-APP Disburse button (managerDisburse, loan-core.js -- a
   different code path entirely) still writes these same stages when it is used: this blocks
   only the upload sheet. */
export const LOAN_UPLOAD_STAGES_REMOVED = new Set(['pending_disb', 'disbursed']);
/** The distinct dates this file is actually about. Blank and unreadable dates are dropped:
    a row with no date of its own belongs to no day, so it can neither be replaced by date nor
    take a day down with it -- it is simply added. */
export function datesInFile(records, col) {
  const seen = new Set();
  for (const r of records) {
    const v = String(r[col] == null ? '' : r[col]).slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) seen.add(v);
  }
  return [...seen].sort();
}
/* One report is one day, or a few. A file claiming hundreds of distinct days is not a report
   being corrected -- it is a whole history, or a column of rubbish being read as dates, and
   turning that into a delete is not a risk worth taking. Append still works; only Replace
   stops, and it says why. */
export const MAX_REPLACE_DATES = 62;

/* =====================================================================================
   ONE LOAN, ONE ROW -- EVEN WHEN ITS PAPERWORK GROWS UP BETWEEN UPLOADS.

     "Replacing sales works but appending doesnt update"

   A loan's row is keyed on its own identity: LOAN ID, else DOCKET#, else track + name +
   phone (loanId in importers.js). That key is computed FROM THE FILE -- and the same loan
   does not carry the same identity papers all its life. An application-stage export has no
   LOAN ID column (the ID is assigned at approval), so the loan went in under its docket or
   its name; the approvals export then arrives with a LOAN ID, computes a DIFFERENT key, and
   the upsert -- which can only match keys -- INSERTS A TWIN instead of moving the row it was
   meant to update. Append after append, the pipeline filled with loans that were both
   "awaiting approval" and "approved", and corrections landed on neither. Replace looked like
   it worked because it deletes the day wholesale before writing, twins and all.

   So before the write, each incoming loan is checked against what the pipeline already
   holds, by every identity it has:

     LOAN ID        exact, when both sides have one
     DOCKET#        exact, when both sides have one
     track+name     with the phone lenient -- equal, or missing on either side, because the
                    phone itself was being dropped by a header mismatch until today, so the
                    stored twin often has no phone through no fault of the file

   A match means "this row IS that loan": the incoming record takes the existing row's id, and
   the upsert becomes the update it was always meant to be. When one incoming loan matches
   SEVERAL existing rows under its strong identities (the twins earlier appends already made),
   the extras are provably the same loan filed twice -- they are removed, and the count is
   reported. The lenient triple never deletes anything; it only redirects the update.

   POSTGRES: three chunked keyed reads per slice (400 keys a request), only over the values
   this file actually carries, plus one delete only when twins exist. Upload-time cost only --
   no read path changes. */
/* =====================================================================================
   A NOTICE BELONGS TO THE TEAM THE REGISTER SAYS, IN THE REGISTRY'S SPELLING.
   =====================================================================================
   "i want to upload the existing demand notices so they go to their current teams and any
    legal assigned to that team gets his previous demands automatic"
   -- and then, when the first upload re-filed a KIJICHI notice under the team today's deck
   gave the customer: "the demand importer misworked ... team moved from kijichi to msamvu".

   The register's Team column IS the current team: it is what the legal unit maintains. So a
   notice is filed under the team the sheet says, under the registry's own spelling of it so
   the exact-case team filters find it ("TENGERU- USARIVER" on the sheet is the registry's
   "TENGERU-USARIVER": spacing and punctuation are typing, not identity). A team the registry
   has never heard of is kept as written and NAMED in the upload's answer, because nobody is
   scoped to see it. The defaulter deck is not consulted: a customer who moved on the deck
   keeps the team the register gives them until the register says otherwise.

   One read, on this one rare upload only (the registry) -- the daily decks and the call app
   are untouched. A re-upload is an upsert on the notice's own Kumb.Na. (importers.js
   noticeRowId): the rows in the file overwrite their earlier copies, team included; rows not
   in the file, and notices issued in the app, are never touched. Exported for the tests. */
export async function placeNoticesOnSheetTeams(db, records) {
  const K = v => String(v == null ? '' : v).trim().toUpperCase();
  const T = v => K(v).replace(/[^A-Z0-9]/g, '');
  const out = { records, filed: 0, respelled: 0, unknown: [] };
  if (!records.length) return out;
  const registry = await fetchAll(() => db.from('teams').select('team'));
  const spelling = new Map(registry.map(t => [T(t.team), t.team]));
  const unknown = new Set();
  out.records = records.map(r => {
    const reg = spelling.get(T(r.team));
    if (reg) {
      out.filed++;
      if (reg === r.team) return r;
      out.respelled++;
      return { ...r, team: reg };
    }
    if (r.team) unknown.add(r.team);
    return r;
  });
  out.unknown = [...unknown].sort();
  return out;
}

/* REPLACE BY REF NO -- "what i upload should replace the existing without deleting new ones
   like there is 1 2 3 4 5 and i reupload 1 2 3 then go overwrite demand 1 2 3 without deleting
   4 5" / "all the columns could go wrong so replace by ref no" / "the whole column data".
   Before the file's rows are written, every notice that an EARLIER UPLOAD filed for a customer
   in this file, OR under a Kumb.Na. in this file, is removed, so the file's row -- every column
   of it -- is what stands. Both keys, because either can be the corrected column: a notice
   filed earlier under the wrong REF NO is found by its Kumb.Na., one filed under the wrong
   Kumb.Na. by its REF NO. Matching on REF NO alone left the first kind standing, and the write
   then hit the table's one-row-per-Kumb.Na. index: "duplicate key value violates unique
   constraint idx_demand_notice_id". Customers and Kumb.Na. the file does not mention keep
   theirs; notices issued in the app carry no upload stamp and are never touched -- a file line
   carrying a Kumb.Na. the app issued is left out and named (appHeld), the app's row being
   somebody's work; rows this same upload wrote a slice ago (the same batch) are kept, so a
   customer split across two slices does not lose a line. Chunked, this rare upload only. */
export async function replaceNoticesByRef(db, records, batch) {
  const S = v => String(v == null ? '' : v).trim();
  const refs = [...new Set(records.map(r => S(r.ref)).filter(Boolean))];
  const kumbs = [...new Set(records.map(r => S(r.notice_id)).filter(Boolean))];
  const appHeld = new Set();
  let removed = 0;
  for (const [column, keys] of [['ref', refs], ['notice_id', kumbs]]) {
    for (let i = 0; i < keys.length; i += 400) {
      const chunk = keys.slice(i, i + 400);
      const { data: hits, error: rErr } = await db.from('demand_notices').select('id, notice_id, upload_batch').in(column, chunk);
      if (rErr) throw new Error('Could not read the earlier uploaded notices: ' + rErr.message);
      let mine = 0;
      for (const h of hits || []) {
        if (h.upload_batch == null) { if (column === 'notice_id') appHeld.add(S(h.notice_id)); continue; }
        if (batch && h.upload_batch === batch) continue;
        mine++;
      }
      if (!mine) continue;
      let d = db.from('demand_notices').delete().not('upload_batch', 'is', null).in(column, chunk);
      if (batch) d = d.neq('upload_batch', batch);
      const { error } = await d;
      if (error) throw new Error('Could not replace the earlier uploaded notices: ' + error.message);
      removed += mine;
    }
  }
  return { removed, appHeld: [...appHeld].sort(),
    records: appHeld.size ? records.filter(r => !appHeld.has(S(r.notice_id))) : records };
}

/* ONE KUMB.NA. ON TWO CUSTOMERS' LINES: the table keeps one row per Kumb.Na., so only the file's
   last line is written (dedupeByKey). Named, so the register gets corrected rather than one
   customer silently losing their notice. */
export function noticeKumbClashes(records) {
  const S = v => String(v == null ? '' : v).trim();
  const by = new Map();
  for (const r of records) {
    const k = S(r.notice_id).toUpperCase();
    if (!k) continue;
    if (!by.has(k)) by.set(k, { kumb: S(r.notice_id), refs: new Set() });
    by.get(k).refs.add(S(r.ref));
  }
  return [...by.values()].filter(x => x.refs.size > 1).map(x => `${x.kumb}: ${[...x.refs].join(' & ')}`);
}

export async function reconcileLoanIds(db, records) {
  if (!records.length) return { records, relinked: 0, merged: 0 };
  const T = v => String(v == null ? '' : v).trim().toUpperCase();
  const cols = 'id, loan_id, docket_no, track_no, full_name, contact';
  const existing = []; const seenIds = new Set();
  const pull = async (col, vals) => {
    const list = [...new Set(vals.filter(Boolean))];
    for (let i = 0; i < list.length; i += 400) {
      const { data, error } = await runQuery(() =>
        db.from('loans').select(cols).in(col, list.slice(i, i + 400)));
      if (error) throw new Error('Could not check for already-known loans: ' + error.message);
      for (const r of (data || [])) if (!seenIds.has(r.id)) { seenIds.add(r.id); existing.push(r); }
    }
  };
  await pull('loan_id', records.map(r => r.loan_id));
  await pull('docket_no', records.map(r => r.docket_no));
  await pull('full_name', records.map(r => r.full_name));

  /* A DOCKET IS THE CUSTOMER'S, NOT THE LOAN'S. The LOAN ID is the docket's digits with the
     track number on the end (5-221-81653 -> 5221816532, 5221816534), so a repeat borrower's
     second, third and fourth loans all carry the one docket. Matching on the docket alone made
     every one of them "the same loan": an approvals file carrying the customer's new loan found
     their previous loan by its docket, took that row as the keeper, and the upsert then wrote
     the new loan OVER the old one -- the earlier sale silently gone from its week, from the
     audit's cohorts and from the fraud look-up. One disbursed-loans export alone had 5,705
     dockets carrying more than one loan.
     The docket identifies a loan only on the rows that have NO LOAN ID yet (an application
     filed before approval, the case this reconciliation exists for), and only on the same
     track: a track that differs is the customer's other loan. */
  const byLoanId = new Map(), byDocket = new Map(), byName = new Map();
  for (const e of existing) {
    if (T(e.loan_id)) byLoanId.set(T(e.loan_id), e);
    else if (T(e.docket_no)) {
      const k = T(e.docket_no);
      if (!byDocket.has(k)) byDocket.set(k, []);
      byDocket.get(k).push(e);
    }
    if (T(e.full_name)) {
      const k = T(e.full_name);
      if (!byName.has(k)) byName.set(k, []);
      byName.get(k).push(e);
    }
  }
  const sameTrack = (e, r) => !T(e.track_no) || !T(r.track_no) || T(e.track_no) === T(r.track_no);

  let relinked = 0; const twinIds = new Set();
  const out = records.map(r => {
    // Strong identities first, in the same order loanId itself prefers them.
    const strong = [];
    if (T(r.loan_id) && byLoanId.has(T(r.loan_id))) strong.push(byLoanId.get(T(r.loan_id)));
    if (T(r.docket_no)) {
      const app = (byDocket.get(T(r.docket_no)) || []).find(e => sameTrack(e, r));
      if (app) strong.push(app);
    }
    let keeper = strong[0] || null;
    if (!keeper && T(r.full_name) && T(r.track_no)) {
      keeper = (byName.get(T(r.full_name)) || []).find(e => T(e.track_no) === T(r.track_no)
        && (!T(e.contact) || !T(r.contact) || T(e.contact) === T(r.contact))) || null;
    }
    if (!keeper) return r;
    // Two DIFFERENT existing rows both carrying this loan's papers are the same loan twice.
    for (const s of strong) if (s.id !== keeper.id) twinIds.add(s.id);
    if (keeper.id === r.id) return r;
    relinked++;
    return { ...r, id: keeper.id };
  });

  if (twinIds.size) {
    const gone = [...twinIds];
    for (let i = 0; i < gone.length; i += 400) {
      const { error } = await runQuery(() => db.from('loans').delete().in('id', gone.slice(i, i + 400)));
      if (error) throw new Error('Could not merge duplicate loan rows: ' + error.message);
    }
  }
  return { records: out, relinked, merged: twinIds.size };
}

/** REPLACE ALL FOR THIS DAY. This is the only code in the system that deletes anybody's
    figures, so every path out of it is deliberate:
      - Not replacing? Touch nothing.
      - Approvals / received payments? Clear exactly the days found in the file, and no others.
        A file with no readable dates, or one claiming more days than any real report covers,
        is REFUSED rather than guessed at -- refusing costs someone a second upload, guessing
        costs them their records.
      - Everything else? Clear that report's own stamp, one pipeline stage at a time.
      - Tables people also type into inside the app? Never take a row that did not arrive in an
        upload.
    Takes the database as an argument so the deletes can be watched in a test. */
export async function runReplace(db, table, plan, records) {
  if (!plan || !plan.replace) return { replaced: 0, replacedDates: null };
  let replacedDates = null;
  if (plan.dateCol) {
    replacedDates = datesInFile(records, plan.dateCol);
    if (!replacedDates.length) {
      const e = new Error('This file has no readable dates in its "' + plan.dateCol.replace(/_/g, ' ')
        + '" column, so there is no day to replace. Upload it with "Ongeza / Append" instead, or check the file.');
      e.status = 400; throw e;
    }
    if (replacedDates.length > MAX_REPLACE_DATES) {
      const e = new Error('This file covers ' + replacedDates.length + ' different days ('
        + replacedDates[0] + ' to ' + replacedDates[replacedDates.length - 1]
        + '). That is too much history to replace in one go — it usually means the wrong column is being read as a date. '
        + 'Upload it with "Ongeza / Append", or split it into single days.');
      e.status = 400; throw e;
    }
  }
  let q = db.from(table).delete();
  for (const [k, v] of Object.entries(plan.scope)) q = q.eq(k, v);
  if (replacedDates) q = q.in(plan.dateCol, replacedDates);
  // Never take what a person typed in the app.
  if (plan.uploadedOnly) q = q.not('upload_batch', 'is', null);
  const { data: gone, error: delErr } = await q.select('id');
  if (delErr) throw new Error('Could not clear the previous report for that date: ' + delErr.message);
  return { replaced: (gone || []).length, replacedDates };
}

/** TWO ROWS IN ONE FILE CANNOT CLAIM THE SAME KEY.
 *
 *  Postgres will not let one statement update the same row twice:
 *    ON CONFLICT DO UPDATE command cannot affect row a second time
 *  It does not skip the second row -- it refuses the WHOLE upload, and the message names no
 *  file, no column and no customer. Somebody holding a year of history has nothing to act on.
 *
 *  A v1 comment export genuinely contains duplicates: the same sentence about the same customer
 *  at the same minute, because the sheet was exported twice or a row was copied down. commentId
 *  hashes exactly those fields, so those rows share an id BY DESIGN -- which is what makes
 *  re-uploading a half-loaded history collapse instead of double. The identity that protects
 *  the second upload is what broke the first.
 *
 *  Sending it once is all that was ever meant. THE LAST OCCURRENCE WINS, matching what a
 *  re-upload does: later in the file is later in time, so the file's own last word stands.
 *
 *  Rows with no key are left alone rather than dropped -- the upsert will then fail on its own
 *  terms, which is a more honest error than quietly discarding somebody's rows here.
 */
export function dedupeByKey(records, key) {
  const seen = new Map();
  let collapsed = 0;
  for (const r of records) {
    const k = r == null ? null : r[key];
    if (k == null || k === '') continue;
    if (seen.has(String(k))) collapsed++;
    seen.set(String(k), r);
  }
  if (!collapsed) return { records, collapsed: 0 };
  return { records: records.filter(r => r == null || r[key] == null || r[key] === '' || seen.get(String(r[key])) === r), collapsed };
}

export function stampPlan(table, meta = {}, nowMs = Date.now()) {
  if (!STAMPED_TABLES.has(table)) {
    return { stamped: false, uploadDate: null, replace: false, scope: {}, uploadedOnly: false };
  }
  // Free-form on purpose: yesterday's report can be re-done today without pretending it is
  // today's. Defaults to today on the EAT clock, not the server's UTC one.
  const uploadDate = /^\d{4}-\d{2}-\d{2}$/.test(String(meta.uploadDate || ''))
    ? String(meta.uploadDate)
    : new Date(nowMs + 3 * 3600 * 1000).toISOString().slice(0, 10);
  /* THE COMMENT LOG IS ONLY EVER ADDED TO (owner, 29 Dec 2026: "Don't allow removing comment bro!"): "Replace all" would take that day's uploaded comments away, so for comments it is an append. */
  const replace = String(meta.mode || '').toLowerCase() === 'replace' && table !== 'followup_comments';
  // The pipeline is uploaded one stage at a time, so replacing the 27th's APPROVED report must
  // not take the 27th's Assigned report with it.
  const scope = {};
  if (table === 'loans' && meta.stage) scope.stage = meta.stage;
  // Approvals and received payments are matched on the dates in the file (filled in later, once
  // the file has been read). Everything else is matched on the stamp the uploader chose.
  const dateCol = dataDateColumn(table, meta.stage);
  if (!dateCol) scope.upload_date = uploadDate;
  /* AN APPLICATION-STAGE FILE IS THE WHOLE LIST FOR ITS DAY, so two uploads of the same
     stage under the same date cannot both be true -- the second IS the day, corrected.

       "when i reupload unassigned and assessed apps by append but same date, i need that
        action not to merge with existing but replace that single date data"

     Append used to merge here: a loan in both files updated in place (they share an
     identity-derived id), but a loan REMOVED from the corrected file lingered under that
     date, invisible to the person who had just uploaded what they believed was the whole
     truth. So for the un-dated pipeline stages (unassigned, unassessed, assessed, assigned
     -- everything without its own date column), re-uploading a date REDOES that date, in
     either mode. The delete is scoped to this stage AND this upload date: other days, and
     the same day's other stages, are untouched. The dated stages (approved, disbursed)
     keep the append/replace choice, because appending genuinely means "add more days"
     there. */
  const sameDayRedo = table === 'loans' && !dateCol && !replace;
  return { stamped: true, uploadDate, replace: replace || sameDayRedo, sameDayRedo, scope, dateCol,
           uploadedOnly: APP_WRITABLE_TABLES.has(table) };
}

/** WHICH SLICE OF THE FILE IS THIS?
 *
 *  A thirty-thousand row deck cannot be relied on to finish inside the sixty seconds the hosting
 *  platform allows a function, and on a database having a bad morning it certainly cannot. It
 *  failed two ways depending on how the writes were sized -- "canceling statement due to
 *  statement timeout" if the chunks were large, HTTP 504 if there were so many small ones that
 *  the whole function outran its clock. Sizing the writes can only find a point between those
 *  two; it cannot remove them. Sending less per request can.
 *
 *  So the upload page sends the file in slices, each its own request with its own sixty seconds,
 *  and tells the server which slice this is:
 *
 *    id     ONE uuid for the WHOLE file, generated by the page. Every slice is stamped with it,
 *           so all of them belong to ONE upload batch. THIS IS THE PART THAT MATTERS: the
 *           readers keep the latest batch of the latest date and discard the rest, so a file
 *           that arrived as twelve batches would be read as a TWELFTH of itself -- every figure
 *           quietly too low, and nothing on any screen to say so.
 *    index  0-based. Replace-that-date runs on the FIRST slice only, or slice two would delete
 *           slice one and a replaced file would keep only its final slice.
 *    total  how many there are. The follow-up list is rebuilt, and the phones' data stamp moved,
 *           on the LAST slice only -- rebuilding against slice one of twelve would read
 *           "the deck no longer names them" as true of eleven twelfths of the book.
 *
 *  NO `part` AT ALL means a file small enough to send whole, and everything behaves exactly as
 *  it always did: one slice, first and last at once, and a batch id of the server's own making.
 *
 *  The id is VALIDATED rather than trusted, because upload_batch is a uuid column and a
 *  malformed one fails the write with a message about syntax rather than about the file. An
 *  unusable id falls back to null, and the caller mints a fresh uuid -- worse, because it splits
 *  the batch, but not an error. It cannot happen from our own page.
 *
 *  Pure, so the decision is testable without a database -- the route only carries it out. */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function partPlan(part) {
  if (!part) return { index: 0, total: 1, isFirst: true, isLast: true, batch: null };
  const index = Math.max(0, parseInt(part.index, 10) || 0);
  const total = Math.max(1, parseInt(part.total, 10) || 1);
  return {
    index,
    total,
    isFirst: index === 0,
    // >= rather than ===, so a total that arrives smaller than the index still finishes the
    // upload rather than leaving the working list un-rebuilt for ever.
    isLast: index >= total - 1,
    batch: UUID_RE.test(String(part.id || '')) ? String(part.id) : null,
  };
}

/* THE DAY THE FILE IS BEING UPLOADED, as a date key (East Africa). The upload page names it in meta.uploadDate;
   without it the server's own clock is read in East Africa time. One definition, for the two reports whose dates are
   about the days near it (the approved loans, the received payments): a file that gives the reader no evidence of
   its own is read the way that puts its dates nearest this day. */
function uploadDayKey_(meta) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String((meta && meta.uploadDate) || ''))
    ? String(meta.uploadDate)
    : new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);
}
/* The answer's own words for which way round a sheet's dates were read, and WHICH RULE DECIDED when it was not
   the file's own evidence (paymentsDateOrder's `by`). */
function dateOrderWords_(o) {
  if (o.dayFirst === null) return 'assumed day/month (the file gave no clue either way -- if these are American dates, check a few)';
  const w = o.dayFirst ? 'day/month' : 'month/day';
  if (o.by === 'span') return w + ', because that keeps the file\'s dates in the tightest stretch of days';
  if (o.by === 'upload day') return w + ', because that puts the file\'s dates nearest the day it was uploaded';
  return w + ', as the file itself showed';
}

export default withApi(async (req) => {
  if (req.method !== 'POST') { const e = new Error('Method not allowed'); e.status = 405; throw e; }
  return runUpload(req.body || {}, async code => {
    // Uploading is a system-side act, so it closes with the rest of the system. An admin
    // still gets through -- somebody has to be able to load the day's files either way.
    const user = await gatedUser(code);
    if (!(await can(user, 'upload'))) { const e = new Error('Upload permission is required for your access code.'); e.status = 403; throw e; }
    return user;
  });
});

/** ONE UPLOAD, WHOEVER SENT IT. The page (above) and the other application (api/ingest.js) both
    come through here, so a report means the same thing whichever door it arrived by.
      whoIs(code)   answers the user this runs as, or throws. Each door has its own check.
      opts.rowId    record -> a fixed uuid for that row. Given, a row already stored is left
                    alone, so the same rows sent twice are stored once. The page does not pass
                    it, and its writes are exactly what they were. No reads either way. */
export async function runUpload(body, whoIs, opts = {}) {
  /* The clock starts HERE, not after the write, because the platform's sixty seconds started
     here too. See the note on UPLOAD_BUDGET_MS: the write is waited for whatever it costs, and
     the housekeeping that follows it gets whatever is left. */
  const clock = uploadClock(Date.now());
  /* A BIG FILE IS SEVERAL REQUESTS NOW, NOT ONE.
   *
   * A thirty-thousand row deck cannot be relied on to finish inside the sixty seconds the
   * hosting platform allows a function, and on a database having a bad morning it certainly
   * cannot. It failed two ways depending on how the writes were sized -- "canceling statement
   * due to statement timeout" if the chunks were large, HTTP 504 if there were so many small
   * ones that the whole function outran its clock. Sizing the writes can only ever find a point
   * between those two; it cannot remove them.
   *
   * So the PAGE sends the file in slices, and each slice is its own request with its own sixty
   * seconds. `part` carries what the server cannot work out for itself:
   *
   *   id     one uuid for the WHOLE file, generated by the page. Every slice is stamped with
   *          it, so all of them belong to ONE upload batch. THIS IS THE PART THAT MATTERS:
   *          the readers keep the latest batch of the latest date and discard the rest, so a
   *          file that arrived as twelve batches would be read as a twelfth of itself, with
   *          every figure quietly too low and nothing on screen to say so.
   *   index  0-based. Replace-that-date runs on the FIRST slice only -- otherwise slice two
   *          would delete slice one.
   *   total  how many there are. The follow-up list is rebuilt, and the phones' data stamp
   *          moved, on the LAST slice only, when the deck is actually complete.
   *
   * A file small enough to fit in one request sends no `part` at all and behaves exactly as it
   * always did -- which is what keeps every existing test honest.
   *
   * IF IT STOPS HALF WAY, the slices already in share one batch stamp with each other and the
   * upload is simply incomplete. Sending the file again writes a NEW batch, and the batch rule
   * supersedes the incomplete one whole. That is the same protection a re-upload has always
   * had, working for a case it was not designed for. */
  const { code, type, meta: metaIn = {}, rows, part = null } = body;
  /* THE DATE DECIDES THE WEEKDAY. ALWAYS.

       "remove the day thing since am choosing calender already -- its mixing me, am finding
        Monday always. I might disturb Mondays data while I always find todays date."

     The weekday used to be its own dropdown beside the date, defaulting to Monday. Two ways
     of saying the same thing, and the moment they disagreed the deck was filed under the
     wrong day: Tuesday's book stamped MON would overwrite Monday's recovery pairing and be
     invisible under Tuesday. It could not be caught by eye, because both boxes looked
     deliberate.

     So a defaulter upload's weekday is now DERIVED from the date the person chose, on the
     server, whatever any client sends -- one fact, one place, no way to disagree. A file
     dated 18/08 is a Tuesday deck because the 18th of August IS a Tuesday. */
  const DEFAULTER_TYPES = new Set(['defaulters-current', 'defaulters-initial', 'defaulters-summary']);
  const derivedWd = DEFAULTER_TYPES.has(type) ? weekdayOfKey(metaIn && metaIn.date) : null;
  const meta = derivedWd ? { ...metaIn, weekday: derivedWd } : metaIn;
  const { index: partIndex, total: partTotal, isFirst: isFirstPart, isLast: isLastPart,
          batch: partBatch } = partPlan(part);
  const user = await whoIs(code);
  if (!Array.isArray(rows) || rows.length < 2) { const e = new Error('No data rows found in the file.'); e.status = 400; throw e; }

  let table, records, commentsOrder = null, loansOrder, defaultersOrder = null, sheetOrder = null, teamsDroppedCols = null;
  let loansRelinked = 0, loansMerged = 0, receivedAbnormal = 0, receivedStep = 0, noticePlace = null, noticeCleared = null, noticeClash = [];
  switch (type) {
    case 'defaulters-current':
    case 'defaulters-initial':
      if (!meta.date) { const e = new Error('A date is required for a Defaulters upload — the weekday is read from it.'); e.status = 400; throw e; }
      table = 'defaulter_snapshots';
      /* WHICH WAY ROUND THE DECK WRITES ITS DATES is read off the deck itself (importers.js,
         defaultersDateOrder), once, and told in the answer. Pure arithmetic over rows already in
         hand: no read, no write. */
      defaultersOrder = defaultersDateOrder(rows);
      records = importDefaulters(rows, { snapshotType: type === 'defaulters-initial' ? 'initial' : 'current', weekday: meta.weekday, snapshotDate: meta.date,
        dateOrder: defaultersOrder });
      break;
    case 'expected-today':
    case 'expected-tomorrow':
    case 'expected-yesterday':
    case 'expected-initial':
      if (!meta.date) { const e = new Error('date is required for an Expected upload.'); e.status = 400; throw e; }
      table = 'repayment_snapshots';
      sheetOrder = expectedDateOrder(rows);            // which way round the file writes its dates: read off the file (Part 85)
      records = importExpected(rows, { snapshotType: type.replace('expected-', ''), snapshotDate: meta.date, dateOrder: sheetOrder });
      break;
    /* A DAY WITHOUT ITS CUSTOMERS. The company's own summary sheet -- money per team, no
       names -- for the mornings the full export was missed. It goes to its own table, shaped
       like what the totals functions already return, so the batch rule decides between a
       summary and a list exactly as it decides between two lists: the later upload wins. The
       customer lists are untouched, so the phone, the follow-up tab and the rotation go on
       reading them whatever the reports are using. */
    case 'expected-summary':
      if (!meta.date) { const e = new Error('date is required for an Expected summary.'); e.status = 400; throw e; }
      table = 'snapshot_summaries';
      records = importExpectedSummary(rows, {
        snapshotType: String(meta.expectedType || 'today').toLowerCase(), snapshotDate: meta.date });
      break;
    case 'defaulters-summary':
      if (!meta.date) { const e = new Error('A date is required for a Defaulters summary — the weekday is read from it, and recovery is only honest when an initial deck is compared against the current deck of the SAME weekday.'); e.status = 400; throw e; }
      if (meta.defType !== 'initial' && meta.defType !== 'current') { const e = new Error('Choose Initial or Current for a Defaulters summary.'); e.status = 400; throw e; }
      table = 'snapshot_summaries';
      records = importDefaulterSummary(rows, {
        snapshotType: meta.defType, snapshotDate: meta.date, weekday: meta.weekday });
      break;
    case 'followup':
      table = 'followup_status';
      sheetOrder = followupDateOrder(rows);            // the Follow-up list shows Disb date / Last trans from this table (Part 85)
      records = importFollowup(rows, { dateOrder: sheetOrder });
      break;
    case 'comments':
      table = 'followup_comments';
      records = importComments(rows);
      commentsOrder = commentsDateOrder(rows);
      break;
    case 'loans':
      if (!meta.stage) { const e = new Error('stage is required for a loan-pipeline upload.'); e.status = 400; throw e; }
      if (LOAN_UPLOAD_STAGES_REMOVED.has(meta.stage)) {   // see the constant's own note
        const e = new Error('Sheet hii haikubaliwi tena kwa upload: idhinishwa/iliyoshughulikiwa (Approved/Processed) ndiyo inayotumika kila mahali. '
          + '/ This sheet is no longer accepted by upload: Approved/Processed is used everywhere now.');
        e.status = 400; throw e;
      }
      table = 'loans';
      /* The whole APPROVED DATE column decides its own order, once, and the answer is reported
         below -- reading a date column the wrong way round moves a report by months and looks
         entirely reasonable in the result. */
      /* And when the column offers no evidence at all -- one day's report, every value the
         same "9/1/2026" -- the day it is being uploaded decides which way round it reads:
         a report uploaded on the second of September is about the first of September, not
         the ninth of January. See nearestToDayIsDayFirst. */
      loansOrder = loansDateOrder(rows, uploadDayKey_(meta));
      records = importLoans(rows, meta.stage, loansOrder);
      /* A loan whose paperwork grew a LOAN ID since its last upload must UPDATE its row, not
         sit beside it as a twin -- see reconcileLoanIds above. */
      {
        const rec = await reconcileLoanIds(supabase, records);
        records = rec.records; loansRelinked = rec.relinked; loansMerged = rec.merged;
      }
      break;
    case 'teams':
      table = 'teams';
      records = importTeams(rows);
      /* ONE READ OF THE TEAMS TABLE DOES TWO JOBS. It used to be a `limit(1)` probe for the
         column list; the table is under a hundred rows, so reading it whole costs the same one
         trip and also answers the second question below -- which spelling of each team already
         exists. Two answers, one journey. */
      {
        const existing = await fetchAll(() => supabase.from('teams').select('*'));

        /* COLUMNS A DATABASE HAS NOT GOT YET ARE DROPPED, NOT SENT. The leaders sheet carries
           region, zone and a phone per role, all added by 2026-08-09-team-contacts.sql -- and
           migrations here are run by hand. Sending a column that does not exist fails the WHOLE
           file, so an admin who had not yet pasted that SQL would find the leaders upload broken
           with an error naming a column they never asked about. Same guard saveTeam has.

           BUT IT USED TO DROP THEM IN SILENCE, and that is how "why didnt even the ids update"
           happens: a column is read correctly out of the sheet, thrown away here because the
           database has not got it, and the upload reports a cheerful success. The names of what
           was dropped are now carried back and said out loud. */
        const known = existing.length ? Object.keys(existing[0]) : null;
        if (known) {
          const dropped = new Set();
          records = records.map(r => {
            const out = {};
            for (const k of Object.keys(r)) {
              if (known.includes(k)) out[k] = r[k];
              else dropped.add(k);
            }
            return out;
          });
          teamsDroppedCols = [...dropped];
        }

        /* A TEAM IS NOT CREATED TWICE BECAUSE OF ITS CAPITAL LETTERS.

             "i deleted / merged TUNDURU into Tunduru but i still see it"

           importTeams upper-cases every name (normTeam), and `teams.team` is the primary key,
           which Postgres compares exactly. So a sheet saying "Tunduru" upserts a SECOND row
           called "TUNDURU" beside the one that is already there -- and the merge the admin had
           just done is undone by the next upload of the same sheet.

           Matched case-insensitively against what is already stored, and filed under the
           spelling the database already uses. A genuinely new team still arrives as written. */
        const bySpelling = new Map(existing.map(t => [String(t.team || '').toUpperCase(), t.team]));
        records = records.map(r => {
          const kept = bySpelling.get(String(r.team || '').toUpperCase());
          return kept && kept !== r.team ? { ...r, team: kept } : r;
        });
      }
      break;
    case 'received':
      table = 'received_payments';
      /* A payments file of one day, or of the first twelve days of a month, gives the reader nothing to
         decide the day/month order by: the day it is uploaded does (importers.js, paymentsDateOrder;
         handbook Part 93). Arithmetic over the rows in hand: no read, no write. */
      sheetOrder = paymentsDateOrder(rows, uploadDayKey_(meta));
      records = importReceivedPayments(rows, { dateOrder: sheetOrder });
      /* REF ID arrives with db/migrations/2026-08-10-received-ref-id.sql, and migrations here
         are run by hand. Sending a column the database has not got yet fails the WHOLE file,
         so the payments upload would break on an admin who had not pasted that SQL -- with an
         error naming a column they never asked about. Same guard the leaders sheet has. */
      {
        const probe = await supabase.from('received_payments').select('*').limit(1);
        const known = probe.data && probe.data.length ? Object.keys(probe.data[0]) : null;
        if (known) records = records.map(r => {
          const out = {};
          for (const k of Object.keys(r)) if (known.includes(k)) out[k] = r[k];
          return out;
        });
      }
      /* SAY WHAT THE RULE WILL FLAG, AT THE MOMENT OF UPLOAD.

           "I don't think uploading by appending or replacing received payments updates
            abnormal ones"

         It does -- the Abnormal screen and the dashboard tile both work irregular payments out
         from this very table -- but nothing ever SAID so, and an update that happens invisibly
         is indistinguishable from one that does not happen. The abnormal sheet is not uploaded
         any more, so this is the only receipt. One keyed settings read; the count is arithmetic
         over rows already in hand -- cheap enough to leave running on every slice of a big file,
         unlike the heavier steps below that are gated to the last one.

         COMPUTED HERE, BUT NOT WORDED HERE. `receivedAbnormal` travels back as a plain number
         (see the return below), and the sentence a person reads is built on the PAGE from the
         total of every slice's number, not from this one slice's. A file sent as one request is
         one slice, and the page's number is this one unchanged -- nothing about the ordinary
         case depends on any of this. */
      {
        const { data: st } = await supabase.from('settings').select('value').eq('key', 'ABNORMAL_STEP').maybeSingle();
        const step = st && Number(st.value) > 0 ? Number(st.value) : 500;
        receivedAbnormal = records.filter(r => isAbnormalAmount(r.amount_paid, step)).length;
        receivedStep = step;
      }
      break;
    case 'access-codes':
      table = 'access_codes';
      records = importAccessCodes(rows);
      break;
    case 'user-roles':
      table = 'roles';
      records = importUserRoles(rows);
      break;
    case 'abnormal':
      table = 'abnormal_payments';
      records = importAbnormal(rows);
      break;
    case 'complaints':
      table = 'complaints';
      records = importComplaints(rows);
      break;
    case 'restructures':
      table = 'restructures';
      records = importRestructures(rows);
      break;
    case 'demand-notices':
      table = 'demand_notices';
      records = importDemandNotices(rows);
      // Each notice under the team the register says, in the registry's spelling -- see
      // placeNoticesOnSheetTeams -- and the EARLIER uploaded notices for the file's customers
      // and Kumb.Na. cleared first, so the file's row is what stands, every column of it
      // (replaceNoticesByRef). A Kumb.Na. on two customers' lines is named (noticeKumbClashes).
      noticePlace = await placeNoticesOnSheetTeams(supabase, records);
      noticeClash = noticeKumbClashes(noticePlace.records);
      noticeCleared = await replaceNoticesByRef(supabase, noticePlace.records, partBatch);
      records = noticeCleared.records;
      break;
    case 'pmo-deductions':
      // The Google Sheets Portfolio Monitoring register (Sheet1), keyed on each row's own facts.
      table = 'pmo_deductions';
      records = importDeductions(rows);
      break;
    case 'staff-registry':
      // The STAFF_FUNDS workbook's DATABASE tab, once: HR's registry, keyed on the sheet's own IDs.
      table = 'staff_registry';
      records = importStaffRegistry(rows);
      break;
    case 'advance-requests':
      // The workbook's ADVANCE REQUESTS tab, once: keyed on each row's own facts.
      table = 'advance_requests';
      records = importAdvances(rows);
      break;
    case 'call-users': {
      // team is a FK -- pass the real list so an unknown one is nulled instead of failing.
      const { data: t } = await supabase.from('teams').select('team');
      table = 'call_users';
      records = importCallUsers(rows, (t || []).map(x => x.team));
      break;
    }
    case 'call-logs':
      table = 'call_logs';
      records = importCallLogs(rows);
      break;
    case 'settings':
      table = 'settings';
      records = importSettings(rows);
      break;
    case 'hints':
      table = 'hints';
      records = importHints(rows);
      break;
    default: {
      const e = new Error(`Unknown upload type: ${type}`); e.status = 400; throw e;
    }
  }

  // Managing who can log in is a step above ordinary uploads. Gate it on the same
  // permission that marks admins in the live system: the 'settings' tab (ADMIN/CUSTOM
  // roles) -- the same people who could edit the Access Codes sheet in Google Sheets.
  const ADMIN_TABLES = new Set(['access_codes', 'roles', 'settings', 'hints', 'call_users']);
  if (ADMIN_TABLES.has(table) && !(await can(user, 'settings'))) {
    const e = new Error('Managing access codes or roles requires the settings (admin) permission.'); e.status = 403; throw e;
  }

  if (!records.length) return { inserted: 0, table, message: 'File parsed but no valid rows were found -- check the key column (REF#, FULLNAME, etc.) is present and populated.' };

  /* A DATE THE FILE CARRIED AND NO READER COULD READ IS COUNTED OUT LOUD (importers.js, unreadableDatesOf; handbook Part 96).
     It used to be stored as an empty date, or as the moment of the upload, with nothing on the screen to say so. Arithmetic over
     the cells already in hand, from the same column lists and the same reader the importer used: no read, no write. The count
     travels home as a plain NUMBER on every slice and the page adds the slices up and builds the sentence from the file's total
     (a per-slice sentence in `message` would be the last slice's alone, as the abnormal-payments note above explains). */
  let unreadableDates = null;
  try { unreadableDates = unreadableDatesOf(type, rows, { stage: meta.stage }); }
  catch (e) { unreadableDates = null; }     // a count is housekeeping: whatever it meets, it can never fail the write that follows

  /* =====================================================================================
     A ROW THE FILE HAD AND THE SYSTEM DID NOT USE MUST BE COUNTED OUT LOUD.

       "am not yet seeing 2209728651  2-209-72865  ESTER PETER OMARY"
       "Some customers werent seen ... yet they are in the uploaded file"

     Every importer ends `.filter(x => x.ref)`, and that filter is correct -- a row with no
     reference cannot be joined to anything. What was not correct is that it happened in
     SILENCE. `inserted` has always been the count AFTER the filter, so a file of nine thousand
     customers whose reference column is spelled in a way no candidate matched reports "8,783
     rows uploaded" and looks like a clean upload. The rows are not rejected loudly; they are
     subtracted from the number you are reading.

     That is the same shape three times over now, and it is the reason this particular hunt has
     run for days: every screen was searched for a customer who may never have been written.

     So the file's own row count is compared against what came out of the importer, and any
     difference is reported with NAMES -- because "217 rows were skipped" is a statistic and
     "ESTER PETER OMARY was skipped" is an answer. It is computed from the parsed sheet already
     in memory: no extra read, no extra round trip. */
  const dataRows = rows.slice(1).filter(r => Array.isArray(r) && r.some(v => String(v == null ? '' : v).trim() !== '')).length;
  const skipped = Math.max(0, dataRows - records.length);
  let skippedNames = [];
  if (skipped) {
    /* Which ones. The importers key on the reference, so a dropped row is one whose reference
       could not be read -- name it by whatever the sheet DOES carry, so it can be found in the
       file by eye. */
    const h = {};
    (rows[0] || []).forEach((c, i) => { h[String(c == null ? '' : c).trim().toUpperCase().replace(/\s+/g, ' ')] = i; });
    const pick = (r, names) => { for (const n of names) { const i = h[n]; if (i !== undefined && String(r[i] || '').trim()) return String(r[i]).trim(); } return ''; };
    const kept = new Set(records.map(x => String(x.ref == null ? '' : x.ref).trim().toUpperCase()));
    for (const r of rows.slice(1)) {
      if (!Array.isArray(r) || !r.some(v => String(v == null ? '' : v).trim() !== '')) continue;
      /* The PMO deduction register names its reference and customer in Swahili (REF NO YA
         MTEJA, JINA LA MTEJA). Without them here every row of that file looked skipped and
         the one totals line that WAS skipped was named twelve times over as "(row with
         nothing readable in it)" -- the count was right, the names were not. */
      const ref = pick(r, REF_HEADERS.map(x => x.toUpperCase()).concat(['REF NO YA MTEJA']));
      if (ref && kept.has(ref.toUpperCase())) continue;
      const name = pick(r, ['FULLNAME', 'FULL NAME', 'CUSTOMER NAME', 'NAME', 'JINA LA MTEJA']);
      const any = pick(r, ['CUSTOMER NO', 'DOCKET#', 'DOCKET #', 'LOAN ID', 'TRACK#']);
      skippedNames.push([name, ref || any].filter(Boolean).join(' — ') || '(row with nothing readable in it)');
      if (skippedNames.length >= 12) break;
    }
  }

  // One uuid per upload, stamped across every row of it. Snapshots are append-only -- a
  // re-upload of the same date ADDS rows, never overwrites -- so without this, a corrected
  // re-upload stacked both copies into every KPI. Readers resolve latest date -> latest
  // batch within it (api/_lib/snapshots.js), so the newest upload wins while the full
  // history stays underneath.
  const SNAPSHOT_TABLES = new Set(['defaulter_snapshots', 'repayment_snapshots', 'snapshot_summaries']);
  let uploadBatch;
  if (SNAPSHOT_TABLES.has(table)) {
    uploadBatch = partBatch || randomUUID();
    records = records.map(r => ({ ...r, upload_batch: uploadBatch }));
    if (opts.rowId) records = records.map(r => ({ id: opts.rowId(r), ...r }));
  }

  /* THE UPLOAD STAMP, for the tables that accumulate.
     A loan applications report pulled on 27 July legitimately contains applications dated in
     June, so the dates INSIDE the file cannot say which report a row belongs to. The person
     uploading says: this is the report FOR this date. That handle is what makes "replace the
     27th, leave every other day alone" a thing anyone can ask for.
     The date defaults to today but is deliberately free -- yesterday's report can be re-done
     today without pretending it is today's. */
  const plan = stampPlan(table, meta);
  const { stamped, uploadDate } = plan;
  let replaced = 0;
  if (stamped) {
    uploadBatch = partBatch || randomUUID();
    records = records.map(r => ({ ...r, upload_date: uploadDate, upload_batch: uploadBatch }));
  }

  /* REPLACE RUNS ONCE, ON THE FIRST SLICE. It removes what was uploaded under that report date
     before this file is written -- so running it again on slice two would delete slice one, and
     a Replace of a big file would end up keeping only its final slice. */
  const { replaced: nReplaced, replacedDates } = isFirstPart
    ? await runReplace(supabase, table, plan, records)
    : { replaced: 0, replacedDates: null };
  replaced = nReplaced;

  // Tables that reference teams.team as a foreign key -- auto-create any team name that
  // doesn't exist yet, rather than blocking the upload. Your team list grows over time; a new
  // team's first Defaulters/Expected file shouldn't have to wait on someone remembering to
  // register it first. New teams get blank role columns (no leader assigned yet) -- fill those
  // in later via Leaders/Teams or a teams-editing screen.
  const TEAM_REF_TABLES = new Set(['defaulter_snapshots', 'repayment_snapshots', 'followup_status', 'loans',
    'followup_comments', 'snapshot_summaries']);
  let newTeams = [], stubbed = 0;
  if (TEAM_REF_TABLES.has(table)) {
    const incomingTeams = [...new Set(records.map(r => r.team).filter(Boolean))];
    if (incomingTeams.length) {
      /* THE WHOLE TEAM LIST, NOT THE NAMES THIS FILE HAPPENS TO SPELL. Under a hundred rows and
         still one round trip, and it is the only way to see that "TUNDURU" in this file is the
         "Tunduru" that already exists -- `.in()` compares exactly, so the old query answered
         "no such team" and auto-created the twin. Every record is then re-filed under the
         spelling the database already uses, so the rows land on the real team's book. */
      const { data: existingTeams, error: teamErr } = await supabase.from('teams').select('team');
      if (teamErr) throw new Error('Could not verify team names: ' + teamErr.message);
      /* Keyed on trim + uppercase, and an exact spelling wins over a twin: a registry row that
         ends in a space ("some have space after") is the SAME team as the file's trimmed
         name, and matching on case alone was auto-creating the spaceless twin beside it. */
      const bySpelling = new Map();
      for (const t of (existingTeams || [])) {
        const s = String(t.team || ''), k = s.trim().toUpperCase();
        if (!k) continue;
        if (!bySpelling.has(k) || s === k) bySpelling.set(k, s);
      }
      for (const r of records) {
        if (!r.team) continue;
        const kept = bySpelling.get(String(r.team).trim().toUpperCase());
        if (kept && kept !== r.team) r.team = kept;
      }
      const known = new Set(bySpelling.values());
      newTeams = [...new Set(records.map(r => r.team).filter(Boolean))].filter(t => !known.has(t));
      if (newTeams.length) {
        const { error: createErr } = await supabase.from('teams').insert(newTeams.map(team => ({ team })));
        if (createErr) throw new Error('Could not auto-create new team(s) (' + newTeams.join(', ') + '): ' + createErr.message);
      }
    }
  }

  // followup_status and teams are "current state per key" -- re-uploading updates in
  // place. Everything else (snapshots, loans, comments, payments) is append-only history:
  // a fresh "today" upload is a NEW today, never an overwrite of a previous one.
  // Re-uploadable "current state per key" tables. call_logs is keyed by its deterministic id
  // so a re-upload of the same history collapses instead of duplicating every call.
  // `loans` is keyed on the loan's own identity (see loanId in importers.js), which is what
  // makes the pipeline behave the way it was designed to: ONE row per loan whose stage moves.
  // As a plain insert it appended, so uploading Unassigned then Assigned then Approved for the
  // same loan made three rows, and re-uploading Approved doubled the sales figure -- with
  // nothing on screen to say so.
  /* A COMMENT HAS TO HAVE SOMEBODY TO BE ABOUT.

     followup_comments.ref is a foreign key into followup_status, so importing years of v1
     history fails outright the moment it mentions a customer who is not on today's follow-up
     list -- which, over a year of history, is most of them. Not a few rows rejected: the whole
     upload refused, with a foreign-key error nobody outside this file can act on.

     So the missing ones are created as stubs first -- ref, team and name, nothing else. This
     is the SAME stub the Calls app already creates when an officer comments on an Expected
     customer who is not a defaulter, and every screen already knows to skip them: a row with
     no status and no arrears is not a defaulter and is never counted as one. */
  if (table === 'followup_comments') {
    const refs = [...new Set(records.map(r => r.ref).filter(Boolean))];
    const known = new Set();
    // Chunked: a year of history can mention tens of thousands of customers, and a single
    // .in() with all of them is a URL no server will accept.
    for (let i = 0; i < refs.length; i += 500) {
      const { data, error } = await supabase.from('followup_status').select('ref').in('ref', refs.slice(i, i + 500));
      if (error) throw new Error('Could not check which customers already exist: ' + error.message);
      for (const r of (data || [])) known.add(String(r.ref));
    }
    const missing = refs.filter(r => !known.has(String(r)));
    if (missing.length) {
      // The name and team off the first comment that mentions them -- the only thing the file
      // knows about a customer it is only quoting.
      const first = new Map();
      for (const r of records) if (r.ref && !first.has(String(r.ref))) first.set(String(r.ref), r);
      const stubs = missing.map(ref => {
        const r = first.get(String(ref)) || {};
        return { ref, team: r.team || null, full_name: r.full_name || null };
      });
      for (let i = 0; i < stubs.length; i += 500) {
        const { error } = await supabase.from('followup_status')
          .upsert(stubs.slice(i, i + 500), { onConflict: 'ref', ignoreDuplicates: true });
        if (error) throw new Error('Could not create customer records for the comments: ' + error.message);
      }

      stubbed = stubs.length;
    }
  }

  const upsertTables = {
    followup_status: 'ref', teams: 'team', access_codes: 'code', roles: 'role',
    settings: 'key', call_users: 'user_id', call_logs: 'id', loans: 'id',
    /* Keyed on the comment's own identity (importers.js commentId), so re-uploading a history
       file that was already partly loaded collapses instead of doubling every comment in it.
       Importing years of history is never done in one clean go. */
    followup_comments: 'id',
    /* Keyed on the payment's own identity (importers.js paymentId) -- "i randomly upload
       received payments, so sometimes they are duplicate we shouldnt store duplicates". The
       copy already stored is kept (ignoreDuplicates below), the new one is not written, and
       the count sent back is what was NEW. A Replace still clears the file's days first, so a
       corrected re-upload of a day still replaces it. */
    received_payments: 'id',
    // "The abnormal table too.. and it contains duplicates too" -- importers.js abnormalId.
    abnormal_payments: 'id',
    /* Keyed on the notice's own reference (importers.js noticeRowId), so the Google Sheets
       register -- years of notices -- can be uploaded again after a correction without a
       customer being served twice on paper they only received once. */
    demand_notices: 'id',
    /* Keyed on the row's own facts (importers.js deductionRowId: the submission's timestamp,
       the customer, their reference and the staff named), so the Google Sheets register can
       be uploaded again after a correction without doubling a case. */
    pmo_deductions: 'id',
    /* The STAFF_FUNDS workbook: the registry on the sheet's own staff IDs, the advance register
       on each row's own facts (importers.js advanceRowId) -- both uploadable again. */
    staff_registry: 'id',
    advance_requests: 'id',
  };
  /* Only the other application's door gives its rows an id (api/ingest.js); the page's decks stay plain inserts. */
  if (opts.rowId) upsertTables[table] = 'id';
  /* What the key MEANS, for the sentence below -- "matched on id" tells a person nothing. */
  const keyWords = {
    pmo_deductions: 'the submission time, customer, reference and staff named together',
    staff_registry: 'the staff ID', advance_requests: 'the submission time, staff and amount together',
    received_payments: 'the transaction id (or the date, customer ref, amount, paying phone and sender together, where the sheet has no transaction id)',
    abnormal_payments: 'the transaction id (or the ref id, or the customer ref, amount, paying phone and sender together, where the sheet has neither)',
    loans: 'the loan\'s own identity', followup_comments: 'the comment\'s own identity',
    demand_notices: 'the notice reference (Kumb.Na.)',
  };

  // Hints are the one sheet that is REPLACED wholesale. A tab has MANY tips -- the reader
  // groups them into a list and rotates through it -- so 'tab' is not a key, and upserting on
  // it made Postgres refuse the whole upload the moment two rows shared a tab:
  //   ON CONFLICT DO UPDATE command cannot affect row a second time
  // The sheet is the full set of tips by definition, so deleting first is also what makes a
  // REMOVED tip actually disappear instead of lingering forever.
  if (table === 'hints') {
    const { error: delErr } = await supabase.from('hints').delete().not('tab', 'is', null);
    if (delErr) throw new Error('Could not clear the previous hints: ' + delErr.message);
  }

  // Two rows in one file cannot claim the same key -- see dedupeByKey.
  let collapsed = 0;
  if (upsertTables[table]) {
    const d = dedupeByKey(records, upsertTables[table]);
    records = d.records; collapsed = d.collapsed;
  }

  /* The two payment books are written with ignoreDuplicates: a payment already in the book
     is left alone and counted as a duplicate, never stored twice. Everything else keeps its
     behaviour: upsert corrects in place, insert appends.
     A COMMENT ALREADY IN THE LOG IS LEFT AS IT IS too (owner, 29 Dec 2026): a second upload of a comments file changes none of them. */
  const keepFirst = table === 'received_payments' || table === 'abnormal_payments' || table === 'followup_comments' || !!opts.rowId;
  // Columns this database has not got yet, left out of the write and named in the message.
  const droppedCols = [];
  /* A BLANK LAST COMMENT IN A FOLLOW-UP FILE TAKES NOTHING AWAY: those rows are written without the three comment columns, so what a customer has stays. No read is added. */
  const silent = table === 'followup_status' ? records.filter(r => !r.last_comment) : [];
  let written;
  if (silent.length) {
    written = await writeInChunks(supabase, table, silent.map(({ last_comment, comment_by, comment_at, ...r }) => r), 'ref', false, droppedCols)
      + await writeInChunks(supabase, table, records.filter(r => r.last_comment), 'ref', false, droppedCols);
  } else {
    written = await writeInChunks(supabase, table, records, upsertTables[table] || null, keepFirst, droppedCols);
  }
  const duplicates = keepFirst && table !== 'followup_comments' ? Math.max(0, records.length - written) : undefined;

  /* THE DAY'S CACHED TOTALS ARE NOW OUT OF DATE, AND THIS IS THE FIRST MOMENT ANYTHING KNOWS IT.
     One delete by primary key, on every slice, before anything else -- so from this instant that
     day is read live by every screen, whether or not the rebuild at the bottom of this function
     ever runs. It is deliberately not paired with the rebuild: see the note in snapshot-totals.js
     for why unmarking first and building later is what makes a stale figure impossible rather
     than merely unlikely. Never fatal; on a database without the tables it does nothing. */
  const deckKind = deckKindOfTable(table);
  if (deckKind && meta.date) { try { await unmarkDeckTotals(supabase, deckKind, meta.date); } catch (e) { /* reads live */ } }

  /* THE FIGURES ON EVERY PHONE ARE NOW OUT OF DATE, AND ONLY THIS CODE KNOWS IT.
     The performance strip is worked out from the whole book, so it is far too expensive to
     recompute on a timer for two hundred officers. It was therefore refreshed a quarter of an
     hour after the fact at best -- which is a long time to stand in front of a manager holding
     a phone that still shows this morning.
     One line moved here instead: the moment anything is uploaded, the stamp changes, every
     phone's next routine sync sees a different value, and only then does it ask for new
     figures. Cost when nothing is uploaded: nothing at all.
     Deliberately not fatal. An upload that WORKED must not be reported as failed because a
     bookkeeping stamp did not save. */
  // On the LAST slice only. Moving the stamp half way through would send two hundred phones to
  // fetch figures built on a file that is not all there yet.
  // NOT ON THE CLOCK, same reasoning as unmarkDeckTotals above: one write, by primary key, to a
  // table of a handful of rows -- the cheapest write in this whole function, not the kind of
  // step the budget exists to guard. Gating it behind isLastPart already keeps it to once per
  // upload rather than once per slice, which is what made the retire and the sweep below worth
  // a clock check; this has nothing left to save by adding one.
  if (isLastPart) {
    try {
      await supabase.from('settings')
        .upsert({ key: 'DATA_VERSION', value: String(Date.now()) }, { onConflict: 'key' });
    } catch (e) { /* the data is in; the phones will catch up on their own schedule */ }
  }

  // The CURRENT defaulter deck is also the officers' working list. The phone's Def/Exp/Chr
  // tabs and the portal's Followup tab both read followup_status, which only a separate
  // "Defaulters Followup" upload ever filled -- so uploading the deck left every officer
  // staring at an empty app, with nothing to say why. The live system rebuilt that list from
  // the deck automatically; this restores it.
  //
  // It MERGES rather than replaces: fu_status, promise_date, promise_amt and the last
  // comment are what officers typed and must survive an upload. Only the figures that come
  // from the deck are refreshed.
  /* LEO AND KESHO SHOWING THE SAME PEOPLE.
     Kesho is the sheet dated tomorrow; where none exists it falls back to the older
     "Expected - Tomorrow" upload type, which by the live system's convention is stamped with
     TODAY's date. Both readings are correct -- but if the SAME file is uploaded under both
     Today and Tomorrow for one date, the two tabs resolve to the same customers and officers
     work one list twice while the other day goes uncalled.
     The system cannot tell which of the two was the mistake, so it does not guess: it says
     what it found, at the moment it can still be undone.

     DIAGNOSTIC ONLY, so it belongs beside the other optional steps in this function -- the
     gated retire, the sweep, the deck-totals build -- and it used to be the one exception to
     their pattern, with no isLastPart guard and no clock check at all.

     ON EVERY SLICE was wrong twice over. It cost a round trip on every slice of a file over
     UPLOAD_SLICE_ROWS, for an answer nobody reads until the upload is done -- there is nothing
     meaningful to compare before the file is complete. And the ONE comparison that runs on the
     last slice was reading `records`, which by then is only the LAST slice's rows: a file
     sliced into nine parts was being judged on a ninth of itself, the same shape of bug the
     header comment on retireFollowupAfterDeck describes for the register. A big Leo/Kesho
     duplicate could undercount its overlap far below the 95% line and never be flagged, or
     flag on a partial match that was never really the whole story.

     So this now runs ONCE, on the last slice, on the clock like its neighbours -- and reads
     back every ref THIS UPLOAD wrote, by batch, the same technique retireFollowupAfterDeck
     uses to see the whole deck rather than whichever slice happened to run last.

     AND IT IS ON THE CLOCK THE SAME WAY, not just gated on having enough left to START. The
     `existing` probe is capped at 2000, but `mineRows` pages the whole batch with fetchAll --
     on a big Expected file, on a database having a bad morning, that is exactly the read most
     likely to run past the platform's limit and turn a completed upload into a 504. This is a
     diagnostic nobody NEEDS this second; skipping it costs nothing but the message. */
  let sameAsToday = 0;
  if (isLastPart && (type === 'expected-tomorrow' || type === 'expected-today') && clock.worth()) {
    sameAsToday = await beforeDeadline((async () => {
      const mySnapshotType = type === 'expected-tomorrow' ? 'tomorrow' : 'today';
      const other = mySnapshotType === 'tomorrow' ? 'today' : 'tomorrow';
      const { data: existing } = await supabase.from('repayment_snapshots')
        .select('ref').eq('snapshot_type', other).eq('snapshot_date', meta.date).limit(2000);
      if (!existing || !existing.length) return 0;
      const have = new Set(existing.map(r => String(r.ref)));
      const mineRows = await fetchAll(() => supabase.from('repayment_snapshots')
        .select('ref').eq('snapshot_type', mySnapshotType).eq('upload_batch', uploadBatch));
      const mine = new Set((mineRows || []).map(r => String(r.ref)));
      let shared = 0;
      for (const r of mine) if (have.has(r)) shared++;
      // Two lists for different days share SOME customers; being all but identical is the
      // signature of the same file uploaded twice.
      return shared / Math.max(mine.size, 1) >= 0.95 ? shared : 0;
    })().catch(() => 0), clock.left(), 0);
  }

  /* THE WORKING LIST IS REBUILT ON THE LAST SLICE ONLY, and that is not an optimisation.
     Rebuilding it compares who is on the deck against who is on the list, and retires the ones
     the deck no longer names. Run against slice one of twelve, "the deck no longer names them"
     is true of eleven twelfths of the book. */
  /* =====================================================================================
     THE SYNC WAS ONLY EVER SEEING THE LAST SLICE OF THE FILE.

       initial:  "Done — 8888 row(s) into defaulter_snapshots."
       current:  "Done — 8888 row(s) ... Officers' working list rebuilt: 888 customer(s) ...
                  7977 customer(s) no deck has confirmed were taken off the officers' list."

     Eight thousand eight hundred and eighty-eight rows in, eight hundred and eighty-eight out.
     That is not a coincidence and it is not a rounding: a file is uploaded a THOUSAND ROWS AT A
     TIME, and this ran on `records` -- the variable holding the CURRENT SLICE. On the last part
     that is whatever is left over, here 888.

     So every current-defaulter upload wrote the whole deck to defaulter_snapshots correctly, put
     one slice of it into the officers' register, and then -- because the other 8,000 were "not
     in the deck" as far as this could see -- RETIRED THEM. Seven thousand nine hundred and
     seventy-seven customers blanked, on every single upload, by the upload itself.

     That is the whole complaint, in one line of arithmetic. Every read path I have been through
     was working; the register they all depend on was being emptied on the way in.

     THE WRITE NEEDS NO SLICE AND NO MERGE. It is split in two:

       every part   writes ITS OWN rows, deck columns only. A PostgREST upsert updates exactly
                    the columns in the payload, so leaving fu_status, the promise and the
                    comment OUT of it preserves them by construction -- which also means the
                    whole existing register no longer has to be read and merged in memory to
                    protect them. Cheaper AND safer than what it replaced.
       last part    does the retiring, against the refs of THIS WHOLE UPLOAD BATCH read back
                    from the table -- one column, so the file's own size is no longer the thing
                    that decides who gets retired.
     ===================================================================================== */
  let followupSynced = 0, followupRetired = 0, followupCapped = 0, followupDeferred = false;
  if (type === 'defaulters-current') {
    followupSynced = await writeFollowupFromDeck(supabase, records, meta.date);
  }
  if (type === 'defaulters-current' && isLastPart) {
    /* THE RETIREMENT IS ON THE CLOCK. It reads back every ref of this batch and then the live
       half of the register, both of which grow with the book -- so on a database having a bad
       morning it is the step most likely to run past the platform's limit and turn a completed
       upload into a 504. The next current file re-runs it in full against the same table, so a
       deferral costs nothing but a day of a few cleared customers still showing. */
    if (!clock.worth()) {
      followupDeferred = true;
    } else {
      const fu = await beforeDeadline(
        retireFollowupAfterDeck(supabase, meta.weekday, uploadBatch, meta.date),
        clock.left(), null);
      if (fu) { followupRetired = fu.retired; followupCapped = fu.capped; }
      else followupDeferred = true;
    }
  }
  /* =====================================================================================
     THE DEFAULTERS LIST COMES FROM THE DEFAULTERS FILE. NOTHING ELSE WRITES IT.
     =====================================================================================
       "we should see defaulters from defaulters since its not the hopeloan yet, now you
        pulling defaulters from expected yet i upload my defaulters manually thats abusing me
        brother"

     An expected upload used to clear settled customers off the officers' register here. It was
     added because retirement appeared never to happen -- and it did paper over the symptom,
     because the expected book arrives daily and states a balance.

     But the reason retirement never happened was a BUG in the deck comparison, twenty lines
     down in retireFollowupAfterDeck: it looked for "the previous deck of this weekday", found
     the upload's own date, and retired nobody. Fixing that makes the defaulters file do its own
     job, on its own terms, exactly as the person filing it expects. The expected book has no
     business deciding who is a defaulter, and no longer touches the register at all. */

  // "Inserted 412" says nothing about whether a second upload of the same file doubles the
  // figures or corrects them, and there is no append-or-replace option to choose because the
  // answer is a property of the report, not of the moment. So the answer travels back with
  // every upload, in words.
  // Which days this actually touched, said the way the uploader thinks about it. For approvals
  // and received payments that is the days INSIDE the file, and naming them is the whole point:
  // someone redoing 27 July needs to see "27 July" and not the day they pressed the button.
  const dayPhrase = replacedDates
    ? (replacedDates.length === 1 ? replacedDates[0]
       : replacedDates.length <= 4 ? replacedDates.join(', ')
       : `${replacedDates.length} days, ${replacedDates[0]} to ${replacedDates[replacedDates.length - 1]}`)
    : uploadDate;
  /* WHAT A SECOND UPLOAD OF THE SAME FILE DOES, said from the key the table is written on.
     "Uploading the same file twice would store it twice" was written before most of these
     tables had a key, and it stayed on after: the demand-notice register is REPLACED by REF NO
     or Kumb.Na. before it is written, the deductions register and the STAFF_FUNDS pair are
     upserted on each row's own facts, the pipeline on the loan's number, the two payment books
     keep the copy already in. The sentence sent people to "Replace all" for a correction that
     append already makes -- and Replace all takes the whole date with it. */
  const again = !upsertTables[table]
    ? 'uploading the same file twice would store it twice'
    : table === 'demand_notices'
      ? 'an earlier uploaded notice for the same REF NO or Kumb.Na. is REPLACED by the file\'s row, never stored twice'
      : keepFirst
        ? `a payment already in the book (matched on ${keyWords[table]}) is left alone, never stored twice`
        : `a row already in (matched on ${keyWords[table] || upsertTables[table]}) is UPDATED in place, never stored twice`;
  const behaviour = table === 'followup_comments'
    ? { mode: 'append', text: 'Maoni yanaongezwa tu: yaliyopo hayabadilishwi wala kufutwa. / Comments are only added: those already here are never changed or removed.' }
    : stamped
    ? (plan.sameDayRedo
        ? { mode: 'replace-date', text: `This is the ${meta.stage ? String(meta.stage).toUpperCase() + ' ' : ''}list for ${dayPhrase} now: `
            + (replaced ? `the earlier upload of this date (${replaced} row(s)) was replaced, ` : '')
            + `${records.length} row(s) written. A same-date re-upload REDOES the date rather than merging with it — rows you removed from the file are gone too. Other days and other stages were not touched.` }
        : replaced || String(meta.mode || '').toLowerCase() === 'replace'
        ? { mode: 'replace-date', text: `Replaced ${dayPhrase}: ${replaced} earlier row(s) removed, ${records.length} written. No other day was touched.`
            + (plan.dateCol ? ` The days come from the "${plan.dateCol.replace(/_/g, ' ')}" column in your file, not from the upload date.` : '')
            + (plan.uploadedOnly ? ' Anything staff entered in the app was left alone — only uploaded rows were replaced.' : '') }
        : { mode: 'append', text: plan.dateCol
            ? `Added. Each row counts under its own "${plan.dateCol.replace(/_/g, ' ')}" from the file, so re-pulled dates land on the right day — and ${again}. To redo a day wholesale (rows you removed from the file gone too), choose "Badilisha yote / Replace all".`
            : `Added under ${uploadDate}. ${again.charAt(0).toUpperCase() + again.slice(1)}. To redo this date wholesale (rows you removed from the file gone too), choose "Replace all for this date".` })
    : SNAPSHOT_TABLES.has(table)
    ? { mode: 'supersede', text: 'This date now reads from THIS upload. An earlier upload of the same date stays in history but no longer counts, so nothing is doubled.' }
    : table === 'hints'
      ? { mode: 'replace-all', text: 'The whole tip sheet was replaced. Tips you removed from the file are now gone from the app.' }
      : upsertTables[table]
        ? { mode: 'update', text: `Existing rows were UPDATED in place (matched on ${upsertTables[table] === 'id' && table === 'loans' ? 'the loan\'s own number' : upsertTables[table]}). Re-uploading corrects rather than duplicates.` }
        : { mode: 'append', text: 'These rows were ADDED to the history. Uploading the same file twice would store it twice.' };

  /* =====================================================================================
     TWO THINGS THAT NOW HAPPEN BY THEMSELVES, ON THE LAST SLICE OF EVERY SNAPSHOT UPLOAD.
     =====================================================================================
     "always auto delete all the same date previos reports whenever i upload and remove the
      manual setting"
     "Remove the manual checking and always delete 1 day and above stale defaulters"

     Both were buttons in Settings, and a button is a thing somebody has to remember. Nobody
     remembers a housekeeping button, which is how a database ends up holding a million rows
     nobody reads and a working list full of people who cleared last week.

     They are deliberately fire-and-forget, like the audit log: an upload that succeeded must
     never be reported as failed because the tidying after it did not. The file is already in
     and the batch rule already makes it the one that counts -- everything below is only
     cleaning up behind it. */
  let autoSwept = null, autoRetired = null, autoRegister = null;
  /* WHO IS DOING THE TIDYING. Uploading requires the `upload` tab; the sweep and the retire
     rule require `settings`. Somebody granted upload-only would therefore have had the
     housekeeping refused with a 403 that the catch below swallows -- silently doing nothing,
     for ever, which is the exact failure shape that has already cost two rounds of this.

     So the actor is built HERE, on the server, never from the request. It keeps the real
     person's name and code, so the audit log still says who was at the keyboard, and carries
     the permission because THE SYSTEM is what decided to tidy up -- not them. The arguments
     below are fixed by this file, so nothing a caller sends can widen what runs. */
  const housekeeper = { code: user.code, name: user.name, role: user.role,
    teams: null, tabs: ['upload', 'settings'] };
  let sweepDeferred = false;
  if (isLastPart && SNAPSHOT_TABLES.has(table)) {
    /* ON THE CLOCK TOO, and last in the queue on purpose: of everything after the write this is
       the one whose only job is to save disk. The batch rule already makes the file that just
       landed the one that counts, so a superseded batch left in place for another day changes
       no figure on any screen. The next upload sweeps it, or the Settings card does. */
    if (!clock.worth()) {
      sweepDeferred = true;
    } else {
      try {
        /* The same sweep the Settings card runs, on this date only, keeping two: the file just
           uploaded and the one it replaced -- so a wrong file can still be undone by sending the
           right one again, which is the whole reason two are kept rather than one. */
        const r = await beforeDeadline(portalApi(supabase, housekeeper, 'purgeSuperseded',
          { confirm: true, keep: 2, to: uploadDate || meta.date, days: 1, limit: 200 }, Date.now()),
        clock.left(), null);
        if (r) autoSwept = { batches: r.deletedBatches, rows: r.totalRows };
        else sweepDeferred = true;
      } catch (e) { /* the upload stands */ }
    }
  }

  /* ADD THE DECK UP, ONCE, NOW THAT IT IS ALL IN. Last of everything and on the same clock, so
     it can only ever use time nothing else needed. If it does not run, the day was unmarked at
     the top of this function and is simply read live -- which is what every day did before this
     existed, and what every unbuilt day still does. The backfill in RUN-ME-022 catches it, or
     the next upload of that date does. */
  // The figures on every screen have just changed. See the import note.
  noteAnswersChanged(supabase);
  // A settings sheet can change a DEVICE_* value (lock wording, beat pace, grace hours) --
  // the same bust the admin UI's settingSet already fires, so the next heartbeat sees it
  // within seconds instead of riding out the beat-settings cache's own TTL.
  if (table === 'settings') noteDeviceSettingsWritten(supabase);
  let deckBuilt = false;
  if (isLastPart && deckKind && meta.date && clock.worth(6000)) {
    try {
      deckBuilt = !!(await beforeDeadline(buildDeckTotals(supabase, deckKind, meta.date),
        clock.left(), false));
    } catch (e) { /* the day reads live */ }
  }
  /* AND TOP UP THE FORWARD WINDOW, so the cache does not quietly expire.
     The backfill builds a fortnight ahead so the dashboard's Monday-to-Sunday week is complete
     -- but that fortnight is measured from the day it ran, and two weeks later the week has
     unbuilt days in it again and every screen silently returns to the slow path. The days this
     builds are in the FUTURE: no decks, empty index range, milliseconds each. Bounded, last,
     and on the same clock as everything else, so a slow morning simply skips it and the next
     upload carries on. See topUpDeckTotals. */
  if (isLastPart && deckKind && clock.worth(5000)) {
    try { await beforeDeadline(topUpDeckTotals(supabase, 3000), Math.min(4000, clock.left()), false); }
    catch (e) { /* the window is topped up by the next upload, or by RUN-ME-022 */ }
  }
  /* AND TRIM THE CALL LOG AND THE PAYMENTS, IN BOUNDED SLICES.
       "please always autodelete call logs by keeping only last week and current [2]"
       "And always auto delete received payments with 2 weeks lifetime"

     call_logs is the fastest-growing table in the book -- three hundred officers, every call,
     every day -- and it is on the path the phone reads all day.

     WHY THIS TAKES SEVERAL SLICES AND NOT ONE. It used to take exactly one, on the reasoning
     that "a day produces about 2,800 calls, so a slice of 20,000 is seven days of them and one
     upload a day keeps up comfortably". THAT NUMBER WAS A GUESS AND IT WAS WRONG BY A FACTOR OF
     THIRTEEN. Measured on the live book after the first clean-out: 485,590 rows across the
     fortnight kept, about 38,000 CALLS A DAY. One slice of 20,000 is HALF a day, so a single
     slice per upload deletes less than the officers add and the table grows anyway -- the exact
     failure this step exists to prevent, dressed up as a fix.

     The cut is a week boundary, so the eligible rows do not trickle in: they arrive in a lump
     of about a quarter of a million every Monday when the cut advances. Five slices is 100,000
     an upload, which clears that lump within the week from a handful of uploads and keeps up
     from ONE a day with room to spare.

     IT IS STILL BOUNDED THE SAME WAY, and that is what makes it safe: each slice is its own
     committed statement, the loop stops the moment a slice comes back short (nothing left to
     take), and it stops on the clock -- keeping enough back that the payments trim after it can
     still start. A slow morning takes one slice, or none, and the next upload carries on. The
     FIRST clean-out is half a million rows and is deliberately NOT done here: RUN-ME-027
     section 2b is run by hand until it reports 0, because the one thing this must never do is
     turn an upload into a mass delete.

     `prune_call_logs` not existing is the ordinary case until RUN-ME-027 is run, and it is
     caught like every other optional migration: the upload stands and nothing is trimmed. */
  if (isLastPart && clock.worth(4000)) {
    /* reserveMs keeps back room for another slice AND the payments trim below, so the call log
       -- much the bigger table -- can never spend the whole tail of the clock on itself. */
    await pruneInSlices(limit => runQuery(() => supabase.rpc('prune_call_logs',
      { p_keep_weeks: 2, p_limit: limit })), clock, { sliceMs: 3000, reserveMs: 7000 });
  }
  /* AND RECEIVED PAYMENTS, on the same terms. A far smaller table than the call log -- 56,120
     rows against half a million -- so it buys much less, but it was asked for plainly and it is
     the same bounded loop at the very end of the clock. What it costs is on the screens, not
     hidden: the phone's customer sheet and the abnormal payments tab both now say what is no
     longer kept -- see RUN-ME-028, and see `keptFrom` in call-core.js and portal-core.js. */
  if (isLastPart && clock.worth(3000)) {
    await pruneInSlices(limit => runQuery(() => supabase.rpc('prune_received_payments',
      { p_keep_weeks: 2, p_limit: limit })), clock, { sliceMs: 2000, reserveMs: 5000 });
  }
  /* AND THE ABNORMAL BOOK, on the same two-week clock -- "The abnormal table too". The smallest
     of the three by far (one sheet a day, when it is uploaded at all), trimmed by the stamp the
     upload gave each row, after the other two and only if the clock still holds a slice. Not
     installed until RUN-ME-036 is run, and tolerated exactly like the other two. */
  if (isLastPart && clock.worth(3000)) {
    await pruneInSlices(limit => runQuery(() => supabase.rpc('prune_abnormal_payments',
      { p_keep_weeks: 2, p_limit: limit })), clock, { sliceMs: 2000, reserveMs: 3000 });
  }
  /* =====================================================================================
     THE LINE THAT EMPTIED THE OFFICERS' LIST.

       "Just previewing defaulters arranged by arreas and not seeing ester at 1.7m ... the
        complain is growing larger and words spreading that the app has no customers"

     This used to run `followupClean` with days:1 after every current-defaulter upload, on the
     reasoning that somebody whose deck came round without them should drop off at once rather
     than a fortnight later.

     THE REASONING WAS RIGHT AND THE TOOL WAS WRONG. followupClean retires on AGE ALONE and
     knows nothing about weekdays. Decks are per weekday and each one comes round ONCE A WEEK,
     so "not confirmed within one day" describes almost everybody almost all the time. Uploading
     Friday's deck blanked every customer whose own deck was Monday, Tuesday or Wednesday --
     status and arrears set to null -- and the phone's Defaulters list skips exactly those rows.
     Measured on a register of a hundred spread across five weekdays: sixty retired by ONE
     upload, leaving only the last two days' decks standing.

     Then Monday's upload blanked Friday's people back again. That is the seventh-of-the-book
     fault this system already fixed once inside syncFollowupFromDeck, re-introduced wholesale by
     a housekeeping call that ran immediately afterwards and overrode it.

     NOTHING REPLACES IT, because nothing needs to. syncFollowupFromDeck has already run by this
     point and it does this job properly: it retires the people who were on THIS WEEKDAY'S
     previous deck and are not on this one, plus anyone unconfirmed for a fortnight, with a brake
     so one upload can never empty the list. The correct rule was already there; this was a
     second, cruder one running last and winning. */

  /* THE REGISTER REPAIRS ITSELF NOW, because nobody should have to know it needs repairing.

       "I don't need manual works of ... Rejista ya ufuatiliaji / Follow-up register
        (should be automated and remove them from fontend)"

     Quite right. Three buttons in Settings existed because three things could silently drift,
     and a button is only a fix for somebody who already knows to press it -- which is nobody,
     until the phones are empty and the complaint has been going round for a week.

     syncFollowupFromDeck, a few lines above, writes the deck that was just uploaded into the
     register. This covers the rest of the book: every OTHER weekday's deck, each read at its own
     date, put back if the register has it blanked or missing. That is what makes "I should not
     have to upload Saturday's report today to see Saturday's defaulters" true, rather than true
     only for whoever remembers the button.

     AND IT CANNOT LIVE HERE, which the field found within the hour:

       "uploading now fails at 4/5 Failed: Error: Seva imechukua muda mrefu mno / the server took
        too long — HTTP 504"

     That is mine. The last slice of a defaulter upload was already the heaviest request in the
     system -- it writes the deck, then reads the WHOLE working register to merge the officers'
     work into it, then sweeps superseded batches. Adding a full rebuild on top meant reading
     every weekday's deck across the company and the register a second time, inside the same
     sixty seconds the platform allows. It went over, and an upload that fails is worse than any
     list being short: nothing lands at all.

     SO IT IS SPLIT BY WHAT IT IS FOR. Un-blanking the deck that was just uploaded is
     syncFollowupFromDeck's own job and it already does it, for free, from rows it is holding
     anyway -- so a weekday's people come back the moment their weekday is uploaded, with no
     extra read. What that cannot reach is a customer on a DIFFERENT weekday's deck who is still
     blanked from before, and that is now a one-off repair rather than a standing cost, because
     the thing that blanked them (followupClean at days:1) is gone. Nothing is producing new
     damage for a per-upload repair to chase.

     The button stays gone from Settings as asked, and nothing replaces it, because after the
     one-off repair there is nothing left for it to do: each weekday's own upload restores its
     own people from rows already in hand, so any row still blanked from the old sweep corrects
     itself the next time its weekday comes round -- within a week, without anybody pressing
     anything. Automatic, and free. */


  return {
    // Rows NEW to the table. For every table but received payments that is every row sent.
    inserted: duplicates === undefined ? records.length : written,
    /* Payments already in the book, left as they were. A NUMBER on every slice (undefined on
       every other upload type), so the page can add the slices up -- see receivedAbnormal. */
    duplicates,
    table, uploadBatch, uploadDate, replaced,
    autoSwept, autoRetired, autoRegister,
    fileRows: dataRows, skipped: skipped || undefined,
    /* Which slice this was. The page adds them up and only shows a result when the last one
       lands, so "Done -- 2,000 rows" twelve times over never appears. `partial` is the flag it
       reads: true means the file is not all in yet and nothing has been rebuilt from it. */
    ...(part ? { part: { index: partIndex, total: partTotal, partial: !isLastPart } } : {}),
    followupSynced, followupRetired: followupRetired || undefined, behaviour, sameAsToday,
    /* PER SLICE, ON PURPOSE -- see the note at the case 'received' block. The count is cheap
       (one settings read, arithmetic over rows already in hand) so it is left running on every
       slice rather than gated like the heavier steps above. What was wrong is not where this is
       computed but where it was READ: as a NUMBER it travels back on every slice like `inserted`
       and `followupSynced`, so the page can add the slices up rather than reporting only the
       last one's share. table === 'received_payments' or undefined tells the page whether this
       upload is one that has this field to sum at all. */
    receivedAbnormal: table === 'received_payments' ? receivedAbnormal : undefined,
    receivedStep: table === 'received_payments' ? receivedStep : undefined,
    deferred: (followupDeferred || sweepDeferred)
      ? { retire: followupDeferred || undefined, sweep: sweepDeferred || undefined } : undefined,
    /* SAY WHAT WAS NOT DONE. This was `deckBuilt || undefined` -- so a build that FAILED sent
       no field at all, and the page said "Done" with nothing to distinguish it from a build
       that worked. Silence read as success, on the one thing that had the power to slow the
       whole company down.

       On 5 September it did: one morning's defaulter day went unbuilt, and because a range
       served from the cache only when EVERY day in it was built, every screen fell through to
       the live aggregate over 1.4 million rows -- thirty-one of them at once, with uploading
       and the phone queueing behind. The cache now stitches around a gap, so a missing day
       costs one small aggregate instead of the earth. It should still not be invisible.

       Always sent when this upload owed a build, with WHY when it did not happen: `no-time`
       means the upload's clock had nothing left, which is the budget working as designed and
       usually corrects itself on the next upload of that date; `failed` means it was tried and
       did not, which is worth somebody looking at. */
    deckTotals: (isLastPart && deckKind && meta.date)
      ? { built: deckBuilt, kind: deckKind, date: meta.date,
          why: deckBuilt ? null : (clock.worth(6000) ? 'failed' : 'no-time') }
      : undefined,
    deckBuilt: deckBuilt || undefined,
    stubbed: stubbed || undefined,
    collapsed: collapsed || undefined,
    /* Reading a date column the wrong way round moves history by up to eleven months and looks
       entirely reasonable in the result, so the file is told what was decided about it. */
    loanDateOrder: loansOrder === undefined ? undefined
      : (loansOrder === null ? 'assumed day/month -- the file gave no clue either way'
        : loansOrder ? 'day/month' : 'month/day'),
    /* The same for a defaulters deck (see defaultersDateOrder): the cycle days and the recycling
       rotation are read off these dates, so the answer says which way round they were read. */
    defaulterDateOrder: defaultersOrder ? (defaultersOrder.dayFirst === null ? 'assumed day/month (this part of the file had no date that can only be read one way round)'
      : defaultersOrder.dayFirst ? 'day/month, as the file itself showed' : 'month/day, as the file itself showed') : undefined,
    /* The comments log and, since Part 85, the Expected and Defaulters Followup sheets say which way
       round they were read in the same words (a request carries only one of them). */
    dateOrder: (commentsOrder || sheetOrder) ? dateOrderWords_(commentsOrder || sheetOrder) : undefined,
    unreadableStamps: commentsOrder && commentsOrder.unreadable ? commentsOrder.unreadable : undefined,
    unreadableDates: unreadableDates || undefined,       // { count, examples } of THIS slice, on every type that carries date columns (0 when all were read)
    noticePlace: noticePlace ? { filed: noticePlace.filed, respelled: noticePlace.respelled, unknown: noticePlace.unknown,
      replaced: noticeCleared ? noticeCleared.removed : 0, appHeld: noticeCleared ? noticeCleared.appHeld : [], clashes: noticeClash } : undefined,
    message: [
      /* WHERE EACH NOTICE WENT. A lawyer reads the Legal tab by team, so "it is in" is not
         enough: the answer says the notices are under the team the sheet gave them, how many
         of those were re-spelled to the registry's name, which teams nobody is scoped to see,
         and that a re-upload overwrites by REF NO or Kumb.Na. without touching anything else;
         a line the app's own notice held back, and a Kumb.Na. on two customers' lines, are
         NAMED -- a notice that is not in is not something to find out from a customer. */
      noticePlace ? `${noticePlace.filed} notice(s) were filed under the team the sheet gives them${noticePlace.respelled ? `, ${noticePlace.respelled} of them under the registry's own spelling of that team` : ''}. ${noticePlace.unknown.length ? `⚠️ ${noticePlace.unknown.length} team name(s) are not in the Teams registry, so no legal officer is scoped to see those notices until the team is fixed: ${noticePlace.unknown.join(', ')}. ` : ''}${noticeCleared && noticeCleared.removed ? `${noticeCleared.removed} earlier uploaded notice(s) for the customers and Kumb.Na. in this file were REPLACED by the file's rows -- matched on REF NO or Kumb.Na., every column overwritten. ` : 'No earlier uploaded notice for these customers was found to replace. '}${noticeCleared && noticeCleared.appHeld.length ? `⚠️ ${noticeCleared.appHeld.length} line(s) of the file carry a Kumb.Na. that was issued in the app, and the app's own notice was kept -- those lines were NOT written: ${noticeCleared.appHeld.join(', ')}. ` : ''}${noticeClash.length ? `⚠️ ${noticeClash.length} Kumb.Na. stand on more than one customer's line in the file; one notice is kept per Kumb.Na., the file's LAST line -- correct the register and upload it again: ${noticeClash.join('; ')}. ` : ''}Customers not in the file, and notices issued in the app, were not touched. Each notice's recovery reads live from here on: arrears at notice against today's deck, and every payment the book records from the notice date, by REF# or the customer's phone.` : '',
      /* NAMED, not counted. This is the line that would have ended a week of searching. */
      skipped ? `\u26a0\ufe0f ${skipped} row(s) of the ${dataRows} in this file were NOT uploaded, because their reference column could not be read. They are not in the system and no screen can show them. Check the header spelling of the reference column against the rest of the file. Skipped: ${skippedNames.join('; ')}${skipped > skippedNames.length ? `; and ${skipped - skippedNames.length} more` : ''}.` : '',
      /* Only the case that can be wrong is worth a sentence: a deck that offered no clue at all is read
         day-first as it always was, and the cycle days come from these dates. (Per slice, like the rest of
         this message: a big deck always decides, so this is the sentence of a tiny file or a tiny last slice.) */
      defaultersOrder && defaultersOrder.dayFirst === null ? `Dates in this part of the file were read as DAY/MONTH because nothing in it said which way round the file writes them. A customer's two cycle days come from DISB DATE: check a few against the loan system.` : '',
      sheetOrder && sheetOrder.dayFirst === null ? `Dates in this part of the file were read as DAY/MONTH because nothing in it said which way round the file writes them. Check a few against the loan system.` : '',
      loansOrder !== undefined ? `Dates in this file were read as ${loansOrder === null ? 'DAY/MONTH (nothing in the file said which way round it writes them)' : loansOrder ? 'DAY/MONTH' : 'MONTH/DAY'}. Check one row against the report if a figure looks like it landed in the wrong month.` : '',
      /* The whole reason "appending didn't update": the same loan under a new identity. Both
         figures are worth a sentence -- an update that happened invisibly is indistinguishable
         from one that did not happen. */
      loansRelinked ? `${loansRelinked} loan(s) were recognised as already in the pipeline under an older identity (a docket or name from before their LOAN ID existed) and their existing rows were UPDATED rather than duplicated.` : '',
      loansMerged ? `${loansMerged} duplicate row(s) -- the same loan filed twice by earlier uploads under two identities -- were merged into one. Sales and pipeline counts no longer double-count them.` : '',
      /* THE ABNORMAL-PAYMENTS SENTENCE MOVED TO THE PAGE, deliberately, and it is not here any
         more -- see the note beside `receivedAbnormal` above. This `message` is per-SLICE text:
         the page keeps only the LAST slice's copy of it (see sendInSlices_), so a sentence built
         from a per-slice count here would say "412 of these payments are irregular" when the
         other several thousand rows of the file went in under an earlier request and were never
         asked about. `receivedAbnormal` travels back as a NUMBER on every slice instead, exactly
         like `inserted`, so the page can add the slices up and build this sentence itself from a
         total that is actually the whole file's. */
      newTeams.length ? `Also auto-created ${newTeams.length} new team(s), not seen before: ${newTeams.join(', ')}. Worth a glance -- if any of these is actually a typo of an existing team, fix it in this table directly rather than leaving a duplicate.` : '',
      /* A COLUMN THROWN AWAY IN SILENCE IS THE WORST KIND OF SUCCESS. The file was read right,
         the database has no such column yet, and without this line the upload says "done" while
         the very field the admin uploaded the sheet to change is left exactly as it was. */
      teamsDroppedCols && teamsDroppedCols.length ? `⚠️ Your file also carried ${teamsDroppedCols.join(', ')} — this database has no such column yet, so ${teamsDroppedCols.length === 1 ? 'it was' : 'they were'} NOT saved and the rest of the file went in as normal. Run the outstanding migration in db/migrations (region, zone and the per-role phone numbers come from 2026-08-09-team-contacts.sql), then upload this same sheet again.` : '',
      /* The same sentence for the decks: writeInChunks took the column out rather than failing
         the file, and this is where that is said. N.C is the one that exists today. */
      droppedCols.length ? `⚠️ Your file also carried ${droppedCols.map(sheetColName_).join(', ')} — this database has no such column yet, so ${droppedCols.length === 1 ? 'it was' : 'they were'} NOT saved and the rest of the file went in as normal.${droppedCols.includes('nc') ? ' Count 1 on the presentation is the sheet\'s N.C, so it stays blank until db/RUN-ME-039a is run in the SQL editor and this same sheet is uploaded again.' : ''}` : '',
      stubbed ? `${stubbed} of these customers were not on the follow-up list, so a placeholder record was created for each so their history has somewhere to live. They are NOT counted as defaulters anywhere -- a placeholder has no status and no arrears.` : '',
      collapsed ? `${collapsed} row(s) in the file were the same record twice and were written once. ${table === 'followup_comments' ? 'For comments that means the same sentence about the same customer at the same minute -- one comment, exported twice.' : `Matched on ${keyWords[table] || upsertTables[table]}.`} Nothing was lost: the file's last version of each is what was kept.` : '',
      commentsOrder && commentsOrder.unreadable ? `${commentsOrder.unreadable} row(s) had a TIMESTAMP that could not be read; those are stamped with the time of this upload instead.` : '',
      followupRetired ? `\u2713 ${followupRetired} customer(s) this deck no longer names were taken off the officers' working list. Their comments and history are untouched, and the next deck that names them puts them straight back.` : '',
      /* SAID, NOT SWALLOWED. Housekeeping that ran out of clock is reported in the same
         sentence the upload reports itself, because "the file is in and one tidying step is a
         day late" is a completely different thing from a failed upload -- and the person at the
         keyboard can only tell the difference if somebody tells them. */
      followupDeferred ? `\u2713 The deck is in. The officers' working list was NOT re-checked for customers who have cleared, because the database was too slow today to finish that inside the time the host allows -- and running past it would have failed this upload after the file had already landed. The next current-defaulters upload does it in full. Nothing is missing from the list; at most a few cleared customers are still on it.` : '',
      sweepDeferred ? `Superseded older uploads of this date were left in place for now, for the same reason. They change no figure -- the newest upload is the one every screen reads -- and the next upload or the Settings sweep clears them.` : '',
      followupCapped ? `\u26a0\ufe0f NOTHING was taken off the officers' working list, because this file would have retired ${followupCapped} of them -- nearly the whole list. A current-defaulters file is meant to carry the WHOLE book, so that shape usually means the export was cut short or only part of it was selected. Check the file has every team in it and upload it again. Nobody was changed.` : '',
    ].filter(Boolean).join(' ') || undefined
  };
}

/** Refresh followup_status from a current-defaulter deck, keeping whatever the officers have
    already entered. Customers who have left the deck keep their row (their history is still
    worth reading) but stop looking like live defaulters, so they drop off the working list
    instead of being called for a debt they have already cleared. */
/* prevWeekdayDeck stood here: two queries that fetched "the previous deck of this weekday" so
   the upload could be compared against it. It is gone, and so are its two round trips -- the
   comparison now reads the deck_date stamp the register already carries. See the block inside
   retireFollowupAfterDeck for why looking for a previous deck was both broken and the wrong
   question. */

/* "THE DECKS ARE PER WEEKDAY" was the belief that stood here, and it was half right. Decks
   ARE filed per weekday and recovery is paired on the weekday -- but a CURRENT file carries the
   whole defaulter book, so the weekday never decided who belongs on an officer's list. The
   blanking that seemed to prove otherwise was the slicing fault, fixed separately. The
   fourteen-day stale rule that compensated for the resulting paralysis is gone with it:
   somebody missing from the latest current file is retired by that upload, not a fortnight
   later. See retireFollowupAfterDeck. */
/** How much of the working list one upload may retire before it is refused outright, as a
    fraction of the live rows. This is a guard against a TRUNCATED file, not against churn: one
    current file is the whole defaulter book, so retiring a great many people is often exactly
    right -- the first upload after the comparison was fixed clears a backlog years deep. Only
    a file that would empty nearly everything is treated as a file that is not all there. */
const FU_RETIRE_CAP = 0.9;

/** WRITE ONE SLICE OF A DECK INTO THE REGISTER. No reads, no merge, no retiring.
 *
 *  The old version read the WHOLE register first so it could copy fu_status, the promise and
 *  the comment back onto every row -- protecting the officers' work by rewriting it. That was
 *  never necessary: PostgREST's upsert updates exactly the columns the payload carries, so
 *  simply NOT MENTIONING those columns preserves them, on a row that already exists, without
 *  reading anything. On a genuinely new customer they are absent, which is correct.
 *
 *  Dropping that read is what makes this safe to run on EVERY slice: the cost is proportional
 *  to the slice, not to the register, so a nine-part upload no longer pays for nine full reads
 *  of the largest current-state table in the system. */
/* followup_status.balance arrives in a migration run by hand (db/RUN-ME-133): the guarantor's SMS needs the loan's balance
   beside its arrears, and the register is what the Def tab reads. Until the file is run the register is written WITHOUT it --
   never refused -- and this process remembers for five minutes that the column is missing (register-balance.js), so that an
   upload of several slices pays for one refusal and not one for each. */
export async function writeFollowupFromDeck(db, records, deckDate) {
  const noBal = balanceKnownGone(db, Date.now());
  const rows = (records || []).filter(d => d && d.ref).map(d => ({
    ref: String(d.ref), team: d.team || null, full_name: d.full_name || null,
    contact: d.contact || null,
    guarantor_name: d.guarantor_name || null, guarantor_contact: d.guarantor_contact || null,
    disb_date: d.disb_date || null, last_trans: d.last_trans_date || null,
    status: d.status || null, ds: d.ds || null, dc: d.dc == null ? null : d.dc,
    days_elapsed: d.days_elapsed == null ? null : d.days_elapsed,
    rejesho: d.other_inst == null ? null : d.other_inst,
    arrears: d.arrears == null ? null : d.arrears,
    ...(noBal ? {} : { balance: d.balance == null ? null : d.balance }),
    deck_date: deckDate || null,
    updated_at: new Date().toISOString(),
  }));
  if (!rows.length) return 0;
  /* TWO columns arrived in migrations that are run by hand, and a database without one must still get its register written:
     deck_date (the stamp the retirement clock reads: losing the stamp is a smaller failure than losing the customer) and
     balance. PostgREST names one unknown column at a time, in either order, so the refused one is taken out and the write
     sent again; only these two are ever taken out, and anything else fails the way it always did. */
  for (;;) {
    try {
      return await writeInChunks(db, 'followup_status', rows, 'ref');
    } catch (e) {
      const col = rows[0].balance !== undefined && balanceColMissing(e) ? 'balance'
        : rows[0].deck_date !== undefined && /deck_date/.test(String((e && e.message) || e)) ? 'deck_date' : null;
      if (!col) throw e;
      if (col === 'balance') noteBalanceGone(db, Date.now());
      for (const r of rows) delete r[col];
    }
  }
}

/** THE RETIRING, ONCE, AGAINST THE WHOLE UPLOAD.
 *
 *  This is what was reading one slice and concluding that the other eight thousand customers
 *  had left the book. The refs of the upload are read back from the table by batch -- ONE
 *  column, so it costs a fraction of what re-sending the file would -- which makes "who is in
 *  this deck" a fact about the DECK rather than about however the browser happened to slice it.
 */
/* retireSettledFromExpected stood here -- an expected upload clearing settled customers off the
   officers' register. It is gone. The defaulters file writes the defaulters list and nothing
   else does; see the block at the call site for why it was added and why fixing the deck
   comparison replaced it. */

export async function retireFollowupAfterDeck(db, weekday, uploadBatch, deckDate) {
  const mine = await fetchAll(() => db.from('defaulter_snapshots').select('ref')
    .eq('snapshot_type', 'current').eq('upload_batch', uploadBatch));
  const inDeck = new Set((mine || []).map(r => String(r.ref).trim().toUpperCase()));
  if (!inDeck.size) return { retired: 0, capped: 0 };

  /* THE WHOLE REGISTER WAS BEING READ TO FIND THE PART OF IT THAT IS LIVE.
     Four columns of every row in the largest current-state table in the system came back here,
     and then all but the live ones -- the rows with a status or arrears still on them -- were
     thrown away in this process. On a slow morning that read alone is most of the sixty seconds
     the platform allows, which is how a completed upload ended as an HTTP 504.

     The filter belongs at the database, where it is one index-free but narrow scan returning a
     fraction of the rows, and ONE column: `ref` is all that is used from here on. status and
     arrears were only ever read to decide "is this row live", which is now decided before the
     rows are sent, and PostgREST spells that `status.not.is.null,arrears.not.is.null`.

     deck_date is not read at all -- it is only PROBED, because the migration that adds it is
     run by hand and the retirement write must know whether to blank it. One row is enough to
     ask that, so the probe costs nothing next to what it replaced. */
  let stamped = true;
  try {
    const { error } = await db.from('followup_status').select('deck_date').limit(1);
    if (error) throw new Error(error.message);
  } catch (e) {
    if (!/deck_date/.test(String((e && e.message) || e))) throw e;
    stamped = false;
  }
  const liveRows = (await fetchAll(() => db.from('followup_status').select('ref')
    .or('status.not.is.null,arrears.not.is.null'))) || [];

  /* =====================================================================================
     THE LATEST CURRENT FILE IS THE DEFAULTERS LIST. THAT IS THE WHOLE RULE.
     =====================================================================================
       "defaulters are uploaded with current and we cant look by last day of last week but
        read current defaulters latest file no matter when uploaded"

       "we just leaving each days reports and using initial to know recovery amount but only
        latest [current defaulter] file is legit for defaulters list no matter which day it is"

     A current file carries the WHOLE defaulter book, not one weekday's slice of it. So the
     latest one uploaded is the complete answer to "who is a defaulter": anybody the register
     still shows as live, whom this file does not name, has left the book. No weekday, no
     previous deck, no clock.

     WHAT WAS HERE BEFORE, AND WHY IT RETIRED NOBODY. Two rules stood in place of that one:

       prevWeekdayDeck -- "who was on this weekday's PREVIOUS deck and is not on this one". It
       never found a previous deck: the file is written to defaulter_snapshots BEFORE this
       runs, so the newest date for the weekday is the upload's own, and dropping this batch
       left nothing. It returned null and retired NOBODY, every time. The only comparison it
       ever made was against another upload OF THE SAME DATE -- a same-day re-upload, which is
       why every test of it passed and no customer ever came off a phone.

       the fourteen-day stale rule -- the backstop that had to exist because the rule above
       did nothing. Subsumed now: somebody missing from the latest file is retired on that
       upload, not a fortnight later.

     THE WEEKDAY IS STILL REAL, JUST NOT HERE. Recovery is initial-minus-current paired on the
     same weekday, and every day's reports are kept for exactly that. The weekday decides
     RECOVERY ARITHMETIC; it never decided who is on an officer's list. Conflating the two is
     what produced a register nothing could clear.

     THE BLANKING THAT MADE PEOPLE FEAR THIS. "uploading Monday's current deck cleared every
     defaulter whose follow-up day is Tuesday through Sunday" was real, and the cause was the
     SLICING bug documented at the call site: the retirement ran against `records`, a single
     thousand-row slice, so 8,000 of 8,888 customers looked absent. `inDeck` is now read back
     from the table by upload_batch -- the whole upload, every slice -- so "not in the file" is
     a fact about the FILE, and the per-weekday scoping added to compensate is not needed. */
  const departed = liveRows.filter(r => !inDeck.has(String(r.ref).trim().toUpperCase()));

  /* THE BRAKE, against a file that is not all there.
     One file is the whole book, so a TRUNCATED or half-selected export would retire almost
     everybody -- and unlike a wrong figure, an empty list is what two hundred officers see at
     once. It no longer guesses at a "reasonable" churn, because with this rule a large
     retirement is often perfectly correct: the first upload after this fix clears the whole
     backlog nothing has ever been able to clear. It only refuses the catastrophic shape --
     a file that would empty nearly the entire register -- and says so instead. */
  const capAt = Math.floor(liveRows.length * FU_RETIRE_CAP);
  let capped = 0, retire = departed;
  if (liveRows.length && departed.length > capAt) { capped = departed.length; retire = []; }

  const noBal = balanceKnownGone(db, Date.now());
  const gone = retire.map(r => ({ ref: r.ref, status: null, arrears: null,
    ...(noBal ? {} : { balance: null }),
    ...(stamped ? { deck_date: null } : {}),
    updated_at: new Date().toISOString() }));
  if (gone.length) {
    try {
      await writeInChunks(db, 'followup_status', gone, 'ref');
    } catch (e) {
      if (noBal || !balanceColMissing(e)) throw e;       // only the balance column (db/RUN-ME-133) is ever left out
      noteBalanceGone(db, Date.now());
      for (const r of gone) delete r.balance;
      await writeInChunks(db, 'followup_status', gone, 'ref');
    }
  }
  return { retired: gone.length, capped };
}

/* syncFollowupFromDeck stood here: the ORIGINAL combined write-and-retire, superseded by
   writeFollowupFromDeck + retireFollowupAfterDeck when the slicing fault was found. Nothing in
   the running system had called it since; it survived only because its tests still did, and it
   carried its own copy of the prevWeekdayDeck comparison that retired nobody. A second
   implementation of a rule is a second answer that can disagree with the first -- which is what
   this file's own header warns about -- so it is gone rather than fixed twice. */
