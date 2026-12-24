/* THE PHONE'S MOBILE DATA FIGURES, sent by the phone itself (handbook Part 316).

     "Am not yet seeing internet usage"                                    -- the owner, 24 Dec 2026

   The office held only a reading that rode on a minutes or MB request, so a phone nobody asked from never showed. The call page now sends the reading on its own, once a day, when the
   person has allowed auto updates (the owner, 23 Dec 2026: the person is asked only that). One row a sign-in, the latest replacing the one before (db/RUN-ME-137-phone-data-use.sql).

   ITS OWN DOOR (api/data-use.js): nothing is added to /api/call or /api/upload, so neither can be slowed or broken by it (CLAUDE.md section 1). The page calls it once a day at most,
   seconds after the app is open. A request costs the device lookup, then either one read (the question below) or one read of the teams and one write.

   WITHOUT A READING it is the page asking whether to ask the person at all: no table yet (the file not run) or a lost phone, and nobody is asked for anything. */
import { userByDevice } from './call-core.js';
import { cleanUsage } from './bundle.js';
import { teamsZoned } from './zone.js';
import { isLostRole } from './lost-phone.js';

const K = s => String(s == null ? '' : s).trim().toUpperCase();
const missing_ = e => { const s = String((e && e.message) || ''); return /phone_data_use/.test(s) && /does not exist|schema cache/i.test(s); };

export async function dataUse(db, { dev, reading } = {}, nowMs = Date.now()) {
  let cu = null;
  try { cu = await userByDevice(db, dev); }                                  // the one definition of which person a handset is; a switched-off account is nobody here
  catch (e) { if (!e || !e.accountOff) throw e; }
  if (!cu) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
  if (isLostRole(cu.role)) return { want: false };                           // a lost phone's figures are not the person's
  if (reading == null) {
    const { error } = await db.from('phone_data_use').select('user_id').limit(1);
    if (!error) return { want: true };
    if (missing_(error)) return { want: false, pending: 'MIGRATION' };
    throw new Error(error.message);
  }
  const clean = cleanUsage(reading, nowMs);                                  // the one reading rule (bundle.js): this month, fresh, the biggest apps
  if (!clean.ok) return { stored: false };
  let zone = null;
  if (cu.team) {                                                             // the team's zone by the one zone rule
    const { data, error } = await db.from('teams').select('team, zone, gmo');
    if (error) throw new Error(error.message);
    const t = teamsZoned(data || []).find(r => r && K(r.team) === K(cu.team));
    zone = (t && K(t.zone)) || null;
  }
  const { error } = await db.from('phone_data_use').upsert({
    user_id: cu.user_id, created_at: new Date(nowMs).toISOString(), staff_id: cu.staff_id || null, staff_name: cu.name || cu.user_id,
    staff_role: cu.role || null, zone, team: cu.team || null, data_usage: clean.usage,
  }, { onConflict: 'user_id' });
  if (error) {
    if (missing_(error)) return { stored: false, want: false, pending: 'MIGRATION' };
    throw new Error(error.message);
  }
  return { stored: true };
}
