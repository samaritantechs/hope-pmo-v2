/* =====================================================================================
   THE PHONE PROMPTS AN OFFICER TO FILL IN THEIR OWN MISSING HR DETAILS, AT OPEN (handbook Part 224)

     "As we prompt users to allow permissions at open. For those with incomplete hr staff data
      always prompt them a form filling dialog for only the missing data column values and
      submittion without any compulsory field."  -- the owner, 14 Dec 2026, item 1 of that day's
      message (the same one as the privacy order, Part 223, and the four new staff additions).

   WHO THIS IS FOR: a field officer, found by the staff ID their registration carries (handbook
   Part 215's own staff-ID sign-in -- a leader signs in by access code and has no staff_id on
   call_users, so this never reaches them; a lost phone is told nothing at all, like every other
   prompt it meets, lostStop_ in call-core.js).

   NOT A SECOND DEFINITION OF "WHICH COLUMNS A PERSON MAY FILL, AND HOW". The same columns, read
   the same way, that importStaffRegistry (importers.js) already reads off the HR workbook --
   phoneCell, accountCell, digitsCell, textOrNull, nidaBirth -- so this screen's idea of "a
   phone" or "an account" can never drift from the file an HR upload reads (CLAUDE.md section 2,
   "one definition of a rule, in one place").

   THE ONE RULE THAT MATTERS: THIS FILLS BLANKS, IT NEVER CORRECTS A FILLED ONE. The same caution
   every staff script in this codebase already keeps ("a PLACE fills only what is EMPTY, never
   overwrites"; CHAT.md section 7's own lesson) applies here with even less oversight than a
   GMO's own script gets -- nobody reads this submission before it lands. The row is read FRESH
   at the moment of the write, never the boot-time snapshot the dialog was built from (which
   could be minutes or hours stale by the time somebody actually submits), and a column already
   holding a real value is left exactly as it is, however different the typed one is.
   ===================================================================================== */
import { textOrNull, digitsCell, accountCell, phoneCell, nameOrNull, nidaBirth } from './parse.js';
import { audited } from './audit.js';

/** The thirteen columns an officer may fill for themselves: every self-describing column of
    staff_registry except name, role, zone and status -- those are the company's to set, never
    typed by the person they are about (the same caution as "a bare list of names never renames
    anybody": a role or a zone is not something a person types themselves into). */
export const STAFF_FILL_COLS = Object.freeze([
  'phone', 'phone2', 'residence', 'bank', 'account', 'nida', 'birth_date',
  'guarantor1', 'guarantor1_phone', 'guarantor2', 'guarantor2_phone', 'tin', 'nssf',
]);

/** What stands in for an access code on the audit record: a handset has none, and one is never
    invented for it (call-extra.js's own EXTRA_PHONE_ACTOR, the established pattern). */
export const STAFF_FILL_ACTOR = 'HOPE CALLS';

/** Is this column blank on the row AS STORED? birth_date is the one exception: a blank
    birth_date is not really missing if the row's own NIDA can already answer it (nidaBirth) --
    nobody is asked to type a date the system can already work out from a number already on
    file. Every other column reads nameOrNull, the one definition the rest of the codebase
    already uses for "nobody/nothing is here" (a dash, N/A, NONE, HAKUNA, a bare 0). */
function blank_(col, row) {
  if (col === 'birth_date') return !(row.birth_date != null && row.birth_date !== '') && !(row.nida && nidaBirth(row.nida));
  return nameOrNull(row[col]) == null;
}

/** Which of the 13 columns this row has nothing in -- what the dialog is built from. Never
    more than the 13, and birth_date drops out the moment a NIDA is on file. */
export function missingStaffFields(row) {
  if (!row) return [];
  return STAFF_FILL_COLS.filter(c => blank_(c, row));
}

/** A NIDA is taken only whole: 20 digits, and the first eight a real date (the SAME rule
    TEMPLATE-staff-update-by-id.sql already runs in SQL for HR's own script, mirrored here so
    neither reading can accept a NIDA the other would refuse). Anything else is simply not
    saved -- a bad NIDA never blocks the other twelve fields a person typed alongside it. */
function nidaOrNull_(v) {
  const d = digitsCell(v);
  return (d && d.length === 20 && nidaBirth(d)) ? d : null;
}
/** A typed birth date, accepted only as a real calendar day -- "2026-02-30" is refused rather
    than stored and read back wrong. No day-first/month-first guessing: this is one person
    typing one date into one box, not a spreadsheet column with a format of its own. */
function birthDateFromTyped_(v) {
  const s = textOrNull(v);
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return (dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d) ? s : null;
}
/** The one normalizer for each column, read off importStaffRegistry's own mapping
    (importers.js) so a self-typed phone or account is stored exactly as an HR upload would
    store the same text -- one definition of "what a phone cell is", never two. birth_date is
    handled on its own below, since it can come from a NIDA nobody typed into that column. */
const NORMALIZE = Object.freeze({
  phone: phoneCell, phone2: phoneCell, residence: textOrNull, bank: textOrNull, account: accountCell,
  nida: nidaOrNull_, guarantor1: textOrNull, guarantor1_phone: phoneCell,
  guarantor2: textOrNull, guarantor2_phone: phoneCell, tin: digitsCell, nssf: digitsCell,
});

/** Builds the UPDATE patch from the row AS IT STANDS NOW and what was typed: only a column
    that (a) is one of the 13, (b) was actually typed ("submission without any compulsory
    field" means an untyped field is simply ABSENT from args, never sent as ''), (c) normalizes
    to something real, and (d) the row still has nothing in it. Nothing here ever overwrites a
    filled column, whatever a stale dialog thought was missing. */
export function staffFillPatch(row, args) {
  row = row || {}; args = (args && typeof args === 'object') ? args : {};
  const patch = {}, saved = [];
  for (const col of STAFF_FILL_COLS) {
    if (col === 'birth_date') continue;               // handled below: it can come from a NIDA nobody typed into this column
    if (!Object.prototype.hasOwnProperty.call(args, col)) continue;
    if (!blank_(col, row)) continue;
    const value = (NORMALIZE[col] || textOrNull)(args[col]);
    if (value == null || value === '') continue;       // typed, but nothing usable came of it
    patch[col] = value; saved.push(col);
  }
  if (blank_('birth_date', row)) {
    // prefer a NIDA this very submission just added (patch.nida), then the typed birth date.
    const nidaNow = patch.nida || row.nida;
    const bd = (nidaNow && nidaBirth(nidaNow)) || birthDateFromTyped_(args.birth_date);
    if (bd) { patch.birth_date = bd; saved.push('birth_date'); }
  }
  return { patch, saved };
}

/** THE WRITE. `who` is { staffId, name, role } as call-core.js resolves it off the handset's
    own registration. Reads staff_registry FRESH by staffId (never the boot-time snapshot the
    dialog was shown), builds the patch above, and writes only if there is something to write.
    On the audit record under the officer's own name (call-extra.js's own pattern: STAFF_FILL_ACTOR
    stands in for an access code a handset has none of). */
export async function staffFillMissing(db, who, args, nowMs = Date.now()) {
  const staffId = who && who.staffId ? String(who.staffId).trim() : '';
  if (!staffId) return { ok: false, error: 'NO_STAFF_ID' };
  return audited(db, { code: STAFF_FILL_ACTOR, name: who.name, role: who.role }, 'staffFillMissing', args, async () => {
    const { data, error } = await db.from('staff_registry').select('*').eq('id', staffId).limit(1);
    if (error) throw new Error(error.message);
    const row = data && data[0];
    if (!row) return { ok: false, error: 'NOT_FOUND' };
    const { patch, saved } = staffFillPatch(row, args);
    if (!saved.length) return { ok: true, saved: [] };
    const { error: uErr } = await db.from('staff_registry')
      .update({ ...patch, updated_by: who.name, updated_at: new Date(nowMs).toISOString() })
      .eq('id', staffId);
    if (uErr) throw new Error(uErr.message);
    return { ok: true, saved };
  });
}
