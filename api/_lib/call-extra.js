/* =====================================================================================
   THE EXTRA FOLLOWUP CHECKLIST ON THE PHONE'S CUSTOMER SHEET (handbook Part 180)

     "Why 18+ has no extra followup"  -- the owner, 30 Nov 2026, with the phone's sheet of a customer who wears the circled 18: arrears, status, D.S, the guarantor, the call
                                         buttons, the history and the follow-up form, and no checklist.

   The portal's defaulter card has had the checklist for everybody since Part 177 (seven boxes, a comment, up to five papers); the phone's sheet was left without it on purpose, because it
   is one more request on /api/call and the call app never slows down (CLAUDE.md section 1). The question is read as the owner's word on that. THIS FILE is the whole of the server's side of it,
   and it is deliberately thin:

     - NO RULE IS WRITTEN HERE. The five functions are the portal's staff functions (`extraCase`, `extraSave`, `extraFileAdd`, `extraFile`, `extraFileRemove`, api/_lib/writeoff.js), run for
       the officer the handset is registered to. What a tick means, who is old, when a checklist is locked, what a paper may be, the five-paper limit and every word staff are told are THEIRS:
       a rule that existed twice would be two answers that can disagree. The answers are the staff's answers, in the staff's words and shape (`staffOf_`): nothing of the audit in them.
     - THE OFFICER IS THE PERSON THE HANDSET IS REGISTERED TO, scoped as the phone's own search is scoped (`scopedUser` + `scopeFor`, in call-core.js): a team-code officer sees their own
       team and the teams they hold on the sheet, a leader the teams on their code NOW. The scope is applied at the DATABASE by the portal's functions (every read is narrowed by team), and
       a scope that names no team at all reads NOTHING here (the portal's narrowing treats an empty list as "no narrowing", and a phone's empty list must never mean every team).
     - ONLY THE THREE WRITES ARE ON THE AUDIT RECORD, as at the portal (`AUDITED`), under the officer's name and the marker HOPE CALLS in place of an access code (a handset has none): who saved
       a checklist, who added or took off a paper, and for which customer. Never the comment, never a paper. The write is fire-and-forget (api/_lib/audit.js: it can never fail a save).

   WHAT IT COSTS THE CALL APP (CLAUDE.md section 1), counted. NOTHING on /api/upload. On /api/call: NO read on a list, a sync, the boot, the bell, a customer's history or the search: the page asks
   for the checklist only when an officer TAPS "open" on the checklist card of a sheet whose row wears the 18, and each tap is one request of its own, like pinning a location. That request spends:
   the device lookup every call makes, the team scope (the registry read is kept a minute for each process), and the staff function's own reads (the newest deck's date, the customer's deck row, the case,
   the paper names: four small reads by key). A save adds the write and one more look at the case; a paper is one insert. This module is loaded by a dynamic import made only when one of the five
   is CALLED, so a process that never meets one never loads it, and the import graph of /api/upload and /api/call does not reach it (test/call-extra.test.mjs holds that).
   ===================================================================================== */
import { extraCase, extraSave, extraFileAdd, extraFile, extraFileRemove, NOT_LISTED_STAFF } from './writeoff.js';
import { audited } from './audit.js';

/** The staff's five, by the name the portal gives them. A phone function name maps to one of these and to nothing else. */
const RUN = Object.freeze({ extraCase, extraSave, extraFileAdd, extraFile, extraFileRemove });
export const EXTRA_PHONE_FNS = Object.freeze(Object.keys(RUN));
/** What stands in for an access code on the audit record: a handset has none, and an access code is never invented for it. */
export const EXTRA_PHONE_ACTOR = 'HOPE CALLS';

/** Run one of the staff's five for the officer a handset is registered to. `who` is { name, role, teams } as call-core.js resolved it (teams null = every team, an array = those teams only). */
export async function runExtraPhone(db, who, fn, args, nowMs = Date.now()) {
  const run = Object.prototype.hasOwnProperty.call(RUN, fn) ? RUN[fn] : null;
  if (!run) { const e = new Error('Unknown checklist function.'); e.status = 400; throw e; }
  /* A scope with no team in it is no scope at all to the portal's narrowing (`teams && teams.length`): it would read every team's customers. Here it reads nothing. */
  if (Array.isArray(who.teams) && !who.teams.length) { const e = new Error(NOT_LISTED_STAFF); e.status = 400; throw e; }
  /* The officer, as the staff's functions know a person: a name for "marked by", the teams for the database's narrowing, never a tab and never a code, and never a view-only wall. */
  const user = { name: who.name, role: who.role, teams: who.teams, tabs: [], readOnly: false };
  const a = args && typeof args === 'object' ? args : {};
  return audited(db, { code: EXTRA_PHONE_ACTOR, name: who.name, role: who.role }, fn, a, () => run(db, user, a, nowMs));
}
