/* PULLS EXPECTED AND DEFAULTERS FROM HOPE, SO NOBODY HAS TO EXPORT AND UPLOAD THEM.
 *
 * Its own process on its own timer (jobs/hope-pull.timer), never part of the web server: a slow
 * pull holds up nobody. It reads Hope's two feeds and hands the rows to POST /api/ingest, which is
 * the same upload code as the Upload page. It never touches the database itself.
 *
 *   06:00 (first run of the day, before 10:00)   Expected Initial, Defaulters Initial
 *   06:00 to 20:00, every two hours              Expected Today, Defaulters Current
 *   20:00                                        Expected Tomorrow
 *
 * INITIAL IS TAKEN ONCE. Recovery is Initial minus Current, and a day's list is its Initial deck's
 * customers: taken again at noon it would make the morning's recovery disappear.
 *
 * EVERY REPORT IS ALL OR NOTHING. If Hope is down, or the rows do not match Hope's own count, nothing
 * is sent and the last good report stands. Exit code 1 means at least one report did not go in.
 *
 *   node jobs/hope-pull.mjs                                  what is due now
 *   node jobs/hope-pull.mjs --only defaulters-current        just that (commas for several)
 *   node jobs/hope-pull.mjs --only defaulters-current --accept-drop   after checking a refused drop
 *
 * Set-up: docs/HOPE-PULL.md. */
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const PART = 2000;                         // MAX_ROWS in api/ingest.js
export const MAX_DROP = 0.3;
const INITIAL_BEFORE = 10, TOMORROW_FROM = 20;

/* Hope's field -> the sheet's own heading: the same pairs Hope's Excel export uses
   (hope-front, useLoanTransactionReports.js), so a pulled report reads as an uploaded one. */
const SHARED = { loan_id: 'REF#', docket_no: 'DOCKET#', full_name: 'FULLNAME', contact_no: 'CONTACT#',
  guarantor_name: 'GUARANTOR NAME', guarantor_contact: 'GUARANTOR CONTACT', initial_installment: 'INITIAL INST',
  other_installments: 'OTHER INST', arreas: 'ARREAS', balance: 'BALANCE', branch_name: 'BRANCH', team_name: 'TEAM', zone_name: 'ZONE' };
const COLUMNS = {
  expected: { ...SHARED, disbursement_date: 'DISB DATE', first_schedule_date: 'FIRST SCHEDULE DATE',
    last_schedule_date: 'LAST SCHEDULE DATE', recent_payment: 'LAST TRANS DATE', due_summary: 'DUE SUMMARY', NC: 'N.C',
    payments_expected: 'PAYMENT EXPECTED', today_payments: "TODAY'S PAYMENT", today_status: 'TODAYS STATUS', total_amount: 'TOTAL AMOUNT' },
  defaulters: { ...SHARED, DisbDate: 'DISB DATE', expired_date: 'EXPIRE DATE', chronic_date: 'CHRONIC DATE', due_date: 'DUE DATE',
    last_transaction_date: 'LAST TRANS DATE', loan_status: 'STATUS', DS: 'D.S', DC: 'D.C', number_of_day_elapse: 'DAYS ELAPSED',
    payments_expected: 'PAYMENT EXP.', total_paid: 'T.PAYMENT' },
};
const TYPES = ['expected-initial', 'defaulters-initial', 'expected-today', 'defaulters-current', 'expected-tomorrow'];

/** A uuid that begins with the clock (version 7): see rowId in api/ingest.js for why it matters. */
export function timeUuid(ms) {
  const t = ms.toString(16).padStart(12, '0'), r = randomUUID();
  return `${t.slice(0, 8)}-${t.slice(8)}-7${r.slice(15)}`;
}
const eat = ms => new Date(ms + 3 * 3600 * 1000).toISOString();
const wait = ms => new Promise(r => setTimeout(r, ms));

export function dueNow(nowMs, state) {
  const day = eat(nowMs).slice(0, 10), hour = Number(eat(nowMs).slice(11, 13));
  const initial = t => hour < INITIAL_BEFORE && (state[t] || {}).date !== day;
  return TYPES.filter(t => (t.endsWith('-initial') ? initial(t) : t === 'expected-tomorrow' ? hour >= TOMORROW_FROM : true));
}

/** Hope's answer as sheet rows, or an error saying why it is not a whole report. */
export function toRows(kind, day, body) {
  if (!body || body.date !== day || !Array.isArray(body.rows)) throw new Error(`Hope did not answer with the ${kind} report of ${day}`);
  if (body.rows.length !== body.total_records) throw new Error(`Hope counts ${body.total_records} rows and sent ${body.rows.length}: not the whole report`);
  const cols = Object.entries(COLUMNS[kind]);
  const absent = body.rows.length ? cols.filter(([k]) => !(k in body.rows[0])).map(([k]) => k) : [];
  if (absent.length) throw new Error('Hope no longer sends: ' + absent.join(', '));
  /* One loan on two lines is Hope's joins, not two customers (a loan with two address rows). The first is kept. */
  const seen = new Set(), rows = [];
  for (const r of body.rows) {
    const ref = String(r.loan_id == null ? '' : r.loan_id).trim();
    if (ref && seen.has(ref)) continue;
    seen.add(ref);
    rows.push(Object.fromEntries(cols.map(([k, h]) => [h, r[k] == null ? '' : r[k]])));
  }
  return rows;
}

/** One request, tried again only when trying again can help. */
async function ask(io, url, init, tries = 4) {
  for (let n = 1; ; n++) {
    let why, final = false;
    try {
      const r = await io.fetch(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(180000) });
      const text = await r.text();
      let body = null;
      try { body = JSON.parse(text); } catch (e) { /* a proxy's own page */ }
      if (r.ok && body) return body;
      why = `HTTP ${r.status}` + (body && (body.error || body.message) ? ': ' + (body.error || body.message) : '');
      final = r.status >= 400 && r.status < 500 && r.status !== 429;
    } catch (e) { why = String((e && e.cause && e.cause.code) || (e && e.message) || e); }
    if (final || n >= tries) throw new Error(why);
    await io.wait(n * 15000);
  }
}

export async function pull({ env, state, save, only = null, acceptDrop = false, now = Date.now, log = console.log, io = { fetch, wait } }) {
  for (const k of ['HOPE_FEED_URL', 'HOPE_FEED_KEY', 'PMO_URL', 'INGEST_API_KEY']) if (!env[k]) throw new Error(k + ' is not set');
  for (const k of ['HOPE_FEED_URL', 'PMO_URL']) {
    const u = new URL(env[k]);
    if (u.protocol !== 'https:' && !['127.0.0.1', 'localhost'].includes(u.hostname)) throw new Error(k + ' must be https: it carries customers and a key');
  }
  const bad = (only || []).filter(t => !TYPES.includes(t));
  if (bad.length) throw new Error('Unknown report: ' + bad.join(', ') + '. One of: ' + TYPES.join(', '));
  const base = k => env[k].replace(/\/+$/, '');
  const started = now(), today = eat(started).slice(0, 10), tomorrow = eat(started + 86400000).slice(0, 10);
  if (!only && Number(eat(started).slice(11, 13)) >= INITIAL_BEFORE) {
    for (const t of TYPES.filter(x => x.endsWith('-initial') && (state[x] || {}).date !== today)) {
      log(`NOTE ${t}: not taken this morning, and too late to take now. Upload it by Excel if today has none.`);
    }
  }
  const fetched = new Map();               // Initial and Today of one run are one question to Hope
  let failed = 0;
  for (const type of only || dueNow(started, state)) {
    const kind = type.split('-')[0], day = type === 'expected-tomorrow' ? tomorrow : today;
    try {
      const url = `${base('HOPE_FEED_URL')}/pmo/${kind}?date=${day}`;
      if (!fetched.has(url)) fetched.set(url, ask(io, url, { headers: { 'X-API-Key': env.HOPE_FEED_KEY } }).then(b => toRows(kind, day, b)));
      const rows = await fetched.get(url);
      if (!rows.length) {
        if (kind === 'defaulters') throw new Error('Hope sent no defaulters at all: not believed, not sent');
        log(`${type} ${day}: nobody is expected that day, nothing to send`);
        continue;
      }
      const last = (state[type] || {}).rows;
      if (kind === 'defaulters' && !acceptDrop && last && rows.length < last * (1 - MAX_DROP)) {
        throw new Error(`HELD: ${rows.length} defaulters, ${last} last time. Check Hope; if it is right, run again with --only ${type} --accept-drop`);
      }
      const batch = timeUuid(now()), parts = Math.ceil(rows.length / PART);
      let stored = 0;
      for (let p = 1; p <= parts; p++) {
        const out = await ask(io, base('PMO_URL') + '/api/ingest', { method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.INGEST_API_KEY },
          body: JSON.stringify({ type, date: day, batch, part: p, parts, totalRows: rows.length, rows: rows.slice((p - 1) * PART, p * PART) }) });
        stored += (out.stored || 0) + (out.alreadyStored || 0);
        for (const k of ['message', 'withoutTeam', 'ignoredColumns', 'deferred']) if (out[k]) log(`${type} part ${p}: ${k}: ${typeof out[k] === 'string' ? out[k] : JSON.stringify(out[k])}`);
      }
      state[type] = { date: day, rows: rows.length };
      save(state);
      log(`${type} ${day}: ${stored} of ${rows.length} customers in`);
    } catch (e) { failed++; log(`FAILED ${type} ${day}: ${e.message}`); }
  }
  return failed;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), i = args.indexOf('--only');
  const file = (process.env.STATE_DIRECTORY || '.') + '/hope-pull.json';
  let state = {};
  try { state = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') console.log('State not readable, starting fresh: ' + e.message); }
  pull({ env: process.env, state, only: i >= 0 ? String(args[i + 1] || '').split(',') : null, acceptDrop: args.includes('--accept-drop'),
    save: s => { writeFileSync(file + '.new', JSON.stringify(s)); renameSync(file + '.new', file); } })
    .then(n => { process.exitCode = n ? 1 : 0; }, e => { console.error('FAILED: ' + e.message); process.exitCode = 1; });
}
