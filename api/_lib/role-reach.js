/* RED ROLES ON THE PHONE'S RIPOTI (the owner, 22 Dec 2026).

     "In ripoti of calls interface, all staff underperforming on customer reached no of calls by average - by roles should have their roles red (this
      should be implemented now) because different roles have different time to perform calls. So an fo or pmo or manager etc are measured from
      existing average of all users in their own role"

   Read as (each word is one line to change, and the owner is told them):

     CUSTOMERS REACHED is Simu, the figure Ripoti already draws first: the portfolio numbers a person spoke to for longer than the minimum seconds, a
     number once a day (callPortfolioFigures in call-core.js: the ONE definition, never counted again here). THEIR OWN ROLE is the role the row says
     under the name, as the report resolves it (positionOf): Officer, Manager, GMO, Recovery and so on, never a second reading. THE AVERAGE OF ALL USERS
     IN THAT ROLE is every person of that role in the COMPANY, not only the ones the viewer's teams hold, over the SAME DAYS as the report: the Simu of
     those who rang at least one portfolio number in the window (the officers' yardstick of 13 Dec, stars.js: "available ones"), added up, over how many
     they are. A person BELOW that average gets their role printed red; at the average or above is not marked. A person who rang nobody is below any
     average above nought, so they are red too, and they are not part of it (somebody who did not work does not lower the bar for the rest). A role with
     fewer than two people who rang has no average worth measuring by and nobody of it is marked.

   WHAT IT COSTS /api/call (CLAUDE.md section 1: the reason is written beside the read). Only the LEADER-ONLY report function asks for anything, never the
   upload, the sync, a list, the bell or an officer's handset. A viewer whose report already holds every team (a code that says all, no team or leader
   picked) needs NOTHING: the averages are made from the rows it already has, and are kept for the next viewer. A viewer with fewer teams needs the
   company's averages for the same days, which is one more company-wide pass of the same report (the one an all-teams viewer already makes), asked
   ONCE for the whole process and kept: fresh for five minutes, handed out at once up to half an hour old while one refresh runs behind it, shared by every
   viewer in flight, a failed read not asked again for a minute, and a process holding nothing waits for the first answer for two seconds and no longer
   (the report goes out unmarked and SAYS so: never an error, never a wrong red). The reading is started beside the report's own reads, not after them.
   Nothing is added to the database: no migration, no function.

   What is kept is a handful of numbers a role, for at most twelve windows for a database: nothing about a person. */

export const ROLE_MIN_CALLERS = 2;                 // a role with fewer than this many who rang is not measured
export const ROLE_TTL_MS = 5 * 60 * 1000;          // fresh: handed out, nothing asked
export const ROLE_STALE_MS = 30 * 60 * 1000;       // handed out at once while one refresh runs behind it
export const ROLE_FAIL_MS = 60 * 1000;             // a failed read is not asked again for a minute
export const ROLE_BUDGET_MS = 2000;                // what a report waits for a FIRST reading, counted from when its own figures are ready
const ROLE_STUCK_MS = 30 * 1000;                   // a read still running after this is not joined: the next asker starts another
const ROLE_KEEP = 12;                              // windows kept for one database

/** Said on the screen when the company's averages were not in hand in time: the report is the same, only the colour is missing. */
export const ROLE_NOTE = 'Wastani wa kila cheo (kampuni nzima) bado unahesabiwa; fungua Ripoti tena baada ya dakika moja ndipo vyeo vyekundu vitaonekana. '
  + '/ The role averages (the whole company) are still being worked out; open the Report screen again in a minute and the red roles will show.';

/** A role as the report names it, folded for comparing: blanks aside, any case, and a row with no role is an Officer (as the page reads it). */
export const roleKeyOf = p => { const s = String(p == null ? '' : p).trim(); return (s || 'Officer').toUpperCase(); };

/** THE AVERAGES BY ROLE, from the lines of a report: [{ key, role, n, sum, avg }] for every role with at least ROLE_MIN_CALLERS people who rang a portfolio
    number, or null when the figures are not known (a line whose Simu is null: the database is behind the counting rule). `skip` leaves a line out (a lost
    phone: it is nobody's work). An old-registrations line is not a person and is always left out. */
export function roleAverages(users, skip) {
  if (!Array.isArray(users)) return null;
  const by = new Map();
  for (const u of users) {
    if (!u || u.old || (skip && skip(u))) continue;
    if (typeof u.pfCalls !== 'number' || !isFinite(u.pfCalls)) return null;
    const key = roleKeyOf(u.position);
    let r = by.get(key);
    if (!r) { r = { key, role: String(u.position == null ? '' : u.position).trim() || 'Officer', n: 0, sum: 0 }; by.set(key, r); }
    if ((Number(u.pfDials) || 0) > 0) { r.n++; r.sum += u.pfCalls; }          // "available": rang at least one portfolio number in the window
  }
  return [...by.values()].filter(r => r.n >= ROLE_MIN_CALLERS).map(r => ({ key: r.key, role: r.role, n: r.n, sum: r.sum, avg: r.sum / r.n }));
}

/** Marks every person below the average of their role: `reachLow: true` on the line, nothing on any other. Compared as whole numbers (own x people under the
    sum of all), so a person exactly at the average is never marked by a rounding. Returns how many were marked. */
export function markLow(users, avgs, skip) {
  const at = new Map((Array.isArray(avgs) ? avgs : []).map(a => [a.key, a]));
  let marked = 0;
  for (const u of Array.isArray(users) ? users : []) {
    if (!u || u.old || (skip && skip(u))) continue;
    const a = at.get(roleKeyOf(u.position));
    if (a && typeof u.pfCalls === 'number' && isFinite(u.pfCalls) && u.pfCalls * a.n < a.sum) { u.reachLow = true; marked++; }
  }
  return marked;
}

/** What the screen says of the averages: only the roles the viewer's own list holds, each with how many people it is made of and the average to one
    decimal. Never a person; never a role the viewer is not looking at. */
export function legendOf(users, avgs, skip) {
  const present = new Set();
  for (const u of Array.isArray(users) ? users : []) if (u && !u.old && !(skip && skip(u))) present.add(roleKeyOf(u.position));
  return (Array.isArray(avgs) ? avgs : []).filter(a => present.has(a.key))
    .map(a => ({ role: a.role, n: a.n, avg: Math.round(a.avg * 10) / 10 }))
    .sort((a, b) => (a.role < b.role ? -1 : a.role > b.role ? 1 : 0));
}

/* ---------- the company's averages, kept ---------- */
const memo = new WeakMap();                         // db -> Map(window -> { at, value, flight, flightAt, pauseUntil })
function slot_(db, key) {
  let m = memo.get(db);
  if (!m) { m = new Map(); memo.set(db, m); }
  let s = m.get(key);
  if (!s) {
    if (m.size >= ROLE_KEEP) {                      // the window asked for longest ago goes (never one that is being read)
      let oldest = null;
      for (const [k, v] of m) if (!v.flight && (oldest === null || v.at < m.get(oldest).at)) oldest = k;
      if (oldest !== null) m.delete(oldest);
    }
    s = { at: 0, value: null, flight: null, flightAt: 0, pauseUntil: 0 };
    m.set(key, s);
  }
  return s;
}

/** A report that holds every team has just been made: its averages ARE the company's for the window, and are kept as the newest reading. Never throws. */
export function roleKeep(db, key, nowMs, avgs) {
  try {
    if (!db || typeof db !== 'object' || !Array.isArray(avgs) || !isFinite(nowMs)) return;
    const s = slot_(db, key);
    if (nowMs >= s.at) { s.value = avgs; s.at = nowMs; }
    s.pauseUntil = 0;
  } catch (e) { /* a yardstick is never worth an error */ }
}

/** STEP ONE, asked before the report's own reads so that the two run side by side: what is held for the window (a reading under five minutes old is the
    answer; one up to half an hour old is handed out at once and refreshed behind it), or the read in progress. `read` makes the company's averages (an
    array, or null when they are not known) and is called at most once at a time for a window. Never throws, never waits. */
export function roleBaselineBegin(db, key, nowMs, read) {
  const none = { value: null, flight: null };
  try {
    if (!db || typeof db !== 'object' || typeof read !== 'function' || !isFinite(nowMs)) return none;
    const s = slot_(db, key);
    const age = s.value ? nowMs - s.at : Infinity;
    const held = s.value && age >= 0 && age < ROLE_STALE_MS ? s.value : null;
    if (held && age < ROLE_TTL_MS) return { value: held, flight: null };
    const paused = nowMs < s.pauseUntil;
    const flying = s.flight && (nowMs - s.flightAt) < ROLE_STUCK_MS && (nowMs - s.flightAt) >= 0;
    if (!flying && !paused) {
      const flight = (async () => { try { return await read(); } catch (e) { return null; } })().then(got => {
        const current = s.flight === flight;        // false for a read that was given up on and overtaken
        if (current) s.flight = null;
        if (Array.isArray(got)) { if (nowMs >= s.at) { s.value = got; s.at = nowMs; } s.pauseUntil = 0; }
        else if (current) s.pauseUntil = nowMs + ROLE_FAIL_MS;
        return got;
      });
      s.flight = flight; s.flightAt = nowMs;
    }
    if (held) return { value: held, flight: null };
    return { value: null, flight: !paused && s.flight ? s.flight : null };
  } catch (e) { return none; }
}

/** STEP TWO, asked once the report's own figures are ready: the averages (an array), or null when they are not known and were not had within the budget.
    Never throws, never waits past the budget. */
export async function roleBaselineEnd(begun, budgetMs = ROLE_BUDGET_MS) {
  try {
    if (!begun) return null;
    if (Array.isArray(begun.value)) return begun.value;
    if (!begun.flight) return null;
    let timer;
    const late = new Promise(resolve => { timer = setTimeout(() => resolve(null), Math.max(0, budgetMs)); if (timer && timer.unref) timer.unref(); });
    const got = await Promise.race([begun.flight, late]);
    clearTimeout(timer);
    return Array.isArray(got) ? got : null;
  } catch (e) { return null; }
}

/** For the tests: forget what is held for a database. */
export function _clearRoleBaseline(db) { memo.delete(db); }
