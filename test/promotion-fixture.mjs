/* THE MADE-UP BOOK of the promotion recommendations' tests (handbook Part 267): test/promotion.test.mjs, test/promotion-page.test.mjs and the speed test read the same one.
   Every name, role and code below is made up; none is a real person's. Not a test file (no `.test.mjs`): it only builds the book. */
import { fakeDb } from './fake-db.mjs';

export const NOW = Date.parse('2026-12-21T09:00:00Z');
export const DAY = 24 * 60 * 60 * 1000;
export const iso = ms => new Date(ms).toISOString();

const team = (name, zone, gmo, manager) => ({ team: name, zone, team_code: 'TC-' + name + '-77', gmo, manager, opm: null, recovery: null, credit: null, expected: null, bike: null });
export const TEAMS = () => [
  team('KONGOWE', 'DAR EAST', 'GRACE GMO', 'MUSA MANAGER'),
  team('MBEZI', 'DAR EAST', 'GRACE GMO', 'MUSA MANAGER'),
  team('TEGETA', 'DAR WEST', 'WANDA GMO', 'PETRO MANAGER'),
  team('NOZONE', null, null, null),
];
const person = (id, name, role, zone, status = 'Active') => ({ id, name, role, zone, status });
export const REGISTRY = () => [
  person('S1', 'ASHA ALI', 'Field Officer - KONGOWE', 'DAR EAST'),
  person('S2', 'BAKARI JUMA', 'Field Officer - MBEZI', 'DAR EAST'),
  person('S3', 'CHRISTINA MOSHI', 'Field Officer - TEGETA', 'DAR WEST'),
  person('S4', 'DAUDI KIMARO', 'Credit Analyst', 'DAR EAST'),
  person('S5', 'ELIZA NDOSI', 'Field Officer - KONGOWE', 'DAR EAST', 'Inactive'),
  person('S6', 'MUSA MANAGER', 'Manager - KONGOWE', 'DAR EAST'),
  person('S8', 'GRACE GMO', 'GMO', 'DAR EAST'),
  person('S9', 'HANNA NOZONE', 'Field Officer - NOZONE', null),
];
/** The roles table: what Roles & access lists (the roles carried only on a code are listed too). */
export const ROLES = () => ['GMO', 'MANAGER', 'CREDIT ANALYST', 'HR', 'PMO'].map(role => ({ role, tabs: [] }));

/* People who hold the Hope Admin tab (the admin's side of the card) */
export const ADMIN = { code: 'ZQ-ADM-9001', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'hopeadmin'], allTabs: true };
export const GMO = { code: 'ZQ-GMO-3310', name: 'GRACE GMO', role: 'GMO', teams: ['KONGOWE', 'MBEZI'], tabs: ['hopeadmin'] };           // reaches DAR EAST
export const GMO_W = { code: 'ZQ-GMO-4420', name: 'WANDA GMO', role: 'GMO', teams: ['TEGETA'], tabs: ['hopeadmin'] };                      // reaches DAR WEST
export const WIDE = { code: 'ZQ-WD-0003', name: 'THE TRAINER', role: 'MANAGEMENT', teams: null, tabs: ['hopeadmin'] };                     // a code over every team
export const NOZONER = { code: 'ZQ-NZ-0004', name: 'NO ZONE LEADER', role: 'MANAGER', teams: ['NOZONE'], tabs: ['hopeadmin'] };         // teams that carry no zone
export const VIEW = { code: 'ZQ-VW-0002', name: 'THE VIEWER', role: 'MANAGEMENT', teams: null, tabs: ['hopeadmin', 'settings'], readOnly: true };
/* People who hold no tab at all: asked people (the asked side of the workflow needs none) */
export const CREDIT = { code: 'ZQ-CR-5001', name: 'CARA CREDIT', role: 'CREDIT ANALYST', teams: null, tabs: [] };
export const CREDIT2 = { code: 'ZQ-CR-5002', name: 'CHARLES CREDIT', role: 'CREDIT ANALYST', teams: null, tabs: [] };
export const DAUDI = { code: 'ZQ-CR-5003', name: 'DAUDI KIMARO', role: 'CREDIT ANALYST', teams: null, tabs: [] };                          // the candidate S4's own code, by name
export const MANAGER = { code: 'ZQ-MGR-4471', name: 'MUSA MANAGER', role: 'MANAGER', teams: ['KONGOWE'], tabs: [] };
export const LINKED = { code: 'ZQ-LK-7001', name: 'ASHA A.', role: 'MANAGER', teams: ['KONGOWE'], tabs: [] };                              // linked to the registry's S1 on its code, spelt otherwise
export const HR = { code: 'ZQ-HR-6001', name: 'HANNAH HR', role: 'HR', teams: null, tabs: [] };
export const NOTAB = { code: 'ZQ-NT-0001', name: 'NO TAB', role: 'MANAGER', teams: ['KONGOWE'], tabs: [] };
export const OTHERTAB = { code: 'ZQ-OT-0005', name: 'OTHER TAB', role: 'PMO', teams: null, tabs: ['staffchg'] };
export const VIEW_ASKED = { code: 'ZQ-VW-0009', name: 'VIEW ONLY CREDIT', role: 'CREDIT ANALYST', teams: null, tabs: [], readOnly: true };

export const ALL_USERS = [ADMIN, GMO, GMO_W, WIDE, NOZONER, VIEW, CREDIT, CREDIT2, DAUDI, MANAGER, LINKED, HR, NOTAB, OTHERTAB, VIEW_ASKED];
export const CODES = () => ALL_USERS.filter(u => u !== ADMIN).map(u => ({ code: u.code, name: u.name, role: u.role, teams: u.teams, tabs: u.tabs, staff_id: u === LINKED ? 'S1' : u === DAUDI ? 'S4' : null }));
export const SECRETS = [...ALL_USERS.map(u => u.code), 'TC-KONGOWE-77', 'TC-MBEZI-77', 'TC-TEGETA-77', 'TC-NOZONE-77'];

let seq = 0;
/** A case id as the database makes one (a uuid). */
export const caseId = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
/** One case as the table keeps it. */
export const kase = (o = {}) => { const n = ++seq; return { id: caseId(n), created_at: iso(NOW - DAY), staff_id: 'S1', staff_name: 'ASHA ALI', staff_role: 'Field Officer - KONGOWE', zone: 'DAR EAST',
  proposed_role: 'MANAGER', roles: ['CREDIT ANALYST', 'MANAGER'], scale_max: 5, note: 'Strong on recovery', opened_by: 'THE ADMIN', opened_role: 'ADMIN', status: 'open', outcome: null, outcome_note: null,
  closed_by: null, closed_at: null, ...o }; };
/** One rating as the table keeps it. */
export const rated = (c, user, n, comment = '', at = iso(NOW - 3600000)) => ({ case_id: c.id, rater_key: String(user.role).toUpperCase() + '|' + String(user.name).toUpperCase(), rater_name: user.name, rater_role: String(user.role).toUpperCase(), rating: n, comment: comment || null, rated_at: at });

/** The table's own `created_at default now()`, which the fake database does not keep: a case written through an upsert is stamped with the moment of the call. */
const withDefaults = (db, nowMs) => {
  const from = db.from.bind(db);
  db.from = name => {
    const q = from(name);
    if (name === 'promotion_cases') { const up = q.upsert.bind(q); q.upsert = (rows, o) => up((Array.isArray(rows) ? rows : [rows]).map(r => ({ created_at: iso(nowMs), status: 'open', ...r })), o); }
    return q;
  };
  return db;
};
export const mk = (over = {}, opts = {}, nowMs = NOW) => withDefaults(fakeDb({ settings: [], teams: TEAMS(), access_codes: CODES(), roles: ROLES(), staff_registry: REGISTRY(),
  promotion_cases: [], promotion_ratings: [], complaints: [], followup_comments: [], followup_status: [], audit_log: [], ...over }, opts), nowMs);
export const setting = (key, value) => ({ key, value });

/** The tables a call read or wrote, in order. */
export function watch(db) {
  const names = [];
  const from = db.from.bind(db);
  db.from = n => { names.push(n); return from(n); };
  return names;
}
/** A table whose every read and write comes back as a database error with these words. */
export function refusing(db, table, message) {
  const from = db.from.bind(db);
  db.from = name => {
    if (name !== table) return from(name);
    const q = new Proxy({}, { get: (_, p) => (p === 'then' ? ok => Promise.resolve({ data: null, error: { message } }).then(ok) : () => q) });
    return q;
  };
  return db;
}
