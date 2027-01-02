// THE TWO HEAVIEST READINGS ARE ASKED ONCE UNTIL THE NEXT UPLOAD (handbook Part 375): recovery standing (the phone's strip and the portal) and the Expected Defaulters
// recovery totals (the dashboard). The same scope asks the database again only when a file has been uploaded, or after the time it may be kept for.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { recoveryStandingKept, expdfRecoveryTotalsKept, standingKey } = await import('../api/_lib/snapshot-totals.js');
const { STAMP_KEEP_MS, STAMP_READ_MS } = await import('../api/_lib/answer-cache.js');

const NOW = Date.parse('2027-01-02T09:00:00Z');
const DAY = '2027-01-02';
const line = (team, cur) => ({ from_date: DAY, as_of: DAY, team, initial: 100, current: cur, recovered: 100 - cur, initial_customers: 2, current_customers: 1, cleared: 1, initial_dates: DAY, current_deck: DAY });
const edrLine = { snapshot_date: DAY, team: 'T1', initial: 100, current: 40, recovered: 60, customers: 2, undated: 0 };

test('the readings are kept until the next upload, per scope, and never longer than STAMP_KEEP_MS', async () => {
  mock.timers.enable({ apis: ['Date'], now: NOW });
  try {
    let cur = 40;
    const asked = [];
    const db = fakeDb({ settings: [{ key: 'DATA_VERSION', value: '1' }] }, { rpc: {
      recovery_standing: (store, args) => { asked.push(['standing', args.p_teams]); return [line('T1', cur)]; },
      expdf_team_day_recovery_totals: (store, args) => { asked.push(['edr', args.p_teams]); return [edrLine]; } } });
    const rs = user => recoveryStandingKept(db, user, [DAY], Date.now());
    const edr = user => expdfRecoveryTotalsKept(db, user, { dates: [DAY], weekdays: ['SAT'] }, Date.now());
    const T1 = { teams: ['T1'] };

    assert.equal((await rs(T1)).get(standingKey(DAY, DAY)).get('T1').current, 40);
    assert.equal((await edr(T1))[0].recovered, 60);
    mock.timers.tick(3 * 60000);
    await rs(T1); await edr(T1);
    assert.equal(asked.length, 2, 'three minutes later and no upload: nothing is asked again');

    await rs({ teams: null });
    assert.equal(asked.length, 3, 'another scope is its own reading');
    assert.deepEqual(asked[2], ['standing', null]);

    cur = 30;                                                                   // an upload lands on another server: only its stamp moves
    db._dump('settings').find(r => r.key === 'DATA_VERSION').value = '2';
    mock.timers.tick(STAMP_READ_MS + 1);
    assert.equal((await rs(T1)).get(standingKey(DAY, DAY)).get('T1').current, 30, 'the new figures, right after the stamp is read');
    await edr(T1);
    assert.equal(asked.length, 5);

    mock.timers.tick(STAMP_KEEP_MS + 1);                                        // no stamp at all (SQL run by hand): the keep runs out
    await rs(T1);
    assert.equal(asked.length, 6);
  } finally { mock.timers.reset(); }
});

test('a failed totals read is not kept; a failed standing read is kept for a minute, as before', async () => {
  mock.timers.enable({ apis: ['Date'], now: NOW });
  try {
    let n = 0;
    const db = fakeDb({ settings: [{ key: 'DATA_VERSION', value: '1' }] }, { rpc: {
      recovery_standing: () => { n += 1; throw new Error('canceling statement due to statement timeout'); },
      expdf_team_day_recovery_totals: () => { n += 1; throw new Error('canceling statement due to statement timeout'); } } });
    const T = { teams: ['T1'] };
    const st = {};
    assert.equal(await expdfRecoveryTotalsKept(db, T, { dates: [DAY], weekdays: ['SAT'], status: st }, Date.now()), null);
    assert.equal(st.why, 'failed'); assert.match(st.msg, /timeout/);
    const asks = n;                                                            // (the database door retries a busy failure itself)
    const st2 = {};
    await expdfRecoveryTotalsKept(db, T, { dates: [DAY], weekdays: ['SAT'], status: st2 }, Date.now());
    assert.equal(st2.why, 'failed'); assert.ok(n > asks, 'asked again at once: a failure is not kept');
    assert.equal(await recoveryStandingKept(db, T, [DAY], Date.now()), null);
    const before = n;
    mock.timers.tick(30000);
    assert.equal(await recoveryStandingKept(db, T, [DAY], Date.now()), null);
    assert.ok(n === before, 'inside the minute the failure is not asked again');
    mock.timers.tick(31000);
    await recoveryStandingKept(db, T, [DAY], Date.now());
    assert.ok(n > before, 'after the minute it is');
  } finally { mock.timers.reset(); }
});
