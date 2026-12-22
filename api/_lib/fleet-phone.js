/* THE DRIVER'S SCREEN ON THE PHONE (item 9 of the 12 Dec 2026 tasking, second step; handbook Part 279).

     "so the current switch cycle is of system now we add a car icon one that will only appear on driver roles"          -- the owner, 12 Dec 2026
     "So drivers are field officers - the difference with field officers marked as drivers is the access theyll be autogranted into the fleet mantainance
      build in the future" ... "So role shouldn't change in db"                                                          -- the owner, 22 Dec 2026

   WHAT IT IS. The server side of the car button: what the driver's screen shows (their team's car and what it has sent today) and one report at a time with
   its photos: morning and evening kilometres, fuel, car wash, faults. These are the old fleet app's own reports (docs/reference/fleet-legacy-Code.gs): three
   photos each, and the kilometres and the car wash once a day. THE DRIVER'S MARK ON THEIR OWN STAFF CARD IS THE ACCESS: no role, no box to tick.

   THE REST OF THE OLD APP'S REPORTS (handbook Part 286; db/RUN-ME-135): a tyre exchange (which tyre, the cost, 3 invoice photos), an accident (the form
   the old app asked, 3 to 6 photos), the equipment check (once a day) and the licence (number, expiry, status), these two without photos. What each asks is
   kept in the row's `details` box. Before that file is run the screen offers only the first five.

   WHO IS ASKING is the officer the handset is registered to (call-core.js), found on the staff register by the staff ID their registration carries. The car is
   the team's one active car (the portal sets it when the driver is chosen). Nothing a phone sends chooses the car, the team or the name.

   A REPORT IS SENT ONCE, HOWEVER OFTEN IT IS PRESSED. The screen makes one report id for one form; the rows' ids are made from it, so a second send of the
   same report (a lost answer, a double press, a retry on a slow line) finds it and writes nothing new. The photos go to the private bucket fleet-photos under
   the day and the report id, before the rows, so that a row always has its photos.

   WHAT IT COSTS (CLAUDE.md section 1): nothing on /api/upload, a sync, a list or the bell. The boot already reads the officer's own staff card: it now also
   says whether they drive. This file is loaded only when one of the two functions is called. Opening the car screen reads the staff card, the car, the day's
   reports and, beside them, the car's latest licence (the old app showed it, so that a driver does not file the same one again). A licence report reads the
   last day's licences once more, to refuse the same one twice. */
import { createHash } from 'node:crypto';
import { FLEET_PHOTOS, CARS_NOTE, driverTeamOf, MORE_KINDS, TYRE_SIDES, EQUIPMENT_ITEMS, LICENCE_STATUS } from './fleet.js';
import { bad, fleetError_ } from './fleet-watch.js';
import { audited } from './audit.js';
import { todayKey } from './time.js';

export const FLEET_KINDS = Object.freeze(['morning', 'evening', 'fuel', 'wash', 'fault', ...MORE_KINDS]);
/** Sent once a day for a car (the old app's rule; the database holds it too: fleet_logs_once_a_day, and fleet_logs_equipment_once for the equipment check). */
const ONCE_A_DAY = ['morning', 'evening', 'wash', 'equipment'];
/** The equipment check and the licence carry no photos, as in the old app. */
const NO_PHOTOS = ['equipment', 'licence'];
export const PHOTOS_NEEDED = 3;
const PHOTOS_MOST = 6;
export const PHOTO_MAX_BYTES = 200 * 1024;
const NOTE_MAX = 300, FAULTS_MOST = 5;
/** The kinds of fault the screen offers. Nothing hangs on the word: it is written in front of what the driver types. */
export const FAULT_TYPES = Object.freeze(['Engine', 'Brakes', 'Tyres', 'Battery', 'Lights', 'Body', 'Other']);

const NOT_DRIVER = 'Huna alama ya udereva kwenye mfumo. Uliza GMO. / You are not marked as a driver. Ask your GMO.';
const NO_CAR = 'Hakuna gari lililowekwa kwa timu yako bado. Uliza GMO. / No car has been set for your team yet. Ask your GMO.';
const BAD_REPORT = 'Funga skrini hii kisha ifungue tena. / Close this screen and open it again.';
const NEED_PHOTOS = 'Piga picha ' + PHOTOS_NEEDED + ' kwanza. / Take the ' + PHOTOS_NEEDED + ' photos first.';
const BAD_PHOTO = 'Picha haikusomeka au ni kubwa mno. Ipige tena. / A photo could not be read or is too big. Take it again.';
const NEED_KM = 'Andika kilomita za gari, namba tu. / Type the kilometres of the car, numbers only.';
const NEED_LITRES = 'Andika lita za mafuta. / Type the litres of fuel.';
const NEED_COST = 'Andika gharama kwa TZS. / Type the cost in TZS.';
const NEED_FAULT = 'Andika maelezo ya hitilafu. / Describe the fault.';
const SENT_TODAY = 'Ripoti hii imeshatumwa leo. / This report has already been sent today.';
const NEED_SIDE = 'Chagua tairi lililobadilishwa. / Choose the tyre that was changed.';
const NEED_DATE = 'Weka tarehe ya ajali. / Enter the date of the accident.';
const NEED_TIME = 'Weka saa ya ajali. / Enter the time of the accident.';
const NEED_PLACE = 'Andika mahali pa ajali. / Say where the accident happened.';
const NEED_ACTIVITY = 'Andika ulikuwa unafanya nini. / Say what you were doing.';
const NEED_TYPE = 'Andika aina ya ajali. / Say what kind of accident it was.';
const NEED_STORY = 'Eleza kilichotokea. / Describe what happened.';
const NEED_LICENCE = 'Andika namba ya leseni. / Type the licence number.';
const NEED_EXPIRY = 'Weka tarehe ya mwisho ya leseni. / Enter the date the licence expires.';
const NEED_STATUS = 'Chagua hali ya leseni. / Choose the licence status.';
const LICENCE_SENT = 'Leseni hii imeshaandikwa. / This licence has already been recorded.';
/** A number as a person types it ("45,210", "12.5"): null for anything else. */
function num_(v) {
  const s = String(v == null ? '' : v).replace(/[,\s]/g, '');
  return /^\d{1,9}(\.\d+)?$/.test(s) ? Number(s) : null;
}
/** Litres as typed: a car takes tens of litres, so a comma before one or two digits is the decimal mark ("12,5"), not the thousands mark num_ drops. */
const litres_ = v => num_(/^\s*\d{1,3},\d{1,2}\s*$/.test(String(v)) ? String(v).replace(',', '.') : v);
const text_ = (v, max = NOTE_MAX) => String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F]+/g, ' ').trim().slice(0, max) || null;
/** A real day written YYYY-MM-DD, or null. */
function dayKey_(v) {
  const s = String(v == null ? '' : v).trim(), m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toISOString().slice(0, 10) === s ? s : null;
}
/** A time of day as "HH:MM" (a phone's time box, or typed), or null. */
function clock_(v) {
  const m = /^\s*([01]?\d|2[0-3])[:.]([0-5]\d)(?::\d\d)?\s*$/.exec(String(v == null ? '' : v));
  return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : null;
}
/** The same licence number however it was spaced or cased. */
const sameNumber_ = (a, b) => String(a || '').replace(/\s+/g, '').toUpperCase() === String(b || '').replace(/\s+/g, '').toUpperCase();
/** One row's id, made from the report id and the row's place: the same report sent twice is the same ids. */
function rowId_(report, i) {
  const h = createHash('sha1').update(report + ':' + i).digest('hex');
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20, 32)].join('-');
}
/** The photos as bytes: JPEG pictures the screen made, three to six of them, each small (none for the equipment check and the licence). Refused before anything is stored. */
function photos_(kind, list) {
  if (NO_PHOTOS.includes(kind)) return [];
  if (!Array.isArray(list) || list.length < PHOTOS_NEEDED) throw bad(NEED_PHOTOS);
  if (list.length > PHOTOS_MOST) throw bad(BAD_PHOTO);
  return list.map(u => {
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(u || ''));
    const bytes = m ? Buffer.from(m[1], 'base64') : null;
    if (!bytes || bytes.length > PHOTO_MAX_BYTES || bytes.length < 4 || bytes[0] !== 0xFF || bytes[1] !== 0xD8 || bytes[2] !== 0xFF) throw bad(BAD_PHOTO);
    return bytes;
  });
}
/** The officer's own team and car: { team, car } with `car` null when none is set; throws NOT_DRIVER for anyone else. */
async function driverCar_(db, cu) {
  const id = String(cu.staff_id || '').trim();
  if (cu.is_leader || !id) throw bad(NOT_DRIVER);
  const card = await db.from('staff_registry').select('*').eq('id', id).limit(1);
  if (card.error) throw fleetError_(card.error);
  const team = driverTeamOf(card.data && card.data[0]);
  if (!team) throw bad(NOT_DRIVER);
  const v = await db.from('fleet_vehicles').select('plate, odometer').eq('team', team).eq('active', true).limit(1);
  if (v.error) throw fleetError_(v.error);
  return { team, car: (v.data && v.data[0]) || null };
}
/** What the car has sent on one day, newest last; `more` asks for the details box too (db/RUN-ME-135). */
async function dayRows_(db, plate, day, more) {
  const r = await db.from('fleet_logs').select('report, kind, at, odometer, litres, cost' + (more ? ', details' : '')).eq('plate', plate).eq('day', day).order('at', { ascending: true });
  if (r.error) throw fleetError_(r.error);
  return r.data || [];
}

/** What the driver's screen shows: the team, the car and today's reports. */
export async function fleetMine(db, cu, p, nowMs = Date.now()) {
  const day = todayKey(nowMs);
  const { team, car } = await driverCar_(db, cu);
  if (!car) return { ok: true, team, car: null, day, sent: [], note: NO_CAR };
  // the old app's other reports need db/RUN-ME-135: before it, the day is read without them and the screen offers only the first five
  let more = true;
  const [rows, licence] = await Promise.all([
    dayRows_(db, car.plate, day, true).catch(e => { if (!e || e.message !== CARS_NOTE) throw e; more = false; return dayRows_(db, car.plate, day, false); }),
    db.from('fleet_logs').select('details').eq('plate', car.plate).eq('kind', 'licence').order('at', { ascending: false }).limit(1),
  ]);
  if (more && licence.error) throw fleetError_(licence.error);
  return {
    ok: true, team, day, car: { plate: car.plate, odometer: car.odometer == null ? null : car.odometer },
    sent: rows.map(r => ({ kind: r.kind, at: r.at, odometer: r.odometer == null ? null : r.odometer,
      litres: r.litres == null ? null : Number(r.litres), cost: r.cost == null ? null : Number(r.cost), ...(r.details ? { details: mine_(r.kind, r.details) } : {}) })),
    faultTypes: FAULT_TYPES, photos: PHOTOS_NEEDED,
    ...(more ? { more: true, licence: (licence.data && licence.data[0] && licence.data[0].details) || null } : {}),
  };
}
/** What the driver's own day shows of a report's details: the few words of its line, never what the office added to it. */
function mine_(kind, d) {
  if (kind === 'tyre') return { side: d.side };
  if (kind === 'accident') return { time: d.time, location: d.location };
  if (kind === 'licence') return { number: d.number, expiry: d.expiry, status: d.status };
  return {};
}

/** The old app's accident form. What happened is the note, the rest the details; the driver is the row's own. */
function accident_(p, nowMs) {
  const date = dayKey_(p.date);
  if (!date || date > todayKey(nowMs) || date < todayKey(nowMs - 365 * 86400000)) throw bad(NEED_DATE);
  const time = clock_(p.time), location = text_(p.location, 160), activity = text_(p.activity, 160), type = text_(p.type, 80), story = text_(p.note, 1000);
  if (!time) throw bad(NEED_TIME);
  if (!location) throw bad(NEED_PLACE);
  if (!activity) throw bad(NEED_ACTIVITY);
  if (!type) throw bad(NEED_TYPE);
  if (!story) throw bad(NEED_STORY);
  return { note: story, details: { date, time, location, activity, type, cause: text_(p.cause), damage: text_(p.damage), witnesses: text_(p.witnesses),
    medical: p.medical === true, police: p.police === true } };
}

/** The figures of one report, checked. What a kind does not ask for is never stored for it. */
function figures_(kind, p, nowMs) {
  if (kind === 'morning' || kind === 'evening') {
    const km = num_(p.odometer);
    if (km === null || km > 9999999 || !Number.isInteger(km)) throw bad(NEED_KM);
    return kind === 'morning'
      ? [{ odometer: km, oil_ok: p.oilOk === true, water_ok: p.waterOk === true, tyres_ok: p.tyresOk === true, note: text_(p.note) }]
      : [{ odometer: km, note: text_(p.note) }];
  }
  if (kind === 'accident') return [accident_(p, nowMs)];
  if (kind === 'equipment') {
    const items = {};
    for (const k of Object.keys(EQUIPMENT_ITEMS)) items[k] = p[k] === true;
    return [{ note: text_(p.note), details: items }];
  }
  if (kind === 'licence') {
    const number = text_(p.number, 40), expiry = dayKey_(p.expiry), status = String(p.status || '');
    if (!number) throw bad(NEED_LICENCE);
    if (!expiry || expiry < '2000-01-01' || expiry > '2100-12-31') throw bad(NEED_EXPIRY);
    if (!Object.prototype.hasOwnProperty.call(LICENCE_STATUS, status)) throw bad(NEED_STATUS);
    return [{ details: { number, expiry, status } }];
  }
  if (kind === 'tyre') {
    const side = String(p.side || ''), cost = num_(p.cost);
    if (!Object.prototype.hasOwnProperty.call(TYRE_SIDES, side)) throw bad(NEED_SIDE);
    if (cost === null || cost <= 0 || cost > 10000000) throw bad(NEED_COST);
    return [{ cost, note: text_(p.note), details: { side } }];
  }
  if (kind === 'fuel' || kind === 'wash') {
    const cost = num_(p.cost);
    if (cost === null || cost > 10000000 || (kind === 'fuel' && cost <= 0)) throw bad(NEED_COST);
    if (kind === 'wash') return [{ cost, note: text_(p.note) }];
    const litres = litres_(p.litres);
    if (litres === null || litres <= 0 || litres > 10000) throw bad(NEED_LITRES);
    return [{ litres, cost, note: text_(p.note) }];
  }
  const list = Array.isArray(p.faults) ? p.faults.slice(0, FAULTS_MOST + 1) : [];
  if (!list.length || list.length > FAULTS_MOST) throw bad(NEED_FAULT);
  return list.map(f => {
    const type = FAULT_TYPES.includes(f && f.type) ? f.type : 'Other';
    const words = text_(f && f.description);
    if (!words) throw bad(NEED_FAULT);
    return { note: type + ' - ' + words };
  });
}

/** One report from the driver's screen, with its photos. */
export async function fleetSave(db, cu, p, nowMs = Date.now()) {
  const kind = String(p.kind || '');
  const report = String(p.report || '').toLowerCase();
  if (!FLEET_KINDS.includes(kind) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(report)) throw bad(BAD_REPORT);
  const figures = figures_(kind, p, nowMs);
  const photos = photos_(kind, p.photos);
  const day = todayKey(nowMs);
  const { team, car } = await driverCar_(db, cu);
  if (!car) throw bad(NO_CAR);
  // asking for the details box on the old app's other reports says, before any photo is stored, that db/RUN-ME-135 has not been run
  const today = await dayRows_(db, car.plate, day, MORE_KINDS.includes(kind));
  if (today.some(r => r.report === report)) return { ok: true, kind, already: true };
  if (ONCE_A_DAY.includes(kind) && today.some(r => r.kind === kind)) throw bad(SENT_TODAY);
  if (kind === 'licence') {
    // the old app refused the same licence (number, date and status) sent twice within a day
    const since = await db.from('fleet_logs').select('report, details').eq('plate', car.plate).eq('kind', 'licence').gte('at', new Date(nowMs - 86400000).toISOString());
    if (since.error) throw fleetError_(since.error);
    const d = figures[0].details;
    if ((since.data || []).some(r => r.report === report)) return { ok: true, kind, already: true };
    if ((since.data || []).some(r => r.details && sameNumber_(r.details.number, d.number) && r.details.expiry === d.expiry && r.details.status === d.status)) throw bad(LICENCE_SENT);
  }
  // the audit record says who sent what for which car; never a figure, a word or a photo
  return audited(db, { code: 'HOPE CALLS', name: cu.name, role: cu.role }, 'fleetReportSave', { team, key: car.plate, what: kind }, async () => {
    for (let i = 0; i < photos.length; i++) {
      const up = await db.storage.from(FLEET_PHOTOS).upload(day + '/' + report + '/' + (i + 1) + '.jpg', photos[i], { contentType: 'image/jpeg', upsert: true });
      if (up.error) throw fleetError_(up.error);
    }
    const at = new Date(nowMs).toISOString();
    const rows = figures.map((f, i) => ({ id: rowId_(report, i), report, kind, day, at, staff_id: String(cu.staff_id).trim(), driver: cu.name,
      plate: car.plate, team, photos: photos.length, ...f }));
    const put = await db.from('fleet_logs').insert(rows);
    if (put.error) {
      if (String(put.error.code) !== '23505') throw fleetError_(put.error);
      // two sends of one report at the same moment: the other one wrote it. Anything else that collided is the day's one report already there.
      const same = await db.from('fleet_logs').select('id').eq('report', report).limit(1);
      if (!same.error && same.data && same.data.length) return { ok: true, kind, already: true };
      throw bad(SENT_TODAY);
    }
    if (kind === 'evening') {
      // the car's kilometres follow the evening report, as in the old app; a failure here never fails the report that is already saved
      await db.from('fleet_vehicles').update({ odometer: figures[0].odometer, updated_by: cu.name, updated_at: at }).eq('plate', car.plate);
    }
    return { ok: true, kind, already: false };
  });
}
