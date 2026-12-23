import { createHash, timingSafeEqual } from 'node:crypto';
import { supabase } from './_lib/supabase.js';
import { withApi } from './_lib/auth.js';
import { weekdayOfKey } from './_lib/time.js';
import { importDefaulters, importExpected, md5Uuid_ } from './_lib/importers.js';
import { runUpload } from './upload.js';

// POST /api/ingest     Authorization: Bearer <INGEST_API_KEY>
//   { type, date, batch, part?, parts?, totalRows?, rows: [ { "REF#": ..., ... } ] }
//
// THE OTHER APPLICATION, SENDING EXPECTED AND DEFAULTERS WITHOUT AN EXCEL FILE.
// docs/API-INGEST.md is the page to give whoever writes the sending side.
//
// Not a second importer. It checks what a person at the upload page would have caught by eye,
// then hands the rows to runUpload in api/upload.js, the same code the page uses.
//
// It adds nothing to /api/upload. Its own cost is one count, on the last part of a report sent
// in several parts -- see allPartsIn_.
//
// NOT CLOSED BY THE SYSTEM SWITCH. That switch sends people home; this is a machine that may
// well send at night, and a report refused at 2am is a morning without a list.

const EXPECTED = ['today', 'tomorrow', 'yesterday', 'initial'];
const TYPES = new Set([...EXPECTED.map(t => 'expected-' + t), 'defaulters-current', 'defaulters-initial']);
/** The upload page's own slice size: known to finish inside the host's sixty seconds. */
export const MAX_ROWS = 2000;
const MIN_KEY = 32;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const refuse = (status, message) => { const e = new Error(message); e.status = status; return e; };
const some = list => list.slice(0, 10).join(', ') + (list.length > 10 ? ` and ${list.length - 10} more` : '');

export default withApi(async req => {
  if (req.method !== 'POST') throw refuse(405, 'Method not allowed');
  checkKey(req.headers && req.headers.authorization);
  return ingest(supabase, req.body);
});

export function checkKey(header, key = process.env.INGEST_API_KEY) {
  const want = String(key || '').trim();
  if (want.length < MIN_KEY) throw refuse(503, `This endpoint is not switched on: INGEST_API_KEY is not set, or is shorter than ${MIN_KEY} characters.`);
  const given = (/^Bearer\s+(\S+)\s*$/i.exec(String(header || '')) || [])[1] || '';
  // Hashed first, so both sides are one length and the comparison says nothing about either.
  const h = s => createHash('sha256').update(s).digest();
  if (!timingSafeEqual(h(given), h(want))) throw refuse(401, 'Missing or wrong API key. Send it as: Authorization: Bearer <key>');
}

/** Which record field a column header lands in, or null when the importer does not read it.
    ASKED OF THE IMPORTER ITSELF, so there is no second list of headers to fall out of step. */
function fieldOf_(importer, header) {
  for (const probe of ['1', '2026-01-01']) {
    const seen = importer([['REF#', header], ['x', probe]], {})[0] || {};
    const f = Object.keys(seen).find(k => k !== 'ref' && seen[k] != null);
    if (f) return f;
  }
  const own = importer([[header], ['x']], {})[0];
  return own && own.ref ? 'ref' : null;
}

/** When each report last arrived whole, for the Upload page (uploadStatus in portal-core.js).
    One row a report in `settings`, written here once a report; never on /api/upload. */
export const ARRIVAL_KEYS = [...TYPES].map(t => 'INGEST_' + t);

export async function ingest(db, body) {
  const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const { type, date, batch, rows } = b;
  if (!TYPES.has(type)) throw refuse(400, 'type must be one of: ' + [...TYPES].join(', '));
  const day = new Date(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date)) || Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date) {
    throw refuse(400, 'date must be a real date written yyyy-mm-dd');
  }
  if (!UUID.test(String(batch || ''))) throw refuse(400, 'batch must be a uuid: one new uuid per report, the same one on every part and every retry');
  const part = b.part === undefined ? 1 : b.part, parts = b.parts === undefined ? 1 : b.parts;
  if (!Number.isInteger(part) || !Number.isInteger(parts) || part < 1 || part > parts) throw refuse(400, 'part and parts must be whole numbers, with part from 1 to parts');
  if (!Array.isArray(rows) || !rows.length) throw refuse(400, 'rows must be a list with at least one row');
  if (rows.length > MAX_ROWS) throw refuse(413, `At most ${MAX_ROWS} rows a request. Split the report into parts.`);
  if (rows.some(r => !r || typeof r !== 'object' || Array.isArray(r))) throw refuse(400, 'every row must be an object of column name to value');
  if (parts > 1 && (!Number.isInteger(b.totalRows) || b.totalRows < rows.length)) throw refuse(400, 'totalRows is required when parts is more than 1: the number of rows in the whole report');

  const expected = type.startsWith('expected-');
  const importer = expected ? importExpected : importDefaulters;
  const headers = [...new Set(rows.flatMap(r => Object.keys(r)))];
  const fields = new Map(headers.map(h => [h, fieldOf_(importer, h)]));
  const got = new Set(fields.values());
  const need = expected
    ? { ref: 'REF#', full_name: 'FULLNAME', team: 'TEAM', payment_expected: 'PAYMENT EXPECTED' }
    : { ref: 'REF#', full_name: 'FULLNAME', team: 'TEAM', status: 'STATUS', arrears: 'ARREAS' };
  const absent = Object.keys(need).filter(f => !got.has(f)).map(f => need[f]);
  if (absent.length) throw refuse(400, 'Missing column(s): ' + absent.join(', '));

  const sheet = [headers, ...rows.map(r => headers.map(h => (r[h] == null ? '' : r[h])))];
  const records = importer(sheet, {});
  if (records.length !== rows.length) throw refuse(400, `${rows.length - records.length} row(s) have no REF#. Nothing was stored.`);
  checkRows_(records);

  const batchId = batch.toLowerCase();
  if (parts > 1 && part === parts) await allPartsIn_(db, { type, date, batchId, expected }, b.totalRows - rows.length);

  /* The row's own fixed id: this report, this customer. Sending a part again -- after a timeout,
     or in different sized pieces -- finds the row already there and leaves it. */
  /* IT BEGINS WITH THE BATCH'S OWN FIRST 48 BITS, so a report's rows lie side by side in the primary key instead of being
     scattered over all of it: that scatter was half of every deck write's page reads (db/RUN-ME-085). A version 7 batch, which
     jobs/hope-pull.mjs sends, puts the clock there, and then every report lands at the end, where the last one is in memory. */
  const rowId = r => batchId.slice(0, 13) + md5Uuid_(['ingest', batchId, type, date, refKey_(r.ref)].join('|')).slice(13);
  /* Not ADMIN, and no teams: the key opens this one door and cannot be used as an access code. */
  const sender = { code: 'API', name: 'API', role: 'API', teams: null, tabs: ['upload'] };
  const out = await runUpload({ type, meta: { date }, rows: sheet, part: { id: batchId, index: part - 1, total: parts } },
    async () => sender, { rowId });

  if (part === parts) {
    try {
      await db.from('settings').upsert({ key: 'INGEST_' + type,
        value: JSON.stringify({ at: Date.now(), date, rows: parts > 1 ? b.totalRows : rows.length }) }, { onConflict: 'key' });
    } catch (e) { /* the report is in; the page will only read as older than it is */ }
  }

  const ignored = headers.filter(h => !fields.get(h));
  const noTeam = records.filter(r => !r.team).map(r => r.ref);
  return { batch: batchId, type, date, part, parts, complete: part === parts,
    received: rows.length, stored: out.inserted, alreadyStored: out.duplicates,
    ignoredColumns: ignored.length ? ignored : undefined,
    // Stored, as the Excel upload stores them, but no officer is scoped to see them.
    withoutTeam: noTeam.length || undefined, withoutTeamRefs: noTeam.length ? some(noTeam) : undefined,
    officersListUpdated: out.followupSynced || undefined, officersListRemoved: out.followupRetired,
    deferred: out.deferred, message: out.message };
}

const refKey_ = ref => String(ref).trim().toUpperCase();

/** What would be stored wrongly without anybody seeing it. All refused before any write. */
function checkRows_(records) {
  const seen = new Set(), twice = new Set(), dated = [], broken = [];
  for (const r of records) {
    const k = refKey_(r.ref);
    if (seen.has(k)) twice.add(r.ref);
    seen.add(k);
    // "3/6" that some spreadsheet or date type turned into a day of the year.
    if (/^\d{4}-\d{1,2}-\d{1,2}/.test(String(r.ds || r.due_summary || ''))) dated.push(r.ref);
    if ([r.dc, r.days_elapsed].some(n => n != null && !Number.isInteger(n))) broken.push(r.ref);
  }
  const end = ' Nothing was stored.';
  if (twice.size) throw refuse(400, 'The same REF# appears more than once: ' + some([...twice]) + '.' + end);
  if (dated.length) throw refuse(400, 'D.S / DUE SUMMARY must be text like "3/6", not a date. REF#: ' + some(dated) + '.' + end);
  if (broken.length) throw refuse(400, 'D.C and DAYS ELAPSED must be whole numbers. REF#: ' + some(broken) + '.' + end);
}

/** THE LAST PART CLOSES THE REPORT, SO IT WAITS FOR THE OTHERS. On a Current defaulters report it
    also takes everybody the report does not name off the officers' phones -- and with a part
    missing, that is customers who still owe. One count, on the (type, date, batch) index. */
async function allPartsIn_(db, { type, date, batchId, expected }, before) {
  let q = db.from(expected ? 'repayment_snapshots' : 'defaulter_snapshots')
    .select('id', { count: 'exact', head: true })
    .eq('snapshot_type', type.slice(type.indexOf('-') + 1)).eq('snapshot_date', date).eq('upload_batch', batchId);
  if (!expected) q = q.eq('weekday', weekdayOfKey(date));
  const { count, error } = await q;
  if (error) throw refuse(503, 'Could not check that every part has arrived. Send this part again. ' + (error.message || ''));
  if ((count || 0) < before) {
    throw refuse(409, `The last part came before the rest: ${count || 0} of the ${before} earlier rows are stored. `
      + 'Send the missing part(s), then this one again. If every part was sent, a REF# is repeated in two parts, or totalRows is wrong.');
  }
}
