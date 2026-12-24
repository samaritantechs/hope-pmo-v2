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
// (resolveTabs in api/_lib/auth.js: every screen an ordinary user can hold, plus Settings and the Audit log. It does NOT hold the Finance tab, the Iliyonasia tab or
// the leave desk: it did not need to, because the tab gate lets a view-only code through and each of the eight asks only "is this an admin", which Settings answers.)
const { resolveTabs, isReadOnly } = await import('../api/_lib/auth.js');
const VIEWER = { code: 'AU', name: 'THE AUDITOR', role: 'AUDITOR', teams: null, readOnly: true, tabs: resolveTabs({ role: 'AUDITOR' }, []) };
const WRITER = { code: 'AD', name: 'THE ADMIN', role: 'ADMIN', teams: null, readOnly: false, tabs: resolveTabs({ role: 'ADMIN' }, []) };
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
const EIGHT = [       // (seven since 23 Dec 2026: emptying every role's tabs is no longer a function at all, handbook Part 307)
  ['advFinalize', {}],
  ['advReopen', {}],
  ['adjustmentRecord', { amount: 9000, target: 'expected-current', date: '2026-12-08', team: 'KONGOWE', note: 'a payment' }],
  ['adjustmentAmend', { id: 'a1', amount: 7000 }],
  ['adjustmentDelete', { id: 'a1' }],
  ['leaveRequest', { staffId: 'S1', startDate: '2026-12-14', endDate: '2026-12-15', reason: 'LIKIZO' }],
  ['leaveDecide', { updates: [{ id: 'l1', approval: 'Approved', comment: 'ok' }] }],
];

test('THE EIGHT WRITES THAT WERE NOT ON THE WALL: a view-only code is refused each of them in the wall\'s own words and the book is as it was; a person who may write still does them', async () => {
  assert.ok(isReadOnly(VIEWER) && VIEWER.tabs.includes('settings') && VIEWER.tabs.includes('audit') && !VIEWER.tabs.includes('advfinal') && !VIEWER.tabs.includes('adjust'),
    'the viewer of this test is a view-only code exactly as the sign-in makes one');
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
  // Finance (handbook Part 220) calls advReport with lean:true, which never actually takes the branch that calls advExpireOld_
  // (advReport's own `if (view.stale && !lean)` guard) -- but the sweep is static and cannot see that, so this is the identical,
  // already-accepted exception as advReport's own line, one caller further out.
  financeSummary: ['advExpireOld_ -> advance_requests.update'],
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
  // the Points report on the running week writes down that week's results as the Weekly report does when it is opened (handbook Part 321), so "this week to date" does not wait for the other screen
  pointsReport: ['recordPerformance -> performance_records.upsert'],
  // the earners' list asks the Points report for its rows (handbook Part 322), so on the running week it keeps that week's results exactly as that report does; it writes nothing of its own
  bonusReport: ['recordPerformance -> performance_records.upsert'],
  // the leaders sync asked as a PREVIEW: it plans and writes nothing (pinned in the test below); the writing form, leadersSync, is on the wall
  leadersCheck: ['putSettings_ -> settings.upsert', 'syncLeadersFromCodes_ -> teams.upsert'],
  // the annual deck loads the list of who held each team in which month ONCE, from the file the repository carries, and stamps that it did (and reads the month ledger)
  annual: ['annualCompute_ -> settings.upsert', 'loadWorkbookHolders -> team_holders.upsert', 'monthLedgerDays_ -> settings.upsert'],
  // Best of's month and year are the Annual report's own answer (handbook Part 310), asked as a view-only admin, so the holder load never runs (annualCompute_'s mayLoad wants the Settings tab and a code that
  // may write: pinned in test/best-of.test.mjs); the month ledger notes which days it has built, as above. The sweep is static and cannot see the first.
  perfHistory: ['annualCompute_ -> settings.upsert', 'loadWorkbookHolders -> team_holders.upsert', 'monthLedgerDays_ -> settings.upsert'],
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

/* ------------------------------------------------------------- 3. what a view-only code may READ: never a code ------------------------------------------------------------- */
/* A CODE IS A PASSWORD, IN THE AUDIT LOG TOO (handbook Part 207; found 9 Dec 2026, while the wall above was being written up).

   The Access codes list masks every code for a view-only reader ("A code IS a password ... checking the system and collecting its keys are different jobs"), the Teams
   list masks the team codes, and the file that carries them is refused. The audit log was the way around all three: its answer carried `actor_code` (the code each
   actor signed in with: the admin's own among them) on every line, `code=<the code>` in the subject of a saved or deleted access code (drawn on the screen, in the
   "What" column), and the code that was typed inside two refusals. A view-only code, or a role the Audit tab is ticked for, could read the admin's code and sign in
   as the admin: the wall above, walked around. Reproduced through the real door before the fix. */
const { auditWithoutCodes, auditList } = await import('../api/_lib/audit.js');
const HID = '••••';
const CODE_BOOK = () => ({
  settings: [], audit_log: [], team_holders: [], call_users: [],
  teams: [{ team: 'KONGOWE', zone: 'DAR EAST', team_code: 'KON 123' }],
  roles: [{ role: 'GMO', tabs: [] }, { role: 'AUDIT COMMITTEE', tabs: ['audit'] }],
  access_codes: [{ code: 'TAKEN99', name: 'SOMEBODY ELSE', role: 'GMO', teams: ['KONGOWE'], tabs: [] }],
});
const tick = () => new Promise(r => setTimeout(r, 5));      // the audit line is written without being waited for

test('A CODE IS A PASSWORD, IN THE AUDIT LOG TOO: a view-only code and a role ticked for the Audit tab read who did what and never a code; a full admin reads them as before', async () => {
  const db = fakeDb(CODE_BOOK());
  const ADMIN = { code: 'ADMINSECRET9', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'audit', 'teams'] };
  const SETT = { code: 'PDSECRET5', name: 'PMO DATA', role: 'PMO DATA', teams: null, tabs: ['settings', 'audit'] };          // holds Settings, role not spelt ADMIN: the Access codes list shows this person the codes
  const AUD = { code: 'AU', name: 'THE AUDITOR', role: 'AUDITOR', teams: null, readOnly: true, tabs: ['settings', 'audit'] };
  const TICKED = { code: 'IC', name: 'A COMMITTEE MEMBER', role: 'AUDIT COMMITTEE', teams: ['KONGOWE'], tabs: ['audit'] };
  // three ordinary acts of an admin: a setting; a new access code for somebody; and a code refused because it is somebody else's (the refusal quotes the code)
  await portalApi(db, ADMIN, 'settingSet', { key: 'X_TEST', value: '1' }, NOW);
  await portalApi(db, ADMIN, 'saveAccessCode', { code: 'NEWCODE77', name: 'A NEW MANAGER', role: 'GMO', teams: ['KONGOWE'], tabs: [] }, NOW);
  await assert.rejects(() => portalApi(db, SETT, 'saveAccessCode', { code: 'TAKEN99', oldCode: 'NEWCODE77', name: 'A NEW MANAGER', role: 'GMO', teams: ['KONGOWE'], tabs: [] }, NOW),
    /The code "TAKEN99" is already in use/);
  await tick();
  const stored = db._dump('audit_log');
  assert.equal(stored.length, 3, 'three lines on the record');
  assert.ok(stored.some(r => r.actor_code === 'ADMINSECRET9') && stored.some(r => /code=NEWCODE77/.test(r.subject || '')) && stored.some(r => /"TAKEN99"/.test(r.error || '')),
    'the record itself holds the codes (that is what an admin reads): the premise of this test');
  const SECRETS = ['ADMINSECRET9', 'PDSECRET5', 'NEWCODE77', 'TAKEN99'];

  // (a) the two readers who must never be handed a code
  for (const [who, u] of [['a view-only code', AUD], ['a role ticked for the Audit tab', TICKED]]) {
    const d = await portalApi(db, u, 'auditLog', {}, NOW);
    const txt = JSON.stringify(d);
    for (const sec of SECRETS) assert.ok(!txt.includes(sec), who + ' is not handed ' + sec + ' anywhere in the answer');
    assert.equal(d.codesHidden, true, who + ': the answer says the codes are hidden');
    assert.equal(d.rows.length, 3, who + ' still reads every line');
    assert.ok(d.rows.every(r => r.actor_code === HID), who + ': the actor\'s code is masked on every line');
    assert.deepEqual(d.rows.map(r => r.actor_name).sort(), ['PMO DATA', 'THE ADMIN', 'THE ADMIN'], who + ' reads WHO did it, by name');
    assert.ok(d.rows.every(r => r.actor_role), 'and their role');
    const saved = d.rows.find(r => r.action === 'saveAccessCode' && r.ok);
    assert.equal(saved.subject, 'code=' + HID + ' role=GMO name=A NEW MANAGER', who + ': what was acted on is still readable, the code alone is masked');
    const refused = d.rows.find(r => r.action === 'saveAccessCode' && !r.ok);
    assert.equal(refused.error, 'The code "' + HID + '" is already in use.', who + ': the refusal is told without the code it quotes');
    assert.equal(d.rows.find(r => r.action === 'settingSet').subject, 'key=X_TEST', 'a line with no code in it is as it was');
    // asking for "the lines of code X" would be a way to try codes out: for these readers the argument does nothing
    const probe = await portalApi(db, u, 'auditLog', { actor: 'ADMINSECRET9' }, NOW);
    const none = await portalApi(db, u, 'auditLog', { actor: 'NO SUCH CODE' }, NOW);
    assert.equal(probe.rows.length, 3, who + ': a right guess of a code');
    assert.equal(none.rows.length, 3, 'and a wrong one, answer alike');
  }

  // (b) the readers the Access codes list shows codes to read the log as before: the admin, and a holder of Settings who is not view-only
  for (const [who, u] of [['the admin', ADMIN], ['a holder of Settings', SETT]]) {
    const d = await portalApi(db, u, 'auditLog', {}, NOW);
    assert.equal(d.codesHidden, false, who);
    assert.ok(d.rows.some(r => r.actor_code === 'ADMINSECRET9') && d.rows.some(r => r.subject === 'code=NEWCODE77 role=GMO name=A NEW MANAGER')
      && d.rows.some(r => r.error === 'The code "TAKEN99" is already in use.'), who + ' reads the record as it is');
    const mine = await portalApi(db, u, 'auditLog', { actor: 'ADMINSECRET9' }, NOW);
    assert.deepEqual(mine.rows.map(r => r.actor_code), ['ADMINSECRET9', 'ADMINSECRET9'], who + ' may ask for one code\'s lines');
  }

  // (c) the record itself was not touched by a read
  assert.deepEqual(db._dump('audit_log'), stored, 'masking is done on the way out; the table is as it was');
});

test('THE MASK ITSELF: the actor\'s code, the value after code= up to the next field, and a code quoted in a refusal; nothing else; and the reader of the table hands out no code unless told to', async () => {
  const f = auditWithoutCodes;
  assert.deepEqual(f({ actor_code: 'KON 123', subject: 'team=KONGOWE code=KON 123', error: null }), { actor_code: HID, subject: 'team=KONGOWE code=' + HID, error: null },
    'a code with a blank in it (a team code) is masked whole');
  assert.equal(f({ subject: 'ref=4471 team=KONGOWE code=A B C name=JUMA' }).subject, 'ref=4471 team=KONGOWE code=' + HID + ' name=JUMA', 'up to the next field the record keeps');
  assert.equal(f({ subject: 'code=X stage=assessed date=2026-12-09 weekday=3' }).subject, 'code=' + HID + ' stage=assessed date=2026-12-09 weekday=3');
  assert.equal(f({ subject: 'key=BARCODE=7 name=ENCODE=1' }).subject, 'key=BARCODE=7 name=ENCODE=1', 'a field that merely ends in "code" is not a code');
  assert.equal(f({ subject: 'role=GMO amounts=50000,100000' }).subject, 'role=GMO amounts=50000,100000');
  assert.equal(f({ error: 'Msimbo "AB12CD" tayari unatumika. / The code "AB12CD" is already in use.' }).error,
    'Msimbo "' + HID + '" tayari unatumika. / The code "' + HID + '" is already in use.', 'both languages of the lost-phone refusal');
  assert.equal(f({ error: 'duplicate key value violates unique constraint "access_codes_pkey"' }).error, 'duplicate key value violates unique constraint "access_codes_pkey"',
    'a quoted name that is not a code stays');
  assert.deepEqual(f({ actor_code: null, subject: null, error: null }), { actor_code: null, subject: null, error: null }, 'an empty line stays empty (never a mask where there was nothing)');
  assert.equal(f(null), null); assert.equal(f('x'), 'x');
  const row = { actor_code: 'Z', subject: 'code=Q' }; f(row);
  assert.deepEqual(row, { actor_code: 'Z', subject: 'code=Q' }, 'the line it was given is not changed (a copy is)');

  // the reader of the table: no code unless the caller says this reader may see codes
  const db = fakeDb({ audit_log: [{ at: '2026-12-09T08:00:00Z', actor_code: 'SECRET1', actor_name: 'A', action: 'saveAccessCode', subject: 'code=SECRET2 name=B', ok: true }] });
  const plain = await auditList(db, {});
  assert.ok(!/SECRET1|SECRET2/.test(JSON.stringify(plain)) && plain.codesHidden === true, 'called with nothing said, it hands out no code');
  const full = await auditList(db, {}, { codes: true });
  assert.ok(/SECRET1/.test(JSON.stringify(full)) && /SECRET2/.test(JSON.stringify(full)) && full.codesHidden === false, 'told that the reader may see codes, it hands the record as it is');

  // the door says who may: the same people the Access codes list shows codes to (an admin, and not a view-only one)
  const core = fs.readFileSync(LIB + 'portal-core.js', 'utf8');
  assert.ok(/return auditList\(db, args \|\| \{\}, \{ codes: seesCodes_\(user\) \}\);/.test(core), 'the audit log is handed codes only to a reader who may see codes');
  assert.ok(/const seesCodes_ = user => isAdminUser\(user\) && !\(user && user\.readOnly\);/.test(core), 'who that is: whoever holds Settings and is not view-only (the people the Access codes list shows codes to)');
  assert.equal((core.match(/auditList\(/g) || []).length, 1, 'and there is one reader of the audit table at the door');
  assert.ok(/const out = user\.readOnly \? rows\.map\(r => \(\{ \.\.\.r, code: '••••'/.test(core), 'the rule it follows: the Access codes list masks codes for a view-only reader');
  // the screen says so
  const page = fs.readFileSync(fileURLToPath(new URL('../public/mod/reports.js', import.meta.url)), 'utf8');
  assert.ok(/d\.codesHidden \? ' Misimbo ya kuingia imefichwa kwenye kumbukumbu hii\. \/ Access codes are hidden in this log\.' : ''/.test(page), 'the Audit log screen tells such a reader that codes are hidden');
});

/* ------------------------------------------------------------------ 4. the sweep for codes: every function, ten kinds of reader ------------------------------------------------------------------ */
/* NO ANSWER CARRIES SOMEBODY ELSE'S CODE (handbook Part 207).

   The audit log was one way a code left the server. Looking for others the same afternoon found four more, all of one shape: a row of a table is handed to the page
   WHOLE, and a column that holds a sign-in code rides along, on a screen that never draws it:
     - the advance desk and the leave desk: `req_code`, the code the requester signed in with (a GMO was handed the access code of every manager whose request waited);
     - the staff roster (still at the door, though no screen asks for it since Part 148): the access code of every collection and legal officer, to every holder of Teams & Staff;
     - the Teams answer: the roles table whole, with `approver_code` (the ONE person who approves a role); and every team's sign-in code to a holder of the Iliyonasia
       tab, who asks this function for the team NAMES;
     - the daily checklist's board: each leader's code, to whoever holds the Daily Bonus Plan tab.
   So this sweep: a book in which EVERY sign-in code is a marker word, every function the portal registers, asked with no argument (and a few with their usual ones)
   by ten kinds of reader who are not a full admin. The answer, as text, must hold no marker but the reader's own. One exception, named: the Teams & Staff screen is
   where team codes are kept, so a holder of that tab who is not view-only reads the codes of the teams they may see.

   WHAT IT CANNOT SEE, said plainly: a function that refuses an empty argument is not swept (a customer's card, a search: they read customers, not codes); a code
   handed out by another door (the call app's own); and A CODE THAT HAS NO NAME. Ten places still show `name || code` (the collection boards of the dashboard, the
   month report, the leader reports and the staff export name an officer by their code when the code has no name; six records write "by" the same way). Neither the
   Access codes form nor the upload can make a code without a name, so the book below has none of that kind; the handbook says how to look for one. */
const { ALL_TABS } = await import('../api/_lib/auth.js');
const DAYK = '2026-12-09';
const Z = { admin: 'ZQADMIN01', gmo: 'ZQGMO02', mgr: 'ZQMGR03', fin: 'ZQFIN04', opm: 'ZQOPM05', aud: 'ZQAUD06', all: 'ZQALL07', gm: 'ZQGM08', coll: 'ZQCOLL09', lost: 'ZQLOST10',
  legal: 'ZQLEGAL12', cs: 'ZQCS13', nosup: 'ZQNOSUP14', mgr2: 'ZQMGR15', clerk: 'ZQCLERK16', team: 'ZQT 111', team2: 'ZQT 222' };
const TEAM_OF = { team: 'KONGOWE', team2: 'TEMEKE' };
const sweepBook = () => ({
  settings: [{ key: 'ADV_FINALIZED', value: '{}' }],
  teams: [{ team: 'KONGOWE', zone: 'DAR EAST', team_code: Z.team, gmo: 'G TWO', manager: 'MGR THREE', opm: 'OPM FIVE', collection: 'COLL NINE' },
          { team: 'TEMEKE', zone: 'DAR EAST', team_code: Z.team2, gmo: 'G TWO' }],
  roles: [{ role: 'FIELD OFFICER', tabs: ['advreq', 'leavereq'], approver_role: 'GMO' }, { role: 'MANAGER', tabs: ['advreq', 'leavereq'], approver_role: 'GMO', approver_code: Z.gmo },
          { role: 'GMO', tabs: ['advappr', 'leaveappr', 'advrep', 'leaverep'] }, { role: 'FINANCE', tabs: ['advrep', 'advfinal'] }, { role: 'AUDITOR', tabs: [], read_only: true },
          { role: 'OPM', tabs: ['advreq', 'leavereq'], approver_code: Z.nosup }],                              // a whole role supervised by the code that has no name
  access_codes: [
    { code: Z.admin, name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: [] },
    { code: Z.gmo, name: 'G TWO', role: 'GMO', teams: ['KONGOWE', 'TEMEKE'], tabs: [], lat: -6.8, lng: 39.2, loc_at: '2026-12-09T08:50:00Z' },
    { code: Z.mgr, name: 'MGR THREE', role: 'MANAGER', teams: ['KONGOWE'], tabs: [], supervisor: Z.gmo, lat: -6.8, lng: 39.2, loc_at: '2026-12-09T08:50:00Z' },
    { code: Z.fin, name: 'FIN FOUR', role: 'FINANCE', teams: null, tabs: [] },
    { code: Z.opm, name: 'OPM FIVE', role: 'OPM', teams: ['KONGOWE'], tabs: [] },
    { code: Z.aud, name: 'AUD SIX', role: 'AUDITOR', teams: null, tabs: [] },
    { code: Z.gm, name: 'GM EIGHT', role: 'GM', teams: null, tabs: [] },
    { code: Z.coll, name: 'COLL NINE', role: 'PMO COLLECTION', teams: ['KONGOWE'], tabs: [] },
    { code: Z.legal, name: 'LEGAL TWELVE', role: 'LEGAL', teams: ['KONGOWE'], tabs: [] },
    { code: Z.cs, name: 'CUSTOMER SERVICE', role: 'CUSTOMER SERVICE', teams: null, tabs: [] },
    { code: Z.lost, name: 'LOST ONE (SIMU IMEPOTEA)', role: 'SIMU IMEPOTEA', teams: ['-'], tabs: [] },
    { code: Z.nosup, name: '', role: 'GMO', teams: ['TEMEKE'], tabs: [] },                                              // a supervisor whose code has NO name
    { code: Z.mgr2, name: 'MGR FIFTEEN', role: 'MANAGER', teams: ['TEMEKE'], tabs: [], supervisor: Z.nosup },
  ],
  staff_registry: [{ id: 'S1', name: 'ASHA ALI', role: 'Field Officer - KONGOWE', zone: 'DAR EAST', status: 'Active' }, { id: 'S2', name: 'MGR THREE', role: 'Manager - KONGOWE', zone: 'DAR EAST', status: 'Active' }],
  advance_requests: [
    { id: 'a1', submitted_at: '2026-12-08T08:00:00Z', staff_id: 'S2', staff_name: 'MGR THREE', staff_role: 'Manager - KONGOWE', app_date: '2026-12-08', amount: 100000, approval: 'Pending', zone: 'DAR EAST', code: 'MANAGER', req_role: 'MANAGER', req_code: Z.mgr, created_by: 'MGR THREE' },
    { id: 'a2', submitted_at: '2026-12-07T08:00:00Z', staff_id: 'S1', staff_name: 'ASHA ALI', staff_role: 'Field Officer - KONGOWE', app_date: '2026-12-07', amount: 50000, approval: 'Approved', decided_by: 'G TWO', decided_at: '2026-12-08T09:00:00Z', zone: 'DAR EAST', code: 'KONGOWE', req_role: 'FIELD OFFICER', req_code: Z.team, created_by: 'KONGOWE' },
    { id: 'a3', submitted_at: '2026-11-10T08:00:00Z', staff_id: 'S1', staff_name: 'ASHA ALI', staff_role: 'Field Officer - KONGOWE', app_date: '2026-11-10', amount: 50000, approval: 'Pending', zone: 'DAR EAST', code: 'KONGOWE', req_role: 'FIELD OFFICER', req_code: Z.team, created_by: 'KONGOWE' }],
  leave_requests: [
    { id: 'l1', submitted_at: '2026-12-08T08:00:00Z', staff_id: 'S2', staff_name: 'MGR THREE', start_date: '2026-12-20', end_date: '2026-12-22', days: 3, approval: 'Pending', zone: 'DAR EAST', req_role: 'MANAGER', req_code: Z.mgr, created_by: 'MGR THREE' },
    { id: 'l2', submitted_at: '2026-12-01T08:00:00Z', staff_id: 'S1', staff_name: 'ASHA ALI', start_date: '2026-12-15', end_date: '2026-12-16', days: 2, approval: 'Approved', decided_by: 'G TWO', decided_at: '2026-12-02T09:00:00Z', zone: 'DAR EAST', req_role: 'FIELD OFFICER', req_code: Z.team, created_by: 'KONGOWE' },
    { id: 'l3', submitted_at: '2026-11-28T08:00:00Z', staff_id: 'S1', staff_name: 'ASHA ALI', start_date: '2026-12-01', end_date: '2026-12-02', days: 2, approval: 'Pending', zone: 'DAR EAST', req_role: 'FIELD OFFICER', req_code: Z.team, created_by: 'KONGOWE' }],
  imprest_requests: [{ id: 'i1', requested_at: '2026-12-08T08:00:00Z', staff_code: Z.mgr, staff_name: 'MGR THREE', staff_role: 'MANAGER', full_name: 'MGR THREE', imprest_role: 'MANAGER', destination: 'MWANZA', nights: 2,
    fare: 50000, accommodation: 60000, total: 110000, status: 'pending', stage: 'opm', opm_code: Z.opm, opm_name: 'OPM FIVE', gm_code: Z.gm, zone: 'DAR EAST', team: 'KONGOWE' }],
  imprest_retirements: [{ id: 'r1', request_id: 'i1', filed_at: '2026-12-09T07:00:00Z', filed_by_code: Z.mgr, filed_by_name: 'MGR THREE', total_actual: 100000 }],
  imprest_roles: [{ role: 'MANAGER', accommodation_per_day: 30000 }],
  checklist_entries: [{ id: 'c1', day: DAYK, weekday: 'WED', code: Z.mgr, name: 'MGR THREE', role: 'MANAGER', item_id: 'x1', activity: 'Morning brief', ticked_at: '2026-12-09T06:00:00Z' },
                      { id: 'c2', day: DAYK, weekday: 'WED', code: Z.nosup, name: '', role: 'GMO', item_id: 'x1', activity: 'Morning brief', ticked_at: '2026-12-09T06:10:00Z' }],
  audit_log: [{ at: '2026-12-09T08:00:00Z', actor_code: Z.admin, actor_name: 'THE ADMIN', actor_role: 'ADMIN', action: 'saveAccessCode', subject: 'code=' + Z.mgr + ' role=MANAGER name=MGR THREE', ok: true }],
  call_users: [{ user_id: 'U1', name: 'ASHA ALI', team: 'KONGOWE', role: 'OFFICER', device_id: 'D1', active: true }],
  team_holders: [], call_agents: [], pmo_adjustments: [], call_logs: [], devices: [], device_events: [],
});
const noT = (...drop) => ALL_TABS.filter(t => !drop.includes(t));
const SWEEPERS = {
  'a view-only code (every tab)': { code: Z.aud, name: 'AUD SIX', role: 'AUDITOR', teams: null, readOnly: true, tabs: ALL_TABS.slice() },
  // excludes usermgmt too (Part 212): those three screens answer to EITHER settings or usermgmt (requireUserMgmt), so a reader
  // who held every OTHER tab, usermgmt included, would legitimately see access codes -- that is the point of the new tab, not a leak
  'a role with every tab but Settings': { code: Z.all, name: 'ALL SEVEN', role: 'MANAGEMENT', teams: null, tabs: noT('settings', 'usermgmt') },
  // usermgmt dropped too (Part 212): a GMO/OPM role plausibly holds every other tab, but not the two admin-only screens, nor the third now carved off beside them
  'a GMO who approves': { code: Z.gmo, name: 'G TWO', role: 'GMO', teams: ['KONGOWE', 'TEMEKE'], tabs: noT('settings', 'audit', 'usermgmt') },
  'an OPM': { code: Z.opm, name: 'OPM FIVE', role: 'OPM', teams: ['KONGOWE'], tabs: noT('settings', 'audit', 'usermgmt') },
  'a supervised manager': { code: Z.mgr, name: 'MGR THREE', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['dashboard', 'advreq', 'leavereq', 'imprest', 'checklist', 'followup'] },
  'a manager whose supervisor has no name': { code: Z.mgr2, name: 'MGR FIFTEEN', role: 'MANAGER', teams: ['TEMEKE'], tabs: ['dashboard', 'advreq', 'leavereq', 'imprest', 'checklist'] },
  'finance': { code: Z.fin, name: 'FIN FOUR', role: 'FINANCE', teams: null, tabs: ['advrep', 'advfinal', 'leaverep', 'imprest', 'imprep', 'dashboard'] },
  'a clerk who types payments (Iliyonasia)': { code: Z.clerk, name: 'CLERK SIXTEEN', role: 'PMO DATA CLERK', teams: null, tabs: ['adjust', 'dashboard'] },
  'the customer-service code': { code: Z.cs, name: 'CUSTOMER SERVICE', role: 'CUSTOMER SERVICE', teams: null, tabs: ['advreq', 'leavereq', 'apps', 'customer_service'] },
  'a team code (a field officer)': { code: Z.team, name: 'KONGOWE', role: 'FIELD OFFICER', teams: ['KONGOWE'], teamCode: true, tabs: ['dashboard', 'followup', 'advreq', 'leavereq', 'imprest', 'checklist'] },
};
const LEAVE_WIN = { approval: 'ALL', from: '2026-12-01', to: '2026-12-31' };      // the leave report goes by the day a leave STARTS: the book's two start later this month
const USUAL = { advReport: [{}, { approval: 'ALL' }], leaveReport: [{}, LEAVE_WIN], checklist: [{}, { date: DAYK }] };
const atNow = async f => { const real = Date.now; Date.now = () => NOW; try { return await f(); } finally { Date.now = real; } };
const askAs = (u, fn, args = {}) => atNow(() => portalApi(fakeDb(sweepBook()), u, fn, args, NOW));
// the one exception: team codes, on the screen that keeps them, for the teams the reader may see
const teamCodeAllowed = (u, fn, key) => fn === 'teams' && !u.readOnly && (u.tabs.includes('teams') || u.tabs.includes('settings')) && key in TEAM_OF && (!u.teams || u.teams.includes(TEAM_OF[key]));

test('NO ANSWER CARRIES SOMEBODY ELSE\'S CODE: every function the portal registers, asked by ten kinds of reader on a book whose every sign-in code is a marker word', async () => {
  const leaks = [], ranBy = {};
  for (const [who, u] of Object.entries(SWEEPERS)) {
    ranBy[who] = new Set();
    for (const fn of PORTAL_FUNCTIONS) {
      for (const args of (USUAL[fn] || [{}])) {
        let out;
        try { out = await askAs(u, fn, args); } catch (e) { continue; }             // a refusal or a missing argument hands out nothing
        ranBy[who].add(fn);
        const txt = JSON.stringify(out) || '';
        for (const [key, code] of Object.entries(Z)) {
          if (code === u.code || !txt.includes(code) || teamCodeAllowed(u, fn, key)) continue;
          leaks.push(who + ' / ' + fn + ' ' + JSON.stringify(args) + ': the code of "' + key + '"');
        }
      }
    }
  }
  assert.deepEqual(leaks, [], 'an answer that carries a sign-in code which is not the reader\'s own. A code is a password: take the column out of what leaves the server (see reqOut_, auditWithoutCodes, seesCodes_ in api/_lib)');
  // the sweep really ran the screens it is about (a sweep in which everything was refused proves nothing)
  const ran = (who, ...fns) => { for (const fn of fns) assert.ok(ranBy[who].has(fn), who + ' was answered by ' + fn); };
  ran('a view-only code (every tab)', 'auditLog', 'accessCodes', 'teams', 'staffRoster', 'checklist', 'advQueue', 'leaveQueue', 'advReport', 'leaveReport', 'callUsers', 'officerLocationsList', 'dashboardFull');
  ran('a GMO who approves', 'advQueue', 'leaveQueue', 'advReport', 'leaveReport', 'teams', 'staffRoster', 'checklist', 'dashboardFull', 'monthReport', 'leaderReports');
  ran('a role with every tab but Settings', 'auditLog', 'teams', 'staffRoster', 'checklist', 'advQueue', 'leaveQueue');
  ran('a supervised manager', 'advRequestPage', 'leaveRequestPage', 'checklist');
  ran('a manager whose supervisor has no name', 'advRequestPage', 'leaveRequestPage');
  ran('a clerk who types payments (Iliyonasia)', 'teams');
  ran('finance', 'advReport', 'leaveReport');
  for (const who of Object.keys(SWEEPERS)) assert.ok(ranBy[who].size >= 8, who + ' was answered by ' + ranBy[who].size + ' functions');
  // the premise: the markers ARE in the book's answers for a reader who may see codes (so their absence above is the masking, not a search that finds nothing)
  const ADM = { code: Z.admin, name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ALL_TABS.slice() };
  const acc = JSON.stringify(await askAs(ADM, 'accessCodes'));
  for (const k of ['gmo', 'mgr', 'fin', 'coll', 'nosup']) assert.ok(acc.includes(Z[k]), 'the admin\'s Access codes list holds the code of ' + k);
  assert.ok(JSON.stringify(await askAs(ADM, 'auditLog')).includes(Z.mgr) && JSON.stringify(await askAs(ADM, 'teams')).includes(Z.team2), 'and the admin\'s audit log and Teams list hold theirs');
});

test('A SECOND GATE, STRICTLY WIDER, FOR THREE SCREENS ONLY (handbook Part 212): usermgmt answers for accessCodes/officerAccounts exactly where settings always did; neither tab answers for neither', async () => {
  const db = fakeDb(sweepBook());
  const NEITHER = { code: 'ZQNONE18', name: 'NOBODY', role: 'NOBODY', teams: null, tabs: ['dashboard'] };
  const UM_ONLY = { code: 'ZQUM19', name: 'A USER MANAGEMENT CLERK', role: 'USER MGMT CLERK', teams: null, tabs: ['dashboard', 'usermgmt'] };
  for (const fn of ['accessCodes', 'officerAccounts']) {
    await assert.rejects(() => portalApi(db, NEITHER, fn, {}, NOW), /Settings or User management permission required/, fn + ': refused with neither tab');
    await assert.doesNotReject(() => portalApi(db, UM_ONLY, fn, {}, NOW), fn + ': answered to usermgmt alone, with no Settings tab at all');
  }
  // the business settings, the system switch and the AI configuration are NOT reachable through usermgmt -- requireAdmin there is unchanged, exactly 'settings'
  for (const [fn, args] of [['settingSet', { key: 'X', value: '1' }], ['systemOpenSet', { on: true }]]) {
    await assert.rejects(() => portalApi(db, UM_ONLY, fn, args, NOW), /Settings.*permission required/,
      fn + ': usermgmt alone does not open the business settings or the system switch');
  }
});

test('THE FIVE PLACES, ONE BY ONE: what each answer still says, and what it no longer carries', async () => {
  const S = SWEEPERS, ADM = { code: Z.admin, name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ALL_TABS.slice() };
  const SETT = { code: 'ZQSETT17', name: 'PMO DATA', role: 'PMO DATA', teams: null, tabs: ['settings', 'teams', 'audit'] };       // holds Settings, role not spelt ADMIN

  // 1. the desks and the reports: the requester's code is gone from every row, for every reader (the admin too: no screen needs it); the requester's ROLE stays
  for (const [fn, lists] of [['advQueue', ['pending', 'recent', 'closed']], ['leaveQueue', ['pending', 'recent', 'expired']]]) {
    for (const u of [S['a GMO who approves'], ADM]) {
      const d = await askAs(u, fn);
      const rows = lists.flatMap(l => d[l] || []);
      for (const l of lists) assert.ok((d[l] || []).length >= 1, fn + '.' + l + ' has a row to look at');
      for (const l of lists) assert.ok(d[l].every(r => !('req_code' in r)), fn + '.' + l + ': no row carries req_code');
      assert.ok(rows.some(r => r.req_role === 'MANAGER') && rows.every(r => r.staff_name && r.route), fn + ': the role that filed it, the name and the route are all still there');
    }
  }
  for (const fn of ['advReport', 'leaveReport']) {
    const d = await askAs(ADM, fn, fn === 'leaveReport' ? LEAVE_WIN : { approval: 'ALL' });
    assert.ok(d.rows.length >= 2 && d.rows.every(r => !('req_code' in r)) && d.rows.some(r => r.req_role === 'MANAGER'), fn + ': the same for the report\'s rows');
  }
  // ... and the routing still works from the stored code: the supervised manager's request is on HER supervisor's desk, and the admin's "nobody approves this" list is right
  const gmoDesk = await askAs(S['a GMO who approves'], 'advQueue');
  assert.deepEqual(gmoDesk.pending.map(r => [r.staff_name, r.routeKind, r.routeTo]), [['MGR THREE', 'supervisor', 'G TWO']], 'the desk is read with the code on the row; only the answer leaves without it');
  assert.deepEqual((await askAs(ADM, 'advQueue')).unrouted, [], 'the admin\'s list of requests that reach nobody is worked out before the code is taken off');

  // 2. the staff roster: the code only for a reader the Access codes list shows codes to
  const names = d => d.staff.filter(x => x.source === 'access_code').map(x => x.name).sort();
  for (const who of ['a view-only code (every tab)', 'a GMO who approves', 'a role with every tab but Settings']) {
    const d = await askAs(S[who], 'staffRoster');
    assert.ok(d.staff.filter(x => x.source === 'access_code').length >= 2 && d.staff.every(x => !('code' in x)), who + ': the roster names the officers and carries no code');
    assert.deepEqual(names(d), ['COLL NINE', 'LEGAL TWELVE'], who + ' reads them by name');
  }
  for (const u of [ADM, SETT]) {
    const d = await askAs(u, 'staffRoster');
    assert.deepEqual(d.staff.filter(x => x.source === 'access_code').map(x => x.code).sort(), [Z.coll, Z.legal], u.name + ' is handed the codes (the save of a person\'s teams is told which code to change)');
  }
  // ... and a collection officer or a lawyer whose code has NO name is not named BY the code (a book of its own: the boards of other screens still name
  // such an officer by the code, which is said in the handbook and is why these two codes are not in the sweep's book)
  const NOCOLL = 'ZQNOCOLL17', NOLEGAL = 'ZQNOLEGAL18';
  const rosterBook = () => { const b = sweepBook(); b.access_codes.push({ code: NOCOLL, name: '', role: 'PMO COLLECTION', teams: ['TEMEKE'], tabs: [] }, { code: NOLEGAL, name: '', role: 'LEGAL', teams: ['TEMEKE'], tabs: [] }); return b; };
  const rosterAs = u => atNow(() => portalApi(fakeDb(rosterBook()), u, 'staffRoster', {}, NOW));
  for (const who of ['a view-only code (every tab)', 'a GMO who approves', 'a role with every tab but Settings']) {
    const d = await rosterAs(S[who]), txt = JSON.stringify(d);
    assert.deepEqual(names(d).filter(n => n === '(hana jina / no name)').length, 2, who + ': the two officers whose codes have no name read "(hana jina / no name)"');
    assert.ok(!txt.includes(NOCOLL) && !txt.includes(NOLEGAL), who + ': and neither code is anywhere in the answer, as a name or otherwise');
  }
  {
    const d = await rosterAs(ADM);
    assert.deepEqual(d.staff.filter(x => x.source === 'access_code' && [NOCOLL, NOLEGAL].includes(x.code)).map(x => x.name).sort(), [NOCOLL, NOLEGAL].sort(), 'the admin, who is shown codes, still reads such an officer by the code (there is nothing else to call them)');
  }

  // 3. the Teams answer: a role's ONE supervisor is masked for everybody but those; the team codes are masked for a view-only code and for a reader with neither Teams nor Settings
  const role = (d, name) => d.roles.find(r => r.role === name);
  const tc = d => d.rows.map(r => r.team_code);
  let d = await askAs(S['a view-only code (every tab)'], 'teams');
  assert.equal(role(d, 'MANAGER').approver_code, HID); assert.deepEqual(tc(d), [HID, HID], 'a view-only code: both masked');
  d = await askAs(S['a GMO who approves'], 'teams');
  assert.equal(role(d, 'MANAGER').approver_code, HID, 'a holder of Teams & Staff: the role\'s supervisor is masked');
  assert.deepEqual(tc(d), [Z.team, Z.team2], '... and the team codes of the teams they may see are theirs to read: this is the screen that keeps them');
  d = await askAs(S['an OPM'], 'teams');
  assert.deepEqual(tc(d), [Z.team], 'an OPM of one team reads that team\'s code and is not handed the other team at all');
  d = await askAs(S['a clerk who types payments (Iliyonasia)'], 'teams');
  assert.deepEqual(d.rows.map(r => r.team), ['KONGOWE', 'TEMEKE'], 'the Iliyonasia clerk still gets the team names (what the form asks for)');
  assert.deepEqual(tc(d), [HID, HID], '... and no team\'s sign-in code');
  assert.equal(role(d, 'MANAGER').approver_code, HID);
  assert.equal(role(d, 'GMO').approver_code == null, true, 'a role with no supervisor has no mask (nothing where there was nothing)');
  for (const u of [ADM, SETT]) {
    d = await askAs(u, 'teams');
    assert.equal(role(d, 'MANAGER').approver_code, Z.gmo, u.name + ' reads the supervisor\'s code (the role form preselects it)'); assert.deepEqual(tc(d), [Z.team, Z.team2]);
  }

  // 4. the daily checklist's board: who, their role and their day; never their code, and a code is never shown as a name
  for (const who of ['a GMO who approves', 'a view-only code (every tab)']) {
    d = await askAs(S[who], 'checklist', { date: DAYK });
    assert.equal(d.board.length, 2, who + ' sees the board');
    assert.ok(d.board.every(b => !('code' in b)), 'no line of the board carries a code');
    assert.deepEqual(d.board.map(b => b.name).sort(), ['(hana jina / no name)', 'MGR THREE'], 'a leader whose code has no name is "(hana jina / no name)", not their code');
    assert.deepEqual(d.board.find(b => b.name === 'MGR THREE'), { name: 'MGR THREE', role: 'MANAGER', done: 1, late: 0, photos: 0, total: 0, last: '2026-12-09T06:00:00Z', missing: 0 }, 'and the line is otherwise as it was');
  }

  const photo = await askAs(S['a GMO who approves'], 'checklistPhotoGet', { entry_id: 'c2' });
  assert.deepEqual([photo.name, JSON.stringify(photo).includes(Z.nosup)], ['(hana jina / no name)', false], 'one person\'s entry, opened from the board: the same');
  assert.equal((await askAs(S['a GMO who approves'], 'checklistPhotoGet', { entry_id: 'c1' })).name, 'MGR THREE');

  // 5. a code with no name is not shown AS the name where a requester or a view-only reader would read it
  const page = await askAs(S['a manager whose supervisor has no name'], 'advRequestPage');
  assert.ok(/supervisor has no name/.test(JSON.stringify(page)) && !JSON.stringify(page).includes(Z.nosup), 'the request screen says the supervisor has no name; it does not print the supervisor\'s code');
  for (const fn of ['advRequestPage', 'leaveRequestPage']) {
    const own = JSON.stringify(await askAs(S['an OPM'], fn));          // the OPM role's ONE supervisor is that code: the same, for a role-wide supervisor
    assert.ok(/supervisor has no name/.test(own) && !own.includes(Z.nosup), fn + ': a role-wide supervisor with no name');
  }
  const list = await askAs(S['a view-only code (every tab)'], 'accessCodes');
  const sup = list.rows.find(r => r.name === 'MGR FIFTEEN');
  assert.equal(sup.supervisorName, HID, 'the view-only Access codes list: a supervisor with no name is a mask, not the code');
  assert.equal((await askAs(ADM, 'accessCodes')).rows.find(r => r.name === 'MGR FIFTEEN').supervisorName, Z.nosup, 'the admin, who is shown every code on that list, reads it as before');

  // the one definition, and where each place asks it
  const core = fs.readFileSync(LIB + 'portal-core.js', 'utf8');
  assert.equal((core.match(/reqOutAll_\(/g) || []).length, 8, 'the four answers that return request rows pass every list through it: three lists of each desk, the rows of each report');
  assert.ok(/const reqOut_ = r => \{ if \(!r \|\| typeof r !== 'object' \|\| !\('req_code' in r\)\) return r; const o = \{ \.\.\.r \}; delete o\.req_code; return o; \};/.test(core));
  for (const col of ['id, submitted_at, staff_id, staff_name, zone, app_date, amount, approval, comment, decided_by, decided_at, req_role', 'id, submitted_at, staff_id, staff_name, zone, start_date, end_date, days, reason, cover_name, approval, comment, decided_by, decided_at, req_role'])
    assert.ok(core.includes("select('" + col + "')"), 'the request screens\' own history names its columns, and the code is not one of them');
  const ck = fs.readFileSync(LIB + 'checklist.js', 'utf8');
  assert.ok(!/by\[k\] = \{ code:/.test(ck) && /by\[k\] = \{ name: e\.name \|\| NO_NAME, role:/.test(ck) && /const NO_NAME = '\(hana jina \/ no name\)';/.test(ck), 'the board is keyed by the code and does not carry it');
});
