/* THE PHONES THAT HAVE NOT SENT, IN A REAL BROWSER (handbook Part 316, addendum): the REAL public/app.html and public/mod/bundlerep.js against the REAL server over the
   repository's own fake database. The owner, 29 Dec 2026: "i need sortable headers here: Phones that have not sent yet (273) and excel export, so that i can send
   those names i need people to update their apps" ... "please exclude role ADMIN in data usage". Held:

     1. the Mobile data part lists the phones waiting, without the ADMIN's phone and without the ADMIN anywhere;
     2. a press on a header sorts the list by it, a second press the other way;
     3. Excel downloads those names, in the language of the switch, in the order on the screen;
     4. at phone width the page does not scroll sideways.

   Lives OUTSIDE test/ on purpose: it needs a browser. To run it: node tools/browser-checks/portal-bundle-waiting.mjs (CHROME and SHOTS as the others).
   Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const SHOTS = process.env.SHOTS || '';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));

const NOW = Date.now();
const made = new Date(NOW - 60 * 60 * 1000).toISOString();
const phone = (user_id, staff_name, staff_role, zone, team, data_usage) => ({ user_id, created_at: made, staff_id: null, staff_name, staff_role, zone, team, data_usage });
const data = {
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [{ team: 'KONGOWE', zone: 'DAR EAST', team_code: 'KON 1' }],
  roles: [{ role: 'ADMIN', tabs: [] }],
  access_codes: [{ code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [], supervisor: null }],
  bundle_requests: [], audit_log: [], call_logs: [], call_users: [], claudian_chats: [], staff_registry: [],
  phone_data_use: [
    phone('U1', 'BAHATI OFFICER', 'FIELD OFFICER', 'DAR EAST', 'KONGOWE', { state: 'old' }),
    phone('U2', 'ASHA OFFICER', 'PMO COLLECTION', 'DAR EAST', 'KONGOWE', { state: 'wait' }),
    phone('U3', 'CHAUSIKU OFFICER', 'FIELD OFFICER', 'DAR EAST', 'KONGOWE', { state: 'cannot' }),
    phone('U4', 'THE ADMIN HANDSET', 'ADMIN', null, null, { state: 'old' }),
  ],
};
const db = fakeDb(data, { rpc: { call_board_rollup: () => ({ w: [], t: [], min: 5, pf: true }) } });
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 500) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on('pageerror', e => errs.push(String(e)));
page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
page.setDefaultTimeout(12000);
await page.goto(base + '/portal');
await page.waitForSelector('#code');
await page.fill('#code', 'ADM1');
await page.click('#inBtn');
await page.waitForFunction(() => typeof S === 'object' && !!S.me);
await page.evaluate(() => go('bundlerep'));
await page.waitForSelector('#view button[onclick="return brPart_(\'data\')"]');
await page.click('#view button[onclick="return brPart_(\'data\')"]');
await page.waitForSelector('#brWaiting');

const names = () => page.evaluate(() => [...document.querySelectorAll('#brWaiting tbody tr')].map(tr => tr.children[1].textContent));
const head = await page.evaluate(() => document.querySelector('#brWaiting .card-h').textContent.replace(/\s+/g, ' '));
check('1a. three phones are waiting, the ADMIN\'s left out', /Phones that have not sent yet \(3\)/.test(head), head);
check('1b. no ADMIN name anywhere on the screen', !(await page.evaluate(() => document.getElementById('view').textContent)).includes('THE ADMIN HANDSET'));
if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'bundle-waiting.png'), fullPage: true });

await page.click('#brWaiting th[data-bsort="name"]');
const byName1 = await names();
await page.click('#brWaiting th[data-bsort="name"]');
const byName2 = await names();
check('2. a press on Name sorts by name, a second press the other way', JSON.stringify(byName1.slice().reverse()) === JSON.stringify(byName2) && JSON.stringify([...byName1].sort()) === JSON.stringify([...byName2].sort()) && byName1.length === 3, byName1.join() + ' | ' + byName2.join());

const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#brWaiting button[data-xls="brWaiting"]')]);
const file = await dl.path();
const text = fs.readFileSync(file, 'utf8');
const inFile = [...text.matchAll(/<td>((?:ASHA|BAHATI|CHAUSIKU) OFFICER)<\/td>/g)].map(m => m[1]);
check('3a. Excel carries the three names in the order on the screen', JSON.stringify(inFile) === JSON.stringify(byName2), inFile.join());
check('3b. and speaks English only', /Old app, needs the update/.test(text) && !/Programu ya zamani|Hajaruhusu/.test(text) && !/THE ADMIN HANDSET/.test(text), text.slice(0, 120));

await page.setViewportSize({ width: 390, height: 800 });
await page.waitForTimeout(300);
const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('4. at phone width nothing scrolls sideways', over <= 0, over);
if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'bundle-waiting-phone.png') });
check('5. no page error anywhere', errs.length === 0, errs.join(' | '));

await browser.close();
server.close();
for (const l of ok) console.log('  ok   ' + l);
for (const l of fail) console.log('  FAIL ' + l);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed of ' + (ok.length + fail.length));
process.exit(fail.length ? 1 : 0);
