import { fetchAll, runQuery } from './supabase.js';

/* =======================================================================================
   WHO DID WHAT.

     "Add an audit log nav and start with access for admin only, I may tyick it to be seen on
      others via settings as usual so that we know who did what"

   Every change to this system goes through ONE door -- portalApi dispatches every function the
   portal can call -- so this is written in exactly one place. A log that has to be remembered
   at each of a hundred call sites is a log with holes in it, and a log with holes is worse than
   none: it invites the conclusion that what is missing did not happen.

   THREE RULES, and each of them is about what NOT to record.

   1. ONLY THE CALLS THAT CHANGE SOMETHING. Two hundred officers opening a dashboard every few
      minutes would bury the twelve writes a day that matter. This table exists to be read by a
      person.

   2. NEVER THE PAYLOAD. An audit log is read by whoever is allowed to see the log, so one that
      carried its arguments in full would be a second, unguarded copy of the customer book --
      amounts, phone numbers, the text of comments -- readable by anyone the switch is ever
      ticked for. Only the few identifying fields survive. "JUMA G saved a follow-up on customer
      4471" is what a supervisor needs; the comment itself is in followup_comments, where team
      scoping applies.

   3. IT CAN NEVER BREAK A SAVE. The write is fire-and-forget and every failure is swallowed --
      including the table not existing at all, which is every deployment's state until somebody
      runs the migration. An audit log that could fail a save would turn every write in the
      system into two things that must both succeed, which is a worse system than one with no
      audit log.

   FAILED ATTEMPTS ARE WORTH MORE THAN SUCCESSFUL ONES. Somebody trying to delete a team they
   may not touch is precisely what this exists to show, so a throw is logged and then re-thrown.
   ======================================================================================= */

/** Functions that CHANGE something. Everything else is a read and is not logged.
    Kept as an explicit list rather than a name-pattern: a rule like "starts with save" quietly
    stops covering the next function somebody names differently, and the failure is invisible. */
export const AUDITED = new Set([
  // teams & staff
  'saveTeam', 'deleteTeam', 'leaderPhoneSet', 'leaderStaffIdSet', 'saveStaffTeams', 'saveRole', 'deleteRole',
  'saveAccessCode', 'deleteAccessCode', 'unlinkStaffId', 'changeMyCode', 'phoneLost', 'phoneLostRow', 'leadersSync', 'leadersSyncUndo',
  'saveCallAgent', 'removeCallUser', 'saveOfficerAccount', 'deleteOfficerAccount',
  // settings & the system switch
  'settingSet', 'settingDelete', 'systemOpenSet', 'linkRolesSet', 'commissionSave', 'announceSave',
  'fuStatusesSave', 'leaveSetAnnualDays',
  // ... and Claudian-PMO's switch and limits: whether a helper that costs money is on, and for how many questions.
  'claudianSet',
  // ... and its TEMPORARY test button (owner, 26 Nov 2026): it spends tokens, so it is a write: refused to a view-only code and on the record.
  'claudianTest',
  // ... and the clearing of the helper's chat history (admin only): the one thing here that deletes what people asked.
  'claudianChatsClear',
  // the customer registers
  'addComment', 'addComplaint', 'saveComplaint', 'resolveComplaint', 'deleteComplaint',
  'addRestructure', 'decideRestructure', 'addDemandNotice',
  // the Write-off tab (handbook Part 175): the reasons ticked on a customer, the papers attached to the case. A write against what may be written off, so on the record.
  'writeoffSave', 'writeoffFileAdd', 'writeoffFileRemove', 'writeoffConfirm', 'writeoffUnconfirm',
  // ... and the staff's side of the same checklist (handbook Part 177): the same writes under the words staff are given, on the record the same way.
  'extraSave', 'extraFileAdd', 'extraFileRemove',
  // PMO deductions: a case names staff and money; HR's deduction is a write against a salary.
  'addDeduction', 'hrDeduction',
  // ... and the earners' amount per case (admin only): what the reporters are paid.
  'dedRateSet', 'dedRateDelete',
  // Salary advance: a staff record is somebody's identity and bank account; a request and a
  // decision are money against a salary.
  'advStaffSave', 'advStaffStatus', 'advDriverSet', 'advRequest', 'advDecide',
  // ... and a driver's report from the phone (handbook Part 279): the car's kilometres, fuel, wash or fault, sent by the officer under the marker HOPE CALLS.
  'fleetReportSave',
  // ... and the admin's two changes to the car records (handbook Part 285): a fault's status and garage cost, and a team's fuel card (topped up, set, or renumbered). The record says
  // which car or team and what was done (key, what, team); never the cost, the amount or the card number.
  'fleetFaultSet', 'fleetCardSave', 'fleetAccidentSet',
  // ... and the amounts a staff member may ask for (handbook Part 204): a setting that decides what a request may be for. Since Part 206 the amounts
  // are set for each role: the save names the role (KEEP holds `role`), and taking a role's own list off is a write of its own.
  'advAmountsSave', 'advAmountsRoleClear',
  /* EIGHT WRITES THAT WERE NEVER ON THIS LIST, so a view-only code could do every one of them (found 9 Dec 2026, handbook Part 206, addendum 1: the wall at the one door
     refuses a view-only code the functions named HERE and no others, and a view-only code passes every tab gate). Finalizing and reopening the advance month; recording,
     amending and deleting an Iliyonasia entry (it moves collection, recovery and commission); filing and deciding a leave request (the advance's own two are above);
     and resetting the roles' tabs (that one was removed on 23 Dec 2026, handbook Part 307). test/view-only-wall.test.mjs sweeps every registered function for a database write that is not named here, so the next one is a red test. */
  'advFinalize', 'advReopen',
  'adjustmentRecord', 'adjustmentAmend', 'adjustmentDelete',
  'leaveRequest', 'leaveDecide',
  // destructive maintenance
  'purgeSnapshots', 'purgeSuperseded', 'followupClean',
  /* THE COMPANY PHONE REGISTER. Locking a handset is an act against a named employee, and
     the register's own device_events trail records the state change. This records the OTHER
     half -- that a person holding a code did it, from the one door every write passes -- so
     "who ordered this lock" is answerable from the audit log as well as from the register,
     and remains answerable if the device row is later deleted. */
  'deviceEnrol', 'deviceSetState', 'deviceIssue', 'deviceDelete', 'deviceShift',
  /* IMPREST. imprestDecide moves real money and imprestFund records what actually left the
     account, so both belong beside the salary advance and adjustment writes above; a request
     and a retirement are the ask and the receipt, not the decision, but are still worth the
     same line every other write here gets. */
  'imprestRequest', 'imprestDecide', 'imprestRetire', 'imprestFund',
  // A picture taken under a follow-up imprest (handbook Part 243): the record keeps who and when, never the picture.
  'imprestFollowupPhotoAdd',
  'imprestRoleSave', 'imprestRoleDelete',
  // The OPM step: who a role's requests pass through, the OPM's confirmation (and any change of amount), and the GM's release.
  'imprestRoutesSave', 'imprestConfirm', 'imprestRelease',
  // The Imprest check tab's one write: marking a retirement checked, or flagging it (item 7 of the 12 Dec standing order).
  'imprestCheck',
  /* THE DAILY CHECKLIST. A tick is a leader's claim about their own day, stamped by the server;
     a photo is the proof; the plan is what every leader of a role is measured against. All
     three are writes under a code, so all three get the line. */
  'checklistPlanSave', 'checklistTick', 'checklistPhoto',
  /* PHONE NOTIFICATIONS. Turning a handset on or off is a write under a code, so it is logged
     like one -- and, being here, is refused to a view-only code like every other write. */
  'pushSubscribe', 'pushUnsubscribe',
  /* Who hears the imprest broadcast alerts -- a privacy setting, so its every change is logged
     under the code that made it. */
  'pushPolicySave',
  /* Weekly Accommodation (handbook Part 218): marking a week's payout paid or taking that back is money against a named leader, and the role benchmark that
     decides who is enrolled at all (and the weekly amount) is a setting exactly like the advance amounts above -- both audited the same way. */
  'accommodationMarkPaid', 'accommodationBenchSave', 'accommodationBenchClear',
  'pointsMarkPaid', 'pointsKeepCalls', 'pointsConfigSave', 'pointsConfigClear',
  /* The Monday lock done again by the admin (handbook Part 352): it replaces the figures Finance pays last week from. */
  'bonusLockAgain',
  /* Leadership onboarding / Hope Admin (handbook Part 219): the appointment letter and the training confirmation are the two facts that decide whether
     Accommodation blocks a leader -- both are writes against a named person and both are audited. */
  'hopeAdminUploadLetter', 'hopeAdminConfirmTraining',
  /* Staff changes (handbook Part 263): asking to move a staff or switch them off, taking that back, and the approver's yes or no -- a yes is the one write that
     changes the HR registry on somebody else's say. The record shows who and when and which kind (what), the destination team (team) and the request (key);
     never the reason, which is free text (KEEP keeps no free text). */
  'staffChangeAsk', 'staffChangeWithdraw', 'hopeAdminChangeDecide',
  /* Recommendations (handbook Part 265): logging what is weak in a named person, a team or a zone, and taking an entry back. The record shows who and when and
     which subject (key: the staff's registry id, or the team or zone) or which entry; never the boxes ticked or the comment, which KEEP does not hold. */
  'recommAdd', 'recommWithdraw',
  /* The Visit check (handbook Part 275): verifying or rejecting a leader's visit photos, or undoing it. A verified visit earns points, so it is on the record: who and when,
     the REF, the trip (key) and the verdict (what); never the note, which KEEP does not hold. */
  'visitCheckDecide',
  /* Promotion recommendations (handbook Part 267): putting a named person forward, closing a case, and an asked person giving a rating on one. The record shows who and when and which
     case or person (key); the outcome of a closing (what: one of four fixed words); never a note, a comment or the rating, which KEEP does not hold. */
  'promoAdminOpen', 'promoAdminClose', 'promoRate',
  /* The Bundle Report (handbook Part 268): asking for minutes or MB, and the accountants' three decisions. The record shows who and when and which request (key); the words of a refusal are the
     requester's to read and KEEP does not hold them, nor the apps a request carried. */
  'bundleRequest', 'bundleServe', 'bundleReject', 'bundleReopen',
  /* FO Feedbacks / Training and Feedback (handbook Part 227): marking one officer's feedback read is a status change against a named person's
     message, and a training note reaches every field officer the moment it is posted -- both audited the same way, never the message or the
     note's own text (KEEP keeps neither, the same reasoning as every other write logged above). */
  'foFeedbackMarkRead', 'foTrainingSave',
  /* The Training tab of the system (handbook Part 254): an officer sending feedback from there is one more write against a named person's own message, audited
     the same way and kept out of KEEP the same way (the record shows who and when, never the message). */
  'foFeedbackSend',
  /* An officer filling in their own missing HR details, at open (handbook Part 224): staff_registry is somebody's identity and bank account, the same
     reasoning advStaffSave/advStaffStatus are logged under above -- it makes no difference that the person filling it in is the subject of the row.
     None of the 13 self-fillable columns (a phone, an account, a NIDA...) is in KEEP, so the record shows who did it, when, and whether it succeeded --
     never the fields or the values typed. */
  'staffFillMissing',
]);

/** The ONLY argument fields that ever reach the table. Anything not named here is dropped --
    which is the point, and is why this is a list of what is kept rather than a list of what is
    stripped. A new argument nobody thought about is excluded by default. */
// amounts: the salary-advance list, numbers only (see subjectOf); overwriteUnreadable: a role's amounts saved over a row that could not be read (handbook Part 206, addendum 1)
// weekOf, what, paid: the points' writes (handbook Part 258): which week, which setting card and whether a person was marked paid or taken back (also the accommodation list's own paid flag)
const KEEP = ['ref', 'team', 'key', 'code', 'role', 'name', 'stage', 'date', 'weekday', 'amounts', 'overwriteUnreadable', 'periodStart', 'weekOf', 'what', 'paid'];

/** One short line describing WHICH thing was acted on, or null. Never an amount, never a phone
    number, never free text. Capped hard, because a caller can put anything in a field. */
export function subjectOf(args) {
  if (!args || typeof args !== 'object') return null;
  const bits = [];
  for (const k of KEEP) {
    const v = args[k];
    // The salary-advance amounts (handbook Part 204) are the one list kept: whole numbers only, so the record shows what the list became.
    if (k === 'amounts' && Array.isArray(v)) {
      // Whole amounts only, comma thousands taken off, sorted: the record shows the list as it reads, whatever the screen sent.
      // A value that is not digits (a bare comma, a word) is left out of the record, and so is the whole list if any is.
      const nums = v.map(x => (typeof x === 'number' ? x : (/^\d[\d,]{0,11}$/.test(String(x)) ? Number(String(x).replace(/,/g, '')) : NaN)));
      if (nums.length && nums.every(Number.isFinite)) bits.push('amounts=' + nums.sort((a, b) => a - b).join(','));
      continue;
    }
    if (v == null || v === '' || typeof v === 'object') continue;
    bits.push(k + '=' + String(v).slice(0, 60));
  }
  return bits.length ? bits.join(' ').slice(0, 240) : null;
}

const short = v => (v == null ? null : String(v).replace(/\s+/g, ' ').trim().slice(0, 240) || null);

/* A CODE IS A PASSWORD, IN THE LOG TOO (handbook Part 207; found 9 Dec 2026).

   The log names an actor by the code they signed in with (`actor_code`), names an access code that was saved or deleted in its subject (`code=...`: KEEP holds
   `code`), and two refusals quote the code that was typed ("The code "X" is already in use"). An admin sees every code on the Access codes list, so the log tells an
   admin nothing new. Everybody else who may read the log must never be handed them: a view-only code, and a role the Audit tab is ticked for. The Access codes list
   masks them for exactly those readers ("A code IS a password ... checking the system and collecting its keys are different jobs"), and this was the way around it:
   one look at the log gave a view-only code the admin's own code.

   What such a reader is given: who (name and role), what, when, and whether it was refused. Never a code. The subject keeps its other fields (`role=`, `name=`), so
   "a code was saved for A NEW MANAGER, role GMO" is still readable; the value after `code=` is masked up to the next field KEEP names, or the end. */
const CODE_HIDDEN = '\u2022\u2022\u2022\u2022';
const CODE_FIELD = 'code' + '=';
const SUBJECT_CODE = new RegExp('(^|\\s)' + CODE_FIELD + '.*?(?=\\s(?:' + KEEP.join('|') + ')=|$)');
const ERROR_CODE = /((?:code|msimbo)\s+)"[^"]*"/gi;
export function auditWithoutCodes(row) {
  if (!row || typeof row !== 'object') return row;
  const r = { ...row };
  if (r.actor_code) r.actor_code = CODE_HIDDEN;
  if (r.subject) r.subject = String(r.subject).replace(SUBJECT_CODE, (whole, before) => before + CODE_FIELD + CODE_HIDDEN);
  if (r.error) r.error = String(r.error).replace(ERROR_CODE, '$1"' + CODE_HIDDEN + '"');
  return r;
}

/** Fire and forget. Returns nothing and throws nothing, ever. */
export function auditWrite(db, row) {
  try {
    const p = db.from('audit_log').insert([row]);
    // Some callers hand back a thenable, some a promise; either way nothing waits on it and
    // nothing may escape from it.
    if (p && typeof p.then === 'function') p.then(() => {}, () => {});
  } catch (e) { /* no table, no permission, no network -- the save it accompanied still stands */ }
}

/** Wraps one dispatched call. The handler's own result and its own errors pass straight
    through; this only watches. */
export async function audited(db, user, fn, args, run) {
  if (!AUDITED.has(fn)) return run();
  const started = Date.now();
  /* A CODE THAT SEVERAL PEOPLE SHARE is signed in with each person's own staff ID (own-id.js, handbook Part 334), and the record then names THAT PERSON: the name HR
     holds for the ID (the ID itself where HR's list could not be read just then), and the code's own name after it. So does a team's code once everybody is asked
     for a staff ID (Part 357: `staffId`): the team's code names nobody. Every other sign-in is written exactly as before. */
  const typed = user && (user.ownId || (user.teamCode && user.staffId));
  const who = typed ? ((user.person && user.person.name) || typed) + ' (' + (user.name || '') + ')' : (user && user.name);
  const base = {
    actor_code: short(user && user.code),
    actor_name: short(who),
    actor_role: short(user && user.role),
    action: fn,
    ref: short(args && args.ref),
    team: short(args && args.team),
    subject: subjectOf(args),
  };
  try {
    const out = await run();
    auditWrite(db, { ...base, ok: true, error: null, ms: Date.now() - started });
    return out;
  } catch (e) {
    auditWrite(db, { ...base, ok: false, error: short(e && e.message) || 'failed', ms: Date.now() - started });
    throw e;
  }
}

/** The tab. Newest first, one page at a time -- a log is read from the top and the whole of it
    is never the question.

    `codes` says whether THIS reader may be handed access codes (see auditWithoutCodes). It is false unless the caller says otherwise, so a new caller that forgets
    it hands out none. A reader who may not see codes cannot ask for one person's lines by their code either (`actor`): that would be a way to try codes out. */
export async function auditList(db, { limit = 200, actor = null, action = null, from = null, to = null } = {}, { codes = false } = {}) {
  const n = Math.max(1, Math.min(1000, parseInt(limit, 10) || 200));
  let rows = [];
  let available = true;
  try {
    rows = await fetchAll(() => {
      let q = db.from('audit_log')
        .select('at, actor_code, actor_name, actor_role, action, ref, team, subject, ok, error, ms')
        .order('at', { ascending: false }).limit(n);
      if (actor && codes) q = q.eq('actor_code', actor);
      if (action) q = q.eq('action', action);
      if (from) q = q.gte('at', from);
      if (to) q = q.lte('at', to + 'T23:59:59.999Z');
      return q;
    });
  } catch (e) {
    available = false;                 // the migration has not been run yet
  }
  rows = rows.slice(0, n);
  if (!codes) rows = rows.map(auditWithoutCodes);
  return {
    rows,
    count: rows.length,
    available,
    codesHidden: !codes,
    /* Told plainly rather than shown as an empty table, which reads as "nobody has done
       anything" -- the one conclusion an audit log must never invite by accident. */
    note: available ? null
      : 'Kumbukumbu bado haijaanzishwa — endesha db/migrations/2026-08-09c-audit-log.sql. '
        + '/ The audit table does not exist yet — run db/migrations/2026-08-09c-audit-log.sql.',
    actors: [...new Set(rows.map(r => r.actor_name).filter(Boolean))].sort(),
    actions: [...new Set(rows.map(r => r.action).filter(Boolean))].sort(),
  };
}
