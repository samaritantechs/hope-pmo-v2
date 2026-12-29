/* THE MONDAY LOCK (handbook Part 352). The owner, 29 Dec 2026:
     "we'll have to always hardcore last week performances every Monday at day turn so that reports are viewed in the morning" ... "Yes Monday lock"
   What is held: a finished week's bonus figures are kept as they stood (bonus_weeks, db/RUN-ME-138) from 4:00 East Africa time on Monday by the nightly job (Part 356: ONLY THE CLOCK LOCKS; a change locks first only a week whose hour has passed); a locked week never moves with the levels,
   the weights, a benchmark or the sales target; the blacklist and "paid" stay live; only an admin locks last week again; without the table nothing changes. Every name below is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi, lockDueWeeks, lockOnAsk, keepLastWeek, BONUS_LOCK_HOUR } = await import('../api/_lib/portal-core.js');
const { AUDITED } = await import('../api/_lib/audit.js');
const { keepWeek } = await import('../api/keep-week.js');

const WEEK = '2026-12-07', OLDER = '2026-11-30';
const MONDAY_EARLY = Date.parse('2026-12-14T00:00:00Z');       // Monday 03:00 East Africa time
const MONDAY_LATE = Date.parse('2026-12-14T02:00:00Z');        // Monday 05:00
const WED = Date.parse('2026-12-16T09:00:00Z');
const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings'], allTabs: true };
const FINANCE = { code: 'FIN', name: 'THE FINANCE MANAGER', role: 'MANAGEMENT', teams: null, tabs: ['accomrep', 'pointsrep'] };

const T = (team, o = {}) => ({ team, zone: 'DAR EAST', team_code: team.slice(0, 3) + ' 1', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, ...o });
const PM = (metric, name, value, week = WEEK, at = '2026-12-13T22:00:00.000Z') => ({ period: 'week', period_start: week, metric, scope: 'team', name, value, basis: 100, pct: null, recorded_at: at });
const BR = (name, team, o = {}) => ({ name, team, dials: 10, calls: 5, duration: 600, otherDuration: 0, portfolio: 8, nonPortfolio: 2, connected: 5, customers: 5, pfDials: 9, pfCalls: 5, ...o });
const BENCH = { GMO: { sales: 90, collection: 90, recovery: 90, amount: 50000 }, MANAGER: { sales: 90, collection: 90, recovery: 90, amount: 40000 } };
const LADDER = [{ level: 'BRONZE', min: 50, bonus: 5000 }, { level: 'SILVER', min: 100, bonus: 9000 }, { level: 'GOLD', min: 200, bonus: 12000 }, { level: 'TITANIUM', min: 250, bonus: 20000 }];
const TRIPLE = LADDER.map(l => ({ ...l, bonus: l.bonus * 3 }));
const BOARD = [BR('GRACE GMO', 'KONGOWE', { pfCalls: 12 }), BR('ASHA OFFICER', 'KONGOWE', { pfCalls: 60, pfDials: 70 })];

/** THE FILES BEHIND LAST WEEK (the lock works last week out from them, handbook Part 352 addendum 2): for KONGOWE, sales, collection and recovery all 90%. */
const DAYS = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'];
const RAW = {
  settings: [{ key: 'SALES_TARGET_WEEKLY', value: '100000000' }],
  repayment_snapshots: DAYS.flatMap((d, i) => [['A', 900000, 0, 'PAID'], ['B', 100000, 100000, 'UNPAID']].map(([ref, payment_expected, arrears, todays_status]) =>
    ({ id: 'e' + i + ref, ref, team: 'KONGOWE', snapshot_date: d, snapshot_type: 'today', weekday: ['MON', 'TUE', 'WED', 'THU', 'FRI'][i], payment_expected, arrears, todays_status, upload_batch: 'b' + i, created_at: d + 'T10:00:00Z' }))),
  loans: [{ id: 'l1', team: 'KONGOWE', principal_amt: 90000000, loan_amt: 90000000, approved_date: '2026-12-09', stage: 'disbursed' }],
};
const standing = (_s, a) => a.p_from.flatMap((from, i) => (DAYS.includes(from) ? [{ from_date: from, as_of: a.p_to[i], team: 'KONGOWE', initial: 100000, current: 10000, recovered: 90000 }] : []));
const good = (team, week) => [PM('sales', team, 90, week), PM('collection', team, 90, week), PM('recovery', team, 90, week)];
/* NOTHING LOCKS UNTIL THE OWNER'S FINAL WORD (handbook Parts 365 and 367): these tests of the lock run as after it (POINTS_LOCK_FROM and ACCOM_LOCK_FROM before the oldest week here); the tests of the
   open weeks, at the end, run as the system stands, with no such rows. */
const FINAL = { key: 'POINTS_LOCK_FROM', value: '2026-11-30' };
const ACCOM_FINAL = { key: 'ACCOM_LOCK_FROM', value: '2026-11-30' };
const OPEN_SETTINGS = [{ key: 'ACCOMMODATION_BENCHMARKS', value: JSON.stringify(BENCH) }, { key: 'POINTS_LADDERS', value: JSON.stringify({ '*': LADDER }) }, ...RAW.settings];
const book = (over = {}) => ({
  settings: [...OPEN_SETTINGS, FINAL, ACCOM_FINAL],
  repayment_snapshots: RAW.repayment_snapshots.map(r => ({ ...r })), loans: RAW.loans.map(r => ({ ...r })),
  accommodation_payouts: [], points_payouts: [], points_call_weeks: [], bonus_weeks: [],
  teams: [T('KONGOWE', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' })],
  access_codes: [], staff_registry: [], audit_log: [], checklist_entries: [], followup_photos: [],
  performance_records: [...good('KONGOWE', WEEK), ...good('KONGOWE', OLDER)],
  call_users: [{ name: 'ASHA OFFICER', role: 'FIELD OFFICER' }],
  ...over,
});
const mkdb = (over, opts = {}) => fakeDb(book(over), { rpc: { call_board_rollup: () => ({ w: BOARD, t: [], min: 5, pf: true }), recovery_standing: standing }, ...opts });
const report = (db, now = WED, week = WEEK) => portalApi(db, FINANCE, 'pointsReport', { weekOf: week }, now);
const accom = (db, now = WED, week = WEEK) => portalApi(db, FINANCE, 'accommodationReport', { weekOf: week }, now);
const byName = r => Object.fromEntries(r.rows.map(x => [x.name, x]));
const ladder = (db, levels, now = WED) => portalApi(db, ADMIN, 'pointsConfigSave', { what: 'ladder', role: '*', levels }, now);
const bench = (db, role, b, now = WED) => portalApi(db, ADMIN, 'accommodationBenchSave', { role, bench: b }, now);
const kept = db => db._dump('bonus_weeks').map(r => r.week_start + ' ' + r.kind).sort();

test('FOUR O\'CLOCK ON MONDAY: before it last week waits (the week before is locked), from it both reports are kept, and the lock is by the system', async () => {
  assert.equal(BONUS_LOCK_HOUR, 4);
  const db = mkdb();
  const before = await report(db, MONDAY_EARLY);
  assert.deepEqual([before.lock.state, before.weekOf], ['waiting', WEEK]);
  assert.equal((await accom(db, MONDAY_EARLY)).lock.state, 'waiting');
  const first = await lockDueWeeks(db, MONDAY_EARLY);
  assert.deepEqual(first.locked.sort(), [OLDER + ' accom', OLDER + ' points'], 'the week before last is past its hour; last week is not');
  const second = await lockDueWeeks(db, MONDAY_LATE);
  assert.deepEqual(second.locked.sort(), [WEEK + ' accom', WEEK + ' points']);
  assert.deepEqual(kept(db), [OLDER + ' accom', OLDER + ' points', WEEK + ' accom', WEEK + ' points']);
  const after = await report(db);
  assert.deepEqual([after.lock.state, after.lock.by], ['locked', 'auto']);
  assert.equal((await accom(db)).lock.state, 'locked');
  assert.deepEqual((await lockDueWeeks(db, WED)).locked, [], 'the first lock of a week stands');
});

test('A LOCKED WEEK NEVER MOVES: new levels, weights, benchmarks and sales target change the running week and nothing of a locked one', async () => {
  const db = mkdb();
  await lockDueWeeks(db, MONDAY_LATE);
  const was = byName(await report(db))['ASHA OFFICER'];
  assert.deepEqual([was.level, was.amount], ['BRONZE', 5000]);
  await ladder(db, TRIPLE);
  await portalApi(db, ADMIN, 'pointsConfigSave', { what: 'weights', weights: { calls: 9, performance: 0, perfCap: 150, checklist: 4, checklistLate: 2, followup: 10, followupPaid: 0 } }, WED);
  await bench(db, 'GMO', { sales: 100, collection: 100, recovery: 100, amount: 1 });
  await portalApi(db, ADMIN, 'settingSet', { key: 'SALES_TARGET_WEEKLY', value: '1' }, WED);
  const now = byName(await report(db))['ASHA OFFICER'];
  assert.deepEqual([now.total, now.level, now.amount], [was.total, 'BRONZE', 5000]);
  const acc = byName(await accom(db));
  assert.deepEqual([acc['GRACE GMO'].met, acc['GRACE GMO'].amount], [true, 50000]);
  // the running week is worked out live, with the new levels
  const running = byName(await portalApi(db, FINANCE, 'pointsReport', { weekOf: '2026-12-14' }, WED));
  assert.equal(running['ASHA OFFICER'].total, 540);
});

test('ONLY THE CLOCK LOCKS: a change before four on Monday locks nothing of last week; after four, a change first locks a week the job has not locked', async () => {
  const early = mkdb();
  await ladder(early, TRIPLE, MONDAY_EARLY);
  assert.deepEqual(kept(early), [OLDER + ' accom', OLDER + ' points'], 'the week before is long past its hour; last week waits for the clock, whatever is changed');
  const db = mkdb();
  await ladder(db, TRIPLE, MONDAY_LATE);
  assert.ok(kept(db).includes(WEEK + ' points'), 'locked before the ladder changed');
  assert.equal(byName(await report(db))['ASHA OFFICER'].amount, 5000);
  // a plain settings row that moves a finished week locks it first as well
  const other = mkdb();
  await portalApi(other, ADMIN, 'settingSet', { key: 'CALL_MIN_SECS', value: '60' }, MONDAY_LATE);
  assert.deepEqual(kept(other), [OLDER + ' accom', OLDER + ' points', WEEK + ' accom', WEEK + ' points']);
  // and one that moves nothing does not
  const third = mkdb();
  await portalApi(third, ADMIN, 'settingSet', { key: 'PRESENT_SECONDS', value: '45' }, MONDAY_LATE);
  assert.deepEqual(kept(third), []);
});

test('THE BLACKLIST AND "PAID" STAY LIVE ON A LOCKED WEEK, and what is marked paid is what was locked', async () => {
  const db = mkdb();
  await lockDueWeeks(db, MONDAY_LATE);
  await ladder(db, TRIPLE);
  await portalApi(db, ADMIN, 'pointsConfigSave', { what: 'blacklist', list: 'ASHA OFFICER | away' }, WED);
  let asha = byName(await report(db))['ASHA OFFICER'];
  assert.deepEqual([asha.status, asha.amount, asha.level, asha.blacklisted], ['blacklisted', null, null, true]);
  await assert.rejects(portalApi(db, FINANCE, 'pointsMarkPaid', { weekOf: WEEK, role: 'FIELD OFFICER', name: 'ASHA OFFICER' }, WED), /blacklist/);
  await portalApi(db, ADMIN, 'pointsConfigClear', { what: 'blacklist' }, WED);
  asha = byName(await report(db))['ASHA OFFICER'];
  assert.deepEqual([asha.level, asha.amount], ['BRONZE', 5000]);
  const done = await portalApi(db, FINANCE, 'pointsMarkPaid', { weekOf: WEEK, role: 'FIELD OFFICER', name: 'ASHA OFFICER' }, WED);
  assert.equal(done.amount, 5000, 'the locked figure, not the new ladder\'s 15,000');
  assert.equal((await report(db)).kpis.paid, 1);
});

test('LOCK AGAIN is the admin\'s alone, for last week alone, and takes the figures and levels of now', async () => {
  assert.ok(AUDITED.has ? AUDITED.has('bonusLockAgain') : AUDITED.includes('bonusLockAgain'), 'a view-only code is refused at the door');
  const db = mkdb();
  await lockDueWeeks(db, MONDAY_LATE);
  await ladder(db, TRIPLE);
  await assert.rejects(portalApi(db, FINANCE, 'bonusLockAgain', { weekOf: WEEK }, WED), /admin|Admin|msimamizi|not open/i);
  await assert.rejects(portalApi(db, ADMIN, 'bonusLockAgain', { weekOf: OLDER }, WED), /Only last week can be locked again/);
  const r = await portalApi(db, ADMIN, 'bonusLockAgain', { weekOf: WEEK }, WED);
  assert.deepEqual(r.locked, ['points', 'accom']);
  const after = await report(db);
  assert.deepEqual([after.lock.state, after.lock.by], ['locked', 'THE ADMIN']);
  assert.equal(byName(after)['ASHA OFFICER'].amount, 15000);
});

test('WITHOUT THE TABLE (db/RUN-ME-138 not run) every screen works as it did: nothing is locked, a change goes through and "Lock again" names the file', async () => {
  const db = mkdb({}, { missingTables: ['bonus_weeks'] });
  const r = await report(db);
  assert.deepEqual([r.lock.state, r.lock.file], ['unready', 'db/RUN-ME-138-bonus-week-lock.sql']);
  assert.deepEqual(await lockDueWeeks(db, WED), { ok: true, locked: [] });
  await ladder(db, TRIPLE);
  assert.equal(byName(await report(db))['ASHA OFFICER'].amount, 15000, 'read live, as before');
  await assert.rejects(portalApi(db, ADMIN, 'bonusLockAgain', { weekOf: WEEK }, WED), /RUN-ME-138/);
});

test('A SOURCE THAT DID NOT ANSWER IS NOT LOCKED: the calls are waited for, and a change is refused until the week can be kept', async () => {
  const deaf = () => fakeDb(book(), { rpc: { call_board_rollup: null } });
  const db = deaf();
  const r = await lockDueWeeks(db, MONDAY_LATE);
  assert.equal(r.ok, false);
  assert.deepEqual(r.locked.sort(), [OLDER + ' accom', OLDER + ' points', WEEK + ' accom'], 'the week before last has no calls left to wait for; last week\'s points wait for them');
  await assert.rejects(ladder(db, TRIPLE, MONDAY_LATE), /could not all be read/);
  assert.equal(db._dump('settings').find(s => s.key === 'POINTS_LADDERS').value, JSON.stringify({ '*': LADDER }), 'nothing was changed');
  // with the night's kept calls on file: the lock that runs by itself waits for the log, a change that must not wait takes the kept calls
  const night = fakeDb(book({ points_call_weeks: [{ week_start: WEEK, name: 'ASHA OFFICER', team: 'KONGOWE', pf_calls: 55, pf_dials: 60, talk_secs: 100 }] }), { rpc: { call_board_rollup: null } });
  const auto = await lockDueWeeks(night, MONDAY_LATE);
  assert.deepEqual(auto.locked.filter(x => x.startsWith(WEEK)), [WEEK + ' accom']);
  await ladder(night, TRIPLE, MONDAY_LATE);
  const locked = await report(night);
  assert.equal(locked.lock.state, 'locked');
  assert.equal(byName(locked)['ASHA OFFICER'].total, 55);
});

test('THE CALLS A PHONE SENT THIS MORNING ARE IN THE LOCK: the log is read while it holds the week, not the night\'s kept row', async () => {
  const db = mkdb({ points_call_weeks: [{ week_start: WEEK, name: 'ASHA OFFICER', team: 'KONGOWE', pf_calls: 55, pf_dials: 60, talk_secs: 100 }] });
  assert.equal(byName(await report(db))['ASHA OFFICER'].total, 55, 'before the lock the screen reads the kept row');
  await lockDueWeeks(db, MONDAY_LATE);
  assert.equal(byName(await report(db))['ASHA OFFICER'].total, 60);
});

test('NOTHING TO LOCK UNTIL THERE IS SOMETHING TO JUDGE BY: no ladder and no benchmark, no lock; one set later judges the week', async () => {
  const db = mkdb({ settings: [{ ...ACCOM_FINAL }] });
  assert.deepEqual(await lockDueWeeks(db, MONDAY_LATE), { ok: true, locked: [] });
  await bench(db, 'GMO', BENCH.GMO);
  assert.deepEqual(kept(db), [], 'a book with no benchmark yet locks nothing when the first one is saved');
  assert.deepEqual((await lockDueWeeks(db, WED)).locked.sort(), [OLDER + ' accom', WEEK + ' accom']);
});

test('A LEADER\'S OWN TAB SAYS WHAT FINANCE\'S LIST SAYS, and the portal\'s quiet door locks without saying who', async () => {
  const db = mkdb();
  const LEADER = { code: 'GD', name: 'GRACE GMO', role: 'GMO', teams: ['KONGOWE'], tabs: ['accom'] };
  const answer = await lockOnAsk(db, MONDAY_LATE);
  assert.deepEqual(answer, { ok: true, locked: 4 });
  assert.deepEqual(await lockOnAsk(db, MONDAY_LATE + 60000), { ok: true, locked: 0 });
  await bench(db, 'GMO', { sales: 100, collection: 100, recovery: 100, amount: 1 });
  const mine = await portalApi(db, LEADER, 'accommodationMine', {}, WED);
  assert.deepEqual([mine.enrolled, mine.met, mine.locked], [true, true, true]);
});

test('ONLY THE TIMER LOCKS (Part 356): a page\'s ask, or anything that is not the timer, keeps the record and locks nothing; the timer\'s own ask locks', async () => {
  for (const req of [{ headers: { 'user-agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36' } }, { headers: {} }, {}]) {
    const page = mkdb();
    assert.equal((await keepWeek(page, req, MONDAY_LATE)).locked, 0);
    assert.deepEqual(kept(page), []);
  }
  const timer = mkdb();
  assert.equal((await keepWeek(timer, { headers: { 'user-agent': 'vercel-cron/1.0' } }, MONDAY_LATE)).locked, 4);
  assert.deepEqual(kept(timer), [OLDER + ' accom', OLDER + ' points', WEEK + ' accom', WEEK + ' points']);
});

test('THE NIGHTLY JOB RUNS IN THE LOCK\'S HOUR, so Monday\'s lock is made with nobody at a screen', async () => {
  const [{ path, schedule }] = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')).crons;
  const [minute, hourUtc] = schedule.split(' ').map(Number);
  assert.equal(path, '/api/keep-week');
  assert.equal(hourUtc, BONUS_LOCK_HOUR - 3, 'the schedule is in UTC, the lock hour in East Africa time (the free plan runs it anywhere within that hour)');
  const ran = Date.parse('2026-12-14T00:00:00Z') + (hourUtc * 60 + minute) * 60000;      // the job's own minute on Monday 14 December
  const db = mkdb();
  assert.deepEqual(await lockOnAsk(db, ran), { ok: true, locked: 4 });
  assert.ok(kept(db).includes(WEEK + ' points') && kept(db).includes(WEEK + ' accom'), 'the week that ended last night is locked');
});

/* WHAT THE REVIEW OF 29 DEC FOUND (handbook Part 352, addendum 2): a figure is never locked or kept from a read that failed, the busy database is not a missing table,
   last week is worked out from the book at its first lock, an unchanged setting locks nothing early, and a locked week is read as locked everywhere. */
const BUSY = { code: 'PGRST002', message: 'Could not query the database for the schema cache. Retrying.' };
const SLOW = { code: '57014', message: 'canceling statement due to statement timeout' };
/** Every read of `table` answers with `error`. */
function failing(db, table, error) {
  const from = db.from.bind(db);
  db.from = name => { const q = from(name); if (name === table) q.rejectWith = error; return q; };
  return db;
}

test('A BUSY DATABASE IS NOT A TABLE THAT IS NOT THERE: with performance, the checklist or the lock table answering "schema cache, retrying", nothing is locked and a change is refused', async () => {
  for (const table of ['performance_records', 'checklist_entries']) {
    const db = failing(mkdb(), table, BUSY);
    assert.equal((await lockDueWeeks(db, MONDAY_LATE)).ok, false, table);
    assert.ok(!kept(db).includes(table === 'performance_records' ? OLDER + ' points' : WEEK + ' points'), table + ': ' + kept(db).join(', '));
  }
  const db = failing(mkdb(), 'bonus_weeks', BUSY);
  await assert.rejects(ladder(db, TRIPLE, MONDAY_EARLY), /could not all be read|hazikusomeka/i);
  assert.equal(db._dump('settings').find(r => r.key === 'POINTS_LADDERS').value, JSON.stringify({ '*': LADDER }), 'the ladder is as it was');
});

test('NOTHING IS LOCKED FROM A STAND-IN: the Iliyonasia register, the uploaded summaries or the recovery rule failing leave last week unlocked and the Monday record unwritten', async () => {
  const cases = {
    register: () => failing(mkdb(), 'pmo_adjustments', SLOW),
    summaries: () => failing(mkdb(), 'snapshot_summaries', SLOW),
    recovery: () => mkdb({}, { rpc: { call_board_rollup: () => ({ w: BOARD, t: [], min: 5, pf: true }), recovery_standing: () => { throw Object.assign(new Error(SLOW.message), SLOW); } } }),
  };
  for (const [name, make] of Object.entries(cases)) {
    const db = make();
    const r = await lockDueWeeks(db, MONDAY_LATE);
    assert.equal(r.ok, false, name);
    assert.deepEqual(kept(db).filter(k => k.startsWith(WEEK)), [], name + ': last week is not locked');
    const again = make();
    assert.equal((await keepLastWeek(again, MONDAY_LATE)).saved, false, name + ': the record is not written either');
    assert.equal(again._dump('performance_records').filter(x => x.recorded_at === new Date(MONDAY_LATE).toISOString()).length, 0, name);
  }
});

test('THE FIRST LOCK OF LAST WEEK IS WORKED OUT FROM THE BOOK: a record saved before the week\'s last loans came in does not stand for it', async () => {
  const db = mkdb({ performance_records: [PM('sales', 'KONGOWE', 50, WEEK, '2026-12-14T01:00:00.000Z'), PM('collection', 'KONGOWE', 90), PM('recovery', 'KONGOWE', 90), ...good('KONGOWE', OLDER)] });
  await lockDueWeeks(db, MONDAY_LATE);
  const acc = byName(await accom(db));
  assert.deepEqual([acc['GRACE GMO'].sales, acc['GRACE GMO'].met], [90, true]);
});

test('A SETTINGS SAVE THAT CHANGES NOTHING LOCKS NOTHING EARLY: the Sales targets card saves every box', async () => {
  const db = mkdb();
  await portalApi(db, ADMIN, 'settingSet', { key: 'SALES_TARGET_WEEKLY', value: '100000000' }, MONDAY_EARLY);
  assert.deepEqual(kept(db), []);
  await portalApi(db, ADMIN, 'settingSet', { key: 'SALES_TARGET_WEEKLY', value: '90000000' }, MONDAY_LATE);
  assert.ok(kept(db).includes(WEEK + ' accom'), 'a change locks a week that is due first');
});

test('A LOCKED WEEK IS READ AS LOCKED: a leader whose code spells the name shorter gets the locked row, one not on it is told so, and the watch keeps the locked points', async () => {
  const db = mkdb();
  await lockDueWeeks(db, MONDAY_LATE);
  await bench(db, 'MANAGER', { sales: 99, collection: 99, recovery: 99, amount: 70000 });
  const mine = user => portalApi(db, { code: 'M1', tabs: ['accom'], ...user }, 'accommodationMine', {}, WED);
  const short = await mine({ name: 'MUSA', role: 'MANAGER', teams: ['KONGOWE'] });
  assert.deepEqual([short.locked, short.met, short.bench.amount], [true, true, 40000]);
  const other = await mine({ name: 'SOMEBODY ELSE', role: 'MANAGER', teams: null });
  assert.deepEqual([other.locked, other.lockedOut, other.met], [true, true, null]);
  const before = await portalApi(db, ADMIN, 'hopeAdminWatch', {}, WED);
  await portalApi(db, ADMIN, 'pointsConfigSave', { what: 'weights', weights: { calls: 9, performance: 9, perfCap: 150, checklist: 9, checklistLate: 9, followup: 9, followupPaid: 0 } }, WED);
  const after = await portalApi(db, ADMIN, 'hopeAdminWatch', {}, WED);
  const weekTotal = (a, name) => { const r = a.rows.find(x => x.name === name); return r && r.w[a.weeks.indexOf(WEEK)].t; };
  assert.ok(weekTotal(before, 'MUSA MANAGER') > 0, 'the watch scores the week');
  assert.equal(weekTotal(after, 'MUSA MANAGER'), weekTotal(before, 'MUSA MANAGER'), 'and new weights do not re-score it');
});

test('LOCK AGAIN READS WHAT IS SAVED NOW, not what this server kept a moment ago', async () => {
  const db = mkdb();
  await lockDueWeeks(db, MONDAY_LATE);
  await report(db);                                                   // the levels are now in this server's memory
  const row = db._dump('settings').find(r => r.key === 'POINTS_LADDERS');
  row.value = JSON.stringify({ '*': TRIPLE });                        // saved by another server
  await portalApi(db, ADMIN, 'bonusLockAgain', { weekOf: WEEK }, WED);
  assert.equal(byName(await report(db))['ASHA OFFICER'].amount, 15000);
});

test('A LOCK NEVER PUTS NOTHING OVER A SAVED RECORD: with the week\'s files gone, last week locks the record\'s figures', async () => {
  const db = fakeDb(book({ repayment_snapshots: [], loans: [] }), { rpc: { call_board_rollup: () => ({ w: BOARD, t: [], min: 5, pf: true }), recovery_standing: () => [] } });
  await lockDueWeeks(db, MONDAY_LATE);
  const acc = byName(await accom(db));
  assert.deepEqual([acc['GRACE GMO'].sales, acc['GRACE GMO'].collection, acc['GRACE GMO'].recovery, acc['GRACE GMO'].met], [90, 90, 90, true]);
});

/* Handbook Part 358: a week locked before Early Col stood on the list carries no figure for it. The initial sheets of that week are still in the book. */
test('A WEEK LOCKED WITHOUT EARLY COL shows it from that week\'s initial sheets, and nothing of its verdict or amount moves; a read that fails leaves it blank', async () => {
  const EARLY = DAYS.flatMap((d, i) => [['EA', 600000, 0, 'PAID'], ['EB', 400000, 400000, 'UNPAID']].map(([ref, payment_expected, arrears, todays_status]) =>
    ({ id: 'n' + i + ref, ref, team: 'KONGOWE', snapshot_date: d, snapshot_type: 'initial', weekday: null, payment_expected, arrears, todays_status, upload_batch: 'n' + i, created_at: d + 'T05:00:00.000Z' })));
  const db = mkdb({ repayment_snapshots: [...RAW.repayment_snapshots.map(r => ({ ...r })), ...EARLY] });
  await lockDueWeeks(db, MONDAY_LATE);
  const row = db._dump('bonus_weeks').find(r => r.week_start === WEEK && r.kind === 'accom');
  for (const r of row.data.rows) delete r.early;                                        // as a week was kept before the column
  const held = JSON.parse(JSON.stringify(row.data.rows));
  const list = await accom(db);
  assert.equal(list.lock.state, 'locked');
  assert.deepEqual(byName(list)['MUSA MANAGER'].early, 60, 'the ratio of the sums, Monday to Friday');
  for (const r of list.rows) {
    const h = held.find(x => x.name === r.name && x.role === r.role);
    assert.deepEqual([r.met, r.amount, r.sales, r.collection, r.recovery], [h.met, h.amount, h.sales, h.collection, h.recovery]);
  }
  const mine = await portalApi(db, { code: 'MM', name: 'MUSA MANAGER', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['accom'] }, 'accommodationMine', {}, WED);
  assert.deepEqual([mine.locked, mine.early], [true, 60]);
  assert.equal(byName(list)['GRACE GMO'].early, 60);
  // nothing was written: the locked week is as it was kept
  assert.equal('early' in db._dump('bonus_weeks').find(r => r.week_start === WEEK && r.kind === 'accom').data.rows[0], false);
  // a book that will not answer: blank, never a nought
  const bad = mkdb({ repayment_snapshots: [...RAW.repayment_snapshots.map(r => ({ ...r })), ...EARLY] });
  await lockDueWeeks(bad, MONDAY_LATE);
  for (const r of bad._dump('bonus_weeks').find(x => x.week_start === WEEK && x.kind === 'accom').data.rows) delete r.early;
  const from = bad.from.bind(bad);
  bad.from = t => { if (t === 'repayment_snapshots') throw new Error('canceling statement due to statement timeout'); return from(t); };
  const blank = await accom(bad);
  assert.equal(byName(blank)['MUSA MANAGER'].early ?? null, null);
  assert.equal(blank.lock.state, 'locked');
});

/* ---- THE POINTS ARE OPEN (handbook Part 365; the owner, 29 Dec 2026: "points must never be Locked until i reach the final decision when ill be satisfied and display amounts in the cards") ---- */
const LATER = Date.parse('2026-12-23T09:00:00Z');       // Wednesday of the second week after WEEK: the call log no longer holds it
/* the points open and the accommodation locking: the two words are given apart */
const open = (over = {}, board = { w: BOARD }) => fakeDb(book({ settings: [...OPEN_SETTINGS.map(r => ({ ...r })), { ...ACCOM_FINAL }], ...over }),
  { rpc: { call_board_rollup: () => (board.w ? { w: board.w, t: [], min: 5, pf: true } : null), recovery_standing: standing } });
const weights = (db, calls, now) => portalApi(db, ADMIN, 'pointsConfigSave', { what: 'weights', weights: { calls, performance: 1, perfCap: 100, checklist: 2, checklistLate: 1, followup: 5, followupPaid: 5 } }, now);
const asha = r => byName(r)['ASHA OFFICER'];
const stored = (db, week) => db._dump('bonus_weeks').find(r => r.week_start === week && r.kind === 'points');

test('OPEN POINTS ARE NEVER LOCKED: the job writes the week down and locks only the accommodation, and a new level moves last week at once', async () => {
  const db = open();
  const made = await lockDueWeeks(db, MONDAY_LATE);
  assert.deepEqual(made.locked.sort(), [OLDER + ' accom', WEEK + ' accom']);
  assert.ok(stored(db, WEEK) && stored(db, OLDER), 'the weeks are written down all the same, or their calls would be lost');
  const before = await report(db);
  assert.deepEqual([before.lock.state, before.pointsOpen, asha(before).amount], ['open', true, 5000]);
  await ladder(db, TRIPLE);
  assert.equal(asha(await report(db)).amount, 15000, 'the new ladder, on last week, with no Lock again');
  await weights(db, 2, WED);
  assert.deepEqual([asha(await report(db)).total, asha(await report(db)).level], [120, 'SILVER'], 'and the new weights');
  assert.equal((await accom(db)).lock.state, 'locked', 'the accommodation is locked as before');
  const earners = await portalApi(db, FINANCE, 'bonusReport', { weekOf: WEEK }, WED);
  assert.deepEqual([earners.pointsOpen, earners.lock.state, earners.lock.only], [true, 'locked', 'accom']);
});

test('A WEEK THE CALL LOG NO LONGER HOLDS is scored from its Monday record by today\'s weights and levels, and the role averages read the record too', async () => {
  const board = { w: BOARD };
  const db = open({}, board);
  await lockDueWeeks(db, MONDAY_LATE);
  board.w = [];                                          // the log has let the week go
  await ladder(db, TRIPLE, LATER);
  await weights(db, 3, LATER);
  const r = await report(db, LATER);
  assert.deepEqual([r.lock.state, r.sources.calls.state, asha(r).total, asha(r).level, asha(r).amount], ['open', 'record', 180, 'SILVER', 27000]);
  const avg = await portalApi(db, FINANCE, 'pointsRoleAverages', {}, LATER);
  const col = avg.weeks.findIndex(w => w.weekOf === WEEK);
  assert.equal(avg.weeks[col].calls, 'record');
  assert.equal(avg.rows.find(x => x.role === 'FIELD OFFICER').byWeek[col].average, 180);
});

test('LAST WEEK\'S RECORD IS WRITTEN AGAIN each night while the log holds its calls, so a phone that sends late is in it; a night the log does not answer replaces nothing', async () => {
  const board = { w: BOARD };
  const db = open({}, board);
  await lockDueWeeks(db, MONDAY_LATE);
  board.w = [BR('ASHA OFFICER', 'KONGOWE', { pfCalls: 90, pfDials: 99 })];
  await lockDueWeeks(db, WED);
  assert.equal(stored(db, WEEK).data.rows.find(x => x.name === 'ASHA OFFICER').facts.calls, 90);
  board.w = null;
  await lockDueWeeks(db, WED + 86400000);
  assert.equal(stored(db, WEEK).data.rows.find(x => x.name === 'ASHA OFFICER').facts.calls, 90, 'what was written stands');
  assert.equal(asha(await report(db, LATER)).total, 90);
});

test('LOCK AGAIN leaves the points open, and from the Monday named in POINTS_LOCK_FROM the points lock while the weeks before it stay open', async () => {
  const db = open();
  await lockDueWeeks(db, MONDAY_LATE);
  assert.deepEqual((await portalApi(db, ADMIN, 'bonusLockAgain', { weekOf: WEEK }, WED)).locked, ['accom']);
  const final = open({ settings: [...OPEN_SETTINGS.map(r => ({ ...r })), { ...ACCOM_FINAL }, { key: 'POINTS_LOCK_FROM', value: WEEK }] });
  assert.deepEqual((await lockDueWeeks(final, MONDAY_LATE)).locked.sort(), [OLDER + ' accom', WEEK + ' accom', WEEK + ' points']);
  await ladder(final, TRIPLE);
  assert.deepEqual([(await report(final)).lock.state, asha(await report(final)).amount], ['locked', 5000]);
  assert.deepEqual([(await report(final, WED, OLDER)).lock.state, (await report(final, WED, OLDER)).pointsOpen], ['open', true]);
});

test('A RECORD WRITTEN BEFORE EARLY COL: scored again, each leader gets that week\'s Early Col from its initial sheets and an officer none; the watch re-scores the week by today\'s weights', async () => {
  const EARLY = DAYS.flatMap((d, i) => [['EA', 600000, 0, 'PAID'], ['EB', 400000, 400000, 'UNPAID']].map(([ref, payment_expected, arrears, todays_status]) =>
    ({ id: 'e' + i + ref, ref, team: 'KONGOWE', snapshot_date: d, snapshot_type: 'initial', weekday: null, payment_expected, arrears, todays_status, upload_batch: 'e' + i, created_at: d + 'T05:00:00.000Z' })));
  const board = { w: BOARD };
  const db = open({ repayment_snapshots: [...RAW.repayment_snapshots.map(r => ({ ...r })), ...EARLY] }, board);
  await lockDueWeeks(db, MONDAY_LATE);
  for (const r of stored(db, WEEK).data.rows) if (r.facts && r.facts.perf) delete r.facts.perf.early;      // as a week was written down before the column
  board.w = [];
  const r = await report(db, LATER);
  assert.equal(byName(r)['MUSA MANAGER'].facts.perf.early, 60);
  assert.equal(byName(r)['ASHA OFFICER'].facts.perf?.early ?? null, null, 'an officer holds no team: no Early Col');
  const total = a => a.rows.find(x => x.name === 'MUSA MANAGER').w[a.weeks.indexOf(WEEK)].t;
  const before = total(await portalApi(db, ADMIN, 'hopeAdminWatch', {}, LATER));
  await portalApi(db, ADMIN, 'pointsConfigSave', { what: 'weights', weights: { calls: 1, performance: 2, perfCap: 150, checklist: 2, checklistLate: 1, followup: 5, followupPaid: 5 } }, LATER);
  assert.ok(total(await portalApi(db, ADMIN, 'hopeAdminWatch', {}, LATER)) > before, 'and the watch scores it by the new weights');
});

/* ---- NOR IS ACCOMMODATION LOCKED WHILE IT IS TESTED (handbook Part 367; the owner, 29 Dec 2026, "Should accommodation also stop locking while you're testing?" - "yes") ---- */
const untested = (over = {}) => fakeDb(book({ settings: OPEN_SETTINGS.map(r => ({ ...r })), ...over }), { rpc: { call_board_rollup: () => ({ w: BOARD, t: [], min: 5, pf: true }), recovery_standing: standing } });

test('OPEN ACCOMMODATION IS NEVER LOCKED: the job locks nothing, a new benchmark moves last week at once on the list and the leader\'s own tab, and a lock kept before is not read', async () => {
  const db = untested();
  assert.deepEqual((await lockDueWeeks(db, MONDAY_LATE)).locked, []);
  assert.equal(db._dump('bonus_weeks').filter(r => r.kind === 'accom').length, 0);
  const before = await accom(db);
  assert.deepEqual([before.lock.state, before.accomOpen], ['open', true]);
  await bench(db, 'MANAGER', { sales: 80, collection: 80, recovery: 80, amount: 70000 });
  const after = await accom(db);
  assert.equal(byName(after)['MUSA MANAGER'].amount, 70000);
  await assert.rejects(portalApi(db, ADMIN, 'bonusLockAgain', { weekOf: WEEK }, WED), /Nothing is locked while the figures are being tested/);
  const earners = await portalApi(db, FINANCE, 'bonusReport', { weekOf: WEEK }, WED);
  assert.deepEqual([earners.pointsOpen, earners.accomOpen, earners.lock.state], [true, true, 'open']);
  // a week locked before (with other figures) is not read back while accommodation is open
  const kept = untested({ bonus_weeks: [{ week_start: WEEK, kind: 'accom', locked_at: '2026-12-21T01:05:00Z', locked_by: 'auto', data: { rows: [{ role: 'MANAGER', name: 'MUSA MANAGER', teams: 'KONGOWE', met: true, amount: 1 }], bench: {} } }] });
  assert.notEqual(byName(await accom(kept))['MUSA MANAGER'].amount, 1);
});

test('ACCOM_LOCK_FROM is the accommodation\'s own word: it locks from that Monday while the points stay open', async () => {
  const db = fakeDb(book({ settings: [...OPEN_SETTINGS.map(r => ({ ...r })), { key: 'ACCOM_LOCK_FROM', value: WEEK }] }), { rpc: { call_board_rollup: () => ({ w: BOARD, t: [], min: 5, pf: true }), recovery_standing: standing } });
  assert.deepEqual((await lockDueWeeks(db, MONDAY_LATE)).locked, [WEEK + ' accom']);
  assert.equal((await accom(db)).lock.state, 'locked');
  assert.equal((await accom(db, WED, OLDER)).lock.state, 'open');
  const earners = await portalApi(db, FINANCE, 'bonusReport', { weekOf: WEEK }, WED);
  assert.deepEqual([earners.lock.state, earners.lock.only, earners.accomOpen], ['locked', 'accom', false]);
});
