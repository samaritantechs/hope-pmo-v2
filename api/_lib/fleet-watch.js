/* THE CARS, TO LOOK AT (handbook Part 281).

     "But as admin I should see that gateway too.. or we should have it at role access so that I allow those who aren't drivers who can have it. For supervisory purposes"
                                                                                                                                  -- the owner, 22 Dec 2026

   WHAT IT IS. The server side of the car button for somebody who does not drive: each car of their teams, who drives it, what it sent on a day (today, or one of the 30 before)
   and the photos of a report, one at a time. NOTHING IS WRITTEN HERE: only a driver sends (fleet-phone.js).

   WHO ASKS is decided by the call door (call-core.js: a leader's handset whose code or role holds the Fleet tick, or the admin), which hands this file the teams that
   person may see (their access code's teams as it reads now; null = every team). Nothing a phone sends chooses a team: the cars and reports are read for those teams
   at the database, and a photo is given only for a report of one of them.

   WHAT IT COSTS (CLAUDE.md section 1): nothing on /api/upload, a sync, a list or the bell, and nothing on the start. A look is three reads (the cars, the day's reports,
   their drivers); a photo is one read and one download from the private bucket. This file is loaded only when one of the two functions is called. */
import { fetchAll } from './supabase.js';
import { teamMatchList } from './snapshots.js';
import { FLEET_NOTE, FLEET_PHOTOS, fleetMissing_, driverTeamOf, faultParts, CARS_NOTE, carsMissing_, faultStatusOf, MORE_KINDS,
  FLEET_PARTS, PHONE_PARTS, partOfKind, kindsOfParts, readsEveryKind, NOT_YOUR_PART } from './fleet.js';
import { todayKey, calendarRange } from './time.js';
import { teamsZoned } from './zone.js';

/** How far back a look may go, today included: the same 31 days everywhere in this file and on the phone. */
export const WATCH_DAYS = 31;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NOT_YOURS = 'Ripoti hii si ya timu zako. / That report is not one of your teams\'.';
const NO_PHOTO = 'Picha haikupatikana. / The photo could not be found.';

export const bad = msg => { const e = new Error(msg); e.status = 400; return e; };
export function fleetError_(error) {
  if (carsMissing_(error)) return bad(CARS_NOTE);      // asked first: a column of fleet_logs that is not there also names fleet_logs
  if (fleetMissing_(error)) return bad(FLEET_NOTE);
  return new Error((error && error.message) || String(error));
}
export async function rows_(make) {
  try { return await fetchAll(make); }
  catch (e) { throw fleetError_(e); }
}

/** The day asked for, held inside the window; today for anything else. */
export function watchDay_(asked, nowMs) {
  const today = todayKey(nowMs);
  const first = todayKey(nowMs - (WATCH_DAYS - 1) * 86400000);
  const d = String(asked == null ? '' : asked);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= first && d <= today ? d : today;
}

export const num_ = v => (v == null || v === '' ? null : Number(v));

/** The rows of one report (a fault report is a row for each fault) as one entry, oldest report first. */
function reportsOf_(logs) {
  const byReport = new Map();
  for (const l of logs) {
    let r = byReport.get(l.report);
    if (!r) {
      r = { report: l.report, kind: l.kind, at: l.at, by: l.driver || '', odometer: num_(l.odometer), litres: num_(l.litres), cost: num_(l.cost), photos: Number(l.photos) || 0, notes: [] };
      if (l.kind === 'morning') r.checks = { oil: l.oil_ok === true, water: l.water_ok === true, tyres: l.tyres_ok === true };
      if (l.details) r.details = l.details;
      byReport.set(l.report, r);
    }
    if (l.note) r.notes.push(String(l.note));
  }
  return [...byReport.values()].sort((a, b) => String(a.at).localeCompare(String(b.at)));
}

/** What the supervisor's screen shows for one day. `parts` (fleet.js) are the parts of the cars the person holds: the reports are read for those kinds only, at the
    database; the cars and their drivers are the frame of every view, and the odometer is the kilometres' part. */
export async function fleetWatch(db, teams, p, nowMs = Date.now(), parts = FLEET_PARTS) {
  const today = todayKey(nowMs), day = watchDay_(p && p.day, nowMs);
  const list = teams ? teamMatchList(teams) : null;
  const mine = q => (list ? q.in('team', list) : q);
  const cols = 'report, kind, at, odometer, oil_ok, water_ok, tyres_ok, litres, cost, note, photos, driver, plate, team';
  const kinds = kindsOfParts(parts), only = readsEveryKind(parts) ? null : kinds;
  const dayOf = c => !kinds.length ? Promise.resolve([])
    : rows_(() => { const q = mine(db.from('fleet_logs').select(c).eq('day', day)); return (only ? q.in('kind', only) : q).order('at', { ascending: true }).order('id', { ascending: true }); });
  const [cars, logs] = await Promise.all([
    rows_(() => mine(db.from('fleet_vehicles').select('plate, team, odometer').eq('active', true)).order('plate', { ascending: true })),
    // the details of a tyre, accident, equipment or licence report are db/RUN-ME-135's: before it, the day is read without them
    dayOf(cols + ', details').catch(e => { if (!e || e.message !== CARS_NOTE) throw e; return dayOf(cols); }),
  ]);
  // a plate that sent something that day and is not the team's car any more is still shown, so that a report is never hidden by a later change of car
  const active = new Set(cars.map(c => c.plate));
  const earlier = new Map();
  for (const l of logs) if (!active.has(l.plate) && !earlier.has(l.plate)) earlier.set(l.plate, { plate: l.plate, team: l.team, odometer: null, earlier: true });
  const all = cars.concat([...earlier.values()]);
  const carTeams = [...new Set(all.map(c => c.team).filter(Boolean))];
  const drivers = carTeams.length
    ? await rows_(() => db.from('staff_registry').select('id, name, driver_of, status').in('driver_of', carTeams).order('id', { ascending: true }))
    : [];
  const driverByTeam = new Map();
  for (const card of drivers) { const t = driverTeamOf(card); if (t) driverByTeam.set(t, card.name || ''); }
  const byPlate = new Map();
  for (const l of logs) { if (!byPlate.has(l.plate)) byPlate.set(l.plate, []); byPlate.get(l.plate).push(l); }
  const km = parts.includes('km');
  return {
    ok: true, day, today, days: WATCH_DAYS, parts: PHONE_PARTS.filter(x => parts.includes(x)),
    cars: all.map(c => ({
      plate: c.plate, team: c.team || '', odometer: !km || c.odometer == null ? null : c.odometer, ...(c.earlier ? { earlier: true } : {}),
      driver: c.earlier ? null : (driverByTeam.get(c.team) || null),
      sent: reportsOf_(byPlate.get(c.plate) || []),
    })).sort((a, b) => a.team.localeCompare(b.team) || a.plate.localeCompare(b.plate)),
  };
}

/** The zone of a team by Teams & Staff (its own ZONE cell, else its GMO's one zone), as a function of the team's name. */
export function zoneReader(teamRows) {
  const zones = new Map();
  for (const t of teamsZoned(teamRows)) zones.set(String((t && t.team) || '').trim().toUpperCase(), String((t && t.zone) || '').trim().toUpperCase());
  return team => zones.get(String(team || '').trim().toUpperCase()) || '';
}

/* The columns a report is read with; the second list holds what db/RUN-ME-135 added. */
export const REPORT_COLS = 'id, report, kind, day, at, odometer, oil_ok, water_ok, tyres_ok, litres, cost, note, photos, driver, plate, team';
export const REPAIR_COLS = REPORT_COLS + ', status, repair_cost, closed_by, closed_at, details';

/** One report row as the computer's screen shows it. `repairs` is true when db/RUN-ME-135 has been run: only then does a fault carry how it stands. */
export function reportRow(l, zoneOf, repairs) {
  const morning = l.kind === 'morning', parts = l.kind === 'fault' ? faultParts(l.note) : { fault: '', words: String(l.note || '') };
  const row = {
    report: l.report, kind: l.kind, at: l.at, plate: l.plate, team: l.team || '', zone: zoneOf(l.team), driver: l.driver || '',
    odometer: num_(l.odometer), litres: num_(l.litres), cost: num_(l.cost),
    oil: morning ? l.oil_ok === true : null, water: morning ? l.water_ok === true : null, tyres: morning ? l.tyres_ok === true : null,
    fault: parts.fault, note: parts.words, photos: Number(l.photos) || 0,
  };
  if (repairs && l.kind === 'fault') Object.assign(row, { id: l.id, status: faultStatusOf(l.status), repairCost: num_(l.repair_cost), closedBy: l.closed_by || '', closedAt: l.closed_at || null });
  if (repairs && MORE_KINDS.includes(l.kind)) row.details = l.details || {};
  // what the office added to an accident: its repair cost (the corrective action and who paid are in the details)
  if (repairs && l.kind === 'accident') Object.assign(row, { id: l.id, repairCost: num_(l.repair_cost) });
  return row;
}

/* THE SAME LOOK ON THE COMPUTER (handbook Part 283): the portal's Magari / Cars screen, over two dates (yesterday and today unless chosen, at most WATCH_DAYS long). It answers the
   cars with what each did in those days, and every report as one row (a fault report is a row for each fault), newest first; the photos are asked one at a time (fleetPhoto). The
   zone is Teams & Staff's (teamsZoned), read off the rows the portal's door already read. WHAT IT COSTS: nothing on /api/upload, /api/call or the start; a look is three reads
   (the cars, the days' reports, their drivers), paged by the thousand; it writes nothing. */
const EMPTY_TOTALS = Object.freeze({ cars: 0, noDriver: 0, reports: 0, litres: 0, fuelCost: 0, washCost: 0, washes: 0, faults: 0, open: 0, repairCost: 0, tyres: 0, tyreCost: 0, accidents: 0 });
export const round2 = v => Math.round(v * 100) / 100;

export async function fleetBoard(db, teams, teamRows, p, nowMs = Date.now(), parts = FLEET_PARTS) {
  const win = calendarRange(p, nowMs, WATCH_DAYS);
  const head = { ok: true, ready: true, from: win.from, to: win.to, swapped: win.swapped, capped: win.capped, days: WATCH_DAYS, parts: FLEET_PARTS.filter(x => parts.includes(x)) };
  const list = teams ? teamMatchList(teams) : null;
  const mine = q => (list ? q.in('team', list) : q);
  let cars, logs, drivers, repairs = true;
  // only the parts the person holds are read: the list of cars for `cars`, the reports of their kinds for the rest (handbook Part 290)
  const has = x => parts.includes(x), kinds = kindsOfParts(parts), only = readsEveryKind(parts) ? null : kinds;
  const logsWith = cols => !kinds.length ? Promise.resolve([])
    : rows_(() => { const q = mine(db.from('fleet_logs').select(cols).gte('day', win.from).lte('day', win.to));
      return (only ? q.in('kind', only) : q).order('day', { ascending: false }).order('at', { ascending: false }).order('id', { ascending: true }); });
  try {
    [cars, logs] = await Promise.all([
      !has('cars') ? Promise.resolve([]) : rows_(() => mine(db.from('fleet_vehicles').select('plate, team, odometer').eq('active', true)).order('plate', { ascending: true })),
      // before db/RUN-ME-135 the repair columns are not there: the reports are read without them, and the screen says which file
      logsWith(REPAIR_COLS).catch(e => { if (!e || e.message !== CARS_NOTE) throw e; repairs = false; return logsWith(REPORT_COLS); }),
    ]);
    // a plate that sent something in these days and is not a team's car any more is still shown, so that a report is never hidden by a later change of car
    const active = new Set(cars.map(c => c.plate));
    const earlier = new Map();
    for (const l of logs) if (has('cars') && !active.has(l.plate) && !earlier.has(l.plate)) earlier.set(l.plate, { plate: l.plate, team: l.team, odometer: null, earlier: true });
    cars = cars.concat([...earlier.values()]);
    const carTeams = [...new Set(cars.map(c => c.team).filter(Boolean))];
    drivers = carTeams.length ? await rows_(() => db.from('staff_registry').select('id, name, driver_of, status').in('driver_of', carTeams).order('id', { ascending: true })) : [];
  } catch (e) {
    if (e && e.message === FLEET_NOTE) return { ...head, ready: false, note: FLEET_NOTE, cars: [], rows: [], totals: { ...EMPTY_TOTALS } };
    throw e;
  }
  const driverByTeam = new Map();
  for (const card of drivers) { const t = driverTeamOf(card); if (t) driverByTeam.set(t, card.name || ''); }
  const zoneOf = zoneReader(teamRows);

  const did = new Map();
  const totals = { ...EMPTY_TOTALS };
  const reports = new Set();
  const rows = logs.map(l => {
    let d = did.get(l.plate);
    if (!d) { d = { morning: 0, evening: 0, litres: 0, fuelCost: 0, washCost: 0, faults: 0, open: 0, repairCost: 0, last: null }; did.set(l.plate, d); }
    if (!d.last || String(l.at) > String(d.last)) d.last = l.at;
    reports.add(l.report);
    const litres = num_(l.litres), cost = num_(l.cost);
    if (l.kind === 'morning' || l.kind === 'evening') d[l.kind]++;
    else if (l.kind === 'fuel') { d.litres += litres || 0; d.fuelCost += cost || 0; totals.litres += litres || 0; totals.fuelCost += cost || 0; }
    else if (l.kind === 'wash') { d.washCost += cost || 0; totals.washCost += cost || 0; totals.washes++; }
    else if (l.kind === 'tyre') { totals.tyres++; totals.tyreCost += cost || 0; }
    else if (l.kind === 'accident') totals.accidents++;
    else if (l.kind === 'fault') {
      d.faults++; totals.faults++;
      // what was repaired counts its money once it is closed: a figure on a fault still at the garage is a quote
      if (repairs && faultStatusOf(l.status) !== 'fixed') { d.open++; totals.open++; }
      else if (repairs) { const c = num_(l.repair_cost) || 0; d.repairCost += c; totals.repairCost += c; }
    }
    return reportRow(l, zoneOf, repairs);
  });
  const carRows = cars.map(c => {
    const d = did.get(c.plate) || { morning: 0, evening: 0, litres: 0, fuelCost: 0, washCost: 0, faults: 0, open: 0, repairCost: 0, last: null };
    return {
      plate: c.plate, team: c.team || '', zone: zoneOf(c.team), ...(c.earlier ? { earlier: true } : {}),
      driver: c.earlier ? null : (driverByTeam.get(c.team) || null), last: d.last,
      // a figure of a part not held is not sent at all: a nought would read as "none"
      ...(has('km') ? { odometer: num_(c.odometer), morning: d.morning, evening: d.evening } : {}),
      ...(has('fuel') ? { litres: round2(d.litres), fuelCost: round2(d.fuelCost) } : {}),
      ...(has('wash') ? { washCost: round2(d.washCost) } : {}),
      ...(has('fault') ? { faults: d.faults, ...(repairs ? { open: d.open, repairCost: round2(d.repairCost) } : {}) } : {}),
    };
  }).sort((a, b) => a.team.localeCompare(b.team) || a.plate.localeCompare(b.plate));
  totals.cars = carRows.filter(c => !c.earlier).length;
  totals.noDriver = carRows.filter(c => !c.earlier && !c.driver).length;
  totals.reports = reports.size;
  for (const k of ['litres', 'fuelCost', 'washCost', 'repairCost', 'tyreCost']) totals[k] = round2(totals[k]);
  return { ...head, repairs, ...(repairs ? {} : { repairNote: CARS_NOTE }), cars: carRows, rows, totals };
}

/** One photo of one report, for a report of the person's own teams and of a part they hold (a fault's pictures open for the faults and for the faults not repaired). */
export async function fleetPhoto(db, teams, p, parts = FLEET_PARTS) {
  const report = String((p && p.report) || '').toLowerCase(), n = Number(p && p.n);
  if (!UUID.test(report) || !Number.isInteger(n) || n < 1 || n > 6) throw bad(NO_PHOTO);
  const found = await db.from('fleet_logs').select('day, team, photos, kind').eq('report', report).limit(1);
  if (found.error) throw fleetError_(found.error);
  const row = found.data && found.data[0];
  if (!row || (teams && !teamMatchList(teams).includes(row.team))) throw bad(NOT_YOURS);
  if (!parts.includes(partOfKind(row.kind)) && !(row.kind === 'fault' && parts.includes('open'))) throw bad(NOT_YOUR_PART);
  if (n > (Number(row.photos) || 0)) throw bad(NO_PHOTO);
  const got = await db.storage.from(FLEET_PHOTOS).download(String(row.day).slice(0, 10) + '/' + report + '/' + n + '.jpg');
  if (got.error || !got.data) throw bad(NO_PHOTO);
  return { ok: true, n, dataUrl: 'data:image/jpeg;base64,' + Buffer.from(await got.data.arrayBuffer()).toString('base64') };
}
