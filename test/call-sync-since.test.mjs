/* WHAT A HOPE CALLS SYNC SENDS (handbook Part 372). The page's own functions, run in a sandbox with a phone's call log made up here: the whole week on a day's
   first sync that the server takes, today's calls (and the two hours before midnight) on the day's later ones. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const CALL = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public/call.html'), 'utf8');
const lineOf = (src, start) => { const l = src.split('\n').find(x => x.startsWith(start)); assert.ok(l, start + ' is in the page'); return l; };
const fnOf = (src, name) => { const m = src.match(new RegExp('\\nfunction ' + name + '\\([^)]*\\)\\{[\\s\\S]*?\\n\\}')); assert.ok(m, name + ' is in the page'); return m[0]; };
const at = (y, m, d, h = 12, mi = 0) => new Date(y, m - 1, d, h, mi).getTime();
const tick = () => new Promise(r => setImmediate(r));
const HOUR = 60 * 60 * 1000;

/** A phone: its call log, its storage, what the server was sent and answers, and the clock the page reads. */
function phone({ now, log, userId = 'U-ONE', answers = [], brokenStore = false }) {
  const clock = { now }, ls = new Map(), reads = [], sent = [], pings = [];
  let n = 0;
  class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.now); } static now() { return clock.now; } }
  const bridge = {
    hasCallLogPermission: () => '1',
    getCalls: (since, max) => { reads.push({ since, max }); return JSON.stringify(log.filter(c => c.ts >= since).sort((a, b) => b.ts - a.ts).slice(0, max)); },
    setWatermark: () => {},
  };
  const ctx = vm.createContext({
    Date: FakeDate, JSON, Math, Promise, String, Number, Error, console, S: { boot: { userId }, permOk: null }, DEV: 'dev-1',
    nativeBridge: () => bridge, setSyncStatus: () => {}, summaryVersionCheck_: () => {}, listVersionCheck_: () => {}, starsFromSync_: () => {},
    localStorage: { getItem: k => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => { if (brokenStore) throw new Error('QuotaExceededError'); ls.set(k, String(v)); } },
    srv: (fn, dev, calls) => { if (!calls.length) { pings.push(fn); return Promise.resolve({ ok: true, added: 0, watermark: 1 }); } sent.push(calls.map(c => c.ts)); const a = answers.length ? answers[Math.min(n++, answers.length - 1)] : true; return a === 'fails' ? Promise.reject(new TypeError('Failed to fetch')) : Promise.resolve(a ? { ok: true, added: 1, watermark: 5 } : { ok: false, error: 'DEVICE_NOT_REGISTERED' }); },
  });
  vm.runInContext([fnOf(CALL, 'startOfWeekMs_'), lineOf(CALL, 'var SYNC_DAY_KEY = '), fnOf(CALL, 'syncDayMark_'), fnOf(CALL, 'syncSinceMs_'), fnOf(CALL, 'versionPing_'), fnOf(CALL, 'doSync')].join('\n'), ctx);
  return { ctx, clock, ls, reads, sent, pings, sync: async () => { await vm.runInContext('doSync()', ctx); await tick(); } };
}

// Wednesday 13 January 2027 at 12:00 on the phone's clock; the week began on Monday 11 January.
const WED = at(2027, 1, 13);
const MON = at(2027, 1, 11, 9), TUE_MORNING = at(2027, 1, 12, 9), TUE_NIGHT = at(2027, 1, 12, 23, 10), TODAY_1 = at(2027, 1, 13, 8), TODAY_2 = at(2027, 1, 13, 11);
const call = ts => ({ ts, dur: 30, dir: 'out', num: '0712000001', outcome: 'CONNECTED' });

test('a day\'s first sync is the whole week, as every sync was; the later ones send today\'s and the two hours before midnight', async () => {
  const p = phone({ now: WED, log: [call(MON), call(TUE_MORNING), call(TUE_NIGHT), call(TODAY_1), call(TODAY_2)] });
  await p.sync();
  assert.equal(p.reads[0].since, at(2027, 1, 11, 0), 'the week from Monday 00:00');
  assert.deepEqual(p.sent[0], [TODAY_2, TODAY_1, TUE_NIGHT, TUE_MORNING, MON], 'every call of the week, newest first');
  await p.sync();
  assert.equal(p.reads[1].since, at(2027, 1, 12, 22), 'two hours before today\'s midnight');
  assert.deepEqual(p.sent[1], [TODAY_2, TODAY_1, TUE_NIGHT], 'today\'s calls and the one that ran past midnight; Monday\'s and Tuesday morning\'s are not sent again');
});

test('the next day begins with the whole week again, so a call that never got through is offered again', async () => {
  const p = phone({ now: WED, log: [call(MON), call(TODAY_1)] });
  await p.sync(); await p.sync();
  assert.deepEqual(p.sent[1], [TODAY_1]);
  p.clock.now = at(2027, 1, 14, 7, 30);
  await p.sync();
  assert.deepEqual(p.sent[2], [TODAY_1, MON], 'Thursday\'s first sync is the week again');
});

test('a sync the server did not take is not counted: the next one sends the whole week again', async () => {
  for (const answer of [false, 'fails']) {
    const p = phone({ now: WED, log: [call(MON), call(TODAY_1)], answers: [answer, true, true] });
    await p.sync();
    await p.sync();
    assert.deepEqual(p.sent[1], [TODAY_1, MON], String(answer) + ': the week once more');
    await p.sync();
    assert.deepEqual(p.sent[2], [TODAY_1], 'and today\'s only after the server has taken it');
  }
});

test('another person signed in on the phone, and storage that keeps nothing, send the whole week', async () => {
  const p = phone({ now: WED, log: [call(MON), call(TODAY_1)] });
  await p.sync(); await p.sync();
  p.ctx.S.boot = { userId: 'U-TWO' };
  await p.sync();
  assert.deepEqual(p.sent[2], [TODAY_1, MON], 'their own first sync is the week');
  const q = phone({ now: WED, log: [call(MON), call(TODAY_1)], brokenStore: true });
  await q.sync(); await q.sync(); await q.sync();
  assert.deepEqual(q.sent.map(x => x.length), [2, 2, 2], 'nothing can be remembered: as it was before');
});

test('no call yet today: the week\'s newest call still goes, so the phone is still heard from', async () => {
  const p = phone({ now: WED, log: [call(MON), call(TUE_MORNING)] });
  await p.sync(); await p.sync(); await p.sync();
  assert.deepEqual(p.sent[1], [TUE_MORNING], 'one call, the newest of the week');
  assert.deepEqual(p.sent[2], [TUE_MORNING]);
  assert.deepEqual(p.reads.slice(-2).map(r => r.max), [2000, 1], 'today\'s read, then one call of the week');
});

test('a week with no call asks only the small question, and marks nothing', async () => {
  const p = phone({ now: WED, log: [call(MON - 7 * 24 * HOUR)] });
  await p.sync(); await p.sync();
  assert.deepEqual(p.sent, []); assert.equal(p.pings.length, 2);
  assert.equal(p.ls.size, 0, 'nothing was sent, so the next sync looks at the whole week again');
  assert.deepEqual(p.reads.map(r => r.since), [at(2027, 1, 11, 0), at(2027, 1, 11, 0)]);
});

test('on a Monday the week is today: every sync sends it', async () => {
  const p = phone({ now: at(2027, 1, 11, 15), log: [call(at(2027, 1, 11, 9)), call(at(2027, 1, 10, 23))] });
  await p.sync(); await p.sync();
  assert.deepEqual(p.reads.map(r => r.since), [at(2027, 1, 11, 0), at(2027, 1, 11, 0)], 'never before Monday 00:00, as before');
  assert.deepEqual(p.sent.map(x => x.length), [1, 1]);
});
