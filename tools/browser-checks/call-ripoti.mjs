/* THE PHONE'S RIPOTI COUNTS CUSTOMERS TALKED TO: the REAL public/call.html in a real browser, talking to the REAL call API
   (api/_lib/call-core.js) over the repository's own fake database, with the database function installed as on the live book.

     "Even at "ripoti" in calls interface - no of calls should be no of dinstict customers someone talked too - then majaribio carry all
      portifolio dials."                                                                    -- the owner, 1 Dec 2026 (handbook Part 186)

   What it proves, as a leader opening Ripoti on a phone:

     1. the first tile, Simu, is the customers talked to (portfolio numbers spoken to for longer than the minimum, once a day): 3 for an
        officer who rang one customer five times and spoke once, rang that customer's guarantor once (two seconds: no talk), rang a
        defaulter's guarantor three times and never spoke, spoke to the defaulter once, and spoke to the first customer again the day
        before; the stranger he talked to for a minute is not one of them;
     2. the second tile, Majaribio, is every dial to a portfolio number: 11 (the stranger's is not one);
     3. Reached % is the customers talked to out of the portfolio numbers rung (3 of 5: 60%);
     4. the officer's row says the same: Simu 3 with "11 maj." under it, COL 2 and REC 1 (the customers talked to by list: NOT the 3 and 2 numbers
        rung on those lists), and the two list chips under the tiles count those same customers (Expected 2 of 3 rung, Defaulter 1 of 2);
     5. the rule is said on the screen in both languages, with the minimum seconds it was counted by;
     6. a tap on the Simu header sorts by it, and the arrow shows;
     7. where the server does not know the spoken-to figures (the database behind the rule) the tiles and the cells are a DASH, never a
        nought, the dials are still shown, and the red line names the file;
     8. at 360 pixels no tile's label or figure is cut off, and the table does not push the page sideways;
     9. no page error;
    10. the list is the people who signed in with their staff ID, under the name HR holds today (handbook Part 215): a spelling HR corrected after the
        sign-in is the one shown; somebody who signed in and made no call is on it at nought; a registration with no staff ID is not named (its calls are on
        one "Usajili wa zamani / Old registrations" line); nothing anybody typed is anywhere on the screen; and the server's note is drawn word for word, as
        text, inside a 360-pixel screen.

   Lives OUTSIDE test/ on purpose (it needs a browser). To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/call-ripoti.mjs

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
const PAGE = fs.readFileSync(path.join(ROOT, 'public/call.html'), 'utf8');
const NOW = Date.now();
const dayKey = ms => new Date(ms + 3 * 3600 * 1000).toISOString().slice(0, 10);
const TODAY = dayKey(NOW), YESTERDAY = dayKey(NOW - 86400000);
const T1 = NOW - 20 * 60000;                                        // twenty minutes ago: today in East Africa unless it is just past midnight there
if (dayKey(T1) !== TODAY) { console.log('SKIPPED: within twenty minutes of midnight in East Africa (the calls of "today" would fall on yesterday). Run it again in half an hour.'); process.exit(0); }

const db = fakeDb({
  teams: [{ team: 'KONGOWE', opm: null, recovery: 'ASHA JUMA', gmo: null, manager: 'BOB M', credit: null, expected: null, bike: null, team_code: 'KON123' }],
  access_codes: [{ code: 'LEAD1', name: 'ASHA JUMA', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: [] }],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  repayment_snapshots: [
    { ref: '111', full_name: 'MTEJA WA MAKUSANYO', contact: '0712000001', guarantor_name: 'MDHAMINI WA 111', guarantor_contact: '0713000001', team: 'KONGOWE', payment_expected: 1000, arrears: 0,
      todays_status: 'UNPAID', due_summary: '2/6', snapshot_type: 'today', snapshot_date: TODAY, upload_batch: 'b1', created_at: TODAY + 'T03:00:00Z' }],
  defaulter_snapshots: [], followup_comments: [],
  followup_status: [
    { ref: '555', team: 'KONGOWE', full_name: 'MDAIWA WA KWANZA', contact: '0714000001', guarantor_name: 'MDHAMINI WA 555', guarantor_contact: '0715000001',
      arrears: 900, rejesho: 100, status: 'Defaulter', fu_status: '', ds: '3-6', days_elapsed: 12, updated_at: TODAY + 'T05:00:00Z' }],
  loans: [], call_users: [], call_logs: [], received_payments: [], complaints: [], customer_locations: [],
  // HR's registry: since Part 210 an officer signs in with the team's code, their staff ID and the number HR holds (this check stopped at its first sign-in
  // from the day that shipped until it was brought up to it, 13 Dec 2026)
  staff_registry: [{ id: 'RP01/2026', name: 'JUMA ISSA', phone: '0712999999', status: 'Active' }, { id: 'RP02/2026', name: 'NEEMA PAUL', phone: '0712888888', status: 'Active' }],
}, { rpc: CALL_REPORT_RPC });
await callApi(db, 'api_callRegister', ['dF', 'A NAME SOMEBODY TYPED', '', '', '0712999999', 'KON123', 'RP01/2026'], NOW);
await callApi(db, 'api_callRegister', ['dL', '', '', 'LEAD1', '0788111222'], NOW);
await callApi(db, 'api_callSync', ['dF', [
  { ts: T1, dur: 0, dir: 'out', num: '0712000001' }, { ts: T1 + 1000, dur: 3, dir: 'out', num: '0712000001' }, { ts: T1 + 2000, dur: 30, dir: 'out', num: '0712000001' },
  { ts: T1 + 3000, dur: 0, dir: 'out', num: '0712000001' }, { ts: T1 + 4000, dur: 5, dir: 'out', num: '0712000001' },
  { ts: T1 + 5000, dur: 5, dir: 'out', num: '0715000001' }, { ts: T1 + 6000, dur: 0, dir: 'out', num: '0715000001' }, { ts: T1 + 7000, dur: 4, dir: 'out', num: '0715000001' },
  { ts: T1 + 8000, dur: 20, dir: 'out', num: '0714000001' },
  { ts: T1 + 9000, dur: 60, dir: 'out', num: '0799999999' },
  { ts: T1 + 9500, dur: 2, dir: 'out', num: '0713000001' },
  { ts: T1 - 86400000, dur: 12, dir: 'out', num: '0712000001' },
]], NOW);
const warn = console.warn; console.warn = () => {};
let CLOCK = NOW;                                                    // the server's clock: moved on by a minute for section 10 (the registry is read once a minute)

const srv = http.createServer((req, res) => {
  if (req.url === '/' || req.url.startsWith('/call')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(PAGE); return; }
  if (req.url === '/api/call') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', async () => {
      const { fn, args } = JSON.parse(b || '{}');
      let out;
      try { out = await callApi(db, fn, ['dL'].concat((args || []).slice(1)), CLOCK); }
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
const shot = async (page, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name), fullPage: true }); } };

/** A handset that has signed in THIS week: since Part 211 the page signs a handset out when its stored week is not the current one (a fresh browser has
    none), which is the page working and not the thing this check is about. The same key the page computes (lastFridayKey_), stored before its scripts run. */
const signedInThisWeek = ctx => ctx.addInitScript(() => {
  var iso = new Date(Date.now() + 3 * 3600 * 1000).getUTCDay() || 7, d = new Date(Date.now() + 3 * 3600 * 1000);
  d.setUTCDate(d.getUTCDate() - (iso >= 5 ? iso - 5 : iso + 2));
  try { localStorage.setItem('hcWeek', d.toISOString().slice(0, 10)); } catch (e) { /* no storage: the page will say so itself */ }
});

/** What the Ripoti screen shows: every tile by its label, the hints above them, the officers' table. */
const read = page => page.evaluate(() => {
  const txt = e => (e ? e.textContent : '').replace(/\s+/g, ' ').trim();
  const body = document.querySelector('#view') || document.body;
  const kpis = {}; [...document.querySelectorAll('.kpi')].forEach(k => { kpis[txt(k.querySelector('.k-l'))] = txt(k.querySelector('.k-v')); });
  const rows = [...document.querySelectorAll('.otable tbody tr')].map(tr => [...tr.children].map(td => txt(td)));
  const heads = [...document.querySelectorAll('.otable thead th')].map(th => txt(th));
  const hints = [...document.querySelectorAll('.hint')].map(h => ({ t: txt(h), red: /var\(--bad\)/.test(h.getAttribute('style') || '') }));
  const chips = [...document.querySelectorAll('.kpis + div .chip')].map(c => txt(c));
  const cut = [...document.querySelectorAll('.kpi .k-l, .kpi .k-v')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => txt(e));
  return { kpis, rows, heads, hints, chips, cut, sideways: document.documentElement.scrollWidth > window.innerWidth + 1 };
});

try {
for (const width of [390, 360]) {
  const ctx = await browser.newContext({ viewport: { width, height: 820 } });
  await signedInThisWeek(ctx);
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(width + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(width + ' console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(9000);
  await page.goto(base + '/');
  await page.waitForFunction(() => !!document.getElementById('listQ') && typeof S === 'object' && !!S.user, null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(700);
  await page.click('#tabReports');
  await page.waitForFunction(() => !!document.querySelector('.otable'), null, { timeout: 9000 }).catch(() => {});
  // the two days the calls were made on, whatever weekday today is
  await page.evaluate(([f, t]) => { S.repFrom = f; S.repTo = t; renderReports(); }, [YESTERDAY, TODAY]);
  await page.waitForFunction(f => !!document.querySelector('.otable') && document.getElementById('repFrom') && document.getElementById('repFrom').value === f, YESTERDAY, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(600);
  const r = await read(page);
  const P = width + ' px: ';
  await shot(page, 'ripoti-' + width + '.png');
  if (width === 390) {
    check('1 the first tile is Simu, the customers talked to, and it says 3', Object.keys(r.kpis)[0] === 'Simu (walioongea) / Calls' && r.kpis['Simu (walioongea) / Calls'] === '3', JSON.stringify(r.kpis));
    check('2 the second tile is Majaribio, every portfolio dial, and it says 11 (not the 12 dials of every kind)', Object.keys(r.kpis)[1] === 'Majaribio (portfolio) / Dials' && r.kpis['Majaribio (portfolio) / Dials'] === '11', JSON.stringify(r.kpis));
    check('3 Reached % is the customers talked to out of the portfolio numbers rung: 3 of 5', r.kpis['Namba za portfolio'] === '5' && r.kpis['Walipatikana / Reached %'] === '60%' && r.kpis['Nje ya portfolio'] === '1', JSON.stringify(r.kpis));
    const juma = r.rows.find(x => /^JUMA ISSA/.test(x[0])) || [];
    check('4 the officer\'s row: Simu 3 with the portfolio dials under it, COL 2 (not the 3 rung), REC 1 (not the 2 rung), one number outside the portfolio', juma[1] === '311 maj.' && juma[3] === '2' && juma[4] === '1' && juma[5] === '1', JSON.stringify(juma));
    check('4 the two list chips count the same customers: Expected 2 of the 3 numbers rung, Defaulter 1 of the 2', r.chips.length === 2 && r.chips[0] === 'Expected: 2 \u00B7 67% walipatikana' && r.chips[1] === 'Defaulter: 1 \u00B7 50% walipatikana', JSON.stringify(r.chips));
    const asha = r.rows.find(x => /^ASHA JUMA/.test(x[0])) || [];
    check('4 a leader who rang nobody is on the board at nought, not a dash', asha[1] === '00 maj.' && asha[3] === '0' && asha[4] === '0', JSON.stringify(asha));
    const rule = r.hints.find(h => /Simu = mteja uliyeongea naye/.test(h.t));
    check('5 the rule is said on the screen in both languages with the minimum seconds, and not in red', !!rule && !rule.red && /zaidi ya sekunde 5/.test(rule.t) && /A call = a customer you talked to/.test(rule.t) && /for over 5 seconds/.test(rule.t) && /Majaribio = kila upigaji kwa namba za portfolio/.test(rule.t), JSON.stringify(r.hints));
    check('5 no red line where the figures are known', !r.hints.some(h => h.red), JSON.stringify(r.hints.filter(h => h.red)));
    check('5 the old sentence ("a call is one number per day however many times it was dialled") is not what this screen says any more', !r.hints.some(h => /A call is one number per day however many times it was dialled/.test(h.t)), '');
    // 6. sort by Simu
    await page.click('.otable thead th[data-sort-key="pfCalls"]');
    await page.waitForTimeout(250);
    const s1 = await read(page);
    check('6 a tap on Simu sorts by it, most first, and the arrow shows', /^Simu \u25BC$/.test(s1.heads[1]) && /^JUMA ISSA/.test((s1.rows[0] || [])[0] || ''), JSON.stringify([s1.heads, s1.rows.map(x => x[0])]));
    await page.click('.otable thead th[data-sort-key="pfCalls"]');
    await page.waitForTimeout(250);
    const s2 = await read(page);
    check('6 a second tap turns it round', /^Simu \u25B2$/.test(s2.heads[1]) && /^ASHA JUMA/.test((s2.rows[0] || [])[0] || ''), JSON.stringify([s2.heads, s2.rows.map(x => x[0])]));
    check('6 COL and REC sort by the customers talked to as well', await page.evaluate(() => !!document.querySelector('.otable thead th[data-sort-key="pfExpected"]') && !!document.querySelector('.otable thead th[data-sort-key="pfDefaulter"]') && !document.querySelector('.otable thead th[data-sort-key="calls"]')), '');
    // 7. the server does not know the spoken-to figures: what the page draws for the answer the server gives then
    await page.evaluate(() => {
      var d = S.repData; d.reachKnown = false; d.totals.pfCalls = null; d.totals.connected = null;
      d.users.forEach(function(u){ u.pfCalls = null; u.pfExpected = null; u.pfDefaulter = null; u.connected = null; });
      (d.byCategory || []).forEach(function(c){ c.connected = null; c.connectRatio = null; });
      d.ruleNotePf = 'Simu (wateja ulioongea nao): hesabu hii inahitaji db/RUN-ME-088 iendeshwe / Calls (customers talked to) need db/RUN-ME-088';
      drawReports();
    });
    await page.waitForTimeout(250);
    const u = await read(page);
    const dash = '\u2014';
    const ju = u.rows.find(x => /^JUMA ISSA/.test(x[0])) || [];
    check('7 not known is a dash on the tiles, never a nought, and the dials are still shown', u.kpis['Simu (walioongea) / Calls'] === dash && u.kpis['Walipatikana / Reached %'] === dash && u.kpis['Majaribio (portfolio) / Dials'] === '11', JSON.stringify(u.kpis));
    check('7 and a dash in the officer\'s cells, with the dials under it', ju[1] === dash + '11 maj.' && ju[3] === dash && ju[4] === dash, JSON.stringify(ju));
    check('7 and a dash on the two list chips, with no percentage', u.chips.length === 2 && u.chips[0] === 'Expected: ' + dash && u.chips[1] === 'Defaulter: ' + dash, JSON.stringify(u.chips));
    check('7 the red line names the file', u.hints.some(h => h.red && /RUN-ME-088/.test(h.t) && /Simu/.test(h.t)), JSON.stringify(u.hints));
    await shot(page, 'ripoti-not-known.png');
  }
  check('8 ' + P + 'no tile\'s label or figure is cut off', r.cut.length === 0, JSON.stringify(r.cut));
  check('8 ' + P + 'the page is not pushed sideways', !r.sideways, '');
  check('8 ' + P + 'eight tiles and the seven columns of the table', Object.keys(r.kpis).length === 8 && r.heads.length === 8 && r.heads.slice(0, 7).map(h => h.replace(/ [\u25B2\u25BC]$/, '')).join('|') === 'Afisa|Simu|Muda|COL|REC|Nje ya pf|% pf', JSON.stringify([Object.keys(r.kpis), r.heads]));
  await ctx.close();
}
/* 10. WHO IS ON THE LIST (handbook Part 215): the people who signed in with their staff ID, under HR's name; nobody else by name.
   The book is changed under the page: HR corrects JUMA's spelling after he signed in (his registration keeps the old one); NEEMA signs in by staff ID and
   makes no call; and a registration from before the staff-ID sign-in, under a typed name, rings a customer. */
{
  db._dump('staff_registry').find(r => r.id === 'RP01/2026').name = 'JUMA ISSA MOHAMED';
  CLOCK = NOW + 61 * 1000;                                           // the report keeps its reading of the registry for a minute: HR's correction shows after it
  await callApi(db, 'api_callRegister', ['dN', '', '', '', '0712888888', 'KON123', 'RP02/2026'], NOW);
  db._dump('call_users').push({ user_id: 'Uold1', name: 'JINA LA KUANDIKA', team: 'KONGOWE', phone: '799000001', role: 'OFFICER', is_leader: false, active: true, device_id: 'dOld', staff_id: null, registered_at: new Date(NOW - 90 * 86400000).toISOString() });
  await callApi(db, 'api_callSync', ['dOld', [{ ts: T1 + 20000, dur: 40, dir: 'out', num: '0714000001' }]], NOW);
  const ctx = await browser.newContext({ viewport: { width: 360, height: 820 } });
  await signedInThisWeek(ctx);
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push('names: ' + String(e)));
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(9000);
  await page.goto(base + '/');
  await page.waitForFunction(() => !!document.getElementById('listQ') && typeof S === 'object' && !!S.user, null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(700);
  await page.click('#tabReports');
  await page.waitForFunction(() => !!document.querySelector('.otable'), null, { timeout: 9000 }).catch(() => {});
  await page.evaluate(([f, t]) => { S.repFrom = f; S.repTo = t; S.repData = null; renderReports(); }, [YESTERDAY, TODAY]);
  await page.waitForFunction(() => !!document.getElementById('repNames'), null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(600);
  const n = await page.evaluate(() => {
    const txt = e => (e ? e.textContent : '').replace(/\s+/g, ' ').trim();
    const note = document.getElementById('repNames');
    const rows = [...document.querySelectorAll('.otable tbody tr')].map(tr => [...tr.children].map(td => txt(td)));
    const box = note ? note.getBoundingClientRect() : null;
    return { names: rows.map(r => r[0]), rows, note: txt(note), kids: note ? note.children.length : -1, inside: !!box && box.left >= 0 && box.right <= window.innerWidth + 1 && box.height > 0,
      whole: document.body.textContent, sideways: document.documentElement.scrollWidth > window.innerWidth + 1, served: (window.S && S.repData && S.repData.namesNote) || '' };
  });
  await shot(page, 'ripoti-names-360.png');
  const starts = w => n.names.some(x => x.indexOf(w) === 0);
  check('10 an officer who signed in by staff ID is listed under the name HR holds TODAY, not the one his registration carries', starts('JUMA ISSA MOHAMED') && !n.names.some(x => /^JUMA ISSA(?! MOHAMED)/.test(x)), JSON.stringify(n.names));
  check('10 somebody who signed in by staff ID and made no call is on the list at nought', ((n.rows.find(r => r[0].indexOf('NEEMA PAUL') === 0) || [])[1] || '').indexOf('0') === 0, JSON.stringify(n.rows.find(r => r[0].indexOf('NEEMA PAUL') === 0)));
  check('10 nothing anybody typed is anywhere on the screen', !/A NAME SOMEBODY TYPED|JINA LA KUANDIKA/.test(n.whole), '');
  check('10 the calls of the registration with no staff ID are on ONE unnamed line', n.names.filter(x => x.indexOf('Usajili wa zamani / Old registrations') === 0).length === 1, JSON.stringify(n.names));
  check('10 the leader is on the list under her access code\'s name, as before', starts('ASHA JUMA'), JSON.stringify(n.names));
  check('10 the server\'s note is on the screen, word for word, as text', n.note === n.served && /The "Old registrations" line is calls made under registrations with no staff ID/.test(n.note) && n.kids === 0, JSON.stringify([n.note, n.kids]));
  check('10 at 360 px the note is inside the screen and the page is not pushed sideways', n.inside && !n.sideways, JSON.stringify([n.inside, n.sideways]));
  await ctx.close();
}
check('9 no page error', errs.length === 0, errs.join(' | '));
} catch (e) { fail.push('the check itself stopped: ' + String((e && e.stack) || e).slice(0, 600)); }

await browser.close(); srv.close(); console.warn = warn;
for (const l of ok) console.log('  ok  ' + l);
for (const l of fail) console.log('FAIL  ' + l);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
