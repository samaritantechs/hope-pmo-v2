/* HR STAFF DATA, ADD STAFF: A TEAM OR A ZONE, AND A CHOSEN TEAM FILLS THE ZONE, IN A REAL BROWSER: the REAL public/app.html and public/mod/advance.js against the REAL
   server (server.js with every real handler of api/) over the repository's own fake database.

     "Adding staff and choosing team should autofill zone - so put both team and zone where one of them must be compulsory and not strictly which so a staff can be added
     with zone without team" -- the owner, 19 Dec 2026 (handbook Part 249, ledger A116)

   What it proves, with made-up zones, teams and staff:

     1. THE FORM: a Team box between Role and Zone, its list holds every team of the viewer's zones with the zone as the label (a team with an empty ZONE cell shows its
        GMO's zone, a team with none shows no label), the Team box is said to be optional and the Zone box is no longer marked required, and no team code is on the page;
     2. TYPING A TEAM FILLS THE ZONE: any case; a derived zone; a team with no zone says so and leaves the zone alone; half a name changes nothing;
     3. SAVING: a team alone (the zone comes from the team and the team is written into the role), a zone alone (the role stays as typed), both (a zone typed beside the
        team wins), neither (the page says so and sends nothing); a team with no zone is refused with the reason, kept on the form, and saved once a zone is typed;
     4. AN EDIT: the Team box starts empty, so saving untouched leaves the role as it was; a team picked on an edit moves the person (role and zone);
     5. A VIEWER WHO HOLDS ONE ZONE is offered the teams of that zone alone, and a team of another zone typed by hand is refused; a reader has no form and no list;
     6. THE PHONE'S WIDTH: the form fits (no sideways scroll), the Team and Zone boxes are both on the screen;
     7. no page error anywhere.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       node tools/browser-checks/portal-hr-staff-add-team.mjs

   CHROME overrides the browser path; SHOTS=<dir> saves pictures; APP_FILE and MOD_DIR run it on another copy of the page and its modules (how the check is seen
   red on the page as it was: give that copy the server's BUILD string, or the page reloads itself). Exit code 0 = everything passed. Made-up people only. */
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

/* Teams & Staff: KIBAHA has no ZONE of its own and sits in its GMO's (DAR CENTER); NOZONE has neither a zone nor a GMO; every team has a code that must never reach the page. */
const teams = [
  { team: 'KONGOWE', zone: 'DAR CENTER', gmo: 'ASHA KIMARO', team_code: 'TC-KONG-01' },
  { team: 'KIBAHA', zone: '', gmo: 'ASHA KIMARO', team_code: 'TC-KIBA-02' },
  { team: 'TEMEKE', zone: 'DAR CENTER', gmo: 'JUMA BAKARI', team_code: 'TC-TEME-03' },
  { team: 'HIMO', zone: 'NORTH', gmo: 'OMARI SEIF', team_code: 'TC-HIMO-04' },
  { team: 'BUNDA', zone: 'LAKE COAST', gmo: '-', team_code: 'TC-BUND-05' },
  { team: 'NOZONE', zone: '', gmo: null, team_code: 'TC-NOZO-06' },
].map(t => ({ opm: null, recovery: null, manager: null, credit: null, expected: null, bike: null, ...t }));
const staff = [
  ['GGG/001/2026', 'ASHA KIMARO', 'GMO - DAR CENTER', 'DAR CENTER'],
  ['GGG/002/2026', 'OMARI SEIF', 'GMO - NORTH', 'NORTH'],
  ['FFF/003/2026', 'JUMA FO', 'Field Officer - TEMEKE', 'DAR CENTER'],
  ['FFF/004/2026', 'NURU FO', 'Field Officer - HIMO', 'NORTH'],
  ['FFF/005/2026', 'LEILA FO', 'Field Officer - BUNDA', 'LAKE COAST'],
].map(([id, name, role, zone], i) => ({ id, name, role, zone, reg_date: '2026-03-0' + (1 + i), phone: '07' + String(10000000 + i * 37).slice(0, 8), phone2: null, residence: null,
  bank: 'CRDB', account: String(15000000000 + i * 7919), nida: null, birth_date: '1990-01-1' + i, status: 'Active' }));
const db = fakeDb({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }],
  teams,
  access_codes: [
    { code: 'ADM1', name: 'DAUDI A', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
    { code: 'MGM1', name: 'MARY MGMT', role: 'MANAGEMENT', teams: ['HIMO'], tabs: ['advstaff'], supervisor: null },
    { code: 'GMN1', name: 'OMARI SEIF', role: 'GMO', teams: ['HIMO'], tabs: ['advstaff'], supervisor: null },
  ],
  roles: [{ role: 'ADMIN', tabs: [] }, { role: 'MANAGEMENT', tabs: ['advstaff'] }, { role: 'GMO', tabs: ['advstaff'] }],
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
const byName = n => staffRows().find(r => r.name === n);

/** The staff form as the page drew it: the order of its boxes, the labels, the team list and the note. Null-safe, so a page without the Team box answers points that fail. */
const formOf = page => page.evaluate(() => {
  const el = id => document.getElementById(id);
  const labelOf = id => { const f = el(id) && el(id).closest('.fld'); return f && f.querySelector('label') ? f.querySelector('label').textContent.trim() : null; };
  const pos = id => { const e = el(id); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), left: Math.round(r.left), width: Math.round(r.width), height: Math.round(r.height) }; };
  const dom = ['asRole', 'asTeam', 'asZone', 'asRes'].filter(id => el(id)).sort((a, b) => (el(a).compareDocumentPosition(el(b)) & 4 ? -1 : 1));
  const team = el('asTeam');
  return {
    dom, teamLabel: labelOf('asTeam'), zoneLabel: labelOf('asZone'), teamPos: pos('asTeam'), zonePos: pos('asZone'),
    teamList: team ? team.getAttribute('list') : null,
    options: Array.prototype.map.call(document.querySelectorAll('#asTeams option'), o => ({ value: o.value, label: o.getAttribute('label') })),
    note: el('asTeamNote') ? el('asTeamNote').textContent.trim() : null,
    teamValue: team ? team.value : null, zoneValue: el('asZone') ? el('asZone').value : null,
    roleValue: el('asRole') ? el('asRole').value : null,
    pageHtml: document.getElementById('drawer') ? document.getElementById('drawer').innerHTML : '',
  };
});
/** Type into the Team box if the page has one (a page without it answers the points that depend on it as failures, not as a crash). */
const typeTeam = async (page, text) => { if (await page.$('#asTeam')) { await page.fill('#asTeam', text); return true; } return false; };
const zoneNow = page => page.inputValue('#asZone');
const noteNow = page => page.evaluate(() => { const n = document.getElementById('asTeamNote'); return n ? n.textContent.trim() : null; });
const toastNow = page => page.evaluate(() => { const t = document.getElementById('toast'); return t ? { text: t.textContent.trim(), shown: t.style.display !== 'none', bad: /bad/.test(t.className) } : null; });
const drawerClosed = page => page.waitForFunction(() => document.getElementById('drawerBg').style.display === 'none', null, { timeout: 8000 });
const openNew = async page => {
  await page.evaluate(() => closeDrawer());
  await page.click('#newAdvStaff');
  await page.waitForSelector('#asZone');
};
const fillBasics = async (page, name, role) => { await page.fill('#asName', name); await page.fill('#asRole', role); };
const waitToast = (page, re) => page.waitForFunction(r => { const t = document.getElementById('toast'); return !!t && t.style.display !== 'none' && new RegExp(r).test(t.textContent); }, re.source, { timeout: 8000 });

let ctx, page;
const sent = [];

await section('1. the form: a Team box between Role and Zone, its list, its words', async () => {
  ctx = await browser.newContext({ viewport: { width: 1366, height: 800 } });
  page = await pageOf(ctx, 'admin');
  page.on('request', r => { if (r.method() === 'POST' && /advStaffSave/.test(r.postData() || '')) sent.push(r.postData()); });
  await signInTo(page, 'ADM1', 'advstaff', '#view tbody tr');
  await page.click('#newAdvStaff');
  await page.waitForSelector('#asZone');
  const f = await formOf(page);
  check('1a. the boxes stand Role, then Team, then Zone, then Residence, and the Team box is above the Zone box on the screen',
    f.dom.join('>') === 'asRole>asTeam>asZone>asRes' && !!f.teamPos && !!f.zonePos && f.teamPos.top < f.zonePos.top && f.teamPos.width > 100 && f.zonePos.width > 100, JSON.stringify({ dom: f.dom, team: f.teamPos, zone: f.zonePos }));
  check('1b. the Team box says it is optional and the Zone box is no longer marked required',
    /TIMU \/ TEAM/.test(f.teamLabel || '') && /hiari \/ optional/.test(f.teamLabel || '') && /ZONE/.test(f.zoneLabel || '') && !/\*/.test(f.zoneLabel || ''), JSON.stringify({ team: f.teamLabel, zone: f.zoneLabel }));
  check('1c. the Team list holds every team A to Z; the zone is the label; a team with an empty ZONE cell shows its GMO\'s zone; a team with none shows no label',
    f.teamList === 'asTeams' && f.options.map(o => o.value).join('|') === 'BUNDA|HIMO|KIBAHA|KONGOWE|NOZONE|TEMEKE'
      && f.options.find(o => o.value === 'KIBAHA').label === 'DAR CENTER' && f.options.find(o => o.value === 'HIMO').label === 'NORTH' && f.options.find(o => o.value === 'NOZONE').label === null, JSON.stringify(f.options));
  check('1d. no team code is anywhere on the page', !/TC-/.test(f.pageHtml) && !/TC-/.test(await page.evaluate(() => document.body.innerHTML)), '');
  check('1e. the form opens with the Team box empty and the note saying how it works',
    f.teamValue === '' && /Zone imejazwa|zone hujazwa|Pick a team and the zone fills in/.test(f.note || ''), JSON.stringify({ team: f.teamValue, note: f.note }));
  await shot(page, 'add-team-1-form.png');
});

await section('2. typing a team fills the zone', async () => {
  const has = await typeTeam(page, 'kongowe');
  check('2a. a team in any case fills the zone: kongowe gives DAR CENTER, and the note says so', has && (await zoneNow(page)) === 'DAR CENTER' && /Zone imejazwa: DAR CENTER\. \/ Zone filled in: DAR CENTER\./.test((await noteNow(page)) || ''), has ? await noteNow(page) : 'no Team box');
  await typeTeam(page, 'KIBAHA');
  check('2b. KIBAHA, whose own ZONE cell is empty, brings its GMO\'s zone (DAR CENTER)', (await zoneNow(page)) === 'DAR CENTER', await zoneNow(page));
  await typeTeam(page, 'himo');
  check('2c. another team brings its own zone: himo gives NORTH', (await zoneNow(page)) === 'NORTH', await zoneNow(page));
  await page.fill('#asZone', 'LAKE COAST');
  await typeTeam(page, 'nozone');
  check('2d. a team with no zone leaves the zone as it was and says so', (await zoneNow(page)) === 'LAKE COAST' && /haina zone .* type the zone/.test((await noteNow(page)) || ''), JSON.stringify({ zone: await zoneNow(page), note: await noteNow(page) }));
  const before = await noteNow(page);
  await typeTeam(page, 'KONG');
  check('2e. half a name changes nothing: no zone filled, the note as it was', (await zoneNow(page)) === 'LAKE COAST' && (await noteNow(page)) === before, JSON.stringify({ zone: await zoneNow(page), note: await noteNow(page) }));
  await typeTeam(page, '');
  check('2f. an emptied Team box leaves the zone where it is', (await zoneNow(page)) === 'LAKE COAST', await zoneNow(page));
});

await section('3. saving: a team alone, a zone alone, both, neither', async () => {
  // A TEAM ALONE: the zone box emptied by hand, so that only the team goes
  await openNew(page);
  await fillBasics(page, 'TEAM ONLY TESTER', 'Field Officer');
  await typeTeam(page, 'TEMEKE');
  await page.fill('#asZone', '');
  const n0 = sent.length;
  await page.click('#asSave');
  await drawerClosed(page);
  let r = byName('TEAM ONLY TESTER');
  check('3a. a team alone saves: the zone comes from the team and the team is written into the role', !!r && r.zone === 'DAR CENTER' && r.role === 'Field Officer - TEMEKE' && sent.length === n0 + 1, JSON.stringify(r && { zone: r.zone, role: r.role }));
  check('3b. the toast says what was written: the ID, the role with its team and the zone', /Imeongezwa \/ Added: .* \u00B7 Field Officer - TEMEKE \u00B7 DAR CENTER/.test(((await toastNow(page)) || {}).text || ''), JSON.stringify(await toastNow(page)));

  // A ZONE ALONE: the role stays as typed
  await openNew(page);
  await fillBasics(page, 'ZONE ONLY TESTER', 'Field Officer');
  await page.fill('#asZone', 'NORTH');
  await page.click('#asSave');
  await drawerClosed(page);
  r = byName('ZONE ONLY TESTER');
  check('3c. a zone alone saves as it always did: the role stays as typed, no team in it', !!r && r.zone === 'NORTH' && r.role === 'Field Officer', JSON.stringify(r && { zone: r.zone, role: r.role }));
  check('3d. the toast for a zone alone names the zone and no role with a team', /Imeongezwa \/ Added: [^\u00B7]*\u00B7 NORTH$/.test(((await toastNow(page)) || {}).text || ''), JSON.stringify(await toastNow(page)));

  // BOTH: a zone typed beside the team wins
  await openNew(page);
  await fillBasics(page, 'BOTH TESTER', 'Field Officer');
  await typeTeam(page, 'KONGOWE');
  await page.fill('#asZone', 'NORTH');
  await page.click('#asSave');
  await drawerClosed(page);
  r = byName('BOTH TESTER');
  check('3e. a team and a zone typed beside it: the zone typed wins, the team is still written into the role', !!r && r.zone === 'NORTH' && r.role === 'Field Officer - KONGOWE', JSON.stringify(r && { zone: r.zone, role: r.role }));

  // NEITHER: the page says so and sends nothing
  await openNew(page);
  await fillBasics(page, 'NEITHER TESTER', 'Field Officer');
  const rowsBefore = staffRows().length, sentBefore = sent.length;
  await page.click('#asSave');
  await waitToast(page, /Chagua timu au zone/).catch(() => {});
  const tn = await toastNow(page);
  check('3f. with neither a team nor a zone the page says "Chagua timu au zone / Pick a team or a zone", in red, and sends nothing',
    !!tn && /Chagua timu au zone\. \/ Pick a team or a zone\./.test(tn.text) && tn.bad && sent.length === sentBefore && staffRows().length === rowsBefore, JSON.stringify({ toast: tn, sent: sent.length - sentBefore }));
  check('3g. the form stays open for the person to go on', (await page.$('#asZone')) !== null);

  // A TEAM WITH NO ZONE: refused with the reason, kept on the form; saved once a zone is typed
  await typeTeam(page, 'NOZONE');
  await page.click('#asSave');
  await waitToast(page, /haina zone/).catch(() => {});
  const tz = await toastNow(page);
  check('3h. a team that has no zone anywhere is refused in words (no zone on Teams & Staff: type the zone), kept on the form, nothing written',
    !!tz && /haina zone/.test(tz.text) && /type the zone/.test(tz.text) && tz.bad && !byName('NEITHER TESTER') && (await page.$('#asZone')) !== null, JSON.stringify(tz));
  await page.fill('#asZone', 'DAR CENTER');
  await page.click('#asSave');
  await drawerClosed(page);
  r = byName('NEITHER TESTER');
  check('3i. the same form, with the zone typed, saves: role "Field Officer - NOZONE", zone DAR CENTER', !!r && r.zone === 'DAR CENTER' && r.role === 'Field Officer - NOZONE', JSON.stringify(r && { zone: r.zone, role: r.role }));
});

await section('4. an edit: the Team box starts empty', async () => {
  await page.evaluate(() => closeDrawer());
  await page.click('#view tbody tr:has-text("NURU FO") td:nth-child(3)');
  await page.waitForSelector('#asZone');
  const f = await formOf(page);
  check('4a. on an edit the Team box is empty and the zone and role are the row\'s own', f.teamValue === '' && f.zoneValue === 'NORTH' && f.roleValue === 'Field Officer - HIMO', JSON.stringify({ team: f.teamValue, zone: f.zoneValue, role: f.roleValue }));
  check('4b. the note on an edit says to pick a team only to change it', /pick a team only to change it/.test(f.note || ''), f.note);
  await page.click('#asSave');
  await drawerClosed(page);
  check('4c. saving an edit without touching the Team box leaves the role exactly as it was', byName('NURU FO').role === 'Field Officer - HIMO' && byName('NURU FO').zone === 'NORTH', JSON.stringify(byName('NURU FO')));
  await page.click('#view tbody tr:has-text("NURU FO") td:nth-child(3)');
  await page.waitForSelector('#asZone');
  await typeTeam(page, 'TEMEKE');
  const zAfterPick = await zoneNow(page);
  await page.click('#asSave');
  await drawerClosed(page);
  check('4d. a team picked on an edit moves the person: the zone fills in and the role takes the team', zAfterPick === 'DAR CENTER' && byName('NURU FO').role === 'Field Officer - TEMEKE' && byName('NURU FO').zone === 'DAR CENTER', JSON.stringify({ zoneBox: zAfterPick, row: byName('NURU FO') }));
});

await section('5. a viewer who holds one zone, and a reader', async () => {
  const c2 = await browser.newContext({ viewport: { width: 1366, height: 800 } });
  const p2 = await pageOf(c2, 'management');
  const sent2 = [];
  p2.on('request', r => { if (r.method() === 'POST' && /advStaffSave/.test(r.postData() || '')) sent2.push(r.postData()); });
  /* the RAW answers of advStaff, as the server sent them: a team's sign-in code could ride in one without any screen drawing it */
  const raw2 = [];
  p2.on('response', async r => {
    try { if (r.request().method() === 'POST' && /"fn":"advStaff"/.test(r.request().postData() || '')) raw2.push(await r.text()); } catch (e) { /* a page that closes while it answers */ }
  });
  await signInTo(p2, 'MGM1', 'advstaff', '#view tbody tr');
  await p2.click('#newAdvStaff');
  await p2.waitForSelector('#asZone');
  const f = await formOf(p2);
  check('5a. a MANAGEMENT code over HIMO is offered the teams of NORTH alone, with the zone as the label', f.options.map(o => o.value).join('|') === 'HIMO' && f.options[0].label === 'NORTH', JSON.stringify(f.options));
  check('5b. nothing on the page names a team of another zone (KONGOWE, TEMEKE, BUNDA, KIBAHA) or a team code', !/KONGOWE|TEMEKE|BUNDA|KIBAHA|TC-/.test(f.pageHtml), '');
  const answers2 = raw2.map(t => { try { return JSON.parse(t); } catch (e) { return null; } }).filter(Boolean);
  const offered2 = answers2.length ? answers2[answers2.length - 1] : null;
  const listed2 = offered2 && offered2.result && offered2.result.teamZones ? offered2.result.teamZones : (offered2 && offered2.teamZones) || null;
  /* her zone's staff rows may name another team inside a role (a person saved with a typed zone and a team of another zone: section 3), so only the LIST of teams is held to her zone */
  check('5b2. the raw answer the server sent for her lists the teams of her zone alone, each as { team, zone } and nothing else, and no team\'s sign-in code anywhere in it',
    !!listed2 && listed2.length === 1 && listed2[0].team === 'HIMO' && listed2[0].zone === 'NORTH' && Object.keys(listed2[0]).sort().join(',') === 'team,zone' && !raw2.some(t => /TC-/.test(t)),
    JSON.stringify({ answers: raw2.length, listed: listed2, withCode: raw2.filter(t => /TC-/.test(t)).length }));
  await fillBasics(p2, 'MANAGER ZONE TESTER', 'Field Officer');
  await p2.fill('#asTeam', 'KONGOWE');
  const zoneKept = await p2.inputValue('#asZone');
  const rowsBefore = staffRows().length;
  await p2.click('#asSave');
  await waitToast(p2, /access to team KONGOWE/).catch(() => {});
  const t1 = await toastNow(p2);
  check('5c. a team of another zone typed by hand fills no zone and is refused by the server: "You do not have access to team KONGOWE", nothing written',
    zoneKept === '' && !!t1 && /You do not have access to team KONGOWE/.test(t1.text) && t1.bad && staffRows().length === rowsBefore, JSON.stringify({ zone: zoneKept, toast: t1 }));
  await p2.fill('#asTeam', 'himo');
  const z2 = await p2.inputValue('#asZone');
  await p2.click('#asSave');
  await drawerClosed(p2);
  const r = byName('MANAGER ZONE TESTER');
  check('5d. a team of her own zone fills NORTH and saves, with the role "Field Officer - HIMO"', z2 === 'NORTH' && !!r && r.zone === 'NORTH' && r.role === 'Field Officer - HIMO', JSON.stringify({ zoneBox: z2, row: r && { zone: r.zone, role: r.role } }));
  await c2.close();

  const c3 = await browser.newContext({ viewport: { width: 1366, height: 800 } });
  const p3 = await pageOf(c3, 'gmo');
  await signInTo(p3, 'GMN1', 'advstaff', '#view tbody tr');
  const reader = await p3.evaluate(() => ({ newBtn: !!document.getElementById('newAdvStaff'), teams: (S.advStaffMeta && S.advStaffMeta.teamZones) ? S.advStaffMeta.teamZones.length : -1, canEdit: S.advStaffMeta ? S.advStaffMeta.canEdit : null }));
  check('5e. a reader has no New button and is sent no team list', !reader.newBtn && reader.teams === 0 && reader.canEdit === false, JSON.stringify(reader));
  await c3.close();
});

await section('6. the phone\'s width', async () => {
  const c4 = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const p4 = await pageOf(c4, 'phone');
  await signInTo(p4, 'ADM1', 'advstaff', '#view tbody tr');
  await p4.click('#newAdvStaff');
  await p4.waitForSelector('#asZone');
  await typeTeam(p4, 'KIBAHA');
  const m = await p4.evaluate(() => {
    const d = document.getElementById('drawer'), vw = document.documentElement.clientWidth;
    const box = id => { const e = document.getElementById(id); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width) }; };
    return { sideways: d.scrollWidth > d.clientWidth + 1, vw, team: box('asTeam'), zone: box('asZone'), zoneValue: document.getElementById('asZone').value };
  });
  check('6a. the form does not scroll sideways at 390 px and the Team and Zone boxes are both inside the screen',
    !m.sideways && !!m.team && !!m.zone && m.team.left >= 0 && m.team.right <= m.vw && m.zone.left >= 0 && m.zone.right <= m.vw && m.team.width > 150 && m.zone.width > 150, JSON.stringify(m));
  check('6b. at 390 px the team still fills the zone (KIBAHA gives DAR CENTER)', m.zoneValue === 'DAR CENTER', m.zoneValue);
  await shot(p4, 'add-team-2-phone.png');
  await c4.close();
});

check('7. no page error anywhere', errs.length === 0, errs.slice(0, 3).join(' ; '));

await browser.close();
server.close();
console.log(ok.map(x => '  PASS ' + x).join('\n'));
if (fail.length) console.log(fail.map(x => '  FAIL ' + x).join('\n'));
console.log('\n' + ok.length + ' passed, ' + fail.length + ' failed');
process.exit(fail.length ? 1 : 0);
