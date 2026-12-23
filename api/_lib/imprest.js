/** IMPREST -- ask, decide, fund, retire, review.
 *  =========================================================================================
 *    "our office and field staff always make imprest requests as implemented in Hoop, the
 *     hope google drive sheet has gone down with the sheet i was using so implement requests:
 *     so implement request, approval and report and i'll grant the navs to those responsible.
 *     refer to hoop implementation and the old one, i'll set GM email in settings, so these
 *     people see their history and everything but gm gets email that has the details and two
 *     links (single tap approval and disapproval or read). so we use the new way but the
 *     accountant infos are no longer there for requesting but they will just update funded
 *     amount in imprest report tab."
 *    "so gm can approve through email or system by the current implementation"
 *
 *  THE SHAPE IS HOOP'S OWN (hoop-pmo's imprest feature), deliberately: a costed trip kept as
 *  its parts, an accommodation rate STAMPED at request time so a later rate change never
 *  reprices an old trip, a retirement filed once with its receipts in their own table so no
 *  list ever drags three photos across the wire, and a retirement claim taken as a two-phase
 *  lock so two presses cannot both win. See imprestRetire below for the exact reasoning; it
 *  is carried over almost unchanged because it is already correct.
 *
 *  WHAT IS NEW HERE, because HOPE asked for it and HOOP was not:
 *    - THE GM CAN DECIDE FROM THE EMAIL, not only from the portal -- see imprestActionToken /
 *      imprestVerifyToken and api/imprest-action.js. The same imprestDecide() this file
 *      exports is what both paths call; the email path constructs a synthetic user holding
 *      exactly the impappr tab and nothing else (the same pattern api/shift-batch.js uses for
 *      the other office's server), so there is one definition of "what a decision does" and
 *      two doors to it.
 *    - THE ACCOUNTANT'S OWN FIELD. HOOP has no accountant step in imprest at all ("No
 *      accountants integration yet" -- its own migration's words). HOPE's does, but narrowly:
 *      funded_amount is written from the report tab, once, by whoever holds imprep and is not
 *      read-only -- it is what was actually disbursed, independent of what the GM approved,
 *      because cash flow does not always keep up with a decision.
 *
 *  THREE PANES, THREE TABS, NOBODY BY DEFAULT -- exactly the rule advreq/advappr/advrep and
 *  impreq/impappr/imprep already follow in hoop-pmo: "i'll grant navs to who performs what so
 *  the navs are the roles, not roles". Gated centrally in portal-core.js's FN_TAB, the same
 *  mechanism every other screen in this system uses -- nothing here re-invents a door.
 */
import { fetchAll, runQuery } from './supabase.js';
import { leaderCell } from './parse.js';
import { num } from './recovery.js';
import { sendMail, noticeHtml, noticeButton } from './mail.js';
import { pushTopic, pushCode, pushNoteOf } from './push.js';
import { sameName, expdfTodayRows } from './expdf.js';
import { teamsZoned, zonesOfTeams } from './zone.js';
import { docketKeyOf } from './docket.js';
import { SELF_TICKS, RECORD_TRIPS, ticksOf, recordOf, lowOf, verdictOf } from './imprest-record.js';
import { withDocketKey } from './history.js';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

function bad(msg) { const e = new Error(msg); e.status = 400; throw e; }
const K = v => String(v == null ? '' : v).trim().toUpperCase();
const money0 = n => Math.round(num(n)).toLocaleString('en-US');

const IMP_NOT_READY = 'Jedwali la imprest halijatengenezwa bado. Endesha db/RUN-ME-031-imprest.sql '
  + 'kwenye Supabase. / The imprest tables have not been created yet -- run that migration first.';
function tableMissing(err) {
  const s = String((err && (err.message || err.code)) || err || '');
  return /does not exist|Could not find the table|42P01|PGRST205/i.test(s)
    || /PGRST204/i.test(s) || /Could not find the '.*' column of/i.test(s);
}

const isUuid = s => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(s || ''));
/* SHAPE, THEN CALENDAR -- a regex says a string looks like a date; only a round trip through
   Date says it names a real one (2026-02-30 passes the regex and nothing else). */
const isDay = s => {
  const v = String(s || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + 'T00:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};
/* A NON-NEGATIVE WHOLE NUMBER, or nothing. Money here is integer TZS; a value that is not one
   is refused rather than rounded, because a silently-rounded figure on a cash form is the
   exact argument the form exists to prevent. Booleans, arrays and hex strings all coerce under
   Number() -- true is 1, [7] is 7 -- and none of them is a shilling amount anybody typed. */
const intNN = v => {
  if (v === '' || v == null) return 0;
  if (typeof v !== 'number' && (typeof v !== 'string' || !/^\s*\d+(?:\.0+)?\s*$/.test(v))) return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= MONEY_MAX ? n : null;
};
const MONEY_MAX = 2000000000;
const S_ = (v, n) => String(v == null ? '' : v).trim().slice(0, n || 200);

/* --------------------------------------------------------------------- PURPOSE, AND THE SCOPE
   "mark purpose (training/boosting/followup) ... destination from ANY zone/team/single-staff,
   training scope whole-zone/team/single" -- the owner, 12 Dec 2026 (handbook Part 222). Read as
   ONE scope, reused for both asks (the owner's own words name the same three things twice): who
   or where this trip is for, a zone, a team, or one named person. Neither is required -- an old
   request, and a new one that names no purpose, carries neither and reads exactly as before.
   scopeValue is kept as the text the client offered (never re-validated against a live list on
   every submission, which would be a new read on a request this cheap has never needed): the
   picker on the form is what constrains it in practice, and nothing downstream trusts it for
   anything but display and the follow-up snapshot below. */
const PURPOSE_KINDS = ['TRAINING', 'BOOSTING', 'FOLLOWUP'];
const SCOPE_KINDS = ['ZONE', 'TEAM', 'STAFF'];
function purposeScopeOf_(a) {
  const purposeKind = K(a.purposeKind);
  if (purposeKind && !PURPOSE_KINDS.includes(purposeKind)) bad('Chagua madhumuni: Mafunzo, Kuchochea au Ufuatiliaji. / Choose a purpose: Training, Boosting or Followup.');
  const scopeKind = K(a.scopeKind);
  if (scopeKind && !SCOPE_KINDS.includes(scopeKind)) bad('Chagua upeo: Zone, Timu au Mfanyakazi. / Choose a scope: Zone, Team or Staff.');
  const scopeValue = scopeKind ? S_(a.scopeValue, 120) : '';
  if (scopeKind && !scopeValue) bad('Taja ' + (scopeKind === 'ZONE' ? 'zone' : scopeKind === 'TEAM' ? 'timu' : 'mfanyakazi') + '. / Name the ' + (scopeKind === 'ZONE' ? 'zone' : scopeKind === 'TEAM' ? 'team' : 'staff member') + '.');
  return { purposeKind: purposeKind || null, scopeKind: scopeKind || null, scopeValue: scopeValue || null };
}

/* THE FOLLOW-UP SNAPSHOT -- "auto-assigned never-shrinking followup customer lists". When a
   FOLLOWUP request names a scope, the customers that scope's Expected Defaulters rotation hands
   out TODAY are copied, once, into imprest_followup_refs the moment the request is filed --
   never read again, never recomputed, never written to a second time. "Never-shrinking" is true
   by construction: nothing here ever deletes or re-filters a row once it is in. It is purely
   informational (who this trip was funded to visit) and touches NOTHING of the real rotation or
   ownership -- not a write to defaulter_snapshots, not a read any other screen depends on. A
   failure here (the migration not yet run, a slow database, an unknown scope) never fails the
   request itself: the imprest is the thing that must go through; the list is attached to it,
   not a condition of it. STAFF is read as the person named wherever the rotation holds them,
   across every team and every one of the three recycling roles -- expdfTodayRows(..., {teams:
   null}) finds them company-wide and sameName (the rotation's own leader-matching rule) picks
   out their rows, rather than this file guessing which teams they sit on a second way. */
const FOLLOWUP_CAP = 500;           // a ceiling on one request's own snapshot; said on the row when it is reached, never silently
async function followupScopeTeams_(db, scopeKind, scopeValue) {
  if (scopeKind === 'TEAM') return [scopeValue];
  if (scopeKind !== 'ZONE') return null;              // STAFF: every team, found by name below
  let teamRows = [];
  try { teamRows = await fetchAll(() => db.from('teams').select('team, zone, gmo')); } catch (e) { return []; }
  return teamsZoned(teamRows).filter(t => K(t.zone) === K(scopeValue)).map(t => t.team).filter(Boolean);
}
async function followupSnapshot_(db, scopeKind, scopeValue, nowMs) {
  if (!scopeKind || !scopeValue) return { rows: [], capped: false, ok: true, note: '' };
  try {
    const teams = await followupScopeTeams_(db, scopeKind, scopeValue);
    if (Array.isArray(teams) && !teams.length) return { rows: [], capped: false, ok: true, note: 'ZONE haina timu. / The zone has no teams.' };
    const rows = await expdfTodayRows(db, { teams }, nowMs);
    const out = scopeKind === 'STAFF' ? rows.filter(r => sameName(r.leader, scopeValue)) : rows;
    return { rows: out.slice(0, FOLLOWUP_CAP), capped: out.length > FOLLOWUP_CAP, ok: true, note: '' };
  } catch (e) {
    return { rows: [], capped: false, ok: false, note: String((e && e.message) || e || '') };
  }
}

/* ---------------------------------------------------------------- READ IT ONCE, PER REQUEST
   The rate table is read by impreq (the form's preview), impappr (the owner) and imprep (the
   report). It is small -- a handful of roles -- so a whole-table read costs the same as asking
   for one row and cannot be defeated by an unmatched case. */
async function readRoles_(db) {
  try {
    return await fetchAll(() => db.from('imprest_roles')
      .select('role, accommodation_per_day, updated_by, updated_at'));
  } catch (e) {
    if (tableMissing(e)) return null;
    throw e;
  }
}
/** Role names known elsewhere in the system, for the approver's "add a rate" autocomplete --
    never a restriction on what may be typed, only a way to avoid a rate row nothing looks up
    because of one missing letter.

    MEMOISED PER DATABASE CLIENT, FIFTEEN SECONDS -- same idiom as readTeamsRawMemo_ in
    portal-core.js: impreq (the form's preview), impappr (the owner) and a page flipping
    between them all ask for this within moments of each other, and it is advisory only, never
    validated against, so a few seconds of staleness costs nothing a wrong keystroke in the
    other direction would not already cost. Kept local to this file rather than imported from
    portal-core.js, which imports FROM here -- a shared helper would be a cycle. */
const ROLE_NAMES_TTL_MS = 15000;
const roleNamesCache = new WeakMap();
async function readRoleNames_(db) {
  const at = Date.now();
  const hit = roleNamesCache.get(db);
  if (hit && hit.names && (at - hit.at) < ROLE_NAMES_TTL_MS) return hit.names;
  if (hit && hit.pending) return hit.pending;
  const read = async () => {
    const seen = new Set();
    for (const table of ['roles', 'access_codes']) {
      try {
        for (const r of await fetchAll(() => db.from(table).select('role'))) {
          const k = K(r.role);
          if (k) seen.add(k);
        }
      } catch (e) { /* table not there, or not readable -- the rate table's own rows still answer */ }
    }
    return [...seen].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  };
  const pending = read().then(names => { roleNamesCache.set(db, { at: Date.now(), names }); return names; },
    e => { if (roleNamesCache.get(db) && roleNamesCache.get(db).pending === pending) roleNamesCache.delete(db); throw e; });
  roleNamesCache.set(db, { at, pending });
  return pending;
}

export async function imprestRoles(db, user) {
  const rows = await readRoles_(db);
  if (rows === null) return { ok: true, roles: [], all: await readRoleNames_(db), notReady: true };
  return { ok: true,
    roles: rows.map(r => ({ role: K(r.role), rate: num(r.accommodation_per_day),
      by: r.updated_by || '', at: r.updated_at ? Date.parse(r.updated_at) : null }))
      .sort((a, b) => a.role < b.role ? -1 : a.role > b.role ? 1 : 0),
    all: await readRoleNames_(db) };
}

export async function imprestRoleSave(db, user, args) {
  const a = args || {};
  const role = K(a.role).slice(0, 60);
  if (!role) bad('Andika jina la wadhifa. / Enter a role name.');
  // Blank is not zero: a forgotten box must not become a role that sleeps for free.
  if (a.rate === '' || a.rate == null) bad('Andika kiwango cha malazi kwa siku (0 inaruhusiwa). / Enter the nightly rate (0 is allowed).');
  const rate = intNN(a.rate);
  if (rate === null) bad('Kiwango cha malazi lazima kiwe namba nzima. / The nightly rate must be a whole number.');
  const { error } = await db.from('imprest_roles')
    .upsert({ role, accommodation_per_day: rate, updated_at: new Date().toISOString(),
      updated_by: user.name || '' }, { onConflict: 'role' });
  if (error) { if (tableMissing(error)) bad(IMP_NOT_READY); throw new Error(error.message); }
  return { ok: true, role, rate };
}

export async function imprestRoleDelete(db, user, args) {
  const role = K(args && args.role);
  if (!role) bad('Chagua wadhifa. / Choose a role.');
  const { error } = await db.from('imprest_roles').delete().eq('role', role);
  if (error) { if (tableMissing(error)) bad(IMP_NOT_READY); throw new Error(error.message); }
  return { ok: true, role };
}

/* ---------------------------------------------------------------------------- THE READ SHAPE
   ONE SHAPE ON THE WIRE, the access code never on it -- same rule every other register here
   follows (see impRow in hoop-pmo, adjRow-style shaping in adjustments.js). */
const IMP_COLS = 'id, requested_at, staff_code, staff_name, staff_role, full_name, mobile, '
  + 'recipient_name, email, imprest_role, pay_mode, account_no, travel_date, destination, '
  + 'fare_trips, fare_per_trip, fare_amount, accom_days, accom_rate, accom_amount, '
  + 'other1_desc, other1_amount, other2_desc, other2_amount, other3_desc, other3_amount, '
  + 'total_amount, purpose, status, approved_amount, comment, decided_by, decided_at, decided_via_email, '
  + 'funded_amount, funded_by, funded_at, retired_at, retire_total, retire_balance';
/* THE ROUTING COLUMNS (db/RUN-ME-2026-11-05-imprest-opm-step.sql). Read and written only when the database has them: a
   deployment that has not run the migration keeps working exactly as before, every request going straight to the
   GM. `readRows_` below asks for the wide list first and falls back to the narrow one, remembering the answer. */
const RT_COLS = 'stage, routed_via, routed_names, routed_teams, routed_note, opm_by, opm_at, opm_amount, opm_comment';
const IMP_COLS_RT = IMP_COLS + ', ' + RT_COLS;
/* THE SCOPE COLUMNS (RUN-ME-107-imprest-scope.sql), independently optional of the routing
   columns above -- a book can have one migration run and not the other, in either order, and
   each still reads exactly what it has. */
const SCOPE_COLS = 'purpose_kind, scope_kind, scope_value';
const IMP_COLS_RT_SCOPE = IMP_COLS_RT + ', ' + SCOPE_COLS;
/* THE CHECK COLUMNS (db/RUN-ME-112-imprest-check.sql), independently optional of the routing and scope
   columns above, for the same reason: a book can run this file and not the other two, or the other way
   round, and each group still degrades on its own -- see readRows_ below. */
const CHECK_COLS = 'checked_at, checked_by, check_flagged, check_comment';
const IMP_COLS_RT_SCOPE_CHECK = IMP_COLS_RT_SCOPE + ', ' + CHECK_COLS;
const IMP_RET_COLS = 'request_id, filed_at, filed_by_name, fare_actual, accom_actual, '
  + 'other1_actual, other2_actual, other3_actual, total_actual, notes, photo_count';
const IMP_RET_COLS_FEEDBACK = IMP_RET_COLS + ', officer_feedback, customer_feedback';

const impRow = (r, me) => ({
  id: String(r.id),
  at: r.requested_at ? Date.parse(r.requested_at) : null,
  mine: !!(me && r.staff_code && String(r.staff_code) === String(me)),
  staffName: r.staff_name || '', staffRole: r.staff_role || '',
  fullName: r.full_name || '', mobile: r.mobile || '', recipientName: r.recipient_name || '',
  email: r.email || '', imprestRole: r.imprest_role || '',
  payMode: r.pay_mode || '', accountNo: r.account_no || '',
  travelDate: r.travel_date ? String(r.travel_date).slice(0, 10) : '', destination: r.destination || '',
  fareTrips: num(r.fare_trips), farePerTrip: num(r.fare_per_trip), fareAmount: num(r.fare_amount),
  accomDays: num(r.accom_days), accomRate: num(r.accom_rate), accomAmount: num(r.accom_amount),
  other1Desc: r.other1_desc || '', other1Amount: num(r.other1_amount),
  other2Desc: r.other2_desc || '', other2Amount: num(r.other2_amount),
  other3Desc: r.other3_desc || '', other3Amount: num(r.other3_amount),
  total: num(r.total_amount), purpose: r.purpose || '',
  status: r.status || 'pending',
  approved: r.approved_amount == null ? null : Number(r.approved_amount),
  comment: r.comment || '', decidedBy: r.decided_by || '',
  decidedAt: r.decided_at ? Date.parse(r.decided_at) : null,
  decidedViaEmail: !!r.decided_via_email,
  fundedAmount: r.funded_amount == null ? null : Number(r.funded_amount),
  fundedBy: r.funded_by || '', fundedAt: r.funded_at ? Date.parse(r.funded_at) : null,
  /* FINISHED, not merely claimed -- retired_at is stamped first as the lock a filing takes,
     retire_total last when the receipts are in. Only the second makes a trip "retired"
     anywhere this row is read, so a filing that died half-way shows as not-retired everywhere
     at once. See imprestRetire. */
  retiredAt: (r.retired_at && r.retire_total != null) ? Date.parse(r.retired_at) : null,
  retireTotal: r.retire_total == null ? null : Number(r.retire_total),
  retireBalance: r.retire_balance == null ? null : Number(r.retire_balance),
  /* THE OPM STEP. stage 'opm' = waiting for the requester's OPM (the GM does not see it yet); 'gm' = with the GM,
     whether it never needed the OPM or the OPM has confirmed. routedNote says why a request that should have gone
     through the OPM went straight to the GM (nobody named, no sign-in) or that the GM released it. */
  stage: r.stage === 'opm' ? 'opm' : 'gm',
  routedVia: r.routed_via || '', routedNames: r.routed_names || '', routedNote: r.routed_note || '',
  opmBy: r.opm_by || '', opmAt: r.opm_at ? Date.parse(r.opm_at) : null,
  opmAmount: r.opm_amount == null ? null : Number(r.opm_amount), opmComment: r.opm_comment || '',
  /* PURPOSE AND SCOPE (RUN-ME-107): both null on a plain request, or one made before the migration ran. */
  purposeKind: r.purpose_kind || null, scopeKind: r.scope_kind || null, scopeValue: r.scope_value || '',
  /* THE ADMIN CHECK (RUN-ME-112): all four read as absent -- never a thrown error -- on a request filed
     before this migration ran, or on a database that has not run it; a request is CHECKABLE at all only
     once it is retired, which is where the gate on officer/customer feedback (imprestRetire) sits. */
  checkedAt: r.checked_at ? Date.parse(r.checked_at) : null, checkedBy: r.checked_by || '',
  checkFlagged: !!r.check_flagged, checkComment: r.check_comment || '',
});

/* ONE IMPREST AT A TIME: NO NEW REQUEST WHILE AN APPROVED ONE IS UNRETIRED.

     "No more imprest requests with pending retirements per user, b/se people are just going
      further so if one requests and got unretired imprest, tell them to retire previous
      approved imprests first!"

   The rule, in one place: an APPROVED request whose retirement has not been FILED (retire_total
   still null -- the same test impRow's retiredAt makes, so "unretired" means the same thing on
   this refusal, on the requester's own page and on the GM's queue). A pending request does not
   block -- the money has not left the office -- and neither does a rejected one. Read raw, on
   the requester's own code, so a form that was sitting open cannot slip a second request past
   it: the check runs at the button, not when the page was drawn. */
const UNRETIRED_COLS = 'id, travel_date, destination, approved_amount, retired_at, retire_total';
async function unretiredOf_(db, code) {
  const rows = await fetchAll(() => db.from('imprest_requests').select(UNRETIRED_COLS)
    .eq('staff_code', code || '~none~').eq('status', 'approved').is('retire_total', null));
  return rows.sort((x, y) => String(x.travel_date || '').localeCompare(String(y.travel_date || '')));
}
const unretiredNote_ = rows => 'Una imprest ' + rows.length + ' iliyoidhinishwa bila retirement ('
  + rows.map(r => (r.travel_date ? String(r.travel_date).slice(0, 10) : '?') + (r.destination ? ' ' + r.destination : '')
    + ' · TZS ' + money0(num(r.approved_amount))).join('; ')
  + '). Retire hiyo kwanza, kisha omba. / You have ' + rows.length + ' approved imprest'
  + (rows.length === 1 ? '' : 's') + ' not yet retired. Retire the previous one first, then request.';

/* FUNDED BEFORE RETIRED: NO RETIREMENT ON AN IMPREST ACCOUNTS HAS NOT RECORDED AS FUNDED.

     "Am having a hard time to check in on the accountant (she ain't filling the funded amounts
      on imprests), so someone shouldn't be able to make retirement unless the imprest was
      funded -- hit them with 'you have 3 unfunded imprests, check the account to record them
      funded before you make the retirement!'"

   The retirement is the one step every traveller must take (the next request waits on it,
   above), so it is the one place a missing funded_amount is certain to be noticed -- by the
   person who can walk over to Accounts, rather than on a report nobody opens. The rule, in one
   place: an APPROVED request, not yet retired, whose funded_amount is still null -- the same
   null the report's toFund and the drawer's "bado / not yet" read, so "unfunded" means one
   thing everywhere. 0 is a recorded figure and opens the door. A retirement filed before this
   rule on money never recorded is not counted: nothing of theirs waits on it. The refusal
   counts the requester's whole debt, not the one row, so the sentence is the one the page
   shows (imprestMine) and the one the tap is refused with (imprestRetire). */
const isUnfunded_ = r => String(r.status) === 'approved' && r.funded_amount == null && r.retire_total == null;
const UNFUNDED_COLS = 'id, travel_date, destination, approved_amount, funded_amount, retire_total';
async function unfundedOf_(db, code) {
  const rows = await fetchAll(() => db.from('imprest_requests').select(UNFUNDED_COLS)
    .eq('staff_code', code || '~none~').eq('status', 'approved').is('funded_amount', null).is('retire_total', null));
  return rows.sort((x, y) => String(x.travel_date || '').localeCompare(String(y.travel_date || '')));
}
const unfundedNote_ = rows => {
  const n = rows.length, one = n === 1;
  return 'Una imprest ' + n + (one ? ' iliyoidhinishwa ambayo haijarekodiwa kuwa imelipwa (' : ' zilizoidhinishwa ambazo hazijarekodiwa kuwa zimelipwa (')
    + rows.map(r => (r.travel_date ? String(r.travel_date).slice(0, 10) : '?') + (r.destination ? ' ' + r.destination : '')
      + ' · TZS ' + money0(num(r.approved_amount))).join('; ')
    + '). Wasiliana na uhasibu ' + (one ? 'irekodiwe kuwa imelipwa' : 'zirekodiwe kuwa zimelipwa') + ', kisha jaza retirement. '
    + '/ You have ' + n + ' unfunded imprest' + (one ? '' : 's') + ': check with Accounts to record '
    + (one ? 'it' : 'them') + ' as funded before you file the retirement.';
};

/* ---------------------------------------------------------------------------- THE OPM STEP
     "GMOs and Managers imprests shouldn't go to GM directly ... I have to select which roles pass through which
      to get to GM at the imprest approvals tab, so I select those two and choose OPM role. When their respective
      OPM finds their requests in the Requests tab, the OPM confirms the request (may adjust the amount with a
      comment), then it proceeds to the approval tab / GM."

   THE RULE, in settings (IMPREST_ROUTES, edited on the approvals tab): [{ from: ['GMO','MANAGER'], via: 'OPM' }].
   A request by a code whose role is in `from` waits for the OPM and is NOT in the GM's queue, email or phone until
   an OPM confirms it. WHICH OPM: the OPM Teams & Staff names on the teams the requester holds (their GMO or Manager
   column, by name; their code's teams where the role has no column), and the OPM-role sign-ins that match -- by the
   same name, or by teams in common. Nobody found is never a dead end: the request goes straight to the GM with a
   note saying why, and the GM can always release a waiting one. The OPM may confirm LESS than was asked, with a
   comment; the GM then decides on that amount (and may still approve up to what was asked). */
const ROUTES_KEY = 'IMPREST_ROUTES';
const ROUTE_COL = { GMO: 'gmo', MANAGER: 'manager', CREDIT: 'credit', OPM: 'opm' };
const rtState = new WeakMap(), RT_RETRY_MS = 60 * 1000;
const rtMissing_ = e => {
  const s = String((e && (e.message || e.code)) || e || '');
  return /column\s+\S*\b(stage|routed_\w+|opm_\w+)\b\S*\s+does not exist/i.test(s) || /Could not find the '(stage|routed_\w+|opm_\w+)' column/i.test(s);
};
const rtNotReady_ = db => { const st = rtState.get(db); return !!(st && st.ready === false && Date.now() - st.at < RT_RETRY_MS); };
/* THE SCOPE COLUMNS' OWN memory, the same shape as the routing columns' above and kept apart on purpose: a
   book can have run RUN-ME-2026-11-05-imprest-opm-step.sql and not RUN-ME-107, or the other way round, and
   either column group then degrades on its own, never dragging the other down with it. */
const spState = new WeakMap(), SP_RETRY_MS = 60 * 1000;
const spMissing_ = e => {
  const s = String((e && (e.message || e.code)) || e || '');
  return /column\s+\S*\b(purpose_kind|scope_kind|scope_value)\b\S*\s+does not exist/i.test(s) || /Could not find the '(purpose_kind|scope_kind|scope_value)' column/i.test(s);
};
const spNotReady_ = db => { const st = spState.get(db); return !!(st && st.ready === false && Date.now() - st.at < SP_RETRY_MS); };
/* THE CHECK COLUMNS' OWN memory, the same shape again, kept apart on purpose: this file's own migration
   can be run before or after the other two, or not at all, and each group still degrades on its own. */
const ckState = new WeakMap(), CK_RETRY_MS = 60 * 1000;
const ckMissing_ = e => {
  const s = String((e && (e.message || e.code)) || e || '');
  return /column\s+\S*\b(checked_at|checked_by|check_flagged|check_comment)\b\S*\s+does not exist/i.test(s)
    || /Could not find the '(checked_at|checked_by|check_flagged|check_comment)' column/i.test(s);
};
const ckNotReady_ = db => { const st = ckState.get(db); return !!(st && st.ready === false && Date.now() - st.at < CK_RETRY_MS); };
/* THE SELF-ASSESSMENT BOXES' OWN memory (db/RUN-ME-127, the table imprest_self_ticks; item 16, handbook Part 264), the same shape again and kept apart on purpose: a table of its own, run
   before or after the others, or never. READY is remembered for the process; NOT READY for a minute. One probe (a row of one column) when nothing is known; a failure that is not a missing
   table proves nothing and is not remembered. */
const tkState = new WeakMap(), TK_RETRY_MS = 60 * 1000;
const tkNotReady_ = db => { const st = tkState.get(db); return !!(st && st.ready === false && Date.now() - st.at < TK_RETRY_MS); };
async function ticksReady_(db) {
  const st = tkState.get(db);
  if (st && st.ready) return true;
  if (tkNotReady_(db)) return false;
  try {
    const { error } = await db.from('imprest_self_ticks').select('imprest_id').limit(1);
    if (error) { if (tableMissing(error)) tkState.set(db, { ready: false, at: Date.now() }); return false; }
    tkState.set(db, { ready: true });
    return true;
  } catch (e) { if (tableMissing(e)) tkState.set(db, { ready: false, at: Date.now() }); return false; }
}
/* THE RETIREMENT'S TWO FEEDBACK TEXTS: whether they are required, and the sentences a retirement without
   them is refused with. ONE definition of each, asked by imprestMine (so the form draws the two boxes
   exactly when a Send without them would be refused: `feedbackRequired`) and by imprestRetire.

     "Imprest retirement is telling people to fill actual expense and there is nowhere to do so, they
      can't submit even after I checked them. (This is urgent - people have been stuck throughout the
      week)" -- the owner, 19 Dec 2026.

   Part 230 put the gate here and never put the two boxes on the retirement form (public/mod/imprest.js),
   so from the day db/RUN-ME-112 was run every retirement was refused for a box the form did not have --
   and an unretired imprest closes the next request. The page's own copies of the two sentences are held
   equal to these by test/imprest-retire-form.test.mjs; tools/browser-checks/portal-imprest-retire.mjs
   walks a retirement from the real form to this code. RETIRE_FORM_OLD is for a page from before the fix
   (it sends NEITHER field, so there is no box to point at): it says to reload, never "write". */
export const NEED_OFFICER_FEEDBACK = 'Andika tathmini yako mwenyewe ya safari hii. / Write your own assessment of this trip.';
export const NEED_CUSTOMER_FEEDBACK = 'Andika maoni ya mteja au mahali ulipotembelea. / Write feedback from the customer or place you visited.';
export const RETIRE_FORM_OLD = 'Fomu hii ya retirement ni ya zamani. Funga mfumo kisha ufungue tena (au pakia upya ukurasa), halafu jaza retirement: '
  + 'sasa ina visanduku viwili vipya, tathmini yako ya safari na maoni ya mteja au mahali ulipotembelea. '
  + '/ This retirement form is out of date. Close the app and open it again (or reload the page), then file the retirement: '
  + 'it now has two new boxes, your own assessment of the trip and feedback from the customer or place you visited.';
const feedbackRequired_ = db => !ckNotReady_(db);
const feedbackColsMissing_ = e => {
  const s = String((e && (e.message || e.code)) || e || '');
  return /column\s+\S*\b(officer_feedback|customer_feedback)\b\S*\s+does not exist/i.test(s) || /Could not find the '(officer_feedback|customer_feedback)' column/i.test(s);
};
/* ASKED ONLY ON THE WAY TO A REFUSAL: are the two feedback columns really in the database? The memory
   above (ckState) is kept by each server process and forgotten after a minute, so a process that has
   not read a list lately believes the columns are there; refusing a retirement on that belief alone, on
   a book where db/RUN-ME-112 was never run, would refuse it for a box the page was told not to draw.
   One row of one column, by a variable and never a literal (test/schema.test.mjs: the columns are
   declared in the migration, not in db/schema.sql). A read that fails for any other reason proves
   nothing, and the memory's answer stands. A retirement that carries both texts never comes here. */
const RET_FEEDBACK_PROBE = 'request_id, officer_feedback, customer_feedback';
async function feedbackColsThere_(db) {
  try {
    const { error } = await db.from('imprest_retirements').select(RET_FEEDBACK_PROBE).limit(1);
    if (error && feedbackColsMissing_(error)) { ckState.set(db, { ready: false, at: Date.now() }); return false; }
    return true;
  } catch (e) {
    if (feedbackColsMissing_(e)) { ckState.set(db, { ready: false, at: Date.now() }); return false; }
    return true;
  }
}
/** Imprest rows with the routing, scope and check columns when the database has them, narrowing on its own
    as each migration is found missing. `build(cols)` makes the query. */
async function readRows_(db, build) {
  if (!ckNotReady_(db) && !rtNotReady_(db) && !spNotReady_(db)) {
    try { const rows = await fetchAll(() => build(IMP_COLS_RT_SCOPE_CHECK)); ckState.set(db, { ready: true }); rtState.set(db, { ready: true }); spState.set(db, { ready: true }); return rows; }
    catch (e) {
      if (ckMissing_(e)) ckState.set(db, { ready: false, at: Date.now() });
      else if (spMissing_(e)) spState.set(db, { ready: false, at: Date.now() });
      else if (rtMissing_(e)) rtState.set(db, { ready: false, at: Date.now() });
      else throw e;
    }
  }
  if (!rtNotReady_(db) && !spNotReady_(db)) {
    try { const rows = await fetchAll(() => build(IMP_COLS_RT_SCOPE)); rtState.set(db, { ready: true }); spState.set(db, { ready: true }); return rows; }
    catch (e) {
      if (spMissing_(e)) spState.set(db, { ready: false, at: Date.now() });
      else if (rtMissing_(e)) rtState.set(db, { ready: false, at: Date.now() });
      else throw e;
    }
  }
  if (!rtNotReady_(db)) {
    try { const rows = await fetchAll(() => build(IMP_COLS_RT)); rtState.set(db, { ready: true }); return rows; }
    catch (e) { if (!rtMissing_(e)) throw e; rtState.set(db, { ready: false, at: Date.now() }); }
  }
  return fetchAll(() => build(IMP_COLS));
}
const routesCache = new WeakMap(), ROUTES_TTL_MS = 15 * 1000;
function parseRoutes_(raw) {
  try {
    const a = JSON.parse(String(raw || '[]'));
    return (Array.isArray(a) ? a : []).map(x => ({ from: [...new Set((Array.isArray(x && x.from) ? x.from : []).map(K).filter(Boolean))], via: K(x && x.via) }))
      .filter(x => x.from.length && x.via && !x.from.includes(x.via));
  } catch (e) { return []; }
}
async function readRoutes_(db) {
  const hit = routesCache.get(db);
  if (hit && Date.now() - hit.at < ROUTES_TTL_MS) return hit.routes;
  let routes = [];
  try {
    const { data } = await db.from('settings').select('value').eq('key', ROUTES_KEY).maybeSingle();
    routes = parseRoutes_(data && data.value);
  } catch (e) { routes = []; }
  routesCache.set(db, { at: Date.now(), routes });
  return routes;
}
const routeOf_ = (routes, role) => routes.find(r => r.from.includes(K(role))) || null;
const csv_ = v => String(v || '').split(',').map(x => x.trim()).filter(Boolean);
const holder_ = (cell, name) => { const c = String(cell == null ? '' : cell).trim(); return !!c && (K(c) === K(name) || sameName(c, name)); };

/** Where a request by `user` has to go first, or null when nothing routes their role. */
async function resolveRoute_(db, user, routes) {
  const rule = routeOf_(routes, user.role);
  if (!rule) return null;
  const col = ROUTE_COL[K(user.role)] || null;
  let teamRows = [];
  try { teamRows = await fetchAll(() => db.from('teams').select(col && col !== 'opm' ? 'team, opm, ' + col : 'team, opm')); }
  catch (e) { if (!tableMissing(e)) throw e; }
  let mine = col ? teamRows.filter(t => holder_(t[col], user.name)) : [];
  if (!mine.length && user.teams && user.teams.length) { const own = new Set(user.teams.map(K)); mine = teamRows.filter(t => own.has(K(t.team))); }
  const teams = [...new Set(mine.map(t => String(t.team || '').trim()).filter(Boolean))];
  const names = [...new Set(mine.map(t => leaderCell(t.opm)).filter(Boolean))];                // nobody and vacant seats name no confirmer (Part 308)
  let codes = [];
  try { codes = (await fetchAll(() => db.from('access_codes').select('code, name, role, teams'))).filter(c => K(c.role) === rule.via && leaderCell(c.name)); }
  catch (e) { codes = []; }
  const mineSet = new Set(teams.map(K));
  const confirmers = codes.filter(c => names.some(n => holder_(c.name, n))
    || (Array.isArray(c.teams) && c.teams.length && c.teams.some(t => mineSet.has(K(t)))));
  let note = '';
  if (!teams.length) note = 'Hakuna timu zilizopatikana kwa mwombaji; imekwenda kwa GM moja kwa moja. / No teams found for the requester; it went straight to the GM.';
  else if (!confirmers.length) note = (names.length
    ? 'Hakuna kodi ya ' + rule.via + ' inayolingana na ' + names.join(', ')
    : 'Hakuna ' + rule.via + ' aliyetajwa kwenye timu hizi') + '; imekwenda kwa GM moja kwa moja. / '
    + (names.length ? 'No ' + rule.via + ' sign-in matches ' + names.join(', ') : 'No ' + rule.via + ' is named on these teams') + '; it went straight to the GM.';
  return { via: rule.via, teams, names, confirmers, note };
}
/** May this code confirm that waiting request? The right role, and the OPM named for it or a team in common. */
function canConfirm_(user, row) {
  if (!row || row.stage !== 'opm' || !row.routed_via || K(user.role) !== K(row.routed_via)) return false;
  if (csv_(row.routed_names).some(n => holder_(user.name, n))) return true;
  const own = new Set((user.teams || []).map(K));
  return own.size > 0 && csv_(row.routed_teams).some(t => own.has(K(t)));
}

/** The GM's email and phone nudge for a request that is now with them. Best effort, after the row exists. */
async function nudgeGm_(db, q, nowMs) {
  const links = await gmActionLinks_(db, q.id);
  const facts = [['Jina / Name', q.fullName], ['Wadhifa / Role', q.imprestRole], ['Safari / Travel', q.travelDate],
    ['Mahali / Destination', q.destination || '—'], ['Jumla / Total', q.total]];
  if (q.opmBy) facts.push(['OPM ' + q.opmBy, (q.opmAmount != null && q.opmAmount !== q.total ? 'amethibitisha ' + money0(q.opmAmount) + ' / confirmed ' + money0(q.opmAmount) : 'amethibitisha / confirmed') + (q.opmComment ? ' · ' + q.opmComment.slice(0, 200) : '')]);
  facts.push(['Madhumuni / Purpose', String(q.purpose || '').slice(0, 300)]);
  const html = noticeHtml('Ombi jipya la imprest / New imprest request', facts, '') + (links ? `<div style="margin-top:14px">
      ${noticeButton('Amua sasa / Decide now', links.decide, '#0B2A6B')}
      ${noticeButton('Fungua kwenye portal / Open in the portal', links.portal, '#334155')}
    </div>` : `<p style="color:#6b7280;font-size:12px">Fungua Idhini ya imprest kuamua. / Open the imprest approval pane to decide.</p>`);
  const shown = q.opmAmount != null ? q.opmAmount : q.total;
  const mail = await sendMail(db, { toKey: 'IMPREST_GM_EMAIL',
    subject: 'HOPE PMO — ombi la imprest / imprest request: ' + q.fullName + ' · ' + money0(shown) + ' TZS',
    html });
  /* THE SECOND NUDGE, TO THE PHONE -- "GM needs phone notifications whenever there is an imprest even if he logs in
     via browser". Every handset whose code holds the approval pane and has turned alerts on (the bell in the portal;
     api/_lib/push.js). Same standing as the email: after the row, under a clock, reported rather than depended on. */
  const push = await pushTopic(db, 'IMPREST', {
    title: 'Ombi jipya la imprest / New imprest request',
    body: q.fullName + ' · ' + money0(shown) + ' TZS · ' + q.travelDate + (q.destination ? ' · ' + q.destination : '') + (q.opmBy ? ' · OPM ' + q.opmBy : ''),
    url: '/dashboard?imp=' + encodeURIComponent(q.id),
    tag: 'imprest-' + q.id,
  }, { nowMs });
  return { mail, push };
}

/** THE SCOPE PICKER'S OPTIONS -- zones and teams, for "destination from ANY zone/team/single-staff" and the
    training scope that names the same three words (handbook Part 222: one reusable idea, not two). ONE lean
    read of the teams table (team, zone and gmo only), through the SAME zone rule the advance desk and the
    name line already use (teamsZoned) -- never a second definition of which zone a team is in. Staff are the
    existing HR search, dedStaffFind, widened to this tab in FN_TAB below: no third way to find a person by
    name is built here. */
export async function imprestScopeOptions(db) {
  let rows = [];
  try { rows = await fetchAll(() => db.from('teams').select('team, zone, gmo')); } catch (e) { return { zones: [], teams: [] }; }
  const zoned = teamsZoned(rows);
  return { zones: zonesOfTeams(zoned), teams: [...new Set(zoned.map(t => String(t.team || '').trim()).filter(Boolean))].sort() };
}

/** THE ROUTING CARD'S DATA: the rules, the role names to pick from, and whether the migration has been run. */
export async function imprestRoutes(db, user) {
  const [routes, all] = await Promise.all([readRoutes_(db), readRoleNames_(db)]);
  let ready = rtState.get(db) ? rtState.get(db).ready === true : null;
  if (ready === null || ready === false) {
    try { const { error } = await db.from('imprest_requests').select('id, stage').limit(1); ready = !error || !rtMissing_(error) ? !error : false;
      rtState.set(db, ready ? { ready: true } : { ready: false, at: Date.now() }); } catch (e) { ready = false; }
  }
  return { ok: true, routes, roles: all, ready };
}
export async function imprestRoutesSave(db, user, args, nowMs, deps) {
  const list = Array.isArray(args && args.routes) ? args.routes : null;
  if (!list) bad('Chagua njia. / Choose the routes.');
  const seen = new Set(), out = [];
  for (const x of list) {
    const from = [...new Set((Array.isArray(x && x.from) ? x.from : []).map(K).filter(Boolean))].slice(0, 20), via = K(x && x.via).slice(0, 60);
    if (!from.length && !via) continue;
    if (!from.length) bad('Chagua wadhifa wa kupitisha. / Choose the roles that pass through.');
    if (!via) bad('Chagua wadhifa wa kupitia. / Choose the role they pass through.');
    if (from.includes(via)) bad('Wadhifa ' + via + ' hauwezi kupitia yenyewe. / ' + via + ' cannot pass through itself.');
    for (const r of from) { if (seen.has(r)) bad('Wadhifa ' + r + ' uko kwenye njia mbili. / ' + r + ' is in two routes.'); seen.add(r); }
    out.push({ from, via });
  }
  if (out.some(x => seen.has(x.via))) bad('Wadhifa wa kupitia hauwezi kuwa wa kupitishwa pia. / A role that others pass through cannot itself be routed.');
  const { error } = await db.from('settings').upsert({ key: ROUTES_KEY, value: JSON.stringify(out) }, { onConflict: 'key' });
  if (error) throw new Error(error.message);
  routesCache.set(db, { at: Date.now(), routes: out });
  if (deps && deps.noteSettingsWritten) deps.noteSettingsWritten(db);
  /* A ROUTE TAKEN AWAY DOES NOT MOVE A REQUEST ALREADY WAITING (its OPM was stamped on it), but the OPM's own list
     follows the rule in force -- so a waiting request whose OPM role is no longer routed to is stranded with an OPM
     who cannot see it. Say how many, here, so the GM releases them; a handful of rows, read once, on this save only. */
  let stranded = 0;
  if (!rtNotReady_(db)) {
    try {
      const vias = new Set(out.map(x => x.via));
      stranded = (await readRows_(db, cols => db.from('imprest_requests').select(cols).eq('status', 'pending').eq('stage', 'opm')))
        .filter(r => !vias.has(K(r.routed_via))).length;
    } catch (e) { stranded = 0; }
  }
  return { ok: true, routes: out, stranded };
}

/* --------------------------------------------------------------------------------- THE ASK
   "impRequest": staff_code is stamped from the SESSION, never trusted from the form; the
   accommodation rate is LOOKED UP from imprest_roles and stamped, never taken from the form's
   own preview figure, so a form left open across a rate change still prices at the rate that
   was in force when the button was pressed. */
export async function imprestRequest(db, user, args, nowMs) {
  const a = args || {};
  // The gate first, so a person who cannot ask is told that and not sent back for a comma.
  let owed;
  try { owed = await unretiredOf_(db, user.code); }
  catch (e) { if (!tableMissing(e)) throw e; bad(IMP_NOT_READY); }
  if (owed.length) bad(unretiredNote_(owed));
  const fullName = S_(a.fullName, 120);
  if (!fullName) bad('Andika jina kamili. / Enter your full name.');
  const email = S_(a.email, 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) bad('Andika barua pepe sahihi. / Enter a valid email.');
  const imprestRole = K(a.imprestRole).slice(0, 60);
  if (!imprestRole) bad('Chagua wadhifa. / Choose a role.');
  const travelDate = S_(a.travelDate, 10);
  if (!isDay(travelDate)) bad('Weka tarehe ya safari. / Pick a travel date.');
  const purpose = S_(a.purpose, 2000);
  if (!purpose) bad('Andika madhumuni ya safari. / Describe the purpose of the trip.');
  const sp = purposeScopeOf_(a);

  const rateRows = await readRoles_(db);
  if (rateRows === null) bad(IMP_NOT_READY);
  const rateRow = rateRows.find(r => K(r.role) === imprestRole);
  /* THE REQUESTER'S OWN ROLE IS ALWAYS ACCEPTED -- "It must be of existing and of user logged
     in": the form opens on the signed-in code's role whether or not the approver has priced it,
     and a trip without nights (fare, fuel, meals) must not be refused for a rate it never uses.
     Nights are still never priced at zero (below), and any OTHER unpriced role is still refused:
     nobody borrows a rate by naming a role the approver has not set. */
  const ownRole = !rateRow && imprestRole === K(user.role);
  if (!rateRow && !ownRole) bad('Wadhifa huo hauna kiwango bado -- mwidhinishaji aweke kwanza. / That role has no rate yet; ask the approver to add it.');
  const accomRate = rateRow ? num(rateRow.accommodation_per_day) : 0;

  const fareTrips = intNN(a.fareTrips), farePerTrip = intNN(a.farePerTrip), accomDays = intNN(a.accomDays);
  if (fareTrips === null || farePerTrip === null || accomDays === null) {
    bad('Idadi na gharama lazima ziwe namba nzima. / Trips, fares and nights must be whole numbers.');
  }
  const others = [1, 2, 3].map(i => {
    const desc = S_(a['other' + i + 'Desc'], 120);
    const amt = intNN(a['other' + i + 'Amount']);
    if (amt === null) bad('Gharama nyingine lazima ziwe namba nzima. / Other amounts must be whole numbers.');
    if (amt > 0 && !desc) bad('Eleza gharama nyingine ' + i + '. / Describe other expense ' + i + '.');
    return { desc, amt };
  });
  if (accomDays > 0 && accomRate === 0) {
    bad(rateRow
      ? 'Wadhifa huu una kiwango cha malazi 0 -- mwidhinishaji aweke kiwango kwanza. / This role\'s nightly rate is 0; ask the approver to set it before claiming nights.'
      : 'Wadhifa wako hauna kiwango cha malazi bado -- mwidhinishaji aweke kwenye Idhini ya imprest -> Viwango, au weka siku 0. / Your role has no nightly rate yet -- the approver sets it under Imprest approval -> Rates, or claim 0 nights.');
  }
  const fareAmount = fareTrips * farePerTrip;
  const accomAmount = accomDays * accomRate;
  const total = fareAmount + accomAmount + others.reduce((s, o) => s + o.amt, 0);
  if (total <= 0) bad('Ombi halina gharama yoyote. / The request has no costs on it.');
  if ([fareAmount, accomAmount, total].some(v => v > MONEY_MAX)) {
    bad('Kiasi ni kikubwa kupita kiasi -- angalia namba. / The amount is implausibly large; check the figures.');
  }

  const at = new Date(nowMs || Date.now()).toISOString();
  const row = {
    // App-side id, so the row that comes back can be deleted without a second read -- the
    // database default still covers rows inserted straight through SQL. Same convention as
    // pmo_adjustments (adjustmentRecord in portal-core.js).
    id: (globalThis.crypto && crypto.randomUUID) ? crypto.randomUUID()
        : 'imp-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10),
    requested_at: at, updated_at: at,
    staff_code: user.code || null, staff_name: user.name || '', staff_role: user.role || '',
    full_name: fullName, mobile: S_(a.mobile, 40), recipient_name: S_(a.recipientName, 120) || fullName,
    email, imprest_role: imprestRole, pay_mode: S_(a.payMode, 40), account_no: S_(a.accountNo, 80),
    travel_date: travelDate, destination: S_(a.destination, 120),
    fare_trips: fareTrips, fare_per_trip: farePerTrip, fare_amount: fareAmount,
    accom_days: accomDays, accom_rate: accomRate, accom_amount: accomAmount,
    other1_desc: others[0].desc || null, other1_amount: others[0].amt,
    other2_desc: others[1].desc || null, other2_amount: others[1].amt,
    other3_desc: others[2].desc || null, other3_amount: others[2].amt,
    total_amount: total, purpose, status: 'pending',
  };
  /* THROUGH THE OPM FIRST? Only when a rule names the requester's role AND the database has the routing columns; a
     request that cannot be routed (nobody named, no sign-in) still goes, to the GM, with the reason on it. */
  const routes = await readRoutes_(db);
  const rule = routes.length ? routeOf_(routes, user.role) : null;
  const notSwitchedOn = !!rule && rtNotReady_(db);          // meant to wait, and the database cannot hold the wait: say so
  const route = rule && !notSwitchedOn ? await resolveRoute_(db, user, routes) : null;
  const waiting = !!(route && !route.note);
  const routing = route ? { stage: waiting ? 'opm' : 'gm', routed_via: route.via, routed_names: route.names.join(', ') || null,
    routed_teams: route.teams.join(', ') || null, routed_note: route.note || null } : null;
  // PURPOSE AND SCOPE (RUN-ME-107): one object, written when either half was given -- degrades the same way routing does,
  // independently of it, if the migration has not been run; never the reason a request fails to go through.
  const scope = (sp.purposeKind || sp.scopeKind) ? { purpose_kind: sp.purposeKind, scope_kind: sp.scopeKind, scope_value: sp.scopeValue } : null;
  const tryRouting = !!routing && !rtNotReady_(db), tryScope = !!scope && !spNotReady_(db);
  let ins = await db.from('imprest_requests').insert([{ ...row, ...(tryRouting ? routing : {}), ...(tryScope ? scope : {}) }]).select('id').maybeSingle();
  let routedOk = tryRouting, scopedOk = tryScope;
  if (ins.error && tryScope && spMissing_(ins.error)) {
    // the scope migration is not run: remember it, drop just the scope columns, and send the request through regardless
    spState.set(db, { ready: false, at: Date.now() }); scopedOk = false;
    ins = await db.from('imprest_requests').insert([{ ...row, ...(tryRouting ? routing : {}) }]).select('id').maybeSingle();
  }
  if (ins.error && tryRouting && rtMissing_(ins.error)) {
    // the routing migration is not run: remember it, drop just the routing columns, and send the request through regardless
    rtState.set(db, { ready: false, at: Date.now() }); routedOk = false;
    ins = await db.from('imprest_requests').insert([{ ...row, ...(scopedOk ? scope : {}) }]).select('id').maybeSingle();
  }
  const { data, error } = ins;
  if (error) { if (tableMissing(error)) bad(IMP_NOT_READY); throw new Error(error.message); }
  const id = data && data.id;
  const q = { id, fullName, imprestRole, travelDate, destination: row.destination, total, purpose };

  /* THE FOLLOW-UP SNAPSHOT, after the request exists, best-effort: a failure here is reported on the row (followup.ok)
     and never thrown -- the imprest itself has already gone through by this point and that is what must not be undone.
     THE INSERT'S OWN {error} IS CHECKED, not just caught: PostgREST-style clients RESOLVE with {data:null, error} on a
     missing table, they do not reject, so a bare try/catch around the call alone would have let a failed write read as
     a success (caught by the deliberate-break pass's own graceful-fallback test). */
  let followup = null;
  if (scopedOk && sp.purposeKind === 'FOLLOWUP' && sp.scopeKind) {
    const snap = await followupSnapshot_(db, sp.scopeKind, sp.scopeValue, nowMs);
    followup = { ok: snap.ok, count: snap.rows.length, capped: snap.capped, note: snap.note };
    if (snap.ok && snap.rows.length) {
      try {
        const put = await db.from('imprest_followup_refs').insert(snap.rows.map(r => ({ imprest_id: id, ref: r.ref, full_name: r.full_name || null, team: r.team || null, leader: r.leader || null })));
        if (put && put.error) followup = { ok: false, count: 0, capped: false, note: String(put.error.message || put.error) };
      } catch (e) { followup = { ok: false, count: 0, capped: false, note: String((e && e.message) || e || '') }; }
    }
  }

  if (routedOk && waiting) {
    /* THE OPM'S NUDGE, not the GM's: the request waits for them. Each OPM sign-in that may confirm it hears on its
       own handset; the GM hears nothing until it is confirmed. */
    let pushed = 0, notes = [];
    for (const c of route.confirmers) {
      const pr = await pushCode(db, c.code, 'IMPREST_MINE', { title: 'Ombi linasubiri uthibitisho wako / A request needs your confirmation',
        body: fullName + ' · ' + money0(total) + ' TZS · ' + travelDate + (row.destination ? ' · ' + row.destination : ''),
        url: impLink_(id), tag: 'imprest-' + id + '-opm' }, { nowMs });
      pushed += pr.sent; if (pushNoteOf(pr)) notes.push(pushNoteOf(pr));
    }
    return { ok: true, id, total, accomRate, routed: { stage: 'opm', via: route.via, names: route.names }, emailed: false, emailNote: '',
      pushed, pushNote: notes.join(' · '), followup };
  }
  const nudge = await nudgeGm_(db, q, nowMs);
  // pushNote says so whenever a phone was NOT reached -- even when another one was.
  return { ok: true, id, total, accomRate, emailed: nudge.mail.sent, emailNote: nudge.mail.sent ? '' : nudge.mail.reason,
    pushed: nudge.push.sent, pushNote: pushNoteOf(nudge.push),
    routed: route && route.note ? { stage: 'gm', via: route.via, note: route.note } : null,
    routingNote: notSwitchedOn || (routing && !routedOk) ? 'Njia ya OPM haijawashwa (endesha db/RUN-ME-2026-11-05-imprest-opm-step.sql). / OPM routing is not switched on yet (run db/RUN-ME-2026-11-05-imprest-opm-step.sql).' : '',
    followup };
}
/* The deep link every imprest push carries: the portal lands on whichever imprest pane the
   code holds and opens the row (imprestOpenDeepLink_ in app.html). */
const impLink_ = id => '/dashboard?imp=' + encodeURIComponent(id);

/** The requester's own history, and only their own -- with the rate table so the form can
    offer roles without a second trip. */
export async function imprestMine(db, user) {
  let rows;
  try {
    rows = await readRows_(db, cols => db.from('imprest_requests').select(cols)
      .eq('staff_code', user.code || '~none~'));
  } catch (e) {
    if (!tableMissing(e)) throw e;
    return { ok: true, rows: [], roles: [], notReady: true };
  }
  const roles = await imprestRoles(db, user);
  /* The gate, said on the page before anyone types -- the SAME rows this history already holds,
     through the same test imprestRequest applies, so the form is closed exactly when the button
     would refuse. `unretired` carries the ids, `unretiredNote` the sentence the refusal uses. */
  const owed = rows.filter(r => String(r.status) === 'approved' && r.retire_total == null)
    .sort((x, y) => String(x.travel_date || '').localeCompare(String(y.travel_date || '')));
  /* The other gate, the same way: the retirements this page cannot open yet, through the test
     imprestRetire applies, in the sentence it refuses with. */
  const unfunded = rows.filter(isUnfunded_)
    .sort((x, y) => String(x.travel_date || '').localeCompare(String(y.travel_date || '')));
  /* WAITING FOR THIS PERSON TO CONFIRM: only asked when a rule routes requests through their role, and then one read
     of the waiting rows (a handful at any time), filtered to those they may confirm. */
  let confirm = [];
  const routes = await readRoutes_(db);
  if (routes.some(r => r.via === K(user.role)) && !rtNotReady_(db)) {
    try {
      const waitingRows = await readRows_(db, cols => db.from('imprest_requests').select(cols).eq('status', 'pending').eq('stage', 'opm'));
      confirm = waitingRows.filter(r => canConfirm_(user, r) && String(r.staff_code) !== String(user.code))
        .map(r => impRow(r, user.code)).sort((x, y) => (x.at || 0) - (y.at || 0));
    } catch (e) { if (!tableMissing(e) && !rtMissing_(e)) throw e; }
  }
  /* THE SELF-ASSESSMENT BOXES (item 16, Part 264): drawn on the retirement form exactly when the table that keeps them is known to be there, in the words the server holds
     (SELF_TICKS), so the page has no second copy of them. A retirement form can be opened only for an approved request that is not retired (`owed`, above), so the table is
     asked about only then: a person with nothing to retire pays nothing for the boxes, and once the table is known to be there it is remembered for the process. */
  const ticksOn = owed.length ? await ticksReady_(db) : false;
  return { ok: true, roles: roles.roles || [],
    selfTicks: ticksOn, selfTickList: ticksOn ? SELF_TICKS : [],
    unretired: owed.map(r => String(r.id)),
    unretiredNote: owed.length ? unretiredNote_(owed) : '',
    unfunded: unfunded.map(r => String(r.id)),
    unfundedNote: unfunded.length ? unfundedNote_(unfunded) : '',
    /* Whether a retirement must carry the two feedback texts, by the test imprestRetire applies
       (feedbackRequired_), read off what the list read above has just learnt of the check columns:
       the retirement form draws its two boxes on this and never decides it itself. */
    feedbackRequired: feedbackRequired_(db),
    confirm,
    rows: rows.map(r => impRow(r, user.code)).sort((x, y) => (y.at || 0) - (x.at || 0)) };
}

/** THE OPM CONFIRMS: the request goes on to the GM. The amount may be LOWER than asked (never higher: the requester
    asked for that much, and a higher figure is a new request), and a comment is required when it is. Guarded on the
    stage, so two OPMs for one request cannot both win. The GM is emailed and buzzed now, with the OPM's line on it,
    and the requester hears it is with the GM. */
export async function imprestConfirm(db, user, args, nowMs) {
  const a = args || {};
  const id = String(a.id || '').trim();
  if (!isUuid(id)) bad('Ombi halijachaguliwa. / No request chosen.');
  let rows;
  try { rows = await readRows_(db, cols => db.from('imprest_requests').select(cols).eq('id', id)); }
  catch (e) { if (!tableMissing(e)) throw e; bad(IMP_NOT_READY); }
  const row = rows.find(r => String(r.id) === id);
  if (!row) bad('Ombi halipo. / That request no longer exists.');
  if (row.stage !== 'opm' || String(row.status) !== 'pending') bad('Ombi hili halisubiri uthibitisho tena. / That request is no longer waiting for confirmation.');
  if (!canConfirm_(user, row)) bad('Ombi hili si la kuthibitisha na wewe: ni la ' + (row.routed_names || row.routed_via) + '. / That request is not yours to confirm: it waits for ' + (row.routed_names || row.routed_via) + '.');
  if (String(row.staff_code) === String(user.code)) bad('Huwezi kuthibitisha ombi lako mwenyewe. / You cannot confirm your own request.');
  const asked = num(row.total_amount);
  const amount = a.amount == null || a.amount === '' ? asked : intNN(a.amount);
  if (amount === null || amount <= 0) bad('Kiasi lazima kiwe namba nzima. / The amount must be a whole number.');
  if (amount > asked) bad('Huwezi kuthibitisha zaidi ya kilichoombwa (' + money0(asked) + '). / You cannot confirm more than was asked (' + money0(asked) + ').');
  const comment = S_(a.comment, 1000);
  if (amount !== asked && !comment) bad('Andika sababu ya kubadilisha kiasi. / A comment is required when the amount is changed.');
  const at = new Date(nowMs || Date.now()).toISOString();
  const { data, error } = await db.from('imprest_requests').update({ stage: 'gm', opm_by: user.name || '', opm_at: at, opm_amount: amount,
    opm_comment: comment || null, updated_at: at }).eq('id', id).eq('stage', 'opm').eq('status', 'pending').select('id');
  if (error) throw new Error(error.message);
  if (!data || !data.length) bad('Ombi hili limethibitishwa na mtu mwingine sasa hivi. / Somebody else just confirmed this one.');
  const q = { id, fullName: row.full_name || row.staff_name, imprestRole: row.imprest_role || '', travelDate: String(row.travel_date || '').slice(0, 10),
    destination: row.destination || '', total: asked, purpose: row.purpose || '', opmBy: user.name || '', opmAmount: amount, opmComment: comment };
  const nudge = await nudgeGm_(db, q, nowMs);
  const mine = await pushCode(db, row.staff_code, 'IMPREST_MINE', {
    title: 'OPM amethibitisha ombi lako / Your OPM confirmed your request',
    body: (amount !== asked ? money0(amount) + ' TZS (ulioomba ' + money0(asked) + ') · ' : '') + 'sasa liko kwa GM / now with the GM', url: impLink_(id), tag: 'imprest-' + id + '-opm-ok' }, { nowMs });
  return { ok: true, id, amount, asked, adjusted: amount !== asked, emailed: nudge.mail.sent, emailNote: nudge.mail.sent ? '' : nudge.mail.reason,
    pushed: nudge.push.sent + mine.sent, pushNote: pushNoteOf(nudge.push, mine) };
}

/** THE GM'S OVERRIDE: take a request out of the OPM's hands (the OPM is away, or the request cannot wait). */
export async function imprestRelease(db, user, args, nowMs) {
  const id = String(args && args.id || '').trim();
  if (!isUuid(id)) bad('Ombi halijachaguliwa. / No request chosen.');
  let rows;
  try { rows = await readRows_(db, cols => db.from('imprest_requests').select(cols).eq('id', id)); }
  catch (e) { if (!tableMissing(e)) throw e; bad(IMP_NOT_READY); }
  const row = rows.find(r => String(r.id) === id);
  if (!row) bad('Ombi halipo. / That request no longer exists.');
  if (row.stage !== 'opm' || String(row.status) !== 'pending') bad('Ombi hili halisubiri OPM. / That request is not waiting for the OPM.');
  const at = new Date(nowMs || Date.now()).toISOString();
  const note = 'Imeachiliwa kwa GM na ' + (user.name || '') + ' / Released to the GM by ' + (user.name || '');
  const { data, error } = await db.from('imprest_requests').update({ stage: 'gm', routed_note: note, updated_at: at }).eq('id', id).eq('stage', 'opm').eq('status', 'pending').select('id');
  if (error) throw new Error(error.message);
  if (!data || !data.length) bad('Ombi hili limebadilika sasa hivi. / That request just changed.');
  const nudge = await nudgeGm_(db, { id, fullName: row.full_name || row.staff_name, imprestRole: row.imprest_role || '', travelDate: String(row.travel_date || '').slice(0, 10),
    destination: row.destination || '', total: num(row.total_amount), purpose: row.purpose || '' }, nowMs);
  return { ok: true, id, emailed: nudge.mail.sent, pushed: nudge.push.sent };
}

/** THE GM's QUEUE. Every request, pending first; the counts are over the whole table so they
    do not move as the list is narrowed.

    THE COUNTS ARE FOUR HEAD COUNTS, NOT A WHOLE-TABLE READ -- same idiom as stageCounts() in
    portal-core.js: a count sends no rows, and the KPI strip needs exactly four of them
    (pending/approved/rejected/toRetire), never the wide free-text columns (purpose, comment)
    that IMP_COLS carries. Only the subset the caller actually asked for (the frontend defaults
    to 'pending' -- see IMPQ_STATE in app.html) is fetched with full columns; an unrecognised or
    blank `state` still means "all", exactly as it always has, so a whole-book request still
    reads the whole book -- just once, not five times over. */
export async function imprestQueue(db, user, args) {
  const a = args || {};
  const want = String(a.state || '').trim();

  const headCount = async build => {
    const { count, error } = await runQuery(build);
    if (error) throw error;
    return count || 0;
  };
  /* WAITING FOR THE OPM is not the GM's to decide: it is counted apart and left out of 'pending'. The count that
     tells whether the database has the routing columns comes first, so a database without them reads exactly as
     it always did.

     IT IS A READ THAT RETURNS ROWS (one at most), NOT A HEAD COUNT. A head request has no body, so when the column is
     missing the refusal comes back with no words at all (`{ message: '' }`): it cannot be told from any other failure
     and, rethrown, it is what the approvals tab printed as "[object Object]". A get carries PostgREST's message
     ("column ... does not exist"), which rtMissing_ recognises. And the probe never takes the tab down: whatever
     goes wrong in it, the pane is drawn the old way (nothing waits, nothing is left out of pending). */
  let waiting = 0, routed = false;
  if (!rtNotReady_(db)) {
    try {
      const res = await runQuery(() => db.from('imprest_requests')
        .select('id', { count: 'exact' }).eq('status', 'pending').eq('stage', 'opm').limit(1));
      if (res.error) throw res.error;
      waiting = res.count || 0;
      routed = true; rtState.set(db, { ready: true });
    } catch (e) {
      /* rtMissing_ FIRST: tableMissing matches any "does not exist", a missing COLUMN included. */
      if (rtMissing_(e)) rtState.set(db, { ready: false, at: Date.now() });
      else if (tableMissing(e)) return { ok: true, rows: [], notReady: true, counts: { pending: 0, approved: 0, rejected: 0, toRetire: 0, waiting: 0 } };
      waiting = 0; routed = false;
    }
  }
  let counts;
  try {
    counts = {
      pending: await headCount(() => { let q = db.from('imprest_requests')
        .select('id', { count: 'exact', head: true }).eq('status', 'pending'); return routed ? q.neq('stage', 'opm') : q; }),
      approved: await headCount(() => db.from('imprest_requests')
        .select('id', { count: 'exact', head: true }).eq('status', 'approved')),
      rejected: await headCount(() => db.from('imprest_requests')
        .select('id', { count: 'exact', head: true }).eq('status', 'rejected')),
      toRetire: await headCount(() => db.from('imprest_requests')
        .select('id', { count: 'exact', head: true }).eq('status', 'approved').is('retired_at', null)),
      waiting,
    };
  } catch (e) {
    if (!tableMissing(e)) throw e;
    return { ok: true, rows: [], notReady: true, counts: { pending: 0, approved: 0, rejected: 0, toRetire: 0, waiting: 0 } };
  }

  let rows;
  try {
    /* "With the OPM" on a database that cannot hold a wait (or whose probe above failed) is simply empty: asking it to
       filter on a column it may not have would be a read that fails, and "tables not created" would be the wrong thing
       to say about it. */
    rows = want === 'waiting' && !routed ? [] : await readRows_(db, cols => {
      let q = db.from('imprest_requests').select(cols);
      if (want === 'pending') { q = q.eq('status', 'pending'); if (routed) q = q.neq('stage', 'opm'); }
      else if (want === 'waiting') q = q.eq('status', 'pending').eq('stage', 'opm');
      else if (want === 'decided') q = q.neq('status', 'pending');
      else if (want === 'toRetire') q = q.eq('status', 'approved').is('retired_at', null);
      return q;
    });
  } catch (e) {
    if (!tableMissing(e)) throw e;
    return { ok: true, rows: [], notReady: true, counts };
  }
  const shown = rows.map(r => impRow(r, user.code));
  return { ok: true, counts, routed,
    rows: shown.sort((x, y) => (x.status === 'pending' && x.stage !== 'opm' ? 0 : 1) - (y.status === 'pending' && y.stage !== 'opm' ? 0 : 1)
      || (y.at || 0) - (x.at || 0)) };
}

/** APPROVE (possibly for less) OR REJECT, with a comment required to reject.
    THE ONE FUNCTION BOTH DOORS CALL -- the portal (a signed-in code holding impappr) and the
    emailed one-tap link (a synthetic user holding exactly that tab, minted in
    api/imprest-action.js after its token checks out). `args.viaEmail` is set only by that
    second door, and only ever moves the row from `false`; nothing a portal caller sends can
    forge it, because tabGate_ never lets that caller through the email door's user object. */
export async function imprestDecide(db, user, args, nowMs) {
  const a = args || {};
  const id = String(a.id || '').trim();
  if (!isUuid(id)) bad('Ombi halijachaguliwa. / No request chosen.');
  const approve = a.approve === true;
  const comment = String(a.comment || '').trim().slice(0, 1000);
  if (!approve && !comment) bad('Andika sababu ya kukataa. / A comment is required when rejecting.');
  let rows;
  try {
    rows = await readRows_(db, cols => db.from('imprest_requests').select(cols).eq('id', id));
  } catch (e) {
    if (!tableMissing(e)) throw e;
    bad(IMP_NOT_READY);
  }
  const row = rows.find(r => String(r.id) === id);
  if (!row) bad('Ombi halipo. / That request no longer exists.');
  if (String(row.status) !== 'pending') bad('Ombi hili tayari limeamuliwa. / That request has already been decided.');
  if (row.stage === 'opm') bad('Ombi hili bado linasubiri OPM (' + (row.routed_names || row.routed_via || '') + ') kulithibitisha. Liachilie kwanza ukitaka kuamua. / That request is still waiting for the OPM (' + (row.routed_names || row.routed_via || '') + ') to confirm it. Release it first if you want to decide it now.');
  const asked = num(row.total_amount);
  let granted = null;
  if (approve) {
    // the OPM's confirmed amount is what the GM starts from; the GM may still approve up to what was asked
    granted = a.approvedAmount == null ? (row.opm_amount != null ? num(row.opm_amount) : asked) : intNN(a.approvedAmount);
    if (granted === null || granted <= 0) bad('Kiasi cha kuidhinisha lazima kiwe namba nzima. / The approved amount must be a whole number.');
    if (granted > asked) bad('Huwezi kuidhinisha zaidi ya kilichoombwa. / You cannot approve more than was requested.');
  }
  const at = new Date(nowMs || Date.now()).toISOString();
  const patch = { status: approve ? 'approved' : 'rejected', approved_amount: approve ? granted : null,
    comment: comment || null, decided_by: user.name || '', decided_at: at, updated_at: at,
    decided_via_email: !!a.viaEmail };
  // Guarded on status so two decisions racing (the portal and the email link, say) cannot both win.
  const { data, error } = await db.from('imprest_requests')
    .update(patch).eq('id', id).eq('status', 'pending').select('id');
  if (error) throw new Error(error.message);
  if (!data || !data.length) bad('Ombi hili limeamuliwa na mtu mwingine sasa hivi. / Somebody else just decided this one.');

  const facts = [['Jina / Name', row.full_name || row.staff_name], ['Wadhifa / Role', row.imprest_role || ''],
    ['Safari / Travel', String(row.travel_date || '').slice(0, 10)], ['Mahali / Destination', row.destination || '—'],
    ['Kiliombwa / Requested', asked], ['Uamuzi / Decision', approve ? 'IMEIDHINISHWA · ' + money0(granted) + ' TZS' : 'IMEKATALIWA'],
    ['Maoni / Comment', comment || '—'], ['Aliyeamua / Decided by', (user.name || '') + (a.viaEmail ? ' (barua pepe / email)' : '')]]
    .concat(row.opm_by ? [['OPM ' + row.opm_by, (row.opm_amount != null ? money0(row.opm_amount) + ' TZS' : 'amethibitisha / confirmed') + (row.opm_comment ? ' · ' + row.opm_comment : '')]] : []);
  const requester = await sendMail(db, { to: row.email,
    subject: 'HOPE PMO — ombi lako la imprest / your imprest request: ' + (approve ? 'imeidhinishwa / approved' : 'imekataliwa / rejected'),
    html: noticeHtml('Ombi lako la imprest / Your imprest request', facts,
      approve ? 'Ukifika, jaza retirement na picha za risiti. / On arrival, file the retirement with receipt photos.'
              : 'Wasiliana na GM ukihitaji maelezo. / Speak to the GM if you need more.') });
  /* THE PHONES: the requester hears the decision on their own handset; an approval also
     reaches the accountant, whose next move it is. "all imprest processes send browser /
     device notifications." */
  const who = row.full_name || row.staff_name || '';
  const travel = String(row.travel_date || '').slice(0, 10);
  const mine = await pushCode(db, row.staff_code, 'IMPREST_MINE', {
    title: approve ? 'Imprest yako imeidhinishwa / Your imprest: approved' : 'Imprest yako imekataliwa / Your imprest: rejected',
    body: (approve ? money0(granted) + ' TZS' : (comment || '').slice(0, 80)) + ' · ' + travel,
    url: impLink_(id), tag: 'imprest-' + id + '-decided',
  }, { nowMs });
  const fund = approve ? await pushTopic(db, 'IMPREST_FUND', {
    title: 'Imprest imeidhinishwa — inasubiri kutolewa / Approved, to be funded',
    body: who + ' · ' + money0(granted) + ' TZS · ' + travel,
    url: impLink_(id), tag: 'imprest-' + id + '-fund',
  }, { nowMs }) : null;
  return { ok: true, id, status: patch.status, granted,
    emailed: { requester: requester.sent }, emailNote: requester.sent ? '' : requester.reason,
    pushed: mine.sent + (fund ? fund.sent : 0), pushNote: pushNoteOf(mine, fund) };
}

/** THE RETIREMENT. Own request, approved, not yet retired; once, ever. Ported from hoop-pmo's
    imprest almost unchanged -- the claim-then-finish order below is already correct and the
    reasoning does not change for HOPE.

    ORDER OF WRITES -- THE REQUEST IS THE LOCK, AND IT IS TAKEN FIRST.
      1. CLAIM: stamp retired_at on the request, guarded on it being null. Of two overlapping
         presses exactly one matches the row; the other matches nothing and is told so.
         retire_total stays null, which is what "claimed, not finished" means everywhere.
      2. The retirement row, then the photos.
      3. FINISH: stamp retire_total and the balance, guarded on OUR claim stamp.
    A press that died between 1 and 3 leaves a claim with no summary. It is resumable ONLY once
    the claim is older than any serverless function can live (RETIRE_CLAIM_MS): the same
    requester re-claims -- guarded on the stale stamp, so two resumers cannot both win --
    clears the wreckage under it, and writes again. A young claim reads as "being filed, try
    again in a minute", never wreckage; a finished retirement is refused before any of this. */
const RETIRE_CLAIM_MS = 2 * 60 * 1000;
const IMP_PHOTO_MAX_BYTES = 200 * 1024;
const IMP_PHOTO_MAX = 3;
const IMP_PHOTO_MIN_BYTES = 1024;
function photoBytes(s) {
  const v = String(s || '');
  const m = /^data:image\/(jpeg|jpg|png|webp);base64,((?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?)$/.exec(v);
  if (!m || !m[2]) return null;
  const b64 = m[2];
  const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.floor(b64.length * 3 / 4) - pad;
}
export async function imprestRetire(db, user, args, nowMs) {
  const a = args || {};
  const id = String(a.id || '').trim();
  if (!isUuid(id)) bad('Ombi halijachaguliwa. / No request chosen.');
  let rows;
  try {
    rows = await fetchAll(() => db.from('imprest_requests').select(IMP_COLS).eq('id', id));
  } catch (e) {
    if (!tableMissing(e)) throw e;
    bad(IMP_NOT_READY);
  }
  const row = rows.find(r => String(r.id) === id);
  if (!row || String(row.staff_code || '') !== String(user.code || '')) bad('Ombi halipo. / That request no longer exists.');
  if (String(row.status) !== 'approved') bad('Retirement ni ya ombi lililoidhinishwa tu. / Only an approved request can be retired.');
  if (row.retire_total != null) bad('Ombi hili tayari lina retirement. / This request has already been retired.');
  /* FUNDED BEFORE RETIRED (unfundedOf_ above), ahead of the form so a person who cannot retire
     is told that and not sent back for a receipt. Decided on the row already in hand; the list
     behind the sentence is read only on the way to a refusal, so a retirement that goes through
     costs no read it did not cost before. Read fresh, on the requester's code: if Accounts
     recorded the money between the page and the tap, the row is no longer on the list and the
     retirement goes through. */
  if (isUnfunded_(row)) {
    const owed = await unfundedOf_(db, user.code);
    if (owed.some(r => String(r.id) === id)) bad(unfundedNote_(owed));
  }

  const fare = intNN(a.fareActual), accom = intNN(a.accomActual);
  const o1 = intNN(a.other1Actual), o2 = intNN(a.other2Actual), o3 = intNN(a.other3Actual);
  if ([fare, accom, o1, o2, o3].some(v => v === null)) {
    bad('Gharama halisi lazima ziwe namba nzima. / Actual costs must be whole numbers.');
  }
  const photos = Array.isArray(a.photos) ? a.photos.filter(p => String(p || '').trim()) : [];
  if (!photos.length) bad('Weka angalau picha moja ya risiti (bora 3). / Attach at least one receipt photo (ideally 3).');
  if (photos.length > IMP_PHOTO_MAX) bad('Picha ni 3 zaidi. / At most 3 photos.');
  const sized = photos.map(p => ({ data: String(p), bytes: photoBytes(p) }));
  if (sized.some(p => p.bytes === null)) bad('Picha moja si picha halali (JPEG/PNG). / One photo is not a valid image.');
  if (sized.some(p => p.bytes > IMP_PHOTO_MAX_BYTES)) {
    bad('Picha moja ni kubwa mno (zaidi ya ' + Math.round(IMP_PHOTO_MAX_BYTES / 1024) + 'KB). Ipunguze kisha jaribu tena. '
      + '/ One photo is too large; shrink it and try again.');
  }
  if (sized.some(p => p.bytes < IMP_PHOTO_MIN_BYTES)) bad('Picha moja ni ndogo mno kuwa risiti. / One photo is too small to be a receipt.');
  /* THE GATE: officer and customer feedback, required to file at all -- the owner's own words, item 7 of the
     12 Dec standing order. Required ONLY where db/RUN-ME-112 is run (feedbackRequired_: the memory every
     other optional-column group here uses), so a book that has not run it keeps the retirement exactly as
     it was: nothing here is the reason a trip cannot be retired there.
     SINCE 19 DEC (the owner: "there is nowhere to do so ... people have been stuck throughout the week"): the
     form HAS the two boxes, and imprestMine tells the page whether to draw them (feedbackRequired, the same
     feedbackRequired_ asked here). Three things changed in this gate with that fix: (1) before a retirement
     is refused for want of a text, the database itself is asked whether the columns exist
     (feedbackColsThere_): the memory is one process's and a minute old, and a cold process on a book that
     never ran the migration must not refuse for a box the page was told not to draw; (2) a request that
     carries NEITHER field comes from a page older than the fix, which has no box to point at: it is told to
     reload (RETIRE_FORM_OLD), never to "write"; (3) what the page typed is kept whenever it was sent, and
     the insert below still falls back by itself where the columns are missing. A retirement that carries
     both texts costs no read it did not cost before. */
  let fbRequired = feedbackRequired_(db);
  const officerFeedback = S_(a.officerFeedback, 1000);
  const customerFeedback = S_(a.customerFeedback, 1000);
  if (fbRequired && (!officerFeedback || !customerFeedback)) {
    fbRequired = await feedbackColsThere_(db);
    if (fbRequired) {
      if (a.officerFeedback === undefined && a.customerFeedback === undefined) bad(RETIRE_FORM_OLD);
      if (!officerFeedback) bad(NEED_OFFICER_FEEDBACK);
      bad(NEED_CUSTOMER_FEEDBACK);
    }
  }
  const total = fare + accom + o1 + o2 + o3;
  if (total > MONEY_MAX) bad('Kiasi ni kikubwa kupita kiasi -- angalia namba. / The amount is implausibly large; check the figures.');
  const approved = num(row.approved_amount);
  const balance = approved - total;
  const at = new Date(nowMs || Date.now()).toISOString();

  const busy = () => bad('Retirement ya ombi hili inaendelea kuwasilishwa -- jaribu tena baada ya dakika moja. '
    + '/ This retirement is being filed right now; try again in a minute.');
  let claim = await db.from('imprest_requests')
    .update({ retired_at: at, updated_at: at })
    .eq('id', id).eq('status', 'approved').is('retired_at', null).select('id');
  if (claim.error) throw new Error(claim.error.message);
  if (!claim.data || !claim.data.length) {
    const dead = row.retired_at && (Date.now() - Date.parse(row.retired_at)) > RETIRE_CLAIM_MS;
    if (!dead) busy();
    claim = await db.from('imprest_requests')
      .update({ retired_at: at, updated_at: at })
      .eq('id', id).eq('retired_at', row.retired_at).is('retire_total', null).select('id');
    if (claim.error) throw new Error(claim.error.message);
    if (!claim.data || !claim.data.length) busy();
    for (const t of ['imprest_photos', 'imprest_retirements']) {
      const { error } = await db.from(t).delete().eq('request_id', id);
      if (error) throw new Error(error.message);
    }
  }
  const dup = err => /duplicate|unique|23505/i.test(String((err && (err.message || err.code)) || ''));
  const retRow = { request_id: id, filed_at: at, filed_by_code: user.code || null, filed_by_name: user.name || '',
    fare_actual: fare, accom_actual: accom, other1_actual: o1, other2_actual: o2, other3_actual: o3,
    total_actual: total, notes: String(a.notes || '').trim().slice(0, 1000) || null, photo_count: sized.length };
  let { error: rErr } = await db.from('imprest_retirements')
    .insert([{ ...retRow, officer_feedback: officerFeedback || null, customer_feedback: customerFeedback || null }]);
  if (rErr && feedbackColsMissing_(rErr)) {
    // the check migration is not run after all: remember it and file the retirement with no feedback columns, never failing on their account
    ckState.set(db, { ready: false, at: Date.now() });
    ({ error: rErr } = await db.from('imprest_retirements').insert([retRow]));
  }
  if (rErr) {
    if (tableMissing(rErr)) bad(IMP_NOT_READY);
    if (dup(rErr)) busy();
    throw new Error(rErr.message);
  }
  const { error: pErr } = await db.from('imprest_photos').insert(
    sized.map((p, i) => ({ request_id: id, seq: i + 1, data: p.data, bytes: p.bytes })));
  if (pErr) { if (dup(pErr)) busy(); throw new Error(pErr.message); }
  const { data: done, error: uErr } = await db.from('imprest_requests')
    .update({ retire_total: total, retire_balance: balance, updated_at: at })
    .eq('id', id).eq('retired_at', at).select('id');
  if (uErr) throw new Error(uErr.message);
  if (!done || !done.length) busy();
  /* THE SELF-ASSESSMENT BOXES (item 16, Part 264): kept now that the retirement is whole, and never a reason to refuse it, to wait or to fail. Nothing is read or written when the form sent none
     ticked (ticksOf), and a book that has not run db/RUN-ME-127 keeps none (ticksReady_ says so from memory). One insert when there are boxes to keep; the answer says whether they were kept. */
  const ticks = ticksOf(a.selfTicks);
  let ticksNote = null;
  if (ticks) {
    ticksNote = 'not kept';
    if (await ticksReady_(db)) {
      try {
        const { error: kErr } = await db.from('imprest_self_ticks').insert([{ imprest_id: id, ticks, filed_by: user.code || null }]);
        if (!kErr) ticksNote = 'kept';
        else if (tableMissing(kErr)) tkState.set(db, { ready: false, at: Date.now() });
      } catch (e) { /* the retirement is whole; the boxes are the one thing that may be lost, and the answer says so */ }
    }
  }
  /* THE PHONES: a retirement is the approver's to review and the accountant's to reconcile. */
  const note = {
    title: 'Retirement ya imprest imewasilishwa / Imprest retirement filed',
    body: (row.full_name || row.staff_name || user.name || '') + ' · ' + money0(total) + ' TZS'
      + ' · salio / balance ' + money0(balance) + ' TZS',
    url: impLink_(id), tag: 'imprest-' + id + '-retired',
  };
  const toAppr = await pushTopic(db, 'IMPREST', note, { nowMs });
  const toFund = await pushTopic(db, 'IMPREST_FUND', note, { nowMs });
  const toCheck = await pushTopic(db, 'IMPREST_CHECK', note, { nowMs });
  return { ok: true, id, total, approved, balance, photos: sized.length, selfTicks: ticksNote,
    pushed: toAppr.sent + toFund.sent + toCheck.sent, pushNote: pushNoteOf(toAppr, toFund, toCheck) };
}

/* ============================================================================ THE IMPREST RECORD
   "(16) imprest performance tied to points: weekly ticks, self-assessment checkboxes, customer-performance factoring, admin's approval-time recommendation, an average shown
   to the requester as a note that funding may be reduced." -- the owner, 12 Dec 2026, item 16 (handbook Part 264; the pure rules, how they were read and what was not built are
   in imprest-record.js).

   imprestRecord({ id? }): no id is the signed-in person's own record, shown to them on the request page; an id names a request, and the record of whoever asked it is given to a
   holder of a review pane (impappr, imprep or impchk) or to the requester themself, and to nobody else (an unknown request and somebody else's read the same). What is read: that
   person's own imprest rows of the last RECORD_DAYS days (one read, the columns the screens already read), the boxes of the trips that have them (one read, only when db/RUN-ME-127 is
   known to be there), and, for a reviewer only, the one Settings row that holds the owner's line (IMPREST_RECORD_LOW_PCT, kept for fifteen seconds). It writes nothing, it
   approves, reduces and refuses nothing, and a failure to read the boxes leaves the record to the admin check alone. */
const RECORD_DAYS = 400;
const LOW_KEY = 'IMPREST_RECORD_LOW_PCT';
const lowCache = new WeakMap(), LOW_TTL_MS = 15 * 1000;
async function readLow_(db) {
  const hit = lowCache.get(db);
  if (hit && Date.now() - hit.at < LOW_TTL_MS) return hit.value;
  let value = null;
  try {
    const { data } = await db.from('settings').select('value').eq('key', LOW_KEY).maybeSingle();
    value = lowOf(data && data.value);
  } catch (e) { value = null; }
  lowCache.set(db, { at: Date.now(), value });
  return value;
}
export async function imprestRecord(db, user, args, nowMs) {
  const id = String((args && args.id) || '').trim();
  const tabs = user.tabs || [];
  const reviewer = tabs.includes('impappr') || tabs.includes('imprep') || tabs.includes('impchk');
  const empty = extra => ({ ok: true, who: 'own', name: '', n: 0, avg: null, trips: [], low: null, verdict: null, ...extra });
  let code = String(user.code || ''), who = 'own', name = user.name || '';
  if (id) {
    if (!isUuid(id)) bad('Ombi halijachaguliwa. / No request chosen.');
    let one;
    try {
      one = await fetchAll(() => db.from('imprest_requests').select('id, staff_code, staff_name, full_name').eq('id', id));
    } catch (e) {
      if (!tableMissing(e)) throw e;
      return empty({ notReady: true });
    }
    const r = one.find(x => String(x.id) === id);
    if (!r) bad('Ombi halipo. / That request no longer exists.');
    if (String(r.staff_code || '') !== code) {
      if (!reviewer) bad('Ombi halipo. / That request no longer exists.');
      who = 'requester';
    }
    code = String(r.staff_code || '');
    name = r.full_name || r.staff_name || '';
  }
  if (!code) return empty({ who, name });
  const since = new Date((nowMs || Date.now()) - RECORD_DAYS * 86400000).toISOString().slice(0, 10);
  let rows;
  try {
    rows = await readRows_(db, cols => db.from('imprest_requests').select(cols).eq('staff_code', code).gte('travel_date', since));
  } catch (e) {
    if (!tableMissing(e)) throw e;
    return empty({ who, name, notReady: true });
  }
  const trips = rows.map(r => impRow(r, user.code)).filter(r => r.retiredAt);
  const ticks = {};
  let ticksOn = await ticksReady_(db);
  if (trips.length && ticksOn) {
    try {
      const got = await fetchAll(() => db.from('imprest_self_ticks').select('imprest_id, ticks').in('imprest_id', trips.map(t => t.id)));
      for (const g of got) ticks[String(g.imprest_id)] = g.ticks;
    } catch (e) { ticksOn = false; if (tableMissing(e)) tkState.set(db, { ready: false, at: Date.now() }); }
  }
  const rec = recordOf(trips, ticks, RECORD_TRIPS);
  const low = reviewer ? await readLow_(db) : null;
  return { ok: true, who, name, n: rec.n, avg: rec.avg, trips: rec.trips, low, verdict: verdictOf(rec.avg, low), ticksOn };
}

/* ============================================================================ THE IMPREST CHECK
   "(7) imprest retirement gated on officer/customer feedback THEN a new 'Imprest check'
    admin-approval tab." -- the owner, 12 Dec 2026, item 7 of that day's standing order.

   THE GATE is above, in imprestRetire: no retirement without both feedback boxes, once
   db/RUN-ME-112 is run. THIS is the tab that comes after it: every retired request sits here,
   CHECKABLE, until a holder of impchk marks it checked or flags it. Read as a review layer, not
   a second lock on the next request -- "retired" still means what it means today (retired_at and
   retire_total), and that is still what frees a traveller to ask for their next imprest. See the
   migration's own header for why this reading was chosen over the stricter one. */
const CHK_COLS = 'id, requested_at, staff_code, staff_name, full_name, imprest_role, travel_date, '
  + 'destination, retired_at, retire_total, retire_balance, checked_at, checked_by, check_flagged, check_comment';
/* THE PURPOSE AND THE SCOPE RIDE WITH THE CHECK ROWS (handbook Part 243), so that the check drawer can open a
   follow-up imprest's own customer list, and with it the pictures taken under it: the check is where they are
   looked at. They are db/RUN-ME-107's columns (SCOPE_COLS), asked for only while that file is not known to be
   missing (spNotReady_, the memory readRows_ keeps); a database that says they are missing is read again without
   them, in the same request, and remembered for a minute. The queue never fails, and never empties, for them. */
const CHK_COLS_SCOPE = CHK_COLS + ', ' + SCOPE_COLS;
/** The queue: every retired request not yet checked, newest-filed first -- the admin's own
    worklist. `state` narrows to 'checked' or 'flagged' for the review history; anything else (the
    default) is the open worklist. Counts are head counts, same idiom as imprestQueue's own. */
export async function imprestCheckQueue(db, user, args) {
  const want = String((args && args.state) || '').trim();
  const headCount = async build => { const { count, error } = await runQuery(build); if (error) throw error; return count || 0; };
  /* THE SAME ONE-ROW-NOT-A-HEAD PROBE imprestQueue's own routing read uses, and for the identical reason: a
     plain HEAD request has no body, so a missing column comes back with NO WORDS at all (`{ message: '' }`),
     which ckMissing_ cannot recognise -- rethrown, that is the exact "[object Object]" bug imprestQueue's own
     comment describes. A GET with count:'exact' and limit(1) carries the real PostgREST message while still
     costing at most one row, and it doubles as the toCheck count itself. checked_at is named IN THE SELECT
     LIST, not only in a filter: PostgREST refuses the whole query for an unknown column whichever clause
     names it, but imprestQueue's own sibling probe only ever proved this through a filter (stage, via .eq),
     and .is()/.not() are filters too -- naming the column here as well is what actually exercises it.
     PROBE_COLS, a variable and never a literal at the call site, on purpose: a literal 'id, checked_at'
     right here once made test/schema.test.mjs's own static scan flag checked_at as asked for in a column
     the schema does not (yet) have -- true, until db/RUN-ME-112 is run, and exactly the thing that scan
     exists to catch. Every other optional column in this file (CHK_COLS, IMP_COLS_RT_SCOPE_CHECK) is
     already read through a variable for the same reason; this probe now follows the same rule. */
  const PROBE_COLS = 'id, checked_at';
  let toCheck = 0, ckOk = false;
  try {
    const res = await runQuery(() => db.from('imprest_requests').select(PROBE_COLS, { count: 'exact' })
      .eq('status', 'approved').not('retired_at', 'is', null).is('checked_at', null).limit(1));
    if (res.error) throw res.error;
    toCheck = res.count || 0; ckOk = true; ckState.set(db, { ready: true });
  } catch (e) {
    if (ckMissing_(e)) ckState.set(db, { ready: false, at: Date.now() });
    else if (!tableMissing(e)) throw e;
  }
  if (!ckOk) return { ok: true, rows: [], notReady: true, counts: { toCheck: 0, checked: 0, flagged: 0 } };
  let counts;
  try {
    counts = {
      toCheck,
      checked: await headCount(() => db.from('imprest_requests').select('id', { count: 'exact', head: true })
        .eq('status', 'approved').not('checked_at', 'is', null).eq('check_flagged', false)),
      flagged: await headCount(() => db.from('imprest_requests').select('id', { count: 'exact', head: true })
        .eq('status', 'approved').eq('check_flagged', true)),
    };
  } catch (e) {
    if (!tableMissing(e)) throw e;
    return { ok: true, rows: [], notReady: true, counts: { toCheck: 0, checked: 0, flagged: 0 } };
  }
  let rows;
  const build = cols => {
    let q = db.from('imprest_requests').select(cols).eq('status', 'approved');
    if (want === 'checked') q = q.not('checked_at', 'is', null).eq('check_flagged', false);
    else if (want === 'flagged') q = q.eq('check_flagged', true);
    else q = q.not('retired_at', 'is', null).is('checked_at', null);
    return q;
  };
  try {
    if (spNotReady_(db)) rows = await fetchAll(() => build(CHK_COLS));
    else {
      try { rows = await fetchAll(() => build(CHK_COLS_SCOPE)); spState.set(db, { ready: true }); }
      catch (e) {
        if (!spMissing_(e)) throw e;
        spState.set(db, { ready: false, at: Date.now() });
        rows = await fetchAll(() => build(CHK_COLS));
      }
    }
  } catch (e) {
    if (tableMissing(e) || ckMissing_(e)) return { ok: true, rows: [], notReady: true, counts };
    throw e;
  }
  const retBy = new Map();
  if (rows.length) {
    const ids = rows.map(r => String(r.id));
    const rets = await readRets_(db, cols => db.from('imprest_retirements').select(cols).in('request_id', ids));
    for (const t of rets) retBy.set(String(t.request_id), t);
  }
  const out = rows.map(r => {
    const t = retBy.get(String(r.id));
    return {
      id: String(r.id), at: r.requested_at ? Date.parse(r.requested_at) : null,
      staffName: r.staff_name || '', fullName: r.full_name || '', imprestRole: r.imprest_role || '',
      travelDate: r.travel_date ? String(r.travel_date).slice(0, 10) : '', destination: r.destination || '',
      retiredAt: r.retired_at ? Date.parse(r.retired_at) : null, retireTotal: num(r.retire_total), retireBalance: num(r.retire_balance),
      officerFeedback: (t && t.officer_feedback) || '', customerFeedback: (t && t.customer_feedback) || '',
      filedBy: (t && t.filed_by_name) || '',
      checkedAt: r.checked_at ? Date.parse(r.checked_at) : null, checkedBy: r.checked_by || '',
      checkFlagged: !!r.check_flagged, checkComment: r.check_comment || '',
      purposeKind: r.purpose_kind || null, scopeKind: r.scope_kind || null, scopeValue: r.scope_value || '',
    };
  }).sort((x, y) => (y.retiredAt || y.at || 0) - (x.retiredAt || x.at || 0));
  return { ok: true, rows: out, counts };
}

/** THE ADMIN'S ACTION: mark a retired request CHECKED, or FLAG it with a comment. Once only --
    guarded on checked_at still being null, same shape as every other once-only step here (the
    retirement claim above, a decision in imprestDecide). A comment is required only to flag,
    mirroring imprestDecide's own "a comment is required when rejecting". The requester hears
    either outcome on their own phone: a flag is the one thing they must act on, and a clean
    check is still worth knowing, the same courtesy imprestFund already extends for funding. */
export async function imprestCheck(db, user, args, nowMs) {
  const a = args || {};
  const id = String(a.id || '').trim();
  if (!isUuid(id)) bad('Ombi halijachaguliwa. / No request chosen.');
  const flag = a.flag === true;
  const comment = S_(a.comment, 1000);
  if (flag && !comment) bad('Andika sababu ya kuweka alama. / A comment is required when flagging.');
  let rows;
  try { rows = await fetchAll(() => db.from('imprest_requests').select(CHK_COLS).eq('id', id)); }
  catch (e) {
    if (ckMissing_(e)) bad('Jedwali la ukaguzi halijatengenezwa bado. Endesha db/RUN-ME-112-imprest-check.sql kwenye Supabase. / The check columns have not been created yet -- run that migration first.');
    if (!tableMissing(e)) throw e;
    bad(IMP_NOT_READY);
  }
  const row = rows.find(r => String(r.id) === id);
  if (!row) bad('Ombi halipo. / That request no longer exists.');
  if (!row.retired_at || row.retire_total == null) bad('Retirement bado haijawasilishwa kwa ombi hili. / No retirement has been filed for this request yet.');
  if (row.checked_at) bad('Ombi hili tayari limekaguliwa. / This request has already been checked.');
  const at = new Date(nowMs || Date.now()).toISOString();
  const { data, error } = await db.from('imprest_requests')
    .update({ checked_at: at, checked_by: user.name || '', check_flagged: flag, check_comment: comment || null, updated_at: at })
    .eq('id', id).is('checked_at', null).select('id');
  if (error) {
    if (ckMissing_(error)) bad('Jedwali la ukaguzi halijatengenezwa bado. Endesha db/RUN-ME-112-imprest-check.sql kwenye Supabase. / The check columns have not been created yet -- run that migration first.');
    throw new Error(error.message);
  }
  if (!data || !data.length) bad('Ombi hili limekaguliwa na mtu mwingine sasa hivi. / Somebody else just checked this one.');
  const mine = await pushCode(db, row.staff_code, 'IMPREST_MINE', {
    title: flag ? 'Retirement yako imewekewa alama / Your retirement was flagged' : 'Retirement yako imekaguliwa / Your retirement was checked',
    body: (flag ? comment.slice(0, 120) : 'Hakuna tatizo lililoonekana / Nothing found wrong') + ' · ' + (user.name || ''),
    url: impLink_(id), tag: 'imprest-' + id + '-checked',
  }, { nowMs });
  return { ok: true, id, flagged: flag, checkedBy: user.name || '', pushed: mine.sent, pushNote: pushNoteOf(mine) };
}

/** The receipts for ONE request, on demand -- a requester sees only their own; a holder of
    impappr or imprep sees any. The caller has already checked FN_TAB (impreq/impappr/imprep);
    this narrows further, exactly as hoop-pmo's impPhotos does. */
export async function imprestPhotos(db, user, args) {
  const id = String((args && args.id) || '').trim();
  if (!isUuid(id)) bad('Ombi halijachaguliwa. / No request chosen.');
  const reviewer = (user.tabs || []).includes('impappr') || (user.tabs || []).includes('imprep') || (user.tabs || []).includes('impchk');
  if (!reviewer) {
    let own;
    try {
      own = await fetchAll(() => db.from('imprest_requests').select('id, staff_code').eq('id', id));
    } catch (e) {
      if (!tableMissing(e)) throw e;
      return { ok: true, photos: [], notReady: true };
    }
    const r = own.find(x => String(x.id) === id);
    if (!r || String(r.staff_code || '') !== String(user.code || '')) bad('Ombi halipo. / That request no longer exists.');
  }
  let rows;
  try {
    rows = await fetchAll(() => db.from('imprest_photos').select('seq, data, bytes').eq('request_id', id));
  } catch (e) {
    if (!tableMissing(e)) throw e;
    return { ok: true, photos: [] };
  }
  return { ok: true, photos: rows.map(p => ({ seq: num(p.seq), data: p.data, bytes: num(p.bytes) }))
    .sort((x, y) => x.seq - y.seq) };
}

/* ------------------------------------------------------------- THE PICTURES OF A FOLLOW-UP IMPREST
     "Photos capturing in customer cards shouldn't be there unless the card has been opened from /
      during imprest filling" -- the owner, 19 Dec 2026 (handbook Part 243).
     "So on assigned customers one must followup and submit pictures and comments where the pictures
      of customer and guarantor will be taken by opening system camera" -- the owner, 12 Dec 2026.

   A picture of a customer or of their guarantor is taken on a customer card that was OPENED FROM A
   FOLLOW-UP IMPREST'S OWN LIST, by the person whose imprest it is, while the trip is open (approved,
   not yet retired), and for a customer that list names. Nowhere else: the phone's ordinary customer
   sheet has no camera button any more (public/call.html), and the call door takes no picture.

   ONE DEFINITION OF "MAY TAKE A PICTURE" (fuAsker_ below: the requester's own code, status approved,
   no retirement yet -- the very test imprestRetire applies to "may retire"), asked by the list (so
   that the page draws the buttons only where a press will be accepted) and by the save itself.

   WHERE A PICTURE IS KEPT: followup_photos, the table a visit's picture has had since Part 221
   (append-only: one row a press, never replaced, never deleted by the app), with the imprest it
   was taken under in imprest_id (db/RUN-ME-117). UNTIL THAT FILE IS RUN nothing is stored, the
   save answers pending 'MIGRATION' with a sentence that names the file, the list says the same,
   and everything else about an imprest works exactly as before.

   WHAT LEAVES THE SERVER: a list carries who took a picture BY NAME (user.name, never a sign-in
   code), when, and its size; the picture itself only when one is opened, by its id AND the imprest
   it belongs to. A requester reads their own imprest's pictures; a holder of the approval, report
   or check pane reads any (the rule imprestPhotos and the frozen list already follow). */
const FU_PHOTO_MAX_BYTES = 350 * 1024;   // the camera shrinks to under this on the phone (public/mod/followupphoto.js); this refuses a client that did not
const FU_PHOTO_MIN_BYTES = 1024;         // a real frame is never this small: the floor the receipts already have
const FU_PHOTO_FILE = 'db/RUN-ME-117-imprest-followup-photos.sql';
const FU_PHOTO_NOT_READY = 'Picha za ufuatiliaji bado hazijawashwa: endesha ' + FU_PHOTO_FILE + '. '
  + '/ Follow-up pictures are not switched on yet: run ' + FU_PHOTO_FILE + '.';
/** Decoded size of a JPEG or PNG data URL, or null when it is not one (the receipts' own reading, without webp: the camera makes JPEG). */
function fuPhotoBytes_(s) {
  const m = /^data:image\/(jpeg|jpg|png);base64,((?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?)$/.exec(String(s || ''));
  if (!m || !m[2]) return null;
  const pad = m[2].endsWith('==') ? 2 : m[2].endsWith('=') ? 1 : 0;
  return Math.floor(m[2].length * 3 / 4) - pad;
}
const fuReviewer_ = user => ['impappr', 'imprep', 'impchk'].some(t => (user.tabs || []).includes(t));
/** WHO IS ASKING ABOUT REQUEST `id`, AND IS ITS TRIP OPEN. A person who is neither its requester nor a reviewer is told what a
    missing request is told (so a stranger learns nothing of whose it is). `open` is imprestRetire's own test of a trip that can
    still be retired: approved, and no retirement filed. One read of one row by its key. */
async function fuAsker_(db, user, id) {
  const reviewer = fuReviewer_(user);
  let rows;
  try {
    rows = await fetchAll(() => db.from('imprest_requests').select('id, staff_code, staff_name, status, retire_total').eq('id', id));
  } catch (e) {
    if (!tableMissing(e)) throw e;
    return { notReady: true, reviewer, own: false, open: false, row: null };
  }
  const row = rows.find(x => String(x.id) === id) || null;
  const own = !!row && String(row.staff_code || '') === String(user.code || '');
  if (!reviewer && !own) bad('Ombi halipo. / That request no longer exists.');
  return { notReady: false, reviewer, own, row, open: !!row && String(row.status) === 'approved' && row.retire_total == null };
}
const fuPhotoOut_ = p => ({ id: p.id, ref: String(p.ref == null ? '' : p.ref), party: p.party === 'G' ? 'G' : 'C',
  by: p.taken_by || '', at: p.taken_at || '', bytes: p.photo_bytes == null ? null : num(p.photo_bytes) });

/** THE FROZEN FOLLOW-UP LIST for ONE request -- a requester sees only their own; a holder of impappr, imprep or impchk
    sees any, the exact same shape imprestPhotos already uses for a request's other attachment. Read-only, and
    it is read-only in the fullest sense: nothing it returns was ever meant to change again (handbook Part 222).
    Since Part 243 it also says, for each customer, how many pictures this imprest holds of them and of their
    guarantor (pc, pg: two columns of the pictures' rows, never a picture), whether the asker may take one now
    (canShoot: fuAsker_), and, where db/RUN-ME-117 is not run, that pictures are not switched on (photosReady). */
export async function imprestFollowupRefs(db, user, args) {
  const id = String((args && args.id) || '').trim();
  if (!isUuid(id)) bad('Ombi halijachaguliwa. / No request chosen.');
  const who = await fuAsker_(db, user, id);
  if (who.notReady) return { ok: true, rows: [], notReady: true };
  let rows;
  const shots = fetchAll(() => db.from('followup_photos').select('ref, party').eq('imprest_id', id))
    .then(list => ({ list }), e => ({ error: e }));
  try {
    rows = await fetchAll(() => db.from('imprest_followup_refs').select('ref, full_name, team, leader, taken_at').eq('imprest_id', id));
  } catch (e) {
    if (!tableMissing(e)) throw e;
    await shots;
    return { ok: true, rows: [], notReady: true };
  }
  const got = await shots;
  if (got.error && !tableMissing(got.error)) throw got.error;
  const photosReady = !got.error;
  const count = new Map();
  for (const p of (got.list || [])) {
    const k = String(p.ref == null ? '' : p.ref);
    const c = count.get(k) || { c: 0, g: 0 };
    if (p.party === 'G') c.g++; else c.c++;
    count.set(k, c);
  }
  return { ok: true, canShoot: who.own && who.open && photosReady, photosReady,
    ...(photosReady ? {} : { photosNote: FU_PHOTO_NOT_READY }),
    rows: rows.map(r => {
      const c = count.get(String(r.ref == null ? '' : r.ref)) || { c: 0, g: 0 };
      return { ref: r.ref, name: r.full_name || '', team: r.team || '', leader: r.leader || '', pc: c.c, pg: c.g };
    }).sort((x, y) => (x.team + x.name).localeCompare(y.team + y.name)) };
}

/** ONE PICTURE, TAKEN ON A CARD OPENED FROM THE IMPREST: imprestFollowupPhotoAdd({ id, ref, party, photo, cameraLabel }).
    Refused, with nothing written, unless ALL of these hold: the picture is a JPEG or PNG between the two sizes; the imprest
    is the asker's own and its trip is open (fuAsker_); the customer is on this imprest's own list. The team stored is the
    list's, never one the page sent. A write: named in AUDITED (api/_lib/audit.js), so a view-only code is refused at the door. */
export async function imprestFollowupPhotoAdd(db, user, args, nowMs) {
  const a = args || {};
  const id = String(a.id || '').trim();
  if (!isUuid(id)) bad('Ombi halijachaguliwa. / No request chosen.');
  const ref = S_(a.ref, 80);
  if (!ref) bad('Mteja hajachaguliwa. / No customer chosen.');
  const bytes = fuPhotoBytes_(a.photo);
  if (bytes === null) bad('Picha si halali (JPEG au PNG). / That is not a valid picture (JPEG or PNG).');
  if (bytes > FU_PHOTO_MAX_BYTES) bad('Picha ni kubwa mno (zaidi ya ' + Math.round(FU_PHOTO_MAX_BYTES / 1024) + 'KB). / The picture is too large.');
  if (bytes < FU_PHOTO_MIN_BYTES) bad('Picha ni ndogo mno kuwa picha ya kamera. / The picture is too small to be a camera picture.');
  const party = a.party === 'G' ? 'G' : 'C';
  const who = await fuAsker_(db, user, id);
  if (who.notReady) bad(IMP_NOT_READY);
  if (!who.own) bad('Picha hupigwa na aliyeomba imprest hii tu. / Only the person whose imprest this is takes its pictures.');
  if (!who.open) {
    bad(who.row && who.row.retire_total != null
      ? 'Imprest hii imeshafanyiwa retirement: picha zake zimefungwa. / This imprest is already retired: its pictures are closed.'
      : 'Picha hupigwa baada ya imprest kuidhinishwa. / Pictures are taken once the imprest is approved.');
  }
  let listed;
  try {
    listed = await fetchAll(() => db.from('imprest_followup_refs').select('ref, team').eq('imprest_id', id).eq('ref', ref));
  } catch (e) {
    if (!tableMissing(e)) throw e;
    bad('Orodha ya ufuatiliaji haijatengenezwa bado: endesha db/RUN-ME-107-imprest-scope.sql. / The follow-up list is not set up yet: run that migration.');
  }
  const hit = listed.find(x => String(x.ref) === ref);
  if (!hit) bad('Mteja huyu hayupo kwenye orodha ya imprest hii. / This customer is not on this imprest\'s list.');
  // The id is made here (the column's own default still covers a row written straight through SQL): a picture is
  // opened by its id, and an id that is not a uuid is refused before it can reach a uuid column as text.
  const { error } = await withDocketKey(db, nowMs, docketKeyOf(ref), k => db.from('followup_photos').insert({
    id: randomUUID(),
    ref, team: hit.team || null, party, photo: String(a.photo), photo_bytes: bytes,
    camera_label: a.cameraLabel ? S_(a.cameraLabel, 200) : null,
    taken_by: String(user.name || who.row.staff_name || '').trim(), taken_at: new Date(nowMs).toISOString(),
    imprest_id: id,
    ...(k ? { docket_key: k } : {}),
  }));
  if (error) {
    if (tableMissing(error)) return { ok: true, stored: false, pending: 'MIGRATION', note: FU_PHOTO_NOT_READY };
    throw new Error(error.message);
  }
  return { ok: true, stored: true, party };
}

/** THE PICTURES ONE IMPREST HOLDS OF ONE CUSTOMER (or, with no ref, of all its customers): who, when, how big -- never a picture.
    The requester's own, or any reviewer's. Newest first. */
export async function imprestFollowupPhotos(db, user, args) {
  const id = String((args && args.id) || '').trim();
  if (!isUuid(id)) bad('Ombi halijachaguliwa. / No request chosen.');
  const ref = S_(args && args.ref, 80);
  const who = await fuAsker_(db, user, id);
  if (who.notReady) return { ok: true, items: [], notReady: true };
  let rows;
  try {
    rows = await fetchAll(() => {
      let q = db.from('followup_photos').select('id, ref, party, taken_by, taken_at, photo_bytes').eq('imprest_id', id);
      if (ref) q = q.eq('ref', ref);
      return q;
    });
  } catch (e) {
    if (!tableMissing(e)) throw e;
    return { ok: true, items: [], photosReady: false, photosNote: FU_PHOTO_NOT_READY, canShoot: false };
  }
  return { ok: true, photosReady: true, canShoot: who.own && who.open,
    items: rows.map(fuPhotoOut_).sort((x, y) => String(y.at).localeCompare(String(x.at))) };
}

/** ONE PICTURE ITSELF, on a tap: by its id AND the imprest it was taken under, so that an id learnt anywhere else opens nothing. */
export async function imprestFollowupPhoto(db, user, args) {
  const id = String((args && args.id) || '').trim();
  if (!isUuid(id)) bad('Ombi halijachaguliwa. / No request chosen.');
  const photoId = String((args && args.photoId) || '').trim();
  if (!isUuid(photoId)) bad('Picha haijachaguliwa. / No picture chosen.');
  const who = await fuAsker_(db, user, id);
  if (who.notReady) bad(IMP_NOT_READY);
  let rows;
  try {
    rows = await fetchAll(() => db.from('followup_photos').select('id, ref, party, photo, taken_by, taken_at, photo_bytes').eq('id', photoId).eq('imprest_id', id));
  } catch (e) {
    if (!tableMissing(e)) throw e;
    bad(FU_PHOTO_NOT_READY);
  }
  const row = rows.find(x => String(x.id) === photoId);
  if (!row) bad('Picha haipo. / That picture no longer exists.');
  return { ok: true, ...fuPhotoOut_(row), photo: row.photo || '' };
}

/** THE REPORT: every request in a period, with its retirement beside it -- filtered on TRAVEL
    DATE, same as every other period filter in this system reads by the trip rather than by
    the click. Held by imprep: the GM's own review copy and the accountant's funding desk.

    THE RANGE GOES INTO THE QUERY, not into a filter run after the whole table has crossed the
    wire -- imprest_requests_travel_date_idx (db/RUN-ME-031-imprest.sql) exists for exactly
    this. imprest_retirements is then read AFTER imprest_requests, scoped to the narrowed set's
    own ids: a period never needs a retirement for a request outside it, and this table only
    ever grows. A genuine "whole book" request -- neither `from` nor `to` given -- still reads
    both tables whole, same as it always has; there is nothing to narrow by. */
/** Retirement rows with officer/customer feedback when the database has those columns (db/RUN-ME-112),
    narrowing on its own the same way readRows_ does for imprest_requests -- the one other place that
    table's own degradation cache (ckState) is read from, since both column groups come from one file. */
async function readRets_(db, build) {
  if (!ckNotReady_(db)) {
    try { const rows = await fetchAll(() => build(IMP_RET_COLS_FEEDBACK)); ckState.set(db, { ready: true }); return rows; }
    catch (e) {
      const s = String((e && (e.message || e.code)) || e || '');
      if (!/column\s+\S*\b(officer_feedback|customer_feedback)\b\S*\s+does not exist/i.test(s)
        && !/Could not find the '(officer_feedback|customer_feedback)' column/i.test(s)) throw e;
      ckState.set(db, { ready: false, at: Date.now() });
    }
  }
  return fetchAll(() => build(IMP_RET_COLS));
}

export async function imprestReport(db, user, args) {
  const a = args || {};
  const from = isDay(a.from) ? String(a.from) : null;
  const to = isDay(a.to) ? String(a.to) : null;
  const want = String(a.status || '').trim();

  let rows, rets;
  try {
    if (from || to) {
      rows = await readRows_(db, cols => {
        let q = db.from('imprest_requests').select(cols);
        if (from) q = q.gte('travel_date', from);
        if (to) q = q.lte('travel_date', to);
        return q;
      });
      const ids = rows.map(r => String(r.id));
      rets = ids.length
        ? await readRets_(db, cols => db.from('imprest_retirements').select(cols).in('request_id', ids))
        : [];
    } else {
      [rows, rets] = await Promise.all([
        readRows_(db, cols => db.from('imprest_requests').select(cols)),
        readRets_(db, cols => db.from('imprest_retirements').select(cols)),
      ]);
    }
  } catch (e) {
    if (!tableMissing(e)) throw e;
    return { ok: true, rows: [], notReady: true, totals: {} };
  }
  const retBy = new Map(rets.map(r => [String(r.request_id), r]));
  const inPeriod = rows.map(r => impRow(r, user.code))
    .filter(r => !from || (r.travelDate && r.travelDate >= from))
    .filter(r => !to || (r.travelDate && r.travelDate <= to))
    .map(r => {
      const t = r.retiredAt ? retBy.get(r.id) : null;
      return Object.assign(r, { retirement: t ? {
        at: t.filed_at ? Date.parse(t.filed_at) : null, by: t.filed_by_name || '',
        fare: num(t.fare_actual), accom: num(t.accom_actual),
        other1: num(t.other1_actual), other2: num(t.other2_actual), other3: num(t.other3_actual),
        total: num(t.total_actual), notes: t.notes || '', photos: num(t.photo_count),
        officerFeedback: t.officer_feedback || '', customerFeedback: t.customer_feedback || '' } : null });
    });
  const shown = inPeriod.filter(r => {
    if (want === 'retired') return !!r.retiredAt;
    if (want === 'toRetire') return r.status === 'approved' && !r.retiredAt;
    if (want === 'toFund') return r.status === 'approved' && r.fundedAmount == null;
    return !['pending', 'approved', 'rejected'].includes(want) || r.status === want;
  }).sort((x, y) => (y.at || 0) - (x.at || 0));
  const approvedRows = inPeriod.filter(r => r.status === 'approved');
  return { ok: true, rows: shown,
    totals: {
      count: inPeriod.length,
      pending: inPeriod.filter(r => r.status === 'pending' && r.stage !== 'opm').length,
      waiting: inPeriod.filter(r => r.status === 'pending' && r.stage === 'opm').length,
      rejected: inPeriod.filter(r => r.status === 'rejected').length,
      approved: approvedRows.length,
      approvedAmount: approvedRows.reduce((s, r) => s + (r.approved || 0), 0),
      funded: approvedRows.filter(r => r.fundedAmount != null).length,
      fundedAmount: approvedRows.reduce((s, r) => s + (r.fundedAmount || 0), 0),
      toFund: approvedRows.filter(r => r.fundedAmount == null).length,
      retired: approvedRows.filter(r => r.retiredAt).length,
      toRetire: approvedRows.filter(r => !r.retiredAt).length,
      spent: approvedRows.reduce((s, r) => s + (r.retiredAt ? (r.retireTotal || 0) : 0), 0),
      toRefund: approvedRows.reduce((s, r) => s + (r.retireBalance != null && r.retireBalance > 0 ? r.retireBalance : 0), 0),
      toReimburse: approvedRows.reduce((s, r) => s + (r.retireBalance != null && r.retireBalance < 0 ? -r.retireBalance : 0), 0),
    } };
}

/** THE ACCOUNTANT'S ONLY WRITE. "they will just update funded amount in imprest report tab" --
    one number, on an approved row, as many times as it needs correcting (a part-payment
    followed by the rest is the ordinary case, not an edge case, so this is not a once-only
    lock the way a retirement claim is). Not gated on status beyond "approved" existing: an
    accountant funding ahead of the paperwork catching up is a timing question for them to
    answer, not one this function should refuse to record. */
export async function imprestFund(db, user, args, nowMs) {
  const a = args || {};
  const id = String(a.id || '').trim();
  if (!isUuid(id)) bad('Ombi halijachaguliwa. / No request chosen.');
  const amount = intNN(a.amount);
  if (amount === null) bad('Kiasi kilicholipwa lazima kiwe namba nzima (0 inaruhusiwa). / The funded amount must be a whole number (0 is allowed).');
  let rows;
  try {
    rows = await fetchAll(() => db.from('imprest_requests').select('id, status, staff_code, travel_date').eq('id', id));
  } catch (e) {
    if (!tableMissing(e)) throw e;
    bad(IMP_NOT_READY);
  }
  const row = rows.find(r => String(r.id) === id);
  if (!row) bad('Ombi halipo. / That request no longer exists.');
  if (String(row.status) !== 'approved') bad('Kiasi kilicholipwa kinawekwa kwa maombi yaliyoidhinishwa tu. / The funded amount can only be recorded against an approved request.');
  const at = new Date(nowMs || Date.now()).toISOString();
  const { error } = await db.from('imprest_requests')
    .update({ funded_amount: amount, funded_by: user.name || '', funded_at: at, updated_at: at })
    .eq('id', id);
  if (error) throw new Error(error.message);
  /* THE PHONE: the requester hears that the money left -- the one step they are waiting on. */
  const mine = await pushCode(db, row.staff_code, 'IMPREST_MINE', {
    title: 'Imprest yako imetolewa / Your imprest was funded',
    body: money0(amount) + ' TZS · ' + String(row.travel_date || '').slice(0, 10),
    url: impLink_(id), tag: 'imprest-' + id + '-funded',
  }, { nowMs });
  return { ok: true, id, amount, pushed: mine.sent, pushNote: pushNoteOf(mine) };
}

/* ==================================================================== THE EMAIL ACTION LINKS
   "gm gets email that has the details and two links (single tap approval and disapproval or
   read)" / "so gm can approve through email or system by the current implementation".

   ONE SIGNED TOKEN PER REQUEST, not per action: the GET link opens a small confirmation page
   that shows the request and offers Idhinisha and Kataa as two buttons -- each a deliberate
   second tap that POSTs -- rather than a bare GET that mutates the moment it is fetched. That
   second tap is the whole reason this is safe to call "single tap" at all: an email client's
   own link-preview fetch, a corporate scanner that "clicks" every link to check it for
   malware, or Gmail's image proxy would otherwise be able to approve or reject a real cash
   request by themselves, silently, the instant the message is delivered -- a GET that mutates
   is exactly the shape of bug the old spreadsheet-era system carried (its `?action=
   approveInstantly` link) and is not something to repeat with real money behind it. The
   confirmation page is the fix: reading it costs nothing and decides nothing; only the button
   press does.

   THE TOKEN NAMES THE REQUEST AND NOTHING ELSE, so the same link works for "read" and for
   either decision -- HMAC-SHA256 of the id, keyed on IMPREST_LINK_SECRET (an env var, a
   secret, so never a Settings row -- same rule as DEVICE_SHIFT_SECRET). Unset, imprestRequest
   simply does not print the Decide button and the email still carries a plain deep link into
   the portal ("Fungua kwenye portal"), because email staying useful without every knob turned
   on is the same "courtesy, never the dependency" rule the rest of this file follows. */
export function imprestActionToken(id) {
  const secret = String(process.env.IMPREST_LINK_SECRET || '').trim();
  if (!secret) return null;
  return createHmac('sha256', secret).update('imprest:' + String(id)).digest('hex');
}
export function imprestVerifyToken(id, token) {
  const want = imprestActionToken(id);
  const given = String(token || '');
  if (!want || given.length !== want.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(want));
}
async function appBaseUrl_(db) {
  try {
    const { data } = await db.from('settings').select('value').eq('key', 'APP_BASE_URL').maybeSingle();
    return String((data && data.value) || '').trim().replace(/\/+$/, '');
  } catch (e) { return ''; }
}
/** The two links the new-request email carries, or null when either half (the base URL, or
    the link secret) is not configured -- see the note above. */
async function gmActionLinks_(db, id) {
  const base = await appBaseUrl_(db);
  const token = imprestActionToken(id);
  if (!base || !token) return null;
  return {
    decide: base + '/api/imprest-action?id=' + encodeURIComponent(id) + '&token=' + token,
    portal: base + '/?imp=' + encodeURIComponent(id),
  };
}
/** The confirmation page's own data -- exactly what a GET must never do more than read. Used
    by api/imprest-action.js, which has no `user` and reaches this table directly rather than
    through portalApi (a GM has proven nothing about who they are yet at a GET; the token
    proves only that the link is genuine, which is enough to READ, never enough by itself to
    decide -- deciding still goes through imprestDecide with a scoped synthetic user, see
    api/imprest-action.js). */
export async function imprestActionRow(db, id) {
  let rows;
  try {
    rows = await readRows_(db, cols => db.from('imprest_requests').select(cols).eq('id', id));
  } catch (e) {
    if (tableMissing(e)) return null;
    throw e;
  }
  const row = rows.find(r => String(r.id) === String(id));
  return row ? impRow(row, null) : null;
}
