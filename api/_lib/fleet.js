/* THE DRIVERS AND THEIR CARS (item 9 of the 12 Dec 2026 tasking; handbook Part 277).

     "GMO assigns a driver per team (HR tab)" ... "START WITH THE SYSTEM ISSUES then finish with the drivers switch for those selected as drivers as I had my
     loan app switch"                                                                                                  -- the owner, 12 Dec 2026

   A driver is a Field Officer with `driver_of` on their own staff card: the team they drive for (db/RUN-ME-132). The team's car is a row of fleet_vehicles named by
   its plate. Here is what the portal's assignment and the phone's driver window share, so that there is one definition of a plate and of "the file has not been run". */

/* THE PARTS OF THE CARS, EACH WITH ITS OWN TICK (handbook Part 290).

     "as the widgets or navs in magari - ill allow different roles per access"                                        -- the owner, 22 Dec 2026

   One part for each menu of the cars, on the phone and on the computer: the list of cars and their drivers, each kind of report, the faults not repaired and the fuel
   cards (those two are the computer's alone). The tick `fleet` is every part; `fleet_<part>` is that part alone, and a role may hold several. The admin, and a view-only
   code (which reads everything), hold every part. A driver's own screen is NOT gated by any of this: the mark on their staff card is the access ("they'll be
   autogranted"). The ONE definition: the portal's gate and answers, the phone's watcher screen and the photo downloads ask it, so a part that is not ticked never
   leaves the server. */
export const FLEET_PARTS = Object.freeze(['cars', 'km', 'fuel', 'wash', 'fault', 'open', 'cards', 'tyre', 'accident', 'equipment', 'licence']);
export const PHONE_PARTS = Object.freeze(FLEET_PARTS.filter(p => p !== 'open' && p !== 'cards'));
export const FLEET_PART_TABS = Object.freeze(FLEET_PARTS.map(p => 'fleet_' + p));
export const FLEET_ANY_TAB = Object.freeze(['fleet', ...FLEET_PART_TABS]);
/** The parts a set of ticks opens; `everything` is the admin and the view-only reader. */
export function fleetPartsOf(tabs, everything) {
  const have = new Set(tabs || []);
  return FLEET_PARTS.filter(p => everything || have.has('fleet') || have.has('fleet_' + p));
}
/** The part a kind of report belongs to: the morning's and the evening's kilometres are one. */
export const partOfKind = kind => (kind === 'morning' || kind === 'evening' ? 'km' : String(kind || ''));
const KINDS_OF_PART = Object.freeze({ km: ['morning', 'evening'], fuel: ['fuel'], wash: ['wash'], fault: ['fault'], tyre: ['tyre'], accident: ['accident'], equipment: ['equipment'], licence: ['licence'] });
/** Every kind of report the given parts read (the faults not repaired and the fuel cards have their own answers). */
export const kindsOfParts = parts => (parts || []).flatMap(p => KINDS_OF_PART[p] || []);
/** True when parts read every kind: then the reports are read as they always were, with no filter by kind. */
export const readsEveryKind = parts => kindsOfParts(parts).length === Object.values(KINDS_OF_PART).flat().length;
export const NOT_YOUR_PART = 'Huna alama ya sehemu hii ya magari. Uliza Admin. / You do not have the tick for this part of the cars. Ask the Admin.';

export const FLEET_FILE = 'db/RUN-ME-132-drivers-and-cars.sql';
export const FLEET_PHOTOS = 'fleet-photos';
export const FLEET_NOTE = 'Madereva na magari yanasubiri admin aendeshe ' + FLEET_FILE + '. / Drivers and cars wait for the admin to run ' + FLEET_FILE + '.';

/** THE DRIVER'S TEAM, off their own staff card: the team they drive for, and none for a card that is switched off (a driver who left is no driver). */
export const driverTeamOf = card => (card && card.driver_of && String(card.status || '').trim().toUpperCase() !== 'INACTIVE') ? String(card.driver_of) : '';

/** The kinds of fault a driver chooses from, in both languages (the phone's buttons, public/mod/fleetdriver.js, hold the same words: a test holds the two equal). A fault is kept as
    "Tyres - what the driver typed" (fleet-phone.js). */
export const FAULT_LABELS = Object.freeze({ Engine: 'Injini / Engine', Brakes: 'Breki / Brakes', Tyres: 'Matairi / Tyres', Battery: 'Betri / Battery',
  Lights: 'Taa na umeme / Lights', Body: 'Bodi / Body', Other: 'Nyingine / Other' });
/** A fault's kept note as its two parts: the kind in both languages ('' when the note names none) and the words. */
export function faultParts(note) {
  const s = String(note == null ? '' : note), at = s.indexOf(' - '), key = at > 0 ? s.slice(0, at) : '';
  return Object.prototype.hasOwnProperty.call(FAULT_LABELS, key) ? { fault: FAULT_LABELS[key], words: s.slice(at + 3) } : { fault: '', words: s };
}

/** True when an error says the file has not been run: its column, one of its two tables or its photo bucket is not there. */
export const fleetMissing_ = e => /driver_of|fleet_vehicles|fleet_logs|fleet-photos|bucket not found/i.test(String((e && e.message) || e || ''));

/* THE REST OF THE CAR RECORDS (handbook Part 285): a fault's repair status and cost, and each team's fuel card (db/RUN-ME-135). */
export const CARS_FILE = 'db/RUN-ME-135-car-records.sql';
export const CARS_NOTE = 'Inasubiri admin aendeshe ' + CARS_FILE + '. / This waits for the admin to run ' + CARS_FILE + '.';
/** True when an error says that file has not been run: one of its columns, its table or its function is not there. Ask this BEFORE fleetMissing_, whose words a column of fleet_logs also holds. */
export const carsMissing_ = e => /fleet_fuel_cards|fleet_card_spend|column [^ ]*(details|status|repair_cost|closed_by|closed_at)[^ ]*( of relation [^ ]+)? does not exist|Could not find the '(details|status|repair_cost|closed_by|closed_at)' column/i
  .test(String((e && e.message) || e || ''));
/** How a fault stands, in the old app's three words. A row with none is pending. */
export const FAULT_STATUS = Object.freeze({ pending: 'Inasubiri / Pending', garage: 'Inahitaji gereji / Needs garage', fixed: 'Imerekebishwa / Resolved' });
export const faultStatusOf = v => (Object.prototype.hasOwnProperty.call(FAULT_STATUS, v) ? v : 'pending');

/* THE DRIVERS' OTHER REPORTS (handbook Part 286): the old fleet app's tyre exchange, accident, equipment check and licence record. What each asks is kept in the row's `details` box,
   which db/RUN-ME-135 added. The phone's words for them (public/mod/fleetdriver.js) and the computer's (public/mod/fleet.js) are held equal to these by a test. */
export const MORE_KINDS = Object.freeze(['tyre', 'accident', 'equipment', 'licence']);
export const TYRE_SIDES = Object.freeze({ FL: 'Mbele kushoto / Front left', FR: 'Mbele kulia / Front right', RL: 'Nyuma kushoto / Rear left', RR: 'Nyuma kulia / Rear right' });
export const EQUIPMENT_ITEMS = Object.freeze({ spareTyre: 'Spare tyre ipo / Spare tyre', wheelSpanner: 'Spana ya gurudumu / Wheel spanner', triangle: 'Triangle', fireExtinguisher: 'Kizima moto / Fire extinguisher' });
export const LICENCE_STATUS = Object.freeze({ valid: 'Halali / Valid', expiring: 'Inakaribia kuisha / Expiring', expired: 'Imeisha / Expired' });
/** A licence ending within this many days is listed first and marked. */
export const LICENCE_SOON_DAYS = 30;

/** A plate as one key, capitals and digits only, so that "T 123 abc" and "T123ABC" are one car. Null unless it is 4 to 12 of them with a letter and a digit. */
export function plateKey(v) {
  const s = String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.length >= 4 && s.length <= 12 && /\d/.test(s) && /[A-Z]/.test(s) ? s : null;
}
