/* A LOST OR STOLEN PHONE: ITS CODE AND ITS HANDSET OPEN NOTHING, AND GO ON BEING HEARD (handbook Part 181).

     "I once told you we should be sure when someone logs out, or I change password, as long as the app is there.. I could always view where it
      currently is brother.. [a manager] was put on chemicals slept since yesterday until we found him today... They've stolen everything he had they
      haven't switched off the phone ... now am going to change his access code.. but I want to still receive update of that user whenever it
      pings /reads"                                                                                              -- the owner, 30 Nov 2026

   WHAT WAS WRONG. The installed app reports where a phone is with the ACCESS CODE it is signed in with (the background service posts officerBeat to
   /api/portal every few minutes). Changing a code inserts a row under the new code and DELETES the old one: the last position went with the row and
   every later report was refused as a wrong code. And a wrong code (HTTP 401) makes the page sign itself out, which tells the app's background
   service to stop. So the one thing an admin does when a phone is stolen was the thing that ended the trail.

   WHAT A LOST PHONE IS, in one place. An access code whose ROLE reads `SIMU IMEPOTEA` (LOST_ROLE), and a HOPE Calls handset registered under that
   role. Nothing else marks it: no new column, no new table, no migration, so it works on every book the day it is deployed, and a row an admin
   edits by hand into that role is a lost phone exactly like one the button made.

     - it still SIGNS IN (so the page never drops the code and the app's background service keeps reporting);
     - it OPENS NOTHING: no tab, no team, whatever its row or a role's row says, and at the portal's one door every function but the position report
       is refused, in words that read like an outage (the phone is in a thief's hand: it is told nothing);
     - what it is SHOWN of itself carries no mark (lostShownName, LOST_SHOWN_ROLE);
     - every request it makes is WRITTEN DOWN: when, what it asked for, from which network address (lostSeen), and its position lands on its row as
       before (officerBeat), for Settings > Officer locations to show first.

   THE COST (CLAUDE.md section 1). /api/upload: nothing (a lost code holds no tab, so it is refused there as any code without the Upload tab is).
   /api/call: one string comparison on the row the request already read; a lost handset reads LESS than any other (its scope is fixed, so the codes
   and teams are not asked). The write-down is ONE small read and ONE small write of one settings row, for a lost phone's own request only, at most
   once in twenty seconds for each phone and server process. Nobody else pays anything. */
import { createHash, createHmac } from 'node:crypto';

export const LOST_ROLE = 'SIMU IMEPOTEA';
/** The one team a lost phone is scoped to: a name no team carries, so every read that is narrowed to it finds nothing. */
export const LOST_TEAM = 'SIMU IMEPOTEA';
export const LOST_MARK = ' (SIMU IMEPOTEA)';
/** What the phone itself is told its role and its team are: plain words, so the screen in a thief's hand says nothing. */
export const LOST_SHOWN_ROLE = 'OFFICER';
export const LOST_SHOWN_TEAM = 'HQ';
/** The only portal function a lost phone's code may call: where it is. */
export const LOST_MAY = Object.freeze(['officerBeat']);
export const LOST_SEEN_KEY = 'LOST_PHONE_SEEN';
export const LOST_SEEN_EVERY_MS = 20000;
export const LOST_SEEN_KEEP = 30;          // the newest requests kept for each phone
export const LOST_SEEN_PHONES = 40;        // the phones the row holds at most: the ones heard longest ago go first
export const LOST_WALL_WORDS = 'Imeshindikana kupakia. Jaribu tena baadaye. / Could not load. Try again later.';

/* THE FRIDAY SIGN-OUT AND A LOST PHONE (handbook Part 335).

   WHAT WAS WRONG. Since 13 Dec 2026 both pages sign every device out at the turn of the week ("always autologout all devices on fridays": handbook
   Part 211), by the device's own clock and without a word to the server. A lost phone was signed out with all the rest. Replayed on the code as
   it stood: the portal page, opened or left open after a Friday, dropped the code and told the app's background service to stop; HOPE Calls, left
   open across the turn and looked at again, did the same; HOPE Calls opened afresh signed the handset out and dropped the kept code without
   telling the service. Each is the end, or a part of the end, of the trail this file exists to keep ("it still SIGNS IN", above).

   WHAT IS DONE. At the turn of the week a page ASKS before it signs out (WEEK_ASK on /api/me, api_callWeek on /api/call) and is answered one of
   two plain words: WEEK_STAY for a lost phone's code or handset and for nothing else, WEEK_OUT for everybody else, who is then signed out exactly
   as before. Neither word, nor anything else in the answer, says why. A page that gets no answer drops nothing and asks again.

   THE COST. /api/upload: nothing. /api/me: ONE request a week for each device that holds a kept code, at its first page load after the turn or
   at its open tab's first version tick after it (the old code signed out there without asking). For everybody but a lost phone it stops as soon
   as the code is known (what every sign-in reads first: the code's row and its role's ticks; no settings, no zone, nothing after). /api/call:
   one function, which reads the handset's own row by its id and nothing else. A handset whose week has turned and that is not already signed
   out asks it once a week, at the first moment it is on screen after the turn; a handset that has never signed in asks it once, before its
   registration screen. Nobody asks at any other time, and a device whose week has not turned asks nothing it did not ask before. */
export const WEEK_ASK = 'wk';
export const WEEK_STAY = 'stay';
export const WEEK_OUT = 'out';
/** Did this request carry the week's question? */
export const weekAsked = v => String(v == null ? '' : v).trim() === '1';
/** The answer to it: a lost phone stays, everybody else goes. */
export const weekWord = lost => (lost === true ? WEEK_STAY : WEEK_OUT);

const KR = s => String(s == null ? '' : s).trim().toUpperCase().replace(/\s+/g, ' ');
/** A role typed by hand: capitals, and runs of blanks as one. */
export const isLostRole = role => KR(role) === LOST_ROLE;

const MARK_RE = /\s*\(\s*SIMU\s+IMEPOTEA\s*\)\s*$/i;
/** The name as the lists show it: marked once, however often it is marked. */
export function lostMarkedName(name) {
  const base = String(name == null ? '' : name).replace(MARK_RE, '').trim();
  return base + LOST_MARK;
}
/** The name as the phone itself is shown it: without the mark. */
export function lostShownName(name) {
  return String(name == null ? '' : name).replace(MARK_RE, '').trim();
}

/** What every door answers a lost phone that asks for anything but its own position. NOT a 401: a 401 signs the page out, and a signed-out page
    tells the app's background service to stop reporting. It reads like an outage on purpose. */
export function lostWall() {
  const e = new Error(LOST_WALL_WORDS);
  e.status = 503; e.lostWall = true;
  return e;
}

/** The key a phone's line is kept under: never the access code itself (the settings list is shown to a view-only code, which sees codes masked). */
export function lostSeenId(code) {
  return createHash('sha256').update('hope-lost:' + String(code == null ? '' : code)).digest('hex').slice(0, 16);
}

/** THE NAME A ROW OF THE OFFICER LOCATIONS LIST GOES BY (handbook Part 183).
      "Then I think this list of locations should be the one to have a "lost" button"              -- the owner, 30 Nov 2026
    The list hands the page NO access code (a view-only code may open it, and a list of positions has no business carrying sign-ins), yet a
    button on a row has to say which code it means. So a row carries this instead: an HMAC of the code under a key only the server holds (the
    deployment's own service key, as push.js derives its signing pair from it: never sent, never stored, the same on every server instance of
    one deployment). It cannot be worked back into the code and it cannot be made up; lostSeenId above is a plain hash and is NOT sent for
    that reason (a code is short: a plain hash of it is the code to anybody patient). No key on the server = no id = no button. */
export function lostRowId(code) {
  const seed = String(process.env.LOST_ROW_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const c = String(code == null ? '' : code).trim();
  if (!seed || !c) return null;
  return createHmac('sha256', seed).update('hope-pmo:lost-row:v1:' + c).digest('hex').slice(0, 24);
}

const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, n);
/** The network address a request came from, as the host reports it (the first hop of X-Forwarded-For), and the program that sent it. */
export function requestOrigin(req) {
  const h = (req && req.headers) || {};
  const fwd = h['x-forwarded-for'];
  const first = String(Array.isArray(fwd) ? fwd[0] : (fwd || '')).split(',')[0];
  const ip = clip(first || h['x-real-ip'] || (req && req.socket && req.socket.remoteAddress) || '', 64);
  return { ip, ua: clip(h['user-agent'], 160) };
}

/** The stored row, read into { id: { n, first, at, fn, ip, ua, recent: [{ at, fn, ip }] } }. A damaged row is an empty record, never a failure. */
export function parseLostSeen(value) {
  let v = value;
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { v = null; } }
  const out = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const id of Object.keys(v)) {
    const e = v[id];
    if (!/^[0-9a-f]{16}$/.test(id) || !e || typeof e !== 'object' || Array.isArray(e)) continue;
    const recent = Array.isArray(e.recent) ? e.recent.filter(r => r && typeof r === 'object')
      .map(r => ({ at: clip(r.at, 30), fn: clip(r.fn, 40), ip: clip(r.ip, 64) })).slice(0, LOST_SEEN_KEEP) : [];
    out[id] = { n: Math.max(0, Math.floor(Number(e.n) || 0)), first: clip(e.first, 30), at: clip(e.at, 30), fn: clip(e.fn, 40),
      ip: clip(e.ip, 64), ua: clip(e.ua, 160), recent };
  }
  return out;
}

const lastWrite = new Map();               // id -> when this process last wrote it down
/** For the tests: forget what this process wrote and when. */
export function clearLostSeenMemo() { lastWrite.clear(); }

/** WRITE DOWN THAT A LOST PHONE ASKED FOR SOMETHING. Never in the way: every failure is swallowed, and a page that asks ten things in one breath
    is one line (LOST_SEEN_EVERY_MS for each phone and process). The row is read fresh and written whole; two server processes that write in the
    same instant can lose one of the two lines, which costs a count of one and never the newest time by more than that. */
export async function lostSeen(db, code, what, nowMs = Date.now()) {
  try {
    if (!db || !code) return false;
    const id = lostSeenId(code);
    const last = lastWrite.get(id);
    if (last != null && nowMs >= last && nowMs - last < LOST_SEEN_EVERY_MS) return false;
    lastWrite.set(id, nowMs);
    if (lastWrite.size > 500) lastWrite.clear();
    // The route's own request, or (from a door that is not handed the request) where the route says it came from.
    const given = what && what.origin;
    const o = given && typeof given === 'object' ? { ip: clip(given.ip, 64), ua: clip(given.ua, 160) } : requestOrigin(what && what.req);
    const fn = clip(what && what.fn, 40);
    const at = new Date(nowMs).toISOString();
    const got = await db.from('settings').select('value').eq('key', LOST_SEEN_KEY).maybeSingle();
    const all = parseLostSeen(got && got.data && got.data.value);
    const e = all[id] || { n: 0, first: at, recent: [] };
    e.n += 1; e.at = at; e.fn = fn; e.ip = o.ip; e.ua = o.ua;
    if (!e.first) e.first = at;
    e.recent = [{ at, fn, ip: o.ip }].concat(e.recent || []).slice(0, LOST_SEEN_KEEP);
    all[id] = e;
    const ids = Object.keys(all);
    if (ids.length > LOST_SEEN_PHONES) {
      ids.sort((a, b) => String(all[b].at).localeCompare(String(all[a].at)));
      for (const drop of ids.slice(LOST_SEEN_PHONES)) delete all[drop];
    }
    const { error } = await db.from('settings').upsert({ key: LOST_SEEN_KEY, value: JSON.stringify(all) }, { onConflict: 'key' });
    return !error;
  } catch (e) { return false; }
}

/** What was written down, for the admin's list: { id: line }. One small read; a failure is an empty record. */
export async function lostSeenAll(db) {
  try {
    const got = await db.from('settings').select('value').eq('key', LOST_SEEN_KEY).maybeSingle();
    return parseLostSeen(got && got.data && got.data.value);
  } catch (e) { return {}; }
}
