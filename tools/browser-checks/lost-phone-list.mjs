/* THE LOST BUTTON ON THE OFFICER LOCATIONS LIST, IN A REAL BROWSER: the REAL public/app.html and its modules against the REAL server (server.js
   with every real handler of api/) over the repository's own fake database.

     "Then I think this list of locations should be the one to have a "lost" button" -- the owner, 30 Nov 2026 (handbook Part 183)

   What it proves:

     1. THE LIST HAS THE BUTTON on every row an admin may act on (a code that reported a position, a HOPE Calls handset), not on the admin's own
        code, and the page holds no access code and no row id in its markup;
     2. A CODE'S ROW: the form says not to change the code and asks for the person's new code; Confirm sends the row's id and name (never the code),
        the toast says what the server did, the list is read again and the phone is in the lost card, first; on the server the old code is the
        lost phone's and the person has the new one;
     3. AN OFFICER'S HOPE CALLS ROW: the form has no code box; Confirm moves that handset onto a row of its own; the officer keeps their row;
     4. THE SEARCH BOX STILL WORKS, and a button pressed after a search opens the form of the row it stands on;
     5. A VIEW-ONLY CODE sees the list and no button;
     6. AT A PHONE'S WIDTH the button is on screen beside the name;
     7. no page error anywhere.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/lost-phone-list.mjs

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
const L = await import(path.join(ROOT, 'api/_lib/lost-phone.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));

const DEV = 'a0123456789abcdef', DEV2 = 'afedcba9876543210';
const ago = h => new Date(Date.now() - h * 3600000).toISOString();
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [
    { team: 'KONGOWE', zone: 'DAR CENTER', gmo: 'A GMO', manager: null, opm: 'ZED M', recovery: null, credit: null, expected: null, bike: null, team_code: 'KON123' },
    { team: 'MBAGALA', zone: 'DAR CENTER', gmo: null, manager: null, opm: 'ZED M', recovery: null, credit: null, expected: null, bike: null, team_code: 'MBA456' },
  ],
  access_codes: [
    { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [], supervisor: null, last_lat: -6.9, last_lng: 39.3, last_loc_acc: 8, last_loc_at: ago(1) },
    { code: 'OPM111', name: 'ZED M', role: 'OPM', teams: ['KONGOWE', 'MBAGALA'], tabs: [], supervisor: null, last_lat: -6.8, last_lng: 39.2, last_loc_acc: 5, last_loc_at: ago(11) },
    { code: 'GMO111', name: 'A GMO', role: 'GMO', teams: ['KONGOWE'], tabs: [], supervisor: 'OPM111', last_lat: -3.1, last_lng: 36.6, last_loc_acc: 9, last_loc_at: ago(2) },
    { code: 'AUD111', name: 'AN AUDITOR', role: 'AUDITOR', teams: [], tabs: [], supervisor: null },
  ],
  roles: [
    { role: 'OPM', tabs: ['dashboard', 'followup', 'settings'] },
    { role: 'GMO', tabs: ['dashboard', 'followup'] },
  ],
  call_users: [
    { user_id: 'Uzed', device_id: DEV, name: 'ZED M', role: 'OPM', team: null, is_leader: true, leader_teams: ['KONGOWE', 'MBAGALA'], active: true, phone: '0700000001',
      last_sync: ago(4), last_ts: 0, last_lat: -6.81, last_lng: 39.21, last_loc_acc: 30, last_loc_at: ago(5), registered_at: '2026-10-01T00:00:00.000Z' },
    { user_id: 'Uoff', device_id: DEV2, name: 'ASHA O', role: 'OFFICER', team: 'KONGOWE', is_leader: false, leader_teams: null, active: true, phone: '0700000002',
      last_sync: ago(1), last_ts: 0, last_lat: -6.82, last_lng: 39.22, last_loc_acc: 12, last_loc_at: ago(1), registered_at: '2026-10-01T00:00:00.000Z' },
  ],
  call_logs: [],
  followup_status: [{ ref: 'R1', team: 'KONGOWE', full_name: 'CUST ONE', arrears: 5000, status: 'DEFAULTER', contact: '0711111111' }],
  followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [],
  received_payments: [], complaints: [], customer_locations: [], audit_log: [], hints: [], performance_records: [], team_holders: [],
});
supabase.from = db.from; supabase.rpc = db.rpc;
const warn = console.warn, cerr = console.error; console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 300) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = (page, name) => (process.env.SHOTS ? page.screenshot({ path: path.join(process.env.SHOTS, name), fullPage: false }) : null);
async function pageOf(ctx, label) {
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.setDefaultTimeout(15000);
  return page;
}
async function signIn(page, code) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', code);
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.evaluate(() => go('officerloc'));
  await page.waitForSelector('#olTable');
}
const codeRow = c => db._dump('access_codes').find(r => r.code === c);
const userRow = id => db._dump('call_users').find(r => r.user_id === id);
const ALL_CODES = /OPM111|GMO111|AUD111|ADM1\b|ZEDNEW7/;
const rowsOf = page => page.evaluate(() => Array.prototype.map.call(document.querySelectorAll('#olTable tbody tr'), tr => ({
  text: tr.innerText.replace(/\s+/g, ' '), btn: !!tr.querySelector('button.ollost'), shown: tr.style.display !== 'none' })));
const toastOf = page => page.evaluate(() => { const t = document.getElementById('toast'); return t ? t.innerText.replace(/\s+/g, ' ') : ''; });

/* ---------------------------------------------------------------------------------------------- 1. the list has the button */
const adminCtx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
const admin = await pageOf(adminCtx, 'admin');
const sent = [];
admin.on('request', q => { if (/\/api\/portal$/.test(q.url()) && q.method() === 'POST') { try { sent.push(JSON.parse(q.postData() || '{}')); } catch (e) { /* not ours */ } } });
await signIn(admin, 'ADM1');
const rows1 = await rowsOf(admin);
const find = (rows, re) => rows.find(r => re.test(r.text));
check('1a. every row an admin may act on has the button: the code that reported a position, another code, a leader\'s handset, an officer\'s handset',
  rows1.length === 5 && rows1.filter(r => r.btn).length === 4 && find(rows1, /ZED M.*HOPE PMO/).btn && find(rows1, /A GMO/).btn && find(rows1, /ZED M.*HOPE Calls/).btn && find(rows1, /ASHA O/).btn,
  JSON.stringify(rows1.map(r => [r.text.slice(0, 40), r.btn])));
check('1b. the admin\'s own code is on the list and has no button (nobody marks the code they are signed in with)', !!find(rows1, /THE ADMIN/) && !find(rows1, /THE ADMIN/).btn);
const html1 = await admin.evaluate(() => document.documentElement.outerHTML);
check('1c. the page\'s markup holds no access code and no row id', !ALL_CODES.test(html1.replace(/ADM1/g, m => (/value="ADM1"|hopeCode/.test(html1) ? '' : m))) && !html1.includes(L.lostRowId('OPM111')) && !html1.includes('Uoff'),
  (html1.match(ALL_CODES) || [''])[0]);
const heads1 = await admin.evaluate(() => Array.prototype.map.call(document.querySelectorAll('#olTable thead th'), th => th.textContent.replace(/\s+/g, ' ').trim()));      // as written: the style sheet draws headings in capitals
check('1d. the teams a code holds are the LAST column, after the last sync, and the name with its map link is still the first (handbook Part 326)',
  heads1.length === 8 && /^Timu \/ Team$/.test(heads1[7]) && /Last sync/.test(heads1[6]) && /^Jina \/ Name/.test(heads1[0])
  && await admin.evaluate(() => Array.prototype.every.call(document.querySelectorAll('#olTable tbody tr'), tr => tr.cells.length === 8 && !!tr.cells[0].querySelector('a'))),
  JSON.stringify(heads1));
await shot(admin, 'lostlist-1-list.png');

/* ---------------------------------------------------------------------------------------------- 2. a code's row */
await admin.evaluate(() => { const tr = Array.prototype.find.call(document.querySelectorAll('#olTable tbody tr'), t => /ZED M/.test(t.innerText) && /HOPE PMO/.test(t.innerText)); tr.querySelector('button.ollost').click(); });
await admin.waitForSelector('#olGo');
const ask = await admin.evaluate(() => document.getElementById('drawer').innerText.replace(/\s+/g, ' '));
check('2a. the form names the row, says not to change or delete the old code, what the press does, and asks for the person\'s new code',
  /ZED M · OPM · HOPE PMO/.test(ask) && /Do not change or delete the old code/.test(ask) && /Usibadilishe wala kufuta/.test(ask) && /goes on receiving where the phone is/.test(ask) && !!(await admin.$('#olNew')), ask.slice(0, 200));
await shot(admin, 'lostlist-2-ask.png');
const n0 = sent.length;
await admin.fill('#olNew', 'ZEDNEW7');
await admin.click('#olGo');
await admin.waitForFunction(() => /Simu zilizopotea \/ Lost phones/.test(document.body.innerText));
const press1 = sent.slice(n0).find(s => s.fn === 'phoneLostRow');
check('2b. the press sent the row\'s keyed id and name, and no access code but the admin\'s own sign-in',
  !!press1 && press1.args.source === 'portal' && press1.args.rid === L.lostRowId('OPM111') && press1.args.name === 'ZED M' && press1.args.newCode === 'ZEDNEW7' && !/OPM111/.test(JSON.stringify(press1)),
  JSON.stringify(press1));
const toast2 = await toastOf(admin);
check('2c. the toast says what the server did: the old code still listened to, the new code, the handset', /the old code opens nothing and is still listened to/.test(toast2) && /ZEDNEW7/.test(toast2) && /1 HOPE Calls handset/.test(toast2), toast2);
const after2 = await admin.evaluate(() => {
  const cards = Array.prototype.slice.call(document.querySelectorAll('.card'));
  const lost = cards.find(c => /Simu zilizopotea \/ Lost phones/.test(c.innerText));
  const main = cards.find(c => /Mahali walipo maafisa \/ Officer locations/.test(c.innerText) && c !== lost);
  return { lost: lost ? lost.innerText.replace(/\s+/g, ' ') : '', first: !!lost && !!main && (lost.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    kpis: ((document.querySelector('.kpis') || {}).innerText || '').replace(/\s+/g, ' ') };
});
check('2d. the list was read again: the phone is in the lost card, above the list, the code and its handset', after2.first && /Lost phones\s*2/i.test(after2.kpis) && /ZED M \(SIMU IMEPOTEA\)/.test(after2.lost), after2.kpis + ' | ' + after2.lost.slice(0, 120));
check('2e. on the server: the old code is the lost phone\'s (unchanged as a code, its position kept), the person has the new code, the handset is on a row of its own',
  codeRow('OPM111').role === L.LOST_ROLE && codeRow('OPM111').last_lat === -6.8 && !!codeRow('ZEDNEW7') && codeRow('ZEDNEW7').role === 'OPM' && userRow('Uzed').device_id == null
  && db._dump('call_users').some(r => L.isLostRole(r.role) && r.device_id === DEV));
const rows2 = await rowsOf(admin);
check('2f. the lost rows have no button any more; the others still do', rows2.filter(r => /Lost phone/.test(r.text)).every(r => !r.btn) && find(rows2, /A GMO/).btn && find(rows2, /ASHA O/).btn, JSON.stringify(rows2.map(r => [r.text.slice(0, 30), r.btn])));
check('2g. the person is not shown standing where the lost phone is: their own row, now without a phone, left the list (and has nothing to press)',
  !rows2.some(r => /^\S* ?ZED M (Imepotea|HOPE)/.test(r.text) && !/SIMU IMEPOTEA/.test(r.text)) && userRow('Uzed').last_lat == null, JSON.stringify(rows2.map(r => r.text.slice(0, 34))));
await shot(admin, 'lostlist-3-after-code.png');

/* ---------------------------------------------------------------------------------------------- 3. an officer's HOPE Calls row */
await admin.evaluate(() => { const tr = Array.prototype.find.call(document.querySelectorAll('#olTable tbody tr'), t => /ASHA O/.test(t.innerText)); tr.querySelector('button.ollost').click(); });
await admin.waitForSelector('#olGo');
const ask3 = await admin.evaluate(() => document.getElementById('drawer').innerText.replace(/\s+/g, ' '));
check('3a. an officer\'s handset: no box for a code and no word about one; it says the officer registers on their next phone as usual',
  !(await admin.$('#olNew')) && !/Do not change or delete/.test(ask3) && /ASHA O · OFFICER · HOPE Calls/.test(ask3) && /registers on their next phone as usual/.test(ask3), ask3.slice(0, 200));
await shot(admin, 'lostlist-4-ask-officer.png');
const n3 = sent.length;
await admin.click('#olGo');
await admin.waitForFunction(() => /Lost phones\s*3/i.test(((document.querySelector('.kpis') || {}).innerText || '').replace(/\s+/g, ' ')));
const press3 = sent.slice(n3).find(s => s.fn === 'phoneLostRow');
check('3b. the press named the handset by its id and name', !!press3 && press3.args.source === 'calls' && press3.args.id === 'Uoff' && press3.args.name === 'ASHA O', JSON.stringify(press3));
const toast3 = await toastOf(admin);
check('3c. the toast says the handset sees no customer and goes on reporting', /HOPE Calls handset of ASHA O sees no customer now and goes on reporting/.test(toast3), toast3);
check('3d. on the server: the officer keeps their row, number and team; the phone is on a lost row of its own; no access code was touched',
  userRow('Uoff').device_id == null && userRow('Uoff').phone === '0700000002' && userRow('Uoff').team === 'KONGOWE'
  && db._dump('call_users').some(r => L.isLostRole(r.role) && r.device_id === DEV2) && db._dump('access_codes').length === 5 && codeRow('GMO111').role === 'GMO');

/* ---------------------------------------------------------------------------------------------- 4. the search box, and a press after a search */
await admin.fill('#olQ', 'a gmo');
const rows4 = await rowsOf(admin);
check('4a. the search box still narrows the list', rows4.filter(r => r.shown).length === 1 && /A GMO/.test(rows4.find(r => r.shown).text), JSON.stringify(rows4.map(r => [r.text.slice(0, 20), r.shown])));
await admin.evaluate(() => { const tr = Array.prototype.find.call(document.querySelectorAll('#olTable tbody tr'), t => t.style.display !== 'none'); tr.querySelector('button.ollost').click(); });
await admin.waitForSelector('#olGo');
const ask4 = await admin.evaluate(() => document.getElementById('drawer').innerText.replace(/\s+/g, ' '));
check('4b. a button pressed after a search opens the form of the row it stands on', /A GMO · GMO · HOPE PMO/.test(ask4), ask4.slice(0, 120));
await admin.click('#olBack');
const closed = await admin.evaluate(() => { const b = document.getElementById('olGo'); return !b || b.offsetParent === null; });
check('4c. Back closes the form and changes nothing', codeRow('GMO111').role === 'GMO' && closed);

/* ---------------------------------------------------------------------------------------------- 5. a view-only code */
const audCtx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
const aud = await pageOf(audCtx, 'auditor');
await signIn(aud, 'AUD111');
const rows5 = await rowsOf(aud);
check('5. a view-only code sees the list and no button at all', rows5.length >= 3 && rows5.every(r => !r.btn), JSON.stringify(rows5.map(r => [r.text.slice(0, 30), r.btn])));

/* ---------------------------------------------------------------------------------------------- 6. at a phone's width */
const smallCtx = await browser.newContext({ viewport: { width: 390, height: 800 } });
const small = await pageOf(smallCtx, 'phone width');
await signIn(small, 'ADM1');
const geo = await small.evaluate(() => {
  const b = document.querySelector('#olTable button.ollost'); if (!b) return null;
  const r = b.getBoundingClientRect(), a = b.closest('td').querySelector('a').getBoundingClientRect();
  return { left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), vw: window.innerWidth, firstCell: b.closest('td') === b.closest('tr').cells[0], nameLeft: Math.round(a.left) };
});
check('6. at 390 pixels the button is in the first column, on screen without scrolling the table sideways', !!geo && geo.firstCell && geo.left >= 0 && geo.right <= geo.vw && geo.w > 40, JSON.stringify(geo));
await shot(small, 'lostlist-5-phone-width.png');

/* ---------------------------------------------------------------------------------------------- 7. no page error */
check('7. no page error anywhere', errs.length === 0, errs.slice(0, 4).join(' | '));

console.warn = warn; console.error = cerr;
await browser.close(); server.close();
for (const o of ok) console.log('  ok   ' + o);
for (const f of fail) console.log('  FAIL ' + f);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
