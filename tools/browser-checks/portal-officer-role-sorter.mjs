/* THE ROLE SORTER ON THE FIELD OFFICER ACCOUNTS CARD (User management), IN A REAL BROWSER: the REAL public/app.html and its modules against
   the REAL server (server.js with every real handler of api/) over the repository's own fake database.

     "I want role sorter at Akaunti za maafisa / Field officer accounts too / In user management tab" -- the owner, 22 Dec 2026 (handbook Part 280)

   What it proves: the dropdown stands in the officer card's head with every role and its count (the lost phone last); as it opens the list is
   as it was; one role shows its accounts only with the S/N counting 1, 2, 3 and asks the server nothing; "by role" and "by name"; the Manage
   button of a showing row opens THAT account; a repaint and a save keep the choice; the access codes card above keeps its own; a phone's width
   has no sideways page scroll; no page error.

   Lives OUTSIDE test/ on purpose (it needs a browser). To run it:
       npm i --no-save playwright-core
       node tools/browser-checks/portal-officer-role-sorter.mjs
   CHROME overrides the browser path; SHOTS=<dir> saves pictures. Exit code 0 = everything passed. Made-up people only. */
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

const officer = (id, name, team, phone, role, extra) => ({ user_id: id, name, team, role, phone, is_leader: false, leader_teams: null, active: true,
  device_id: 'DEV-' + id, passcode_hash: 'h', passcode_salt: 's', passcode_set_at: null, registered_at: '2026-12-01T08:00:00Z', created_by: 'DAUDI A', ...(extra || {}) });
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: ['KONGOWE', 'MBAGALA', 'TANDIKA'].map((team, i) => ({ team, zone: 'DAR CENTER', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, team_code: 'TC-' + i })),
  access_codes: [{ code: 'ADM1', name: 'DAUDI A', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
    { code: 'GMO1', name: 'FATUMA G', role: 'GMO', teams: ['KONGOWE'], tabs: [], supervisor: null }],
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'GMO', tabs: ['dashboard'] }],
  call_users: [
    officer('U1', 'OFFICER ALPHA', 'KONGOWE', '700000011', 'OFFICER'),
    officer('U2', 'OFFICER BRAVO', 'MBAGALA', '700000012', 'BIKE', { is_leader: true }),
    officer('U3', 'OFFICER CHARLIE', 'TANDIKA', '700000013', ' officer '),
    officer('U4', 'OFFICER DELTA', 'TANDIKA', '700000014', null),
    officer('U5', 'OFFICER ECHO', 'TANDIKA', '700000015', 'SIMU IMEPOTEA', { device_id: null }),
  ],
  call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [],
  received_payments: [], complaints: [], customer_locations: [], audit_log: [], hints: [], performance_records: [], team_holders: [],
});
supabase.from = db.from; supabase.rpc = db.rpc;
const warn = console.warn, cerr = console.error; console.warn = () => {}; console.error = () => {};
const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 400) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 220)); } };

async function open(viewport, label) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.setDefaultTimeout(15000);
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', 'ADM1');
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.evaluate(() => go('usermgmt'));
  await page.waitForSelector('#ofRole', { state: 'attached' });
  return page;
}
const openFold = page => page.evaluate(() => { document.getElementById('ofRole').closest('details').open = true; });
/** What the officer card shows now: value, options, the names and S/N of the showing rows, the count line. */
const cardOf = page => page.evaluate(() => {
  const sel = document.getElementById('ofRole'), body = document.getElementById('ofBody');
  const vis = Array.prototype.slice.call(body.querySelectorAll('tr')).filter(tr => tr.offsetParent !== null);
  return { value: sel.value, options: Array.prototype.map.call(sel.options, o => o.value + ' | ' + o.text),
    names: vis.map(tr => tr.cells[1].innerText.trim()), sns: vis.map(tr => tr.cells[0].innerText.trim()), shown: document.getElementById('ofShown').innerText.trim() };
});
const ALL = ['OFFICER ALPHA', 'OFFICER BRAVO', 'OFFICER CHARLIE', 'OFFICER DELTA', 'OFFICER ECHO'];
const shot = async (page, name) => { if (process.env.SHOTS) { await page.evaluate(() => document.getElementById('ofRole').closest('details').scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: path.join(process.env.SHOTS, name), fullPage: false }); } };
let page; const sent = [];

await section('1. the dropdown, as it opens', async () => {
  page = await open({ width: 1400, height: 950 }, 'admin');
  page.on('request', q => { if (/\/api\//.test(q.url()) && q.method() === 'POST') { try { sent.push(JSON.parse(q.postData() || '{}').fn || q.url()); } catch (e) { sent.push(q.url()); } } });
  await openFold(page);
  const c = await cardOf(page);
  check('1a. the dropdown offers the two ways to see every role, then each role with its count, the lost phone last',
    JSON.stringify(c.options) === JSON.stringify([' | Vyeo vyote, kwa jina / All roles, by name (5)', '* | Vyeo vyote, kwa cheo / All roles, by role (5)',
      'R: | (hakuna cheo / no role) (1)', 'R:BIKE | BIKE (1)', 'R:OFFICER | OFFICER (2)', 'R:lost | Simu imepotea / Lost phone (1)']), JSON.stringify(c.options));
  check('1b. it stands in the head of the Field officer accounts card, beside the New officer button',
    await page.evaluate(() => { const s = document.getElementById('ofRole'), h = s.closest('.card-h'); return !!h && /Akaunti za maafisa/.test(h.innerText) && !!h.querySelector('#newOfficer'); }));
  check('1c. as it opens: every account, in name order, numbered 1 to 5, nothing said', c.value === '' && JSON.stringify(c.names) === JSON.stringify(ALL) && JSON.stringify(c.sns) === JSON.stringify(['1', '2', '3', '4', '5']) && c.shown === '', JSON.stringify(c));
  await shot(page, 'ofrole-1-opens.png');
});
await section('2. one role; the Manage button', async () => {
  const before = sent.length;
  await page.selectOption('#ofRole', 'R:OFFICER');
  const c = await cardOf(page);
  check('2a. OFFICER: its two accounts only (two spellings, one role), numbered 1 and 2, and the count said', JSON.stringify(c.names) === JSON.stringify(['OFFICER ALPHA', 'OFFICER CHARLIE']) && JSON.stringify(c.sns) === JSON.stringify(['1', '2']) && c.shown === 'inaonyesha / showing 2 / 5', JSON.stringify(c));
  check('2b. choosing asked the server nothing', sent.length === before, sent.slice(before).join(','));
  await shot(page, 'ofrole-2-officer.png');
  await page.evaluate(() => { const vis = Array.prototype.filter.call(document.querySelectorAll('#ofBody tr'), tr => tr.offsetParent !== null); vis[1].querySelector('button[data-user]').click(); });
  await page.waitForSelector('#oName');
  const form = await page.evaluate(() => ({ name: document.getElementById('oName').value, phone: document.getElementById('oPhone').value }));
  check('2c. the Manage button of the second showing row opens THAT account', form.name === 'OFFICER CHARLIE' && form.phone === '700000013', JSON.stringify(form));
  await page.evaluate(() => closeDrawer());
});
await section('3. by role, by name, a repaint', async () => {
  await page.selectOption('#ofRole', '*');
  const c = await cardOf(page);
  check('3a. by role: no role first, then A to Z, the lost phone last, numbered 1 to 5 down the list', JSON.stringify(c.names) === JSON.stringify(['OFFICER DELTA', 'OFFICER BRAVO', 'OFFICER ALPHA', 'OFFICER CHARLIE', 'OFFICER ECHO']) && JSON.stringify(c.sns) === JSON.stringify(['1', '2', '3', '4', '5']), JSON.stringify(c));
  await shot(page, 'ofrole-3-by-role.png');
  await page.selectOption('#ofRole', '');
  const c2 = await cardOf(page);
  check('3b. by name: as it opened', JSON.stringify(c2.names) === JSON.stringify(ALL) && JSON.stringify(c2.sns) === JSON.stringify(['1', '2', '3', '4', '5']) && c2.shown === '', JSON.stringify(c2));
  await page.selectOption('#ofRole', 'R:BIKE');
  await page.evaluate(() => { paintHeadOnly(); });
  await openFold(page);
  const c3 = await cardOf(page);
  check('3c. a repaint keeps the choice', c3.value === 'R:BIKE' && JSON.stringify(c3.names) === JSON.stringify(['OFFICER BRAVO']) && c3.shown === 'inaonyesha / showing 1 / 5', JSON.stringify(c3));
});
await section('4. a save keeps the choice; the access codes card keeps its own', async () => {
  await page.selectOption('#acRole', 'R:GMO');
  await openFold(page);
  await page.selectOption('#ofRole', 'R:OFFICER');
  await page.evaluate(() => { const vis = Array.prototype.filter.call(document.querySelectorAll('#ofBody tr'), tr => tr.offsetParent !== null); vis[0].querySelector('button[data-user]').click(); });
  await page.waitForSelector('#oRole');
  await page.fill('#oRole', 'BIKE');
  await page.click('#oSave');
  await page.waitForFunction(() => { const b = document.getElementById('ofBody'); if (!b) return false; const r = Array.prototype.filter.call(b.rows, tr => /OFFICER ALPHA/.test(tr.cells[1].innerText))[0]; return !!r && /BIKE/.test(r.cells[4].innerText); });
  await openFold(page);
  const c = await cardOf(page);
  check('4a. an account is saved and the card is drawn again: still on the chosen role, with what is left of it', c.value === 'R:OFFICER' && JSON.stringify(c.names) === JSON.stringify(['OFFICER CHARLIE']) && c.shown === 'inaonyesha / showing 1 / 5', JSON.stringify(c));
  check('4b. and the access codes card above kept its own choice', await page.evaluate(() => document.getElementById('acRole').value) === 'R:GMO');
  check('4c. the save reached the server', (db._dump('call_users').find(r => r.user_id === 'U1') || {}).role === 'BIKE');
  await page.evaluate(() => closeDrawer());
});
await section('5. a phone\'s width', async () => {
  const small = await open({ width: 390, height: 800 }, 'phone width');
  await openFold(small);
  await small.evaluate(() => document.getElementById('ofRole').scrollIntoView({ block: 'center' }));
  const geo = await small.evaluate(() => { const r = document.getElementById('ofRole').getBoundingClientRect(), b = document.getElementById('newOfficer').getBoundingClientRect();
    return { left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), vw: window.innerWidth, btnRight: Math.round(b.right), docW: document.documentElement.scrollWidth }; });
  check('5. at 390 pixels the dropdown and the New officer button are on screen and the page does not scroll sideways', geo.left >= 0 && geo.right <= geo.vw && geo.w >= 120 && geo.btnRight <= geo.vw && geo.docW <= geo.vw + 1, JSON.stringify(geo));
  await small.selectOption('#ofRole', 'R:OFFICER');
  await shot(small, 'ofrole-4-phone.png');
});
check('6. no page error anywhere', errs.length === 0, errs.slice(0, 4).join(' | '));

console.warn = warn; console.error = cerr;
await browser.close(); server.close();
for (const o of ok) console.log('  ok   ' + o);
for (const f of fail) console.log('  FAIL ' + f);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
