/* A COMPLAINT FILED WITH THE CUSTOMER'S REF OR DOCKET GOES TO THE CUSTOMER'S CARD, IN A REAL BROWSER: the REAL public/app.html against the REAL server
   (server.js with every real handler of api/) over the repository's own fake database.

     "Compalaint register is not yet being serious so if it is filled with customer ref no or docket no - the complaint goes to customer card too."
       -- the owner, 12 Dec 2026 (handbook Part 217)

   What it proves:

     1. THE FORM SAYS IT: the REF box is labelled for a REF or a docket, the line under it says what a number there does, and at a phone's width the line
        stays inside the form (nothing pushed sideways);
     2. A DOCKET TYPED WITH ITS DASHES is saved as its digits, the message after the save names the number and says the complaint shows on that customer's card,
        and the register lists it under that number;
     3. THE CUSTOMER'S CARD SHOWS IT: the follow-up card of the customer whose loan belongs to that docket carries the complaint above the history, after ONE
        `comments` request; the card of another customer does not. AND IT NEVER NAMES WHO FILED IT: "Comment of rejesho limeliwa and complaints must never
        show who put that at customer card to keep reporting privacy" -- the owner, 14 Dec 2026 (handbook Part 223), the day after this check was written.
        Until 27 Dec 2026 point 3 still looked for the complainant's name on the card, and failed on the live code from 14 Dec on, unseen (Part 336);
     4. WORDS IN THE BOX are kept as typed and the message says the complaint shows on no customer's card; NO REF says so too;
     5. no page error anywhere.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-complaint-card.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures. Exit code 0 = everything passed. Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const SHOTS = process.env.SHOTS || '';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));

const eat = new Date(Date.now() + 3 * 3600 * 1000);
const TODAY = eat.toISOString().slice(0, 10);

// one customer whose loan is track 1 of docket 4-380-552761 (REF 43805527611), and another customer who has nothing to do with it
const LOAN = '43805527611', DOCKET_TYPED = '4-380-552761', DOCKET = '4380552761', OTHER = '33180220991';
const F = (ref, name, arrears) => ({ ref, team: 'KONGOWE', full_name: name, contact: '0714' + ref.slice(-6), guarantor_name: 'MDHAMINI WA ' + name, guarantor_contact: '0715' + ref.slice(-6),
  arrears, rejesho: 5000, status: 'Defaulter', fu_status: '', ds: '3-12', days_elapsed: 90, last_trans: '2026-07-10', updated_at: TODAY + 'T05:00:00Z' });
const TABLES = {
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [{ team: 'KONGOWE', zone: 'DAR CENTER', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'KON123' }],
  access_codes: [{ code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: [] }],
  roles: [], audit_log: [],
  followup_status: [F(LOAN, 'MTEJA WA DOCKET', 90000), F(OTHER, 'MTEJA MWINGINE', 50000)],
  followup_comments: [{ id: 1, ref: LOAN, team: 'KONGOWE', full_name: 'MTEJA WA DOCKET', comment: 'ameahidi kulipa wiki ijayo', fu_status: 'AMETOA AHADI', created_by: 'JUMA ISSA', created_at: TODAY + 'T04:30:00Z' }],
  defaulter_snapshots: [], repayment_snapshots: [], complaints: [], complaint_log: [],
  call_users: [], call_logs: [], demand_notices: [], loans: [], received_payments: [], customer_locations: [], hints: [], performance_records: [], team_holders: [], pmo_adjustments: [],
};
const db = fakeDb(TABLES);
supabase.from = db.from; supabase.rpc = db.rpc;
const warn = console.warn, cerr = console.error; console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 600) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const log = [];
const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', e => errs.push(String(e)));
page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
page.on('dialog', d => d.accept());
page.setDefaultTimeout(15000);
await page.route('**/api/portal', async route => {
  let fn = '';
  try { fn = JSON.parse(route.request().postData() || '{}').fn || ''; } catch (e) {}
  log.push(fn);
  await route.continue();
});
const shot = async name => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name) }); };
const section = async (name, fn) => { try { await fn(); } catch (e) { check(name + ': the section ran to its end', false, String(e && e.message || e)); } };
const toastText = () => page.evaluate(() => { const t = document.getElementById('toast'); return t && t.style.display !== 'none' ? t.textContent.replace(/\s+/g, ' ').trim() : ''; });
const rowsOf = async () => ((await db.from('complaints').select('*')).data || []).slice();          // the fake book keeps its own copy of the rows: it is asked, as the server asks it
async function openNew() {
  await page.evaluate(() => go('complaints', {}));
  await page.waitForSelector('#newComplaint');
  await page.waitForTimeout(250);
  await page.click('#newComplaint');
  await page.waitForSelector('#cxSave');
}
async function save(who, ref, details) {
  await page.fill('#cxWho', who);
  await page.fill('#cxRef', ref);
  await page.fill('#cxDetails', details);
  // a toast stays up 3.2 seconds: the one of an earlier save is put away first, so that what is read is THIS save's
  await page.evaluate(() => { const t = document.getElementById('toast'); if (t) { t.style.display = 'none'; t.textContent = ''; } });
  await page.click('#cxSave');
  await page.waitForFunction(() => { const t = document.getElementById('toast'); return t && t.style.display === 'block' && /Imehifadhiwa|Saved|required|linahitajika/.test(t.textContent); }, null, { timeout: 8000 });
  const said = await toastText();
  await page.waitForTimeout(350);
  return said;
}

await section('0 sign-in', async () => {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', 'ADM1');
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.waitForTimeout(400);
});

// ---- 1. the form says what a number in the REF box does
await section('1 the form', async () => {
  await openNew();
  const f = await page.evaluate(() => {
    const box = document.getElementById('cxRef'), hint = document.getElementById('cxRefHint');
    const fld = box && box.closest('.fld'), label = fld && fld.querySelector('label');
    const dr = (hint && hint.closest('.drawer, #drawer, .sheet')) || document.body;
    const hr = hint ? hint.getBoundingClientRect() : null, br = box ? box.getBoundingClientRect() : null, dd = dr.getBoundingClientRect();
    return { label: label ? label.textContent.trim() : '', hint: hint ? hint.textContent.replace(/\s+/g, ' ').trim() : '', mode: box ? box.getAttribute('inputmode') : '',
      hintPx: hint ? parseFloat(getComputedStyle(hint).fontSize) : 0, boxPx: box ? parseFloat(getComputedStyle(box).fontSize) : 0, labelPx: label ? parseFloat(getComputedStyle(label).fontSize) : 0,
      hintLeft: hr ? Math.round(hr.left) : -1, hintRight: hr ? Math.round(hr.right) : -1, hintTop: hr ? Math.round(hr.top) : -1, boxBottom: br ? Math.round(br.bottom) : -1, hintH: hr ? Math.round(hr.height) : 0,
      drLeft: Math.round(dd.left), drRight: Math.round(dd.right), sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 };
  });
  check('1 the REF box is labelled for a REF or a docket, in both languages', /REF# au Docket ya mteja/.test(f.label) && /REF# or docket/.test(f.label), f.label);
  check('1 the line under the box says what a number there does, in Swahili and in English', /REF au docket ya mteja \(namba tu\): lalamiko litaonekana kwenye kadi ya mteja huyo, simu na portal/.test(f.hint)
    && /Type the customer's REF or docket \(number only\): the complaint shows on that customer's card, phone and portal/.test(f.hint), f.hint);
  check('1 the line stands under the box and inside the form at a phone\'s width: nothing is pushed sideways', f.hintTop >= f.boxBottom && f.hintLeft >= f.drLeft && f.hintRight <= f.drRight + 1 && f.hintH > 0 && !f.sideways, JSON.stringify(f));
  check('1 the box asks the phone for its number keys', f.mode === 'numeric', f.mode);
  // found in the first picture: with no size of its own the line was drawn at the page's body size, larger than the box it explains
  check('1 the line is a quiet note: smaller than the text of the box, about the size of the labels, and at most four lines at a phone\'s width', f.hintPx > 0 && f.hintPx < f.boxPx && f.hintPx <= f.labelPx + 1 && f.hintH <= 4 * f.hintPx * 1.4 + 2, JSON.stringify([f.hintPx, f.boxPx, f.labelPx, f.hintH]));
  await shot('complaint-form.png');
});

// ---- 2. a docket typed with its dashes
await section('2 a docket', async () => {
  const said = await save('MLALAMIKAJI WA KWANZA', DOCKET_TYPED, 'anasema alilipa na hakupewa risiti');
  await shot('complaint-saved.png');
  const rows = await rowsOf();
  check('2 the complaint is saved once, under the docket\'s digits', rows.length === 1 && rows[0].ref === DOCKET && rows[0].complainant === 'MLALAMIKAJI WA KWANZA', JSON.stringify(rows.map(r => [r.ref, r.complainant])));
  check('2 the message names the number and says the complaint shows on that customer\'s card', said.includes('Litaonekana kwenye kadi ya mteja mwenye REF au docket ' + DOCKET) && said.includes('It shows on the card of the customer with REF or docket ' + DOCKET), said);
  await page.waitForFunction(d => [...document.querySelectorAll('#view table tbody tr')].some(r => r.textContent.includes(d)), DOCKET, { timeout: 8000 });
  const listed = await page.evaluate(d => [...document.querySelectorAll('#view table tbody tr')].filter(r => r.textContent.includes(d)).length, DOCKET);
  check('2 the register lists it under that number', listed === 1, String(listed));
});

// ---- 3. the customer's card
await section('3 the card', async () => {
  await page.evaluate(() => go('followup', {}));
  await page.waitForFunction(r => [...document.querySelectorAll('#view table tbody tr')].some(x => x.textContent.includes(r)), LOAN);
  await page.waitForTimeout(300);
  log.length = 0;
  await page.evaluate(r => { const row = [...document.querySelectorAll('#view table tbody tr')].find(x => x.textContent.includes(r)); row.click(); }, LOAN);
  await page.waitForSelector('#hist');
  await page.waitForFunction(() => { const h = document.getElementById('hist'); return h && !/sk\b/.test(h.className) && h.textContent.trim().length > 0 && !/Inapakia|Loading/.test(h.textContent); }, null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
  const card = await page.evaluate(() => { const h = document.getElementById('hist'); const kids = h ? [...h.children].map(k => k.textContent.replace(/\s+/g, ' ').trim()) : []; return { kids, text: h ? h.textContent.replace(/\s+/g, ' ').trim() : '' }; });
  await shot('customer-card.png');
  check('3 the card of the customer whose loan belongs to that docket carries the complaint', /Malalamiko \/ Complaint/.test(card.text) && card.text.includes('anasema alilipa na hakupewa risiti'), card.text);
  check('3 and it never names who filed it (Part 223)', card.text.length > 0 && !card.text.includes('MLALAMIKAJI WA KWANZA'), card.text);
  check('3 the complaint stands ABOVE the history (the first thing on the card\'s history)', card.kids.length >= 2 && /Malalamiko \/ Complaint/.test(card.kids[0]) && card.kids.some((k, i) => i > 0 && k.includes('ameahidi kulipa wiki ijayo')), JSON.stringify(card.kids));
  check('3 the card asked for the customer\'s history ONCE', log.filter(f => f === 'comments').length === 1, log.join(','));
  await page.evaluate(() => closeDrawer());
  await page.waitForTimeout(250);
  await page.evaluate(r => { const row = [...document.querySelectorAll('#view table tbody tr')].find(x => x.textContent.includes(r)); row.click(); }, OTHER);
  await page.waitForSelector('#hist');
  await page.waitForTimeout(900);
  const other = await page.evaluate(() => (document.getElementById('hist') || {}).textContent || '');
  check('3 another customer\'s card carries no complaint', !/Malalamiko \/ Complaint/.test(other) && !other.includes('anasema alilipa'), other.replace(/\s+/g, ' ').slice(0, 200));
  await page.evaluate(() => closeDrawer());
});

// ---- 4. words in the box, and no REF at all
await section('4 words and nothing', async () => {
  await openNew();
  const words = await save('MLALAMIKAJI WA PILI', 'hana namba', 'analalamika kuhusu huduma');
  check('4 words in the box: saved, and the message says it shows on no customer\'s card', words.includes('Kisanduku cha REF hakina namba moja ya mteja: halitaonekana kwenye kadi ya mteja') && words.includes('The REF box does not hold one customer number: it shows on no customer\'s card'), words);
  await openNew();
  const none = await save('MLALAMIKAJI WA TATU', '', 'lalamiko bila namba');
  check('4 no REF: saved, and the message says it shows on no customer\'s card', none.includes('Imehifadhiwa bila REF: halitaonekana kwenye kadi ya mteja yeyote') && none.includes('Saved with no REF: it shows on no customer\'s card'), none);
  const rows = await rowsOf();
  check('4 the three complaints are in the register: the digits, the words as typed, and no REF', rows.length === 3 && rows.filter(r => r.ref === DOCKET).length === 1 && rows.filter(r => r.ref === 'hana namba').length === 1 && rows.filter(r => !r.ref).length === 1, JSON.stringify(rows.map(r => r.ref)));
});

check('5 no page error', errs.length === 0, errs.join(' | '));

await browser.close(); server.close(); console.warn = warn; console.error = cerr;
for (const f of fail) console.log('FAIL  ' + f);
for (const o of ok) console.log('ok    ' + o.slice(0, 200));
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
