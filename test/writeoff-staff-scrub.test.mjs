/* WHAT WAS LEFT OUT OF A TOTAL IS SAID TO THE AUDIT AND TO NOBODY ELSE (handbook Part 177) --

     "Brother staff must not know of write off or kufuta deni. They just know it's extra followup of those customers. It's just the audit committee with access to the nav so as to
      supervise what's going on .. and that's why we never omit those customers from defaulters lists so that staff deal with them forever bro"      -- the owner, 30 Nov 2026

   The figures themselves leave the confirmed customers out of a team's arrears (Part 176) and that is the order: the totals are the same for everybody. What goes is the WORDS about it: the
   small print of the dashboard's cards, the weekly report's and the leader reports', which the page draws from a handful of fields (`writtenOff`, `writtenOffN`, `defaulterWrittenOff`,
   `defaulterWrittenOffN`, `wo_amt`, `wo_n`). The server takes them out at the one door for a person who does not hold the Write-off tab, from a copy: the answer is kept for everybody on
   the same teams, so the kept one is never touched. This file runs the real screens with a confirmation on the book and reads every answer for the keys. */
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';

const { fakeDb } = await import('./fake-db.mjs');
const { SNAPSHOT_TOTALS_RPC, WRITEOFF_CELLS_RPC, UPLOAD_STATUS_RPC, EXPDF_RECOVERY_RPC } = await import('./snapshot-totals-rpc.mjs');
const { portalApi, PORTAL_FUNCTIONS, LEFT_OUT_KEYS, LEFT_OUT_SCREENS, scrubLeftOut_, holdsWriteoff_ } = await import('../api/_lib/portal-core.js');

const DAY = '2026-11-27', NOW = Date.parse(DAY + 'T09:00:00Z');             // Friday, noon in East Africa
const TABS = ['dashboard', 'present', 'weekly', 'reports'];                 // every screen that carries the fields
const ADMIN = { code: 'a', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: [] };
const STAFF = { code: 's', name: 'ASHA', role: 'GMO', teams: ['KONGOWE'], tabs: TABS };
const TICKED = { code: 't', name: 'A ROLE WITH THE TAB', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: [...TABS, 'writeoff'] };
const AUDITOR = { code: 'v', name: 'A VIEW-ONLY CODE', role: 'AUDITOR', teams: null, tabs: [], readOnly: true };
const KEYS = new Set(LEFT_OUT_KEYS);
/** Which keys SAY "written off" is decided by the name, not by the list under test: the list is what is being held to the answers. */
const LOOKS_LEFT_OUT = k => /written[_-]?off/i.test(k) || /^wo_/i.test(k);

/** The owner's team: 40 customers, 100,000,000 on the evening's deck, three of them (W1, W2, W3) the 2,000,000 that are confirmed written off; two weekdays of decks so the weekly report has a Monday. */
function weekBook({ confirm = true } = {}) {
  const rows = [];
  const mk = (ref, type, arrears, date, wd) => rows.push({ ref, team: 'KONGOWE', arrears, snapshot_type: type, weekday: wd, snapshot_date: date, upload_batch: date + type, created_at: date + (type === 'initial' ? 'T05:00:00Z' : 'T17:00:00Z') });
  const evening = { W1: 1000000, W2: 600000, W3: 400000 }, morning = { W1: 1200000, W2: 700000, W3: 500000 };
  for (let i = 0; i < 37; i++) { evening['X' + i] = 2700000; morning['X' + i] = 2700000; }
  for (const [date, wd] of [['2026-11-23', 'MON'], [DAY, 'FRI']]) {
    for (const [r, v] of Object.entries(evening)) mk(r, 'current', v, date, wd);
    for (const [r, v] of Object.entries(morning)) mk(r, 'initial', v, date, wd);
  }
  return { teams: [{ team: 'KONGOWE', zone: 'DAR CENTER' }], defaulter_snapshots: rows, repayment_snapshots: [], loans: [], received_payments: [], pmo_adjustments: [], settings: [], access_codes: [],
    roles: [], audit_log: [], demand_notices: [], call_users: [], call_logs: [], followup_status: [], adjustments: [], writeoff_files: [],
    writeoff_cases: confirm ? ['W1', 'W2', 'W3'].map(ref => ({ ref, team: 'KONGOWE', reasons: [1], confirmed_at: DAY + 'T08:00:00Z' })) : [] };
}
const RPC = { ...SNAPSHOT_TOTALS_RPC, ...WRITEOFF_CELLS_RPC, ...UPLOAD_STATUS_RPC, ...EXPDF_RECOVERY_RPC };
const withClock = async (nowMs, f) => { const real = Date.now; Date.now = () => nowMs; try { return await f(); } finally { Date.now = real; } };
const ask = (db, user, fn, args = {}) => withClock(NOW, () => portalApi(db, user, fn, args, NOW));
/** Every left-out key found anywhere in an answer, as [path, key]. */
function found(v, path = '', out = []) {
  if (Array.isArray(v)) v.forEach((x, i) => found(x, path + '[' + i + ']', out));
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) { if (KEYS.has(k)) out.push([path + '.' + k, k]); found(v[k], path + '.' + k, out); }
  return out;
}
/** An answer without the keys, as plain data, for comparing what is left. */
function without(v) {
  if (Array.isArray(v)) return v.map(without);
  if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) if (!KEYS.has(k)) o[k] = without(v[k]); return o; }
  return v;
}

/* ---------------------------------------------------------------------- which screens carry them */
function namesIn(v, out = new Set()) {
  if (Array.isArray(v)) v.forEach(x => namesIn(x, out));
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) { if (LOOKS_LEFT_OUT(k)) out.add(k); namesIn(v[k], out); }
  return out;
}
test('THE SWEEP: every registered portal function that carries a left-out key for the admin is in LEFT_OUT_SCREENS, and nothing is listed that carries none', async () => {
  const carriers = new Set(), names = new Set();
  for (const fn of PORTAL_FUNCTIONS) {
    try {
      const out = await ask(fakeDb(weekBook(), { rpc: RPC }), ADMIN, fn);
      const ns = namesIn(out);
      if (ns.size) carriers.add(fn);
      ns.forEach(n => names.add(n));
    } catch (e) { /* a refusal or a missing argument: it carries nothing */ }
  }
  assert.deepEqual([...LEFT_OUT_KEYS].sort(), ['defaulterWrittenOff', 'defaulterWrittenOffN', 'wo_amt', 'wo_n', 'writtenOff', 'writtenOffN'], 'the six keys the owner\'s order is about');
  for (const n of names) assert.ok(KEYS.has(n), 'a key that says "written off" in an answer the admin is given and the scrub does not know: ' + n);
  assert.deepEqual([...carriers].sort(), [...LEFT_OUT_SCREENS].sort(),
    'the screens that carry the fields are exactly the screens the door scrubs (a new carrier is added to LEFT_OUT_SCREENS in api/_lib/portal-core.js, and a listed screen that carries nothing walks every answer for nothing)');
  for (const fn of ['dashboard', 'dashboardFull', 'weekly', 'leaderReports', 'teamProgress']) assert.ok(carriers.has(fn), fn + ' carries them: the admin\'s small print is real');
});

/* ---------------------------------------------------------------------- who is told */
test('A PERSON WHO DOES NOT HOLD THE TAB IS NEVER GIVEN A LEFT-OUT KEY, on any of the five screens; the audit is given them all', async () => {
  for (const fn of LEFT_OUT_SCREENS) {
    const staff = await ask(fakeDb(weekBook(), { rpc: RPC }), STAFF, fn);
    assert.deepEqual(found(staff), [], fn + ' as a person without the tab');
    for (const [who, user] of [['the admin', ADMIN], ['a role the tab is ticked for', TICKED], ['a view-only code', AUDITOR]]) {
      const audit = await ask(fakeDb(weekBook(), { rpc: RPC }), user, fn);
      assert.ok(found(audit).length > 0, fn + ' keeps its small print for ' + who);
    }
  }
});

test('THE FIGURES ARE THE SAME FOR EVERYBODY: only the words about what was left out go, the totals still leave the confirmed customers out (2,000,000 here)', async () => {
  /* the same teams and the same tabs on both sides, the Write-off tab the only difference: a dashboard is scoped to the teams of the person who asks */
  const book = o => fakeDb(weekBook(o), { rpc: RPC });
  const [staff, audit] = [await ask(book(), STAFF, 'weekly'), await ask(book(), TICKED, 'weekly')];
  assert.deepEqual(staff, without(audit), 'the staff\'s weekly report is the audit\'s with the keys taken out and nothing else changed');
  const none = await ask(book({ confirm: false }), STAFF, 'weekly');
  const t = staff.teams.find(x => x.team === 'KONGOWE'), t0 = none.teams.find(x => x.team === 'KONGOWE');
  assert.equal(t0.curDebt - t.curDebt, 2000000, 'the team reads 2,000,000 less for staff too: the customers stay on the lists and out of the total');
  const [lead, leadAudit] = [await ask(book(), STAFF, 'leaderReports'), await ask(book(), TICKED, 'leaderReports')];
  assert.deepEqual(lead, without(leadAudit));
  const lead0 = await ask(book({ confirm: false }), STAFF, 'leaderReports');
  assert.equal(lead0.rows.find(r => r.team === 'KONGOWE').curArrears - lead.rows.find(r => r.team === 'KONGOWE').curArrears, 2000000);
  const [dash, dashAudit] = [await ask(book(), STAFF, 'dashboardFull'), await ask(book(), TICKED, 'dashboardFull')];
  /* myPhoneRole is a DIFFERENT, unrelated per-viewer field (leaderPhoneSet, "always have a field for leaders to fill
     phone number"): STAFF's own role (GMO) maps to a Teams & Staff column and TICKED's (MANAGEMENT) does not, so the
     two legitimately differ here -- nothing to do with the write-off's own secrecy this file is about. */
  assert.equal(dash.myPhoneRole, 'gmo'); assert.equal(dashAudit.myPhoneRole, null);
  const { myPhoneRole: _1, ...dashRest } = dash, { myPhoneRole: _2, ...dashAuditRest } = without(dashAudit);
  assert.deepEqual(dashRest, dashAuditRest, 'everything else is exactly the same, the left-out keys aside');
  assert.equal(dash.cards.curArrears, dashAudit.cards.curArrears, 'the dashboard\'s Current arrears card is the same number');
  assert.ok(dash.cards.curArrears > 0 && dashAudit.cards.writtenOff && !dash.cards.writtenOff, 'and only the audit\'s card says how much was left out');
  const [small, smallAudit] = [await ask(book(), STAFF, 'teamProgress'), await ask(book(), TICKED, 'teamProgress')];
  assert.deepEqual(small, without(smallAudit));
});

test('THE KEPT ANSWER IS NEVER TOUCHED: staff asking first does not take the small print from the audit asking after (the answers are kept for everybody on the same teams)', async () => {
  const db = fakeDb(weekBook(), { rpc: RPC });
  const first = await ask(db, STAFF, 'dashboardFull');
  assert.deepEqual(found(first), []);
  const audit = await ask(db, ADMIN, 'dashboardFull');
  assert.ok(found(audit).length > 0, 'the audit still has them, from the same kept answer');
  const second = await ask(db, STAFF, 'dashboardFull');
  assert.deepEqual(found(second), [], 'and staff after the audit have none');
  const again = await ask(db, TICKED, 'dashboardFull');
  assert.ok(found(again).length > 0);
});

/* ---------------------------------------------------------------------- the scrub itself */
test('THE SCRUB MAKES A COPY ONLY WHERE IT FINDS A KEY: an answer with none comes back as the very same object, and one with some is copied, never changed', () => {
  const clean = { a: 1, rows: [{ x: 1 }, { y: [2, 3] }], n: null };
  assert.equal(scrubLeftOut_('dashboard', STAFF, clean), clean, 'nothing to take out: the same object, no copy paid for');
  const dirty = { a: 1, writtenOff: { arrears: 5 }, rows: [{ x: 1, wo_amt: 9 }, { y: 2 }], deep: { deeper: { writtenOffN: 3, keep: 4 } } };
  const before = JSON.stringify(dirty);
  const out = scrubLeftOut_('dashboard', STAFF, dirty);
  assert.notEqual(out, dirty);
  assert.equal(JSON.stringify(dirty), before, 'the original is untouched');
  assert.deepEqual(out, { a: 1, rows: [{ x: 1 }, { y: 2 }], deep: { deeper: { keep: 4 } } });
  assert.equal(out.rows[1], dirty.rows[1], 'a part with nothing in it is shared, not copied');
  assert.equal(scrubLeftOut_('dashboard', ADMIN, dirty), dirty, 'the audit is handed it whole');
  assert.equal(scrubLeftOut_('teams', STAFF, dirty), dirty, 'a screen that is not one of the five is not walked');
  for (const x of [null, undefined, 5, 'x', [], {}]) assert.equal(scrubLeftOut_('dashboard', STAFF, x), x, 'a value of any other shape passes');
  const arr = [{ wo_n: 1 }, 2];
  assert.deepEqual(scrubLeftOut_('weekly', STAFF, arr), [{}, 2]);
});

test('WHO IS THE AUDIT is decided as the tab\'s own gate decides it: the admin, a view-only code and a role the tab is ticked for; nobody else', () => {
  assert.equal(holdsWriteoff_(ADMIN), true);
  assert.equal(holdsWriteoff_({ role: 'admin', tabs: [] }), true, 'the role is read in any case, as the gate reads it');
  assert.equal(holdsWriteoff_(AUDITOR), true);
  assert.equal(holdsWriteoff_(TICKED), true);
  assert.equal(holdsWriteoff_(STAFF), false);
  assert.equal(holdsWriteoff_({ role: 'GMO', tabs: null }), false);
  assert.equal(holdsWriteoff_({ role: 'GMO' }), false);
  assert.equal(holdsWriteoff_(null), true, 'a call with no person is an internal one');
});

/* ---------------------------------------------------------------------- the customers stay where staff work them */
test('THE CONFIRMED CUSTOMERS STAY ON THE LISTS STAFF WORK, with their own arrears: only the team\'s total leaves them out ("we never omit those customers from defaulters lists so that staff deal with them forever")', async () => {
  const t = weekBook();
  t.followup_status = ['W1', 'W2', 'W3', 'X0'].map(ref => ({ ref, team: 'KONGOWE', full_name: 'CUSTOMER ' + ref, contact: '0712', arrears: ref === 'W1' ? 1000000 : ref === 'W2' ? 600000 : ref === 'W3' ? 400000 : 2700000,
    status: 'Chronic', ds: '3/12', days_elapsed: 400 }));
  const db = fakeDb(t, { rpc: RPC });
  const staff = await ask(db, { ...STAFF, tabs: [...TABS, 'followup'] }, 'followup');
  assert.deepEqual(staff.rows.map(r => r.ref).sort(), ['W1', 'W2', 'W3', 'X0'], 'the three confirmed customers are on the Defaulters Followup list');
  assert.equal(staff.rows.find(r => r.ref === 'W1').arrears, 1000000, 'owing what they owe');
  assert.equal(staff.arrears, 1000000 + 600000 + 400000 + 2700000, 'and the list adds up what the list shows');
  assert.deepEqual(found(staff), [], 'with nothing said about them');
  const audit = await ask(db, { ...TICKED, tabs: [...TICKED.tabs, 'followup'] }, 'followup');
  assert.deepEqual(audit.rows.map(r => r.ref).sort(), ['W1', 'W2', 'W3', 'X0'], 'the audit reads the same list');
  const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const { default: fs } = await import('node:fs');
  for (const f of ['api/_lib/call-core.js', 'api/_lib/notify.js', 'api/upload.js', 'api/call.js'])
    assert.ok(!/writeoff|written[- ]?off|writtenOff/i.test(strip(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'))), f + ' knows nothing of write-offs: no list the phone works leaves a customer out');
});
