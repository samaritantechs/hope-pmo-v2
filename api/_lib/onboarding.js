/* =======================================================================================
   LEADERSHIP ONBOARDING -- the owner, 12 Dec 2026, the tasking:

     "leadership onboarding: new managers/GMOs need an appointment-letter PDF + training
      confirmation via a NEW 'Hope Admin' tab (distinct from the existing system Admin:
      'because its not system admin'), 2-Monday grace before it blocks Accommodation."

   Pure arithmetic only, no imports, mirroring accommodation.js's own shape: the DB-touching
   half (who is new, read from team_holders; the letter and the confirmation, read and written
   to leader_onboarding) lives in portal-core.js, the one place that already reads both.

   WHO COUNTS AS "NEW". A role's own earliest stretch in team_holders is read, but trusted as
   a sign of NEWNESS only when it began ON OR AFTER this feature's own go-live date
   (ONBOARDING_STARTS). Never the other way: a leader who was already a GMO or a manager before
   this shipped is never asked, retroactively, for a letter nobody ever told them they would
   need -- however short team_holders' own recorded history happens to be for them (its first
   row for a long-standing leader can date from whenever the leaders-sync of Part 121 first ran,
   which says nothing true about when THEY actually started). The owner's word is "new
   managers/GMOs", not "every manager and GMO this table has only just started watching".

   THE GRACE: two Mondays. The Monday on or after the day they became a leader is the first;
   seven days after THAT Monday is the deadline. Before it, they are in grace (shown, never
   blocked, even with nothing uploaded yet); on or after it, with the letter and the
   confirmation not BOTH in, they are blocked. */

export const ONBOARDING_STARTS = '2026-12-14';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Pure 'yyyy-mm-dd' + n days arithmetic, independent of any clock -- the same idiom
    api/_lib/time.js's own addDaysKey uses, kept here so this file stays import-free. */
function addDaysKey_(key, n) {
  const d = new Date(key + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function isoWeekdayOfKey_(key) {
  const d = new Date(key + 'T12:00:00Z').getUTCDay();   // noon UTC: no offset tips it onto a neighbouring day
  return d === 0 ? 7 : d;                                 // Mon=1 .. Sun=7
}

/** The Monday STRICTLY AFTER startDay -- never startDay itself, even when startDay is already
    a Monday, so that "started on a Monday" and "started the day before" give the SAME next
    Monday rather than one losing a week of grace to the other. */
function mondayAfter_(startDay) {
  const wd = isoWeekdayOfKey_(startDay);
  return addDaysKey_(startDay, wd === 1 ? 7 : (8 - wd) % 7);
}

/** Two full Mondays of grace, counted the same way whatever day of the week a leader
    started on: the Monday strictly after their start begins week 1 of their grace, seven
    days later begins week 2, and this -- seven more days on -- is the deadline, the Monday
    their third week begins. Pure date-key arithmetic: never depends on "now". Checked by
    hand across all seven start weekdays before it shipped (every one lands on the same
    deadline within its own week): a formula that instead measured "on or after" would have
    given someone who starts ON a Monday only one week of grace, half of everybody else's. */
export function onboardingDeadline(startDay) {
  return addDaysKey_(mondayAfter_(startDay), 7);
}

/** One leader's state, never guessed:
    - 'exempt'   -- startDay is missing, or before ONBOARDING_STARTS: this feature does not
                    ask anything of them, whatever letter/training says.
    - 'complete' -- both the letter and the training confirmation are in. (Said even inside
                    the grace window, so the admin sees who has already finished early.)
    - 'grace'    -- new, not yet complete, but the deadline has not arrived.
    - 'blocked'  -- new, not complete, and the deadline has passed: this is what Accommodation
                    reads to withhold a payout.
    `complete` is the caller's own two-part fact (a letter AND a confirmation; it is never
    decided here from less than both, so a letter with no confirmation, or the reverse, is
    simply not complete). */
export function onboardingState(startDay, complete, todayKey) {
  if (!startDay || startDay < ONBOARDING_STARTS) return { state: 'exempt', startDay: startDay || null, deadline: null };
  const deadline = onboardingDeadline(startDay);
  if (complete) return { state: 'complete', startDay, deadline };
  return { state: todayKey < deadline ? 'grace' : 'blocked', startDay, deadline };
}
