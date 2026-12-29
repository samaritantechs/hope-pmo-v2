/* THE BUNDLE REPORT (handbook Part 268). The owner, 12 Dec 2026, the tasking, item 22:

     "Advance request also requests minutes/MB/both, routed to accountants' own Bundle Report tab (served/not-served tick); shows minutes usage (as Ripoti does) and the month's
      top-5 app MB usage; auto-rejects an MB request when the #1 app is Instagram/Telegram/Facebook/TikTok."

   Held here, through the real door (portalApi), with made-up people and made-up codes:
     - THE RULES (api/_lib/bundle.js): the owner's list of apps and how a name is matched to it, the one minimum, the ask (whole numbers, ceilings, a note), the usage the phone
       read (this month only, a recent moment, ranked, capped), the one decision (refuse when the biggest app is on the list), the words of a refusal and of a status;
     - WHO A REQUEST IS FOR: decided exactly as an advance request decides it (the device of a team code, a personal code that carries a Staff ID; a person nothing proves
       files for nobody and is told why; a name is chosen only by an admin, by customer service off its roster and on a book that cannot prove anybody: handbook Part 332):
       the two are run side by side over every kind of sign-in and must file for the same person or refuse in the same words;
     - THE ASK: one row for each kind (both is two rows), one open request of a kind at a time (also when two presses arrive together), one press is one request, the system's own
       refusal of an MB request (the default list, the owner's list, a dash, a minimum), a request with no usage or with a usage that cannot be taken is open and says so;
     - THE CARD ON THE ADVANCE REQUEST SCREEN (bundleMine): who it would be for, the person's own latest requests only when the server PROVED who they are;
     - THE REPORT (bundleList): the zones the viewer reaches (a request with no zone is for those who reach every zone), the window, the totals, the talk minutes as the call
       board holds them (a dash, never a nought, for a name it does not hold), the apps a request carried, ONE rollup for a crowd of accountants;
     - THE DECISIONS (serve, take the tick off, refuse with a reason, open again): the zone, the status they start from, two accountants at once, a person who already has another
       open request of the kind, the view-only wall;
     - THE TABLE (db/RUN-ME-130) holds every column the server writes and reads, and a book without it is told so, naming the file;
     - THE DOOR, THE COST, THE WORDS: the tab gates, the audit list (no note and no reason in the record), no access code or team code in any answer, the reads each screen pays,
       nothing on /api/upload or /api/call, and nothing staff read says a word of the write-off.
   Every name below is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakeDb } from './fake-db.mjs';
import { findWords, STAFF_WORDS } from './staff-words.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const B = await import('../api/_lib/bundle.js');
const { portalApi, PORTAL_FUNCTIONS } = await import('../api/_lib/portal-core.js');
const { AUDITED, subjectOf } = await import('../api/_lib/audit.js');
const { EXTRA_TABS } = await import('../api/_lib/auth.js');
const { CARDS, TAB_KEYS } = await import('../api/_lib/claudian-cards-data.js');
const { FAQ } = await import('../api/_lib/claudian-faq.js');
const { TAB_NOTES } = await import('../api/_lib/claudian-knowledge.js');

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-21T09:00:00Z');            // a Monday, noon East Africa time: this month is December, this week runs 21 to 27 December
const MIN = 60 * 1000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const MONTH_START = Date.parse('2026-11-30T21:00:00Z');   // 1 December, 00:00 East Africa time
const iso = ms => new Date(ms).toISOString();
const SIX = ['bundleMine', 'bundleRequest', 'bundleList', 'bundleServe', 'bundleReject', 'bundleReopen'];
const WRITES = ['bundleRequest', 'bundleServe', 'bundleReject', 'bundleReopen'];

/* ---------------- the pure rules ---------------- */

test('THE CONSTANTS: the file the screens name, the two Settings rows, the owner\'s four names, the ceilings, the apps kept and drawn, the windows', () => {
  assert.equal(B.BUNDLE_FILE, 'db/RUN-ME-130-bundle-requests.sql');
  assert.ok(fs.existsSync(new URL('../' + B.BUNDLE_FILE, import.meta.url)), 'the file the screens name is there');
  assert.equal(B.BUNDLE_SOCIAL_KEY, 'BUNDLE_SOCIAL_APPS');
  assert.equal(B.BUNDLE_MIN_MB_KEY, 'BUNDLE_AUTO_REJECT_MIN_MB');
  assert.equal(B.BUNDLE_SOCIAL_DEFAULT, 'Instagram, Telegram, Facebook, TikTok');
  assert.deepEqual(B.BUNDLE_KINDS, ['minutes', 'mb']);
  assert.deepEqual(B.BUNDLE_STATUSES, ['open', 'served', 'rejected']);
  assert.equal(B.BUNDLE_LIMITS, undefined, 'no amount is asked, so there is no ceiling (the owner, 23 Dec 2026)'); assert.equal(B.BUNDLE_WEEK_DAYS, 7);
  assert.equal(B.BUNDLE_NOTE_MAX, 200); assert.equal(B.BUNDLE_REASON_MAX, 200);
  assert.equal(B.BUNDLE_APPS_KEPT, 10); assert.equal(B.BUNDLE_APPS_SHOWN, 5);
  assert.equal(B.BUNDLE_WINDOW_DAYS, 45); assert.equal(B.BUNDLE_MINE_SHOWN, 15);
});

test('THE OWNER\'S LIST OF APPS: blank is the four names, a dash is an empty list (the rule off), separators are comma, semicolon, line break and bar, a name once, cut and capped', () => {
  const four = ['Instagram', 'Telegram', 'Facebook', 'TikTok'];
  for (const blank of ['', '   ', null, undefined]) assert.deepEqual(B.socialList(blank), four, 'nothing typed: the owner\'s four names');
  assert.deepEqual(B.socialList('-'), [], 'a dash holds no name: the rule is off');
  assert.deepEqual(B.socialList(' - , - '), []);
  assert.deepEqual(B.socialList('WhatsApp; Snapchat\nTik Tok | tiktok, TIKTOK'), ['WhatsApp', 'Snapchat', 'Tik Tok'], 'a name once, however it is spelt or spaced; the first spelling stands');
  assert.equal(B.socialList('x'.repeat(100))[0].length, 40, 'a name is cut at 40 characters');
  assert.equal(B.socialList(Array.from({ length: 30 }, (_, i) => 'App' + i).join(',')).length, 20, 'twenty names at most');
  assert.doesNotThrow(() => B.socialList({}));
  assert.doesNotThrow(() => B.socialList(12345));
});

test('THE MINIMUM: a whole number above nought is a minimum, anything else typed is no minimum', () => {
  for (const none of ['', null, undefined, '0', '-5', '12.5', 'abc', '10000001', ' ']) assert.equal(B.minMbOf(none), null, JSON.stringify(none));
  assert.equal(B.minMbOf('500'), 500);
  assert.equal(B.minMbOf('1,500'), 1500);
  assert.equal(B.minMbOf(' 2 000 '), 2000);
  assert.equal(B.minMbOf('10000000'), 10000000);
});

test('AN APP IS MATCHED BY THE NAME THE PHONE SHOWS: whole words in order ("Instagram" is "Instagram Lite"), blanks aside ("Tik Tok" is "TikTok"); "Messenger" is not "Facebook"; the package name only where the phone sent no name', () => {
  const m = B.appMatches;
  assert.ok(m({ app: 'Instagram', pkg: '' }, 'Instagram'));
  assert.ok(m({ app: 'Instagram Lite', pkg: 'com.instagram.lite' }, 'instagram'));
  assert.ok(m({ app: 'Telegram X', pkg: '' }, 'Telegram'));
  assert.ok(m({ app: 'TikTok', pkg: '' }, 'Tik Tok'));
  assert.ok(m({ app: 'Tik Tok', pkg: '' }, 'TikTok'));
  assert.ok(!m({ app: 'Messenger', pkg: 'com.facebook.orca' }, 'Facebook'), 'a different app of the same company is a different app');
  assert.ok(!m({ app: 'Instagrammer', pkg: '' }, 'Instagram'), 'whole words, not the start of one');
  assert.ok(!m({ app: 'Followers for Instagram', pkg: '' }, 'Instagram'), 'the entry has to BEGIN the name: a word further in is another app');
  assert.ok(!m({ app: 'Tok Tik', pkg: '' }, 'Tik Tok'), 'the words of an entry come in the order the entry gives them');
  assert.ok(m({ app: '', pkg: 'com.instagram.android' }, 'Instagram'), 'no name: the package is read');
  assert.ok(!m({ app: 'Camera', pkg: 'com.instagram.android' }, 'Instagram'), 'a name was sent: it decides, the package does not');
  assert.ok(!m({ app: '', pkg: 'com.instagrammer.app' }, 'Instagram'));
  assert.ok(!m(null, 'Instagram'));
  assert.ok(!m({ app: 'Instagram', pkg: '' }, ''));
  assert.ok(!m({ app: 'Instagram', pkg: '' }, '--'));
});

test('THE ASK: minutes, MB or both, AND NO AMOUNT (the owner, 23 Dec 2026), a note; a refusal says it in both languages and writes nothing', () => {
  assert.deepEqual(B.cleanAsk({ kind: 'minutes' }), { ok: true, asks: [{ kind: 'minutes', amount: 0 }], note: null });
  assert.deepEqual(B.cleanAsk({ kind: 'mb', note: '  for\n the\tfield  ' }), { ok: true, asks: [{ kind: 'mb', amount: 0 }], note: 'for the field' });
  assert.deepEqual(B.cleanAsk({ kind: 'both' }).asks, [{ kind: 'minutes', amount: 0 }, { kind: 'mb', amount: 0 }], 'both: minutes first, then MB');
  // a page still on the older form sends numbers: they ask for those kinds, and no amount is kept
  assert.deepEqual(B.cleanAsk({ minutes: '30' }).asks, [{ kind: 'minutes', amount: 0 }]);
  assert.deepEqual(B.cleanAsk({ minutes: 20, mb: '1,500' }).asks, [{ kind: 'minutes', amount: 0 }, { kind: 'mb', amount: 0 }]);
  assert.equal(B.cleanAsk({ kind: 'mb', note: 'x'.repeat(300) }).note.length, B.BUNDLE_NOTE_MAX);
  const refuse = p => { const r = B.cleanAsk(p); assert.equal(r.ok, false, JSON.stringify(p)); assert.match(r.why, /Choose minutes, MB or both/, JSON.stringify(p)); assert.ok(r.why.includes(' / '), 'both languages: ' + r.why); };
  for (const p of [undefined, null, {}, { kind: '' }, { kind: 'airtime' }, { minutes: '', mb: '' }, { minutes: '0', mb: '0' }, { minutes: false }]) refuse(p);
});

test('THE SEVEN DAYS BEFORE GRANTING (the owner, 23 Dec 2026): the phone\'s week is kept as one total beside the month, and only when it is the seven days up to now', () => {
  const week = (list, over = {}) => ({ since: NOW - 7 * DAY, until: NOW - 5 * MIN, apps: list, ...over });
  const got = B.cleanUsage(usageOf([app('Chrome', 900, 'com.c')], { week: week([app('Chrome', 300, 'com.c'), app('Maps', 100.4, 'com.m'), app('Tiny', 0.2, 'com.t')]) }), NOW).usage;
  assert.deepEqual(got.week, { since: NOW - 7 * DAY, until: NOW - 5 * MIN, total: 400 }, 'every app of the week added, none named');
  assert.equal(got.total, 900, 'and the month is as it was');
  for (const [why, w] of [['none sent', undefined], ['not seven days', week([app('A', 5)], { since: NOW - 3 * DAY })], ['a month, not a week', week([app('A', 5)], { since: NOW - 30 * DAY })],
    ['old', week([app('A', 5)], { since: NOW - 9 * DAY, until: NOW - 2 * DAY })], ['no apps', { since: NOW - 7 * DAY, until: NOW }], ['text', 'x']]) {
    const u = B.cleanUsage(usageOf([app('Chrome', 900, 'com.c')], { week: w }), NOW);
    assert.equal(u.ok, true, why); assert.equal(u.usage.week, undefined, why + ': no week is made up');
  }
});

const usageOf = (list, over = {}) => ({ since: MONTH_START, until: NOW - 5 * MIN, apps: list, ...over });
const app = (name, mb, pkg = '') => ({ app: name, mb, pkg });

test('THE USAGE THE PHONE READ: this month only, a recent moment, each app once, ranked, ten kept, the total of every app accepted', () => {
  const ok = B.cleanUsage(usageOf([app('Alpha', 120.4, 'com.a.b'), app('Gamma', 900, 'com.c'), app('Alpha', 30, 'com.a.b'), app('Tiny', 0.4, 'com.tiny'), app('Beta', 150, 'com.b'), app('Alpha Two', 150, 'com.a2')]), NOW);
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.usage.apps.map(a => [a.app, a.mb]), [['Gamma', 900], ['Alpha', 150], ['Alpha Two', 150], ['Beta', 150]], 'the same app once (120 and 30 are 150); under half a MB left out; ties by name');
  assert.equal(ok.usage.total, 1350);
  assert.equal(ok.usage.since, MONTH_START); assert.equal(ok.usage.until, NOW - 5 * MIN);
  const many = B.cleanUsage(usageOf(Array.from({ length: 12 }, (_, i) => app('App' + String(i).padStart(2, '0'), 100 + i * 10, 'com.app' + i))), NOW);
  assert.equal(many.usage.apps.length, B.BUNDLE_APPS_KEPT, 'ten are kept');
  assert.equal(many.usage.total, Array.from({ length: 12 }, (_, i) => 100 + i * 10).reduce((s, n) => s + n, 0), 'the total counts every app accepted, kept or not');
  assert.equal(many.usage.apps[0].app, 'App11', 'the biggest first');
  // a package name that is not a package name is no package; an app with neither is no app; nonsense entries are skipped
  const odd = B.cleanUsage(usageOf([app('Plain', 50, 'bad pkg!'), app('', 40, ''), null, 'x', app('Neg', -5, 'com.neg'), app('Nan', 'lots', 'com.nan'), app('Huge', 1e9, 'com.huge'), app('Fine', 60, 'com.fine')]), NOW);
  assert.deepEqual(odd.usage.apps.map(a => [a.app, a.pkg, a.mb]), [['Fine', 'com.fine', 60], ['Plain', '', 50]]);
  assert.equal(B.cleanUsage(usageOf([]), NOW).ok, true, 'an empty read is a read: nobody used any data');
  assert.deepEqual(B.cleanUsage(usageOf([]), NOW).usage.apps, []);
  // an app listed twice, each time under half a MB, is left out: the cut is made on each entry, before the same app is counted once
  const twice = B.cleanUsage(usageOf([app('Tiny', 0.4, 'com.tiny'), app('Tiny', 0.4, 'com.tiny'), app('Big', 50, 'com.big')]), NOW);
  assert.deepEqual(twice.usage.apps.map(a => a.app), ['Big']); assert.equal(twice.usage.total, 50);
  // only the first 300 apps a phone sends are read: a phone (or a forged request) that sends thousands cannot make the server read them all
  const flood = B.cleanUsage(usageOf(Array.from({ length: 330 }, (_, i) => app('Flood' + String(i).padStart(3, '0'), i === 320 ? 5000 : 10, 'com.flood' + i))), NOW);
  assert.equal(flood.usage.total, 300 * 10, 'the 300 first apps are counted and the rest are not');
  assert.equal(flood.usage.apps[0].app, 'Flood000', 'the app at the 321st place, however much it used, was never read');
});

test('A USAGE READ THAT CANNOT BE TAKEN SAYS WHY (none, shape, stale, month): nothing sent, nonsense, old or from the future, another month, a start far from the 1st', () => {
  for (const nothing of [null, undefined, '', false]) assert.deepEqual(B.cleanUsage(nothing, NOW), { ok: false, why: 'none' });
  for (const raw of ['x', 5, {}, { apps: 'no' }, usageOf([], { since: NOW, until: NOW - MIN }), usageOf([], { since: 'a' }), usageOf([], { until: NaN })]) assert.deepEqual(B.cleanUsage(raw, NOW), { ok: false, why: 'shape' }, JSON.stringify(raw));
  assert.deepEqual(B.cleanUsage(usageOf([], { until: NOW + 31 * MIN }), NOW), { ok: false, why: 'stale' }, 'a clock in the future');
  assert.equal(B.cleanUsage(usageOf([], { until: NOW + 29 * MIN }), NOW).ok, true, 'a clock a little fast is forgiven');
  assert.deepEqual(B.cleanUsage(usageOf([], { until: NOW - 25 * HOUR }), NOW), { ok: false, why: 'stale' }, 'a day old');
  assert.equal(B.cleanUsage(usageOf([], { until: NOW - 23 * HOUR }), NOW).ok, true);
  // the END of the read has to fall in THIS month too: a phone's clock a few minutes ahead, just past midnight at the month's end, is not a read of this month (its start alone would pass)
  const eve = Date.parse('2026-12-31T20:50:00Z');                      // 23:50 on 31 December, East Africa time
  assert.deepEqual(B.cleanUsage(usageOf([], { until: eve + 20 * MIN }), eve), { ok: false, why: 'month' }, 'a read that ends at ten past midnight, in January');
  assert.equal(B.cleanUsage(usageOf([], { until: eve + 5 * MIN }), eve).ok, true, 'five minutes ahead is still December');
  const early = Date.parse('2026-12-01T02:00:00Z');                    // 1 December, 05:00 East Africa time
  assert.deepEqual(B.cleanUsage(usageOf([], { since: Date.parse('2026-10-31T21:00:00Z'), until: Date.parse('2026-11-30T20:00:00Z') }), early), { ok: false, why: 'month' }, 'a read of last month (November, read at five in the morning on 1 December)');
  assert.deepEqual(B.cleanUsage(usageOf([], { until: Date.parse('2026-11-30T20:00:00Z') }), early), { ok: false, why: 'shape' }, 'a read that ends before it starts is no read at all');
  assert.deepEqual(B.cleanUsage(usageOf([], { since: MONTH_START - 3 * DAY }), NOW), { ok: false, why: 'month' }, 'a start three days before the 1st');
  assert.deepEqual(B.cleanUsage(usageOf([], { since: MONTH_START + 3 * DAY }), NOW), { ok: false, why: 'month' }, 'a start three days after it');
  assert.equal(B.cleanUsage(usageOf([], { since: MONTH_START + DAY }), NOW).ok, true, 'a day of slack either side of the 1st');
  // THE MONTH IS EAST AFRICA'S, NOT UTC'S: half past midnight on 1 December there is still 30 November in UTC
  const justPast = Date.parse('2026-11-30T21:30:00Z');
  assert.equal(B.cleanUsage(usageOf([app('Alpha', 10, 'com.a')], { until: Date.parse('2026-11-30T21:20:00Z') }), justPast).ok, true);
  assert.equal(B.staffReason({ auto: true, reject_reason: 'Instagram (3,200 MB)' }), B.BUNDLE_STAFF_REFUSED, 'the system\'s refusal is told plainly'); assert.equal(B.staffReason({ auto: false, reject_reason: 'wrong number' }), 'wrong number', 'an accountant\'s own words stand'); assert.equal(B.staffReason({ auto: false, reject_reason: null }), null); assert.ok(B.BUNDLE_STAFF_REFUSED.includes(' / ') && !/usage|data|app|programu/i.test(B.BUNDLE_STAFF_REFUSED), 'both languages, and nothing of the phone'); // ');
});

test('THE ONE RULE: refuse an MB request only when the biggest app of the month is on the list and has used at least the minimum; nothing read, nothing refused', () => {
  const list = B.socialList('');
  assert.deepEqual(B.mbDecision(null, list, null), { state: 'none', top: null, why: null });
  assert.deepEqual(B.mbDecision({}, list, null), { state: 'none', top: null, why: null });
  assert.deepEqual(B.mbDecision({ apps: [] }, list, null), { state: 'ok', top: null, why: null }, 'a read with no app is a read: nothing to refuse');
  const insta = { apps: [app('Instagram', 3200, 'com.instagram.android'), app('WhatsApp', 900, 'com.whatsapp')] };
  const d = B.mbDecision(insta, list, null);
  assert.equal(d.state, 'refused'); assert.equal(d.top.app, 'Instagram');
  assert.match(d.why, /Instagram \(3,200 MB\)/); assert.ok(d.why.includes(' / ') && /refused automatically/.test(d.why), 'the reason is in both languages and names the app and its MB');
  assert.equal(B.mbDecision({ apps: [app('WhatsApp', 3200, 'com.whatsapp'), app('Instagram', 900)] }, list, null).state, 'ok', 'only the biggest app counts');
  assert.equal(B.mbDecision(insta, [], null).state, 'ok', 'an empty list refuses nothing');
  assert.equal(B.mbDecision(insta, list, 5000).state, 'ok', 'under the minimum');
  assert.equal(B.mbDecision(insta, list, 3200).state, 'refused', 'at the minimum');
  assert.equal(B.mbDecision(insta, list, 3201).state, 'ok');
  assert.equal(B.mbDecision({ apps: [{ app: '', pkg: 'com.instagram.android', mb: 50 }] }, list, null).state, 'refused', 'no name from the phone: the package is read');
});

test('THE SMALL WORDS: a reason is three characters or more, one line, cut; talk seconds are whole minutes and an unknown stays unknown; a status has both languages', () => {
  assert.equal(B.cleanReason('ab'), null); assert.equal(B.cleanReason(null), null); assert.equal(B.cleanReason('   '), null);
  assert.equal(B.cleanReason(' abc '), 'abc'); assert.equal(B.cleanReason('  a\nb\tc '), 'a b c');
  assert.equal(B.cleanReason('x'.repeat(300)).length, B.BUNDLE_REASON_MAX);
  for (const unknown of [null, undefined, 'x', NaN]) assert.equal(B.secsToMinutes(unknown), null, 'not known is not nought');
  assert.equal(B.secsToMinutes(0), 0); assert.equal(B.secsToMinutes(29), 0); assert.equal(B.secsToMinutes(30), 1); assert.equal(B.secsToMinutes(90), 2); assert.equal(B.secsToMinutes(3600), 60);
  assert.equal(B.statusWords('served'), '✅ Imehudumiwa / Served');
  assert.equal(B.statusWords('rejected', false), '⛔ Imekataliwa / Refused');
  assert.equal(B.statusWords('rejected', true), '⛔ Imekataliwa na mfumo / Refused by the system');
  assert.equal(B.statusWords('open'), '⬜ Haijahudumiwa / Not served');
  assert.equal(B.statusWords('anything else'), '⬜ Haijahudumiwa / Not served');
});

/* ---------------- the made-up book ---------------- */

const DAR = 'DAR EAST', MBE = 'MBEYA';
const G1 = 'DGM/001/2026', M1 = 'DMN/003/2026', M2 = 'DMN/004/2026', F1 = 'DFO/005/2026', F2 = 'DFO/006/2026', FG = 'DFO/007/2026', FM = 'DFO/008/2026', I1 = 'DIN/009/2026', X1 = 'DXO/010/2026';
const CODE = { gd: 'ZQ-GD-1101', mm: 'ZQ-MM-1102', mu: 'ZQ-MU-1103', mi: 'ZQ-MI-1104', mx: 'ZQ-MX-1105', mn: 'ZQ-MN-1106', adm: 'ZQ-AD-9001', cs: 'ZQ-CS-2201', a1: 'ZQ-A1-3301', a2: 'ZQ-A2-3302', a3: 'ZQ-A3-3303', a4: 'ZQ-A4-3304', a5: 'ZQ-A5-3305', vw: 'ZQ-VW-3306', nt: 'ZQ-NT-3307' };
const TEAMCODES = ['KON 123', 'UYO 456', 'NOZ 789'];
const SECRETS = [...Object.values(CODE), ...TEAMCODES];

const book = (over = {}) => ({
  settings: [],
  teams: [{ team: 'KONGOWE', zone: DAR, gmo: 'DEMO GMO ONE', team_code: 'KON 123' }, { team: 'UYOLE', zone: MBE, gmo: 'DEMO GMO FAR', team_code: 'UYO 456' }, { team: 'NOZONE', zone: null, gmo: null, team_code: 'NOZ 789' }],
  roles: [{ role: 'GMO', tabs: ['advreq', 'advappr'] }, { role: 'MANAGER', tabs: ['advreq'], approver_role: 'GMO' }, { role: 'FIELD OFFICER', tabs: ['advreq'], approver_role: 'GMO' }, { role: 'CUSTOMER SERVICE', tabs: ['advreq'] }],
  access_codes: [
    { code: CODE.gd, name: 'DEMO GMO ONE', role: 'GMO', teams: ['KONGOWE'], tabs: ['advreq', 'advappr'], staff_id: G1 },
    { code: CODE.mm, name: 'DEMO MANAGER ONE', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advreq'], staff_id: M1 },
    { code: CODE.mu, name: 'DEMO MANAGER TWO', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advreq'] },                          // not linked to any record
    { code: CODE.mi, name: 'DEMO MANAGER GONE', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advreq'], staff_id: I1 },           // linked to an Inactive record
    { code: CODE.mx, name: 'DEMO MANAGER ELSE', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advreq'], staff_id: X1 },           // linked to a record of another role
    { code: CODE.mn, name: 'DEMO MANAGER NONE', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advreq'], staff_id: 'NOPE/000/2026' }, // linked to nobody the registry holds
  ],
  staff_registry: [
    { id: G1, name: 'DEMO GMO ONE', role: 'GMO', zone: DAR, status: 'Active' },
    { id: M1, name: 'DEMO MANAGER ONE', role: 'Manager - KONGOWE', zone: DAR, status: 'Active' },
    { id: M2, name: 'DEMO MANAGER TWO', role: 'Manager - KONGOWE', zone: DAR, status: 'Active' },
    { id: F1, name: 'DEMO OFFICER ONE', role: 'Field Officer - KONGOWE', zone: DAR, status: 'Active' },
    { id: F2, name: 'DEMO OFFICER TWO', role: 'Field Officer - KONGOWE', zone: DAR, status: 'Active' },
    { id: FG, name: 'DEMO OFFICER GONE', role: 'Field Officer - KONGOWE', zone: DAR, status: 'Inactive' },
    { id: FM, name: 'DEMO OFFICER FAR', role: 'Field Officer - UYOLE', zone: MBE, status: 'Active' },
    { id: I1, name: 'DEMO MANAGER GONE', role: 'Manager - KONGOWE', zone: DAR, status: 'Inactive' },
    { id: X1, name: 'DEMO OFFICER ELSE', role: 'Field Officer - KONGOWE', zone: DAR, status: 'Active' },
  ],
  call_users: [
    { user_id: 'U1', name: 'DEMO OFFICER ONE', team: 'KONGOWE', role: 'OFFICER', is_leader: false, device_id: 'dev1', phone: '711000111', staff_id: F1, active: true },
    { user_id: 'U2', name: 'DEMO OFFICER TWO', team: 'KONGOWE', role: 'OFFICER', is_leader: false, device_id: 'dev2', phone: '711000222', staff_id: F2, active: true },
    { user_id: 'U3', name: 'DEMO MANAGER ONE', team: 'KONGOWE', role: 'LEADER', is_leader: true, device_id: 'dev3', phone: '711000333', staff_id: M1, active: true },
  ],
  call_agents: [{ user_id: 'CS1', names: 'DEMO OFFICER ONE, DEMO ROSTER ONLY' }],
  advance_requests: [], bundle_requests: [], audit_log: [],
  ...over,
});
const mk = (over = {}, opts = {}) => fakeDb(book(over), opts);
const FO = { code: 'KON 123', name: 'KONGOWE · F.O', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['advreq'], teamCode: true };
const FO2 = { code: 'KON 123', name: 'KONGOWE · F.O', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['advreq'], teamCode: true };
const MM = { code: CODE.mm, name: 'DEMO MANAGER ONE', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advreq'] };
const mgr = (code, name) => ({ code, name, role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advreq'] });
const ADMIN = { code: CODE.adm, name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'advreq', 'bundle'], allTabs: true };
const CS = { code: CODE.cs, name: 'CUSTOMER SERVICE', role: 'Customer Service', teams: null, tabs: ['advreq'] };
const acc = (code, name, teams, extra = {}) => ({ code, name, role: 'ACCOUNTANT', teams, tabs: ['bundle'], ...extra });
const ACC_DAR = acc(CODE.a1, 'DEMO ACCOUNTANT ONE', ['KONGOWE']);          // reaches DAR EAST
const ACC_MBE = acc(CODE.a2, 'DEMO ACCOUNTANT TWO', ['UYOLE']);            // reaches MBEYA
const ACC_ALL = acc(CODE.a3, 'DEMO ACCOUNTANT THREE', null);               // reaches every zone
const ACC_NOZ = acc(CODE.a4, 'DEMO ACCOUNTANT FOUR', ['NOZONE']);          // teams that carry no zone
const ACC_DAR2 = acc(CODE.a5, 'DEMO ACCOUNTANT FIVE', ['KONGOWE']);        // a second accountant of the same zone
const VIEW = acc(CODE.vw, 'THE VIEWER', null, { readOnly: true, tabs: ['bundle', 'advreq'] });
const NOTAB = { code: CODE.nt, name: 'NO TAB', role: 'MANAGER', teams: ['KONGOWE'], tabs: [] };
const VIEWMGR = { ...mgr(CODE.mu, 'DEMO MANAGER TWO'), readOnly: true };      // a view-only code of a role that can be handed a card

const call = (db, user, fn, args = {}, at = NOW) => portalApi(db, user, fn, args, at);
const refused = (p, status, re) => assert.rejects(p, e => { assert.equal(e.status, status, String(e.message)); if (re) assert.match(e.message, re); return true; });
const settle = async p => { try { return { ok: true, v: await p }; } catch (e) { return { ok: false, status: e.status, message: String(e.message) }; } };
const snap = (db, names) => JSON.stringify(names.map(n => db._dump(n)));
const BEYOND = ['teams', 'access_codes', 'staff_registry', 'call_users', 'call_agents', 'advance_requests', 'settings', 'roles'];     // what a request may never reach
const setting = (key, value) => ({ key, value });
const rowsOf = db => db._dump('bundle_requests');
let seq = 0;
/** One request as the table keeps it. */
const row = (o = {}) => ({ id: 'R' + (++seq), created_at: iso(NOW - 2 * HOUR), staff_id: F1, staff_name: 'DEMO OFFICER ONE', staff_role: 'Field Officer - KONGOWE', zone: DAR, team: 'KONGOWE', kind: 'minutes', amount: 0, note: null,
  asked_by: 'KONGOWE · F.O', asked_role: 'FIELD OFFICER', status: 'open', auto: false, reject_reason: null, decided_by: null, decided_at: null, data_usage: null, top_app: null, top_app_mb: null, ...o });
/** The tables a call read or wrote, in order. */
function watch(db) {
  const names = [];
  const from = db.from.bind(db);
  db.from = n => { names.push(n); return from(n); };
  return names;
}
/** THE DATABASE'S OWN UNIQUE INDEX (RUN-ME-130: one open request of a kind for a person), which the fake does not know: a write that would make a second open request of a kind for a
    staff ID is answered as Postgres answers it. */
function withUniqueOpen(db) {
  const from = db.from.bind(db);
  db.from = name => {
    const q = from(name);
    if (name !== 'bundle_requests') return q;
    const run = q._exec.bind(q);
    q._exec = () => {
      const rows = db._dump('bundle_requests');
      const twin = (r, skip) => rows.some(o => o !== skip && o.status === 'open' && o.staff_id != null && o.staff_id === r.staff_id && o.kind === r.kind);
      let bad = false;
      if (q.mode === 'upsert' || q.mode === 'insert') bad = q.payload.some(r => !rows.some(x => x.id === r.id) && r.status === 'open' && r.staff_id != null && twin(r, null));
      else if (q.mode === 'update' && q.payload && q.payload.status === 'open') bad = rows.filter(r => q.filters.every(f => f(r))).some(r => twin(r, r));
      if (bad) return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "bundle_requests_one_open"' } };
      return run();
    };
    return q;
  };
  return db;
}
/** A call board of the week, as the database function answers: one row for each officer of each list. */
const fig = (name, o = {}) => ({ name, dials: 0, calls: 0, duration: 0, otherDuration: 0, portfolio: 0, nonPortfolio: 0, connected: 0, customers: 0, ...o });
const BOARD = () => ({
  w: [fig('DEMO OFFICER ONE', { duration: 1800, otherDuration: 600 }), fig('DEMO OFFICER TWO', { duration: 60 }), fig('(unknown)', { duration: 99999 })],
  t: [fig('DEMO OFFICER ONE', { duration: 600, otherDuration: 60 })],
});
const withBoard = (db, counter) => { const rpc = db.rpc.bind(db); db.rpc = (n, a) => { if (n === 'call_board_rollup' && counter) counter.n++; return rpc(n, a); }; return db; };
const mkBoard = (over = {}, counter = null) => withBoard(mk(over, { rpc: { call_board_rollup: () => BOARD() } }), counter);

/* ---------------- who a request is for: the same as an advance request ---------------- */

test('WHO A REQUEST IS FOR IS DECIDED EXACTLY AS AN ADVANCE REQUEST DECIDES IT: both are run over every kind of sign-in and must file for the same person, or refuse with the same status and the same words', async () => {
  // a book that has not got the Staff ID column a proof needs: nothing can be proved on it, so it keeps the picker and the picker's own four checks (handbook Part 332)
  const OLD_T = { missingColumns: { call_users: ['staff_id'] } }, OLD_P = { missingColumns: { access_codes: ['staff_id'] } };
  const MU = mgr(CODE.mu, 'DEMO MANAGER TWO');
  const cases = [
    // A PERSON THE SERVER PROVES: the proof decides, never the form
    ['a team code on its registered device, the form naming a colleague', FO, { staffId: F2, dev: 'dev1' }],
    ['a team code on its registered device, the form naming nobody', FO, { dev: 'dev1' }],
    ['a personal code that carries a Staff ID, the form naming a colleague', MM, { staffId: M2 }],
    ['a personal code that carries a Staff ID, the form naming nobody', MM, {}],
    // A PERSON NOTHING PROVES files for nobody, whatever name the form sent, and both say why in the same words
    ['a team code with no device, the form naming one of its own', FO, { staffId: F1 }],
    ['a team code with no device, the form naming nobody', FO, {}],
    ['a team code on a leader\'s handset (proves nobody), the form naming a colleague', FO, { staffId: F2, dev: 'dev3' }],
    ['a team code on a device nobody registered', FO, { staffId: F2, dev: 'dev-unknown' }],
    ['a team code with no device, the form naming a colleague by name', FO, { staffName: 'DEMO OFFICER TWO' }],
    ['a personal code with no Staff ID, the form naming a colleague of its role', MU, { staffId: M2 }],
    ['a personal code with no Staff ID, the form naming an officer', MU, { staffId: F1 }],
    ['a personal code with no Staff ID, the form naming nobody', MU, {}],
    ['a personal code whose Staff ID is an Inactive record', mgr(CODE.mi, 'DEMO MANAGER GONE'), { staffId: M2 }],
    ['a personal code whose Staff ID is a record of another role', mgr(CODE.mx, 'DEMO MANAGER ELSE'), { staffId: M2 }],
    ['a personal code whose Staff ID is in no record', mgr(CODE.mn, 'DEMO MANAGER NONE'), { staffId: M2 }],
    // THE SIGN-INS THAT STILL CHOOSE A NAME: an admin, customer service off its roster, and anybody on a book that cannot prove a person
    ['the admin picking a staff of another zone', ADMIN, { staffId: FM }],
    ['the admin picking a manager', ADMIN, { staffId: M2 }],
    ['the admin picking nobody', ADMIN, {}],
    ['the admin picking an inactive staff', ADMIN, { staffId: FG }],
    ['the admin picking nobody the registry holds', ADMIN, { staffId: 'NOPE/000/2026' }],
    ['customer service picking a roster name by its name', CS, { staffName: 'DEMO OFFICER ONE' }],
    ['customer service picking a roster person by staff ID', CS, { staffId: F1 }],
    ['customer service naming somebody who is not on the roster', CS, { staffName: 'DEMO OFFICER TWO' }],
    ['customer service picking a staff ID that is not on the roster', CS, { staffId: F2 }],
    ['customer service picking a roster name with no registry row', CS, { staffName: 'DEMO ROSTER ONLY' }],
    ['customer service picking nobody', CS, {}],
    ['no Staff ID column: a team code picking one of its own', FO, { staffId: F1, dev: 'dev1' }, OLD_T],
    ['no Staff ID column: a team code picking a manager (another role)', FO, { staffId: M1, dev: 'dev1' }, OLD_T],
    ['no Staff ID column: a team code picking an inactive staff', FO, { staffId: FG, dev: 'dev1' }, OLD_T],
    ['no Staff ID column: a team code picking nobody the registry holds', FO, { staffId: 'NOPE/000/2026', dev: 'dev1' }, OLD_T],
    ['no Staff ID column: a team code picking a staff of another zone', FO, { staffId: FM, dev: 'dev1' }, OLD_T],
    ['no Staff ID column: a team code picking nobody', FO, { dev: 'dev1' }, OLD_T],
    ['no Staff ID column: a personal code picking a colleague of its role', MM, { staffId: M2 }, OLD_P],
    ['no Staff ID column: a personal code picking an officer (another role)', MM, { staffId: F1 }, OLD_P],
    ['no Staff ID column: a personal code picking nobody', MM, {}, OLD_P],
  ];
  let filed = 0, refusedSame = 0;
  const words = new Set();
  for (const [what, user, args, opts] of cases) {
    const dbA = mk({}, opts || {}), dbB = mk({}, opts || {});
    const a = await settle(call(dbA, user, 'advRequest', { ...args, amount: 50000 }));
    const b = await settle(call(dbB, user, 'bundleRequest', { ...args, minutes: '30', sid: 'p1' }));
    assert.equal(b.ok, a.ok, what + ': one filed and the other refused: advance ' + JSON.stringify(a.ok ? 'filed' : a) + ', bundle ' + JSON.stringify(b.ok ? 'filed' : b));
    if (a.ok) {
      const adv = dbA._dump('advance_requests')[0], r = rowsOf(dbB)[0];
      assert.equal(r.staff_id, adv.staff_id, what + ': the same person'); assert.equal(r.staff_name, adv.staff_name, what + ': the same name');
      assert.equal(r.zone, adv.zone, what + ': the same zone'); assert.equal(r.staff_role, adv.staff_role, what + ': the same role');
      assert.equal(r.asked_by, adv.created_by, what + ': asked by the same code');
      filed++;
    } else {
      assert.equal(b.status, a.status, what + ': the same kind of refusal'); assert.equal(b.message, a.message, what + ': the same words');
      assert.equal(rowsOf(dbB).length, 0, what + ': nothing written'); assert.equal(dbA._dump('advance_requests').length, 0, what + ': nothing written by the advance either');
      words.add(a.message); refusedSame++;
    }
  }
  assert.ok(filed >= 9 && refusedSame >= 20, 'both outcomes are covered: ' + filed + ' filed, ' + refusedSame + ' refused');
  // every reason a person is not recognised, every "choose a name" of the three that still choose, and the picker's four checks were each met at least once
  for (const re of [/You are not recognised by your Staff ID/, /Your Staff ID is not filled in/, /cannot be used/, /another role or zone/, /Pick the staff member from the list/, /Pick your name from the agents' roster/,
    /Pick your name from the list/, /not in the registry/, /marked inactive/, /do not have access to zone MBEYA/, /not of your role/, /not on the call-agents roster/]) {
    assert.ok([...words].some(w => re.test(w)), 'a refusal that says ' + re + ' is among the cases');
  }
  // the one difference there used to be is gone (handbook Part 332): a code that carries a Staff ID and sent no name is filed for by BOTH, where the advance used to ask it to pick
  const d = mk();
  const adv = await call(d, MM, 'advRequest', { amount: 50000 });
  assert.equal(d._dump('advance_requests').find(r => r.id === adv.id).staff_id, M1);
});

/* ---------------- the ask ---------------- */

test('A TEAM CODE ON ITS REGISTERED DEVICE FILES FOR THE PERSON WHO HOLDS THE PHONE, whatever the form named: one row, every column as the table keeps it, and nothing else in the book moves', async () => {
  const db = mk();
  const before = snap(db, BEYOND);
  const r = await call(db, FO, 'bundleRequest', { staffId: F2, staffName: 'DEMO OFFICER TWO', dev: 'dev1', minutes: '30', note: ' for the calls ', sid: 'press-1' });
  assert.equal(r.name, 'DEMO OFFICER ONE');
  assert.equal(rowsOf(db).length, 1);
  const w = rowsOf(db)[0];
  assert.deepEqual(w, { id: w.id, created_at: iso(NOW), staff_id: F1, staff_name: 'DEMO OFFICER ONE', staff_role: 'Field Officer - KONGOWE', zone: DAR, team: 'KONGOWE', kind: 'minutes', amount: 0, note: 'for the calls',
    asked_by: 'KONGOWE · F.O', asked_role: 'FIELD OFFICER', status: 'open', auto: false, reject_reason: null, decided_by: null, decided_at: null, data_usage: null, top_app: null, top_app_mb: null });
  assert.match(w.id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  assert.deepEqual(r, { name: 'DEMO OFFICER ONE', requests: [{ id: w.id, kind: 'minutes', amount: 0, status: 'open', auto: false, why: null }], again: false });
  assert.equal(snap(db, BEYOND), before, 'no staff, team, code, setting or advance request moved');
});

test('A REQUEST FOR BOTH IS TWO ROWS, so the minutes can be served and the MB refused: one of each kind, two different ids, one moment', async () => {
  const db = mk();
  const r = await call(db, FO, 'bundleRequest', { dev: 'dev1', kind: 'both', sid: 'both-1' });
  assert.deepEqual(rowsOf(db).map(x => [x.kind, x.amount]), [['minutes', 0], ['mb', 0]]);
  assert.equal(new Set(rowsOf(db).map(x => x.id)).size, 2);
  assert.equal(new Set(rowsOf(db).map(x => x.created_at)).size, 1);
  assert.deepEqual(r.requests.map(x => x.kind), ['minutes', 'mb']);
});

test('ONE PRESS IS ONE REQUEST: the same press sent twice at once is one request, and two officers who share a team code never make one id between them', async () => {
  const db = mk();
  const args = { dev: 'dev1', minutes: '30', mb: '500', sid: 'press-7' };
  const both = await Promise.allSettled([call(db, FO, 'bundleRequest', args), call(db, FO, 'bundleRequest', args)]);
  assert.equal(rowsOf(db).length, 2, 'two rows (minutes and MB) however many times it was sent: ' + JSON.stringify(both.map(x => x.status)));
  assert.ok(both.some(x => x.status === 'fulfilled'), 'the first press was answered');
  for (const x of both) if (x.status === 'rejected') assert.match(x.reason.message, /Tayari una ombi/, 'the second is told there is one open already');
  // the same number from two different people on one shared code: two requests, not one
  const db2 = mk();
  await call(db2, FO, 'bundleRequest', { dev: 'dev1', minutes: '30', sid: 'same-number' });
  await call(db2, FO2, 'bundleRequest', { dev: 'dev2', minutes: '30', sid: 'same-number' });
  assert.deepEqual(rowsOf(db2).map(x => x.staff_id).sort(), [F1, F2], 'one request each: the id is made from the person too');
});

test('A PRESS THAT ARRIVES AGAIN AFTER ITS REQUEST WAS DECIDED CHANGES NOTHING AND IS TOLD SO: the late copy of a press never opens a served request again and never writes a second row', async () => {
  const db = mk();
  const first = await call(db, FO, 'bundleRequest', { dev: 'dev1', minutes: '30', mb: '500', sid: 'press-9' });
  assert.equal(first.again, false, 'the first time is not "again"');
  assert.equal(rowsOf(db).length, 2);
  const id = rowsOf(db).find(x => x.kind === 'minutes').id;
  await call(db, ACC_DAR, 'bundleServe', { key: id });
  await call(db, ACC_DAR, 'bundleReject', { key: rowsOf(db).find(x => x.kind === 'mb').id, reason: 'not now' });
  const late = await call(db, FO, 'bundleRequest', { dev: 'dev1', minutes: '30', mb: '500', sid: 'press-9' });
  assert.equal(late.again, true, 'the same press, sent again, is told it was already sent');
  assert.equal(rowsOf(db).length, 2, 'no row is written for it');
  assert.deepEqual(rowsOf(db).map(x => [x.kind, x.status, x.decided_by]).sort(), [['mb', 'rejected', 'DEMO ACCOUNTANT ONE'], ['minutes', 'served', 'DEMO ACCOUNTANT ONE']], 'the accountant\'s decisions stand: the late copy does not open either request again');
  // one of the two rows gone (a copy that arrives when only part of it was written) writes only what is missing, and is still "again"
  const part = mk();
  await call(part, FO, 'bundleRequest', { dev: 'dev1', minutes: '30', mb: '500', sid: 'press-8' });
  part._dump('bundle_requests').splice(1, 1);
  await call(part, ACC_DAR, 'bundleServe', { key: rowsOf(part)[0].id });
  const rest = await call(part, FO, 'bundleRequest', { dev: 'dev1', minutes: '30', mb: '500', sid: 'press-8' });
  assert.equal(rest.again, true); assert.equal(rowsOf(part).length, 2, 'the missing row is written'); assert.equal(rowsOf(part)[0].status, 'served', 'and the one that was there is left as it was');
});

/** A database whose WRITES to the bundle table fail the way PostgREST says (the reads work, so the person's identity and open requests are found as usual). */
function failWrite(db, error) {
  const from = db.from.bind(db);
  db.from = name => {
    const q = from(name);
    if (name !== 'bundle_requests') return q;
    const run = q._exec.bind(q);
    q._exec = () => (q.mode === 'upsert' || q.mode === 'insert' ? { data: null, error } : run());
    return q;
  };
  return db;
}
/** How many updates were sent to the bundle table: a decision that is plainly stale must send none. */
function countUpdates(db) {
  const c = { n: 0 };
  const from = db.from.bind(db);
  db.from = name => { const q = from(name); if (name === 'bundle_requests') { const u = q.update.bind(q); q.update = (...a) => { c.n++; return u(...a); }; } return q; };
  return c;
}

test('A REQUEST THE DATABASE REFUSES AT THE WRITE IS TOLD IN WORDS: a table that is not there names the file, the unique index (by its name, or by its code alone) says there is one open already, anything else is an error and is not hidden', async () => {
  const args = { dev: 'dev1', minutes: '30', sid: 'w1' };
  const gone = failWrite(mk(), { code: 'PGRST205', message: 'Could not find the table \'public.bundle_requests\' in the schema cache' });
  await refused(call(gone, FO, 'bundleRequest', args), 400, /db\/RUN-ME-130-bundle-requests\.sql/);
  for (const [what, error] of [['named', { code: '23505', message: 'duplicate key value violates unique constraint "bundle_requests_one_open"' }],
    ['by its code alone', { code: '23505', message: 'a unique violation, whatever its words' }],
    ['by its words alone', { message: 'duplicate key value violates unique constraint "some_index"' }]]) {
    await refused(call(failWrite(mk(), error), FO, 'bundleRequest', args), 400, /Tayari una ombi la dakika.*You already have an open request for minutes/s);
  }
  const other = failWrite(mk(), { code: 'XX000', message: 'the disk is full' });
  await assert.rejects(call(other, FO, 'bundleRequest', args), e => { assert.ok(!e.status || e.status >= 500, 'not a refusal of the person: ' + e.status); assert.match(e.message, /the disk is full/); return true; });
  assert.equal(rowsOf(gone).length, 0);
});

test('ONE OPEN REQUEST OF A KIND AT A TIME: a second of the same kind is told so and writes nothing; the other kind is allowed; once it is served a new one is', async () => {
  const db = mk();
  await call(db, FO, 'bundleRequest', { dev: 'dev1', minutes: '30', sid: 'a' });
  await refused(call(db, FO, 'bundleRequest', { dev: 'dev1', minutes: '10', sid: 'b' }), 400, /Tayari una ombi la dakika.*You already have an open request for minutes/s);
  assert.equal(rowsOf(db).length, 1);
  await call(db, FO, 'bundleRequest', { dev: 'dev1', mb: '800', sid: 'c' });
  assert.deepEqual(rowsOf(db).map(x => x.kind), ['minutes', 'mb'], 'MB is another kind');
  await refused(call(db, FO, 'bundleRequest', { dev: 'dev1', minutes: '5', mb: '5', sid: 'd' }), 400, /Tayari una ombi la dakika na MB.*for minutes and MB/s);
  assert.equal(rowsOf(db).length, 2);
  await call(db, ACC_DAR, 'bundleServe', { key: rowsOf(db)[0].id });
  await call(db, FO, 'bundleRequest', { dev: 'dev1', minutes: '15', sid: 'e' });
  assert.equal(rowsOf(db).length, 3, 'served: a new request of the kind is allowed');
  // a person with no staff ID (a roster name with no registry row) is held to it by the name
  const dbR = mk();
  await call(dbR, CS, 'bundleRequest', { staffName: 'DEMO ROSTER ONLY', minutes: '9', sid: 'r1' });
  assert.equal(rowsOf(dbR)[0].staff_id, null); assert.equal(rowsOf(dbR)[0].zone, null);
  await refused(call(dbR, CS, 'bundleRequest', { staffName: 'DEMO ROSTER ONLY', minutes: '9', sid: 'r2' }), 400, /Tayari una ombi la dakika/);
  assert.equal(rowsOf(dbR).length, 1);
});

test('TWO DIFFERENT PRESSES ARRIVING TOGETHER FOR ONE PERSON MAKE ONE REQUEST: the database\'s own unique index refuses the second and the person is told in words, not with an error', async () => {
  const db = withUniqueOpen(mk());
  const both = await Promise.allSettled([call(db, FO, 'bundleRequest', { dev: 'dev1', minutes: '30', sid: 'a' }), call(db, FO, 'bundleRequest', { dev: 'dev1', minutes: '30', sid: 'b' })]);
  assert.equal(both.filter(x => x.status === 'fulfilled').length, 1, JSON.stringify(both.map(x => x.status)));
  const lost = both.find(x => x.status === 'rejected');
  assert.equal(lost.reason.status, 400); assert.match(lost.reason.message, /Tayari una ombi la dakika/);
  assert.equal(rowsOf(db).length, 1);
  // and the same index, reached by an accountant opening a refused request again while the person has another open one
  const db2 = withUniqueOpen(mk({ bundle_requests: [row({ id: 'old', status: 'rejected', auto: true, reject_reason: 'x', decided_by: 'MFUMO / SYSTEM' }), row({ id: 'new', created_at: iso(NOW - HOUR) })] }));
  await refused(call(db2, ACC_DAR, 'bundleReopen', { key: 'old' }), 400, /Tayari una ombi la dakika/);
  assert.equal(rowsOf(db2).find(x => x.id === 'old').status, 'rejected', 'nothing changed');
});

test('THE SYSTEM REFUSES AN MB REQUEST WHOSE BIGGEST APP IS ON THE LIST, with the reason in words, from the first moment: refused, by the system, the apps kept; the minutes of the same press are never touched', async () => {
  const db = mk();
  const usage = usageOf([app('Instagram', 3200, 'com.instagram.android'), app('WhatsApp', 900, 'com.whatsapp')]);
  const r = await call(db, FO, 'bundleRequest', { dev: 'dev1', minutes: '20', mb: '1500', sid: 'ig-1', usage });
  const [mins, mb] = rowsOf(db);
  assert.equal(mins.kind, 'minutes'); assert.equal(mins.status, 'open'); assert.equal(mins.auto, false); assert.equal(mins.reject_reason, null);
  assert.equal(mb.kind, 'mb'); assert.equal(mb.status, 'rejected'); assert.equal(mb.auto, true);
  assert.match(mb.reject_reason, /Instagram \(3,200 MB\)/); assert.match(mb.reject_reason, / \/ .*refused automatically/);
  assert.equal(mb.decided_by, 'MFUMO / SYSTEM'); assert.equal(mb.decided_at, iso(NOW));
  assert.equal(mb.top_app, 'Instagram'); assert.equal(mb.top_app_mb, 3200);
  assert.deepEqual(mb.data_usage, { since: MONTH_START, until: NOW - 5 * MIN, total: 4100, apps: [{ app: 'Instagram', pkg: 'com.instagram.android', mb: 3200 }, { app: 'WhatsApp', pkg: 'com.whatsapp', mb: 900 }] });
  assert.deepEqual(r.requests.map(x => [x.kind, x.status, x.auto]), [['minutes', 'open', false], ['mb', 'rejected', true]]);
  assert.equal(r.requests[1].why, B.BUNDLE_STAFF_REFUSED, 'the person is told it was refused and nothing of their phone'); assert.ok(!('usage' in r) && !('usageNote' in r));
  // the person sees it on their own card, and it can be opened again
  const mine = await call(db, FO, 'bundleMine', { dev: 'dev1' });
  assert.equal(mine.mine.find(x => x.kind === 'mb').statusText, '⛔ Imekataliwa / Refused'); assert.equal(mine.mine.find(x => x.kind === 'mb').why, B.BUNDLE_STAFF_REFUSED);
  assert.equal(mine.open.mb, false, 'a refused request is not open: a new MB request may be sent');
});

test('THE LIST, THE MINIMUM AND THE DASH ARE THE OWNER\'S, in Settings: another list refuses its own names, a dash switches the rule off, a minimum lets a small user through', async () => {
  const send = async (settings, apps) => { const db = mk({ settings }); await call(db, FO, 'bundleRequest', { dev: 'dev1', mb: '500', sid: 's', usage: usageOf(apps) }); return rowsOf(db)[0]; };
  const insta = [app('Instagram', 3200, 'com.instagram.android'), app('WhatsApp', 900, 'com.whatsapp')];
  const whats = [app('WhatsApp', 3200, 'com.whatsapp'), app('Instagram', 900, 'com.instagram.android')];
  assert.equal((await send([], whats)).status, 'open', 'WhatsApp is not on the owner\'s four');
  assert.equal((await send([setting('BUNDLE_SOCIAL_APPS', 'WhatsApp')], whats)).status, 'rejected', 'on a list that names it, it is refused');
  assert.equal((await send([setting('BUNDLE_SOCIAL_APPS', 'WhatsApp')], insta)).status, 'open', 'and Instagram is no longer on the list');
  assert.equal((await send([setting('BUNDLE_SOCIAL_APPS', '-')], insta)).status, 'open', 'a dash: the rule is off');
  assert.equal((await send([setting('BUNDLE_AUTO_REJECT_MIN_MB', '5000')], insta)).status, 'open', 'Instagram used 3,200 and the minimum is 5,000');
  assert.equal((await send([setting('BUNDLE_AUTO_REJECT_MIN_MB', '3,000')], insta)).status, 'rejected', 'over the minimum');
  assert.equal((await send([], [app('Instagram', 3200, 'com.instagram.android')])).status, 'rejected');
  const open = await send([], whats);
  assert.equal(open.top_app, 'WhatsApp'); assert.equal(open.top_app_mb, 3200, 'what was found is kept even when nothing is refused');
});

test('A REQUEST THAT CARRIES NO USAGE (a browser, an older app, no permission) IS FILED OPEN AND SAYS SO; A USAGE THAT CANNOT BE TAKEN IS LEFT OUT AND SAYS WHY; NOTHING IS REFUSED FOR WHAT WAS NOT READ', async () => {
  const run = async usage => { const db = mk(); const r = await call(db, FO, 'bundleRequest', { dev: 'dev1', mb: '500', sid: 'u', usage }); return { r, w: rowsOf(db)[0] }; };
  const none = await run(undefined);
  assert.equal(none.w.status, 'open'); assert.equal(none.w.data_usage, null); assert.equal(none.w.top_app, null); assert.ok(!('usage' in none.r) && !('usageNote' in none.r));
  for (const [why, raw] of [['shape', { apps: 'no' }], ['stale', usageOf([app('Instagram', 3200)], { until: NOW - 3 * DAY })], ['month', usageOf([app('Instagram', 3200)], { since: MONTH_START - 10 * DAY, until: NOW - MIN })]]) {
    const x = await run(raw);
    assert.equal(x.w.status, 'open', why + ': not refused for a read that was not taken'); assert.equal(x.w.data_usage, null); assert.equal(B.cleanUsage(raw, NOW).why, why);
    assert.ok(!('usage' in x.r) && !('usageNote' in x.r), why + ': the person is told nothing of it');
  }
  const empty = await run(usageOf([]));
  assert.equal(empty.w.status, 'open'); assert.equal(empty.w.top_app, null);
  assert.deepEqual(empty.w.data_usage.apps, []);
});

test('EVERY REFUSAL OF A REQUEST WRITES NOTHING: a bad ask, a person nothing proves, nobody picked, not in the registry, inactive, another zone, another role', async () => {
  const db = mk();
  const before = snap(db, [...BEYOND, 'bundle_requests']);
  await refused(call(db, FO, 'bundleRequest', { dev: 'dev1' }), 400, /Choose minutes, MB or both/);
  await refused(call(db, FO, 'bundleRequest', { dev: 'dev1', kind: 'airtime' }), 400, /Choose minutes, MB or both/);
  // A PERSON NOTHING PROVES FILES FOR NOBODY, whatever name the form sent, and is told how to be recognised (handbook Part 332)
  await refused(call(db, FO, 'bundleRequest', { minutes: '30' }), 400, /You are not recognised by your Staff ID/);
  await refused(call(db, FO, 'bundleRequest', { staffId: F1, minutes: '30' }), 400, /sign in with the team code and your Staff ID/);
  await refused(call(db, FO, 'bundleRequest', { staffId: F1, dev: 'dev3', minutes: '30' }), 400, /You are not recognised by your Staff ID/);      // a leader's handset proves no officer
  await refused(call(db, mgr(CODE.mu, 'DEMO MANAGER TWO'), 'bundleRequest', { staffId: M2, minutes: '30' }), 400, /Your Staff ID is not filled in/);
  await refused(call(db, mgr(CODE.mi, 'DEMO MANAGER GONE'), 'bundleRequest', { staffId: M2, minutes: '30' }), 400, /Inactive or not there/);
  await refused(call(db, mgr(CODE.mx, 'DEMO MANAGER ELSE'), 'bundleRequest', { staffId: M2, minutes: '30' }), 400, /another role or zone/);
  // the sign-ins that still choose a name: nobody chosen, and a chosen name that fails a check
  await refused(call(db, ADMIN, 'bundleRequest', { minutes: '30' }), 400, /Pick the staff member from the list/);
  await refused(call(db, CS, 'bundleRequest', { minutes: '30' }), 400, /Pick your name from the agents' roster/);
  await refused(call(db, ADMIN, 'bundleRequest', { staffId: 'NOPE/000/2026', minutes: '30' }), 400, /not in the registry/);
  await refused(call(db, ADMIN, 'bundleRequest', { staffId: FG, minutes: '30' }), 400, /marked inactive/);
  await refused(call(db, CS, 'bundleRequest', { staffName: 'DEMO OFFICER TWO', minutes: '30' }), 400, /not on the call-agents roster/);
  assert.equal(snap(db, [...BEYOND, 'bundle_requests']), before);
  // A BOOK THAT CANNOT PROVE ANYBODY keeps the picker, and the picker's four checks refuse as they always did
  const old = mk({}, { missingColumns: { call_users: ['staff_id'] } });
  const was = snap(old, [...BEYOND, 'bundle_requests']);
  await refused(call(old, FO, 'bundleRequest', { dev: 'dev1', minutes: '30' }), 400, /Pick your name from the list/);
  await refused(call(old, FO, 'bundleRequest', { dev: 'dev1', staffId: 'NOPE/000/2026', minutes: '30' }), 400, /not in the registry/);
  await refused(call(old, FO, 'bundleRequest', { dev: 'dev1', staffId: FG, minutes: '30' }), 400, /marked inactive/);
  await refused(call(old, FO, 'bundleRequest', { dev: 'dev1', staffId: FM, minutes: '30' }), 403, /do not have access to zone MBEYA/);
  await refused(call(old, FO, 'bundleRequest', { dev: 'dev1', staffId: M1, minutes: '30' }), 403, /not of your role/);
  assert.equal(snap(old, [...BEYOND, 'bundle_requests']), was);
});

/* ---------------- the card on the Advance request screen ---------------- */

test('THE CARD KNOWS WHO IS ASKING WHEN THE SERVER CAN PROVE IT, and shows that person\'s own latest requests, newest first, fifteen at most, and nobody else\'s', async () => {
  const mine = Array.from({ length: 18 }, (_, i) => row({ id: 'mine' + String(i).padStart(2, '0'), created_at: iso(NOW - (i + 1) * DAY), status: i === 0 ? 'open' : 'served', kind: i % 2 ? 'mb' : 'minutes', decided_by: i === 0 ? null : 'DEMO ACCOUNTANT ONE', decided_at: iso(NOW - i * DAY) }));
  const db = mk({ bundle_requests: [...mine, row({ id: 'theirs', staff_id: F2, staff_name: 'DEMO OFFICER TWO', created_at: iso(NOW - HOUR) })] });
  const c = await call(db, FO, 'bundleMine', { staffId: F2, dev: 'dev1' });
  assert.equal(c.ready, true); assert.equal(c.note, null); assert.equal(c.canAsk, true);
  assert.deepEqual(c.who, { id: F1, name: 'DEMO OFFICER ONE', role: 'Field Officer - KONGOWE', zone: DAR }, 'the phone decides, not the form');
  assert.equal(c.proved, 'device'); assert.equal(c.why, null);
  assert.equal(c.mine.length, B.BUNDLE_MINE_SHOWN); assert.equal(c.shown, B.BUNDLE_MINE_SHOWN);
  assert.equal(c.mine[0].id, 'mine00', 'newest first'); assert.ok(!c.mine.some(x => x.id === 'theirs'), 'nobody else\'s request');
  assert.deepEqual(c.open, { minutes: true, mb: false });
  assert.deepEqual(Object.keys(c.mine[0]).sort(), ['amount', 'at', 'auto', 'by', 'decidedAt', 'id', 'kind', 'note', 'status', 'statusText', 'why']);
  assert.equal(c.mine[0].statusText, '⬜ Haijahudumiwa / Not served'); assert.equal(c.mine[1].statusText, '✅ Imehudumiwa / Served');
  assert.ok(!('limits' in c), 'no amount is asked, so the card is given no ceiling'); assert.ok(!('social' in c), 'the list of apps is not the person\'s');
  // a personal code linked to an HR record is proved too
  const m = await call(mk({ bundle_requests: [row({ id: 'mgr1', staff_id: M1, staff_name: 'DEMO MANAGER ONE' })] }), MM, 'bundleMine', { staffId: M2 });
  assert.equal(m.proved, 'code'); assert.equal(m.who.id, M1); assert.deepEqual(m.mine.map(x => x.id), ['mgr1']);
});

test('A SIGN-IN THAT ONLY PICKED A NAME IS NEVER HANDED THAT NAME\'S REQUESTS: the open kinds are told (so the form can say so), the list is empty; nobody picked says so; a refusal is told in words, not thrown', async () => {
  const db = mk({ bundle_requests: [row({ id: 'x1', staff_id: M2, staff_name: 'DEMO MANAGER TWO', kind: 'mb', amount: 400 })] });
  // the admin asks for the staff member it picks: the open kinds, never that person's list
  const picked = await call(db, ADMIN, 'bundleMine', { staffId: M2 });
  assert.equal(picked.proved, null); assert.equal(picked.who.id, M2); assert.deepEqual(picked.mine, [], 'a picked name proves nothing, so no list');
  assert.deepEqual(picked.open, { minutes: false, mb: true }); assert.equal(picked.pick, 'admin'); assert.equal(picked.ask, null);
  const none = await call(db, ADMIN, 'bundleMine', {});
  assert.equal(none.who, null); assert.equal(none.why, 'pick'); assert.equal(none.whyNote, null); assert.equal(none.ready, true); assert.equal(none.pick, 'admin');
  const gone = await call(db, ADMIN, 'bundleMine', { staffId: FG });
  assert.equal(gone.who, null); assert.equal(gone.why, 'inactive'); assert.match(gone.whyNote, /marked inactive/);
  const cs = await call(db, CS, 'bundleMine', {});
  assert.equal(cs.who, null); assert.equal(cs.why, 'pick'); assert.equal(cs.pick, 'cs');
  const off = await call(db, CS, 'bundleMine', { staffName: 'DEMO OFFICER TWO' });
  assert.equal(off.who, null); assert.equal(off.why, 'roster'); assert.match(off.whyNote, /not on the call-agents roster/);
  // a book that cannot prove anybody: the picker, and its own checks told in words
  const old = mk({}, { missingColumns: { call_users: ['staff_id'], access_codes: ['staff_id'] } });
  const far = await call(old, FO, 'bundleMine', { staffId: FM, dev: 'dev1' });
  assert.equal(far.who, null); assert.equal(far.why, 'zone'); assert.match(far.whyNote, /do not have access to zone MBEYA/); assert.equal(far.pick, 'old');
  const wrongRole = await call(old, mgr(CODE.mu, 'DEMO MANAGER TWO'), 'bundleMine', { staffId: F1 });
  assert.equal(wrongRole.who, null); assert.equal(wrongRole.why, 'role'); assert.match(wrongRole.whyNote, /not of your role/);
  const oldPick = await call(old, mgr(CODE.mu, 'DEMO MANAGER TWO'), 'bundleMine', { staffId: M2 });
  assert.equal(oldPick.who.id, M2); assert.equal(oldPick.proved, null); assert.deepEqual(oldPick.mine, []);
});

test('A PERSON NOTHING PROVES IS NOBODY ON THE CARD, WHATEVER NAME THE FORM SENT: the card says why in the server\'s words, shows no request of anybody, and never tells them to pick a name (the owner, 26 Dec 2026)', async () => {
  const db = mk({ bundle_requests: [row({ id: 'x1', staff_id: M2, staff_name: 'DEMO MANAGER TWO', kind: 'mb' }), row({ id: 'x2', staff_id: F1, kind: 'minutes' })] });
  const MU = mgr(CODE.mu, 'DEMO MANAGER TWO');
  for (const [what, user, args, ask, re] of [
    ['a personal code with no Staff ID, the form naming its own record', MU, { staffId: M2 }, 'unlinked', /Your Staff ID is not filled in/],
    ['a personal code with no Staff ID, the form naming nobody', MU, {}, 'unlinked', /Type it here once/],
    ['a team code with no device, the form naming an officer', FO, { staffId: F1 }, 'device', /Open HOPE Calls on your phone, sign in with the team code and your Staff ID/],
    ['a team code on a leader\'s handset', FO, { staffId: F1, dev: 'dev3' }, 'device', /You are not recognised by your Staff ID/],
    ['a personal code whose Staff ID is an Inactive record', mgr(CODE.mi, 'DEMO MANAGER GONE'), { staffId: M2 }, 'unusable', /Ask HR to look at it/],
    ['a personal code whose Staff ID is a record of another role', mgr(CODE.mx, 'DEMO MANAGER ELSE'), { staffId: M2 }, 'roster', /Sign in again \(HOPE Calls, or here with your own code\)/],
    ['a view-only code that does not hold Settings', VIEWMGR, { staffId: M2 }, 'viewonly', /A view-only code cannot ask/],
  ]) {
    const c = await call(db, user, 'bundleMine', args);
    assert.equal(c.who, null, what + ': nobody'); assert.equal(c.proved, null, what); assert.equal(c.why, 'id', what); assert.equal(c.ask, ask, what); assert.equal(c.pick, null, what + ': this sign-in chooses no name');
    assert.match(c.whyNote, re, what); assert.ok(c.whyNote.includes(' / '), what + ': both languages');
    assert.deepEqual(c.mine, [], what + ': no request of anybody'); assert.deepEqual(c.open, { minutes: false, mb: false }, what + ': nor anybody\'s open kinds');
    assert.equal(c.ready, true, what + ': the card is read, never an error');
    assert.equal(/pick your name|chagua jina lako/i.test(JSON.stringify(c)), false, what + ': never told to pick a name');
  }
  // a read that fails is "not known just now": no name, no list, and the words say to open the page again
  const flaky = mk();
  const from = flaky.from.bind(flaky);
  flaky.from = t => { const q = from(t); if (t === 'access_codes') { const sel = q.select.bind(q); q.select = (cols, ...r) => { if (cols === 'staff_id') throw new Error('connection reset'); return sel(cols, ...r); }; } return q; };
  const r = await call(flaky, MM, 'bundleMine', { staffId: M2 });
  assert.equal(r.who, null); assert.equal(r.ask, 'retry'); assert.match(r.whyNote, /Open the page again/);
  await refused(call(flaky, MM, 'bundleRequest', { staffId: M2, minutes: '30' }), 400, /could not be checked just now/);
  assert.equal(rowsOf(flaky).length, 0);
});

test('A VIEW-ONLY CODE READS THE CARD AND IS HANDED NO FORM; the owner\'s list is told with the card, a dash is an empty list', async () => {
  // a view-only code that holds Settings looks at the staff member it picks, as an admin does, and is handed no form
  const v = await call(mk(), { ...ADMIN, readOnly: true }, 'bundleMine', { staffId: M2 });
  assert.equal(v.canAsk, false); assert.equal(v.who.id, M2); assert.equal(v.pick, 'admin');
  // one that does not is nobody's own: no name, no form, and told so
  const m = await call(mk(), VIEWMGR, 'bundleMine', { staffId: M2 });
  assert.equal(m.canAsk, false); assert.equal(m.who, null); assert.equal(m.ask, 'viewonly'); assert.match(m.whyNote, /A view-only code cannot ask/);
  assert.ok(!('social' in (await call(mk({ settings: [setting('BUNDLE_SOCIAL_APPS', 'Snapchat; WhatsApp')] }), FO, 'bundleMine', { dev: 'dev1' }))), 'whatever Settings holds, the list is not told');
});

/* ---------------- the report ---------------- */

const REPORT = () => [
  row({ id: 'r-new', created_at: iso(NOW - 2 * HOUR) }),                                                                                                                       // DAR, open minutes
  row({ id: 'r-old-open', created_at: iso(NOW - 60 * DAY), kind: 'mb', amount: 500, staff_id: F2, staff_name: 'DEMO OFFICER TWO' }),                                          // DAR, open for sixty days: still shown
  row({ id: 'r-served', created_at: iso(NOW - 10 * DAY), status: 'served', staff_id: M1, staff_name: 'DEMO MANAGER ONE', staff_role: 'Manager - KONGOWE', decided_by: 'DEMO ACCOUNTANT ONE', decided_at: iso(NOW - 9 * DAY) }),
  row({ id: 'r-too-old', created_at: iso(NOW - 50 * DAY), status: 'rejected', reject_reason: 'x', decided_by: 'DEMO ACCOUNTANT ONE', staff_id: F2, staff_name: 'DEMO OFFICER TWO' }),  // decided 50 days ago: outside the window
  row({ id: 'r-mbeya', created_at: iso(NOW - 3 * HOUR), staff_id: FM, staff_name: 'DEMO OFFICER FAR', zone: MBE, team: 'UYOLE', kind: 'mb', amount: 100, asked_by: 'UYOLE · F.O' }),
  row({ id: 'r-nozone', created_at: iso(NOW - 4 * HOUR), staff_id: null, staff_name: 'DEMO ROSTER ONLY', staff_role: 'CUSTOMER SERVICE', zone: null, team: null, amount: 15, asked_by: 'CUSTOMER SERVICE', asked_role: 'Customer Service' }),
];

test('THE REPORT LISTS THE REQUESTS OF THE ZONES THE VIEWER REACHES: the open ones whatever their age, the decided ones of the last 45 days, newest first; a request with no zone only to those who reach every zone', async () => {
  const db = mkBoard({ bundle_requests: REPORT() });
  const dar = await call(db, ACC_DAR, 'bundleList');
  assert.deepEqual(dar.rows.map(r => r.id), ['r-new', 'r-served', 'r-old-open'], 'DAR EAST: the open one of sixty days stays, the one asked 50 days ago and decided is out, MBEYA and the zoneless are not seen');
  assert.equal(dar.ready, true); assert.equal(dar.note, null); assert.equal(dar.canAct, true); assert.equal(dar.noZone, false); assert.equal(dar.windowDays, 45);
  assert.deepEqual(dar.totals, { open: 2, served: 1, rejected: 0, openMinuteAsks: 1, openMbAsks: 1, noUsage: 1 });
  assert.deepEqual(dar.social, ['Instagram', 'Telegram', 'Facebook', 'TikTok']); assert.equal(dar.minMb, null);
  assert.deepEqual((await call(db, ACC_MBE, 'bundleList')).rows.map(r => r.id), ['r-mbeya'], 'MBEYA sees MBEYA only');
  const everything = ['r-new', 'r-mbeya', 'r-nozone', 'r-served', 'r-old-open'];
  assert.deepEqual((await call(db, ACC_ALL, 'bundleList')).rows.map(r => r.id), everything, 'every zone: also the request that carries no zone, and the sixty days old one that is still open');
  assert.deepEqual((await call(db, ADMIN, 'bundleList')).rows.map(r => r.id), everything, 'the admin reaches every zone');
  const noz = await call(db, ACC_NOZ, 'bundleList');
  assert.equal(noz.noZone, true); assert.equal(noz.canAct, false); assert.deepEqual(noz.rows, []); assert.match(noz.note, /carry no zone/);
  assert.deepEqual(noz.totals, { open: 0, served: 0, rejected: 0, openMinuteAsks: 0, openMbAsks: 0, noUsage: 0 });
  const v = await call(db, VIEW, 'bundleList');
  assert.equal(v.canAct, false, 'a view-only code reads and decides nothing'); assert.deepEqual(v.rows.map(r => r.id), everything);
  const set = await call(mkBoard({ settings: [setting('BUNDLE_SOCIAL_APPS', 'Snapchat'), setting('BUNDLE_AUTO_REJECT_MIN_MB', '2,500')], bundle_requests: [] }), ACC_ALL, 'bundleList');
  assert.deepEqual(set.social, ['Snapchat']); assert.equal(set.minMb, 2500);
});

test('A REQUEST ASKED 46 DAYS AGO IS OUT OF THE WINDOW WHEN DECIDED AND IN IT WHEN STILL OPEN; the window is of the day it was asked, and the totals count only what the list shows', async () => {
  const db = mkBoard({ bundle_requests: [
    row({ id: 'w45', created_at: iso(NOW - 44 * DAY), status: 'served', decided_by: 'X' }),
    row({ id: 'w46', created_at: iso(NOW - 46 * DAY), status: 'served', decided_by: 'X', staff_id: F2, staff_name: 'DEMO OFFICER TWO' }),
    row({ id: 'o46', created_at: iso(NOW - 46 * DAY), staff_id: M1, staff_name: 'DEMO MANAGER ONE', staff_role: 'Manager - KONGOWE' }),
  ] });
  const r = await call(db, ACC_DAR, 'bundleList');
  assert.deepEqual(r.rows.map(x => x.id), ['w45', 'o46']);
  assert.deepEqual(r.totals, { open: 1, served: 1, rejected: 0, openMinuteAsks: 1, openMbAsks: 0, noUsage: 0 });
});

test('EACH ROW CARRIES THE PERSON\'S TALK MINUTES AS THE CALL BOARD HOLDS THEM, THE APPS THE REQUEST CARRIED AND THE WORDS OF ITS STATUS; a name the board does not hold is a dash, never a nought', async () => {
  const db = mkBoard();
  const seven = [app('WhatsApp', 3200, 'com.w'), app('Chrome', 700, 'com.c'), app('Maps', 300, 'com.m'), app('Mail', 200, 'com.ma'), app('Photos', 100, 'com.p'), app('Notes', 50, 'com.n'), app('Zed', 20, 'com.z')];
  const twelve = [...seven, app('Clock', 15, 'com.cl'), app('Calc', 12, 'com.ca'), app('Weather', 11, 'com.we'), app('Radio', 6, 'com.ra'), app('Torch', 5, 'com.to')];     // the server keeps ten: the last two are not kept
  await call(db, FO, 'bundleRequest', { dev: 'dev1', mb: '500', minutes: '10', sid: 'x', usage: usageOf(twelve) });
  await call(db, FO2, 'bundleRequest', { dev: 'dev2', mb: '200', sid: 'y', usage: usageOf([]) });
  await call(db, MM, 'bundleRequest', { staffId: M1, mb: '300', sid: 'z' });
  const r = await call(db, ACC_ALL, 'bundleList');
  const pick = (name, kind) => r.rows.find(x => x.name === name && x.kind === kind);
  const one = pick('DEMO OFFICER ONE', 'mb');
  assert.deepEqual(one.apps, seven.slice(0, B.BUNDLE_APPS_SHOWN).map(a => ({ name: a.app, mb: a.mb })), 'the five biggest of the ten kept');
  assert.equal(one.monthMb, 4619, 'the month\'s total of every app read, the two the server did not keep included (4,608 is the ten kept)'); assert.equal(one.readUntil, iso(NOW - 5 * MIN));
  assert.equal(one.topApp, 'WhatsApp'); assert.equal(one.topMb, 3200);
  assert.equal(one.status, 'open'); assert.equal(one.statusText, '⬜ Haijahudumiwa / Not served'); assert.equal(one.auto, false); assert.equal(one.why, null);
  assert.equal(one.by, 'KONGOWE · F.O'); assert.equal(one.byRole, 'FIELD OFFICER'); assert.equal(one.zone, DAR); assert.equal(one.team, 'KONGOWE'); assert.equal(one.role, 'Field Officer - KONGOWE');
  assert.deepEqual([one.talkToday, one.talkWeek, one.talkPfWeek], [11, 40, 30], 'minutes: 660, 2,400 and 1,800 seconds, as the board holds them');
  assert.equal(one.talkPfPct, 75, 'the portfolio share of the seven days: 1,800 of 2,400 seconds'); assert.equal(one.weekMb, null, 'this phone sent no seven-day reading');
  assert.deepEqual([pick('DEMO OFFICER ONE', 'minutes').talkToday, pick('DEMO OFFICER ONE', 'minutes').talkWeek], [11, 40], 'both of the person\'s requests carry them');
  const two = pick('DEMO OFFICER TWO', 'mb');
  assert.deepEqual([two.talkToday, two.talkWeek, two.talkPfWeek], [0, 1, 1], 'the board holds this person: no talk today is a measured nought');
  assert.deepEqual(two.apps, [], 'a read with no app is a read'); assert.equal(two.monthMb, 0); assert.equal(two.topApp, null);
  const mgr1 = pick('DEMO MANAGER ONE', 'mb');
  assert.deepEqual([mgr1.talkToday, mgr1.talkWeek, mgr1.talkPfWeek, mgr1.talkPfPct, mgr1.weekMb], [null, null, null, null, null], 'the board does not hold this name: a dash, not a nought');
  assert.equal(mgr1.apps, null); assert.equal(mgr1.monthMb, null); assert.equal(mgr1.readUntil, null);
  assert.equal(r.totals.noUsage, 1, 'only the request that carried no usage is counted as "no usage read"'); assert.deepEqual(r.talk, { ok: true });
  for (const x of r.rows) assert.ok(!('data_usage' in x) && !('staff_id' in x) && !('asked_by' in x), 'the wire is its own words, not the table\'s columns');
});

test('THE SEVEN DAYS, NOT THE CALENDAR WEEK (the owner, 23 Dec 2026): the board is asked from six days ago to today, a row whose phone sent its week shows that data beside the minutes, and nothing talked is no percentage', async () => {
  const asked = [];
  const board = { call_board_rollup: (store, a) => { asked.push([a.p_from, a.p_to, a.p_day]); return { w: [fig('DEMO OFFICER ONE', { duration: 0, otherDuration: 0 })], t: [] }; } };
  const db = mk({}, { rpc: board });
  await call(db, FO, 'bundleRequest', { dev: 'dev1', kind: 'mb', sid: 'wk', usage: usageOf([app('Chrome', 900, 'com.c')], { week: { since: NOW - 7 * DAY, until: NOW - 5 * MIN, apps: [app('Chrome', 300, 'com.c'), app('Maps', 120, 'com.m')] } }) });
  const r = await call(db, ACC_ALL, 'bundleList');
  const today = new Date(NOW + 3 * HOUR).toISOString().slice(0, 10), back = new Date(NOW + 3 * HOUR - 6 * DAY).toISOString().slice(0, 10);
  assert.deepEqual(asked, [[back, today, today]], 'one reading of the board, the last seven days');
  assert.equal(r.rows[0].weekMb, 420); assert.equal(r.rows[0].monthMb, 900);
  assert.equal(r.rows[0].talkWeek, 0, 'no talk is a measured nought'); assert.equal(r.rows[0].talkPfPct, null, 'and there is nothing to take a share of');
});

test('THE CALL BOARD\'S "NOBODY" ROW IS NEVER A PERSON\'S TALK: a request filed under the name the board gives the calls it could not place reads dashes, not those calls', async () => {
  const db = mkBoard({ bundle_requests: [row({ id: 'ghost', staff_id: null, staff_name: '(unknown)' }), row({ id: 'blank', staff_id: null, staff_name: '   ' })] });
  const r = await call(db, ACC_ALL, 'bundleList');
  assert.deepEqual(r.rows.map(x => x.id).sort(), ['blank', 'ghost']);
  for (const x of r.rows) assert.deepEqual([x.talkToday, x.talkWeek, x.talkPfWeek], [null, null, null], x.id + ': the board\'s catch-all row (99,999 seconds in the made-up week) is nobody\'s');
});

test('A CALL BOARD THAT CANNOT BE READ IS A DASH ON EVERY ROW AND NOTHING ELSE CHANGES; the list is still there', async () => {
  const warn = console.warn; console.warn = () => {};
  try {
    const db = mk({ bundle_requests: REPORT() }, { rpc: { call_board_rollup: null } });
    const r = await call(db, ACC_ALL, 'bundleList');
    assert.equal(r.ready, true); assert.deepEqual(r.talk, { ok: false }); assert.equal(r.rows.length, 5);
    for (const x of r.rows) assert.deepEqual([x.talkToday, x.talkWeek, x.talkPfWeek], [null, null, null], x.id + ': a dash');
    assert.deepEqual(r.totals, { open: 4, served: 1, rejected: 0, openMinuteAsks: 2, openMbAsks: 2, noUsage: 2 });
  } finally { console.warn = warn; }
});

test('ONE ROLLUP OF THE CALL BOARD SERVES EVERY ACCOUNTANT WITHIN A MINUTE: a crowd pays it once, and it is asked again after the minute', async () => {
  const counter = { n: 0 };
  const db = mkBoard({ bundle_requests: REPORT() }, counter);
  await call(db, ACC_DAR, 'bundleList', {}, NOW);
  await call(db, ACC_DAR2, 'bundleList', {}, NOW + 20 * 1000);
  await call(db, ACC_ALL, 'bundleList', {}, NOW + 40 * 1000);
  await call(db, ACC_MBE, 'bundleList', {}, NOW + 50 * 1000);
  assert.equal(counter.n, 1, 'four accountants of three zones, one rollup of the board');
  await call(db, ACC_DAR, 'bundleList', {}, NOW + 61 * 1000);
  assert.equal(counter.n, 2, 'a minute later it is asked for again');
});

/* ---------------- the decisions ---------------- */

const DECIDE = () => mk({ bundle_requests: [
  row({ id: 'q1' }),
  row({ id: 'q2', staff_id: F2, staff_name: 'DEMO OFFICER TWO', kind: 'mb', amount: 400 }),
  row({ id: 'sys', status: 'rejected', auto: true, reject_reason: 'system words', decided_by: 'MFUMO / SYSTEM', decided_at: iso(NOW - HOUR), staff_id: F2, staff_name: 'DEMO OFFICER TWO', kind: 'minutes', amount: 25 }),
  row({ id: 'far', zone: MBE, team: 'UYOLE', staff_id: FM, staff_name: 'DEMO OFFICER FAR' }),
  row({ id: 'nz', staff_id: null, staff_name: 'DEMO ROSTER ONLY', zone: null, team: null }),
] });
const byId = (db, id) => rowsOf(db).find(x => x.id === id);

test('SERVED IS A TICK THAT CAN BE TAKEN OFF: who and when are written, the person reads it on their own card, and a tick that is already there is told so', async () => {
  const db = DECIDE();
  const before = snap(db, BEYOND);
  const r = await call(db, ACC_DAR, 'bundleServe', { key: 'q1' });
  assert.deepEqual(r, { id: 'q1', status: 'served', name: 'DEMO OFFICER ONE', kind: 'minutes' });
  assert.deepEqual([byId(db, 'q1').status, byId(db, 'q1').decided_by, byId(db, 'q1').decided_at, byId(db, 'q1').auto, byId(db, 'q1').reject_reason], ['served', 'DEMO ACCOUNTANT ONE', iso(NOW), false, null]);
  assert.equal(snap(db, BEYOND), before, 'no other table moves');
  const mine = await call(db, FO, 'bundleMine', { dev: 'dev1' });
  assert.equal(mine.mine[0].statusText, '✅ Imehudumiwa / Served'); assert.equal(mine.mine[0].by, 'DEMO ACCOUNTANT ONE'); assert.deepEqual(mine.open, { minutes: false, mb: false });
  await refused(call(db, ACC_DAR, 'bundleServe', { key: 'q1' }), 400, /already changed by someone else/);
  const off = await call(db, ACC_DAR, 'bundleServe', { key: 'q1', served: false });
  assert.deepEqual(off, { id: 'q1', status: 'open', name: 'DEMO OFFICER ONE', kind: 'minutes' });
  assert.deepEqual([byId(db, 'q1').status, byId(db, 'q1').decided_by, byId(db, 'q1').decided_at], ['open', null, null]);
  await refused(call(db, ACC_DAR, 'bundleServe', { key: 'q1', served: false }), 400, /already changed/);
  await call(db, ACC_DAR, 'bundleServe', { key: 'q1' });
  await call(db, ACC_DAR, 'bundleServe', { key: 'q1', served: 'false' });
  assert.equal(byId(db, 'q1').status, 'open', 'the page may send the word false');
});

test('A REFUSAL BY HAND NEEDS A REASON OF THREE CHARACTERS AND THE PERSON READS IT; a refused request can be opened again, the system\'s own included, and a wrong match is never final', async () => {
  const db = DECIDE();
  for (const reason of [undefined, '', '  ', 'ab', '  no  ']) await refused(call(db, ACC_DAR, 'bundleReject', { key: 'q1', reason }), 400, /Andika sababu ya kukataa \(angalau herufi 3\)/);
  assert.equal(byId(db, 'q1').status, 'open', 'nothing changed');
  const r = await call(db, ACC_DAR, 'bundleReject', { key: 'q1', reason: '  wrong\nnumber  ' });
  assert.deepEqual(r, { id: 'q1', status: 'rejected', name: 'DEMO OFFICER ONE', kind: 'minutes' });
  const w = byId(db, 'q1');
  assert.deepEqual([w.status, w.reject_reason, w.decided_by, w.decided_at, w.auto], ['rejected', 'wrong number', 'DEMO ACCOUNTANT ONE', iso(NOW), false]);
  const mine = (await call(db, FO, 'bundleMine', { dev: 'dev1' })).mine[0];
  assert.equal(mine.why, 'wrong number'); assert.equal(mine.statusText, '⛔ Imekataliwa / Refused');
  await refused(call(db, ACC_DAR, 'bundleReject', { key: 'q1', reason: 'again' }), 400, /already changed/);
  await refused(call(db, ACC_DAR, 'bundleServe', { key: 'q1' }), 400, /already changed/);
  await call(db, ACC_DAR, 'bundleReopen', { key: 'q1' });
  assert.deepEqual([byId(db, 'q1').status, byId(db, 'q1').reject_reason, byId(db, 'q1').decided_by, byId(db, 'q1').decided_at, byId(db, 'q1').auto], ['open', null, null, null, false]);
  await refused(call(db, ACC_DAR, 'bundleReopen', { key: 'q1' }), 400, /already changed/);
  // the system's own refusal: opened again by an accountant, it is an ordinary open request
  await call(db, ACC_DAR, 'bundleReopen', { key: 'sys' });
  assert.deepEqual([byId(db, 'sys').status, byId(db, 'sys').auto, byId(db, 'sys').reject_reason, byId(db, 'sys').decided_by], ['open', false, null, null], 'no longer marked as the system\'s');
});

test('TWO ACCOUNTANTS PRESSING AT ONCE MAKE ONE DECISION, AND THE SECOND IS TOLD', async () => {
  const db = DECIDE();
  const both = await Promise.allSettled([call(db, ACC_DAR, 'bundleServe', { key: 'q2' }), call(db, ACC_DAR2, 'bundleReject', { key: 'q2', reason: 'not needed' })]);
  assert.equal(both.filter(x => x.status === 'fulfilled').length, 1, JSON.stringify(both.map(x => x.status)));
  assert.match(both.find(x => x.status === 'rejected').reason.message, /already changed by someone else/);
  assert.ok(['served', 'rejected'].includes(byId(db, 'q2').status));
  assert.equal(rowsOf(db).filter(x => x.id === 'q2').length, 1);
});

test('A DECISION THAT IS PLAINLY STALE MAKES NO WRITE: the row is read, found already changed, and the guarded update is never sent', async () => {
  const db = DECIDE();
  const c = countUpdates(db);
  await call(db, ACC_DAR, 'bundleServe', { key: 'q1' });
  assert.equal(c.n, 1, 'a decision is one guarded update');
  await refused(call(db, ACC_DAR, 'bundleServe', { key: 'q1' }), 400, /already changed by someone else/);
  await refused(call(db, ACC_DAR, 'bundleReject', { key: 'q1', reason: 'too late' }), 400, /already changed/);
  await refused(call(db, ACC_DAR, 'bundleReopen', { key: 'q1' }), 400, /already changed/);
  assert.equal(c.n, 1, 'three stale presses sent no update at all');
});

test('A DECISION IS FOR THE ZONES THE ACCOUNTANT REACHES: another zone\'s request and a request with no zone are forbidden to a zone\'s accountant, and only an accountant of every zone decides the second', async () => {
  const db = DECIDE();
  const before = snap(db, [...BEYOND, 'bundle_requests']);
  for (const [fn, args] of [['bundleServe', {}], ['bundleReject', { reason: 'no way' }], ['bundleReopen', {}]]) {
    await refused(call(db, ACC_MBE, fn, { key: 'q1', ...args }), 403, /do not have access to this request/);
    await refused(call(db, ACC_DAR, fn, { key: 'far', ...args }), 403, /do not have access to this request/);
    await refused(call(db, ACC_DAR, fn, { key: 'nz', ...args }), 403, /do not have access to this request/);
    await refused(call(db, ACC_NOZ, fn, { key: 'q1', ...args }), 403, /carry no zone/);
  }
  assert.equal(snap(db, [...BEYOND, 'bundle_requests']), before, 'every refusal changed nothing');
  await call(db, ACC_ALL, 'bundleServe', { key: 'nz' }); assert.equal(byId(db, 'nz').status, 'served');
  await call(db, ACC_MBE, 'bundleServe', { key: 'far' }); assert.equal(byId(db, 'far').status, 'served');
  await call(db, ADMIN, 'bundleServe', { key: 'q1' }); assert.equal(byId(db, 'q1').status, 'served');
  await refused(call(db, ACC_DAR, 'bundleServe', {}), 400, /id is required/);
  await refused(call(db, ACC_DAR, 'bundleServe', { key: 'nobody' }), 400, /not there/);
});

test('A TICK TAKEN OFF, OR A REFUSAL OPENED AGAIN, FOR A PERSON WHO ALREADY HAS ANOTHER OPEN REQUEST OF THE KIND IS TOLD IN WORDS; the database\'s unique index holds it and nothing changes', async () => {
  const db = withUniqueOpen(mk({ bundle_requests: [row({ id: 'a', status: 'served', decided_by: 'X', decided_at: iso(NOW - HOUR), created_at: iso(NOW - DAY) }), row({ id: 'b' })] }));
  await refused(call(db, ACC_DAR, 'bundleServe', { key: 'a', served: false }), 400, /Tayari una ombi la dakika/);
  assert.equal(byId(db, 'a').status, 'served');
});

test('A VIEW-ONLY CODE IS REFUSED EVERY WRITE IN THE WALL\'S OWN WORDS AND THE BOOK STAYS AS IT WAS; reading is open to it; a person with no tab is told the screen is not theirs', async () => {
  const db = DECIDE();
  const before = snap(db, [...BEYOND, 'bundle_requests']);
  for (const [fn, args] of [['bundleRequest', { staffId: F1, minutes: '30' }], ['bundleServe', { key: 'q1' }], ['bundleReject', { key: 'q1', reason: 'no way' }], ['bundleReopen', { key: 'sys' }]]) {
    await refused(call(db, VIEW, fn, args), 403, /view-only/);
  }
  assert.equal(snap(db, [...BEYOND, 'bundle_requests']), before);
  assert.equal((await call(db, VIEWMGR, 'bundleMine', { staffId: M2 })).ready, true, 'the card is read');
  for (const fn of SIX) await refused(call(db, NOTAB, fn, { key: 'q1', staffId: M1, minutes: '30', reason: 'no way' }), 403, /not open to your role/);
  // the two tabs are two doors: the accountant's tab does not open the request card, and the request card's tab does not open the report
  await refused(call(db, ACC_DAR, 'bundleMine', {}), 403, /not open to your role/);
  await refused(call(db, ACC_DAR, 'bundleRequest', { staffId: F1, minutes: '30' }), 403, /not open to your role/);
  await refused(call(db, FO, 'bundleList', {}), 403, /not open to your role/);
  await refused(call(db, FO, 'bundleServe', { key: 'q1' }), 403, /not open to your role/);
  await refused(call(db, MM, 'bundleReopen', { key: 'sys' }), 403, /not open to your role/);
});

test('THE WALL AND THE DOOR NAME THE SIX: the four writes are on the audit list and the two reads are not; the page reads the two reads without a write\'s wall; the tab is one an admin can grant; the portal registers all six', async () => {
  for (const fn of WRITES) assert.ok(AUDITED.has(fn), fn + ' is on the audit list, the wall a view-only code stops at');
  for (const fn of ['bundleMine', 'bundleList']) assert.ok(!AUDITED.has(fn), fn + ' only reads');
  for (const fn of SIX) assert.ok(PORTAL_FUNCTIONS.includes(fn), fn + ' is a function the portal dispatches');
  assert.ok(EXTRA_TABS.includes('bundle'), 'the tab can be ticked for a role on Roles & access');
  const app = read('public/app.html');
  const readFns = /var READ_FNS = \{([^}]*)\}/.exec(app)[1];
  for (const fn of ['bundleMine', 'bundleList']) assert.match(readFns, new RegExp('\\b' + fn + ':1'), fn + ' is a read for the page');
  for (const fn of WRITES) assert.ok(!new RegExp('\\b' + fn + ':1').test(readFns), fn + ' is a write for the page');
  // Part 271 (22 Dec 2026): the requests are a service of Fedha / Finance (a pane of grp_finance: same id, same gate, same ticks); the usage is the menu entry bundlerep, on Call Reports' tab and with no tick of its own (test/bundle-usage.test.mjs)
  assert.match(app, /\{ id:'bundle',\s+div:'mgmt', pane:'grp_finance', label:'Maombi ya vifurushi \/ Bundle requests'/);
});

test('THE AUDIT RECORD SAYS WHO AND WHEN AND WHICH REQUEST, AND NOTHING OF THE WORDS: no reason, no note, no app is kept in it', async () => {
  const subj = subjectOf({ key: 'q1', reason: 'private words of a refusal', note: 'private note of a person', usage: usageOf([app('Private App', 900, 'com.private')]), minutes: '30', mb: '500', sid: 'abc', served: false, staffId: F1 });
  assert.ok(!/private|Private/i.test(String(subj)), 'the subject kept: ' + subj);
  const db = DECIDE();
  await call(db, ACC_DAR, 'bundleReject', { key: 'q1', reason: 'private words of a refusal' });
  await call(db, FO, 'bundleRequest', { dev: 'dev1', mb: '500', note: 'private note of a person', sid: 'k', usage: usageOf([app('Private App', 900, 'com.private')]) });
  await new Promise(r => setTimeout(r, 25));
  const log = db._dump('audit_log');
  assert.ok(log.some(x => /bundleReject/.test(JSON.stringify(x))) && log.some(x => /bundleRequest/.test(JSON.stringify(x))), 'both writes are on the record: ' + log.length + ' rows');
  assert.ok(!/private|Private/.test(JSON.stringify(log)), 'and no word of what the person or the accountant wrote');
});

test('A BOOK WITHOUT THE TABLE IS TOLD SO, NAMING THE FILE, AND NOTHING FAILS: the card, the request, the report and the decisions', async () => {
  const absent = () => mk({}, { missingTables: ['bundle_requests'] });
  const m = await call(absent(), FO, 'bundleMine', { dev: 'dev1' });
  assert.equal(m.ready, false); assert.equal(m.canAsk, false); assert.deepEqual(m.mine, []); assert.match(m.note, /db\/RUN-ME-130-bundle-requests\.sql/);
  assert.equal(m.who.id, F1, 'the card still says who it is for');
  await refused(call(absent(), FO, 'bundleRequest', { dev: 'dev1', minutes: '30', sid: 'm' }), 400, /RUN-ME-130-bundle-requests\.sql/);
  const l = await call(absent(), ACC_DAR, 'bundleList');
  assert.equal(l.ready, false); assert.equal(l.canAct, false); assert.deepEqual(l.rows, []); assert.match(l.note, /RUN-ME-130-bundle-requests\.sql/);
  for (const fn of ['bundleServe', 'bundleReject', 'bundleReopen']) await refused(call(absent(), ACC_DAR, fn, { key: 'q1', reason: 'no way' }), 400, /RUN-ME-130-bundle-requests\.sql/);
});

test('NO ACCESS CODE AND NO TEAM CODE LEAVES THE SERVER IN ANY OF THE SIX ANSWERS, whoever asks', async () => {
  const db = mkBoard({ bundle_requests: REPORT() });
  const out = [];
  for (const [user, args] of [[FO, { dev: 'dev1' }], [MM, { staffId: M1 }], [ADMIN, { staffId: F1 }], [CS, { staffName: 'DEMO OFFICER ONE' }], [VIEWMGR, { staffId: M2 }]]) out.push(await call(db, user, 'bundleMine', args));
  out.push(await call(db, FO, 'bundleRequest', { dev: 'dev1', mb: '100', sid: 's1', usage: usageOf([app('Instagram', 3200, 'com.i')]) }));
  out.push(await call(db, MM, 'bundleRequest', { staffId: M1, minutes: '30', sid: 's2' }));
  for (const user of [ACC_DAR, ACC_MBE, ACC_ALL, ACC_NOZ, ADMIN, VIEW]) out.push(await call(db, user, 'bundleList'));
  out.push(await call(db, ACC_DAR, 'bundleServe', { key: 'r-new' }), await call(db, ACC_DAR, 'bundleServe', { key: 'r-new', served: false }), await call(db, ACC_DAR, 'bundleReject', { key: 'r-new', reason: 'no way' }), await call(db, ACC_DAR, 'bundleReopen', { key: 'r-new' }));
  const text = JSON.stringify(out);
  for (const secret of SECRETS) assert.ok(!text.includes(secret), 'an answer holds ' + secret);
  // a field NAMED code or dev would be a leak; the word "code" as the value of `proved` only says that a linked personal code proved who the card is for
  const hit = /"code":|"dev":|access_code|team_code|device_id|teamCode/.exec(text);
  assert.ok(!hit, 'no code field either: ' + (hit && text.slice(Math.max(0, hit.index - 120), hit.index + 120)));
  assert.ok(text.length > 4000, 'the answers were read: ' + text.length + ' characters');
});

/* ---------------- the table ---------------- */

test('THE TABLE (RUN-ME-130) HOLDS EVERY COLUMN THE SERVER WRITES AND READS, every column that cannot be blank is written, the one-open-request index is the one the server names, and the file is the owner\'s paste shape', async () => {
  const sql = read(B.BUNDLE_FILE);
  const create = /create table if not exists public\.bundle_requests \((.*)\);\n/.exec(sql);
  assert.ok(create, 'the table is made by ONE statement');
  const cols = create[1].split(/,\s+(?=[a-z_]+ )/).map(x => x.trim());
  const names = cols.map(x => x.split(' ')[0]);
  const core = read('api/_lib/portal-core.js');
  const read_ = /const BUNDLE_COLS = '([^']+)'/.exec(core)[1].split(', ');
  assert.deepEqual([...names].sort(), [...read_].sort(), 'the columns the reports read are the columns of the table, no more and no fewer');
  const mustWrite = cols.filter(x => /\bnot null\b/.test(x) && !/\bdefault\b/.test(x)).map(x => x.split(' ')[0]);
  assert.deepEqual(mustWrite.sort(), ['amount', 'asked_by', 'kind', 'staff_name']);
  // every row a request writes has exactly those columns, and the four that cannot be blank are never blank, whoever asked
  const db = mk();
  await call(db, FO, 'bundleRequest', { dev: 'dev1', minutes: '30', mb: '500', sid: 'c1', usage: usageOf([app('Instagram', 3200, 'com.i')]) });
  await call(db, CS, 'bundleRequest', { staffName: 'DEMO ROSTER ONLY', minutes: '9', sid: 'c2' });
  await call(db, MM, 'bundleRequest', { staffId: M1, mb: '9', sid: 'c3' });
  assert.equal(rowsOf(db).length, 4);
  for (const r of rowsOf(db)) {
    assert.deepEqual(Object.keys(r).sort(), [...names].sort(), 'a request writes every column and nothing else');
    for (const c of mustWrite) assert.ok(r[c] != null && r[c] !== '', c + ' is never blank');
    assert.equal(r.amount, 0, 'no amount is asked: the column is not null, so it holds 0');
    assert.ok(r.top_app_mb == null || Number.isInteger(r.top_app_mb));
  }
  // the decisions write columns of the table too
  const d = DECIDE();
  await call(d, ACC_DAR, 'bundleServe', { key: 'q1' });
  for (const k of Object.keys(byId(d, 'q1'))) assert.ok(names.includes(k), k);
  assert.match(sql, /create unique index if not exists bundle_requests_one_open on public\.bundle_requests \(staff_id, kind\) where status = 'open' and staff_id is not null;/);
  assert.ok(/bundle_requests_one_open/.test(core), 'the server names the index it relies on');
  assert.match(sql, /alter table public\.bundle_requests enable row level security;/);
  assert.match(sql, /grant select, insert, update on table public\.bundle_requests to service_role;/);
  assert.match(sql, /as bundle_requests_table_exists;/);
  assert.match(sql, /-- UNDO, alone, in a new tab: drop table if exists public\.bundle_requests;/);
  assert.ok(sql.trimEnd().endsWith('-- END OF RUN-ME-130'));
  assert.ok(sql.length < 10000, 'one paste: ' + sql.length + ' characters');
});

/* ---------------- the cost, the helper and the words ---------------- */

test('WHAT EACH CALL READS: the card, the request and the report read only the small tables the advance request reads and the bundle table; nothing is written outside it; nothing of the bundle is on an upload or a call', async () => {
  const names = async (user, fn, args, over = {}, opts = {}) => { const db = mk(over, opts); const seen = watch(db); await call(db, user, fn, args); return { seen, db }; };
  const mine = await names(FO, 'bundleMine', { dev: 'dev1' });
  const req = await names(FO, 'bundleRequest', { dev: 'dev1', minutes: '30', sid: 'w1' });
  const list = await names(ACC_DAR, 'bundleList', {}, {}, { rpc: { call_board_rollup: () => BOARD() } });
  const serve = await names(ACC_DAR, 'bundleServe', { key: 'q1' }, { bundle_requests: [row({ id: 'q1' })] });
  const allowed = new Set(['teams', 'access_codes', 'settings', 'roles', 'call_users', 'staff_registry', 'call_agents', 'bundle_requests']);
  for (const [what, r] of [['card', mine], ['request', req], ['report', list], ['decision', serve]]) {
    // the two writes are on the audit record (one row each: that is a write, not a read); the card and the report touch nothing else
    const ok = what === 'request' || what === 'decision' ? new Set([...allowed, 'audit_log']) : allowed;
    for (const n of r.seen) assert.ok(ok.has(n), what + ' touched ' + n);
    assert.ok(r.seen.filter(n => n === 'audit_log').length <= 1, what + ' writes the audit record once');
    assert.ok(!r.seen.includes('advance_requests'), what + ' never reads the advance requests');
    assert.ok(r.seen.filter(n => n === 'staff_registry').length <= 2, what + ' reads the registry twice at most: the device\'s own person, as an advance request reads it, and the registry row by its ID');
  }
  assert.ok(mine.seen.filter(n => n === 'bundle_requests').length <= 2, 'the card: the open kinds and the person\'s own list');
  assert.ok(req.seen.filter(n => n === 'bundle_requests').length <= 2, 'the request: the open check and the one write');
  assert.ok(list.seen.filter(n => n === 'bundle_requests').length <= 2, 'the report: the open requests and the decided ones of the window');
  assert.ok(serve.seen.filter(n => n === 'bundle_requests').length <= 2, 'a decision: the row and the one guarded update');
  for (const f of fs.readdirSync(new URL('../api/_lib/', import.meta.url)).filter(f => /^(upload|call)/.test(f)).map(f => 'api/_lib/' + f).concat(['api/upload.js', 'api/call.js'])) {
    assert.ok(!/bundle/i.test(read(f)), f + ' says nothing of the bundle: the upload and the call app are not asked for it');
  }
});

test('THE HELPER KNOWS WHAT WE BUILT, IN THE PERSON\'S OWN WORDS, AND THE NUMBERS AND NAMES IT SAYS ARE THE CODE\'S: the three cards and four answers name only buttons, filters and apps that exist; no word of the write-off anywhere a person reads', () => {
  const card = id => CARDS.find(c => c.id === id), faq = id => FAQ.find(e => e.id === id);
  const ids = ['admin-bundle-request', 'admin-bundle-report', 'admin-bundle-settings'], fids = ['bundle-ask', 'bundle-refused', 'bundle-serve', 'bundle-settings'];
  for (const id of ids) assert.ok(card(id), id + ' is a knowledge card');
  for (const id of fids) assert.ok(faq(id), id + ' is a ready answer');
  assert.deepEqual(card('admin-bundle-request').tabs, ['advreq']); assert.deepEqual(card('admin-bundle-report').tabs, ['bundle']); assert.deepEqual(card('admin-bundle-settings').tabs, ['settings']);
  // who the helper tells: the three screens are the portal's (nothing of them is on the phone, whose helper must not name them), and each answer is for the people who hold the screen it is about, never for everybody
  for (const id of ids) { assert.equal(card(id).where, 'web', id + ' is for the portal only'); assert.equal(card(id).leader, false, id + ' is not only for leaders'); }
  assert.deepEqual(faq('bundle-ask').tabs, ['advreq']); assert.deepEqual(faq('bundle-refused').tabs, ['advreq']); assert.deepEqual(faq('bundle-serve').tabs, ['bundle']); assert.deepEqual(faq('bundle-settings').tabs, ['settings']);
  for (const id of fids) for (const k of ['any', 'call', 'portal']) assert.ok(!faq(id)[k], id + ' names the screen that holds it and is not "' + k + '"');
  assert.ok(TAB_KEYS.bundle && TAB_KEYS.bundle.sw.length >= 1 && TAB_KEYS.bundle.en.length >= 2, 'the screen has its own words');
  assert.ok(TAB_NOTES.bundle[0] === 'Bundle requests' && read('public/app.html').includes("label:'Maombi ya vifurushi / " + TAB_NOTES.bundle[0] + "'"), 'the note names the tab as the English menu does');
  assert.ok(/under Finance:/.test(TAB_NOTES.bundle[1]) && /under Finance,/.test(card('admin-bundle-report').text) && /Open Finance,/.test(faq('bundle-serve').en.a) && /Fungua Fedha,/.test(faq('bundle-serve').sw.a), 'the helper says where the requests are now: under Finance (Fedha on a Swahili screen)');
  // the apps the owner named, said as the code says them
  const four = B.socialList('');
  for (const text of [card('admin-bundle-settings').text, faq('bundle-settings').en.a, faq('bundle-settings').sw.a, card('admin-bundle-request').text]) {
    if (/Settings|Instagram/.test(text) && /blank|Tupu/i.test(text)) for (const n of four) assert.ok(text.includes(n), 'the default list is told with ' + n);
  }
  assert.equal(four.join(', '), B.BUNDLE_SOCIAL_DEFAULT);
  // the buttons and filters a person is told to press are the page's own words
  const mod = read('public/mod/bundle.js'), adv = read('public/mod/advance.js');
  for (const w of ['Not served', 'Served', 'Refused', 'All']) assert.ok(mod.includes(w) && card('admin-bundle-report').text.includes(w), 'the report\'s filter ' + w);
  for (const w of ['Tick as served', 'Refuse the request', 'Open it again']) assert.ok(mod.includes(w), 'the report\'s button ' + w);
  assert.ok(card('admin-bundle-report').text.includes('Tick as served') && card('admin-bundle-report').text.includes('Open it again'), 'the card says them as the buttons do');
  assert.ok(faq('bundle-serve').en.a.includes('Tick as served') && faq('bundle-serve').en.a.includes('Refuse the request'));
  for (const w of ['Ask for minutes or MB', 'Send request', 'Allow auto updates']) assert.ok(adv.includes(w), 'the request card says ' + w);
  assert.ok(card('admin-bundle-request').text.includes('Ask for minutes or MB') && card('admin-bundle-request').text.includes('Send') && faq('bundle-ask').en.a.includes('Send request') && faq('bundle-ask').en.a.includes('Ask for minutes or MB'));
  // Settings: exactly the two lines the answers speak of, under the group they name
  const adm = read('public/mod/admin.js');
  const grp = /\{ id:'bundle', title:'([^']+)'([\s\S]*?)\n  \{ id:'restructure'/.exec(adm);
  assert.ok(grp && grp[1] === 'Vifurushi: dakika na MB / Bundle Report', 'the Settings group is the one the answers name');
  assert.deepEqual([...grp[2].matchAll(/key:'([A-Z_]+)'/g)].map(m => m[1]), [B.BUNDLE_SOCIAL_KEY, B.BUNDLE_MIN_MB_KEY], 'two lines, the two Settings rows the server reads');
  assert.ok(faq('bundle-settings').en.a.includes('group Bundle Report') && card('admin-bundle-settings').text.includes('group Bundle Report') && faq('bundle-settings').sw.a.includes('Vifurushi: dakika na MB'));
  // what the helper says of the ceilings and the window is what the code holds (it says none of them: a number the code may change has no place in a card)
  for (const text of [...ids.map(i => card(i).text), ...fids.flatMap(i => [faq(i).en.a, faq(i).sw.a, faq(i).en.q, faq(i).sw.q])]) {
    for (const n of String(text).match(/\d[\d,]*/g) || []) assert.ok(!/^(10,?000|100,?000|45|300)$/.test(n), 'a number the code may change is not in the words: ' + n);
  }
  // never a word of the write-off, anywhere a person reads
  const seen = [];
  for (const id of ids) seen.push(card(id).text);
  for (const id of fids) seen.push(faq(id).en.q, faq(id).en.a, faq(id).sw.q, faq(id).sw.a);
  seen.push(TAB_NOTES.bundle.join(' '), mod, adv, grp[0], read('api/_lib/bundle.js'), core_(), read('db/RUN-ME-130-bundle-requests.sql'));
  for (const t of seen) assert.deepEqual(findWords(t, STAFF_WORDS), [], 'a word of the write-off in: ' + String(t).slice(0, 80));
});
const core_ = () => { const s = read('api/_lib/portal-core.js'); const a = s.indexOf('THE BUNDLE REPORT'), b = s.indexOf('FINANCE -- one landing tab'); assert.ok(a > 0 && b > a, 'the bundle section was found'); return s.slice(a, b); };

test('EVERY ANSWER THE SERVER GIVES A PERSON IS FREE OF THE WRITE-OFF\'S WORDS: the card, the request, the report, the decisions and every refusal', async () => {
  const db = mkBoard({ bundle_requests: REPORT() });
  const out = [];
  const tryAll = async (user, fn, args) => { try { out.push(await call(db, user, fn, args)); } catch (e) { out.push(String(e.message)); } };
  for (const [u, a] of [[FO, { dev: 'dev1' }], [FO, {}], [FO, { staffId: FM }], [MM, { staffId: F1 }], [CS, { staffName: 'NOBODY' }], [VIEW, {}]]) { await tryAll(u, 'bundleMine', a); await tryAll(u, 'bundleRequest', { ...a, minutes: '5', sid: 'q' }); }
  await tryAll(FO, 'bundleRequest', { dev: 'dev1' }); await tryAll(FO, 'bundleRequest', { dev: 'dev1', minutes: 'x' });
  for (const u of [ACC_DAR, ACC_NOZ, ACC_MBE, VIEW, NOTAB]) { await tryAll(u, 'bundleList', {}); for (const fn of ['bundleServe', 'bundleReject', 'bundleReopen']) await tryAll(u, fn, { key: 'r-new', reason: 'no' }); }
  await tryAll(ACC_DAR, 'bundleServe', { key: 'nobody' });
  assert.ok(out.length >= 30);
  assert.deepEqual(findWords(JSON.stringify(out), STAFF_WORDS), []);
});
