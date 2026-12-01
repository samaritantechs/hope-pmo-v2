/** WHO MAY COME IN THROUGH THE WEB LINK, AND WHO USES THE INSTALLED APP ONLY (handbook Part 182).

      "The hope-pmo vercel dashboard link leaked. Now I need in settings to select roles that can access system only through app. As you know
       all field officers are intended to use app only for calls supervision. But office staff use both app and web interfaces. Now everyone
       must access system even officers the problem is accessing from where."
      "I want to choose roles that cant access the sytem nor app through link - so detect that at login"            -- the owner, 30 Nov 2026

    WHAT IT IS. The admin picks ROLES in Settings. A person whose role is picked cannot open the system (the portal) or HOPE Calls THROUGH
    THE WEB LINK, in a browser: at login they are told, in words, that their role uses the installed HOPE Calls app. Inside the app the same person,
    with the same code, is let in exactly as before. Nobody is shut out of the system by this: it is only about WHERE they come in from. An officer
    who works in a browser is an officer whose calls are not recorded (a browser cannot read a phone's call log), which is why the field roles
    are meant to use the app.

    IT IS NOT THE SWITCH "Mfumo kwa watumiaji wote / The system, for everybody" (system-gate.js): that one closes the portal for everybody but the
    admin and never touches HOPE Calls. This one closes nothing; it turns a picked role's BROWSER away, from the portal and from HOPE Calls alike.

    THE DEFAULT IS NOTHING PICKED, and then every line of this file answers "allowed" without reading anything but one small settings row (kept
    half a minute). A settings table that will not answer reads as "nothing picked": this rule must never be the reason somebody cannot work.

    AN ADMIN IS NEVER TURNED AWAY, and is checked BEFORE the setting is read (as in system-gate.js): whoever can open Settings can always undo it,
    from anywhere.

    HOW "THROUGH THE APP" IS TOLD. Every app that was ever installed carries a bridge (window.HopeCalls) that no browser has. A page says which
    it is running in with one word on its sign-in and its requests (`via`: 'app' when the bridge is in the window, 'web' when it is not), and the
    page's own word decides. A page from before this rule says nothing; then the request speaks for itself: Android's own "this came from an app's
    web view" header when it is ours, the web view's mark in the browser's name ("; wv)"), or a handset id of the shape only the app's bridge has
    ever made ('a' and sixteen hex digits, since the first build of the app; a browser's page makes its own, which begins with 'w'). Only a request
    that shows NONE of these is "the web". So no installed app, old page or new, is ever turned away; a browser always is. The app's own background
    code (its alert poller and its location service) is not a page at all and shows none of these: its three requests are named, and never asked
    (APP_BACKGROUND_FNS below).

    WHAT IT CANNOT STOP, said plainly: all of these are things a request SAYS about itself. They turn away everybody who opens the link in a
    browser, which is what was asked. They do not stop a person who deliberately makes a request pretend to be the app. Closing that takes a secret
    only the installed app holds, which needs a new build of the app: offered, not built.

    A LOST PHONE IS NOT THIS RULE'S (lost-phone.js, handbook Part 181). Its code is answered before this rule is asked, at every door (auth.js
    gatedUserVia, api/me.js); its handset is never put out (call-core.js linkHandsetPicked_: a page that is put out forgets its handset id, and a
    lost phone that stops asking is a lost phone nobody hears); and its mark is never a picked role (parseLinkRoles below). A lost phone is told
    nothing, and this rule's answer says "use the installed app".

    COST (CLAUDE.md section 1). Nothing on /api/upload: api/upload.js keeps calling gatedUser, which does not ask this. On /api/call: no read on
    any request; boot's ONE settings query carries one more key, registration reads the row only when the request does not look like the app
    (an installed app registering pays nothing). On the portal's doors: one small
    read every half minute for each server process. */

import { isAdminUser } from './system-gate.js';
import { isLostRole } from './lost-phone.js';

/** The settings row that holds the picked roles: a JSON array of role names, as Roles & access spells them. */
export const LINK_KEY = 'APP_ONLY_ROLES';
/** The installed app's own name, as Android puts it in the "requested with" header of an app's web view. */
export const APP_PACKAGE = 'com.samaritantechs.hopecalls';
/** The most roles the row may hold, and the longest a role's name may be: a hand-edited row cannot make every request walk a novel. */
export const LINK_MAX_ROLES = 200;
export const LINK_MAX_NAME = 80;

/** ONE WAY TO SPELL A ROLE FOR COMPARING: trimmed, in capitals. It is the rule auth.js matches a role's row by (KROLE, pickRoleTabs), written here
    because auth.js imports this file; test/link-gate.test.mjs holds the two equal. `.eq()` on a role is exact-case and has blacked a team out
    before (CLAUDE.md section 2): a picked role is found whatever case it was typed in. */
export const roleKey = s => String(s == null ? '' : s).trim().toUpperCase();

/** The picked roles off the settings row, as a list of names (their own spelling), one for each role whatever its case, no blanks.
    The row is a JSON array; a row somebody typed by hand as "A, B" or one role a line is read too. Anything else is nothing picked. */
export function parseLinkRoles(value) {
  let list = [];
  const raw = value == null ? '' : value;
  if (Array.isArray(raw)) list = raw;
  else if (typeof raw !== 'string') return [];                       // the row's value is text; anything else is no list
  else {
    const text = raw.trim();
    if (!text) return [];
    let parsed = null;
    if (text[0] === '[') { try { parsed = JSON.parse(text); } catch (e) { parsed = null; } }
    if (Array.isArray(parsed)) list = parsed;
    else if (text[0] === '[' || text[0] === '{') return [];          // a damaged row picks nobody
    else list = text.split(/[\n,;]+/);
  }
  const out = [], seen = new Set();
  for (const item of list) {
    if (typeof item !== 'string' && typeof item !== 'number') continue;
    const name = String(item).trim().slice(0, LINK_MAX_NAME);
    const k = roleKey(name);
    if (!k || seen.has(k)) continue;
    /* THE MARK OF A LOST PHONE (lost-phone.js) IS NOT A ROLE, AND IS NEVER PICKED, even by a row edited by hand. A lost phone is answered the
       outage words at every door and is never told anything else; this rule's answer says "use the installed app" and puts a browser out. */
    if (isLostRole(name)) continue;
    seen.add(k); out.push(name);
    if (out.length >= LINK_MAX_ROLES) break;
  }
  return out;
}

/** Is `role` one of the picked roles? */
export function rolePicked(picked, role) {
  const k = roleKey(role);
  if (!k || !picked || !picked.length) return false;
  for (const p of picked) if (roleKey(p) === k) return true;
  return false;
}

const one_ = v => (Array.isArray(v) ? v[0] : v);
const text_ = v => { try { return v == null ? '' : String(one_(v)); } catch (e) { return ''; } };

/** 'app' or 'web': where a request says it comes from (see the header: the page's own word first; with none, what the request shows of itself).
    Never throws, whatever it is handed. */
export function clientOf(ev) {
  const e = ev && typeof ev === 'object' ? ev : {};
  const via = text_(e.via).trim().toLowerCase();
  if (via === 'app') return 'app';
  if (via === 'web') return 'web';
  if (text_(e.xrw).trim().toLowerCase() === APP_PACKAGE) return 'app';
  if (/;\s*wv\)/.test(text_(e.ua))) return 'app';
  if (/^a[0-9a-f]{16}$/.test(text_(e.device).trim())) return 'app';
  return 'web';
}

/** What a request shows of where it comes from: the page's word (`via`, in the body or the query) and the two headers. The handset id is added by
    the call door, which is the one that has it. */
export function evidenceOf(req) {
  const r = req && typeof req === 'object' ? req : {};
  const h = r.headers && typeof r.headers === 'object' ? r.headers : {};
  const b = r.body && typeof r.body === 'object' ? r.body : {};
  const q = r.query && typeof r.query === 'object' ? r.query : {};
  return { via: b.via != null ? b.via : q.via, ua: h['user-agent'], xrw: h['x-requested-with'] };
}

/** THE INSTALLED APP'S OWN BACKGROUND REQUESTS ARE NOT PAGES, AND ARE NEVER ASKED WHERE THEY COME FROM.

    The Android app's own code (not a page in its web view) posts to the portal's door by itself: its alert poller asks for the imprest alerts queued for
    the code (AlertPoller.java: `pushPending`, every two or ten minutes), and its location service reports the officer's position (OfficerLocationService.java:
    `officerBeat`) and, since app 20, asks for the month's strip it prints on its own entry in the notification bar (`monthStrip`, about twice an hour:
    handbook Part 190). Those requests carry no word of the page (`via`), no web view mark and no "requested with" header: by clientOf they would read as
    "the web", and a ticked role's alerts, position and strip would stop INSIDE THE APP, in silence. So the portal's door does not ask these three where they
    come from (api/portal.js): they pass the code and the open/closed switch exactly as before the rule, at the same cost.

    What it hands a browser: nothing from the first two (neither draws a screen, and each answers only about the code that asks: its own queued alerts; its
    own position written). The third answers four whole percentages of the code's OWN teams, behind its own gate (the Dashboard's), which the same person
    reads on the Dashboard inside the app: the rule is about where a person WORKS from (a browser cannot read a phone's call log), not about keeping their
    own month from them. No page of public/ calls any of the three. test/link-gate.test.mjs READS THE ANDROID SOURCES and fails when the app's own code
    calls a function of a door that asks which is not on this list, and when a name here is called by nothing: a new background call cannot be added
    without this list. */
export const APP_BACKGROUND_FNS = Object.freeze(['pushPending', 'officerBeat', 'monthStrip']);
export const isAppBackgroundFn = fn => typeof fn === 'string' && APP_BACKGROUND_FNS.indexOf(fn) >= 0;

/** The words a person is told. They name HOPE Calls on purpose: a portal page from before this rule draws "use HOPE Calls" for a 403 that does. */
export const APP_ONLY_WORDS = 'Cheo chako kinaingia kwa app ya HOPE Calls tu, si kwa kiungo cha wavuti. Fungua app ya HOPE Calls kwenye simu yako; mfumo upo ndani yake. '
  + '/ Your role signs in through the installed HOPE Calls app only, not through the web link. Open the HOPE Calls app on your phone; the system is inside it.';

export class AppOnlyError extends Error {
  constructor() {
    super(APP_ONLY_WORDS);
    this.name = 'AppOnlyError';
    this.status = 403;
    this.appOnly = true;                       // withApi passes it on, so a page can tell this from a wrong code and from a closed system
  }
}

/* Read once, then trusted for half a minute, against the DATABASE CLIENT (the same shape and the same reasons as system-gate.js). The setter drops it,
   so the admin who picked a role sees the effect at once on the server that saved it; the others follow within the half minute. */
const TTL_MS = 30000;
const cache = new WeakMap();                    // db -> { at, picked }
export function clearLinkRolesCache(db) { if (db) cache.delete(db); }

/** The picked roles, through the half-minute memo. A read that fails is NOTHING PICKED (and is kept the half minute like any answer): this rule
    never turns somebody away because a table had a bad moment. */
export async function linkRoles(db, nowMs = Date.now()) {
  const hit = cache.get(db);
  if (hit && hit.at <= nowMs && (nowMs - hit.at) < TTL_MS) return hit.picked;
  let picked = [];
  try {
    const { data, error } = await db.from('settings').select('value').eq('key', LINK_KEY).maybeSingle();
    picked = error ? [] : parseLinkRoles(data && data.value);
  } catch (e) {
    picked = [];
  }
  cache.set(db, { at: nowMs, picked });
  return picked;
}

/** THE RULE, with the list in hand (the call door has it from a read of its own): is this role, coming from where this request says, turned away? */
export function linkRefused(picked, role, ev) {
  return rolePicked(picked, role) && clientOf(ev) === 'web';
}

/** Throws AppOnlyError when this person's role is picked and the request comes through the web link. An admin never; nothing picked, never. */
export async function requireLinkAllowed(db, user, ev, nowMs = Date.now()) {
  if (isAdminUser(user)) return true;                       // before the setting is read: whoever can undo it is never the one it stops
  if (clientOf(ev) === 'app') return true;                  // the installed app: nothing to read
  const picked = await linkRoles(db, nowMs);
  if (!rolePicked(picked, user && user.role)) return true;
  throw new AppOnlyError();
}
