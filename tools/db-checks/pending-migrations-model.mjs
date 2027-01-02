/* WHAT THE MIGRATION FILES SINCE RUN-ME-104 LEAVE BEHIND -- the model that db/RUN-ME-109 is held to (docs/HANDOFF.md Part 261).

     "By next week you'll give analysis sql to check progress of all what you need to see" -- the owner, 12 Dec 2026, item 25

   RUN-ME-109 tells the owner, file by file, which migrations are already run on the live book. It does that by looking for the tables, the
   columns, the functions and the nightly job that each file makes. THIS FILE says what each file makes. It was written from the migration files
   themselves (test/pending-migrations-sql.test.mjs reads every one of them and fails when a file stops making what is named here, or when a new
   RUN-ME file appears that is in neither list), and never from RUN-ME-109's own SQL: a check that took its answer from the file it checks would
   agree with it whatever it said.

   Both the pinning test and the kept check (tools/db-checks/pending-migrations.mjs) read this one list. Nothing here runs a database. */

/** The tables the book always had before RUN-ME-104: the files add columns to them, so they are in every scratch book. */
export const BASE_TABLES = ['imprest_requests', 'imprest_retirements', 'access_codes', 'staff_registry', 'followup_status'];

/** The files from RUN-ME-104 up that only READ (each begins a read only transaction): they change nothing, are never pending, and have no row. */
export const READ_ONLY = ['108', '109', '111', '113', '115', '116', '120', '122', '125', '136', '141'];

/** The four things a row can say. The file prints exactly these words. */
export const WORDS = {
  applied: 'APPLIED',
  pending: 'STILL PENDING: run this file',
  partly: 'PARTLY: run this file again',
  cannot: 'CANNOT TELL: it only changes rows, safe to run again',
};

/** The files that change the book, in number order, and what each makes ("table T", "column T.C", "function F", "job J"). RUN-ME-119 makes nothing:
 *  it only changes rows, so nothing can be read off the book to tell whether it was run. RUN-ME-117 makes the table followup_photos too (create table
 *  if not exists), which the model does not need: it lists only the new column, and the check reads the table as RUN-ME-106's. */
export const FILES = [
  { n: '104', file: 'RUN-ME-104-accommodation-payouts.sql', makes: ['table accommodation_payouts'] },
  { n: '105', file: 'RUN-ME-105-leader-onboarding.sql', makes: ['table leader_onboarding'] },
  { n: '106', file: 'RUN-ME-106-followup-photos.sql', makes: ['table followup_photos'] },
  { n: '107', file: 'RUN-ME-107-imprest-scope.sql', makes: ['column imprest_requests.purpose_kind', 'column imprest_requests.scope_kind', 'column imprest_requests.scope_value', 'table imprest_followup_refs'] },
  { n: '110', file: 'RUN-ME-110-fo-training-and-feedback.sql', makes: ['table fo_training', 'table fo_feedback'] },
  { n: '112', file: 'RUN-ME-112-imprest-check.sql', makes: ['column imprest_retirements.officer_feedback', 'column imprest_retirements.customer_feedback', 'column imprest_requests.checked_at', 'column imprest_requests.checked_by', 'column imprest_requests.check_flagged', 'column imprest_requests.check_comment'] },
  { n: '114', file: 'RUN-ME-114-access-codes-staff-id.sql', makes: ['column access_codes.staff_id'] },
  { n: '117', file: 'RUN-ME-117-imprest-followup-photos.sql', makes: ['column followup_photos.imprest_id'] },
  { n: '118', file: 'RUN-ME-118-link-gmo-codes-to-hr-records.sql', makes: ['table gmo_link_log'] },
  { n: '119', file: 'RUN-ME-119-leader-registrations-keep-the-code-name.sql', makes: [] },
  { n: '121', file: 'RUN-ME-121-staff-id-on-sign-ins-of-one-name-only.sql', makes: ['table staff_id_dedupe_log'] },
  { n: '123', file: 'RUN-ME-123-points.sql', makes: ['table points_call_weeks', 'table points_payouts'] },
  { n: '124', file: 'RUN-ME-124-points-keep-calls-nightly.sql', makes: ['function points_keep_calls', 'function points_keep_last_week', 'job points-keep-calls'] },
  { n: '126', file: 'RUN-ME-126-staff-change-requests.sql', makes: ['table staff_change_requests'] },
  { n: '127', file: 'RUN-ME-127-imprest-self-ticks.sql', makes: ['table imprest_self_ticks'] },
  { n: '128', file: 'RUN-ME-128-recommendations.sql', makes: ['table recommendations'] },
  { n: '129', file: 'RUN-ME-129-promotion-cases.sql', makes: ['table promotion_cases', 'table promotion_ratings'] },
  { n: '130', file: 'RUN-ME-130-bundle-requests.sql', makes: ['table bundle_requests'] },
  { n: '131', file: 'RUN-ME-131-visit-checks.sql', makes: ['table followup_visit_checks'] },
  { n: '132', file: 'RUN-ME-132-drivers-and-cars.sql', makes: ['column staff_registry.driver_of', 'table fleet_vehicles', 'table fleet_logs'] },
  { n: '133', file: 'RUN-ME-133-followup-balance.sql', makes: ['column followup_status.balance'] },
  { n: '134', file: 'RUN-ME-134-starting-targets-and-amounts.sql', makes: [] },
  { n: '135', file: 'RUN-ME-135-car-records.sql', makes: ['column fleet_logs.details', 'column fleet_logs.status', 'column fleet_logs.repair_cost', 'column fleet_logs.closed_by', 'column fleet_logs.closed_at', 'table fleet_fuel_cards', 'function fleet_card_spend'] },
  { n: '137', file: 'RUN-ME-137-phone-data-use.sql', makes: ['table phone_data_use'] },
  { n: '138', file: 'RUN-ME-138-bonus-week-lock.sql', makes: ['table bonus_weeks'] },
  { n: '139', file: 'RUN-ME-139-own-ladders.sql', makes: ['table settings_before_139'] },
  { n: '140', file: 'RUN-ME-140-one-persons-two-phones-count-once.sql', makes: ['function call_report_rollup_people'] },
  { n: '142', file: 'RUN-ME-142-call-board-faster.sql', makes: ['function call_board_rollup_142'] },
];

/** Every object named above, in file order. */
export const ALL = FILES.flatMap(f => f.makes);
export const JOB = 'job points-keep-calls';

/** Code-unit order: the order of the file's own `collate "C"`. */
export const cmpC = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export const kindOf = name => name.split(' ')[0];
export const restOf = name => name.slice(name.indexOf(' ') + 1);
/** The short name a row's words must say: the table, the column, the function or the job. */
export const bare = name => (kindOf(name) === 'column' ? restOf(name).split('.')[1] : restOf(name));
/** The table a table or a column lives on; null for a function or a job. */
export const tableOf = name => (kindOf(name) === 'column' ? restOf(name).split('.')[0] : kindOf(name) === 'table' ? restOf(name) : null);
/** What an object cannot exist without: a column on a table of RUN-ME-104 and later needs that table. A base table is always there. */
export const needs = name => (kindOf(name) === 'column' && !BASE_TABLES.includes(tableOf(name)) ? 'table ' + tableOf(name) : null);
/** A set of objects with every column whose table is not in it taken out: a book cannot hold a column of a table it has not got. */
export const closure = set => new Set([...set].filter(n => !needs(n) || set.has(needs(n))));
/** A set of objects with the tables the columns need put in: what running a file leaves behind. */
export const expand = set => { const out = new Set(set); for (const n of set) if (needs(n)) out.add(needs(n)); return out; };

/** How the REAL migration file makes an object: the line that the pinning test looks for in db/<file>. */
export function creates(name) {
  const r = restOf(name);
  if (kindOf(name) === 'table') return new RegExp('create table if not exists public\\.' + r + '\\b', 'i');
  if (kindOf(name) === 'column') { const [t, c] = r.split('.'); return new RegExp('alter table public\\.' + t + ' add column if not exists ' + c + '\\b', 'i'); }
  if (kindOf(name) === 'function') return new RegExp('create or replace function public\\.' + r + '\\(', 'i');
  if (kindOf(name) === 'job') return new RegExp("cron\\.schedule\\('" + r + "'", 'i');
  throw new Error('no kind for ' + name);
}

/** THE ANSWER the owner should read for a book that holds exactly the objects in `present` (a Set of names): one row for each file, in file
 *  order. A file with nothing to read is CANNOT TELL; one whose objects are all there is APPLIED; one with none of them is STILL PENDING; one with
 *  some is PARTLY. `missing` names what is not there, in code-unit order, or "-". */
export function expectedRows(present) {
  return FILES.map(f => {
    const missing = f.makes.filter(n => !present.has(n)).sort(cmpC);
    const state = f.makes.length === 0 ? WORDS.cannot : missing.length === 0 ? WORDS.applied : missing.length === f.makes.length ? WORDS.pending : WORDS.partly;
    return { n: f.n, file: f.file, state, missing: missing.length ? missing.join(', ') : '-' };
  });
}
