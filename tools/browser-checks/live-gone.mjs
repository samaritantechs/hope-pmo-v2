/* HOPE LIVE IS GONE, SEEN (handbook Part 185).

     "Kill the "hope live thing" better take a monthly strip of performance sales, early col, col and rec at notification bar"   -- the owner, 1 Dec 2026

   HOPE Live was a page left open on a wall or a phone. Deleting the page does nothing for a wall that is ALREADY OPEN: it goes on running the
   script it loaded, asks its door every two minutes, and on any answer that is not `ok` keeps its old figures up for ever with a dot that ages.
   So the door's last answer is `ok` with no figure, and this check proves, with THE OLD PAGE ITSELF (taken out of git as it was on the day it
   was removed) against the server as it is now:

     1. a wall that was showing figures turns, at its next refresh, into six dashes under words that say HOPE Live was removed and where to go;
        no old figure stays on the screen; the words are whole on a wall (1920 x 1080) and on a phone (390 x 800); the page raises no error;
     2. the same after a reload of that old page from a cache (the page starts, asks, and shows the dashes and the words, never a sign-in box
        that would take a code);
     3. the address /live itself is the front door now (the launcher, which leads to HOPE Calls), and /live.html too;
     4. the manifest is not served, and the door's answer is the same for a code, a wrong code and no code.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser, and the old page out of git's history. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/live-gone.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures. Exit code 0 = everything passed. Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));

/* THE OLD PAGE, as the last commit that had it served it (#864, the day before it was removed). */
const LAST_WITH_PAGE = '74f35233464fc6cd4b0fa66076becfd8f42e018f';
let OLD = '';
try { OLD = execFileSync('git', ['show', LAST_WITH_PAGE + ':public/live.html'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 24 }); }
catch (e) { console.log('FAIL  the old page could not be read out of git (' + LAST_WITH_PAGE.slice(0, 7) + ':public/live.html): this check needs the history. ' + String(e.message).slice(0, 160)); process.exit(1); }

const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [{ team: 'KONGOWE', zone: 'DAR CENTER', gmo: 'A GMO', manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, team_code: 'KON123' }],
  access_codes: [{ code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [], supervisor: null }, { code: 'GMO111', name: 'A GMO', role: 'GMO', teams: ['KONGOWE'], tabs: [], supervisor: null }],
  roles: [{ role: 'GMO', tabs: ['dashboard', 'followup'] }],
  call_users: [], call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [],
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
const BENIGN = /favicon|status of 40[0134]|manifest|Failed to load resource/i;
const shot = (page, name) => (process.env.SHOTS ? page.screenshot({ path: path.join(process.env.SHOTS, name), fullPage: false }) : null);

/* What the OLD door answered a wall on a good day: six figures. Used ONCE, for the wall's first paint, so that the page is in the state a real
   wall is in when the removal reaches it (figures up, a code stored). Every later ask goes to the real server. */
const OLD_ANSWER = { ok: true, who: 'A GMO', scope: 'KONGOWE', brand: 'HOPE', logo: '',
  col: { pct: 0.81, num: 810000, den: 1000000 }, kesho: { pct: 0.42, num: 420000, den: 1000000 }, weekCol: { pct: 0.93, num: 9300000, den: 10000000 },
  sales: { pct: 0.66, num: 66000000, den: 100000000 }, expdf: { pct: 0.27, num: 270000, den: 1000000 }, recovery: { pct: 1.18, num: 1180000, den: 1000000 },
  day: '2026-11-30', at: new Date().toISOString(), cached: false };

const seen = sel => `(() => { const e = document.querySelector('${sel}'); if (!e) return null; const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
  return { text: (e.textContent || '').replace(/\\s+/g, ' ').trim(), left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: innerWidth, h: innerHeight, clipped: e.scrollWidth > e.clientWidth + 1, shown: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' }; })()`;
const state = page => page.evaluate(`({ brand: ${seen('#brand')}, scope: ${seen('#scope')}, when: ${seen('#when')},
  grid: !document.getElementById('grid').classList.contains('hide'), bar: !document.getElementById('bar').classList.contains('hide'),
  tiles: [...document.querySelectorAll('#grid .m')].map(m => ({ l: (m.querySelector('.l') || {}).textContent, v: (m.querySelector('.v') || {}).textContent, s: (m.querySelector('.s') || {}).textContent, bar: (m.querySelector('.bar i') || { style: {} }).style.width })),
  box: !!document.getElementById('c'), body: document.body.innerText.replace(/\\s+/g, ' '), stored: localStorage.getItem('hopeWidgetCode'),
  sideways: document.documentElement.scrollWidth > innerWidth + 1 })`);
const WORDS_BRAND = 'HOPE Live imeondolewa / removed';
const WORDS_SCOPE = 'Fungua HOPE PMO, kichupo cha Presentation. / Open HOPE PMO, the Presentation tab.';

for (const [label, vp] of [['a wall (1920 x 1080)', { width: 1920, height: 1080 }], ['a phone (390 x 800)', { width: 390, height: 800 }]]) {
  const tag = label.startsWith('a wall') ? 'wall' : 'phone';
  const ctx = await browser.newContext({ viewport: vp });
  await ctx.addInitScript(() => { try { localStorage.setItem('hopeWidgetCode', 'KON123'); } catch (e) {} });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  const asked = [];
  let first = true;
  await page.route('**/old-live', route => route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: OLD }));
  await page.route('**/api/call', async route => {
    let fn = null; try { fn = JSON.parse(route.request().postData() || '{}').fn; } catch (e) {}
    if (fn === 'api_widget' && first) { first = false; asked.push('old'); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(OLD_ANSWER) }); }
    asked.push('real:' + fn);
    return route.continue();
  });
  // ---- 1. a wall that is showing figures
  await page.goto(base + '/old-live');
  await page.waitForFunction(() => { const g = document.getElementById('grid'); return !!g && !g.classList.contains('hide') && /81%/.test(g.textContent); }, null, { timeout: 15000 }).catch(() => {});
  let st = await state(page);
  check('1 ' + label + ': before, the old page shows its six figures and its holder (the state a real wall is in)', st.grid && st.tiles.length === 6 && st.tiles[0].v === '81%' && st.tiles[5].v === '118%' && st.scope.text === 'A GMO \u00b7 KONGOWE', JSON.stringify([st.tiles.map(t => t.v), st.scope && st.scope.text]));
  await shot(page, 'live-gone-' + tag + '-1-before.png');
  await page.evaluate(() => tick());                    // the old page's own two-minute refresh, asked for now: this one reaches the server as it is today
  await page.waitForFunction(() => /imeondolewa/.test((document.getElementById('brand') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
  st = await state(page);
  check('1 ' + label + ': at its next refresh the old page asks the real server, once', asked.filter(a => a === 'real:api_widget').length === 1, JSON.stringify(asked));
  check('1 ' + label + ': it says HOPE Live was removed, in both languages, where the company\'s name stood', st.brand && st.brand.text === WORDS_BRAND, JSON.stringify(st.brand));
  check('1 ' + label + ': and where to go instead, where the holder\'s name stood (no name, no team is left)', st.scope && st.scope.text === WORDS_SCOPE && !/A GMO|KONGOWE/.test(st.body), JSON.stringify(st.scope));
  check('1 ' + label + ': every one of the six tiles reads a dash, with no amount under it and an empty bar: not one old figure stays up', st.tiles.length === 6 && st.tiles.every(t => t.v === '\u2014' && !String(t.s || '').trim() && t.bar === '0%') && !/\d+%/.test(st.tiles.map(t => t.v + t.s).join(' ')), JSON.stringify(st.tiles));
  check('1 ' + label + ': the words are on the screen whole (inside the window, not cut off), and the page does not scroll sideways',
    st.brand.shown && st.scope.shown && st.brand.left >= 0 && st.brand.right <= st.brand.w + 0.5 && st.scope.left >= 0 && st.scope.right <= st.scope.w + 0.5 && !st.brand.clipped && !st.scope.clipped && !st.sideways,
    JSON.stringify({ brand: [st.brand.left, st.brand.right, st.brand.w, st.brand.clipped], scope: [st.scope.left, st.scope.right, st.scope.w, st.scope.clipped], sideways: st.sideways }));
  check('1 ' + label + ': it shows no sign-in box (nothing here takes a code any more)', !st.box && st.grid && st.bar, JSON.stringify([st.box, st.grid, st.bar]));
  await shot(page, 'live-gone-' + tag + '-2-after.png');
  // a second and a third refresh: the same, steadily (the page keeps asking for as long as it is left open)
  await page.evaluate(() => { tick(); });
  await page.waitForTimeout(500);
  await page.evaluate(() => { tick(); });
  await page.waitForTimeout(500);
  const st2 = await state(page);
  check('1 ' + label + ': and it stays so at every later refresh', st2.brand.text === WORDS_BRAND && st2.scope.text === WORDS_SCOPE && st2.tiles.every(t => t.v === '\u2014') && asked.filter(a => a === 'real:api_widget').length === 3, JSON.stringify([st2.brand.text, asked]));
  // ---- 2. the old page started again from a cache (a kiosk that restarts): it never had figures in this run
  first = false;
  await page.reload();
  await page.waitForFunction(() => /imeondolewa/.test((document.getElementById('brand') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
  const st3 = await state(page);
  check('2 ' + label + ': started again, the old page shows the same words and six dashes, and no box that would take a code', st3.brand && st3.brand.text === WORDS_BRAND && st3.scope.text === WORDS_SCOPE && st3.tiles.length === 6 && st3.tiles.every(t => t.v === '\u2014') && !st3.box, JSON.stringify([st3.brand && st3.brand.text, st3.box, st3.tiles.map(t => t.v)]));
  await ctx.close();
}

// ---- 3. the address itself
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push('fresh: ' + String(e)));
  const calls = [];
  page.on('request', r => { if (/\/api\/call\b/.test(r.url())) { try { calls.push(JSON.parse(r.postData() || '{}').fn); } catch (e) {} } });
  for (const p of ['/live', '/live.html', '/live?code=KON123']) {
    await page.goto(base + p);
    await page.waitForFunction(() => /\/call\b/.test(location.pathname), null, { timeout: 12000 }).catch(() => {});
    await page.waitForTimeout(500);
    const body = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
    check('3 ' + p + ' leads to the front door (HOPE Calls), and nothing of HOPE Live is drawn', /\/call$/.test(new URL(page.url()).pathname) && !/HOPE Live|Col leo|Col wiki/.test(body), page.url() + ' | ' + body.slice(0, 120));
  }
  check('3 the front door never asks the removed door', !calls.includes('api_widget'), JSON.stringify(calls));
  await shot(page, 'live-gone-3-front-door.png');
  // ---- 4. the manifest, and the door's one answer
  const out = await page.evaluate(async () => {
    const post = async args => { const r = await fetch('/api/call', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fn: 'api_widget', args }) }); return { status: r.status, body: await r.text() }; };
    const man = await fetch('/live.webmanifest');
    return { man: man.status, a: await post(['GMO111']), b: await post(['NOPE']), c: await post([]), d: await post(['KON123']) };
  });
  check('4 the kiosk manifest is not served', out.man === 404, String(out.man));
  check('4 the door answers a code, a team code, a wrong code and no code the same one thing, with no figure in it', out.a.status === 200 && out.a.body === out.b.body && out.b.body === out.c.body && out.c.body === out.d.body && /"gone":true/.test(out.a.body) && !/"pct"|"col"|A GMO|KONGOWE/.test(out.a.body), out.a.body.slice(0, 200));
  await ctx.close();
}

check('no page raised an error', errs.length === 0, errs.join(' | '));
await browser.close();
await new Promise(r => server.close(r));
console.warn = warn; console.error = cerr;
for (const n of ok) console.log('pass  ' + n);
for (const n of fail) console.log('FAIL  ' + n);
console.log(ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
