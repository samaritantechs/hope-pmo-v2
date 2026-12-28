/* Drives the REAL public/app.html and the REAL public/mod/fofeedback.js in a real browser, against the REAL portalApi over an in-memory book, to prove
   that the field officer's Training screen is a tab of the SYSTEM and no longer of the calling screen (handbook Part 254):

     "The new mafunzo column at calls interface rename it to training, and infact its reducing work intensity - first just take it as navigation
      into the system not on the calling interface"                                                       -- the owner, 19 Dec 2026

     1. the sidebar has Training for a person who holds the tab (a field officer signed in with the team code, once Roles & access ticks it; the admin
        from the start) and for nobody else, directly before FO Feedbacks;
     2. opening it asks the server ONCE, names the handset, and draws the notes (newest first), the sender's name and team, the four categories and a
        box; a note whose title carries markup is drawn as text;
     3. a press on a note chooses it; Send stores ONE row in the register FO Feedbacks reads, with the team and the name of the REGISTERED HANDSET (not
        anything typed), the category, the message and the note it was about; the box is cleared and the person thanked; a second press while it is
        sending is not a second row; an empty box asks nothing;
     4. a person with no handset (the portal opened on a computer), or with a handset of another team, is told why and is offered no form: the notes
        are still there;
     5. before db/RUN-ME-110 an officer is told the office has not posted any training yet, the admin is told which file;
     6. the register shows what Training sent (the same table, the same words);
     7. at a phone's width nothing slides sideways and the Send button is a finger's size;
     8. THE CALLING SCREEN (public/call.html, the real page, the real call door): its tab bar has no Mafunzo / Training and it fetches no training module;
     9. no page error in any world.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-footrain.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures. Exit code 0 = everything passed. Every person and number below is made up. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import { signedInThisWeek, WHOLE_STAFF } from './_phone-signed-in.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const SHOTS = process.env.SHOTS || '';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { portalApi } = await import(path.join(ROOT, process.env.PORTAL_CORE || 'api/_lib/portal-core.js'));
const { callApi } = await import(path.join(ROOT, 'api/_lib/call-core.js'));
const APP = fs.readFileSync(path.join(ROOT, process.env.APP_FILE || 'public/app.html'), 'utf8');
const PAGE = fs.readFileSync(path.join(ROOT, 'public/call.html'), 'utf8');
const MOD_DIR = path.join(ROOT, 'public/mod');
const NOW = Date.now();

const CATS = ['Mafunzo / Training', 'Pendekezo / Suggestion', 'Wasiwasi / Concern', 'Nyingine / Other'];   // the server's own four words (api/_lib/fo-feedback.js)
const baseTables = (over) => ({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams: [{ team: 'KONGOWE', zone: 'DAR EAST', team_code: 'KON123', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null }],
  access_codes: [{ code: 'ADMIN1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'footrain', 'fofeedback'] }],
  staff_registry: [{ id: 'ST01/2026', name: 'ASHA MFANO', phone: '0712000001', status: 'Active', role: 'Field Officer - KONGOWE', zone: 'DAR EAST', ...WHOLE_STAFF }],
  call_users: [], call_agents: [], call_logs: [], defaulter_snapshots: [], repayment_snapshots: [], followup_status: [], followup_comments: [], followup_photos: [],
  customer_locations: [], loans: [], received_payments: [], audit_log: [], complaints: [], performance_records: [], advance_requests: [], leave_requests: [],
  fo_training: [
    { id: 'n-old', title: '<img src=x onerror="window.__xss=1"> Old note', body: 'Salamu <b>mpya</b>\nMstari wa pili', is_on: true, created_at: '2026-12-01T08:00:00Z' },
    { id: 'n-new', title: 'Kupiga simu za portfolio', body: 'Piga kila siku.', is_on: true, created_at: '2026-12-10T08:00:00Z' },
    { id: 'n-off', title: 'A switched-off note', body: 'must not show', is_on: false, created_at: '2026-12-12T08:00:00Z' },
  ],
  fo_feedback: [],
  ...(over || {}),
});

let db = fakeDb(baseTables()), USER, HOLD_SEND = 0, REGISTER_AS = 'dF';
const REAL = new Set(['foTraining', 'foFeedbackSend', 'foFeedbackReport', 'foTrainingAdminList', 'foTrainingSave', 'foFeedbackMarkRead']);
const asked = [], phoneReqs = [], pageReqs = [];
const warn = console.warn; console.warn = () => {};
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function newWorld(over, opts) {
  db = fakeDb(baseTables(over), opts);
  await callApi(db, 'api_callRegister', [REGISTER_AS, '', '', '', '0712000001', 'KON123', 'ST01/2026'], NOW);
}

const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/call') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(PAGE); return; }
  if (u.pathname === '/' || u.pathname.startsWith('/app')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(APP); return; }
  if (u.pathname.startsWith('/mod/')) {
    pageReqs.push(u.pathname);
    const f = path.join(MOD_DIR, path.basename(u.pathname));
    if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': 'application/javascript' }); res.end(fs.readFileSync(f)); return; }
    res.writeHead(404); res.end(''); return;
  }
  if (u.pathname === '/api/me') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, build: null })); return; }
  if (u.pathname === '/api/call') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', async () => {
      const { fn, args } = JSON.parse(b || '{}');
      phoneReqs.push(fn);
      let out;
      // the page's own device id is replaced by the registered one; everything else is the page's request as it sent it
      try { out = await callApi(db, fn, ['dF'].concat((args || []).slice(1)), NOW); }
      catch (e) { out = { ok: false, error: String((e && e.message) || e) }; }
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(out == null ? { ok: true } : out));
    });
    return;
  }
  if (u.pathname === '/api/portal') {
    let b = ''; req.on('data', c => b += c);
    req.on('end', async () => {
      const { fn, args } = JSON.parse(b || '{}');
      asked.push([fn, args]);
      if (fn === 'foFeedbackSend' && HOLD_SEND) await sleep(HOLD_SEND);
      let out;
      try { out = REAL.has(fn) ? await portalApi(db, USER, fn, args || {}, NOW) : { rows: [] }; }
      catch (e) { res.writeHead(e.status || 500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: String((e && e.message) || e) })); return; }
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
const BENIGN = /favicon|status of 404|ERR_FAILED|brand|status of 500|status of 403|status of 400|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js/i;
const UI = { presentSeconds: 3600, refreshSeconds: 6000, hintIntervalSeconds: 3600, hintLifetimeSeconds: 5 };
const txt = e => (e.textContent || '').replace(/\s+/g, ' ').trim();
const settle = ms => new Promise(r => setTimeout(r, ms));
async function section(name, fn) { try { await fn(); } catch (e) { fail.push(name + ' -- THE SECTION STOPPED: ' + String((e && e.message) || e).split('\n')[0]); } }

const OFFICER = { code: 'KON123', name: 'KONGOWE · F.O', role: 'FIELD OFFICER', teams: ['KONGOWE'], tabs: ['footrain'], teamCode: true };
const ADMIN = { code: 'ADMIN1', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'footrain', 'fofeedback', 'dashboard'] };
const MANAGER = { code: 'MG1', name: 'A MANAGER', role: 'MANAGER', teams: ['KONGOWE'], tabs: ['dashboard'] };

/** The portal opened for `user`, the way the page is started after a sign-in; `dev` is the handset id HOPE Calls left in this browser ('' = none: a computer). */
async function openPortal(user, dev, width) {
  USER = user; asked.length = 0;
  const ctx = await browser.newContext({ viewport: { width: width || 1400, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(8000);
  await page.goto(base + '/');
  await page.evaluate(d => { try { if (d) localStorage.setItem('hcDev', d); else localStorage.removeItem('hcDev'); } catch (e) { /* no storage */ } }, dev);
  await page.evaluate(m => { S.code = 'KON'; start(m); }, { name: user.name, role: user.role, teams: user.teams, teamCount: null, tabs: user.tabs, can: { dashboard: user.tabs.includes('dashboard'), upload: false, admin: user.tabs.includes('settings') }, ui: UI });
  await page.waitForTimeout(300);
  return { page, ctx };
}
const goTraining = async page => {
  await page.waitForTimeout(500);      // a person whose only tab is Training is taken to it by the page itself: let that first open settle, then count the press
  asked.length = 0;
  await page.evaluate(() => go('footrain'));
  await page.waitForFunction(() => document.getElementById('ftnSend') || document.querySelector('#view .note'), null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(250);
};
const navOf = page => page.evaluate(() => [...document.querySelectorAll('#nav button[data-v]')].map(b => [b.getAttribute('data-v'), (b.textContent || '').replace(/\s+/g, ' ').trim()]));
const headText = page => page.evaluate(() => (document.getElementById('view') || {}).textContent || '').then(t => t.replace(/\s+/g, ' ').trim());

try {
await section('1 sidebar', async () => {
  await newWorld();
  let { page, ctx } = await openPortal(OFFICER, 'dF');
  let nav = await navOf(page);
  const mine = nav.find(n => n[0] === 'footrain');
  check('1 a field officer signed in with the team code (the tab ticked for their role) has Training in the sidebar', !!mine && /Training/.test(mine[1]), JSON.stringify(nav));
  check('1 and has no FO Feedbacks (the leadership side is a different tab)', !nav.some(n => n[0] === 'fofeedback'));
  await ctx.close();
  ({ page, ctx } = await openPortal(MANAGER, 'dF'));
  nav = await navOf(page);
  check('1 a person whose role does not hold the tab has none', !nav.some(n => n[0] === 'footrain'), JSON.stringify(nav.map(n => n[0])));
  await ctx.close();
  ({ page, ctx } = await openPortal(ADMIN, 'dF'));
  nav = await navOf(page);
  const ids = nav.map(n => n[0]);
  check('1 the admin has it, right before FO Feedbacks', ids.indexOf('footrain') > 0 && ids.indexOf('fofeedback') === ids.indexOf('footrain') + 1, JSON.stringify(ids));
  await ctx.close();
});

await section('2 open', async () => {
  await newWorld();
  const { page, ctx } = await openPortal(OFFICER, 'dF');
  await goTraining(page);
  const calls = asked.filter(a => a[0] === 'foTraining');
  check('2 opening the tab asks the server ONCE and names the handset (and nothing about who is sending)', calls.length === 1 && JSON.stringify(calls[0][1]) === JSON.stringify({ dev: 'dF' }), JSON.stringify(calls));
  const v = await page.evaluate(() => ({
    cards: [...document.querySelectorAll('#view .card-h')].map(e => (e.textContent || '').replace(/\s+/g, ' ').trim()),
    buttons: [...document.querySelectorAll('#view button')].map(e => (e.textContent || '').trim()),
    options: [...document.querySelectorAll('#ftnCategory option')].map(o => o.value),
    imgs: document.querySelectorAll('#view img').length, xss: window.__xss,
    rows: document.querySelectorAll('#mainCard tbody tr').length, tableShown: !!document.querySelector('#mainCard table'),
  }));
  check('2 the notes stand newest first and the switched-off note is not there', v.cards[0] === 'Kupiga simu za portfolio' && /Old note/.test(v.cards[1] || '') && !v.cards.some(c => /switched-off/.test(c)), JSON.stringify(v.cards));
  check('2 a note whose title carries markup is drawn as TEXT: no element made, nothing run', v.imgs === 0 && v.xss === undefined, JSON.stringify([v.imgs, v.xss]));
  check('2 the form says whose it is (the handset\'s name and team)', v.cards.some(c => /Your feedback/.test(c) && !/Maoni yako/.test(c) && /ASHA MFANO/.test(c) && /KONGOWE/.test(c)), JSON.stringify(v.cards));
  check('2 the four fixed categories', JSON.stringify(v.options) === JSON.stringify(CATS), JSON.stringify(v.options));
  check('2 a button on each note, a Send button, and no table of rows', v.buttons.filter(b => /Give feedback on this/.test(b)).length === 2 && v.buttons.some(b => b === 'Send') && v.rows === 0, JSON.stringify([v.buttons, v.rows]));
  if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, 'training-desktop.png') }); }
  await ctx.close();
});

await section('3 send', async () => {
  await newWorld();
  const { page, ctx } = await openPortal(OFFICER, 'dF');
  await goTraining(page);
  // an empty box asks nothing
  await page.click('#ftnSend');
  await page.waitForTimeout(150);
  check('3 an empty message is told at once and asks the server nothing', asked.filter(a => a[0] === 'foFeedbackSend').length === 0 && /Type a message/.test(await page.evaluate(() => (document.getElementById('toast') || {}).textContent || '')));
  // choose the first note's button ("Old note" is the second card: press the second Toa maoni button)
  await page.evaluate(() => { const b = [...document.querySelectorAll('#view button')].filter(x => /Give feedback on this/.test(x.textContent)); b[1].click(); });
  await page.waitForTimeout(150);
  const about = await page.evaluate(() => ({ shown: !document.getElementById('ftnAbout').classList.contains('hide'), title: (document.getElementById('ftnAboutTitle') || {}).textContent }));
  check('3 pressing a note names it above the box (its title as text)', about.shown && /Old note/.test(about.title) && /<img/.test(about.title), JSON.stringify(about));
  await page.selectOption('#ftnCategory', 'Wasiwasi / Concern');
  await page.fill('#ftnMessage', '  The app is slow in the field  ');
  HOLD_SEND = 700;
  await page.click('#ftnSend');
  await page.click('#ftnSend', { force: true }).catch(() => {});     // a second press while the first is on its way
  const during = await page.evaluate(() => document.getElementById('ftnSend').disabled);
  await page.waitForFunction(() => /Asante/.test((document.getElementById('toast') || {}).textContent || ''), null, { timeout: 6000 }).catch(() => {});
  HOLD_SEND = 0;
  const rows = db._dump('fo_feedback');
  const sent = asked.filter(a => a[0] === 'foFeedbackSend');
  check('3 while it is sending the button is off, and two presses are ONE row', during === true && rows.length === 1 && sent.length === 1, JSON.stringify([during, rows.length, sent.length]));
  check('3 the request carries the handset, the category, the message and the note, and NEVER a name or a team', sent.length === 1 && JSON.stringify(Object.keys(sent[0][1]).sort()) === JSON.stringify(['category', 'dev', 'message', 'trainingId']) && sent[0][1].dev === 'dF' && sent[0][1].trainingId === 'n-old', JSON.stringify(sent[0]));
  check('3 the register row has the REGISTERED HANDSET\'s team and name, the category, the trimmed message and the note it was about', rows.length === 1 && rows[0].team === 'KONGOWE' && rows[0].officer_name === 'ASHA MFANO' && rows[0].category === 'Wasiwasi / Concern' && rows[0].message === 'The app is slow in the field' && rows[0].training_id === 'n-old', JSON.stringify(rows));
  const after = await page.evaluate(() => ({ msg: document.getElementById('ftnMessage').value, about: !document.getElementById('ftnAbout').classList.contains('hide'), btn: document.getElementById('ftnSend').disabled,
    toast: (document.getElementById('toast') || {}).textContent || '' }));
  check('3 afterwards the box is cleared, the note is unchosen, the button is back and the person is thanked', after.msg === '' && after.about === false && after.btn === false && /^Thank you, your feedback was received\.$/.test(after.toast), JSON.stringify(after));
  await ctx.close();
});

await section('4 no handset', async () => {
  await newWorld();
  let { page, ctx } = await openPortal(OFFICER, '');
  await goTraining(page);
  let t = await headText(page);
  check('4 with no handset (the portal opened on a computer) the notes are there, the page says why the form is not, and offers none', /Kupiga simu za portfolio/.test(t) && /registered phone/.test(t) && /HOPE Calls/.test(t) && await page.evaluate(() => !document.getElementById('ftnMessage') && !document.getElementById('ftnSend')), t.slice(0, 200));
  await ctx.close();
  // a handset of ANOTHER team than the code that signed in
  await newWorld();
  db._dump('call_users')[0].team = 'ELSEWHERE';
  ({ page, ctx } = await openPortal(OFFICER, 'dF'));
  await goTraining(page);
  t = await headText(page);
  check('4 a handset of another team than the code is refused in plain words, with no form', /another team/.test(t) && await page.evaluate(() => !document.getElementById('ftnSend')), t.slice(0, 200));
  await ctx.close();
  // a handset an admin switched off
  await newWorld();
  db._dump('call_users')[0].active = false;
  ({ page, ctx } = await openPortal(OFFICER, 'dF'));
  await goTraining(page);
  check('4 a handset an admin switched off is offered no form either', await page.evaluate(() => !document.getElementById('ftnSend')));
  await ctx.close();
});

await section('5 not switched on', async () => {
  await newWorld(null, { missingTables: ['fo_training', 'fo_feedback'] });
  let { page, ctx } = await openPortal(OFFICER, 'dF');
  await goTraining(page);
  let t = await headText(page);
  check('5 before db/RUN-ME-110 an officer is told the office has not posted any training yet, and is shown no file name', /Training has not been posted by the office yet/.test(t) && !/RUN-ME-110/.test(t), t.slice(0, 240));
  await ctx.close();
  ({ page, ctx } = await openPortal(ADMIN, 'dF'));
  await goTraining(page);
  t = await headText(page);
  check('5 the admin is told which file', /RUN-ME-110/.test(t), t.slice(0, 240));
  await ctx.close();
});

await section('6 register', async () => {
  await newWorld();
  let { page, ctx } = await openPortal(OFFICER, 'dF');
  await goTraining(page);
  await page.fill('#ftnMessage', 'Maoni kutoka Training');
  await page.click('#ftnSend');
  await page.waitForFunction(() => /Asante/.test((document.getElementById('toast') || {}).textContent || ''), null, { timeout: 6000 }).catch(() => {});
  await ctx.close();
  ({ page, ctx } = await openPortal(ADMIN, 'dF'));
  await page.evaluate(() => go('fofeedback'));
  await page.waitForFunction(() => /Maoni kutoka Training/.test((document.getElementById('view') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
  const t = await headText(page);
  check('6 the leadership register shows what Training sent, with the officer and the team', /Maoni kutoka Training/.test(t) && /ASHA MFANO/.test(t) && /KONGOWE/.test(t), t.slice(0, 240));
  await ctx.close();
});

await section('7 phone width', async () => {
  await newWorld();
  const { page, ctx } = await openPortal(OFFICER, 'dF', 390);
  await goTraining(page);
  const m = await page.evaluate(() => { const b = document.getElementById('ftnSend'), sc = document.getElementById('body') || document.scrollingElement;
    return { h: b ? Math.round(b.getBoundingClientRect().height) : 0, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, bodyOver: sc ? sc.scrollWidth - sc.clientWidth : 0 }; });
  check('7 at 390 px nothing slides sideways and the Send button is at least a finger tall', m.sw <= m.cw + 1 && m.bodyOver <= 1 && m.h >= 44, JSON.stringify(m));
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'training-phone.png'), fullPage: true });
  await ctx.close();
});

await section('8 the calling screen', async () => {
  await newWorld();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  await signedInThisWeek(ctx);   // Part 211: a fresh browser is signed out by the weekly rule; this check is not about that
  const page = await ctx.newPage();
  const urls = [];
  page.on('request', r => urls.push(r.url()));
  page.on('pageerror', e => errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  page.setDefaultTimeout(9000);
  await page.goto(base + '/call');
  await page.waitForFunction(() => !!document.getElementById('listQ') && typeof S === 'object' && S.entered === true, null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(900);
  const tabs = await page.evaluate(() => [...document.querySelectorAll('#tabs button[data-v]')].map(b => [b.getAttribute('data-v'), (b.textContent || '').trim()]));
  check('8 the calling screen\'s tab bar is Leo, Kesho, Def, Exp, Chr and the leaders\' two: no Mafunzo, no Training', tabs.length >= 5 && !tabs.some(t => /mafunzo|training/i.test(t[0] + ' ' + t[1])), JSON.stringify(tabs));
  const entered = await page.evaluate(() => S.entered === true);
  check('8 the calling screen opened (the check is of the real page, signed in)', entered);
  await page.waitForTimeout(500);
  check('8 it fetched no training module and asked the call door for no training (the door\'s two old functions are only for a page that has not reloaded)', !urls.some(u => /footrain/.test(u)) && !phoneReqs.some(f => /FoTraining|FoFeedback/.test(f)), JSON.stringify([urls.filter(u => /footrain/.test(u)), phoneReqs.filter(f => /Fo/.test(f))]));
  const swap = await page.evaluate(() => { const a = document.getElementById('swapBtn'); return a ? a.getAttribute('href') : null; });
  check('8 the way into the system stays the switch button at the top (it leads to /dashboard)', swap === '/dashboard', String(swap));
  /* THE SWITCH BUTTON IS PRESSED (the review of 21 Dec): a code left from an EARLIER week, with no stamp for this one, is asked for again and the stamp
     of this week goes with it, or the portal throws the code away and meets the person with its sign-in box. */
  await page.route('**/dashboard', r => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>portal</body></html>' }));
  await page.evaluate(() => { localStorage.setItem('hopeCode', 'OLDCODE'); localStorage.setItem('hopeCodeWeek', '1999-01-01'); document.getElementById('swapBtn').classList.remove('hide'); });
  const week = await page.evaluate(() => lastFridayKey_());
  await Promise.all([page.waitForURL('**/dashboard'), page.evaluate(() => document.getElementById('swapBtn').click())]);
  const kept = await page.evaluate(() => [localStorage.getItem('hopeCode'), localStorage.getItem('hopeCodeWeek')]);
  check('8 pressing the switch with a code from an earlier week fetches the registered code and stamps THIS week\'s key, so the portal keeps it', kept[0] === 'KON123' && kept[1] === week, JSON.stringify(kept) + ' vs ' + week);
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'call-tabs.png') });
  await ctx.close();
});
} finally {
  await browser.close();
  srv.close();
  console.warn = warn;
}
check('9 no page error in any world', errs.length === 0, errs.slice(0, 4).join(' | '));
for (const o of ok) console.log('  ok   ' + o);
for (const f of fail) console.log('  FAIL ' + f);
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
