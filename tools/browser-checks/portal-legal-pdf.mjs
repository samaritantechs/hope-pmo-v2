/* Drives the REAL public/app.html in a real browser, against a stub /api/portal, to prove the
   demand notice comes out of the Legal screen as a PDF FILE -- two pages, named after the
   customer -- and that no print dialog is involved anywhere.

     "Button on demands notices must be download not print"

   The PDF is made on the device from the letter's own HTML (noticePdf_ in public/mod/legal.js):
   html2canvas draws each page, jsPDF places it on A4 inside the letter's margins. That is
   browser work and can only be seen by doing it. The two libraries are pinned cdnjs URLs; here
   they are served from local copies (LIBS, fetched once with `npm pack`), so the check needs no
   internet -- and proves the page asks for exactly those two addresses.

   THE SERVING DATE IS REAL TEXT (28 Dec 2026): "can it be editable text not as picture? ... remember not to change absolutely
   anything in the pdf view and content". The letter is the REAL one (demandNoticeHtml, portal-core.js). Held here, against the
   file made the old way (the date left in the picture, which is also what the page falls back to): page two is the same bytes,
   page one differs only where the date is, the date is written back as text at that place, and the date is the only text.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       LIBS=/path/with/html2canvas.min.js+jspdf.umd.min.js node tools/browser-checks/portal-legal-pdf.mjs

   CHROME overrides the browser path. Exit code 0 = everything passed; 2 = NOT RUN, because the two library files are not
   in LIBS (it says which, and how to fetch them). */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const LIBS = process.env.LIBS || path.join(ROOT, '..', 'libs');
/* THE TWO FILES ARE LOOKED FOR BEFORE ANYTHING IS STARTED (27 Dec 2026). On a machine that had never fetched them, the first press on Download died inside this file's own
   stand-in for cdnjs with a "no such file" trace, which reads like a broken page and is only a folder that is not there. It is said in words now, with the way to fetch
   them, and the exit code is 2: not 0 (nothing was checked) and not 1 (nothing failed). They are kept OUTSIDE the repository on purpose: they are other people's code. */
const NEEDED = [['html2canvas.min.js', 'html2canvas@1.4.1'], ['jspdf.umd.min.js', 'jspdf@2.5.1']];
const absent = NEEDED.filter(n => !fs.existsSync(path.join(LIBS, n[0])));
if (absent.length) {
  console.log('NOT RUN: ' + absent.map(n => n[0]).join(' and ') + ' not found in ' + LIBS);
  console.log('They are the two pinned versions the page asks cdnjs for. Fetch each once, into a folder OUTSIDE the repository, and name that folder in LIBS:');
  for (const n of absent) console.log('  npm pack ' + n[1] + '   (the file is package/dist/' + n[0] + ' inside the .tgz it writes)');
  process.exit(2);
}
// (the browser library is asked for AFTER that look, so that the look itself needs nothing installed: npm test holds its words, test/kept-checks-runner.test.mjs)
const { chromium } = await import('playwright-core');
process.env.SUPABASE_URL ||= 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-key';
const { demandNoticeHtml } = await import('../../api/_lib/portal-core.js');
const APP = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');

const calls = [];
const ROW = { id: 'n1', notice_id: 'DN/2026/0001', notice_date: '2026-10-19', full_name: 'AMINA JUMA', ref: '22171109841', team: 'KONGOWE', contact: '0712000001',
  notice_days: 7, paid_count: 3, ds: '3/12', arrears_at_notice: 1250000, arrears_now: 1100000, arrears_down: 150000, rec_pct: 12, paid_since: 150000, paid_n: 2, paid_n_phone: 1,
  last_paid: '2026-10-18', total_demand: 1250000, fine: 50000, principal_remaining: 900000, notice_state: 'served', issued_by: 'LEGAL ONE', created_at: '2026-10-19T08:00:00Z', letter_kept: true };
/* The letter itself, as the server writes it, for a made-up loan: the logo, stamp and signature are drawings held inside it. */
const art = (w, h, body) => 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`).toString('base64');
const BRAND = {
  logo: art(170, 64, '<rect width="170" height="64" fill="#1a56db"/><text x="85" y="40" font-size="22" text-anchor="middle" fill="#fff">LOGO</text>'),
  stamp: art(170, 170, '<circle cx="85" cy="85" r="78" fill="none" stroke="#1a56db" stroke-width="7"/><text x="85" y="92" font-size="22" text-anchor="middle" fill="#1a56db">MUHURI</text>'),
  sign: art(150, 50, '<path d="M5 35C35 0 50 60 80 25S120 10 145 30" fill="none" stroke="#123456" stroke-width="3"/>'),
  signatory: 'LEGAL ONE', title: 'MWANASHERIA'
};
const DATE = '19/10/2026';
const LETTER = demandNoticeHtml({ name: ROW.full_name, noticeId: ROW.notice_id, noticeDate: ROW.notice_date, contact: ROW.contact, team: ROW.team,
  location: 'MBAGALA', region: 'DAR ES SALAAM', days: 7, disb: '2026-07-01', expiry: '2026-10-01', principal: 1000000, weeklyInst: 108000,
  totalLoan: 1300000, totalPaid: 325000, paidCount: 3, principalRemaining: 975000, ratePct: 2, fine: 50000, totalDemand: 1250000,
  ref: ROW.ref, guarantorName: 'G ONE', guarantorContact: '0713000001', phone: '0712000002' }, BRAND);
function answer(fn, args) {
  calls.push(fn);
  if (fn === 'demandNotices') return { ok: true, rows: [ROW], count: 1, demanded: 1250000, fines: 50000, recovery: 150000, recoveryPct: 12, owed: 1250000, cleared: 0, asOf: '2026-10-19',
    paymentsOn: true, paidSince: 150000, paymentsKept: true, legal: { on: false }, brand: { logo: true, stamp: true, sign: true, who: 'X', title: 'Y', phone: '0700' }, today: '2026-10-19' };
  if (fn === 'demandNoticePrint') return { ok: true, html: LETTER, rebuilt: false };
  if (fn === 'addDemandNotice') return { ok: true, noticeId: 'DN/2026/0002', html: LETTER };
  if (fn === 'legalFind') return { ok: true, rows: [], minDc: 2 };                 // a bare REF of six digits or more previews straight away
  if (fn === 'legalPreview') return { ok: true, found: true, ref: args.ref, full_name: 'AMINA JUMA', eligible: true, servedToday: [], served: [], dc: 3, minDc: 2,
    disb_date: '2026-07-01', expire_date: '2026-10-01', guarantor_name: 'G ONE', guarantor_contact: '0713000001', team: 'KONGOWE', contact: '0712000001', arrears: 1250000, ds: '3/12' };
  if (fn === 'notifications') return { ok: true, unseen: 0, seenAt: '', items: [] };
  return { ok: true, rows: [] };
}
const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/' || u.pathname.startsWith('/app') || u.pathname === '/dashboard') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(APP); return; }
  if (u.pathname.startsWith('/mod/')) { const f = path.join(ROOT, 'public', u.pathname); if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(fs.readFileSync(f)); return; } }
  if (u.pathname === '/api/me') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, build: null })); return; }
  if (u.pathname === '/api/call') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true })); return; }
  if (u.pathname === '/api/portal') { let b = ''; req.on('data', c => b += c); req.on('end', () => { const { fn, args } = JSON.parse(b || '{}'); res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(answer(fn, args || {}))); }); return; }
  res.writeHead(404); res.end('');
});
await new Promise(r => srv.listen(0, r));
const base = 'http://127.0.0.1:' + srv.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 390, height: 800 } });
const page = await ctx.newPage();
const libHits = [];
await page.route('https://cdnjs.cloudflare.com/**', route => {
  const url = route.request().url(); libHits.push(url);
  const f = /html2canvas/.test(url) ? 'html2canvas.min.js' : /jspdf/.test(url) ? 'jspdf.umd.min.js' : null;
  if (!f) return route.abort();
  route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(LIBS, f)) });
});
const errs = [];
page.on('pageerror', e => errs.push(String(e)));
const BENIGN = /favicon|status of 404|ERR_FAILED|brand/;
page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
const ok = [], fail = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + extra : ''));
const toastText = () => page.evaluate(() => { const t = document.getElementById('toast'); return t && t.style.display !== 'none' ? t.textContent : ''; });

await page.goto(base + '/');
await page.evaluate(() => { S.code = 'LEGAL1'; start({ name: 'LEGAL ONE', role: 'LEGAL', teams: null, teamCount: 0, tabs: ['dashboard', 'legal'],
  ui: { presentSeconds: 30, refreshSeconds: 20, hintIntervalSeconds: 600, hintLifetimeSeconds: 12 } }); });
await page.waitForTimeout(400);
// Any print would go through printHtml -- it is replaced here so a call to it is a visible failure.
await page.evaluate(() => { window.__printed = 0; window.printHtml = function(){ window.__printed++; }; });

// --- 1. the register opens with download wording, and the details pane has a Download button
await page.evaluate(() => go('legal'));
await page.waitForSelector('#newNotice', { timeout: 8000 });
await page.waitForTimeout(300);
const bar = await page.evaluate(() => document.getElementById('view').textContent);
check('the register says download, not print', /download its PDF/.test(bar) && !/kupakua/.test(bar) && !/Save as PDF/.test(bar) && !/kuchapisha/.test(bar));
await page.evaluate(() => lgDetails(S.rows[0]));
await page.waitForSelector('#lgDoPrint', { timeout: 4000 });
check('the details pane\'s button is Download PDF', /^Download PDF$/.test((await page.evaluate(() => document.getElementById('lgDoPrint').textContent)).trim()));
// "Replace Marejesho / Paid (of 12) with DS (default summary)": the deck's D.S, no paid-of-12 count.
const pane = await page.evaluate(() => document.body.textContent);
check('the details pane shows DS (default summary) and no paid-of-12 count', /DS \(default summary\)\s*3\/12/.test(pane) && !/\(of 12\)/.test(pane) && !/Marejesho \/ Paid/.test(pane),
  (pane.match(/DS \(default summary\).{0,12}/) || ['no DS row'])[0] + ' | ' + (pane.match(/.{0,40}(\(of 12\)|Marejesho \/ Paid).{0,20}/) || [''])[0]);

// --- 2. pressing it makes a two-page PDF named after the customer, with no print dialog
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('#lgDoPrint')]);
const file = await dl.path();
const bytes = fs.readFileSync(file);
if (process.env.KEEP) fs.copyFileSync(file, process.env.KEEP);                 // KEEP=/some/dir/letter.pdf to look at it
const text = bytes.toString('latin1');
check('a file is downloaded, named after the customer', dl.suggestedFilename() === 'AMINA JUMA.pdf', dl.suggestedFilename());
check('and it is a PDF', text.startsWith('%PDF-'), text.slice(0, 8));
const pages = (text.match(/\/Type\s*\/Page[^s]/g) || []).length;
check('of exactly two pages', pages === 2, 'pages=' + pages);
check('of a size that travels on WhatsApp', bytes.length > 20000 && bytes.length < 2500000, bytes.length + ' bytes');
check('the two libraries were asked for from their pinned cdnjs addresses, once each',
  libHits.length === 2 && libHits.some(u => u.endsWith('/html2canvas/1.4.1/html2canvas.min.js')) && libHits.some(u => u.endsWith('/jspdf/2.5.1/jspdf.umd.min.js')), JSON.stringify(libHits));
check('no print dialog was involved', (await page.evaluate(() => window.__printed)) === 0 && calls.includes('demandNoticePrint'));
check('nothing was reported missing from the letter', !/Barua imetoka bila/.test(await toastText()), await toastText());
check('the button is back', !(await page.evaluate(() => document.getElementById('lgDoPrint').disabled)));
check('the hidden frame is gone again', (await page.evaluate(() => document.querySelectorAll('iframe[aria-hidden]').length)) === 0);
const native = () => page.evaluate(() => /\[native code\]/.test(String(CanvasRenderingContext2D.prototype.fillText)));
const noPics = t => t.replace(/\/DCTDecode[^>]*>>\s*stream\r?\n[\s\S]*?\r?\nendstream/g, '/DCTDecode');   // a picture's bytes can spell anything
const dateAsText = t => noPics(t).includes('(' + DATE + ') Tj') && (noPics(t).match(/[)\]>]\s*T[jJ]\b/g) || []).length === 1;
check('the serving date is ordinary text in the file, and the only text in it', dateAsText(text), (noPics(text).match(/\([^)]*\)\s*T[jJ]\b/g) || ['no text']).join(' | '));
check('in the computer\'s own Verdana, or the reader\'s own Helvetica Bold, with no font carried in the file',
  /\/BaseFont \/(Helvetica|Verdana)-Bold/.test(text) && !/\/FontFile/.test(text), (text.match(/\/BaseFont \/[\w,-]+/g) || []).join(' '));
check('nothing said about the date', !/could not be made editable|Tarehe haikuweza/.test(await toastText()), await toastText());
check('the canvas is as the browser made it again', await native());

// The file made the old way: the date is left in the picture (the page's own fallback), so it says so.
await page.evaluate(() => { window.__re = NOTICE_DATE_RE; NOTICE_DATE_RE = /^never$/; });
const [dlOld] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('#lgDoPrint')]);
const oldBytes = fs.readFileSync(await dlOld.path());
if (process.env.KEEP) fs.copyFileSync(await dlOld.path(), process.env.KEEP + '.old.pdf');
const oldToast = await toastText();
check('a date that cannot be told apart: the letter still comes, and the page says the date stayed in the picture',
  dlOld.suggestedFilename() === dl.suggestedFilename() && /could not be made editable|Tarehe haikuweza/.test(oldToast) && !/ T[jJ]\b/.test(noPics(oldBytes.toString('latin1'))), oldToast);
await page.evaluate(() => { NOTICE_DATE_RE = window.__re; });

const jpegs = b => { const out = []; let i = 0; while ((i = b.indexOf(Buffer.from([0xff, 0xd8, 0xff]), i)) >= 0) { const e = b.indexOf(Buffer.from([0xff, 0xd9]), i + 3); out.push(b.subarray(i, e + 2)); i = e + 2; } return out; };
const [n1, n2] = jpegs(bytes), [o1, o2] = jpegs(oldBytes);
check('each file holds two page pictures', jpegs(bytes).length === 2 && jpegs(oldBytes).length === 2);
check('page two is the same picture, byte for byte', !!n2 && !!o2 && n2.equals(o2), (n2 || '').length + ' against ' + (o2 || '').length);
const seen = await page.evaluate(async ({ a, b, letter }) => {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;left:-10000px;top:0;width:900px;height:1400px;border:0';
  document.body.appendChild(f);
  const doc = f.contentWindow.document; doc.open(); doc.write(letter); doc.close();
  await new Promise(r => { if (doc.readyState === 'complete') r(); else f.contentWindow.addEventListener('load', r); });
  const fp = doc.querySelector('.first-page'); fp.style.zoom = ''; fp.style.transform = ''; fp.style.height = '';
  const d = fp.querySelector('.header strong:last-of-type'), r = d.getBoundingClientRect(), o = fp.getBoundingClientRect();
  const box = { x0: (r.left - o.left) * 2, y0: (r.top - o.top) * 2, x1: (r.right - o.left) * 2, y1: (r.bottom - o.top) * 2, word: d.textContent.trim() };
  f.remove();
  const load = async src => { const im = new Image(); im.src = 'data:image/jpeg;base64,' + src; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return { w: im.width, h: im.height, d: g.getImageData(0, 0, im.width, im.height).data }; };
  const A = await load(a), B = await load(b);
  let outside = 0, inside = 0, inkNew = 0, inkOld = 0;
  if (A.w === B.w && A.h === B.h) for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) {
    const i = (y * A.w + x) * 4, near = x >= box.x0 - 17 && x <= box.x1 + 17 && y >= box.y0 - 17 && y <= box.y1 + 17;
    if (A.d[i] !== B.d[i] || A.d[i + 1] !== B.d[i + 1] || A.d[i + 2] !== B.d[i + 2]) near ? inside++ : outside++;
    if (x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1) { if (A.d[i] < 128) inkNew++; if (B.d[i] < 128) inkOld++; }
  }
  return { same: A.w === B.w && A.h === B.h, w: A.w, h: A.h, box, outside, inside, inkNew, inkOld };
}, { a: (n1 || Buffer.alloc(0)).toString('base64'), b: (o1 || Buffer.alloc(0)).toString('base64'), letter: LETTER });
check('page one is the same size', seen.same, seen.w + 'x' + seen.h);
check('and differs only where the date is', seen.outside === 0 && seen.inside > 0, JSON.stringify(seen));
check('the old picture has the date there, the new one has nothing', seen.box.word === DATE && seen.inkOld > 100 && seen.inkNew === 0, seen.inkOld + ' dark points before, ' + seen.inkNew + ' now');
// Where the text is written: read back from the file, and turned into the picture's own points.
const cm = /q\n([\d.]+) 0 0 ([\d.]+) ([\d.]+) ([\d.]+) cm\n\/P Do/.exec(text), tm = /1 0 0 1 ([\d.]+) ([\d.]+) Tm\n/.exec(text);
const at = cm && tm ? { x: (tm[1] - cm[3]) / cm[1] * seen.w, y: (Number(cm[4]) + Number(cm[2]) - tm[2]) / cm[2] * seen.h } : null;
check('the text starts where the date was drawn, on its line', !!at && Math.abs(at.x - seen.box.x0) < 6 && at.y > seen.box.y0 + 8 && at.y < seen.box.y1 + 2, JSON.stringify(at) + ' against ' + JSON.stringify(seen.box));

// A computer with the letter's own face: the date is written in it, by name (its measure is faked here; this machine has none).
await page.evaluate(() => { const m = CanvasRenderingContext2D.prototype.measureText; window.__measure = m;
  CanvasRenderingContext2D.prototype.measureText = function (s) { const r = m.call(this, s); return s === 'mmmwwwlli0123456789/' && /Verdana/.test(this.font) ? { width: r.width + 40 } : r; }; });
const [dlV] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('#lgDoPrint')]);
const v = fs.readFileSync(await dlV.path()).toString('latin1');
await page.evaluate(() => { CanvasRenderingContext2D.prototype.measureText = window.__measure; });
check('with Verdana on the computer the date is written in Verdana Bold, named and not carried',
  /\/BaseFont \/Verdana-Bold/.test(v) && /\/Widths \[/.test(v) && /\/FontDescriptor \d+ 0 R/.test(v) && !/\/FontFile/.test(v) && dateAsText(v));
// The letter's file reads as a PDF should: every object is where the table says it is.
const table = v.slice(v.lastIndexOf('\nxref\n') + 1), rows = [...table.matchAll(/^(\d{10}) 00000 n $/gm)].map(m => Number(m[1]));
check('the file\'s own table of objects points at them', rows.length >= 10 && rows.every((o, i) => v.startsWith((i + 1) + ' 0 obj\n', o)), rows.length + ' objects');

// Two letters asked for at once are drawn one after the other: each keeps its date, and the canvas is left as it was.
const both = [];
const take = d => both.push(d);
page.on('download', take);
await page.evaluate(() => { lgDownload('n1'); lgDownload('n1'); });
for (let i = 0; i < 100 && both.length < 2; i++) await page.waitForTimeout(300);
page.off('download', take);
const texts = await Promise.all(both.map(async d => fs.readFileSync(await d.path()).toString('latin1')));
check('two letters at once each carry their date as text', texts.length === 2 && texts.every(dateAsText), texts.length + ' files');
check('and the canvas is as the browser made it', await native());

// --- 3. a second download does not fetch the libraries again
libHits.length = 0;
const [dl2] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('#lgDoPrint')]);
check('a second letter downloads without fetching the libraries again', libHits.length === 0 && dl2.suggestedFilename() === 'AMINA JUMA.pdf');

// --- 4. issuing a new notice downloads the letter too
await page.evaluate(() => closeDrawer());
await page.evaluate(() => lgIssue());
await page.waitForSelector('#lgQ', { timeout: 4000 });
await page.fill('#lgQ', '22171109841');
await page.click('#lgLoad');
await page.waitForSelector('#lgGo', { timeout: 8000 });
const goLabel = await page.evaluate(() => document.getElementById('lgGo').textContent);
check('the issue button says Issue & download PDF, with no print-dialog note', /^Issue & download PDF$/.test(goLabel.trim()) && !/Save as PDF/.test(await page.evaluate(() => document.getElementById('lgPrev').textContent)), goLabel);
const prev = await page.evaluate(() => document.getElementById('lgPrev').textContent);
check('the preview shows DS (default summary), not a paid-of-12 count', /DS \(default summary\)\s*3\/12/.test(prev) && !/\/ 12/.test(prev) && !/Marejesho \/ Paid/.test(prev), prev.slice(0, 160));
const [dl3] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('#lgGo')]);
check('issuing a notice downloads its letter', dl3.suggestedFilename() === 'AMINA JUMA.pdf' && calls.includes('addDemandNotice'));
check('still no print dialog', (await page.evaluate(() => window.__printed)) === 0);

check('no script errors', errs.length === 0, errs.join(' | '));
await browser.close(); srv.close();
for (const o of ok) console.log('ok   ' + o);
for (const f of fail) console.log('FAIL ' + f);
console.log(ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
