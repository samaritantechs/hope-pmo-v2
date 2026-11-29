/* THE PMO DEDUCTION FORM SUGGESTS THE ACCUSED STAFF FROM HR'S REGISTRY. The REAL public/app.html and public/mod/deduct.js in a real browser, talking to
   the REAL portalApi (dedStaffFind) over the repository's own fake database.

     "When filling deductions – staff names can be searched directly from HR DB too."          -- the owner, 29 Nov 2026 (handbook Part 171)

   What it proves:

     1. under three characters nothing is asked and the box stays shut; at three the matches of HR's registry are listed under the box: a name,
        the role, the zone, and "Inactive" for somebody who has left (last);
     2. a GMO of KONGOWE is offered the staff of KONGOWE's zone only (the advance desk's own rule, at the database), and every word typed must be in
        the name, in any order ("ali juma" finds JUMA ALI BAKARI);
     3. nothing the registry holds beyond a name, a role and a zone is in what reaches the page (no phone, account, NIDA);
     4. tapping a suggestion fills the name EXACTLY as HR spells it, closes the box and moves to the amounts;
     5. a name the registry does not hold can still be typed and the case is saved with it as typed;
     6. "+ Ongeza mwingine / Add another" makes a second accused-staff row whose box suggests too, independently of the first;
     7. when the lookup fails the box SAYS so (and the name can still be typed); when the registry tables are not there it names the file;
     8. staff of the team picked on the form come first;
     9. no page error in any world.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-deductions-staff-search.mjs

   CHROME overrides the browser path; APP_FILE and MOD_DIR run it against another copy of the page and of the modules; SHOTS=<dir> saves a picture.
   Exit code 0 = everything passed. */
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

const eat = ms => new Date(ms + 3 * 3600 * 1000).toISOString().slice(0, 10);
const TODAY = eat(Date.now());
const reg = (id, name, role, zone, status = 'Active') => ({ id, name, role, zone, status, phone: '0712345' + id.slice(-3), account: '9988' + id.slice(-4), nida: '19800101' + id.slice(-4), bank: 'CRDB', residence: 'SECRET STREET' });
const tables = (missing = false) => ({
  teams: [{ team: 'KONGOWE', team_code: 'C-K', branch: null, zone: 'DAR CENTER', opm: null, recovery: null, gmo: 'JUMA G', manager: null, credit: null, expected: null, bike: null },
    { team: 'MBAGALA', team_code: 'C-M', branch: null, zone: 'DAR CENTER', opm: null, recovery: null, gmo: 'JUMA G', manager: null, credit: null, expected: null, bike: null },
    { team: 'ILEMELA', team_code: 'C-I', branch: null, zone: 'MWANZA', opm: null, recovery: null, gmo: 'GMO TWO', manager: null, credit: null, expected: null, bike: null }],
  access_codes: [{ code: 'GMO1', name: 'JUMA G', role: 'GMO', teams: ['KONGOWE', 'MBAGALA'], tabs: ['deduct'] }],
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }, { key: 'DEDUCTION_REPORTER_TZS', value: '10000' }],
  roles: [], audit_log: [], pmo_deductions: [],
  staff_registry: missing ? [] : [
    reg('HMC-001', 'JUMA ALI BAKARI', 'Field Officer - KONGOWE', 'DAR CENTER'),
    reg('HMC-002', 'ASHA JUMA MOSHI', 'Field Officer - MBAGALA', 'DAR CENTER'),
    reg('HMC-003', 'JUMA HASSAN MWANZA', 'Field Officer - ILEMELA', 'MWANZA'),
    reg('HMC-004', 'JUMA BAKARI LEFT', 'Field Officer - KONGOWE', 'DAR CENTER', 'Inactive'),       // sorts BEFORE JUMA HASSAN DAR by name: only the status order puts it last
    reg('HMC-005', 'JUMA ABDALLAH', 'Field Officer - MBAGALA', 'DAR CENTER'),
    reg('HMC-006', 'JUMA HASSAN DAR', 'Field Officer - MBAGALA', 'DAR CENTER'),
  ],
});
const GMO = { code: 'GMO1', name: 'JUMA G', role: 'GMO', teams: ['KONGOWE', 'MBAGALA'], tabs: ['deduct'] };
let db = fakeDb(tables());
let FAIL_FIND = false, FINDS = [];
const REAL = new Set(['deductions', 'addDeduction', 'dedStaffFind']);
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
      try {
        if (fn === 'dedStaffFind') {
          FINDS.push(args.q);
          if (FAIL_FIND) { res.writeHead(500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: 'the database did not answer in time' })); return; }
        }
        out = REAL.has(fn) ? await portalApi(db, GMO, fn, args || {}) : { rows: [] };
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
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + extra : ''));
const BENIGN = /favicon|status of 404|ERR_FAILED|brand|status of 500|status of 403/;
const UI = { presentSeconds: 3600, refreshSeconds: 6000, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 };

async function open(world) {
  db = world; FINDS = []; FAIL_FIND = false;
  const page = await browser.newPage({ viewport: { width: 1500, height: 1100 } });
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(8000);
  await page.goto(base + '/');
  await page.evaluate(m => { S.code = 'GMO'; start(m); }, { name: GMO.name, role: GMO.role, teams: GMO.teams, teamCount: null, tabs: GMO.tabs, can: { dashboard: true, upload: false, admin: false }, ui: UI });
  await page.waitForTimeout(300);
  await page.evaluate(() => go('deduct', {}));
  await page.waitForFunction(() => document.getElementById('newDeduction'));
  await page.waitForTimeout(200);
  await page.click('#newDeduction'); await page.waitForSelector('#ddSave');
  return page;
}
const sug = (pg, i = 0) => pg.evaluate(i => { const b = document.querySelectorAll('#drawer .ded-staff')[i].querySelector('.ded-sug'); const t = e => (e.textContent || '').replace(/\s+/g, ' ').trim();
  if (!b) return { shown: false, text: '', names: [], items: [] };
  return { shown: getComputedStyle(b).display !== 'none', text: t(b), names: [...b.querySelectorAll('.dsPick b')].map(t), items: [...b.querySelectorAll('.dsPick')].map(t) }; }, i);
const typeName = async (pg, i, text) => { await pg.evaluate(([i, t]) => { const el = document.querySelectorAll('#drawer .ded-staff')[i].querySelector('.dsName'); el.focus(); el.value = t; el.dispatchEvent(new Event('input', { bubbles: true })); }, [i, text]); };
const waitSug = (pg, i, pred) => pg.waitForFunction(([i, src]) => { const b = document.querySelectorAll('#drawer .ded-staff')[i].querySelector('.ded-sug'); if (!b) return false; const t = (b.textContent || '').replace(/\s+/g, ' ').trim(); return new Function('t', 'shown', 'return (' + src + ')')(t, getComputedStyle(b).display !== 'none'); }, [i, pred], { timeout: 4000 }).then(() => true, () => false);

try {
let page = await open(fakeDb(tables()));
// ---- 1. three characters
await typeName(page, 0, 'ju'); await page.waitForTimeout(700);
check('1 under three characters nothing is asked and the box stays shut', FINDS.length === 0 && !(await sug(page)).shown, JSON.stringify(FINDS));
await typeName(page, 0, 'juma');
check('1 at four characters the box opens with the registry\'s matches', await waitSug(page, 0, 'shown && /JUMA ALI BAKARI/.test(t)'));
let S1 = await sug(page);
check('1 one request for the pause (the typing before it asked nothing)', FINDS.length === 1 && FINDS[0] === 'juma', JSON.stringify(FINDS));
check('2 a GMO of KONGOWE and MBAGALA is offered DAR CENTER staff only: the Mwanza officer is not there', !S1.names.some(n => /MWANZA/.test(n)) && S1.names.length === 5, JSON.stringify(S1.names));
check('1 Active staff first, the one who left LAST (though his name sorts before an active one) and marked Inactive', S1.names[4] === 'JUMA BAKARI LEFT' && /Inactive/.test(S1.items[4]) && !S1.items.slice(0, 4).some(t => /Inactive/.test(t)), JSON.stringify(S1.items));
check('1 each suggestion shows the role and the zone', /Field Officer - KONGOWE · DAR CENTER/.test(S1.items.join('|')), JSON.stringify(S1.items));
const wire = await page.evaluate(() => document.querySelector('#drawer').innerHTML);
check('3 nothing the registry holds beyond a name, a role and a zone is on the page (no phone, account, NIDA, bank, address)', !/SECRET STREET|CRDB|0712345|9988|19800101/.test(wire));
if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, 'deduction-form-staff-search.png') }); }
// ---- 2. every word, any order
await typeName(page, 0, 'ali juma');
check('2 "ali juma" finds JUMA ALI BAKARI, whichever way round', await waitSug(page, 0, 'shown && /JUMA ALI BAKARI/.test(t) && !/ASHA JUMA MOSHI/.test(t)'));
// ---- 4. a tap fills the name exactly
await page.evaluate(() => document.querySelector('#drawer .ded-staff .dsPick').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })));
await page.waitForTimeout(100);
const after = await page.evaluate(() => ({ v: document.querySelector('#drawer .dsName').value, a: document.activeElement && document.activeElement.className }));
S1 = await sug(page);
check('4 a tap fills the name exactly as HR spells it', after.v === 'JUMA ALI BAKARI', JSON.stringify(after));
check('4 the box closes and the amounts are next', !S1.shown && /dsTaken/.test(after.a), JSON.stringify([S1.shown, after.a]));
// ---- 6. a second row suggests on its own
await page.click('#ddAdd');
await typeName(page, 1, 'asha');
check('6 a second accused-staff row has its own working box', await waitSug(page, 1, 'shown && /ASHA JUMA MOSHI/.test(t)'));
check('6 and the first row is left exactly as it was (the name stays, its box stays shut)', (await page.evaluate(() => document.querySelector('#drawer .dsName').value)) === 'JUMA ALI BAKARI' && !(await sug(page, 0)).shown);
// ---- 8. the team picked comes first
await page.selectOption('#ddTeam', 'MBAGALA');
await typeName(page, 1, 'juma');
check('8 the staff of the team picked on the form come first', await waitSug(page, 1, "shown && t.indexOf('ASHA JUMA MOSHI') < t.indexOf('JUMA ALI BAKARI') && t.indexOf('JUMA ABDALLAH') < t.indexOf('JUMA ALI BAKARI')"));
// ---- 5. a name the registry does not hold can still be typed and saved
await page.evaluate(() => { const el = document.querySelectorAll('#drawer .ded-staff')[1].querySelector('.dsName'); el.value = 'MTU ASIYEKUWA KWENYE HR'; el.dispatchEvent(new Event('input', { bubbles: true })); });
check('5 a name nobody in HR carries: the box says no match and that the name can be typed', await waitSug(page, 1, "shown && /No match in HR's registry/.test(t)"));
await page.evaluate(() => { document.querySelectorAll('#drawer .ded-staff')[0].querySelector('.dsTaken').value = '40000'; document.querySelectorAll('#drawer .ded-staff')[0].querySelector('.dsDed').value = '40000';
  document.querySelectorAll('#drawer .ded-staff')[1].querySelector('.dsTaken').value = '17000'; document.querySelectorAll('#drawer .ded-staff')[1].querySelector('.dsDed').value = '17000';
  const c = document.querySelector('#drawer .ded-cust'); c.querySelector('.dcName').value = 'MTEJA X'; c.querySelector('.dcRef').value = '9900000001'; });
await page.fill('#ddRecv', TODAY); await page.fill('#ddDec', 'Kikao kiliamua akatwe'); await page.fill('#ddPay', '57000');
await page.click('#ddSave'); await page.waitForFunction(() => !document.getElementById('ddSave'), null, { timeout: 8000 }).catch(() => {});
const lines = db._dump('pmo_deductions');
check('5 the case is saved with the picked name as HR spells it and the typed one as typed', lines.length === 2 && JSON.stringify(lines.map(l => l.staff).sort()) === JSON.stringify(['JUMA ALI BAKARI', 'MTU ASIYEKUWA KWENYE HR']), JSON.stringify(lines.map(l => l.staff)));
await page.close();

// ---- 7. a failing lookup says so; the name can still be typed
page = await open(fakeDb(tables()));
FAIL_FIND = true;
await typeName(page, 0, 'juma');
check('7 a failed lookup is SAID in the box (not an empty list that reads "nobody matches")', await waitSug(page, 0, "shown && /HR's list is not available now/.test(t)"));
await page.evaluate(() => { const el = document.querySelector('#drawer .dsName'); el.value = 'JUMA TYPED BY HAND'; });
check('7 and the name typed by hand is still in the box, to be saved', (await page.evaluate(() => document.querySelector('#drawer .dsName').value)) === 'JUMA TYPED BY HAND');
await page.close();

// ---- 7b. the registry tables are not there: the file is named
page = await open(fakeDb(tables(), { missingTables: ['staff_registry'] }));
await typeName(page, 0, 'juma');
check('7 a book without the HR tables: the box names the file to run, and the form still works', await waitSug(page, 0, "shown && /RUN-ME-044/.test(t)"));
await page.close();
} catch (e) { fail.push('the check stopped: ' + String((e && e.message) || e).split('\n')[0].slice(0, 240)); }

check('9 no page error in any world', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close(); srv.close(); console.warn = warn;
for (const f of fail) console.log('FAIL  ' + f);
console.log(`${ok.length} passed, ${fail.length} failed`);
process.exit(fail.length ? 1 : 0);
