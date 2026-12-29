/* WEEKLY ACCOMMODATION ON A WEEK SAVED BEFORE IT ENDED, IN A REAL BROWSER (handbook Part 309): the REAL public/app.html and public/mod/accom.js against the REAL server
   over the repository's own fake database. Last week's figures were saved on its Wednesday (sales 10 of 100); the book holds Saturday's sales too (190 of 200).

     1. when the week cannot be worked out, the leader's card says so and leaves the percentages blank;
     2. when it can, the leader's card reads the whole week (95.0%);
     3. Finance's report reads the same whole week, and carries no note.

   Lives OUTSIDE test/ on purpose: it needs a browser. To run it: node tools/browser-checks/portal-accom-whole-week.mjs (CHROME and SHOTS as the others). Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));
const { weekMondayKey, addDaysKey } = await import(path.join(ROOT, 'api/_lib/time.js'));

const week = addDaysKey(weekMondayKey(Date.now()), -7);                                  // the last full week, whatever day this is run
const saturday = addDaysKey(week, 5);
const team = (name) => ({ team: name, zone: 'DAR CENTER', team_code: name.slice(0, 3) + ' 1', gmo: 'ASHA KIMARO', manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null });
const data = {
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'SALES_TARGET_WEEKLY', value: '100' },
    { key: 'ACCOMMODATION_BENCHMARKS', value: JSON.stringify({ GMO: { sales: 90, collection: 90, recovery: 90, amount: 50000 } }) }],
  teams: [team('KONGOWE'), team('KIBAHA')],
  access_codes: [
    { code: 'GMO1', name: 'ASHA KIMARO', role: 'GMO', teams: ['KONGOWE', 'KIBAHA'], tabs: [], supervisor: null },
    { code: 'FIN1', name: 'FINANCE CLERK', role: 'FIN CLERK', teams: [], tabs: [], supervisor: null },
  ],
  roles: [{ role: 'GMO', tabs: ['accom'] }, { role: 'FIN CLERK', tabs: ['accomrep'] }],
  performance_records: ['KONGOWE', 'KIBAHA'].map(t => ({ period: 'week', period_start: week, metric: 'sales', scope: 'team', name: t, position: null, value: 10, basis: 100, pct: 10, recorded_at: addDaysKey(week, 2) + 'T10:00:00.000Z' })),
  loans: [{ team: 'KONGOWE', principal_amt: 100, loan_amt: 100, approved_date: saturday, stage: 'disbursed' }, { team: 'KIBAHA', principal_amt: 90, loan_amt: 90, approved_date: saturday, stage: 'disbursed' }],
  accommodation_payouts: [], staff_registry: [], audit_log: [], call_users: [], call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [],
  demand_notices: [], received_payments: [], complaints: [], customer_locations: [], hints: [], team_holders: [], claudian_chats: [], leadership_onboarding: [],
};
const db = fakeDb(data);
const broken = fakeDb(data, { missingTables: ['loans'] });
let isBroken = true;
supabase.from = t => (isBroken ? broken : db).from(t);
supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 500) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, name) }); };
async function pageOf(label) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.setDefaultTimeout(12000);
  return page;
}
async function signIn(page, code) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', code);
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
}
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); } };
const cardText = page => page.evaluate(() => (document.querySelector('.card') || document.body).innerText.replace(/\s+/g, ' '));

await section('1 and 2', async () => {
  const page = await pageOf('gmo');
  await signIn(page, 'GMO1');
  await page.evaluate(() => go('accom'));
  await page.waitForFunction(() => document.querySelectorAll('#view .kpi').length === 5 && /Sales/i.test(document.getElementById('view').innerText));
  const before = await cardText(page);
  // the page says the server's note itself, in the language shown (English when the page opens), from the fact the server sends beside it (handbook Part 340)
  check('1. a week that cannot be worked out is said, in one language, with the percentages blank', /\u26a0 Last week's figures could not be worked out in full just now, so some percentages are left blank; open it again in a minute\./.test(before)
    && !/Takwimu za wiki nzima| \/ /.test(before) && !/95\.0%|10\.0%/.test(before), before);
  await shot(page, 'accom-leader-cannot.png');
  isBroken = false;
  await page.evaluate(() => render({ force: true }));
  await page.waitForFunction(() => /95\.0%/.test(document.body.innerText));
  const after = await cardText(page);
  check('2. the leader reads the whole week: 95.0% sales, not the Wednesday 10%', /95\.0%/.test(after) && !/10\.0%/.test(after) && !/full just now/i.test(after), after);
  await shot(page, 'accom-leader-whole.png');
});

await section('3', async () => {
  isBroken = false;
  const page = await pageOf('finance');
  await signIn(page, 'FIN1');
  await page.evaluate(() => go('accomrep'));
  await page.waitForFunction(() => /ASHA KIMARO/.test(document.body.innerText));
  const text = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  check('3. Finance reads the same whole week and no note', /95\.0/.test(text) && !/full just now/i.test(text), text.slice(0, 400));
  const total = await page.evaluate(() => { const tr = document.querySelector('#mainCard tr.totrow'); return tr && /TOTAL/.test(tr.innerText) ? tr.innerText.replace(/\s+/g, ' ') : ''; });   // the list's total row, named in the language chosen since Part 338 (English when the page opens)
  check('3b. the bottom row averages the percentages (~) and adds none up', !!total && /~95\.0(?![0-9])/.test(total) && !/190\.0|285\.0/.test(total), total);
  await shot(page, 'accom-report.png');
});

check('4. no page error anywhere', errs.length === 0, errs.join(' || '));
await browser.close();
await new Promise(r => server.close(r));
for (const o of ok) process.stdout.write('  ok   ' + o + '\n');
for (const f of fail) process.stdout.write('  FAIL ' + f + '\n');
process.stdout.write('\n' + ok.length + ' passed, ' + fail.length + ' failed of ' + (ok.length + fail.length) + '\n');
process.exit(fail.length ? 1 : 0);
