/* START AND END DATES ON THE MONTH COMMISSION PAGE, IN A REAL BROWSER: the REAL public/app.html and its modules against the REAL server
   (server.js with every real handler of api/) over the repository's own fake database.

     "At monthly commissions we should have start and end date choices too not just a whole month bro. i need this" -- the owner, 24 Dec 2026

   The book holds early-collection rows on two days a week apart: DAY (the latest weekday) and PREV (seven days before it). It proves:

     1. the month page opens as before, with two date boxes showing the days the month reads;
     2. choosing a start and an end reads those days only, in weeks cut at them, and says so (the chip, the note, the tables' titles);
     3. a change to one box keeps the other; a start after the end is swapped and said;
     4. "Mwezi mzima / Whole month", the arrows and the month box give a whole month again;
     5. a table's Excel carries the dates and the figures of the screen;
     6. at a phone's width the page does not scroll sideways; no page error; nothing but the commission read is asked.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-commission-dates.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures. Exit code 0 = everything passed. Made-up people only. */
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

const eatNow = () => new Date(Date.now() + 3 * 3600 * 1000);
const TODAY = eatNow().toISOString().slice(0, 10);
const eat = eatNow();
while (eat.getUTCDay() === 0 || eat.getUTCDay() === 6) eat.setUTCDate(eat.getUTCDate() - 1);
const DAY = eat.toISOString().slice(0, 10), MONTH = DAY.slice(0, 7);
const PREV = new Date(eat.getTime() - 7 * 86400000).toISOString().slice(0, 10);
const MONTH_NOW = TODAY.slice(0, 7);

const E = (ref, date, status, type) => ({ ref, full_name: 'C' + ref, contact: '07120000' + ref, team: 'KONGOWE', payment_expected: 1000, arrears: 0, todays_status: status,
  due_summary: '2/6', nc: 0, snapshot_type: type, snapshot_date: date, upload_batch: 'b' + type + date, created_at: date + 'T04:00:00Z' });
const both = (ref, date) => [E(ref, date, 'PAID', 'initial'), E(ref, date, 'PAID', 'today')];

const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'CMS_PAID_TZS', value: '1000' }, { key: 'CMS_OVER_TZS', value: '1500' }],
  teams: [{ team: 'KONGOWE', zone: 'DAR CENTER', opm: null, recovery: 'JUMA G', gmo: null, manager: null, credit: null, expected: 'EARLY E', bike: null }],
  access_codes: [{ code: 'ADM1', name: 'DAUDI A', role: 'ADMIN', teams: [], tabs: [] }],
  roles: [], repayment_snapshots: [...both('K1', PREV), ...both('K2', PREV), ...both('K3', DAY)],
  defaulter_snapshots: [], call_users: [], call_logs: [], followup_status: [], followup_comments: [], demand_notices: [], loans: [], received_payments: [],
  complaints: [], customer_locations: [], audit_log: [], hints: [], performance_records: [], team_holders: [], pmo_adjustments: [],
});
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; const realErr = console.error; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [], asked = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 400) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;

const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 }, acceptDownloads: true });
const page = await ctx.newPage();
page.setDefaultTimeout(15000);
page.on('pageerror', e => errs.push(String(e)));
page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
page.on('request', q => { if (/\/api\//.test(q.url()) && q.method() === 'POST') { try { asked.push(JSON.parse(q.postData() || '{}')); } catch (e) { asked.push({}); } } });

const view = () => page.evaluate(() => {
  const v = id => { const el = document.getElementById(id); return el ? el.value : null; };
  const chip = Array.from(document.querySelectorAll('#view .bar .chip')).map(e => e.textContent.replace(/\s+/g, ' ').trim()).join(' | ');
  const notes = Array.from(document.querySelectorAll('#view .note')).map(e => e.textContent.replace(/\s+/g, ' ').trim());
  const card = document.getElementById('cmMCol');
  const txt = el => el.textContent.replace(/\s+/g, ' ').trim();
  let head = [], early = null, title = '';
  if (card) {
    title = txt(card.querySelector('.card-h'));
    head = Array.from(card.querySelectorAll('thead th')).map(th => txt(th).replace(/ [\u2191\u2193]$/, ''));
    for (const tr of card.querySelectorAll('tbody tr')) { const c = Array.from(tr.cells).map(txt); if (c[1] === 'EARLY E') early = c; }
  }
  const at = name => early ? early[head.indexOf(name)] : undefined;
  return { from: v('cmFrom'), to: v('cmTo'), chip, notes, head, title, total: at('Jumla P+O') !== undefined ? at('Jumla P+O') : at('Mwezi P+O'),
    w1: at('W1 P+O'), w2: at('W2 P+O'), weeks: head.filter(h => / P\+O$/.test(h) && /^W\d/.test(h)).length };
});
// (the card, not its table: a month with nothing in it draws the card with no table)
const settle = async () => { await page.waitForTimeout(300); await page.waitForFunction(() => !!document.querySelector('#cmMRec') && !!document.getElementById('cmFrom')); };
const setDate = async (id, v) => { const before = asked.length; await page.fill('#' + id, v); for (let i = 0; i < 60 && asked.length === before; i++) await page.waitForTimeout(100); await settle(); };
const press = async sel => { const before = asked.length; await page.click(sel); for (let i = 0; i < 60 && asked.length === before; i++) await page.waitForTimeout(100); await settle(); };
const commissionAsks = () => asked.filter(a => a.fn === 'commission').map(a => a.args || a);

await page.goto(base + '/portal');
await page.waitForSelector('#code');
await page.fill('#code', 'ADM1');
await page.click('#inBtn');
await page.waitForFunction(() => typeof S === 'object' && !!S.me);
await page.evaluate(m => go('cmmonth', { month: m }), MONTH_NOW);
await page.waitForSelector('#cmMRec table');
await settle();

const mark = asked.length;          // what the page asks from here on is what choosing dates costs
let v = await view();
const inMonth = (PREV.slice(0, 7) === MONTH_NOW ? 2 : 0) + (DAY.slice(0, 7) === MONTH_NOW ? 1 : 0);
check('1a. the month page opens with two date boxes showing the month\'s days, start to today', v.from === MONTH_NOW + '-01' && v.to === TODAY, JSON.stringify([v.from, v.to]));
check('1b. its figure is the month\'s, as before (the column still says Mwezi)', inMonth === 0 ? (v.total === undefined || v.total === '0') : v.total === String(inMonth), JSON.stringify([v.total, inMonth]));
check('1c. no dates are chosen: no chip of chosen dates, no part-week note', !/chosen dates/.test(v.chip) && !v.notes.some(n => /cut by these dates/.test(n)), v.chip);

await setDate('cmFrom', PREV);
v = await view();
check('2. changing only the start leaves the end on today', v.from === PREV && v.to === TODAY, JSON.stringify([v.from, v.to]));
await setDate('cmTo', DAY);
v = await view();
check('2a. a start and an end chosen: the boxes keep them and the chip says so', v.from === PREV && v.to === DAY && /chosen dates/.test(v.chip), JSON.stringify([v.from, v.to, v.chip]));
check('2b. the early board reads those days: EARLY E 3 paid customers', v.total === '3', v.total);
check('2c. two weeks, cut at the dates: W1 2, W2 1', v.weeks === 2 && v.w1 === '2' && v.w2 === '1', JSON.stringify([v.weeks, v.w1, v.w2]));
check('2d. the table says its dates', v.title.includes('tarehe / dates ' + PREV) && v.title.includes(DAY), v.title);
check('2e. the part-week note is there', v.notes.some(n => /counts only its days inside them/.test(n)));
check('2f. the page asked for the chosen days', commissionAsks().some(a => a.from === PREV && a.to === DAY), JSON.stringify(commissionAsks().slice(-1)));
if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'commission-dates.png'), fullPage: false });

await setDate('cmTo', PREV);
v = await view();
check('3a. changing one box keeps the other: start and end are PREV, one week, 2 customers', v.from === PREV && v.to === PREV && v.total === '2' && v.weeks === 1, JSON.stringify([v.from, v.to, v.total, v.weeks]));
await setDate('cmFrom', DAY);
v = await view();
check('3b. a start after the end is swapped, and said', v.from === PREV && v.to === DAY && v.notes.some(n => /two were swapped/.test(n)), JSON.stringify([v.from, v.to, v.notes]));

const dl = await Promise.all([page.waitForEvent('download'), page.click('#cmMCol [data-xls="cmMCol"]')]).then(a => a[0]);
const xls = fs.readFileSync(await dl.path(), 'utf8');
check('5. the early table\'s Excel carries the dates and EARLY E\'s figure', xls.includes(PREV) && xls.includes(DAY) && xls.includes('EARLY E') && /x:num>3</.test(xls), dl.suggestedFilename());

await press('button:has-text("Mwezi mzima / Whole month")');
v = await view();
check('4a. "Mwezi mzima / Whole month" gives the whole month again', v.from === v.from.slice(0, 7) + '-01' && !/chosen dates/.test(v.chip), JSON.stringify([v.from, v.to, v.chip]));
await setDate('cmFrom', PREV);
await press('#view .bar button[title="Mwezi uliopita / previous month"]');
v = await view();
const last = new Date(MONTH_NOW + '-01T00:00:00Z'); last.setUTCMonth(last.getUTCMonth() - 1);
const PM = last.toISOString().slice(0, 7);
check('4b. an arrow goes to the whole of the month before and lets the chosen dates go', v.from === PM + '-01' && v.to.slice(0, 7) === PM && !/chosen dates/.test(v.chip), JSON.stringify([v.from, v.to, v.chip]));

await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(300);
const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check('6a. at a phone\'s width the page does not scroll sideways', over <= 1, String(over));
if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'commission-dates-phone.png') });
check('6b. no page error', errs.length === 0, errs.join(' | '));
const after = asked.slice(mark).map(a => a.fn).filter(fn => !/^(hints|api_announcement|notifications|pushKey)$/.test(fn));   // the sign-in's own late calls
check('6c. choosing dates asked for nothing but the commission read', after.length > 0 && after.every(fn => fn === 'commission'), JSON.stringify([...new Set(after)]));

await browser.close(); server.close();
console.error = realErr;
console.log(ok.map(x => 'ok   ' + x).join('\n'));
if (fail.length) console.log(fail.map(x => 'FAIL ' + x).join('\n'));
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
