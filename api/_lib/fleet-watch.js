/* THE CARS, TO LOOK AT (handbook Part 280).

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
import { FLEET_NOTE, FLEET_PHOTOS, fleetMissing_, driverTeamOf } from './fleet.js';
import { todayKey } from './time.js';

/** How far back a look may go, today included: the same 31 days everywhere in this file and on the phone. */
export const WATCH_DAYS = 31;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NOT_YOURS = 'Ripoti hii si ya timu zako. / That report is not one of your teams\'.';
const NO_PHOTO = 'Picha haikupatikana. / The photo could not be found.';

const bad = msg => { const e = new Error(msg); e.status = 400; return e; };
function fleetError_(error) {
  if (fleetMissing_(error)) return bad(FLEET_NOTE);
  return new Error((error && error.message) || String(error));
}
async function rows_(make) {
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

const num_ = v => (v == null || v === '' ? null : Number(v));

/** The rows of one report (a fault report is a row for each fault) as one entry, oldest report first. */
function reportsOf_(logs) {
  const byReport = new Map();
  for (const l of logs) {
    let r = byReport.get(l.report);
    if (!r) {
      r = { report: l.report, kind: l.kind, at: l.at, by: l.driver || '', odometer: num_(l.odometer), litres: num_(l.litres), cost: num_(l.cost), photos: Number(l.photos) || 0, notes: [] };
      if (l.kind === 'morning') r.checks = { oil: l.oil_ok === true, water: l.water_ok === true, tyres: l.tyres_ok === true };
      byReport.set(l.report, r);
    }
    if (l.note) r.notes.push(String(l.note));
  }
  return [...byReport.values()].sort((a, b) => String(a.at).localeCompare(String(b.at)));
}

/** What the supervisor's screen shows for one day. */
export async function fleetWatch(db, teams, p, nowMs = Date.now()) {
  const today = todayKey(nowMs), day = watchDay_(p && p.day, nowMs);
  const list = teams ? teamMatchList(teams) : null;
  const mine = q => (list ? q.in('team', list) : q);
  const [cars, logs] = await Promise.all([
    rows_(() => mine(db.from('fleet_vehicles').select('plate, team, odometer').eq('active', true)).order('plate', { ascending: true })),
    rows_(() => mine(db.from('fleet_logs').select('report, kind, at, odometer, oil_ok, water_ok, tyres_ok, litres, cost, note, photos, driver, plate, team').eq('day', day)).order('at', { ascending: true }).order('id', { ascending: true })),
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
  return {
    ok: true, day, today, days: WATCH_DAYS,
    cars: all.map(c => ({
      plate: c.plate, team: c.team || '', odometer: c.odometer == null ? null : c.odometer, ...(c.earlier ? { earlier: true } : {}),
      driver: c.earlier ? null : (driverByTeam.get(c.team) || null),
      sent: reportsOf_(byPlate.get(c.plate) || []),
    })).sort((a, b) => a.team.localeCompare(b.team) || a.plate.localeCompare(b.plate)),
  };
}

/** One photo of one report, for a report of the person's own teams. */
export async function fleetPhoto(db, teams, p) {
  const report = String((p && p.report) || '').toLowerCase(), n = Number(p && p.n);
  if (!UUID.test(report) || !Number.isInteger(n) || n < 1 || n > 6) throw bad(NO_PHOTO);
  const found = await db.from('fleet_logs').select('day, team, photos').eq('report', report).limit(1);
  if (found.error) throw fleetError_(found.error);
  const row = found.data && found.data[0];
  if (!row || (teams && !teamMatchList(teams).includes(row.team))) throw bad(NOT_YOURS);
  if (n > (Number(row.photos) || 0)) throw bad(NO_PHOTO);
  const got = await db.storage.from(FLEET_PHOTOS).download(String(row.day).slice(0, 10) + '/' + report + '/' + n + '.jpg');
  if (got.error || !got.data) throw bad(NO_PHOTO);
  return { ok: true, n, dataUrl: 'data:image/jpeg;base64,' + Buffer.from(await got.data.arrayBuffer()).toString('base64') };
}
