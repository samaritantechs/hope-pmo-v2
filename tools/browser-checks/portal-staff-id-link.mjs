/* WHOSE HR RECORD A SIGN-IN CARRIES, IN A REAL BROWSER (handbook Part 314): the REAL public/app.html and public/mod/admin.js against the REAL server over the
   repository's own fake database. The owner, 23 Dec 2026: "Solve it now And solve how we tackle such in the future too bro".

     1. User management shows each sign-in's HR record under its name, with a red chip where HR's name has nothing in common with the sign-in's;
     2. Edit has "Remove Staff ID": it takes the record off that sign-in only, and keeps it in the log;
     3. giving a code to another person drops the last holder's record, and the toast says so;
     4. on the Dashboard card, an ID under another name is refused in words, and a person's own ID sitting on a stranger's sign-in moves to them.

   Lives OUTSIDE test/ on purpose: it needs a browser. To run it: node tools/browser-checks/portal-staff-id-link.mjs (CHROME and SHOTS as the others). Made-up people only. */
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

const teams = ['KONGOWE', 'HIMO'].map((team, i) => ({ team, zone: i ? 'NORTH' : 'DAR CENTER', gmo: null, opm: null, recovery: null, manager: null, credit: null, expected: null, bike: null, team_code: 'TC-' + i + '000' + i }));
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams,
  access_codes: [
    { code: 'ADM1', name: 'DAUDI A', role: 'ADMIN', teams: [], tabs: [], supervisor: null, staff_id: null },
    { code: 'MGR1', name: 'FIKIRI', role: 'MANAGER', teams: ['HIMO'], tabs: [], supervisor: null, staff_id: 'AA/001/2026' },
    { code: 'MGR2', name: 'RASHIDI ZAWADI', role: 'MANAGER', teams: ['KONGOWE'], tabs: [], supervisor: null, staff_id: null },
    { code: 'GMO1', name: 'ASHA KIMARO', role: 'GMO', teams: ['KONGOWE'], tabs: [], supervisor: null, staff_id: 'AA/003/2026' },
  ],
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'GMO', tabs: ['dashboard'] }, { role: 'MANAGER', tabs: ['dashboard'] }],
  staff_registry: [
    { id: 'AA/001/2026', name: 'RASHIDI OMARI ZAWADI', role: 'Manager', zone: 'DAR CENTER', status: 'Active', phone: '0712000001' },
    { id: 'AA/003/2026', name: 'ASHA KIMARO', role: 'GMO', zone: 'DAR CENTER', status: 'Active', phone: '0712000003' },
    { id: 'AA/004/2026', name: 'TUNU PILI', role: 'Manager', zone: 'NORTH', status: 'Active', phone: '0712000004' },
  ],
  staff_id_dedupe_log: [],
  audit_log: [], call_users: [], call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [],
  demand_notices: [], loans: [], received_payments: [], complaints: [], customer_locations: [], hints: [], performance_records: [], team_holders: [], claudian_chats: [],
});
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 700) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = async (page, name) => {
  if (!process.env.SHOTS) return;
  await page.screenshot({ path: path.join(process.env.SHOTS, name), fullPage: false });
};
async function pageOf(label, width) {
  const ctx = await browser.newContext({ viewport: { width: width || 1366, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.on('dialog', d => d.accept());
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
const linkOn = c => db._dump('access_codes').find(x => x.code === c).staff_id;
const toastSays = (page, re) => page.waitForFunction(src => new RegExp(src).test((document.getElementById('toast') || document.body).textContent), re.source);
const rowText = (page, code) => page.evaluate(c => { const b = document.querySelector('#acBody button[data-code="' + c + '"]'); return b ? b.closest('tr').cells[0].innerText.replace(/\s+/g, ' ').trim() : ''; }, code);

await section('1', async () => {
  const page = await pageOf('admin');
  await signIn(page, 'ADM1');
  await page.evaluate(() => go('usermgmt'));
  await page.waitForSelector('#acBody button[data-code="MGR1"]');
  const a = await rowText(page, 'MGR1'), g = await rowText(page, 'GMO1'), r = await rowText(page, 'MGR2');
  check('1a. a sign-in shows the HR record it carries, and a name with nothing in common is marked', /FIKIRI HR: RASHIDI OMARI ZAWADI · AA\/001\/2026 .*name does not match/i.test(a), a);
  check('1b. a matching one shows without the chip, and one with no link shows no line', /HR: ASHA KIMARO · AA\/003\/2026$/i.test(g) && !/HR:/.test(r), g + ' | ' + r);
  await shot(page, 'staffid-list.png');

  await page.click('#acBody button[data-code="MGR1"]');
  await page.waitForSelector('#kUnlink');
  const drawer = await page.evaluate(() => document.getElementById('kUnlink').closest('.fld').innerText.replace(/\s+/g, ' ').trim());
  check('2a. Edit shows the HR record and a Remove button', /HR record .*RASHIDI OMARI ZAWADI · AA\/001\/2026 .*Remove Staff ID/i.test(drawer), drawer);
  await shot(page, 'staffid-edit.png');
  await page.click('#kUnlink');
  await toastSays(page, /Staff ID removed/);
  await page.waitForFunction(() => { const b = document.querySelector('#acBody button[data-code="MGR1"]'); return b && !/HR:/.test(b.closest('tr').cells[0].innerText); });
  check('2b. the record is off that sign-in only, and kept in the log', linkOn('MGR1') === null && linkOn('GMO1') === 'AA/003/2026' && db._dump('staff_id_dedupe_log').length === 1, JSON.stringify(db._dump('staff_id_dedupe_log')));

  await page.click('#acBody button[data-code="GMO1"]');
  await page.waitForSelector('#kName');
  await page.fill('#kName', 'MPYA KABISA');
  await page.click('#kSave');
  await toastSays(page, /last holder's Staff ID was removed/);
  await page.waitForFunction(() => { const b = document.querySelector('#acBody button[data-code="GMO1"]'); return b && /MPYA KABISA/.test(b.closest('tr').cells[0].innerText); });
  check('3. a code given to another person drops the last holder\'s record', linkOn('GMO1') === null && !/HR:/.test(await rowText(page, 'GMO1')), String(linkOn('GMO1')));
});

await section('4', async () => {
  db._dump('access_codes').find(x => x.code === 'MGR1').staff_id = 'AA/001/2026';
  const page = await pageOf('manager', 390);
  await signIn(page, 'MGR2');
  await page.waitForSelector('#myStaffIdSave');
  const box = () => page.evaluate(() => { const b = document.getElementById('myStaffIdSave'); return b.closest('.kpi').querySelector('input'); });
  void box;
  await page.evaluate(() => { document.getElementById('myStaffIdSave').closest('.kpi').querySelector('input').value = 'AA/004/2026'; });
  await page.click('#myStaffIdSave');
  await toastSays(page, /under another name in the staff registry/);
  check('4a. an ID under another name is refused in words, nothing written', linkOn('MGR2') === null && linkOn('MGR1') === 'AA/001/2026', String(linkOn('MGR2')));
  await shot(page, 'staffid-refused.png');
  await page.evaluate(() => { document.getElementById('myStaffIdSave').closest('.kpi').querySelector('input').value = 'AA/001/2026'; });
  await page.click('#myStaffIdSave');
  await toastSays(page, /Saved: RASHIDI OMARI ZAWADI/);
  check('4b. their own ID moves to them off the stranger\'s sign-in', linkOn('MGR2') === 'AA/001/2026' && linkOn('MGR1') === null, linkOn('MGR2') + ' / ' + linkOn('MGR1'));
});

check('5. no page error anywhere', errs.length === 0, errs.join(' || '));
await browser.close();
await new Promise(r => server.close(r));
for (const o of ok) process.stdout.write('  ok   ' + o + '\n');
for (const f of fail) process.stdout.write('  FAIL ' + f + '\n');
process.stdout.write('\n' + ok.length + ' passed, ' + fail.length + ' failed of ' + (ok.length + fail.length) + '\n');
process.exit(fail.length ? 1 : 0);
