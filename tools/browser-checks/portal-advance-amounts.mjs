/* Drives the REAL public/app.html in a real browser, against a stub /api/portal, to prove the
   salary-advance amounts card on the Advance report (handbook Part 204) works where people use
   it: a finance manager (or an admin) edits, removes and adds amounts, saves, undoes; a draft
   survives a table repaint; a refused save keeps the draft and says why; a holder of the report
   who may not change the list reads it and nothing else.
   SINCE PART 206 THE AMOUNTS ARE SET FOR EACH ROLE: this check's stub sends no roles, so the card here is the GENERAL list alone (no role is chosen, and the
   save names no role). The role box, a role's own list and the request screen are proved against the real server code in portal-advance-amounts-roles.mjs.

     "i want to manage salary advance ranges at advance report tab where i can adjust and
      remover the 200,000 or add more to the list" -- the owner, 8 Dec 2026

   Lives OUTSIDE test/ on purpose (it needs a browser). To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-advance-amounts.mjs

   CHROME overrides the browser path. SHOTS=<dir> saves a picture of the card on each width.
   Exit code 0 = everything passed. */
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const APP = fs.readFileSync(path.join(ROOT, 'public/app.html'), 'utf8');
const SHOTS = process.env.SHOTS || '';

// --- the stub's own state, changed by the steps below ------------------------------------------
const calls = [];                 // every portal fn the page asked for, in order
const saves = [];                 // every advAmountsSave body the page sent, the refused ones too
let amounts = ['50000', '100000', '150000', '200000'];   // what the database holds
let can = true;                   // whether this pass may change the list (Finance or an admin)
let saveFails = null;             // a refusal text the next save gets (the server's own words)

function report() {
  return { ok: true, on: true, note: null, from: '2026-12-01', to: '2026-12-08', approval: 'ALL',
    approvals: ['ALL', 'Pending', 'Approved', 'Disapproved'], count: 0, amount: 0, approved: 0, approvedAmount: 0,
    summary: [], rows: [], zones: ['LAKE ZONE'], month: '2026-12', openDecided: 0,
    monthState: { month: '2026-12', closed: false, finalized: false, reopenUntil: null, open: true }, canFinalize: can,
    desk: { admin: false, finance: can, roles: [can ? 'FINANCE' : 'GMO'], supervises: [], zones: [] },
    routingOn: true, routingNote: null,
    amounts: amounts.map(Number), amountsSource: 'saved', canAmounts: can, amountsRule: { min: 1000, max: 10000000, count: 12 } };
}
function answer(fn, args) {
  calls.push(fn);
  if (fn === 'advReport') return report();
  if (fn === 'advAmountsSave') {
    saves.push(args);                                   // recorded before the refusal, so a refused save is seen too
    if (saveFails) { const why = saveFails; saveFails = null; return { __status: 400, ok: false, error: why }; }
    const nums = (args.amounts || []).map(x => Number(String(x).replace(/,/g, '')));
    amounts = nums.slice().sort((a, b) => a - b).map(String);
    return { ok: true, amounts: amounts.map(Number), saved: true };
  }
  if (fn === 'notifications') return { ok: true, unseen: 0, seenAt: '', items: [] };
  if (fn === 'settings') return { ok: true, rows: [] };
  return { ok: true, rows: [] };
}
const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/' || u.pathname.startsWith('/app') || u.pathname === '/dashboard') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(APP); return; }
  if (u.pathname.startsWith('/mod/')) {
    const f = path.join(ROOT, 'public', u.pathname);
    if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(fs.readFileSync(f)); return; }
  }
  if (u.pathname === '/api/me') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, build: null })); return; }
  if (u.pathname === '/api/call') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true })); return; }
  if (u.pathname === '/api/portal') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', () => {
      const { fn, args } = JSON.parse(b || '{}');
      const out = answer(fn, args || {});
      // a save takes a moment, as a real one does: long enough to see the button is off while it runs
      setTimeout(() => { res.writeHead(out.__status || 200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out)); }, fn === 'advAmountsSave' ? 300 : 0);
    });
    return;
  }
  res.writeHead(404); res.end('');
});
await new Promise(r => srv.listen(0, r));
const base = 'http://127.0.0.1:' + srv.address().port;

const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [];
const check = (name, cond, extra) => (cond ? ok : fail).push(name + (extra ? ' -- ' + extra : ''));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function pass({ viewport, label, who }) {
  can = who.can; amounts = ['50000', '100000', '150000', '200000']; saves.length = 0; calls.length = 0; saveFails = null;
  const L = label;
  const page = await browser.newPage({ viewport });
  page.setDefaultTimeout(5000);            // a wait that never comes is a failed point, not a 30-second stop
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  const BENIGN = /favicon|status of 404|status of 400|ERR_FAILED|brand/;   // 400: this check's own refusal (a step below)
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  const toastText = () => page.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
  const val = i => page.$eval('[data-advamt-i="' + i + '"]', el => el.value).catch(() => null);
  const count = () => page.$$eval('#advAmtCard [data-advamt-i]', els => els.length);
  const saveOff = () => page.$eval('#advAmtSave', b => b.disabled).catch(() => null);
  const cardText = () => page.$eval('#advAmtCard', el => el.textContent).catch(() => '');
  // a step that cannot be done (a button that is not there, a wait that never ends) is named as a failed point, and the rest still runs
  const section = async (name, fn) => { try { await fn(); } catch (e) { fail.push(L + ': ' + name + ' -- could not finish: ' + String((e && e.message) || e).split('\n')[0].slice(0, 140)); } };

  await page.goto(base + '/');
  await page.evaluate((w) => { S.code = 'AMT1'; start({ name: 'AMOUNTS TEST', role: w.role, teams: ['KONGOWE'], teamCount: 1, tabs: w.tabs,
    ui: { presentSeconds: 30, refreshSeconds: 20, hintIntervalSeconds: 600, hintLifetimeSeconds: 12 } }); }, who);
  await page.waitForTimeout(500);
  await page.evaluate(() => go('advrep'));
  await page.waitForSelector('#advAmtCard', { timeout: 8000 });
  await page.waitForTimeout(300);

  // the card fits its own width on this screen (a phone is the narrow one)
  const box = await page.$eval('#advAmtCard', el => { const r = el.getBoundingClientRect(); return { right: r.right, vw: window.innerWidth }; });
  check(L + ': the card fits the screen width', box.right <= box.vw + 1, JSON.stringify(box));
  if (SHOTS) await (await page.$('#advAmtCard')).screenshot({ path: path.join(SHOTS, L.replace(/\s+/g, '-') + '-amounts.png') });

  if (!who.can) {
    // --- a holder of the report who may not change the list: the list as text, nothing to press
    check(L + ': the list is shown, not as boxes to change', (await count()) === 0);
    check(L + ': there is no Save button', (await page.$('#advAmtSave')) === null);
    check(L + ': and no box to add an amount', (await page.$('#advAmtNew')) === null);
    const t = await cardText();
    check(L + ': the amounts are shown in shillings', /TZS 50,000/.test(t) && /TZS 200,000/.test(t), t.slice(0, 160));
    check(L + ': the card says only Finance or an admin changes them', /Only Finance or an admin changes these amounts/.test(t));
    check(L + ': no script error', errs.length === 0, errs.join(' | '));
    await page.close();
    return;
  }

  // --- 1. what is on the card, and that Save waits for a change
  const vals = [0, 1, 2, 3].map(async i => val(i));
  const got = await Promise.all(vals);
  check(L + ': the card lists the four amounts, each in a box', (await count()) === 4 && same(got, ['50000', '100000', '150000', '200000']), JSON.stringify(got));
  check(L + ': Save is off until something changes', (await saveOff()) === true);
  check(L + ': the help line says how many of how many', /4 of 12 amounts/.test(await cardText()));

  // --- 2. change one amount and save it
  await section('2. change one amount and save it', async () => {
    await page.fill('[data-advamt-i="0"]', '60000');
    check(L + ': changing a box turns Save on', (await saveOff()) === false);
    await page.click('#advAmtSave');
    await page.waitForFunction(() => /Saved \(/.test((document.getElementById('toast') || {}).textContent || ''), null, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(600);
    check(L + ': ONE save goes out, with the list as typed', saves.length === 1 && same(saves[0].amounts, ['60000', '100000', '150000', '200000']), JSON.stringify(saves));
    check(L + ': the card shows the saved list again, with Save off', (await val(0)) === '60000' && (await saveOff()) === true, String(await val(0)));
  });
  // --- 3. remove the last amount (200,000) and save
  await section('3. remove the last amount and save', async () => {
    await page.click('[data-advamt-del="3"]');
    check(L + ': Remove takes the row off the card', (await count()) === 3);
    check(L + ': and turns Save on', (await saveOff()) === false);
    await page.click('#advAmtSave');
    await page.waitForFunction(() => /Saved \(/.test((document.getElementById('toast') || {}).textContent || ''), null, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(600);
    check(L + ': the save after Remove carries the three that are left', saves.length === 2 && same(saves[1].amounts, ['60000', '100000', '150000']), JSON.stringify(saves[1]));
    check(L + ': the help line now says 3 of 12', /3 of 12 amounts/.test(await cardText()));
  });
  // --- 4. add 200,000 back and save
  await section('4. add an amount back and save', async () => {
    await page.fill('#advAmtNew', '200000');
    await page.click('[data-advamt-add]');
    check(L + ': Add puts the new amount on the card', (await count()) === 4);
    await page.click('#advAmtSave');
    await page.waitForFunction(() => /Saved \(/.test((document.getElementById('toast') || {}).textContent || ''), null, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(600);
    check(L + ': the save after Add carries all four', saves.length === 3 && same(saves[2].amounts, ['60000', '100000', '150000', '200000']), JSON.stringify(saves[2]));
  });
  // --- 5. refusals the page can see at once: nothing is sent
  await section('5. refusals the page sees at once', async () => {
    await page.fill('#advAmtNew', '100000');
    await page.click('[data-advamt-add]');
    check(L + ': a duplicate is refused on the card, nothing is sent', /already on the list/.test(await toastText()) && saves.length === 3, await toastText());
    await page.fill('#advAmtNew', '12.5');
    await page.click('[data-advamt-add]');
    check(L + ': a value that is not a whole amount is refused on the card, nothing is sent', /Not a whole amount/.test(await toastText()) && saves.length === 3, await toastText());
  });
  // --- 6. a draft survives a table repaint (the search box, a sort: paint() rebuilds the screen)
  await section('6. a draft survives a table repaint', async () => {
    await page.fill('#advAmtNew', '');
    await page.fill('[data-advamt-i="0"]', '70000');
    await page.evaluate(() => paint(true));
    await page.waitForTimeout(200);
    check(L + ': a table repaint keeps the typed amount, and Save stays on', (await val(0)) === '70000' && (await saveOff()) === false, String(await val(0)));
  });
  // --- 7. the server refuses the save: the draft stays, Save comes back, and the words say why
  await section('7. the server refuses the save', async () => {
    saveFails = 'Kiasi kiko nje ya mipaka / Amount outside the limits';
    await page.click('#advAmtSave');
    await page.waitForFunction(() => /NOT saved/.test((document.getElementById('toast') || {}).textContent || ''), null, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(200);
    const refusal = await toastText();
    check(L + ': a refused save says NOT saved, and the server\'s reason', /NOT saved/.test(refusal) && /outside the limits/.test(refusal), refusal);
    check(L + ': the draft is still on the card, and Save is on again', (await val(0)) === '70000' && (await saveOff()) === false, String(await val(0)));
    check(L + ': the server received the attempt, and refused it', saves.length === 4 && saves[3].amounts[0] === '70000', JSON.stringify(saves[3]));
  });
  // --- 8. Undo puts back the saved list
  await section('8. Undo puts back the saved list', async () => {
    await page.click('[data-advamt-undo]');
    check(L + ': Undo puts back the saved list, and Save is off', (await val(0)) === '60000' && (await saveOff()) === true, String(await val(0)));
  });
  check(L + ': no script error', errs.length === 0, errs.join(' | '));
  await page.close();
}

await pass({ viewport: { width: 1366, height: 800 }, label: 'desktop finance', who: { can: true, role: 'FINANCE', tabs: ['advrep', 'advfinal'] } });
await pass({ viewport: { width: 390, height: 800 }, label: 'phone finance', who: { can: true, role: 'FINANCE', tabs: ['advrep', 'advfinal'] } });
await pass({ viewport: { width: 1366, height: 800 }, label: 'desktop reader', who: { can: false, role: 'GMO', tabs: ['advrep'] } });

await browser.close(); srv.close();
for (const s of ok) console.log('ok   ' + s);
for (const s of fail) console.log('FAIL ' + s);
console.log(fail.length ? '\n' + fail.length + ' FAILED' : '\nall ' + ok.length + ' passed');
process.exit(fail.length ? 1 : 0);
