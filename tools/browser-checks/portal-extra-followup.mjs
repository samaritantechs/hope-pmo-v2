/* Drives the REAL public/app.html and the REAL public/mod/extra.js in a real browser, against the REAL portalApi (the real api/_lib/writeoff.js, extra* and writeoff*) over an in-memory book, to prove
   what the owner ordered on 30 Nov 2026 (handbook Part 177):

     "Brother staff must not know of write off or kufuta deni. They just know it's extra followup of those customers. It's just the audit committee with access to the nav so as to supervise
      what's going on .. and that's why we never omit those customers from defaulters lists so that staff deal with them forever bro
      Well just notify staff that wateja wote wa zamani wamewekewa (extra followup) checklist"

     1. a person with NO Write-off tab opens an old customer's card from the Defaulters Followup list and has the "Ufuatiliaji wa ziada / Extra followup" checklist: ticks, a comment, Save, and a
        paper; the case is written in their name and their team; no word of the write-off is anywhere on their page, the audit's module is never fetched by their browser, and the menu does not
        name the tab;
     2. once the admin confirms the case the SAME card reads, for that person, as a checklist that is LOCKED for now: the boxes switched off, no Save, no way to add or take off a paper, the line
        that tells them to keep following the customer up, and still not one word of the write-off, of the confirmation, of who confirmed it or of what it leaves out;
     3. the audit (the admin) sees the same card with the checklist AND its own block: where the case stands, the confirmation and the way back; and a holder of the tab who is not the admin sees the
        block without the buttons;
     4. when the admin takes the confirmation back the staff person's checklist opens again;
     5. the customer is still on the list staff work, owing what they owe, confirmed or not (the Defaulters Followup list);
     6. a failure the database words with the table's name is told to the staff person as "it did not work just now", never in the database's words;
     7. the checklist fits a laptop's drawer and a phone's, with nothing running past its edge (looked at as a picture with SHOTS=<dir>);
     8. no page error in any world.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-extra-followup.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures. Exit code 0 = everything passed. The dates are worked out from today, so it runs on any day. */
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
const { portalApi } = await import(path.join(ROOT, 'api/_lib/portal-core.js'));
const W = await import(path.join(ROOT, 'api/_lib/writeoff.js'));
const { findWords, STAFF_WORDS, STAFF_CHECKLIST } = await import(path.join(ROOT, 'test/staff-words.mjs'));
const APP = fs.readFileSync(process.env.APP_FILE || path.join(ROOT, 'public/app.html'), 'utf8');
const MOD_DIR = process.env.MOD_DIR || path.join(ROOT, 'public/mod');

const eat = ms => new Date(ms + 3 * 3600 * 1000).toISOString().slice(0, 10);
const add = (k, n) => { const d = new Date(k + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const TODAY = eat(Date.now());
const LINE = W.cutoffKey(TODAY);

/* THE BOOK: 1001 (KONGOWE, 700 days past chronic) is the old customer the staff person works; 1002 is a day OVER the line too (a second old customer); 1006 is recent (an ordinary customer's card);
   1003 is MBAGALA's. All of them are on the Defaulters Followup list. */
const D = (ref, team, chronic, over = {}) => ({ id: 'd' + ref, ref, full_name: 'MTEJA ' + ref, contact: '0712000' + ref.slice(-3), guarantor_name: 'MDHAMINI ' + ref, guarantor_contact: '0655000' + ref.slice(-3),
  team, branch: 'B', zone: 'DAR CENTER', status: 'Chronic', ds: '3/12', dc: 4, days_elapsed: 600, arrears: 10000, balance: 50000, disb_date: add(TODAY, -900), expire_date: add(TODAY, -800),
  chronic_date: chronic, last_trans_date: add(TODAY, -700), snapshot_type: 'current', weekday: 'FRI', snapshot_date: TODAY, upload_batch: 'b1', created_at: TODAY + 'T05:00:00Z', ...over });
const tables = () => ({ audit_log: [], teams: [{ team: 'KONGOWE', zone: 'DAR CENTER' }, { team: 'MBAGALA', zone: 'DAR CENTER' }], access_codes: [], settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }], roles: [],
  demand_notices: [],
  defaulter_snapshots: [D('1001', 'KONGOWE', add(TODAY, -700), { arrears: 90000 }), D('1002', 'KONGOWE', add(LINE, -1), { arrears: 5000 }), D('1003', 'MBAGALA', add(TODAY, -800), { arrears: 30000 }),
    D('1006', 'KONGOWE', add(TODAY, -100), { arrears: 7000 })],
  writeoff_cases: [], writeoff_files: [],
  followup_status: ['1001', '1002', '1006'].map(ref => ({ ref, team: 'KONGOWE', full_name: 'MTEJA ' + ref, contact: '0712000' + ref.slice(-3), arrears: ref === '1001' ? 90000 : ref === '1002' ? 5000 : 7000, status: 'Chronic', ds: '3/12', fu_status: '' })),
  followup_comments: [] });
const STAFF = { code: 'S1', name: 'ASHA JUMA', role: 'GMO', teams: ['KONGOWE'], tabs: ['followup'] };                                    // no Write-off tab
const ADMIN = { code: 'ADMIN1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'writeoff', 'followup'] };
const TICKED = { code: 'T1', name: 'A ROLE WITH THE TAB', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: ['writeoff', 'followup'] };
let db = fakeDb(tables()), USER = STAFF;
const REAL = new Set(['writeoffList', 'writeoffCase', 'writeoffSave', 'writeoffFileAdd', 'writeoffFile', 'writeoffFileRemove', 'writeoffConfirm', 'writeoffUnconfirm', 'extraCase', 'extraSave', 'extraFileAdd', 'extraFile', 'extraFileRemove', 'followup']);
const asked = [], fetched = [], answered = [];
const warn = console.warn; console.warn = () => {};
const realErr = console.error; console.error = () => {};            // the server logs an unexpected failure on purpose (point 6)

const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/' || u.pathname.startsWith('/app')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(APP); return; }
  if (u.pathname.startsWith('/mod/')) {
    const f = path.join(MOD_DIR, path.basename(u.pathname));
    if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(fs.readFileSync(f)); return; }
  }
  if (u.pathname === '/api/me') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, build: null })); return; }
  if (u.pathname === '/api/portal') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', async () => {
      const { fn, args } = JSON.parse(b || '{}');
      asked.push([fn, args]);
      let out;
      try { out = REAL.has(fn) ? await portalApi(db, USER, fn, args || {}) : { rows: [] }; }
      catch (e) { answered.push([fn, 'ERROR ' + String((e && e.message) || e)]); res.writeHead(e.status || 500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: String((e && e.message) || e) })); return; }
      answered.push([fn, JSON.stringify(out)]);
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
const BENIGN = /favicon|status of 404|ERR_FAILED|brand|status of 500|status of 403|status of 400/;
const UI = { presentSeconds: 3600, refreshSeconds: 6000, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 };

async function open(world, user, width = 1500) {
  db = world; USER = user; asked.length = 0; answered.length = 0;
  const page = await browser.newPage({ viewport: { width, height: width < 600 ? 900 : 1000 } });
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.on('request', r => fetched.push(r.url()));
  page.setDefaultTimeout(8000);
  fetched.length = 0;
  await page.goto(base + '/');
  await page.evaluate(m => { S.code = 'ADM'; start(m); }, { name: user.name, role: user.role, teams: user.teams, teamCount: null, tabs: user.tabs, can: { dashboard: true, upload: false, admin: user.tabs.includes('settings') }, ui: UI });
  await page.waitForTimeout(300);
  await page.evaluate(() => go('followup'));
  await page.waitForSelector('#mainCard tbody tr[data-i]', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
  return page;
}
const cardOpen = async (pg, ref) => {
  await pg.evaluate(r => { const tr = [...document.querySelectorAll('#mainCard tbody tr[data-i]')].find(t => t.textContent.indexOf(r) >= 0); tr.click(); }, ref);
  await pg.waitForSelector('#drawer .facts'); await pg.waitForTimeout(800);
};
const closeCard = async pg => { await pg.evaluate(() => closeDrawer()); await pg.waitForTimeout(300); };
const secOf = pg => pg.evaluate(() => { const s = document.getElementById('xfSec'); return s ? { text: (s.textContent || '').replace(/\s+/g, ' ').trim(), boxes: [...s.querySelectorAll('input.xfcb')].map(b => [b.getAttribute('data-n'), b.checked, b.disabled]), comment: (document.getElementById('xfComment') || {}).value,
  commentDisabled: !!(document.getElementById('xfComment') || {}).disabled, save: !!document.getElementById('xfSave'), pick: !!document.getElementById('xfFile'), drops: s.querySelectorAll('[data-xf-drop]').length, opens: s.querySelectorAll('[data-xf-open]').length } : null; });
const auditOf = pg => pg.evaluate(() => { const s = document.getElementById('woSec'); return s ? { text: (s.textContent || '').replace(/\s+/g, ' ').trim(), confirm: !!document.getElementById('woConfirm'), unconfirm: !!document.getElementById('woUnconfirm') } : null; });
const pageWords = async (pg, list = STAFF_CHECKLIST) => findWords(await pg.evaluate(() => document.body.innerText), list);
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'latin1').toString('base64');
const toastOf = pg => pg.evaluate(() => (document.getElementById('toast') || {}).textContent || '');

try {
// ---- 1 a person with no Write-off tab: the checklist, and nothing else
let world = fakeDb(tables());
let page = await open(world, STAFF);
check('1 the Defaulters Followup list opens for them with the old customer on it', await page.evaluate(() => document.body.innerText.indexOf('1001') >= 0));
check('1 the menu has no Write-off tab for them', await page.evaluate(() => !document.querySelector('#nav button[data-v="writeoff"]')));
await cardOpen(page, '1001');
let sec = await secOf(page);
check('1 the card has the checklist "Extra followup": seven boxes in the owner\'s order, empty, a comment box, Save, a place for papers', !!sec && /Extra followup/.test(sec.text) && sec.boxes.map(b => b[0]).join('') === '1234567' && sec.boxes.every(b => !b[1] && !b[2]) && sec.comment === '' && sec.save && sec.pick, JSON.stringify(sec));
check('1 it says to keep following the customer up as usual, in the one language of the switch', !!sec && /keep following them up as usual/.test(sec.text) && !/endelea kumfuatilia/.test(sec.text));
check('1 the card has no audit block, and the page has not one word of the write-off', (await auditOf(page)) === null && (await pageWords(page)).length === 0, JSON.stringify(await pageWords(page)));
check('1 their browser never fetched the audit\'s module', !fetched.some(u => /\/mod\/writeoff\.js/.test(u)) && fetched.some(u => /\/mod\/extra\.js/.test(u)), JSON.stringify(fetched.filter(u => /\/mod\//.test(u))));
check('1 and asked the server for the checklist once and nothing of the audit\'s', JSON.stringify(asked.filter(a => /^(extra|writeoff)/.test(a[0])).map(a => a[0])) === '["extraCase"]', JSON.stringify(asked.map(a => a[0])));
if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, 'extra-staff-card.png') }); }
await page.evaluate(() => { document.querySelectorAll('#xfSec input.xfcb').forEach(b => { b.checked = ['1', '3'].indexOf(b.getAttribute('data-n')) >= 0; }); });
await page.fill('#xfComment', 'Amefariki; kaka yake amesema atalipa.');
await page.click('#xfSave');
await page.waitForTimeout(900);
sec = await secOf(page);
check('1 Save writes the case in their name and their team, with the ticks and the comment', (() => { const c = world._dump('writeoff_cases').find(x => x.ref === '1001'); return !!c && JSON.stringify(c.reasons) === '[1,3]' && /^\d{4}-\d{2}-\d{2} ASHA JUMA: Amefariki; kaka yake amesema atalipa\.$/.test(c.comment)   /* add-only comments carry the day and who */ && c.marked_by === 'ASHA JUMA' && c.team === 'KONGOWE'; })(), JSON.stringify(world._dump('writeoff_cases')));
check('1 the checklist is drawn again from the server, ticked, and they were told it is saved', !!sec && sec.boxes.filter(b => b[1]).map(b => b[0]).join('') === '13' && /Saved\./.test(await toastOf(page)));
await page.setInputFiles('#xfFile', { name: 'barua.pdf', mimeType: 'application/pdf', buffer: Buffer.from(PDF, 'base64') });
await page.waitForFunction(() => document.querySelectorAll('#xfSec .xffile').length >= 1, null, { timeout: 8000 }).catch(() => {});
check('1 a paper goes on: stored as it is, listed on the card', world._dump('writeoff_files').filter(f => f.ref === '1001').length === 1 && (await secOf(page)).opens === 1 && (await secOf(page)).drops === 1);
check('1 and after all of that there is still no audit block and no word of the write-off on their page', (await auditOf(page)) === null && (await pageWords(page)).length === 0, JSON.stringify(await pageWords(page)));
await closeCard(page);
await cardOpen(page, '1006');
check('1 an ordinary customer\'s card (1006, recent) is as it always was: no checklist, no audit block', (await secOf(page)) === null && (await auditOf(page)) === null && (await page.evaluate(() => document.getElementById('xfBox').innerHTML === '')));
await page.close();

// ---- 2 the admin confirms: the same card reads as a locked checklist
await portalApi(world, ADMIN, 'writeoffConfirm', { ref: '1001', note: 'Bodi imeidhinisha: hii ni siri.' });
page = await open(world, STAFF);
await cardOpen(page, '1001');
sec = await secOf(page);
check('2 the staff person\'s card shows the checklist LOCKED: the boxes (ticked 1 and 3) switched off, no box to add words to (they are read), no Save, no way to add or take off a paper (the papers can still be opened)', !!sec && sec.boxes.every(b => b[2]) && sec.boxes.filter(b => b[1]).map(b => b[0]).join('') === '13' && sec.comment === undefined && /Amefariki/.test(sec.text) && !sec.save && !sec.pick && sec.drops === 0 && sec.opens === 1, JSON.stringify(sec));
check('2 it says the ticks are locked for now and to keep following the customer up as usual', !!sec && /locked for now; keep following the customer up as usual/.test(sec.text) && !/Alama zimefungwa/.test(sec.text));
const body2 = await page.evaluate(() => document.body.innerText);
check('2 not one word of the write-off, a confirmation, the direct list, what is left out, the audit, or of what the admin wrote, anywhere on their page', findWords(body2, STAFF_CHECKLIST).length === 0 && !/siri|Bodi imeidhinisha|THE ADMIN/.test(body2), JSON.stringify(findWords(body2, STAFF_CHECKLIST)));
check('2 the server\'s answer to their card carried none of it either (no direct flag, no confirmation, no amount owed then)', answered.filter(a => a[0] === 'extraCase').every(a => findWords(a[1], STAFF_CHECKLIST).length === 0 && !/confirmed|direct|siri|THE ADMIN/i.test(a[1])), JSON.stringify(answered.filter(a => a[0] === 'extraCase').map(a => a[1].slice(0, 160))));
if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'extra-staff-locked.png') });
// a Save sent by hand from their page is refused in the staff's words
const forced = await page.evaluate(() => srv('extraSave', { ref: '1001', reasons: [] }).then(function(){ return 'WRITTEN'; }, function(e){ return String(e && e.message || e); }));
check('2 a Save sent by hand from that page is refused in the staff\'s own words and nothing changes', forced === W.LOCKED_STAFF && JSON.stringify(world._dump('writeoff_cases').find(x => x.ref === '1001').reasons) === '[1,3]', forced);
// 5 the customer is still on the list staff work
await closeCard(page);
const listed = await page.evaluate(() => [...document.querySelectorAll('#mainCard tbody tr[data-i]')].map(tr => tr.textContent.replace(/\s+/g, ' ')));
check('5 the confirmed customer is still on the Defaulters Followup list, owing what they owe (TZS 90,000), like the others', listed.some(t => /1001/.test(t) && /90,000/.test(t)) && listed.some(t => /1002/.test(t)) && listed.some(t => /1006/.test(t)), JSON.stringify(listed));
await page.close();

// ---- 3 the audit sees the checklist and its own block
page = await open(world, ADMIN);
await cardOpen(page, '1001');
sec = await secOf(page); let aud = await auditOf(page);
check('3 the admin sees the checklist (locked) and, under it, the audit\'s block with the confirmation and the way back', !!sec && sec.boxes.every(b => b[2]) && !!aud && /CONFIRMED/.test(aud.text) && /Bodi imeidhinisha/.test(aud.text) && aud.unconfirm && !aud.confirm, JSON.stringify([sec && sec.boxes, aud]));
if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'extra-admin-card.png') });
await page.close();
page = await open(world, TICKED);
await cardOpen(page, '1001');
aud = await auditOf(page);
check('3 a holder of the tab who is not the admin sees the block without the buttons', !!aud && /CONFIRMED/.test(aud.text) && !aud.unconfirm && !aud.confirm, JSON.stringify(aud));
await page.close();

// ---- 4 the confirmation taken back opens the checklist again for staff
await portalApi(world, ADMIN, 'writeoffUnconfirm', { ref: '1001' });
page = await open(world, STAFF);
await cardOpen(page, '1001');
sec = await secOf(page);
check('4 after the confirmation is taken back the staff person\'s checklist is open again: boxes on, Save and the paper picker there', !!sec && sec.boxes.every(b => !b[2]) && sec.save && sec.pick, JSON.stringify(sec));
await page.evaluate(() => { document.querySelectorAll('#xfSec input.xfcb').forEach(b => { b.checked = b.getAttribute('data-n') === '1'; }); });
await page.click('#xfSave');
await page.waitForTimeout(800);
check('4 and they can change it', JSON.stringify(world._dump('writeoff_cases').find(x => x.ref === '1001').reasons) === '[1]');
await page.close();

// ---- 6 a failure in the database's own words never reaches them
const failing = fakeDb(tables());
const realFrom = failing.from.bind(failing);
failing.from = name => (name === 'writeoff_cases' ? Object.assign(realFrom(name), { upsert: () => Promise.resolve({ error: { message: 'new row for relation "writeoff_cases" violates check constraint "writeoff_cases_reasons_check"' } }) }) : realFrom(name));
page = await open(failing, STAFF);
await cardOpen(page, '1001');
await page.evaluate(() => { document.querySelector('#xfSec input.xfcb[data-n="2"]').checked = true; });
await page.click('#xfSave');
await page.waitForTimeout(800);
const failToast = await toastOf(page);
check('6 a failure in the database\'s own words is told as "it did not work just now", and the button is back', failToast === W.STAFF_FAIL.split(' / ')[1] && (await secOf(page)).save, failToast);
check('6 and nothing of the table, the constraint or the audit is on their page', !/writeoff|constraint|check/i.test(await page.evaluate(() => document.body.innerText)) && (await pageWords(page)).length === 0);
await page.close();

// ---- 7 it fits a laptop's drawer and a phone's
for (const width of [1500, 1024, 390]) {
  page = await open(fakeDb(tables()), STAFF, width);
  await cardOpen(page, '1001');
  const fit = await page.evaluate(() => {
    const s = document.getElementById('xfSec'), d = document.getElementById('drawer'); if (!s || !d) return null;
    const sb = s.getBoundingClientRect(), db = d.getBoundingClientRect();
    const over = [...s.querySelectorAll('label, button, textarea, input[type=file], .note, b, span')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > sb.right + 1 || r.left < sb.left - 1); }).length;
    return { secW: Math.round(sb.width), drawerW: Math.round(db.width), within: sb.right <= db.right + 1 && sb.left >= db.left - 1, over, scrollX: d.scrollWidth > d.clientWidth + 1 };
  });
  check('7 at ' + width + ' px the checklist sits inside the drawer with nothing running past its edge', !!fit && fit.within && fit.over === 0 && !fit.scrollX, JSON.stringify(fit));
  if (SHOTS && width === 390) await page.screenshot({ path: path.join(SHOTS, 'extra-staff-phone.png') });
  await page.close();
}
} catch (e) { fail.push('the check stopped: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ').slice(0, 400)); }

check('8 no page error in any world', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close(); srv.close(); console.warn = warn; console.error = realErr;
for (const f of fail) console.log('FAIL  ' + f);
console.log(`${ok.length} passed, ${fail.length} failed`);
process.exit(fail.length ? 1 : 0);
