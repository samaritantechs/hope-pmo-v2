/* THE CARS SCREEN ON THE PORTAL, IN A REAL BROWSER (handbook Part 283): the real page, module and server over the repository's fake database, with made-up cars, drivers and
   reports and three pictures a report. Run: node tools/browser-checks/portal-fleet.mjs [--shots DIR]. It prints a line per check and exits 1 on the first that fails. */
process.env.SUPABASE_URL = 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
import path from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(path.join(ROOT, 'package.json'));
const { chromium } = require('playwright-core');
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));
const { todayKey, addDaysKey } = await import(path.join(ROOT, 'api/_lib/time.js'));

const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : '';
const today = todayKey(Date.now()), yday = addDaysKey(today, -1);
const uuid = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const log = (n, over) => ({ id: uuid(100 + n), report: uuid(n), kind: 'morning', day: today, at: today + 'T04:1' + (n % 9) + ':00Z', staff_id: 'ST001/2026', driver: 'DEREVA MFANO', plate: 'T123ABC', team: 'KONGOWE', photos: 3,
  odometer: null, litres: null, cost: null, oil_ok: null, water_ok: null, tyres_ok: null, note: null, ...over });
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [{ team: 'KONGOWE', zone: 'DAR CENTER', gmo: null }, { team: 'MBEZI', zone: 'DAR NORTH', gmo: null }],
  access_codes: [{ code: 'ADM1', name: 'ADMIN MFANO', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
    { code: 'NOF1', name: 'MKUU MFANO', role: 'OPM', teams: ['MBEZI'], tabs: ['calls'], supervisor: null }],
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'OPM', tabs: ['calls'] }],
  staff_registry: [{ id: 'ST001/2026', name: 'DEREVA MFANO', status: 'Active', role: 'Field Officer - KONGOWE', driver_of: 'KONGOWE' }],
  fleet_vehicles: [{ plate: 'T123ABC', team: 'KONGOWE', active: true, odometer: 45120 }, { plate: 'T555BBB', team: 'MBEZI', active: true, odometer: 70000 }],
  fleet_logs: [
    log(1, { odometer: 45000, oil_ok: true, water_ok: false, tyres_ok: true, note: 'Gari iko sawa' }),
    log(2, { kind: 'fuel', litres: 30.5, cost: 92000 }),
    log(3, { kind: 'fault', note: 'Tyres - tairi la mbele limeisha', id: uuid(303) }),
    log(3, { kind: 'fault', note: 'Lights - taa moja haiwaki', id: uuid(304) }),
    log(4, { kind: 'wash', cost: 5000, day: yday, at: yday + 'T14:00:00Z' }),
    log(5, { kind: 'evening', odometer: 45120, day: yday, at: yday + 'T15:00:00Z' }),
  ],
  audit_log: [], call_users: [], call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [],
  received_payments: [], complaints: [], customer_locations: [], hints: [], performance_records: [], team_holders: [], claudian_chats: [],
});
supabase.from = db.from; supabase.rpc = db.rpc; supabase.storage = db.storage;
console.warn = () => {}; console.error = () => {};
const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ executablePath: CHROME });
let done = 0;
const ok = (cond, what) => { assert.ok(cond, what); done++; console.log('ok ' + done + ' ' + what); };
try {
  // three made-up pictures for each report, drawn by the browser so that they really show
  const art = await (await browser.newContext()).newPage();
  for (const [report, label] of [[uuid(1), 'ASUBUHI'], [uuid(2), 'MAFUTA'], [uuid(3), 'HITILAFU']]) {
    for (let n = 1; n <= 3; n++) {
      const url = await art.evaluate(([text]) => { const c = document.createElement('canvas'); c.width = 320; c.height = 200; const g = c.getContext('2d');
        g.fillStyle = '#2b4a6f'; g.fillRect(0, 0, 320, 200); g.fillStyle = '#fff'; g.font = 'bold 30px sans-serif'; g.fillText(text, 30, 110); return c.toDataURL('image/jpeg', 0.8); }, [label + ' ' + n]);
      await db.storage.from('fleet-photos').upload(today + '/' + report + '/' + n + '.jpg', Buffer.from(url.split(',')[1], 'base64'), { contentType: 'image/jpeg' });
    }
  }
  const errs = [];
  const signIn = async (code, width) => {
    const page = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage();
    page.on('pageerror', e => errs.push(String(e)));
    page.setDefaultTimeout(15000);
    await page.goto(base + '/portal');
    await page.waitForSelector('#code');
    await page.fill('#code', code);
    await page.click('#inBtn');
    await page.waitForFunction(() => typeof S === 'object' && !!S.me);
    return page;
  };
  const text = (page, sel) => page.$eval(sel, el => el.textContent);
  const page = await signIn('ADM1', 1280);
  await page.click('#nav button[data-v="fleet"]');
  await page.waitForSelector('#flFrom');
  ok((await page.inputValue('#flFrom')) === yday && (await page.inputValue('#flTo')) === today, 'the two dates open on yesterday and today');
  const kpis = await text(page, '.kpis');
  ok(/Magari \/ Cars\s*2/.test(kpis) && /1 bila dereva/.test(kpis) && /92,000/.test(kpis) && /30\.5 L/.test(kpis) && /5,000/.test(kpis) && /Hitilafu \/ Faults\s*2/.test(kpis), 'the figures: ' + kpis.replace(/\s+/g, ' '));
  const rows = () => page.$$eval('.scroll tbody tr:not(.totrow):not(.hdr2)', trs => trs.map(tr => tr.textContent.replace(/\s+/g, ' ')));
  let r = await rows();
  ok(r.length === 2 && /T123ABC/.test(r[0]) && /DEREVA MFANO/.test(r[0]) && /DAR CENTER/.test(r[0]) && /45,120/.test(r[0]) && /T555BBB/.test(r[1]) && /Hakuna \/ None/.test(r[1]), 'a row for each car, its driver or none');
  ok((await text(page, '.scroll tbody tr.totrow')).indexOf('Hakuna') < 0, 'the total row names no driver');
  if (shots) await page.screenshot({ path: shots + '/fleet-cars.png' });
  await page.click('button:has-text("Kilomita / Kilometres")');
  r = await rows();
  ok(r.length === 2 && /Asubuhi \/ Morning/.test(r[0]) && /✓.*✗.*✓/.test(r[0]) && /45,000/.test(r[0]) && /Jioni \/ Evening/.test(r[1]), 'the kilometres: newest first, morning checks ticked or crossed');
  await page.click('button:has-text("Mafuta / Fuel")');
  r = await rows();
  ok(r.length === 1 && /30\.5/.test(r[0]) && /92,000/.test(r[0]), 'the fuel');
  await page.click('button:has-text("Hitilafu / Faults")');
  r = await rows();
  ok(r.length === 2 && /Matairi \/ Tyres/.test(r[0] + r[1]) && /Taa na umeme \/ Lights/.test(r[0] + r[1]), 'the faults, the kind in both languages');
  await page.click('.scroll tbody tr[data-i="0"]');
  await page.waitForFunction(() => document.querySelectorAll('#drawer img').length === 3);
  const card = await text(page, '#drawer');
  ok(/T123ABC/.test(card) && /tairi la mbele/.test(card) && /taa moja/.test(card) && !/ST00\d/.test(card), 'a fault report opens with every fault of it, three photos and no staff ID');
  ok(await page.$$eval('#drawer img', imgs => imgs.every(i => i.complete && i.naturalWidth === 320)), 'the photos really show');
  if (shots) await page.screenshot({ path: shots + '/fleet-report.png' });
  await page.click('#drawer button:has-text("Funga / Close")');
  await page.click('button:has-text("Magari / Cars")');
  await page.fill('#flFrom', today);
  await page.dispatchEvent('#flFrom', 'change');
  await page.waitForFunction(d => S.fl && S.fl.from === d, today);
  ok((await rows()).length === 2 && (await page.inputValue('#flFrom')) === today, 'a date chosen asks again');
  const all = await page.evaluate(() => JSON.stringify(S.fl));
  ok(!/ST00\d|staff_id|ADM1/.test(all), 'the page is handed no staff ID and no code');

  const narrow = await signIn('ADM1', 390);
  await narrow.evaluate(() => go('fleet'));
  await narrow.waitForSelector('#flFrom');
  const wide = await narrow.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 390, 'at phone width the page does not scroll sideways (' + wide + ')');
  if (shots) await narrow.screenshot({ path: shots + '/fleet-phone.png' });

  const other = await signIn('NOF1', 1280);
  ok(!(await other.$('#nav button[data-v="fleet"]')), 'a role without the tick has no Cars in the menu');
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
} finally {
  await browser.close();
  server.close();
}
process.exit(0);
