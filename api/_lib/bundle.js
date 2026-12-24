/* BUNDLE REPORT -- what a person asks for in minutes or megabytes on the Advance request screen, and the one rule that refuses a request for data (handbook Part 268).

     "(22) Bundle Report: Call Reports renamed/extended to Bundle Report when data-usage permission is granted; Advance request also requests minutes/MB/both,
      routed to accountants' own Bundle Report tab (served/not-served tick); shows minutes usage (as Ripoti does) and the month's top-5 app MB usage;
      auto-rejects an MB request when the #1 app is Instagram/Telegram/Facebook/TikTok."
                                                  -- the owner, 12 Dec 2026, the tasking, item 22 (their own words are not kept; this line is)

   SPLIT IN TWO ON 22 DEC 2026 (handbook Part 271): "Then I wanted the tab to be "bundle reports" Inside have both calls and mbs reports." and "at fedha or finance is where the accountants
   find to deal with bundle requests to pay off.. but at bundle pannel there is just both usage of minutes and mbs" (the owner). The REQUESTS (the list, the tick, the refusal, the way back)
   are a service of Fedha / Finance, still the tab `bundle`, so every role and code that holds it keeps it; the menu entry "Ripoti za vifurushi / Bundle Reports" (`bundlerep`, riding on Call Reports' tab `calls`, so with no tick of its own) holds ONLY the usage, in two
   parts: the talk minutes (the call board's own rollup) and the mobile data (the month's readings the phones sent with their requests: dataReadings below).

   READ AS (each one the owner's to change, in one place):
     - A REQUEST is asked on the Advance request screen, by the person it is for (proved by the device or the linked code exactly as an advance is: bundleWho_ in
       portal-core.js), for MINUTES, for MB, or for both, WITH NO AMOUNT (the owner, 23 Dec 2026: they request without filling how much; the accountant reads the week's usage and decides; the row keeps amount 0).
       A request for both is TWO rows, so the accountants can serve the minutes and refuse the MB. One OPEN request of each kind for a person at a time; a month's Finalize on the
       advance closes nothing here, and nothing here is paid by the system: it is a list of what people asked and what the accountants did.
     - "ROUTED TO ACCOUNTANTS' OWN BUNDLE REPORT TAB": a screen of its own (id bundle), since 22 Dec 2026 a service of Fedha / Finance (it was a tab of the Management part of the menu), ticked on Roles & access for the accountants (the admin holds it). It lists
       the requests of the viewer's zones (a request that carries no zone is seen by those who reach every zone), newest first, with a tick for served and a way to refuse.
     - "SHOWS MINUTES USAGE (AS RIPOTI DOES)": the person's talk minutes of today and of the last seven days (today included), with the share of them spent on portfolio customers (the owner, 23 Dec 2026:
       weekly usage before granting), read from the call board's own company-wide rows (callBoardFromDb_), matched by the name. A month of minutes cannot be shown: call logs are kept about two weeks. A name
       the board does not hold reads a dash, never a nought. The phone sends the mobile data of the same seven days beside the month's (weekOf_ below).
     - "THE MONTH'S TOP-5 APP MB USAGE" can only come from the phone: the installed app reads the month's MOBILE DATA of each app (Android's usage access permission) and the
       Advance request screen, which runs inside the app, sends that read WITH the request. The server keeps the top apps on the request (one snapshot, no table of its
       own, no daily upload, nothing on /api/upload or /api/call). A request made from a browser, from an older app or before the permission is given carries no usage: it
       is filed, said so on the report, and never refused for it.
     - "AUTO-REJECTS AN MB REQUEST WHEN THE #1 APP IS ...": an MB request whose month's biggest data user is on the list is filed REFUSED, with the reason in words, by the
       system. The list is the owner's four names (Settings BUNDLE_SOCIAL_APPS holds it; blank = Instagram, Telegram, Facebook, TikTok; a dash switches the rule off). The app is
       matched by the name the phone shows for it (Instagram Lite is Instagram; Messenger is not Facebook), by the package name only where the phone sent no name. A minimum
       (Settings BUNDLE_AUTO_REJECT_MIN_MB, blank = none) lets the owner say the rule only applies once that app has used that many MB. An accountant may open a refused
       request again, so a wrong match is never final. A minutes request is never touched by this rule.
     - WHAT THE PERSON WHO ASKS IS TOLD (the owner, 23 Dec 2026, handbook Part 300): nothing of the reading. They are asked to allow auto updates or to update the app, and a refusal of the system names no app
       (staffReason below). The accountants keep every detail.
     - WHAT IT CANNOT DO: a person who forges the request from a browser sends no (or false) usage; the report shows where the usage was read.
   Pure rules only, no imports (the same shape as recommendations.js): the functions that read the book are in portal-core.js. */

/** The migration that makes the table the requests are kept in. Until it is run nothing can be asked, and the screens say so and name it. */
export const BUNDLE_FILE = 'db/RUN-ME-130-bundle-requests.sql';

/** The Settings rows: the owner's list of apps, and the optional minimum. */
export const BUNDLE_SOCIAL_KEY = 'BUNDLE_SOCIAL_APPS';
export const BUNDLE_MIN_MB_KEY = 'BUNDLE_AUTO_REJECT_MIN_MB';
export const BUNDLE_SOCIAL_DEFAULT = 'Instagram, Telegram, Facebook, TikTok';

export const BUNDLE_KINDS = ['minutes', 'mb'];
export const BUNDLE_STATUSES = ['open', 'served', 'rejected'];
/** The days of usage the accountants see before granting: today and the six before it. */
export const BUNDLE_WEEK_DAYS = 7;
export const BUNDLE_NOTE_MAX = 200;
export const BUNDLE_REASON_MAX = 200;
/** The apps kept on a request's snapshot, and the apps the screens draw. */
export const BUNDLE_APPS_KEPT = 10;
export const BUNDLE_APPS_SHOWN = 5;
/** How far back the decided requests are read (the open ones are read whatever their age). */
export const BUNDLE_WINDOW_DAYS = 45;
/** A request's own list on the requester's screen. */
export const BUNDLE_MINE_SHOWN = 15;

const EAT_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const monthOf = ms => new Date(ms + EAT_MS).toISOString().slice(0, 7);
/** One line of plain text: control characters and runs of blanks become one space, then cut. */
const one = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const words = s => String(s == null ? '' : s).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const fmt = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** The owner's list of apps, as the labels they typed (at most 20, at most 40 characters each). Blank (nothing typed) is the owner's four names; something typed that holds no
    name at all (a dash) is an EMPTY list, which switches the rule off. */
export function socialList(raw) {
  const given = String(raw == null ? '' : raw);
  const text = given.trim() ? given : BUNDLE_SOCIAL_DEFAULT;
  const seen = new Set(), out = [];
  for (const part of text.split(/[,;\n|]+/)) {
    const label = one(part, 40);
    const key = words(label).join('');
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(label);
    if (out.length >= 20) break;
  }
  return out;
}

/** The minimum MB the app must have used before the rule applies: a whole number above nought, or null (no minimum). Anything else typed is no minimum. */
export function minMbOf(raw) {
  const t = String(raw == null ? '' : raw).replace(/[,\s]/g, '');
  if (!t) return null;
  const n = Number(t);
  return Number.isInteger(n) && n > 0 && n <= 10000000 ? n : null;
}

/** Whether the list's entry names this app. By the name the phone shows: every word of the entry, in order, begins the app's name ("Instagram" is "Instagram Lite" and "Telegram X";
    "Messenger" is not "Facebook"), or the two read the same with the blanks taken out ("Tik Tok" is "TikTok"). Where the phone sent no name the package name is read instead: the
    entry, whole, is one of the package's words ("com.instagram.android"). */
export function appMatches(app, entry) {
  const ew = words(entry);
  if (!ew.length || !app) return false;
  const lw = words(app.app);
  if (lw.length) return (ew.length <= lw.length && ew.every((w, i) => lw[i] === w)) || lw.join('') === ew.join('');
  return words(app.pkg).includes(ew.join(''));
}

/** A request, as the page sent it: what is asked for (minutes, MB or both) and a note. NO AMOUNT (the owner, 23 Dec 2026): the accountant reads the person's week and decides, and the row keeps
    amount 0. A page that still sends numbers in `minutes` / `mb` asks for those kinds. Answers { ok, asks: [{ kind, amount: 0 }], note } or { ok: false, why } (said to the person as it stands). */
export function cleanAsk(p) {
  const q = p || {};
  const kind = String(q.kind == null ? '' : q.kind).trim().toLowerCase();
  const said = v => { const t = String(v == null || v === false ? '' : v).replace(/[,\s]/g, ''); return !!t && t !== '0'; };
  const minutes = kind === 'minutes' || kind === 'both' || said(q.minutes), mb = kind === 'mb' || kind === 'both' || said(q.mb);
  if (!minutes && !mb) return { ok: false, why: 'Chagua dakika, MB au vyote viwili. / Choose minutes, MB or both.' };
  const asks = [];
  if (minutes) asks.push({ kind: 'minutes', amount: 0 });
  if (mb) asks.push({ kind: 'mb', amount: 0 });
  return { ok: true, asks, note: one(q.note, BUNDLE_NOTE_MAX) || null };
}

/** THE USAGE THE PHONE READ, as it arrives: { since, until, apps: [{ pkg, app, mb }] } (epoch milliseconds; MB of mobile data each app used between them). Taken only when it covers
    THIS month (East Africa time) up to a moment within the last day, so a snapshot of another month, or an old one, is not read as this month's. Each app is cleaned (a short plain name,
    a package name of letters, digits, dots, dashes and underscores, a number of MB), the same app counted once, those that used under one MB left out, the rest ranked by MB
    (ties by name) and the first BUNDLE_APPS_KEPT kept; `total` is every accepted app's MB, kept or not. Answers { ok: true, usage } or { ok: false, why }: 'none' (nothing was sent: the
    request simply carries no usage), 'shape', 'stale' or 'month'. */
export function cleanUsage(raw, nowMs) {
  if (raw == null || raw === '' || raw === false) return { ok: false, why: 'none' };
  if (typeof raw !== 'object' || !Array.isArray(raw.apps)) return { ok: false, why: 'shape' };
  const since = Number(raw.since), until = Number(raw.until);
  if (!Number.isFinite(since) || !Number.isFinite(until) || since > until) return { ok: false, why: 'shape' };
  if (until > nowMs + 30 * 60 * 1000 || until < nowMs - DAY_MS) return { ok: false, why: 'stale' };
  if (monthOf(until) !== monthOf(nowMs)) return { ok: false, why: 'month' };
  const monthStart = Date.parse(monthOf(nowMs) + '-01T00:00:00Z') - EAT_MS;
  if (Math.abs(since - monthStart) > 2 * DAY_MS) return { ok: false, why: 'month' };
  const all = appsRead_(raw.apps);
  const usage = { since: Math.round(since), until: Math.round(until), total: all.reduce((s, a) => s + a.mb, 0), apps: all.slice(0, BUNDLE_APPS_KEPT) };
  const week = weekOf_(raw.week, nowMs);
  if (week) usage.week = week;
  return { ok: true, usage };
}

/** The apps of one reading, cleaned: each counted once, those under one MB left out, biggest first (ties by name). */
function appsRead_(list) {
  const by = new Map();
  for (const a of list.slice(0, 300)) {
    if (!a || typeof a !== 'object') continue;
    const mb = Number(a.mb);
    if (!Number.isFinite(mb) || mb < 0.5 || mb > 10000000) continue;
    const pkg = /^[A-Za-z0-9._-]{1,120}$/.test(String(a.pkg == null ? '' : a.pkg)) ? String(a.pkg) : '';
    const app = one(a.app, 40);
    const key = pkg || app.toLowerCase();
    if (!key) continue;
    const cur = by.get(key);
    if (cur) cur.mb += mb; else by.set(key, { app, pkg, mb });
  }
  return [...by.values()].map(a => ({ app: a.app, pkg: a.pkg, mb: Math.round(a.mb) })).filter(a => a.mb >= 1)
    .sort((x, y) => y.mb - x.mb || String(x.app || x.pkg).localeCompare(String(y.app || y.pkg)));
}

/** THE LAST SEVEN DAYS OF THE SAME PHONE'S READING (the owner, 23 Dec 2026): { since, until, total }, or null when none was sent or it is not the seven days up to now (a day of tolerance). Only the
    total is kept: what the accountant weighs before granting. */
function weekOf_(raw, nowMs) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.apps)) return null;
  const since = Number(raw.since), until = Number(raw.until);
  if (!Number.isFinite(since) || !Number.isFinite(until) || until > nowMs + 30 * 60 * 1000 || until < nowMs - DAY_MS) return null;
  if (Math.abs(until - since - BUNDLE_WEEK_DAYS * DAY_MS) > DAY_MS) return null;
  return { since: Math.round(since), until: Math.round(until), total: appsRead_(raw.apps).reduce((s, a) => s + a.mb, 0) };
}

/** How many of the whole list's apps the Mobile data part draws, biggest first. */
export const BUNDLE_USE_APPS_SHOWN = 10;

/** The first moment of the month `nowMs` is in (East Africa time), as the text the table is asked from. */
export function monthStartIso(nowMs) {
  return new Date(Date.parse(monthOf(nowMs) + '-01T00:00:00Z') - EAT_MS).toISOString();
}

/** THE MONTH'S MOBILE DATA, ONE READING A PERSON (the Bundle Reports tab, handbook Part 271). `rows` are the requests of the month that carry a reading, as the table keeps them (staff_id, staff_name,
    staff_role, zone, team, created_at, data_usage). A person's reading is the LATEST one the phone sent (the moment it was read, then the moment the request was made): an older reading of the same
    person never stands beside it, and the same person asking twice is one person. A person is the registry ID the request names, else the name with its blanks and capitals taken out. The apps are
    the ten kept on the request (cleanUsage), biggest first; the person's month is the total the phone's whole read came to (what was kept, when the request carries no total).
    Answers { people, apps, totals }: people biggest month first (ties by name), `apps` the whole list's apps added up over those readings (an app is the package name, else the name), biggest first,
    BUNDLE_USE_APPS_SHOWN of them, with how many people it was in; `totals` the number of people, the month's MB added up, the average a person and the biggest app. Nothing here reads anything else:
    a person who asked for no MB, or whose phone sent no reading, is not in it, and the screen says so. */
export function dataReadings(rows) {
  const latest = new Map();
  for (const r of rows || []) {
    const du = r && r.data_usage && typeof r.data_usage === 'object' ? r.data_usage : null;
    if (!du || !Array.isArray(du.apps) || !Number.isFinite(Number(du.until))) continue;
    const name = one(r.staff_name, 80);
    const key = personKey_(r);
    if (!key) continue;
    const at = Number(du.until), made = String(r.created_at || '');
    const cur = latest.get(key);
    if (cur && (cur.at > at || (cur.at === at && cur.made >= made))) continue;
    latest.set(key, { at, made, r, du, name });
  }
  const people = [], byApp = new Map();
  let all = 0;
  for (const { at, r, du, name } of latest.values()) {
    const apps = du.apps.filter(a => a && typeof a === 'object' && Number.isFinite(Number(a.mb)) && Number(a.mb) > 0)
      .map(a => ({ name: one(a.app, 40) || one(a.pkg, 120), pkg: one(a.pkg, 120), mb: Math.round(Number(a.mb)) }))
      .filter(a => a.name)
      .sort((x, y) => y.mb - x.mb || x.name.localeCompare(y.name));
    const kept = apps.reduce((t, a) => t + a.mb, 0);
    const month = Number.isFinite(Number(du.total)) && Number(du.total) > 0 ? Math.round(Number(du.total)) : kept;
    for (const a of apps) {
      const k = (a.pkg || a.name).toLowerCase();
      const cur = byApp.get(k) || { name: a.name, mb: 0, people: 0 };
      cur.mb += a.mb; cur.people += 1;
      byApp.set(k, cur);
    }
    all += month;
    people.push({ name, role: r.staff_role || null, zone: r.zone || null, team: r.team || null, monthMb: month, readUntil: new Date(at).toISOString(),
      topApp: apps[0] ? apps[0].name : null, topMb: apps[0] ? apps[0].mb : null, apps: apps.slice(0, BUNDLE_APPS_SHOWN).map(a => ({ name: a.name, mb: a.mb })) });
  }
  people.sort((x, y) => y.monthMb - x.monthMb || x.name.localeCompare(y.name));
  const list = [...byApp.values()].sort((x, y) => y.mb - x.mb || x.name.localeCompare(y.name));
  return { people, apps: list.slice(0, BUNDLE_USE_APPS_SHOWN),
    totals: { people: people.length, totalMb: all, avgMb: people.length ? Math.round(all / people.length) : null, top: list[0] || null } };
}

/** Who a row is about: the registry ID it names, else the name with its blanks and capitals taken out; '' for neither. */
function personKey_(r) {
  if (r.staff_id) return 'id:' + String(r.staff_id);
  const n = words(one(r.staff_name, 80)).join('');
  return n ? 'name:' + n : '';
}

/** Why a phone has nothing to send, when it says so itself: 'wait' (auto updates not allowed yet), 'old' (an app before version 21) or 'cannot' (the app can read nothing on this phone:
    Android 9 or older). One list, for the door that keeps the word and the report that shows it. */
export const PHONE_WHY = ['wait', 'old', 'cannot'];

/** THE PHONES STILL WAITED FOR (handbook Part 316, addendum): the rows of the month where the phone itself said why it has nothing to send ({ state }), one a person,
    the latest, and nobody who has a reading. Sorted by zone, team and name, the way they are chased. */
export function dataWaiting(rows) {
  const read = new Set(), latest = new Map();
  for (const r of rows || []) {
    const du = r && r.data_usage && typeof r.data_usage === 'object' ? r.data_usage : null;
    const key = du ? personKey_(r) : '';
    if (!key) continue;
    if (Array.isArray(du.apps)) { read.add(key); continue; }
    if (!PHONE_WHY.includes(du.state)) continue;
    const cur = latest.get(key);
    if (!cur || String(cur.created_at || '') < String(r.created_at || '')) latest.set(key, r);
  }
  return [...latest].filter(([key]) => !read.has(key))
    .map(([, r]) => ({ name: one(r.staff_name, 80), role: r.staff_role || null, zone: r.zone || null, team: r.team || null, why: r.data_usage.state }))
    .sort((x, y) => String(x.zone || '').localeCompare(String(y.zone || '')) || String(x.team || '').localeCompare(String(y.team || '')) || x.name.localeCompare(y.name));
}

/** THE ONE RULE: should an MB request be refused for what the phone read? `usage` is cleanUsage's (or null: nothing read), `list` is socialList's, `minMb` is minMbOf's.
    Answers { state: 'none' | 'ok' | 'refused', top: the biggest app or null, why: the words when refused }. Nothing is refused when no usage was read, when the biggest app is not on the list,
    or when it used less than the minimum. */
export function mbDecision(usage, list, minMb) {
  if (!usage || !Array.isArray(usage.apps)) return { state: 'none', top: null, why: null };
  const top = usage.apps[0] || null;
  if (!top) return { state: 'ok', top: null, why: null };
  const hit = (list || []).some(e => appMatches(top, e));
  if (!hit || (minMb != null && top.mb < minMb)) return { state: 'ok', top, why: null };
  const name = top.app || top.pkg;
  return { state: 'refused', top, why: 'Ombi la MB limekataliwa kiotomatiki: programu iliyotumia data nyingi zaidi kwenye simu yako mwezi huu ni ' + name + ' (' + fmt(top.mb) + ' MB), na iko kwenye orodha ya programu zinazokataza ombi la MB. '
    + '/ The MB request was refused automatically: the app that used the most data on your phone this month is ' + name + ' (' + fmt(top.mb) + ' MB), which is on the list of apps that refuse an MB request.' };
}

/** WHAT THE PERSON WHO ASKED IS TOLD OF A REFUSAL (the owner, 23 Dec 2026, handbook Part 300): a refusal made by the system names no app, no list and no megabytes of theirs. The row keeps the
    reason in full for the accountants (mbDecision above); a reason an accountant wrote stands as they wrote it. */
export const BUNDLE_STAFF_REFUSED = 'Ombi la MB limekataliwa. Wasiliana na wahasibu. / The MB request was refused. Please see the accountants.';
export const staffReason = row => (row && row.auto ? BUNDLE_STAFF_REFUSED : (row && row.reject_reason) || null);

/** A manual refusal's words: three characters at least, a line, cut. Answers the words or null. */
export function cleanReason(v) {
  const t = one(v, BUNDLE_REASON_MAX);
  return t.length >= 3 ? t : null;
}

/** Talk seconds as whole minutes for the report (a half minute counts up); null stays null (not known), never nought. */
export function secsToMinutes(s) {
  if (s == null || !Number.isFinite(Number(s))) return null;
  return Math.round(Number(s) / 60);
}

/** The words a status is shown by on the requester's screen and the report; the page draws them as they stand. */
export function statusWords(status, auto) {
  if (status === 'served') return '✅ Imehudumiwa / Served';
  if (status === 'rejected') return '⛔ ' + (auto ? 'Imekataliwa na mfumo / Refused by the system' : 'Imekataliwa / Refused');
  return '⬜ Haijahudumiwa / Not served';
}
