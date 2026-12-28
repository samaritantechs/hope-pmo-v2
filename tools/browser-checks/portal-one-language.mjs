/* EVERY SCREEN OF THE PORTAL, ONE LANGUAGE AT A TIME, IN A REAL BROWSER (handbook Part 344): the REAL public/app.html, its modules and public/mod/lang.js against
   the REAL server over the repository's own fake database. The owner, 28 Dec 2026: "i think as per agreement i shouldnt see mixed language nomore" ... "THE whole
   system : and multi language switch on top is one that works".

   HOW. The admin signs in (the page opens in English) and every screen the menu and the page know is opened, then the top switch is pressed and every screen is
   opened again in Swahili, then pressed back. On each screen everything a person is shown is read: the text as it is laid out, and every hint, heading of a list
   and choice of a list. Held:
     1. no text in either language joins two languages with " / ";
     2. in English no Swahili word is left (the loan words and the terms the owner keeps are set aside, and the made-up names);
     3. the press really changes the screens, and the press back puts the English again;
     4. what a person typed is left as typed, and what an option of a list MEANS is left as it was;
     5. a file the portal saves (CSV) has one language in its headings and still begins with the byte order mark Excel needs;
     6. the two questions the page asks (a delete) are in one language;
     7. and the reading itself can fail: a pair nobody has seen, put on the page on purpose, is found.

   Lives OUTSIDE test/ on purpose: it needs a browser. To run it: node tools/browser-checks/portal-one-language.mjs
   CHROME overrides the browser path; DUMP=<dir> writes what was read on each screen. Made-up people only. */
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

const NOW = Date.now(), TODAY = new Date(NOW + 3 * 3600 * 1000).toISOString().slice(0, 10);
const WD = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(TODAY + 'T12:00:00Z').getUTCDay()];
const T = (team, code, o = {}) => ({ team, zone: 'DAR EAST', team_code: code, gmo: 'DEMO GMO', manager: 'DEMO MANAGER', opm: null, recovery: null, credit: null, expected: null, bike: null, ...o });
const cust = (ref, team, o = {}) => ({ ref, full_name: 'CUSTOMER ' + ref.slice(-3), contact: '712000001', team, ...o });
const deck = (ref, team, type, arrears) => ({ ...cust(ref, team), docket_no: ref.replace(/\W/g, '') + '1', guarantor_name: 'GUARANTOR ONE', guarantor_contact: '715000555', disb_date: '2026-06-01', status: 'Defaulter', ds: '3-6', dc: 4,
  days_elapsed: 40, balance: 5000, branch: team, snapshot_date: TODAY, weekday: WD, upload_batch: 'b-' + type, created_at: TODAY + 'T04:00:00Z', snapshot_type: type, arrears });
const code = (c, name, role, teams) => ({ code: c, name, role, teams, tabs: [], supervisor: null });
const data = {
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [T('KONGOWE', 'KON 1'), T('MBEZI', 'MBE 1'), T('TEGETA', 'TEG 1')],
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'GMO', tabs: ['dashboard'] }, { role: 'MANAGER', tabs: ['dashboard'] }, { role: 'FIELD OFFICER', tabs: [] }],
  access_codes: [code('ADM1', 'DEMO ADMIN', 'ADMIN', []), code('GMO1', 'DEMO GMO', 'GMO', ['KONGOWE']), code('MGR1', 'DEMO MANAGER', 'MANAGER', ['MBEZI'])],
  staff_registry: [{ staff_id: 'HOPE/001/2026', name: 'DEMO OFFICER', role: 'FIELD OFFICER', zone: 'DAR EAST', team: 'KONGOWE', status: 'ACTIVE', phone: '0712000111' }],
  defaulter_snapshots: [deck('9-555-00001', 'KONGOWE', 'initial', 900), deck('9-555-00001', 'KONGOWE', 'current', 600), deck('9-555-00002', 'MBEZI', 'initial', 1200), deck('9-555-00002', 'MBEZI', 'current', 1200)],
  repayment_snapshots: [{ ...cust('9-555-00003', 'KONGOWE'), todays_status: 'UNPAID', due_summary: '3-6', payment_expected: 1000, arrears: 600, snapshot_type: 'current', snapshot_date: TODAY, upload_batch: 'e1', created_at: TODAY + 'T05:00:00Z' }],
  followup_status: [{ ...cust('9-555-00001', 'KONGOWE'), status: 'Defaulter', ds: '3-6', arrears: 600, fu_status: null, updated_at: TODAY + 'T04:00:00Z' }],
  followup_comments: [], followup_photos: [], received_payments: [], demand_notices: [], complaints: [], customer_locations: [], hints: [],
  performance_records: [], call_users: [{ name: 'DEMO OFFICER', role: 'FIELD OFFICER', team: 'KONGOWE', active: true }], call_logs: [], call_agents: [],
  accommodation_payouts: [], points_payouts: [], points_call_weeks: [], loans: [], audit_log: [], checklist_entries: [], advance_requests: [], claudian_chats: [],
  team_holders: [], leader_onboarding: [], recommendations: [],
};
const db = fakeDb(data, { rpc: { call_board_rollup: () => ({ w: [], t: [], min: 5, pf: true }) } });
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};
const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 1600) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 }, acceptDownloads: true });
const page = await ctx.newPage();
const asked = [];
page.on('pageerror', e => errs.push(String(e)));
page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
page.on('dialog', d => { asked.push(d.message()); return d.dismiss(); });
page.setDefaultTimeout(15000);
await page.goto(base + '/portal');
await page.waitForSelector('#code');
await page.fill('#code', 'ADM1');
await page.click('#inBtn');
await page.waitForFunction(() => typeof S === 'object' && !!S.me);
await page.waitForSelector('#nav button');

/** Wait until the screen has stopped changing. */
async function still() {
  let last = '', same = 0;
  for (let i = 0; i < 60 && same < 3; i++) {
    const now = await page.evaluate(() => [(document.getElementById('view') || {}).innerHTML || '', (document.getElementById('drawer') || {}).innerHTML || ''].join('|').length + ':' + document.querySelectorAll('.spin, .loading, .spinner').length);
    same = now === last ? same + 1 : 0; last = now;
    await page.waitForTimeout(120);
  }
}
/** Everything a person is shown now: the lines as they are laid out, then the hints, list headings and choices. The switch's own button is not read. */
const read = (skip) => page.evaluate(sel => {
  const out = [];
  const hidden = [document.getElementById('langBtn'), sel ? document.querySelector(sel) : null].filter(Boolean).map(el => [el, el.style.display]);
  hidden.forEach(([el]) => { el.style.display = 'none'; });
  document.body.innerText.split(/[\n\t]+/).forEach(s => { if (s.trim()) out.push(s.replace(/\s+/g, ' ').trim()); });
  hidden.forEach(([el, was]) => { el.style.display = was; });
  document.querySelectorAll('[title],[placeholder],[aria-label],optgroup[label],input[type="button"],input[type="submit"]').forEach(el => {
    if (el.id === 'langBtn' || (sel && el.closest(sel))) return;
    ['title', 'placeholder', 'aria-label'].forEach(a => { const v = el.getAttribute(a); if (v) out.push(v.replace(/\s+/g, ' ').trim()); });
    if (el.nodeName === 'OPTGROUP') out.push(el.label);
    if (el.nodeName === 'INPUT') out.push(el.value);
  });
  document.querySelectorAll('select option').forEach(o => out.push(o.textContent.replace(/\s+/g, ' ').trim()));
  return out;
}, skip || '');
const optionValues = () => page.evaluate(() => [...document.querySelectorAll('#view select')].map(s => [...s.options].map(o => o.value).join(',')).join(';'));

/* ---- the terms the owner keeps in both languages (the statuses of a follow-up, the column names, ...) ---- */
const byHand = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/language-cut/data/by-hand.json'), 'utf8'));
const TERMS = (byHand.terms || []).slice().sort((a, b) => b.length - a.length);
/* ---- what may join two things with a slash and is not two languages: figures, the statuses of a payment, a pair of made-up names ---- */
const NAMES = /DEMO [A-Z]+|CUSTOMER \d+|GUARANTOR ONE|KONGOWE|MBEZI|TEGETA|DAR EAST/g;
const ALLOWED = [/^PAID \/ OVERPAID$/, /^Legal \/ Demand Notices$/];      // a payment status, and a menu name that was always English on both sides of its slash
/* ---- a slash that joins two things of one language: rates, a formula, the two payment statuses, two screens' names, two Swahili words ---- */
const ONE_TONGUE = [/PAID \/ (?:per )?OVERPAID/g, /ARREARS \/ BALANCE/g, /(?:\d[\d.,]*%?|\bKB|\bMB|\bloans) \/ (?:week|wiki|month)\b/g, /\d% \/ TZS/g, /Teams & Staff \/ Access codes/g, /Ombi la likizo \/ Ruhusa/g];
const pairsIn = lines => lines.filter(s => {
  if (ALLOWED.some(r => r.test(s))) return false;
  const bare = TERMS.reduce((t, w) => t.split(w).join('X9'), ONE_TONGUE.reduce((t, r) => t.replace(r, 'X9'), s)).replace(NAMES, 'X9');
  const parts = bare.split(' / ');
  for (let i = 0; i + 1 < parts.length; i++) if (/[A-Za-z]{2,}/.test(parts[i].split(' · ').pop()) && /[A-Za-z]{2,}/.test(parts[i + 1].split(' · ')[0])) return true;
  return false;
});
/* ---- Swahili in English: the common words of the screens' Swahili. The owner's loan words and the terms they keep are taken out first. ---- */
/* not the screen's own words: a blank to be filled ({namba}), a model's name, a mobile-money product, the phone app's Kesho tab, and the message a locked phone shows */
const NOT_WORDS = /\{[a-z]+\}|claude-haiku-[\d-]+|TIGO PESA|\bKesho tab\b|Simu hii ni mali ya [A-Z ]+\. Irudishe ofisini\./g;
const SWAHILI = /(?:^|[^A-Za-z'])(ya|wa|za|na|kwa|la|cha|vya|ni|hakuna|haiku|haija|haipo|haiwezi|bado|leo|jana|kesho|wiki|mwezi|mwaka|siku|timu|jina|wateja|mteja|mikopo|mkopo|malipo|marejesho|ripoti|orodha|hifadhi|futa|ongeza|badilisha|chagua|tafuta|ingia|toka|funga|fungua|tuma|pakua|pakia|bonyeza|angalia|inapakia|maombi|ombi|mfumo|mtumiaji|watumiaji|viongozi|kiongozi|wadhifa|cheo|zote|yote|jumla|kiwango|hali|aina|tarehe|muda|sababu|maelezo|tafadhali|kamisheni|taarifa|hakiki|andika|namba|simu|afisa|maafisa|kazi|pesa|kiasi)(?=$|[^A-Za-z'])/i;
const swahiliIn = lines => lines.map(s => {
  let t = s.replace(NAMES, ' ').replace(NOT_WORDS, ' ').replace(/Ana namba nyingine/gi, ' ').replace(/\[namba\]|\bRipoti\b/g, ' ');     // a follow-up status quoted in a note, the mark a removed number leaves, and the name of the phone's report screen
  TERMS.forEach(w => { t = t.split(w).join(' '); });
  const m = SWAHILI.exec(t);
  return m ? m[1] + ' | ' + s : null;
}).filter(Boolean);

/* ---- every screen the page knows: the core's, the modules' and the menu's own entries ---- */
const SCREENS = await page.evaluate(() => [...new Set([...document.querySelectorAll('#nav button[data-v]')].map(b => b.getAttribute('data-v'))
  .concat(Object.keys(VIEWS), Object.keys(MOD_OF)))].filter(v => v !== 'noaccess' && v !== 'upload'));
check('0. the walk has the screens to walk', SCREENS.length >= 60, SCREENS.length + ' screens');

async function walk(label, core) {
  const seen = {};
  for (const v of SCREENS) {
    try {
      await page.evaluate(x => go(x), v);
      await still();
      seen[v] = await read();
      if (core) core[v] = await read('#pushBar');
    } catch (e) { seen[v] = ['the screen could not be opened: ' + String(e.message || e).split('\n')[0]]; }
    await page.evaluate(() => { const d = document.getElementById('drawer'); if (d && typeof closeDrawer === 'function') closeDrawer(); });
  }
  if (DUMP) fs.writeFileSync(path.join(DUMP, 'one-language-' + label + '.json'), JSON.stringify(seen, null, 1));
  return seen;
}
const bad = (seen, fn) => Object.entries(seen).flatMap(([v, lines]) => fn(lines).map(s => v + ': ' + s));

const core = {};
const en = await walk('en', core);
const notOpened = Object.entries(en).filter(([, l]) => /^the screen could not be opened/.test(l[0] || '')).map(([v, l]) => v + ' ' + l[0]);
check('0a. every screen opened', notOpened.length === 0, notOpened.slice(0, 6));
check('1a. in English no line joins two languages', bad(en, pairsIn).length === 0, [...new Set(bad(en, pairsIn))].slice(0, 20));
check('2. in English no Swahili word is left', bad(en, swahiliIn).length === 0, [...new Set(bad(en, swahiliIn))].slice(0, 20));

await page.click('#langBtn');
await page.waitForFunction(() => S.lang === 'sw');
await still();
const sw = await walk('sw');
check('1b. in Swahili no line joins two languages', bad(sw, pairsIn).length === 0, [...new Set(bad(sw, pairsIn))].slice(0, 20));
const changed = SCREENS.filter(v => (en[v] || []).join('\n') !== (sw[v] || []).join('\n')).length;
check('3a. one press changes the screens', changed >= Math.round(SCREENS.length * 0.9), changed + ' of ' + SCREENS.length);

await page.click('#langBtn');
await page.waitForFunction(() => S.lang === 'en');
await still();
const back = [];
for (const v of ['followup', 'dashboard', 'settings']) {
  await page.evaluate(x => go(x), v); await still();
  const now = await read('#pushBar'), was = core[v] || [];
  const diff = now.filter(s => !was.includes(s)).concat(was.filter(s => !now.includes(s)));
  if (now.join('\n') !== was.join('\n')) back.push(v + ': ' + (diff.slice(0, 4).join(' || ') || 'the same lines in another order'));
}
check('3b. a second press puts the English back', back.length === 0, back);

/* ---- 4. typed words and the meaning of a choice ---- */
await page.evaluate(() => go('followup')); await still();
const valuesEn = await optionValues();
await page.click('#langBtn'); await page.waitForFunction(() => S.lang === 'sw'); await still();
const valuesSw = await optionValues();
await page.click('#langBtn'); await page.waitForFunction(() => S.lang === 'en'); await still();
check('4a. what an option of a list means is left as it was', valuesEn.length > 0 && valuesEn === valuesSw, { en: valuesEn.slice(0, 200), sw: valuesSw.slice(0, 200) });
await page.evaluate(() => go('settings')); await still();
const typed = await page.evaluate(() => {
  const a = [...document.querySelectorAll('#view textarea')].find(x => x.offsetParent);
  if (!a) return null;
  a.value = 'habari ya leo / today news';
  a.dispatchEvent(new Event('input', { bubbles: true }));
  return { placeholder: a.placeholder || '' };
});
await page.waitForTimeout(400);
const typedNow = await page.evaluate(() => { const a = [...document.querySelectorAll('#view textarea')].find(x => x.offsetParent); return a ? a.value : null; });
check('4b. what a person typed is left as typed, and the hint of the box is one language', !!typed && typedNow === 'habari ya leo / today news' && pairsIn([typed.placeholder]).length === 0, { typed, typedNow });

/* ---- 5. a file the portal saves ---- */
await page.evaluate(() => go('followup')); await still();
let csv = null;
try {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.locator('#view button', { hasText: 'CSV' }).first().click()]);
  csv = fs.readFileSync(await dl.path(), 'utf8');
} catch (e) { csv = 'no file: ' + String(e.message || e).split('\n')[0]; }
const head = String(csv).split('\n')[0];
check('5. the CSV begins with the byte order mark and its headings are one language', head.charCodeAt(0) === 0xFEFF && /[A-Za-z]{2,}/.test(head) && pairsIn([head.slice(1)]).length === 0 && !swahiliIn([head.slice(1)]).length, head.slice(0, 300));

/* ---- 6. a question ---- */
await page.evaluate(() => go('usermgmt')); await still();
const before = asked.length;
try {
  await page.locator('#view button[data-code="GMO1"]').click();
  await page.locator('#kDel').click(); await page.waitForTimeout(400);      // asked, and answered No
} catch (e) { asked.push('no question: ' + String(e.message || e).split('\n').slice(0, 14).join(' | ')); }
const q = asked.slice(before);
check('6. the question before a delete is one language', q.length === 1 && /Delete this code\?/.test(q[0]) && !/Futa msimbo/.test(q[0]) && pairsIn(q[0].split('\n')).length === 0, q.slice(0, 2));

/* ---- 7. the reading itself can fail ---- */
await page.evaluate(() => { document.getElementById('view').insertAdjacentHTML('beforeend', '<p id="nl">Hakuna neno jipya hapa / a brand new phrase nobody has</p>'); });
await page.waitForTimeout(200);
const control = await read();
check('7. a pair nobody has seen is found, so a mixed line cannot pass unseen', pairsIn(control).some(s => /neno jipya/.test(s)) && swahiliIn(control).some(s => /neno jipya/.test(s)), pairsIn(control).slice(0, 4));

check('8. no page error', errs.length === 0, errs.slice(0, 6));
await browser.close();
server.close();
for (const n of ok) console.log('  ok   ' + n);
for (const n of fail) console.log('  FAIL ' + n);
console.log(`\n${ok.length} passed, ${fail.length} failed`);
process.exit(fail.length ? 1 : 0);
