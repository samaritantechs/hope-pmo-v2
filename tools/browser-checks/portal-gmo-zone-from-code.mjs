/* ACCESS CODES: A GMO'S CODE GIVES THE GMO'S ZONE TO THEIR HR RECORD, IN A REAL BROWSER: the REAL public/app.html and public/mod/admin.js against the REAL
   server (server.js with every real handler of api/) over the repository's own fake database.

     "Filling GMO in access codes should automatically fill that/those team's zone from teams and staff table to their zone column in database too" -- the owner,
     19 Dec 2026 (handbook Part 250, ledger A118)

   What it proves, with made-up zones, teams and people:

     1. A LINKED GMO'S CODE SAVED WITH ITS TEAMS: the one toast says the code was saved and what happened to the HR zone ("OLD ZONE -> DAR CENTER"); the HR record has
        the new zone, who changed it and when, and nothing else of it changed; a team with no ZONE cell of its own took the GMO's zone from the GMO's other team in the same
        save; the same save again says the zone is already so and writes nothing;
     2. EVERYTHING THAT CANNOT BE SAID FOR CERTAIN WRITES NOTHING AND SAYS WHY, in the one language of the switch, in the same toast: a code with no HR link (said calmly, no warning), teams
        of two zones, a team with no zone, a link to a record that is Inactive, a person who may not edit HR staff data; the warnings turn the toast red, the calm one does not;
     3. A MANAGER'S CODE (the same kind of link, another role) says nothing of HR and touches nothing;
     4. A CHANGE OF CODE KEEPS THE LINK: the new row carries the staff ID, the old row is gone, the zone goes on following;
     5. no team's sign-in code, and no access code, is anywhere on the page; no page error.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-gmo-zone-from-code.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures; APP_FILE and MOD_DIR run it on another copy of the page and its modules (how the check is seen
   red on the page as it was: give that copy the server's BUILD string, or the page reloads itself). Exit code 0 = everything passed. Made-up people only. */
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

/* Teams & Staff: KIBAHA has no ZONE of its own and no GMO yet; MBINGA has neither a zone nor a GMO and nothing to take one from; every team has a code that must never reach the page. */
const teams = [
  { team: 'KONGOWE', zone: 'DAR CENTER', gmo: 'ASHA KIMARO', team_code: 'TC-KONG-01' },
  { team: 'KIBAHA', zone: '', gmo: null, team_code: 'TC-KIBA-02' },
  { team: 'TEMEKE', zone: 'DAR CENTER', gmo: null, team_code: 'TC-TEME-03' },
  { team: 'HIMO', zone: 'NORTH', gmo: 'OMARI SEIF', team_code: 'TC-HIMO-04' },
  { team: 'MBINGA', zone: '', gmo: null, team_code: 'TC-MBIN-05' },
  { team: 'KILWA', zone: 'SOUTH', gmo: null, team_code: 'TC-KILW-06' },
  { team: 'KIGOMA', zone: 'WEST', gmo: null, team_code: 'TC-KIGO-07' },
].map(t => ({ opm: null, recovery: null, manager: null, credit: null, expected: null, bike: null, ...t }));
const person = (id, name, role, zone, status = 'Active') => ({ id, name, role, zone, status, reg_date: '2026-03-01', phone: null, phone2: null, residence: null, bank: 'CRDB', account: '15000000001', nida: null, birth_date: '1990-01-10' });
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams,
  access_codes: [
    { code: 'ADM1', name: 'DAUDI A', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
    { code: 'HLP1', name: 'USER HELPER', role: 'HELPER', teams: [], tabs: [], supervisor: null },
    { code: 'GMO1', name: 'ASHA KIMARO', role: 'GMO', teams: ['KONGOWE'], tabs: [], supervisor: null, staff_id: 'GGG/001/2026' },
    { code: 'GMO2', name: 'OMARI SEIF', role: 'GMO', teams: ['HIMO'], tabs: [], supervisor: null, staff_id: null },
    { code: 'GMO3', name: 'JUMA BAKARI', role: 'GMO', teams: ['TEMEKE'], tabs: [], supervisor: null, staff_id: 'GGG/003/2026' },
    { code: 'GMO4', name: 'MARY MGMT', role: 'GMO', teams: ['KILWA'], tabs: [], supervisor: null, staff_id: 'GGG/004/2026' },
    { code: 'GMO5', name: 'KOMBO FAKI', role: 'GMO', teams: ['KIGOMA'], tabs: [], supervisor: null, staff_id: 'ZZZ/999/2026' },
    { code: 'MGR1', name: 'NURU MGR', role: 'MANAGER', teams: ['HIMO'], tabs: [], supervisor: null, staff_id: 'MMM/005/2026' },
  ],
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'HELPER', tabs: ['usermgmt'] }, { role: 'GMO', tabs: [] }, { role: 'MANAGER', tabs: [] }],
  staff_registry: [
    person('GGG/001/2026', 'ASHA KIMARO HASSAN', 'GMO', 'OLD ZONE'),
    person('GGG/003/2026', 'JUMA BAKARI', 'GMO', 'OLD ZONE', 'Inactive'),
    person('GGG/004/2026', 'MARY MGMT', 'GMO', 'OLD ZONE'),
    person('MMM/005/2026', 'NURU MGR', 'Manager', 'OLD ZONE'),
  ],
  audit_log: [], call_users: [], call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [],
  received_payments: [], complaints: [], customer_locations: [], hints: [], performance_records: [], team_holders: [], claudian_chats: [],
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
async function pageOf(ctx, label) {
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.setDefaultTimeout(12000);
  return page;
}
async function signInTo(page, code) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', code);
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.evaluate(() => go('usermgmt'));
  await page.waitForSelector('#acBody');
}
/* a wait that times out is a FAILED POINT with a name, never a crash that says nothing */
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); } };

const record = id => db._dump('staff_registry').find(r => r.id === id);
const codeRow = c => db._dump('access_codes').find(r => r.code === c);

/** Open a code's form, set the boxes given, press Save, and read what the page told: the toast's words and whether it was red. */
async function saveCode(page, code, boxes) {
  await page.evaluate(() => { const t = document.getElementById('toast'); t.textContent = ''; t.className = 'toast'; t.style.display = 'none'; });
  await page.click('button[data-code="' + code + '"]');
  await page.waitForSelector('#kCode');
  for (const [id, v] of Object.entries(boxes || {})) await page.fill('#' + id, v);
  await page.click('#kSave');
  await page.waitForFunction(() => document.getElementById('toast').textContent.trim() !== '');
  const told = await page.evaluate(() => { const t = document.getElementById('toast'); return { text: t.textContent.trim(), bad: /\bbad\b/.test(t.className) }; });
  await page.waitForSelector('#acBody');
  return told;
}
const hr = t => /HR staff data/.test(t.text);

let adminCtx, admin;
const told = {};

/* ---------------------------------------------------------------------------------------------- 1. the zone follows the save */
await section('1. the zone follows the save', async () => {
  adminCtx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  admin = await pageOf(adminCtx, 'admin');
  await signInTo(admin, 'ADM1');
  const before = JSON.parse(JSON.stringify(record('GGG/001/2026')));
  const t = told.first = await saveCode(admin, 'GMO1', { kTeams: 'KONGOWE, KIBAHA' });
  await shot(admin, 'gmo-zone-1-saved.png');
  check('1a. one toast: the code is saved AND the HR zone is told, old to new, in the one language of the switch', /^Saved\./.test(t.text) && /OLD ZONE → DAR CENTER/.test(t.text) && /HR staff data/.test(t.text) && /zone is set/.test(t.text) && !/Zone ya mhusika|Imehifadhiwa/.test(t.text), t.text);
  check('1b. it is not a warning (the toast is not red)', t.bad === false, t.text);
  const after = record('GGG/001/2026');
  check('1c. the HR record has the zone of the teams, who changed it and when', after.zone === 'DAR CENTER' && after.updated_by === 'DAUDI A' && after.updated_at !== before.updated_at, JSON.stringify(after));
  const same = Object.keys(before).every(k => ['zone', 'updated_by', 'updated_at'].includes(k) || JSON.stringify(after[k]) === JSON.stringify(before[k]));
  check('1d. nothing else of the record changed (name, role, status, bank, dates)', same, JSON.stringify({ before, after }));
  check('1e. the team that had no ZONE took the GMO\'s zone from the GMO\'s other team in the same save (the order of the save matters)',
    db._dump('teams').find(r => r.team === 'KIBAHA').gmo === 'ASHA KIMARO');
  const t2 = told.again = await saveCode(admin, 'GMO1', { kTeams: 'KONGOWE, KIBAHA' });
  const stamp = record('GGG/001/2026').updated_at;
  check('1f. saved again with nothing changed: the toast says the zone is already DAR CENTER', /already DAR CENTER/.test(t2.text) && !/tayari ni/.test(t2.text) && t2.bad === false, t2.text);
  check('1g. and nothing was written the second time (the record carries the time of the first write, unchanged)', typeof stamp === 'string' && stamp === after.updated_at, stamp + ' vs ' + after.updated_at);
});

/* ---------------------------------------------------------------------------------------------- 2. what cannot be said for certain */
await section('2. what cannot be said for certain', async () => {
  const snap = () => JSON.stringify(db._dump('staff_registry'));
  let was = snap();
  const calm = await saveCode(admin, 'GMO2', { kTeams: 'HIMO' });
  check('2a. a code with no HR link: said calmly (no warning sign, the toast is not red), the code is saved all the same',
    /^Saved\./.test(calm.text) && /not linked to an HR record/.test(calm.text) && !/⚠️/.test(calm.text) && calm.bad === false, calm.text);
  check('2b. ... and the registry is exactly as it was', snap() === was);

  was = snap();
  const many = await saveCode(admin, 'GMO1', { kTeams: 'KONGOWE, HIMO' });
  check('2c. teams of two zones: a warning (red), naming both zones, in the one language of the switch; nothing is chosen for the person',
    many.bad === true && /⚠️/.test(many.text) && /DAR CENTER, NORTH/.test(many.text) && /more than one zone/.test(many.text), many.text);
  check('2d. ... and the registry is exactly as it was', snap() === was);

  was = snap();
  const nozone = await saveCode(admin, 'GMO1', { kTeams: 'MBINGA' });
  check('2e. a team with no zone: a warning naming the team', nozone.bad === true && /⚠️/.test(nozone.text) && /MBINGA/.test(nozone.text), nozone.text);
  check('2f. ... and the registry is exactly as it was', snap() === was);

  was = snap();
  const inactive = await saveCode(admin, 'GMO3', { kTeams: 'TEMEKE' });
  check('2g. a link to an Inactive record: a warning that says so; nothing written',
    inactive.bad === true && /⚠️/.test(inactive.text) && /Inactive/.test(inactive.text) && snap() === was, inactive.text);

  was = snap();
  const every = await saveCode(admin, 'GMO1', { kTeams: 'ALL' });
  check('2h. a code that holds every team: said calmly, nothing written', /^Saved\./.test(every.text) && /every team/.test(every.text) && every.bad === false && snap() === was, every.text);
  was = snap();
  const gone = await saveCode(admin, 'GMO5', { kTeams: 'KIGOMA' });
  check('2i. a link to a record that is not in the registry any more: a warning that says so; nothing written',
    gone.bad === true && /⚠️/.test(gone.text) && /no longer in the registry/.test(gone.text) && snap() === was, gone.text);
  await shot(admin, 'gmo-zone-2-warning.png');
});

/* ---------------------------------------------------------------------------------------------- 3. a manager's code */
await section('3. a manager\'s code', async () => {
  const was = JSON.stringify(record('MMM/005/2026'));
  const t = await saveCode(admin, 'MGR1', { kTeams: 'HIMO' });
  check('3a. the toast says nothing of HR staff data and is not red', /^Saved\./.test(t.text) && !hr(t) && t.bad === false, t.text);
  check('3b. the record the manager\'s code is linked to is exactly as it was', JSON.stringify(record('MMM/005/2026')) === was);
});

/* ---------------------------------------------------------------------------------------------- 4. a change of code */
await section('4. a change of code', async () => {
  const t = await saveCode(admin, 'GMO4', { kCode: 'GMO4-NEW', kTeams: 'KILWA' });
  check('4a. the new code row carries the HR link and the old row is gone', codeRow('GMO4-NEW') && codeRow('GMO4-NEW').staff_id === 'GGG/004/2026' && !codeRow('GMO4'), JSON.stringify(codeRow('GMO4-NEW')));
  check('4b. the zone followed: SOUTH is on the record', record('GGG/004/2026').zone === 'SOUTH' && /OLD ZONE → SOUTH/.test(t.text), t.text + ' ' + JSON.stringify(record('GGG/004/2026')));
});

/* ---------------------------------------------------------------------------------------------- 5. a person who may not edit HR staff data
   (the helper holds User management and NOTHING else; it held Teams & Staff too until Part 251, because the screen read the Teams list, which that tab alone does not
   unlock: found while building this, recorded in Part 250 and put right in Part 251) */
await section('5. a person who may not edit HR staff data', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const helper = await pageOf(ctx, 'helper');
  await signInTo(helper, 'HLP1');
  const was = JSON.stringify(record('GGG/001/2026'));
  /* the record is on DAR CENTER from section 1; the helper saves it with a team of SOUTH, which would move it */
  const t = await saveCode(helper, 'GMO1', { kTeams: 'KILWA' });
  check('5a. the code is saved, and the toast is a warning that the helper may not edit this zone in HR staff data',
    /^Saved\./.test(t.text) && t.bad === true && /⚠️/.test(t.text) && /may not edit/.test(t.text) && !/Huna ruhusa/.test(t.text), t.text);
  check('5b. the HR record is not changed', JSON.stringify(record('GGG/001/2026')) === was);
  await ctx.close();
});

/* ---------------------------------------------------------------------------------------------- 6. nothing secret on the page */
await section('6. nothing secret on the page', async () => {
  const html = await admin.evaluate(() => document.documentElement.innerHTML);
  check('6a. no team sign-in code on the page', !/TC-[A-Z]{4}-0/.test(html));
  const raw = await admin.evaluate(async () => {
    const r = await fetch('/api/portal', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: S.code || (S.me && S.me.code) || '', fn: 'saveAccessCode', args: { code: 'GMO1', oldCode: 'GMO1', name: 'ASHA KIMARO', role: 'GMO', teams: 'KONGOWE' } }) }).catch(() => null);
    return r ? await r.text() : '';
  });
  check('6b. the answer of a save carries no team code', !/TC-[A-Z]{4}-0/.test(raw));
});

/* ---------------------------------------------------------------------------------------------- 7. no page error */
check('7. no page error anywhere', errs.length === 0, errs.join(' | '));

await browser.close();
server.close();
for (const n of ok) console.log('  ok   ' + n);
for (const n of fail) console.log('  FAIL ' + n);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
