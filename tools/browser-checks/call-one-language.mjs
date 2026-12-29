/* HOPE CALLS, ONE LANGUAGE AT A TIME, IN A REAL BROWSER (handbook Part 345): the REAL public/call.html (its cutter and its table inside it) and its modules
   against the REAL server over the repository's own fake database. The owner, 28 Dec 2026: "i think as per agreement i shouldnt see mixed language nomore" ...
   "THE whole system : and multi language switch on top is one that works".

   HOW. A phone opens the page: the sign-in card, then an officer signs in and every list and card is opened, then a leader and the Report; then the switch
   beside the search box is pressed and the same screens are opened again in Swahili. On each screen everything a person is shown is read: the text as laid
   out, and every hint and choice. Held:
     1. no line in either language joins two languages with " / ";
     2. in English no Swahili word is left (the loan words and the terms the owner keeps are set aside, and the made-up names);
     3. the press really changes the screens and is remembered at the next open;
     4. what a person typed is left as typed, and the message sent to a customer is not touched by the switch;
     5. the helper is told the language of the switch;
     6. and the reading itself can fail: a pair nobody has seen, put on the page on purpose, is found.

   Lives OUTSIDE test/ on purpose: it needs a browser. To run it: node tools/browser-checks/call-one-language.mjs
   CHROME overrides the browser path; DUMP=<dir> writes what was read on each screen; SHOTS=<dir> saves pictures. Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { signedInThisWeek, WHOLE_STAFF } from './_phone-signed-in.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const DUMP = process.env.DUMP || '';
const SHOTS = process.env.SHOTS || '';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { CALL_REPORT_RPC, EXTRA_FOLLOWUP_RPC } = await import(path.join(ROOT, 'test/snapshot-totals-rpc.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));

const NOW = Date.now(), EAT = NOW + 3 * 3600 * 1000;
const day = n => new Date(EAT + n * 86400000).toISOString().slice(0, 10);
const TODAY = day(0), TOMORROW = day(1), OLD = day(-600);
const WD = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(TODAY + 'T12:00:00Z').getUTCDay()];
const cust = (ref, o = {}) => ({ ref, full_name: 'CUSTOMER ' + ref.slice(-3), contact: '0712000' + ref.slice(-3), guarantor_name: 'GUARANTOR ONE', guarantor_contact: '0715000' + ref.slice(-3),
  team: 'KONGOWE', ...o });
const repay = (ref, type, date, o = {}) => ({ ...cust(ref), payment_expected: 2000, arrears: 600, todays_status: 'UNPAID', due_summary: '3/6', snapshot_type: type, snapshot_date: date,
  upload_batch: 'b-' + type, created_at: TODAY + 'T03:00:00Z', ...o });
const reg = (ref, status, o = {}) => ({ ...cust(ref), arrears: 900, rejesho: 3000, status, fu_status: '', ds: '3-6', days_elapsed: 40, disb_date: '2026-06-01', updated_at: TODAY + 'T05:00:00Z', ...o });
const deck = (ref, type, arrears, o = {}) => ({ ...cust(ref), docket_no: ref + '1', status: 'Defaulter', ds: '3-6', dc: 3, days_elapsed: 40, balance: 5000, branch: 'KONGOWE', zone: 'DAR CENTER',
  disb_date: '2026-06-01', expire_date: '2026-09-01', chronic_date: ref.endsWith('504') ? OLD : '2026-11-01', last_trans_date: '2026-10-01', weekday: WD, snapshot_date: TODAY, snapshot_type: type,
  upload_batch: 'b-' + type, created_at: TODAY + 'T04:00:00Z', arrears, ...o });
const code = (c, name, role, teams) => ({ code: c, name, role, teams, tabs: [], supervisor: null });
const officer = (id, name, phone, o = {}) => ({ id, name, phone, status: 'Active', role: 'FIELD OFFICER', team: 'KONGOWE', zone: 'DAR CENTER', ...WHOLE_STAFF, ...o });

const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [{ team: 'KONGOWE', zone: 'DAR CENTER', team_code: 'KON123', gmo: 'GMO MFANO', manager: 'MENEJA MFANO', opm: null, recovery: 'ASHA JUMA', credit: null, expected: null, bike: 'BAIKI MFANO' }],
  roles: [], access_codes: [code('LEAD1', 'MENEJA MFANO', 'MANAGER', ['KONGOWE']), code('BIKE1', 'BAIKI MFANO', 'BIKE', ['KONGOWE'])],
  staff_registry: [officer('CK01/2026', 'JUMA ISSA', '0712999999'), officer('CK02/2026', 'NEEMA PAUL', '0712888888', { phone2: '', tin: '' })],
  repayment_snapshots: [repay('9-555-00101', 'today', TODAY), repay('9-555-00102', 'today', TODAY, { todays_status: 'PAID' }),
    repay('9-555-00103', 'current', TODAY), repay('9-555-00103', 'today', TODAY, { payment_expected: 0, arrears: 0 }), repay('9-555-00104', 'tomorrow', TOMORROW, { due_summary: '1/6' })],
  defaulter_snapshots: [deck('9-555-00501', 'initial', 900), deck('9-555-00501', 'current', 600), deck('9-555-00504', 'initial', 4000, { status: 'Chronic' }), deck('9-555-00504', 'current', 4000, { status: 'Chronic' })],
  followup_status: [reg('9-555-00501', 'Defaulter', { fu_status: 'Ametoa Ahadi' }), reg('9-555-00502', 'Expired'), reg('9-555-00503', 'Chronic', { fu_status: 'Ana namba nyingine' }), reg('9-555-00504', 'Chronic')],
  followup_comments: [{ ref: '9-555-00501', team: 'KONGOWE', comment: 'maneno yake / what was typed', status: 'Ametoa Ahadi', username: 'ASHA JUMA', created_at: TODAY + 'T06:00:00Z', promise_date: TOMORROW }],
  followup_photos: [], received_payments: [], demand_notices: [{ ref: '9-555-00501', team: 'KONGOWE', full_name: 'CUSTOMER 501', created_at: '2026-10-01T00:00:00Z', arrears: 900 }],
  complaints: [{ id: 'C1', ref: '9-555-00502', team: 'KONGOWE', full_name: 'CUSTOMER 502', category: 'Other', status: 'OPEN', note: 'the words a person typed', created_at: TODAY + 'T06:00:00Z', username: 'ASHA JUMA' }],
  customer_locations: [], hints: [], performance_records: [], call_users: [], call_logs: [], call_agents: [], loans: [], audit_log: [], checklist_entries: [],
  advance_requests: [], claudian_chats: [], team_holders: [], leader_onboarding: [], recommendations: [], writeoff_cases: [], writeoff_files: [], accommodation_payouts: [], points_payouts: [], points_call_weeks: [],
}, { rpc: { ...CALL_REPORT_RPC, ...EXTRA_FOLLOWUP_RPC } });
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};
const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 2500) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand|claudian/i;

async function phone(label) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  await signedInThisWeek(ctx);
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(12000);
  await page.goto(base + '/call');
  return { ctx, page };
}
/** Everything a person is shown now: the lines as laid out, then the hints and choices. The switch's own button is not read. */
const read = page => page.evaluate(() => {
  const out = [];
  const hidden = [...document.querySelectorAll('.langBtn')].map(el => [el, el.style.display]);
  hidden.forEach(([el]) => { el.style.display = 'none'; });
  document.body.innerText.split(/[\n\t]+/).forEach(s => { if (s.trim()) out.push(s.replace(/\s+/g, ' ').trim()); });
  hidden.forEach(([el, was]) => { el.style.display = was; });
  const seen = el => { for (let e = el; e && e !== document.body; e = e.parentElement) { const st = getComputedStyle(e); if (st.display === 'none' || st.visibility === 'hidden') return false; } return true; };
  document.querySelectorAll('[title],[placeholder],[aria-label]').forEach(el => {
    if (el.classList.contains('langBtn') || !seen(el)) return;
    ['title', 'placeholder', 'aria-label'].forEach(a => { const v = el.getAttribute(a); if (v) out.push(v.replace(/\s+/g, ' ').trim()); });
  });
  document.querySelectorAll('select option').forEach(o => { if (seen(o.parentElement)) out.push(o.textContent.replace(/\s+/g, ' ').trim()); });
  return out;
});
const still = async page => {
  let last = '', same = 0;
  for (let i = 0; i < 60 && same < 3; i++) {
    const now = await page.evaluate(() => document.body.innerText.length + ':' + document.querySelectorAll('.spin,.sk:not(.hide)').length);
    same = now === last ? same + 1 : 0; last = now;
    await page.waitForTimeout(120);
  }
};

/* ---- what is not two languages, and what is not Swahili ---- */
const byHand = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/language-cut/data/by-hand.json'), 'utf8'));
const TERMS = (byHand.terms || []).slice().sort((a, b) => b.length - a.length);
// the statuses and column names the owner keeps in one form, however a screen cases them
const TERM_RX = TERMS.map(t => new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'));
// a slash that is inside ONE language ("name / number" is one English phrase; "Status / Disb" is the owner's own label: status and disbursement date)
const WITHIN = /name \/ number|jina \/ namba|Status \/ Disb/g;
const NAMES = /CUSTOMER \d+|GUARANTOR ONE|KONGOWE|DAR CENTER|JUMA ISSA|NEEMA PAUL|ASHA JUMA|MENEJA MFANO|BAIKI MFANO|GMO MFANO|maneno yake \/ what was typed|the words a person typed/g;
const pairsIn = lines => lines.filter(s => {
  const bare = TERM_RX.reduce((t, rx) => t.replace(rx, 'X9'), s).replace(NAMES, 'X9').replace(WITHIN, 'X9');
  const parts = bare.split(' / ');
  for (let i = 0; i + 1 < parts.length; i++) if (/[A-Za-z]{2,}/.test(parts[i].split(' · ').pop()) && /[A-Za-z]{2,}/.test(parts[i + 1].split(' · ')[0])) return true;
  return false;
});
const SWAHILI = /(?:^|[^A-Za-z'])(ya|wa|za|na|kwa|la|cha|vya|ni|hakuna|haija|haipo|haiwezi|bado|leo|jana|kesho|wiki|mwezi|mwaka|siku|timu|jina|wateja|mteja|mikopo|mkopo|malipo|marejesho|ripoti|orodha|hifadhi|futa|ongeza|badilisha|chagua|tafuta|ingia|toka|funga|fungua|tuma|pakua|pakia|bonyeza|angalia|inapakia|maombi|ombi|mfumo|mtumiaji|kiongozi|wadhifa|cheo|zote|yote|jumla|kiwango|hali|aina|tarehe|muda|sababu|maelezo|tafadhali|taarifa|andika|namba|simu|afisa|maafisa|kazi|pesa|kiasi|karibu|mdhamini|deni|ahadi|amepigiwa|ruhusu|ghairi|endelea|baadaye|hana|zangu|wote|nyota|pointi|mpya|kwanza|tena)(?=$|[^A-Za-z'])/i;
const swahiliIn = lines => lines.map(s => {
  let t = s.replace(NAMES, ' ').replace(/Ana namba nyingine/gi, ' ').replace(/\bRipoti\b(?= )/g, ' ');
  TERM_RX.forEach(rx => { t = t.replace(rx, ' '); });
  const m = SWAHILI.exec(t);
  return m ? m[1] + ' | ' + s : null;
}).filter(Boolean);

const got = { en: {}, sw: {} };
let shotN = 0;
async function keep(lang, name, page) {
  await still(page);
  got[lang][name] = await read(page);
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, String(++shotN).padStart(2, '0') + '-' + lang + '-' + name.replace(/\W+/g, '-') + '.png') });
}
const click = async (page, sel) => { await page.locator(sel).first().click(); };
const closeSheet = page => page.evaluate(() => { const c = document.getElementById('sheetClose'); if (c) c.click(); });

/* ---------------------------------------------------------------- an officer ---------------------------------------------------------------- */
async function officerWalk(lang, { page }) {
  await keep(lang, 'officer: lists open', page);
  for (const v of ['today', 'tomorrow', 'def', 'exp', 'chr']) {
    await click(page, '.tabs button[data-v="' + v + '"]');
    await keep(lang, 'officer: tab ' + v, page);
  }
  await click(page, '.tabs button[data-v="def"]');
  await page.locator('.crow[data-ref="9-555-00501"] .crow-main').first().click();
  await page.locator('#sheetBody').getByText('9-555-00501').first().waitFor();
  await keep(lang, 'officer: a defaulter card', page);
  const save = page.locator('#sheetBody #fuSave');
  if (await save.count()) { await save.click(); await page.waitForTimeout(250); got[lang]['officer: save with nothing chosen'] = [await page.evaluate(() => document.getElementById('toast').innerText)]; }
  await closeSheet(page);
  await click(page, '.tabs button[data-v="chr"]');
  await page.locator('.crow[data-ref="9-555-00504"] .crow-main').first().click();
  await page.locator('#sheetBody').getByText('9-555-00504').first().waitFor();
  await page.waitForTimeout(900);
  await keep(lang, 'officer: an extra followup card', page);
  await closeSheet(page);
  await page.fill('#listQ', 'CUSTOMER 5'); await page.waitForTimeout(700);
  await keep(lang, 'officer: a search', page);
  await page.fill('#listQ', 'NOBODY AT ALL'); await page.waitForTimeout(900);
  await keep(lang, 'officer: a search that finds nothing', page);
  await page.fill('#listQ', ''); await page.waitForTimeout(300);
  await starred(page, { stars: 4, starsBasis: 'avg', starsOwn: 26, starsAvg: 25, starsN: 12, starsPct: 104 });
  await click(page, '#callStars'); await page.waitForTimeout(900);
  await keep(lang, 'officer: the stars', page);
  await click(page, '#starsPop');
  await click(page, '#bellBtn'); await page.waitForTimeout(900);
  await keep(lang, 'officer: the bell', page);
  await closeSheet(page);
  await page.evaluate(() => { const b = document.getElementById('bootErr'); b.classList.remove('hide'); document.getElementById('scrBoot').style.display = 'flex'; });
  await keep(lang, 'boot: the server does not answer', page);
  await page.evaluate(() => { document.getElementById('bootErr').classList.add('hide'); document.getElementById('scrBoot').style.display = ''; });
  await page.evaluate(() => { const p = document.getElementById('bgPrompt'); p.classList.add('open'); p.style.display = 'flex'; ['duBar', 'duHelp'].forEach(id => { const e = document.getElementById(id); if (e) e.classList.remove('hide'); }); });
  await keep(lang, 'officer: the permissions prompts', page);
  await page.evaluate(() => { const p = document.getElementById('bgPrompt'); p.classList.remove('open'); p.style.display = ''; ['duBar', 'duHelp'].forEach(id => { const e = document.getElementById(id); if (e) e.classList.add('hide'); }); });
}
async function signIn(page, o) {
  await page.waitForSelector('#regPhone');
  if (o.leader) await click(page, '.regToggleBtn[data-role="leader"]');
  await page.fill('#regPhone', o.phone);
  if (o.leader) await page.fill('#regCode', o.code);
  else { await page.fill('#regStaffId', o.staffId); await page.fill('#regPass', o.code); }
  await click(page, '#regBtn');
  await page.waitForSelector('#scrApp', { state: 'visible' });
  await page.waitForFunction(() => S && S.boot && S.boot.name);
}

/* The stars come from figures this made-up book does not carry, so they are given to the page as the server would, and drawn by the page's own painter. */
const starred = (page, d) => page.evaluate(x => { Object.assign(S.boot, x); callStarsPaint_(S.boot); }, d);
const A = await phone('officer');
await A.page.waitForSelector('#regPhone');
await keep('en', 'sign-in: officer', A.page);
await click(A.page, '.regToggleBtn[data-role="leader"]');
await keep('en', 'sign-in: leader', A.page);
await click(A.page, '.regToggleBtn[data-role="officer"]');
await click(A.page, '#regBtn'); await A.page.waitForTimeout(250);
await keep('en', 'sign-in: nothing filled', A.page);
await signIn(A.page, { phone: '0712999999', staffId: 'CK01/2026', code: 'KON123' });
await still(A.page);
await officerWalk('en', A);

/* ---- the switch: one press, then the same walk in Swahili ---- */
const before = got.en['officer: tab def'].join('\n');
await click(A.page, '#scrApp .langBtn');
await A.page.waitForFunction(() => S.lang === 'sw');
await still(A.page);
await officerWalk('sw', A);
check('3a. one press changes the screens', got.sw['officer: tab def'].join('\n') !== before, got.sw['officer: tab def'].slice(0, 8));
const helperSays = await A.page.evaluate(() => S.lang);
await A.page.reload(); await A.page.waitForSelector('#scrApp', { state: 'visible' }); await still(A.page);
const again = await A.page.evaluate(() => ({ lang: S.lang, btn: document.querySelector('#scrApp .langBtn').textContent }));
check('3b. the choice is remembered at the next open', again.lang === 'sw' && again.btn === 'EN', again);
await click(A.page, '#scrApp .langBtn');
await A.page.waitForFunction(() => S.lang === 'en'); await still(A.page);

/* ---- an officer whose HR record lacks a detail: the dialog that asks for it ---- */
const B = await phone('officer lacking');
await signIn(B.page, { phone: '0712888888', staffId: 'CK02/2026', code: 'KON123' });
await B.page.waitForTimeout(1500);
await keep('en', 'officer: the HR details dialog', B.page);
await click(B.page, '#scrApp .langBtn').catch(() => B.page.evaluate(() => { document.querySelector('#scrApp .langBtn').click(); }));
await B.page.waitForTimeout(300);
await keep('sw', 'officer: the HR details dialog', B.page);
await B.ctx.close();

/* ---- a leader: Ripoti and the Exp.Def list ---- */
const L = await phone('leader');
await signIn(L.page, { leader: true, phone: '0788111222', code: 'LEAD1' });
async function leaderWalk(lang) {
  await keep(lang, 'leader: lists open', L.page);
  if (await L.page.locator('#tabReports:not(.hide)').count()) { await click(L.page, '#tabReports'); await L.page.waitForTimeout(1200); await keep(lang, 'leader: the report', L.page); }
  if (await L.page.locator('#tabExpdf:not(.hide)').count()) { await click(L.page, '#tabExpdf'); await L.page.waitForTimeout(1200); await keep(lang, 'leader: exp def', L.page); }
  await starred(L.page, { stars: 3, starsBasis: 'week', starsPct: 87.5, starsSales: 80, starsCollection: 95, starsRecovery: null });
  await click(L.page, '#callStars'); await L.page.waitForTimeout(900); await keep(lang, 'leader: the stars', L.page); await click(L.page, '#starsPop');
}
await leaderWalk('en');
await L.page.evaluate(() => { document.querySelector('#scrApp .langBtn').click(); });
await L.page.waitForFunction(() => S.lang === 'sw'); await still(L.page);
await leaderWalk('sw');
await L.page.evaluate(() => { document.querySelector('#scrApp .langBtn').click(); });
await L.page.waitForFunction(() => S.lang === 'en'); await still(L.page);
const BIKE = await phone('bike');
await signIn(BIKE.page, { leader: true, phone: '0788111224', code: 'BIKE1' });
await BIKE.page.waitForTimeout(1200);
await keep('en', 'bike: opens on its list', BIKE.page);
await BIKE.ctx.close();

/* ---------------------------------------------------------------- what is held ---------------------------------------------------------------- */
if (DUMP) fs.writeFileSync(path.join(DUMP, 'call-one-language.json'), JSON.stringify(got, null, 1));
const bad = (seen, fn) => Object.entries(seen).flatMap(([v, lines]) => fn(lines).map(s => v + ': ' + s));
check('0. the walk read the screens', Object.keys(got.en).length >= 18 && Object.values(got.en).every(l => l.length > 0), { en: Object.keys(got.en), empty: Object.entries(got.en).filter(([, l]) => !l.length).map(([v]) => v) });
check('1a. in English no line joins two languages', bad(got.en, pairsIn).length === 0, [...new Set(bad(got.en, pairsIn))].slice(0, 30));
check('2. in English no Swahili word is left', bad(got.en, swahiliIn).length === 0, [...new Set(bad(got.en, swahiliIn))].slice(0, 60));
check('1b. in Swahili no line joins two languages', bad(got.sw, pairsIn).length === 0, [...new Set(bad(got.sw, pairsIn))].slice(0, 30));

/* ---- 4. typed words, and the message to a customer ---- */
const typedSeen = got.en['officer: a defaulter card'].join('\n');
check('4a. what a person typed is shown as typed', typedSeen.includes('maneno yake / what was typed'), typedSeen.slice(0, 400));
const sms = await A.page.evaluate(() => ({ pay: typeof paySmsText_ === 'function' ? paySmsText_('REF1') : '', g: typeof gSmsText_ === 'function' ? gSmsText_('GUARANTOR ONE', 'CUSTOMER 501', 900, 5000) : '' }));
check('4b. the messages sent to a customer are not touched by the switch', /^JINSI YA KUJILIPIA/.test(sms.pay) && /^Habari GUARANTOR ONE, unakumbushwa/.test(sms.g), sms);
/* ---- 5. the helper ---- */
const helper = await A.page.evaluate(() => { let opts = null; window.ClaudianPMO = { mount: o => { opts = o; } }; return new Promise(res => { setTimeout(() => res(opts ? opts.lang() : null), 0); }); });
check('5. the helper is told the language of the switch', helper === null ? /lang: function\(\)\{ return S\.lang === 'sw' \? 'sw' : 'en'; \}/.test(fs.readFileSync(path.join(ROOT, 'public/call.html'), 'utf8')) : helper === 'en', { helper, helperSays });

/* ---- 6. the reading itself can fail ---- */
await click(A.page, '.tabs button[data-v="def"]'); await still(A.page);
await A.page.evaluate(() => { document.getElementById('body').insertAdjacentHTML('beforeend', '<p id="nl">Hakuna neno jipya hapa / a brand new phrase nobody has</p>'); });
await A.page.waitForTimeout(200);
const control = await read(A.page);
check('6. a pair nobody has seen is found, so a mixed line cannot pass unseen', pairsIn(control).some(s => /neno jipya/.test(s)) && swahiliIn(control).some(s => /neno jipya/.test(s)), pairsIn(control).slice(0, 4));

check('7. no page error', errs.length === 0, errs.slice(0, 8));
await A.ctx.close(); await L.ctx.close();
await browser.close();
server.close();
for (const n of ok) console.log('  ok   ' + n);
for (const n of fail) console.log('  FAIL ' + n);
console.log(`\n${ok.length} passed, ${fail.length} failed`);
process.exit(fail.length ? 1 : 0);
