/* Drives the REAL public/app.html and the REAL public/mod/writeoff.js in a real browser, against the REAL portalApi (and the real api/_lib/writeoff.js) over an in-memory book,
   to prove the Write-off tab does what the owner asked (handbook Part 175):

     "I need a nav to list all defaulters who have their chronic date column more than last 18 months so that in the normal defaulter customer cards - people can choose/tick
      and add custom comments to - so as to collect report of writing off defaulters from there. Also one can add attachment. Options by checkbox (1-2 goes to direct writoff
      list report, the rest if a customer has 3+ tick checkbock goes to direct list report) ... report of such customers and analysis is at our WriteOff Navigation panel."
                                                                                                                                          -- the owner, 29 Nov 2026

     1. the tab is in the sidebar for an admin and for a role it is ticked for, and for nobody else;
     2. the list is the customers whose chronic date is more than 18 months old (not the recent one, not the one exactly on the line), oldest first, with the cards counting them (seven since Part 176: the Confirmed card);
     3. a card is a filter (the direct list card shows the customers on it and nobody else), the team pick narrows, a search keeps the handlers (the cards still tap after it);
     4. a tap on a row opens the NORMAL defaulter card with the CHECKLIST (handbook Part 177: "Ufuatiliaji wa ziada / Extra followup", drawn for EVERYBODY who opens a card, public/mod/extra.js): seven
        boxes in the owner's order, the comment, no papers, a line that says to keep following the customer up; the audit's own block (public/mod/writeoff.js) is NOT on a card nobody has ticked for;
     5. ticking saves from the checklist and the audit's block appears under it from the server's answer (not on the direct list yet at two reasons, on it at a death or three), the list behind follows;
     6. a paper (the checklist's): a photo is shrunk in the browser to a JPEG under the limit, a PDF goes as it is, a paper is opened (a new tab) and taken off, and the list says how many;
     7. the checklist is also on the card opened from the Defaulters Followup tab, for an old customer, and NOT on an ordinary customer's (a card that stays as it was);
     8. a person without the tab has the checklist and can tick and save it, is asked nothing of the audit's functions, never fetches the audit's module and reads not one word of the write-off;
        a view-only code sees the boxes switched off and no Save;
     9. the direct list is a report of its own with Excel, the analysis by reason and by team under it adds up;
    10. before db/RUN-ME-094 the tab says so and names the file, the audit's block says so on a candidate, and a person without the tab is told nothing at all;
    11. everything a person typed is text: a comment with markup runs nothing;
    12. no page error in any world.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-writeoff.mjs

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
const { findWords, STAFF_WORDS } = await import(path.join(ROOT, 'test/staff-words.mjs'));
const APP = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');
const MOD_DIR = path.join(ROOT, 'public/mod');

const eat = ms => new Date(ms + 3 * 3600 * 1000).toISOString().slice(0, 10);
const add = (k, n) => { const d = new Date(k + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const TODAY = eat(Date.now());
const LINE = W.cutoffKey(TODAY);

/* THE BOOK: made-up customers. 1001 (KONGOWE, 700 days past chronic) has never been looked at; 1002 has two reasons and a comment (not yet on the direct list); 1003 (MBAGALA)
   is a death with a paper (on it); 1004 is a day OVER the line; 1005 is a day UNDER the line... no: exactly ON it; 1006 is recent; 1007 carries a comment with markup. */
const D = (ref, team, chronic, over = {}) => ({ id: 'd' + ref, ref, full_name: 'MTEJA ' + ref, contact: '0712000' + ref.slice(-3), guarantor_name: 'MDHAMINI ' + ref, guarantor_contact: '0655000' + ref.slice(-3),
  team, branch: 'B', zone: 'DAR CENTER', status: 'Chronic', ds: '3/12', dc: 4, days_elapsed: 600, arrears: 10000, balance: 50000, disb_date: add(TODAY, -900), expire_date: add(TODAY, -800),
  chronic_date: chronic, last_trans_date: add(TODAY, -700), snapshot_type: 'current', weekday: 'FRI', snapshot_date: TODAY, upload_batch: 'b1', created_at: TODAY + 'T05:00:00Z', ...over });
const deck = () => [
  D('1001', 'KONGOWE', add(TODAY, -700), { arrears: 90000 }),
  D('1002', 'KONGOWE', add(TODAY, -650), { arrears: 20000 }),
  D('1003', 'MBAGALA', add(TODAY, -800), { arrears: 30000 }),
  D('1004', 'KONGOWE', add(LINE, -1), { arrears: 5000 }),
  D('1005', 'KONGOWE', LINE, { arrears: 6000 }),
  D('1006', 'KONGOWE', add(TODAY, -100), { arrears: 7000 }),
  D('1007', 'KONGOWE', add(TODAY, -1000), { arrears: 12000 }),
];
const cases = () => [
  { ref: '1002', team: 'KONGOWE', full_name: 'MTEJA 1002', arrears: 20000, chronic_date: add(TODAY, -650), reasons: [3, 4], comment: 'Kesi inakuja mwezi ujao.', marked_by: 'ASHA', marked_at: TODAY + 'T06:00:00Z', updated_by: 'ASHA', updated_at: TODAY + 'T06:00:00Z' },
  { ref: '1003', team: 'MBAGALA', full_name: 'MTEJA 1003', arrears: 30000, chronic_date: add(TODAY, -800), reasons: [1], comment: 'Amefariki.', marked_by: 'JUMA G', marked_at: TODAY + 'T06:30:00Z', updated_by: 'JUMA G', updated_at: TODAY + 'T06:30:00Z' },
  { ref: '1007', team: 'KONGOWE', full_name: 'MTEJA 1007', arrears: 12000, chronic_date: add(TODAY, -1000), reasons: [2], comment: '<img src=x onerror="window.__xss=1"> naomba <b>msaada</b>', marked_by: '<i>EVIL</i>', marked_at: TODAY + 'T06:45:00Z', updated_by: 'ASHA', updated_at: TODAY + 'T06:45:00Z' },
];
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'latin1').toString('base64');
const files = () => [{ id: '0b9d7a6e-0000-4000-8000-000000000001', ref: '1003', name: 'cheti-cha-kifo.pdf', mime: 'application/pdf', bytes: Buffer.from(PDF, 'base64').length, data: PDF, uploaded_by: 'JUMA G', uploaded_at: TODAY + 'T06:31:00Z' }];
const tables = () => ({ audit_log: [], teams: [{ team: 'KONGOWE', zone: 'DAR CENTER' }, { team: 'MBAGALA', zone: 'DAR CENTER' }], access_codes: [], settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }], roles: [],
  demand_notices: [{ id: 'n1', ref: '1001', team: 'KONGOWE', full_name: 'MTEJA 1001', notice_date: add(TODAY, -300) }],
  defaulter_snapshots: deck(), writeoff_cases: cases(), writeoff_files: files(),
  followup_status: [
    { ref: '1001', team: 'KONGOWE', full_name: 'MTEJA 1001', contact: '0712000001', arrears: 90000, status: 'Chronic', ds: '3/12', fu_status: '' },
    { ref: '1006', team: 'KONGOWE', full_name: 'MTEJA 1006', contact: '0712000006', arrears: 7000, status: 'Defaulter', ds: '3/12', fu_status: '' },
  ], followup_comments: [] });
const ADMIN = { code: 'ADMIN1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'writeoff', 'followup', 'dashboard'] };
const GMO = { code: 'G1', name: 'JUMA G', role: 'GMO', teams: ['KONGOWE'], tabs: ['writeoff', 'followup'] };
const NOTAB = { code: 'N1', name: 'NO TAB', role: 'GMO', teams: ['KONGOWE'], tabs: ['followup'] };
const AUDITOR = { code: 'AU1', name: 'AN AUDITOR', role: 'AUDITOR', readOnly: true, teams: null, tabs: ['settings', 'writeoff', 'followup'] };
let db = fakeDb(tables()), USER = ADMIN;
const REAL = new Set(['writeoffList', 'writeoffCase', 'writeoffSave', 'writeoffFileAdd', 'writeoffFile', 'writeoffFileRemove', 'extraCase', 'extraSave', 'extraFileAdd', 'extraFile', 'extraFileRemove', 'followup']);
const asked = [], fetched = [];
const warn = console.warn; console.warn = () => {};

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
const BENIGN = /favicon|status of 404|ERR_FAILED|brand|status of 500|status of 403|status of 400/;
const UI = { presentSeconds: 3600, refreshSeconds: 6000, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 };
const settle = ms => new Promise(r => setTimeout(r, ms));

async function open(world, user, view = 'writeoff') {
  db = world; USER = user; asked.length = 0;
  const page = await browser.newPage({ viewport: { width: 1500, height: 1000 }, acceptDownloads: true });
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.on('request', r => fetched.push(r.url()));
  page.setDefaultTimeout(8000);
  fetched.length = 0;
  await page.goto(base + '/');
  await page.evaluate(m => { S.code = 'ADM'; start(m); }, { name: user.name, role: user.role, teams: user.teams, teamCount: null, tabs: user.tabs, can: { dashboard: true, upload: false, admin: user.tabs.includes('settings') }, ui: UI });
  await page.waitForTimeout(300);
  if (view) {
    await page.evaluate(v => go(v), view);
    await page.waitForFunction(() => document.querySelector('#mainCard tbody tr[data-i], #view .note'), null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(400);
  }
  return page;
}
// the table's first column is the serial number (S/N): the rows below are read without it, so a row starts at its REF
const rowsOf = pg => pg.evaluate(() => [...document.querySelectorAll('#mainCard tbody tr[data-i]')].map(tr => [...tr.children].slice(1).map(c => (c.textContent || '').replace(/\s+/g, ' ').trim())));
const kpisOf = pg => pg.evaluate(() => [...document.querySelectorAll('#view .kpis .kpi')].map(k => [((k.querySelector('.l') || {}).textContent || '').trim(), ((k.querySelector('.v') || {}).textContent || '').replace(/\s+/g, ' ').trim(), k.classList.contains('on')]));
const refOf = c => String(c).replace(/d$/, '');             // a REF that has a demand notice wears a circled d after it: its text is "1001d"
const refsOf = async pg => (await rowsOf(pg)).map(r => refOf(r[0]));
const tap = async (pg, val) => { await pg.click('#view .kpis .kpi[data-val="' + val + '"]'); await pg.waitForTimeout(500); };
const cardOpen = async (pg, ref) => { await pg.evaluate(r => { const tr = [...document.querySelectorAll('#mainCard tbody tr[data-i]')].find(t => t.children[1].textContent.trim().indexOf(r) === 0); tr.click(); }, ref); await pg.waitForSelector('#drawer .facts'); await pg.waitForTimeout(700); };
/* THE CARD HAS TWO BLOCKS (handbook Part 177): the CHECKLIST (#xfSec: the boxes, the comment, the papers: drawn for EVERYBODY who opens the card, in the staff's words) and the AUDIT'S BLOCK (#woSec: where the
   case stands against the direct list and the admin's confirmation: drawn for a holder of the tab only). secOf reads the first, auditOf the second; null when a block is not on the card. */
const secOf = pg => pg.evaluate(() => { const s = document.getElementById('xfSec'); return s ? { text: (s.textContent || '').replace(/\s+/g, ' ').trim(), boxes: [...s.querySelectorAll('input.xfcb')].map(b => [b.getAttribute('data-n'), b.checked, b.disabled]), comment: (document.getElementById('xfComment') || {}).value, save: !!document.getElementById('xfSave'),
  files: [...s.querySelectorAll('.xffile')].map(f => (f.textContent || '').replace(/\s+/g, ' ').trim()) } : null; });
const auditOf = pg => pg.evaluate(() => { const s = document.getElementById('woSec'); return s ? { text: (s.textContent || '').replace(/\s+/g, ' ').trim(), hint: ((document.getElementById('woHint') || {}).textContent || '').trim() } : null; });
const tick = async (pg, ns) => { await pg.evaluate(ns => { document.querySelectorAll('#xfSec input.xfcb').forEach(b => { b.checked = ns.indexOf(Number(b.getAttribute('data-n'))) >= 0; b.dispatchEvent(new Event('change')); }); }, ns); await pg.waitForTimeout(100); };
const saveAs = async (pg, ns, comment) => { await tick(pg, ns); if (comment != null) await pg.fill('#xfComment', comment); await pg.click('#xfSave'); await pg.waitForTimeout(900); };
const writeoffReads = () => asked.filter(a => /^writeoff/.test(a[0])).map(a => a[0]);
const extraReads = () => asked.filter(a => /^extra/.test(a[0])).map(a => a[0]);
const readsOf = () => asked.filter(a => /^(writeoff|extra)/.test(a[0])).map(a => a[0]).sort();


try {
// ---- 1 the tab is in the sidebar for an admin and for a role it is ticked for, and for nobody else
let page = await open(fakeDb(tables()), ADMIN, null);
check('1 the sidebar has Kufuta madeni / Write-off for an admin, directly after Fraud Detector', await page.evaluate(() => { const v = [...document.querySelectorAll('#nav button[data-v]')].map(b => b.getAttribute('data-v')); const i = v.indexOf('writeoff'); return i > 0 && v[i - 1] === 'fraud'; }));
check('1 and its label says what it is', await page.evaluate(() => /Write-off/.test((document.querySelector('#nav button[data-v="writeoff"]') || {}).textContent || '')));
await page.close();
page = await open(fakeDb(tables()), GMO, null);
check('1 a role the tab is ticked for has it', await page.evaluate(() => !!document.querySelector('#nav button[data-v="writeoff"]')));
await page.close();
page = await open(fakeDb(tables()), NOTAB, null);
check('1 a role it is not ticked for does not', await page.evaluate(() => !document.querySelector('#nav button[data-v="writeoff"]')));
await page.close();

// ---- 2 the list
page = await open(fakeDb(tables()), ADMIN);
check('2 one read of the list, and the module and nothing else of the write-off family', JSON.stringify(writeoffReads()) === '["writeoffList"]', JSON.stringify(writeoffReads()));
let rows = await rowsOf(page);
check('2 the list is the customers MORE than 18 months past their chronic date, oldest chronic date first: 1007, 1003, 1001, 1002, then the one a day over the line (1004)',
  JSON.stringify(rows.map(r => refOf(r[0]))) === JSON.stringify(['1007', '1003', '1001', '1002', '1004']), JSON.stringify(rows.map(r => r[0])));
check('2 the customer exactly ON the line (1005) and the recent one (1006) are not on it', !rows.some(r => refOf(r[0]) === '1005' || refOf(r[0]) === '1006'));
const r1001 = rows.find(r => refOf(r[0]) === '1001');
check('2 a row says the name, team, chronic date, whole months, and what is owed', !!r1001 && r1001.includes('MTEJA 1001') && r1001.includes('KONGOWE') && r1001.includes(add(TODAY, -700)) && r1001.includes('90,000'), JSON.stringify(r1001));
const circle = await page.evaluate(() => { const tr = [...document.querySelectorAll('#mainCard tbody tr[data-i]')].find(t => t.children[1].textContent.indexOf('1001') === 0); return !!tr && /dn/.test(tr.children[1].innerHTML.replace(/&nbsp;/g, ' ')) && tr.children[1].children.length > 0; });
check('2 the demand-notice d rides on a REF that has a notice (1001)', circle);
let k = await kpisOf(page);
check('2 seven cards: 5 over 18 months, 2 not looked at (1001 1004), 1 marked not direct (1002), 2 direct (1003 1007), 0 confirmed (Part 176), 0 left the file, 5 all',
  k.length === 7 && k.map(x => x[1].split(' ')[0]).join(',') === '5,2,1,2,0,0,5' && k[0][2] === true, JSON.stringify(k));
if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, 'writeoff-list.png') }); }

// ---- 3 a card is a filter
await tap(page, 'direct');
check('3 the direct list card shows the customers on it (1007 and 1003) and nobody else, and is lit', JSON.stringify(await refsOf(page)) === JSON.stringify(['1007', '1003']) && (await kpisOf(page))[3][2] === true, JSON.stringify(await refsOf(page)));
await tap(page, 'none');
check('3 the not-looked-at card shows 1001 and 1004', JSON.stringify(await refsOf(page)) === JSON.stringify(['1001', '1004']), JSON.stringify(await refsOf(page)));
await tap(page, 'cand');
await page.evaluate(() => { const s = document.querySelector('#view select[data-filter="team"]'); s.value = 'MBAGALA'; s.dispatchEvent(new Event('change')); });
await page.waitForTimeout(300);
check('3 the team pick narrows the list (MBAGALA: 1003)', JSON.stringify(await refsOf(page)) === '["1003"]', JSON.stringify(await refsOf(page)));
await page.evaluate(() => { const s = document.querySelector('#view select[data-filter="team"]'); s.value = ''; s.dispatchEvent(new Event('change')); });
await page.waitForTimeout(300);
const search = await page.$('#tblQ');
if (search) { await search.fill('1002'); await page.waitForTimeout(400); }
check('3 there is a search box, and a keystroke in it narrows the list to 1002', !!search && JSON.stringify(await refsOf(page)) === '["1002"]', JSON.stringify(await refsOf(page)));
await tap(page, 'direct');
await page.fill('#tblQ', '');
await page.waitForTimeout(300);
await tap(page, 'direct');
check('3 and after the search the cards still tap (the handlers survived the repaint): the direct list again', JSON.stringify(await refsOf(page)) === JSON.stringify(['1007', '1003']), JSON.stringify(await refsOf(page)));
await page.close();

// ---- 4 and 5 the card, the checklist, ticking, saving, and the audit's block under it
let w = fakeDb(tables());
page = await open(w, ADMIN);
await cardOpen(page, '1001');
let sec = await secOf(page);
check('4 a tap on a row opens the NORMAL defaulter card (the facts, the history, the follow-up form) with the checklist above the history', await page.evaluate(() => !!document.querySelector('#drawer .facts') && !!document.getElementById('hist') && !!document.getElementById('fuStatus') && !!document.getElementById('xfSec') && document.getElementById('xfBox').compareDocumentPosition(document.getElementById('hist')) & 4));
check('4 the checklist is called "Extra followup" and has the seven boxes in the owner\'s order, all empty, an empty comment, no papers', !!sec && /Extra followup/.test(sec.text) && sec.boxes.length === 7 && sec.boxes.map(b => b[0]).join('') === '1234567' && sec.boxes.every(b => !b[1] && !b[2]) && sec.comment === '' && sec.save && /No papers yet/.test(sec.text) && !/Hakuna/.test(sec.text), JSON.stringify(sec));
check('4 the seven reasons read in the page\'s language alone (the portal opens in English)', !!sec && ['Death', 'Permanent disability', 'Demand notice', 'Debt collector', 'Court case', 'Bankruptcy', 'Disappeared'].every(t => sec.text.includes(t)) && !/Kifo|Ulemavu|Amefilisika/.test(sec.text), sec && sec.text.slice(0, 200));
await page.waitForTimeout(500);
const cardReads = JSON.stringify(readsOf());      // what opening the card asked, taken before the switch is pressed (a press draws the list again, which reads it again)
// with the switch on SW the same card says the owner's own words; then back to English for the rest of this check
await page.evaluate(() => document.getElementById('langBtn').onclick());
await page.waitForTimeout(500);
const secSw = await secOf(page);
check('4 with the switch on SW the words are the owner\'s: KIFO, ULEMAVU, AMEPELEKEWA BROKER, ANA KESI MAHAKAMANI, AMEFILISIKA, HAJULIKANI ALIPO', !!secSw && ['Kifo', 'Ulemavu', 'Amepelekewa broker', 'Ana kesi mahakamani', 'Amefilisika', 'Hajulikani alipo'].every(t => secSw.text.includes(t)) && !/Permanent disability|Debt collector/.test(secSw.text), secSw && secSw.text.slice(0, 260));
await page.evaluate(() => document.getElementById('langBtn').onclick());
await page.waitForTimeout(500);
check('4 it tells the person to keep following the customer up as usual', !!sec && /keep following them up as usual/.test(sec.text) && !/endelea kumfuatilia/.test(sec.text));
check('4 nothing of the audit is on a customer nobody has ticked for: no audit block', (await auditOf(page)) === null);
check('4 the card asked the server for the checklist once and, for the admin, for the audit\'s block once, after it was drawn', cardReads === '["extraCase","writeoffCase","writeoffList"]', cardReads);
if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'extra-card.png') });
await saveAs(page, [3, 4], '');
let aud = await auditOf(page);
check('5 two reasons saved: the audit\'s block appears under the checklist and says it is not on the direct list yet', !!aud && /Not yet/.test(aud.hint) && !/Bado/.test(aud.hint) && !/DIRECT LIST/.test(aud.text), JSON.stringify(aud));
await saveAs(page, [3, 4, 6], '');
aud = await auditOf(page);
check('5 three reasons saved: the audit\'s block says it is on the direct list', !!aud && /On the direct write-off list/.test(aud.hint) && !/Yuko kwenye/.test(aud.hint) && /DIRECT LIST/.test(aud.text), JSON.stringify(aud));
await saveAs(page, [2], 'Ana ulemavu wa kudumu; barua ya daktari imeletwa.');
sec = await secOf(page); aud = await auditOf(page);
check('5 the save wrote the case: the reason, the comment, who and the customer\'s figures', (() => { const c = w._dump('writeoff_cases').find(x => x.ref === '1001'); return !!c && JSON.stringify(c.reasons) === '[2]' && /^\d{4}-\d{2}-\d{2} THE ADMIN: Ana ulemavu wa kudumu; barua ya daktari imeletwa\.$/.test(c.comment) && c.marked_by === 'THE ADMIN' && c.arrears === 90000 && c.team === 'KONGOWE'; })(), JSON.stringify(w._dump('writeoff_cases').find(x => x.ref === '1001')));
check('5 the checklist is drawn again from the server: box 2 ticked, Save still there, no word of a list or a rule in it', !!sec && sec.boxes.find(b => b[0] === '2')[1] === true && sec.save && !/orodha ya kufuta|direct|write-off/i.test(sec.text), JSON.stringify(sec && sec.boxes));
check('5 and the audit\'s block (not the checklist) says DIRECT LIST for a disability alone', !!aud && /DIRECT LIST/.test(aud.text) && /Reasons ticked.* 2 Permanent disability/.test(aud.text) && !/Sababu|Ulemavu/.test(aud.text), JSON.stringify(aud));
await page.evaluate(() => closeDrawer());
await page.waitForTimeout(400);
k = await kpisOf(page);
check('5 the list behind the card followed: not looked at 1 (1004), direct 3 (1001, 1003, 1007)', k[1][1].split(' ')[0] === '1' && k[3][1].split(' ')[0] === '3', JSON.stringify(k.map(x => x[1])));
await page.close();

// ---- 6 papers (the checklist's: for everybody)
w = fakeDb(tables());
page = await open(w, ADMIN);
await cardOpen(page, '1002');
sec = await secOf(page);
check('6 a case that exists shows its boxes ticked (3, 4), its comment, and no papers', !!sec && JSON.stringify(sec.boxes.filter(b => b[1]).map(b => b[0])) === '["3","4"]' && sec.comment === '' && /Kesi inakuja mwezi ujao\./.test(sec.text) && /No papers yet/.test(sec.text)   /* comments are add-only: read above an empty box */, JSON.stringify(sec));
// a photo: a big canvas drawn in the page, handed to the file input as a PNG of several megabytes' worth of pixels
await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 3000; c.height = 2200; const x = c.getContext('2d'); for (let i = 0; i < 400; i++) { x.fillStyle = 'rgb(' + (i * 7 % 256) + ',' + (i * 13 % 256) + ',' + (i * 29 % 256) + ')'; x.fillRect((i * 37) % 3000, (i * 53) % 2200, 400, 300); } window.__png = c.toDataURL('image/png'); });
const bigPng = await page.evaluate(() => Math.round(window.__png.length * 3 / 4 / 1024));
const png = await page.evaluate(() => window.__png.split(',')[1]);
await page.setInputFiles('#xfFile', { name: 'hukumu.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
await page.waitForFunction(() => document.querySelectorAll('#xfSec .xffile').length >= 1, null, { timeout: 15000 }).catch(() => {});
await page.waitForTimeout(500);
let stored = w._dump('writeoff_files').filter(f => f.ref === '1002');
check('6 a photo of ' + bigPng + ' KB reaches the server as a JPEG under 600 KB named hukumu.jpg, and the card lists it', stored.length === 1 && stored[0].mime === 'image/jpeg' && stored[0].bytes <= 614400 && stored[0].name === 'hukumu.jpg' && (await secOf(page)).files.length === 1, JSON.stringify(stored.map(f => [f.name, f.mime, f.bytes])));
check('6 the stored paper really is a JPEG (its first bytes)', stored.length === 1 && Buffer.from(stored[0].data, 'base64').subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])));
await page.setInputFiles('#xfFile', { name: 'barua.pdf', mimeType: 'application/pdf', buffer: Buffer.from(PDF, 'base64') });
await page.waitForFunction(() => document.querySelectorAll('#xfSec .xffile').length >= 2, null, { timeout: 8000 }).catch(() => {});
check('6 a PDF goes as it is: two papers on the card, the second a PDF of its own bytes', w._dump('writeoff_files').filter(f => f.ref === '1002').length === 2 && w._dump('writeoff_files').find(f => f.name === 'barua.pdf').data === PDF);
await page.setInputFiles('#xfFile', { name: 'x.exe', mimeType: 'application/x-msdownload', buffer: Buffer.from('MZ') });
await page.waitForTimeout(500);
check('6 a kind that is not allowed is refused in words and nothing is stored', w._dump('writeoff_files').filter(f => f.ref === '1002').length === 2 && /not allowed/i.test(await page.evaluate(() => (document.getElementById('toast') || {}).textContent || '')));
const popup = page.waitForEvent('popup', { timeout: 8000 }).catch(() => null);
await page.click('#xfSec [data-xf-open]');
const pop = await popup;
check('6 a paper opens in a new tab only when asked for (a blob of the stored bytes)', !!pop && /^blob:/.test(pop.url()) && asked.filter(a => a[0] === 'extraFile').length === 1, pop && pop.url());
if (pop) await pop.close();
await page.click('#xfSec [data-xf-drop]');
await page.waitForTimeout(700);
check('6 a paper is taken off after the question is answered yes: one left', w._dump('writeoff_files').filter(f => f.ref === '1002').length === 1 && (await secOf(page)).files.length === 1);
await page.evaluate(() => closeDrawer());
await page.waitForTimeout(300);
const l = await rowsOf(page);
check('6 the list says how many papers each customer has (1002: 1)', (l.find(r => refOf(r[0]) === '1002') || [])[12] === '1', JSON.stringify(l.find(r => refOf(r[0]) === '1002')));
await page.close();

// ---- 7 the checklist on the Defaulters Followup tab's card
page = await open(fakeDb(tables()), ADMIN, 'followup');
await page.waitForSelector('#mainCard tbody tr[data-i]');
await page.evaluate(() => { const tr = [...document.querySelectorAll('#mainCard tbody tr[data-i]')].find(t => t.textContent.indexOf('1001') >= 0); tr.click(); });
await page.waitForSelector('#drawer .facts'); await page.waitForTimeout(700);
sec = await secOf(page);
check('7 the card opened from the Defaulters Followup tab has the checklist for a customer over 18 months (1001)', !!sec && sec.boxes.length === 7, JSON.stringify(sec));
await page.evaluate(() => closeDrawer());
asked.length = 0;
await page.evaluate(() => { const tr = [...document.querySelectorAll('#mainCard tbody tr[data-i]')].find(t => t.textContent.indexOf('1006') >= 0); tr.click(); });
await page.waitForSelector('#drawer .facts'); await page.waitForTimeout(700);
check('7 and NOT on an ordinary customer\'s (1006, recent): both boxes are empty and the card is as it was; the server was asked once for each block (the checklist\'s and, for the admin, the audit\'s)', (await secOf(page)) === null && (await auditOf(page)) === null && (await page.evaluate(() => document.getElementById('xfBox').innerHTML === '' && document.getElementById('woBox').innerHTML === '')) && JSON.stringify(readsOf()) === '["extraCase","writeoffCase"]', JSON.stringify(readsOf()));
await page.close();

// ---- 8 who may
page = await open(fakeDb(tables()), NOTAB, 'followup');
await page.waitForSelector('#mainCard tbody tr[data-i]');
await page.evaluate(() => { const tr = [...document.querySelectorAll('#mainCard tbody tr[data-i]')].find(t => t.textContent.indexOf('1001') >= 0); tr.click(); });
await page.waitForSelector('#drawer .facts'); await page.waitForTimeout(700);
sec = await secOf(page);
check('8 a person without the tab opens the same card and has the CHECKLIST (the seven boxes), and nothing is asked of the write-off functions: one read of the checklist and none of the audit\'s', !!sec && sec.boxes.length === 7 && writeoffReads().length === 0 && JSON.stringify(extraReads()) === '["extraCase"]', JSON.stringify([writeoffReads(), extraReads()]));
check('8 there is no audit block on their card, and the audit\'s module was never fetched by their browser', (await auditOf(page)) === null && !fetched.some(u => /\/mod\/writeoff\.js/.test(u)), JSON.stringify(fetched.filter(u => /\/mod\//.test(u))));
const noBody = await page.evaluate(() => document.body.innerText);
check('8 not one word of the write-off is anywhere on that person\'s page', findWords(noBody, STAFF_WORDS).length === 0, JSON.stringify(findWords(noBody, STAFF_WORDS)));
const staffTick = await page.evaluate(() => { document.querySelector('#xfSec input.xfcb[data-n="1"]').checked = true; return true; });
await page.click('#xfSave');
await page.waitForTimeout(900);
check('8 and they can tick and save the checklist: the case is written in their name, in their team', (() => { const c = db._dump('writeoff_cases').find(x => x.ref === '1001'); return !!c && JSON.stringify(c.reasons) === '[1]' && c.marked_by === 'NO TAB' && c.team === 'KONGOWE'; })(), JSON.stringify(db._dump('writeoff_cases').find(x => x.ref === '1001')));
check('8 and after the save the card still has no audit block and no word of the write-off', (await auditOf(page)) === null && findWords(await page.evaluate(() => document.body.innerText), STAFF_WORDS).length === 0);
await page.close();
page = await open(fakeDb(tables()), AUDITOR);
await cardOpen(page, '1002');
sec = await secOf(page); aud = await auditOf(page);
check('8 a view-only code sees the case and the boxes switched off, no Save and no way to add a paper, and the audit\'s block (it holds the tab) with no button', !!sec && sec.boxes.length === 7 && sec.boxes.every(b => b[2]) && !sec.save && !(await page.evaluate(() => !!document.getElementById('xfFile'))) && sec.comment === undefined && /Kesi inakuja mwezi ujao\./.test(sec.text) && !!aud && !(await page.evaluate(() => !!document.getElementById('woConfirm'))), JSON.stringify([sec, aud]));
check('8 and the tab says it is view only', /View only/.test(await page.evaluate(() => document.getElementById('view').textContent)));
await page.close();
page = await open(fakeDb(tables()), GMO);
check('8 a GMO of KONGOWE is shown KONGOWE\'s customers and not MBAGALA\'s (1003, a death with a paper, is not in the list or anywhere on the page)', !(await refsOf(page)).includes('1003') && !(await page.evaluate(() => document.body.innerHTML.includes('MTEJA 1003'))));
await page.close();

// ---- 9 the report and the analysis
page = await open(fakeDb(tables()), ADMIN);
const boards = await page.evaluate(() => ({ ids: ['woDirect', 'woReason', 'woTeam'].filter(id => document.getElementById(id)),
  direct: [...document.querySelectorAll('#woDirect tbody tr')].map(tr => [...tr.children].map(c => (c.textContent || '').replace(/\s+/g, ' ').trim())),
  reason: [...document.querySelectorAll('#woReason tbody tr')].map(tr => [...tr.children].map(c => (c.textContent || '').replace(/\s+/g, ' ').trim())),
  team: [...document.querySelectorAll('#woTeam tbody tr')].map(tr => [...tr.children].map(c => (c.textContent || '').replace(/\s+/g, ' ').trim())) }));
check('9 three boards under the list: the direct list report, the analysis by reason, by team', boards.ids.length === 3, JSON.stringify(boards.ids));
check('9 the direct list report holds 1007 (a disability) and 1003 (a death) and nobody else, with a total of what they owe (42,000)', boards.direct.filter(r => /^\d{4}$/.test(r[1])).map(r => r[1]).sort().join() === '1003,1007' && boards.direct.some(r => r.join(' ').includes('42,000')), JSON.stringify(boards.direct.map(r => r.slice(0, 2))));
check('9 the analysis by reason: death 1, disability 1, demand notice 1, broker 1; and its total counts DISTINCT customers (3)', boards.reason.length === 8 && boards.reason[0].join(' ').includes('1 · Death') && boards.reason[0][2] === '1' && boards.reason[7][2] === '3', JSON.stringify(boards.reason));
check('9 the analysis by team: KONGOWE and MBAGALA', boards.team.map(r => r[1]).join() === 'KONGOWE,MBAGALA,TOTAL' && boards.team[0][2] === '4' && boards.team[2][2] === '5', JSON.stringify(boards.team));
const dl = page.waitForEvent('download');
await page.click('#woDirect [data-xls="woDirect"]');
const sheet = await dl;
const xl = fs.readFileSync(await sheet.path()).toString('utf8');
check('9 the direct list has an Excel with its customers (1003, 1007) and not the others', /1003/.test(xl) && /1007/.test(xl) && !/MTEJA 1001/.test(xl) && /Death/.test(xl) && !/Kifo/.test(xl), sheet.suggestedFilename());
if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'writeoff-boards.png'), fullPage: true });
await page.close();

// ---- 10 before the migration
page = await open(fakeDb(tables(), { missingTables: ['writeoff_cases', 'writeoff_files'] }), ADMIN);
check('10 before db/RUN-ME-094 the tab still lists the customers and names the file', (await refsOf(page)).length === 5 && /RUN-ME-094/.test(await page.evaluate(() => document.getElementById('view').textContent)), JSON.stringify(await refsOf(page)));
await cardOpen(page, '1001');
sec = await secOf(page); aud = await auditOf(page);
check('10 the card of a candidate has NO checklist (nothing can be saved) and the audit\'s block says which file to run', sec === null && !!aud && /RUN-ME-094/.test(aud.text), JSON.stringify([sec, aud]));
await page.close();
page = await open(fakeDb(tables(), { missingTables: ['writeoff_cases', 'writeoff_files'] }), NOTAB, 'followup');
await page.waitForSelector('#mainCard tbody tr[data-i]');
await page.evaluate(() => { const tr = [...document.querySelectorAll('#mainCard tbody tr[data-i]')].find(t => t.textContent.indexOf('1001') >= 0); tr.click(); });
await page.waitForSelector('#drawer .facts'); await page.waitForTimeout(700);
check('10 and a person without the tab is told NOTHING (no checklist, no file to run, no note): the card is as it was', (await secOf(page)) === null && (await auditOf(page)) === null && (await page.evaluate(() => document.getElementById('xfBox').innerHTML === '')) && !/RUN-ME/.test(await page.evaluate(() => document.body.innerText)));
await page.close();

// ---- 11 text is text
page = await open(fakeDb(tables()), ADMIN);
await cardOpen(page, '1007');
sec = await secOf(page);
check('11 a comment with markup is on the card as the characters typed, and nothing ran', !!sec && sec.text.includes('<img src=x onerror=') && !(await page.evaluate(() => window.__xss)) && !(await page.evaluate(() => !!document.querySelector('#drawer img'))));
check('11 and a marker\'s name with markup is text too', !!sec && /<i>EVIL<\/i>/.test(sec.text) && !(await page.evaluate(() => !!document.querySelector('#xfSec i'))));
await page.close();
} catch (e) { fail.push('the check stopped: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ').slice(0, 400)); }

check('12 no page error in any world', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close(); srv.close(); console.warn = warn;
for (const f of fail) console.log('FAIL  ' + f);
console.log(`${ok.length} passed, ${fail.length} failed`);
process.exit(fail.length ? 1 : 0);
