/* THE SALARY-ADVANCE AMOUNTS, SET FOR EACH ROLE (handbook Part 206). The REAL public/app.html and public/mod/advance.js in a real browser, talking to the
   REAL portalApi over the repository's own fake database: the card on the Advance report, and the request screen that offers what the card saved.

     "Viwango vya advance / Advance amounts / Should be per role so I choose role then set update" -- the owner, 9 Dec 2026

   What it proves:

     1. Finance opens the Advance report: the card has a role box (the general list first, then every role of Roles & access, a role that has its
        own list marked), it opens on the general list, and Update waits for a change;
     2. choose a role that has no list: the card shows the general amounts as the starting point and says so; set the amounts (change one, remove one,
        add one), press Update: ONE save goes out with the role, the database holds that role's list, the general list is untouched, and the card comes
        back on the same role, now with its own list and a way back to the general list;
     3. a second role is given its list beside the first;
     4. a draft that was not saved is asked about before another role is shown: No keeps the role and the draft, Yes shows the other role;
     5. a table repaint (the search box, a sort) keeps the chosen role and the draft;
     6. the general list is still changed as before (no role chosen), and a role that uses it follows;
     7. "Use the general list" asks first, takes the role's own list off, and the card says the role uses the general list again;
     8. a role that left Roles & access between the report and the press is refused by the server: NOT saved, the reason, the draft kept;
     9. THE REQUEST SCREEN: a field officer is offered the field officers' amounts (and told so), files a request for one of them, and the database holds
        it; a manager, whose role has no list, is offered the general list and no note; an admin is offered the amounts of the picked name's own role;
    10. a holder of the report who may not change the lists reads the general list and the roles' own lists as text, with nothing to press;
    11. at a phone's width (390 and 360 pixels) the card fits the screen and the role box shows its longest label whole; and no page error in any pass;
    12. A ROLE'S NAME IS TEXT: a role whose name holds markup is drawn as its letters in the role box, in the line under it and in a reader's list, and
        no element is made from it; and after a role is chosen the role box still has the keyboard (the card is drawn again under it).

   Lives OUTSIDE test/ on purpose (it needs a browser). To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-advance-amounts-roles.mjs

   CHROME overrides the browser path; APP_FILE and MOD_DIR run it against another copy of the page and of the modules; SHOTS=<dir> saves pictures.
   FAIL_FAST=1 stops at the FIRST failed point and names it: for a run of deliberate breaks, where a broken page otherwise waits out every step that
   depends on the broken one (minutes for each break). Exit code 0 = everything passed. */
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
const APP = fs.readFileSync(process.env.APP_FILE || path.join(ROOT, 'public/app.html'), 'utf8');
const MOD_DIR = process.env.MOD_DIR || path.join(ROOT, 'public/mod');

const DAR = 'DAR EAST';
const ASHA = 'AAA/001/2026', MUSA = 'MMM/002/2026', BARAKA = 'BBB/005/2026';
const tables = () => ({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'ADVANCE_AMOUNTS', value: '60000, 90000' }],
  teams: [{ team: 'KONGOWE', zone: DAR, team_code: 'KON 123', branch: null, opm: null, recovery: null, gmo: null, manager: null, credit: null, expected: null, bike: null }],
  roles: [{ role: 'FIELD OFFICER', tabs: ['advreq'] }, { role: 'MANAGER', tabs: ['advreq'] }, { role: 'GMO', tabs: ['advreq', 'advappr', 'advrep'] },
    { role: 'MANAGEMENT', tabs: ['advrep', 'advfinal'] }, { role: 'TEMP ROLE', tabs: [] }, { role: 'CUSTOMER SERVICE', tabs: ['advreq'] }],
  access_codes: [{ code: 'MG1', name: 'MUSA MANAGER', role: 'MANAGER', teams: ['KONGOWE'], tabs: [] }],
  staff_registry: [
    { id: ASHA, name: 'ASHA ALI', role: 'Field Officer - KONGOWE', zone: DAR, status: 'Active', bank: 'CRDB', account: '0150123456789' },
    { id: MUSA, name: 'MUSA MANAGER', role: 'Manager - KONGOWE', zone: DAR, status: 'Active' },
    { id: BARAKA, name: 'BARAKA BAKARI', role: 'Field Officer - KONGOWE', zone: DAR, status: 'Active' },
  ],
  call_agents: [], advance_requests: [], leave_requests: [], audit_log: [],
  // WHO IS ASKING (handbook Part 332: nobody picks their own name on the request screen): the field officer of step 9a asks from the handset HOPE Calls registered
  // under their Staff ID, and the manager's code is given its own Staff ID where step 9 begins.
  call_users: [{ user_id: 'H1', name: 'HANDSET 1', team: 'KONGOWE', role: 'OFFICER', is_leader: false, device_id: 'dev-fo-1', staff_id: 'AAA/001/2026', active: true }],
});
const USERS = {
  FIN: { code: 'FIN', name: 'THE FINANCE MANAGER', role: 'MANAGEMENT', teams: null, tabs: ['advrep', 'advfinal'] },
  ADM: { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'advreq', 'advrep', 'advfinal'], allTabs: true },
  GD: { code: 'GD', name: 'GMO D', role: 'GMO', teams: ['KONGOWE'], tabs: ['advreq', 'advappr', 'advrep'] },
  'KON 123': { code: 'KON 123', name: 'KONGOWE · F.O', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['advreq'], teamCode: true },
  MG1: { code: 'MG1', name: 'MUSA MANAGER', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['advreq'] },
  // the second read (handbook Part 206, addendum 1): a person who can open Settings, whose role is not spelt ADMIN and who holds no Finance tab; and a view-only auditor
  PD: { code: 'PD', name: 'THE PMO DATA', role: 'PMO DATA', teams: null, tabs: ['settings', 'advreq', 'advrep'] },
  AU: { code: 'AU', name: 'THE AUDITOR', role: 'AUDITOR', teams: null, tabs: ['settings', 'audit', 'advrep', 'advfinal'], readOnly: true },
};
let db = fakeDb(tables());
const SENT = [];                       // every write the page sent: [fn, args]
const REAL = new Set(['advReport', 'advRequestPage', 'advRequest', 'advAmountsSave', 'advAmountsRoleClear', 'advFinalize', 'advReopen']);
const WRITES = new Set(['advRequest', 'advAmountsSave', 'advAmountsRoleClear', 'advFinalize', 'advReopen']);
/* A WRITE HELD ON ITS WAY (the second read): HOLD names a function and a promise; the stand-in server waits for the promise before it answers that function, so the
   check can look at the page while a save is on its way, as a slow connection would leave it. */
let HOLD = null;
const setting = key => { const r = db._dump('settings').find(x => x.key === key); return r ? r.value : undefined; };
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
      const { code, fn, args } = JSON.parse(b || '{}');
      const user = USERS[code];
      let out;
      try {
        if (WRITES.has(fn)) SENT.push([fn, args || {}]);
        if (HOLD && HOLD.fn === fn) await HOLD.gate;
        out = REAL.has(fn) && user ? await portalApi(db, user, fn, args || {}) : { rows: [] };
      } catch (e) { res.writeHead(e.status || 500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: String((e && e.message) || e) })); return; }
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, ...out, workspace: 'hopepmo' }));
    });
    return;
  }
  res.writeHead(404); res.end('');
});
await new Promise(r => srv.listen(0, r));
const base = 'http://127.0.0.1:' + srv.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [];
const FAIL_FAST = !!process.env.FAIL_FAST;
const failed = s => { fail.push(s); if (FAIL_FAST) { console.log('FAIL ' + s); console.log('\n1 FAILED (FAIL_FAST: stopped at the first failed point)'); process.exit(1); } };
const check = (name, cond, extra) => { const s = name + (extra ? ' -- ' + extra : ''); if (cond) ok.push(s); else failed(s); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const BENIGN = /favicon|status of 404|status of 400|status of 403|ERR_FAILED|brand/;   // 400: this check's own refusal (step 8)
const UI = { presentSeconds: 3600, refreshSeconds: 6000, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 };

async function open(code, viewport, dev) {
  const who = USERS[code];
  const page = await browser.newPage({ viewport: viewport || { width: 1366, height: 860 } });
  if (dev) await page.addInitScript(id => { try { localStorage.setItem('hcDev', id); } catch (e) { /* no storage */ } }, dev);   // the handset id HOPE Calls left in this browser
  page.setDefaultTimeout(6000);          // a wait that never comes is a failed point, not a 30-second stop
  const errs = [], dialogs = [];
  const st = { accept: true };
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => { dialogs.push(d.message()); return st.accept ? d.accept() : d.dismiss(); });
  await page.goto(base + '/');
  await page.evaluate(({ w, ui }) => { S.code = w.code; start({ name: w.name, role: w.role, teams: w.teams || [], teamCount: (w.teams || []).length, tabs: w.tabs, ui }); }, { w: who, ui: UI });
  await page.waitForTimeout(400);
  return { page, errs, dialogs, st };
}
const toastText = page => page.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
const waitToast = (page, re) => page.waitForFunction(src => new RegExp(src).test((document.getElementById('toast') || {}).textContent || ''), re.source, { timeout: 6000 }).catch(() => {});
const boxes = page => page.$$eval('#advAmtCard [data-advamt-i]', els => els.map(e => e.value));
const roleBox = page => page.$eval('#advAmtRole', s => ({ value: s.value, options: [...s.options].map(o => ({ value: o.value, text: o.textContent, selected: o.selected })) })).catch(() => null);
const saveOff = page => page.$eval('#advAmtSave', b => b.disabled).catch(() => null);
const cardText = page => page.$eval('#advAmtCard', el => el.textContent).catch(() => '');
const hasClear = async page => (await page.$('#advAmtCard [data-advamt-clear]')) !== null;
const section = async (name, fn) => { try { await fn(); } catch (e) { failed(name + ' -- could not finish: ' + String((e && e.message) || e).split('\n')[0].slice(0, 160)); } };
const shot = async (page, sel, name) => { if (SHOTS) { const el = await page.$(sel); if (el) await el.screenshot({ path: path.join(SHOTS, name + '.png') }); } };

/* ----------------------------------------------------- FINANCE, ON THE REPORT ----------------------------------------------------- */
async function finance(viewport, L) {
  db = fakeDb(tables()); SENT.length = 0;
  const { page, errs, dialogs, st } = await open('FIN', viewport);
  await page.evaluate(() => go('advrep'));
  await page.waitForSelector('#advAmtCard', { timeout: 8000 });
  await page.waitForTimeout(300);

  await section(L + ': 1. the card as it opens', async () => {
    const box = await page.$eval('#advAmtCard', el => { const r = el.getBoundingClientRect(); return { right: r.right, left: r.left, vw: window.innerWidth }; });
    check(L + ': the card fits the screen width', box.right <= box.vw + 1 && box.left >= -1, JSON.stringify(box));
    const sel = await page.$eval('#advAmtRole', el => { const r = el.getBoundingClientRect(); return { right: r.right, vw: window.innerWidth, h: r.height }; });
    check(L + ': the role box fits the screen width', sel.right <= sel.vw + 1, JSON.stringify(sel));
    const rb = await roleBox(page);
    check(L + ': the role box lists the general list first, then every role of Roles & access', rb && same(rb.options.map(o => o.value), ['', 'ADMIN', 'CUSTOMER SERVICE', 'FIELD OFFICER', 'GMO', 'MANAGEMENT', 'MANAGER', 'TEMP ROLE']), JSON.stringify(rb && rb.options.map(o => o.value)));
    check(L + ': it opens on the general list', rb && rb.value === '' && rb.options[0].text === 'Orodha ya jumla / General list', rb && rb.options[0].text);
    check(L + ': no role is marked as having its own list, at first', rb && rb.options.slice(1).every(o => o.text === o.value), JSON.stringify(rb && rb.options.map(o => o.text)));
    check(L + ': the boxes hold the general list, and Update waits for a change', same(await boxes(page), ['60000', '90000']) && (await saveOff(page)) === true, JSON.stringify(await boxes(page)));
    check(L + ': the button says Update', /Sasisha \/ Update/.test(await page.$eval('#advAmtSave', b => b.textContent)));
    check(L + ': the general list cannot be taken off', !(await hasClear(page)));
    await shot(page, '#advAmtCard', L.replace(/\s+/g, '-') + '-1-general');
  });

  await section(L + ': 2. choose a role, set its amounts, Update', async () => {
    await page.selectOption('#advAmtRole', 'MANAGER');
    await page.waitForTimeout(150);
    const t = await cardText(page);
    check(L + ': the role box still has the keyboard after the card was drawn again', (await page.evaluate(() => (document.activeElement || {}).id)) === 'advAmtRole');
    check(L + ': a role with no list shows the general amounts as the starting point, and says so', same(await boxes(page), ['60000', '90000']) && /Role MANAGER has no list of its own: it uses the general list/.test(t), t.slice(0, 200));
    check(L + ': Update still waits for a change, and there is nothing to take off', (await saveOff(page)) === true && !(await hasClear(page)));
    await page.fill('[data-advamt-i="0"]', '100000');
    check(L + ': changing a box turns Update on', (await saveOff(page)) === false);
    await page.click('[data-advamt-del="1"]');
    await page.fill('#advAmtNew', '300000');
    await page.click('[data-advamt-add]');
    check(L + ': the draft is 100,000 and 300,000', same(await boxes(page), ['100000', '300000']), JSON.stringify(await boxes(page)));
    await page.click('#advAmtSave');
    await waitToast(page, /Saved \(MANAGER\)/);
    await page.waitForTimeout(500);
    const saves = SENT.filter(s => s[0] === 'advAmountsSave');
    check(L + ': ONE save goes out, with the role and the list', saves.length === 1 && same(saves[0][1], { role: 'MANAGER', amounts: ['100000', '300000'] }), JSON.stringify(saves));
    check(L + ': the database holds the manager\'s own list', setting('ADVANCE_AMOUNTS_BY_ROLE') === '{"MANAGER":[100000,300000]}', String(setting('ADVANCE_AMOUNTS_BY_ROLE')));
    check(L + ': and the general list is untouched', setting('ADVANCE_AMOUNTS') === '60000, 90000', String(setting('ADVANCE_AMOUNTS')));
    check(L + ': the toast names the role and the amounts', /Saved \(MANAGER\): 100,000, 300,000\./.test(await toastText(page)), await toastText(page));
    const rb = await roleBox(page);
    check(L + ': the card comes back on the same role', rb && rb.value === 'MANAGER', rb && rb.value);
    check(L + ': the role box now marks the manager as having its own list', rb && rb.options.find(o => o.value === 'MANAGER').text === 'MANAGER · yake / own', rb && rb.options.find(o => o.value === 'MANAGER').text);
    check(L + ': the boxes hold the saved list, Update is off, and the list can be taken off again', same(await boxes(page), ['100000', '300000']) && (await saveOff(page)) === true && (await hasClear(page)));
    check(L + ': the card says the role has a list of its own', /Role MANAGER has a list of its own/.test(await cardText(page)));
    await shot(page, '#advAmtCard', L.replace(/\s+/g, '-') + '-2-manager-own');
  });

  await section(L + ': 3. a second role beside the first', async () => {
    await page.selectOption('#advAmtRole', 'FIELD OFFICER');
    await page.waitForTimeout(150);
    await page.fill('[data-advamt-i="0"]', '30000');
    await page.fill('[data-advamt-i="1"]', '45000');
    await page.click('#advAmtSave');
    await waitToast(page, /Saved \(FIELD OFFICER\)/);
    await page.waitForTimeout(500);
    check(L + ': both roles have their lists in the database', setting('ADVANCE_AMOUNTS_BY_ROLE') === '{"FIELD OFFICER":[30000,45000],"MANAGER":[100000,300000]}', String(setting('ADVANCE_AMOUNTS_BY_ROLE')));
    const rb = await roleBox(page);
    check(L + ': the card stays on the field officers, and both roles are marked as having their own list', rb && rb.value === 'FIELD OFFICER'
      && ['FIELD OFFICER', 'MANAGER'].every(r => rb.options.find(o => o.value === r).text === r + ' · yake / own') && rb.options.find(o => o.value === 'GMO').text === 'GMO');
    // THE LONGEST LABEL FITS THE BOX (a phone's box cuts a long one): the widest text the box can show, measured in the box's own font, against the room inside it
    await page.selectOption('#advAmtRole', 'CUSTOMER SERVICE');
    await page.waitForTimeout(150);
    await page.fill('[data-advamt-i="0"]', '20000');
    await page.click('#advAmtSave');
    await waitToast(page, /Saved \(CUSTOMER SERVICE\)/);
    await page.waitForTimeout(500);
    const fit = await page.$eval('#advAmtRole', el => {
      const cs = getComputedStyle(el), ctx = document.createElement('canvas').getContext('2d');
      ctx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      const widest = Math.max(...[...el.options].map(o => ctx.measureText(o.textContent).width));
      const room = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 22;      // 22: the arrow at the box's end
      return { widest: Math.round(widest), room: Math.round(room), longest: [...el.options].map(o => o.textContent).sort((a, b) => b.length - a.length)[0] };
    });
    check(L + ': the longest label of the role box fits the box', fit.widest <= fit.room, JSON.stringify(fit));
    await page.selectOption('#advAmtRole', 'FIELD OFFICER');
    await page.waitForTimeout(150);
  });

  await section(L + ': 4. an unsaved draft is asked about before another role is shown', async () => {
    await page.fill('[data-advamt-i="1"]', '50000');
    dialogs.length = 0; st.accept = false;
    await page.selectOption('#advAmtRole', 'GMO');
    await page.waitForTimeout(200);
    const rb = await roleBox(page);
    check(L + ': the person is asked', dialogs.length === 1 && /have not saved will be lost/.test(dialogs[0]), JSON.stringify(dialogs));
    check(L + ': No keeps the role, the box and the draft', rb && rb.value === 'FIELD OFFICER' && same(await boxes(page), ['30000', '50000']) && (await saveOff(page)) === false, JSON.stringify([rb && rb.value, await boxes(page)]));
    st.accept = true;
    await page.selectOption('#advAmtRole', 'GMO');
    await page.waitForTimeout(200);
    check(L + ': Yes shows the other role\'s list, and the draft is gone', (await roleBox(page)).value === 'GMO' && same(await boxes(page), ['60000', '90000']) && (await saveOff(page)) === true, JSON.stringify(await boxes(page)));
    await page.selectOption('#advAmtRole', 'FIELD OFFICER');
    await page.waitForTimeout(200);
    check(L + ': the field officers\' saved list was not changed by the draft', same(await boxes(page), ['30000', '45000']) && dialogs.length === 2, JSON.stringify([await boxes(page), dialogs.length]));
  });

  await section(L + ': 5. a table repaint keeps the chosen role and the draft', async () => {
    await page.fill('[data-advamt-i="0"]', '35000');
    await page.evaluate(() => paint(true));
    await page.waitForTimeout(250);
    const rb = await roleBox(page);
    check(L + ': the role and the typed amount survive the repaint, and Update stays on', rb && rb.value === 'FIELD OFFICER' && same(await boxes(page), ['35000', '45000']) && (await saveOff(page)) === false, JSON.stringify([rb && rb.value, await boxes(page)]));
    // the role box still works after the repaint (its change is wired again)
    st.accept = true;
    await page.click('[data-advamt-undo]');
    await page.selectOption('#advAmtRole', 'MANAGER');
    await page.waitForTimeout(200);
    check(L + ': after the repaint the role box still changes the list', same(await boxes(page), ['100000', '300000']), JSON.stringify(await boxes(page)));
  });

  await section(L + ': 6. the general list is changed as before, and a role that uses it follows', async () => {
    await page.selectOption('#advAmtRole', '');
    await page.waitForTimeout(150);
    await page.fill('[data-advamt-i="0"]', '70000');
    await page.click('#advAmtSave');
    await waitToast(page, /Saved \(orodha ya jumla/);
    await page.waitForTimeout(500);
    const last = SENT.filter(s => s[0] === 'advAmountsSave').pop();
    check(L + ': the general save names no role', same(last[1], { role: '', amounts: ['70000', '90000'] }), JSON.stringify(last));
    check(L + ': the general list is written, and the roles\' lists are not touched', setting('ADVANCE_AMOUNTS') === '70000, 90000'
      && setting('ADVANCE_AMOUNTS_BY_ROLE') === '{"CUSTOMER SERVICE":[20000,90000],"FIELD OFFICER":[30000,45000],"MANAGER":[100000,300000]}', String(setting('ADVANCE_AMOUNTS')));
    await page.selectOption('#advAmtRole', 'GMO');
    await page.waitForTimeout(150);
    check(L + ': a role with no list of its own shows the new general list', same(await boxes(page), ['70000', '90000']), JSON.stringify(await boxes(page)));
  });

  await section(L + ': 7. a role goes back to the general list', async () => {
    await page.selectOption('#advAmtRole', 'MANAGER');
    await page.waitForTimeout(150);
    dialogs.length = 0; st.accept = false;
    await page.click('#advAmtCard [data-advamt-clear]');
    await page.waitForTimeout(250);
    check(L + ': it asks first, and No takes nothing off', dialogs.length === 1 && /Remove the list of role MANAGER\?/.test(dialogs[0]) && !SENT.some(s => s[0] === 'advAmountsRoleClear'), JSON.stringify(dialogs));
    st.accept = true;
    await page.click('#advAmtCard [data-advamt-clear]');
    await waitToast(page, /MANAGER now uses the general list/);
    await page.waitForTimeout(500);
    const clears = SENT.filter(s => s[0] === 'advAmountsRoleClear');
    check(L + ': ONE request, naming the role', clears.length === 1 && same(clears[0][1], { role: 'MANAGER' }), JSON.stringify(clears));
    check(L + ': the manager\'s list is gone from the database, the others stay', setting('ADVANCE_AMOUNTS_BY_ROLE') === '{"CUSTOMER SERVICE":[20000,90000],"FIELD OFFICER":[30000,45000]}', String(setting('ADVANCE_AMOUNTS_BY_ROLE')));
    const rb = await roleBox(page);
    check(L + ': the card stays on the manager, now showing the general list and saying so', rb && rb.value === 'MANAGER' && same(await boxes(page), ['70000', '90000'])
      && /Role MANAGER has no list of its own/.test(await cardText(page)) && !(await hasClear(page)), JSON.stringify(await boxes(page)));
    check(L + ': the role box no longer marks the manager', rb && rb.options.find(o => o.value === 'MANAGER').text === 'MANAGER', rb && rb.options.find(o => o.value === 'MANAGER').text);
  });

  await section(L + ': 8. the server refuses a role that left Roles & access', async () => {
    await page.selectOption('#advAmtRole', 'TEMP ROLE');
    await page.waitForTimeout(150);
    await page.fill('[data-advamt-i="0"]', '80000');
    const roles = db._dump('roles'); roles.splice(roles.findIndex(r => r.role === 'TEMP ROLE'), 1);      // the role is deleted while the card is open
    await page.click('#advAmtSave');
    await waitToast(page, /NOT saved/);
    await page.waitForTimeout(250);
    const t = await toastText(page);
    check(L + ': a refused save says NOT saved, and the server\'s reason', /NOT saved/.test(t) && /is not on Roles & access/.test(t), t);
    check(L + ': the draft is still on the card, and Update is on again', same(await boxes(page), ['80000', '90000']) && (await saveOff(page)) === false, JSON.stringify(await boxes(page)));
    check(L + ': nothing was written for that role', !/TEMP ROLE/.test(String(setting('ADVANCE_AMOUNTS_BY_ROLE'))));
  });
  check(L + ': no script error', errs.length === 0, errs.join(' | '));
  await page.close();
}

/* ----------------------------------------------------- THE REQUEST SCREEN ----------------------------------------------------- */
async function requests() {
  // what Finance left: the general list 70,000 and 90,000; the field officers' own list 30,000 and 45,000; the manager on the general list
  db = fakeDb(tables());
  db._dump('settings').find(r => r.key === 'ADVANCE_AMOUNTS').value = '70000, 90000';
  db._dump('settings').push({ key: 'ADVANCE_AMOUNTS_BY_ROLE', value: '{"FIELD OFFICER":[30000,45000]}' });
  db._dump('access_codes').find(c => c.code === 'MG1').staff_id = db._dump('staff_registry')[1].id;   // the manager's code carries its own Staff ID, as a real one does
  SENT.length = 0;
  const amountsOf = page => page.$$eval('#advAmount option', os => os.map(o => o.value));
  const noteOf = page => page.$eval('#advAmountNote', el => el.textContent).catch(() => null);
  const pick = async (page, id) => { await page.selectOption('select[data-arg="staffId"]', id); await page.waitForSelector('#advAmount', { timeout: 6000 }); await page.waitForTimeout(200); };

  await section('9a. a field officer', async () => {
    const { page, errs, dialogs } = await open('KON 123', null, 'dev-fo-1');
    await page.evaluate(() => go('advreq'));
    await page.waitForSelector('#advAmount', { timeout: 8000 });
    await page.waitForTimeout(200);
    check('field officer: nobody picks a name: the handset HOPE Calls registered says who asks', (await page.$('select[data-arg="staffId"]')) === null && (await page.$eval('#advProfile', el => el.textContent)).includes('AAA/001/2026'));
    check('field officer: the amounts on offer are the field officers\' own list', same(await amountsOf(page), ['30000', '45000']), JSON.stringify(await amountsOf(page)));
    check('field officer: the screen says whose amounts they are', /The amounts set for role FIELD OFFICER\./.test(String(await noteOf(page))), String(await noteOf(page)));
    await shot(page, '.card', 'request-field-officer');
    await page.selectOption('#advAmount', '45000');
    await page.click('#advSubmit');
    await waitToast(page, /Advance request submitted/);
    await page.waitForTimeout(400);
    const reqs = db._dump('advance_requests');
    check('field officer: the request is filed for the amount picked', reqs.length === 1 && Number(reqs[0].amount) === 45000 && reqs[0].staff_id === ASHA, JSON.stringify(reqs.map(r => [r.staff_id, r.amount])));
    check('field officer: the person was asked to confirm the amount', dialogs.some(d => /TZS 45,000/.test(d)), JSON.stringify(dialogs));
    check('field officer: no script error', errs.length === 0, errs.join(' | '));
    await page.close();
  });
  await section('9b. a manager, whose role has no list', async () => {
    const { page, errs } = await open('MG1');
    await page.evaluate(() => go('advreq'));
    await page.waitForSelector('#advAmount', { timeout: 8000 });
    await page.waitForTimeout(200);
    check('manager: nobody picks a name: the code\'s own Staff ID says who asks', (await page.$('select[data-arg="staffId"]')) === null && (await page.$eval('#advProfile', el => el.textContent)).includes('MMM/002/2026'));
    check('manager: the amounts on offer are the general list', same(await amountsOf(page), ['70000', '90000']), JSON.stringify(await amountsOf(page)));
    check('manager: no note is drawn for the general list', (await noteOf(page)) === null, String(await noteOf(page)));
    check('manager: no script error', errs.length === 0, errs.join(' | '));
    await page.close();
  });
  await section('9c. an admin, who is offered every name', async () => {
    const { page, errs } = await open('ADM');
    await page.evaluate(() => go('advreq'));
    await page.waitForSelector('select[data-arg="staffId"]', { timeout: 8000 });
    await pick(page, MUSA);
    check('admin: a manager\'s name is offered the general list, and the screen says so', same(await amountsOf(page), ['70000', '90000']) && /The general list: this name's role has no list of its own\./.test(String(await noteOf(page))), String(await noteOf(page)));
    // a field officer who has not asked this month (ASHA's request of step 9a is filed: her name shows the month's notice and no amount box, as it should)
    await pick(page, BARAKA);
    check('admin: a field officer\'s name is offered the field officers\' list', same(await amountsOf(page), ['30000', '45000']) && /The amounts set for role FIELD OFFICER\./.test(String(await noteOf(page))),
      JSON.stringify([await amountsOf(page), await noteOf(page)]));
    // a name whose request for this month is already filed: the month's notice, and no amount to pick
    await page.selectOption('select[data-arg="staffId"]', ASHA);
    await page.waitForFunction(() => /already sent/.test(document.body.textContent || ''), null, { timeout: 6000 }).catch(() => {});
    check('admin: a name that already asked this month is shown the notice and no amount box', (await page.$('#advAmount')) === null && /A request for this month was already sent/.test(await page.evaluate(() => document.body.textContent)));
    check('admin: no script error', errs.length === 0, errs.join(' | '));
    await page.close();
  });
}

/* ----------------------------------------------------- A READER OF THE REPORT ----------------------------------------------------- */
async function reader() {
  db = fakeDb(tables());
  db._dump('settings').push({ key: 'ADVANCE_AMOUNTS_BY_ROLE', value: '{"FIELD OFFICER":[30000,45000]}' });
  await section('10. a holder of the report who may not change the lists', async () => {
    const { page, errs } = await open('GD');
    await page.evaluate(() => go('advrep'));
    await page.waitForSelector('#advAmtCard', { timeout: 8000 });
    await page.waitForTimeout(300);
    check('reader: no role box, no amount box, no button', (await page.$('#advAmtCard select')) === null && (await page.$('#advAmtCard input')) === null && (await page.$('#advAmtCard button')) === null);
    const t = await cardText(page);
    check('reader: the general list is shown in shillings', /General list\s*TZS 60,000, TZS 90,000/.test(t), t.slice(0, 260));
    check('reader: a role that has its own list is shown with it', /FIELD OFFICER\s*TZS 30,000, TZS 45,000/.test(t), t.slice(0, 260));
    check('reader: a role that uses the general list is not listed again', !/MANAGER\s*TZS/.test(t));
    check('reader: the card says who changes the amounts', /Only Finance or an admin changes these amounts/.test(t));
    await shot(page, '#advAmtCard', 'reader');
    check('reader: no script error', errs.length === 0, errs.join(' | '));
    await page.close();
  });
}

/* ----------------------------------------------------- A ROLE'S NAME IS TEXT ----------------------------------------------------- */
async function markup() {
  const ROLE = 'X<I>Y';                                   // as Roles & access would hold it: upper-cased
  const fresh = () => { db = fakeDb(tables()); db._dump('roles').push({ role: 'x<i>y', tabs: [] }); db._dump('settings').push({ key: 'ADVANCE_AMOUNTS_BY_ROLE', value: JSON.stringify({ [ROLE]: [40000] }) }); };
  const made = page => page.$$eval('#advAmtCard i', els => els.length);
  await section('12a. the finance manager and a role whose name holds markup', async () => {
    fresh();
    const { page, errs } = await open('FIN');
    await page.evaluate(() => go('advrep'));
    await page.waitForSelector('#advAmtCard', { timeout: 8000 });
    await page.waitForTimeout(300);
    const rb = await roleBox(page);
    const opt = rb && rb.options.find(o => o.value === ROLE);
    check('markup: the role is offered under its own letters, marked as having its own list', !!opt && opt.text === ROLE + ' \u00b7 yake / own', JSON.stringify(opt));
    check('markup: no element is made from the name in the role box', (await made(page)) === 0);
    await page.selectOption('#advAmtRole', ROLE);
    await page.waitForTimeout(150);
    const t = await cardText(page);
    check('markup: the line under the box names the role letter for letter', t.includes('Role ' + ROLE + ' has a list of its own') && same(await boxes(page), ['40000']), t.slice(0, 200));
    check('markup: no element is made from the name in that line', (await made(page)) === 0);
    check('markup: no script error', errs.length === 0, errs.join(' | '));
    await page.close();
  });
  await section('12b. a reader and a role whose name holds markup', async () => {
    fresh();
    const { page, errs } = await open('GD');
    await page.evaluate(() => go('advrep'));
    await page.waitForSelector('#advAmtCard', { timeout: 8000 });
    await page.waitForTimeout(300);
    const t = await cardText(page);
    // (a role that is neither ADMIN nor FIELD OFFICER: a reader's roles come from Roles & access, not from the two names every book has)
    check('markup: a reader is shown the role letter for letter, with its list', t.includes(ROLE) && /TZS 40,000/.test(t), t.slice(0, 260));
    check('markup: no element is made from the name in a reader\'s list', (await made(page)) === 0);
    check('markup: no script error for the reader', errs.length === 0, errs.join(' | '));
    await page.close();
  });
}

/* ----------------------------------------------------- THE SECOND READ (handbook Part 206, addendum 1) ----------------------------------------------------- */
async function secondRead(viewport, L) {
  const withRoles = json => { db = fakeDb(tables()); db._dump('settings').push({ key: 'ADVANCE_AMOUNTS_BY_ROLE', value: json }); SENT.length = 0; };
  const controls = page => page.$$eval('#advAmtCard select, #advAmtCard input, #advAmtCard button', els => els.map(e => ({ tag: e.tagName, id: e.id || '', off: !!e.disabled })));

  await section(L + ': 13. while a save is on its way the card is locked', async () => {
    withRoles('{"MANAGER":[100000,300000]}');
    const { page, errs, dialogs } = await open('FIN', viewport);
    await page.evaluate(() => go('advrep'));
    await page.waitForSelector('#advAmtCard', { timeout: 8000 });
    await page.waitForTimeout(300);
    await page.selectOption('#advAmtRole', 'MANAGER');
    await page.waitForTimeout(150);
    await page.fill('[data-advamt-i="1"]', '350000');
    let release; HOLD = { fn: 'advAmountsSave', gate: new Promise(r => { release = r; }) };
    await page.click('#advAmtSave');
    await page.waitForSelector('#advAmtBusy', { timeout: 4000 });
    const c1 = await controls(page);
    check(L + ': every box and button of the card is off while the save is on its way', c1.length >= 8 && c1.every(c => c.off), JSON.stringify(c1.filter(c => !c.off)));
    check(L + ': the card says it is saving', /Saving\.\.\. please wait\./.test(await cardText(page)));
    // a second press, a typed amount and a change of role are impossible: the controls are off (a forced click on a disabled button does nothing)
    await page.click('#advAmtSave', { force: true, timeout: 1000 }).catch(() => {});
    await page.evaluate(() => { var b = document.getElementById('advAmtSave'); if (b) b.click(); });
    check(L + ': the draft is as it was, and one save was sent', same(await boxes(page), ['100000', '350000']) && SENT.filter(x => x[0] === 'advAmountsSave').length === 1, JSON.stringify(SENT));
    // a repaint in the middle (a table search rebuilds the screen): the card is drawn locked again
    await page.evaluate(() => { document.getElementById('advAmtCard').setAttribute('data-old', '1'); paint(true); });      // what a table search or a sort does: the screen is built again from its head
    await page.waitForTimeout(250);
    check(L + ': (the repaint really built the card again)', (await page.$eval('#advAmtCard', el => el.getAttribute('data-old'))) === null);
    const c2 = await controls(page);
    check(L + ': a repaint in the middle draws the card locked again', c2.length >= 8 && c2.every(c => c.off) && (await page.$('#advAmtBusy')) !== null, JSON.stringify(c2.filter(c => !c.off)));
    await shot(page, '#advAmtCard', L.replace(/\s+/g, '-') + '-13-locked');
    release(); HOLD = null;
    await waitToast(page, /Saved \(MANAGER\): 100,000, 350,000/);
    await page.waitForSelector('#advAmtCard #advAmtRole:not([disabled])', { timeout: 8000 });
    await page.waitForTimeout(300);
    check(L + ': the answer came: the card is live again and holds what was saved', (await page.$('#advAmtBusy')) === null && same(await boxes(page), ['100000', '350000']) && (await saveOff(page)) === true, JSON.stringify(await boxes(page)));
    check(L + ': the server holds it', setting('ADVANCE_AMOUNTS_BY_ROLE') === '{"MANAGER":[100000,350000]}', setting('ADVANCE_AMOUNTS_BY_ROLE'));
    check(L + ': nobody was asked anything', dialogs.length === 0, JSON.stringify(dialogs));
    // an amount typed in "New amount" and not yet added survives the screen's own re-read
    await page.fill('#advAmtNew', '250000');
    await page.evaluate(() => render({ force: true }));
    await page.waitForTimeout(700);
    check(L + ': an amount typed and not yet added is still in its box after the report is read again', (await page.$eval('#advAmtNew', e => e.value)) === '250000');
    check(L + ': 13 no script error', errs.length === 0, errs.join(' | '));
    await page.close();
  });

  await section(L + ': 14. a roles\' row that cannot be read is said, and a save asks first', async () => {
    const TYPO = '{"MANAGER":[100000,300000],"GMO":[70000],}';
    withRoles(TYPO);
    const { page, errs, dialogs, st } = await open('FIN', viewport);
    await page.evaluate(() => go('advrep'));
    await page.waitForSelector('#advAmtCard', { timeout: 8000 });
    await page.waitForTimeout(300);
    const bad = await page.$eval('#advAmtRolesBad', el => { const r = el.getBoundingClientRect(); return { t: el.textContent, right: r.right, vw: window.innerWidth }; }).catch(() => null);
    check(L + ': the card says the row cannot be read, and that every role is on the general list', !!bad && /ADVANCE_AMOUNTS_BY_ROLE\) cannot be read: every role is on the general list/.test(bad.t) && /haisomeki/.test(bad.t), bad && bad.t.slice(0, 120));
    check(L + ': the line fits the screen width', !!bad && bad.right <= bad.vw + 1, JSON.stringify(bad && { right: bad.right, vw: bad.vw }));
    await shot(page, '#advAmtCard', L.replace(/\s+/g, '-') + '-14-unreadable');
    await page.selectOption('#advAmtRole', 'FIELD OFFICER');
    await page.waitForTimeout(150);
    await page.fill('[data-advamt-i="0"]', '30000');
    st.accept = false;                                       // the person says No
    await page.click('#advAmtSave');
    await page.waitForTimeout(300);
    check(L + ': Update asks first, in both languages', dialogs.length === 1 && /cannot be read\. Saving starts that row afresh with the list of FIELD OFFICER alone/.test(dialogs[0]) && /haisomeki/.test(dialogs[0]), JSON.stringify(dialogs));
    check(L + ': No sends nothing and the row is as the hand left it', SENT.length === 0 && setting('ADVANCE_AMOUNTS_BY_ROLE') === TYPO && (await saveOff(page)) === false, JSON.stringify(SENT));
    st.accept = true;                                        // the person says Yes
    await page.click('#advAmtSave');
    await waitToast(page, /Saved \(FIELD OFFICER\)/);
    await page.waitForTimeout(500);
    const sent = SENT.filter(x => x[0] === 'advAmountsSave');
    check(L + ': Yes sends the role, the list and the word', sent.length === 1 && sent[0][1].role === 'FIELD OFFICER' && sent[0][1].overwriteUnreadable === true, JSON.stringify(sent));
    check(L + ': the row is written afresh with that role alone', setting('ADVANCE_AMOUNTS_BY_ROLE') === '{"FIELD OFFICER":[30000,90000]}', setting('ADVANCE_AMOUNTS_BY_ROLE'));
    check(L + ': and the card no longer says the row cannot be read', (await page.$('#advAmtRolesBad')) === null);
    check(L + ': 14 no script error', errs.length === 0, errs.join(' | '));
    await page.close();
    // a reader of the report is told too, with nothing to press
    withRoles(TYPO);
    const r = await open('GD', viewport);
    await r.page.evaluate(() => go('advrep'));
    await r.page.waitForSelector('#advAmtCard', { timeout: 8000 });
    await r.page.waitForTimeout(300);
    const rt = await cardText(r.page);
    check(L + ': a reader is told the row cannot be read, and has nothing to press', /cannot be read: every role is on the general list until an admin corrects it/.test(rt) && (await r.page.$('#advAmtCard button')) === null, rt.slice(0, 200));
    await r.page.close();
  });
}
async function whoMay() {
  await section('15. a person who can open Settings (the role is not ADMIN, no Finance tab) is shown the card to change, and the save goes through', async () => {
    db = fakeDb(tables()); SENT.length = 0;
    const { page, errs } = await open('PD');
    await page.evaluate(() => go('advrep'));
    await page.waitForSelector('#advAmtCard', { timeout: 8000 });
    await page.waitForTimeout(300);
    check('settings holder: the card has the role box and the Update button', (await page.$('#advAmtRole')) !== null && (await page.$('#advAmtSave')) !== null);
    await page.selectOption('#advAmtRole', 'MANAGER');
    await page.waitForTimeout(150);
    await page.fill('[data-advamt-i="0"]', '100000');
    await page.click('#advAmtSave');
    await waitToast(page, /Saved \(MANAGER\)/);
    await page.waitForTimeout(400);
    check('settings holder: the save was not refused at the door (it was: "This screen is not open to your role yet")', /Saved \(MANAGER\)/.test(await toastText(page)) && /"MANAGER":\[90000,100000\]/.test(setting('ADVANCE_AMOUNTS_BY_ROLE') || ''), (await toastText(page)).slice(0, 140));
    check('settings holder: no script error', errs.length === 0, errs.join(' | '));
    await page.close();
  });
  await section('16. a view-only code is shown Finalize and is refused when it presses it: the month stays open', async () => {
    db = fakeDb(tables()); SENT.length = 0;
    const { page, errs, dialogs } = await open('AU');
    await page.evaluate(() => go('advrep'));
    await page.waitForSelector('#advAmtCard', { timeout: 8000 });
    await page.waitForTimeout(300);
    check('view-only: the amounts card is text, with nothing to press', (await page.$('#advAmtCard select')) === null && (await page.$('#advAmtCard button')) === null);
    const fin = await page.$('#advFinalizeBtn');
    if (fin) {
      await fin.click();
      await waitToast(page, /view-only code/);
      check('view-only: Finalize is refused in the wall\'s own words', /view-only code: it can open every screen but never change anything/.test(await toastText(page)), (await toastText(page)).slice(0, 160));
    } else check('view-only: the page offers no Finalize button', true);
    check('view-only: the month is not finalized', !setting('ADV_FINALIZED') || setting('ADV_FINALIZED') === '' || setting('ADV_FINALIZED') === '{}', String(setting('ADV_FINALIZED')));
    check('view-only: at most one press reached the server, and it changed nothing', SENT.filter(x => x[0] === 'advFinalize').length <= 1 && db._dump('audit_log').every(a => a.ok !== true || a.action !== 'advFinalize'));
    check('view-only: no script error', errs.length === 0, errs.join(' | '));
    await page.close();
  });
}

await finance({ width: 1366, height: 860 }, 'desktop finance');
await finance({ width: 390, height: 800 }, 'phone finance');
await finance({ width: 360, height: 760 }, 'small phone finance');
await requests();
await reader();
await markup();
await secondRead({ width: 1366, height: 860 }, 'desktop second read');
await secondRead({ width: 390, height: 800 }, 'phone second read');
await whoMay();

await browser.close(); srv.close(); console.warn = warn;
for (const s of ok) console.log('ok   ' + s);
for (const s of fail) console.log('FAIL ' + s);
console.log(fail.length ? '\n' + fail.length + ' FAILED' : '\nall ' + ok.length + ' passed');
process.exit(fail.length ? 1 : 0);
