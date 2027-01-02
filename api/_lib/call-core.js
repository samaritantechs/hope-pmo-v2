import fs from 'node:fs';
import { fetchAll, runQuery, rpcAll, isBusyFailure, STALE_OK_MS, errWords } from './supabase.js';
import { teamAllowed, isReadOnly, resolveTabs, FIELD_OFFICER_ROLE } from './auth.js';
import { ownEntry, nameText } from './own-name.js';
import { leaderCell } from './parse.js';
import { teamsZoned, zoneGmos, zonesOfUser, zoneLabel } from './zone.js';
import { missingStaffFields, staffFillMissing } from './staff-fill.js';
import { driverTeamOf, fleetPartsOf, PHONE_PARTS } from './fleet.js';
import { TZ_OFFSET_MS, todayKey, weekMondayKey, isoWeekday, addDaysKey } from './time.js';
import { latestSnapshot, snapshotsInRange, resolveLatestPerKey, upperTeams, teamMatchList, registrySpellings } from './snapshots.js';
import { expectedTotalsInRange, expectedTotalsLatest, tCustomers, tExpected, tCollected } from './snapshot-totals.js';
import { buildDashboard, SALES_STAGES } from './dashboard-core.js';
import { SALES_TARGET_MONTHLY_DEFAULT } from './targets.js';
import { collectedOf } from './recovery.js';
import { expdfMine } from './expdf.js';
import { withBalance } from './register-balance.js';
import { isSystemOpen } from './system-gate.js';
import { isLostRole, lostShownName, lostWall, LOST_TEAM, LOST_SHOWN_ROLE, LOST_SHOWN_TEAM, weekWord } from './lost-phone.js';
import { staffIdClaim, takeStaffId, CALL_ID_BLANK, CALL_ID_UNKNOWN, CALL_ID_INACTIVE } from './staff-id-link.js';
import { cardFollowsCode } from './card-follows-code.js';
import { roleSame } from './role-words.js';
import { LINK_KEY, parseLinkRoles, rolePicked, clientOf, linkRoles, AppOnlyError, APP_ONLY_WORDS } from './link-gate.js';
import { ownIdRoles, ownIdRules, ownIdRulesKnown, ownIdRole, joinCred, namingPmoData, withPmoName, readsAsEveryone, OWN_ID_KEY, EVERYONE_KEY, OWN_ID_WORDS } from './own-id.js';
import { CONTACT_KEYS } from './contacts.js';
/* The Iliyonasia register and the one function that folds it into a collection figure. */
import { adjReceived_, withAdj_, ADJ_BUDGET_MS, ADJ_ALL_TARGETS } from './adjustments.js';
import { notifCore, notifSeenCore, notifKeyFor } from './notify.js';
import { statusWithPaid } from './settled.js';
/* WHEN A CALL REACHED SOMEBODY is reached.js's (the Expected Defaulters report asks it too, and expdf.js cannot import this file: this file
   imports it). Handed on from here to everything that asks call-core for it. */
import { CALL_MIN_SECS_DEFAULT, CALL_MIN_SECS_MAX, callMinSecsOf, NO_ANSWER, outcomeOf } from './reached.js';
export { CALL_MIN_SECS_DEFAULT, CALL_MIN_SECS_MAX, callMinSecsOf, NO_ANSWER, outcomeOf };
/* The docket is the key under every comment and pinned point -- see docket.js and history.js. */
import { docketKeyOf, loanRefOf, customerRefKeys } from './docket.js';
import { commentsOf, withDocketKey } from './history.js';
/* The collection role has ONE definition in this system and it lives here -- a setting, not a
   constant, because it is typed by a person. Asking the same question the PMO board asks is
   what stops the two screens disagreeing about who is a collection officer. */
import { isPmoRole, hasCollectionWord, PMO_ROLE_KEY, PMO_ROLE_DEFAULT } from './pmo.js';
/* THE DEMAND-NOTICE MARK (handbook Part 173): one cached set of the REFs that have a notice, read once for the whole process and kept five minutes -- see notice-marks.js. */
import { noticeRefsAsk, noticeSetWithin, markInPlace, NOTICE_PHONE_WAIT_MS } from './notice-marks.js';
/* THE EXTRA-FOLLOWUP MARK (handbook Part 179: a circled 18 then, a red + in a circle since Part 184 and its addendum 1; the flag is still x18): one cached set of the REFs in Extra followup, asked of one database function once for the whole process -- see extra-marks.js. Started and awaited
   exactly where the d's set is, in the same budget, and never for a list that cannot carry a mark. */
import { extraRefsAsk, extraSetWithin, markExtraInPlace, EXTRA_PHONE_WAIT_MS } from './extra-marks.js';
import { starsFromPctOfTarget, leaderStarsDetail, officersReachAsk, officersReachHeld, officerStarsOf, officersReachMissing, REACH_MISSING_NOTE } from './stars.js';
import { roleAverages, markLow, legendOf, roleKeep, roleBaselineBegin, roleBaselineEnd, ROLE_NOTE } from './role-reach.js';
import { ripotiRuleAsk, allowOf, levelOf, viewNoteOf, allowSigOf } from './ripoti-view.js';
import { foFeedbackCategory, foFeedbackMissing, FO_FEEDBACK_MSG_MAX, FO_FEEDBACK_CATEGORIES } from './fo-feedback.js';

/** The HOPE Calls backend, ported from the api_call* family in the live Code.gs -- same
    endpoints, same shapes, so call.html works against either system. Differences are all
    upgrades the engine gives for free:
      - dedup is the call_logs PRIMARY KEY (insert ... on conflict do nothing), not a
        script lock racing a sheet read;
      - no weekly archive gymnastics -- Postgres has no cell cap, call_logs just grows
        and stays indexed;
      - the daily-summary strip reuses dashboard-core.js, so it reconciles with the
        portal dashboard BY CONSTRUCTION (one formula, one file), recovery basis included. */

export const APP = { BRAND: 'HOPE MICROCREDIT CO. LTD', MOTTO: 'MKOPO CHAP CHAP' };
export const FU_STATUSES = [
  'AMENASIA / WRONG REF', 'HAJAPATA MKOPO', 'HAPATIKANI YEYE & MDHAMINI',
  'YEYE / MDHAMINI HANA USHIRIKIANO', 'AMETOA AHADI', 'ANALIPA LEO',
  'AMETUMA KWA AFISA', 'REJESHO LIMELIWA', 'ANA NAMBA NYINGINE', 'OTHERS',
];
export const FU_NEED_DATE = ['AMETOA AHADI'];
export const FU_NEED_COMMENT = ['AMETUMA KWA AFISA', 'REJESHO LIMELIWA', 'OTHERS'];
export const FU_NEED_NUMBER = ['ANA NAMBA NYINGINE'];

/* =====================================================================================
   THE FOLLOW-UP STATUS LIST IS EDITABLE, AND A NEW ONE IS ALWAYS A PLAIN COMMENT.
   =====================================================================================
   "defaulters followup status management -- edit existing/add new fu_status; new ones should
    be plain-comment type with no calendar or new-number characteristics"

   The ten above are the ones the system BEHAVES differently for: AMETOA AHADI opens a promise
   date, ANA NAMBA NYINGINE opens a replacement number, and three of them require a comment.
   Those behaviours are wired into the promise report, the bell, the assignment rotation and
   the phone's follow-up sheet -- they are not decorations on a word.

   So the list is editable and the BEHAVIOURS ARE NOT. A status somebody adds is a plain
   comment: no calendar, no number box, nothing downstream that has to know its name. That is
   what was asked for, and it is also the only version that is safe -- a new word that silently
   acquired a promise date would start writing rows into the promise report that no report
   knows how to read.

   A built-in status can be REMOVED from the list, and its behaviour goes with it: the need-date
   and need-number sets are intersected with whatever the list actually contains, so a
   deployment that has no use for AMETOA AHADI is not left with a calendar for a word nobody
   can choose.

   Stored as one setting, one per line. Until an admin edits it the built-in list is what
   everybody sees, so nothing changes by this existing. */
export const FU_STATUS_KEY = 'FU_STATUSES';

/** Parse the stored list. Blank, missing, or nothing but whitespace all mean "use the built-in
    ten" rather than "no statuses at all" -- an empty dropdown is a screen nobody can use, and
    somebody clearing the box by accident must not be able to stop the whole company logging a
    follow-up. */
export function parseFuStatuses(raw) {
  const list = String(raw == null ? '' : raw)
    .split(/[\r\n]+/).map(x => x.trim()).filter(Boolean);
  const seen = new Set();
  const out = [];
  for (const x of list) {
    const k = x.toUpperCase();
    if (seen.has(k)) continue;                 // the same word twice is one option, not two
    seen.add(k);
    out.push(x);
  }
  return out.length ? out : FU_STATUSES.slice();
}

/** The list plus the behaviours that survive it. */
export function fuStatusShape(list) {
  const has = new Set(list.map(x => String(x).trim().toUpperCase()));
  const keep = arr => arr.filter(x => has.has(x.toUpperCase()));
  return {
    fuStatuses: list,
    fuNeedDate: keep(FU_NEED_DATE),
    fuNeedComment: keep(FU_NEED_COMMENT),
    fuNeedNumber: keep(FU_NEED_NUMBER),
    // Which of them are the built-ins, so an editing screen can show that removing one takes a
    // behaviour with it, and that the rest are plain comments.
    fuBuiltIn: FU_STATUSES.slice(),
  };
}

/** Read the list for this database. */
export async function fuStatusConfig(db) {
  const raw = await settingGet(db, FU_STATUS_KEY);
  return fuStatusShape(parseFuStatuses(raw));
}

/* ---------- small ports, byte-faithful to Code.gs ---------- */
export function pnorm(v) {
  let d = String(v == null ? '' : v).replace(/\D/g, '');
  if (d.indexOf('255') === 0) d = d.slice(3);
  d = d.replace(/^0+/, '');
  return d.slice(-9);
}
export function h36(s) {
  s = String(s == null ? '' : s);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
export function dsFmt(v) {                       // D.S / DUE SUMMARY = paid/target, NOT a date
  const s = String(v == null ? '' : v).trim();
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-]\d{2,4}$/);
  return m ? (m[1] + '/' + m[2]) : s;
}
/* THE LOAN'S DISBURSEMENT DATE AS THE PHONE CARRIES IT (30 Nov 2026, handbook Part 178).

     "At customer card / Row of hali ya mteja / customer status just name it short into: Status / Disb [e.g Chronic 5 Jun 24] /
      For us to notice dib date of customer right there since the disb date is already in the def file columns" -- the owner

   ONE definition for every list's row (the Def tab, Exp.Def, Leo, Kesho, the near-wins and a search card that owes): the day
   as the database stores it (YYYY-MM-DD), or '' when the row has none (a deck that carried no DISB DATE, a cell nobody could
   read). The PAGE makes it short ("5 Jun 24") and prints a dash for ''. Nothing is guessed, and a value that is not a real
   day is no day: 31 February is '' here, never a sentence about 3 March. */
export function disbOf_(v) {
  // The day, or a day with a clock after it (a stamp is cut to its day); anything else -- 2024-06-055, 05/06/2024, a number -- is no day.
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ]\d.*)?$/.exec(String(v == null ? '' : v).trim());
  if (!m) return '';
  const y = +m[1], mo = +m[2], d = +m[3], t = new Date(Date.UTC(y, mo - 1, d));
  return (t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d) ? m[1] + '-' + m[2] + '-' + m[3] : '';
}
const K = s => String(s == null ? '' : s).trim().toUpperCase();
const num = v => (typeof v === 'number' ? v : Number(v) || 0);
/* WHAT IS LEFT OF THE LOAN, for the guarantor's SMS (Part 284). On a row only where the source holds it: a customer whose row has no balance
   gets no "mkopo uliobaki" clause, never a nought made up -- and a list on a book without db/RUN-ME-133 is exactly the list it was. */
const balOf_ = r => (r && r.balance != null && r.balance !== '' ? { bal: num(r.balance) } : {});
function eatStamp(ms) {                          // 'yyyy-mm-dd HH:MM' on the EAT clock
  const d = new Date(ms + TZ_OFFSET_MS);
  return d.toISOString().slice(0, 10) + ' ' + d.toISOString().slice(11, 16);
}
function eatDate(ms) { return new Date(ms + TZ_OFFSET_MS).toISOString().slice(0, 10); }
function eatTime(ms) { return new Date(ms + TZ_OFFSET_MS).toISOString().slice(11, 16); }

async function settingGet(db, key) {
  const { data } = await db.from('settings').select('value').eq('key', key).maybeSingle();
  return data ? data.value : null;
}

/** SEVERAL SETTINGS, ONE ROUND TRIP. Boot asked for five of them one after another -- five
    separate journeys to the database, each returning a single row, each one holding a
    connection while three hundred handsets opened the app on the same Monday morning. They
    are all in the same table and none of them depends on the answer to another, so they are
    one `in` query. Same values, a fifth of the traffic, and four fewer things to wait for on
    a mobile connection. */
async function settingsMany(db, keys) {
  const rows = await fetchAll(() => db.from('settings').select('key, value').in('key', keys));
  const by = {};
  for (const r of rows) by[String(r.key)] = r.value;
  return k => (by[k] == null ? null : by[k]);
}

/* ---------- users ---------- */
/** Every request resolves the device to an account here, so this is the one place that has
    to honour deactivation. Checking `active` only at registration would mean a revoked
    officer kept working until they happened to sign out -- which they never do. */
export async function userByDevice(db, dev) {
  dev = String(dev == null ? '' : dev).trim();
  if (!dev) return null;
  const { data, error } = await db.from('call_users').select('*').eq('device_id', dev).limit(1);
  // The error was being dropped on the floor, so ANY database failure here surfaced to the
  // officer as "device not registered" -- sending them to re-register, which cannot fix it.
  if (error) throw new Error(error.message);
  const cu = (data && data[0]) || null;
  if (!cu) return null;
  if (cu.active === false) { const e = new Error('ACCOUNT_OFF'); e.accountOff = true; throw e; }
  return cu;
}
/** Callers that answer with ok:false rather than throwing need the two cases apart: a device
    nobody has registered is a sign-in prompt, a switched-off account is not. */
async function userByDeviceSoft(db, dev) {
  try { return await userByDevice(db, dev); }
  catch (e) { if (e && e.accountOff) return null; throw e; }
}
/** A LOST PHONE'S HANDSET (lost-phone.js) IS ANSWERED THE OUTAGE WORDS BY EVERYTHING THAT IS NOT NARROWED TO ITS SCOPE. The lists, the search, the
    report, the summary and the bell are narrowed to a team no team is called and find nothing; a customer's history, a follow-up, a pinned place,
    the checklist and the way across to the portal are asked for BY REF or BY NAME and would not be, so they stop here. On the row the request
    already read: no read is added for anybody. */
function lostStop_(cu) { if (cu && isLostRole(cu.role)) throw lostWall(); }
/** A LOST PHONE'S SYNC THAT CARRIES NO CALL IS STILL THE PHONE SAYING IT IS SWITCHED ON, so its time is stamped: that is the "last heard" Officer
    locations shows for a handset. One small write, for a lost handset's own empty sync only; an ordinary handset's empty sync writes nothing,
    as before. Never in the way of the answer. */
async function lostHeard_(db, cu, nowMs) {
  if (!cu || !isLostRole(cu.role)) return;
  try { await db.from('call_users').update({ last_sync: new Date(nowMs).toISOString() }).eq('user_id', cu.user_id); } catch (e) { /* the stamp is a courtesy */ }
}
/** A call_users row -> the same {name, role, teams} shape authCode returns, so teamAllowed
    works identically whether the caller came from the portal or the calls app. */
export function pseudoUser(cu) {
  /* A LOST PHONE'S HANDSET (lost-phone.js): it stays registered, so its position and its call log go on arriving, and it is scoped to ONE team that
     no team is called -- every list, search, report and summary it asks for is narrowed to that and finds nothing. Decided on the row the request
     already read. scopedUser ends here whatever teams it was about to hand over; leaderTeamsLive_ and the admin test stop before they read the codes. */
  if (isLostRole(cu.role)) return { name: cu.name, role: cu.role, teams: [LOST_TEAM], leader: !!cu.is_leader };
  const lt = cu.leader_teams;
  /* A HOME TEAM OF NULL MEANS EVERY TEAM, NOT A TEAM CALLED "".
     An ALL-teams admin registers with team = NULL on purpose (call_users.team is a foreign key,
     so the literal 'ALL' used to break registration outright). Wrapping that null in an array
     scoped them to a team name that does not exist, so every figure came back zero -- which is
     how the performance strip showed dashes for the one person most likely to be looking at it.
     The lists escaped it because they take their own path; the strip did not. */
  /* AS STORED, NOT IN CAPITALS. call_users.team is a foreign key into the registry, so it IS
     the registry's spelling; uppercasing it here turned Tunduru into TUNDURU, a team with no
     rows, and every handset on the one mixed-case team opened onto an empty list. Comparisons
     go through teamAllowed (trim + uppercase); the database is asked for the spelling. */
  const T = t => String(t == null ? '' : t).trim();
  const teams = !cu.is_leader ? (T(cu.team) ? [T(cu.team)] : null)
    : (!lt || !lt.length || lt.some(t => K(t) === 'ALL')) ? null
    : lt.map(T).filter(Boolean);
  // `leader` rides along so scopeFor can tell a code's scope from a team-code officer's.
  return { name: cu.name, role: cu.role, teams, leader: !!cu.is_leader };
}
/** pseudoUser, with the scope resolved against the registry -- "its the only case sensitive
    team Tunduru so we treat all team names sensitive to letter cases and spaces". A leader's
    leader_teams came off an access code a person typed, so TUNDURU on the code must reach the
    database as the Tunduru it is filed under. Off the role-column read the lists already make
    (one a minute per instance, shared by every handset), so a list pays nothing for it; the
    strip, sync and the bell pay one small read a minute, written down in test/speed.test.mjs.
    A LEADER'S TEAMS ARE THE CODE'S, LIVE -- see leaderTeamsLive_ -- not the copy registration
    stored. */
export async function scopedUser(db, cu, nowMs) {
  if (!cu || !cu.is_leader) {
    const u = pseudoUser(cu);
    if (!u.teams) return u;
    const rows = await readTeamsAll(db, nowMs);
    return { ...u, teams: registrySpellings(u.teams, rows) };
  }
  const [lt, rows] = await Promise.all([leaderTeamsLive_(db, cu, nowMs), readTeamsAll(db, nowMs)]);
  const u = pseudoUser({ ...cu, leader_teams: lt });
  if (!u.teams) return u;
  return { ...u, teams: registrySpellings(u.teams, rows) };
}
/** The rotation names people by the teams table's role columns, so holding one of those
    columns anywhere is what counts -- not the role on their access code. */
async function isRecycleLeader(db, name) {
  const n = K(name);
  if (!n) return false;
  const rows = await fetchAll(() => db.from('teams').select('gmo, manager, bike'));
  return rows.some(t => K(t.gmo) === n || K(t.manager) === n || K(t.bike) === n);
}
async function teamList(db) {
  const rows = await readTeamsAll(db);
  return rows.filter(r => r.team).map(r => r.team).sort();
}

/* ---------- boot / register ---------- */
/* THREE HUNDRED HANDSETS OPEN THIS AT THE SAME TIME ON A MONDAY MORNING, and it used to be
   TEN ROUND TRIPS TAKEN ONE AFTER THE OTHER: the teams list, the device, CALL_BRAND,
   CALL_LOGO_URL, the open/closed switch, today's calls, CALL_SYNC_SECONDS,
   CALL_LOGOUT_ENABLED, the teams table AGAIN for the rotation check, and the follow-up status
   list. Nine of those ten waits bought one small answer each.

   Nothing here depended on the answer to the thing before it, so nothing here should have been
   waiting for it:

     five settings   -> ONE `in` query (settingsMany)
     teams read x2   -> ONE read, shared with the rotation check
     what is left    -> issued together, not in single file

   The officer's app opens in one wait instead of ten, and a Monday-morning rush costs the
   database a third of the connections it used to. */
let callBuildStamp;
function callBuild_() {
  if (callBuildStamp !== undefined) return callBuildStamp;
  try {
    const src = fs.readFileSync(new URL('../../public/call.html', import.meta.url), 'utf8');
    const m = src.match(/var CALL_BUILD = '([^']{1,40})'/);
    callBuildStamp = m ? m[1] : null;
  } catch { callBuildStamp = null; }
  return callBuildStamp;
}
async function boot(db, [dev], nowMs, ctx) {
  // CALL_MIN_SECS rides the same one `in` query (23 Nov 2026): the officer's own day says how many numbers were reached, by the one rule.
  // LINK_KEY rides it too (30 Nov 2026): the roles that do not come in through the web link (link-gate.js). One more key, no more reads.
  // TARGET_CALLS_DAILY rode it from 12 to 13 Dec 2026 (handbook Part 213) and no longer does: an officer's stars are measured against the average
  // of the officers calling today, never against 300 a day (handbook Part 216). One key fewer in the same one query.
  // EVERYONE_KEY rides it too (29 Dec 2026, handbook Part 357): whether everybody signs in with a staff ID, so that the page keeps the ID beside the code for
  // the switch to the system. One more key, no more reads.
  const BOOT_KEYS = ['CALL_BRAND', 'CALL_LOGO_URL', 'CALL_SYNC_SECONDS', 'CALL_LOGOUT_ENABLED', FU_STATUS_KEY, 'DATA_VERSION', 'OFFLINE_PACK', 'CALL_LOCATION', 'CALL_MIN_SECS', LINK_KEY, EVERYONE_KEY];
  let cu = null, accountOff = false;
  const [teamRows, setting] = await Promise.all([
    fetchAll(() => db.from('teams').select('team, gmo, manager, bike')),
    settingsMany(db, BOOT_KEYS),
    (async () => {
      try { cu = await userByDevice(db, dev); }
      catch (e) { if (e && e.accountOff) accountOff = true; else throw e; }
    })(),
  ]);
  const teams = teamRows.filter(r => r.team).map(r => r.team).sort();
  const brand = setting('CALL_BRAND') || APP.BRAND;
  const logo = setting('CALL_LOGO_URL') || '';
  // An unauthenticated device gets branding only. The team list used to be handed out here,
  // which is half of what made self-registration work: pick a team off the list, get its book.
  /* Whether to show the way across to the system at all. Calls itself is NEVER gated -- an
     officer's day does not depend on the portal being open -- but the switch button, and the
     sign-in it leads to, disappear while the system is closed. Sent on both branches so the
     sign-in screen and the app agree. */
  const systemOpen = await isSystemOpen(db, nowMs);
  if (!cu) return { ok: false, error: accountOff ? 'ACCOUNT_OFF' : 'DEVICE_NOT_REGISTERED',
    teams: [], brand, motto: APP.MOTTO, logo, systemOpen };
  const today = todayKey(nowMs);
  /* THE PHONE'S OWN DAY, under the same rule as every board (callRollupRows): numbers rung,
     not dials; portfolio talk time. Two columns more on a read the boot already makes -- the
     number, so a redial can be told from a call, and the outcome, so the day says how many
     were reached. NO new read: one officer's day is a handful of rows. */
  const minSecs = callMinSecsOf(setting('CALL_MIN_SECS'));
  /* THE OFFICERS' YARDSTICK (handbook Part 216): "Wastani wa simu za maafisa performance should be against reached 5sec+ average of available ones
     of all portifolio not 300." -- the owner, 13 Dec 2026. Asked for only by an OFFICER's start-up (a leader's stars are the week's, a lost phone
     has none), started HERE so that it runs beside the phone's own day below, and it is the same number for every handset: read once for the
     whole process and kept five minutes (stars.js officersReachAsk: a process that holds nothing waits 300 ms at most, and a failure or a
     function that is not installed is simply no stars). Never per handset, never on a list, the sync or the bell. */
  const reachAsked = (!cu.is_leader && !isLostRole(cu.role)) ? officersReachAsk(db, nowMs, today, minSecs) : null;
  /* THE HR-DATA-COMPLETION PROMPT, AT OPEN (handbook Part 224): "As we prompt users to allow permissions at open ... always prompt them a form
     filling dialog for only the missing data column values" -- the owner, 14 Dec 2026. A field officer alone, found by the staff ID their own
     registration carries (Part 215's staff-ID sign-in; a leader signs in by access code and has none here, and a lost phone is told nothing, like
     every other prompt it meets). Started HERE so it runs beside the phone's own day below and the officers' yardstick above, awaited once near
     the return: ONE small read by primary key, never on a list, the sync or the bell -- boot only, the same cadence as the permissions prompt it
     is shown beside. The same card says whether this officer drives a team's car (db/RUN-ME-132; handbook Part 279): the header's car button, no read added. */
  const staffRowAsked = (!cu.is_leader && !isLostRole(cu.role) && cu.staff_id)
    ? runQuery(() => db.from('staff_registry').select('*').eq('id', String(cu.staff_id).trim()).limit(1)) : null;
  const logs = await fetchAll(() => db.from('call_logs').select('phone, duration, portfolio, outcome').eq('user_id', cu.user_id).eq('call_date', today));
  const syncSec = parseInt(setting('CALL_SYNC_SECONDS'), 10);
  const logoutSetting = K(setting('CALL_LOGOUT_ENABLED'));
  const roll = callRollupRows(logs, () => cu.user_id, minSecs);
  // The rotation check, off the teams read above rather than a second one of the same table.
  const me = K(cu.name);
  const expdfOwner = !!me && teamRows.some(t => K(t.gmo) === me || K(t.manager) === me || K(t.bike) === me);
  /* THE BIKE OFFICER'S FOUR LISTS.

       "Our bike users are the most illiterate sorry to say that, for that only specific role - they should find only 4
        default lists in call app view. 1 - the bike expected defaulters list of today (gmo and manager excluded)
        2 - the second is from defaulters to expired but let them find their customers at visit"

     So a bike officer's phone opens on Exp.Def -- their own list of today, the GMO's and the manager's customers left out --
     and carries Def, Exp and Chr beside it: the whole defaulter book of their teams, to find whoever they meet on a visit.
     Leo and Kesho are not their work and are not shown.

     WHO IS ONE: named in a team's Bike column and in no GMO or Manager column (the rotation's own rule for who holds what),
     or registered under a role that says BIKE. Somebody who is also a GMO or a manager somewhere keeps the full app: they
     work more than the bike list.

     NO NEW READ: it comes off the teams read this boot already makes. And it is a simpler VIEW, not a narrower permission --
     list() answers exactly as before, so nothing here can leave a handset with less than it is entitled to. */
  const bikeView = isBikeView(cu.name, cu.role, teamRows);
  // Asked the portal's way -- see callSystemAdmin_. Free for an ordinary officer. The leader's
  // live scope comes off the same read, in the same breath (leaderTeamsLive_), and so does whether they may look at the cars (fleetWatcher_).
  const [systemAdmin, lt, carParts] = await Promise.all([callSystemAdmin_(db, cu, nowMs), leaderTeamsLive_(db, cu, nowMs), fleetWatcher_(db, cu, nowMs)]);
  const lost = isLostRole(cu.role);
  // ONE more small, budgeted read (performance_records), leaders only, off the live team scope
  // just resolved above: the same figure the portal sidebar shows that leader (handbook Part 213),
  // kept beside the sales/collection/recovery it was averaged from (Part 216, addendum 2: "show
  // the progress in all aspects to that average in that card") -- ONE read either way.
  const leaderDetail = (!lost && cu.is_leader) ? await leaderStarsDetail(db, (!lt || !lt.length) ? null : lt, nowMs) : null;
  /* WHAT THE HEADER'S STARS SAY, and by what (handbook Parts 213, 216 and its addendum 2). A leader: last full week's average of sales,
     collection and recovery against target for their own teams (basis 'week'), with the three figures that made it up for the tapped card.
     An officer: the customers they talked to today against the average of the officers who are calling today, over every team (basis 'avg':
     officerStarsOf, from the SAME roll `today` is built from and the yardstick asked for above). A lost phone: nothing. The numbers behind the
     stars go with them, so that the page can SAY what it drew when the stars are tapped. */
  const starsOut = lost ? { stars: null, starsPct: null, starsBasis: null }
    : cu.is_leader ? { stars: starsFromPctOfTarget(leaderDetail.pct), starsPct: leaderDetail.pct == null ? null : Math.round(leaderDetail.pct * 10) / 10, starsBasis: 'week',
        starsSales: leaderDetail.sales == null ? null : Math.round(leaderDetail.sales * 10) / 10,
        starsCollection: leaderDetail.collection == null ? null : Math.round(leaderDetail.collection * 10) / 10,
        starsRecovery: leaderDetail.recovery == null ? null : Math.round(leaderDetail.recovery * 10) / 10 }
      : { ...officerStarsOf(callPortfolioFigures(roll).pfCalls, reachAsked ? await reachAsked : null), starsBasis: 'avg' };
  /* A failed or missing read is simply no prompt -- never a nag built from a guess, and never
     anything that could hold up the rest of boot (the same "falls back, never fails" promise
     api_callCustPin already keeps). */
  let missingStaff = [], driverOf = '';
  if (staffRowAsked) {
    try {
      const res = await staffRowAsked;
      if (!res.error) {
        const card = (res.data && res.data[0]) || null;
        missingStaff = missingStaffFields(card);
        driverOf = driverTeamOf(card);
      }
    } catch (e) { /* the permissions prompt still shows; this one simply does not */ }
  }
  /* THE LINK RULE, AT HOPE CALLS' OWN LOGIN (link-gate.js, handbook Part 182).

       "I want to choose roles that cant access the sytem nor app through link - so detect that at login"      -- the owner, 30 Nov 2026

     Opening HOPE Calls IS its login: this is the request every launch makes. A role the admin picked in Settings does not work HOPE Calls in a
     browser (a browser cannot read the phone's call log, so an officer there is an officer whose calls are not recorded): told here, in words,
     to use the installed app. THE INSTALLED APP IS NEVER TURNED AWAY: its page says so, and a page from before this rule is known by the handset
     id only the app's bridge makes and by the web view's own mark (clientOf). An admin is never turned away either.

     WHAT IT COSTS: nothing is read. The picked roles ride the ONE settings query above; with none picked (the default) this is one test of an
     empty list. A leader's role is read off the minute's memo of codes this boot has already asked (callSystemAdmin_, leaderTeamsLive_), and only
     for a browser, only when a role is picked. A team-code officer is the FIELD OFFICER role, as at the portal's door (auth.js teamCodeUser).

     A LOST PHONE'S HANDSET (lost-phone.js) IS NEVER TURNED AWAY BY THIS (linkHandsetPicked_ says why): it is told nothing, wherever it asks
     from, and stays registered. */
  const linkPicked = parseLinkRoles(setting(LINK_KEY));
  if (linkPicked.length && callFromWeb_(ctx, dev) && await linkHandsetPicked_(db, cu, linkPicked, nowMs, systemAdmin)) {
    return { ok: false, error: 'APP_ONLY', message: APP_ONLY_WORDS, teams: [], brand, motto: APP.MOTTO, logo, systemOpen };
  }
  return {
    ok: true,
    systemOpen,
    // Everybody signs in with their own staff ID (handbook Part 357): the page keeps the ID typed at sign-in beside the code, for the switch to the system.
    ...(readsAsEveryone(setting(EVERYONE_KEY)) ? { askStaffId: true } : {}),
    /* THE PERSON WHO CLOSED THE SYSTEM STILL NEEDS THE DOOR TO IT.

         "Brother, I am role admin and i too dont see the switch button in the call app!"

       Quite right, and it is a trap of my making: closing the system takes the way across to
       the portal off EVERY handset, and the admin who closed it is holding a handset too. So
       the one person who can reopen it had no button to go and do so.

       The portal itself has always let an admin through a closed door -- that is what gatedUser
       does -- so the phone was hiding a door that would have opened. This tells it not to.

       IT REVEALS A BUTTON, NOT AN AUTHORITY. Pressing it navigates to the portal, which asks
       for an access code and re-checks it on the server exactly as it does for anybody else.
       The same reasoning as the HOPE Loan switch below: being able to press it is not
       permission, the code is. So a handset that registered as an admin and has since been
       demoted gains nothing at all by seeing it. */
    systemAdmin,
    /* A lost phone (lost-phone.js) is shown its name without the mark and a plain role and team: the screen in a thief's hand says nothing. */
    userId: cu.user_id, name: lost ? lostShownName(cu.name) : cu.name, team: lost ? null : cu.team, role: lost ? LOST_SHOWN_ROLE : cu.role,
    leader: !!cu.is_leader,
    // Whether the teams table names this person as a GMO / MANAGER / BIKE officer anywhere --
    // that, not their login role, is what gives them a rotation list to work.
    // Everyone follows up in this mode, so everyone gets the tab. The flag now only says
    // whether this person ALSO has a list of their own to switch to.
    expdfLeader: true,
    expdfOwner,
    // A bike officer: the phone shows four lists and no more (see above).
    bikeView,
    leaderTeams: lost ? LOST_SHOWN_TEAM : (cu.is_leader ? (!lt || !lt.length ? 'ALL' : lt.join(',')) : ''),
    /* THE TEAM LIST, NARROWED TO WHAT THIS HANDSET MAY SEE.
       The unauthenticated branch above stopped publishing every team name years ago, and says
       why: "half of what made self-registration work: pick a team off the list, get its book."
       The REGISTERED branch went on sending the whole company's list to all two hundred
       handsets -- and nothing on the phone has ever read it (call.html draws the header from
       `team` and `leaderTeams`). So it was a standing disclosure of the enrolment surface,
       paid for on every boot, in exchange for nothing.
       A leader over named teams gets those; an all-teams leader legitimately gets all; an
       ordinary officer gets their own and no other. */
    teams: lost ? [] : (cu.is_leader && (!lt || !lt.length))
      ? teams
      : (cu.is_leader
          ? teams.filter(t => (lt || []).some(x => K(x) === K(t)))
          : teams.filter(t => K(t) === K(cu.team))),
    watermark: num(cu.last_ts),
    // From the same settings query as everything else above, not a sixth journey.
    ...fuStatusShape(parseFuStatuses(setting(FU_STATUS_KEY))),
    brand, motto: APP.MOTTO, logo,
    /* WHICH UPLOAD THIS ANSWER BELONGS TO.

       The handset keeps every list on the device for an hour, which is right on a bad
       connection and wrong the moment an upload corrects something: the phone goes on showing
       the list it already had, so a fix that landed at nine o'clock reaches nobody until ten.
       Uploading and then being told "still not there" is the same sentence whether the fix
       failed or the phone simply has not asked again -- and telling those two apart has cost
       days.

       DATA_VERSION is stamped by the upload the moment anything lands, and is already carried
       for the phone index. Handing it to the phone costs nothing -- it comes from the same
       settings query as the brand and the sync interval -- and lets the device throw its cache
       away the instant the book behind it changes, rather than an hour later. */
    dataVersion: handsetVersion_(setting('DATA_VERSION'),
      cu.is_leader ? lt : (String(cu.team == null ? '' : cu.team).trim() ? [cu.team] : null)),
    /* CRISIS PREPAREDNESS -- the admin's switch for the offline pack. "national challenges of
       oct 29th 2025 when internet was shut down". OFF by default; when the setting says YES
       the handset shows its own download switch, and when the admin turns it off again every
       handset drops the pack on its next successful boot. Same settings read as everything
       else here -- no extra journey. */
    offlinePack: ['YES', 'TRUE', '1', 'ON'].includes(K(setting('OFFLINE_PACK'))),
    /* WHERE THE OFFICER IS (api_callBeat). On unless the admin writes CALL_LOCATION = OFF in Settings --
       it rides the settings read this function already makes, so the switch costs nothing extra. */
    locReport: !['NO', 'OFF', '0', 'FALSE'].includes(K(setting('CALL_LOCATION'))),
    /* WHICH call.html THE SERVER HAS -- so a handset running an older page can reload itself.
       "some people can't do things due updates": the portal has reloaded itself past the cache
       since BUILD, and the call app never did; a WebView kept yesterday's page and its officer
       lacked yesterday's fix. Read off the file the same way /api/me reads app.html's BUILD --
       no build step for the two to drift across, no read of the database. */
    callBuild: callBuild_(),
    syncEverySec: (!syncSec || isNaN(syncSec)) ? 300 : Math.max(60, Math.min(3600, syncSec)),
    logoutEnabled: logoutSetting !== 'NO' && logoutSetting !== 'FALSE' && logoutSetting !== '0',
    today: callTotals(roll),
    /* THE 5-STAR WIDGET, centre of the HOPE Calls header (handbook Parts 213, 216 and its addendum 2): `stars` 1 to 5 or null, with what they were
       measured by (starsOut, above): starsPct and starsBasis for everybody; for an officer the three numbers behind the percentage (starsOwn: the
       customers talked to today; starsAvg: the average of the starsN officers calling today); for a leader starsSales/starsCollection/starsRecovery,
       each metric's own percentage of target for the week (null where that metric has no record), so the tapped card can say what made up the
       average. Null throughout means "not measured": drawn as nothing. */
    ...starsOut,
    /* THE HR-DATA-COMPLETION PROMPT (handbook Part 224, above): which of the 13 self-fillable staff_registry columns this officer's own row has
       nothing in -- empty for a leader, a lost phone, a staff ID the registry does not hold, or a staff row with everything already on file (the
       commonest answer, and the correct one for a reader the dialog must not nag). */
    missingStaffFields: missingStaff,
    ...(driverOf ? { driverOf } : {}),
    ...(carParts.length ? { carWatch: true, carParts } : {}),
  };
}

/** Identity is keyed by PHONE, not device: a phone upgrade or reinstall picks the SAME
    identity back up instead of forking a new one, and nobody spins up a second account to
    dodge their numbers. A portal access code grants leader status with that code's own team
    scope -- validated against access_codes, the one place codes live in v2 too. */
/* ---------- the link rule on the call door (link-gate.js, handbook Part 182) ---------- */
/** DOES THIS REQUEST OF THE CALL DOOR COME THROUGH THE WEB LINK? `ctx` is what api/call.js hands over (the page's own word and two headers, read off
    the request: no read); `dev` is the handset id the request carries (the id only the app's bridge makes speaks for a page from before the rule).
    A call with NO ctx at all is not a request from the door (a test, an internal caller): it is never asked. A string test, nothing awaited. */
const callFromWeb_ = (ctx, dev) => !!ctx && clientOf({ ...ctx, device: dev }) === 'web';

/** IS THIS REGISTERED HANDSET'S ROLE ONE OF THE PICKED ONES? ONE definition: HOPE Calls' boot asks it, and so does every later list and ping of a
    browser. A team-code officer is the FIELD OFFICER role, as at the portal's door (auth.js teamCodeUser). A leader is the role its access code
    carries NOW when exactly one code carries the name, else the role it registered with (the codes and roles are the minute's memo the boot already
    asks for a leader). Whoever can open Settings is never one of them (callSystemAdmin_: the portal's own reading). `systemAdmin` is handed in by a
    caller that has already worked it out. */
async function linkHandsetPicked_(db, cu, picked, nowMs, systemAdmin) {
  if (!cu || !picked || !picked.length) return false;
  /* A LOST PHONE'S HANDSET (lost-phone.js) IS NEVER ONE OF THEM, whatever kind of handset it was. Turned away, a browser's page forgets its handset
     id and stops asking, and a lost phone that stops asking is a lost phone nobody hears: it stays registered, sees nothing and goes on being
     heard, from wherever it asks. (The mark itself can never be a picked role: link-gate.js parseLinkRoles. This line is for the handset that was
     an OFFICER's, whose kind, FIELD OFFICER, is the likeliest role to be picked.) One string test on the row the request already read. */
  if (isLostRole(cu.role)) return false;
  if (!cu.is_leader) return rolePicked(picked, FIELD_OFFICER_ROLE);
  if (systemAdmin === undefined ? await callSystemAdmin_(db, cu, nowMs) : systemAdmin) return false;
  const src = await adminTabsSource_(db, nowMs);
  const mine = (src.codes || []).filter(c => K(c.name) === K(cu.name));
  return rolePicked(picked, mine.length === 1 ? mine[0].role : cu.role);
}

/** A BROWSER THAT WAS ALREADY IN IS PUT OUT TOO.

      "so even already logged in roles, if i add them at app only they'll get kicked out from web access"      -- the owner, 30 Nov 2026

    HOPE Calls' login is its boot, and a browser tab that is already open never boots again. So the two requests an open tab cannot avoid making, its
    lists and its ping (an empty sync, every few minutes), ask the same question, and a browser of a picked role is refused there with the words; the
    page then forgets what it remembers and lands on the sign-in screen (call.html appOnlyOut_).

    WHAT IT COSTS (CLAUDE.md section 1), and why it is allowed on these two: the caller tests callFromWeb_ FIRST, a string test of what the request
    itself says, so THE INSTALLED APP NEVER REACHES THIS FUNCTION: no read, nothing awaited, on any list or sync of any handset in the field. Only a
    browser's request comes here, and it reads the picked roles through the half-minute memo (one small read of one settings row every half minute
    for each server process, shared by every browser request). With nothing picked that is all; with a role picked a leader's browser also reads the
    minute's memo of codes and roles. test/link-gate.test.mjs and test/speed.test.mjs count both. */
async function linkGateHandset_(db, cu, dev, nowMs) {
  const picked = await linkRoles(db, nowMs);
  if (await linkHandsetPicked_(db, cu, picked, nowMs)) throw new AppOnlyError();
}

/** THE LINK RULE AT HOPE CALLS' SIGN-IN (link-gate.js, handbook Part 182): a role the admin picked in Settings does not sign a handset in through
    the web link. The installed app is known at once and pays NOTHING (no read); only a request that does not look like the app reads the picked
    roles (the half-minute memo), and only one that is about to be turned away asks whether the code's holder can open Settings (never stopped). */
async function linkGateAtSignIn_(db, role, codeRow, ctx, dev, nowMs) {
  if (!callFromWeb_(ctx, dev)) return;
  const picked = await linkRoles(db, nowMs);
  if (!rolePicked(picked, role)) return;
  if (codeRow && await linkExemptCode_(db, codeRow, nowMs)) return;
  throw new AppOnlyError();
}
/** "Never whoever can undo it", for a code met at the call door (the sign-in): the portal's own reading of an admin (callIsAdmin_: the ADMIN
    role, or a Settings tick on the code or on its role) or a view-only code (it holds Settings too: auth.js resolveTabs). Asked ONLY when a request
    is about to be turned away, so nobody else pays its read (the minute's memo of codes and roles). */
async function linkExemptCode_(db, row, nowMs) {
  if (!row) return false;
  if (isReadOnly({ role: row.role })) return true;
  const src = await adminTabsSource_(db, nowMs);
  return callIsAdmin_({ is_leader: true, role: row.role, name: row.name }, [row], src.roles);
}
/* AN UPSERT THAT DROPS A COLUMN THE DATABASE HAS NOT GOT YET AND GOES AGAIN -- the house rule
   (CLAUDE.md section 2, "every code path that depends on [a hand-run migration] must work
   without it -- fall back, never fail") applied to the ONE write every single sign-in makes.
   staff_id arrives on call_users by a migration run by hand; a handset must go on registering,
   exactly as before, on a book where it has not been run yet -- it simply does not get the
   column written until it has. Costs nothing once the column is there: the first and only try
   succeeds, so this is never a second round trip on the path three hundred handsets share. */
async function upsertSheddingCol_(db, table, row, col, onConflict) {
  const { error } = await db.from(table).upsert(row, { onConflict });
  if (!error) return null;
  const msg = String(error.message || error || '');
  if (row[col] === undefined || !(new RegExp("Could not find the '" + col + "' column", 'i').test(msg)
      || new RegExp('column\\s+\\S*\\b' + col + '\\b.*does not exist', 'i').test(msg))) {
    return error;
  }
  const r2 = { ...row }; delete r2[col];
  const { error: e2 } = await db.from(table).upsert(r2, { onConflict });
  return e2 || null;
}
/* WHO MUST SIGN IN WITH THEIR STAFF ID (handbook Part 291).
     "The managers - they should also use ID, so if field officer or managers inputs wrong id or nothing tell them to check their GMO" -- the owner, 22 Dec 2026
   The roles are a Settings row (CALL_ID_ROLES), the managers by default; a blank row is the default and a dash names nobody, as every list of roles in Settings reads.
   A role is matched by the level it reads as (ripoti-view.js levelOf: "Manager - Alfa" and "MENEJA" are MANAGER; MANAGEMENT and an Operations Manager are not).
   A field officer's sign-in always asked for the staff ID; what changes for them is only whom the words send them to. */
export const CALL_ID_KEY = 'CALL_ID_ROLES';
export const CALL_ID_DEFAULT = 'MANAGER, BRANCH MANAGER';
export function idRoleOf(role, rowText) {
  const text = String(rowText == null ? '' : rowText).trim() || CALL_ID_DEFAULT;
  const named = text.split(/[,;\n]+/).filter(w => /[A-Za-z]/.test(w)).map(levelOf);
  return !!String(role == null ? '' : role).trim() && named.includes(levelOf(role));
}
/* IS THERE A CARD WHOSE ID THEY COULD BE GIVEN? "as long as gmo see manager details at hr data" -- the owner, 22 Dec 2026: the block is for a manager
   HR's staff data holds. Exactly ONE card must carry every word of the access code's name (a fuller name on HR counts); none, or several that could be
   theirs, and a manager who types nothing signs in as before, because nobody could tell them which ID. It only decides whether to ASK: it links nothing
   and takes no name from anywhere. One read, made only where a sign-in with nothing typed and no stored card is about to be refused; a failed read asks nobody. */
async function cardUnderName_(db, name) {
  try {
    const words = K(name).split(/[^A-Z]+/).filter(w => w.length >= 3);
    if (!words.length) return false;
    let q = db.from('staff_registry').select('id');
    for (const w of words) q = q.ilike('name', '%' + w + '%');
    const { data, error } = await q.limit(2);
    return !error && (data || []).length === 1;
  } catch (e) {
    return false;
  }
}
/* IS THIS A CODE THAT SEVERAL PEOPLE SHARE (own-id.js, handbook Part 334)? "so then ill give cs agents thier IDs and prevent their sign in without ID" -- the owner,
   26 Dec 2026. The roles are a Settings row (OWN_ID_ROLES), nobody until the admin names one; a row that cannot be read names nobody. Whoever can open Settings is
   never asked, and that is read only for a role that is named (linkExemptCode_).
   READS ADDED TO /api/call, counted (CLAUDE.md section 1). Never on boot, sync, the bell or a list. At a LEADER's sign-in it is asked in two places only:
     (1) where the sign-in is about to fail the staff ID test anyway (idRulesAtFault_, below): the row rides the ONE settings query that place already makes, so
         nothing is added;
     (2) where a personal link is about to be WRITTEN, the first time a code and a staff ID meet: one small row through the half-minute memo, because a shared code
         must never be given one person's staff ID. A leader whose code already carries the ID they type (every sign-in after their first) reads nothing, as before.
   And at the switch to the system (portalCode), for a handset that carries a staff ID: the same memo, asked beside the read that request already makes. */
async function sharedCode_(db, row, nowMs) {
  if (!ownIdRole(await ownIdRoles(db, nowMs), row.role)) return false;
  return !(await linkExemptCode_(db, row, nowMs));
}
/* THE RULES ABOUT A LEADER'S STAFF ID, ASKED TOGETHER WHERE A SIGN-IN IS ABOUT TO FAIL ONE: must this role type it (idRoleOf, Part 291), is the code one that
   several people share (Part 334), and is everybody asked (Part 357: never whoever can open Settings, and never a lost phone's code)? ONE settings query for the
   rows (PMO Data's name for a refusal among them), the one this place has made since Part 291 with three more keys in it; what it read of them is handed to the
   rule's own memo (ownIdRulesKnown), so each is decided by its ONE definition and reads nothing more. A row that cannot be read refuses nobody: the call app never goes down
   over this (CLAUDE.md section 1). */
async function idRulesAtFault_(db, row, nowMs) {
  const out = { must: false, shared: false, everyone: false, pmo: '' };
  try {
    const cfg = await settingsMany(db, [CALL_ID_KEY, OWN_ID_KEY, EVERYONE_KEY, CONTACT_KEYS.pmoData]);
    out.must = idRoleOf(row.role, cfg(CALL_ID_KEY));
    const rules = ownIdRulesKnown(db, cfg(OWN_ID_KEY), cfg(EVERYONE_KEY), cfg(CONTACT_KEYS.pmoData), nowMs);
    out.pmo = rules.pmo;
    out.shared = await sharedCode_(db, row, nowMs);
    if (rules.everyone && !isLostRole(row.role)) out.everyone = !(await linkExemptCode_(db, row, nowMs));
  } catch (e) { /* nobody is refused by a table that would not answer */ }
  return out;
}
/* The shared-code rule's words for what Part 291's test found wrong with the typed staff ID: the same three faults, sending the person to their GMO or PMO Data (own-id.js). */
const ownIdWordsFor_ = fault => OWN_ID_WORDS[fault === CALL_ID_UNKNOWN ? 'unknown' : fault === CALL_ID_INACTIVE ? 'inactive' : 'blank'];
async function register(db, [dev, name, team, accessCode, phone, passcode, staffId], nowMs, ctx) {
  dev = String(dev == null ? '' : dev).trim();
  if (!dev) throw new Error('Missing device id.');
  name = String(name == null ? '' : name).trim();
  const phoneD = pnorm(phone);
  if (!phoneD) throw new Error('Enter your phone number.');
  team = String(team == null ? '' : team).trim();
  const code = String(accessCode == null ? '' : accessCode).trim();
  let role = 'OFFICER', leader = false, leaderTeams = null, staffIdResolved = null, ownIdKept = null;
  let cardAsk = null;                           // the HR card this sign-in proves, and the code it must follow (card-follows-code.js): asked last, below
  const teams = await teamList(db);
  if (code) {
    const { data: u } = await db.from('access_codes').select('*').eq('code', code).maybeSingle();
    if (!u) throw new Error('Invalid access code.');
    /* A VIEW-ONLY CODE DOES NOT REGISTER A HANDSET. A phone session exists to write --
       follow-ups, promises, call logs -- and the read-only supervisor's surface is the
       portal, where the same books are visible and every write is refused at the door.
       Refused here with directions rather than half-working there. */
    if (['AUDITOR', 'READONLY', 'READ ONLY', 'READ-ONLY'].includes(K(u.role || ''))) {
      throw new Error('Msimbo huu ni wa kuangalia tu — tumia mfumo (portal) badala ya app ya simu. '
        + '/ This is a view-only code: use the system portal, where every screen is open and nothing can be changed.');
    }
    await linkGateAtSignIn_(db, u.role, u, ctx, dev, nowMs);      // a role picked in Settings signs in through the installed app only
    leader = true;
    role = u.role || 'LEADER';
      // null = ALL, same convention as auth.js; otherwise the registry's own spelling of each
    // team, so TUNDURU typed on the code reaches the handset as the Tunduru the book is under.
    leaderTeams = (u.teams && u.teams.length) ? registrySpellings(u.teams, teams) : null;
    // call_users.team is a FOREIGN KEY into teams -- it is the leader's display-only "home"
    // team, never their scope (that's leader_teams). An ALL-teams code has no home team, and
    // writing the literal 'ALL' there violated the constraint and blocked admin registration
    // outright. Resolve it to a real team when the code names one, else leave it NULL.
    const home = team || (leaderTeams && leaderTeams[0]) || '';
    team = teams.find(t => K(t) === K(home)) || null;
    name = u.name || name;
    /* "Leaders (GMOs and managers) signing in by Staff ID, their names taken from HR" -- the
       owner's own next-in-order report, 15 Dec 2026, read against the 13 Dec standing order
       (ledger A087): "the match between a code and an HR record is never guessed ... leaders
       sign in by staff ID later, once the field officers' sign-ins are confirmed." A bulk,
       fuzzy match of every access code's name against staff_registry is exactly the guess that
       order rules out; what it does not rule out -- and what the officer branch below already
       trusts for a field officer -- is a SIGNED-IN person typing their OWN staff ID. That act
       is self-asserting, never a guess across the whole registry, and db/RUN-ME-114 is the
       column it lands on (access_codes.staff_id). Optional and never blocks a sign-in: a
       blank, unknown or Inactive id simply leaves this code exactly as before, and a stored
       link from an earlier sign-in goes on winning even when nothing fresh is typed this time.

       THE NAME ON A LEADER'S REGISTRATION STAYS THE ACCESS CODE'S (handbook Part 242, 20 Dec 2026).
       From 15 to 20 Dec a linked leader's registration took HR's spelling of the name here, and
       that name is the KEY the phone finds a leader by: the access code that gives the handset
       its teams, live (leaderTeamsLive_), the admin test, the way across to the portal
       (portalCode), a lost phone's handsets, and the leader's own Exp.Def list and Ripoti teams,
       which are found by the name Teams & Staff carries, and Teams & Staff follows the access
       codes (Part 121). A GMO whose code says two names and whose HR record says three was
       therefore nobody's leader on his own phone from his next sign-in on: his own list fell
       back to the whole team's, his teams to the copy made at sign-in, the way across to
       "no code". The staff ID is what the sign-in proves and it is still written, on the code
       and on the registration; the NAME the phone is found by is the code's, as namesOfRow
       below has always said ("a leader, whose name is the access code's"). HR's spelling is
       shown in the portal beside the sign-in (api/me.js, display only); it reaches the phone
       when the access code's own name is the HR one. */
    const typedStaffIdKey = K(staffId).replace(/\s+/g, '');
    const effectiveStaffId = typedStaffIdKey || u.staff_id || null;
    // what is wrong with what was TYPED, for a role that must type it: nothing typed is wrong even where an earlier sign-in left a link on the code (Part 291)
    let typedFault = typedStaffIdKey ? null : CALL_ID_BLANK;
    let linkedCard = false;                       // nothing typed, and the code already carries a card HR holds
    if (effectiveStaffId) {
      // role and zone ride the row this door has always read (no read added): the card follows the code, below (handbook Part 342)
      const { data: leaderStaffRow, error: staffErr } = await db.from('staff_registry').select('id, name, status, role, zone').eq('id', effectiveStaffId).maybeSingle();
      if (typedStaffIdKey && !staffErr && !(leaderStaffRow && K(leaderStaffRow.status) !== 'INACTIVE')) typedFault = leaderStaffRow ? CALL_ID_INACTIVE : CALL_ID_UNKNOWN;
      linkedCard = !typedStaffIdKey && !!leaderStaffRow;
      if (leaderStaffRow && K(leaderStaffRow.status) !== 'INACTIVE') {
        staffIdResolved = leaderStaffRow.id;
        /* A CODE THAT SEVERAL PEOPLE SHARE (own-id.js, handbook Part 334) IS NEVER GIVEN ONE PERSON'S STAFF ID. Asked HERE, where a link is about to be written and
           nowhere earlier (sharedCode_ counts the read): for such a code the staff ID the person typed, which HR holds and has not switched off, is kept on THIS
           HANDSET's row (staffIdResolved, above) and on nothing else: no claim, no test of the name (a shared code's name is nobody's), no access_codes.staff_id; and
           the answer says which ID it was (`ownId`), so the page can open the system with it. Every other leader's sign-in reads on exactly as before. */
        if (typedStaffIdKey && u.staff_id !== leaderStaffRow.id && await sharedCode_(db, u, nowMs)) ownIdKept = leaderStaffRow.id;
        else if (typedStaffIdKey && u.staff_id !== leaderStaffRow.id) {
          /* A STAFF ID BELONGS TO ONE PERSON (handbook Part 244, 20 Dec 2026). On the owner's RUN-ME-120 answer two staff IDs each sat on two
             sign-ins of DIFFERENT names: a second manager had typed the first one's staff ID here and nothing looked. ONE small read of the
             access codes by the staff ID, made only where the write below is about to happen (a sign-in that types nothing, or the staff ID
             the code already carries, never gets here). `null` (the read could not be answered) goes on as before the guard.
             A CORRECT CODE WITH A STAFF ID HR HOLDS IS NEVER REFUSED HERE (handbook Part 341, 28 Dec 2026): "People are entering correct I'd and
             correct code and still can't login ... Since I already gave them the code to use" -- the owner. From 20 to 28 Dec this place refused an
             ID that a sign-in of another name carried, and from 23 Dec one whose HR name had nothing in common with the code's: a code handed on
             keeps the last holder's name, and a person who changed roles has their ID on the sign-in of the role they left, so real leaders were
             kept out of the call app. The ID now FOLLOWS THE PERSON: it is taken off a sign-in of another name (staffIdClaim's `take`, kept in the
             log) and written on the one they sign in with today; User management shows a link under a strange name in red.
             A sign-in that could not be cleared keeps the ID and this one is not given it THIS time (never two names for one ID): the person is
             signed in all the same, and their handset carries the ID they typed. */
          const claim = await staffIdClaim(db, leaderStaffRow, { code, name: u.name, role: u.role });
          // The write is allowed to fail in total silence: a database that has not yet run
          // RUN-ME-114 has no such column, and that must never slow or block this sign-in --
          // the link is pure enrichment, same spirit as upsertSheddingCol_ above.
          if (!claim || !claim.take || await takeStaffId(db, leaderStaffRow.id, claim.take, u.name)) await db.from('access_codes').update({ staff_id: leaderStaffRow.id }).eq('code', code);
        }
        /* THE HR CARD FOLLOWS THE CODE (card-follows-code.js, handbook Part 342): "Some staff had different roles before so when they login with correct Code or code
           and staff ID, the role sitting in db should update. Since I already gave them the code to use" -- the owner, 28 Dec 2026. The card is the one this sign-in
           proves (the ID typed, or the one the code carries), HR holds it and has not switched it off. Only NOTED here: it is asked at the very end of the sign-in,
           when no rule of this door can refuse the person any more. A code several people share never rewrites the card of somebody who holds a sign-in of their own
           (`known`): it is known to be shared where ownIdKept was just set; otherwise that is asked (sharedCode_, the half-minute memo) only where a card is about
           to be written, so a sign-in that changes nothing still reads nothing for it. */
        cardAsk = { card: leaderStaffRow, code: { code, name: u.name, role: u.role, teams: leaderTeams }, door: 'leader', known: ownIdKept ? true : () => sharedCode_(db, u, nowMs) };
      }
    }
    // A role that must sign in with its staff ID is refused here, before anything of the handset is written; every other leader goes on as before.
    // A WRONG ID is always said to them; NOTHING typed only where there is a card to take an ID from (cardUnderName_).
    // A CODE THAT SEVERAL PEOPLE SHARE (Part 334) is refused here too, whatever is on HR under the code's name: no staff ID, one HR does not hold, or one HR has
    // switched off, in that rule's own words (ask your GMO or PMO Data). Both rules come off the one settings query this place always made (idRulesAtFault_).
    // EVERYBODY ASKED (Part 357): a leader who typed nothing, or an ID HR does not hold or has switched off, is refused whatever their role and whatever is on HR
    // under the code's name. Every refusal names PMO Data: the leader's from the same query (rule.pmo), the officer's below from the rules' own memo (namingPmoData).
    if (typedFault) {
      const rule = await idRulesAtFault_(db, u, nowMs);
      if (rule.shared) throw new Error(withPmoName(ownIdWordsFor_(typedFault), rule.pmo));
      if (rule.everyone || (rule.must && (typedStaffIdKey || linkedCard || await cardUnderName_(db, u.name)))) throw new Error(withPmoName(typedFault, rule.pmo));
    }
    // A switched-off account must not be able to walk back in through the leader door. This
    // check existed only on the officer path, so a disabled handset re-registered happily and
    // then boot refused it -- which reached the user as "Registration did not complete. Try
    // again.", a message that sent them round the same loop forever.
    const { data: off } = await db.from('call_users').select('active').eq('phone', phoneD).maybeSingle();
    if (off && off.active === false) throw new Error('Akaunti yako imezimwa. / Your account has been switched off. Ask your PMO officer.');
  } else {
    // An officer signs in with their TEAM'S CODE. Before this, anyone holding the APK could
    // type any name, pick any team off the public list, and be handed that team's whole
    // portfolio -- no code at all.
    //
    // The code decides which team they get; it is NOT a team picker, so the team list is
    // never published to a handset that has not signed in. Identity still comes from the
    // phone number, so a shared code does not mean a shared identity: call attribution,
    // watermarks and per-officer reports keep working per person.
    const pass = String(passcode == null ? '' : passcode).trim();
    if (!pass) throw new Error('Weka msimbo wa timu yako. / Enter your team code.');
    const codeKey = K(pass).replace(/[^0-9A-Z]/g, '');
    /* NOT THE MEMO. Rotating a team code is how an admin CUTS the handsets that had the old
       one, and a fifteen-second window in which the old code still registers is a fifteen-second
       window in which somebody who was just cut walks back in. Registration is rare -- a handset
       does it once -- so it pays for a live read, and the test that pins this is the one that
       caught the memo the moment it was applied here. */
    const teamRows = await fetchAll(() => db.from('teams').select('*'));
    const match = teamRows.find(t => K(t.team_code || '').replace(/[^0-9A-Z]/g, '') === codeKey && codeKey);
    if (!match) throw new Error('Msimbo wa timu si sahihi. / That team code is not correct. Ask your PMO officer.');
    /* "one will have to put a phone number and ID so that they can logging... only active ones
       could login" -- the owner. The team code alone, once leaked, handed a whole team's
       portfolio to anyone who typed any name; now it only decides WHICH team, and the person
       behind it is proved against HR's own registry -- the staff ID, found there and Active.
       Name is never typed here: it is read off the registry row, the same way a leader's name
       is read off their access code a few lines above.

       THE PHONE IS NOT PART OF THE PROOF (handbook Part 210, addendum 1). "Stop telling people
       namba ya simu haiendani na ID Yako. I never said we use the db phone number to
       authenticate login bro." -- the owner, 13 Dec 2026. From 12 to 13 Dec this refused an
       officer whose typed number was not one HR's registry holds for the staff ID: the numbers
       in the registry are often old or wrong (the owner's own reason for the weekly sign-out is
       that people "autoupdate the numbers they fill next"), so real officers were turned away
       at the door of the call app. The number an officer types is THEIR number today: it is
       what the handset is registered under and what a supervisor rings from Ripoti, and it is
       never compared with the registry's. The registry's own phone is not written from here. */
    const staffIdKey = K(staffId).replace(/\s+/g, '');
    if (!staffIdKey) throw new Error(await namingPmoData(db, CALL_ID_BLANK));
    const { data: staffRow } = await db.from('staff_registry').select('*').eq('id', staffIdKey).maybeSingle();
    if (!staffRow) throw new Error(await namingPmoData(db, CALL_ID_UNKNOWN));
    if (K(staffRow.status) === 'INACTIVE') throw new Error(await namingPmoData(db, CALL_ID_INACTIVE));
    // A team code is the FIELD OFFICER role (auth.js teamCodeUser): picked in Settings, it signs in through the installed app only.
    await linkGateAtSignIn_(db, FIELD_OFFICER_ROLE, null, ctx, dev, nowMs);
    team = match.team;
    role = 'OFFICER';
    // "i no longer expect to see fake names at ripoti of staff who login by id" -- the owner.
    // staffRow.name UNCONDITIONALLY, never name || staffRow.name: a typed name used to win when
    // one was sent, on the reasoning that the production form (call.html) never sends one, so it
    // would not matter in real use -- but call_users.name persists across registrations (it is
    // upserted by phone), so any officer who ever registered before this flow existed, or through
    // a stale cached page that still typed one, was stuck showing that old name on Ripoti for
    // ever, however often they re-registered on a code path that sent an empty name. There is no
    // longer a name to prefer: every registration on this path writes the registry's current
    // spelling over whatever call_users already held, which also self-heals a name stuck from
    // before (the weekly forced re-registration reaches it within a week with no backfill).
    name = staffRow.name;
    staffIdResolved = staffRow.id;
    /* "A team mismatch - update to new team / no settlement issue since the code they put is
       of their current team" -- the owner. The code is what they were just handed to use TODAY,
       so it outranks a stale registry row; the row is corrected to match it rather than refusing
       a real officer over paperwork HR has not caught up with yet. Only the team changes here,
       never the role word in front of it -- that is never guessed, only kept.

       "This login only applies to field officer role" -- the owner (handbook Part 210). A team
       code is public, shared by every officer of that team, and this door asks for nothing but
       a staff ID HR's own registry already holds -- so without a gate HERE, a Manager, GMO or
       OPM who ever comes through it (by habit, by confusion, or because somebody else keys in
       their own ID) has THEIR row rewritten too: a bare "Manager" (no team at all, exactly the
       shape found 14 Dec on a staff record this registry already holds) becomes "Manager -
       <whichever team's code they used>", and "GMO - DAR CENTER" -- a ZONE, never a team --
       has its zone overwritten by a single team's name the moment they sign in anywhere. Neither
       is a stale team to correct; it is this code mistaking a role that was never
       "RoleWord - Team" shaped for one that is, and "fixing" something that was never wrong.
       14 Dec 2026, reported live: field officers whose role already reads "Field Officer - X"
       keep updating correctly; everybody else's name still resolves (that happens above,
       unconditionally), but their OWN registry row was at risk of this same rewrite the moment
       they ever used a team-code door. The cure is the one line below: only a role whose own
       first word reads Field Officer is ever corrected here. */
    const roleParts = String(staffRow.role || '').split(' - ');
    const roleWord = roleParts[0] ? roleParts[0].trim() : 'Field Officer';
    const curTeam = roleParts.length > 1 ? roleParts.slice(1).join(' - ').trim() : '';
    if (K(roleWord) === 'FIELD OFFICER') {
      /* The team's OWN zone cell is often empty -- "a team's zone is its GMO's" (teamsZoned,
         zone.js) is the rule everywhere else in this system reads a team's zone by, and most
         teams lean on it rather than carry their own cell (found 14 Dec, the same day as the
         guard above: every team a staff batch needed to resolve that day had an empty own
         cell). Reading match.zone bare, as this line did before, skipped that rule entirely --
         so a brand-new officer added with no zone at all, placed on such a team, kept NO zone
         even after a successful team correction here, because staffRow.zone was the only
         fallback and it too was empty. teamsZoned is asked over every team (a GMO's other
         teams can sit outside the ones this one handset's team code reaches), and the zone it
         gives this team, if any, now wins over the team's own blank cell the same way it does
         on Teams & Staff and in every staff script this chat has written today.

         THE GUARD USED TO BE "only on a team mismatch" -- so an officer whose role already
         correctly read "Field Officer - KONGOWE" and signed in through KONGOWE's own code
         never reached this block at all, zone included: a team being right was no reason to
         leave a zone blank for ever. "the important one so that gmo gives them IDs is zone so
         any staff with missing zones for field officers?" -- the owner, 14 Dec, asked the very
         next message after this fold was built. teamsZoned costs nothing more to run here
         whether the team matches or not (teamRows is the same array either branch reads), so
         the zone is healed on EVERY sign-in that can resolve one, team mismatch or not; only
         the WRITE is skipped when neither the team nor the zone actually needs changing, so an
         officer who is already correct in both does not churn updated_at on every login. */
      const teamMismatch = K(curTeam) !== K(match.team);
      const zoned = teamsZoned(teamRows).find(t => t && t.team === match.team);
      const resolvedZone = (zoned && zoned.zone) || match.zone || '';
      const zoneMissing = !staffRow.zone && !!resolvedZone;
      if (teamMismatch || zoneMissing) {
        const { error: fixErr } = await db.from('staff_registry').update({
          role: roleWord + ' - ' + match.team,
          zone: resolvedZone || staffRow.zone,
          updated_by: 'HOPE Calls', updated_at: new Date(nowMs).toISOString(),
        }).eq('id', staffRow.id);
        if (fixErr) throw new Error(fixErr.message);
      }
    }
    /* A CARD THAT NAMES ANOTHER ROLE FOLLOWS THE TEAM'S CODE TOO (card-follows-code.js, handbook Part 342): "Some staff had different roles before so when they
       login with correct Code or code and staff ID, the role sitting in db should update" -- the owner, 28 Dec 2026. A person who signs in here was given this
       team's code to use, so a card that still reads Manager, PMO or anything that is not a field officer's becomes "Field Officer - <team>" with the team's zone.
       THE GUARD OF 14 DEC ABOVE IS KEPT FOR THE PEOPLE IT WAS WRITTEN FOR: a team's code is known to the whole team, so it never rewrites the card of a person
       whose staff ID a sign-in of their OWN carries (`known`: one small read of the access codes, made only here, where a card is about to be written). A leader
       who comes through this door by habit keeps their card; a person who really is an officer now is updated once their old code no longer carries their ID.
       A card the request screens already read as a field officer's (LOAN OFFICER, FO: roleSame) is left exactly as before. Only NOTED here, asked last, below. */
    else if (!roleSame(staffRow.role, FIELD_OFFICER_ROLE)) {
      cardAsk = { card: staffRow, code: { name: staffRow.name, role: 'Field Officer', teams: [match.team] }, door: 'officer', known: true, teamRows };
    }

    // An officer an admin switched off cannot walk back in on the team code -- that is what
    // "cut this ONE person without changing everyone's code" has to mean.
    const { data: acct } = await db.from('call_users').select('active').eq('phone', phoneD).maybeSingle();
    if (acct && acct.active === false) throw new Error('Akaunti yako imezimwa. / Your account has been switched off. Ask your PMO officer.');
  }
  if (!name) throw new Error('Could not find a name on file for that access code.');
  const uid = 'U' + h36(phoneD);
  const now = new Date(nowMs).toISOString();
  const { data: existing } = await db.from('call_users').select('user_id, registered_at, last_sync, last_ts').eq('phone', phoneD).maybeSingle();
  const vals = {
    user_id: uid, name, team, role, is_leader: leader, leader_teams: leaderTeams,
    device_id: dev, phone: phoneD, staff_id: staffIdResolved,
    registered_at: (existing && existing.registered_at) || now,
    last_sync: (existing && existing.last_sync) || null,
    last_ts: (existing && existing.last_ts) || null,
  };
  // Never write passcode_hash / passcode_salt / active from here: registering must not be a
  // way to clear your own passcode or re-enable an account an admin switched off.
  
  // Same phone re-registering updates in place, never a second row (phone is UNIQUE, and
  // user_id is derived from it, so upserting by user_id covers both cases).
  const error = await upsertSheddingCol_(db, 'call_users', vals, 'staff_id', 'user_id');
  if (error) throw new Error(error.message);
  // A device is signed in as ONE identity: release any other row still claiming this device,
  // otherwise boot would keep resolving to whoever used the device first.
  const { error: e2 } = await db.from('call_users').update({ device_id: null }).eq('device_id', dev).neq('user_id', uid);
  if (e2) throw new Error(e2.message);
  /* THE HR CARD FOLLOWS THE CODE THE PERSON SIGNED IN WITH (card-follows-code.js, handbook Part 342), asked HERE: the handset is registered and nothing can refuse
     this sign-in any more. READS ADDED TO /api/call, counted (CLAUDE.md section 1): NONE for a sign-in that changes nothing (the card rode the row the door read,
     the teams are the kept copy the top of this function already asked for, the rule is arithmetic). Where a card IS about to be written (a person whose role or
     place changed, once): one UPDATE by the primary key and a fire-and-forget line on the audit record; at a leader's sign-in first the settings row that says
     whether the code is a shared one (sharedCode_, the half-minute memo); at the officers' door and for a shared code one small read of the access codes by the
     staff ID. It never throws and is never a reason to fail or hold a sign-in. Never on boot, sync, the bell or a list.
     The teams are asked for exactly as teamList asked a moment ago (readTeamsAll(db), the wall clock): the same kept rows, whichever clock a caller pinned. */
  if (cardAsk) {
    try { await cardFollowsCode(db, cardAsk.teamRows ? cardAsk : { ...cardAsk, teamRows: await readTeamsAll(db) }, nowMs); } catch (e) { /* the sign-in stands */ }
  }
  /* A handset signed in with a LOST PHONE'S CODE (lost-phone.js) is a lost handset from this moment: it stays registered, sees nothing and goes on
     being heard. Its answer names it as its boot will: without the mark, and with no team of the person's. */
  if (isLostRole(role)) return { ok: true, userId: uid, name: lostShownName(name), team: null, leader, leaderTeams: LOST_SHOWN_TEAM };
  const done = { ok: true, userId: uid, name, team, leader, leaderTeams: leaderTeams ? leaderTeams.join(',') : (leader ? 'ALL' : '') };
  // A shared code's person is told the staff ID they were signed in under, as HR holds it: the page keeps it with the code (call.html), so the way across to the portal
  // asks for neither again. Their own ID, and never a code.
  return ownIdKept ? { ...done, ownId: ownIdKept } : done;
}

/* ---------- lists ---------- */
/** "Amepigiwa leo" -- a REAL conversation with that number today, by anyone, in either
    direction. Android logs a call the moment it is placed, so a number that rang out, was
    rejected, or was answered and dropped in two seconds all arrive as call_log rows with a
    tiny duration. Ticking those off marked customers as done who had never been spoken to,
    and the officer moved on. Anything at or under CALL_MIN_SECS seconds is a dial attempt,
    not a call, and no longer counts. */
/* The minimum (CALL_MIN_SECS_DEFAULT) and its one reading (callMinSecsOf) are in reached.js. */
/* "AMEPIGIWA LEO" -- THE SECOND WHOLE-TABLE READ ON A HOT PATH, and the one that gets worse
   as the day goes on.

   Every list load read EVERY call log made anywhere in the company today. That is small at
   eight in the morning and it is not small at four in the afternoon: three hundred officers
   making fifty calls each is fifteen thousand rows, dragged again for every list every
   handset opens. The cost grows exactly as the day gets busier, which is the worst possible
   shape for it to have -- the system feels fine when it is tested and fails when it is used.

   IT IS AN ADVISORY TICK. It greys a row and prints "Amepigiwa leo" so two officers do not
   ring the same customer within the hour. It is deliberately COMPANY-WIDE and stays that way:
   scoping it to the signed-in officer would answer a different, less useful question.

   Half a minute of staleness cannot be noticed here, because THE PHONE ALREADY CACHES THE
   WHOLE LIST FOR AN HOUR -- the ticks on an officer's screen are routinely fifty minutes old
   already. So this is invisible to them and removes the read for everybody who asks in the
   same half-minute, which on three hundred handsets is most of them.

   WITH ONE EXCEPTION, WHICH IS THE ONE THAT WOULD HAVE BEEN NOTICED: your OWN call. An officer
   rings a customer, the handset syncs, and the tick has to be there when they look.

   THE OBVIOUS ANSWER TO THAT IS WRONG, and a 300-handset simulation is what showed it. Dropping
   the cache whenever a sync writes a call looks right and destroys the whole saving: with three
   hundred officers syncing, SOMETHING is always writing, so the cache is invalidated faster
   than it can ever be used. Measured that way, call_logs still cost 1.5 million rows -- exactly
   the number the cache was added to remove.

   So a sync MERGES its own numbers into the warm set instead of throwing it away. The officer's
   call is ticked the instant they look, the set stays warm for the other 299, and no read is
   spent on either. The duration threshold is remembered alongside the set so the merge applies
   the same rule the read did -- a dial attempt still must not tick. */
const CALLED_TTL_MS = 30000;
const calledCache = new WeakMap();              // db -> { at, day, min, value }

/** Fold calls just written into the warm set, if there is one. Never fetches: with nothing
    cached there is nothing to correct, and the next read builds it fresh anyway. */
function noteCalledToday(db, nowMs, records) {
  const hit = calledCache.get(db);
  if (!hit || hit.day !== todayKey(nowMs)) return;
  for (const r of records || []) {
    if (r.call_date !== hit.day) continue;
    if (num(r.duration) <= hit.min) continue;              // a dial attempt is not a call
    const d = pnorm(r.phone);
    if (d) hit.value[d] = 1;
  }
}
/* THE DAY'S CALLED NUMBERS, AS ONE SMALL ANSWER FROM THE DATABASE -- 20 Nov 2026.

     "postgress war please; and that shouldnt distract efficiency of system operations" -- the owner

   The owner's pg_stat_statements put this read at the top of the whole book: `select phone,
   duration from call_logs where call_date = today` ran 272,573 times, 320 ms each and 7,991 ms
   at worst, 87,148 seconds of database time -- a quarter of the twelve heaviest statements put
   together, and it sits under EVERY officer's list. It reads the whole company's calls of the
   day, in pages, every time a warm server instance's half-minute is up, and again at every cold
   start; on a big day the first list of a cold instance waited for all of it.

   What the list needs is ONE FACT PER NUMBER: was it rung today, for longer than a dial attempt.
   Collapsing the day's calls to their distinct numbers is the database's job, exactly as
   expected_phone_window does it for the two-week window below. db/RUN-ME-077 adds
   called_phones_today(p_day, p_min): one value ({"phones": [...]}) holding the distinct numbers
   of the day's calls longer than p_min, so there is no paging and no row cap, and the numbers
   come back AS STORED: pnorm still decides what a number is, here, in one place.

   Where the function is not installed yet -- or it fails -- the read is the one it always was,
   page by page, and the failure is remembered for five minutes so a broken function is not
   asked again on every list. Never a failed list.

   THE FALL-BACK WAS MAKING THE DATABASE'S BAD MOMENTS WORSE -- 20 Nov 2026, from the owner's second
   pg_stat_statements paste (handbook Part 120 addendum, Part 123). Three and a half hours after
   the function landed the old read had still run 389 times beside 386 runs of the function: when
   the function failed once, every refresh of the next five minutes was the heavy read, made at
   exactly the moment the database was busy or unreachable. A failure of THAT kind (isBusyFailure:
   a timeout, a cancelled statement, a full connection pool, a network error) does not make the
   last good set wrong, only older, so it now stands in for up to ten minutes (STALE_OK_MS) and
   the table is not read. The set it stands in with is the one this instance holds, which the
   instance's own syncs go on adding to (noteCalledToday). A fault is still answered by the old read
   as before: a function that is not installed, that is refused, or that answers a shape it does
   not make, and a failure that has lasted past the ten minutes, and an instance that has no set
   for today at all.

   NOTHING IS READ WHILE IT STANDS IN (handbook Part 126). The first form read the threshold
   (CALL_MIN_SECS, from `settings`) BEFORE it found out that the function was in its pause, so
   every list request of those five minutes still made one read -- 55 in 60 requests, measured by
   the second reader of #767 -- and "reads fewer" was only true of the heavy table. Now the held set
   is handed out before anything is read while the pause that follows a busy failure is running.
   The failure's kind travels back from the call that saw it ({ phones, soft }); it is no longer read
   from memory another list may have written meanwhile. */
const CALLED_FN = 'called_phones_today';
const CALLED_FN_PAUSE_MS = 5 * 60 * 1000;
const calledFnFailed = new WeakMap();           // db -> { at, soft }: when the function last failed or was found missing; soft = the database was briefly unreachable
/** One ask of the function. { phones } when it answered with a list; otherwise { phones: null, soft }: soft says whether the failure was the
    database being briefly busy or unreachable (isBusyFailure). It is decided HERE, from this very failure (or, when no call is made because the
    pause is running, from the failure that began the pause) and handed back, never read from calledFnFailed by the caller afterwards: another
    list that failed in between would have overwritten it. */
async function calledPhonesFromDb_(db, day, min) {
  const failed = calledFnFailed.get(db);
  if (failed && (Date.now() - failed.at) < CALLED_FN_PAUSE_MS) return { phones: null, soft: failed.soft };
  let soft = false, why = '';
  try {
    const { data, error } = await db.rpc(CALLED_FN, { p_day: day, p_min: min });
    if (!error && data && Array.isArray(data.phones)) return { phones: data.phones };
    soft = isBusyFailure(error); why = errWords(error);
  } catch (e) { soft = isBusyFailure(e); why = errWords(e); /* a client that throws is a function that failed */ }
  calledFnFailed.set(db, { at: Date.now(), soft });
  // Said once for each failure (the five minutes of pause ask nothing, so say nothing), never on a good answer: the reason is in the server's own log.
  console.warn('[call] ' + CALLED_FN + ' did not answer: ' + why + (soft ? ' -- the database was busy or unreachable: a set held for today stands in, else the day is read the old way' : ' -- a fault: the day is read the old way'));
  return { phones: null, soft };
}
async function calledTodaySet(db, nowMs) {
  const day = todayKey(nowMs);
  const hit = calledCache.get(db);
  if (hit && hit.day === day && hit.at <= nowMs && (nowMs - hit.at) < CALLED_TTL_MS) return hit.value;
  /* The set this instance holds for today, if it is not older than STALE_OK_MS: what stands in when the database was only briefly
     unreachable. Its age is left as it is (never renewed by standing in), so the ten minutes are counted from when it was really built.
     Read when it is wanted, not taken from above: another list may have replaced it while this one waited. */
  const heldSet = () => { const last = calledCache.get(db); return last && last.day === day && last.at <= nowMs && (nowMs - last.at) < STALE_OK_MS ? last.value : null; };
  // The pause that follows a busy failure is running: the held set stands in BEFORE anything is read, the threshold included.
  const paused = calledFnFailed.get(db);
  if (paused && paused.soft && (Date.now() - paused.at) < CALLED_FN_PAUSE_MS) { const s = heldSet(); if (s) return s; }
  const min = callMinSecsOf(await settingGet(db, 'CALL_MIN_SECS'));
  const set = {};
  const got = await calledPhonesFromDb_(db, day, min);
  if (got.phones) {
    for (const p of got.phones) { const d = pnorm(p); if (d) set[d] = 1; }
  } else {
    /* The function did not answer. If the database was only briefly unreachable, the held set stands in and the table is not read. The
       threshold is NOT compared: it was read above from the very database that is struggling (a failed read answers the default), so
       comparing it would send the heavy read exactly when the stand-in is wanted; if the owner changed it meanwhile, for the ten
       minutes the set is the one it was. */
    if (got.soft) { const s = heldSet(); if (s) return s; }
    // Filtered here rather than in the query: durations are numbers, and PostgREST-style range
    // filters on this path compare as text, where '60' sorts below '6'.
    const rows = await fetchAll(() => db.from('call_logs').select('phone, duration').eq('call_date', day));
    for (const r of rows) {
      if (num(r.duration) <= min) continue;
      const d = pnorm(r.phone); if (d) set[d] = 1;
    }
  }
  calledCache.set(db, { at: nowMs, day, min, value: set });
  return set;
}
/* =====================================================================================
   THREE KINDS OF USER SEE A NARROWER LIST -- AND ONLY THOSE THREE.
   =====================================================================================
   "i have a special case for credit analysts, expected and collection officers in call app
    only and not in system ... thats for 3 kind of users only and not the rest"

   Everybody else keeps exactly the list they have always had. These three are chased on a
   subset of the book, and scrolling past the customers they are not measured on is how the
   ones they ARE measured on get missed.

   CREDIT ANALYSTS -- customers who have not passed the fifth instalment.
     "e.g. 3-5, 4-12, 5-9, 0-3 -- not 6-9, 10-12"
     D.S / DUE SUMMARY is paid-of-target, so this is simply: paid <= 5. Every example fits.

   EXPECTED AND COLLECTION OFFICERS -- early collection, on the Leo and Kesho lists ONLY.
     "see only dc/nc 1 customers in Leo and Kesho lists ONLY (e.g. 0-1, 2-3, 6-9 -- not 5-9
      or 3-9)"
     The words say one, the examples say three: the five examples separate cleanly on how far
     BEHIND the customer is (target minus paid) -- kept 1, 1, 3 against dropped 4, 6 -- and on
     nothing else. No threshold on either number alone fits them.

     Asked, and answered: "keep those with behind = 1 only". So one it is -- and it stays a
     setting, because the answer to that question was worth asking for and will be worth
     changing without a deploy.

       CALL_CREDIT_MAX_PAID    default 5   credit: keep paid <= this
       CALL_EARLY_MAX_BEHIND   default 1   expected/collection: keep (target - paid) <= this

     The credit rule is confirmed too: "0 to 5-12 are under credit analysts supervision from
     6/6 not" -- paid 0 through 5 are theirs, 6 and up are not, whether the instalment was met
     or missed.

   A ROW WITH NO D.S AT ALL IS ALWAYS KEPT. An unreadable or missing due summary is a fault in
   the upload, and answering it by hiding the customer would turn a bad column into a customer
   nobody calls.
*/
/* =====================================================================================
   WHY CATHERINE SAW THE WHOLE BOOK ANYWAY.

     "logged in to catherine and at leo just the first customer is 6-10, at kesho 4-12"

   6-10 is four behind and 4-12 is eight. Neither should have been in front of a collection
   officer at all -- so the narrowing was not running for her, and the reason was one string.

   This list matched a role by EXACT EQUALITY against the literal word 'COLLECTION'. But no
   access code in this system says that. A collection officer's role is 'PMO COLLECTION' --
   pmo.js names it, PMO_ROLE_DEFAULT sets it, the staff roster resolves it through isPmoRole,
   and register() copies whatever the access code says straight onto call_users.role. So the
   role on Catherine's handset read 'PMO COLLECTION', matched nothing here, and callRoleKind
   returned null. Null means "no special case", and no special case means the whole book.

   The name fallback underneath could not save her either: it looks a person up in the teams
   table's own columns, and a PMO collection officer is deliberately NOT there -- one person
   holds thirty-odd teams, so their teams live on their ACCESS CODE. That is the right storage
   decision and it is unchanged; it just meant neither route reached her.

   THE RULE IS NOW WRITTEN THE WAY THE REST OF THE SYSTEM WRITES IT: the collection role is
   whatever the PMO_ROLE setting says, compared with isPmoRole -- which already forgives case
   and punctuation, so 'PMO COLLECTION', 'PMO-Collection' and 'pmo collection' are one answer.
   Rename the role in Settings and this follows it, with no deploy, exactly as intended.

   The other two are matched on the WORD rather than the whole string, because these are typed
   by a person into a form: 'CREDIT ANALYST', 'Credit', 'EARLY COLLECTION', 'Expected
   Collection Officer' all say the same thing and all used to fail unless spelled to the
   character. Deciding on a contained word cannot reach RECOVERY, GMO, MANAGER, BIKE, OPM,
   LEGAL or ADMIN -- none of them carries any of these words -- so no role that was untouched
   before becomes narrowed now. */
const CREDIT_WORDS = ['CREDIT'];
const EXPECTED_WORDS = ['EXPECTED', 'EARLY'];
/* The collection word list lives in pmo.js now, so the phone and the commission screen cannot
   end up with two different opinions about who is a collection officer. */
const normRole = v => String(v == null ? '' : v).trim().toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
const hasWord = (role, words) => words.some(w => (' ' + role + ' ').includes(' ' + w + ' '));
/** WHO IS A BIKE OFFICER (the rule written out in the boot): named in a team's Bike column and in no GMO or Manager column, or registered under a role that says BIKE.
    One definition: the phone's boot and the helper's top bar view ask it (handbook Part 350). */
export function isBikeView(name, role, teamRows) {
  const me = K(name);
  const holds_ = col => !!me && teamRows.some(t => K(t[col]) === me);
  return !holds_('gmo') && !holds_('manager') && (holds_('bike') || hasWord(normRole(role), ['BIKE']));
}

/** Whether a role string counts as CREDIT -- the same word-contains rule callRoleKind uses,
    exported so anywhere else that has to pick "the credit people" out of a roster (the
    recovery-by-credit board, for one) asks the exact same question rather than growing a
    second opinion about who is a credit officer. */
export function isCreditRole(role) { return hasWord(normRole(role), CREDIT_WORDS); }

/** paid-of-target off a "4/6" or "4-6" due summary. null when there is nothing to read. */
export function dsParts(v) {
  const m = String(v == null ? '' : v).trim().match(/^(\d{1,2})\s*[\/\-]\s*(\d{1,2})$/);
  if (!m) return null;
  return { paid: Number(m[1]), target: Number(m[2]) };
}

/** WHICH OF THE THREE, IF ANY, THIS PERSON IS.
    Two sources, because the three roles are held in two different places: credit and expected
    are columns on the teams table (holding one anywhere is what counts, the same rule the
    recycling rotation uses), while a collection officer's teams live on their access code and
    the role is written there. Either is enough. */
export async function callRoleKind(db, user) {
  /* BY ROLE, AND ONLY BY ROLE.

       "We should read them by roles not names" ... "careen is in recovery"

     There used to be a fallback that matched the registered NAME against the teams table's
     credit/expected/collection columns -- and CAREEN is exactly why it had to go. She is a
     RECOVERY leader whose whole job is the full defaulter book; a name floating between a
     short form on the phone and a full form on a sheet is one wrong match away from
     narrowing the book of somebody who needs all of it. A role is WRITTEN DOWN, on the
     access code or by the registration itself, and it says what the person is chased on.
     Somebody whose role says none of these is a plain officer with the whole book -- if
     they should be narrowed, the fix is their role, not a guess from their name.

     The word checks cost nothing and resolve almost everyone; the one query -- the PMO role
     name, memoised with every other setting -- runs only for a role that matched no word,
     because a deployment is free to rename the collection role into any language at all. */
  const role = normRole(user && user.role);
  if (!role) return null;
  if (hasWord(role, CREDIT_WORDS)) return 'CREDIT';
  if (hasWord(role, EXPECTED_WORDS)) return 'EXPECTED';
  if (hasCollectionWord(role)) return 'COLLECTION';
  /* THE 300 PLAIN HANDSETS STOP HERE, FOR FREE. Registration itself writes 'OFFICER' and
     'LEADER' -- they are this system's own constants, never a renamed collection role -- and
     without this line every one of those handsets paid a settings round trip on EVERY list
     load to be told what it already was. The read below is only for a role somebody TYPED on
     an access code that matched no keyword, which is the one case a renamed PMO role can be. */
  if (role === 'OFFICER' || role === 'LEADER') return null;
  const pmoName = await settingGet(db, PMO_ROLE_KEY).then(v => v || PMO_ROLE_DEFAULT, () => PMO_ROLE_DEFAULT);
  if (isPmoRole(role, pmoName)) return 'COLLECTION';
  return null;
}

/** The narrowing itself, kept pure so the rule can be read and tested on its own. */
export function narrowForRole(rows, kind, which, limits) {
  if (!kind) return rows;
  if (kind === 'CREDIT') {
    return rows.filter(r => {
      const d = dsParts(r.ds);
      return !d || d.paid <= limits.creditMaxPaid;
    });
  }
  /* A COLLECTION officer's whole job is the single counts -- and so is an EARLY-collection
     (EXPECTED) officer's.

       "she is called todays collection single counts e.g 3-4 ds=1"
       "Catherine is still seeing 2-12 samples"
       "still multi defaulter beeing seen in both pmo early collection and today collection
        users. please check well"

     The first fix narrowed only COLLECTION's defaulter tabs, keeping an old assumption that
     the EXPECTED officer's book must stay whole. The owner has now said plainly that BOTH
     collection classes are chased on single counts on every tab, so the same rule follows
     both of them onto EVERY list. A row with no readable D.S stays, as everywhere: unknown
     is not "far behind". The plain OFFICERs' book -- nearly all 300 handsets -- is untouched;
     `kind` is null for them and this function returned before reaching here. */
  return rows.filter(r => {
    const d = dsParts(r.ds);
    return !d || (d.target - d.paid) <= limits.earlyMaxBehind;
  });
}

async function roleLimits(db) {
  // Two settings from the same table, in ONE query rather than one after the other. Neither
  // depends on the other, and this runs on every list an early-collection or credit officer
  // opens -- a wait bought nothing.
  const setting = await settingsMany(db, ['CALL_CREDIT_MAX_PAID', 'CALL_EARLY_MAX_BEHIND']);
  const n = (k, dflt) => {
    const x = parseInt(setting(k), 10);
    return isNaN(x) || x < 0 ? dflt : x;
  };
  return { creditMaxPaid: n('CALL_CREDIT_MAX_PAID', 5),
    earlyMaxBehind: n('CALL_EARLY_MAX_BEHIND', 1) };
}

/* EXACTLY WHAT THE LEO AND KESHO LISTS DRAW.
   Ten columns, and this is the read two hundred handsets make several times a day on a mobile
   connection. It was taking every column of the table -- the docket, four schedule dates, the
   branch, the zone, the totals -- none of which appears anywhere on a phone.

   IF A FIELD IS ADDED TO THE PHONE'S ROW OR SHEET IT MUST BE ADDED HERE. The fake database
   honours the projection, so a forgotten one is a red test rather than a customer on somebody's
   phone with no name and nothing to tap -- which is exactly how that happened once before. */
const CALL_EXPECTED_COLS = 'ref, full_name, contact, guarantor_name, guarantor_contact, '
  + 'arrears, payment_expected, todays_status, due_summary, disb_date, team, balance';

/* =====================================================================================
   THE TEAMS SOMEBODY HOLDS, NOT THE ONE THEY REGISTERED FROM.

     "just legal officers and credit analysists told me they dont see their customers"

   Two roles, not everybody -- which is what made this findable. Both hold MANY teams and both
   register the ordinary way, with their team's code.

   pseudoUser scopes a non-leader to `[cu.team]`: the single team whose code they typed. That is
   exactly right for a field officer, who works one team, and exactly wrong for a credit analyst,
   who supervises every team where `teams.credit` carries their name. Their book is thirty teams
   and the handset was showing them one -- and then narrowing THAT by paid <= 5 on top, so the
   list came back nearly empty and correct-looking.

   The system already knows the answer. callRoleKind identifies a credit analyst by looking their
   name up in exactly these columns; it just used the answer to NARROW the list and never to
   scope it. So the same map now widens the scope too.

   THIS CANNOT BECOME A WAY ROUND TEAM SCOPING. It only ever ADDS teams the person holds a role
   column on -- the same source the recycling rotation and the portal's leader filter have always
   trusted -- and an ALL-teams user (teams null) is left exactly as they are. A plain officer
   holding no column anywhere gets nothing added, which is nearly every handset, so nothing
   changes for the people this must not disturb. */
/* THE ROLE MAP IS THE SAME ANSWER FOR EVERY HANDSET, SO IT IS READ ONCE A MINUTE.

   This lookup arrived with the credit-analyst fix and it runs on EVERY list load. Two hundred
   handsets opening Leo, Kesho and Def through a morning is thousands of reads of a table whose
   answer is identical for all of them and changes when somebody is reassigned -- which is not
   often, and never in the middle of a Monday.

   Cached against DATA_VERSION exactly as the phone index is, so an upload or a reassignment
   moves the key and the next caller rebuilds it; the sixty-second ceiling is the backstop for a
   deployment where the version never moves. One read a minute for the whole company, instead of
   one per screen per officer.

   The map is name -> [teams], built once, so callers ask it a question rather than filtering the
   table themselves. */
/* THE SAME FIFTY ROWS, ON THIS SIDE TOO.

   The portal memoises the teams table; the phone side reads it separately and, in the calls
   report, TWICE in one request -- measured. Its own memo rather than a shared one, because
   call-core importing portal-core would close an import cycle this codebase has already had to
   break once (see expdf.js). Two modules asking once every fifteen seconds is two reads a
   minute for the whole company, which is not worth a cycle to avoid. */
/* IS THIS HANDSET AN ADMIN -- ASKED THE WAY THE PORTAL'S OWN DOOR ASKS IT.
   =====================================================================================
     "some leaders aint seeing the 🔁 in call app"

   The switch to the portal was revealed by `K(cu.role) === 'ADMIN'`: an EXACT match on the
   role string copied onto the handset at registration. The portal's door asks something else
   entirely -- `user.tabs.includes('settings')`, the RESOLVED tab list -- and the two disagree
   for exactly the people who complained:

     - a leader whose role is not literally spelled ADMIN but whose ROLE grants the settings
       tab: an administrator to the portal, invisible to the phone;
     - a leader granted settings on their own access code rather than through a role;
     - anyone whose role is spelled with different capitals from the row in `roles`.

   That last one is the Tunduru blackout and the roleTabsOf blackout for the third time: an
   exact-case string comparison standing between a person and their own screen. One rule, one
   place (CLAUDE.md) -- so the phone now runs the portal's rule instead of a lookalike.

   RULE 1: THIS COSTS AN ORDINARY OFFICER NOTHING. A handset that registered on a TEAM code is
   not a leader and cannot be an administrator, so it returns before any read. Only a handset
   that registered with an ACCESS code asks -- a handful of people out of three hundred -- and
   what it asks for is two config-sized tables, both remembered per database client for a
   minute and shared by every leader on that instance. Neither is on the list path or the sync
   path; boot is once per app start.

   A read that fails answers "not an admin", never an error: the switch staying hidden is a
   button somebody has to ask about, while a boot that fails is an officer who cannot work. */
const ADMIN_LOOKUP_TTL_MS = 60000;
const adminLookupCache = new WeakMap();

/* AND IT IS ON A CLOCK, because this runs inside BOOT.
   A try/catch covers a read that FAILS. It does nothing at all about a read that HANGS -- and
   the database this talks to has been running Unhealthy at 83% RAM, where hanging is the
   likelier of the two. A hung read here is not a missing button, it is a leader whose app
   will not start, which is the one outcome rule 1 exists to prevent.

   So: answered in time, or not answered. Not answered means "not an administrator", which
   costs somebody a button they can get back by reopening the app, and costs nobody their day.
   The read runs on and fills the memo for the next boot. */
const ADMIN_LOOKUP_BUDGET_MS = 1500;
function adminWithin_(p, ms, fallback) {
  let t = null;
  const late = new Promise(res => { t = setTimeout(() => res(fallback), ms); if (t.unref) t.unref(); });
  return Promise.race([p.then(v => { clearTimeout(t); return v; }, () => { clearTimeout(t); return fallback; }), late]);
}

async function adminTabsSource_(db, nowMs) {
  const at = nowMs || Date.now();
  const hit = adminLookupCache.get(db);
  if (hit && hit.v && (at - hit.at) < ADMIN_LOOKUP_TTL_MS) return hit.v;
  /* IN FLIGHT ALREADY? SHARE IT. Boot asks this twice in the same breath -- the admin test and
     the leader's live scope (leaderTeamsLive_) -- and two reads of the same two config tables
     is one too many. Same shape as readTeamsAll. */
  let read = hit && hit.pending;
  if (!read) {
    read = (async () => {
      try {
        const [codes, roles] = await Promise.all([
          // `teams` rides along: it is what a leader's handset scope is read from, live.
          fetchAll(() => db.from('access_codes').select('name, role, tabs, teams')),
          fetchAll(() => db.from('roles').select('role, tabs')),
        ]);
        const v = { codes: codes || [], roles: roles || [] };
        // Stored on the way past, so a read that arrived LATE still serves the next boot rather
        // than being thrown away for having missed this one.
        adminLookupCache.set(db, { at: Date.now(), v });
        return v;
      } catch (e) {
        const h = adminLookupCache.get(db);
        if (h && !h.v) adminLookupCache.delete(db);   // a failed read is not an answer to keep
        return null;
      }
    })();
    adminLookupCache.set(db, { at, pending: read });
  }
  const v = await adminWithin_(read, ADMIN_LOOKUP_BUDGET_MS, null);
  // Only a real answer is memoised here; a timeout must not pin "not an admin" for a minute.
  if (v) return v;
  return { codes: [], roles: [] };
}

/* A LEADER'S SCOPE IS THE ACCESS CODE'S TEAMS -- AS THEY ARE NOW, NOT AS THEY WERE.
   =====================================================================================
     "CATHERINE27 is seeing other teams not assigned to CATHERINE27" ... "So i fear if thats
      just a case study and the error is wide"

   It was wide. A handset that registered with an access code copied the code's teams into
   call_users.leader_teams ONCE, at registration, and every screen on the phone read that copy
   for ever. Change the code in the portal and nothing reached the handset until the person
   registered again -- which nobody is told to do. Every leader whose code has been edited since
   they registered was on the wrong teams, and the one who noticed was the case study.

   So the code is read live. The handset carries the leader's NAME (registration copies it off
   the code), and the access codes are already read on the phone for the admin test -- one
   config-sized table, remembered per database client for a minute and shared by every leader
   on the instance (adminTabsSource_). Exactly one code carrying this name decides the scope,
   null = ALL as everywhere. No code, or two codes with one name, keeps what registration
   stored rather than guessing. An ordinary officer never reads it: they registered on a team
   code and are not a leader.

   RULE 1: an officer's boot, lists, sync and strip make no new read. A leader's boot already
   paid this read for the admin test and now shares it; a leader's list or report pays the
   same one small memoised read a minute at most. */
/* THE VERSION A HANDSET COMPARES CARRIES THE SCOPE IT WAS ANSWERED FOR.
     "I expect both the catherine type issue and presentation slides all autofix at interfaces
      with no need to refresh nor logout"
   The phone keeps its lists for an hour and drops them the moment the version it holds differs
   from the one a sync or boot brings back (dropCacheIfStale_ in call.html). That version was
   the upload stamp alone, so a scope that changed in the portal reached the phone only when the
   next upload happened to land. The scope rides on the stamp now -- the teams, in capitals,
   sorted, or ALL -- so the first sync after the code is edited (a few minutes at most) throws
   the old list away and asks again, and nobody logs out or re-registers. Boot, sync and the
   strip answer the SAME stamped string, or the strip would reload itself on every sync. Empty
   stays empty: an older server, or nothing uploaded yet, is still read as "no version". */
function handsetVersion_(base, teams) {
  const b = String(base == null ? '' : base);
  if (!b) return '';
  const scope = teams && teams.length ? teams.map(K).filter(Boolean).sort().join(',') : 'ALL';
  return b + '|' + scope;
}

async function leaderTeamsLive_(db, cu, nowMs) {
  if (cu && isLostRole(cu.role)) return [LOST_TEAM];        // a lost phone never takes a code's teams by its name (lost-phone.js)
  if (!cu || !cu.is_leader) return cu ? (cu.leader_teams || null) : null;
  const src = await adminTabsSource_(db, nowMs);
  const mine = (src.codes || []).filter(c => K(c.name) === K(cu.name));
  if (mine.length !== 1) return cu.leader_teams || null;
  const t = mine[0].teams;
  return (Array.isArray(t) && t.length) ? t.slice() : null;
}

/** The portal's own admin test, run against what the handset knows. Exported for the test that
    holds the two doors to the same answer. */
export function callIsAdmin_(cu, codes, roles) {
  if (!cu || !cu.is_leader) return false;                 // a team-code handset is never one
  if (isLostRole(cu.role)) return false;                  // nor is a lost phone, whatever a code of its name holds
  if (K(cu.role) === 'ADMIN') return true;                // as before, and still true
  const mine = (codes || []).find(c => K(c.name) === K(cu.name));
  /* resolveTabs' own two rules, in its own order: an ADMIN role holds every tab whatever its
     row says, and otherwise the code's tabs and the role's tabs are merged. */
  if (mine && K(mine.role) === 'ADMIN') return true;
  const roleRow = (roles || []).find(r => K(r.role) === K((mine && mine.role) || cu.role));
  const tabs = [...((mine && mine.tabs) || []), ...((roleRow && roleRow.tabs) || [])];
  return tabs.includes('settings');
}

/** WHO LOOKS AT THE TEAMS' CARS ON THE PHONE WITHOUT DRIVING ONE (db/RUN-ME-132; handbook Part 281).

      "But as admin I should see that gateway too.. or we should have it at role access so that I allow those who aren't drivers who can have it. For supervisory purposes"
                                                                                                                                 -- the owner, 22 Dec 2026

    A leader's handset (signed in with an access code) whose code or role holds the Fleet tick, or a tick for one part of the cars (Part 290: fleet.js), and the admin: the
    portal's own rule for ticks (resolveTabs), so a view-only code gets what the portal gives it. A team-code officer is never one (a driver has their own screen, by the mark
    on their card), nor a lost phone. The faults not repaired and the fuel cards are the computer's alone, so ticking only those shows no car button. Exported for the tests. */
export function callFleetParts_(cu, codes, roles) {
  if (!cu || !cu.is_leader || isLostRole(cu.role)) return [];
  if (K(cu.role) === 'ADMIN') return PHONE_PARTS.slice();
  const mine = (codes || []).find(c => K(c.name) === K(cu.name));
  const role = (mine && mine.role) || cu.role;
  const roleRow = (roles || []).find(r => K(r.role) === K(role));
  const held = fleetPartsOf(resolveTabs({ role, tabs: (mine && mine.tabs) || [] }, (roleRow && roleRow.tabs) || []), false);
  return PHONE_PARTS.filter(p => held.includes(p));
}
export function callFleetWatch_(cu, codes, roles) { return callFleetParts_(cu, codes, roles).length > 0; }

async function fleetWatcher_(db, cu, nowMs) {
  if (!cu || !cu.is_leader || isLostRole(cu.role)) return [];      // no read at all for an officer
  if (K(cu.role) === 'ADMIN') return PHONE_PARTS.slice();
  const src = await adminTabsSource_(db, nowMs);                  // the minute's memo of codes and roles, shared with the admin test and the leader's live teams
  return callFleetParts_(cu, src.codes, src.roles);
}

async function callSystemAdmin_(db, cu, nowMs) {
  if (!cu || !cu.is_leader) return false;                 // no read at all for an officer
  if (isLostRole(cu.role)) return false;                  // nor for a lost phone
  if (K(cu.role) === 'ADMIN') return true;                // no read needed for the obvious case
  const src = await adminTabsSource_(db, nowMs);
  return callIsAdmin_(cu, src.codes, src.roles);
}

const TEAMS_ALL_TTL_MS = 15000;
const teamsAllCache = new WeakMap();

export function noteCallTeamsWritten(db) { teamsAllCache.delete(db); }

async function readTeamsAll(db, nowMs) {
  const at = nowMs || Date.now();
  const hit = teamsAllCache.get(db);
  if (hit && hit.rows && (at - hit.at) < TEAMS_ALL_TTL_MS) return hit.rows;
  // In flight already? Share it -- the door and the screen behind it ask in the same breath.
  if (hit && hit.pending) return hit.pending;
  /* Stamped with the WALL clock. Callers arrive with either clock (a request's nowMs, or none),
     and a stamp taken from a pinned clock would make the wall-clock caller miss and read the
     table again a moment after the door read it. */
  const pending = fetchAll(() => db.from('teams').select('*')).then(rows => {
    teamsAllCache.set(db, { at: Date.now(), rows });
    return rows;
  }, e => { if (teamsAllCache.get(db) && teamsAllCache.get(db).pending === pending) teamsAllCache.delete(db); throw e; });
  teamsAllCache.set(db, { at, pending });
  return pending;
}

const TEAM_ROLE_TTL_MS = 60000;
const teamRoleCache = new WeakMap();

async function teamRoleMap(db, nowMs) {
  const at = nowMs || Date.now();
  const hit = teamRoleCache.get(db);
  if (hit && (at - hit.at) < TEAM_ROLE_TTL_MS) return hit.map;
  /* OFF THE SAME READ AS EVERY OTHER TEAMS QUESTION ON THE PHONE. This used to ask for the role
     columns by name (with a fallback for a deployment whose `collection` column is not there
     yet); the whole sheet is the same handful of rows, and reading it through readTeamsAll
     means the door's scope resolution, the lists' held-teams map and the strip's dashboard all
     find one warm memo instead of each paying for its own shape of the same table. */
  const rows = await readTeamsAll(db, nowMs);
  const cols = POS_ORDER.concat(['collection']);
  const map = new Map();
  map._rows = rows;                            // the same read, for the callers that want it raw
  for (const r of rows) {
    if (!r.team) continue;
    for (const c of cols) {
      const n = K(r[c]);
      if (!n) continue;
      if (!map.has(n)) map.set(n, []);
      map.get(n).push(r.team);
    }
  }
  teamRoleCache.set(db, { at, map });
  return map;
}
/** The teams table's role columns, off the same one-a-minute read. */
async function teamRoleRows(db, nowMs) {
  const map = await teamRoleMap(db, nowMs);
  return map._rows || [];
}

async function heldTeams(db, name, nowMs) {
  const n = K(name);
  if (!n) return [];
  const map = await teamRoleMap(db, nowMs);
  return map.get(n) || [];
}

/** The scope a handset should actually read: their own team(s) PLUS every team they hold a role
    column on. null stays null -- that is "everything", and widening everything is meaningless. */
export async function scopeFor(db, user) {
  if (!user.teams) return null;
  /* NOT A LEADER. A handset that registered with an ACCESS code has its scope on that code, and
     the owner's rule is that the code's teams are the ones that count -- the sheet must not
     widen them ("CATHERINE27 is seeing other teams not assigned to CATHERINE27"). The widening
     is for the handset that registered on a TEAM code: one home team, and the sheet the only
     place its credit analyst's or recovery officer's real book is written down. */
  if (user.leader) return user.teams;
  const held = await heldTeams(db, user.name);
  if (!held.length) return user.teams;
  const seen = new Set(user.teams.map(K));
  const out = user.teams.slice();
  for (const t of held) if (!seen.has(K(t))) { seen.add(K(t)); out.push(t); }
  return out;
}

/* THE DEMAND-NOTICE MARK ON THE PHONE'S LISTS -- 29 Nov 2026 (handbook Part 173).

     "A ref no in defaults and has a demand notice, always have it labelled with a small cycle and a small letter d inside ...
      but here scuch customer cards carry a d" -- the owner

   Which rows can carry it: the DEFAULTERS (the Def list, the Exp.Def list, and the near-wins that ride on a collection officer's Leo and
   Kesho, which are defaulters and say so with `sc`). The Expected rows are customers due to pay, not customers in default, and are not marked.

   WHAT IT COSTS THE PATH THAT NEVER SLOWS DOWN (CLAUDE.md section 1), counted: NO read on a warm process. The set of REFs that have a notice is
   ONE small read for the whole process, kept five minutes and shared by every handset (notice-marks.js). It is STARTED only where the list can carry a
   mark -- at the top of the Def and the Exp.Def branches and beside the near-wins' own read on a collection officer's Leo and Kesho -- so a cold process pays
   it BESIDE the list's own reads and not after them, and a list that can carry no mark (Leo and Kesho for everybody else) never starts it and costs what it
   always cost. It is AWAITED at the end for at most NOTICE_PHONE_WAIT_MS. If the set cannot be had in time, the list goes out exactly as it was and says
   `dnOk: false` (the phone puts one short piece in the line above the list): never a failed or a late list, and never a silence that reads as "no
   notices". The read the list started goes on into the cache for the next one. */
async function list(db, args, nowMs, ctx) {
  /* Both marks ride the one `start()`: the d's set and the 18's are started at the same moments, beside the list's own reads, and awaited together at the end, so the two budgets overlap and the list waits
     at most the longer one (300 ms), never the two added. A list that can carry no mark never calls start(), so neither set is asked for it. */
  const dn = { ask: null, xask: null, start() { if (!this.xask) this.xask = extraRefsAsk(db, nowMs); return this.ask || (this.ask = noticeRefsAsk(db, nowMs)); } };
  const out = await listRows_(db, args, nowMs, dn, ctx);
  if (!out || out.ok !== true || !Array.isArray(out.rows)) return out;
  const which = args && args[1];
  const defaulters = out.rows.filter(r => which === 'defaulters' || which === 'expdf' || (r && r.sc));
  if (!defaulters.length) return out;
  dn.start();
  const [got, xgot] = await Promise.all([noticeSetWithin(dn.ask, db, nowMs, NOTICE_PHONE_WAIT_MS), extraSetWithin(dn.xask, db, nowMs, EXTRA_PHONE_WAIT_MS)]);
  let res = out;
  if (got.ok) markInPlace(defaulters, got.set); else res = { ...res, dnOk: false };
  if (xgot.ok) markExtraInPlace(defaulters, xgot.set); else res = { ...res, xOk: false };
  return res;
}
async function listRows_(db, [dev, which, which2], nowMs, dn = { start() { return null; } }, ctx = null) {
  const cu = await userByDeviceSoft(db, dev);
  if (!cu) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
  // The link rule (linkGateHandset_ says what it costs): the installed app stops at this string test; only a browser's list goes on to ask.
  if (callFromWeb_(ctx, dev)) await linkGateHandset_(db, cu, dev, nowMs);
  const base = await scopedUser(db, cu, nowMs);
  /* Widened BEFORE anything is read, because the widening is what decides which rows to ask the
     database for -- doing it afterwards would mean fetching one team's customers and then
     filtering thirty teams' worth of nothing. */
  const user = { ...base, teams: await scopeFor(db, base) };
  const called = await calledTodaySet(db, nowMs);
  const hit = (a, b) => calledHit_(called, a, b);
  let rows;
  if (which === 'expdf') {
    // The recycling rotation's own list, for the GMO / MANAGER / BIKE signed in on this
    // handset. Their assignment lived only in the portal before, so the three people who
    // actually work it could not see it -- the rotation existed on paper and the follow-up
    // did not happen.
    dn.start();                                    // the demand-notice mark (Part 173): read beside the rotation's own reads
    // 'team' is what the page asks on every entry of the tab (Part 276); 'mine' (Zangu, this visit) and a bike officer's 'auto' take
    // the server's own default. Either way the same reads: the scope picks rows out of what was already read.
    const d = await expdfMine(db, user, { scope: which2 === 'team' ? 'team' : 'auto' }, nowMs);
    return { ok: true, rows: d.rows.map(r => ({
      ref: r.ref, name: r.full_name, contact: r.contact,
      gName: r.guarantor_name, gContact: r.guarantor_contact,
      amt: r.arrears, installment: r.rejesho, custStatus: r.status, fuStatus: r.cycle,
      /* `initial` is the baseline Rec % divides by. It was left off because nothing on the
         phone printed it -- but the summary now re-adds itself whenever the GMO/Manager/Bike
         pill narrows the list, and a percentage cannot be re-derived from arrears and
         recovered alone (a customer whose arrears GREW has recovered 0, and 0 + arrears is
         not their baseline). One number per row, so the handset can recompute exactly rather
         than approximately. */
      initial: r.initial,
      recovered: r.recovered,
      ds: dsFmt(r.ds), days: r.dc == null ? '' : r.dc, team: r.team,
      disb: disbOf_(r.disb_date),                  // already on the deck row the rotation reads: no read, one more field (Part 178)
      ...balOf_(r),                                // and the loan's balance, for the guarantor's SMS (Part 284)
      called: hit(r.contact, r.guarantor_contact),
      leader: r.leader, role: r.role,
    })), expdf: { totals: d.totals, byCycle: d.byCycle, byLeader: d.byLeader, dayName: d.dayName,
      date: d.date, hasBaseline: d.hasBaseline, scope: d.scope, canSwitch: d.canSwitch,
      // The teams the sheet gives this person a book on that their own code does not hold (leader-scope.js):
      // the strip says so, so a short list is explained rather than silent. Empty for nearly everybody.
      outside: d.outside || [],
      diag: d.diag } };
  }
  let asOf = null, stale = false;
  if (which === 'defaulters') {
    // Only the columns this list actually renders. The table carries promise dates, comment
    // trails and timestamps the phone never shows, and every one of them was crossing a mobile
    // connection for every customer, every load.
    // Narrowed to this officer's team AT THE DATABASE. Team names are stored uppercase by
    // normTeam on every path that writes them, and pseudoUser uppercases the officer's, so
    // this matches exactly what the JS filter below would have kept -- it just no longer
    // downloads the other thirty-nine teams first.
    dn.start();                                    // the demand-notice mark (Part 173): read beside the register's own read
    // The balance column arrives in db/RUN-ME-133: withBalance reads without it until it is run. The first list of a server process is refused twice (fetchAll tries again
    // without its sort) and then asks without the column for five minutes, so the cost is two refused statements every five minutes per process until the file is run, and none after.
    const fu = await withBalance(db, nowMs, bal => fetchAll(() => {
      let q = db.from('followup_status').select(
        'ref, full_name, contact, guarantor_name, guarantor_contact, arrears, rejesho, status, fu_status, ds, days_elapsed, disb_date, team, updated_at'
        + (bal ? ', balance' : ''));
      if (user.teams && user.teams.length) q = q.in('team', teamMatchList(user.teams));
      return q;
    }));
    // Skip pure FK stubs (created so an EXPECTED customer's comment can reference
    // followup_status) -- a real defaulter row always carries status/arrears from its upload.
    /* A DEFAULTER WHO HAS PAID SAYS SO. Some rows arrive with zero or negative arrears and
       NO status at all -- and officers were ringing them at speed with nothing on the row to
       say the debt is gone ("officers rapidly call them without seeing they have no status
       at all"). The Expected lists already wear PAID; the defaulter book now does too, and
       only where the balance itself proves it: a null arrears is unknown, never "paid". */
    const paidChip = r => statusWithPaid(r.arrears, r.status, '');
    rows = fu.filter(r => teamAllowed(user, r.team) && !(r.status == null && r.arrears == null)).map(r => ({
      ref: r.ref, name: r.full_name, contact: r.contact, gName: r.guarantor_name, gContact: r.guarantor_contact,
      amt: num(r.arrears), installment: num(r.rejesho), custStatus: paidChip(r), fuStatus: r.fu_status || '',
      ds: dsFmt(r.ds), days: r.days_elapsed == null ? '' : r.days_elapsed, team: r.team,
      disb: disbOf_(r.disb_date),                  // a column more on the register read that is made anyway (Part 178)
      ...balOf_(r),
      called: hit(r.contact, r.guarantor_contact),
    }));
    rows.sort((a, b) => b.amt - a.amt);
    /* HOW OLD IS THIS LIST? A customer stays a defaulter until their weekday's deck is
       uploaded again WITHOUT them, so a deck that has not been re-uploaded for a fortnight
       leaves people on the list who may have cleared. The officer could not tell -- the
       Expected lists say how old they are and this one said nothing.

       The newest update across the list is the honest answer: it is the last time any of these
       figures were refreshed by an upload. */
    let newest = '';
    for (const r of fu) { const u = String(r.updated_at || ''); if (u > newest) newest = u; }
    asOf = newest ? newest.slice(0, 10) : null;
    stale = !!(asOf && asOf < todayKey(nowMs));
  } else {
    // KESHO is DERIVED, not a separate upload. The PMO uploads each day's Expected sheet
    // under its own date, exactly as the live system worked -- so tomorrow's list is simply
    // the sheet dated tomorrow, and asking anyone to upload the same file twice under a
    // second label was a workflow this system invented for itself.
    //
    // There are no weekend sheets, so Friday's "tomorrow" is Monday, and so is the weekend's.
    let snap, wantDate;
    if (which === 'tomorrow') {
      const u = isoWeekday(nowMs);
      const skip = u >= 5 ? (8 - u) : 1;          // Fri +3, Sat +2, Sun +1, otherwise +1
      wantDate = addDaysKey(todayKey(nowMs), skip);
      snap = await latestSnapshot(db, 'repayment_snapshots',
        { snapshot_type: 'today' }, { onDate: wantDate, teams: user.teams, columns: CALL_EXPECTED_COLS });
      // Older uploads that used the explicit "Expected - Tomorrow" type still work.
      if (!snap.rows.length) {
        snap = await latestSnapshot(db, 'repayment_snapshots',
          { snapshot_type: 'tomorrow' }, { notAfter: todayKey(nowMs), teams: user.teams, columns: CALL_EXPECTED_COLS });
      }
    } else {
      wantDate = todayKey(nowMs);
      snap = await latestSnapshot(db, 'repayment_snapshots',
        { snapshot_type: 'today' }, { notAfter: wantDate, teams: user.teams, columns: CALL_EXPECTED_COLS });
    }
    /* WHICH DAY IS THE OFFICER ACTUALLY LOOKING AT.
       When today's Expected file has not been uploaded, this read falls back to the most
       recent one on or before today -- and said nothing. An officer then worked YESTERDAY's
       customers believing they were today's, which is the "Leo inaonyesha wa jana" report.
       Falling back is right (an old list beats no list); doing it silently is not. */
    asOf = snap.date || null;
    stale = !!(asOf && wantDate && String(asOf) !== String(wantDate));
    /* THE EXPECTED CARD WEARS THE LAST FOLLOW-UP TOO. "some cards show the latest comment
       type before opening ... all should. in both expected and def pannels" -- a comment on
       an Expected customer already lands in followup_status (the stub upsert in addComment
       exists exactly so it can), but this branch hard-coded fuStatus: '' and never read it
       back. So a defaulter card showed "Ametoa Ahadi" on its face while the same save on an
       Expected card was invisible until the card was opened -- and the officer, seeing
       nothing, rang the customer again. One narrow two-column read, scoped to the officer's
       teams like everything else here. */
    const fuChip = {};
    const fuRows = await fetchAll(() => {
      let q = db.from('followup_status').select('ref, fu_status');
      if (user.teams && user.teams.length) q = q.in('team', teamMatchList(user.teams));
      return q;
    });
    for (const f of fuRows) if (f.fu_status) fuChip[String(f.ref)] = f.fu_status;
    rows = snap.rows.filter(r => teamAllowed(user, r.team)).map(r => ({
      ref: r.ref, name: r.full_name, contact: r.contact, gName: r.guarantor_name, gContact: r.guarantor_contact,
      amt: num(r.arrears), installment: num(r.payment_expected), custStatus: r.todays_status || '',
      fuStatus: fuChip[String(r.ref)] || '',
      ds: dsFmt(r.due_summary), days: '', team: r.team,
      disb: disbOf_(r.disb_date),                  // the sheet's own DISB DATE column: one more column of the read that is made anyway (Part 178)
      ...balOf_(r),                                // and the sheet's own BALANCE column (Part 284)
      called: hit(r.contact, r.guarantor_contact),
    }));
    rows.sort((a, b) => {
      const pu = s => (K(s) === 'PAID' || K(s) === 'OVERPAID') ? 1 : 0;
      const pa = pu(a.custStatus), pb = pu(b.custStatus);
      return pa !== pb ? pa - pb : b.amt - a.amt;   // unpaid first, then largest arrears
    });
  }
  /* The three special cases, applied LAST -- after the list is built, sorted and scoped to the
     officer's teams -- so it is visibly a narrowing of the ordinary list and nothing else.
     `narrowed` is reported so the phone can say so rather than leaving somebody wondering
     where half the book went. */
  const kind = await callRoleKind(db, user);
  let narrowed = null, singles = 0;
  if (kind) {
    const limits = await roleLimits(db);
    const before = rows.length;
    rows = narrowForRole(rows, kind, which, limits);
    if (rows.length !== before) narrowed = { role: kind, shown: rows.length, of: before };

    /* THE NEAR-WINS RIDE ON THE COLLECTION OFFICER'S OWN LIST.

         "for early collection and today collection, not just leo and kesho but they should
          also see defaults of single count since thats were they repair their performance --
          if a customer of 3-7 pays to 6-7 by their effort then they got nothing"

       An early/today-collection officer is judged on collection, and a defaulter only turns
       into collection on the day they COMPLETE. Pushing somebody from 3-7 to 6-7 is real
       work that shows up nowhere; pushing 6-7 over the line does. So the defaulters ONE
       COUNT from done -- the same distance the Leo narrowing itself uses, so the two rules
       cannot drift -- are appended to Leo and Kesho, where this officer actually works.
       Not the whole book (that is the Def tab, untouched); just the wins waiting to happen.

       Deduped by ref against the day's own list, FK stubs skipped, sorted by arrears so the
       biggest near-win is on top of the section. Each row is marked `sc` and keeps its
       Defaulter chip, so it cannot be mistaken for a customer due today. */
    if ((kind === 'EXPECTED' || kind === 'COLLECTION') && (which === 'today' || which === 'tomorrow')) {
      dn.start();                                  // the near-wins ARE defaulters: the demand-notice mark (Part 173) is read beside their own read
      const fu = await withBalance(db, nowMs, bal => fetchAll(() => {
        let q = db.from('followup_status').select(
          'ref, full_name, contact, guarantor_name, guarantor_contact, arrears, rejesho, status, fu_status, ds, days_elapsed, disb_date, team'
          + (bal ? ', balance' : ''));
        if (user.teams && user.teams.length) q = q.in('team', teamMatchList(user.teams));
        return q;
      }));
      const have = new Set(rows.map(r => String(r.ref)));
      const behindMax = Math.max(1, limits.earlyMaxBehind);
      const add = fu.filter(r => {
        if (r.status == null && r.arrears == null) return false;   // FK stubs, not defaulters
        if (!teamAllowed(user, r.team) || have.has(String(r.ref))) return false;
        const d = dsParts(r.ds);
        const behind = d ? d.target - d.paid : 0;
        return behind >= 1 && behind <= behindMax;
      }).map(r => ({
        ref: r.ref, name: r.full_name, contact: r.contact,
        gName: r.guarantor_name, gContact: r.guarantor_contact,
        amt: num(r.arrears), installment: num(r.rejesho),
        // The same paid-says-so rule as the Def tab -- two lists that disagree about whether
        // one customer has paid is worse than either answer alone.
        custStatus: statusWithPaid(r.arrears, r.status, 'Defaulter'),
        fuStatus: r.fu_status || '',
        ds: dsFmt(r.ds), days: r.days_elapsed == null ? '' : r.days_elapsed, team: r.team,
        disb: disbOf_(r.disb_date),
        ...balOf_(r),
        called: hit(r.contact, r.guarantor_contact), sc: true,
      })).sort((a, b) => b.amt - a.amt);
      singles = add.length;
      rows = rows.concat(add);
    }
  }
  return { ok: true, rows, asOf, stale, narrowed, singles: singles || undefined };
}

/* ---------- daily summary strip ---------- */
/** The six numbers the phone's performance bar carries, for the officer's own team(s):
      col       today's collection
      kesho     TOMORROW's list -- early collection, what officers are actually judged on
      weekCol   the week's collection, Mon-Fri to date
      sales     approvals MONTH-to-date against the monthly target
      expdf     recovery on the day's expected defaulters
      recovery  the dashboard's own recovery figure

    Col and Recovery come straight out of buildDashboard, and Exp.Def out of the same
    expdfMine the Exp.Def tab renders -- the SAME code paths, so the strip reconciles with the
    portal and with the screen below it by construction rather than by coincidence.

    Sales is deliberately MONTHLY on every day of the week. A team's target is 5m a day across
    5 working days -- 25m a week, 100m a month -- and the month is the period the business
    actually judges, so a Monday reading is month-to-date progress, not a week that has barely
    started. SALES_TARGET_MONTHLY overrides the 100m default (targets.js).

    The client multiplies pct by 100, so everything here is a FRACTION or null. */
async function dailySummary(db, [dev], nowMs) {
  const cu = await userByDeviceSoft(db, dev);
  if (!cu) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
  /* THE ACCESS CODE'S TEAMS ARE THE RIGHT ONES -- "the teams i set in access codes are the
     ones correct". A leader's handset carries the leader_teams its access code gave it, and
     that IS the scope the owner maintains; the teams table's role columns are the ones that
     go stale. So the strip reads the handset's own scope, and the portal was brought to it
     (readTeamsAll lays the codes over the sheet) rather than the other way round. */
  return topStripFor(db, cu, nowMs);
}
/** The strip for a registered phone already resolved (the phone's request above, and: the helper's read of the person's own top bar, handbook Part 350): the same scope,
    computation, cache and queue for both, so the helper reads nothing extra while a strip for that scope is fresh. */
export async function topStripFor(db, cu, nowMs) {
  return summaryFor(db, await scopedUser(db, cu, nowMs), nowMs);
}
/** The six numbers on the phone's top strip, for whoever is asking (split out from dailySummary when a wall display, HOPE Live,
    read the same figures; that display is gone since Part 185 and the strip is the only reader). */
/* THE SIX FIGURES ARE THE DASHBOARD'S OWN, AND THAT IS EXPENSIVE.
 *
 * Working them out a second, cheaper way would be two answers that can disagree on a wall in
 * front of the company, so this deliberately runs buildDashboard -- the heaviest read in the
 * system. The mistake was letting EVERY PHONE run it. Two hundred officers opening the app, plus
 * a refresh on every upload, is two hundred whole-book reads; for an all-teams admin that is the
 * full forty teams, and it is what turned the dashboard into an HTML error page instead of JSON.
 *
 * The cache belongs HERE, with the figures. Officers on the same
 * team ask the identical question, so the first one pays and the rest are free for two minutes.
 * Nothing about the figures changes -- one derivation still, just not one per handset.
 */
/* THE BURST, AND WHAT pg_stat_activity SHOWED OF IT.

     27 queries active at the same instant, nearly all of them the totals functions, none
     older than three seconds, nothing blocked -- on a morning the dashboard could not load.

   That is this strip. Every upload moves DATA_VERSION, every handset re-asks for its strip on
   its next sync, and the cache below only helped once the first answer had LANDED: during the
   burst itself, every handset on a scope ran buildDashboard side by side, and forty-odd scopes
   did that at once. A Small instance's CPU saturates under it, every query slows, and the
   dashboard's dozen reads queue behind three hundred phones.

   Three rules now, in this order:

     the question in flight is shared     one computation per scope, however many ask
     a few computations at a time         per lambda, the rest wait in line for a slot
     while the line is long, the last     a handset whose scope HAS a strip gets it at once,
       known strip is served                marked stale, and a refresh joins the line

   The phone already asks again when a sync reports a newer version, so a stale strip costs
   nobody anything but a minute; a burst that used to be sixty whole-book reads at once is now
   three at a time, and the uploads and the dashboard get the database back. */
const SUMMARY_TTL_MS = 120000;
const SUMMARY_MAX_INFLIGHT = 3;
const summaryMaxInflight_ = () => Number(process.env.CALL_SUMMARY_MAX_INFLIGHT) || SUMMARY_MAX_INFLIGHT;
const summaryCache = new Map();
let summaryInflight = 0;
const summaryQueue = [];
function summarySlot_() {
  if (summaryInflight < summaryMaxInflight_()) { summaryInflight += 1; return Promise.resolve(); }
  return new Promise(res => summaryQueue.push(res)).then(() => { summaryInflight += 1; });
}
function summaryRelease_() {
  summaryInflight -= 1;
  const next = summaryQueue.shift();
  if (next) next();
}
function summaryKey_(user) {
  return (user.teams ? upperTeams(user.teams).slice().sort().join(',') : 'ALL');
}
export function _clearSummaryCache() { summaryCache.clear(); }   // tests only
async function summaryFor(db, user, nowMs) {
  const key = summaryKey_(user);
  const hit = summaryCache.get(key) || {};
  const fresh = hit.value && hit.at <= nowMs && (nowMs - hit.at) < SUMMARY_TTL_MS;
  if (fresh) return { ...hit.value, cached: true, computedAt: hit.at };
  if (hit.pending) {
    // Somebody on this scope is already computing it: share the answer, or serve the last one.
    if (hit.value) return { ...hit.value, cached: true, stale: true, computedAt: hit.at };
    return hit.pending;
  }
  if (hit.value && summaryInflight >= summaryMaxInflight_()) {
    // The line is long and this scope has a strip: hand it over now, refresh in the background.
    summaryRun_(db, user, nowMs, key).catch(() => {});
    return { ...hit.value, cached: true, stale: true, computedAt: hit.at };
  }
  return summaryRun_(db, user, nowMs, key);
}
function summaryRun_(db, user, nowMs, key) {
  const prev = summaryCache.get(key) || {};
  const pending = (async () => {
    await summarySlot_();
    try {
      const value = await summaryCompute(db, user, nowMs);
      summaryCache.set(key, { at: nowMs, value });
      return { ...value, cached: false, computedAt: nowMs };
    } catch (e) {
      // A failed refresh keeps the last strip, if there was one; never a poisoned entry.
      const cur = summaryCache.get(key);
      if (cur && cur.pending === pending) {
        if (cur.value) summaryCache.set(key, { at: cur.at, value: cur.value }); else summaryCache.delete(key);
      }
      throw e;
    } finally { summaryRelease_(); }
  })();
  summaryCache.set(key, { at: prev.at || 0, value: prev.value, pending });
  return pending;
}
async function summaryCompute(db, user, nowMs) {
  /* The one settings read of this path carries the upload stamp beside the sales target (handbook Part 375), so the strip's kept recovery
     reading knows whether anything was uploaded without a read of its own. A read that fails reads as neither, as before. */
  const settingsP = settingsMany(db, ['SALES_TARGET_MONTHLY', 'DATA_VERSION']).then(get => ({ get, ok: true }), () => ({ get: () => null, ok: false }));
  const d = await buildDashboard(db, user, nowMs, { stampOf: () => settingsP.then(s => (s.ok ? String(s.get('DATA_VERSION') || '') : null)) });
  const rat = (n, den) => (den > 0 ? n / den : null);
  const mine = rows => rows.filter(r => teamAllowed(user, r.team));

  const monthlyRaw = parseInt(String((await settingsP).get('SALES_TARGET_MONTHLY') || '').replace(/[^0-9]/g, ''), 10);
  const monthly = (!monthlyRaw || isNaN(monthlyRaw) || monthlyRaw < 1) ? SALES_TARGET_MONTHLY_DEFAULT : monthlyRaw;

  const today = todayKey(nowMs);
  const monthFrom = today.slice(0, 8) + '01';
  // "sales in the app interface report summary bar aint reflecting okay" -- SALES_STAGES, not
  // just 'approved': a sale does not stop being one the moment it is disbursed.
  const loans = await fetchAll(() => db.from('loans').select('team, principal_amt, loan_amt, approved_date')
    .in('stage', SALES_STAGES).gte('approved_date', monthFrom).lte('approved_date', today));
  const salesNum = mine(loans).reduce((s, r) => s + (num(r.principal_amt) || num(r.loan_amt)), 0);
  const teamCount = user.teams ? user.teams.length : (await teamList(db)).length;
  const salesDen = monthly * Math.max(teamCount, 1);

  /* KESHO % -- early collection. Officers are judged on TOMORROW's list as much as today's,
     so it sits right beside Col: leave it off and the number they are measured on is the one
     thing the phone never shows them. Same derivation as the Kesho tab -- the sheet dated
     tomorrow, with Friday and the weekend rolling on to Monday. */
  const u = isoWeekday(nowMs);
  /* TEAM-DAY TOTALS, not customers. The strip is six percentages -- no name, no number, no
     balance -- and two hundred handsets ask for it every few minutes. An all-teams admin was
     downloading the whole book to work out two of them. */
  let kSnap = await expectedTotalsLatest(db,
    { type: 'today', onDate: addDaysKey(today, u >= 5 ? (8 - u) : 1), teams: user.teams });
  /* THE SAME FALLBACK THE KESHO TAB HAS, AND IT WAS MISSING HERE.
     Nobody uploads an "Expected - Tomorrow" sheet -- tomorrow's list is the ordinary Expected
     sheet filed under tomorrow's date, and the tab has always read it that way with the old
     explicit type behind it. This figure only had the first half, so on any deployment that
     never files a sheet ahead, Kesho on the strip read a permanent dash while the Kesho tab
     right below it listed customers. A number that is always blank looks exactly like a bar
     that is not working. */
  if (!kSnap.rows.length) {
    kSnap = await expectedTotalsLatest(db, { type: 'tomorrow', notAfter: today, teams: user.teams });
  }
  const kRows = mine(kSnap.rows);
  const kExp = tExpected(kRows);
  const kCol = tCollected(kRows);

  /* WEEK COL -- collection Mon-Fri to date. A day on its own says nothing about whether the
     week is being carried; the officers are chased on the week, so the week is on the bar.
     Same per-day batch resolution the dashboard uses on weekends, so a re-upload of any day
     supersedes rather than doubles. */
  /* AND THE ILIYONASIA REGISTER OVER THE SAME FIVE DAYS.
     "not just there ... everywhere the amount should add as stated during manual input"
     Without it this one figure -- the week's Col, on the bar three hundred officers read all
     day -- would be the last place in the system still quoting the deck alone, and it would
     contradict the Col beside it on the same bar, which comes from buildDashboard and does
     apply the register.

     RULE 1, COUNTED. This is ONE read on the call path: a hand-typed book of tens of rows,
     bounded to Monday-Friday, issued IN PARALLEL with the week read above rather than after
     it, so the strip waits no longer than it did. It sits behind summaryCache and its single
     flight, so it is one read per scope per refresh, not one per handset -- and a deployment
     without the table gets null and the bar is exactly what it is today. The budget for this
     whole path is in test/speed.test.mjs and it went up by one in the same commit. */
  const weekMon_ = weekMondayKey(nowMs), weekFri_ = addDaysKey(weekMon_, 4);
  const [weekAll, wAdj] = await Promise.all([
    expectedTotalsInRange(db, { type: 'today', from: weekMon_, to: weekFri_, teams: user.teams }),
    // On a budget: the strip draws on time or without the correction, never late. See
    // ADJ_BUDGET_MS -- a slow database is a reason to ask for less, not to make the phone wait.
    adjReceived_(db, user, { from: weekMon_, to: weekFri_, budgetMs: ADJ_BUDGET_MS, leftOut: false }),   // collection only: nothing is left out of an arrears total here
  ]);
  const wRows = [...resolveLatestPerKey(weekAll, r => r.snapshot_date).entries()]
    .flatMap(([date, s]) => withAdj_(mine(s.rows), wAdj, 'expected-current', date));
  const wExp = tExpected(wRows);
  const wCol = tCollected(wRows);

  /* EXP.DEF % -- what has come back off the day's expected defaulters against what they owed
     at the start of it. A recycling leader sees their own book; everyone else sees the team's.
     The BAR stays the leader's own book; the Exp.Def tab below opens on the whole team's (Part 276). */
  let expdf = { pct: null, num: 0, den: 0, customers: 0 };
  try {
    const x = await expdfMine(db, user, { scope: 'auto' }, nowMs);
    /* NOT MEASURED YET IS A DASH, NOT A NOUGHT (handbook Part 140). With the day's morning file in and its later file not
       (stage 'morning': the whole working day, the later file comes in at about 20:00) nothing has been compared, so the
       day's Exp.Def % is not known: the bar prints a dash for null, as it does before any deck is in. A nought here read
       as "nobody recovered anything" on every handset, all day. Arithmetic on what expdfMine already answered: no read. */
    const stage = (x.diag && x.diag.stage) || null;
    expdf = { pct: stage === 'morning' ? null : rat(x.totals.recovered, x.totals.initial), num: x.totals.recovered,
      den: x.totals.initial, customers: x.totals.customers, scope: x.scope, stage };
  } catch (e) { /* no decks yet -- the bar shows a dash, never an error */ }

  const rec = d.totals.recovery;
  return {
    ok: true,
    period: d.period,
    col: { pct: rat(d.totals.collected, d.totals.expectedAmount), num: d.totals.collected, den: d.totals.expectedAmount },
    kesho: { pct: rat(kCol, kExp), num: kCol, den: kExp, customers: tCustomers(kRows) },
    weekCol: { pct: rat(wCol, wExp), num: wCol, den: wExp, customers: tCustomers(wRows) },
    sales: { pct: rat(salesNum, salesDen), num: salesNum, den: salesDen, teams: teamCount, basis: 'month' },
    expdf,
    recovery: { pct: rat(rec.recovered, rec.denominator), num: rec.recovered, den: rec.denominator, basis: rec.basis },
    /* REC LEO -- the newest paired deck day on its own, in shillings.
       On a weekend the Rec figure beside it is the whole week Mon-Fri, because there is no
       weekend deck to read, and a week total cannot tell an officer what the last day brought
       in: a steady week and a week carried entirely by Friday print the same number. This is
       that day by itself. It carries the DAY it belongs to, so the phone can say "leo" only
       when it really is today and name the day otherwise. */
    recToday: rec.latest
      ? { num: rec.latest.recovered, day: rec.latest.day, date: rec.latest.date, isToday: rec.latest.isToday }
      : null,
    /* T.DEF -- TOTAL DEFAULT, after the recovery on the strip.
         "Add total default after recovery on the call app summary line. In figures e.g.
          T.Def 34.6m or 378k or 3.2b"
       The defaulters' arrears as the newest current deck leaves them (see defaulterLatest in
       dashboard-core.js: one deck, not a sum of the week's), for this handset's own scope --
       the dashboard answer is already narrowed at the database to the teams it may see and is
       cached per scope, so a team officer's figure is their team's and never the company's.
       RULE 1, COUNTED: NO read is added. It is a field of the dashboard answer this function
       already builds, so it costs the phone nothing. Null when no current deck has been
       uploaded, which the phone draws as a dash -- never as a total of nothing. */
    totalDef: d.totals.defaulterLatest
      ? { num: d.totals.defaulterLatest.arrears, customers: d.totals.defaulterLatest.customers,
          day: d.totals.defaulterLatest.day, date: d.totals.defaulterLatest.date, isToday: d.totals.defaulterLatest.isToday }
      : null,
    /* WHICH UPLOAD THESE FIGURES ARE. The phone keeps the strip on screen across restarts, so
       it has to know what it is holding: it stores this beside the numbers and asks again only
       when a sync reports a different one. Sent by the figures themselves rather than assumed
       by the caller, so the two can never drift apart. */
    dataVersion: handsetVersion_(await settingGet(db, 'DATA_VERSION'), user.teams),
  };
}

/* ---------- sync ---------- */
/** Phone -> {name, ref, team, role C|G, src EXP|DEF} index over exactly the universe the
    officers work: followup (defaulters) + today/tomorrow expected + alternate numbers logged
    via ANA NAMBA NYINGINE follow-ups. Customers win over guarantors for the same number. */
/* =======================================================================================
   THE ONE THAT TURNED THE DATABASE RED.

     "Whenever we insist our field officers to use the app, postgres gets full red, i can't
      even upload report updates, we get delay errors and so on."

   Measured, on a 40-team book: ONE sync carrying ONE call = 11 round trips and 4,002 rows.
   Every row of followup_status, every row of today's AND tomorrow's repayment snapshot, and
   the numbered comments -- the WHOLE COMPANY BOOK, on a request that only needed to answer
   "whose number is this".

   And it was rebuilt from scratch EVERY TIME. Nothing cached it.

   Three hundred handsets sync every five minutes. Through a working day that is roughly ONE
   FULL-BOOK SCAN PER SECOND, sustained, for eight hours -- from a table that also has to
   accept uploads. That is not a slow query anybody can point at; it is the database being
   asked to read its largest tables a thousand times an hour to answer a question whose answer
   did not change between any two of them. The uploads then queue behind it, which is exactly
   the "I can't even upload" half of the report.

   THE ANSWER WAS ALREADY IN THIS FUNCTION'S CALLER, two lines above the call to it.
   DATA_VERSION is stamped by api/upload.js the moment anything is uploaded, and sync already
   reads it on every request to tell the phone its figures are stale. So the index is cached
   against exactly that: same DATA_VERSION and same day means the same index, byte for byte,
   because the tables it reads only change when something is uploaded.

     first officer after an upload   pays the read, once
     the other 299                   free
     someone uploads                 DATA_VERSION moves, the next sync rebuilds

   No staleness window to get wrong, and no way for an officer to work an index older than the
   last upload -- which a plain time-to-live could not promise. The TTL underneath is a
   backstop for a deployment whose DATA_VERSION never moves (nothing uploaded yet, or an older
   upload path), so an unset key degrades to "rebuild every 5 minutes" rather than "cache
   forever".

   THE COST THIS CACHE USED TO CARRY -- AND NO LONGER DOES. A replacement number an officer
   records in a comment was not in the index until it rebuilt: at most five minutes, sooner if
   anything was uploaded. That read as a fair price until the field showed what officers
   actually do with "Ana namba nyingine" -- they record the number and DIAL IT, within the
   minute, and a synced call is never reclassified. So exactly the calls the status exists to
   enable were stamped non-portfolio, permanently. NEW_NUMBER_VERSION is the answer, and it is
   the same shape as DATA_VERSION on purpose: addComment moves it whenever a comment carries a
   number, it rides in the index's cache key, and every warm lambda rebuilds on its next sync
   instead of serving out the stale tail of its five minutes. Rebuilds are paid per recorded
   number -- a handful a day -- not per sync, which keeps the arithmetic above intact.

   Held against the DATABASE CLIENT like every other cache here, so a test's fake cannot hand
   its answer to the next test. In production that is one long-lived client per warm lambda,
   which is where the sharing happens. */
const PHONE_INDEX_TTL_MS = 300000;
/* THE LISTS' LONGER LIFE -- see "A LONGER LIFE ONCE AN UPLOAD HAS SETTLED" below. */
const PHONE_INDEX_SETTLE_MS = 600000;           // ten minutes after DATA_VERSION moved, an upload's own writes are long over
const PHONE_INDEX_SETTLED_TTL_MS = 1800000;     // and the lists they made are then kept thirty minutes, not five
const phoneIndexCache = new WeakMap();          // db -> { lists, nums, built }

/* THE INDEX IS READ IN TWO PARTS, AND ONE BUILD IS SHARED -- 20 Nov 2026.

     "postgress war please; and that shouldnt distract efficiency of system operations" -- the owner

   The index used to be one thing, thrown away whole and read again whole: the register
   (followup_status), today's and tomorrow's sheet, the two-week window (expected_phone_window)
   and the numbered comments -- five reads -- every time its key moved. The owner's
   pg_stat_statements (20 Nov) ranks them: the window is the third heaviest statement in the book
   (149,469 runs, 50,631 s, 339 ms each) and the register read the fifth (197,252 runs, 16,852 s).
   The key is two stamps, and they do not mean the same thing:

     DATA_VERSION         moves when something is UPLOADED. The register, the two sheets and the
                          window are what an upload changes.
     NEW_NUMBER_VERSION   moves when an officer records an "Ana namba nyingine". Only the
                          numbered comments change.

   So one recorded number made every warm server instance read the whole book again to learn one
   number. Now the four big reads (the LISTS) are kept against today and DATA_VERSION, the one
   small read (the numbered comments) against NEW_NUMBER_VERSION, each for the same five minutes as
   before, and the index is made again -- with arithmetic, no database -- from the two when either
   has changed. A recorded number costs a server instance ONE small read instead of five.

   AND A BUILD IS SHARED. A server instance can have several syncs in flight (the platform may hand
   one instance many requests at once); each of them found the cache empty or past its five minutes
   and each started the same reads, side by side. Now the first one asks and the others wait for its
   answer: one set of reads for each key and instance, however many syncs ask at the same moment. A
   build that FAILS is forgotten at once, so the next sync asks again, exactly as before.

   WHAT DID NOT CHANGE. The index is byte for byte what the old code made from the same rows
   (test/phone-index.test.mjs keeps the old build and compares them over random books and random
   sequences of uploads, recorded numbers and clock). The five minutes. Every key: today,
   DATA_VERSION, NEW_NUMBER_VERSION. The first sync after an upload, and the first after a recorded
   number, sees it. A served index costs no read. The ONE difference, and only toward fewer reads: a
   rebuild forced by a recorded number no longer also reads the lists again, so a change to the
   register or the sheets that moved NO stamp (an admin restoring the register from the deck is the
   only one the code has) is seen at the lists' own five-minute mark, as it always could be, and no
   longer also at the next recorded number.

   A LONGER LIFE ONCE AN UPLOAD HAS SETTLED -- 20 Nov 2026, matter 3c.

   The five minutes were a backstop and are still, for the first ten minutes after an upload. The
   key already says everything an upload does to the lists: DATA_VERSION is stamped by api/upload.js
   with the upload's own clock (`String(Date.now())`, on the LAST slice, after the sheets are written),
   and sync reads it on every request. What the stamp does not say is that the register is written
   just AFTER it (writeFollowupFromDeck, in the same request, a few seconds), which is why a rebuild
   at the stamp can hold a register that is not finished and the five minutes mattered. So the stamp
   is read as a clock as well: a build made at least ten minutes after the stamp (PHONE_INDEX_SETTLE_MS:
   the host stops an upload at sixty seconds) is SETTLED, holds everything that upload wrote, and is
   kept for thirty minutes (PHONE_INDEX_SETTLED_TTL_MS) instead of five. A build made sooner is
   unsettled and lives five minutes exactly as before, so the first build after the first five
   minutes past the settle point is the settled one. A stamp that is not a millisecond clock (empty
   on a book that was never uploaded to, a test's label, a number from the future) never settles:
   it degrades to five minutes, which is what the backstop was for.

   What this rests on, and the tests hold it (test/phone-index.test.mjs reads the sources): every
   writer of what the lists hold moves a stamp. An upload moves DATA_VERSION; the admin button that
   restores the register from the deck (rebuildFollowup) now does too; a recorded number moves
   NEW_NUMBER_VERSION (call app, portal and the old /api/followup endpoint) and re-reads only the
   comments. What it costs: a change made by hand in the database that moves no stamp is seen after
   thirty minutes where it was seen after five.

   Held against the DATABASE CLIENT, as above: a test's fake cannot hand its answer to the next
   test, and in production that is one long-lived client per warm instance. */

/** `dataVersion` and `numberVersion` are DATA_VERSION and NEW_NUMBER_VERSION, which the caller has
    ALREADY read -- sync fetches both in one trip anyway (DATA_VERSION goes to the phone on every
    request so the handset knows when its figures went stale). Passing them in rather than
    re-reading them here keeps the cache free on a hit: a served index costs zero queries. */
export async function phoneIndex(db, nowMs, dataVersion, numberVersion) {
  const today = todayKey(nowMs);
  let c = phoneIndexCache.get(db);
  if (!c) { c = { lists: null, nums: null, built: null }; phoneIndexCache.set(db, c); }
  // The stamp as a clock: a build made PHONE_INDEX_SETTLE_MS after it holds everything its upload wrote. Anything that is
  // not a millisecond clock (nothing uploaded yet, a label, a number too small to be one) never settles.
  const stamp = Number(dataVersion);
  const settledAfter = Number.isFinite(stamp) && stamp > 1e12 ? stamp + PHONE_INDEX_SETTLE_MS : NaN;
  const [lists, nums] = await Promise.all([
    phonePart_(c, 'lists', today + '|' + String(dataVersion == null ? '' : dataVersion), nowMs, () => phoneIndexLists(db, today), settledAfter),
    phonePart_(c, 'nums', String(numberVersion == null ? '' : numberVersion), nowMs, () => phoneNumberRows(db)),
  ]);
  // The same two parts as the index already held: the same index, no arithmetic. Building is
  // synchronous, so of several syncs waiting on the same reads the first builds and the rest find it.
  if (c.built && c.built.lists === lists && c.built.nums === nums) return c.built.value;
  const value = phoneIndexBuild(lists, nums);
  c.built = { lists, nums, value };
  return value;
}

/** One part of the index: what `load` read, for one key, for five minutes -- or, when it was read after
    `settledAfter` (the upload's own writes are over), for thirty -- or the read already in flight for that
    key. A read that fails is not kept. */
function phonePart_(c, slot, key, nowMs, load, settledAfter) {
  const hit = c[slot];
  if (hit && hit.key === key) {
    if (hit.pending) return hit.pending;
    // hit.at <= nowMs guards a clock that jumps backwards (the same guard the whole index had).
    if (hit.at <= nowMs && (nowMs - hit.at) < (hit.settled ? PHONE_INDEX_SETTLED_TTL_MS : PHONE_INDEX_TTL_MS)) return Promise.resolve(hit.value);
  }
  const e = { key, at: nowMs, settled: nowMs >= settledAfter, value: undefined, pending: null };
  e.pending = load().then(value => { e.value = value; e.pending = null; return value; },
    err => { if (c[slot] === e) c[slot] = null; throw err; });
  c[slot] = e;
  return e.pending;
}

/* THE SIX COLUMNS THE PHONE INDEX READS OFF AN EXPECTED SHEET -- 20 Nov 2026.

     "postgress war please; and that shouldnt distract efficiency of system operations" -- the owner

   The index adds a customer's number and a guarantor's (add(r.contact, r.full_name, r.ref, r.team ...)
   and add(r.guarantor_contact, r.guarantor_name, r.ref, r.team ...)), and nothing else of a sheet row.
   The two reads of today's and tomorrow's sheet used to take every column of every row (about thirty,
   all teams: the amounts, the dates, the branch, the zone), once for each index a warm server instance
   builds, and the index is rebuilt on every instance's own clock and on every upload. Measured on a
   scratch book laid out like the real table (10,000 rows a sheet, warm): 98 to 137 ms and 7.8 MB with
   every column, 60 to 64 ms and 2.7 MB with these six. The list is opt-in on latestSnapshot, as the
   note there says it has to be (a shared reader cannot carry one list for every screen): this caller
   knows exactly what it reads, and snapshots.js adds the two columns that decide which upload wins
   (upload_batch, created_at). A column left out here would give a customer no name or no number
   in this index only, and the fake database in the tests honours the projection, so it shows as a
   red test (test/call.test.mjs pins this list and breaks it on purpose). */
const PHONE_INDEX_SHEET_COLS = 'ref, full_name, contact, guarantor_name, guarantor_contact, team';

async function phoneIndexLists(db, today) {
  const [fu, eT, eM, eWin] = await Promise.all([
    // The phone index needs names and numbers, nothing else.
    fetchAll(() => db.from('followup_status').select('ref, full_name, contact, guarantor_name, guarantor_contact, team')),
    latestSnapshot(db, 'repayment_snapshots', { snapshot_type: 'today' }, { notAfter: today, columns: PHONE_INDEX_SHEET_COLS }),
    latestSnapshot(db, 'repayment_snapshots', { snapshot_type: 'tomorrow' }, { notAfter: today, columns: PHONE_INDEX_SHEET_COLS }),
    /* THE TWO-WEEK WINDOW, AS ONE DATABASE TRIP. "sometimes they call customers not in these
       batches like expected of two next days b/se they have their numbers and i have not yet
       uploaded but last week has that number so any customer number within these 2 weeks is
       portfolio call." Every expected sheet dated in the last two weeks -- and any sheet
       already uploaded for a FUTURE date (no upper bound, deliberately).

       The first cut of this read the RAW SHEETS over REST: fourteen days of rows, thirty-plus
       pages per index rebuild -- and the rebuild is per warm lambda, so with three hundred
       handsets syncing that put enough read load on the database to slow SIGN-IN for
       everybody within the hour it shipped. The window is really DISTINCT CUSTOMERS, which is
       exactly what the database itself should collapse: expected_phone_window
       (db/RUN-ME-017) returns one row per distinct customer -- a few thousand rows, one or
       two pages. Where the function is not installed yet, the index falls back to the
       coverage it always had (today, tomorrow, the register) -- narrower, never heavier.
       The defaulter decks need no read of their own: every current-deck upload rebuilds
       followup_status with contacts and guarantors, and fu above is that whole register. */
    rpcAll(db, 'expected_phone_window', { p_from: addDaysKey(today, -13) })
      .then(r => (r.error || !Array.isArray(r.data)) ? [] : r.data),
  ]);
  return { fu, eT, eM, eWin };
}

async function phoneNumberRows(db) {
  /* ONLY the comments that carry a replacement phone number. This read every comment ever
     written -- after the v1 history import, hundreds of thousands of rows -- to find the few
     hundred with a number on them. The portal's copy of this was fixed weeks ago and the
     phone's was not, which is why the app felt slower than the portal on the same data. */
  return fetchAll(() => db.from('followup_comments').select('ref, new_number, full_name, team')
    .not('new_number', 'is', null).neq('new_number', ''));
}

/** The index itself: pure arithmetic over what the two reads brought, no database. */
function phoneIndexBuild(lists, cm) {
  const { fu, eT, eM, eWin } = lists;
  const byNum = {};
  const add = (numRaw, name, ref, team, role, src) => {
    const d = pnorm(numRaw);
    if (!d || byNum[d]) return;               // first add wins -- customers are added before guarantors
    byNum[d] = { K: d, N: name || '', R: ref || '', T: team || '', C: role, S: src || '' };
  };
  /* =====================================================================================
     A CUSTOMER ON TODAY'S COLLECTION LIST IS A COLLECTION CALL, EVEN IF THEY ALSO OWE.

       "Simu zangu zinaenda upande wa defaulter"   -- CATHERINE, PMO COLLECTION, 34 teams
       Ripoti: 258 calls, Expected 8, Defaulter 229

     `add` is first-add-wins, and the follow-up REGISTER was added before today's expected
     sheet. So any customer who appears in both -- and most do, because the register is the
     standing book of everyone who has ever fallen behind -- was stamped DEF, and every call to
     them counted as a defaulter call. A collection officer working Leo all morning therefore
     read as somebody chasing defaulters.

     It got worse the moment the register was repaired. While the upload was only writing one
     slice of the deck, the register held a fraction of the book and most numbers fell through
     to EXP by accident. Filling it properly -- which was the right fix -- moved almost
     everybody to DEF. Her 229 is the size of that.

     TODAY'S SHEET WINS, and the reason is what the two lists MEAN. The register is standing:
     a customer sits in it for weeks. The expected sheet is TODAY -- this person has a payment
     due now, which is why they are on a phone today. Being behind as well does not change what
     the call was for.

     Customers still go in before guarantors; that ordering is separate and unchanged. */
  eT.rows.forEach(r => add(r.contact, r.full_name, r.ref, r.team, 'C', 'EXP'));
  eM.rows.forEach(r => add(r.contact, r.full_name, r.ref, r.team, 'C', 'EXP'));
  fu.forEach(r => add(r.contact, r.full_name, r.ref, r.team, 'C', 'DEF'));
  /* AFTER the register, on purpose: a standing defaulter who also sat on last week's sheet is
     still being chased as a defaulter -- only TODAY's and tomorrow's sheets outrank the
     register (the CATHERINE rule above). A customer known ONLY from the window -- last week's
     sheet, or one uploaded early for two days ahead -- lands here as EXPECTED. */
  eWin.forEach(r => add(r.contact, r.full_name, r.ref, r.team, 'C', 'EXP'));
  const refName = {}, refTeam = {}, refSrc = {};
  Object.values(byNum).forEach(o => { if (o.R) { refName[o.R] = o.N; refTeam[o.R] = o.T; refSrc[o.R] = o.S; } });
  cm.forEach(r => {
    const nn = String(r.new_number == null ? '' : r.new_number).trim();
    if (!nn) return;
    const ref = String(r.ref || '');
    add(nn, refName[ref] || r.full_name || '', ref, refTeam[ref] || r.team, 'C', refSrc[ref] || 'DEF');
  });
  eT.rows.forEach(r => add(r.guarantor_contact, r.guarantor_name, r.ref, r.team, 'G', 'EXP'));
  eM.rows.forEach(r => add(r.guarantor_contact, r.guarantor_name, r.ref, r.team, 'G', 'EXP'));
  fu.forEach(r => add(r.guarantor_contact, r.guarantor_name, r.ref, r.team, 'G', 'DEF'));
  eWin.forEach(r => add(r.guarantor_contact, r.guarantor_name, r.ref, r.team, 'G', 'EXP'));
  return byNum;
}
const OUTCOMES = { CONNECTED: 1, MISSED: 1, REJECTED: 1, BLOCKED: 1 };
/* THE OFFICER'S STARS, KEPT FRESH WHILE THE APP STAYS OPEN (handbook Part 319; the owner, 24 Dec 2026: "YES" to that, with no load added to the sync).
   The phone sends the week's calls every time, so today's own count is already in hand, and it is counted by the one definition (callPortfolioFigures).
   The day's average is only the one this server already holds (officersReachHeld: nothing is asked and nothing is waited for); without it the answer says
   nothing about stars and the phone keeps what it shows. Officers only: a leader's stars are last week's, a lost phone has none. */
function starsAtSync_(db, cu, records, nowMs, minSetting) {
  if (cu.is_leader || isLostRole(cu.role)) return null;
  const day = todayKey(nowMs), min = callMinSecsOf(minSetting);
  const reach = officersReachHeld(db, nowMs, day, min);
  if (!reach) return null;
  const todays = records.filter(r => r.call_date === day).map(r => ({ phone: r.phone, duration: r.duration, portfolio: r.portfolio, outcome: r.outcome }));
  return { ...officerStarsOf(callPortfolioFigures(callRollupRows(todays, () => cu.user_id, min)).pfCalls, reach), starsBasis: 'avg' };
}
async function sync(db, [dev, calls], nowMs, ctx) {
  const cu = await userByDeviceSoft(db, dev);
  if (!cu) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
  // The link rule (linkGateHandset_ says what it costs): the installed app stops at this string test; only a browser's ping goes on to ask.
  if (callFromWeb_(ctx, dev)) await linkGateHandset_(db, cu, dev, nowMs);
  // The same {name, role, teams} shape every other team check in this system uses, so
  // "is this customer mine" is answered by the one rule rather than by a second one here.
  // The handset's own scope -- its access code's teams -- which the owner keeps correct,
  // in the registry's spelling so "mine" matches the rows the customer is filed under.
  const user = await scopedUser(db, cu, nowMs);
  calls = calls || [];
  let wm = num(cu.last_ts);
  /* WHY A SYNC CARRIES A NUMBER THAT HAS NOTHING TO DO WITH CALLS.
     The performance strip is worked out from the whole book and is far too expensive to
     recompute on a timer for two hundred officers, so it used to refresh a quarter of an hour
     after an upload at best. This stamp changes the moment anything is uploaded. The phone is
     already talking to us every few minutes; it compares this against the one it holds and
     asks for new figures only when it has actually changed.
     One read of one row by primary key, on a request that was happening anyway. */
  /* NEW_NUMBER_VERSION rides in the same round trip: recording an "Ana namba nyingine"
     number moves it, and it is part of the phone index's cache key below, so the index is
     never stale for the call the officer makes the minute after recording the number. */
  const vs = await settingsMany(db, ['DATA_VERSION', 'NEW_NUMBER_VERSION', 'CALL_MIN_SECS']);   // CALL_MIN_SECS rides the same one query (starsAtSync_)
  const rawVersion = vs('DATA_VERSION') || '';
  // What the handset compares carries its scope (handsetVersion_); the index key stays the raw stamp.
  const dataVersion = handsetVersion_(rawVersion, user.teams);
  if (!calls.length) { await lostHeard_(db, cu, nowMs); return { ok: true, added: 0, dup: 0, watermark: wm, portfolio: 0, nonPortfolio: 0, dataVersion }; }
  const byNum = await phoneIndex(db, nowMs, rawVersion, vs('NEW_NUMBER_VERSION') || '');
  const records = [];
  const seenBatch = {};
  let pf = 0, npf = 0, batchDup = 0;
  for (const c of calls) {
    const ts = num(c.ts);
    if (!ts) continue;
    const d = pnorm(c.num);
    const dur = Math.max(0, num(c.dur));
    let outcome = String(c.outcome || 'CONNECTED').toUpperCase();
    if (!OUTCOMES[outcome]) outcome = 'CONNECTED';
    const id = 'C' + h36(dev + '|' + d + '|' + ts + '|' + dur + '|' + outcome);
    if (seenBatch[id]) { batchDup++; continue; }
    seenBatch[id] = 1;
    const m = byNum[d];
    /* PORTFOLIO MEANS *THEIR* BOOK, NOT THE COMPANY'S.
       "A user's portfolio calls should count for their assigned team's customers only, a call
        in other teams not assigned to the users are non portfolio."

       A match against any customer anywhere used to count -- so ringing a friend who happens
       to borrow from another branch scored as portfolio work, and an officer's portfolio ratio
       was not a measure of their own book at all.

       A customer with NO team recorded still counts as portfolio. That is a gap in the upload,
       not evidence the call was outside their book, and demoting it would dock an officer for
       somebody else's blank cell. A leader who sees every team keeps every match, which is
       right: every team is their book. */
    const mine = !!m && (!m.T || teamAllowed(user, m.T));
    records.push({
      id, user_id: cu.user_id, officer: cu.name, team: cu.team, phone: d,
      direction: c.dir === 'in' ? 'IN' : 'OUT',
      call_date: eatDate(ts), call_time: eatTime(ts), duration: dur,
      /* The customer is still NAMED on an out-of-book match -- the officer dialled the number,
         so this hides nothing from them, and a report that says "this call was to another
         team's customer" is more useful than one that says only "unmatched". */
      portfolio: mine, match_type: m ? (m.C === 'G' ? 'GUARANTOR' : 'CUSTOMER') : null,
      ref: m ? m.R : null, customer: m ? m.N : null,
      synced_at: new Date(nowMs).toISOString(),
      outcome, category: mine ? (m.S === 'EXP' ? 'EXPECTED' : 'DEFAULTER') : null,
    });
    if (mine) pf++; else npf++;
    if (ts > wm) wm = ts;
  }
  if (!records.length) { await lostHeard_(db, cu, nowMs); return { ok: true, added: 0, dup: batchDup, watermark: wm, portfolio: 0, nonPortfolio: 0, dataVersion }; }
  // Dedup is the id PRIMARY KEY itself -- on conflict do nothing. No lock, no read-then-write
  // race: two overlapping syncs of the same call cannot both insert it, by construction.
  const { data: inserted, error } = await db.from('call_logs')
    .upsert(records, { onConflict: 'id', ignoreDuplicates: true }).select('id');
  if (error) throw new Error(error.message);
  const added = (inserted || []).length;
  // Their own calls are folded into the warm set, so they are ticked the moment they look --
  // without throwing away an index the other 299 handsets are about to use.
  noteCalledToday(db, nowMs, records);
  const { error: e2 } = await db.from('call_users')
    .update({ last_sync: new Date(nowMs).toISOString(), last_ts: wm }).eq('user_id', cu.user_id);
  if (e2) throw new Error(e2.message);
  return { ok: true, added, dup: batchDup + (records.length - added), watermark: wm, portfolio: pf, nonPortfolio: npf, dataVersion,
    ...starsAtSync_(db, cu, records, nowMs, vs('CALL_MIN_SECS')) };
}

/* ---------- comments / follow-up ---------- */
/* How much of one customer's history the phone asks for. Deliberately generous -- an officer
   scrolling back through a year of notes is doing their job -- but not unbounded. */
const COMMENT_LIMIT = 100;
/* THE CUSTOMER'S AND THE GUARANTOR'S PINNED POINTS RIDE WITH THE HISTORY -- ONE KEYED READ.
     "Pressing map later will open maps app in phone or browser to direct us towards that customer"
     "... two rows map icons for both customer and guarantor. All tied to ref no."
   The card already asks for this customer's comments the moment it opens; the points travel in
   that same answer so that (a) the card can show a point is saved before anyone presses
   anything, and (b) MAP WORKS WITH NO SIGNAL -- an officer on a dirt road with one bar has the
   coordinates already on the phone instead of needing another round trip at the one moment the
   network is worst. It is the third read of a card opening that already runs three at once, run
   beside the other two (no extra wait), by the ref, ONE try (never the retries the complaints
   read gets -- a slow database must not hold a card open for a side-dish), allowed to fail
   quietly, and NOT ASKED AT ALL for five minutes once the table is known to be absent (before
   db/RUN-ME-2026-10-18b-location-party.sql the card pays nothing for it). A loan has ONE ref and
   two places to go to, so the customer (party 'C') and the guarantor (party 'G') are two rows
   of the same ref and come back in that one read, not two. Nothing is added to sync, boot or any
   list. Same standing as the history beside it: the ref is what the officer already holds from
   their own list. */
const custLocGone_ = new WeakMap();              // db client -> ms until which the table is known absent
const CUSTLOC_RETRY_MS = 5 * 60 * 1000;
const custLocMissing_ = e => /customer_locations|does not exist|schema cache|42P01|PGRST205/i.test(String((e && (e.message || e.code)) || e || ''));
/* THE HISTORY OF A POINT -- so a fake pin cannot erase the real one.
     "Someone fraudulent could update real location into fake, so if there is more than one
      location, open location history once the button is clicked."
   Pinning again REPLACES the point on the row, which is exactly what a fraudster would do to hide
   the real door. So the row keeps every point it replaced, oldest first, in `hist` (jsonb:
   [{ lat, lng, acc, by, at }]): who pinned it, when, how accurate the phone said it was. It lives
   ON THE ROW the card's history call already reads, so it adds no read and no trip, and it
   travels to the phone with the point (the phone shows it with no signal). Bounded: at most
   HIST_KEEP entries, and the FIRST pin is never the one dropped -- somebody re-pinning twenty
   times to push the original out of the list would only leave twenty marks of having done so.
   A re-pin from the same officer within HIST_MIN_M of the old point is the same door measured
   again, not a different place: it refreshes the point and adds nothing.
   BEFORE db/RUN-ME-2026-10-18c-location-history.sql the column is not there: the read and the
   write both retry without it, once, and are not asked again for five minutes -- pinning and Map
   carry on exactly as before, only without a record of what was replaced. */
const HIST_KEEP = 20, HIST_MIN_M = 5;
const custHistGone_ = new WeakMap();             // db client -> ms until which the hist column is known absent
const custHistMissing_ = e => /\bhist\b/i.test(String((e && (e.message || e.code)) || e || ''));
/** Runs a read or write of customer_locations with the hist column, and without it when this
    database has not got it yet -- run(true) / run(false). One extra trip, only in that state. */
async function withHist_(db, nowMs, run) {
  const on = (custHistGone_.get(db) || 0) <= nowMs;
  let res = await run(on);
  if (on && res && res.error && custHistMissing_(res.error)) {
    custHistGone_.set(db, nowMs + CUSTLOC_RETRY_MS);
    res = await run(false);
  }
  return res;
}
const histOut_ = h => (Array.isArray(h) ? h : [])
  .filter(x => x && Number.isFinite(Number(x.lat)) && Number.isFinite(Number(x.lng)))
  .map(x => ({ lat: Number(x.lat), lng: Number(x.lng), acc: x.acc == null ? null : num(x.acc),
    by: x.by || '', at: x.at ? eatStamp(Date.parse(x.at)) : '' }));
/** One stored row -> the point the phone draws, with the points it replaced. */
const locOut_ = lr => ({ lat: Number(lr.lat), lng: Number(lr.lng), acc: lr.acc == null ? null : num(lr.acc),
  by: lr.saved_by || '', at: lr.saved_at ? eatStamp(Date.parse(lr.saved_at)) : '', hist: histOut_(lr.hist) });
async function comments(db, [dev, ref], nowMs = Date.now()) {
  const cu = await userByDeviceSoft(db, dev);
  if (!cu) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
  lostStop_(cu);
  const skipLoc = (custLocGone_.get(db) || 0) > nowMs;
  /* The four columns this list draws, newest first, capped. A customer with three years of
     imported history has hundreds of notes and nobody scrolls past the last few dozen -- and
     select('*') carried the promise dates, docket numbers and phone numbers the screen never
     shows, on a mobile connection, for every one of them. */
  /* The customer's registered complaints come back with their history -- the officer about to
     ring somebody must know there is an open complaint BEFORE the call. One keyed read,
     allowed to fail quietly so the history never stops loading over its side-dish.
     THE CUSTOMER'S, NOT THE LOAN'S (handbook Part 217; the owner, 12 Dec: "if it is filled with
     customer ref no or docket no - the complaint goes to customer card too"): the read asks for
     every number a complaint about this customer may be stored under (customerRefKeys, docket.js:
     this REF, the docket, the customer's other loans) where it asked for the REF's exact text.
     The SAME one read, on the same index; nothing is added to a list, the sync or the boot. */
  /* THE HISTORY IS THE CUSTOMER'S, NOT THE LOAN'S: commentsOf reads by docket (every REF of this
     customer) where the database has the key, by ref alone where it has not -- one read either
     way, one rule for the phone and the portal. The pinned points are keyed the same way. */
  const key = docketKeyOf(ref);
  const [hist, compRes, locRes] = await Promise.all([
    commentsOf(db, { ref, cols: 'comment, fu_status, created_by, created_at, new_number, promise_date, promise_amt', limit: COMMENT_LIMIT }, nowMs),
    runQuery(() => db.from('complaints')
      .select('category, details, status, created_at')
      .in('ref', customerRefKeys(ref)).order('created_at', { ascending: false }).limit(10)),
    skipLoc ? null : withDocketKey(db, nowMs, key, k => withHist_(db, nowMs, on => runQuery(() => {
      let q = db.from('customer_locations')
        .select(on ? 'party, lat, lng, acc, saved_by, saved_at, hist' : 'party, lat, lng, acc, saved_by, saved_at');
      q = k ? q.eq('docket_key', k) : q.eq('ref', String(ref));
      return q.limit(2);
    }, 1))),
    /* NO PICTURES ARE READ HERE ANY MORE (handbook Part 243; the owner, 19 Dec 2026: "Photos capturing in customer cards shouldn't be there unless the card
       has been opened from / during imprest filling"). Part 221 read the customer's follow-up pictures as a fourth parallel read of every sheet opening; a
       picture is now taken, and looked at, from a follow-up imprest in the portal (api/_lib/imprest.js), so a sheet opening costs one read less. */
  ]);
  const data = hist.rows;
  const items = (data || []).map(c => ({
    /* Which loan the note was written about. Same ref as the card: this loan; another: an earlier
       (or later) loan of the same customer, which the card says beside the note. */
    ref: String(c.ref == null ? '' : c.ref),
    /* WHO PUT THIS NEVER SHOWS AT THE CUSTOMER CARD for "Rejesho limeliwa" (the owner, 14 Dec:
       "Comment of rejesho limeliwa and complaints must never show who put that at customer
       card to keep reporting privacy"): every other status still names the officer. */
    by: c.fu_status === 'REJESHO LIMELIWA' ? '' : (c.created_by || ''),
    at: c.created_at ? eatStamp(Date.parse(c.created_at)) : '',
    fu: c.fu_status || '', comment: c.comment || '',
    /* The number an "Ana namba nyingine" recorded. It was written into the log and never
       shown anywhere on the phone -- the one fact that changes which number to dial next. */
    newNo: String(c.new_number == null ? '' : c.new_number).trim(),
    /* And the promise itself: an AHADI comment showed only the day it was WRITTEN, not the
       day the customer promised FOR -- the date the whole status exists to record. */
    promiseDate: c.promise_date ? String(c.promise_date).slice(0, 10) : '',
    promiseAmt: c.promise_amt == null ? null : num(c.promise_amt),
  }));
  /* NEVER who filed it -- the same privacy rule as the comment above, for every complaint,
     whatever its status (the owner's order names complaints by themselves, with no "except"). */
  const complaints = ((compRes && !compRes.error && compRes.data) ? compRes.data : []).map(c => ({
    what: String(c.details || c.category || '').slice(0, 200),
    status: c.status || '', at: c.created_at ? eatStamp(Date.parse(c.created_at)) : '',
  }));
  let locReady = true, loc = null, gloc = null;
  if (skipLoc) locReady = false;
  else if (locRes && locRes.error) {
    if (custLocMissing_(locRes.error)) { custLocGone_.set(db, nowMs + CUSTLOC_RETRY_MS); locReady = false; }
  } else {
    for (const lr of ((locRes && locRes.data) || [])) {
      if (!(Number.isFinite(Number(lr.lat)) && Number.isFinite(Number(lr.lng)))) continue;
      const pt = locOut_(lr);
      if (lr.party === 'G') gloc = pt; else loc = pt;
    }
  }
  return { ok: true, items, complaints, capped: items.length >= COMMENT_LIMIT, loc, gloc, locReady, byDocket: hist.byDocket };
}

/* =======================================================================================
   WHERE THE CUSTOMER IS -- the officer pins the point while standing at the door.

     "An officer can pinpoint coordinates of the customer during visitation"

   api_callCustPin([dev, { ref, party, team, name, lat, lng, acc, replace }]) -> customer_locations,
   one row per (ref, party): party 'C' = the customer (the default, which is also what a card
   that predates the guarantor's icons sends), 'G' = the guarantor. The same four guards below
   apply to either; they are one rule in one place.
   READS ADDED TO /api/call: NONE on the hot paths. This is its own request, sent when an
   officer presses Location on a card -- a few a day per officer, never inside sync, boot or a
   list. It spends: the device lookup every call here makes, the team scope (the registry read
   is cached a minute per instance), one keyed read of the existing point, one upsert.

   FOUR GUARDS, because a wrong pin sends the next officer to the wrong door:
     - the party is 'C' or 'G' -- anything else is read as the customer, never stored as itself;
     - the fix must be a position (finite, in range, not 0,0) -- else BAD_FIX, nothing stored;
     - the team the card claims must be one this officer may work -- else NOT_YOUR_TEAM (a
       team code officer pins their own team; a leader pins the teams on their code);
     - a point already on file is never silently replaced from somewhere else: if the new fix is
       25 m or more from it the answer is { stored:false, exists:{by, at, distM} } and the page
       asks; only replace:true overwrites. A fix within 25 m just refreshes the same door.

   FALLS BACK, NEVER FAILS: before the table exists the answer is { stored:false,
   pending:'MIGRATION' } and the page says the office has not switched this on.
   ======================================================================================= */
const PIN_SAME_DOOR_M = 25;
const metersBetween_ = (la1, lo1, la2, lo2) => {
  const r = Math.PI / 180, dLa = (la2 - la1) * r, dLo = (lo2 - lo1) * r;
  const a = Math.sin(dLa / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dLo / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(a)));
};
async function custPin(db, [dev, p], nowMs) {
  const cu = await userByDeviceSoft(db, dev);
  if (!cu) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
  lostStop_(cu);
  p = p || {};
  const ref = String(p.ref == null ? '' : p.ref).trim();
  if (!ref) return { ok: false, error: 'NO_REF' };
  const lat = Number(p.lat), lng = Number(p.lng);
  if (!(Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90
      && lng >= -180 && lng <= 180 && !(lat === 0 && lng === 0))) return { ok: false, error: 'BAD_FIX' };
  const acc = Number(p.acc);
  const party = p.party === 'G' ? 'G' : 'C';
  const team = String(p.team == null ? '' : p.team).trim();
  const me = await scopedUser(db, cu, nowMs);
  if (me.teams && (!team || !teamAllowed(me, team))) return { ok: false, error: 'NOT_YOUR_TEAM' };
  /* THE POINT IS THE CUSTOMER'S, across every loan: keyed on the docket where the database has
     the key (a pin on this loan replaces the one made on the last, after the same question),
     on the ref alone where it has not. */
  const key = docketKeyOf(ref, p.docket);
  const { data: had, error: hErr } = await withDocketKey(db, nowMs, key, k => withHist_(db, nowMs, on => {
    let q = db.from('customer_locations')
      .select(on ? 'lat, lng, acc, saved_by, saved_at, hist' : 'lat, lng, acc, saved_by, saved_at');
    q = k ? q.eq('docket_key', k) : q.eq('ref', ref);
    return q.eq('party', party).limit(1);
  }));
  if (hErr) {
    if (custLocMissing_(hErr)) return { ok: true, stored: false, pending: 'MIGRATION' };
    throw new Error(hErr.message);
  }
  const old = had && had[0];
  /* What the row keeps of the point it is about to replace -- see HIST_KEEP above. */
  let hist = old ? (Array.isArray(old.hist) ? old.hist.slice() : []) : [];
  if (old) {
    const distM = metersBetween_(Number(old.lat), Number(old.lng), lat, lng);
    if (p.replace !== true && distM >= PIN_SAME_DOOR_M) {
      return { ok: true, stored: false, exists: { by: old.saved_by || '', distM: Math.round(distM),
        at: old.saved_at ? eatStamp(Date.parse(old.saved_at)) : '' } };
    }
    if (distM >= HIST_MIN_M || String(old.saved_by || '') !== String(cu.name || '')) {
      hist.push({ lat: Number(old.lat), lng: Number(old.lng), acc: old.acc == null ? null : num(old.acc),
        by: old.saved_by || '', at: old.saved_at || null });
      if (hist.length > HIST_KEEP) hist.splice(1, hist.length - HIST_KEEP);      // the first pin is never the one dropped
    }
  }
  const row = {
    ref, party, team: team || null, full_name: String(p.name == null ? '' : p.name).trim() || null,
    lat, lng, acc: Number.isFinite(acc) && acc >= 0 ? Math.round(acc) : null,
    saved_by: cu.name, saved_at: new Date(nowMs).toISOString(),
  };
  const { error: wErr } = await withDocketKey(db, nowMs, key, k => withHist_(db, nowMs, on => db.from('customer_locations')
    .upsert({ ...row, ...(k ? { docket_key: k } : {}), ...(on ? { hist } : {}) }, { onConflict: k ? 'docket_key,party' : 'ref,party' })));
  if (wErr) {
    if (custLocMissing_(wErr)) return { ok: true, stored: false, pending: 'MIGRATION' };
    throw new Error(wErr.message);
  }
  custLocGone_.delete(db);
  return { ok: true, stored: true, party, replaced: !!old,
    loc: { lat, lng, acc: row.acc, by: cu.name, at: eatStamp(nowMs), hist: (custHistGone_.get(db) || 0) > nowMs ? [] : histOut_(hist) } };
}
/* =======================================================================================
   FOLLOW-UP PICTURES ARE NO LONGER TAKEN ON THE PHONE'S CUSTOMER SHEET (handbook Part 243).

     "Photos capturing in customer cards shouldn't be there unless the card has been opened from / during imprest filling" -- the owner, 19 Dec 2026.

   Part 221 put two camera buttons on every customer sheet of HOPE Calls and three functions on this door (add, list, one picture). The buttons, the list
   and the read are gone: a picture of a customer or of their guarantor is taken on a card opened from a follow-up imprest's own list, in the portal, and
   kept by api/_lib/imprest.js (imprestFollowupPhotoAdd). The list and the single picture have left this door altogether.

   ONE LAST ANSWER IS KEPT, for a call page that was already open when this went live and still shows the two buttons until it reloads itself: a press
   there is REFUSED IN WORDS, nothing is written and nothing is read (not even the handset: the answer is the same for everybody). Without it the press
   would be told "Unknown function". A chat may delete this entry, and its test, any time after the handsets have reloaded (January 2027).
   ======================================================================================= */
export const FOLLOWUP_PHOTO_MOVED = 'Picha za ufuatiliaji sasa hupigwa kutoka kwenye imprest ya ufuatiliaji tu (HOPE PMO, Imprest). Funga app kisha ifungue tena. '
  + '/ Follow-up pictures are now taken from a follow-up imprest only (HOPE PMO, Imprest). Close the app and open it again.';
async function followupPhotoAdd() {
  const e = new Error(FOLLOWUP_PHOTO_MOVED);
  e.status = 400;
  throw e;
}
/* =======================================================================================
   TRAINING AND FEEDBACK -- the field officer's own screen (handbook Part 227, db/RUN-ME-110).

     "new 'Training and Feedback' tab for FOs + a separate 'FO Feedbacks' tab." -- the owner, 12 Dec 2026, the tasking, item 5.

   api_callFoTraining([dev]) -> the active training notes, newest first; every officer, no benchmark and no role gate, since this is not a
   program somebody is enrolled in -- it is read material. api_callFoFeedbackAdd([dev, { category, message, trainingId }]) -> one new row of
   fo_feedback, the officer's own team and name taken from the handset (never typed), never overwritten and never deleted by the app, the
   same as followup_comments and followup_photos are kept.

   READS ADDED TO /api/call: NONE on a list, a sync, the boot or the bell. Both are their own request, made only when an officer opens this
   screen (the training read) or presses Send (the feedback write) -- never inside anything that already runs on every tab switch. Each
   spends: the device lookup every call makes, and one small read or write of its own. FALLS BACK, NEVER FAILS: before db/RUN-ME-110 is run,
   the training read answers an empty list with switchedOn:false and the feedback write answers { ok:true, stored:false, pending:'MIGRATION' },
   the exact shape api_callFollowupPhotoAdd already uses for the same reason -- the screen says the office has not switched it on yet. */
async function foTraining(db, [dev]) {
  const cu = await userByDeviceSoft(db, dev);
  if (!cu) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
  lostStop_(cu);
  const res = await runQuery(() => db.from('fo_training').select('id, title, body, created_at')
    .eq('is_on', true).order('created_at', { ascending: false }).limit(50));
  if (res.error) {
    if (foFeedbackMissing(res.error)) return { ok: true, rows: [], switchedOn: false, categories: FO_FEEDBACK_CATEGORIES };
    throw new Error(res.error.message);
  }
  return { ok: true, rows: res.data || [], switchedOn: true, categories: FO_FEEDBACK_CATEGORIES };
}
async function foFeedbackAdd(db, [dev, p], nowMs) {
  const cu = await userByDeviceSoft(db, dev);
  if (!cu) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
  lostStop_(cu);
  p = p || {};
  const message = String(p.message == null ? '' : p.message).trim().slice(0, FO_FEEDBACK_MSG_MAX);
  if (!message) return { ok: false, error: 'NO_MESSAGE' };
  const category = foFeedbackCategory(p.category);
  const trainingId = String(p.trainingId == null ? '' : p.trainingId).trim() || null;
  const { error } = await db.from('fo_feedback').insert({
    team: cu.team || null, officer_name: cu.name, category, message, training_id: trainingId,
    created_at: new Date(nowMs).toISOString(),
  });
  if (error) {
    if (foFeedbackMissing(error)) return { ok: true, stored: false, pending: 'MIGRATION' };
    throw new Error(error.message);
  }
  return { ok: true, stored: true };
}
async function addComment(db, [dev, p], nowMs) {
  const cu = await userByDeviceSoft(db, dev);
  if (!cu) throw new Error('Device not registered.');
  lostStop_(cu);
  p = p || {};
  const ref = String(p.ref == null ? '' : p.ref).trim();
  if (!ref) throw new Error('ref is required');
  const fu = p.fu || '';
  if (FU_NEED_DATE.includes(fu) && !p.promiseDate) throw new Error('A promise date is required for "Ametoa Ahadi".');
  if (FU_NEED_COMMENT.includes(fu) && !p.comment) throw new Error('A comment is required for that follow-up status.');
  if (FU_NEED_NUMBER.includes(fu) && !p.newNo) throw new Error('A new phone number is required for "Ana namba nyingine".');
  const now = new Date(nowMs).toISOString();
  // followup_comments.ref references followup_status(ref); an Expected customer who isn't a
  // defaulter has no row there yet -- create the stub so their call history still lands.
  const { error: sErr } = await db.from('followup_status')
    .upsert({ ref, team: p.team || null, full_name: p.name || null }, { onConflict: 'ref', ignoreDuplicates: true });
  if (sErr) throw new Error(sErr.message);
  // Filed under the customer's docket as well as the loan's ref -- see history.js. Before the
  // migration the column is not there and the note is filed under the ref alone, as it always was.
  const { error: cErr } = await withDocketKey(db, nowMs, docketKeyOf(ref, p.docket), k => db.from('followup_comments').insert({
    ref, team: p.team || null, full_name: p.name || null, comment: p.comment || null,
    fu_status: fu || null, promise_date: p.promiseDate || null, promise_amt: p.promiseAmt || null,
    new_number: p.newNo ? pnorm(p.newNo) : null, created_by: cu.name, created_at: now,
    ...(k ? { docket_key: k } : {}),
  }));
  if (cErr) throw new Error(cErr.message);
  /* A COMMENT WITHOUT A STATUS KEEPS THE STATUS. The form accepts either a status or a bare
     comment ("Chagua hali au andika maoni") -- but this update wrote fu_status: fu || null,
     so a plain comment ERASED the chip the card was wearing. That is the "latest comments
     don't always ferment on the top card as some of them do": a customer marked Ametoa Ahadi
     went blank on the list the moment anyone added a note, and the next officer, seeing
     nothing on the card, rang them again. Only a chosen status now replaces the status (and
     its promise fields, which belong to it); a bare comment updates the comment trail alone. */
  const patch = { last_comment: p.comment || null, comment_by: cu.name, comment_at: now, updated_at: now };
  if (fu) {
    patch.fu_status = fu;
    patch.promise_date = p.promiseDate || null;
    patch.promise_amt = p.promiseAmt || null;
  }
  const { error: uErr } = await db.from('followup_status').update(patch).eq('ref', ref);
  if (uErr) throw new Error(uErr.message);
  /* RECORDING A REPLACEMENT NUMBER MOVES THE PHONE INDEX. The officer who has just written
     an "Ana namba nyingine" dials that number within the minute, and an index cached before
     this comment would stamp the call non-portfolio -- permanently, because a synced log is
     never reclassified. The stamp is part of the index's cache key (see phoneIndex), so every
     warm lambda rebuilds on its next sync. Allowed to fail quietly: the comment is saved
     either way, and a missed stamp only means the old five-minute window, not a lost note. */
  if (p.newNo) {
    await runQuery(() => db.from('settings')
      .upsert({ key: 'NEW_NUMBER_VERSION', value: String(nowMs) }, { onConflict: 'key' }));
  }
  return { ok: true, ref, savedAt: now };
}

/* ---------- leader report ---------- */
const POS_ORDER = ['manager', 'opm', 'gmo', 'credit', 'recovery', 'expected', 'bike'];
const POS_LABEL = { manager: 'Manager', opm: 'OPM', gmo: 'GMO', credit: 'Credit', recovery: 'Recovery', expected: 'Expected', bike: 'Bike' };
/** Live leader resolution off the teams table's role columns (same columns as the Leaders
    sheet) -- a reassignment shows up without re-registering, and positions come from the
    most senior role held. Exported for the portal's contacts export, so "what is this
    person's title" has exactly one definition. */
export function buildLeaderMaps(teamRows) {
  const teamsOf = {}, posOf = {};
  for (const r of teamRows) {
    for (const col of POS_ORDER) {
      const nm = K(r[col]);
      if (!nm) continue;
      if (!teamsOf[nm]) teamsOf[nm] = {};
      if (r.team) teamsOf[nm][r.team] = 1;
      if (!posOf[nm]) posOf[nm] = {};
      posOf[nm][col] = 1;
    }
  }
  return { teamsOf, posOf };
}
export function positionOf(posOf, name, role) {
  const held = posOf[K(name)];
  if (held) { for (const p of POS_ORDER) if (held[p]) return POS_LABEL[p]; }
  role = String(role == null ? '' : role).trim();
  if (!role) return 'Officer';
  /* "PMO RECOVERY" and "PMO EXPECTED" on an access code are THE SAME JOBS as the teams
     sheet's recovery/expected columns -- confirmed by the owner ("they are the same job").
     Access-code roles are free-typed, so anyone whose name is not on the teams sheet used to
     surface in the Ripoti role picker as a second "Pmo recovery" group beside "Recovery",
     splitting one role's people and totals in two. Fold any role that carries the word into
     the canonical label; everything else keeps its typed role, capitalised as before. */
  const up = role.toUpperCase();
  if (up.indexOf('RECOVERY') >= 0) return POS_LABEL.recovery;
  if (up.indexOf('EXPECTED') >= 0) return POS_LABEL.expected;
  return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
}
/** THE LEVELS A LEADER HOLDS, as the report names them: every position Teams & Staff gives their name (a person named in two columns holds both), else the one their
    registration says (positionOf). The levels are levelOf's own folding, the same one the lines of the list and the words of the rule go through. */
function levelsHeldBy_(posOf, cu) {
  const held = posOf[K(cu && cu.name)];
  const keys = held ? POS_ORDER.filter(p => held[p]).map(p => levelOf(POS_LABEL[p])) : [];
  return keys.length ? keys : [levelOf(positionOf(posOf, cu && cu.name, cu && cu.role))];
}
/** WHO A LEADER MAY SEE ON RIPOTI (ripoti-view.js says the rule and what it costs): null when they have no limit, else { allow, selfUid, selfName, sig, note } --
    the levels they are given, who they are (never limited: always on their own report), a stamp of the allowance for a reading kept per allowance, and the words the
    screen says of it. An administrator is never limited (anyone who can open Settings can change the rule), and a lost phone is never asked (it sees nothing: lostStop_).
    `pre` may carry what the caller already holds ({ rule, posOf }): the rule is the process's kept reading, and the position map is the report's own, so nothing is read
    twice. The test of an administrator is the one the report's scope has just made (adminTabsSource_: a kept reading), asked only of a leader the rule limits. */
export async function ripotiSeeOf(db, cu, nowMs, pre) {
  if (!cu || !cu.is_leader || isLostRole(cu.role)) return null;
  const rule = (pre && pre.rule) || await ripotiRuleAsk(db, nowMs);
  const posOf = (pre && pre.posOf) || buildLeaderMaps(await readTeamsAll(db)).posOf;
  const allow = allowOf(rule, levelsHeldBy_(posOf, cu));
  if (!allow) return null;
  if (await callSystemAdmin_(db, cu, nowMs)) return null;
  return { allow, selfUid: String(cu.user_id), selfName: K(cu.name), sig: allowSigOf(allow), note: viewNoteOf(allow) };
}
/** The lines of a report that its viewer may not see, as the keys of the lines. Everything a person may see stays: themselves (by their registration or by their name),
    a lost phone (it is not a level), and every line whose level the viewer is given. `cur` is the report's own map of registrations, and posOf its own positions. */
function hiddenLinesOf_(see, cur, posOf) {
  const self = see.selfUid && cur[see.selfUid] ? cur[see.selfUid].key : null;
  const hidden = new Set();
  for (const uid of Object.keys(cur)) {
    const c = cur[uid];
    if (c.key === self || (see.selfName && K(c.name) === see.selfName) || isLostRole(c.role)) continue;
    if (!see.allow.has(levelOf(positionOf(posOf, c.name, c.role)))) hidden.add(c.key);
  }
  return hidden;
}
const categoryOf = r => (!r.portfolio ? 'OTHER' : (K(r.category) === 'EXPECTED' || K(r.category) === 'DEFAULTER') ? K(r.category) : 'UNCATEGORIZED');
/* WHAT BECAME OF ONE DIAL -- one definition, and since 23 Nov 2026 it reads the call's length.

     "At calls slide in presentation "REACHED %" Should be percentage of connected calls against calls not just dialled b/se some ring
      but dont get connected" -- the owner, 23 Nov 2026.

   Android files a call the moment it is placed and has no word for "it rang and nobody took it": an outgoing call that rang out is
   OUTGOING, exactly like one that was answered. So everything that was not MISSED, REJECTED or BLOCKED (Android's words for an
   incoming call nobody took) used to read CONNECTED here, and Reached % sat near a hundred. The system already had ONE definition of a
   real conversation, the one that ticks a customer "Amepigiwa leo": a call LONGER than the setting "Minimum seconds to count a call"
   (CALL_MIN_SECS, five by default); anything at or under it is a dial attempt. A dial is now CONNECTED only when it was that; one that
   rang out, or was taken and dropped inside the minimum, is NO ANSWER. A number is REACHED on a day when one of its dials was
   CONNECTED. db/RUN-ME-088 is the same rule in the two database functions (call_report_rollup, call_board_rollup), held to this one by
   tools/db-checks/reached-rule.mjs; with `min` = -1 the rule is the one it was before (a length is never negative). */
/* The rule itself is outcomeOf in reached.js. */
/* WHICH RULE A ROLLUP'S REACHED NUMBERS WERE COUNTED BY. Every 'd' row says it in its `outcome` cell, which a 'd' row never used:
   'MIN:5' = reached means a call longer than five seconds. A 'd' row with no mark came from a database function older than
   db/RUN-ME-088 and counted every dial that was not missed: its reached figure is NOT shown (reachOf_ answers known: false, the
   report prints a dash and names the file). A window with no 'd' row at all has nothing to show and is known. */
export const reachMark = min => 'MIN:' + min;
const REACH_MARK_RE = /^MIN:(\d+)$/;
export function reachOf_(roll) {
  let min = null;
  for (const r of roll || []) {
    if (r.kind !== 'd') continue;
    const m = REACH_MARK_RE.exec(String(r.outcome == null ? '' : r.outcome));
    if (!m) return { known: false, min: null };
    min = Number(m[1]);
  }
  return { known: true, min };
}

/* =====================================================================================
   THE CALL COUNTING RULE -- one definition; every figure in the system is read off it.
   =====================================================================================
   "there is a spreading rumor that's real, it has happened in pmo, and I believe it's in
    teams too.. when a staff finds an unreachable contact they redial that contact too much
    then find their one portfolio or non portfolio call to talk for so long to balance the
    counts and duration ... counting duration of portfolio calls only since we emphasize
    portfolio calls ... our objective is to reach more customers and guarantors."

   Two figures were being gamed, so both change:

     A CALL IS A NUMBER, NOT A DIAL. Per officer, per day, a number counts once however many
     times it was rung: five redials of one unreachable customer are one call. The raw
     attempts stay beside the figures as DIALS, so the pattern is there to see, but nothing
     is scored on them.

     TALK TIME IS PORTFOLIO TALK TIME. Minutes spent on a number that is not a customer or a
     guarantor on the officer's book are shown apart as other talk and never added in.

   The grain is (day, officer, team-as-filed, category): a number is distinct within that.
   call_report_rollup (db/RUN-ME-042) counts it in the database as 'd' rows; callRollupRows
   below is the same counting in JavaScript, for the row fallback, the deck's call boards and
   the handset's own day -- so the phone, Ripoti, the Calls tab and the presentation cannot
   disagree about what a call is. The agreement test (test/call.test.mjs) holds the fake
   database's transcription of the SQL to this function, row for row. */
export const CALL_RULE_TXT = 'Simu = namba moja kwa siku, hata ikipigwa mara nyingi (majaribio yanaonyeshwa pembeni). '
  + 'Muda = simu za portfolio pekee. / A call is one number per day however many times it was dialled '
  + '(dials are shown beside it). Talk time counts portfolio calls only.';
/** The three kinds of row call_report_rollup returns, built from call rows. `keyOf` names the
    officer a row belongs to (user_id by default; the deck's boards key by name). `min` is the
    setting "Minimum seconds to count a call" (callMinSecsOf): a dial is CONNECTED only when it
    lasted longer, and a number is reached when one of its dials was (outcomeOf). Every caller
    passes it; the default is the setting's own default. Each 'd' row says which minimum its
    reached numbers were counted by (reachMark). */
export function callRollupRows(logs, keyOf = r => r.user_id, min = CALL_MIN_SECS_DEFAULT) {
  const g = new Map(), d = new Map(), u = new Map(), mark = reachMark(min);
  for (const r of logs || []) {
    const k0 = keyOf(r), key = k0 == null ? null : String(k0);
    const day = String(r.call_date == null ? '' : r.call_date).slice(0, 10);
    const team = r.team == null ? null : String(r.team);
    const pf = !!r.portfolio, cat = categoryOf(r), outc = outcomeOf(r, min);
    const dur = num(r.duration), phone = String(r.phone == null ? '' : r.phone);
    const gk = [day, key, team, cat, outc].join('\u0001');
    let gr = g.get(gk);
    if (!gr) g.set(gk, gr = { kind: 'g', day, user_id: key, team, category: cat, outcome: outc, portfolio: pf, calls: 0, dur: 0, uniq: null });
    gr.calls += 1; gr.dur += dur;
    const dk = [day, key, team, cat].join('\u0001');
    let dr = d.get(dk);
    if (!dr) d.set(dk, dr = { row: { kind: 'd', day, user_id: key, team, category: cat, outcome: mark, portfolio: pf, calls: 0, dur: 0, uniq: 0 }, nums: new Set(), reached: new Set() });
    dr.row.dur += dur; dr.nums.add(phone);
    if (outc === 'CONNECTED') dr.reached.add(phone);
    if (pf) {
      let s = u.get(key);
      if (!s) u.set(key, s = new Set());
      s.add(String((r.ref != null && String(r.ref) !== '') ? r.ref : phone));
    }
  }
  return [...g.values()]
    .concat([...d.values()].map(x => ({ ...x.row, calls: x.nums.size, uniq: x.reached.size })))
    .concat([...u.entries()].map(([uid, s]) =>
      ({ kind: 'u', day: null, user_id: uid, team: null, category: null, outcome: null, portfolio: null, calls: 0, dur: 0, uniq: s.size })));
}
/** Rollup rows added up into one set of figures under the rule: dials beside calls, portfolio
    talk time apart from other talk, numbers reached, distinct customers. */
export function callTotals(roll) {
  const t = { dials: 0, calls: 0, duration: 0, otherDuration: 0, portfolio: 0, nonPortfolio: 0, connected: 0, customers: 0 };
  for (const r of roll || []) {
    const n = num(r.calls), dur = num(r.dur);
    if (r.kind === 'g') t.dials += n;
    else if (r.kind === 'd') {
      t.calls += n; t.connected += num(r.uniq);
      if (r.portfolio) { t.portfolio += n; t.duration += dur; } else { t.nonPortfolio += n; t.otherDuration += dur; }
    } else if (r.kind === 'u') t.customers += num(r.uniq);
  }
  return t;
}
/* THE TWO FIGURES THE HOPE CALLS SLIDE IS MADE OF (29 Nov 2026, handbook Part 172):

     "At presentation – PMO called a manager and the portifolio talktime minutes raised! Calls count should count of portfolio calls with 5sec+
      ONLY! (and distinctive per no of customers, calling 1x5 = 1 call). Now from then we sort busiest and least active by calls. Portfolio
      talk must be of customers 3 (customer no, guarantor no or "ana namba nyingine") ONLY! Dials should be total of portfolio dials ONLY!
      (Here is were we could get unsuccessful, low duration or double call count per same no but count all as per 3 portifolio call types
      criteria)"                                                                                            -- the owner, 29 Nov 2026

   `pfCalls`  the portfolio NUMBERS SPOKEN TO: per day, per officer and team, a number counts once however often it was rung ("calling 1x5 = 1
              call") and only when one of its dials was a conversation (outcomeOf: longer than the minimum seconds, the system's ONE definition,
              the one that ticks a customer "Amepigiwa leo") and the number is a portfolio number (a customer's, a guarantor's, or one recorded
              under "Ana namba nyingine" -- what the sync stamps as `portfolio`). A call to a number the phone could not tie to one of those adds
              nothing; a manager's number counts only if the phone DID tie it to one (db/RUN-ME-093 lists such calls).
   `pfDials`  every dial to a portfolio number, answered or not, short or repeated: "unsuccessful, low duration or double call count per same no
              but count all", portfolio numbers only.

   They ride BESIDE the figures callTotals has always made (dials of every kind, numbers rung of every kind, reached of every kind): nothing
   those figures feed -- Ripoti, the Calls tab, the phone -- is redefined; only the call boards' two call slides read these. db/RUN-ME-092 is the
   same counting in the database function, held to this one by tools/db-checks/call-board-portfolio.mjs. */
export function callPortfolioFigures(roll) {
  const t = { pfDials: 0, pfCalls: 0 };
  for (const r of roll || []) {
    if (!r.portfolio) continue;
    if (r.kind === 'g') t.pfDials += num(r.calls);
    else if (r.kind === 'd') t.pfCalls += num(r.uniq);
  }
  return t;
}
/** ONE WINDOW OF THE OFFICER BOARDS (the dashboard's and the Presentation's call boards), per officer
    NAME, from the call rows themselves -- the definition that db/RUN-ME-078's call_board_rollup is held
    equal to by tools/db-checks/call-board-rollup.mjs, and what the board falls back to where the function
    is not installed. The boards are drawn by the NAME a call was filed under (not by user_id), so a
    renamed officer is two lines and two officers of one name are one; the figures are callRollupRows'
    (a number rung is one call per day however many times it was dialled, talk time is portfolio talk
    time, the dials ride beside) added up by callTotals; the team is the first non-empty team the
    officer's calls were filed under. `logs` come in the order the database gives them (by id), and the
    result is in the order the officers first appear in them. The rows the boards read carry NO category
    column, so every portfolio call is one kind here, as it has always been on the boards.
    One object per officer: { name, team, dials, calls, duration, otherDuration, portfolio,
    nonPortfolio, connected, customers, pfDials, pfCalls } (the last two since 29 Nov: callPortfolioFigures). `min` is the minimum seconds a call must pass to have reached its
    number (callRollupRows); db/RUN-ME-088 is the same rule in the database function. */
export function boardRowsFromLogs(logs, from, to, min = CALL_MIN_SECS_DEFAULT) {
  const nameOf = c => String(c.officer || '(unknown)').trim() || '(unknown)';
  const inRange = (logs || []).filter(c => { const d = String(c.call_date || '').slice(0, 10); return d && d >= from && d <= to; });
  const roll = new Map();
  for (const r of callRollupRows(inRange, nameOf, min)) {
    let a = roll.get(r.user_id);
    if (!a) roll.set(r.user_id, a = []);
    a.push(r);
  }
  const order = new Map();
  for (const c of inRange) {
    const name = nameOf(c);
    let b = order.get(name);
    if (!b) order.set(name, b = { name, team: '' });
    if (!b.team) b.team = c.team || '';
  }
  return [...order.values()].map(b => ({ name: b.name, team: b.team, ...callTotals(roll.get(b.name) || []), ...callPortfolioFigures(roll.get(b.name) || []) }));
}
/* A rollup from before RUN-ME-042 has 'g' rows and no 'd' rows. Rather than fall back to
   reading every call row -- the 45-second tab the rollup exists to prevent -- the dials
   stand in for the numbers, which is the figure the report showed before, and the report
   SAYS so (ruleNote), so nobody reads a dial count as the new rule. Talk time is still split
   right, because the dials carry their category. A quiet window (no rows) is not legacy. */
const RULE_NOTE = 'Sheria ya kuhesabu simu (namba moja = simu moja kwa siku) inahitaji db/RUN-ME-042 '
  + 'iendeshwe; hadi hapo "simu" hapa ni majaribio yote. / The call counting rule (one number is one '
  + 'call per day) needs db/RUN-ME-042-call-counting-rule.sql run in the Supabase SQL editor; until '
  + 'then "calls" here are dials, every redial counted.';
/* REACHED, WHERE THE DATABASE IS BEHIND THE RULE (23 Nov 2026). A rollup whose 'd' rows carry no mark (reachOf_) was counted by the
   function as it stood before db/RUN-ME-088: every dial that was not missed counted as reached, the near-hundred figure the owner
   ordered against. It is not shown as if it were the new one and the heavy row read is not made to work it out: Reached and Reached %
   are a dash (null here) and the report SAYS which file to run, in the same red line the counting rule uses (ruleNote). */
export const REACH_NOTE = 'Walipatikana (Reached): hesabu sahihi (simu iliyoongewa kwa zaidi ya sekunde chache, si iliyoita tu) '
  + 'inahitaji db/RUN-ME-088 iendeshwe; hadi hapo Reached na Reached % hazionyeshwi, na CONNECTED kwenye matokeo bado inajumuisha '
  + 'simu zilizoita tu. / Reached: the right count (a call that was spoken on for longer than the minimum seconds, not one that only '
  + 'rang) needs db/RUN-ME-088-reached-is-a-conversation.sql run in the Supabase SQL editor; until then Reached and Reached % are '
  + 'not shown, and CONNECTED under "By outcome" still includes dials that only rang.';
/** The rule as the screen says it, with what "reached" means when the figures were counted by it. */
export function callRuleTxt(reach) {
  return CALL_RULE_TXT + (reach && reach.known && reach.min != null
    ? ' Walipatikana = namba iliyoongewa nayo zaidi ya sekunde ' + reach.min + '; iliyoita tu ni NO ANSWER. / Reached = a number '
      + 'spoken to for longer than ' + reach.min + ' seconds; a dial that only rang, or ended within them, is NO ANSWER.'
    : '');
}
/* WHAT RIPOTI COUNTS SINCE 1 DEC 2026 (handbook Part 186):

     "Even at "ripoti" in calls interface - no of calls should be no of dinstict customers someone talked too - then majaribio carry all
      portifolio dials."                                                                                      -- the owner, 1 Dec 2026

   The phone's Ripoti counted a call as a number RUNG, of every kind, and showed every dial beside it. It counts now what the Presentation's
   HOPE Calls slide has counted since 29 Nov (Part 172), by the same one definition (callPortfolioFigures): Simu = the portfolio numbers
   SPOKEN TO for longer than the minimum seconds, a number once a day however often it was rung; Majaribio = every dial to a portfolio
   number. The report carries them beside the figures it always had (pfCalls, pfDials on the totals, on each officer and on each team; an
   officer's COL and REC split of pfCalls), so the portal's Call Reports tab, which was not asked about, reads what it read. Where the
   database is behind the reached rule (db/RUN-ME-088 not run) the spoken-to figures are not known: null here, a dash on the phone, and the
   note says which file to run. No read is added: the rollup's rows already carried both figures. */
export function callRulePfTxt(reach) {
  const known = !!(reach && reach.known && reach.min != null);
  return 'Simu = mteja uliyeongea naye' + (known ? ' zaidi ya sekunde ' + reach.min : '') + ' (namba ya portfolio: mteja, mdhamini au "Ana namba nyingine"), mara moja kwa siku. '
    + 'Majaribio = kila upigaji kwa namba za portfolio. Muda = simu za portfolio pekee. / A call = a customer you talked to' + (known ? ' for over ' + reach.min + ' seconds' : '')
    + ' (a portfolio number: customer, guarantor or "Ana namba nyingine"), once a day. Dials = every dial to a portfolio number. Talk time = portfolio calls only.';
}
export const PF_CALLS_NOTE = 'Simu (wateja ulioongea nao): hesabu hii inahitaji db/RUN-ME-088 iendeshwe; hadi hapo Simu, COL, REC na '
  + 'Walipatikana hazionyeshwi hapa. / Calls (customers talked to) need db/RUN-ME-088-reached-is-a-conversation.sql run in the Supabase SQL '
  + 'editor; until then Calls, COL, REC and Reached are not shown here.';
function legacyRollup_(roll) {
  if (!roll.length || roll.some(r => r.kind === 'd') || !roll.some(r => r.kind === 'g')) return { roll, legacy: false };
  const d = new Map();
  for (const g of roll) {
    if (g.kind !== 'g') continue;
    const k = [g.day, g.user_id, g.team, g.category].join('\u0001');
    let r = d.get(k);
    if (!r) d.set(k, r = { kind: 'd', day: g.day, user_id: g.user_id, team: g.team, category: g.category, outcome: null, portfolio: g.portfolio, calls: 0, dur: 0, uniq: 0 });
    r.calls += num(g.calls); r.dur += num(g.dur);
    if (g.outcome === 'CONNECTED') r.uniq += num(g.calls);
  }
  return { roll: roll.concat([...d.values()]), legacy: true };
}

/* ---------- WHO IS ON RIPOTI: THE PEOPLE WHO SIGNED IN WITH THEIR STAFF ID, UNDER HR'S NAME (handbook Part 215) ----------

     "I no longer expect to see fake names at "ripoti" of staff who login by ID"                                   -- the owner, 13 Dec 2026
     "Don't use device id now yet.. we are waiting for the right logins. ... Each login will add new staff and we'll know who is not yet there
      Or those who login already by ID - those are the right ones to appear"                                       -- the owner, 13 Dec 2026
     "Also refresh all call reports with the new officers the problem of having multiple expired users on the repoti list gets killed since
      we starting with only active devices now"                                                                    -- the owner, 12 Dec 2026

   Since Part 210 a field officer signs in with the team code, the staff ID HR issued and their own phone number, and the sign-in writes that staff ID on the
   registration (call_users.staff_id) and the registry's own name. This report used to name an officer by call_users.name, whatever that row had been given
   on the day it was made, and to list EVERY row ever registered (the zero-fill below): the names typed before the staff-ID sign-in existed, the rows left
   behind when an officer came back under another number and the accounts nobody will open again all stayed on Ripoti.

   THE RULE, in one place (staffOfRow):

     * an officer's registration whose sign-in proved a staff ID that HR's registry holds IS that staff member: shown under the registry's CURRENT name, ONE
       line a staff member however many registrations carry their ID, in the team of the registration they use now;
     * every other officer's registration (no staff ID on it, or an ID the registry no longer holds) is an OLD REGISTRATION. It is nobody's name: it is not
       listed at zero, and the calls it made in the window are kept (work is never dropped and the totals do not move) on ONE line for its team,
       OLD_REG_LABEL, never under what was typed. The list fills as officers sign in, and whoever is not on it has not signed in by staff ID yet;
     * a staff member HR has marked Inactive keeps their calls under their name and is not listed at zero (they are not expected to be calling);
     * a leader's row (signed in with an access code: its name is the code's) and a lost phone's row are as they were: the leaders' own shift to a staff ID
       is a later step, the owner's to call.

   NOTHING IS READ OFF A DEVICE ID OR A PHONE NUMBER: a number HR holds says who a handset PROBABLY is, and the owner's rule is who signed in.

   THREE STATES THE BOOK CAN BE IN, each said on the screen where it matters (namesNoteOf):
     * the registry holds nobody (a book with no HR registry): the report is exactly what it was;
     * the staff ID column is not installed: no sign-in could be written down, so the report is exactly what it was AND SAYS SO, naming the file that
       installs it (db/RUN-ME-102, which also marks the registrations that had already signed in by staff ID). Never an emptied screen for want of a
       migration (CLAUDE.md section 2);
     * the registry could not be read in time and no earlier reading stands in: the rule is kept from what the registrations themselves carry (a row with a
       staff ID is listed under the name its sign-in wrote from the registry; a row without is an old registration). A failed read never brings a typed
       name back.

   THE COST (CLAUDE.md section 1). One read of three columns of staff_registry (about five hundred rows on the live book), made beside the three reads the
   report already makes, kept a minute for the whole process and shared while in flight; a first reading is waited for 2.5 seconds at most and a failed one
   is not asked again for half a minute (the last good reading, up to ten minutes old, stands in). It is on the report alone, which a leader opens by a tap:
   nothing is added to a list, the sync, the boot or the bell, and nothing to /api/upload. */
export const OLD_REG_LABEL = 'Usajili wa zamani / Old registrations';
export const STAFF_ID_COLUMN_FILE = 'db/RUN-ME-102-mark-staff-id-sign-ins.sql';
const STAFF_NAMES_TTL_MS = 60 * 1000;            // one reading serves a minute of reports
const STAFF_NAMES_STALE_MS = 10 * 60 * 1000;     // a reading this young stands in when a newer one fails or is late
const STAFF_NAMES_PAUSE_MS = 30 * 1000;          // a failed read is not asked again sooner: a struggling database is asked for less
const STAFF_NAMES_BUDGET_MS = 2500;              // a first reading is waited for this long and no longer
const STAFF_NAMES_STUCK_MS = 30 * 1000;          // a read still in flight after this is not joined: another is started
const STAFF_NOT_READ = Object.freeze({ ok: false });
const staffNamesMemo_ = new WeakMap();           // db -> { at, val, p, pAt, failAt }
let staffNamesBudgetMs_ = STAFF_NAMES_BUDGET_MS;
export function _staffNamesBudget(ms) { staffNamesBudgetMs_ = ms == null ? STAFF_NAMES_BUDGET_MS : ms; }   // tests only: the wait is real time
/** The registry table itself is not in this database (PostgREST's and Postgres's own words for it): an empty registry, never a failed read. */
const noStaffTable_ = e => /PGRST205|42P01|Could not find the table|relation "?[\w.]*staff_registry"? does not exist/i.test(String((e && (e.code || '')) || '') + ' ' + String((e && e.message) || e || ''));
/** A staff ID as the registry and a registration are compared by: capitals, no blanks. */
const staffIdKey_ = v => K(v).replace(/\s+/g, '');
/** The registry as the report reads it: each staff member by their staff ID. Pure. */
export function staffIndex(rows) {
  const byId = new Map();
  for (const r of rows || []) {
    const id = staffIdKey_(r && r.id), name = String(r && r.name != null ? r.name : '').trim();
    if (!id || !name) continue;
    byId.set(id, { id, name, active: K(r.status) !== 'INACTIVE' });        // the sign-in's own test of who may come in (register)
  }
  return { ok: true, n: byId.size, byId };
}
async function staffNamesAsk(db, nowMs) {
  const at = nowMs || Date.now();
  let m = staffNamesMemo_.get(db);
  if (!m) staffNamesMemo_.set(db, m = { at: 0, val: null, p: null, pAt: 0, failAt: null });
  if (m.val && at >= m.at && (at - m.at) < STAFF_NAMES_TTL_MS) return m.val;
  const standIn = (m.val && Math.abs(at - m.at) < STAFF_NAMES_STALE_MS) ? m.val : STAFF_NOT_READ;
  if (m.failAt != null && at >= m.failAt && (at - m.failAt) < STAFF_NAMES_PAUSE_MS) return standIn;
  if (!m.p || Math.abs(at - m.pAt) > STAFF_NAMES_STUCK_MS) {
    const mine = (async () => {
      try { return staffIndex(await fetchAll(() => db.from('staff_registry').select('id, name, status'))); }
      catch (e) { if (noStaffTable_(e)) return staffIndex([]); throw e; }     // a book with no registry table has no registry: the report is what it was
    })();
    m.p = mine; m.pAt = at;
    mine.then(v => { if (!(m.val && m.at > at)) { m.val = v; m.at = at; } m.failAt = null; },   // an older read never replaces a newer one
      e => { m.failAt = at; console.warn('[call] staff names for the calls report could not be read: ' + errWords(e)); })
      .then(() => { if (m.p === mine) m.p = null; });
  }
  return adminWithin_(m.p, staffNamesBudgetMs_, standIn);
}
/** The staff member a HOPE Calls registration belongs to, or null: BY THE STAFF ID ITS SIGN-IN PROVED, and by nothing else (never a phone number, never a
    device). `names` is the registry (staffIndex); null when it could not be read, and then a registration that carries a staff ID is taken under the name
    its sign-in wrote from the registry. Pure. */
export function staffOfRow(names, r) {
  const sid = staffIdKey_(r && r.staff_id);
  if (!sid) return null;
  if (!names) {
    const stored = String(r.name == null ? '' : r.name).trim();
    return stored ? { id: sid, name: stored, active: true, stored: true } : null;
  }
  return names.byId.get(sid) || null;
}
/** HOW THE RULE STANDS ON A BOOK, from the registrations read (select('*') hands the staff ID column over only when the database has it) and the
    registry's reading. ONE definition for the report and for the portal's officer search:
      registry   a registry of people / null: it holds nobody / undefined: it could not be read;
      on         officers are listed by the staff ID they signed in with (the column is there, and the registry is not empty);
      colMissing HR's registry is there and the sign-ins could not be written down: the report is what it was, and says so. Pure. */
export function namesRuleOf(rows, staff) {
  const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  const idCol = (rows || []).some(r => has(r, 'staff_id'));
  const registry = (staff && staff.ok) ? (staff.n ? staff : null) : undefined;
  return { idCol, registry, on: idCol && registry !== null, colMissing: (rows || []).length > 0 && !idCol && !!registry };
}
/** WHAT ONE REGISTRATION IS UNDER THE RULE: { s } a staff member's (shown under s.name), { old: true } nobody's, or neither: a row shown as it is stored
    (a leader, whose name is the access code's; a lost phone; every row of a book where the rule is not on). Pure. */
export function namesOfRow(rule, r) {
  const officer = !!(rule && rule.on) && !r.is_leader && !isLostRole(r.role);
  const s = officer ? staffOfRow(rule.registry || null, r) : null;
  return { s, old: officer && !s };
}
/** The registry as the report reads it, for the portal's officer search (the same minute's reading, the same budget: never a read of its own beside it). */
export function staffNamesFor(db, nowMs) { return staffNamesAsk(db, nowMs); }
/** Which of a staff member's rows speaks for them (their team, the number to ring) when one staff ID stands on two registrations, which is one person
    under the two numbers HR holds for them: the one that synced last, then the one registered last. Never a device id (the owner, 13 Dec 2026). */
export function rowAfter_(a, b) {
  const k = r => [Date.parse(r.last_sync) || 0, Date.parse(r.registered_at) || 0];
  const x = k(a), y = k(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return String(a.user_id) > String(b.user_id);
}
/** What the report says about its own names, in Swahili and English; null when there is nothing to say.
      colMissing: the staff ID column is not installed, so the names are still the stored ones;
      hasLine:    calls of the window sit on an "Old registrations" line;
      nobody:     the rule is on and no officer in view has signed in by staff ID yet. */
export function namesNoteOf({ colMissing = false, hasLine = false, nobody = false } = {}) {
  if (colMissing) {
    return 'Majina hapa bado ni yale ya usajili wa zamani: safu ya Staff ID haijawekwa kwenye hifadhidata (' + STAFF_ID_COLUMN_FILE + '). Ikishawekwa, wanaoingia kwa Staff ID pekee ndio wataonekana, kwa majina yao ya HR.'
      + ' / The names here are still the ones of the old registrations: the staff ID column is not in the database yet (' + STAFF_ID_COLUMN_FILE + '). Once it is, only those who sign in with a staff ID appear, under their HR names.';
  }
  if (!hasLine && !nobody) return null;
  const sw = [], en = [];
  if (nobody) {
    sw.push('Hakuna afisa wa timu hizi aliyeingia kwa Staff ID bado.');
    en.push('No officer of these teams has signed in with a staff ID yet.');
  }
  if (hasLine) {
    sw.push('Mstari "Usajili wa zamani" ni simu zilizopigwa chini ya usajili usio na Staff ID: hautajwi kwa jina.');
    en.push('The "Old registrations" line is calls made under registrations with no staff ID: it is not named.');
  }
  sw.push('Afisa anaonekana hapa kwa jina lake la HR akishaingia kwa msimbo wa timu na Staff ID yake.');
  en.push('An officer appears here under their HR name once they sign in with the team code and their staff ID.');
  return sw.join(' ') + ' / ' + en.join(' ');
}

/** EVERY REGISTRATION, read once for the reports that ask at the same moment. The phone's report is made twice at once when it is measured by the company's
    role averages (role-reach.js: its own pass and the company's), and both need the whole table; a read that is still in flight is shared, so the second pass
    costs the database its grouped answer and no second scan of this table. Nothing is kept: a read that has ended is forgotten, and a failed one is not shared.
    **A read is joined only by one asked within three seconds of it, by the report's own clock** (the two passes of one report begin in the same moment): a read that
    never ends is never waited on by a report asked later, which makes its own (a dead reading is not waited on for ever: the data tests of the portal's helper hold it). */
const callUsersFlight = new WeakMap();
const CALL_USERS_SHARE_MS = 3000;
function callUsersAll_(db, nowMs) {
  const at = Number.isFinite(nowMs) ? nowMs : Date.now();
  const f = callUsersFlight.get(db);
  if (f && at >= f.at && at - f.at < CALL_USERS_SHARE_MS) return f.p;
  const p = fetchAll(() => db.from('call_users').select('*')).finally(() => { const g = callUsersFlight.get(db); if (g && g.p === p) callUsersFlight.delete(db); });
  callUsersFlight.set(db, { p, at });
  return p;
}
/** The days a report is made for: the two dates as typed when each is a date, else the last seven days up to today. ONE reading, for the report and for the
    role averages that are kept for the same days (role-reach.js), so that the two can never be asked about different days. */
function windowOf_(from, to, nowMs) {
  const fromKey = /^\d{4}-\d{2}-\d{2}$/.test(String(from)) ? from : addDaysKey(todayKey(nowMs), -7);
  const toKey = /^\d{4}-\d{2}-\d{2}$/.test(String(to)) ? to : todayKey(nowMs);
  return { fromKey, toKey };
}
/* ONE PERSON'S PHONES ARE ONE LINE (handbook Part 371).
     "yes combine them in ripoti and call reports too"                                                              -- the owner, 2 Jan 2027
   The Presentation adds one person's two phones together by their name (db/RUN-ME-092's board); Ripoti and Call Reports kept a line for each of a leader's phones and counted a customer
   rung from both of a person's phones twice. A registration is one PERSON's when it proves one staff ID ('S:', an officer: as Part 215 had it) or, for a leader, when it carries one
   access code's name ('L:', as the Presentation adds them up: the name on a leader's registration is the code's). A lost phone is never anybody's (it is kept apart), and the
   old-registrations line stays several people. The line's name, team, role and number are those of the registration used last (rowAfter_). `same` says which registration each extra
   one is counted under, for the database (the lowest id: it does not change when a phone syncs). Pure. */
const personOf_ = (rule, r, s) => (s ? 'S:' + s.id : (r.is_leader && !isLostRole(r.role) && K(r.name) ? 'L:' + K(r.name).replace(/\s+/g, ' ') : null));
export function linesOf_(users0, staff) {
  const rule = namesRuleOf(users0, staff);                                    // the rule needs the staff ID column, and a registry that is not empty
  const cur = {}, speaks = {}, first = {};
  for (const r of users0) {
    const uid = String(r.user_id);
    const { s, old } = namesOfRow(rule, r);
    const person = personOf_(rule, r, s);
    cur[uid] = { row: r, s, old, person };
    if (!person) continue;
    if (!speaks[person] || rowAfter_(r, speaks[person])) speaks[person] = r;
    if (!first[person] || uid < first[person]) first[person] = uid;
  }
  const same = {};
  for (const uid of Object.keys(cur)) {
    const c = cur[uid], r = c.row, b = c.person ? speaks[c.person] : null;
    if (c.s) Object.assign(c, { key: c.person, name: c.s.name, team: b.team || '', role: b.role || '', phone: b.phone || '', gone: !c.s.active });
    else if (c.old) Object.assign(c, { key: 'X:' + K(r.team || ''), name: OLD_REG_LABEL, team: r.team || '', role: 'OFFICER', phone: '' });
    else if (b) Object.assign(c, { key: c.person, name: b.name || '', team: b.team || '', role: b.role || '', phone: b.phone || '' });
    else Object.assign(c, { key: 'U:' + uid, name: r.name || '', team: r.team || '', role: r.role || '', phone: r.phone || '' });
    if (c.person && first[c.person] !== uid) same[uid] = first[c.person];
  }
  return { rule, cur, same };
}
const sameMap_ = (a, b) => { const k = Object.keys(a); return k.length === Object.keys(b).length && k.every(x => a[x] === b[x]); };
/* THE GROUPED ANSWER. Where somebody holds two or more registrations, the database is asked to count them as one (call_report_rollup_people, db/RUN-ME-140): a customer rung from
   both of a person's phones is then one customer. Where nobody does, or that file is not run, it is the function as it was (db/RUN-ME-042 / 088), and the one line adds both up.
   A function said to be missing is not asked for again for five minutes, so a book that has not run the file pays one failed journey, not one a report. */
const reportSameMissing = new WeakMap();
const REPORT_SAME_MISSING_MS = 5 * 60 * 1000;
async function reportRollup_(db, args, same) {
  if (Object.keys(same).length && !(Date.now() - (reportSameMissing.get(db) || 0) < REPORT_SAME_MISSING_MS)) {
    const { data, error } = await rpcAll(db, 'call_report_rollup_people', { ...args, p_same: same });
    if (!error && Array.isArray(data)) return data;
    if (/could not find the function|PGRST202|42883|function [^ ]+ does not exist/i.test(String((error && ((error.code || '') + ' ' + (error.message || ''))) || ''))) reportSameMissing.set(db, Date.now());
  }
  const { data, error } = await rpcAll(db, 'call_report_rollup', args);
  return !error && Array.isArray(data) ? data : null;              // [] is a real answer (a quiet window); only an ERROR means the function is not there
}
/* The people who hold two registrations, as the last report found them, so that the next one can ask the database at once instead of waiting for the registrations to be read. Kept a
   minute; a report that finds them changed asks again, so its figures are never those of an older list. */
const reportSameKept = new WeakMap();
const REPORT_SAME_KEEP_MS = 60 * 1000;
async function reportCore(db, scopeTeams, from, to, alwaysUid, nowMs, whoUid, rollupOnly, see) {
  const { fromKey, toKey } = windowOf_(from, to, nowMs);
  let scope = null;
  if (scopeTeams) {
    scope = {};
    (Array.isArray(scopeTeams) ? scopeTeams : String(scopeTeams).split(',')).forEach(t => { const k = K(t); if (k) scope[k] = 1; });
  }
  /* THE COUNTING IS THE DATABASE'S JOB -- the second time this report has been saved from the
     same symptom. The first rescue narrowed select('*') to ten columns, and that bought a
     year; 321 officers calling all week is six figures of rows, and no column diet survives
     that. Every figure below is a count or a sum grouped by day, officer, category and
     outcome, so call_report_rollup (db/RUN-ME-014) does the grouping where the rows live and
     a week crosses the wire as a few thousand grouped rows instead of ~100,000 call rows.

     The row read stays as the fallback, because migrations here are run by hand and the tab
     has to keep working -- limping, as it does today -- between the deploy and the paste. */
  const scopeKeys = scopeTeams && Object.keys(scope || {}).length ? Object.keys(scope) : null;
  let rollup = null;
  const usersP = callUsersAll_(db, nowMs), staffP = staffNamesAsk(db, nowMs);   // HR's registry names each officer's line (staffNamesAsk): one small read, kept a minute, never waited for past its budget
  const linesP = Promise.all([usersP, staffP]).then(([u, st]) => linesOf_(u, st));
  linesP.catch(() => {});                                                       // a failed read is reported by the wait below, never as an unhandled rejection
  const keptAt = reportSameKept.get(db);
  const kept = keptAt && nowMs >= keptAt.at && nowMs - keptAt.at < REPORT_SAME_KEEP_MS ? keptAt.same : null;
  const [users0, teamRows] = await Promise.all([
    usersP,
    readTeamsAll(db),
    (async () => {
      const args = { p_from: fromKey, p_to: toKey, p_teams: scopeKeys };
      rollup = await reportRollup_(db, args, kept || (await linesP).same);
      const { same } = await linesP;
      reportSameKept.set(db, { at: nowMs, same });
      if (kept && !sameMap_(kept, same)) rollup = await reportRollup_(db, args, same);   // somebody signed in on another phone since the last report
    })(),
    staffP,
  ]);
  const { rule, cur, same } = await linesP;
  let logs = [], rowMin = CALL_MIN_SECS_DEFAULT;
  /* `rollupOnly` is the role averages' company-wide pass (role-reach.js): where the grouped answer is missing or failed it is NOT made from the call rows, which for
     every team of the company is the whole call log of the window. It gives up (the caller keeps no reading and does not ask again for a minute). */
  if (!rollup && rollupOnly) throw new Error('the grouped answer is not available');
  if (!rollup) {
    /* The row road counts "reached" itself, so it reads the minimum seconds: ONE read of one settings row, made only here, where the
       database function is not installed -- not the state of the live book, where the function reads the same cell itself. */
    rowMin = await settingGet(db, 'CALL_MIN_SECS').then(callMinSecsOf, () => CALL_MIN_SECS_DEFAULT);
    /* Scoped at the database. A leader over one team read every call the whole company made
       in the window and discarded the rest here -- on the table that grows fastest of all.
       AND ONLY THE COLUMNS THE REPORT READS: the hash id, direction, call_time, match_type,
       customer and synced_at were most of the bytes on the wire and no figure touches them. */
    logs = await fetchAll(() => {
      let q = db.from('call_logs')
        .select('user_id, team, officer, call_date, duration, portfolio, category, outcome, ref, phone')
        .gte('call_date', fromKey).lte('call_date', toKey);
      if (scopeKeys) q = q.in('team', scopeKeys);
      return q;
    });
  }
  // Report by each officer's CURRENT team/name, not the snapshot taken when the call synced --
  // a reassignment must not strand old calls under a team nobody is scoped to see anymore.
  /* AND THE NAME IS HR'S, FOR WHOEVER SIGNED IN BY STAFF ID (the note above staffNamesAsk). cur[uid] (linesOf_) is what the report says of one registration: the line it lands on
     (key), and that line's name, team, role and number. One person's registrations are ONE line: an officer's by the staff ID HR holds ('S:' + staff ID), a leader's by the access
     code's name ('L:' + name, as the Presentation adds them up). Every other officer's row lands on its team's old-registrations line ('X:' + team), and a lost phone's row, and
     every row of a book where the rule cannot be applied, is its own line under its stored name ('U:' + uid). */
  const ruleOn = rule.on, colMissing = rule.colMissing;
  const alwaysId = alwaysUid == null ? null : String(alwaysUid);
  const alwaysKey = alwaysId && cur[alwaysId] ? cur[alwaysId].key : null;
  // The viewer's own line: this phone's registration, and any other phone of theirs (one line), whatever team it stands on
  const mine = (uid, c) => alwaysId != null && (uid === alwaysId || (!!alwaysKey && !!c && c.key === alwaysKey));
  const { posOf } = buildLeaderMaps(teamRows);
  const teamBranch = new Map(teamRows.map(t => [K(t.team), t.branch || null]));
  /* The team's MANAGER, as Teams & Staff names them (a cell that names nobody -- a dash, N/A, "NO MANAGER" -- is nobody: leaderCell, the one reading of a role cell). The Call Reports
     tab's By team table shows it where it showed the branch (the owner, 1 Dec 2026). From the teams this report already read: no read added. */
  const teamManager = new Map(teamRows.map(t => [K(t.team), leaderCell(t.manager) || null]));
  /* A viewer who is not given the Manager level is not told who a team's manager is either (the owner, 12 Dec 2026, Part 272): the cell names a person of that level, so it is
     left blank for them unless the manager is the viewer. Nothing else about the table changes. */
  if (see && see.allow && !see.allow.has('MANAGER')) for (const [k, m] of teamManager) if (m && !(see.selfName && K(m) === see.selfName)) teamManager.set(k, null);
  /* WHO THE VIEWER MAY NOT SEE (`see`: ripotiSeeOf, the phone's leader-only report and the helper's own view of it alone; the company-wide pass of the role averages and the portal's
     Call Reports tab ask for none). A line the viewer is not given is left out of EVERYTHING below, at the walk: the list, the team table, the days, the categories, the
     outcomes and the totals are all built from it, so what is left adds up to its own totals and nothing of a hidden level is in any figure. */
  const hide = see && see.allow ? hiddenLinesOf_(see, cur, posOf) : null;
  const hideNobody = !!(see && see.allow && !see.allow.has('OFFICER'));          // a call whose registration is gone is a line with no name or role: an Officer's, as the report reads it

  /* ONE WALK, WHICHEVER ROAD THE ROWS CAME BY. The database's rollup and callRollupRows --
     the same counting in JavaScript, over the row read -- hand back the same three kinds of
     row, so the report is built ONCE from either and the two roads cannot drift. (They used
     to be two loops that had to be kept identical by hand; the agreement test now holds the
     fake database's transcription of RUN-ME-042 to callRollupRows instead.)
       'g' rows: every dial, grouped -- shown as dials, scored nowhere.
       'd' rows: distinct numbers per officer-day and category, their talk time, and how
                 many of those numbers were reached -- THE CALL COUNTING RULE, see above.
       'u' rows: each officer's distinct portfolio customers over the window.
     Each row is reported under the officer's CURRENT team and name, not the snapshot taken
     when the call synced -- a reassignment must not strand old calls under a team nobody is
     scoped to see anymore -- and a leader's OWN calls always count in their OWN report even
     if their home team isn't in scope. */
  const countedUnder = r => (r.user_id != null && same[String(r.user_id)]) || r.user_id;     // one person's phones count once on the row road too
  const { roll, legacy } = legacyRollup_(rollup || callRollupRows(logs, countedUnder, rowMin));
  // Which minimum the reached numbers were counted by; not known for a rollup from before RUN-ME-088 (or before RUN-ME-042).
  const reach = legacy ? { known: false, min: null } : reachOf_(roll);
  const reachedOr = n => (reach.known ? n : null);
  const byDayUser = {}, users = {}, teams = {}, byCategory = {}, byOutcome = {};
  const totals = { dials: 0, calls: 0, duration: 0, otherDuration: 0, portfolio: 0, nonPortfolio: 0, connected: 0, pfCalls: 0, pfDials: 0 };
  const newUser = (c, name, team) => ({ name, team, role: (c && c.role) || '', phone: (c && c.phone) || '', old: !!(c && c.old),
    dials: 0, calls: 0, dur: 0, odur: 0, pf: 0, npf: 0, days: {}, uniqN: 0, expected: 0, defaulter: 0, connected: 0, pfCalls: 0, pfDials: 0, pfExpected: 0, pfDefaulter: 0 });
  for (const g of roll) {
    if (g.kind !== 'g' && g.kind !== 'd') continue;
    const uid = String(g.user_id);
    const c = Object.prototype.hasOwnProperty.call(cur, uid) ? cur[uid] : null;      // null: a call whose registration is gone keeps a line of its own, as before
    const team = c ? c.team : (g.team || '');
    if (scope && !scope[K(team)] && !mine(uid, c)) continue;
    if (hide && (c ? hide.has(c.key) : hideNobody)) continue;
    const key = c ? c.key : 'U:' + uid;
    const day = String(g.day).slice(0, 10), officer = c ? c.name : '';
    const n = num(g.calls), dur = num(g.dur), isPf = !!g.portfolio, cat = g.category;
    const dk = day + '|' + key;
    if (!byDayUser[dk]) byDayUser[dk] = { day, officer, team, dials: 0, calls: 0, dur: 0, odur: 0, pf: 0, npf: 0, pfCalls: 0, pfDials: 0 };
    if (!users[key]) users[key] = newUser(c, officer, team);
    if (!teams[team]) teams[team] = { team, dials: 0, calls: 0, dur: 0, odur: 0, pf: 0, npf: 0, pfCalls: 0, pfDials: 0 };
    if (!byCategory[cat]) byCategory[cat] = { category: cat, dials: 0, calls: 0, dur: 0, connected: 0 };
    const bd = byDayUser[dk], u = users[key], tm = teams[team], bc = byCategory[cat];
    u.days[day] = 1;
    /* THE TWO FIGURES RIPOTI IS COUNTED BY (callRulePfTxt above). callPortfolioFigures is asked ONE ROW AT A TIME, so that this report's own rules (the officer's CURRENT team, the
       scope) decide where a row lands while the counting itself stays the one definition the HOPE Calls slide reads: a 'g' row of a portfolio number adds its dials, a 'd' row of
       portfolio numbers adds how many of them were spoken to. */
    const pfig = callPortfolioFigures([g]);
    totals.pfDials += pfig.pfDials; u.pfDials += pfig.pfDials; tm.pfDials += pfig.pfDials; bd.pfDials += pfig.pfDials;
    totals.pfCalls += pfig.pfCalls; u.pfCalls += pfig.pfCalls; tm.pfCalls += pfig.pfCalls; bd.pfCalls += pfig.pfCalls;
    if (cat === 'EXPECTED') u.pfExpected += pfig.pfCalls; else if (cat === 'DEFAULTER') u.pfDefaulter += pfig.pfCalls;
    if (g.kind === 'g') {
      totals.dials += n; bd.dials += n; u.dials += n; tm.dials += n; bc.dials += n;
      const outc = g.outcome;
      if (!byOutcome[outc]) byOutcome[outc] = { outcome: outc, dials: 0, dur: 0, pfDials: 0, pfDur: 0 };
      byOutcome[outc].dials += n; byOutcome[outc].dur += dur;
      // The Call Reports tab counts portfolio dials (Majaribio) and their talk on this board, as on the rest (23 Dec 2026).
      byOutcome[outc].pfDials += pfig.pfDials; if (isPf) byOutcome[outc].pfDur += dur;
      continue;
    }
    // A number rung that day, counted once; its talk time lands on the side the number is on.
    const reached = num(g.uniq);
    totals.calls += n; bd.calls += n; u.calls += n; tm.calls += n; bc.calls += n;
    bc.dur += dur; bc.connected += reached; u.connected += reached; totals.connected += reached;
    if (isPf) {
      totals.portfolio += n; totals.duration += dur;
      bd.pf += n; bd.dur += dur; u.pf += n; u.dur += dur; tm.pf += n; tm.dur += dur;
      if (cat === 'EXPECTED') u.expected += n; else if (cat === 'DEFAULTER') u.defaulter += n;
    } else {
      totals.nonPortfolio += n; totals.otherDuration += dur;
      bd.npf += n; bd.odur += dur; u.npf += n; u.odur += dur; tm.npf += n; tm.odur += dur;
    }
  }
  for (const g of roll) {
    if (g.kind !== 'u') continue;
    const uid = String(g.user_id);
    const key = Object.prototype.hasOwnProperty.call(cur, uid) ? cur[uid].key : 'U:' + uid;
    // One row a registration -- or one a person, where the database counted them as one (db/RUN-ME-140). A line of several rows (a team's old registrations; one person's phones on a
    // book without that file) adds them up, which counts a customer both rang twice: an upper figure.
    if (users[key]) users[key].uniqN += num(g.uniq);
  }
  /* AN OFFICER WHO MADE NO CALLS IS THE POINT OF THIS REPORT.

     Everything above is built from the call log, so somebody who never opened the app all week
     simply did not appear -- and that is the one name a review of underperformance most needs
     to see. A report that quietly omits its worst case is worse than no report.

     So every registered officer in scope is placed on the board, at zero if that is what they
     did. Switched-off accounts are left out: they are not expected to be calling, and listing
     them as zeroes would bury the officers who are. */
  /* WHO IS NOT LISTED AT ZERO SINCE PART 215, and why it is said. An old registration is nobody's name (the note above staffNamesAsk): it is not placed
     here, so the list is the officers who signed in by staff ID, and whoever is missing has not yet. The report SAYS what its names are (namesNote): that
     an unnamed line is old registrations, that nobody in view has signed in yet, or that the staff ID column is not installed. A staff member HR has marked
     Inactive is not expected to be calling either. */
  let named = 0;
  for (const u of users0) {
    const uid = String(u.user_id), c = cur[uid];
    if (u.active === false) continue;
    if (scope && !scope[K(c.team)] && !mine(uid, c)) continue;
    if (c.old) continue;
    if (hide && hide.has(c.key)) continue;
    if (c.s) named++;
    if (users[c.key]) continue;
    if (c.gone) continue;
    if (!String(c.name || '').trim()) continue;
    users[c.key] = newUser(c, c.name, c.team);
  }
  const hasLine = Object.keys(users).some(k => users[k].old);
  const officersInView = ruleOn && users0.some(u => { const c = cur[String(u.user_id)]; return (c.old || c.s) && u.active !== false && !(scope && !scope[K(c.team)] && !mine(String(u.user_id), c)) && !(hide && hide.has(c.key)); });
  const namesNote = namesNoteOf({ colMissing, hasLine, nobody: officersInView && !named });

  const CAT_ORDER = { EXPECTED: 1, DEFAULTER: 2, UNCATEGORIZED: 3, OTHER: 4 };
  const OUT_ORDER = { CONNECTED: 1, [NO_ANSWER]: 2, MISSED: 3, REJECTED: 4, BLOCKED: 5 };
  const ratioOf = (a, b) => (b ? a / b : 0);
  totals.ratio = ratioOf(totals.portfolio, totals.calls);
  /* SAY IT WHEN THE RANGE REACHES BEFORE WHAT IS KEPT.
       "please always autodelete call logs by keeping only last week and current [2]"
     The retention is the owner's choice and it is the right one -- call_logs was 977,000 rows
     after a month on the table the phone reads all day. But a leader can still pick any two
     dates on this report, and a range that reaches back further than the log now goes would
     come back as an honest-looking zero: every officer at nought calls, which reads as a team
     that did no work rather than as a book that no longer holds it. So the report says which.
     The cut is the Monday of LAST week, matching prune_call_logs. */
  const keepFrom = addDaysKey(weekMondayKey(nowMs), -7);
  const prunedNote = fromKey < keepFrom
    ? 'Kumbukumbu za simu huhifadhiwa kwa wiki hii na iliyopita tu — kabla ya '
      + keepFrom + ' hazipo tena. / Call records are kept for this week and last week only; '
      + 'anything before ' + keepFrom + ' has been cleared, so this range is short rather than quiet.'
    : null;
  return {
    from: fromKey, to: toKey,
    keepFrom,
    ...(prunedNote ? { prunedNote } : {}),
    // What the report says of its own names (Part 215): what the old-registrations line is, that nobody in view has signed in by staff ID yet, or that the
    // staff ID column is not installed. Absent when there is nothing to say.
    ...(namesNote ? { namesNote } : {}),
    // Said only when officers are listed by the staff ID they signed in with (absent on a book with no registry or no staff ID column, whose answer is
    // exactly what it was): a reader that looks a person up by name then takes an officer's name from this report, never from a registration.
    ...(ruleOn ? { staffIdRule: true } : {}),
    // Asked by the helper alone (never by a page): how this report names ONE registration, so that a person's own line is found by who they are and not by a spelling.
    ...(whoUid && Object.prototype.hasOwnProperty.call(cur, String(whoUid)) ? { who: { name: cur[String(whoUid)].name, old: !!cur[String(whoUid)].old } } : {}),
    // The rule, said on the screen; and said to be MISSING where the database is behind it.
    rule: callRuleTxt(reach),
    ...(legacy ? { ruleNote: RULE_NOTE } : !reach.known ? { ruleNote: REACH_NOTE } : {}),
    // The same for the phone's Ripoti, which counts customers talked to (callRulePfTxt): its rule in words, and its note where the spoken-to figures are not known.
    rulePf: callRulePfTxt(reach),
    ...(!reach.known ? { ruleNotePf: PF_CALLS_NOTE } : {}),
    // The officers' stars (handbook Part 216): said here, on the screen a leader reads the officers' day on, when this process already knows that
    // the average they are measured against is not installed (db/RUN-ME-103). Nothing is asked for it: no read, on any road of the report.
    ...(officersReachMissing(db, todayKey(nowMs)) ? { starsNote: REACH_MISSING_NOTE } : {}),
    // Whether the reached figures are the rule's (false: they are null and ruleNote says which file to run), and the minimum
    // seconds they were counted by (null in a window with no call).
    reachKnown: reach.known, reachMin: reach.min,
    byDay: Object.keys(byDayUser).sort().map(k => ({ ...byDayUser[k], pfCalls: reachedOr(byDayUser[k].pfCalls) })),
    users: Object.keys(users).sort((a, b) => users[a].name < users[b].name ? -1 : users[a].name > users[b].name ? 1 : 0).map(k => {
      const u = users[k];
      /* The phone each officer REGISTERED with rides along, so the board that shows a name
         at zero can also ring that name -- the whole reason a supervisor is looking at it. */
      return { name: u.name, team: u.team, branch: teamBranch.get(K(u.team)) || null, position: positionOf(posOf, u.name, u.role), phone: u.phone || '',
        dials: u.dials, calls: u.calls, duration: u.dur, otherDuration: u.odur,
        portfolio: u.pf, nonPortfolio: u.npf, ratio: ratioOf(u.pf, u.calls),
        uniqCustomers: u.uniqN, days: Object.keys(u.days).length,
        expected: u.expected, defaulter: u.defaulter, connected: reachedOr(u.connected), connectRatio: reachedOr(ratioOf(u.connected, u.calls)),
        // Ripoti's own figures: portfolio numbers spoken to (null where not known), their split by list, and every portfolio dial
        pfCalls: reachedOr(u.pfCalls), pfDials: u.pfDials, pfExpected: reachedOr(u.pfExpected), pfDefaulter: reachedOr(u.pfDefaulter),
        // a team's old-registrations line says that it is one (Part 215): it is not a person, and a reader that counts officers leaves it out
        ...(u.old ? { old: true } : {}) };
    }),
    teams: Object.keys(teams).sort().map(k => { const t = teams[k]; return { team: t.team, branch: teamBranch.get(K(t.team)) || null, manager: teamManager.get(K(t.team)) || null, dials: t.dials, calls: t.calls, duration: t.dur, otherDuration: t.odur, portfolio: t.pf, nonPortfolio: t.npf, ratio: ratioOf(t.pf, t.calls), pfCalls: reachedOr(t.pfCalls), pfDials: t.pfDials }; }),
    byCategory: Object.keys(byCategory).sort((a, b) => (CAT_ORDER[a] || 9) - (CAT_ORDER[b] || 9)).map(k => { const c = byCategory[k]; return { category: c.category, dials: c.dials, calls: c.calls, duration: c.dur, connected: reachedOr(c.connected), connectRatio: reachedOr(ratioOf(c.connected, c.calls)) }; }),
    // Outcomes belong to dials: the same number can be missed four times and reached once.
    byOutcome: Object.keys(byOutcome).sort((a, b) => (OUT_ORDER[a] || 9) - (OUT_ORDER[b] || 9)).map(k => { const o = byOutcome[k]; return { outcome: o.outcome, dials: o.dials, duration: o.dur, pfDials: o.pfDials, pfDuration: o.pfDur }; }),
    totals: { ...totals, connected: reachedOr(totals.connected), pfCalls: reachedOr(totals.pfCalls) },
  };
}
/** A lost phone's line is nobody's work: it is neither part of a role's average nor ever marked. */
const lostLine_ = u => isLostRole(u && u.position);
async function report(db, [dev, from, to, team, leader, zone], nowMs) {
  const cu = await userByDeviceSoft(db, dev);
  if (!cu) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
  lostStop_(cu);                                          // the report lists the handset's own row, name and all: a lost phone is not shown it
  if (!cu.is_leader) throw new Error('Leader access only.');
  /* WHO SEES WHOSE LINE (the owner, 12 Dec 2026; ripoti-view.js says the rule and what it costs). THE READ ADDED TO /api/call, AND WHY: ONE small read of one settings row
     (the rule the owner types), asked for only here, by a leader's tap on Ripoti (never an officer's handset, a list, the sync, the boot, the bell or an upload), started now
     so that it runs beside the reads below, kept a minute for the whole process, shared while in flight, waited for 1.5 seconds at most, and the owner's two lists when it
     cannot be had. */
  const ruleP = ripotiRuleAsk(db, nowMs);
  const teamRows = await readTeamsAll(db);
  const { teamsOf, posOf } = buildLeaderMaps(teamRows);
  const live = Object.keys(teamsOf[K(cu.name)] || {});
  /* THE ACCESS CODE'S TEAMS FIRST -- as the code reads NOW (leaderTeamsLive_), not the copy
     registration stored -- and the sheet's only for a leader whose code names none. The
     owner's rule is that the code's teams are the ones that count ("the teams i set in access
     codes are the ones correct"). This read the sheet FIRST and the code only when the sheet
     named nobody, which is the same fault the portal's report had -- see reportCoreForPortal.
     A code that says ALL, or a leader registered without one, still reads the sheet's teams as
     before. Registry spellings, so the Team dropdown says Tunduru the way the book does. */
  const lt = await leaderTeamsLive_(db, cu, nowMs);
  // The levels this leader may see (null: all of them), asked after the scope's own read of the access codes so that the administrator test is the same kept reading
  const see = await ripotiSeeOf(db, cu, nowMs, { rule: await ruleP, posOf });
  const explicit = lt && lt.length && !lt.some(t => K(t) === 'ALL') ? registrySpellings(lt, teamRows) : null;
  /* AN ALL CODE IS ALL, here as on the lists. The sheet used to NARROW an all-teams leader's
     report to the teams it named them on, so the same handset showed the whole book on its
     lists and a slice of it on Ripoti. The code decides on every screen; the sheet's teams
     are no longer a scope on this one. */
  const full = explicit;

  // The list that fills the Team dropdown on the phone: every team this leader is allowed to
  // look at. A leader who sees ALL gets every team on the books; anyone else gets only theirs.
  // It is built from the leader's PERMISSION, not from who happened to make calls this week --
  // a team with a quiet week must still be pickable, otherwise it looks like it disappeared.
  const choices = (full ? full : teamRows.map(r => r.team))
    .map(t => String(t || '').trim()).filter(Boolean)
    .filter((t, i, a) => a.findIndex(x => K(x) === K(t)) === i)
    .sort();

  /* THE ZONE DROPDOWN (the owner, 22 Dec 2026: "add zone, so there is timu, zone and usetype" ... "i sometime need to check perfromance per zone of a gmo").
     A zone is the ONE rule's (teamsZoned: a team's zone is its GMO's), asked over EVERY team of the book so that a GMO's other teams can give the zone,
     and then cut to the teams this leader may see: the list holds only the zones of their own teams. No read: it is the teams already read above. */
  const zonesOfTeam = new Map();                                   // K(team) -> the zones its rows carry
  for (const t of teamsZoned(teamRows)) {
    const z = K(t && t.zone).replace(/\s+/g, ' ');
    if (!z) continue;
    if (!zonesOfTeam.has(K(t.team))) zonesOfTeam.set(K(t.team), new Set());
    zonesOfTeam.get(K(t.team)).add(z);
  }
  const zoneChoices = [...new Set(choices.flatMap(t => [...(zonesOfTeam.get(K(t)) || [])]))].sort();
  // A zone nobody offered this leader is ignored, as an unrecognised team or leader is
  const wantZone = K(zone).replace(/\s+/g, ' ');
  const zonePicked = zoneChoices.find(z => z === wantZone) || '';
  const inZone = t => !zonePicked || !!(zonesOfTeam.get(K(t)) || new Set()).has(zonePicked);

  /* SORTING BY A LEADER, ON THE PHONE TOO.

       "Add leader drop down after team selection in Ripoti, so if I choose leader from a
        dropdown of present system leaders eg Catherine then the below calls appear of
        catherine's teams and leaders too"

     The portal has had this since the same request was made about it; Ripoti was left with the
     team dropdown alone, so answering "how is Catherine's book doing" on a handset meant picking
     her teams out of a forty-line list one at a time and adding them up by hand.

     A leader holds several teams, so naming one resolves to exactly those -- and everybody
     working under them, other leaders included, comes back together because the report is built
     from the teams rather than from the person.

     NARROWED BY WHAT THE CALLER MAY SEE, NEVER WIDENED. Choosing a leader whose teams overlap
     yours shows the overlap; choosing one whose teams you hold none of shows nothing rather than
     showing you somebody else's book. A leader filter must not become a way round team scoping,
     and on the phone that matters more, not less. */
  const wantLead = String(leader == null ? '' : leader).trim();
  /* A leader of a level this viewer is not given (ripoti-view.js) is not a leader they may choose either: the name is ignored, as an unrecognised one is, so that choosing
     one cannot be asked whether somebody is there, and the answer never repeats the name. */
  const leadName = (wantLead && Object.keys(teamsOf).find(n => K(n) === K(wantLead) && (!see || n === see.selfName || see.allow.has(levelOf(positionOf(posOf, n, '')))))) || '';
  let scope = full;
  if (leadName) {
    const theirs = Object.keys(teamsOf[K(leadName)] || {});
    scope = scope ? theirs.filter(t => scope.some(s => K(s) === K(t))) : theirs;
  }
  // A zone narrows what is being looked at to the teams of that zone, inside whatever the scope already is -- never wider
  if (zonePicked) scope = (scope || choices).filter(inZone);

  // A team picked in the dropdown narrows the scope further, but only to a team they could
  // already see. An unrecognised or out-of-scope name is ignored rather than obeyed, so the
  // dropdown can never be used to read a team the leader has no business reading -- and with a
  // leader chosen, "in scope" means inside THAT leader's teams as well.
  const want = String(team == null ? '' : team).trim();
  // ... and a team outside the zone chosen is not applied (nor shown as chosen): the phone's own list of teams is already the zone's
  const picked = want && choices.find(t => K(t) === K(want) && inZone(t)) || '';
  if (picked && (!scope || scope.some(t => K(t) === K(picked)))) scope = [picked];

  /* While looking at somebody else's book, the leader's own calls stay out of it unless their
     own team is inside what is being looked at. Otherwise a manager filtering to Catherine
     would see their own Team A calls mixed in and read them as hers. */
  const filtered = !!(picked || leadName || zonePicked);
  const alwaysUid = !filtered ? cu.user_id
    : ((scope && scope.some(t => K(t) === K(cu.team))) ? cu.user_id : null);

  /* RED ROLES (the owner, 22 Dec 2026; role-reach.js says what is measured and what it costs). A report that holds EVERY team is the company's own: the
     averages of each role are made from its lines, with nothing asked and nothing read. A report that holds fewer teams is measured by the company's averages
     for the same days, asked of the process's kept reading, started BESIDE the report's own reads and waited for only after them, for two seconds at most. */
  const win = windowOf_(from, to, nowMs), winKey = win.fromKey + '|' + win.toKey;
  /* A report that holds every team AND every level is the company's own. One that leaves a level out (the rule above) is measured by the company's averages like one that
     holds fewer teams: the company's, never those of the lines it was given, and the company pass is made with no level left out. */
  const own = scope == null && !see;
  const begun = own ? null
    : roleBaselineBegin(db, winKey, nowMs, async () => roleAverages((await reportCore(db, null, win.fromKey, win.toKey, null, nowMs, null, true)).users, lostLine_));
  const out = await reportCore(db, scope, from, to, alwaysUid, nowMs, null, false, see);
  out.ok = true;
  if (see) out.viewNote = see.note;          // what this leader is shown, in both languages (never a person)
  /* A GMO'S LINE NAMES THEIR ZONE (the owner, 23 Dec 2026: "At gmo name list in ripoti, you put name, team and role instead or name, zone and role"): a GMO runs a
     zone, so one team under the name said the wrong thing. The zone is the one the portal writes beside a name at sign-in (zone.js: the teams that name the person,
     else the registered team's; NO ZONE SET where there is none). No read: the teams above. */
  for (const u of out.users) {
    if (levelOf(u.position) !== 'GMO') continue;
    const named = zonesOfUser({ name: u.name, teams: null }, teamRows);
    u.zone = zoneLabel(named.length ? named : zonesOfUser({ name: u.name, teams: [u.team] }, teamRows)) || 'NO ZONE SET';
  }
  if (out.reachKnown !== false) {          // where the database is behind the counting rule nobody's Simu is known and the report already says which file to run
    const avgs = own ? roleAverages(out.users, lostLine_) : await roleBaselineEnd(begun);
    if (own && avgs) roleKeep(db, winKey, nowMs, avgs);
    if (avgs) { markLow(out.users, avgs, lostLine_); out.roleAvg = legendOf(out.users, avgs, lostLine_); }
    else out.roleNote = ROLE_NOTE;
  }
  out.teamChoices = zonePicked ? choices.filter(inZone) : choices;          // a zone chosen: the team list is that zone's teams
  out.team = picked;
  out.zoneChoices = zoneChoices;
  out.zoneGmos = zoneGmos(teamRows, zoneChoices);                        // the words of the list name each zone's GMO, as the HR one does (no read: the teams above)
  out.zone = zonePicked;
  /* Only the leaders this person may actually look at -- somebody holding four teams should not
     be handed a dropdown of forty names, thirty-six of which answer "nothing". Built from the
     same map the scoping uses, so the list and the rule can never disagree. */
  const mine = full ? new Set(full.map(K)) : null;
  out.leaderChoices = Object.keys(teamsOf)
    .filter(n => !mine || Object.keys(teamsOf[n]).some(t => mine.has(K(t))))
    .filter(n => !see || n === see.selfName || see.allow.has(levelOf(positionOf(posOf, n, ''))))          // a level this leader is not given is not offered to pick either
    .sort()
    .map(n => ({ name: n, position: positionOf(posOf, n, ''), teams: Object.keys(teamsOf[n]).length }));
  out.leader = leadName;
  out.debugScope = scope || 'ALL';
  out.debugHomeTeam = cu.team || '';
  return out;
}

/** The same report, reached from the PORTAL instead of a registered device: scope comes from
    the access code's own teams (widened by any teams that person leads live off the teams
    role columns), optionally narrowed to one team the caller may already see. Port of
    api_callReportPortal -- one report implementation for both front ends. */
export async function reportCoreForPortal(db, user, { from, to, team, leader, user: user_ } = {}, nowMs = Date.now(), inner) {
  const teamRows = await readTeamsAll(db);
  const { teamsOf, posOf } = buildLeaderMaps(teamRows);
  /* THE CODE'S TEAMS ARE THE SCOPE. NOT THE SHEET'S.
       "CATHERINE GODLOVE / RECOVERY / MBALIZI, MPANDA B, KARATU, ... / CATHERINE27 is seeing
        other teams not assigned to CATHERINE27"
     This took the teams the leaders sheet names the person on and used those INSTEAD of the
     access code's list whenever the sheet named them anywhere -- so a recovery officer whose
     code carries ten teams read the calls of every team the sheet had ever filed under her
     name. The owner's rule, written down once already for the handset strip ("the teams i set
     in access codes are the ones correct", test/speed.test.mjs), holds here too: the code
     decides, the sheet never widens it. A code with no teams is ALL, as everywhere. The sheet
     still answers the leader filter below, narrowed to what the caller may see. */
  let scope = user.teams;                                      // null stays null = ALL

  /* SORTING BY A LEADER, NOT ONLY BY A TEAM.
     "at Ripoti not only sorting teams we should also be able to sort by any leaders and their
      teams will show e.g sorting a pmo recovery then the pmo and other call app users of their
      intermatching teams appear"

     A leader holds several teams, and the question somebody actually asks is "how is this
     person's book doing" -- which meant picking their teams out of a forty-line dropdown one at
     a time and adding the answers up by hand. Naming the leader resolves to exactly the teams
     they hold, so every officer working under them appears together.

     NARROWED BY WHAT THE CALLER MAY SEE, never widened. Choosing a leader whose teams overlap
     yours shows the overlap; choosing one whose teams you hold none of shows nothing rather
     than showing you somebody else's book. A leader filter must not become a way round team
     scoping. */
  const wantLead = String(leader || '').trim();
  if (wantLead) {
    const theirs = Object.keys(teamsOf[K(wantLead)] || {});
    scope = scope ? theirs.filter(t => scope.some(s => K(s) === K(t))) : theirs;
  }

  const want = String(team || '').trim();
  if (want) {
    const allowed = !scope || scope.some(t => K(t) === K(want));
    if (allowed) scope = [want];                               // not allowed -> keep their normal scope
  }
  /* `inner` is the server's own (the helper's own-calls view): NEVER the browser's arguments, which are the third parameter and are not read for it. It names
     one registration whose line the answer then points at (out.who), so that a person's own figures are found by who they are, not by a spelling. */
  const out = await reportCore(db, scope, from, to, null, nowMs, inner && inner.whoUid ? String(inner.whoUid) : null, false, inner && inner.see ? inner.see : null);

  /* SORTING BY A USER, AND GETTING THEIR TEAMS' USERS WITH THEM.
     "sort call ripoti by user and their assigned teams' users"

     A leader narrows to the teams they HOLD. This narrows to the teams one person WORKS -- and
     then shows everybody on those teams, not that person alone. Which is the question a
     supervisor actually asks: not "how did Juma do" but "how is Juma's patch doing", and the
     answer is meaningless without the officers beside him.

     Applied to the built report rather than to the scope, because the officer's own team comes
     from the report itself -- resolving it beforehand would mean reading call_users twice and
     risking two answers about which team somebody is on. */
  const wantUser = String(user_ || '').trim();
  if (wantUser) {
    /* =====================================================================================
       A PERSON'S TEAMS ARE THE TEAMS THEY HOLD, NOT THE TEAMS THEIR CALLS LANDED ON.

         "teams - loaded single team ... it loaded just dodoma for Betty instead of all her
          assigned teams"

       This built the set from the report's OWN rows -- the teams a call happened to be filed
       under during the window asked for. A call is stamped with the officer's home team at the
       moment it syncs, so somebody who leads eleven teams and whose own calls all landed on
       Dodoma resolved to Dodoma, and the report about her book showed a eleventh of it.

       Her book is what she HOLDS, and the system already knows it in two places: the teams
       table's role columns (a leader named in gmo/manager/recovery/credit/... on a team holds
       that team) and her own registration -- the home team, plus the teams her access code
       carries if she signed in as a leader.

       All three are taken together. The call-derived teams stay in the union rather than being
       replaced by it: somebody who worked a team they do not formally hold still worked it, and
       dropping that would be a different way of showing less than the truth. */
    const held = new Set();
    Object.keys(teamsOf[K(wantUser)] || {}).forEach(t => { const k = K(t); if (k) held.add(k); });
    /* One small read, by name, for the registration. `ilike` because a name typed into a search
       box is not going to match the stored capitalisation, and this is the same person either
       way. */
    const reg = await fetchAll(() => db.from('call_users')
      .select('team, leader_teams, is_leader').ilike('name', wantUser));
    for (const r of (reg || [])) {
      // Where officers are listed by their staff ID (Part 215), the name an officer's registration carries is nobody's name: an officer is found by
      // the report's own line below, and a registration answers a search by name only for a leader, whose name is still their access code's.
      if (out.staffIdRule && !r.is_leader) continue;
      const k = K(r.team); if (k) held.add(k);
      for (const t of (r.leader_teams || [])) { const x = K(t); if (x && x !== 'ALL') held.add(x); }
    }
    const theirTeams = new Set(held);
    (out.byDay || []).filter(r => K(r.officer) === K(wantUser))
      .forEach(r => { const k = K(r.team); if (k) theirTeams.add(k); });
    // The report's own line for that name too: since Part 215 an officer is named as HR's registry names them, which need not be the spelling their
    // registration still carries, so the read by name above can come back empty for somebody the report lists (at zero, with no day's row to find them by).
    (out.users || []).filter(r => !r.old && K(r.name) === K(wantUser))
      .forEach(r => { const k = K(r.team); if (k) theirTeams.add(k); });
    const mate = r => theirTeams.has(K(r.team));
    if (theirTeams.size) {
      out.users = (out.users || []).filter(mate);
      out.byDay = (out.byDay || []).filter(mate);
      out.teams = (out.teams || []).filter(mate);
      out.totals = {};
      for (const f of ['dials', 'calls', 'duration', 'otherDuration', 'portfolio', 'nonPortfolio', 'connected', 'pfCalls', 'pfDials']) {
        out.totals[f] = out.users.reduce((s, u) => s + (u[f] || 0), 0);
      }
      if (out.reachKnown === false) { out.totals.connected = null; out.totals.pfCalls = null; }   // not known for anybody: never a nought that reads as "nobody reached"
      out.totals.ratio = out.totals.calls ? out.totals.portfolio / out.totals.calls : 0;
    }
    out.userTeams = [...theirTeams];
  }
  out.user = wantUser;
  /* Everybody who made a call in the window, so the dropdown offers people the report can
     actually answer for rather than the whole staff list. */
  out.users_ = [...new Set((out.byDay || []).map(r => r.officer).filter(Boolean))].sort();
  out.ok = true;
  out.scope = scope || 'ALL';
  /* Every name the teams table carries in a leader column, with the position they hold, so the
     dropdown can be built from the same map the scoping uses rather than from a second guess
     about who counts as a leader. */
  out.leaders = Object.keys(teamsOf).sort().map(n => ({
    name: n, position: positionOf(posOf, n, ''), teams: Object.keys(teamsOf[n]).length }));
  out.leader = wantLead || '';
  return out;
}

/* ---------- dispatch ---------- */
/** The company's name and logo, with nothing else attached -- the launcher, the sign-in
    screens and the upload page all show the brand before anyone has identified themselves,
    and none of them should have to impersonate a handset to ask for it. One setting feeds
    every surface, so uploading the logo once changes it everywhere. */
async function brand(db) {
  return { brand: (await settingGet(db, 'CALL_BRAND')) || APP.BRAND,
    motto: APP.MOTTO, logo: (await settingGet(db, 'CALL_LOGO_URL')) || '' };
}

/* THE ANNOUNCEMENT, READ BY ANYONE.

   When management puts a notice up it has to reach the SIGN-IN screen, which is exactly the
   place nobody has identified themselves yet -- so this cannot sit behind an access code. It
   rides beside api_brand, which is unauthenticated for the same reason.

   That is a deliberate decision with a cost: whatever is posted here is readable by anybody
   who can reach the site. It is a company noticeboard, not a private message, and the save
   side says so in as many words.

   `ts` is the whole point of the shape. A phone polls this; an image does not. So the poll
   carries a version stamp and the image only comes down when that stamp changes.

   AS BUILT (read on 2 Dec 2026: handbook Part 196, addendum 1) neither half of that is so yet. No phone polls this: the portal page alone
   asks, after sign-in. And the answer carries the text AND the picture every time it is asked: the page compares `ts` with what the person
   has already waved away only after the whole answer has arrived. With a text-only notice that is a few hundred bytes; with a picture it is
   the whole picture at every opening of the portal and every return to its tab. Not changed here (it is this door, so the owner's word
   first): the cure is the caller saying which `ts` it already holds. */
async function announcement(db) {
  const rows = await fetchAll(() => db.from('announcement').select('*'));
  const a = rows[0];
  if (!a || !a.is_on) return { on: false, ts: 0 };
  const ts = Date.parse(a.updated_at || '') || 0;
  return { on: true, ts, text: String(a.text || ''), image: String(a.image_url || '') };
}

/* =====================================================================================
   HOPE LIVE IS GONE (handbook Part 185).

     "Kill the "hope live thing" better take a monthly strip of performance sales, early col, col and rec at notification bar"
       -- the owner, 1 Dec 2026

   HOPE Live was a page left open on a wall or a phone (/live) that asked this door for six figures every two minutes with a code and
   no sign-in. The page, its manifest and the figures' door are removed; /live shows the launcher. What is left here is the LAST ANSWER
   for a wall that was opened before the removal and is still running its old page: that page repaints only on an answer that says
   `ok` (anything else it ignores and keeps its old figures up, with a dot that ages), so the door says `ok` with NO figure, and the
   old page draws six dashes under the words below. It reads NOTHING: no code is looked up, no setting, no figure, and what it answers
   is the same for everybody, whatever it is handed (so there is nothing here for the open/closed switch, the link rule or a lost
   phone's rule to guard). Any time after the walls have been reloaded it can be deleted with its test; the calendar says January 2027. */
export const LIVE_GONE = Object.freeze({
  ok: true, gone: true, who: '',
  brand: 'HOPE Live imeondolewa / removed',
  scope: 'Fungua HOPE PMO, kichupo cha Presentation. / Open HOPE PMO, the Presentation tab.',
});
async function liveGone_() { return { ...LIVE_GONE }; }
// Kept under its old name because some forty tests call it to "forget the figures": the figures have ONE cache, summaryCache (the phone's top strip).
export function _clearWidgetCache() { summaryCache.clear(); }   // tests only

/* =====================================================================================
   THE CUSTOMER'S OWN VIEW. Third door into this system, beside Leaders and Officers.

   A customer types their reference number and sees their own loan. Nothing else: not a list,
   not a search, not another customer, not a total. One ref in, one loan out.

   WHAT IT DELIBERATELY DOES NOT RETURN, and why it matters:
   A reference number is the only thing being asked for, and refs are short and sequential --
   somebody who tries ten thousand of them gets ten thousand answers. That is tolerable when
   each answer is "your own balance", which the customer already knows, and NOT tolerable when
   each answer is a name attached to a working phone number. So no phone number, no guarantor
   name, no guarantor phone, ever, on this door. Whoever is holding the ref already knows the
   customer's number; printing it back only helps somebody who does not.

   The name IS returned, because without it a customer cannot tell whether they typed their own
   ref or their neighbour's, which is the one mistake this screen must not let pass quietly.

   HARDENING, when the operation wants it: set CUSTOMER_LOGIN_VERIFY to 'phone4' and the
   customer must also give the last four digits of the phone on their file. That turns
   guessing a ref into guessing a ref AND four digits, and the customer types four more
   characters. Off by default, because the ask was a reference number and nothing more. */
function last4_(s) { const d = String(s == null ? '' : s).replace(/\D/g, ''); return d.slice(-4); }
async function customerLookup(db, [ref, verify], nowMs) {
  const key = String(ref == null ? '' : ref).trim();
  if (!key) return { ok: false, error: 'NO_REF' };

  // The customer's own row, wherever it is freshest. Their loan lives in the repayment book
  // while it is being collected and in the follow-up book once it falls behind; a customer who
  // has gone quiet must not be told "hakuna taarifa" simply because they stopped being on a
  // daily list.
  const [snaps, fu] = await Promise.all([
    fetchAll(() => db.from('repayment_snapshots').select('*').eq('ref', key)),
    fetchAll(() => db.from('followup_status').select('*').eq('ref', key)),
  ]);
  const latest = snaps.slice().sort((a, b) =>
    String(a.snapshot_date || '').localeCompare(String(b.snapshot_date || ''))
    || String(a.created_at || '').localeCompare(String(b.created_at || '')))
    .filter(r => r.snapshot_type === 'today' || r.snapshot_type === 'initial').pop()
    || snaps[snaps.length - 1] || null;
  const f = fu[0] || null;
  if (!latest && !f) return { ok: false, error: 'NOT_FOUND' };

  const src = latest || f;
  const mode = K(await settingGet(db, 'CUSTOMER_LOGIN_VERIFY') || '');
  if (mode === 'PHONE4') {
    const want = last4_(src.contact);
    // No number on file means nothing to check against. Refusing would lock out the very
    // customers whose records are thinnest, so the ref alone stands in that case.
    if (want && last4_(verify) !== want) return { ok: false, error: 'VERIFY_FAILED' };
  }

  // Their payments, newest first. "Did my payment arrive?" is the question this screen exists
  // to answer, and being able to answer it without phoning an officer is most of the point.
  const paid = await fetchAll(() => db.from('received_payments')
    .select('paid_at, amount_paid, transaction_id').eq('ref_no', key));
  const payments = paid
    .map(p => ({ date: String(p.paid_at || '').slice(0, 10), amount: num(p.amount_paid),
                 receipt: String(p.transaction_id || '') }))
    .filter(p => p.date)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 40);
  /* HOW FAR BACK THIS LIST CAN POSSIBLY GO -- "always auto delete received payments with 2
     weeks lifetime". This screen exists so an officer can answer "did my payment arrive?" for
     a customer standing in front of them, and it has no date range at all: it shows the newest
     forty and nothing else. After the trim, a customer asking about last month gets an empty
     list -- which an officer would reasonably read, and repeat aloud, as "your payment never
     came". That is the worst sentence this system could put in somebody's mouth.
     So the sheet carries the date the book now starts at and can say so instead. */
  const paymentsKeptFrom = addDaysKey(weekMondayKey(nowMs), -7);

  const arrears = num(latest ? latest.arrears : f.arrears);
  return {
    ok: true,
    ref: key,
    name: src.full_name || '',
    team: src.team || '',
    asOf: latest ? String(latest.snapshot_date || '').slice(0, 10) : null,
    loan: {
      dueSummary: latest ? (latest.due_summary || '') : '',    // "4/6" -- paid of target
      installment: num(latest && latest.initial_inst),
      expectedToday: num(latest && latest.payment_expected),
      paidToday: num(latest && latest.todays_payment),
      statusToday: latest ? (latest.todays_status || '') : '',
      balance: num(latest && latest.balance),
      total: num(latest && latest.total_amount),
      arrears,
      disbDate: String((latest && latest.disb_date) || (f && f.disb_date) || '').slice(0, 10) || null,
      lastPayment: String((latest && latest.last_trans_date) || (f && f.last_trans) || '').slice(0, 10) || null,
    },
    behind: arrears > 0,
    // What the officer has already been told, so a customer who has promised a date sees that
    // it was written down -- and does not get chased for something already agreed.
    promise: f && f.promise_date
      ? { date: String(f.promise_date).slice(0, 10), amount: num(f.promise_amt) } : null,
    payments, paymentsKeptFrom,
    // Deliberately absent: contact, guarantor_name, guarantor_contact. See the note above.
  };
}

/** Is this a TEAM code? The launcher's sign-in box only understood portal access codes, so a
    field officer who typed the one code they were given got "Msimbo si sahihi" and stopped --
    when in fact their code was perfectly valid, just for the other door. This says which door
    a code opens, so the launcher can simply take them through it.

    It reveals nothing register() does not: the same code, typed there, already answers the
    same question -- and without a name and a phone number it still hands over nothing. */
async function teamCode(db, [code]) {
  // Matched exactly as register() matches it -- same normalisation, so a code that opens the
  // door there is a code this recognises here, and never the other way round.
  const c = K(String(code == null ? '' : code)).replace(/[^0-9A-Z]/g, '');
  if (!c) return { ok: false };
  const teams = await fetchAll(() => db.from('teams').select('team, team_code'));
  const hit = teams.find(t => K(t.team_code || '').replace(/[^0-9A-Z]/g, '') === c);
  return hit ? { ok: true, team: hit.team } : { ok: false };
}

/** THE GREY "AMEPIGIWA LEO" TICK, ONE DEFINITION: a customer is ticked when anybody's synced call today (longer than the minimum seconds) went to the
    customer's own number or to the guarantor's. Never to a number recorded under "Ana namba nyingine". The phone's lists draw it and the bell's promise
    reminder (promiseSkipsToday) asks it, so the two cannot disagree about who was called. */
export const calledHit_ = (called, a, b) => !!(called[pnorm(a)] || called[pnorm(b)]);

/* THE BELL'S PROMISE REMINDER, WHO NEEDS NONE (handbook Part 161).

     "At notification bell: Default Customers with today's date promise, no recovery and no "amepigiwa leo" must always repeat the same promise
      notification after every 3 hrs."                                                                    -- the owner, 25 Nov 2026

   notifCore (notify.js) repeats a promise due today every three hours while nobody has acted on it. Whether anybody has is asked HERE, once, for all of
   today's open promises of the reader: a customer is done with when

     - they were SPOKEN TO today: the tick the phone's lists draw (calledHit_: their own number or the guarantor's, any officer, longer than the
       minimum seconds), or
     - MONEY WAS TYPED for them today: a payment on the Iliyonasia register (Miamala) against their ref, in any of its four books, netting above nothing.

   Two things the bell cannot see, said plainly: a payment made today that nobody has typed and the loan system has not yet shown (the day's later file
   comes in the evening), and a call made from a phone that has not synced. The officer's own word closes a promise the moment they log another status
   (that clears the promise date: addComment), and the evening file closes it when the customer reads cleared.

   COST (CLAUDE.md section 1): nothing when the reader has no promise due today (notifCore does not ask). Otherwise the day's called-numbers set, which
   every list already asks and keeps thirty seconds, shared while in flight, and the Iliyonasia register, kept and budgeted as everywhere on this path:
   no new kind of read, and at most one wait of PROMISE_CHECK_BUDGET_MS. An answer that does not come in time, or fails, is null: NOBODY IS REMINDED
   (the bell as it was before), never a reminder that was not checked. Answers a Set of refs, or null. */
const PROMISE_CHECK_BUDGET_MS = 800;
export async function promiseSkipsToday(db, user, rows, nowMs) {
  const day = todayKey(nowMs);
  try {
    const [called, adj] = await Promise.all([
      adminWithin_(calledTodaySet(db, nowMs), PROMISE_CHECK_BUDGET_MS, null),
      adjReceived_(db, user, { from: day, to: day, budgetMs: PROMISE_CHECK_BUDGET_MS, leftOut: false }),         // null: the register is not there, or not in time: the decks are all there is
    ]);
    if (!called) return null;
    const typed = new Set();
    if (adj) for (const target of ADJ_ALL_TARGETS) for (const c of adj.refCells(target)) if (Number(c.amount) > 0) typed.add(String(c.ref == null ? '' : c.ref).trim());
    const skip = new Set();
    for (const r of rows || []) {
      const ref = String(r.ref == null ? '' : r.ref).trim();
      if (calledHit_(called, r.contact, r.guarantor_contact) || typed.has(ref)) skip.add(ref);
    }
    return skip;
  } catch (e) { return null; }
}

/* THE BELL, FOR THE FIELD. Same updates as the portal's -- complaints logged at the desk and
   follow-up comments -- scoped to the teams this handset may see, through the SAME
   implementation. An officer had no way to learn that a complaint had been raised against a
   customer on their round except by being telephoned about it.

   "Read up to here" is remembered against the handset's own user id, so an officer marking
   theirs read does not mark anybody else's. */
async function callNotifications(db, [dev], nowMs) {
  const cu = await userByDeviceSoft(db, dev);
  if (!cu) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
  const user = await scopedUser(db, cu, nowMs);
  const d = await notifCore(db, user, notifKeyFor(cu.user_id), nowMs, { skipToday: rows => promiseSkipsToday(db, user, rows, nowMs) });
  return { ok: true, ...d };
}
async function callNotifSeen(db, [dev], nowMs) {
  const cu = await userByDeviceSoft(db, dev);
  if (!cu) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
  return { ok: true, ...(await notifSeenCore(db, notifKeyFor(cu.user_id), nowMs)) };
}

/* THE WAY ACROSS, WITHOUT A SECOND SIGN-IN.
     "when people press the switch the system is re-prompting to enter code yet they already
      logged in for calls"
   The code this handset signed in with is the code the portal signs in with: an officer's
   TEAM code (teams.team_code -- the portal's FIELD OFFICER door), a leader's own ACCESS code
   (the one carrying the name on their account, and only when exactly one does). The phone's
   registered device id is the authority, the same one every other call here rests on; nothing
   is opened that the handset could not already open by typing the code it typed to register. */
async function portalCode(db, [dev], nowMs) {
  const cu = await userByDeviceSoft(db, dev);
  if (!cu) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
  lostStop_(cu);                                          // never handed a code: the one of its own name may be the person's new one
  if (!cu.is_leader) {
    // While everybody signs in with a staff ID (Part 357) the officer's own ID, which this handset's sign-in proved, goes across with the team's code.
    const [rows, rules] = await Promise.all([readTeamsAll(db, nowMs), cu.staff_id ? ownIdRules(db, nowMs) : null]);
    const t = rows.find(r => K(r.team) === K(cu.team));
    return t && t.team_code ? { ok: true, code: joinCred(t.team_code, rules && rules.everyone ? cu.staff_id : ''), kind: 'team' } : { ok: false, error: 'NO_TEAM_CODE' };
  }
  /* A CODE THAT SEVERAL PEOPLE SHARE (own-id.js, handbook Part 334): the portal signs that code in with the person's own staff ID, and this handset's row holds the
     one its sign-in proved. So the pair goes across (joinCred), and the portal does not ask a second time. The staff ID is read off the row this request already
     holds; the Settings row comes through the half-minute memo, asked BESIDE the read below and not after it, and only for a handset that carries a staff ID. A
     handset with none is handed the code alone, and the portal asks. */
  const asked = cu.staff_id ? ownIdRules(db, nowMs) : null;
  const { data, error } = await db.from('access_codes').select('code, name').ilike('name', String(cu.name || '~none~'));
  if (error) throw new Error(error.message);
  const mine = (data || []).filter(c => K(c.name) === K(cu.name));
  if (mine.length !== 1) return { ok: false, error: mine.length ? 'AMBIGUOUS_NAME' : 'NO_CODE' };
  const rules = asked ? await asked : null;
  const own = rules && (rules.everyone || ownIdRole(rules.roles, cu.role)) ? cu.staff_id : '';
  return { ok: true, code: joinCred(mine[0].code, own), kind: 'access' };
}

/* =======================================================================================
   WHERE THE OFFICER IS -- the call app's own position report.

     "A field officer has run with 567k today ... no any field officer appearing there in 300+
      company handsets" / "Not using lock app but callapp"

   The Officer locations screen could see only portal access codes that signed in inside the
   Android shell; the three hundred officers who work the call app all day reported nothing, and
   the phone register holds a few handsets. The call app now sends the phone's last-known fix
   while it is open, and this stores it on the officer's own call_users row.

   READS ADDED TO /api/call: NONE, and nothing is added to sync, boot or any list. This is its
   own request, sent by the page every five minutes at most and only while the app is on screen
   (a fix that has not moved fifty metres is not sent for fifteen). It is ONE statement: an
   UPDATE of the row that holds this device id. The device id is the credential every other call
   here already rests on, so no separate lookup is needed -- a handset that is not registered, or
   whose account was switched off, matches no row and is told so, which stops its reporting.

   FALLS BACK, NEVER FAILS: before db/RUN-ME-2026-10-17-call-locations.sql has run the columns do
   not exist; the answer is { ok: true, stored: false, pending: 'MIGRATION' } and the page stops
   sending for the session. A fix that is not a position (0,0 is "no fix", out of range, not a
   number) is dropped whole rather than stored.
   ======================================================================================= */
const LOC_COLS = /last_lat|last_lng|last_loc_acc|last_loc_at/;
async function callBeat(db, [dev, fix], nowMs) {
  const id = String(dev == null ? '' : dev).trim();
  if (!id) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
  const lat = Number(fix && fix.lat), lng = Number(fix && fix.lng);
  if (!(Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90
      && lng >= -180 && lng <= 180 && !(lat === 0 && lng === 0))) return { ok: true, stored: false };
  const acc = Number(fix.locAcc), when = Number(fix.locAt);
  const patch = {
    last_lat: lat, last_lng: lng,
    last_loc_acc: Number.isFinite(acc) && acc >= 0 ? Math.round(acc) : null,
    /* WHEN THE FIX WAS TAKEN, not when it arrived: the handset reports its last-known position,
       which can be minutes older than the request that carries it. */
    last_loc_at: Number.isFinite(when) && when > 946684800000 && when <= nowMs + 86400000
      ? new Date(when).toISOString() : new Date(nowMs).toISOString(),
  };
  const go = withActive => {
    let q = db.from('call_users').update(patch).eq('device_id', id);
    if (withActive) q = q.or('active.is.null,active.eq.true');          // a switched-off account does not report
    return q.select('user_id');
  };
  let { data, error } = await go(true);
  // A register without the `active` column predates account switching; the update still stands.
  if (error && /active/.test(String(error.message || '')) && !LOC_COLS.test(String(error.message || ''))) ({ data, error } = await go(false));
  if (error) {
    if (LOC_COLS.test(String(error.message || ''))) return { ok: true, stored: false, pending: 'MIGRATION' };
    throw new Error(error.message);
  }
  if (!data || !data.length) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
  return { ok: true, stored: true };
}

/* =======================================================================================
   THE TURN OF THE WEEK, ASKED BY A HANDSET (lost-phone.js, handbook Part 335).

   Since 13 Dec 2026 the page signs a handset out at the turn of the week by its own clock (handbook Part 211), and a lost phone's handset was
   signed out with all the rest: it stopped syncing and sending its position, the portal's kept code went with it, and a page that had been open
   across the turn told the app's background service to stop as well. The page now asks first, and this is the whole answer: WEEK_STAY for a
   handset registered as a lost phone, WEEK_OUT for every other handset (one registered to nobody, or switched off, included), which is then
   signed out exactly as before. It says nothing of why.

   READS ADDED TO /api/call: ONE, on this function alone -- the handset's own row, by its device id, the read every other call here begins with.
   Nothing is added to the boot, the sync, a list or the ping. A handset whose week has turned, and that is not already signed out, asks: once a
   week each, at whatever moment that handset is next on screen, and not again that week once it is answered. A handset that has never signed
   in asks once, before its registration screen. A database that cannot answer is an error, never "out": the page then drops nothing and asks
   again.
   ======================================================================================= */
async function callWeek(db, [dev]) {
  const cu = await userByDeviceSoft(db, dev);
  return { ok: true, week: weekWord(!!cu && isLostRole(cu.role)) };
}

/* =======================================================================================
   FIND A CUSTOMER ANYWHERE IN THE BOOK -- the search behind the phone's search box.

     "searching through call app can bring a customer card from the latest expected or default
      or approved so that even if not yet started repayments people can search and add comment
      or location" / "Search can check from loan applications too.. some want to pin location
      during assessments"

   The phone searches its own three lists first and at once; this answers the rest, once per
   pause in typing (the page waits for three letters and 450 ms):
     1. the book the officer already works -- the defaulter register and the two-week Expected
        window -- read off the PHONE INDEX sync already keeps warm (phoneIndex), so this costs the
        database nothing while the index is warm; it is filtered to the handset's teams in memory
        because the index is one company-wide map held for sync, not rows fetched for this
        request;
     2. every loan in the handset's teams, whatever its stage -- an application under assessment,
        an approved loan not yet started, an old loan -- ONE read of `loans`, narrowed AT THE
        DATABASE to those teams and to 25 rows.
   A customer the lists already hold is not sent twice. Each row says where it came from (_seg)
   and, for a loan, its stage and amount (note) instead of a debt of 0 the book never said.

   RULE 1, COUNTED (test/speed.test.mjs): an officer-initiated request, never on sync, boot or a
   list. Warm: the device, the scope, the two version stamps and the loans read. Cold (first
   search after a deploy, or after an upload moved DATA_VERSION): plus the index rebuild sync
   would have paid on its next call anyway. A missing loans table costs nothing but that part.
   ======================================================================================= */
const FIND_MIN_CHARS = 3, FIND_LIMIT = 25;
/* What a search row says of somebody the follow-up register names (see find, below). Exported for the tests. */
export const FIND_NOT_DEFAULTER = 'Si mdaiwa kwa sasa: hayupo kwenye faili la sasa la waliokosa / Not a defaulter now: not on the current defaulters file';
export const FIND_REG_UNREAD = 'Kwenye rejista ya ufuatiliaji (deni halikusomeka sasa) / In the follow-up register (the arrears could not be read just now)';
const STAGE_SEG = {
  unassigned: 'Maombi', assigned: 'Maombi', unassessed: 'Maombi', assessed: 'Maombi', pending_approval: 'Maombi',
  approved: 'Imeidhinishwa', pending_disb: 'Imeidhinishwa', disbursed: 'Mkopo', funded: 'Mkopo', closed: 'Imefungwa',
};
const refIndexCache_ = new WeakMap();           // byNum -> Map(ref -> { name, contact, gName, gContact, team, src })
function refIndexOf_(byNum) {
  let m = refIndexCache_.get(byNum);
  if (m) return m;
  m = new Map();
  for (const o of Object.values(byNum)) {
    if (!o.R) continue;
    const e = m.get(o.R) || { ref: String(o.R), team: o.T || '', src: o.S || '', name: '', contact: '', gName: '', gContact: '' };
    if (o.C === 'G') { if (!e.gName) { e.gName = o.N || ''; e.gContact = o.K || ''; } }
    else if (!e.name) { e.name = o.N || ''; e.contact = o.K || ''; }
    m.set(o.R, e);
  }
  refIndexCache_.set(byNum, m);
  return m;
}
async function find(db, [dev, q], nowMs) {
  const cu = await userByDeviceSoft(db, dev);
  if (!cu) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
  const needle = String(q == null ? '' : q).replace(/[,()"']/g, ' ').replace(/\s+/g, ' ').trim();
  if (needle.length < FIND_MIN_CHARS) return { ok: true, rows: [] };
  const base = await scopedUser(db, cu, nowMs);
  const user = { ...base, teams: await scopeFor(db, base) };
  const up = needle.toUpperCase(), digits = needle.replace(/\D/g, '');
  const num9 = digits.length >= 7 ? digits.slice(-9) : '';
  const has = (v, what) => String(v || '').toUpperCase().includes(what);
  const vs = await settingsMany(db, ['DATA_VERSION', 'NEW_NUMBER_VERSION']);
  const [byNum, loansP] = await Promise.all([
    phoneIndex(db, nowMs, vs('DATA_VERSION') || '', vs('NEW_NUMBER_VERSION') || ''),
    // started now and awaited below: wrapped so that awaiting the index does not also wait for it
    (async () => ({ p: runQuery(() => {
      const like = '%' + needle.replace(/[%_\\]/g, m => '\\' + m) + '%';
      const clauses = ['full_name.ilike.' + like, 'guarantor_name.ilike.' + like];
      if (/-/.test(needle)) clauses.push('docket_no.ilike.' + like);
      if (digits.length >= 4) clauses.push('loan_id.ilike.%' + digits + '%');
      if (num9) clauses.push('contact.ilike.%' + num9 + '%', 'guarantor_contact.ilike.%' + num9 + '%');
      let lq = db.from('loans')
        .select('loan_id, docket_no, track_no, full_name, contact, guarantor_name, guarantor_contact, team, stage, principal_amt, requested_amt, approved_date, disb_date, created_at')
        .or(clauses.join(',')).order('created_at', { ascending: false }).limit(FIND_LIMIT);
      if (user.teams && user.teams.length) lq = lq.in('team', teamMatchList(user.teams));
      return lq;
    }, 1) }))(),
  ]);
  const rows = [], seen = new Set();
  for (const e of refIndexOf_(byNum).values()) {
    if (rows.length >= FIND_LIMIT) break;
    if (!teamAllowed(user, e.team)) continue;
    const hit = has(e.name, up) || has(e.gName, up)
      || (num9 && (String(e.contact).includes(num9) || String(e.gContact).includes(num9)))
      || (digits.length >= 4 && e.ref.includes(digits));
    if (!hit) continue;
    seen.add(e.ref);
    const def = e.src === 'DEF';
    rows.push({ ref: e.ref, name: e.name, contact: e.contact, gName: e.gName, gContact: e.gContact, team: e.team,
      amt: null, installment: null, custStatus: '', fuStatus: '', ds: '', days: '', called: false, noBook: true,
      note: def ? FIND_REG_UNREAD : 'Kwenye Expected (wiki 2) / on an Expected sheet (two weeks)',
      _seg: def ? 'Def' : 'Exp', src: def ? 'DEF' : 'EXP' });
  }
  /* WHAT THE REGISTER SAYS OF THE ONES IT NAMED -- 24 Nov 2026 (handbook Part 145).

       "people are reporting some customer cards abnormally displaying what were not used of as on the
        picture, Not showing arreas e.t.c" -- the owner, with a card that read only
        "Hali / Status: Kwenye rejista ya waliokosa / in the defaulter register"

     The index sync keeps knows a NAME and NUMBERS and nothing else, and it holds every row of the
     follow-up register: the customers who owe today, and also every customer who has LEFT the
     defaulters file (the upload blanks their status and arrears and keeps the row: retireFollowupAfterDeck)
     and every Expected customer somebody once wrote a comment on (a row made so the comment has
     something to hang on). All of them came back from a search as "in the defaulter register", with no
     arrears: true of none of the last two kinds, and unhelpful for the first (a defaulter of the
     officer's own team that the role narrowing keeps off a collection or credit officer's list).

     So the register itself is asked about the few the search found: ONE read by its primary key, of at
     most 25 rows, and only when the search found somebody the register names. It goes out while the
     loans read is still on its way, so a search waits no longer than it did. A row that OWES comes back
     as the Def tab draws it (arrears, rejesho, status, the last follow-up, D.S, days): the card then
     shows what an officer is used to. A row with no status and no arrears is NOT a defaulter now, and
     says so. If the read fails the search still answers, and the row says only what is known.

     RULE 1, COUNTED (test/speed.test.mjs raises the search's ceiling by this one trip, with the reason):
     an officer-initiated request after a pause in typing, never on sync, boot or a list. */
  const defRows = rows.filter(r => r.src === 'DEF');
  const ask = defRows.length ? noticeRefsAsk(db, nowMs) : null;     // the demand-notice mark (Part 173): read beside the register's own read, only when the search found a defaulter's record
  const xask = defRows.length ? extraRefsAsk(db, nowMs) : null;     // the circled 18 (Part 179): the same moment, the same condition
  const [loansRes, regRes] = await Promise.all([
    loansP.p,
    defRows.length
      ? withBalance(db, nowMs, bal => runQuery(() => db.from('followup_status')
          .select('ref, arrears, rejesho, status, fu_status, ds, days_elapsed, disb_date, guarantor_name, guarantor_contact' + (bal ? ', balance' : ''))
          .in('ref', defRows.map(r => r.ref)), 1))
      : null,
  ]);
  if (defRows.length && regRes && !regRes.error && Array.isArray(regRes.data)) {
    const reg = new Map(regRes.data.map(x => [String(x.ref), x]));
    for (const r of defRows) {
      const x = reg.get(String(r.ref));
      // The index keeps ONE name for each number, so a guarantor who shares a number with someone else is missing from it, and the card drawn from this row (a notification's tap) had no
      // guarantor call and no SMS button, which the list's card has. The register's own guarantor fills that gap only, in the index's own form of a number. Two more columns, no more reads (29 Dec).
      const g = x && !r.gContact ? pnorm(x.guarantor_contact) : '';
      if (g) { r.gName = x.guarantor_name || r.gName || ''; r.gContact = g; }
      if (x && !(x.status == null && x.arrears == null)) {
        // the Def tab's own row, field for field (list(), 'defaulters')
        r.amt = num(x.arrears); r.installment = num(x.rejesho);
        r.custStatus = statusWithPaid(x.arrears, x.status, ''); r.fuStatus = x.fu_status || '';
        r.ds = dsFmt(x.ds); r.days = x.days_elapsed == null ? '' : x.days_elapsed;
        r.disb = disbOf_(x.disb_date);             // the Def tab's own row, field for field (Part 178)
        Object.assign(r, balOf_(x));
        r.noBook = false; r.note = '';
      } else {
        r.fuStatus = (x && x.fu_status) || '';
        r.note = FIND_NOT_DEFAULTER; r._seg = 'Rejista';
      }
    }
  }
  const loans = (loansRes && !loansRes.error && Array.isArray(loansRes.data)) ? loansRes.data : [];
  for (const l of loans) {
    const ref = loanRefOf(l);
    if (!ref || seen.has(ref)) continue;
    seen.add(ref);
    const stage = String(l.stage || '').toLowerCase();
    const amt = num(l.principal_amt) || num(l.requested_amt);
    const when = String(l.disb_date || l.approved_date || l.created_at || '').slice(0, 10);
    rows.push({ ref, docket: l.docket_no || '', name: l.full_name || '', contact: l.contact || '',
      gName: l.guarantor_name || '', gContact: l.guarantor_contact || '', team: l.team || '',
      amt: null, installment: null, custStatus: '', fuStatus: '', ds: '', days: '', called: false, noBook: true,
      note: (STAGE_SEG[stage] || 'Mkopo') + ' · ' + stage.replace(/_/g, ' ') + (amt ? ' · TZS ' + Math.round(amt).toLocaleString('en-US') : '') + (when ? ' · ' + when : ''),
      _seg: STAGE_SEG[stage] || 'Mkopo', src: 'LOAN', stage });
  }
  /* THE DEMAND-NOTICE MARK (Part 173): on the customers the register says OWE (a row of the Def list, field for field); a customer who left the file, an
     Expected customer and a loan not yet started are not in default and carry none. The set is the one every list shares; waited for a moment at most. */
  const owing = rows.filter(r => r.src === 'DEF' && !r.noBook);
  let dnOk = true, xOk = true;
  if (owing.length) {
    const [got, xgot] = await Promise.all([noticeSetWithin(ask, db, nowMs, NOTICE_PHONE_WAIT_MS), extraSetWithin(xask, db, nowMs, EXTRA_PHONE_WAIT_MS)]);
    if (got.ok) markInPlace(owing, got.set); else dnOk = false;
    if (xgot.ok) markExtraInPlace(owing, xgot.set); else xOk = false;
  }
  return { ok: true, rows, loansReady: !(loansRes && loansRes.error), ...(dnOk ? {} : { dnOk: false }), ...(xOk ? {} : { xOk: false }) };
}

/* THE EXTRA FOLLOWUP CHECKLIST ON THE PHONE'S CUSTOMER SHEET -- 30 Nov 2026 (handbook Part 180).

     "Why 18+ has no extra followup" -- the owner, with the sheet of a customer who wears the circled 18

   Five functions, one for each of the staff's five at the portal (a case, a save, a paper added, a paper opened, a paper taken off), run for the officer this handset is registered to by
   api/_lib/call-extra.js, which holds no rule of its own (it runs the portal's own functions). THIS is only the door: it knows who the handset is and which teams they may work, and it loads
   that module by a dynamic import when one of the five is CALLED, so a process that never meets one never loads it and nothing on /api/upload or on the call app's hot paths reaches it.
   READS ADDED TO /api/call: NONE on a list, a sync, the boot, the bell, a customer's history or the search. The page asks only when an officer taps to open the checklist card of a sheet whose
   row wears the 18: the device lookup every call makes, the team scope (the registry read is kept a minute for each process), then the staff function's own small reads by key. */
function extraPhone_(name) {
  return async function api_callExtra(db, [dev, p], nowMs) {
    const cu = await userByDeviceSoft(db, dev);
    if (!cu) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
    lostStop_(cu);
    const base = await scopedUser(db, cu, nowMs);
    const teams = await scopeFor(db, base);
    const X = await import('./call-extra.js');
    return X.runExtraPhone(db, { name: cu.name, role: cu.role, teams }, name, p, nowMs);
  };
}

/** api_callStaffFillMissing([dev, args]) -- the HR-data-completion dialog's own Submit (handbook Part 224). `args` carries only the columns the
    officer actually typed into, each a key of STAFF_FILL_COLS (staff-fill.js); an untyped field is simply absent, never sent as ''. No team scope
    is needed (the row is the officer's own, found by the staff ID their registration carries), and a leader or a lost phone -- which never saw the
    dialog in the first place, since boot() never gave either one a missingStaffFields list -- is answered the one error staffFillMissing itself
    gives a handset with no staff_id at all. */
async function staffFillMissing_(db, [dev, p], nowMs) {
  const cu = await userByDeviceSoft(db, dev);
  if (!cu) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
  lostStop_(cu);
  return staffFillMissing(db, { staffId: cu.staff_id, name: cu.name, role: cu.role }, p && typeof p === 'object' ? p : {}, nowMs);
}

/* THE PERSON'S OWN POINTS, ON THE STAR CARD (handbook Part 287): "At opening the star reating details - points update should show there too". Asked only when an officer taps their stars:
   never a boot, a sync, a list or the bell. The points report's own rules make it (myPoints, portal-core.js), loaded by a dynamic import on the first tap, so nothing on /api/upload or on the
   call app's hot paths meets them. The person is the one the handset is registered to; nothing is asked for by name from outside. */
async function myPoints_(db, [dev], nowMs) {
  const cu = await userByDeviceSoft(db, dev);
  if (!cu) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
  lostStop_(cu);
  const P = await import('./portal-core.js');
  return P.myPoints(db, { userId: cu.user_id, name: cu.name, role: cu.role, isLeader: !!cu.is_leader }, nowMs);
}

/* THE DRIVER'S SCREEN ON THE PHONE (handbook Part 279). The car button's two functions: what the screen shows, and one report with its photos. Run for the officer this handset is registered to by
   api/_lib/fleet-phone.js, which holds the rules and checks the driver's mark on their own staff card. It is loaded by a dynamic import only when one of the two is called, so nothing on a boot,
   a list, a sync or /api/upload ever meets it. */
function fleetPhone_(name) {
  return async function api_callFleet(db, [dev, p], nowMs) {
    const cu = await userByDeviceSoft(db, dev);
    if (!cu) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
    lostStop_(cu);
    const F = await import('./fleet-phone.js');
    return F[name](db, cu, p && typeof p === 'object' ? p : {}, nowMs);
  };
}

/* THE CARS, TO LOOK AT (handbook Part 281): the same button for somebody who does not drive. Who may is fleetWatcher_ above (the admin, or the Fleet tick); the teams are the
   leader's own as the code reads now (leaderTeamsLive_). api/_lib/fleet-watch.js reads only, loaded when one of the two is called. */
const NOT_A_WATCHER = 'Huna ruhusa ya kuona magari. Uliza Admin akupe alama ya Fleet. / You may not look at the cars. Ask the Admin for the Fleet tick.';
function fleetWatchFn_(name) {
  return async function api_callFleetWatch(db, [dev, p], nowMs) {
    const cu = await userByDeviceSoft(db, dev);
    if (!cu) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
    lostStop_(cu);
    const parts = await fleetWatcher_(db, cu, nowMs);
    if (!parts.length) { const e = new Error(NOT_A_WATCHER); e.status = 400; throw e; }
    const teams = await leaderTeamsLive_(db, cu, nowMs);
    const F = await import('./fleet-watch.js');
    const args = p && typeof p === 'object' ? p : {};
    return name === 'fleetPhoto' ? F.fleetPhoto(db, teams, args, parts) : F.fleetWatch(db, teams, args, nowMs, parts);
  };
}

const HANDLERS = {
  api_brand: brand,
  api_teamCode: teamCode,
  api_portalCode: portalCode,
  api_customerLookup: customerLookup,
  api_widget: liveGone_,          // HOPE Live is gone (Part 185): the last answer for a wall still running the old page; reads nothing
  api_announcement: announcement,
  api_callBoot: boot,
  api_callRegister: register,
  api_callList: list,
  api_callDailySummary: dailySummary,
  api_callSync: sync,
  api_callComments: comments,
  api_callAddComment: addComment,
  api_callReport: report,
  api_callNotifications: callNotifications,
  api_callNotifSeen: callNotifSeen,
  api_callBeat: callBeat,
  api_callWeek: callWeek,
  api_callCustPin: custPin,
  api_callFollowupPhotoAdd: followupPhotoAdd,       // one last answer, in words: pictures are taken from a follow-up imprest now (Part 243)
  api_callFoTraining: foTraining,
  api_callFoFeedbackAdd: foFeedbackAdd,
  api_callFind: find,
  api_callExtraCase: extraPhone_('extraCase'),
  api_callExtraSave: extraPhone_('extraSave'),
  api_callExtraFileAdd: extraPhone_('extraFileAdd'),
  api_callExtraFile: extraPhone_('extraFile'),
  api_callExtraFileRemove: extraPhone_('extraFileRemove'),
  api_callStaffFillMissing: staffFillMissing_,
  api_callFleetMine: fleetPhone_('fleetMine'),
  api_callFleetSave: fleetPhone_('fleetSave'),
  api_callFleetWatch: fleetWatchFn_('fleetWatch'),
  api_callFleetPhoto: fleetWatchFn_('fleetPhoto'),
  api_callMyPoints: myPoints_,
};
/** Every name the call door answers to: for the tests that sweep the whole door (a lost phone's handset, for one). */
export const CALL_FUNCTIONS = Object.keys(HANDLERS);
export async function callApi(db, fn, args, nowMs = Date.now(), ctx = null) {
  /* AN OWN NAME, NEVER AN INHERITED ONE (own-name.js says why: HANDLERS['constructor'] was `Object`, which hands back the database client, from a door that asks for no
     sign-in). One string test and one hasOwnProperty a request: no read, no wait. */
  const h = ownEntry(HANDLERS, fn);
  if (!h) { const e = new Error('Unknown call API: ' + nameText(fn)); e.status = 400; throw e; }
  /* `ctx` is what the route knows of the request and a function may need (api/call.js; no read): what the request shows of where it comes
     from (the page's word and two headers: the link rule, looked at only by the sign-in, the boot and, for a browser alone, the lists and
     the ping). Every other handler never sees it used. */
  return h(db, args || [], nowMs, ctx);
}
