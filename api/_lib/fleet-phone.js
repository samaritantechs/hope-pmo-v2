/* THE DRIVER'S SCREEN ON THE PHONE (item 9 of the 12 Dec 2026 tasking, second step; handbook Part 278).

     "so the current switch cycle is of system now we add a car icon one that will only appear on driver roles"          -- the owner, 12 Dec 2026
     "So drivers are field officers - the difference with field officers marked as drivers is the access theyll be autogranted into the fleet mantainance
      build in the future" ... "So role shouldn't change in db"                                                          -- the owner, 22 Dec 2026

   WHAT IT IS. The server side of the car button: what the driver's screen shows (their team's car and what it has sent today) and one report at a time with
   its photos: morning and evening kilometres, fuel, car wash, faults. These are the old fleet app's own reports (docs/reference/fleet-legacy-Code.gs): three
   photos each, and the kilometres and the car wash once a day. THE DRIVER'S MARK ON THEIR OWN STAFF CARD IS THE ACCESS: no role, no box to tick.

   WHO IS ASKING is the officer the handset is registered to (call-core.js), found on the staff register by the staff ID their registration carries. The car is
   the team's one active car (the portal sets it when the driver is chosen). Nothing a phone sends chooses the car, the team or the name.

   A REPORT IS SENT ONCE, HOWEVER OFTEN IT IS PRESSED. The screen makes one report id for one form; the rows' ids are made from it, so a second send of the
   same report (a lost answer, a double press, a retry on a slow line) finds it and writes nothing new. The photos go to the private bucket fleet-photos under
   the day and the report id, before the rows, so that a row always has its photos.

   WHAT IT COSTS (CLAUDE.md section 1): nothing on /api/upload, a sync, a list or the bell. The boot already reads the officer's own staff card: it now also
   says whether they drive. This file is loaded only when one of the two functions is called. */
import { createHash } from 'node:crypto';
import { FLEET_NOTE, FLEET_PHOTOS, fleetMissing_, driverTeamOf } from './fleet.js';
import { audited } from './audit.js';
import { todayKey } from './time.js';

export const FLEET_KINDS = Object.freeze(['morning', 'evening', 'fuel', 'wash', 'fault']);
/** Sent once a day for a car (the old app's rule; the database holds it too: fleet_logs_once_a_day). */
const ONCE_A_DAY = ['morning', 'evening', 'wash'];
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

const bad = msg => { const e = new Error(msg); e.status = 400; return e; };
/** A number as a person types it ("45,210", "12.5"): null for anything else. */
function num_(v) {
  const s = String(v == null ? '' : v).replace(/[,\s]/g, '');
  return /^\d{1,9}(\.\d+)?$/.test(s) ? Number(s) : null;
}
/** Litres as typed: a car takes tens of litres, so a comma before one or two digits is the decimal mark ("12,5"), not the thousands mark num_ drops. */
const litres_ = v => num_(/^\s*\d{1,3},\d{1,2}\s*$/.test(String(v)) ? String(v).replace(',', '.') : v);
const text_ = (v, max = NOTE_MAX) => String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F]+/g, ' ').trim().slice(0, max) || null;
/** One row's id, made from the report id and the row's place: the same report sent twice is the same ids. */
function rowId_(report, i) {
  const h = createHash('sha1').update(report + ':' + i).digest('hex');
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20, 32)].join('-');
}
/** The photos as bytes: JPEG pictures the screen made, three to six of them, each small. Refused before anything is stored. */
function photos_(list) {
  if (!Array.isArray(list) || list.length < PHOTOS_NEEDED) throw bad(NEED_PHOTOS);
  if (list.length > PHOTOS_MOST) throw bad(BAD_PHOTO);
  return list.map(u => {
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(u || ''));
    const bytes = m ? Buffer.from(m[1], 'base64') : null;
    if (!bytes || bytes.length > PHOTO_MAX_BYTES || bytes.length < 4 || bytes[0] !== 0xFF || bytes[1] !== 0xD8 || bytes[2] !== 0xFF) throw bad(BAD_PHOTO);
    return bytes;
  });
}
/** A database or storage error: the file not being run is said in words, anything else is thrown as it came. */
function fleetError_(error) {
  if (fleetMissing_(error)) return bad(FLEET_NOTE);
  return new Error(error.message || String(error));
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
/** What the car has sent on one day, newest last. */
async function dayRows_(db, plate, day) {
  const r = await db.from('fleet_logs').select('report, kind, at, odometer, litres, cost').eq('plate', plate).eq('day', day).order('at', { ascending: true });
  if (r.error) throw fleetError_(r.error);
  return r.data || [];
}

/** What the driver's screen shows: the team, the car and today's reports. */
export async function fleetMine(db, cu, p, nowMs = Date.now()) {
  const day = todayKey(nowMs);
  const { team, car } = await driverCar_(db, cu);
  if (!car) return { ok: true, team, car: null, day, sent: [], note: NO_CAR };
  const rows = await dayRows_(db, car.plate, day);
  return {
    ok: true, team, day, car: { plate: car.plate, odometer: car.odometer == null ? null : car.odometer },
    sent: rows.map(r => ({ kind: r.kind, at: r.at, odometer: r.odometer == null ? null : r.odometer,
      litres: r.litres == null ? null : Number(r.litres), cost: r.cost == null ? null : Number(r.cost) })),
    faultTypes: FAULT_TYPES, photos: PHOTOS_NEEDED,
  };
}

/** The figures of one report, checked. What a kind does not ask for is never stored for it. */
function figures_(kind, p) {
  if (kind === 'morning' || kind === 'evening') {
    const km = num_(p.odometer);
    if (km === null || km > 9999999 || !Number.isInteger(km)) throw bad(NEED_KM);
    return kind === 'morning'
      ? [{ odometer: km, oil_ok: p.oilOk === true, water_ok: p.waterOk === true, tyres_ok: p.tyresOk === true, note: text_(p.note) }]
      : [{ odometer: km, note: text_(p.note) }];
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
  const figures = figures_(kind, p);
  const photos = photos_(p.photos);
  const day = todayKey(nowMs);
  const { team, car } = await driverCar_(db, cu);
  if (!car) throw bad(NO_CAR);
  const today = await dayRows_(db, car.plate, day);
  if (today.some(r => r.report === report)) return { ok: true, kind, already: true };
  if (ONCE_A_DAY.includes(kind) && today.some(r => r.kind === kind)) throw bad(SENT_TODAY);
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
