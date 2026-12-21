/* HR STAFF DATA, ADD STAFF: A NIDA NUMBER IS ONE STAFF'S, AND ADDING THE SAME ONE ASKS TO MERGE, IN A REAL BROWSER: the REAL public/app.html and public/mod/advance.js against
   the REAL server (server.js with every real handler of api/) over the repository's own fake database.

     "Nida no may act alternative primary key when adding staff it happens am adding the same nida then prompt to merge staff details into existing staff card -
     NIDA no cant be on more than one user - but not compulsory field to fill as it is" -- the owner, 19 Dec 2026 (handbook Part 252, ledger A119)

   What it proves, with made-up people (every NIDA here is invented):

     1. THE PROMPT: adding a staff whose NIDA is on another card does not add and does not toast: a prompt opens inside the form, names the card (name and ID), draws a
        tick for each box that fills or differs (ticked as the server decided; the start date and the boxes that are the same are not), and nothing is written;
     2. BACK: the prompt goes and the form keeps everything that was typed;
     3. THE MERGE: with a box unticked, the request carries mergeInto and exactly the ticked boxes; the card gets those boxes and nothing else; the drawer closes, a toast
        says the staff was merged into, and no card was added; NOTHING TICKED sends nothing;
     4. EDITING a card to another's NIDA is refused in a red toast that names the holder;
     5. A VIEWER OF ONE ZONE who types the NIDA of a card of another zone is refused in words that name nobody, and nothing of that card (name, ID, zone) reaches the page
        or the network answer;
     6. TEXT, NEVER MARKUP: a card whose name and bank are markup, and a form whose bank is markup, are drawn in the prompt as the text they are (no element made);
     7. THE PHONE'S WIDTH: the prompt fits (no sideways scroll), the Merge and Back buttons are on the screen and at least 44 pixels tall;
     8. A NIDA ALREADY ON SEVERAL CARDS (the live book held four on 21 Dec): adding it is merged into none of them; a red note IN THE FORM (it stays: the toast goes) names every card
        the viewer may see (the Inactive one too), as text; a viewer of one zone is told the cards of her zone and how many are elsewhere and nothing of those; the note fits a
        phone; a second press leaves one note; and once the admin has cleared the duplicate's number and corrected the other person's, the single-holder prompt is back;
     9. no page error anywhere.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-hr-staff-nida.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures; APP_FILE and MOD_DIR run it on another copy of the page and its modules (how the check is seen red on the
   page as it was: give that copy the server's BUILD string, or the page reloads itself). Exit code 0 = everything passed. Made-up people only. */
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

const ASHA = '20010721555550000000', JUMA = '19900505111110000000';
const teams = [
  { team: 'KONGOWE', zone: 'DAR CENTER', gmo: 'ASHA KIMARO', team_code: 'TC-KONG-01' },
  { team: 'HIMO', zone: 'NORTH', gmo: 'OMARI SEIF', team_code: 'TC-HIMO-04' },
].map(t => ({ opm: null, recovery: null, manager: null, credit: null, expected: null, bike: null, ...t }));
const person = (id, name, role, zone, o = {}) => ({ id, name, role, zone, status: 'Active', reg_date: '2026-03-01', phone: null, phone2: null, residence: null, bank: null, account: null,
  nida: null, birth_date: null, guarantor1: null, guarantor1_phone: null, guarantor2: null, guarantor2_phone: null, tin: null, nssf: null, created_by: 'SEED', ...o });
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams,
  access_codes: [
    { code: 'ADM1', name: 'DAUDI A', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
    { code: 'MGM1', name: 'MARY MGMT', role: 'MANAGEMENT', teams: ['KONGOWE'], tabs: ['advstaff'], supervisor: null },
  ],
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'MANAGEMENT', tabs: ['advstaff'] }],
  staff_registry: [
    person('AAA/001/2026', 'ASHA ALI AMANI', 'Field Officer - KONGOWE', 'DAR CENTER', { phone: '655000234', bank: 'CRDB', account: '0150000123456', nida: ASHA, birth_date: '2001-07-21', guarantor1: 'MAMA ASHA' }),
    person('BBB/002/2026', 'JUMA OMARI NORTH', 'Field Officer - HIMO', 'NORTH', { phone: '688222333', nida: JUMA, birth_date: '1990-05-05' }),
    person('CCC/003/2026', 'KIBE NO NIDA', 'Field Officer - KONGOWE', 'DAR CENTER', {}),
  ],
  audit_log: [], call_users: [], call_logs: [], followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [],
  received_payments: [], complaints: [], customer_locations: [], hints: [], performance_records: [], team_holders: [], claudian_chats: [],
});
supabase.from = db.from; supabase.rpc = db.rpc;
console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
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
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, name), fullPage: false }); };
async function pageOf(ctx, label) {
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.setDefaultTimeout(12000);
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
/* a wait that times out is a FAILED POINT with a name, never a crash that says nothing */
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); } };

const staffRows = () => db._dump('staff_registry');
const rowOf = id => staffRows().find(r => r.id === id);
const toastNow = page => page.evaluate(() => { const t = document.getElementById('toast'); return t ? { text: t.textContent.trim(), shown: t.style.display !== 'none', bad: /bad/.test(t.className) } : null; });
const waitToast = (page, re) => page.waitForFunction(r => { const t = document.getElementById('toast'); return !!t && t.style.display !== 'none' && new RegExp(r).test(t.textContent); }, re.source, { timeout: 8000 });
const drawerClosed = page => page.waitForFunction(() => document.getElementById('drawerBg').style.display === 'none', null, { timeout: 8000 });
const openNew = async page => { await page.evaluate(() => closeDrawer()); await page.click('#newAdvStaff'); await page.waitForSelector('#asZone'); };
/** The form as a person fills it to add Asha again: every box typed another way, a new bank, a second phone. */
const typeAsha = async page => {
  await page.fill('#asName', 'asha ali amani'); await page.fill('#asRole', 'Field Officer'); await page.fill('#asTeam', 'KONGOWE');
  await page.fill('#asPhone', '0655 000 234'); await page.fill('#asPhone2', '0755 000 111'); await page.fill('#asBank', 'NMB'); await page.fill('#asNida', '2001 0721 5555 5000 0000');
};
const promptOf = page => page.evaluate(() => {
  const box = document.getElementById('asMerge');
  if (!box) return null;
  const ticks = Array.prototype.map.call(box.querySelectorAll('.asTake'), c => ({ k: c.getAttribute('data-k'), on: c.checked }));
  const go = document.getElementById('asMergeGo'), back = document.getElementById('asMergeBack');
  const r = el => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), height: Math.round(b.height), width: Math.round(b.width) }; };
  return { text: box.textContent.replace(/\s+/g, ' ').trim(), ticks, go: !!go, back: !!back, goBox: r(go), backBox: r(back), html: box.innerHTML };
});

let ctx, page;
const saves = [];       // the bodies of the advStaffSave requests, in order
const answers = [];     // and what the server answered

await section('1. the prompt: adding the NIDA of another card', async () => {
  ctx = await browser.newContext({ viewport: { width: 1366, height: 800 } });
  page = await pageOf(ctx, 'admin');
  page.on('request', r => { if (r.method() === 'POST' && /advStaffSave/.test(r.postData() || '')) saves.push(JSON.parse(r.postData()).args); });
  page.on('response', async r => { try { if (r.request().method() === 'POST' && /advStaffSave/.test(r.request().postData() || '')) answers.push(await r.text()); } catch (e) { /* a closed page */ } });
  await signInTo(page, 'ADM1', 'advstaff', '#view tbody tr');
  const before = JSON.stringify(staffRows());
  await page.click('#newAdvStaff'); await page.waitForSelector('#asZone');
  await typeAsha(page);
  await page.click('#asSave');
  await page.waitForFunction(() => { const b = document.getElementById('asMerge'); return !!b && b.querySelector('.note'); });
  const p = await promptOf(page);
  check('1a. a prompt opens inside the form and names the card that holds the NIDA (name and ID)', !!p && /ASHA ALI AMANI/.test(p.text) && /AAA\/001\/2026/.test(p.text) && /already on|tayari iko/.test(p.text), p && p.text.slice(0, 300));
  check('1b. a tick for each box that fills or differs, ticked as the server decided: the second phone and the bank are ticked, the start date is NOT, nothing else is offered',
    !!p && JSON.stringify(p.ticks.map(t => t.k + (t.on ? '+' : '-')).sort()) === JSON.stringify(['bank+', 'phone2+', 'reg_date-']), p && JSON.stringify(p.ticks));
  check('1c. the boxes that are the same are counted, not asked about', !!p && /boxes are the same as on the card/.test(p.text), p && p.text.slice(0, 400));
  check('1d. nothing was written: not one card was added and the card holds what it held', JSON.stringify(staffRows()) === before);
  check('1e. the page did not toast an error or a success: the prompt is the answer', !(await toastNow(page)).shown || (await toastNow(page)).text === '', JSON.stringify(await toastNow(page)));
  check('1f. the first request carried no mergeInto and no take', saves.length === 1 && !('mergeInto' in saves[0]) && !('take' in saves[0]), JSON.stringify(saves[0]));
  await shot(page, 'nida-1-prompt.png');

  // BACK: the prompt goes, the form keeps everything that was typed
  await page.click('#asMergeBack');
  const gone = await promptOf(page);
  check('2a. Back takes the prompt away', !!gone && gone.html === '' && !gone.go && !gone.back, gone && gone.html.slice(0, 80));
  check('2b. and the form still holds every box that was typed',
    (await page.inputValue('#asName')) === 'asha ali amani' && (await page.inputValue('#asNida')) === '2001 0721 5555 5000 0000' && (await page.inputValue('#asPhone2')) === '0755 000 111' && (await page.inputValue('#asBank')) === 'NMB');
});

await section('3. the merge', async () => {
  // press Save again, untick the bank, press Merge
  await page.click('#asSave');
  await page.waitForSelector('#asMergeGo');
  await page.uncheck('.asTake[data-k="bank"]');
  const sentBefore = saves.length;
  await page.click('#asMergeGo');
  await waitToast(page, /Merged into|Imeunganishwa/);
  await drawerClosed(page);
  const last = saves[saves.length - 1];
  check('3a. the request carries the card\'s ID and exactly the ticked boxes', saves.length === sentBefore + 1 && last.mergeInto === 'AAA/001/2026' && JSON.stringify(last.take.slice().sort()) === JSON.stringify(['phone2']), JSON.stringify(last));
  const a = rowOf('AAA/001/2026');
  check('3b. the card got the ticked box and nothing else: the second phone is filled, the bank and the account are what they were', a.phone2 === '755000111' && a.bank === 'CRDB' && a.account === '0150000123456', JSON.stringify({ p2: a.phone2, bank: a.bank, acc: a.account }));
  check('3c. no card was added and the NIDA and ID are untouched', staffRows().length === 3 && a.nida === ASHA && a.id === 'AAA/001/2026' && a.reg_date === '2026-03-01', staffRows().length);
  const t = await toastNow(page);
  check('3d. a toast says the staff was merged into that card', !!t && /Merged into: AAA\/001\/2026/.test(t.text) && !t.bad, t && t.text);
  check('3e. the list was read again (the card is still one row)', (await page.$$eval('#view tbody tr', rs => rs.filter(r => /ASHA ALI AMANI/.test(r.textContent)).length)) === 1);

  // NOTHING TICKED sends nothing
  await openNew(page); await typeAsha(page);
  await page.click('#asSave'); await page.waitForSelector('#asMergeGo');
  for (const c of await page.$$('.asTake')) await c.uncheck();
  const n = saves.length;
  await page.click('#asMergeGo');
  await waitToast(page, /Tick at least one box|Chagua angalau/);
  check('3f. nothing ticked: a red toast and not one more request', saves.length === n && (await toastNow(page)).bad === true, saves.length - n);
  check('3g. the prompt is still there to tick again', !!(await page.$('#asMergeGo')));
});

await section('4. editing a card to the NIDA of another is refused', async () => {
  await page.evaluate(() => closeDrawer());
  await page.click('#view tbody tr:has-text("KIBE NO NIDA")');
  await page.waitForSelector('#asNida');
  await page.fill('#asNida', ASHA);
  const before = JSON.stringify(staffRows());
  await page.click('#asSave');
  await waitToast(page, /already on|tayari iko/);
  const t = await toastNow(page);
  check('4a. a red toast names the holder and says one NIDA belongs to one staff', !!t && t.bad && /ASHA ALI AMANI \(AAA\/001\/2026\)/.test(t.text) && /one NIDA number belongs to one staff only/.test(t.text), t && t.text);
  check('4b. nothing was written', JSON.stringify(staffRows()) === before);
  check('4c. the form stays open for the person to correct', !!(await page.$('#asNida')) && (await page.inputValue('#asNida')) === ASHA);
  // a NIDA nobody holds is saved, and the birth date follows it
  await page.fill('#asNida', '19880808444440000000');
  await page.click('#asSave');
  await drawerClosed(page);
  check('4d. a NIDA nobody holds is saved', rowOf('CCC/003/2026').nida === '19880808444440000000' && rowOf('CCC/003/2026').birth_date === '1988-08-08', JSON.stringify(rowOf('CCC/003/2026').nida));
});

await section('5. a viewer of one zone is told nothing of a card of another zone', async () => {
  const ctx2 = await browser.newContext({ viewport: { width: 1366, height: 800 } });
  const p2 = await pageOf(ctx2, 'dar-only');
  const bodies = [];
  p2.on('response', async r => { try { if (r.request().method() === 'POST' && /advStaffSave/.test(r.request().postData() || '')) bodies.push(await r.text()); } catch (e) { /* closed */ } });
  await signInTo(p2, 'MGM1', 'advstaff', '#view tbody tr');
  await p2.click('#newAdvStaff'); await p2.waitForSelector('#asZone');
  await p2.fill('#asName', 'somebody new'); await p2.fill('#asZone', 'DAR CENTER'); await p2.fill('#asNida', JUMA);
  const before = JSON.stringify(staffRows());
  await p2.click('#asSave');
  await waitToast(p2, /another zone|zone nyingine/);
  const t = await toastNow(p2);
  const html = await p2.evaluate(() => document.documentElement.outerHTML);
  check('5a. a red toast says the NIDA is on a card of another zone and to ask the admin', !!t && t.bad && /another zone/.test(t.text) && /ask the admin/.test(t.text), t && t.text);
  check('5b. it names nobody: no name, no ID and no zone of that card in the words', !!t && !/JUMA|BBB|NORTH/i.test(t.text), t && t.text);
  check('5c. nothing of that card is on the page or in the server\'s answer', !/JUMA OMARI|BBB\/002|688222333/.test(html) && bodies.length === 1 && !/JUMA|BBB|NORTH|688222333/.test(bodies[0]), bodies[0] && bodies[0].slice(0, 200));
  check('5d. nothing was written', JSON.stringify(staffRows()) === before);
  await ctx2.close();
});

await section('6. what a card and a form hold is drawn as TEXT, never as markup', async () => {
  // a card whose name and bank are markup, and a form whose bank is markup: if the prompt drew any of them as HTML, an element with that id would be on the page
  const X_NAME = '<i id="xname">QWERTY</i> HOLDER', X_WAS = '<b id="xwas">CRDB</b>', X_TYPED = '<u id="xtyped">NMB</u>';
  await db.from('staff_registry').insert(person('DDD/004/2026', X_NAME, 'Field Officer - KONGOWE', 'DAR CENTER', { bank: X_WAS, nida: '19770303555550000000', birth_date: '1977-03-03' }));
  const before = JSON.stringify(staffRows());
  await page.evaluate(() => closeDrawer());
  await page.click('#newAdvStaff'); await page.waitForSelector('#asZone');
  await page.fill('#asName', 'hand typed'); await page.fill('#asRole', 'Field Officer'); await page.fill('#asTeam', 'KONGOWE');
  await page.fill('#asBank', X_TYPED); await page.fill('#asNida', '1977 0303 5555 5000 0000');
  await page.click('#asSave');
  await page.waitForSelector('#asMergeGo');
  const m = await page.evaluate(() => ({ text: document.getElementById('asMerge').textContent, made: ['xname', 'xwas', 'xtyped'].filter(id => !!document.getElementById(id)) }));
  check('6a. the name of the card that holds the NIDA is shown as the text it is', m.text.indexOf(X_NAME) !== -1 && m.made.indexOf('xname') === -1, JSON.stringify(m).slice(0, 300));
  check('6b. what the card holds in a box is shown as the text it is', m.text.indexOf(X_WAS) !== -1 && m.made.indexOf('xwas') === -1, JSON.stringify(m).slice(0, 300));
  check('6c. what was typed in a box is shown as the text it is', m.text.indexOf(X_TYPED) !== -1 && m.made.indexOf('xtyped') === -1, JSON.stringify(m).slice(0, 300));
  check('6d. nothing was written by asking', JSON.stringify(staffRows().filter(r => r.id !== 'DDD/004/2026')) === JSON.stringify(JSON.parse(before).filter(r => r.id !== 'DDD/004/2026')) && staffRows().length === 4);
  await page.click('#asMergeBack');
  await page.evaluate(() => closeDrawer());
});

await section('7. the phone\'s width', async () => {
  const ctx3 = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true });
  const p3 = await pageOf(ctx3, 'phone');
  await signInTo(p3, 'ADM1', 'advstaff', '#view tbody tr');
  await p3.click('#newAdvStaff'); await p3.waitForSelector('#asZone');
  await typeAsha(p3);
  await p3.click('#asSave');
  await p3.waitForSelector('#asMergeGo');
  const m = await p3.evaluate(() => { const d = document.getElementById('drawer'); return { docW: document.documentElement.scrollWidth, winW: window.innerWidth, dW: d.scrollWidth, dC: d.clientWidth }; });
  const p = await promptOf(p3);
  check('7a. the prompt fits the phone: no sideways scroll of the page or of the drawer', m.docW <= m.winW + 1 && m.dW <= m.dC + 1, JSON.stringify(m));
  check('7b. the Merge and Back buttons are at least 44 pixels tall and on the screen', !!p && p.goBox.height >= 44 && p.backBox.height >= 44 && p.goBox.width > 200 && p.backBox.width > 200, p && JSON.stringify({ g: p.goBox, b: p.backBox }));
  await shot(p3, 'nida-6-phone.png');
  await ctx3.close();
});

await section('8. a NIDA already on SEVERAL cards is merged into none of them: the refusal names every card, in the form, as text', async () => {
  const SHARED = '19770909666660000000', FIXED = '19780101888880000000';       // made up
  const X3 = 'SHARED <i id="xthree">THREE</i>';
  for (const r of [person('SH1/101/2026', 'SHARED ONE', 'Field Officer - KONGOWE', 'DAR CENTER', { nida: SHARED, birth_date: '1977-09-09' }),
    person('SH2/102/2026', 'SHARED TWO', 'Field Officer - KONGOWE', 'DAR CENTER', { nida: SHARED, birth_date: '1977-09-09', status: 'Inactive' }),
    person('SH3/103/2026', X3, 'Field Officer - HIMO', 'NORTH', { nida: SHARED, birth_date: '1977-09-09' })]) await db.from('staff_registry').insert(r);
  const typeShared = async p => {
    await p.fill('#asName', 'a person who is not on file'); await p.fill('#asRole', 'Field Officer'); await p.fill('#asTeam', 'KONGOWE'); await p.fill('#asNida', '1977 0909 6666 6000 0000');
  };
  const noteShown = p => p.waitForFunction(() => { const n = document.getElementById('asNote'); return !!n && !!n.querySelector('.note.bad'); });
  const before = JSON.stringify(staffRows());
  await openNew(page); await typeShared(page);
  await page.click('#asSave'); await noteShown(page);
  const n = await page.evaluate(() => ({ note: document.getElementById('asNote').textContent.replace(/\s+/g, ' ').trim(), merge: document.getElementById('asMerge').innerHTML, go: !!document.getElementById('asMergeGo'), made: !!document.getElementById('xthree') }));
  check('8a. a red note in the form says the NIDA is on 3 cards and names each: the Inactive one too, nobody preferred',
    /3 cards/.test(n.note) && /SHARED ONE \(SH1\/101\/2026\)/.test(n.note) && /SHARED TWO \(SH2\/102\/2026\)/.test(n.note) && /SHARED <i id="xthree">THREE<\/i> \(SH3\/103\/2026\)/.test(n.note), n.note.slice(0, 420));
  check('8b. the names are drawn as the text they are, never as markup', !n.made);
  check('8c. no merge prompt and no Merge button: nothing was chosen between the cards', n.merge === '' && !n.go, n.merge.slice(0, 80));
  check('8d. nothing was written: nobody added, nobody merged', JSON.stringify(staffRows()) === before);
  const t = await toastNow(page);
  check('8e. the red toast says it too (and goes: the note stays)', !!t && t.bad && /3 cards/.test(t.text), t && t.text);
  await shot(page, 'nida-8-several.png');
  // a second press starts from a clean form: ONE note, not two
  await page.click('#asSave'); await noteShown(page);
  check('8f. a second press leaves one note', (await page.$$eval('#asNote .note', ns => ns.length)) === 1);

  // THE ADMIN SETTLES THE CARDS BEHIND THE OPEN FORM (the same drawer, never reopened): a new press takes the old refusal off the form and brings the prompt
  await db.from('staff_registry').update({ nida: null }).eq('id', 'SH2/102/2026');
  await db.from('staff_registry').update({ nida: FIXED }).eq('id', 'SH3/103/2026');
  await page.click('#asSave'); await page.waitForSelector('#asMergeGo');
  const afterSettle = await page.evaluate(() => ({ note: document.getElementById('asNote').innerHTML, go: !!document.getElementById('asMergeGo') }));
  check('8f2. settled behind the open form: a new press brings the single-holder prompt and the old refusal is gone from the form', afterSettle.go && afterSettle.note === '', afterSettle.note.slice(0, 80));
  // AND THE OTHER WAY ROUND: another card takes the number while the prompt is on the screen: the new press is refused and the old prompt, with its Merge button, is gone
  await db.from('staff_registry').update({ nida: SHARED }).eq('id', 'SH3/103/2026');
  await page.click('#asSave'); await noteShown(page);
  const afterTaken = await page.evaluate(() => ({ merge: document.getElementById('asMerge').innerHTML, go: !!document.getElementById('asMergeGo'), n: document.querySelectorAll('#asNote .note').length }));
  check('8f3. a card took the number while the prompt was on the screen: the new press is refused and the old prompt and its Merge button are gone', afterTaken.merge === '' && !afterTaken.go && afterTaken.n === 1, JSON.stringify(afterTaken).slice(0, 120));
  await db.from('staff_registry').update({ nida: SHARED }).eq('id', 'SH2/102/2026');           // the three cards hold the number again for the viewer of one zone, below

  // A VIEWER OF ONE ZONE is told the two cards of her zone, that one more is elsewhere, and nothing of it
  const ctx2 = await browser.newContext({ viewport: { width: 1366, height: 800 } });
  const p2 = await pageOf(ctx2, 'dar-only-several');
  const bodies = [];
  p2.on('response', async r => { try { if (r.request().method() === 'POST' && /advStaffSave/.test(r.request().postData() || '')) bodies.push(await r.text()); } catch (e) { /* closed */ } });
  await signInTo(p2, 'MGM1', 'advstaff', '#view tbody tr');
  await p2.click('#newAdvStaff'); await p2.waitForSelector('#asZone');
  await p2.fill('#asName', 'somebody new'); await p2.fill('#asZone', 'DAR CENTER'); await p2.fill('#asNida', SHARED);
  await p2.click('#asSave'); await noteShown(p2);
  const v = await p2.evaluate(() => ({ note: document.getElementById('asNote').textContent.replace(/\s+/g, ' ').trim(), html: document.documentElement.outerHTML }));
  check('8g. a viewer of one zone is told the two cards of her zone and that one more is in another zone',
    /SHARED ONE \(SH1\/101\/2026\)/.test(v.note) && /SHARED TWO \(SH2\/102\/2026\)/.test(v.note) && /and 1 in other zones/.test(v.note), v.note.slice(0, 420));
  check('8h. nothing of the third card (name, ID, zone, team) is on her page or in the server\'s answer', !/xthree|SH3\/103|HIMO|NORTH/.test(v.html) && bodies.length === 1 && !/THREE|xthree|SH3\/103|HIMO|NORTH/.test(bodies[0]), bodies[0] && bodies[0].slice(0, 260));
  await ctx2.close();

  // THE PHONE'S WIDTH: the note fits the drawer, no sideways scroll
  const ctx3 = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true });
  const p3 = await pageOf(ctx3, 'phone-several');
  await signInTo(p3, 'ADM1', 'advstaff', '#view tbody tr');
  await p3.click('#newAdvStaff'); await p3.waitForSelector('#asZone'); await typeShared(p3);
  await p3.click('#asSave'); await noteShown(p3);
  const m = await p3.evaluate(() => { const d = document.getElementById('drawer'), r = document.getElementById('asNote').getBoundingClientRect(); return { docW: document.documentElement.scrollWidth, winW: window.innerWidth, dW: d.scrollWidth, dC: d.clientWidth, l: Math.round(r.left), r: Math.round(r.right) }; });
  check('8i. at a phone\'s width the note fits: no sideways scroll of the page or of the drawer, and it sits inside the screen', m.docW <= m.winW + 1 && m.dW <= m.dC + 1 && m.l >= 0 && m.r <= m.winW + 1, JSON.stringify(m));
  await shot(p3, 'nida-8-several-phone.png');
  await ctx3.close();

  // THE ADMIN SETTLES THEM, and the rule is the single-holder prompt again: the Inactive duplicate's number is cleared, the other person's number is corrected
  await page.evaluate(() => { closeDrawer(); render({ force: true }); });
  await page.waitForSelector('#view tbody tr:has-text("SH2/102/2026")');
  await page.click('#view tbody tr:has-text("SH2/102/2026")'); await page.waitForSelector('#asNida');
  await page.fill('#asNida', ''); await page.click('#asSave'); await drawerClosed(page);
  check('8j. an emptied NIDA box clears the number on the Inactive duplicate', rowOf('SH2/102/2026').nida === null && rowOf('SH2/102/2026').status === 'Inactive', JSON.stringify(rowOf('SH2/102/2026').nida));
  await page.waitForSelector('#view tbody tr:has-text("SH3/103/2026")');
  await page.click('#view tbody tr:has-text("SH3/103/2026")'); await page.waitForSelector('#asNida');
  await page.fill('#asNida', FIXED); await page.click('#asSave'); await drawerClosed(page);
  check('8k. the other person\'s number is corrected (no card holds it: allowed), and the birth date follows', rowOf('SH3/103/2026').nida === FIXED && rowOf('SH3/103/2026').birth_date === '1978-01-01', JSON.stringify(rowOf('SH3/103/2026').nida));
  await openNew(page); await typeShared(page);
  await page.click('#asSave'); await page.waitForSelector('#asMergeGo');
  const one = await promptOf(page);
  const noteNow = await page.evaluate(() => document.getElementById('asNote').innerHTML);
  check('8l. one card holds the number now: the single-holder prompt is back, naming that card', !!one && /SHARED ONE/.test(one.text) && /SH1\/101\/2026/.test(one.text), one && one.text.slice(0, 200));
  check('8m. and no refusal note is left over', noteNow === '', noteNow.slice(0, 80));
  await page.evaluate(() => closeDrawer());
});

check('9. no page error anywhere', errs.length === 0, errs.slice(0, 3).join(' | '));
await browser.close();
server.close();
for (const f of ok) console.log('  ok   ' + f);
for (const f of fail) console.log('  FAIL ' + f);
console.log(`${ok.length} passed, ${fail.length} failed`);
process.exit(fail.length ? 1 : 0);
