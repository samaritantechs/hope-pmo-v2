/* =====================================================================================
   1 TO 5 STARS -- the signed-in person's own standing, shown beside their name.
   =====================================================================================
     "Please since settings is getting larger - lets create a tab called USER MANAGEMENT"
     "we'll pilot earned points in the next week to determine what amount of bonus to set
      per points" ... "the 5 star rating already have their setting that needs no pilot"
     "Between the 2 columns of (name and role+ teams) and (the blinking dot)"
     "Sidebar footer in system interface but on center of header in calls interface"
     "Leaders: existing weekly average. Officers: their portfolio calls vs the 300/day target"
                                                                  -- the owner, 12 December 2026
     "Wastani wa simu za maafisa performance should be against reached 5sec+ average of
      available ones of all portifolio not 300."                 -- the owner, 13 December 2026
     "So the five stars are there but change color, filling and subtitle according to
      performance."                                    -- the owner, 12 December 2026 (the tasking)

   The owner's much larger gamification order (medal tiers, points, weekly bonus amounts) is
   built apart, in api/_lib/points.js and the Points report (handbook Part 258), which reads the
   same stored weeks through perfOfTeamRows below; the 5-star piece alone needs no pilot, since
   it "already has its setting" -- it reads figures the system already trusts, against targets
   already configured, with nothing new to tune. This file is that piece (handbook Part 213).

   NO NEW SETTING, NO NEW COMPUTATION OF ANYTHING. A leader's stars are last FULL week's
   average of sales/collection/recovery % of target for their own teams -- performance_records,
   the exact stored rows the Dashboard's own "Performance (week avg)" tile and Claudian-PMO's
   "STANDING" (claudian-data.js readStanding) already read; this reads the same table a second
   way, never redoes the computation live. A field officer's (HOPE Calls, no teams of their
   own to average) are the customers they TALKED TO today (portfolio numbers spoken to for
   longer than the minimum seconds: the one definition, callPortfolioFigures) against THE
   AVERAGE OF THE OFFICERS WHO ARE CALLING TODAY, over the whole portfolio (every team) --
   since 13 Dec 2026, by the owner's word above; never against 300 a day, which is each TEAM's
   target and no officer's (handbook Part 216). The average is officersReachAsk, below.

   Nobody who is neither a leader nor a registered officer gets stars -- the admin included:
   there is nothing of the admin's own to measure, and a number with no meaning would read as
   a verdict nobody intended. Never a read that holds up a sign-in or a boot: a failure or a
   slow answer is simply no stars yet, exactly as a zone that cannot be read is no zone
   (zone.js, the same budgeted, soft-fail shape this file follows). */
import { weekMondayKey, addDaysKey } from './time.js';

const STARS_BUDGET_MS = 1500;
const K = v => String(v == null ? '' : v).trim().toUpperCase();

/** ONE DEFINITION, for a leader's own weekly average and an officer's own calls today alike:
    1 to 5 stars from a percentage of target (100 = exactly met). null means "not measured
    yet" -- never a star count of zero, which would read as "failing" rather than "no figure".
    The bands are a plain, even split (mine, not the owner's own words) and are the one place
    to change if the owner wants the cut points moved. */
export function starsFromPctOfTarget(pct) {
  if (pct == null) return null;    // Number(null) is 0, not NaN -- caught here before it reads as "lowest band" (test/stars.test.mjs)
  const p = Number(pct);
  if (!isFinite(p)) return null;
  if (p < 50) return 1;
  if (p < 75) return 2;
  if (p < 95) return 3;
  if (p < 120) return 4;
  return 5;
}

/* A team filter against the database must be handed BOTH spellings of a name (the exact-case
   blackout, api/_lib/snapshots.js teamMatchList): copied here, not imported, since this file
   is deliberately dependency-light enough for either sacred path to use it without pulling in
   portal-core.js's whole surface. */
function teamMatchList_(teams) {
  const out = new Set();
  for (const t of teams || []) {
    const raw = String(t == null ? '' : t);
    const s = raw.trim();
    if (!s) continue;
    out.add(raw); out.add(s); out.add(s.toUpperCase());
  }
  return [...out];
}

/** THE ARITHMETIC OF A LEADER'S WEEK, from the stored team rows (performance_records, scope 'team': metric, name, value, basis) and the teams
    the leader holds (null = every team): each of sales, collection and recovery as the ratio of the SUMS over those teams, as a percentage of
    target (null where no team of the week has a basis for it), and pct the plain average of whichever of the three are not null. Pure: no
    database, no clock. leaderStarsRead_ below and the Points report (api/_lib/portal-core.js, pointsReport) both call THIS, so the stars and
    the points can never judge one leader's week two ways (handbook Part 258). */
export function perfOfTeamRows(rows, teams) {
  const mine = teams ? new Set(teams.map(K)) : null;
  const by = {};
  for (const r of rows || []) {
    if (mine && !mine.has(K(r.name))) continue;
    const m = String(r.metric);
    if (m !== 'sales' && m !== 'collection' && m !== 'recovery') continue;
    const x = by[m] || (by[m] = { value: 0, basis: 0 });
    x.value += Number(r.value) || 0; x.basis += Number(r.basis) || 0;
  }
  const of_ = m => (by[m] && by[m].basis > 0 ? (by[m].value / by[m].basis) * 100 : null);
  const sales = of_('sales'), collection = of_('collection'), recovery = of_('recovery');
  const have = [sales, collection, recovery].filter(v => v != null);
  const pct = have.length ? have.reduce((s, v) => s + v, 0) / have.length : null;
  return { pct, sales, collection, recovery };
}

/** The one read behind leaderStarsPct AND leaderStarsDetail (never two): budgeted and
    soft-failed exactly as the sign-in's own zone read (zone.js) -- a failure or a timeout is
    simply null, never thrown, never held up. Returns null on any failure, else
    { pct, sales, collection, recovery }: each metric's own percentage of target for the week
    (null where that metric has no stored record), and pct the plain average of whichever of
    the three are not null -- the exact number leaderStarsPct always answered. */
async function leaderStarsRead_(db, teams, nowMs, budgetMs) {
  const week = addDaysKey(weekMondayKey(nowMs), -7);
  let timer;
  try {
    const late = new Promise(resolve => { timer = setTimeout(() => resolve(null), budgetMs); });
    const read = Promise.resolve((() => {
      let q = db.from('performance_records').select('metric, name, value, basis').eq('period', 'week').eq('period_start', week).eq('scope', 'team');
      return teams ? q.in('name', teamMatchList_(teams)) : q;
    })()).catch(() => null);
    const res = await Promise.race([read, late]);
    if (!res || res.error || !res.data) return null;
    return perfOfTeamRows(res.data, teams);
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** A leader's own last-full-week average, 0 to 100+ (never rounded here -- the mapping
    function rounds nothing either, it only bands): the stored performance_records rows for
    the teams given, sales+collection+recovery combined into one percentage across all of
    them (a team with no record that week, because the weekly report was never opened for it,
    is left out of the average rather than counted as a zero). `teams` null means every team
    (an all-teams leader's own code, the same convention as everywhere else here -- `.in()` is
    skipped and every stored team of that week counts); `budgetMs` is for the tests. */
export async function leaderStarsPct(db, teams, nowMs = Date.now(), budgetMs = STARS_BUDGET_MS) {
  if (teams && !teams.length) return null;
  const r = await leaderStarsRead_(db, teams, nowMs, budgetMs);
  return r ? r.pct : null;
}

/** The same read, this time keeping each of sales, collection and recovery beside the blended
    percentage -- for the card that says what the average is made of.

      "Is like in the dark show the progress in all aspects to that average in that card"
                                                                   -- the owner, 13 Dec 2026

    { pct, sales, collection, recovery }, all four null on a failure, a timeout, or a leader
    with no teams at all (never thrown): pct is leaderStarsPct's own number to the shilling
    (the kept check, officers-reach.mjs, holds the two equal), the three others each metric's
    own percentage of target, null where that metric has no stored record for the week. */
export async function leaderStarsDetail(db, teams, nowMs = Date.now(), budgetMs = STARS_BUDGET_MS) {
  if (teams && !teams.length) return { pct: null, sales: null, collection: null, recovery: null };
  return (await leaderStarsRead_(db, teams, nowMs, budgetMs)) || { pct: null, sales: null, collection: null, recovery: null };
}

/** The sign-in's answer, for the portal (api/me.js): one read, budgeted, never a failed or a
    held sign-in. Mirrors zone.js's zoneOfSignIn exactly on purpose -- the same kind of extra,
    the same cost shape. Nothing of the ADMIN's own is measured: `user` is read for its teams
    only, so the caller decides, by role, who gets asked at all (api/me.js skips the admin). */
export async function leaderStarsOfSignIn(db, user, nowMs = Date.now(), budgetMs = STARS_BUDGET_MS) {
  const pct = await leaderStarsPct(db, user && user.teams, nowMs, budgetMs);
  return { stars: starsFromPctOfTarget(pct), starsPct: pct == null ? null : Math.round(pct * 10) / 10 };
}

/* =====================================================================================
   THE OFFICERS' YARDSTICK: the average of the officers who are calling today.
   =====================================================================================
     "Wastani wa simu za maafisa performance should be against reached 5sec+ average of
      available ones of all portifolio not 300."                 -- the owner, 13 December 2026

   Read as (each word is one line to change, and the owner was told): REACHED 5SEC+ is the
   customers an officer talked to today, the phone's own Simu (a portfolio number spoken to for
   longer than the setting "Minimum seconds to count a call", a number once a day: the ONE
   definition, callPortfolioFigures in call-core.js); THE AVAILABLE ONES are the officers'
   handsets (never a leader's, never a lost phone's) that rang at least one portfolio number
   today; OF ALL PORTFOLIO is every team of the company, not the officer's own. The yardstick
   is what those officers reached, added up, over how many they are; an officer's percentage
   is their own reach over that average (100 = exactly the average).

   WHAT IT COSTS /api/call (CLAUDE.md section 1: the reason is written beside the read). The
   average is the same number for every handset, so it is read ONCE FOR THE WHOLE PROCESS and
   kept: one small database function (officers_reach_today, db/RUN-ME-103: one pass over the
   day's call rows through the date index, two numbers back), asked for only by an OFFICER's
   start-up (never by a list, the sync, the bell, a leader or a lost phone), at most once in
   five minutes for each server process, shared by every start-up in flight. Past five minutes
   the number held is handed out AT ONCE and refreshed behind it (up to half an hour old); a
   process that holds nothing waits for the first answer for 300 ms and no longer, and that
   one start-up goes out with no stars. A failed read is not asked again for a minute, a
   function that is not installed for five; neither is ever an error on the phone: the stars
   are simply not drawn (null), never five grey ones and never the old 300.

   NOT INSTALLED (db/RUN-ME-103 not run): no officer sees stars, and nothing else changes. */
export const REACH_FN = 'officers_reach_today';
export const REACH_FILE = 'db/RUN-ME-103-officers-reach-today.sql';
export const REACH_TTL_MS = 5 * 60 * 1000;        // fresh: handed out, nothing asked
export const REACH_STALE_MS = 30 * 60 * 1000;     // handed out at once while one refresh runs behind it
export const REACH_FAIL_MS = 60 * 1000;           // a failed read is not asked again for a minute
export const REACH_MISSING_MS = 5 * 60 * 1000;    // a function that is not installed, for five
export const REACH_BUDGET_MS = 300;               // what a start-up waits for a FIRST reading
const REACH_STUCK_MS = 30 * 1000;                 // a read still running after this is not joined: the next asker starts another
const reachMemo = new WeakMap();                  // db -> { day, min, at, value, flight, flightAt, pauseUntil, missing }

/** The function is not installed. PostgREST says PGRST202 or "could not find the function"; Postgres 42883, or its words ("function
    public.officers_reach_today(date, integer) does not exist": the signature has a blank in it, so the words are matched across blanks). Never throws. */
const reachMissing_ = e => {
  try {
    const said = String(e && typeof e === 'object' ? (e.code || '') + ' ' + (e.message || '') : (e || ''));
    return /could not find the function|PGRST202|42883|function .+ does not exist/i.test(said);
  } catch (x) { return false; }
};
const wholeNumber_ = v => typeof v === 'number' && isFinite(v) && v >= 0 && Math.floor(v) === v;

/** One read of the yardstick. Resolves { officers, reached } or { missing: true } or null (a failure); never rejects. */
async function reachRead_(db, day, min) {
  try {
    const { data, error } = await db.rpc(REACH_FN, { p_day: day, p_min: min });
    if (error) return reachMissing_(error) ? { missing: true } : null;
    if (data && typeof data === 'object' && wholeNumber_(data.officers) && wholeNumber_(data.reached)) return { officers: data.officers, reached: data.reached };
    return null;
  } catch (e) { return reachMissing_(e) ? { missing: true } : null; }
}

/** TODAY'S YARDSTICK: { officers, reached } (how many officers rang a portfolio number today, and how many customers they talked to in all), or
    null when it is not known (the function is not installed, the database did not answer, or a cold process did not have it in `budgetMs`).
    `day` is the East Africa day the caller is working in and `min` the minimum seconds it counts by: a reading for another day or another
    minimum is no reading. Never throws, never rejects, never waits past the budget. */
export async function officersReachAsk(db, nowMs, day, min, budgetMs = REACH_BUDGET_MS) {
  try {
    if (!db || typeof db.rpc !== 'function' || !day || !isFinite(nowMs)) return null;
    let m = reachMemo.get(db);
    if (!m || m.day !== day || m.min !== min) { m = { day, min, at: 0, value: null, flight: null, flightAt: 0, pauseUntil: 0, missing: false }; reachMemo.set(db, m); }
    const age = m.value ? nowMs - m.at : Infinity;
    const held = m.value && age >= 0 && age < REACH_STALE_MS ? m.value : null;
    if (held && age < REACH_TTL_MS) return held;                                   // fresh: nothing is asked
    const paused = nowMs < m.pauseUntil;
    const flying = m.flight && (nowMs - m.flightAt) < REACH_STUCK_MS && (nowMs - m.flightAt) >= 0;
    if (!flying && !paused) {
      const mine = m;
      const flight = reachRead_(db, day, min).then(got => {
        const current = mine.flight === flight;                                     // false for a read that was given up on and overtaken
        if (current) mine.flight = null;
        if (reachMemo.get(db) !== mine) return got;                                 // another day or minimum took its place meanwhile
        if (got && !got.missing) { if (nowMs >= mine.at) { mine.value = got; mine.at = nowMs; } mine.missing = false; mine.pauseUntil = 0; }
        else if (current) { mine.missing = !!(got && got.missing); mine.pauseUntil = nowMs + (mine.missing ? REACH_MISSING_MS : REACH_FAIL_MS); }
        return got;
      });
      m.flight = flight; m.flightAt = nowMs;
    }
    if (held) return held;                                                           // older than five minutes: handed out at once, refreshed behind
    if (!m.flight || paused) return null;
    let timer;
    const late = new Promise(resolve => { timer = setTimeout(() => resolve(null), Math.max(0, budgetMs)); if (timer && timer.unref) timer.unref(); });
    const got = await Promise.race([m.flight, late]);
    clearTimeout(timer);
    return got && !got.missing ? got : null;
  } catch (e) { return null; }
}
/** THE YARDSTICK THIS PROCESS ALREADY HOLDS FOR THE DAY, OR NOTHING: never a question to the database, never a wait. For the phone's SYNC (handbook Part 319):
    the owner's condition for keeping the stars fresh while the app stays open was that it adds no load to the sync. */
export function officersReachHeld(db, nowMs, day, min) {
  try {
    const m = db ? reachMemo.get(db) : null;
    if (!m || m.day !== day || m.min !== min || !m.value) return null;
    const age = nowMs - m.at;
    return age >= 0 && age < REACH_STALE_MS ? m.value : null;
  } catch (e) { return null; }
}
/** For the tests: forget what is held for a database. */
export function _clearOfficersReach(db) { reachMemo.delete(db); }

/* SAY WHAT WAS NOT DONE (CLAUDE.md section 2: silence reads as success). An officer whose yardstick is not installed sees no stars, and a missing
   star says nothing: so the screen a LEADER reads the officers' day on, Ripoti, names the file. It is told WITHOUT ASKING the database anything:
   this is only what the process already learnt the last time an officer's start-up asked today (no read, no wait, never a throw), so a process
   that has served no officer yet today says nothing, and the line goes by itself at the first good answer after the file is run. */
export function officersReachMissing(db, day) {
  try { const m = db ? reachMemo.get(db) : null; return !!(m && m.day === day && m.missing === true); } catch (e) { return false; }
}
export const REACH_MISSING_NOTE = 'Nyota za maafisa hazionekani bado: wastani wa maafisa wa leo haujawekwa kwenye hifadhidata (' + REACH_FILE + ').'
  + ' / Officers have no stars yet: the officers\' average for the day is not in the database yet (' + REACH_FILE + ').';

/** AN OFFICER'S STANDING AGAINST THE YARDSTICK, as the phone's header shows it: `own` is the customers they talked to today (pfCalls). Stars
    and a percentage of the average (100 = exactly the average, rounded to a whole number), with the three numbers a person is told when they
    tap the stars. Everything null when the yardstick is not known or nobody has talked to a customer yet today: never a verdict from nothing. */
export function officerStarsOf(own, reach) {
  const none = { stars: null, starsPct: null, starsOwn: null, starsAvg: null, starsN: null };
  const mine = Number(own);
  if (!reach || !(reach.officers > 0) || !(reach.reached > 0) || !isFinite(mine) || mine < 0) return none;
  const avg = reach.reached / reach.officers;
  const pct = (mine / avg) * 100;
  return { stars: starsFromPctOfTarget(pct), starsPct: Math.round(pct), starsOwn: mine, starsAvg: Math.round(avg * 10) / 10, starsN: reach.officers };
}
