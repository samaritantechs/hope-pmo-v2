/* THE WEEKLY ACCOMMODATION BENCHMARK (handbook Part 218). The owner, 12 Dec 2026, the tasking: "Managers request weekly accommodation but
   that must be on performance conditions benchmark so when a role marked for weekly accommodation user, they'll always see their progress
   and can automatically go to weekly accommodation report if they meet set targets unless they don't -- so finance manager will be granted
   accommodation tab and only get weekly list there that is automated like from gmos and managers who achieved the last week benchmark set
   for accommodation -- they pay that every Monday using last week report."

   ONE SETTING, one JSON row, ACCOMMODATION_BENCHMARKS: a role's name (as Roles & access spells it, trimmed and upper-cased, same convention
   as ADVANCE_AMOUNTS_BY_ROLE) to that role's benchmark -- sales/collection/recovery percentages of target, and the weekly amount paid when
   all three are met. "The last week benchmark set for accommodation" is read here as a single combined bar across the three performance
   metrics this system already tracks (performance_records: the same three leaderStarsPct already averages; since handbook Part 355 a fourth, early collection, gates only where the admin sets a minimum for
   it: it is worked out from the early sheets), not the separate tiered medal
   ladder (bronze/silver/gold/titanium/premium) the owner's own tasking describes elsewhere -- that is a SEPARATE mechanism, the earned-points
   levels of api/_lib/points.js (the Points report, handbook Part 258), with a ladder of its own that Accommodation does not read. A role with no benchmark set is simply not enrolled: there is no sensible default to fall back to, since accommodation is not
   offered to everyone. This file is read by both the leader's own card and the Finance report, so neither can drift from the other. */

export const ACCOM_BENCH_KEY = 'ACCOMMODATION_BENCHMARKS';
export const ACCOM_PCT_MIN = 0;
export const ACCOM_PCT_MAX = 500;
export const ACCOM_AMOUNT_MIN = 0;
export const ACCOM_AMOUNT_MAX = 10000000;
const own_ = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** A role's name as the benchmarks are keyed by it: trimmed, upper-cased (K() of the portal's core, which this file may not import, to
    stay as dependency-light as adv-amounts.js -- either sacred path could read it without pulling in portal-core.js's whole surface). */
export const accomRoleKey = v => String(v == null ? '' : v).trim().toUpperCase();

/** One field of a benchmark within its limits, or null. Accepts a number or a numeric string; a decimal is kept (a target of 97.5% is real).
    A field that is missing, null or blank is null here, NEVER zero: `Number('')` is 0, and since every one of this file's own floors
    (ACCOM_PCT_MIN, ACCOM_AMOUNT_MIN) is itself 0, letting a missing field fall through to that conversion would have made "the admin never
    filled this in" indistinguishable from "the admin typed 0" -- exactly the half-set benchmark the caller below exists to catch. */
function accomNum_(v, min, max) {
  if (v == null) return null;
  const s = String(v).trim().replace(/,/g, '');
  if (!s) return null;
  const n = typeof v === 'number' ? v : Number(s);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

/** Every role that has a benchmark of its own: { ROLE: { sales, collection, recovery, amount[, early] } }, each field read by accomNum_ above, a
    role named twice read once (its first entry), an entry missing any one of the four required fields left out entirely -- a half-set benchmark
    could never be judged met, so it is the same as none. EARLY is optional (the owner, 29 Dec 2026: "add early col col before collection please - i need it there and setup its minimum too"): a blank or
    unreadable early minimum is simply not judged, so a benchmark saved before it existed reads as it always did. The reader is as tolerant as adv-amounts.js's: a row edited by hand into
    something that is not an object reads as "no role has a benchmark". */
export function accomBenchRolesOf(stored) {
  let o;
  try { o = JSON.parse(String(stored == null ? '' : stored).trim() || '{}'); } catch (e) { o = null; }
  const out = {};
  if (!o || typeof o !== 'object' || Array.isArray(o)) return out;
  for (const k of Object.keys(o)) {
    const role = accomRoleKey(k);
    const v = o[k];
    if (!role || own_(out, role) || !v || typeof v !== 'object') continue;
    const sales = accomNum_(v.sales, ACCOM_PCT_MIN, ACCOM_PCT_MAX);
    const collection = accomNum_(v.collection, ACCOM_PCT_MIN, ACCOM_PCT_MAX);
    const recovery = accomNum_(v.recovery, ACCOM_PCT_MIN, ACCOM_PCT_MAX);
    const amount = accomNum_(v.amount, ACCOM_AMOUNT_MIN, ACCOM_AMOUNT_MAX);
    if (sales == null || collection == null || recovery == null || amount == null) continue;
    const early = accomNum_(v.early, ACCOM_PCT_MIN, ACCOM_PCT_MAX);
    out[role] = { sales, collection, recovery, amount, ...(early != null ? { early } : {}) };
  }
  return out;
}

/** WHETHER THE ROW CAN BE READ AT ALL: 'none' (no row, or an empty one), 'saved' (a JSON object, whatever its entries hold) or 'invalid'
    (text that is not a JSON object). A save does not write over an invalid row without being told to (the same addendum adv-amounts.js's
    own per-role setting carries, Part 206 addendum 1): whatever benchmarks the text still holds would be gone with nothing said. */
export function accomBenchSource(stored) {
  const s = String(stored == null ? '' : stored).trim();
  if (!s) return 'none';
  let o;
  try { o = JSON.parse(s); } catch (e) { o = null; }
  return o && typeof o === 'object' && !Array.isArray(o) ? 'saved' : 'invalid';
}

/** One role's own benchmark, or null when the role is not enrolled (no entry, or an entry that did not fully validate). Never a fallback
    to a general benchmark: accommodation is opt-in per role, by the admin's own setting. */
export function accomBenchForRole(stored, role) {
  const k = accomRoleKey(role);
  if (!k) return null;
  const all = accomBenchRolesOf(stored);
  return own_(all, k) ? all[k] : null;
}

/** The text the setting is written as: the roles A to Z, each with its fields as plain numbers (early only where a minimum is set). */
export function accomBenchRolesText(map) {
  const out = {};
  for (const k of Object.keys(map || {}).sort()) {
    const v = map[k];
    out[k] = { sales: v.sales, collection: v.collection, recovery: v.recovery, amount: v.amount, ...(v.early != null ? { early: v.early } : {}) };
  }
  return JSON.stringify(out);
}

/** The benchmark the Settings card saves for one role: each of the four required fields within its limits, and the early minimum when one is typed. Returns { bench } or { why }: the words
    to show. Mirrors advAmountsCheck's shape so the card's own error handling is the same idiom. */
export function accomBenchCheck(raw) {
  if (!raw || typeof raw !== 'object') return { why: 'Kiwango kinahitajika. / A benchmark is required.' };
  /* Each language's sentence names the box in its own language, so no half of a message holds both (the switch shows one). */
  const fields = [['sales', 'Mauzo', 'Sales', ACCOM_PCT_MIN, ACCOM_PCT_MAX], ['collection', 'Makusanyo', 'Collection', ACCOM_PCT_MIN, ACCOM_PCT_MAX],
    ['recovery', 'Marejesho', 'Recovery', ACCOM_PCT_MIN, ACCOM_PCT_MAX], ['amount', 'Kiasi cha wiki', 'Weekly amount', ACCOM_AMOUNT_MIN, ACCOM_AMOUNT_MAX]];
  if (raw.early != null && String(raw.early).trim() !== '') fields.push(['early', 'Collection ya mapema', 'Early Collection', ACCOM_PCT_MIN, ACCOM_PCT_MAX]);      // optional: judged only when typed
  const bench = {};
  for (const [key, sw, en, min, max] of fields) {
    const n = accomNum_(raw[key], min, max);
    if (n == null) {
      return { why: sw + ' lazima iwe nambari kati ya ' + min + ' na ' + max + '. / ' + en + ' must be a number from ' + min + ' to ' + max + '.' };
    }
    bench[key] = n;
  }
  return { bench };
}

/** WHETHER A WEEK'S FIGURES MEET A BENCHMARK, the one comparison the leader's card and the Finance report both judge by (never a second
    copy of this rule). `perf` is { sales, collection, recovery, early }, each a percentage of target or null where there is nothing to measure
    (no stored row in performance_records for that metric that week; no early sheet for early collection) (handbook Part 213's own leaderStarsDetail: "a team with no record that week is left out of the
    average rather than counted as a zero" -- here a metric with no record cannot be said to have met its own threshold either, so it is
    UNMEASURED, never silently passed or failed). Returns { met: true|false|null, per: { sales, collection, recovery[, early] } } where each `per`
    entry is true/false/null the same way; `early` is judged only where the benchmark sets an early minimum; `met` is true only when every one judged is true, false when any is false, null when none is
    false but at least one is null (so a week that is still filling in reads as "not yet known", not as a pass). */
export function accomMet(perf, bench) {
  const p = perf || {};
  const judge = (value, target) => (value == null ? null : value >= target);
  const per = { sales: judge(p.sales, bench.sales), collection: judge(p.collection, bench.collection), recovery: judge(p.recovery, bench.recovery),
    ...(bench.early != null ? { early: judge(p.early, bench.early) } : {}) };
  const vals = Object.values(per);
  const met = vals.some(v => v === false) ? false : vals.every(v => v === true) ? true : null;
  return { met, per };
}
