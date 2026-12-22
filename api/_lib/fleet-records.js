/* THE REST OF THE CAR RECORDS ON THE COMPUTER (handbook Part 284; db/RUN-ME-135).

   The old fleet app marked each fault pending, needs garage or resolved, kept what the garage charged, and held a fuel card for each team whose balance every fuel
   report was taken off. Here: the faults not resolved yet whenever they were reported, a fault's status and cost, and the fuel cards. LOOKING is the Fleet tick's (and
   the admin's); CHANGING a status, a cost or a card is the admin's alone, and both are on the audit record (portal-core.js).

   TEAMS. The teams a person holds are asked at the database (null = every team); a save is scoped the same way.

   WHAT IT COSTS (CLAUDE.md section 1): nothing on /api/upload, /api/call or the start. The faults not resolved: one read. The cards: three reads (the cards, the cars,
   and fleet_card_spend, which adds each card's fuel up in the database). A status: one write. A card: at most two reads, one adding up and one write. */
import { FAULT_STATUS, CARS_NOTE, FLEET_NOTE } from './fleet.js';
import { bad, fleetError_, rows_, num_, round2, zoneReader, reportRow, REPAIR_COLS } from './fleet-watch.js';
import { teamMatchList } from './snapshots.js';
import { todayKey } from './time.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NO_FAULT = 'Hitilafu hiyo haikupatikana. / That fault could not be found.';
const BAD_FAULT = 'Chagua hali ya hitilafu. / Choose the fault\'s status.';
const BAD_MONEY = 'Weka kiasi sahihi, sifuri au zaidi. / Enter a valid amount, zero or more.';
const NEED_ADD = 'Weka kiasi cha kuongeza kwenye kadi. / Enter the amount to add to the card.';
const NEED_SET = 'Weka salio la kadi. / Enter the card\'s balance.';
const NEED_NUMBER = 'Weka namba ya kadi. / Enter the card number.';
const NO_CAR_TEAM = 'Timu hiyo haina gari. / That team has no car.';

/** A sum of money as typed ("150,000"), or null for an empty box; anything else is refused. */
export function money_(v) {
  if (v === null || v === undefined || String(v).trim() === '') return null;
  const n = Number(String(v).replace(/[,\s]/g, ''));
  if (!Number.isFinite(n) || n < 0 || n > 1000000000) throw bad(BAD_MONEY);
  return Math.round(n * 100) / 100;
}
const notRun_ = e => e && (e.message === CARS_NOTE || e.message === FLEET_NOTE);
const scoped_ = teams => { const list = teams ? teamMatchList(teams) : null; return { list, mine: q => (list ? q.in('team', list) : q) }; };
const days_ = (from, to) => Math.max(0, Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(String(from).slice(0, 10) + 'T00:00:00Z')) / 86400000) || 0);

/** Every fault not resolved, whenever it was reported, the longest waiting first. */
export async function fleetFaultsOpen(db, teams, teamRows, nowMs = Date.now()) {
  const { mine } = scoped_(teams);
  let logs;
  try {
    logs = await rows_(() => mine(db.from('fleet_logs').select(REPAIR_COLS).eq('kind', 'fault').in('status', ['pending', 'garage']))
      .order('day', { ascending: true }).order('at', { ascending: true }).order('id', { ascending: true }));
  } catch (e) {
    if (notRun_(e)) return { ok: true, ready: false, note: e.message, rows: [] };
    throw e;
  }
  const zoneOf = zoneReader(teamRows), today = todayKey(nowMs);
  return { ok: true, ready: true, rows: logs.map(l => ({ ...reportRow(l, zoneOf, true), days: days_(l.day, today) })) };
}

/** A fault's status and what the garage charged, set by the admin. A cost on a fault not yet resolved is a quote; resolved closes it under the admin's name. */
export async function fleetFaultSet(db, teams, by, p, nowMs = Date.now()) {
  const id = String((p && p.id) || '').toLowerCase(), status = String((p && p.status) || '');
  if (!UUID.test(id) || !Object.prototype.hasOwnProperty.call(FAULT_STATUS, status)) throw bad(BAD_FAULT);
  const cost = money_(p && p.cost), fixed = status === 'fixed';
  const { list } = scoped_(teams);
  let q = db.from('fleet_logs').update({ status, repair_cost: cost, closed_by: fixed ? (by || null) : null, closed_at: fixed ? new Date(nowMs).toISOString() : null })
    .eq('id', id).eq('kind', 'fault');
  if (list) q = q.in('team', list);
  const r = await q.select('id, status, repair_cost, closed_by, closed_at');
  if (r.error) throw fleetError_(r.error);
  const row = r.data && r.data[0];
  if (!row) throw bad(NO_FAULT);
  return { ok: true, id: row.id, status: row.status, repairCost: num_(row.repair_cost), closedBy: row.closed_by || '', closedAt: row.closed_at || null };
}

/** A card's number as everybody but the admin reads it: its last four characters. */
const masked_ = (n, show) => { const s = String(n || ''); return show || s.length <= 4 ? s : '•••• ' + s.slice(-4); };

/** Each team with a car or a card: what the card was set to and when, what has been bought since, and what is left. */
export async function fleetCards(db, teams, teamRows, showNumbers) {
  const { list, mine } = scoped_(teams);
  let cards, cars, spent;
  try {
    [cards, cars, spent] = await Promise.all([
      rows_(() => mine(db.from('fleet_fuel_cards').select('team, card_number, balance, balance_at, updated_by')).order('team', { ascending: true })),
      rows_(() => mine(db.from('fleet_vehicles').select('plate, team').eq('active', true)).order('plate', { ascending: true })),
      spend_(db, list),
    ]);
  } catch (e) {
    if (notRun_(e)) return { ok: true, ready: false, note: e.message, rows: [] };
    throw e;
  }
  const zoneOf = zoneReader(teamRows);
  const plates = new Map();
  for (const c of cars) { if (!c.team) continue; if (!plates.has(c.team)) plates.set(c.team, []); plates.get(c.team).push(c.plate); }
  const byTeam = new Map(cards.map(c => [c.team, c]));
  const rows = [...new Set([...plates.keys(), ...byTeam.keys()])].sort((a, b) => a.localeCompare(b)).map(team => {
    const c = byTeam.get(team), s = spent.get(team) || { fills: 0, spent: 0 };
    return {
      team, zone: zoneOf(team), plates: (plates.get(team) || []).join(', '), card: !!c,
      number: c ? masked_(c.card_number, showNumbers) : '', balance: c ? num_(c.balance) : null, setAt: c ? c.balance_at : null,
      fills: c ? s.fills : null, spent: c ? s.spent : null, left: c ? round2((num_(c.balance) || 0) - s.spent) : null, by: c ? c.updated_by || '' : '',
    };
  });
  return { ok: true, ready: true, rows };
}

/** What each card has spent since its balance was last set, added up by the database (fleet_card_spend, db/RUN-ME-135). */
async function spend_(db, list) {
  const r = await db.rpc('fleet_card_spend', { p_teams: list });
  if (r.error) throw fleetError_(r.error);
  return new Map((r.data || []).map(x => [x.team, { fills: Number(x.fills) || 0, spent: round2(Number(x.spent) || 0) }]));
}

/** The admin's three changes to a team's card: 'add' tops the balance up, 'set' states what the card holds now, 'number' changes the number alone. */
export async function fleetCardSave(db, teams, by, p, nowMs = Date.now()) {
  const team = String((p && p.team) || '').trim(), mode = ['add', 'set', 'number'].includes(p && p.mode) ? p.mode : '';
  const number = String((p && p.number) || '').trim().slice(0, 40);
  const amount = mode === 'number' ? null : money_(p && p.amount);
  if (!team || !mode) throw bad(NO_CAR_TEAM);
  if (mode === 'add' && !(amount > 0)) throw bad(NEED_ADD);
  if (mode === 'set' && amount === null) throw bad(NEED_SET);
  if (mode === 'number' && !number) throw bad(NEED_NUMBER);
  const { list } = scoped_(teams);
  if (list && !list.includes(team)) throw bad(NO_CAR_TEAM);
  const [card, car, spent] = await Promise.all([
    db.from('fleet_fuel_cards').select('team, card_number, balance, balance_at').eq('team', team).limit(1),
    db.from('fleet_vehicles').select('plate').eq('team', team).eq('active', true).limit(1),
    spend_(db, [team]),
  ]);
  if (card.error) throw fleetError_(card.error);
  if (car.error) throw fleetError_(car.error);
  const had = card.data && card.data[0];
  if (!had && !(car.data && car.data.length)) throw bad(NO_CAR_TEAM);
  const left = had ? round2((num_(had.balance) || 0) - ((spent.get(team) || {}).spent || 0)) : 0;
  // the number alone moves neither the balance nor the day it was stated, so nothing already bought is forgotten
  const row = mode === 'number' && had
    ? { team, card_number: number, balance: num_(had.balance) || 0, balance_at: had.balance_at, updated_by: by || null, updated_at: new Date(nowMs).toISOString() }
    : { team, card_number: number || (had && had.card_number) || null, balance: mode === 'add' ? round2(left + amount) : (amount || 0),
      balance_at: new Date(nowMs).toISOString(), updated_by: by || null, updated_at: new Date(nowMs).toISOString() };
  const w = await db.from('fleet_fuel_cards').upsert([row], { onConflict: 'team' });
  if (w.error) throw fleetError_(w.error);
  return { ok: true, team, left: mode === 'number' && had ? left : row.balance, setAt: row.balance_at };
}
