/* Drives the REAL public/upload.html in a real browser, against the REAL portal code (portalApi) over the test book, to prove that
   "Pakua faili la SMS" saves the sheet the owner sends to customers (handbook Part 197).

     "The excel I send to customers is always like
        Contact No | Contact Person | Arreas | Balance | Role | Staff | Staff no
        (one row of that sheet followed: a customer's number and name | 281,000 | 281,000 | Credit | the officer's first name |
         the officer's number -- left out here, because this repository is public and they are real people)
      Where at staff column
       - Put credit officer if the customer is a defaulter DS 1-6 [Not yet paid the 6th installment]
       - Put legal officer number for those with demand notice.
       - The rest of defaulters (def, expired and chronic) to recovery officer
       - The remaining expected today and the other days of the week who are not defalters (those in today put collection
         officer and the rest of the week put earl;y collection officer)
      So update (Pakua faili la sms full active portifolio) at uploads page to always give such / that excel sheet please."
        -- the owner, 2 Dec 2026
      and the next day, 3 Dec: "Add ref no column After customer name in SMS files." (handbook Part 199: Ref No is the third column and
      everything from Arreas on is one letter to the right of where it was)

   What a person at the keyboard meets, and what the file that lands in Downloads holds (it is opened here with the same spreadsheet
   library the SMS gateway's importer would meet: a real .xlsx, a worksheet named Sheet1):

     1.  the full active portfolio: ONE request, ONE file; Sheet1; the eight headers letter for letter (Ref No right after the name); a row of the shape of the owner's own sample;
         a noticed customer with the lawyer, a D.S 1-6 customer with the credit analyst, the rest with the recovery officer, today's
         expected with the collection officer and the other days' with the early collection officer; the amounts are numbers, the
         phone numbers and the REF text; and the page SAYS what the file holds (how many to each desk, which days' sheets are in it);
     2.  defaulters only: the same sheet without the expected;
     3.  a number is missing (the lawyer's): the page asks for it BEFORE the download, by the lawyer's name; typed and saved, the file
         carries it as Teams & Staff stores it, the server was asked for the book ONCE, and the number is on the team afterwards;
     4.  "Skip, download anyway": the file is saved with the desk the customers would have had, and the page says how many;
     5.  the demand notices cannot be read: the page ASKS before saving; No saves nothing; Yes saves and says nobody got the lawyer;
     5b. a team that names nobody, and no PMO number in Settings: the PMO Recovery number is asked for; typed and saved, that team's
         customer carries it in the file saved right away, with the book read once;
     6.  on a phone's width the box and its lines fit the screen, and the words under the button start BELOW the button;
     7.  the staff numbers are the ones people signed in with at HOPE Calls (handbook Part 325: "sign ins autoupdate teams & staff table
         leader phone numbers so that when i download sms files at upload page i ever get updated ones", the owner, 26 Dec 2026): a
         recovery officer and a lawyer who signed in with new numbers carry them in the file that lands in Downloads, a switched-off
         sign-in is not taken, somebody who is not signed in keeps the sheet's number, and the page says how many;
     7b. a lawyer whose number the sheet does not hold but who is signed in is not asked for: the file is saved at once, with her number;
     7c. the sign-ins cannot be read: the file is still saved, with the numbers typed on Teams & Staff, and the page says so as a warning.

   The page loads the spreadsheet library from cdnjs, which a cloud machine cannot reach, so this serves a local copy of the same version:

       npm pack xlsx@0.18.5 && tar -xzf xlsx-0.18.5.tgz            (in an empty folder)
       XLSX_JS=<that folder>/package/dist/xlsx.full.min.js node tools/browser-checks/upload-sms-sheet.mjs

   PAGE=<file> checks another copy of the page (the page as it was before Part 197 FAILS these: that is how this check was shown to be
   able to fail). CHROME overrides the browser path. SHOTS=<dir> keeps pictures. Lives outside test/ on purpose: `node --test` sweeps
   that directory, and a browser must not be needed for `npm test`. Exit code 0 = everything passed. */
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PAGE = fs.readFileSync(process.env.PAGE || path.join(ROOT, 'public/upload.html'), 'utf8');
const XLSX_JS = process.env.XLSX_JS;
if (!XLSX_JS || !fs.existsSync(XLSX_JS)) {
  console.error('Set XLSX_JS to a copy of SheetJS 0.18.5 xlsx.full.min.js (see the top of this file).');
  process.exit(2);
}
const XLSX = require(XLSX_JS);
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import(pathToFileURL(path.join(ROOT, 'api/_lib/portal-core.js')).href);
const { fakeDb } = await import(pathToFileURL(path.join(ROOT, 'test/fake-db.mjs')).href);
const { UPLOAD_STATUS_RPC, SNAPSHOT_TOTALS_RPC } = await import(pathToFileURL(path.join(ROOT, 'test/snapshot-totals-rpc.mjs')).href);

/* ---------------------------------------------------------------- the book (the one test/sms-sheet.test.mjs reads, with a row of the shape of the owner's sample: made-up people) */
const NOW = Date.parse('2026-07-22T09:00:00Z');            // Wednesday noon, East Africa time
const TODAY = '2026-07-22', MON = '2026-07-20', THU = '2026-07-23';
const ADMIN = { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] };
const D = (ref, team, o = {}) => ({
  ref, full_name: 'CUSTOMER ' + ref, contact: '7140' + String(ref).padStart(5, '0'), team, status: 'Defaulter',
  arrears: 281000, balance: 281000, ds: '3-6', dc: 3, days_elapsed: 45, disb_date: '2026-03-03', initial_inst: 100000, other_inst: 40000, t_payment: 180000,
  snapshot_type: 'current', weekday: 'WED', snapshot_date: TODAY, upload_batch: 'bcur', created_at: TODAY + 'T04:00:00Z', ...o,
});
const E = (ref, team, date, o = {}) => ({
  ref, full_name: 'PAYER ' + ref, contact: '7120' + String(ref).padStart(5, '0'), team, payment_expected: 40000, arrears: 0, balance: 320400,
  todays_status: 'UNPAID', due_summary: '8/12', nc: 0, snapshot_type: 'today', snapshot_date: date, upload_batch: 'b' + date, created_at: date + 'T04:00:00Z', ...o,
});
function tables(over = {}) {
  return {
    teams: [
      { team: 'KONGOWE', opm: null, gmo: 'GMO ONE', manager: 'BOSS', bike: null, credit: 'AMANI JOHN', credit_no: '677000111', recovery: 'JUMA RECOVERY', recovery_no: '688000111',
        expected: 'EARLY EVA', expected_no: '699000222', collection: null, collection_no: '611000444', legal: null, legal_no: '655000333' },
    ],
    access_codes: [
      { code: 'A', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['upload', 'settings'] },
      { code: 'L1', name: 'LAWYER LEAH', role: 'LEGAL', teams: ['KONGOWE'], tabs: ['legal'] },
      { code: 'P1', name: 'COLLINS PMO', role: 'PMO COLLECTION', teams: ['KONGOWE'], tabs: [] },
    ],
    roles: [{ role: 'ADMIN', tabs: ['upload', 'settings'] }],
    settings: [],
    defaulter_snapshots: [
      D('0123456900', 'KONGOWE', { contact: '714000900', full_name: 'SAMPLE CUSTOMER ONE', ds: '4-9' }),      // the sample row: Credit, the analyst's first name; its REF has a leading zero, which only a TEXT cell keeps
      D('102', 'KONGOWE', { ds: '9-12', status: 'Chronic', arrears: 45333, balance: 67800 }),               // the rest: Recovery; rounded up to 45,500 and 68,000
      D('103', 'KONGOWE', { ds: '9-12', status: 'Expired' }),                                               // a demand notice: Legal
      D('104', 'KONGOWE', { ds: '2-12', status: 'Chronic' }),                                               // a notice AND D.S 1-6: Legal
    ],
    demand_notices: [
      { id: 'n1', ref: '103', team: 'KONGOWE', full_name: 'CUSTOMER 103', notice_date: '2026-06-01', total_demand: 900000, issued_by: 'LAWYER LEAH', created_at: '2026-06-01T05:00:00Z' },
      { id: 'n2', ref: '104', team: 'KONGOWE', full_name: 'CUSTOMER 104', notice_date: '2026-06-02', total_demand: 900000, issued_by: 'LAWYER LEAH', created_at: '2026-06-02T05:00:00Z' },
    ],
    repayment_snapshots: [E('301', 'KONGOWE', TODAY), E('302', 'KONGOWE', THU), E('303', 'KONGOWE', MON), E('0123456900', 'KONGOWE', TODAY)],
    ...over,
  };
}

const srv = http.createServer((req, res) => {
  if (req.url === '/' || req.url.startsWith('/upload')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(PAGE); return; }
  if (req.url === '/brand.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); res.end(''); return; }
  res.writeHead(404); res.end('');
});
await new Promise(r => srv.listen(0, r));
const base = 'http://127.0.0.1:' + srv.address().port;
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ok = [], fail = [];
const check = (n, c, x) => (c ? ok : fail).push(n + (!c && x ? ' -- ' + x : ''));
const errs = [];
/** A section that crashes is a FAILED section, never a crashed check. */
async function section(name, fn) { try { await fn(); } catch (e) { fail.push(name + ': section crashed -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 220)); } }
const SHOTS = process.env.SHOTS;
const DL = fs.mkdtempSync(path.join(os.tmpdir(), 'sms-sheet-'));

/** A page on the real upload page, its /api/portal answered by the real portalApi over `t`. `opts.breakNotices` makes the notices unreadable. */
async function open(t, opts = {}) {
  const db = fakeDb(t, { rpc: { ...SNAPSHOT_TOTALS_RPC, ...UPLOAD_STATUS_RPC } });
  if (opts.breakNotices) {
    const from = db.from.bind(db);
    db.from = name => { const q = from(name); if (name === 'demand_notices') q.rejectWith = { code: '42501', message: 'permission denied for table demand_notices' }; return q; };
  }
  if (opts.breakSignIns) {
    const from = db.from.bind(db);
    db.from = name => { const q = from(name); if (name === 'call_users') q.rejectWith = { code: '42501', message: 'permission denied for table call_users' }; return q; };
  }
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: opts.viewport || { width: 1100, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(String(e)));
  const calls = [];          // the SMS box's own requests (the page's status line asks uploadStatus when a code is typed: not this box's)
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ path: XLSX_JS, contentType: 'application/javascript' }));
  await page.route('**/api/**', async r => {
    const u = r.request().url();
    if (u.endsWith('/api/portal') && r.request().method() === 'POST') {
      const body = r.request().postDataJSON();
      if (body.fn !== 'uploadStatus') calls.push(body.fn);
      try {
        if (body.code !== 'A') throw Object.assign(new Error('Invalid access code'), { status: 401 });
        const out = await portalApi(db, ADMIN, body.fn, body.args || {}, NOW);
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(out == null ? { ok: true } : out) });
      } catch (e) {
        return r.fulfill({ status: e.status || 500, contentType: 'application/json', body: JSON.stringify({ ok: false, error: String((e && e.message) || e) }) });
      }
    }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => (r.request().url().includes('cdnjs.cloudflare.com') ? r.fallback() : r.abort()));
  await page.goto(base + '/upload');
  await page.waitForFunction(() => window.XLSX);
  await page.fill('#code', 'A');
  return { page, ctx, calls, db };
}
/** Press something that should save a file; the workbook that was saved, read back. */
async function saved(page, press) {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), press()]);
  const file = path.join(DL, 'f' + Date.now() + '-' + dl.suggestedFilename());
  await dl.saveAs(file);
  const wb = XLSX.read(fs.readFileSync(file), { type: 'buffer' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  return { name: dl.suggestedFilename(), sheets: wb.SheetNames, ws, aoa: XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }) };
}
const HEADERS = ['Contact No', 'Contact Person', 'Ref No', 'Arreas', 'Balance', 'Role', 'Staff', 'Staff no'];
const byContact = (f, c) => f.aoa.find(r => String(r[0]) === c);
const doneText = page => page.evaluate(() => { const b = document.getElementById('smsDoneBox'); return b && b.className !== 'hide' ? b.innerText : ''; });

/* ---------------------------------------------------------------- 1. the full active portfolio */
await section('1 portfolio', async () => {
  const { page, calls, ctx } = await open(tables());
  await page.selectOption('#smsAudience', 'portfolio');
  const f = await saved(page, () => page.click('#smsExportBtn'));
  check('1 one request for the export, and no other', calls.filter(c => c === 'smsExport').length === 1 && calls.length === 1, calls.join(','));
  check('1 the file is a real workbook whose one sheet is named Sheet1', f.sheets.length === 1 && f.sheets[0] === 'Sheet1', f.sheets.join(','));
  check('1 it is named for the audience and the day', /^sms-portfolio-\d{4}-\d{2}-\d{2}\.xlsx$/.test(f.name), f.name);
  check('1 the eight headers, letter for letter (Ref No right after the name)', JSON.stringify(f.aoa[0]) === JSON.stringify(HEADERS), JSON.stringify(f.aoa[0]));
  check('1 a row of the shape of the owner\'s sample comes out as they wrote theirs', JSON.stringify(byContact(f, '714000900')) === JSON.stringify(['714000900', 'SAMPLE CUSTOMER ONE', '0123456900', 281000, 281000, 'Credit', 'Amani', '677000111']), JSON.stringify(byContact(f, '714000900')));
  check('1 the rest of the defaulters: the recovery officer, amounts rounded up to 500', JSON.stringify(byContact(f, '714000102')) === JSON.stringify(['714000102', 'CUSTOMER 102', '102', 45500, 68000, 'Recovery', 'Juma', '688000111']), JSON.stringify(byContact(f, '714000102')));
  check('1 a demand notice: the legal officer', JSON.stringify(byContact(f, '714000103').slice(5)) === JSON.stringify(['Legal', 'Lawyer', '655000333']), JSON.stringify(byContact(f, '714000103')));
  check('1 a notice AND D.S 1-6: the legal officer', JSON.stringify(byContact(f, '714000104').slice(5)) === JSON.stringify(['Legal', 'Lawyer', '655000333']), JSON.stringify(byContact(f, '714000104')));
  check('1 today\'s expected: the collection officer', JSON.stringify(byContact(f, '712000301')) === JSON.stringify(['712000301', 'PAYER 301', '301', 0, 320500, 'Collection', 'Collins', '611000444']), JSON.stringify(byContact(f, '712000301')));
  check('1 another day\'s expected: the early collection officer', JSON.stringify(byContact(f, '712000302').slice(5)) === JSON.stringify(['Early Collection', 'Early', '699000222']) && JSON.stringify(byContact(f, '712000303').slice(5)) === JSON.stringify(['Early Collection', 'Early', '699000222']));
  check('1 a defaulter who is on an expected sheet is one row', f.aoa.filter(r => String(r[0]) === '714000900').length === 1 && f.aoa.length === 1 + 4 + 3, String(f.aoa.length));
  // cell types, as the gateway's importer meets them: the amounts are numbers, the phone numbers text
  const cell = a => f.ws[a] || {};
  check('1 Arreas and Balance are number cells; Contact No, Ref No and Staff no are text cells', cell('D2').t === 'n' && cell('E2').t === 'n' && cell('A2').t === 's' && cell('C2').t === 's' && cell('H2').t === 's',
    [cell('A2').t, cell('C2').t, cell('D2').t, cell('E2').t, cell('H2').t].join(','));
  // the REF is a text cell in EVERY row, never empty, and what it holds is the customer's own REF: a leading zero kept, and each expected customer the REF of its sheet
  const refCells = f.aoa.slice(1).map((r, i) => ({ v: r[2], t: (f.ws['C' + (i + 2)] || {}).t }));
  check('1 Ref No is a text cell in every row, never empty', refCells.length === 7 && refCells.every(c => c.t === 's' && typeof c.v === 'string' && c.v !== ''), JSON.stringify(refCells));
  check('1 ... the customer\'s own REF: the sample\'s leading zero kept, an expected customer\'s and a noticed defaulter\'s as stored',
    byContact(f, '714000900')[2] === '0123456900' && byContact(f, '712000301')[2] === '301' && byContact(f, '714000103')[2] === '103',
    JSON.stringify([byContact(f, '714000900')[2], byContact(f, '712000301')[2], byContact(f, '714000103')[2]]));
  const said = await doneText(page);
  check('1 the page says what the file holds: how many to each desk', /File saved: 7 customers\. Legal 2 \u00B7 Credit 1 \u00B7 Recovery 1 \u00B7 Collection 1 \u00B7 Early Collection 2\./.test(said), said.slice(0, 200));
  check('1 ... how many the notice-first choice decided', /1 have a demand notice AND are at D\.S 1-6: they were given the legal officer/.test(said));
  check('1 ... and which days\' sheets are in the file and which are not uploaded yet', /Mon 1, Wed \(leo \/ today\) 1, Thu 1/.test(said) && /Not uploaded yet: Tue, Fri/.test(said), said.slice(-260));
  check('1 the hint under the button names the eight columns', await page.evaluate(() => /Contact No, Contact Person, Ref No, Arreas, Balance, Role, Staff, Staff no\./.test(document.body.innerText)));
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'sms-sheet-desktop.png'), fullPage: true });
  await ctx.close();
});

/* ---------------------------------------------------------------- 2. defaulters only */
await section('2 defaulters', async () => {
  const { page, ctx } = await open(tables());
  await page.selectOption('#smsAudience', 'defaulters');
  const f = await saved(page, () => page.click('#smsExportBtn'));
  check('2 defaulters only: the same eight headers', JSON.stringify(f.aoa[0]) === JSON.stringify(HEADERS));
  check('2 ... the four defaulters and nobody from an expected sheet', f.aoa.length === 5 && !f.aoa.some(r => String(r[0]).startsWith('7120')), String(f.aoa.length));
  check('2 ... named for its audience', /^sms-defaulters-/.test(f.name), f.name);
  const said = await doneText(page);
  check('2 the page says nothing of expected sheets for it', /File saved: 4 customers/.test(said) && !/expected sheets/.test(said), said.slice(0, 160));
  await ctx.close();
});

/* ---------------------------------------------------------------- 3. a missing number is asked for, saved, and the book is read once */
await section('3 gap filled', async () => {
  const t = tables(); t.teams[0].legal_no = null;
  const { page, calls, db, ctx } = await open(t);
  await page.selectOption('#smsAudience', 'portfolio');
  await page.click('#smsExportBtn');
  await page.waitForSelector('#smsGapsSave');
  const asked = await page.evaluate(() => document.getElementById('smsGapsBox').innerText);
  check('3 the lawyer\'s number is asked for BEFORE the download, by name', /LAWYER LEAH \u2014 Legal Officer/.test(asked) && /KONGOWE/.test(asked), asked.slice(0, 200));
  check('3 nothing was saved yet', (await doneText(page)) === '');
  await page.fill('#smsGapsBox input[data-part="phone"]', '0655 123 456');
  const f = await saved(page, () => page.click('#smsGapsSave'));
  check('3 the noticed customers carry the number just typed, as Teams & Staff stores it', JSON.stringify(byContact(f, '714000103').slice(5)) === JSON.stringify(['Legal', 'Lawyer', '655123456']) && byContact(f, '714000104')[7] === '655123456', JSON.stringify(byContact(f, '714000103')));
  check('3 everybody else is as they were', JSON.stringify(byContact(f, '714000900').slice(5)) === JSON.stringify(['Credit', 'Amani', '677000111']) && byContact(f, '712000301')[5] === 'Collection');
  check('3 the book was read ONCE: one smsExport, then the save of the team, and nothing after it', JSON.stringify(calls) === JSON.stringify(['smsExport', 'saveTeam']), calls.join(','));
  check('3 the number is on the team now', db._dump('teams').find(x => x.team === 'KONGOWE').legal_no === '655123456', String(db._dump('teams').find(x => x.team === 'KONGOWE').legal_no));
  const said = await doneText(page);
  check('3 the page says what the file holds, with nobody fallen back', /Legal 2/.test(said) && !/no legal officer/.test(said), said.slice(0, 200));
  await ctx.close();
});

/* ---------------------------------------------------------------- 4. skip, download anyway */
await section('4 gap skipped', async () => {
  const t = tables(); t.teams[0].legal_no = null;
  const { page, calls, ctx } = await open(t);
  await page.selectOption('#smsAudience', 'defaulters');
  await page.click('#smsExportBtn');
  await page.waitForSelector('#smsGapsSkip');
  const f = await saved(page, () => page.click('#smsGapsSkip'));
  check('4 skipped: the noticed customers take the desk they would have had', JSON.stringify(byContact(f, '714000103').slice(5)) === JSON.stringify(['Recovery', 'Juma', '688000111']) && JSON.stringify(byContact(f, '714000104').slice(5)) === JSON.stringify(['Credit', 'Amani', '677000111']));
  check('4 ... with one request and no save', JSON.stringify(calls) === JSON.stringify(['smsExport']), calls.join(','));
  const said = await doneText(page);
  check('4 ... and the page says how many', /2 with a demand notice are on a team with no legal officer's number/.test(said), said.slice(0, 300));
  await ctx.close();
});

/* ---------------------------------------------------------------- 5. the notices cannot be read: the page asks first */
await section('5 notices unread', async () => {
  const { page, ctx } = await open(tables(), { breakNotices: true });
  await page.selectOption('#smsAudience', 'defaulters');
  const asked = [];
  let answer = false;
  page.on('dialog', d => { asked.push(d.message()); answer ? d.accept() : d.dismiss(); });
  let got = false;
  page.once('download', () => { got = true; });
  await page.click('#smsExportBtn');
  await page.waitForFunction(() => !document.getElementById('smsExportBtn').disabled, null, { timeout: 15000 });
  await page.waitForTimeout(400);
  check('5 the page ASKS before saving a file that gives nobody the lawyer', asked.length === 1 && /demand notices could not be read just now/.test(asked[0]), asked.join(' | ').slice(0, 160));
  check('5 No: nothing is saved and nothing is said to be', got === false && (await doneText(page)) === '');
  answer = true;
  const f = await saved(page, () => page.click('#smsExportBtn'));
  check('5 Yes: the file is saved, the noticed customers with the desk they would have had', byContact(f, '714000103')[5] === 'Recovery' && byContact(f, '714000104')[5] === 'Credit');
  check('5 ... and the page says nobody was given the legal officer', /demand notices could NOT be read: nobody was given the legal officer/.test(await doneText(page)));
  await ctx.close();
});

/* ---------------------------------------------------------------- 5b. only the PMO's number is typed into the gap form */
await section('5b the PMO number', async () => {
  const t = tables();                                             // a team that names nobody and holds no number, and Settings holds no PMO number
  t.teams.push({ team: 'MBAGALA', opm: null, gmo: null, manager: null, bike: null, credit: null, credit_no: null, recovery: null, recovery_no: null,
    expected: null, expected_no: null, collection: null, collection_no: null, legal: null, legal_no: null });
  t.defaulter_snapshots.push(D('201', 'MBAGALA', { ds: '9-12' }));
  const { page, calls, db, ctx } = await open(t);
  await page.selectOption('#smsAudience', 'defaulters');
  await page.click('#smsExportBtn');
  await page.waitForSelector('#smsGapsSave');
  const asked = await page.evaluate(() => document.getElementById('smsGapsBox').innerText);
  check('5b the PMO Recovery number is asked for when a team has nobody at all', /PMO Recovery No/.test(asked), asked.slice(0, 200));
  await page.fill('#smsGapsBox input[data-gap="pmo"]', '700000999');
  const f = await saved(page, () => page.click('#smsGapsSave'));
  check('5b the customer of the team with nobody carries the PMO number just typed', JSON.stringify(byContact(f, '714000201').slice(5)) === JSON.stringify(['Recovery', '', '700000999']), JSON.stringify(byContact(f, '714000201')));
  check('5b ... saved as the setting, with the book read once', JSON.stringify(calls) === JSON.stringify(['smsExport', 'settingSet']) && (db._dump('settings').find(x => x.key === 'PMO_RECOVERY_NO') || {}).value === '700000999', calls.join(','));
  check('5b ... and the page says one customer carries the PMO number', /1 carry the PMO number/.test(await doneText(page)), (await doneText(page)).slice(0, 300));
  await ctx.close();
});

/* ---------------------------------------------------------------- 6. a phone's width */
await section('6 phone width', async () => {
  const t = tables(); t.teams[0].legal_no = null;
  const { page, ctx } = await open(t, { viewport: { width: 360, height: 780 } });
  await page.selectOption('#smsAudience', 'portfolio');
  await page.click('#smsExportBtn');
  await page.waitForSelector('#smsGapsSkip');
  await saved(page, () => page.click('#smsGapsSkip'));
  const m = await page.evaluate(() => {
    const b = document.getElementById('smsDoneBox').getBoundingClientRect();
    return { right: b.right, vw: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth, lines: document.getElementById('smsDoneBox').children.length };
  });
  check('6 on a phone the lines fit the screen (no sideways scroll)', m.right <= m.vw + 1 && m.scroll <= m.vw + 1, JSON.stringify(m));
  const gap = await page.evaluate(() => {
    const b = document.getElementById('smsExportBtn').getBoundingClientRect();
    const h = document.getElementById('smsExportBtn').nextElementSibling.getBoundingClientRect();
    return { btnBottom: Math.round(b.bottom), hintTop: Math.round(h.top), isHint: document.getElementById('smsExportBtn').nextElementSibling.className };
  });
  check('6 the words under the button start BELOW the button (they once ran into it on a phone)', gap.isHint === 'hint' && gap.hintTop >= gap.btnBottom + 2, JSON.stringify(gap));
  check('6 ... and every line is there', m.lines >= 4, String(m.lines));
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'sms-sheet-phone.png'), fullPage: true });
  await ctx.close();
});

/* ---------------------------------------------------------------- 7. the staff numbers are the ones people signed in with (handbook Part 325) */
const SIGNED = (name, phone, o = {}) => ({ user_id: 'U' + phone, name, phone, team: 'KONGOWE', role: 'LEADER', is_leader: true, leader_teams: ['KONGOWE'],
  device_id: 'DEV' + phone, active: true, registered_at: '2026-07-01T06:00:00Z', ...o });
const staffCells = (f, c) => JSON.stringify((byContact(f, c) || []).slice(5));
await section('7 sign-in numbers', async () => {
  const t = tables({ call_users: [SIGNED('JUMA RECOVERY', '688999000'), SIGNED('LAWYER LEAH', '655444555'), SIGNED('COLLINS PMO', '611777888', { active: false })] });
  const { page, calls, ctx } = await open(t);
  await page.selectOption('#smsAudience', 'portfolio');
  const f = await saved(page, () => page.click('#smsExportBtn'));
  check('7 still one request for the export, and no other', JSON.stringify(calls) === JSON.stringify(['smsExport']), calls.join(','));
  check('7 the recovery officer signed in with a new number: the file carries it, not the one typed on the sheet', staffCells(f, '714000102') === JSON.stringify(['Recovery', 'Juma', '688999000']), staffCells(f, '714000102'));
  check('7 the lawyer (named on her access code) carries the number she signed in with', staffCells(f, '714000103') === JSON.stringify(['Legal', 'Lawyer', '655444555']) && staffCells(f, '714000104') === JSON.stringify(['Legal', 'Lawyer', '655444555']), staffCells(f, '714000103'));
  check('7 a switched-off sign-in is not taken: the collection officer keeps the sheet\'s number', staffCells(f, '712000301') === JSON.stringify(['Collection', 'Collins', '611000444']), staffCells(f, '712000301'));
  check('7 nobody of that name is signed in: the number typed on Teams & Staff', staffCells(f, '714000900') === JSON.stringify(['Credit', 'Amani', '677000111']) && staffCells(f, '712000302') === JSON.stringify(['Early Collection', 'Early', '699000222']), staffCells(f, '714000900'));
  const row102 = f.aoa.findIndex(r => String(r[0]) === '714000102') + 1;
  check('7 the sign-in number is a text cell of nine digits, like every other Staff no', (f.ws['H' + row102] || {}).t === 's' && /^\d{9}$/.test(String((f.ws['H' + row102] || {}).v)), JSON.stringify(f.ws['H' + row102] || null));
  check('7 who gets which desk, the customers and the amounts did not move', f.aoa.length === 1 + 4 + 3 && JSON.stringify(byContact(f, '714000102').slice(0, 5)) === JSON.stringify(['714000102', 'CUSTOMER 102', '102', 45500, 68000]), JSON.stringify(byContact(f, '714000102')));
  const said = await doneText(page);
  check('7 the page says how many carry the number they signed in with', /2 staff carry the number they signed in with at HOPE Calls, which is not the one typed on Teams & Staff\./.test(said), said.slice(0, 500));
  check('7 ... in Swahili too, and not as a warning', /Maafisa 2 wana namba waliyoingia nayo HOPE Calls/.test(said) && await page.evaluate(() => [...document.getElementById('smsDoneBox').children].filter(x => /signed in with/.test(x.innerText)).every(x => x.className === 'hint')), said.slice(0, 500));
  check('7 ... and it does not say the sign-ins could not be read', !/could NOT be read: the file carries/.test(said));
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'sms-sheet-sign-in-numbers.png'), fullPage: true });
  await ctx.close();
});

await section('7b a signed-in lawyer is not asked for', async () => {
  const t = tables({ call_users: [SIGNED('LAWYER LEAH', '655444555')] }); t.teams[0].legal_no = null;
  const { page, calls, ctx } = await open(t);
  await page.selectOption('#smsAudience', 'portfolio');
  const f = await saved(page, () => page.click('#smsExportBtn'));          // the gap form would have stopped the download: a file means nothing was asked
  check('7b the sheet holds no number for the lawyer, she is signed in: nothing is asked, the file is saved at once', JSON.stringify(calls) === JSON.stringify(['smsExport']) && !(await page.$('#smsGapsSkip')), calls.join(','));
  check('7b ... and her customers carry the number she signed in with', staffCells(f, '714000103') === JSON.stringify(['Legal', 'Lawyer', '655444555']), staffCells(f, '714000103'));
  const said = await doneText(page);
  check('7b ... and nobody fell back to another desk', !/no legal officer's number/.test(said) && /Legal 2/.test(said), said.slice(0, 300));
  await ctx.close();
});

await section('7c the sign-ins cannot be read', async () => {
  const t = tables({ call_users: [SIGNED('JUMA RECOVERY', '688999000'), SIGNED('LAWYER LEAH', '655444555')] });
  const { page, calls, ctx } = await open(t, { breakSignIns: true });
  await page.selectOption('#smsAudience', 'portfolio');
  const f = await saved(page, () => page.click('#smsExportBtn'));
  check('7c the file is still saved, with one request', JSON.stringify(calls) === JSON.stringify(['smsExport']) && f.aoa.length === 1 + 4 + 3, calls.join(',') + ' ' + f.aoa.length);
  check('7c ... with the numbers typed on Teams & Staff', staffCells(f, '714000102') === JSON.stringify(['Recovery', 'Juma', '688000111']) && staffCells(f, '714000103') === JSON.stringify(['Legal', 'Lawyer', '655000333']), staffCells(f, '714000102'));
  const said = await doneText(page);
  check('7c ... and the page says so', /The numbers people signed in with at HOPE Calls could NOT be read: the file carries the numbers typed on Teams & Staff\. Download again in a minute\./.test(said), said.slice(0, 600));
  check('7c ... as a warning', await page.evaluate(() => [...document.getElementById('smsDoneBox').children].some(x => /could NOT be read: the file carries/.test(x.innerText) && x.className === 'msg warn')));
  check('7c ... and says nothing of how many carry a sign-in number', !/staff carry the number they signed in with/.test(said));
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'sms-sheet-sign-ins-unread.png'), fullPage: true });
  await ctx.close();
});

await browser.close();
srv.close();
check('no script error on the page', errs.length === 0, errs.join(' | ').slice(0, 300));
for (const n of ok) console.log('  ok   ' + n);
for (const n of fail) console.log('  FAIL ' + n);
console.log(`\n${ok.length} passed, ${fail.length} failed`);
process.exit(fail.length ? 1 : 0);
