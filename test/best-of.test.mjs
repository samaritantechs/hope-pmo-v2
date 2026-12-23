// BEST OF: THE MONTH AND THE YEAR ARE REAL TOTALS (handbook Part 310). The record used to write the week being opened as the month and the year as well, so each showed the last
// week anybody opened. Now they are the Annual report's own figures, with whoever held each team then; the week is still what was recorded at the time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';
import { SNAPSHOT_TOTALS_RPC, LOAN_MONTH_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');

const NOW = Date.parse('2026-12-16T09:00:00Z');       // a Wednesday in December: October and November are finished, December is running
const ADMIN = { code: 'A', name: 'ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'perf', 'annual'] };
const READER = { code: 'P', name: 'PERF READER', role: 'PERF CLERK', teams: ['KONGOWE'], tabs: ['perf'] };

const T = (team, o = {}) => ({ team, gmo: 'GEE MO', manager: null, recovery: null, opm: null, credit: null, expected: null, bike: null, collection: null, legal: null, ...o });
const SALE = (team, amt, day) => ({ id: team + day, team, stage: 'approved', principal_amt: amt, loan_amt: amt, approved_date: day, track_no: '1' });
const STAMP = (team, ym, expected, collected, recovered) => ({ team, ym, source: 'sheet', expected, collected, uncollected: expected - collected, ecol_pct: null, recovered });
const HELD = (name, from, to) => ({ team: 'KONGOWE', role: 'gmo', name, from_date: from, to_date: to, source: 'app' });
/* The old, wrong month and year rows: what the record held when the last week opened stood for the whole period. */
const OLD = (period, period_start) => ({ period, period_start, metric: 'sales', scope: 'team', name: 'KONGOWE', position: null, value: 1, basis: 100, pct: 1, recorded_at: '2026-12-14T07:00:00Z' });

const book = (o = {}) => ({
  settings: [{ key: 'SALES_TARGET_WEEKLY', value: '100' }, { key: 'ANNUAL_HOLDERS_LOADED', value: 'test' }],
  teams: [T('KONGOWE', { manager: 'MAN A', recovery: 'REC A' }), T('MBEZI', { manager: 'MAN B' })],
  loans: [SALE('KONGOWE', 300, '2026-11-03'), SALE('KONGOWE', 50, '2026-11-18'), SALE('MBEZI', 200, '2026-11-10'), SALE('KONGOWE', 40, '2026-12-02')],
  team_months: [STAMP('KONGOWE', '2026-10', 1000, 900, 50), STAMP('MBEZI', '2026-10', 500, 250, 25)],
  team_holders: [HELD('OLD GMO', '2026-01-01', '2026-11-30'), HELD('GEE MO', '2026-12-01', '9999-12-31')],
  performance_records: [OLD('month', '2026-11-01'), OLD('year', '2026-01-01')],
  access_codes: [], roles: [], pmo_adjustments: [], repayment_snapshots: [], defaulter_snapshots: [],
  ...o,
});
const dbOf = (tables = book(), o = {}) => fakeDb(tables, { rpc: { ...SNAPSHOT_TOTALS_RPC, ...LOAN_MONTH_RPC }, ...o });   // the database's totals functions, as production has them
const ask = (db, period, user = ADMIN, extra = {}) => portalApi(db, user, 'perfHistory', { period, ...extra }, NOW);
const row = (r, start, metric, scope, name) => r.rows.find(x => x.period_start === start && x.metric === metric && x.scope === scope && x.name === name);
const figures = x => x && [x.value, x.basis, x.pct];

test('A MONTH IS THE WHOLE MONTH: every sale of it, over the month\'s target, not the last week opened; collection and recovery over their own', async () => {
  const r = await ask(dbOf(), 'month');
  assert.equal(r.books, true);
  assert.equal(r.note, null);
  assert.deepEqual(r.periods, ['2026-12-01', '2026-11-01', '2026-10-01']);
  assert.deepEqual(figures(row(r, '2026-11-01', 'sales', 'team', 'KONGOWE')), [350, 400, 87.5], 'both weeks of November, over 4 x the weekly target');
  assert.deepEqual(figures(row(r, '2026-11-01', 'sales', 'team', 'MBEZI')), [200, 400, 50]);
  assert.deepEqual(figures(row(r, '2026-10-01', 'collection', 'team', 'KONGOWE')), [900, 1000, 90]);
  assert.deepEqual(figures(row(r, '2026-10-01', 'recovery', 'team', 'MBEZI')), [25, 250, 10]);
  assert.deepEqual(figures(row(r, '2026-10-01', 'collection', 'leader', 'MAN A')), [900, null, 90]);
  assert.deepEqual(figures(row(r, '2026-10-01', 'recovery', 'leader', 'REC A')), [50, null, 50]);
  assert.ok(r.rows.every(x => x.value !== 1 && x.recorded_at === null), 'nothing comes from the old stored month rows');
  const nov = r.rows.filter(x => x.period_start === '2026-11-01' && x.metric === 'sales' && x.scope === 'team').map(x => x.name);
  assert.deepEqual(nov, ['KONGOWE', 'MBEZI'], 'best first');
});

test('A FINISHED MONTH IS ITS LEADERS\' OF THAT MONTH: a change on 1 December leaves November to the one who held the team; the running month is today\'s', async () => {
  const r = await ask(dbOf(), 'month');
  assert.deepEqual(figures(row(r, '2026-11-01', 'sales', 'leader', 'OLD GMO')), [350, null, 87.5]);
  assert.deepEqual(figures(row(r, '2026-11-01', 'sales', 'leader', 'GEE MO')), [200, null, 50], 'only the team they led then');
  assert.deepEqual(figures(row(r, '2026-12-01', 'sales', 'leader', 'GEE MO')), [40, null, 10]);
  assert.equal(row(r, '2026-12-01', 'sales', 'leader', 'OLD GMO'), undefined);
  assert.equal(row(r, '2026-11-01', 'sales', 'leader', 'GEE MO').position, 'GMO');
});

test('A YEAR IS THE WHOLE YEAR, AS THE ANNUAL REPORT HAS IT: the money of every month added up, the % the average of the months', async () => {
  const db = dbOf();
  const r = await ask(db, 'year');
  assert.deepEqual(r.periods, ['2026-01-01']);
  assert.deepEqual(figures(row(r, '2026-01-01', 'sales', 'team', 'KONGOWE')), [390, null, 32.5], 'October 0, November 87.5, December 10');
  assert.deepEqual(figures(row(r, '2026-01-01', 'collection', 'team', 'KONGOWE')), [900, null, 90]);
  assert.deepEqual(figures(row(r, '2026-01-01', 'sales', 'leader', 'OLD GMO')), [350, null, 43.8], 'the two months they led it');
  assert.deepEqual(figures(row(r, '2026-01-01', 'sales', 'leader', 'GEE MO')), [240, null, 20], 'MBEZI in October and November, KONGOWE in December');
  const annual = await portalApi(db, ADMIN, 'annual', { year: 2026 }, NOW);
  const kong = annual.teams.find(t => t.team === 'KONGOWE');
  assert.equal(row(r, '2026-01-01', 'sales', 'team', 'KONGOWE').pct, kong.salesPct, 'the same figure the Annual Rep tab shows');
});

test('THE METRIC AND SCOPE CHOICES STILL CUT THE LIST, and a code holding the tab reads the whole company, as the weekly record does', async () => {
  const r = await ask(dbOf(), 'month', READER, { metric: 'sales', scope: 'team' });
  assert.ok(r.rows.length > 0 && r.rows.every(x => x.metric === 'sales' && x.scope === 'team'));
  assert.ok(row(r, '2026-11-01', 'sales', 'team', 'MBEZI'), 'not only the code\'s own team');
});

test('WITHOUT THE RECORD OF WHO HELD EACH TEAM the month is still added up, and the screen says past months name today\'s leaders', async () => {
  const r = await ask(dbOf(book(), { missingTables: ['team_holders'] }), 'month');
  assert.match(r.note, /team_holders/);
  assert.deepEqual(figures(row(r, '2026-11-01', 'sales', 'leader', 'GEE MO')), [550, null, 68.8]);
});

test('THE WEEKLY REPORT WRITES THE WEEK ONLY, and the week view reads it as before', async () => {
  const db = dbOf(book({ performance_records: [] }));
  await portalApi(db, ADMIN, 'weekly', { weekOf: '2026-11-16' }, NOW);
  const written = db._dump('performance_records');
  assert.ok(written.length > 0);
  assert.deepEqual([...new Set(written.map(x => x.period))], ['week']);
  const r = await ask(db, 'week');
  assert.equal(r.books, undefined);
  assert.ok(r.rows.some(x => x.period_start === '2026-11-16' && x.name === 'KONGOWE' && x.value === 50));
});

test('READING BEST OF NEVER LOADS THE OLD WORKBOOKS\' NAMES, whoever asks: only the Annual Rep tab does that', async () => {
  const fresh = () => dbOf(book({ settings: [{ key: 'SALES_TARGET_WEEKLY', value: '100' }], team_holders: [] }));      // nothing loaded yet
  const db = fresh();
  await ask(db, 'month');
  await ask(db, 'year');
  assert.deepEqual(db._dump('team_holders'), []);
  assert.ok(!db._dump('settings').some(r => r.key === 'ANNUAL_HOLDERS_LOADED'));
  const direct = fresh();                                                                                                 // the same admin on Annual Rep does load them
  await portalApi(direct, ADMIN, 'annual', { year: 2026 }, NOW);
  assert.ok(direct._dump('settings').some(r => r.key === 'ANNUAL_HOLDERS_LOADED'));
  assert.ok(direct._dump('team_holders').length > 0);
});

