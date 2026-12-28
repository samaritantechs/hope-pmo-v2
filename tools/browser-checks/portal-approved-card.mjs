/* AN APPROVED APPLICATION OPENS A CUSTOMER CARD. The REAL public/app.html and public/mod/apprcard.js in a real browser, talking to the REAL portalApi over the repository's own fake database.

     "At loan applications tab, approved apps should be clickable for customer card with guarantor and followup comments allowed so that if the granted user leaves followup there..
      it lives into the expected because we already have both ref and docket no in the approved sheet"                                                   -- the owner, 22 Dec 2026 (handbook Part 287)

   What it proves:

     1. the list opens on Approved and every Approved row is tappable (a pointer), the foot says so, and opening the tab asks for no card;
     2. a list of another stage has no tappable row: a click asks the server for nothing and opens nothing;
     3. a tap opens the card every defaulter opens: the name, REF, docket, product, principal, loan and approved date, the customer's and the guarantor's numbers; no arrears line and
        no demand message; an empty history;
     4. a follow-up saved on it is kept under the loan's REF and the customer's docket, under the signed-in person and the loan's team, and the card shows it when opened again;
     5. a person who holds one team is given that team's loans only, and a hand-made ask for another team's card is refused;
     6. the screen kept for a return to the tab still opens cards;
     7. an application with no REF says why, and one whose stage changed since the list was drawn is refused in words, with nothing opened;
     8. at phone width on an Android phone the card has the payment-steps message, no guarantor reminder, and nothing wider than the screen;
     9. in a list that holds more than one stage only the Approved rows are tappable;
    10. no page error.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-approved-card.mjs

   CHROME overrides the browser path; APP_FILE and MOD_DIR run it against another copy of the page; SHOTS=<dir> saves pictures. Exit code 0 = all passed. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { portalApi } = await import(path.join(ROOT, 'api/_lib/portal-core.js'));
const APP = fs.readFileSync(process.env.APP_FILE || path.join(ROOT, 'public/app.html'), 'utf8');
const MOD_DIR = process.env.MOD_DIR || path.join(ROOT, 'public/mod');
const TODAY = new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);

/* Made-up people and numbers. */
const L = (id, o) => Object.assign({ id, stage: 'approved', docket_no: '40-77', loan_id: '40771', track_no: 1, full_name: 'Mteja Wa ' + id, contact: '0700111222',
  guarantor_name: 'Mdhamini Mfano', guarantor_contact: '0700333444', team: 'TEAM UNO', branch: 'MJINI', product: 'Business', requested_amt: 500000, principal_amt: 450000,
  loan_amt: 540000, approved_date: TODAY + 'T06:00:00+00:00', disb_date: null, created_at: TODAY + 'T05:00:00Z', created_by: 'Msajili', upload_date: TODAY }, o);
const tables = () => ({
  teams: ['TEAM UNO', 'TEAM DOS'].map((team, i) => ({ team, team_code: 'T' + i, branch: null, zone: 'ZONE ONE', opm: null, recovery: null, gmo: 'GMO ONE', manager: null, credit: null, expected: null, bike: null })),
  access_codes: [{ code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['apps'] }, { code: 'CLK1', name: 'THE CLERK', role: 'CREDIT', teams: ['TEAM UNO'], tabs: ['apps'] }],
  loans: [
    L('L1', { full_name: 'ASHA APPROVED' }),
    L('L2', { full_name: 'BARAKA DISBURSED', stage: 'disbursed', loan_id: '40781', docket_no: '40-78' }),
    L('L3', { full_name: 'CHAUSIKU ASSESSED', stage: 'assessed', loan_id: '40791', docket_no: '40-79' }),
    L('L4', { full_name: 'DAUDI OTHERTEAM', team: 'TEAM DOS', loan_id: '50011', docket_no: '50-01' }),
    L('L5', { full_name: 'ELIA NONUMBER', loan_id: '', docket_no: '41-00', track_no: 2, guarantor_contact: '' }),
    L('L6', { full_name: 'FATUMA NOREF', loan_id: '', docket_no: '55-00', track_no: null }),
  ],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }], roles: [], audit_log: [],
  followup_status: [], followup_comments: [], complaints: [], defaulter_snapshots: [], repayment_snapshots: [],
});
const ADMIN = { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['apps'] };
const CLERK = { code: 'CLK1', name: 'THE CLERK', role: 'CREDIT', teams: ['TEAM UNO'], tabs: ['apps'] };
const db = fakeDb(tables());
let USER = ADMIN; const ASKED = [];
const REAL = new Set(['appsTab', 'appCard', 'comments', 'addComment']);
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
      let out;
      try { if (REAL.has(fn)) ASKED.push({ fn, args: args || {} }); out = REAL.has(fn) ? await portalApi(db, USER, fn, args || {}) : { rows: [] }; }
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
const ok = [], fail = [], errs = [], notes = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + extra : ''));
const BENIGN = /favicon|status of 404|ERR_FAILED|brand|status of 500|status of 403|status of 400/;
const UI = { presentSeconds: 3600, refreshSeconds: 6000, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 };
const SHOT = async (pg, name) => { if (!process.env.SHOTS) return; fs.mkdirSync(process.env.SHOTS, { recursive: true }); await pg.screenshot({ path: path.join(process.env.SHOTS, name + '.png') }); };

async function open(user, ctxOpts) {
  USER = user; ASKED.length = 0;
  const context = await browser.newContext(Object.assign({ viewport: { width: 1500, height: 1000 } }, ctxOpts || {}));
  const page = await context.newPage();
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(8000);
  await page.goto(base + '/');
  await page.evaluate(m => { S.code = m.code; start(m); }, { code: user.code, name: user.name, role: user.role, teams: user.teams, teamCount: null, tabs: user.tabs, can: { dashboard: true, upload: false, admin: false }, ui: UI });
  await page.waitForTimeout(300);
  await goApps(page);
  return page;
}
async function goApps(page, args) {
  await page.evaluate(a => go('apps', a || {}), args || null);
  await page.waitForFunction(() => S.view === 'apps' && document.querySelectorAll('#view table tbody tr').length >= 1);
  await page.waitForTimeout(250);
}
/* The rows of the list, not the totals row, the repeated header or the week's board above it. */
const rows = page => page.evaluate(() => [...document.querySelectorAll('#view table')].slice(-1)[0] ? [...[...document.querySelectorAll('#view table')].slice(-1)[0].querySelectorAll('tbody tr')]
  .filter(tr => !tr.classList.contains('totrow') && !tr.classList.contains('hdr2'))
  .map(tr => ({ text: (tr.textContent || '').replace(/\s+/g, ' ').trim(), stage: ((tr.children[1] || {}).textContent || '').trim(), tap: tr.hasAttribute('data-i'), cursor: getComputedStyle(tr).cursor })) : []);
const tapRow = (page, name) => page.evaluate(n => { const t = [...document.querySelectorAll('#view table')].slice(-1)[0];
  const tr = [...t.querySelectorAll('tbody tr')].find(x => x.textContent.includes(n)); tr.click(); return !!tr; }, name);
const drawerOpen = page => page.evaluate(() => getComputedStyle(document.getElementById('drawerBg')).display !== 'none');
const drawerText = page => page.evaluate(() => (document.getElementById('drawer').textContent || '').replace(/\s+/g, ' ').trim());
const toastText = page => page.evaluate(() => { const t = document.getElementById('toast'); return getComputedStyle(t).display === 'none' ? '' : t.textContent; });
const asked = fn => ASKED.filter(x => x.fn === fn).length;
const openCard = async (page, name) => { await tapRow(page, name); await page.waitForFunction(n => getComputedStyle(document.getElementById('drawerBg')).display !== 'none' && document.querySelector('#drawer h3') && document.querySelector('#drawer h3').textContent === n, name); await page.waitForTimeout(250); };
const close = async page => { await page.evaluate(() => closeDrawer()); await page.waitForTimeout(150); };
async function section(name, fn) { try { await fn(); } catch (e) { fail.push(name + ' stopped: ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); } }

let page;
await section('1', async () => {
  page = await open(ADMIN);
  const r = await rows(page);
  const names = r.map(x => (/(ASHA|BARAKA|CHAUSIKU|DAUDI|ELIA|FATUMA) [A-Z]+/.exec(x.text) || [''])[0]).filter(Boolean).sort();
  check('1 the list opens on Approved: the four approved applications, not the disbursed or assessed ones', JSON.stringify(names) === JSON.stringify(['ASHA APPROVED', 'DAUDI OTHERTEAM', 'ELIA NONUMBER', 'FATUMA NOREF']), JSON.stringify(names));
  check('1 every Approved row is tappable: a pointer', r.length === 4 && r.every(x => x.tap && x.cursor === 'pointer'), JSON.stringify(r.map(x => [x.tap, x.cursor])));
  const foot = await page.evaluate(() => (document.getElementById('view').textContent || ''));
  check('1 the foot says an Approved row opens its card', /tap an Approved row for its card/.test(foot));
  check('1 opening the tab asks for no card', asked('appCard') === 0 && asked('appsTab') === 1, JSON.stringify(ASKED.map(x => x.fn)));
  await SHOT(page, 'apps-approved-list');
});

await section('2', async () => {
  await page.selectOption('#view select[data-arg="stage"]', 'disbursed');
  await page.waitForFunction(() => /BARAKA DISBURSED/.test(document.getElementById('view').textContent));
  await page.waitForTimeout(250);
  const r = await rows(page);
  check('2 a list of another stage has no tappable row', r.length >= 1 && r.every(x => !x.tap && x.cursor !== 'pointer'), JSON.stringify(r));
  await tapRow(page, 'BARAKA DISBURSED');
  await page.waitForTimeout(500);
  check('2 a click on one asks for nothing and opens nothing', asked('appCard') === 0 && !(await drawerOpen(page)), JSON.stringify(ASKED.map(x => x.fn)));
});

await section('3', async () => {
  await page.selectOption('#view select[data-arg="stage"]', 'approved');
  await page.waitForFunction(() => /ASHA APPROVED/.test(document.getElementById('view').textContent));
  await page.waitForTimeout(250);
  await openCard(page, 'ASHA APPROVED');
  const t = await drawerText(page);
  check('3 the card names the customer, the team and the REF of the approved sheet', /ASHA APPROVED/.test(t) && /TEAM UNO/.test(t) && /REF 40771/.test(t), t.slice(0, 200));
  check('3 it shows the docket, product, principal, loan and approved date', /Docket\s*40-77/.test(t) && /Product\s*Business/.test(t) && /450,000/.test(t) && /540,000/.test(t) && new RegExp(TODAY).test(t), t.slice(0, 400));
  const tels = await page.evaluate(() => [...document.querySelectorAll('#drawer a[href^="tel:"]')].map(a => [a.getAttribute('href'), a.textContent]));
  check('3 the customer\'s number and the guarantor\'s are call links', tels.length === 2 && /700111222$/.test(tels[0][0]) && /700333444$/.test(tels[1][0]) && tels[1][1] === 'Mdhamini Mfano', JSON.stringify(tels));
  check('3 no arrears line and no demand message', !/Arrears/.test(t) && !/Demand message|Ujumbe wa kudai/.test(t), t.slice(0, 400));
  check('3 the history is empty', /No history recorded yet/.test(t) && !/Hakuna historia/.test(t), t.slice(-300));
  check('3 one ask for the card and one for its history', asked('appCard') === 1 && asked('comments') === 1, JSON.stringify(ASKED.map(x => x.fn)));
  await SHOT(page, 'apps-approved-card');
});

await section('4', async () => {
  await page.selectOption('#fuStatus', 'AMETOA AHADI');
  await page.fill('#fuDate', TODAY);
  await page.fill('#fuComment', 'Atalipa Ijumaa');
  await page.click('#fuSave');
  await page.waitForFunction(() => getComputedStyle(document.getElementById('drawerBg')).display === 'none');
  const toast = await toastText(page);
  const c = db._dump('followup_comments');
  check('4 saving says so and closes the card', /Saved/.test(toast) && !/Imehifadhiwa/.test(toast), JSON.stringify(toast));
  check('4 the follow-up is kept under the loan\'s REF, the customer\'s docket, the loan\'s team and the signed-in person', c.length === 1 && c[0].ref === '40771' && c[0].docket_key === '4077' && c[0].team === 'TEAM UNO' && c[0].created_by === 'THE ADMIN' && c[0].comment === 'Atalipa Ijumaa', JSON.stringify(c));
  await page.waitForFunction(() => /ASHA APPROVED/.test(document.getElementById('view').textContent));
  await page.waitForTimeout(300);
  await openCard(page, 'ASHA APPROVED');
  await page.waitForFunction(() => /Atalipa Ijumaa/.test(document.getElementById('hist').textContent));
  const h = await page.evaluate(() => document.getElementById('hist').textContent.replace(/\s+/g, ' '));
  check('4 opened again, the card shows the follow-up with its status', /Atalipa Ijumaa/.test(h) && /AMETOA AHADI/.test(h) && /THE ADMIN/.test(h), h);
  await SHOT(page, 'apps-approved-card-after');
  await close(page);
});

await section('6', async () => {
  await page.evaluate(() => go('dashboard', {}));
  await page.waitForTimeout(500);
  await goApps(page);
  const r = await rows(page);
  check('6 back on the tab (the kept screen) the Approved rows are still tappable', r.length === 4 && r.every(x => x.tap), JSON.stringify(r.map(x => x.tap)));
  const before = asked('appCard');
  await openCard(page, 'ASHA APPROVED');
  check('6 and a tap still opens the card', asked('appCard') === before + 1 && /REF 40771/.test(await drawerText(page)));
  await close(page);
});

await section('7', async () => {
  await tapRow(page, 'FATUMA NOREF');
  await page.waitForTimeout(500);
  const t = await toastText(page);
  check('7 an application with no REF says why, and nothing opens', /no REF/.test(t) && !(await drawerOpen(page)), JSON.stringify(t));
  const row = db._dump('loans').find(x => x.id === 'L5');
  row.stage = 'disbursed';                 // moved on since the list was drawn
  await tapRow(page, 'ELIA NONUMBER');
  await page.waitForTimeout(500);
  const t2 = await toastText(page);
  check('7 one that moved on since the list was drawn is refused in words, and nothing opens', /Only an approved application/.test(t2) && !(await drawerOpen(page)), JSON.stringify(t2));
  row.stage = 'approved';
  await page.context().close();
});

await section('5', async () => {
  page = await open(CLERK);
  const r = await rows(page);
  const all = r.map(x => x.text).join(' | ');
  check('5 a one-team clerk is given that team\'s loans only', r.length === 3 && /ASHA APPROVED/.test(all) && !/DAUDI OTHERTEAM/.test(all), all);
  const refused = await page.evaluate(() => srv('appCard', { id: 'L4' }).then(d => 'given ' + JSON.stringify(d), e => String(e.message || e)));
  check('5 a hand-made ask for another team\'s card is refused', /not found/.test(refused), refused);
  await openCard(page, 'ELIA NONUMBER');
  const t = await drawerText(page);
  check('5 a guarantor with a name and no number is named, with no call link for them', /Guarantor\s*Mdhamini Mfano/.test(t) && (await page.evaluate(() => document.querySelectorAll('#drawer a[href^="tel:"]').length)) === 1, t.slice(0, 300));
  check('5 a REF made from the docket and track', /REF 41002/.test(t), t.slice(0, 120));
  await page.context().close();
});

await section('8', async () => {
  page = await open(ADMIN, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
    userAgent: 'Mozilla/5.0 (Linux; Android 10; TECNO) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36' });
  await openCard(page, 'ASHA APPROVED');
  await page.waitForTimeout(400);
  const g = await page.evaluate(() => ({ sms: [...document.querySelectorAll('#drawer a[href^="sms:"]')].map(a => a.getAttribute('href').slice(0, 60)),
    gsms: (document.getElementById('gsmsBox') || {}).textContent || '', wide: document.getElementById('drawer').scrollWidth - document.getElementById('drawer').clientWidth,
    page: document.documentElement.scrollWidth - window.innerWidth }));
  check('8 the payment-steps message is there, to the customer\'s number', g.sms.length === 1 && /sms:\+255700111222/.test(g.sms[0]), JSON.stringify(g.sms));
  check('8 no guarantor reminder: there are no arrears to say', g.gsms.trim() === '', JSON.stringify(g.gsms));
  check('8 nothing is wider than the screen', g.wide <= 1 && g.page <= 1, JSON.stringify([g.wide, g.page]));
  await SHOT(page, 'apps-approved-card-phone');
  await page.context().close();
});

await section('9', async () => {
  /* The screen's own picker offers no mixed list (see the note below); an unknown stage asked for through the tab's own arguments gives every stage, which proves that the rule is per row. */
  page = await open(ADMIN);
  await goApps(page, { stage: 'every' });
  const r = await rows(page);
  check('9 in a list of every stage only the Approved rows are tappable', r.length === 6 && r.filter(x => x.tap).length === 4 && r.every(x => x.tap === (x.stage === 'approved')), JSON.stringify(r.map(x => [x.tap, x.stage])));
  await goApps(page);
  await page.selectOption('#view select[data-arg="stage"]', '');
  await page.waitForTimeout(600);
  const after = await rows(page);
  notes.push('choosing "All stages" in the picker shows ' + after.length + ' rows and the picker reads "' + (await page.evaluate(() => document.querySelector('#view select[data-arg="stage"]').value)) + '"');
  await page.context().close();
});

check('10 no page error', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close(); srv.close(); console.warn = warn;
if (process.env.VERBOSE) for (const o of ok) console.log('ok    ' + o);
for (const n of notes) console.log('note  ' + n);
for (const f of fail) console.log('FAIL  ' + f);
console.log(`${ok.length} passed, ${fail.length} failed`);
process.exit(fail.length ? 1 : 0);
