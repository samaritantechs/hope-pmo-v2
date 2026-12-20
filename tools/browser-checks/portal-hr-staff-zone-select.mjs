/* HR STAFF DATA, THE ZONE DROPDOWN SAYS THE GMO AND THE TABLE DOES NOT, IN A REAL BROWSER: the REAL public/app.html and public/mod/advance.js against the REAL
   server (server.js with every real handler of api/) over the repository's own fake database.

     "those of GMO show them like NORTH - [GMO name, left out here] so that i sort with either remembrance" -- the owner, 15 Dec 2026, and after the first reading put the
     name into the table's Zone cell: "I meant the select list to have zone and gmo not update in the data table. Since it's export should have everything"
     -- the owner, 20 Dec 2026 (handbook Part 247)

   What it proves, with made-up zones, GMOs and staff:

     1. THE ZONE DROPDOWN: each option's VALUE is the plain zone, its text is "ZONE - GMO" where Teams & Staff names a GMO of that zone (the GMO with the most teams
        first; a team with an empty ZONE cell is counted in its GMO's zone; a dash names nobody), and a zone no GMO is named on reads bare;
     2. THE TABLE IS PLAIN: every Zone cell of the list is exactly the zone the registry holds, the GMO's own row included, and the list's CSV (what is exported)
        carries the plain zone too and never "ZONE - NAME";
     3. CHOOSING A ZONE BY ITS WORDS FILTERS BY ITS VALUE: the rows of that zone only; the choice survives a repaint (a table search) and "all zones" puts the list back;
     4. THE FORM'S ZONE LIST: the datalist of the New staff / edit form has the plain zone as the value and the GMO as the label (and no label where there is none);
        the box holds the row's plain zone, and a typed or chosen zone is saved as the plain zone;
     5. A VIEWER WHO HOLDS ONE ZONE is offered that zone alone, with its GMO, and is told no other zone's GMO anywhere on the page;
     6. no page error anywhere.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-hr-staff-zone-select.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures; APP_FILE and MOD_DIR run it on another copy of the page and its modules (how the check is seen
   red on the page as it was). Exit code 0 = everything passed. Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));

/* Teams & Staff: DAR CENTER has two GMOs (ASHA KIMARO on two teams, one of them with no ZONE of its own, JUMA BAKARI on one), NORTH has one, LAKE COAST has a team whose
   GMO cell is a dash (nobody), and ISLAND is a zone only the registry holds. */
const teams = [
  { team: 'KONGOWE', zone: 'DAR CENTER', gmo: 'ASHA KIMARO', team_code: 'TC1' },
  { team: 'KIBAHA', zone: '', gmo: 'ASHA KIMARO', team_code: 'TC2' },
  { team: 'TEMEKE', zone: 'DAR CENTER', gmo: 'JUMA BAKARI', team_code: 'TC3' },
  { team: 'HIMO', zone: 'NORTH', gmo: 'OMARI SEIF', team_code: 'TC4' },
  { team: 'BUNDA', zone: 'LAKE COAST', gmo: '-', team_code: 'TC5' },
].map(t => ({ opm: null, recovery: null, manager: null, credit: null, expected: null, bike: null, ...t }));
const staff = [
  ['GGG/001/2026', 'ASHA KIMARO', 'GMO - DAR CENTER', 'DAR CENTER'],
  ['GGG/002/2026', 'OMARI SEIF', 'GMO - NORTH', 'NORTH'],
  ['FFF/003/2026', 'JUMA FO', 'Field Officer - TEMEKE', 'DAR CENTER'],
  ['FFF/004/2026', 'ASMA FO', 'Field Officer - KONGOWE', 'DAR CENTER'],
  ['FFF/005/2026', 'NURU FO', 'Field Officer - HIMO', 'NORTH'],
  ['FFF/006/2026', 'LEILA FO', 'Field Officer - BUNDA', 'LAKE COAST'],
  ['FFF/007/2026', 'ISLA FO', 'Field Officer', 'ISLAND'],
].map(([id, name, role, zone], i) => ({ id, name, role, zone, reg_date: '2026-03-0' + (1 + i), phone: '07' + String(10000000 + i * 37).slice(0, 8), phone2: null, residence: null,
  bank: 'CRDB', account: String(15000000000 + i * 7919), nida: null, birth_date: '1990-01-1' + i, status: 'Active' }));
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams,
  access_codes: [
    { code: 'ADM1', name: 'DAUDI A', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
    { code: 'GMN1', name: 'OMARI SEIF', role: 'GMO', teams: ['HIMO'], tabs: ['advstaff'], supervisor: null },
  ],
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'GMO', tabs: ['advstaff'] }],
  staff_registry: staff, audit_log: [],
  call_users: [], call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [],
  received_payments: [], complaints: [], customer_locations: [], hints: [], performance_records: [], team_holders: [], claudian_chats: [],
});
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
/* The page and its modules may be another copy (APP_FILE / MOD_DIR), so the check can be seen red on the page as it was. */
if (process.env.APP_FILE || process.env.MOD_DIR) {
  const orig = server.listeners('request')[0];
  server.removeAllListeners('request');
  server.on('request', (req, res) => {
    const u = req.url.split('?')[0];
    if (process.env.APP_FILE && (u === '/portal' || u === '/dashboard' || u === '/app.html')) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(fs.readFileSync(process.env.APP_FILE));
    }
    const m = /^\/mod\/([a-z0-9-]+\.js)$/.exec(u);
    if (process.env.MOD_DIR && m && fs.existsSync(path.join(process.env.MOD_DIR, m[1]))) {
      res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(fs.readFileSync(path.join(process.env.MOD_DIR, m[1])));
    }
    return orig(req, res);
  });
}

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + String(extra).slice(0, 600) : ''));
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shot = async (page, name) => {
  if (!process.env.SHOTS) return;
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(process.env.SHOTS, name), fullPage: false });
};
async function pageOf(ctx, label) {
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.setDefaultTimeout(20000);
  return page;
}
async function signInTo(page, code, view, waitFor) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', code);
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.evaluate(v => go(v), view);
  await page.waitForSelector(waitFor);
}
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); } };

/** The zone dropdown as the page drew it, and the cells of the Zone column as the table shows them. */
const screenOf = page => page.evaluate(() => {
  const sel = document.querySelector('#view select[data-filter="zone"]');
  const options = sel ? Array.prototype.map.call(sel.options, o => ({ value: o.value, text: o.textContent.trim(), selected: o.selected })) : null;
  const t = Array.prototype.slice.call(document.querySelectorAll('#view table')).sort((a, b) => b.querySelectorAll('tbody tr').length - a.querySelectorAll('tbody tr').length)[0];
  const heads = t ? Array.prototype.map.call(t.querySelectorAll('thead th'), th => th.textContent.trim()) : [];
  const zi = heads.indexOf('Zone'), ni = heads.findIndex(h => /Jina \/ Name/.test(h));
  const body = t ? Array.prototype.slice.call(t.querySelectorAll('tbody tr:not(.totrow)')) : [];
  const cells = body.map(tr => ({ name: tr.children[ni] ? tr.children[ni].textContent.trim() : '', zone: tr.children[zi] ? tr.children[zi].textContent.trim() : '' }));
  return { options, selectedText: sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text.trim() : null, selectedValue: sel ? sel.value : null, heads, cells,
    pageText: document.getElementById('view').textContent };
});
const sheet = async dl => { const raw = fs.readFileSync(await dl.path()); return { name: dl.suggestedFilename(), text: raw.subarray(raw[0] === 0xEF ? 3 : 0).toString('utf8') }; };

let ctx, page;

await section('1. the dropdown and the table, as the admin', async () => {
  ctx = await browser.newContext({ viewport: { width: 1366, height: 800 }, acceptDownloads: true });
  page = await pageOf(ctx, 'admin');
  await signInTo(page, 'ADM1', 'advstaff', '#view tbody tr');
  await page.waitForFunction(() => document.querySelectorAll('#view tbody tr:not(.totrow)').length === 7);
  const s = await screenOf(page);
  check('1a. the dropdown lists "all zones" first and then one option for each zone, the registry-only one too',
    !!s.options && s.options.length === 5 && s.options[0].value === '' && /Zone zote/.test(s.options[0].text) && s.options.slice(1).map(o => o.value).join('|') === 'DAR CENTER|ISLAND|LAKE COAST|NORTH', JSON.stringify(s.options));
  check('1b. each option\'s VALUE is the plain zone (what the filter compares), whatever its words say', !!s.options && s.options.slice(1).every(o => /^[A-Z ]+$/.test(o.value) && !/ - /.test(o.value)), JSON.stringify(s.options));
  check('1c. DAR CENTER reads "DAR CENTER - ASHA KIMARO / JUMA BAKARI": the GMO with the most teams first, KIBAHA\'s empty ZONE cell counted in its GMO\'s zone',
    !!s.options && s.options.find(o => o.value === 'DAR CENTER').text === 'DAR CENTER - ASHA KIMARO / JUMA BAKARI', JSON.stringify(s.options));
  check('1d. NORTH reads "NORTH - OMARI SEIF"; LAKE COAST (a dash in its GMO cell) and ISLAND (no team at all) read bare',
    !!s.options && s.options.find(o => o.value === 'NORTH').text === 'NORTH - OMARI SEIF' && s.options.find(o => o.value === 'LAKE COAST').text === 'LAKE COAST' && s.options.find(o => o.value === 'ISLAND').text === 'ISLAND', JSON.stringify(s.options));
  check('2a. the Zone column is called Zone and every cell of it is exactly the zone the registry holds: no "ZONE - NAME" anywhere in the table',
    s.heads.indexOf('Zone') > -1 && s.cells.length === 7 && s.cells.every(c => /^(DAR CENTER|NORTH|LAKE COAST|ISLAND)$/.test(c.zone)), JSON.stringify(s.cells));
  check('2b. the GMO\'s own row, ASHA KIMARO, reads the plain DAR CENTER in the table', (s.cells.find(c => c.name === 'ASHA KIMARO') || {}).zone === 'DAR CENTER', JSON.stringify(s.cells.find(c => c.name === 'ASHA KIMARO')));
  await shot(page, 'hr-zone-1-admin.png');
  /* THE EXPORT "should have everything": the list's own CSV */
  const csv = await sheet(await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('[data-csv="mainCard"]')]).then(r => r[0]));
  const lines = csv.text.split(/\r?\n/);
  const asha = lines.find(l => /ASHA KIMARO/.test(l)) || '';
  check('2c. the list\'s CSV (what is exported) carries the plain zone on the GMO\'s row and never "ZONE - NAME"', /(^|,)"?DAR CENTER"?(,|$)/.test(asha) && !/DAR CENTER - /.test(csv.text) && !/ - ASHA KIMARO/.test(csv.text), asha + ' | ' + csv.name);
  /* 3. CHOOSING A ZONE BY ITS WORDS FILTERS BY ITS VALUE */
  await page.selectOption('#view select[data-filter="zone"]', 'NORTH');
  await page.waitForFunction(() => document.querySelectorAll('#view tbody tr:not(.totrow)').length === 2);
  const n = await screenOf(page);
  check('3a. choosing NORTH shows the two staff of NORTH, and the box says "NORTH - OMARI SEIF" with the plain value NORTH',
    n.cells.map(c => c.name).sort().join('|') === 'NURU FO|OMARI SEIF' && n.selectedText === 'NORTH - OMARI SEIF' && n.selectedValue === 'NORTH', JSON.stringify({ cells: n.cells, sel: n.selectedText, val: n.selectedValue }));
  await page.fill('.tblsearch input', 'NURU');
  await page.waitForFunction(() => document.querySelectorAll('#view tbody tr:not(.totrow)').length === 1);
  const r = await screenOf(page);
  check('3b. a table search repaints the whole screen and the zone box still says what it is showing', r.selectedValue === 'NORTH' && r.selectedText === 'NORTH - OMARI SEIF' && r.cells.length === 1, JSON.stringify({ sel: r.selectedText, cells: r.cells }));
  await page.fill('.tblsearch input', '');
  await page.selectOption('#view select[data-filter="zone"]', '');
  await page.waitForFunction(() => document.querySelectorAll('#view tbody tr:not(.totrow)').length === 7);
  check('3c. "all zones" puts the whole list back', (await screenOf(page)).cells.length === 7);
  await page.selectOption('#view select[data-filter="zone"]', 'DAR CENTER');
  await page.waitForFunction(() => document.querySelectorAll('#view tbody tr:not(.totrow)').length === 3);
  check('3d. DAR CENTER shows its three staff, whichever GMO the option names', (await screenOf(page)).cells.length === 3);
  await page.selectOption('#view select[data-filter="zone"]', '');
  await page.waitForFunction(() => document.querySelectorAll('#view tbody tr:not(.totrow)').length === 7);
});

await section('4. the form\'s zone list', async () => {
  /* a row opens the form; the form's zone box takes the plain zone and its list suggests ZONE with the GMO as the label. A plain officer's row is
     opened (ISLA FO, of ISLAND) so that what is saved below does not move a GMO between zones for the sections after this one. */
  await page.click('#view tbody tr:has-text("ISLA FO") td:nth-child(3)');
  await page.waitForSelector('#asZone');
  const f = await page.evaluate(() => ({
    value: document.getElementById('asZone').value,
    list: Array.prototype.map.call(document.querySelectorAll('#asZones option'), o => ({ value: o.value, label: o.getAttribute('label') })),
  }));
  check('4a. the zone box holds the row\'s plain zone, not a worked-out text', f.value === 'ISLAND', f.value);
  check('4b. the datalist: value = the plain zone, label = "ZONE - GMO" where a GMO is named, and no label where none is',
    f.list.length === 4 && f.list.find(o => o.value === 'DAR CENTER').label === 'DAR CENTER - ASHA KIMARO / JUMA BAKARI' && f.list.find(o => o.value === 'NORTH').label === 'NORTH - OMARI SEIF'
      && f.list.find(o => o.value === 'LAKE COAST').label === null && f.list.find(o => o.value === 'ISLAND').label === null, JSON.stringify(f.list));
  /* a zone chosen from the list is saved as the plain zone */
  await page.fill('#asZone', 'NORTH');
  await page.click('#asSave');
  await page.waitForFunction(() => !document.getElementById('asZone'), null, { timeout: 8000 }).catch(() => {});
  const isla = db._dump('staff_registry').find(x => x.id === 'FFF/007/2026');
  check('4c. saving with the zone typed or chosen as NORTH writes the plain zone (never "NORTH - OMARI SEIF")', !!isla && isla.zone === 'NORTH' && db._dump('staff_registry').every(x => !/ - /.test(String(x.zone || ''))), JSON.stringify(db._dump('staff_registry').map(x => x.zone)));
  await shot(page, 'hr-zone-2-after-save.png');
});

await section('5. a viewer who holds one zone', async () => {
  const c2 = await browser.newContext({ viewport: { width: 1366, height: 800 } });
  const p2 = await pageOf(c2, 'gmo');
  await signInTo(p2, 'GMN1', 'advstaff', '#view tbody tr');
  await p2.waitForFunction(() => document.querySelectorAll('#view tbody tr:not(.totrow)').length >= 1);
  const s = await screenOf(p2);
  check('5a. a GMO of HIMO is offered NORTH alone, with its GMO', !!s.options && s.options.map(o => o.value).join('|') === '|NORTH' && s.options[1].text === 'NORTH - OMARI SEIF', JSON.stringify(s.options));
  check('5b. nothing on the page names another zone\'s GMO (ASHA KIMARO, JUMA BAKARI)', !/ASHA KIMARO|JUMA BAKARI/.test(s.pageText) && s.cells.every(c => c.zone === 'NORTH'), JSON.stringify(s.cells));
  await shot(p2, 'hr-zone-3-gmo.png');
  await c2.close();
});

check('6. no page error anywhere', errs.length === 0, errs.slice(0, 3).join(' ; '));

await browser.close();
server.close();
console.log(ok.map(x => '  PASS ' + x).join('\n'));
if (fail.length) console.log(fail.map(x => '  FAIL ' + x).join('\n'));
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
