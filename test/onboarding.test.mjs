/* LEADERSHIP ONBOARDING / "Hope Admin" (handbook Part 219). The owner, 12 Dec 2026, item 10 of the tasking:

     "leadership onboarding: new managers/GMOs need an appointment-letter PDF + training confirmation via a NEW 'Hope Admin' tab
      (distinct from the existing system Admin: 'because its not system admin'), 2-Monday grace before it blocks Accommodation."

   Held here:
     - the pure arithmetic (api/_lib/onboarding.js): onboardingDeadline (two full Mondays of grace, the SAME deadline whatever
       weekday a leader started on) and onboardingState (exempt / grace / blocked / complete, a letter AND a confirmation
       both required for complete, never a false pass);
     - onboardingStatuses_ (portal-core.js): WHO is new, read from team_holders -- never typed by hand, never trusted as "new"
       for a stretch that began before ONBOARDING_STARTS, spelling variants matched the exact way syncHolders itself decides
       "is this the same person" (looseSame);
     - hopeAdminList / hopeAdminLetterGet / hopeAdminUploadLetter / hopeAdminConfirmTraining, through the real door;
     - THE REGRESSION this file exists to pin: a leader 'blocked' by onboarding reads met:false on BOTH of Part 218's
       Accommodation screens, even when their real sales/collection/recovery would otherwise pass -- the one consequence this
       whole feature is for. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const O = await import('../api/_lib/onboarding.js');
const { portalApi, PORTAL_FUNCTIONS } = await import('../api/_lib/portal-core.js');
const { AUDITED } = await import('../api/_lib/audit.js');

// 14 Dec 2026 is a Monday -- ONBOARDING_STARTS itself. NOW is a later Wednesday, inside the grace window of a leader who
// started the day after go-live; LATER_NOW is well past that same leader's deadline.
const NOW = Date.parse('2026-12-16T09:00:00Z');
const LATER_NOW = Date.parse('2027-01-05T09:00:00Z');         // a Tuesday, after the 2026-12-28 deadline (started 2026-12-15)
const LAST_WEEK_NOW = '2026-12-07';                            // leaderStarsDetail's own "last full week" as of NOW
const LAST_WEEK_LATER = '2026-12-28';                          // ... as of LATER_NOW
const PM = (metric, name, value, basis, week) => ({ period: 'week', period_start: week, metric, scope: 'team', name, value, basis, pct: null });

const book = (overrides = {}) => ({
  settings: [], accommodation_payouts: [], team_holders: [], leader_onboarding: [],
  teams: [
    { team: 'KONGOWE', zone: 'DAR EAST', team_code: 'KON 1', gmo: 'GRACE GMO', manager: 'MUSA MANAGER', opm: null, recovery: null, credit: null, expected: null, bike: null },
    { team: 'MBEZI', zone: 'DAR EAST', team_code: 'MBZ 1', gmo: 'GRACE GMO', manager: 'MUSA MANAGER', opm: null, recovery: null, credit: null, expected: null, bike: null },
  ],
  access_codes: [], staff_registry: [], call_agents: [],
  performance_records: [], advance_requests: [], leave_requests: [], audit_log: [],
  ...overrides,
});
const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'hopeadmin', 'accomrep'], allTabs: true };
const GMO = { code: 'GD', name: 'GRACE GMO', role: 'GMO', teams: ['KONGOWE', 'MBEZI'], tabs: ['accom'] };
const BYSTANDER = { code: 'BY', name: 'A BYSTANDER', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: [] };
// Holds the hopeadmin TAB (so the door's own gate lets the call through) but is not the admin and not read-only: the one
// case that actually exercises requireAdmin() inside the two writers, since hopeAdminUploadLetter/ConfirmTraining are gated
// at the door by ['hopeadmin'] alone (wider than 'settings'), unlike Accommodation's bench functions where the door's own
// gate already equalled requireAdmin and made the inner check provably redundant.
const HR_CLERK = { code: 'HR', name: 'AN HR CLERK', role: 'HR', teams: null, tabs: ['hopeadmin'] };
const VIEW = { code: 'VW', name: 'THE VIEWER', role: 'MANAGEMENT', teams: null, tabs: ['hopeadmin', 'settings'], readOnly: true };

const PDF = 'JVBERi0xLjQKJeLjz9MKMSAwIG9iago8PC9UeXBlL0NhdGFsb2c+PgplbmRvYmoKeHJlZgowIDEKMDAwMDAwMDAwMCA2NTUzNSBmIAp0cmFpbGVyCjw8L1NpemUgMS9Sb290IDEgMCBSPj4Kc3RhcnR4cmVmCjAKJSVFT0Y=';
const BENCH_OK = JSON.stringify({ GMO: { sales: 100, collection: 95, recovery: 110, amount: 50000 } });

/* ---------------- the pure arithmetic ---------------- */

test('ONBOARDINGDEADLINE: every weekday of one week lands on the same two-Monday deadline', () => {
  const week = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];
  for (const d of week) assert.equal(O.onboardingDeadline(d), '2026-12-28', d + ' (a day of the week beginning Mon 14 Dec) -> 28 Dec');
  // starting the NEXT Monday shifts the whole deadline by exactly a week -- never half a week, which a lesser formula (one that
  // treated "started on a Monday" as already inside its own grace week) would have given.
  assert.equal(O.onboardingDeadline('2026-12-21'), '2027-01-04');
});

test('ONBOARDINGSTATE: exempt, grace, blocked and complete, never guessed', () => {
  assert.deepEqual(O.onboardingState(null, false, '2026-12-20'), { state: 'exempt', startDay: null, deadline: null }, 'no known start -- never blocked for want of history');
  assert.deepEqual(O.onboardingState('2026-11-01', false, '2026-12-20'), { state: 'exempt', startDay: '2026-11-01', deadline: null }, 'started before this feature shipped -- grandfathered for good, and no deadline is shown since the concept never applies to them');
  assert.equal(O.onboardingState(O.ONBOARDING_STARTS, false, O.ONBOARDING_STARTS).state, 'grace', 'starting ON go-live day itself is already "new", not exempt by one day');
  assert.deepEqual(O.onboardingState('2026-12-15', false, '2026-12-27'), { state: 'grace', startDay: '2026-12-15', deadline: '2026-12-28' }, 'the day before the deadline is still grace');
  assert.deepEqual(O.onboardingState('2026-12-15', false, '2026-12-28'), { state: 'blocked', startDay: '2026-12-15', deadline: '2026-12-28' }, 'ON the deadline day itself, blocked already starts');
  assert.deepEqual(O.onboardingState('2026-12-15', true, '2026-12-16'), { state: 'complete', startDay: '2026-12-15', deadline: '2026-12-28' }, 'complete inside grace is said as complete, not merely "not yet blocked"');
  assert.deepEqual(O.onboardingState('2026-12-15', true, '2027-06-01'), { state: 'complete', startDay: '2026-12-15', deadline: '2026-12-28' }, 'complete overrides a deadline long past');
});

/* ---------------- who is new, read from team_holders ---------------- */

test('HOPEADMINLIST: nobody ever recorded in team_holders reads exempt for everyone -- missing history never guesses "new"', async () => {
  const db = fakeDb(book());
  const r = await portalApi(db, ADMIN, 'hopeAdminList', {}, NOW);
  assert.equal(r.ready, true);
  assert.equal(r.rows.length, 2, 'GRACE GMO once, MUSA MANAGER once -- never per team');
  for (const row of r.rows) assert.equal(row.state, 'exempt', row.name + ' has no team_holders row at all');
});

test('HOPEADMINLIST: a stretch that began before go-live is exempt, however short team_holders\' own history happens to be', async () => {
  const db = fakeDb(book({ team_holders: [
    { team: 'KONGOWE', role: 'gmo', name: 'GRACE GMO', from_date: '2026-12-01', to_date: '9999-12-31' },     // before ONBOARDING_STARTS
  ] }));
  const r = await portalApi(db, ADMIN, 'hopeAdminList', {}, NOW);
  const row = r.rows.find(x => x.name === 'GRACE GMO');
  assert.equal(row.state, 'exempt');
  assert.equal(row.startDay, '2026-12-01');
});

test('HOPEADMINLIST: a leader who became one after go-live reads grace, then blocked once the deadline passes, unless complete', async () => {
  const seeded = book({ team_holders: [
    { team: 'KONGOWE', role: 'manager', name: 'MUSA MANAGER', from_date: '2026-12-15', to_date: '9999-12-31' },
  ] });
  const grace = await portalApi(fakeDb(seeded), ADMIN, 'hopeAdminList', {}, NOW);
  assert.equal(grace.rows.find(x => x.name === 'MUSA MANAGER').state, 'grace');
  const blocked = await portalApi(fakeDb(seeded), ADMIN, 'hopeAdminList', {}, LATER_NOW);
  assert.equal(blocked.rows.find(x => x.name === 'MUSA MANAGER').state, 'blocked');
  const complete = await portalApi(fakeDb(book({
    team_holders: seeded.team_holders,
    leader_onboarding: [{ role: 'manager', name: 'MUSA MANAGER', letter_data: PDF, letter_mime: 'application/pdf', training_confirmed: true }],
  })), ADMIN, 'hopeAdminList', {}, LATER_NOW);
  assert.equal(complete.rows.find(x => x.name === 'MUSA MANAGER').state, 'complete');
});

test('HOPEADMINLIST: a spelling variant in team_holders is still the same person (looseSame), the way syncHolders itself matches identity', async () => {
  const db = fakeDb(book({
    teams: [{ team: 'KONGOWE', zone: 'DAR EAST', team_code: 'KON 1', gmo: 'GRACE', manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null }],
    team_holders: [{ team: 'KONGOWE', role: 'gmo', name: 'GRACE THE GMO', from_date: '2026-12-15', to_date: '9999-12-31' }],
  }));
  const r = await portalApi(db, ADMIN, 'hopeAdminList', {}, NOW);
  assert.equal(r.rows.length, 1);
  assert.equal(r.rows[0].state, 'grace', 'the fuller stored name and the sheet\'s shorter one are read as one person');
  assert.equal(r.rows[0].startDay, '2026-12-15');
});

test('HOPEADMINLIST: the earliest of several stretches wins, and only the matching role counts', async () => {
  const db = fakeDb(book({ team_holders: [
    { team: 'KONGOWE', role: 'gmo', name: 'GRACE GMO', from_date: '2026-12-20', to_date: '9999-12-31' },
    { team: 'MBEZI', role: 'gmo', name: 'GRACE GMO', from_date: '2026-12-15', to_date: '2026-12-19' },        // earlier, now closed
    { team: 'KONGOWE', role: 'manager', name: 'GRACE GMO', from_date: '2026-11-01', to_date: '9999-12-31' },  // a different role word -- not hers as GMO
  ] }));
  const r = await portalApi(db, ADMIN, 'hopeAdminList', {}, NOW);
  assert.equal(r.rows.find(x => x.name === 'GRACE GMO').startDay, '2026-12-15', 'the earlier, closed stretch is the real start -- an open stretch is not favoured over a closed one');
});

test('HOPEADMINLIST: leader_onboarding missing says so and lists everyone from team_holders alone', async () => {
  const db = fakeDb(book({ team_holders: [{ team: 'KONGOWE', role: 'gmo', name: 'GRACE GMO', from_date: '2026-12-15', to_date: '9999-12-31' }] }), { missingTables: ['leader_onboarding'] });
  const r = await portalApi(db, ADMIN, 'hopeAdminList', {}, NOW);
  assert.equal(r.ready, false);
  assert.match(r.note, /RUN-ME-105/);
  assert.equal(r.rows.find(x => x.name === 'GRACE GMO').state, 'grace', 'the table being absent never stops the grace/blocked reading, only "complete"');
});

test('HOPEADMINLIST: team_holders missing exempts everyone -- the safe default, same as "no row at all"', async () => {
  const db = fakeDb(book(), { missingTables: ['team_holders'] });
  const r = await portalApi(db, ADMIN, 'hopeAdminList', {}, NOW);
  assert.equal(r.ready, true, 'the Hope Admin table itself is fine; it is team_holders that is missing, and that alone never raises a "not ready" note');
  for (const row of r.rows) assert.equal(row.state, 'exempt');
});

/* ---------------- THE REGRESSION: onboarding overrides Accommodation on BOTH its screens ---------------- */

test('THE REGRESSION THIS FILE EXISTS TO PIN: a leader blocked by onboarding reads met:false on accommodationMine AND accommodationReport, even though their figures pass', async () => {
  const seed = {
    settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: BENCH_OK }],
    team_holders: [{ team: 'KONGOWE', role: 'gmo', name: 'GRACE GMO', from_date: '2026-12-15', to_date: '9999-12-31' }],
    performance_records: [
      PM('sales', 'KONGOWE', 220, 200, LAST_WEEK_LATER), PM('sales', 'MBEZI', 220, 200, LAST_WEEK_LATER),
      PM('collection', 'KONGOWE', 100, 100, LAST_WEEK_LATER), PM('collection', 'MBEZI', 100, 100, LAST_WEEK_LATER),
      PM('recovery', 'KONGOWE', 120, 100, LAST_WEEK_LATER), PM('recovery', 'MBEZI', 120, 100, LAST_WEEK_LATER),
    ],
  };
  // At LATER_NOW this GMO is past her onboarding deadline, still incomplete -- confirmed first, same as the Accommodation
  // file's own regression test confirms the week before trusting anything downstream of it.
  const gate = await portalApi(fakeDb(book(seed)), ADMIN, 'hopeAdminList', {}, LATER_NOW);
  assert.equal(gate.rows.find(x => x.name === 'GRACE GMO').state, 'blocked');

  const mine = await portalApi(fakeDb(book(seed)), GMO, 'accommodationMine', {}, LATER_NOW);
  assert.equal(mine.metByFigures, undefined, 'accommodationMine carries no metByFigures field -- that distinction is accommodationReport\'s own, for a company-wide list');
  assert.equal(mine.enrolled, true);
  assert.equal(mine.met, false, 'blocked overrides a real pass on every metric');
  assert.equal(mine.onboarding.state, 'blocked');

  const rep = await portalApi(fakeDb(book(seed)), ADMIN, 'accommodationReport', {}, LATER_NOW);
  const row = rep.rows.find(r => r.name === 'GRACE GMO');
  assert.equal(row.met, false, 'the SAME override on Finance\'s own report, for the SAME person and the SAME week');
  assert.equal(row.metByFigures, true, 'what the figures themselves said is kept too, so the report can say WHY: onboarding, not performance');
  assert.equal(row.onboarding.state, 'blocked');
});

test('a leader whose onboarding is complete is judged on their real figures again, blocked or not by the clock alone', async () => {
  const seed = {
    settings: [{ key: 'ACCOMMODATION_BENCHMARKS', value: BENCH_OK }],
    team_holders: [{ team: 'KONGOWE', role: 'gmo', name: 'GRACE GMO', from_date: '2026-12-15', to_date: '9999-12-31' }],
    leader_onboarding: [{ role: 'gmo', name: 'GRACE GMO', letter_data: PDF, letter_mime: 'application/pdf', training_confirmed: true }],
    performance_records: [
      PM('sales', 'KONGOWE', 50, 200, LAST_WEEK_LATER), PM('sales', 'MBEZI', 50, 200, LAST_WEEK_LATER),       // a real miss this time
    ],
  };
  const mine = await portalApi(fakeDb(book(seed)), GMO, 'accommodationMine', {}, LATER_NOW);
  assert.equal(mine.onboarding.state, 'complete');
  assert.equal(mine.met, false, 'complete onboarding does not manufacture a pass -- the real miss still shows');
});

/* ---------------- the admin\'s two writes ---------------- */

test('HOPEADMINUPLOADLETTER / HOPEADMINCONFIRMTRAINING: admin only, round-trips through hopeAdminLetterGet', async () => {
  const db = fakeDb(book());
  const up = await portalApi(db, ADMIN, 'hopeAdminUploadLetter', { role: 'gmo', name: 'GRACE GMO', mime: 'application/pdf', data: PDF }, NOW);
  assert.equal(up.uploaded, true);
  const got = await portalApi(db, ADMIN, 'hopeAdminLetterGet', { role: 'gmo', name: 'GRACE GMO' }, NOW);
  assert.equal(got.mime, 'application/pdf');
  assert.equal(got.data, PDF);

  const conf = await portalApi(db, ADMIN, 'hopeAdminConfirmTraining', { role: 'gmo', name: 'GRACE GMO', confirmed: true }, NOW);
  assert.equal(conf.confirmed, true);
  const list = await portalApi(db, ADMIN, 'hopeAdminList', {}, NOW);
  const row = list.rows.find(r => r.name === 'GRACE GMO');
  assert.equal(row.letterPresent, true);
  assert.equal(row.trained, true);
  assert.equal(row.trainedBy, 'THE ADMIN');

  // Taking the confirmation back clears the stamp, never the letter.
  const undo = await portalApi(db, ADMIN, 'hopeAdminConfirmTraining', { role: 'gmo', name: 'GRACE GMO', confirmed: false }, NOW);
  assert.equal(undo.confirmed, false);
  const got2 = await portalApi(db, ADMIN, 'hopeAdminLetterGet', { role: 'gmo', name: 'GRACE GMO' }, NOW);
  assert.equal(got2.data, PDF, 'the letter is still there');
});

test('HOPEADMINUPLOADLETTER: a non-admin outside the door, a non-admin INSIDE the door, a missing role/name, an invalid role, and a non-PDF are all refused, writing nothing', async () => {
  for (const [p, who] of [
    [{ role: 'gmo', name: 'GRACE GMO', mime: 'application/pdf', data: PDF }, BYSTANDER],
    [{ role: 'gmo', name: 'GRACE GMO', mime: 'application/pdf', data: PDF }, HR_CLERK],          // holds the hopeadmin tab (passes the door) but is not the admin -- requireAdmin() itself must refuse this one
    [{ role: 'gmo', mime: 'application/pdf', data: PDF }, ADMIN],
    [{ name: 'GRACE GMO', mime: 'application/pdf', data: PDF }, ADMIN],
    [{ role: 'not-a-real-role', name: 'GRACE GMO', mime: 'application/pdf', data: PDF }, ADMIN],  // not one of TEAM_ROLE_COLS
    [{ role: 'gmo', name: 'GRACE GMO', mime: 'image/png', data: PDF }, ADMIN],
  ]) {
    const db = fakeDb(book());
    await assert.rejects(portalApi(db, who, 'hopeAdminUploadLetter', p, NOW));
    assert.deepEqual(db._dump('leader_onboarding'), []);
  }
});

test('HOPEADMINCONFIRMTRAINING: refused to a non-admin outside the door, a non-admin INSIDE the door, and an invalid role, writing nothing', async () => {
  for (const [p, who] of [
    [{ role: 'gmo', name: 'GRACE GMO', confirmed: true }, BYSTANDER],
    [{ role: 'gmo', name: 'GRACE GMO', confirmed: true }, HR_CLERK],
    [{ role: 'not-a-real-role', name: 'GRACE GMO', confirmed: true }, ADMIN],
  ]) {
    const db = fakeDb(book());
    await assert.rejects(portalApi(db, who, 'hopeAdminConfirmTraining', p, NOW));
    assert.deepEqual(db._dump('leader_onboarding'), []);
  }
});

test('HOPEADMINLETTERGET: no letter uploaded is refused, never a blank "success"', async () => {
  await assert.rejects(portalApi(fakeDb(book()), ADMIN, 'hopeAdminLetterGet', { role: 'gmo', name: 'GRACE GMO' }, NOW));
});

test('leader_onboarding missing refuses both writes by name, writing nothing', async () => {
  const db = fakeDb(book(), { missingTables: ['leader_onboarding'] });
  await assert.rejects(portalApi(db, ADMIN, 'hopeAdminUploadLetter', { role: 'gmo', name: 'GRACE GMO', mime: 'application/pdf', data: PDF }, NOW),
    /RUN-ME-105/);
  await assert.rejects(portalApi(db, ADMIN, 'hopeAdminConfirmTraining', { role: 'gmo', name: 'GRACE GMO', confirmed: true }, NOW),
    /RUN-ME-105/);
});

/* ---------------- the door ---------------- */

test('THE DOOR: the four functions are registered; the two writes are audited, the two reads are not; a view-only code is refused the writes before anything is touched', async () => {
  for (const fn of ['hopeAdminList', 'hopeAdminLetterGet', 'hopeAdminUploadLetter', 'hopeAdminConfirmTraining']) {
    assert.ok(PORTAL_FUNCTIONS.includes(fn), fn + ' is not registered');
  }
  assert.ok(AUDITED.has('hopeAdminUploadLetter'));
  assert.ok(AUDITED.has('hopeAdminConfirmTraining'));
  assert.ok(!AUDITED.has('hopeAdminList'));
  assert.ok(!AUDITED.has('hopeAdminLetterGet'));

  const db = fakeDb(book());
  await assert.rejects(portalApi(db, VIEW, 'hopeAdminUploadLetter', { role: 'gmo', name: 'GRACE GMO', mime: 'application/pdf', data: PDF }, NOW));
  await assert.rejects(portalApi(db, VIEW, 'hopeAdminConfirmTraining', { role: 'gmo', name: 'GRACE GMO', confirmed: true }, NOW));
  assert.deepEqual(db._dump('leader_onboarding'), []);
  // a view-only code still reads the list fine -- Hope Admin is an oversight screen, not a write surface, for such a code
  const r = await portalApi(db, VIEW, 'hopeAdminList', {}, NOW);
  assert.ok(Array.isArray(r.rows));
});

test('an unassigned role column is not a row: "(unassigned)" is never listed as a leader', async () => {
  const db = fakeDb(book({ teams: [{ team: 'TEGETA', zone: 'DAR EAST', team_code: 'TEG 1', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null }] }));
  const r = await portalApi(db, ADMIN, 'hopeAdminList', {}, NOW);
  assert.equal(r.rows.length, 0);
});
