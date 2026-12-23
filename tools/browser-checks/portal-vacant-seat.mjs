/* A VACANT SEAT ON THE ACCESS CODE, IN A REAL BROWSER (handbook Part 308): the REAL public/app.html and public/mod/admin.js against the REAL server over the repository's
   own fake database. The owner, 23 Dec 2026: "At access codes, sometimes the role is vacant I need that opt since I saw writing text No-PMO still takes that leader to admin".

     1. a new code's form has the Vacant tick; ticking it writes VACANT, closes the name box and the HR search; unticking opens them again;
     2. an existing code is marked vacant and saved: the list shows the chip, the form opens ticked, and the last holder is off the teams (the server, not the page);
     3. the approver picker offers no empty seat.

   Lives OUTSIDE test/ on purpose: it needs a browser. To run it: node tools/browser-checks/portal-vacant-seat.mjs (CHROME and SHOTS as the others). Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));

const TEAM_CODES = ['TC-KONG-01', 'TC-KIBA-02', 'TC-TEME-03', 'TC-HIMO-04', 'TC-MBIN-05', 'TC-KILW-06', 'TC-KIGO-07'];
const teams = ['KONGOWE', 'KIBAHA', 'TEMEKE', 'HIMO', 'MBINGA', 'KILWA', 'KIGOMA'].map((team, i) => ({
  team, zone: i % 2 ? 'NORTH' : 'DAR CENTER', gmo: i === 0 ? 'ASHA KIMARO' : null, opm: null, recovery: null, manager: null, credit: null, expected: null, bike: null, team_code: TEAM_CODES[i] }));
const CODES = { admin: 'ADM1', um: 'UMC1', set: 'SET1' };
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams,
  access_codes: [
    { code: CODES.admin, name: 'DAUDI A', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
    { code: CODES.um, name: 'USER CLERK', role: 'UM CLERK', teams: [], tabs: [], supervisor: null },
    { code: CODES.set, name: 'SETTINGS CLERK', role: 'SET CLERK', teams: [], tabs: [], supervisor: null },
    { code: 'GMO1', name: 'ASHA KIMARO', role: 'GMO', teams: ['KONGOWE'], tabs: [], supervisor: null },
    { code: 'MGR1', name: 'NURU MGR', role: 'MANAGER', teams: ['HIMO'], tabs: [], supervisor: null },
    { code: 'MGR2', name: 'No-PMO', role: 'MANAGER', teams: ['KILWA'], tabs: [], supervisor: null },
  ],
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'UM CLERK', tabs: ['usermgmt'] }, { role: 'SET CLERK', tabs: ['settings'] }, { role: 'GMO', tabs: [] }, { role: 'MANAGER', tabs: [] }],
  staff_registry: [], audit_log: [], call_users: [], call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [],
  demand_notices: [], loans: [], received_payments: [], complaints: [], customer_locations: [], hints: [], performance_records: [], team_holders: [], claudian_chats: [],
});
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
/* The page and its modules may be another copy (APP_FILE / MOD_DIR), so the check can be seen red on the page as it was. */
if (process.env.APP_FILE || process.env.MOD_DIR) {
  const orig = server.listeners('request')[0];
  server.removeAllListeners('request');
  server.on('request', (req, res) => {
    const u = req.url.split('?')[0];
    if (process.env.APP_FILE && (u === '/portal' || u === '/dashboard' || u === '/app.html')) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(fs.readFileSync(process.env.APP_FILE));
    }
    const m = /^\/mod\/([a-z0-9-]+\.js)$/.exec(u);
    if (process.env.MOD_DIR && m && fs.existsSync(path.join(process.env.MOD_DIR, m[1]))) {
      res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(fs.readFileSync(path.join(process.env.MOD_DIR, m[1])));
    }
    return orig(req, res);
  });
}

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 700) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = async (page, name) => {
  if (!process.env.SHOTS) return;
  await page.screenshot({ path: path.join(process.env.SHOTS, name), fullPage: false });
};
/** A page of its own for each person (a new context is a new browser: its own storage, its own S), with a log of every portal function it asks for. */
async function pageOf(label) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  const asked = [];
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.on('request', r => {
    if (!/\/api\/portal$/.test(r.url()) || r.method() !== 'POST') return;
    try { asked.push(JSON.parse(r.postData() || '{}').fn); } catch (e) { /* not ours */ }
  });
  page.setDefaultTimeout(12000);
  return { page, asked, ctx };
}
async function signIn(page, code) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', code);
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
}
/* a wait that times out is a FAILED POINT with a name, never a crash that says nothing */
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); } };

await section('1', async () => {
  const { page } = await pageOf('admin');
  await signIn(page, CODES.admin);
  await page.evaluate(() => go('usermgmt'));
  await page.waitForSelector('#newCode');
  const chips = await page.evaluate(() => [...document.querySelectorAll('#acBody tr[data-aci]')].filter(tr => tr.querySelector('.chip')).map(tr => tr.cells[0].innerText.replace(/\s+/g, ' ').trim()));
  check('1a. a code named No-PMO is listed with the vacant chip, and nobody else is', chips.length === 1 && /No-PMO.*vacant/i.test(chips[0]), chips.join(' | '));
  await page.click('#newCode');
  await page.waitForSelector('#kVacant');
  await page.check('#kVacant');
  const on = await page.evaluate(() => ({ name: document.getElementById('kName').value, off: document.getElementById('kName').disabled, find: document.getElementById('kFind').disabled }));
  check('1b. ticking Vacant writes VACANT and closes the name and the HR search', on.name === 'VACANT' && on.off && on.find, JSON.stringify(on));
  await shot(page, 'vacant-new-code.png');
  await page.uncheck('#kVacant');
  const off = await page.evaluate(() => ({ name: document.getElementById('kName').value, off: document.getElementById('kName').disabled, find: document.getElementById('kFind').disabled }));
  check('1c. unticking opens them again, empty on a new code', off.name === '' && !off.off && !off.find, JSON.stringify(off));
  await page.evaluate(() => closeDrawer());

  await page.click('#acBody button[data-code="GMO1"]');
  await page.waitForSelector('#kVacant');
  await page.check('#kVacant');
  await page.click('#kSave');
  await page.waitForFunction(() => /Nafasi iko wazi|Vacant seat/.test((document.getElementById('toast') || document.body).textContent));
  await page.waitForFunction(() => [...document.querySelectorAll('#acBody tr[data-aci]')].filter(tr => tr.querySelector('.chip')).length === 2);
  check('2a. the saved code shows the chip in the list', true);
  const gmo = db._dump('teams').find(t => t.team === 'KONGOWE').gmo;
  check('2b. the last holder is off the team on Teams & Staff', gmo === null, String(gmo));
  await shot(page, 'vacant-list.png');
  await page.click('#acBody button[data-code="GMO1"]');
  await page.waitForSelector('#kVacant');
  const again = await page.evaluate(() => ({ ticked: document.getElementById('kVacant').checked, name: document.getElementById('kName').value, off: document.getElementById('kName').disabled }));
  check('2c. the form opens ticked, the name box closed', again.ticked && again.name === 'VACANT' && again.off, JSON.stringify(again));
  await shot(page, 'vacant-edit.png');
  await page.evaluate(() => closeDrawer());
  await page.click('#acBody button[data-code="MGR1"]');
  await page.waitForSelector('#kSup');
  const sup = await page.evaluate(() => [...document.querySelectorAll('#kSup option')].map(o => o.textContent.trim()));
  check('3. the approver picker offers no empty seat', !sup.some(t => /VACANT|No-PMO/.test(t)) && sup.some(t => /DAUDI A/.test(t)), sup.join(' | '));
});

check('4. no page error anywhere', errs.length === 0, errs.join(' || '));
await browser.close();
await new Promise(r => server.close(r));
for (const o of ok) process.stdout.write('  ok   ' + o + '\n');
for (const f of fail) process.stdout.write('  FAIL ' + f + '\n');
process.stdout.write('\n' + ok.length + ' passed, ' + fail.length + ' failed of ' + (ok.length + fail.length) + '\n');
process.exit(fail.length ? 1 : 0);
