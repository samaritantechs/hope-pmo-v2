/* NOBODY PICKS THEIR NAME ON THE REQUEST SCREENS, IN A REAL BROWSER: the REAL public/app.html, public/mod/advance.js, public/mod/leave.js and public/mod/ask.js against the REAL
   server (server.js with every real handler of api/) over the repository's own fake database (handbook Part 332).

     "i think we agreed never to find (Chagua jina lako juu ili kuomba dakika au MB. / Pick your name above to ask for minutes or MB.) such in request since now everyone
      has their a/cs unless tell them to login with their id input if they didnt fill it" -- the owner, 26 Dec 2026.

   What it proves, with made-up people, on a laptop's screen and on a phone's:

     A. A PERSONAL CODE THAT CARRIES NO STAFF ID, on the Advance request: no list of names and not one "pick your name"; the server's words and a box for the Staff ID; no form; the
        minutes and MB card under it says "fill in your Staff ID above", never "pick your name above". An empty box sends nothing; a Staff ID that is not on the registry is refused in
        the server's words; the right one is saved ONCE and the SAME screen then shows the person's own details, the form and the card's own form, the sidebar takes the HR name, and
        the Leave request recognises them too. The shared block (mod/ask.js) is fetched once, when a request screen is first opened, and never at sign-in;
     B. THE LEAVE REQUEST the same way, on a phone: words, box, no form; saved, the person's details, balance and form are there, the form's fields are wired at that first paint, and a
        request sent from it is stored for that person, once; nothing slides sideways;
     C. A TEAM CODE: on a handset HOPE Calls did not register it is told to sign in there with the team code and the Staff ID (no box: that is where the Staff ID is typed), and the
        card says "sign in with your Staff ID"; on the handset HOPE Calls registered under the officer's Staff ID the officer is recognised on both screens with nothing picked;
     D. AN ADMIN still chooses, and is told why: the list is of staff members, never "your name"; the card under it says to pick the staff member;
     E. no page error anywhere;
     F. (handbook Part 342, run before E is counted) THE HR RECORD FOLLOWS THE CODE A PERSON SIGNS IN WITH. A manager whose record HR set to another role is not recognised, and the
        screen says, in red and in both languages, that signing in again puts it right; signing in again writes the code's role on the record (one audit line) and the same screen
        then recognises the person, the Leave request too. A zone the code cannot give (two teams of two zones, a record in a third) is never guessed: nothing is written, and the
        words send the person to HR for the zone alone. And the owner's own case on the request screen itself: a manager whose record HR still holds as a field officer's types
        the Staff ID in the screen's box, and the SAME screen recognises them at once (the save follows the rule, and so does the sign-in the page makes right after a save: this
        check cannot tell the two apart, and portal-staff-id-link.mjs reads the save's own answer for that).

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-request-who-asks.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures; APP_FILE and MOD_DIR run it on another copy of the page and its modules (how the check is seen red on the page as it
   was: give that copy the server's BUILD string, or the page reloads itself). Exit code 0 = everything passed. Made-up people only. */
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

const DAR = 'DAR EAST', TEAMCODE = 'KON 123';
const F1 = 'DFO/010/2026', M1 = 'DMN/003/2026', M2 = 'DMN/004/2026', M3 = 'DMN/005/2026', G1 = 'DGM/001/2026';
const M4 = 'DMN/006/2026', M5 = 'DMN/007/2026', M6 = 'DMN/008/2026', COAST = 'COAST';   // section F: a second zone, and two managers whose records follow (or cannot follow) their codes
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [{ team: 'KONGOWE', zone: DAR, gmo: 'DEMO GMO ONE', team_code: TEAMCODE }, { team: 'MBEZI', zone: COAST, gmo: 'DEMO GMO TWO', team_code: 'MBZ 456' }],
  // (each role holds the Dashboard, so a sign-in lands there and not on a request screen: point A0 reads what the page fetched before any request screen was opened)
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'GMO', tabs: ['dashboard', 'advreq', 'advappr', 'leavereq', 'leaveappr'] },
    { role: 'MANAGER', tabs: ['dashboard', 'advreq', 'leavereq'], approver_role: 'GMO' }, { role: 'FIELD OFFICER', tabs: ['dashboard', 'advreq', 'leavereq'], approver_role: 'GMO' }],
  access_codes: [
    { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
    { code: 'GD1', name: 'DEMO GMO ONE', role: 'GMO', teams: ['KONGOWE'], tabs: [], supervisor: null, staff_id: G1 },
    { code: 'MM1', name: 'DEMO MANAGER ONE', role: 'MANAGER', teams: ['KONGOWE'], tabs: [], supervisor: null, staff_id: M1 },
    { code: 'MU1', name: 'DEMO MANAGER TWO', role: 'MANAGER', teams: ['KONGOWE'], tabs: [], supervisor: null },      // no Staff ID filled in yet
    { code: 'MV1', name: 'DEMO MANAGER THREE', role: 'MANAGER', teams: ['KONGOWE'], tabs: [], supervisor: null },    // no Staff ID filled in yet
    { code: 'MW1', name: 'DEMO MANAGER FOUR', role: 'MANAGER', teams: ['KONGOWE'], tabs: [], supervisor: null, staff_id: M4 },
    { code: 'MX1', name: 'DEMO MANAGER FIVE', role: 'MANAGER', teams: ['KONGOWE', 'MBEZI'], tabs: [], supervisor: null, staff_id: M5 },   // two teams of two zones
    { code: 'MY1', name: 'DEMO MANAGER SIX', role: 'MANAGER', teams: ['KONGOWE'], tabs: [], supervisor: null },      // promoted: no Staff ID filled in yet, and HR's record is the older role's
  ],
  staff_registry: [
    { id: F1, name: 'DEMO OFFICER ONE', role: 'Field Officer - KONGOWE', zone: DAR, status: 'Active', bank: 'CRDB', account: '0152007788' },
    { id: G1, name: 'DEMO GMO ONE', role: 'GMO', zone: DAR, status: 'Active', bank: 'CRDB', account: '0152004455' },
    { id: M1, name: 'DEMO MANAGER ONE', role: 'Manager - KONGOWE', zone: DAR, status: 'Active', bank: 'CRDB', account: '0152003344' },
    { id: M2, name: 'DEMO MANAGER TWO', role: 'Manager - KONGOWE', zone: DAR, status: 'Active', bank: 'CRDB', account: '0152001122' },
    { id: M3, name: 'DEMO MANAGER THREE', role: 'Manager - KONGOWE', zone: DAR, status: 'Active', bank: 'CRDB', account: '0152009911' },
    { id: M4, name: 'DEMO MANAGER FOUR', role: 'Manager - KONGOWE', zone: DAR, status: 'Active', bank: 'CRDB', account: '0152006622' },
    { id: M5, name: 'DEMO MANAGER FIVE', role: 'Manager', zone: 'LAKE', status: 'Active', bank: 'CRDB', account: '0152008833' },   // a zone neither of the code's teams carries
    { id: M6, name: 'DEMO MANAGER SIX', role: 'Field Officer - KONGOWE', zone: DAR, status: 'Active', bank: 'CRDB', account: '0152005544' },   // "had different roles before"
  ],
  // the one handset HOPE Calls registered by Staff ID: an officer signs in there with the team code AND the Staff ID
  call_users: [{ user_id: 'U1', name: 'DEMO OFFICER ONE', team: 'KONGOWE', role: 'OFFICER', is_leader: false, device_id: 'dev1', staff_id: F1, active: true }],
  call_agents: [], call_logs: [], advance_requests: [], leave_requests: [], bundle_requests: [], audit_log: [], hints: [], performance_records: [], team_holders: [], claudian_chats: [],
  followup_status: [], followup_comments: [], repayment_snapshots: [], defaulter_snapshots: [], demand_notices: [], loans: [], received_payments: [], complaints: [], customer_locations: [],
}, { rpc: { call_board_rollup: () => ({ w: [], t: [] }) } });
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
const PICK_YOUR_NAME = /chagua jina lako|pick your name/i;
const LAPTOP = { width: 1366, height: 900 }, PHONE = { width: 390, height: 800 };
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, name), fullPage: true }); };
/** A browser of its own for each person (its own storage, its own S). `dev`: the handset id HOPE Calls left in this browser, if it ever ran here; `bridge`: the installed
    app's own bridge standing in, which hands the page the handset id. Every portal function the page asked for and every fetch of the shared block are kept. */
async function pageOf(label, { viewport = LAPTOP, dev = null, bridge = null } = {}) {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block' });
  await ctx.addInitScript(cfg => {
    if (cfg.dev) { try { localStorage.setItem('hcDev', cfg.dev); } catch (e) { /* no storage */ } }
    if (cfg.bridge) window.HopeCalls = { getDeviceId: () => cfg.bridge, setOfficerCode: () => {} };
  }, { dev, bridge });
  const page = await ctx.newPage();
  const fns = [], mods = [];
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.on('request', r => {
    const u = r.url();
    const m = /\/mod\/([a-z0-9-]+)\.js/.exec(u);
    if (m) mods.push(m[1]);
    if (/\/api\/portal$/.test(u) && r.method() === 'POST') { try { fns.push(JSON.parse(r.postData() || '{}').fn); } catch (e) { /* not ours */ } }
  });
  page.setDefaultTimeout(12000);
  return { page, ctx, fns, mods };
}
async function signIn(page, code) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', code);
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.waitForTimeout(250);
}
const REQUEST_DRAWN = { advreq: '#askIdNote, #advProfile, #view select[data-arg], #advAmount', leavereq: '#askIdNote, #lvProfile, #view select[data-arg], #lvSubmit' };
const openTab = async (page, tab) => { await page.evaluate(t => go(t), tab); await page.waitForSelector(REQUEST_DRAWN[tab]); await page.waitForTimeout(450); };
/** What the request screen shows, as a person reads it. */
const seenOn = page => page.evaluate(() => {
  const v = document.getElementById('view'), q = s => document.querySelector(s), t = el => (el ? el.innerText : '');
  const inp = q('#askIdInput'), btn = Array.from(document.querySelectorAll('#view button')).find(b => /Hifadhi Staff ID/.test(b.textContent || ''));
  const r = el => { if (!el) return null; const b = el.getBoundingClientRect(); return { left: Math.round(b.left), right: Math.round(b.right), top: Math.round(b.top) }; };
  return { text: t(v), lists: document.querySelectorAll('#view select[data-arg="staffId"], #view select[data-arg="staffName"]').length,
    note: t(q('#askIdNote')), noteRed: q('#askIdNote') ? /\bbad\b/.test(q('#askIdNote').className) : null, box: !!inp, button: !!btn, boxAt: r(inp), buttonAt: r(btn),
    advForm: !!q('#advAmount') && !!q('#advSubmit'), lvForm: !!q('#lvStart') && !!q('#lvSubmit'), advProfile: t(q('#advProfile')), lvProfile: t(q('#lvProfile')),
    card: t(q('#bnrHost')), cardNone: t(q('#bnrNone')), pickWhy: t(q('#askPickWhy')), me: t(q('#meName')), toast: t(q('#toast')),
    vw: window.innerWidth, sw: document.documentElement.scrollWidth, bodySw: (q('#body') || {}).scrollWidth || 0, bodyCw: (q('#body') || {}).clientWidth || 0 };
});
const fits = s => s.sw <= s.vw + 1 && (!s.bodySw || s.bodySw <= s.bodyCw + 1);
const pressSave = page => page.click('#view button:has-text("Hifadhi Staff ID")');
const toastIs = (page, re) => page.waitForFunction(src => new RegExp(src, 'i').test((document.getElementById('toast') || {}).textContent || ''), re.source, { timeout: 6000 }).then(() => true, () => false);
const count = (list, what) => list.filter(x => x === what).length;
/* a wait that times out is a FAILED POINT with a name, never a crash that says nothing */
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); } };

/* A. a personal code that carries no Staff ID, on the Advance request ------------------------------------------------------------------------------------------------------------ */
await section('A', async () => {
  const { page, ctx, fns, mods } = await pageOf('unlinked-advance');
  await signIn(page, 'MU1');
  check('A0. the shared block is NOT fetched at sign-in: the page opens as light as it did', count(mods, 'ask') === 0 && count(mods, 'advance') === 0 && await page.evaluate(() => S.view) === 'dashboard', mods.join(','));
  await openTab(page, 'advreq');
  const s = await seenOn(page);
  check('A1. NO LIST OF NAMES, and nobody is told to pick their name, anywhere on the screen', s.lists === 0 && !PICK_YOUR_NAME.test(s.text), s.text.slice(0, 300));
  check('A2. the server\'s words say why, in red: the Staff ID is not filled in', /Hujajaza Staff ID yako/.test(s.note) && /Your Staff ID is not filled in/.test(s.note) && s.noteRed === true, s.note);
  check('A3. A BOX FOR THE STAFF ID and its button are on the request screen itself', s.box && s.button);
  check('A4. no form while nobody is recognised', !s.advForm);
  check('A5. THE MINUTES AND MB CARD says to fill in the Staff ID above, and not to pick a name', /Jaza Staff ID yako juu ili kuomba dakika au MB/.test(s.cardNone) && /Fill in your Staff ID above to ask for minutes or MB/.test(s.cardNone) && !PICK_YOUR_NAME.test(s.card), s.card.slice(0, 300));
  check('A6. a person with no Staff ID yet is told what HR needs', /Huna Staff ID bado\?/.test(s.text) && /No Staff ID yet\?/.test(s.text));
  check('A7. it fits a laptop\'s screen', fits(s), JSON.stringify({ vw: s.vw, sw: s.sw }));
  await shot(page, 'who-asks-advance-unlinked.png');
  // an empty box sends nothing
  await pressSave(page);
  const emptyToast = await toastIs(page, /Type a Staff ID/);
  check('A8. AN EMPTY BOX SENDS NOTHING and says so', emptyToast && count(fns, 'leaderStaffIdSet') === 0, JSON.stringify(fns.filter(f => f === 'leaderStaffIdSet')));
  // a Staff ID that is not on the registry: the server's own refusal, and the person is still not recognised
  await page.fill('#askIdInput', 'ZZZ/999/2026');
  await pressSave(page);
  const refused = await toastIs(page, /not in the registry/);
  await page.waitForTimeout(300);
  const s2 = await seenOn(page);
  check('A9. A STAFF ID THAT IS NOT ON THE REGISTRY IS REFUSED in the server\'s words, and nothing is saved', refused && s2.box && !s2.advForm && !db._dump('access_codes').find(c => c.code === 'MU1').staff_id, s2.toast);
  // the right one, typed as people type it
  await page.fill('#askIdInput', ' ' + M2.toLowerCase() + ' ');
  await pressSave(page);
  await page.waitForSelector('#advProfile');
  await page.waitForTimeout(500);
  const s3 = await seenOn(page);
  check('A10. SAVED ONCE: the access code now carries the Staff ID', count(fns, 'leaderStaffIdSet') === 2 && db._dump('access_codes').find(c => c.code === 'MU1').staff_id === M2, JSON.stringify(db._dump('access_codes').find(c => c.code === 'MU1')));
  check('A11. THE SAME SCREEN NOW RECOGNISES THE PERSON: their name and Staff ID on top, the form under it, no box and still no list', /DEMO MANAGER TWO/.test(s3.advProfile) && s3.advProfile.includes(M2) && s3.advForm && !s3.box && s3.lists === 0 && !PICK_YOUR_NAME.test(s3.text), s3.advProfile);
  check('A12. and says how: the sign-in code, linked to the HR record', /msimbo wako wa kuingia/.test(s3.advProfile));
  check('A13. the card under the form is theirs now: no "fill in your Staff ID" line', !/Jaza Staff ID yako juu/.test(s3.card) && /DEMO MANAGER TWO/.test(s3.card), s3.card.slice(0, 200));
  check('A14. the sidebar takes the name HR holds', /DEMO MANAGER TWO/.test(s3.me), s3.me);
  await shot(page, 'who-asks-advance-after-save.png');
  // the Leave request recognises them too, and the shared block was fetched once for both screens
  await openTab(page, 'leavereq');
  const s4 = await seenOn(page);
  check('A15. THE LEAVE REQUEST RECOGNISES THEM TOO, with nothing more to fill in', /DEMO MANAGER TWO/.test(s4.lvProfile) && s4.lvProfile.includes(M2) && s4.lvForm && !s4.box && s4.lists === 0, s4.lvProfile);
  check('A16. the shared block was fetched ONCE for the two screens', count(mods, 'ask') === 1, mods.join(','));
  await ctx.close();
});

/* B. the Leave request, on a phone ------------------------------------------------------------------------------------------------------------------------------------------------- */
await section('B', async () => {
  const { page, ctx, fns } = await pageOf('unlinked-leave-phone', { viewport: PHONE });
  await signIn(page, 'MV1');
  await openTab(page, 'leavereq');
  const s = await seenOn(page);
  check('B1. LEAVE, ON A PHONE: no list of names and no "pick your name"; the server\'s words; the box; no form', s.lists === 0 && !PICK_YOUR_NAME.test(s.text) && /Your Staff ID is not filled in/.test(s.note) && s.box && s.button && !s.lvForm, s.text.slice(0, 300));
  check('B2. the box and its button are inside the phone\'s screen, and nothing slides sideways', fits(s) && s.boxAt && s.boxAt.left >= 0 && s.boxAt.right <= s.vw && s.buttonAt && s.buttonAt.left >= 0 && s.buttonAt.right <= s.vw, JSON.stringify({ vw: s.vw, sw: s.sw, box: s.boxAt, button: s.buttonAt }));
  await shot(page, 'who-asks-leave-unlinked-phone.png');
  await page.fill('#askIdInput', M3);
  await pressSave(page);
  await page.waitForSelector('#lvProfile');
  await page.waitForTimeout(500);
  const s2 = await seenOn(page);
  check('B3. SAVED: the leave request shows their own details, their balance and the form', /DEMO MANAGER THREE/.test(s2.lvProfile) && s2.lvProfile.includes(M3) && s2.lvForm && /Zilizobaki \/ Remaining/i.test(s2.text) && !s2.box, s2.lvProfile.replace(/\n/g, ' | '));
  check('B4. it still fits the phone', fits(s2), JSON.stringify({ vw: s2.vw, sw: s2.sw }));
  const wired = await page.evaluate(() => ['#lvReason', '#lvStart', '#lvEnd', '#lvSubmit'].map(sel => { const el = document.querySelector(sel); return !!el && typeof (el.onclick || el.onchange || el.oninput) === 'function'; }));
  check('B5. THE FORM\'S FIELDS ARE WIRED AT THAT FIRST PAINT (reason, dates, submit)', wired.every(Boolean), JSON.stringify(wired));
  await shot(page, 'who-asks-leave-after-save-phone.png');
  const day = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  await page.fill('#lvStart', day(7)); await page.fill('#lvEnd', day(9));
  await page.fill('#lvCover', 'DEMO COVER');
  await page.click('#lvSubmit');
  const sent = await toastIs(page, /Ombi limetumwa/);
  await page.waitForTimeout(400);
  const filed = db._dump('leave_requests');
  check('B6. A REQUEST FROM THE FORM IS STORED FOR THE PERSON WHO WAS RECOGNISED, once, for three days', sent && count(fns, 'leaveRequest') === 1 && filed.length === 1 && filed[0].staff_id === M3 && Number(filed[0].days) === 3, JSON.stringify(filed.map(r => [r.staff_id, r.days])));
  await ctx.close();
});

/* C. a team code ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- */
await section('C', async () => {
  // a handset HOPE Calls did not register (another phone's browser, or a laptop)
  const a = await pageOf('team-code-other-handset', { viewport: PHONE, dev: 'some-other-phone' });
  await signIn(a.page, TEAMCODE);
  await openTab(a.page, 'advreq');
  const s = await seenOn(a.page);
  check('C1. A TEAM CODE ON A HANDSET HOPE CALLS DID NOT REGISTER: no list, no "pick your name", and the way to be recognised in the server\'s words', s.lists === 0 && !PICK_YOUR_NAME.test(s.text) && /Fungua HOPE Calls kwenye simu yako/.test(s.note) && /sign in with the team code and your Staff ID/.test(s.note), s.note);
  check('C2. no box there (the Staff ID is typed at HOPE Calls\' own sign-in), no form, and no name of the team\'s officers', !s.box && !s.button && !s.advForm && !/DEMO OFFICER ONE/.test(s.text));
  check('C3. the card says to sign in with the Staff ID, and not to pick a name', /Ingia kwa Staff ID yako \(maelekezo yapo juu\)/.test(s.cardNone) && /Sign in with your Staff ID \(the instructions are above\) to ask for minutes or MB/.test(s.cardNone) && !PICK_YOUR_NAME.test(s.card), s.card.slice(0, 300));
  check('C4. it fits the phone', fits(s), JSON.stringify({ vw: s.vw, sw: s.sw }));
  await shot(a.page, 'who-asks-advance-team-code-other-handset-phone.png');
  await openTab(a.page, 'leavereq');
  const sl = await seenOn(a.page);
  check('C5. the Leave request says the same, with no box and no form', sl.lists === 0 && !PICK_YOUR_NAME.test(sl.text) && /sign in with the team code and your Staff ID/.test(sl.note) && !sl.box && !sl.lvForm, sl.note);
  await a.ctx.close();
  // the handset HOPE Calls registered under the officer's Staff ID, as the installed app hands it to the page
  const b = await pageOf('team-code-own-handset', { viewport: PHONE, bridge: 'dev1' });
  await signIn(b.page, TEAMCODE);
  await openTab(b.page, 'advreq');
  const r = await seenOn(b.page);
  check('C6. ON THE HANDSET HOPE CALLS REGISTERED, THE OFFICER IS RECOGNISED with nothing picked: name and Staff ID on top, the form under it', /DEMO OFFICER ONE/.test(r.advProfile) && r.advProfile.includes(F1) && r.advForm && r.lists === 0 && !r.box, r.advProfile);
  check('C7. and it says the device is how', /kifaa chako/.test(r.advProfile) && !/msimbo wako wa kuingia/.test(r.advProfile));
  await shot(b.page, 'who-asks-advance-team-code-own-handset-phone.png');
  await openTab(b.page, 'leavereq');
  const rl = await seenOn(b.page);
  check('C8. the Leave request recognises the officer by the same handset', /DEMO OFFICER ONE/.test(rl.lvProfile) && rl.lvProfile.includes(F1) && rl.lvForm && rl.lists === 0, rl.lvProfile);
  await b.ctx.close();
});

/* D. an admin still chooses, and is told why ----------------------------------------------------------------------------------------------------------------------------------------- */
await section('D', async () => {
  const { page, ctx } = await pageOf('admin');
  await signIn(page, 'ADM1');
  await openTab(page, 'advreq');
  const s = await seenOn(page);
  check('D1. AN ADMIN STILL CHOOSES: a list of STAFF MEMBERS, never "your name"', s.lists === 1 && /Mfanyakazi \/ Staff member \*/.test(s.text) && !/jina lako|your name/i.test(s.text), s.text.slice(0, 300));
  check('D2. and is told why it has a list and staff have none', /Orodha hii ni ya admin tu/.test(s.pickWhy) && /Staff themselves never pick a name/.test(s.pickWhy), s.pickWhy);
  check('D3. the card under it says to pick the staff member', /Chagua mfanyakazi juu ili kumwombea dakika au MB/.test(s.cardNone) && /Pick the staff member above to ask for minutes or MB for them/.test(s.cardNone), s.card.slice(0, 200));
  check('D4. an admin is told nothing about being recognised', !s.box && !/Huna Staff ID bado/.test(s.text));
  await shot(page, 'who-asks-advance-admin.png');
  await page.selectOption('#view select[data-arg="staffId"]', M1);
  await page.waitForSelector('#advAmount');
  await page.waitForTimeout(300);
  const p = await seenOn(page);
  check('D5. picking a staff member shows the form for them, as before', p.advForm && /DEMO MANAGER ONE/.test(p.text) && !p.advProfile);
  await openTab(page, 'leavereq');
  const l = await seenOn(page);
  check('D6. the Leave request gives the admin the same list of staff members', l.lists === 1 && /Mfanyakazi \/ Staff member \*/.test(l.text) && /Orodha hii ni ya admin tu/.test(l.pickWhy) && !/jina lako|your name/i.test(l.text), l.text.slice(0, 200));
  await ctx.close();
});

/* F. the HR record follows the code a person signs in with (handbook Part 342) ---------------------------------------------------------------------------------------------------- */
await section('F', async () => {
  const hr = id => db._dump('staff_registry').find(r => r.id === id);
  const rewrites = id => db._dump('audit_log').filter(a => a.action === 'cardFollowsCode' && String(a.subject || '').includes('staff=' + id + ' '));
  const { page, ctx } = await pageOf('role-follows-code');
  await signIn(page, 'MW1');
  check('F1. A SIGN-IN WHOSE HR RECORD ALREADY READS AS THE CODE WRITES NOTHING on it', hr(M4).role === 'Manager - KONGOWE' && hr(M4).zone === DAR && rewrites(M4).length === 0, JSON.stringify(hr(M4)));
  // HR sets another role on the record while the person is signed in (the book is changed directly: it stands for HR's own edit on HR staff data)
  hr(M4).role = 'Credit Analyst';
  await openTab(page, 'advreq');
  const told = await seenOn(page);
  check('F2. WITH ANOTHER ROLE ON THE HR RECORD the screen recognises nobody and says, in red and in both languages, that SIGNING IN AGAIN puts it right', told.noteRed === true && !told.advForm && told.lists === 0
    && /Rekodi yako ya HR ina wadhifa au zone tofauti na msimbo huu/.test(told.note) && /Ingia tena \(HOPE Calls, au hapa kwa msimbo wako mwenyewe\): rekodi ya HR hufuata msimbo unaoingia nao\./.test(told.note)
    && /Sign in again \(HOPE Calls, or here with your own code\): the HR record follows the code you sign in with\./.test(told.note), told.note);
  check('F3. nobody is sent to HR for a role any more (HR is named for the zone alone), and there is no box to type in', !/right role/.test(told.note) && /ask HR to set the right zone/.test(told.note)
    && /mwambie HR aweke zone sahihi/.test(told.note) && !told.box && !PICK_YOUR_NAME.test(told.text), told.note);
  check('F4. it fits a laptop\'s screen', fits(told), JSON.stringify({ vw: told.vw, sw: told.sw }));
  await shot(page, 'who-asks-advance-other-role.png');
  // "sign in again", here: the page opened afresh signs in with the code it kept
  await page.reload();
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.waitForTimeout(500);
  check('F5. SIGNING IN AGAIN WRITES THE CODE\'S ROLE ON THE HR RECORD, with its one team, and nothing else of the record', hr(M4).role === 'MANAGER - KONGOWE' && hr(M4).zone === DAR
    && hr(M4).name === 'DEMO MANAGER FOUR' && hr(M4).status === 'Active' && hr(M4).account === '0152006622' && hr(M4).updated_by === 'HOPE PMO', JSON.stringify(hr(M4)));
  const lines = rewrites(M4);
  check('F6. and one line of the audit record says what was there and what is there now', lines.length === 1 && lines[0].subject === 'staff=' + M4 + ' role=Credit Analyst > MANAGER - KONGOWE'
    && lines[0].actor_name === 'DEMO MANAGER FOUR', JSON.stringify(lines).slice(0, 400));
  await openTab(page, 'advreq');
  const after = await seenOn(page);
  check('F7. THE SAME SCREEN THEN RECOGNISES THE PERSON: name and Staff ID on top, the form under it, the red words gone', /DEMO MANAGER FOUR/.test(after.advProfile) && after.advProfile.includes(M4) && after.advForm && !after.note,
    after.advProfile + ' | ' + after.note);
  await shot(page, 'who-asks-advance-role-followed.png');
  await openTab(page, 'leavereq');
  const lv = await seenOn(page);
  check('F8. and so does the Leave request', /DEMO MANAGER FOUR/.test(lv.lvProfile) && lv.lvForm && !lv.note, lv.lvProfile + ' | ' + lv.note);
  await ctx.close();
  // a zone the code cannot give: two teams of two zones, a record in a third
  const b = await pageOf('zone-not-given', { viewport: PHONE });
  await signIn(b.page, 'MX1');
  await openTab(b.page, 'advreq');
  const z = await seenOn(b.page);
  check('F9. A ZONE THE CODE CANNOT GIVE IS NEVER GUESSED: the record keeps its zone and its role, nothing is written, and the words send the person to HR for the zone', hr(M5).zone === 'LAKE' && hr(M5).role === 'Manager'
    && rewrites(M5).length === 0 && !z.advForm && z.noteRed === true && /ask HR to set the right zone/.test(z.note), JSON.stringify(hr(M5)) + ' ' + z.note);
  check('F10. it fits the phone', fits(z), JSON.stringify({ vw: z.vw, sw: z.sw }));
  await shot(b.page, 'who-asks-advance-zone-not-given-phone.png');
  await b.ctx.close();
  // the owner's own case, on the request screen itself: a promoted manager whose record HR still holds as a field officer's types the Staff ID in the screen's box
  const c = await pageOf('promoted-types-id');
  await signIn(c.page, 'MY1');
  await openTab(c.page, 'advreq');
  await c.page.fill('#askIdInput', M6);
  await pressSave(c.page);
  await toastIs(c.page, /Saved: DEMO MANAGER SIX/);
  await c.page.waitForSelector('#advProfile, #askIdNote');
  await c.page.waitForTimeout(900);
  const p = await seenOn(c.page);
  check('F11. THE OWNER\'S CASE ON THE REQUEST SCREEN: the record HR still held as a field officer\'s is written as the manager\'s code when the Staff ID is saved, one audit line', hr(M6).role === 'MANAGER - KONGOWE' && hr(M6).zone === DAR
    && rewrites(M6).length === 1 && rewrites(M6)[0].subject === 'staff=' + M6 + ' role=Field Officer - KONGOWE > MANAGER - KONGOWE', JSON.stringify(hr(M6)) + ' ' + JSON.stringify(rewrites(M6)).slice(0, 300));
  check('F12. and THE SAME SCREEN RECOGNISES THE PERSON AT ONCE: no red words about another role, the form under their name', /DEMO MANAGER SIX/.test(p.advProfile) && p.advForm && !p.note && !p.box, p.advProfile + ' | ' + p.note);
  await shot(c.page, 'who-asks-advance-promoted-saved.png');
  await c.ctx.close();
});

check('E. no page error anywhere', errs.length === 0, errs.slice(0, 4).join(' | '));
await browser.close();
server.close();
for (const n of ok) console.log('  ok   ' + n);
for (const n of fail) console.log('  FAIL ' + n);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed of ' + (ok.length + fail.length));
process.exit(fail.length ? 1 : 0);
