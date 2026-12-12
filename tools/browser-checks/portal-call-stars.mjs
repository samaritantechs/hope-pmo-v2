/* The 5-star widget, in the REAL public/app.html AND the REAL public/call.html, in a real browser.

     "the 5 star rating already have their setting that needs no pilot"
     "Between the 2 columns of (name and role+ teams) and (the blinking dot)"
     "Sidebar footer in system interface but on center of header in calls interface"
     "Leaders: existing weekly average. Officers: their portfolio calls vs the 300/day target"
                                                                  -- the owner, 12 December 2026

   What a unit test cannot say: that the stars actually render in both pages (not merely that
   the source text contains the right function), that null is really hidden rather than drawn
   as five grey stars, that the figure survives a reload of the portal page and a fresh boot of
   the call app, and that the widget sits where it was asked to sit without pushing the rest of
   the header or the sidebar footer out of shape.

   Outside test/ like the other browser checks (see portal-nav.mjs for why). To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-call-stars.mjs      # SHOT=/some/dir keeps pictures

   Exit code 0 = everything passed. */
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const APP = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');
const CALL = fs.readFileSync(path.join(ROOT, 'public/call.html'), 'utf8');
const BUILD = /var BUILD = '([^']+)'/.exec(APP)[1];
const CALL_BUILD = /var CALL_BUILD\s*=\s*'([^']+)'/.exec(CALL) ? /var CALL_BUILD\s*=\s*'([^']+)'/.exec(CALL)[1] : 'x';

const UI = { presentSeconds: 30, refreshSeconds: 600, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 };
const PEOPLE = {
  LEADER1: { name: 'MARK II', role: 'GMO', teams: null, teamCount: null, stars: 4, starsPct: 106.7 },
  ADMIN1: { name: 'ADMIN', role: 'ADMIN', teams: null, teamCount: null },          // stars: undefined -- the admin never gets a figure
  NOREAD1: { name: 'NOT MEASURED YET', role: 'GMO', teams: null, teamCount: null, stars: null, starsPct: null },
  TOPBAND1: { name: 'TOP BAND', role: 'MANAGER', teams: null, teamCount: null, stars: 5, starsPct: 150 },
};
const meAsks = [];
const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/' || u.pathname.startsWith('/app') || u.pathname === '/dashboard') {
    res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(APP); return;
  }
  if (u.pathname === '/call' || u.pathname === '/call.html') {
    res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(CALL); return;
  }
  if (u.pathname === '/api/me') {
    meAsks.push(u.search);
    const p = PEOPLE[u.searchParams.get('code')];
    res.writeHead(p ? 200 : 401, { 'Content-Type': 'application/json' });
    if (!p) { res.end(JSON.stringify({ ok: false, error: 'Invalid access code' })); return; }
    const { stars, starsPct, ...rest } = p;
    const body = { ...rest, tabs: ['dashboard'], build: BUILD, systemOpen: true, hopeLoanAvailable: false, can: {}, ui: UI };
    // the real route only ever answers this to the sign-in that asked (?zone=1) -- and never to the admin
    if (u.searchParams.get('zone') === '1' && p.role !== 'ADMIN') { body.stars = stars === undefined ? null : stars; body.starsPct = starsPct === undefined ? null : starsPct; }
    res.end(JSON.stringify(body)); return;
  }
  if (u.pathname === '/api/call') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', () => {
      let args = {}; try { args = JSON.parse(b).args || {}; } catch (e) {}
      const p = PEOPLE[args.code] || PEOPLE.LEADER1;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, name: p.name, role: p.role, team: 'ALPHA', leader: p.role !== 'ADMIN', leaderTeams: 'ALL',
        teams: ['ALPHA'], expdfLeader: true, expdfOwner: false, bikeView: false, build: BUILD, callBuild: CALL_BUILD, brand: 'HOPE',
        motto: '', logo: '', systemOpen: true, systemAdmin: false, watermark: 0, userId: 'u1', syncEverySec: 300, logoutEnabled: true,
        dataVersion: '1', offlinePack: false, locReport: false, today: {}, stars: p.stars === undefined ? null : p.stars }));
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
const BENIGN = /favicon|status of 404|ERR_FAILED|Failed to load resource/;

async function newPage(label) {
  const ctx = await browser.newContext({ deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  return { ctx, page };
}

/* ---------------- app.html: the sidebar footer ---------------- */
async function signedIn(code) {
  const { ctx, page } = await newPage('app:' + code);
  await page.goto(base + '/');
  await page.fill('#code', code);
  await page.click('#inBtn');
  await page.waitForSelector('#shell:not(.hide)', { timeout: 5000 });
  return { ctx, page };
}
const GOLD = /251,\s*191,\s*36|#fbbf24/i;
const starsState = page => page.evaluate(gold => {
  const el = document.getElementById('meStars');
  const stars = Array.prototype.slice.call(el.querySelectorAll('span'));
  return { hidden: el.classList.contains('hide'), filled: stars.filter(s => new RegExp(gold, 'i').test(s.style.color)).length,
    total: stars.length, title: el.title,
    // every star span sits on the SAME line -- .side .foot span{display:block} would otherwise
    // stack them one per row (caught live: the first render of this widget did exactly that)
    sameRow: stars.length < 2 || stars.every(s => Math.abs(s.getBoundingClientRect().top - stars[0].getBoundingClientRect().top) < 1) };
}, GOLD.source);

meAsks.length = 0;
let s = await signedIn('LEADER1');
check('the sign-in asks for the zone/stars flag', meAsks.length === 1 && /[?&]zone=1/.test(meAsks[0]), JSON.stringify(meAsks));
let st = await starsState(s.page);
check('a leader with a real figure shows 5 stars, 4 filled', !st.hidden && st.total === 5 && st.filled === 4, JSON.stringify(st));
check('the title names the percentage', /106\.7/.test(st.title), st.title);
check('the five stars sit on one row, not stacked by .side .foot span{display:block}', st.sameRow, JSON.stringify(st));
if (process.env.SHOT) await s.page.locator('.side .foot').screenshot({ path: path.join(process.env.SHOT, 'app-sidebar-leader.png') });
await s.ctx.close();

s = await signedIn('ADMIN1');
st = await starsState(s.page);
check('the admin never gets a figure: the widget is hidden outright, not five grey stars', st.hidden && st.total === 0, JSON.stringify(st));
await s.ctx.close();

s = await signedIn('NOREAD1');
st = await starsState(s.page);
check('"not measured yet" (stars: null) is hidden too, never a star count of zero', st.hidden, JSON.stringify(st));
await s.ctx.close();

s = await signedIn('TOPBAND1');
st = await starsState(s.page);
check('the top band (150%) is still only ever 5 stars, never a sixth', !st.hidden && st.filled === 5 && st.total === 5, JSON.stringify(st));
await s.ctx.close();

// the figure survives a reload (the stored-code sign-in asks for it the same way the typed one did)
s = await signedIn('LEADER1');
meAsks.length = 0;
await s.page.reload();
await s.page.waitForSelector('#shell:not(.hide)', { timeout: 5000 });
check('a reload (stored code) asks for the flag again', meAsks.length >= 1 && /[?&]zone=1/.test(meAsks[0]), JSON.stringify(meAsks));
st = await starsState(s.page);
check('and draws the same stars', !st.hidden && st.filled === 4, JSON.stringify(st));
await s.ctx.close();

// the widget sits inside the sidebar on a desk and on a phone, never pushing the footer wider than it is
const measure = page => page.evaluate(() => {
  const foot = document.querySelector('.side .foot'), stars = document.getElementById('meStars');
  const rf = foot.getBoundingClientRect(), rs = stars.getBoundingClientRect();
  return { inside: rs.left >= rf.left - 0.5 && rs.right <= rf.right + 0.5, footWidth: Math.round(rf.width) };
});
for (const vp of [{ width: 1280, height: 800 }, { width: 360, height: 740 }]) {
  const { ctx, page } = await newPage('app-measure');
  await page.setViewportSize(vp);
  await page.goto(base + '/');
  await page.fill('#code', 'LEADER1'); await page.click('#inBtn');
  await page.waitForSelector('#shell:not(.hide)', { timeout: 5000 });
  const m = await measure(page);
  check((vp.width > 1000 ? 'desk' : 'phone') + ': the stars stay inside the sidebar footer', m.inside, JSON.stringify(m));
  await ctx.close();
}

/* ---------------- call.html: the header ---------------- */
// The call app signs a DEVICE in (registered once on first use), not a code typed each time --
// re-implementing that whole registration flow just to reach enterApp() would test the flow,
// not the widget. enterApp() is the page's own, single entry point from boot() to the screen
// (see the real boot() above: "return enterApp(d)"); calling it directly with a hand-built
// answer is the same thing the server's real answer would trigger, one call earlier.
async function enterAppDirect(label, stars) {
  const { ctx, page } = await newPage('call-direct:' + label);
  await page.goto(base + '/call');
  await page.waitForFunction(() => typeof window.enterApp === 'function');
  await page.evaluate(st => window.enterApp({ ok: true, name: 'ASHA', role: 'GMO', team: 'ALPHA', leader: true, leaderTeams: 'ALL',
    teams: ['ALPHA'], expdfLeader: true, expdfOwner: false, bikeView: false, build: '', callBuild: '', brand: 'HOPE', motto: '', logo: '',
    systemOpen: true, systemAdmin: false, watermark: 0, userId: 'u1', syncEverySec: 300, logoutEnabled: true, dataVersion: '1',
    offlinePack: false, locReport: false, today: {}, stars: st }), stars);
  return { ctx, page };
}
const callStarsState = page => page.evaluate(() => {
  const el = document.getElementById('callStars');
  return { hidden: el.classList.contains('hide'), filled: Array.prototype.filter.call(el.querySelectorAll('span'),
    s => s.style.color.indexOf('251, 191, 36') >= 0 || s.style.color === '#fbbf24').length, total: el.querySelectorAll('span').length };
});

let c = await enterAppDirect('leader-4', 4);
let cst = await callStarsState(c.page);
check('call.html: a leader with a real figure shows 5 stars, 4 filled', !cst.hidden && cst.total === 5 && cst.filled === 4, JSON.stringify(cst));
if (process.env.SHOT) await c.page.locator('header.top').screenshot({ path: path.join(process.env.SHOT, 'call-header-leader.png') });
const headerBox = await c.page.evaluate(() => {
  const row = document.querySelector('header.top .row1'), stars = document.getElementById('callStars');
  const rr = row.getBoundingClientRect(), rs = stars.getBoundingClientRect();
  return { inside: rs.left >= rr.left - 0.5 && rs.right <= rr.right + 0.5, betweenWhoAndSync:
    rs.left >= document.getElementById('appTeam').getBoundingClientRect().right - 1
    && rs.right <= document.getElementById('syncPill').getBoundingClientRect().left + 1 };
});
check('call.html: the widget sits inside the header row, between the identity block and the sync pill', headerBox.inside && headerBox.betweenWhoAndSync, JSON.stringify(headerBox));
await c.ctx.close();

c = await enterAppDirect('null', null);
cst = await callStarsState(c.page);
check('call.html: null is hidden outright, never five grey stars', cst.hidden && cst.total === 0, JSON.stringify(cst));
await c.ctx.close();

c = await enterAppDirect('undefined', undefined);
cst = await callStarsState(c.page);
check('call.html: a lost phone / warm cache with no stars field at all is hidden the same way', cst.hidden && cst.total === 0, JSON.stringify(cst));
await c.ctx.close();

await browser.close();
srv.close();
check('no page errors', errs.length === 0, errs.slice(0, 5).join(' | '));
for (const o of ok) console.log('ok   ' + o);
for (const f of fail) console.log('FAIL ' + f);
console.log(ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
