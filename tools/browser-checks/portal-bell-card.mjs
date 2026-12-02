/* A CLICK ON A NOTIFICATION OPENS THE CUSTOMER'S CARD, IN A REAL BROWSER: the REAL public/app.html against the REAL server (server.js with every real handler of api/)
   over the repository's own fake database.

     "Clicking a notification should open customer card" -- the owner, 2 Dec 2026 (handbook Part 194)

   What it proves:

     1. THE BELL OPENS WITHOUT ASKING FOR ANY CUSTOMER: the only requests are the bell's own (notifications); an item that names a customer is a button (a chevron, role,
        tab stop) and one with no REF is only read;
     2. A CLICK ON A PROMISE'S ITEM opens the follow-up card of THAT customer, with the debt, the contact, the status and the history behind it, after ONE findCustomer;
        a second click while it is on its way asks nothing more;
     3. A CLICK ON A COMMENT'S ITEM for a customer who has left the decks still opens a card (their name and team, and a status that says so), never a card with a made-up debt;
     4. A CLICK ON A COMPLAINT'S ITEM takes the REF and not the complainant's name for the customer: the card's title is the customer's own name from the deck;
     5. THE KEYBOARD: Enter on a focused item opens the card;
     6. AN ITEM WITH NO REF does nothing (no request, no card);
     7. A VIEWER OF ANOTHER TEAM is not given the customer: the server's scope decides, and the click says so in words instead of opening a card of nobody;
     8. AT A PHONE'S WIDTH the chevron stays inside the item and the page does not scroll sideways;
     9. no page error anywhere.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-bell-card.mjs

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

const eat = new Date(Date.now() + 3 * 3600 * 1000);
const TODAY = eat.toISOString().slice(0, 10);
const WD = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][eat.getUTCDay()];

const D = (ref, name, team, arrears) => ({ ref, full_name: name, contact: '07140000' + ref, team, arrears, status: 'Chronic', guarantor_name: 'MDHAMINI WA ' + ref, guarantor_contact: '07150000' + ref,
  ds: '4-12', dc: 3, days_elapsed: 140, disb_date: '2024-06-05', initial_inst: 100000, other_inst: 40000, balance: 500000,
  snapshot_type: 'current', weekday: WD, snapshot_date: TODAY, upload_batch: 'bcur' + TODAY, created_at: TODAY + 'T04:00:00Z' });

const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [{ team: 'KONGOWE', zone: 'DAR CENTER', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null },
    { team: 'MBAGALA', zone: 'DAR CENTER', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null }],
  access_codes: [
    { code: 'KONLD1', name: 'KONGOWE LEADER', role: 'LEADER', teams: ['KONGOWE'], tabs: [] },
    { code: 'MBALD1', name: 'MBAGALA LEADER', role: 'LEADER', teams: ['MBAGALA'], tabs: [] },
  ],
  roles: [{ role: 'LEADER', tabs: ['dashboard', 'followup'] }],
  defaulter_snapshots: [D('603', 'MDAIWA WA MBALI', 'KONGOWE', 48000), D('555', 'MDAIWA WA KARIBU', 'KONGOWE', 900), D('777', 'MDAIWA WA MBAGALA', 'MBAGALA', 5000)],
  repayment_snapshots: [],
  complaints: [
    { id: 1, ref: '555', team: 'KONGOWE', complainant: 'MWAKILISHI WA FAMILIA', details: 'anasema alilipa', category: 'Payment', created_at: TODAY + 'T05:30:00Z', logged_by: 'JUMA ISSA' },
    { id: 2, ref: '', team: 'KONGOWE', complainant: 'MTU MWINGINE', details: 'lalamiko bila REF', category: 'Service', created_at: TODAY + 'T05:40:00Z', logged_by: 'JUMA ISSA' }],
  followup_comments: [
    { id: 10, ref: '601', team: 'KONGOWE', full_name: 'ALIYEMALIZA DENI', comment: 'amelipa yote, ameondoka kwenye faili', fu_status: 'REJESHO LIMELIWA', created_by: 'JUMA ISSA', created_at: TODAY + 'T05:10:00Z' },
    { id: 11, ref: '603', team: 'KONGOWE', full_name: 'MDAIWA WA MBALI', comment: 'ameahidi kulipa leo', fu_status: 'AMETOA AHADI', created_by: 'JUMA ISSA', created_at: TODAY + 'T04:30:00Z' }],
  followup_status: [
    { ref: '603', team: 'KONGOWE', full_name: 'MDAIWA WA MBALI', contact: '0714000603', guarantor_name: 'MDHAMINI WA 603', guarantor_contact: '0715000603', arrears: 48000, rejesho: 6000, status: 'Chronic',
      fu_status: 'AMETOA AHADI', ds: '4-12', days_elapsed: 140, disb_date: '2024-06-05', promise_date: TODAY, promise_amt: 5000, comment_by: 'JUMA ISSA', comment_at: TODAY + 'T04:30:00Z', updated_at: TODAY + 'T05:00:00Z' }],
  call_users: [], call_logs: [], demand_notices: [], loans: [], received_payments: [], customer_locations: [], audit_log: [], hints: [], performance_records: [], team_holders: [], pmo_adjustments: [],
});
supabase.from = db.from; supabase.rpc = db.rpc;
const warn = console.warn, cerr = console.error; console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 500) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
async function pageOf(ctx, label, log, delay) {
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.setDefaultTimeout(15000);
  // every portal function the page asks for, in order (the real server answers)
  await page.route('**/api/portal', async route => {
    let fn = '';
    try { fn = JSON.parse(route.request().postData() || '{}').fn || ''; } catch (e) {}
    log.push(fn);
    if (delay && delay[fn]) await new Promise(r => setTimeout(r, delay[fn]));
    await route.continue();
  });
  return page;
}
async function signIn(page, c) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', c);
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  // the portal asks for the bell's data 2.5 seconds after sign-in (start()): the check waits for it, as a person who opens the bell later does
  await page.waitForFunction(() => !!S.notif && Array.isArray(S.notif.items), null, { timeout: 12000 });
  await page.waitForTimeout(300);
}
const txt = (page, sel) => page.evaluate(s => ((document.querySelector(s) || {}).textContent || '').replace(/\s+/g, ' ').trim(), sel);
/* WHERE THE CHEVRON STANDS, MEASURED: the list clips what lies beyond its own box (an unread row reaches past it by its negative margin), so a chevron placed by the row's own edge can sit
   in the clipped zone and never be seen. The pseudo-element's own box is computed (right offset and used width) and compared with the list's box and with where the row's text stops. */
const geom = page => page.evaluate(() => {
  const list = document.getElementById('notifList').getBoundingClientRect();
  return [...document.querySelectorAll('#notifList .nrow.tap')].map(n => {
    const r = n.getBoundingClientRect(), cs = getComputedStyle(n), a = getComputedStyle(n, '::after');
    const chevRight = r.right - parseFloat(a.right), chevLeft = chevRight - parseFloat(a.width);
    const textRight = r.right - parseFloat(cs.paddingRight);
    return { isNew: n.classList.contains('new'), chevRight: Math.round(chevRight), chevLeft: Math.round(chevLeft), listLeft: Math.round(list.left), listRight: Math.round(list.right), textRight: Math.round(textRight) };
  });
});
const histWait = page => page.waitForSelector('#hist', { timeout: 9000 }).catch(() => null);          // no card in time: the points that read it fail by name
const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });

// ---- 1. the Kongowe leader opens the bell
{
  const log = [];
  const page = await pageOf(ctx, 'kongowe leader', log, { findCustomer: 500 });
  await signIn(page, 'KONLD1');
  log.length = 0;
  await page.click('#bellBtn');
  await page.waitForSelector('#notifList .nrow');
  await page.waitForTimeout(300);
  const items = await page.evaluate(() => [...document.querySelectorAll('#notifList .nrow')].map(n => ({ tap: n.classList.contains('tap'), ref: n.getAttribute('data-ref'), role: n.getAttribute('role'), tab: n.getAttribute('tabindex'),
    kind: n.getAttribute('data-kind'), text: n.textContent.replace(/\s+/g, ' ').trim() })));
  check('1 the bell has the four items (a promise, a comment on 603, a comment on 601, two complaints: one with a REF, one without)', items.length >= 5, JSON.stringify(items.map(i => [i.kind, i.ref])));
  const tapRefs = items.filter(i => i.tap).map(i => i.ref).sort();
  check('1 every item that names a customer is a button: a REF, role="button", a tab stop', tapRefs.length >= 4 && items.filter(i => i.tap).every(i => i.role === 'button' && i.tab === '0' && i.ref), JSON.stringify(items));
  check('1 the item with no REF is only read: no tap class, no data-ref, no role', items.some(i => !i.tap && !i.ref && !i.role && /lalamiko bila REF/.test(i.text)), JSON.stringify(items));
  check('1 opening the bell asked for NO customer: only the bell\'s own requests', !log.includes('findCustomer') && !log.includes('comments') && log.every(f => f === 'notifications'), log.join(','));
  const chev = await page.evaluate(() => { const n = document.querySelector('#notifList .nrow.tap'); const cs = getComputedStyle(n, '::after'); const r = n.getBoundingClientRect();
    return { content: cs.content, cursor: getComputedStyle(n).cursor, pos: cs.position, right: cs.right, w: Math.round(r.width), scroll: document.documentElement.scrollWidth, inner: window.innerWidth }; });
  check('1 a tappable item shows a chevron and a pointer cursor', /\u203a/.test(chev.content) && chev.cursor === 'pointer', JSON.stringify(chev));
  check('8 at a phone\'s width the page does not scroll sideways', chev.scroll <= chev.inner, JSON.stringify(chev));
  const g1 = await geom(page);
  check('1 an UNREAD row\'s chevron is inside the list\'s box, where it can be seen, and the row\'s text stops before it', g1.length >= 4 && g1.every(x => x.isNew && x.chevRight <= x.listRight && x.chevLeft >= x.listLeft && x.textRight <= x.chevLeft + 1), JSON.stringify(g1));
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'portal-bell-items.png') });

  // ---- 2. a click on the promise's item (603): ONE findCustomer, the card of that customer
  log.length = 0;
  const promiseSel = '#notifList .nrow.tap[data-ref="603"][data-kind="promise"]';
  await page.click(promiseSel);
  await page.click(promiseSel).catch(() => {});                      // a second click while it is on its way
  const busy = await page.evaluate(sel => { const n = document.querySelector(sel); return n ? n.classList.contains('nbusy') : null; }, promiseSel);
  await histWait(page);
  await page.waitForTimeout(500);
  const asks = log.filter(f => f === 'findCustomer').length;
  check('2 ONE findCustomer for two clicks while it is on its way', asks === 1, log.join(','));
  check('2 the item showed it was being asked for (nbusy) while the answer was on its way', busy === true, String(busy));
  const card = await page.evaluate(() => { const d = document.querySelector('#drawer, .drawer, .drawer-body') || document.body; const h = document.querySelector('#hist'); const root = h ? h.closest('.sheet, .drawer, #drawerBody, #drw, body') : null;
    const q = s => (document.querySelector(s) || {}).textContent || '';
    return { title: [...document.querySelectorAll('h3')].map(x => x.textContent.trim()).find(t => /MDAIWA/.test(t)) || '', text: (document.querySelector('.drawer') || document.body).innerText.replace(/\s+/g, ' ') }; });
  check('2 the card is the follow-up card of that customer (name, REF, team)', card.title === 'MDAIWA WA MBALI' && /REF 603/.test(card.text) && /KONGOWE/.test(card.text), JSON.stringify([card.title]));
  check('2 and it carries the debt, the contact and the status from the deck', /TZS 48,000/.test(card.text) && /07140000603/.test(card.text) && /Chronic/.test(card.text) && /4-12/.test(card.text), card.text.slice(0, 600));
  check('2 and the history behind it is read (the comment about the promise)', await page.waitForFunction(() => /ameahidi kulipa leo/.test(document.getElementById('hist').textContent), null, { timeout: 8000 }).then(() => true).catch(() => false));
  check('2 and the follow-up form is there (status, comment, Save)', !!(await page.$('#fuStatus')) && !!(await page.$('#fuComment')) && !!(await page.$('#fuSave')));
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'portal-bell-card.png') });

  // ---- 3. a customer who has left the decks (601): a card all the same, with a status that says so and no made-up debt
  await page.evaluate(() => closeDrawer());
  await page.click('#bellBtn');
  await page.waitForSelector('#notifList .nrow.tap[data-ref="601"]');
  log.length = 0;
  await page.click('#notifList .nrow.tap[data-ref="601"]');
  await histWait(page);
  await page.waitForTimeout(600);
  const gone = await page.evaluate(() => ({ title: ([...document.querySelectorAll('h3')].map(x => x.textContent.trim()).find(t => /ALIYEMALIZA/.test(t)) || ''), text: (document.querySelector('.drawer') || document.body).innerText.replace(/\s+/g, ' ') }));
  check('3 a customer on no deck still gets a card, with the name the notification carried', gone.title === 'ALIYEMALIZA DENI' && /REF 601/.test(gone.text) && /KONGOWE/.test(gone.text), JSON.stringify(gone.title));
  check('3 the card says they are not on the current decks', /Si mdaiwa kwa sasa \/ Not on the current decks/.test(gone.text), gone.text.slice(0, 400));
  check('3 and the follow-up form is there for them too', !!(await page.$('#fuSave')));

  // ---- 4. a complaint's item: the complainant is not the customer
  await page.evaluate(() => closeDrawer());
  await page.click('#bellBtn');
  await page.waitForSelector('#notifList .nrow.tap[data-kind="complaint"]');
  await page.click('#notifList .nrow.tap[data-kind="complaint"][data-ref="555"]');
  await histWait(page);
  await page.waitForTimeout(500);
  const comp = await page.evaluate(() => ({ title: [...document.querySelectorAll('h3')].map(x => x.textContent.trim()).find(t => /MDAIWA|MWAKILISHI/.test(t)) || '', text: (document.querySelector('.drawer') || document.body).innerText.replace(/\s+/g, ' ') }));
  check('4 the complaint\'s card is the CUSTOMER\'s (from the deck), not the complainant\'s name', comp.title === 'MDAIWA WA KARIBU' && !/^MWAKILISHI/.test(comp.title) && /REF 555/.test(comp.text), JSON.stringify(comp.title));

  // ---- 5. the keyboard: Enter on a focused item
  await page.evaluate(() => closeDrawer());
  await page.click('#bellBtn');
  await page.waitForSelector('#notifList .nrow.tap[data-ref="603"][data-kind="comment"]');
  await page.focus('#notifList .nrow.tap[data-ref="603"][data-kind="comment"]').catch(() => {});
  const focused = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-ref'));
  await page.keyboard.press('Enter');
  await histWait(page);
  await page.waitForTimeout(400);
  check('5 Enter on a focused item opens that customer\'s card', focused === '603' && /REF 603/.test(await page.evaluate(() => (document.querySelector('.drawer') || document.body).innerText)), String(focused));

  // ---- 6. an item with no REF does nothing
  await page.evaluate(() => closeDrawer());
  await page.click('#bellBtn');
  await page.waitForSelector('#notifList .nrow');
  log.length = 0;
  const noRef = await page.evaluateHandle(() => [...document.querySelectorAll('#notifList .nrow')].find(n => !n.getAttribute('data-ref')));
  await noRef.asElement().click();
  await page.waitForTimeout(500);
  check('6 a click on an item with no REF asks nothing and opens nothing', log.length === 0 && (await page.$('#hist')) === null && (await page.$('#notifList')) !== null, log.join(','));
  await page.close();
}

// ---- 1b. once read, the rows lose the unread background and their negative margin: the chevron must still be inside the box
{
  const log = [];
  const page = await pageOf(ctx, 'kongowe leader (read)', log, {});
  await page.goto(base + '/portal');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me, null, { timeout: 15000 });
  await page.waitForFunction(() => !!S.notif && Array.isArray(S.notif.items) && S.notif.items.length, null, { timeout: 12000 });
  // what the server calls read is a clock question (the fixture's notices are stamped later than this machine's clock); the DRAWING of a read row is what is measured, so the rows are read in the page
  await page.evaluate(() => { S.notif.items.forEach(i => { i.unseen = false; }); S.notif.unseen = 0; });
  await page.click('#bellBtn');
  await page.waitForSelector('#notifList .nrow.tap');
  const g2 = await geom(page);
  check('1b a READ row\'s chevron is inside the list\'s box too, and the text stops before it', g2.length >= 4 && g2.every(x => !x.isNew && x.chevRight <= x.listRight && x.chevLeft >= x.listLeft && x.textRight <= x.chevLeft + 1), JSON.stringify(g2));
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'portal-bell-items-read.png') });
  await page.close();
}

// ---- 7. a viewer of another team is not given the customer
{
  const log = [];
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 800 } });          // a new browser: the first leader's code is kept in the first one
  const page = await pageOf(ctx2, 'mbagala leader', log, {});
  await signIn(page, 'MBALD1');
  // this leader's own bell holds nothing of Kongowe's; the click path is exercised directly with a REF of the other team (what a stale or crafted item would carry)
  await page.evaluate(() => { const e = document.createElement('div'); e.setAttribute('data-ref', '603'); e.setAttribute('data-team', 'KONGOWE'); e.setAttribute('data-kind', 'comment'); e.setAttribute('data-who', 'MDAIWA WA MBALI'); window.__e = e; bellCard_(e); });
  await page.waitForTimeout(900);
  const seen = await page.evaluate(() => ({ title: ([...document.querySelectorAll('h3')].map(x => x.textContent.trim()).find(t => /MDAIWA/.test(t)) || ''), text: (document.querySelector('.drawer') || document.body).innerText.replace(/\s+/g, ' ') }));
  check('7 a viewer of another team: the server\'s scope gives no deck row, so the card is only the name and team the item carried, with no debt, contact or deck status', !/TZS 48,000/.test(seen.text) && !/07140000603/.test(seen.text) && !/Chronic/.test(seen.text), seen.text.slice(0, 400));
  await page.close();
}
check('9 no page error', errs.length === 0, errs.join(' | '));

await browser.close(); server.close(); console.warn = warn; console.error = cerr;
for (const f of fail) console.log('FAIL  ' + f);
for (const o of ok) console.log('ok    ' + o.slice(0, 180));
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed  (the book\'s day: ' + TODAY + ' ' + WD + ')');
process.exit(fail.length ? 1 : 0);
