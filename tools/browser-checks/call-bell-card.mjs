/* A TAP ON A NOTIFICATION OPENS THE CUSTOMER'S CARD, ON THE PHONE: the REAL public/call.html in a real browser, talking to the REAL call API
   (api/_lib/call-core.js) over the repository's own fake database.

     "Clicking a notification should open customer card" -- the owner, 2 Dec 2026 (handbook Part 194)

   What it proves (the phone's bell is on the call app, which never goes down or slows down: every request is counted):

     1. OPENING THE BELL ASKS FOR NO CUSTOMER: the only request is the bell's own (api_callNotifications, asked again on opening, as it always was); an item that names a
        customer is a button (a chevron, a role, a tab stop) and an item with no REF is only read;
     2. A TAP ON A CUSTOMER THE PHONE ALREADY HOLDS (a promise's customer on the Def tab) opens the card AT ONCE, with NO request of any kind: nothing but the bell's own;
     3. A TAP ON A CUSTOMER NO LIST HOLDS (one who has left the defaulters file, a comment on them) asks the server ONCE, as the search box does (api_callFind, the REF), and opens
        a card that says they are not a defaulter now, with no made-up debt; the list behind the bell is not touched (the same rows, the same tab);
     4. A SECOND TAP WHILE THE ANSWER IS ON ITS WAY asks nothing more, and the item says it is busy;
     5. A CUSTOMER IN NONE OF THE OFFICER'S BOOKS is told so in words, the bell stays open and no card opens;
     6. THE BELL WAS CLOSED WHILE THE CARD WAS BEING ASKED FOR: nothing opens under the officer;
     7. THE KEYBOARD: Enter on a focused item opens the card; an item with no REF does nothing and asks nothing;
     8. AT A PHONE'S WIDTH (390 and 360 pixels) the chevron is inside the item's own box and the page does not scroll sideways;
     9. a complaint's item takes its REF for the customer, and the card is the customer's, not the complainant's;
    10. no page error anywhere.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/call-bell-card.mjs

   CHROME overrides the browser path; CALL_CORE runs it against another copy of the server code (a file beside call-core.js); SHOTS=<dir> saves pictures.
   Exit code 0 = everything passed. Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import { signedInThisWeek, WHOLE_STAFF } from './_phone-signed-in.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { callApi } = await import(process.env.CALL_CORE || path.join(ROOT, 'api/_lib/call-core.js'));
const PAGE = fs.readFileSync(path.join(ROOT, 'public/call.html'), 'utf8');
const NOW = Date.now();
const TODAY = new Date(NOW + 3 * 3600 * 1000).toISOString().slice(0, 10);
const ago = min => new Date(NOW - min * 60000).toISOString();            // stamps relative to the clock: the book is the same at any hour of the day

const db = fakeDb({
  teams: [{ team: 'KONGOWE', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'KON123' }],
  access_codes: [], settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  repayment_snapshots: [], defaulter_snapshots: [],
  complaints: [
    { id: 1, ref: '555', team: 'KONGOWE', complainant: 'MWAKILISHI WA FAMILIA', details: 'anasema alilipa', category: 'Payment', created_at: ago(40), logged_by: 'JUMA ISSA' },
    { id: 2, ref: '', team: 'KONGOWE', complainant: 'MTU MWINGINE', details: 'lalamiko bila REF', category: 'Service', created_at: ago(30), logged_by: 'JUMA ISSA' }],
  followup_comments: [
    { id: 10, ref: '601', team: 'KONGOWE', full_name: 'ALIYEMALIZA DENI', comment: 'amelipa yote, ameondoka kwenye faili', fu_status: 'REJESHO LIMELIWA', created_by: 'JUMA ISSA', created_at: ago(60) },
    { id: 11, ref: '999', team: 'KONGOWE', full_name: 'MTEJA WA KALE', comment: 'hayupo tena kwenye vitabu', fu_status: '', created_by: 'JUMA ISSA', created_at: ago(20) }],
  followup_status: [
    { ref: '555', team: 'KONGOWE', full_name: 'MDAIWA WA KARIBU', contact: '0714000555', guarantor_name: 'MDHAMINI WA 555', guarantor_contact: '0715000555',
      arrears: 900, rejesho: 100, status: 'Defaulter', fu_status: '', ds: '5-6', days_elapsed: 12, disb_date: '2026-01-09', updated_at: ago(300) },
    { ref: '601', team: 'KONGOWE', full_name: 'ALIYEMALIZA DENI', contact: '0714000601', guarantor_name: 'MDHAMINI WA 601', guarantor_contact: '0715000601',
      arrears: null, rejesho: 200, status: null, fu_status: 'REJESHO LIMELIWA', ds: '11-12', days_elapsed: 80, updated_at: ago(300) },
    { ref: '603', team: 'KONGOWE', full_name: 'MDAIWA WA MBALI', contact: '0714000603', guarantor_name: 'MDHAMINI WA 603', guarantor_contact: '0715000603',
      arrears: 48000, rejesho: 6000, status: 'Chronic', fu_status: 'AMETOA AHADI', ds: '4-12', days_elapsed: 140, disb_date: '2024-06-05',
      promise_date: TODAY, promise_amt: 5000, comment_by: 'JUMA ISSA', comment_at: ago(150), updated_at: ago(300) }],
  loans: [], call_users: [], staff_registry: [{ id: 'CK01/2026', name: 'JUMA ISSA', phone: '0712999999', status: 'Active', ...WHOLE_STAFF }], call_logs: [], received_payments: [], customer_locations: [],
});
const warn = console.warn; console.warn = () => {};
await callApi(db, 'api_callRegister', ['dF', '', '', '', '0712999999', 'KON123', 'CK01/2026'], NOW);

/** Every request the page makes to the call door: { fn, a1 } (a1 = the first argument after the handset id: a list name, a REF, a search). */
const REQS = [];
let FIND_DELAY = 0;                                                       // the search's answer is held back by this many ms (to tap twice, or close the bell, while it is on its way)
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = http.createServer((req, res) => {
  if (req.url === '/' || req.url.startsWith('/call')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(PAGE); return; }
  if (req.url === '/api/call') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', async () => {
      const { fn, args } = JSON.parse(b || '{}');
      REQS.push({ fn, a1: args && args.length > 1 ? String(args[1]) : '' });
      if (fn === 'api_callFind' && FIND_DELAY) await sleep(FIND_DELAY);
      let out;
      // the page's own device id is replaced by the registered one; everything else is the page's request as it sent it
      try { out = await callApi(db, fn, ['dF'].concat((args || []).slice(1)), NOW); }
      catch (e) { out = { ok: false, error: String((e && e.message) || e) }; }
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out == null ? { ok: true } : out));
    });
    return;
  }
  res.writeHead(404); res.end('');
});
await new Promise(r => srv.listen(0, r));
const base = 'http://127.0.0.1:' + srv.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + extra : ''));
const BENIGN = /favicon|status of 404|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js/i;
const SH = process.env.SHOTS;

async function open(width) {
  const ctx = await browser.newContext({ viewport: { width: width || 390, height: 800 } });
  await signedInThisWeek(ctx);   // Part 211: a fresh browser is signed out by the weekly rule; this check is not about that
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(9000);
  await page.goto(base + '/');
  await page.waitForFunction(() => !!document.getElementById('listQ') && typeof S === 'object' && S.entered === true, null, { timeout: 9000 });
  await page.waitForTimeout(900);
  return { page, ctx };
}
const toDef = async page => {                                              // the Def tab: the lists the phone holds are the ones a tap on a notification looks in first
  await page.evaluate(() => setView('def'));                              // the Def tab (its source list is the defaulters)
  await page.waitForFunction(() => !!(S.cache.defaulters && S.cache.defaulters.length), null, { timeout: 9000 });
  await page.waitForTimeout(300);
};
const openBell = async page => {
  await page.evaluate(() => { if (document.getElementById('sheet').style.display === 'flex') sheetHide(); });
  await page.waitForTimeout(250);
  await page.click('#bellBtn');
  await page.waitForSelector('#sheetBody .notifItem');
  await page.waitForTimeout(350);                                          // the bell asks again on opening: let that answer land before anything is counted
};
const waitCard = page => page.waitForSelector('#sheet .sheet-card .sheet-title', { timeout: 6000 }).catch(() => null);   // no card in time: the points that read it fail by name
const tapItem = (page, ref) => page.evaluate(r => { const el = document.querySelector('.notifItem[data-ref="' + r + '"]'); el.click(); }, ref);
const cardOf = page => page.evaluate(() => {
  const c = document.querySelector('#sheet .sheet-card');
  if (!c) return null;
  const txt = e => (e ? e.textContent : '').replace(/\s+/g, ' ').trim();
  const facts = {}; [...c.querySelectorAll('.factrow')].forEach(f => { const s = f.children; if (s.length >= 2) facts[txt(s[0])] = txt(s[1]); });
  return { title: txt(c.querySelector('.sheet-title')), sub: txt(c.querySelector('.sheet-sub')), facts, text: txt(c) };
});
const bellStill = page => page.evaluate(() => !!document.querySelector('#sheetBody .notifItem') && document.getElementById('sheet').style.display === 'flex');
const since = n => REQS.slice(n).map(r => r.fn + (r.a1 ? '(' + r.a1 + ')' : ''));

// ---- 1. the bell opens and asks for no customer
{
  const { page, ctx } = await open(390);
  await toDef(page);
  const before = REQS.length;
  await page.click('#bellBtn');
  await page.waitForSelector('#sheetBody .notifItem');
  await page.waitForTimeout(600);
  const asked = since(before);
  check('1 opening the bell asks for NO customer: only the bell\'s own request', asked.length >= 1 && asked.every(x => x === 'api_callNotifications'), asked.join(','));
  const items = await page.evaluate(() => [...document.querySelectorAll('#sheetBody .notifItem')].map(n => ({
    tap: n.classList.contains('tap'), ref: n.getAttribute('data-ref'), role: n.getAttribute('role'), tab: n.getAttribute('tabindex'), text: n.textContent.replace(/\s+/g, ' ').trim().slice(0, 70) })));
  check('1 the bell has the five items (a promise, a complaint with a REF, two comments, a complaint without one)', items.length === 5, JSON.stringify(items.map(i => i.ref)));
  const tapped = items.filter(i => i.tap);
  check('1 every item that names a customer is a button: a REF, role="button", a tab stop', tapped.length === 4 && tapped.every(i => i.ref && i.role === 'button' && i.tab === '0'), JSON.stringify(tapped));
  check('1 the item with no REF is only read: no tap class, no data-ref, no role', items.filter(i => !i.tap).length === 1 && items.filter(i => !i.tap).every(i => !i.ref && !i.role), JSON.stringify(items.filter(i => !i.tap)));
  const look = await page.evaluate(() => {
    const n = document.querySelector('.notifItem.tap'), cs = getComputedStyle(n), a = getComputedStyle(n, '::after');
    return { content: a.content, cursor: cs.cursor, pos: a.position };
  });
  check('1 a tappable item shows a chevron and a pointer cursor', look.content.length === 3 && look.content.charCodeAt(1) === 0x203A && look.cursor === 'pointer' && look.pos === 'absolute', JSON.stringify(look));
  if (SH) await page.screenshot({ path: path.join(SH, 'phone-bell-items.png') });
  await ctx.close();
}

// ---- 8. the chevron stays inside the item, at 390 and at 360 pixels, and the page does not scroll sideways
for (const w of [390, 360]) {
  const { page, ctx } = await open(w);
  await toDef(page);
  await openBell(page);
  const g = await page.evaluate(() => {
    const sheet = document.querySelector('#sheet .sheet-panel') || document.getElementById('sheetBody');
    const box = sheet.getBoundingClientRect();
    return {
      scroll: document.documentElement.scrollWidth, inner: window.innerWidth,
      items: [...document.querySelectorAll('#sheetBody .notifItem.tap')].map(n => {
        const r = n.getBoundingClientRect(), cs = getComputedStyle(n), a = getComputedStyle(n, '::after');
        const chevRight = r.right - parseFloat(a.right), chevLeft = chevRight - parseFloat(a.width), textRight = r.right - parseFloat(cs.paddingRight);
        return { chevRight: Math.round(chevRight), chevLeft: Math.round(chevLeft), itemLeft: Math.round(r.left), itemRight: Math.round(r.right), boxLeft: Math.round(box.left), boxRight: Math.round(box.right), textRight: Math.round(textRight) };
      }) };
  });
  check('8 at ' + w + ' px the page does not scroll sideways', g.scroll <= g.inner, JSON.stringify([g.scroll, g.inner]));
  check('8 at ' + w + ' px every chevron is inside its item and inside the sheet, and the item\'s text stops before it',
    g.items.length === 4 && g.items.every(x => x.chevRight <= x.itemRight && x.chevLeft >= x.itemLeft && x.chevRight <= x.boxRight && x.chevLeft >= x.boxLeft && x.textRight <= x.chevLeft + 1), JSON.stringify(g.items));
  if (SH && w === 360) await page.screenshot({ path: path.join(SH, 'phone-bell-items-360.png') });
  await ctx.close();
}

// ---- 2, 3, 4, 5, 6, 7, 9: the taps
{
  const { page, ctx } = await open(390);
  await toDef(page);
  const listBefore = await page.evaluate(() => ({ view: S.view, refs: S.rows.map(r => r.ref).sort().join(','), n: S.rows.length }));

  // 2. a promise's customer is on the Def tab: the card opens at once, with no request at all
  await openBell(page);
  let n0 = REQS.length;
  await tapItem(page, '603');
  await waitCard(page);
  await page.waitForTimeout(500);
  const c603 = await cardOf(page);
  const asked2 = since(n0);
  check('2 a customer the phone holds: the card is that customer\'s (name, team, REF)', !!c603 && c603.title === 'MDAIWA WA MBALI' && /KONGOWE/.test(c603.sub) && /REF 603/.test(c603.sub), JSON.stringify(c603 && [c603.title, c603.sub]));
  check('2 and it carries the debt and the status as the Def tab draws them', !!c603 && c603.facts['Arrears'] === 'TZS 48,000' && /Chronic/.test(c603.facts['Status / Disb'] || ''), JSON.stringify(c603 && c603.facts));
  check('2 the tap asked NOTHING of the search or of any list: only the card\'s own history read (api_callComments), as every card does', asked2.every(x => /^api_callComments\(603\)$/.test(x)) && !asked2.some(x => /api_callFind/.test(x)), asked2.join(','));
  check('2 the bell is gone from under the card (the sheet holds the card, not the notifications)', await page.evaluate(() => !document.querySelector('#sheetBody .notifItem') && BELL_OPEN === false));
  if (SH) await page.screenshot({ path: path.join(SH, 'phone-bell-card-held.png') });

  // 9. a complaint's item (REF 555, complainant named in the item): the card is the CUSTOMER's, from the Def tab
  await openBell(page);
  n0 = REQS.length;
  await page.evaluate(() => { const els = [...document.querySelectorAll('.notifItem[data-ref="555"]')]; els[0].click(); });
  await waitCard(page);
  await page.waitForTimeout(400);
  const c555 = await cardOf(page);
  check('9 a complaint\'s item opens the customer\'s card (the customer\'s name from the book, not the complainant\'s), with no search', !!c555 && c555.title === 'MDAIWA WA KARIBU' && !since(n0).some(x => /api_callFind/.test(x)), JSON.stringify(c555 && c555.title) + ' ' + since(n0).join(','));

  // 3. a comment on a customer who has left the defaulters file: one search, a card that says so
  await openBell(page);
  n0 = REQS.length;
  await tapItem(page, '601');
  await waitCard(page);
  await page.waitForTimeout(600);
  const c601 = await cardOf(page);
  const asked3 = since(n0);
  check('3 ONE search, for exactly that REF (api_callFind), and no other list', asked3.filter(x => /api_callFind/.test(x)).length === 1 && asked3.includes('api_callFind(601)') && !asked3.some(x => /api_callList|api_callSync/.test(x)), asked3.join(','));
  check('3 the card is that customer\'s', !!c601 && c601.title === 'ALIYEMALIZA DENI' && /REF 601/.test(c601.sub), JSON.stringify(c601 && [c601.title, c601.sub]));
  check('3 it says they are not a defaulter now, and prints no debt line', !!c601 && /Not a defaulter now/.test(c601.facts['Status'] || '') && !('Arrears' in c601.facts) && !/in the defaulter register/.test(c601.text), JSON.stringify(c601 && c601.facts));
  check('3 the list behind it is untouched: the same tab and the same rows', await page.evaluate(b => S.view === b.view && S.rows.map(r => r.ref).sort().join(',') === b.refs && S.rows.length === b.n, listBefore), JSON.stringify(listBefore));
  if (SH) await page.screenshot({ path: path.join(SH, 'phone-bell-card-left-the-file.png') });

  // 4. a second tap while the search is on its way asks nothing more, and the item says it is busy
  FIND_DELAY = 900;
  await openBell(page);
  n0 = REQS.length;
  await page.evaluate(() => { const el = document.querySelector('.notifItem[data-ref="601"]'); el.click(); el.click(); });
  await page.waitForTimeout(250);
  const busy = await page.evaluate(() => { const el = document.querySelector('.notifItem[data-ref="601"]'); return !!el && el.classList.contains('busy'); });
  await page.evaluate(() => { document.querySelector('.notifItem[data-ref="601"]').click(); });
  await waitCard(page);
  await page.waitForTimeout(300);
  const asked4 = since(n0);
  check('4 two taps and a third while it is on its way: ONE search', asked4.filter(x => /api_callFind/.test(x)).length === 1, asked4.join(','));
  check('4 the item showed it was being asked for (busy) while the answer was on its way', busy === true);
  check('4 and the card opens once the answer lands', (await cardOf(page) || {}).title === 'ALIYEMALIZA DENI');
  FIND_DELAY = 0;

  // 5. a customer in none of the officer's books: said in words, the bell stays open, no card
  await openBell(page);
  n0 = REQS.length;
  await tapItem(page, '999');
  await page.waitForTimeout(900);
  const toastTxt = await page.evaluate(() => { const t = document.querySelector('.toast, #toast'); return t ? t.textContent.replace(/\s+/g, ' ').trim() : ''; });
  const asked5 = since(n0);
  check('5 one search for that REF', asked5.filter(x => /api_callFind/.test(x)).length === 1 && asked5.includes('api_callFind(999)'), asked5.join(','));
  check('5 the officer is told, in words, that the customer is not in their books', /This customer is not in your books now/.test(toastTxt) && !/Mteja huyu/.test(toastTxt), toastTxt);
  check('5 the bell stays open and no card opened', await bellStill(page) && (await cardOf(page)) === null);

  // 6. the bell is closed while the card is being asked for: nothing opens under the officer
  FIND_DELAY = 700;
  await openBell(page);
  await tapItem(page, '601');
  await page.waitForTimeout(150);
  await page.evaluate(() => sheetHide());
  await page.waitForTimeout(1200);
  const open6 = await page.evaluate(() => ({ shown: document.getElementById('sheet').style.display, card: !!document.querySelector('#sheet .sheet-card') }));
  check('6 the bell was closed while the card was being asked for: nothing opened', open6.shown === 'none' && !open6.card, JSON.stringify(open6));
  FIND_DELAY = 0;

  // 7. the keyboard, and the item with no REF
  await openBell(page);
  n0 = REQS.length;
  await page.evaluate(() => { document.querySelector('.notifItem[data-ref="603"]').focus(); });
  await page.keyboard.press('Enter');
  await waitCard(page);
  await page.waitForTimeout(300);
  check('7 Enter on a focused item opens that customer\'s card', (await cardOf(page) || {}).title === 'MDAIWA WA MBALI');
  await openBell(page);
  n0 = REQS.length;
  await page.evaluate(() => { const els = [...document.querySelectorAll('#sheetBody .notifItem')].filter(n => !n.getAttribute('data-ref')); els[0].click(); });
  await page.waitForTimeout(500);
  check('7 a tap on the item with no REF asks nothing and opens nothing', since(n0).length === 0 && await bellStill(page) && (await cardOf(page)) === null, since(n0).join(','));
  await ctx.close();
}
// 11. a customer the phone does NOT hold yet (the app just opened, the Def tab never visited) whose guarantor the search finds in the register: the card still has the guarantor's SMS
{
  const { page, ctx } = await open(390);
  await openBell(page);
  const n0 = REQS.length;
  await tapItem(page, '603');
  await waitCard(page);
  await page.waitForTimeout(500);
  const g = await page.evaluate(() => { const a = document.querySelector('#sheet .sheet-card .gsms'); return a ? a.getAttribute('href') : ''; });
  check('11 a searched card has the guarantor\'s SMS button, to the guarantor, with the arrears', g.startsWith('sms:+255715000603?body=') && decodeURIComponent(g).includes('48,000') && decodeURIComponent(g).includes('MDHAMINI WA 603'), g.slice(0, 160));
  check('11 and it asked the search only (a defaulter needs no list)', since(n0).filter(x => /api_callFind/.test(x)).length === 1 && !since(n0).some(x => /api_callList/.test(x)), since(n0).join(','));
  await ctx.close();
}
check('10 no page error', errs.length === 0, errs.join(' | '));

await browser.close(); srv.close(); console.warn = warn;
for (const f of fail) console.log('FAIL  ' + f);
for (const o of ok) console.log('ok    ' + o.slice(0, 200));
console.log(ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
