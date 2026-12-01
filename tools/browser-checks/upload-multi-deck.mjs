/* Drives the REAL public/upload.html in a real browser to prove that SEVERAL FILES FOR ONE DECK go as ONE upload (handbook Part 188).

     "The og system defaulters list has a max rows 10,000 and we have more defaulters than that.. so we have to pull two files and edit in excel to make
      sure all rows are at same file. The problem is that operation kills time, so at uploading defaulters initial and current allow multiple files
      selection from storage" -- the owner, 1 Dec 2026

   What a person at the keyboard meets, against a stand-in for /api/upload that records every request:

     1.  two Excel files (Data + Filters sheets, as the loan system writes them) of 2,600 and 1,100 rows: the page says "2 files", "3,700 rows", "ONE upload";
         the upload is two slices (2,000 + 1,700) under ONE batch id, each with the header, the rows of BOTH files in order; and **those slices are exactly the
         slices one 3,700-row file makes** (nothing is added to the request);
     2.  three CSV files: joined, and a CSV's date text goes as written (9/7/2026 stays text for the server's own reading);
     3.  a file with other columns, a REF# in two files, a workbook of several sheets none of which is Data, eleven files: each is REFUSED in words and NOTHING is sent,
         and the box is empty so that choosing again works;
     4.  one file for the same type: the way it always went (the sheet box, no joining);
     5.  files joined for Current, then the type changed to Initial: Upload refuses and sends nothing;
     6.  a new choice made while the last one is still being read drops the last one;
     7.  which types take several files: the two decks and the summary, nobody else; the hint under the box for the two decks only;
     8.  the summary's own three-file way is as it was.

   The page loads the spreadsheet reader from cdnjs, which a cloud machine cannot reach, so this serves a local copy of the same version:

       npm pack xlsx@0.18.5 && tar -xzf xlsx-0.18.5.tgz            (in an empty folder)
       XLSX_JS=<that folder>/package/dist/xlsx.full.min.js node tools/browser-checks/upload-multi-deck.mjs

   PAGE=<file> checks another copy of the page (the page as it was before Part 188 FAILS most of these: that is how this check was shown to be able to fail).
   CHROME overrides the browser path. Lives outside test/ on purpose: `node --test` sweeps that directory, and a browser must not be needed for `npm test`.
   Exit code 0 = everything passed. */
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
/** A section that crashes (a page that cannot do what is asked, a missing element) is a FAILED section, not a crashed check: the page as it was before Part 188 cannot take several files at all. */
async function section(fn) { try { await fn(); } catch (e) { fail.push('section crashed -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 200)); } }

/* ---------------------------------------------------------------- the files */
const HEAD = ['REF#', 'FULLNAME', 'CONTACT#', 'DISB DATE', 'STATUS', 'D.S', 'D.C', 'ARREAS', 'BALANCE', 'TEAM'];
const deckRows = (from, n, head = HEAD) => [head].concat(Array.from({ length: n }, (_, i) => ['22' + String(from + i).padStart(8, '0'), 'CUSTOMER ' + (from + i), '0712000000', '9/7/2026', 'DEFAULTER', '3/6', 2, 1000 + ((from + i) % 997), 50000, 'TEAM ONE']));
const xlsxFile = (name, sheets) => {
  const wb = XLSX.utils.book_new();
  for (const [n, aoa] of sheets) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), n);
  return { name, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })) };
};
const loanSystem = (name, aoa, seg = 'default') => xlsxFile(name, [['Data', aoa], ['Filters', [['Options', seg], ['End Date', '2026-11-30']]]]);
const csvFile = (name, aoa) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(aoa.map(r => r.join(',')).join('\n'), 'utf8') });

/* ---------------------------------------------------------------- the page */
async function open(typeValue = 'defaulters-current') {
  const page = await browser.newPage();
  page.on('pageerror', e => errs.push(String(e)));
  const posts = [];
  await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ path: XLSX_JS, contentType: 'application/javascript' }));
  await page.route('**/api/**', async r => {
    const u = r.request().url();
    if (u.endsWith('/api/upload') && r.request().method() === 'POST') {
      const body = r.request().postDataJSON();
      posts.push(body);
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, inserted: (body.rows || []).length - 1, table: 'defaulter_snapshots' }) });
    }
    if (u.endsWith('/api/portal')) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, done: true, added: 0, restored: 0 }) });
    return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => (r.request().url().includes('cdnjs.cloudflare.com') ? r.fallback() : r.abort()));
  await page.goto(base + '/upload');
  await page.waitForFunction(() => window.XLSX);
  await page.evaluate(([t, d]) => {
    const s = document.getElementById('type'); s.value = t; s.dispatchEvent(new Event('change'));
    const sd = document.getElementById('snapDate'); if (sd) sd.value = d;
    const wd = document.getElementById('weekday'); if (wd) { wd.value = 'MON'; wd.dispatchEvent(new Event('change')); }
  }, [typeValue, '2026-11-30']);
  await page.fill('#code', 'A');
  return { page, posts };
}
const state = page => page.evaluate(() => ({ drop: document.getElementById('drop').textContent, msg: document.getElementById('msg').textContent, cls: document.getElementById('msg').className, sheetShown: !document.getElementById('sheetWrap').classList.contains('hide'), go: document.getElementById('go').textContent }));
/** Choose files and wait until the page has either joined them or refused them. */
async function choose(page, files) {
  await page.setInputFiles('#file', files);
  await page.waitForFunction(() => /^\d+ files /.test(document.getElementById('drop').textContent) || document.getElementById('msg').className.indexOf('bad') >= 0, null, { timeout: 20000 }).catch(() => {});
  return state(page);
}
async function upload(page) {
  await page.click('#go');
  await page.waitForFunction(() => /^Done|^Failed|Choose a file|chosen for another/i.test(document.getElementById('msg').textContent), null, { timeout: 30000 }).catch(() => {});
  return state(page);
}
const dataOf = posts => posts.flatMap(p => p.rows.slice(1));

/* ---- 1. two Excel files of the loan system's shape, joined into one upload ---- */
await section(async () => {
  const { page, posts } = await open('defaulters-current');
  const a = loanSystem('Defaulters Current part1.xlsx', deckRows(1, 2600)), b = loanSystem('Defaulters Current part2.xlsx', deckRows(2601, 1100));
  const s = await choose(page, [a, b]);
  check('1. the box says two files and the rows', /^2 files .{1,3} 3,700 rows$/.test(s.drop.trim()), JSON.stringify(s.drop));
  check('1. the page says they go as ONE upload, with each file\'s share', s.cls.indexOf('ok') >= 0 && /ONE upload: 3,700 rows \(Defaulters Current part1\.xlsx 2,600 \+ Defaulters Current part2\.xlsx 1,100\)/.test(s.msg) && /upload MOJA: safu 3,700/.test(s.msg), JSON.stringify(s.msg));
  check('1. no sheet box (nobody is asked which sheet: it is Data)', s.sheetShown === false);
  check('1. nothing is sent by choosing', posts.length === 0, 'posts ' + posts.length);
  const d = await upload(page);
  check('1. the upload is Done and says how many files were joined', /^Done/.test(d.msg) && /Faili 2 ziliunganishwa kuwa upload moja\. \/ 2 files were joined into this one upload\./.test(d.msg), JSON.stringify(d.msg.slice(0, 200)));
  check('1. two requests (2,000 + 1,700), the same batch id, parts 0 and 1 of 2', posts.length === 2 && posts[0].part && posts[1].part && posts[0].part.id === posts[1].part.id && posts[0].part.index === 0 && posts[1].part.index === 1 && posts[0].part.total === 2, JSON.stringify(posts.map(p => p.part)));
  check('1. each carries the header row and the report\'s type and date', posts.every(p => JSON.stringify(p.rows[0]) === JSON.stringify(HEAD) && p.type === 'defaulters-current' && p.meta && p.meta.date === '2026-11-30'));
  const sent = dataOf(posts);
  check('1. 3,700 customers in all, in the order the files were chosen, both files whole', sent.length === 3700 && sent[0][0] === '2200000001' && sent[2599][0] === '2200002600' && sent[2600][0] === '2200002601' && sent[3699][0] === '2200003700', sent.length + ' ' + (sent[0] || [])[0] + ' ' + (sent[3699] || [])[0]);
  check('1. a row is carried whole (a second-file row, every column)', JSON.stringify(sent[3000]) === JSON.stringify(deckRows(2601, 1100)[401]), JSON.stringify(sent[3000]));
  check('1. the Filters sheet is not in the data', sent.every(r => r[0] !== 'Options' && r[0] !== 'End Date'));
  const one = await open('defaulters-current');
  await choose(one.page, [loanSystem('whole.xlsx', deckRows(1, 3700))]);
  await upload(one.page);
  const same = one.posts.map((p, i) => ({ rows: JSON.stringify(p.rows) === JSON.stringify((posts[i] || {}).rows), meta: JSON.stringify(p.meta) === JSON.stringify((posts[i] || {}).meta), type: p.type === (posts[i] || {}).type, code: p.code === (posts[i] || {}).code }));
  check('1. THE SAME SLICES AS ONE BIG FILE MAKES: the same rows in the same two slices, the same header, type and meta', one.posts.length === 2 && same.every(x => x.rows && x.meta && x.type && x.code), 'one file posted ' + one.posts.length + ' ' + JSON.stringify(same));
  check('1. and the keys of a request are the same (nothing added)', one.posts.length === 2 && JSON.stringify(Object.keys(one.posts[0]).sort()) === JSON.stringify(Object.keys(posts[0]).sort()) && JSON.stringify(Object.keys(one.posts[0].part).sort()) === JSON.stringify(Object.keys(posts[0].part).sort()), JSON.stringify(Object.keys(posts[0])));
  await page.close(); await one.page.close();
});

/* ---- 2. three CSV files ---- */
await section(async () => {
  const { page, posts } = await open('defaulters-initial');
  const s = await choose(page, [csvFile('d1.csv', deckRows(1, 800)), csvFile('d2.csv', deckRows(801, 800)), csvFile('d3.csv', deckRows(1601, 800))]);
  check('2. three CSV files: 2,400 rows, one upload', /^3 files .{1,3} 2,400 rows$/.test(s.drop.trim()) && /3 files will go as ONE upload: 2,400 rows \(d1\.csv 800 \+ d2\.csv 800 \+ d3\.csv 800\)/.test(s.msg), JSON.stringify(s));
  await upload(page);
  const sent = dataOf(posts);
  check('2. two slices (2,000 + 400) under one id', posts.length === 2 && posts[0].part.id === posts[1].part.id && posts[1].rows.length === 401, JSON.stringify(posts.map(p => p.rows.length)));
  check('2. 2,400 customers, the Initial type', sent.length === 2400 && posts.every(p => p.type === 'defaulters-initial'));
  check('2. a CSV\'s date text goes as the file wrote it (the server reads its order), and D.S stays text', sent[0][3] === '9/7/2026' && sent[0][5] === '3/6' && sent[2399][3] === '9/7/2026', JSON.stringify(sent[0]));
  await page.close();
});

/* ---- 3. refusals: words, nothing sent, an empty box ---- */
async function refused(label, files, expect, typeValue = 'defaulters-current') {
  await section(async () => {
  const { page, posts } = await open(typeValue);
  const s = await choose(page, files);
  check(label + ': refused in words', s.cls.indexOf('bad') >= 0 && expect.test(s.msg), JSON.stringify(s.msg));
  check(label + ': the box is empty again (a new choice of the same files works)', /^Click to choose/.test(s.drop.trim()) && (await page.evaluate(() => document.getElementById('file').files.length)) === 0, JSON.stringify(s.drop));
  const d = await upload(page);
  check(label + ': pressing Upload sends nothing', posts.length === 0 && /Choose a file first/.test(d.msg), 'posts ' + posts.length + ' ' + d.msg);
  await page.close();
  });
}
await refused('3a. other columns', [loanSystem('a.xlsx', deckRows(1, 50)), loanSystem('wrong.xlsx', deckRows(51, 50, ['REF#', 'FULLNAME', 'CONTACT#', 'DISB DATE', 'STATUS', 'D.S', 'D.C', 'BALANCE', 'ARREAS', 'TEAM']))],
  /wrong\.xlsx ina safu tofauti na faili la kwanza \(a\.xlsx\)[\s\S]*wrong\.xlsx has different columns from the first file \(a\.xlsx\)/);
await refused('3b. a customer in two files', [loanSystem('a.xlsx', deckRows(1, 100)), loanSystem('b.xlsx', deckRows(91, 100))],
  /^\S+ REF# 10 zipo kwenye faili zaidi ya moja \(mfano: 2200000091, 2200000092, 2200000093\)[\s\S]*10 REF# appear in more than one file[\s\S]*nothing was sent/);
await refused('3c. the same file twice', [loanSystem('a.xlsx', deckRows(1, 60)), loanSystem('a-copy.xlsx', deckRows(1, 60))], /REF# 60 zipo kwenye faili zaidi ya moja/);
await refused('3d. several sheets and none is Data', [loanSystem('a.xlsx', deckRows(1, 20)), xlsxFile('workbook.xlsx', [['Cover', [['x']]], ['Call Logs', deckRows(1, 5)], ['Staff', deckRows(1, 5)], ['Notes', [['y']]]])],
  /workbook\.xlsx ina karatasi 4 na hakuna inayojulikana kuwa ya wadaiwa[\s\S]*workbook\.xlsx has 4 sheets and none is clearly the deck/);
await refused('3e. an empty file', [loanSystem('a.xlsx', deckRows(1, 20)), csvFile('empty.csv', [HEAD])], /empty\.csv haina safu\. \/ empty\.csv has no rows\./);
await refused('3f. eleven files', Array.from({ length: 11 }, (_, i) => csvFile('p' + i + '.csv', deckRows(i * 10 + 1, 10))), /Umechagua faili 11; kiwango ni 10\. \/ You chose 11 files; the most is 10\./);

/* ---- 4. one file for the same type: as it always went ---- */
await section(async () => {
  const { page, posts } = await open('defaulters-current');
  const f = loanSystem('Defaulters Current.xlsx', deckRows(1, 300));
  await page.setInputFiles('#file', f);
  await page.waitForFunction(() => document.getElementById('drop').textContent.indexOf('Defaulters Current.xlsx') >= 0 && !document.getElementById('sheetWrap').classList.contains('hide'));
  const s = await state(page);
  check('4. one file: the sheet box is shown (Data + Filters) and nothing is joined', s.sheetShown && !/ONE upload|files/.test(s.msg + s.drop), JSON.stringify(s));
  const sheet = await page.evaluate(() => document.getElementById('sheet').value);
  check('4. the sheet box suggests Data', sheet === 'Data', sheet);
  const d = await upload(page);
  check('4. one request, 300 customers, no joining sentence', /^Done/.test(d.msg) && posts.length === 1 && posts[0].rows.length === 301 && !posts[0].part && !/joined/.test(d.msg), JSON.stringify(d.msg.slice(0, 120)));
  await page.close();
});

/* ---- 5. joined for one report, the type changed ---- */
await section(async () => {
  const { page, posts } = await open('defaulters-current');
  await choose(page, [loanSystem('a.xlsx', deckRows(1, 100)), loanSystem('b.xlsx', deckRows(101, 100))]);
  await page.evaluate(() => { const s = document.getElementById('type'); s.value = 'defaulters-initial'; s.dispatchEvent(new Event('change')); });
  const d = await upload(page);
  check('5. files chosen for Current are refused for Initial, in words, and nothing is sent', /Faili hizi zilichaguliwa kwa ripoti nyingine ya wadaiwa[\s\S]*These files were chosen for another report/.test(d.msg) && posts.length === 0, JSON.stringify(d.msg) + ' posts ' + posts.length);
  await page.evaluate(() => { const s = document.getElementById('type'); s.value = 'defaulters-current'; s.dispatchEvent(new Event('change')); });
  const e = await upload(page);
  check('5. back on Current they go as joined', /^Done/.test(e.msg) && posts.length === 1 && posts[0].rows.length === 201, JSON.stringify(e.msg.slice(0, 100)) + ' posts ' + posts.length);
  await page.close();
});

/* ---- 6. a new choice drops the last one ---- */
await section(async () => {
  const { page, posts } = await open('defaulters-current');
  await page.setInputFiles('#file', [loanSystem('big1.xlsx', deckRows(1, 4000)), loanSystem('big2.xlsx', deckRows(4001, 4000)), loanSystem('big3.xlsx', deckRows(8001, 4000))]);
  await page.setInputFiles('#file', csvFile('later.csv', deckRows(1, 40)));
  await page.waitForFunction(() => document.getElementById('drop').textContent.indexOf('later.csv') >= 0);
  await page.waitForTimeout(2500);
  const s = await state(page);
  const dm = await page.evaluate(() => window.deckMulti);
  check('6. the later single choice stands: its name, no joined label, no joined message, nothing joined', /later\.csv/.test(s.drop) && !/files/.test(s.drop) && !/ONE upload/.test(s.msg) && dm === null, JSON.stringify(s) + ' ' + JSON.stringify(dm));
  const d = await upload(page);
  check('6. and what is uploaded is that file alone', /^Done/.test(d.msg) && posts.length === 1 && posts[0].rows.length === 41, JSON.stringify(d.msg.slice(0, 80)) + ' posts ' + posts.length);
  await page.close();
});

/* ---- 7. which types take several files ---- */
await section(async () => {
  const { page } = await open('defaulters-current');
  const r = await page.evaluate(() => {
    const out = {};
    for (const o of Array.from(document.getElementById('type').options)) {
      const s = document.getElementById('type'); s.value = o.value; s.dispatchEvent(new Event('change'));
      out[o.value] = { multiple: document.getElementById('file').multiple, hint: !document.getElementById('multiHint').classList.contains('hide') };
    }
    return out;
  });
  const types = Object.keys(r);
  const several = types.filter(t => r[t].multiple).sort(), hinted = types.filter(t => r[t].hint).sort();
  check('7. the types that take several files: the two decks and the summary, nobody else', JSON.stringify(several) === JSON.stringify(['defaulters-current', 'defaulters-initial', 'defaulters-summary']) && types.length > 20, JSON.stringify(several));
  check('7. the hint under the box is shown for the two decks only', JSON.stringify(hinted) === JSON.stringify(['defaulters-current', 'defaulters-initial']), JSON.stringify(hinted));
  const text = await page.evaluate(() => { const s = document.getElementById('type'); s.value = 'defaulters-initial'; s.dispatchEvent(new Event('change')); return document.getElementById('multiHint').textContent.replace(/\s+/g, ' ').trim(); });
  check('7. the hint says why, in both languages', /10,000 kwa faili[\s\S]*ONE upload/.test(text.replace(/\n/g, ' ')) || (/10,000/.test(text) && /MOJA/.test(text) && /ONE upload/.test(text)), text);
  await page.close();
});

/* ---- 8. the summary's own way: three segment files ---- */
await section(async () => {
  const { page, posts } = await open('defaulters-summary');
  const seg = (n, s) => loanSystem(n, deckRows(s === 'default' ? 1 : s === 'expired' ? 101 : 201, 50), s);
  await page.setInputFiles('#file', [seg('s-default.xlsx', 'default'), seg('s-expired.xlsx', 'expired'), seg('s-chronic.xlsx', 'chronic')]);
  await page.waitForFunction(() => /^3 files: /.test(document.getElementById('drop').textContent), null, { timeout: 20000 }).catch(() => {});
  const s = await state(page);
  check('8. the summary still names its three segments and the date from the files', /^3 files: default \+ expired \+ chronic/.test(s.drop.trim()) && /2026-11-30/.test(s.drop + s.msg), JSON.stringify(s));
  await upload(page);
  check('8. and goes as one request of 150 rows', posts.length === 1 && posts[0].rows.length === 151, 'posts ' + posts.length);
  await page.close();
});

await browser.close(); srv.close();
if (errs.length) fail.push('page errors: ' + errs.join(' | '));
console.log(ok.map(s => 'ok    ' + s).join('\n'));
console.log(fail.map(s => 'FAIL  ' + s).join('\n'));
console.log(`\n${ok.length} passed, ${fail.length} failed`);
process.exit(fail.length ? 1 : 0);
