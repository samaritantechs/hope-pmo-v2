import { createHash } from 'node:crypto';
import { complaintRefClean } from './docket.js';
import { buildHeaderMap, normalizeHeader, col, num, dateOrNull, timeOrNull, dsText, normPhone, textOrNull, nameOrNull, normTeam, stampOrNull, inferDayFirst, tightestSpanIsDayFirst, nearestToDayIsDayFirst,
  digitsCell, accountCell, phoneCell, nidaBirth } from './parse.js';

// Every importer takes the raw parsed CSV rows (array of arrays, row 0 = headers) and
// returns an array of objects ready to insert. Mapping is by HEADER NAME, not column
// position -- the one thing the old system's mapRows_ always got right, kept here.

function rowsToObjects(csvRows) {
  const headerMap = buildHeaderMap(csvRows[0]);
  return csvRows.slice(1)
    .filter(r => r.some(v => String(v || '').trim() !== ''))   // drop fully-blank rows
    .map(r => ({ raw: r, h: headerMap }));
}

/* WHAT A REFERENCE COLUMN IS CALLED, IN EVERY SPELLING THIS COMPANY USES.

   normalizeHeader only trims, uppercases and collapses runs of whitespace -- so `REF#`, `REF #`
   and `REF NO` are three different keys, and a file using the second or third matched NEITHER
   candidate. The row then came out with ref null and was dropped by the filter below, silently,
   because a header that matches nothing looks exactly like a column of empty cells.

   That is the third time this shape has cost this system a week: the abnormal payments file's
   CUSTOMER NO and PAYMENT NO, then five columns of the received payments file, now this. Here it
   is worse than a blank column, because the reference is what the filter keeps the row on -- a
   spelling nobody thought of does not empty a field, it deletes the customer.

   `REF NO` is the company's own wording: it is what their received-payments columns say. */
export const REF_HEADERS = ['REF#', 'REF', 'REF NO', 'REF #', 'REF NO.', 'REF NUMBER',
  'REFERENCE', 'REFERENCE NO', 'LOAN REF', 'LOAN REF#'];

/* WHICH WAY ROUND A DEFAULTERS DECK WRITES ITS DATES -- read off the file, never assumed.

     "Was 2209966593 on initial file of today 16th nov 2026 & expected defaulters?" -- the owner,
     16 Nov 2026

   It was on the file, and it is a Monday customer: the loan system wrote its disbursement date
   as `9/7/2026`, next to an expiry of `12/7/2026` and a chronic date of `12/21/2026` -- month
   first, the American way, which is how this company's export writes every date. The importer
   read `9/7/2026` as the ninth of July. Where a date can only be read one way (`5/28/2026`, a
   twenty-eighth) the parser reads it right whatever it assumes; where both numbers are twelve or
   under it fell back to day-first, "the sheets' own d/m", and the loan system's export is not
   that. Measured over the real file of 16 Nov (10,372 loans): 3,883 disbursement dates were
   stored with the day and the month swapped (37%), 3,683 loans were on the wrong cycle days, and
   3,461 expired or chronic customers (their owner is read off weeks since the expiry or chronic
   date) were handed to a different recycling leader or week. Each stored date was a perfectly
   valid date, so nothing looked wrong.

   The rule for this is already written and already used by the comment, payment, notice and
   application importers: ONE UNAMBIGUOUS VALUE ANYWHERE IN THE FILE DECIDES EVERY VALUE IN IT,
   because a single export does not switch conventions halfway down (inferDayFirst, parse.js; the
   handbook's "Day/month order is read off the file, not assumed"). The defaulters importer was
   the one that never got it. A deck's five date columns come from one export, so their evidence
   is pooled: a ten-thousand-row deck always decides, and a file with no clue at all is read
   exactly as before (day-first) and says so in the upload's answer. */
const DEFAULTER_DATE_COLUMNS = ['DISB DATE', 'EXPIRE DATE', 'CHRONIC DATE', 'DUE DATE', 'LAST TRANS DATE'];

/* THE SAME RULE FOR THE TWO OTHER SHEETS THAT CARRY THE LOAN SYSTEM'S DATES.

     "so fix date readings okay? i even seen the error on default lists at disb date columns"
       -- the owner, 16 Nov 2026, the hour the defaulters fix above was merged

   A list's Disb date column prints what is stored (app.html, `String(v).slice(0, 10)`), so the
   error the owner saw was the stored date. Two lists show one: Expected Defaulters, from the
   defaulters decks (fixed above), and the Follow-up list, from `followup_status`. That register is
   refreshed by every CURRENT defaulters deck (writeFollowupFromDeck, an upsert of the deck's
   columns) and ALSO written by the "Defaulters Followup" upload, whose importer read the same
   columns with no order: one Followup file uploaded after a corrected Current deck would have put
   the swapped Disb date and Last trans back on the list. The Expected sheet (repayment_snapshots)
   read its five date columns the same way. Handbook Part 85.

   Each sheet's own date columns are pooled exactly as the defaulters deck's are (one export does
   not switch conventions halfway down), and the rule is still the one that already existed:
   inferDayFirst. A sheet that PROVES month-first is read month-first; one that proves day-first,
   or shows no clue, is read exactly as it always was. */
const EXPECTED_DATE_COLUMNS = ['DISB DATE', 'DUE DATE', 'FIRST SCHEDULE DATE', 'LAST SCHEDULE DATE', 'LAST TRANS DATE'];
const FOLLOWUP_DATE_COLUMNS = ['DISB DATE', 'LAST TRANS', 'PROMISE DATE', 'COMMENT AT'];
/* The pooled evidence of a sheet's date columns: what inferDayFirst makes of every value in them.
   A column is a header name, or a list of the spellings its header goes by (the first one the
   sheet has is read), as `col` takes them. */
function dayFirstOf_(objs, columns) {
  return inferDayFirst(objs.flatMap(({ raw: r, h }) => columns.map(c => col(r, h, ...[].concat(c)))));
}
function pooledDateOrder_(csvRows, columns) {
  return { dayFirst: dayFirstOf_(rowsToObjects(csvRows), columns) };
}
export function defaultersDateOrder(csvRows) { return pooledDateOrder_(csvRows, DEFAULTER_DATE_COLUMNS); }
export function expectedDateOrder(csvRows) { return pooledDateOrder_(csvRows, EXPECTED_DATE_COLUMNS); }
export function followupDateOrder(csvRows) { return pooledDateOrder_(csvRows, FOLLOWUP_DATE_COLUMNS); }

/* RECEIVED PAYMENTS: A FILE OF ONE DAY, OR OF THE FIRST TWELVE DAYS OF A MONTH, HAS NO EVIDENCE.

     "Repair everything that's wrong brother I can't be perfect to detect every where dates are wrong. When we
      finish disb dates, we have transactions dates at received ..." -- the owner, 17 Nov 2026

   `PAYMENT DATE` reads the file's own dates and nothing else: one value with a part over twelve decides every
   value in it. A payments file of a day from the 1st to the 12th of a month has none: every value is the
   same `11/10/2026`, both parts twelve or under, and that fell through to day-first -- the loan system
   writes the month first, so the tenth of November was stored as the eleventh of October, for every payment
   of the file, with nothing looking wrong (the stored date is a perfectly valid date, a month before the
   upload). The approved-loans importer already has the two rules that decide such a file, and they are not
   rules about the loan system, they are about a REPORT: it covers a short stretch of days (tightest span),
   and a report is about the days near the day it is uploaded (nearest the upload day). Same order of
   asking, same helpers, evidence first. `by` says which rule decided, for the upload's answer.
   Handbook Part 93. */
const PAYMENT_DATE_COLUMNS = ['PAYMENT DATE', 'PAID AT', 'DATE PAID', 'DATE', 'TRANSACTION DATE'];
export function paymentsDateOrder(csvRows, nearDate) {
  const vals = rowsToObjects(csvRows).map(({ raw: r, h }) => col(r, h, ...PAYMENT_DATE_COLUMNS));
  const byEvidence = inferDayFirst(vals);
  if (byEvidence !== null) return { dayFirst: byEvidence, by: 'evidence' };
  const bySpan = tightestSpanIsDayFirst(vals);
  if (bySpan !== null) return { dayFirst: bySpan, by: 'span' };
  const near = nearDate ? nearestToDayIsDayFirst(vals, nearDate) : null;
  if (near !== null) return { dayFirst: near, by: 'upload day' };
  return { dayFirst: null, by: null };
}

export function importDefaulters(csvRows, { snapshotType, weekday, snapshotDate, dateOrder }) {
  const objs = rowsToObjects(csvRows);
  // The upload route asks once for its report and hands the answer in, so a deck is scanned once;
  // anybody else gets the same answer from the same function.
  const dayFirst = (dateOrder || defaultersDateOrder(csvRows)).dayFirst;
  return objs.map(({ raw: r, h }) => ({
    ref: textOrNull(col(r, h, ...REF_HEADERS)),
    docket_no: textOrNull(col(r, h, 'DOCKET#', 'DOCKET #')),
    full_name: textOrNull(col(r, h, 'FULLNAME', 'FULL NAME')),
    contact: normPhone(col(r, h, 'CONTACT#', 'CONTACT #')),
    guarantor_name: textOrNull(col(r, h, 'GUARANTOR NAME')),
    guarantor_contact: normPhone(col(r, h, 'GUARANTOR CONTACT')),
    disb_date: dateOrNull(col(r, h, 'DISB DATE'), dayFirst),
    expire_date: dateOrNull(col(r, h, 'EXPIRE DATE'), dayFirst),
    chronic_date: dateOrNull(col(r, h, 'CHRONIC DATE'), dayFirst),
    due_date: dateOrNull(col(r, h, 'DUE DATE'), dayFirst),
    last_trans_date: dateOrNull(col(r, h, 'LAST TRANS DATE'), dayFirst),
    status: textOrNull(col(r, h, 'STATUS')),
    ds: dsText(col(r, h, 'D.S')),
    dc: num(col(r, h, 'D.C')),
    days_elapsed: num(col(r, h, 'DAYS ELAPSED')),
    initial_inst: num(col(r, h, 'INITIAL INST')),
    other_inst: num(col(r, h, 'OTHER INST')),
    payment_exp: num(col(r, h, 'PAYMENT EXP.')),
    t_payment: num(col(r, h, 'T.PAYMENT')),
    arrears: num(col(r, h, 'ARREAS', 'ARREARS')),
    balance: num(col(r, h, 'BALANCE')),
    branch: textOrNull(col(r, h, 'BRANCH')),
    team: normTeam(col(r, h, 'TEAM')),
    zone: textOrNull(col(r, h, 'ZONE')),
    nearest_landmark: textOrNull(col(r, h, 'NEAREST LANDMARK')),
    snapshot_type: snapshotType,       // 'initial' | 'current'
    weekday,                            // 'MON'..'SUN'
    snapshot_date: snapshotDate,        // yyyy-mm-dd, pass explicitly -- this is metadata about the FILE, not a column in it
  })).filter(x => x.ref);
}

/** A count column: a whole number or null. Rounded, because an integer column refuses "1.0"
    written as 1.5 by a formula, and one bad cell would fail the whole file. */
function wholeOrNull(v) {
  const n = num(v);
  return n == null ? null : Math.round(n);
}

export function importExpected(csvRows, { snapshotType, snapshotDate, dateOrder }) {
  // The upload route asks once for its report and hands the answer in (as importDefaulters does).
  const dayFirst = (dateOrder || expectedDateOrder(csvRows)).dayFirst;
  return rowsToObjects(csvRows).map(({ raw: r, h }) => ({
    ref: textOrNull(col(r, h, ...REF_HEADERS)),
    docket_no: textOrNull(col(r, h, 'DOCKET#')),
    full_name: textOrNull(col(r, h, 'FULLNAME')),
    contact: normPhone(col(r, h, 'CONTACT#')),
    guarantor_name: textOrNull(col(r, h, 'GUARANTOR NAME')),
    guarantor_contact: normPhone(col(r, h, 'GUARANTOR CONTACT')),
    disb_date: dateOrNull(col(r, h, 'DISB DATE'), dayFirst),
    due_date: dateOrNull(col(r, h, 'DUE DATE'), dayFirst),
    first_schedule_date: dateOrNull(col(r, h, 'FIRST SCHEDULE DATE'), dayFirst),
    last_schedule_date: dateOrNull(col(r, h, 'LAST SCHEDULE DATE'), dayFirst),
    last_trans_date: dateOrNull(col(r, h, 'LAST TRANS DATE'), dayFirst),
    due_summary: dsText(col(r, h, 'DUE SUMMARY')),
    /* N.C -- THE SHEET'S OWN COLUMN, and not the first number of DUE SUMMARY, which is what
       "Count 1" was first built on: "expecting the dc single count are 171, but its 14 on
       presentation". The 171 at N.C 1 read 4-5, 11-12, 7-8 under DUE SUMMARY. A whole number,
       stored as the sheet writes it (db/RUN-ME-039a); blank stays null, never nought, so a sheet
       without the column reads as "unknown" rather than "nobody". */
    nc: wholeOrNull(col(r, h, 'N.C', 'NC', 'N.C.', 'N C', 'N. C')),
    initial_inst: num(col(r, h, 'INITIAL INST')),
    other_inst: num(col(r, h, 'OTHER INST')),
    payment_expected: num(col(r, h, 'PAYMENT EXPECTED')),
    todays_payment: num(col(r, h, "TODAY'S PAYMENT")),
    todays_status: textOrNull(col(r, h, 'TODAYS STATUS')),
    arrears: num(col(r, h, 'ARREAS', 'ARREARS')),
    total_amount: num(col(r, h, 'TOTAL AMOUNT')),
    balance: num(col(r, h, 'BALANCE')),
    branch: textOrNull(col(r, h, 'BRANCH')),
    team: normTeam(col(r, h, 'TEAM')),
    zone: textOrNull(col(r, h, 'ZONE')),
    snapshot_type: snapshotType,        // 'today' | 'tomorrow' | 'yesterday' | 'initial'
    snapshot_date: snapshotDate,
  })).filter(x => x.ref);
}

export function importFollowup(csvRows, { dateOrder } = {}) {
  const dayFirst = (dateOrder || followupDateOrder(csvRows)).dayFirst;
  return rowsToObjects(csvRows).map(({ raw: r, h }) => ({
    ref: textOrNull(col(r, h, 'REF#')),
    team: normTeam(col(r, h, 'TEAM')),
    full_name: textOrNull(col(r, h, 'FULLNAME')),
    contact: normPhone(col(r, h, 'CONTACT#')),
    guarantor_name: textOrNull(col(r, h, 'GUARANTOR NAME')),
    guarantor_contact: normPhone(col(r, h, 'G. CONTACT')),
    disb_date: dateOrNull(col(r, h, 'DISB DATE'), dayFirst),
    last_trans: dateOrNull(col(r, h, 'LAST TRANS'), dayFirst),
    status: textOrNull(col(r, h, 'STATUS')),
    ds: dsText(col(r, h, 'D.S')),
    dc: num(col(r, h, 'D.C')),
    days_elapsed: num(col(r, h, 'DS')),
    rejesho: num(col(r, h, 'REJESHO')),
    arrears: num(col(r, h, 'ARREAS', 'ARREARS')),
    fu_status: textOrNull(col(r, h, 'FU STATUS')),
    promise_date: dateOrNull(col(r, h, 'PROMISE DATE'), dayFirst),
    promise_amt: num(col(r, h, 'PROMISE AMT')),
    last_comment: textOrNull(col(r, h, 'LAST COMMENT')),
    comment_by: textOrNull(col(r, h, 'COMMENT BY')),
    comment_at: dateOrNull(col(r, h, 'COMMENT AT'), dayFirst),
  })).filter(x => x.ref);
}

/** The identity of a comment: who it was about, when it was said, and what was said. Two rows
    agreeing on all three ARE the same comment -- there is no legitimate way to write the same
    sentence about the same customer in the same minute twice.

    This matters because importing years of history is never done in one clean go. A file is
    uploaded, something is wrong with it, it is fixed and uploaded again -- and without an
    identity the second attempt doubles every comment already in, with nothing on screen to say
    so. Keyed this way the database itself collapses the repeat. */
export function commentId(o) {
  const t = v => String(v == null ? '' : v).trim().toUpperCase();
  const hex = createHash('md5')
    .update([t(o.ref), t(o.created_at), t(o.comment), t(o.created_by)].join('|'))
    .digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** The v1 follow-up comment log:
      TIMESTAMP  REF#  TEAM  FULLNAME  COMMENT  FU STATUS  PROMISE DATE  PROMISE AMT  BY
      NEW NUMBER  DOCKET#

    THE TIMESTAMP IS THE WHOLE POINT of this import, and it was the one field being thrown
    away. A v1 export writes "6/22/2026 11:29"; dateOrNull cannot read a date with a clock
    attached and returned null, so every row fell through to `new Date()` -- years of follow-up
    history all stamped with the moment somebody pressed Upload. The thread on each customer
    would have read as one instant, in file order, with every date wrong.

    So: a real timestamp, clock included, in EAT. Both halves of that matter -- the clock keeps
    the afternoon's comments in the order they were made, and reading it as EAT stops an
    evening comment landing on the previous day.

    The day/month order is inferred from the whole column rather than assumed, and applied to
    PROMISE DATE too so one file cannot be read two ways. */
export function importComments(csvRows) {
  const objs = rowsToObjects(csvRows);
  const dayFirst = inferDayFirst(objs.map(({ raw: r, h }) => col(r, h, 'TIMESTAMP')));
  return objs.map(({ raw: r, h }) => {
    const row = {
      ref: textOrNull(col(r, h, 'REF#')),
      docket_no: textOrNull(col(r, h, 'DOCKET#')),
      team: normTeam(col(r, h, 'TEAM')),
      full_name: textOrNull(col(r, h, 'FULLNAME')),
      comment: textOrNull(col(r, h, 'COMMENT')),
      fu_status: textOrNull(col(r, h, 'FU STATUS')),
      promise_date: dateOrNull(col(r, h, 'PROMISE DATE'), dayFirst),
      promise_amt: num(col(r, h, 'PROMISE AMT')),
      new_number: normPhone(col(r, h, 'NEW NUMBER')),
      created_by: textOrNull(col(r, h, 'BY')),
      /* An unreadable stamp falls back to now, as before -- a comment with no date is still
         worth keeping. What is NOT acceptable is a READABLE stamp being silently discarded,
         which is what was happening to every row of a v1 export. */
      created_at: stampOrNull(col(r, h, 'TIMESTAMP'), dayFirst) || new Date().toISOString(),
    };
    row.id = commentId(row);
    return row;
  }).filter(x => x.ref);
}

/** What importComments decided about a file, for the upload screen to report. Reading a date
    column the wrong way round is the kind of mistake that is invisible in the result and
    expensive later, so the file is asked rather than guessed at -- and when it cannot say, the
    person uploading is told which way it was read. */
export function commentsDateOrder(csvRows) {
  const objs = rowsToObjects(csvRows);
  const stamps = objs.map(({ raw: r, h }) => col(r, h, 'TIMESTAMP'));
  const dayFirst = inferDayFirst(stamps);
  const unreadable = objs.filter(({ raw: r, h }) => {
    const v = col(r, h, 'TIMESTAMP');
    return String(v == null ? '' : v).trim() !== '' && stampOrNull(v, dayFirst) == null;
  }).length;
  return { dayFirst, unreadable };
}

/* The spaced variants ('CONTACT #', 'TRACK #') are how the company's own approvals export
   actually writes them -- normalizeHeader keeps a single space, so 'CONTACT #' is NOT
   'CONTACT#', and the customer's phone imported as null off every approved-sales file. */
const LOAN_STAGE_COLUMNS = {
  full_name: ['FULLNAME', 'FULL NAME'],
  contact: ['CONTACT#', 'CONTACT #', 'CONTACT'],
  momo: ['MOMO', 'MOMO#', 'MOMO #'],
  recipient_full_name: ['RECIPIENT FULL NAME'],
  recipient_momo: ['RECIPIENT MOMO'],
  guarantor_name: ['GUARANTOR NAME', 'GUARANTOR'],
  guarantor_contact: ['GUARANTOR CONTACT'],
  region: ['REGION'],
  branch: ['BRANCH'],
  team: ['TEAM'],
  zone: ['ZONE'],
  location: ['LOCATION'],
  nearest_landmark: ['NEAREST LANDMARK'],
  product: ['PRODUCT'],
  disbursement_type: ['DISB MODE', 'DISBURSEMENT TYPE'],
  requested_amt: ['REQUESTED AMT', 'REQUESTED ANT'],
  team_recomm: ['TEAM RECOMM', 'TEAM RECOMMENDATION'],
  previous_balance: ['PREVIOUS BALANCE'],
  principal_amt: ['PRINCIPAL AMT'],
  processing_fee: ['PROCESSING FEE'],
  interest_amt: ['INTEREST AMT'],
  net_disbursed: ['NET DISBURSED'],
  loan_amt: ['LOAN AMT'],
  bank_name: ['BANK', 'BANK NAME'],
  account_no: ['ACCOUNT NO'],
  docket_no: ['DOCKET#', 'DOCKET #'],
  loan_id: ['LOAN ID', 'LOAN_ID', 'LOANID'],
  track_no: ['TRACK#', 'TRACK #', 'TRK#', 'TRACK'],
  // The CALL AGENT who took the application. It was in the schema but never imported, so the
  // dashboard's call-agent board had nothing to group by and fell back to the calls app.
  created_by: ['CREATED BY', 'CREATEDBY', 'AGENT', 'AGENT ID'],
  disb_status: ['DISB STATUS'],
  disb_date: ['DISB DATE'],
  approved_date: ['APPROVED DATE'],
  approved_by: ['APPROVED BY'],
  disbursed_by: ['DISBURSED BY'],
  assigned_by: ['ASSIGNED BY'],
};

const NUMERIC_LOAN_FIELDS = new Set([
  'requested_amt', 'team_recomm', 'previous_balance', 'principal_amt',
  'processing_fee', 'interest_amt', 'net_disbursed', 'loan_amt',
]);
const DATE_LOAN_FIELDS = new Set(['disb_date', 'approved_date']);

/* AN APPLICATION-STAGE UPLOAD ANSWERS TO THE CHOSEN DATE, AND ONLY TO IT.

     "uploading unassigned and assigned apps should adhere to the chosen date at uploads
      not the date inside sheet data"

   The company's exports come off one register that carries EVERY column for every row, so
   an applications sheet can arrive with an APPROVED DATE column on loans nobody has
   approved. Importing it stamped an approval date onto stage-'assigned' rows -- and every
   board that windows on approved_date then counted the app under the sheet's date rather
   than the day the admin chose at upload. For the stages BEFORE approval, the file's date
   columns are noise and are not imported; approved and disbursed keep them, because there
   the date inside the file is the very thing the report is about. */
const PRE_APPROVAL_STAGES = new Set(['unassigned', 'unassessed', 'assessed', 'assigned', 'pending_approval']);

/** One importer for all 8 loan-pipeline stages -- pass the stage name matching the
    loan_stage enum ('unassigned', 'assigned', ... 'disbursed') and it maps whatever
    columns that particular sheet export actually has; every stage's CSV has a
    different subset of these columns, which is fine, everything else is left null. */
/** WHAT MAKES TWO ROWS THE SAME LOAN.
    The whole point of the loans table is that a loan is ONE row whose `stage` moves, instead
    of the same loan living in eight separate sheets. That only holds if the system can
    recognise a loan it has already seen -- otherwise uploading Unassigned, then Assigned, then
    Approved for the same loan creates three rows, and re-uploading Approved doubles the
    sales figure.

    The identity is the loan's own number where the export carries one, and the customer plus
    their loan sequence where it does not. Deliberately NOT including stage or any amount: a
    loan that advances a stage, or whose amount is corrected, is still the same loan. */
export function loanIdentity(o) {
  const t = v => String(v == null ? '' : v).trim().toUpperCase();
  return t(o.loan_id) || t(o.docket_no)
    || [t(o.track_no), t(o.full_name), t(o.contact)].filter(Boolean).join('|');
}

/** The identity, turned into the row's primary key so the database itself refuses a
    duplicate. Same trick call_logs already uses: dedup by construction, not by remembering
    to check. md5 is used as a fingerprint here, never as security -- and the SQL migration
    computes the identical value with md5(...)::uuid so existing rows re-key to match. */
export function loanId(o) {
  const hex = createHash('md5').update(loanIdentity(o)).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Which way round this file writes its dates, decided over the WHOLE date column rather than
    one value at a time. Exported so the upload can say what it decided -- reading a date column
    the wrong way round moves history by months and looks entirely reasonable in the result. */
export function loansDateOrder(csvRows, nearDate) {
  const objs = rowsToObjects(csvRows);
  const vals = [];
  for (const { raw: r, h } of objs) {
    for (const field of DATE_LOAN_FIELDS) {
      const v = col(r, h, ...(LOAN_STAGE_COLUMNS[field] || []));
      if (v != null && v !== '') vals.push(v);
    }
  }
  /* Evidence first -- a 22 in the first component can only be a day, and that settles it. Only
     when a file offers no evidence at all does the shape of the result get a say; and when the
     shape cannot tell either (one day's report, every value alike), the day it was uploaded
     does -- see nearestToDayIsDayFirst. */
  const byEvidence = inferDayFirst(vals);
  if (byEvidence !== null) return byEvidence;
  const bySpan = tightestSpanIsDayFirst(vals);
  if (bySpan !== null) return bySpan;
  return nearDate ? nearestToDayIsDayFirst(vals, nearDate) : null;
}

/* THE APPROVED DATE DECIDES WHICH MONTH A SALE BELONGS TO, and it was being read one value at
   a time with no knowledge of the column it came from.

     "i uploaded approved and now getting 0 sales!"
     "Replaced 7 days, 2026-03-08 to 2026-10-08"

   Their file's APPROVED DATE is 8/6/2026 -- the sixth of August. Read day-first that is the
   eighth of June, and a report covering the first week of August landed as the eighth of six
   different months. Nothing was in August, so August's sales were zero. The rows were all
   there; every one of them was filed under the wrong month.

   dateOrNull already takes the order as an argument -- the comments importer has passed it
   since the v1 history import -- and this simply did not. Now the whole column decides once,
   and every date in the file is read the same way. */
export function importLoans(csvRows, stage, dayFirst) {
  const order = dayFirst === undefined ? loansDateOrder(csvRows) : dayFirst;
  return rowsToObjects(csvRows).map(({ raw: r, h }) => {
    const obj = { stage };
    /* ONLY THE COLUMNS THIS FILE ACTUALLY HAS. Each stage's export carries its own subset --
       the approvals report has no DISB DATE, the applications report has no APPROVED DATE --
       and building every field regardless manufactured a null for each absent one. One loan is
       ONE row whose stage moves, written to by upsert, and an upsert writes exactly the columns
       in the payload: so appending Approved for a loan the pipeline already knew erased the
       call agent, the disbursement facts, whatever the earlier stage had filled in. Same rule
       as the leaders sheet: absent means "not talking about this", a present-but-blank cell
       still clears. */
    for (const [field, candidates] of Object.entries(LOAN_STAGE_COLUMNS)) {
      if (!candidates.some(n => h[normalizeHeader(n)] !== undefined)) continue;
      // The chosen upload date rules the application stages -- see PRE_APPROVAL_STAGES.
      if (DATE_LOAN_FIELDS.has(field) && PRE_APPROVAL_STAGES.has(String(stage))) continue;
      const v = col(r, h, ...candidates);
      obj[field] = field === 'team' ? normTeam(v) : NUMERIC_LOAN_FIELDS.has(field) ? num(v) : DATE_LOAN_FIELDS.has(field) ? dateOrNull(v, order) : textOrNull(v);
    }
    return obj;
  }).filter(x => x.full_name).map(o => ({ ...o, id: loanId(o), updated_at: new Date().toISOString() }));
}

/* THE WHOLE SHEET, so the file that Teams & Staff exports goes straight back in after a few
   cells are changed. It used to read eight columns; the offline sheet has twenty-three, and
   every one it did not read was silently dropped on the way back -- which turns "download,
   edit, upload" into "download, edit, upload, then re-type the phone numbers by hand".

   Columns added by a migration are read the same as any other. api/upload.js drops the ones a
   database has not got yet rather than failing the whole file, exactly as saveTeam does. */
/* =====================================================================================
   A COLUMN THE FILE DOES NOT HAVE MUST BE LEFT ALONE, NOT SET TO NOTHING.

     "i uploaded teams and leaders sheet to update credit ID and i can see lost all team codes"

   This built EVERY column on every row, and `col()` returns null when the header is not there.
   The upsert then wrote those nulls. So a sheet without a TEAM CODE column did not leave the
   codes alone -- it ERASED them, on all seventy-eight teams, in one upload, and reported
   success. The same was true of every other column the file happened not to carry: the phone
   numbers, the region, the zone.

   That is the same lesson the officers' register taught two weeks ago, on a table where it cost
   a week: a PostgREST upsert updates exactly the columns in the payload, so the way to preserve
   a value is NOT TO MENTION IT. Here the fix is to look at the file's own header row and send
   only what it actually carries.

   A BLANK CELL IN A COLUMN THE FILE HAS still clears the value -- that is how somebody removes
   a leader, and it is a different act from not having the column at all. The distinction is
   the whole point: absent means "I am not talking about this", empty means "make it empty". */
function teamCell(r, h, mapper, ...names) {
  for (const n of names) {
    if (h[normalizeHeader(n)] !== undefined) return { has: true, value: mapper(col(r, h, ...names)) };
  }
  return { has: false };
}

export function importTeams(csvRows) {
  return rowsToObjects(csvRows).map(({ raw: r, h }) => {
    const out = { team: normTeam(col(r, h, 'TEAM')) };
    const put = (key, mapper, ...names) => {
      const got = teamCell(r, h, mapper, ...names);
      if (got.has) out[key] = got.value;
    };
    put('team_code', textOrNull, 'TEAM CODE', 'TEAM_CODE', 'MSIMBO', 'MSIMBO / CODE', 'CODE');
    put('region', textOrNull, 'REGION');
    put('zone', textOrNull, 'ZONE');
    put('branch', textOrNull, 'BRANCH');
    put('opm', nameOrNull, 'OPM');
    put('opm_no', normPhone, 'OPM NO', 'OPM_NO');
    put('recovery', nameOrNull, 'RECOVERY');
    put('recovery_no', normPhone, 'RECOVERY NO', 'RECOVERY_NO');
    put('recovery_id', nameOrNull, 'REC ID', 'RECOVERY ID');
    put('gmo', nameOrNull, 'GMO');
    put('gmo_no', normPhone, 'GMO NO', 'GMO_NO');
    put('gmo_id', nameOrNull, 'GMO ID');
    put('manager', nameOrNull, 'MANAGER');
    put('manager_no', normPhone, 'MANAGER NO', 'MANAGER_NO');
    put('manager_id', nameOrNull, 'MANAGER ID');
    put('credit', nameOrNull, 'C. ANALYST', 'CREDIT');
    put('credit_no', normPhone, 'CREDIT NO', 'C. ANALYST NO');
    /* CREDIT ID IS BACK, as plain storage. It was dropped ("dont use IDs in the approved
       report ... not using it") because the sale-approvals board matched an analyst by this ID
       and that matching was replaced with matching by NAME -- and that replacement is
       untouched: nothing reads this column for that any more. What changed is the sheet itself,
       which carries an ID beside every role now, apparently a staff/payroll number rather than
       a report key. Storing it is what "the same shape the importer reads" requires; nothing
       downstream depends on it. */
    put('credit_id', nameOrNull, 'CREDIT ID');
    /* EARLY COL, not EXPECTED -- "my final thought of the teams and staff table" renamed this
       role on the sheet. Both spellings land on the same column, so a file from before the
       rename still reads in exactly as it always did. */
    put('expected', nameOrNull, 'EARLY COL', 'EXPECTED');
    put('expected_no', normPhone, 'EARLY COL NO', 'EXPECTED NO', 'EXPECTED_NO');
    put('early_col_id', nameOrNull, 'EARLY COL ID');
    put('bike', nameOrNull, 'BIKE');
    put('bike_no', normPhone, 'BIKE NO', 'BIKE_NO');
    put('bike_id', nameOrNull, 'BIKE ID');
    put('legal', nameOrNull, 'LEGAL');
    put('legal_no', normPhone, 'LEGAL NO', 'LEGAL_NO');
    put('legal_id', nameOrNull, 'LEGAL ID');
    put('collection', nameOrNull, 'COLLECTION');
    put('collection_no', normPhone, 'COL NO', 'COLLECTION NO');
    put('collection_id', nameOrNull, 'COL ID', 'COLLECTION ID');
    return out;
  }).filter(x => x.team);
}

/* =====================================================================================
   RECEIVED PAYMENTS -- five columns that never matched, and the one that stopped the upload.

     "This file has no readable dates in its 'paid at' column, so there is no day to replace."

   col() matches a header by its exact normalised name. This importer asked for names the
   report does not use, and every mismatch imported as NULL in silence:

     the sheet says          this asked for       result
     PAYMENT DATE            DATE                 no date at all -- and Replace REFUSES a file
                                                  with no readable dates, which is the error
     CONTACT NO              CUSTOMER NO          the customer's number, blank
     CUSTOMER REF NO         REF NO               the loan reference, blank
     PHONE NUMBER            PAYMENT NO           the paying number, blank

   Four blank columns on a payments report, and a fifth failure that blocked the upload
   outright. Only the date announced itself; the other three had been arriving empty every
   time, because A HEADER THAT MATCHES NOTHING IS INDISTINGUISHABLE FROM A COLUMN OF EMPTY
   CELLS. That is the same fault that had CUSTOMER NO and PAYMENT NO blank on Abnormal
   Payments, and it is why every candidate list here now carries the real sheet's spelling
   FIRST and the older ones after it -- both work, and nothing already uploaded stops working.

   REF ID is now kept too. The report carries it, the abnormal-payments report carries it, and
   it is the id that reconciles a payment against the carrier's own record.

   THE DAY/MONTH ORDER IS INFERRED FROM THE WHOLE COLUMN, not assumed. "8/8/2026" is safe
   either way; "9/8/2026" is the 9th of August or the 8th of September, and a payments report
   read the wrong way round moves money between months. Every other date-bearing importer here
   already did this -- this one did not, which was a real risk sitting quietly behind the
   header bug. */
/** A PAYMENT IS STORED ONCE, HOWEVER OFTEN ITS SHEET IS UPLOADED.

      "i randomly upload received payments, so sometimes they are duplicate we shouldnt store
       duplicates"

    The identity is the carrier's own TRANSACTION ID where the sheet carries one -- it names one
    movement of money and nothing else ever shares it. Where a row has none (a bank deposit
    typed by hand), it is the date, the customer's ref, the amount, the paying phone and the
    sender together: the same amount from the same phone for the same customer on the same day
    is the same payment. Same trick as loanId: the identity becomes the row's primary key, so
    the DATABASE refuses the second copy (upload.js writes this table with ignoreDuplicates) and
    nobody has to remember to check. db/RUN-ME-035 computes the identical key in SQL to re-key
    and de-duplicate what was stored before this existed. */
export function paymentIdentity(o) {
  const t = v => String(v == null ? '' : v).trim().toUpperCase();
  // String(Number(x)) so 5000, "5000" and "5000.00" are one amount, as they are one payment.
  const amt = String(Number(o.amount_paid) || 0);
  return t(o.transaction_id)
    || [t(o.paid_at).slice(0, 10), t(o.ref_no), amt, t(o.payment_no), t(o.sender_name)].join('|');
}
export function paymentId(o) {
  const hex = createHash('md5').update(paymentIdentity(o)).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function importReceivedPayments(csvRows, { dateOrder } = {}) {
  const objs = rowsToObjects(csvRows);
  const dayFirst = (dateOrder || paymentsDateOrder(csvRows)).dayFirst;
  return objs.map(({ raw: r, h }) => withPaymentId_({
    paid_at: dateOrNull(col(r, h, ...PAYMENT_DATE_COLUMNS), dayFirst),
    team: normTeam(col(r, h, 'TEAM')),
    customer_name: textOrNull(col(r, h, 'CUSTOMER NAME')),
    customer_no: normPhone(col(r, h, 'CONTACT NO', 'CUSTOMER NO', 'CUSTOMER NUMBER', 'CONTACT NUMBER')),
    transaction_id: textOrNull(col(r, h, 'TRANSACTION ID')),
    ref_no: textOrNull(col(r, h, 'CUSTOMER REF NO', 'REF NO', 'CUSTOMER REF', 'REF#')),
    ref_id: textOrNull(col(r, h, 'REF ID')),
    amount_paid: num(col(r, h, 'AMOUNT PAID', 'AMOUNT', 'PAID')),
    payment_no: textOrNull(col(r, h, 'PHONE NUMBER', 'PAYMENT NO', 'PAYMENT NUMBER', 'PHONE NO')),
    sender_name: textOrNull(col(r, h, 'SENDER NAME')),
  }));
}
// The id is derived from the row's OWN fields, so it is stamped after they are read.
const withPaymentId_ = row => ({ id: paymentId(row), ...row });

/** 'ALL' or blank -> null (the ALL-teams convention auth.js already honors); otherwise a
    comma/semicolon list -> text[]. Used by the two admin sheets below. */
function listOrNull(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s || s.toUpperCase() === 'ALL') return null;
  const items = s.split(/[;,]/).map(x => x.trim()).filter(Boolean);
  return items.length ? items : null;
}

/** The workbook's Access Codes tab (CODE | NAME | ROLE | TEAMS | TABS) -> access_codes
    rows, so codes are managed by re-uploading the sheet instead of writing SQL. Rows
    missing any of code/name/role are skipped rather than half-inserted. */
export function importAccessCodes(csvRows) {
  return rowsToObjects(csvRows).map(({ raw: r, h }) => ({
    code: textOrNull(col(r, h, 'CODE')),
    name: textOrNull(col(r, h, 'NAME')),
    role: textOrNull(col(r, h, 'ROLE')),
    teams: listOrNull(col(r, h, 'TEAMS')),
    tabs: listOrNull(col(r, h, 'TABS')) || [],
  })).filter(x => x.code && x.name && x.role);
}

/** The workbook's User Roles tab (ROLE | TABS) -> roles rows. */
export function importUserRoles(csvRows) {
  return rowsToObjects(csvRows).map(({ raw: r, h }) => ({
    role: textOrNull(col(r, h, 'ROLE')),
    tabs: listOrNull(col(r, h, 'TABS')) || [],
  })).filter(x => x.role);
}

/* ---------------------------------------------------------------------------------------
   The remaining live sheets. Without these, migrating "everything" would silently leave the
   operational registers, the call history and the tuning values behind in Sheets -- which is
   exactly the data nobody notices is missing until the day they need it.
   --------------------------------------------------------------------------------------- */

/** THE SAME RULE FOR THE ABNORMAL SHEET -- "The abnormal table too.. and it contains
    duplicates too". The carrier's TRANSACTION ID, else its REF ID, else the customer's ref,
    the amount, the paying phone and the sender together (this sheet carries no date of its
    own; created_at is the upload's stamp, which two uploads of one row would not share).
    db/RUN-ME-036 computes the identical key in SQL. */
export function abnormalIdentity(o) {
  const t = v => String(v == null ? '' : v).trim().toUpperCase();
  const amt = String(Number(o.paid) || 0);
  return t(o.transaction_id) || t(o.ref_id)
    || [t(o.ref_no), amt, t(o.phone_number), t(o.sender_name)].join('|');
}
export function abnormalId(o) {
  const hex = createHash('md5').update(abnormalIdentity(o)).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function importAbnormal(csvRows) {
  return rowsToObjects(csvRows).map(({ raw: r, h }) => ({
    gmo: textOrNull(col(r, h, 'GMO')),
    team: normTeam(col(r, h, 'TEAM')),
    pmo: textOrNull(col(r, h, 'PMO')),
    /* THE TWO THAT WERE ARRIVING EMPTY, EVERY TIME.
       col() matches a header by its exact normalised name, and these asked only for
       'CONTACT NO' and 'PHONE NUMBER'. The sheet's headers are CUSTOMER NO and PAYMENT NO --
       so neither ever matched, and the customer's number and the paying number imported as
       NULL on every abnormal-payments upload since the beginning. Two blank columns on the
       one report whose entire purpose is to let somebody ring the payer and ask what the
       money was.

       Nothing warned about it: a header that matches nothing is indistinguishable from a
       column of empty cells, which is exactly why this survived so long. Both spellings are
       accepted now, the sheet's own first. */
    contact_no: normPhone(col(r, h, 'CUSTOMER NO', 'CUSTOMER NUMBER', 'CONTACT NO', 'CONTACT NUMBER')),
    phone_number: normPhone(col(r, h, 'PAYMENT NO', 'PAYMENT NUMBER', 'PHONE NUMBER', 'PHONE NO')),
    ref_no: textOrNull(col(r, h, 'REF NO')),
    ref_id: textOrNull(col(r, h, 'REF ID')),
    customer_name: textOrNull(col(r, h, 'CUSTOMER NAME')),
    sender_name: textOrNull(col(r, h, 'SENDER NAME')),
    transaction_id: textOrNull(col(r, h, 'TRANSACTION ID')),
    paid: num(col(r, h, 'PAID')),
    payment: textOrNull(col(r, h, 'PAYMENT')),
  })).filter(x => x.ref_no || x.customer_name || x.transaction_id)
    // The id is derived from the row's OWN fields, so it is stamped after they are read.
    .map(x => ({ id: abnormalId(x), ...x }));
}

/* THE COMPANY'S OWN SHEETS READ THEIR DATES THE SAME WAY AS EVERY OTHER UPLOAD (handbook Part 89).

     "just study the dates if the position of month starts then day or vice versa trim the same for
      the rest not to stay contradicted.. since that I think affects multiple lists in the system so
      pass through how you cumpute uploaded dates" -- the owner, 16 Nov 2026

   The complaints, restructures, call-users and call-history sheets were the last four that read a
   slash date with no look at the file around it, so a `9/7/2026` in a file that writes month-first
   (it has an `11/16/2026` in it) came out as the ninth of July beside the sixteenth of November.
   Now each sheet's own date columns are pooled and read by the one rule that already existed
   (`inferDayFirst`: one unambiguous value anywhere decides every value in the file); a sheet that
   shows no clue, or proves day-first, is read exactly as it always was. And a date that carries a
   clock ("24/09/2026 10:15", what a spreadsheet's timestamp column exports) is read by its date part
   (`dateCell_`, below, the notices importer's own): `dateOrNull` wants a bare date and gave null for
   it, which these four then replaced with THE MOMENT OF THE UPLOAD without saying so. */
const COMPLAINT_DATE_COLUMNS = [['TIMESTAMP', 'DATE'], 'RESOLVED AT'];
const RESTRUCTURE_DATE_COLUMNS = ['START DATE', 'APPROVED AT', 'TIMESTAMP'];
const CALL_USER_DATE_COLUMNS = ['REGISTERED AT', 'LAST SYNC'];
const CALL_LOG_DATE_COLUMNS = ['CALL DATE', 'SYNCED AT'];

export function importComplaints(csvRows) {
  const objs = rowsToObjects(csvRows);
  const dayFirst = dayFirstOf_(objs, COMPLAINT_DATE_COLUMNS);
  return objs.map(({ raw: r, h }) => ({
    ref: complaintRefClean(textOrNull(col(r, h, ...REF_HEADERS))),      // a REF or a docket is stored as its digits, as a typed complaint's is (docket.js, handbook Part 217)
    team: normTeam(col(r, h, 'TEAM')),
    complainant: textOrNull(col(r, h, 'COMPLAINANT')),
    phone: normPhone(col(r, h, 'PHONE')),
    category: textOrNull(col(r, h, 'CATEGORY')),
    channel: textOrNull(col(r, h, 'CHANNEL')),
    details: textOrNull(col(r, h, 'DETAILS')),
    status: textOrNull(col(r, h, 'STATUS')) || 'Open',
    resolution: textOrNull(col(r, h, 'RESOLUTION')),
    logged_by: textOrNull(col(r, h, 'BY')),
    resolved_by: textOrNull(col(r, h, 'RESOLVED BY')),
    resolved_at: dateOrNull(dateCell_(col(r, h, 'RESOLVED AT')), dayFirst),
    created_at: dateOrNull(dateCell_(col(r, h, 'TIMESTAMP', 'DATE')), dayFirst) || new Date().toISOString(),
  })).filter(x => x.complainant);
}

export function importRestructures(csvRows) {
  const objs = rowsToObjects(csvRows);
  const dayFirst = dayFirstOf_(objs, RESTRUCTURE_DATE_COLUMNS);
  return objs.map(({ raw: r, h }) => ({
    ref: textOrNull(col(r, h, ...REF_HEADERS)),
    team: normTeam(col(r, h, 'TEAM')),
    full_name: textOrNull(col(r, h, 'FULLNAME')),
    contact: normPhone(col(r, h, 'CONTACT#')),
    guarantor: textOrNull(col(r, h, 'GUARANTOR')),
    guarantor_contact: normPhone(col(r, h, 'G.CONTACT', 'GUARANTOR CONTACT')),
    arrears: num(col(r, h, 'ARREARS', 'ARREAS')),
    dc: num(col(r, h, 'DC')),
    first_inst: num(col(r, h, 'FIRST INST')),
    remaining: num(col(r, h, 'REMAINING')),
    interest_on: textOrNull(col(r, h, 'INTEREST ON')),
    interest_amt: num(col(r, h, 'INTEREST AMT')),
    total: num(col(r, h, 'TOTAL')),
    installments: num(col(r, h, 'INSTALLMENTS')),
    inst_amt: num(col(r, h, 'INST AMT')),
    start_date: dateOrNull(dateCell_(col(r, h, 'START DATE')), dayFirst),
    status: textOrNull(col(r, h, 'STATUS')) || 'Pending',
    requested_by: textOrNull(col(r, h, 'REQUESTED BY')),
    approved_by: textOrNull(col(r, h, 'APPROVED BY')),
    approved_at: dateOrNull(dateCell_(col(r, h, 'APPROVED AT')), dayFirst),
    reject_reason: textOrNull(col(r, h, 'REJECT REASON')),
    notes: textOrNull(col(r, h, 'NOTES')),
    created_at: dateOrNull(dateCell_(col(r, h, 'TIMESTAMP')), dayFirst) || new Date().toISOString(),
  })).filter(x => x.ref);
}

/* THE GOOGLE SHEETS REGISTER COMES IN AS IT IS -- "Its time for the legal unit to shift". The
   DemandNotices tab of the sheet system writes
     NoticeID | Timestamp | AccessCode | LegalOfficer | REF# | CustName | Contact | NoticeDate |
     NoticeDays | FineAmount | TotalDemand | ArrearsAtNotice | CurrentArrears | Difference |
     Status | Team | OtherInst
   and every one of those spellings is accepted beside the portal's own, so the years of
   notices already served land under the same references the customers hold. CurrentArrears,
   Difference and Status are NOT imported: they were sheet formulas against a deck that has
   moved on, and the Legal screen works them out live against today's.

   ONE ROW PER NOTICE, HOWEVER OFTEN THE REGISTER IS UPLOADED: the row's id is its notice
   reference (HMCL/HEN/24/09/2026-4), so an upload of the same register twice is the same rows
   twice -- upserted, never doubled. A row with no reference is keyed on its own facts. */
/* ONE ROW PER KUMB.NA. -- the table keeps one notice per notice reference (the unique index
   idx_demand_notice_id), so that is the row's identity. Keying on the customer alone ("replace
   by ref no") ran a re-upload straight into that index -- "duplicate key value violates unique
   constraint idx_demand_notice_id" -- the moment a Kumb.Na. stood on two lines: the same letter
   listed twice, or listed again corrected. Those are ONE notice, the file's last line's columns
   (upload.js dedupeByKey); the same customer under two Kumb.Na. is two notices. A line with no
   Kumb.Na. is keyed on its customer and its place in the file (seq). "All the columns could go
   wrong" is still honoured: the upload clears the earlier uploaded notices by REF NO AND by
   Kumb.Na. before writing (upload.js replaceNoticesByRef), so whichever of the two was
   corrected, the earlier row is replaced rather than doubled. */
export function noticeRowId(o, seq = 0) {
  const t = v => String(v == null ? '' : v).trim().toUpperCase();
  const key = t(o.notice_id) ? 'kumb|' + t(o.notice_id) : 'ref|' + t(o.ref) + '|' + seq;
  const hex = createHash('md5').update('notice|' + key).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/* THE DATE PART OF A CELL THAT CARRIES A CLOCK. The sheet's NoticeDate is a datetime
   ("5/13/2026 3:00:00" in a CSV, "2026-05-13 03:00" off the XLSX path), and dateOrNull wants a
   bare date: the whole column was coming back null, and every notice with it. The clock is
   dropped BEFORE the date is read -- never converted through UTC, where 00:30 in the office
   is the evening before. */
/* A date written WITH SPACES ("9 July 2026", "Jul 9, 2026", "Thu, 09 Jul 2026") is read whole: cut at its first space it was "9", and
   the new formats (parse.js, handbook Part 95) never reached the company's own sheets. Whatever else a cell holds is cut at its first
   space exactly as before. Only WHETHER the cell reads is asked here, and the order of the file never changes that (it only decides which of
   two dates), so the order handed in below is not a reading of anything. */
const dateCell_ = v => {
  if (v instanceof Date) return v;
  const whole = String(v == null ? '' : v).trim();
  return whole && dateOrNull(whole, true) !== null ? whole : whole.split(/\s+/)[0];
};

/* DATES THE FILE CARRIED THAT NO READER COULD READ (handbook Part 96).

     "... different excels might come with different fomarts am not sure." -- the owner, 17 Nov 2026

   A cell that holds something and does not read as a date came back as NULL and the row went in with an empty date --
   or, where the sheet needs one, with the moment of the upload -- and nothing on the screen said so. This counts them
   per upload and keeps a few examples, from the SAME column lists the importers use (one definition of which columns
   of a sheet are dates) and the SAME reader, so a cell is only counted when the importer really did lose it.
   Arithmetic over cells already in hand: no read, no write.

   NOT counted: an empty cell, and the ways the loan system and the company's sheets say "no date" on purpose
   (a dash, N/A, nil, none, null, TBD, hakuna, a bare 0, "No Due Date"). */
const NO_DATE_ = /^(?:[-\u2010-\u2015_.\u00B7]+|n\/?a|nil|none|null|tbd|hakuna|0+|no\s+due\s+date)$/i;
function unreadableIn_(objs, columns, reader) {
  let count = 0;
  const examples = [];
  for (const { raw: r, h } of objs) {
    for (const c of columns) {
      const v = col(r, h, ...[].concat(c));
      const t = String(v == null ? '' : v).trim();
      if (!t || NO_DATE_.test(t) || reader(v) !== null) continue;
      count++;
      const ex = t.length > 30 ? t.slice(0, 30) + '\u2026' : t;
      if (examples.length < 3 && !examples.includes(ex)) examples.push(ex);
    }
  }
  return { count, examples };
}
const NOTICE_DATE_COLUMNS = [['NOTICE DATE', 'NOTICEDATE'], 'TIMESTAMP'];
/** {count, examples} for an upload of this type, or null for a type that carries no date column worth counting (the comments log counts
    its own stamps, `commentsDateOrder`). WHETHER a cell reads never depends on the order of the file (the order only picks between two
    dates that both exist: with both parts twelve or under both readings are real dates, and with one over twelve the part decides),
    so no order is asked: the one handed to the reader below is not a reading of anything. The company's own sheets are read the way
    their importers read them, a date written with spaces whole and anything else cut at its first space (`dateCell_`). */
export function unreadableDatesOf(type, csvRows, { stage } = {}) {
  const objs = rowsToObjects(csvRows);
  const plain = columns => unreadableIn_(objs, columns, v => dateOrNull(v, true));
  const own = columns => unreadableIn_(objs, columns, v => dateOrNull(dateCell_(v), true));
  switch (type) {
    case 'defaulters-current': case 'defaulters-initial': return plain(DEFAULTER_DATE_COLUMNS);
    case 'expected-today': case 'expected-tomorrow': case 'expected-yesterday': case 'expected-initial': return plain(EXPECTED_DATE_COLUMNS);
    case 'followup': return plain(FOLLOWUP_DATE_COLUMNS);
    case 'received': return plain([PAYMENT_DATE_COLUMNS]);
    // the application stages ignore the file's own date columns (PRE_APPROVAL_STAGES), so nothing there is lost
    case 'loans': return PRE_APPROVAL_STAGES.has(String(stage)) ? { count: 0, examples: [] } : plain([LOAN_STAGE_COLUMNS.disb_date, LOAN_STAGE_COLUMNS.approved_date]);
    case 'complaints': return own(COMPLAINT_DATE_COLUMNS);
    case 'restructures': return own(RESTRUCTURE_DATE_COLUMNS);
    case 'call-users': return own(CALL_USER_DATE_COLUMNS);
    case 'call-logs': return own(CALL_LOG_DATE_COLUMNS);
    case 'demand-notices': return own(NOTICE_DATE_COLUMNS);
    default: return null;
  }
}

export function importDemandNotices(csvRows) {
  const objs = rowsToObjects(csvRows);
  /* Which way round the sheet writes its slash dates, from EVERY dated column it has: the
     notice dates alone can be a week of 5/13s that say nothing, while the timestamps beside
     them carry a 5/14 or a 5/23 that settles it for both. */
  const dayFirst = inferDayFirst(objs.flatMap(({ raw: r, h }) =>
    [col(r, h, 'NOTICE DATE', 'NOTICEDATE'), col(r, h, 'TIMESTAMP')]));
  const seen = new Map();   // ref -> lines of this file already carrying it: the key of a line with no Kumb.Na.
  return objs.map(({ raw: r, h }) => {
    /* THE TIMESTAMP, ON ITS OWN DAY. A cell with a clock keeps it (24/09/2026 10:15 is
       07:15Z). A bare date ("7/13/2026") used to land at midnight EAT, which is 21:00Z the
       evening before, and the Legal tab then said the notice was issued a day early --
       "Issued by SAID MPANYU · 2026-07-12" for a 7/13 row. It lands at noon EAT now. */
    const stampCell = col(r, h, 'TIMESTAMP');
    const hasClock = /\d{1,2}:\d{2}/.test(String(stampCell == null ? '' : stampCell));
    const stamp = hasClock ? stampOrNull(stampCell, dayFirst) : null;
    const stampDay = dateOrNull(dateCell_(stampCell), dayFirst);
    const row = {
      notice_id: textOrNull(col(r, h, 'NOTICE ID', 'NOTICEID', 'KUMB.NA.', 'KUMB NA', 'REFERENCE NO')),
      ref: textOrNull(col(r, h, ...REF_HEADERS)),
      team: normTeam(col(r, h, 'TEAM')),
      full_name: textOrNull(col(r, h, 'FULLNAME', 'FULL NAME', 'CUSTNAME', 'CUSTOMER NAME', 'CUSTOMER')),
      contact: normPhone(col(r, h, 'CONTACT#', 'CONTACT', 'CONTACT #', 'PHONE')),
      notice_date: dateOrNull(dateCell_(col(r, h, 'NOTICE DATE', 'NOTICEDATE')), dayFirst),
      notice_days: num(col(r, h, 'NOTICE DAYS', 'NOTICEDAYS')),
      paid_count: num(col(r, h, 'PAID COUNT', 'PAIDCOUNT')),
      fine: num(col(r, h, 'FINE', 'FINEAMOUNT', 'FINE AMOUNT')),
      principal_remaining: num(col(r, h, 'PRINCIPAL REMAINING', 'PRINCIPALREMAINING')),
      total_demand: num(col(r, h, 'TOTAL DEMAND', 'TOTALDEMAND')),
      arrears_at_notice: num(col(r, h, 'ARREARS AT NOTICE', 'ARREARSATNOTICE')),
      other_inst: num(col(r, h, 'OTHER INST', 'OTHERINST')),
      issued_by: textOrNull(col(r, h, 'BY', 'ISSUED BY', 'LEGALOFFICER', 'LEGAL OFFICER')),
      // The sheet's Timestamp carries a clock ("24/09/2026 10:15"); a bare date is kept too.
      created_at: stamp || (stampDay ? stampDay + 'T09:00:00Z' : new Date().toISOString()),
    };
    const k = String(row.ref == null ? '' : row.ref).trim().toUpperCase();
    const seq = seen.get(k) || 0;
    seen.set(k, seq + 1);
    row.id = noticeRowId(row, seq);
    return row;
  }).filter(x => x.ref);
}

/* THE PMO DEDUCTION REGISTER, AS THE GOOGLE SHEET EXPORTS IT -- "i also want to build the pmo
   deduction pannel shift from google sheets into the pmo portal". Sheet1's sixteen columns:
   TIMESTAMP, PMO DEPT, PMO NAME, TEAM, JINA LA MTEJA, REF NO YA MTEJA, JINA LA STAFF
   MTUHUMIWA, KIASI ALICHOKULA, TAREHE ALIYOPOKEA, TAREHE YA UGUNDUZI / KIKAO, MAAUMUZI
   (MAELEZO), MAKATO (KIASI), CHA KULIPIWA MTEJA, HR NOTES, DEDUCTED AMOUNT (HR), REMAINING
   AMOUNT. One row per accused staff; the rows of one submission share a TIMESTAMP, which is
   what makes them one case (the sheet's own caseKey). Keyed on the row's own facts, so the
   register can be uploaded again after a correction without doubling. */
export const md5Uuid_ = s => {
  const hex = createHash('md5').update(s).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};
export function deductionCaseId(o) {
  const t = v => String(v == null ? '' : v).trim().toUpperCase();
  return md5Uuid_('deduction-case|' + [t(o.submitted_at), t(o.customer), t(o.ref)].join('|'));
}
export function deductionRowId(o) {
  const t = v => String(v == null ? '' : v).trim().toUpperCase();
  return md5Uuid_('deduction|' + [t(o.submitted_at), t(o.customer), t(o.ref), t(o.staff)].join('|'));
}
export function importDeductions(csvRows) {
  const objs = rowsToObjects(csvRows);
  const dayFirst = inferDayFirst(objs.flatMap(({ raw: r, h }) =>
    [col(r, h, 'TIMESTAMP'), col(r, h, 'TAREHE ALIYOPOKEA'), col(r, h, 'TAREHE YA UGUNDUZI / KIKAO', 'TAREHE YA UGUNDUZI')]));
  return objs.map(({ raw: r, h }) => {
    const stampCell = col(r, h, 'TIMESTAMP');
    const stamp = stampOrNull(stampCell, dayFirst);
    const day = stamp ? null : dateOrNull(dateCell_(stampCell), dayFirst);
    const row = {
      // The clock as the sheet wrote it; a bare date lands at noon so it stays on its own day.
      submitted_at: stamp || (day ? day + 'T12:00:00Z' : null),
      dept: textOrNull(col(r, h, 'PMO DEPT', 'DEPT', 'ROLE / DEPT')),
      reporter: textOrNull(col(r, h, 'PMO NAME', 'REPORTER', 'NAME')),
      team: normTeam(col(r, h, 'TEAM', 'TEAM (LOCATION)')),
      customer: textOrNull(col(r, h, 'JINA LA MTEJA', 'CUSTOMER', 'CUSTOMER NAME')),
      ref: textOrNull(col(r, h, 'REF NO YA MTEJA', ...REF_HEADERS)),
      staff: textOrNull(col(r, h, 'JINA LA STAFF MTUHUMIWA', 'STAFF', 'STAFF NAME')),
      amount_taken: num(col(r, h, 'KIASI ALICHOKULA', 'KIASI', 'AMOUNT TAKEN')),
      received_date: dateOrNull(dateCell_(col(r, h, 'TAREHE ALIYOPOKEA', 'RECEIVED DATE')), dayFirst),
      discovery_date: dateOrNull(dateCell_(col(r, h, 'TAREHE YA UGUNDUZI / KIKAO', 'TAREHE YA UGUNDUZI', 'DISCOVERY DATE')), dayFirst),
      decision: textOrNull(col(r, h, 'MAAUMUZI (MAELEZO)', 'MAAMUZI (MAELEZO)', 'MAAUMUZI', 'MAAMUZI', 'DECISION')),
      deduction: num(col(r, h, 'MAKATO (KIASI)', 'MAKATO', 'DEDUCTION')),
      to_pay: num(col(r, h, 'CHA KULIPIWA MTEJA', 'TO PAY')),
      hr_notes: textOrNull(col(r, h, 'HR NOTES')),
      deducted: num(col(r, h, 'DEDUCTED AMOUNT (HR)', 'DEDUCTED AMOUNT', 'DEDUCTED')),
      remaining: num(col(r, h, 'REMAINING AMOUNT', 'REMAINING')),
      created_by: textOrNull(col(r, h, 'PMO NAME', 'REPORTER', 'NAME')),
    };
    row.case_id = deductionCaseId(row);
    row.id = deductionRowId(row);
    return row;
  }).filter(x => x.staff && (x.ref || x.customer) && x.submitted_at);
}

/* THE STAFF_FUNDS WORKBOOK -- the HOPE advance-request system, moved in: "We need to shift
   that into the app too ... I will also need to upload previous existing advances". Two of its
   tabs are uploaded, once each:
     DATABASE          ` (the registration date sits under a backtick header) | ID | STAFF NAME
                       | PHONE | PHONE2 | ROLES | Residence | BANK NAME | ACCOUNTS | ZONE | NIDA
                       | BIRTH DATE | JINA LA MDHAMINI | SIMU YA MDHAMINI | JINA LA MDHAMINI2 |
                       SIMU YA MDHAMINI2 | TIN | NSSF | the twelve month columns | INITIALS ...
     ADVANCE REQUESTS  TIMESTAMP | STAFF ID | STAFF NAME | TEAM/ROLE | APPLICATION DATE |
                       REQUESTED | APPROVAL | COMMENT | ZONE | CODE | ACCOUNTS
   The registry keeps the sheet's own IDs (the portal generates one only for staff typed in);
   the birth date is read off the NIDA number, as asked, and off the sheet's column only when
   there is no NIDA. Names and zones are stored upper-cased, so a zone typed on Teams & Staff,
   on the HR form and in this file is one zone. The month-by-month activity columns are not
   imported: the portal keeps one STATUS, Active unless the file says Inactive. */
const advStatus_ = v => (/inactive|off|hapana|^no$|^0$/i.test(String(v == null ? '' : v).trim()) ? 'Inactive' : 'Active');
export function importStaffRegistry(csvRows) {
  const objs = rowsToObjects(csvRows);
  const regOf = (r, h) => col(r, h, 'REG-DATE', 'REG DATE', 'REGDATE', 'REGISTRATION DATE', 'DATE', '`');
  const dayFirst = inferDayFirst(objs.flatMap(({ raw: r, h }) => [regOf(r, h), col(r, h, 'BIRTH DATE', 'BIRTHDATE')]));
  return objs.map(({ raw: r, h }) => {
    const nida = digitsCell(col(r, h, 'NIDA-NO', 'NIDA NO', 'NIDA'));
    const id = textOrNull(col(r, h, 'ID', 'STAFF ID'));
    return {
      id: id ? id.toUpperCase().replace(/\s+/g, '') : null,
      reg_date: dateOrNull(dateCell_(regOf(r, h)), dayFirst),
      name: normTeam(col(r, h, 'STAFF NAME', 'NAME', 'FULL NAME')),
      phone: phoneCell(col(r, h, 'PHONE', 'PHONE1', 'SIMU')),
      phone2: phoneCell(col(r, h, 'PHONE2', 'PHONE 2')),
      role: textOrNull(col(r, h, 'ROLE', 'ROLES')),
      residence: textOrNull(col(r, h, 'RESIDENCE', 'MAKAZI')),
      bank: textOrNull(col(r, h, 'BANK NAME', 'BANK')),
      account: accountCell(col(r, h, 'ACCOUNTS', 'ACCOUNT', 'ACCOUNT NO')),
      zone: normTeam(col(r, h, 'ZONE', 'ZONE (UNDER GMO)')),
      nida,
      birth_date: nidaBirth(nida) || dateOrNull(dateCell_(col(r, h, 'BIRTH DATE', 'BIRTHDATE', 'BIRTH DATE(GENERATED FROM NIDA NO)')), dayFirst),
      guarantor1: textOrNull(col(r, h, 'JINA LA MDHAMINI', 'GUARANTOR', 'GUARANTOR 1')),
      guarantor1_phone: phoneCell(col(r, h, 'SIMU YA MDHAMINI', 'GUARANTOR PHONE', 'GUARANTOR 1 PHONE')),
      guarantor2: textOrNull(col(r, h, 'JINA LA MDHAMINI2', 'JINA LA MDHAMINI 2', 'GUARANTOR 2')),
      guarantor2_phone: phoneCell(col(r, h, 'SIMU YA MDHAMINI2', 'SIMU YA MDHAMINI 2', 'GUARANTOR 2 PHONE')),
      tin: digitsCell(col(r, h, 'TIN-NO', 'TIN NO', 'TIN')),
      nssf: digitsCell(col(r, h, 'NSSF-NO', 'NSSF NO', 'NSSF')),
      status: advStatus_(col(r, h, 'STATUS') || 'Active'),
    };
  }).filter(x => x.id && x.name);
}
/** One request is its submission time, the staff and the amount together, so the register can
    be uploaded again after a correction without a request doubling. */
export function advanceRowId(o) {
  const t = v => String(v == null ? '' : v).trim().toUpperCase();
  return md5Uuid_('advance|' + [t(o.submitted_at), t(o.staff_id || o.staff_name), String(num(o.amount) || 0)].join('|'));
}
export const ADV_APPROVALS = ['Pending', 'Approved', 'Disapproved'];
export const advApproval = v => {
  const s = String(v == null ? '' : v).trim().toLowerCase();
  if (/^approved?$|^yes$|^ok$|^imeidhinishwa$/.test(s)) return 'Approved';
  if (/^dis|^rejected|^declined|^denied|^no$|^imekataliwa/.test(s)) return 'Disapproved';
  // A register exported from the portal and uploaded again: an expired request stays expired (portal-core ADV_EXPIRED).
  if (/^expired$|^muda umeisha/.test(s)) return 'Expired';
  return 'Pending';
};
export function importAdvances(csvRows) {
  const objs = rowsToObjects(csvRows);
  const dayFirst = inferDayFirst(objs.flatMap(({ raw: r, h }) => [col(r, h, 'TIMESTAMP'), col(r, h, 'APPLICATION DATE', 'APP DATE')]));
  return objs.map(({ raw: r, h }) => {
    const stampCell = col(r, h, 'TIMESTAMP');
    const stamp = stampOrNull(stampCell, dayFirst);
    const day = stamp ? null : dateOrNull(dateCell_(stampCell), dayFirst);
    const codeCell = col(r, h, 'CODE', 'ADV CODE');
    const staffId = textOrNull(col(r, h, 'STAFF ID', 'ID'));
    const row = {
      submitted_at: stamp || (day ? day + 'T12:00:00Z' : null),
      staff_id: staffId ? staffId.toUpperCase().replace(/\s+/g, '') : null,
      staff_name: normTeam(col(r, h, 'STAFF NAME', 'NAME')),
      staff_role: textOrNull(col(r, h, 'TEAM/ROLE', 'TEAM / ROLE', 'ROLE')),
      app_date: dateOrNull(dateCell_(col(r, h, 'APPLICATION DATE', 'APP DATE', 'DATE')), dayFirst),
      amount: num(col(r, h, 'REQUESTED', 'AMOUNT', 'AMOUNT (TZS)')),
      approval: advApproval(col(r, h, 'APPROVAL', 'STATUS')),
      comment: textOrNull(col(r, h, 'COMMENT', 'COMMENTS')),
      zone: normTeam(col(r, h, 'ZONE')),
      code: digitsCell(codeCell) || textOrNull(codeCell),
      account: accountCell(col(r, h, 'ACCOUNTS', 'ACCOUNT')),
      created_by: normTeam(col(r, h, 'STAFF NAME', 'NAME')),
    };
    row.id = advanceRowId(row);
    return row;
  }).filter(x => x.staff_name && x.submitted_at && x.amount != null);
}

/** Call app registrations. LEADER is YES/NO text in the sheet and a boolean here; LEADER
    TEAMS is a comma list or ALL (ALL -> null, the same everything-scope convention as
    access codes). TEAM is nulled unless it is a real team -- it is a FOREIGN KEY. */
export function importCallUsers(csvRows, knownTeams) {
  const known = new Set((knownTeams || []).map(t => String(t).trim().toUpperCase()));
  const objs = rowsToObjects(csvRows);
  const dayFirst = dayFirstOf_(objs, CALL_USER_DATE_COLUMNS);
  return objs.map(({ raw: r, h }) => {
    const team = normTeam(col(r, h, 'TEAM'));
    const lt = String(col(r, h, 'LEADER TEAMS') || '').trim();
    return {
      user_id: textOrNull(col(r, h, 'USER ID')),
      name: textOrNull(col(r, h, 'NAME')),
      team: (team && (!known.size || known.has(String(team).toUpperCase()))) ? team : null,
      role: textOrNull(col(r, h, 'ROLE')),
      is_leader: String(col(r, h, 'LEADER') || '').trim().toUpperCase() === 'YES',
      leader_teams: (!lt || lt.toUpperCase() === 'ALL') ? null : lt.split(/[;,]/).map(s => s.trim()).filter(Boolean),
      device_id: textOrNull(col(r, h, 'DEVICE ID')),
      phone: normPhone(col(r, h, 'PHONE')),
      registered_at: dateOrNull(dateCell_(col(r, h, 'REGISTERED AT')), dayFirst) || new Date().toISOString(),
      last_sync: dateOrNull(dateCell_(col(r, h, 'LAST SYNC')), dayFirst),
      last_ts: num(col(r, h, 'LAST TS')) || null,
    };
  }).filter(x => x.user_id && x.phone);
}

/** Call history. PORTFOLIO is YES/NO text -> boolean; DIRECTION/OUTCOME/CATEGORY are CHECK
    constrained, so anything unrecognised becomes null rather than failing the whole insert. */
export function importCallLogs(csvRows) {
  const pick = (v, allowed) => {
    const k = String(v == null ? '' : v).trim().toUpperCase();
    return allowed.includes(k) ? k : null;
  };
  const objs = rowsToObjects(csvRows);
  const dayFirst = dayFirstOf_(objs, CALL_LOG_DATE_COLUMNS);
  return objs.map(({ raw: r, h }) => ({
    id: textOrNull(col(r, h, 'LOG ID')),
    user_id: textOrNull(col(r, h, 'USER ID')),
    officer: textOrNull(col(r, h, 'OFFICER')),
    team: normTeam(col(r, h, 'TEAM')),
    phone: normPhone(col(r, h, 'PHONE')),
    direction: pick(col(r, h, 'DIRECTION'), ['IN', 'OUT']),
    call_date: dateOrNull(dateCell_(col(r, h, 'CALL DATE')), dayFirst),
    call_time: timeOrNull(col(r, h, 'CALL TIME')),
    duration: num(col(r, h, 'DURATION')),
    portfolio: String(col(r, h, 'PORTFOLIO') || '').trim().toUpperCase() === 'YES',
    match_type: textOrNull(col(r, h, 'MATCH')),
    ref: textOrNull(col(r, h, ...REF_HEADERS)),
    customer: textOrNull(col(r, h, 'CUSTOMER')),
    synced_at: dateOrNull(dateCell_(col(r, h, 'SYNCED AT')), dayFirst) || new Date().toISOString(),
    outcome: pick(col(r, h, 'OUTCOME'), ['CONNECTED', 'MISSED', 'REJECTED', 'BLOCKED']),
    category: pick(col(r, h, 'CATEGORY'), ['EXPECTED', 'DEFAULTER']),
  })).filter(x => x.id && x.call_date);
}

export function importSettings(csvRows) {
  return rowsToObjects(csvRows).map(({ raw: r, h }) => ({
    key: textOrNull(col(r, h, 'KEY')),
    value: textOrNull(col(r, h, 'VALUE')),
  })).filter(x => x.key);
}

export function importHints(csvRows) {
  return rowsToObjects(csvRows).map(({ raw: r, h }) => ({
    tab: textOrNull(col(r, h, 'TAB')),
    message: textOrNull(col(r, h, 'MESSAGE')),
    sw_message: textOrNull(col(r, h, 'SW-MESSAGE', 'SW MESSAGE')),
  })).filter(x => x.tab);
}

/* =====================================================================================
   SUMMARY UPLOADS -- a day's figures without the customers behind them.
   =====================================================================================
   "I need at uploading I choose to upload summary or customers ... if I upload summary the
    latest defaulters lists stay but the latest list/summary uploaded is the one used for
    reports"

   Both of these produce rows in the SHAPE THE TOTALS FUNCTIONS RETURN -- one per team, figures
   already added up -- so they need no merging rule of their own. They carry an upload_batch and
   a created_at like every other upload and go to the same batch rule that has always decided
   which upload wins.

   The sheets are the company's own, described exactly as they arrive: data from A1 of a sheet
   named Data, headers on row 1. Mapping is by HEADER NAME like every other importer here, so a
   column moving does not silently read the wrong one. */

/** THE EXPECTED SUMMARY.

      TEAMS | EXPECTED | PAID | ILIYONASIA | EXP TOMMR | UNCOLLECTED | %

    "Read expected as expected collection, sum of the next 3 collumns (paid+iliyonasia+exp
     tommr) as collected, uncollected and collection %"

    The percentage in the file is deliberately NOT stored. Every screen works a percentage out
    from the two amounts it is made of, so keeping a second copy would be a figure that could
    disagree with its own parts after a rounding -- and the one on screen has to be the one the
    totals produce. */
export function importExpectedSummary(csvRows, { snapshotType, snapshotDate }) {
  return rowsToObjects(csvRows).map(({ raw: r, h }) => {
    const expected = num(col(r, h, 'EXPECTED'));
    /* TWO SHAPES OF THE SAME REPORT. The workbook tab spells collection out in parts
       (PAID + ILIYONASIA + EXP TOMMR); the system's own Expected_Summary export says
       COLLECTED in one column. Where the file says COLLECTED, that is the figure --
       summing parts it does not have would read three blanks as zero. */
    const collectedStated = col(r, h, 'COLLECTED');
    const hasCollected = String(collectedStated == null ? '' : collectedStated).replace(/[\s,-]/g, '') !== '';
    const paid = num(col(r, h, 'PAID'));
    const nasia = num(col(r, h, 'ILIYONASIA'));
    const tommr = num(col(r, h, 'EXP TOMMR', 'EXP TOMORROW', 'EXP TOMM'));
    const collected = hasCollected ? num(collectedStated) : paid + nasia + tommr;
    /* UNCOLLECTED is taken from the file when it is there, because that is the company's own
       figure and the sheet is the record -- OUTSTANDING is the same figure under the name
       the Expected_Summary export writes. Where the column is blank -- and in these exports
       it often is, shown as a dash -- it is expected minus collected, clamped at zero exactly
       as the customer-level rule clamps it per row. Never negative: a team that overpaid has
       collected everything, not less than nothing. */
    const stated = col(r, h, 'UNCOLLECTED', 'OUTSTANDING');
    const hasStated = String(stated == null ? '' : stated).replace(/[\s,-]/g, '') !== '';
    /* THE CHOSEN DATE RULES -- the owner's standing rule, same as the application stages:
       "we are not using the sheets data but the date i choose." The file's own DATE column
       is not ignored, but its job is on the UPLOAD PAGE: it pre-fills the date box so the
       right day is one glance away -- and the human's box, not the sheet, is what is
       stored. */
    return {
      kind: 'expected',
      snapshot_type: snapshotType,
      snapshot_date: snapshotDate,
      weekday: null,
      team: normTeam(col(r, h, 'TEAMS', 'TEAM')),
      customers: null,                       // a summary is money, not a list of people
      expected_amt: expected,
      collected_amt: collected,
      uncollected_amt: hasStated ? num(stated) : Math.max(expected - collected, 0),
      arrears_amt: null,
    };
  }).filter(x => x.team);
}

/** THE DEFAULTER SUMMARY.

      team_id | team_name | amount_defaulted

    "Where if initial defaulters was uploaded by file 108781206 then current 108771206
     therefore recovered is 10,000."

    Which is the recovery rule this system already has -- initial minus current, paired on the
    same date, type and WEEKDAY -- so the weekday comes from the upload screen exactly as it
    does for a customer file. A summary that could not be paired on weekday would compare two
    different populations, which is the fault that once produced minus 194 million.

    team_id is read but not stored: the teams table is keyed on the NAME everywhere else in
    this system, and introducing a second key here would be a second way for a team to be
    identified and therefore a second way for one to go missing. */
export function importDefaulterSummary(csvRows, { snapshotType, snapshotDate, weekday }) {
  /* ONE ROW PER TEAM, HOWEVER MANY FILES WERE HIGHLIGHTED.

     The system's defaulter summary comes as THREE exports -- default, expired and chronic --
     and the day's whole book is their SUM per team. The upload page concatenates the three
     Data sheets into one upload precisely because the batch rule keeps only the LATEST batch
     per date: three separate uploads would each replace the one before, and the day would
     end up counting a single segment while looking complete.

     So a team appearing in more than one segment is summed here, into the one row the
     summary table and the recovery pairing expect. A single-segment or single-file upload
     behaves exactly as before -- there is simply nothing to add up. */
  const byTeam = new Map();
  for (const { raw: r, h } of rowsToObjects(csvRows)) {
    const team = normTeam(col(r, h, 'team_name', 'TEAM_NAME', 'TEAM', 'TEAMS'));
    if (!team) continue;
    const amt = num(col(r, h, 'amount_defaulted', 'AMOUNT_DEFAULTED', 'AMOUNT DEFAULTED', 'ARREARS', 'ARREAS'));
    byTeam.set(team, (byTeam.get(team) || 0) + amt);
  }
  return [...byTeam.entries()].map(([team, arrears]) => ({
    kind: 'defaulter',
    snapshot_type: snapshotType,
    snapshot_date: snapshotDate,
    weekday,
    team,
    customers: null,
    expected_amt: null,
    collected_amt: null,
    uncollected_amt: null,
    arrears_amt: arrears,
  }));
}
