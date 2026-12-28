/* THE EXTRA-FOLLOWUP MARK, SEEN -- a small red + inside a circle, the twin of the d's circle, since Part 184's addendum 1 ("That cross you made is too bigger it outshines the d and even the
   focus on the defaulter themselves please reduce it" ... "Put it in a cycle", the owner, 1 Dec 2026). It was a bare cross that filled the 15 pixels (Part 184: "a + red cross that's equal in
   all 4 dimensions same size", 30 Nov: the four arms are still equal) and a circled 18 before that (Part 179); the row's flag and this file keep that name (x18). Where a point below says
   "the 18" or "the cross", read "the circled +".
   The REAL public/call.html and the REAL public/app.html in a real browser, each talking to its REAL API (call-core.js, portal-core.js) over the
   repository's own fake database, with db/RUN-ME-096's function standing in as the model the real function is held to.

     "add a 18 in a cycle icon so as to notice extra followeiup customers by just card / So a costomer could have even the two cycles behind of name if both are to be there"
                                                                                                                 -- the owner, 30 Nov 2026 (handbook Part 179)

   What it proves, on the phone (390 px wide), with the function installed:
     1. a defaulter in Extra followup (an old chronic date, or a checklist) wears a small circled 18; one who is not does not;
     2. a customer with a notice AND an old chronic date wears BOTH circles, the d first and the 18 right after it, before the name (the owner's "two cycles behind of name");
     3. each circle is a circle (as wide as it is tall, fully rounded); the d is red and the 18 is the warning colour, so they are told apart;
     4. a customer with a name too long for the row still shows it: the name is cut with an ellipsis AFTER both circles, and both stay in the row, in sight;
     5. the sheet that opens from a row wears them beside the REF (the d first); a customer in neither has none;
     6. the search brings back a defaulter in Extra followup with the 18 on its row;
     7. the expected (Leo) list carries no 18.
   and where db/RUN-ME-096 is NOT run (no function): every customer is listed, no mark is drawn, the d still is, and nothing is said on the list;
   and where the call FAILS: every customer is listed, no 18, the d still drawn, and the ONE line above the list says the 18 could not be had (one line, never two).
   On the portal (1500 px wide):
     8. the Defaulters Followup table draws the 18 after the REF (and after the d) of each customer in Extra followup, and a table search keeps it;
     9. the follow-up drawer wears both beside the REF;
    10. with no function the list is whole and nothing is drawn or said; the Write-off tab (the audit's) names db/RUN-ME-096 and with the function installed does not;
    11. with the call failing the list is whole, no mark is drawn, and a toast says so once, not as an error;
    12. in the portal's DARK mode (applyTheme, the real toggle) the two circles are read against the dark card and the zebra row they sit on, at least 4.5 to 1 as text, and in the light theme they are the
        colours they always were (the warning and the alarm colours were chosen for a white page: on the dark card the amber 18 read 2.4 to 1 and the red d 2.6 to 1);
   And, from the second reader of the circles (handbook Part 179, addendum 3):
    13. a REF COPIED out of the portal's table, its drawer or the phone's sheet is the REF alone (the circles are not selectable text), and the Legal pick list keeps the circles' own colours (a descendant
        selector once painted the first one grey);
    14. the phone's sheet keeps the REF and its circles on ONE line at every width (a sweep of the real sheet builder, 200 to 330 px, a ten-digit REF and a long two-word team);
    15. the room the circles leave the "Amepigiwa leo" tick on a called row at 360, 390 and 412 px: a short name keeps its tick whole in every variant, the circles never help a tick appear, and the
        widest name that keeps its tick is printed for each width and variant (information, not a verdict: the font here is Inter, a phone's may be narrower);
    16. the portal's follow-up DRAWER keeps the REF and its circles on ONE line at every width (a sweep of the real drawer, 300 to 420 px, a ten-digit REF and a long team): the twin of 14, added because
        the rule the drawer relies on (.refunit) was pinned only by a pattern a comment could satisfy, and nothing measured the drawer;
    17. no page error on either page.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/x18-mark.mjs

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
const { EXTRA_FOLLOWUP_RPC } = await import(path.join(ROOT, 'test/snapshot-totals-rpc.mjs'));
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
const deck = (ref, chronic) => ({ ref, full_name: 'C' + ref, team: 'KONGOWE', arrears: 1000, status: 'Chronic', ds: '3-12', dc: 2, days_elapsed: 400, chronic_date: chronic, disb_date: '2025-06-01',
  snapshot_type: 'current', weekday: 'MON', snapshot_date: TODAY, upload_batch: 'bcur', created_at: TODAY + 'T04:00:00Z' });
/* 501 has a notice and an OLD chronic date: both circles. 502 has a checklist and a recent chronic date: the 18 alone. 503 (the long name) has both. 504 has a notice only: the d alone.
   505 has neither. 506 is old and has NO notice: the 18 alone, found by the search. */
const book = ({ fn = true, failFn = false, ticks = false } = {}) => {
  const db = fakeDb({
    teams: [{ team: 'KONGOWE', opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null, team_code: 'KON123', zone: 'DAR CENTER' }],
    access_codes: [{ code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['followup', 'writeoff'] }],
    settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }], roles: [], audit_log: [],
    followup_status: [...(ticks ? TICK_SPEC.map(t => F(t.ref, tickName(t.len), 1000 + Number(t.ref) - 7000)) : []), F('501', 'MDAIWA WA KWANZA', 90000), F('502', 'MDAIWA WA PILI', 50000), F('503', LONG, 20000), F('504', 'MDAIWA WA NNE', 15000), F('505', 'MDAIWA WA TANO', 12000), F('506', 'MDAIWA WA SITA', 11000)],
    followup_comments: [],
    defaulter_snapshots: [...(ticks ? TICK_SPEC.map(t => deck(t.ref, t.variant === 'x18' || t.variant === 'both' ? '2024-01-01' : '2026-06-01')) : []), deck('501', '2024-01-01'), deck('502', '2026-06-01'), deck('503', '2024-02-01'), deck('504', '2026-06-01'), deck('505', '2026-06-01'), deck('506', '2024-03-01')],
    writeoff_cases: [{ ref: '502', team: 'KONGOWE', reasons: [] }],
    repayment_snapshots: [{ ref: '111', full_name: 'MTEJA WA LEO', contact: '0712000111', guarantor_name: '', guarantor_contact: '', team: 'KONGOWE', payment_expected: 1000, arrears: 0, todays_status: 'UNPAID',
      due_summary: '2-6', snapshot_type: 'today', snapshot_date: TODAY, upload_batch: 'bt', created_at: TODAY + 'T04:00:00Z' }],
    demand_notices: [...(ticks ? TICK_SPEC.filter(t => t.variant === 'd' || t.variant === 'both').map(t => ({ id: 'nt' + t.ref, ref: t.ref, team: 'KONGOWE' })) : []), { id: 'n1', ref: ' 501 ', team: 'KONGOWE' }, { id: 'n3', ref: '503', team: 'KONGOWE' }, { id: 'n4', ref: '504', team: 'KONGOWE' }, { id: 'n5', ref: '111', team: 'KONGOWE' }],
    loans: [], call_users: [], staff_registry: [{ id: 'CK01/2026', name: 'JUMA ISSA', phone: '0712999999', status: 'Active', ...WHOLE_STAFF }], call_logs: ticks ? TICK_SPEC.map((t, i) => ({ id: 'cl' + i, phone: '0714000' + t.ref, call_date: TODAY, duration: 60, outcome: 'CONNECTED', user_id: 'x', team: 'KONGOWE' })) : [], received_payments: [], complaints: [], customer_locations: [],
  }, fn ? { rpc: EXTRA_FOLLOWUP_RPC } : {});
  if (failFn) {
    const real = db.rpc.bind(db);
    db.rpc = (name, args) => (name === 'extra_followup_refs' ? Promise.resolve({ data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } }) : real(name, args));
  }
  return db;
};
/* ROWS FOR THE TICK MEASUREMENT (point 15): a CALLED defaulter for each name length and each variant (no circle, the d, the 18, both), so the room the circles leave the "Amepigiwa leo" tick can be measured. */
const TICK_SPEC = [];
for (const len of [10, 14, 16, 18, 20, 22]) for (const variant of ['none', 'd', 'x18', 'both']) TICK_SPEC.push({ ref: String(7000 + TICK_SPEC.length), len, variant });
const NAME_STOCK = 'JUMA ISSA MOHAMED ABDALLA OMARI HASSANI';       // made-up
const tickName = len => { const n = NAME_STOCK.slice(0, len).replace(/\s+$/, ''); return n.length < len ? n + 'X'.repeat(len - n.length) : n; };
/* A server process keeps the set against its database client. A world where the function is missing or failing is therefore a NEW database client (a process that has just started). */
let phoneDb, portalDb;
async function freshPhone(opts) { phoneDb = book(opts); await callApi(phoneDb, 'api_callRegister', ['dF', '', '', '', '0712999999', 'KON123', 'CK01/2026'], NOW); }
const freshPortal = opts => { portalDb = book(opts); };
await freshPhone({}); freshPortal({});
const ADMIN = { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['followup', 'writeoff'] };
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
      try { out = ['followup', 'writeoffList'].includes(fn) ? await portalApi(portalDb, ADMIN, fn, args || {}, Date.now()) : { rows: [] }; }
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

async function openPhone(width = 390) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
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
/** What the name line of a row holds: how many of each circle, in what order, whether they are circles, their colours, and whether they stay in sight in the row. */
const rowInfo = (page, ref) => page.evaluate(r => {
  const row = document.querySelector('.crow[data-ref="' + r + '"]');
  if (!row) return null;
  const nm = row.querySelector('.crow-name');
  const rr = row.getBoundingClientRect(), nr = nm.getBoundingClientRect();
  const kids = [...nm.children].map(c => c.className);
  const one = cls => {
    const el = nm.querySelector('.' + cls);
    if (!el) return null;
    const d = el.getBoundingClientRect(), cs = getComputedStyle(el);
    const svg = el.querySelector('svg'), path = el.querySelector('path'), sb = svg ? svg.getBoundingClientRect() : null;
    return { w: Math.round(d.width), h: Math.round(d.height), radius: cs.borderTopLeftRadius, color: cs.color, border: cs.borderTopColor, borderW: cs.borderTopWidth, text: el.textContent,
      svgW: sb ? Math.round(sb.width) : 0, svgH: sb ? Math.round(sb.height) : 0, d: path ? path.getAttribute('d') : '', fill: path ? getComputedStyle(path).fill : '',
      cx: sb ? +((sb.left + sb.width / 2) - (d.left + d.width / 2)).toFixed(2) : 99, cy: sb ? +((sb.top + sb.height / 2) - (d.top + d.height / 2)).toFixed(2) : 99,
      inside: d.left >= rr.left - 0.5 && d.right <= rr.right + 0.5 && d.left >= nr.left - 0.5, visible: d.width > 0 && d.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' };
  };
  return { dn: nm.querySelectorAll('.dn').length, x18: nm.querySelectorAll('.x18').length, kids, name: (nm.textContent || '').replace(/\s+/g, ' ').trim(), nameOverflows: nm.scrollWidth > nm.clientWidth + 1,
    dnIs: one('dn'), x18Is: one('x18'), firstIsDn: nm.firstChild === nm.querySelector('.dn') && !!nm.querySelector('.dn'), firstIsX18: nm.firstChild === nm.querySelector('.x18') && !!nm.querySelector('.x18'),
    x18RightAfterDn: !!nm.querySelector('.dn') && nm.querySelector('.dn').nextSibling === nm.querySelector('.x18') };
}, ref);
const isCircle = m => !!m && m.w === m.h && m.w >= 12 && m.w <= 20 && /^(50%|[7-9]\.?\d*px|[1-9]\d+px)$/.test(m.radius);
/** The circled +: the d's own circle (15 by 15, a ring, fully rounded) with NO text, holding the one shape (a plus of 8 pixels whose four arms are equal) in its middle, filled with the span's
    own colour. `cx` and `cy` are how far the shape's middle is from the circle's middle. */
const CROSS_PATH = 'M4 0h2v4h4v2H6v4H4V6H0V4h4z';
const isCross = m => !!m && m.w === 15 && m.h === 15 && m.text === '' && m.borderW !== '0px' && m.radius === '50%' && m.svgW === 8 && m.svgH === 8 && Math.abs(m.cx) <= 0.6 && Math.abs(m.cy) <= 0.6 && m.d === CROSS_PATH && m.fill === m.color;
/** The owner's complaint was weight ("too bigger it outshines the d"): the shape's box is under a third of the circle's (it was the whole of it). */
const isLight = m => !!m && m.svgW * m.svgH <= 0.3 * m.w * m.h;

try {
// ---------------------------------------------------------------- the phone, the function installed
{
  const { page, ctx } = await openPhone();
  await page.click('button[data-v="def"]');
  await page.waitForFunction(() => document.querySelectorAll('.crow').length >= 6, null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(600);
  const r = {};
  for (const ref of ['501', '502', '503', '504', '505', '506']) r[ref] = await rowInfo(page, ref);
  await shot(page, 'phone-def-list.png');
  check('1 a defaulter with an old chronic date wears the red cross, once, and it holds no text; 506 (old, no notice) wears it alone', !!r['501'] && r['501'].x18 === 1 && r['501'].x18Is.text === '' && isCross(r['501'].x18Is) && r['506'].x18 === 1 && r['506'].dn === 0, JSON.stringify([r['501'], r['506']]));
  check('1 a defaulter with a CHECKLIST and a recent chronic date wears the 18 too (502), and the d does not (no notice)', r['502'].x18 === 1 && r['502'].dn === 0, JSON.stringify(r['502']));
  check('1 a defaulter who is not in Extra followup has none (504 has a notice only, 505 has neither)', r['504'].x18 === 0 && r['504'].dn === 1 && r['505'].x18 === 0 && r['505'].dn === 0, JSON.stringify([r['504'], r['505']]));
  check('2 a customer with a notice AND an old chronic date wears BOTH, the d first and the 18 right after it, both before the name', r['501'].dn === 1 && r['501'].x18 === 1 && r['501'].firstIsDn && r['501'].x18RightAfterDn && r['501'].kids.join(',') === 'dn,x18', JSON.stringify(r['501']));
  check('2 the 18 alone is the first thing on the name line (502)', r['502'].firstIsX18 && r['502'].kids.join(',') === 'x18', JSON.stringify(r['502']));
  check('3 the d is a circle (as wide as tall, fully rounded) and the + sits in the SAME circle: 15 by 15, the same ring, a + of 8 pixels with four equal arms in its middle, no text', isCircle(r['501'].dnIs) && isCross(r['501'].x18Is) && isCircle(r['501'].x18Is) && r['501'].x18Is.w === r['501'].dnIs.w && r['501'].x18Is.h === r['501'].dnIs.h, JSON.stringify([r['501'].dnIs, r['501'].x18Is]));
  check('3 both are the red of the arrears with the same ring, and they are told apart by what is inside it: a letter d, or a shape with no text', r['501'].dnIs.color === 'rgb(180, 35, 24)' && r['501'].x18Is.color === 'rgb(180, 35, 24)' && r['501'].x18Is.fill === 'rgb(180, 35, 24)' && r['501'].dnIs.borderW !== '0px' && r['501'].x18Is.borderW === r['501'].dnIs.borderW && r['501'].x18Is.border === r['501'].dnIs.border && r['501'].dnIs.text === 'd' && r['501'].x18Is.text === '', JSON.stringify([r['501'].dnIs.color, r['501'].x18Is.color, r['501'].x18Is.fill, r['501'].dnIs.borderW, r['501'].x18Is.borderW, r['501'].dnIs.border, r['501'].x18Is.border]));
  check('3 the + does not outshine the d: its shape takes under a third of the circle (the bare cross took all of it), on every marked row', ['501', '502', '503', '506'].every(k => isLight(r[k].x18Is)), JSON.stringify(['501', '502', '503', '506'].map(k => [r[k].x18Is.svgW, r[k].x18Is.svgH, r[k].x18Is.w])));
  check('4 a long name is cut with an ellipsis, and both circles are still in the row, in sight, before it', r['503'].nameOverflows && r['503'].dnIs.visible && r['503'].dnIs.inside && r['503'].x18Is.visible && r['503'].x18Is.inside && r['503'].x18RightAfterDn, JSON.stringify(r['503']));
  // 5. the sheet
  await page.evaluate(() => document.querySelector('.crow[data-ref="501"] .crow-main').click());
  await page.waitForFunction(() => !!document.querySelector('.sheet-card .sheet-sub'), null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(400);
  const sub = () => page.evaluate(() => { const s = document.querySelector('.sheet-card .sheet-sub'); return { text: (s.textContent || '').replace(/\s+/g, ' ').trim(), dn: s.querySelectorAll('.dn').length, x18: s.querySelectorAll('.x18').length, order: [...((s.querySelector('.refunit') || s).children)].map(c => c.className).join(',') }; });
  const s1 = await sub();
  await shot(page, 'phone-sheet.png');
  check('5 the sheet says the team and the REF and wears both circles, the d first', /KONGOWE · REF 501 d$/.test(s1.text.trim()) && s1.dn === 1 && s1.x18 === 1 && s1.order === 'dn,x18', JSON.stringify(s1));
  await page.evaluate(() => { if (typeof sheetHide === 'function') sheetHide(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('.crow[data-ref="505"] .crow-main').click());
  await page.waitForFunction(() => /REF 505/.test((document.querySelector('.sheet-card .sheet-sub') || {}).textContent || ''), null, { timeout: 9000 }).catch(() => {});
  const s2 = await sub();
  check('5 a customer in neither has no circle on the sheet', /REF 505$/.test(s2.text) && s2.dn === 0 && s2.x18 === 0, JSON.stringify(s2));
  await page.evaluate(() => { if (typeof sheetHide === 'function') sheetHide(); });
  // 6. the search
  await page.click('button[data-v="today"]');
  await page.waitForTimeout(500);
  await page.fill('#listQ', '');
  await page.type('#listQ', 'WA SITA', { delay: 5 });
  await page.waitForFunction(() => !!document.querySelector('.crow[data-ref="506"]'), null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(900);
  const found = await rowInfo(page, '506');
  await shot(page, 'phone-search.png');
  check('6 the search brings the defaulter back with the 18 on its row, once', !!found && found.x18 === 1 && found.dn === 0, JSON.stringify(found));
  await page.fill('#listQ', ''); await page.waitForTimeout(300);
  // 7. the expected list
  await page.click('button[data-v="today"]'); await page.waitForTimeout(500);
  const leo = await page.evaluate(() => ({ rows: document.querySelectorAll('.crow').length, x18: document.querySelectorAll('.crow .x18').length, dn: document.querySelectorAll('.crow .dn').length }));
  check('7 the Leo list has customers and not one 18 (customer 111 is due to pay, not in default)', leo.rows >= 1 && leo.x18 === 0 && leo.dn === 0, JSON.stringify(leo));
  await ctx.close();
}
// ---- the phone, db/RUN-ME-096 not run
{
  await freshPhone({ fn: false });
  const { page, ctx } = await openPhone();
  await page.click('button[data-v="def"]');
  await page.waitForFunction(() => document.querySelectorAll('.crow').length >= 6, null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(700);
  const st = await page.evaluate(() => ({ rows: document.querySelectorAll('.crow').length, x18: document.querySelectorAll('.crow .x18').length, dn: document.querySelectorAll('.crow .dn').length,
    notes: [...document.querySelectorAll('#body > div')].filter(d => /alama ya (d|18) haipatikani sasa/.test(d.textContent || '')).length }));
  await shot(page, 'phone-def-list-no-function.png');
  check('1b with no function every customer is listed, no mark is drawn, the d still is, and the list says nothing (the Write-off tab names the file)', st.rows === 6 && st.x18 === 0 && st.dn === 3 && st.notes === 0, JSON.stringify(st));
  await ctx.close();
}
// ---- the phone, the function failing
{
  await freshPhone({ failFn: true });
  const { page, ctx } = await openPhone();
  await page.click('button[data-v="def"]');
  await page.waitForFunction(() => document.querySelectorAll('.crow').length >= 6, null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(700);
  const st = await page.evaluate(() => {
    const note = [...document.querySelectorAll('#body > div')].filter(d => /alama ya \+ haipatikani sasa/.test(d.textContent || ''));
    return { rows: document.querySelectorAll('.crow').length, x18: document.querySelectorAll('.crow .x18').length, dn: document.querySelectorAll('.crow .dn').length, notes: note.length, noteText: note[0] ? note[0].textContent.replace(/\s+/g, ' ').trim() : '' };
  });
  await shot(page, 'phone-def-list-failing.png');
  check('1c with the function failing every customer is still listed, no mark is drawn, and the d still is', st.rows === 6 && st.x18 === 0 && st.dn === 3, JSON.stringify(st));
  check('1c the ONE line above the list says the 18 could not be had (one line, never two)', st.notes === 1 && /alama ya \+ haipatikani sasa/.test(st.noteText), JSON.stringify(st));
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
  // the REF is the cell's own TEXT NODE: the d's letter runs on from the REF's digits in textContent ("502d"; the cross holds no text since Part 184), so the REF is read without the marks
  // what each mark IS in the portal's cell, measured as on the phone: its box, its ring (if any), its text, and for the cross the shape inside it and the colour that shape is really filled with
  const is = el => { if (!el) return null; const d = el.getBoundingClientRect(), cs = getComputedStyle(el), svg = el.querySelector('svg'), path = el.querySelector('path'), sb = svg ? svg.getBoundingClientRect() : null;
    return { w: Math.round(d.width), h: Math.round(d.height), radius: cs.borderTopLeftRadius, color: cs.color, border: cs.borderTopColor, borderW: cs.borderTopWidth, text: el.textContent, svgW: sb ? Math.round(sb.width) : 0, svgH: sb ? Math.round(sb.height) : 0, d: path ? path.getAttribute('d') : '', fill: path ? getComputedStyle(path).fill : '',
      cx: sb ? +((sb.left + sb.width / 2) - (d.left + d.width / 2)).toFixed(2) : 99, cy: sb ? +((sb.top + sb.height / 2) - (d.top + d.height / 2)).toFixed(2) : 99 }; };
  return { refCol, rows: rows.map(r => { const td = r.children[refCol + 0]; return td ? { ref: [...td.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim(), text: (td.textContent || '').trim(), dn: td.querySelectorAll('.dn').length, x18: td.querySelectorAll('.x18').length, order: [...td.children].map(c => c.className).join(','), x18Is: is(td.querySelector('.x18')), dnIs: is(td.querySelector('.dn')) } : null; }).filter(Boolean) };
});
const writeoffNote = async pg => {
  await pg.evaluate(() => go('writeoff', {}));
  await pg.waitForFunction(() => /Faili la \/ From the file of/.test((document.querySelector('#view') || {}).textContent || ''), null, { timeout: 9000 }).catch(() => {});
  await pg.waitForTimeout(400);
  return pg.evaluate(() => ({ text: (document.querySelector('#view') || {}).textContent || '', notes: [...document.querySelectorAll('#view .note')].map(n => (n.textContent || '').replace(/\s+/g, ' ').trim()) }));
};
{
  const page = await openPortal();
  let t = await table(page);
  await shot(page, 'portal-followup.png');
  const by = x => Object.fromEntries(x.rows.map(r => [r.ref, r]));
  let m = by(t);
  check('8 the table lists the six customers', Object.keys(m).sort().join(',') === '501,502,503,504,505,506' && t.refCol >= 0, JSON.stringify(t));
  check('8 the cross is drawn after the REF of each customer in Extra followup, once: 501, 502, 503, 506', m['501'].x18 === 1 && m['502'].x18 === 1 && m['503'].x18 === 1 && m['506'].x18 === 1 && m['504'].x18 === 0 && m['505'].x18 === 0, JSON.stringify(m));
  check('8 a customer with both has the d and then the cross (501, 503); the d alone is as it was (504)', m['501'].order === 'dn,x18' && m['503'].order === 'dn,x18' && m['504'].order === 'dn' && m['502'].order === 'x18', JSON.stringify([m['501'].order, m['503'].order, m['504'].order, m['502'].order]));
  check('8 in the portal the circled + is the phone\'s: the d\'s own circle (15 by 15, the same ring), no text, the one small shape in its middle, and the shape itself is filled with the red (501, 502, 503, 506)', ['501', '502', '503', '506'].every(k => isCross(m[k].x18Is) && isLight(m[k].x18Is) && m[k].x18Is.fill === 'rgb(180, 35, 24)') && isCircle(m['501'].dnIs) && isCircle(m['501'].x18Is) && m['501'].dnIs.w === m['501'].x18Is.w && m['501'].x18Is.borderW === m['501'].dnIs.borderW && m['501'].x18Is.border === m['501'].dnIs.border, JSON.stringify([m['501'].x18Is, m['501'].dnIs]));
  check('8 the REF cell reads the REF then the d\'s letter where there is a d (501d, 502, 504d): the cross adds no text to a cell, and the REF alone is what a search and a sort read', m['501'].text === '501d' && m['502'].text === '502' && m['504'].text === '504d' && m['505'].text === '505', JSON.stringify([m['501'].text, m['502'].text, m['504'].text, m['505'].text]));
  // a table search rebuilds the whole table: the marks come back
  await page.evaluate(() => { const i = document.querySelector('#view input[type="search"], #view .tsearch input, #view input.tsearch, #view input'); i.focus(); i.value = 'MDAIWA WA KWANZA'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(700);
  t = await table(page); m = by(t);
  check('8 after a table search the one customer left still wears both circles', Object.keys(m).join(',') === '501' && m['501'].order === 'dn,x18', JSON.stringify(t));
  // 9. the drawer
  await page.evaluate(() => { const r = document.querySelector('#view table tbody tr'); r.click(); });
  await page.waitForSelector('.drawer .sub, #drawer .sub, .sub', { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(500);
  const dr = await page.evaluate(() => { const s = [...document.querySelectorAll('.sub')].find(e => /REF 501/.test(e.textContent || '')); return s ? { text: s.textContent.replace(/\s+/g, ' ').trim(), dn: s.querySelectorAll('.dn').length, x18: s.querySelectorAll('.x18').length, order: [...((s.querySelector('.refunit') || s).children)].map(c => c.className).join(',') } : null; });
  await shot(page, 'portal-drawer.png');
  check('9 the follow-up drawer says the team and the REF and wears both circles, the d first', !!dr && /REF 501 ?d$/.test(dr.text.trim()) && dr.dn === 1 && dr.x18 === 1 && dr.order === 'dn,x18', JSON.stringify(dr));
  await page.close();
}
// ---- 10. the portal, db/RUN-ME-096 not run: nothing drawn, nothing said on the list, and the audit's tab names the file; and with the function installed it does not
{
  freshPortal({ fn: false });
  let page = await openPortal();
  await page.waitForTimeout(400);
  const t = await table(page);
  const toast = await page.evaluate(() => { const e = document.getElementById('toast'); return e && getComputedStyle(e).display !== 'none' ? e.textContent : ''; });
  check('10 with no function the list is whole (six customers), no mark is drawn, the d still is, and no toast is said', t.rows.length === 6 && t.rows.every(r => r.x18 === 0) && t.rows.filter(r => r.dn === 1).length === 3 && !/Alama ya \+/.test(toast), JSON.stringify([t.rows.length, toast]));
  const w = await writeoffNote(page);
  await shot(page, 'portal-writeoff-no-function.png');
  check('10 the Write-off tab (the audit\'s) says the 18 is not on yet and names db/RUN-ME-096', w.notes.some(n => /RUN-ME-096/.test(n) && /The \+ mark \(extra followup\) is not on yet/.test(n)), JSON.stringify(w.notes));
  await page.close();
  freshPortal({});
  page = await openPortal();
  await page.waitForTimeout(300);
  const w2 = await writeoffNote(page);
  check('10 with the function installed the Write-off tab says nothing about it, and its own rows carry no 18', !w2.notes.some(n => /RUN-ME-096/.test(n)) && !/class="x18"/.test(await page.evaluate(() => document.querySelector('#view').innerHTML)), JSON.stringify(w2.notes));
  await page.close();
}
// ---- 11. the portal, the function failing
{
  freshPortal({ failFn: true });
  const page = await openPortal();
  await page.waitForTimeout(500);
  const t = await table(page);
  const toast = await page.evaluate(() => { const e = document.getElementById('toast'); return e ? { text: e.textContent, cls: e.className } : null; });
  await shot(page, 'portal-followup-failing.png');
  check('11 the list is whole (six customers), no mark is drawn, and the d still is', t.rows.length === 6 && t.rows.every(r => r.x18 === 0) && t.rows.filter(r => r.dn === 1).length === 3, JSON.stringify(t));
  check('11 a toast says the 18 is not available, and it is not an error', !!toast && /^The \+ mark \(extra followup\) is not available right now$/.test(toast.text.trim()) && !/\bbad\b/.test(toast.cls), JSON.stringify(toast));
  await page.close();
}
// ---- 12. the portal in its dark mode: the marks are read against the dark card, not against the white page their colours were chosen for
{
  freshPortal({});
  const page = await openPortal();
  // WCAG contrast of each circle's colour against the colour a person really sees behind it (the first background up the tree that is not see-through: the zebra row, else the card)
  const read = () => page.evaluate(() => {
    const nums = s => (String(s).match(/[\d.]+/g) || []).map(Number);
    const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const lum = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const behind = el => { for (let e = el; e; e = e.parentElement) { const c = nums(getComputedStyle(e).backgroundColor); if (c.length >= 3 && (c.length < 4 || c[3] >= 0.99)) return c; } return [255, 255, 255]; };
    const out = { dn: [], x18: [], zebra: 0 };
    for (const row of document.querySelectorAll('#view table tbody tr:not(.totrow)')) {
      for (const k of ['dn', 'x18']) {
        const el = row.querySelector('.' + k); if (!el) continue;
        const cs = getComputedStyle(el), bg = behind(el), path = el.querySelector('path'), fill = path ? getComputedStyle(path).fill : '';
        // `text` is what a person reads the mark BY: the d's letter (the span's colour), the cross's shape (the colour its path is really filled with, which is the span's only while the rule says so)
        out[k].push({ text: +ratio(nums(k === 'x18' ? fill : cs.color), bg).toFixed(2), ring: +ratio(nums(cs.borderTopColor), bg).toFixed(2), color: cs.color, fill, ringColor: cs.borderTopColor, bg: 'rgb(' + bg.slice(0, 3).join(', ') + ')' });
      }
    }
    out.zebra = new Set(out.x18.concat(out.dn).map(x => x.bg)).size;
    return out;
  });
  const lo = await read();
  await page.evaluate(() => applyTheme(true));
  await page.waitForTimeout(200);
  const hi = await read();
  await shot(page, 'portal-followup-dark.png');
  const least = a => a.length ? Math.min(...a.map(x => x.text)) : 0;
  const ring = a => a.length ? Math.min(...a.map(x => x.ring)) : 0;
  check('12 light theme: the circled + and the d are the alarm red (the + by the colour its shape is filled with, and its ring like the d\'s), each readable on white', lo.x18.length >= 4 && lo.dn.length >= 3 && lo.x18.every(x => x.color === 'rgb(180, 35, 24)' && x.fill === 'rgb(180, 35, 24)' && x.ringColor === 'rgb(180, 35, 24)') && lo.dn.every(x => x.color === 'rgb(180, 35, 24)') && least(lo.x18) >= 4.5 && least(lo.dn) >= 4.5 && ring(lo.x18) >= 4.5, JSON.stringify([lo.x18[0], lo.dn[0]]));
  check('12 dark theme: the cross (its shape, as filled) reads at least 4.5 to 1 against the card and the zebra row it sits on (the circled 18 it replaced was 2.4 before it was given a dark colour)', hi.x18.length >= 4 && least(hi.x18) >= 4.5, JSON.stringify(hi.x18));
  check('12 dark theme: the circled d reads at least 4.5 to 1 as well (it was 2.6)', hi.dn.length >= 3 && least(hi.dn) >= 4.5, JSON.stringify(hi.dn));
  check('12 dark theme: the d\'s ring is as readable as its letter (a circle, not a smudge), and the cross\'s shape is filled with the span\'s own colour', ring(hi.dn) >= 4.5 && hi.x18.every(x => x.fill === x.color), JSON.stringify([ring(hi.dn), hi.x18[0]]));
  check('12 dark theme: the ring of the + is the same lighter red as what is inside it and as the d\'s ring, at least 4.5 to 1 on both grounds (left in the page\'s red it would read 2.6)', ring(hi.x18) >= 4.5 && hi.x18.every(x => x.ringColor === x.color) && hi.x18[0].ringColor === hi.dn[0].ringColor, JSON.stringify([ring(hi.x18), hi.x18[0], hi.dn[0]]));
  check('12 dark theme: the cross and the d are the same lighter red (the shape tells them apart), and both backgrounds were looked at (the card and a zebra row)', hi.x18[0].color === hi.dn[0].color && hi.x18[0].color === 'rgb(248, 113, 113)' && hi.x18.every(x => x.fill === 'rgb(248, 113, 113)') && hi.zebra >= 2, JSON.stringify([hi.x18[0].color, hi.x18[0].fill, hi.dn[0].color, hi.zebra]));
  await page.evaluate(() => applyTheme(false));
  await page.waitForTimeout(200);
  const back = await read();
  check('12 switching back to the light theme restores the light colours exactly', back.x18.every(x => x.color === 'rgb(180, 35, 24)' && x.fill === 'rgb(180, 35, 24)') && back.dn.every(x => x.color === 'rgb(180, 35, 24)'), JSON.stringify([back.x18[0], back.dn[0]]));
  await page.close();
}
// ---- 13. a REF COPIED out of a list, a drawer or a sheet is the REF alone; the Legal pick list keeps the circles' own colours
{
  const copyOf = (pg, sel) => pg.evaluate(q => { const el = typeof q === 'string' ? document.querySelector(q) : q; const rg = document.createRange(); rg.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(rg); return s.toString().replace(/\s+/g, ' ').trim(); }, sel);
  freshPortal({});
  const page = await openPortal();
  const cell = await page.evaluate(() => { const tr = [...document.querySelectorAll('#view table tbody tr')].find(r => r.querySelector('.dn') && r.querySelector('.x18')); const th = [...document.querySelectorAll('#view table thead th')].findIndex(h => /^REF$/i.test(h.textContent.trim().replace(/[▲▼↑↓\s]+$/g, ''))); tr.children[th].setAttribute('data-copy-probe', '1'); return { ref: [...tr.children[th].childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim() }; });
  const c1 = await copyOf(page, '[data-copy-probe]');
  check('13 a REF copied from the portal\'s table (a customer with both circles) is the REF alone: no d and no 18 in it', c1 === cell.ref && /^\d+$/.test(c1), JSON.stringify([c1, cell]));
  await page.evaluate(() => { const r = [...document.querySelectorAll('#view table tbody tr')].find(x => x.querySelector('.dn') && x.querySelector('.x18')); r.click(); });
  await page.waitForFunction(() => [...document.querySelectorAll('.sub')].some(e => /REF \d/.test(e.textContent || '')), null, { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(300);
  const c2 = await page.evaluate(() => { const el = [...document.querySelectorAll('.sub')].find(e => /REF \d/.test(e.textContent || '') && e.querySelector('.dn')); if (!el) return null; const rg = document.createRange(); rg.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(rg); return s.toString().replace(/\s+/g, ' ').trim(); });
  check('13 a REF copied from the follow-up drawer ends at the number: the circles are not in the copy', typeof c2 === 'string' && /REF \d+$/.test(c2), JSON.stringify(c2));
  // the Legal pick list's own markup, the REAL rule and the REAL colours: a row with the d alone, the 18 alone and both
  const colours = await page.evaluate(() => {
    const host = document.createElement('div'); host.id = 'frowProbe'; host.className = 'facts';
    const row = inner => '<div class="frow lgHit"><span><b>MTEJA WA MAJARIBIO</b><br><small>' + inner + ' · 0712000000 · KONGOWE · <b class="good">DC 2</b></small></span><span>1,000</span></div>';
    host.innerHTML = row('501' + dnMark_()) + row('502' + x18Mark_()) + row('503' + dnMark_() + x18Mark_());
    document.querySelector('#view').appendChild(host);
    const read = el => getComputedStyle(el).color;
    const out = { dn: [...host.querySelectorAll('.dn')].map(read), x18: [...host.querySelectorAll('.x18')].map(read), label: read(host.querySelector('.frow > span:first-child')), second: read(host.querySelector('.frow > span:last-child')) };
    host.remove();
    return out;
  });
  check('13 in the Legal pick list the d and the cross are both still the alarm red, whichever of them comes first in its cell (the descendant rule used to paint the first one grey)', colours.dn.length === 2 && colours.x18.length === 2 && colours.dn.every(c => c === 'rgb(180, 35, 24)') && colours.x18.every(c => c === 'rgb(180, 35, 24)'), JSON.stringify(colours));
  await page.close();
}
// ---- 14. the phone's sheet: a REF copied from it is the REF alone, and the REF and its circles stay on ONE line at any width
{
  await freshPhone({});
  const { page, ctx } = await openPhone();
  await page.click('button[data-v="def"]');
  await page.waitForFunction(() => document.querySelectorAll('.crow').length >= 6, null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('.crow[data-ref="501"] .crow-main').click());
  await page.waitForFunction(() => !!document.querySelector('.sheet-card .sheet-sub'), null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(300);
  const copied = await page.evaluate(() => { const el = document.querySelector('.sheet-card .sheet-sub'); const rg = document.createRange(); rg.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(rg); return s.toString().replace(/\s+/g, ' ').trim(); });
  check('14 a REF copied from the phone\'s sheet is the REF alone: "KONGOWE · REF 501", with no d and no 18 in it', copied === 'KONGOWE · REF 501', JSON.stringify(copied));
  const sweep = await page.evaluate(() => {
    const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden'; document.body.appendChild(host);
    const bad = []; let widths = 0, wrapped = 0;
    for (let w = 200; w <= 330; w += 5) {
      host.style.width = w + 'px';
      host.innerHTML = sheetSkeleton({ name: 'MTEJA WA MAJARIBIO', team: 'KONGOWE KATI NA MAGHARIBI', ref: '6218958441', dn: 1, x18: 1, amt: 1000, installment: 500, contact: '0712000000', gContact: '', gName: '', custStatus: 'Defaulter', ds: '3-12' });
      const sub = host.querySelector('.sheet-sub');
      const unit = sub.querySelector('.refunit') || sub;                   // the unit that must not break (the whole line, on the page as it was before it had one)
      const txt = unit.firstChild && unit.firstChild.nodeType === 3 ? unit.firstChild : sub.firstChild;   // the text that ends in the REF's last digit
      const n = txt.textContent.length;
      const rg = document.createRange(); rg.setStart(txt, n - 1); rg.setEnd(txt, n);
      const num = rg.getBoundingClientRect(), mid = r => r.top + r.height / 2;
      const marks = [...sub.querySelectorAll('.dn, .x18')].map(m => m.getBoundingClientRect());
      const head = document.createRange(); head.setStart(sub.firstChild, 0); head.setEnd(sub.firstChild, 1);
      widths++; if (mid(head.getBoundingClientRect()) < mid(num) - 4) wrapped++;
      if (marks.length !== 2 || marks.some(m => Math.abs(mid(m) - mid(num)) > 4 || m.left < num.right - 1)) bad.push({ w, num: [Math.round(num.top), Math.round(num.right)], marks: marks.map(m => [Math.round(m.top), Math.round(m.left)]) });
    }
    host.remove();
    return { widths, wrapped, bad };
  });
  check('14 at every width from 200 to 330 px the REF and both circles are on one line, after the number (a break may fall before "REF", never inside the REF and its circles)', sweep.widths === 27 && sweep.bad.length === 0, JSON.stringify(sweep.bad.slice(0, 3)));
  check('14 the sweep really did wrap the line at some widths (a team too long for one line), so the glue was tried', sweep.wrapped >= 5, JSON.stringify(sweep));
  await ctx.close();
}
// ---- 15. the room the circles leave the "Amepigiwa leo" tick (handbook Part 179, addendum 3)
{
  await freshPhone({ ticks: true });
  const room = {};
  for (const width of [360, 390, 412]) {
    const { page, ctx } = await openPhone(width);
    await page.click('button[data-v="def"]');
    await page.waitForFunction(n => document.querySelectorAll('.crow').length >= n, TICK_SPEC.length + 6, { timeout: 9000 }).catch(() => {});
    await page.waitForTimeout(900);
    const m = await page.evaluate(refs => refs.map(ref => {
      const row = document.querySelector('.crow[data-ref="' + ref + '"]'); if (!row) return null;
      const nm = row.querySelector('.crow-name'), t = nm.querySelector('.tick'); if (!t) return { ref, tick: false };
      const nr = nm.getBoundingClientRect(), tr = t.getBoundingClientRect();
      return { ref, tick: true, shown: tr.right <= nr.right + 0.5 && tr.left >= nr.left - 0.5 && tr.width > 0, dn: nm.querySelectorAll('.dn').length, x18: nm.querySelectorAll('.x18').length };
    }), TICK_SPEC.map(t => t.ref));
    room[width] = m;
    if (width === 360) await shot(page, 'phone-tick-room-360.png');
    await ctx.close();
  }
  const shownOf = (width, len, variant) => { const i = TICK_SPEC.findIndex(t => t.len === len && t.variant === variant); const r = room[width][i]; return r && r.tick ? r.shown : null; };
  const allThere = [360, 390, 412].every(w => room[w].every(r => r && r.tick));
  check('15 every one of the ' + TICK_SPEC.length + ' called rows is on the list with its tick, at all three widths (the harness measured what it meant to)', allThere, JSON.stringify(room[390].filter(r => !r || !r.tick).slice(0, 3)));
  check('15 the variants carry what they say: no circle, the d, the 18, both', room[390].every((r, i) => (r.dn === 1) === (TICK_SPEC[i].variant === 'd' || TICK_SPEC[i].variant === 'both') && (r.x18 === 1) === (TICK_SPEC[i].variant === 'x18' || TICK_SPEC[i].variant === 'both')), '');
  check('15 a short name (10 characters) keeps its whole tick in every variant at 360, 390 and 412 px', [360, 390, 412].every(w => ['none', 'd', 'x18', 'both'].every(v => shownOf(w, 10, v) === true)), JSON.stringify([360, 390, 412].map(w => ['none', 'd', 'x18', 'both'].map(v => shownOf(w, 10, v)))));
  let mono = true; const why = [];
  for (const w of [360, 390, 412]) for (const len of [10, 14, 16, 18, 20, 22]) {
    const none = shownOf(w, len, 'none'), d = shownOf(w, len, 'd'), x = shownOf(w, len, 'x18'), both = shownOf(w, len, 'both');
    if ((both && !(d && x)) || ((d || x) && !none)) { mono = false; why.push([w, len, none, d, x, both]); }
  }
  check('15 the circles never help a tick appear: whatever shows its tick with both circles shows it with one, and with none', mono, JSON.stringify(why));
  // information, for the owner: the widest name (in characters) whose tick is whole, for each width and variant
  for (const w of [360, 390, 412]) {
    const widest = v => { let best = 0; for (const len of [10, 14, 16, 18, 20, 22]) if (shownOf(w, len, v) === true) best = len; return best ? best + '' : 'under 10'; };
    console.log('info  tick room at ' + w + ' px (widest tested name, in characters, whose "Amepigiwa leo" is whole): no circle ' + widest('none') + ', the d ' + widest('d') + ', the 18 ' + widest('x18') + ', both ' + widest('both'));
  }
}
// ---- 16. the portal's follow-up drawer: the REF and its circles stay on ONE line at any width (a second read, 30 Nov: the drawer's .refunit rule could be commented out with every check green)
{
  freshPortal({});
  const page = await openPortal();
  const sweep = { widths: 0, wrapped: 0, bad: [] };
  for (let w = 300; w <= 420; w += 10) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.evaluate(() => openFollowup({ full_name: 'MTEJA WA MAJARIBIO', ref: '6218958441', team: 'KONGOWE KATI NA MAGHARIBI', dn: 1, x18: 1, arrears: 1000 }));
    await page.waitForFunction(() => !!document.querySelector('.drawer .sub .refunit, #drawer .sub .refunit, .sub .refunit'), null, { timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(120);
    const m = await page.evaluate(() => {
      const sub = [...document.querySelectorAll('.sub')].find(e => /REF 6218958441/.test(e.textContent || ''));
      if (!sub) return null;
      const unit = sub.querySelector('.refunit') || sub;
      const tw = document.createTreeWalker(unit, NodeFilter.SHOW_TEXT); let txt = null, n; while ((n = tw.nextNode())) { if (/REF 6218958441/.test(n.textContent)) { txt = n; break; } }
      if (!txt) return null;
      const i = txt.textContent.indexOf('6218958441') + 9;                  // the REF's last digit
      const rg = document.createRange(); rg.setStart(txt, i); rg.setEnd(txt, i + 1);
      const num = rg.getBoundingClientRect(), mid = r => r.top + r.height / 2;
      const marks = [...sub.querySelectorAll('.dn, .x18')].map(x => x.getBoundingClientRect());
      const head = document.createRange(); head.setStart(sub.firstChild, 0); head.setEnd(sub.firstChild, 1);
      const wrapped = mid(head.getBoundingClientRect()) < mid(num) - 4;
      const bad = marks.length !== 2 || marks.some(x => Math.abs(mid(x) - mid(num)) > 4 || x.left < num.right - 1);
      return { wrapped, bad, hasUnit: !!sub.querySelector('.refunit'), num: [Math.round(num.top), Math.round(num.right)], marks: marks.map(x => [Math.round(x.top), Math.round(x.left)]) };
    });
    if (!m) { sweep.bad.push({ w, missing: true }); continue; }
    sweep.widths++; if (m.wrapped) sweep.wrapped++;
    if (m.bad || !m.hasUnit) sweep.bad.push({ w, ...m });
  }
  await shot(page, 'portal-drawer-sweep.png');
  check('16 at every width from 300 to 420 px the portal drawer keeps the REF and both circles on one line, after the number (a break may fall before "REF", never inside the REF and its circles)', sweep.widths === 13 && sweep.bad.length === 0, JSON.stringify(sweep));
  check('16 the sweep really did wrap the drawer\'s line at some widths (a team too long for one line), so the glue was tried', sweep.wrapped >= 3, JSON.stringify(sweep));
  await page.close();
}
} catch (e) { errs.push('check crashed: ' + (e && e.stack || e)); }
check('17 no page error on either page', errs.length === 0, errs.join(' | '));

await browser.close(); srv.close(); console.warn = warn;
for (const f of fail) console.log('FAIL  ' + f);
console.log(ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
