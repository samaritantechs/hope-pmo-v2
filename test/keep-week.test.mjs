// LAST WEEK'S FIGURES SAVE THEMSELVES (handbook Part 318).
//   "we cant depend on [the back arrow] for last week report data bro - its should always be available"   -- the owner, 24 Dec 2026
// Until then a week was saved only when somebody opened the Weekly report for it, and a leader's stars, the helper and Best of read the saved figures as they stood.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { keepLastWeek, KEEP_WEEK_KEY } = await import('../api/_lib/portal-core.js');

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-16T09:00:00Z');       // a Wednesday: the last full week is 7-13 December
const WEEK = '2026-12-07', HOUR = 3600 * 1000;

const held = (name, from, to) => ({ team: 'KONGOWE', role: 'gmo', name, from_date: from, to_date: to, source: 'app' });
const book = (o = {}) => ({
  settings: [{ key: 'SALES_TARGET_WEEKLY', value: '100' }],
  teams: [{ team: 'KONGOWE', zone: 'DAR EAST', team_code: 'KON 1', gmo: 'ZED KILO', manager: 'MUSA MANAGER', opm: null, recovery: null, credit: null, expected: null, bike: null }],
  loans: [{ team: 'KONGOWE', principal_amt: 300, loan_amt: 300, approved_date: '2026-12-12', stage: 'disbursed' }],
  team_holders: [held('GRACE GMO', '2026-11-01', '2026-12-13'), held('ZED KILO', '2026-12-14', '9999-12-31')],
  performance_records: [],
  ...o,
});
const sales = (db, scope) => db._dump('performance_records').filter(r => r.metric === 'sales' && r.scope === scope && r.period_start === WEEK);
const claim = db => db._dump('settings').find(r => r.key === KEEP_WEEK_KEY);

test('a week nobody opened is saved by the first ask, against the target in Settings, under the leader who held the team that week', async () => {
  const db = fakeDb(book());
  assert.deepEqual(await keepLastWeek(db, NOW), { ok: true, week: WEEK, saved: true }, 'no name and no figure in the answer');
  assert.deepEqual(sales(db, 'team').map(r => [r.name, Number(r.value), Number(r.basis)]), [['KONGOWE', 300, 100]]);
  assert.deepEqual(sales(db, 'leader').map(r => r.name), ['GRACE GMO'], 'not the one who took the team over afterwards');
  assert.ok(claim(db), 'the claim is written down');
});

test('asked again it does nothing, until a few hours have passed', async () => {
  const db = fakeDb(book());
  await keepLastWeek(db, NOW);
  assert.equal((await keepLastWeek(db, NOW + HOUR)).saved, false);
  db._dump('loans').push({ team: 'KONGOWE', principal_amt: 50, loan_amt: 50, approved_date: '2026-12-13', stage: 'approved' });   // a file that came late
  assert.equal((await keepLastWeek(db, NOW + 2 * HOUR)).saved, false, 'still within the hours');
  assert.equal((await keepLastWeek(db, NOW + 4 * HOUR)).saved, true);
  assert.deepEqual(sales(db, 'team').map(r => Number(r.value)), [350], 'the late file is in, and there is one line a team, not two');
});

test('a changed sales target is taken at once', async () => {
  const db = fakeDb(book());
  await keepLastWeek(db, NOW);
  db._dump('settings').find(r => r.key === 'SALES_TARGET_WEEKLY').value = '600';
  const { noteSettingsWritten } = await import('../api/_lib/portal-core.js');
  noteSettingsWritten(db);
  assert.equal((await keepLastWeek(db, NOW + 1000)).saved, true);
  assert.deepEqual(sales(db, 'team').map(r => Number(r.basis)), [600]);
});

test('two asks at the same moment do the work once', async () => {
  const db = fakeDb(book());
  const got = await Promise.all([keepLastWeek(db, NOW), keepLastWeek(db, NOW)]);
  assert.deepEqual(got.map(g => g.saved).sort(), [false, true]);
  assert.equal(sales(db, 'team').length, 1);
});

test('a week that could not be written is tried again by the next ask', async () => {
  const db = fakeDb(book(), { missingTables: ['performance_records'] });
  const quiet = console.error; console.error = () => {};
  try {
    assert.deepEqual(await keepLastWeek(db, NOW), { ok: false, week: WEEK, saved: false });
    assert.equal(claim(db).value, '', 'the claim is given back');
    assert.equal((await keepLastWeek(db, NOW + 1000)).ok, false, 'it is tried again, not passed over for hours');
  } finally { console.error = quiet; }
});

test('it has a door of its own, asked by a nightly timer and once by the portal page; uploading and HOPE Calls know nothing of it', () => {
  const crons = JSON.parse(read('vercel.json')).crons || [];
  assert.deepEqual(crons.map(c => c.path), ['/api/keep-week']);
  assert.match(crons[0].schedule, /^\d{1,2} \d{1,2} \* \* \*$/, 'once a day: the free hosting plan refuses a deployment with anything more often');
  assert.ok(fs.existsSync(new URL('../api/keep-week.js', import.meta.url)));
  assert.equal((read('public/app.html').match(/fetch\('\/api\/keep-week'/g) || []).length, 1);
  for (const f of ['api/call.js', 'api/upload.js', 'api/ingest.js', 'api/_lib/call-core.js', 'public/call.html', 'public/upload.html']) {
    assert.ok(!/keepLastWeek|keep-week/.test(read(f)), f + ' must not do this work');
  }
});

test('no screen asks for the lock: the bonus screens and their arrows ask keep-week for nothing (handbook Part 356: only the clock locks a week)', () => {
  const dir = new URL('../public/mod/', import.meta.url);
  for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.js'))) assert.ok(!/keep-week|bonusAskLock_/.test(read('public/mod/' + f)), f);
});

test('THE RUNNING WEEK IS WRITTEN DOWN TOO (handbook Parts 368 and 369), for "this week" on the phone\'s star card: by the nightly timer and by a page\'s ask', async () => {
  const { keepWeek } = await import('../api/keep-week.js');
  const running = db => db._dump('performance_records').filter(r => r.period === 'week' && r.period_start === '2026-12-14' && r.scope === 'team');
  const withToday = () => fakeDb(book({ loans: [{ team: 'KONGOWE', principal_amt: 300, loan_amt: 300, approved_date: '2026-12-12', stage: 'disbursed' },
    { team: 'KONGOWE', principal_amt: 40, loan_amt: 40, approved_date: '2026-12-15', stage: 'disbursed' }] }));
  const page = withToday();
  assert.equal((await keepWeek(page, { headers: { 'user-agent': 'Mozilla/5.0 (Linux; Android 14)' } }, NOW)).running, true, 'the owner, 29 Dec: "we expect the current week to be live counting too"');
  assert.deepEqual(running(page).filter(r => r.metric === 'sales').map(r => [r.name, Number(r.value), Number(r.basis)]), [['KONGOWE', 40, 100]]);
  const timer = withToday();
  await keepWeek(timer, { headers: { 'user-agent': 'vercel-cron/1.0' } }, NOW);
  assert.ok(running(timer).every(r => r.recorded_at === new Date(NOW).toISOString()), 'stamped with the time it was written');
});

test('THE RUNNING WEEK IS WORKED OUT AT MOST ONCE IN TEN MINUTES FOR EVERYBODY, by one server, and a new week is worked out at once', async () => {
  const { keepRunningWeek, RUNNING_WEEK_KEY } = await import('../api/_lib/portal-core.js');
  const db = fakeDb(book({ loans: [{ team: 'KONGOWE', principal_amt: 40, loan_amt: 40, approved_date: '2026-12-15', stage: 'disbursed' }] }));
  const written = () => db._dump('performance_records').find(r => r.metric === 'sales' && r.scope === 'team' && r.period_start === '2026-12-14');
  const two = await Promise.all([keepRunningWeek(db, NOW), keepRunningWeek(db, NOW)]);
  assert.deepEqual(two.map(x => x.written).sort(), [false, true], 'two servers asked at once: one does it');
  db._dump('loans').push({ team: 'KONGOWE', principal_amt: 10, loan_amt: 10, approved_date: '2026-12-16', stage: 'disbursed' });
  assert.equal((await keepRunningWeek(db, NOW + 9 * 60000)).written, false, 'nine minutes on, nothing is asked of the books');
  assert.equal(Number(written().value), 40);
  assert.equal((await keepRunningWeek(db, NOW + 11 * 60000)).written, true);
  assert.equal(Number(written().value), 50, 'the file that came in is counted');
  assert.equal(written().recorded_at, new Date(NOW + 11 * 60000).toISOString());
  assert.ok(db._dump('settings').find(r => r.key === RUNNING_WEEK_KEY).value.startsWith('2026-12-14|'));
  assert.equal((await keepRunningWeek(db, NOW + 7 * 86400000)).written, true, 'the next week does not wait for the last one\'s ten minutes');
});

/* A read that fails at night is not written over the week (the same rule keepLastWeek keeps): the next ask tries again. */
const broken = () => { const p = new Proxy({}, { get: (_, k) => (k === 'then' ? (res, rej) => Promise.resolve({ data: null, error: { message: 'connection reset' } }).then(res, rej) : () => p) }); return p; };
test('A READ THAT FAILS AT NIGHT WRITES NOTHING OF THE RUNNING WEEK (handbook Part 368)', async () => {
  const { keepRunningWeek } = await import('../api/_lib/portal-core.js');
  const db = fakeDb(book({ loans: [{ team: 'KONGOWE', principal_amt: 40, loan_amt: 40, approved_date: '2026-12-15', stage: 'disbursed' }] }));
  const from = db.from.bind(db);
  db.from = name => (name === 'pmo_adjustments' ? broken() : from(name));      // the Iliyonasia register does not answer
  const quiet = console.error; console.error = () => {};
  try { await keepRunningWeek(db, NOW); } finally { console.error = quiet; }
  assert.deepEqual(db._dump('performance_records'), []);
});
