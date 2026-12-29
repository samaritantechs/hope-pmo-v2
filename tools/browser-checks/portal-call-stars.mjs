/* The 5-star widget, in the REAL public/app.html AND the REAL public/call.html, in a real browser; and, for the phone, against the REAL call API
   (api/_lib/call-core.js) over the repository's own fake database.

     "the 5 star rating already have their setting that needs no pilot"
     "Between the 2 columns of (name and role+ teams) and (the blinking dot)"
     "Sidebar footer in system interface but on center of header in calls interface"
     "So the five stars are there but change color, filling and subtitle according to performance."
     "also kill the testing dot of hope loan before power button"                                  -- the owner, 12 December 2026
     "Wastani wa simu za maafisa performance should be against reached 5sec+ average of available ones of all portifolio not 300."
                                                                                                   -- the owner, 13 December 2026 (handbook Part 216)

   What a unit test cannot say: that the stars actually render in both pages in the level's own colour with the level's word under them, that null
   is really hidden rather than drawn as five grey stars, that the widget sits where it was asked to sit without pushing the header or the sidebar
   footer out of shape, that a tap on the phone opens a card that says in numbers what the stars were measured by, and that an officer's figure
   really is their own customers talked to against the average of the officers who are calling today, in every team.

     A. the portal's sidebar (a stand-in for /api/me): five stars filled to the level in the level's colour, the level's word, what was measured;
        five levels, five colours, five words; the admin and "not measured" hidden; inside the footer at a desk's and a phone's width;
     B. the phone's header (the page's own enterApp, handed an answer): the same five levels, the one-word subtitle, between the identity block and
        the sync pill, the header no taller than without them; the card a tap opens, for an officer (the average) and for a leader (the target),
        inside a 360-pixel screen, closed by a tap; null and an answer with no stars at all hidden; an answer from before the card existed still drawn;
     C. the HOPE Loan switch is gone from the phone's header;
     D2. the week's points under the stars (handbook Part 287; the owner, 22 Dec 2026: "At opening the star reating details - points update should show there
        too"): drawn under the stars on a tap, a leader's with a performance line, what is next with its bar, a failure said; on a small phone the card scrolls;
     D3. and a sync while the app stays open brings the new stars to the header, with no new start-up (handbook Part 319);
     D. the real call API: three officers of two teams and a leader ring customers; each officer's handset shows their own customers talked to
        against the average of the three (the leader's calls count for nobody's average), the leader's handset shows last week against target,
        and on a database where db/RUN-ME-103 has not been run an officer's handset shows no stars and works as before.

   Outside test/ like the other browser checks (see portal-nav.mjs for why). To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-call-stars.mjs      # SHOTS=/some/dir keeps pictures

   Exit code 0 = everything passed. Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { speaksSwahili } from './_phone-signed-in.mjs';
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const SHOTS = process.env.SHOTS || process.env.SHOT || '';
const APP = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');
const CALL = fs.readFileSync(path.join(ROOT, 'public/call.html'), 'utf8');
const BUILD = /var BUILD = '([^']+)'/.exec(APP)[1];
const CALL_BUILD = /var CALL_BUILD\s*=\s*'([^']+)'/.exec(CALL) ? /var CALL_BUILD\s*=\s*'([^']+)'/.exec(CALL)[1] : 'x';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { CALL_REPORT_RPC, OFFICERS_REACH_RPC, CALL_BOARD_RPC } = await import(path.join(ROOT, 'test/snapshot-totals-rpc.mjs'));
const { callApi } = await import(path.join(ROOT, 'api/_lib/call-core.js'));
const { weekMondayKey, addDaysKey } = await import(path.join(ROOT, 'api/_lib/time.js'));
const NOW = Date.now();
const dayKey = ms => new Date(ms + 3 * 3600 * 1000).toISOString().slice(0, 10);
const TODAY = dayKey(NOW), T1 = NOW - 20 * 60000;
const NEAR_MIDNIGHT = dayKey(T1) !== TODAY;                       // section D needs calls that fall on today in East Africa

/* The five levels as the two pages are to draw them: read out of each page in the browser and compared with this, so that a colour or a word changed
   in one page and not the other fails here by name. */
const LEVELS = [null, ['#F87171', 'Chini sana', 'Very low'], ['#FB923C', 'Chini', 'Low'], ['#FBBF24', 'Wastani', 'Fair'], ['#A3E635', 'Nzuri', 'Good'], ['#4ADE80', 'Bora', 'Excellent']];
const rgb = hex => 'rgb(' + [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ') + ')';

const UI = { presentSeconds: 30, refreshSeconds: 600, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 };
const PEOPLE = {
  LEADER1: { name: 'MARK II', role: 'GMO', teams: null, teamCount: null, stars: 4, starsPct: 106.7 },
  ADMIN1: { name: 'ADMIN', role: 'ADMIN', teams: null, teamCount: null },          // stars: undefined -- the admin never gets a figure
  NOREAD1: { name: 'NOT MEASURED YET', role: 'GMO', teams: null, teamCount: null, stars: null, starsPct: null },
  TOPBAND1: { name: 'TOP BAND', role: 'MANAGER', teams: null, teamCount: null, stars: 5, starsPct: 150 },
};
/* ---- section D's two books: the same people and calls, with and without the database function of db/RUN-ME-103 ---- */
const LASTWEEK = addDaysKey(weekMondayKey(NOW), -7);
function book(withFn) {
  const cust = (ref, team, c, g) => ({ ref, full_name: 'MTEJA ' + ref, contact: c, guarantor_name: 'MDHAMINI ' + ref, guarantor_contact: g, team, payment_expected: 1000, arrears: 0,
    todays_status: 'UNPAID', due_summary: '2/6', snapshot_type: 'today', snapshot_date: TODAY, upload_batch: 'b1', created_at: TODAY + 'T03:00:00Z' });
  const perf = (team, metric, value) => ({ period: 'week', period_start: LASTWEEK, scope: 'team', name: team, metric, value, basis: 100 });
  return fakeDb({
    teams: [{ team: 'KONGOWE', opm: null, recovery: null, gmo: null, manager: 'ASHA JUMA', credit: null, expected: null, bike: null, team_code: 'KON123' },
      { team: 'MBAGALA', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'MBA456' }],
    access_codes: [{ code: 'LEAD1', name: 'ASHA JUMA', role: 'MANAGER', teams: ['KONGOWE'], tabs: [] }],
    settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'POINTS_LADDERS', value: JSON.stringify({ '*': [{ level: 'BRONZE', min: 10, bonus: 1000 }] }) }],
    repayment_snapshots: [cust('111', 'KONGOWE', '0712000001', '0713000001'), cust('112', 'KONGOWE', '0712000002', '0713000002'), cust('113', 'KONGOWE', '0712000003', '0713000003'),
      cust('114', 'KONGOWE', '0712000004', '0713000004'), cust('211', 'MBAGALA', '0722000001', '0723000001'), cust('212', 'MBAGALA', '0722000002', '0723000002')],
    defaulter_snapshots: [], followup_comments: [], followup_status: [], loans: [], call_users: [], call_logs: [], received_payments: [], complaints: [], customer_locations: [],
    // last full week of the leader's team: 80, 95 and 110 of 100 -- an average of 95% of target
    performance_records: [perf('KONGOWE', 'sales', 80), perf('KONGOWE', 'collection', 95), perf('KONGOWE', 'recovery', 110)],
    staff_registry: [{ id: 'ST01/2026', name: 'JUMA ISSA', phone: '0712999991', status: 'Active' }, { id: 'ST02/2026', name: 'NEEMA PAUL', phone: '0712999992', status: 'Active' },
      { id: 'ST03/2026', name: 'ALI OMAR', phone: '0712999993', status: 'Active' }],
  }, { rpc: withFn ? { ...CALL_REPORT_RPC, ...OFFICERS_REACH_RPC, ...CALL_BOARD_RPC } : { ...CALL_REPORT_RPC, ...CALL_BOARD_RPC } });
}
async function fill(db) {
  await callApi(db, 'api_callRegister', ['dA', '', '', '', '0712999991', 'KON123', 'ST01/2026'], NOW);
  await callApi(db, 'api_callRegister', ['dB', '', '', '', '0712999992', 'KON123', 'ST02/2026'], NOW);
  await callApi(db, 'api_callRegister', ['dC', '', '', '', '0712999993', 'MBA456', 'ST03/2026'], NOW);
  await callApi(db, 'api_callRegister', ['dL', '', '', 'LEAD1', '0788111222'], NOW);
  const out = (num, dur, i) => ({ ts: T1 + i * 1000, dur, dir: 'out', num });
  // JUMA talks to three customers (one of them rung twice); NEEMA to one, and rings another who does not answer; ALI, of the other team, to two
  await callApi(db, 'api_callSync', ['dA', [out('0712000001', 30, 1), out('0712000001', 40, 2), out('0712000002', 25, 3), out('0712000003', 9, 4)]], NOW);
  await callApi(db, 'api_callSync', ['dB', [out('0712000004', 20, 5), out('0712000001', 2, 6)]], NOW);
  await callApi(db, 'api_callSync', ['dC', [out('0722000001', 15, 7), out('0722000002', 60, 8)]], NOW);
  // the leader talks to four customers of her team: a leader's calls are in nobody's average
  await callApi(db, 'api_callSync', ['dL', [out('0712000001', 50, 9), out('0712000002', 50, 10), out('0712000003', 50, 11), out('0712000004', 50, 12)]], NOW);
  return db;
}
const warn = console.warn; console.warn = () => {};
const DB_WITH = NEAR_MIDNIGHT ? null : await fill(book(true)), DB_WITHOUT = NEAR_MIDNIGHT ? null : await fill(book(false));
let REAL = null;                                                  // null = the stand-in answers /api/call; a book = the real call API over it

const meAsks = [];
/* What the stand-in answers for the points under the stars (api_callMyPoints): set by each check before it taps. */
let POINTS = null;
const POINTS_LEADER = { ok: true, weekOf: '2026-12-21', total: 171, parts: { calls: 1, performance: 170, checklist: null, followup: 0 }, level: 'GOLD', locked: [],
  next: { level: 'TITANIUM', min: 200, gap: 29, need: { source: 'checklist', min: 20 } }, leader: true, states: { calls: 'live' },
  perf: { sales: 88, collection: 97, recovery: 91, pct: 92, stars: 3 }, perfAt: '2026-12-22T06:00:00.000Z', last: { weekOf: '2026-12-14', total: 140, level: 'SILVER', open: true } };
const POINTS_OFFICER = { ...POINTS_LEADER, total: 23, parts: { calls: 3, performance: null, checklist: 10, followup: 10 }, level: 'BRONZE', next: { level: 'SILVER', min: 100, gap: 77, need: null }, leader: false,
  perf: null, perfAt: null, last: { weekOf: '2026-12-14', total: 40, level: 'BRONZE', open: true },
  reach: { now: { stars: 5, pct: 167, own: 30, avg: 18, n: 12 }, last: { stars: 3, pct: 89, own: 16, avg: 18, n: 12 } } };
/* before the first level: no level held, BRONZE ahead (handbook Part 302: "On stars you just showed low without name of the level") */
const POINTS_NOT_YET = { ...POINTS_OFFICER, total: 7, parts: { calls: 3, performance: null, checklist: 4, followup: null }, level: null, next: { level: 'BRONZE', min: 20, gap: 13, need: null } };
const askedPoints = [];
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
    req.on('end', async () => {
      let parsed = {}; try { parsed = JSON.parse(b || '{}'); } catch (e) {}
      res.writeHead(200, { 'Content-Type': 'application/json' });
      if (REAL) {
        let out;
        try { out = await callApi(REAL, parsed.fn, parsed.args || [], NOW); } catch (e) { out = { ok: false, error: String((e && e.message) || e) }; }
        res.end(JSON.stringify(out == null ? { ok: true } : out)); return;
      }
      if (parsed.fn === 'api_callMyPoints') { askedPoints.push(parsed.args); res.end(JSON.stringify(POINTS || { ok: false, error: 'x' })); return; }
      const p = PEOPLE.LEADER1;
      res.end(JSON.stringify({ ok: true, name: p.name, role: p.role, team: 'ALPHA', leader: true, leaderTeams: 'ALL',
        teams: ['ALPHA'], expdfLeader: true, expdfOwner: false, bikeView: false, build: BUILD, callBuild: CALL_BUILD, brand: 'HOPE',
        motto: '', logo: '', systemOpen: true, systemAdmin: false, watermark: 0, userId: 'u1', syncEverySec: 300, logoutEnabled: true,
        dataVersion: '1', offlinePack: false, locReport: false, today: {}, stars: p.stars, starsPct: p.starsPct, starsBasis: 'week' }));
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
const BENIGN = /favicon|status of 404|ERR_FAILED|Failed to load resource|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js/i;
const keep = async (target, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await target.screenshot({ path: path.join(SHOTS, name) }); } };

async function newPage(label, viewport, init) {
  const ctx = await browser.newContext({ deviceScaleFactor: 2, ...(viewport ? { viewport } : {}) });
  if (init) await ctx.addInitScript(init.fn, init.arg);
  if (/^(call-direct|real):/.test(label)) await speaksSwahili(ctx);   // the phone's pages read in Swahili here; the portal's own open in English
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  return { ctx, page };
}

try {
/* ---------------- A. app.html: the sidebar footer ---------------- */
async function signedIn(code, viewport) {
  const { ctx, page } = await newPage('app:' + code, viewport);
  await page.goto(base + '/');
  await page.fill('#code', code);
  await page.click('#inBtn');
  await page.waitForSelector('#shell:not(.hide)', { timeout: 5000 });
  return { ctx, page };
}
const starsState = page => page.evaluate(() => {
  const el = document.getElementById('meStars');
  const stars = Array.prototype.slice.call(el.querySelectorAll('.ms-st span'));
  const sub = el.querySelector('.ms-sub'), what = el.querySelector('.ms-what');
  const foot = document.querySelector('.side .foot').getBoundingClientRect(), me = el.getBoundingClientRect();
  return { hidden: el.classList.contains('hide'), colors: stars.map(s => s.style.color), total: stars.length, title: el.title, kids: el.children.length,
    sub: sub ? sub.textContent : '', subColor: sub ? sub.style.color : '', what: what ? what.textContent : '',
    // every star sits on the SAME line -- .side .foot span{display:block} would otherwise stack them one a row (caught live at the first build)
    sameRow: stars.length < 2 || stars.every(s => Math.abs(s.getBoundingClientRect().top - stars[0].getBoundingClientRect().top) < 1),
    inside: me.left >= foot.left - 0.5 && me.right <= foot.right + 0.5,
    wide: [sub, what].filter(Boolean).every(e => e.scrollWidth <= e.clientWidth + 1) };
});
const filledOf = (st, n) => st.colors.filter(c => c === rgb(LEVELS[n][0])).length;

meAsks.length = 0;
let s = await signedIn('LEADER1');
check('A the sign-in asks for the zone/stars flag', meAsks.length === 1 && /[?&]zone=1/.test(meAsks[0]), JSON.stringify(meAsks));
let st = await starsState(s.page);
check('A a leader at level 4 shows five stars, four of them filled in the level\'s own colour (lime), the fifth faint', !st.hidden && st.total === 5 && filledOf(st, 4) === 4 && st.colors[4] !== rgb(LEVELS[4][0]), JSON.stringify(st.colors));
check('A the level\'s word is under the stars in the same colour, in both languages', st.sub === 'Nzuri / Good' && st.subColor === rgb(LEVELS[4][0]), JSON.stringify([st.sub, st.subColor]));
check('A and under it what was measured: last week against target, with the figure', st.what === '106.7% ya malengo, wiki iliyopita / of target, last week', st.what);
check('A the title says it in a sentence, with the percentage', /106\.7%/.test(st.title) && /Last week your teams reached/.test(st.title), st.title);
check('A the five stars sit on one row, not stacked by .side .foot span{display:block}', st.sameRow, JSON.stringify(st));
await keep(s.page.locator('.side .foot'), 'app-sidebar-leader.png');
// five levels, five colours, five words -- drawn by the page's own paint function, compared with the table at the top of this check
const five = await s.page.evaluate(() => [1, 2, 3, 4, 5].map(n => {
  window.starsPaint_({ stars: n, starsPct: n * 30 });
  const el = document.getElementById('meStars'), stars = Array.prototype.slice.call(el.querySelectorAll('.ms-st span'));
  return { n, colors: stars.map(x => x.style.color), sub: el.querySelector('.ms-sub').textContent, subColor: el.querySelector('.ms-sub').style.color };
}));
check('A each of the five levels fills its own number of stars in its own colour and says its own word', five.length === 5 && five.every(f =>
  f.colors.filter(c => c === rgb(LEVELS[f.n][0])).length === f.n && f.colors.length === 5 && f.sub === LEVELS[f.n][1] + ' / ' + LEVELS[f.n][2] && f.subColor === rgb(LEVELS[f.n][0]))
  && new Set(five.map(f => f.subColor)).size === 5, JSON.stringify(five.map(f => [f.n, f.sub, f.subColor])));
const odd = await s.page.evaluate(() => [0, 6, 2.5, 'x'].map(n => { window.starsPaint_({ stars: n, starsPct: 50 }); return document.getElementById('meStars').classList.contains('hide'); }));
check('A a level that is not one of the five draws nothing', odd.every(Boolean), JSON.stringify(odd));
await s.ctx.close();

s = await signedIn('ADMIN1');
st = await starsState(s.page);
check('A the admin never gets a figure: the widget is hidden outright, not five grey stars', st.hidden && st.kids === 0, JSON.stringify(st));
await s.ctx.close();

s = await signedIn('NOREAD1');
st = await starsState(s.page);
check('A "not measured yet" (stars: null) is hidden too, never a star count of zero', st.hidden && st.kids === 0, JSON.stringify(st));
await s.ctx.close();

s = await signedIn('TOPBAND1');
st = await starsState(s.page);
check('A the top band (150%) is five stars in green, never a sixth, and says Bora / Excellent', !st.hidden && filledOf(st, 5) === 5 && st.total === 5 && st.sub === 'Bora / Excellent', JSON.stringify(st));
await s.ctx.close();

// the figure survives a reload (the stored-code sign-in asks for it the same way the typed one did)
s = await signedIn('LEADER1');
meAsks.length = 0;
await s.page.reload();
await s.page.waitForSelector('#shell:not(.hide)', { timeout: 5000 });
check('A a reload (stored code) asks for the flag again', meAsks.length >= 1 && /[?&]zone=1/.test(meAsks[0]), JSON.stringify(meAsks));
st = await starsState(s.page);
check('A and draws the same stars', !st.hidden && filledOf(st, 4) === 4 && st.sub === 'Nzuri / Good', JSON.stringify(st));
await s.ctx.close();

// the widget sits inside the sidebar on a desk and on a phone, never pushing the footer wider than it is, and its two lines are not cut
for (const vp of [{ width: 1280, height: 800 }, { width: 360, height: 740 }]) {
  const x = await signedIn('LEADER1', vp);
  if (vp.width < 1000) await x.page.evaluate(() => { const b = document.querySelector('.side'); if (b) b.classList.add('open'); });
  const m = await starsState(x.page);
  check('A ' + (vp.width > 1000 ? 'desk' : 'phone') + ': the stars and their two lines stay inside the sidebar footer', m.inside && m.sameRow, JSON.stringify([m.inside, m.sameRow]));
  await x.ctx.close();
}

/* ---------------- B. call.html: the header ---------------- */
// The call app signs a DEVICE in (registered once on first use), not a code typed each time. enterApp() is the page's own, single entry point from
// boot() to the screen; calling it directly with a hand-built answer is the same thing the server's real answer would trigger, one call earlier.
// (Section D goes through the real boot and the real API.)
const BOOT = { ok: true, name: 'ASHA', role: 'GMO', team: 'ALPHA', leader: true, leaderTeams: 'ALL', teams: ['ALPHA'], expdfLeader: true, expdfOwner: false, bikeView: false, build: '',
  callBuild: '', brand: 'HOPE', motto: '', logo: '', systemOpen: true, systemAdmin: false, watermark: 0, userId: 'u1', syncEverySec: 300, logoutEnabled: true, dataVersion: '1',
  offlinePack: false, locReport: false, today: {} };
async function enterAppDirect(label, extra, width) {
  const { ctx, page } = await newPage('call-direct:' + label, { width: width || 390, height: 780 });
  await page.goto(base + '/call');
  await page.waitForFunction(() => typeof window.enterApp === 'function');
  await page.evaluate(d => window.enterApp(d), { ...BOOT, ...extra });
  return { ctx, page };
}
const callStarsState = page => page.evaluate(() => {
  const el = document.getElementById('callStars'), row = el.parentElement.getBoundingClientRect(), me = el.getBoundingClientRect();
  const stars = Array.prototype.slice.call(el.querySelectorAll('.st span')), sub = el.querySelector('.sub'), inner = el.querySelector('.in');
  const who = document.querySelector('header.top .who').getBoundingClientRect(), pill = document.getElementById('syncPill').getBoundingClientRect();
  const head = document.querySelector('header.top').getBoundingClientRect(), badge = inner ? inner.getBoundingClientRect() : me, find = document.getElementById('listQ');
  const st = el.querySelector('.st'), stBox = st ? st.getBoundingClientRect() : null, subBox = sub ? sub.getBoundingClientRect() : null;
  return { hidden: el.classList.contains('hide'), colors: stars.map(x => x.style.color), total: stars.length, kids: el.children.length, sub: sub ? sub.textContent : '', subColor: sub ? sub.style.color : '',
    inside: me.left >= row.left - 0.5 && me.right <= row.right + 0.5 && me.top >= row.top - 0.5 && me.bottom <= row.bottom + 0.5,
    // in the row, between the identity block and the sync pill (a wide screen)
    between: badge.left >= who.right - 1 && badge.right <= pill.left + 1 && badge.top < pill.bottom && badge.bottom > pill.top,
    // on a line of its own: under the identity block and the icons, centred in the header, above the search box (a phone)
    ownLine: badge.top >= Math.max(who.bottom, pill.bottom) - 1 && Math.abs((badge.left + badge.right) / 2 - (head.left + head.right) / 2) <= 2 && (!find || badge.bottom <= find.getBoundingClientRect().top),
    // the word stands beside the stars (a phone) or under them (a wide screen)
    wordBeside: !!stBox && !!subBox && subBox.left >= stBox.right - 1 && Math.abs((subBox.top + subBox.bottom) / 2 - (stBox.top + stBox.bottom) / 2) <= 3,
    wordUnder: !!stBox && !!subBox && subBox.top >= stBox.bottom - 1,
    whoW: Math.round(who.width), rowH: Math.round(row.height), headH: Math.round(head.height), tappable: typeof el.onclick === 'function' };
});
const cardState = page => page.evaluate(() => {
  const bg = document.getElementById('starsPop'), card = bg.querySelector('.sp-card');
  if (bg.classList.contains('hide') || !card) return { open: false, html: bg.innerHTML };
  const b = card.getBoundingClientRect(), bar = card.querySelector('.sp-bar'), fill = bar ? bar.querySelector('i') : null, mark = bar ? bar.querySelector('b') : null;
  const txt = e => (e ? e.textContent : '').replace(/\s+/g, ' ').trim();
  // "Is like in the dark show the progress in all aspects to that average in that card" -- the owner, 13 Dec 2026 (addendum 2)
  const aspects = Array.prototype.map.call(card.querySelectorAll('.sp-aspect'), el => {
    const abar = el.querySelector('.ab'), afill = abar ? abar.querySelector('i') : null, amark = abar ? abar.querySelector('em') : null;
    const rect = el.getBoundingClientRect();
    const ghost = el.querySelector('.sp-ghost s');
    return { label: txt(el.querySelector('.al span')), pct: txt(el.querySelector('.al b, .al small')), last: txt(el.querySelector('.al b + small')), ghost: ghost ? ghost.style.width : '', fill: afill ? afill.style.width : '', mark: amark ? amark.style.left : '',
      colour: afill ? afill.style.backgroundColor : '', inside: rect.left >= 0 && rect.right <= window.innerWidth + 0.5 };
  });
  const top = card.querySelector('.sp-stars') ? card.querySelectorAll('.sp-stars span') : card.querySelectorAll('#spWkLast .sp-wk-s span');
  return { open: true, level: txt(card.querySelector('.sp-level') || card.querySelector('#spWkLast .sp-wk-w')), lvl: txt(card.querySelector('#spLvl')), lines: Array.prototype.map.call(card.querySelectorAll('.sp-l'), txt).filter(Boolean), stars: top.length,
    starColors: Array.prototype.map.call(top, x => x.style.color),
    weeks: Array.prototype.map.call(card.querySelectorAll('.sp-wk'), txt), lvlLast: txt(card.querySelector('#spLvlLast')), nowStars: card.querySelectorAll('#spWkStars .sp-wk-s span').length,
    ghost: card.querySelector('.sp-bar + .sp-ghost s') ? card.querySelector('.sp-bar + .sp-ghost s').style.width : '', ptGhost: card.querySelector('.sp-pbar + .sp-ghost s') ? card.querySelector('.sp-pbar + .sp-ghost s').style.width : '',
    fill: fill ? fill.style.width : '', mark: mark ? mark.style.left : '', markLbl: txt(card.querySelector('.sp-mark')), foot: txt(card.querySelector('.sp-foot')),
    aspects, aspectsBlock: !!card.querySelector('.sp-aspects'),
    pts: txt(card.querySelector('.sp-pts')), ptRows: Array.prototype.map.call(card.querySelectorAll('.sp-pt'), txt),
    ptBar: card.querySelector('.sp-pbar i') ? card.querySelector('.sp-pbar i').style.width : '',
    ptCut: Array.prototype.filter.call(card.querySelectorAll('.sp-pl, .sp-pt, .sp-pts-t, .sp-pts-h'), e => e.scrollWidth > e.clientWidth + 1).length,
    scrolls: bg.scrollHeight > bg.clientHeight + 1, top: Math.round(b.top), height: Math.round(b.height),
    inside: b.left >= 0 && b.right <= window.innerWidth + 0.5 && b.top >= 0 && b.bottom <= window.innerHeight + 0.5, wide: b.left >= 0 && b.right <= window.innerWidth + 0.5,
    cut: Array.prototype.filter.call(card.querySelectorAll('.sp-l, .sp-level, .sp-lvl, .sp-mark, .sp-aspect .al, .sp-wk, .sp-wk-h, .sp-wk-w, .sp-wk-p, .sp-wk-pts'), e => e.scrollWidth > e.clientWidth + 1).length };
});

let c = await enterAppDirect('none', { stars: null });
const bare = await callStarsState(c.page);
check('B null is hidden outright, never five grey stars, and a tap does nothing', bare.hidden && bare.kids === 0 && !bare.tappable, JSON.stringify(bare));
await c.ctx.close();
c = await enterAppDirect('undefined', {});
let cst = await callStarsState(c.page);
check('B a lost phone, or a warm answer with no stars field at all, is hidden the same way', cst.hidden && cst.kids === 0, JSON.stringify(cst));
await c.ctx.close();

for (const width of [390, 360]) {
  // the same officer's header with no stars, at this width: what the header's height is to be compared with
  c = await enterAppDirect('officer-bare-' + width, { leader: false, role: 'Officer', leaderTeams: '', stars: null }, width);
  const plain = await callStarsState(c.page);
  await c.ctx.close();
  c = await enterAppDirect('officer-' + width, { leader: false, role: 'Officer', leaderTeams: '', stars: 4, starsPct: 104, starsBasis: 'avg', starsOwn: 26, starsAvg: 25, starsN: 12 }, width);
  cst = await callStarsState(c.page);
  const P = 'B ' + width + ' px: ';
  check(P + 'level 4: five stars, four filled in the level\'s colour, and the level\'s one word under them in that colour', !cst.hidden && cst.total === 5
    && cst.colors.filter(x => x === rgb(LEVELS[4][0])).length === 4 && cst.sub === 'Nzuri' && cst.subColor === rgb(LEVELS[4][0]), JSON.stringify(cst));
  check(P + 'on a phone the stars stand on a line of their own, centred in the header between the name row and the search box, the word beside them', cst.inside && cst.ownLine && cst.wordBeside && !cst.between, JSON.stringify(cst));
  check(P + 'so the name keeps the room it has without them: the identity block is exactly as wide', cst.whoW === plain.whoW && cst.whoW >= 110, JSON.stringify([cst.whoW, plain.whoW]));
  check(P + 'and the line costs the header at most 30 pixels', cst.headH > plain.headH && cst.headH - plain.headH <= 30, JSON.stringify([cst.headH, plain.headH]));
  await keep(c.page.locator('header.top'), 'call-header-officer-' + width + '.png');
  await c.page.click('#callStars');
  await c.page.waitForTimeout(150);
  const card = await cardState(c.page);
  check(P + 'a tap opens a card that names the level in the language chosen, with the five stars', card.open && card.level === 'Nzuri' && card.stars === 5, JSON.stringify(card));
  check(P + 'and says the three numbers: the officer\'s own customers, the average of the officers calling today, and the percentage', card.open && card.lines.length === 3
    && card.lines[0] === 'Leo umeongea na wateja 26'
    && card.lines[1] === 'Wastani wa maafisa 12 wanaopiga leo: 25'
    && card.lines[2] === 'Uko 104% ya wastani', JSON.stringify(card.lines));
  check(P + 'the bar is filled to the percentage with the average marked at its middle', card.open && parseFloat(card.fill) === 52 && parseFloat(card.mark) === 50 && card.markLbl === 'wastani', JSON.stringify([card.fill, card.mark, card.markLbl]));
  check(P + 'the card is inside the screen and none of its lines is cut', card.open && card.inside && card.cut === 0, JSON.stringify([card.inside, card.cut]));
  await keep(c.page, 'call-stars-card-officer-' + width + '.png');
  await c.page.mouse.click(width / 2, 700);
  await c.page.waitForTimeout(150);
  const shut = await cardState(c.page);
  check(P + 'a tap anywhere closes it and leaves nothing behind', !shut.open && shut.html === '', JSON.stringify(shut));
  await c.ctx.close();
}
c = await enterAppDirect('leader', { stars: 3, starsPct: 87.5, starsBasis: 'week' });
cst = await callStarsState(c.page);
check('B a leader at level 3: three stars in amber and the word Wastani', !cst.hidden && cst.colors.filter(x => x === rgb(LEVELS[3][0])).length === 3 && cst.sub === 'Wastani', JSON.stringify(cst));
// a wide screen (a tablet, a browser): in the row, between the identity block and the sync pill, the word under the stars, the header no taller
{
  const w0 = await enterAppDirect('wide-bare', { stars: null }, 720), p0 = await callStarsState(w0.page);
  await w0.ctx.close();
  const w1 = await enterAppDirect('wide', { stars: 3, starsPct: 87.5, starsBasis: 'week' }, 720), p1 = await callStarsState(w1.page);
  check('B from 480 px up the stars sit in the row between the identity block and the sync pill, the word under them, and the header is no taller', !p1.hidden && p1.between && !p1.ownLine && p1.wordUnder && p1.headH === p0.headH, JSON.stringify([p1, p0.headH]));
  await keep(w1.page.locator('header.top'), 'call-header-wide.png');
  await w1.ctx.close();
}
await c.page.click('#callStars');
await c.page.waitForTimeout(150);
let card = await cardState(c.page);
check('B a leader\'s card says last week against target: in its own box, and as a thin shadow under this week\'s bar, the target marked', card.open && card.level === 'Wastani' && card.stars === 5
  && card.lines[0] === 'Wiki iliyopita timu zako zilifikia 87.5% ya malengo'
  && card.fill === '' && parseFloat(card.ghost) === 58.3 && parseFloat(card.mark) === 66.7 && card.markLbl === 'lengo'
  && card.weeks.length === 2 && /^Wiki iliyopita/.test(card.weeks[0]) && /^Wiki hii/.test(card.weeks[1]), JSON.stringify(card));
check('B with no three figures sent at all (an older cached answer) there is no aspects block -- never a half-built card', !card.aspectsBlock, JSON.stringify(card.aspects));
await keep(c.page, 'call-stars-card-leader.png');
await c.ctx.close();
// "Is like in the dark show the progress in all aspects to that average in that card" -- the owner, 13 Dec 2026 (addendum 2)
for (const width of [390, 360]) {
  const d = await enterAppDirect('leader-aspects-' + width, { stars: 3, starsPct: 87.5, starsBasis: 'week', starsSales: 80, starsCollection: 95.5, starsRecovery: null }, width);
  POINTS = { ...POINTS_LEADER, perf: { sales: 88, collection: 97, recovery: null, pct: 92.5, stars: 3 } };
  await d.page.click('#callStars');
  await d.page.waitForTimeout(300);
  const dc = await cardState(d.page);
  const P = 'B ' + width + ' px: ';
  check(P + 'the average\'s own card now also says the three aspects it is made of', dc.open && dc.aspectsBlock && dc.aspects.length === 3, JSON.stringify(dc.aspects));
  check(P + 'sales and collection each this week in the level\'s own colour over last week\'s shadow, with both percentages said', dc.aspects[0].label === 'Mauzo' && dc.aspects[0].pct === '88%' && parseFloat(dc.aspects[0].fill) === 58.7
    && parseFloat(dc.aspects[0].ghost) === 53.3 && dc.aspects[0].last === '\u00b7 wiki iliyopita 80%'
    && dc.aspects[1].label === 'Makusanyo' && dc.aspects[1].pct === '97%' && parseFloat(dc.aspects[1].ghost) === 63.7 && dc.aspects[0].colour === dc.aspects[1].colour, JSON.stringify(dc.aspects));
  check(P + 'recovery, never stored in either week, says so and has no bar and no shadow', dc.aspects[2].label === 'Marejesho' && dc.aspects[2].pct === 'haijapimwa' && dc.aspects[2].fill === '' && dc.aspects[2].ghost === '', JSON.stringify(dc.aspects[2]));
  check(P + 'this week\'s stars stand in this week\'s box, last week\'s in last week\'s', dc.nowStars === 5 && /92\.5%/.test(dc.weeks[1]) && /87\.5%/.test(dc.weeks[0]), JSON.stringify(dc.weeks));
  check(P + 'the card is as wide as the screen allows, scrolls when it is taller (Part 368), and nothing in it, the three aspects included, is cut', dc.wide && (dc.inside || dc.scrolls) && dc.cut === 0 && dc.aspects.every(a => a.inside), JSON.stringify([dc.wide, dc.inside, dc.scrolls, dc.cut]));
  await keep(d.page, 'call-stars-card-leader-aspects-' + width + '.png');
  await d.ctx.close();
}
POINTS = null;
c = await enterAppDirect('leader-after-aspects', { stars: 3, starsPct: 87.5, starsBasis: 'week' });
// the five levels on the phone: the same colours and words as the portal's
const five2 = await c.page.evaluate(async () => { const out = []; for (const n of [1, 2, 3, 4, 5]) {
  window.callStarsPaint_({ stars: n, starsPct: 50, starsBasis: 'week' });
  await new Promise(r => setTimeout(r, 40));                        // the word follows the switch a moment after it is painted
  const el = document.getElementById('callStars'), stars = Array.prototype.slice.call(el.querySelectorAll('.st span'));
  out.push({ n, colors: stars.map(x => x.style.color), sub: el.querySelector('.sub').textContent, subColor: el.querySelector('.sub').style.color, en: window.STAR_LEVELS_[n].en });
} return out; });
check('B each of the five levels fills its own number of stars in its own colour and says its own word, the same five as the portal', five2.every(f =>
  f.colors.filter(x => x === rgb(LEVELS[f.n][0])).length === f.n && f.sub === LEVELS[f.n][1] && f.en === LEVELS[f.n][2] && f.subColor === rgb(LEVELS[f.n][0])), JSON.stringify(five2.map(f => [f.n, f.sub, f.subColor])));
await c.ctx.close();
// an answer kept by a handset from before the card existed: stars and no basis -- drawn, and the card says the level alone
c = await enterAppDirect('old-answer', { stars: 2 });
cst = await callStarsState(c.page);
await c.page.click('#callStars');
await c.page.waitForTimeout(150);
card = await cardState(c.page);
check('B an answer from before the card existed (stars and nothing else) is still drawn, and its card says the level alone', !cst.hidden && cst.sub === 'Chini' && card.open && card.level === 'Chini' && card.lines.length === 0 && card.fill === '', JSON.stringify([cst.sub, card]));

// the stars of the two week boxes (how many are filled), their words, and this week's lane for an officer
const weekStars = page => page.evaluate(() => {
  const bg = document.getElementById('starsPop');
  const lit = id => Array.prototype.filter.call(bg.querySelectorAll('#' + id + ' .sp-wk-s span'), x => x.style.color && x.style.color !== 'rgb(226, 232, 240)').length;
  const lane = document.getElementById('spWeek'), ghost = lane && lane.querySelector('.sp-ghost s'), fill = lane && lane.querySelector('.ab i');
  return { last: lit('spWkLast'), now: lit('spWkStars'), text: ['spWkLast', 'spWkStars', 'spWeek'].map(id => (document.getElementById(id) || {}).textContent || '').map(t => t.replace(/\s+/g, ' ').trim()),
    fill: fill ? fill.style.width : '', ghost: ghost ? ghost.style.width : '', cut: Array.prototype.filter.call(bg.querySelectorAll('.sp-wk-n, #spWeek .al'), e => e.scrollWidth > e.clientWidth + 1).length };
});

/* ---------------- D2. the week's points under the stars ---------------- */
for (const [width, height] of [[390, 780], [360, 640]]) {
  for (const [who, extra, answer] of [['officer', { leader: false, role: 'Officer', leaderTeams: '', stars: 4, starsPct: 104, starsBasis: 'avg', starsOwn: 26, starsAvg: 25, starsN: 12 }, POINTS_OFFICER],
    ['leader', { stars: 3, starsPct: 87.5, starsBasis: 'week', starsSales: 80, starsCollection: 95.5, starsRecovery: 87 }, POINTS_LEADER]]) {
    const x = await enterAppDirect('points-' + who + '-' + width, extra, width);
    await x.page.setViewportSize({ width, height });
    POINTS = answer; const before = askedPoints.length;
    await x.page.click('#callStars');
    await x.page.waitForTimeout(300);
    const k = await cardState(x.page);
    const P = 'D2 ' + width + ' px ' + who + ': ';
    check(P + 'the tap asked for the points once, for this handset', askedPoints.length === before + 1 && askedPoints[before].length === 1 && !!askedPoints[before][0], JSON.stringify(askedPoints.slice(before)));
    check(P + 'the week\'s total and its level under the stars', k.open && k.pts.startsWith('Pointi wiki hii') && !/Points this week/.test(k.pts) && k.pts.includes(answer.total + ' ' + answer.level), k.pts);
    check(P + 'this week\'s box says the points level, last week\'s box last week\'s', k.lvl === 'Ngazi ya pointi ' + answer.level && k.lvlLast === 'Ngazi ya pointi ' + answer.last.level
      && k.weeks.length === 2 && k.weeks[0].includes('Pointi ' + answer.last.total) && k.weeks[1].includes('Pointi ' + answer.total), JSON.stringify([k.lvl, k.lvlLast, k.weeks]));
    check(P + 'last week\'s total is a shadow under the bar to the next level', parseFloat(k.ptGhost) === Math.round(1000 * answer.last.total / answer.next.min) / 10, JSON.stringify([k.ptGhost, answer.last.total, answer.next.min]));
    check(P + 'one line a source, performance for a leader only', k.ptRows.length === (who === 'leader' ? 4 : 3) && /^Simu/.test(k.ptRows[0]) && /Kazi/.test(k.ptRows[1])
      && (who === 'leader') === k.ptRows.some(r => /^Utendaji/.test(r)), JSON.stringify(k.ptRows));
    check(P + 'what is next, with a bar towards it', k.pts.includes('Inayofuata: ' + answer.next.level + ' ukifika ' + answer.next.min + ' (bado ' + answer.next.gap + ')') && !/Next: /.test(k.pts) && parseFloat(k.ptBar) > 0, JSON.stringify([k.pts, k.ptBar]));
    check(P + 'nothing of the points is cut', k.ptCut === 0 && k.cut === 0, JSON.stringify([k.ptCut, k.cut]));
    if (who === 'officer') {
      const wk = await weekStars(x.page);
      check(P + 'an officer\'s two weeks of stars, by the customers talked to against each week\'s average, and this week\'s lane over last week\'s shadow', wk.last === 3 && wk.now === 5
        && wk.text[0].includes('Wateja 16, wastani 18') && wk.text[1].includes('Wateja 30, wastani 18') && wk.text[2].includes('167%') && wk.fill === '83.5%' && wk.ghost === '44.5%' && wk.cut === 0, JSON.stringify(wk));
    }
    const reach = await x.page.evaluate(() => { const bg = document.getElementById('starsPop'); bg.scrollTop = bg.scrollHeight;
      const f = bg.querySelector('.sp-foot').getBoundingClientRect(); return { foot: f.bottom <= window.innerHeight + 0.5 && f.top >= 0, scrolled: bg.scrollTop }; });
    check(P + 'the whole card can be reached: a card taller than the screen scrolls', reach.foot && (!k.scrolls || reach.scrolled > 0), JSON.stringify([k.scrolls, k.height, reach]));
    await x.page.evaluate(() => { document.getElementById('starsPop').scrollTop = 0; });
    await keep(x.page, 'call-stars-points-' + who + '-' + width + '.png');
    await x.ctx.close();
  }
}
{
  const x = await enterAppDirect('points-not-yet', { leader: false, role: 'Officer', leaderTeams: '', stars: 2, starsPct: 61, starsBasis: 'avg', starsOwn: 11, starsAvg: 18, starsN: 12 }, 360);
  await x.page.setViewportSize({ width: 360, height: 640 });
  POINTS = POINTS_NOT_YET;
  await x.page.click('#callStars');
  await x.page.waitForTimeout(300);
  const k = await cardState(x.page);
  check('D2 360 px below the first level: the star word of today, and in this week\'s box that no points level is held yet', k.level === 'Chini' && k.lvl === 'Ngazi ya pointi Bado huna ngazi' && k.cut === 0, JSON.stringify([k.level, k.lvl, k.cut]));
  await keep(x.page, 'call-stars-points-not-yet-360.png');
  await x.ctx.close();
}
{
  const x = await enterAppDirect('points-failed', { stars: 3, starsPct: 87.5, starsBasis: 'week' });
  POINTS = null;
  await x.page.click('#callStars');
  await x.page.waitForTimeout(300);
  const k = await cardState(x.page);
  check('D2 a failure is said on the card, and the stars stay', k.open && k.stars === 5 && k.pts.includes('Pointi hazikupatikana'), JSON.stringify(k.pts));
  await x.ctx.close();
}

/* ---------------- C. the HOPE Loan switch is gone from the phone's header ---------------- */
const head = await c.page.evaluate(() => ({ ws: !!document.getElementById('wsBtn'), bar: !!document.getElementById('wsBar'), fn: typeof window.toggleCallWorkspace_,
  beforePower: (document.getElementById('logoutBtn').previousElementSibling || {}).id || '', text: document.querySelector('header.top').textContent }));
check('C a leader\'s header has no HOPE Loan switch before the power button, no sandbox banner, and no code behind them', !head.ws && !head.bar && head.fn === 'undefined' && head.beforePower === 'swapBtn' && !/HOPE LOAN/i.test(head.text), JSON.stringify(head));
await c.ctx.close();

/* ---------------- D. the real call API: an officer against the average of the officers calling today ---------------- */
if (NEAR_MIDNIGHT) {
  console.log('SECTION D SKIPPED: within twenty minutes of midnight in East Africa (the calls of "today" would fall on yesterday). Run it again in half an hour.');
} else {
  const asHandset = { fn: dev => {
    var iso = new Date(Date.now() + 3 * 3600 * 1000).getUTCDay() || 7, d = new Date(Date.now() + 3 * 3600 * 1000);
    d.setUTCDate(d.getUTCDate() - (iso >= 5 ? iso - 5 : iso + 2));
    try { localStorage.setItem('hcWeek', d.toISOString().slice(0, 10)); localStorage.setItem('hcDev', dev); } catch (e) { /* the page will say so itself */ }
  } };
  const openAs = async (dev, width) => {
    const x = await newPage('real:' + dev, { width: width || 360, height: 780 }, { fn: asHandset.fn, arg: dev });
    await x.page.goto(base + '/call');
    await x.page.waitForFunction(() => typeof S === 'object' && !!S.entered, null, { timeout: 9000 }).catch(() => {});
    await x.page.waitForTimeout(500);
    return x;
  };
  REAL = DB_WITH;
  const WANT = { dA: [5, 'Bora', 3, 150], dB: [2, 'Chini', 1, 50], dC: [4, 'Nzuri', 2, 100] };
  for (const dev of ['dA', 'dB', 'dC']) {
    const x = await openAs(dev);
    const h = await callStarsState(x.page);
    const [n, word, own, pct] = WANT[dev];
    check('D ' + dev + ': the officer\'s handset shows ' + n + ' stars and the word ' + word, !h.hidden && h.colors.filter(v => v === rgb(LEVELS[n][0])).length === n && h.sub === word && h.ownLine, JSON.stringify(h));
    await x.page.click('#callStars');
    await x.page.waitForTimeout(150);
    const k = await cardState(x.page);
    check('D ' + dev + ': the card says ' + own + ' customers talked to against the average 2 of the 3 officers calling today, in both teams: ' + pct + '%', k.open
      && k.lines[0] === 'Leo umeongea na wateja ' + own
      && k.lines[1] === 'Wastani wa maafisa 3 wanaopiga leo: 2'
      && k.lines[2] === 'Uko ' + pct + '% ya wastani' && k.inside && k.cut === 0, JSON.stringify(k));
    await x.page.waitForTimeout(400);
    const wk = await weekStars(x.page);
    check('D ' + dev + ': this week\'s box has ' + n + ' stars against the average 2 of the officers who called this week, and the lane its ' + pct + '%', wk.now === n
      && wk.text[1].includes('Wateja ' + own + ', wastani 2') && wk.text[2].includes(pct + '%') && wk.fill === (Math.min(200, pct) / 2) + '%' && wk.cut === 0, JSON.stringify(wk));
    if (dev === 'dA') {
      await x.page.waitForTimeout(400);
      const pk = await cardState(x.page);
      check('D dA: the points under the stars are their own week: 3 customers called, 7 to go to the first level', pk.pts.includes('Simu3') && pk.pts.includes('Inayofuata: BRONZE ukifika 10 (bado 7)'), pk.pts);
      await keep(x.page, 'call-real-officer-card.png');
    }
    await x.ctx.close();
  }
  /* D3. WHILE THE APP STAYS OPEN (handbook Part 319; the owner, 24 Dec 2026): the officer talks to two more of their customers, and the next sync brings the new stars
     to the header with no new start-up. The average is the one this server already holds. */
  const y = await openAs('dB');
  const before = await callStarsState(y.page);
  await y.page.evaluate((t) => {
    window.HopeCalls = { hasCallLogPermission: () => '1', setWatermark: () => {},
      getCalls: () => JSON.stringify([['0712000004', 20], ['0712000002', 30], ['0712000003', 40]].map((c, i) => ({ ts: t + i * 1000, dur: c[1], dir: 'out', num: c[0] }))) };
  }, T1 + 100000);
  await y.page.evaluate(() => doSync());
  await y.page.waitForTimeout(300);
  const after = await callStarsState(y.page);
  await y.page.click('#callStars');
  await y.page.waitForTimeout(150);
  const yk = await cardState(y.page);
  check('D3 dB: the sync brings the new stars while the app stays open (2 stars before, 5 after: 3 customers against the average 2)', before.sub === 'Chini' && !after.hidden && after.sub === 'Bora'
    && yk.lines[0] === 'Leo umeongea na wateja 3' && yk.lines[2] === 'Uko 150% ya wastani', JSON.stringify([before.sub, after.sub, yk.lines]));
  await y.ctx.close();
  const l = await openAs('dL');
  const lh = await callStarsState(l.page);
  await l.page.click('#callStars');
  await l.page.waitForTimeout(150);
  const lk = await cardState(l.page);
  check('D the leader\'s handset shows last week against target (80, 95 and 110 of 100: 95%), never the officers\' average', !lh.hidden && lh.sub === 'Nzuri' && lk.open
    && /^Wiki iliyopita timu zako zilifikia 95% ya malengo/.test(lk.lines[0] || '') && lk.markLbl === 'lengo', JSON.stringify([lh, lk]));
  await l.ctx.close();
  REAL = DB_WITHOUT;
  const o = await openAs('dA');
  const oh = await callStarsState(o.page);
  const lists = await o.page.evaluate(() => ({ entered: !!S.entered, tabs: document.querySelectorAll('.tab, [id^="tab"]').length, name: document.getElementById('appName').textContent }));
  check('D where db/RUN-ME-103 has not been run an officer\'s handset shows no stars, and is in the app as before', oh.hidden && oh.kids === 0 && lists.entered && /JUMA ISSA/.test(lists.name), JSON.stringify([oh, lists]));
  await o.ctx.close();
  REAL = null;
}
check('no page errors', errs.length === 0, errs.slice(0, 5).join(' | '));
} catch (e) { fail.push('the check itself stopped: ' + String((e && e.stack) || e).slice(0, 700)); }

await browser.close();
srv.close(); console.warn = warn;
for (const o of ok) console.log('ok   ' + o);
for (const f of fail) console.log('FAIL ' + f);
console.log(ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
