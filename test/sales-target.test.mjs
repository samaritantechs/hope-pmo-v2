// THE SALES TARGET BUILT IN, held to the owner's words and in step everywhere it is used.
//   "sales target is 25m a week per team - daily 5m"                       -- the owner, 24 December 2026
// Before that day the built-in week was 100,000,000 (20m a day), and the Settings card started its month box at 400,000,000,
// which a press of Save wrote into Settings whether anybody had meant it or not.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fakeDb } from './fake-db.mjs';
import { SALES_TARGET_DAILY, SALES_TARGET_WEEKLY_DEFAULT, SALES_TARGET_MONTHLY_DEFAULT } from '../api/_lib/targets.js';
import { SALES_TARGET_DEFAULT, TARGETS_DEFAULT } from '../api/_lib/claudian-knowledge.js';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-24T09:00:00Z');
const ADMIN = { code: 'ADM1', name: 'DAUDI A', role: 'ADMIN', teams: null, tabs: [] };

test('25m a week per team, 5m a day, four weeks a month', () => {
  assert.equal(SALES_TARGET_DAILY, 5000000);
  assert.equal(SALES_TARGET_WEEKLY_DEFAULT, 25000000);
  assert.equal(SALES_TARGET_MONTHLY_DEFAULT, 100000000);
  assert.equal(SALES_TARGET_DEFAULT, SALES_TARGET_WEEKLY_DEFAULT, 'the helper quotes the same week');
  assert.equal(TARGETS_DEFAULT.salesAmount, SALES_TARGET_DAILY, 'and the same day');
});

test('the Settings card starts its boxes at the same figures, so that Save cannot write another', () => {
  const admin = read('public/mod/admin.js');
  const dflt = key => (admin.match(new RegExp("key:'" + key + "'[^}]*?dflt:'(\\d+)'")) || [])[1];
  assert.equal(dflt('SALES_TARGET_WEEKLY'), String(SALES_TARGET_WEEKLY_DEFAULT));
  assert.equal(dflt('SALES_TARGET_MONTHLY'), String(SALES_TARGET_MONTHLY_DEFAULT));
  assert.equal(dflt('TARGET_SALES_AMOUNT_DAILY'), String(SALES_TARGET_DAILY));
});

test('no screen keeps a sales target of its own written out in figures', () => {
  const dir = new URL('../api/_lib/', import.meta.url);
  const bad = [];
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.js') && x !== 'targets.js')) {
    read('api/_lib/' + f).split('\n').forEach((line, i) => {
      if (/SALES_TARGET[A-Z_]*['"]?\s*[,)]?.*\b\d{7,}\b/.test(line) && !/^\s*(\/\/|\*|\/\*)/.test(line)) bad.push(f + ':' + (i + 1) + ' ' + line.trim().slice(0, 90));
    });
  }
  assert.deepEqual(bad, [], 'read the figure from api/_lib/targets.js');
});

test('with nothing typed in Settings, the month report divides by 25m a week', async () => {
  const d = await portalApi(fakeDb({ settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }], teams: [{ team: 'KONGOWE', zone: 'DAR CENTER' }] }), ADMIN, 'monthReport', {}, NOW);
  assert.equal(d.teamTrend.weeklyTarget, SALES_TARGET_WEEKLY_DEFAULT);
});
