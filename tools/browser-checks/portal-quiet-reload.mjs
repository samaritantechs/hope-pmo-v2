/* A TAB WHOSE CODE WAS TYPED STILL RELOADS ITSELF TO A NEW VERSION AT A QUIET MOMENT, AND THE DARK THEME'S TOP BAR IS DARK, IN A REAL BROWSER (handbook Part 339):
   the REAL public/app.html against the REAL server over the repository's own fake database.

   The portal looks at the server's version every fifteen minutes and, when it is behind, reloads itself at a quiet moment only: at the next tab switch, or while the
   tab is out of view, and never while somebody is typing ("better sync data but dont do so or do so like timely 15mins"). Its test of "somebody is typing"
   (pageBusy_) looked at EVERY field of the page for a value that differs from what the field was drawn with, and nothing empties the sign-in box after a person is
   in. So for anybody who had TYPED their code on the portal's own sign-in box the page was "busy" from sign-in to sign-out, and that tab never took a new version by
   itself. Found on 28 Dec 2026 while the language switch was built (Part 338): the unit tests of the day set the code directly, and only a check that types the code
   as a person does could see it. This is that check, kept. Held:

     A. a person who typed their code: the box still holds it, and the page is NOT busy; the look at the server notes a newer version and reloads nothing while the
        page is being looked at; the next tab switch reloads the page past the cache, ONCE, and it comes back signed in on the tab that was asked for;
     B. THE RULE STILL PROTECTS TYPING: with something typed in a field of the screen the tab switch does not reload (the tab changes as usual); once nothing is
        typed, the next tab switch does;
     C. a tab that goes out of view reloads at once, and comes back on the screen it was on;
     D. in the dark theme the top bar is the card's colour and the screen's name can be read on it (it was a pale ink on a white bar: 1.2 to 1), on a desktop and
        on a phone's width; the light theme is as it was.

   ITS OWN FIRST RUN FOUND A SECOND FAULT, older than the first and hidden behind it (points A6 and B4). The page writes down the screen to come back on and
   reloads; a page that is LEAVING is "hidden" to the browser, which tells the page so, and the listener that applies a noted version when the tab goes out of
   view ran once more on that word: it started nothing, but it wrote the note again with the screen the person was still ON. So a press on Complaints came back on
   the Dashboard. Only a real browser sends that word, and until this check nothing had watched a reload from the press to the page that came back.

   The server's version is the page's own file, read once, so a "newer version" is made by rewriting the `build` of /api/me on its way to the page. Nothing else is
   stood in for.

   Lives OUTSIDE test/ on purpose: it needs a browser. To run it: node tools/browser-checks/portal-quiet-reload.mjs (CHROME as the others). Made-up people only. */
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

const data = {
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [{ team: 'KONGOWE', zone: 'DAR EAST', team_code: 'KON 1', gmo: 'THE GMO', manager: 'FIRST MANAGER', opm: null, recovery: null, credit: null, expected: null, bike: null }],
  roles: [{ role: 'ADMIN', tabs: [] }],
  access_codes: [{ code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [], supervisor: null }],
  performance_records: [], call_users: [], staff_registry: [], audit_log: [], checklist_entries: [], followup_photos: [], call_logs: [], call_agents: [],
  followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], advance_requests: [], team_holders: [], claudian_chats: [],
  accommodation_payouts: [], points_payouts: [], points_call_weeks: [], complaints: [],
};
const db = fakeDb(data, { rpc: {} });
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 700) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|ERR_ABORTED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 300)); } };

/** A signed-out page in a context of its own. `p.newer` is the version the server "has" from now on (null: its real one); `p.navs` every document the tab loaded. */
async function pageOf(label, viewport = { width: 1366, height: 900 }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const p = { page, ctx, newer: null, navs: [] };
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.on('framenavigated', f => { if (f === page.mainFrame()) p.navs.push(f.url().replace(base, '')); });
  await ctx.route(url => url.pathname === '/api/me', async route => {
    const res = await route.fetch();
    let body = await res.text();
    if (p.newer) { try { const j = JSON.parse(body); j.build = p.newer; body = JSON.stringify(j); } catch (e) { /* not JSON: handed on as it came */ } }
    await route.fulfill({ response: res, body });
  });
  page.setDefaultTimeout(12000);
  return p;
}
const signedIn = page => page.waitForFunction(() => window.S && S.me && S.view && document.getElementById('signin').classList.contains('hide'));
/** Sign in as a person does on the portal's own box: the code is TYPED, and Enter is pressed. */
async function typeIn(page, code) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.click('#code');
  await page.keyboard.type(code);
  await page.keyboard.press('Enter');
  await signedIn(page);
  await page.waitForTimeout(500);
}
const state = page => page.evaluate(() => ({
  view: S.view, busy: pageBusy_(), behind: S.buildBehind ? S.buildBehind.build : null, codeBox: document.getElementById('code').value.length,
  signinShown: getComputedStyle(document.getElementById('signin')).display !== 'none', tried: sessionStorage.getItem('hopeBuildTried'), build: BUILD, url: location.pathname + location.search,
}));
/** The page's own fifteen-minute look, made now, and waited for. */
async function look(page) {
  await page.evaluate(() => { S.buildBehind = null; buildWatch_(); });
  await page.waitForFunction(() => !!S.buildBehind);
}
const tab = (page, id) => page.click('#nav [data-v="' + id + '"]');
const NEW = '2099-01-01-z';

/* ================================================= A. THE TYPED CODE, AND THE RELOAD AT A TAB SWITCH ================================================= */
await section('A (a typed code, a tab switch)', async () => {
  const p = await pageOf('A'), page = p.page;
  await typeIn(page, 'ADM1');
  const a = await state(page);
  check('A1. the person typed their code and is in; the sign-in box still holds what was typed (nothing empties it)', a.codeBox === 4 && !a.signinShown, a);
  check('A2. THE PAGE IS NOT "BUSY" FOR THAT: a typed code is not somebody typing', a.busy === false, a);
  check('A3. nothing reloaded at sign-in: the page is the version the server has', p.navs.length === 1 && a.behind === null, [p.navs, a.behind]);
  p.newer = NEW;
  await look(page);
  await page.waitForTimeout(400);
  const b = await state(page);
  check('A4. the look at the server NOTES the newer version and reloads nothing while the page is being looked at', b.behind === NEW && p.navs.length === 1 && !/\?v=/.test(b.url), [b, p.navs]);
  await tab(page, 'complaints');
  await page.waitForURL(u => u.search.includes('v=' + NEW), { timeout: 8000 }).catch(() => {});
  await signedIn(page).catch(() => {});
  await page.waitForTimeout(700);
  const c = await state(page);
  check('A5. THE NEXT TAB SWITCH RELOADS THE PAGE PAST THE CACHE', p.navs.length === 2 && c.url.includes('?v=' + encodeURIComponent(NEW)), [p.navs, c.url]);
  check('A6. and it comes back signed in, with no code typed, on the tab that was asked for', c.view === 'complaints' && !c.signinShown && c.codeBox === 0, c);
  check('A7. ONCE: the version it tried is written down, so a page that is still behind does not reload again', c.tried === NEW && c.behind === null && p.navs.length === 2, [c, p.navs]);
  await tab(page, 'expected');
  await page.waitForFunction(() => S.view === 'expected');
  await page.waitForTimeout(500);
  check('A8. and the tab switch after that is an ordinary one', p.navs.length === 2 && (await state(page)).view === 'expected', p.navs);
  await p.ctx.close();
});

/* ================================================= B. THE RULE STILL PROTECTS TYPING ================================================= */
await section('B (typing on the screen)', async () => {
  const p = await pageOf('B'), page = p.page;
  await typeIn(page, 'ADM1');
  await tab(page, 'adjust');
  await page.waitForSelector('#adjReason');
  await page.fill('#adjReason', 'a reason being written');
  const a = await state(page);
  check('B1. with something typed in a field of the screen the page IS busy', a.busy === true && a.view === 'adjust', a);
  p.newer = NEW;
  await look(page);
  await tab(page, 'complaints');
  await page.waitForFunction(() => S.view === 'complaints');
  await page.waitForTimeout(600);
  const b = await state(page);
  check('B2. so that tab switch does NOT reload: the tab changes as usual and the newer version stays noted', p.navs.length === 1 && b.view === 'complaints' && b.behind === NEW && !/\?v=/.test(b.url), [b, p.navs]);
  check('B3. on the new screen nothing is typed, and the page is quiet again', b.busy === false, b);
  await tab(page, 'expected');
  await page.waitForURL(u => u.search.includes('v=' + NEW), { timeout: 8000 }).catch(() => {});
  await signedIn(page).catch(() => {});
  await page.waitForTimeout(600);
  const c = await state(page);
  check('B4. and the next tab switch reloads, onto the tab asked for', p.navs.length === 2 && c.view === 'expected' && !c.signinShown, [c, p.navs]);
  await p.ctx.close();
});

/* ================================================= C. A TAB THAT GOES OUT OF VIEW ================================================= */
await section('C (the tab out of view)', async () => {
  const p = await pageOf('C'), page = p.page;
  await typeIn(page, 'ADM1');
  await tab(page, 'promises');
  await page.waitForFunction(() => S.view === 'promises');
  p.newer = NEW;
  await look(page);
  await page.waitForTimeout(300);
  check('C1. the newer version is noted and the page waits', p.navs.length === 1 && (await state(page)).behind === NEW, p.navs);
  // the tab goes out of view (another window, another app): the browser says so to the page
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForURL(u => u.search.includes('v=' + NEW), { timeout: 8000 }).catch(() => {});
  await signedIn(page).catch(() => {});
  await page.waitForTimeout(600);
  const c = await state(page);
  check('C2. OUT OF VIEW, IT RELOADS AT ONCE, and is back on the screen it was on, signed in', p.navs.length === 2 && c.view === 'promises' && !c.signinShown && c.tried === NEW, [c, p.navs]);
  await p.ctx.close();
});

/* ================================================= D. THE TOP BAR IN THE DARK THEME ================================================= */
const barOf = page => page.evaluate(() => {
  const rgb = s => (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
  const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const x = lum(rgb(a)), y = lum(rgb(b)); return Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 10) / 10; };
  const top = document.querySelector('.top'), h1 = document.getElementById('title'), card = document.querySelector('.card');
  const bar = getComputedStyle(top).backgroundColor, ink = getComputedStyle(h1).color;
  return { dark: document.body.classList.contains('dark'), bar, ink, name: h1.textContent.trim(), contrast: ratio(bar, ink), card: card ? getComputedStyle(card).backgroundColor : null,
    shown: h1.getBoundingClientRect().width > 20 && h1.getBoundingClientRect().height > 8 };
});
for (const [label, viewport] of [['a desktop', { width: 1366, height: 900 }], ['a phone', { width: 390, height: 800 }]]) {
  await section('D (the top bar, ' + label + ')', async () => {
    const p = await pageOf('D ' + label, viewport), page = p.page;
    await typeIn(page, 'ADM1');
    const light = await barOf(page);
    check('D1. ' + label + ', light theme: the bar is white and the screen\'s name is read on it', !light.dark && light.bar === 'rgb(255, 255, 255)' && light.contrast >= 7 && light.shown && light.name.length > 2, light);
    await page.click('#themeBtn');
    await page.waitForTimeout(250);
    const dark = await barOf(page);
    check('D2. ' + label + ', DARK THEME: THE BAR IS THE CARD\'S COLOUR, NOT WHITE', dark.dark && dark.bar !== 'rgb(255, 255, 255)' && (dark.card === null || dark.bar === dark.card), dark);
    check('D3. ' + label + ', dark theme: the screen\'s name can be read on it (7 to 1 or better)', dark.contrast >= 7 && dark.shown, dark);
    await page.click('#themeBtn');
    await page.waitForTimeout(250);
    const back = await barOf(page);
    check('D4. ' + label + ': and back to light it is white again', !back.dark && back.bar === 'rgb(255, 255, 255)' && back.contrast >= 7, back);
    await p.ctx.close();
  });
}

await browser.close(); server.close();
for (const f of ok) console.log('ok   ' + f);
for (const f of fail) console.log('FAIL ' + f);
for (const e of errs) console.log('ERR  ' + e);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed, ' + errs.length + ' page errors');
process.exit(fail.length || errs.length ? 1 : 0);
