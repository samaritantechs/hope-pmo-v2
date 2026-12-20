/* USER MANAGEMENT OPENS FOR A PERSON WHO HOLDS THAT TAB AND NOTHING ELSE, AND SETTINGS KNOWS HOW MANY TEAMS THERE ARE, IN A REAL BROWSER: the REAL public/app.html and
   public/mod/admin.js against the REAL server (server.js with every real handler of api/) over the repository's own fake database.

     "Please since settings is getting larger - lets create a tab called USER MANAGEMENT - and put (Nafasi na ruhusa / Roles & access), (Misimbo ya kuingia / Access codes)
      and (Akaunti za maafisa / Field officer accounts) there." -- the owner, 12 Dec 2026 (handbook Part 212, ledger A078 task 1); the two gaps this closes were found while
     building the GMO zone of 20 Dec (handbook Part 250) and are handbook Part 251.

   What it proves, with made-up people and teams:

     1. A ROLE TICKED FOR USER MANAGEMENT ALONE OPENS THE TAB: the codes list, the Roles & access card and the Field officer accounts card are drawn, the codes' count is
        right, and the screen asks the server for the codes and the officer accounts and for NOTHING ELSE of the teams (the Teams list belongs to Teams, Settings and Adjust:
        the screen used to ask for it only to count the teams for another screen, and was refused);
     2. THAT PERSON CAN USE IT: a code's form opens and saves (the narrower gate lets the write through), and the same person is still refused the business settings;
     3. SETTINGS KNOWS THE NUMBER OF TEAMS WHICHEVER SCREEN WAS OPENED FIRST: the sales target's live line says "Timu 7" for seven teams, as the first screen of the session
        and not only after User management had been visited, and it follows what is typed; a Settings holder who is not an admin reads the same;
     4. A TEAMS LIST THAT CANNOT BE READ NEVER TAKES SETTINGS DOWN: the screen is drawn and its line falls back to one team;
     5. no team's sign-in code and no access code is anywhere on the page; no page error.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-usermgmt-alone.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures; APP_FILE and MOD_DIR run it on another copy of the page and its modules (how the check is seen red on the
   page as it was: give that copy the server's BUILD string, or the page reloads itself). Exit code 0 = everything passed. Made-up people only. */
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
  team, zone: i % 2 ? 'NORTH' : 'DAR CENTER', gmo: null, opm: null, recovery: null, manager: null, credit: null, expected: null, bike: null, team_code: TEAM_CODES[i] }));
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
const fnsAfter = (asked, from) => asked.slice(from);

/* 1 and 2. A person who holds User management and nothing else ------------------------------------------------------------------------------------------------------ */
await section('1', async () => {
  const { page, asked, ctx } = await pageOf('um-alone');
  await signIn(page, CODES.um);
  const mine = await page.evaluate(() => (S.me.tabs || []).slice().sort());
  check('1a. the person holds User management and nothing else of the portal (the fixture is what the point is about)', mine.join(',') === 'usermgmt', mine.join(','));
  const before = asked.length;
  await page.evaluate(() => go('usermgmt'));
  let opened = true;
  try { await page.waitForSelector('#acBody', { timeout: 7000 }); } catch (e) { opened = false; }
  const ranAfter = fnsAfter(asked, before);
  check('1b. THE TAB OPENS: the codes list is drawn for a person who holds User management alone', opened,
    'the screen never drew; the portal functions it asked for: ' + ranAfter.join(', '));
  if (opened) {
    const seen = await page.evaluate(() => ({
      rows: document.querySelectorAll('#acBody tr[data-aci]').length,
      roles: !!document.getElementById('rolesCard'),
      officers: !!document.getElementById('newOfficer'),
      errorText: /Imeshindikana|Could not load/i.test(document.getElementById('view') ? document.getElementById('view').innerText : document.body.innerText),
    }));
    check('1c. the five codes are listed', seen.rows === 5, seen.rows);
    check('1d. the Roles & access card is drawn', seen.roles);
    check('1e. the Field officer accounts card is drawn', seen.officers);
    check('1f. no "could not load" message on the screen', !seen.errorText);
    await shot(page, 'usermgmt-alone.png');
  }
  check('1g. THE SCREEN ASKS FOR THE CODES AND THE OFFICER ACCOUNTS AND NOT FOR THE TEAMS LIST (that read belongs to Teams, Settings and Adjust)',
    ranAfter.includes('accessCodes') && ranAfter.includes('officerAccounts') && !ranAfter.includes('teams'), ranAfter.join(', '));

  if (opened) {
    // 2. the same person uses it: a code's form opens and saves, with the narrower gate
    await page.evaluate(() => { const t = document.getElementById('toast'); t.textContent = ''; t.className = 'toast'; t.style.display = 'none'; });
    await page.click('button[data-code="MGR1"]');
    await page.waitForSelector('#kCode');
    await page.fill('#kTeams', 'HIMO, KIBAHA');
    await page.click('#kSave');
    await page.waitForFunction(() => document.getElementById('toast').textContent.trim() !== '');
    const toast = await page.evaluate(() => { const t = document.getElementById('toast'); return { text: t.textContent.trim(), bad: /\bbad\b/.test(t.className) }; });
    const row = db._dump('access_codes').find(r => r.code === 'MGR1');
    check('2a. A CODE SAVES FROM THIS SCREEN for a person who holds User management alone (the narrower gate lets the write through)',
      !toast.bad && JSON.stringify(row.teams) === JSON.stringify(['HIMO', 'KIBAHA']), JSON.stringify({ toast, teams: row.teams }));
    const refused = await page.evaluate(() => srv('settings').then(() => 'allowed', e => String((e && e.message) || e)));
    check('2b. the same person is still refused the business settings (User management is not Settings)', /permission required/i.test(refused), refused);
  }
  await ctx.close();
});

/* 3. Settings, opened FIRST in the session, knows the number of teams ------------------------------------------------------------------------------------------------- */
async function previewOf(code, label, shotName) {
  const { page, asked, ctx } = await pageOf(label);
  await signIn(page, code);
  await page.evaluate(() => go('settings'));
  await page.waitForSelector('#cfg_SALES_TARGET_WEEKLY');
  await page.waitForFunction(() => { const o = document.getElementById('cfgPreview_salesTarget'); return !!o && o.textContent.trim() !== ''; });
  const first = await page.evaluate(() => document.getElementById('cfgPreview_salesTarget').textContent);
  await page.fill('#cfg_SALES_TARGET_WEEKLY', '100000000');
  const typed = await page.evaluate(() => document.getElementById('cfgPreview_salesTarget').textContent);
  await shot(page, shotName);
  return { first, typed, asked, ctx, page };
}
await section('3a', async () => {
  const r = await previewOf(CODES.admin, 'admin-settings-first', 'settings-preview.png');
  check('3a. THE ADMIN OPENS SETTINGS FIRST AND THE SALES TARGET LINE COUNTS THE SEVEN TEAMS (it read "Timu 1" until User management had been visited)',
    /^Timu 7:/.test(r.first), r.first);
  check('3b. the line follows what is typed: 100,000,000 a week for seven teams is 140,000,000 a day', /^Timu 7: TZS 100,000,000\/wiki/.test(r.typed) && /TZS 140,000,000\/siku/.test(r.typed) && /7 teams: TZS 100,000,000\/week each/.test(r.typed), r.typed);
  check('3c. Settings reads the teams once (the page remembers the list for a while: a second read inside a minute is the page\'s own memory)', r.asked.filter(f => f === 'teams').length === 1, r.asked.filter(f => f === 'teams').length);
  await r.ctx.close();
});
await section('3d', async () => {
  const r = await previewOf(CODES.set, 'settings-holder', 'settings-preview-clerk.png');
  check('3d. A SETTINGS HOLDER WHO IS NOT AN ADMIN READS THE SAME COUNT', /^Timu 7:/.test(r.first), r.first);
  await r.ctx.close();
});

/* 4. A teams list that cannot be read never takes Settings down ---------------------------------------------------------------------------------------------------------- */
await section('4', async () => {
  const { page, ctx } = await pageOf('settings-no-teams');
  await signIn(page, CODES.admin);
  await page.evaluate(() => { window.srvTeams_ = function(){ return Promise.reject(new Error('the teams list cannot be read right now')); }; });
  await page.evaluate(() => go('settings'));
  let drawn = true;
  try { await page.waitForSelector('#cfg_SALES_TARGET_WEEKLY', { timeout: 7000 }); } catch (e) { drawn = false; }
  check('4a. SETTINGS IS DRAWN EVEN WHEN THE TEAMS LIST CANNOT BE READ', drawn);
  if (drawn) {
    await page.waitForFunction(() => { const o = document.getElementById('cfgPreview_salesTarget'); return !!o && o.textContent.trim() !== ''; });
    const line = await page.evaluate(() => document.getElementById('cfgPreview_salesTarget').textContent);
    check('4b. its sales target line falls back to one team and still works', /^Timu 1:/.test(line), line);
  }
  await ctx.close();
});

/* 5. no sign-in code anywhere ----------------------------------------------------------------------------------------------------------------------------------------------- */
await section('5', async () => {
  const { page, ctx } = await pageOf('codes-on-page');
  await signIn(page, CODES.admin);
  await page.evaluate(() => go('usermgmt'));
  await page.waitForSelector('#acBody');
  const html = await page.evaluate(() => document.documentElement.outerHTML);
  check('5a. no team\'s sign-in code is anywhere on the User management page', !TEAM_CODES.some(c => html.includes(c)));
  await ctx.close();
});

check('6. no page error anywhere', errs.length === 0, errs.slice(0, 4).join(' | '));
await browser.close();
server.close();
for (const n of ok) console.log('  ok   ' + n);
for (const n of fail) console.log('  FAIL ' + n);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed of ' + (ok.length + fail.length));
process.exit(fail.length ? 1 : 0);
