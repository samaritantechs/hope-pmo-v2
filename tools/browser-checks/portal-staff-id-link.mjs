/* WHOSE HR RECORD A SIGN-IN CARRIES, IN A REAL BROWSER (handbook Part 314): the REAL public/app.html and public/mod/admin.js against the REAL server over the
   repository's own fake database. The owner, 23 Dec 2026: "Solve it now And solve how we tackle such in the future too bro".

     1. User management shows each sign-in's HR record under its name, with a red chip where HR's name has nothing in common with the sign-in's;
     2. Edit has "Remove Staff ID": it takes the record off that sign-in only, and keeps it in the log;
     3. giving a code to another person drops the last holder's record, and the toast says so;
     4. on the Dashboard card, an ID that HR holds is SAVED whatever the two names say, and one sitting on another name's sign-in moves to the code that saves it;
     5. HOPE Calls' own leader sign-in, the screen the owner was shown refusing on 28 Dec 2026 ("People are entering correct I'd and correct code and still can't
        login"): a manager on a code under another name types their own Staff ID and is IN; an ID HR does not hold is still told to check with the GMO or PMO Data.
   Points 4 and 5 are handbook Part 341: from 23 to 28 Dec both doors refused "that staff ID is under another name in the staff registry".
   Points 4c, 4d, 4e and 5d are handbook Part 342, the owner the same day: "Some staff had different roles before so when they login with correct Code or code and staff ID,
   the role sitting in db should update. Since I already gave them the code to use". The HR record a sign-in proves follows the code: its role (with the one team of a
   manager's or an officer's code), its zone where the code's teams give one, and nothing else of the record; one line of the audit record for each rewrite.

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
    { code: 'MGR3', name: 'SECOND MANAGER', role: 'MANAGER', teams: ['HIMO'], tabs: [], supervisor: null, staff_id: null },
  ],
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'GMO', tabs: ['dashboard'] }, { role: 'MANAGER', tabs: ['dashboard'] }],
  staff_registry: [
    { id: 'AA/001/2026', name: 'RASHIDI OMARI ZAWADI', role: 'Manager', zone: 'DAR CENTER', status: 'Active', phone: '0712000001' },
    { id: 'AA/003/2026', name: 'ASHA KIMARO', role: 'GMO', zone: 'DAR CENTER', status: 'Active', phone: '0712000003' },
    { id: 'AA/004/2026', name: 'TUNU PILI', role: 'Manager', zone: 'NORTH', status: 'Active', phone: '0712000004' },
    { id: 'AA/005/2026', name: 'OFFICER ONE', role: 'Field Officer - HIMO', zone: 'NORTH', status: 'Active', phone: '0712000005' },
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
const hr = id => db._dump('staff_registry').find(x => x.id === id);
const rewrites = id => db._dump('audit_log').filter(a => a.action === 'cardFollowsCode' && String(a.subject || '').includes('staff=' + id + ' '));
const settle = () => new Promise(r => setTimeout(r, 250));   // the audit line is written behind the answer
/** What the server answered the Dashboard card's own save with (the page signs in again right after a save, and that sign-in follows the rule too: only the card's own
    answer says that the CARD asked it). */
const savedAnswer = page => page.waitForResponse(r => /\/api\/portal$/.test(r.url()) && /leaderStaffIdSet/.test(r.request().postData() || ''), { timeout: 12000 }).then(r => r.json()).catch(() => null);
const cardIn = a => { if (!a || typeof a !== 'object') return null; if (a.card) return a.card; for (const v of Object.values(a)) { const c = v && typeof v === 'object' && !Array.isArray(v) ? cardIn(v) : null; if (c) return c; } return null; };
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
  const answered = savedAnswer(page);
  await page.click('#myStaffIdSave');
  const answer = await answered;
  await toastSays(page, /Saved: TUNU PILI/);
  check('4a. an ID that HR holds is saved though its name has nothing in common with the sign-in\'s (it was refused "under another name")', linkOn('MGR2') === 'AA/004/2026' && linkOn('MGR1') === 'AA/001/2026', String(linkOn('MGR2')));
  await shot(page, 'staffid-saved-other-name.png');
  await settle();
  const four = hr('AA/004/2026'), fourLines = rewrites('AA/004/2026');
  check('4c. THE HR RECORD FOLLOWS THE CODE THAT SAVED IT: a one-team manager\'s team goes inside the role HR wrote, the zone becomes that team\'s, and nothing else of the record moves',
    four.role === 'Manager - KONGOWE' && four.zone === 'DAR CENTER' && four.status === 'Active' && four.phone === '0712000004' && four.updated_by === 'HOPE PMO', JSON.stringify(four));
  check('4d. and one line of the audit record says what was there and what is there now, with no code in its words', fourLines.length === 1
    && fourLines[0].subject === 'staff=AA/004/2026 role=Manager > Manager - KONGOWE zone=NORTH > DAR CENTER' && !/MGR2/.test(fourLines[0].subject), JSON.stringify(fourLines).slice(0, 500));
  check('4e. THE CARD ITSELF ASKED THE RULE, before the page signed in again: its own answer carries what was written', JSON.stringify(cardIn(answer)) === JSON.stringify({ role: 'Manager - KONGOWE', zone: 'DAR CENTER' }),
    JSON.stringify(answer).slice(0, 400));
  await page.evaluate(() => { document.getElementById('myStaffIdSave').closest('.kpi').querySelector('input').value = 'AA/001/2026'; });
  await page.click('#myStaffIdSave');
  await toastSays(page, /Saved: RASHIDI OMARI ZAWADI/);
  check('4b. an ID another name\'s sign-in carried moves to the code that saves it, and the move is kept', linkOn('MGR2') === 'AA/001/2026' && linkOn('MGR1') === null
    && db._dump('staff_id_dedupe_log').some(l => l.staff_id === 'AA/001/2026' && l.code_name === 'FIKIRI' && l.kept_on === 'RASHIDI ZAWADI'), linkOn('MGR2') + ' / ' + linkOn('MGR1') + ' ' + JSON.stringify(db._dump('staff_id_dedupe_log')));
});

await section('5', async () => {
  const page = await pageOf('phone', 390);
  await page.goto(base + '/call');
  await page.waitForFunction(() => !!document.getElementById('scrRegister') && !document.getElementById('scrRegister').classList.contains('hide'), null, { timeout: 15000 });
  const press = async staffId => {
    await page.click('.regToggleBtn[data-role="leader"]');
    await page.fill('#regPhone', '0788000777'); await page.fill('#regCode', 'MGR3'); await page.fill('#regStaffId', staffId);
    await page.evaluate(() => { document.getElementById('regErr').innerHTML = ''; });
    await page.click('#regBtn');
    await page.waitForFunction(() => (typeof S === 'object' && !!S.entered) || ((document.getElementById('regErr') || {}).innerText || '').trim().length > 0, null, { timeout: 15000 });
    return page.evaluate(() => ({ entered: typeof S === 'object' && !!S.entered, err: ((document.getElementById('regErr') || {}).innerText || '').replace(/\s+/g, ' ').trim() }));
  };
  const wrong = await press('ZZ/999/2026');
  check('5a. an ID HR does not hold is still refused, and the manager is told to check with the GMO or PMO Data', !wrong.entered && /not in the registry\. Check with your GMO or PMO Data\./.test(wrong.err) && linkOn('MGR3') === null, JSON.stringify(wrong));
  await shot(page, 'staffid-phone-unknown.png');
  const own = await press('AA/005/2026');
  check('5b. a manager on a code under another name types their own Staff ID and is signed in: no refusal', own.entered && !/another name|jina lingine|another person|mtu mwingine/i.test(own.err), JSON.stringify(own));
  const handset = db._dump('call_users').find(u => u.staff_id === 'AA/005/2026');
  check('5c. the code carries the record of the person who uses it now, and so does the handset', linkOn('MGR3') === 'AA/005/2026' && !!handset && handset.is_leader === true, linkOn('MGR3') + ' ' + JSON.stringify(handset || null).slice(0, 300));
  await shot(page, 'staffid-phone-in.png');
  await settle();
  const five = hr('AA/005/2026'), fiveLines = rewrites('AA/005/2026');
  check('5d. THE OWNER\'S CASE: the record HR still held as a field officer\'s reads as the manager\'s code after that sign-in (role and its one team), its zone, status and phone as they were, one audit line',
    five.role === 'MANAGER - HIMO' && five.zone === 'NORTH' && five.status === 'Active' && five.phone === '0712000005' && five.updated_by === 'HOPE Calls'
    && fiveLines.length === 1 && fiveLines[0].subject === 'staff=AA/005/2026 role=Field Officer - HIMO > MANAGER - HIMO', JSON.stringify(five) + ' ' + JSON.stringify(fiveLines).slice(0, 400));
});

check('6. no page error anywhere', errs.length === 0, errs.join(' || '));
await browser.close();
await new Promise(r => server.close(r));
for (const o of ok) process.stdout.write('  ok   ' + o + '\n');
for (const f of fail) process.stdout.write('  FAIL ' + f + '\n');
process.stdout.write('\n' + ok.length + ' passed, ' + fail.length + ' failed of ' + (ok.length + fail.length) + '\n');
process.exit(fail.length ? 1 : 0);
