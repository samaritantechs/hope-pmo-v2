/* THE EXTRA FOLLOWUP CHECKLIST ON THE PHONE'S SHEET: the REAL public/call.html and the REAL public/mod/callextra.js in a real browser, talking to the REAL call API
   (api/_lib/call-core.js) over the repository's own fake database. Handbook Part 180.

     "Why 18+ has no extra followup" -- the owner, 30 Nov 2026, with the phone's sheet of a customer who wears the circled 18

   What it proves, on the phone's own viewport:
     1. A SHEET WHOSE ROW WEARS THE 18 SHOWS THE CHECKLIST BY ITSELF ("We shouldnt have the funga and fungua for extra followup checklist : just drop it auto" -- the owner, 30 Nov 2026):
        the sheet is on screen at once, with the card between the facts and the history saying it is loading and with NO button to open or close it; at that moment nothing of the checklist has
        been asked (the sheet never waits for it); a moment later, with no tap, the module is fetched once and the checklist asked once, AFTER the sheet's own history request; a sheet whose row does
        not wear the 18 has no card and asks nothing of the checklist (the request log is the witness);
     2. the card draws the seven reasons in the owner's order and words, a comment, Save, the papers and the limits;
     3. TICKING AND COMMENTING marks it "not saved yet"; SAVE sends the ticks and the comment and the card is drawn again from the answer, with who marked it;
     4. A PHOTO is shrunk by the page to a JPEG under the limit and sent with an id made when it was chosen; THE ANSWER IS LOST ON THE WAY (the request reaches the server, the page never sees
        the answer) and the page sends it again: ONE paper is saved, and the screen shows one;
     5. A PHOTO OPENS on the sheet itself, as a picture that really decoded; it can be closed;
     6. TAKING A PAPER OFF IS TWO TAPS: the first only asks (no request), the second does it; the list and the database are empty after;
     7. A LOCKED CHECKLIST (the audit has closed it) is drawn with every box and the comment off, no Save, no way to add or take off a paper, and the words that say to keep following the
        customer up; its PDF still opens: handed to the browser's download in a browser, and to the app's own bridge (saveBase64) inside the app;
     8. ONE REQUEST FOR ONE OPENING: a sheet opened again asks once more and never fetches the module again; a sheet opened and closed inside the moment is never asked for; a sheet that is closed
        and another opened shows the other customer's own checklist, never the first one's;
     9. THE LAYOUT: no horizontal overflow at 390 and 360 pixels, every tick row and button at least 44 pixels high;
    10. NOT ONE WORD STAFF MUST NOT READ appears on the sheet in any of these states (test/staff-words.mjs);
    11. no page error;
    12. WHAT CANNOT BE SHOWN IS SAID ON THE CARD, WITH A WAY TO TRY AGAIN, AND THE REST OF THE SHEET GOES ON WORKING: a request that fails (the server's words, as text) and a module that
        cannot be fetched; Try again fills the card.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/call-extra.mjs

   CHROME overrides the browser path; CALL_CORE runs it against another copy of the server code (a file beside call-core.js); APP_FILE runs it against another copy of the call page; MOD_FILE against
   another copy of the module; SHOTS=<dir> saves pictures. Exit code 0 = everything passed. Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import { signedInThisWeek, WHOLE_STAFF } from './_phone-signed-in.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { EXTRA_FOLLOWUP_RPC } = await import(path.join(ROOT, 'test/snapshot-totals-rpc.mjs'));
const { findWords } = await import(path.join(ROOT, 'test/staff-words.mjs'));
const { callApi } = await import(process.env.CALL_CORE || path.join(ROOT, 'api/_lib/call-core.js'));
const PAGE = fs.readFileSync(process.env.APP_FILE || path.join(ROOT, 'public/call.html'), 'utf8');
const MODULE = fs.readFileSync(process.env.MOD_FILE || path.join(ROOT, 'public/mod/callextra.js'), 'utf8');
const NOW = Date.now();
const EAT = NOW + 3 * 3600 * 1000;
const dayAgo = n => new Date(EAT - n * 86400000).toISOString().slice(0, 10);
const TODAY = dayAgo(0), OLD = dayAgo(600), RECENT = dayAgo(100);

const PDF_B64 = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'latin1').toString('base64');
const PDF_ID = '11111111-2222-4333-8444-555555555555';
const deck = (ref, chronic, arrears) => ({ ref, full_name: 'MTEJA ' + ref, contact: '0714000' + ref, guarantor_name: 'MDHAMINI ' + ref, guarantor_contact: '0715000' + ref, team: 'KONGOWE', branch: 'BR', zone: 'DAR CENTER',
  status: 'Chronic', ds: '3-12', dc: 4, days_elapsed: 400, arrears, balance: 90000, disb_date: '2024-01-05', expire_date: '2024-04-05', chronic_date: chronic, last_trans_date: '2024-02-01',
  snapshot_type: 'current', weekday: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(EAT).getUTCDay()], snapshot_date: TODAY, upload_batch: 'b-' + TODAY, created_at: TODAY + 'T05:00:00Z' });
const reg = (ref, arrears) => ({ ref, team: 'KONGOWE', full_name: 'MTEJA ' + ref, contact: '0714000' + ref, guarantor_name: 'MDHAMINI ' + ref, guarantor_contact: '0715000' + ref, arrears, rejesho: 3000,
  status: 'Chronic', fu_status: '', ds: '3-12', days_elapsed: 400, disb_date: '2024-01-05', updated_at: TODAY + 'T05:00:00Z' });

const db = fakeDb({
  teams: [{ team: 'KONGOWE', zone: 'DAR CENTER', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'KON123' }],
  access_codes: [], roles: [], settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  repayment_snapshots: [],
  defaulter_snapshots: [deck('501', OLD, 30000), deck('502', RECENT, 20000), deck('503', RECENT, 10000), deck('504', OLD, 40000)],
  followup_status: [reg('501', 30000), reg('502', 20000), reg('503', 10000), reg('504', 40000)],
  followup_comments: [], demand_notices: [], loans: [], call_users: [], staff_registry: [{ id: 'CK01/2026', name: 'JUMA ISSA', phone: '0712999999', status: 'Active', ...WHOLE_STAFF }], call_logs: [], received_payments: [], complaints: [], customer_locations: [], audit_log: [],
  writeoff_cases: [
    { ref: '502', team: 'KONGOWE', full_name: 'MTEJA 502', reasons: [3], comment: 'Ana barua ya mahakama.', marked_by: 'ASHA JUMA', marked_at: TODAY + 'T06:00:00Z', updated_by: 'ASHA JUMA', updated_at: TODAY + 'T06:00:00Z' },
    { ref: '504', team: 'KONGOWE', full_name: 'MTEJA 504', reasons: [1], comment: 'Amefariki; cheti kipo.', marked_by: 'ASHA JUMA', marked_at: TODAY + 'T06:00:00Z', updated_by: 'ASHA JUMA', updated_at: TODAY + 'T06:00:00Z',
      confirmed_at: TODAY + 'T07:00:00Z', confirmed_by: 'THE ADMIN', confirmed_arrears: 40000, confirmed_note: 'siri ya bodi' },
  ],
  writeoff_files: [{ id: PDF_ID, ref: '504', name: 'hukumu.pdf', mime: 'application/pdf', bytes: Buffer.from(PDF_B64, 'base64').length, data: PDF_B64, uploaded_by: 'ASHA JUMA', uploaded_at: TODAY + 'T06:30:00Z' }],
}, { rpc: EXTRA_FOLLOWUP_RPC });
await callApi(db, 'api_callRegister', ['dF', '', '', '', '0712999999', 'KON123', 'CK01/2026'], NOW);
const warn = console.warn; console.warn = () => {};

/* THE REQUEST LOG: every function the page asked of /api/call, and every file it fetched, in order. */
const reqs = [], files = [];
const mark = () => reqs.length;
const since = (m, re) => reqs.slice(m).filter(f => re.test(f.fn));
const trouble = { failCase: 0, failModule: 0 };       // point 12: the next N checklist requests fail; the next N fetches of the module fail
const srv = http.createServer((req, res) => {
  if (req.url === '/' || req.url.startsWith('/call')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(PAGE); return; }
  if (req.url.startsWith('/mod/callextra.js')) {
    files.push(req.url);
    if (trouble.failModule > 0) { trouble.failModule--; res.writeHead(503); res.end(''); return; }
    res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(MODULE); return;
  }
  if (req.url === '/api/call') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', async () => {
      const { fn, args } = JSON.parse(b || '{}');
      reqs.push({ fn, args: (args || []).slice(1) });
      if (fn === 'api_callExtraCase' && trouble.failCase > 0) {
        trouble.failCase--;
        res.writeHead(500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: 'Seva <b>haijibu</b> kwa sasa. / The server is not answering for now.' })); return;
      }
      let out, status = 200;
      try { out = await callApi(db, fn, ['dF'].concat((args || []).slice(1)), NOW); }
      catch (e) { out = { ok: false, error: String((e && e.message) || e) }; status = e && e.status ? e.status : 500; }
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(status === 200 ? (out == null ? { ok: true } : (out.ok === false ? out : { ok: true, ...out })) : out));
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
const BENIGN = /favicon|status of 404|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource/i;
const shot = (page, name) => (process.env.SHOTS ? page.screenshot({ path: path.join(process.env.SHOTS, name) }) : null);

async function open(label, viewport = { width: 390, height: 800 }, init = null) {
  const ctx = await browser.newContext({ viewport, acceptDownloads: true });
  await signedInThisWeek(ctx);   // Part 211: a fresh browser is signed out by the weekly rule; this check is not about that
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(9000);
  await page.goto(base + '/');
  await page.waitForFunction(() => !!document.getElementById('listQ') && typeof S === 'object' && !!S.user, null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(900);
  return { page, ctx };
}
async function search(page, q, ref) {
  await page.fill('#listQ', '');
  await page.type('#listQ', q, { delay: 5 });
  await page.waitForFunction(r => !!document.querySelector('.crow[data-ref="' + r + '"]'), ref, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(500);
}
async function sheet(page, ref) {
  await page.evaluate(r => { const el = document.querySelector('.crow[data-ref="' + r + '"] .crow-main') || document.querySelector('.crow[data-ref="' + r + '"]'); el.click(); }, ref);
  await page.waitForFunction(() => !!document.querySelector('.sheet-card .sheet-title'), null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(400);
}
/** The card filled by itself: the seven boxes are on the sheet. */
const filled = async page => { await page.waitForFunction(() => !!document.querySelector('#hxBody input.hxcb'), null, { timeout: 9000 }).catch(() => {}); await page.waitForTimeout(250); };
const closeSheet = async page => { await page.evaluate(() => { if (typeof closeSheet === 'function') closeSheet(); else history.back(); }); await page.waitForTimeout(350); };
const sheetText = page => page.evaluate(() => { const b = document.getElementById('sheetBody'); return b ? b.innerText + ' ' + b.innerHTML : ''; });
const words = async (page, what) => { const t = await sheetText(page); const w = findWords(t); check('10 ' + what + ': no word staff must not read on the sheet', w.length === 0, JSON.stringify(w)); };
const toastText = page => page.evaluate(() => { const t = document.getElementById('toast'); return t && t.style.display !== 'none' ? t.textContent : ''; });
const waitToast = async (page, re) => { await page.waitForFunction(r => { const t = document.getElementById('toast'); return !!t && t.style.display !== 'none' && new RegExp(r).test(t.textContent); }, re.source, { timeout: 9000 }).catch(() => {}); return toastText(page); };

/** A PNG of noise, big enough that the page has to shrink it in steps (3 bytes a pixel, 1800 by 1350). */
function noisePng(w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; crypto.randomFillSync(raw.subarray(y * (w * 3 + 1) + 1, (y + 1) * (w * 3 + 1))); }
  const crcT = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 1 })), chunk('IEND', Buffer.alloc(0))]);
}

// ============ 1. the field officer: the checklist shows by itself
{
  const { page, ctx } = await open('field officer');
  await search(page, 'MTEJA 501', '501');
  const m0 = mark();
  // the tap that opens the sheet and a look at it, in ONE turn of the page: what is on screen before anything could have been asked
  const atOnce = await page.evaluate(r => {
    const el = document.querySelector('.crow[data-ref="' + r + '"] .crow-main') || document.querySelector('.crow[data-ref="' + r + '"]'); el.click();
    const b = document.getElementById('hxBox'), cards = [...document.querySelectorAll('.sheet-card')];
    return { shown: document.getElementById('sheet').style.display, has: !!b, ref: b && b.getAttribute('data-ref'), body: b ? b.querySelector('#hxBody').textContent.trim() : null,
      buttons: b ? b.querySelectorAll('button').length : -1, title: !!document.querySelector('.sheet-card .sheet-title'), facts: document.querySelectorAll('.factrow').length,
      order: cards.map(c => c.id || (c.querySelector('.sheet-title') || {}).textContent || '').map(t => String(t).replace(/\s+/g, ' ').slice(0, 24)), mod: typeof window.HX };
  }, '501');
  check('1 the sheet is on screen at once, whole: its title, its facts and the checklist card', atOnce.shown === 'flex' && atOnce.title && atOnce.facts >= 3 && atOnce.has && atOnce.ref === '501', JSON.stringify(atOnce));
  check('1 the card sits between the facts and the history', atOnce.order.length >= 3 && atOnce.order[1] === 'hxBox' && /^Historia/.test(atOnce.order[2]), JSON.stringify(atOnce.order));
  check('1 at that moment it says it is loading and has NO button: nothing opens or closes it', /^Inapakia orodha/.test(atOnce.body || '') && atOnce.buttons === 0, JSON.stringify(atOnce));
  check('1 and nothing of the checklist has been asked yet: the sheet does not wait for it', since(m0, /^api_callExtra/).length === 0 && files.length === 0 && atOnce.mod === 'undefined',
    JSON.stringify({ reqs: reqs.slice(m0).map(r => r.fn), files, mod: atOnce.mod }));
  await words(page, 'the card while it loads');
  await filled(page);
  const opened = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#hxBody .hxrow')];
    return { n: rows.length, texts: rows.map(r => r.textContent.replace(/\s+/g, ' ').trim()), checked: [...document.querySelectorAll('#hxBody input.hxcb:checked')].length,
      comment: (document.getElementById('hxComment') || {}).value, save: !!document.getElementById('hxSave'), dirtyHidden: document.getElementById('hxDirty').classList.contains('hide'),
      files: document.getElementById('hxFiles').textContent.trim(), add: !!document.getElementById('hxFile'), mod: typeof window.HX,
      togs: document.querySelectorAll('#hxTog, .hxtog').length, btns: [...document.querySelectorAll('#hxBox button')].map(x => x.textContent.trim()) };
  });
  const fns0 = reqs.slice(m0).map(r => r.fn);
  check('1 BY ITSELF, WITH NO TAP: the module was fetched once and the checklist asked once', files.length === 1 && /\/mod\/callextra\.js\?v=/.test(files[0]) && since(m0, /^api_callExtra/).map(r => r.fn).join() === 'api_callExtraCase'
    && opened.mod === 'object', JSON.stringify({ files, fns0 }));
  check('1 the sheet\'s own history was asked for BEFORE the checklist', fns0.indexOf('api_callComments') >= 0 && fns0.indexOf('api_callComments') < fns0.indexOf('api_callExtraCase'), JSON.stringify(fns0));
  check('1 the filled card still has nothing that opens or closes it: Save is its only button', opened.togs === 0 && JSON.stringify(opened.btns) === JSON.stringify(['Hifadhi / Save']), JSON.stringify(opened.btns));

  // ============ 2. what the card holds
  check('2 seven reasons, the owner\'s first and last in his words', opened.n === 7 && /^1 \u00B7 Kifo \/ Death$/.test(opened.texts[0]) && /^7 \u00B7 Hajulikani alipo \/ Disappeared$/.test(opened.texts[6]), JSON.stringify(opened.texts));
  check('2 nothing ticked, no comment, Save is there, the unsaved mark is hidden, no papers, a way to add one', opened.checked === 0 && opened.comment === '' && opened.save && opened.dirtyHidden && /Hakuna faili bado/.test(opened.files) && opened.add, JSON.stringify(opened));
  await words(page, 'the filled card');
  await shot(page, 'call-extra-open.png');
  await closeSheet(page);
  await search(page, 'MTEJA 503', '503');
  const m1 = mark();
  await sheet(page, '503');
  await page.waitForTimeout(900);
  check('1 a sheet whose row does not wear the 18 has no card, and asks nothing of the checklist', await page.evaluate(() => !document.getElementById('hxBox')) && since(m1, /^api_callExtra/).length === 0,
    JSON.stringify(reqs.slice(m1).map(r => r.fn)));
  await closeSheet(page);

  // ============ 8. one request for one opening
  await search(page, 'MTEJA 501', '501');
  const m2 = mark();
  await sheet(page, '501');
  await filled(page);
  check('8 the sheet opened again asks once more, and the module is not fetched again', since(m2, /^api_callExtra/).map(r => r.fn).join() === 'api_callExtraCase' && files.length === 1,
    JSON.stringify({ reqs: reqs.slice(m2).map(r => r.fn), files }));
  await closeSheet(page);
  const m2b = mark();
  // opened and closed inside the moment (a mis-tap): never asked for
  await page.evaluate(r => {
    const el = document.querySelector('.crow[data-ref="' + r + '"] .crow-main') || document.querySelector('.crow[data-ref="' + r + '"]'); el.click();
    sheetHide();
  }, '501');
  await page.waitForTimeout(1100);
  check('8 a sheet opened and closed at once is never asked for', since(m2b, /^api_callExtra/).length === 0, JSON.stringify(reqs.slice(m2b).map(r => r.fn)));
  // two quick openings of the same sheet: each drawing of the card is asked for once, never twice
  const m2c = mark();
  await page.evaluate(r => {
    const el = document.querySelector('.crow[data-ref="' + r + '"] .crow-main') || document.querySelector('.crow[data-ref="' + r + '"]'); el.click(); sheetHide();
  }, '501');
  await page.waitForTimeout(120);                       // (the page's own Back bookkeeping settles; the first opening's timer is still waiting)
  await page.evaluate(r => { (document.querySelector('.crow[data-ref="' + r + '"] .crow-main') || document.querySelector('.crow[data-ref="' + r + '"]')).click(); }, '501');
  await filled(page);
  await page.waitForTimeout(700);
  check('8 a sheet opened twice in a breath is asked for ONCE (the card on screen), not once for each timer', since(m2c, /^api_callExtra/).map(r => r.fn).join() === 'api_callExtraCase',
    JSON.stringify(reqs.slice(m2c).map(r => r.fn)));

  // ============ 3. tick, comment, save
  await page.click('#hxBody input.hxcb[data-n="1"]'); await page.click('#hxBody input.hxcb[data-n="3"]');
  await page.fill('#hxComment', 'Amefariki; mke wake ameleta cheti.');
  const dirty = await page.evaluate(() => !document.getElementById('hxDirty').classList.contains('hide'));
  check('3 ticking and typing shows "Bado hujahifadhi / Not saved yet"', dirty);
  const m3 = mark();
  await page.click('#hxSave');
  const t3 = await waitToast(page, /Imehifadhiwa/);
  await page.waitForTimeout(250);
  const saved = await page.evaluate(() => ({ checked: [...document.querySelectorAll('#hxBody input.hxcb:checked')].map(b => Number(b.getAttribute('data-n'))), comment: document.getElementById('hxComment').value,
    dirtyHidden: document.getElementById('hxDirty').classList.contains('hide'), by: document.getElementById('hxBody').innerText.replace(/\s+/g, ' ').match(/Aliyeweka \/ Marked by [^\n]*/) }));
  const sent = since(m3, /^api_callExtraSave/);
  check('3 Save sent the ticks and the comment, once', sent.length === 1 && JSON.stringify(sent[0].args[0].reasons) === '[1,3]' && sent[0].args[0].comment === 'Amefariki; mke wake ameleta cheti.' && sent[0].args[0].ref === '501', JSON.stringify(sent));
  check('3 the toast says Imehifadhiwa and the card is drawn again from the answer: the same ticks, the comment, nothing unsaved, who marked it', /Imehifadhiwa/.test(t3) && JSON.stringify(saved.checked) === '[1,3]'
    && saved.comment === 'Amefariki; mke wake ameleta cheti.' && saved.dirtyHidden && saved.by && /JUMA ISSA/.test(saved.by[0]), JSON.stringify([t3, saved]));
  const row = db._dump('writeoff_cases').find(c => c.ref === '501');
  check('3 the database holds it, marked by the officer, with the customer as the deck has them', row && JSON.stringify(row.reasons) === '[1,3]' && row.marked_by === 'JUMA ISSA' && row.team === 'KONGOWE' && row.full_name === 'MTEJA 501', JSON.stringify(row));
  check('3 the save is on the audit record under the officer\'s name and the app\'s marker', await (async () => { await page.waitForTimeout(100); const a = db._dump('audit_log').find(x => x.action === 'extraSave'); return !!a && a.actor_name === 'JUMA ISSA' && a.actor_code === 'HOPE CALLS' && a.ref === '501'; })());

  // ============ 4. a photo, shrunk, whose answer is lost on the way
  const png = noisePng(1800, 1350);
  let dropOnce = true, routed = 0;
  await page.route('**/api/call', async route => {
    const body = route.request().postData() || '';
    if (dropOnce && /api_callExtraFileAdd/.test(body)) {
      dropOnce = false; routed++;
      await route.fetch();                                // the request REACHES the server and is answered ...
      await route.abort('failed');                       // ... and the page never sees the answer
      return;
    }
    await route.continue();
  });
  const m4 = mark();
  await page.setInputFiles('#hxFile', { name: 'cheti-cha-kifo.png', mimeType: 'image/png', buffer: png });
  await page.waitForFunction(() => document.querySelectorAll('#hxFiles .hxfile').length >= 1, null, { timeout: 25000 }).catch(() => {});
  const t4 = await waitToast(page, /Faili limeongezwa/);
  await page.waitForTimeout(300);
  const adds = since(m4, /^api_callExtraFileAdd/);
  const stored = db._dump('writeoff_files').filter(f => f.ref === '501');
  check('4 a lost answer was sent again: two requests of the same paper, with the SAME id (made when the photo was chosen)', adds.length === 2 && routed === 1 && adds[0].args[0].id === adds[1].args[0].id && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(adds[0].args[0].id),
    JSON.stringify(adds.map(a => [a.args[0].id, a.args[0].mime, a.args[0].name])));
  check('4 ONE paper was saved, and the screen shows one', stored.length === 1 && await page.evaluate(() => document.querySelectorAll('#hxFiles .hxfile').length) === 1, 'stored ' + stored.length);
  check('4 it is a JPEG the page made, under the limit, named for the photo; the PNG of noise was shrunk to fit (it was ' + Math.round(png.length / 1024) + ' KB)', stored[0] && stored[0].mime === 'image/jpeg' && stored[0].bytes <= 614400 && stored[0].bytes > 1000
    && stored[0].name === 'cheti-cha-kifo.jpg' && stored[0].uploaded_by === 'JUMA ISSA', JSON.stringify(stored[0] && { mime: stored[0].mime, bytes: stored[0].bytes, name: stored[0].name }));
  check('4 the toast says the file was added', /Faili limeongezwa/.test(t4), t4);
  await page.unroute('**/api/call');
  await words(page, 'a paper added');

  // ============ 5. open the photo
  const m5 = mark();
  await page.click('#hxFiles [data-hx-open]');
  await page.waitForFunction(() => !!document.querySelector('#hxView img'), null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(400);
  const view = await page.evaluate(() => { const i = document.querySelector('#hxView img'); return i ? { src: i.src.slice(0, 26), w: i.naturalWidth, h: i.naturalHeight, shown: i.getBoundingClientRect().width } : null; });
  check('5 the photo opens on the sheet as a picture that really decoded', view && /^data:image\/jpeg;base64,/.test(view.src) && view.w > 100 && view.h > 100 && view.shown > 100 && view.shown <= 390, JSON.stringify(view));
  check('5 opening it was one request of its own', since(m5, /^api_callExtraFile$/).length === 1);
  await shot(page, 'call-extra-photo.png');
  await page.click('#hxViewClose');
  check('5 it can be closed', await page.evaluate(() => !document.querySelector('#hxView img')));

  // ============ 6. take it off in two taps
  const m6 = mark();
  await page.click('#hxFiles [data-hx-drop]');
  await page.waitForTimeout(250);
  const armed = await page.evaluate(() => ({ text: document.querySelector('#hxFiles [data-hx-drop]').textContent, cls: document.querySelector('#hxFiles [data-hx-drop]').className }));
  check('6 the first tap only asks: the button turns red and says "tap again", and NO request was made', /Gusa tena kuondoa/.test(armed.text) && /hxarmed/.test(armed.cls) && since(m6, /^api_callExtraFileRemove/).length === 0, JSON.stringify(armed));
  await shot(page, 'call-extra-armed.png');
  await page.click('#hxFiles [data-hx-drop]');
  const t6 = await waitToast(page, /Faili limeondolewa/);
  await page.waitForTimeout(250);
  check('6 the second tap took it off: one request, an empty list, an empty table', since(m6, /^api_callExtraFileRemove/).length === 1 && /Hakuna faili bado/.test(await page.evaluate(() => document.getElementById('hxFiles').textContent))
    && db._dump('writeoff_files').filter(f => f.ref === '501').length === 0 && /Faili limeondolewa/.test(t6), t6);
  // an armed button that is left alone disarms itself
  await page.setInputFiles('#hxFile', { name: 'pili.png', mimeType: 'image/png', buffer: noisePng(300, 200) });
  await page.waitForFunction(() => document.querySelectorAll('#hxFiles .hxfile').length >= 1, null, { timeout: 15000 }).catch(() => {});
  await page.click('#hxFiles [data-hx-drop]');
  await page.waitForTimeout(4400);
  check('6 an armed button that is left alone goes back to "Ondoa / Remove" after a few seconds', await page.evaluate(() => /^Ondoa \/ Remove$/.test(document.querySelector('#hxFiles [data-hx-drop]').textContent)));

  // ============ 9. layout, in the open state, at two widths
  for (const vp of [{ width: 390, height: 800 }, { width: 360, height: 640 }]) {
    await page.setViewportSize(vp);
    await page.waitForTimeout(250);
    const lay = await page.evaluate(() => {
      const panel = document.querySelector('.sheet-panel'), rows = [...document.querySelectorAll('#hxBody .hxrow')].map(r => Math.round(r.getBoundingClientRect().height));
      const h = id => { const e = document.getElementById(id); return e ? Math.round(e.getBoundingClientRect().height) : null; };
      const btns = [...document.querySelectorAll('#hxFiles .hxbtn')].map(b => Math.round(b.getBoundingClientRect().height));
      return { page: document.documentElement.scrollWidth - innerWidth, panel: panel.scrollWidth - panel.clientWidth, rowsMin: Math.min.apply(null, rows), save: h('hxSave'), add: h('hxAdd'), paperBtns: btns };
    });
    check('9 ' + vp.width + ' px: no horizontal overflow of the page or the sheet', lay.page <= 0 && lay.panel <= 0, JSON.stringify(lay));
    check('9 ' + vp.width + ' px: every tick row, Save, the add button and the papers\' buttons are at least 44 pixels high', lay.rowsMin >= 44 && lay.save >= 44 && lay.add >= 44
      && lay.paperBtns.length >= 2 && Math.min.apply(null, lay.paperBtns) >= 44, JSON.stringify(lay));
  }
  await page.setViewportSize({ width: 390, height: 800 });

  // ============ 8b. the sheet closed and another opened: the other customer's own checklist, never the first one's
  await closeSheet(page);
  await search(page, 'MTEJA 502', '502');
  const m8 = mark();
  await sheet(page, '502');
  await filled(page);
  const own = await page.evaluate(() => ({ ref: document.getElementById('hxBox').getAttribute('data-ref'), checked: [...document.querySelectorAll('#hxBody input.hxcb:checked')].map(b => Number(b.getAttribute('data-n'))),
    comment: document.getElementById('hxComment').value }));
  check('8 another customer\'s sheet shows that customer\'s own checklist by itself (the one with a case but a recent chronic date wears the 18 too)', own.ref === '502' && JSON.stringify(own.checked) === '[3]'
    && own.comment === 'Ana barua ya mahakama.' && since(m8, /^api_callExtra/).map(r => r.fn).join() === 'api_callExtraCase', JSON.stringify(own));
  check('8 the module is not fetched a second time for the second customer', files.length === 1, JSON.stringify(files));

  // ============ 12. what cannot be shown is said on the card, with a way to try again
  await closeSheet(page);
  await search(page, 'MTEJA 501', '501');
  trouble.failCase = 1;
  const m12 = mark();
  await sheet(page, '501');
  await page.waitForFunction(() => !!document.getElementById('hxRetry'), null, { timeout: 9000 }).catch(() => {});
  const failed = await page.evaluate(() => { const b = document.getElementById('hxBody'), r = document.getElementById('hxRetry');
    return { text: b.innerText.replace(/\s+/g, ' ').trim(), html: b.innerHTML, retryH: r ? Math.round(r.getBoundingClientRect().height) : 0, hist: !!document.getElementById('histBox'), form: !!document.querySelector('#sheetBody textarea, #sheetBody select') }; });
  check('12 a request that fails is said ON THE CARD in the server\'s own words, as text', /Seva <b>haijibu<\/b> kwa sasa\. \/ The server is not answering for now\./.test(failed.text) && !/<b>haijibu/.test(failed.html), failed.text);
  check('12 with a Try again button a thumb can hit, and the rest of the sheet is there (the history, the follow-up form)', /Jaribu tena \/ Try again/.test(failed.text) && failed.retryH >= 44 && failed.hist && failed.form, JSON.stringify(failed));
  await words(page, 'a failed checklist request');
  await shot(page, 'call-extra-failed.png');
  await page.click('#hxRetry');
  await filled(page);
  check('12 Try again asks again and fills the card', since(m12, /^api_callExtra/).map(r => r.fn).join() === 'api_callExtraCase,api_callExtraCase' && await page.evaluate(() => document.querySelectorAll('#hxBody input.hxcb').length) === 7,
    JSON.stringify(reqs.slice(m12).map(r => r.fn)));
  await ctx.close();
}
// ============ 12b. a module that cannot be fetched (a fresh page: the module is not in it yet)
{
  const { page, ctx } = await open('module cannot be fetched');
  await search(page, 'MTEJA 501', '501');
  const f0 = files.length, m12b = mark();
  trouble.failModule = 1;
  await sheet(page, '501');
  await page.waitForFunction(() => !!document.querySelector('#hxBody .hxtry'), null, { timeout: 9000 }).catch(() => {});
  const noMod = await page.evaluate(() => { const b = document.getElementById('hxBody'), r = b.querySelector('.hxtry');
    return { text: b.innerText.replace(/\s+/g, ' ').trim(), retryH: r ? Math.round(r.getBoundingClientRect().height) : 0, mod: typeof window.HX, hist: !!document.getElementById('histBox') }; });
  check('12 a module that cannot be fetched is said on the card, with Try again; nothing was asked of the server', /Imeshindikana kupakia sehemu hii/.test(noMod.text) && /Jaribu tena \/ Try again/.test(noMod.text) && noMod.retryH >= 44
    && noMod.mod === 'undefined' && noMod.hist && since(m12b, /^api_callExtra/).length === 0, JSON.stringify(noMod));
  await words(page, 'a module that cannot be fetched');
  await page.click('#hxBody .hxtry');
  await filled(page);
  check('12 Try again fetches the module again and fills the card', files.length === f0 + 2 && since(m12b, /^api_callExtra/).map(r => r.fn).join() === 'api_callExtraCase'
    && await page.evaluate(() => document.querySelectorAll('#hxBody input.hxcb').length) === 7, JSON.stringify({ files: files.slice(f0), reqs: reqs.slice(m12b).map(r => r.fn) }));
  await ctx.close();
}

// ============ 7. a locked checklist, a PDF that opens: in a browser (a download) and inside the app (the bridge)
{
  const { page, ctx } = await open('locked, browser');
  await search(page, 'MTEJA 504', '504');
  await sheet(page, '504');
  await filled(page);
  const locked = await page.evaluate(() => ({ boxes: document.querySelectorAll('#hxBody input.hxcb').length, off: document.querySelectorAll('#hxBody input.hxcb:disabled').length,
    ticked: [...document.querySelectorAll('#hxBody input.hxcb:checked')].map(b => Number(b.getAttribute('data-n'))), commentOff: document.getElementById('hxComment').disabled, save: !!document.getElementById('hxSave'),
    add: !!document.getElementById('hxAdd'), drop: document.querySelectorAll('[data-hx-drop]').length, open: document.querySelectorAll('[data-hx-open]').length, note: (document.querySelector('.hxlock') || {}).textContent }));
  check('7 a locked checklist: every box and the comment are off, its tick is still shown', locked.boxes === 7 && locked.off === 7 && JSON.stringify(locked.ticked) === '[1]' && locked.commentOff, JSON.stringify(locked));
  check('7 no Save, no way to add a paper, no way to take one off; the paper can be opened', !locked.save && !locked.add && locked.drop === 0 && locked.open === 1, JSON.stringify(locked));
  check('7 the words say to keep following the customer up, and say nothing of why', /endelea kumfuatilia mteja kama kawaida/.test(locked.note || '') && !/siri ya bodi|THE ADMIN/.test(await sheetText(page)), locked.note);
  await words(page, 'a locked checklist');
  await shot(page, 'call-extra-locked.png');
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 9000 }), page.click('#hxBody [data-hx-open]')]);
  const bytes = fs.readFileSync(await dl.path());
  check('7 in a browser the PDF is downloaded, under its own name, byte for byte', dl.suggestedFilename() === 'hukumu.pdf' && Buffer.compare(bytes, Buffer.from(PDF_B64, 'base64')) === 0, dl.suggestedFilename() + ' ' + bytes.length);
  await ctx.close();
}
{
  const { page, ctx } = await open('locked, inside the app', { width: 390, height: 800 },
    () => { window.__saved = []; window.HopeCalls = { getDeviceId() { return 'dF'; }, saveBase64(name, mime, b64) { window.__saved.push({ name, mime, len: b64.length }); return 'OK ' + name; } }; });
  await search(page, 'MTEJA 504', '504');
  await sheet(page, '504');
  await page.waitForFunction(() => !!document.querySelector('#hxBody [data-hx-open]'), null, { timeout: 9000 }).catch(() => {});
  await page.click('#hxBody [data-hx-open]');
  await page.waitForFunction(() => window.__saved && window.__saved.length === 1, null, { timeout: 9000 }).catch(() => {});
  const saved = await page.evaluate(() => window.__saved);
  const t7 = await toastText(page);
  check('7 inside the app the PDF is handed to the app\'s own bridge (a blob: download would close the app), with its name and kind', saved.length === 1 && saved[0].name === 'hukumu.pdf' && saved[0].mime === 'application/pdf' && saved[0].len === PDF_B64.length, JSON.stringify(saved));
  check('7 and the toast says it is in the Downloads', /Imehifadhiwa Downloads/.test(t7), t7);
  await ctx.close();
}
check('11 no page error', errs.length === 0, errs.join(' | '));

await browser.close(); srv.close(); console.warn = warn;
for (const f of fail) console.log('FAIL  ' + f);
console.log(ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
