/* THE CALL PAGE'S OWN READING OF THE PHONE'S MOBILE DATA, IN A REAL BROWSER (handbook Part 316). The REAL public/call.html against a stub
   /api/call and /api/data-use, with a stand-in for the installed app's bridge (window.HopeCalls).

     "Am not yet seeing internet usage"                                                                 -- the owner, 24 Dec 2026

   What it proves:
     1. a browser (no app) is shown no notice and nothing is posted to /api/data-use;
     2. the app with auto updates not yet allowed: the question is posted once (the device and no reading), the one-line notice shows with its
        button, and the button asks the app to open its settings;
     3. allowed (back from the settings): the month's reading and the last seven days are posted once, the notice goes, and coming back again the
        same day posts nothing more;
     4. the server saying it does not want it (the file not run, a lost phone): no notice;
     5. a phone whose app cannot read (Android 9 or older) shows nothing and says once that it cannot, with no reading;
     6. a server that fails: nothing shows, nothing breaks, and it is tried again the next time;
     7. the rest of the page works, and no page error in any of it;
     8. after a try that did not take, the Android step "Allow restricted settings" shows under the notice (never before a try, never once allowed);
     9. an app before version 21 is told to UPDATE FIRST (no Allow button, no Android step), with a button to the new app, in one language; it says so once a day; a "not yet" answer (the table not
        there) is not remembered for the day.

   Lives OUTSIDE test/ on purpose (it needs a browser). To run it:

       npm i --no-save playwright-core
       CHROME=/opt/pw-browsers/chromium node tools/browser-checks/call-auto-updates.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures; APP_FILE=<path> runs it on another copy of the page. Exit code 0 = everything
   passed. Made-up people only. */
import { chromium } from 'playwright-core';
import { signedInThisWeek } from './_phone-signed-in.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const SHOTS = process.env.SHOTS || '';
const PAGE = fs.readFileSync(process.env.APP_FILE || path.join(ROOT, 'public/call.html'), 'utf8');
const BOOT = { ok: true, name: 'DEMO OFFICER ONE', team: 'T1', role: 'Officer', leader: false, expdfLeader: false, bikeView: false, logoutEnabled: true,
  syncEverySec: 300, brand: 'HOPE', fuStatuses: ['AMETOA AHADI'], fuNeedDate: [], fuNeedComment: [], fuNeedNumber: [], userId: 'U-DEMO', systemOpen: true,
  callBuild: null, leaderTeams: '' };
const ASKS = [];                       // every body posted to /api/data-use
let WANT = true, FAIL = 0, PENDING = false;   // what the question is answered; the next n posts fail; the table not there

function answer(fn) {
  if (fn === 'api_callBoot') return BOOT;
  if (fn === 'api_callList') return { ok: true, rows: [], asOf: '2026-12-21', stale: false };
  if (fn === 'api_callDailySummary') return { ok: true, period: 'day', col: { pct: 0.4 }, kesho: { pct: 0.1 }, weekCol: { pct: 0.5 }, sales: { pct: 0.3 },
    expdf: { pct: 0.2, num: 1 }, recovery: { pct: 0.6, num: 1 }, totalDef: { num: 0, customers: 0 }, dataVersion: 'v1' };
  if (fn === 'api_callSync') return { ok: true, added: 0, watermark: 1, dataVersion: 'v1' };
  if (fn === 'api_callNotifications') return { ok: true, unseen: 0, seenAt: '', items: [] };
  return { ok: true };
}
const srv = http.createServer((req, res) => {
  if (req.url === '/' || req.url.startsWith('/call')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(PAGE); return; }
  if (req.url === '/sw.js') { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(''); return; }
  let b = '';
  req.on('data', c => b += c);
  req.on('end', () => {
    const body = JSON.parse(b || '{}');
    let code = 200, out;
    if (req.url === '/api/data-use') {
      ASKS.push(body);
      if (FAIL > 0) { FAIL--; code = 500; out = { ok: false, error: 'simulated server error' }; }
      else if (PENDING) out = { ok: true, want: false, pending: 'MIGRATION' };
      else out = body.reading ? { ok: true, stored: true } : body.state === 'old' ? { ok: true, want: false, update: WANT } : { ok: true, want: body.state === 'wait' ? WANT : false };
    } else if (req.url === '/api/app-version') out = { versionCode: 21, apkUrl: 'https://example.test/HOPE-Calls.apk' };
    else if (req.url === '/api/call') out = answer(body.fn);
    else { res.writeHead(404); res.end(''); return; }
    res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out));
  });
});
await new Promise(r => srv.listen(0, r));
const base = 'http://127.0.0.1:' + srv.address().port;

/* The installed app's bridge, stood in for: `access` is Android's Usage access, `broken` an Android that cannot read it. */
const bridge = ({ access, broken, oldApp }) => {
  window.__du = { access: access, broken: broken, asked: 0, reads: [] };
  window.HopeCalls = {
    getDeviceId: () => 'dev-demo-1', getCalls: () => '[]', getManufacturer: () => 'DEMO', getWatermark: () => '0', setWatermark: () => {},
    hasCallLogPermission: () => '1', isIgnoringBatteryOptimizations: () => '1', requestIgnoreBatteryOptimizations: () => {},
    hasUsageAccess: () => window.__du.access, requestUsageAccess: () => { window.__du.asked++; },
    getAppUsage: (since, until, max) => { window.__du.reads.push([since, until, max]); return window.__du.broken ? JSON.stringify({ error: 'unavailable' })
      : JSON.stringify({ apps: [{ pkg: 'com.demo.chat', app: 'Demo Chat', mb: 40 }, { pkg: 'com.demo.web', app: 'Demo Web', mb: 25 }] }); },
  };
  if (oldApp) { delete window.HopeCalls.getAppUsage; delete window.HopeCalls.hasUsageAccess; delete window.HopeCalls.requestUsageAccess; }
};

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + extra : ''));
async function section(name, fn) {
  try { await fn(); } catch (e) { fail.push(name + ' -- the check stopped: ' + String(e && e.message || e).slice(0, 240)); }
  FAIL = 0; WANT = true; PENDING = false;
}
async function open(label, app) {
  ASKS.length = 0;
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 } });
  await signedInThisWeek(ctx);
  if (app) await ctx.addInitScript(bridge, app);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|status of 404|status of 500|ERR_FAILED|Failed to fetch|boot failed/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.goto(base + '/');
  await page.waitForFunction(() => { const t = document.getElementById('tabs'); return t && t.offsetHeight > 0; }, null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(7200);                                      // the reading is looked for 6 seconds after the person is in
  return { page, ctx, errs, shot: async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, label + '-' + name + '.png') }); } } };
}
const bar = page => page.evaluate(() => { const b = document.getElementById('duBar'); return { shown: !!b && !b.classList.contains('hide') && b.offsetHeight > 0, text: b ? b.textContent.replace(/\s+/g, ' ').trim() : '' }; });
const helpBox = page => page.evaluate(() => { const h = document.getElementById('duHelp'); return { shown: !!h && !h.classList.contains('hide') && h.offsetHeight > 0, text: h ? h.textContent.replace(/\s+/g, ' ') : '', tall: h ? h.offsetHeight : 0, wide: h ? h.scrollWidth - h.clientWidth : 0 }; });
const marks = page => page.evaluate(() => ['hcDataAsk2', 'hcDataSent2', 'hcDataOld2', 'hcDataTried'].filter(k => localStorage.getItem(k)));
const oldBox = page => page.evaluate(() => { const b = document.getElementById('duOld'), a = document.getElementById('duGet'); const on = !!b && !b.classList.contains('hide') && b.offsetHeight > 0;
  return { shown: on, text: b ? b.textContent.replace(/\s+/g, ' ').trim() : '', href: a ? a.getAttribute('href') : null, btn: on && !a.classList.contains('hide') && a.offsetWidth > 0, tall: b ? b.offsetHeight : 0, wide: b ? b.scrollWidth - b.clientWidth : 0 }; });
const comeBack = async page => { await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(1700); };
const works = async page => { await page.click('#tabs button[data-v="today"]'); await page.waitForTimeout(300); return page.evaluate(() => typeof document.getElementById('syncPill').onclick === 'function'); };

await section('1 a browser', async () => {
  const s = await open('browser', null);
  check('1 a browser: no notice', !(await bar(s.page)).shown);
  check('1 a browser: nothing posted', ASKS.length === 0, JSON.stringify(ASKS));
  check('7 a browser: the page works and throws nothing', await works(s.page) && !s.errs.length, s.errs.join('; '));
  await s.ctx.close();
});

await section('2-3 the app, not yet allowed, then allowed', async () => {
  const s = await open('app', { access: false, broken: false });
  const b = await bar(s.page);
  check('2 the notice shows', b.shown, b.text);
  const fits = await s.page.evaluate(() => { const t = document.querySelector('#duBar span'), k = document.getElementById('duAllow');
    return { textWide: t.getBoundingClientRect().width, textTall: t.getBoundingClientRect().height, btnWide: k.getBoundingClientRect().width, barTall: document.getElementById('duBar').getBoundingClientRect().height }; });
  check('2 the words are not squeezed by the button', fits.textWide > 180 && fits.btnWide < 160 && fits.barTall < 110, JSON.stringify(fits));
  // one language at a time (handbook Part 345): English as the page opens, Swahili at the press of EN / SW, the same words only in both
  check('2 it says only to allow auto updates', /Allow auto updates/.test(b.text) && !/Ruhusu/.test(b.text) && !/data|MB|usage|matumizi/i.test(b.text), b.text);
  check('2 it names the app as the phone lists it', /HOPE LOAN/.test(b.text) && !/HOPE Calls/.test(b.text), b.text);
  await s.page.evaluate(() => document.querySelector('#scrApp .langBtn').click());
  await s.page.waitForTimeout(300);
  const sw = await bar(s.page);
  check('2 and in Swahili the same only', sw.shown && /Ruhusu auto updates/.test(sw.text) && !/Allow/.test(sw.text) && !/data|MB|usage|matumizi/i.test(sw.text) && /HOPE LOAN/.test(sw.text), sw.text);
  await s.page.evaluate(() => document.querySelector('#scrApp .langBtn').click());
  await s.page.waitForTimeout(300);
  check('2 the question was posted once, without a reading, saying it is not allowed yet', ASKS.length === 1 && ASKS[0].dev === 'dev-demo-1' && !('reading' in ASKS[0]) && ASKS[0].state === 'wait', JSON.stringify(ASKS));
  check('8 before a try there is no Android step', !(await helpBox(s.page)).shown);
  await s.shot('notice');
  await s.page.click('#duAllow');
  check('2 the button asks the app to open its settings', await s.page.evaluate(() => window.__du.asked) === 1);
  await comeBack(s.page);
  check('2 back without allowing: the same day nothing more is asked', ASKS.length === 1 && (await bar(s.page)).shown, JSON.stringify(ASKS.length));
  const h = await helpBox(s.page);
  check('8 after a try that did not take, the Android step shows', h.shown && /App was denied access/.test(h.text) && /HOPE LOAN/.test(h.text) && !/HOPE Calls/.test(h.text) && /Allow restricted settings/.test(h.text) && !/\bdata\b|\bMB\b|usage|matumizi/i.test(h.text), h.text);
  check('8 it fits the screen', h.wide <= 1 && h.tall < 200, JSON.stringify(h));
  await s.shot('android-step');
  await s.page.evaluate(() => { window.__du.access = true; });
  await comeBack(s.page);
  check('3 allowed: the notice goes', !(await bar(s.page)).shown);
  check('8 and the Android step with it', !(await helpBox(s.page)).shown);
  const sent = ASKS[1] && ASKS[1].reading;
  check('3 the month and the seven days are posted once', ASKS.length === 2 && !!sent && sent.apps.length === 2 && !!sent.week && sent.week.apps.length === 2, JSON.stringify(ASKS[1]));
  check('3 the month starts at midnight in East Africa on the first', !!sent && new Date(sent.since + 3 * 3600000).toISOString().slice(8, 19) === '01T00:00:00', sent && new Date(sent.since).toISOString());
  await comeBack(s.page);
  check('3 the same day nothing more is posted', ASKS.length === 2, String(ASKS.length));
  check('7 the page works and throws nothing', await works(s.page) && !s.errs.length, s.errs.join('; '));
  await s.ctx.close();
});

await section('4 the server does not want it', async () => {
  WANT = false;
  const s = await open('nowant', { access: false, broken: false });
  check('4 no notice', !(await bar(s.page)).shown);
  check('4 asked once', ASKS.length === 1, String(ASKS.length));
  await comeBack(s.page);
  check('4 and not asked again the same day', ASKS.length === 1 && !(await bar(s.page)).shown, String(ASKS.length));
  check('7 nothing thrown', !s.errs.length, s.errs.join('; '));
  await s.ctx.close();
});

await section('5 an Android that cannot read', async () => {
  const s = await open('old', { access: true, broken: true });
  check('5 no notice', !(await bar(s.page)).shown && !(await helpBox(s.page)).shown);
  check('5 it says so once, with no reading', ASKS.length === 1 && ASKS[0].state === 'cannot' && !('reading' in ASKS[0]), JSON.stringify(ASKS));
  await comeBack(s.page);
  check('5 and not again the same day', ASKS.length === 1, String(ASKS.length));
  check('7 the page works and throws nothing', await works(s.page) && !s.errs.length, s.errs.join('; '));
  await s.ctx.close();
});

await section('6 a server that fails', async () => {
  FAIL = 1;
  const s = await open('down', { access: true, broken: false });
  check('6 nothing shows', !(await bar(s.page)).shown && ASKS.length === 1, String(ASKS.length));
  await comeBack(s.page);
  check('6 tried again the next time, and then once', ASKS.length === 2 && !!ASKS[1].reading, String(ASKS.length));
  await comeBack(s.page);
  check('6 and no more after it was taken', ASKS.length === 2, String(ASKS.length));
  check('7 the page works and throws nothing', await works(s.page) && !s.errs.length, s.errs.join('; '));
  await s.ctx.close();
});

await section('9 an app before version 21', async () => {
  const s = await open('v20', { access: false, broken: false, oldApp: true });
  check('9 old app: no Allow notice and no Android step', !(await bar(s.page)).shown && !(await helpBox(s.page)).shown);
  const o = await oldBox(s.page);
  check('9 old app: told to update first, with the button to the new app', o.shown && /Update the app first/.test(o.text) && o.btn && o.href === 'https://example.test/HOPE-Calls.apk', JSON.stringify(o));
  check('9 old app: one language, and nothing about what is read', !/Sasisha/.test(o.text) && !/\bdata\b|\bMB\b|usage|matumizi|restricted/i.test(o.text), o.text);
  check('9 old app: it fits the screen', o.wide <= 1 && o.tall < 150, JSON.stringify(o));
  await s.shot('update-first');
  await s.page.evaluate(() => document.querySelector('#scrApp .langBtn').click());
  await s.page.waitForTimeout(300);
  const sw = await oldBox(s.page);
  check('9 old app: and in Swahili only after the switch', sw.shown && /Sasisha programu kwanza/.test(sw.text) && !/Update the app/.test(sw.text) && /Pakua/.test(sw.text) && !/Download/.test(sw.text), sw.text);
  await s.shot('update-first-sw');
  check('9 old app: says so once', ASKS.length === 1 && ASKS[0].state === 'old' && !('reading' in ASKS[0]), JSON.stringify(ASKS));
  await comeBack(s.page);
  check('9 old app: and not again the same day, with the notice still there', ASKS.length === 1 && (await marks(s.page)).includes('hcDataOld2') && (await oldBox(s.page)).shown, String(ASKS.length));
  check('7 the page works and throws nothing', await works(s.page) && !s.errs.length, s.errs.join('; '));
  await s.ctx.close();
});

await section('9 an old app the server does not tell to update', async () => {
  WANT = false;
  const s = await open('v20-quiet', { access: false, broken: false, oldApp: true });
  check('9 not told to update: no notice', !(await oldBox(s.page)).shown && !(await bar(s.page)).shown && ASKS.length === 1, String(ASKS.length));
  check('7 nothing thrown', !s.errs.length, s.errs.join('; '));
  await s.ctx.close();
});

await section('9 the table not there', async () => {
  PENDING = true;
  const s = await open('pending', { access: false, broken: false });
  check('9 not there yet: no notice', !(await bar(s.page)).shown && ASKS.length === 1, String(ASKS.length));
  check('9 not there yet: nothing is remembered for the day', !(await marks(s.page)).includes('hcDataAsk2'), String(await marks(s.page)));
  await comeBack(s.page);
  check('9 not there yet: and it is not asked again at every return', ASKS.length === 1, String(ASKS.length));
  check('7 nothing thrown', !s.errs.length, s.errs.join('; '));
  await s.ctx.close();
});

await browser.close();
srv.close();
for (const n of ok) console.log('ok    ' + n);
for (const n of fail) console.log('FAIL  ' + n);
console.log(fail.length ? '\n' + fail.length + ' FAILED' : '\nall ' + ok.length + ' checks passed');
process.exit(fail.length ? 1 : 0);
