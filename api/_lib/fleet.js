/* THE DRIVERS AND THEIR CARS (item 9 of the 12 Dec 2026 tasking; handbook Part 277).

     "GMO assigns a driver per team (HR tab)" ... "START WITH THE SYSTEM ISSUES then finish with the drivers switch for those selected as drivers as I had my
     loan app switch"                                                                                                  -- the owner, 12 Dec 2026

   A driver is a Field Officer with `driver_of` on their own staff card: the team they drive for (db/RUN-ME-132). The team's car is a row of fleet_vehicles named by
   its plate. Here is what the portal's assignment and the phone's driver window share, so that there is one definition of a plate and of "the file has not been run". */

export const FLEET_FILE = 'db/RUN-ME-132-drivers-and-cars.sql';
export const FLEET_PHOTOS = 'fleet-photos';
export const FLEET_NOTE = 'Madereva na magari yanasubiri admin aendeshe ' + FLEET_FILE + '. / Drivers and cars wait for the admin to run ' + FLEET_FILE + '.';

/** THE DRIVER'S TEAM, off their own staff card: the team they drive for, and none for a card that is switched off (a driver who left is no driver). */
export const driverTeamOf = card => (card && card.driver_of && String(card.status || '').trim().toUpperCase() !== 'INACTIVE') ? String(card.driver_of) : '';

/** True when an error says the file has not been run: its column, one of its two tables or its photo bucket is not there. */
export const fleetMissing_ = e => /driver_of|fleet_vehicles|fleet_logs|fleet-photos|bucket not found/i.test(String((e && e.message) || e || ''));

/** A plate as one key, capitals and digits only, so that "T 123 abc" and "T123ABC" are one car. Null unless it is 4 to 12 of them with a letter and a digit. */
export function plateKey(v) {
  const s = String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.length >= 4 && s.length <= 12 && /\d/.test(s) && /[A-Z]/.test(s) ? s : null;
}
