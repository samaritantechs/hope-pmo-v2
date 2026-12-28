/* THE PAYMENT STEPS BY SMS, FROM THE CUSTOMER'S CARD: the REAL public/call.html and the REAL public/app.html in a real browser, talking to the REAL call API
   (api/_lib/call-core.js) and the REAL portal API (api/_lib/portal-core.js) over the repository's own fake database.

     "All customer cards should have messege icon button to send them payment steps whenever needed - so if pressed it should open messege inbox of android phone
      with ready message to the custyomer inbox carrying the kumbkumbu no / ref no already - ive limited the text to keep characters few" -- the owner, 3 Dec 2026
      (handbook Part 201)

   What it proves, on the phone (HOPE Calls):
     1. the sheet of a customer with a number has ONE payment-steps link, in the customer's own call row, and the link is sms:<the customer's number>?body=<the owner's six
        lines with the customer's REF as the Kumb No.>, exactly, with the # of *150*01# encoded (a bare # would cut the message there);
     2. it is a finger wide and high, as tall as the call button beside it, on one line with it, and nothing runs off the card, at 390, 360 and 320 pixels;
     3. the guarantor's row has none (the guarantor's OWN reminder, handbook Part 284, is counted apart and held by guarantor-sms.mjs), the rows of the LIST have no
        message link at all (the list is as it was), and a tap asks the server for nothing;
     4. a customer with no number has no link; a customer on today's Expected sheet and one found by the search have theirs;
     5. a search result that is only a loan application (nothing to pay yet) has none.
   And in the portal:
     6. on a computer the customer's drawer has no such row (there is no SMS app to open);
     7. in a phone's browser, and inside the installed app, the row "Hatua za malipo / Payment steps" stands right under the customer's number with the same link, a
        finger high, readable in the light and in the dark theme; a customer with no number has no row;
     8. the six lines are the same on both pages; no page error.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/pay-sms.mjs

   CHROME overrides the browser path; APP_FILE, MOD_DIR and CALL_FILE run it against another copy of the pages; SHOTS=<dir> saves pictures; VERBOSE=1 lists the points
   that passed. Exit code 0 = all passed. Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import { signedInThisWeek, speaksSwahili, WHOLE_STAFF } from './_phone-signed-in.mjs';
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

/* The owner's six lines, written here a second time ON PURPOSE: the check compares what the pages send with what was ordered, not with the pages' own constant. */
const STEPS = ref => ['JINSI YA KUJILIPIA KUPITIA YAS', 'Piga *150*01# Chagua 4: Lipa Bili', 'Ingiza Namba Ya Kampuni: 373337', 'Kumb No. ' + ref, 'Weka Kiasi, Hakiki Jina Lako', 'Weka Namba Ya Siri'].join('\n');
const linesOf = src => { const m = /var PAY_SMS_LINES = (\[[^\]]*\]);/.exec(src); return m ? m[1] : null; };

const F = (ref, name, arrears, extra = {}) => ({ ref, team: 'KONGOWE', full_name: name, contact: '0714000' + ref, guarantor_name: 'MDHAMINI ' + ref, guarantor_contact: '0715000' + ref,
  arrears, rejesho: 5000, status: 'Defaulter', fu_status: '', ds: '3-12', days_elapsed: 90, last_trans: '2026-07-10', disb_date: '2026-01-09', updated_at: TODAY + 'T05:00:00Z', ...extra });
const book = () => fakeDb({
  teams: [{ team: 'KONGOWE', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'KON123', zone: 'DAR CENTER' }],
  access_codes: [{ code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['followup'] }],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }], roles: [], audit_log: [],
  followup_status: [
    F('501', 'MDAIWA WA KWANZA', 90000),
    F('502', 'MDAIWA BILA NAMBA', 50000, { contact: '' }),                                  // no number of their own: a guarantor's only
    F('503', 'MDAIWA MWENYE NAMBA NDEFU', 20000, { contact: '255714000503' }),              // the longest form a number is stored in
    F('601', 'ALIYEMALIZA DENI', null, { status: null, rejesho: 200, ds: '11-12' }),        // has left the defaulters file: found by the search only
    F('504', 'MDAIWA WA NAMBA MBILI', 15000, { contact: '0714000504/0765111222' }),         // two numbers typed into ONE cell: not one number, so not one conversation
  ],
  followup_comments: [], defaulter_snapshots: [],
  repayment_snapshots: [{ ref: '111', full_name: 'MTEJA WA LEO', contact: '0712000111', guarantor_name: '', guarantor_contact: '', team: 'KONGOWE', payment_expected: 1000, arrears: 0, todays_status: 'UNPAID',
    due_summary: '2-6', snapshot_type: 'today', snapshot_date: TODAY, upload_batch: 'bt', created_at: TODAY + 'T04:00:00Z' }],
  demand_notices: [],
  loans: [{ loan_id: '7001', docket_no: 'D-7001', track_no: 'T-1', full_name: 'MWOMBAJI MPYA', contact: '0716000701', guarantor_name: 'MDHAMINI 7001', guarantor_contact: '0717000701', team: 'KONGOWE',
    stage: 'unassessed', principal_amt: null, requested_amt: 500000, approved_date: null, disb_date: null, created_at: TODAY + 'T03:00:00Z' },
    { loan_id: '7002', docket_no: 'D-7002', track_no: 'T-2', full_name: 'MKOPO ULIOKWISHA TOLEWA', contact: '0716000702', guarantor_name: 'MDHAMINI 7002', guarantor_contact: '0717000702', team: 'KONGOWE',
      stage: 'disbursed', principal_amt: 800000, requested_amt: 800000, approved_date: '2026-11-20', disb_date: '2026-11-21', created_at: '2026-11-18T03:00:00Z' },
    { loan_id: '7003', docket_no: 'D-7003', track_no: 'T-3', full_name: 'MKOPO ULIOIDHINISHWA TU', contact: '0716000703', guarantor_name: 'MDHAMINI 7003', guarantor_contact: '0717000703', team: 'KONGOWE',
      stage: 'approved', principal_amt: 600000, requested_amt: 600000, approved_date: TODAY, disb_date: null, created_at: '2026-11-25T03:00:00Z' }],
  call_users: [], staff_registry: [{ id: 'CK01/2026', name: 'JUMA ISSA', phone: '0712999999', status: 'Active', ...WHOLE_STAFF }], call_logs: [], received_payments: [], complaints: [], customer_locations: [],
});
const phoneDb = book(), portalDb = book();
await callApi(phoneDb, 'api_callRegister', ['dF', '', '', '', '0712999999', 'KON123', 'CK01/2026'], NOW);
const ADMIN = { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['followup'] };
const CALLED = [], ASKED = [];                                     // every function the phone page and the portal page asked their servers for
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
      try { out = fn === 'followup' ? await portalApi(portalDb, ADMIN, fn, args || {}, Date.now()) : { rows: [] }; }
      catch (e) { res.writeHead(e.status || 500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: String((e && e.message) || e) })); return; }
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, ...out, workspace: 'hopepmo' }));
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
/* A desktop browser has no SMS app: a tap on the link can make it say "Failed to launch 'sms:...' because the scheme does not have a registered handler": not a page error. What the tap
   was handed is read from the click itself (window.__sms), not from that line. */
const BENIGN = /favicon|status of 404|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|brand|status of 500|status of 403|Failed to launch/i;
const shot = async (page, name) => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, name) }); } };
const PHONE_UA = 'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

/* What an SMS app is handed, read the two ways such apps read it: (a) the link taken apart by the browser's own URL parser and decoded once; (b) the whole part after
   "sms:" decoded once, cut at "?", and the body decoded AGAIN (the Android Open Source messaging app does this: a text that held a % or a + would be damaged by it). */
function bodyOf(href) {
  const m = /^sms:([^?]*)\?body=(.*)$/.exec(href || '');
  if (!m) return null;
  const once = decodeURIComponent(m[2]);
  const ssp = decodeURIComponent(href.slice(4)), q = ssp.slice(ssp.indexOf('?') + 1);
  const twice = decodeURIComponent(q.split('&').filter(p => p.startsWith('body='))[0].slice(5).replace(/\+/g, ' '));
  return { to: m[1], once, twice, raw: m[2] };
}

async function openPhone(width) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
  await signedInThisWeek(ctx);   // Part 211: a fresh browser is signed out by the weekly rule; this check is not about that
  await speaksSwahili(ctx);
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
    const box = e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
    const rows = [...c.querySelectorAll('.callrow')];
    /* THE PAYMENT-STEPS LINKS ALONE. Since Part 284 (22 Dec 2026) the guarantor's row carries a reminder link of its own (class gsms here; the row "Ukumbusho kwa mdhamini /
       Guarantor reminder" in the portal's drawer). That link is tools/browser-checks/guarantor-sms.mjs's to hold; it is counted apart (nGsms), so that this check still
       fails on a payment-steps link that is doubled, missing or in the guarantor's row. Until 27 Dec 2026 every sms: link was counted, and thirteen points failed on it. */
    const isPay = x => !x.classList.contains('gsms');
    const every = [...body.querySelectorAll('a[href^="sms:"]')], sms = every.filter(isPay);
    const a = sms[0] || null, row = a ? a.closest('.callrow') : null, tel = row ? row.querySelector('a[href^="tel:"]') : null;
    const cs = a ? getComputedStyle(a) : null;
    return {
      title: txt(c.querySelector('.sheet-title')), text: txt(c), nSms: sms.length, nGsms: every.length - sms.length, nRows: rows.length,
      href: a ? a.getAttribute('href') : null, parsed: a ? a.href : null, label: a ? txt(a) : null, tip: a ? a.getAttribute('title') : null, aria: a ? a.getAttribute('aria-label') : null,
      inFirstRow: !!a && rows[0] === row, afterCall: !!a && !!tel && tel.nextElementSibling === a,
      smsBox: a ? box(a) : null, telBox: tel ? box(tel) : null, cardBox: box(c), telText: tel ? txt(tel) : null,
      telClipped: tel ? tel.scrollWidth > tel.clientWidth + 1 : null, smsClipped: a ? a.scrollWidth > a.clientWidth + 1 : null,
      cardOverflows: c.scrollWidth > c.clientWidth + 1, pageOverflows: document.documentElement.scrollWidth > window.innerWidth + 1,
      color: cs ? cs.color : null, bg: cs ? cs.backgroundColor : null, deco: cs ? cs.textDecorationLine : null,
      guarantorRowHasSms: rows.slice(1).some(r => [...r.querySelectorAll('a[href^="sms:"]')].some(isPay)),
      tels: [...c.querySelectorAll('.callrow a[href^="tel:"]')].map(x => txt(x)), noNumber: /Hana namba/.test(txt(rows[0])),
    };
  });
}
const closeSheet = async page => { await page.evaluate(() => { const x = document.getElementById('sheetClose'); if (x) x.click(); }); await page.waitForTimeout(350); };
const lum = c => { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || ''); if (!m) return null; const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(+m[1]) + 0.7152 * f(+m[2]) + 0.0722 * f(+m[3]); };
const contrast = (a, b) => { const x = lum(a), y = lum(b); if (x == null || y == null) return 0; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
function layout(tag, s) {
  check(tag + ' the message button is a finger wide and high (44 pixels or more each way)', s.smsBox && s.smsBox.w >= 44 && s.smsBox.h >= 44, JSON.stringify(s.smsBox));
  check(tag + ' it stands on one line with the call button, as tall as it, to its right', s.smsBox && s.telBox && Math.abs(s.smsBox.t - s.telBox.t) < 1.5 && Math.abs(s.smsBox.h - s.telBox.h) < 1.5 && s.smsBox.l >= s.telBox.r,
    JSON.stringify([s.telBox, s.smsBox]));
  check(tag + ' both buttons are inside the card and nothing runs off it or off the page', s.smsBox && s.smsBox.r <= s.cardBox.r + 0.5 && s.telBox.l >= s.cardBox.l - 0.5 && !s.cardOverflows && !s.pageOverflows,
    JSON.stringify([s.cardBox, s.smsBox, s.cardOverflows, s.pageOverflows]));
  check(tag + ' neither button\'s words are cut', s.telClipped === false && s.smsClipped === false, JSON.stringify([s.telClipped, s.smsClipped, s.telText]));
}

try {
// ================================================================ the phone (HOPE Calls)
{
  const { page, ctx } = await openPhone(390);
  await tab(page, 'def');
  // ---- 3 (first half). the LIST is as it was: a row has its one call button and no message link
  const list = await page.evaluate(() => ({ rows: document.querySelectorAll('.crow').length, sms: document.querySelectorAll('.crow a[href^="sms:"], .crow .smsbtn').length,
    calls: document.querySelectorAll('.crow a.callbtn').length }));
  check('3 the rows of the list carry no message link (the list is as it was)', list.rows >= 3 && list.sms === 0 && list.calls >= 2, JSON.stringify(list));

  // ---- 1. the link itself
  const before = CALLED.length;
  let s = await sheet(page, '501');
  await shot(page, 'pay-sms-phone-390.png');
  check('1 the customer\'s sheet has ONE payment-steps link', s && s.nSms === 1, JSON.stringify(s && [s.nSms, s.nGsms, s.title]));
  check('1 it is in the customer\'s own call row, right after the call button', s.inFirstRow && s.afterCall, JSON.stringify([s.inFirstRow, s.afterCall]));
  const b = bodyOf(s.href) || {};
  check('1 it is addressed to the customer\'s own number, in the form the call button dials', b.to === '+255714000501' && /Mteja \u00B7 0714000501/.test(s.telText), JSON.stringify([b.to, s.telText]));
  check('1 the message is the owner\'s six lines with the customer\'s REF as the Kumb No., exactly', b.once === STEPS('501'), JSON.stringify(b.once));
  check('1 it is the same message whichever way an SMS app reads the link (decoded once, or twice)', b.twice === STEPS('501') && bodyOf(s.parsed) && bodyOf(s.parsed).once === STEPS('501'), JSON.stringify([b.twice, s.parsed]));
  check('1 the # of *150*01# is encoded: a bare # would cut the message there', !!b.raw && !/#/.test(s.href) && /\*150\*01%23/.test(b.raw) && /%0A/.test(b.raw) && !/[\n\r]/.test(s.href), b.raw);
  check('1 the button says SMS and tells what it does, in the language chosen alone', /SMS/.test(s.label) && /hatua za malipo/.test(s.tip) && !/payment steps/.test(s.tip) && s.aria === s.tip, JSON.stringify([s.label, s.tip, s.aria]));
  check('1 it reads as a live button: its words stand out from its background, and it is not underlined', contrast(s.color, s.bg) >= 4.5 && s.deco === 'none', JSON.stringify([s.color, s.bg, contrast(s.color, s.bg).toFixed(2), s.deco]));
  // ---- 2. the layout at a common phone's width
  layout('2 at 390 pixels:', s);
  // ---- 3. the guarantor's row has none; opening the sheet asked for the customer's history and nothing else; a tap asks for nothing
  check('3 the guarantor\'s row has no payment-steps link (its own reminder is the guarantor check\'s), and both call buttons are still there', s.guarantorRowHasSms === false && s.tels.length === 2 && /Mteja/.test(s.tels[0]) && /Mdhamini/.test(s.tels[1]), JSON.stringify(s.tels));
  const opened = CALLED.slice(before);
  check('3 opening the sheet asked the server for the customer\'s history and nothing else', opened.length >= 1 && opened.every(f => f === 'api_callComments'), JSON.stringify(opened));
  await closeSheet(page);

  // ---- 4. no number: no link
  s = await sheet(page, '502');
  check('4 a customer with no number of their own has no payment-steps link (the sheet says "Hana namba")', s && s.nSms === 0 && s.noNumber && s.tels.length === 1 && /Mdhamini/.test(s.tels[0]), JSON.stringify(s && [s.nSms, s.noNumber, s.tels]));
  await closeSheet(page);
  // ---- 4. the longest stored form of a number
  s = await sheet(page, '503');
  check('4 a number stored with 255 in front is addressed once, with one +', s && bodyOf(s.href).to === '+255714000503' && bodyOf(s.href).once === STEPS('503'), JSON.stringify(s && s.href));
  layout('2 at 390 pixels, a twelve-digit number:', s);
  await closeSheet(page);
  // ---- 4. two numbers typed into ONE cell: the call button is what it always was, and there is NO message link (the two numbers glued together are nobody's conversation)
  s = await sheet(page, '504');
  check('4 a customer whose cell holds TWO numbers has no payment-steps link, and the call button is still there as it was', s && s.nSms === 0 && s.tels.length === 2 && /Mteja/.test(s.tels[0]) && /Mdhamini/.test(s.tels[1]), JSON.stringify(s && [s.nSms, s.tels]));
  await closeSheet(page);
  // ---- 4. a customer on today's Expected sheet
  await tab(page, 'today');
  s = await sheet(page, '111');
  check('4 a customer on today\'s Expected sheet has the link, with their own REF', s && s.nSms === 1 && bodyOf(s.href).to === '+255712000111' && bodyOf(s.href).once === STEPS('111'), JSON.stringify(s && [s.nSms, s.href]));
  await closeSheet(page);
  // ---- 4 and 5. the search: a customer who left the file has it; a loan application has none
  const find = async (q, ref) => { await page.fill('#listQ', ''); await page.type('#listQ', q, { delay: 5 });
    await page.waitForFunction(r => !!document.querySelector('.crow[data-ref="' + r + '"]'), ref, { timeout: 9000 }).catch(() => {}); await page.waitForTimeout(700); };
  await find('ALIYEMALIZA', '601');
  s = await sheet(page, '601');
  check('4 a customer the search found (one who has left the defaulters file) has the link, with their own REF', s && s.nSms === 1 && bodyOf(s.href).once === STEPS('601'), JSON.stringify(s && [s.nSms, s.href, s.text.slice(0, 120)]));
  await closeSheet(page);
  await find('MWOMBAJI', '7001');
  s = await sheet(page, '7001');
  check('5 a search result that is only a loan application is found and can be rung', s && /MWOMBAJI MPYA/.test(s.title) && s.tels.length >= 1 && /unassessed/.test(s.text), JSON.stringify(s && [s.title, s.tels, s.text.slice(0, 160)]));
  check('5 and it has NO payment-steps link: there is nothing to pay yet', s && s.nSms === 0, JSON.stringify(s && s.nSms));
  await shot(page, 'pay-sms-phone-application.png');
  await closeSheet(page);
  // ---- 5. a loan that is RUNNING (paid out) has a REF a payment is made against: the link is there; one that is only approved is not paid out yet: none
  await find('MKOPO', '7002');
  s = await sheet(page, '7002');
  check('5 a loan that is running (paid out), found by the search, HAS the message link, with its own REF as the Kumb No.', s && /MKOPO ULIOKWISHA TOLEWA/.test(s.title) && s.nSms === 1 && bodyOf(s.href).to === '+255716000702' && bodyOf(s.href).once === STEPS('7002'), JSON.stringify(s && [s.title, s.nSms, s.href]));
  await closeSheet(page);
  s = await sheet(page, '7003');
  check('5 a loan that is only approved (not paid out yet) has NO payment-steps link, and can still be rung', s && /MKOPO ULIOIDHINISHWA TU/.test(s.title) && s.nSms === 0 && s.tels.length >= 1, JSON.stringify(s && [s.title, s.nSms, s.tels]));
  await closeSheet(page);
  await ctx.close();
}
// ---- 3 (second half). a tap, on a page of its own and LAST: a desktop browser has no SMS app, and once it has tried to launch one, typed input no longer reaches the page
// (seen while this check was written: the search box stayed empty). On a phone the installed app hands the link to the SMS app and the page is never navigated.
{
  const { page, ctx } = await openPhone(390);
  await tab(page, 'def');
  const s = await sheet(page, '501');
  check('3 the sheet for the tap is open', s && s.nSms === 1, JSON.stringify(s && s.nSms));
  const mark = CALLED.length;
  await page.evaluate(() => { window.__sms = []; document.addEventListener('click', e => { const a = e.target && e.target.closest ? e.target.closest('a[href^="sms:"]') : null; if (a) window.__sms.push(a.href); }, true); });
  await page.click('#sheetBody a.smsbtn:not(.gsms)');
  await page.waitForTimeout(600);
  const tapped = await page.evaluate(() => ({ hrefs: window.__sms, sheet: !!document.querySelector('#sheetBody .sheet-card .sheet-title'), url: location.pathname }));
  check('3 a tap follows the link (the phone\'s SMS app is what opens it) and the sheet stays where it was', tapped.hrefs.length === 1 && bodyOf(tapped.hrefs[0]).once === STEPS('501') && tapped.sheet && tapped.url === '/call', JSON.stringify(tapped));
  check('3 a tap asks the server for nothing', CALLED.slice(mark).length === 0, JSON.stringify(CALLED.slice(mark)));
  await ctx.close();
}
// ---- 2. narrower phones
for (const w of [360, 320]) {
  const { page, ctx } = await openPhone(w);
  await tab(page, 'def');
  let s = await sheet(page, '501');
  check('2 at ' + w + ' pixels the link is there', s && s.nSms === 1, JSON.stringify(s && s.nSms));
  if (s && s.nSms === 1) layout('2 at ' + w + ' pixels:', s);
  await shot(page, 'pay-sms-phone-' + w + '.png');
  await closeSheet(page);
  s = await sheet(page, '503');
  if (s && s.nSms === 1) layout('2 at ' + w + ' pixels, a twelve-digit number:', s);
  await closeSheet(page);
  s = await sheet(page, '504');
  check('4 at ' + w + ' pixels a cell with two numbers has no payment-steps link and the card holds', s && s.nSms === 0 && !s.cardOverflows && !s.pageOverflows, JSON.stringify(s && [s.nSms, s.cardOverflows, s.pageOverflows]));
  await ctx.close();
}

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
async function drawerOf(page, ref) {
  ASKED.length = 0;
  const there = await page.evaluate(r => { const tr = [...document.querySelectorAll('#view table tbody tr')].find(x => (x.textContent || '').includes(r)); if (tr) tr.click(); return !!tr; }, ref);
  if (!there) return null;
  await page.waitForFunction(() => !!document.querySelector('#drawer .facts'), null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(500);
  return page.evaluate(() => {
    const d = document.getElementById('drawer'), txt = e => (e ? e.textContent : '').replace(/\s+/g, ' ').trim();
    const rows = [...d.querySelectorAll('.facts .frow')];
    // the payment-steps links alone: the guarantor's reminder row (Part 284) is the guarantor check's, and is counted apart (nGsms)
    const rowOf = x => x.closest('.frow'), isPay = x => !/Guarantor reminder/.test(txt(rowOf(x) && rowOf(x).children[0]));
    const every = [...d.querySelectorAll('a[href^="sms:"]')], pay = every.filter(isPay);
    const a = pay[0] || null, row = a ? rowOf(a) : null, i = row ? rows.indexOf(row) : -1;
    const cs = a ? getComputedStyle(a) : null, r = a ? a.getBoundingClientRect() : null, f = d.querySelector('.facts').getBoundingClientRect();
    return { labels: rows.map(x => txt(x.children[0])), nSms: pay.length, nGsms: every.length - pay.length, href: a ? a.getAttribute('href') : null, label: a ? txt(a) : null,
      tip: a ? a.getAttribute('title') : null, aria: a ? a.getAttribute('aria-label') : null, rowLabel: row ? txt(row.children[0]) : null, prevLabel: i > 0 ? txt(rows[i - 1].children[0]) : null,
      tel: (d.querySelector('.facts a[href^="tel:"]') || { getAttribute: () => null }).getAttribute('href'),
      h: r ? r.height : 0, w: r ? r.width : 0, inside: r ? r.right <= f.right + 0.5 && r.left >= f.left - 0.5 : null, color: cs ? cs.color : null, bg: cs ? cs.backgroundColor : null,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1 };
  });
}
{
  // ---- 6. a computer
  const { page, ctx } = await openPortal({ label: 'computer' });
  const d = await drawerOf(page, '501');
  const asked = ASKED.slice();
  check('6 on a computer the customer\'s drawer opens with the customer\'s number', d && d.labels.includes('Contact') && d.tel === 'tel:+255714000501', JSON.stringify(d && [d.labels, d.tel]));
  check('6 and it has NO payment-steps row and no message link of any kind (a computer has no SMS app to open)', d && d.nSms === 0 && d.nGsms === 0 && !d.labels.some(l => /Payment steps/.test(l)), JSON.stringify(d && [d.nSms, d.nGsms, d.labels]));
  await shot(page, 'pay-sms-portal-computer.png');
  await ctx.close();

  // ---- 7. a phone's browser
  const p = await openPortal({ label: 'phone browser', ua: PHONE_UA, width: 390 });
  let m = await drawerOf(p.page, '501');
  check('7 in a phone\'s browser the drawer has ONE payment-steps link, in a row "Payment steps" (the portal opens in English) right under the customer\'s number',
    m && m.nSms === 1 && m.rowLabel === 'Payment steps' && m.prevLabel === 'Contact', JSON.stringify(m && [m.nSms, m.rowLabel, m.prevLabel, m.labels]));
  const pb = bodyOf(m.href) || {};
  check('7 it is addressed to the customer\'s number and carries the owner\'s six lines with the customer\'s REF, exactly', pb.to === '+255714000501' && pb.once === STEPS('501') && pb.twice === STEPS('501') && !/#/.test(m.href), JSON.stringify(m.href));
  check('7 it says SMS and tells what it does, in the language of the page alone', /SMS/.test(m.label) && /payment steps/.test(m.tip) && !/hatua za malipo| \/ /.test(m.tip) && m.aria === m.tip, JSON.stringify([m.label, m.tip]));
  check('7 it is a finger high (44 pixels or more), inside the card, and the page does not run sideways', m.h >= 44 && m.w >= 44 && m.inside === true && m.overflow === false, JSON.stringify([m.h, m.w, m.inside, m.overflow]));
  check('7 its words stand out from its background in the light theme', contrast(m.color, m.bg) >= 4.5, JSON.stringify([m.color, m.bg, contrast(m.color, m.bg).toFixed(2)]));
  check('7 drawing the row asks the server for nothing more than the drawer already asked', JSON.stringify(ASKED.slice().sort()) === JSON.stringify(asked.sort()), JSON.stringify([asked, ASKED]));
  await shot(p.page, 'pay-sms-portal-phone.png');
  await p.page.evaluate(() => closeDrawer && closeDrawer()).catch(() => {});
  await p.page.waitForTimeout(250);
  m = await drawerOf(p.page, '502');
  check('7 a customer with no number has no payment-steps row', m && m.nSms === 0 && !m.labels.includes('Contact') && !m.labels.some(l => /Payment steps/.test(l)), JSON.stringify(m && m.labels));
  await p.ctx.close();

  // ---- 7. the dark theme, on a phone
  const k = await openPortal({ label: 'phone browser, dark', ua: PHONE_UA, width: 390, dark: true });
  m = await drawerOf(k.page, '501');
  check('7 in the dark theme its words still stand out from its background', m && m.nSms === 1 && contrast(m.color, m.bg) >= 4.5, JSON.stringify(m && [m.color, m.bg, contrast(m.color, m.bg).toFixed(2)]));
  await shot(k.page, 'pay-sms-portal-phone-dark.png');
  await k.ctx.close();

  // ---- 7. inside the installed app (its bridge is in the window), whatever the browser calls itself
  const a = await openPortal({ label: 'installed app', bridge: true, width: 390 });
  m = await drawerOf(a.page, '503');
  check('7 inside the installed app the row is there too, with that customer\'s own number and REF', m && m.nSms === 1 && bodyOf(m.href).to === '+255714000503' && bodyOf(m.href).once === STEPS('503'), JSON.stringify(m && [m.nSms, m.href]));
  await a.ctx.close();
}
// ---- 8. one text on both pages
check('8 the six lines are written the same on both pages', !!linesOf(CALL) && linesOf(CALL) === linesOf(APP), JSON.stringify([linesOf(CALL), linesOf(APP)]));
} catch (e) { fail.push('the check stopped: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ').slice(0, 400)); }

check('8 no page error', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close(); srv.close(); console.warn = warn;
if (process.env.VERBOSE) for (const o of ok) console.log('ok    ' + o);
for (const f of fail) console.log('FAIL  ' + f);
console.log(`${ok.length} passed, ${fail.length} failed`);
process.exit(fail.length ? 1 : 0);
