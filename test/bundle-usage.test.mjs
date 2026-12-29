/* THE BUNDLE REPORTS TAB -- THE USAGE (handbook Part 271). The owner, 22 Dec 2026:

     "Then I wanted the tab to be \"bundle reports\" Inside have both calls and mbs reports."
     "Then at fedha or finance is where the accountants find to deal with bundle requests to pay off.. but at bundle pannel there is just both usage of minutes and mbs"
     "Call ripoti and repori ya vifurushi are the same thing but one is for minutes another one for internet usage. That's what I meant that's why i said I to a single nav called bundle report in
      management division. Use call report granted access for the bundle reports new tab"

   The requests (the list, the tick, the refusal) became a service of Fedha / Finance, still the tab `bundle` (test/bundle.test.mjs holds them); the menu entry `bundlerep`, "Ripoti za vifurushi /
   Bundle Reports", holds the USAGE ONLY, in two parts: TALK MINUTES (the call board's own rollup, a row for each person of the teams the viewer holds) and MOBILE DATA (the month's reading each
   phone sent with a request, one reading a person). IT IS CALL REPORTS' TAB UNDER ANOTHER NAME: it opens for whoever holds the tab `calls`, has no tick of its own and shows the viewer's own teams.
   Held here, with made-up people, through the real door (portalApi):
     - THE RULES (api/_lib/bundle.js): the first moment of the month, and ONE reading a person (the latest), the apps added up, the caps, the order;
     - THE DOOR: Call Reports' own tab, not the requests' tab and not a tab of its own; a view-only code may read it; it only reads (never on the audit list); nothing on /api/upload or /api/call names it;
     - THE CALLS PART: the viewer's teams are asked of the database, the minutes are the board's own, the board's nobody line is nobody, a board that cannot be read is dashes and never noughts;
     - THE DATA PART: the teams, the month, the latest reading, a person who asked for no MB is not there, a leader's own request carries no team (so only a viewer of every team sees it), a table that
       is not there is told (naming the file) and the calls part still answers; a code that holds no team sees nothing and nothing is asked;
     - THE COST: ONE rollup and ONE read of the table (the teams are not read), the whole answer kept a minute for the same teams; no write; no code in any answer;
     - THE PAGE (public/mod/bundlerep.js): asks once, draws the two parts from that one answer, never trusts a name, says what it does not know;
     - THE MENU AND THE HELPER: the entry rides on `calls` (the page's own allowed() is run), the requests are under Finance, and the helper's card, answer and notes are in step with the page's words.
   Every name below is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fakeDb } from './fake-db.mjs';
import { findWords, STAFF_WORDS } from './staff-words.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const B = await import('../api/_lib/bundle.js');
const { portalApi, PORTAL_FUNCTIONS } = await import('../api/_lib/portal-core.js');
const { AUDITED } = await import('../api/_lib/audit.js');
const { EXTRA_TABS, ADMIN_TABS, USER_TABS } = await import('../api/_lib/auth.js');
const { CARDS, TAB_KEYS, pickCards } = await import('../api/_lib/claudian-cards.js');
const { FAQ } = await import('../api/_lib/claudian-faq.js');
const { TAB_NOTES, TAB_RIDES } = await import('../api/_lib/claudian-knowledge.js');
const { screensOf } = await import('../api/_lib/claudian.js');
const require = createRequire(import.meta.url);

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-21T09:00:00Z');            // a Monday, noon East Africa time: this month is December, this week runs 21 to 27 December
const MIN = 60 * 1000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const MONTH_START = Date.parse('2026-11-30T21:00:00Z');   // 1 December, 00:00 East Africa time
const iso = ms => new Date(ms).toISOString();
const J = x => JSON.parse(JSON.stringify(x === undefined ? null : x));

/* ---------------- the rules ---------------- */

test('THE MONTH STARTS AT MIDNIGHT IN EAST AFRICA, not in UTC: the first moment of the month a moment falls in', () => {
  assert.equal(B.monthStartIso(NOW), '2026-11-30T21:00:00.000Z');
  assert.equal(B.monthStartIso(Date.parse('2026-12-31T20:59:00Z')), '2026-11-30T21:00:00.000Z', 'ten to midnight on 31 December there is still December');
  assert.equal(B.monthStartIso(Date.parse('2026-12-31T21:00:00Z')), '2026-12-31T21:00:00.000Z', 'at midnight there it is January, 1 January 2027 00:00 East Africa time');
  assert.equal(B.monthStartIso(Date.parse('2027-02-10T08:00:00Z')), '2027-01-31T21:00:00.000Z');
});

const apps = list => list.map(([app, pkg, mb]) => ({ app, pkg, mb }));
const use = (until, total, list) => ({ since: MONTH_START, until, total, apps: apps(list) });
const rd = (o = {}) => ({ created_at: iso(NOW - HOUR), staff_id: 'DFO/005/2026', staff_name: 'DEMO OFFICER ONE', staff_role: 'Field Officer - KONGOWE', zone: 'DAR EAST', team: 'KONGOWE', data_usage: null, ...o });

test('ONE READING A PERSON: the latest the phone sent, the apps added up over those readings, the biggest month first; a person who sent none is nobody here', () => {
  const rows = [
    rd({ created_at: iso(NOW - 10 * DAY), data_usage: use(NOW - 10 * DAY, 900, [['WhatsApp', 'com.w', 600], ['Chrome', 'com.c', 300]]) }),                          // the older reading of the same person
    rd({ created_at: iso(NOW - DAY), data_usage: use(NOW - DAY, 1500, [['WhatsApp', 'com.w', 1000], ['Chrome', 'com.c', 400], ['Instagram', 'com.i', 100]]) }),         // the latest
    rd({ staff_id: null, staff_name: 'Demo  Two', data_usage: use(NOW - 2 * DAY, 700, [['Chrome', 'com.c', 700]]) }),                                                     // no registry ID: the name is the person
    rd({ staff_id: null, staff_name: 'DEMO TWO', created_at: iso(NOW - 5 * DAY), data_usage: use(NOW - 5 * DAY, 100, [['Chrome', 'com.c', 100]]) }),                      // the same name with other blanks and capitals
    rd({ staff_id: 'DFO/007/2026', staff_name: 'DEMO NO READING', data_usage: null }),                                                                                    // asked for minutes only
    rd({ staff_id: 'DFO/008/2026', staff_name: 'DEMO BROKEN', data_usage: { until: NOW, apps: 'not a list' } }),                                                          // a reading that is not one
    rd({ staff_id: 'DFO/009/2026', staff_name: 'DEMO NO MOMENT', data_usage: { apps: apps([['Chrome', 'com.c', 50]]) } }),                                                 // no moment it was read
    rd({ staff_id: null, staff_name: '   ', data_usage: use(NOW, 40, [['Chrome', 'com.c', 40]]) }),                                                                       // nobody
    null, undefined,
  ];
  const r = B.dataReadings(rows);
  assert.deepEqual(r.people.map(p => [p.name, p.monthMb]), [['DEMO OFFICER ONE', 1500], ['Demo Two', 700]], 'the latest reading of each person (blanks closed up), biggest first: the older reading of DEMO TWO under other capitals is not a second person');
  const one = r.people[0];
  assert.deepEqual(J(one), { name: 'DEMO OFFICER ONE', role: 'Field Officer - KONGOWE', zone: 'DAR EAST', team: 'KONGOWE', monthMb: 1500, readUntil: iso(NOW - DAY), topApp: 'WhatsApp', topMb: 1000,
    apps: [{ name: 'WhatsApp', mb: 1000 }, { name: 'Chrome', mb: 400 }, { name: 'Instagram', mb: 100 }] });
  assert.deepEqual(r.apps.map(a => [a.name, a.mb, a.people]), [['Chrome', 1100, 2], ['WhatsApp', 1000, 1], ['Instagram', 100, 1]], 'the list\'s apps added up over the latest readings only: the older reading stands in no sum');
  assert.deepEqual(J(r.totals), { people: 2, totalMb: 2200, avgMb: 1100, top: { name: 'Chrome', mb: 1100, people: 2 } });
  assert.deepEqual(J(B.dataReadings([])), { people: [], apps: [], totals: { people: 0, totalMb: 0, avgMb: null, top: null } }, 'nothing read: no figure, never a nought average');
  assert.deepEqual(J(B.dataReadings(null)), J(B.dataReadings([])));
});

test('THE CAPS, THE ORDER AND THE TOTAL: five apps a person, ten for the list; ties by name; the month is the phone\'s whole total, else what was kept; an app of no MB is not one', () => {
  const many = Array.from({ length: 12 }, (_, i) => ['App ' + String.fromCharCode(65 + i), 'com.a' + i, 100 - i]);
  const r = B.dataReadings([rd({ data_usage: use(NOW, 5000, [...many, ['Nothing', 'com.n', 0], ['Negative', 'com.g', -5]]) })]);
  assert.equal(r.people[0].apps.length, B.BUNDLE_APPS_SHOWN, 'five apps a person');
  assert.equal(r.people[0].apps.length, 5);
  assert.equal(r.apps.length, B.BUNDLE_USE_APPS_SHOWN, 'ten for the whole list'); assert.equal(B.BUNDLE_USE_APPS_SHOWN, 10);
  assert.equal(r.people[0].monthMb, 5000, 'the month is the total the phone\'s whole read came to');
  assert.ok(!r.apps.some(a => /Nothing|Negative/.test(a.name)));
  const kept = B.dataReadings([rd({ data_usage: use(NOW, null, [['Chrome', 'com.c', 300], ['WhatsApp', 'com.w', 200]]) })]);
  assert.equal(kept.people[0].monthMb, 500, 'a request with no total: what was kept');
  const tie = B.dataReadings([rd({ staff_id: 'B1', staff_name: 'ZED', data_usage: use(NOW, 100, [['Chrome', 'com.c', 100]]) }), rd({ staff_id: 'A1', staff_name: 'ABEL', data_usage: use(NOW, 100, [['Chrome', 'com.c', 100]]) })]);
  assert.deepEqual(tie.people.map(p => p.name), ['ABEL', 'ZED'], 'the same month: by name');
  // two requests at the same moment of reading: the later request stands
  const same = B.dataReadings([rd({ created_at: iso(NOW - 2 * HOUR), data_usage: use(NOW - 3 * HOUR, 111, [['Chrome', 'com.c', 111]]) }), rd({ created_at: iso(NOW - HOUR), data_usage: use(NOW - 3 * HOUR, 222, [['Chrome', 'com.c', 222]]) })]);
  assert.equal(same.people[0].monthMb, 222);
});

/* ---------------- the made-up book ---------------- */

const DAR = 'DAR EAST', MBE = 'MBEYA';
const F1 = 'DFO/005/2026', F2 = 'DFO/006/2026', FM = 'DFO/008/2026';
const CODE = { r1: 'ZQ-R1-4401', r2: 'ZQ-R2-4402', r3: 'ZQ-R3-4403', r4: 'ZQ-R4-4404', r5: 'ZQ-R5-4405', r6: 'ZQ-R6-4408', rp: 'ZQ-RP-4409', vw: 'ZQ-VW-4406', nt: 'ZQ-NT-4407', ad: 'ZQ-AD-9001', a1: 'ZQ-A1-3301' };
const TEAMCODES = ['KON 123', 'UYO 456', 'NOZ 789'];
const SECRETS = [...Object.values(CODE), ...TEAMCODES];
const book = (over = {}) => ({
  settings: [],
  teams: [{ team: 'KONGOWE', zone: DAR, gmo: 'DEMO GMO ONE', team_code: 'KON 123' }, { team: 'UYOLE', zone: MBE, gmo: 'DEMO GMO FAR', team_code: 'UYO 456' }, { team: 'NOZONE', zone: null, gmo: null, team_code: 'NOZ 789' }],
  roles: [{ role: 'GMO', tabs: ['calls'] }],
  access_codes: [{ code: CODE.r1, name: 'DEMO READER ONE', role: 'GMO', teams: ['KONGOWE'], tabs: ['calls'] }],
  staff_registry: [{ id: F1, name: 'DEMO OFFICER ONE', role: 'Field Officer - KONGOWE', zone: DAR, status: 'Active' }],
  call_users: [], call_agents: [], advance_requests: [], bundle_requests: [], audit_log: [],
  ...over,
});
const fig = (name, o = {}) => ({ name, team: 'KONGOWE', dials: 0, calls: 0, duration: 0, otherDuration: 0, portfolio: 0, nonPortfolio: 0, connected: 0, customers: 0, ...o });
const WEEK = () => [
  fig('DEMO OFFICER ONE', { duration: 1800, otherDuration: 600, dials: 12 }),
  fig('DEMO OFFICER TWO', { duration: 60, dials: 3 }),
  fig('DEMO FAR OFFICER', { team: 'UYOLE', duration: 3000, dials: 20 }),
  fig('(unknown)', { duration: 99999 }),
];
const TODAY = () => [fig('DEMO OFFICER ONE', { duration: 600, otherDuration: 60 }), fig('DEMO FAR OFFICER', { team: 'UYOLE', duration: 1200 })];
/** The call board as the database answers it: the rows of the teams it is asked for (no list of teams is every team). `seen` collects what it was asked. */
const board = seen => ({ call_board_rollup: (store, a) => { if (seen) seen.push(a); const keep = r => !a.p_teams || a.p_teams.includes(r.team); return { w: WEEK().filter(keep), t: TODAY().filter(keep) }; } });
const mk = (over = {}, opts = {}, seen = null) => fakeDb(book(over), { rpc: board(seen), ...opts });
const reader = (code, name, teams, extra = {}) => ({ code, name, role: 'GMO', teams, tabs: ['calls'], ...extra });
const R_DAR = reader(CODE.r1, 'DEMO READER ONE', ['KONGOWE']);
const R_MBE = reader(CODE.r2, 'DEMO READER TWO', ['UYOLE']);
const R_ALL = reader(CODE.r3, 'DEMO READER THREE', null);
const R_NONE = reader(CODE.r4, 'DEMO READER FOUR', []);                  // a code that holds a list of no team at all
const R_DAR2 = reader(CODE.r5, 'DEMO READER FIVE', ['KONGOWE']);
const R_TWO = reader(CODE.r6, 'DEMO READER SIX', ['KONGOWE', 'UYOLE']);
const R_VIEW = reader(CODE.vw, 'THE VIEWER', null, { readOnly: true });
const ACC = { code: CODE.a1, name: 'DEMO ACCOUNTANT ONE', role: 'ACCOUNTANT', teams: ['KONGOWE'], tabs: ['bundle'] };
const NOTAB = { code: CODE.nt, name: 'NO TAB', role: 'MANAGER', teams: ['KONGOWE'], tabs: [] };
const ONLYMENU = { code: CODE.rp, name: 'ONLY THE MENU ID', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['bundlerep'] };   // holds a tab NAMED bundlerep and nothing else
const ADMIN = { code: CODE.ad, name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings'], allTabs: true };
const call = (db, user, fn, args = {}, at = NOW) => portalApi(db, user, fn, args, at);
const refused = (p, status, re) => assert.rejects(p, e => { assert.equal(e.status, status, String(e.message)); if (re) assert.match(e.message, re); return true; });
const snap = (db, names) => JSON.stringify(names.map(n => db._dump(n)));
const ALL_TABLES = ['teams', 'access_codes', 'staff_registry', 'call_users', 'call_agents', 'advance_requests', 'settings', 'roles', 'bundle_requests', 'audit_log'];
let seq = 0;
const req = (o = {}) => ({ id: 'R' + (++seq), created_at: iso(NOW - 2 * HOUR), staff_id: F1, staff_name: 'DEMO OFFICER ONE', staff_role: 'Field Officer - KONGOWE', zone: DAR, team: 'KONGOWE', kind: 'mb', amount: 500, note: null,
  asked_by: 'KONGOWE \u00B7 F.O', asked_role: 'FIELD OFFICER', status: 'open', auto: false, reject_reason: null, decided_by: null, decided_at: null, data_usage: null, top_app: null, top_app_mb: null, ...o });
const READINGS = () => [
  req({ id: 'u1', created_at: iso(NOW - 10 * DAY), data_usage: use(NOW - 10 * DAY, 900, [['WhatsApp', 'com.w', 600], ['Chrome', 'com.c', 300]]) }),                           // the older reading of the same person
  req({ id: 'u2', created_at: iso(NOW - DAY), data_usage: use(NOW - DAY, 1500, [['WhatsApp', 'com.w', 1000], ['Chrome', 'com.c', 400], ['Instagram', 'com.i', 100]]) }),     // the latest
  req({ id: 'u3', staff_id: F2, staff_name: 'DEMO OFFICER TWO', created_at: iso(NOW - 2 * DAY), data_usage: use(NOW - 2 * DAY, 700, [['Chrome', 'com.c', 700]]) }),
  req({ id: 'u4', staff_id: FM, staff_name: 'DEMO FAR OFFICER', staff_role: 'Field Officer - UYOLE', zone: MBE, team: 'UYOLE', created_at: iso(NOW - 3 * DAY), data_usage: use(NOW - 3 * DAY, 2500, [['TikTok', 'com.t', 2000], ['Chrome', 'com.c', 500]]) }),
  req({ id: 'u5', staff_id: null, staff_name: 'DEMO NO TEAM', staff_role: null, zone: null, team: null, created_at: iso(NOW - 4 * DAY), data_usage: use(NOW - 4 * DAY, 300, [['Chrome', 'com.c', 300]]) }),   // a request that names no team and no zone
  req({ id: 'u8', staff_id: 'DFO/010/2026', staff_name: 'DEMO LEADER ONE', staff_role: 'GMO', zone: DAR, team: null, created_at: iso(NOW - 6 * DAY), data_usage: use(NOW - 6 * DAY, 450, [['Chrome', 'com.c', 450]]) }),   // filed under a leader's OWN code: the zone is the person's, the team is none
  req({ id: 'u6', staff_id: 'DFO/099/2026', staff_name: 'DEMO LAST MONTH', created_at: iso(MONTH_START - 3 * DAY), data_usage: use(MONTH_START - 3 * DAY, 9999, [['Chrome', 'com.c', 9999]]) }),   // a reading of the month before
  req({ id: 'u7', staff_id: 'DFO/098/2026', staff_name: 'DEMO NO READING', kind: 'minutes', amount: 30 }),                                                                                     // asked for minutes only
];
/** The tables a call read or wrote, in order. */
function watch(db) {
  const names = [];
  const from = db.from.bind(db);
  db.from = n => { names.push(n); return from(n); };
  return names;
}

/* ---------------- the door ---------------- */

test('THE USAGE IS CALL REPORTS\' DOOR: the tab calls opens it; the requests\' tab does not, and a tab NAMED bundlerep is no key; the usage does not open the requests; a view-only code and the admin may read it', async () => {
  const db = mk({ bundle_requests: READINGS() });
  for (const u of [R_DAR, R_ALL, R_VIEW, ADMIN]) assert.equal((await call(mk({ bundle_requests: READINGS() }), u, 'bundleUsage')).ready, true, u.name + ' reads it');
  await refused(call(db, ACC, 'bundleUsage'), 403, /not open to your role/);
  await refused(call(db, NOTAB, 'bundleUsage'), 403, /not open to your role/);
  await refused(call(db, ONLYMENU, 'bundleUsage'), 403, /not open to your role/);
  await refused(call(db, R_DAR, 'bundleList'), 403, /not open to your role/);
  await refused(call(db, R_DAR, 'bundleServe', { key: 'u1' }), 403, /not open to your role/);
  assert.ok((await call(db, ACC, 'bundleList')).ready, 'the accountant\'s own list is as it was');
  const s = read('api/_lib/portal-core.js');
  assert.match(s, /callReport: \['calls'\], callOfficers: \['calls'\]/, 'Call Reports\' own gate');
  assert.match(s, /bundleUsage: \['calls'\]/, 'and the usage\'s is the same tab');
});

test('THE USAGE ONLY READS, AND HAS NO TICK OF ITS OWN: not on the audit list, nothing written, registered with the portal, no box for it on Roles & access (Call Reports\' box opens it); nothing on /api/upload or /api/call names it', async () => {
  assert.ok(PORTAL_FUNCTIONS.includes('bundleUsage'), 'the portal dispatches it');
  assert.ok(!AUDITED.has('bundleUsage'), 'a read is not on the audit list: a view-only code is not stopped');
  assert.ok(!EXTRA_TABS.includes('bundlerep') && !ADMIN_TABS.includes('bundlerep'), 'no box of its own on Roles & access: the owner said to use Call Reports\' access');
  assert.ok(USER_TABS.includes('calls') && EXTRA_TABS.includes('bundle'), 'the box that opens the usage is Call Reports\'; the accountants\' box is the requests\'');
  const db = mk({ bundle_requests: READINGS() });
  const before = snap(db, ALL_TABLES);
  await call(db, R_VIEW, 'bundleUsage');
  await call(db, R_DAR, 'bundleUsage');
  await new Promise(r => setTimeout(r, 25));
  assert.equal(snap(db, ALL_TABLES), before, 'no table was changed, and no audit line was written');
  for (const f of fs.readdirSync(new URL('../api/_lib/', import.meta.url)).filter(f => /^(upload|call)/.test(f)).map(f => 'api/_lib/' + f).concat(['api/upload.js', 'api/call.js'])) {
    assert.ok(!/bundleUsage|dataReadings|bundlerep/i.test(read(f)), f + ' says nothing of the usage: the upload and the call app are not asked for it');
  }
});

/* ---------------- the calls part ---------------- */

test('THE CALLS PART: the minutes are the call board\'s own, a row a person, the board\'s nobody line is nobody, and the viewer\'s TEAMS are what the DATABASE is asked for', async () => {
  const seen = [];
  const db = mk({ bundle_requests: READINGS() }, {}, seen);
  const a = await call(db, R_DAR, 'bundleUsage');
  assert.equal(a.ready, true); assert.equal(a.noTeam, false); assert.deepEqual([a.from, a.to, a.today, a.month], ['2026-12-21', '2026-12-27', '2026-12-21', '2026-12']);
  assert.equal(a.calls.ok, true);
  assert.deepEqual(J(a.calls.rows), [
    { name: 'DEMO OFFICER ONE', team: 'KONGOWE', today: 11, week: 40, pfWeek: 30, otherWeek: 10, dials: 12 },
    { name: 'DEMO OFFICER TWO', team: 'KONGOWE', today: 0, week: 1, pfWeek: 1, otherWeek: 0, dials: 3 },
  ], 'the viewer\'s team\'s people, the most talk first; the board\'s (unknown) line is nobody; the far team\'s people are not here');
  assert.deepEqual(J(a.calls.totals), { people: 2, today: 11, week: 41, pfWeek: 31, dials: 15 });
  assert.equal(seen.length, 1, 'ONE rollup');
  assert.deepEqual([seen[0].p_from, seen[0].p_to, seen[0].p_day], ['2026-12-21', '2026-12-27', '2026-12-21']);
  assert.ok(Array.isArray(seen[0].p_teams) && seen[0].p_teams.includes('KONGOWE') && !seen[0].p_teams.includes('UYOLE'), 'the viewer\'s teams were asked for at the database: ' + JSON.stringify(seen[0].p_teams));
  const far = await call(mk({ bundle_requests: READINGS() }), R_MBE, 'bundleUsage');
  assert.deepEqual(far.calls.rows.map(r => [r.name, r.week, r.today]), [['DEMO FAR OFFICER', 50, 20]]);
  const two = await call(mk({ bundle_requests: READINGS() }), R_TWO, 'bundleUsage');
  assert.deepEqual(two.calls.rows.map(r => [r.name, r.week]), [['DEMO FAR OFFICER', 50], ['DEMO OFFICER ONE', 40], ['DEMO OFFICER TWO', 1]], 'a viewer of two teams sees the people of both, the most talk first');
  const seenAll = [];
  const all = await call(mk({ bundle_requests: READINGS() }, {}, seenAll), R_ALL, 'bundleUsage');
  assert.deepEqual(all.calls.rows.map(r => [r.name, r.week]), [['DEMO FAR OFFICER', 50], ['DEMO OFFICER ONE', 40], ['DEMO OFFICER TWO', 1]], 'a viewer who reaches every team sees every person, the most talk first');
  assert.equal(seenAll[0].p_teams, null, 'and the database is asked for every team');
});

test('THE ADMIN ROLE IS LEFT OUT OF THE TALK MINUTES TOO (the owner, 29 Dec 2026: "admin away from minutes list too not just mb"): no row and nothing in the totals, found by the name its HOPE Calls sign-in carries', async () => {
  const signIns = [{ user_id: 'UADM', name: 'DEMO THE ADMIN', role: ' Admin ', team: null }, { user_id: 'UOFF', name: 'DEMO OFFICER TWO', role: 'OFFICER', team: 'KONGOWE' }];
  const rpc = { call_board_rollup: () => ({ w: WEEK().concat(fig('DEMO THE ADMIN', { duration: 5000, dials: 9 })), t: TODAY().concat(fig('Demo  The Admin', { duration: 100 })) }) };
  const plain = await call(mk({ bundle_requests: READINGS() }), R_ALL, 'bundleUsage');
  const got = await call(mk({ bundle_requests: READINGS(), call_users: signIns }, { rpc }), R_ALL, 'bundleUsage');
  assert.deepEqual(J(got.calls.rows), J(plain.calls.rows), 'the list is the list without the ADMIN, and an officer\'s own sign-in leaves them on it');
  assert.deepEqual(J(got.calls.totals), J(plain.calls.totals), 'and so are the totals');
  assert.ok(!JSON.stringify(got).toUpperCase().includes('THE ADMIN'));
  // nobody signed in as ADMIN: the board's rows are all there, as before
  const without = await call(mk({ bundle_requests: READINGS() }, { rpc }), R_ALL, 'bundleUsage');
  assert.ok(without.calls.rows.some(r => r.name === 'DEMO THE ADMIN'), 'only the sign-in\'s role takes a name off');
});

test('A BOARD THAT CANNOT BE READ IS DASHES, NEVER NOUGHTS, and the data part still answers', async () => {
  const db = mk({ bundle_requests: READINGS() }, { rpc: {} });          // the database function is not there: the board cannot be read
  const a = await call(db, R_DAR, 'bundleUsage');
  assert.equal(a.calls.ok, false); assert.deepEqual(a.calls.rows, []);
  assert.deepEqual(J(a.calls.totals), { people: 0, today: null, week: null, pfWeek: null, dials: null }, 'no figure of the calls is known: null, never 0');
  assert.deepEqual(a.data.people.map(p => p.name), ['DEMO OFFICER ONE', 'DEMO OFFICER TWO'], 'the other part is not held back by it');
  assert.equal(a.ready, true);
});

/* ---------------- the data part ---------------- */

test('THE DATA PART: the viewer\'s teams\' people, the month\'s latest reading of each, the apps added up; a reading of last month, a request with no reading and another team\'s people are not here', async () => {
  const dar = await call(mk({ bundle_requests: READINGS() }), R_DAR, 'bundleUsage');
  assert.equal(dar.data.ready, true); assert.equal(dar.data.note, null);
  assert.deepEqual(dar.data.people.map(p => [p.name, p.monthMb, p.zone, p.team]), [['DEMO OFFICER ONE', 1500, DAR, 'KONGOWE'], ['DEMO OFFICER TWO', 700, DAR, 'KONGOWE']], 'the latest reading wins (1,500, not the older 900); the other team\'s, the no-team ones, last month\'s and the minutes-only request are not here');
  assert.deepEqual(J(dar.data.people[0]), { name: 'DEMO OFFICER ONE', role: 'Field Officer - KONGOWE', zone: DAR, team: 'KONGOWE', monthMb: 1500, readUntil: iso(NOW - DAY), topApp: 'WhatsApp', topMb: 1000,
    apps: [{ name: 'WhatsApp', mb: 1000 }, { name: 'Chrome', mb: 400 }, { name: 'Instagram', mb: 100 }] });
  assert.deepEqual(dar.data.apps.map(a => [a.name, a.mb, a.people]), [['Chrome', 1100, 2], ['WhatsApp', 1000, 1], ['Instagram', 100, 1]]);
  assert.deepEqual(J(dar.data.totals), { people: 2, totalMb: 2200, avgMb: 1100, top: { name: 'Chrome', mb: 1100, people: 2 } });
  const mbe = await call(mk({ bundle_requests: READINGS() }), R_MBE, 'bundleUsage');
  assert.deepEqual(mbe.data.people.map(p => [p.name, p.monthMb]), [['DEMO FAR OFFICER', 2500]]);
  const two = await call(mk({ bundle_requests: READINGS() }), R_TWO, 'bundleUsage');
  assert.deepEqual(two.data.people.map(p => [p.name, p.monthMb]), [['DEMO FAR OFFICER', 2500], ['DEMO OFFICER ONE', 1500], ['DEMO OFFICER TWO', 700]], 'two teams: the people of both');
  const all = await call(mk({ bundle_requests: READINGS() }), R_ALL, 'bundleUsage');
  assert.deepEqual(all.data.people.map(p => [p.name, p.monthMb]), [['DEMO FAR OFFICER', 2500], ['DEMO OFFICER ONE', 1500], ['DEMO OFFICER TWO', 700], ['DEMO LEADER ONE', 450], ['DEMO NO TEAM', 300]], 'every team: also the requests that carry no team');
  assert.deepEqual(J(all.data.totals), { people: 5, totalMb: 5450, avgMb: 1090, top: { name: 'Chrome', mb: 2350, people: 5 } });
  const admin = await call(mk({ bundle_requests: READINGS() }), ADMIN, 'bundleUsage');
  assert.deepEqual(admin.data.people.map(p => p.name), all.data.people.map(p => p.name), 'the admin reaches every team');
});

test('A REQUEST FILED UNDER A LEADER\'S OWN CODE CARRIES NO TEAM (bundleWho_ keeps the code\'s team, never the person\'s), so only a viewer of every team sees it: a viewer of the leader\'s own zone and team does not', async () => {
  const dar = await call(mk({ bundle_requests: READINGS() }), R_DAR, 'bundleUsage');
  assert.ok(!dar.data.people.some(p => p.name === 'DEMO LEADER ONE'), 'the leader\'s own request (zone ' + DAR + ', no team) is not shown to a viewer of one team of that zone');
  const all = await call(mk({ bundle_requests: READINGS() }), R_ALL, 'bundleUsage');
  const lead = all.data.people.find(p => p.name === 'DEMO LEADER ONE');
  assert.ok(lead && lead.team === null && lead.zone === DAR, 'a viewer of every team sees it, with the zone and no team');
  const note = read('public/mod/bundlerep.js');
  assert.ok(/Ombi lililotumwa kwa msimbo wa kiongozi/.test(note) && /filed under a leader\\'s own code carries no team/.test(note), 'and the screen says so, in both languages');
});

test('A CODE THAT HOLDS NO TEAM SEES NOTHING AND IS TOLD SO, and neither the board nor the table is asked', async () => {
  const seen = [];
  const db = mk({ bundle_requests: READINGS() }, {}, seen);
  const names = watch(db);
  const a = await call(db, R_NONE, 'bundleUsage');
  assert.equal(a.noTeam, true); assert.match(a.note, /Msimbo wako hauna timu.*Your code holds no teams/s);
  assert.deepEqual([a.calls.rows, a.data.people], [[], []]);
  assert.equal(seen.length, 0, 'the board is not asked'); assert.ok(!names.includes('bundle_requests'), 'the table is not read: ' + names.join(','));
});

test('A BOOK WITHOUT THE TABLE IS TOLD SO, NAMING THE FILE, and the calls part still answers', async () => {
  const db = mk({}, { missingTables: ['bundle_requests'] });
  const a = await call(db, R_DAR, 'bundleUsage');
  assert.equal(a.ready, true, 'the screen is there'); assert.equal(a.data.ready, false);
  assert.match(a.data.note, /Jedwali la maombi ya vifurushi halipo bado.*The bundle requests table is not there yet/s); assert.match(a.data.note, /db\/RUN-ME-130-bundle-requests\.sql/);
  assert.deepEqual(a.data.people, []); assert.equal(a.calls.ok, true); assert.equal(a.calls.rows.length, 2, 'the minutes are not held back by it');
});

test('THE ADMIN ROLE IS LEFT OUT OF DATA USAGE (the owner, 29 Dec 2026): no row, no app, no total and no phone waiting of theirs, from either table', async () => {
  const admins = [req({ id: 'a1', staff_id: null, staff_name: 'DEMO THE ADMIN', staff_role: 'ADMIN', zone: null, team: null, data_usage: use(NOW - HOUR, 9000, [['AdminApp', 'com.a', 9000]]) })];
  const phones = [{ ...req({ id: 'a2', staff_id: null, staff_name: 'DEMO OTHER ADMIN', staff_role: ' admin ', zone: null, team: null }), data_usage: { state: 'old' } },
    { ...req({ id: 'a3', staff_id: null, staff_name: 'DEMO THIRD ADMIN', staff_role: 'Admin', zone: null, team: null }), data_usage: use(NOW - HOUR, 8000, [['AdminApp2', 'com.a2', 8000]]) }];
  const plain = await call(mk({ bundle_requests: READINGS() }), R_ALL, 'bundleUsage');
  const got = await call(mk({ bundle_requests: READINGS().concat(admins), phone_data_use: phones }), R_ALL, 'bundleUsage');
  assert.deepEqual(J(got.data.people), J(plain.data.people), 'the list is the list without them');
  assert.deepEqual(J(got.data.apps), J(plain.data.apps)); assert.deepEqual(J(got.data.totals), J(plain.data.totals));
  assert.deepEqual(J(got.data.waiting), J(plain.data.waiting));
  assert.ok(!JSON.stringify(got).includes('DEMO THE ADMIN') && !JSON.stringify(got).includes('AdminApp'));
});

/* ---------------- the cost ---------------- */

test('THE COST: ONE rollup and one read of each of the two tables (no teams or codes of its own, no call rows, no registry); the next reader of the same teams in the minute reads nothing; other teams and the next minute read again', async () => {
  const seen = [];
  const db = mk({ bundle_requests: READINGS() }, {}, seen);
  const names = watch(db);
  await call(db, R_DAR, 'bundleUsage');
  assert.deepEqual([...new Set(names)].sort(), ['bundle_requests', 'call_users', 'phone_data_use', 'teams'], 'the tables read (call_users: the names whose sign-in is ADMIN, left out of the minutes): ' + names.join(','));   // the teams are the DOOR\'s own kept read (every screen shares it); the usage reads no teams and no codes of its own
  assert.equal(names.filter(n => n === 'teams').length, 1, 'the teams once, by the door');
  assert.equal(names.filter(n => n === 'bundle_requests').length, 1, 'ONE read of the requests'); assert.equal(names.filter(n => n === 'phone_data_use').length, 1, 'and one of the phones\' own readings (Part 316)'); assert.equal(seen.length, 1, 'ONE rollup');
  const before = names.length;
  const again = await call(db, R_DAR2, 'bundleUsage', {}, NOW + 5000);
  assert.equal(names.length, before, 'a second reader of the same teams in the same minute reads nothing'); assert.equal(seen.length, 1);
  assert.deepEqual(again.data.people.map(p => p.name), ['DEMO OFFICER ONE', 'DEMO OFFICER TWO']);
  await call(db, R_MBE, 'bundleUsage', {}, NOW + 6000);
  assert.equal(seen.length, 2, 'other teams are another answer'); assert.equal(names.filter(n => n === 'bundle_requests').length, 2);
  await call(db, R_DAR, 'bundleUsage', {}, NOW + 70 * 1000);
  assert.equal(seen.length, 3, 'after the minute it is read again'); assert.equal(names.filter(n => n === 'bundle_requests').length, 3);
});

test('NO CODE AND NO STAFF ID LEAVES: no access code, no team code and no registry ID is in any answer, whoever asks', async () => {
  for (const u of [R_DAR, R_MBE, R_TWO, R_ALL, R_NONE, R_VIEW, ADMIN]) {
    const text = JSON.stringify(await call(mk({ bundle_requests: READINGS() }), u, 'bundleUsage'));
    for (const s of SECRETS) assert.ok(!text.includes(s), 'the answer to ' + u.name + ' carries ' + s);
    for (const id of [F1, F2, FM, 'DFO/099/2026', 'DFO/010/2026']) assert.ok(!text.includes(id), 'the answer to ' + u.name + ' carries the registry ID ' + id);
  }
});

/* ---------------- the page ---------------- */

const PAGE_SRC = read('public/mod/bundlerep.js');
const settle = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); await new Promise(r => setImmediate(r)); };
/** The page in an empty window with the helpers the core page gives a module; `answer` is what the server says to bundleUsage. */
function load(answer) {
  const calls = [], drawers = [], paints = [], boards = [];
  const win = {
    S: { filters: {}, view: 'bundlerep' }, VIEWS: {}, HEAD: '', ONROW: 'unset',
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    money: n => (n == null || n === '' ? '' : String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')),
    col: (key, label, kind) => ({ key, label, kind }),
    kpi: (label, value, sub) => '<kpi>' + label + '|' + value + '|' + (sub || '') + '</kpi>',
    eatDt_: v => 'EAT ' + String(v).slice(0, 16).replace('T', ' '),
    srv: (fn, args) => { calls.push([fn, J(args)]); return Promise.resolve(typeof answer === 'function' ? answer() : answer); },
    drawer: h => drawers.push(h), paint: k => paints.push(k),
    board: (...args) => { boards.push(J(args)); return '<board ' + args[0] + '>'; },
  };
  vm.createContext(win);
  vm.runInContext(PAGE_SRC, win);
  return { win, calls, drawers, paints, boards, run: code => vm.runInContext(code, win) };
}
const real = async (user, over = {}) => J(await call(mk({ bundle_requests: READINGS(), ...over }), user, 'bundleUsage'));

test('THE PAGE IS PLAIN ES5 (the Android app\'s older web views read it) and defines the screen and its helpers', () => {
  require('acorn').parse(PAGE_SRC, { ecmaVersion: 5 });
  const h = load({});
  assert.equal(typeof h.win.VIEWS.bundlerep, 'function');
  for (const f of ['brMin_', 'brPills_', 'brCalls_', 'brApps_', 'brData_', 'brDraw_', 'brPart_', 'brRow_']) assert.equal(h.run('typeof ' + f), 'function', f);
});

test('OPENING IT asks the server ONCE and draws the talk minutes: the head has the figures and the two buttons (inline handlers), the rows are the board\'s, a blank cell is a dash in the head', async () => {
  const a = await real(R_DAR);
  const h = load(a);
  await h.win.VIEWS.bundlerep();
  assert.deepEqual(h.calls, [['bundleUsage', {}]], 'one request and no other');
  const head = h.win.HEAD;
  assert.match(head, /<kpi>Watu \/ People\|2\|/); assert.match(head, /<kpi>Dakika leo \/ Minutes today\|11\|/); assert.match(head, /<kpi>Dakika wiki \/ Minutes this week\|41\|2026-12-21 \u2192 2026-12-27<\/kpi>/);
  assert.match(head, /<kpi>Za portfolio \/ Portfolio\|31\|/); assert.match(head, /<kpi>Majaribio \/ Dials\|15\|/);
  assert.ok(head.includes('onclick="return brPart_(\'calls\')"') && head.includes('onclick="return brPart_(\'data\')"'), 'two buttons, wired inline so a repaint cannot lose them');
  assert.match(head, /class="btn sm" type="button" onclick="return brPart_\('calls'\)"/, 'the open part is the filled one');
  assert.match(head, /class="btn sm ghost" type="button" onclick="return brPart_\('data'\)"/);
  assert.ok(!/undefined|NaN|\bnull\b/.test(head), 'no stray word in the head');
  assert.deepEqual(h.win.S.rows.map(r => r.name), ['DEMO OFFICER ONE', 'DEMO OFFICER TWO']);
  assert.deepEqual(J(h.win.S.cols.map(c => c.key)), ['name', 'team', 'today', 'week', 'pfWeek', 'otherWeek', 'dials']);
  for (const c of h.win.S.cols) if (c.get) assert.doesNotThrow(() => c.get(h.win.S.rows[0]), c.key);
  assert.equal(h.win.ONROW, null, 'a talk row opens nothing');
  assert.match(h.win.S.foot, /2 watu \/ people/);
});

test('A BOARD THAT COULD NOT BE READ SAYS SO AND SHOWS DASHES, NEVER NOUGHTS', async () => {
  const a = await real(R_DAR, {});
  const gone = load({ ...a, calls: { ok: false, rows: [], totals: { people: 0, today: null, week: null, pfWeek: null, dials: null } } });
  await gone.win.VIEWS.bundlerep();
  assert.match(gone.win.HEAD, /<kpi>Dakika leo \/ Minutes today\|\u2014\|/); assert.match(gone.win.HEAD, /<kpi>Dakika wiki \/ Minutes this week\|\u2014\|/);
  assert.match(gone.win.HEAD, /Dakika za maongezi hazipatikani sasa/); assert.match(gone.win.HEAD, /Talk minutes cannot be read right now/);
  assert.deepEqual(gone.win.S.rows, []);
});

test('THE OTHER PART is drawn from the SAME answer with no new ask and the screen painted again; its head, its apps, its rows and what is not here', async () => {
  const a = await real(R_DAR);
  const h = load(a);
  await h.win.VIEWS.bundlerep();
  h.win.brPart_('data');
  assert.equal(h.calls.length, 1, 'no new ask'); assert.deepEqual(h.paints, [true]);
  const head = h.win.HEAD;
  assert.match(head, /<kpi>Watu \/ People\|2\|/); assert.match(head, /<kpi>MB zote \/ Total MB\|2,200\|mwezi 2026-12/); assert.match(head, /<kpi>Wastani kwa mtu \/ Average a person\|1,100\|MB<\/kpi>/);
  assert.match(head, /<kpi>Programu kuu \/ Top app\|Chrome\|1,100 MB<\/kpi>/);
  assert.match(head, /class="btn sm ghost" type="button" onclick="return brPart_\('calls'\)"/); assert.match(head, /class="btn sm" type="button" onclick="return brPart_\('data'\)"/);
  assert.match(head, /Simu iliyoruhusu auto updates hutuma usomaji wake yenyewe mara moja kwa siku/, 'the screen says who is here and who is not'); assert.match(head, /A phone with auto updates allowed sends its own reading once a day/);
  assert.match(head, /Ombi lililotumwa kwa msimbo wa kiongozi mwenyewe halina timu/); assert.match(head, /filed under a leader's own code carries no team, so only someone who reaches every team sees it/);
  assert.match(head, /<td>Chrome<\/td><td>1,100<\/td><td>2<\/td>/, 'the list\'s apps');
  assert.deepEqual(h.win.S.rows.map(r => [r.name, r.monthMb]), [['DEMO OFFICER ONE', 1500], ['DEMO OFFICER TWO', 700]]);
  assert.deepEqual(J(h.win.S.cols.map(c => c.key)), ['name', 'role', 'zone', 'team', 'monthMb', 'topApp', 'readUntil']);
  assert.equal(h.win.S.cols.find(c => c.key === 'topApp').get(h.win.S.rows[0]), 'WhatsApp (1,000 MB)');
  assert.equal(typeof h.win.ONROW, 'function'); assert.equal(h.win.ONROW.name, 'brRow_');
  h.win.brPart_('calls'); assert.match(h.win.HEAD, /Dakika leo \/ Minutes today/); assert.equal(h.win.ONROW, null); assert.equal(h.calls.length, 1);
  h.win.brPart_('anything else'); assert.match(h.win.HEAD, /Dakika leo \/ Minutes today/, 'a part that is not one is the calls');
});

test('A ROW OPENS THE PERSON\'S APPS; a name or an app is drawn as TEXT, never as markup', async () => {
  const rows = [req({ id: 'x1', staff_id: 'DFO/050/2026', staff_name: 'DEMO <B>BOLD</B> ONE', data_usage: use(NOW - HOUR, 900, [['Tricky <i>app</i>', 'com.x', 600], ['Chrome', 'com.c', 300]]) })];
  const a = await real(R_DAR, { bundle_requests: rows });
  const h = load(a);
  await h.win.VIEWS.bundlerep(); h.win.brPart_('data');
  h.win.ONROW(h.win.S.rows[0]);
  const d = h.drawers.pop();
  assert.ok(!/<B>BOLD<\/B>|<i>app<\/i>/.test(d), 'what a name or an app says is text');
  assert.ok(d.includes('DEMO &lt;B&gt;BOLD&lt;/B&gt; ONE') && d.includes('Tricky &lt;i&gt;app&lt;/i&gt;'));
  assert.match(d, /900 MB/); assert.match(d, /<td>Chrome<\/td><td>300<\/td>/); assert.match(d, /EAT 2026-12-21 08:00 EAT/, 'when it was read');
  assert.match(d, /Usomaji ni wa mwezi hadi ombi la mwisho/);
});

test('NOTHING TO SHOW IS SAID: a code that holds no team, a book without the table, nobody with a reading', async () => {
  const none = load(await real(R_NONE));
  await none.win.VIEWS.bundlerep();
  assert.match(none.win.HEAD, /\u26A0 Msimbo wako hauna timu/); assert.match(none.win.HEAD, /Your code holds no teams/);
  assert.ok(!/Dakika za maongezi hazipatikani sasa/.test(none.win.HEAD), 'a code with no team is told so, not that the minutes cannot be read');
  assert.deepEqual(none.win.S.rows, []);
  const gone = load(J(await call(mk({}, { missingTables: ['bundle_requests'] }), R_DAR, 'bundleUsage')));
  await gone.win.VIEWS.bundlerep(); gone.win.brPart_('data');
  assert.match(gone.win.HEAD, /RUN-ME-130-bundle-requests\.sql/); assert.equal(gone.win.ONROW, null, 'no row to open');
  assert.ok(!/Ni simu zilizotuma usomaji/.test(gone.win.HEAD), 'the explanation of who is here is not drawn for a table that is not there');
  assert.match(gone.win.HEAD, /<kpi>Wastani kwa mtu \/ Average a person\|\u2014\|/, 'no average of nobody');
  const empty = load(await real(R_DAR, { bundle_requests: [] }));
  await empty.win.VIEWS.bundlerep(); empty.win.brPart_('data');
  assert.deepEqual(empty.win.S.rows, []); assert.match(empty.win.HEAD, /<kpi>Watu \/ People\|0\|/); assert.match(empty.win.HEAD, /<kpi>Programu kuu \/ Top app\|\u2014\|/);
});

/* ---------------- the menu, the helper and the words ---------------- */

const APP = read('public/app.html');
const NAV = () => vm.runInNewContext(/var NAV = \[[\s\S]*?\n\];/.exec(APP)[0] + '; NAV');
/** The page's own allowed(), run as the page runs it, for a person who holds `tabs` as `role`. */
function allowedFor(role, tabs) {
  const a = APP.indexOf('function allowed(id){'), b = APP.indexOf('/** The first tab this person actually holds');
  assert.ok(a > 0 && b > a, 'allowed() was found');
  const ctx = { NAV: NAV(), NAV_LOAN: [], HIDDEN_VIEWS: ['findcust'], S: { me: { role, tabs } }, isLoanId_: id => typeof id === 'string' && id.indexOf('ln_') === 0 };
  vm.createContext(ctx);
  vm.runInContext(APP.slice(a, b), ctx);
  return id => ctx.allowed(id);
}

test('THE MENU: the usage is ONE entry of the Management part that RIDES ON CALL REPORTS\' TAB (the page\'s own allowed() says who sees it); Call Reports is where it was; the requests are the last button of Finance, still the tab bundle', () => {
  const nav = NAV();
  const rep = nav.find(n => n.id === 'bundlerep'), calls = nav.find(n => n.id === 'calls'), requests = nav.find(n => n.id === 'bundle');
  assert.deepEqual([rep.div, rep.tab, rep.label], ['mgmt', 'calls', 'Ripoti za vifurushi / Bundle Reports'], 'one entry in the Management part, on the Call Reports tab');
  assert.ok(calls && calls.div === undefined && calls.label === 'Call Reports' && !calls.tab, 'Call Reports is where it was, under its own name');
  assert.deepEqual([requests.div, requests.pane, requests.tab, requests.label], ['mgmt', 'grp_finance', undefined, 'Maombi ya vifurushi / Bundle requests']);
  assert.match(APP, /panes:\['finsum', 'advappr', 'advrep', 'impappr', 'imprep', 'impchk', 'grp_bonus', 'bundle'\]/, 'the requests are a button of Finance, after the weekly bonus');
  const order = /var MGMT_ORDER = \[([^\]]*)\]/.exec(APP)[1];
  assert.ok(/'recomm', 'visitchk', 'fleet', 'bundlerep', 'grp_funds'/.test(order) && !/'bundle'/.test(order), 'the usage stands after Recommendations, the visit check and the cars; the requests have no place of their own in the menu');
  assert.match(APP, /bundle:'bundle', bundlerep:'bundlerep'/, 'the screen loads from its own module');
  assert.match(/var READ_FNS = \{([^}]*)\}/.exec(APP)[1], /\bbundleUsage:1\b/, 'a read for the page');
  assert.ok(fs.existsSync(new URL('../public/mod/bundlerep.js', import.meta.url)));
  assert.match(APP, /var BUILD = '2026-12-29-m'/);
  // who sees what, by the page's own rule
  const sees = (role, tabs, id) => allowedFor(role, tabs)(id);
  assert.equal(sees('MANAGER', ['calls'], 'bundlerep'), true, 'whoever holds Call Reports sees the usage');
  assert.equal(sees('MANAGER', ['calls'], 'calls'), true);
  assert.equal(sees('MANAGER', ['bundle'], 'bundlerep'), false, 'a holder of the requests only does not');
  assert.equal(sees('MANAGER', ['bundlerep'], 'bundlerep'), false, 'a tab named bundlerep is no key');
  assert.equal(sees('MANAGER', [], 'bundlerep'), false);
  assert.equal(sees('ADMIN', [], 'bundlerep'), true, 'the admin sees every screen');
  assert.equal(sees('ACCOUNTANT', ['bundle'], 'bundle'), true); assert.equal(sees('ACCOUNTANT', ['bundle'], 'grp_finance'), true, 'the accountants reach the requests from Finance');
  assert.equal(sees('ACCOUNTANT', ['bundle'], 'calls'), false);
});

test('THE HELPER KNOWS THE TWO SCREENS IN THE PAGE\'S OWN WORDS: the usage card and answer go to whoever holds Call Reports, the requests\' to the holders of bundle, and each says where the requests are now', () => {
  const card = id => CARDS.find(c => c.id === id), faq = id => FAQ.find(e => e.id === id);
  const u = card('admin-bundle-usage'), r = card('admin-bundle-report');
  assert.ok(u && r);
  assert.deepEqual(u.tabs, ['calls']); assert.deepEqual(r.tabs, ['bundle']);
  assert.equal(u.where, 'web'); assert.equal(u.leader, false);
  assert.deepEqual(faq('bundle-usage').tabs, ['calls']); assert.deepEqual(faq('bundle-serve').tabs, ['bundle']);
  for (const k of ['any', 'call', 'portal']) assert.ok(!faq('bundle-usage')[k], 'the answer names its screen and is not "' + k + '"');
  const page = PAGE_SRC;
  for (const w of ['Talk minutes', 'Mobile data']) assert.ok(page.includes(w) && u.text.includes(w) && faq('bundle-usage').en.a.includes(w), 'the page\'s own word: ' + w);
  for (const w of ['Dakika za maongezi', 'Data ya simu']) assert.ok(page.includes(w) && faq('bundle-usage').sw.a.includes(w), 'the page\'s own word: ' + w);
  assert.ok(/under Finance\./.test(u.text) && /under Finance\./.test(faq('bundle-usage').en.a) && /chini ya Fedha\./.test(faq('bundle-usage').sw.a), 'the usage\'s answers say where the requests are');
  assert.ok(/Bundle Reports/.test(u.text) && /Call Reports/.test(u.text), 'the card says whose door it is');
  assert.equal(TAB_NOTES.bundlerep[0], 'Bundle Reports'); assert.ok(APP.includes("label:'Ripoti za vifurushi / " + TAB_NOTES.bundlerep[0] + "'"), 'the note names the screen as the English menu does');
  assert.ok(TAB_KEYS.bundlerep && TAB_KEYS.bundlerep.sw.length >= 1 && TAB_KEYS.bundlerep.en.length >= 2, 'the screen has its own words');
  assert.deepEqual(TAB_RIDES, { bundlerep: 'calls' }, 'the helper knows which tab the screen rides on');
  // who is sent which: privacy as mechanism, never to the phone
  const asked = 'ripoti za vifurushi zina sehemu ngapi';
  const sentTo = tabs => pickCards({ source: 'portal', allTabs: false, tabs, leader: false }, asked).map(c => c.id);
  assert.ok(sentTo(['calls']).includes('admin-bundle-usage'), 'a holder of Call Reports is sent the usage card'); assert.ok(!sentTo(['bundle']).includes('admin-bundle-usage'), 'a holder of the requests only is not');
  assert.ok(!sentTo(['calls']).includes('admin-bundle-report'), 'a holder of Call Reports only is not sent the requests\' card');
  assert.deepEqual(pickCards({ source: 'call', allTabs: false, tabs: [], leader: true }, asked).filter(c => /bundle/.test(c.id)), [], 'nothing of either reaches the phone');
  // the screen's own label and note: told to whoever holds the tab it rides on, and to nobody else
  const labels = tabs => screensOf({ source: 'portal', allTabs: false, tabs, leader: false }, asked).labels;
  assert.ok(labels(['calls']).includes(TAB_NOTES.bundlerep[0]), 'a holder of Call Reports is told the screen exists');
  assert.ok(!labels(['bundle']).includes(TAB_NOTES.bundlerep[0]) && labels(['bundle']).includes(TAB_NOTES.bundle[0]), 'a holder of the requests is told of the requests and not of the usage');
  assert.ok(!labels([]).includes(TAB_NOTES.bundlerep[0]));
  assert.ok(screensOf({ source: 'portal', allTabs: true, tabs: [], leader: false }, asked).labels.includes(TAB_NOTES.bundlerep[0]), 'the admin is told of every screen');
  assert.ok(screensOf({ source: 'portal', allTabs: false, tabs: ['calls'], leader: false }, asked).notes.some(n => n.startsWith('- ' + TAB_NOTES.bundlerep[0])), 'and the note of the screen is sent for a question about it');
});

test('NO WORD OF THE WRITE-OFF anywhere a person reads: the page, the server\'s section, every answer, the card, the answer and the notes', async () => {
  const s = read('api/_lib/portal-core.js');
  const a = s.indexOf('THE BUNDLE REPORTS TAB (22 Dec 2026'), b = s.indexOf('/** ONE DECISION ON ONE REQUEST');
  assert.ok(a > 0 && b > a, 'the usage section was found');
  const seen = [PAGE_SRC, s.slice(a, b), read('api/_lib/bundle.js'), TAB_NOTES.bundlerep.join(' '), TAB_NOTES.bundle.join(' '), CARDS.find(c => c.id === 'admin-bundle-usage').text, ...Object.values(FAQ.find(e => e.id === 'bundle-usage')).filter(x => x && x.a).flatMap(x => [x.q, x.a])];
  for (const u of [R_DAR, R_ALL, R_NONE]) seen.push(JSON.stringify(await call(mk({ bundle_requests: READINGS() }), u, 'bundleUsage')));
  for (const t of seen) assert.deepEqual(findWords(t, STAFF_WORDS), [], 'a word of the write-off in: ' + String(t).slice(0, 80));
});

test('THE PHONES THAT HAVE NOT SENT are a board like the others: sortable headers and Excel (the owner, 29 Dec 2026), a row a person with the reason in words, under the list', async () => {
  const phones = [{ ...req({ id: 'w1', staff_id: 'DFO/060/2026', staff_name: 'DEMO OLD APP', staff_role: 'FIELD OFFICER', zone: DAR, team: 'KONGOWE' }), data_usage: { state: 'old' } },
    { ...req({ id: 'w2', staff_id: 'DFO/061/2026', staff_name: 'DEMO NOT YET', staff_role: null, zone: null, team: null }), data_usage: { state: 'wait' } }];
  const a = await real(R_ALL, { phone_data_use: phones });
  const h = load(a);
  await h.win.VIEWS.bundlerep(); h.win.brPart_('data');
  assert.equal(h.boards.length, 1, 'one board, drawn on the data part only');
  const [id, title, , rows, cols, total] = h.boards[0];
  assert.equal(id, 'brWaiting'); assert.equal(title, 'Simu ambazo hazijatuma bado / Phones that have not sent yet (2)'); assert.equal(total, false, 'no total row');
  assert.deepEqual(cols.map(c => c.key), ['name', 'role', 'zone', 'team', 'why']);
  assert.deepEqual(rows.map(r => [r.name, r.role, r.zone, r.team, r.why]), [
    ['DEMO NOT YET', '\u2014', '\u2014', '\u2014', 'Hajaruhusu auto updates bado / Auto updates not allowed yet'],
    ['DEMO OLD APP', 'FIELD OFFICER', DAR, 'KONGOWE', 'Programu ya zamani, asasishe / Old app, needs the update']]);
  assert.ok(h.win.S.tail.startsWith('<board brWaiting>'), 'under the list');
  h.win.brPart_('calls'); assert.equal(h.win.S.tail, ''); assert.equal(h.boards.length, 1);
});
