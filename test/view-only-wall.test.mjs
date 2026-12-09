/* THE VIEW-ONLY WALL HAS NO GAP (handbook Part 206, addendum 1; found 9 Dec 2026).

   A view-only code "can open every screen but never change anything": that is the promise, and it is kept in ONE place, at the portal's one door (portalApi): a
   view-only code is refused every function named on the list of writes (AUDITED in api/_lib/audit.js, plus two maintenance writes). The list is typed by hand, on
   purpose ("a rule like 'starts with save' quietly stops covering the next function somebody names differently"). And a view-only code passes every TAB gate, because
   it is meant to read every screen. So a function that writes and is NOT on the list is a function a view-only code can run.

   EIGHT WERE NOT ON IT, some of them for months: finalizing and reopening the advance month, recording, amending and deleting an Iliyonasia entry, filing and
   deciding a leave request, and resetting the roles' tabs. A view-only auditor's code could do every one of them (reproduced through the real door before the fix).
   They were found by accident, by a test of something else. This file is so that the next one is found by `npm test`:

     1. THE EIGHT, through the real door, as a view-only code with real arguments: refused in the wall's own words, and the book byte for byte as it was; and as a
        person who may write, each of them still does its work.
     2. THE SWEEP: every function the portal registers is followed through the server's code (api/_lib, comments taken out, a name looked up in its own file first)
        to every database write it can reach (`.from('table') ... .insert / .update / .upsert / .delete(`). A function that reaches one is either ON THE WALL, or is
        named below as a READER THAT KEEPS HOUSE, with the exact writes it is allowed and why. Anything else fails, both ways: a new write that is not on the wall,
        and a line below that no longer matches the code.

   WHAT THE SWEEP CANNOT SEE, said plainly: a write made through a database function (`db.rpc(...)`), a write built from a table name held in a variable, and a
   function reached only through a name it cannot follow (a method of an object). It reads names, not behaviour. The eight above would all have been caught. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi, PORTAL_FUNCTIONS } = await import('../api/_lib/portal-core.js');
const { AUDITED } = await import('../api/_lib/audit.js');

const LIB = fileURLToPath(new URL('../api/_lib/', import.meta.url));
const NOW = Date.parse('2026-12-09T09:00:00Z');            // a Wednesday in December
const WALL = new Set([...AUDITED, 'stampWeek', 'rebuildFollowup']);

/* ---------------------------------------------------------------- 1. the eight, through the real door ---------------------------------------------------------------- */
// A view-only code as the sign-in makes one: it is handed the tabs so that it can read every screen, and `readOnly` is what stops it writing.
const VIEWER = { code: 'AU', name: 'THE AUDITOR', role: 'AUDITOR', teams: null, readOnly: true,
  tabs: ['settings', 'audit', 'advrep', 'advfinal', 'adjust', 'leavereq', 'leaveappr', 'leaverep', 'dashboard'] };
const WRITER = { ...VIEWER, code: 'AD', name: 'THE ADMIN', role: 'ADMIN', readOnly: false };
const book = () => ({
  settings: [],
  teams: [{ team: 'KONGOWE', zone: 'DAR EAST', team_code: 'KON 123', gmo: 'G' }],
  roles: [{ role: 'FIELD OFFICER', tabs: ['advreq', 'leavereq', 'dashboard'], approver_role: 'GMO' }, { role: 'GMO', tabs: ['advappr', 'leaveappr'] }],
  access_codes: [{ code: 'G1', name: 'G', role: 'GMO', teams: ['KONGOWE'], tabs: [] }],
  staff_registry: [{ id: 'S1', name: 'ASHA ALI', role: 'Field Officer - KONGOWE', zone: 'DAR EAST', status: 'Active' }],
  pmo_adjustments: [{ id: 'a1', date: '2026-12-08', team: 'KONGOWE', target: 'expected-current', amount: 5000, note: 'x', created_by: 'SOMEBODY' }],
  leave_requests: [{ id: 'l1', staff_id: 'S1', staff_name: 'ASHA ALI', start_date: '2026-12-20', end_date: '2026-12-22', days: 3, approval: 'Pending', zone: 'DAR EAST',
    req_role: 'FIELD OFFICER', req_code: 'KON 123', submitted_at: '2026-12-08T08:00:00Z' }],
  advance_requests: [], audit_log: [], call_agents: [],
});
const TABLES = ['settings', 'pmo_adjustments', 'leave_requests', 'roles', 'advance_requests', 'teams', 'access_codes', 'staff_registry'];
const snap = db => JSON.stringify(TABLES.map(t => db._dump(t)));
const EIGHT = [
  ['advFinalize', {}],
  ['advReopen', {}],
  ['adjustmentRecord', { amount: 9000, target: 'expected-current', date: '2026-12-08', team: 'KONGOWE', note: 'a payment' }],
  ['adjustmentAmend', { id: 'a1', amount: 7000 }],
  ['adjustmentDelete', { id: 'a1' }],
  ['leaveRequest', { staffId: 'S1', startDate: '2026-12-14', endDate: '2026-12-15', reason: 'LIKIZO' }],
  ['leaveDecide', { updates: [{ id: 'l1', approval: 'Approved', comment: 'ok' }] }],
  ['resetRoleTabs', {}],
];

test('THE EIGHT WRITES THAT WERE NOT ON THE WALL: a view-only code is refused each of them in the wall\'s own words and the book is as it was; a person who may write still does them', async () => {
  for (const [fn, args] of EIGHT) {
    assert.ok(WALL.has(fn), fn + ' is on the wall');
    assert.ok(PORTAL_FUNCTIONS.includes(fn), fn + ' is a function the portal dispatches');
    // the month has to be finalized before it can be reopened: the writer does that, for both people
    const mk = async () => { const db = fakeDb(book()); if (fn === 'advReopen') await portalApi(db, WRITER, 'advFinalize', {}, NOW); return db; };
    const db = await mk();
    const before = snap(db);
    await assert.rejects(() => portalApi(db, VIEWER, fn, args, NOW),
      e => e.status === 403 && /view-only code: it can open every screen but never change anything/.test(e.message) && /hakuna kinachobadilishwa nao/.test(e.message) && e.message.includes('(' + fn + ' was refused.)'),
      fn + ' by a view-only code');
    assert.equal(snap(db), before, fn + ': the book is byte for byte as it was');
    // the control: the same call by a person who may write changes the book (so the refusal above is the wall, not a bad argument)
    const db2 = await mk();
    const before2 = snap(db2);
    await portalApi(db2, WRITER, fn, args, NOW);
    assert.notEqual(snap(db2), before2, fn + ' by a writer does its work');
  }
});

test('THE WALL IS ONE LINE AT THE ONE DOOR: a view-only code passes every tab gate, so the list of writes is the only thing between it and a write', () => {
  const core = fs.readFileSync(LIB + 'portal-core.js', 'utf8');
  assert.ok(/const WRITE_FNS = new Set\(\[\.\.\.AUDITED, 'stampWeek', 'rebuildFollowup'\]\);/.test(core), 'the wall is the audited list and the two maintenance writes');
  assert.ok(/if \(user && user\.readOnly && WRITE_FNS\.has\(fn\)\) \{\s*throw forbidden\('Msimbo huu ni wa kuangalia tu/.test(core), 'and it is asked at the door, for every function');
  assert.ok(/if \(K\(user\.role\) === 'ADMIN' \|\| user\.readOnly\) return;/.test(core), 'a view-only code passes the tab gate (it reads every screen): which is why the list has to be whole');
});

/* ---------------------------------------------------------------------------- 2. the sweep ---------------------------------------------------------------------------- */
// Comments out (a comment that names a function is not a call), then every top-level function and top-level arrow of every server file, with its body.
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[\s;{}(,])\/\/[^\n]*/g, '$1');
const braces = (src, i) => { let j = i, d = 0; for (; j < src.length; j++) { const c = src[j]; if (c === '{') d++; else if (c === '}') { d--; if (!d) break; } } return src.slice(i, j + 1); };
const defs = new Map();                                            // name -> Map(file -> body)
const put = (name, f, b) => { if (!defs.has(name)) defs.set(name, new Map()); defs.get(name).set(f, b); };
const SRC = {};
for (const f of fs.readdirSync(LIB).filter(x => x.endsWith('.js'))) {
  const src = SRC[f] = strip(fs.readFileSync(LIB + f, 'utf8'));
  let m;
  const fnRe = /^(?:export )?(?:async )?function ([A-Za-z0-9_$]+)\s*\(/gm;
  while ((m = fnRe.exec(src))) {
    let i = src.indexOf('(', m.index), d = 0;
    for (; i < src.length; i++) { const c = src[i]; if (c === '(') d++; else if (c === ')') { d--; if (!d) break; } }
    put(m[1], f, braces(src, src.indexOf('{', i)));
  }
  const arrowRe = /^(?:export )?const ([A-Za-z0-9_$]+) = (?:async )?\(?[^=\n]*\)? => \{/gm;
  while ((m = arrowRe.exec(src))) put(m[1], f, braces(src, src.indexOf('=> {', m.index) + 3));
}
const WRITE_RE = /\.from\('([a-z_]+)'\)[^;]{0,400}?\.(insert|update|upsert|delete)\(/g;
const callsOf = body => new Set([...body.matchAll(/\b([A-Za-z0-9_$]+)\(/g)].map(x => x[1]));
const memo = new Map();
/** Every write a function can reach: "function -> table.operation", through the functions it calls (a name is looked up in its own file first, else wherever it is defined). */
function leavesOf(name, file, busy = new Set()) {
  const key = name + '@' + file;
  if (memo.has(key)) return memo.get(key);
  if (busy.has(key)) return new Set();
  busy.add(key);
  const out = new Set();
  const body = defs.get(name).get(file);
  for (const w of body.matchAll(WRITE_RE)) out.add(name + ' -> ' + w[1] + '.' + w[2]);
  for (const c of callsOf(body)) {
    if (c === name || !defs.has(c)) continue;
    const where = defs.get(c);
    for (const t of (where.has(file) ? [file] : [...where.keys()])) for (const l of leavesOf(c, t, busy)) out.add(l);
  }
  busy.delete(key);
  memo.set(key, out);
  return out;
}
/* THE REGISTRY (const FN = { ... } in portal-core.js): a name is a function of the core, a function imported from another file, or a one-line arrow that calls one. */
const CORE = SRC['portal-core.js'];
const REG = braces(CORE, CORE.indexOf('{', CORE.indexOf('\nconst FN = {')));
function reach(fn) {
  const own = REG.match(new RegExp('(?:^|[\\s,{])' + fn + ':\\s*([^\\n]+)'));
  const from = id => { const where = defs.get(id), out = new Set(); for (const t of (where.has('portal-core.js') ? ['portal-core.js'] : [...where.keys()])) for (const l of leavesOf(id, t)) out.add(l); return out; };
  if (own && /^(?:async\s*)?\(/.test(own[1])) {                    // an arrow written in the registry: the functions it calls
    const out = new Set(); let found = false;
    for (const c of callsOf(own[1])) if (defs.has(c)) { found = true; for (const l of from(c)) out.add(l); }
    return found ? out : null;
  }
  const id = own ? (own[1].match(/^[A-Za-z0-9_$]+/) || [''])[0] : fn;   // name: ident (other entries may follow on the line), or the shorthand
  return defs.has(id) ? from(id) : null;
}

/* THE READERS THAT KEEP HOUSE: a function that is not a person's write, and reaches a write all the same. Each line is the exact set of writes it may reach and why
   a view-only code running it changes nothing a person would call a change. A new line here is a decision; it is never the way to make this test pass. */
const HOUSEKEEPING = {
  // an undecided advance request of a month that is over reads Expired, and the first reader to meet one writes that state (the same answer for everybody)
  advQueue: ['advExpireOld_ -> advance_requests.update'],
  advReport: ['advExpireOld_ -> advance_requests.update'],
  advRequestPage: ['advExpireOld_ -> advance_requests.update'],
  // the same for a leave request whose start date has passed
  leaveQueue: ['leaveExpireOld_ -> leave_requests.update'],
  leaveReport: ['leaveExpireOld_ -> leave_requests.update'],
  leaveRequestPage: ['leaveExpireOld_ -> leave_requests.update'],
  // the month ledger notes which days it has built (a settings row the reports read; nobody's decision)
  auditReport: ['monthLedgerDays_ -> settings.upsert'],
  dashboardFull: ['monthLedgerDays_ -> settings.upsert'],
  monthReport: ['monthLedgerDays_ -> settings.upsert'],
  monthStrip: ['monthLedgerDays_ -> settings.upsert'],
  orodhaJudge: ['monthLedgerDays_ -> settings.upsert'],
  // the weekly report keeps the week's results as it works them out (performance_records: what "last week" is later read from)
  weekly: ['recordPerformance -> performance_records.upsert'],
  // the leaders sync asked as a PREVIEW: it plans and writes nothing (pinned in the test below); the writing form, leadersSync, is on the wall
  leadersCheck: ['putSettings_ -> settings.upsert', 'syncLeadersFromCodes_ -> teams.upsert'],
  // the annual deck loads the list of who held each team in which month ONCE, from the file the repository carries, and stamps that it did (and reads the month ledger)
  annual: ['annualCompute_ -> settings.upsert', 'loadWorkbookHolders -> team_holders.upsert', 'monthLedgerDays_ -> settings.upsert'],
  // the reader's own bell: when they last looked at it
  notifSeen: ['notifSeenCore -> settings.upsert'],
  // a test alert to the asker's OWN phone: it is queued for that code's own handsets, and a dead subscription of theirs is tidied away
  pushTest: ['enqueue_ -> settings.upsert', 'writeSubs_ -> settings.delete', 'writeSubs_ -> settings.upsert'],
  // the signed-in code reports where its own phone is (the installed app's background request)
  officerBeat: ['officerBeat -> access_codes.update'],
};
/* Registered names the sweep cannot follow (a method of an object, a file it does not parse): each is named, with what it is. A name that is on the wall needs no line. */
const NOT_FOLLOWED = {};

test('THE SWEEP: every function the portal registers that can reach a database write is on the view-only wall, or is a named reader that keeps house', () => {
  assert.ok(PORTAL_FUNCTIONS.length >= 200 && defs.size >= 900, 'the registry and the server\'s functions were read: ' + PORTAL_FUNCTIONS.length + ' names, ' + defs.size + ' functions');
  // the sweep is not blind: it finds the writes of functions that are known to write
  assert.deepEqual([...reach('adjustmentDelete')], ['adjustmentDelete -> pmo_adjustments.delete']);
  assert.ok([...reach('advFinalize')].includes('advWriteMonths_ -> settings.upsert'));
  assert.ok([...reach('leaveRequest')].includes('leaveRequest -> leave_requests.insert'));
  assert.ok([...reach('settingSet')].some(l => /-> settings\.upsert$/.test(l)));
  assert.ok([...reach('imprestDecide')].some(l => /-> imprest_requests\.update$/.test(l)), 'a function that lives in another file is followed too');
  assert.equal(reach('advStaff').size, 0, 'and a plain reader reaches none');
  const offWall = {}, unfollowed = [];
  for (const fn of PORTAL_FUNCTIONS) {
    const got = reach(fn);
    if (got === null) { if (!WALL.has(fn)) unfollowed.push(fn); continue; }
    if (!WALL.has(fn) && got.size) offWall[fn] = [...got].sort();
  }
  const sorted = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, [...o[k]].sort()]));
  assert.deepEqual(sorted(offWall), sorted(HOUSEKEEPING),
    'a function that reaches a database write and is NOT on the view-only wall (api/_lib/audit.js, AUDITED): put it on the wall. Only a reader that keeps house is named in HOUSEKEEPING, with its reason');
  assert.deepEqual(unfollowed.sort(), Object.keys(NOT_FOLLOWED).sort(), 'a registered function the sweep could not follow, and that is not on the wall: name it in NOT_FOLLOWED with what it is');
});

test('THE LEADERS\' PREVIEW WRITES NOTHING: leadersCheck is on the list of readers because it asks the sync for a plan only', async () => {
  const core = fs.readFileSync(LIB + 'portal-core.js', 'utf8');
  assert.ok(/async function leadersCheck\(db, user, _?p?,? ?nowMs = Date\.now\(\)\) \{\s*requireAdmin\(user\);\s*return syncLeadersFromCodes_\(db, user, nowMs, \{ preview: true \}\);/.test(core)
    || /async function leadersCheck\([^)]*\) \{\s*requireAdmin\(user\);\s*return syncLeadersFromCodes_\(db, user, nowMs, \{ preview: true \}\);/.test(core), 'leadersCheck asks for a preview');
  // run: a code names a leader the sheet does not; the preview reports the difference and the sheet is as it was
  const db = fakeDb({ settings: [], roles: [{ role: 'GMO', tabs: [] }], teams: [{ team: 'KONGOWE', zone: 'DAR EAST', gmo: 'OLD NAME' }],
    access_codes: [{ code: 'G1', name: 'NEW NAME', role: 'GMO', teams: ['KONGOWE'], tabs: [] }], audit_log: [] });
  const before = JSON.stringify([db._dump('teams'), db._dump('settings')]);
  const out = await portalApi(db, { ...VIEWER, tabs: VIEWER.tabs.concat('teams') }, 'leadersCheck', {}, NOW);
  assert.ok(out && typeof out === 'object');
  assert.equal(JSON.stringify([db._dump('teams'), db._dump('settings')]), before, 'the preview changed nothing, for a view-only code too');
});
