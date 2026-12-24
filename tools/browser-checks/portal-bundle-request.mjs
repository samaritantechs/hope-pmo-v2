/* THE MINUTES / MB REQUEST CARD AS THE INSTALLED APP SHOWS IT, IN A REAL BROWSER ON A PHONE'S SCREEN: the REAL public/app.html and public/mod/advance.js against the REAL server
   (server.js with every real handler of api/) over the repository's own fake database, with a stand-in for the app's bridge (handbook Part 298).

     "Advance request also requests minutes/MB/both ... shows minutes usage and the month's top-5 app MB usage"      -- the owner, 12 Dec 2026, the tasking, item 22

   What it proves, with made-up people, at 360 pixels (the accountant's screen also at a laptop's width):

     1. A SLOW LINE AND ONE MORE TAP on the refresh button, or on the menu entry, while the screen is still coming: ONE card, not two or three, and the card there answers a tap;
     2. EACH STATE OF THE PHONE is drawn inside the card with nothing off the screen and NOT ONE WORD OF WHAT IS READ (the owner, 23 Dec 2026, handbook Part 300): no permission
        (only "allow auto updates" and its two buttons), a reading with apps, nothing used and a failed reading (nothing at all), and an older app (only "please update the app");
     3. NO AMOUNT IS TYPED (the owner, 23 Dec 2026, handbook Part 301); after sending, the list of the person's own requests shows the status, and the reason of a refusal, without scrolling sideways;
     4. THE ACCOUNTANT sees the last seven days before granting: talk minutes with the portfolio share and the mobile data, in the list and in the person's drawer;
     5. no page error.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-bundle-request.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures; APP_FILE and MOD_DIR run it on another copy of the page and its modules (how the check is seen red on the page as it
   was: give that copy the server's BUILD string, or the page reloads itself). Exit code 0 = everything passed. Made-up people only. */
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

const F1 = 'DFO/005/2026', TEAMCODE = 'KON 123';
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [{ team: 'KONGOWE', zone: 'DAR EAST', gmo: 'DEMO GMO ONE', team_code: TEAMCODE }],
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'FIELD OFFICER', tabs: ['advreq'], approver_role: 'GMO' }, { role: 'ACCOUNTANT', tabs: ['bundle'] }],
  access_codes: [{ code: 'ACC 1', name: 'DEMO ACCOUNTANT ONE', role: 'ACCOUNTANT', teams: null, tabs: ['bundle'] }],
  staff_registry: [{ id: F1, name: 'DEMO OFFICER ONE', role: 'Field Officer - KONGOWE', zone: 'DAR EAST', status: 'Active' }],
  call_users: [{ user_id: 'U1', name: 'DEMO OFFICER ONE', team: 'KONGOWE', role: 'OFFICER', is_leader: false, device_id: 'dev1', phone: '711000111', staff_id: F1, active: true }],
  call_agents: [], call_logs: [], advance_requests: [], bundle_requests: [], audit_log: [], hints: [], performance_records: [], team_holders: [], claudian_chats: [],
}, { rpc: { call_board_rollup: () => ({
  w: [{ name: 'DEMO OFFICER ONE', dials: 30, calls: 20, duration: 1800, otherDuration: 600, portfolio: 18, nonPortfolio: 2, connected: 20, customers: 15 }],
  t: [{ name: 'DEMO OFFICER ONE', dials: 5, calls: 4, duration: 600, otherDuration: 60, portfolio: 4, nonPortfolio: 0, connected: 4, customers: 4 }],
}) } });
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
/* The page and its modules may be another copy (APP_FILE / MOD_DIR), so the check can be seen red on the page as it was. */
if (process.env.APP_FILE || process.env.MOD_DIR) {
  const orig = server.listeners('request')[0];
  server.removeAllListeners('request');
  server.on('request', (req, res) => {
    const u = req.url.split('?')[0];
    if (process.env.APP_FILE && (u === '/portal' || u === '/dashboard' || u === '/app.html')) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(fs.readFileSync(process.env.APP_FILE));
    }
    const m = /^\/mod\/([a-z0-9-]+\.js)$/.exec(u);
    if (process.env.MOD_DIR && m && fs.existsSync(path.join(process.env.MOD_DIR, m[1]))) {
      res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(fs.readFileSync(path.join(process.env.MOD_DIR, m[1])));
    }
    return orig(req, res);
  });
}

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 700) : ''));
const APPS = [
  { pkg: 'com.zhiliaoapp.musically', app: 'TikTok', mb: 5321 },
  { pkg: 'com.example.a', app: 'DEMO App With A Very Long Name Indeed', mb: 912 },
  { pkg: 'com.google.android.youtube', app: 'YouTube', mb: 640 },
  { pkg: 'com.android.chrome', app: 'Chrome', mb: 7 },
];
const STATES = {
  'no permission': { access: false, usage: { error: 'permission' } },
  apps: { access: true, usage: { apps: APPS } },
  'nothing used': { access: true, usage: { apps: [] } },
  'a failed reading': { access: true, usage: { error: 'unavailable' } },
  'an older app': { old: true },
};

/* Words that would tell the person what is read from their phone (test/staff-words.mjs holds the longer list). */
const READS = /usage access|data usage|data use\b|mobile data|matumizi ya data|tiktok|youtube|chrome|demo app|programu \/ app|apps? that used|biggest/i;

/** A phone of its own (its own storage), with the installed app's bridge standing in. */
async function phone(label, state) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await ctx.addInitScript(cfg => {
    window.HopeCalls = { getDeviceId: () => 'dev1', setOfficerCode: () => {} };
    if (!cfg.old) Object.assign(window.HopeCalls, { hasUsageAccess: () => cfg.access, requestUsageAccess: () => {}, getAppUsage: () => JSON.stringify(cfg.usage) });
  }, state);
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(12000);
  return { page, ctx };
}
async function signIn(page) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', TEAMCODE);
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
}
/** How far the widest sideways-scrolling box inside the card can still be scrolled, and what is off the screen outside one. */
const measure = page => page.evaluate(() => {
  const cards = document.querySelectorAll('#bnrHost');
  const card = cards[0];
  const scroll = card ? Math.max(0, ...[...card.querySelectorAll('.scroll')].map(x => x.scrollWidth - x.clientWidth)) : -1;
  return { cards: cards.length, scroll, sideways: document.documentElement.scrollWidth - window.innerWidth, text: card ? card.innerText : '' };
});
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, name), fullPage: true }); };
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); } };

/* 1. A slow line and one more tap ------------------------------------------------------------------------------------------------------------------------------- */
for (const [how, again] of [['the refresh button', page => page.click('#refBtn')], ['the menu entry', page => page.evaluate(() => go('advreq'))]]) {
  await section('1 ' + how, async () => {
    const { page, ctx } = await phone('slow', STATES.apps);
    // the card's own answer comes back well after the form's, as it can on a phone line
    await page.route('**/api/portal', async route => {
      const fn = JSON.parse(route.request().postData() || '{}').fn;
      await new Promise(r => setTimeout(r, fn === 'bundleMine' ? 900 : 80));
      await route.continue();
    });
    await signIn(page);
    await page.evaluate(() => go('advreq'));
    await page.waitForTimeout(350);
    await again(page);
    await page.waitForSelector('#bnrKind');
    await page.waitForTimeout(2500);
    const m = await measure(page);
    check('1. ONE CARD after ' + how + ' on a slow line', m.cards === 1, 'cards: ' + m.cards);
    await page.selectOption('#bnrKind', 'mb');
    await page.waitForTimeout(400);
    check('1. and that card answers a tap (' + how + ')', (await page.evaluate(() => BNR_.kind)) === 'mb' && (await page.locator('#bnrKind').inputValue()) === 'mb');
    await ctx.close();
  });
}

/* 2 and 3. Every state of the reading, and after sending -------------------------------------------------------------------------------------------------------- */
for (const [name, state] of Object.entries(STATES)) {
  await section('2 ' + name, async () => {
    await db.from('bundle_requests').delete().neq('id', 'none');
    const { page, ctx } = await phone(name, state);
    await signIn(page);
    await page.evaluate(() => go('advreq'));
    await page.waitForSelector('#bnrKind');
    await page.selectOption('#bnrKind', 'both');
    await page.waitForTimeout(700);
    const m = await measure(page);
    check('2. "' + name + '" fits the screen (nothing to scroll sideways)', m.cards === 1 && m.sideways <= 0 && m.scroll <= 0, JSON.stringify({ cards: m.cards, sideways: m.sideways, scroll: m.scroll }));
    const asks = { 'no permission': /Ruhusu auto updates \/ Allow auto updates/i, 'an older app': /Please update the app\./ }[name];
    const said = (!asks || asks.test(m.text)) && !/undefined|NaN|\[object|\bnull\b/.test(m.text) && (asks || !/auto updates|update the app/i.test(m.text)) && !READS.test(m.text);
    check('2. "' + name + '" ' + (asks ? 'asks only that' : 'says nothing of the phone'), said, said ? '' : m.text.slice(0, 300));
    await shot(page, 'bundle-request-' + name.replace(/ /g, '-') + '.png');
    if (name === 'no permission') {
      // the owner's phone, 24 Dec 2026 (handbook Part 320): Android refused the switch for the app it lists as HOPE LOAN
      await page.getByRole('button', { name: /Ruhusu auto updates/ }).click();
      await page.waitForTimeout(400);
      const a = await measure(page);
      check('2. after a try, the card answers Android\'s refusal: App was denied access, HOPE LOAN, Allow restricted settings; it still fits and says nothing of what is read',
        /App was denied access/.test(a.text) && /HOPE LOAN/.test(a.text) && /Allow restricted settings/.test(a.text) && a.sideways <= 0 && a.scroll <= 0 && !READS.test(a.text), a.text.slice(0, 400));
      await shot(page, 'bundle-request-after-a-try.png');
    }
    if (name === 'apps') {
      check('3. NO AMOUNT IS TYPED: the card has no number box', (await page.locator('#bnrHost input[type="number"]').count()) === 0);
      await page.click('#bnrHost button.btn.w');
      await page.waitForFunction(() => /Please see the accountants/.test((document.getElementById('bnrHost') || {}).innerText || ''));
      await page.waitForTimeout(500);
      const s = await measure(page);
      check('3. AFTER SENDING the status and the plain reason are on the screen, naming nothing of the phone, and the list of requests needs no sideways scroll', s.scroll <= 0 && s.sideways <= 0 && /Refused/.test(s.text) && !/by the system/i.test(s.text) && !READS.test(s.text), JSON.stringify({ sideways: s.sideways, scroll: s.scroll, text: s.text.slice(-300) }));
      await shot(page, 'bundle-request-sent.png');
    }
    await ctx.close();
  });
}

/* 4. The accountant: the last seven days before granting ------------------------------------------------------------------------------------------------------- */
const monthStart = Date.parse(new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 7) + '-01T00:00:00+03:00');
const request = (id, name, kind, extra) => ({ id, created_at: new Date(Date.now() - 3600000).toISOString(), staff_id: null, staff_name: name, staff_role: 'Field Officer - KONGOWE', zone: 'DAR EAST', team: 'KONGOWE', kind, amount: 0, note: null,
  asked_by: 'KONGOWE · F.O', asked_role: 'FIELD OFFICER', status: 'open', auto: false, reject_reason: null, decided_by: null, decided_at: null, data_usage: null, top_app: null, top_app_mb: null, ...extra });
for (const [how, viewport] of [['a phone', { width: 360, height: 780 }], ['a laptop', { width: 1366, height: 800 }]]) {
  await section('4 ' + how, async () => {
    await db.from('bundle_requests').delete().neq('id', 'none');
    await db.from('bundle_requests').insert([
      request('r1', 'DEMO OFFICER ONE', 'minutes', { data_usage: { since: monthStart, until: Date.now(), total: 4570, week: { since: Date.now() - 7 * 86400000, until: Date.now(), total: 1234 },
        apps: [{ app: 'Chrome', pkg: 'com.c', mb: 700 }] }, top_app: 'Chrome', top_app_mb: 700 }),
      request('r2', 'DEMO OFFICER TWO', 'mb', {}),
    ]);
    const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', isMobile: viewport.width < 500, hasTouch: viewport.width < 500 });
    const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(how + ': ' + String(e)));
    page.setDefaultTimeout(12000);
    await page.goto(base + '/portal');
    await page.waitForSelector('#code');
    await page.fill('#code', 'ACC 1');
    await page.click('#inBtn');
    await page.waitForFunction(() => typeof S === 'object' && !!S.me);
    await page.evaluate(() => go('bundle'));
    await page.waitForFunction(() => /DEMO OFFICER TWO/.test(document.body.innerText));
    const list = await page.evaluate(() => ({ text: document.body.innerText, sideways: document.documentElement.scrollWidth - window.innerWidth }));
    check('4. ' + how + ': the list shows seven days of minutes, the portfolio share and the data before granting, and the screen itself does not scroll sideways',
      /Min, 7 days/i.test(list.text) && /Portfolio %/i.test(list.text) && /MB, 7 days/i.test(list.text) && /\b75%/.test(list.text) && /\b1,234\b/.test(list.text) && /Minute requests/i.test(list.text) && list.sideways <= 0 && !/undefined|NaN|\[object/.test(list.text),
      JSON.stringify({ sideways: list.sideways, text: list.text.slice(0, 600) }));
    await shot(page, 'bundle-requests-accountant-' + viewport.width + '.png');
    await page.getByText('DEMO OFFICER ONE').first().click();
    await page.waitForFunction(() => /Usage in the last 7 days/i.test(document.body.innerText));
    await page.waitForTimeout(400);
    const drawer = await page.evaluate(() => document.body.innerText);
    check('4. ' + how + ': the person\'s drawer says the seven days: minutes, the portfolio ones with their share, the data', /To portfolio customers\s*30 \(75%\)/i.test(drawer.replace(/\n/g, ' ')) && /Mobile data\s*1,234 MB/i.test(drawer.replace(/\n/g, ' ')), drawer.slice(0, 900));
    await shot(page, 'bundle-requests-drawer-' + viewport.width + '.png');
    await ctx.close();
  });
}

check('5. no page error anywhere', errs.length === 0, errs.slice(0, 4).join(' | '));
await browser.close();
server.close();
for (const n of ok) console.log('  ok   ' + n);
for (const n of fail) console.log('  FAIL ' + n);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed of ' + (ok.length + fail.length));
process.exit(fail.length ? 1 : 0);
