/* =====================================================================================
   THE WRITE-OFF TAB (handbook Part 175)

     "I need a nav to list all defaulters who have their chronic date column more than last 18 months so that in the normal defaulter customer cards - people can
      choose/tick and add custom comments to - so as to collect report of writing off defaulters from there. Also one can add attachment. Options by checkbox (1-2 goes
      to direct writoff list report, the rest if a customer has 3+ tick checkbock goes to direct list report) 1. DEATH / KIFO 2. PERMENENT DISABILITY / ULEMAVU 3. DEMAND
      NOTICE 4. DEBT COLLECTOR / AMEPELEKEWA BROKER 5. COURT CASE / ANA KESI MAHAKAMANI 6. BANKRUPCY / AMEFILISIKA 7. DISAPPEARANCE / HAJULIKANI ALIPO ... report of such
      customers and analysis is at our WriteOff Navigation panel."                                                              -- the owner, 29 Nov 2026

   WHO IS A CANDIDATE. A customer on the LATEST current defaulters deck (every weekday's file, one row for each customer: the book the Defaulters screens read) whose
   chronic date is OLDER than eighteen calendar months: the date eighteen months before today (East Africa) is the line, and the day itself is not over it. One definition:
   `isOld`, `cutoffKey`. The deck is read for the viewer's own teams at the database and in the page's own batch rule (`latestDeckAnyWeekday`).

   THE CASE. One row for each customer somebody has ticked a reason for, commented on or attached a paper to (`writeoff_cases`, db/RUN-ME-094): the numbers ticked (REASONS),
   a comment, and the customer's name, team, arrears and chronic date as they stood at the last save, so that the report still reads after the customer has left the deck.
   The papers (`writeoff_files`) are a photo or a PDF, at most FILE_MAX for a case and FILE_MAX_BYTES each, kept as text the way the imprest receipts are, and never read with
   the list: a list asks for how many, a paper is read when somebody opens it.

   THE DIRECT LIST. "1-2 goes to direct writoff list report, the rest if a customer has 3+ tick checkbock goes to direct list report": a case is on the direct list when it
   carries reason 1 or reason 2, or three or more reasons in all. ONE definition, `onDirectList`: the server answers it for every row and the page never works it out for a
   row it drew from the server (the card's live hint runs the same rule on the page's copy of RULE, and a test holds the two equal over all 128 sets of ticks).

   WHO MAY DO WHAT. Reading and ticking: whoever holds the tab `writeoff` (an admin from the start, a role when it is ticked on Roles & access), for the teams their code holds,
   at the database; a view-only code reads and never writes (the one door's wall, AUDITED). Nothing here is read or written by /api/upload or /api/call, and this module is loaded
   only when one of its functions is CALLED (api/_lib/portal-core.js imports it lazily: api/upload.js imports portal-core.js).

   WITHOUT THE MIGRATION (db/RUN-ME-094 not run) the list is still drawn from the deck, says which file to run, and ticking is refused with the same words: nothing fails.

   CONFIRMING (part 2, handbook Part 176). What a person ticks is a PROPOSAL; the ADMIN confirms it (`writeoffConfirm`, `writeoffUnconfirm`: Settings holders only, audited, refused to a
   view-only code). A confirmed case is on the direct list, on the latest current deck and owes something, and from that moment its ticks and papers are locked. WHAT CONFIRMING DOES:
   "Already written off customer's arreas shouldn't count to total arreas of a team": what the confirmed customers owe on each day's current deck comes off the team's total, the SAME
   amount off the initial and the current book, in adjustments.js (the database function db/RUN-ME-095 says what they owe; the folds the Iliyonasia register goes through take it off).
   THIS FILE only records the confirmation, says what is being left out (`leftOut`, asked of the same reader the dashboard uses, so the tab and the dashboard cannot differ) and says plainly
   when db/RUN-ME-095 has not been run (the confirmation is saved; nothing leaves a total until it is).
   ===================================================================================== */
import { randomUUID } from 'node:crypto';
import { fetchAll } from './supabase.js';
import { teamMatchList, latestSnapshotDate, latestDeckAnyWeekday } from './snapshots.js';
import { todayKey, addDaysKey, weekMondayKey } from './time.js';
import { writeoffCellsFor_, writeoffWindow_, noteWriteoffChanged, ADJ_WRITEOFF_FILE } from './adjustments.js';
import { noteAnswersChanged } from './answer-cache.js';
import { OLD_MONTHS, addMonthsKey, cutoffKey } from './old-line.js';
import { extraRefsAsk, extraSetWithin, EXTRA_PORTAL_WAIT_MS, EXTRA_FILE } from './extra-marks.js';
import { addOnly } from './add-only.js';
/* THE LINE is defined ONCE, in old-line.js, because the call app's small circled 18 needs the very same line and must not load this module (handbook Part 179): re-exported here, so every reader of this module is as it was. */
export { addMonthsKey, cutoffKey };

/** "more than last 18 months": the chronic date is older than the same day eighteen calendar months ago. */
export const WRITEOFF_MONTHS = OLD_MONTHS;
/** The seven reasons, in the owner's own order and words (Swahili where they gave it; the one they gave no Swahili for is the Legal tab's own word for it). */
export const REASONS = Object.freeze([
  Object.freeze({ n: 1, sw: 'Kifo', en: 'Death' }),
  Object.freeze({ n: 2, sw: 'Ulemavu wa kudumu', en: 'Permanent disability' }),
  Object.freeze({ n: 3, sw: 'Notisi ya madai', en: 'Demand notice' }),
  Object.freeze({ n: 4, sw: 'Amepelekewa broker', en: 'Debt collector' }),
  Object.freeze({ n: 5, sw: 'Ana kesi mahakamani', en: 'Court case' }),
  Object.freeze({ n: 6, sw: 'Amefilisika', en: 'Bankruptcy' }),
  Object.freeze({ n: 7, sw: 'Hajulikani alipo', en: 'Disappeared' }),
]);
/** The direct-list rule: any of these reasons alone, or this many reasons in all. */
export const RULE = Object.freeze({ direct: Object.freeze([1, 2]), ticks: 3 });
/** Papers: how many a case may hold, how big one may be, how small. 600 KB keeps a case under 3 MB and a request well under the host's 4.5 MB body limit. */
export const FILE_MAX = 5;
export const FILE_MAX_BYTES = 600 * 1024;
export const FILE_MIN_BYTES = 16;
export const COMMENT_MAX = 4000;
const MIMES = ['image/jpeg', 'image/png', 'application/pdf'];
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };

export const NOTE = 'Jedwali la kufuta madeni halipo bado: endesha db/RUN-ME-094-write-off.sql kwenye SQL editor. '
  + '/ The write-off table is not there yet: run db/RUN-ME-094-write-off.sql in the SQL editor.';

/** The Extra followup mark (handbook Part 179; a red + in a circle since Part 184 and its addendum 1) is drawn from ONE database function; until db/RUN-ME-096 is run no mark is drawn anywhere, and the audit's tab says so (the staff are told nothing: for them the lists are as they were). */
export const NOTE_MARK = 'Alama ya + (ufuatiliaji wa ziada) haijawashwa bado: endesha ' + EXTRA_FILE + ' kwenye SQL editor. '
  + '/ The + mark (extra followup) is not on yet: run ' + EXTRA_FILE + ' in the SQL editor.';
/** The function is there and did not answer just now: NOT "run the file" (the second reader's finding A6 of #844, again). */
export const NOTE_MARK_LATE = 'Alama ya + haipatikani sasa hivi: hifadhidata haikujibu (angalia tena baada ya dakika). '
  + '/ The + mark is not available just now: the database did not answer (look again in a minute).';

export const NOTE_CELLS = 'Uthibitisho umehifadhiwa, lakini deni halijaondolewa kwenye jumla za timu: endesha db/RUN-ME-095-write-off-left-out-of-totals.sql kwenye SQL editor. '
  + '/ The confirmation is saved, but nothing is left out of the teams\' totals yet: run db/RUN-ME-095-write-off-left-out-of-totals.sql in the SQL editor.';
/** The function is there and did not answer just now (a timeout, a busy database): NOT "run the file" -- the second reader's finding A6 (the owner ran RUN-ME-032 once and was told to run it again). */
export const NOTE_CELLS_LATE = 'Uthibitisho umehifadhiwa, lakini hifadhidata haikujibu sasa hivi: jumla za timu zitaondoa deni hili itakapojibu (angalia tena baada ya dakika). '
  + '/ The confirmation is saved, but the database did not answer just now: the teams\' totals will leave it out once it does (look again in a minute).';
const NOTE_MAX = 1000;

/* WHAT A PERSON WHO IS NOT THE AUDIT IS GIVEN -- "Brother staff must not know of write off or kufuta deni. They just know it's extra followup of those customers. It's just the audit
   committee with access to the nav so as to supervise what's going on .. and that's why we never omit those customers from defaulters lists so that staff deal with them forever bro"
   (the owner, 30 Nov 2026). The staff's functions (`extra*`, below) answer in these words, in this shape (`staffOf_`) and in no other: no word of a write-off, no direct list, no
   confirmation, no figure of what is left out of a total. A confirmed case reads to staff as a checklist that is LOCKED for now, with the instruction to keep following the customer up. */
export const NOTE_STAFF = 'Sehemu hii bado haijawashwa. / This section is not switched on yet.';
export const LOCKED_STAFF = 'Alama zimefungwa kwa sasa; endelea kumfuatilia mteja kama kawaida. / The ticks are locked for now; keep following the customer up as usual.';
export const NOT_LISTED_STAFF = 'Mteja huyu hana orodha ya ufuatiliaji wa ziada. / This customer has no extra followup checklist.';
/** AN UNEXPECTED FAILURE ON THE STAFF'S SIDE: the database's own words can name a table or a constraint of the audit's, and staff are told nothing of that -- only that it did not work just
    now; the original goes to the server's log. A refusal of ours carries a status and is already in the staff's words: it passes as it is. */
export const STAFF_FAIL = 'Imeshindikana kwa sasa; jaribu tena baada ya dakika. / It did not work just now; try again in a minute.';
const forStaff = fn => async (...a) => {
  try { return await fn(...a); } catch (e) {
    if (e && e.status) throw e;
    try { console.error('[extra]', e && e.message); } catch (x) { /* a log that fails is no reason to fail */ }
    throw Object.assign(new Error(STAFF_FAIL), { status: 500 });
  }
};
const noteOf = staff => (staff ? NOTE_STAFF : NOTE);
const lockedOf = staff => (staff ? LOCKED_STAFF : 'Kufuta deni hili kumeshathibitishwa: ondoa uthibitisho kwanza. / This write-off is already confirmed: remove the confirmation first.');

const K = s => String(s == null ? '' : s).trim().toUpperCase();
const bad = m => { const e = new Error(m); e.status = 400; return e; };
const forbid = m => { const e = new Error(m); e.status = 403; return e; };
const dayOf = v => String(v == null ? '' : v).slice(0, 10);
const keyOk = v => /^\d{4}-\d{2}-\d{2}$/.test(v);
const money = v => (v == null || v === '' ? null : Math.round((Number(v) || 0) * 100) / 100);

/* ------------------------------------------------------------------ the rules (pure) */
/** Older than the line (strictly: the day eighteen months ago is exactly eighteen months, not more). A missing or unreadable chronic date is never old. */
export function isOld(chronic, cutoff) {
  const c = dayOf(chronic);
  return keyOk(c) && !!cutoff && c < cutoff;
}
/** Whole months from the chronic date to today (a day short of the month is not counted); null for a non-date. */
export function monthsSince(chronic, today) {
  const a = /^(\d{4})-(\d{2})-(\d{2})/.exec(dayOf(chronic)), b = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(today || ''));
  if (!a || !b) return null;
  return ((+b[1]) - (+a[1])) * 12 + ((+b[2]) - (+a[2])) - (+b[3] < +a[3] ? 1 : 0);
}
/** The numbers ticked: whole numbers 1 to 7, each once, in order. Anything else is a mistake of the caller and is refused, never dropped in silence. */
export function cleanReasons(v) {
  if (v == null || v === '') return [];
  const list = Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[\s,]+/).filter(Boolean) : null;
  if (!list) throw bad('Sababu zimekosewa. / The reasons are not a list.');
  const out = new Set();
  for (const x of list) {
    const n = typeof x === 'number' ? x : (typeof x === 'string' && /^\d+$/.test(x.trim())) ? Number(x) : NaN;      // a number, or its digits: nothing that merely turns into one
    if (!Number.isInteger(n) || n < 1 || n > REASONS.length) throw bad('Sababu ni namba 1 hadi ' + REASONS.length + ' tu. / A reason is a number from 1 to ' + REASONS.length + '.');
    out.add(n);
  }
  return [...out].sort((a, b) => a - b);
}
/** THE DIRECT LIST'S ONE RULE: reason 1 or 2 ticked, or three or more reasons in all. */
export function onDirectList(reasons) {
  const r = cleanReasons(reasons);
  return r.some(n => RULE.direct.includes(n)) || r.length >= RULE.ticks;
}
const COMMENT_FULL = 'Kisanduku cha maoni kimejaa (herufi ' + COMMENT_MAX + '): andika yaliyobaki kwenye maoni ya ufuatiliaji. / The comment box is full (' + COMMENT_MAX + ' characters): write the rest as a follow-up comment.';
const cleanComment = v => {
  const s = String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
  if (s.length > COMMENT_MAX) throw bad('Maoni ni marefu mno (zaidi ya ' + COMMENT_MAX + '). / The comment is too long (over ' + COMMENT_MAX + ' characters).');
  return s;
};
const cleanRef = v => {
  const s = String(v == null ? '' : v).trim();
  if (!s || s.length > 40) throw bad('REF# haijachaguliwa. / No customer chosen.');
  return s;
};
const isUuid = v => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v || ''));
const whoOf = user => String((user && (user.name || user.role)) || 'ADMIN').replace(/\s+/g, ' ').trim().slice(0, 80);

/* ------------------------------------------------------------------ the database */
/** Narrow a read to the teams the person holds, at the database: the portal's own `onTeams`, one line. */
const onTeams = (q, teams) => (teams && teams.length ? q.in('team', teamMatchList(teams)) : q);
/** The table is not there: PostgREST says "could not find the table ... in the schema cache" and Postgres says "relation ... does not exist". The table's NAME in an error is not enough (a constraint
    failure names it too): it used to be read as "run db/RUN-ME-094" and, for staff, as "not switched on". */
const tableMissing = e => /does not exist|schema cache/i.test(String((e && e.message) || e || ''));
const DECK_COLS = ['ref', 'full_name', 'contact', 'guarantor_name', 'guarantor_contact', 'team', 'branch', 'zone', 'status', 'ds', 'dc', 'days_elapsed', 'arrears', 'balance',
  'disb_date', 'expire_date', 'chronic_date', 'last_trans_date', 'weekday'];
const CASE_COLS = 'ref, team, full_name, contact, arrears, balance, chronic_date, reasons, comment, marked_by, marked_at, updated_by, updated_at, confirmed_at, confirmed_by, confirmed_arrears, confirmed_note';
const FILE_COLS = 'id, ref, name, mime, bytes, uploaded_by, uploaded_at';

/** The latest current deck, every weekday, one row for each customer, for the viewer's teams (and, when `ref` is given, that customer alone). */
async function deckRows(db, user, ref) {
  const date = await latestSnapshotDate(db, 'defaulter_snapshots', { snapshot_type: 'current' });
  if (!date) return { date: null, rows: [] };
  const filters = { snapshot_type: 'current' };
  if (ref) filters.ref = ref;
  const out = await latestDeckAnyWeekday(db, 'defaulter_snapshots', filters, { onDate: date, columns: DECK_COLS, teams: user && user.teams });
  return { date, rows: out.rows };
}
/** The cases the person's teams hold, or null when the table is not there (db/RUN-ME-094 not run). */
async function readCases(db, user, ref) {
  try {
    return await fetchAll(() => {
      let q = onTeams(db.from('writeoff_cases').select(CASE_COLS), user && user.teams);
      if (ref) q = q.eq('ref', ref);
      return q;
    });
  } catch (e) { if (tableMissing(e)) return null; throw e; }
}
/** The papers of these cases, their names and sizes but never their contents: [{ id, ref, name, mime, bytes, uploaded_by, uploaded_at }], sixty refs to a read. */
async function readFileMeta(db, refs) {
  const list = [...new Set(refs)].filter(Boolean);
  if (!list.length) return [];
  const chunks = [];
  for (let i = 0; i < list.length; i += 60) chunks.push(list.slice(i, i + 60));
  try {
    const parts = await Promise.all(chunks.map(c => fetchAll(() => db.from('writeoff_files').select(FILE_COLS).in('ref', c).order('uploaded_at', { ascending: true }))));
    return parts.flat();
  } catch (e) { if (tableMissing(e)) return []; throw e; }
}
const metaOf = f => ({ id: f.id, name: f.name, mime: f.mime, bytes: f.bytes, uploaded_by: f.uploaded_by || null, uploaded_at: f.uploaded_at || null });

/** One customer as the list and the card draw them: the deck's figures (fresh, when the customer is still on the file) with the case laid over them. */
function viewOf(deck, c, files, today, cutoff) {
  const d = deck || null;
  const src = d || c || {};
  const chronic = dayOf(src.chronic_date);
  const reasons = c ? cleanReasons(c.reasons || []) : [];
  return {
    ref: String(src.ref == null ? (c && c.ref) : src.ref).trim(),
    team: src.team == null ? (c && c.team) || null : src.team,
    full_name: src.full_name || null,
    contact: src.contact || null,
    guarantor_name: d ? d.guarantor_name || null : null,
    guarantor_contact: d ? d.guarantor_contact || null : null,
    status: d ? d.status || null : null,
    ds: d ? d.ds || null : null,
    dc: d && d.dc != null ? Number(d.dc) : null,
    days_elapsed: d && d.days_elapsed != null ? Number(d.days_elapsed) : null,
    arrears: money(src.arrears), balance: money(src.balance),
    chronic_date: keyOk(chronic) ? chronic : null,
    disb_date: d ? dayOf(d.disb_date) || null : null,
    expire_date: d ? dayOf(d.expire_date) || null : null,
    last_trans_date: d ? dayOf(d.last_trans_date) || null : null,
    zone: d ? d.zone || null : null, branch: d ? d.branch || null : null,
    months: monthsSince(chronic, today),
    candidate: !!d && isOld(chronic, cutoff),
    onFile: !!d,
    marked: !!c,
    reasons, ticks: reasons.length,
    direct: !!c && onDirectList(reasons),
    comment: c ? c.comment || '' : '',
    marked_by: c ? c.marked_by || null : null, marked_at: c ? c.marked_at || null : null,
    updated_by: c ? c.updated_by || null : null, updated_at: c ? c.updated_at || null : null,
    files: files || 0,
    confirmed: !!(c && c.confirmed_at),
    confirmed_at: c ? c.confirmed_at || null : null, confirmed_by: c ? c.confirmed_by || null : null,
    confirmed_arrears: c ? money(c.confirmed_arrears) : null, confirmed_note: c ? c.confirmed_note || null : null,
    /* WHAT A CONFIRMED CUSTOMER HAS PAID SINCE: what they owed when it was confirmed less what the latest deck says they owe now (never below nothing). A customer who is no longer on the file
       is `leftFile`: the deck cannot say whether they paid or were taken off, so no figure is made up for them. */
    paidSince: c && c.confirmed_at && d ? Math.max(0, (money(c.confirmed_arrears) || 0) - (money(d.arrears) || 0)) : null,
    leftFile: !!(c && c.confirmed_at && !d),
  };
}
/** Which deck row of a customer a case belongs to: the one in the case's own team when the customer sits in several, else the first. */
function deckFor(byRef, ref, team) {
  const list = byRef.get(String(ref).trim());
  if (!list || !list.length) return null;
  return list.find(r => K(r.team) === K(team)) || list[0];
}
const common = (user, today, cutoff, on, extra) => ({
  on, note: on ? null : NOTE, today, cutoff, months: WRITEOFF_MONTHS, reasons: REASONS, rule: RULE,
  limits: { files: FILE_MAX, bytes: FILE_MAX_BYTES, comment: COMMENT_MAX }, canEdit: !!user && !user.readOnly, ...extra,
});

/** THE STAFF'S ANSWER, made from the audit's and kept to what a person who is not the audit may be told: the checklist (the reasons, the ticks, the comment, the papers, who marked it and
    when) and whether it is LOCKED. Not the direct-list rule, not the line of eighteen months, not a confirmation, not who confirmed, not what the customer owed when, not what is left out
    of a total: a test reads the whole answer for those words and keys, in every state the case can be in. */
function staffOf_(a) {
  const r = a.row || {};
  return {
    on: a.on, note: a.on ? null : NOTE_STAFF, ref: a.ref, today: a.today, date: a.date,
    candidate: a.candidate, onFile: a.onFile, case: a.case, locked: !!r.confirmed, lockedNote: r.confirmed ? LOCKED_STAFF : null,
    reasons: a.reasons, limits: a.limits, canEdit: !!a.canEdit && !r.confirmed,
    files: a.files,
    row: { ref: r.ref, team: r.team, full_name: r.full_name, chronic_date: r.chronic_date, months: r.months, arrears: r.arrears,
      reasons: r.reasons, comment: r.comment, marked_by: r.marked_by, marked_at: r.marked_at, updated_by: r.updated_by, updated_at: r.updated_at },
  };
}

/* ------------------------------------------------------------------ the list */
/** THE LIST: every candidate (a customer on the latest current deck whose chronic date is more than eighteen months old) and every customer who has a case, for the viewer's
    teams, oldest chronic date first. A customer with a case who has left the deck is on it too, marked `onFile: false` (they paid or left: the report says so). */
export async function writeoffList(db, user, args, nowMs = Date.now()) {
  const today = todayKey(nowMs), cutoff = cutoffKey(today);
  const xask = extraRefsAsk(db, nowMs);                      // the circled 18's set (db/RUN-ME-096): started beside this screen's own reads, asked only to tell the audit whether the mark can be drawn yet
  const [deck, cases] = await Promise.all([deckRows(db, user), readCases(db, user)]);
  const on = Array.isArray(cases);
  const files = on ? await readFileMeta(db, cases.map(c => String(c.ref).trim())) : [];
  const nFiles = new Map();
  for (const f of files) nFiles.set(String(f.ref).trim(), (nFiles.get(String(f.ref).trim()) || 0) + 1);
  const byRef = new Map();
  for (const r of deck.rows) { const k = String(r.ref).trim(); if (!byRef.has(k)) byRef.set(k, []); byRef.get(k).push(r); }
  const caseOf = new Map((cases || []).map(c => [String(c.ref).trim(), c]));
  const out = [];
  for (const r of deck.rows) {                              // one row for each customer and team already: latestDeckAnyWeekday took the newest file of each weekday's deck, then one row each
    const ref = String(r.ref).trim();
    if (!isOld(r.chronic_date, cutoff) && !caseOf.has(ref)) continue;
    out.push(viewOf(r, caseOf.get(ref) || null, nFiles.get(ref) || 0, today, cutoff));
  }
  for (const c of cases || []) {                            // a case whose customer is not on the deck any more
    const ref = String(c.ref).trim();
    if (byRef.has(ref)) continue;
    out.push(viewOf(null, c, nFiles.get(ref) || 0, today, cutoff));
  }
  out.sort((a, b) => (a.chronic_date || '9999') < (b.chronic_date || '9999') ? -1 : (a.chronic_date || '9999') > (b.chronic_date || '9999') ? 1 : (b.arrears || 0) - (a.arrears || 0));
  return common(user, today, cutoff, on, { date: deck.date, rows: out, leftOut: await leftOutOf(db, user, cases, today, nowMs), extraMark: await extraMarkOf(xask, db, nowMs) });
}
/** WHETHER THE CIRCLED 18 CAN BE DRAWN YET, for the audit's tab (the staff's lists carry the mark itself and never this): `on: true` with how many customers wear it, `why: 'missing'` when
    db/RUN-ME-096 is not run (the file's name), `why: 'failed'` when the function is there and did not answer in time (look again, which is NOT "run the file"). The set is the one every list is
    marked from (extra-marks.js): kept, so this costs nothing warm. This tab's own rows carry no 18: every one of them is an Extra followup customer, so the mark would say nothing. */
async function extraMarkOf(xask, db, nowMs) {
  const got = await extraSetWithin(xask, db, nowMs, EXTRA_PORTAL_WAIT_MS);
  if (!got.ok) return { on: false, why: 'failed', file: EXTRA_FILE, note: NOTE_MARK_LATE };
  if (got.missing) return { on: false, why: 'missing', file: EXTRA_FILE, note: NOTE_MARK };
  return { on: true, customers: got.set.size };
}
/** WHAT IS BEING LEFT OUT OF THE TEAMS' TOTALS right now, asked of the one reader the dashboard asks (adjustments.js), for the one window every screen asks (writeoffWindow_), so the tab and the
    dashboard cannot say two things. It is about the NEWEST current deck: the function says which deck that is (`latest`), and the amounts are that deck's cells for the viewer's teams -- nought
    when the confirmed customers are not on it (they have left the file), which the dashboard reads as nothing left out too (the second reader's findings F9 and c-int-5).
    `on: false` says why: 'missing' (db/RUN-ME-095 is not run: the file's name) or 'failed' (the function is there and did not answer: look again, which is NOT "run the file", finding A6).
    Null when nothing is confirmed, unless the caller asks (`always`: a card asks, so that the admin who is about to confirm is told BEFORE that the totals cannot take it yet, finding A5). */
async function leftOutOf(db, user, cases, today, nowMs, always = false) {
  if (!always && !(Array.isArray(cases) && cases.some(c => c.confirmed_at))) return null;
  const w = writeoffWindow_(weekMondayKey(nowMs), nowMs);
  const r = w ? await writeoffCellsFor_(db, user, { from: w.from, to: w.to, nowMs }) : { cells: null, latest: null, state: 'none' };
  if (r.state === 'missing') return { on: false, why: 'missing', file: ADJ_WRITEOFF_FILE, note: NOTE_CELLS };
  if (r.cells == null) return { on: false, why: 'failed', file: ADJ_WRITEOFF_FILE, note: NOTE_CELLS_LATE };
  const date = r.latest || r.cells.reduce((m, c) => (c.date > m ? c.date : m), '');
  const teams = r.cells.filter(c => c.date === date).map(c => ({ team: c.team, arrears: c.amount, customers: c.n })).sort((a, b) => b.arrears - a.arrears);
  return { on: true, state: r.state, date: date || null, arrears: teams.reduce((t, x) => t + x.arrears, 0), customers: teams.reduce((t, x) => t + x.customers, 0), teams };
}

/* ------------------------------------------------------------------ one customer's card */
/** THE CARD'S SECTION for one customer: whether they are a candidate, their case if they have one, and its papers' names. Asked when a defaulter card opens for a person who holds the tab
    (`writeoffCase`: the audit's answer, with the direct list, the confirmation and what is left out) and for EVERYBODY else (`extraCase`: the staff's answer, `staffOf_`). */
export const writeoffCase = (db, user, args, nowMs = Date.now()) => caseCore(db, user, args, nowMs, false);
export const extraCase = forStaff((db, user, args, nowMs = Date.now()) => caseCore(db, user, args, nowMs, true));
async function caseCore(db, user, args, nowMs, staff) {
  const ref = cleanRef(args && args.ref);
  const today = todayKey(nowMs), cutoff = cutoffKey(today);
  const [deck, cases] = await Promise.all([deckRows(db, user, ref), readCases(db, user, ref)]);
  const on = Array.isArray(cases);
  const c = on && cases.length ? cases[0] : null;
  const files = c ? await readFileMeta(db, [ref]) : [];
  const d = deckFor(new Map([[ref, deck.rows]]), ref, c && c.team);
  const view = viewOf(d, c, files.length, today, cutoff);
  if (staff) return staffOf_(common(user, today, cutoff, on, { ref, date: deck.date, row: view, candidate: view.candidate, onFile: view.onFile, case: !!c, files: files.map(metaOf) }));
  return common(user, today, cutoff, on, { ref, date: deck.date, row: view, candidate: view.candidate, onFile: view.onFile, case: !!c, files: files.map(metaOf),
    canConfirm: !!user && !user.readOnly && (user.tabs || []).includes('settings'),
    /* WHETHER THE TOTALS CAN TAKE A CONFIRMATION YET, on the card itself and not only on the tab's list: a confirmation made from a defaulter card opened on any other screen used to
       say "left out of the team's total" with RUN-ME-095 not run (the second reader's finding A5). Asked only of a person who may confirm or who is looking at a confirmed case. */
    leftOut: on && ((c && c.confirmed_at) || (!!user && !user.readOnly && (user.tabs || []).includes('settings'))) ? await leftOutOf(db, user, c ? [c] : [], today, nowMs, true) : null });
}

/* ------------------------------------------------------------------ ticking */
/** TICK AND COMMENT: save the reasons and the comment of one customer's case. The customer must be a candidate (on the latest current deck, chronic date more than eighteen
    months old, in the person's teams) or already have a case; the case keeps the customer's name, team and figures as they stood at this save. Returns the card's answer. */
export const writeoffSave = (db, user, args, nowMs = Date.now()) => saveCore(db, user, args, nowMs, false);
export const extraSave = forStaff((db, user, args, nowMs = Date.now()) => saveCore(db, user, args, nowMs, true));
async function saveCore(db, user, args, nowMs, staff) {
  const a = args || {};
  const ref = cleanRef(a.ref);
  const reasons = cleanReasons(a.reasons);
  const sent = cleanComment(a.comment), add = a.add === undefined ? undefined : cleanComment(a.add);
  const today = todayKey(nowMs), cutoff = cutoffKey(today);
  const [deck, cases] = await Promise.all([deckRows(db, user, ref), readCases(db, user, ref)]);
  if (!Array.isArray(cases)) throw bad(noteOf(staff));
  const c = cases.length ? cases[0] : null;
  const d = deckFor(new Map([[ref, deck.rows]]), ref, c && c.team);
  if (!c && !(d && isOld(d.chronic_date, cutoff))) {
    throw bad(d
      ? (staff ? NOT_LISTED_STAFF : 'Mteja huyu bado hajafikisha miezi ' + WRITEOFF_MONTHS + ' tangu chronic. / This customer is not more than ' + WRITEOFF_MONTHS + ' months past their chronic date yet.')
      : 'Mteja huyu hayuko kwenye faili la sasa la waliokosa kwa timu zako. / This customer is not on the current defaulters file for your teams.');
  }
  if (c && c.confirmed_at) throw bad(lockedOf(staff));
  const who = whoOf(user), now = new Date(nowMs).toISOString();
  /* WHAT IS STORED STAYS (owner, 29 Dec 2026: "Someone can add content not deleting"): new words go after it, under who and when. */
  const comment = addOnly(c && c.comment, { add, sent }, today + ' ' + who + ': ');
  if (comment.length > COMMENT_MAX) throw bad(COMMENT_FULL);
  const row = { ref, reasons, comment: comment || null, updated_by: who, updated_at: now };
  if (d) Object.assign(row, { team: d.team || null, full_name: d.full_name || null, contact: d.contact || null, arrears: money(d.arrears), balance: money(d.balance), chronic_date: keyOk(dayOf(d.chronic_date)) ? dayOf(d.chronic_date) : null });
  if (!c) Object.assign(row, { marked_by: who, marked_at: now });
  const { error } = await db.from('writeoff_cases').upsert([row], { onConflict: 'ref' });
  if (error) { if (tableMissing(error)) throw bad(noteOf(staff)); throw new Error(error.message); }
  return caseCore(db, user, { ref }, nowMs, staff);
}

/* ------------------------------------------------------------------ confirming */
const cleanNote = v => {
  const s = String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
  if (s.length > NOTE_MAX) throw bad('Maelezo ni marefu mno (zaidi ya ' + NOTE_MAX + '). / The note is too long (over ' + NOTE_MAX + ' characters).');
  return s;
};
/** CONFIRM A WRITE-OFF -- the admin's (the portal's door has checked: Settings, not view-only). The customer must have a case on the DIRECT list, be on the latest current deck, be more than eighteen months
    past their chronic date and owe something. The case keeps what the customer owed at this moment (`confirmed_arrears`), who confirmed and when, and an optional note; its name, team and figures are
    brought up to the deck's. From then on what the customer owes on each day's current deck is left out of their team's totals (db/RUN-ME-095 and adjustments.js), and the ticks and papers are locked.
    Returns the card's answer, with `leftOut` saying whether the totals can take it yet. */
export async function writeoffConfirm(db, user, args, nowMs = Date.now()) {
  const a = args || {};
  const ref = cleanRef(a.ref);
  const note = cleanNote(a.note);
  const today = todayKey(nowMs), cutoff = cutoffKey(today);
  const [deck, cases] = await Promise.all([deckRows(db, user, ref), readCases(db, user, ref)]);
  if (!Array.isArray(cases)) throw bad(NOTE);
  const c = cases.length ? cases[0] : null;
  if (!c) throw bad('Mteja huyu hana kesi: weka sababu kwanza. / This customer has no case: tick the reasons first.');
  if (c.confirmed_at) throw bad('Kufuta deni hili kumeshathibitishwa. / This write-off is already confirmed.');
  if (!onDirectList(cleanReasons(c.reasons))) throw bad('Mteja huyu hayuko kwenye orodha ya moja kwa moja (sababu 1 au 2, au sababu 3 au zaidi). / This customer is not on the direct write-off list (reason 1 or 2, or three reasons or more).');
  const d = deckFor(new Map([[ref, deck.rows]]), ref, c.team);
  if (!d) throw bad('Mteja huyu hayuko kwenye faili la sasa la waliokosa kwa timu zako: hakuna deni la kuondoa. / This customer is not on the current defaulters file for your teams: there is nothing to leave out.');
  if (!isOld(d.chronic_date, cutoff)) throw bad('Mteja huyu bado hajafikisha miezi ' + WRITEOFF_MONTHS + ' tangu chronic. / This customer is not more than ' + WRITEOFF_MONTHS + ' months past their chronic date yet.');
  const arrears = money(d.arrears);
  if (!(arrears > 0)) throw bad('Mteja huyu hana deni kwenye faili la sasa: hakuna cha kuondoa. / This customer owes nothing on the current file: there is nothing to leave out.');
  const who = whoOf(user), now = new Date(nowMs).toISOString();
  const row = { confirmed_at: now, confirmed_by: who, confirmed_arrears: arrears, confirmed_note: note || null,
    team: d.team || null, full_name: d.full_name || null, contact: d.contact || null, arrears, balance: money(d.balance), chronic_date: keyOk(dayOf(d.chronic_date)) ? dayOf(d.chronic_date) : null };
  /* ONLY IF IT IS STILL UNCONFIRMED: two admins pressing Confirm together both passed the check above, and the later write replaced who, when and the note of the first, while both were told
     "Confirmed" (the second reader's finding c-int-3). The write names the state it expects, and asks for the row back, so the loser is told. */
  const { data: wrote, error } = await db.from('writeoff_cases').update(row).eq('ref', ref).is('confirmed_at', null).select('ref');
  if (error) { if (tableMissing(error)) throw bad(NOTE); throw new Error(error.message); }
  if (!Array.isArray(wrote) || !wrote.length) throw bad('Mtu mwingine ameshathibitisha kufuta deni hili sasa hivi. / Somebody else has just confirmed this write-off.');
  /* The memory of the cells and every remembered dashboard answer are dropped on THIS server at once, so the admin's own next screen is right; the other servers catch up inside the minute they remember it for. */
  noteWriteoffChanged(db); noteAnswersChanged(db);
  return writeoffCase(db, user, { ref }, nowMs);
}
/** TAKE A CONFIRMATION BACK. The customer's arrears count in their team's totals again from the next read (on every day: the left-out amount was never stored), and the case can be ticked again. */
export async function writeoffUnconfirm(db, user, args, nowMs = Date.now()) {
  const ref = cleanRef(args && args.ref);
  const cases = await readCases(db, user, ref);
  if (!Array.isArray(cases)) throw bad(NOTE);
  const c = cases.length ? cases[0] : null;
  if (!c || !c.confirmed_at) throw bad('Hakuna uthibitisho wa kuondoa kwa mteja huyu. / There is no confirmation to take back for this customer.');
  /* The staff's "last changed by" stamp (updated_by, updated_at) is theirs: neither a confirmation nor taking it back touches it, so that nothing on a checklist says the audit has been at it. */
  const { error } = await db.from('writeoff_cases').update({ confirmed_at: null, confirmed_by: null, confirmed_arrears: null, confirmed_note: null }).eq('ref', ref);
  if (error) { if (tableMissing(error)) throw bad(NOTE); throw new Error(error.message); }
  noteWriteoffChanged(db); noteAnswersChanged(db);
  return writeoffCase(db, user, { ref }, nowMs);
}

/* ------------------------------------------------------------------ papers */
const MAGIC = {
  'image/jpeg': b => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': b => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a,
  'application/pdf': b => b.length > 5 && b.slice(0, 5).toString('latin1') === '%PDF-',
};
/** A paper as the page sends it (a data URL or bare base64) into the bytes it holds, or a refusal. The kind is decided by the bytes, not the name. */
export function decodePaper(mime, data) {
  if (!MIMES.includes(mime)) throw bad('Aina ya faili hairuhusiwi: picha (JPEG, PNG) au PDF tu. / That kind of file is not allowed: a photo (JPEG, PNG) or a PDF only.');
  let b64 = String(data == null ? '' : data).trim();
  const m = /^data:([^;,]+);base64,/.exec(b64);
  if (m) { if (m[1].toLowerCase() !== mime) throw bad('Faili halilingani na aina yake. / The file does not match its kind.'); b64 = b64.slice(m[0].length); }
  if (!b64 || b64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) throw bad('Faili halikusomeka. / The file could not be read.');
  const buf = Buffer.from(b64, 'base64');
  if (buf.length > FILE_MAX_BYTES) throw bad('Faili ni kubwa mno (zaidi ya ' + Math.round(FILE_MAX_BYTES / 1024) + ' KB). Ipunguze kisha jaribu tena. / The file is too big (over ' + Math.round(FILE_MAX_BYTES / 1024) + ' KB): make it smaller and try again.');
  if (buf.length < FILE_MIN_BYTES || !MAGIC[mime](buf)) throw bad('Faili si ' + (mime === 'application/pdf' ? 'PDF' : 'picha') + ' halali. / That file is not a valid ' + (mime === 'application/pdf' ? 'PDF' : 'photo') + '.');
  return { b64: buf.toString('base64'), bytes: buf.length };
}
const cleanName = (v, mime) => {
  const s = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/^.*[\\/]/, '').replace(/[<>"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);
  return s || ('hati.' + EXT[mime]);
};
/** ATTACH A PAPER to a customer's case. The case must exist (the card saves it first), the customer must be in the person's teams, five papers at most. Returns the case's papers. */
export const writeoffFileAdd = (db, user, args, nowMs = Date.now()) => fileAddCore(db, user, args, nowMs, false);
export const extraFileAdd = forStaff((db, user, args, nowMs = Date.now()) => fileAddCore(db, user, args, nowMs, true));
async function fileAddCore(db, user, args, nowMs, staff) {
  const a = args || {};
  const ref = cleanRef(a.ref);
  const mime = String(a.mime || '').toLowerCase().trim();
  const paper = decodePaper(mime, a.data);
  const [cases, have] = await Promise.all([readCases(db, user, ref), readFileMeta(db, [ref])]);
  if (!Array.isArray(cases)) throw bad(noteOf(staff));
  if (!cases.length) throw bad('Hifadhi kadi kwanza, kisha ongeza faili. / Save the card first, then add the file.');
  if (cases[0].confirmed_at) throw bad(lockedOf(staff));
  /* A PAPER THAT CAN BE SENT TWICE IS MADE SO THAT THE SECOND COPY CANNOT EXIST (the phone's page: a handset on mobile data whose answer was lost sends the same paper again). The page may name the
     paper's id (a UUID it made when the photo was chosen); the same id is the same paper, so a second send of it finds it saved and changes nothing. The portal's page names none and gets a fresh id,
     exactly as before. */
  const named = isUuid(a.id) ? String(a.id).toLowerCase() : null;
  if (named && have.some(f => String(f.id).toLowerCase() === named)) return { ref, files: have.map(metaOf) };
  if (have.length >= FILE_MAX) throw bad('Faili ' + FILE_MAX + ' tu kwa kila mteja. / At most ' + FILE_MAX + ' files for a customer.');
  const row = { id: named || randomUUID(), ref, name: cleanName(a.name, mime), mime, bytes: paper.bytes, data: paper.b64, uploaded_by: whoOf(user), uploaded_at: new Date(nowMs).toISOString() };
  const { error } = await db.from('writeoff_files').insert([row]);
  if (error) {
    if (tableMissing(error)) throw bad(noteOf(staff));
    /* The same paper sent twice at once: both passed the check above and the second met the id. It is saved if it is this customer's. */
    if (named && String(error.code) === '23505') {
      const now = await readFileMeta(db, [ref]);
      if (now.some(f => String(f.id).toLowerCase() === named)) return { ref, files: now.map(metaOf) };
    }
    throw new Error(error.message);
  }
  return { ref, files: [...have, row].map(metaOf) };
}
/** The paper's one row, with its contents, once its case is shown to be in the person's teams. */
async function paperOf(db, user, id, withData, staff) {
  if (!isUuid(id)) throw bad('Faili halijachaguliwa. / No file chosen.');
  let f;
  try {
    const r = await db.from('writeoff_files').select(withData ? FILE_COLS + ', data' : FILE_COLS).eq('id', id).maybeSingle();
    if (r.error) throw r.error;
    f = r.data;
  } catch (e) { if (tableMissing(e)) throw bad(noteOf(staff)); throw e; }
  if (!f) throw bad('Faili halipo. / That file is not there.');
  const cases = await readCases(db, user, String(f.ref).trim());
  if (!Array.isArray(cases) || !cases.length) throw forbid('Faili hili si la timu zako. / That file is not of your teams.');
  return { f, c: cases[0] };
}
/** OPEN A PAPER: the file's name, kind and contents (base64). Asked when somebody opens it, never with a list. */
export const writeoffFile = (db, user, args) => fileCore(db, user, args, false);
export const extraFile = forStaff((db, user, args) => fileCore(db, user, args, true));
async function fileCore(db, user, args, staff) {
  const { f } = await paperOf(db, user, String((args && args.id) || '').trim(), true, staff);
  return { id: f.id, ref: f.ref, name: f.name, mime: f.mime, bytes: f.bytes, data: f.data };
}
/** TAKE A PAPER OFF a case. Returns what is left. */
export const writeoffFileRemove = (db, user, args) => fileRemoveCore(db, user, args, false);
export const extraFileRemove = forStaff((db, user, args) => fileRemoveCore(db, user, args, true));
async function fileRemoveCore(db, user, args, staff) {
  const id = String((args && args.id) || '').trim();
  const { f, c } = await paperOf(db, user, id, false, staff);
  if (c.confirmed_at) throw bad(lockedOf(staff));
  const { error } = await db.from('writeoff_files').delete().eq('id', id);
  if (error) throw new Error(error.message);
  const left = await readFileMeta(db, [String(f.ref).trim()]);
  return { ref: String(f.ref).trim(), removed: id, files: left.map(metaOf) };
}
