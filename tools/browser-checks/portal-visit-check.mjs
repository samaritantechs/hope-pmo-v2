/* THE VISIT CHECK IN A REAL BROWSER: the REAL public/app.html and public/mod/visitchk.js against the REAL server (server.js with every real handler of api/) over the
   repository's own fake database (handbook Part 275).

     "followup photo-verification points: a leader submits a defaulter-visit photo, a settings-configured role (e.g. PMO) ticks/verifies it for points, more points if
      the customer then pays."                                                                            -- the owner, 12 Dec 2026, item 24

   What it proves, with made-up people:
     1. A CHECKER (a role ticked for the tab, one team) finds "Ukaguzi wa ziara / Visit check" under Management: the four counters, a row for each visit of their team,
        waiting first, with the photos, what was paid after and the status; no visit of another team;
     2. A TAP shows the visit's facts and one button for each photo; a photo is drawn only when its button is pressed, and only one request is made for it;
     3. VERIFY with a note, REJECT (asked first) and UNDO: the server keeps one row a visit and the list reads it back; the filter shows only what was chosen;
     4. A person's OWN visit has no buttons and says why; an ADMIN sees every team;
     5. BEFORE db/RUN-ME-131 the tab says the file and offers no verdict; the card says from which week only verified visits count;
     6. what a person typed (a name, a note) is drawn as TEXT: nothing runs;
     7. THE PAGE does not slide sideways at 1700, 1366 or a phone's 390 pixels; no page error;
     8. INSIDE THE IMPREST CARD (handbook Part 304): a holder of the tab opens a follow-up imprest, presses once to list that trip's visits, verifies one from there and is
        brought back to the imprest; a person without the tab has no such button.

   Lives OUTSIDE test/ on purpose (see call-warmstart.mjs): it needs a browser. To run it:

       npm i --no-save playwright-core
       CHROME=/opt/pw-browsers/chromium node tools/browser-checks/portal-visit-check.mjs

   SHOTS=<dir> saves pictures. Exit code 0 = everything passed. Made-up people only. */
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
import { chromium } from 'playwright-core';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const SHOTS = process.env.SHOTS || '';
const { fakeDb } = await import(path.join(ROOT, 'test/fake-db.mjs'));
const { supabase } = await import(path.join(ROOT, 'api/_lib/supabase.js'));
const { noteAnswersChanged } = await import(path.join(ROOT, 'api/_lib/answer-cache.js'));
const { noteSettingsWritten } = await import(path.join(ROOT, 'api/_lib/portal-core.js'));
const { createServer } = await import(path.join(ROOT, 'server.js'));

/* ---- a small real picture (a PNG made here: two colours, so that it is seen) ---- */
function crc32(buf) { let c, crc = 0xffffffff; for (let i = 0; i < buf.length; i++) { c = (crc ^ buf[i]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
function png(w, h, rgb1, rgb2) {
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, g, b] = x < w / 2 ? rgb1 : rgb2; raw.set([r, g, b], y * (1 + w * 3) + 1 + x * 3); }
  return 'data:image/png;base64,' + Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]).toString('base64');
}
const PIC_C = png(320, 240, [30, 120, 200], [240, 200, 40]), PIC_G = png(320, 240, [200, 60, 60], [60, 160, 90]);

/* ---- the dates: worked out from today (East Africa), so the check runs on any day ---- */
const key = d => d.toISOString().slice(0, 10);
const add = (k, n) => { const d = new Date(k + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return key(d); };
const TODAY = key(new Date(Date.now() + 3 * 3600 * 1000));

const TRIP_A = '11111111-1111-4111-8111-111111111111', TRIP_B = '22222222-2222-4222-8222-222222222222';
const PID = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const shot = (n, by, ref, ago, trip, o = {}) => ({ id: PID(n), ref, docket_key: null, team: 'KONGOWE', party: 'C', photo: PIC_C, photo_bytes: 500, camera_label: null, taken_by: by,
  taken_at: add(TODAY, -ago) + 'T07:0' + (n % 6) + ':00.000Z', created_at: add(TODAY, -ago) + 'T07:00:00.000Z', imprest_id: trip, ...o });
const listed = (trip, ref, name) => ({ imprest_id: trip, ref, full_name: name, team: 'KONGOWE', leader: null, taken_at: add(TODAY, -3) + 'T06:00:00.000Z' });
const T = team => ({ team, zone: 'DAR EAST', team_code: team.slice(0, 3) + ' 1', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null });
const ROLES = [{ role: 'ADMIN', tabs: [] }, { role: 'VISIT CHECKER', tabs: ['visitchk'] }, { role: 'IMPREST VISITS', tabs: ['visitchk', 'impchk'] }, { role: 'IMPREST ONLY', tabs: ['impchk'] }];
const CODES = [
  { code: 'ADM1', name: 'THE ADMIN', role: 'ADMIN', teams: [], tabs: [], supervisor: null },
  { code: 'CHK1', name: 'PILI CHECKER', role: 'VISIT CHECKER', teams: ['KONGOWE'], tabs: [], supervisor: null },
  { code: 'OWN1', name: 'ASHA LEADER', role: 'VISIT CHECKER', teams: ['KONGOWE'], tabs: [], supervisor: null },
  { code: 'CHK2', name: 'CHECKER TWO', role: 'IMPREST VISITS', teams: ['KONGOWE'], tabs: [], supervisor: null },
  { code: 'CHK3', name: 'CHECKER THREE', role: 'IMPREST ONLY', teams: ['KONGOWE'], tabs: [], supervisor: null },
];
const trip = (id, o = {}) => ({ id, requested_at: add(TODAY, -5) + 'T06:00:00.000Z', staff_code: 'OWN1', staff_name: 'ASHA LEADER', full_name: 'ASHA LEADER', imprest_role: 'LEADER',
  travel_date: add(TODAY, -3), destination: 'KONGOWE', total: 30000, status: 'approved', retired_at: add(TODAY, -1) + 'T09:00:00.000Z', retire_total: 30000, retire_balance: 0,
  checked_at: null, checked_by: null, check_flagged: false, check_comment: null, purpose_kind: 'FOLLOWUP', scope_kind: 'TEAM', scope_value: 'KONGOWE', ...o });
const tables = () => ({
  settings: [{ key: 'SYSTEM_OPEN', value: 'YES' }], teams: [T('KONGOWE'), T('MBEZI')], roles: ROLES.map(r => ({ ...r })), access_codes: CODES.map(c => ({ ...c })),
  staff_registry: [], audit_log: [], call_logs: [], call_agents: [], claudian_chats: [],
  followup_photos: [
    shot(1, 'ASHA LEADER', 'R1', 4, TRIP_A), shot(2, 'ASHA LEADER', 'R1', 4, TRIP_A, { party: 'G', photo: PIC_G }),
    shot(3, 'ASHA LEADER', 'R2', 3, TRIP_A), shot(4, 'ECHO LEADER', 'R3', 1, TRIP_A),
    shot(5, 'ECHO LEADER', 'R9', 2, TRIP_B, { team: 'MBEZI' }),
  ],
  imprest_followup_refs: [listed(TRIP_A, 'R1', 'CUSTOMER ONE'), listed(TRIP_A, 'R2', '<img src=x onerror="window.pwned=1">TWO'), listed(TRIP_A, 'R3', 'CUSTOMER THREE'), listed(TRIP_B, 'R9', 'CUSTOMER NINE')],
  followup_visit_checks: [], imprest_requests: [trip(TRIP_A)], imprest_retirements: [], imprest_photos: [],
  received_payments: [{ ref_no: 'R1', paid_at: add(TODAY, -2), amount_paid: 12500 }, { ref_no: 'R2', paid_at: add(TODAY, -9), amount_paid: 4000 }],
});
let DB = fakeDb(tables());
const useWorld = db => { DB = db; supabase.from = db.from; supabase.rpc = db.rpc; noteAnswersChanged(supabase); noteSettingsWritten(supabase); return db; };
useWorld(DB);
console.warn = () => {}; console.error = () => {};

const server = createServer();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ executablePath: CHROME });
const ok = [], fail = [], errs = [];
const check = (name, cond, extra) => { const s = name + (extra ? ' -- ' + String(extra).slice(0, 600) : ''); if (cond) ok.push(s); else fail.push(s); };
const BENIGN = /favicon|status of 40[0134]|status of 50[03]|ERR_FAILED|Failed to fetch|boot failed|manifest|serviceWorker|sw\.js|Failed to load resource|brand/i;
const shotAt = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name), fullPage: false }); };
const section = async (title, fn) => { try { await fn(); } catch (e) { fail.push(title + ': the check could not go on here -- ' + String((e && e.message) || e).split('\n')[0].slice(0, 260)); } };

async function pageOf(label, viewport = { width: 1700, height: 1000 }) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: SHOTS ? 2 : 1 });
  const page = await ctx.newPage();
  page.asked = [];
  page.on('pageerror', e => errs.push(label + ': ' + String(e)));
  page.on('console', m => { if (m.type() === 'error' && !BENIGN.test(m.text())) errs.push(label + ' console: ' + m.text()); });
  page.dialogs = [];
  page.on('dialog', d => { page.dialogs.push(d.message()); return d.accept(); });
  page.on('request', r => { if (/\/api\/portal$/.test(r.url()) && r.method() === 'POST') { try { const b = JSON.parse(r.postData() || '{}'); page.asked.push([b.fn, b.args || {}]); } catch (e) { /* not ours */ } } });
  page.setDefaultTimeout(12000);
  return { page, ctx };
}
async function signIn(page, code) {
  await page.goto(base + '/portal');
  await page.waitForSelector('#code');
  await page.fill('#code', code);
  await page.click('#inBtn');
  await page.waitForFunction(() => typeof S === 'object' && !!S.me);
  await page.waitForSelector('#nav button');
}
const waitScreen = page => page.waitForFunction(() => S.view === 'visitchk' && !!S.vkc && (document.querySelector('#mainCard tbody tr[data-i]') || document.querySelector('#view .note')), null, { timeout: 12000 });
const toVisits = async page => { await page.evaluate(() => go('visitchk', {})); await waitScreen(page); };
const rowsOf = page => page.evaluate(() => [...document.querySelectorAll('#mainCard tbody tr[data-i]')].map(tr => [...tr.children].map(c => (c.textContent || '').replace(/\s+/g, ' ').trim())));
const headsOf = page => page.evaluate(() => [...document.querySelectorAll('#mainCard thead th')].map(th => (th.textContent || '').replace(/\s+/g, ' ').trim()));
const kpisOf = page => page.evaluate(() => [...document.querySelectorAll('#view .kpis .kpi')].map(k => ((k.querySelector('.v') || {}).textContent || '').trim()));
const viewText = page => page.evaluate(() => (document.getElementById('view') || {}).textContent.replace(/\s+/g, ' '));
const drawerText = page => page.evaluate(() => (document.getElementById('drawer') || {}).textContent.replace(/\s+/g, ' '));
const openRow = async (page, ref) => {
  const i = await page.evaluate(r => [...document.querySelectorAll('#mainCard tbody tr[data-i]')].findIndex(tr => [...tr.children].some(c => c.textContent.trim() === r)), ref);
  if (i < 0) throw new Error('no row for ' + ref);
  await page.locator('#mainCard tbody tr[data-i]').nth(i).click();
  await page.waitForFunction(() => /block|flex/.test(document.getElementById('drawerBg').style.display) && document.querySelector('#drawer h3'));
  await page.waitForTimeout(150);
};
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

await section('the checker', async () => {
  const { page, ctx } = await pageOf('checker');
  await signIn(page, 'CHK1');
  const nav = await page.evaluate(() => (document.getElementById('nav') || {}).textContent.replace(/\s+/g, ' '));
  check('the menu shows Visit check', /Visit check/.test(nav), nav.slice(0, 200));
  await toVisits(page);
  const heads = await headsOf(page), rows = await rowsOf(page);
  check('the columns', ['Siku', 'Mteja', 'REF', 'Timu', 'Aliyepiga', 'Picha', 'Malipo', 'Hali'].every(h => heads.some(x => x.indexOf(h) >= 0)), heads.join(' | '));
  check('a row for each visit of the team, newest first, none of another team', rows.length === 3 && rows.map(r => r.find(c => /^R\d$/.test(c))).join() === 'R3,R2,R1', JSON.stringify(rows));
  const k = await kpisOf(page);
  check('the counters: three waiting, nothing decided', k.join() === '3,0,0,0', k.join());
  const r1 = rows.find(r => r.includes('R1')) || [];
  check('R1: a customer and a guarantor photo, paid after, waiting', r1.includes('1 mteja / customer + 1 mdhamini / guarantor') && r1.some(c => /^Amelipa \/ Paid TZS 12,500/.test(c)) && r1.includes('Inasubiri / Waiting'), JSON.stringify(r1));
  const r2 = rows.find(r => r.includes('R2')) || [];
  check('R2: a payment before the visit is not one of its window: still open', r2.includes('Bado / Not yet'), JSON.stringify(r2));
  await shotAt(page, 'visit-list.png');
  check('the page does not slide sideways at 1700', (await overflow(page)) <= 0, await overflow(page));

  await openRow(page, 'R1');
  let d = await drawerText(page);
  check('the card says the customer, the taker and the status, and offers both photos', /CUSTOMER ONE/.test(d) && /ASHA LEADER/.test(d) && /Mdhamini \/ Guarantor/.test(d) && /Hakiki \/ Verify/.test(d) && /Kataa \/ Reject/.test(d), d.slice(0, 300));
  check('before the first verdict the card says what it will start', /Once the first visit is decided/.test(d), d.slice(-260));
  const before = page.asked.filter(a => a[0] === 'visitCheckPhoto').length;
  await page.locator('#drawer button', { hasText: 'Mteja / Customer' }).first().click();
  await page.waitForFunction(() => { const i = document.querySelector('#vkcView img'); return i && i.complete && i.naturalWidth > 0; });
  check('a press draws the photo, asked once', before === 0 && page.asked.filter(a => a[0] === 'visitCheckPhoto').length === 1);
  await shotAt(page, 'visit-card.png');
  await page.fill('#vkcNote', 'seen at the shop <b>x</b>');
  await page.locator('#drawer button', { hasText: 'Hakiki / Verify' }).click();
  await page.waitForFunction(() => /Ziara imehakikiwa/.test((document.getElementById('toast') || {}).textContent || ''));
  await page.waitForFunction(() => [...document.querySelectorAll('#mainCard tbody tr[data-i]')].some(tr => /Imehakikiwa \/ Verified/.test(tr.textContent)));
  let kept = DB._dump('followup_visit_checks');
  check('the server keeps one row, by this checker', kept.length === 1 && kept[0].verdict === 'verified' && kept[0].checked_by === 'PILI CHECKER' && kept[0].ref === 'R1', JSON.stringify(kept));
  check('and the counters follow', (await kpisOf(page)).join() === '2,1,0,1', (await kpisOf(page)).join());

  await openRow(page, 'R2');
  d = await drawerText(page);
  const monday = k => add(k, 1 - (new Date(k + 'T00:00:00Z').getUTCDay() || 7));
  check('and from then on it names the week checking began', new RegExp('From the week of ' + monday(TODAY)).test(d), d.slice(-260));
  check('a name a person typed is text, never a picture that runs', /<img src=x/.test(d) && (await page.evaluate(() => window.pwned)) === undefined, d.slice(0, 200));
  await page.locator('#drawer button', { hasText: 'Kataa / Reject' }).click();
  await page.waitForFunction(() => /Ziara imekataliwa/.test((document.getElementById('toast') || {}).textContent || ''));
  check('reject asked first', page.dialogs.length === 1 && /Kataa ziara hii/.test(page.dialogs[0]), page.dialogs.join(' / '));
  await page.waitForFunction(() => [...document.querySelectorAll('#mainCard tbody tr[data-i]')].some(tr => /Imekataliwa \/ Rejected/.test(tr.textContent)));

  await page.selectOption('#view select[data-filter="status"]', 'WAITING');
  await page.waitForTimeout(250);
  const waiting = await rowsOf(page);
  check('the filter shows only the waiting ones', waiting.length === 1 && waiting[0].includes('R3'), JSON.stringify(waiting));
  await page.selectOption('#view select[data-filter="status"]', '');
  await page.waitForTimeout(250);

  await openRow(page, 'R1');
  d = await drawerText(page);
  check('a decided visit shows who decided, the note as text, and undo', /Aliyeamua \/ Decided by/.test(d) && /seen at the shop <b>x<\/b>/.test(d) && /Rudisha kusubiri \/ Undo/.test(d), d.slice(0, 400));
  await page.locator('#drawer button', { hasText: 'Undo' }).click();
  await page.waitForFunction(() => /Imerudishwa kusubiri/.test((document.getElementById('toast') || {}).textContent || ''));
  await page.waitForTimeout(400);
  kept = DB._dump('followup_visit_checks');
  check('undo takes the row away', kept.length === 1 && kept[0].ref === 'R2', JSON.stringify(kept));

  await page.setViewportSize({ width: 1366, height: 900 });
  await page.waitForTimeout(250);
  check('the page does not slide sideways at 1366', (await overflow(page)) <= 0, await overflow(page));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  check('the page does not slide sideways at 390', (await overflow(page)) <= 0, await overflow(page));
  await shotAt(page, 'visit-phone.png');
  await openRow(page, 'R3');
  await page.locator('#drawer button', { hasText: 'Mteja / Customer' }).first().click();
  await page.waitForFunction(() => { const i = document.querySelector('#vkcView img'); return i && i.complete && i.naturalWidth > 0; });
  const wide = await page.evaluate(() => { const i = document.querySelector('#vkcView img'), d = document.getElementById('drawer'); return [i.getBoundingClientRect().right, d.getBoundingClientRect().right]; });
  check('on a phone the photo stays inside its card', wide[0] <= wide[1] + 1, wide.join(' / '));
  await shotAt(page, 'visit-phone-card.png');
  await ctx.close();
});

await section('the leader whose visits they are', async () => {
  const { page, ctx } = await pageOf('own');
  await signIn(page, 'OWN1');
  await toVisits(page);
  const rows = await rowsOf(page);
  check('the own visits are marked as theirs', rows.filter(r => r.some(c => /yako \/ yours/.test(c))).length === 2, JSON.stringify(rows));
  await openRow(page, 'R1');
  const d = await drawerText(page);
  check('their own visit has no buttons and says why', /Huwezi kuhakiki ziara yako mwenyewe/.test(d) && !/Hakiki \/ Verify/.test(d), d.slice(0, 300));
  await ctx.close();
});

await section('the admin', async () => {
  const { page, ctx } = await pageOf('admin');
  await signIn(page, 'ADM1');
  await toVisits(page);
  const rows = await rowsOf(page);
  check('an admin sees every team', rows.length === 4 && rows.some(r => r.includes('R9')), JSON.stringify(rows.map(r => r.join('|'))));
  await ctx.close();
});

await section('before the table is there', async () => {
  useWorld(fakeDb(tables(), { missingTables: ['followup_visit_checks'] }));
  const { page, ctx } = await pageOf('before');
  await signIn(page, 'CHK1');
  await toVisits(page);
  const v = await viewText(page);
  check('the tab names the file', /RUN-ME-131/.test(v), v.slice(0, 300));
  await openRow(page, 'R1');
  const d = await drawerText(page);
  check('no verdict is offered, and the card says why', !/Hakiki \/ Verify/.test(d) && /RUN-ME-131/.test(d), d.slice(0, 400));
  await ctx.close();
});

await section('inside the imprest card', async () => {
  useWorld(fakeDb(tables()));
  const { page, ctx } = await pageOf('imprest card');
  await signIn(page, 'CHK2');
  await page.evaluate(() => go('impchk', {}));
  await page.waitForFunction(() => S.view === 'impchk' && !!document.querySelector('#mainCard tbody tr[data-i]'), null, { timeout: 12000 });
  await page.locator('#mainCard tbody tr[data-i]').first().click();
  await page.waitForSelector('#drawer .imp-vkc-open');
  let d = await drawerText(page);
  check('the imprest check card offers the trip\'s visit check, and asks nothing until it is pressed', /Ukaguzi wa ziara \/ Visit check/.test(d) && page.asked.filter(a => a[0] === 'visitCheckList').length === 0, d.slice(0, 300));
  await page.click('#drawer .imp-vkc-open');
  await page.waitForSelector('#drawer .imp-vkc-row');
  const rowsIn = await page.evaluate(() => [...document.querySelectorAll('#drawer .imp-vkc-row')].map(x => x.textContent.replace(/\s+/g, ' ')));
  check('this trip\'s three visits and no other trip\'s', rowsIn.length === 3 && ['R1', 'R2', 'R3'].every(ref => rowsIn.some(x => x.includes(ref))) && !rowsIn.some(x => x.includes('R9')), JSON.stringify(rowsIn));
  check('asked once, for this trip only', JSON.stringify(page.asked.filter(a => a[0] === 'visitCheckList').map(a => a[1])) === JSON.stringify([{ imprestId: TRIP_A }]), JSON.stringify(page.asked));
  check('a name a person typed is text here too', (await page.evaluate(() => window.pwned)) === undefined);
  await shotAt(page, 'imprest-visits-1700.png');
  await page.locator('#drawer .imp-vkc-row', { hasText: 'R1' }).locator('button').click();
  await page.waitForFunction(() => /Back to the imprest/.test(document.getElementById('drawer').textContent));
  d = await drawerText(page);
  check('the visit opens with its photos, the verdict buttons and a way back', /CUSTOMER ONE/.test(d) && /Hakiki \/ Verify/.test(d) && /Back to the imprest/.test(d) && /Mdhamini \/ Guarantor/.test(d), d.slice(0, 300));
  await page.locator('#drawer button', { hasText: 'Hakiki / Verify' }).click();
  await page.waitForFunction(() => !!document.querySelector('#drawer .imp-vkc-row') && /Ukaguzi —/.test(document.getElementById('drawer').textContent));
  const after = await page.evaluate(() => [...document.querySelectorAll('#drawer .imp-vkc-row')].map(x => x.textContent.replace(/\s+/g, ' ')));
  check('verified from the card: back on the imprest, the row reads verified', after.find(x => x.includes('R1')).includes('Imehakikiwa / Verified'), JSON.stringify(after));
  const kept = DB._dump('followup_visit_checks');
  check('and the server keeps it under this checker', kept.length === 1 && kept[0].checked_by === 'CHECKER TWO' && kept[0].ref === 'R1' && kept[0].verdict === 'verified', JSON.stringify(kept));
  await page.locator('#drawer .imp-vkc-row', { hasText: 'R2' }).locator('button').click();
  await page.waitForFunction(() => /Back to the imprest/.test(document.getElementById('drawer').textContent));
  await page.locator('#drawer button', { hasText: 'Back to the imprest' }).click();
  await page.waitForFunction(() => !!document.querySelector('#drawer .imp-vkc-row') && /Ukaguzi —/.test(document.getElementById('drawer').textContent));
  check('Back returns to the imprest without a verdict', (await page.evaluate(() => document.querySelector('#drawer .imp-vkc').textContent)).includes('Inasubiri / Waiting'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  const wide = await page.evaluate(() => { const dr = document.getElementById('drawer'); return [dr.scrollWidth, dr.clientWidth]; });
  check('on a phone the list stays inside the card', wide[0] <= wide[1] + 1 && (await overflow(page)) <= 0, wide.join(' / '));
  await shotAt(page, 'imprest-visits-390.png');
  await ctx.close();
});

await section('inside the imprest card, without the tab', async () => {
  useWorld(fakeDb(tables()));
  const { page, ctx } = await pageOf('no visit tab');
  await signIn(page, 'CHK3');
  await page.evaluate(() => go('impchk', {}));
  await page.waitForFunction(() => S.view === 'impchk' && !!document.querySelector('#mainCard tbody tr[data-i]'), null, { timeout: 12000 });
  await page.locator('#mainCard tbody tr[data-i]').first().click();
  await page.waitForFunction(() => /Ukaguzi —/.test((document.getElementById('drawer') || {}).textContent || ''));
  const d = await drawerText(page);
  check('no Visit check button for a role without the tab', !/Visit check/.test(d) && !(await page.locator('#drawer .imp-vkc-open').count()), d.slice(0, 300));
  await ctx.close();
});

check('no page error', errs.length === 0, errs.join(' | '));
await browser.close();
server.close();
for (const s of ok) console.log('ok   ' + s);
for (const s of fail) console.log('FAIL ' + s);
console.log('\n' + (fail.length ? fail.length + ' FAILED' : 'all ' + ok.length + ' checks passed'));
process.exit(fail.length ? 1 : 0);
