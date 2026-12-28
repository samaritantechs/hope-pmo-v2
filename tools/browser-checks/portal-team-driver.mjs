/* A TEAM'S DRIVER AND ITS CAR, CHOSEN ON HR STAFF DATA, IN A REAL BROWSER: the REAL public/app.html and public/mod/advance.js against the REAL server (server.js with every
   real handler of api/) over the repository's own fake database.

     "GMO assigns a driver per team (HR tab)" -- the owner, 12 Dec 2026, item 9 (handbook Part 277)

   What it proves, with made-up teams, staff and plates:

     1. A GMO taps a Field Officer of the list: the small card has the driver box above the red button, the team of the card chosen and the plate empty; no
        "Dereva wa / Driver of" column until somebody drives;
     2. MAKE DRIVER: an empty plate is said and nothing is sent; a typed plate is kept as one key, the toast says who now drives what, the list gains the column;
     3. A SECOND PERSON OF THE TEAM: the team's car fills itself in, the toast says whose mark came off, the column moves;
     4. THE DRIVER'S OWN CARD says what they drive and offers to remove; remove takes the mark off and the car stays the team's;
     5. THE ADMIN'S FORM has the same box under the status buttons for a Field Officer and none for another role;
     6. THE PHONE'S WIDTH: the card fits, no sideways scroll, the box and the button are inside the screen;
     7. BEFORE db/RUN-ME-132 IS RUN the box says which file and offers no button;
     8. no page error anywhere.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-team-driver.mjs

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

const teams = [
  { team: 'HIMO', zone: 'NORTH', gmo: 'OMARI SEIF', team_code: 'TC-HIMO-04' },
  { team: 'BUNDA', zone: 'LAKE COAST', gmo: 'ASHA KIMARO', team_code: 'TC-BUND-05' },
].map(t => ({ opm: null, recovery: null, manager: null, credit: null, expected: null, bike: null, ...t }));
const staff = [
  ['GGG/002/2026', 'OMARI SEIF', 'GMO - NORTH', 'NORTH'],
  ['FFF/004/2026', 'NURU FO', 'Field Officer - HIMO', 'NORTH'],
  ['FFF/006/2026', 'PILI FO', 'Field Officer - HIMO', 'NORTH'],
  ['FFF/007/2026', 'BONGE DEREVA', 'Driver - HIMO', 'NORTH'],
  ['FFF/005/2026', 'LEILA FO', 'Field Officer - BUNDA', 'LAKE COAST'],
].map(([id, name, role, zone], i) => ({ id, name, role, zone, driver_of: null, reg_date: '2026-03-0' + (1 + i), phone: '07' + String(10000000 + i * 37).slice(0, 8), bank: 'CRDB', account: String(15000000000 + i * 7919), status: 'Active' }));
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams,
  access_codes: [
    { code: 'ADM1', name: 'ADMIN ONE', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
    { code: 'GMN1', name: 'OMARI SEIF', role: 'GMO', teams: ['HIMO'], tabs: ['advstaff'], supervisor: null },
  ],
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'GMO', tabs: ['advstaff'] }],
  staff_registry: staff, fleet_vehicles: [], audit_log: [],
  call_users: [], call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [],
  received_payments: [], complaints: [], customer_locations: [], hints: [], performance_records: [], team_holders: [], claudian_chats: [],
});
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 600) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = async (page, name) => {
  if (!process.env.SHOTS) return;
  await page.screenshot({ path: path.join(process.env.SHOTS, name), fullPage: false });
};
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); } };
const card = name => db._dump('staff_registry').find(r => r.name === name);
const cars = () => db._dump('fleet_vehicles').map(v => [v.plate, v.team, v.active]);
const sent = [];

async function open(width, code, label) {
  const ctx = await browser.newContext({ viewport: { width, height: 844 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.on('request', r => { if (r.method() === 'POST' && /advDriverSet/.test(r.postData() || '')) sent.push(r.postData()); });
  page.on('dialog', d => d.accept());
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', code);
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.evaluate(() => go('advstaff'));
  await page.waitForSelector('#view tbody tr');
  return { ctx, page };
}
const tap = async (page, name) => { await page.evaluate(() => closeDrawer()); await page.click('#view tbody tr:has-text("' + name + '") td:nth-child(2)'); await page.waitForSelector('#drawer .fld, #drawer .note'); };
const seen = page => page.evaluate(() => {
  const el = id => document.getElementById(id);
  const sel = el('asDrvTeam');
  const drawer = document.getElementById('drawer');
  const order = ['asDrvSet', 'asOff', 'asActive'].filter(id => el(id)).sort((a, b) => (el(a).compareDocumentPosition(el(b)) & 4 ? -1 : 1));
  return {
    team: sel ? sel.value : null, teams: sel ? Array.prototype.map.call(sel.options, o => o.value) : [],
    plate: el('asDrvPlate') ? el('asDrvPlate').value : null,
    set: el('asDrvSet') ? el('asDrvSet').textContent.trim() : null, off: !!el('asDrvOff'), order,
    text: drawer ? drawer.textContent : '',
  };
});
const heads = page => page.evaluate(() => Array.prototype.map.call(document.querySelectorAll('#view thead th'), t => t.textContent.trim()));
const cellOf = (page, name, head) => page.evaluate(([n, h]) => {
  const th = Array.prototype.map.call(document.querySelectorAll('#view thead th'), t => t.textContent.trim());
  const i = th.findIndex(t => t.indexOf(h) === 0);
  const tr = Array.prototype.find.call(document.querySelectorAll('#view tbody tr'), r => r.textContent.indexOf(n) >= 0);
  return i < 0 || !tr ? null : tr.children[i].textContent.trim();
}, [name, head]);
const toastNow = page => page.evaluate(() => { const t = document.getElementById('toast'); return t && t.style.display !== 'none' ? t.textContent.trim() : ''; });
const closed = page => page.waitForFunction(() => document.getElementById('drawerBg').style.display === 'none', null, { timeout: 8000 });
const settled = async page => { await closed(page); await page.waitForSelector('#view tbody tr'); await page.waitForTimeout(150); };

/** Words of the list that are cut in the middle (a browser may break after a hyphen or a slash, so those are not words here), and how far the table slides sideways. */
const readable = page => page.evaluate(() => {
  const bad = [];
  document.querySelectorAll('#view table th, #view table td').forEach(cell => {
    const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const re = /[^\s\-\/]+/g; let m;
      while ((m = re.exec(n.nodeValue))) {
        const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
        if (new Set(Array.prototype.map.call(r.getClientRects(), x => Math.round(x.top))).size > 1) bad.push(m[0]);
      }
    }
  });
  const sc = document.querySelector('#view .scroll');
  return { n: bad.length, sample: bad.slice(0, 6), over: sc ? sc.scrollWidth - sc.clientWidth : -1 };
});
const WIDTHS = [1024, 1280, 1366, 1440];
async function measure(label) {
  const p = await open(1366, 'GMN1', label);
  const out = {};
  for (const w of WIDTHS) { await p.page.setViewportSize({ width: w, height: 844 }); await p.page.waitForTimeout(120); out[w] = await readable(p.page); }
  await p.page.setViewportSize({ width: 1366, height: 844 });
  await shot(p.page, label + '.png');
  await p.ctx.close();
  return out;
}

let g;
await section('1. the GMO\'s card', async () => {
  g = await open(1366, 'GMN1', 'gmo');
  check('1a. no driver column while nobody drives', !(await heads(g.page)).some(h => h.indexOf('Driver') === 0), JSON.stringify(await heads(g.page)));
  await shot(g.page, 'driver-0-list.png');
  await tap(g.page, 'NURU FO');
  const s = await seen(g.page);
  check('1b. the card has the driver box above the red button', s.order.join('>') === 'asDrvSet>asOff', JSON.stringify(s.order));
  check('1c. the team of the card is chosen out of the GMO\'s teams alone, the plate is empty, the button says Make driver',
    s.team === 'HIMO' && s.teams.join('|') === '|HIMO' && s.plate === '' && /Make driver/.test(s.set || '') && !s.off, JSON.stringify(s));
  await shot(g.page, 'driver-1-card.png');
});

await section('2. make driver', async () => {
  const n0 = sent.length;
  await g.page.click('#asDrvSet');
  check('2a. with no plate the page says so and sends nothing', /^Type the car's plate\.$/.test((await toastNow(g.page)).trim()) && sent.length === n0, await toastNow(g.page));
  await g.page.fill('#asDrvPlate', 't 123 abc');
  await g.page.click('#asDrvSet');
  await settled(g.page);
  check('2b. the toast says who drives what', /NURU FO is the driver of HIMO \u00B7 T123ABC\./.test(await toastNow(g.page)), await toastNow(g.page));
  check('2c. one ask, one write: the mark on the card and the car of the team', sent.length === n0 + 1 && card('NURU FO').driver_of === 'HIMO' && JSON.stringify(cars()) === '[["T123ABC","HIMO",true]]', JSON.stringify(cars()));
  check('2d. the list now has the column, after Zone, and it says HIMO beside the driver alone',
    (await heads(g.page)).findIndex(h => h.indexOf('Driver') === 0) === (await heads(g.page)).indexOf('Zone') + 1 && (await cellOf(g.page, 'NURU FO', 'Driver')) === 'HIMO' && (await cellOf(g.page, 'PILI FO', 'Driver')) !== 'HIMO',
    JSON.stringify(await heads(g.page)));
  await shot(g.page, 'driver-2-list.png');
});

await section('3. a second person of the team', async () => {
  await tap(g.page, 'PILI FO');
  const s = await seen(g.page);
  check('3a. the team\'s car fills itself in', s.team === 'HIMO' && s.plate === 'T123ABC', JSON.stringify(s));
  await g.page.click('#asDrvSet');
  await settled(g.page);
  check('3b. the toast names whose mark came off', /PILI FO is the driver of HIMO \u00B7 T123ABC\. Taken off: NURU FO\./.test(await toastNow(g.page)), await toastNow(g.page));
  check('3c. one driver a team', card('PILI FO').driver_of === 'HIMO' && !card('NURU FO').driver_of && (await cellOf(g.page, 'PILI FO', 'Driver')) === 'HIMO', JSON.stringify([card('PILI FO').driver_of, card('NURU FO').driver_of]));
});

await section('4. the driver\'s own card', async () => {
  await tap(g.page, 'PILI FO');
  const s = await seen(g.page);
  check('4a. it says what they drive and offers to remove', /Drives for HIMO \u00B7 car T123ABC/.test(s.text) && !/Sasa ni dereva/.test(s.text) && s.off && /Save driver/.test(s.set || ''), s.text.slice(0, 300));
  await shot(g.page, 'driver-3-remove.png');
  await g.page.click('#asDrvOff');
  await settled(g.page);
  check('4b. remove takes the mark off, the car stays the team\'s, and the column is gone when nobody drives',
    !card('PILI FO').driver_of && JSON.stringify(cars()) === '[["T123ABC","HIMO",true]]' && !(await heads(g.page)).some(h => h.indexOf('Driver') === 0), JSON.stringify(cars()));
  await g.ctx.close();
});

await section('5. the admin\'s form', async () => {
  const a = await open(1366, 'ADM1', 'admin');
  await tap(a.page, 'LEILA FO');
  let s = await seen(a.page);
  check('5a. the box is under the status buttons for a Field Officer, with every team', s.order.join('>') === 'asActive>asDrvSet' && s.teams.join('|') === '|BUNDA|HIMO' && s.team === 'BUNDA', JSON.stringify(s));
  await tap(a.page, 'OMARI SEIF');
  s = await seen(a.page);
  check('5b. another role has no driver box', s.set === null && s.team === null && s.order.join() === 'asActive', JSON.stringify(s));
  await a.ctx.close();
});

await section('6. the phone\'s width', async () => {
  const p = await open(390, 'GMN1', 'phone');
  await tap(p.page, 'NURU FO');
  const m = await p.page.evaluate(() => {
    const d = document.getElementById('drawer'), vw = document.documentElement.clientWidth;
    const box = id => { const e = document.getElementById(id); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width) }; };
    return { sideways: d.scrollWidth > d.clientWidth + 1, vw, team: box('asDrvTeam'), plate: box('asDrvPlate'), set: box('asDrvSet'), off: box('asOff') };
  });
  check('6a. at 390 px nothing scrolls sideways and the team, the plate, the button and the red button are inside the screen',
    !m.sideways && [m.team, m.plate, m.set, m.off].every(b => b && b.left >= 0 && b.right <= m.vw && b.width > 150), JSON.stringify(m));
  await shot(p.page, 'driver-4-phone.png');
  await p.ctx.close();
});

await section('7b. the list stays readable with the column', async () => {
  for (const r of db._dump('staff_registry')) r.driver_of = null;
  const without = await measure('driver-5-list-without');
  card('BONGE DEREVA').driver_of = 'HIMO';
  const withIt = await measure('driver-6-list-with');
  for (const w of WIDTHS) {
    check('7b-' + w + '. at ' + w + ' px no word of the list is cut with the column' + (w >= 1280 ? ', and nothing slides sideways (Status stays in sight)' : ' (a narrow laptop may slide a little)'),
      withIt[w].n === 0 && (w < 1280 || withIt[w].over <= 0), JSON.stringify({ without: without[w], with: withIt[w] }));
  }
});

await section('7. before the file is run', async () => {
  for (const r of db._dump('staff_registry')) delete r.driver_of;
  const p = await open(1366, 'GMN1', 'unmigrated');
  await tap(p.page, 'NURU FO');
  const s = await seen(p.page);
  check('7a. the box names the file and offers no button; the red button is still there', /RUN-ME-132-drivers-and-cars\.sql/.test(s.text) && s.set === null && s.order.join() === 'asOff', s.text.slice(0, 400));
  await p.ctx.close();
});

check('8. no page error anywhere', errs.length === 0, errs.slice(0, 3).join(' ; '));
await browser.close();
server.close();
console.log(ok.map(x => '  PASS ' + x).join('\n'));
if (fail.length) console.log(fail.map(x => '  FAIL ' + x).join('\n'));
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
