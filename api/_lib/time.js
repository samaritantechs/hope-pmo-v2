/** ONE home for every "what day is it" decision, replacing the per-file copies that used
    to live in dashboard.js and defaulters.js.

    Vercel's serverless runtime runs in UTC; HOPE runs in Africa/Dar_es_Salaam (UTC+3, no DST
    anywhere in East Africa, so a fixed offset is correct here and does not drift). Reading the
    date or the weekday straight off `new Date()` therefore returns the WRONG DAY for the first
    three hours of every Tanzanian day: at 01:00 EAT on a Monday the server is still on Sunday,
    so today's Received Payments came back empty and the defaulter weekday resolved to SUN.

    Every function takes an optional epoch-ms `nowMs` so tests can pin the clock to any instant
    (including the midnight-EAT edge) without monkey-patching Date. */

export const TZ_OFFSET_MS = 3 * 60 * 60 * 1000;   // Africa/Dar_es_Salaam

export function localNow(nowMs = Date.now()) { return new Date(nowMs + TZ_OFFSET_MS); }

/** yyyy-mm-dd of "today" on the EAT clock. */
export function todayKey(nowMs) { return localNow(nowMs).toISOString().slice(0, 10); }

const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

/** 'MON'..'SUN' on the EAT clock -- getUTCDay on the shifted clock = the local weekday. */
export function currentWeekday(nowMs) { return DAYS[localNow(nowMs).getUTCDay()]; }

/** 'MON'..'SUN' for a yyyy-mm-dd KEY -- the weekday a chosen date actually falls on.

    The date and its weekday are ONE fact, and letting a person state them separately means
    letting them disagree: a Tuesday deck stamped MON files itself under Monday, breaks
    Monday's recovery pairing and hides itself from Tuesday. So the date decides, and this is
    where it decides. Read at noon UTC so no offset can tip the answer onto a neighbouring
    day. Returns null for anything that is not a real date key. */
export function weekdayOfKey(key) {
  const k = String(key == null ? '' : key).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return null;
  const t = Date.parse(k + 'T12:00:00Z');
  if (!Number.isFinite(t)) return null;
  return DAYS[new Date(t).getUTCDay()];
}

/** ISO weekday on the EAT clock: Mon=1 .. Sun=7. This is what the recovery-basis rule keys
    off, same convention as isoWeekdayToday in the live system's app.html. */
export function isoWeekday(nowMs) {
  const d = localNow(nowMs).getUTCDay();
  return d === 0 ? 7 : d;
}

/** Pure date-key arithmetic: 'yyyy-mm-dd' plus n days, no timezone involved. */
export function addDaysKey(key, n) {
  const d = new Date(key + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** A real calendar day written yyyy-mm-dd, else null: 2026-02-31 is no day. */
export function realDayKey(v) {
  const s = String(v == null ? '' : v).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s + 'T00:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s ? s : null;
}

/** TWO CALENDARS, FROM AND TO (handbook Part 171, "just put 2 start and end date calendars with default date of start from yesterday to todays date"; Abnormal
    Payments and the car screen read it): a blank END is today on the East Africa clock and a blank START is the day before the end (yesterday, when both are
    blank), a start after the end is swapped, and a window longer than `most` days is cut at its far end. The answer says when it did either. */
export function calendarRange(args, nowMs, most) {
  const to0 = realDayKey(args && args.to) || todayKey(nowMs);
  let from = realDayKey(args && args.from) || addDaysKey(to0, -1), to = to0;
  let swapped = false, capped = false;
  if (from > to) { const t = from; from = to; to = t; swapped = true; }
  const floor = addDaysKey(to, -(most - 1));
  if (from < floor) { from = floor; capped = true; }
  return { from, to, swapped, capped };
}

/** Monday of the current EAT week -- the anchor for every 'week' aggregate (weekend
    dashboard, week-bounded sales, the Sat/Sun recovery denominator). */
export function weekMondayKey(nowMs) { return addDaysKey(todayKey(nowMs), 1 - isoWeekday(nowMs)); }

/** The most recent Friday (EAT), at or before now, as a yyyy-mm-dd key.

      "always autologout all devices on fridays so that people memorize their codes and
       autoupdate the numbers they fill next ... every turn around of fridays" -- the owner

    This is the one clock both the portal (public/app.html) and HOPE Calls (public/call.html)
    compare a stored "which week did I last sign in under" key against: the key changes once a
    week, at Friday 00:00 EAT, and a device whose own stored key is older is signed out at its
    next check and has to go through the sign-in box again -- no settings row, no cron, no
    database write anywhere. Shipping this for the first time logs everybody out at once (no
    browser has ever stored this key before), which is also what "run a function to logout all
    users now" asks for; after that it repeats by itself, every Friday, for as long as this
    runs. Each page keeps its OWN mirror of this formula in plain client JS (there is no import
    across a <script> tag), held equal to this by a test -- see test/time.test.mjs and the
    client-side pins in test/pages.test.mjs. */
export function lastFridayKey(nowMs) {
  const iso = isoWeekday(nowMs);                         // Mon=1 .. Sun=7
  const back = iso >= 5 ? iso - 5 : iso + 2;              // days since the most recent Friday
  return addDaysKey(todayKey(nowMs), -back);
}
