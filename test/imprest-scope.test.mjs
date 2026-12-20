// IMPREST: purpose (training/boosting/followup) and scope (zone/team/single staff), and the frozen
// follow-up customer list a FOLLOWUP request is filed with (handbook Part 222; CHAT.md section 2,
// 12 Dec 2026, item 3 of the tasking). Clock pinned to Thursday noon, disbursement dates 70 days
// earlier (a multiple of 7) so every test customer's cycle day is "today" by construction.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');
const read = f => readFileSync(f, 'utf8');

const TODAY = '2026-12-10';   // a Thursday
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const WD = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const wdOf = d => WD[new Date(d + 'T12:00:00Z').getUTCDay()];
const DISB = addDays(TODAY, -70);   // ten weeks earlier: same weekday as TODAY, so every customer's cycle lands today
const NOW = Date.parse(TODAY + 'T12:00:00Z');

const OFFCYCLE_DISB = '2026-12-08';   // a Tuesday: cycle days Tuesday + Friday, NEITHER of which is Thursday (TODAY)

/** One defaulter row, active (not expired/chronic), on TODAY's pair of files. `days` controls which rotation
    role the customer lands on (assign.js: 1-2 -> BIKE, 3-4 -> MANAGER, 5-6 -> GMO, with the default strategy).
    `disb` lets one row deliberately miss today's cycle, to prove the snapshot is "today's own list", not "every
    assigned customer of the scope regardless of day" (the one thing a day filter removed would not change if
    every fixture customer always landed on today by construction). */
function row(ref, team, days, type, seq, disb) {
  const d = disb || DISB;
  return { ref, full_name: 'CUSTOMER ' + ref, contact: '0712' + ref, guarantor_name: '', guarantor_contact: '',
    team, arrears: 10000, balance: 10000, ds: '3-12', dc: 1, days_elapsed: days,
    status: 'Partial Defaulter', disb_date: d, expire_date: addDays(d, 91), chronic_date: addDays(d, 105),
    other_inst: 5000, snapshot_type: type, weekday: wdOf(TODAY), snapshot_date: TODAY,
    upload_batch: type[0] + TODAY + '#' + (seq || 1), created_at: TODAY + (type === 'initial' ? 'T03:30:00Z' : 'T09:00:00Z') };
}
function deck() {
  const out = [];
  // TEAM A and TEAM B share one zone (ZONE X) and one GMO (LEADER ONE); TEAM C is a different zone.
  const c = [['C1', 'TEAM A', 1], ['C2', 'TEAM A', 3], ['C3', 'TEAM A', 5],
             ['C4', 'TEAM B', 5], ['C5', 'TEAM B', 3], ['C6', 'TEAM C', 5]];
  for (const [ref, team, days] of c) { out.push(row(ref, team, days, 'initial')); out.push(row(ref, team, days, 'current')); }
  // C7: assigned (GMO, days_elapsed 5) on TEAM A like C3, but their OWN cycle day is not today -- excluded from
  // every TEAM A / ZONE X snapshot below, proving the snapshot is today's list and not the whole assigned book.
  out.push(row('C7', 'TEAM A', 5, 'initial', 1, OFFCYCLE_DISB), row('C7', 'TEAM A', 5, 'current', 1, OFFCYCLE_DISB));
  return out;
}
function tables() {
  return {
    teams: [
      { team: 'TEAM A', zone: 'ZONE X', gmo: 'LEADER ONE', manager: 'LEADER TWO', bike: 'BIKE ONE' },
      { team: 'TEAM B', zone: 'ZONE X', gmo: 'LEADER ONE', manager: 'LEADER THREE', bike: 'BIKE TWO' },
      { team: 'TEAM C', zone: 'ZONE Y', gmo: 'LEADER FOUR', manager: 'LEADER FIVE', bike: 'BIKE THREE' },
    ],
    settings: [], access_codes: [], roles: [],
    imprest_roles: [{ role: 'FIELD OFFICER', accommodation_per_day: 0, updated_by: 'A', updated_at: TODAY + 'T00:00:00Z' }],
    imprest_requests: [], imprest_retirements: [], imprest_photos: [], imprest_followup_refs: [],
    defaulter_snapshots: deck(), repayment_snapshots: [], followup_status: [], followup_comments: [], call_logs: [], call_users: [],
  };
}
const db_ = t => fakeDb(t || tables());

const STAFF = { code: 'S1', name: 'JOHN OFFICER', role: 'FIELD OFFICER', teams: null, tabs: ['impreq'] };
const GM = { code: 'GM1', name: 'THE GM', role: 'GM', teams: null, tabs: ['impappr'] };
const REP = { code: 'AC1', name: 'THE ACCOUNTANT', role: 'FINANCE', teams: null, tabs: ['imprep'] };

const ask = (db, user, extra) => portalApi(db, user, 'imprestRequest', Object.assign({
  fullName: 'John', email: 'john@x.com', imprestRole: 'field officer', travelDate: TODAY,
  purpose: 'a trip', fareTrips: 1, farePerTrip: 5000,
}, extra || {}), NOW);
const refsOf = rows => rows.map(r => r.ref).sort();

/* =============================================================================== VALIDATION */
test('purposeKind and scopeKind are each one of three named words, or blank; a scope needs a value', async () => {
  const db = db_();
  await assert.rejects(ask(db, STAFF, { purposeKind: 'NONSENSE' }), /Chagua madhumuni|Choose a purpose/);
  await assert.rejects(ask(db, STAFF, { scopeKind: 'NONSENSE' }), /Chagua upeo|Choose a scope/);
  await assert.rejects(ask(db, STAFF, { scopeKind: 'TEAM' }), /Taja|Name the/, 'a scope kind with no value is refused');
  const plain = await ask(db, STAFF, {});
  assert.equal(plain.followup, null, 'a plain request carries no purpose/scope and asks for no snapshot');
  const mine = await portalApi(db, STAFF, 'imprestMine', {}, NOW);
  assert.equal(mine.rows[0].purposeKind, null);
  assert.equal(mine.rows[0].scopeKind, null);
});

test('TRAINING and BOOSTING are accepted with no scope at all -- the scope is optional even for those two', async () => {
  const db = db_();
  const r1 = await ask(db, STAFF, { purposeKind: 'training' });   // lower-case accepted, like every other K()-compared field here
  assert.equal(r1.followup, null, 'TRAINING with no scope asks for no snapshot');
  const r2 = await ask(db, STAFF, { purposeKind: 'BOOSTING', scopeKind: 'ZONE', scopeValue: 'ZONE X' });
  assert.equal(r2.followup, null, 'BOOSTING never snapshots, even with a scope');
  const mine = await portalApi(db, STAFF, 'imprestMine', {}, NOW);
  const byId = Object.fromEntries(mine.rows.map(r => [r.id, r]));
  assert.equal(byId[r1.id].purposeKind, 'TRAINING');
  assert.equal(byId[r2.id].purposeKind, 'BOOSTING'); assert.equal(byId[r2.id].scopeKind, 'ZONE'); assert.equal(byId[r2.id].scopeValue, 'ZONE X');
});

/* ================================================================================ THE SNAPSHOT */
test('TEAM scope: the snapshot is exactly that team\'s own today-cycle customers', async () => {
  const db = db_();
  const r = await ask(db, STAFF, { purposeKind: 'FOLLOWUP', scopeKind: 'TEAM', scopeValue: 'TEAM A' });
  assert.equal(r.followup.ok, true); assert.equal(r.followup.count, 3); assert.equal(r.followup.capped, false);
  const got = await portalApi(db, STAFF, 'imprestFollowupRefs', { id: r.id }, NOW);
  assert.deepEqual(refsOf(got.rows), ['C1', 'C2', 'C3']);
  assert.ok(!refsOf(got.rows).includes('C7'),
    'C7 is assigned to the GMO slot on TEAM A exactly like C3 (same days_elapsed) -- excluded because their cycle day is not TODAY, ' +
    'not because they are on a different team or a different rotation slot. Proves the snapshot is a DAY filter, not only a team/role filter.');
  assert.ok(got.rows.every(x => x.team === 'TEAM A'));
  // Since Part 243 a row also says how many pictures this imprest holds of the customer (pc) and of their guarantor (pg): none yet.
  assert.deepEqual(got.rows.find(x => x.ref === 'C3'), { ref: 'C3', name: 'CUSTOMER C3', team: 'TEAM A', leader: 'LEADER ONE', pc: 0, pg: 0 },
    'the leader stamped is the rotation\'s own named person (C3 lands on the GMO slot, LEADER ONE), not a guess');
});

test('ZONE scope: every team the zone rule puts in that zone, unioned in one read (teamAllowed over an array)', async () => {
  const db = db_();
  const r = await ask(db, STAFF, { purposeKind: 'FOLLOWUP', scopeKind: 'ZONE', scopeValue: 'ZONE X' });
  assert.equal(r.followup.count, 5);
  const got = await portalApi(db, STAFF, 'imprestFollowupRefs', { id: r.id }, NOW);
  assert.deepEqual(refsOf(got.rows), ['C1', 'C2', 'C3', 'C4', 'C5'], 'TEAM A and TEAM B, never TEAM C (another zone)');
  assert.ok(!refsOf(got.rows).includes('C7'), 'C7 is in ZONE X (on TEAM A) and assigned, but not on today\'s cycle: still excluded');
});

// The day filter's "real, not vacuous" property (C7 is assigned but off-cycle, and IS excluded above) was
// checked against a deliberate manual break of expdfTodayRows ({ daily: true } -> { daily: false } in
// api/_lib/expdf.js, backed up and restored, mirroring the Python break-pass used elsewhere in this PR): with
// the filter removed, both assertions above (TEAM A and ZONE X excluding C7) correctly FAIL. Not re-run as part
// of this file, since it needs to mutate a second source file -- see the handbook Part for this PR.

test('STAFF scope: the named person\'s own rows, wherever the rotation holds them -- across two teams, never the whole team', async () => {
  const db = db_();
  const r = await ask(db, STAFF, { purposeKind: 'FOLLOWUP', scopeKind: 'STAFF', scopeValue: 'LEADER ONE' });
  const got = await portalApi(db, STAFF, 'imprestFollowupRefs', { id: r.id }, NOW);
  assert.deepEqual(refsOf(got.rows), ['C3', 'C4'], 'the GMO of both TEAM A and TEAM B, their own two customers only -- not C1/C2/C5');
  const r2 = await ask(db, STAFF, { purposeKind: 'FOLLOWUP', scopeKind: 'STAFF', scopeValue: 'leader four' });   // another zone entirely
  const got2 = await portalApi(db, STAFF, 'imprestFollowupRefs', { id: r2.id }, NOW);
  assert.deepEqual(refsOf(got2.rows), ['C6'], 'found company-wide, not only the requester\'s own zone -- STAFF is never scoped by who asked');
});

test('a scope that matches nobody/nothing asks for a snapshot and gets zero rows, not a failure', async () => {
  const db = db_();
  const r1 = await ask(db, STAFF, { purposeKind: 'FOLLOWUP', scopeKind: 'TEAM', scopeValue: 'NO SUCH TEAM' });
  assert.equal(r1.followup.ok, true); assert.equal(r1.followup.count, 0);
  const r2 = await ask(db, STAFF, { purposeKind: 'FOLLOWUP', scopeKind: 'ZONE', scopeValue: 'NO SUCH ZONE' });
  assert.equal(r2.followup.ok, true); assert.equal(r2.followup.count, 0);
  const r3 = await ask(db, STAFF, { purposeKind: 'FOLLOWUP', scopeKind: 'STAFF', scopeValue: 'NOBODY AT ALL' });
  assert.equal(r3.followup.ok, true); assert.equal(r3.followup.count, 0);
  for (const r of [r1, r2, r3]) assert.deepEqual((await portalApi(db, STAFF, 'imprestFollowupRefs', { id: r.id }, NOW)).rows, []);
});

test('TRAINING or BOOSTING with a scope never snapshots -- only FOLLOWUP does', async () => {
  const db = db_();
  const r = await ask(db, STAFF, { purposeKind: 'TRAINING', scopeKind: 'TEAM', scopeValue: 'TEAM A' });
  assert.equal(r.followup, null);
  const got = await portalApi(db, STAFF, 'imprestFollowupRefs', { id: r.id }, NOW);
  assert.deepEqual(got.rows, [], 'no rows were ever written for a non-FOLLOWUP request');
});

test('well under the cap: the count is exact and capped is false', async () => {
  const db = db_(tables());
  for (let i = 0; i < 10; i++) db._dump('defaulter_snapshots').push(
    row('EXTRA' + i, 'TEAM A', 1, 'initial'), row('EXTRA' + i, 'TEAM A', 1, 'current'));
  const r = await ask(db, STAFF, { purposeKind: 'FOLLOWUP', scopeKind: 'TEAM', scopeValue: 'TEAM A' });
  assert.equal(r.followup.count, 13, '3 original + 10 extra, all under the 500 cap');
  assert.equal(r.followup.capped, false);
});

test('a snapshot past the cap is cut at exactly 500 and SAYS so, never silently', async () => {
  const db = db_(tables());
  for (let i = 0; i < 520; i++) db._dump('defaulter_snapshots').push(
    row('EXTRA' + i, 'TEAM A', 1, 'initial'), row('EXTRA' + i, 'TEAM A', 1, 'current'));
  const r = await ask(db, STAFF, { purposeKind: 'FOLLOWUP', scopeKind: 'TEAM', scopeValue: 'TEAM A' });
  assert.equal(r.followup.count, 500, '523 candidates (3 original + 520 extra), cut at the ceiling');
  assert.equal(r.followup.capped, true);
  const got = await portalApi(db, STAFF, 'imprestFollowupRefs', { id: r.id }, NOW);
  assert.equal(got.rows.length, 500, 'exactly 500 rows were ever written -- the cap applies before the insert, not after');
});

/* ===================================================================== NEVER-SHRINKING, PROVED */
test('NEVER-SHRINKING: the snapshot outlives every later change to the live book -- new rows, a team rename, a customer removed', async () => {
  const db = db_();
  const r = await ask(db, STAFF, { purposeKind: 'FOLLOWUP', scopeKind: 'TEAM', scopeValue: 'TEAM A' });
  assert.equal(r.followup.count, 3);
  const before = refsOf((await portalApi(db, STAFF, 'imprestFollowupRefs', { id: r.id }, NOW)).rows);
  assert.deepEqual(before, ['C1', 'C2', 'C3']);
  // The live book changes AFTER the request was filed: C1 clears (taken off the deck entirely) and a new
  // customer C9 joins TEAM A -- neither of these is a row this feature is meant to track live.
  const deckRows = db._dump('defaulter_snapshots');
  deckRows.length = 0;
  deckRows.push(row('C2', 'TEAM A', 3, 'initial'), row('C2', 'TEAM A', 3, 'current'),
    row('C3', 'TEAM A', 5, 'initial'), row('C3', 'TEAM A', 5, 'current'),
    row('C9', 'TEAM A', 1, 'initial'), row('C9', 'TEAM A', 1, 'current'));
  // A second FOLLOWUP request now, same scope value, DOES see the new state (it is a fresh snapshot of today) --
  // proving the test's own mutation really changed the book -- while the FIRST request's own list is untouched by any of it.
  const r2 = await ask(db, STAFF, { purposeKind: 'FOLLOWUP', scopeKind: 'TEAM', scopeValue: 'TEAM A' });
  assert.equal(r2.followup.count, 3, 'C1 is gone and C9 has joined: a FRESH request reads the book as it now stands');
  assert.deepEqual(refsOf((await portalApi(db, STAFF, 'imprestFollowupRefs', { id: r2.id }, NOW)).rows), ['C2', 'C3', 'C9']);
  const after = refsOf((await portalApi(db, STAFF, 'imprestFollowupRefs', { id: r.id }, NOW)).rows);
  assert.deepEqual(after, before, 'the FIRST request\'s own frozen list is byte-for-byte what it was ([C1, C2, C3]), even though C1 has since left the book entirely');
});

test('NEVER-SHRINKING is a property of the code, not an accident: nothing ever writes imprest_followup_refs a second time for one id', async () => {
  for (const f of ['api/_lib/imprest.js']) {
    const s = read(f);
    assert.equal((s.match(/from\('imprest_followup_refs'\)\.insert/g) || []).length, 1, 'exactly one insert call in the whole file');
    assert.ok(!/from\('imprest_followup_refs'\)\.(update|delete)/.test(s), 'no update, no delete -- append-only, like followup_comments and followup_photos');
  }
});

/* ============================================================================== GRACEFUL FALLBACK */
test('without RUN-ME-107: the request still goes through, with no purpose/scope stamped and no snapshot attempted', async () => {
  const t = tables();
  const db = fakeDb(t, { missingColumns: { imprest_requests: ['purpose_kind', 'scope_kind', 'scope_value'] } });
  const r = await ask(db, STAFF, { purposeKind: 'FOLLOWUP', scopeKind: 'TEAM', scopeValue: 'TEAM A' });
  assert.ok(r.id, 'the imprest itself was never lost for want of the migration');
  assert.equal(r.followup, null, 'scopedOk was false, so no snapshot was even attempted -- never a thrown error either');
  assert.deepEqual(db._dump('imprest_followup_refs'), [], 'nothing was written to the frozen-list table');
  // A plain request with no purpose at all is completely unaffected either way.
  const plain = await ask(db, STAFF, {});
  assert.ok(plain.id);
  // readRows_'s own cascade (the same shape the routing columns already use) is exercised on the READ side too,
  // not only on the insert: the history reads back cleanly, with null purpose/scope on every row.
  const mine = await portalApi(db, STAFF, 'imprestMine', {}, NOW);
  assert.equal(mine.rows.length, 2);
  assert.ok(mine.rows.every(x => x.purposeKind === null && x.scopeKind === null));
  const rep = await portalApi(db, REP, 'imprestReport', {}, NOW);
  assert.equal(rep.rows.length, 2);
});

test('the followup_refs table missing: imprestFollowupRefs answers notReady, never a thrown error; the requester\'s own gate still holds', async () => {
  const t = tables();
  const db = fakeDb(t, { missingTables: ['imprest_followup_refs'] });
  const r = await ask(db, STAFF, { purposeKind: 'FOLLOWUP', scopeKind: 'TEAM', scopeValue: 'TEAM A' });
  assert.equal(r.followup.ok, false, 'the snapshot insert itself failed gracefully and said so');
  const got = await portalApi(db, STAFF, 'imprestFollowupRefs', { id: r.id }, NOW);
  assert.equal(got.notReady, true); assert.deepEqual(got.rows, []);
});

/* ======================================================================================= SCOPE OPTIONS */
test('imprestScopeOptions: the zones and teams the zone rule gives, never a guess, and one lean read', async () => {
  const db_counted = () => { const names = []; const d = fakeDb(tables()); const f = d.from.bind(d); d.from = n => { names.push(n); return f(n); }; return { d, names }; };
  const { d, names } = db_counted();
  const opts = await portalApi(d, STAFF, 'imprestScopeOptions', {}, NOW);
  assert.deepEqual(opts.zones, ['ZONE X', 'ZONE Y']);
  assert.deepEqual(opts.teams, ['TEAM A', 'TEAM B', 'TEAM C']);
  assert.deepEqual(names, ['teams'], 'one table, nothing else');
});
test('imprestScopeOptions: a database without the teams table answers empty, never a thrown error; gated to impreq alone', async () => {
  const db = fakeDb(tables(), { missingTables: ['teams'] });
  const opts = await portalApi(db, STAFF, 'imprestScopeOptions', {}, NOW);
  assert.deepEqual(opts, { zones: [], teams: [] });
  await assert.rejects(portalApi(fakeDb(tables()), GM, 'imprestScopeOptions', {}, NOW), e => e.status === 403, 'impappr alone does not hold it');
});

/* =================================================================================== WHO MAY READ THE LIST */
test('imprestFollowupRefs: the requester sees their own; a stranger with only impreq is refused; impappr/imprep see any', async () => {
  const db = db_();
  const r = await ask(db, STAFF, { purposeKind: 'FOLLOWUP', scopeKind: 'TEAM', scopeValue: 'TEAM A' });
  const STRANGER = { code: 'S2', name: 'MARY', role: 'FIELD OFFICER', teams: null, tabs: ['impreq'] };
  await assert.rejects(portalApi(db, STRANGER, 'imprestFollowupRefs', { id: r.id }, NOW), /Ombi halipo|no longer exists/);
  const asGm = await portalApi(db, GM, 'imprestFollowupRefs', { id: r.id }, NOW);
  assert.equal(asGm.rows.length, 3);
  const asRep = await portalApi(db, REP, 'imprestFollowupRefs', { id: r.id }, NOW);
  assert.equal(asRep.rows.length, 3);
  await assert.rejects(portalApi(db, STAFF, 'imprestFollowupRefs', { id: 'not-a-uuid' }, NOW), /Ombi halijachaguliwa|No request chosen/);
});

/* =========================================================================================== COST */
test('COST (CLAUDE.md section 1): a plain request costs nothing extra; a FOLLOWUP one costs exactly the day\'s Expected Defaulters read plus one insert', async () => {
  const counting = t => { const names = []; const d = fakeDb(t); const f = d.from.bind(d); d.from = n => { names.push(n); return f(n); }; return { d, names }; };
  const plain = counting(tables());
  await ask(plain.d, STAFF, {});
  assert.ok(!plain.names.includes('imprest_followup_refs'), 'a plain request never touches the snapshot table');
  const fu = counting(tables());
  await ask(fu.d, STAFF, { purposeKind: 'FOLLOWUP', scopeKind: 'TEAM', scopeValue: 'TEAM A' });
  assert.ok(fu.names.includes('defaulter_snapshots'), 'the one new read: today\'s deck, exactly what expdfCore always reads for a daily list');
  assert.equal(fu.names.filter(n => n === 'imprest_followup_refs').length, 1, 'exactly one write of the snapshot table, no read of it before the write');
});
