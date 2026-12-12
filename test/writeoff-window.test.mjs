/* THE DECK THE DASHBOARD DRAWS ON A WORKING DAY IS LEFT WITHOUT THE WRITE-OFFS TOO (handbook Part 176, addendum 1: the second reader's finding A1).

   The first build asked the database for the write-offs' cells for [this Monday, today] and the newest deck on or before today. On a weekday the shared dashboard (which the phone's
   T.DEF is built from) draws the newest deck of TODAY'S WEEKDAY, and until today's current file lands (the morning file comes at about 05:00, the day's current file at about 20:00:
   Part 136's addendum) that is LAST WEEK'S: a deck dated before this Monday, and not the newest deck, so no cell existed for it. From the morning to the evening upload, every working
   day, the phone's T.DEF and the dashboard's team rows read the arrears WITH the written-off customers; the owner had been told they read 98m.
   This is the real working-day state, which test/writeoff-totals.test.mjs never builds (its book is ONE Friday that has both decks): last week complete, this week's earlier days
   complete, and TODAY with the morning (initial) file only. The window is writeoffWindow_ in adjustments.js, the one rule every screen asks by. */
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.SUPABASE_URL = 'https://test.invalid'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
const { fakeDb } = await import('./fake-db.mjs');
const { SNAPSHOT_TOTALS_RPC, WRITEOFF_CELLS_RPC, UPLOAD_STATUS_RPC, EXPDF_RECOVERY_RPC } = await import('./snapshot-totals-rpc.mjs');
const { buildDashboard } = await import('../api/_lib/dashboard-core.js');
const { portalApi } = await import('../api/_lib/portal-core.js');
const { callApi, _clearSummaryCache } = await import('../api/_lib/call-core.js');

const ALL = { code: 'a', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'writeoff'] };
const WEEK = { MON: '2026-07-27', TUE: '2026-07-28', WED: '2026-07-29', THU: '2026-07-30', FRI: '2026-07-31' };
const LAST = { MON: '2026-07-20', TUE: '2026-07-21', WED: '2026-07-22', THU: '2026-07-23', FRI: '2026-07-24' };
const ORDER = ['MON', 'TUE', 'WED', 'THU', 'FRI'];

/** The book on `weekday` at noon East Africa time: last week complete, this week's earlier days complete, and TODAY has its
    MORNING (initial) file only, unless `todayCurrent` (the evening). The team owes 1,000: W1 900 (written off) and X1 100. */
function book(weekday, { todayCurrent = false, confirmed = true } = {}) {
  const today = WEEK[weekday], rows = [];
  const mk = (ref, type, arrears, date, wd) => rows.push({ ref, team: 'KONGOWE', arrears, snapshot_type: type, weekday: wd, snapshot_date: date,
    upload_batch: date + type, created_at: date + (type === 'initial' ? 'T02:00:00Z' : 'T17:00:00Z') });
  for (const wd of ORDER) for (const date of [LAST[wd], WEEK[wd]]) {
    if (date > today) continue;
    for (const [ref, a] of [['W1', 900], ['X1', 100]]) {
      mk(ref, 'initial', a + 10, date, wd);
      if (date !== today || todayCurrent) mk(ref, 'current', a, date, wd);
    }
  }
  return { nowMs: Date.parse(today + 'T09:00:00Z'), tables: { teams: [{ team: 'KONGOWE', zone: 'DAR CENTER', team_code: 'KON123' }], defaulter_snapshots: rows,
    repayment_snapshots: [], loans: [], received_payments: [], pmo_adjustments: [], access_codes: [], settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
    followup_status: [], followup_comments: [], call_users: [], call_logs: [], roles: [], audit_log: [], demand_notices: [], adjustments: [], writeoff_files: [],
    staff_registry: [{ id: 'ST001/2026', name: 'JUMA ISSA', phone: '0712999999', status: 'Active', role: 'Field Officer - KONGOWE' }],
    writeoff_cases: confirmed ? [{ ref: 'W1', team: 'KONGOWE', reasons: [1], confirmed_at: '2026-07-20T08:00:00Z' }] : [] } };
}
const RPCS = { ...SNAPSHOT_TOTALS_RPC, ...WRITEOFF_CELLS_RPC, ...UPLOAD_STATUS_RPC, ...EXPDF_RECOVERY_RPC };
const withClock = async (nowMs, f) => { const real = Date.now; Date.now = () => nowMs; try { return await f(); } finally { Date.now = real; } };

for (const weekday of ORDER) {
  test(`${weekday} DAYTIME, no current file dated today yet: the deck the dashboard draws still leaves the confirmed write-off out (shared dashboard)`, async () => {
    const { nowMs, tables } = book(weekday);
    const d = await withClock(nowMs, () => buildDashboard(fakeDb(tables, { rpc: RPCS }), ALL, nowMs));
    const dl = d.totals.defaulterLatest;
    assert.equal(dl.isToday, false, 'the premise: the deck drawn is not today\'s');
    assert.equal(dl.arrears, 100, `${weekday}: T.DEF's own figure leaves W1's 900 out (it reads ${dl.arrears} from the deck of ${dl.date})`);
    assert.equal(dl.customers, 1);
    assert.deepEqual(dl.writtenOff, { arrears: 900, customers: 1 });
    const t = d.teams.find(x => x.team === 'KONGOWE');
    assert.equal(t.defaulterArrears, 100); assert.equal(t.defaulterCustomers, 1);
  });
}

test('WED DAYTIME: the PHONE\'s T.DEF through the real call dispatch reads what it reads after the evening upload, and the portal asks for the cells ONCE', async () => {
  _clearSummaryCache();
  const { nowMs, tables } = book('WED');
  const db = fakeDb(tables, { rpc: RPCS });
  await callApi(db, 'api_callRegister', ['dev-1', 'JUMA ISSA', '', '', '0712999999', 'KON123', 'ST001/2026'], nowMs);
  const s = await withClock(nowMs, () => callApi(db, 'api_callDailySummary', ['dev-1'], nowMs));
  assert.equal(s.totalDef.isToday, false);
  assert.equal(s.totalDef.num, 100, 'T.DEF on the phone, working hours: ' + JSON.stringify(s.totalDef));
  assert.equal(s.totalDef.customers, 1);
  // and the portal's dashboard still makes ONE read of the function (the speed rows count on it)
  const db2 = fakeDb(book('WED').tables, { rpc: RPCS }); const asked = [];
  const orig = db2.rpc.bind(db2); db2.rpc = (n, a) => { if (n === 'writeoff_cells') asked.push([a.p_from, a.p_to]); return orig(n, a); };
  await withClock(nowMs, () => portalApi(db2, ALL, 'dashboardFull', {}, nowMs));
  assert.equal(asked.length, 1, 'the dashboard\'s two readers share one read of writeoff_cells: ' + JSON.stringify(asked));
});
