/* RECOMMENDATIONS -- the tab where a designated staff logs what is weak in a person, a team or a zone (handbook Part 265). The owner, 12 Dec 2026, the tasking, item 17:

     "new 'Recommendations' tab: a designated staff picks a person/zone/team, logs weaknesses by checkbox+comment, feeds points and training needs."

   Held here, through the real door (portalApi), with made-up people and made-up codes:
     - the pure rules (api/_lib/recommendations.js): the boxes (the twelve built in, or the owner's own Settings row), what was ticked against what was offered, the shape
       of an entry, the submission number, the training needs and the totals;
     - REACH: the advance desk's own zone rule, AT THE DATABASE: the admin and a code over every team reach every zone, any other code the zones of its teams, a viewer whose
       teams carry no zone reaches nothing and is told so; a subject with no zone is seen by those who reach every zone only;
     - LOG: one entry about one person (from HR's registry), team or zone; every refusal writes nothing; ONE PRESS OF SAVE IS ONE ENTRY (the page's `sid`); the box list is the
       one on offer NOW; nothing else in the book moves;
     - TAKE BACK: the person who logged it, or the admin; the row stays, marked withdrawn, and counts for nothing;
     - THE TRAINING NEEDS: counted over all of the window, a subject once for each weakness, withdrawn entries and old ones left out;
     - THE POINTS REPORT: shows the weaknesses logged against each person that week as information, and no person's points, level or bonus moves by it;
     - THE DOOR: the three functions, the tab gates, the view-only wall, the audit list, no access code or team code in any answer;
     - THE PAGE: the tab is wired everywhere a tab must be, and nothing staff may read says a word of the write-off.
   Every name below is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakeDb } from './fake-db.mjs';
import { findWords, STAFF_WORDS } from './staff-words.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const R = await import('../api/_lib/recommendations.js');
const { portalApi, PORTAL_FUNCTIONS } = await import('../api/_lib/portal-core.js');
const { AUDITED, subjectOf } = await import('../api/_lib/audit.js');
const { EXTRA_TABS } = await import('../api/_lib/auth.js');

const NOW = Date.parse('2026-12-21T09:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const iso = ms => new Date(ms).toISOString();
const W = R.RECOMM_DEFAULT_BOXES;
const THREE = ['recommMine', 'recommAdd', 'recommWithdraw'];

/* ---------------- the made-up book ---------------- */

const team = (name, zone, gmo, manager) => ({ team: name, zone, team_code: 'TC-' + name + '-77', gmo, manager, opm: null, recovery: null, credit: null, expected: null, bike: null });
const TEAMS = () => [
  team('KONGOWE', 'DAR EAST', 'GRACE GMO', 'MUSA MANAGER'),
  team('MBEZI', 'DAR EAST', 'GRACE GMO', 'MUSA MANAGER'),
  team('TEGETA', 'DAR WEST', 'WANDA GMO', 'PETRO MANAGER'),
  team('NOZONE', null, null, null),
];
const person = (id, name, role, zone, status = 'Active') => ({ id, name, role, zone, status });
const REGISTRY = () => [
  person('S1', 'ASHA ALI', 'Field Officer - KONGOWE', 'DAR EAST'),
  person('S2', 'BAKARI JUMA', 'Field Officer - MBEZI', 'DAR EAST'),
  person('S3', 'CHRISTINA MOSHI', 'Field Officer - TEGETA', 'DAR WEST'),
  person('S4', 'DAUDI KIMARO', 'Credit Analyst', 'DAR EAST'),
  person('S5', 'ELIZA NDOSI', 'Field Officer - KONGOWE', 'DAR EAST', 'Inactive'),
  person('S6', 'MUSA MANAGER', 'Manager - KONGOWE', 'DAR EAST'),
  person('S8', 'GRACE GMO', 'GMO', 'DAR EAST'),
  person('S9', 'HANNA NOZONE', 'Field Officer - NOZONE', null),
];
const CODES = () => [
  { code: 'ZQ-GMO-3310', name: 'GRACE GMO', role: 'GMO', teams: ['KONGOWE', 'MBEZI'], tabs: ['recomm'] },
  { code: 'ZQ-MGR-4471', name: 'MUSA MANAGER', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['recomm'] },
];
const SECRETS = ['ZQ-GMO-3310', 'ZQ-MGR-4471', 'ZQ-ADM-9001', 'ZQ-WD-0003', 'TC-KONGOWE-77', 'TC-MBEZI-77', 'TC-TEGETA-77', 'TC-NOZONE-77'];

const ADMIN = { code: 'ZQ-ADM-9001', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'recomm'], allTabs: true };
const GMO = { code: 'ZQ-GMO-3310', name: 'GRACE GMO', role: 'GMO', teams: ['KONGOWE', 'MBEZI'], tabs: ['recomm'] };           // reaches DAR EAST
const GMO_W = { code: 'ZQ-GMO-4420', name: 'WANDA GMO', role: 'GMO', teams: ['TEGETA'], tabs: ['recomm'] };                      // reaches DAR WEST
const MANAGER = { code: 'ZQ-MGR-4471', name: 'MUSA MANAGER', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['recomm'] };              // a team of DAR EAST: the zone is his reach
const WIDE = { code: 'ZQ-WD-0003', name: 'THE TRAINER', role: 'MANAGEMENT', teams: null, tabs: ['recomm'] };                         // a code over every team
const NOZONER = { code: 'ZQ-NZ-0004', name: 'NO ZONE LEADER', role: 'MANAGER', teams: ['NOZONE'], tabs: ['recomm'] };             // teams that carry no zone
const VIEW = { code: 'ZQ-VW-0002', name: 'THE VIEWER', role: 'MANAGEMENT', teams: null, tabs: ['recomm', 'settings'], readOnly: true };
const NOTAB = { code: 'ZQ-NT-0001', name: 'NO TAB', role: 'MANAGER', teams: ['KONGOWE'], tabs: [] };
const OTHERTAB = { code: 'ZQ-OT-0005', name: 'OTHER TAB', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['staffchg'] };

let seq = 0;
/** One entry as the table keeps it. */
const entry = (o = {}) => ({ id: 'E' + (++seq), created_at: iso(NOW - DAY), subject_kind: 'person', subject_id: 'S1', subject_name: 'ASHA ALI', subject_role: 'Field Officer - KONGOWE',
  zone: 'DAR EAST', team: 'KONGOWE', weaknesses: [W[0], W[3]], remarks: 'Late to the field', logged_by: 'GRACE GMO', logged_role: 'GMO', status: 'active', withdrawn_by: null, withdrawn_at: null, ...o });
/** The table's own `created_at default now()`, which the fake database does not keep: a row written through an upsert is stamped with the moment of the call. */
const withDefaults = db => {
  const from = db.from.bind(db);
  db.from = name => {
    const q = from(name);
    if (name === 'recommendations') { const up = q.upsert.bind(q); q.upsert = (rows, o) => up((Array.isArray(rows) ? rows : [rows]).map(r => ({ created_at: iso(NOW), ...r })), o); }
    return q;
  };
  return db;
};
const mk = (over = {}, opts = {}) => withDefaults(fakeDb({ settings: [], teams: TEAMS(), access_codes: CODES(), staff_registry: REGISTRY(), recommendations: [], audit_log: [], ...over }, opts));
const setting = (key, value) => ({ key, value });
const call = (db, user, fn, args = {}, at = NOW) => portalApi(db, user, fn, args, at);
const refused = (p, status, re) => assert.rejects(p, e => { assert.equal(e.status, status, String(e.message)); if (re) assert.match(e.message, re); return true; });
const snap = (db, names) => JSON.stringify(names.map(n => db._dump(n)));
const BEYOND = ['teams', 'access_codes', 'staff_registry'];     // what a recommendation may never reach
const rowOf = (db, id) => db._dump('recommendations').find(r => r.id === id);
const log = (db, user, o = {}) => call(db, user, 'recommAdd', { kind: 'person', key: 'S1', weaknesses: [W[0]], ...o });
/** The tables a call read or wrote, in order. */
function watch(db) {
  const names = [];
  const from = db.from.bind(db);
  db.from = n => { names.push(n); return from(n); };
  return names;
}
/** A table whose every read and write comes back as a database error with these words. */
function refusing(db, table, message) {
  const from = db.from.bind(db);
  db.from = name => {
    if (name !== table) return from(name);
    const q = new Proxy({}, { get: (_, p) => (p === 'then' ? ok => Promise.resolve({ data: null, error: { message } }).then(ok) : () => q) });
    return q;
  };
  return db;
}

/* ---------------- the pure rules ---------------- */

test('THE DEFAULT BOXES: twelve, each "Swahili / English", none repeated, none too long, the last one for a weakness no box names', () => {
  assert.equal(W.length, 12);
  assert.equal(new Set(W.map(x => x.toLowerCase())).size, 12, 'no box twice');
  for (const b of W) {
    assert.ok(b.includes(' / '), 'a box says both languages: ' + b);
    assert.ok(b.length <= R.RECOMM_LABEL_MAX, 'a box is a short phrase: ' + b);
    assert.ok(!/[;\n]/.test(b), 'a box holds neither the separator nor a line break: ' + b);
  }
  assert.match(W[W.length - 1], /Other, write it in the comment/);
  assert.equal(R.RECOMM_WINDOW_DAYS, 90);
  assert.deepEqual(R.RECOMM_KINDS, ['person', 'team', 'zone']);
  assert.equal(R.RECOMM_FILE, 'db/RUN-ME-128-recommendations.sql');
  assert.equal(R.RECOMM_WEAKNESSES_KEY, 'RECOMMENDATION_WEAKNESSES');
});

test('BOXESOF: a blank row is the twelve; the owner\'s own list is read whole, de-duplicated, cut and capped; nothing readable is the twelve again', () => {
  assert.deepEqual(R.boxesOf(''), { boxes: W, custom: false });
  assert.deepEqual(R.boxesOf(null), { boxes: W, custom: false });
  assert.deepEqual(R.boxesOf(undefined), { boxes: W, custom: false });
  assert.deepEqual(R.boxesOf(' ;; \n ; '), { boxes: W, custom: false }, 'only separators: the twelve, never an empty list');
  assert.deepEqual(R.boxesOf('Late reports; Rude to customers'), { boxes: ['Late reports', 'Rude to customers'], custom: true });
  assert.deepEqual(R.boxesOf('Late reports\nRude   to customers\r\n  Late REPORTS ;'), { boxes: ['Late reports', 'Rude to customers'], custom: true }, 'a line break parts a box too; a run of blanks is one blank; a box named twice (any case) is one');
  assert.equal(R.boxesOf('x'.repeat(200)).boxes[0].length, R.RECOMM_LABEL_MAX, 'a box is cut at its limit');
  const many = Array.from({ length: 45 }, (_, i) => 'Box number ' + i).join(';');
  assert.equal(R.boxesOf(many).boxes.length, R.RECOMM_BOXES_MAX, 'the list is capped');
  assert.equal(R.boxesOf(many).boxes[0], 'Box number 0', 'the first ones are the ones kept');
  assert.doesNotThrow(() => R.boxesOf({}));
  assert.doesNotThrow(() => R.boxesOf(12345));
});

test('CHECKTICKS: only a box that is on offer can be written; the offered spelling is kept; a box twice is one; at least one is needed', () => {
  const offered = ['Late reports', 'Rude to customers'];
  assert.deepEqual(R.checkTicks(offered, ['late REPORTS']), { labels: ['Late reports'] }, 'matched with case aside, kept as offered');
  assert.deepEqual(R.checkTicks(offered, ['  Rude   to customers ', 'rude to customers', 'Late reports']), { labels: ['Rude to customers', 'Late reports'] }, 'blanks aside; once; in the order ticked');
  assert.match(R.checkTicks(offered, ['A box nobody offered']).why, /hakipo tena kwenye orodha.*is no longer on the list/s, 'a request made by hand cannot invent a weakness');
  assert.match(R.checkTicks(offered, []).why, /angalau kisanduku kimoja.*Tick at least one/s);
  assert.match(R.checkTicks(offered, ['', '  ']).why, /Tick at least one/, 'blanks are nothing');
  assert.match(R.checkTicks(offered, 'Late reports').why, /Tick at least one/, 'a string where a list belongs is nothing');
  assert.match(R.checkTicks(offered, null).why, /Tick at least one/);
  assert.match(R.checkTicks(null, ['Late reports']).why, /no longer on the list/, 'nothing offered: nothing can be ticked');
  const longWhy = R.checkTicks(offered, ['y'.repeat(300)]).why;
  assert.ok(longWhy.length < 260, 'an absurd box is not echoed whole');
});

test('ADDPROBLEM, SIDOF, CLEANREMARKS: the shape is checked before the book is read; a submission number is plain; a comment is one line', () => {
  assert.match(R.addProblem({ kind: '', key: 'x' }), /Chagua unamhusu.*Choose who it is about/s);
  assert.match(R.addProblem({ kind: 'planet', key: 'x' }), /Choose who it is about/);
  assert.match(R.addProblem({ kind: 'person', key: '' }), /Chagua mtu.*Choose a person from HR/s);
  assert.match(R.addProblem({ kind: 'team', key: '  ' }), /Chagua timu.*Choose a team/s);
  assert.match(R.addProblem({ kind: 'zone', key: null }), /Chagua zone.*Choose a zone/s);
  for (const kind of R.RECOMM_KINDS) assert.equal(R.addProblem({ kind, key: 'S1' }), null);
  assert.equal(R.sidOf('abc-123'), 'abc-123');
  assert.equal(R.sidOf(' a b/c;d '), 'abcd', 'only letters, digits and hyphens survive');
  assert.equal(R.sidOf('z'.repeat(200)).length, 64);
  assert.equal(R.sidOf(null), '');
  assert.equal(R.sidOf(undefined), '');
  assert.equal(R.cleanRemarks('  a \n  few\twords  '), 'a few words');
  assert.equal(R.cleanRemarks('w'.repeat(500)).length, R.RECOMM_REMARK_MAX);
  assert.equal(R.cleanRemarks(null), '');
});

test('SUBJECTKEY, NEEDSOF, TOTALSOF: a person is one by registry id, a team or zone by name; a subject counts once for a weakness; the most subjects first', () => {
  const e = (o = {}) => ({ kind: 'person', subject_id: 'S1', name: 'ASHA ALI', weaknesses: [W[0]], created_at: '2026-12-10T08:00:00.000Z', ...o });
  assert.equal(R.subjectKey({ kind: 'person', subject_id: 'S1', name: 'asha  ali' }), 'person|S1');
  assert.equal(R.subjectKey({ kind: 'person', key: 'S1', name: 'ASHA ALI' }), 'person|S1', 'the answer\'s field name reads the same as the table\'s');
  assert.equal(R.subjectKey({ kind: 'person', name: ' asha   ali ' }), 'person|ASHA ALI', 'an entry that kept no id is told by the name');
  assert.equal(R.subjectKey({ kind: 'team', subject_name: 'kongowe' }), 'team|KONGOWE');
  assert.equal(R.subjectKey({ kind: 'zone', name: 'Dar  East' }), 'zone|DAR EAST');
  const entries = [
    e(), e({ weaknesses: [W[0], W[3]], created_at: '2026-12-12T08:00:00.000Z' }),                                   // the same person again: still one person for W0
    e({ subject_id: 'S2', name: 'BAKARI JUMA' }),
    e({ kind: 'team', subject_id: null, name: 'KONGOWE' }),
    e({ kind: 'zone', subject_id: null, name: 'DAR EAST', weaknesses: [W[3].toUpperCase()] }),                      // a box is one whatever its case
  ];
  const needs = R.needsOf(entries);
  assert.deepEqual(needs.map(n => [n.label, n.people, n.teams, n.zones, n.entries]), [[W[0], 2, 1, 0, 4], [W[3], 1, 0, 1, 2]], 'W0 names 3 different subjects, W3 names 2');
  assert.equal(needs[0].last, '2026-12-12T08:00:00.000Z', 'when it was last named');
  assert.equal(needs[1].label, W[3], 'the words first seen are kept');
  const tied = R.needsOf([e({ weaknesses: ['B box'] }), e({ subject_id: 'S2', weaknesses: ['A box'] })]);
  assert.deepEqual(tied.map(n => n.label), ['A box', 'B box'], 'a tie is told by the label');
  assert.deepEqual(R.totalsOf(entries), { entries: 5, people: 2, teams: 1, zones: 1, boxes: 6 });
  assert.deepEqual(R.totalsOf([]), { entries: 0, people: 0, teams: 0, zones: 0, boxes: 0 });
  for (const bad of [null, undefined, 'x', {}, [null, undefined, {}]]) { assert.doesNotThrow(() => R.needsOf(bad)); assert.doesNotThrow(() => R.totalsOf(bad)); }
});

/* ---------------- the screen: what is on it, and who sees what ---------------- */

test('RECOMMMINE: the admin reads every zone; the boxes, teams and zones to pick, the entries newest first, the needs and the totals', async () => {
  const db = mk({ recommendations: [
    entry({ id: 'A', created_at: iso(NOW - 3 * DAY) }),
    entry({ id: 'B', created_at: iso(NOW - 1 * DAY), subject_kind: 'team', subject_id: null, subject_name: 'KONGOWE', subject_role: null, weaknesses: [W[0]], logged_by: 'MUSA MANAGER', logged_role: 'MANAGER' }),
    entry({ id: 'C', created_at: iso(NOW - 2 * DAY), subject_id: 'S3', subject_name: 'CHRISTINA MOSHI', zone: 'DAR WEST', team: 'TEGETA', weaknesses: [W[5]] }),
    entry({ id: 'D', created_at: iso(NOW - 2 * DAY - 1000), subject_kind: 'zone', subject_id: null, subject_name: 'DAR EAST', subject_role: null, team: null, weaknesses: [W[3]] }),
    entry({ id: 'N', created_at: iso(NOW - 4 * DAY), subject_id: 'S9', subject_name: 'HANNA NOZONE', zone: null, team: 'NOZONE', weaknesses: [W[2]] }),
  ] });
  const a = await call(db, ADMIN, 'recommMine');
  assert.equal(a.ready, true); assert.equal(a.note, null); assert.equal(a.canLog, true); assert.equal(a.noZone, false);
  assert.deepEqual(a.boxes, W); assert.equal(a.customBoxes, false); assert.equal(a.windowDays, 90); assert.equal(a.shown, 100);
  assert.deepEqual(a.zones, ['DAR EAST', 'DAR WEST'], 'every zone Teams & Staff knows');
  assert.deepEqual(a.teams.map(t => t.team), ['KONGOWE', 'MBEZI', 'NOZONE', 'TEGETA'], 'every team, by name');
  assert.deepEqual(a.teams.find(t => t.team === 'NOZONE'), { team: 'NOZONE', zone: null });
  assert.deepEqual(a.entries.map(e => e.id), ['B', 'C', 'D', 'A', 'N'], 'newest first');
  assert.equal(a.entries.length, 5, 'the admin sees the one that has no zone too');
  const b = a.entries[0];
  assert.deepEqual(Object.keys(b).sort(), ['byRole', 'by', 'canTakeBack', 'created_at', 'id', 'key', 'kind', 'mine', 'name', 'remarks', 'role', 'team', 'weaknesses', 'zone'].sort());
  assert.deepEqual([b.kind, b.key, b.name, b.role, b.zone, b.team, b.by, b.byRole], ['team', null, 'KONGOWE', null, 'DAR EAST', 'KONGOWE', 'MUSA MANAGER', 'MANAGER']);
  assert.equal(a.totals.entries, 5);
  assert.deepEqual(a.needs.map(n => [n.label, n.people, n.teams, n.zones]), [[W[0], 1, 1, 0], [W[3], 1, 0, 1], [W[5], 1, 0, 0], [W[2], 1, 0, 0]],
    'the needs: one row for each weakness named, those named for the most subjects first, a tie told by the label');
});

test('RECOMMMINE: a GMO sees the entries of the zones of her teams and nothing of another zone or of a subject with no zone; the picks are her zones\'s', async () => {
  const db = mk({ recommendations: [
    entry({ id: 'E1' }),
    entry({ id: 'E2', subject_kind: 'team', subject_id: null, subject_name: 'MBEZI', zone: 'DAR EAST', team: 'MBEZI', weaknesses: [W[1]] }),
    entry({ id: 'W1', subject_id: 'S3', subject_name: 'CHRISTINA MOSHI', zone: 'DAR WEST', team: 'TEGETA' }),
    entry({ id: 'Z1', subject_id: 'S9', subject_name: 'HANNA NOZONE', zone: null, team: 'NOZONE' }),
  ] });
  const east = await call(db, GMO, 'recommMine');
  assert.deepEqual(east.entries.map(e => e.id).sort(), ['E1', 'E2']);
  assert.deepEqual(east.zones, ['DAR EAST']);
  assert.deepEqual(east.teams, [{ team: 'KONGOWE', zone: 'DAR EAST' }, { team: 'MBEZI', zone: 'DAR EAST' }]);
  assert.equal(east.totals.entries, 2, 'the totals count what she may see, not the company');
  assert.ok(!JSON.stringify(east).includes('CHRISTINA'), 'a person of another zone is not in the answer, not even in the needs');
  assert.ok(!JSON.stringify(east).includes('HANNA'), 'nor one that carries no zone');
  const west = await call(db, GMO_W, 'recommMine');
  assert.deepEqual(west.entries.map(e => e.id), ['W1']);
  assert.deepEqual(west.zones, ['DAR WEST']);
  const mgr = await call(db, MANAGER, 'recommMine');
  assert.deepEqual(mgr.entries.map(e => e.id).sort(), ['E1', 'E2'], 'a manager of one team reaches the zone of that team');
  const wide = await call(db, WIDE, 'recommMine');
  assert.equal(wide.entries.length, 4, 'a code over every team reaches every zone, a subject with no zone included');
  assert.deepEqual(wide.zones, ['DAR EAST', 'DAR WEST']);
});

test('RECOMMMINE: the zone is filtered AT THE DATABASE, never after the rows arrive', async () => {
  const core = fs.readFileSync(new URL('../api/_lib/portal-core.js', import.meta.url), 'utf8');
  const body = core.slice(core.indexOf('async function recommMine('), core.indexOf('/** LOG: one entry about one subject'));
  assert.match(body, /onZones_\(db\.from\('recommendations'\)/, 'the read is narrowed by the zone rule in the query');
  assert.ok(!/\.filter\(/.test(body.replace(/\.filter\(Boolean\)/g, '')), 'no filter after the rows arrive');
});

test('RECOMMMINE: a viewer whose teams carry no zone is told so, may not log, is handed nothing, and the table is not even read', async () => {
  const db = mk({ recommendations: [entry({ id: 'Z1', subject_id: 'S9', subject_name: 'HANNA NOZONE', zone: null, team: 'NOZONE' }), entry({ id: 'E1' })] });
  const names = watch(db);
  const r = await call(db, NOZONER, 'recommMine');
  assert.equal(r.noZone, true); assert.equal(r.canLog, false); assert.equal(r.ready, true);
  assert.match(r.note, /hazina zone.*carry no zone/s);
  assert.deepEqual(r.entries, []); assert.deepEqual(r.needs, []); assert.deepEqual(r.teams, []); assert.deepEqual(r.zones, []);
  assert.ok(!names.includes('recommendations'), 'no read of the table for somebody who may see nothing of it: ' + names.join(','));
});

test('RECOMMMINE: the window is ninety days; the list shows the newest hundred and the needs and totals count ALL of the window; a taken-back entry counts for nothing', async () => {
  const rows = [
    entry({ id: 'OLD', created_at: iso(NOW - 91 * DAY), weaknesses: [W[4]] }),                  // outside the window
    entry({ id: 'EDGE', created_at: iso(NOW - 89 * DAY), weaknesses: [W[5]] }),                 // inside
    entry({ id: 'GONE', created_at: iso(NOW - DAY), weaknesses: [W[6]], status: 'withdrawn', withdrawn_by: 'GRACE GMO', withdrawn_at: iso(NOW) }),
  ];
  for (let i = 0; i < 120; i++) rows.push(entry({ id: 'M' + String(i).padStart(3, '0'), created_at: iso(NOW - 60 * 1000 * (i + 1)), weaknesses: [W[0]] }));
  const r = await call(mk({ recommendations: rows }), ADMIN, 'recommMine');
  assert.equal(r.entries.length, 100, 'the newest hundred are listed');
  assert.equal(r.entries[0].id, 'M000'); assert.equal(r.entries[99].id, 'M099');
  assert.equal(r.totals.entries, 121, 'the totals count the whole window: 120 + the edge, not the old one, not the withdrawn one');
  assert.deepEqual(r.needs.map(n => [n.label, n.entries]), [[W[0], 120], [W[5], 1]], 'the needs too: neither the old nor the withdrawn weakness is in them');
  assert.ok(!r.entries.some(e => ['OLD', 'GONE'].includes(e.id)));
});

test('RECOMMMINE: the training needs count a subject ONCE for each weakness, however often and by whoever it was named, and every different subject once', async () => {
  const db = mk({ recommendations: [
    entry({ id: 'A1', subject_id: 'S1', subject_name: 'ASHA ALI', weaknesses: [W[0], W[3]], logged_by: 'GRACE GMO' }),
    entry({ id: 'A2', subject_id: 'S1', subject_name: 'ASHA ALI', weaknesses: [W[0]], logged_by: 'MUSA MANAGER' }),       // the same person again, by another leader
    entry({ id: 'A3', subject_id: 'S2', subject_name: 'BAKARI JUMA', weaknesses: [W[0]] }),
    entry({ id: 'A4', subject_kind: 'team', subject_id: null, subject_name: 'KONGOWE', subject_role: null, weaknesses: [W[0]] }),
    entry({ id: 'A5', subject_kind: 'zone', subject_id: null, subject_name: 'DAR EAST', subject_role: null, team: null, weaknesses: [W[3]] }),
    entry({ id: 'A6', subject_id: 'S4', subject_name: 'DAUDI KIMARO', weaknesses: [W[5]], status: 'withdrawn' }),
  ] });
  const r = await call(db, GMO, 'recommMine');
  assert.deepEqual(r.needs.map(n => [n.label, n.people, n.teams, n.zones, n.entries]), [[W[0], 2, 1, 0, 4], [W[3], 1, 0, 1, 2]]);
  assert.deepEqual(r.totals, { entries: 5, people: 2, teams: 1, zones: 1, boxes: 6 });
});

test('RECOMMMINE: whether an entry may be taken back is the server\'s word: its writer or the admin, never a view-only code', async () => {
  const rows = [entry({ id: 'MINE', logged_by: 'GRACE GMO' }), entry({ id: 'HERS', logged_by: 'MUSA MANAGER' })];
  const g = await call(mk({ recommendations: rows }), GMO, 'recommMine');
  assert.deepEqual(g.entries.map(e => [e.id, e.mine, e.canTakeBack]).sort(), [['HERS', false, false], ['MINE', true, true]]);
  const gs = await call(mk({ recommendations: rows }), { ...GMO, name: 'grace   gmo' }, 'recommMine');
  assert.deepEqual(gs.entries.find(e => e.id === 'MINE').mine, false, 'the name is compared whole: another spacing is another name');
  const a = await call(mk({ recommendations: rows }), ADMIN, 'recommMine');
  assert.deepEqual(a.entries.map(e => [e.id, e.mine, e.canTakeBack]).sort(), [['HERS', false, true], ['MINE', false, true]], 'the admin may take back any');
  const v = await call(mk({ recommendations: rows }), VIEW, 'recommMine');
  assert.equal(v.canLog, false);
  assert.ok(v.entries.length === 2 && v.entries.every(e => e.canTakeBack === false), 'a view-only code is handed no button, not even on its own name');
});

test('RECOMMMINE: the owner\'s own list of boxes in Settings replaces the twelve, and says so', async () => {
  const db = mk({ settings: [setting('RECOMMENDATION_WEAKNESSES', 'Late reports; Rude to customers;late reports')] });
  const r = await call(db, ADMIN, 'recommMine');
  assert.deepEqual(r.boxes, ['Late reports', 'Rude to customers']);
  assert.equal(r.customBoxes, true);
});

test('RECOMMMINE: before RUN-ME-128 the screen says so and names the file, offers no form, and still lists the teams; a refusal that only NAMES the table is not "missing"', async () => {
  const r = await call(mk({}, { missingTables: ['recommendations'] }), ADMIN, 'recommMine');
  assert.equal(r.ready, false); assert.equal(r.canLog, false);
  assert.match(r.note, /db\/RUN-ME-128-recommendations\.sql/);
  assert.match(r.note, /bado halipo.*not there yet/s);
  assert.deepEqual(r.entries, []);
  assert.ok(r.teams.length > 0 && r.boxes.length === 12, 'the rest of the screen still reads');
  // the lesson of test/staff-change.test.mjs: a refusal that names the table for another reason is a real failure, said as one
  await assert.rejects(call(refusing(mk(), 'recommendations', 'permission denied for table recommendations'), ADMIN, 'recommMine'),
    e => { assert.match(String((e && e.message) || e), /permission denied for table recommendations/); assert.ok(!/RUN-ME-128/.test(String((e && e.message) || e))); return true; });
});

/* ---------------- LOG ---------------- */

test('RECOMMADD, A PERSON: one row is written, as the card read now; nothing else in the book moves', async () => {
  const db = mk();
  const before = snap(db, BEYOND);
  const r = await call(db, GMO, 'recommAdd', { kind: 'person', key: 'S1', weaknesses: [W[0], W[3].toUpperCase(), W[0]], remarks: '  Late   to the\nfield  ', sid: 'press-1' });
  assert.deepEqual([r.kind, r.subject, r.boxes, r.again], ['person', 'ASHA ALI', 2, false]);
  assert.equal(db._dump('recommendations').length, 1);
  const row = rowOf(db, r.id);
  assert.deepEqual({ ...row, id: undefined, created_at: undefined }, {
    id: undefined, created_at: undefined, subject_kind: 'person', subject_id: 'S1', subject_name: 'ASHA ALI', subject_role: 'Field Officer - KONGOWE', zone: 'DAR EAST', team: 'KONGOWE',
    weaknesses: [W[0], W[3]], remarks: 'Late to the field', logged_by: 'GRACE GMO', logged_role: 'GMO', status: 'active' });
  assert.equal(snap(db, BEYOND), before, 'no team, no access code, no registry row was touched');
  assert.ok(!('logged_code' in row) && !JSON.stringify(row).includes('ZQ-GMO-3310'), 'the entry names who logged it, never their code');
  const again = await call(db, GMO, 'recommMine');
  assert.equal(again.entries.length, 1); assert.equal(again.entries[0].mine, true);
});

test('RECOMMADD, A PERSON: a card with no team in its role is logged with no team; a staff with no comment is logged with none', async () => {
  const db = mk();
  const r = await call(db, GMO, 'recommAdd', { kind: 'person', key: 'S4', weaknesses: [W[7]] });
  const row = rowOf(db, r.id);
  assert.equal(row.team, null, 'a role that names no team');
  assert.equal(row.remarks, null);
  assert.equal(row.zone, 'DAR EAST');
});

test('RECOMMADD, A TEAM AND A ZONE: found as Teams & Staff spells them, in any case; a team carries its zone, a zone carries no team', async () => {
  const db = mk();
  const t = await call(db, GMO, 'recommAdd', { kind: 'team', key: 'kongowe', weaknesses: [W[1]] });
  assert.deepEqual([t.kind, t.subject], ['team', 'KONGOWE']);
  assert.deepEqual({ ...rowOf(db, t.id), id: 0, created_at: 0 }, { id: 0, created_at: 0, subject_kind: 'team', subject_id: null, subject_name: 'KONGOWE', subject_role: null, zone: 'DAR EAST', team: 'KONGOWE',
    weaknesses: [W[1]], remarks: null, logged_by: 'GRACE GMO', logged_role: 'GMO', status: 'active' });
  const z = await call(db, GMO, 'recommAdd', { kind: 'zone', key: ' dar east ', weaknesses: [W[10]], remarks: 'The whole zone' });
  assert.deepEqual([z.kind, z.subject], ['zone', 'DAR EAST']);
  const zr = rowOf(db, z.id);
  assert.deepEqual([zr.subject_kind, zr.subject_id, zr.subject_name, zr.zone, zr.team], ['zone', null, 'DAR EAST', 'DAR EAST', null]);
  const seen = await call(db, GMO, 'recommMine');
  assert.equal(seen.entries.length, 2, 'both are seen by the zone they belong to');
});

test('RECOMMADD: the admin and a code over every team may log about any zone, and about a subject that carries no zone; a zone-limited code may not', async () => {
  for (const user of [ADMIN, WIDE]) {
    const db = mk();
    await call(db, user, 'recommAdd', { kind: 'person', key: 'S3', weaknesses: [W[0]] });
    await call(db, user, 'recommAdd', { kind: 'person', key: 'S9', weaknesses: [W[0]] });
    await call(db, user, 'recommAdd', { kind: 'team', key: 'NOZONE', weaknesses: [W[0]] });
    await call(db, user, 'recommAdd', { kind: 'team', key: 'TEGETA', weaknesses: [W[0]] });
    await call(db, user, 'recommAdd', { kind: 'zone', key: 'DAR WEST', weaknesses: [W[0]] });
    assert.equal(db._dump('recommendations').length, 5, user.name);
    assert.equal(db._dump('recommendations').find(r => r.subject_id === 'S9').zone, null);
  }
  const db = mk();
  await refused(call(db, GMO, 'recommAdd', { kind: 'person', key: 'S9', weaknesses: [W[0]] }), 403, /do not have access to zone —/);
  await refused(call(db, GMO, 'recommAdd', { kind: 'team', key: 'NOZONE', weaknesses: [W[0]] }), 403, /do not have access to team NOZONE/);
  assert.equal(db._dump('recommendations').length, 0);
});

test('RECOMMADD: every refusal says why in both languages and writes nothing', async () => {
  const cases = [
    ['no kind', GMO, { weaknesses: [W[0]] }, 400, /Chagua unamhusu.*Choose who it is about/s],
    ['an unknown kind', GMO, { kind: 'planet', key: 'S1', weaknesses: [W[0]] }, 400, /Choose who it is about/],
    ['a person with no pick', GMO, { kind: 'person', key: '', weaknesses: [W[0]] }, 400, /Chagua mtu.*Choose a person/s],
    ['a team with no pick', GMO, { kind: 'team', weaknesses: [W[0]] }, 400, /Chagua timu.*Choose a team/s],
    ['a zone with no pick', GMO, { kind: 'zone', key: ' ', weaknesses: [W[0]] }, 400, /Chagua zone.*Choose a zone/s],
    ['no box ticked', GMO, { kind: 'person', key: 'S1', weaknesses: [] }, 400, /angalau kisanduku kimoja.*Tick at least one/s],
    ['boxes sent as a string', GMO, { kind: 'person', key: 'S1', weaknesses: W[0] }, 400, /Tick at least one/],
    ['a box nobody offered', GMO, { kind: 'person', key: 'S1', weaknesses: ['Invented by hand'] }, 400, /hakipo tena kwenye orodha.*no longer on the list/s],
    ['a person not in the registry', GMO, { kind: 'person', key: 'S404', weaknesses: [W[0]] }, 400, /hayuko tena kwenye rejista.*no longer in the registry/s],
    ['an Inactive person', GMO, { kind: 'person', key: 'S5', weaknesses: [W[0]] }, 400, /yuko Inactive.*is Inactive/s],
    ['oneself', GMO, { kind: 'person', key: 'S8', weaknesses: [W[0]] }, 403, /Huwezi kujiandikia.*cannot log a recommendation about yourself/s],
    ['a person of another zone', GMO, { kind: 'person', key: 'S3', weaknesses: [W[0]] }, 403, /do not have access to zone DAR WEST/],
    ['a team that is not filed', GMO, { kind: 'team', key: 'MARS', weaknesses: [W[0]] }, 400, /haipo kwenye Teams & Staff.*not on Teams & Staff/s],
    ['a team of another zone', GMO, { kind: 'team', key: 'TEGETA', weaknesses: [W[0]] }, 403, /do not have access to team TEGETA/],
    ['a zone nobody files', GMO, { kind: 'zone', key: 'MARS', weaknesses: [W[0]] }, 400, /haipo kwenye Teams & Staff.*not on Teams & Staff/s],
    ['a zone of another reach', GMO, { kind: 'zone', key: 'DAR WEST', weaknesses: [W[0]] }, 403, /do not have access to zone DAR WEST/],
    ['a zone nobody files, asked by the admin', ADMIN, { kind: 'zone', key: 'MARS', weaknesses: [W[0]] }, 400, /not on Teams & Staff/],
    ['a viewer whose teams carry no zone', NOZONER, { kind: 'zone', key: 'DAR EAST', weaknesses: [W[0]] }, 403, /hazina zone.*carry no zone/s],
  ];
  for (const [label, user, args, status, re] of cases) {
    const db = mk();
    const before = snap(db, ['recommendations', ...BEYOND]);
    await refused(call(db, user, 'recommAdd', args), status, re);
    assert.equal(snap(db, ['recommendations', ...BEYOND]), before, label + ' wrote something');
  }
});

test('RECOMMADD: ONE PRESS OF SAVE IS ONE ENTRY: the same submission number is the same row however often it arrives; another number, another logger, or none, is another', async () => {
  const db = mk();
  const a = await log(db, GMO, { sid: 'press-1' });
  const b = await log(db, GMO, { sid: 'press-1' });
  assert.deepEqual([a.again, b.again], [false, true], 'the second press is told it was the same entry');
  assert.equal(a.id, b.id);
  assert.equal(db._dump('recommendations').length, 1);
  const cleaned = await log(db, GMO, { sid: ' press-1/ ' });
  assert.equal(cleaned.again, true, 'a submission number is read as plain letters and digits: the same one');
  const c = await log(db, GMO, { sid: 'press-2' });
  assert.equal(c.again, false); assert.notEqual(c.id, a.id);
  const other = await log(db, MANAGER, { sid: 'press-1' });
  assert.equal(other.again, false, 'the same number from another logger is another entry');
  assert.notEqual(other.id, a.id);
  const n1 = await log(db, GMO), n2 = await log(db, GMO);
  assert.notEqual(n1.id, n2.id, 'a page that sent no number gets a new entry each time');
  assert.equal(db._dump('recommendations').length, 5);
  assert.match(a.id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, 'the id is an ordinary uuid the table accepts');
  // a repeat changes nothing already written: the first press's words stay
  const first = await log(db, GMO, { sid: 'press-3', weaknesses: [W[0]], remarks: 'first words' });
  await log(db, GMO, { sid: 'press-3', weaknesses: [W[1], W[2]], remarks: 'other words' });
  assert.deepEqual([rowOf(db, first.id).weaknesses, rowOf(db, first.id).remarks], [[W[0]], 'first words']);
});

test('RECOMMADD: the boxes are checked against the list on offer NOW, the owner\'s own list included', async () => {
  const db = mk({ settings: [setting('RECOMMENDATION_WEAKNESSES', 'Late reports; Rude to customers')] });
  await refused(log(db, GMO, { weaknesses: [W[0]] }), 400, /hakipo tena kwenye orodha/);
  const ok = await log(db, GMO, { weaknesses: ['late reports', 'RUDE TO CUSTOMERS'] });
  assert.deepEqual(rowOf(db, ok.id).weaknesses, ['Late reports', 'Rude to customers'], 'kept as the owner spelt them');
  assert.equal(db._dump('recommendations').length, 1);
});

test('RECOMMADD: before RUN-ME-128 a save is refused by name of the file and writes nothing; a refusal that only names the table is not read as "missing"', async () => {
  const db = mk({}, { missingTables: ['recommendations'] });
  const before = snap(db, BEYOND);
  await refused(log(db, GMO), 400, /db\/RUN-ME-128-recommendations\.sql/);
  await refused(call(db, GMO, 'recommWithdraw', { key: 'E1' }), 400, /db\/RUN-ME-128-recommendations\.sql/);
  assert.equal(snap(db, BEYOND), before);
  await assert.rejects(log(refusing(mk(), 'recommendations', 'null value in column "subject_name" of relation "recommendations" violates not-null constraint'), GMO),
    e => { assert.match(e.message, /null value in column/); assert.ok(!/RUN-ME-128/.test(e.message), 'a value the table refused is not "run the file"'); return true; });
});

test('RECOMMADD: only the registry\'s answer matters: a registry that is not there is told by its own file, and nothing is written', async () => {
  const db = mk({}, { missingTables: ['staff_registry'] });
  await refused(log(db, GMO), 400, /RUN-ME-044/);
  assert.equal(db._dump('recommendations').length, 0);
});

/* ---------------- TAKE BACK ---------------- */

test('RECOMMWITHDRAW: the person who logged an entry takes it back; the row stays, marked taken back, and it counts for nothing from then on', async () => {
  const db = mk({ recommendations: [entry({ id: 'E1', logged_by: 'GRACE GMO' }), entry({ id: 'E2', logged_by: 'GRACE GMO', subject_id: 'S2', subject_name: 'BAKARI JUMA', weaknesses: [W[5]] })] });
  const r = await call(db, GMO, 'recommWithdraw', { key: 'E1' });
  assert.deepEqual(r, { id: 'E1', status: 'withdrawn' });
  const row = rowOf(db, 'E1');
  assert.deepEqual([row.status, row.withdrawn_by, row.withdrawn_at], ['withdrawn', 'GRACE GMO', iso(NOW)]);
  assert.equal(row.weaknesses.length, 2, 'what it said is kept');
  assert.equal(rowOf(db, 'E2').status, 'active', 'no other entry moved');
  const seen = await call(db, GMO, 'recommMine');
  assert.deepEqual(seen.entries.map(e => e.id), ['E2']);
  assert.deepEqual(seen.needs.map(n => n.label), [W[5]], 'its weaknesses are not counted any more');
  assert.equal(seen.totals.entries, 1);
});

test('RECOMMWITHDRAW: the admin takes back any entry; nobody else takes back another\'s, an answered one, one that is not there; and a refusal writes nothing', async () => {
  const rows = () => [entry({ id: 'E1', logged_by: 'GRACE GMO' }), entry({ id: 'E2', logged_by: 'MUSA MANAGER' }), entry({ id: 'E3', status: 'withdrawn', withdrawn_by: 'GRACE GMO' })];
  const a = mk({ recommendations: rows() });
  assert.equal((await call(a, ADMIN, 'recommWithdraw', { key: 'E2' })).status, 'withdrawn');
  assert.equal(rowOf(a, 'E2').withdrawn_by, 'THE ADMIN');
  const b = mk({ recommendations: rows() });
  const before = snap(b, ['recommendations', ...BEYOND]);
  await refused(call(b, GMO, 'recommWithdraw', { key: 'E2' }), 403, /Unaweza kurudisha mapendekezo yako mwenyewe tu.*only your own/s);
  await refused(call(b, GMO, 'recommWithdraw', { key: 'E3' }), 400, /limesharudishwa.*already taken back/s);
  await refused(call(b, ADMIN, 'recommWithdraw', { key: 'E3' }), 400, /already taken back/);
  await refused(call(b, GMO, 'recommWithdraw', { key: 'E404' }), 400, /halipo.*not there/s);
  await refused(call(b, GMO, 'recommWithdraw', { key: '' }), 400, /id is required/);
  await refused(call(b, GMO, 'recommWithdraw', {}), 400, /id is required/);
  assert.equal(snap(b, ['recommendations', ...BEYOND]), before);
  // an entry cannot be taken back twice
  const c = mk({ recommendations: rows() });
  await call(c, GMO, 'recommWithdraw', { key: 'E1' });
  await refused(call(c, GMO, 'recommWithdraw', { key: 'E1' }), 400, /already taken back/);
  assert.equal(rowOf(c, 'E1').withdrawn_at, iso(NOW), 'the first take-back is the one on record');
});

test('RECOMMWITHDRAW: two take-backs at the same moment: the one that claims the entry first wins, the other is told it is already taken back', async () => {
  const db = mk({ recommendations: [entry({ id: 'E1', logged_by: 'GRACE GMO' })] });
  // the second asker read the entry while it was still active, then the first one wrote: the claim (status must still be active) finds nothing
  const from = db.from.bind(db);
  db.from = name => {
    const q = from(name);
    if (name === 'recommendations') {
      const upd = q.update.bind(q);
      q.update = patch => { db._dump('recommendations').find(r => r.id === 'E1').status = 'withdrawn'; return upd(patch); };
    }
    return q;
  };
  await refused(call(db, GMO, 'recommWithdraw', { key: 'E1' }), 400, /already taken back/);
});

/* ---------------- THE POINTS REPORT ---------------- */

const PNOW = Date.parse('2026-12-16T09:00:00Z');       // a Wednesday: the LAST FULL week is 7-13 Dec
const PWEEK = '2026-12-07';
const pTeam = (name, o = {}) => ({ team: name, zone: 'DAR EAST', team_code: name.slice(0, 3) + ' 1', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, ...o });
const PM = (metric, name, value, basis, week = PWEEK) => ({ period: 'week', period_start: week, metric, scope: 'team', name, value, basis, pct: null });
const BR = (name, team, o = {}) => ({ name, team, dials: 10, calls: 5, duration: 600, otherDuration: 0, portfolio: 8, nonPortfolio: 2, connected: 5, customers: 5, pfDials: 9, pfCalls: 5, ...o });
const BOARD = [BR('GRACE GMO', 'KONGOWE', { pfCalls: 12 }), BR('ASHA OFFICER', 'KONGOWE', { pfCalls: 40, pfDials: 55, duration: 1200 })];
const pointsBook = (over = {}) => ({
  settings: [], points_payouts: [], points_call_weeks: [], access_codes: [], staff_registry: [], audit_log: [], recommendations: [],
  teams: [pTeam('KONGOWE', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' }), pTeam('MBEZI', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' })],
  performance_records: [PM('sales', 'KONGOWE', 80, 100), PM('sales', 'MBEZI', 100, 100), PM('collection', 'KONGOWE', 90, 100), PM('collection', 'MBEZI', 70, 100), PM('recovery', 'KONGOWE', 60, 100)],
  call_users: [{ name: 'ASHA OFFICER', role: 'FIELD OFFICER' }], checklist_entries: [], followup_photos: [], ...over,
});
const pdb = (over = {}, opts = {}) => fakeDb(pointsBook(over), { rpc: { call_board_rollup: () => ({ w: BOARD, t: [], min: 5, pf: true }) }, ...opts });
const PADMIN = { code: 'ZQ-ADM-9001', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'pointsrep'], allTabs: true };
const report = (db, args = {}) => portalApi(db, PADMIN, 'pointsReport', args, PNOW);
const prow = (r, name) => r.rows.find(x => x.name === name);
/** An entry about a person, at a time, for the points report's week. */
const pe = (name, at, boxes, o = {}) => entry({ subject_id: 'P-' + name, subject_name: name, created_at: at, weaknesses: boxes.map(i => W[i]), ...o });

test('THE POINTS REPORT shows the weaknesses logged against a person that week, as a figure beside them: the boxes ticked, by the name, and only in the week', async () => {
  const db = pdb({ recommendations: [
    pe('GRACE GMO', '2026-12-09T10:00:00.000Z', [0, 3, 5]),                                  // 3 boxes
    pe('grace   gmo', '2026-12-10T10:00:00.000Z', [1, 2]),                                    // the same person, spelt otherwise: 2 more
    pe('GRACE GMO', '2026-12-09T11:00:00.000Z', [6], { status: 'withdrawn' }),               // taken back: nothing
    pe('GRACE GMO', '2026-12-14T10:00:00.000Z', [7]),                                         // the next week
    pe('GRACE GMO', '2026-12-05T10:00:00.000Z', [8]),                                         // the week before
    pe('ASHA OFFICER', '2026-12-08T10:00:00.000Z', [0]),
    entry({ subject_kind: 'team', subject_id: null, subject_name: 'KONGOWE', created_at: '2026-12-09T10:00:00.000Z', weaknesses: [W[0], W[1]] }),   // a team is not a person
    pe('MUSA MANAGER', '2026-12-06T20:59:59.000Z', [0]),                                      // one second before Monday 00:00, East Africa time
    pe('MUSA MANAGER', '2026-12-13T20:59:59.000Z', [0, 1]),                                   // the last second of Sunday there
    pe('MBEZI TEAM LEADER', '2026-12-13T21:00:00.000Z', [0]),                                 // the first second of the next Monday
  ] });
  const r = await report(db);
  assert.equal(r.weekOf, PWEEK);
  assert.equal(prow(r, 'GRACE GMO').weak, 5, 'boxes, not entries: 3 + 2');
  assert.equal(prow(r, 'ASHA OFFICER').weak, 1);
  assert.equal(prow(r, 'MUSA MANAGER').weak, 2, 'the week runs Monday 00:00 to the next Monday 00:00 in East Africa time, as the points do');
  assert.deepEqual(r.sources.recommendations, { state: 'ok' });
  for (const row of r.rows) assert.ok(Number.isInteger(row.weak) && row.weak >= 0, row.name + ' has a count: nought where nothing was logged, never undefined');
});

test('THE POINTS REPORT: weaknesses move NOBODY\'S points, level, bonus or cost: with and without entries every figure is the same and only the weaknesses differ', async () => {
  const LADDER = [{ level: 'BRONZE', min: 50, bonus: 5000 }, { level: 'SILVER', min: 100, bonus: 9000 }, { level: 'GOLD', min: 150, bonus: 12000 }];
  const withLadder = async over => { const db = pdb(over); await portalApi(db, PADMIN, 'pointsConfigSave', { what: 'ladder', role: '*', levels: LADDER }, PNOW); return report(db); };
  const none = await withLadder({});
  const lots = await withLadder({ recommendations: [pe('GRACE GMO', '2026-12-09T10:00:00.000Z', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]), pe('ASHA OFFICER', '2026-12-09T10:00:00.000Z', [0, 1, 2]), pe('MUSA MANAGER', '2026-12-09T10:00:00.000Z', [4])] });
  const strip = r => JSON.parse(JSON.stringify({ ...r, sources: { ...r.sources, recommendations: null }, rows: r.rows.map(x => ({ ...x, weak: null })) }));
  assert.deepEqual(strip(lots), strip(none), 'the report is the same in every figure');
  assert.ok(none.rows.some(x => x.level), 'the ladder was in force, so a level could have moved');
  assert.ok(lots.rows.some(x => x.weak > 0) && none.rows.every(x => x.weak === 0));
  for (const x of lots.rows) { assert.ok(!('weak' in x.parts) && !('weak' in x.facts) && !('weak' in x.bySource), 'a weakness is in no source'); }
});

test('THE POINTS REPORT: before RUN-ME-128 it says the weaknesses cannot be read (never "none were logged"), and everything else is as it was; a failed read is told apart', async () => {
  const none = await report(pdb());
  const missing = await report(pdb({}, { missingTables: ['recommendations'] }));
  assert.deepEqual(missing.sources.recommendations, { state: 'missing' });
  assert.ok(missing.rows.length > 0 && missing.rows.every(x => x.weak === null), 'not readable is null, not a nought');
  assert.deepEqual(JSON.parse(JSON.stringify({ ...missing, sources: null, rows: missing.rows.map(x => ({ ...x, weak: 0 })) })), JSON.parse(JSON.stringify({ ...none, sources: null })), 'nothing else of the report moved');
  const failed = await report(refusing(pdb(), 'recommendations', 'permission denied for table recommendations'));
  assert.deepEqual(failed.sources.recommendations, { state: 'failed' });
  assert.ok(failed.rows.length > 0 && failed.rows.every(x => x.weak === null), 'a table that cannot be read is told, not read as nobody');
});

test('THE POINTS REPORT: the shared, kept facts are never written to by the weaknesses (a second report in the same minute reads the same facts)', async () => {
  const db = pdb({ recommendations: [pe('GRACE GMO', '2026-12-09T10:00:00.000Z', [0])] });
  const a = await report(db);
  db._dump('recommendations').push(pe('GRACE GMO', '2026-12-10T10:00:00.000Z', [1, 2]));
  const b = await report(db);
  assert.equal(prow(a, 'GRACE GMO').weak, 1);
  assert.equal(prow(b, 'GRACE GMO').weak, 3, 'the weaknesses are read fresh beside the kept facts: a new entry shows at once');
  assert.deepEqual(JSON.parse(JSON.stringify(prow(a, 'GRACE GMO').facts)), JSON.parse(JSON.stringify(prow(b, 'GRACE GMO').facts)));
});

/* ---------------- THE DOOR ---------------- */

test('THE DOOR: the three functions are registered; the two writes are on the audit list and the read is not; the audit record keeps the subject and never the boxes or the comment', () => {
  for (const fn of THREE) assert.ok(PORTAL_FUNCTIONS.includes(fn), fn + ' is not registered');
  for (const fn of ['recommAdd', 'recommWithdraw']) assert.ok(AUDITED.has(fn), fn + ' writes and must be on the wall');
  assert.ok(!AUDITED.has('recommMine'), 'recommMine only reads');
  const subject = String(subjectOf({ kind: 'person', key: 'S1', weaknesses: [W[0]], remarks: 'a private remark about her', sid: 'press-1' }));
  assert.match(subject, /S1/);
  assert.ok(!/private remark/.test(subject) && !subject.includes(W[0]) && !/press-1/.test(subject), 'free words and boxes are not kept in the record: ' + subject);
});

test('THE DOOR: the three functions need the recomm tab; a role with another tab, or none, is refused; the admin holds it without a tick', async () => {
  for (const user of [NOTAB, OTHERTAB]) {
    await refused(call(mk(), user, 'recommMine'), 403, /not open to your role/);
    await refused(call(mk(), user, 'recommAdd', { kind: 'zone', key: 'DAR EAST', weaknesses: [W[0]] }), 403, /not open to your role/);
    await refused(call(mk(), user, 'recommWithdraw', { key: 'E1' }), 403, /not open to your role/);
  }
  assert.ok(Array.isArray((await call(mk(), GMO, 'recommMine')).entries));
  assert.ok(Array.isArray((await call(mk(), { ...ADMIN, tabs: [] }, 'recommMine')).entries), 'admin: every tab, no list to type');
});

test('THE DOOR: the person search the form uses (HR\'s own, dedStaffFind) is open to a holder of this tab alone, scoped to their reach, and carries no code', async () => {
  const db = mk();
  const r = await call(db, GMO, 'dedStaffFind', { q: 'asha' });
  assert.deepEqual(r.rows.map(x => x.name), ['ASHA ALI']);
  assert.deepEqual(Object.keys(r.rows[0]).sort(), ['active', 'id', 'name', 'role', 'zone']);
  assert.equal((await call(db, GMO, 'dedStaffFind', { q: 'christina' })).rows.length, 0, 'a person of another zone is not offered');
  await refused(call(db, NOTAB, 'dedStaffFind', { q: 'asha' }), 403, /not open to your role/);
  await refused(call(db, OTHERTAB, 'dedStaffFind', { q: 'asha' }), 403, /not open to your role/);
});

test('THE VIEW-ONLY WALL: a view-only code reads the screen and is handed no form and no button; the two writes are refused and the book is byte for byte as it was', async () => {
  const db = mk({ recommendations: [entry({ id: 'E1' })] });
  const before = snap(db, ['recommendations', ...BEYOND, 'settings']);
  await refused(call(db, VIEW, 'recommAdd', { kind: 'zone', key: 'DAR EAST', weaknesses: [W[0]] }), 403, /view-only/);
  await refused(call(db, VIEW, 'recommWithdraw', { key: 'E1' }), 403, /view-only/);
  assert.equal(snap(db, ['recommendations', ...BEYOND, 'settings']), before);
  const r = await call(db, VIEW, 'recommMine');
  assert.equal(r.canLog, false);
  assert.equal(r.entries.length, 1, 'but it reads the list');
});

test('NO ACCESS CODE AND NO TEAM CODE IS EVER IN AN ANSWER OF THIS SCREEN, whoever asks', async () => {
  const db = mk({ recommendations: [entry({ id: 'E1' }), entry({ id: 'E2', subject_kind: 'team', subject_id: null, subject_name: 'KONGOWE', subject_role: null })] });
  const seen = [];
  for (const user of [ADMIN, GMO, MANAGER, WIDE, VIEW, NOZONER]) seen.push(JSON.stringify(await call(db, user, 'recommMine')));
  seen.push(JSON.stringify(await call(db, GMO, 'recommAdd', { kind: 'person', key: 'S2', weaknesses: [W[0]], sid: 'k1' })));
  seen.push(JSON.stringify(await call(db, GMO, 'recommWithdraw', { key: 'E1' })));
  seen.push(JSON.stringify(await call(db, GMO, 'dedStaffFind', { q: 'bakari' })));
  assert.ok(seen.length >= 9);
  for (const text of seen) for (const secret of SECRETS) assert.ok(!text.includes(secret), 'an answer carries ' + secret);
  const rows = JSON.stringify(db._dump('recommendations'));
  for (const secret of SECRETS) assert.ok(!rows.includes(secret), 'an entry kept ' + secret);
});

test('COST: the screen reads the teams (with the codes, as every screen does), one Settings row and the table, once, and nothing on /api/upload or /api/call knows of it', async () => {
  const db = mk({ recommendations: [entry({ id: 'E1' })] });
  const names = watch(db);
  await call(db, GMO, 'recommMine');
  assert.deepEqual([...new Set(names)].sort(), ['access_codes', 'recommendations', 'settings', 'teams'], 'the teams-and-codes read every screen makes (kept in memory), one Settings row and the table: ' + names.join(','));
  assert.equal(names.filter(n => n === 'recommendations').length, 1, 'the table is read once');
  const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  for (const f of ['api/upload.js', 'api/call.js', 'api/_lib/call-core.js']) assert.ok(!/recomm/i.test(read(f)), f + ' knows nothing of recommendations');
});

/* ---------------- the page, and the words staff may read ---------------- */

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('THE TAB IS WIRED EVERYWHERE A TAB MUST BE, and admin holds it from the start without a hand-typed list', () => {
  const app = read('public/app.html'), mod = read('public/mod/recomm.js'), adm = read('public/mod/admin.js'), kn = read('api/_lib/claudian-knowledge.js');
  assert.ok(EXTRA_TABS.includes('recomm'), 'EXTRA_TABS: the one list Roles & access offers a tick from (the admin needs no list)');
  assert.match(app, /\{ id:'recomm',\s+div:'mgmt', label:'Mapendekezo \/ Recommendations'/, 'NAV, under HOPE Management');
  assert.match(app, /var MGMT_ORDER = \['teams', 'advstaff', 'staffchg', 'recomm',/, 'drawn right after the Staff changes tab');
  assert.match(app, /\brecomm:'recomm'/, 'MOD_OF: loaded with its own module, not in the core page');
  assert.match(mod, /VIEWS\.recomm = function/);
  for (const fn of ['recommMine', 'recommAdd', 'recommWithdraw', 'dedStaffFind']) assert.ok(mod.includes("srv('" + fn + "'"), 'the module asks ' + fn);
  assert.match(mod, /d\.canLog/, 'the button and the form come from the server\'s own word, not from the page\'s guess');
  assert.match(mod, /r\.canTakeBack/);
  assert.match(mod, /onclick="return rcNew_\(\)"/, 'a head button is wired inline: it survives a repaint');
  assert.match(adm, /id:'recommendations', title:'Mapendekezo \/ Recommendations'/);
  assert.match(adm, /key:'RECOMMENDATION_WEAKNESSES'[^}]*?type:'text', dflt:''/, 'the box shows the default the server uses: blank, the twelve');
  assert.match(kn, /recomm: \['Mapendekezo \/ Recommendations', '/, 'the helper has a line for the screen');
  const notes = /recomm: \['[^']*', '([^']*)'\]/.exec(kn); assert.ok(notes && notes[1].length <= 260, 'a screen note is short');
});

test('A WRITE WIPES THE PAGE\'S KEPT ANSWERS AND A READ DOES NOT: the three functions are listed as the page lists a read or a write', () => {
  const app = read('public/app.html');
  const reads = /var READ_FNS = \{([^}]*)\}/.exec(app);
  assert.ok(reads, 'READ_FNS is found');
  const names = new Set(reads[1].split(',').map(s => s.split(':')[0].trim()).filter(Boolean));
  assert.ok(names.has('recommMine'), 'recommMine is a read: opening the tab must not wipe the kept answers of every other tab');
  for (const fn of ['recommAdd', 'recommWithdraw']) assert.ok(!names.has(fn), fn + ' is a write and wipes the kept answers');
  // found with this change: the two staff-change reads were missing from the list since they were built
  for (const fn of ['staffChangeMine', 'hopeAdminChanges']) assert.ok(names.has(fn), fn + ' is a read');
  for (const fn of ['staffChangeAsk', 'staffChangeWithdraw', 'hopeAdminChangeDecide']) assert.ok(!names.has(fn), fn + ' is a write');
});

test('THE POINTS PAGE shows the weaknesses column only when somebody has one, and says it changes no points', () => {
  const pts = read('public/mod/points.js');
  assert.match(pts, /if \(S\.rows\.some\(function\(r\)\{ return r\.weak > 0; \}\)\) S\.cols\.push\(col\('weak', t\('Weaknesses'\), 'num'\)\)/);
  assert.match(pts, /'Weaknesses': 'Udhaifu'/, 'the header in one language at a time (handbook Part 338): the English asked of t(), its Swahili in the screen\'s own table');
  assert.match(pts, /o\.weak = r\.weak > 0 \? r\.weak : null/);
  assert.match(pts, /haubadilishi pointi.*it changes no points/s);
  const server = read('api/_lib/portal-core.js');
  const pw = server.slice(server.indexOf('async function pointsReport('), server.indexOf('/** MARK (OR UNMARK) ONE PERSON'));
  assert.ok(!/weak/.test(server.slice(server.indexOf('function pointsAssemble_('), server.indexOf('/** THE POINTS REPORT, gated'))), 'the assembly of points, levels and bonus does not know of weaknesses');
  assert.match(pw, /for \(const r of a\.rows\) r\.weak =/, 'the figure is put on the rows after they are assembled');
});

test('THE MIGRATION: one table, the columns the code writes and reads, a check row, an undo line; nothing that could leak a code', () => {
  const sql = read(R.RECOMM_FILE);
  assert.match(sql, /create table if not exists public\.recommendations/i);
  for (const col of ['id uuid', 'created_at timestamptz', 'subject_kind text', 'subject_id text', 'subject_name text', 'subject_role text', 'zone text', 'team text', 'weaknesses text\\[\\]', 'remarks text', 'logged_by text', 'logged_role text', 'status text', 'withdrawn_by text', 'withdrawn_at timestamptz']) {
    assert.match(sql, new RegExp(col), 'the table has ' + col);
  }
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /grant select, insert, update on table public\.recommendations to service_role/i);
  assert.match(sql, /recommendations_table_exists/);
  assert.match(sql, /^-- END OF RUN-ME-128\s*$/m);
  assert.ok(sql.length < 10000, 'a block the owner pastes is under 10,000 characters');
  const core = read('api/_lib/portal-core.js');
  const cols = [...core.slice(core.indexOf('async function recommAdd('), core.indexOf('async function recommWithdraw(')).matchAll(/\b(subject_kind|subject_id|subject_name|subject_role|zone|team|weaknesses|remarks|logged_by|logged_role|status)\b/g)].map(m => m[1]);
  for (const c of new Set(cols)) assert.match(sql, new RegExp('\\b' + c + '\\b'), 'the code writes ' + c + ' and the table has it');
});

test('NOT A WORD OF THE WRITE-OFF is on this screen, in what it draws, in what it says, in the Settings box, in the migration, or in any answer or refusal', async () => {
  const core = read('api/_lib/portal-core.js');
  const coreStart = core.indexOf('RECOMMENDATIONS -- what a designated staff has seen'), coreEnd = core.indexOf('FINANCE -- one landing tab');
  assert.ok(coreStart > 0 && coreEnd > coreStart, 'the markers are found');
  const adm = read('public/mod/admin.js');
  const settingsGroup = adm.slice(adm.indexOf("id:'recommendations'"), adm.indexOf("id:'imprestRecord'"));
  const kn = read('api/_lib/claudian-knowledge.js');
  const texts = {
    'public/mod/recomm.js': read('public/mod/recomm.js'),
    'the Settings group': settingsGroup,
    'api/_lib/portal-core.js (the recommendations part)': core.slice(coreStart, coreEnd),
    'api/_lib/recommendations.js': read('api/_lib/recommendations.js'),
    'db/RUN-ME-128': read(R.RECOMM_FILE),
    'the screen note': kn.slice(kn.indexOf("recomm: ['Mapendekezo"), kn.indexOf("recomm: ['Mapendekezo") + 260),
  };
  for (const [where, text] of Object.entries(texts)) assert.deepEqual(findWords(text, STAFF_WORDS), [], where + ' says a word of the write-off');
  const db = mk({ recommendations: [entry({ id: 'E1' })] });
  const answers = [];
  for (const [user, fn, args] of [[GMO, 'recommMine', {}], [GMO, 'recommAdd', { kind: 'zone', key: 'DAR EAST', weaknesses: [W[0]], sid: 'w1' }], [GMO, 'recommWithdraw', { key: 'E1' }]]) answers.push(JSON.stringify(await call(db, user, fn, args)));
  for (const [user, fn, args] of [[GMO, 'recommAdd', { kind: 'person', key: 'S8', weaknesses: [W[0]] }], [GMO, 'recommAdd', { kind: 'person', key: 'S3', weaknesses: [W[0]] }], [NOZONER, 'recommAdd', { kind: 'zone', key: 'DAR EAST', weaknesses: [W[0]] }],
    [GMO, 'recommAdd', { kind: 'person', key: 'S1', weaknesses: ['x'] }], [GMO, 'recommWithdraw', { key: 'E404' }], [MANAGER, 'recommWithdraw', { key: 'E1' }]]) {
    try { await call(mk(), user, fn, args); } catch (e) { answers.push(String(e.message)); }
  }
  answers.push(R.RECOMM_NOZONE, ...W);
  for (const a of answers) assert.deepEqual(findWords(a, STAFF_WORDS), [], 'an answer or refusal says a word of the write-off: ' + a.slice(0, 120));
});

test('NOTHING THAT DECIDES OR PAYS READS A RECOMMENDATION: it is a record; the table is touched inside its own block only, and the Points report\'s information column is the one caller outside it', () => {
  const core = read('api/_lib/portal-core.js');
  const start = core.indexOf('RECOMMENDATIONS -- what a designated staff has seen'), end = core.indexOf('FINANCE -- one landing tab');
  assert.ok(start > 0 && end > start);
  const outside = core.slice(0, start) + core.slice(end);
  assert.ok(!/from\('recommendations'\)/.test(outside), 'the table is read and written inside the Recommendations block only');
  const callers = [...outside.matchAll(/\brecommWeekCounts_\(/g)];
  assert.equal(callers.length, 1, 'one caller outside the block');
  const pw = core.slice(core.indexOf('async function pointsReport('), core.indexOf('/** MARK (OR UNMARK) ONE PERSON'));
  assert.ok(pw.includes('recommWeekCounts_('), 'and it is the Points report');
  for (const f of ['api/_lib/points.js', 'api/_lib/imprest-record.js', 'api/_lib/staff-change.js', 'api/_lib/audit.js', 'api/_lib/auth.js']) {
    if (fs.existsSync(new URL('../' + f, import.meta.url))) assert.ok(!/from\('recommendations'\)|recommWeekCounts_/.test(read(f)), f + ' knows nothing of the table');
  }
});
