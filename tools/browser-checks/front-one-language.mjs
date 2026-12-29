/* THE FRONT PAGE AND THE CUSTOMER'S HOPE LOAN PAGE, ONE LANGUAGE AT A TIME, IN A REAL BROWSER (handbook Part 347): the REAL public/home.html (its menu loads the portal's cutter,
   public/mod/lang.js) and public/mkopo.html (its own few words), against the REAL server over the repository's own fake database.
   The owner, 28 Dec 2026: "THE whole system : and multi language switch on top is one that works" · "i think as per agreement i shouldnt see mixed language nomore".

   HELD:
     1. in both languages no line joins two languages with " / ", on the front page's sign-in card, its errors and its menu, and on the customer page's form, errors and loan;
     2. in English no Swahili word is left;
     3. one press changes the screen, the choice is remembered at the next open, and it is the same choice the portal keeps; what was typed stays typed;
     4. the ordinary visit goes straight on to HOPE Calls and fetches nothing more for it, and a language file that never arrives does not hold the menu;
     5. and the reading itself can fail: a pair nobody has seen, put on the page on purpose, is found.

       node tools/browser-checks/front-one-language.mjs
   CHROME overrides the browser path; DUMP=<dir> writes what was read. Made-up people only. Lives outside test/ on purpose: it needs a browser. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const DUMP = process.env.DUMP || '';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));

const TODAY = new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);
const row = (ref, type, over) => ({ ref, full_name: 'AMINA MFANO', contact: '0712000001', team: 'KONGOWE', branch: 'KONGOWE', zone: 'DAR CENTER', status: 'UNPAID', installment: 50000, expected: 50000,
  paid: 0, balance: 250000, total_loan: 300000, arrears: 75000, disb_date: '2026-06-01', due_summary: '2/6', snapshot_date: TODAY, snapshot_type: type, upload_batch: 'b-' + type, created_at: TODAY + 'T04:00:00Z', ...over });
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'NO' }],
  roles: [],
  access_codes: [{ code: 'ADM1', name: 'ADMIN MFANO', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
    { code: 'MGR1', name: 'MENEJA MFANO', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['dashboard'], supervisor: null }],
  teams: [{ team: 'KONGOWE', zone: 'DAR CENTER', team_code: 'KON123', gmo: 'GMO MFANO', manager: 'MENEJA MFANO' }],
  repayment_snapshots: [row('12345', 'today')],
  followup_status: [], defaulter_snapshots: [], call_logs: [], call_users: [], demand_notices: [], staff_registry: [], audit_log: [], performance_records: [],
  received_payments: [{ ref_no: '12345', paid_at: TODAY + 'T06:00:00Z', amount_paid: 50000, transaction_id: 'TX2' }],
});
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};
const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra !== undefined && !cond ? ' -- ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 2000) : ''));
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function open(ctx, url, { lang } = {}) {
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(String(e)));
  page.setDefaultTimeout(15000);
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  if (lang) await page.addInitScript(l => { try { localStorage.setItem('hopeLang2', l); } catch (e) { /* none */ } }, lang);
  await page.goto(base + url);
  return page;
}
/** Everything a person is shown now: the lines as laid out and the hints of the boxes. The switch's own button is not read. */
const read = page => page.evaluate(() => {
  const btn = document.getElementById('langBtn'), was = btn ? btn.style.display : '';
  if (btn) btn.style.display = 'none';
  const out = document.body.innerText.split(/[\n\t]+/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (btn) btn.style.display = was;
  const seen = el => { for (let e = el; e && e !== document.body; e = e.parentElement) { const st = getComputedStyle(e); if (st.display === 'none' || st.visibility === 'hidden') return false; } return true; };
  document.querySelectorAll('[title],[placeholder],[aria-label]').forEach(el => {
    if (el === btn || !seen(el)) return;
    ['title', 'placeholder', 'aria-label'].forEach(a => { const v = el.getAttribute(a); if (v) out.push(v.replace(/\s+/g, ' ').trim()); });
  });
  return out;
});
const settle = async page => { let last = '', same = 0; for (let i = 0; i < 60 && same < 3; i++) { const now = await page.evaluate(() => document.body.innerText); same = now === last ? same + 1 : 0; last = now; await page.waitForTimeout(100); } };

/* ---- what is not two languages, and what is not Swahili ---- */
const byHand = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/language-cut/data/by-hand.json'), 'utf8'));
const TERM_RX = (byHand.terms || []).slice().sort((a, b) => b.length - a.length).map(t => new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'));
const NAMES = /AMINA MFANO|ADMIN MFANO|MENEJA MFANO|KONGOWE|HOPE MICROCREDIT CO\. LTD|HOPE MICROCREDIT|HOPE PMO|HOPE Calls|MKOPO CHAP CHAP|PMO/g;
const pairsIn = lines => lines.filter(s => {
  if (/\s\/$|^\/\s/.test(s)) return true;                 // a separator left hanging at a line's end: a pair a line break cut in two
  const parts = TERM_RX.reduce((t, rx) => t.replace(rx, 'X9'), s).replace(NAMES, 'X9').split(' / ');
  for (let i = 0; i + 1 < parts.length; i++) if (/[A-Za-z]{2,}/.test(parts[i].split(' · ').pop()) && /[A-Za-z]{2,}/.test(parts[i + 1].split(' · ')[0])) return true;
  return false;
});
const SWAHILI = /(?:^|[^A-Za-z'])(ya|wa|za|na|kwa|la|cha|vya|ni|hakuna|haija|haipo|bado|leo|jana|kesho|wiki|mwezi|siku|timu|jina|wateja|mteja|mikopo|mkopo|malipo|marejesho|ripoti|orodha|chagua|ingia|funga|fungua|toka|pakia|angalia|wadhifa|zote|jumla|hali|tarehe|namba|simu|afisa|deni|faili|msimbo|weka|seva|mtandao|umebaki|salio|rejesho|umelipa|ahadi|kumbukumbu|taarifa|inafungua|huna|mfumo)(?=$|[^A-Za-z'])/i;
const swahiliIn = lines => lines.map(s => { let t = s.replace(NAMES, ' '); TERM_RX.forEach(rx => { t = t.replace(rx, ' '); }); const m = SWAHILI.exec(t); return m ? m[1] + ' | ' + s : null; }).filter(Boolean);

const got = { en: {}, sw: {} };
const bad = (lang, fn) => Object.entries(got[lang]).flatMap(([v, lines]) => fn(lines).map(s => v + ': ' + s));

/* ================================================================ the ordinary visit */
for (const lang of ['en', 'sw']) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const page = await ctx.newPage(); const asked = []; page.on('pageerror', e => errs.push(String(e)));
  page.on('request', r => asked.push(new URL(r.url()).pathname));
  if (lang === 'sw') await page.addInitScript(() => localStorage.setItem('hopeLang2', 'sw'));
  // the move to HOPE Calls is stopped at the door, so that what the page said on the way can be read (a page leaving does not answer the browser)
  await page.route('**/call', r => r.abort('aborted'));
  await page.goto(base + '/', { waitUntil: 'commit' });
  for (let i = 0; i < 40 && !asked.includes('/call'); i++) await sleep(100);
  await sleep(600);
  const said = await page.evaluate(() => (document.getElementById('view') || {}).innerText || '').then(x => x.trim());
  got[lang]['on the way to Calls'] = [said];
  check('4a. the ordinary visit goes on to HOPE Calls and never asks for the language file (' + lang + ')', !asked.includes('/mod/lang.js') && asked.includes('/call'), asked);
  check('1a. it says so in one language (' + lang + ')', said === (lang === 'sw' ? 'Inafungua HOPE Calls…' : 'Opening HOPE Calls…'), said);
  await ctx.close();
}

/* ================================================================ the front page's menu */
async function menuWalk(lang, page) {
  const g = got[lang];
  await settle(page);
  g['the sign-in card'] = await read(page);
  await page.click('#go'); await settle(page);
  g['an empty code'] = await read(page);
  await page.fill('#code', 'NOPE9'); await page.click('#go');
  await page.waitForFunction(() => !!document.querySelector('.err') && !document.getElementById('go').disabled); await settle(page);
  g['a wrong code'] = await read(page);
  await page.fill('#code', 'MGR1'); await page.click('#go');
  await page.waitForSelector('.tiles'); await settle(page);
  g['a manager\'s menu, the system closed'] = await read(page);
  await page.click('#out'); await settle(page);
  await page.fill('#code', 'ADM1'); await page.click('#go');
  await page.waitForSelector('.tiles'); await settle(page);
  g['the admin\'s menu'] = await read(page);
}
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  let page = await open(ctx, '/?menu=1');
  await page.waitForFunction(() => !document.getElementById('langBtn').classList.contains('hide'));
  check('3. the menu opens in English and the button offers SW', await page.textContent('#langBtn') === 'SW', await page.textContent('#langBtn'));
  await menuWalk('en', page);
  const enMenu = await read(page);
  await page.click('#langBtn'); await settle(page);
  check('3a. one press is Swahili, kept under the name the portal uses', await page.textContent('#langBtn') === 'EN' && await page.evaluate(() => localStorage.getItem('hopeLang2')) === 'sw');
  got.sw['the menu after the press'] = await read(page);
  await page.click('#langBtn'); await settle(page);
  check('3b. and back again, the same words', JSON.stringify(await read(page)) === JSON.stringify(enMenu), [await read(page), enMenu]);
  await page.click('#langBtn'); await page.click('#out'); await page.reload();
  await page.waitForFunction(() => !document.getElementById('langBtn').classList.contains('hide')); await settle(page);
  check('3c. the choice is remembered at the next open', await page.textContent('#langBtn') === 'EN', await page.textContent('#langBtn'));
  await menuWalk('sw', page);
  await ctx.close();
}
const shown = (l, v) => (got[l][v] || []).join('\n');
check('1b. each error is said in the language showing', /Enter your code\./.test(shown('en', 'an empty code')) && /Weka msimbo wako\./.test(shown('sw', 'an empty code'))
  && !/Weka/.test(shown('en', 'an empty code')) && !/Enter your/.test(shown('sw', 'an empty code')), [got.en['an empty code'], got.sw['an empty code']]);
check('1c. the menu is read whole in each language', /Opening|Call lists/.test(shown('en', 'the admin\'s menu')) && /Orodha za simu/.test(shown('sw', 'the admin\'s menu')) && /All teams/.test(shown('en', 'the admin\'s menu'))
  && /Timu zote/.test(shown('sw', 'the admin\'s menu')) && /1 team\b/.test(shown('en', 'a manager\'s menu, the system closed')) && /Timu 1\b/.test(shown('sw', 'a manager\'s menu, the system closed'))
  && /closed for now/.test(shown('en', 'a manager\'s menu, the system closed')) && /umefungwa kwa sasa/.test(shown('sw', 'a manager\'s menu, the system closed')), { en: got.en['a manager\'s menu, the system closed'], sw: got.sw['a manager\'s menu, the system closed'] });

/* ---- a language file that does not come, or never answers ---- */
for (const how of ['refused', 'never answers']) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const page = await ctx.newPage(); page.on('pageerror', e => errs.push(String(e)));
  await page.route('**/mod/lang.js', r => (how === 'refused' ? r.abort() : new Promise(() => {})));
  const t0 = Date.now();
  await page.goto(base + '/?menu=1', { waitUntil: 'commit' });
  await page.waitForSelector('#go', { timeout: 12000 });
  const ms = Date.now() - t0;
  check('4b. the menu is drawn with the file ' + how + ', and no switch that would do nothing', ms < 8000 && await page.evaluate(() => document.getElementById('langBtn').classList.contains('hide')), ms);
  await ctx.close();
}

/* ================================================================ the customer's page */
async function loanWalk(lang, page) {
  const g = got[lang];
  await settle(page);
  g['the form'] = await read(page);
  await page.click('#go'); await settle(page);
  g['an empty box'] = await read(page);
  await page.fill('#ref', '99999'); await page.click('#go');
  await page.waitForFunction(() => !!document.querySelector('.err') && !document.getElementById('go').disabled); await settle(page);
  g['no such reference'] = await read(page);
  await page.fill('#ref', '12345'); await page.click('#go');
  await page.waitForSelector('.head'); await settle(page);
  g['the loan'] = await read(page);
}
{
  const ctx = await browser.newContext({ viewport: { width: 380, height: 720 } });
  let page = await open(ctx, '/mkopo');
  check('3d. the customer page opens in English', await page.textContent('#langBtn') === 'SW' && await page.title() === 'My Loan · HOPE', [await page.textContent('#langBtn'), await page.title()]);
  await loanWalk('en', page);
  const enLoan = await read(page);
  await page.click('#langBtn'); await settle(page);
  got.sw['the loan after the press'] = await read(page);
  check('3e. one press redraws the loan in Swahili', await page.textContent('#langBtn') === 'EN' && await page.title() === 'Mkopo Wangu · HOPE' && /Malipo yako/.test(got.sw['the loan after the press'].join('\n')) && /AMINA MFANO/.test(got.sw['the loan after the press'].join('\n')), got.sw['the loan after the press']);
  const figures = lines => (lines.join(' ').match(/TZS [0-9,]+/g) || []).join();
  check('3f. and the figures are the same', figures(enLoan) === figures(got.sw['the loan after the press']) && figures(enLoan).length > 10, [figures(enLoan), figures(got.sw['the loan after the press'])]);
  await page.click('#again'); await page.fill('#ref', '555'); await page.click('#langBtn'); await settle(page);
  check('3g. what was typed stays typed when the language changes', await page.inputValue('#ref') === '555' && await page.textContent('#langBtn') === 'SW', await page.inputValue('#ref'));
  await page.click('#langBtn'); await page.reload(); await settle(page);
  check('3h. the choice is remembered', await page.textContent('#langBtn') === 'EN', await page.textContent('#langBtn'));
  await page.fill('#ref', '');
  await loanWalk('sw', page);
  check('3i. nothing hangs off the side of a 380px phone', !(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)));
  await ctx.close();
}

/* ---- what is held over everything read ---- */
if (DUMP) fs.writeFileSync(path.join(DUMP, 'front-one-language.json'), JSON.stringify(got, null, 1));
check('0. the walk read the pages', Object.keys(got.en).length >= 10 && Object.values(got.en).every(l => l.length > 0), Object.entries(got.en).map(([v, l]) => v + ' ' + l.length));
check('1d. in English no line joins two languages', bad('en', pairsIn).length === 0, [...new Set(bad('en', pairsIn))].slice(0, 30));
check('2. in English no Swahili word is left', bad('en', swahiliIn).length === 0, [...new Set(bad('en', swahiliIn))].slice(0, 30));
check('1e. in Swahili no line joins two languages', bad('sw', pairsIn).length === 0, [...new Set(bad('sw', pairsIn))].slice(0, 30));
{
  const ctx = await browser.newContext(); const page = await open(ctx, '/?menu=1');
  await page.waitForSelector('#go'); await sleep(300);
  await page.evaluate(() => document.querySelector('.wrap').insertAdjacentHTML('beforeend', '<p>Hakuna neno jipya hapa / a brand new phrase nobody has</p>'));
  await page.waitForTimeout(200);
  const control = await read(page);
  check('5. a pair nobody has seen is found, so a mixed line cannot pass unseen', pairsIn(control).some(s => /neno jipya/.test(s)) && swahiliIn(control).some(s => /neno jipya/.test(s)), pairsIn(control).slice(0, 4));
  await ctx.close();
}
check('6. no page error', errs.length === 0, errs.slice(0, 8));

await browser.close(); server.close();
for (const n of ok) console.log('  ok   ' + n);
for (const n of fail) console.log('  FAIL ' + n);
console.log(`\n${ok.length} passed, ${fail.length} failed`);
process.exit(fail.length ? 1 : 0);
