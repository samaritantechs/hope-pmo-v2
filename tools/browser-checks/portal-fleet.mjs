/* THE CARS SCREEN ON THE PORTAL, IN A REAL BROWSER (handbook Parts 283, 285 and 286): the real page, module and server over the repository's fake database, with made-up cars,
   drivers, reports, faults and fuel cards and three pictures a report. Run: node tools/browser-checks/portal-fleet.mjs [--shots DIR]. It prints a line per check and exits 1
   on the first that fails. */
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
const old = addDaysKey(today, -23);
const tables = {
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [{ team: 'KONGOWE', zone: 'DAR CENTER', gmo: null }, { team: 'MBEZI', zone: 'DAR NORTH', gmo: null }],
  access_codes: [{ code: 'ADM1', name: 'ADMIN MFANO', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
    { code: 'NOF1', name: 'MKUU MFANO', role: 'OPM', teams: ['MBEZI'], tabs: ['calls'], supervisor: null },
    { code: 'SUP1', name: 'MSIMAMIZI MFANO', role: 'GMO', teams: ['KONGOWE'], tabs: ['fleet'], supervisor: null },
    { code: 'PRT1', name: 'MHASIBU MFANO', role: 'FUELDESK', teams: ['KONGOWE', 'MBEZI'], tabs: [], supervisor: null }],
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'OPM', tabs: ['calls'] }, { role: 'GMO', tabs: ['fleet'] }, { role: 'FUELDESK', tabs: ['fleet_fuel', 'fleet_open'] }],
  staff_registry: [{ id: 'ST001/2026', name: 'DEREVA MFANO', status: 'Active', role: 'Field Officer - KONGOWE', driver_of: 'KONGOWE' }],
  fleet_vehicles: [{ plate: 'T123ABC', team: 'KONGOWE', active: true, odometer: 45120 }, { plate: 'T555BBB', team: 'MBEZI', active: true, odometer: 70000 }],
  fleet_logs: [
    log(1, { odometer: 45000, oil_ok: true, water_ok: false, tyres_ok: true, note: 'Gari iko sawa' }),
    log(2, { kind: 'fuel', litres: 30.5, cost: 92000 }),
    log(3, { kind: 'fault', note: 'Tyres - tairi la mbele limeisha', id: uuid(303), status: 'pending' }),
    log(3, { kind: 'fault', note: 'Lights - taa moja haiwaki', id: uuid(304), status: 'pending' }),
    log(6, { kind: 'fault', note: 'Brakes - breki zinalia', id: uuid(306), status: 'garage', repair_cost: 80000, day: old, at: old + 'T08:00:00Z', plate: 'T555BBB', team: 'MBEZI' }),
    log(4, { kind: 'wash', cost: 5000, day: yday, at: yday + 'T14:00:00Z' }),
    log(5, { kind: 'evening', odometer: 45120, day: yday, at: yday + 'T15:00:00Z' }),
  ],
  audit_log: [], call_users: [], call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [],
  received_payments: [], complaints: [], customer_locations: [], hints: [], performance_records: [], team_holders: [], claudian_chats: [],
  fleet_fuel_cards: [{ team: 'KONGOWE', card_number: '7001 2233 4455', balance: 500000, balance_at: yday + 'T00:00:00Z', updated_by: 'ADMIN MFANO' }],
};
const rpc = { fleet_card_spend: (store, a) => store.fleet_fuel_cards.rows.filter(c => !a.p_teams || a.p_teams.includes(c.team)).map(c => {
  const mine = store.fleet_logs.rows.filter(l => l.kind === 'fuel' && l.team === c.team && String(l.at) > String(c.balance_at));
  return { team: c.team, fills: mine.length, spent: mine.reduce((s, l) => s + Number(l.cost || 0), 0) };
}) };
const db = fakeDb(tables, { rpc });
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
  for (const part of ['Hazijarekebishwa / Not repaired', 'Kadi za mafuta / Fuel cards']) {
    await narrow.click('button:has-text("' + part + '")');
    await narrow.waitForFunction(() => !/Inapakia/.test(document.querySelector('#view').textContent));
    const w = await narrow.evaluate(() => document.documentElement.scrollWidth);
    ok(w <= 390, 'at phone width "' + part + '" does not scroll sideways (' + w + ')');
    if (shots) await narrow.screenshot({ path: shots + '/fleet-phone-' + part.split(' ')[0] + '.png' });
  }

  /* TYRES, ACCIDENTS, EQUIPMENT AND LICENCES (Part 286), on a fresh book with one of each and a licence that ends soon */
  const t3 = structuredClone(tables);
  t3.fleet_logs.push(log(20, { kind: 'tyre', cost: 150000, details: { side: 'FL' }, note: 'tairi jipya' }),
    log(21, { kind: 'accident', note: 'Gari liligongwa nyuma', details: { date: today, time: '08:30', location: 'Kariakoo', activity: 'Kurudi ofisini', type: 'Kugongana', police: true, medical: false } }),
    log(22, { kind: 'equipment', photos: 0, details: { spareTyre: true, wheelSpanner: false, triangle: true, fireExtinguisher: true } }),
    log(23, { kind: 'licence', photos: 0, plate: 'T123ABC', details: { number: 'TZ 1234 ABC', expiry: addDaysKey(today, 12), status: 'expiring' } }));
  const db3 = fakeDb(t3, { rpc });
  for (let n = 1; n <= 3; n++) await db3.storage.from('fleet-photos').upload(today + '/' + uuid(21) + '/' + n + '.jpg', await db.storage.from('fleet-photos').download(today + '/' + uuid(1) + '/' + n + '.jpg').then(async g => Buffer.from(await g.data.arrayBuffer())), { contentType: 'image/jpeg' });
  supabase.from = db3.from; supabase.rpc = db3.rpc; supabase.storage = db3.storage;
  const more = await signIn('ADM1', 1280);
  await more.click('#nav button[data-v="fleet"]');
  await more.waitForSelector('#flFrom');
  const mrows = () => more.$$eval('.scroll tbody tr:not(.totrow):not(.hdr2)', trs => trs.map(tr => tr.textContent.replace(/\s+/g, ' ')));
  ok(/Ajali \/ Accidents\s*1/.test(await text(more, '.kpis')) && /150,000/.test(await text(more, '.kpis')), 'the head counts the tyres and the accidents');
  await more.click('button:has-text("Matairi / Tyres")');
  let m = await mrows();
  ok(m.length === 1 && /Mbele kushoto \/ Front left/.test(m[0]) && /150,000/.test(m[0]) && /tairi jipya/.test(m[0]), 'the tyres: which one and its cost: ' + m[0]);
  await more.click('button:has-text("Vifaa / Equipment")');
  m = await mrows();
  ok(m.length === 1 && /✓.*✗.*✓.*✓/.test(m[0]), 'the equipment check, item by item: ' + m[0]);
  await more.click('button:has-text("Leseni / Licences")');
  await more.waitForFunction(() => S.fl && S.fl.licence && document.querySelector('.scroll tbody tr'));
  m = await mrows();
  ok(m.length === 2 && /Inakaribia \/ Ends soon/.test(m[0]) && /TZ 1234 ABC/.test(m[0]) && /12/.test(m[0]) && /Hakuna kumbukumbu/.test(m[1]), 'each car\'s licence, the one ending soon first: ' + m.join(' | '));
  if (shots) await more.screenshot({ path: shots + '/fleet-licences.png' });
  await more.click('button:has-text("Ajali / Accidents")');
  m = await mrows();
  ok(m.length === 1 && /Kariakoo/.test(m[0]) && /Kugongana/.test(m[0]) && /liligongwa/.test(m[0]), 'the accidents: ' + m[0]);
  await more.click('.scroll tbody tr[data-i="0"]');
  await more.waitForSelector('#flAct');
  await more.waitForFunction(() => document.querySelectorAll('#drawer img').length === 3);
  const acard = (await text(more, '#drawer')).replace(/\s+/g, ' ');
  ok(/Kurudi ofisini/.test(acard) && /08:30/.test(acard) && /Polisi/.test(acard), 'an accident opens with everything the driver wrote and its photos');
  await more.fill('#flAct', 'Onyo kwa dereva');
  await more.fill('#flAccCost', '350,000');
  await more.fill('#flPaidBy', 'Bima');
  if (shots) await more.screenshot({ path: shots + '/fleet-accident.png' });
  await more.click('#flAccSave');
  await more.waitForFunction(() => /Imehifadhiwa/.test(document.querySelector('#toast').textContent));
  await more.waitForFunction(() => S.fl && S.fl.rows.some(x => x.repairCost === 350000));
  const wrote = db3._dump('fleet_logs').find(l => l.kind === 'accident');
  ok(wrote.repair_cost === 350000 && wrote.details.paidBy === 'Bima' && wrote.details.action === 'Onyo kwa dereva' && wrote.note === 'Gari liligongwa nyuma', 'the office\'s half is saved beside what the driver wrote');
  m = await mrows();
  ok(/350,000/.test(m[0]) && /Bima/.test(m[0]), 'and the list shows the cost and who paid');
  const phoneMore = await signIn('ADM1', 390);
  await phoneMore.evaluate(() => go('fleet'));
  await phoneMore.waitForSelector('#flFrom');
  for (const part of ['Ajali / Accidents', 'Leseni / Licences']) {
    await phoneMore.click('button:has-text("' + part + '")');
    await phoneMore.waitForFunction(() => !/Inapakia/.test(document.querySelector('#view').textContent));
    ok((await phoneMore.evaluate(() => document.documentElement.scrollWidth)) <= 390, 'at phone width "' + part + '" does not scroll sideways');
    if (shots) await phoneMore.screenshot({ path: shots + '/fleet-phone-' + part.split(' ')[0] + '.png' });
  }
  const sup3 = await signIn('SUP1', 1280);
  await sup3.click('#nav button[data-v="fleet"]');
  await sup3.waitForSelector('#flFrom');
  await sup3.click('button:has-text("Ajali / Accidents")');
  await sup3.click('.scroll tbody tr[data-i="0"]');
  await sup3.waitForSelector('#drawer .frow');
  ok(!(await sup3.$('#flAct')) && /Onyo kwa dereva/.test(await text(sup3, '#drawer')), 'a supervisor reads the accident and what the office wrote, with no editor');
  supabase.from = db.from; supabase.rpc = db.rpc; supabase.storage = db.storage;

  /* THE FAULTS NOT REPAIRED AND THE FUEL CARDS (Part 285) */
  await page.click('button:has-text("Magari / Cars")');
  await page.fill('#flFrom', yday);
  await page.dispatchEvent('#flFrom', 'change');
  await page.waitForFunction(d => S.fl && S.fl.from === d, yday);
  ok(/of these: 2 hazijarekebishwa/.test((await text(page, '.kpis')).replace(/\s+/g, ' ')), 'the faults tile says how many of them are not repaired');
  await page.click('button:has-text("Hazijarekebishwa / Not repaired")');
  await page.waitForFunction(() => S.fl && S.fl.open && document.querySelector('.scroll tbody tr'));
  r = await rows();
  ok(r.length === 3 && /23/.test(r[0]) && /Breki \/ Brakes/.test(r[0]) && /Inahitaji gereji/.test(r[0]) && /80,000/.test(r[0]) && /Inasubiri \/ Pending/.test(r[1]), 'the faults not repaired, the longest waiting first: ' + r[0])
  if (shots) await page.screenshot({ path: shots + '/fleet-open.png' });
  await page.click('.scroll tbody tr[data-i="1"]');
  await page.waitForSelector('#flSt0');
  ok((await page.$$('#drawer select')).length === 2 && /tairi la mbele/.test(await text(page, '#drawer')), 'the admin is given a status and a cost for each fault of the report');
  if (shots) await page.screenshot({ path: shots + '/fleet-fault.png' });
  await page.selectOption('#flSt0', 'fixed');
  await page.fill('#flCost0', '45,000');
  await page.click('#flSave0');
  await page.waitForFunction(() => /Imehifadhiwa/.test(document.querySelector('#toast').textContent));
  await page.waitForFunction(() => S.fl && S.fl.open && S.fl.open.rows.length === 2);
  const fixed = db._dump('fleet_logs').filter(l => l.status === 'fixed');
  ok(fixed.length === 1 && fixed[0].repair_cost === 45000 && fixed[0].closed_by === 'ADMIN MFANO', 'resolved: saved under the admin\'s name, and gone from the list');
  ok(db._dump('audit_log').some(a => a.action === 'fleetFaultSet' && a.ok === true && /key=T123ABC/.test(a.subject)), 'on the audit record');
  await page.click('button:has-text("Hitilafu / Faults")');
  ok((await rows()).some(x => /Imerekebishwa \/ Resolved/.test(x) && /45,000/.test(x)), 'the faults of these days show each status and cost');
  await page.click('button:has-text("Kadi za mafuta / Fuel cards")');
  await page.waitForFunction(() => S.fl && S.fl.cards && document.querySelector('.scroll tbody tr'));
  r = await rows();
  ok(r.length === 2 && /KONGOWE/.test(r[0]) && /7001 2233 4455/.test(r[0]) && /500,000/.test(r[0]) && /408,000/.test(r[0]) && /Hakuna \/ None/.test(r[1]), 'a card a team, what is left after the fuel: ' + r[0])
  if (shots) await page.screenshot({ path: shots + '/fleet-cards.png' });
  await page.click('.scroll tbody tr[data-i="1"]');
  await page.waitForSelector('#flMode');
  await page.fill('#flAmt', '100,000');
  await page.fill('#flNo', '1234 5678');
  if (shots) await page.screenshot({ path: shots + '/fleet-card.png' });
  await page.click('#flCardSave');
  await page.waitForFunction(() => /Kilichobaki TZS 100,000/.test(document.querySelector('#toast').textContent));
  await page.waitForFunction(() => S.fl && S.fl.cards && S.fl.cards.rows.some(x => x.team === 'MBEZI' && x.card));
  r = await rows();
  ok(/1234 5678/.test(r[1]) && /100,000/.test(r[1]), 'a team\'s first top-up makes its card');
  await page.click('.scroll tbody tr[data-i="0"]');
  await page.selectOption('#flMode', 'set');
  await page.fill('#flAmt', '');
  await page.click('#flCardSave');
  await page.waitForFunction(() => /NOT saved/.test(document.querySelector('#toast').textContent));
  ok((await page.$eval('#flCardSave', b => b.disabled)) === false, 'a refusal is said and the button is given back');
  await page.click('#drawer button:has-text("Funga / Close")');

  const sup = await signIn('SUP1', 1280);
  await sup.click('#nav button[data-v="fleet"]');
  await sup.waitForSelector('#flFrom');
  await sup.click('button:has-text("Kadi za mafuta / Fuel cards")');
  await sup.waitForFunction(() => S.fl && S.fl.cards && document.querySelector('.scroll tbody tr'));
  const supText = (await text(sup, '#view')).replace(/\s+/g, ' ');
  ok(/•••• 4455/.test(supText) && !/7001/.test(supText) && !/MBEZI/.test(supText), 'a supervisor sees their own team\'s card, its last four only');
  await sup.click('.scroll tbody tr[data-i="0"]');
  await sup.waitForSelector('#drawer .frow');
  ok(!(await sup.$('#flMode')) && !(await sup.$('#drawer select')), 'and is offered no change');
  await sup.click('#drawer button:has-text("Funga / Close")');
  await sup.click('button:has-text("Hitilafu / Faults")');
  await sup.click('.scroll tbody tr[data-i="0"]');
  ok(!(await sup.$('#drawer select')) && /Hali \/ Status/.test(await text(sup, '#drawer')), 'a fault opens to read for the supervisor, with no editor');

  // BEFORE db/RUN-ME-135: the cars read as before, and the screen names the file where the new records are looked for
  const t2 = structuredClone(tables);
  delete t2.fleet_fuel_cards;
  t2.fleet_logs = t2.fleet_logs.map(({ status, repair_cost, details, ...l }) => l);
  const db2 = fakeDb(t2, { missingColumns: { fleet_logs: ['details', 'status', 'repair_cost', 'closed_by', 'closed_at'] }, missingTables: ['fleet_fuel_cards'] });
  supabase.from = db2.from; supabase.rpc = db2.rpc;
  const early = await signIn('ADM1', 1280);
  await early.click('#nav button[data-v="fleet"]');
  await early.waitForSelector('#flFrom');
  ok(/Hitilafu \/ Faults\s*2/.test(await text(early, '.kpis')) && !/RUN-ME/.test(await text(early, '#view')), 'before the file the cars open as they did, with no note');
  await early.click('button:has-text("Hitilafu / Faults")');
  ok(/RUN-ME-135/.test(await text(early, '#view')), 'the faults say which file the statuses wait for');
  for (const part of ['Hazijarekebishwa / Not repaired', 'Kadi za mafuta / Fuel cards', 'Matairi / Tyres', 'Ajali / Accidents', 'Leseni / Licences']) {
    await early.click('button:has-text("' + part + '")');
    await early.waitForFunction(() => !/Inapakia/.test(document.querySelector('#view').textContent));
    ok(/RUN-ME-135/.test(await text(early, '#view')), part + ' says which file it waits for');
  }
  supabase.from = db.from; supabase.rpc = db.rpc;

  /* ONE PART AT A TIME (Part 290): a role ticked for the fuel and the faults not repaired sees those two and nothing else */
  const part = await signIn('PRT1', 1280);
  await part.click('#nav button[data-v="fleet"]');
  await part.waitForSelector('#flFrom');
  const pills = await part.$$eval('#view button[onclick*="flPart_"]', bs => bs.map(b => b.textContent.trim()));
  ok(JSON.stringify(pills) === JSON.stringify(['Mafuta / Fuel', 'Hazijarekebishwa / Not repaired']), 'only the two ticked parts are offered: ' + pills.join(' | '));
  const partKpis = (await text(part, '.kpis')).replace(/\s+/g, ' ');
  ok(/Mafuta \/ Fuel/.test(partKpis) && /92,000/.test(partKpis) && !/Magari \/ Cars|Kuosha|Hitilafu \/ Faults|Matairi|Ajali/.test(partKpis), 'and only their figures: ' + partKpis);
  const partRows = await part.$$eval('.scroll tbody tr:not(.totrow):not(.hdr2)', trs => trs.map(tr => tr.textContent.replace(/\s+/g, ' ')));
  ok(partRows.length === 1 && /30\.5/.test(partRows[0]), 'the fuel is what it opens on: ' + partRows.join(' || '));
  if (shots) await part.screenshot({ path: shots + '/fleet-part.png' });
  const handed = await part.evaluate(() => ({ parts: S.fl.parts, cars: S.fl.cars.length, kinds: [...new Set(S.fl.rows.map(r => r.kind))] }));
  ok(JSON.stringify(handed) === JSON.stringify({ parts: ['fuel', 'open'], cars: 0, kinds: ['fuel'] }), 'the page is handed nothing of the other parts: ' + JSON.stringify(handed));
  await part.click('button:has-text("Hazijarekebishwa / Not repaired")');
  await part.waitForFunction(() => S.fl && S.fl.open && document.querySelector('.scroll tbody tr'));
  ok((await part.$$('.scroll tbody tr:not(.totrow):not(.hdr2)')).length === 2, 'and the faults not repaired, its other part');

  const other = await signIn('NOF1', 1280);
  ok(!(await other.$('#nav button[data-v="fleet"]')), 'a role without the tick has no Cars in the menu');
  await page.evaluate(() => go('usermgmt'));
  await page.waitForSelector('button:has-text("Wadhifa mpya")');
  await page.click('button:has-text("Wadhifa mpya")');
  await page.waitForSelector('#drawer input.rTab[value="fleet_fuel"]');
  const ticks = await page.$$eval('#drawer input.rTab[value^="fleet"]', els => els.map(e => e.value + ': ' + e.parentNode.textContent.replace(/\s+/g, ' ').trim()));
  ok(ticks.length === 12 && ticks.some(t => /^fleet: .*EVERY part/.test(t)) && ticks.some(t => /^fleet_km: .*Cars: kilometres/.test(t)), 'Roles & access offers a tick for every part, in words: ' + ticks.join(' // '));
  await page.$eval('#drawer input.rTab[value="fleet"]', e => e.parentNode.scrollIntoView({ block: 'center' }));
  if (shots) await page.screenshot({ path: shots + '/fleet-ticks.png' });
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
} finally {
  await browser.close();
  server.close();
}
process.exit(0);
