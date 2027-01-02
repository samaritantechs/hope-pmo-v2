/* Drives the REAL public/call.html in a real browser, against a stub /api/call with 1,500 made-up customers, to hold a long list that is drawn in pieces
   (handbook Part 372): the first piece at once, the rest behind it in order and once each; a row that came late opens its card; the officer's place is kept when
   the list is drawn again and when the page is thrown away and started again (which Android does after a call); a newer draw or search abandons an older one's pieces.

       node tools/browser-checks/call-long-list.mjs          (CHROME overrides the browser path; exit 0 = all passed) */
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { signedInThisWeek, speaksSwahili } from './_phone-signed-in.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const PAGE = fs.readFileSync(path.join(ROOT, 'public/call.html'), 'utf8');
const N = 1500;
const NAMES = ['AMINA', 'PILI', 'JUMA', 'ASHA', 'HAMISI', 'NEEMA', 'SALUM', 'REHEMA', 'BAKARI', 'ZAINABU'];
const ref = i => '600' + (1000000 + i);
const ROWS = Array.from({ length: N }, (_, i) => ({ ref: ref(i), name: NAMES[i % 10] + ' ' + NAMES[(i * 7) % 10] + ' MFANO', contact: '07120' + String(10000 + i), team: 'KONGOWE',
  amt: 150000 + i, installment: 12000, custStatus: '', fuStatus: i % 3 ? '' : 'AMETOA AHADI', ds: '3-6', role: 'Officer', leader: 'MFANO MFANO', called: false }));
const BOOT = { ok: true, name: 'MFANO MFANO', team: 'KONGOWE', role: 'Officer', leader: false, expdfLeader: false, logoutEnabled: true, syncEverySec: 300, brand: 'HOPE',
  fuStatuses: ['AMETOA AHADI'], fuNeedDate: [], fuNeedComment: [], fuNeedNumber: [], userId: 'U-ONE', systemOpen: false };

const srv = http.createServer((req, res) => {
  if (req.url === '/' || req.url.startsWith('/call')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(PAGE); return; }
  if (req.url === '/api/call') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', () => {
      const { fn, args } = JSON.parse(b || '{}');
      const out = fn === 'api_callBoot' ? BOOT : fn === 'api_callList' ? { ok: true, rows: (args || [])[1] === 'defaulters' ? ROWS : [], asOf: '2027-01-02', stale: false }
        : fn === 'api_callSync' ? { ok: true, added: 0, watermark: 1, dataVersion: 'v1' } : { ok: true, items: [], unseen: 0, rows: [] };
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out));
    });
    return;
  }
  res.writeHead(404); res.end('');
});
await new Promise(r => srv.listen(0, r));
const base = 'http://127.0.0.1:' + srv.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true });
await signedInThisWeek(ctx);
await speaksSwahili(ctx);
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', e => errs.push(String(e)));

const ok = [], fail = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + extra : ''));
const state = () => page.evaluate(() => {
  const rows = [...document.querySelectorAll('#listRows .crow')];
  const refs = rows.map(r => r.getAttribute('data-ref'));
  return { n: rows.length, distinct: new Set(refs).size, inOrder: refs.every((r, i) => r === String(S.rows[i] && S.rows[i].ref)), want: S.rows.length, y: Math.round(document.getElementById('body').scrollTop) };
});
const allIn = () => page.waitForFunction(() => document.querySelectorAll('#listRows .crow').length === S.rows.length, null, { timeout: 30000 });
const topRef = () => page.evaluate(() => [...document.querySelectorAll('#listRows .crow')].find(r => r.getBoundingClientRect().bottom > 120).getAttribute('data-ref'));
const sheet = () => page.evaluate(() => ({ open: document.getElementById('sheet').style.display === 'flex', ref: S.curRef }));
const shut = () => page.evaluate(() => { sheetHide(); });

await page.goto(base + '/');
await page.waitForFunction(() => document.getElementById('scrApp').style.display === 'flex', null, { timeout: 20000 });

// --- 1. the first piece is there at once, the rest follows, in order and once each
await page.evaluate(() => setView('def'));
await page.waitForFunction(() => S.rows.length > 0 && document.querySelectorAll('#listRows .crow').length === S.rows.length, null, { timeout: 30000 });
const first = await page.evaluate(() => { document.getElementById('body').scrollTop = 0; drawList(); return { n: document.querySelectorAll('#listRows .crow').length, want: S.rows.length }; });
check('a list is drawn a piece at a time: the first at once, not the whole list', first.n > 0 && first.n <= 60 && first.want === N, JSON.stringify(first));
await allIn();
const full = await state();
check('every customer is drawn in the end, once each and in the list\'s order', full.n === N && full.distinct === N && full.inOrder && full.want === N, JSON.stringify(full));

// --- 2. a row that came in a later piece opens its card; its call button does not
await page.evaluate(r => { document.querySelector('.crow[data-ref="' + r + '"] .crow-main').click(); }, ref(1400));
check('a customer drawn late opens on a tap', (await sheet()).open && (await sheet()).ref === ref(1400), JSON.stringify(await sheet()));
await shut();
await page.evaluate(r => { const a = document.querySelector('.crow[data-ref="' + r + '"] .callbtn'); a.addEventListener('click', e => e.preventDefault()); a.click(); }, ref(1300));
check('the call button of a late row does not open the card', !(await sheet()).open, JSON.stringify(await sheet()));

// --- 3. drawn again (a sync, a tab back): the officer stays on the same customer
await page.evaluate(r => { document.querySelector('.crow[data-ref="' + r + '"]').scrollIntoView({ block: 'start' }); window.scrollBy(0, -130); }, ref(900));
await page.waitForTimeout(100);
const before = { top: await topRef(), y: (await state()).y };
await page.evaluate(() => { drawList(); });
const right = { top: await topRef(), y: (await state()).y };
check('drawn again, the list is put back on the same customer at once', right.top === before.top && Math.abs(right.y - before.y) <= 1, JSON.stringify({ before, right }));
await allIn();
check('and stays there while the rest comes in', (await topRef()) === before.top, await topRef());

// --- 4. thrown away and started again (Android, after a call): the same customer
await page.evaluate(() => saveUi_());
await page.reload();
await page.waitForFunction(() => document.getElementById('scrApp').style.display === 'flex', null, { timeout: 20000 });
await page.waitForTimeout(700);
const back = { top: await topRef(), y: (await state()).y };
check('a page started again walks back to the customer it was on', back.top === before.top && Math.abs(back.y - before.y) <= 1, JSON.stringify({ before, back }));

// --- 5. a newer draw abandons the older one's pieces; a search gives its own rows and no others
await page.evaluate(() => { document.getElementById('body').scrollTop = 0; drawList(); drawList(); drawList(); });
await allIn();
await page.waitForTimeout(300);
const twice = await state();
check('drawn three times in a row, each customer once', twice.n === N && twice.distinct === N && twice.inOrder, JSON.stringify(twice));
await page.evaluate(r => { document.querySelector('.crow[data-ref="' + r + '"]').scrollIntoView({ block: 'start' }); }, ref(700));
await page.fill('#listQ', 'MFANO');
const searchIn = q => page.waitForFunction(q => S.q === q && !!document.querySelector('#body .hint') && document.querySelectorAll('#listRows .crow').length === S.rows.length, q, { timeout: 30000 });
await searchIn('MFANO');
check('a search is another list: it starts at the top', (await state()).y === 0, JSON.stringify(await state()));
await page.fill('#listQ', 'A');
await page.fill('#listQ', 'ZAINABU');
await searchIn('ZAINABU');
await page.waitForTimeout(400);
const found = await state();
check('a search shows its own rows and no piece of the search before it', found.n === found.want && found.distinct === found.n && found.inOrder && found.n > 0 && found.n < N, JSON.stringify(found));
await page.fill('#listQ', 'HAKUNA MTU HUYU');
await page.waitForTimeout(500);
const none = await page.evaluate(() => ({ n: document.querySelectorAll('#listRows .crow').length, empty: !!document.querySelector('#listRows .empty') }));
check('a search with nothing says so, with no late rows of the search before it', none.n === 0 && none.empty, JSON.stringify(none));

check('no error was thrown on the page', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close(); srv.close();
console.log(ok.map(x => 'ok   ' + x).join('\n'));
if (fail.length) console.log(fail.map(x => 'FAIL ' + x).join('\n'));
console.log(ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
