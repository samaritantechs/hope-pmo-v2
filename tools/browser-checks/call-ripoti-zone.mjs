/* THE PHONE'S RIPOTI: A ZONE DROP-DOWN, AND FIVE CONTROLS IN ONE ROW. The REAL public/call.html in a real browser, talking to the REAL call API
   (api/_lib/call-core.js) over the repository's own fake database.

     "Ati ripoti in phone interface - add zone, so there is timu, zone and usetype. drop list choices. the 5 widgets dats inclusive should stay
      in the same row"   -- and --   "Thats because e.g i sometime need to check perfromance per zone of a gmo"        -- the owner, 22 Dec 2026

   What it proves, for a leader on a phone 320, 360, 390 and 412 pixels wide:

     1. the two dates, Timu, Zone and the kind of user stand in ONE row, in that order, with nothing overlapping or off the screen, and the page does
        not slide sideways;
     2. the two dates read dd/mm and are not cut, and each is a tap target over a real date box;
     3. each list shows its chosen words whole where the screen has room, and how many are cut at the narrowest is printed (a list keeps the whole text
        inside it, and the line under the table names the zone);
     4. each zone in the list is named with its GMO (handbook Part 306), its value staying the plain zone; choosing a zone narrows the officers to that zone, the Timu list to its teams, and the line under the table begins with the zone; choosing a
        team inside it keeps the zone; choosing another zone drops the team;
     5. a tap on a date opens that date box (showPicker is asked for), and a new date asks the server again;
     6. the picture's file name carries the zone;
     7. a GMO's line reads name, ZONE and role, every other line name, team and role (the owner, 23 Dec 2026);
     8. no page error.

   Lives OUTSIDE test/ on purpose (it needs a browser). To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/call-ripoti-zone.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures. Exit code 0 = everything passed. Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const SHOTS = process.env.SHOTS || '';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { CALL_REPORT_RPC } = await import(path.join(ROOT, 'test/snapshot-totals-rpc.mjs'));
const { callApi } = await import(path.join(ROOT, 'api/_lib/call-core.js'));
const { signedInThisWeek, speaksSwahili } = await import(path.join(ROOT, 'tools/browser-checks/_phone-signed-in.mjs'));
const PAGE = fs.readFileSync(path.join(ROOT, 'public/call.html'), 'utf8');
const NOW = Date.now();
const dayKey = ms => new Date(ms + 3 * 3600 * 1000).toISOString().slice(0, 10);
const TODAY = dayKey(NOW), YESTERDAY = dayKey(NOW - 86400000);
const ddmm = k => k.slice(8, 10) + '/' + k.slice(5, 7);
const T1 = NOW - 20 * 60000;
if (dayKey(T1) !== TODAY) { console.log('SKIPPED: within twenty minutes of midnight in East Africa. Run it again in half an hour.'); process.exit(0); }

const team = (name, gmo, zone, code) => ({ team: name, gmo, zone, team_code: code, opm: null, recovery: null, manager: null, credit: null, expected: null, bike: null });
const TEAMS = [
  team('KONGOWE', 'GMO ONE', 'DAR CENTER', 'KON123'), team('TEAM NYAMAGANA B', 'GMO ONE', null, 'NYA123'),
  team('TEMEKE', 'GMO TWO', 'Lake  Zone', 'TEM123'), team('SENGEREMA', 'GMO THREE', 'LAKE ZONE', 'SEN123'),
  team('BARIADI', 'GMO THREE', 'SOUTHERN HIGHLANDS', 'BAR123'),
];
const PEOPLE = [['RZ01/2026', 'JUMA ISSA', 'KON123', 'dA'], ['RZ02/2026', 'NEEMA PAUL', 'NYA123', 'dB'], ['RZ03/2026', 'ASHA KIMARO', 'TEM123', 'dC'],
  ['RZ04/2026', 'OFISA TATU', 'SEN123', 'dD'], ['RZ05/2026', 'OFISA NNE', 'BAR123', 'dE']];
const phoneOf = i => '071200090' + i;
const db = fakeDb({
  teams: TEAMS,
  access_codes: [{ code: 'BOSS1', name: 'ASHA BOSS', role: 'MANAGEMENT', teams: [], tabs: [] }, { code: 'GMO1C', name: 'GMO ONE', role: 'GMO', teams: [], tabs: [] }],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'RIPOTI_VISIBILITY', value: '-' }],
  repayment_snapshots: [], defaulter_snapshots: [], followup_comments: [], followup_status: [], loans: [], call_users: [], call_logs: [],
  received_payments: [], complaints: [], customer_locations: [],
  staff_registry: PEOPLE.map(([id, name], i) => ({ id, name, phone: phoneOf(i), status: 'Active' })),
}, { rpc: CALL_REPORT_RPC });
for (let i = 0; i < PEOPLE.length; i++) {
  const [id, , code, dev] = PEOPLE[i];
  await callApi(db, 'api_callRegister', [dev, '', '', '', phoneOf(i), code, id], NOW);
  await callApi(db, 'api_callSync', [dev, Array.from({ length: i + 1 }, (_, n) => ({ ts: T1 + n * 1000 + i, dur: 30, dir: 'out', num: '07150009' + i + n }))], NOW);
}
await callApi(db, 'api_callRegister', ['dL', '', '', 'BOSS1', '0788111222'], NOW);
const ASKED = [];

const srv = http.createServer((req, res) => {
  if (req.url === '/' || req.url.startsWith('/call')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(PAGE); return; }
  if (req.url === '/api/call') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', async () => {
      const { fn, args } = JSON.parse(b || '{}');
      if (fn === 'api_callReport') ASKED.push((args || []).slice(1));
      let out;
      try { out = await callApi(db, fn, ['dL'].concat((args || []).slice(1)), NOW); }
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
const shot = async (page, name) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name) }); };

/** The five controls: where each stands, how much of its words fit, and the row around them. */
const read = page => page.evaluate(() => {
  const els = ['repFrom', 'repTo', 'repTeam', 'repZone', 'repRole'].map(id => document.getElementById(id));
  if (els.some(e => !e)) return null;
  const box = e => { const b = e.getBoundingClientRect(); return { top: Math.round(b.top), left: Math.round(b.left), right: Math.round(b.right), h: Math.round(b.height), w: Math.round(b.width) }; };
  const measure = (e, text) => { const c = document.createElement('canvas').getContext('2d'); const s = getComputedStyle(e); c.font = s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily; return c.measureText(text).width; };
  const controls = els.map(e => {
    const isDate = e.type === 'date', shown = isDate ? e.parentElement : e, b = box(shown);
    const words = isDate ? e.parentElement.querySelector('span').textContent : (e.options[e.selectedIndex] || {}).textContent || '';
    const s = getComputedStyle(shown);
    const room = shown.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    return { id: e.id, b, words, need: Math.ceil(measure(shown, words)), room: Math.floor(room), h: b.h };
  });
  const bar = els[0].closest('.rangebar'), B = document.getElementById('body');
  return { controls, bar: bar ? [bar.scrollWidth, bar.clientWidth] : null, body: [B.scrollWidth, B.clientWidth], w: window.innerWidth,
    page: document.documentElement.scrollWidth, scope: (document.getElementById('repScope') || {}).textContent || '',
    teams: [...document.getElementById('repTeam').options].map(o => o.value), zones: [...document.getElementById('repZone').options].map(o => o.value), zoneWords: [...document.getElementById('repZone').options].map(o => o.textContent),
    names: [...document.querySelectorAll('.otable tbody tr td:first-child')].map(td => td.textContent.replace(/\s+/g, ' ').trim()) };
});
const wait = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 9000 }).then(() => true).catch(() => false);
const whole = c => c.need <= c.room + 1;

try {
  for (const width of [390, 360, 412, 320]) {
    const P = width + ' px: ';
    const ctx = await browser.newContext({ viewport: { width, height: 820 } });
    await signedInThisWeek(ctx);
    await speaksSwahili(ctx);
    await ctx.addInitScript(() => { window.__picked = []; const p = HTMLInputElement.prototype; const real = p.showPicker; p.showPicker = function () { window.__picked.push(this.id); try { return real && real.call(this); } catch (e) {} }; });
    const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(width + ': ' + String(e)));
    page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(width + ' console: ' + m.text()); });
    page.on('dialog', d => d.accept());
    page.setDefaultTimeout(9000);
    await page.goto(base + '/');
    await wait(page, () => !!document.getElementById('listQ') && typeof S === 'object' && !!S.entered);
    await page.waitForTimeout(500);
    await page.click('#tabReports');
    await wait(page, () => !!document.querySelector('.otable'));
    await page.evaluate(([f, t]) => { S.repFrom = f; S.repTo = t; renderReports(); }, [YESTERDAY, TODAY]);
    await wait(page, f => !!document.querySelector('.otable') && document.getElementById('repFrom') && document.getElementById('repFrom').value === f, YESTERDAY);
    await page.waitForTimeout(400);
    let r = await read(page);
    check('1 ' + P + 'all five controls are there', !!r);
    if (!r) continue;
    await shot(page, 'ripoti-zone-' + width + '.png');
    const C = r.controls;
    check('1 ' + P + 'the order is the two dates, Timu, Zone, the kind of user', C.map(c => c.id).join(',') === 'repFrom,repTo,repTeam,repZone,repRole');
    check('1 ' + P + 'they stand in ONE row', new Set(C.map(c => c.b.top)).size === 1 || Math.max(...C.map(c => c.b.top)) - Math.min(...C.map(c => c.b.top)) <= 2, JSON.stringify(C.map(c => [c.id, c.b.top])));
    check('1 ' + P + 'nothing overlaps and nothing is off the screen', C.every((c, i) => c.b.left >= 0 && c.b.right <= r.w + 0.5 && (i === 0 || c.b.left >= C[i - 1].b.right - 0.5)), JSON.stringify(C.map(c => [c.id, c.b.left, c.b.right])));
    check('1 ' + P + 'the row and the page do not slide sideways', r.bar[0] <= r.bar[1] + 1 && r.body[0] <= r.body[1] + 1 && r.page <= r.w, JSON.stringify([r.bar, r.body, r.page]));
    check('2 ' + P + 'the two dates read dd/mm and are whole', C[0].words === ddmm(YESTERDAY) && C[1].words === ddmm(TODAY) && whole(C[0]) && whole(C[1]), JSON.stringify(C.slice(0, 2)));
    check('2 ' + P + 'each control is at least 34 pixels tall', C.every(c => c.h >= 34), JSON.stringify(C.map(c => [c.id, c.h])));
    const cutNow = C.slice(2).filter(c => !whole(c)).map(c => c.id + ':' + c.words + ' (' + c.need + ' of ' + c.room + ')');
    check('3 ' + P + 'the three lists show their own words whole', !cutNow.length, cutNow.join(', '));
    check('4 ' + P + 'the zones offered are the leader\'s, by the zone rule', r.zones.join('|') === '|DAR CENTER|LAKE ZONE|SOUTHERN HIGHLANDS', JSON.stringify(r.zones));
    check('4 ' + P + 'each zone is named with its GMO, as the HR lists do', r.zoneWords.join('|') === 'Zone|DAR CENTER - GMO ONE|LAKE ZONE - GMO THREE / GMO TWO|SOUTHERN HIGHLANDS - GMO THREE', JSON.stringify(r.zoneWords));
    await page.selectOption('#repZone', 'LAKE ZONE');
    await wait(page, () => /^Wigo \/ Scope: Zone LAKE ZONE/.test((document.getElementById('repScope') || {}).textContent || ''));
    r = await read(page);
    await shot(page, 'ripoti-zone-' + width + '-lake.png');
    check('4 ' + P + 'a zone narrows the officers to that zone', r.names.length === 2 && r.names.some(n => /^ASHA KIMARO/.test(n)) && r.names.some(n => /^OFISA TATU/.test(n)), JSON.stringify(r.names));
    check('4 ' + P + 'the Timu list is the zone\'s teams', r.teams.join('|') === '|SENGEREMA|TEMEKE', JSON.stringify(r.teams));
    check('4 ' + P + 'the line under the table begins with the zone', /^Wigo: Zone LAKE ZONE/.test(r.scope) && !/Scope: /.test(r.scope), r.scope);
    check('1 ' + P + 'still one row with a zone chosen, nothing off the screen', Math.max(...r.controls.map(c => c.b.top)) - Math.min(...r.controls.map(c => c.b.top)) <= 2 && r.controls.every(c => c.b.right <= r.w + 0.5) && r.page <= r.w, JSON.stringify(r.controls.map(c => [c.id, c.b.top, c.b.right])));
    await page.selectOption('#repTeam', 'TEMEKE');
    await wait(page, () => document.querySelectorAll('.otable tbody tr').length === 1);
    r = await read(page);
    check('4 ' + P + 'a team inside the zone keeps the zone', r.names.length === 1 && /^ASHA KIMARO/.test(r.names[0]) && ASKED.at(-1)[2] === 'TEMEKE' && ASKED.at(-1)[4] === 'LAKE ZONE', JSON.stringify([r.names, ASKED.at(-1)]));
    await page.selectOption('#repZone', 'DAR CENTER');
    await wait(page, () => /^Wigo \/ Scope: Zone DAR CENTER/.test((document.getElementById('repScope') || {}).textContent || ''));
    r = await read(page);
    check('4 ' + P + 'another zone drops the team: its two teams, its two officers', ASKED.at(-1)[2] === '' && ASKED.at(-1)[4] === 'DAR CENTER' && r.teams.join('|') === '|KONGOWE|TEAM NYAMAGANA B' && r.names.length === 2, JSON.stringify([ASKED.at(-1), r.teams, r.names]));
    const n = ASKED.length;
    await page.click('.datechip >> nth=0');
    await page.waitForTimeout(150);
    check('5 ' + P + 'a tap on a date asks for its calendar', await page.evaluate(() => window.__picked.indexOf('repFrom') >= 0 && document.activeElement && document.activeElement.id === 'repFrom'));
    await page.evaluate(t => { const e = document.getElementById('repFrom'); e.value = t; e.dispatchEvent(new Event('change', { bubbles: true })); }, TODAY);
    await wait(page, t => !!document.querySelector('.datechip span') && document.querySelector('.datechip span').textContent === t.slice(8, 10) + '/' + t.slice(5, 7), TODAY);
    check('5 ' + P + 'a new date asks the server again, with the zone kept', ASKED.length > n && ASKED.at(-1)[0] === TODAY && ASKED.at(-1)[4] === 'DAR CENTER', JSON.stringify(ASKED.at(-1)));
    // the picture is an SVG drawn on a canvas; this browser may not export it, so the export itself is stood in for and what is BUILT is read
    await page.evaluate(() => {
      const Orig = window.Image, src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
      window.__svg = ''; window.__saved = '';
      window.Image = function () { const im = new Orig(); Object.defineProperty(im, 'src', { configurable: true, get() { return src.get.call(im); },
        set(v) { const t = String(v); if (t.indexOf('data:image/svg+xml') === 0) window.__svg = decodeURIComponent(t.slice(t.indexOf(',') + 1)); src.set.call(im, v); } }); return im; };
      HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new Blob(['x'], { type: 'image/jpeg' })); };
      window.saveJpgBlob_ = function (b, name) { window.__saved = name; };
    });
    await page.click('#repJpg');
    await wait(page, () => !!window.__saved);
    const pic = await page.evaluate(() => ({ name: window.__saved, body: window.__svg.slice(window.__svg.lastIndexOf('</style>') + 8) }));
    check('6 ' + P + 'the picture\'s file name carries the zone', /-darcenter\.jpg$|-darcenter-/.test(pic.name), pic.name);
    check('6 ' + P + 'and its caption names the zone, with no drop-down in it', /Zone DAR CENTER/.test(pic.body) && !/<select/.test(pic.body), pic.body.slice(0, 200));
    await ctx.close();
  }
  // a GMO signs in on a phone: the leader's Ripoti lists their line with the zone where a team stood
  await callApi(db, 'api_callRegister', ['dG', '', '', 'GMO1C', '0788111333'], NOW);
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 820 } });
    await signedInThisWeek(ctx);
    await speaksSwahili(ctx);
    const page = await ctx.newPage();
    page.on('pageerror', e => errs.push('gmo: ' + String(e)));
    page.setDefaultTimeout(9000);
    await page.goto(base + '/');
    await wait(page, () => !!document.getElementById('listQ') && typeof S === 'object' && !!S.entered);
    await page.waitForTimeout(500);
    await page.click('#tabReports');
    await wait(page, () => !!document.querySelector('.otable'));
    await page.evaluate(([f, t]) => { S.repFrom = f; S.repTo = t; renderReports(); }, [YESTERDAY, TODAY]);
    await wait(page, () => [...document.querySelectorAll('.otable tbody tr td:first-child')].some(td => /GMO ONE/.test(td.innerText)));
    const lines = await page.evaluate(() => [...document.querySelectorAll('.otable tbody tr td:first-child')].map(td => td.innerText.split('\n').map(x => x.trim()).filter(Boolean).join(' | ')));
    check('7 the GMO\'s line reads name, zone, role', lines.some(l => l === 'GMO ONE | DAR CENTER | GMO'), JSON.stringify(lines));
    check('7 an officer\'s line still reads name, team, role', lines.some(l => l === PEOPLE[0][1] + ' | KONGOWE | Officer'), JSON.stringify(lines));
    await shot(page, 'ripoti-gmo-zone.png');
    await ctx.close();
  }
  check('8 no page error', !errs.length, errs.join(' | '));
} finally {
  await browser.close();
  await new Promise(r => srv.close(r));
}
console.log('passed ' + ok.length + ', failed ' + fail.length);
for (const f of fail) console.log('  FAIL ' + f);
process.exit(fail.length ? 1 : 0);
