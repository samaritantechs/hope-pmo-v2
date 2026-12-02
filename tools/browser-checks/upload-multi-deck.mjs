/* Drives the REAL public/upload.html in a real browser to prove that SEVERAL FILES FOR ONE DECK go as ONE upload (handbook Part 188).

     "The og system defaulters list has a max rows 10,000 and we have more defaulters than that.. so we have to pull two files and edit in excel to make
      sure all rows are at same file. The problem is that operation kills time, so at uploading defaulters initial and current allow multiple files
      selection from storage" -- the owner, 1 Dec 2026

   What a person at the keyboard meets, against a stand-in for /api/upload that records every request:

     1.  two Excel files (Data + Filters sheets, as the loan system writes them) of 2,600 and 1,100 rows: the page says "2 files", "3,700 rows", "ONE upload";
         the upload is two slices (2,000 + 1,700) under ONE batch id, each with the header, the rows of BOTH files in order; and **those slices are exactly the
         slices one 3,700-row file makes** (nothing is added to the request);
     2.  three CSV files: joined, and a CSV's date text goes as written (9/7/2026 stays text for the server's own reading);
     3.  a file with other columns, a REF# in two files, a workbook of several sheets none of which is Data, eleven files: each is REFUSED in words and NOTHING is sent;
         the files stay LISTED, Upload says the refusal again, and taking the offending file out of the list makes the rest go;
     4.  one file for the same type: the way it always went (the sheet box, no joining);
     5.  files joined for Current, then the type changed to Initial: the list starts over and says so, and nothing is sent until they are chosen again;
     6.  a choice made while the last one is still being read ADDS to it: all of them are joined;
     7.  which types take several files: the two decks and the summary, nobody else; the hint under the box for the two decks only;
     8.  the summary's own three-file way is as it was.

   AND, since handbook Part 192 ("Am not seeing multiple files upload yet" -- the owner, 2 Dec 2026: inside the installed app the phone's file picker hands over ONE
   file at a time, so the second part replaced the first):

     9.  ONE AT A TIME: part 1 chosen alone, then part 2 chosen alone: both are listed, the page says "2 files", and the upload is **the very slices that choosing
         both together makes**;
     10. the same file chosen again adds nothing and says so; a file of the same name with other contents is another file;
     11. Remove takes a file out (one left goes the single way again; none left empties the box); Clear all starts over;
     12. UPLOAD NEVER SENDS A PART FOR THE WHOLE: pressed while the files are still being read it sends NOTHING and says so (the page as it was sent the first file
         alone as the whole deck); pressed after, it sends the joined deck;
     13. the day summary's three segments added one at a time are the same upload as the three chosen together;
     14. "Add another file" opens the file chooser, and what is chosen there is added;
     15. on a phone's width the list fits, and every Remove is a finger's size.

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
const state = page => page.evaluate(() => {
  const pl = document.getElementById('pickedList');
  return { drop: document.getElementById('drop').textContent, msg: document.getElementById('msg').textContent, cls: document.getElementById('msg').className,
    sheetShown: !document.getElementById('sheetWrap').classList.contains('hide'), go: document.getElementById('go').textContent,
    listShown: !!pl && !pl.classList.contains('hide'),
    list: pl ? Array.from(pl.querySelectorAll('.pickrow span')).map(x => x.textContent) : [],
    head: pl && pl.querySelector('.pickhead') ? pl.querySelector('.pickhead').textContent : '' };
});
/** Choose files and wait until the page has either joined them or refused them. */
async function choose(page, files) {
  await page.setInputFiles('#file', files);
  await page.waitForFunction(() => /^\d+ files /.test(document.getElementById('drop').textContent) || document.getElementById('msg').className.indexOf('bad') >= 0, null, { timeout: 20000 }).catch(() => {});
  return state(page);
}
async function upload(page) {
  await page.click('#go');
  await page.waitForFunction(() => /^Done|^Failed|Choose a file|chosen for another|still being read/i.test(document.getElementById('msg').textContent) || document.getElementById('msg').className.indexOf('bad') >= 0, null, { timeout: 30000 }).catch(() => {});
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

/* ---- 3. refusals: words, nothing sent, the files stay listed, and taking the offending one out makes the rest go ---- */
async function refused(label, files, expect, typeValue = 'defaulters-current', fix = null) {
  await section(async () => {
  const { page, posts } = await open(typeValue);
  const s = await choose(page, files);
  check(label + ': refused in words', s.cls.indexOf('bad') >= 0 && expect.test(s.msg), JSON.stringify(s.msg));
  check(label + ': the box is empty again and the input holds nothing', /^Click to choose/.test(s.drop.trim()) && (await page.evaluate(() => document.getElementById('file').files.length)) === 0, JSON.stringify(s.drop));
  check(label + ': the files chosen are still listed, every one (a person takes the wrong one out)', s.listShown && s.list.length === files.length && files.every((f, i) => s.list[i] === (i + 1) + '. ' + f.name), JSON.stringify(s.list));
  const d = await upload(page);
  check(label + ': pressing Upload sends nothing and says the refusal again', posts.length === 0 && d.cls.indexOf('bad') >= 0 && expect.test(d.msg) && !/Choose a file first/.test(d.msg), 'posts ' + posts.length + ' ' + JSON.stringify(d.msg));
  if (fix) {
    await page.click('#pickedList [data-pick="' + fix.remove + '"]');
    await page.waitForFunction(w => w.test(document.getElementById('drop').textContent), fix.wait, { timeout: 20000 }).catch(() => {});
    const e = await upload(page);
    check(label + ': with that file taken out of the list the rest go', /^Done/.test(e.msg) && dataOf(posts).length === fix.rows, JSON.stringify(e.msg.slice(0, 120)) + ' rows ' + dataOf(posts).length);
  }
  await page.close();
  });
}
await refused('3a. other columns', [loanSystem('a.xlsx', deckRows(1, 50)), loanSystem('wrong.xlsx', deckRows(51, 50, ['REF#', 'FULLNAME', 'CONTACT#', 'DISB DATE', 'STATUS', 'D.S', 'D.C', 'BALANCE', 'ARREAS', 'TEAM']))],
  /wrong\.xlsx ina safu tofauti na faili la kwanza \(a\.xlsx\)[\s\S]*wrong\.xlsx has different columns from the first file \(a\.xlsx\)/, 'defaulters-current', { remove: 1, wait: /a\.xlsx/, rows: 50 });
await refused('3b. a customer in two files', [loanSystem('a.xlsx', deckRows(1, 100)), loanSystem('b.xlsx', deckRows(91, 100))],
  /^\S+ REF# 10 zipo kwenye faili zaidi ya moja \(mfano: 2200000091, 2200000092, 2200000093\)[\s\S]*10 REF# appear in more than one file[\s\S]*nothing was sent/);
await refused('3c. the same file twice', [loanSystem('a.xlsx', deckRows(1, 60)), loanSystem('a-copy.xlsx', deckRows(1, 60))], /REF# 60 zipo kwenye faili zaidi ya moja/);
await refused('3d. several sheets and none is Data', [loanSystem('a.xlsx', deckRows(1, 20)), xlsxFile('workbook.xlsx', [['Cover', [['x']]], ['Call Logs', deckRows(1, 5)], ['Staff', deckRows(1, 5)], ['Notes', [['y']]]])],
  /workbook\.xlsx ina karatasi 4 na hakuna inayojulikana kuwa ya wadaiwa[\s\S]*workbook\.xlsx has 4 sheets and none is clearly the deck/);
await refused('3e. an empty file', [loanSystem('a.xlsx', deckRows(1, 20)), csvFile('empty.csv', [HEAD])], /empty\.csv haina safu\. \/ empty\.csv has no rows\./);
await refused('3f. eleven files', Array.from({ length: 11 }, (_, i) => csvFile('p' + i + '.csv', deckRows(i * 10 + 1, 10))), /Umechagua faili 11; kiwango ni 10\. \/ You chose 11 files; the most is 10\./, 'defaulters-current', { remove: 10, wait: /^10 files /, rows: 100 });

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
  const t = await state(page);
  check('5. the type changed with two files chosen: the list starts over and the page says why', !t.listShown && t.list.length === 0 && /^Click to choose/.test(t.drop.trim()) && /Aina ya ripoti imebadilika[\s\S]*The report type changed: choose the files again/.test(t.msg), JSON.stringify(t));
  const d = await upload(page);
  check('5. and Upload sends nothing (nothing is chosen for this report)', posts.length === 0 && /Choose a file first/.test(d.msg), JSON.stringify(d.msg) + ' posts ' + posts.length);
  const again = await choose(page, [loanSystem('a.xlsx', deckRows(1, 100)), loanSystem('b.xlsx', deckRows(101, 100))]);
  const e = await upload(page);
  check('5. chosen again for Initial they go as joined, as the Initial report', /^2 files /.test(again.drop.trim()) && /^Done/.test(e.msg) && posts.length === 1 && posts[0].rows.length === 201 && posts[0].type === 'defaulters-initial', JSON.stringify(e.msg.slice(0, 100)) + ' posts ' + posts.length);
  // one file alone stays chosen across a change of type, as one file always did
  const one = await open('defaulters-current');
  await one.page.setInputFiles('#file', loanSystem('solo.xlsx', deckRows(1, 30)));
  await one.page.waitForFunction(() => document.getElementById('drop').textContent.indexOf('solo.xlsx') >= 0 && !document.getElementById('sheetWrap').classList.contains('hide'));
  await one.page.evaluate(() => { const s = document.getElementById('type'); s.value = 'defaulters-initial'; s.dispatchEvent(new Event('change')); });
  const kept = await state(one.page);
  const sent = await upload(one.page);
  check('5. ONE file stays chosen when the type changes (and is still in the list, since Initial takes several too)', /solo\.xlsx/.test(kept.drop) && kept.list.length === 1 && /^Done/.test(sent.msg) && one.posts.length === 1 && one.posts[0].type === 'defaulters-initial' && one.posts[0].rows.length === 31, JSON.stringify(kept) + ' ' + one.posts.length);
  await page.close(); await one.page.close();
});

/* ---- 6. a choice made while the last one is still being read ADDS to it ---- */
await section(async () => {
  const { page, posts } = await open('defaulters-current');
  await page.setInputFiles('#file', [loanSystem('big1.xlsx', deckRows(1, 4000)), loanSystem('big2.xlsx', deckRows(4001, 4000)), loanSystem('big3.xlsx', deckRows(8001, 4000))]);
  await page.setInputFiles('#file', csvFile('later.csv', deckRows(12001, 40)));
  await page.waitForFunction(() => /^4 files /.test(document.getElementById('drop').textContent), null, { timeout: 30000 }).catch(() => {});
  const s = await state(page);
  check('6. the later choice is ADDED: four files listed in the order they were chosen, 12,040 rows, ONE upload', /^4 files .{1,3} 12,040 rows$/.test(s.drop.trim()) && /4 files will go as ONE upload: 12,040 rows/.test(s.msg)
    && JSON.stringify(s.list) === JSON.stringify(['1. big1.xlsx', '2. big2.xlsx', '3. big3.xlsx', '4. later.csv']), JSON.stringify(s));
  const d = await upload(page);
  const sent = dataOf(posts);
  check('6. and what is uploaded is all four, once each, under one batch id', /^Done/.test(d.msg) && sent.length === 12040 && new Set(sent.map(r => r[0])).size === 12040 && new Set(posts.map(p => p.part && p.part.id)).size === 1 && sent[12039][0] === '2200012040', JSON.stringify(d.msg.slice(0, 80)) + ' rows ' + sent.length);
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

/* ---- 9. ONE AT A TIME, as the installed app's file picker hands them over ---- */
await section(async () => {
  const a = () => loanSystem('Defaulters Current part1.xlsx', deckRows(1, 2600)), b = () => loanSystem('Defaulters Current part2.xlsx', deckRows(2601, 1100));
  const { page, posts } = await open('defaulters-current');
  await page.setInputFiles('#file', a());
  await page.waitForFunction(() => document.getElementById('drop').textContent.indexOf('part1.xlsx') >= 0 && !document.getElementById('sheetWrap').classList.contains('hide'));
  const first = await state(page);
  check('9. the first part alone goes the single way (the sheet box) and is listed, with the way to add the next', first.sheetShown && first.listShown && JSON.stringify(first.list) === JSON.stringify(['1. Defaulters Current part1.xlsx'])
    && /Files chosen: 1/.test(first.head) && (await page.evaluate(() => !!document.getElementById('pickMore') && /Add another file/.test(document.getElementById('pickMore').textContent))), JSON.stringify(first));
  const s = await choose(page, b());
  check('9. the second part chosen ALONE is added: two files listed, 3,700 rows, ONE upload, no sheet box', /^2 files .{1,3} 3,700 rows$/.test(s.drop.trim()) && /2 files will go as ONE upload: 3,700 rows \(Defaulters Current part1\.xlsx 2,600 \+ Defaulters Current part2\.xlsx 1,100\)/.test(s.msg)
    && JSON.stringify(s.list) === JSON.stringify(['1. Defaulters Current part1.xlsx', '2. Defaulters Current part2.xlsx']) && !s.sheetShown && /Files chosen: 2/.test(s.head), JSON.stringify(s));
  check('9. nothing is sent by choosing', posts.length === 0, 'posts ' + posts.length);
  const d = await upload(page);
  const both = await open('defaulters-current');
  await choose(both.page, [a(), b()]);
  await upload(both.page);
  const strip = ps => ps.map(p => ({ ...p, part: p.part ? { ...p.part, id: 'x' } : p.part }));
  check('9. THE VERY SLICES THAT CHOOSING BOTH TOGETHER MAKES: the same requests, row for row and key for key (the batch id aside)', /^Done/.test(d.msg) && posts.length === 2 && both.posts.length === 2 && JSON.stringify(strip(posts)) === JSON.stringify(strip(both.posts)), posts.length + ' ' + both.posts.length);
  check('9. one batch id for both slices, and 3,700 customers, each once', posts.length === 2 && posts[0].part.id === posts[1].part.id && new Set(dataOf(posts).map(r => r[0])).size === 3700);
  await page.close(); await both.page.close();
});

/* ---- 10. the same file again; a file of the same name with other contents ---- */
await section(async () => {
  const { page } = await open('defaulters-current');
  await page.setInputFiles('#file', loanSystem('p1.xlsx', deckRows(1, 200)));
  await page.waitForFunction(() => document.getElementById('drop').textContent.indexOf('p1.xlsx') >= 0);
  await choose(page, loanSystem('p2.xlsx', deckRows(201, 200)));
  const s = await choose(page, loanSystem('p2.xlsx', deckRows(201, 200)));
  check('10. the same file chosen again adds nothing, and the page says so', s.list.length === 2 && /already chosen \(the same name and size\), not added/.test(s.head) && /lilishachaguliwa/.test(s.head) && /^2 files .{1,3} 400 rows$/.test(s.drop.trim()) && s.cls.indexOf('ok') >= 0, JSON.stringify(s));
  const t = await choose(page, loanSystem('p2.xlsx', deckRows(401, 150)));
  check('10. a file of the same NAME with other contents is another file: three listed, 550 rows', t.list.length === 3 && /^3 files .{1,3} 550 rows$/.test(t.drop.trim()), JSON.stringify(t));
  await page.close();
});

/* ---- 11. Remove and Clear all ---- */
await section(async () => {
  const { page, posts } = await open('defaulters-current');
  await page.setInputFiles('#file', loanSystem('p1.xlsx', deckRows(1, 200)));
  await page.waitForFunction(() => document.getElementById('drop').textContent.indexOf('p1.xlsx') >= 0);
  await choose(page, loanSystem('p2.xlsx', deckRows(201, 300)));
  await page.click('#pickedList [data-pick="0"]');
  await page.waitForFunction(() => document.getElementById('drop').textContent.indexOf('p2.xlsx') >= 0 && !document.getElementById('sheetWrap').classList.contains('hide'), null, { timeout: 20000 }).catch(() => {});
  const one = await state(page);
  check('11. Remove takes that file out: the other is left, alone, the single way again (its sheet box), and no joined sentence stays', JSON.stringify(one.list) === JSON.stringify(['1. p2.xlsx']) && one.sheetShown && !/ONE upload/.test(one.msg) && !/files/.test(one.drop), JSON.stringify(one));
  const d = await upload(page);
  check('11. and what goes is that file alone (300 customers, one request, not a part of a batch)', /^Done/.test(d.msg) && posts.length === 1 && posts[0].rows.length === 301 && !posts[0].part && posts[0].rows[1][0] === '2200000201', JSON.stringify(d.msg.slice(0, 80)));
  await page.click('#pickedList [data-pick="0"]');
  const none = await state(page);
  const e = await upload(page);
  check('11. the last one removed: the list goes, the box is empty, Upload says to choose a file', !none.listShown && /^Click to choose/.test(none.drop.trim()) && !none.sheetShown && /Choose a file first/.test(e.msg) && posts.length === 1, JSON.stringify(none) + ' ' + e.msg);
  await choose(page, [loanSystem('q1.xlsx', deckRows(1, 100)), loanSystem('q2.xlsx', deckRows(101, 100))]);
  await page.click('#pickClear');
  const cleared = await state(page);
  check('11. Clear all: nothing listed, the box empty, no message left, nothing joined', !cleared.listShown && cleared.list.length === 0 && /^Click to choose/.test(cleared.drop.trim()) && cleared.msg === '' && (await page.evaluate(() => window.deckMulti === null && window.picked_.length === 0)), JSON.stringify(cleared));
  await page.close();
});

/* ---- 12. UPLOAD NEVER SENDS A PART FOR THE WHOLE ---- */
await section(async () => {
  const { page, posts } = await open('defaulters-current');
  // every workbook takes 1.2 seconds to open, as a big one does on a phone
  await page.evaluate(() => { const real = window.readWorkbook; window.readWorkbook = f => new Promise(r => setTimeout(r, 1200)).then(() => real(f)); });
  await page.setInputFiles('#file', [loanSystem('part1.xlsx', deckRows(1, 500)), loanSystem('part2.xlsx', deckRows(501, 500))]);
  await page.waitForTimeout(300);
  await page.click('#go');
  await page.waitForTimeout(700);
  const mid = await state(page);
  check('12. Upload pressed WHILE the two files are being read sends NOTHING', posts.length === 0, 'posts ' + posts.length + ' rows ' + posts.map(p => p.rows.length).join(','));
  check('12. and says the files are still being read, in both languages', /Faili bado zinasomwa[\s\S]*The files are still being read: wait a moment, then press Upload again\./.test(mid.msg) && mid.go === 'Upload', JSON.stringify(mid));
  await page.waitForFunction(() => /^2 files /.test(document.getElementById('drop').textContent), null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1500);
  check('12. and that press sends nothing LATER either: the first file alone never goes as the whole deck once its read has finished', posts.length === 0, 'posts ' + posts.length + ' rows ' + posts.map(p => p.rows.length - 1).join(','));
  const d = await upload(page);
  check('12. pressed after the read, it sends the joined deck: 1,000 customers, both parts', /^Done/.test(d.msg) && dataOf(posts).length === 1000 && new Set(dataOf(posts).map(r => r[0])).size === 1000, JSON.stringify(d.msg.slice(0, 80)) + ' rows ' + dataOf(posts).length);
  // and the day summary: its segments are never sent one for all three either
  const sum = await open('defaulters-summary');
  const seg = (n, s2) => loanSystem(n, deckRows(s2 === 'default' ? 1 : s2 === 'expired' ? 101 : 201, 50), s2);
  await sum.page.evaluate(() => { const real = window.readWorkbook; window.readWorkbook = f => new Promise(r => setTimeout(r, 1200)).then(() => real(f)); });
  await sum.page.setInputFiles('#file', [seg('s-default.xlsx', 'default'), seg('s-expired.xlsx', 'expired'), seg('s-chronic.xlsx', 'chronic')]);
  await sum.page.waitForTimeout(300);
  await sum.page.click('#go');
  await sum.page.waitForTimeout(600);
  const smid = await state(sum.page);
  check('12. the day summary too: pressed during the read, nothing is sent and the page says so', sum.posts.length === 0 && /still being read/.test(smid.msg), 'posts ' + sum.posts.length + ' ' + JSON.stringify(smid.msg));
  await page.close(); await sum.page.close();
});

/* ---- 13. the day summary's segments, one at a time ---- */
await section(async () => {
  const seg = (n, s2) => loanSystem(n, deckRows(s2 === 'default' ? 1 : s2 === 'expired' ? 101 : 201, 50), s2);
  const { page, posts } = await open('defaulters-summary');
  await page.setInputFiles('#file', seg('s-default.xlsx', 'default'));
  await page.waitForFunction(() => document.getElementById('drop').textContent.indexOf('s-default.xlsx') >= 0);
  await page.setInputFiles('#file', seg('s-expired.xlsx', 'expired'));
  await page.waitForFunction(() => /^2 files: /.test(document.getElementById('drop').textContent), null, { timeout: 20000 }).catch(() => {});
  await page.setInputFiles('#file', seg('s-chronic.xlsx', 'chronic'));
  await page.waitForFunction(() => /^3 files: /.test(document.getElementById('drop').textContent), null, { timeout: 20000 }).catch(() => {});
  const s = await state(page);
  check('13. three segments added one at a time: named, dated, all present, listed', /^3 files: default \+ expired \+ chronic/.test(s.drop.trim()) && /2026-11-30/.test(s.drop + s.msg) && s.list.length === 3 && s.cls.indexOf('ok') >= 0, JSON.stringify(s));
  await upload(page);
  const together = await open('defaulters-summary');
  await together.page.setInputFiles('#file', [seg('s-default.xlsx', 'default'), seg('s-expired.xlsx', 'expired'), seg('s-chronic.xlsx', 'chronic')]);
  await together.page.waitForFunction(() => /^3 files: /.test(document.getElementById('drop').textContent), null, { timeout: 20000 }).catch(() => {});
  await upload(together.page);
  check('13. the same one request as the three chosen together (150 rows)', posts.length === 1 && together.posts.length === 1 && posts[0].rows.length === 151 && JSON.stringify(posts[0]) === JSON.stringify(together.posts[0]), posts.length + ' ' + together.posts.length);
  // one segment in two files (the same export saved under two names) would be summed twice: refused, nothing sent, and one taken out makes it go
  const dup = await open('defaulters-summary');
  await dup.page.setInputFiles('#file', seg('s-default.xlsx', 'default'));
  await dup.page.waitForFunction(() => document.getElementById('drop').textContent.indexOf('s-default.xlsx') >= 0);
  await dup.page.setInputFiles('#file', loanSystem('s-default (1).xlsx', deckRows(301, 61), 'default'));
  await dup.page.waitForFunction(() => document.getElementById('msg').className.indexOf('bad') >= 0, null, { timeout: 20000 }).catch(() => {});
  const ds = await state(dup.page);
  const dd = await upload(dup.page);
  check('13. ONE SEGMENT IN TWO FILES IS REFUSED: in words, both still listed, and Upload sends nothing', ds.cls.indexOf('bad') >= 0 && /Sehemu "default" ipo kwenye faili mbili[\s\S]*The segment "default" is in two files/.test(ds.msg) && ds.list.length === 2
    && dup.posts.length === 0 && /The segment "default" is in two files/.test(dd.msg), JSON.stringify(ds) + ' posts ' + dup.posts.length);
  await dup.page.click('#pickedList [data-pick="1"]');
  await dup.page.waitForFunction(() => document.getElementById('drop').textContent.indexOf('s-default.xlsx') >= 0, null, { timeout: 20000 }).catch(() => {});
  const de = await upload(dup.page);
  check('13. with the second one taken out the first goes alone (50 rows)', /^Done/.test(de.msg) && dup.posts.length === 1 && dup.posts[0].rows.length === 51, JSON.stringify(de.msg.slice(0, 80)) + ' posts ' + dup.posts.length);
  // a read for an older choice says nothing: three being read, one taken out meanwhile -> what is sent is the two that are listed
  const late = await open('defaulters-summary');
  await late.page.evaluate(() => { const real = window.readWorkbook; let n = 0; window.readWorkbook = f => { const mine = ++n; return new Promise(r => setTimeout(r, mine <= 3 ? 1500 : 100)).then(() => real(f)); }; });
  await late.page.setInputFiles('#file', [seg('s-default.xlsx', 'default'), seg('s-expired.xlsx', 'expired'), seg('s-chronic.xlsx', 'chronic')]);
  await late.page.waitForTimeout(200);
  await late.page.click('#pickedList [data-pick="2"]');
  await late.page.waitForTimeout(2600);
  const ls = await state(late.page);
  await upload(late.page);
  check('13. a slow read of an OLDER choice never replaces the newer one: two listed, two named on the box, two sent (100 rows)', ls.list.length === 2 && /^2 files: default \+ expired/.test(ls.drop.trim()) && late.posts.length === 1 && late.posts[0].rows.length === 101, JSON.stringify(ls) + ' rows ' + late.posts.map(q => q.rows.length).join(','));
  await page.close(); await together.page.close(); await dup.page.close(); await late.page.close();
});

/* ---- 14. "Add another file" opens the chooser ---- */
await section(async () => {
  const { page } = await open('defaulters-initial');
  await page.setInputFiles('#file', csvFile('i1.csv', deckRows(1, 70)));
  await page.waitForFunction(() => document.getElementById('drop').textContent.indexOf('i1.csv') >= 0);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 8000 }), page.click('#pickMore')]);
  check('14. the button opens the file chooser, and it may take several', !!chooser && chooser.isMultiple() === true);
  await chooser.setFiles(csvFile('i2.csv', deckRows(71, 30)));
  await page.waitForFunction(() => /^2 files /.test(document.getElementById('drop').textContent), null, { timeout: 20000 }).catch(() => {});
  const s = await state(page);
  check('14. and what is chosen there is added', JSON.stringify(s.list) === JSON.stringify(['1. i1.csv', '2. i2.csv']) && /^2 files .{1,3} 100 rows$/.test(s.drop.trim()), JSON.stringify(s));
  await page.close();
});

/* ---- 15. on a phone ---- */
await section(async () => {
  const { page } = await open('defaulters-current');
  await page.setViewportSize({ width: 390, height: 800 });
  await page.setInputFiles('#file', loanSystem('Defaulters Current 2026-11-30 part one of two (10000 rows).xlsx', deckRows(1, 120)));
  await page.waitForFunction(() => document.getElementById('drop').textContent.indexOf('part one') >= 0);
  await choose(page, loanSystem('Defaulters Current 2026-11-30 part two of two (3204 rows).xlsx', deckRows(121, 80)));
  const m = await page.evaluate(() => {
    const pl = document.getElementById('pickedList'), r = pl.getBoundingClientRect();
    const btns = Array.from(pl.querySelectorAll('button')).map(b => { const q = b.getBoundingClientRect(); return { h: Math.round(q.height), right: Math.round(q.right), text: b.textContent }; });
    return { w: document.documentElement.scrollWidth, vw: window.innerWidth, right: Math.round(r.right), btns };
  });
  check('15. at 390 pixels nothing runs off the side (no sideways scroll, the list inside the card)', m.w <= m.vw && m.right <= m.vw && m.btns.every(b => b.right <= m.vw), JSON.stringify(m));
  check('15. every Remove, Add another and Clear all is a finger\'s size (40 pixels or more)', m.btns.length === 4 && m.btns.every(b => b.h >= 40), JSON.stringify(m.btns));
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'upload-picked-390.png'), fullPage: true });
  await page.close();
});

await browser.close(); srv.close();
if (errs.length) fail.push('page errors: ' + errs.join(' | '));
console.log(ok.map(s => 'ok    ' + s).join('\n'));
console.log(fail.map(s => 'FAIL  ' + s).join('\n'));
console.log(`\n${ok.length} passed, ${fail.length} failed`);
process.exit(fail.length ? 1 : 0);
