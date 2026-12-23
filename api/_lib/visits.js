/* VISIT CHECK -- a leader's photo of a defaulter visit is looked at and verified or rejected; only a verified visit counts for points, and more if the customer then pays
   (handbook Part 275).

   THE OWNER, 12 Dec 2026, the tasking, item 24: "followup photo-verification points: a leader submits a defaulter-visit photo, a settings-configured role (e.g. PMO)
   ticks/verifies it for points, more points if the customer then pays."

   NOTHING NEW IS CAPTURED. The photo is the one the camera on an imprest follow-up trip already takes (handbook Part 243, followup_photos). A VISIT is every photo one
   trip (imprest) holds of one customer (REF), by whoever took the first of them, on that day (East Africa time).
   WHO CHECKS: whoever holds the Visit check tab (visitchk, ticked on Roles & access or on one access code): the owner's "settings-configured role". A person sees the
   visits of their own teams and checks none of their own. A view-only code reads and changes nothing.
   THE ONE TABLE (db/RUN-ME-131, run by the owner): followup_visit_checks, a row for each checked visit. Until it is run the tab shows the visits and says so, nothing can
   be checked, and the points count photos as they did before.
   WHEN THE RULE STARTS: from the week (East Africa, Monday) of the FIRST check anybody makes. Running the file alone changes no figure, and a week that had already been
   scored does not lose its follow-up points because nobody had a button to press then: before that week a photo counts as before. A REJECTED visit never counts, in any week.
   "THE CUSTOMER THEN PAYS" IS MY READING AND THE OWNER'S TO CHANGE: any payment in the payment book for that REF from the visit day up to VISIT_PAID_DAYS days after.
   Its bonus is the points weight followupPaid, 0 until the owner types one, so nothing is paid by it. The payment book holds about two weeks (prune_received_payments),
   so an older visit reads "not kept", never "did not pay".
   COST: the tab reads the photo rows of the last VISIT_WINDOW_DAYS days (never a picture), the checks and the list names of those trips and the payments of those REFs
   (indexed); one picture is read only when a person taps it. Nothing on /api/upload or /api/call. */
import { fetchAll } from './supabase.js';
import { teamMatchList } from './snapshots.js';
import { teamAllowed } from './auth.js';
import { todayKey, addDaysKey, weekMondayKey, TZ_OFFSET_MS } from './time.js';
import { pointsNameKey } from './points.js';
import { noteAnswersChanged } from './answer-cache.js';

export const VISIT_FILE = 'db/RUN-ME-131-visit-checks.sql';
export const VISIT_WINDOW_DAYS = 28;      // how far back the tab reads
export const VISIT_PAID_DAYS = 7;         // "the customer then pays": a payment from the visit day up to this many days after it
export const VISIT_NOTE_MAX = 200;
const VISIT_SPILL_DAYS = 31;              // how far before a week a visit's check is looked for, so that a trip that crossed a week is never "waiting" twice
const VISIT_CHUNK = 100;                  // how many trips or REFs one read asks about
export const VISIT_NOT_READY = 'Jedwali la ukaguzi wa ziara bado halipo (' + VISIT_FILE + '): ziara zinaonekana lakini haziwezi kuhakikiwa bado.'
  + ' / The visit-check table is not there yet (' + VISIT_FILE + '): visits are shown but cannot be verified yet.';
export const VISIT_NO_PHOTOS = 'Picha za ziara bado hazijawashwa (db/RUN-ME-106-followup-photos.sql, db/RUN-ME-117-imprest-followup-photos.sql).'
  + ' / Visit photos are not switched on yet (db/RUN-ME-106-followup-photos.sql, db/RUN-ME-117-imprest-followup-photos.sql).';

const text_ = v => String(v == null ? '' : v).trim();
const isUuid = s => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(s || ''));
const onTeams = (q, teams) => (teams && teams.length ? q.in('team', teamMatchList(teams)) : q);
const chunks_ = (list, n) => { const out = []; for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n)); return out; };
function bad(msg, status = 400) { const e = new Error(msg); e.status = status; throw e; }
const missing_ = (table, e) => { const m = String((e && e.message) || e || ''); return m.includes(table) && /does not exist|schema cache/i.test(m); };
const photosMissing_ = e => missing_('followup_photos', e);
const visitMissing_ = e => missing_('followup_visit_checks', e);

export const visitKey = (imprestId, ref) => String(imprestId) + '|' + String(ref);
/** WHEN CHECKING BEGAN: the Monday (East Africa) of the week of the first check ever made, or null while nothing has been checked. Undoing the only check takes it back to
    null. One row read, by the index on checked_at. */
async function checkingSince_(db) {
  const { data, error } = await db.from('followup_visit_checks').select('checked_at').order('checked_at', { ascending: true }).limit(1);
  if (error) throw new Error(error.message || String(error));
  const at = data && data[0] && Date.parse(data[0].checked_at);
  return Number.isFinite(at) ? weekMondayKey(at) : null;
}
/** The East Africa day a moment falls on. */
export const visitDayOf = at => todayKey(Date.parse(at));
/** The first day the payment book still holds: the Monday of last week (prune_received_payments, RUN-ME-028). */
export const paidKeptFrom = nowMs => addDaysKey(weekMondayKey(nowMs), -7);

/** THE VISITS the photo rows make: one for each (trip, customer), by the one who took its first photo, on that photo's day. Newest first. Rows with no trip, no REF or
    no readable moment are not visits. */
export function visitsOf(photos) {
  const rows = (photos || []).filter(p => p && p.imprest_id && text_(p.ref) && Number.isFinite(Date.parse(p.taken_at)));
  rows.sort((a, b) => Date.parse(a.taken_at) - Date.parse(b.taken_at) || String(a.id).localeCompare(String(b.id)));
  const by = new Map();
  for (const p of rows) {
    const ref = text_(p.ref), key = visitKey(p.imprest_id, ref);
    let v = by.get(key);
    if (!v) { v = { key, imprestId: String(p.imprest_id), ref, by: text_(p.taken_by), team: text_(p.team) || null, day: visitDayOf(p.taken_at), first: Date.parse(p.taken_at), pc: 0, pg: 0, shots: [] }; by.set(key, v); }
    if (p.party === 'G') v.pg++; else v.pc++;
    v.shots.push({ id: p.id, party: p.party === 'G' ? 'G' : 'C', at: p.taken_at });
  }
  return [...by.values()].sort((a, b) => b.first - a.first || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

/** WHETHER THE CUSTOMER THEN PAID, from the payments of the REF (day, amount): 'paid' (the first such day and the sum of the window), 'open' (nothing yet, the window
    is still running), 'no' (it is over, nothing) or 'unknown' (nothing found, and the book no longer holds all of the window). */
export function paidOf(day, payments, nowMs) {
  const until = addDaysKey(day, VISIT_PAID_DAYS);
  const hits = (payments || []).filter(p => p.day >= day && p.day <= until);
  if (hits.length) return { state: 'paid', day: hits[0].day, amount: hits.reduce((s, p) => s + p.amount, 0) };
  if (day < paidKeptFrom(nowMs)) return { state: 'unknown' };
  return { state: todayKey(nowMs) <= until ? 'open' : 'no' };
}

/** REF -> its payments from one day to another, oldest first. Money paid back or a nought is not a payment. */
async function paymentsByRef_(db, refs, fromDay, toDay) {
  const out = new Map();
  for (const part of chunks_([...new Set(refs.filter(Boolean))], VISIT_CHUNK)) {
    const rows = await fetchAll(() => db.from('received_payments').select('ref_no, paid_at, amount_paid').in('ref_no', part).gte('paid_at', fromDay).lte('paid_at', toDay));
    for (const r of rows) {
      const ref = text_(r.ref_no), day = text_(r.paid_at).slice(0, 10), amount = Number(r.amount_paid) || 0;
      if (!ref || !day || amount <= 0) continue;
      let list = out.get(ref);
      if (!list) out.set(ref, list = []);
      list.push({ day, amount });
    }
  }
  for (const l of out.values()) l.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  return out;
}

/** THE VISIT CHECK TAB: the visits of the last VISIT_WINDOW_DAYS days in the viewer's teams, newest first, each with its photos' ids, what was decided and whether the
    customer then paid. No picture is read here. With { imprestId } it answers ONE TRIP's visits, for the card of that imprest (handbook Part 304): the same window, team
    scope and rule, fewer rows read. */
export async function visitCheckList(db, user, args, nowMs = Date.now()) {
  const since = addDaysKey(todayKey(nowMs), -(VISIT_WINDOW_DAYS - 1));
  const sinceAt = new Date(Date.parse(since + 'T00:00:00Z') - TZ_OFFSET_MS).toISOString();
  const trip = text_(args && args.imprestId);
  if (trip && !isUuid(trip)) bad('Imprest haijachaguliwa. / No imprest chosen.');
  const out = { ready: true, checksReady: true, note: null, paidNote: null, canDecide: !user.readOnly, windowDays: VISIT_WINDOW_DAYS, paidDays: VISIT_PAID_DAYS, rows: [],
    since: null, totals: { visits: 0, waiting: 0, verified: 0, rejected: 0, paid: 0 } };
  let photos;
  try {
    photos = await fetchAll(() => { const q = db.from('followup_photos').select('id, imprest_id, ref, party, taken_by, team, taken_at')
      .not('imprest_id', 'is', null).gte('taken_at', sinceAt); return onTeams(trip ? q.eq('imprest_id', trip) : q, user.teams); });
  } catch (e) { if (!photosMissing_(e)) throw e; return { ...out, ready: false, canDecide: false, note: VISIT_NO_PHOTOS }; }
  const visits = visitsOf(photos.filter(p => teamAllowed(user, p.team)));
  if (!visits.length) return out;
  const trips = [...new Set(visits.map(v => v.imprestId))];
  const checks = new Map();
  try {
    out.since = await checkingSince_(db);
    for (const part of chunks_(trips, VISIT_CHUNK)) {
      for (const c of await fetchAll(() => db.from('followup_visit_checks').select('imprest_id, ref, verdict, note, checked_by, checked_at').in('imprest_id', part))) {
        checks.set(visitKey(c.imprest_id, text_(c.ref)), c);
      }
    }
  } catch (e) { if (!visitMissing_(e)) throw e; out.checksReady = false; out.canDecide = false; out.note = VISIT_NOT_READY; }
  const names = new Map();
  try {
    for (const part of chunks_(trips, VISIT_CHUNK)) {
      for (const r of await fetchAll(() => db.from('imprest_followup_refs').select('imprest_id, ref, full_name').in('imprest_id', part))) names.set(visitKey(r.imprest_id, text_(r.ref)), text_(r.full_name));
    }
  } catch (e) { if (!missing_('imprest_followup_refs', e)) throw e; }
  let pays = null;
  try {
    const first = visits.reduce((m, v) => (v.day < m ? v.day : m), visits[0].day);
    pays = await paymentsByRef_(db, visits.map(v => v.ref), first, todayKey(nowMs));
  } catch (e) { out.paidNote = 'Malipo hayakusomeka sasa. / The payments could not be read just now.'; }
  out.rows = visits.map(v => {
    const c = checks.get(v.key) || null;
    const own = pointsNameKey(v.by) === pointsNameKey(user.name);
    return { key: v.key, imprestId: v.imprestId, ref: v.ref, name: names.get(v.key) || '', team: v.team, by: v.by, day: v.day, pc: v.pc, pg: v.pg, shots: v.shots,
      status: c ? c.verdict : 'waiting', note: (c && c.note) || '', checkedBy: (c && c.checked_by) || '', checkedAt: (c && c.checked_at) || null,
      paid: pays ? paidOf(v.day, pays.get(v.ref), nowMs) : { state: 'unread' }, own, canDecide: out.canDecide && out.checksReady && !own };
  });
  out.totals = { visits: out.rows.length, waiting: out.rows.filter(r => r.status === 'waiting').length, verified: out.rows.filter(r => r.status === 'verified').length,
    rejected: out.rows.filter(r => r.status === 'rejected').length, paid: out.rows.filter(r => r.status === 'verified' && r.paid.state === 'paid').length };
  return out;
}

/** ONE PHOTO, on a tap: by its id, only one taken on an imprest trip and only in the viewer's teams. A photo that is not theirs to see reads as not there. */
export async function visitCheckPhoto(db, user, args) {
  const id = text_(args && args.photoId);
  if (!isUuid(id)) bad('Picha haijachaguliwa. / No picture chosen.');
  let rows;
  try { rows = await fetchAll(() => db.from('followup_photos').select('id, imprest_id, ref, party, photo, taken_by, taken_at, team').eq('id', id)); }
  catch (e) { if (!photosMissing_(e)) throw e; bad(VISIT_NO_PHOTOS); }
  const row = rows.find(r => String(r.id) === id);
  if (!row || !row.imprest_id || !teamAllowed(user, row.team)) bad('Picha haipo. / That picture is not there.');
  return { id: row.id, ref: text_(row.ref), party: row.party === 'G' ? 'G' : 'C', by: row.taken_by || '', at: row.taken_at || '', photo: row.photo || '' };
}

/** VERIFY, REJECT OR UNDO one visit: visitCheckDecide({ key: the trip's id, ref, what: 'verified' | 'rejected' | 'undo', note }). Named in AUDITED, so a view-only code is
    refused at the door. Nobody checks their own visit, and only a visit in the viewer's teams. What is kept (the day, the team, who took the photos) is read from the
    photos, never taken from the page. */
export async function visitCheckDecide(db, user, args, nowMs = Date.now()) {
  const a = args || {};
  const imprestId = text_(a.key), ref = text_(a.ref).slice(0, 80);
  if (!isUuid(imprestId) || !ref) bad('Ziara haijachaguliwa. / No visit chosen.');
  const what = text_(a.what).toLowerCase();
  if (what !== 'verified' && what !== 'rejected' && what !== 'undo') bad('Chagua: hakiki, kataa au rudisha. / Choose: verify, reject or undo.');
  const note = text_(a.note).replace(/\s+/g, ' ').slice(0, VISIT_NOTE_MAX);
  let shots;
  try { shots = await fetchAll(() => db.from('followup_photos').select('id, imprest_id, ref, party, taken_by, team, taken_at').eq('imprest_id', imprestId).eq('ref', ref)); }
  catch (e) { if (!photosMissing_(e)) throw e; bad(VISIT_NO_PHOTOS); }
  const v = visitsOf(shots)[0];
  if (!v) bad('Ziara hiyo haipo: hakuna picha zake. / That visit is not there: it has no pictures.');
  if (!teamAllowed(user, v.team)) bad(`Huna ruhusa ya timu ${v.team || '—'}. / You do not have access to team ${v.team || '—'}.`, 403);
  if (pointsNameKey(v.by) === pointsNameKey(user.name)) bad('Huwezi kuhakiki ziara yako mwenyewe. / You cannot check your own visit.', 403);
  if (what === 'undo') {
    const { error } = await db.from('followup_visit_checks').delete().eq('imprest_id', imprestId).eq('ref', ref);
    if (error) { if (visitMissing_(error)) bad(VISIT_NOT_READY); throw new Error(error.message); }
    noteAnswersChanged(db);          // the points are read from these checks: a figure kept for a minute would read as the old one
    return { key: v.key, status: 'waiting' };
  }
  const row = { imprest_id: imprestId, ref, verdict: what, note: note || null, taken_by: v.by || null, team: v.team, visit_day: v.day, checked_by: user.name,
    checked_at: new Date(nowMs).toISOString() };
  const { error } = await db.from('followup_visit_checks').upsert(row, { onConflict: 'imprest_id,ref' });
  if (error) { if (visitMissing_(error)) bad(VISIT_NOT_READY); throw new Error(error.message); }
  noteAnswersChanged(db);
  return { key: v.key, status: what, checkedBy: user.name };
}

/** THE WEEK'S FOLLOW-UP FACTS for the points (pointsFactsCompute_): for each person (by name key) the customers that count, those who then paid, and those still waiting
    to be checked. Never throws: what cannot be read is told.
    Before db/RUN-ME-131 is run, and in a week before the first check anybody made, every photographed customer counts, a customer once a week, as before (a rejected
    visit excepted). From the week checking began only VERIFIED visits count (still a customer once a week), a rejected one counts nothing, and a visit nobody has looked
    at is neither: it is shown as waiting. `ready` says the table is there, `verified` that the rule applies to this week, `since` the week it began. */
export async function visitWeekFacts(db, { week, weekEnd, from, to, nowMs }) {
  let photos;
  try { photos = await fetchAll(() => db.from('followup_photos').select('imprest_id, ref, taken_by, taken_at').not('imprest_id', 'is', null).gte('taken_at', from).lt('taken_at', to)); }
  catch (e) { return { state: photosMissing_(e) ? 'missing' : 'failed', ready: false, verified: false, since: null, paid: null, byKey: new Map() }; }
  let checks = null, since = null;
  try {
    since = await checkingSince_(db);
    checks = !since ? [] : await fetchAll(() => db.from('followup_visit_checks').select('imprest_id, ref, verdict, taken_by, visit_day')
      .gte('visit_day', addDaysKey(week, -VISIT_SPILL_DAYS)).lte('visit_day', weekEnd));
  } catch (e) { if (!visitMissing_(e)) return { state: 'failed', ready: true, verified: true, since: null, paid: null, byKey: new Map() }; }
  const byKey = new Map();
  const person = name => {
    const key = pointsNameKey(name);
    if (!key) return null;
    let x = byKey.get(key);
    if (!x) byKey.set(key, x = { name: text_(name), refs: new Set(), paidRefs: new Set(), waiting: new Set(), decided: 0 });
    return x;
  };
  if (!checks) {
    for (const r of photos) { const x = person(r.taken_by), ref = text_(r.ref); if (x && ref) x.refs.add(ref); }
    return { state: 'ok', ready: false, verified: false, since: null, paid: null, byKey };
  }
  const rule = !!since && week >= since;
  const known = new Set(checks.map(c => visitKey(c.imprest_id, text_(c.ref))));
  const inWeek = checks.filter(c => { const d = text_(c.visit_day).slice(0, 10); return d >= week && d <= weekEnd; });
  for (const c of inWeek) {
    const x = person(c.taken_by), ref = text_(c.ref);
    if (!x || !ref) continue;
    x.decided++;
    if (c.verdict === 'verified') x.refs.add(ref);
  }
  // Photos nobody has looked at: waiting once the rule has begun; counted as before in an earlier week.
  if (rule) for (const v of visitsOf(photos)) { if (!known.has(v.key)) { const x = person(v.by); if (x) x.waiting.add(v.ref); } }
  else for (const r of photos) { const ref = text_(r.ref); if (ref && !known.has(visitKey(r.imprest_id, ref))) { const x = person(r.taken_by); if (x) x.refs.add(ref); } }
  let paid = 'ok';
  const good = inWeek.filter(c => c.verdict === 'verified' && text_(c.ref));
  if (good.length && week < paidKeptFrom(nowMs)) paid = 'gone';
  else if (good.length) {
    try {
      const pays = await paymentsByRef_(db, good.map(c => text_(c.ref)), week, addDaysKey(weekEnd, VISIT_PAID_DAYS));
      for (const c of good) {
        const x = person(c.taken_by), ref = text_(c.ref);
        if (x && paidOf(text_(c.visit_day).slice(0, 10), pays.get(ref), nowMs).state === 'paid') x.paidRefs.add(ref);
      }
    } catch (e) { paid = 'failed'; }
  }
  return { state: 'ok', ready: true, verified: rule, since, paid, byKey };
}
