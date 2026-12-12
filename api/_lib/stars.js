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

   The owner's much larger gamification order (medal tiers, points, weekly bonus amounts) is
   explicitly staged behind a pilot that has not run yet; the 5-star piece alone is not, since
   it "already has its setting" -- it reads figures the system already trusts, against targets
   already configured, with nothing new to tune. This file is that piece (handbook Part 213).

   NO NEW SETTING, NO NEW COMPUTATION OF ANYTHING. A leader's stars are last FULL week's
   average of sales/collection/recovery % of target for their own teams -- performance_records,
   the exact stored rows the Dashboard's own "Performance (week avg)" tile and Claudian-PMO's
   "STANDING" (claudian-data.js readStanding) already read; this reads the same table a second
   way, never redoes the computation live. A field officer's (HOPE Calls, no teams of their
   own to average) are TODAY's portfolio calls against TARGET_CALLS_DAILY, the company's own
   target (Part 157's own default, 300 a day) -- read here directly rather than through
   claudian.js, which NEITHER sacred path may load (test/claudian.test.mjs and
   test/claudian-import-graph.test.mjs: "the upload and the call app never load it").

   Nobody who is neither a leader nor a registered officer gets stars -- the admin included:
   there is nothing of the admin's own to measure, and a number with no meaning would read as
   a verdict nobody intended. Never a read that holds up a sign-in or a boot: a failure or a
   slow answer is simply no stars yet, exactly as a zone that cannot be read is no zone
   (zone.js, the same budgeted, soft-fail shape this file follows). */
import { weekMondayKey, addDaysKey } from './time.js';

const STARS_BUDGET_MS = 1500;
export const TARGET_CALLS_DAILY_DEFAULT = 300;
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

/** A leader's own last-full-week average, 0 to 100+ (never rounded here -- the mapping
    function rounds nothing either, it only bands): the stored performance_records rows for
    the teams given, sales+collection+recovery combined into one percentage across all of
    them (a team with no record that week, because the weekly report was never opened for it,
    is left out of the average rather than counted as a zero). `teams` null means every team
    (an all-teams leader's own code, the same convention as everywhere else here -- `.in()` is
    skipped and every stored team of that week counts); `budgetMs` is for the tests. */
export async function leaderStarsPct(db, teams, nowMs = Date.now(), budgetMs = STARS_BUDGET_MS) {
  if (teams && !teams.length) return null;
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
    const mine = teams ? new Set(teams.map(K)) : null;
    const by = {};
    for (const r of res.data) {
      if (mine && !mine.has(K(r.name))) continue;
      const m = String(r.metric);
      if (m !== 'sales' && m !== 'collection' && m !== 'recovery') continue;
      const x = by[m] || (by[m] = { value: 0, basis: 0 });
      x.value += Number(r.value) || 0; x.basis += Number(r.basis) || 0;
    }
    const pcts = ['sales', 'collection', 'recovery'].map(m => (by[m] && by[m].basis > 0 ? (by[m].value / by[m].basis) * 100 : null)).filter(v => v != null);
    return pcts.length ? pcts.reduce((s, v) => s + v, 0) / pcts.length : null;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** The sign-in's answer, for the portal (api/me.js): one read, budgeted, never a failed or a
    held sign-in. Mirrors zone.js's zoneOfSignIn exactly on purpose -- the same kind of extra,
    the same cost shape. Nothing of the ADMIN's own is measured: `user` is read for its teams
    only, so the caller decides, by role, who gets asked at all (api/me.js skips the admin). */
export async function leaderStarsOfSignIn(db, user, nowMs = Date.now(), budgetMs = STARS_BUDGET_MS) {
  const pct = await leaderStarsPct(db, user && user.teams, nowMs, budgetMs);
  return { stars: starsFromPctOfTarget(pct), starsPct: pct == null ? null : Math.round(pct * 10) / 10 };
}
