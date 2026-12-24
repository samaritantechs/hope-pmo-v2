/* POST /api/ingest: the other application's door. Drives the REAL handler, and through it the real
   runUpload, against the fake database -- see upload-speed.test.mjs for why the singleton is swapped. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from './fake-db.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const KEY = 'k'.repeat(40);
process.env.INGEST_API_KEY = KEY;

const { supabase } = await import('../api/_lib/supabase.js');
const handler = (await import('../api/ingest.js')).default;
const { checkKey, MAX_ROWS } = await import('../api/ingest.js');

const BATCH = '11111111-1111-4111-8111-111111111111';
const newDb = extra => fakeDb({ access_codes: [], roles: [], teams: [{ team: 'TEAM1' }], settings: [],
  repayment_snapshots: [], defaulter_snapshots: [], snapshot_summaries: [], followup_status: [], received_payments: [], ...extra });

async function send(db, body, auth = 'Bearer ' + KEY, method = 'POST') {
  const orig = { from: supabase.from, rpc: supabase.rpc };
  supabase.from = n => db.from(n); supabase.rpc = (n, a) => db.rpc(n, a);
  const res = { statusCode: 200, setHeader() {}, status(c) { this.statusCode = c; return this; },
    json(o) { this.body = o; return this; }, end() { return this; } };
  try { await handler({ method, headers: { authorization: auth }, body }, res); return res; }
  finally { supabase.from = orig.from; supabase.rpc = orig.rpc; }
}
const exp = (ref, more) => ({ 'REF#': ref, FULLNAME: 'N ' + ref, TEAM: 'team1', 'DUE SUMMARY': '3/6', 'PAYMENT EXPECTED': 1000, 'TODAYS STATUS': 'UNPAID', ...more });
const def = (ref, more) => ({ 'REF#': ref, FULLNAME: 'N ' + ref, TEAM: 'TEAM1', STATUS: 'Defaulter', 'D.S': '3/6', 'D.C': 1, ARREAS: 500, ...more });
const E = (rows, more) => ({ type: 'expected-today', date: '2026-12-22', batch: BATCH, rows, ...more });
const D = (rows, more) => ({ type: 'defaulters-current', date: '2026-12-22', batch: BATCH, rows, ...more });

test('the key: wrong or missing is 401, not set or too short is 503, and nothing is stored', async () => {
  const db = newDb();
  for (const a of [undefined, '', 'Bearer', 'Bearer wrong', KEY]) assert.equal((await send(db, E([exp('R1')]), a === undefined ? null : a)).statusCode, 401);
  assert.equal((await send(db, E([exp('R1')]), 'Bearer ' + KEY, 'GET')).statusCode, 405);
  assert.equal(db._dump('repayment_snapshots').length, 0);
  assert.throws(() => checkKey('Bearer ', ''), e => e.status === 503);
  assert.throws(() => checkKey('Bearer short', 'short'), e => e.status === 503);
});

test('an Expected report is stored as the upload page would store it', async () => {
  const db = newDb();
  const r = await send(db, E([exp('R1'), exp('R2', { COLOUR: 'red' })]));
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  assert.deepEqual([r.body.stored, r.body.alreadyStored, r.body.complete], [2, 0, true]);
  assert.deepEqual(r.body.ignoredColumns, ['COLOUR'], 'a column nobody reads is named');
  const x = db._dump('repayment_snapshots')[0];
  assert.deepEqual([x.ref, x.team, x.due_summary, x.payment_expected, x.snapshot_type, x.snapshot_date, x.upload_batch],
    ['R1', 'TEAM1', '3/6', 1000, 'today', '2026-12-22', BATCH]);
});

test('a customer without a team is stored and counted out loud; the arrival is stamped once whole', async () => {
  const db = newDb();
  const r = await send(db, E([exp('R1'), exp('R9', { TEAM: '' })]));
  assert.deepEqual([r.statusCode, r.body.stored, r.body.withoutTeam, r.body.withoutTeamRefs], [200, 2, 1, 'R9']);
  const s = db._dump('settings').find(x => x.key === 'INGEST_expected-today');
  assert.deepEqual([JSON.parse(s.value).rows, JSON.parse(s.value).date], [2, '2026-12-22']);
  const half = newDb();
  await send(half, E([exp('R1')], { part: 1, parts: 2, totalRows: 2 }));
  assert.ok(!half._dump('settings').some(x => /^INGEST_/.test(x.key)), 'half a report has not arrived');
});

test('the same report sent twice is stored once; a correction under a new batch is stored beside it', async () => {
  const db = newDb();
  await send(db, E([exp('R1'), exp('R2')]));
  const again = await send(db, E([exp('R1'), exp('R2')]));
  assert.deepEqual([again.statusCode, again.body.stored, again.body.alreadyStored], [200, 0, 2]);
  assert.equal(db._dump('repayment_snapshots').length, 2);
  const fix = await send(db, E([exp('R1')], { batch: '22222222-2222-4222-8222-222222222222' }));
  assert.equal(fix.body.stored, 1);
});

test('the last part waits for the others, so a missing part takes nobody off the officers list', async () => {
  const db = newDb({ followup_status: ['R1', 'R2', 'GONE'].map(ref => ({ ref, status: 'Defaulter', arrears: 9, fu_status: 'Promised' })) });
  const last = D([def('R2')], { part: 2, parts: 2, totalRows: 2 });
  const early = await send(db, last);
  assert.equal(early.statusCode, 409);
  assert.equal(db._dump('defaulter_snapshots').length, 0);
  assert.ok(db._dump('followup_status').every(r => r.status), 'nobody retired');

  assert.equal((await send(db, D([def('R1')], { part: 1, parts: 2, totalRows: 2 }))).body.complete, false);
  assert.equal((await send(db, last)).statusCode, 200);
  assert.equal((await send(db, last)).body.alreadyStored, 1, 'and the last part can be retried');
  const reg = Object.fromEntries(db._dump('followup_status').map(r => [r.ref, r]));
  assert.equal(reg.R1.status, 'Defaulter'); assert.equal(reg.R1.fu_status, 'Promised', 'officers\' work kept');
  assert.equal(reg.GONE.status, null);
  assert.ok(db._dump('defaulter_snapshots').every(r => r.weekday === 'TUE'));
});

test('bad data is refused whole, saying which row', async () => {
  const db = newDb();
  const bad = async (body, status, re) => {
    const r = await send(db, body);
    assert.equal(r.statusCode, status, JSON.stringify(r.body)); assert.match(r.body.error, re);
  };
  await bad(undefined, 400, /type must be/);
  await bad(E([exp('R1')], { type: 'access-codes' }), 400, /type must be/);
  await bad(E([exp('R1')], { date: '2026-02-30' }), 400, /real date/);
  await bad(E([exp('R1')], { date: undefined }), 400, /real date/);
  await bad(E([exp('R1')], { batch: 'x' }), 400, /uuid/);
  await bad(E([exp('R1')], { part: 3, parts: 2 }), 400, /part/);
  await bad(E([exp('R1')], { part: 1, parts: 2 }), 400, /totalRows/);
  await bad(E([]), 400, /at least one/);
  await bad(E(Array(MAX_ROWS + 1).fill({})), 413, /At most/);
  await bad(E([['R1']]), 400, /object/);
  await bad(E([{ 'REF#': 'R1', FULLNAME: 'N', TEAM: 'TEAM1' }]), 400, /PAYMENT EXPECTED/);
  await bad(E([exp('R1'), exp('')]), 400, /no REF#/);
  await bad(E([exp('R1'), exp(' r1 ')]), 400, /more than once/);
  await bad(E([exp('R7', { 'DUE SUMMARY': '2026-06-03' })]), 400, /R7/);
  await bad(D([def('R8', { 'D.C': 1.5 })]), 400, /R8/);
  for (const t of ['repayment_snapshots', 'defaulter_snapshots', 'followup_status']) assert.equal(db._dump(t).length, 0);
});
