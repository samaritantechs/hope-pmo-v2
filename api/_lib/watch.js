/* PERFORMANCE WATCH -- the rules (handbook Part 266).

   WHAT THE OWNER SAID, in their own words (12 December 2026, the tasking, items 19 and 29):

     "underperformer warnings for managers/GMOs/OPMs by consistency/points, at Hope Admin"
     "field officers get points for portfolio calls and performance too, feeding a 'worst performers,
      recommended for termination' list at Hope Admin"

   THIS FILE IS THE RULES AND NOTHING ELSE. No database, no clock, nothing that can fail. The points of a week are
   worked out ONCE, by api/_lib/points.js and the Points report (handbook Part 258): this file is handed those
   weekly rows, as the report gives them, and only COUNTS: for each person, across the last few finished weeks, which
   weeks were measured, how many were under a bar, and who stands where. It is never a second way to score a week.

   WHAT A WARNING IS HERE: a line on a list at Hope Admin, for a person to read. It approves, reduces, refuses, pays and
   switches off nothing, tells nobody, and changes no point. A human decides; the weeks are shown so that the human can
   judge them.

   THE OWNER'S NUMBERS ARE BLANK UNTIL THEY ARE TYPED. The bar (the points a week must reach) is a judgement about
   people, so no default is invented: with no bar typed for a role nobody of that role is flagged, and the list only
   ranks the lowest averages. The bars are one Settings row, `WATCH_BARS`, one bar for each role; how many finished
   weeks are looked at is `WATCH_WEEKS`.

   "CONSISTENCY", read as: a person is flagged only when a bar is typed for their role, at least WATCH_MIN_MEASURED
   weeks were measured, and EVERY measured week was under the bar. One good week in the window clears a person (they
   are then listed as "under the bar in K of N weeks", never flagged). This is my reading, not the owner's words; the
   line is `watchStatus_`.

   WHAT COUNTS AS A MEASURED WEEK: a week is the person's only where their OWN main figure was measured -- a leader's
   team results (performance_records), an officer's portfolio calls. A week that was not measured is never a nought
   and never a bad week: it is left out and the list says so ("not measured"). A leader is judged only on the weeks
   that began on or after the day they took up the role (Teams & Staff names TODAY's leaders for every week, so a new
   manager would otherwise carry the team's record from before they came). An officer is judged only on the weeks that
   began on or after the day they registered. An officer on the register with no call at all in a week whose calls
   the book still holds is a MEASURED ZERO (the call board holds every call of the week, so nobody on it is nothing);
   in a week whose calls are gone the officer is not measured. */

export const WATCH_BARS_KEY = 'WATCH_BARS';
export const WATCH_WEEKS_KEY = 'WATCH_WEEKS';

/** The four roles the list is about: the three leaders of item 19 and the field officers of item 29. */
export const WATCH_ROLES = ['GMO', 'OPM', 'MANAGER', 'FIELD OFFICER'];
/** The figure of a week that must have been measured for the week to count as the person's: a leader's team results, an officer's calls. */
export const WATCH_MAIN = { 'GMO': 'performance', 'OPM': 'performance', 'MANAGER': 'performance', 'FIELD OFFICER': 'calls' };
export const WATCH_WEEKS_DEFAULT = 4;
export const WATCH_WEEKS_MIN = 2;
export const WATCH_WEEKS_MAX = 8;
export const WATCH_BAR_MAX = 100000;
/** Fewer measured weeks than this and nobody is flagged: one week cannot show consistency. */
export const WATCH_MIN_MEASURED = 2;
/** The rows sent for each role, lowest first; the rest are counted and said ("cut"). */
export const WATCH_SHOWN = 80;

const text_ = v => String(v == null ? '' : v);
const own_ = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const key_ = s => text_(s).trim().toUpperCase().replace(/\s+/g, ' ');

/** A role word as the list reads it: the first part before " - " (a registry role such as "Field Officer - KONGOWE"), upper-cased,
    blanks collapsed, and only one of the four; anything else is '' (not on this list). */
export function watchRoleOf(role) {
  const first = key_(text_(role).split(' - ')[0]);
  return WATCH_ROLES.includes(first) ? first : '';
}

/** THE BARS TYPED IN SETTINGS: "MANAGER=300; GMO=300; OPM=250; FIELD OFFICER=900", one bar for each role. Read tolerantly: a part that is not
    a role of the list, or whose number is not a whole number from 1 to WATCH_BAR_MAX, is not read and is handed back in `ignored` so the screen
    can say so; a role typed twice keeps the last. A blank row, or one with nothing readable, is no bars. Never throws. */
export function watchBarsOf(stored) {
  const bars = {}, ignored = [];
  for (const raw of text_(stored).split(/[;\n]/)) {
    const part = raw.trim();
    if (!part) continue;
    const cut = part.search(/[=:]/);
    const role = cut < 0 ? '' : watchRoleOf(part.slice(0, cut));
    const numText = cut < 0 ? '' : part.slice(cut + 1).trim().replace(/[,\s]/g, '');
    const n = /^\d+$/.test(numText) ? Number(numText) : NaN;
    if (!role || !Number.isInteger(n) || n < 1 || n > WATCH_BAR_MAX) { ignored.push(part.slice(0, 60)); continue; }
    bars[role] = n;
  }
  return { bars, ignored, source: Object.keys(bars).length ? 'saved' : ignored.length ? 'invalid' : 'none' };
}

/** HOW MANY FINISHED WEEKS ARE LOOKED AT: a whole number from WATCH_WEEKS_MIN to WATCH_WEEKS_MAX, else the default. `source` says which. */
export function watchWeeksOf(stored) {
  const s = text_(stored).trim();
  if (!s) return { weeks: WATCH_WEEKS_DEFAULT, source: 'none' };
  const n = /^\d+$/.test(s) ? Number(s) : NaN;
  if (!Number.isInteger(n) || n < WATCH_WEEKS_MIN || n > WATCH_WEEKS_MAX) return { weeks: WATCH_WEEKS_DEFAULT, source: 'invalid' };
  return { weeks: n, source: 'saved' };
}

/** WHERE A PERSON STANDS, from their measured weeks: 'none' (no week measured), 'few' (fewer than WATCH_MIN_MEASURED), 'nobar' (no bar typed for the
    role: the facts only), 'under' (every measured week under the bar: the flag), 'some' (under the bar in some of them), 'ok' (never under). */
function watchStatus_(measured, below, bar) {
  if (!measured) return 'none';
  if (measured < WATCH_MIN_MEASURED) return 'few';
  if (bar == null) return 'nobar';
  if (below === measured) return 'under';
  return below > 0 ? 'some' : 'ok';
}
/** The order of the list, the ones to look at first on top. */
const GROUP_ = { under: 0, some: 1, nobar: 2, ok: 3, few: 4, none: 5 };

const num_ = v => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));

/** THE LIST, from the weekly rows of the Points report.

      input.weeks   the finished weeks, OLDEST FIRST: { week: 'YYYY-MM-DD' (the Monday), callsState: 'kept' | 'live' | 'gone' | ..., people: [ {
                      key, name, role, teams: [..], parts: { calls, performance, checklist, followup } (each a number or null), total (a number
                      or null), facts: { calls (a number or null), perf: { sales, collection, recovery } | null } } ] }
      input.roster  the officers registered and switched on: [ { key, name, team, since: 'YYYY-MM-DD' | null } ]  (the team and the day they registered)
      input.off     the keys of the officers whose account has been switched off: they are left out of the list altogether (nobody is recommended
                    for termination who has already been switched off)
      input.starts  when a leader took up the role: { 'GMO|KEY': 'YYYY-MM-DD' }  (the earliest day the role was theirs; a key absent = not known)
      input.bars    { ROLE: points } as watchBarsOf gives them

    Returns { weeks, rows, cut, counts }. Each row: { key, name, role, teams, bar, w: [ one entry for each week, in the order of `weeks` ], measured,
    avg, below, status }; an entry { s: 'measured' | 'unmeasured' | 'before' | 'absent', t, c, pp, ck, fu, sa, co, re } (points of the week, calls,
    the points from performance, the daily tasks and the follow-up, the three percentages of target). Pure: nothing is changed in what it is given. */
export function watchAssemble(input) {
  const inWeeks = Array.isArray(input && input.weeks) ? input.weeks : [];
  const bars = (input && input.bars) || {};
  const starts = (input && input.starts) || {};
  const weeks = inWeeks.map(w => w.week);

  // Who is on the list: everybody whose newest row names one of the four roles, and every registered officer.
  const by = new Map();
  const take = (key, name, role, teams) => {
    let p = by.get(key);
    if (!p) { p = { key, name: text_(name).trim(), role, teams: teams || [], rows: new Map(), onRoster: false, since: null }; by.set(key, p); }
    return p;
  };
  const roster = new Map();
  const off = new Set(((input && input.off) || []).map(key_));
  for (const r of (input && input.roster) || []) { const k = key_(r && r.key != null ? r.key : r && r.name); if (k && !off.has(k)) roster.set(k, r); }
  for (let i = inWeeks.length - 1; i >= 0; i--) {                      // the NEWEST week first: the role and the teams a person has now
    for (const r of inWeeks[i].people || []) {
      const k = key_(r.key != null ? r.key : r.name); if (!k || off.has(k)) continue;
      let role = watchRoleOf(r.role);
      if (!role && roster.has(k)) role = 'FIELD OFFICER';
      if (!role) continue;
      const p = by.get(k) || take(k, r.name, role, r.teams);
      p.rows.set(inWeeks[i].week, r);
    }
  }
  for (const [k, r] of roster) {
    const team = text_(r && r.team).trim();
    const p = by.get(k) || take(k, r.name, 'FIELD OFFICER', team ? [team] : []);
    p.onRoster = true; p.since = r.since || null;
    if (!(p.teams || []).length && team) p.teams = [team];            // an officer's team is the one they registered under (the call board rows carry none)
  }

  const out = [];
  for (const p of by.values()) {
    const main = WATCH_MAIN[p.role];
    const bar = own_(bars, p.role) && Number.isFinite(bars[p.role]) ? bars[p.role] : null;
    const leaderStart = p.role === 'FIELD OFFICER' ? null : (starts[p.role + '|' + p.key] || null);
    const startDay = p.role === 'FIELD OFFICER' ? p.since : leaderStart;
    let measured = 0, below = 0, sum = 0;
    const w = inWeeks.map(wk => {
      if (startDay && startDay > wk.week) return { s: 'before' };
      const r = p.rows.get(wk.week);
      const callsKnown = wk.callsState === 'kept' || wk.callsState === 'live';
      let total = null, calls = null, row = r || null;
      if (p.role === 'FIELD OFFICER') {
        if (!callsKnown) return { s: row ? 'unmeasured' : 'absent' };           // the week's calls are gone: nothing of the officer's week is known
        if (!row && !p.onRoster) return { s: 'absent' };                        // not on the register: not expected to call
        calls = row && row.parts && num_(row.parts.calls) != null ? num_(row.parts.calls) : 0;
        total = row && num_(row.total) != null ? num_(row.total) : 0;
      } else {
        if (!row) return { s: 'absent' };
        const m = row.parts ? num_(row.parts[main]) : null;
        if (m == null || num_(row.total) == null) return { s: 'unmeasured' };
        total = num_(row.total);
        calls = row.parts ? num_(row.parts.calls) : null;
      }
      measured++; sum += total;
      if (bar != null && total < bar) below++;
      const perf = row && row.facts && row.facts.perf ? row.facts.perf : null;
      return { s: 'measured', t: total, c: calls,
        pp: row && row.parts ? num_(row.parts.performance) : null, ck: row && row.parts ? num_(row.parts.checklist) : null, fu: row && row.parts ? num_(row.parts.followup) : null,
        sa: perf ? num_(perf.sales) : null, co: perf ? num_(perf.collection) : null, re: perf ? num_(perf.recovery) : null };
    });
    out.push({ key: p.key, name: p.name, role: p.role, teams: (p.teams || []).join(', '), bar, w, measured, avg: measured ? Math.round((sum / measured) * 10) / 10 : null,
      below, status: watchStatus_(measured, below, bar) });
  }
  out.sort((a, b) => GROUP_[a.status] - GROUP_[b.status] || (b.below - a.below) || ((a.avg == null) - (b.avg == null)) || ((a.avg || 0) - (b.avg || 0))
    || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  const counts = { people: out.length, byRole: {} };
  for (const r of WATCH_ROLES) counts.byRole[r] = { people: 0, under: 0, measured: 0 };
  for (const r of out) { const c = counts.byRole[r.role]; c.people++; if (r.status === 'under') c.under++; if (r.measured) c.measured++; }
  const shown = {}, cut = {}, rows = [];
  for (const r of out) {
    shown[r.role] = (shown[r.role] || 0) + 1;
    if (shown[r.role] <= WATCH_SHOWN) rows.push(r); else cut[r.role] = (cut[r.role] || 0) + 1;
  }
  return { weeks, rows, cut, counts };
}
