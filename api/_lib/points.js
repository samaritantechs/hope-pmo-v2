/* POINTS -- the earned-points record, the weekly levels and the bonus ladder (handbook Part 258).

   WHAT THE OWNER SAID, in their own words (12 and 21 December 2026):

     "a gamification system: 5-star ratings ... and medal tiers (bronze, silver, gold, titanium,
      premium), thresholds and a weekly bonus per tier in Settings, 'premium' shows a WORD not an
      amount in the finance report, activity-tier locking, a leadership blacklist"
     "we'll pilot earned points in the next week to determine what amount of bonus to set per
      points"                                                              -- the owner, 12 Dec
     "And points pilot must be complete since it's a week+ already"          -- the owner, 21 Dec
     "field officers get points for portfolio calls and performance too"     -- the owner, 12 Dec

   THIS FILE IS THE RULES AND NOTHING ELSE. No database, no clock, nothing that can fail: points
   from figures, a level from points, a bonus from a level, and the numbers a pilot needs to choose
   a ladder from. The facts (who made how many calls, a leader's week, the checklist, the photos on a
   trip) are READ in api/_lib/portal-core.js from the places that already trust them; this file is
   handed them and counts. So the screen, Finance's payout and a test all ask ONE definition.

   WHAT A POINT IS (the weights are the owner's to change in Settings; the numbers below are the
   documented STARTING values the pilot exists to tune, mine and not the owner's):
     calls        1 for each customer talked to in the week -- a portfolio number (the customer's, the
                  guarantor's, or one recorded under "Ana namba nyingine") spoken to for longer than the
                  minimum seconds, a number once a day: callPortfolioFigures' pfCalls, the one definition.
     performance  1 for each percentage point of target, for each of sales, collection and recovery that
                  was measured for the leader's teams that week, a metric counted up to perfCap (150) at
                  most so that one freak team cannot carry a week: stars.js' own reading of
                  performance_records (perfOfTeamRows), never worked out a second time.
     checklist    4 for each daily task ticked on time, 2 for each ticked late (checklist_entries).
     followup     10 for each customer photographed on an imprest follow-up trip (followup_photos with an
                  imprest id), a customer once a week however many pictures. From the week of the first visit
                  check only a visit somebody has VERIFIED counts (the Visit check tab, handbook Part 275).
     followupPaid extra for each of those customers who then paid (visits.js: from the visit day up to seven
                  days after). 0 until the owner types a number: it is a pay number.
   A source that was NOT MEASURED is null and is never a nought: nothing came from it, and the report
   says so ("—"). A person with nothing measured at all has total null, not 0.

   A LEVEL is the highest of BRONZE, SILVER, GOLD, TITANIUM, PREMIUM whose points the person has
   reached AND whose activity condition (an optional "need": at least so many points from one source)
   is met -- the owner's "activity-tier locking", read as: a level is held back while its condition is
   unmet, and the report says which level is locked and what it needs. THERE IS NO DEFAULT LADDER: until
   the owner sets one nobody is given a level or a bonus, and nothing is paid by this change.
   PREMIUM carries a WORD, not an amount. The blacklist is the leadership's own list of people who show
   their points and are given no level and no bonus.

   Everything read from a setting is read tolerantly, as accommodation.js reads its own: a row edited by
   hand into something that is not what it should be reads as "nothing set", never as a throw. */

export const POINTS_WEIGHTS_KEY = 'POINTS_WEIGHTS';
export const POINTS_LADDERS_KEY = 'POINTS_LADDERS';
export const POINTS_BLACKLIST_KEY = 'POINTS_BLACKLIST';
export const POINTS_ROLE_WEIGHTS_KEY = 'POINTS_ROLE_WEIGHTS';
/* The measures of a leader's week. A role has its own points for each of them (handbook Part 354). */
export const POINTS_MEASURES = ['sales', 'collection', 'recovery', 'early'];
export const POINTS_ROLE_WEIGHT_KEYS = ['calls', 'sales', 'collection', 'recovery', 'early', 'perfCap', 'checklist', 'checklistLate', 'followup', 'followupPaid'];

export const POINTS_LEVELS = ['BRONZE', 'SILVER', 'GOLD', 'TITANIUM', 'PREMIUM'];
export const POINTS_PREMIUM = 'PREMIUM';
export const POINTS_PREMIUM_WORD = 'PREMIUM';
export const POINTS_SOURCES = ['calls', 'performance', 'checklist', 'followup'];
export const POINTS_GENERAL = '*';

export const POINTS_WEIGHT_DEFAULTS = { calls: 1, performance: 1, perfCap: 150, checklist: 4, checklistLate: 2, followup: 10, followupPaid: 0 };
const WEIGHT_LIMITS = { calls: [0, 1000], performance: [0, 100], sales: [0, 100], collection: [0, 100], recovery: [0, 100], early: [0, 100], perfCap: [50, 1000], checklist: [0, 1000], checklistLate: [0, 1000], followup: [0, 1000], followupPaid: [0, 1000] };
export const POINTS_MIN_MAX = 1000000;
export const POINTS_BONUS_MAX = 10000000;
export const POINTS_BLACKLIST_MAX = 200;
export const POINTS_WORD_MAX = 20;
export const POINTS_NAME_MAX = 80;
export const POINTS_NOTE_MAX = 120;
/* The pilot's suggestion for where each level begins: the share of the measured people at or below the
   level's first points (nearest-rank). My choice, not the owner's: the Gold level is then about the best
   one in seven, Premium about the best one in a hundred. One line to change. */
export const POINTS_PERCENTILES = [50, 70, 85, 95, 99];

const own_ = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const text_ = v => String(v == null ? '' : v);

/** A person's name as the points are keyed: trimmed, upper-cased, runs of blanks as one -- the same key leaderKey (leader-scope.js) makes,
    held equal to it by a test (this file stays dependency-free). */
export const pointsNameKey = s => text_(s).trim().toUpperCase().replace(/\s+/g, ' ');
/** A role as the ladders are keyed: trimmed, upper-cased (accomRoleKey's own rule). A phone registered with a team code writes its role as OFFICER (call-core's registration): that is the FIELD OFFICER of
    the ladders, of Roles & access and of the Performance watch, so the two are one here (they were not, and every field officer was judged on the everybody ladder; handbook Part 293). */
export const pointsRoleKey = v => { const k = text_(v).trim().toUpperCase(); return k === 'OFFICER' ? 'FIELD OFFICER' : k; };
/** The call board's own name for a call whose handset had no officer name (boardRowsFromLogs in call-core.js, and RUN-ME-078 and RUN-ME-092 in the database):
    it is nobody, so it earns no points and is no row of the report. A blank name is nobody too. */
export const POINTS_NOBODY = '(unknown)';
export const pointsIsNobody = s => { const k = pointsNameKey(s); return !k || k === POINTS_NOBODY.toUpperCase(); };

/** One number inside its limits, or null. A missing, null or blank value is null and never zero (Number('') is 0, and 0 is a legal weight:
    "never filled in" must stay different from "typed 0"). Accepts a number or a numeric string, decimals kept. */
function num_(v, min, max) {
  if (v == null) return null;
  const s = text_(v).trim().replace(/,/g, '');
  if (!s) return null;
  const n = typeof v === 'number' ? v : Number(s);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}
const whole_ = (v, min, max) => { const n = num_(v, min, max); return n == null ? null : Math.round(n); };
const parse_ = stored => { try { return JSON.parse(text_(stored).trim() || 'null'); } catch (e) { return undefined; } };
const plainObject_ = o => !!o && typeof o === 'object' && !Array.isArray(o);

/* ------------------------------------------------------------------------------------------------
   THE WEIGHTS
   ------------------------------------------------------------------------------------------------ */

/** WHETHER A SETTING ROW CAN BE READ AT ALL: 'none' (no row, or an empty one), 'saved' or 'invalid' (text that is not what the row holds).
    A save does not write over an invalid row without being told to (Part 206 addendum 1, the same promise accommodation.js keeps). */
export function pointsSource(stored, kind) {
  const s = text_(stored).trim();
  if (!s) return 'none';
  const o = parse_(s);
  if (o === undefined) return 'invalid';
  return (kind === 'list' ? Array.isArray(o) : plainObject_(o)) ? 'saved' : 'invalid';
}

/** The seven weights, every one of them a number: what the row holds where it holds a valid number, the starting value where it does not.
    Never throws. */
export function pointsWeightsOf(stored) {
  const o = parse_(stored);
  const out = { ...POINTS_WEIGHT_DEFAULTS };
  if (!plainObject_(o)) return out;
  for (const k of Object.keys(POINTS_WEIGHT_DEFAULTS)) {
    if (!own_(o, k)) continue;
    const [min, max] = WEIGHT_LIMITS[k];
    const n = num_(o[k], min, max);
    if (n != null) out[k] = n;
  }
  return out;
}
/** What the Settings card saves: all seven, each inside its limits. { weights } or { why } (the words to show). */
export function pointsWeightsCheck(raw) {
  if (!plainObject_(raw)) return { why: 'Uzito unahitajika. / The weights are required.' };
  /* [Swahili, English]: each language's sentence names the box in its own language (the switch shows one). */
  const labels = { calls: ['Simu', 'Calls'], performance: ['Utendaji', 'Performance'], perfCap: ['Kikomo cha utendaji (%)', 'Performance cap (%)'],
    checklist: ['Kazi kwa wakati', 'Task on time'], checklistLate: ['Kazi kwa kuchelewa', 'Task late'], followup: ['Mteja wa ufuatiliaji', 'Follow-up customer'],
    followupPaid: ['Mteja aliyelipa baada ya ziara', 'Visited customer who then paid'] };
  const weights = {};
  for (const k of Object.keys(POINTS_WEIGHT_DEFAULTS)) {
    const [min, max] = WEIGHT_LIMITS[k];
    const n = num_(raw[k], min, max);
    if (n == null) return { why: labels[k][0] + ' lazima iwe nambari kati ya ' + min + ' na ' + max + '. / ' + labels[k][1] + ' must be a number from ' + min + ' to ' + max + '.' };
    weights[k] = n;
  }
  return { weights };
}
export function pointsWeightsText(weights) {
  const w = weights || {}, out = {};
  for (const k of Object.keys(POINTS_WEIGHT_DEFAULTS)) out[k] = w[k];
  return JSON.stringify(out);
}

/* ------------------------------------------------------------------------------------------------
   THE POINTS A PERSON EARNED
   ------------------------------------------------------------------------------------------------ */

/** A week's points from its figures. `facts` is { calls, perf: { sales, collection, recovery } | null, onTime, late, followup, followupPaid }: a number where
    the source was measured, null where it was not. Returns each source's points (null = not measured), `total` (the sum of the parts as
    shown, so the parts always add up to it; null when nothing was measured) and `measured` (how many sources had a figure). */
export function pointsEarn(facts, weights) {
  const f = facts || {}, w = { ...POINTS_WEIGHT_DEFAULTS, ...(weights || {}) };
  const n = v => (v == null || !Number.isFinite(Number(v)) ? null : Math.max(0, Number(v)));
  const calls = n(f.calls) == null ? null : Math.round(n(f.calls) * w.calls);
  let performance = null;
  if (f.perf && typeof f.perf === 'object') {
    // A measure counts by its own weight (a role's weights); without one, sales, collection and recovery by `performance` and early collection not at all (the general weights).
    const each = m => (w[m] != null ? w[m] : m === 'early' ? 0 : w.performance);
    const mine = POINTS_MEASURES.filter(m => each(m) > 0);
    // Every measure switched off: measured, and worth nought (a weight of nought turns a source off; it does not unmeasure it).
    const have = (mine.length ? mine : ['sales', 'collection', 'recovery']).map(m => [m, n(f.perf[m])]).filter(x => x[1] != null);
    if (have.length) performance = Math.round(have.reduce((s, [m, v]) => s + Math.min(w.perfCap, v) * each(m), 0));
  }
  const onTime = n(f.onTime), late = n(f.late);
  const checklist = onTime == null && late == null ? null : Math.round((onTime || 0) * w.checklist + (late || 0) * w.checklistLate);
  const followup = n(f.followup) == null ? null : Math.round(n(f.followup) * w.followup + (n(f.followupPaid) || 0) * w.followupPaid);
  const parts = { calls, performance, checklist, followup };
  const have = POINTS_SOURCES.map(k => parts[k]).filter(v => v != null);
  return { ...parts, total: have.length ? have.reduce((s, v) => s + v, 0) : null, measured: have.length };
}

/* ------------------------------------------------------------------------------------------------
   THE LADDERS: the levels, where each begins, what it pays
   ------------------------------------------------------------------------------------------------ */

/** The ladder text a Settings row holds, read tolerantly: { '*': levels, ROLE: levels }, each `levels` a list in the order of POINTS_LEVELS,
    every level { level, min, bonus | null, word | null, need | null }. A level that does not validate is left out; a ladder whose points do
    not strictly rise is dropped whole (an order of levels that cannot be reasoned about is no ladder). Never throws. */
export function pointsLaddersOf(stored) {
  const o = parse_(stored);
  const out = {};
  if (!plainObject_(o)) return out;
  // A ladder saved under the phone's old word for a field officer (OFFICER) is the FIELD OFFICER's, and never replaces one saved under the role's own name.
  const named = k => k === POINTS_GENERAL || pointsRoleKey(k) === text_(k).trim().toUpperCase();
  for (const k of Object.keys(o).sort((a, b) => named(b) - named(a))) {
    const role = k === POINTS_GENERAL ? POINTS_GENERAL : pointsRoleKey(k);
    if (!role || own_(out, role)) continue;
    const c = pointsLadderCheck(o[k]);
    if (!c.why) out[role] = c.levels;
  }
  return out;
}

/** What the Settings card saves for ONE ladder: a list of level entries { level, min, bonus, word, need: { source, min } | null }. Each entry is
    checked on its own; the ladder is put in the canonical order and its points must strictly rise. { levels } or { why }. */
export function pointsLadderCheck(raw) {
  if (!Array.isArray(raw) || !raw.length) return { why: 'Weka angalau kiwango kimoja. / Set at least one level.' };
  if (raw.length > POINTS_LEVELS.length) return { why: 'Viwango ni vitano tu. / There are only five levels.' };
  const seen = new Set(), levels = [];
  for (const e of raw) {
    if (!plainObject_(e)) return { why: 'Kiwango si sahihi. / A level is not valid.' };
    const level = pointsRoleKey(e.level);
    if (!POINTS_LEVELS.includes(level)) return { why: 'Kiwango lazima kiwe mojawapo ya ' + POINTS_LEVELS.join(', ') + '. / A level must be one of ' + POINTS_LEVELS.join(', ') + '.' };
    if (seen.has(level)) return { why: level + ' imerudiwa. / ' + level + ' is repeated.' };
    seen.add(level);
    const min = whole_(e.min, 0, POINTS_MIN_MAX);
    if (min == null) return { why: level + ': pointi za kuanzia lazima ziwe nambari kamili kati ya 0 na ' + POINTS_MIN_MAX + '. / ' + level + ': the points it begins at must be a whole number from 0 to ' + POINTS_MIN_MAX + '.' };
    let bonus = null, word = null;
    if (level === POINTS_PREMIUM) {
      word = text_(e.word).trim().replace(/\s+/g, ' ') || POINTS_PREMIUM_WORD;
      if (word.length > POINTS_WORD_MAX) return { why: 'Neno la ' + level + ' lisizidi herufi ' + POINTS_WORD_MAX + '. / The word for ' + level + ' must be at most ' + POINTS_WORD_MAX + ' characters.' };
    } else {
      bonus = num_(e.bonus, 0, POINTS_BONUS_MAX);
      if (bonus == null) return { why: level + ': kiasi cha bonasi lazima kiwe nambari kati ya 0 na ' + POINTS_BONUS_MAX + '. / ' + level + ': the bonus must be a number from 0 to ' + POINTS_BONUS_MAX + '.' };
      bonus = Math.round(bonus);
    }
    let need = null;
    const nsrc = text_(e.needSource != null ? e.needSource : e.need && e.need.source).trim().toLowerCase();
    const nraw = e.needMin != null ? e.needMin : e.need && e.need.min;
    const nmin = text_(nraw).trim();
    if (nsrc || nmin) {
      if (!POINTS_SOURCES.includes(nsrc)) return { why: level + ': sharti la shughuli lazima litaje chanzo (' + POINTS_SOURCES.join(', ') + ') na pointi zake. / ' + level + ': an activity condition needs a source (' + POINTS_SOURCES.join(', ') + ') and its points.' };
      const m = whole_(nraw, 1, POINTS_MIN_MAX);
      if (m == null) return { why: level + ': pointi za sharti la shughuli lazima ziwe nambari kamili kuanzia 1. / ' + level + ': the points an activity condition asks for must be a whole number from 1.' };
      need = { source: nsrc, min: m };
    }
    levels.push({ level, min, bonus, word, need });
  }
  levels.sort((a, b) => POINTS_LEVELS.indexOf(a.level) - POINTS_LEVELS.indexOf(b.level));
  for (let i = 1; i < levels.length; i++) {
    if (!(levels[i].min > levels[i - 1].min)) return { why: levels[i].level + ' lazima ianze kwa pointi nyingi kuliko ' + levels[i - 1].level + '. / ' + levels[i].level + ' must begin at more points than ' + levels[i - 1].level + '.' };
  }
  return { levels };
}

/** The text the setting is written as: the general ladder first, then the roles A to Z. */
export function pointsLaddersText(map) {
  const out = {};
  const keys = Object.keys(map || {}).sort((a, b) => (a === POINTS_GENERAL ? -1 : b === POINTS_GENERAL ? 1 : a < b ? -1 : a > b ? 1 : 0));
  for (const k of keys) out[k] = (map[k] || []).map(l => {
    const e = { level: l.level, min: l.min };
    if (l.level === POINTS_PREMIUM) e.word = l.word || POINTS_PREMIUM_WORD; else e.bonus = l.bonus;
    if (l.need) e.need = { source: l.need.source, min: l.need.min };
    return e;
  });
  return JSON.stringify(out);
}

/* THE OFFICE ROLES OF THE THREE PMO UNITS earn HALF the money at each level (the owner, 24 Dec 2026: "only field roles are okay on amounts - decline half the point earning of office roles of PMO 3 units",
   "those pmo points setup decline half the amounts per points"). The units are Early Collection (EXPECTED or EARLY, as callRoleKind reads it), PMO Collection (the word collection in the role) and Recovery; a role that
   is also a field one (bike, legal, manager, GMO, OPM, field) is not one of them. Read as the general ladder's money: a ladder typed for the role itself is paid as typed. */
const PMO_OFFICE_WORDS = ['EXPECTED', 'EARLY', 'COLLECTION', 'COLLECTOR', 'RECOVERY'];
const PMO_FIELD_WORDS = ['BIKE', 'LEGAL', 'MANAGER', 'GMO', 'OPM', 'FIELD'];
export function pointsPmoOffice(role) {
  const words = pointsRoleKey(role).split(/[^A-Z0-9]+/);
  return PMO_OFFICE_WORDS.some(w => words.includes(w)) && !PMO_FIELD_WORDS.some(w => words.includes(w));
}
/** A ladder with the money halved (whole shillings); the points each level begins at, the word of PREMIUM and the activity condition are as they were. */
export const pointsHalfLevels = levels => (levels || []).map(l => (l.bonus == null ? l : { ...l, bonus: Math.round(l.bonus / 2) }));
export const POINTS_HALF = '*half';

/** The ladder a role is paid by: its own, else the general one (half the money for the PMO office roles), else null (no ladder: points are shown and nothing is paid). */
export function pointsLadderFor(ladders, role) {
  const k = pointsRoleKey(role);
  if (k && own_(ladders || {}, k)) return { levels: ladders[k], source: k };
  if (own_(ladders || {}, POINTS_GENERAL)) {
    return pointsPmoOffice(k) ? { levels: pointsHalfLevels(ladders[POINTS_GENERAL]), source: POINTS_HALF } : { levels: ladders[POINTS_GENERAL], source: POINTS_GENERAL };
  }
  return null;
}

/** A person's level from their points. `bySource` is the points each source gave (null where not measured): a level's "need" is met only by a
    source that was measured and gave at least that many. Returns { level, bonus, word, locked, next }: `level` the highest level reached and
    not locked (null: below the first, or no ladder, or not measured), `locked` the higher levels whose points were reached and whose condition
    was not (with the condition), `next` the first level above the one held (its points, how many more are needed, and the condition if any). */
export function pointsLevelOf(total, bySource, levels) {
  const none = { level: null, bonus: null, word: null, locked: [], next: null };
  if (total == null || !Array.isArray(levels) || !levels.length) return none;
  const by = bySource || {};
  const met = l => !l.need || (by[l.need.source] != null && by[l.need.source] >= l.need.min);
  let held = -1;
  const locked = [];
  for (let i = levels.length - 1; i >= 0; i--) {
    if (total < levels[i].min) continue;
    if (met(levels[i])) { held = i; break; }
    locked.push({ level: levels[i].level, need: levels[i].need });
  }
  if (held < 0) return { ...none, locked: locked.reverse(), next: nextOf_(levels, -1, total) };
  const l = levels[held];
  return { level: l.level, bonus: l.bonus, word: l.word, locked: locked.reverse(), next: nextOf_(levels, held, total) };
}
function nextOf_(levels, held, total) {
  const n = levels[held + 1];
  return n ? { level: n.level, min: n.min, gap: Math.max(0, n.min - (total == null ? 0 : total)), need: n.need } : null;
}

/* ------------------------------------------------------------------------------------------------
   THE WEIGHTS OF EACH ROLE (handbook Part 354)

   The owner, 29 Dec 2026: "infact i should set the Point weights by role as we set accomodation benchmarks" · "but put the initials there" · "all pmo units must collect points with regard to
   their activity like those with collection and calls or recovery and calls... not what they not concerned with - same to credit analysts - sales (we always award themby sales target average of
   80% on the whole teams average they hold) and calls".
   ------------------------------------------------------------------------------------------------ */

/** The measures that are a role's own work: the PMO office units their own (early collection, PMO collection, recovery), a credit analyst sales, everybody else sales, collection and recovery. */
export function pointsRoleMeasures(role) {
  const words = pointsRoleKey(role).split(/[^A-Z0-9]+/);
  if (pointsPmoOffice(role)) {
    if (words.includes('EXPECTED') || words.includes('EARLY')) return ['early'];
    return words.includes('COLLECTION') || words.includes('COLLECTOR') ? ['collection'] : ['recovery'];
  }
  if (words.includes('CREDIT') && !PMO_FIELD_WORDS.some(x => words.includes(x))) return ['sales'];
  return ['sales', 'collection', 'recovery'];
}

/** A role's starting values, from the general weights: its own measures at the general performance weight, the others nought; calls, daily tasks and visits as the general ones. */
export function pointsRoleStart(general, role) {
  const g = { ...POINTS_WEIGHT_DEFAULTS, ...(general || {}) };
  const mine = pointsRoleMeasures(role);
  const out = {};
  for (const k of POINTS_ROLE_WEIGHT_KEYS) out[k] = POINTS_MEASURES.includes(k) ? (mine.includes(k) ? g.performance : 0) : g[k];
  return out;
}

/** The roles that have saved weights, read tolerantly: { ROLE: { key: number } }, only valid numbers of the known keys. Never throws. */
export function pointsRoleWeightsOf(stored) {
  const o = parse_(stored);
  const out = {};
  if (!plainObject_(o)) return out;
  for (const k of Object.keys(o).sort()) {
    const role = pointsRoleKey(k);
    if (!role || own_(out, role) || !plainObject_(o[k])) continue;
    const w = {};
    for (const key of POINTS_ROLE_WEIGHT_KEYS) {
      if (!own_(o[k], key)) continue;
      const [min, max] = WEIGHT_LIMITS[key];
      const n = num_(o[k][key], min, max);
      if (n != null) w[key] = n;
    }
    out[role] = w;
  }
  return out;
}

/** One role's weights: what was saved for it, over its starting values. */
export const pointsRoleWeights = (general, saved, role) => ({ ...pointsRoleStart(general, role), ...((saved || {})[pointsRoleKey(role)] || {}) });

/** The weights a person is scored by. One role: that role's. Two roles or more: the first of them in the order of the ladders (pointsPrimaryRole), and each measure at the highest weight of the roles
    they hold, so that the work of both roles counts. */
export function pointsWeightsFor(general, saved, roles) {
  const list = (roles || []).map(pointsRoleKey).filter(Boolean);
  const out = pointsRoleWeights(general, saved, pointsPrimaryRole(list));
  for (const r of list) {
    const w = pointsRoleWeights(general, saved, r);
    for (const m of POINTS_MEASURES) out[m] = Math.max(out[m], w[m]);
  }
  return out;
}

/** What the card saves for one role: all ten, each inside its limits. { weights } or { why }. */
export function pointsRoleWeightsCheck(raw) {
  if (!plainObject_(raw)) return { why: 'Uzito unahitajika. / The weights are required.' };
  const labels = { calls: ['Simu', 'Calls'], sales: ['Sales', 'Sales'], collection: ['Collection', 'Collection'], recovery: ['Recovery', 'Recovery'], early: ['Collection ya mapema', 'Early collection'],
    perfCap: ['Kikomo cha utendaji (%)', 'Performance cap (%)'], checklist: ['Kazi kwa wakati', 'Task on time'], checklistLate: ['Kazi kwa kuchelewa', 'Task late'],
    followup: ['Mteja wa ufuatiliaji', 'Follow-up customer'], followupPaid: ['Mteja aliyelipa baada ya ziara', 'Visited customer who then paid'] };
  const weights = {};
  for (const k of POINTS_ROLE_WEIGHT_KEYS) {
    const [min, max] = WEIGHT_LIMITS[k];
    const n = num_(raw[k], min, max);
    if (n == null) return { why: labels[k][0] + ' lazima iwe nambari kati ya ' + min + ' na ' + max + '. / ' + labels[k][1] + ' must be a number from ' + min + ' to ' + max + '.' };
    weights[k] = n;
  }
  return { weights };
}
/** The text the role setting is written as: the roles A to Z. */
export function pointsRoleWeightsText(saved) {
  const out = {};
  for (const role of Object.keys(saved || {}).sort()) {
    out[role] = {};
    for (const k of POINTS_ROLE_WEIGHT_KEYS) if (saved[role][k] != null) out[role][k] = saved[role][k];
  }
  return JSON.stringify(out);
}

/* ------------------------------------------------------------------------------------------------
   THE BLACKLIST
   ------------------------------------------------------------------------------------------------ */

/** The list of people shown with their points and given no level and no bonus: [{ name, note }], names unique by pointsNameKey. A row
    that is not a list reads as an empty list. */
export function pointsBlacklistOf(stored) {
  const o = parse_(stored);
  const out = [], seen = new Set();
  if (!Array.isArray(o)) return out;
  for (const e of o) {
    const name = nameOf_(e).trim().replace(/\s+/g, ' ').slice(0, POINTS_NAME_MAX);
    const key = pointsNameKey(name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({ name, note: plainObject_(e) ? text_(e.note).trim().slice(0, POINTS_NOTE_MAX) : '' });
  }
  return out;
}
/** A name is TEXT: a string, or the `name` of an object. A number or anything else in a hand-edited row is nobody (never the name "7"). */
const nameOf_ = e => (typeof e === 'string' ? e : plainObject_(e) && typeof e.name === 'string' ? e.name : '');
/** What the card saves: [{ name, note }] or the same as text lines "NAME" / "NAME | note". { list } or { why }. */
export function pointsBlacklistCheck(raw) {
  let items = raw;
  if (typeof raw === 'string') items = raw.split(/\r?\n/).map(l => { const i = l.indexOf('|'); return i < 0 ? { name: l, note: '' } : { name: l.slice(0, i), note: l.slice(i + 1) }; });
  if (!Array.isArray(items)) return { why: 'Orodha si sahihi. / The list is not valid.' };
  const list = [], seen = new Set();
  for (const e of items) {
    if (e == null) continue;
    if (typeof e !== 'string' && !plainObject_(e)) return { why: 'Kila mstari unahitaji jina. / Every line needs a name.' };
    const name = nameOf_(e).trim().replace(/\s+/g, ' ');
    const note = text_(plainObject_(e) ? e.note : '').trim();
    if (!name && !note) continue;
    if (!name) return { why: 'Kila mstari unahitaji jina. / Every line needs a name.' };
    if (name.length > POINTS_NAME_MAX) return { why: 'Jina lisizidi herufi ' + POINTS_NAME_MAX + '. / A name must be at most ' + POINTS_NAME_MAX + ' characters.' };
    if (note.length > POINTS_NOTE_MAX) return { why: 'Maelezo yasizidi herufi ' + POINTS_NOTE_MAX + '. / A note must be at most ' + POINTS_NOTE_MAX + ' characters.' };
    const key = pointsNameKey(name);
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({ name, note });
  }
  if (list.length > POINTS_BLACKLIST_MAX) return { why: 'Watu wasizidi ' + POINTS_BLACKLIST_MAX + '. / At most ' + POINTS_BLACKLIST_MAX + ' people.' };
  return { list };
}
export const pointsBlacklistText = list => JSON.stringify((list || []).slice().sort((a, b) => (pointsNameKey(a.name) < pointsNameKey(b.name) ? -1 : pointsNameKey(a.name) > pointsNameKey(b.name) ? 1 : 0))
  .map(e => (e.note ? { name: e.name, note: e.note } : { name: e.name })));

/* ------------------------------------------------------------------------------------------------
   ONE PERSON, SEVERAL ROLES
   ------------------------------------------------------------------------------------------------ */

/** The order a person with several roles is shown (and laddered) by: the most senior first. A role not named here goes last, in the order met. */
export const POINTS_ROLE_ORDER = ['GMO', 'OPM', 'MANAGER', 'CREDIT ANALYST', 'RECOVERY OFFICER', 'EXPECTED OFFICER', 'BIKE OFFICER', 'PMO COLLECTION', 'LEGAL', 'FIELD OFFICER'];
export function pointsPrimaryRole(roles) {
  const list = (roles || []).map(pointsRoleKey).filter(Boolean);
  if (!list.length) return '';
  let best = null, bestAt = Infinity;
  for (const r of list) {
    const i = POINTS_ROLE_ORDER.indexOf(r);
    const at = i < 0 ? POINTS_ROLE_ORDER.length : i;
    if (at < bestAt) { best = r; bestAt = at; }
  }
  return best;
}

/* ------------------------------------------------------------------------------------------------
   THE PILOT: how the points are spread, and a ladder to start from
   ------------------------------------------------------------------------------------------------ */

/** The k-th percentile of a list of numbers, nearest-rank (the smallest value with at least p% of the list at or below it). null for none. */
export function pointsPercentile(values, p) {
  const v = (values || []).filter(x => Number.isFinite(x)).slice().sort((a, b) => a - b);
  if (!v.length) return null;
  const rank = Math.max(1, Math.ceil((Math.max(0, Math.min(100, p)) / 100) * v.length));
  return v[rank - 1];
}

/** The spread of the week's totals, for each role and for everybody: { role: { count, min, median, average, max } }. `rows` is [{ role, total }];
    a row with a null total (nothing measured) is not counted. */
export function pointsDistribution(rows) {
  const by = { ALL: [] };
  for (const r of rows || []) {
    if (!r || r.total == null || !Number.isFinite(r.total)) continue;
    by.ALL.push(r.total);
    const k = pointsRoleKey(r.role) || '(none)';
    (by[k] || (by[k] = [])).push(r.total);
  }
  const out = {};
  for (const k of Object.keys(by)) {
    const v = by[k].slice().sort((a, b) => a - b);
    if (!v.length) continue;
    out[k] = { count: v.length, min: v[0], median: pointsPercentile(v, 50), average: Math.round((v.reduce((s, x) => s + x, 0) / v.length) * 10) / 10, max: v[v.length - 1] };
  }
  return out;
}

/** A LADDER TO START FROM, worked out from the totals of the people measured (never saved by itself): the five levels begin at the
    POINTS_PERCENTILES of the totals, whole numbers, each at least one above the one before. null when fewer than five people earned
    anything (a distribution of three people says nothing). The BONUS is the owner's to set: this only says where the levels could begin. */
export function pointsSuggestLadder(totals) {
  const v = (totals || []).filter(x => Number.isFinite(x) && x > 0);
  if (v.length < 5) return null;
  const out = [];
  let prev = 0;
  POINTS_LEVELS.forEach((level, i) => {
    let min = Math.round(pointsPercentile(v, POINTS_PERCENTILES[i]));
    if (min <= prev) min = prev + 1;
    out.push({ level, min });
    prev = min;
  });
  return out;
}

/** What a ladder would have cost in a week: for the rows given ({ total, bySource, role, blacklisted }) and a way to find each one's levels,
    the sum of the amounts, how many reached each level, how many are in PREMIUM (paid by word: no amount counted) and how many are locked. */
export function pointsCostOf(rows, levelsFor) {
  const out = { amount: 0, people: 0, premium: 0, locked: 0, byLevel: {} };
  for (const r of rows || []) {
    if (!r || r.blacklisted || r.total == null) continue;
    const levels = levelsFor(r);
    if (!levels) continue;
    const l = pointsLevelOf(r.total, r.bySource, levels);
    if (l.locked.length) out.locked++;
    if (!l.level) continue;
    out.people++;
    out.byLevel[l.level] = (out.byLevel[l.level] || 0) + 1;
    if (l.level === POINTS_PREMIUM) out.premium++; else out.amount += l.bonus || 0;
  }
  return out;
}
