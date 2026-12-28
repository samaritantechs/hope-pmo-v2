/* THE GUARANTOR'S REMINDER BY SMS, FROM THE CUSTOMER'S CARD: the REAL public/call.html and the REAL public/app.html (with the real public/mod/gsms.js) in a real browser,
   talking to the REAL call API (api/_lib/call-core.js) and the REAL portal API (api/_lib/portal-core.js) over the repository's own fake database.

     "In customer cards- We need sms button to be two, the customer's is already okay - add guarantor's with pretext "Habari #G.name, unakumbushwa kufuatilia marejesho ya
      #Customername. Deni lake la Sasa ni #arreas na mkopo uliobaki ni #balance. (Since both expected and defaulters sheets got both areass and balance columns)"
      -- the owner, 22 Dec 2026 (handbook Part 284)

   What it proves, on the phone (HOPE Calls):
     1. the sheet has a SECOND message button, in the guarantor's own call row right after the guarantor's call button: the link is sms:<the guarantor's number>?body=<the
        owner's words with the guarantor's name, the customer's name, the arrears and the loan balance, each rounded up to the next 500>, and the customer's payment-steps
        button is still where it was;
     2. it is a finger wide and high, as tall as the call button beside it, on one line with it, the two SMS buttons stand in one column, and nothing runs off the card, at 390,
        360 and 320 pixels;
     3. with no balance on the row the sentence about it is left out (never "0"); with no guarantor name the greeting stands alone;
     4. no button with no guarantor number, on a customer who owes nothing and has nothing left to pay, on a customer who left the defaulters file, on a loan found by the search;
     5. a customer on today's Expected sheet with nothing in arrears and a balance left has it;
     6. the rows of the LIST have none, opening a sheet asks for the history and nothing else, a tap asks the server for nothing.
   And in the portal:
     7. on a computer the drawer has no reminder row;
     8. in a phone's browser and inside the installed app the row "Ukumbusho kwa mdhamini / Guarantor reminder" stands right under the guarantor's row, with the same link, a
        finger high, readable in the light and in the dark theme, and says the same words as the phone's card;
     9. a card opened from a list that knows no guarantor is filled by the card's own answer from the register, and an answer that comes back after ANOTHER card was opened
        draws nothing on it;
    10. no page error.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/guarantor-sms.mjs

   CHROME overrides the browser path; APP_FILE, MOD_DIR and CALL_FILE run it against another copy of the pages; SHOTS=<dir> saves pictures; VERBOSE=1 lists the points
   that passed. Exit code 0 = all passed. Made-up people only. */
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
const { callApi } = await import(path.join(ROOT, 'api/_lib/call-core.js'));
const { portalApi } = await import(path.join(ROOT, 'api/_lib/portal-core.js'));
const CALL = fs.readFileSync(process.env.CALL_FILE || path.join(ROOT, 'public/call.html'), 'utf8');
const APP = fs.readFileSync(process.env.APP_FILE || path.join(ROOT, 'public/app.html'), 'utf8');
const MOD_DIR = process.env.MOD_DIR || path.join(ROOT, 'public/mod');
const NOW = Date.now();
const TODAY = new Date(NOW + 3 * 3600 * 1000).toISOString().slice(0, 10);

/* The owner's words, written here a second time ON PURPOSE: the check compares what the pages send with what was ordered, not with the pages' own constant. */
const MSG = (g, c, a, b) => 'Habari' + (g ? ' ' + g : '') + ', unakumbushwa kufuatilia marejesho ya ' + c + '. Deni lake la Sasa ni ' + a + (b ? ' na mkopo uliobaki ni ' + b : '') + '.';
const textOf = src => { const m = /var GSMS_TEXT = ('[^\n]*');/.exec(src); return m ? m[1] : null; };

const F = (ref, name, arrears, balance, extra = {}) => ({ ref, team: 'KONGOWE', full_name: name, contact: '0714000' + ref, guarantor_name: 'MDHAMINI ' + ref, guarantor_contact: '0715000' + ref,
  arrears, balance, rejesho: 5000, status: 'Defaulter', fu_status: '', ds: '3-12', days_elapsed: 90, last_trans: '2026-07-10', disb_date: '2026-01-09', updated_at: TODAY + 'T05:00:00Z', ...extra });
const LONG_C = 'MDAIWA MWENYE JINA REFU SANA LISILOFIKA MWISHO WA MSTARI WA SIMU NDOGO YA MKONONI';
const LONG_G = 'MDHAMINI MWENYE JINA REFU SANA LISILOFIKA MWISHO WA MSTARI WA SIMU NDOGO';
const book = () => fakeDb({
  teams: [{ team: 'KONGOWE', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'KON123', zone: 'DAR CENTER' }],
  access_codes: [{ code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['followup'] }],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }], roles: [], audit_log: [],
  followup_status: [
    F('501', 'MDAIWA WA KWANZA', 90000, 250000),
    F('502', 'MDAIWA ASIYE NA MDHAMINI', 50000, 100000, { guarantor_name: '', guarantor_contact: '' }),
    F('503', 'MDAIWA BILA SALIO', 20100, null),                                        // no balance on the row: the sentence is left out; 20,100 rounds up to 20,500
    F('504', 'MDAIWA WA MDHAMINI BILA JINA', 30000, 45300, { guarantor_name: '' }),    // no guarantor name: the greeting stands alone; 45,300 rounds up to 45,500
    F('505', LONG_C, 75000, 125000, { guarantor_name: LONG_G }),
    F('601', 'ALIYEMALIZA DENI', null, null, { status: null, rejesho: 200, ds: '11-12' }),     // has left the defaulters file: found by the search only
  ],
  followup_comments: [], defaulter_snapshots: [],
  repayment_snapshots: [
    { ref: '111', full_name: 'MTEJA WA LEO', contact: '0712000111', guarantor_name: 'MDHAMINI WA LEO', guarantor_contact: '0713000111', team: 'KONGOWE', payment_expected: 1000, arrears: 0, balance: 200000,
      todays_status: 'UNPAID', due_summary: '2-6', snapshot_type: 'today', snapshot_date: TODAY, upload_batch: 'bt', created_at: TODAY + 'T04:00:00Z' },
    { ref: '112', full_name: 'MTEJA ASIYE NA KITU', contact: '0712000112', guarantor_name: 'MDHAMINI WA PILI', guarantor_contact: '0713000112', team: 'KONGOWE', payment_expected: 1000, arrears: 0, balance: 0,
      todays_status: 'UNPAID', due_summary: '2-6', snapshot_type: 'today', snapshot_date: TODAY, upload_batch: 'bt', created_at: TODAY + 'T04:00:00Z' },
  ],
  demand_notices: [],
  loans: [{ loan_id: '7002', docket_no: 'D-7002', track_no: 'T-2', full_name: 'MKOPO ULIOKWISHA TOLEWA', contact: '0716000702', guarantor_name: 'MDHAMINI 7002', guarantor_contact: '0717000702', team: 'KONGOWE',
    stage: 'disbursed', principal_amt: 800000, requested_amt: 800000, approved_date: '2026-11-20', disb_date: '2026-11-21', created_at: '2026-11-18T03:00:00Z' }],
  call_users: [], staff_registry: [{ id: 'CK01/2026', name: 'JUMA ISSA', phone: '0712999999', status: 'Active', ...WHOLE_STAFF }], call_logs: [], received_payments: [], complaints: [], customer_locations: [],
});
const phoneDb = book(), portalDb = book();
await callApi(phoneDb, 'api_callRegister', ['dF', '', '', '', '0712999999', 'KON123', 'CK01/2026'], NOW);
const ADMIN = { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['followup'] };
const CALLED = [], ASKED = [];                                     // every function the phone page and the portal page asked their servers for
const DELAY = {};                                                  // ref -> milliseconds its comments answer is held back (point 9)
const warn = console.warn; console.warn = () => {};

const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/call') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(CALL); return; }
  if (u.pathname === '/' || u.pathname.startsWith('/app')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(APP); return; }
  if (u.pathname.startsWith('/mod/')) {
    const f = path.join(MOD_DIR, path.basename(u.pathname));
    if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(fs.readFileSync(f)); return; }
  }
  if (u.pathname === '/api/me') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, build: null })); return; }
  if (u.pathname === '/api/call') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', async () => {
      const { fn, args } = JSON.parse(b || '{}');
      CALLED.push(fn);
      let out;
      try { out = await callApi(phoneDb, fn, ['dF'].concat((args || []).slice(1)), Date.now()); }
      catch (e) { out = { ok: false, error: String((e && e.message) || e) }; }
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out == null ? { ok: true } : out));
    });
    return;
  }
  if (u.pathname === '/api/portal') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', async () => {
      const { fn, args } = JSON.parse(b || '{}');
      ASKED.push(fn);
      let out;
      try { out = fn === 'followup' || fn === 'comments' ? await portalApi(portalDb, ADMIN, fn, args || {}, Date.now()) : { rows: [] }; }
      catch (e) { res.writeHead(e.status || 500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: String((e && e.message) || e) })); return; }
      const send = () => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, ...out, workspace: 'hopepmo' })); };
      const wait = fn === 'comments' && DELAY[String((args || {}).ref)];
      if (wait) setTimeout(send, wait); else send();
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
/* A desktop browser has no SMS app: a tap on the link can make it say "Failed to launch 'sms:...' because the scheme does not have a registered handler": not a page error. */
const BENIGN = /favicon|status of 404|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|brand|status of 500|status of 403|Failed to launch/i;
const shot = async (page, name) => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, name) }); } };
const PHONE_UA = 'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

/* What an SMS app is handed, read the two ways such apps read it: decoded once, or (the Android Open Source messaging app) decoded twice. */
function bodyOf(href) {
  const m = /^sms:([^?]*)\?body=(.*)$/.exec(href || '');
  if (!m) return {};   // no link is a failed point, never a crash of the check
  const once = decodeURIComponent(m[2]);
  const ssp = decodeURIComponent(href.slice(4)), q = ssp.slice(ssp.indexOf('?') + 1);
  const twice = decodeURIComponent(q.split('&').filter(p => p.startsWith('body='))[0].slice(5).replace(/\+/g, ' '));
  return { to: m[1], once, twice };
}

async function openPhone(width) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
  await signedInThisWeek(ctx);
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push('phone: ' + String(e)));
  page.on('console', m => { const t = m.text(); if (m.type() === 'error' && !BENIGN.test(t)) errs.push('phone console: ' + t); });
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(9000);
  await page.goto(base + '/call');
  await page.waitForFunction(() => !!document.getElementById('listQ') && typeof S === 'object' && !!S.user, null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(900);
  return { page, ctx };
}
const tab = async (page, v) => { await page.evaluate(x => { const b = document.querySelector('#tabs button[data-v="' + x + '"]'); if (b) b.click(); }, v); await page.waitForTimeout(700); };
async function sheet(page, ref) {
  const there = await page.evaluate(r => { const el = document.querySelector('.crow[data-ref="' + r + '"] .crow-main'); if (el) el.click(); return !!el; }, ref);
  if (!there) return null;
  await page.waitForFunction(() => !!document.querySelector('#sheetBody .sheet-card .sheet-title'), null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(450);
  return page.evaluate(() => {
    const body = document.getElementById('sheetBody'), c = body.querySelector('.sheet-card');
    const txt = e => (e ? e.textContent : '').replace(/\s+/g, ' ').trim();
    const box = e => { if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
    const rows = [...c.querySelectorAll('.callrow')];
    const g = body.querySelector('a.gsms'), gRow = g ? g.closest('.callrow') : null, gTel = gRow ? gRow.querySelector('a[href^="tel:"]') : null;
    const pay = body.querySelector('a.smsbtn:not(.gsms)');
    const cs = g ? getComputedStyle(g) : null;
    return {
      title: txt(c.querySelector('.sheet-title')), text: txt(c),
      nG: body.querySelectorAll('a.gsms').length, nPay: body.querySelectorAll('a.smsbtn:not(.gsms)').length, nSms: body.querySelectorAll('a[href^="sms:"]').length,
      href: g ? g.getAttribute('href') : null, parsed: g ? g.href : null, label: g ? txt(g) : null, tip: g ? g.getAttribute('title') : null, aria: g ? g.getAttribute('aria-label') : null,
      secondRow: !!gRow && rows[1] === gRow, afterCall: !!g && !!gTel && gTel.nextElementSibling === g, telText: gTel ? txt(gTel) : null,
      gBox: box(g), telBox: box(gTel), payBox: box(pay), cardBox: box(c),
      telClipped: gTel ? gTel.scrollWidth > gTel.clientWidth + 1 : null, gClipped: g ? g.scrollWidth > g.clientWidth + 1 : null,
      cardOverflows: c.scrollWidth > c.clientWidth + 1, pageOverflows: document.documentElement.scrollWidth > window.innerWidth + 1,
      color: cs ? cs.color : null, bg: cs ? cs.backgroundColor : null, deco: cs ? cs.textDecorationLine : null,
      tels: [...c.querySelectorAll('.callrow a[href^="tel:"]')].map(x => txt(x)),
    };
  });
}
/* One section's exception is a failed point of that section, never the end of the check. */
const section = async (name, fn) => { try { await fn(); } catch (e) { fail.push(name + ': the section stopped: ' + String((e && e.message) || e).split('\n')[0].slice(0, 200)); } };
const closeSheet = async page => { await page.evaluate(() => { const x = document.getElementById('sheetClose'); if (x) x.click(); }); await page.waitForTimeout(350); };
const lum = c => { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || ''); if (!m) return null; const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(+m[1]) + 0.7152 * f(+m[2]) + 0.0722 * f(+m[3]); };
const contrast = (a, b) => { const x = lum(a), y = lum(b); if (x == null || y == null) return 0; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
function layout(tag, s) {
  check(tag + ' the guarantor\'s message button is a finger wide and high (44 pixels or more each way)', s.gBox && s.gBox.w >= 44 && s.gBox.h >= 44, JSON.stringify(s.gBox));
  check(tag + ' it stands on one line with the guarantor\'s call button, as tall as it, to its right', s.gBox && s.telBox && Math.abs(s.gBox.t - s.telBox.t) < 1.5 && Math.abs(s.gBox.h - s.telBox.h) < 1.5 && s.gBox.l >= s.telBox.r,
    JSON.stringify([s.telBox, s.gBox]));
  check(tag + ' the two message buttons stand in one column, the customer\'s above the guarantor\'s', s.gBox && s.payBox && Math.abs(s.gBox.l - s.payBox.l) < 1.5 && Math.abs(s.gBox.w - s.payBox.w) < 1.5 && s.payBox.b <= s.gBox.t + 0.5,
    JSON.stringify([s.payBox, s.gBox]));
  check(tag + ' both are inside the card and nothing runs off it or off the page', s.gBox && s.telBox && s.gBox.r <= s.cardBox.r + 0.5 && s.telBox.l >= s.cardBox.l - 0.5 && !s.cardOverflows && !s.pageOverflows,
    JSON.stringify([s.cardBox, s.gBox, s.cardOverflows, s.pageOverflows]));
  check(tag + ' neither button\'s words are cut', s.telClipped === false && s.gClipped === false, JSON.stringify([s.telClipped, s.gClipped, s.telText]));
}

// ================================================================ the phone (HOPE Calls)
await section('the phone', async () => {
  const { page, ctx } = await openPhone(390);
  await tab(page, 'def');
  const list = await page.evaluate(() => ({ rows: document.querySelectorAll('.crow').length, sms: document.querySelectorAll('.crow a[href^="sms:"], .crow .smsbtn').length }));
  check('6 the rows of the list carry no message link (the list is as it was)', list.rows >= 4 && list.sms === 0, JSON.stringify(list));
  const before = CALLED.length;
  let s = await sheet(page, '501');
  await shot(page, 'gsms-phone-390.png');
  check('1 the sheet has ONE guarantor message button beside the payment-steps one', s && s.nG === 1 && s.nPay === 1 && s.nSms === 2, JSON.stringify(s && [s.nG, s.nPay, s.nSms]));
  check('1 it is in the guarantor\'s own call row, right after the guarantor\'s call button', s.secondRow && s.afterCall && /Guarantor/.test(s.telText || '') && !/Mdhamini/.test(s.telText || ''), JSON.stringify([s.secondRow, s.afterCall, s.telText]));
  const b = bodyOf(s.href) || {};
  check('1 it is addressed to the guarantor\'s own number', b.to === '+255715000501', JSON.stringify(b.to));
  const want = MSG('MDHAMINI 501', 'MDAIWA WA KWANZA', '90,000', '250,000');
  check('1 the message is the owner\'s words, filled, exactly', b.once === want && b.twice === want && bodyOf(s.parsed).once === want, JSON.stringify(b.once));
  check('1 the button says SMS and tells what it does, in the page\'s language alone (HOPE Calls opens in English)', /SMS/.test(s.label) && /guarantor/.test(s.tip) && !/mdhamini| \/ /.test(s.tip) && s.aria === s.tip, JSON.stringify([s.label, s.tip, s.aria]));
  check('1 it reads as a live button: its words stand out from its background, and it is not underlined', contrast(s.color, s.bg) >= 4.5 && s.deco === 'none', JSON.stringify([s.color, s.bg, s.deco]));
  layout('2 at 390 pixels:', s);
  const opened = CALLED.slice(before);
  check('6 opening the sheet asked the server for the customer\'s history and nothing else', opened.length >= 1 && opened.every(f => f === 'api_callComments'), JSON.stringify(opened));
  await closeSheet(page);

  s = await sheet(page, '503');
  check('3 with no balance on the row the sentence about it is left out, and the figure is rounded up', s && s.nG === 1 && bodyOf(s.href).once === MSG('MDHAMINI 503', 'MDAIWA BILA SALIO', '20,500', ''), JSON.stringify(s && bodyOf(s.href)));
  await closeSheet(page);
  s = await sheet(page, '504');
  check('3 with no guarantor name the greeting stands alone', s && s.nG === 1 && bodyOf(s.href).once === MSG('', 'MDAIWA WA MDHAMINI BILA JINA', '30,000', '45,500'), JSON.stringify(s && bodyOf(s.href)));
  await closeSheet(page);
  s = await sheet(page, '505');
  check('1 long names go into the message whole', s && s.nG === 1 && bodyOf(s.href).once === MSG(LONG_G, LONG_C, '75,000', '125,000'), JSON.stringify(s && bodyOf(s.href).once));
  layout('2 at 390 pixels, long names:', s);
  await closeSheet(page);
  s = await sheet(page, '502');
  check('4 a customer with no guarantor has no guarantor button (the customer\'s own stays)', s && s.nG === 0 && s.nPay === 1, JSON.stringify(s && [s.nG, s.nPay]));
  await closeSheet(page);

  await tab(page, 'today');
  s = await sheet(page, '111');
  check('5 a customer on today\'s Expected sheet with nothing in arrears and a balance left has it', s && s.nG === 1 && bodyOf(s.href).to === '+255713000111' && bodyOf(s.href).once === MSG('MDHAMINI WA LEO', 'MTEJA WA LEO', '0', '200,000'), JSON.stringify(s && [s.nG, s.href && bodyOf(s.href)]));
  await closeSheet(page);
  s = await sheet(page, '112');
  check('4 a customer who owes nothing and has nothing left to pay has none', s && s.nG === 0, JSON.stringify(s && [s.nG, s.href]));
  await closeSheet(page);

  const find = async (q, ref) => { await page.fill('#listQ', ''); await page.type('#listQ', q, { delay: 5 });
    await page.waitForFunction(r => !!document.querySelector('.crow[data-ref="' + r + '"]'), ref, { timeout: 9000 }).catch(() => {}); await page.waitForTimeout(700); };
  await find('ALIYEMALIZA', '601');
  s = await sheet(page, '601');
  check('4 a customer who has left the defaulters file has none: no figure is known', s && s.nG === 0 && s.tels.length >= 1, JSON.stringify(s && [s.nG, s.tels]));
  await closeSheet(page);
  await find('MKOPO', '7002');
  s = await sheet(page, '7002');
  check('4 a loan found by the search has none: the loan carries no figure', s && /MKOPO ULIOKWISHA TOLEWA/.test(s.title) && s.nG === 0, JSON.stringify(s && [s.title, s.nG]));
  await closeSheet(page);
  await ctx.close();
});
// ---- narrower phones
for (const w of [360, 320]) await section('at ' + w + ' pixels', async () => {
  const { page, ctx } = await openPhone(w);
  await tab(page, 'def');
  let s = await sheet(page, '501');
  check('2 at ' + w + ' pixels the button is there', s && s.nG === 1, JSON.stringify(s && s.nG));
  if (s && s.nG === 1) layout('2 at ' + w + ' pixels:', s);
  await shot(page, 'gsms-phone-' + w + '.png');
  await closeSheet(page);
  s = await sheet(page, '505');
  if (s && s.nG === 1) layout('2 at ' + w + ' pixels, long names:', s);
  await closeSheet(page);
  await ctx.close();
});
// ---- 6. a tap, on a page of its own (a desktop browser has no SMS app: once it has tried to launch one, typed input no longer reaches the page)
await section('a tap', async () => {
  const { page, ctx } = await openPhone(390);
  await tab(page, 'def');
  const s = await sheet(page, '501');
  const mark = CALLED.length;
  await page.evaluate(() => { window.__sms = []; document.addEventListener('click', e => { const a = e.target && e.target.closest ? e.target.closest('a[href^="sms:"]') : null; if (a) window.__sms.push(a.href); }, true); });
  await page.click('#sheetBody a.gsms');
  await page.waitForTimeout(600);
  const tapped = await page.evaluate(() => ({ hrefs: window.__sms, sheet: !!document.querySelector('#sheetBody .sheet-card .sheet-title'), url: location.pathname }));
  check('6 a tap follows the link (the phone\'s SMS app opens it) and the sheet stays where it was', s && s.nG === 1 && tapped.hrefs.length === 1 && bodyOf(tapped.hrefs[0]).once === MSG('MDHAMINI 501', 'MDAIWA WA KWANZA', '90,000', '250,000') && tapped.sheet && tapped.url === '/call', JSON.stringify(tapped));
  check('6 a tap asks the server for nothing', CALLED.slice(mark).length === 0, JSON.stringify(CALLED.slice(mark)));
  await ctx.close();
});

// ================================================================ the portal
const UI = { presentSeconds: 3600, refreshSeconds: 6000, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 };
async function openPortal(opts) {
  const ctx = await browser.newContext({ viewport: { width: opts.width || 1400, height: 900 }, ...(opts.ua ? { userAgent: opts.ua } : {}) });
  if (opts.bridge) await ctx.addInitScript(() => { window.HopeCalls = { getDeviceId: () => 'dev-check', setOfficerCode: () => {} }; });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push('portal ' + opts.label + ': ' + String(e)));
  page.on('console', m => { const t = m.text(); if (m.type() === 'error' && !BENIGN.test(t)) errs.push('portal ' + opts.label + ' console: ' + t); });
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(9000);
  await page.goto(base + '/');
  await page.evaluate(m => { S.code = m.code; start(m); }, { code: ADMIN.code, name: ADMIN.name, role: ADMIN.role, teams: null, teamCount: null, tabs: ADMIN.tabs, can: { dashboard: true, upload: false, admin: true }, ui: UI });
  await page.waitForTimeout(300);
  if (opts.dark) await page.evaluate(() => document.body.classList.add('dark'));
  await page.evaluate(() => go('followup', {}));
  await page.waitForFunction(() => document.querySelectorAll('#view table tbody tr').length >= 1);
  await page.waitForTimeout(300);
  return { page, ctx };
}
async function readDrawer(page) {
  return page.evaluate(() => {
    const d = document.getElementById('drawer'), txt = e => (e ? e.textContent : '').replace(/\s+/g, ' ').trim();
    const rows = [...d.querySelectorAll('.facts .frow')];
    const box = d.querySelector('#gsmsBox'), a = box ? box.querySelector('a[href^="sms:"]') : null, row = a ? a.closest('.frow') : null, i = row ? rows.indexOf(row) : -1;
    const cs = a ? getComputedStyle(a) : null, r = a ? a.getBoundingClientRect() : null, f = d.querySelector('.facts').getBoundingClientRect();
    return { labels: rows.map(x => txt(x.children[0])), title: txt(d.querySelector('h2, h3, .dtitle')), nG: box ? box.querySelectorAll('a').length : 0, href: a ? a.getAttribute('href') : null,
      label: a ? txt(a) : null, tip: a ? a.getAttribute('title') : null, aria: a ? a.getAttribute('aria-label') : null, rowLabel: row ? txt(row.children[0]) : null,
      prevLabel: i > 0 ? txt(rows[i - 1].children[0]) : null, h: r ? r.height : 0, w: r ? r.width : 0, inside: r ? r.right <= f.right + 0.5 && r.left >= f.left - 0.5 : null,
      color: cs ? cs.color : null, bg: cs ? cs.backgroundColor : null, overflow: document.documentElement.scrollWidth > window.innerWidth + 1 };
  });
}
async function drawerOf(page, ref) {
  const there = await page.evaluate(r => { const tr = [...document.querySelectorAll('#view table tbody tr')].find(x => (x.textContent || '').includes(r)); if (tr) tr.click(); return !!tr; }, ref);
  if (!there) return null;
  await page.waitForFunction(() => !!document.querySelector('#drawer .facts'), null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(700);
  return readDrawer(page);
}
const closeIt = async page => { await page.evaluate(() => { if (typeof closeDrawer === 'function') closeDrawer(); }); await page.waitForTimeout(250); };
await section('the portal', async () => {
  // ---- 7. a computer
  const c = await openPortal({ label: 'computer' });
  const d = await drawerOf(c.page, '501');
  check('7 on a computer the drawer has no reminder row and no link (a computer has no SMS app to open)', d && d.labels.includes('Guarantor') && d.nG === 0 && !d.labels.some(l => /Guarantor reminder/.test(l)), JSON.stringify(d && [d.labels, d.nG]));
  await c.ctx.close();

  // ---- 8. a phone's browser
  const p = await openPortal({ label: 'phone browser', ua: PHONE_UA, width: 390 });
  let m = await drawerOf(p.page, '501');
  await shot(p.page, 'gsms-portal-phone.png');
  check('8 in a phone\'s browser the drawer has ONE link, in a row "Guarantor reminder" (the portal opens in English) right under the guarantor\'s row',
    m && m.nG === 1 && m.rowLabel === 'Guarantor reminder' && m.prevLabel === 'Guarantor', JSON.stringify(m && [m.nG, m.rowLabel, m.prevLabel, m.labels]));
  const pb = bodyOf(m.href) || {};
  check('8 it is the same message the phone\'s card writes, to the guarantor\'s number', pb.to === '+255715000501' && pb.once === MSG('MDHAMINI 501', 'MDAIWA WA KWANZA', '90,000', '250,000') && pb.twice === pb.once, JSON.stringify(pb));
  check('8 it says SMS and tells what it does, in the language of the page alone', /SMS/.test(m.label) && /guarantor/.test(m.tip) && !/mdhamini| \/ /.test(m.tip) && m.aria === m.tip, JSON.stringify([m.label, m.tip]));
  check('8 it is a finger high (44 pixels or more), inside the card, and the page does not run sideways', m.h >= 44 && m.w >= 44 && m.inside === true && m.overflow === false, JSON.stringify([m.h, m.w, m.inside, m.overflow]));
  check('8 its words stand out from its background in the light theme', contrast(m.color, m.bg) >= 4.5, JSON.stringify([m.color, m.bg, contrast(m.color, m.bg).toFixed(2)]));
  await closeIt(p.page);
  m = await drawerOf(p.page, '502');
  check('8 a customer with no guarantor has no reminder row', m && m.nG === 0 && !m.labels.some(l => /Guarantor reminder/.test(l)), JSON.stringify(m && m.labels));
  await closeIt(p.page);

  // ---- 9. a card opened from a list that knows no guarantor: the register's own answer fills it
  ASKED.length = 0;
  await p.page.evaluate(() => openFollowup({ ref: '503', full_name: 'MDAIWA BILA SALIO', team: 'KONGOWE', contact: '0714000503' }));
  await p.page.waitForFunction(() => !!document.querySelector('#gsmsBox a'), null, { timeout: 9000 }).catch(() => {});
  m = await readDrawer(p.page);
  check('9 the card of a list without the guarantor is filled from the register by the card\'s own answer', m.nG === 1 && bodyOf(m.href).to === '+255715000503' && bodyOf(m.href).once === MSG('MDHAMINI 503', 'MDAIWA BILA SALIO', '20,500', ''), JSON.stringify([m.nG, m.href]));
  check('9 and it asked the server for nothing more than the card already asked', ASKED.filter(f => f === 'comments').length === 1 && !ASKED.includes('followup'), JSON.stringify(ASKED));
  await closeIt(p.page);

  // ---- 9. a slow answer of one card lands after another was opened: the second card shows only its own
  DELAY['501'] = 1500;
  await p.page.evaluate(() => openFollowup({ ref: '501', full_name: 'MDAIWA WA KWANZA', team: 'KONGOWE', contact: '0714000501' }));
  await p.page.waitForTimeout(200);
  await p.page.evaluate(() => openFollowup({ ref: '502', full_name: 'MDAIWA ASIYE NA MDHAMINI', team: 'KONGOWE', contact: '0714000502' }));
  await p.page.waitForTimeout(2200);
  delete DELAY['501'];
  m = await readDrawer(p.page);
  check('9 the late answer of the first card draws nothing on the second (which has no guarantor)', m.nG === 0, JSON.stringify([m.title, m.nG, m.href && bodyOf(m.href)]));
  await p.ctx.close();

  // ---- 8. the dark theme, on a phone
  const k = await openPortal({ label: 'phone browser, dark', ua: PHONE_UA, width: 390, dark: true });
  m = await drawerOf(k.page, '501');
  check('8 in the dark theme its words still stand out from its background', m && m.nG === 1 && contrast(m.color, m.bg) >= 4.5, JSON.stringify(m && [m.color, m.bg, contrast(m.color, m.bg).toFixed(2)]));
  await shot(k.page, 'gsms-portal-phone-dark.png');
  await k.ctx.close();

  // ---- 8. inside the installed app
  const a = await openPortal({ label: 'installed app', bridge: true, width: 390 });
  m = await drawerOf(a.page, '504');
  check('8 inside the installed app the row is there too', m && m.nG === 1 && bodyOf(m.href).to === '+255715000504' && bodyOf(m.href).once === MSG('', 'MDAIWA WA MDHAMINI BILA JINA', '30,000', '45,500'), JSON.stringify(m && [m.nG, m.href]));
  await a.ctx.close();
});
check('8 the words are written the same on both pages', !!textOf(CALL) && textOf(CALL) === textOf(fs.readFileSync(path.join(MOD_DIR, 'gsms.js'), 'utf8')), JSON.stringify([textOf(CALL)]));

check('10 no page error', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close(); srv.close(); console.warn = warn;
if (process.env.VERBOSE) for (const o of ok) console.log('ok    ' + o);
for (const f of fail) console.log('FAIL  ' + f);
console.log(`${ok.length} passed, ${fail.length} failed`);
process.exit(fail.length ? 1 : 0);
