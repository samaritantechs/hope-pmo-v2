/* THE UPLOAD PAGE, ONE LANGUAGE AT A TIME, IN A REAL BROWSER (handbook Part 346): the REAL public/upload.html with the portal's cutter (public/mod/lang.js), against
   the REAL server over the repository's own fake database; only /api/upload is answered by the check, so that every line the Done message can carry is shown at once.
   The owner, 28 Dec 2026: "i think as per agreement i shouldnt see mixed language nomore" · "THE whole system : and multi language switch on top is one that works".

   HELD:
     1. in both languages no line joins two languages with " / ", on the page, its choices, its messages, its questions and its report download;
     2. in English no Swahili word is left (the names of the terms the owner keeps are set aside);
     3. one press changes the screen, the choice is remembered at the next open, and it is the same choice the portal keeps;
     4. NOTHING THAT IS UPLOADED OR DOWNLOADED BACK CHANGES WITH THE LANGUAGE: the upload's request and the round-trip CSV are the same in both;
     5. and the reading itself can fail: a pair nobody has seen, put on the page on purpose, is found.

   The page takes its spreadsheet reader from cdnjs; a copy of the same version is served instead:
       XLSX_JS=<folder>/package/dist/xlsx.full.min.js node tools/browser-checks/upload-one-language.mjs
   CHROME overrides the browser path; DUMP=<dir> writes what was read. Made-up people only. Lives outside test/ on purpose: it needs a browser. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const DUMP = process.env.DUMP || '';
const XLSX_JS = process.env.XLSX_JS;
if (!XLSX_JS || !fs.existsSync(XLSX_JS)) { console.error('Set XLSX_JS to a copy of SheetJS 0.18.5 xlsx.full.min.js (see the top of this file).'); process.exit(2); }
const XLSX = require(XLSX_JS);
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));

const TODAY = new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);
const WD = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(TODAY + 'T12:00:00Z').getUTCDay()];
const deck = (ref, type, arrears) => ({ ref, full_name: 'CUSTOMER ' + ref.slice(-3), contact: '0712000' + ref.slice(-3), guarantor_name: 'GUARANTOR ONE', guarantor_contact: '0715000' + ref.slice(-3),
  team: 'KONGOWE', branch: 'KONGOWE', zone: 'DAR CENTER', status: 'Defaulter', ds: '3-6', dc: 3, days_elapsed: 40, balance: 5000, arrears, disb_date: '2026-06-01', chronic_date: '2026-11-01',
  weekday: WD, snapshot_date: TODAY, snapshot_type: type, upload_batch: 'b-' + type, created_at: TODAY + 'T04:00:00Z' });
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }], roles: [],
  access_codes: [{ code: 'ADM1', name: 'ADMIN MFANO', role: 'ADMIN', teams: [], tabs: [], supervisor: null }],
  teams: [{ team: 'KONGOWE', zone: 'DAR CENTER', team_code: 'KON123', gmo: 'GMO MFANO', manager: 'MENEJA MFANO', recovery: 'ASHA JUMA' }],
  defaulter_snapshots: [deck('9-555-00501', 'initial', 900), deck('9-555-00501', 'current', 600), deck('9-555-00502', 'current', 700)],
  repayment_snapshots: [], received_payments: [], call_logs: [], call_users: [], demand_notices: [], staff_registry: [], audit_log: [], performance_records: [],
});
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};
const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [], dialogs = [], sent = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra !== undefined && !cond ? ' -- ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 2500) : ''));

/* What the server says to an upload: every line the Done message can carry, so that all of them are read in each language. */
const DONE = { ok: true, inserted: 2, table: 'defaulters', behaviour: { text: 'Re-uploading the same date SUPERSEDES the earlier upload — nothing is doubled.' }, sameAsToday: 120, duplicates: 3,
  unreadableDates: { count: 2, examples: ['sometime', 'soon'] }, followupSynced: 2, deckTotals: { built: false, date: TODAY, why: 'no-time' } };

async function open(ctx) {
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(String(e)));
  page.on('dialog', d => { dialogs.push(d.message()); d.dismiss(); });
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ path: XLSX_JS, contentType: 'application/javascript' }));
  await page.route('**/api/upload', async r => { sent.push(r.request().postData()); await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DONE) }); });
  await page.route('**/api/call', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => (r.request().url().includes('cdnjs.cloudflare.com') ? r.fallback() : r.abort()));
  page.setDefaultTimeout(15000);
  await page.goto(base + '/upload');
  await page.waitForFunction(() => window.XLSX);
  return page;
}
/** Everything a person is shown now: the lines as laid out, the hints of the boxes, and the choices. The switch's own button is not read. */
const read = page => page.evaluate(() => {
  const btn = document.getElementById('langBtn'), was = btn.style.display; btn.style.display = 'none';
  const out = document.body.innerText.split(/[\n\t]+/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  btn.style.display = was;
  const seen = el => { for (let e = el; e && e !== document.body; e = e.parentElement) { const st = getComputedStyle(e); if (st.display === 'none' || st.visibility === 'hidden') return false; } return true; };
  document.querySelectorAll('[title],[placeholder],[aria-label]').forEach(el => {
    if (el === btn || !seen(el)) return;
    ['title', 'placeholder', 'aria-label'].forEach(a => { const v = el.getAttribute(a); if (v) out.push(v.replace(/\s+/g, ' ').trim()); });
  });
  document.querySelectorAll('select').forEach(s => { if (!seen(s)) return; s.querySelectorAll('optgroup').forEach(g => out.push(g.label)); s.querySelectorAll('option').forEach(o => out.push(o.textContent.replace(/\s+/g, ' ').trim())); });
  return out;
});
const settle = async page => { let last = '', same = 0; for (let i = 0; i < 60 && same < 3; i++) { const now = await page.evaluate(() => document.body.innerText); same = now === last ? same + 1 : 0; last = now; await page.waitForTimeout(100); } };

/* ---- what is not two languages, and what is not Swahili ---- */
const byHand = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/language-cut/data/by-hand.json'), 'utf8'));
const TERM_RX = (byHand.terms || []).slice().sort((a, b) => b.length - a.length).map(t => new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'));
// a slash inside ONE language: the English list of types, the column names, the states, the tab names of the app
const WITHIN = /Leaders \/ Teams|PAID AT \/ payment date|Def \/ Exp \/ Chr|Cleared \/ Reduced \/ Static \/ Bad|name \/ number/g;
const NAMES = /CUSTOMER \d+|GUARANTOR ONE|KONGOWE|DAR CENTER|ASHA JUMA|MENEJA MFANO|GMO MFANO|ADMIN MFANO|HOPE PMO|HOPE Calls|Expected_Summary|defaulterSummary/g;
const pairsIn = lines => lines.filter(s => {
  const bare = TERM_RX.reduce((t, rx) => t.replace(rx, 'X9'), s).replace(NAMES, 'X9').replace(WITHIN, 'X9');
  const parts = bare.split(' / ');
  for (let i = 0; i + 1 < parts.length; i++) if (/[A-Za-z]{2,}/.test(parts[i].split(' · ').pop()) && /[A-Za-z]{2,}/.test(parts[i + 1].split(' · ')[0])) return true;
  return false;
});
const SWAHILI = /(?:^|[^A-Za-z'])(ya|wa|za|na|kwa|la|cha|vya|ni|hakuna|haija|haipo|bado|leo|jana|kesho|wiki|mwezi|siku|timu|jina|wateja|mteja|mikopo|mkopo|malipo|marejesho|ripoti|orodha|hifadhi|futa|ongeza|badilisha|chagua|tafuta|ingia|funga|fungua|tuma|pakua|pakia|angalia|maombi|wadhifa|zote|yote|jumla|hali|tarehe|muda|maelezo|namba|simu|afisa|maafisa|kazi|deni|mdhamini|faili|msimbo|weka|seva)(?=$|[^A-Za-z'])/i;
// the app's own screen names, kept in English sentences as they are written on those screens
const KEPT = /\bLeo\b|\bKesho\b|Kumb\.Na\./g;                     // screen names and a column's name, as the screens write them
const swahiliIn = lines => lines.map(s => { let t = s.replace(NAMES, ' ').replace(KEPT, ' ').replace(WITHIN, ' '); TERM_RX.forEach(rx => { t = t.replace(rx, ' '); }); const m = SWAHILI.exec(t); return m ? m[1] + ' | ' + s : null; }).filter(Boolean);

/* ---- the walk: every choice of the picker, the status card, an upload, the downloads and the questions ---- */
const got = { en: {}, sw: {} };
const files = { en: {}, sw: {} };
async function download(page, button) {
  const [d] = await Promise.all([page.waitForEvent('download'), page.click(button)]);
  return fs.readFileSync(await d.path());
}
async function walk(lang, page) {
  const g = got[lang];
  g['first sight'] = await read(page);
  await page.fill('#code', 'ADM1'); await page.dispatchEvent('#code', 'change');
  await page.evaluate(() => loadStatus()); await settle(page);
  g['what is already in'] = await read(page);
  const types = await page.$$eval('#type option', o => o.map(x => x.value));
  for (const t of types) {
    await page.selectOption('#type', t); await settle(page);
    g['type ' + t] = await read(page);
  }
  // an upload of a small deck: the request is kept, the Done message is read
  await page.selectOption('#type', 'defaulters-current'); await settle(page);
  await page.evaluate(([d, w]) => { document.getElementById('snapDate').value = d; document.getElementById('weekday').value = w; }, [TODAY, WD]);
  await page.setInputFiles('#file', { name: 'deck.csv', mimeType: 'text/csv', buffer: Buffer.from('REF#,FULLNAME,ARREARS\n9-555-00501,CUSTOMER 501,600\n9-555-00502,CUSTOMER 502,700\n') });
  await page.waitForFunction(() => document.getElementById('drop').textContent.indexOf('deck.csv') >= 0);
  const before = sent.length;
  await page.click('#go');
  await page.waitForFunction(n => document.getElementById('msg').className.indexOf('msg ok') >= 0, before);
  await settle(page);
  g['after an upload'] = await read(page);
  files[lang].upload = sent.slice(before);
  // the round-trip CSV and the credit info report
  await page.selectOption('#type', 'teams'); await settle(page);
  files[lang].teams = await download(page, '#exportBtn');
  files[lang].credit = await download(page, '#creditInfoBtn');
  // the SMS file, whatever it asks or says
  await page.click('#smsExportBtn'); await page.waitForTimeout(1200); await settle(page);
  g['the SMS box'] = await read(page);
  // the questions: a press with no code
  await page.fill('#code', ''); await page.dispatchEvent('#code', 'change');
  const n = dialogs.length;
  await page.click('#contactsExportBtn'); await page.waitForTimeout(200);
  await page.click('#exportBtn'); await page.waitForTimeout(200);
  g['the questions'] = dialogs.slice(n);
}

const ctx = await browser.newContext({ viewport: { width: 900, height: 1000 }, acceptDownloads: true });
let page = await open(ctx);
check('3. the page opens in English and the button offers SW', await page.textContent('#langBtn') === 'SW' && (await page.evaluate(() => document.documentElement.className)).includes('lx-en'), await page.textContent('#langBtn'));
await walk('en', page);
await page.click('#langBtn'); await settle(page);
check('3a. one press is Swahili, kept under the name the portal uses', await page.textContent('#langBtn') === 'EN' && await page.evaluate(() => localStorage.getItem('hopeLang2')) === 'sw', await page.textContent('#langBtn'));
await page.reload(); await page.waitForFunction(() => window.XLSX); await settle(page);
check('3b. the choice is remembered at the next open', await page.textContent('#langBtn') === 'EN', await page.textContent('#langBtn'));
await walk('sw', page);

/* ---- what is held ---- */
if (DUMP) fs.writeFileSync(path.join(DUMP, 'upload-one-language.json'), JSON.stringify(got, null, 1));
const bad = (seen, fn) => Object.entries(seen).flatMap(([v, lines]) => fn(lines).map(s => v + ': ' + s));
check('0. the walk read the page', Object.keys(got.en).length >= 20 && Object.values(got.en).every(l => l.length > 0), Object.entries(got.en).map(([v, l]) => v + ' ' + l.length));
check('1a. in English no line joins two languages', bad(got.en, pairsIn).length === 0, [...new Set(bad(got.en, pairsIn))].slice(0, 40));
check('2. in English no Swahili word is left', bad(got.en, swahiliIn).length === 0, [...new Set(bad(got.en, swahiliIn))].slice(0, 40));
check('1b. in Swahili no line joins two languages', bad(got.sw, pairsIn).length === 0, [...new Set(bad(got.sw, pairsIn))].slice(0, 40));
const done = (l) => got[l]['after an upload'].join('\n');
check('1c. the Done message is read whole in each language', /WARNING: these are almost/.test(done('en')) && /ANGALIA: 120 kati/.test(done('sw')) && !/ANGALIA/.test(done('en')) && !/WARNING/.test(done('sw'))
  && /NOT stored twice/.test(done('en')) && /hayakuhifadhiwa mara mbili/.test(done('sw')) && /SQL editor: select/.test(done('en')) && /SQL editor: select/.test(done('sw')), { en: done('en').slice(-900), sw: done('sw').slice(-900) });

const sms = l => got[l]['the SMS box'].join('\n');
check('1e. a count stands where each language puts it', /\b2 numbers are missing for this audience/.test(sms('en')) && /Namba 2 hazipo/.test(sms('sw')) && !/2 Namba/.test(sms('sw')), { en: (sms('en').match(/.*missing.*/) || [''])[0], sw: (sms('sw').match(/.*hazipo.*/) || [''])[0] });

/* ---- the files: what goes back in is the same in both languages; the report's words follow the switch ---- */
const strip = a => a.map(s => String(s).replace(/"uploadBatch":"[^"]*"|"batch":"[^"]*"|"uploadId":"[^"]*"/g, '"batch":"*"'));
check('4a. the upload sends the same bytes in both languages', files.en.upload.length === 1 && files.sw.upload.length === 1 && JSON.stringify(strip(files.en.upload)) === JSON.stringify(strip(files.sw.upload)), { en: files.en.upload, sw: files.sw.upload });
check('4b. the round-trip CSV is the same in both languages', files.en.teams.equals(files.sw.teams) && files.en.teams.length > 20, { en: files.en.teams.toString().slice(0, 200), sw: files.sw.teams.toString().slice(0, 200) });
const sheetsOf = buf => { const wb = XLSX.read(buf, { type: 'buffer' }); return { names: wb.SheetNames, rows: wb.SheetNames.map(n => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1 })) }; };
const cen = sheetsOf(files.en.credit), csw = sheetsOf(files.sw.credit);
const cellsOf = w => w.rows.flat(2).filter(v => typeof v === 'string');
check('1d. the credit info report is in the language of the switch', cen.names.join() === 'Summary,Credit info' && csw.names.join() === 'Muhtasari,Credit info' && pairsIn(cellsOf(cen)).length === 0 && pairsIn(cellsOf(csw)).length === 0
  && cellsOf(cen).includes('Generated') && cellsOf(csw).includes('Imetolewa'), { en: cen.names.concat(cellsOf(cen).slice(0, 30)), sw: csw.names.concat(cellsOf(csw).slice(0, 30)) });
check('4c. and its rows of data are the same in both', JSON.stringify(cen.rows[1].slice(1)) === JSON.stringify(csw.rows[1].slice(1)) && cen.rows[1].length > 1, { en: cen.rows[1], sw: csw.rows[1] });

/* ---- 5. the reading itself can fail ---- */
await page.evaluate(() => document.querySelector('.wrap').insertAdjacentHTML('beforeend', '<p>Hakuna neno jipya hapa / a brand new phrase nobody has</p>'));
await page.waitForTimeout(200);
const control = await read(page);
check('5. a pair nobody has seen is found, so a mixed line cannot pass unseen', pairsIn(control).some(s => /neno jipya/.test(s)) && swahiliIn(control).some(s => /neno jipya/.test(s)), pairsIn(control).slice(0, 4));
check('6. no page error', errs.length === 0, errs.slice(0, 8));

await ctx.close(); await browser.close(); server.close();
for (const n of ok) console.log('  ok   ' + n);
for (const n of fail) console.log('  FAIL ' + n);
console.log(`\n${ok.length} passed, ${fail.length} failed`);
process.exit(fail.length ? 1 : 0);
