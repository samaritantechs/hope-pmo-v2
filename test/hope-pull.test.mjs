/* jobs/hope-pull.mjs: what is due, what is refused, and that what it sends is what /api/ingest takes. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fakeDb } from './fake-db.mjs';
import { pull, dueNow, toRows, timeUuid } from '../jobs/hope-pull.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { supabase } = await import('../api/_lib/supabase.js');
const { ingest } = await import('../api/ingest.js');
const { portalApi } = await import('../api/_lib/portal-core.js');

const at = hhmm => Date.parse(`2026-12-23T${hhmm}:00+03:00`);
const ENV = { HOPE_FEED_URL: 'https://hope.invalid/', HOPE_FEED_KEY: 'h', PMO_URL: 'http://127.0.0.1:1', INGEST_API_KEY: 'p' };
const E = (id, more) => ({ loan_id: id, docket_no: 'D' + id, full_name: 'N' + id, contact_no: '0712000000', guarantor_name: null, guarantor_contact: null,
  initial_installment: 100, other_installments: 100, arreas: 50, balance: 900, branch_name: 'B', team_name: 'TEAM1', zone_name: 'Z', disbursement_date: '2026-12-01',
  first_schedule_date: '2026-12-08', last_schedule_date: '2027-02-23', recent_payment: null, due_summary: '3-6', NC: 1, payments_expected: 100, today_payments: 50,
  today_status: 'underpaid', total_amount: 1200, ...more });
const D = (id, more) => ({ loan_id: id, docket_no: 'D' + id, full_name: 'N' + id, contact_no: '0712000000', guarantor_name: null, guarantor_contact: null,
  initial_installment: 100, other_installments: 100, arreas: 50, balance: 900, branch_name: 'B', team_name: 'TEAM1', zone_name: 'Z', DisbDate: '2026-12-01',
  expired_date: '2027-03-02', chronic_date: '2027-03-16', due_date: 'No due date', last_transaction_date: null, loan_status: 'Partial Defaulter', DS: '3-6', DC: 3,
  number_of_day_elapse: 21, payments_expected: 1200, total_paid: 300, ...more });
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));

/** Hope and PMO on the end of one fake fetch. PMO is the real ingest over a fake database. */
function world({ expected = [E(1)], defaulters = [D(1)], hope, pmo } = {}) {
  const db = fakeDb({ access_codes: [], roles: [], teams: [{ team: 'TEAM1' }], settings: [], repayment_snapshots: [], defaulter_snapshots: [],
    snapshot_summaries: [], followup_status: [], received_payments: [] });
  const w = { db, asked: [], sent: [], log: [], waits: 0 };
  const answer = (status, body) => ({ ok: status < 300, status, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) });
  w.io = { wait: async () => { w.waits++; }, fetch: async (url, init) => {
    if (url.startsWith('https://hope.invalid/pmo/')) {
      w.asked.push(url.slice(25)); assert.equal(init.headers['X-API-Key'], 'h');
      const own = hope && hope(w.asked.length); if (own) return answer(...own);
      const rows = url.includes('/expected') ? expected : defaulters;
      return answer(200, { date: url.slice(-10), total_records: rows.length, rows });
    }
    assert.equal(url, 'http://127.0.0.1:1/api/ingest'); assert.equal(init.headers.Authorization, 'Bearer p');
    const body = JSON.parse(init.body); w.sent.push(body);
    const orig = { from: supabase.from, rpc: supabase.rpc };
    supabase.from = n => db.from(n); supabase.rpc = (n, a) => db.rpc(n, a);
    try {
      const out = { ok: true, ...(await ingest(db, body)) };
      const own = pmo && pmo(w.sent.length); return own ? answer(...own) : answer(200, out);
    } catch (e) { return answer(e.status || 500, { ok: false, error: e.message }); }
    finally { supabase.from = orig.from; supabase.rpc = orig.rpc; }
  } };
  w.run = (hhmm, state = {}, more = {}) => { w.state = state; w.asked.length = 0;
    return pull({ env: ENV, state, save: () => {}, now: () => at(hhmm), log: m => w.log.push(m), io: w.io, ...more }); };
  return w;
}

test('Initial once in the morning, Today and Current every time, Tomorrow at 20:00', () => {
  const done = { 'expected-initial': { date: '2026-12-23' }, 'defaulters-initial': { date: '2026-12-23' } };
  assert.deepEqual(dueNow(at('06:00'), {}), ['expected-initial', 'defaulters-initial', 'expected-today', 'defaulters-current']);
  assert.deepEqual(dueNow(at('08:00'), done), ['expected-today', 'defaulters-current']);
  assert.equal(dueNow(at('08:00'), { 'expected-initial': { date: '2026-12-22' } }).length, 4, 'a missed 06:00 is made up at 08:00');
  assert.deepEqual(dueNow(at('10:00'), {}), ['expected-today', 'defaulters-current'], 'and never after that');
  assert.deepEqual(dueNow(at('20:00'), {}), ['expected-today', 'defaulters-current', 'expected-tomorrow']);
});

test('the timer asks every 30 minutes, 06:00 to 20:00 in Tanzania', () => {
  const timer = readFileSync(new URL('../jobs/hope-pull.timer', import.meta.url), 'utf8');
  assert.deepEqual(timer.match(/^OnCalendar=.*$/gm), ['OnCalendar=*-*-* 06..19:00,30:00 Africa/Dar_es_Salaam', 'OnCalendar=*-*-* 20:00:00 Africa/Dar_es_Salaam']);
});

test('a morning run: asked once each, stored as an upload would be', async () => {
  const w = world({ defaulters: many(2001, i => D(i)) });
  assert.equal(await w.run('06:00'), 0, w.log.join('\n'));
  assert.deepEqual(w.asked, ['expected?date=2026-12-23', 'defaulters?date=2026-12-23']);
  const exp = w.db._dump('repayment_snapshots').find(r => r.snapshot_type === 'today');
  assert.deepEqual([exp.ref, exp.docket_no, exp.due_summary, exp.nc, exp.payment_expected, exp.todays_status, exp.zone, exp.snapshot_date], ['1', 'D1', '3-6', 1, 100, 'underpaid', 'Z', '2026-12-23']);
  const cur = w.db._dump('defaulter_snapshots').filter(r => r.snapshot_type === 'current');
  assert.equal(cur.length, 2001); assert.equal(new Set(cur.map(r => r.upload_batch)).size, 1);
  assert.deepEqual([cur[0].status, cur[0].ds, cur[0].dc, cur[0].payment_exp, cur[0].t_payment, cur[0].weekday, cur[0].due_date], ['Partial Defaulter', '3-6', 3, 1200, 300, 'WED', null]);
  assert.equal(w.db._dump('followup_status').filter(r => r.status).length, 2001);
  assert.equal(w.state['defaulters-current'].rows, 2001);
  // db/RUN-ME-085: a deck's ids begin with the clock, so they are written side by side, and no two are alike.
  const clock = at('06:00').toString(16).padStart(12, '0');
  assert.ok(cur.every(r => r.id.replace('-', '').startsWith(clock) && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(r.id)), cur[0].id);
  assert.equal(new Set(w.db._dump('defaulter_snapshots').map(r => r.id)).size, 4002);
  assert.match(timeUuid(at('06:00')), /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

test('tomorrow is asked for tomorrow', async () => {
  const w = world(); await w.run('20:00');
  assert.ok(w.asked.includes('expected?date=2026-12-24'));
});

test('a lost answer is sent again and stored once', async () => {
  const w = world({ pmo: n => (n === 1 ? [504, '<html>'] : null) });
  assert.equal(await w.run('12:00'), 0, w.log.join('\n'));
  assert.equal(w.db._dump('repayment_snapshots').length, 1);
  assert.equal(w.sent[0].batch, w.sent[1].batch);
});

test('Hope down, short, wrong day or changed: nothing is sent', async () => {
  for (const [why, hope, re] of [
    ['down', () => [502, 'bad gateway'], /HTTP 502/],
    ['short', () => [200, { date: '2026-12-23', total_records: 9, rows: [E(1)] }], /not the whole report/],
    ['day', () => [200, { date: '2026-12-22', total_records: 0, rows: [] }], /did not answer/],
    ['field', () => [200, { date: '2026-12-23', total_records: 1, rows: [{ loan_id: 1 }] }], /no longer sends/],
    ['key', () => [401, { message: 'Invalid' }], /HTTP 401/]]) {
    const w = world({ hope });
    assert.equal(await w.run('12:00'), 2, why); assert.equal(w.sent.length, 0, why); assert.match(w.log.join('\n'), re);
    if (why === 'key') assert.equal(w.waits, 0, 'a refused key is not tried again');
  }
});

test('a big fall in defaulters is held until somebody accepts it; none at all is never believed', async () => {
  const w = world({ defaulters: many(69, i => D(i)) });
  const only = { only: ['defaulters-current'] };
  assert.equal(await w.run('12:00', { 'defaulters-current': { rows: 100 } }, only), 1);
  assert.match(w.log.join('\n'), /HELD: 69 defaulters, 100 last time/); assert.equal(w.sent.length, 0);
  assert.equal(await w.run('12:00', { 'defaulters-current': { rows: 100 } }, { ...only, acceptDrop: true }), 0);
  const none = world({ defaulters: [] });
  assert.equal(await none.run('12:00', {}, { ...only, acceptDrop: true }), 1); assert.equal(none.sent.length, 0);
});

test('one report failing does not stop the other', async () => {
  const w = world({ expected: [E(1, { due_summary: '2026-06-03' })] });
  assert.equal(await w.run('12:00'), 1);
  assert.equal(w.db._dump('repayment_snapshots').length, 0); assert.equal(w.db._dump('defaulter_snapshots').length, 1);
});

test('one loan on two lines is one customer; plain http off this machine is refused', async () => {
  assert.equal(toRows('expected', 'd', { date: 'd', total_records: 2, rows: [E(1), E(1)] }).length, 1);
  await assert.rejects(world().run('12:00', {}, { env: { ...ENV, HOPE_FEED_URL: 'http://hope.invalid' } }), /https/);
});

test('the Upload page is told when the reports last came, and when they are late', async () => {
  const w = world(); const ADMIN = { code: 'A', name: 'A', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] };
  const ask = t => portalApi(w.db, ADMIN, 'uploadStatus', {}, at(t));
  assert.equal((await ask('12:00')).pulled, null, 'never pulled: nothing said');
  const stamp = t => ['expected-today', 'defaulters-current'].map(k => ({ key: 'INGEST_' + k, value: JSON.stringify({ at: at(t), rows: 5 }) }));
  const late = async (last, t) => { await w.db.from('settings').upsert(stamp(last), { onConflict: 'key' }); return (await ask(t)).pulled.map(p => p.late); };
  assert.deepEqual(await late('10:01', '10:31'), [false, false], 'the next pull is still running');
  assert.deepEqual(await late('10:01', '10:46'), [false, false], '45 minutes is allowed');
  assert.deepEqual(await late('10:01', '10:47'), [true, true], 'more is late');
  assert.deepEqual(await late('06:01', '06:40'), [false, false]);
  assert.deepEqual(await late('20:00', '22:30'), [false, false], 'nothing is due after the 20:00 pull');
  assert.deepEqual(await late('19:31', '20:30'), [true, true], 'but a missed 20:00 is late');
  await w.db.from('settings').upsert(stamp('00:00').map(r => ({ ...r, value: JSON.stringify({ at: at('00:00') - 4 * 3600000, rows: 5 }) })), { onConflict: 'key' });
  assert.deepEqual((await ask('05:00')).pulled.map(p => p.late), [false, false], 'the night is not late');
  assert.deepEqual((await ask('07:00')).pulled.map(p => p.late), [true, true], 'but a missed 06:00 is');
  assert.deepEqual((await ask('06:35')).pulled.map(p => p.late), [true, true], 'and is said at once');
  assert.ok(/pulledLines_\(d\.pulled\)/.test(readFileSync(new URL('../public/upload.html', import.meta.url), 'utf8')));
});
