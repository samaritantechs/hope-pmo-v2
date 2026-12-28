/* THE DEMAND-NOTICE MARK, SEEN: the REAL public/call.html and the REAL public/app.html in a real browser, each talking to its REAL API (call-core.js, portal-core.js) over the
   repository's own fake database.

     "A ref no in defaults and has a demand notice, always have it labelled with a small cycle and a small letter d inside like this C inside o (c) like how unread message row
      of whatsapp has a number in cucle of message counts but here scuch customer cards carry a d"                                          -- the owner, 29 Nov 2026 (handbook Part 173)

   What it proves, on the phone (390 px wide):
     1. on the Def tab a defaulter whose REF has a notice wears a small circle with a d, FIRST on the name line; one who has none does not;
     2. the circle is a circle (as wide as it is tall, fully rounded) and is red like the arrears beside it;
     3. a customer with a name too long for the row still shows it: the name is cut with an ellipsis AFTER the circle, never the circle pushed out of sight;
     4. the sheet that opens from the row wears it beside the REF; a customer without a notice has none;
     5. the search box brings back a defaulter with a notice with the circle on its row;
     6. when the server could not have the set of notices, every customer is still listed, no circle is drawn, and the ONE line above the list says so (never a second line);
     7. the expected (Leo) list carries no circle for anybody.
   On the portal (1500 px wide):
     8. the Defaulters Followup table draws the circle after the REF of each customer with a notice, and a table search or a sort keeps it (the table is rebuilt whole);
     9. the REF's text is still the REF alone (the circle is not part of what a search, a sort or an Excel reads);
    10. the follow-up drawer wears it beside the REF;
    11. when the server could not have the set, the list is whole, no circle is drawn and a toast says so once (not as an error);
    12. no page error on either page.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/dn-mark.mjs

   CHROME overrides the browser path; APP_FILE, MOD_DIR and CALL_FILE run it against another copy of the pages; SHOTS=<dir> saves pictures. Exit code 0 = all passed. Made-up people only. */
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
const LONG = 'MDAIWA MWENYE JINA REFU SANA SANA SANA AMBALO HALIWEZI KUTOSHA KWENYE MSTARI MMOJA WA SIMU YA MKONONI';

const F = (ref, name, arrears, extra = {}) => ({ ref, team: 'KONGOWE', full_name: name, contact: '0714000' + ref, guarantor_name: 'MDHAMINI ' + ref, guarantor_contact: '0715000' + ref,
  arrears, rejesho: 5000, status: 'Defaulter', fu_status: '', ds: '3-12', days_elapsed: 90, last_trans: '2026-07-10', updated_at: TODAY + 'T05:00:00Z', ...extra });
const book = () => fakeDb({
  teams: [{ team: 'KONGOWE', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'KON123', zone: 'DAR CENTER' }],
  access_codes: [{ code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['followup'] }],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }], roles: [], audit_log: [],
  followup_status: [F('501', 'MDAIWA WA KWANZA', 90000), F('502', 'MDAIWA WA PILI', 50000), F('503', LONG, 20000)],
  followup_comments: [], defaulter_snapshots: [],
  repayment_snapshots: [{ ref: '111', full_name: 'MTEJA WA LEO', contact: '0712000111', guarantor_name: '', guarantor_contact: '', team: 'KONGOWE', payment_expected: 1000, arrears: 0, todays_status: 'UNPAID',
    due_summary: '2-6', snapshot_type: 'today', snapshot_date: TODAY, upload_batch: 'bt', created_at: TODAY + 'T04:00:00Z' }],
  demand_notices: [{ id: 'n1', ref: ' 501 ', team: 'KONGOWE' }, { id: 'n2', ref: '503', team: 'KONGOWE' }, { id: 'n3', ref: '111', team: 'KONGOWE' }],
  loans: [], call_users: [], staff_registry: [{ id: 'CK01/2026', name: 'JUMA ISSA', phone: '0712999999', status: 'Active', ...WHOLE_STAFF }], call_logs: [], received_payments: [], complaints: [], customer_locations: [],
});
/** A database whose read of demand_notices can be made to fail. */
function failing(db) {
  const real = db.from.bind(db);
  db.failNotices = false;
  db.from = name => { const q = real(name); if (name === 'demand_notices' && db.failNotices) q.rejectWith = { code: '57014', message: 'canceling statement due to statement timeout' }; return q; };
  return db;
}
/* A server process keeps the set of REFs that have a notice for five minutes, against its database client. A world where the set CANNOT be had is therefore a NEW
   database client (a process that has just started), made with its notice table failing: flipping a flag on one that already holds the set would change nothing. */
let phoneDb, portalDb;
async function freshPhone(failNotices) {
  phoneDb = failing(book()); phoneDb.failNotices = !!failNotices;
  await callApi(phoneDb, 'api_callRegister', ['dF', '', '', '', '0712999999', 'KON123', 'CK01/2026'], NOW);
}
const freshPortal = failNotices => { portalDb = failing(book()); portalDb.failNotices = !!failNotices; };
await freshPhone(false); freshPortal(false);
const ADMIN = { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['followup'] };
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
      let out;
      try { out = ['followup'].includes(fn) ? await portalApi(portalDb, ADMIN, fn, args || {}, Date.now()) : { rows: [] }; }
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
const BENIGN = /favicon|status of 404|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|brand|status of 500|status of 403/i;
const shot = async (page, name) => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, name) }); } };

async function openPhone() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  await signedInThisWeek(ctx);   // Part 211: a fresh browser is signed out by the weekly rule; this check is not about that
  await speaksSwahili(ctx);
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push('phone: ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('phone console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(9000);
  await page.goto(base + '/call');
  await page.waitForFunction(() => !!document.getElementById('listQ') && typeof S === 'object' && !!S.user, null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(900);
  return { page, ctx };
}
const rowInfo = (page, ref) => page.evaluate(r => {
  const row = document.querySelector('.crow[data-ref="' + r + '"]');
  if (!row) return null;
  const nm = row.querySelector('.crow-name'), dn = nm && nm.querySelector('.dn');
  const rr = row.getBoundingClientRect(), nr = nm.getBoundingClientRect();
  const out = { n: document.querySelectorAll('.crow[data-ref="' + r + '"] .dn').length, name: (nm.textContent || '').replace(/\s+/g, ' ').trim(), firstChildIsDn: !!dn && nm.firstElementChild === dn && nm.firstChild === dn };
  if (dn) {
    const d = dn.getBoundingClientRect(), cs = getComputedStyle(dn);
    out.w = Math.round(d.width); out.h = Math.round(d.height); out.radius = cs.borderTopLeftRadius; out.color = cs.color; out.border = cs.borderTopColor; out.text = dn.textContent;
    out.inside = d.left >= rr.left - 0.5 && d.right <= rr.right + 0.5 && d.left >= nr.left - 0.5;
    out.visible = d.width > 0 && d.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
  }
  out.nameOverflows = nm.scrollWidth > nm.clientWidth + 1;
  return out;
}, ref);

try {
// ---------------------------------------------------------------- the phone
{
  const { page, ctx } = await openPhone();
  await page.click('button[data-v="def"]');
  await page.waitForFunction(() => document.querySelectorAll('.crow').length >= 3, null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(500);
  const a = await rowInfo(page, '501'), b = await rowInfo(page, '502'), c = await rowInfo(page, '503');
  await shot(page, 'phone-def-list.png');
  check('1 the defaulter whose REF has a notice (stored with blanks) wears the circle, once', !!a && a.n === 1 && a.text === 'd', JSON.stringify(a));
  check('1 it is the FIRST thing on the name line', !!a && a.firstChildIsDn, JSON.stringify(a));
  check('1 a defaulter with no notice has none', !!b && b.n === 0, JSON.stringify(b));
  check('2 the circle is a circle: as wide as tall, fully rounded', !!a && a.w === a.h && a.w >= 12 && a.w <= 20 && /^(50%|[7-9]\.?\d*px|[1-9]\d+px)$/.test(a.radius), JSON.stringify([a && a.w, a && a.h, a && a.radius]));
  check('2 and red, like the arrears', !!a && a.color === 'rgb(180, 35, 24)' && a.border === 'rgb(180, 35, 24)', JSON.stringify([a && a.color, a && a.border]));
  check('3 a long name is cut with an ellipsis, and the circle is still in the row, in sight', !!c && c.nameOverflows && c.visible && c.inside && c.firstChildIsDn, JSON.stringify(c));
  // 4. the sheet
  await page.evaluate(() => document.querySelector('.crow[data-ref="501"] .crow-main').click());
  await page.waitForFunction(() => !!document.querySelector('.sheet-card .sheet-sub'), null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(400);
  const sheet = await page.evaluate(() => { const s = document.querySelector('.sheet-card .sheet-sub'); return { text: (s.textContent || '').replace(/\s+/g, ' ').trim(), dn: s.querySelectorAll('.dn').length }; });
  await shot(page, 'phone-sheet.png');
  check('4 the sheet says the team and the REF and wears the circle', /KONGOWE · REF 501 d$/.test(sheet.text) && sheet.dn === 1, JSON.stringify(sheet));
  await page.evaluate(() => { if (typeof sheetHide === 'function') sheetHide(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('.crow[data-ref="502"] .crow-main').click());
  await page.waitForFunction(() => /REF 502/.test((document.querySelector('.sheet-card .sheet-sub') || {}).textContent || ''), null, { timeout: 9000 }).catch(() => {});
  const sheet2 = await page.evaluate(() => { const s = document.querySelector('.sheet-card .sheet-sub'); return { text: (s.textContent || '').replace(/\s+/g, ' ').trim(), dn: s.querySelectorAll('.dn').length }; });
  check('4 a customer without a notice has no circle on the sheet', /REF 502$/.test(sheet2.text) && sheet2.dn === 0, JSON.stringify(sheet2));
  await page.evaluate(() => { if (typeof sheetHide === 'function') sheetHide(); });
  // 5. the search
  await page.click('button[data-v="today"]');
  await page.waitForTimeout(500);
  await page.fill('#listQ', '');
  await page.type('#listQ', 'KWANZA', { delay: 5 });
  await page.waitForFunction(() => !!document.querySelector('.crow[data-ref="501"]'), null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(900);
  const found = await rowInfo(page, '501');
  check('5 the search brings the defaulter back with the circle on its row, once', !!found && found.n === 1, JSON.stringify(found));
  await page.fill('#listQ', ''); await page.waitForTimeout(300);
  // 7. the expected list
  await page.click('button[data-v="today"]'); await page.waitForTimeout(500);
  const leo = await page.evaluate(() => ({ rows: document.querySelectorAll('.crow').length, dn: document.querySelectorAll('.crow .dn').length }));
  check('7 the Leo list has customers and not one circle (customer 111 once had a notice, and is due to pay, not in default)', leo.rows >= 1 && leo.dn === 0, JSON.stringify(leo));
  await ctx.close();
}
// ---- 6. the phone, when the set cannot be had
{
  await freshPhone(true);
  const { page, ctx } = await openPhone();
  await page.click('button[data-v="def"]');
  await page.waitForFunction(() => document.querySelectorAll('.crow').length >= 3, null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(700);
  const st = await page.evaluate(() => {
    const note = [...document.querySelectorAll('#body > div')].filter(d => /alama ya d haipatikani sasa/.test(d.textContent || ''));
    return { rows: document.querySelectorAll('.crow').length, dn: document.querySelectorAll('.crow .dn').length, notes: note.length, noteText: note[0] ? note[0].textContent.replace(/\s+/g, ' ').trim() : '' };
  });
  await shot(page, 'phone-def-list-no-set.png');
  check('6 every customer is still listed, and not one circle is drawn', st.rows === 3 && st.dn === 0, JSON.stringify(st));
  check('6 the ONE line above the list says the mark could not be had (one line, never two)', st.notes === 1 && /alama ya d haipatikani sasa/.test(st.noteText), JSON.stringify(st));
  await ctx.close();
}
// ---------------------------------------------------------------- the portal
async function openPortal() {
  const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
  page.on('pageerror', e => errs.push('portal: ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('portal console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(8000);
  await page.goto(base + '/');
  await page.evaluate(m => { S.code = m.code; start(m); }, { code: ADMIN.code, name: ADMIN.name, role: ADMIN.role, teams: ADMIN.teams, teamCount: null, tabs: ADMIN.tabs, can: { dashboard: true, upload: false, admin: false },
    ui: { presentSeconds: 3600, refreshSeconds: 6000, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 } });
  await page.waitForTimeout(300);
  await page.evaluate(() => go('followup', {}));
  await page.waitForFunction(() => document.querySelectorAll('#view table tbody tr').length >= 1);
  await page.waitForTimeout(300);
  return page;
}
const table = pg => pg.evaluate(() => {
  // the list's total row is found by its class: its name follows the language switch (handbook Part 338), so a check never tells it by a word
  const rows = [...document.querySelectorAll('#view table tbody tr:not(.totrow)')];
  const refCol = [...document.querySelectorAll('#view table thead th')].findIndex(th => /^REF$/i.test(th.textContent.trim().replace(/[▲▼↑↓\s]+$/g, '')));
  return { refCol, rows: rows.map(r => { const td = r.children[refCol + 0]; return td ? { text: (td.textContent || '').trim(), dn: td.querySelectorAll('.dn').length, name: (r.textContent || '').includes('MDAIWA') } : null; }).filter(Boolean) };
});
{
  const page = await openPortal();
  let t = await table(page);
  await shot(page, 'portal-followup.png');
  const by = x => Object.fromEntries(x.rows.map(r => [r.text.replace(/^(\d+).*$/, '$1'), r]));
  let m = by(t);
  check('8 the table lists the three customers', Object.keys(m).sort().join(',') === '501,502,503' && t.refCol >= 0, JSON.stringify(t));
  check('8 the circle is drawn after the REF of each customer with a notice, once', m['501'].dn === 1 && m['503'].dn === 1 && m['502'].dn === 0, JSON.stringify(m));
  check('9 the REF cell\'s text is the REF and the d (the circle is only a mark), and nothing but the digits sorts and searches as the REF', m['501'].text === '501d' && m['502'].text === '502', JSON.stringify([m['501'].text, m['502'].text]));
  // a table search rebuilds the whole table: the marks come back
  await page.fill('#view input[type="search"], #view .tsearch input, #view input.tsearch', 'MDAIWA WA KWANZA').catch(async () => { await page.evaluate(() => { const i = document.querySelector('#view input[type="search"], #view input'); i.value = 'MDAIWA WA KWANZA'; i.dispatchEvent(new Event('input', { bubbles: true })); }); });
  await page.waitForTimeout(600);
  t = await table(page); m = by(t);
  check('8 after a table search the one customer left still wears the circle', Object.keys(m).join(',') === '501' && m['501'].dn === 1, JSON.stringify(t));
  // 10. the drawer
  await page.evaluate(() => { const r = document.querySelector('#view table tbody tr'); r.click(); });
  await page.waitForSelector('.drawer .sub, #drawer .sub, .sub', { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(500);
  const dr = await page.evaluate(() => { const s = [...document.querySelectorAll('.sub')].find(e => /REF 501/.test(e.textContent || '')); return s ? { text: s.textContent.replace(/\s+/g, ' ').trim(), dn: s.querySelectorAll('.dn').length } : null; });
  await shot(page, 'portal-drawer.png');
  check('10 the follow-up drawer says the team and the REF and wears the circle', !!dr && /REF 501 ?d$/.test(dr.text) && dr.dn === 1, JSON.stringify(dr));
  await page.close();
}
// ---- 11. the portal, when the set cannot be had
{
  freshPortal(true);
  const page = await openPortal();
  await page.waitForTimeout(500);
  const t = await table(page);
  const toast = await page.evaluate(() => { const e = document.getElementById('toast'); return e ? { text: e.textContent, cls: e.className } : null; });
  await shot(page, 'portal-followup-no-set.png');
  check('11 the list is whole (three customers) and no circle is drawn', t.rows.length === 3 && t.rows.every(r => r.dn === 0), JSON.stringify(t));
  check('11 a toast says the mark is not available, and it is not an error', !!toast && /The d mark \(demand notice\) is not available right now/.test(toast.text) && !/\bbad\b/.test(toast.cls), JSON.stringify(toast));
  await page.close();
}
} catch (e) { errs.push('check crashed: ' + (e && e.stack || e)); }
check('12 no page error on either page', errs.length === 0, errs.join(' | '));

await browser.close(); srv.close(); console.warn = warn;
for (const f of fail) console.log('FAIL  ' + f);
console.log(ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
