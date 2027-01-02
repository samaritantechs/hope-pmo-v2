/* THE PHONE'S MOBILE DATA FIGURES, sent by the phone itself (handbook Part 316).

     "Am not yet seeing internet usage"                                    -- the owner, 24 Dec 2026

   The office held only a reading that rode on a minutes or MB request, so a phone nobody asked from never showed. The call page now sends the reading on its own, once a day, when the
   person has allowed auto updates (the owner, 23 Dec 2026: the person is asked only that). One row a sign-in, the latest replacing the one before (db/RUN-ME-137-phone-data-use.sql).

   ITS OWN DOOR (api/data-use.js): nothing is added to /api/call or /api/upload, so neither can be slowed or broken by it (CLAUDE.md section 1). The page calls it once a day at most,
   seconds after the app is open. A request costs the device lookup, then either one read (the question below) or one read of the teams and one write.

   WITHOUT A READING it is the page asking whether to ask the person at all: no table yet (the file not run) or a lost phone, and nobody is asked for anything. It also says WHY it has nothing to
   send (`state`: 'wait' not allowed yet, 'old' an app before version 21, 'cannot' a phone nothing can be read from), and that is kept as the person's row until a reading replaces it, so that the Bundle Reports can list the phones still
   waiting (the owner, 24 Dec 2026: "no single data, isnt it a case of permission issue"). An old app is answered `update`: the page then tells the person to update first. */
import { userByDevice } from './call-core.js';
import { cleanUsage, monthStartIso, PHONE_WHY } from './bundle.js';
import { teamsZoned } from './zone.js';
import { isLostRole } from './lost-phone.js';

const K = s => String(s == null ? '' : s).trim().toUpperCase();
const missing_ = e => { const s = String((e && e.message) || ''); return /phone_data_use/.test(s) && /does not exist|schema cache/i.test(s); };

export async function dataUse(db, { dev, reading, state } = {}, nowMs = Date.now()) {
  let cu = null;
  try { cu = await userByDevice(db, dev); }                                  // the one definition of which person a handset is; a switched-off account is nobody here
  catch (e) { if (!e || !e.accountOff) throw e; }
  if (!cu) return { ok: false, error: 'DEVICE_NOT_REGISTERED' };
  if (isLostRole(cu.role)) return { want: false };                           // a lost phone's figures are not the person's
  if (K(cu.role) === 'ADMIN') return { want: false };                        // the ADMIN's phone is never asked: data usage leaves the ADMIN role out (the owner, 29 Dec 2026)
  if (reading == null) {
    const { data, error } = await db.from('phone_data_use').select('created_at, data_usage').eq('user_id', cu.user_id).limit(1);
    if (error) {
      if (missing_(error)) return { want: false, pending: 'MIGRATION' };
      throw new Error(error.message);
    }
    if (!PHONE_WHY.includes(state)) return { want: true };                         // the question alone, from a page of the first build
    const cur = data && data[0];
    const readThisMonth = !!(cur && cur.data_usage && !cur.data_usage.state && Date.parse(cur.created_at) >= Date.parse(monthStartIso(nowMs)));
    if (!readThisMonth) {                                                    // a reading of this month is never replaced by "nothing to send"
      const not = await keep_(db, cu, { state }, nowMs);
      if (not) return not;
    }
    /* AN APP THAT IS TOO OLD (before version 21) HAS NOTHING TO ALLOW: Android shows it no "Allow restricted settings" to find. The person is told to update first, and is asked to allow only after that
         (the owner, 2 Jan 2027: "an unupdated app should 1st be recommended to update before that"). */
    return state === 'old' ? { want: false, update: true } : { want: state === 'wait' };
  }
  const clean = cleanUsage(reading, nowMs);                                  // the one reading rule (bundle.js): this month, fresh, the biggest apps
  if (!clean.ok) return { stored: false };
  return (await keep_(db, cu, clean.usage, nowMs)) || { stored: true };
}

/** One row a sign-in, the latest replacing the one before: who it is, the team's zone by the one zone rule, and what was read (or why nothing was). Answers null when it is kept. */
async function keep_(db, cu, usage, nowMs) {
  let zone = null;
  if (cu.team) {                                                             // the team's zone by the one zone rule
    const { data, error } = await db.from('teams').select('team, zone, gmo');
    if (error) throw new Error(error.message);
    const t = teamsZoned(data || []).find(r => r && K(r.team) === K(cu.team));
    zone = (t && K(t.zone)) || null;
  }
  const { error } = await db.from('phone_data_use').upsert({
    user_id: cu.user_id, created_at: new Date(nowMs).toISOString(), staff_id: cu.staff_id || null, staff_name: cu.name || cu.user_id,
    staff_role: cu.role || null, zone, team: cu.team || null, data_usage: usage,
  }, { onConflict: 'user_id' });
  if (error) {
    if (missing_(error)) return { stored: false, want: false, pending: 'MIGRATION' };
    throw new Error(error.message);
  }
  return null;
}
