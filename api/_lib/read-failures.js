/* A READ THAT FAILED AND WAS ANSWERED WITHOUT (29 Dec 2026, handbook Part 352, addendum 2).

   A screen falls back when a read does not answer (and says so where it can). A figure that is about to be LOCKED, or kept as a finished week's record,
   must never be made from such a fallback: a locked week is not worked out again, and an older week's calls and files are gone. So every place that
   swallows a failed read notes it here, and the lock and the record keeping take a mark before they work and keep nothing when the mark has moved.
   A source that is simply not installed (a migration not run) is not a failure and is not noted. In memory, for one server process; reads nothing. */
const failures = new WeakMap();                  // db -> { n, what }

export function noteReadFailed(db, what, error) {
  if (!db) return;
  const f = failures.get(db) || { n: 0, what: '' };
  f.n += 1; f.what = what;
  failures.set(db, f);
  if (error !== undefined) console.error('read failed and answered without it: ' + what + ': ' + String((error && error.message) || error));
}
/** Taken before a computation; handed to readFailedSince after it. */
export const readMark = db => (failures.get(db) || { n: 0 }).n;
/** The last read that failed since `mark`, or null. */
export function readFailedSince(db, mark) {
  const f = failures.get(db);
  return f && f.n > mark ? f.what : null;
}
/** The words a database uses when a table is not there at all (a migration not run): PostgREST's PGRST205, Postgres's 42P01. */
export const tableNotThere = e => /does not exist|could not find the table|42P01|PGRST205/i.test(String((e && (e.message || '') + ' ' + (e.code || '')) || e || ''));
